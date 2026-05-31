# 🍲 Recipe Embedding — Thiết kế & Giải thích

> Tài liệu giải thích cách FridgeMind tạo `recipes.embedding` — vector đại diện ngữ nghĩa của recipe, dùng cho ingredient-based search qua MongoDB `$vectorSearch`.

---

## 1. Vấn đề

User nhập danh sách nguyên liệu trong tủ lạnh:

```
"chicken, garlic, tomato, onion"
```

Cần trả về các recipe **dùng được những nguyên liệu này** — không phải keyword match, mà là **semantic match**:
- "chicken" cũng phải khớp "chicken breast", "chicken thigh"
- "tomato" cũng phải khớp "roma tomato", "cherry tomato", "tomato sauce"
- "garlic" cũng phải khớp "garlic clove", "minced garlic"

→ Cần **vector embedding** để 2 cụm text khác nhau nhưng cùng nghĩa cho ra vector gần nhau (high cosine similarity).

---

## 2. Nguyên tắc cốt lõi: Alignment giữa Query và Document

Vector search hoạt động tốt **khi và chỉ khi** query vector và document vector nằm cùng một **không gian ngữ nghĩa**.

### Query của FridgeMind là gì?

Ở [recommender.ts:80-81](../src/lib/recommender.ts):

```ts
const queryText = ingredients.join(', ');  // "chicken, garlic, tomato"
const queryVector = await generateEmbedding(queryText);
```

→ Query luôn là **một chuỗi tên nguyên liệu**.

### Recipe nên embed cái gì?

Để khớp với query, recipe cũng phải được embed bằng **tên nguyên liệu** là chính.

```
Query:   "chicken, garlic, tomato"                          ← ingredient list
Recipe:  "Chicken Pasta: chicken breast, garlic, tomato"   ← title + ingredient list
                          └──────────── cùng dạng ─────────┘
```

→ Cosine similarity sẽ cao khi nguyên liệu khớp.

### Vì sao KHÔNG thêm cuisine/tags/flavor vào embedding?

Giả sử embed recipe như:
```
"Chicken Pasta. Cuisine: Italian, Mediterranean. Tags: quick, healthy, weeknight.
 Flavor: savory, herbal, garlicky. Ingredients: chicken, garlic, tomato"
```

Vector này bị **kéo lệch** về vùng ngữ nghĩa "metadata" (Italian/healthy/savory) thay vì vùng "ingredient list". Khi query thuần ingredient `"chicken, garlic, tomato"` đến, cosine similarity bị **diluted** vì recipe vector có quá nhiều noise không liên quan.

**Quy tắc:** chỉ embed cái mà query cũng có. Phần còn lại (cuisine, tags, flavor) sẽ được tận dụng ở **post-scoring layer** (xem Section 9).

---

## 3. Strategy text được dùng

Code trong [scripts/embed-recipes.mjs](../scripts/embed-recipes.mjs):

```js
function buildEmbeddingText(recipe) {
  const ingredientNames = Array.isArray(recipe.ingredients)
    ? recipe.ingredients.map((i) => i.name).filter(Boolean)
    : [];

  if (ingredientNames.length === 0) return recipe.title ?? "";

  const prefix = recipe.title ? `${recipe.title}: ` : "";
  return prefix + ingredientNames.join(", ");
}
```

### Format

```
"<title>: <ingredient_1>, <ingredient_2>, ..., <ingredient_n>"
```

### Ví dụ thực tế

```
"Chicken Tikka Masala: chicken breast, yogurt, garlic, ginger, tomato, cream, cumin, coriander"

"Phở Bò: thịt bò, bánh phở, hành tây, gừng, quế, hồi, đinh hương, ngò gai"

"Apple-Cranberry Crostada: apple, cranberry, sugar, flour, butter, cinnamon, lemon juice"
```

### Tại sao có `title` ở đầu?

Title không chỉ là "nhãn" mà là **context** để model hiểu **vai trò** của các nguyên liệu:
- "Apple Pie: apple, sugar, flour" → model hiểu apple là main ingredient, sugar là sweetener
- Không có title, chỉ "apple, sugar, flour" → model phải đoán

Title giúp embedding capture **dish identity** thay vì chỉ là túi nguyên liệu rời rạc.

### Edge case: recipe không có ingredients

Hiếm gặp (vài %) — fallback embed chỉ title:

```js
if (ingredientNames.length === 0) return recipe.title ?? "";
```

Không lý tưởng nhưng tốt hơn skip hoàn toàn. Có thể flag để admin review sau.

### Tại sao KHÔNG normalize ingredient (bỏ "minced", "fresh", "2 cups of")?

- Embedding model **đã hiểu** "minced garlic" ≈ "garlic clove" ≈ "garlic"
- Normalize tay sẽ mất nuance: "garlic powder" khác "fresh garlic" về cooking
- Việc parse quantity đã được làm trong seed script (tách `quantity` và `name` riêng ở field `ingredients[].name`)

→ Trust the model.

---

## 4. Embedding Model & API

Cấu hình ở [`.env.local`](../.env.local):

```bash
LLM_API_KEY=sk-or-v1-...
LLM_BASE_URL=https://openrouter.ai/api/v1
EMBEDDING_MODEL=nvidia/llama-nemotron-embed-vl-1b-v2:free
```

| Model | Dims | Pricing | Note |
|---|---|---|---|
| `text-embedding-3-small` | 1536 | $0.02 / 1M tokens | OpenAI mặc định, rẻ |
| `text-embedding-3-large` | 3072 | $0.13 / 1M tokens | OpenAI, chính xác hơn |
| `nvidia/llama-nemotron-embed-vl-1b-v2:free` | **2048** | Free (OpenRouter) | **Đang dùng** |

> ⚠️ **Đổi model = phải re-embed toàn bộ**. Vector từ 2 model khác nhau **không cùng không gian ngữ nghĩa** — cosine similarity giữa chúng vô nghĩa.

### Vì sao dùng OpenAI SDK với base URL khác?

OpenRouter expose API tương thích chuẩn OpenAI → dùng được SDK `openai` bình thường, chỉ đổi `baseURL`. Code đã được setup ở [src/lib/openai.ts](../src/lib/openai.ts) (lazy singleton).

---

## 5. Batch Processing

Thay vì gọi API 1090 lần (1 lần / recipe), script gọi **theo batch**:

```js
async function batchEmbed(texts) {
  const res = await openai.embeddings.create({
    model: EMBEDDING_MODEL,
    input: texts,           // ← array, không phải string
    encoding_format: "float",
  });
  return {
    embeddings: res.data.map((d) => d.embedding),
    tokens: res.usage?.total_tokens ?? 0,
  };
}
```

```
1090 recipes
    │
    ├── batch 1: 20 recipes → 1 API call → 20 embeddings
    ├── batch 2: 20 recipes → 1 API call → 20 embeddings
    ├── ...
    └── batch 55: 10 recipes → 1 API call → 10 embeddings

Tổng: 55 API calls thay vì 1090 (giảm ~20×)
```

### Tunable

| Env var | Default | Note |
|---|---|---|
| `BATCH_SIZE` | 20 | Recipes per API call |

Tăng `BATCH_SIZE` giảm số API calls nhưng:
- Một số API có limit input array size (OpenAI: 2048 inputs)
- Batch quá to → response chậm, dễ timeout
- 20-50 là sweet spot cho hầu hết use case

### Rate limit

Giữa 2 batch, sleep 500ms để tránh rate limit:

```js
if (i + BATCH_SIZE < recipes.length) await sleep(500);
```

---

## 6. Validation sau Embedding

Script kiểm tra mỗi embedding **trước khi ghi vào DB**:

```js
function validateEmbedding(vec, expectedDim) {
  if (!Array.isArray(vec))         return { ok: false, reason: "not an array" };
  if (vec.length === 0)            return { ok: false, reason: "empty array" };
  if (expectedDim && vec.length !== expectedDim)
    return { ok: false, reason: `dim mismatch: got ${vec.length}, expected ${expectedDim}` };

  let allZero = true;
  for (const v of vec) {
    if (typeof v !== "number" || !Number.isFinite(v))
      return { ok: false, reason: "contains NaN/Infinity/non-number" };
    if (v !== 0) allZero = false;
  }
  if (allZero) return { ok: false, reason: "all-zeros vector" };

  return { ok: true };
}
```

### Các trường hợp invalid được phát hiện

| Lý do | Khi nào xảy ra |
|---|---|
| `not an array` | API trả về format lạ (server bug, schema breaking) |
| `empty array` | Response hỏng |
| `dim mismatch` | Model trả về dims khác batch đầu — có thể do A/B test phía server |
| `NaN/Infinity` | Bug numerical trong model |
| `all-zeros` | Input rỗng hoặc bị reject silently |

`expectedDim` được **lock từ batch đầu tiên** — đảm bảo nhất quán toàn collection.

### Hành vi khi gặp invalid

- **Không ghi vào DB** (skip vector hỏng, giữ nguyên field cũ)
- **Log warning** với `_id` và lý do
- Tiếp tục các recipe khác (không abort)

→ Có thể chạy lại với `--force` sau khi fix.

---

## 7. Cost Tracking

Mỗi batch, script log số tokens dùng (từ `response.usage.total_tokens`). Cuối run tính tổng:

```
💰  Cost
   Total tokens : 47,832
   Estimated    : $0.000957 USD  (model: text-embedding-3-small)
```

### Pricing table (hardcoded trong script)

```js
const PRICE_PER_1M_TOKENS = {
  "text-embedding-3-small": 0.02,
  "text-embedding-3-large": 0.13,
  "text-embedding-ada-002": 0.10,
  "nvidia/llama-nemotron-embed-vl-1b-v2:free": 0,
};
```

Model không có trong table → log "unknown pricing", chỉ hiện tokens.

**Cập nhật pricing khi cần:** sửa trực tiếp object `PRICE_PER_1M_TOKENS` trong [scripts/embed-recipes.mjs](../scripts/embed-recipes.mjs).

---

## 8. CLI Usage

```bash
# Embed tất cả recipes chưa có embedding (skip những cái đã có)
node scripts/embed-recipes.mjs

# Force re-embed TẤT CẢ (kể cả đã có embedding) — dùng khi đổi model/strategy
node scripts/embed-recipes.mjs --force

# Test thử với 5 recipe đầu, không ghi DB
node scripts/embed-recipes.mjs --dry-run --limit 5

# Limit số recipe xử lý
node scripts/embed-recipes.mjs --limit 100
```

### Flags

| Flag | Hành vi |
|---|---|
| `--force` | Re-embed cả recipes đã có embedding (override filter) |
| `--dry-run` | Tính embedding nhưng không ghi vào DB (useful để test text format) |
| `--limit N` | Chỉ xử lý N recipe đầu tiên (test/debug) |

---

## 9. Cách dùng `recipe.embedding` ở downstream

### 9.1. Vector Search — Stage 1 retrieval

[recommender.ts:84-103](../src/lib/recommender.ts):

```ts
const candidates = await db.collection<Recipe>('recipes').aggregate([
  {
    $vectorSearch: {
      index: 'recipe_vector_index',
      path: 'embedding',
      queryVector,           // embedding của ingredient list user nhập
      numCandidates: 150,    // HNSW lưới rộng
      limit: 30,             // top 30 sau exact re-rank
    },
  },
  { $addFields: { vectorScore: { $meta: 'vectorSearchScore' } } },
  { $project: { embedding: 0 } },  // bỏ embedding ra khỏi response (16KB/recipe!)
]).toArray();
```

### 9.2. Two-stage retrieval

```
Stage 1: $vectorSearch (Atlas, dùng HNSW + cosine)
  1090 recipes → 150 candidates (gần đúng) → 30 best (exact)
  
Stage 2: Final scoring (recommender.ts)
  finalScore = w_vec × vectorScore
             + w_ing × ingredientMatch    ← chính xác hơn vector ở ingredient level
             + w_cf  × cfBoost             ← collaborative filtering
             + w_pop × popularityScore
  → sort → top 10 → trả về user
```

### 9.3. Metadata Boost (Đề xuất — chưa implement)

Cuisine/tags/flavor **không** được embed → nhưng có thể dùng ở Stage 2 để **personalize**:

```ts
// Đề xuất thêm vào finalScore
finalScore = w_vec   × vectorScore
           + w_ing   × ingredientMatch
           + w_cf    × cfBoost
           + w_pop   × popularityScore
           + w_meta  × metadataMatch     ← MỚI
```

Trong đó `metadataMatch` dựa trên profile user:

```ts
function computeMetadataMatch(recipe, user) {
  let score = 0;

  // Cuisine match
  if (recipe.cuisine.some(c => user.preferences.cuisines.includes(c)))
    score += 0.5;

  // Tag match (e.g., "quick" nếu user là "busy_professional")
  const tagHits = recipe.tags.filter(t =>
    user.persona.includes(t) || user.preferences.cuisines.includes(t)).length;
  score += Math.min(tagHits * 0.1, 0.3);

  // Flavor match
  const flavorHits = recipe.flavorProfile.filter(f =>
    user.preferredFlavors?.includes(f)).length;
  score += Math.min(flavorHits * 0.1, 0.2);

  // Disliked ingredient penalty
  if (recipe.ingredients.some(i =>
    user.preferences.dislikedIngredients.includes(i.name)))
    score -= 0.5;

  return Math.max(0, Math.min(1, score));
}
```

**Lý do dùng post-scoring thay vì embed metadata:**

1. **Giữ embedding pure** — vector search vẫn match đúng theo nguyên liệu (alignment principle ở Section 2).
2. **Linh hoạt** — đổi rules personalization mà không cần re-embed.
3. **Soft preferences** — không loại trừ hẳn, chỉ ưu tiên. User vegan thử món chay vẫn được suggest món Ấn chay từ cuisine khác.
4. **Per-user** — cùng 1 recipe, score khác nhau cho mỗi user.

> Chi tiết implement xem trong [docs/personalization.md](./personalization.md) *(TODO)*.

---

## 10. Lưu gì vào DB?

```js
{
  _id: ObjectId("..."),
  title: "Chicken Tikka Masala",
  ingredients: [
    { quantity: "500g", name: "chicken breast" },
    { quantity: "2 tbsp", name: "yogurt" },
    ...
  ],
  cuisine: ["Indian", "Curry"],
  tags: ["spicy", "dinner", "indian"],
  flavorProfile: ["spicy", "creamy", "savory"],
  // ... các field khác
  embedding: [0.024, -0.103, 0.087, ..., 0.041]   // ← 2048 floats
  //          └────────────────────────────────────┘
  //          chỉ 1 vector duy nhất, ~16KB
}
```

**Chỉ 1 vector** trên field `embedding`. Cuisine, tags, flavor **vẫn lưu nguyên** dưới dạng các field riêng — dùng cho metadata boost ở Stage 2.

---

## 11. Khi nào re-embed?

| Sự kiện | Cần re-embed? | Cách làm |
|---|---|---|
| Recipe mới được thêm | ✅ Có | `node scripts/embed-recipes.mjs` (chỉ embed cái thiếu) |
| Sửa `title` hoặc `ingredients` của recipe | ✅ Có | Set `embedding: []` cho recipe đó, chạy script |
| Sửa `cuisine`, `tags`, `flavorProfile` | ❌ Không | Vì các field này không trong embedding text |
| Đổi `EMBEDDING_MODEL` | ✅ TẤT CẢ | `node scripts/embed-recipes.mjs --force` |
| Đổi `buildEmbeddingText()` logic | ✅ TẤT CẢ | `--force` |

---

## 12. Vector Search Index trên MongoDB Atlas

```json
{
  "name": "recipe_vector_index",
  "type": "vectorSearch",
  "fields": [
    {
      "type": "vector",
      "path": "embedding",
      "numDimensions": 2048,
      "similarity": "cosine"
    }
  ]
}
```

> ⚠️ `numDimensions` phải khớp model:
> - `text-embedding-3-small` → **1536**
> - `text-embedding-3-large` → **3072**
> - `nvidia/llama-nemotron-embed-vl-1b-v2:free` → **2048**

Tạo qua **Atlas UI** → Database → Collection `recipes` → Search Indexes → Create Index (chọn Vector Search), paste JSON trên, đặt tên `recipe_vector_index`.

### `numCandidates` vs `limit`

```
numCandidates = 150  →  HNSW (gần đúng) tìm 150 vector gần nhất
limit         = 30   →  Exact cosine re-rank → top 30 chính xác
```

- HNSW (Hierarchical Navigable Small World) nhanh `O(log n)` nhưng có thể bỏ sót → cần "lưới rộng".
- Exact re-rank trên 150 candidates nhỏ → nhanh và chính xác.

Rule of thumb: `numCandidates >= 5 × limit` (FridgeMind đang 5×, có thể tăng nếu thấy thiếu recall).

---

## 13. Tổng kết Pipeline

```
┌─────────────────────────────────────────────────────────────────┐
│ INDEX TIME (offline, chạy 1 lần / khi recipe thay đổi)         │
└─────────────────────────────────────────────────────────────────┘

  recipes collection (1090 docs)
        │
        │  buildEmbeddingText() → "Title: ing1, ing2, ..."
        ▼
  batchEmbed() → 1 API call / 20 recipes
        │
        │  validateEmbedding() — skip if invalid
        ▼
  bulkWrite() → $set embedding: number[2048]


┌─────────────────────────────────────────────────────────────────┐
│ QUERY TIME (online, mỗi request /api/recommend)                 │
└─────────────────────────────────────────────────────────────────┘

  User input: ["chicken", "garlic", "tomato"]
        │
        │  embed() → query_vec (2048 dims)
        ▼
  $vectorSearch (numCandidates=150, limit=30)
        │
        │  Stage 1: HNSW gần đúng (150)
        │  Stage 2: Exact cosine re-rank (top 30)
        ▼
  recommender.ts: final scoring
        finalScore = w_vec × vectorScore
                   + w_ing × ingredientMatch
                   + w_cf  × cfBoost
                   + w_pop × popularityScore
                   + w_meta × metadataMatch  (đề xuất, chưa impl)
        │
        ▼
  Top 10 recipes → response
```

---

## 14. Đề xuất cải tiến (Future Work)

### 14.1. Track `embeddingMeta`

Thêm metadata cho mỗi embedding:

```js
{
  embedding: [...],
  embeddingMeta: {
    model: "nvidia/llama-nemotron-embed-vl-1b-v2:free",
    dim: 2048,
    embeddedAt: ISODate("2026-05-26T..."),
    textHash: "sha256:abc123..."  // hash của buildEmbeddingText output
  }
}
```

**Lợi ích:**
- Detect mismatch khi đổi model (so sánh `meta.model` với current `EMBEDDING_MODEL`)
- Re-embed chọn lọc: chạy lại chỉ khi `textHash` thay đổi (recipe được edit)
- Audit: biết embedding nào lỗi thời

### 14.2. Implement Metadata Boost

Chi tiết ở Section 9.3 — tận dụng cuisine/tags/flavor cho personalization mà không phá vỡ embedding.

### 14.3. Ingredient normalization (optional, lớn)

Build từ điển ingredient → canonical form:
- `"chicken breast" → "chicken"` (chỉ khi cần aggregate phân tích)
- `"roma tomato", "cherry tomato" → "tomato"`

→ Giúp **ingredient matching** ở Stage 2 chính xác hơn, nhưng giữ original text cho embedding.

---

## 15. References

- Script: [scripts/embed-recipes.mjs](../scripts/embed-recipes.mjs)
- Embed function: [src/lib/embedding.ts](../src/lib/embedding.ts)
- OpenAI client: [src/lib/openai.ts](../src/lib/openai.ts)
- Recommender pipeline: [src/lib/recommender.ts](../src/lib/recommender.ts)
- Recipe schema: [src/types/index.ts](../src/types/index.ts)
- Doc liên quan: [docs/user-embedding.md](./user-embedding.md)
- Schema gốc: [FRIDGEMIND_AI_HACKATHON.md](../FRIDGEMIND_AI_HACKATHON.md) — section "recipes"

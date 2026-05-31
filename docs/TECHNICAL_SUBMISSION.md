# 🧠 FridgeMind AI — Tài Liệu Kỹ Thuật

> **Hackathon submission · MUGVN Mini Hackathon 2026**
> Recommendation Engine cho món ăn từ nguyên liệu trong tủ lạnh — sử dụng MongoDB Atlas Vector Search, Atlas Search (full-text), Aggregation Pipeline, và Scheduled Trigger như một **unified data platform**.

---
Link web: https://fridgemind.justme.publicvm.com/
---
## Mục lục

1. [Tóm tắt sản phẩm (MVP)](#1-tóm-tắt-sản-phẩm-mvp)
2. [System Architecture](#2-system-architecture)
3. [Data Schema](#3-data-schema)
4. [Sample Data](#4-sample-data)
5. [Cơ chế Embedding](#5-cơ-chế-embedding)
6. [Vector Search](#6-vector-search)
7. [Atlas Search (Full-text)](#7-atlas-search-full-text)
8. [Hybrid Search — RRF (Vector + Text)](#8-hybrid-search--rrf-vector--text)
9. [Aggregation Pipeline — Trending & Analytics](#9-aggregation-pipeline--trending--analytics)
10. [MongoDB Atlas Scheduled Trigger — Popularity Score](#10-mongodb-atlas-scheduled-trigger--popularity-score)
11. [Luồng tạo user & Onboarding Survey](#11-luồng-tạo-user--onboarding-survey)
12. [API Reference](#12-api-reference)
13. [Explainable Recommendation Layer](#13-explainable-recommendation-layer)
14. [Tech Stack & Deployment](#14-tech-stack--deployment)
15. [MVP2 Roadmap — Tính năng tương lai](#15-mvp2-roadmap--tính-năng-tương-lai)

---

## 1. Tóm tắt sản phẩm (MVP)

### 1.1. Vấn đề thực tế

| Pain point | Tác động |
|---|---|
| Lãng phí thực phẩm vì không biết nấu gì với nguyên liệu sẵn có | ~17% lương thực toàn cầu bị bỏ phí ở mức household (UN, 2024) |
| Recipe search hiện tại chỉ keyword match — không hiểu ngữ nghĩa | "ức gà" không match "salad gà nướng" |
| Không có cá nhân hoá thực sự — ai cũng thấy "top recipes" giống nhau | Bộ lọc khẩu vị, dị ứng, văn hoá vùng miền bị bỏ qua |
| App không giải thích vì sao gợi ý món đó → user mất lòng tin | Black-box AI gây UX kém |

### 1.2. Giải pháp — 5 trụ cột

1. **Semantic Ingredient Matching** — vector embedding hiểu "tomato" ≈ "cà chua" ≈ "roma tomato" ≈ "tomato sauce".
2. **Hybrid Search (Vector + Full-text)** — kết hợp tìm kiếm theo ngữ nghĩa và keyword bằng thuật toán **Reciprocal Rank Fusion (RRF)**.
3. **Collaborative Filtering qua User Embedding** — tìm "user có taste giống bạn" bằng vector search trên `users.embedding`.
4. **Multi-layer Trending** — time-decay + time-of-day boost + personalization re-ranking.
5. **Explainable AI** — mỗi gợi ý có breakdown 5 sub-scores và lý do bằng tiếng Việt.

### 1.3. MVP Feature List (đã ship)

| # | Tính năng | Trạng thái |
|---|---|---|
| 1 | Ingredient input (free-text, autocomplete) | ✅ |
| 2 | AI Recipe Recommendation (Hybrid Search + CF) | ✅ |
| 3 | Explainable scoring breakdown per recipe | ✅ |
| 4 | Interaction tracking (view/like/save/cook/dislike) | ✅ |
| 5 | Trending feed (time-decay + time-of-day + personalization) | ✅ |
| 6 | Analytics dashboard (trending recipes, popular ingredients, cuisine distribution) | ✅ |
| 7 | User onboarding survey (4 steps) + dynamic user embedding | ✅ |
| 8 | Atlas Scheduled Trigger — recalculate popularity hourly | ✅ |
| 9 | Atlas Search autocomplete + facets + highlighting | ✅ |
| 10 | 3 scoring presets: familiar / balanced / adventurous | ✅ |
| 11 | History page (liked / saved / cooked) | ✅ |
| 12 | Authentication (JWT cookie + bcrypt) | ✅ |

---

## 2. System Architecture

### 2.1. High-level Diagram

```
┌──────────────────────────────────────────────────────────────────────────┐
│                          FRONTEND  (Next.js 15)                          │
│   IngredientInput · SearchBar · RecipeCard · TrendingFeed · Analytics    │
└──────────────────────────────────┬───────────────────────────────────────┘
                                   │  fetch (JWT cookie)
                                   ▼
┌──────────────────────────────────────────────────────────────────────────┐
│                  NEXT.JS API ROUTES  (App Router · Server)               │
│                                                                          │
│  /api/auth/*       /api/recommend     /api/trending    /api/analytics/*  │
│  /api/history/*    /api/search/*      /api/users/*     /api/recipes/*    │
└──────────┬─────────────────┬──────────────┬──────────────┬───────────────┘
           │                 │              │              │
           │  generateEmbedding (OpenRouter / OpenAI compatible)            │
           │                 │              │              │
           ▼                 ▼              ▼              ▼
┌──────────────────────────────────────────────────────────────────────────┐
│                        MONGODB ATLAS  (Unified Data Platform)            │
│                                                                          │
│   ┌─────────────┐  ┌─────────────┐  ┌─────────────────────────────────┐  │
│   │ Collections │  │ Search Idx  │  │ Vector Search Idx               │  │
│   │  recipes    │  │ recipe_text │  │ recipe_vector_index (2048-d)    │  │
│   │  users      │  │   _index    │  │ user_vector_index   (2048-d)    │  │
│   │ interactions│  │             │  │                                 │  │
│   └─────────────┘  └─────────────┘  └─────────────────────────────────┘  │
│                                                                          │
│   ┌──────────────────────────────────────────────────────────────────┐   │
│   │ Atlas Scheduled Trigger  ·  recalculate-popularity  ·  0 * * * * │   │
│   └──────────────────────────────────────────────────────────────────┘   │
└──────────────────────────────────────────────────────────────────────────┘
```

### 2.2. MongoDB là "Unified Data Platform" — 1 DB thay vì 5 services

Thay vì chạy Postgres + Elasticsearch + Pinecone + Redis + cron worker, FridgeMind chạy **tất cả** trên MongoDB Atlas:

| Vai trò truyền thống | MongoDB Atlas feature dùng trong FridgeMind |
|---|---|
| OLTP database | Collection `recipes`, `users`, `interactions` |
| Search engine (như Elasticsearch) | Atlas Search index `recipe_text_index` (autocomplete + full-text + facets + highlighting) |
| Vector database (như Pinecone) | Vector Search indexes `recipe_vector_index`, `user_vector_index` |
| Analytics engine | Aggregation Pipeline ($group, $facet, $unwind, $lookup, $vectorSearch) |
| Cron / Worker | Atlas Scheduled Trigger (`recalculate-popularity` mỗi giờ) |

→ Giảm operational complexity, latency network giữa services, và chi phí infra.

### 2.3. Request lifecycle (ví dụ: `/api/recommend`)

```
1. User nhập ["thịt bò", "hành tây", "cà chua"]
       │
2. POST /api/recommend  { ingredients, userId?, preset }
       │
3. generateEmbedding(queryText)  →  queryVector (2048-d)
       │
4. Song song chạy 2 retrieval trong Atlas:
       ├──  $vectorSearch trên recipe_vector_index   →  Top 30 candidates
       └──  $search       trên recipe_text_index     →  Top 30 candidates
       │
5. RRF Fusion (app layer)  →  30 fused candidates
       │
6. Song song:
       ├──  getCFBoost(userId, candidateIds)  →  Map<recipeId, boost>
       └──  users.findOne({_id: userId})       →  profile metadata
       │
7. Score from 5 sub-scores theo weights của preset
       │
8. Sort theo finalScore  →  Trả về top N với explanation
```

---

## 3. Data Schema

Database: **`fridgemind`**. 3 collections cốt lõi.

### 3.1. Collection `recipes`

```typescript
{
  _id: ObjectId,
  title: "Chicken Tikka Masala",

  ingredients: [
    { quantity: "500g",   name: "chicken breast" },
    { quantity: "2 tbsp", name: "yogurt" },
    { quantity: "3 cloves", name: "garlic" },
    // ...
  ],

  cuisine:       ["Indian", "Curry"],          // ARRAY (multikey) — từ cuisine_path CSV
  flavorProfile: ["spicy", "creamy", "savory"],
  tags:          ["spicy", "dinner", "indian"],

  instructions:  ["Marinate chicken in yogurt...", "Heat oil...", ...],

  imageUrl:   "https://...",
  sourceUrl:  "https://allrecipes.com/...",
  prepTime:   20,   // phút
  cookTime:   30,
  totalTime:  50,
  servings:   "4",
  yield:      "4 servings",

  // ── Popularity (dynamic, cập nhật mỗi giờ bởi Atlas Trigger) ─────────
  popularity:           76.2,                     // 0–100+
  popularityUpdatedAt:  ISODate("2026-05-31..."),  // optional

  // ── Rating gốc từ CSV ────────────────────────────────────────────────
  rating: { avg: 4.4, count: 650 },

  nutrition: { totalFat: "18g", saturatedFat: "7g", ... } | null,

  // ── Vector embedding (sinh offline bằng embed-recipes.mjs) ───────────
  embedding: [0.024, -0.103, 0.087, ..., 0.041],   // 2048 floats
  embeddingMeta: {
    model:      "nvidia/llama-nemotron-embed-vl-1b-v2:free",
    dim:        2048,
    embeddedAt: ISODate("2026-05-26"),
    textHash:   "sha256:abc123..."
  },

  createdAt: ISODate("2026-05-26"),
}
```

**Tại sao tách `quantity` và `name` riêng?** — để query `ingredients.name` chính xác (không bị nhiễu bởi "3 tablespoons of butter"), và embed text được sạch hơn.

### 3.2. Collection `users`

```typescript
{
  _id: ObjectId,
  username:     "linh.nguyen",
  email:        "linh@example.com",
  passwordHash: "$2b$10$...",                  // bcrypt(10 rounds)

  // ── Profile (điền qua Onboarding Survey 4 bước) ───────────────────────
  region:   "Hà Nội",                          // dùng cho region trend analysis
  persona:  ["home_cook", "health_conscious"], // taste identity tags
  preferences: {
    cuisines:            ["Món chính", "Salad", "Món tráng miệng"],
    spiceLevel:          3,                    // 1 (không cay) → 5 (rất cay)
    diet:                ["vegetarian"],       // ["none"|"vegan"|"keto"|...]
    preferredFlavors:    ["Cay", "Chua", "Umami"],
    dislikedIngredients: ["rau mùi", "cilantro"],
  },

  // ── Taste embedding (blend giữa profile_vec & interaction_vec) ───────
  embedding: [0.15, 0.35, ..., 0.08],          // 2048 floats — "taste graph"

  createdAt: ISODate("..."),
}
```

### 3.3. Collection `interactions`

```typescript
{
  _id:       ObjectId,
  userId:    ObjectId,        // → users._id
  recipeId:  ObjectId,        // → recipes._id

  action:    "cook",          // "view" | "like" | "save" | "cook" | "dislike"
  score:     5,               // view=1, like=3, save=4, cook=5, dislike=-2

  // Snapshot của recipe lúc interact (cho history page hiển thị nhanh)
  recipe: { id, name, en, time, diff, rating, color, tag, imageUrl } | undefined,
  note:   "Nấu lại lần thứ 3" | null,

  createdAt: ISODate("2026-05-31T12:34:56Z"),
}
```

**Tại sao multi-row per (user, recipe) thay vì update doc duy nhất?** Giữ timeline đầy đủ cho:
- Time-decay scoring (interaction càng cũ càng nhẹ)
- Funnel analytics (view → like → cook conversion)
- A/B testing recommendation strategies

### 3.4. Indexes

#### Regular Indexes (tạo qua `createIndex()`)

```javascript
db.recipes.createIndex({ cuisine: 1 });
db.recipes.createIndex({ "ingredients.name": 1 });
db.recipes.createIndex({ popularity: -1 });
db.interactions.createIndex({ userId: 1, createdAt: -1 });
db.interactions.createIndex({ recipeId: 1, createdAt: -1 });
db.interactions.createIndex({ userId: 1, recipeId: 1, action: 1 });
db.users.createIndex({ username: 1 }, { unique: true });
db.users.createIndex({ email: 1 }, { unique: true });
```

#### Atlas Search Index (`recipe_text_index`) — định nghĩa ở [atlas-search-indexes/recipe_text_index.json](../atlas-search-indexes/recipe_text_index.json)

```json
{
  "mappings": {
    "dynamic": false,
    "fields": {
      "title": [
        { "type": "string", "analyzer": "lucene.standard" },
        { "type": "autocomplete", "tokenization": "edgeGram", "minGrams": 2, "maxGrams": 15, "foldDiacritics": true }
      ],
      "cuisine": [
        { "type": "string" },
        { "type": "autocomplete", ... },
        { "type": "stringFacet" }
      ],
      "tags":          [ "string", "autocomplete", "stringFacet" ],
      "flavorProfile": [ "string", "autocomplete" ],
      "ingredients":   { "type": "document", "fields": { "name": [ "string", "autocomplete" ] } }
    }
  }
}
```

> `foldDiacritics: true` → search "pho" vẫn ra "phở". `edgeGram(2,15)` → autocomplete từ ký tự thứ 2.

#### Vector Search Indexes

```json
// recipe_vector_index (collection: recipes)
{ "fields": [{ "type": "vector", "path": "embedding", "numDimensions": 2048, "similarity": "cosine" }] }

// user_vector_index (collection: users)
{ "fields": [{ "type": "vector", "path": "embedding", "numDimensions": 2048, "similarity": "cosine" }] }
```

---

## 4. Sample Data

### 4.1. Sample Recipe Document

```json
{
  "_id": { "$oid": "66552abc1234567890abcdef" },
  "title": "Bò Kho",
  "ingredients": [
    { "quantity": "500g",     "name": "thịt bò bắp" },
    { "quantity": "2 củ",     "name": "cà rốt" },
    { "quantity": "1 củ",     "name": "hành tây" },
    { "quantity": "3 tép",    "name": "tỏi" },
    { "quantity": "1 muỗng",  "name": "ngũ vị hương" },
    { "quantity": "200ml",    "name": "nước dừa" }
  ],
  "cuisine": ["Vietnamese", "Stew", "Main"],
  "flavorProfile": ["savory", "spicy", "umami"],
  "tags": ["bữa tối", "hầm", "comfort", "winter"],
  "instructions": [
    "Cắt thịt bò thành miếng vuông 3cm, ướp với ngũ vị hương + tỏi băm trong 30 phút.",
    "Xào thơm hành tây, cho thịt vào áp chảo đến khi xém cạnh.",
    "Đổ nước dừa + 500ml nước, hầm lửa nhỏ 90 phút.",
    "Thêm cà rốt vào 30 phút cuối, nêm nếm vừa ăn."
  ],
  "imageUrl": "https://cdn.example.com/bo-kho.jpg",
  "prepTime": 30,
  "cookTime": 120,
  "totalTime": 150,
  "servings": "4",
  "popularity": 87.4,
  "popularityUpdatedAt": { "$date": "2026-05-31T13:00:00Z" },
  "rating": { "avg": 4.6, "count": 1284 },
  "embedding": [0.0234, -0.1032, 0.0871, "..."],
  "embeddingMeta": {
    "model": "nvidia/llama-nemotron-embed-vl-1b-v2:free",
    "dim": 2048,
    "embeddedAt": { "$date": "2026-05-26T10:00:00Z" }
  },
  "createdAt": { "$date": "2026-05-26T10:00:00Z" }
}
```

### 4.2. Sample User Document

```json
{
  "_id": { "$oid": "66552def0987654321fedcba" },
  "username": "linh.nguyen",
  "email": "linh@example.com",
  "passwordHash": "$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy",
  "region": "Hà Nội",
  "persona": ["home_cook", "health_conscious"],
  "preferences": {
    "cuisines": ["Món chính", "Salad", "Súp"],
    "spiceLevel": 3,
    "diet": ["vegetarian"],
    "preferredFlavors": ["Cay", "Chua", "Umami"],
    "dislikedIngredients": ["rau mùi"]
  },
  "embedding": [0.152, 0.349, "..."],
  "createdAt": { "$date": "2026-05-28T08:23:11Z" }
}
```

### 4.3. Sample Interaction Documents

```json
[
  {
    "_id": { "$oid": "..." },
    "userId":   { "$oid": "66552def0987654321fedcba" },
    "recipeId": { "$oid": "66552abc1234567890abcdef" },
    "action": "cook",
    "score": 5,
    "recipe": { "id": "...", "name": "Bò Kho", "tag": "Vietnamese", "...": "..." },
    "note": "Nấu lại lần thứ 2",
    "createdAt": { "$date": "2026-05-30T19:30:00Z" }
  },
  {
    "_id": { "$oid": "..." },
    "userId":   { "$oid": "66552def0987654321fedcba" },
    "recipeId": { "$oid": "..." },
    "action": "like",
    "score": 3,
    "createdAt": { "$date": "2026-05-31T08:12:00Z" }
  }
]
```

### 4.4. Seeding scripts

| Script | Mục đích |
|---|---|
| `scripts/seed-recipes.mjs` | Import ~1090 recipes từ CSV `recipes_vn.csv` vào collection `recipes` |
| `scripts/embed-recipes.mjs` | Sinh `embedding` 2048-d cho từng recipe (batch 20, validate, cost tracking) |
| `scripts/seed-users-interactions.mjs` | Tạo fake users (50) + interactions ngẫu nhiên có time-distribution |
| `scripts/embed-users.mjs` | Sinh `embedding` cho user (blend profile_vec + interaction_vec) |
| `scripts/create-search-index.mjs` | Tạo Atlas Search index `recipe_text_index` qua driver API |

Chi tiết: xem [`docs/seeding-guide.md`](./seeding-guide.md).

---

## 5. Cơ chế Embedding

### 5.1. Embedding Model

```env
EMBEDDING_MODEL=nvidia/llama-nemotron-embed-vl-1b-v2:free   # 2048 dims, free qua OpenRouter
LLM_BASE_URL=https://openrouter.ai/api/v1
```

OpenAI SDK tương thích với OpenRouter — chỉ đổi `baseURL` là dùng được. Code ở [`src/lib/openai.ts`](../src/lib/openai.ts).

### 5.2. Recipe Embedding — text format

Strategy: **chỉ embed những gì query cũng có** — tức là **danh sách nguyên liệu**. KHÔNG nhồi cuisine/tags/flavor vào vì sẽ làm lệch vector khỏi không gian "ingredient".

```javascript
function buildEmbeddingText(recipe) {
  const names = recipe.ingredients.map(i => i.name).filter(Boolean);
  if (names.length === 0) return recipe.title ?? "";
  return `${recipe.title}: ${names.join(", ")}`;
}

// Ví dụ output:
// "Chicken Tikka Masala: chicken breast, yogurt, garlic, ginger, tomato, cream, cumin"
// "Phở Bò: thịt bò, bánh phở, hành tây, gừng, quế, hồi, đinh hương, ngò gai"
```

**Tại sao có `title` ở đầu?** — Để model hiểu **dish identity** chứ không chỉ là "túi nguyên liệu rời rạc". "Apple Pie: apple, sugar, flour" khác xa "Apple Sauce: apple, sugar".

Chi tiết: [`docs/recipe-embedding.md`](./recipe-embedding.md).

### 5.3. User Embedding — Bayesian blend giữa profile và interactions

Mỗi user có 2 nguồn thông tin:

| Nguồn | Khi có | Phản ánh |
|---|---|---|
| **Profile** (region, persona, cuisines, diet, spiceLevel, dislikes) | Ngay khi đăng ký + onboarding | Khẩu vị **khai báo** — user *nghĩ* mình thích gì |
| **Interactions** (cook/like/save) | Sau khi dùng app | Khẩu vị **thực tế** — user *thực sự* tương tác với gì |

#### Công thức

```
profile_vec     = embed("Region: X. Persona: A,B. Cuisines: ... Diet: ... Spice: 3 ...")
interaction_vec = Σ( recipe_emb_i × score_i × e^(-λ × daysOld_i) ) / Σ(weights)
α               = 1 / (1 + N/5)
user_embedding  = α × profile_vec + (1-α) × interaction_vec
```

`N` = số positive interactions của user.

| N | α (profile) | (1-α) (interaction) | Diễn giải |
|---|---|---|---|
| 0 | 1.00 | 0.00 | Cold-start: 100% profile |
| 5 | 0.50 | 0.50 | Cân bằng |
| 20 | 0.20 | 0.80 | Profile chỉ đóng vai trò phụ |
| 100 | 0.05 | 0.95 | Hành vi thực tế chi phối |

→ Đây là **Bayesian shrinkage** kinh điển (giống IMDB rating, Netflix scoring).

Code: [`src/lib/cf.ts:57-165`](../src/lib/cf.ts#L57). Chi tiết: [`docs/user-embedding.md`](./user-embedding.md).

#### Khi nào re-compute user embedding?

- User cập nhật profile (PATCH `/api/users/me`)
- User cook / like / save / unlike / unsave (fire-and-forget gọi `updateUserEmbedding`)

→ Embedding luôn fresh, không cần cron.

---

## 6. Vector Search

### 6.1. `$vectorSearch` cho recipes

[`src/lib/recommender.ts:164-185`](../src/lib/recommender.ts#L164)

```javascript
db.recipes.aggregate([
  {
    $vectorSearch: {
      index: "recipe_vector_index",
      path:  "embedding",
      queryVector: await generateEmbedding("thịt bò, hành tây, cà chua"),
      numCandidates: 150,   // HNSW lưới rộng
      limit:         30,    // exact cosine re-rank
    }
  },
  { $addFields: { vectorScore: { $meta: "vectorSearchScore" } } },
  { $project:    { embedding: 0 } },   // strip embedding khỏi response (16KB/doc!)
]);
```

**Two-stage retrieval explained:**

- **Stage 1 (HNSW gần đúng):** quét 150 vector gần nhất bằng Hierarchical Navigable Small World — `O(log n)` nhưng có thể bỏ sót.
- **Stage 2 (Exact cosine re-rank):** trên 150 candidates, tính cosine chính xác → top 30.

Rule of thumb: `numCandidates >= 5 × limit`.

### 6.2. `$vectorSearch` cho user-to-user (Collaborative Filtering)

[`src/lib/cf.ts:208-249`](../src/lib/cf.ts#L208)

```javascript
db.users.aggregate([
  {
    $vectorSearch: {
      index: "user_vector_index",
      path:  "embedding",
      queryVector: currentUser.embedding,
      numCandidates: 100,
      limit:         21,   // +1 để loại self ở match stage
    }
  },
  { $match:   { _id: { $ne: currentUserId } } },
  { $limit:   20 },
  { $project: { _id: 1 } },
]);
```

→ Trả về 20 user có "taste graph" gần nhất → dùng để tính CF boost cho recipes (xem §8.2).

### 6.3. Fallback khi user chưa có embedding

Nếu user mới chưa có vector → fallback **recipe-overlap CF**: tìm user có positive interaction trên cùng recipe.

```javascript
// docs/recommend-api.md §5.1
db.interactions.aggregate([
  { $match: { recipeId: { $in: myRecipeIds }, userId: { $ne: me }, score: { $gt: 0 } } },
  { $group: { _id: "$userId", overlap: { $sum: 1 } } },
  { $sort:  { overlap: -1 } },
  { $limit: 20 },
]);
```

---

## 7. Atlas Search (Full-text)

### 7.1. Full-text search trong `/api/recommend`

[`src/lib/recommender.ts:188-218`](../src/lib/recommender.ts#L188)

```javascript
db.recipes.aggregate([
  {
    $search: {
      index: "recipe_text_index",
      highlight: { path: ["title", "tags", "flavorProfile"] },
      compound: {
        should: [
          { text: { query: q, path: "title",            score: { boost: { value: 3 } }, fuzzy: { maxEdits: 1 } } },
          { text: { query: q, path: "cuisine",          score: { boost: { value: 2 } } } },
          { text: { query: q, path: "tags",             score: { boost: { value: 2 } } } },
          { text: { query: q, path: "flavorProfile",    score: { boost: { value: 1.5 } } } },
          { text: { query: q, path: "ingredients.name", score: { boost: { value: 1 } } } }
        ],
        minimumShouldMatch: 1
      }
    }
  },
  { $limit: 30 },
  { $addFields: { textScore: { $meta: "searchScore" }, highlights: { $meta: "searchHighlights" } } }
]);
```

→ Title match ăn điểm gấp 3 lần ingredient name. `fuzzy.maxEdits: 1` → typo "phỏ" vẫn match "phở".

### 7.2. Autocomplete API

[`src/app/api/search/autocomplete/route.ts`](../src/app/api/search/autocomplete/route.ts)

```javascript
db.recipes.aggregate([
  {
    $search: {
      index: "recipe_text_index",
      compound: {
        should: [
          { autocomplete: { query: q, path: "title",         tokenOrder: "sequential", fuzzy: { maxEdits: 1 }, score: { boost: { value: 3 } } } },
          { autocomplete: { query: q, path: "cuisine",       ... } },
          { autocomplete: { query: q, path: "tags",          ... } },
          { autocomplete: { query: q, path: "flavorProfile", ... } }
        ],
        minimumShouldMatch: 1
      }
    }
  },
  { $limit: 8 },
  { $project: { _id: 1, title: 1, cuisine: 1, tags: 1 } }
]);
```

→ Gõ "ph" sau 2 ký tự (edgeGram minGrams=2) → ra Phở, Pho gà, Phyllo dough, ...

### 7.3. Facets API (filter sidebar)

[`src/app/api/search/facets/route.ts`](../src/app/api/search/facets/route.ts)

```javascript
db.recipes.aggregate([
  {
    $searchMeta: {
      index: "recipe_text_index",
      facet: {
        operator: { compound: { should: [...], minimumShouldMatch: 1 } },
        facets: {
          cuisineFacet: { type: "string", path: "cuisine", numBuckets: 12 },
          tagsFacet:    { type: "string", path: "tags",    numBuckets: 15 }
        }
      }
    }
  }
]);
```

→ Search "thịt bò" → trả về `{ cuisine: { Vietnamese: 23, Stew: 8, Main: 31 }, tags: { dinner: 45, hầm: 6, ... } }` → sidebar UI.

---

## 8. Hybrid Search — RRF (Vector + Text)

### 8.1. Tại sao Hybrid?

| Phương pháp | Mạnh | Yếu |
|---|---|---|
| **Vector Search** | Hiểu ngữ nghĩa: "thịt bò" ≈ "beef" ≈ "ức bò" | Bỏ qua từ khoá cụ thể: query "phở" có thể không lên top "phở" mà ra "soup" |
| **Full-text Search** | Exact + fuzzy keyword, cuisine name | Không hiểu synonym, không match across languages |

→ Hybrid kết hợp **cả 2** để có vừa precision (text) vừa recall (vector).

### 8.2. Reciprocal Rank Fusion (RRF) algorithm

[`src/lib/recommender.ts:108-133`](../src/lib/recommender.ts#L108)

```javascript
function rrfFuse(vectorHits, textHits, k = 60) {
  const acc = new Map();
  vectorHits.forEach((doc, i) => {
    acc.set(doc._id.toString(), { doc, rrf: 1 / (k + i + 1) });
  });
  textHits.forEach((doc, i) => {
    const id   = doc._id.toString();
    const add  = 1 / (k + i + 1);
    const prev = acc.get(id);
    if (prev) prev.rrf += add;
    else      acc.set(id, { doc, rrf: add });
  });
  return [...acc.values()].sort((a, b) => b.rrf - a.rrf).map(x => x.doc);
}
```

**Công thức RRF:**

```
RRF_score(doc) = Σ  1 / (k + rank_in_list_i)
                i∈{vector, text}
```

- `k = 60`: hằng số chuẩn (Cormack et al., 2009) — giảm influence của rank thấp.
- Document xuất hiện ở cả 2 list → cộng dồn → ưu thế.

> Atlas 8.1+ hỗ trợ native `$rankFusion` — FridgeMind dùng manual RRF ở app layer để debug dễ hơn và linh hoạt với version Atlas cũ hơn. Kết quả giống nhau.

### 8.3. Pipeline tổng thể của `/api/recommend`

```
                  ┌─────────────────────────────────┐
                  │  Input: ingredients + query     │
                  └────────────────┬────────────────┘
                                   │
              ┌────────────────────┴────────────────────┐
              │                                         │
              ▼ (parallel)                              ▼
   ┌─────────────────────┐                  ┌─────────────────────┐
   │  $vectorSearch      │                  │  $search            │
   │  (recipe_vector_idx)│                  │  (recipe_text_index)│
   │  ingredients → vec  │                  │  query → keyword    │
   │  → top 30           │                  │  → top 30           │
   └──────────┬──────────┘                  └──────────┬──────────┘
              │                                         │
              └──────────────────┬──────────────────────┘
                                 ▼
                  ┌─────────────────────────────────┐
                  │  RRF Fusion → top 30 fused      │
                  └────────────────┬────────────────┘
                                   │
                  ┌────────────────┴────────────────┐
                  │  Optional: facetFilters.cuisine │
                  └────────────────┬────────────────┘
                                   │
                  ┌────────────────┴────────────────┐
                  │  Parallel:                      │
                  │  ├─ getCFBoost(userId, ids)     │
                  │  └─ users.findOne(userId)       │
                  └────────────────┬────────────────┘
                                   ▼
       ┌──────────────────────────────────────────────────────────┐
       │  finalScore = w.vector·vec + w.text·txt + w.ing·ing      │
       │             + w.cf·cf + w.pop·pop + w.meta·meta          │
       │  (weights phụ thuộc preset: familiar / balanced / adv.)  │
       └────────────────────────────┬─────────────────────────────┘
                                    ▼
                       Sort desc → Top 18 → Response
```

### 8.4. Scoring Presets

```typescript
// src/types/index.ts:104-123
SCORING_PRESETS = {
  familiar:    { vector: 0.25, text: 0.15, ingredientMatch: 0.20, collaborative: 0.15, popularity: 0.10, metadata: 0.15 },
  balanced:    { vector: 0.40, text: 0.20, ingredientMatch: 0.20, collaborative: 0.08, popularity: 0.02, metadata: 0.10 },
  adventurous: { vector: 0.45, text: 0.18, ingredientMatch: 0.27, collaborative: 0.03, popularity: 0.02, metadata: 0.05 },
};
```

Khi không có `query` (chỉ có ingredients), text weight tự renormalize về 0 và phân bổ lại cho các weight còn lại.

---

## 9. Aggregation Pipeline — Trending & Analytics

### 9.1. `/api/trending` — Multi-layer trending

Code: [`src/lib/trending.ts:183-231`](../src/lib/trending.ts#L183) + [`src/app/api/trending/route.ts`](../src/app/api/trending/route.ts).

#### Layer 1 — Time-decay aggregation

```javascript
db.interactions.aggregate([
  { $addFields: {
      hoursAgo: { $divide: [{ $subtract: ['$$NOW', '$createdAt'] }, 1000 * 60 * 60] }
  }},
  { $addFields: {
      weight: { $exp: { $multiply: [-0.05, '$hoursAgo'] } }   // λ=0.05 → half-life 14h
  }},
  { $group: {
      _id: '$recipeId',
      trendingScore:    { $sum: { $multiply: ['$score', '$weight'] } },
      interactionCount: { $sum: 1 },
      cookCount:        { $sum: { $cond: [{ $eq: ['$action', 'cook'] }, 1, 0] } }
  }},
  { $match: { trendingScore: { $gt: 0 } } },
  { $sort:  { trendingScore: -1 } },
  { $limit: 100 },
  { $lookup: {
      from: 'recipes',
      localField: '_id',
      foreignField: '_id',
      as: 'recipe',
      pipeline: [{ $project: { embedding: 0 } }]    // không kéo vector về app
  }},
  { $unwind: '$recipe' }
]);
```

| Tuổi interaction | Weight còn lại |
|---|---|
| 0h | 100% |
| 14h | 50% |
| 48h | 9% |
| 1 tuần | 0.02% |

#### Layer 2 — Time-of-day boost

Server đọc giờ Vietnam (UTC+7) → map vào 5 meal slots (`breakfast`, `lunch`, `snack`, `dinner`, `late_night`). Mỗi recipe được phân loại 2-stage:

1. **Stage 1 — `size` từ `totalTime`:** `quick` (<20'), `regular` (20–60'), `elaborate` (>60').
2. **Stage 2 — `mealTags` từ keyword scan** trong `cuisine + tags + title` (VD: "lẩu" → `comfort`, "sinh tố" → `drink`).

Boost matrix (rút gọn):

| Meal Slot \ Tag | breakfast | light | comfort | heavy_main |
|---|---|---|---|---|
| breakfast (5-10h) | +1.0 | +0.6 | +0.4 | -0.4 |
| dinner (17-21h) | -0.2 | 0 | +0.6 | +1.0 |
| late_night (21-5h) | 0 | +0.6 | +0.6 | -0.6 |

```javascript
boost_normalized = timeOfDayBoost(classification, slot) × mean_trending_score
                 × MAX_BOOST  // = 2.0
```

→ Cùng 1 món "lẩu thái" sẽ rank cao hơn vào 19h so với 8h sáng.

#### Layer 3 — Personalization (chỉ khi đăng nhập)

```
final_score(r, user) = α × trending_with_boost(r)
                     + (1-α) × cosineSim(user.embedding, r.embedding)
α = 0.65   // giữ discovery > filter bubble
```

User chưa có embedding → bỏ qua Layer 3.

#### Cold-start fallback

Nếu `interactions` rỗng → `staticPopularityFallback` sort `recipes` theo `popularity` desc.

### 9.2. `/api/analytics/trending` — Dashboard analytics

Simpler aggregation (không time-decay, dùng raw score):

```javascript
db.interactions.aggregate([
  { $group: {
      _id: '$recipeId',
      totalScore: { $sum: '$score' },
      interactions: { $sum: 1 },
      cookCount: { $sum: { $cond: [{ $eq: ['$action', 'cook'] }, 1, 0] } },
      likeCount: { $sum: { $cond: [{ $eq: ['$action', 'like'] }, 1, 0] } },
      saveCount: { $sum: { $cond: [{ $eq: ['$action', 'save'] }, 1, 0] } }
  }},
  { $sort: { totalScore: -1 } },
  { $limit: 10 },
  { $lookup: { from: 'recipes', localField: '_id', foreignField: '_id', as: 'recipe', pipeline: [{ $project: { embedding: 0, instructions: 0 } }] } },
  { $unwind: '$recipe' }
]);
```

### 9.3. `/api/analytics/ingredients` — Cuisine & Ingredient distribution

```javascript
// Most common ingredients
db.recipes.aggregate([
  { $unwind: '$ingredients' },
  { $group:  { _id: '$ingredients.name', recipeCount: { $sum: 1 } } },
  { $sort:   { recipeCount: -1 } },
  { $limit: 20 }
]);

// Cuisine distribution
db.recipes.aggregate([
  { $unwind: '$cuisine' },
  { $group:  { _id: '$cuisine', count: { $sum: 1 } } },
  { $sort:   { count: -1 } },
  { $limit: 10 }
]);
```

---

## 10. MongoDB Atlas Scheduled Trigger — Popularity Score

> **File chi tiết:** [`docs/popularity-score.md`](./popularity-score.md)

### 10.1. Vấn đề `popularity` static

Khi seed từ CSV, `popularity` được tính 1 lần từ rating: `round(rating.avg / 5 × 100)`. Vấn đề: **không phản ánh hành vi user trong app** — một recipe được 50 người cook tuần này vẫn cùng popularity với recipe không ai nấu.

### 10.2. Giải pháp: Atlas Scheduled Trigger

**Trigger config:**
- Name: `recalculate-popularity`
- Cron: `0 * * * *` (mỗi giờ đúng)
- Type: Scheduled
- Linked cluster: cluster chứa `fridgemind`

### 10.3. Công thức

```
popularity = Σ( weight[action] × e^(-λ × daysOld) ) + uniqueUserCount × 3
```

| Tham số | Giá trị | Ý nghĩa |
|---|---|---|
| λ (DECAY_LAMBDA) | 0.005 | Decay theo ngày: interaction 100 ngày trước còn ~61% trọng lượng |
| Window | 90 ngày | Chỉ tính interactions trong 90 ngày gần nhất |
| weight | cook=5, save=4, like=3 | `view` KHÔNG tính (signal quá thụ động) |
| uniqueUserCount × 3 | Bonus | Viral signal: nhiều user **khác nhau** = thật |

### 10.4. Atlas Function code

```javascript
exports = async function() {
  const db   = context.services.get("mongodb-atlas").db("fridgemind");
  const now  = new Date();
  const cutoff = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
  const DECAY_LAMBDA = 0.005;

  const stats = await db.collection("interactions").aggregate([
    { $match: {
        action: { $in: ["cook", "save", "like"] },
        createdAt: { $gte: cutoff }
    }},
    { $addFields: {
        daysOld: { $divide: [{ $subtract: [now, "$createdAt"] }, 86400000] },
        actionWeight: { $switch: { branches: [
          { case: { $eq: ["$action", "cook"] }, then: 5 },
          { case: { $eq: ["$action", "save"] }, then: 4 },
          { case: { $eq: ["$action", "like"] }, then: 3 }
        ], default: 0 } }
    }},
    { $addFields: {
        weightedScore: { $multiply: [
          "$actionWeight",
          { $pow: [Math.E, { $multiply: [-DECAY_LAMBDA, "$daysOld"] }] }
        ] }
    }},
    { $group: {
        _id: "$recipeId",
        uniqueUsers: { $addToSet: "$userId" },
        decayedScore: { $sum: "$weightedScore" }
    }},
    { $addFields: { uniqueUserCount: { $size: "$uniqueUsers" } } }
  ]).toArray();

  if (stats.length === 0) return { updated: 0 };

  const ops = stats.map(s => ({
    updateOne: {
      filter: { _id: s._id },
      update: { $set: {
        popularity: s.decayedScore + s.uniqueUserCount * 3,
        popularityUpdatedAt: now
      }}
    }
  }));

  await db.collection("recipes").bulkWrite(ops);
  return { updated: stats.length };
};
```

### 10.5. Ví dụ tính toán

Recipe có 10 lượt cook hôm nay, 5 lượt save 30 ngày trước, 3 unique users:

```
decayedScore = 10 × 5 × e^(-0.005×0)  + 5 × 4 × e^(-0.005×30)
             = 50 × 1.0              + 20 × 0.861
             = 50 + 17.2 = 67.2

popularity  = 67.2 + 3 × 3 = 76.2
```

### 10.6. Cold-start

Khi `interactions` còn trống → `popularity` giữ giá trị seed từ CSV → `/api/trending` tự fallback `staticPopularityFallback`.

---

## 11. Luồng tạo user & Onboarding Survey

### 11.1. Sơ đồ luồng

```
┌─────────────────────────────────────────────────────────────────────────┐
│  1. Guest mở app  →  thấy trending feed (no personalization)            │
└─────────────────────────────────────────────────────────────────────────┘
                                  │
                                  ▼
┌─────────────────────────────────────────────────────────────────────────┐
│  2. Click "Đăng ký"  →  AuthModal mở                                    │
│     POST /api/auth/register  { username, email, password }              │
│     → bcrypt hash → users.insertOne({...})                              │
│     → signSession(JWT)  → cookie fm_session (httpOnly, 7d)              │
└─────────────────────────────────────────────────────────────────────────┘
                                  │
                                  ▼
┌─────────────────────────────────────────────────────────────────────────┐
│  3. GET /api/auth/me                                                    │
│     → check {region, persona, preferences.cuisines} populated?          │
│     → profileComplete = false → trigger OnboardingSurveyModal           │
└─────────────────────────────────────────────────────────────────────────┘
                                  │
                                  ▼
┌─────────────────────────────────────────────────────────────────────────┐
│  4. OnboardingSurveyModal — 4 steps                                     │
│                                                                         │
│  Step 1 │ Region   │ Hà Nội / Tp.HCM / Đà Nẵng / ... custom            │
│  Step 2 │ Persona  │ home_cook, health_conscious, baker, ... (multi)    │
│  Step 3 │ Khẩu vị  │ spiceLevel 1-5, diet, preferredFlavors, disliked   │
│  Step 4 │ Cuisines │ Món chính, Salad, Tráng miệng, ... (multi)         │
└─────────────────────────────────────────────────────────────────────────┘
                                  │
                                  ▼
┌─────────────────────────────────────────────────────────────────────────┐
│  5. PATCH /api/users/me  (whole OnboardingPayload)                      │
│     → users.updateOne({_id}, { $set: { region, persona, preferences } })│
│     → Fire-and-forget: updateUserEmbedding(db, userId)                  │
│        ↳ profileText → generateEmbedding (1 API call)                   │
│        ↳ N=0  → α=1  → user.embedding = profile_vec                     │
└─────────────────────────────────────────────────────────────────────────┘
                                  │
                                  ▼
┌─────────────────────────────────────────────────────────────────────────┐
│  6. User browse + interact (view/like/save/cook)                        │
│     → POST /api/history/{like,save,cook}                                │
│     → interactions.insertOne(...)                                       │
│     → Fire-and-forget: updateUserEmbedding(db, userId)                  │
│        ↳ Recompute: α = 1/(1 + N/5)  → blend profile + interactions     │
└─────────────────────────────────────────────────────────────────────────┘
```

### 11.2. OnboardingPayload schema

```typescript
// src/app/api/users/me/route.ts
interface OnboardingPayload {
  region: string;                              // "Hà Nội"
  persona: string[];                           // ["home_cook", "health_conscious"]
  preferences: {
    cuisines: string[];                        // ["Món chính", "Salad"]
    spiceLevel: number;                        // 1-5
    diet: string[];                            // ["vegetarian"]
    preferredFlavors: string[];                // ["Cay", "Chua"]
    dislikedIngredients: string[];             // ["rau mùi"]
  };
}
```

### 11.3. Validation logic (per step)

```typescript
if (step === 0 && !data.region.trim())          → "Vui lòng chọn khu vực"
if (step === 1 && persona.length === 0)         → "Chọn ít nhất 1 phong cách"
if (step === 2) {
  if (!spiceLevel)                              → "Chọn mức độ cay"
  if (diet.length === 0)                        → "Chọn chế độ ăn"
  if (preferredFlavors.length === 0)            → "Chọn ít nhất 1 hương vị"
}
if (step === 3 && cuisines.length === 0)        → "Chọn ít nhất 1 loại món"
```

### 11.4. Tại sao cần Onboarding survey?

| Lợi ích | Mô tả |
|---|---|
| **Giải cold-start CF** | User mới chưa có interaction → vẫn có `embedding` từ profile_vec → vector search user-vs-user vẫn work |
| **Metadata boost** | `cuisine`, `preferredFlavors`, `dislikedIngredients` được dùng trong `computeMetadataMatch()` → cá nhân hoá ngay từ recipe đầu tiên |
| **Region analysis** | Aggregate per region cho marketing/product insights |
| **Diet filter** | Vegetarian user không bị suggest món thịt |

---

## 12. API Reference

### 12.1. Authentication

#### `POST /api/auth/register`
```json
// Request
{ "username": "linh.nguyen", "email": "linh@example.com", "password": "secret123" }

// Response 200 — Set-Cookie: fm_session=<JWT>; HttpOnly; 7d
{ "user": { "id": "...", "username": "linh.nguyen", "email": "linh@example.com" } }

// Response 409 — Conflict
{ "error": "Username đã tồn tại", "field": "username" }
```

#### `POST /api/auth/login`
```json
{ "username": "linh.nguyen", "password": "secret123" }
// → 200 + Set-Cookie  |  401 invalid credentials
```

#### `GET /api/auth/me`
```json
// 200
{
  "user": { "id": "...", "username": "linh.nguyen", "email": "linh@example.com" },
  "profileComplete": true
}
// 401 → null user (chưa đăng nhập hoặc cookie expired)
```

#### `POST /api/auth/logout`
Clear cookie `fm_session`.

### 12.2. User & Onboarding

#### `PATCH /api/users/me`
```json
{
  "region": "Hà Nội",
  "persona": ["home_cook"],
  "preferences": {
    "cuisines": ["Món chính", "Salad"],
    "spiceLevel": 3,
    "diet": ["vegetarian"],
    "preferredFlavors": ["Cay"],
    "dislikedIngredients": ["rau mùi"]
  }
}
// → 200 { ok: true }  (triggers fire-and-forget updateUserEmbedding)
```

#### `GET /api/users/:id/similar?limit=10`
```json
// 200
{
  "users": [
    { "_id": "...", "username": "binh.tran", "region": "Hà Nội", "persona": ["home_cook"], ... },
    ...
  ],
  "total": 10
}
// "No taste embedding yet" nếu user chưa interact
```

### 12.3. Recommendation

#### `POST /api/recommend` — Core feature
```json
// Request
{
  "ingredients": ["thịt bò", "hành tây", "cà chua"],
  "query": "lẩu Thái",            // optional — trigger Hybrid Search
  "userId": "65f...",              // optional — trigger CF + metadata
  "preset": "balanced",            // "familiar" | "balanced" | "adventurous"
  "facetFilters": { "cuisine": ["Vietnamese"] }   // optional
}

// Response 200
{
  "results": [
    {
      "recipe": { "_id": "...", "title": "Bò Kho", "ingredients": [...], ... },
      "finalScore": 0.823,
      "scores": {
        "vector":          0.91,
        "text":            0.78,
        "ingredientMatch": 0.75,
        "collaborative":   0.42,
        "popularity":      0.68,
        "metadata":        0.50
      },
      "explanation": {
        "matchedIngredients":  ["thịt bò", "hành tây"],
        "missingIngredients":  ["ngũ vị hương", "nước dừa"],
        "matchRatio":          "2/4 ingredients matched",
        "cfSignal":            "Liked by users with similar taste",
        "popularityNote":      "Moderately popular recipe",
        "highlights":          [{ "path": "title", "texts": [{"value":"Bò Kho","type":"hit"}] }]
      }
    },
    ...
  ],
  "total": 18
}
```

#### `GET /api/trending` — Multi-layer trending feed
```json
// 200
{
  "results": [
    {
      "recipe": { ... },
      "finalScore": 0.84,
      "scores": { "vector": 0.78, "popularity": 0.72, "metadata": 0.31, ... },
      "explanation": {
        "popularityNote": "12 người vừa nấu món này · Hợp bữa tối · comfort",
        "cfSignal":       "Khớp khẩu vị (cosine 0.78)"
      }
    },
    ...
  ],
  "meta": {
    "slot":         "dinner",
    "slotLabel":    "bữa tối",
    "personalized": true,
    "candidateCount": 100
  }
}
```

### 12.4. Interaction Tracking (History)

#### `POST /api/history/view` — Auto track impression
```json
{ "recipeId": "..." }   // score=1, no recipe snapshot
```

#### `POST /api/history/like` — Toggle like
```json
{ "recipeId": "...", "recipe": { "id": "...", "name": "Bò Kho", ... } }
// → 200 { ok: true, liked: true }   (insert)
// → 200 { ok: true, liked: false }  (toggle off → delete)
```

#### `POST /api/history/save` — Toggle save (same shape as like)

#### `POST /api/history/cook` — Append cook event (multi)
```json
{ "recipeId": "...", "recipe": {...}, "note": "Lần đầu nấu" }
// → 200 { ok: true, id: "...", note: "Nấu lại lần thứ 1" }   // auto-numbered
```

> Mỗi action (trừ view) sau khi insert sẽ trigger `updateUserEmbedding(db, userId)` fire-and-forget để vector taste fresh.

#### `GET /api/history` — User's history (like / save / cook)
```json
// 200
{
  "entries": [
    { "uid": "...", "recipe": {...}, "action": "cook", "note": "Lần thứ 2", "time": "2026-05-30T19:30:00Z" },
    { "uid": "...", "recipe": {...}, "action": "like", "note": null, "time": "2026-05-30T08:12:00Z" },
    ...
  ]
}
```

### 12.5. Search

#### `POST /api/search/autocomplete`
```json
{ "q": "ph", "kind": "recipe", "limit": 8 }
// → { suggestions: [{ id, label: "Phở Bò", sub: "Vietnamese" }, ...] }

{ "q": "ca", "kind": "ingredient", "limit": 8 }
// → { suggestions: [{ id: "cà chua", label: "cà chua", sub: "dùng trong 87 món" }, ...] }
```

#### `POST /api/search/facets`
```json
{ "q": "thịt bò" }
// → { cuisine: [{id:"Vietnamese",count:23}, ...], tags: [{id:"dinner",count:45}, ...] }
```

### 12.6. Recipes

#### `GET /api/recipes?page=1&limit=20&cuisine=Vietnamese`
Pagination + filter, sort by `popularity` desc.

#### `GET /api/recipes/:id`
Single recipe (strip `embedding`).

### 12.7. Analytics (Dashboard)

#### `GET /api/analytics/trending`
Top 10 recipes theo `totalScore = Σ interactions.score` (no decay).

#### `GET /api/analytics/ingredients`
```json
{
  "ingredients": [
    { "ingredient": "tỏi", "recipeCount": 412 },
    { "ingredient": "hành tây", "recipeCount": 387 },
    ...
  ],
  "cuisines": [
    { "cuisine": "Vietnamese", "count": 198 },
    { "cuisine": "Italian",    "count": 142 },
    ...
  ],
  "stats": { "totalRecipes": 1090, "totalUsers": 53, "totalInteractions": 1247 }
}
```

---

## 13. Explainable Recommendation Layer

### 13.1. Cấu trúc explanation per recipe

```typescript
interface RecommendExplanation {
  matchedIngredients: string[];     // ["thịt bò", "hành tây"]
  missingIngredients: string[];     // ["ngũ vị hương"]
  matchRatio: string;               // "2/3 ingredients matched"
  cfSignal: string | null;          // "Liked by users with similar taste"
  popularityNote: string;           // "Highly popular recipe"
  highlights?: SearchHighlight[];   // Atlas Search highlighted snippets
}
```

### 13.2. Mapping rules (rule-based, không cần LLM)

```typescript
// CF signal mapping
if (cfBoost > 0.7) cfSignal = "Very popular among users with similar taste";
else if (cfBoost > 0.3) cfSignal = "Liked by users with similar taste";
else if (cfBoost > 0)   cfSignal = "Occasionally liked by similar users";
else                    cfSignal = null;

// Popularity note
if (popularityScore >= 0.8) → "Highly popular recipe";
if (popularityScore >= 0.5) → "Moderately popular recipe";
else                        → "Niche recipe";

// Trending API extras
recencyNote = (cookCount >= 3)        ? `${cookCount} người vừa nấu món này`
            : (interactionCount >= 5) ? `${interactionCount} tương tác gần đây`
            :                            "Đang được quan tâm";
timeNote    = boost > 0
  ? `Hợp ${slotName} · ${classification.mealTags[0] ?? size}`
  : "";
personalNote = (cosine > 0)
  ? `Khớp khẩu vị (cosine ${cosine.toFixed(2)})`
  : null;
```

### 13.3. UI: nút "Giải thích" trên mỗi recipe card

Click → show breakdown panel:

```
┌─────────────────────────────────────────────────┐
│  Vì sao gợi ý Bò Kho?                           │
├─────────────────────────────────────────────────┤
│  Final Score: 0.82                              │
│                                                 │
│  ▰▰▰▰▰▰▰▰▰▱  Vector (0.91)        × 0.40       │
│  ▰▰▰▰▰▰▰▰▱▱  Text (0.78)          × 0.20       │
│  ▰▰▰▰▰▰▰▱▱▱  Ingredient (0.75)    × 0.20       │
│  ▰▰▰▰▱▱▱▱▱▱  CF (0.42)             × 0.08       │
│  ▰▰▰▰▰▰▰▱▱▱  Popularity (0.68)    × 0.02       │
│  ▰▰▰▰▰▱▱▱▱▱  Metadata (0.50)      × 0.10       │
│                                                 │
│  Khớp 2/3 nguyên liệu bạn có                    │
│  Người có taste giống bạn rất thích món này     │
│  Là món phổ biến trong tuần qua                 │
└─────────────────────────────────────────────────┘
```

---

## 14. Tech Stack & Deployment

### 14.1. Stack

| Layer | Công nghệ |
|---|---|
| Frontend | Next.js 15 (App Router), React 19, TypeScript (strict), Tailwind CSS 4, Shadcn/UI, Lucide React |
| Backend | Next.js API Routes (Node 20), JWT via `jose`, bcryptjs |
| Database | MongoDB Atlas (cluster M0+) — Vector Search + Atlas Search + Triggers |
| Embedding | `nvidia/llama-nemotron-embed-vl-1b-v2:free` (2048-d) via OpenRouter |
| Deployment | Dokploy (Docker) + GitLab CI/CD pipeline |

### 14.2. Cấu trúc thư mục

```
src/
├── app/
│   ├── (dashboard)/        # Layout + routes (page.tsx, analytics/)
│   └── api/
│       ├── auth/           # register, login, logout, me
│       ├── recommend/      # POST /api/recommend (CORE)
│       ├── trending/       # GET /api/trending  (CORE)
│       ├── history/        # like, save, cook, view, GET /
│       ├── analytics/      # trending, ingredients
│       ├── search/         # autocomplete, facets
│       ├── recipes/        # [id]/, list
│       └── users/          # me/, [id]/preferences, [id]/similar
├── components/
│   ├── fridgemind/         # FridgeMindHome, RecipeCard, SearchBar, Feed, HistoryScreen, ...
│   ├── onboarding/         # OnboardingSurveyModal
│   ├── auth/               # AuthModal
│   └── ui/                 # Shadcn primitives
├── contexts/               # AuthContext, HistoryContext
├── hooks/                  # useHistory, useAutocomplete, useIngredients
├── lib/
│   ├── recommender.ts      # Hybrid Search + RRF + scoring (CORE)
│   ├── cf.ts               # User embedding update + CF boost (CORE)
│   ├── trending.ts         # Trending algorithm (CORE)
│   ├── embedding.ts        # generateEmbedding wrapper
│   ├── openai.ts           # OpenAI SDK singleton (OpenRouter compat)
│   ├── mongodb.ts          # MongoDB client singleton
│   └── auth.ts             # JWT sign/verify, bcrypt
└── types/index.ts          # Recipe, User, Interaction, Scoring types

scripts/                    # Seed + embed + index creation
docs/                       # Tài liệu này + technical specs riêng
atlas-search-indexes/       # JSON config cho Atlas Search index
```

---

## 15. MVP2 Roadmap — Tính năng tương lai

Chi tiết: [`docs/mvp2-roadmap.md`](./mvp2-roadmap.md). Highlights:

### 15.1. Context-aware personalization

| Feature | Mô tả | MongoDB feature dùng kèm |
|---|---|---|
| **Weather-based suggestions** | Trời mưa → lẩu/súp; nắng nóng → chè/salad | Cron + boost matrix mở rộng |
| **Geo-location suggestions** | Đặc sản vùng miền — bún bò miền Trung, hủ tiếu miền Nam | `$geoNear` + region tags |
| **Day-of-week / Holiday** | T7/CN boost món elaborate; Tết boost bánh chưng | Calendar mapping |
| **Household composition** | Có trẻ em → ít cay; người già → mềm | Extend `OnboardingPayload` |

### 15.2. MongoDB features nâng cao

| Feature | Lợi ích |
|---|---|
| **Native `$rankFusion`** (Atlas 8.1+) | Hybrid Search 1 query thay vì 2 + RRF app-layer |
| **Vector Quantization (int8 / binData)** | Giảm 24× dung lượng index, query nhanh 3-5× |
| **Change Streams** | Real-time event-driven: cook → update popularity ngay (thay vì cron 1h) |
| **Time Series Collection** | Lưu interactions dạng time-series → analytics nhanh 10× + `$densify`/`$fill` cho trend chart |
| **Atlas Search Synonyms** | "Phở" ≈ "pho" ≈ "noodle soup" |
| **Atlas Data Federation** | Archive recipe cũ lên S3, vẫn query được qua federated query |

### 15.3. Recommendation system nâng cao

- **Two-tower model**: train neural network thay cosine simple
- **Session-based recommendation**: short-term signal trong 1 session
- **MMR (Maximal Marginal Relevance)**: diversity re-ranking, tránh top 5 toàn món gà
- **Implicit negative feedback**: impression không click → soft negative signal
- **A/B testing infra**: GrowthBook + MongoDB feature flag

### 15.4. UX nâng cao

- **Voice input** (Web Speech API): "Có thịt heo, dưa cải" → parse ingredients
- **Camera scan tủ lạnh** (GPT-4V / YOLO): chụp ảnh tủ → detect nguyên liệu
- **Meal plan tuần**: constraint satisfaction — optimize nguyên liệu chung + đa dạng
- **Social proof realtime**: "12 người đang nấu món này trong 1h qua"
- **Web Push notifications**: 17h "Đến giờ chuẩn bị bữa tối — hôm nay nấu gì?"

### 15.5. Data quality

- **Cuisine taxonomy standardization** (LLM-assisted migration) — chuẩn hoá 300+ giá trị lộn xộn thành taxonomy 3 chiều: `country`, `technique`, `category`
- **Tags controlled vocabulary** (~50 tags chính) + synonym mapping
- **Nutrition enrichment** từ `instructions` text qua LLM

---

## Phụ lục — Tài liệu chi tiết theo chủ đề

| Topic | File |
|---|---|
| Recipe embedding strategy | [`docs/recipe-embedding.md`](./recipe-embedding.md) |
| User embedding (Bayesian blend) | [`docs/user-embedding.md`](./user-embedding.md) |
| Recommend API algorithm | [`docs/recommend-api.md`](./recommend-api.md) |
| Trending algorithm (3 layers) | [`docs/trending-algorithm.md`](./trending-algorithm.md) |
| Popularity Atlas Trigger | [`docs/popularity-score.md`](./popularity-score.md) |
| Seeding & embed scripts | [`docs/seeding-guide.md`](./seeding-guide.md) |
| MVP2 roadmap | [`docs/mvp2-roadmap.md`](./mvp2-roadmap.md) |
| MongoDB advanced features (add-ons) | [`docs/add-on.md`](./add-on.md) |

---

**Author:** Team FridgeMind AI
**Live demo:** _(https://fridgemind.justme.publicvm.com/)_
**Submission:** MUGVN Mini Hackathon 2026 — Phase 1, 31/05/2026

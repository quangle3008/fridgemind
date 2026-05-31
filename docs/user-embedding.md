# 👤 User Embedding — Thiết kế & Giải thích

> Tài liệu giải thích cách FridgeMind tính `users.embedding` — vector đại diện "taste graph" của user, dùng cho Collaborative Filtering qua MongoDB Vector Search.

---

## 1. Vấn đề

Mỗi user có **2 nguồn thông tin** để mô tả khẩu vị:

| Nguồn | Lúc nào có | Phản ánh điều gì |
|---|---|---|
| **Profile** (region, persona, cuisines, diet, spice level, disliked) | Ngay từ lúc đăng ký | Khẩu vị **khai báo** — user *nghĩ* mình thích gì |
| **Interactions** (cook/like/save trên các recipe) | Sau khi dùng app | Khẩu vị **thực tế** — user *thực sự* tương tác với gì |

Câu hỏi cốt lõi: **trộn 2 nguồn này theo tỉ lệ nào?**

### Tại sao không chỉ dùng interactions?

- User mới (vừa đăng ký, chưa cook gì) → không có interactions → **không có embedding** → CF không hoạt động → cold-start problem.
- Profile có sẵn nhưng bị bỏ phí.

### Tại sao không chỉ dùng profile?

- Profile là **lời khai**, có thể không khớp hành vi thật.
  - Ví dụ: user khai thích "Italian" nhưng cook 50 món Việt → interactions chính xác hơn.
- Không phân biệt được giữa các user cùng khai profile giống nhau.

→ **Phải kết hợp cả 2**, với tỉ lệ phụ thuộc vào lượng data.

---

## 2. Công thức tổng quát

```
profile_vec     = embed("Region: X. Cuisines: Y. Diet: Z. ...")
interaction_vec = Σ(recipe_emb_i × score_i × timeDecay_i) / Σ(weights)
α               = 1 / (1 + N/5)
user_embedding  = α × profile_vec + (1-α) × interaction_vec
```

Trong đó:
- `N` = số positive interactions (cook/like/save) của user
- `α` = trọng số cho profile (0 → 1)
- `(1-α)` = trọng số cho interactions

```
Nguyên tắc thiết kế α

N = số interactions của user

α (profile weight) cần thoả:
- N = 0  → α = 1.0   (chưa có data, tin hoàn toàn vào profile)
- N tăng → α giảm   (càng nhiều data, càng tin interactions)
- N → ∞  → α → 0    (data đủ nhiều, profile chỉ là noise)
```

Ý nghĩa trực quan:
- User mới (N=0): "Tôi chưa biết bạn cook gì, dùng tạm thông tin bạn khai" → 100% profile
- User trung bình (N=5): "Đã có chút thông tin, kết hợp cả hai" → 50/50
- Power user (N=50): "Bạn đã cook đủ nhiều, hành vi thật quan trọng hơn lời khai" → 91% interactions
---

## 3. Giải thích từng dòng

### 3.1. `profile_vec` — embedding của profile text

```js
const profileText = [
  user.region              && `Region: ${user.region}`,
  user.persona?.length     && `Persona: ${user.persona.join(', ')}`,
  user.preferences.cuisines?.length && `Cuisines: ${user.preferences.cuisines.join(', ')}`,
  user.preferences.diet?.length     && `Diet: ${user.preferences.diet.join(', ')}`,
  `Spice level: ${user.preferences.spiceLevel}`,
  user.preferences.dislikedIngredients?.length
    && `Disliked: ${user.preferences.dislikedIngredients.join(', ')}`,
].filter(Boolean).join('. ');

// → "Region: Hà Nội. Persona: baker, dessert_lover. Cuisines: Italian, Thai.
//    Diet: vegetarian. Spice level: 3. Disliked: cilantro"

const profile_vec = await generateEmbedding(profileText);  // 1 API call
```

- **Có gọi API** embedding (cùng model với recipe).
- Cần dùng cùng model để 2 vector nằm cùng **không gian ngữ nghĩa** → cosine similarity có ý nghĩa.

### 3.2. `interaction_vec` — weighted centroid của recipe embeddings

```js
const sumVec = new Array(2048).fill(0);
let totalWeight = 0;

for (const interaction of interactions) {
  const recipeEmb = embeddingMap.get(interaction.recipeId);  // đã có trong DB
  const weight    = interaction.score * timeDecay(interaction.createdAt);
  totalWeight += weight;
  for (let i = 0; i < 2048; i++) {
    sumVec[i] += recipeEmb[i] * weight;
  }
}

const interaction_vec = sumVec.map(v => v / totalWeight);
```

- **Không gọi API** — chỉ là toán học trên vector đã có trong DB.
- Là **tâm trọng số** của các recipe user đã tương tác tích cực.

**Ví dụ cụ thể:**

```
i=1: cook recipe_A, score=5, 10 ngày trước  → w1 = 5 × e^(-0.005×10) = 4.75
i=2: like recipe_B, score=3, 30 ngày trước  → w2 = 3 × e^(-0.005×30) = 2.58
i=3: save recipe_C, score=4, 5  ngày trước  → w3 = 4 × e^(-0.005×5)  = 3.92

sum_vec = recipe_A × 4.75 + recipe_B × 2.58 + recipe_C × 3.92
interaction_vec = sum_vec / (4.75 + 2.58 + 3.92)
```

#### Interaction scores

| Action | Score | Lý do |
|---|---|---|
| view | 1 | Tín hiệu yếu, chỉ click vào xem |
| like | 3 | Có ý kiến tích cực rõ ràng |
| save | 4 | Có ý định cook trong tương lai |
| cook | 5 | Tín hiệu mạnh nhất, đã thực sự nấu |
| dislike | -2 | Negative — không tính vào interaction_vec (filter `score > 0`) |

#### Time decay

```
timeDecay = e^(-λ × daysOld), với λ = 0.005
```

| daysOld | timeDecay | Diễn giải |
|---|---|---|
| 0 | 1.00 | Hôm nay |
| 30 | 0.86 | 1 tháng trước |
| 100 | 0.61 | 3 tháng trước |
| 200 | 0.37 | 6 tháng trước |
| 365 | 0.16 | 1 năm trước |

**Tại sao cần?** Khẩu vị thay đổi theo thời gian. Interaction càng cũ thì càng ít phản ánh sở thích *hiện tại*.

### 3.3. `α = 1 / (1 + N/5)` — dynamic blend weight

**Yêu cầu thiết kế:**

| N | α phải bằng | Lý do |
|---|---|---|
| 0 | 1.0 | Chưa có interaction → tin 100% profile |
| Tăng dần | Giảm dần | Càng nhiều data → càng tin interactions |
| ∞ | 0 | Data đủ nhiều → profile chỉ là noise |

Hàm `α = 1/(1 + N/k)` thoả cả 3 → đáp án tự nhiên.

**Tại sao chọn `k = 5`?**

Giải phương trình `α = 0.5`:
```
0.5 = 1 / (1 + N/k)  ⟹  N = k
```

→ `k` chính là **"số interactions cần để profile và interactions ngang nhau"**.

Chọn k=5 nghĩa là: *"sau ~5 lần cook/like/save thì pattern đã đủ rõ để cân bằng với lời khai"*.

| k | Ý nghĩa |
|---|---|
| 3 | Tin interactions rất nhanh |
| **5** | **Cân bằng vừa phải (mặc định)** |
| 10 | Cẩn trọng, profile chi phối lâu hơn |
| 20 | Profile chi phối rất lâu |

**Bảng α với k=5:**

| N | α (profile) | 1-α (interaction) | Diễn giải |
|---|---|---|---|
| 0 | 1.00 | 0.00 | 100% profile (cold-start) |
| 2 | 0.71 | 0.29 | Profile vẫn chính |
| 5 | 0.50 | 0.50 | Cân bằng |
| 10 | 0.33 | 0.67 | Interactions ưu thế |
| 20 | 0.20 | 0.80 | Profile vai trò phụ |
| 50 | 0.09 | 0.91 | Hầu như chỉ dùng interactions |
| 100 | 0.05 | 0.95 | Profile gần như bỏ qua |

**Đồ thị:**

```
α
1.0 ┤●
0.8 ┤ ●
0.6 ┤   ●
0.5 ┤     ●─── (N=5, cân bằng)
0.4 ┤       ●
0.3 ┤         ●
0.2 ┤            ●
0.1 ┤                ●─────●─────●
0.0 └────┬────┬────┬────┬────┬─── N
     0   5   10   20   50  100
```

### 3.4. `user_embedding = α × profile_vec + (1-α) × interaction_vec`

```js
const user_embedding = new Array(2048);
for (let i = 0; i < 2048; i++) {
  user_embedding[i] = alpha * profile_vec[i] + (1 - alpha) * interaction_vec[i];
}
```

- Vector kết quả "nằm giữa" 2 vector gốc theo tỉ lệ α.
- **Đây là vector duy nhất** được lưu vào DB.

---

## 4. Lưu gì vào DB?

**Chỉ 1 vector duy nhất** vào field `embedding`:

```js
{
  _id: ObjectId("..."),
  name: "Linh Nguyễn",
  region: "Hà Nội",
  persona: ["baker"],
  preferences: { ... },
  embedding: [0.15, 0.35, 0.30, ..., 0.08]  // ← 2048 floats, đã trộn xong
  createdAt: ...
}
```

**Không lưu** `profile_vec` và `interaction_vec` riêng vì:

1. **Vector Search chỉ query 1 field** — `$vectorSearch` cần một path duy nhất.
2. **Tiết kiệm storage** — 1 vector ~16KB, lưu 3 vector = 48KB × số users.
3. Chúng chỉ là **biến trung gian** trong lúc tính.

---

## 5. Khi nào tính lại embedding?

| Sự kiện | Lý do | Hành động |
|---|---|---|
| User cập nhật preferences/persona/region | `profile_vec` thay đổi | Re-compute |
| User có interaction mới (cook/like/save) | `interaction_vec` và N thay đổi | Re-compute |
| User đăng ký mới | Profile có, chưa có interactions (N=0) | Compute lần đầu, α=1 |
| Batch job định kỳ | Sync lại toàn bộ users | `node scripts/embed-users.mjs` |

---

## 6. Trường hợp đặc biệt N=0 (cold-start)

Công thức tổng quát tự handle cold-start một cách đẹp:

```
N = 0
α = 1/(1 + 0/5) = 1.0
user_embedding = 1.0 × profile_vec + 0.0 × interaction_vec
              = profile_vec
```

→ Không cần if/else đặc biệt, công thức tự cho ra kết quả đúng.

---

## 7. Tổng kết số API calls

| Trường hợp | API calls |
|---|---|
| 1 user mới (N=0) | 1 (chỉ profile_vec) |
| 1 user có interactions | 1 (profile_vec); recipe embeddings đã có sẵn |
| Batch 100 users | 100 calls (có thể batch 20/call → 5 calls nếu API support) |

**Recipe embeddings KHÔNG gọi lại** — đã có trong DB từ `embed-recipes.mjs`.

---

## 8. Liên hệ với lý thuyết — Bayesian Shrinkage

Pattern này là **Bayesian shrinkage** kinh điển:

```
estimate = α × prior + (1-α) × evidence
```

- **Prior** (profile): kiến thức nền, có sẵn nhưng không chính xác
- **Evidence** (interactions): dữ liệu thực tế, càng nhiều càng đáng tin
- **α**: shrinkage factor, "co" kết quả về prior khi evidence yếu

Cùng nguyên lý dùng trong:
- **IMDB rating** — phim ít rating thì rating bị "kéo" về trung bình toàn bộ phim
- **Netflix scoring** — regularized scores
- **Reddit hot algorithm** — Wilson score interval
- **Beta-Binomial conjugate prior** trong A/B testing

---

## 9. Cách dùng `user_embedding` ở downstream

### 9.1. Vector Search để tìm similar users

```js
db.users.aggregate([
  {
    $vectorSearch: {
      index: 'user_vector_index',
      path: 'embedding',
      queryVector: currentUser.embedding,
      numCandidates: 100,
      limit: 20,
    }
  },
  { $match: { _id: { $ne: currentUser._id } } },  // loại bản thân
])
```

→ Trả về 20 user có "taste graph" gần nhất.

### 9.2. CF boost cho recipes

```
Tìm 20 similar users
  → Aggregate interactions của họ trên candidate recipes
  → Recipe nào được nhiều similar users cook/like → boost cao
```

Chi tiết xem [src/lib/cf.ts](../src/lib/cf.ts) — hàm `getCFBoost`.

---

## 10. Index cần tạo trên MongoDB Atlas

```json
{
  "name": "user_vector_index",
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

> ⚠️ `numDimensions` phải khớp với model đang dùng (xem `EMBEDDING_MODEL` trong `.env.local`):
> - `text-embedding-3-small` → 1536
> - `nvidia/llama-nemotron-embed-vl-1b-v2:free` → 2048

---

## 11. References

- Code chính: [src/lib/cf.ts](../src/lib/cf.ts) — `updateUserEmbedding()`
- Batch script: [scripts/embed-users.mjs](../scripts/embed-users.mjs)
- Embed function: [src/lib/embedding.ts](../src/lib/embedding.ts)
- Recipe embedding doc: [docs/recipe-embedding.md](./recipe-embedding.md) *(TODO)*
- Schema gốc: [FRIDGEMIND_AI_HACKATHON.md](../FRIDGEMIND_AI_HACKATHON.md) — section "users"

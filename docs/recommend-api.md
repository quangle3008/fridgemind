# API `/api/recommend` — Gợi ý món ăn từ nguyên liệu

> Tài liệu mô tả chi tiết công dụng, thuật toán, các thành phần tham gia chấm điểm, ý nghĩa từng chỉ số, và hành vi khác biệt giữa **user đã đăng nhập** và **guest**.
>
> File nguồn:
> - Route: [src/app/api/recommend/route.ts](../src/app/api/recommend/route.ts)
> - Thuật toán: [src/lib/recommender.ts](../src/lib/recommender.ts)
> - CF (Collaborative Filtering): [src/lib/cf.ts](../src/lib/cf.ts)
> - User embedding: [src/lib/embedding.ts](../src/lib/embedding.ts) + [docs/user-embedding.md](./user-embedding.md)
> - Recipe embedding: [docs/recipe-embedding.md](./recipe-embedding.md)

---

## 1. Công dụng

Nhận **danh sách nguyên liệu** người dùng có sẵn (ví dụ trong tủ lạnh), trả về **danh sách món ăn** được xếp hạng theo độ phù hợp. Mục tiêu:

1. Món có nhiều nguyên liệu trùng với input → ưu tiên (tận dụng thực phẩm sẵn có).
2. Hợp khẩu vị **cá nhân** (cuisine, flavor, persona, dislikes) nếu đã đăng nhập.
3. Hợp khẩu vị **của những người có taste giống bạn** (CF — collaborative filtering).
4. Có yếu tố phổ biến (popularity) để tránh gợi món quá lạ — trừ khi user chọn preset `adventurous`.
5. Trả kèm **explanation** (matched/missing ingredients, CF signal, popularity note) để giải thích vì sao món được gợi ý.

---

## 2. Endpoint

**`POST /api/recommend`**

### Request body

```json
{
  "ingredients": ["thịt bò", "hành tây", "cà chua"],
  "userId": "65f...",        // optional. Bắt buộc là ObjectId hợp lệ nếu truyền
  "preset": "balanced"        // optional: "familiar" | "balanced" | "adventurous". Default = "balanced"
}
```

- `ingredients` **bắt buộc**, mảng không rỗng. Nếu thiếu → 400.
- `userId` không bắt buộc. Không có → chế độ **guest** (xem §6).
- `preset` không hợp lệ → tự fallback `balanced`.

### Response

```json
{
  "results": [
    {
      "recipe": { /* full recipe doc, KHÔNG có field embedding */ },
      "finalScore": 0.83,
      "scores": {
        "vector": 0.91,
        "ingredientMatch": 0.75,
        "collaborative": 0.42,
        "popularity": 0.68,
        "metadata": 0.50
      },
      "explanation": {
        "matchedIngredients": ["thịt bò", "hành tây"],
        "missingIngredients": ["tỏi", "nước mắm"],
        "matchRatio": "2/4 ingredients matched",
        "cfSignal": "Liked by users with similar taste",
        "popularityNote": "Moderately popular recipe"
      }
    }
  ],
  "total": 10
}
```

Số lượng tối đa bằng `FEED_TOTAL_LIMIT` (xem [src/lib/constants.ts](../src/lib/constants.ts)).

---

## 3. Pipeline xử lý (5 bước)

Code: [src/lib/recommender.ts:109](../src/lib/recommender.ts#L109)

### Bước 1 — Embed query nguyên liệu

```
queryText = ingredients.join(", ")
queryVector = generateEmbedding(queryText)   // gọi model embedding
```

→ chuyển danh sách nguyên liệu thành **vector ngữ nghĩa**.

### Bước 2 — Vector Search lấy 30 candidate

MongoDB Atlas `$vectorSearch` trên collection `recipes`, index `recipe_vector_index`, field `embedding`:

- `numCandidates: 150` (mức quét rộng để chọn lọc chất lượng)
- `limit: 30` (số candidate trả về để rerank)

Mỗi candidate có thêm `vectorScore = $meta.vectorSearchScore` (cosine similarity, 0–1).

**Vì sao chỉ lấy 30?** Vector search trả về món **gần ngữ nghĩa** nhất với query. 30 đủ đa dạng để bước rerank phía sau (CF + metadata + ingredient match) có không gian sắp xếp, đồng thời rẻ về compute.

### Bước 3 — Lấy CF boost + user profile (chỉ nếu đăng nhập)

Nếu có `userId` hợp lệ:

- `getCFBoost(db, userId, candidateIds)` → `Map<recipeId, boost 0–1>`
- `users.findOne({_id: userId})` → lấy preferences/persona để tính metadata match

Cả hai chạy song song. Nếu lỗi → fallback về `boost = 0`, `user = null` (không crash request).

Chi tiết CF: xem §5.

### Bước 4 — Chấm điểm từng candidate

Với mỗi recipe trong 30 candidate, tính 5 sub-score (mỗi cái 0–1), sau đó tổ hợp tuyến tính theo weights của preset:

```
finalScore = w.vector          * vectorScore
           + w.ingredientMatch * ingredientMatch
           + w.collaborative   * cfBoost
           + w.popularity      * popularityScore
           + w.metadata        * metadataScore
```

### Bước 5 — Sort & trả top N

Sắp theo `finalScore` giảm dần, cắt theo `limit`.

---

## 4. Ý nghĩa từng chỉ số (sub-score)

Tất cả đều **chuẩn hoá về [0, 1]** để có thể trộn tuyến tính.

### 4.1 `vector` — Độ tương đồng ngữ nghĩa

- Nguồn: cosine similarity giữa `queryVector` (embed từ ingredients input) và `recipe.embedding`.
- 1.0 = giống ngữ nghĩa tuyệt đối; 0 = không liên quan.
- **Ý nghĩa**: bắt được những món "đúng tinh thần" ngay cả khi tên nguyên liệu không trùng từng chữ. Ví dụ input "ức gà" có thể vẫn match "salad gà nướng" dù từ ngữ khác.
- Recipe embedding chỉ dùng nguyên liệu (xem [docs/recipe-embedding.md](./recipe-embedding.md) §9.3) → giữ vector "thuần", còn cá nhân hoá được làm ở `metadata`.

### 4.2 `ingredientMatch` — Tỷ lệ trùng nguyên liệu (literal)

Code: `matchIngredients()` tại [src/lib/recommender.ts:18](../src/lib/recommender.ts#L18).

```
score = matched.length / recipeIngredients.length
```

- So khớp chuỗi (lowercase + trim) theo cả 2 chiều: `inputName.includes(recipeName)` hoặc ngược lại.
- 1.0 = mọi nguyên liệu của món đều có trong tủ; 0 = không có cái nào.
- **Ý nghĩa**: bảo đảm tính **khả thi nấu ngay** — vector có thể gợi món hay nhưng nếu thiếu 8/10 nguyên liệu thì vô dụng.
- Trả kèm `matched` / `missing` cho explanation.

### 4.3 `collaborative` (cfBoost) — Tín hiệu từ user có taste giống bạn

Xem §5 chi tiết. Tóm tắt:
- Tìm 20 user "giống bạn nhất" (qua vector embedding của user, fallback recipe-overlap).
- Đếm xem trong 30 candidate, món nào được nhóm đó tương tác tích cực nhiều nhất.
- Chuẩn hoá: `boost = totalScore / maxScore` → top món có CF mạnh nhất = 1.0.
- **Ý nghĩa**: "những người ăn giống bạn cũng thích món này". Chỉ có giá trị nếu đăng nhập + có tương tác trước đó.

### 4.4 `popularity` — Độ phổ biến toàn cục

```
popularityScore = recipe.popularity / 100
```

- `recipe.popularity` hiện đang được seed từ rating CSV (static), giá trị 0–100.
- **Ý nghĩa**: chống món quá lạ với user mới. Trong preset `adventurous` weight gần như = 0 để khuyến khích khám phá.
- ⚠️ Hiện chưa cập nhật từ interaction thật — xem TODO ở [memory project_recipe_popularity](../../.claude/projects/-home-quang-code-FRIDGEMIND-AI/memory/project_recipe_popularity.md).

### 4.5 `metadata` — Match hồ sơ cá nhân

Code: `computeMetadataMatch()` tại [src/lib/recommender.ts:44](../src/lib/recommender.ts#L44).

| Yếu tố | Điểm cộng/trừ | Ghi chú |
|---|---|---|
| Cuisine của món ∩ user.preferences.cuisines | **+0.5** | bất kỳ giao nào |
| Tag ∈ persona ∪ cuisines | **+0.1 mỗi tag**, cap **0.3** | |
| Flavor ∈ preferredFlavors | **+0.1 mỗi flavor**, cap **0.2** | |
| Có **disliked ingredient** | **−0.5** | dùng để đẩy món "ghét" ra sau |
| Final | clamp về [0, 1] | |

- Nếu `user = null` → trả 0.
- **Ý nghĩa**: cá nhân hoá hậu kỳ. Nhờ tách khỏi embedding, có thể đổi sở thích mà không cần re-embed recipe.

---

## 5. Cách tìm "user giống bạn" (CF) chi tiết

Code: [src/lib/cf.ts](../src/lib/cf.ts).

### 5.1 Tìm similar users — 2 đường, có fallback

**Đường chính (vector-based):** `getSimilarUserIds()` [cf.ts:208](../src/lib/cf.ts#L208)
- Đọc `user.embedding` (vector taste cá nhân, công thức ở [docs/user-embedding.md](./user-embedding.md)).
- `$vectorSearch` trên `users` collection, index `user_vector_index`.
- Lấy `limit+1` để tự loại self (cosine với chính mình luôn = 1), giữ 20.

**Fallback (recipe-overlap):** dùng khi user chưa có embedding (mới tạo) hoặc vector search lỗi.
- Lấy tất cả recipe user đã tương tác tích cực (`score > 0`).
- Tìm user khác có positive interaction trên cùng các recipe đó.
- Group theo userId, sort theo số recipe overlap giảm dần.

### 5.2 Tính boost cho từng candidate

Sau khi có 20 similar users:

```js
aggregate interactions where userId ∈ similarUsers
                          AND recipeId ∈ candidateIds
                          AND score > 0
group by recipeId: totalScore = Σ score
boost[recipe] = totalScore / max(totalScore)   // normalize
```

- Recipe được nhiều similar user tương tác tích cực → boost cao.
- `INTERACTION_SCORES`: `view=1, like=3, save=4, cook=5, dislike=-2` ([types/index.ts:63](../src/types/index.ts#L63)). `cook` đáng tin nhất → trọng số lớn nhất.
- Hiện code có chú thích về time decay nhưng aggregation **chưa apply decay** trong pipeline (chỉ có ở `updateUserEmbedding`). Đây là điểm có thể cải thiện sau.

### 5.3 Explainability cho CF

`buildExplanation()` map boost → câu giải thích tiếng Anh:
- `> 0.7` → "Very popular among users with similar taste"
- `> 0.3` → "Liked by users with similar taste"
- `> 0` → "Occasionally liked by similar users"
- `= 0` → null (không hiện)

---

## 6. Hành vi: Đăng nhập vs Guest

| Khía cạnh | Đăng nhập (có `userId`) | Guest (không `userId`) |
|---|---|---|
| Vector search | ✅ chạy | ✅ chạy |
| `vector` score | ✅ | ✅ |
| `ingredientMatch` | ✅ | ✅ |
| `popularity` | ✅ | ✅ |
| `collaborative` (CF) | ✅ nếu có embedding **hoặc** có positive interactions. Nếu không có cả 2 → 0 | ❌ luôn = 0 |
| `metadata` (cuisine/flavor/dislikes) | ✅ nếu user document tồn tại | ❌ luôn = 0 |
| Kết quả thực tế | Cá nhân hoá đầy đủ | **Vector + ingredient + popularity only** — như "anonymous semantic search" |

### Cold start (đăng nhập nhưng chưa có data)

- User mới tạo, **chưa có embedding** và **chưa có interaction**:
  - CF = 0, metadata vẫn tính được từ preferences profile (nếu user đã điền cuisine/persona/flavors lúc onboarding).
- User có profile, **chưa có interaction**:
  - `user.embedding` được tính từ profile_vec (α=1) → vector search user-vs-user vẫn chạy → có thể có CF.
- User có interaction, **profile rỗng**:
  - Embedding = interaction_vec (α=0) → CF vẫn hoạt động, metadata = 0.

Công thức blend: `embedding = α * profile_vec + (1-α) * interaction_vec`, `α = 1 / (1 + N/5)`.

---

## 7. Scoring presets — tại sao kết quả ra A mà không phải B

Định nghĩa: [src/types/index.ts:102](../src/types/index.ts#L102).

| Preset | vector | ingredientMatch | collaborative | popularity | metadata | Kịch bản |
|---|---|---|---|---|---|---|
| `familiar` 😊 | 0.30 | 0.25 | **0.20** | **0.10** | 0.15 | Ưu tiên món nhiều người thích + hợp gu sẵn có. Ít bất ngờ. |
| `balanced` ⚖️ (default) | **0.55** | 0.25 | 0.08 | 0.02 | 0.10 | Cân giữa ngữ nghĩa và khả thi. CF/popularity chỉ phá hoà khi sát điểm. |
| `adventurous` 🌟 | **0.60** | 0.30 | 0.03 | 0.02 | 0.05 | Tối đa hoá ngữ nghĩa + khả thi nấu. Bỏ qua thị hiếu đám đông để gợi món lạ. |

**Cùng input, đổi preset → đổi thứ tự.** Ví dụ một món vector=0.7, ingredient=0.6, cf=0.9, pop=0.8, meta=0.5:
- familiar: `0.3·0.7 + 0.25·0.6 + 0.20·0.9 + 0.10·0.8 + 0.15·0.5 = 0.695`
- adventurous: `0.6·0.7 + 0.30·0.6 + 0.03·0.9 + 0.02·0.8 + 0.05·0.5 = 0.668`

→ Món "hot" sẽ tụt hạng trong `adventurous`, nhường chỗ cho món vector cao mà không hot.

---

## 8. Vì sao món X xuất hiện mà món Y không?

Có 3 cửa lọc, hỏi theo thứ tự:

1. **Vector search ngưỡng top 30** — món Y có thuộc top 30 cosine-similar với query không? Nếu không → bị loại từ Bước 2, mọi điểm khác vô nghĩa. Cách kiểm tra: query thẳng `$vectorSearch` với `limit: 100` để xem rank của Y.
2. **Composite score** — trong 30 candidate, finalScore của Y có thấp hơn các món khác không? In `scores` ra để xem sub-score nào "ăn điểm".
3. **Trùng nguyên liệu** — Y có nhiều `missing` thì `ingredientMatch` thấp; nếu đồng thời cũng không hợp metadata + không có CF → tụt hạng.

Một số tình huống thường gặp:
- "Vì sao món lạ lên đầu?" → preset `adventurous` hoặc CF/popularity thấp ở mọi candidate khiến vector dominate.
- "Vì sao món tôi ghét vẫn xuất hiện?" → user chưa đặt `preferences.dislikedIngredients`, nên metadata không trừ −0.5.
- "Vì sao đăng nhập rồi mà giống guest?" → user chưa có embedding **và** chưa có positive interaction → CF = 0; profile rỗng → metadata = 0. Cần điền preferences hoặc tương tác (like/save/cook) vài món.

---

## 9. Error handling

- `ingredients` rỗng/thiếu → **400** `{ error: "ingredients must be a non-empty array" }`.
- `userId` không phải ObjectId hợp lệ → bỏ qua, treat như guest (không lỗi).
- CF/user lookup throw → catch, tiếp tục với boost = 0.
- Vector search trả 0 candidate → trả `{ results: [], total: 0 }` (200).
- Lỗi không kỳ vọng → **500** `{ error: "Internal server error" }`, log `[POST /api/recommend]`.

---

## 10. Các cải thiện đã ghi nhận

- Apply time decay vào CF aggregation (hiện chỉ comment, chưa thực thi).
- Cập nhật `popularity` động từ interactions thay vì static CSV.
- Diversify (MMR) trong top N để tránh trả 10 món na ná nhau.
- Thêm filter cứng (diet, allergens) trước khi vector search thay vì chỉ trừ điểm.

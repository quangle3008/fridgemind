# 🔥 Trending Algorithm — Thiết kế & Giải thích

> Tài liệu mô tả thuật toán tính trending của FridgeMind: kết hợp **time-decay scoring**, **time-of-day boost**, và **personalization layer** dựa trên user embedding.

---

## 1. Vấn đề: "Trending" nghĩa là gì?

Hầu hết app gợi ý dùng 1 trong 2 cách dở sau:

| Cách làm | Vấn đề |
|---|---|
| **Static popularity** (sort theo `rating.avg`, `popularity` có sẵn) | Không phản ánh **đang trending** — chỉ là "đã từng nổi tiếng" |
| **Fixed window** ("top trong 24h") | App mới ít user → window trống → không có gì hiện ra |

FridgeMind giải bài toán này bằng **3 lớp scoring kết hợp**:

```
final_score = trending_score          (lớp 1: hành vi cộng đồng có decay)
            + time_of_day_boost       (lớp 2: ngữ cảnh thời gian)
            + personalization_score   (lớp 3: chỉ khi user đã login)
```

Mỗi lớp giải quyết 1 bài toán riêng. Bỏ bất kỳ lớp nào, hệ thống vẫn chạy (graceful degradation).

---

## 2. Lớp 1 — Time-decay Trending Score

### 2.1 Công thức

Với mỗi recipe `r`, tổng hợp **tất cả interactions** (view/like/save/cook) và áp **exponential decay theo tuổi**:

```
trending_score(r) = Σ  w(action_i) × e^(-λ × hours_ago_i)
                   i∈I(r)
```

Trong đó:
- `I(r)` — tập tất cả interactions tới recipe `r`
- `w(action)` — trọng số hành động (xem bảng 2.2)
- `λ` — hằng số decay (đề xuất `λ = 0.05`)
- `hours_ago_i` — số giờ từ `interaction.createdAt` đến hiện tại

### 2.2 Trọng số hành động

| Action | Weight | Lý do |
|---|---:|---|
| `cook` | **5** | Tín hiệu mạnh nhất — user thực sự bỏ thời gian nấu |
| `save` | **4** | Có ý định nấu trong tương lai |
| `like` | **3** | Thích nhưng chưa cam kết |
| `view` | **1** | Chỉ tò mò, có thể vô tình bấm |
| `dislike` | **−2** | Tín hiệu âm — chống lại trending giả |

> Tỉ lệ 5:4:3:1 không phải tùy hứng — phản ánh **mức cam kết** (commitment level) của user. Tham khảo từ YouTube watch-time, TikTok For You, Pinterest pin-score.

### 2.3 Decay constant `λ`

`λ = 0.05` được chọn để có **half-life ≈ 14 giờ**:

```
e^(-0.05 × 14) ≈ 0.5
```

Nghĩa là interaction 14 giờ trước **chỉ còn đóng góp 50%** so với interaction vừa xảy ra. Sau 28 giờ còn 25%, sau 48 giờ còn ~9%, sau 1 tuần còn ~0.05%.

| Tuổi interaction | Giá trị còn lại |
|---|---:|
| 0h (vừa xảy ra) | 100% |
| 6h | 74% |
| 14h (half-life) | 50% |
| 24h (1 ngày) | 30% |
| 48h (2 ngày) | 9% |
| 168h (1 tuần) | 0.02% |

### 2.4 Tại sao decay tốt hơn fixed window?

| | Fixed window (24h) | Time decay |
|---|---|---|
| App ít user | Window trống → không có gì | Vẫn dùng được data cũ |
| Phản ứng nhanh với hit mới | Chậm — chờ data đủ trong 24h | Nhanh — interaction mới có weight cao nhất |
| Tham số | Cứng (24h hay 48h?) | Mềm (`λ` điều chỉnh được) |
| Implementation | Phải reindex liên tục | Tính 1 lần tại query time |

---

## 3. Lớp 2 — Time-of-day Boost

### 3.1 Ý tưởng

Cùng 1 món, **boost khác nhau theo giờ trong ngày**. Ví dụ: cháo gà 7h sáng nên xuất hiện cao hơn 9h tối; lẩu 7h tối nên xuất hiện cao hơn 7h sáng.

### 3.2 Khung giờ & nhóm món

Server đọc giờ hiện tại (timezone Asia/Ho_Chi_Minh), map sang **meal slot**:

| Khung giờ | Meal Slot | Đặc trưng món |
|---|---|---|
| 5h – 10h | `breakfast` | nhẹ, nhanh, dễ tiêu |
| 10h – 14h | `lunch` | no lâu, bữa chính |
| 14h – 17h | `snack` | nhẹ, đồ uống, tráng miệng |
| 17h – 21h | `dinner` | bữa chính, có thể phức tạp |
| 21h – 5h | `late_night` | nhẹ, dễ tiêu |

### 3.3 Phân loại recipe — dùng `totalTime` + keyword

Vì field `cuisine` trong DB không sạch (lẫn lộn quốc gia, nguyên liệu, tên công thức), không thể map trực tiếp. Thay vào đó dùng **2-stage classifier**:

**Stage 1: dựa vào `totalTime`** (luôn có sẵn, đáng tin)

```
totalTime < 20 phút           → nhóm "quick"     (sáng, chiều, đêm)
20 ≤ totalTime ≤ 60 phút      → nhóm "regular"   (trưa, tối)
totalTime > 60 phút           → nhóm "elaborate" (tối, cuối tuần)
```

**Stage 2: keyword detect trong `cuisine` + `tags` + `title`**

Quét chuỗi (lowercase) tìm keyword:

| Tag nội bộ | Keyword (Vi) |
|---|---|
| `breakfast` | "bữa sáng", "cháo", "ngũ cốc", "sinh tố", "bánh mì" |
| `light` | "salad", "súp", "rau củ", "lành mạnh", "thuần chay" |
| `snack` | "ăn nhẹ", "khai vị", "bánh quy", "tráng miệng", "kem" |
| `drink` | "đồ uống", "trà", "cocktail", "sinh tố" |
| `heavy_main` | "thịt bò", "thịt lợn", "gà", "hải sản", "cơm", "mì", "hầm", "nướng", "xào" |
| `comfort` | "súp gà", "cháo", "lẩu", "phở" |

### 3.4 Boost matrix

Boost cộng vào trending score (max boost = 200% trending score trung bình — đủ mạnh để hoán đổi mid-tier mà không lấn át top trending):

| Meal Slot \ Recipe Tag | breakfast | light | snack | drink | heavy_main | comfort |
|---|---:|---:|---:|---:|---:|---:|
| **breakfast** (5–10h) | +0.5 | +0.3 | +0.1 | +0.2 | −0.2 | +0.2 |
| **lunch** (10–14h) | 0 | +0.1 | 0 | 0 | +0.4 | +0.1 |
| **snack** (14–17h) | 0 | +0.1 | +0.5 | +0.3 | −0.1 | 0 |
| **dinner** (17–21h) | −0.1 | 0 | 0 | 0 | +0.5 | +0.3 |
| **late_night** (21–5h) | 0 | +0.3 | +0.2 | +0.1 | −0.3 | +0.3 |

Boost được **nhân với trending_score trung bình của top 100** để giữ scale cân bằng:

```
boost_normalized = boost × mean(top_100_trending_scores)
```

→ Time-of-day **không** lấn át trending score, chỉ là **tiebreaker thông minh** giữa các món tương đương.

### 3.5 Recipe không match keyword?

Fallback: dựa hoàn toàn vào Stage 1 (`totalTime`). Nếu vẫn không phân loại được, **boost = 0** — không phạt, để trending score tự quyết định.

---

## 4. Lớp 3 — Personalization (chỉ khi đăng nhập)

### 4.1 Ý tưởng

Trending toàn cục cho thấy món **đang hot**, nhưng có thể không hợp khẩu vị user. Lớp 3 **re-rank** top trending bằng cosine similarity với user embedding (xem [user-embedding.md](./user-embedding.md)).

### 4.2 Công thức

```
final_score(r, user) = α × trending_with_boost(r)
                     + (1-α) × cosine(user.embedding, r.embedding)
```

Với:
- `α = 0.65` — trending vẫn chiếm chính (để user thấy món mới, không bị filter bubble)
- `cosine ∈ [-1, 1]` được normalize về `[0, 1]` trước khi cộng

### 4.3 Tại sao `α = 0.65` chứ không phải 0.5?

- Quá cao (>0.8): mất cá nhân hóa, ai cũng thấy giống nhau
- Quá thấp (<0.5): mất tính "trending", thành "for you" thuần
- 0.65: cân bằng — discovery vẫn mạnh nhưng có hơi hướng cá nhân

### 4.4 User chưa có embedding

Một số trường hợp:
- User mới đăng ký, chưa interact gì → embedding chưa có
- Login lần đầu → embedding đang compute (fire-and-forget)

→ **Skip lớp 3**, dùng `final_score = trending_with_boost`. Không lỗi, không loading state.

---

## 5. Pipeline hoàn chỉnh

```
┌─────────────────────────────────────────────────────────┐
│ Input: userId (optional), now (server time)            │
└─────────────────────────────────────────────────────────┘
                          │
                          ▼
┌─────────────────────────────────────────────────────────┐
│ 1. Aggregate interactions với time decay                │
│    MongoDB pipeline:                                    │
│      - group by recipeId                                │
│      - sum(score × exp(-λ × hoursAgo))                  │
│      - sort desc, limit 100                             │
└─────────────────────────────────────────────────────────┘
                          │
                          ▼
┌─────────────────────────────────────────────────────────┐
│ 2. Lookup recipe metadata (cuisine, tags, totalTime)    │
│    + classify meal_slot từ giờ hiện tại                 │
│    + tính time_of_day_boost cho từng recipe             │
└─────────────────────────────────────────────────────────┘
                          │
                          ▼
              ┌───────────┴───────────┐
              │                       │
        userId có?                userId không
              │                       │
              ▼                       ▼
┌──────────────────────┐   ┌──────────────────────┐
│ 3a. Re-rank với      │   │ 3b. Skip lớp 3       │
│     user embedding   │   │     final = trending │
│     (α = 0.65)       │   │            + boost   │
└──────────────────────┘   └──────────────────────┘
              │                       │
              └───────────┬───────────┘
                          ▼
┌─────────────────────────────────────────────────────────┐
│ Output: top 18 recipes với explanation                  │
│   { trending_score, boost, personalization, reason }    │
└─────────────────────────────────────────────────────────┘
```

---

## 6. Tại sao thiết kế này tốt cho recommendation system

### 6.1 Giải quyết được các bài toán kinh điển

| Bài toán | Cách FridgeMind giải |
|---|---|
| **Cold-start** (user mới, không có data) | Lớp 1 + 2 vẫn chạy, không cần user info |
| **Filter bubble** (chỉ thấy món mình thích) | `α = 0.65` giữ discovery > personalization |
| **Popularity bias** (món cũ luôn top) | Time-decay tự động đẩy món cũ xuống |
| **Recency bias** (chỉ thấy món vừa post) | Trọng số action (cook > view) lọc nhiễu |
| **Context blindness** (không biết giờ) | Time-of-day boost theo meal slot |
| **Sparse data** (ít interaction) | Decay mềm dẻo hơn fixed window |

### 6.2 Tận dụng MongoDB toàn diện

- **Aggregation Pipeline** — tính trending score trong 1 query
- **Vector Search** — re-rank bằng embedding similarity
- **TTL Index** — auto-clean interactions cũ (optional)
- **Compound Index** trên `(recipeId, createdAt)` — query nhanh

### 6.3 Explainable

Mỗi recipe trả về kèm **breakdown** để user/judge hiểu *vì sao* nó được gợi ý:

```json
{
  "recipe": {...},
  "finalScore": 0.84,
  "scores": {
    "trending": 0.62,
    "timeOfDay": 0.15,
    "personalization": 0.07
  },
  "explanation": {
    "trendingNote": "12 người vừa nấu trong 6h qua",
    "timeNote": "Phù hợp bữa tối · 19h45",
    "personalNote": "Khớp khẩu vị (cosine 0.78)"
  }
}
```

### 6.4 Có thể đo lường

- A/B test các giá trị `λ`, `α` bằng CTR và cook-through-rate
- Track impression → click → cook để tính funnel
- So sánh với baseline (static popularity) bằng NDCG/MRR

---

## 7. Tham số có thể tune

| Tham số | Default | Range | Ảnh hưởng |
|---|---:|---|---|
| `λ` (decay) | 0.05 | 0.02 – 0.15 | Càng cao càng ưu tiên recent |
| `α` (trending vs personal) | 0.65 | 0.5 – 0.85 | Càng cao càng ít cá nhân hóa |
| Action weights | 5/4/3/1/-2 | — | Lưu ở `INTERACTION_SCORES` |
| Boost magnitude (`MAX_BOOST`) | 2.0 max | 0.5 – 3.0 | Càng cao thời gian càng quan trọng |
| Top-K aggregate | 100 | 50 – 500 | Trade-off speed vs diversity |

---

## 8. Implementation note

File chính: `src/app/api/trending/route.ts`

```typescript
// Pseudo-code
async function GET() {
  const now = new Date();
  const mealSlot = getMealSlot(now);          // breakfast/lunch/...
  const userId = await getOptionalUserId();

  // Stage 1: trending với decay
  const trending = await db.collection('interactions').aggregate([
    {
      $group: {
        _id: '$recipeId',
        score: {
          $sum: {
            $multiply: [
              '$score',
              { $exp: { $multiply: [-LAMBDA, hoursAgo('$createdAt', now)] } }
            ]
          }
        }
      }
    },
    { $sort: { score: -1 } },
    { $limit: 100 },
    { $lookup: { from: 'recipes', ... } },
  ]).toArray();

  // Stage 2: time-of-day boost
  const meanScore = mean(trending.map(t => t.score));
  const boosted = trending.map(t => ({
    ...t,
    boost: timeOfDayBoost(t.recipe, mealSlot) * meanScore,
  }));

  // Stage 3: personalization (optional)
  if (userId) {
    const user = await db.collection('users').findOne({ _id: userId });
    if (user?.embedding) {
      return rerank(boosted, user.embedding, ALPHA);
    }
  }

  return boosted.map(t => ({ ...t, finalScore: t.score + t.boost }));
}
```

---

## 9. Tham khảo học thuật

- **Time decay**: Hacker News ranking algorithm (Paul Graham), Reddit's "hot" sort
- **Multi-signal ranking**: YouTube "Deep Neural Networks for YouTube Recommendations" (Covington et al., 2016)
- **Context-aware recommendation**: Adomavicius & Tuzhilin, "Context-Aware Recommender Systems" (2011)
- **Hybrid CF + content**: Burke, "Hybrid Recommender Systems" (2002)

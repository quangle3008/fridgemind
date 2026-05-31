# 🚀 MVP2 Roadmap — Tính năng & Cải tiến tiếp theo

> Danh sách các tính năng và cải tiến được lên kế hoạch sau MVP1, sắp xếp theo độ ưu tiên và tác động vào chất lượng recommendation.

---

## 1. Personalization nâng cao

### 1.1 Gợi ý theo thời tiết

**Ý tưởng:** Trời mưa → boost món nóng (lẩu, súp, cháo); trời nắng nóng → boost món mát (chè, sinh tố, salad, gỏi); trời lạnh → boost món hầm/nướng/cay.

**Cách triển khai:**
- Tích hợp Weather API (OpenWeatherMap / WeatherAPI / Tomorrow.io)
- Cache kết quả 30 phút theo grid địa lý để giảm cost
- Map weather code → boost cho recipe tags:
  ```
  rain      → +0.3 cho soup, comfort, hot
  hot       → +0.3 cho drink, salad, cold, dessert
  cold      → +0.4 cho stew, grilled, spicy
  ```
- Cộng vào trending score cùng cấp với time-of-day boost

**Phụ thuộc:** Cần lấy được vị trí user trước (xem 1.2).

---

### 1.2 Gợi ý theo vị trí địa lý

**Ý tưởng:** Đặc sản vùng miền — user ở miền Trung thấy nhiều bún bò, mì Quảng; miền Nam thấy hủ tiếu, cơm tấm; miền Bắc thấy bún chả, phở.

**Cách triển khai:**
- Lấy location 3 cấp ưu tiên:
  1. User cho phép geolocation → tọa độ chính xác
  2. IP geolocation (MaxMind / ipapi) → tỉnh/thành
  3. User self-declare (đã có field `region` trong profile)
- Thêm field `region_tags` cho recipe (miền Bắc/Trung/Nam, hoặc tỉnh cụ thể)
- Boost recipe khớp region của user (+0.2 ~ +0.4)

**Lợi ích thêm:** Khi kết hợp weather thì location càng quan trọng — Hà Nội mưa khác Sài Gòn mưa.

---

### 1.3 Gợi ý theo ngày trong tuần / dịp lễ

**Ý tưởng:**
- T7/CN → boost món elaborate (lẩu, nướng, bún chả) vì có thời gian
- T2–T6 → boost món nhanh (<30 phút)
- Cận Tết → boost bánh chưng, giò chả, mứt
- Trung Thu → boost bánh nướng, bánh dẻo
- Giáng Sinh → boost gà tây, bánh khúc cây

**Cách triển khai:** Calendar mapping đơn giản, không cần API ngoài.

---

### 1.4 Gợi ý theo độ tuổi / thành phần gia đình

**Ý tưởng:**
- Có trẻ em → boost món ít cay, dễ ăn
- Người cao tuổi → boost món mềm, ít dầu mỡ
- Single → boost món 1 người (servings = 1)

**Cách triển khai:** Mở rộng `OnboardingPayload` thêm field `household` (children count, elderly, single/family).

---

## 2. Chuẩn hóa dữ liệu

### 2.1 Chuẩn hóa field `cuisine`

**Vấn đề hiện tại:** Field `cuisine` trong DB rất lộn xộn — lẫn lộn quốc gia ("Thái Lan"), kỹ thuật ("Nướng"), nguyên liệu ("Cà rốt"), và tên công thức cụ thể ("Công thức làm bánh muffin chuối"). Hơn 300 giá trị distinct.

**Cách giải quyết:**
1. **Tạo taxonomy chuẩn 3 chiều:**
   - `cuisine_country` — Vietnamese, Italian, Japanese, ... (chuẩn ISO)
   - `cuisine_technique` — Nướng, Xào, Hấp, Chiên, ...
   - `cuisine_category` — main, side, dessert, drink, snack, ...
2. **LLM-assisted migration:** Dùng Claude/GPT-4 phân loại lại tất cả recipe từ cuisine cũ vào taxonomy mới (1-time batch job).
3. **Validation:** Manual review top 500 recipe có nhiều interactions nhất.

**Lợi ích:**
- Time-of-day boost ở [trending-algorithm.md §3.3](./trending-algorithm.md#33-phân-loại-recipe--dùng-totaltime--keyword) Stage 2 (keyword detect) sẽ chính xác hơn rất nhiều. Hiện MVP1 phải fallback về Stage 1 (`totalTime`) cho ~40-60% recipe vì cuisine không match keyword nào.
- Weather boost mới khả thi — cần phân loại được "món nóng" vs "món mát" mà hiện tại không làm được với cuisine bẩn.
- Region boost (mục 1.2) chính xác hơn — phân biệt được "Phở Bắc" vs "Phở Nam".

---

### 2.2 Chuẩn hóa field `tags`

**Vấn đề:** Tags hiện tại có thể trùng lặp (`bữa sáng`, `sáng`, `breakfast`, `ăn sáng`) và không có canonical form.

**Cách giải quyết:**
- Định nghĩa controlled vocabulary cho tags (~50 tags chính)
- Mapping table cho synonyms
- Re-tag toàn bộ recipe qua LLM

---

### 2.3 Enrich metadata thiếu

**Vấn đề:** Một số recipe thiếu `totalTime`, `servings`, `nutrition`.

**Cách giải quyết:**
- LLM extract từ `instructions` text
- Fallback: estimate từ `cookTime + prepTime`, hoặc dùng median của cuisine

---

## 3. Recommendation system nâng cao

### 3.1 Two-tower model thay vì cosine similarity đơn

**Hiện tại:** User embedding và recipe embedding đều là vector 1536-d, similarity tính bằng cosine.

**Nâng cao:**
- Train two-tower neural network (user tower + item tower)
- Input user tower: profile + interaction history sequence + context (time/weather)
- Input item tower: recipe text + tags + image embedding
- Loss: contrastive learning trên positive (cook) vs negative (dislike/skipped)

**Lợi ích:** Capture được tương tác phi tuyến giữa context và preference.

---

### 3.2 Session-based recommendation

**Ý tưởng:** Trong 1 session, user vừa view món A → cần gợi ý món tương tự ngay, không chờ embedding update.

**Cách triển khai:**
- Lưu session state (list recipe vừa view) trong Redis/memory
- Thêm short-term signal vào re-ranking
- Implement bằng sequence model nhẹ (RNN/Transformer)

---

### 3.3 Diversity & Serendipity

**Vấn đề:** Top recommendations có thể đồng nhất (5 món gà liên tiếp).

**Cách giải quyết:**
- **MMR (Maximal Marginal Relevance):** Re-rank để giảm trùng lặp
  ```
  score'(r) = (1-β) × score(r) − β × max_sim(r, already_selected)
  ```
- **Exploration bonus:** Thỉnh thoảng inject 1-2 món random từ tail distribution

---

### 3.4 Negative feedback chính xác hơn

**Hiện tại:** Chỉ có `dislike` explicit. Implicit negative (impression nhưng không click) bị bỏ qua.

**Nâng cao:**
- Track impressions (recipe hiện trên feed nhưng user không bấm)
- Tỉ lệ impression/click thấp → negative signal yếu
- Adjust trending decay nhanh hơn cho recipe có nhiều impression nhưng ít click

---

### 3.5 A/B testing infrastructure

**Cần:**
- Framework chia user vào nhóm experiment (control vs variant)
- Tracking metrics: CTR, cook-through-rate, retention, NDCG
- Dashboard analytics riêng

**Stack đề xuất:** GrowthBook (open source) hoặc tự build với MongoDB + feature flag.

---

## 4. UX & Engagement

### 4.1 Voice input nhập nguyên liệu

**Ý tưởng:** Đứng trong bếp tay bẩn → nói "có thịt heo, dưa cải, hành lá" thay vì gõ.

**Triển khai:** Web Speech API + xử lý NLU đơn giản để extract ingredient.

---

### 4.2 Camera scan tủ lạnh

**Ý tưởng:** Chụp ảnh tủ lạnh → AI detect nguyên liệu.

**Triển khai:**
- Google Vision API / OpenAI GPT-4V
- Hoặc fine-tune YOLO trên dataset rau củ/thịt cá

---

### 4.3 Meal plan tuần

**Ý tưởng:** Lập kế hoạch 7 bữa tối, optimize:
- Tận dụng nguyên liệu chung (mua 1 lần dùng nhiều bữa)
- Đa dạng dinh dưỡng (không lặp protein)
- Cân bằng độ phức tạp (món nhanh xen kẽ món lâu)

**Triển khai:** Constraint satisfaction problem + LLM cho giải thích.

---

### 4.4 Social proof realtime

**Ý tưởng:** "12 người đang nấu món này trong 1h qua" — tăng trust và FOMO.

**Triển khai:** Đã có data interactions, chỉ cần expose trên UI.

---

### 4.5 Notification thông minh

**Ý tưởng:**
- 17h → "Đến giờ chuẩn bị bữa tối, hôm nay nấu gì?"
- Trời mưa → "Mưa rồi, lẩu thì sao?"
- Nguyên liệu hay mua → reminder check tủ

**Triển khai:** Web Push API + scheduled jobs.

---

## 5. Data & Analytics

### 5.1 User journey funnel

Track: impression → view → like/save → cook → review.

**Đo:** Đâu là điểm rớt nhiều nhất? Có phải recipe hiện không đủ hấp dẫn?

---

### 5.2 Recipe quality score

Composite score từ:
- Conversion rate (view → cook)
- Average time on page
- Drop-off rate trong reading instructions

→ Boost recipe quality cao, downrank recipe quality thấp.

---

### 5.3 Cohort retention

Phân tích retention theo cohort đăng ký:
- Cohort onboarding tốt vs không tốt
- Cohort dùng search vs trending vs history

→ Identify which features drive retention.

---

## 6. Performance & Scale

### 6.1 Pre-compute trending hourly

**Vấn đề:** Aggregate interactions mỗi request → tốn CPU khi nhiều user.

**Giải pháp:** Cron job 30 phút/lần → tính trending top 200 → cache MongoDB collection `trending_cache`. Endpoint chỉ đọc cache + apply time-of-day boost + personalization.

---

### 6.2 Vector Search index optimization

- Quantization (PQ) giảm 4-8x kích thước index
- Pre-filter trước Vector Search (cuisine, region) để giảm search space
- Hybrid search (keyword + vector) cho query có ingredient cụ thể

---

### 6.3 Edge caching

- Recipe detail (gần như immutable) → cache CDN
- Trending feed (no user) → cache 5 phút
- Personalized feed → cache 1 phút theo user

---

## 7. Lộ trình đề xuất

| Sprint | Tính năng | Lý do ưu tiên |
|---|---|---|
| **MVP2.1** | Chuẩn hóa cuisine + tags (2.1, 2.2) | Foundation cho mọi cải tiến khác |
| **MVP2.2** | Weather + Location (1.1, 1.2) | Differentiator rõ nét, marketing tốt |
| **MVP2.3** | Pre-compute trending + Vector index (6.1, 6.2) | Cần khi traffic tăng |
| **MVP2.4** | Camera scan + Voice input (4.1, 4.2) | UX wow factor |
| **MVP2.5** | A/B testing (3.5) + Analytics (5.x) | Đo lường để iterate |
| **MVP3** | Two-tower model + Session-based (3.1, 3.2) | Khi đã có đủ data để train |

---

## 8. Out-of-scope (không làm ngay)

- **Native mobile app** — PWA đủ cho MVP, native sau khi PMF rõ
- **Tích hợp grocery delivery** — out of core value, phụ thuộc partner
- **Community / social network** — phức tạp moderation, kéo focus
- **Premium subscription** — chưa đến lúc monetize

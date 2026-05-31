# FridgeMind AI — Hướng dẫn Seed & Embed Data

Tài liệu này mô tả cách khởi tạo hoặc reset toàn bộ dữ liệu trong MongoDB cho dự án FridgeMind AI.

---

## Tổng quan

Có 5 bước cần thực hiện theo thứ tự:

| Thứ tự | Hành động | Mục đích |
|--------|-----------|----------|
| 1 | `seed-recipes.mjs` | Import recipes từ CSV → MongoDB |
| 2 | `embed-recipes.mjs` | Sinh vector embedding cho từng recipe |
| 3 | `seed-users-interactions.mjs` | Tạo fake users + lịch sử tương tác |
| 4 | `embed-users.mjs` | Sinh vector embedding cho từng user |
| 5 | mongosh + Atlas UI | Tạo regular indexes và Vector Search indexes |

**Collections được tạo:** `recipes`, `users`, `interactions` trong database `fridgemind`.

---

## Yêu cầu

### File `.env.local` (bắt buộc)

```env
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/?appName=fridgemind
LLM_API_KEY=<openrouter-or-openai-api-key>
LLM_BASE_URL=https://openrouter.ai/api/v1
EMBEDDING_MODEL=nvidia/llama-nemotron-embed-vl-1b-v2:free
BATCH_SIZE=20
LIMIT=0
```

> `LIMIT=0` nghĩa là import **tất cả** recipes. Đặt `LIMIT=50` nếu chỉ muốn test nhanh với 50 recipes.

### File CSV

Scripts `seed-recipes.mjs` đọc file CSV từ đường dẫn mặc định:

```
~/Desktop/pantryPal-AI/recipes_vn.csv
```

Để dùng đường dẫn khác, truyền `CSV_PATH` khi chạy:

```bash
CSV_PATH=/path/to/recipes_vn.csv node scripts/seed-recipes.mjs
```

---

## Bước 1 — Seed Recipes

Import toàn bộ recipes từ CSV vào collection `recipes`.

```bash
CLEAR=1 LIMIT=0 node scripts/seed-recipes.mjs
```

| Biến | Mô tả |
|------|-------|
| `CLEAR=1` | Xóa toàn bộ collection `recipes` trước khi insert |
| `LIMIT=0` | Import tất cả rows (override giá trị trong `.env.local`) |
| `CSV_PATH` | (Tùy chọn) Đường dẫn tới file CSV nếu khác mặc định |

> Không cần `USE_EMBEDDINGS=1` ở bước này — embedding sẽ được sinh riêng ở Bước 2.

---

## Bước 2 — Embed Recipes

Sinh vector embedding cho từng recipe và lưu lại vào MongoDB.

```bash
node scripts/embed-recipes.mjs --force
```

| Tham số / Biến | Mô tả |
|----------------|-------|
| `--force` | Re-embed tất cả, kể cả recipe đã có embedding |
| `--limit N` | Chỉ embed N recipes đầu tiên (dùng để test) |
| `--dry-run` | Sinh embedding nhưng **không** ghi vào DB |
| `BATCH_SIZE` | Số recipes mỗi lần gọi API (mặc định: 20) |

> Script tự đọc `.env.local`. Mỗi batch nghỉ 500ms để tránh rate limit.

---

## Bước 3 — Seed Users & Interactions

Tạo fake users và lịch sử tương tác (cook/like/save) ngẫu nhiên.

```bash
CLEAR=1 USER_COUNT=50 node scripts/seed-users-interactions.mjs
```

| Biến | Mô tả |
|------|-------|
| `CLEAR=1` | Xóa toàn bộ collections `users` và `interactions` trước khi tạo mới |
| `USER_COUNT` | Số lượng fake users cần tạo (mặc định: 50) |

> Mỗi user sẽ có các interactions ngẫu nhiên với các recipes đã được seed ở Bước 1.

---

## Bước 4 — Embed Users

Sinh vector embedding cho từng user dựa trên profile và lịch sử tương tác.

```bash
node scripts/embed-users.mjs --force
```

| Tham số / Biến | Mô tả |
|----------------|-------|
| `--force` | Re-embed tất cả users |
| `--limit N` | Chỉ embed N users đầu tiên |
| `--dry-run` | Sinh embedding nhưng **không** ghi vào DB |
| `BATCH_SIZE` | Số users mỗi lần gọi API (mặc định: 20) |

**Công thức tính user embedding:**

```
user_embedding = α × profile_vec + (1-α) × interaction_vec

α = 1 / (1 + N/5)   (N = số positive interactions của user)

Cold-start (N=0)          → embedding = profile_vec
Không có profile (N>0)    → embedding = interaction_vec
Không có cả hai            → bỏ qua user này
```

---

## Bước 5 — Tạo Vector Search Indexes (Atlas UI)

Regular indexes đã được tạo **tự động** bởi `seed-recipes.mjs` và `seed-users-interactions.mjs` khi chạy ở các bước trên. Chỉ cần tạo thêm **Vector Search indexes** thủ công trên Atlas UI vì MongoDB không hỗ trợ tạo loại này qua driver/script.

### Vector Search Indexes (tạo trên Atlas UI)

Vector Search **không thể tạo qua `createIndex()`** — phải tạo thủ công trên Atlas UI.

Vào: **Atlas → Search → Create Index → JSON Editor**

**Index 1 — `recipe_vector_index`** (dùng cho recommendation engine)

- Collection: `recipes`
- Index name: `recipe_vector_index`

```json
{
  "fields": [
    {
      "type": "vector",
      "path": "embedding",
      "numDimensions": 1024,
      "similarity": "cosine"
    }
  ]
}
```

**Index 2 — `user_vector_index`** (dùng cho similar-user lookup)

- Collection: `users`
- Index name: `user_vector_index`

```json
{
  "fields": [
    {
      "type": "vector",
      "path": "embedding",
      "numDimensions": 1024,
      "similarity": "cosine"
    }
  ]
}
```

> Sau khi tạo, Atlas cần vài phút để build index. Chờ trạng thái chuyển sang **Active** trước khi chạy `$vectorSearch`.

---

## Reset toàn bộ (chạy tuần tự)

```bash
# 1. Seed recipes
CLEAR=1 LIMIT=0 node scripts/seed-recipes.mjs

# 2. Embed recipes
node scripts/embed-recipes.mjs --force

# 3. Seed users + interactions
CLEAR=1 USER_COUNT=50 node scripts/seed-users-interactions.mjs

# 4. Embed users
node scripts/embed-users.mjs --force
```

Sau khi 4 lệnh trên hoàn thành, chạy tiếp **Bước 5** (regular indexes trong mongosh + Vector Search indexes trên Atlas UI) theo hướng dẫn ở trên.

---

## Test nhanh (chỉ dùng 30 recipes)

Dùng khi muốn kiểm tra pipeline mà không tốn nhiều thời gian:

```bash
CLEAR=1 LIMIT=30 node scripts/seed-recipes.mjs
node scripts/embed-recipes.mjs --force --limit 30
CLEAR=1 USER_COUNT=10 node scripts/seed-users-interactions.mjs
node scripts/embed-users.mjs --force --limit 10
```

---

## Xử lý lỗi thường gặp

| Lỗi | Nguyên nhân | Giải pháp |
|-----|-------------|-----------|
| `MONGODB_URI is required` | Thiếu `.env.local` hoặc biến `MONGODB_URI` | Kiểm tra file `.env.local` |
| `CSV not found` | File CSV không đúng đường dẫn | Truyền `CSV_PATH=/đường/dẫn/đúng` |
| Rate limit từ embedding API | Gọi API quá nhanh | Giảm `BATCH_SIZE=5` trong `.env.local` |
| Timeout kết nối MongoDB | Sai URI hoặc IP chưa được whitelist | Kiểm tra MongoDB Atlas Network Access |

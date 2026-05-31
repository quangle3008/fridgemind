# FridgeMind AI — Data Schema

> Tài liệu này mô tả chi tiết schema của 3 collection MongoDB chính, ý nghĩa từng trường, và cách hệ thống sử dụng chúng trong thực tế.

---

## Collection 1: `recipes`

Lưu toàn bộ công thức nấu ăn. Đây là collection trung tâm của hệ thống.

```typescript
interface Recipe {
  _id: ObjectId
  title: string
  ingredients: RecipeIngredient[]
  cuisine: string[]
  flavorProfile: string[]
  tags: string[]
  instructions: string[]
  imageUrl?: string | null
  sourceUrl?: string | null
  prepTime?: number | null
  cookTime?: number | null
  totalTime?: number | null
  servings?: string | null
  yield?: string | null
  popularity: number
  popularityUpdatedAt?: Date
  rating: { avg: number; count: number }
  nutrition?: Record<string, string>
  embedding: number[]
  embeddingMeta?: EmbeddingMeta
  createdAt: Date
}

interface RecipeIngredient {
  quantity?: string
  name: string
}

interface EmbeddingMeta {
  model: string
  dim: number
  embeddedAt: Date
  textHash: string
}
```
ví dụ:
```typescript
{
  "_id": {
    "$oid": "6a173fccf1635e9be1ff7748"          // primary key tự sinh
  },
  "title": "Bánh Crostada táo-nam việt quất",   // tên món ăn (boost 3x trong search)
  "ingredients": [                              // danh sách nguyên liệu
    {
      "quantity": "3 muỗng canh",               // số lượng
      "name": "bơ"                              // tên nguyên liệu (dùng để matching)
    },
    {
      "quantity": "2 pound",
      "name": "táo Granny Smith gọt vỏ, bổ làm tư, bỏ lõi và thái lát dày 1/4 inch"
    },
    {
      "quantity": "½ cốc",
      "name": "đường"
    },
    {
      "quantity": "½ cốc",
      "name": "nam việt quất khô"
    }
  ],
  "cuisine": [                                   // phong cách ẩm thực (boost 2x trong search)
    "Món Âu",
    "Món tráng miệng",
    "Món tráng miệng từ trái cây",
    "Công thức món tráng miệng từ táo"
  ],
  "flavorProfile": [                             // đặc điểm vị giác (boost 1.5x)
    "Sweet",
    "spicy"
  ],
  "tags": [                                      // tag phân loại: chế độ ăn, dịp dùng... (boost 2x)
    "dessert",
    "apple"
  ],
  "instructions": [                              // các bước nấu (không index tìm kiếm)
    "Đun chảy bơ trong chảo lớn trên lửa vừa....",
    "Điều chỉnh giá đỡ ..........",
    "Rải đều táo đã nấu chín lên bột........."
  ],
  "imageUrl": "https://www.allrecipes.com/thmb/Tf1wH/517708.jpg",  // ảnh thumbnail
  "sourceUrl": "https://www.allrecipes.com/recipe/76931/y-crostada/", // link nguồn gốc
  "prepTime": 10,                                // thời gian chuẩn bị (phút)
  "cookTime": 15,                                // thời gian nấu (phút)
  "totalTime": 25,                               // tổng thời gian — dùng phân loại quick/regular/elaborate
  "servings": "8",                               // số phần ăn
  "yield": "6 đến 8 phần ăn",                    // lượng thành phẩm
  "popularity": 324.65067519950304,              // điểm phổ biến tổng hợp (0–100, dùng sort mặc định)
  "rating": {
    "avg": 4.4,                                  // điểm trung bình (0–5)
    "count": 204                                 // số lượt vote
  },
  "nutrition": {                                 // thông tin dinh dưỡng (chỉ hiển thị UI)
    "totalFat": "18g",
    "saturatedFat": "7g",
    "cholesterol": "19mg",
    "totalCarb": "60g",
    "dietaryFiber": "5g",
    "totalSugars": "40g",
    "protein": "4g",
    "potassium": "245mg"
  },
  "embedding": [0.03276689350605011,...-0.016450395807623863], // vector ngữ nghĩa 1024 chiều (vector search)
  "createdAt": {
    "$date": "2026-05-27T19:02:35.046Z"          // thời điểm tạo document
  },
  "embeddingMeta": {                             // metadata về lần embed (kiểm tra idempotency)
    "model": "baai/bge-m3",                      // model đã dùng để embed
    "dim": 1024,                                 // số chiều vector
    "embeddedAt": {
      "$date": "2026-05-27T19:03:22.933Z"        // thời điểm embed
    },
    "textHash": "sha256:24a8fab373e71....158e52" // hash nội dung — tránh re-embed nếu không đổi
  },
  "popularityUpdatedAt": {
    "$date": "2026-05-31T06:13:27.850Z"          // lần cuối cập nhật popularity từ interactions
  }
}

```

### Chi tiết từng trường

#### `_id` — ObjectId
- **Ý nghĩa**: Primary key tự sinh bởi MongoDB.
- **Dùng ở**: Foreign key trong `interactions.recipeId`; param `:id` trong `/api/recipes/:id`.

---

#### `title` — string
- **Ý nghĩa**: Tên công thức. Đây là trường quan trọng nhất cho Full-text search.
- **Dùng ở**:
  - Atlas Search index (`recipe_text_index`) với **boost 3x** — trường có trọng số cao nhất.
  - Autocomplete API (`/api/search/autocomplete`) trả về title như gợi ý.
  - Hiển thị trực tiếp trên UI card.
- **Ví dụ**: `"Bún bò Huế"`, `"Canh chua cá lóc"`

---

#### `ingredients` — `RecipeIngredient[]`
- **Ý nghĩa**: Danh sách nguyên liệu, mỗi item gồm số lượng và tên.
- **Dùng ở**:
  - `ingredients.name` được index trong Atlas Search (boost 1x).
  - **Ingredient matching score**: So khớp nguyên liệu người dùng nhập với `ingredients.name` (substring match) → tính `ingredientMatchScore` trong recommendation.
  - Autocomplete `kind='ingredient'` unwind array này để đếm tần suất và gợi ý.
- **Ví dụ**:
  ```json
  [
    { "quantity": "200g", "name": "thịt bò" },
    { "quantity": "1 nhánh", "name": "sả" },
    { "name": "muối" }
  ]
  ```

---

#### `cuisine` — `string[]`
- **Ý nghĩa**: Phong cách ẩm thực. Array vì một món có thể thuộc nhiều trường phái.
- **Dùng ở**:
  - Atlas Search (boost 2x) — người dùng tìm "Vietnamese" sẽ boost mạnh hơn.
  - **Facet search** (`/api/search/facets`) đếm số công thức theo cuisine.
  - **FacetFilter** trong recommend: Lọc in-memory theo `cuisine` do user chọn.
  - **MetadataScore**: So khớp với `user.preferences.cuisines` → thêm điểm nếu trùng sở thích.
  - Trending algorithm: Classify recipe → mealTags dựa một phần vào cuisine.
- **Ví dụ**: `["Vietnamese", "Asian"]`, `["Italian"]`

---

#### `flavorProfile` — `string[]`
- **Ý nghĩa**: Đặc điểm vị giác của món ăn.
- **Dùng ở**:
  - Atlas Search (boost 1.5x).
  - **MetadataScore**: So khớp với `user.preferences.preferredFlavors`.
  - Góp phần tạo text embedding → giúp vector search hiểu vị giác.
- **Ví dụ**: `["spicy", "umami", "sour"]`, `["sweet", "creamy"]`

---

#### `tags` — `string[]`
- **Ý nghĩa**: Tag phân loại đa dạng: chế độ ăn, dịp dùng, thời gian nấu...
- **Dùng ở**:
  - Atlas Search (boost 2x).
  - Facet search — tab filter trên UI.
  - **Trending classification**: Keyword matching trên tags để phân loại `mealTags` (breakfast, light, snack, heavy_main...).
  - **MetadataScore**: So khớp với `user.preferences.diet`.
- **Ví dụ**: `["vegan", "quick", "breakfast"]`, `["keto", "high-protein"]`

---

#### `instructions` — `string[]`
- **Ý nghĩa**: Các bước nấu ăn theo thứ tự.
- **Dùng ở**: Hiển thị trên trang chi tiết công thức. Không được index tìm kiếm (tránh noise).
- **Ví dụ**: `["Rửa sạch rau", "Đun sôi nước", "Thêm gia vị vừa ăn"]`

---

#### `imageUrl` — `string | null`
- **Ý nghĩa**: URL ảnh đại diện của công thức.
- **Dùng ở**: Hiển thị thumbnail trên card, trang chi tiết.

---

#### `sourceUrl` — `string | null`
- **Ý nghĩa**: Link nguồn gốc / credit cho công thức gốc.
- **Dùng ở**: Nút "Xem nguồn" trên trang chi tiết.

---

#### `prepTime` / `cookTime` / `totalTime` — `number | null`
- **Đơn vị**: Phút.
- **Dùng ở**:
  - `totalTime` là trường chính dùng trong **Recipe Classification** của trending:
    - `< 20 min` → `size: 'quick'`
    - `20–60 min` → `size: 'regular'`
    - `> 60 min` → `size: 'elaborate'`
  - Size ảnh hưởng boost theo time-of-day: snack slot ưu tiên `quick`, dinner ưu tiên `regular`/`elaborate`.
  - Hiển thị badge thời gian trên card UI.
- **Ví dụ**: `{ prepTime: 15, cookTime: 30, totalTime: 45 }`

---

#### `servings` — `string | null`
- **Ý nghĩa**: Số phần ăn.
- **Dùng ở**: Hiển thị UI. Không dùng trong algorithm.
- **Ví dụ**: `"4 người"`, `"2-3 servings"`

---

#### `yield` — `string | null`
- **Ý nghĩa**: Lượng thành phẩm (dùng khi servings không phản ánh đúng).
- **Ví dụ**: `"1 nồi 2L"`, `"24 cái bánh"`

---

#### `popularity` — `number`
- **Range**: 0–100.
- **Ý nghĩa**: Điểm phổ biến tổng hợp của công thức. Hiện tại được seeded từ CSV rating ban đầu; trong tương lai sẽ được cập nhật động từ interactions.
- **Dùng ở**:
  - **PopularityScore** trong recommendation: `popularityScore = recipe.popularity / 100` → đóng góp vào `finalScore`.
  - Explanation: `"Rất được yêu thích"` nếu > 70, `"Phổ biến"` nếu > 40...
  - Sort mặc định trong `/api/recipes` (browse page).
- **Kế hoạch**: Cập nhật async sau mỗi interaction `cook`/`like`/`save` (xem `docs/popularity-score.md`).

---

#### `popularityUpdatedAt` — `Date | undefined`
- **Ý nghĩa**: Timestamp lần cuối cập nhật `popularity` từ interactions.
- **Dùng ở**: Debug / kiểm tra freshness. Chưa dùng trong algorithm hiện tại.

---

#### `rating` — `{ avg: number; count: number }`
- **Ý nghĩa**: Rating người dùng. `avg` là trung bình (0–5), `count` là số lượt vote.
- **Dùng ở**:
  - Hiển thị sao trên UI card.
  - Trending cold-start fallback: Khi không có interactions nào → sort theo `popularity` và `rating.avg`.
- **Ví dụ**: `{ avg: 4.2, count: 847 }`

---

#### `nutrition` — `Record<string, string> | undefined`
- **Ý nghĩa**: Thông tin dinh dưỡng.
- **Dùng ở**: Hiển thị trên trang chi tiết (nếu có). Không dùng trong recommendation hiện tại.
- **Ví dụ**: `{ "calories": "320 kcal", "protein": "18g", "carbs": "45g" }`

---

#### `embedding` — `number[]` ⭐ TRƯỜNG QUAN TRỌNG NHẤT
- **Kích thước**: 1536 chiều (text-embedding-3-small).
- **Ý nghĩa**: Vector biểu diễn ngữ nghĩa của công thức trong không gian embedding. Hai công thức càng giống nhau về nguyên liệu, phong cách, vị giác → cosine similarity càng cao.
- **Nội dung text được embed**:
  ```
  "{title} {ingredients} {cuisine} {flavorProfile} {tags}"
  ```
- **Dùng ở**:
  - **Vector Search** trong recommendation: `$vectorSearch` tìm 30 candidates gần nhất với embedding của query nguyên liệu.
  - **Trending personalization Layer 3**: `cosineSim(user.embedding, recipe.embedding)` → blending với trending score.
  - **User Interaction Vector**: Weighted centroid của recipe embeddings từ lịch sử tương tác.

---

#### `embeddingMeta` — `EmbeddingMeta | undefined`
- **Ý nghĩa**: Metadata về lần embed để đảm bảo idempotency và traceability.
- **Dùng ở**: Kiểm tra `textHash` trước khi re-embed (tránh gọi API thừa nếu content không đổi).
- **Ví dụ**:
  ```json
  {
    "model": "text-embedding-3-small",
    "dim": 1536,
    "embeddedAt": "2025-06-01T10:00:00Z",
    "textHash": "sha256:abc123..."
  }
  ```

---

#### `createdAt` — `Date`
- **Ý nghĩa**: Thời điểm tạo document.
- **Dùng ở**: Ordering, debug.

---

## Collection 2: `users`

Lưu thông tin người dùng, sở thích và vector embedding khẩu vị.

```typescript
interface User {
  _id: ObjectId
  username: string
  email: string
  passwordHash: string
  region: string
  persona: string[]
  preferences: UserPreferences
  embedding: number[]
  createdAt: Date
}

interface UserPreferences {
  cuisines: string[]
  spiceLevel: number
  dislikedIngredients: string[]
  diet: string[]
  preferredFlavors?: string[]
}
```
ví dụ
```typescript
{
  "_id": {
    "$oid": "6a1746ae6cbd935cbac11d8f"         // primary key, dùng trong JWT payload
  },
  "username": "quangle",                       // tên đăng nhập, unique
  "email": "quangle@gmail.com",                // email unique (ẩn trong API response)
  "passwordHash": "$2b$10$F.mLpRQ1/Af1/v8BX8slO.AkU/e", // bcrypt hash, không bao giờ trả về API
  "createdAt": {
    "$date": "2026-05-27T19:31:58.297Z"        // thời điểm tạo tài khoản
  },
  "persona": [                                 // phong cách nấu ăn / lối sống (chọn lúc onboarding)
    "home_cook",
    "picnic"
  ],
  "preferences": {
    "cuisines": [                              // phong cách ẩm thực yêu thích → MetadataScore
      "Bánh mì",
      "suon xao chua ngot"
    ],
    "diet": [                                  // chế độ ăn đặc biệt → so khớp với recipe.tags
      "none"
    ],
    "dislikedIngredients": [                   // nguyên liệu không thích / dị ứng
      "tỏi"
    ],
    "preferredFlavors": [                      // vị giác ưa thích → so khớp với recipe.flavorProfile
      "Ngọt",
      "siêu ngọt"
    ],
    "spiceLevel": 3                            // mức độ cay ưa thích (1–10)
  },
  "region": "Hà Nội",                          // vùng địa lý → góp phần tạo profile embedding
  "embedding": [                               // vector "khẩu vị" 1536 chiều (blend profile + interactions)
    0.0009898256794179253,
    -0.009821267312356191
  ]
}
```

### Chi tiết từng trường

#### `_id` — ObjectId
- **Dùng ở**: JWT payload `{ id }`, lookup trong recommendation, interactions FK.

---

#### `username` — string
- **Ý nghĩa**: Tên đăng nhập, unique.
- **Dùng ở**: Login, hiển thị UI, JWT payload.
- **Constraint**: Unique index.

---

#### `email` — string
- **Ý nghĩa**: Email unique, dùng cho đăng ký.
- **Constraint**: Unique index. Không trả về trong `/api/users/:id` (ẩn trong projection).

---

#### `passwordHash` — string
- **Ý nghĩa**: bcryptjs hash của mật khẩu (salt rounds = 12).
- **Bảo mật**: Không bao giờ trả về trong API response. Chỉ dùng nội bộ để verify login.

---

#### `region` — string
- **Ý nghĩa**: Vùng địa lý của người dùng. Ảnh hưởng đến sở thích ẩm thực mặc định.
- **Dùng ở**:
  - Góp phần tạo **Profile Embedding**: `"{region} ..."` → text input cho OpenAI embed.
  - **MetadataScore**: Có thể dùng để boost món ăn địa phương phù hợp.
- **Ví dụ**: `"Hà Nội"`, `"TP.HCM"`, `"Đà Nẵng"`

---

#### `persona` — `string[]`
- **Ý nghĩa**: Phong cách nấu ăn / lối sống của người dùng. Được chọn lúc onboarding.
- **Dùng ở**:
  - Profile Embedding text: `"{persona.join(' ')} ..."`.
  - Giúp hệ thống hiểu context: người bận rộn → ưu tiên `quick`, người thích khám phá → ưu tiên `adventurous`.
- **Ví dụ**: `["health-conscious", "quick-cook"]`, `["foodie", "weekend-chef"]`

---

#### `preferences` — `UserPreferences`

##### `preferences.cuisines` — `string[]`
- **Ý nghĩa**: Phong cách ẩm thực yêu thích.
- **Dùng ở**:
  - Profile Embedding.
  - **MetadataScore**: +điểm nếu recipe.cuisine giao với preferences.cuisines.
  - `profileComplete` check trong `/api/auth/me`.
- **Ví dụ**: `["Vietnamese", "Japanese"]`

##### `preferences.spiceLevel` — `number`
- **Range**: 1–10. 1 = không cay, 10 = cay tối đa.
- **Dùng ở**:
  - Profile Embedding: `"spiceLevel={spiceLevel}"`.
  - MetadataScore: So khớp với `flavorProfile` của recipe.
- **Ví dụ**: `7` (thích cay vừa-mạnh)

##### `preferences.dislikedIngredients` — `string[]`
- **Ý nghĩa**: Nguyên liệu không thích hoặc dị ứng.
- **Dùng ở**:
  - Profile Embedding: `"avoid: {list}"` → vector xa khỏi các món chứa những nguyên liệu này.
  - Trong tương lai: Filter cứng các recipe có nguyên liệu này.
- **Ví dụ**: `["nấm", "đậu phộng"]`

##### `preferences.diet` — `string[]`
- **Ý nghĩa**: Chế độ ăn uống đặc biệt.
- **Dùng ở**:
  - Profile Embedding.
  - MetadataScore: So khớp với `recipe.tags`.
- **Ví dụ**: `["vegetarian", "low-sodium"]`, `["keto", "gluten-free"]`

##### `preferences.preferredFlavors` — `string[] | undefined`
- **Ý nghĩa**: Vị giác ưa thích.
- **Dùng ở**:
  - Profile Embedding.
  - MetadataScore: So khớp với `recipe.flavorProfile`.
- **Ví dụ**: `["umami", "savory"]`, `["sweet", "creamy"]`

---

#### `embedding` — `number[]` ⭐ TRƯỜNG QUAN TRỌNG NHẤT
- **Kích thước**: 1536 chiều.
- **Ý nghĩa**: Vector biểu diễn "khẩu vị" của người dùng. Được blend từ profile và interaction signal.
- **Công thức**:
  ```
  embedding = α × profile_vec + (1 - α) × interaction_vec
  α = 1 / (1 + N/5)   [N = số positive interactions]
  ```
- **Cập nhật**: Async sau mỗi interaction like/save/cook và sau onboarding.
- **Dùng ở**:
  - **CF Boost** trong recommendation: `$vectorSearch` trên `user_vector_index` tìm 20 similar users.
  - **Trending personalization**: `cosineSim(user.embedding, recipe.embedding)`.
  - **Similar users** endpoint: `/api/users/:id/similar`.

---

#### `createdAt` — `Date`
- **Ý nghĩa**: Thời điểm tạo tài khoản.

---

## Collection 3: `interactions`

Ghi nhận mọi tương tác của người dùng với công thức. Đây là nguồn dữ liệu chính cho Collaborative Filtering và Trending.

```typescript
interface Interaction {
  _id: ObjectId
  userId: ObjectId
  recipeId: ObjectId
  action: 'view' | 'like' | 'save' | 'cook' | 'dislike'
  score: number
  createdAt: Date
  recipe?: HistoryRecipe        // Snapshot cho history API
  note?: string | null          // Ghi chú khi nấu
}

interface HistoryRecipe {
  id: string
  name: string
  en: string
  time: number | null
  diff: string
  rating: number
  color: string
  tag: string
  imageUrl?: string | null
}
```
ví dụ
```typescript
{
  "_id": {
    "$oid": "6a174091c7ef5838ce066908"            // primary key, dùng khi unlike/unsave
  },
  "userId": {
    "$oid": "6a174091c7ef5838ce06689b"            // FK → users._id
  },
  "recipeId": {
    "$oid": "6a173fccf1635e9be1ff7913"            // FK → recipes._id
  },
  "action": "cook",                               // loại tương tác: view | like | save | cook | dislike
  "score": 5,                                     // trọng số engagement (view=1, like=3, save=4, cook=5, dislike=-2)
  "createdAt": {
    "$date": "2026-05-08T12:27:03.901Z"           // thời điểm tương tác — dùng cho time-decay
  },
  "recipe": {                                     // snapshot recipe tại thời điểm tương tác (tránh JOIN)
    "id": "6a173fccf1635e9be1ff7913",             // recipe._id dạng string
    "name": "Bánh hồng úp ngược",                 // tên tiếng Việt
    "en": "dessert",                              // tên/category tiếng Anh
    "time": 70,                                   // totalTime (phút)
    "diff": "Khó",                                // nhãn độ khó
    "rating": 4.3,                                // rating.avg tại thời điểm tương tác
    "color": "sun",                               // màu tag trên UI
    "tag": "Món tráng miệng",                     // tag chính hiển thị
    "imageUrl": "https://www.allre.com/23990b38.jpg" // ảnh thumbnail
  },
  "note": null                                    // ghi chú khi nấu (auto-gen "Nấu lại lần thứ N" nếu null)
}
```

### Chi tiết từng trường

#### `_id` — ObjectId
- **Dùng ở**: Delete single interaction (unlike/unsave).

---

#### `userId` — ObjectId
- **Ý nghĩa**: FK đến `users._id`.
- **Dùng ở**:
  - Filter lịch sử theo user.
  - CF aggregation: Tìm users có cùng recipe interactions.
  - User embedding update: Fetch interactions của user này.

---

#### `recipeId` — ObjectId
- **Ý nghĩa**: FK đến `recipes._id`.
- **Dùng ở**:
  - Group by trong trending aggregation.
  - CF boost: Map recipeId → cfBoost score.
  - Lookup recipe detail trong history.

---

#### `action` — `'view' | 'like' | 'save' | 'cook' | 'dislike'`
- **Ý nghĩa**: Loại tương tác người dùng thực hiện.
- **Dùng ở**:
  - Quyết định `score` gán cho interaction.
  - History filter: Chỉ hiển thị `like`, `save`, `cook` (ẩn `view`).
  - Toggle logic: `like`/`save` là toggle (nếu đã tồn tại → xóa = unlike/unsave).
  - `cook` không toggle, mỗi lần là 1 record riêng + auto-note.

---

#### `score` — `number`
- **Ý nghĩa**: Trọng số tương tác, phản ánh mức độ engagement.
- **Giá trị**:

  | action | score | Lý do |
  |---|---|---|
  | `view` | 1 | Signal yếu nhất — có thể vô tình |
  | `like` | 3 | Người dùng chủ động thích |
  | `save` | 4 | Muốn làm lại — stronger intent |
  | `cook` | 5 | Đã thực sự nấu — strongest signal |
  | `dislike` | -2 | Không thích — giảm rank |

- **Dùng ở**:
  - **Trending**: `trendingScore = Σ (score × e^(-λ × hoursOld))`
  - **User Interaction Vector**: Weighted centroid `Σ (embed_i × score_i × timeDecay_i)`
  - **CF Boost**: Aggregate scores của similar users trên candidate recipes.
  - Phân biệt "positive" vs "negative": `score > 0` = positive interaction.

---

#### `createdAt` — `Date`
- **Ý nghĩa**: Thời điểm xảy ra tương tác. **Cực kỳ quan trọng** cho time-decay.
- **Dùng ở**:
  - **Trending time decay**: `hoursOld = (now - createdAt) / 3_600_000`
  - **User embedding time decay**: `daysOld = (now - createdAt) / 86_400_000`
  - Sort lịch sử theo thời gian mới nhất.
  - Fetch 50 interactions mới nhất cho user embedding update.

---

#### `recipe` — `HistoryRecipe | undefined`
- **Ý nghĩa**: Snapshot dữ liệu recipe tại thời điểm tương tác. Tránh phải JOIN với `recipes` khi load history.
- **Dùng ở**: `/api/history` — trả về trực tiếp mà không cần lookup.
- **Lý do snapshot**: Recipe có thể bị cập nhật/xóa sau này; snapshot đảm bảo history hiển thị đúng như lúc tương tác.
- **Sub-fields**:
  - `id`: recipe._id dạng string
  - `name`: title tiếng Việt
  - `en`: title tiếng Anh (nếu có)
  - `time`: totalTime (phút)
  - `diff`: difficulty label
  - `rating`: rating.avg
  - `color`: màu tag trên UI
  - `tag`: tag chính hiển thị
  - `imageUrl`: ảnh thumbnail

---

#### `note` — `string | null | undefined`
- **Ý nghĩa**: Ghi chú cá nhân khi nấu. Chỉ có ở action `cook`.
- **Auto-generate**: Nếu người dùng không nhập → tự tạo `"Nấu lại lần thứ N"` (N = số lần đã cook recipe này).
- **Dùng ở**: Hiển thị trong history tab "Đã nấu".
- **Ví dụ**: `"Thêm ớt nhiều hơn"`, `"Nấu lại lần thứ 2"`

---

## Tóm tắt quan hệ giữa các collection

```
users ──────────────────── interactions ──────────────────── recipes
  │                              │                               │
  │ _id ◄── userId               │ recipeId ──► _id             │
  │                              │                               │
  │ embedding                    │ score, action, createdAt      │ embedding
  │ (blend của profile           │ (nguồn cho trending,          │ (vector ngữ nghĩa
  │  + interaction signal)       │  CF boost, user embed)        │  của công thức)
  │                              │                               │
  └──── updateUserEmbedding() ◄──┘                               │
         được trigger sau mỗi interaction                        │
                                                                  │
  users.embedding ──$vectorSearch──► similar users               │
  recipe.embedding ──$vectorSearch──► similar recipes ◄──────────┘
```

---

## MongoDB Indexes Summary

### Vector Indexes (Atlas)

| Index Name | Collection | Field | Dims | Similarity |
|---|---|---|---|---|
| `recipe_vector_index` | `recipes` | `embedding` | 1024 | Cosine |
| `user_vector_index` | `users` | `embedding` | 1024 | Cosine |

### Full-Text Search Indexes (Atlas Search)

| Index Name | Collection | Fields Indexed | Features |
|---|---|---|---|
| `recipe_text_index` | `recipes` | title (3x), cuisine (2x), tags (2x), flavorProfile (1.5x), ingredients.name (1x) | Fuzzy, Highlight, Facet |

### Regular Indexes (implied)

| Collection | Field | Type |
|---|---|---|
| `users` | `username` | Unique |
| `users` | `email` | Unique |
| `interactions` | `userId` | Index |
| `interactions` | `recipeId` | Index |
| `interactions` | `userId + recipeId + action` | Compound (upsert check) |

---

## Scoring Constants Reference

```typescript
// Interaction weights (interactions.score)
INTERACTION_SCORES = {
  view:    1,
  like:    3,
  save:    4,
  cook:    5,
  dislike: -2,
}

// Trending time decay
λ_trending = 0.05   // half-life ≈ 14 giờ
// score × e^(-0.05 × hoursOld)

// User embedding time decay
λ_embedding = 0.005  // half-life ≈ 139 ngày
// embed_i × score_i × e^(-0.005 × daysOld)

// CF blending (user embedding)
α = 1 / (1 + N/5)   // N = positive interactions

// Trending personalization
trending_weight = 0.65
personal_weight = 0.35

// RRF fusion
k = 60  // reciprocal rank fusion constant
```

# FridgeMind AI — System Architecture

## 1. Tổng quan hệ thống

FridgeMind AI là nền tảng gợi ý công thức nấu ăn thông minh, kết hợp **Vector Search**, **Full-text Search**, và **Collaborative Filtering** để đề xuất món ăn dựa trên nguyên liệu sẵn có trong tủ lạnh.

---

## 2. Technology Stack

| Layer | Technology | Version | Vai trò |
|---|---|---|---|
| Framework | Next.js (App Router) | 16.x | SSR/API routes, routing |
| Language | TypeScript | 5.x (strict) | Type safety |
| Database | MongoDB Atlas | 7.2 | Lưu trữ chính + Vector/Text Search |
| AI / Embedding | OpenAI API | 6.x | Sinh vector embedding (text-embedding-3-small) |
| Auth | jose + bcryptjs | — | JWT session + password hashing |
| UI | Tailwind CSS 4 + Shadcn/UI | — | Component library |
| Testing | Vitest + React Testing Library | — | Unit & integration tests |
| Runtime | Node.js | 20+ | |
| Deploy | Dokploy | — | Container orchestration |
| CI/CD | GitLab CI | — | lint → test → scan → deploy |

---

## 3. Cấu trúc thư mục

```
src/
├── app/
│   ├── (dashboard)/          # Pages: home, history, search, profile
│   ├── api/                  # 22 REST API endpoints
│   │   ├── auth/             # register, login, me, logout
│   │   ├── recommend/        # Hybrid recommendation engine
│   │   ├── trending/         # Time-aware trending feed
│   │   ├── history/          # like, save, cook, view
│   │   ├── recipes/          # Browse + detail
│   │   ├── users/            # CRUD + similar users + preferences
│   │   ├── search/           # autocomplete + facets
│   │   └── analytics/        # trending (legacy) + ingredients
│   └── layout.tsx
│
├── lib/
│   ├── mongodb.ts            # Singleton DB connection
│   ├── auth.ts               # JWT sign/verify, password hash
│   ├── embedding.ts          # OpenAI embedding call
│   ├── recommender.ts        # Hybrid recommendation pipeline
│   ├── cf.ts                 # Collaborative filtering & user embedding
│   ├── trending.ts           # Trending algorithm (time-decay + ToD boost)
│   ├── openai.ts             # OpenAI client init
│   └── constants.ts          # Feed pagination limits
│
├── types/
│   └── index.ts              # Master type definitions
│
├── components/               # React UI components
├── contexts/                 # AuthContext, HistoryContext
└── hooks/                    # useAutocomplete, useHistory, useIngredients
```

---

## 4. Kiến trúc tổng thể

```
┌─────────────────────────────────────────────────────────┐
│                     CLIENT (Browser)                    │
│  Next.js App Router (SSR + Client Components)           │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐              │
│  │  Search  │  │  Feed    │  │ History  │              │
│  │  Page    │  │  Page    │  │  Page    │              │
│  └────┬─────┘  └────┬─────┘  └────┬─────┘              │
└───────┼─────────────┼─────────────┼────────────────────┘
        │             │             │  HTTP / Cookie (fm_session)
┌───────▼─────────────▼─────────────▼────────────────────┐
│                  NEXT.JS API ROUTES                     │
│                                                         │
│  /api/recommend   /api/trending   /api/history/*        │
│  /api/auth/*      /api/users/*    /api/search/*         │
│                                                         │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────┐ │
│  │ Recommender │  │  Trending   │  │  Auth / User    │ │
│  │   Engine    │  │  Algorithm  │  │  Management     │ │
│  └──────┬──────┘  └──────┬──────┘  └────────┬────────┘ │
└─────────┼────────────────┼──────────────────┼──────────┘
          │                │                  │
┌─────────▼────────────────▼──────────────────▼──────────┐
│                  MONGODB ATLAS                          │
│                                                         │
│  Collections:  recipes │ users │ interactions           │
│                                                         │
│  ┌─────────────────┐   ┌───────────────────────────┐   │
│  │ Vector Search   │   │ Full-Text Search (Atlas)  │   │
│  │ (cosine, 1536d) │   │ (fuzzy, boost, facets)    │   │
│  └─────────────────┘   └───────────────────────────┘   │
└───────────────────────────────┬─────────────────────────┘
                                │
                  ┌─────────────▼──────────────┐
                  │       OPENAI API           │
                  │  text-embedding-3-small    │
                  │  (1536-dim embeddings)     │
                  └────────────────────────────┘
```

---

## 5. Authentication & Session

```
POST /api/auth/register
  → Validate username/email uniqueness
  → bcryptjs.hash(password, 12)
  → MongoDB.insertOne(user)
  → jose.SignJWT({ id, username, email }) HS256, TTL=7d
  → Set cookie: fm_session (httpOnly, sameSite=lax, secure=prod)

POST /api/auth/login
  → Fetch user by username
  → bcryptjs.compare(password, hash)
  → Sign JWT → Set cookie

GET /api/auth/me (mọi request cần xác thực)
  → Đọc cookie fm_session
  → jose.jwtVerify(token, secret)
  → Trả về user info + profileComplete flag
```

**Cookie Config:**
- Name: `fm_session`
- TTL: 7 ngày
- httpOnly: `true` (không accessible qua JS)
- secure: `true` trong production
- sameSite: `lax`

---

## 6. Recommendation Engine

### 6.1 Pipeline tổng quát

```
POST /api/recommend { ingredients, query?, userId?, preset, facetFilters? }
         │                                                                         //có 2 kiểu search
         ├──[if ingredients]──▶ Vector Search (30 candidates)                 //search theo nguyên liệu
         │                        Embed ingredients → $vectorSearch
         │                        numCandidates=150, cosine similarity
         │
         ├──[if query]────────▶ Full-Text Search (30 candidates)       //search theo tên, mô tả, thời gian nấu,...
         │                        $search compound should:
         │                          title (boost 3x, fuzzy)
         │                          cuisine (boost 2x)
         │                          tags (boost 2x)
         │                          flavorProfile (boost 1.5x)
         │                          ingredients.name (boost 1x)
         │
         ├──[if both]─────────▶ RRF Fusion                           //search kết hợp cả 2 kiểu
         │                        score = Σ 1/(k + rank), k=60
         │
         ├──[facetFilters]────▶ In-memory filter (cuisine)
         │
         ├──[if userId]───────▶ CF Boost                       //nếu user đã đăng nhập thì kết hợp user taste profile
         │                        Find 20 similar users (vector search)
         │                        Aggregate their interactions on candidates
         │                        Normalize → boost map [0, 1]
         │
         ├────────────────────▶ Score Each Candidate        //đánh trọng số các phần để có số điểm cuối cùng
         │   finalScore =
         │     w_vector × vectorScore
         │   + w_text × textScore
         │   + w_ingredientMatch × matchScore
         │   + w_collaborative × cfBoost
         │   + w_popularity × popularityScore
         │   + w_metadata × metadataScore
         │
         └────────────────────▶ Sort → Top 18 + Explanations
```

### 6.2 Scoring Presets

| Preset | vector | text | ingredientMatch | collaborative | popularity | metadata |
|---|---|---|---|---|---|---|
| `familiar` 😊 | 0.25 | 0.15 | 0.20 | cao | thấp | cao |
| `balanced` ⚖️ | 0.40 | 0.20 | 0.20 | vừa | vừa | vừa |
| `adventurous` 🌟 | 0.45 | 0.18 | 0.27 | thấp | thấp | thấp |

- **familiar**: Ưu tiên khẩu vị đã biết + sở thích của người dùng
- **balanced**: Cân bằng giữa quen và mới
- **adventurous**: Ưu tiên độ tương đồng ngữ nghĩa và nguyên liệu, ít phụ thuộc vào lịch sử

---

## 7. Trending Algorithm

### 7.1 Layer 1 — Time Decay (MongoDB Aggregation)

```
weight = score × e^(-λ × hoursOld)   λ = 0.05  (half-life ≈ 14h)

$addFields: { hoursAgo: { $divide: [{ $subtract: [NOW, "$createdAt"] }, 3_600_000] } }
$addFields: { weight: { $exp: { $multiply: [-0.05, "$hoursAgo"] } } }
$group: { _id: "$recipeId", trendingScore: { $sum: { $multiply: ["$score", "$weight"] } } }
```

### 7.2 Layer 2 — Time-of-Day Boost

```
Meal Slots (UTC+7):
  breakfast:  05:00 – 10:00
  lunch:      10:00 – 14:00
  snack:      14:00 – 17:00
  dinner:     17:00 – 21:00
  late_night: 21:00 – 05:00

Recipe classification → { size: quick|regular|elaborate, mealTags: [...] }
BOOST_MATRIX[slot][tag] → boost value in [-1, 1]

finalBoost = max_boost × mean_trending × (0.6 × mealBoost + 0.4 × sizeBoost)
```

### 7.3 Layer 3 — Personalization (Logged-in users)

```
trendingNorm = trendingScore / maxTrendingScore          [0, 1]
cosineNorm   = (cosineSim(userEmbed, recipeEmbed) + 1) / 2  [0, 1]

finalScore = 0.65 × trendingNorm + 0.35 × cosineNorm
```

> 65% trọng số cho trending thực tế, 35% cho sở thích cá nhân.

---

## 8. User Embedding — Cold-Start & Collaborative Filtering

### 8.1 Công thức blending

```
user_embedding = α × profile_vec + (1 - α) × interaction_vec

α = 1 / (1 + N/5)    N = số positive interactions (score > 0)

Khi N = 0   → α = 1.0 (100% profile, cold-start)
Khi N = 5   → α = 0.5 (50/50)
Khi N = 20  → α = 0.2 (80% interaction signal)
Khi N → ∞  → α → 0   (pure collaborative)
```

### 8.2 Profile Vector

```
text = "{region} {persona} {cuisines} {diet} spiceLevel={spiceLevel}
        avoid={dislikedIngredients} flavors={preferredFlavors}"
profileVec = OpenAI.embed(text)  // 1536 dims
```

### 8.3 Interaction Vector (weighted centroid)

```
50 interactions gần nhất có score > 0:
  interactionVec = Σ (recipeEmbed_i × score_i × e^(-0.005 × daysOld_i)) / totalWeight

Decay λ = 0.005 (decay nhẹ hơn trending, half-life ≈ 139 ngày)
```

### 8.4 Similar User Discovery

```
Primary:  $vectorSearch trên users.embedding → k-NN cosine
Fallback: Recipe overlap aggregation nếu chưa có embedding
```

---

## 9. MongoDB Indexes

| Index | Collection | Field | Type | Similarity | Dùng cho |
|---|---|---|---|---|---|
| `recipe_vector_index` | recipes | `embedding` | Vector | Cosine, 1536d | Recommend + Trending personalization |
| `user_vector_index` | users | `embedding` | Vector | Cosine, 1536d | Similar users + CF boost |
| `recipe_text_index` | recipes | title, cuisine, tags, flavorProfile, ingredients.name | Atlas Search | Full-text | Recommend text search, Autocomplete, Facets |

---

## 10. API Routes Reference

### Authentication
| Method | Path | Mô tả |
|---|---|---|
| POST | `/api/auth/register` | Đăng ký tài khoản |
| POST | `/api/auth/login` | Đăng nhập |
| GET | `/api/auth/me` | Lấy session hiện tại |
| POST | `/api/auth/logout` | Xóa session |

### Core Features
| Method | Path | Mô tả |
|---|---|---|
| POST | `/api/recommend` | Hybrid recommendation |
| GET | `/api/trending` | Trending feed |
| GET | `/api/recipes` | Browse công thức |
| GET | `/api/recipes/:id` | Chi tiết công thức |

### Interactions
| Method | Path | Mô tả |
|---|---|---|
| GET | `/api/history` | Lịch sử tương tác |
| POST | `/api/history/like` | Toggle like |
| POST | `/api/history/save` | Toggle save |
| POST | `/api/history/cook` | Ghi nhận đã nấu |
| POST | `/api/history/view` | Ghi nhận đã xem |

### Users
| Method | Path | Mô tả |
|---|---|---|
| GET | `/api/users` | Danh sách users |
| POST | `/api/users` | Tạo user |
| PATCH | `/api/users/me` | Onboarding / cập nhật profile |
| GET | `/api/users/:id` | Chi tiết user |
| GET | `/api/users/:id/similar` | Users tương tự |
| PATCH | `/api/users/:id/preferences` | Cập nhật sở thích |

### Search & Analytics
| Method | Path | Mô tả |
|---|---|---|
| POST | `/api/search/autocomplete` | Gợi ý tìm kiếm |
| POST | `/api/search/facets` | Facet counts |
| GET | `/api/analytics/trending` | Trending đơn giản |
| GET | `/api/analytics/ingredients` | Phân tích nguyên liệu |

---

## 11. Environment Variables

| Biến | Bắt buộc | Mô tả |
|---|---|---|
| `MONGODB_URI` | ✅ | MongoDB connection string |
| `JWT_SECRET` | ✅ | Secret key ký JWT (đổi trong prod!) |
| `LLM_API_KEY` | ✅ | OpenAI API key |
| `LLM_BASE_URL` | ❌ | OpenAI base URL (mặc định OpenAI hosted) |
| `EMBEDDING_MODEL` | ❌ | Mặc định: `text-embedding-3-small` |
| `NODE_ENV` | ✅ | `production` hoặc `development` |
| `TRENDING_HOUR_OVERRIDE` | ❌ | Override giờ cho testing (0-23) |

---

## 12. CI/CD Pipeline

```
GitLab CI Pipeline:
  Stage 1: lint       → eslint check
  Stage 2: test       → vitest run
  Stage 3: scan       → security scan
  Stage 4: deploy     → Dokploy container deploy

Secrets management:
  .ci.public.pem (committed) + CI_PRIVATE_KEY (GitLab protected var)
  → deploy.yml chứa secrets đã encrypt
  → npm run ci:env:encrypt / ci:env:decrypt
```

---

## 13. Data Flow Diagrams

### User Registration & Onboarding
```
Register → Hash password → Store user (no embedding)
         → Sign JWT → Set cookie

Onboarding (PATCH /api/users/me):
  → Validate all fields
  → Update user doc
  → [async] updateUserEmbedding()
       → Build profile text
       → OpenAI embed (1536d)
       → Blend with interactions
       → Store users.embedding
```

### Interaction Side Effects
```
POST /api/history/like|save|cook
  → Upsert/insert interactions doc
  → [fire-and-forget] updateUserEmbedding()
       → Recompute embedding với interaction mới
       → Càng nhiều tương tác → embedding càng phản ánh CF signal
```

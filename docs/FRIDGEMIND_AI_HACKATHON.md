# 🧠 FridgeMind AI — MongoDB Hackathon Project

## 📌 Overview

FridgeMind AI is a hybrid AI-powered recommendation system that transforms available fridge ingredients into personalized meal suggestions using:

- MongoDB Atlas Vector Search
- Collaborative Filtering
- Aggregation Pipeline analytics
- Explainable recommendation ranking

---

## 🎯 Core Problem

People waste food because:

- They don’t know what to cook from available ingredients
- Recipe search is keyword-based and not intelligent
- No personalization based on taste history
- No understanding of ingredient context

---

## 💡 Solution

FridgeMind AI solves this by:

- Understanding ingredients semantically (Vector Search)
- Learning user preferences (Collaborative Filtering)
- Ranking recipes intelligently (Hybrid Scoring)
- Explaining why a recipe is recommended (Explainability Layer)

---

# 🧩 Features

## 🔥 MVP Features (Must-have)

### 1. Pantry Input System
Users input ingredients:
egg, rice, tomato, onion


System interprets them semantically.

---

### 2. AI Recipe Recommendation
Returns ranked recipes based on:

- Ingredient similarity
- User taste preferences
- Popularity score
- Collaborative filtering signals

---

### 3. Explainable Recommendations
Each recipe includes:

- Why it was recommended
- Matching ingredients
- Similar users behavior
- Taste compatibility

---

### 4. Interaction Tracking
System logs user behavior:

- view
- like
- save
- cook

Used for collaborative filtering.

---

### 5. Analytics Dashboard (Aggregation Pipeline)
Displays:

- Trending recipes
- Popular ingredients
- Cooking patterns

---

## ✨ Nice-to-Have Features

- Recipe-to-recipe similarity
- Ingredient substitution suggestions
- User taste profiling dashboard
- Nutrition breakdown

---

# 🏗️ System Architecture
User Input (Ingredients)
↓
Embedding Generation
↓
MongoDB Vector Search (recipes)
↓
Ingredient Matching Filter
↓
Collaborative Filtering Boost
↓
Ranking Engine
↓
Explainable Results
↓
Frontend UI


---

# 🧱 MongoDB Schema Design

## 👤 users

```js
{
  _id: ObjectId,
  name: String,                        // "Linh Nguyễn"
  email: String,                       // unique, sparse index

  region: String,                      // "Hà Nội" | "Bangkok" | "Seoul" | ...
                                       // user tự nhập — dùng để phân tích regional trends

  persona: [String],                   // taste identity tags — list, không phải single value
                                       // ["baker","dessert_lover"] | ["health_conscious","fitness"]

  preferences: {
    cuisines: [String],                // ["Desserts","Bread"] — top-level cuisine categories
    spiceLevel: Number,                // 1 (mild) → 5 (very spicy)
    dislikedIngredients: [String],     // ["cinnamon","cloves"] — filtered OUT of results
    diet: [String],                    // ["vegetarian","low-carb","gluten-free","halal","keto",...]
  },

  // pantry KHÔNG lưu vào DB — nguyên liệu là session input, truyền qua POST /api/recommend
  // lưu vào localStorage ở frontend nếu muốn convenience "dùng lại lần trước"

  stats: {
    totalRecipesCooked: Number,        // count interactions where action="cook"
    totalWasteSavedScore: Number,      // gamification: mỗi lần cook = +10 điểm (có thể enrich)
  },

  embedding: [Number],                 // vector 1536 chiều — đại diện "taste graph" của user
                                       // = trung bình weighted của embedding các recipe đã cook/like
                                       // khi 2 user có embedding gần nhau → taste tương đồng
                                       // hiện để [] — generate sau khi có recipe embeddings

  createdAt: Date,
}
```

> **Taste Graph**: Không phải field riêng — nó là cách đọc `embedding` của user.
> Vector này được build từ: interactions (recipe nào cook/like) + preferences + region.
> Khi cần "tìm user giống tôi", query `$vectorSearch` trên `users.embedding`.

---

## 🍲 recipes

```js
{
  _id: ObjectId,
  title: String,                       // "Apple-Cranberry Crostada"

  ingredients: [                       // tách riêng quantity và name để query/match chính xác
    {
      quantity: String | null,         // "3 tablespoons" | null
      name: String,                    // "butter" ← indexed, dùng để ingredient matching
    }
  ],

  cuisine: [String],                   // ARRAY — full hierarchy từ cuisine_path trong CSV
                                       // "/Desserts/Fruit Desserts/Apple Dessert Recipes/"
                                       // → ["Desserts","Fruit Desserts","Apple Dessert Recipes"]
                                       // multikey index → query cuisine:"Desserts" vẫn khớp

  flavorProfile: [String],             // ["sweet","tart","fruity"] — enrich thủ công hoặc AI
                                       // hiện để [] — dùng sau khi có thêm data

  tags: [String],                      // auto-generated từ cuisine + nutrition + ingredient count
                                       // ["quick","dessert","apple","simple","budget","baked",...]

  instructions: [String],              // mỗi phần tử = 1 bước nấu

  imageUrl: String | null,             // URL ảnh món ăn
  sourceUrl: String | null,            // URL gốc để credit

  prepTime: Number | null,             // phút — null nếu CSV không có
  cookTime: Number | null,             // phút
  totalTime: Number | null,            // phút — dùng để tag "quick" (≤30), "slow-cook" (>90)

  servings: String | null,             // "8"
  yield: String | null,                // "6 to 8 - servings"

  popularity: Number,                  // 0–100, convert từ rating sao: round(rating/5*100)
                                       // hiện tại STATIC — set 1 lần lúc seed, không tự cập nhật
                                       // TODO: tính dynamic từ interactions — aggregate cook/like/save
                                       //   weighted score (cook=5, save=4, like=3, view=1, dislike=-2)
                                       //   rồi normalize lại về 0–100 và update recipes.popularity
                                       // dùng trong ranking formula: 0.05 * popularity

  rating: {
    avg: Number,                       // 4.4 — trung bình sao từ nguồn gốc (allrecipes)
    count: Number,                     // 650 — số lượt đánh giá (seeded fake khi import)
  },

  nutrition: {                         // null nếu CSV không có
    totalFat: String,                  // "18g"
    saturatedFat: String,              // "7g"
    cholesterol: String,               // "19mg"
    sodium: String,                    // "128mg"
    totalCarb: String,                 // "60g"
    dietaryFiber: String,              // "5g"
    totalSugars: String,               // "40g"
    protein: String,                   // "4g"
    vitaminC: String,                  // "8mg"
    calcium: String,                   // "35mg"
    iron: String,                      // "1mg"
    potassium: String,                 // "245mg"
  } | null,

  embedding: [Number],                 // vector 1536 chiều từ OpenAI text-embedding-3-small
                                       // input: "title. Ingredients: ... Cuisine: ..."
                                       // đây là field chính cho $vectorSearch
                                       // hiện để [] — generate với USE_EMBEDDINGS=1

  createdAt: Date,
}
```

---

## 🔗 interactions

```js
{
  _id: ObjectId,
  userId: ObjectId,                    // ref → users._id
  recipeId: ObjectId,                  // ref → recipes._id

  action: String,                      // enum: "view" | "like" | "save" | "cook" | "dislike"
                                       // thứ tự engagement tăng dần (trừ dislike = negative)

  score: Number,                       // trọng số cho Collaborative Filtering:
                                       //   view=1, like=3, save=4, cook=5, dislike=-2
                                       // lý do tách thành field: aggregate trực tiếp, không switch/case

  createdAt: Date,                     // timestamp của hành động
                                       // → dùng cho time-decay CF (interaction cũ = ảnh hưởng ít hơn)
                                       // → analytics: "user mất trung bình 4 ngày từ view → cook"
}
```

> **Tại sao 1 recipe có nhiều interaction rows thay vì update 1 doc?**
> Giữ nguyên timeline: view (ngày 7) → like (ngày 11) → cook (ngày 14).
> Dùng được cho: time-decay, funnel analytics, và AB testing recommendation strategies.

---

## 🧠 Vector Search Index (trên recipes.embedding)

```json
{
  "fields": [
    {
      "type": "vector",
      "path": "embedding",
      "numDimensions": 1536,
      "similarity": "cosine"
    }
  ]
}
```

Index name: `recipe_vector_index`

# 🚀 MongoDB Setup
## 1. Collections
```js
Create:

users
recipes
interactions
```
## 2. Vector Search Index
```js
Create index on:

recipes.embedding

Config:

{
  "fields": [
    {
      "type": "vector",
      "path": "embedding",
      "numDimensions": 1536,
      "similarity": "cosine"
    }
  ]
}

Index name:

recipe_vector_index
```

## 3. Performance Indexes
```js
db.recipes.createIndex({ cuisine: 1 })
db.recipes.createIndex({ ingredients: 1 })
db.interactions.createIndex({ userId: 1 })
db.interactions.createIndex({ recipeId: 1 })
```
---

# ⚙️ Core Recommendation Engine
## Step 1 — Input Processing
```js
User inputs ingredients:

egg, rice, tomato

Convert to embedding.
```
## Step 2 — Vector Search
```js
db.recipes.aggregate([
  {
    $vectorSearch: {
      index: "recipe_vector_index",
      path: "embedding",
      queryVector: inputEmbedding,
      numCandidates: 100,
      limit: 10
    }
  }
])
```
## Step 3 — Ingredient Matching
```js
matchScore =
common ingredients / total recipe ingredients
```
## Step 4 — Collaborative Filtering
```js
Find recipes liked by similar users:

users who liked same recipes → recommend other recipes
```
## Step 5 — Final Ranking Formula
```js
finalScore =
0.6 * vectorSimilarity +
0.25 * ingredientMatch +
0.1 * collaborativeFiltering +
0.05 * popularity
```
## Step 6 — Explainability Output
```js
Each recommendation includes:

Why it was recommended
Ingredient match
User similarity
Popularity context
```
---

# 📡 API Design
## 🧠 Recommendation API
```js
POST /api/recommend
{
  "userId": "123",
  "ingredients": ["egg", "rice", "tomato"]
}
```
🔗 Interaction Tracking
```js
POST /api/interactions
{
  "userId": "123",
  "recipeId": "abc",
  "action": "like"
}
```
## 👤 Users
```js
POST /api/users
GET /api/users/:id
PATCH /api/users/:id/preferences
```
## 🍲 Recipes
```js
GET /api/recipes
GET /api/recipes/:id
```
## 📊 Analytics
```js
GET /api/analytics/trending
GET /api/analytics/ingredients
```
# 🧠 Build Plan (Step-by-step)

## Phase 1 — Database Setup
```js
Create MongoDB Atlas cluster
Create collections
Setup vector search index
```
## Phase 2 — Data Setup
Seed 50–200 recipes
Generate embeddings
Insert fake users + interactions

## Phase 3 — Core Engine
Build /recommend API
Implement vector search
Add ranking logic

## Phase 4 — Collaborative Filtering
Build interaction aggregation
Add CF boost layer

## Phase 5 — Frontend MVP
Ingredient input UI
Recommendation cards
Explanation UI

## Phase 6 — Analytics Dashboard
Aggregation pipelines
Trending recipes
Popular ingredients

## Phase 7 — Polish & Demo
```js
UI polish
Add explanations
Prepare demo script
🎬 Demo Flow (Important for Judges)
Problem: food waste + indecision
Input fridge ingredients
Show AI recommendations
Show "why this recipe"
Show collaborative filtering insight
Show analytics dashboard
Explain MongoDB architecture
🧠 Key Tech Highlights
MongoDB Atlas Vector Search
Hybrid Recommendation Engine
Collaborative Filtering (interaction-based)
Aggregation Pipeline analytics
Explainable AI recommendations
```js

🏁 Final Goal

---

A working system that:

Takes ingredients as input
Returns personalized recipes
Explains recommendations
Learns from user behavior
Uses MongoDB as core intelligence engine

---

Nếu bạn muốn bước tiếp theo, mình có thể làm thêm:

- ⚡ README version “GitHub winner style”
- ⚡ Figma UI wireframe (để dev cực nhanh)
- ⚡ Full `/recommend` API code (copy-paste chạy được)
- ⚡ Seed dataset generator (200 recipes auto)
- ⚡ Demo script nói từng câu để đi thi

Chỉ cần nói: **“build next part”** là mình triển khai tiếp cho bạn theo đúng hướng thắng hackathon.

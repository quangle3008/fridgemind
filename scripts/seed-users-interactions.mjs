/**
 * Seed script: generate fake users + interactions → MongoDB
 *
 * Usage:
 *   MONGODB_URI=... node scripts/seed-users-interactions.mjs
 *
 * Env options:
 *   USER_COUNT  — number of fake users (default: 50)
 *   CLEAR       — "1" = drop existing users/interactions first
 */

import { MongoClient } from "mongodb";
import { readFileSync, existsSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));

// ── Load .env.local ───────────────────────────────────────────────────────────
const envPath = resolve(__dirname, "..", ".env.local");
if (existsSync(envPath)) {
  for (const line of readFileSync(envPath, "utf-8").split("\n")) {
    const match = line.match(/^([^#=\s][^=]*)=(.*)$/);
    if (match) {
      const [, key, val] = match;
      if (!(key in process.env)) process.env[key] = val.trim();
    }
  }
}

const MONGODB_URI = process.env.MONGODB_URI;
const USER_COUNT = parseInt(process.env.USER_COUNT || "50", 10);
const CLEAR = process.env.CLEAR === "1";
const DB_NAME = "fridgemind";

if (!MONGODB_URI) {
  console.error("❌  MONGODB_URI is required");
  process.exit(1);
}

// ── Reference data ────────────────────────────────────────────────────────────

const USERNAMES = [
  "anh.nguyen", "binh.tran", "chi.le", "dung.pham", "giang.hoang",
  "ha.phan", "huong.vu", "khoa.bui", "lan.do", "linh.ngo",
  "mai.trinh", "nam.dang", "ngoc.dinh", "nhung.cao", "phuc.bao",
  "quang.le", "tam.nguyen", "thao.tran", "thu.pham", "trang.hoang",
  "alice.smith", "bob.johnson", "carlos.garcia", "diana.miller", "eva.davis",
  "frank.wilson", "grace.brown", "henry.jones", "iris.white", "jake.taylor",
  "karen.martin", "leo.anderson", "mia.thomas", "noah.jackson", "olivia.harris",
  "peter.clark", "quinn.lewis", "rachel.lee", "sam.walker", "tina.hall",
  "uma.allen", "victor.young", "wendy.king", "yuki.tanaka",
];

const REGIONS = [
  "Hà Nội", "Tp. Hồ Chí Minh", "Đà Nẵng", "Huế", "Hội An", "Hải Phòng", "Cần Thơ",
  "Bangkok", "Seoul", "Beijing", "Tokyo", "Singapore", "New York",
  "Paris", "London", "Sydney", "Mumbai", "Jakarta",
];

const DIET_OPTIONS = [
  "vegetarian", "vegan", "low-carb", "gluten-free", "keto", "halal", "dairy-free",
];

const DISLIKED_POOL = [
  // Vietnamese ingredient names matching the VN recipe data
  "quế", "hồi", "đinh hương", "nho khô", "hạt óc chó", "gừng", "bạch đậu khấu", "đại hồi",
  // English/universal names that may still appear
  "cinnamon", "nutmeg", "raisins", "walnuts", "cranberries", "anise",
];

// Top-level cuisine segments matching recipes_vn.csv
const TOP_CUISINES = [
  "Món tráng miệng",
  "Món ăn kèm",
  "Bánh mì",
  "Món khai vị và ăn nhẹ",
  "Salad",
  "Công thức đồ uống",
  "Công thức pha chế đồ uống",
  "Món chính",
  "Các công thức nấu súp, món hầm và món cay",
];

// ── Persona archetypes ────────────────────────────────────────────────────────
// persona is now a list of tags that describe the user's cooking identity
const PERSONAS = [
  {
    tags: ["baker", "dessert_lover"],
    cuisinePool: ["Món tráng miệng", "Bánh mì"],
    spiceRange: [1, 2],
    diets: [],
    regionPool: ["Hà Nội", "Tp. Hồ Chí Minh", "Paris", "London", "New York"],
    interactionBias: { cook: 0.35, like: 0.30, save: 0.25, view: 0.08, dislike: 0.02 },
    matchBonus: 0.75,
  },
  {
    tags: ["dessert_lover", "sweet_tooth"],
    cuisinePool: ["Món tráng miệng"],
    spiceRange: [1, 2],
    diets: [],
    regionPool: ["Tp. Hồ Chí Minh", "Bangkok", "Seoul", "Tokyo"],
    interactionBias: { cook: 0.20, like: 0.45, save: 0.20, view: 0.12, dislike: 0.03 },
    matchBonus: 0.80,
  },
  {
    tags: ["home_cook", "family_oriented"],
    cuisinePool: ["Món ăn kèm", "Các công thức nấu súp, món hầm và món cay", "Salad"],
    spiceRange: [1, 3],
    diets: [],
    regionPool: ["Hà Nội", "Đà Nẵng", "Huế", "Hải Phòng", "Cần Thơ"],
    interactionBias: { cook: 0.40, like: 0.25, save: 0.20, view: 0.12, dislike: 0.03 },
    matchBonus: 0.65,
  },
  {
    tags: ["drinks_fan", "entertainer"],
    cuisinePool: ["Công thức đồ uống", "Công thức pha chế đồ uống", "Món tráng miệng"],
    spiceRange: [1, 2],
    diets: [],
    regionPool: ["Bangkok", "Singapore", "Seoul", "Tp. Hồ Chí Minh"],
    interactionBias: { cook: 0.15, like: 0.35, save: 0.30, view: 0.15, dislike: 0.05 },
    matchBonus: 0.70,
  },
  {
    tags: ["health_conscious", "fitness"],
    cuisinePool: ["Salad", "Món ăn kèm", "Các công thức nấu súp, món hầm và món cay"],
    spiceRange: [1, 2],
    diets: ["vegetarian", "low-carb"],
    regionPool: ["Hà Nội", "Tp. Hồ Chí Minh", "Singapore", "Sydney", "London"],
    interactionBias: { cook: 0.25, like: 0.30, save: 0.30, view: 0.12, dislike: 0.03 },
    matchBonus: 0.60,
  },
  {
    tags: ["explorer", "adventurous"],
    cuisinePool: [...TOP_CUISINES],
    spiceRange: [1, 4],
    diets: [],
    regionPool: [...REGIONS],
    interactionBias: { cook: 0.20, like: 0.30, save: 0.20, view: 0.25, dislike: 0.05 },
    matchBonus: 0.40,
  },
];

// Action → score weight for CF
const ACTION_SCORES = { view: 1, like: 3, save: 4, cook: 5, dislike: -2 };

// ── Helpers ───────────────────────────────────────────────────────────────────

function rng(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick(arr, n) {
  const shuffled = [...arr].sort(() => Math.random() - 0.5);
  if (n === undefined) return shuffled[0];
  return shuffled.slice(0, Math.min(n, arr.length));
}

function weightedAction(bias) {
  const r = Math.random();
  let cum = 0;
  for (const [action, weight] of Object.entries(bias)) {
    cum += weight;
    if (r < cum) return action;
  }
  return "view";
}

function randomDate(daysBack = 90) {
  return new Date(Date.now() - Math.floor(Math.random() * daysBack * 86400000));
}

// ── Color / difficulty helpers (mirrors HistoryContext.tsx) ──────────────────

const CUISINE_TO_COLOR = {
  "Món tráng miệng": "sun",
  "Bánh mì": "tomato",
  "Salad": "spring",
  "Công thức đồ uống": "ocean",
  "Công thức pha chế đồ uống": "ocean",
  "Món chính": "rust",
  "Các công thức nấu súp, món hầm và món cay": "rust",
  "Món ăn kèm": "spring",
  "Món khai vị và ăn nhẹ": "tomato",
};

function getDifficulty(totalTime) {
  if (!totalTime) return "Trung bình";
  if (totalTime <= 15) return "Dễ";
  if (totalTime <= 45) return "Trung bình";
  return "Khó";
}

function toHistoryRecipe(recipe) {
  const cuisines = Array.isArray(recipe.cuisine) ? recipe.cuisine : [];
  const color = cuisines.map((c) => CUISINE_TO_COLOR[c]).find(Boolean) ?? "tomato";
  return {
    id: recipe._id.toString(),
    name: recipe.title,
    en: recipe.tags?.[0] ?? "",
    time: recipe.totalTime ?? null,
    diff: getDifficulty(recipe.totalTime),
    rating: recipe.rating?.avg ?? 0,
    color,
    tag: cuisines[0] ?? recipe.tags?.[0] ?? "Bữa chính",
    imageUrl: recipe.imageUrl ?? null,
  };
}

// ── Build user ────────────────────────────────────────────────────────────────

function buildUser(persona, idx) {
  const username = USERNAMES[idx % USERNAMES.length] + (idx >= USERNAMES.length ? `_${Math.floor(idx / USERNAMES.length)}` : "");
  const slug = username.replace(/[^a-z0-9.]/g, "");

  const cuisines = pick(persona.cuisinePool, rng(1, Math.min(3, persona.cuisinePool.length)));
  const spiceLevel = rng(...persona.spiceRange);
  const dislikedIngredients = pick(DISLIKED_POOL, rng(0, 3));

  const diet = [
    ...persona.diets,
    ...(Math.random() < 0.3 ? [pick(DIET_OPTIONS)] : []),
  ].filter((v, i, a) => a.indexOf(v) === i);

  const region = pick(persona.regionPool);

  return {
    username,
    email: `${slug}${idx}@example.com`,
    region,
    persona: persona.tags,
    preferences: {
      cuisines: Array.isArray(cuisines) ? cuisines : [cuisines],
      spiceLevel,
      dislikedIngredients: Array.isArray(dislikedIngredients) ? dislikedIngredients : [dislikedIngredients],
      diet,
      preferredFlavors: [],
    },
    embedding: [],
    createdAt: randomDate(180),
  };
}

// ── Build interactions for one user ──────────────────────────────────────────

function buildInteractions(userId, recipes, persona) {
  const interactions = [];

  // Split recipes by preference match (check against top-level cuisine segment)
  const matching = recipes.filter((r) =>
    Array.isArray(r.cuisine)
      ? r.cuisine.some((c) => persona.cuisinePool.includes(c))
      : persona.cuisinePool.includes(r.cuisine)
  );
  const other = recipes.filter((r) => !matching.includes(r));

  // Interact with 40–80% of matching, 5–15% of others
  const matchCount = Math.max(1, Math.floor(matching.length * (0.4 + Math.random() * 0.4)));
  const otherCount = Math.floor(other.length * (0.05 + Math.random() * 0.10));

  const chosen = [
    ...pick(matching, matchCount),
    ...pick(other, otherCount),
  ].filter(Boolean);

  for (const recipe of chosen) {
    const isMatch = matching.includes(recipe);
    const engageProb = isMatch ? persona.matchBonus : 0.15;
    const recipeSnap = toHistoryRecipe(recipe);

    if (Math.random() < engageProb) {
      // Journey: view → like → save → cook (progressive engagement)
      const journey = ["view"];
      if (Math.random() < 0.65) journey.push("like");
      if (Math.random() < 0.45) journey.push("save");
      if (Math.random() < 0.30) journey.push("cook");

      let cookIdx = 0;
      let t = randomDate(60);
      for (const action of journey) {
        const doc = {
          userId,
          recipeId: recipe._id,
          action,
          score: ACTION_SCORES[action],
          createdAt: t,
        };
        if (action === "like" || action === "save") {
          doc.recipe = recipeSnap;
          doc.note = null;
        } else if (action === "cook") {
          cookIdx++;
          doc.recipe = recipeSnap;
          doc.note = cookIdx === 1 ? null : `Nấu lại lần thứ ${cookIdx}`;
        }
        interactions.push(doc);
        t = new Date(t.getTime() + rng(1, 5) * 86400000);
      }
    } else if (Math.random() < 0.12) {
      // Dislike: no recipe snapshot (không hiện trong history)
      interactions.push({
        userId,
        recipeId: recipe._id,
        action: "dislike",
        score: ACTION_SCORES["dislike"],
        createdAt: randomDate(90),
      });
    } else {
      // Single shallow action
      const action = weightedAction(persona.interactionBias);
      const doc = {
        userId,
        recipeId: recipe._id,
        action,
        score: ACTION_SCORES[action],
        createdAt: randomDate(90),
      };
      if (action === "like" || action === "save" || action === "cook") {
        doc.recipe = recipeSnap;
        doc.note = null;
      }
      interactions.push(doc);
    }
  }

  return interactions;
}

// ── Main ──────────────────────────────────────────────────────────────────────

async function main() {
  const client = new MongoClient(MONGODB_URI);
  await client.connect();
  const db = client.db(DB_NAME);

  console.log("📂  Loading recipes from DB...");
  const recipes = await db
    .collection("recipes")
    .find({}, { projection: { _id: 1, title: 1, cuisine: 1, tags: 1, totalTime: 1, rating: 1, imageUrl: 1 } })
    .toArray();

  if (recipes.length === 0) {
    console.error("❌  No recipes found. Run seed-recipes.mjs first.");
    await client.close();
    process.exit(1);
  }
  console.log(`✅  Found ${recipes.length} recipes`);

  if (CLEAR) {
    console.log("🗑️   Clearing users + interactions...");
    const [u, i] = await Promise.all([
      db.collection("users").deleteMany({}),
      db.collection("interactions").deleteMany({}),
    ]);
    console.log(`✅  Deleted ${u.deletedCount} users, ${i.deletedCount} interactions`);
  }

  // ── Insert users ────────────────────────────────────────────────────────────
  console.log(`\n👤  Generating ${USER_COUNT} users...`);
  const users = Array.from({ length: USER_COUNT }, (_, i) =>
    buildUser(PERSONAS[i % PERSONAS.length], i)
  );

  const userResult = await db.collection("users").insertMany(users, { ordered: false });
  const insertedIds = Object.values(userResult.insertedIds);
  console.log(`✅  Inserted ${insertedIds.length} users`);

  // ── Insert interactions ─────────────────────────────────────────────────────
  console.log("🔗  Generating interactions...");
  let totalInteractions = 0;
  const BATCH_SIZE = 500;
  let batch = [];

  for (let i = 0; i < users.length; i++) {
    const userId = insertedIds[i];
    const persona = PERSONAS[i % PERSONAS.length];
    const interactions = buildInteractions(userId, recipes, persona);

    batch.push(...interactions);

    if (batch.length >= BATCH_SIZE) {
      await db.collection("interactions").insertMany(batch, { ordered: false });
      totalInteractions += batch.length;
      batch = [];
    }
    process.stdout.write(`\r⏳  ${i + 1}/${users.length} users (${totalInteractions + batch.length} interactions)`);
  }

  if (batch.length > 0) {
    await db.collection("interactions").insertMany(batch, { ordered: false });
    totalInteractions += batch.length;
  }
  console.log(`\n✅  Inserted ${totalInteractions} interactions`);

  // ── Indexes ─────────────────────────────────────────────────────────────────
  console.log("🔧  Creating indexes...");
  await db.collection("users").createIndex({ email: 1 }, { unique: true, sparse: true });
  await db.collection("users").createIndex({ region: 1 });
  await db.collection("users").createIndex({ persona: 1 });                   // multikey (array)
  await db.collection("users").createIndex({ "preferences.cuisines": 1 });   // multikey
  await db.collection("users").createIndex({ "preferences.diet": 1 });       // multikey
  await db.collection("interactions").createIndex({ userId: 1 });
  await db.collection("interactions").createIndex({ recipeId: 1 });
  await db.collection("interactions").createIndex({ userId: 1, recipeId: 1 });
  await db.collection("interactions").createIndex({ action: 1 });
  await db.collection("interactions").createIndex({ score: 1 });
  await db.collection("interactions").createIndex({ createdAt: -1 });
  console.log("✅  Indexes ready");

  // ── Summary ─────────────────────────────────────────────────────────────────
  const [actionStats, regionStats, personaStats] = await Promise.all([
    db.collection("interactions").aggregate([
      { $group: { _id: "$action", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]).toArray(),
    db.collection("users").aggregate([
      { $group: { _id: "$region", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]).toArray(),
    db.collection("users").aggregate([
      { $unwind: "$persona" },
      { $group: { _id: "$persona", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]).toArray(),
  ]);

  console.log("\n📊  Seed Summary:");
  console.log(`   Users:        ${insertedIds.length}`);
  console.log(`   Interactions: ${totalInteractions}`);
  console.log(`   Avg/user:     ${(totalInteractions / insertedIds.length).toFixed(1)}`);
  console.log("   Actions:", actionStats.map(a => `${a._id}:${a.count}`).join("  "));
  console.log("   Top regions:", regionStats.slice(0, 5).map(r => `${r._id}:${r.count}`).join("  "));
  console.log("   Persona tags:", personaStats.map(p => `${p._id}:${p.count}`).join("  "));

  await client.close();
  console.log("\n🎉  Done!");
}

main().catch((err) => {
  console.error("❌ ", err.message);
  process.exit(1);
});

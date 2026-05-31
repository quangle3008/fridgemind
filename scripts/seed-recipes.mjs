/**
 * Seed script: import recipes_vn.csv → MongoDB
 *
 * Usage:
 *   MONGODB_URI=... node scripts/seed-recipes.mjs
 *   MONGODB_URI=... OPENAI_API_KEY=... USE_EMBEDDINGS=1 node scripts/seed-recipes.mjs
 *
 * Env options:
 *   CSV_PATH        — default: ~/Desktop/pantryPal-AI/recipes_vn.csv
 *   BATCH_SIZE      — recipes per embedding batch (default: 20)
 *   LIMIT           — max rows to import, 0 = all (default: 0)
 *   USE_EMBEDDINGS  — "1" = call OpenAI and store embeddings (default: off)
 *   CLEAR           — "1" = drop recipes collection before inserting
 */

import { createReadStream, readFileSync, existsSync } from "fs";
import { MongoClient } from "mongodb";
import OpenAI from "openai";
import { parse } from "csv-parse";
import { resolve } from "path";
import { fileURLToPath } from "url";
import { dirname } from "path";
import os from "os";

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

// ── Config ────────────────────────────────────────────────────────────────────
const CSV_PATH =
  process.env.CSV_PATH ||
  resolve(os.homedir(), "Desktop/pantryPal-AI/recipes_vn.csv");
const MONGODB_URI = process.env.MONGODB_URI;
const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const BATCH_SIZE = parseInt(process.env.BATCH_SIZE || "20", 10);
const LIMIT = parseInt(process.env.LIMIT || "0", 10);
// Set USE_EMBEDDINGS=1 (env) or change the default below to true to enable OpenAI embedding calls
const USE_EMBEDDINGS = process.env.USE_EMBEDDINGS === "1";
const CLEAR = process.env.CLEAR === "1";
const DB_NAME = "fridgemind";
const COLLECTION = "recipes";

if (!MONGODB_URI) {
  console.error("❌  MONGODB_URI is required");
  process.exit(1);
}
if (USE_EMBEDDINGS && !OPENAI_API_KEY) {
  console.error("❌  OPENAI_API_KEY is required when USE_EMBEDDINGS=1");
  process.exit(1);
}

const openai = USE_EMBEDDINGS ? new OpenAI({ apiKey: OPENAI_API_KEY }) : null;

// ── Time parser ───────────────────────────────────────────────────────────────
// "30 mins" → 30 | "1 hrs 30 mins" → 90 | "" → null
function parseMinutes(raw) {
  if (!raw || !raw.trim()) return null;
  let total = 0;
  const hrMatch = raw.match(/(\d+)\s*h(r|rs|our|ours)?/i);
  const minMatch = raw.match(/(\d+)\s*m(in|ins|inute|inutes)?/i);
  if (hrMatch) total += parseInt(hrMatch[1], 10) * 60;
  if (minMatch) total += parseInt(minMatch[1], 10);
  return total > 0 ? total : null;
}

// ── Ingredient parser ─────────────────────────────────────────────────────────
// Measurement units — English (may still appear in VN recipes) + Vietnamese
const UNITS = [
  // English
  "tablespoons?", "tbsps?", "tbs?",
  "teaspoons?", "tsps?",
  "cups?",
  "pounds?", "lbs?",
  "ounces?", "ozs?",
  "grams?", "g",
  "kilograms?", "kg",
  "milliliters?", "ml",
  "liters?",
  "cloves?",
  "bunches?",
  "slices?",
  "pieces?",
  "cans?",
  "packages?", "pkgs?",
  "sticks?",
  "sprigs?",
  "heads?",
  "dashes?",
  "pinch(?:es)?",
  "handfuls?",
  "quarts?",
  "pints?",
  // Vietnamese
  "mu(?:ỗ|o)ng canh",   // tablespoon
  "th(?:ì|i)a canh",
  "mu(?:ỗ|o)ng c(?:à|a) ph(?:ê|e)", // teaspoon
  "th(?:ì|i)a c(?:à|a) ph(?:ê|e)",
  "mu(?:ỗ|o)ng",        // generic spoon
  "th(?:ì|i)a",
  "c(?:ố|o)c",          // cup
  "l(?:í|i)t",          // liter
  "l(?:á|a)t",          // slice
  "mi(?:ế|e)ng",        // piece
  "c(?:ủ|u)",           // root/bulb (ginger, garlic)
  "t(?:é|e)p",          // clove/segment (garlic)
  "qu(?:ả|a)",          // fruit/piece
  "b(?:ó|o)",           // bunch
  "h(?:ộ|o)p",          // can/box
  "g(?:ó|o)i",          // package
  "lon",                 // can
  "nh(?:á|a)nh",        // sprig/branch
  "nh(?:ú|u)m",         // pinch
];
const UNIT_PATTERN = UNITS.join("|");
// Fractions & numbers: ½ ¼ ¾ ⅓ ⅔ 1/2 1/4 3/4 1 2 ...
const QTY_PATTERN = `[\\d½¼¾⅓⅔⅛⅜⅝⅞][\\d\\s./½¼¾⅓⅔⅛⅜⅝⅞-]*`;
// Vietnamese number words that can start an ingredient
const VN_STARTERS = "m(?:ộ|o)t\\s|hai\\s|ba\\s|b(?:ố|o)n\\s|n(?:ă|a)m\\s|s(?:á|a)u\\s|n(?:ử|u)a\\s|v(?:à|a)i\\s|m(?:ộ|o)t\\s(?:í|i)t\\s";
// Regex to detect start of a new ingredient: starts with a quantity/unit or Vietnamese word
const INGREDIENT_START = new RegExp(
  `^(${QTY_PATTERN}\\s*(${UNIT_PATTERN})?|a\\s|an\\s|some\\s|one\\s|two\\s|three\\s|four\\s|five\\s|six\\s|dozen|${VN_STARTERS})`,
  "i"
);

/**
 * Split the raw ingredient string (one long CSV cell) into individual items.
 * Strategy: split on ", " only when the next token looks like a new ingredient.
 */
function splitIngredients(raw) {
  if (!raw) return [];
  const tokens = raw.split(/, /);
  const items = [];
  let current = "";

  for (const token of tokens) {
    if (current === "") {
      current = token;
    } else if (INGREDIENT_START.test(token.trimStart())) {
      items.push(current.trim());
      current = token;
    } else {
      current += ", " + token;
    }
  }
  if (current.trim()) items.push(current.trim());
  return items.filter(Boolean).slice(0, 30);
}

// Quantity extraction: leading number + optional unit
const QTY_EXTRACT = new RegExp(
  `^(${QTY_PATTERN}\\s*(?:${UNIT_PATTERN})?)\\s+(.+)$`,
  "i"
);

/**
 * Parse one ingredient string into { name, quantity }.
 * "3 tablespoons butter" → { quantity: "3 tablespoons", name: "butter" }
 * "2 pounds Granny Smith apples, peeled" → { quantity: "2 pounds", name: "Granny Smith apples, peeled" }
 * "salt and pepper to taste" → { quantity: null, name: "salt and pepper to taste" }
 */
function parseIngredient(raw) {
  const str = raw.trim();
  const match = str.match(QTY_EXTRACT);
  if (match) {
    return {
      quantity: match[1].trim() || null,
      name: match[2].trim(),
    };
  }
  return { quantity: null, name: str };
}

function parseIngredients(raw) {
  return splitIngredients(raw).map(parseIngredient);
}

// ── Instruction parser ────────────────────────────────────────────────────────
function parseInstructions(raw) {
  if (!raw) return [];
  return raw
    .split(/\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

// ── Cuisine parser ────────────────────────────────────────────────────────────
// "/Món tráng miệng/Món tráng miệng từ trái cây/Công thức món tráng miệng từ táo/"
//   → ["Món tráng miệng", "Món tráng miệng từ trái cây", "Công thức món tráng miệng từ táo"]
function parseCuisine(path) {
  if (!path) return ["Other"];
  const parts = path.replace(/^\/|\/$/g, "").split("/").map(s => s.trim()).filter(Boolean);
  return parts.length > 0 ? parts : ["Other"];
}

// ── Popularity ────────────────────────────────────────────────────────────────
function parsePopularity(rating) {
  const n = parseFloat(rating);
  if (isNaN(n)) return 50;
  return Math.round((n / 5) * 100);
}

// ── Rating ────────────────────────────────────────────────────────────────────
function parseRating(rating) {
  const avg = parseFloat(rating);
  if (isNaN(avg)) return { avg: 0, count: 0 };
  // Seed a fake review count weighted by rating quality
  const base = avg >= 4.5 ? 300 : avg >= 4 ? 150 : avg >= 3 ? 60 : 20;
  const count = base + Math.floor(Math.random() * base);
  return { avg: Math.round(avg * 10) / 10, count };
}

// ── Tags ──────────────────────────────────────────────────────────────────────
function generateTags(recipe) {
  const tags = [];
  const cuisineStr = recipe.cuisine.join(" ").toLowerCase();

  if (recipe.totalTime !== null && recipe.totalTime <= 30) tags.push("quick");
  if (recipe.totalTime !== null && recipe.totalTime > 90) tags.push("slow-cook");

  // Vietnamese cuisine string matching
  if (cuisineStr.includes("tráng miệng") || cuisineStr.includes("dessert")) tags.push("dessert");
  if (
    cuisineStr.includes("đồ uống") || cuisineStr.includes("cocktail") ||
    cuisineStr.includes("drink") || cuisineStr.includes("beverage") || cuisineStr.includes("cider")
  ) tags.push("drink");
  if (
    cuisineStr.includes("bánh mì") || cuisineStr.includes("muffin") ||
    cuisineStr.includes("bread") || cuisineStr.includes("fritter")
  ) tags.push("baked");
  if (cuisineStr.includes("salad")) tags.push("healthy");
  if (
    cuisineStr.includes("súp") || cuisineStr.includes("hầm") || cuisineStr.includes("cay") ||
    cuisineStr.includes("soup") || cuisineStr.includes("stew") || cuisineStr.includes("chili")
  ) tags.push("comfort");
  if (
    cuisineStr.includes("khai vị") || cuisineStr.includes("ăn nhẹ") ||
    cuisineStr.includes("appetizer") || cuisineStr.includes("snack")
  ) tags.push("snack");
  if (cuisineStr.includes("ăn kèm") || cuisineStr.includes("side")) tags.push("side-dish");

  if (recipe.nutrition) {
    const fat = parseFloat(recipe.nutrition.totalFat);
    const carb = parseFloat(recipe.nutrition.totalCarb);
    if (!isNaN(fat) && fat < 8) tags.push("low-fat");
    if (!isNaN(carb) && carb < 15) tags.push("low-carb");
  }

  if (recipe.ingredients.length <= 5) tags.push("simple");
  if (recipe.ingredients.length >= 12) tags.push("elaborate");
  if (recipe.ingredients.some(i => i.name.toLowerCase().includes("táo") || i.name.toLowerCase().includes("apple"))) tags.push("apple");

  return [...new Set(tags)];
}

// ── Nutrition parser ──────────────────────────────────────────────────────────
// "Total Fat 18g 23%, Saturated Fat 7g 34%, Protein 4g, ..."
// → { totalFat: "18g", saturatedFat: "7g", protein: "4g", ... }
const NUTRITION_FIELDS = [
  ["totalFat",       /Total Fat\s+([\d.]+\s*(?:mg|g|mcg)?)/i],
  ["saturatedFat",   /Saturated Fat\s+([\d.]+\s*(?:mg|g|mcg)?)/i],
  ["transFat",       /Trans Fat\s+([\d.]+\s*(?:mg|g|mcg)?)/i],
  ["cholesterol",    /Cholesterol\s+([\d.]+\s*(?:mg|g|mcg)?)/i],
  ["sodium",         /Sodium\s+([\d.]+\s*(?:mg|g|mcg)?)/i],
  ["totalCarb",      /Total Carbohydrate\s+([\d.]+\s*(?:mg|g|mcg)?)/i],
  ["dietaryFiber",   /Dietary Fiber\s+([\d.]+\s*(?:mg|g|mcg)?)/i],
  ["totalSugars",    /Total Sugars\s+([\d.]+\s*(?:mg|g|mcg)?)/i],
  ["protein",        /Protein\s+([\d.]+\s*(?:mg|g|mcg)?)/i],
  ["vitaminC",       /Vitamin C\s+([\d.]+\s*(?:mg|g|mcg)?)/i],
  ["calcium",        /Calcium\s+([\d.]+\s*(?:mg|g|mcg)?)/i],
  ["iron",           /Iron\s+([\d.]+\s*(?:mg|g|mcg)?)/i],
  ["potassium",      /Potassium\s+([\d.]+\s*(?:mg|g|mcg)?)/i],
  ["vitaminD",       /Vitamin D\s+([\d.]+\s*(?:mg|g|mcg|IU)?)/i],
];

function parseNutrition(raw) {
  if (!raw) return null;
  const result = {};
  for (const [key, regex] of NUTRITION_FIELDS) {
    const m = raw.match(regex);
    if (m) result[key] = m[1].trim();
  }
  return Object.keys(result).length > 0 ? result : null;
}

// ── Row → document ────────────────────────────────────────────────────────────
function csvRowToRecipe(row) {
  const cuisine = parseCuisine(row.cuisine_path);
  const ingredients = parseIngredients(row.ingredients);
  const totalTime = parseMinutes(row.total_time);
  const nutrition = parseNutrition(row.nutrition);

  const partial = { cuisine, ingredients, totalTime, nutrition };
  const tags = generateTags(partial);

  return {
    title:        row.recipe_name?.trim() || "Untitled",
    ingredients,
    cuisine,                             // [String] — full hierarchy path segments
    flavorProfile: [],                   // ["sweet","tart",...] — enrich later
    tags,                                // ["quick","dessert","apple",...]
    instructions: parseInstructions(row.directions),
    imageUrl:     row.img_src?.trim() || null,
    sourceUrl:    row.url?.trim() || null,
    prepTime:     parseMinutes(row.prep_time),
    cookTime:     parseMinutes(row.cook_time),
    totalTime,
    servings:     row.servings?.trim() || null,
    yield:        row.yield?.trim() || null,
    popularity:   parsePopularity(row.rating),
    rating:       parseRating(row.rating),  // { avg: Number, count: Number }
    nutrition,
    embedding:    [],
    createdAt:    new Date(),
  };
}

// ── Embedding ─────────────────────────────────────────────────────────────────
function buildEmbedText(recipe) {
  const names = recipe.ingredients.map((i) => i.name).slice(0, 15).join(", ");
  const cuisineStr = recipe.cuisine.join(", ");
  return `${recipe.title}. Ingredients: ${names}. Cuisine: ${cuisineStr}.`;
}

async function generateEmbeddings(texts) {
  const res = await openai.embeddings.create({
    model: "text-embedding-3-small",
    input: texts,
  });
  return res.data.map((d) => d.embedding);
}

// ── Main ──────────────────────────────────────────────────────────────────────
async function main() {
  console.log(`📂  Reading: ${CSV_PATH}`);

  const rows = await new Promise((resolve, reject) => {
    const results = [];
    createReadStream(CSV_PATH)
      .pipe(parse({ columns: true, skip_empty_lines: true, trim: true }))
      .on("data", (row) => {
        if (LIMIT === 0 || results.length < LIMIT) results.push(row);
      })
      .on("end", () => resolve(results))
      .on("error", reject);
  });

  console.log(`✅  Parsed ${rows.length} rows`);

  const allRecipes = rows.map(csvRowToRecipe);

  const seenImgs = new Set();
  const recipes = allRecipes.filter((r) => {
    if (!r.imageUrl) return true;
    if (seenImgs.has(r.imageUrl)) return false;
    seenImgs.add(r.imageUrl);
    return true;
  });
  console.log(`🧹  Deduplicated: ${allRecipes.length - recipes.length} removed, ${recipes.length} unique`);

  const client = new MongoClient(MONGODB_URI);
  await client.connect();
  const col = client.db(DB_NAME).collection(COLLECTION);

  if (CLEAR) {
    console.log("🗑️   Clearing recipes collection...");
    const { deletedCount } = await col.deleteMany({});
    console.log(`✅  Deleted ${deletedCount} existing recipes`);
  }

  let inserted = 0;
  let failed = 0;

  for (let i = 0; i < recipes.length; i += BATCH_SIZE) {
    const batch = recipes.slice(i, i + BATCH_SIZE);

    if (USE_EMBEDDINGS) {
      try {
        const embeddings = await generateEmbeddings(batch.map(buildEmbedText));
        batch.forEach((r, j) => { r.embedding = embeddings[j]; });
      } catch (err) {
        console.warn(`\n⚠️  Embedding batch ${Math.floor(i / BATCH_SIZE) + 1} failed: ${err.message}`);
        failed += batch.length;
        continue;
      }
    }

    try {
      await col.insertMany(batch, { ordered: false });
      inserted += batch.length;
    } catch (err) {
      const ok = err.result?.insertedCount ?? 0;
      inserted += ok;
      failed += batch.length - ok;
    }

    const pct = Math.round(((i + batch.length) / recipes.length) * 100);
    process.stdout.write(`\r⏳  ${pct}%  (${inserted} ok, ${failed} failed)`);

    if (USE_EMBEDDINGS && i + BATCH_SIZE < recipes.length) {
      await new Promise((r) => setTimeout(r, 200));
    }
  }

  console.log(`\n✅  Done: ${inserted} inserted, ${failed} failed`);

  console.log("🔧  Creating indexes...");
  await col.createIndex({ cuisine: 1 });          // array → multikey index
  await col.createIndex({ tags: 1 });             // array → multikey index
  await col.createIndex({ "ingredients.name": 1 });
  await col.createIndex({ popularity: -1 });
  await col.createIndex({ "rating.avg": -1 });
  console.log("✅  Indexes ready");

  await client.close();
}

main().catch((err) => {
  console.error("❌ ", err.message);
  process.exit(1);
});

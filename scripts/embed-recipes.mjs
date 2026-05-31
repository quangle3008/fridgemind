/**
 * Embed recipes script: fetch recipes from MongoDB, generate embeddings, save back.
 *
 * Usage:
 *   node scripts/embed-recipes.mjs
 *   node scripts/embed-recipes.mjs --force        # re-embed all, even those with existing embeddings
 *   node scripts/embed-recipes.mjs --limit 100    # only process first N recipes
 *   node scripts/embed-recipes.mjs --dry-run      # generate embeddings but don't write to DB
 *
 * Reads .env.local automatically. Override via env vars:
 *   MONGODB_URI        — MongoDB connection string
 *   LLM_API_KEY        — OpenAI-compatible API key
 *   LLM_BASE_URL       — API base URL (default: https://api.openai.com/v1)
 *   EMBEDDING_MODEL    — Model name (default: text-embedding-3-small)
 *   BATCH_SIZE         — Recipes per API batch (default: 20)
 */

import { MongoClient } from "mongodb";
import OpenAI from "openai";
import { readFileSync, existsSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";
import { createHash } from "crypto";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..");

// ── Load .env.local ───────────────────────────────────────────────────────────
const envPath = resolve(ROOT, ".env.local");
if (existsSync(envPath)) {
  for (const line of readFileSync(envPath, "utf-8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
    if (!(key in process.env)) process.env[key] = val;
  }
  console.log("✅  Loaded .env.local");
}

// ── CLI args ──────────────────────────────────────────────────────────────────
const args = process.argv.slice(2);
const FORCE = args.includes("--force");
const DRY_RUN = args.includes("--dry-run");
const limitIdx = args.indexOf("--limit");
const CLI_LIMIT = limitIdx !== -1 ? parseInt(args[limitIdx + 1], 10) : 0;

// ── Config ────────────────────────────────────────────────────────────────────
const MONGODB_URI = process.env.MONGODB_URI;
const LLM_API_KEY = process.env.LLM_API_KEY;
const LLM_BASE_URL = process.env.LLM_BASE_URL ?? "https://api.openai.com/v1";
const EMBEDDING_MODEL = process.env.EMBEDDING_MODEL;
const BATCH_SIZE = parseInt(process.env.BATCH_SIZE ?? "20", 10);
const DB_NAME = "fridgemind";
const COLLECTION = "recipes";

if (!MONGODB_URI) { console.error("❌  MONGODB_URI is required"); process.exit(1); }
if (!LLM_API_KEY) { console.error("❌  LLM_API_KEY is required"); process.exit(1); }
if (!EMBEDDING_MODEL) { console.error("❌  EMBEDDING_MODEL is required (set in .env.local)"); process.exit(1); }

const openai = new OpenAI({ apiKey: LLM_API_KEY, baseURL: LLM_BASE_URL });

// ── Build embedding text from a recipe document ───────────────────────────────
// Strategy: embed title + ingredient names only.
// Query at search time is also an ingredient list → same semantic space → high cosine similarity.
// Cuisine/tags/flavor are intentionally excluded to avoid diluting ingredient signal.
function buildEmbeddingText(recipe) {
  const ingredientNames = Array.isArray(recipe.ingredients)
    ? recipe.ingredients.map((i) => i.name).filter(Boolean)
    : [];

  if (ingredientNames.length === 0) return recipe.title ?? "";

  const prefix = recipe.title ? `${recipe.title}: ` : "";
  return prefix + ingredientNames.join(", ");
}

function textHash(text) {
  return "sha256:" + createHash("sha256").update(text).digest("hex");
}

// ── Generate embeddings for a batch of texts ──────────────────────────────────
// Returns { embeddings: number[][], tokens: number }
async function batchEmbed(texts) {
  console.log("[embed-recipes] REQUEST →", JSON.stringify({
    model: EMBEDDING_MODEL,
    input: texts,
    encoding_format: "float",
  }, null, 2));

  const res = await openai.embeddings.create({
    model: EMBEDDING_MODEL,
    input: texts,
    encoding_format: "float",
  });

  console.log("[embed-recipes] RESPONSE ←", JSON.stringify({
    model: res.model,
    usage: res.usage,
    embeddings: res.data.map((d) => ({ index: d.index, dims: d.embedding.length })),
  }, null, 2));

  // API returns embeddings in the same order as input
  return {
    embeddings: res.data.map((d) => d.embedding),
    tokens: res.usage?.total_tokens ?? 0,
    cost: res.usage?.cost ?? null,
  };
}

// ── Validate an embedding vector ──────────────────────────────────────────────
// Returns { ok: boolean, reason?: string }
function validateEmbedding(vec, expectedDim) {
  if (!Array.isArray(vec)) return { ok: false, reason: "not an array" };
  if (vec.length === 0) return { ok: false, reason: "empty array" };
  if (expectedDim && vec.length !== expectedDim)
    return { ok: false, reason: `dim mismatch: got ${vec.length}, expected ${expectedDim}` };

  let allZero = true;
  for (const v of vec) {
    if (typeof v !== "number" || !Number.isFinite(v))
      return { ok: false, reason: "contains NaN/Infinity/non-number" };
    if (v !== 0) allZero = false;
  }
  if (allZero) return { ok: false, reason: "all-zeros vector" };

  return { ok: true };
}


// ── Main ──────────────────────────────────────────────────────────────────────
async function main() {
  console.log(`\n🥦  FridgeMind — Recipe Embedding Script`);
  console.log(`   Model  : ${EMBEDDING_MODEL}`);
  console.log(`   API    : ${LLM_BASE_URL}`);
  console.log(`   Batch  : ${BATCH_SIZE}`);
  console.log(`   Force  : ${FORCE}`);
  console.log(`   Dry run: ${DRY_RUN}`);
  if (CLI_LIMIT > 0) console.log(`   Limit  : ${CLI_LIMIT}`);
  console.log();

  const client = new MongoClient(MONGODB_URI);
  await client.connect();
  const db = client.db(DB_NAME);
  const col = db.collection(COLLECTION);

  // Filter: skip recipes that already have a non-empty embedding unless --force
  const filter = FORCE ? {} : {
    $or: [
      { embedding: { $exists: false } },
      { embedding: null },
      { embedding: { $size: 0 } },
    ],
  };

  const total = await col.countDocuments(filter);
  const toProcess = CLI_LIMIT > 0 ? Math.min(total, CLI_LIMIT) : total;

  console.log(`📊  Recipes to embed: ${toProcess} (total matching filter: ${total})`);
  if (toProcess === 0) {
    console.log("✅  Nothing to do.");
    await client.close();
    return;
  }

  const cursor = col.find(filter, { limit: toProcess });
  const recipes = await cursor.toArray();

  let processed = 0;
  let failed = 0;
  let invalid = 0;
  let totalTokens = 0;
  let totalCost = 0;
  let costFromApi = false;
  let expectedDim = null; // locked after first successful batch

  for (let i = 0; i < recipes.length; i += BATCH_SIZE) {
    const batch = recipes.slice(i, i + BATCH_SIZE);
    const texts = batch.map(buildEmbeddingText);

    const batchNum = Math.floor(i / BATCH_SIZE) + 1;
    const totalBatches = Math.ceil(recipes.length / BATCH_SIZE);
    process.stdout.write(`⚙️   Batch ${batchNum}/${totalBatches} (${batch.length} recipes) ... `);

    try {
      const { embeddings, tokens, cost } = await batchEmbed(texts);
      totalTokens += tokens;
      if (cost !== null) { totalCost += cost; costFromApi = true; }

      // Lock expected dim from first batch
      if (expectedDim === null && embeddings[0]) expectedDim = embeddings[0].length;

      // Validate each embedding before writing
      const validOps = [];
      const invalidList = [];
      const now = new Date();
      for (let j = 0; j < batch.length; j++) {
        const check = validateEmbedding(embeddings[j], expectedDim);
        if (check.ok) {
          validOps.push({
            updateOne: {
              filter: { _id: batch[j]._id },
              update: {
                $set: {
                  embedding: embeddings[j],
                  embeddingMeta: {
                    model: EMBEDDING_MODEL,
                    dim: expectedDim,
                    embeddedAt: now,
                    textHash: textHash(texts[j]),
                  },
                },
              },
            },
          });
        } else {
          invalidList.push({ id: batch[j]._id, reason: check.reason });
        }
      }

      if (!DRY_RUN && validOps.length > 0) {
        await col.bulkWrite(validOps, { ordered: false });
      }

      processed += validOps.length;
      invalid += invalidList.length;
      const tokInfo = tokens > 0 ? `, ${tokens} tok` : "";
      const invalidInfo = invalidList.length > 0 ? `, ⚠️  ${invalidList.length} invalid` : "";
      console.log(`✅  done  (dims: ${expectedDim ?? "?"}${tokInfo}${invalidInfo})`);

      if (invalidList.length > 0) {
        for (const inv of invalidList) {
          console.log(`     ↳ ${inv.id}: ${inv.reason}`);
        }
      }
    } catch (err) {
      failed += batch.length;
      console.log(`❌  FAILED — ${err.message}`);
    }

    // Small delay to stay within rate limits
    if (i + BATCH_SIZE < recipes.length) await sleep(500);
  }

  // ── Summary ────────────────────────────────────────────────────────────────
  console.log(`\n🎉  Complete`);
  console.log(`   Embedded : ${processed} recipes`);
  if (invalid > 0) console.log(`   Invalid  : ${invalid} recipes (skipped, see logs above)`);
  if (failed > 0)  console.log(`   Failed   : ${failed} recipes (batch errors)`);

  if (totalTokens > 0) {
    console.log(`\n💰  Cost`);
    console.log(`   Total tokens : ${totalTokens.toLocaleString()}`);
    if (costFromApi) {
      console.log(`   Actual cost  : $${totalCost.toFixed(6)} USD  (from API)`);
    } else {
      console.log(`   Actual cost  : (not reported by API)`);
    }
  }

  if (DRY_RUN) console.log("\n   (dry-run: no changes written to DB)");

  await client.close();
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

main().catch((err) => {
  console.error("Fatal:", err);
  process.exit(1);
});

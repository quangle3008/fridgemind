/**
 * Embed users script: compute users.embedding per docs/user-embedding.md.
 *
 *   user_embedding = α × profile_vec + (1-α) × interaction_vec
 *   α = 1 / (1 + N/5), N = total positive interactions (uncapped)
 *   Cold-start (N=0)            → embedding = profile_vec
 *   Empty profile + N>0         → embedding = interaction_vec
 *   Empty profile + N=0         → skip (nothing to embed)
 *
 * Usage:
 *   node scripts/embed-users.mjs
 *   node scripts/embed-users.mjs --force          # re-embed all users
 *   node scripts/embed-users.mjs --limit 100
 *   node scripts/embed-users.mjs --dry-run
 *
 * Reads .env.local automatically. Same env vars as embed-recipes.mjs:
 *   MONGODB_URI, LLM_API_KEY, LLM_BASE_URL, EMBEDDING_MODEL, BATCH_SIZE
 */

import { MongoClient, ObjectId } from "mongodb";
import OpenAI from "openai";
import { readFileSync, existsSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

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
const EMBEDDING_MODEL = process.env.EMBEDDING_MODEL ?? "text-embedding-3-small";
const BATCH_SIZE = parseInt(process.env.BATCH_SIZE ?? "20", 10);
const DB_NAME = "fridgemind";

const DECAY_LAMBDA = 0.005;
const ALPHA_K = 5;
const INTERACTION_CAP = 50;

if (!MONGODB_URI) { console.error("❌  MONGODB_URI is required"); process.exit(1); }
if (!LLM_API_KEY) { console.error("❌  LLM_API_KEY is required"); process.exit(1); }

const openai = new OpenAI({ apiKey: LLM_API_KEY, baseURL: LLM_BASE_URL });

// ── Helpers ───────────────────────────────────────────────────────────────────
function timeDecay(createdAt) {
  const daysOld = (Date.now() - new Date(createdAt).getTime()) / 86400000;
  return Math.exp(-DECAY_LAMBDA * daysOld);
}

function buildProfileText(user) {
  const parts = [];
  if (user.region) parts.push(`Region: ${user.region}`);
  if (user.persona?.length) parts.push(`Persona: ${user.persona.join(", ")}`);
  const p = user.preferences ?? {};
  if (p.cuisines?.length) parts.push(`Cuisines: ${p.cuisines.join(", ")}`);
  if (p.diet?.length) parts.push(`Diet: ${p.diet.join(", ")}`);
  if (typeof p.spiceLevel === "number") parts.push(`Spice level: ${p.spiceLevel}`);
  if (p.dislikedIngredients?.length) parts.push(`Disliked: ${p.dislikedIngredients.join(", ")}`);
  if (p.preferredFlavors?.length) parts.push(`Preferred flavors: ${p.preferredFlavors.join(", ")}`);
  return parts.join(". ");
}

async function batchEmbed(texts) {
  console.log("[embed-users] REQUEST →", JSON.stringify({
    model: EMBEDDING_MODEL,
    input: texts,
    encoding_format: "float",
  }, null, 2));

  const res = await openai.embeddings.create({
    model: EMBEDDING_MODEL,
    input: texts,
    encoding_format: "float",
  });

  console.log("[embed-users] RESPONSE ←", JSON.stringify({
    model: res.model,
    usage: res.usage,
    embeddings: res.data.map((d) => ({ index: d.index, dims: d.embedding.length })),
  }, null, 2));

  return {
    embeddings: res.data.map((d) => d.embedding),
    tokens: res.usage?.total_tokens ?? 0,
    cost: res.usage?.cost ?? null,
  };
}

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

// ── Compute interaction_vec for one user ──────────────────────────────────────
// Returns { vec: number[]|null, N: number, capped: number }
async function computeInteractionVec(db, userId) {
  const N = await db.collection("interactions").countDocuments({ userId, score: { $gt: 0 } });
  if (N === 0) return { vec: null, N: 0, capped: 0 };

  const interactions = await db
    .collection("interactions")
    .find({ userId, score: { $gt: 0 } })
    .sort({ createdAt: -1 })
    .limit(INTERACTION_CAP)
    .toArray();

  const recipeIds = interactions.map((i) =>
    i.recipeId instanceof ObjectId ? i.recipeId : new ObjectId(i.recipeId)
  );
  const recipes = await db
    .collection("recipes")
    .find({ _id: { $in: recipeIds } }, { projection: { embedding: 1 } })
    .toArray();

  const embMap = new Map();
  for (const r of recipes) {
    if (Array.isArray(r.embedding) && r.embedding.length > 0) {
      embMap.set(r._id.toString(), r.embedding);
    }
  }

  let dim = 0;
  let totalWeight = 0;
  let sumVec = null;

  for (const it of interactions) {
    const emb = embMap.get(it.recipeId.toString());
    if (!emb) continue;
    if (dim === 0) { dim = emb.length; sumVec = new Array(dim).fill(0); }
    if (emb.length !== dim) continue;
    const w = it.score * timeDecay(it.createdAt);
    totalWeight += w;
    for (let i = 0; i < dim; i++) sumVec[i] += emb[i] * w;
  }

  if (!sumVec || totalWeight === 0) return { vec: null, N, capped: interactions.length };
  return { vec: sumVec.map((v) => v / totalWeight), N, capped: interactions.length };
}

// ── Main ──────────────────────────────────────────────────────────────────────
async function main() {
  console.log(`\n🥦  FridgeMind — User Embedding Script`);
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
  const users = db.collection("users");

  const filter = FORCE ? {} : {
    $or: [
      { embedding: { $exists: false } },
      { embedding: null },
      { embedding: { $size: 0 } },
    ],
  };

  const total = await users.countDocuments(filter);
  const toProcess = CLI_LIMIT > 0 ? Math.min(total, CLI_LIMIT) : total;
  console.log(`📊  Users to embed: ${toProcess} (matching filter: ${total})`);
  if (toProcess === 0) { await client.close(); return; }

  const cursor = users.find(filter, {
    projection: { region: 1, persona: 1, preferences: 1 },
    limit: toProcess,
  });
  const userDocs = await cursor.toArray();

  let processed = 0;
  let failed = 0;
  let skipped = 0;
  let totalTokens = 0;
  let totalCost = 0;
  let costFromApi = false;
  let expectedDim = null;

  for (let i = 0; i < userDocs.length; i += BATCH_SIZE) {
    const batch = userDocs.slice(i, i + BATCH_SIZE);
    const batchNum = Math.floor(i / BATCH_SIZE) + 1;
    const totalBatches = Math.ceil(userDocs.length / BATCH_SIZE);
    process.stdout.write(`⚙️   Batch ${batchNum}/${totalBatches} (${batch.length} users) ... `);

    try {
      // 1. Compute interaction_vec for each user in batch (sequential — cheap, in-DB only)
      const interactionResults = [];
      for (const u of batch) {
        interactionResults.push(await computeInteractionVec(db, u._id));
      }

      // 2. Collect users that have non-empty profile text → batch embed
      const profileTexts = batch.map(buildProfileText);
      const needsEmbedIdx = [];
      const needsEmbedTexts = [];
      for (let j = 0; j < batch.length; j++) {
        if (profileTexts[j].length > 0) {
          needsEmbedIdx.push(j);
          needsEmbedTexts.push(profileTexts[j]);
        }
      }

      let profileVecs = new Array(batch.length).fill(null);
      if (needsEmbedTexts.length > 0) {
        const { embeddings, tokens, cost } = await batchEmbed(needsEmbedTexts);
        totalTokens += tokens;
        if (cost !== null) { totalCost += cost; costFromApi = true; }
        if (expectedDim === null && embeddings[0]) expectedDim = embeddings[0].length;
        for (let k = 0; k < needsEmbedIdx.length; k++) {
          profileVecs[needsEmbedIdx[k]] = embeddings[k];
        }
      }

      // 3. Blend & write
      const ops = [];
      for (let j = 0; j < batch.length; j++) {
        const profileVec = profileVecs[j];
        const { vec: interactionVec, N } = interactionResults[j];

        let finalVec = null;
        if (profileVec && interactionVec) {
          const dim = profileVec.length;
          if (interactionVec.length !== dim) {
            console.warn(`\n     ⚠️  ${batch[j]._id}: dim mismatch → using profile only`);
            finalVec = profileVec;
          } else {
            const alpha = 1 / (1 + N / ALPHA_K);
            finalVec = new Array(dim);
            for (let d = 0; d < dim; d++) {
              finalVec[d] = alpha * profileVec[d] + (1 - alpha) * interactionVec[d];
            }
          }
        } else if (profileVec) {
          finalVec = profileVec;
        } else if (interactionVec) {
          finalVec = interactionVec;
        }

        if (!finalVec) { skipped++; continue; }
        ops.push({
          updateOne: {
            filter: { _id: batch[j]._id },
            update: { $set: { embedding: finalVec } },
          },
        });
      }

      if (!DRY_RUN && ops.length > 0) {
        await users.bulkWrite(ops, { ordered: false });
      }
      processed += ops.length;

      const tokInfo = totalTokens > 0 ? `, tok+=${totalTokens}` : "";
      console.log(`✅  done  (dims: ${expectedDim ?? "?"}, wrote: ${ops.length}${tokInfo})`);
    } catch (err) {
      failed += batch.length;
      console.log(`❌  FAILED — ${err.message}`);
    }

    if (i + BATCH_SIZE < userDocs.length) await sleep(500);
  }

  console.log(`\n🎉  Complete`);
  console.log(`   Embedded : ${processed} users`);
  if (skipped > 0) console.log(`   Skipped  : ${skipped} (no profile + no interactions)`);
  if (failed > 0)  console.log(`   Failed   : ${failed}`);
  if (totalTokens > 0) {
    console.log(`\n💰  Cost`);
    console.log(`   Total tokens : ${totalTokens.toLocaleString()}`);
    if (costFromApi) {
      console.log(`   Actual cost  : $${totalCost.toFixed(6)} USD  (from API)`);
    } else {
      console.log(`   Actual cost  : (not reported by API)`);
    }
  }
  if (DRY_RUN) console.log(`\n   (dry-run: no changes written to DB)`);

  await client.close();
}

main().catch((err) => { console.error("Fatal:", err); process.exit(1); });

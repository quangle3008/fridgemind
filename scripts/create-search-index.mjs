/**
 * Create Atlas Search index `recipe_text_index` on the `recipes` collection.
 *
 * Phase 1 of hybrid search: full-text Lucene index over title / cuisine / tags /
 * flavorProfile / ingredients.name. The vector index `recipe_vector_index` is
 * separate and untouched.
 *
 * Usage:
 *   node scripts/create-search-index.mjs                 # create (idempotent)
 *   node scripts/create-search-index.mjs --update        # update definition in place
 *   node scripts/create-search-index.mjs --drop          # drop then recreate
 *   node scripts/create-search-index.mjs --list          # list existing search indexes
 *
 * Reads MONGODB_URI from .env.local.
 *
 * Requires Atlas (NOT local MongoDB). The cluster's MongoDB driver call
 * `createSearchIndex` is supported on Atlas only.
 */

import { MongoClient } from "mongodb";
import { readFileSync, existsSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..");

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

const args = process.argv.slice(2);
const DROP = args.includes("--drop");
const UPDATE = args.includes("--update");
const LIST_ONLY = args.includes("--list");

const MONGODB_URI = process.env.MONGODB_URI;
if (!MONGODB_URI) {
  console.error("❌  MONGODB_URI is required");
  process.exit(1);
}

const DB_NAME = "fridgemind";
const COLLECTION = "recipes";
const INDEX_NAME = "recipe_text_index";

const indexDefPath = resolve(ROOT, "atlas-search-indexes", "recipe_text_index.json");
const indexConfig = JSON.parse(readFileSync(indexDefPath, "utf-8"));
const indexDefinition = indexConfig.definition;

const client = new MongoClient(MONGODB_URI);

async function main() {
  await client.connect();
  console.log(`✅  Connected to MongoDB`);
  const col = client.db(DB_NAME).collection(COLLECTION);

  const existing = await col.listSearchIndexes().toArray();
  console.log(`ℹ️  Existing search indexes (${existing.length}):`);
  for (const idx of existing) {
    console.log(`   • ${idx.name} — status: ${idx.status}`);
  }

  if (LIST_ONLY) return;

  const found = existing.find((i) => i.name === INDEX_NAME);

  if (found && UPDATE) {
    console.log(`🔄  Updating existing index "${INDEX_NAME}" in place…`);
    await col.updateSearchIndex(INDEX_NAME, indexDefinition);
    console.log(`✅  Update submitted. Rebuild is async — check status:`);
    console.log(`    node scripts/create-search-index.mjs --list`);
    return;
  }

  if (found && DROP) {
    console.log(`🗑  Dropping existing index "${INDEX_NAME}"…`);
    await col.dropSearchIndex(INDEX_NAME);
    console.log(`✅  Dropped`);
  } else if (found) {
    console.log(`ℹ️  Index "${INDEX_NAME}" already exists (status: ${found.status}). Use --update or --drop.`);
    return;
  }

  console.log(`📝  Creating search index "${INDEX_NAME}"…`);
  await col.createSearchIndex({
    name: INDEX_NAME,
    definition: indexDefinition,
  });
  console.log(`✅  Index created. Build is async — check status in Atlas UI or run:`);
  console.log(`    node scripts/create-search-index.mjs --list`);
  console.log(`    Wait for status: READY before querying.`);
}

main()
  .catch((err) => {
    console.error("❌  Error:", err);
    process.exit(1);
  })
  .finally(() => client.close());

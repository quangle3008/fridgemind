import { ObjectId, Db } from 'mongodb';
import { generateEmbedding } from './embedding';
import { getCFBoost } from './cf';
import {
  Recipe,
  RecipeIngredient,
  RecommendResult,
  RecommendScores,
  RecommendExplanation,
  SearchHighlight,
  ScoringPreset,
  ScoringWeights,
  SCORING_PRESETS,
  INTERACTION_SCORES,
  User,
} from '@/types/index';

// ── Ingredient matching ───────────────────────────────────────────────────────

function matchIngredients(
  input: string[],
  recipeIngredients: RecipeIngredient[]
): { score: number; matched: string[]; missing: string[] } {
  const normalizedInput = input.map((i) => i.toLowerCase().trim());
  const recipeNames = recipeIngredients.map((i) => i.name.toLowerCase().trim());

  const matched: string[] = [];
  const missing: string[] = [];

  for (const name of recipeNames) {
    const hit = normalizedInput.some(
      (inp) => name.includes(inp) || inp.includes(name)
    );
    if (hit) matched.push(name);
    else missing.push(name);
  }

  const score = recipeNames.length > 0 ? matched.length / recipeNames.length : 0;
  return { score, matched, missing };
}

// ── Metadata match (cuisine / tags / flavor / disliked) ──────────────────────

function computeMetadataMatch(recipe: Recipe, user: User | null): number {
  if (!user) return 0;

  const lower = (s: string) => s.toLowerCase().trim();
  const cuisines = (user.preferences?.cuisines ?? []).map(lower);
  const disliked = (user.preferences?.dislikedIngredients ?? []).map(lower);
  const persona = (user.persona ?? []).map(lower);
  const preferredFlavors = (user.preferences?.preferredFlavors ?? []).map(lower);
  const recipeCuisines = (recipe.cuisine ?? []).map(lower);
  const recipeTags = (recipe.tags ?? []).map(lower);
  const recipeFlavors = (recipe.flavorProfile ?? []).map(lower);

  let score = 0;

  if (recipeCuisines.some((c) => cuisines.includes(c))) score += 0.5;

  const tagHits = recipeTags.filter(
    (t) => persona.includes(t) || cuisines.includes(t)
  ).length;
  score += Math.min(tagHits * 0.1, 0.3);

  const flavorHits = recipeFlavors.filter((f) => preferredFlavors.includes(f)).length;
  score += Math.min(flavorHits * 0.1, 0.2);

  const hasDisliked = (recipe.ingredients ?? []).some((i) =>
    disliked.includes(lower(i.name))
  );
  if (hasDisliked) score -= 0.5;

  return Math.max(0, Math.min(1, score));
}

// ── Explainability ────────────────────────────────────────────────────────────

function buildExplanation(
  scores: RecommendScores,
  matched: string[],
  missing: string[],
  cfBoost: number,
  highlights?: SearchHighlight[],
): RecommendExplanation {
  const total = matched.length + missing.length;
  const matchRatio = `${matched.length}/${total} ingredients matched`;

  let cfSignal: string | null = null;
  if (cfBoost > 0.7) cfSignal = 'Very popular among users with similar taste';
  else if (cfBoost > 0.3) cfSignal = 'Liked by users with similar taste';
  else if (cfBoost > 0) cfSignal = 'Occasionally liked by similar users';

  let popularityNote = '';
  if (scores.popularity >= 0.8) popularityNote = 'Highly popular recipe';
  else if (scores.popularity >= 0.5) popularityNote = 'Moderately popular recipe';
  else popularityNote = 'Niche recipe';

  return { matchedIngredients: matched, missingIngredients: missing, matchRatio, cfSignal, popularityNote, highlights };
}

// ── RRF (Reciprocal Rank Fusion) ──────────────────────────────────────────────
// Merge two ranked lists into one combined ranking.
// score(doc) = Σ 1/(k + rank_in_list_i). Atlas 8.1+ has native $rankFusion; we
// use the manual form for compatibility.

type RankedDoc = Recipe & { vectorScore?: number; textScore?: number; highlights?: SearchHighlight[] };

function rrfFuse(
  vectorHits: RankedDoc[],
  textHits: RankedDoc[],
  k = 60,
): RankedDoc[] {
  const acc = new Map<string, { doc: RankedDoc; rrf: number }>();

  vectorHits.forEach((doc, i) => {
    const id = doc._id.toString();
    acc.set(id, { doc, rrf: 1 / (k + i + 1) });
  });
  textHits.forEach((doc, i) => {
    const id = doc._id.toString();
    const prev = acc.get(id);
    const add = 1 / (k + i + 1);
    if (prev) {
      if (doc.textScore !== undefined) prev.doc.textScore = doc.textScore;
      if (doc.highlights !== undefined) prev.doc.highlights = doc.highlights;
      prev.rrf += add;
    } else {
      acc.set(id, { doc, rrf: add });
    }
  });

  return [...acc.values()].sort((a, b) => b.rrf - a.rrf).map((x) => x.doc);
}

// ── Main recommend function ───────────────────────────────────────────────────

export interface RecommendOptions {
  ingredients: string[];
  query?: string;
  userId?: string;
  limit?: number;
  preset?: ScoringPreset;
  facetFilters?: { cuisine?: string[] };
}

const VECTOR_CANDIDATES = 30;
const TEXT_CANDIDATES = 30;
const FUSED_CANDIDATES = 30;

export async function recommend(
  db: Db,
  options: RecommendOptions
): Promise<RecommendResult[]> {
  const { ingredients, query, userId, limit = 10, preset = 'balanced', facetFilters } = options;
  const baseWeights = SCORING_PRESETS[preset].weights;
  const q = (query ?? '').trim();
  const hasIngredients = ingredients.length > 0;
  const hasQuery = q.length > 0;

  if (!hasIngredients && !hasQuery) return [];

  // ── Step 1: parallel retrieval (vector + full-text) ─────────────────────────

  const vectorPromise = hasIngredients
    ? (async () => {
        const queryText = ingredients.join(', ');
        const queryVector = await generateEmbedding(queryText);
        return db
          .collection<Recipe>('recipes')
          .aggregate<RankedDoc>([
            {
              $vectorSearch: {
                index: 'recipe_vector_index',
                path: 'embedding',
                queryVector,
                numCandidates: 150,
                limit: VECTOR_CANDIDATES,
              },
            },
            { $addFields: { vectorScore: { $meta: 'vectorSearchScore' } } },
            { $project: { embedding: 0 } },
          ])
          .toArray();
      })()
    : Promise.resolve<RankedDoc[]>([]);

  const textPromise = hasQuery
    ? db
        .collection<Recipe>('recipes')
        .aggregate<RankedDoc>([
          {
            $search: {
              index: 'recipe_text_index',
              highlight: { path: ['title', 'tags', 'flavorProfile'] },
              compound: {
                should: [
                  { text: { query: q, path: 'title', score: { boost: { value: 3 } }, fuzzy: { maxEdits: 1 } } },
                  { text: { query: q, path: 'cuisine', score: { boost: { value: 2 } } } },
                  { text: { query: q, path: 'tags', score: { boost: { value: 2 } } } },
                  { text: { query: q, path: 'flavorProfile', score: { boost: { value: 1.5 } } } },
                  { text: { query: q, path: 'ingredients.name', score: { boost: { value: 1 } } } },
                ],
                minimumShouldMatch: 1,
              },
            },
          },
          { $limit: TEXT_CANDIDATES },
          { $addFields: { textScore: { $meta: 'searchScore' }, highlights: { $meta: 'searchHighlights' } } },
          { $project: { embedding: 0 } },
        ])
        .toArray()
        .catch((err) => {
          // Fail-soft: index not yet built, or Atlas Search unavailable.
          // Falls back to vector-only behavior so the request still succeeds.
          console.warn('[recommend] $search failed, falling back to vector only:', err?.message ?? err);
          return [] as RankedDoc[];
        })
    : Promise.resolve<RankedDoc[]>([]);

  const [vectorHits, textHits] = await Promise.all([vectorPromise, textPromise]);

  // ── Step 2: fuse (RRF) ─────────────────────────────────────────────────────
  // - Both branches populated → RRF merge.
  // - Only one → take it as-is.

  let candidates: RankedDoc[];
  if (vectorHits.length > 0 && textHits.length > 0) {
    candidates = rrfFuse(vectorHits, textHits).slice(0, FUSED_CANDIDATES);
  } else if (vectorHits.length > 0) {
    candidates = vectorHits;
  } else {
    candidates = textHits;
  }

  // Apply facet filter in-memory after fuse
  if (facetFilters?.cuisine?.length) {
    const allowed = new Set(facetFilters.cuisine);
    candidates = candidates.filter((c) => (c.cuisine ?? []).some((cu) => allowed.has(cu)));
  }

  if (candidates.length === 0) return [];

  const candidateIds = candidates.map((r) => r._id as ObjectId);

  // ── Step 3: CF boost + user (unchanged) ────────────────────────────────────

  let cfBoostMap = new Map<string, number>();
  let user: User | null = null;
  if (userId && ObjectId.isValid(userId)) {
    try {
      const uid = new ObjectId(userId);
      [cfBoostMap, user] = await Promise.all([
        getCFBoost(db, uid, candidateIds).catch(() => new Map<string, number>()),
        db.collection<User>('users').findOne({ _id: uid }),
      ]);
    } catch {
      // continue without CF / metadata
    }
  }

  // ── Step 4: normalize textScore across candidates (min-max → [0,1]) ────────

  const textScoresRaw = candidates
    .map((c) => c.textScore ?? 0)
    .filter((s) => s > 0);
  const textMax = textScoresRaw.length ? Math.max(...textScoresRaw) : 0;
  const textMin = textScoresRaw.length ? Math.min(...textScoresRaw) : 0;
  const textRange = textMax - textMin;
  const normalizeText = (raw: number | undefined): number => {
    if (!raw || textMax === 0) return 0;
    if (textRange === 0) return 1;
    return (raw - textMin) / textRange;
  };

  // ── Step 5: re-normalize weights when degenerate (no query → drop text) ────

  const weights: ScoringWeights = hasQuery
    ? baseWeights
    : renormalizeWithoutText(baseWeights);

  // ── Step 6: score each candidate ───────────────────────────────────────────

  const scored: RecommendResult[] = candidates.map((raw) => {
    const recipe = raw as Recipe & { vectorScore?: number; textScore?: number };
    const vectorScore = recipe.vectorScore ?? 0;
    const textScore = hasQuery ? normalizeText(recipe.textScore) : 0;

    const { score: ingredientMatch, matched, missing } = hasIngredients
      ? matchIngredients(ingredients, recipe.ingredients ?? [])
      : { score: 0, matched: [] as string[], missing: [] as string[] };

    const cfBoost = cfBoostMap.get(recipe._id.toString()) ?? 0;
    const popularityScore = (recipe.popularity ?? 0) / 100;
    const metadataScore = computeMetadataMatch(recipe, user);

    const finalScore =
      weights.vector * vectorScore +
      weights.text * textScore +
      weights.ingredientMatch * ingredientMatch +
      weights.collaborative * cfBoost +
      weights.popularity * popularityScore +
      weights.metadata * metadataScore;

    const scores: RecommendScores = {
      vector: vectorScore,
      text: textScore,
      ingredientMatch,
      collaborative: cfBoost,
      popularity: popularityScore,
      metadata: metadataScore,
    };

    const explanation = buildExplanation(scores, matched, missing, cfBoost, raw.highlights);

    const { vectorScore: _vs, textScore: _ts, ...recipeData } = recipe;
    void _vs;
    void _ts;

    return { recipe: recipeData, finalScore, scores, explanation };
  });

  scored.sort((a, b) => b.finalScore - a.finalScore);
  return scored.slice(0, limit);
}

function renormalizeWithoutText(w: ScoringWeights): ScoringWeights {
  const sum = w.vector + w.ingredientMatch + w.collaborative + w.popularity + w.metadata;
  if (sum === 0) return w;
  return {
    vector: w.vector / sum,
    text: 0,
    ingredientMatch: w.ingredientMatch / sum,
    collaborative: w.collaborative / sum,
    popularity: w.popularity / sum,
    metadata: w.metadata / sum,
  };
}

export { INTERACTION_SCORES };

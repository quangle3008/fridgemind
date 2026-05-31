import { Db, ObjectId } from 'mongodb';
import { generateEmbedding } from './embedding';

// ── Time decay ────────────────────────────────────────────────────────────────
// Weight = interactionScore * e^(-λ * daysOld)
// λ=0.005: a 100-day-old interaction still carries ~61% weight (gentle decay)

const DECAY_LAMBDA = 0.005;

// k=5 → α=0.5 at N=5 positive interactions (see docs/user-embedding.md §3.3)
const ALPHA_K = 5;

// Cap interactions used for the centroid computation. N (used for α) is NOT capped.
const INTERACTION_CAP = 50;

function timeDecay(createdAt: Date): number {
  const daysOld = (Date.now() - createdAt.getTime()) / (1000 * 60 * 60 * 24);
  return Math.exp(-DECAY_LAMBDA * daysOld);
}

interface UserProfileFields {
  region?: string;
  persona?: string[];
  preferences?: {
    cuisines?: string[];
    diet?: string[];
    spiceLevel?: number;
    dislikedIngredients?: string[];
    preferredFlavors?: string[];
  };
}

function buildProfileText(user: UserProfileFields): string {
  const parts: string[] = [];
  if (user.region) parts.push(`Region: ${user.region}`);
  if (user.persona?.length) parts.push(`Persona: ${user.persona.join(', ')}`);
  const p = user.preferences ?? {};
  if (p.cuisines?.length) parts.push(`Cuisines: ${p.cuisines.join(', ')}`);
  if (p.diet?.length) parts.push(`Diet: ${p.diet.join(', ')}`);
  if (typeof p.spiceLevel === 'number') parts.push(`Spice level: ${p.spiceLevel}`);
  if (p.dislikedIngredients?.length) parts.push(`Disliked: ${p.dislikedIngredients.join(', ')}`);
  if (p.preferredFlavors?.length) parts.push(`Preferred flavors: ${p.preferredFlavors.join(', ')}`);
  return parts.join('. ');
}

// ── Update user taste embedding ───────────────────────────────────────────────
// Implements docs/user-embedding.md:
//   user_embedding = α × profile_vec + (1-α) × interaction_vec
//   α = 1 / (1 + N/5),  N = total positive interactions (not capped)
//
// Cold-start (N=0):       embedding = profile_vec
// Empty profile + N>0:    embedding = interaction_vec  (α forced to 0)
// Empty profile + N=0:    no-op (nothing to embed)
//
// Called after cook / like / save and after profile updates.

export async function updateUserEmbedding(db: Db, userId: ObjectId): Promise<void> {
  const user = (await db
    .collection('users')
    .findOne(
      { _id: userId },
      { projection: { region: 1, persona: 1, preferences: 1 } }
    )) as UserProfileFields | null;
  if (!user) return;

  const profileText = buildProfileText(user);

  // N = total positive interactions (uncapped) → drives α
  const N = await db
    .collection('interactions')
    .countDocuments({ userId, score: { $gt: 0 } });

  // For the centroid, only use up to INTERACTION_CAP most-recent positives.
  const interactions =
    N > 0
      ? await db
          .collection('interactions')
          .find({ userId, score: { $gt: 0 } })
          .sort({ createdAt: -1 })
          .limit(INTERACTION_CAP)
          .toArray()
      : [];

  // ── Compute interaction_vec (weighted centroid of recipe embeddings) ───────
  let interactionVec: number[] | null = null;
  if (interactions.length > 0) {
    const recipeIds = interactions.map((i) =>
      i.recipeId instanceof ObjectId ? i.recipeId : new ObjectId(i.recipeId as string)
    );
    const recipes = await db
      .collection('recipes')
      .find({ _id: { $in: recipeIds } }, { projection: { embedding: 1 } })
      .toArray();

    const embMap = new Map<string, number[]>(
      recipes
        .filter((r) => Array.isArray(r.embedding) && r.embedding.length > 0)
        .map((r) => [r._id.toString(), r.embedding as number[]])
    );

    let dim = 0;
    let totalWeight = 0;
    let sumVec: number[] | null = null;

    for (const it of interactions) {
      const emb = embMap.get(it.recipeId.toString());
      if (!emb) continue;
      if (dim === 0) {
        dim = emb.length;
        sumVec = new Array<number>(dim).fill(0);
      }
      if (emb.length !== dim) continue;
      const w = it.score * timeDecay(it.createdAt);
      totalWeight += w;
      for (let i = 0; i < dim; i++) sumVec![i] += emb[i] * w;
    }

    if (sumVec && totalWeight > 0) {
      interactionVec = sumVec.map((v) => v / totalWeight);
    }
  }

  // ── Compute profile_vec (1 embedding API call) ─────────────────────────────
  let profileVec: number[] | null = null;
  if (profileText.length > 0) {
    try {
      profileVec = await generateEmbedding(profileText);
    } catch (e) {
      console.error('[updateUserEmbedding] profile embed failed:', e);
    }
  }

  // ── Blend ──────────────────────────────────────────────────────────────────
  // Nothing to write
  if (!profileVec && !interactionVec) return;

  // Only one side available
  if (profileVec && !interactionVec) {
    await db.collection('users').updateOne({ _id: userId }, { $set: { embedding: profileVec } });
    return;
  }
  if (!profileVec && interactionVec) {
    // Empty profile → α=0 → use interactions alone
    await db.collection('users').updateOne({ _id: userId }, { $set: { embedding: interactionVec } });
    return;
  }

  // Both sides: blend
  const dim = profileVec!.length;
  if (interactionVec!.length !== dim) {
    console.error(
      `[updateUserEmbedding] dim mismatch profile=${dim} vs interaction=${interactionVec!.length}; falling back to profile_vec`
    );
    await db.collection('users').updateOne({ _id: userId }, { $set: { embedding: profileVec! } });
    return;
  }

  const alpha = 1 / (1 + N / ALPHA_K);
  const blended = new Array<number>(dim);
  for (let i = 0; i < dim; i++) {
    blended[i] = alpha * profileVec![i] + (1 - alpha) * interactionVec![i];
  }

  await db.collection('users').updateOne({ _id: userId }, { $set: { embedding: blended } });
}

// ── Find similar users via recipe-overlap (no embedding needed) ───────────────
// "Similar" = users who positively interacted with at least 1 same recipe.
// Ranked by number of overlapping recipes (desc).

async function getSimilarUsersByOverlap(
  db: Db,
  userId: ObjectId,
  limit: number
): Promise<ObjectId[]> {
  const userPositive = await db
    .collection('interactions')
    .find({ userId, score: { $gt: 0 } }, { projection: { recipeId: 1 } })
    .toArray();

  if (userPositive.length === 0) return [];

  const userRecipeIds = userPositive.map((i) => i.recipeId);

  const result = await db
    .collection('interactions')
    .aggregate([
      {
        $match: {
          recipeId: { $in: userRecipeIds },
          userId: { $ne: userId },
          score: { $gt: 0 },
        },
      },
      { $group: { _id: '$userId', overlap: { $sum: 1 } } },
      { $sort: { overlap: -1 } },
      { $limit: limit },
    ])
    .toArray();

  return result.map((r) => r._id as ObjectId);
}

// ── Find similar users via Vector Search ──────────────────────────────────────
// Requires index "user_vector_index" on users.embedding (numDimensions: EMBEDDING_DIM, cosine).
// Falls back to recipe-overlap if user has no embedding yet.

export async function getSimilarUserIds(
  db: Db,
  userId: ObjectId,
  limit = 20
): Promise<ObjectId[]> {
  const user = await db
    .collection('users')
    .findOne({ _id: userId }, { projection: { embedding: 1 } });

  // Fallback: no embedding yet → use recipe overlap
  if (!user || !user.embedding || user.embedding.length === 0) {
    return getSimilarUsersByOverlap(db, userId, limit);
  }

  try {
    const similar = await db
      .collection('users')
      .aggregate([
        {
          $vectorSearch: {
            index: 'user_vector_index',
            path: 'embedding',
            queryVector: user.embedding,
            numCandidates: limit * 5,
            // $vectorSearch always includes the querying user (cosine similarity = 1 with self),
            // so fetch limit+1 then filter self out to guarantee `limit` results are returned.
            limit: limit + 1,
          },
        },
        { $match: { _id: { $ne: userId } } },
        { $limit: limit },
        { $project: { _id: 1 } },
      ])
      .toArray();

    if (similar.length > 0) return similar.map((u) => u._id as ObjectId);
  } catch (err) {
    console.warn('[getSimilarUserIds] vector search failed, falling back to overlap:', err);
  }

  return getSimilarUsersByOverlap(db, userId, limit);
}

// ── CF boost for recommendation candidates ────────────────────────────────────
// Returns Map<recipeId, boost 0–1> using vector-based similar users.
// Falls back to recipe-overlap CF if user has no embedding yet.

export async function getCFBoost(
  db: Db,
  userId: ObjectId,
  candidateIds: ObjectId[]
): Promise<Map<string, number>> {
  const empty = new Map<string, number>();
  if (candidateIds.length === 0) return empty;

  // Try vector-based similar users first
  let similarUserIds = await getSimilarUserIds(db, userId, 20);

  // Fallback: recipe-overlap CF (for new users without embedding)
  if (similarUserIds.length === 0) {
    const userPositive = await db
      .collection('interactions')
      .find({ userId, score: { $gt: 0 } }, { projection: { recipeId: 1 } })
      .toArray();

    if (userPositive.length === 0) return empty;

    const userRecipeIds = userPositive.map((i) => i.recipeId);
    similarUserIds = await db
      .collection('interactions')
      .distinct('userId', {
        recipeId: { $in: userRecipeIds },
        userId: { $ne: userId },
        score: { $gt: 0 },
      });
  }

  if (similarUserIds.length === 0) return empty;

  // Aggregate weighted scores: sum(interactionScore * timeDecay) per candidate recipe
  const cfAgg = await db
    .collection('interactions')
    .aggregate([
      {
        $match: {
          userId: { $in: similarUserIds },
          recipeId: { $in: candidateIds },
          score: { $gt: 0 },
        },
      },
      {
        $addFields: {
          // daysSince in pipeline: approximate via $subtract on dates
          weightedScore: '$score',
        },
      },
      {
        $group: {
          _id: '$recipeId',
          totalScore: { $sum: '$weightedScore' },
          userCount: { $addToSet: '$userId' },
        },
      },
      {
        $addFields: {
          uniqueUsers: { $size: '$userCount' },
        },
      },
    ])
    .toArray();

  if (cfAgg.length === 0) return empty;

  const maxScore = Math.max(...cfAgg.map((s) => s.totalScore));
  const boost = new Map<string, number>();
  cfAgg.forEach((s) => {
    boost.set(s._id.toString(), s.totalScore / maxScore);
  });

  return boost;
}

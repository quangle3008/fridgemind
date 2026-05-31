// Trending algorithm — see docs/trending-algorithm.md

import { Db, ObjectId } from 'mongodb';

// ── Tuning constants ──────────────────────────────────────────────────────────

/** Decay rate per hour. λ=0.05 → half-life ≈ 14h */
export const TRENDING_LAMBDA = 0.05;

/** Top-K candidates pulled from interactions before re-ranking */
export const TRENDING_CANDIDATE_LIMIT = 100;

/** Personalization weight: α × trending + (1-α) × cosine. Higher = more global trending. */
export const PERSONALIZATION_ALPHA = 0.65;

/** Max boost magnitude (will be scaled by mean trending score).
 *  At 2.0, a perfect-fit recipe gets +200% of mean trending added,
 *  enough to visibly reorder mid-tier items without fully overriding top trends. */
const MAX_BOOST = 2.0;

// ── Meal slots ────────────────────────────────────────────────────────────────

export type MealSlot = 'breakfast' | 'lunch' | 'snack' | 'dinner' | 'late_night';

export function getMealSlot(date: Date = new Date(), tzOffsetHours = 7): MealSlot {
  // Override hour via env for testing (e.g. TRENDING_HOUR_OVERRIDE=19 → dinner)
  const override = process.env.TRENDING_HOUR_OVERRIDE;
  let hour: number;
  if (override !== undefined && override !== '') {
    hour = Math.min(23, Math.max(0, parseInt(override, 10) || 0));
  } else {
    // Server may run in UTC; force Vietnam time
    hour = (date.getUTCHours() + tzOffsetHours + 24) % 24;
  }
  if (hour >= 5 && hour < 10) return 'breakfast';
  if (hour >= 10 && hour < 14) return 'lunch';
  if (hour >= 14 && hour < 17) return 'snack';
  if (hour >= 17 && hour < 21) return 'dinner';
  return 'late_night';
}

// ── 2-stage recipe classifier (totalTime + keyword) ───────────────────────────

export type SizeTag = 'quick' | 'regular' | 'elaborate';
export type MealTag = 'breakfast' | 'light' | 'snack' | 'drink' | 'heavy_main' | 'comfort';

const KEYWORDS: Record<MealTag, string[]> = {
  breakfast: ['bữa sáng', 'ăn sáng', 'cháo', 'ngũ cốc', 'sinh tố', 'bánh mì', 'trứng', 'oatmeal', 'pancake', 'crepe'],
  light: ['salad', 'súp', 'rau củ', 'rau xanh', 'lành mạnh', 'thuần chay', 'low-fat', 'detox'],
  snack: ['ăn nhẹ', 'khai vị', 'bánh quy', 'tráng miệng', 'kem', 'chè', 'snack', 'kẹo', 'mứt'],
  drink: ['đồ uống', 'trà', 'cocktail', 'sinh tố', 'nước ép', 'cà phê', 'punch', 'smoothie'],
  heavy_main: ['thịt bò', 'thịt lợn', 'thịt heo', 'gà', 'hải sản', 'cơm', 'mì', 'hầm', 'nướng', 'xào', 'sườn', 'cá'],
  comfort: ['súp gà', 'cháo', 'lẩu', 'phở', 'bún', 'canh', 'stew', 'hầm'],
};

interface ClassifyInput {
  cuisine?: string[] | null;
  tags?: string[] | null;
  title?: string | null;
  totalTime?: number | null;
}

export interface RecipeClassification {
  size: SizeTag;
  mealTags: MealTag[];
}

export function classifyRecipe(recipe: ClassifyInput): RecipeClassification {
  // Stage 1: size from totalTime
  let size: SizeTag = 'regular';
  const t = recipe.totalTime;
  if (typeof t === 'number') {
    if (t < 20) size = 'quick';
    else if (t > 60) size = 'elaborate';
  }

  // Stage 2: meal tags from keyword scan
  const haystack = [
    ...(recipe.cuisine ?? []),
    ...(recipe.tags ?? []),
    recipe.title ?? '',
  ]
    .join(' ')
    .toLowerCase();

  const mealTags: MealTag[] = [];
  for (const [tag, kws] of Object.entries(KEYWORDS) as [MealTag, string[]][]) {
    if (kws.some((kw) => haystack.includes(kw))) mealTags.push(tag);
  }

  return { size, mealTags };
}

// ── Time-of-day boost matrix ──────────────────────────────────────────────────
// Values in [-1, 1]; will be multiplied by MAX_BOOST × mean_trending_score.

const BOOST_MATRIX: Record<MealSlot, Record<MealTag, number>> = {
  breakfast: { breakfast: 1.0, light: 0.6, snack: 0.2, drink: 0.4, heavy_main: -0.4, comfort: 0.4 },
  lunch:     { breakfast: 0.0, light: 0.2, snack: 0.0, drink: 0.0, heavy_main: 0.8, comfort: 0.2 },
  snack:     { breakfast: 0.0, light: 0.2, snack: 1.0, drink: 0.6, heavy_main: -0.2, comfort: 0.0 },
  dinner:    { breakfast: -0.2, light: 0.0, snack: 0.0, drink: 0.0, heavy_main: 1.0, comfort: 0.6 },
  late_night:{ breakfast: 0.0, light: 0.6, snack: 0.4, drink: 0.2, heavy_main: -0.6, comfort: 0.6 },
};

const SIZE_FIT: Record<MealSlot, Record<SizeTag, number>> = {
  breakfast: { quick: 0.4, regular: 0.0, elaborate: -0.3 },
  lunch:     { quick: 0.2, regular: 0.2, elaborate: 0.0 },
  snack:     { quick: 0.4, regular: 0.0, elaborate: -0.3 },
  dinner:    { quick: 0.0, regular: 0.2, elaborate: 0.3 },
  late_night:{ quick: 0.4, regular: -0.1, elaborate: -0.4 },
};

/** Returns raw boost in [-1, 1]. Caller scales by mean trending score. */
export function timeOfDayBoost(cls: RecipeClassification, slot: MealSlot): number {
  const matrix = BOOST_MATRIX[slot];
  let mealBoost = 0;
  if (cls.mealTags.length > 0) {
    // Average across matched tags so a recipe matching many tags doesn't get unfairly boosted
    mealBoost = cls.mealTags.reduce((s, t) => s + matrix[t], 0) / cls.mealTags.length;
  }
  const sizeBoost = SIZE_FIT[slot][cls.size];
  // Combine (60% from meal keywords, 40% from totalTime fit). Clamp to [-1, 1].
  const combined = 0.6 * mealBoost + 0.4 * sizeBoost;
  return Math.max(-1, Math.min(1, combined)) * MAX_BOOST;
}

// ── Vietnamese-friendly slot label ────────────────────────────────────────────

export function slotLabel(slot: MealSlot): string {
  return {
    breakfast: 'bữa sáng',
    lunch: 'bữa trưa',
    snack: 'bữa xế',
    dinner: 'bữa tối',
    late_night: 'buổi tối muộn',
  }[slot];
}

// ── Witty feed titles per slot (shown on /api/trending feed header) ───────────

export const TRENDING_TITLE_BY_SLOT: Record<MealSlot, string> = {
  breakfast: 'Bếp sáng đang nóng',
  lunch: 'Trưa nay nhà ai cũng nấu',
  snack: 'Đến giờ buồn mồm rồi',
  dinner: 'Tối nay nhà ai cũng vào bếp',
  late_night: 'Khuya rồi, lót dạ chút',
};

// ── Cosine similarity ─────────────────────────────────────────────────────────

export function cosineSim(a: number[], b: number[]): number {
  if (a.length !== b.length || a.length === 0) return 0;
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  if (na === 0 || nb === 0) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

// ── Aggregation pipeline ──────────────────────────────────────────────────────

interface TrendingCandidate {
  _id: ObjectId; // recipeId
  trendingScore: number;
  interactionCount: number;
  cookCount: number;
  recipe: {
    _id: ObjectId;
    title?: string;
    cuisine?: string[];
    tags?: string[];
    totalTime?: number | null;
    embedding?: number[];
    [k: string]: unknown;
  };
}

export async function aggregateTrendingCandidates(
  db: Db,
  limit: number = TRENDING_CANDIDATE_LIMIT,
  includeEmbedding = false,
): Promise<TrendingCandidate[]> {
  const lookupPipeline: Record<string, unknown>[] = [];
  if (!includeEmbedding) {
    lookupPipeline.push({ $project: { embedding: 0 } });
  }

  const candidates = await db
    .collection('interactions')
    .aggregate<TrendingCandidate>([
      {
        $addFields: {
          hoursAgo: { $divide: [{ $subtract: ['$$NOW', '$createdAt'] }, 1000 * 60 * 60] },
        },
      },
      {
        $addFields: {
          weight: { $exp: { $multiply: [-TRENDING_LAMBDA, '$hoursAgo'] } },
        },
      },
      {
        $group: {
          _id: '$recipeId',
          trendingScore: { $sum: { $multiply: ['$score', '$weight'] } },
          interactionCount: { $sum: 1 },
          cookCount: { $sum: { $cond: [{ $eq: ['$action', 'cook'] }, 1, 0] } },
        },
      },
      { $match: { trendingScore: { $gt: 0 } } },
      { $sort: { trendingScore: -1 } },
      { $limit: limit },
      {
        $lookup: {
          from: 'recipes',
          localField: '_id',
          foreignField: '_id',
          as: 'recipe',
          pipeline: lookupPipeline,
        },
      },
      { $unwind: '$recipe' },
    ])
    .toArray();

  return candidates;
}

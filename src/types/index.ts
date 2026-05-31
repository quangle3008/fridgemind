import { ObjectId } from 'mongodb';

// ── Recipe ────────────────────────────────────────────────────────────────────

export interface RecipeIngredient {
  quantity: string | null;
  name: string;
}

export interface Recipe {
  _id: ObjectId;
  title: string;
  ingredients: RecipeIngredient[];
  cuisine: string[];
  flavorProfile: string[];
  tags: string[];
  instructions: string[];
  imageUrl: string | null;
  sourceUrl: string | null;
  prepTime: number | null;
  cookTime: number | null;
  totalTime: number | null;
  servings: string | null;
  yield: string | null;
  popularity: number;
  popularityUpdatedAt?: Date;
  rating: { avg: number; count: number };
  nutrition: Record<string, string> | null;
  embedding: number[];
  embeddingMeta?: {
    model: string;
    dim: number;
    embeddedAt: Date;
    textHash: string;
  };
  createdAt: Date;
}

// ── User ──────────────────────────────────────────────────────────────────────

export interface UserPreferences {
  cuisines: string[];
  spiceLevel: number;
  dislikedIngredients: string[];
  diet: string[];
  preferredFlavors?: string[];
}

export interface User {
  _id: ObjectId;
  username: string;
  email: string;
  region: string;
  persona: string[];
  preferences: UserPreferences;
  embedding: number[];
  createdAt: Date;
}

// ── Interaction ───────────────────────────────────────────────────────────────

export type InteractionAction = 'view' | 'like' | 'save' | 'cook' | 'dislike';

export const INTERACTION_SCORES: Record<InteractionAction, number> = {
  view: 1,
  like: 3,
  save: 4,
  cook: 5,
  dislike: -2,
};

export interface Interaction {
  _id: ObjectId;
  userId: ObjectId;
  recipeId: ObjectId;
  action: InteractionAction;
  score: number;
  createdAt: Date;
  /** Snapshot lưu khi tạo từ history API (like/save/cook). Không có ở interactions cũ từ /api/interactions. */
  recipe?: HistoryRecipe;
  note?: string | null;
}

// ── Scoring presets ───────────────────────────────────────────────────────────

export type ScoringPreset = 'familiar' | 'balanced' | 'adventurous';

export interface ScoringWeights {
  vector: number;
  text: number;
  ingredientMatch: number;
  collaborative: number;
  popularity: number;
  metadata: number;
}

export interface ScoringPresetConfig {
  label: string;
  description: string;
  emoji: string;
  weights: ScoringWeights;
}

export const SCORING_PRESETS: Record<ScoringPreset, ScoringPresetConfig> = {
  familiar: {
    label: 'Quen thuộc',
    description: 'Món được nhiều người thích, phù hợp khẩu vị của bạn',
    emoji: '😊',
    weights: { vector: 0.25, text: 0.15, ingredientMatch: 0.20, collaborative: 0.15, popularity: 0.10, metadata: 0.15 },
  },
  balanced: {
    label: 'Cân bằng',
    description: 'Kết hợp hài hoà giữa quen thuộc và khám phá',
    emoji: '⚖️',
    weights: { vector: 0.40, text: 0.20, ingredientMatch: 0.20, collaborative: 0.08, popularity: 0.02, metadata: 0.10 },
  },
  adventurous: {
    label: 'Mới lạ',
    description: 'Khám phá món ít phổ biến, bất ngờ với nguyên liệu có sẵn',
    emoji: '🌟',
    weights: { vector: 0.45, text: 0.18, ingredientMatch: 0.27, collaborative: 0.03, popularity: 0.02, metadata: 0.05 },
  },
};

// ── History / Interaction state ───────────────────────────────────────────────

export type HistoryAction = 'like' | 'save' | 'cook';

/** Snapshot of recipe data stored inside a HistoryEntry */
export interface HistoryRecipe {
  id: string;
  name: string;
  en: string;
  time: number | null;
  diff: string;
  rating: number;
  color: string;
  tag: string;
  imageUrl?: string | null;
}

export interface HistoryEntry {
  uid: string;
  recipe: HistoryRecipe;
  action: HistoryAction;
  note: string | null;
  time: Date;
}

export interface HistoryHook {
  history: HistoryEntry[];
  isLiked(recipe: HistoryRecipe): boolean;
  isSaved(recipe: HistoryRecipe): boolean;
  cookCount(recipe: HistoryRecipe): number;
  toggleLike(recipe: HistoryRecipe): void;
  toggleSave(recipe: HistoryRecipe): void;
  addCook(recipe: HistoryRecipe, note?: string): void;
}

// ── Recommendation output ─────────────────────────────────────────────────────

export interface RecommendScores {
  vector: number;
  text: number;
  ingredientMatch: number;
  collaborative: number;
  popularity: number;
  metadata: number;
}

export interface SearchHighlightText {
  value: string;
  type: 'hit' | 'text';
}

export interface SearchHighlight {
  path: string;
  texts: SearchHighlightText[];
  score?: number;
}

export interface FacetCount {
  id: string;
  count: number;
}

export interface SearchFacets {
  cuisine: FacetCount[];
  tags: FacetCount[];
}

export interface RecommendExplanation {
  matchedIngredients: string[];
  missingIngredients: string[];
  matchRatio: string;
  cfSignal: string | null;
  popularityNote: string;
  highlights?: SearchHighlight[];
}

export interface RecommendResult {
  recipe: Omit<Recipe, 'embedding'>;
  finalScore: number;
  scores: RecommendScores;
  explanation: RecommendExplanation;
}

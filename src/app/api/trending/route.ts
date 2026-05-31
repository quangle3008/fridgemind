// Trending feed — implements docs/trending-algorithm.md
//   Layer 1: time-decay over interactions (cook/save/like/view weighted)
//   Layer 2: time-of-day boost (totalTime + keyword classifier)
//   Layer 3: personalization via user embedding cosine (only if logged in)

import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { ObjectId } from 'mongodb';
import clientPromise from '@/lib/mongodb';
import { COOKIE_NAME, verifySession } from '@/lib/auth';
import { FEED_TOTAL_LIMIT } from '@/lib/constants';
import { RecommendResult } from '@/types/index';
import {
  PERSONALIZATION_ALPHA,
  aggregateTrendingCandidates,
  classifyRecipe,
  cosineSim,
  getMealSlot,
  slotLabel,
  timeOfDayBoost,
} from '@/lib/trending';

export async function GET() {
  try {
    const client = await clientPromise;
    const db = client.db('fridgemind');

    // ── Optional auth (silent fallback for anonymous users) ───────────────────
    let userId: ObjectId | null = null;
    try {
      const cookieStore = await cookies();
      const token = cookieStore.get(COOKIE_NAME)?.value;
      if (token) {
        const session = await verifySession(token).catch(() => null);
        if (session) userId = new ObjectId(session.id);
      }
    } catch {
      // ignore — anonymous trending still works
    }

    const includeEmbedding = userId !== null;
    const candidates = await aggregateTrendingCandidates(
      db,
      undefined,
      includeEmbedding,
    );

    // ── Cold-start fallback: no interactions in DB → use static popularity ────
    if (candidates.length === 0) {
      return staticPopularityFallback(db);
    }

    // ── Layer 2: time-of-day boost ───────────────────────────────────────────
    const now = new Date();
    const slot = getMealSlot(now);
    const meanTrending =
      candidates.reduce((s, c) => s + c.trendingScore, 0) / candidates.length;

    const boosted = candidates.map((c) => {
      const cls = classifyRecipe({
        cuisine: c.recipe.cuisine,
        tags: c.recipe.tags,
        title: c.recipe.title,
        totalTime: c.recipe.totalTime,
      });
      // Scale boost by mean so it stays proportional to trending range
      const boost = timeOfDayBoost(cls, slot) * meanTrending;
      const scored = c.trendingScore + boost;
      return { ...c, classification: cls, boost, scored };
    });

    // ── Layer 3: personalization (only if logged in + user has embedding) ────
    let userEmbedding: number[] | null = null;
    if (userId) {
      const u = await db
        .collection('users')
        .findOne({ _id: userId }, { projection: { embedding: 1 } });
      if (u?.embedding && Array.isArray(u.embedding) && u.embedding.length > 0) {
        userEmbedding = u.embedding as number[];
      }
    }

    const maxScored = Math.max(...boosted.map((b) => b.scored), 1e-9);

    const final = boosted.map((b) => {
      const trendingNorm = b.scored / maxScored; // [0, 1]
      let cosine = 0;
      let cosineNorm = 0;
      if (userEmbedding && Array.isArray(b.recipe.embedding) && b.recipe.embedding.length > 0) {
        cosine = cosineSim(userEmbedding, b.recipe.embedding as number[]);
        cosineNorm = (cosine + 1) / 2; // [-1,1] → [0,1]
      }

      const finalScore = userEmbedding
        ? PERSONALIZATION_ALPHA * trendingNorm + (1 - PERSONALIZATION_ALPHA) * cosineNorm
        : trendingNorm;

      return { ...b, cosine, finalScore };
    });

    final.sort((a, b) => b.finalScore - a.finalScore);
    const top = final.slice(0, FEED_TOTAL_LIMIT);

    // ── Format as RecommendResult ─────────────────────────────────────────────
    const slotName = slotLabel(slot);
    const results: RecommendResult[] = top.map((t) => {
      const recencyNote = buildRecencyNote(t.cookCount, t.interactionCount);
      const timeNote =
        t.boost > 0
          ? `Hợp ${slotName} · ${t.classification.mealTags[0] ?? t.classification.size}`
          : '';
      const personalNote =
        userEmbedding && t.cosine > 0
          ? `Khớp khẩu vị (cosine ${t.cosine.toFixed(2)})`
          : null;

      // strip embedding from response
      const { embedding: _e, ...recipeNoEmbedding } = t.recipe as { embedding?: unknown; [k: string]: unknown };
      void _e;

      return {
        recipe: recipeNoEmbedding as RecommendResult['recipe'],
        finalScore: t.finalScore,
        scores: {
          vector: userEmbedding ? Math.max(0, t.cosine) : 0,
          text: 0,
          ingredientMatch: 0,
          collaborative: 0,
          popularity: t.trendingScore / Math.max(...candidates.map((c) => c.trendingScore), 1e-9),
          metadata: t.boost > 0 ? t.boost / Math.max(meanTrending, 1e-9) : 0,
        },
        explanation: {
          matchedIngredients: [],
          missingIngredients: [],
          matchRatio: '',
          cfSignal: personalNote,
          popularityNote: [recencyNote, timeNote].filter(Boolean).join(' · '),
        },
      };
    });

    return NextResponse.json({
      results,
      total: results.length,
      meta: {
        slot,
        slotLabel: slotName,
        personalized: userEmbedding !== null,
        candidateCount: candidates.length,
      },
    });
  } catch (error) {
    console.error('[/api/trending]', error);
    return NextResponse.json({ error: 'Failed to fetch trending recipes' }, { status: 500 });
  }
}

function buildRecencyNote(cookCount: number, interactionCount: number): string {
  if (cookCount >= 3) return `${cookCount} người vừa nấu món này`;
  if (interactionCount >= 5) return `${interactionCount} tương tác gần đây`;
  return 'Đang được quan tâm';
}

// Cold-start: when interactions collection is empty, fall back to static popularity.
// Keeps the original /api/trending behavior so first-time deploy still shows something.
async function staticPopularityFallback(
  db: import('mongodb').Db,
): Promise<NextResponse> {
  const recipes = await db
    .collection('recipes')
    .find({}, { projection: { embedding: 0 } })
    .sort({ popularity: -1, 'rating.avg': -1 })
    .limit(FEED_TOTAL_LIMIT)
    .toArray();

  const results: RecommendResult[] = recipes.map((recipe, i) => ({
    recipe: recipe as RecommendResult['recipe'],
    finalScore: Math.max(0.6, 1 - i * 0.025),
    scores: {
      vector: 0,
      text: 0,
      ingredientMatch: 0,
      collaborative: 0,
      popularity: (recipe.popularity ?? 0) / 100,
      metadata: 0,
    },
    explanation: {
      matchedIngredients: [],
      missingIngredients: [],
      matchRatio: '',
      cfSignal: null,
      popularityNote: `${(recipe.rating?.count ?? 0).toLocaleString('vi-VN')} người đã đánh giá · ${recipe.rating?.avg?.toFixed(1) ?? '—'}★`,
    },
  }));

  return NextResponse.json({
    results,
    total: results.length,
    meta: { fallback: 'static_popularity' },
  });
}

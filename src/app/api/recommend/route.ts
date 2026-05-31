import { NextRequest, NextResponse } from 'next/server';
import { FEED_TOTAL_LIMIT } from '@/lib/constants';
import clientPromise from '@/lib/mongodb';
import { recommend } from '@/lib/recommender';
import { ScoringPreset, SCORING_PRESETS } from '@/types/index';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { userId, ingredients, query, preset, facetFilters } = body as {
      userId?: string;
      ingredients?: string[];
      query?: string;
      preset?: ScoringPreset;
      facetFilters?: { cuisine?: string[] };
    };

    const ings = Array.isArray(ingredients) ? ingredients.filter((x) => typeof x === 'string' && x.trim()) : [];
    const q = typeof query === 'string' ? query.trim() : '';

    if (ings.length === 0 && !q) {
      return NextResponse.json(
        { error: 'cần ít nhất ingredients hoặc query' },
        { status: 400 }
      );
    }

    const validPreset: ScoringPreset =
      preset && preset in SCORING_PRESETS ? preset : 'balanced';

    const client = await clientPromise;
    const db = client.db('fridgemind');

    const results = await recommend(db, {
      ingredients: ings,
      query: q || undefined,
      userId,
      limit: FEED_TOTAL_LIMIT,
      preset: validPreset,
      facetFilters,
    });

    return NextResponse.json({ results, total: results.length });
  } catch (err) {
    console.error('[POST /api/recommend]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

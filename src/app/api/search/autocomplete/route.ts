import { NextRequest, NextResponse } from 'next/server';
import type { Collection, Document } from 'mongodb';
import clientPromise from '@/lib/mongodb';

export type AutocompleteKind = 'recipe' | 'ingredient';

export interface AutocompleteSuggestion {
  id: string;
  label: string;
  sub?: string;
}

const MIN_QUERY = 2;
const DEFAULT_LIMIT = 8;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const q = typeof body?.q === 'string' ? body.q.trim() : '';
    const kind: AutocompleteKind = body?.kind === 'ingredient' ? 'ingredient' : 'recipe';
    const limit = Math.min(Math.max(parseInt(body?.limit, 10) || DEFAULT_LIMIT, 1), 15);

    if (q.length < MIN_QUERY) {
      return NextResponse.json({ suggestions: [] });
    }

    const client = await clientPromise;
    const db = client.db('fridgemind');
    const col = db.collection('recipes');

    const suggestions =
      kind === 'recipe'
        ? await suggestRecipes(col, q, limit)
        : await suggestIngredients(col, q, limit);

    return NextResponse.json({ suggestions });
  } catch (err) {
    console.error('[POST /api/search/autocomplete]', err);
    return NextResponse.json({ suggestions: [] }, { status: 200 });
  }
}

async function suggestRecipes(
  col: Collection<Document>,
  q: string,
  limit: number,
): Promise<AutocompleteSuggestion[]> {
  const fuzzy = { maxEdits: 1, prefixLength: 1 };
  const docs = await col
    .aggregate<{ _id: unknown; title: string; cuisine?: string[]; tags?: string[]; flavorProfile?: string[] }>([
      {
        $search: {
          index: 'recipe_text_index',
          compound: {
            should: [
              { autocomplete: { query: q, path: 'title', tokenOrder: 'sequential', fuzzy, score: { boost: { value: 3 } } } },
              { autocomplete: { query: q, path: 'cuisine', tokenOrder: 'sequential', fuzzy } },
              { autocomplete: { query: q, path: 'tags', tokenOrder: 'sequential', fuzzy } },
              { autocomplete: { query: q, path: 'flavorProfile', tokenOrder: 'sequential', fuzzy } },
            ],
            minimumShouldMatch: 1,
          },
        },
      },
      { $limit: limit },
      { $project: { _id: 1, title: 1, cuisine: 1, tags: 1, flavorProfile: 1 } },
    ])
    .toArray();

  return docs.map((d) => ({
    id: String(d._id),
    label: d.title,
    sub: d.cuisine?.[0] ?? d.tags?.[0] ?? d.flavorProfile?.[0] ?? undefined,
  }));
}

async function suggestIngredients(
  col: Collection<Document>,
  q: string,
  limit: number,
): Promise<AutocompleteSuggestion[]> {
  // Atlas Search autocomplete on ingredients.name, then unwind + group by name
  // to dedupe and count usage across recipes (used as the subtitle).
  const docs = await col
    .aggregate<{ _id: string; count: number }>([
      {
        $search: {
          index: 'recipe_text_index',
          autocomplete: {
            query: q,
            path: 'ingredients.name',
            tokenOrder: 'sequential',
            fuzzy: { maxEdits: 1, prefixLength: 1 },
          },
        },
      },
      { $limit: 80 },
      { $unwind: '$ingredients' },
      {
        $match: {
          'ingredients.name': {
            $regex: q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
            $options: 'i',
          },
        },
      },
      {
        $group: {
          _id: { $toLower: { $trim: { input: '$ingredients.name' } } },
          count: { $sum: 1 },
        },
      },
      { $sort: { count: -1 } },
      { $limit: limit },
    ])
    .toArray();

  return docs.map((d) => ({
    id: d._id,
    label: d._id,
    sub: `dùng trong ${d.count} món`,
  }));
}

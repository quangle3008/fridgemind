import { NextRequest, NextResponse } from 'next/server';
import clientPromise from '@/lib/mongodb';
import type { SearchFacets, FacetCount } from '@/types/index';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const q = typeof body?.q === 'string' ? body.q.trim() : '';

    if (!q) return NextResponse.json({ cuisine: [], tags: [] });

    const client = await clientPromise;
    const col = client.db('fridgemind').collection('recipes');

    const [meta] = await col
      .aggregate<{
        facet: {
          cuisineFacet: { buckets: Array<{ _id: string; count: number }> };
          tagsFacet: { buckets: Array<{ _id: string; count: number }> };
        };
      }>([
        {
          $searchMeta: {
            index: 'recipe_text_index',
            facet: {
              operator: {
                compound: {
                  should: [
                    { text: { query: q, path: 'title', fuzzy: { maxEdits: 1 } } },
                    { text: { query: q, path: 'cuisine' } },
                    { text: { query: q, path: 'tags' } },
                    { text: { query: q, path: 'flavorProfile' } },
                    { text: { query: q, path: 'ingredients.name' } },
                  ],
                  minimumShouldMatch: 1,
                },
              },
              facets: {
                cuisineFacet: { type: 'string', path: 'cuisine', numBuckets: 12 },
                tagsFacet: { type: 'string', path: 'tags', numBuckets: 15 },
              },
            },
          },
        },
      ])
      .toArray();

    if (!meta) return NextResponse.json({ cuisine: [], tags: [] });

    const result: SearchFacets = {
      cuisine: (meta.facet.cuisineFacet?.buckets ?? []).map(
        (b): FacetCount => ({ id: b._id, count: b.count }),
      ),
      tags: (meta.facet.tagsFacet?.buckets ?? []).map(
        (b): FacetCount => ({ id: b._id, count: b.count }),
      ),
    };

    return NextResponse.json(result);
  } catch (err) {
    console.error('[POST /api/search/facets]', err);
    return NextResponse.json({ cuisine: [], tags: [] });
  }
}

import { NextResponse } from 'next/server';
import clientPromise from '@/lib/mongodb';

const TRENDING_LIMIT = 10;

export async function GET() {
  try {
    const client = await clientPromise;
    const db = client.db('fridgemind');

    // Top recipes by weighted interaction score (cook=5, save=4, like=3, view=1)
    const trending = await db
      .collection('interactions')
      .aggregate([
        {
          $group: {
            _id: '$recipeId',
            totalScore: { $sum: '$score' },
            interactions: { $sum: 1 },
            cookCount: {
              $sum: { $cond: [{ $eq: ['$action', 'cook'] }, 1, 0] },
            },
            likeCount: {
              $sum: { $cond: [{ $eq: ['$action', 'like'] }, 1, 0] },
            },
            saveCount: {
              $sum: { $cond: [{ $eq: ['$action', 'save'] }, 1, 0] },
            },
          },
        },
        { $sort: { totalScore: -1 } },
        { $limit: TRENDING_LIMIT },
        {
          $lookup: {
            from: 'recipes',
            localField: '_id',
            foreignField: '_id',
            as: 'recipe',
            pipeline: [
              { $project: { embedding: 0, instructions: 0 } },
            ],
          },
        },
        { $unwind: '$recipe' },
        {
          $project: {
            _id: 0,
            recipeId: '$_id',
            totalScore: 1,
            interactions: 1,
            cookCount: 1,
            likeCount: 1,
            saveCount: 1,
            recipe: 1,
          },
        },
      ])
      .toArray();

    return NextResponse.json({ trending, total: trending.length });
  } catch (err) {
    console.error('[GET /api/analytics/trending]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

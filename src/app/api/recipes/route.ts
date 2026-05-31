import { NextRequest, NextResponse } from 'next/server';
import clientPromise from '@/lib/mongodb';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = req.nextUrl;
    const page = Math.max(1, parseInt(searchParams.get('page') ?? '1', 10));
    const limit = Math.min(50, parseInt(searchParams.get('limit') ?? '20', 10));
    const skip = (page - 1) * limit;
    const cuisine = searchParams.get('cuisine');

    const client = await clientPromise;
    const db = client.db('fridgemind');

    const filter = cuisine ? { cuisine } : {};

    const [recipes, total] = await Promise.all([
      db
        .collection('recipes')
        .find(filter, { projection: { embedding: 0 } })
        .sort({ popularity: -1 })
        .skip(skip)
        .limit(limit)
        .toArray(),
      db.collection('recipes').countDocuments(filter),
    ]);

    return NextResponse.json({ recipes, total, page, limit });
  } catch (err) {
    console.error('[GET /api/recipes]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

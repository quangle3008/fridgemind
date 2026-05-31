import { NextRequest, NextResponse } from 'next/server';
import { ObjectId } from 'mongodb';
import clientPromise from '@/lib/mongodb';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    if (!ObjectId.isValid(id)) {
      return NextResponse.json({ error: 'Invalid recipe id' }, { status: 400 });
    }

    const client = await clientPromise;
    const db = client.db('fridgemind');

    const recipe = await db
      .collection('recipes')
      .findOne({ _id: new ObjectId(id) }, { projection: { embedding: 0 } });

    if (!recipe) return NextResponse.json({ error: 'Recipe not found' }, { status: 404 });

    return NextResponse.json(recipe);
  } catch (err) {
    console.error('[GET /api/recipes/:id]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

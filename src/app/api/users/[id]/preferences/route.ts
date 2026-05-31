import { NextRequest, NextResponse } from 'next/server';
import { ObjectId } from 'mongodb';
import clientPromise from '@/lib/mongodb';
import { updateUserEmbedding } from '@/lib/cf';
import { UserPreferences } from '@/types/index';

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    if (!ObjectId.isValid(id)) {
      return NextResponse.json({ error: 'Invalid user id' }, { status: 400 });
    }

    const body = await req.json();
    const updates = body as Partial<UserPreferences>;

    const allowed: (keyof UserPreferences)[] = [
      'cuisines',
      'spiceLevel',
      'dislikedIngredients',
      'diet',
      'preferredFlavors',
    ];

    const $set: Record<string, unknown> = {};
    for (const key of allowed) {
      if (updates[key] !== undefined) {
        $set[`preferences.${key}`] = updates[key];
      }
    }

    if (Object.keys($set).length === 0) {
      return NextResponse.json({ error: 'No valid fields to update' }, { status: 400 });
    }

    const client = await clientPromise;
    const db = client.db('fridgemind');

    const result = await db
      .collection('users')
      .updateOne({ _id: new ObjectId(id) }, { $set });

    if (result.matchedCount === 0) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // Fire-and-forget: recompute taste embedding after profile change
    updateUserEmbedding(db, new ObjectId(id)).catch((e) =>
      console.error('[updateUserEmbedding]', e)
    );

    return NextResponse.json({ updated: true });
  } catch (err) {
    console.error('[PATCH /api/users/:id/preferences]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

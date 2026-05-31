import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { ObjectId } from 'mongodb';
import clientPromise from '@/lib/mongodb';
import { verifySession, COOKIE_NAME } from '@/lib/auth';
import { INTERACTION_SCORES } from '@/types/index';
import { updateUserEmbedding } from '@/lib/cf';
import type { HistoryRecipe } from '@/types/index';

export async function POST(req: NextRequest) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(COOKIE_NAME)?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const session = await verifySession(token).catch(() => null);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json() as { recipeId?: string; recipe?: HistoryRecipe };
    if (!body.recipeId || !body.recipe) {
      return NextResponse.json({ error: 'recipeId and recipe required' }, { status: 400 });
    }

    const client = await clientPromise;
    const db = client.db('fridgemind');
    const userId = new ObjectId(session.id);

    const recipeId = new ObjectId(body.recipeId);

    const existing = await db.collection('interactions').findOne({
      userId,
      recipeId,
      action: 'like',
      recipe: { $exists: true },
    });

    if (existing) {
      await db.collection('interactions').deleteOne({ _id: existing._id });
      updateUserEmbedding(db, userId).catch((e) =>
        console.error('[updateUserEmbedding]', e)
      );
      return NextResponse.json({ ok: true, liked: false });
    }

    await db.collection('interactions').insertOne({
      userId,
      recipeId,
      action: 'like',
      score: INTERACTION_SCORES.like,
      recipe: body.recipe,
      note: null,
      createdAt: new Date(),
    });

    updateUserEmbedding(db, userId).catch((e) =>
      console.error('[updateUserEmbedding]', e)
    );

    return NextResponse.json({ ok: true, liked: true });
  } catch (err) {
    console.error('[POST /api/history/like]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

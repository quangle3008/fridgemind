import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { ObjectId } from 'mongodb';
import clientPromise from '@/lib/mongodb';
import { verifySession, COOKIE_NAME } from '@/lib/auth';
import { INTERACTION_SCORES } from '@/types/index';

export async function POST(req: NextRequest) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(COOKIE_NAME)?.value;
    if (!token) return NextResponse.json({ ok: true }); // ignore unauthenticated views

    const session = await verifySession(token).catch(() => null);
    if (!session) return NextResponse.json({ ok: true });

    const body = await req.json() as { recipeId?: string };
    if (!body.recipeId || !ObjectId.isValid(body.recipeId)) {
      return NextResponse.json({ error: 'recipeId required' }, { status: 400 });
    }

    const client = await clientPromise;
    const db = client.db('fridgemind');

    await db.collection('interactions').insertOne({
      userId: new ObjectId(session.id),
      recipeId: new ObjectId(body.recipeId),
      action: 'view',
      score: INTERACTION_SCORES.view,
      createdAt: new Date(),
    });

    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (err) {
    console.error('[POST /api/history/view]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

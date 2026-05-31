import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { ObjectId } from 'mongodb';
import clientPromise from '@/lib/mongodb';
import { verifySession, COOKIE_NAME } from '@/lib/auth';

export async function GET() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(COOKIE_NAME)?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const session = await verifySession(token).catch(() => null);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const client = await clientPromise;
    const db = client.db('fridgemind');

    const docs = await db
      .collection('interactions')
      .find({
        userId: new ObjectId(session.id),
        action: { $in: ['like', 'save', 'cook'] },
        recipe: { $exists: true },
      })
      .sort({ createdAt: -1 })
      .toArray();

    const entries = docs.map((doc) => ({
      uid: doc._id.toString(),
      recipe: doc.recipe,
      action: doc.action,
      note: doc.note ?? null,
      time: doc.createdAt,
    }));

    return NextResponse.json({ entries });
  } catch (err) {
    console.error('[GET /api/history]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

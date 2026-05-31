import { NextRequest, NextResponse } from 'next/server';
import { ObjectId } from 'mongodb';
import clientPromise from '@/lib/mongodb';
import { getSimilarUserIds } from '@/lib/cf';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    if (!ObjectId.isValid(id)) {
      return NextResponse.json({ error: 'Invalid user id' }, { status: 400 });
    }

    const limit = Math.min(
      20,
      parseInt(req.nextUrl.searchParams.get('limit') ?? '10', 10)
    );

    const client = await clientPromise;
    const db = client.db('fridgemind');

    const similarIds = await getSimilarUserIds(db, new ObjectId(id), limit);

    if (similarIds.length === 0) {
      return NextResponse.json({ users: [], message: 'No taste embedding yet — interact with recipes first' });
    }

    const users = await db
      .collection('users')
      .find(
        { _id: { $in: similarIds } },
        { projection: { embedding: 0, email: 0 } }
      )
      .toArray();

    return NextResponse.json({ users, total: users.length });
  } catch (err) {
    console.error('[GET /api/users/:id/similar]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

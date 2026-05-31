import { NextRequest, NextResponse } from 'next/server';
import clientPromise from '@/lib/mongodb';
import { updateUserEmbedding } from '@/lib/cf';
import { UserPreferences } from '@/types/index';

export async function GET() {
  try {
    const client = await clientPromise;
    const db = client.db('fridgemind');

    const users = await db
      .collection('users')
      .find({}, { projection: { embedding: 0 } })
      .limit(50)
      .toArray();

    return NextResponse.json({ users, total: users.length });
  } catch (err) {
    console.error('[GET /api/users]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { name, email, region, persona, preferences } = body as {
      name?: string;
      email?: string;
      region?: string;
      persona?: string[];
      preferences?: Partial<UserPreferences>;
    };

    if (!name || !email) {
      return NextResponse.json({ error: 'name and email are required' }, { status: 400 });
    }

    const client = await clientPromise;
    const db = client.db('fridgemind');

    const existing = await db.collection('users').findOne({ email });
    if (existing) {
      return NextResponse.json({ error: 'Email already in use' }, { status: 409 });
    }

    const doc = {
      name,
      email,
      region: region ?? '',
      persona: persona ?? [],
      preferences: {
        cuisines: preferences?.cuisines ?? [],
        spiceLevel: preferences?.spiceLevel ?? 3,
        dislikedIngredients: preferences?.dislikedIngredients ?? [],
        diet: preferences?.diet ?? [],
        preferredFlavors: preferences?.preferredFlavors ?? [],
      },
      embedding: [],
      createdAt: new Date(),
    };

    const { insertedId } = await db.collection('users').insertOne(doc);

    // Fire-and-forget: compute cold-start embedding from profile (N=0 → α=1)
    updateUserEmbedding(db, insertedId).catch((e) =>
      console.error('[updateUserEmbedding]', e)
    );

    return NextResponse.json({ id: insertedId, ...doc }, { status: 201 });
  } catch (err) {
    console.error('[POST /api/users]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

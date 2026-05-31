import { NextRequest, NextResponse } from 'next/server';
import { ObjectId } from 'mongodb';
import { cookies } from 'next/headers';
import clientPromise from '@/lib/mongodb';
import { verifySession, COOKIE_NAME } from '@/lib/auth';
import { updateUserEmbedding } from '@/lib/cf';

export interface OnboardingPayload {
  region: string;
  persona: string[];
  preferences: {
    cuisines: string[];
    spiceLevel: number;
    diet: string[];
    preferredFlavors: string[];
    dislikedIngredients: string[];
  };
}

export async function PATCH(req: NextRequest) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(COOKIE_NAME)?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const session = await verifySession(token).catch(() => null);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body: OnboardingPayload = await req.json();
    const { region, persona, preferences } = body;

    // All fields are required
    if (!region?.trim())
      return NextResponse.json({ error: 'Vui lòng chọn khu vực' }, { status: 400 });
    if (!Array.isArray(persona) || persona.length === 0)
      return NextResponse.json({ error: 'Vui lòng chọn ít nhất 1 phong cách nấu ăn' }, { status: 400 });
    if (!Array.isArray(preferences?.cuisines) || preferences.cuisines.length === 0)
      return NextResponse.json({ error: 'Vui lòng chọn ít nhất 1 loại món ăn yêu thích' }, { status: 400 });
    if (typeof preferences?.spiceLevel !== 'number')
      return NextResponse.json({ error: 'Vui lòng chọn mức độ cay' }, { status: 400 });
    if (!Array.isArray(preferences?.diet) || preferences.diet.length === 0)
      return NextResponse.json({ error: 'Vui lòng chọn ít nhất 1 chế độ ăn' }, { status: 400 });
    if (!Array.isArray(preferences?.preferredFlavors) || preferences.preferredFlavors.length === 0)
      return NextResponse.json({ error: 'Vui lòng chọn ít nhất 1 hương vị yêu thích' }, { status: 400 });

    const client = await clientPromise;
    const db = client.db('fridgemind');

    const result = await db.collection('users').updateOne(
      { _id: new ObjectId(session.id) },
      {
        $set: {
          region: region.trim(),
          persona,
          'preferences.cuisines': preferences.cuisines,
          'preferences.spiceLevel': preferences.spiceLevel,
          'preferences.diet': preferences.diet,
          'preferences.preferredFlavors': preferences.preferredFlavors,
          'preferences.dislikedIngredients': preferences.dislikedIngredients ?? [],
        },
      }
    );

    if (result.matchedCount === 0)
      return NextResponse.json({ error: 'User not found' }, { status: 404 });

    // Fire-and-forget: recompute cold-start embedding from new profile
    updateUserEmbedding(db, new ObjectId(session.id)).catch((e) =>
      console.error('[updateUserEmbedding after onboarding]', e)
    );

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[PATCH /api/users/me]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

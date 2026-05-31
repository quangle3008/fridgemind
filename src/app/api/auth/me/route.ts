import { NextRequest, NextResponse } from 'next/server';
import { ObjectId } from 'mongodb';
import clientPromise from '@/lib/mongodb';
import { verifySession, COOKIE_NAME } from '@/lib/auth';

export async function GET(req: NextRequest) {
  try {
    const token = req.cookies.get(COOKIE_NAME)?.value;
    if (!token) return NextResponse.json({ user: null }, { status: 401 });

    const payload = await verifySession(token);

    const client = await clientPromise;
    const db = client.db('fridgemind');
    const doc = await db
      .collection('users')
      .findOne(
        { _id: new ObjectId(payload.id) },
        { projection: { region: 1, persona: 1, 'preferences.cuisines': 1 } }
      );
    if (!doc) {
      const res = NextResponse.json({ user: null }, { status: 401 });
      res.cookies.set(COOKIE_NAME, '', { maxAge: 0, path: '/' });
      return res;
    }
    const profileComplete =
      !!doc.region &&
      Array.isArray(doc.persona) && doc.persona.length > 0 &&
      Array.isArray(doc.preferences?.cuisines) && doc.preferences.cuisines.length > 0;

    return NextResponse.json({
      user: { id: payload.id, username: payload.username, email: payload.email },
      profileComplete,
    });
  } catch {
    return NextResponse.json({ user: null }, { status: 401 });
  }
}


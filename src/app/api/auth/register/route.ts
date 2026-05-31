import { NextRequest, NextResponse } from 'next/server';
import clientPromise from '@/lib/mongodb';
import { hashPassword, signSession, COOKIE_NAME, TTL_SECONDS } from '@/lib/auth';

export async function POST(req: NextRequest) {
  try {
    const { username, email, password } = await req.json();

    if (!username || !email || !password) {
      return NextResponse.json({ error: 'Thiếu thông tin bắt buộc' }, { status: 400 });
    }

    const client = await clientPromise;
    const db = client.db('fridgemind');
    const users = db.collection('users');

    const existing = await users.findOne({ $or: [{ username }, { email }] });
    if (existing) {
      const field = existing.username === username ? 'username' : 'email';
      return NextResponse.json(
        { error: field === 'username' ? 'Username đã tồn tại' : 'Email đã được sử dụng', field },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(password);
    const result = await users.insertOne({
      username,
      email,
      passwordHash,
      createdAt: new Date(),
    });

    const token = await signSession({ id: result.insertedId.toString(), username, email });

    const res = NextResponse.json({ user: { id: result.insertedId.toString(), username, email } });
    res.cookies.set(COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: TTL_SECONDS,
      path: '/',
    });
    return res;
  } catch (err) {
    console.error('[POST /api/auth/register]', err);
    return NextResponse.json({ error: 'Lỗi server' }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from 'next/server';
import clientPromise from '@/lib/mongodb';
import { comparePassword, signSession, COOKIE_NAME, TTL_SECONDS } from '@/lib/auth';

export async function POST(req: NextRequest) {
  try {
    const { username, password } = await req.json();

    if (!username || !password) {
      return NextResponse.json({ error: 'Thiếu username hoặc mật khẩu' }, { status: 400 });
    }

    const client = await clientPromise;
    const db = client.db('fridgemind');
    const user = await db.collection('users').findOne({ username });

    if (!user || !user.passwordHash) {
      return NextResponse.json({ error: 'Username hoặc mật khẩu không đúng', field: 'username' }, { status: 401 });
    }

    const valid = await comparePassword(password, user.passwordHash);
    if (!valid) {
      return NextResponse.json({ error: 'Username hoặc mật khẩu không đúng', field: 'password' }, { status: 401 });
    }

    const token = await signSession({
      id: user._id.toString(),
      username: user.username,
      email: user.email,
    });

    const res = NextResponse.json({
      user: { id: user._id.toString(), username: user.username, email: user.email },
    });
    res.cookies.set(COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: TTL_SECONDS,
      path: '/',
    });
    return res;
  } catch (err) {
    console.error('[POST /api/auth/login]', err);
    return NextResponse.json({ error: 'Lỗi server' }, { status: 500 });
  }
}

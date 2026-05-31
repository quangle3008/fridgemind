import { SignJWT, jwtVerify } from 'jose';
import bcrypt from 'bcryptjs';

const SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET ?? 'fridgemind-dev-secret-key-change-in-prod'
);

export const COOKIE_NAME = 'fm_session';
export const TTL_SECONDS = 7 * 24 * 60 * 60;

export async function hashPassword(pw: string) {
  return bcrypt.hash(pw, 10);
}

export async function comparePassword(pw: string, hash: string) {
  return bcrypt.compare(pw, hash);
}

export async function signSession(payload: { id: string; username: string; email?: string }) {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(SECRET);
}

export async function verifySession(token: string) {
  const { payload } = await jwtVerify(token, SECRET);
  return payload as { id: string; username: string; email?: string };
}

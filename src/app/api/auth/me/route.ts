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


//todo

//mỗi món có 1 nút bấm vào giải thích, nó sẽ giải thích vì sao ra dc món đó
//ko cần llm, chỉ cần show cách tính, kết quả tìm kiếm, các thông số 
// và các bước để tính ra dc số điểm cuối cùng, và giải thích các thông số
//trong phần vì sao gợi ý món này

// cho tim kiem gan dung real time nguyen lieu, ten mon an dc ko
// lam sao tich hop dc nhieu tinh nang cua mongodb nhat co the

// cách lọc trending Chưa có nhưng có thể bổ sung dễ
// Yếu tố	Nguồn sẵn	Ý nghĩa
// recipe.popularity Có	boost Prior cho recipe chưa có interactions — tránh cold-start kiểu "không ai biết món ngon"
// Unique users (không phải total interactions)	Aggregate được	Tránh 1 user spam 100 cook làm méo trending
// Diversity / MMR	Tính ở app	Tránh top 10 toàn món gà — re-rank giảm trùng lặp
// Day-of-week	now.getDay()	T7/CN boost món elaborate, T2-T6 boost món nhanh
// Recipe age	recipe.createdAt	Boost nhẹ recipe mới để có discovery
// Conversion rate	Aggregate view→cook	Recipe view nhiều mà ít cook = quality thấp


// Setup tối ưu cho judge MongoDB:


// 3. Vector quantization (int8) ← optimization
// 4. Change Streams ← update popularity realtime (fix TODO)
// 5. Time Series collection ← user interactions analytics

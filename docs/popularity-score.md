# Popularity Score

## Tổng quan

`popularity` là điểm số động trên mỗi recipe, phản ánh mức độ tương tác thực tế của người dùng trong 90 ngày gần nhất. Được tính lại mỗi giờ qua MongoDB Atlas Scheduled Trigger — không có mock, không có static data.

## Công thức

```
popularity = Σ( weight[action] × e^(-λ × daysOld) ) + uniqueUserCount × 3
```

| Tham số | Giá trị | Ý nghĩa |
|---|---|---|
| λ (DECAY_LAMBDA) | 0.005 | Tốc độ decay — interaction 100 ngày trước còn ~61% trọng lượng |
| Window | 90 ngày | Chỉ tính interactions trong 90 ngày gần nhất |
| uniqueUserCount bonus | ×3 | Thưởng recipe được nhiều người **khác nhau** tương tác (viral signal) |

### Action weights

| Action | Weight |
|---|---|
| cook | 5 |
| save | 4 |
| like | 3 |

`view` không được tính vào popularity (signal quá thụ động).

### Ví dụ

Recipe có 10 lượt cook hôm nay, 5 lượt save 30 ngày trước, 3 unique users:

```
decayedScore = 10 × 5 × e^(-0.005×0) + 5 × 4 × e^(-0.005×30)
             = 50 × 1.0 + 20 × 0.861
             = 50 + 17.2 = 67.2

popularity = 67.2 + 3 × 3 = 76.2
```

## Schema

```typescript
// src/types/index.ts
popularity: number;
popularityUpdatedAt?: Date;  // undefined nếu recipe chưa có interaction nào
```

`popularityUpdatedAt` là optional — recipes chưa có interaction sẽ giữ nguyên `popularity` từ lúc seed.

## Atlas Scheduled Trigger

- **Trigger name:** `recalculate-popularity`
- **Schedule:** `0 * * * *` (mỗi giờ đúng)
- **Linked cluster:** cluster chứa DB `fridgemind`

### Function

```javascript
exports = async function() {
  const db = context.services.get("mongodb-atlas").db("fridgemind");
  const now = new Date();
  const cutoff = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
  const DECAY_LAMBDA = 0.005;

  const stats = await db.collection("interactions").aggregate([
    {
      $match: {
        action: { $in: ["cook", "save", "like"] },
        createdAt: { $gte: cutoff },
      },
    },
    {
      $addFields: {
        daysOld: {
          $divide: [{ $subtract: [now, "$createdAt"] }, 86400000],
        },
        actionWeight: {
          $switch: {
            branches: [
              { case: { $eq: ["$action", "cook"] }, then: 5 },
              { case: { $eq: ["$action", "save"] }, then: 4 },
              { case: { $eq: ["$action", "like"] }, then: 3 },
            ],
            default: 0,
          },
        },
      },
    },
    {
      $addFields: {
        weightedScore: {
          $multiply: [
            "$actionWeight",
            { $pow: [Math.E, { $multiply: [-DECAY_LAMBDA, "$daysOld"] }] },
          ],
        },
      },
    },
    {
      $group: {
        _id: "$recipeId",
        uniqueUsers: { $addToSet: "$userId" },
        decayedScore: { $sum: "$weightedScore" },
      },
    },
    {
      $addFields: { uniqueUserCount: { $size: "$uniqueUsers" } },
    },
  ]).toArray();

  if (stats.length === 0) return { updated: 0 };

  const ops = stats.map((s) => ({
    updateOne: {
      filter: { _id: s._id },
      update: {
        $set: {
          popularity: s.decayedScore + s.uniqueUserCount * 3,
          popularityUpdatedAt: now,
        },
      },
    },
  }));

  await db.collection("recipes").bulkWrite(ops);
  console.log(`[popularity-cron] Updated ${stats.length} recipes`);
  return { updated: stats.length };
};
```

## Cold-start

Khi interactions collection còn trống (lần đầu deploy), `popularity` vẫn là giá trị từ lúc seed CSV. Trending feed tự động fallback về `staticPopularityFallback` sort theo `popularity` tĩnh đó — xem [trending-algorithm.md](trending-algorithm.md).

## Liên quan

- [trending-algorithm.md](trending-algorithm.md) — cách `popularity` được dùng trong scoring
- [user-embedding.md](user-embedding.md) — embedding user từ interaction (độc lập với popularity)

import { NextResponse } from 'next/server';
import clientPromise from '@/lib/mongodb';

const INGREDIENT_LIMIT = 20;
const CUISINE_LIMIT = 10;

export async function GET() {
  try {
    const client = await clientPromise;
    const db = client.db('fridgemind');

    // Most common ingredients across all recipes
    const ingredientStats = await db
      .collection('recipes')
      .aggregate([
        { $unwind: '$ingredients' },
        {
          $group: {
            _id: '$ingredients.name',
            recipeCount: { $sum: 1 },
          },
        },
        { $sort: { recipeCount: -1 } },
        { $limit: INGREDIENT_LIMIT },
        {
          $project: {
            _id: 0,
            ingredient: '$_id',
            recipeCount: 1,
          },
        },
      ])
      .toArray();

    // Cuisine distribution
    const cuisineStats = await db
      .collection('recipes')
      .aggregate([
        { $unwind: '$cuisine' },
        {
          $group: {
            _id: '$cuisine',
            count: { $sum: 1 },
          },
        },
        { $sort: { count: -1 } },
        { $limit: CUISINE_LIMIT },
        {
          $project: {
            _id: 0,
            cuisine: '$_id',
            count: 1,
          },
        },
      ])
      .toArray();

    // Total recipe count
    const totalRecipes = await db.collection('recipes').countDocuments();
    const totalUsers = await db.collection('users').countDocuments();
    const totalInteractions = await db.collection('interactions').countDocuments();

    return NextResponse.json({
      ingredients: ingredientStats,
      cuisines: cuisineStats,
      stats: { totalRecipes, totalUsers, totalInteractions },
    });
  } catch (err) {
    console.error('[GET /api/analytics/ingredients]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

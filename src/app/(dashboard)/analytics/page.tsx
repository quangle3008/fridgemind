'use client';

import { useEffect, useState } from 'react';
import { TrendingUp, Flame, Users, BookOpen, ChefHat, Star } from 'lucide-react';

interface TrendingRecipe {
  recipeId: string;
  totalScore: number;
  interactions: number;
  cookCount: number;
  likeCount: number;
  saveCount: number;
  recipe: {
    title: string;
    cuisine: string[];
    imageUrl: string | null;
    rating: { avg: number; count: number };
    totalTime: number | null;
    popularity: number;
  };
}

interface IngredientStat {
  ingredient: string;
  recipeCount: number;
}

interface CuisineStat {
  cuisine: string;
  count: number;
}

interface Stats {
  totalRecipes: number;
  totalUsers: number;
  totalInteractions: number;
}

export default function AnalyticsPage() {
  const [trending, setTrending] = useState<TrendingRecipe[]>([]);
  const [ingredients, setIngredients] = useState<IngredientStat[]>([]);
  const [cuisines, setCuisines] = useState<CuisineStat[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const ctrl = new AbortController();
    Promise.all([
      fetch('/api/analytics/trending', { signal: ctrl.signal }).then((r) => r.json()),
      fetch('/api/analytics/ingredients', { signal: ctrl.signal }).then((r) => r.json()),
    ])
      .then(([trendData, ingData]) => {
        setTrending(trendData.trending ?? []);
        setIngredients(ingData.ingredients ?? []);
        setCuisines(ingData.cuisines ?? []);
        setStats(ingData.stats ?? null);
        setLoading(false);
      })
      .catch((err) => {
        if (err.name !== 'AbortError') setLoading(false);
      });
    return () => ctrl.abort();
  }, []);

  const maxIngCount = ingredients[0]?.recipeCount ?? 1;
  const maxCuisineCount = cuisines[0]?.count ?? 1;

  return (
    <div className="px-4 py-10">
      <div className="max-w-5xl mx-auto w-full flex flex-col gap-6">

        {/* Summary stats */}
        <div className="grid grid-cols-3 gap-4">
          <StatCard icon={<BookOpen className="w-5 h-5 text-brand" />} label="Total Recipes" value={stats?.totalRecipes} loading={loading} />
          <StatCard icon={<Users className="w-5 h-5 text-brand" />} label="Total Users" value={stats?.totalUsers} loading={loading} />
          <StatCard icon={<TrendingUp className="w-5 h-5 text-brand" />} label="Total Interactions" value={stats?.totalInteractions} loading={loading} />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Trending recipes */}
          <div className="bg-surface rounded-xl border border-border-soft p-5 flex flex-col gap-4">
            <div className="flex items-center gap-2">
              <Flame className="w-4 h-4 text-orange-500" />
              <h3 className="font-semibold text-sm text-foreground">Trending Recipes</h3>
              <span className="text-xs text-muted-foreground ml-auto">by interaction score</span>
            </div>
            {loading ? (
              <div className="flex flex-col gap-2">
                {[...Array(5)].map((_, i) => (
                  <div key={i} className="h-12 rounded-lg bg-muted animate-pulse" />
                ))}
              </div>
            ) : trending.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4 text-center">
                No interaction data yet. Use the recommend page to interact with recipes.
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                {trending.map((item, i) => (
                  <div key={item.recipeId} className="flex items-center gap-3 p-2 rounded-lg hover:bg-page transition-colors">
                    <span className="w-5 text-center text-xs font-bold text-muted-foreground">{i + 1}</span>
                    <div className="w-8 h-8 rounded-md overflow-hidden shrink-0 bg-muted flex items-center justify-center">
                      {item.recipe.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={item.recipe.imageUrl} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <ChefHat className="w-4 h-4 text-muted-foreground/50" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-foreground truncate">{item.recipe.title}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {item.cookCount} cooked · {item.likeCount} liked · {item.saveCount} saved
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Star className="w-3 h-3 fill-yellow-400 text-yellow-400" />
                      <span className="text-xs text-muted-foreground">{item.recipe.rating?.avg?.toFixed(1) ?? '—'}</span>
                    </div>
                    <span className="text-xs font-semibold text-brand shrink-0">{item.totalScore}pts</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Cuisine distribution */}
          <div className="bg-surface rounded-xl border border-border-soft p-5 flex flex-col gap-4">
            <div className="flex items-center gap-2">
              <ChefHat className="w-4 h-4 text-brand" />
              <h3 className="font-semibold text-sm text-foreground">Cuisine Distribution</h3>
            </div>
            {loading ? (
              <div className="flex flex-col gap-2">
                {[...Array(6)].map((_, i) => (
                  <div key={i} className="h-8 rounded-lg bg-muted animate-pulse" />
                ))}
              </div>
            ) : (
              <div className="flex flex-col gap-2.5">
                {cuisines.map((c) => (
                  <div key={c.cuisine} className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground w-36 truncate shrink-0">{c.cuisine}</span>
                    <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                      <div
                        className="h-full bg-brand/60 rounded-full transition-all"
                        style={{ width: `${(c.count / maxCuisineCount) * 100}%` }}
                      />
                    </div>
                    <span className="text-xs text-muted-foreground w-8 text-right shrink-0">{c.count}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Popular ingredients */}
        <div className="bg-surface rounded-xl border border-border-soft p-5 flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-brand" />
            <h3 className="font-semibold text-sm text-foreground">Most Common Ingredients</h3>
            <span className="text-xs text-muted-foreground ml-auto">across all recipes</span>
          </div>
          {loading ? (
            <div className="grid grid-cols-2 gap-2">
              {[...Array(8)].map((_, i) => (
                <div key={i} className="h-8 rounded-lg bg-muted animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {ingredients.map((ing) => (
                <div key={ing.ingredient} className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground w-32 truncate shrink-0">{ing.ingredient}</span>
                  <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                    <div
                      className="h-full bg-brand rounded-full transition-all"
                      style={{ width: `${(ing.recipeCount / maxIngCount) * 100}%` }}
                    />
                  </div>
                  <span className="text-xs text-muted-foreground w-10 text-right shrink-0">{ing.recipeCount}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
  loading,
}: {
  icon: React.ReactNode;
  label: string;
  value: number | undefined;
  loading: boolean;
}) {
  return (
    <div className="bg-surface border border-border-soft rounded-xl p-4 flex items-center gap-3">
      <div className="w-9 h-9 rounded-lg bg-brand/10 flex items-center justify-center shrink-0">
        {icon}
      </div>
      <div>
        <p className="text-xs text-muted-foreground">{label}</p>
        {loading ? (
          <div className="h-5 w-16 bg-muted animate-pulse rounded mt-0.5" />
        ) : (
          <p className="text-lg font-bold text-foreground">{value?.toLocaleString() ?? '—'}</p>
        )}
      </div>
    </div>
  );
}

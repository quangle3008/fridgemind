'use client';

import { useCallback, useEffect, useRef, useState, useTransition } from 'react';
import { RecommendResult, InteractionAction, ScoringPreset, HistoryRecipe, FacetCount } from '@/types/index';
import { COPY, DEFAULT_TONE } from '@/lib/copy';
import { useIngredients } from '@/hooks/useIngredients';
import { AppHeader, AppView } from '@/components/layout/AppHeader';
import { Hero } from '@/components/fridgemind/Hero';
import { SearchBar } from '@/components/fridgemind/SearchBar';
import { ModeToggle, FeedMode } from '@/components/fridgemind/ModeToggle';
import { Feed } from '@/components/fridgemind/Feed';
import { RecipeModal } from '@/components/fridgemind/RecipeModal';
import { AppFooter } from '@/components/fridgemind/AppFooter';
import { HistoryScreen } from '@/components/fridgemind/HistoryScreen';
import { HistoryProvider } from '@/contexts/HistoryContext';
import { OnboardingSurveyModal } from '@/components/onboarding/OnboardingSurveyModal';
import { useAuth } from '@/contexts/AuthContext';
import { TRENDING_TITLE_BY_SLOT, type MealSlot } from '@/lib/trending';

function FridgeMindHomeInner() {
  const copy = COPY[DEFAULT_TONE];
  const ing = useIngredients();
  const [query, setQuery] = useState('');

  const { user } = useAuth();
  const [results, setResults] = useState<RecommendResult[]>([]);
  const [trending, setTrending] = useState<RecommendResult[]>([]);
  const [trendingSlot, setTrendingSlot] = useState<MealSlot | null>(null);
  const [mode, setMode] = useState<FeedMode>('trending');
  const [hasSearched, setHasSearched] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [preset, setPreset] = useState<ScoringPreset>('balanced');
  const [facets, setFacets] = useState<FacetCount[]>([]);
  const [activeFacets, setActiveFacets] = useState<string[]>([]);
  const [activeRecipe, setActiveRecipe] = useState<RecommendResult | null>(null);
  const [view, setView] = useState<AppView>('home');

  const navigate = useCallback((v: AppView) => {
    setView(v);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // Load trending on mount
  useEffect(() => {
    const ctrl = new AbortController();
    fetch('/api/trending', { signal: ctrl.signal })
      .then((r) => r.json())
      .then((d) => {
        setTrending(d.results ?? []);
        setTrendingSlot(d.meta?.slot ?? null);
      })
      .catch((err) => { if (err.name !== 'AbortError') throw err; });
    return () => ctrl.abort();
  }, []);

  const runSearch = useCallback(
    (ingredientList: string[], q: string, activePreset: ScoringPreset, currentFacets: string[] = []) => {
      setError(null);
      setHasSearched(true);
      setMode('results');

      // Fetch facets in parallel (non-blocking — update when ready)
      if (q) {
        fetch('/api/search/facets', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ q }),
        })
          .then((r) => r.json())
          .then((d) => setFacets(d.cuisine ?? []))
          .catch(() => {});
      } else {
        setFacets([]);
      }

      startTransition(async () => {
        try {
          const res = await fetch('/api/recommend', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              ingredients: ingredientList,
              query: q || undefined,
              userId: user?.id,
              preset: activePreset,
              facetFilters: currentFacets.length ? { cuisine: currentFacets } : undefined,
            }),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error ?? 'Failed');
          setResults(data.results ?? []);
        } catch (e) {
          setError(e instanceof Error ? e.message : 'Đã có lỗi. Vui lòng thử lại.');
          setResults([]);
        }
      });
    },
    [user?.id],
  );

  const handleSearch = useCallback(() => {
    const pendingText = ing.text.trim();
    if (pendingText) ing.add(pendingText);

    const allIngredients = pendingText
      ? [...ing.items, pendingText.toLowerCase()]
      : ing.items;

    const q = query.trim();
    if (allIngredients.length === 0 && !q) return;
    setActiveFacets([]);
    runSearch(allIngredients, q, preset, []);
  }, [ing, query, preset, runSearch]);

  const handlePresetChange = useCallback(
    (next: ScoringPreset) => {
      setPreset(next);
      if (hasSearched && (ing.items.length > 0 || query.trim())) {
        runSearch(ing.items, query.trim(), next, activeFacets);
      }
    },
    [hasSearched, ing.items, query, runSearch, activeFacets],
  );

  const handleFacetToggle = useCallback(
    (id: string) => {
      const next = activeFacets.includes(id)
        ? activeFacets.filter((f) => f !== id)
        : [...activeFacets, id];
      setActiveFacets(next);
      runSearch(ing.items, query.trim(), preset, next);
    },
    [activeFacets, ing.items, query, preset, runSearch],
  );

  const handleFacetClear = useCallback(() => {
    setActiveFacets([]);
    runSearch(ing.items, query.trim(), preset, []);
  }, [ing.items, query, preset, runSearch]);

  const handleInteraction = useCallback(
    (recipeId: string, action: InteractionAction) => {
      if (action !== 'view' || !user?.id) return;
      fetch('/api/history/view', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recipeId }),
      }).catch(() => {});
    },
    [user?.id],
  );

  const fetchingId = useRef<string | null>(null);

  // Open recipe from HistoryScreen: fetch full recipe data from API
  const handleOpenFromHistory = useCallback(async (hr: HistoryRecipe) => {
    if (fetchingId.current === hr.id) return;
    fetchingId.current = hr.id;
    try {
      const res = await fetch(`/api/recipes/${hr.id}`);
      if (!res.ok) throw new Error('not found');
      const data = await res.json();
      setActiveRecipe({
        recipe: data,
        finalScore: 0,
        scores: { vector: 0, text: 0, ingredientMatch: 0, collaborative: 0, popularity: 0, metadata: 0 },
        explanation: { matchedIngredients: [], missingIngredients: [], matchRatio: '0/0', cfSignal: null, popularityNote: '' },
      });
    } catch {
      // fallback: open modal with basic info so user isn't left with nothing
      setActiveRecipe({
        recipe: {
          _id: { toString: () => hr.id } as never,
          title: hr.name,
          ingredients: [],
          cuisine: [hr.tag],
          flavorProfile: [],
          tags: [hr.en],
          instructions: [],
          imageUrl: hr.imageUrl ?? null,
          sourceUrl: null,
          prepTime: null,
          cookTime: null,
          totalTime: hr.time,
          servings: null,
          yield: null,
          popularity: 0,
          rating: { avg: hr.rating, count: 0 },
          nutrition: null,
          createdAt: new Date(),
        },
        finalScore: 0,
        scores: { vector: 0, text: 0, ingredientMatch: 0, collaborative: 0, popularity: 0, metadata: 0 },
        explanation: { matchedIngredients: [], missingIngredients: [], matchRatio: '0/0', cfSignal: null, popularityNote: '' },
      });
    } finally {
      fetchingId.current = null;
    }
  }, []);

  const feed = mode === 'trending' ? trending : results;

  return (
    <div
      style={{
        minHeight: '100vh',
        background: 'var(--page)',
        color: 'var(--foreground)',
        fontFamily: 'var(--font-sans-pro)',
      }}
    >
      <AppHeader view={view} onNavigate={navigate} />

      {view === 'history' ? (
        <HistoryScreen onBack={() => navigate('home')} onOpenRecipe={handleOpenFromHistory} />
      ) : (
        <>
          <Hero copy={copy} />
          <SearchBar ing={ing} query={query} onQueryChange={setQuery} copy={copy} onSearch={handleSearch} />
          <ModeToggle
            mode={mode}
            onChange={setMode}
            hasSearched={hasSearched}
            copy={copy}
            preset={preset}
            onPresetChange={handlePresetChange}
          />
          <Feed
            mode={mode}
            feed={feed}
            ingredients={ing.items}
            query={query}
            isPending={isPending}
            error={error}
            copy={copy}
            trendingTitle={trendingSlot ? TRENDING_TITLE_BY_SLOT[trendingSlot] : undefined}
            facets={facets}
            activeFacets={activeFacets}
            onFacetToggle={handleFacetToggle}
            onFacetClear={handleFacetClear}
            onCardClick={setActiveRecipe}
            onRetry={hasSearched ? handleSearch : undefined}
          />
        </>
      )}

      <AppFooter />

      <RecipeModal
        recipe={activeRecipe}
        ingredients={ing.items}
        onClose={() => setActiveRecipe(null)}
        onInteraction={handleInteraction}
      />

      <OnboardingSurveyModal />

      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: .5; }
        }
      `}</style>
    </div>
  );
}

export function FridgeMindHome() {
  const { user, loading } = useAuth();
  const sessionKey = loading ? 'loading' : (user?.id ?? 'guest');
  return (
    <HistoryProvider>
      <FridgeMindHomeInner key={sessionKey} />
    </HistoryProvider>
  );
}

'use client';

import { useState, useCallback, useEffect, useMemo } from 'react';
import { HistoryEntry, HistoryHook, HistoryRecipe, HistoryAction } from '@/types/index';

type RawEntry = Omit<HistoryEntry, 'time'> & { time: string };

function parseEntries(raw: RawEntry[]): HistoryEntry[] {
  return raw.map((e) => ({ ...e, time: new Date(e.time) }));
}

export function useHistory(userId?: string | null): HistoryHook {
  const [history, setHistory] = useState<HistoryEntry[]>([]);

  const refetch = useCallback((signal?: AbortSignal) => {
    fetch('/api/history', { signal })
      .then((r) => (r.ok ? r.json() : { entries: [] }))
      .then(({ entries }: { entries: RawEntry[] }) => setHistory(parseEntries(entries)))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!userId) return;
    const ctrl = new AbortController();
    refetch(ctrl.signal);
    return () => ctrl.abort();
  }, [userId, refetch]);

  const activeHistory = useMemo(() => (userId ? history : []), [userId, history]);

  const isLiked = useCallback(
    (recipe: HistoryRecipe) =>
      activeHistory.some((e) => e.recipe.id === recipe.id && e.action === 'like'),
    [activeHistory],
  );

  const isSaved = useCallback(
    (recipe: HistoryRecipe) =>
      activeHistory.some((e) => e.recipe.id === recipe.id && e.action === 'save'),
    [activeHistory],
  );

  const cookCount = useCallback(
    (recipe: HistoryRecipe) =>
      activeHistory.filter((e) => e.recipe.id === recipe.id && e.action === 'cook').length,
    [activeHistory],
  );

  const optimisticToggle = useCallback(
    (recipe: HistoryRecipe, action: Extract<HistoryAction, 'like' | 'save'>) => {
      setHistory((prev) => {
        const existing = prev.find(
          (e) => e.recipe.id === recipe.id && e.action === action,
        );
        if (existing) return prev.filter((e) => e !== existing);
        return [
          {
            uid: `${recipe.id}-${action}-${Date.now()}`,
            recipe,
            action,
            note: null,
            time: new Date(),
          },
          ...prev,
        ];
      });
    },
    [],
  );

  const toggleLike = useCallback(
    (recipe: HistoryRecipe) => {
      optimisticToggle(recipe, 'like');
      fetch('/api/history/like', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recipeId: recipe.id, recipe }),
      })
        .then((r) => { if (!r.ok) refetch(); })
        .catch(() => refetch());
    },
    [optimisticToggle, refetch],
  );

  const toggleSave = useCallback(
    (recipe: HistoryRecipe) => {
      optimisticToggle(recipe, 'save');
      fetch('/api/history/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recipeId: recipe.id, recipe }),
      })
        .then((r) => { if (!r.ok) refetch(); })
        .catch(() => refetch());
    },
    [optimisticToggle, refetch],
  );

  const addCook = useCallback(
    (recipe: HistoryRecipe, note?: string) => {
      const total =
        history.filter((e) => e.recipe.id === recipe.id && e.action === 'cook').length + 1;
      const resolvedNote = note ?? `Nấu lại lần thứ ${total}`;
      // Optimistic insert
      setHistory((prev) => [
        {
          uid: `${recipe.id}-cook-${Date.now()}`,
          recipe,
          action: 'cook',
          note: resolvedNote,
          time: new Date(),
        },
        ...prev,
      ]);
      fetch('/api/history/cook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recipeId: recipe.id, recipe, note }),
      })
        .then((r) => { if (!r.ok) refetch(); })
        .catch(() => refetch());
    },
    [history, refetch],
  );

  return { history: activeHistory, isLiked, isSaved, cookCount, toggleLike, toggleSave, addCook };
}

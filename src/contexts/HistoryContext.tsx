'use client';

import { createContext, useContext, ReactNode } from 'react';
import { useHistory } from '@/hooks/useHistory';
import { useAuth } from '@/contexts/AuthContext';
import { HistoryHook, HistoryRecipe, RecommendResult } from '@/types/index';

// ── Recipe color derivation (mirrors RecipeCard / RecipeModal logic) ──────────
const CUISINE_TO_COLOR: Record<string, string> = {
  Vietnamese: 'rust',
  Chinese: 'ocean',
  Japanese: 'ocean',
  Italian: 'tomato',
  Indian: 'sun',
  Thai: 'spring',
  Mexican: 'tomato',
  American: 'sun',
  French: 'spring',
};

function getDifficulty(totalTime: number | null): string {
  if (!totalTime) return 'Trung bình';
  if (totalTime <= 15) return 'Dễ';
  if (totalTime <= 45) return 'Trung bình';
  return 'Khó';
}

export function toHistoryRecipe(result: RecommendResult): HistoryRecipe {
  const r = result.recipe;
  const colorKey =
    (r.cuisine ?? []).map((c) => CUISINE_TO_COLOR[c]).find(Boolean) ?? 'tomato';
  return {
    id: r._id.toString(),
    name: r.title,
    en: r.tags?.[0] ?? '',
    time: r.totalTime,
    diff: getDifficulty(r.totalTime),
    rating: r.rating?.avg ?? 0,
    color: colorKey,
    tag: r.cuisine?.[0] ?? r.tags?.[0] ?? 'Bữa chính',
    imageUrl: r.imageUrl,
  };
}

// ── Context ───────────────────────────────────────────────────────────────────

const HistoryContext = createContext<HistoryHook | null>(null);

export function HistoryProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const hist = useHistory(user?.id);
  return <HistoryContext.Provider value={hist}>{children}</HistoryContext.Provider>;
}

export function useHistoryContext(): HistoryHook {
  const ctx = useContext(HistoryContext);
  if (!ctx) throw new Error('useHistoryContext must be used inside <HistoryProvider>');
  return ctx;
}

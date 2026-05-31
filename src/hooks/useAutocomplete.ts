'use client';

import { useEffect, useState } from 'react';
import type { AutocompleteKind, AutocompleteSuggestion } from '@/app/api/search/autocomplete/route';

const DEBOUNCE_MS = 180;
const MIN_LENGTH = 2;

interface UseAutocompleteOptions {
  q: string;
  kind: AutocompleteKind;
  enabled?: boolean;
  limit?: number;
}

export interface UseAutocompleteReturn {
  suggestions: AutocompleteSuggestion[];
  loading: boolean;
}

export function useAutocomplete({
  q,
  kind,
  enabled = true,
  limit = 8,
}: UseAutocompleteOptions): UseAutocompleteReturn {
  const [suggestions, setSuggestions] = useState<AutocompleteSuggestion[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const trimmed = q.trim();
    if (!enabled || trimmed.length < MIN_LENGTH) {
      setSuggestions([]);
      setLoading(false);
      return;
    }

    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch('/api/search/autocomplete', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ q: trimmed, kind, limit }),
          signal: ctrl.signal,
        });
        if (!res.ok) {
          setSuggestions([]);
          return;
        }
        const data = await res.json();
        setSuggestions(data.suggestions ?? []);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setSuggestions([]);
      } finally {
        setLoading(false);
      }
    }, DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [q, kind, enabled, limit]);

  return { suggestions, loading };
}

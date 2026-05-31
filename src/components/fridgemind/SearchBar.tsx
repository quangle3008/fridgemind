'use client';

import { useState, useRef, useEffect, useCallback, KeyboardEvent } from 'react';
import { Plus, Search, X } from 'lucide-react';
import { CopyStrings, SUGGEST_POOL } from '@/lib/copy';
import { UseIngredientsReturn } from '@/hooks/useIngredients';
import { useAutocomplete } from '@/hooks/useAutocomplete';
import { FieldTypeBadge } from '@/components/fridgemind/FieldTypeBadge';
import { AutocompleteDropdown } from '@/components/fridgemind/AutocompleteDropdown';
import type { AutocompleteSuggestion } from '@/app/api/search/autocomplete/route';

interface SearchBarProps {
  ing: UseIngredientsReturn;
  query: string;
  onQueryChange: (v: string) => void;
  copy: CopyStrings;
  accent?: string;
  onSearch: () => void;
}

export function SearchBar({ ing, query, onQueryChange, copy, accent = 'var(--brand)', onSearch }: SearchBarProps) {
  const suggestions = SUGGEST_POOL.filter((s) => !ing.items.includes(s)).slice(0, 8);

  return (
    <div style={{ maxWidth: 880, margin: '0 auto', padding: '0 32px' }}>
      <div
        style={{
          background: 'var(--card, #fff)',
          border: '2px solid var(--foreground)',
          borderRadius: 28,
          boxShadow: '0 1px 0 rgba(0,0,0,.02), 0 16px 40px rgba(124,45,18,.10)',
          overflow: 'visible',
          position: 'relative',
        }}
      >
        {/* Row 1 — VECTOR */}
        <VectorRow ing={ing} copy={copy} accent={accent} />

        {/* Divider + glyph */}
        <div style={{ position: 'relative', height: 1, margin: '0 18px', background: 'var(--border-soft, #F0EAE0)' }}>
          <div
            style={{
              position: 'absolute',
              left: 122,
              top: '50%',
              transform: 'translate(-50%, -50%)',
              width: 22,
              height: 22,
              borderRadius: 999,
              background: '#fff',
              border: '1.5px solid var(--border-soft, #F0EAE0)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontFamily: 'var(--font-mono)',
              fontSize: 13,
              fontWeight: 700,
              color: 'var(--muted-foreground)',
              lineHeight: 1,
            }}
          >
            +
          </div>
        </div>

        {/* Row 2 — FULL-TEXT */}
        <FullTextRow
          query={query}
          onQueryChange={onQueryChange}
          copy={copy}
          accent={accent}
          onSearch={onSearch}
        />
      </div>

      {/* Combine hint */}
      <div
        style={{
          textAlign: 'center',
          marginTop: 12,
          fontFamily: 'var(--font-mono)',
          fontSize: 10.5,
          letterSpacing: '0.08em',
          color: 'var(--muted-foreground)',
          whiteSpace: 'nowrap',
        }}
      >
        <b style={{ color: 'var(--foreground)' }}>Vector</b>
        <b style={{ color: 'var(--brand)' }}> ＋ </b>
        <b style={{ color: 'var(--brand)' }}>Full-text</b>
        <span> · {copy.combineHint}</span>
      </div>

      {/* Chip strip */}
      {ing.items.length > 0 && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            marginTop: 14,
            flexWrap: 'wrap',
            justifyContent: 'center',
          }}
        >
          <span
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: 10,
              color: 'var(--muted-foreground)',
              letterSpacing: '0.15em',
              textTransform: 'uppercase',
              whiteSpace: 'nowrap',
            }}
          >
            {copy.chipsLabel} · {ing.items.length}
          </span>
          {ing.items.map((x) => (
            <button
              key={x}
              onClick={() => ing.remove(x)}
              style={{
                fontFamily: 'var(--font-sans-pro)',
                fontSize: 13,
                fontWeight: 600,
                background: '#fff',
                color: 'var(--foreground)',
                border: '1.5px solid var(--foreground)',
                padding: '4px 10px 4px 12px',
                borderRadius: 999,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                boxShadow: '2px 2px 0 var(--foreground)',
                whiteSpace: 'nowrap',
              }}
            >
              {x}
              <X size={11} strokeWidth={2.5} />
            </button>
          ))}
        </div>
      )}

      {/* Quick-add row */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          marginTop: 12,
          flexWrap: 'wrap',
          justifyContent: 'center',
        }}
      >
        <span
          style={{
            fontFamily: 'var(--font-mono)',
            fontSize: 10,
            color: 'var(--muted-foreground)',
            letterSpacing: '0.15em',
            textTransform: 'uppercase',
            whiteSpace: 'nowrap',
          }}
        >
          {copy.quickAdd}:
        </span>
        {suggestions.map((s) => (
          <button
            key={s}
            onClick={() => ing.add(s)}
            style={{
              fontFamily: 'var(--font-sans-pro)',
              fontSize: 12,
              fontWeight: 500,
              background: 'transparent',
              color: 'var(--muted-foreground)',
              border: '1px dashed var(--border)',
              padding: '3px 9px',
              borderRadius: 999,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 3,
              whiteSpace: 'nowrap',
            }}
          >
            + {s}
          </button>
        ))}
      </div>
    </div>
  );
}

// ── Row 1: VECTOR (ingredient autocomplete → add chip) ───────────────────────

function VectorRow({
  ing,
  copy,
  accent,
}: {
  ing: UseIngredientsReturn;
  copy: CopyStrings;
  accent: string;
}) {
  const [focused, setFocused] = useState(false);
  const [hi, setHi] = useState(-1);
  const { suggestions } = useAutocomplete({ q: ing.text, kind: 'ingredient', enabled: focused });
  const openDropdown = focused && suggestions.length > 0 && ing.text.trim().length >= 2;

  // Filter out already-added ingredients
  const filtered = suggestions.filter((s) => !ing.items.includes(s.label));

  useEffect(() => {
    setHi(filtered.length > 0 ? 0 : -1);
  }, [filtered.length]);

  const pick = useCallback(
    (s: AutocompleteSuggestion) => {
      ing.add(s.label);
      ing.setText('');
      setHi(-1);
    },
    [ing],
  );

  const onKeyDown = useCallback(
    (e: KeyboardEvent<HTMLInputElement>) => {
      if (openDropdown) {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          setHi((i) => (i + 1) % filtered.length);
          return;
        }
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          setHi((i) => (i <= 0 ? filtered.length - 1 : i - 1));
          return;
        }
        if (e.key === 'Enter' && hi >= 0 && hi < filtered.length) {
          e.preventDefault();
          pick(filtered[hi]);
          return;
        }
        if (e.key === 'Escape') {
          e.preventDefault();
          setFocused(false);
          return;
        }
      }
      // fallback to native ing.onKey (handles Enter/comma to add typed text as chip)
      ing.onKey(e);
    },
    [openDropdown, filtered, hi, pick, ing],
  );

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        padding: '12px 12px 12px 18px',
        position: 'relative',
      }}
    >
      <FieldTypeBadge kind="vector" label={copy.ingFieldLabel} accent={accent} />
      <div style={{ flex: 1, minWidth: 0, position: 'relative' }}>
        <input
          value={ing.text}
          onChange={(e) => ing.setText(e.target.value)}
          onKeyDown={onKeyDown}
          onFocus={() => setFocused(true)}
          onBlur={() => setTimeout(() => setFocused(false), 150)}
          placeholder={copy.placeholder}
          style={inputStyle}
        />
        <AutocompleteDropdown
          open={openDropdown}
          suggestions={filtered}
          highlightIndex={hi}
          onPick={pick}
          onHover={setHi}
          query={ing.text}
        />
      </div>
      <button
        onClick={() => ing.add(ing.text)}
        style={addBtnStyle}
      >
        <Plus size={15} strokeWidth={2.5} />
        {copy.addBtn}
      </button>
    </div>
  );
}

// ── Row 2: FULL-TEXT (recipe autocomplete → set query + auto-search) ─────────

function FullTextRow({
  query,
  onQueryChange,
  copy,
  accent,
  onSearch,
}: {
  query: string;
  onQueryChange: (v: string) => void;
  copy: CopyStrings;
  accent: string;
  onSearch: () => void;
}) {
  const [focused, setFocused] = useState(false);
  const [hi, setHi] = useState(-1);
  const justPickedRef = useRef(false);
  const { suggestions } = useAutocomplete({
    q: query,
    kind: 'recipe',
    enabled: focused && !justPickedRef.current,
  });
  const openDropdown = focused && suggestions.length > 0 && query.trim().length >= 2 && !justPickedRef.current;

  useEffect(() => {
    setHi(suggestions.length > 0 ? 0 : -1);
  }, [suggestions.length]);

  const pick = useCallback(
    (s: AutocompleteSuggestion) => {
      justPickedRef.current = true;
      onQueryChange(s.label);
      setHi(-1);
      // Wait one tick so the parent state propagates, then trigger search
      setTimeout(() => {
        onSearch();
        justPickedRef.current = false;
      }, 0);
    },
    [onQueryChange, onSearch],
  );

  const onKeyDown = useCallback(
    (e: KeyboardEvent<HTMLInputElement>) => {
      if (openDropdown) {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          setHi((i) => (i + 1) % suggestions.length);
          return;
        }
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          setHi((i) => (i <= 0 ? suggestions.length - 1 : i - 1));
          return;
        }
        if (e.key === 'Enter') {
          e.preventDefault();
          if (hi >= 0 && hi < suggestions.length) pick(suggestions[hi]);
          else onSearch();
          return;
        }
        if (e.key === 'Escape') {
          e.preventDefault();
          setFocused(false);
          return;
        }
      }
      if (e.key === 'Enter') onSearch();
    },
    [openDropdown, suggestions, hi, pick, onSearch],
  );

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        padding: '12px 12px 12px 18px',
        position: 'relative',
      }}
    >
      <FieldTypeBadge kind="text" label={copy.ftFieldLabel} accent={accent} />
      <div style={{ flex: 1, minWidth: 0, position: 'relative' }}>
        <input
          value={query}
          onChange={(e) => {
            justPickedRef.current = false;
            onQueryChange(e.target.value);
          }}
          onKeyDown={onKeyDown}
          onFocus={() => setFocused(true)}
          onBlur={() => setTimeout(() => setFocused(false), 150)}
          placeholder={copy.ftPlaceholder}
          style={inputStyle}
        />
        <AutocompleteDropdown
          open={openDropdown}
          suggestions={suggestions}
          highlightIndex={hi}
          onPick={pick}
          onHover={setHi}
          query={query}
        />
      </div>
      {query && (
        <button
          onClick={() => onQueryChange('')}
          aria-label="Xoá từ khoá"
          style={{
            background: 'transparent',
            border: 'none',
            color: 'var(--muted-foreground)',
            cursor: 'pointer',
            padding: 6,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <X size={16} strokeWidth={2.5} />
        </button>
      )}
      <button onClick={onSearch} style={searchBtnStyle}>
        <Search size={16} strokeWidth={2.5} />
        {copy.searchBtn}
      </button>
    </div>
  );
}

const inputStyle: React.CSSProperties = {
  width: '100%',
  fontFamily: 'var(--font-sans-pro)',
  fontSize: 17,
  fontWeight: 500,
  background: 'transparent',
  border: 'none',
  outline: 'none',
  color: 'var(--foreground)',
  padding: '6px 2px',
};

const addBtnStyle: React.CSSProperties = {
  background: 'var(--cream)',
  color: 'var(--foreground)',
  border: '1.5px solid var(--border)',
  padding: '9px 15px',
  borderRadius: 999,
  fontFamily: 'var(--font-sans-pro)',
  fontWeight: 700,
  fontSize: 14,
  cursor: 'pointer',
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
  flexShrink: 0,
  whiteSpace: 'nowrap',
};

const searchBtnStyle: React.CSSProperties = {
  background: 'var(--brand)',
  color: '#fff',
  border: 'none',
  padding: '11px 22px',
  borderRadius: 999,
  fontFamily: 'var(--font-display)',
  fontWeight: 700,
  fontSize: 15,
  cursor: 'pointer',
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
  flexShrink: 0,
  boxShadow: '0 4px 12px rgba(234,88,12,.4)',
  whiteSpace: 'nowrap',
};

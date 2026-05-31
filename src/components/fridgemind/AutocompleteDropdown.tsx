'use client';

import { useEffect, useRef } from 'react';
import type { AutocompleteSuggestion } from '@/app/api/search/autocomplete/route';

interface AutocompleteDropdownProps {
  open: boolean;
  suggestions: AutocompleteSuggestion[];
  highlightIndex: number;
  onPick: (s: AutocompleteSuggestion) => void;
  onHover: (i: number) => void;
  query: string;
}

export function AutocompleteDropdown({
  open,
  suggestions,
  highlightIndex,
  onPick,
  onHover,
  query,
}: AutocompleteDropdownProps) {
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open || highlightIndex < 0) return;
    const el = listRef.current?.querySelector<HTMLElement>(`[data-i="${highlightIndex}"]`);
    el?.scrollIntoView({ block: 'nearest' });
  }, [open, highlightIndex]);

  if (!open || suggestions.length === 0) return null;

  return (
    <div
      ref={listRef}
      role="listbox"
      style={{
        position: 'absolute',
        top: 'calc(100% + 6px)',
        left: 0,
        right: 0,
        background: '#fff',
        border: '1.5px solid var(--foreground)',
        borderRadius: 18,
        boxShadow: '0 8px 28px rgba(124,45,18,.14)',
        padding: 6,
        zIndex: 30,
        maxHeight: 360,
        overflowY: 'auto',
      }}
    >
      {suggestions.map((s, i) => (
        <button
          key={`${s.id}-${i}`}
          type="button"
          data-i={i}
          role="option"
          aria-selected={i === highlightIndex}
          onMouseDown={(e) => {
            e.preventDefault();
            onPick(s);
          }}
          onMouseEnter={() => onHover(i)}
          style={{
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            padding: '10px 14px',
            border: 'none',
            background: i === highlightIndex ? 'var(--cream)' : 'transparent',
            borderRadius: 12,
            cursor: 'pointer',
            textAlign: 'left',
            fontFamily: 'var(--font-sans-pro)',
          }}
        >
          <span
            style={{
              fontSize: 14,
              fontWeight: 600,
              color: 'var(--foreground)',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              flex: 1,
              minWidth: 0,
            }}
            dangerouslySetInnerHTML={{ __html: highlightMatch(s.label, query) }}
          />
          {s.sub && (
            <span
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: 10.5,
                color: 'var(--muted-foreground)',
                whiteSpace: 'nowrap',
                flexShrink: 0,
              }}
            >
              {s.sub}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

function highlightMatch(label: string, query: string): string {
  const q = query.trim();
  if (!q) return escapeHtml(label);
  const tokens = q.split(/\s+/).filter((t) => t.length >= 2);
  if (tokens.length === 0) return escapeHtml(label);
  const escaped = tokens.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  const re = new RegExp(`(${escaped})`, 'gi');
  return escapeHtml(label).replace(re, '<mark style="background:#FEF3C7;color:inherit;padding:0 2px;border-radius:3px;">$1</mark>');
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
}

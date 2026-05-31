'use client';

import type { FacetCount } from '@/types/index';

interface FacetsBarProps {
  cuisine: FacetCount[];
  activeCuisine: string[];
  onToggle: (id: string) => void;
  onClear: () => void;
}

export function FacetsBar({ cuisine, activeCuisine, onToggle, onClear }: FacetsBarProps) {
  if (cuisine.length === 0) return null;

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        flexWrap: 'wrap',
        padding: '0 0 20px',
      }}
    >
      <span
        style={{
          fontFamily: 'var(--font-mono)',
          fontSize: 10,
          letterSpacing: '0.12em',
          textTransform: 'uppercase',
          color: 'var(--muted-foreground)',
          whiteSpace: 'nowrap',
          flexShrink: 0,
        }}
      >
        Lọc theo
      </span>

      {cuisine.map((f) => {
        const active = activeCuisine.includes(f.id);
        return (
          <button
            key={f.id}
            onClick={() => onToggle(f.id)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              padding: '5px 12px',
              borderRadius: 999,
              border: `1.5px solid ${active ? 'var(--foreground)' : 'var(--border)'}`,
              background: active ? 'var(--foreground)' : 'transparent',
              color: active ? 'var(--page)' : 'var(--foreground)',
              fontFamily: 'var(--font-sans-pro)',
              fontSize: 12,
              fontWeight: 600,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              transition: 'all .12s',
            }}
          >
            {f.id}
            <span
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: 10,
                opacity: 0.65,
              }}
            >
              {f.count}
            </span>
          </button>
        );
      })}

      {activeCuisine.length > 0 && (
        <button
          onClick={onClear}
          style={{
            padding: '5px 10px',
            borderRadius: 999,
            border: '1px dashed var(--border)',
            background: 'transparent',
            color: 'var(--muted-foreground)',
            fontFamily: 'var(--font-mono)',
            fontSize: 10,
            cursor: 'pointer',
            letterSpacing: '0.05em',
            whiteSpace: 'nowrap',
          }}
        >
          xoá lọc ×
        </button>
      )}
    </div>
  );
}

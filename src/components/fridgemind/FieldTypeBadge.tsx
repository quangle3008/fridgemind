'use client';

import { Type } from 'lucide-react';

interface FieldTypeBadgeProps {
  kind: 'vector' | 'text';
  label: string;
  accent?: string;
}

export function FieldTypeBadge({ kind, label, accent = 'var(--brand)' }: FieldTypeBadgeProps) {
  const isVector = kind === 'vector';
  const kicker = isVector ? 'VECTOR' : 'FULL-TEXT';
  const iconBoxBg = isVector ? 'var(--foreground)' : `color-mix(in srgb, ${accent} 12%, white)`;
  const iconColor = isVector ? 'var(--page)' : accent;
  const kickerColor = isVector ? 'var(--foreground)' : accent;

  return (
    <div
      style={{
        flexShrink: 0,
        minWidth: 132,
        paddingRight: 14,
        borderRight: '1.5px solid var(--border-soft, #F0EAE0)',
        display: 'flex',
        alignItems: 'center',
        gap: 10,
      }}
    >
      <div
        style={{
          width: 34,
          height: 34,
          borderRadius: 10,
          background: iconBoxBg,
          color: iconColor,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        {isVector ? <VectorIcon /> : <Type size={18} strokeWidth={2.5} />}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
        <span
          style={{
            fontFamily: 'var(--font-mono)',
            fontSize: 9,
            fontWeight: 600,
            letterSpacing: '0.14em',
            textTransform: 'uppercase',
            color: kickerColor,
            whiteSpace: 'nowrap',
            lineHeight: 1,
          }}
        >
          {kicker}
        </span>
        <span
          style={{
            fontFamily: 'var(--font-sans-pro)',
            fontSize: 13,
            fontWeight: 600,
            color: 'var(--muted-foreground)',
            whiteSpace: 'nowrap',
            lineHeight: 1.2,
          }}
        >
          {label}
        </span>
      </div>
    </div>
  );
}

function VectorIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="5" cy="6" r="1.5" />
      <circle cx="12" cy="4" r="1.5" />
      <circle cx="19" cy="9" r="1.5" />
      <circle cx="8" cy="15" r="1.5" />
      <circle cx="17" cy="18" r="1.5" />
      <line x1="5" y1="6" x2="12" y2="4" />
      <line x1="12" y1="4" x2="19" y2="9" />
      <line x1="5" y1="6" x2="8" y2="15" />
      <line x1="19" y1="9" x2="17" y2="18" />
      <line x1="8" y1="15" x2="17" y2="18" />
    </svg>
  );
}

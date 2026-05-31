'use client';

import { useState } from 'react';
import { CopyStrings } from '@/lib/copy';
import { ScoringPreset, SCORING_PRESETS } from '@/types/index';

export type FeedMode = 'trending' | 'results';

interface ModeToggleProps {
  mode: FeedMode;
  onChange: (mode: FeedMode) => void;
  hasSearched: boolean;
  copy: CopyStrings;
  preset: ScoringPreset;
  onPresetChange: (preset: ScoringPreset) => void;
}

const PRESET_ORDER: ScoringPreset[] = ['familiar', 'balanced', 'adventurous'];

export function ModeToggle({ mode, onChange, hasSearched, copy, preset, onPresetChange }: ModeToggleProps) {
  // local index chỉ để render slider mượt, không trigger fetch
  const [dragIndex, setDragIndex] = useState(() => PRESET_ORDER.indexOf(preset));

  // sync lại khi preset thay đổi từ ngoài (store-prev-prop pattern)
  const [prevPreset, setPrevPreset] = useState(preset);
  if (prevPreset !== preset) {
    setPrevPreset(preset);
    setDragIndex(PRESET_ORDER.indexOf(preset));
  }
  const opts: { id: FeedMode; label: string; icon: 'flame' | 'list'; needSearch?: boolean }[] = [
    { id: 'trending', label: copy.trendingBtn, icon: 'flame' },
    { id: 'results', label: copy.resultsBtn, icon: 'list', needSearch: true },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, marginTop: 28 }}>
      {/* Tab toggle */}
      <div
        style={{
          display: 'inline-flex',
          gap: 4,
          padding: 4,
          background: '#fff',
          border: '1.5px solid var(--border)',
          borderRadius: 999,
          boxShadow: '0 2px 8px rgba(124,45,18,.06)',
        }}
      >
        {opts.map((o) => {
          const active = mode === o.id;
          const disabled = Boolean(o.needSearch) && !hasSearched;

          return (
            <button
              key={o.id}
              onClick={() => !disabled && onChange(o.id)}
              disabled={disabled}
              style={{
                fontFamily: 'var(--font-sans-pro)',
                fontWeight: 700,
                fontSize: 14,
                background: active ? 'var(--foreground)' : 'transparent',
                color: active ? 'var(--page)' : disabled ? '#D6D3D1' : 'var(--foreground)',
                border: 'none',
                padding: '9px 18px',
                borderRadius: 999,
                cursor: disabled ? 'not-allowed' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                transition: 'all .18s',
                whiteSpace: 'nowrap',
              }}
            >
              {o.icon === 'flame' ? (
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill={active ? 'var(--brand)' : 'none'}
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
                </svg>
              ) : (
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                >
                  <line x1="8" y1="6" x2="21" y2="6" />
                  <line x1="8" y1="12" x2="21" y2="12" />
                  <line x1="8" y1="18" x2="21" y2="18" />
                  <line x1="3" y1="6" x2="3.01" y2="6" />
                  <line x1="3" y1="12" x2="3.01" y2="12" />
                  <line x1="3" y1="18" x2="3.01" y2="18" />
                </svg>
              )}
              {o.label}
            </button>
          );
        })}
      </div>

      {/* Preset selector — always visible, disabled on trending tab */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 8,
          opacity: mode !== 'results' ? 0.45 : 1,
          pointerEvents: mode !== 'results' ? 'none' : 'auto',
          transition: 'opacity .2s',
        }}
      >
        <span
          style={{
            fontFamily: 'var(--font-mono)',
            fontSize: 10,
            fontWeight: 600,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            color: 'var(--muted-foreground)',
          }}
        >
          Hôm nay bạn muốn ăn gì?
        </span>

        {/* Slider */}
        <div style={{ width: 280 }}>
          <input
            type="range"
            min={0}
            max={2}
            step={1}
            value={dragIndex}
            onChange={(e) => setDragIndex(Number(e.target.value))}
            onPointerUp={(e) => onPresetChange(PRESET_ORDER[Number((e.target as HTMLInputElement).value)])}
            style={{ width: '100%', cursor: 'pointer' }}
            className="preset-slider"
          />
          {/* Labels dưới 3 vùng */}
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6 }}>
            {PRESET_ORDER.map((id, i) => {
              const cfg = SCORING_PRESETS[id];
              const active = dragIndex === i;
              return (
                <span
                  key={id}
                  style={{
                    fontFamily: 'var(--font-sans-pro)',
                    fontSize: 12,
                    fontWeight: active ? 700 : 400,
                    color: active ? 'var(--brand)' : 'var(--muted-foreground)',
                    transition: 'all .15s',
                    userSelect: 'none',
                  }}
                >
                  {cfg.emoji} {cfg.label}
                </span>
              );
            })}
          </div>
        </div>
      </div>

      <style>{`
        .preset-slider {
          -webkit-appearance: none;
          appearance: none;
          height: 4px;
          border-radius: 999px;
          background: var(--border);
          outline: none;
        }
        .preset-slider::-webkit-slider-thumb {
          -webkit-appearance: none;
          appearance: none;
          width: 20px;
          height: 20px;
          border-radius: 50%;
          background: var(--brand);
          cursor: pointer;
          border: 3px solid #fff;
          box-shadow: 0 0 0 1.5px var(--brand), 0 2px 6px rgba(234,88,12,.3);
          transition: box-shadow .15s;
        }
        .preset-slider::-webkit-slider-thumb:hover {
          box-shadow: 0 0 0 3px rgba(234,88,12,.2), 0 2px 8px rgba(234,88,12,.4);
        }
        .preset-slider::-moz-range-thumb {
          width: 20px;
          height: 20px;
          border-radius: 50%;
          background: var(--brand);
          cursor: pointer;
          border: 3px solid #fff;
          box-shadow: 0 0 0 1.5px var(--brand);
        }
      `}</style>
    </div>
  );
}

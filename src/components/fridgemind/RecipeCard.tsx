'use client';

import { useState } from 'react';
import Image from 'next/image';
import { RecommendResult, SearchHighlight } from '@/types/index';
import { CopyStrings } from '@/lib/copy';
import { useHistoryContext, toHistoryRecipe } from '@/contexts/HistoryContext';
import { useAuth } from '@/contexts/AuthContext';

const PLATE_COLORS: Record<string, { block: string; label: string }> = {
  tomato: { block: '#FFE5D6', label: '#7C2D12' },
  spring: { block: '#D9F0C1', label: '#365314' },
  sun:    { block: '#FEF3C7', label: '#78350F' },
  ocean:  { block: '#D9EBFA', label: '#1E40AF' },
  rust:   { block: '#FAD7C2', label: '#7C2D12' },
};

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

function getPlateColor(cuisine: string[]): { block: string; label: string } {
  for (const c of cuisine) {
    const key = CUISINE_TO_COLOR[c];
    if (key && PLATE_COLORS[key]) return PLATE_COLORS[key];
  }
  return PLATE_COLORS.tomato;
}

interface RecipeCardProps {
  result: RecommendResult;
  rank: number;
  copy?: CopyStrings;
  onClick?: (result: RecommendResult) => void;
}

function HighlightedTitle({ title, highlights }: { title: string; highlights?: SearchHighlight[] }) {
  const titleHL = highlights?.find((h) => h.path === 'title' && h.texts.some((t) => t.type === 'hit'));
  if (!titleHL) return <>{title}</>;
  return (
    <>
      {titleHL.texts.map((t, i) =>
        t.type === 'hit' ? (
          <mark
            key={i}
            style={{
              background: 'var(--brand)',
              color: '#fff',
              borderRadius: 3,
              padding: '0 2px',
              fontStyle: 'normal',
            }}
          >
            {t.value}
          </mark>
        ) : (
          <span key={i}>{t.value}</span>
        )
      )}
    </>
  );
}

export function RecipeCard({ result, rank, copy, onClick }: RecipeCardProps) {
  const { recipe, finalScore, scores, explanation } = result;
  const [expanded, setExpanded] = useState(false);
  const [cookPulse, setCookPulse] = useState(false);

  const { user } = useAuth();
  const hist = useHistoryContext();
  const hr = toHistoryRecipe(result);
  const liked = hist.isLiked(hr);
  const saved = hist.isSaved(hr);
  const cooks = hist.cookCount(hr);

  const handleAction = (e: React.MouseEvent, action: 'like' | 'save' | 'cook') => {
    e.stopPropagation();
    if (!user) return;
    if (action === 'like') hist.toggleLike(hr);
    else if (action === 'save') hist.toggleSave(hr);
    else {
      hist.addCook(hr);
      setCookPulse(true);
      setTimeout(() => setCookPulse(false), 900);
    }
  };

  const c = getPlateColor(recipe.cuisine ?? []);
  const matchPct = Math.round(finalScore * 100);
  const difficulty = getDifficulty(recipe.totalTime);
  const whyLabel = copy?.why ?? 'Vì sao gợi món này';
  const missingLabel = copy?.missing ?? 'Thiếu';

  const titleWords = (recipe.title ?? '').split(' ').slice(0, 2).join(' ');

  const scoreBars = [
    {
      label: 'Khớp nguyên liệu',
      value: Math.round((scores.ingredientMatch ?? 0) * 100),
      color: '#16A34A',
    },
    {
      label: 'Tương đồng ngữ nghĩa',
      value: Math.round((scores.vector ?? 0) * 100),
      color: '#0EA5E9',
    },
    {
      label: 'Khớp từ khóa',
      value: Math.round((scores.text ?? 0) * 100),
      color: '#10B981',
    },
    {
      label: 'Cộng đồng thích',
      value: Math.round((scores.collaborative ?? 0) * 100),
      color: '#2563EB',
    },
    {
      label: 'Độ phổ biến',
      value: Math.round((scores.popularity ?? 0) * 100),
      color: '#A855F7',
    },
    {
      label: 'Hợp giờ ăn',
      value: Math.round((scores.metadata ?? 0) * 100),
      color: '#F59E0B',
    },
  ];

  return (
    <article
      style={{
        background: 'var(--card)',
        border: '1.5px solid var(--border)',
        borderRadius: 20,
        overflow: 'hidden',
        boxShadow: '0 1px 0 rgba(0,0,0,.02), 0 8px 24px rgba(124,45,18,.06)',
        display: 'flex',
        flexDirection: 'column',
        transition: 'transform .15s, box-shadow .15s',
        cursor: onClick ? 'pointer' : 'default',
      }}
      onClick={() => onClick?.(result)}
      onMouseEnter={(e) => {
        e.currentTarget.style.transform = 'translateY(-2px)';
        e.currentTarget.style.boxShadow =
          '0 1px 0 rgba(0,0,0,.02), 0 14px 32px rgba(124,45,18,.12)';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.transform = '';
        e.currentTarget.style.boxShadow =
          '0 1px 0 rgba(0,0,0,.02), 0 8px 24px rgba(124,45,18,.06)';
      }}
    >
      {/* Image plate */}
      <div
        style={{
          height: 180,
          position: 'relative',
          background: c.block,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        {recipe.imageUrl ? (
          <Image
            src={recipe.imageUrl}
            alt={recipe.title}
            fill
            style={{ objectFit: 'cover' }}
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
          />
        ) : (
          <div
            style={{
              width: 96,
              height: 96,
              borderRadius: '50%',
              background: '#fff',
              border: `2px dashed ${c.label}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: c.label,
              fontFamily: 'var(--font-mono)',
              fontSize: 10,
              letterSpacing: '0.1em',
              textAlign: 'center',
              lineHeight: 1.4,
              padding: 8,
            }}
          >
            [ ảnh<br />{titleWords} ]
          </div>
        )}

        {/* Rank badge */}
        <div
          style={{
            position: 'absolute',
            top: 12,
            left: 12,
            background: 'var(--foreground)',
            color: 'var(--page)',
            width: 32,
            height: 32,
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontFamily: 'var(--font-display)',
            fontWeight: 700,
            fontSize: 14,
            boxShadow: '0 2px 6px rgba(0,0,0,.18)',
            flexShrink: 0,
          }}
        >
          {rank}
        </div>

        {/* Match score badge */}
        <div
          style={{
            position: 'absolute',
            top: 12,
            right: 12,
            background: 'var(--brand)',
            color: '#fff',
            padding: '5px 12px',
            borderRadius: 999,
            fontFamily: 'var(--font-display)',
            fontWeight: 700,
            fontSize: 13,
            boxShadow: '0 2px 6px rgba(124,45,18,.25)',
            whiteSpace: 'nowrap',
          }}
        >
          {matchPct}
          <span style={{ fontSize: 10, opacity: 0.85 }}>%</span>
        </div>

        {/* Cuisine tag pill */}
        {recipe.cuisine?.[0] && (
          <div
            style={{
              position: 'absolute',
              bottom: 10,
              left: 10,
              background: '#fff',
              color: 'var(--foreground)',
              padding: '3px 9px',
              borderRadius: 999,
              fontFamily: 'var(--font-sans-pro)',
              fontWeight: 600,
              fontSize: 11,
              border: '1px solid var(--border)',
              whiteSpace: 'nowrap',
            }}
          >
            {recipe.cuisine[0]}
          </div>
        )}
      </div>

      {/* Card body */}
      <div
        style={{
          padding: '16px 18px 14px',
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
          flex: 1,
        }}
      >
        {/* Title block */}
        <div>
          <h3
            style={{
              fontFamily: 'var(--font-display)',
              fontWeight: 700,
              fontSize: 20,
              lineHeight: 1.1,
              letterSpacing: '-0.01em',
              margin: 0,
              color: 'var(--foreground)',
            }}
          >
            <HighlightedTitle title={recipe.title} highlights={explanation.highlights} />
          </h3>
          {explanation.popularityNote && (
            <div
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: 10,
                color: 'var(--muted-foreground)',
                marginTop: 2,
                letterSpacing: '0.02em',
              }}
            >
              {explanation.popularityNote}
            </div>
          )}
          <HighlightSnippet highlights={explanation.highlights} />
        </div>

        {/* Meta row */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 12,
            fontSize: 12,
            color: '#57534E',
            fontWeight: 500,
          }}
        >
          {recipe.totalTime != null && (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, whiteSpace: 'nowrap' }}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="9" />
                <polyline points="12 7 12 12 15 14" />
              </svg>
              {recipe.totalTime} phút
            </span>
          )}
          {recipe.rating?.avg != null && (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, whiteSpace: 'nowrap' }}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="#F59E0B" stroke="#F59E0B" strokeWidth="1.5" strokeLinejoin="round">
                <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
              </svg>
              {recipe.rating.avg.toFixed(1)}
              {recipe.rating.count != null && (
                <span style={{ color: 'var(--muted-foreground)', fontWeight: 400 }}>
                  ({recipe.rating.count.toLocaleString('vi-VN')})
                </span>
              )}
            </span>
          )}
          <span style={{ color: 'var(--muted-foreground)', whiteSpace: 'nowrap' }}>
            · {difficulty}
          </span>
        </div>

        {/* Ingredient match pills */}
        {(explanation.matchedIngredients.length > 0 ||
          explanation.missingIngredients.length > 0) && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
            {explanation.matchedIngredients.slice(0, 4).map((h) => (
              <span
                key={h}
                style={{
                  background: '#ECFDF5',
                  color: '#166534',
                  border: '1px solid #BBF7D0',
                  fontSize: 11,
                  fontWeight: 600,
                  padding: '2px 8px',
                  borderRadius: 6,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 3,
                  whiteSpace: 'nowrap',
                }}
              >
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                {h}
              </span>
            ))}
            {explanation.missingIngredients.length > 0 && (
              <span
                style={{
                  background: '#FEF3C7',
                  color: '#78350F',
                  border: '1px solid #FDE68A',
                  fontSize: 11,
                  fontWeight: 600,
                  padding: '2px 8px',
                  borderRadius: 6,
                  whiteSpace: 'nowrap',
                }}
              >
                {missingLabel} {explanation.missingIngredients.length}
              </span>
            )}
          </div>
        )}

        {/* Why toggle */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            setExpanded((x) => !x);
          }}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            background: 'transparent',
            border: 'none',
            padding: 0,
            cursor: 'pointer',
            color: 'var(--brand)',
            fontFamily: 'var(--font-sans-pro)',
            fontWeight: 600,
            fontSize: 12,
            alignSelf: 'flex-start',
            marginTop: 2,
          }}
        >
          {expanded ? '▾' : '▸'} {whyLabel}
        </button>

        {/* Expanded explanation */}
        {expanded && (
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: 'var(--page)',
              border: '1px solid var(--border-soft)',
              borderRadius: 10,
              padding: 12,
              fontSize: 12,
              color: '#44403C',
              lineHeight: 1.5,
            }}
          >
            {explanation.cfSignal && (
              <div style={{ marginBottom: 8 }}>{explanation.cfSignal}.</div>
            )}
            {scoreBars.map((s) => (
              <div
                key={s.label}
                style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}
              >
                <span style={{ width: 110, fontSize: 11, flexShrink: 0 }}>{s.label}</span>
                <div
                  style={{
                    flex: 1,
                    height: 5,
                    background: '#F5F0E8',
                    borderRadius: 999,
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      width: `${Math.min(100, Math.max(0, s.value))}%`,
                      height: '100%',
                      background: s.color,
                      borderRadius: 999,
                    }}
                  />
                </div>
                <span
                  style={{
                    width: 32,
                    textAlign: 'right',
                    fontFamily: 'var(--font-mono)',
                    fontSize: 11,
                    flexShrink: 0,
                  }}
                >
                  {s.value}%
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Like / Save / Cook actions */}
        <div style={{
          display: 'flex', gap: 6, marginTop: 'auto',
          paddingTop: 10, borderTop: '1px solid #F0EAE0',
        }}>
          {([
            { id: 'like' as const, label: liked ? 'Đã thích' : 'Thích',           active: liked,      pulse: false,      color: '#DC2626',
              icon: <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" /> },
            { id: 'save' as const, label: saved ? 'Đã lưu'   : 'Lưu',             active: saved,      pulse: false,      color: '#2563EB',
              icon: <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" /> },
            { id: 'cook' as const, label: cooks > 0 ? `Đã nấu·${cooks}` : 'Đã nấu', active: cooks > 0,  pulse: cookPulse,  color: '#16A34A',
              icon: <><polyline points="20 6 9 17 4 12" /><circle cx="12" cy="12" r="10" /></> },
          ].map((a) => (
            <button
              key={a.id}
              onClick={(e) => handleAction(e, a.id)}
              disabled={!user}
              title={!user ? 'Đăng nhập để sử dụng tính năng này' : undefined}
              style={{
                flex: 1,
                display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5,
                background: a.active ? `${a.color}18` : 'transparent',
                color: a.active ? a.color : '#57534E',
                border: `1.5px solid ${a.active ? `${a.color}88` : '#E7E0D8'}`,
                padding: '6px 8px', borderRadius: 10, cursor: user ? 'pointer' : 'not-allowed',
                fontFamily: 'var(--font-sans-pro)', fontWeight: 700, fontSize: 12,
                boxShadow: a.active ? `0 0 0 3px ${a.color}1F` : 'none',
                transform: a.pulse ? 'scale(1.08)' : 'scale(1)',
                transition: 'transform .15s',
                whiteSpace: 'nowrap',
                opacity: user ? 1 : 0.4,
              }}
            >
              <svg
                width="13" height="13" viewBox="0 0 24 24"
                fill={a.active && a.id !== 'cook' ? a.color : 'none'}
                stroke="currentColor" strokeWidth="2"
                strokeLinecap="round" strokeLinejoin="round"
              >
                {a.icon}
              </svg>
              {a.label}
            </button>
          )))}
        </div>

      </div>
    </article>
  );
}

const PATH_LABEL: Record<string, string> = {
  title: '',
  tags: 'tag',
  flavorProfile: 'vị',
};

function HighlightSnippet({ highlights }: { highlights?: SearchHighlight[] }) {
  if (!highlights?.length) return null;

  // Chỉ lấy các highlight không phải title (title đã hiển thị rồi), và có ít nhất 1 hit
  const relevant = highlights
    .filter((h) => h.path !== 'title' && h.texts.some((t) => t.type === 'hit'))
    .slice(0, 2);

  if (relevant.length === 0) return null;

  return (
    <div style={{ marginTop: 5, display: 'flex', flexWrap: 'wrap', gap: 4 }}>
      {relevant.map((h, i) => (
        <span
          key={i}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 3,
            background: '#FEF3C7',
            border: '1px solid #FDE68A',
            borderRadius: 6,
            padding: '2px 7px',
            fontFamily: 'var(--font-sans-pro)',
            fontSize: 11,
            color: '#78350F',
          }}
        >
          {PATH_LABEL[h.path] && (
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: 9, opacity: 0.7 }}>
              {PATH_LABEL[h.path]}:
            </span>
          )}
          {h.texts.map((t, j) =>
            t.type === 'hit' ? (
              <b key={j}>{t.value}</b>
            ) : null
          )}
        </span>
      ))}
    </div>
  );
}

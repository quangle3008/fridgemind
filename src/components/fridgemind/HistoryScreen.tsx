'use client';

import { useState, useMemo, useEffect, useRef } from 'react';
import { HistoryEntry, HistoryRecipe } from '@/types/index';
import { useHistoryContext } from '@/contexts/HistoryContext';

// ── Design tokens ─────────────────────────────────────────────────────────────
const INK    = '#1C1917';
const MUTED  = '#78716C';
const BORDER = '#E7E0D8';
const BORDER_SOFT = '#F0EAE0';
const CREAM  = '#FFF7E8';
const ACCENT = '#EA580C';

const DISPLAY = 'var(--font-display)';
const SANS    = 'var(--font-sans-pro)';
const MONO    = 'var(--font-mono)';

// ── Action style map ──────────────────────────────────────────────────────────
const ACTION_STYLE = {
  like: { label: 'Đã thích', color: '#DC2626', bg: '#FEF2F2', border: '#FECACA' },
  save: { label: 'Đã lưu',   color: '#2563EB', bg: '#EFF6FF', border: '#BFDBFE' },
  cook: { label: 'Đã nấu',   color: '#16A34A', bg: '#F0FDF4', border: '#BBF7D0' },
} as const;

// ── Color palette (thumbnail blocks) ─────────────────────────────────────────
const COLOR_MAP: Record<string, { block: string; label: string }> = {
  tomato: { block: '#FFE5D6', label: '#7C2D12' },
  spring: { block: '#D9F0C1', label: '#365314' },
  sun:    { block: '#FEF3C7', label: '#78350F' },
  ocean:  { block: '#D9EBFA', label: '#1E40AF' },
  rust:   { block: '#FAD7C2', label: '#7C2D12' },
};

// ── Date helpers ──────────────────────────────────────────────────────────────
function timeAgo(date: Date): string {
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1)  return 'vừa xong';
  if (mins < 60) return `${mins} phút trước`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24)  return `${hrs} giờ trước`;
  const days = Math.floor(hrs / 24);
  if (days < 7)  return `${days} ngày trước`;
  if (days < 30) return `${Math.floor(days / 7)} tuần trước`;
  return `${Math.floor(days / 30)} tháng trước`;
}

function timeOfDay(date: Date): string {
  const h = date.getHours();
  const m = date.getMinutes().toString().padStart(2, '0');
  return `${h}:${m}`;
}

interface DateGroup {
  key: string;
  label: string;
  sub: string;
}

function getDateGroup(date: Date): DateGroup {
  const now = new Date();
  const a = new Date(date); a.setHours(0, 0, 0, 0);
  const b = new Date(now);  b.setHours(0, 0, 0, 0);
  const diffDays = Math.round((b.getTime() - a.getTime()) / 86400000);
  const fmt = a.toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit' });
  if (diffDays === 0) return { key: 'today',     label: 'Hôm nay',   sub: fmt };
  if (diffDays === 1) return { key: 'yesterday', label: 'Hôm qua',   sub: fmt };
  if (diffDays < 7)   return { key: 'thisweek',  label: 'Tuần này',  sub: `${diffDays} ngày trước` };
  if (diffDays < 30)  return { key: 'thismonth', label: 'Tháng này', sub: `${Math.floor(diffDays / 7)} tuần trước` };
  return               { key: 'older',       label: 'Trước đó',  sub: `${Math.floor(diffDays / 30)} tháng trước` };
}

// ── SVG icons (feather-style, 24×24 viewBox) ─────────────────────────────────
function IconHeart({ size = 16, fill = 'none' }: { size?: number; fill?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
    </svg>
  );
}
function IconBookmark({ size = 16, fill = 'none' }: { size?: number; fill?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
    </svg>
  );
}
function IconCheck({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}
function IconRefresh({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="23 4 23 10 17 10" />
      <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
    </svg>
  );
}
function IconArrowRight({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="5" y1="12" x2="19" y2="12" />
      <polyline points="12 5 19 12 12 19" />
    </svg>
  );
}
function IconBack({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="19" y1="12" x2="5" y2="12" />
      <polyline points="12 19 5 12 12 5" />
    </svg>
  );
}
function IconInfo({ size = 13 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="16" x2="12" y2="12" />
      <line x1="12" y1="8" x2="12.01" y2="8" />
    </svg>
  );
}
function IconClock({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  );
}
function IconStar({ size = 11 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="#F59E0B" stroke="#F59E0B" strokeWidth="1.5">
      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
    </svg>
  );
}

function actionIcon(action: 'like' | 'save' | 'cook', size: number) {
  if (action === 'like') return <IconHeart size={size} fill="currentColor" />;
  if (action === 'save') return <IconBookmark size={size} fill="currentColor" />;
  return <IconCheck size={size} />;
}

// ── Stat card ─────────────────────────────────────────────────────────────────
interface StatCardProps {
  action: 'like' | 'save' | 'cook';
  count: number;
  active: boolean;
  onClick: () => void;
}

function StatCard({ action, count, active, onClick }: StatCardProps) {
  const s = ACTION_STYLE[action];
  return (
    <button
      onClick={onClick}
      style={{
        flex: 1,
        minWidth: 180,
        background: active ? s.color : '#fff',
        color: active ? '#fff' : INK,
        border: `1.5px solid ${active ? s.color : BORDER}`,
        borderRadius: 18,
        padding: '18px 20px',
        display: 'flex',
        alignItems: 'center',
        gap: 14,
        cursor: 'pointer',
        textAlign: 'left',
        fontFamily: SANS,
        boxShadow: active
          ? `0 8px 22px ${s.color}40`
          : '0 1px 0 rgba(0,0,0,.02), 0 6px 18px rgba(124,45,18,.05)',
        transition: 'all .18s',
      }}
    >
      <div style={{
        width: 48, height: 48, borderRadius: 14,
        background: active ? 'rgba(255,255,255,.18)' : s.bg,
        color: active ? '#fff' : s.color,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        flexShrink: 0,
      }}>
        {actionIcon(action, 22)}
      </div>
      <div style={{ flex: 1 }}>
        <div style={{
          fontFamily: MONO, fontSize: 10, letterSpacing: '.15em',
          textTransform: 'uppercase', opacity: active ? .85 : .55, marginBottom: 2,
        }}>
          {s.label}
        </div>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
          <span style={{
            fontFamily: DISPLAY, fontWeight: 800, fontSize: 36, lineHeight: 1, letterSpacing: '-.03em',
          }}>
            {count}
          </span>
          <span style={{ fontSize: 12, opacity: .7 }}>món</span>
        </div>
      </div>
    </button>
  );
}

// ── History row ───────────────────────────────────────────────────────────────
interface HistoryRowProps {
  entry: HistoryEntry;
  onOpen: (recipe: HistoryRecipe) => void;
  onRepeat: (recipe: HistoryRecipe) => void;
}

function HistoryRow({ entry, onOpen, onRepeat }: HistoryRowProps) {
  const r = entry.recipe;
  const a = ACTION_STYLE[entry.action];
  const c = COLOR_MAP[r.color] ?? COLOR_MAP.tomato;
  const [hover, setHover] = useState(false);
  const [justRepeated, setJustRepeated] = useState(false);

  const handleRepeat = (e: React.MouseEvent) => {
    e.stopPropagation();
    setJustRepeated(true);
    setTimeout(() => setJustRepeated(false), 1100);
    onRepeat(r);
  };

  return (
    <div
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onClick={() => onOpen(r)}
      style={{
        display: 'grid',
        gridTemplateColumns: '76px 1fr auto',
        gap: 16,
        alignItems: 'center',
        padding: '14px 16px',
        background: hover ? '#FFFBF5' : '#fff',
        border: `1px solid ${hover ? BORDER : BORDER_SOFT}`,
        borderRadius: 14,
        cursor: 'pointer',
        transition: 'background .15s, border-color .15s',
      }}
    >
      {/* Thumbnail */}
      <div style={{
        position: 'relative', width: 76, height: 76, borderRadius: 12,
        background: c.block, flexShrink: 0,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        overflow: 'hidden',
      }}>
        {r.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={r.imageUrl} alt={r.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        ) : (
          <div style={{
            width: 48, height: 48, borderRadius: '50%', background: '#fff',
            border: `1.5px dashed ${c.label}`,
            fontFamily: MONO, fontSize: 8, color: c.label,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            textAlign: 'center', padding: 2, lineHeight: 1.1,
          }}>
            {r.name.split(' ')[0]}
          </div>
        )}
        {/* Action badge */}
        <div style={{
          position: 'absolute', bottom: -2, right: -2,
          width: 26, height: 26, borderRadius: '50%',
          background: a.color, color: '#fff',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          border: '2px solid #fff',
        }}>
          {actionIcon(entry.action, 13)}
        </div>
      </div>

      {/* Content */}
      <div style={{ minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 4 }}>
          <h4 style={{
            fontFamily: DISPLAY, fontWeight: 700, fontSize: 18,
            margin: 0, color: INK, letterSpacing: '-.01em',
          }}>
            {r.name}
          </h4>
          <span style={{
            fontFamily: SANS, fontSize: 11, fontWeight: 600,
            background: a.bg, color: a.color,
            border: `1px solid ${a.border}`,
            padding: '2px 8px', borderRadius: 999,
            display: 'inline-flex', alignItems: 'center', gap: 4,
          }}>
            <span style={{ display: 'inline-flex' }}>{actionIcon(entry.action, 10)}</span>
            {a.label}
          </span>
        </div>
        <div style={{
          display: 'flex', gap: 12, flexWrap: 'wrap',
          fontSize: 12, color: MUTED, fontFamily: SANS,
        }}>
          {r.time != null && (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="9" /><polyline points="12 7 12 12 15 14" />
              </svg>
              {r.time} phút
            </span>
          )}
          <span>· {r.diff}</span>
          {r.rating > 0 && (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
              <IconStar size={11} />
              {r.rating.toFixed(1)}
            </span>
          )}
          <span style={{ color: BORDER }}>·</span>
          <span style={{ fontFamily: MONO, fontSize: 11 }}>
            {timeAgo(entry.time)} · {timeOfDay(entry.time)}
          </span>
        </div>
        {entry.note && (
          <div style={{
            marginTop: 6, fontSize: 12, color: INK,
            fontStyle: 'italic', display: 'inline-flex', alignItems: 'center', gap: 6,
            background: CREAM, padding: '3px 10px', borderRadius: 8,
            border: `1px solid ${BORDER_SOFT}`,
          }}>
            <span style={{ opacity: .5 }}>&ldquo;</span>{entry.note}<span style={{ opacity: .5 }}>&rdquo;</span>
          </div>
        )}
      </div>

      {/* Actions */}
      <div
        style={{ display: 'flex', gap: 6, alignItems: 'center' }}
        onClick={(e) => e.stopPropagation()}
      >
        {entry.action === 'cook' && (
          <button
            onClick={handleRepeat}
            title="Đánh dấu nấu lại hôm nay"
            style={{
              width: 34, height: 34, borderRadius: 10,
              background: justRepeated ? '#16A34A' : (hover ? '#fff' : 'transparent'),
              color: justRepeated ? '#fff' : ACCENT,
              border: `1px solid ${justRepeated ? '#16A34A' : (hover ? BORDER : 'transparent')}`,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              cursor: 'pointer',
              transition: 'transform .15s',
              transform: justRepeated ? 'scale(1.1)' : 'scale(1)',
            }}
          >
            {justRepeated ? <IconCheck size={15} /> : <IconRefresh size={15} />}
          </button>
        )}
        <button
          onClick={(e) => { e.stopPropagation(); onOpen(r); }}
          title="Xem công thức"
          style={{
            width: 34, height: 34, borderRadius: 10,
            background: hover ? '#fff' : 'transparent',
            color: INK,
            border: `1px solid ${hover ? BORDER : 'transparent'}`,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            cursor: 'pointer', transition: 'all .15s',
          }}
        >
          <IconArrowRight size={15} />
        </button>
      </div>
    </div>
  );
}

// ── Empty state ───────────────────────────────────────────────────────────────
interface EmptyStateProps {
  filter: string;
  onBack: () => void;
}

function EmptyState({ filter, onBack }: EmptyStateProps) {
  const label =
    filter === 'all'
      ? 'lịch sử'
      : ACTION_STYLE[filter as keyof typeof ACTION_STYLE]?.label.toLowerCase() ?? filter;
  return (
    <div style={{
      textAlign: 'center', padding: '60px 20px',
      background: '#fff', border: `1.5px dashed ${BORDER}`,
      borderRadius: 20,
    }}>
      <div style={{ fontSize: 48, marginBottom: 12 }}>🍽</div>
      <h3 style={{
        fontFamily: DISPLAY, fontWeight: 700, fontSize: 22,
        margin: '0 0 6px', color: INK,
      }}>
        Chưa có {label} nào
      </h3>
      <p style={{ fontFamily: SANS, fontSize: 14, color: MUTED, margin: '0 0 18px' }}>
        Tương tác với món ăn — thích, lưu, hoặc đánh dấu đã nấu — chúng sẽ xuất hiện ở đây.
      </p>
      <button
        onClick={onBack}
        style={{
          background: ACCENT, color: '#fff', border: 'none',
          padding: '10px 22px', borderRadius: 999, cursor: 'pointer',
          fontFamily: DISPLAY, fontWeight: 700, fontSize: 14,
        }}
      >
        Khám phá món ngon
      </button>
    </div>
  );
}

// ── Toast ─────────────────────────────────────────────────────────────────────
interface ToastState {
  recipe: HistoryRecipe;
  msg: string;
}

// ── Main HistoryScreen ────────────────────────────────────────────────────────
interface HistoryScreenProps {
  onBack: () => void;
  onOpenRecipe: (recipe: HistoryRecipe) => void;
}

export function HistoryScreen({ onBack, onOpenRecipe }: HistoryScreenProps) {
  const { history, addCook } = useHistoryContext();
  const [filter, setFilter]   = useState<'all' | 'like' | 'save' | 'cook'>('all');
  const [query, setQuery]     = useState('');
  const [sort, setSort]       = useState<'recent' | 'oldest' | 'rating'>('recent');
  const [toast, setToast]     = useState<ToastState | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Clean up timer on unmount
  useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current); }, []);

  const counts = useMemo(() => ({
    all:  history.length,
    like: history.filter((h) => h.action === 'like').length,
    save: history.filter((h) => h.action === 'save').length,
    cook: history.filter((h) => h.action === 'cook').length,
  }), [history]);

  const filtered = useMemo(() => {
    let list = history.slice();
    if (filter !== 'all') list = list.filter((e) => e.action === filter);
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      list = list.filter(
        (e) => e.recipe.name.toLowerCase().includes(q) || e.recipe.en.toLowerCase().includes(q),
      );
    }
    if (sort === 'recent') list.sort((a, b) => b.time.getTime() - a.time.getTime());
    if (sort === 'oldest') list.sort((a, b) => a.time.getTime() - b.time.getTime());
    if (sort === 'rating') list.sort((a, b) => b.recipe.rating - a.recipe.rating);
    return list;
  }, [history, filter, query, sort]);

  const grouped = useMemo(() => {
    if (sort === 'rating') {
      return [{ group: { key: 'rated', label: 'Sắp theo đánh giá', sub: `${filtered.length} món` }, items: filtered }];
    }
    const map = new Map<string, { group: { key: string; label: string; sub: string }; items: HistoryEntry[] }>();
    filtered.forEach((e) => {
      const g = getDateGroup(e.time);
      if (!map.has(g.key)) map.set(g.key, { group: g, items: [] });
      map.get(g.key)!.items.push(e);
    });
    return Array.from(map.values());
  }, [filtered, sort]);

  const topCooked = useMemo(() => {
    const cooks = history.filter((h) => h.action === 'cook');
    const count = new Map<string, number>();
    cooks.forEach((c) => count.set(c.recipe.id, (count.get(c.recipe.id) ?? 0) + 1));
    let bestId: string | null = null, best = 0;
    count.forEach((v, k) => { if (v > best) { best = v; bestId = k; } });
    if (!bestId) return null;
    const entry = history.find((h) => h.recipe.id === bestId);
    return entry ? { recipe: entry.recipe, n: best } : null;
  }, [history]);

  const repeatCook = (recipe: HistoryRecipe) => {
    addCook(recipe);
    setToast({ recipe, msg: 'Đã ghi nhận nấu lại ✓' });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2600);
  };

  return (
    <section style={{
      maxWidth: 1200, margin: '0 auto',
      padding: '32px 32px 64px', fontFamily: SANS,
    }}>
      {/* Toast (bounce-in) */}
      <style>{`
        @keyframes hist-toast-in {
          from { opacity: 0; transform: translate(-50%, -20px) scale(.9); }
          to   { opacity: 1; transform: translate(-50%, 0) scale(1); }
        }
        @media (max-width: 600px) {
          .hist-stat-grid { flex-direction: column !important; }
          .hist-toolbar   { flex-direction: column !important; align-items: stretch !important; }
          .hist-row-grid  { grid-template-columns: 56px 1fr auto !important; }
        }
      `}</style>

      {/* Top bar */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 22 }}>
        <button
          onClick={onBack}
          style={{
            display: 'inline-flex', alignItems: 'center', gap: 8,
            background: '#fff', color: INK,
            border: `1.5px solid ${BORDER}`,
            padding: '8px 14px 8px 12px', borderRadius: 999,
            fontFamily: SANS, fontWeight: 600, fontSize: 13, cursor: 'pointer',
          }}
        >
          <IconBack size={14} />
          Quay lại
        </button>
        <span style={{
          fontFamily: MONO, fontSize: 11, color: MUTED,
          letterSpacing: '.15em', textTransform: 'uppercase',
        }}>
          / lịch sử tương tác
        </span>
      </div>

      {/* Hero */}
      <div style={{
        display: 'flex', justifyContent: 'space-between',
        alignItems: 'flex-end', flexWrap: 'wrap', gap: 16, marginBottom: 24,
      }}>
        <div>
          <h1 style={{
            fontFamily: DISPLAY, fontWeight: 800,
            fontSize: 'clamp(48px, 7vw, 84px)', lineHeight: .92,
            letterSpacing: '-.035em', margin: 0, color: INK,
          }}>
            Lịch sử <span style={{ color: ACCENT }}>của bạn</span>
          </h1>
          <p style={{
            fontFamily: SANS, fontSize: 17, color: MUTED,
            margin: '12px 0 0', maxWidth: 560, fontWeight: 500,
          }}>
            Tất cả món bạn từng <b style={{ color: '#DC2626' }}>thích</b>,{' '}
            <b style={{ color: '#2563EB' }}>lưu</b>, hoặc đánh dấu{' '}
            <b style={{ color: '#16A34A' }}>đã nấu</b> — sắp theo thời gian.
          </p>
        </div>
        {topCooked && (
          <div style={{
            background: '#fff', border: `1.5px solid ${BORDER}`,
            borderRadius: 14, padding: '10px 14px',
            fontFamily: SANS, fontSize: 12, color: INK, maxWidth: 240,
          }}>
            <div style={{
              fontFamily: MONO, fontSize: 10, color: MUTED,
              letterSpacing: '.12em', textTransform: 'uppercase', marginBottom: 2,
            }}>
              Món bạn nấu nhiều nhất
            </div>
            <div style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 16, color: INK }}>
              {topCooked.recipe.name}{' '}
              <span style={{ color: ACCENT }}>· {topCooked.n}×</span>
            </div>
          </div>
        )}
      </div>

      {/* Stat cards / filters */}
      <div className="hist-stat-grid" style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 24 }}>
        {/* "All" card */}
        <button
          onClick={() => setFilter('all')}
          style={{
            flex: 1, minWidth: 180,
            background: filter === 'all' ? INK : '#fff',
            color: filter === 'all' ? '#fff' : INK,
            border: `1.5px solid ${filter === 'all' ? INK : BORDER}`,
            borderRadius: 18, padding: '18px 20px',
            display: 'flex', alignItems: 'center', gap: 14,
            cursor: 'pointer', textAlign: 'left', fontFamily: SANS,
            boxShadow: filter === 'all'
              ? '0 8px 22px rgba(28,25,23,.18)'
              : '0 1px 0 rgba(0,0,0,.02), 0 6px 18px rgba(124,45,18,.05)',
            transition: 'all .18s',
          }}
        >
          <div style={{
            width: 48, height: 48, borderRadius: 14,
            background: filter === 'all' ? 'rgba(255,255,255,.18)' : CREAM,
            color: filter === 'all' ? '#fff' : INK,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <IconClock size={22} />
          </div>
          <div style={{ flex: 1 }}>
            <div style={{
              fontFamily: MONO, fontSize: 10, letterSpacing: '.15em',
              textTransform: 'uppercase', opacity: filter === 'all' ? .85 : .55, marginBottom: 2,
            }}>
              Tất cả
            </div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
              <span style={{ fontFamily: DISPLAY, fontWeight: 800, fontSize: 36, lineHeight: 1, letterSpacing: '-.03em' }}>
                {counts.all}
              </span>
              <span style={{ fontSize: 12, opacity: .7 }}>tương tác</span>
            </div>
          </div>
        </button>

        <StatCard action="like" count={counts.like} active={filter === 'like'} onClick={() => setFilter('like')} />
        <StatCard action="save" count={counts.save} active={filter === 'save'} onClick={() => setFilter('save')} />
        <StatCard action="cook" count={counts.cook} active={filter === 'cook'} onClick={() => setFilter('cook')} />
      </div>

      {/* Hint banner */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 10,
        background: CREAM, border: `1px solid ${BORDER_SOFT}`,
        borderRadius: 12, padding: '10px 14px', marginBottom: 14,
        fontFamily: SANS, fontSize: 13, color: INK,
      }}>
        <span style={{
          width: 24, height: 24, borderRadius: '50%', flexShrink: 0,
          background: ACCENT, color: '#fff',
          display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <IconInfo size={13} />
        </span>
        <span>
          Mở một món rồi bấm lại nút{' '}
          <b style={{ color: '#DC2626' }}>♥ Thích</b> hoặc{' '}
          <b style={{ color: '#2563EB' }}>🔖 Lưu</b>{' '}
          để bỏ khỏi lịch sử. Nút đang bật sẽ sáng lên.
        </span>
      </div>

      {/* Toolbar */}
      <div
        className="hist-toolbar"
        style={{
          display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap',
          background: '#fff', border: `1.5px solid ${BORDER}`,
          borderRadius: 14, padding: '8px 8px 8px 16px', marginBottom: 18,
        }}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={MUTED} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="11" cy="11" r="7" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Tìm trong lịch sử…"
          style={{
            flex: 1, minWidth: 200,
            background: 'transparent', border: 'none', outline: 'none',
            fontFamily: SANS, fontSize: 14, color: INK,
            padding: '8px 0',
          }}
        />
        <div style={{
          display: 'inline-flex', gap: 4, padding: 3,
          background: CREAM, borderRadius: 999,
        }}>
          {([
            { id: 'recent', label: 'Mới nhất' },
            { id: 'oldest', label: 'Cũ nhất' },
            { id: 'rating', label: 'Đánh giá' },
          ] as const).map((o) => (
            <button
              key={o.id}
              onClick={() => setSort(o.id)}
              style={{
                background: sort === o.id ? '#fff' : 'transparent',
                color: INK, border: 'none',
                padding: '6px 12px', borderRadius: 999, cursor: 'pointer',
                fontFamily: SANS, fontWeight: 600, fontSize: 12,
                boxShadow: sort === o.id ? '0 1px 3px rgba(0,0,0,.08)' : 'none',
              }}
            >
              {o.label}
            </button>
          ))}
        </div>
      </div>

      {/* Timeline / Empty state */}
      {filtered.length === 0 ? (
        <EmptyState filter={filter} onBack={onBack} />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
          {grouped.map(({ group, items }) => (
            <div key={group.key}>
              <div style={{
                display: 'flex', alignItems: 'baseline', gap: 12,
                marginBottom: 10, paddingBottom: 8,
                borderBottom: `1px solid ${BORDER_SOFT}`,
              }}>
                <h3 style={{
                  fontFamily: DISPLAY, fontWeight: 700, fontSize: 22,
                  margin: 0, color: INK, letterSpacing: '-.02em',
                }}>
                  {group.label}
                </h3>
                <span style={{ fontFamily: MONO, fontSize: 11, color: MUTED, letterSpacing: '.05em' }}>
                  {group.sub} · {items.length} món
                </span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {items.map((entry) => (
                  <HistoryRow
                    key={entry.uid}
                    entry={entry}
                    onOpen={onOpenRecipe}
                    onRepeat={repeatCook}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div style={{
          position: 'fixed', top: 84, left: '50%',
          background: '#16A34A', color: '#fff',
          padding: '16px 22px 16px 18px', borderRadius: 16,
          display: 'inline-flex', alignItems: 'center', gap: 14,
          boxShadow: '0 18px 40px rgba(22,163,74,.35), 0 4px 12px rgba(0,0,0,.15)',
          fontFamily: SANS, fontSize: 15, fontWeight: 600,
          zIndex: 1000, minWidth: 320, maxWidth: '90vw',
          border: '2px solid rgba(255,255,255,.3)',
          animation: 'hist-toast-in .4s cubic-bezier(.34,1.56,.64,1)',
        }}>
          <span style={{
            width: 36, height: 36, borderRadius: '50%',
            background: 'rgba(255,255,255,.22)', color: '#fff',
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
            flexShrink: 0,
          }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </span>
          <div style={{ flex: 1, lineHeight: 1.3 }}>
            <div style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 16 }}>
              {toast.recipe.name}
            </div>
            <div style={{ fontSize: 12, opacity: .9, marginTop: 2 }}>
              {toast.msg} · Đã thêm vào lịch sử lúc {timeOfDay(new Date())}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

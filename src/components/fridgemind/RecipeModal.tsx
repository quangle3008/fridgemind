'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { RecommendResult, InteractionAction } from '@/types/index';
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

const NUTRITION_LABELS: Record<string, string> = {
  calories: 'Calo',
  protein: 'Đạm',
  totalCarb: 'Carb',
  carbs: 'Carb',
  carbohydrates: 'Carb',
  sodium: 'Natri',
  dietaryFiber: 'Chất xơ',
  fiber: 'Chất xơ',
  calcium: 'Canxi',
  potassium: 'Kali',
  fat: 'Chất béo',
  sugar: 'Đường',
};

function getPlateColor(cuisine: string[]): { block: string; label: string } {
  for (const c of cuisine ?? []) {
    const key = CUISINE_TO_COLOR[c];
    if (key && PLATE_COLORS[key]) return PLATE_COLORS[key];
  }
  return PLATE_COLORS.tomato;
}

function getDifficulty(totalTime: number | null): string {
  if (!totalTime) return 'Trung bình';
  if (totalTime <= 15) return 'Dễ';
  if (totalTime <= 45) return 'Trung bình';
  return 'Khó';
}

const DISPLAY = 'var(--font-display)';
const SANS = 'var(--font-sans-pro)';
const MONO = 'var(--font-mono)';

interface RecipeModalProps {
  recipe: RecommendResult | null;
  ingredients: string[];
  onClose: () => void;
  onInteraction?: (recipeId: string, action: InteractionAction) => Promise<void> | void;
  accent?: string;
}


export function RecipeModal({
  recipe,
  ingredients,
  onClose,
  onInteraction,
  accent = 'var(--brand)',
}: RecipeModalProps) {
  const [imageBroken, setImageBroken] = useState(false);
  const [cookPulse, setCookPulse] = useState(false);

  const { user } = useAuth();
  const hist = useHistoryContext();
  const hr = recipe ? toHistoryRecipe(recipe) : null;
  const liked = hr ? hist.isLiked(hr) : false;
  const saved = hr ? hist.isSaved(hr) : false;
  const cooks = hr ? hist.cookCount(hr) : 0;

  const recipeId = recipe?.recipe._id.toString();
  const [prevRecipeId, setPrevRecipeId] = useState(recipeId);
  if (prevRecipeId !== recipeId) {
    setPrevRecipeId(recipeId);
    if (imageBroken) setImageBroken(false);
    if (cookPulse) setCookPulse(false);
  }

  useEffect(() => {
    if (!recipe) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [recipe, onClose]);

  const openedRecipeId = recipe?.recipe._id.toString() ?? null;
  useEffect(() => {
    if (!openedRecipeId) return;
    onInteraction?.(openedRecipeId, 'view');
  // onInteraction intentionally omitted: only fire when recipe changes, not on parent re-render
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openedRecipeId]);

  if (!recipe) return null;

  const r = recipe.recipe;
  const c = getPlateColor(r.cuisine ?? []);
  const titleWords = (r.title ?? '').split(' ').slice(0, 2).join(' ');
  const difficulty = getDifficulty(r.totalTime);
  const matchPct = Math.round(recipe.finalScore * 100);
  const ingLower = (ingredients ?? []).map((x) => x.toLowerCase());
  const tag = r.cuisine?.[0] ?? r.tags?.[0] ?? 'Bữa chính';

  const englishSub = (r.tags ?? [])[0] ?? '';

  const handleAction = (id: InteractionAction) => {
    if (!hr || !user) return;
    if (id === 'like') hist.toggleLike(hr);
    else if (id === 'save') hist.toggleSave(hr);
    else if (id === 'cook') {
      hist.addCook(hr);
      setCookPulse(true);
      setTimeout(() => setCookPulse(false), 1100);
    }
  };

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 100,
        background: 'rgba(28,25,23,.55)',
        backdropFilter: 'blur(6px)',
        WebkitBackdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
        animation: 'fm-fade-in .18s ease-out',
      }}
    >
      <style>{`
        @keyframes fm-fade-in { from { opacity: 0 } to { opacity: 1 } }
        @keyframes fm-pop-in { from { opacity: 0; transform: translateY(12px) scale(.97) } to { opacity: 1; transform: none } }
      `}</style>

      <div
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="fm-modal-title"
        style={{
          width: 'min(900px, 92vw)',
          maxHeight: '88vh',
          background: 'var(--page)',
          borderRadius: 24,
          border: '1.5px solid var(--border)',
          boxShadow: '0 1px 0 rgba(0,0,0,.04), 0 24px 80px rgba(28,25,23,.32)',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          animation: 'fm-pop-in .22s ease-out',
        }}
      >
        {/* Hero image strip */}
        <div
          style={{
            height: 280,
            position: 'relative',
            flexShrink: 0,
            background: c.block,
            overflow: 'hidden',
          }}
        >
          {r.imageUrl && !imageBroken ? (
            <Image
              src={r.imageUrl}
              alt={r.title}
              fill
              sizes="(max-width: 900px) 92vw, 900px"
              onError={() => setImageBroken(true)}
              style={{ objectFit: 'cover' }}
            />
          ) : (
            <div
              style={{
                width: '100%',
                height: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexDirection: 'column',
                gap: 12,
              }}
            >
              <div
                style={{
                  width: 140,
                  height: 140,
                  borderRadius: '50%',
                  background: '#fff',
                  border: `2px dashed ${c.label}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: c.label,
                  fontFamily: MONO,
                  fontSize: 11,
                  letterSpacing: '.1em',
                  textAlign: 'center',
                  lineHeight: 1.4,
                  padding: 8,
                }}
              >
                [ ảnh<br />{titleWords} ]
              </div>
              <div
                style={{
                  fontFamily: MONO,
                  fontSize: 10,
                  color: c.label,
                  opacity: 0.7,
                  letterSpacing: '.2em',
                  textTransform: 'uppercase',
                }}
              >
                placeholder
              </div>
            </div>
          )}

          {/* Gradient overlay */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background:
                'linear-gradient(to bottom, rgba(0,0,0,.05) 0%, rgba(0,0,0,0) 30%, rgba(0,0,0,.45) 100%)',
              pointerEvents: 'none',
            }}
          />

          {/* Tag chip */}
          <div
            style={{
              position: 'absolute',
              top: 16,
              left: 16,
              background: 'rgba(255,255,255,.95)',
              color: 'var(--foreground)',
              padding: '5px 12px',
              borderRadius: 999,
              fontFamily: SANS,
              fontWeight: 600,
              fontSize: 12,
              border: '1px solid rgba(231,224,216,.6)',
              backdropFilter: 'blur(6px)',
              WebkitBackdropFilter: 'blur(6px)',
              whiteSpace: 'nowrap',
            }}
          >
            {tag}
          </div>

          {/* Match score */}
          {recipe.finalScore != null && (
            <div
              style={{
                position: 'absolute',
                top: 16,
                right: 64,
                background: accent,
                color: '#fff',
                padding: '6px 14px',
                borderRadius: 999,
                fontFamily: DISPLAY,
                fontWeight: 700,
                fontSize: 14,
                boxShadow: '0 4px 12px rgba(124,45,18,.3)',
              }}
            >
              {matchPct}
              <span style={{ fontSize: 11, opacity: 0.85, marginLeft: 1 }}>%</span>
            </div>
          )}

          {/* Close button */}
          <button
            onClick={onClose}
            aria-label="Đóng"
            style={{
              position: 'absolute',
              top: 16,
              right: 16,
              width: 36,
              height: 36,
              borderRadius: '50%',
              background: 'rgba(255,255,255,.95)',
              color: 'var(--foreground)',
              border: '1px solid rgba(231,224,216,.6)',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              backdropFilter: 'blur(6px)',
              WebkitBackdropFilter: 'blur(6px)',
              boxShadow: '0 2px 8px rgba(0,0,0,.18)',
              transition: 'transform .15s',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'rotate(90deg)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = '';
            }}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
            >
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>

          {/* Title + actions overlay */}
          <div
            style={{
              position: 'absolute',
              left: 24,
              right: 24,
              bottom: 18,
              color: '#fff',
              display: 'flex',
              alignItems: 'flex-end',
              justifyContent: 'space-between',
              gap: 16,
              flexWrap: 'wrap',
            }}
          >
            <div style={{ flex: 1, minWidth: 0 }}>
              <h2
                id="fm-modal-title"
                style={{
                  margin: 0,
                  fontFamily: DISPLAY,
                  fontWeight: 800,
                  fontSize: 'clamp(28px, 4vw, 38px)',
                  lineHeight: 1.05,
                  letterSpacing: '-.02em',
                  textShadow: '0 2px 12px rgba(0,0,0,.45)',
                  textWrap: 'balance',
                }}
              >
                {r.title}
              </h2>
              {englishSub && (
                <div
                  style={{
                    fontFamily: MONO,
                    fontSize: 11,
                    marginTop: 4,
                    letterSpacing: '.05em',
                    opacity: 0.85,
                    textShadow: '0 1px 6px rgba(0,0,0,.55)',
                  }}
                >
                  {englishSub}
                </div>
              )}
            </div>

            <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
              {([
                { id: 'like' as InteractionAction, label: liked ? 'Đã thích' : 'Thích',               color: '#DC2626', active: liked,      pulse: false,      icon: <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" /> },
                { id: 'save' as InteractionAction, label: saved ? 'Đã lưu'   : 'Lưu',                 color: '#2563EB', active: saved,      pulse: false,      icon: <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" /> },
                { id: 'cook' as InteractionAction, label: cooks > 0 ? `Đã nấu · ${cooks}×` : 'Đã nấu', color: '#16A34A', active: cooks > 0, pulse: cookPulse,  icon: <><polyline points="20 6 9 17 4 12" /><circle cx="12" cy="12" r="10" /></> },
              ] as const).map((a) => (
                <button
                  key={a.id}
                  onClick={(e) => { e.stopPropagation(); handleAction(a.id); }}
                  disabled={!user}
                  aria-label={a.label}
                  title={
                    !user
                      ? 'Đăng nhập để sử dụng tính năng này'
                      : a.id === 'cook'
                        ? 'Bấm để ghi nhận thêm 1 lần nấu'
                        : a.active
                          ? `Bỏ ${a.label.toLowerCase()}`
                          : a.label
                  }
                  style={{
                    display: 'inline-flex', alignItems: 'center', gap: 6,
                    background: a.active ? a.color : 'rgba(255,255,255,.92)',
                    color: a.active ? '#fff' : 'var(--foreground)',
                    border: `1.5px solid ${a.active ? a.color : 'rgba(255,255,255,.6)'}`,
                    padding: '8px 14px', borderRadius: 999, cursor: user ? 'pointer' : 'not-allowed',
                    fontFamily: SANS, fontWeight: 700, fontSize: 13,
                    backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)',
                    boxShadow: a.active
                      ? `0 4px 16px ${a.color}80, 0 0 0 4px ${a.color}22`
                      : '0 2px 8px rgba(0,0,0,.2)',
                    transition: 'transform .18s',
                    whiteSpace: 'nowrap',
                    transform: a.pulse ? 'scale(1.08)' : 'scale(1)',
                    opacity: user ? 1 : 0.45,
                  }}
                >
                  <svg
                    width="14" height="14" viewBox="0 0 24 24"
                    fill={a.active && a.id !== 'cook' ? '#fff' : 'none'}
                    stroke="currentColor" strokeWidth="2.2"
                    strokeLinecap="round" strokeLinejoin="round"
                  >
                    {a.icon}
                  </svg>
                  {a.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Scrollable body */}
        <div style={{ overflowY: 'auto', flex: 1 }}>
          {/* Meta row */}
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 18,
              padding: '20px 28px 16px',
              borderBottom: '1px solid var(--border-soft)',
              background: '#fff',
            }}
          >
            <MetaCell
              label="Tổng thời gian"
              value={r.totalTime ? `${r.totalTime} phút` : '—'}
              sub={`Sơ chế ${r.prepTime ?? '—'}' · Nấu ${r.cookTime ?? '—'}'`}
              icon={
                <>
                  <circle cx="12" cy="12" r="9" />
                  <polyline points="12 7 12 12 15 14" />
                </>
              }
            />
            <MetaCell
              label="Đánh giá"
              value={r.rating?.avg != null ? `${r.rating.avg.toFixed(1)}★` : '—'}
              sub={r.rating?.count != null ? `${r.rating.count.toLocaleString('vi-VN')} lượt` : ''}
              iconColor="#F59E0B"
              icon={
                <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
              }
            />
            <MetaCell
              label="Khẩu phần"
              value={r.servings ?? '—'}
              sub={r.yield ?? ''}
              icon={
                <>
                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                  <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </>
              }
            />
            <MetaCell
              label="Độ khó"
              value={difficulty}
              sub={tag}
              icon={
                <>
                  <line x1="18" y1="20" x2="18" y2="10" />
                  <line x1="12" y1="20" x2="12" y2="4" />
                  <line x1="6" y1="20" x2="6" y2="14" />
                </>
              }
            />
          </div>

          {/* Cuisine + tags strip */}
          {(r.cuisine?.length ?? 0) > 0 && (
            <div
              style={{
                padding: '14px 28px',
                borderBottom: '1px solid var(--border-soft)',
                background: '#fff',
                display: 'flex',
                flexWrap: 'wrap',
                gap: 6,
                alignItems: 'center',
              }}
            >
              <span
                style={{
                  fontFamily: MONO,
                  fontSize: 10,
                  color: 'var(--muted-foreground)',
                  letterSpacing: '.15em',
                  textTransform: 'uppercase',
                  marginRight: 4,
                }}
              >
                Phân loại
              </span>
              {r.cuisine.map((cz) => (
                <span
                  key={cz}
                  style={{
                    background: '#FFF7E8',
                    color: '#78350F',
                    border: '1px solid #FDE68A',
                    padding: '3px 10px',
                    borderRadius: 999,
                    fontFamily: SANS,
                    fontWeight: 600,
                    fontSize: 11,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {cz}
                </span>
              ))}
            </div>
          )}

          {/* Ingredients + Instructions */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'minmax(0, 5fr) minmax(0, 7fr)',
              gap: 0,
              background: '#fff',
            }}
            className="fm-modal-two-col"
          >
            <section
              style={{
                padding: '24px 28px',
                borderRight: '1px solid var(--border-soft)',
                background: 'var(--page)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'baseline',
                  justifyContent: 'space-between',
                  marginBottom: 14,
                }}
              >
                <h3
                  style={{
                    fontFamily: DISPLAY,
                    fontWeight: 800,
                    fontSize: 22,
                    letterSpacing: '-.02em',
                    margin: 0,
                    color: 'var(--foreground)',
                  }}
                >
                  Nguyên liệu
                </h3>
                <span
                  style={{
                    fontFamily: MONO,
                    fontSize: 10,
                    color: 'var(--muted-foreground)',
                    letterSpacing: '.1em',
                  }}
                >
                  {r.ingredients?.length ?? 0} món
                </span>
              </div>
              <ul
                style={{
                  listStyle: 'none',
                  padding: 0,
                  margin: 0,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}
              >
                {(r.ingredients ?? []).map((ing, i) => {
                  const inFridge = ingLower.some(
                    (have) =>
                      ing.name.toLowerCase().includes(have) ||
                      have.includes(ing.name.toLowerCase())
                  );
                  return (
                    <li
                      key={i}
                      style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: 10,
                        padding: '8px 10px',
                        background: inFridge ? '#ECFDF5' : '#fff',
                        border: `1px solid ${inFridge ? '#BBF7D0' : 'var(--border-soft)'}`,
                        borderRadius: 10,
                      }}
                    >
                      <span
                        style={{
                          width: 18,
                          height: 18,
                          borderRadius: '50%',
                          background: inFridge ? '#16A34A' : '#fff',
                          border: `1.5px solid ${inFridge ? '#16A34A' : '#D6CFC4'}`,
                          flexShrink: 0,
                          marginTop: 1,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        {inFridge && (
                          <svg
                            width="10"
                            height="10"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="#fff"
                            strokeWidth="4"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <polyline points="20 6 9 17 4 12" />
                          </svg>
                        )}
                      </span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div
                          style={{
                            fontFamily: SANS,
                            fontSize: 14,
                            fontWeight: 600,
                            color: 'var(--foreground)',
                            lineHeight: 1.3,
                          }}
                        >
                          {ing.name}
                        </div>
                        {ing.quantity && (
                          <div
                            style={{
                              fontFamily: MONO,
                              fontSize: 11,
                              color: '#78716C',
                              marginTop: 2,
                            }}
                          >
                            {ing.quantity}
                          </div>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>

            <section style={{ padding: '24px 28px' }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'baseline',
                  justifyContent: 'space-between',
                  marginBottom: 14,
                }}
              >
                <h3
                  style={{
                    fontFamily: DISPLAY,
                    fontWeight: 800,
                    fontSize: 22,
                    letterSpacing: '-.02em',
                    margin: 0,
                    color: 'var(--foreground)',
                  }}
                >
                  Cách làm
                </h3>
                <span
                  style={{
                    fontFamily: MONO,
                    fontSize: 10,
                    color: 'var(--muted-foreground)',
                    letterSpacing: '.1em',
                  }}
                >
                  {r.instructions?.length ?? 0} bước
                </span>
              </div>
              <ol
                style={{
                  listStyle: 'none',
                  padding: 0,
                  margin: 0,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 14,
                }}
              >
                {(r.instructions ?? []).map((step, i) => (
                  <li key={i} style={{ display: 'flex', gap: 14 }}>
                    <div
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: '50%',
                        flexShrink: 0,
                        background: accent,
                        color: '#fff',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontFamily: DISPLAY,
                        fontWeight: 800,
                        fontSize: 14,
                        boxShadow: `0 2px 6px rgba(124,45,18,.33)`,
                      }}
                    >
                      {i + 1}
                    </div>
                    <div
                      style={{
                        flex: 1,
                        fontFamily: SANS,
                        fontSize: 14.5,
                        lineHeight: 1.6,
                        color: 'var(--foreground)',
                        paddingTop: 4,
                      }}
                    >
                      {step}
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          </div>

          {/* Nutrition */}
          {r.nutrition && Object.values(r.nutrition).some((v) => v) && (
            <div
              style={{
                padding: '20px 28px',
                borderTop: '1px solid var(--border-soft)',
                background: 'var(--page)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'baseline',
                  justifyContent: 'space-between',
                  marginBottom: 12,
                }}
              >
                <h4
                  style={{
                    fontFamily: DISPLAY,
                    fontWeight: 700,
                    fontSize: 16,
                    margin: 0,
                    color: 'var(--foreground)',
                    letterSpacing: '-.01em',
                  }}
                >
                  Dinh dưỡng (mỗi khẩu phần)
                </h4>
                <span
                  style={{
                    fontFamily: MONO,
                    fontSize: 10,
                    color: 'var(--muted-foreground)',
                    letterSpacing: '.1em',
                    textTransform: 'uppercase',
                  }}
                >
                  ước tính
                </span>
              </div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
                  gap: 10,
                }}
              >
                {Object.entries(r.nutrition)
                  .filter(([, v]) => v)
                  .map(([k, v]) => (
                    <div
                      key={k}
                      style={{
                        background: '#fff',
                        border: '1px solid var(--border-soft)',
                        borderRadius: 10,
                        padding: '10px 12px',
                      }}
                    >
                      <div
                        style={{
                          fontFamily: MONO,
                          fontSize: 10,
                          color: 'var(--muted-foreground)',
                          letterSpacing: '.12em',
                          textTransform: 'uppercase',
                        }}
                      >
                        {NUTRITION_LABELS[k] ?? k}
                      </div>
                      <div
                        style={{
                          fontFamily: DISPLAY,
                          fontWeight: 700,
                          fontSize: 17,
                          color: 'var(--foreground)',
                          marginTop: 2,
                          lineHeight: 1.1,
                        }}
                      >
                        {v}
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </div>

        <style>{`
          @media (max-width: 640px) {
            .fm-modal-two-col {
              grid-template-columns: 1fr !important;
            }
            .fm-modal-two-col > section:first-child {
              border-right: none !important;
              border-bottom: 1px solid var(--border-soft) !important;
            }
          }
        `}</style>
      </div>
    </div>
  );
}

interface MetaCellProps {
  label: string;
  value: string;
  sub: string;
  icon: React.ReactNode;
  iconColor?: string;
}

function MetaCell({ label, value, sub, icon, iconColor }: MetaCellProps) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        flex: '1 1 180px',
        minWidth: 0,
      }}
    >
      <div
        style={{
          width: 38,
          height: 38,
          borderRadius: 10,
          background: 'var(--page)',
          border: '1px solid var(--border-soft)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: iconColor ?? '#57534E',
          flexShrink: 0,
        }}
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill={iconColor ?? 'none'}
          stroke={iconColor ?? 'currentColor'}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {icon}
        </svg>
      </div>
      <div style={{ minWidth: 0 }}>
        <div
          style={{
            fontFamily: MONO,
            fontSize: 10,
            color: 'var(--muted-foreground)',
            letterSpacing: '.12em',
            textTransform: 'uppercase',
          }}
        >
          {label}
        </div>
        <div
          style={{
            fontFamily: DISPLAY,
            fontWeight: 700,
            fontSize: 18,
            color: 'var(--foreground)',
            lineHeight: 1.1,
            marginTop: 2,
          }}
        >
          {value}
        </div>
        {sub && (
          <div
            style={{
              fontFamily: SANS,
              fontSize: 11,
              color: '#78716C',
              marginTop: 2,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {sub}
          </div>
        )}
      </div>
    </div>
  );
}

// recipe-modal.jsx — Centered overlay popup with full recipe details.
// ~50vw wide, max 900px, max 88vh tall, scrolls internally.
// Closes on backdrop click, Esc key, or close button.

function RecipeModal({ recipe, onClose, accent, tone = 'casual', hist }) {
  const t = window.COPY[tone];
  const [imageBroken, setImageBroken] = React.useState(false);
  const [cookPulse, setCookPulse] = React.useState(false);

  // Lock body scroll while open; restore on close.
  React.useEffect(() => {
    if (!recipe) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [recipe, onClose]);

  // Reset state when recipe changes
  React.useEffect(() => {
    setImageBroken(false);
    setCookPulse(false);
  }, [recipe?.id]);

  if (!recipe) return null;
  const r = recipe;
  const d = window.getRecipeDetails(r);

  const colorMap = {
    tomato: { block: '#FFE5D6', label: '#7C2D12' },
    spring: { block: '#D9F0C1', label: '#365314' },
    sun:    { block: '#FEF3C7', label: '#78350F' },
    ocean:  { block: '#D9EBFA', label: '#1E40AF' },
    rust:   { block: '#FAD7C2', label: '#7C2D12' },
  };
  const c = colorMap[r.color] || colorMap.tomato;

  const DISPLAY = '"Bricolage Grotesque", system-ui, sans-serif';
  const SANS = '"Plus Jakarta Sans", system-ui, sans-serif';
  const MONO = '"JetBrains Mono", ui-monospace, monospace';

  const handleAction = (action) => {
    if (!hist) return;
    if (action === 'like') hist.toggleLike(r);
    else if (action === 'save') hist.toggleSave(r);
    else if (action === 'cook') {
      hist.addCook(r);
      setCookPulse(true);
      setTimeout(() => setCookPulse(false), 1100);
    }
  };

  const liked = hist ? hist.isLiked(r) : false;
  const saved = hist ? hist.isSaved(r) : false;
  const cooks = hist ? hist.cookCount(r) : 0;

  // For demo: try recipe.imageUrl from details (Mongo prod-shape).
  const imageUrl = d.imageUrl || r.imageUrl;

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, zIndex: 100,
        background: 'rgba(28,25,23,.55)',
        backdropFilter: 'blur(6px)',
        WebkitBackdropFilter: 'blur(6px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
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
          background: '#FFFBF5',
          borderRadius: 24,
          border: '1.5px solid #E7E0D8',
          boxShadow: '0 1px 0 rgba(0,0,0,.04), 0 24px 80px rgba(28,25,23,.32)',
          overflow: 'hidden',
          display: 'flex', flexDirection: 'column',
          animation: 'fm-pop-in .22s ease-out',
        }}
      >
        {/* ── Hero image strip ─────────────────────────── */}
        <div style={{
          height: 280, position: 'relative', flexShrink: 0,
          background: c.block,
          overflow: 'hidden',
        }}>
          {imageUrl && !imageBroken ? (
            <img
              src={imageUrl}
              alt={r.name}
              onError={() => setImageBroken(true)}
              style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
            />
          ) : (
            <div style={{
              width: '100%', height: '100%', display: 'flex',
              alignItems: 'center', justifyContent: 'center',
              flexDirection: 'column', gap: 12,
            }}>
              <div style={{
                width: 140, height: 140, borderRadius: '50%',
                background: '#fff', border: `2px dashed ${c.label}`,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: c.label, fontFamily: MONO,
                fontSize: 11, letterSpacing: '.1em', textAlign: 'center', lineHeight: 1.4, padding: 8,
              }}>
                [ ảnh<br/>{r.name.split(' ').slice(0, 2).join(' ')} ]
              </div>
              <div style={{ fontFamily: MONO, fontSize: 10, color: c.label, opacity: .7, letterSpacing: '.2em', textTransform: 'uppercase' }}>
                placeholder
              </div>
            </div>
          )}

          {/* gradient overlay for legibility */}
          <div style={{
            position: 'absolute', inset: 0,
            background: 'linear-gradient(to bottom, rgba(0,0,0,.05) 0%, rgba(0,0,0,0) 30%, rgba(0,0,0,.45) 100%)',
            pointerEvents: 'none',
          }} />

          {/* tag chip top-left */}
          <div style={{
            position: 'absolute', top: 16, left: 16,
            background: 'rgba(255,255,255,.95)', color: '#1C1917',
            padding: '5px 12px', borderRadius: 999,
            fontFamily: SANS, fontWeight: 600, fontSize: 12,
            border: '1px solid rgba(231,224,216,.6)',
            backdropFilter: 'blur(6px)', whiteSpace: 'nowrap',
          }}>
            {r.tag}
          </div>

          {/* match score top-right (only if it came from a search) */}
          {r.score != null && (
            <div style={{
              position: 'absolute', top: 16, left: 'auto', right: 64,
              background: accent, color: '#fff',
              padding: '6px 14px', borderRadius: 999,
              fontFamily: DISPLAY, fontWeight: 700, fontSize: 14,
              boxShadow: '0 4px 12px rgba(124,45,18,.3)',
            }}>
              {r.score}<span style={{ fontSize: 11, opacity: .85, marginLeft: 1 }}>%</span>
            </div>
          )}

          {/* close */}
          <button
            onClick={onClose}
            aria-label="Đóng"
            style={{
              position: 'absolute', top: 16, right: 16,
              width: 36, height: 36, borderRadius: '50%',
              background: 'rgba(255,255,255,.95)', color: '#1C1917',
              border: '1px solid rgba(231,224,216,.6)',
              cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              backdropFilter: 'blur(6px)',
              boxShadow: '0 2px 8px rgba(0,0,0,.18)',
              transition: 'transform .15s',
            }}
            onMouseEnter={(e) => { e.currentTarget.style.transform = 'rotate(90deg)'; }}
            onMouseLeave={(e) => { e.currentTarget.style.transform = ''; }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
              <line x1="18" y1="6" x2="6" y2="18"/>
              <line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>

          {/* title + actions overlay at the bottom of image */}
          <div style={{
            position: 'absolute', left: 24, right: 24, bottom: 18,
            color: '#fff',
            display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between',
            gap: 16,
          }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <h2 id="fm-modal-title" style={{
                margin: 0, fontFamily: DISPLAY, fontWeight: 800,
                fontSize: 'clamp(28px, 4vw, 38px)', lineHeight: 1.05,
                letterSpacing: '-.02em', textShadow: '0 2px 12px rgba(0,0,0,.45)',
                textWrap: 'balance',
              }}>{r.name}</h2>
              <div style={{
                fontFamily: MONO, fontSize: 11, marginTop: 4,
                letterSpacing: '.05em', opacity: .85,
                textShadow: '0 1px 6px rgba(0,0,0,.55)',
              }}>
                {r.en}
              </div>
            </div>

            {/* Action buttons — overlay on image, right side */}
            <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
              {[
                { id: 'like', label: liked ? 'Đã thích' : 'Thích', color: '#DC2626', active: liked,             pulse: false,     icon: <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/> },
                { id: 'save', label: saved ? 'Đã lưu'   : 'Lưu',   color: '#2563EB', active: saved,             pulse: false,     icon: <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/> },
                { id: 'cook', label: cooks > 0 ? `Đã nấu · ${cooks}×` : 'Đã nấu', color: '#16A34A', active: cooks > 0, pulse: cookPulse, icon: <><polyline points="20 6 9 17 4 12"/><circle cx="12" cy="12" r="10"/></> },
              ].map((a) => {
                const fill = a.active && a.id !== 'cook' ? '#fff' : 'none';
                return (
                  <button
                    key={a.id}
                    onClick={(e) => { e.stopPropagation(); handleAction(a.id); }}
                    aria-label={a.label}
                    title={a.id === 'cook'
                      ? 'Bấm để ghi nhận thêm 1 lần nấu'
                      : (a.active ? `Bỏ ${a.label.toLowerCase()}` : a.label)}
                    style={{
                      display: 'inline-flex', alignItems: 'center', gap: 6,
                      background: a.active ? a.color : 'rgba(255,255,255,.92)',
                      color: a.active ? '#fff' : '#1C1917',
                      border: `1.5px solid ${a.active ? a.color : 'rgba(255,255,255,.6)'}`,
                      padding: '8px 14px', borderRadius: 999,
                      cursor: 'pointer',
                      fontFamily: SANS, fontWeight: 700, fontSize: 13,
                      backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)',
                      boxShadow: a.active
                        ? `0 4px 16px ${a.color}80, 0 0 0 4px ${a.color}22`
                        : '0 2px 8px rgba(0,0,0,.2)',
                      transition: 'transform .18s',
                      whiteSpace: 'nowrap',
                      transform: a.pulse ? 'scale(1.08)' : 'scale(1)',
                    }}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill={fill} stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      {a.icon}
                    </svg>
                    {a.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* ── Scrollable body ──────────────────────────── */}
        <div style={{ overflowY: 'auto', flex: 1 }}>
          {/* Meta row */}
          <div style={{
            display: 'flex', flexWrap: 'wrap', gap: 18,
            padding: '20px 28px 16px',
            borderBottom: '1px solid #F0EAE0',
            background: '#fff',
          }}>
            {[
              { label: 'Tổng thời gian', value: `${r.time} phút`, sub: `Sơ chế ${d.prepTime}' · Nấu ${d.cookTime}'`, icon: <><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/></> },
              { label: 'Đánh giá',       value: `${r.rating}★`,   sub: `${r.reviews.toLocaleString('vi-VN')} lượt`,    icon: <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>, color: '#F59E0B' },
              { label: 'Khẩu phần',      value: d.servings,        sub: d.yield,                                       icon: <><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></> },
              { label: 'Độ khó',         value: r.diff,            sub: r.tag,                                         icon: <><path d="M6 13.5V3.75m0 9.75a1.5 1.5 0 0 1 0 3m0-3a1.5 1.5 0 0 0 0 3m0 0V21m6-9V3.75m0 8.25a1.5 1.5 0 0 1 0 3m0-3a1.5 1.5 0 0 0 0 3m0 0V21m6-15V3.75M18 6a1.5 1.5 0 0 1 0 3m0-3a1.5 1.5 0 0 0 0 3m0 0v12"/></> },
            ].map((m) => (
              <div key={m.label} style={{ display: 'flex', alignItems: 'center', gap: 12, flex: '1 1 180px', minWidth: 0 }}>
                <div style={{
                  width: 38, height: 38, borderRadius: 10,
                  background: '#FFFBF5', border: '1px solid #F0EAE0',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: m.color || '#57534E', flexShrink: 0,
                }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill={m.color ? m.color : 'none'} stroke={m.color || 'currentColor'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    {m.icon}
                  </svg>
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontFamily: MONO, fontSize: 10, color: '#A8A29E', letterSpacing: '.12em', textTransform: 'uppercase' }}>{m.label}</div>
                  <div style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 18, color: '#1C1917', lineHeight: 1.1, marginTop: 2 }}>{m.value}</div>
                  <div style={{ fontFamily: SANS, fontSize: 11, color: '#78716C', marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{m.sub}</div>
                </div>
              </div>
            ))}
          </div>

          {/* Cuisine + tags strip */}
          <div style={{ padding: '14px 28px', borderBottom: '1px solid #F0EAE0', background: '#fff', display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
            <span style={{ fontFamily: MONO, fontSize: 10, color: '#A8A29E', letterSpacing: '.15em', textTransform: 'uppercase', marginRight: 4 }}>Phân loại</span>
            {d.cuisine.map((cz) => (
              <span key={cz} style={{
                background: '#FFF7E8', color: '#78350F',
                border: '1px solid #FDE68A',
                padding: '3px 10px', borderRadius: 999,
                fontFamily: SANS, fontWeight: 600, fontSize: 11, whiteSpace: 'nowrap',
              }}>{cz}</span>
            ))}
          </div>

          {/* Two columns: ingredients + instructions */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 5fr) minmax(0, 7fr)',
            gap: 0, background: '#fff',
          }}>
            {/* Ingredients */}
            <section style={{
              padding: '24px 28px',
              borderRight: '1px solid #F0EAE0',
              background: '#FFFBF5',
            }}>
              <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 14 }}>
                <h3 style={{
                  fontFamily: DISPLAY, fontWeight: 800, fontSize: 22,
                  letterSpacing: '-.02em', margin: 0, color: '#1C1917',
                }}>Nguyên liệu</h3>
                <span style={{ fontFamily: MONO, fontSize: 10, color: '#A8A29E', letterSpacing: '.1em' }}>
                  {d.ingredients.length} món
                </span>
              </div>
              <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
                {d.ingredients.map((ing, i) => {
                  const inFridge = r.have && r.have.includes(ing.name.toLowerCase());
                  return (
                    <li key={i} style={{
                      display: 'flex', alignItems: 'flex-start', gap: 10,
                      padding: '8px 10px',
                      background: inFridge ? '#ECFDF5' : '#fff',
                      border: `1px solid ${inFridge ? '#BBF7D0' : '#F0EAE0'}`,
                      borderRadius: 10,
                    }}>
                      <span style={{
                        width: 18, height: 18, borderRadius: '50%',
                        background: inFridge ? '#16A34A' : '#fff',
                        border: `1.5px solid ${inFridge ? '#16A34A' : '#D6CFC4'}`,
                        flexShrink: 0, marginTop: 1,
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                      }}>
                        {inFridge && (
                          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                        )}
                      </span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontFamily: SANS, fontSize: 14, fontWeight: 600, color: '#1C1917', lineHeight: 1.3 }}>
                          {ing.name}
                        </div>
                        {ing.quantity && (
                          <div style={{ fontFamily: MONO, fontSize: 11, color: '#78716C', marginTop: 2 }}>
                            {ing.quantity}
                          </div>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>

            {/* Instructions */}
            <section style={{ padding: '24px 28px' }}>
              <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 14 }}>
                <h3 style={{
                  fontFamily: DISPLAY, fontWeight: 800, fontSize: 22,
                  letterSpacing: '-.02em', margin: 0, color: '#1C1917',
                }}>Cách làm</h3>
                <span style={{ fontFamily: MONO, fontSize: 10, color: '#A8A29E', letterSpacing: '.1em' }}>
                  {d.instructions.length} bước
                </span>
              </div>
              <ol style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 14 }}>
                {d.instructions.map((step, i) => (
                  <li key={i} style={{ display: 'flex', gap: 14 }}>
                    <div style={{
                      width: 28, height: 28, borderRadius: '50%', flexShrink: 0,
                      background: accent, color: '#fff',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontFamily: DISPLAY, fontWeight: 800, fontSize: 14,
                      boxShadow: `0 2px 6px ${accent}55`,
                    }}>{i + 1}</div>
                    <div style={{
                      flex: 1, fontFamily: SANS, fontSize: 14.5, lineHeight: 1.6,
                      color: '#1C1917', paddingTop: 4,
                    }}>{step}</div>
                  </li>
                ))}
              </ol>
            </section>
          </div>

          {/* Nutrition */}
          {d.nutrition && (
            <div style={{ padding: '20px 28px', borderTop: '1px solid #F0EAE0', background: '#FFFBF5' }}>
              <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 12 }}>
                <h4 style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 16, margin: 0, color: '#1C1917', letterSpacing: '-.01em' }}>
                  Dinh dưỡng (mỗi khẩu phần)
                </h4>
                <span style={{ fontFamily: MONO, fontSize: 10, color: '#A8A29E', letterSpacing: '.1em', textTransform: 'uppercase' }}>
                  ước tính
                </span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 10 }}>
                {Object.entries(d.nutrition).map(([k, v]) => {
                  const labels = { calories: 'Calo', protein: 'Đạm', totalCarb: 'Carb', sodium: 'Natri', dietaryFiber: 'Chất xơ', calcium: 'Canxi', potassium: 'Kali' };
                  return (
                    <div key={k} style={{
                      background: '#fff', border: '1px solid #F0EAE0',
                      borderRadius: 10, padding: '10px 12px',
                    }}>
                      <div style={{ fontFamily: MONO, fontSize: 10, color: '#A8A29E', letterSpacing: '.12em', textTransform: 'uppercase' }}>
                        {labels[k] || k}
                      </div>
                      <div style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 17, color: '#1C1917', marginTop: 2, lineHeight: 1.1 }}>
                        {v}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

window.RecipeModal = RecipeModal;

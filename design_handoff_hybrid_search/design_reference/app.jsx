// app.jsx — FridgeMindApp full single-page prototype
// Sticky brand header (always visible), giant hero logo, Google-style search
// bar with Thêm + Tìm món, ingredient chips, mode toggle (Thịnh hành ↔
// Kết quả), paged recipe feed with "Xem thêm".

const BRAND = {
  page: '#FFFBF5',
  card: '#FFFFFF',
  ink: '#1C1917',
  muted: '#78716C',
  border: '#E7E0D8',
  borderSoft: '#F0EAE0',
  primary: '#EA580C',
  primaryDeep: '#C2410C',
  secondary: '#FEF3C7',
  secondaryFg: '#78350F',
  cream: '#FFF7E8',
};

const DISPLAY = '"Bricolage Grotesque", system-ui, sans-serif';
const SANS = '"Plus Jakarta Sans", system-ui, sans-serif';
const MONO = '"JetBrains Mono", ui-monospace, monospace';

// ─────────────────────────────────────────────────────────────
// Brand mark — chef-hat-meets-fridge icon
// ─────────────────────────────────────────────────────────────
function BrandMark({ size = 40, accent = BRAND.primary }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-label="Fridge Mind AI">
      <rect x="3" y="3" width="42" height="42" rx="11" fill={BRAND.ink} />
      {/* fridge door split */}
      <line x1="24" y1="14" x2="24" y2="40" stroke={BRAND.page} strokeWidth="1.5" opacity=".25" />
      {/* chef hat */}
      <path d="M14 26c-2.5-1-3.5-3.4-2-5.6 1.4-2.2 4.2-2.4 5.8-.6.6-3 4-4.8 7-3.6 3-1.2 6.4.6 7 3.6 1.6-1.8 4.4-1.6 5.8.6 1.5 2.2.5 4.6-2 5.6v6H14v-6z" fill={accent}/>
      <rect x="14" y="32" width="20" height="4" rx="1" fill={accent}/>
      {/* sparkle (AI) */}
      <path d="M37 11l.9 2.1 2.1.9-2.1.9L37 17l-.9-2.1-2.1-.9 2.1-.9z" fill={accent}/>
    </svg>
  );
}

// ─────────────────────────────────────────────────────────────
// Sticky top bar — small logo always visible while scrolling
// ─────────────────────────────────────────────────────────────
function StickyHeader({ accent, scrolled, view, onNavigate, user, onLogin, onLogout }) {
  return (
    <div style={{
      position: 'sticky', top: 0, zIndex: 50,
      background: scrolled ? 'rgba(255,251,245,.88)' : 'transparent',
      backdropFilter: scrolled ? 'blur(14px) saturate(160%)' : 'none',
      WebkitBackdropFilter: scrolled ? 'blur(14px) saturate(160%)' : 'none',
      borderBottom: scrolled ? `1px solid ${BRAND.borderSoft}` : '1px solid transparent',
      transition: 'background .25s, border-color .25s',
    }}>
      <div style={{
        maxWidth: 1200, margin: '0 auto',
        padding: '14px 32px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <BrandMark size={36} accent={accent} />
          <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1 }}>
            <span style={{ fontFamily: DISPLAY, fontWeight: 800, fontSize: 18, letterSpacing: '-.02em', color: BRAND.ink }}>
              Fridge Mind <span style={{ color: accent }}>AI</span>
            </span>
            <span style={{ fontFamily: MONO, fontSize: 9, color: BRAND.muted, letterSpacing: '.15em', textTransform: 'uppercase', marginTop: 3 }}>
              cook · what · you · have
            </span>
          </div>
        </div>
        <nav style={{ display: 'flex', gap: 24, alignItems: 'center', fontFamily: SANS, fontWeight: 500, fontSize: 14, color: BRAND.ink }}>
          <a onClick={() => onNavigate('history')} style={{
            color: view === 'history' ? accent : BRAND.ink, cursor: 'pointer',
            fontWeight: view === 'history' ? 700 : 500,
            display: 'inline-flex', alignItems: 'center', gap: 6,
          }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
            Lịch sử
          </a>
          <a onClick={() => onNavigate('home')} style={{
            color: view === 'home' ? accent : BRAND.ink, cursor: 'pointer',
            fontWeight: view === 'home' ? 700 : 500,
          }}>Yêu thích</a>
          {user ? (
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <div style={{
                width: 32, height: 32, borderRadius: 999,
                background: accent, color: '#fff',
                display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                fontFamily: DISPLAY, fontWeight: 800, fontSize: 14,
                border: `2px solid ${BRAND.ink}`,
              }}>
                {user.username.slice(0, 1).toUpperCase()}
              </div>
              <span style={{ fontFamily: SANS, fontWeight: 600, fontSize: 13, color: BRAND.ink, maxWidth: 120, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {user.username}
              </span>
              <button onClick={onLogout} title="Đăng xuất" style={{
                background: 'transparent', border: `1.5px solid ${BRAND.border}`,
                padding: '6px 12px', borderRadius: 999,
                fontFamily: SANS, fontWeight: 600, fontSize: 12, color: BRAND.muted, cursor: 'pointer',
              }}>
                Thoát
              </button>
            </div>
          ) : (
            <button onClick={onLogin} style={{
              background: BRAND.ink, color: BRAND.page,
              border: 'none', padding: '8px 16px', borderRadius: 999,
              fontFamily: SANS, fontWeight: 600, fontSize: 13, cursor: 'pointer',
            }}>Đăng nhập</button>
          )}
        </nav>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Hero — GIANT logo treatment so the name is the first thing seen
// ─────────────────────────────────────────────────────────────
function Hero({ tone, accent }) {
  const t = window.COPY[tone];

  return (
    <section style={{ position: 'relative', padding: '32px 32px 0', overflow: 'hidden' }}>
      {/* decorative scatter */}
      <div aria-hidden style={{ position: 'absolute', top: 50, right: '6%', width: 240, height: 240, borderRadius: '50%', background: BRAND.secondary, opacity: .55, filter: 'blur(2px)' }} />
      <div aria-hidden style={{ position: 'absolute', top: 220, left: '4%', width: 70, height: 70, borderRadius: 20, background: accent, opacity: .12, transform: 'rotate(-14deg)' }} />
      <div aria-hidden style={{ position: 'absolute', top: 60, left: '38%', fontFamily: DISPLAY, fontSize: 22, color: accent, opacity: .25, transform: 'rotate(-8deg)' }}>★</div>

      <div style={{ maxWidth: 1200, margin: '0 auto', position: 'relative', textAlign: 'center', paddingTop: 24, paddingBottom: 32 }}>
        <div style={{
          display: 'inline-flex', alignItems: 'center', gap: 8,
          background: '#fff', border: `1.5px solid ${BRAND.border}`,
          padding: '6px 14px', borderRadius: 999,
          fontFamily: MONO, fontSize: 11, letterSpacing: '.12em', textTransform: 'uppercase',
          color: BRAND.ink, marginBottom: 22, whiteSpace: 'nowrap',
          boxShadow: '0 1px 0 rgba(0,0,0,.02), 0 2px 6px rgba(124,45,18,.06)',
        }}>
          <span style={{ width: 6, height: 6, borderRadius: 3, background: '#16A34A' }} />
          {t.tagline}
        </div>

        {/* GIANT logo — main brand moment */}
        <h1 style={{
          fontFamily: DISPLAY, fontWeight: 800,
          fontSize: 'clamp(72px, 11vw, 168px)',
          lineHeight: .88, letterSpacing: '-.045em',
          margin: 0, color: BRAND.ink,
          fontVariationSettings: '"wdth" 108',
        }}>
          Fridge Mind <span style={{
            position: 'relative', display: 'inline-block',
            background: accent, color: '#fff',
            padding: '0 26px 8px',
            borderRadius: 24, transform: 'rotate(-2.5deg)',
            boxShadow: `8px 8px 0 ${BRAND.ink}`,
            marginLeft: 4,
          }}>
            AI
            <span aria-hidden style={{
              position: 'absolute', top: -22, right: -18,
              fontFamily: DISPLAY, fontSize: 36, color: BRAND.ink,
              transform: 'rotate(18deg)', fontWeight: 900,
            }}>✦</span>
          </span>
        </h1>

        <p style={{
          maxWidth: 640, margin: '26px auto 0',
          fontFamily: SANS, fontSize: 18, lineHeight: 1.55,
          color: BRAND.muted, fontWeight: 500,
        }}>
          {t.heroSub}
        </p>
      </div>
    </section>
  );
}

// ─────────────────────────────────────────────────────────────
// Field-type badge — labels each search row as VECTOR vs FULL-TEXT
// so the hybrid retrieval is legible at a glance.
// ─────────────────────────────────────────────────────────────
function FieldTypeBadge({ kind, label, accent }) {
  const isVec = kind === 'vector';
  return (
    <div style={{
      display: 'inline-flex', alignItems: 'center', gap: 9, flexShrink: 0,
      paddingRight: 14, borderRight: `1.5px solid ${BRAND.borderSoft}`,
      minWidth: 132,
    }}>
      <div style={{
        width: 34, height: 34, borderRadius: 10, flexShrink: 0,
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        background: isVec ? BRAND.ink : `${accent}1A`,
        color: isVec ? BRAND.page : accent,
      }}>
        {isVec ? (
          // vector / scatter-points glyph
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="6" cy="7" r="1.6"/><circle cx="17" cy="6" r="1.6"/><circle cx="12" cy="13" r="1.6"/><circle cx="7" cy="18" r="1.6"/><circle cx="18" cy="17" r="1.6"/><path d="M6 7l6 6M17 6l-5 7M12 13l-5 5M12 13l6 4" opacity=".45"/></svg>
        ) : (
          // full-text / type glyph
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="4 7 4 4 20 4 20 7"/><line x1="9" y1="20" x2="15" y2="20"/><line x1="12" y1="4" x2="12" y2="20"/></svg>
        )}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.15 }}>
        <span style={{ fontFamily: MONO, fontSize: 9, fontWeight: 600, letterSpacing: '.14em', textTransform: 'uppercase', color: isVec ? BRAND.ink : accent }}>
          {isVec ? 'Vector' : 'Full-text'}
        </span>
        <span style={{ fontFamily: SANS, fontSize: 13, fontWeight: 600, color: BRAND.muted }}>
          {label}
        </span>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Hybrid search — two stacked fields (vector ingredients + full-text)
// fused into one card, one "Tìm món" action.
// ─────────────────────────────────────────────────────────────
function SearchBar({ ing, ft, tone, accent, onSearch }) {
  const t = window.COPY[tone];

  const ftKey = (e) => { if (e.key === 'Enter') { e.preventDefault(); onSearch(); } };

  return (
    <div style={{ maxWidth: 880, margin: '0 auto', padding: '0 32px' }}>
      <div style={{
        background: '#fff', border: `2px solid ${BRAND.ink}`,
        borderRadius: 28,
        boxShadow: `0 1px 0 rgba(0,0,0,.02), 0 16px 40px rgba(124,45,18,.10)`,
        overflow: 'hidden',
      }}>
        {/* ── Row 1 · VECTOR · ingredients ── */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 12px 12px 18px' }}>
          <FieldTypeBadge kind="vector" label={t.ingFieldLabel} accent={accent} />
          <input
            value={ing.text}
            onChange={(e) => ing.setText(e.target.value)}
            onKeyDown={ing.onKey}
            placeholder={t.placeholder}
            style={{
              flex: 1, minWidth: 0, fontFamily: SANS, fontSize: 17, fontWeight: 500,
              background: 'transparent', border: 'none', outline: 'none',
              color: BRAND.ink, padding: '6px 2px',
            }}
          />
          <button onClick={() => ing.add(ing.text)} style={{
            background: BRAND.cream, color: BRAND.ink,
            border: `1.5px solid ${BRAND.border}`,
            padding: '9px 15px', borderRadius: 999,
            fontFamily: SANS, fontWeight: 700, fontSize: 14, cursor: 'pointer',
            display: 'inline-flex', alignItems: 'center', gap: 6, flexShrink: 0,
          }}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            {t.addBtn}
          </button>
        </div>

        {/* divider with a fuse glyph aligned to the field-badge column */}
        <div style={{ position: 'relative', height: 1, background: BRAND.borderSoft, margin: '0 18px' }}>
          <span style={{
            position: 'absolute', left: 122, top: -10,
            width: 22, height: 22, borderRadius: 999,
            background: '#fff', border: `1.5px solid ${BRAND.borderSoft}`,
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
            fontFamily: MONO, fontSize: 13, fontWeight: 700, color: BRAND.muted,
          }}>+</span>
        </div>

        {/* ── Row 2 · FULL-TEXT · keyword ── */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 12px 12px 18px' }}>
          <FieldTypeBadge kind="text" label={t.ftFieldLabel} accent={accent} />
          <input
            value={ft.text}
            onChange={(e) => ft.setText(e.target.value)}
            onKeyDown={ftKey}
            placeholder={t.ftPlaceholder}
            style={{
              flex: 1, minWidth: 0, fontFamily: SANS, fontSize: 17, fontWeight: 500,
              background: 'transparent', border: 'none', outline: 'none',
              color: BRAND.ink, padding: '6px 2px',
            }}
          />
          {ft.text && (
            <button onClick={() => ft.setText('')} title="Xóa từ khóa" style={{
              background: 'transparent', border: 'none', cursor: 'pointer', flexShrink: 0,
              color: BRAND.muted, padding: 6, display: 'inline-flex',
            }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            </button>
          )}
          <button onClick={onSearch} style={{
            background: accent, color: '#fff', border: 'none',
            padding: '11px 22px', borderRadius: 999,
            fontFamily: DISPLAY, fontWeight: 700, fontSize: 15, cursor: 'pointer',
            display: 'inline-flex', alignItems: 'center', gap: 7, flexShrink: 0,
            boxShadow: `0 4px 12px ${accent}66`,
          }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            {t.searchBtn}
          </button>
        </div>
      </div>

      {/* combine hint */}
      <div style={{ textAlign: 'center', marginTop: 12 }}>
        <span style={{ fontFamily: MONO, fontSize: 10.5, color: BRAND.muted, letterSpacing: '.08em' }}>
          <b style={{ color: BRAND.ink }}>Vector</b> <span style={{ color: accent }}>＋</span> <b style={{ color: accent }}>Full-text</b> · {t.combineHint}
        </span>
      </div>

      {/* chips list (added ingredients) */}
      {ing.items.length > 0 && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 16, flexWrap: 'wrap', justifyContent: 'center' }}>
          <span style={{ fontFamily: MONO, fontSize: 10, color: BRAND.muted, letterSpacing: '.15em', textTransform: 'uppercase', whiteSpace: 'nowrap' }}>
            {t.chipsLabel} · {ing.items.length}
          </span>
          {ing.items.map((x) => (
            <button key={x} onClick={() => ing.remove(x)} style={{
              fontFamily: SANS, fontSize: 13, fontWeight: 600,
              background: '#fff', color: BRAND.ink,
              border: `1.5px solid ${BRAND.ink}`, padding: '4px 10px 4px 12px', borderRadius: 999,
              cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6,
              boxShadow: `2px 2px 0 ${BRAND.ink}`,
            }}>
              {x}
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            </button>
          ))}
        </div>
      )}

      {/* quick add */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 12, flexWrap: 'wrap', justifyContent: 'center' }}>
        <span style={{ fontFamily: MONO, fontSize: 10, color: BRAND.muted, letterSpacing: '.15em', textTransform: 'uppercase', whiteSpace: 'nowrap' }}>
          {t.quickAdd}
        </span>
        {window.SUGGEST_POOL.filter((s) => !ing.items.includes(s)).slice(0, 8).map((s) => (
          <button key={s} onClick={() => ing.add(s)} style={{
            fontFamily: SANS, fontSize: 12, fontWeight: 500,
            background: 'transparent', color: BRAND.muted,
            border: `1px dashed ${BRAND.border}`, padding: '3px 9px', borderRadius: 999,
            cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 3,
          }}>+ {s}</button>
        ))}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Mode toggle: Trending vs Search results
// ─────────────────────────────────────────────────────────────
function ModeToggle({ mode, setMode, hasSearched, tone, accent }) {
  const t = window.COPY[tone];
  const opts = [
    { id: 'trending', label: t.trendingBtn, icon: 'flame' },
    { id: 'results',  label: t.resultsBtn,  icon: 'list',  needSearch: true },
  ];

  return (
    <div style={{ display: 'flex', justifyContent: 'center', marginTop: 28 }}>
      <div style={{
        display: 'inline-flex', gap: 4, padding: 4,
        background: '#fff', border: `1.5px solid ${BRAND.border}`,
        borderRadius: 999,
        boxShadow: '0 2px 8px rgba(124,45,18,.06)',
      }}>
        {opts.map((o) => {
          const active = mode === o.id;
          const disabled = o.needSearch && !hasSearched;
          return (
            <button key={o.id}
              onClick={() => !disabled && setMode(o.id)}
              disabled={disabled}
              style={{
                fontFamily: SANS, fontWeight: 700, fontSize: 14,
                background: active ? BRAND.ink : 'transparent',
                color: active ? BRAND.page : disabled ? '#D6D3D1' : BRAND.ink,
                border: 'none', padding: '9px 18px', borderRadius: 999,
                cursor: disabled ? 'not-allowed' : 'pointer',
                display: 'inline-flex', alignItems: 'center', gap: 6,
                transition: 'all .18s',
              }}>
              {o.icon === 'flame' ? (
                <svg width="14" height="14" viewBox="0 0 24 24" fill={active ? accent : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg>
              ) : (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>
              )}
              {o.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Feed — recipe grid + paginated "Xem thêm"
// ─────────────────────────────────────────────────────────────
function Feed({ mode, ingItems, query, tone, accent, onCardClick, hist }) {
  const t = window.COPY[tone];
  const [shown, setShown] = React.useState(4);
  const qTrim = String(query || '').trim();

  // Reset paging when the underlying list source changes
  const fingerprint = mode + '|' + ingItems.join(',') + '|' + qTrim;
  const lastFp = React.useRef(fingerprint);
  React.useEffect(() => {
    if (lastFp.current !== fingerprint) {
      lastFp.current = fingerprint;
      setShown(4);
    }
  }, [fingerprint]);

  const all = mode === 'trending'
    ? window.rankByTrending()
    : window.rankByCombined(ingItems, qTrim);
  const visible = all.slice(0, shown);
  const remaining = all.length - shown;

  // Build the "matched on" descriptor for the results badge.
  const parts = [];
  if (ingItems.length) parts.push(`${ingItems.length} nguyên liệu`);
  if (qTrim) parts.push(`từ khóa "${qTrim}"`);
  const matchDesc = parts.length ? parts.join(' + ') : 'tất cả món';

  return (
    <section style={{ maxWidth: 1200, margin: '0 auto', padding: '44px 32px 64px' }}>
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16, marginBottom: 26 }}>
        <div>
          <div style={{
            display: 'inline-flex', alignItems: 'center', gap: 8,
            background: mode === 'trending' ? accent : BRAND.ink, color: '#fff',
            padding: '5px 12px', borderRadius: 999,
            fontFamily: MONO, fontSize: 11, fontWeight: 600, letterSpacing: '.1em', textTransform: 'uppercase',
            marginBottom: 12, whiteSpace: 'nowrap',
          }}>
            {mode === 'trending' ? '🔥' : '🍽'}
            {mode === 'trending' ? 'Live · cập nhật mỗi 5 phút' : `Khớp với ${matchDesc}`}
          </div>
          <h2 style={{
            fontFamily: DISPLAY, fontWeight: 800,
            fontSize: 48, lineHeight: 1, letterSpacing: '-.03em',
            margin: 0, color: BRAND.ink, textWrap: 'balance',
          }}>
            {mode === 'trending' ? t.feedTrendingTitle : t.feedResultsTitle}
          </h2>
          <p style={{ fontFamily: SANS, fontSize: 15, color: BRAND.muted, margin: '8px 0 0', fontWeight: 500 }}>
            {mode === 'trending' ? t.feedTrendingSub : t.feedResultsSub}
          </p>
        </div>
        <div style={{
          fontFamily: MONO, fontSize: 11, color: BRAND.muted, textAlign: 'right', letterSpacing: '.05em',
        }}>
          hiển thị <b style={{ color: BRAND.ink, fontFamily: DISPLAY, fontSize: 16 }}>{visible.length}</b><br/>
          trên {all.length} món
        </div>
      </div>

      <div style={{
        display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 20,
      }}>
        {visible.map((r, i) => (
          <window.RecipeCard key={r.id} recipe={r} rank={i + 1} accent={accent} tone={tone} onClick={onCardClick} hist={hist} />
        ))}
      </div>

      {all.length === 0 && (
        <div style={{
          textAlign: 'center', padding: '48px 24px',
          border: `1.5px dashed ${BRAND.border}`, borderRadius: 24, background: '#fff',
        }}>
          <div style={{ fontFamily: DISPLAY, fontWeight: 800, fontSize: 22, color: BRAND.ink, marginBottom: 8 }}>
            Không có món nào khớp “{qTrim}”
          </div>
          <div style={{ fontFamily: SANS, fontSize: 14, color: BRAND.muted }}>
            Thử từ khóa khác (vd “món việt”, “canh”, “xào”) hoặc bỏ bớt nguyên liệu.
          </div>
        </div>
      )}

      {/* Xem thêm */}
      {remaining > 0 ? (
        <div style={{ textAlign: 'center', marginTop: 36 }}>
          <button onClick={() => setShown((s) => Math.min(s + 4, all.length))} style={{
            background: '#fff', color: BRAND.ink,
            border: `2px solid ${BRAND.ink}`,
            padding: '14px 32px', borderRadius: 999,
            fontFamily: DISPLAY, fontWeight: 700, fontSize: 16, cursor: 'pointer',
            boxShadow: `4px 4px 0 ${BRAND.ink}`,
            display: 'inline-flex', alignItems: 'center', gap: 10,
            transition: 'all .15s',
          }}
            onMouseEnter={(e) => { e.currentTarget.style.transform = 'translate(-2px, -2px)'; e.currentTarget.style.boxShadow = `6px 6px 0 ${BRAND.ink}`; }}
            onMouseLeave={(e) => { e.currentTarget.style.transform = ''; e.currentTarget.style.boxShadow = `4px 4px 0 ${BRAND.ink}`; }}
          >
            {t.seeMore}
            <span style={{
              background: accent, color: '#fff',
              padding: '2px 8px', borderRadius: 999,
              fontFamily: MONO, fontSize: 12, fontWeight: 700,
            }}>+{Math.min(4, remaining)}</span>
          </button>
        </div>
      ) : (
        all.length > 0 && (
          <div style={{ textAlign: 'center', marginTop: 36, fontFamily: SANS, color: BRAND.muted, fontSize: 14 }}>
            Đã hiện hết {all.length} món · <button onClick={() => { setShown(4); window.scrollTo({ top: 0, behavior: 'smooth' }); }} style={{ color: accent, background: 'transparent', border: 'none', cursor: 'pointer', fontFamily: 'inherit', fontWeight: 700, fontSize: 14 }}>{t.backToTop} ↑</button>
          </div>
        )
      )}
    </section>
  );
}

// ─────────────────────────────────────────────────────────────
// Footer
// ─────────────────────────────────────────────────────────────
function AppFooter({ accent }) {
  return (
    <footer style={{
      borderTop: `1px solid ${BRAND.borderSoft}`,
      padding: '24px 32px 32px',
      maxWidth: 1200, margin: '0 auto',
      display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16,
      fontFamily: SANS, fontSize: 13, color: BRAND.muted,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <BrandMark size={28} accent={accent} />
        <div>
          <div style={{ fontWeight: 700, color: BRAND.ink, fontFamily: DISPLAY, fontSize: 15 }}>Fridge Mind AI</div>
          <div style={{ fontSize: 11, color: BRAND.muted }}>© 2026 · Cook-What-You-Have</div>
        </div>
      </div>
      <div style={{ display: 'flex', gap: 24, fontSize: 12 }}>
        <span>700K rating thật · Food.com (Kaggle)</span>
        <span>231K công thức · MongoDB Vector Search</span>
        <span>&lt; 200ms · top-k retrieval</span>
      </div>
    </footer>
  );
}

// ─────────────────────────────────────────────────────────────
// Top-level App
// ─────────────────────────────────────────────────────────────
function FridgeMindApp({ tone = 'casual', accent = BRAND.primary }) {
  const ing = window.useIngredients(['cà chua', 'trứng', 'hành lá']);
  const [ftText, setFtText] = React.useState('');
  const ft = { text: ftText, setText: setFtText };
  const hist = window.useHistory();
  const [mode, setMode] = React.useState('trending'); // default: trending
  const [hasSearched, setHasSearched] = React.useState(false);
  const [scrolled, setScrolled] = React.useState(false);
  const [activeRecipe, setActiveRecipe] = React.useState(null);
  const [view, setView] = React.useState('home'); // 'home' | 'history'
  const [authOpen, setAuthOpen] = React.useState(false);
  const [authMode, setAuthMode] = React.useState('login');
  const [user, setUser] = React.useState(() => {
    try { return JSON.parse(localStorage.getItem('fm_user') || 'null'); } catch { return null; }
  });

  const openAuth = (m = 'login') => { setAuthMode(m); setAuthOpen(true); };
  const handleAuth = ({ username, email, mode: m }) => {
    const u = { username, email: email || undefined, since: Date.now() };
    setUser(u);
    try { localStorage.setItem('fm_user', JSON.stringify(u)); } catch {}
  };
  const handleLogout = () => {
    setUser(null);
    try { localStorage.removeItem('fm_user'); } catch {}
  };

  const navigate = (v) => {
    setView(v);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  React.useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 80);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const onSearch = () => {
    if (ing.text.trim()) ing.add(ing.text);
    setHasSearched(true);
    setMode('results');
  };
  return (
    <div style={{
      minHeight: '100vh',
      background: BRAND.page, color: BRAND.ink,
      fontFamily: SANS,
    }}>
      <StickyHeader accent={accent} scrolled={scrolled} view={view} onNavigate={navigate} user={user} onLogin={() => openAuth('login')} onLogout={handleLogout} />
      {view === 'home' ? (
        <React.Fragment>
          <Hero tone={tone} accent={accent} />
          <SearchBar ing={ing} ft={ft} tone={tone} accent={accent} onSearch={onSearch} />
          <ModeToggle mode={mode} setMode={setMode} hasSearched={hasSearched} tone={tone} accent={accent} />
          <Feed mode={mode} ingItems={ing.items} query={ft.text} tone={tone} accent={accent} onCardClick={setActiveRecipe} hist={hist} />
        </React.Fragment>
      ) : (
        <window.HistoryScreen
          tone={tone}
          accent={accent}
          hist={hist}
          onBack={() => navigate('home')}
          onOpenRecipe={setActiveRecipe}
        />
      )}
      <AppFooter accent={accent} />

      {activeRecipe && (
        <window.RecipeModal
          recipe={activeRecipe}
          onClose={() => setActiveRecipe(null)}
          accent={accent}
          tone={tone}
          hist={hist}
        />
      )}

      <window.AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        accent={accent}
        initialMode={authMode}
        onAuth={handleAuth}
      />
    </div>
  );
}

window.FridgeMindApp = FridgeMindApp;
window.BRAND = BRAND;

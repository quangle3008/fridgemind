// recipe-card.jsx — Card used in the feed (search results + trending)

function RecipeCard({ recipe: r, rank, accent, tone = 'casual', onClick, hist }) {
  const t = window.COPY[tone];
  const [expanded, setExpanded] = React.useState(false);
  const [cookPulse, setCookPulse] = React.useState(false);

  const colorMap = {
    tomato:  { block: '#FFE5D6', label: '#7C2D12' },
    spring:  { block: '#D9F0C1', label: '#365314' },
    sun:     { block: '#FEF3C7', label: '#78350F' },
    ocean:   { block: '#D9EBFA', label: '#1E40AF' },
    rust:    { block: '#FAD7C2', label: '#7C2D12' },
  };
  const c = colorMap[r.color] || colorMap.tomato;

  const handleAction = (e, action) => {
    e.stopPropagation();
    if (!hist) return;
    if (action === 'like') hist.toggleLike(r);
    else if (action === 'save') hist.toggleSave(r);
    else if (action === 'cook') {
      hist.addCook(r);
      setCookPulse(true);
      setTimeout(() => setCookPulse(false), 900);
    }
  };

  const liked = hist ? hist.isLiked(r) : false;
  const saved = hist ? hist.isSaved(r) : false;
  const cooks = hist ? hist.cookCount(r) : 0;

  const stop = (e) => e.stopPropagation();

  return (
    <article
      onClick={() => onClick && onClick(r)}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={(e) => { if (onClick && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onClick(r); } }}
      style={{
        background: '#fff',
        border: '1.5px solid #E7E0D8',
        borderRadius: 20,
        overflow: 'hidden',
        boxShadow: '0 1px 0 rgba(0,0,0,.02), 0 8px 24px rgba(124,45,18,.06)',
        display: 'flex', flexDirection: 'column',
        transition: 'transform .15s, box-shadow .15s',
        cursor: onClick ? 'pointer' : 'default',
      }}
      onMouseEnter={(e) => { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = '0 1px 0 rgba(0,0,0,.02), 0 14px 32px rgba(124,45,18,.12)'; }}
      onMouseLeave={(e) => { e.currentTarget.style.transform = ''; e.currentTarget.style.boxShadow = '0 1px 0 rgba(0,0,0,.02), 0 8px 24px rgba(124,45,18,.06)'; }}
    >
      {/* image plate */}
      <div style={{
        height: 180, position: 'relative',
        background: c.block,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>
        {/* placeholder food chip */}
        <div style={{
          width: 96, height: 96, borderRadius: '50%',
          background: '#fff',
          border: `2px dashed ${c.label}`,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          color: c.label, fontFamily: '"JetBrains Mono", ui-monospace, monospace',
          fontSize: 10, letterSpacing: '.1em', textAlign: 'center', lineHeight: 1.4, padding: 8,
        }}>
          [ ảnh<br/>{r.name.split(' ').slice(0, 2).join(' ')} ]
        </div>

        {/* rank */}
        <div style={{
          position: 'absolute', top: 12, left: 12,
          background: '#1C1917', color: '#FFFBF5',
          width: 32, height: 32, borderRadius: '50%',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontFamily: '"Bricolage Grotesque", system-ui', fontWeight: 700, fontSize: 14,
          boxShadow: '0 2px 6px rgba(0,0,0,.18)',
        }}>{rank}</div>

        {/* match pill */}
        <div style={{
          position: 'absolute', top: 12, right: 12,
          background: accent, color: '#fff',
          padding: '5px 12px', borderRadius: 999,
          fontFamily: '"Bricolage Grotesque", system-ui', fontWeight: 700, fontSize: 13,
          boxShadow: '0 2px 6px rgba(124,45,18,.25)',
        }}>{r.score}<span style={{ fontSize: 10, opacity: .85 }}>%</span></div>

        {/* tag */}
        <div style={{
          position: 'absolute', bottom: 10, left: 10,
          background: '#fff', color: '#1C1917',
          padding: '3px 9px', borderRadius: 999,
          fontFamily: '"Plus Jakarta Sans", system-ui', fontWeight: 600, fontSize: 11,
          border: '1px solid #E7E0D8', whiteSpace: 'nowrap',
        }}>{r.tag}</div>
      </div>

      {/* body */}
      <div style={{ padding: '16px 18px 14px', display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
        <div>
          <h3 style={{
            fontFamily: '"Bricolage Grotesque", system-ui',
            fontWeight: 700, fontSize: 20, lineHeight: 1.1, letterSpacing: '-.01em',
            margin: 0, color: '#1C1917',
          }}>{r.name}</h3>
          <div style={{ fontFamily: '"JetBrains Mono", ui-monospace, monospace', fontSize: 10, color: '#A8A29E', marginTop: 2, letterSpacing: '.02em' }}>
            {r.en}
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, fontSize: 12, color: '#57534E', fontWeight: 500 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, whiteSpace: 'nowrap' }}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/></svg>
            {r.time} phút
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, whiteSpace: 'nowrap' }}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="#F59E0B" stroke="#F59E0B" strokeWidth="1.5" strokeLinejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
            {r.rating} <span style={{ color: '#A8A29E', fontWeight: 400 }}>({r.reviews.toLocaleString('vi-VN')})</span>
          </span>
          <span style={{ color: '#A8A29E', whiteSpace: 'nowrap' }}>· {r.diff}</span>
        </div>

        {/* ingredient match pills */}
        {(r.have.length > 0 || r.need.length > 0) && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
            {r.have.slice(0, 4).map((h) => (
              <span key={h} style={{
                background: '#ECFDF5', color: '#166534', border: '1px solid #BBF7D0',
                fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 6,
                display: 'inline-flex', alignItems: 'center', gap: 3, whiteSpace: 'nowrap',
              }}>
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                {h}
              </span>
            ))}
            {r.need.length > 0 && (
              <span style={{
                background: '#FEF3C7', color: '#78350F', border: '1px solid #FDE68A',
                fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 6, whiteSpace: 'nowrap',
              }}>
                {t.missing} {r.need.length}
              </span>
            )}
          </div>
        )}

        <button
          onClick={(e) => { e.stopPropagation(); setExpanded((x) => !x); }}
          style={{
            display: 'inline-flex', alignItems: 'center', gap: 4,
            background: 'transparent', border: 'none', padding: 0, cursor: 'pointer',
            color: accent, fontFamily: '"Plus Jakarta Sans", system-ui', fontWeight: 600, fontSize: 12,
            alignSelf: 'flex-start', marginTop: 2,
          }}>
          {expanded ? '▾' : '▸'} {t.why}
        </button>

        {expanded && (
          <div onClick={stop} style={{ background: '#FFFBF5', border: '1px solid #F0EAE0', borderRadius: 10, padding: 12, fontSize: 12, color: '#44403C', lineHeight: 1.5 }}>
            <div style={{ marginBottom: 8 }}>{r.why}.</div>
            {[
              { label: 'Khớp nguyên liệu', value: r.have.length ? Math.round(r.hits ? (r.hits / r.have.length) * 100 : 70) : 60, color: '#16A34A' },
              { label: 'Hợp khẩu vị (CF)', value: Math.min(99, r.score + 3), color: '#2563EB' },
              { label: 'Độ phổ biến', value: r.pop, color: '#A855F7' },
            ].map((s) => (
              <div key={s.label} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                <span style={{ width: 110, fontSize: 11 }}>{s.label}</span>
                <div style={{ flex: 1, height: 5, background: '#F5F0E8', borderRadius: 999, overflow: 'hidden' }}>
                  <div style={{ width: `${s.value}%`, height: '100%', background: s.color, borderRadius: 999 }} />
                </div>
                <span style={{ width: 32, textAlign: 'right', fontFamily: '"JetBrains Mono", monospace', fontSize: 11 }}>{s.value}%</span>
              </div>
            ))}
          </div>
        )}

        {/* actions */}
        <div style={{ display: 'flex', gap: 6, marginTop: 'auto', paddingTop: 10, borderTop: '1px solid #F0EAE0' }}>
          {[
            { id: 'like',  label: liked ? 'Đã thích' : 'Thích',         active: liked,     pulse: false,     color: '#DC2626', icon: <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/> },
            { id: 'save',  label: saved ? 'Đã lưu'   : 'Lưu',           active: saved,     pulse: false,     color: '#2563EB', icon: <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/> },
            { id: 'cook',  label: cooks > 0 ? `Đã nấu·${cooks}` : 'Đã nấu', active: cooks > 0, pulse: cookPulse, color: '#16A34A', icon: <><polyline points="20 6 9 17 4 12"/><circle cx="12" cy="12" r="10"/></> },
          ].map((a) => {
            const fill = a.active && a.id !== 'cook' ? a.color : 'none';
            return (
              <button key={a.id} onClick={(e) => handleAction(e, a.id)} style={{
                flex: 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5,
                background: a.active ? a.color + '18' : 'transparent',
                color: a.active ? a.color : '#57534E',
                border: `1.5px solid ${a.active ? a.color + '88' : '#E7E0D8'}`,
                padding: '6px 8px', borderRadius: 10, cursor: 'pointer',
                fontFamily: '"Plus Jakarta Sans", system-ui', fontWeight: 700, fontSize: 12,
                boxShadow: a.active ? `0 0 0 3px ${a.color}1F` : 'none',
                transform: a.pulse ? 'scale(1.08)' : 'scale(1)',
                transition: 'transform .15s',
                whiteSpace: 'nowrap',
              }}>
                <svg width="13" height="13" viewBox="0 0 24 24" fill={fill} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  {a.icon}
                </svg>
                {a.label}
              </button>
            );
          })}
        </div>
      </div>
    </article>
  );
}

window.RecipeCard = RecipeCard;

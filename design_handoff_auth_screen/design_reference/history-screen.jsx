// history-screen.jsx — màn hình "Lịch sử"
// Hiển thị mọi món người dùng đã tương tác: thích / lưu / đã nấu.
// Bố cục:
//   • Hero header: tổng số tương tác + 3 thẻ thống kê
//   • Bộ lọc tab + thanh tìm kiếm + sort
//   • Timeline gom theo nhóm thời gian: Hôm nay / Hôm qua / Tuần này / Trước
//   • Mỗi dòng = ảnh thumbnail + tên + chip hành động + timestamp + actions

const HISTORY_BRAND = {
  page: '#FFFBF5',
  card: '#FFFFFF',
  ink: '#1C1917',
  muted: '#78716C',
  border: '#E7E0D8',
  borderSoft: '#F0EAE0',
  cream: '#FFF7E8',
};

const HIST_DISPLAY = '"Bricolage Grotesque", system-ui, sans-serif';
const HIST_SANS = '"Plus Jakarta Sans", system-ui, sans-serif';
const HIST_MONO = '"JetBrains Mono", ui-monospace, monospace';

// Action style map
const ACTION_STYLE = {
  like: { label: 'Đã thích',  emoji: '❤️', color: '#DC2626', bg: '#FEF2F2', border: '#FECACA',
          icon: (s) => <svg width={s} height={s} viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg> },
  save: { label: 'Đã lưu',    emoji: '🔖', color: '#2563EB', bg: '#EFF6FF', border: '#BFDBFE',
          icon: (s) => <svg width={s} height={s} viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg> },
  cook: { label: 'Đã nấu',    emoji: '🍳', color: '#16A34A', bg: '#F0FDF4', border: '#BBF7D0',
          icon: (s) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg> },
};

// (Seed data moved to shared.jsx — see useHistory() hook.)
// Kept here for reference; not called.
function _legacyBuildHistory() {
  const now = new Date('2026-05-27T19:30:00');
  const HOUR = 3600 * 1000;
  const DAY = 24 * HOUR;
  const seed = [
    // recipe id, action, hoursAgo, note?
    [13, 'cook',   1.5,  '2 lần trong tuần'],
    [1,  'like',   3,    null],
    [1,  'cook',   25,   'Bữa sáng, ngon'],
    [4,  'save',   26,   null],
    [12, 'cook',   28,   'Sáng đi học'],
    [5,  'like',   30,   'Phải thử cuối tuần'],
    [2,  'cook',   52,   'Cả nhà khen'],
    [3,  'save',   55,   null],
    [15, 'like',   72,   null],
    [13, 'cook',   76,   'Đêm khuya'],
    [6,  'save',   100,  'Để dành cuối tuần'],
    [7,  'like',   120,  null],
    [9,  'save',   140,  null],
    [16, 'cook',   168,  null],
    [11, 'like',   200,  null],
    [8,  'save',   240,  'Tết làm'],
    [10, 'like',   290,  null],
    [14, 'cook',   340,  'Khi cảm cúm'],
    [2,  'like',   380,  null],
    [5,  'save',   420,  null],
  ];
  return seed.map(([id, action, hours, note], i) => {
    const recipe = window.RECIPES.find((r) => r.id === id);
    return {
      uid: `${id}-${action}-${i}`,
      recipe, action, note,
      time: new Date(now.getTime() - hours * HOUR),
    };
  });
}

// ─────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────
function timeAgo(date, now = new Date('2026-05-27T19:30:00')) {
  const diff = now - date;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'vừa xong';
  if (mins < 60) return `${mins} phút trước`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} giờ trước`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days} ngày trước`;
  if (days < 30) return `${Math.floor(days / 7)} tuần trước`;
  return `${Math.floor(days / 30)} tháng trước`;
}

function timeOfDay(date) {
  const h = date.getHours();
  const m = date.getMinutes().toString().padStart(2, '0');
  return `${h}:${m}`;
}

function dateGroup(date, now = new Date('2026-05-27T19:30:00')) {
  const a = new Date(date); a.setHours(0,0,0,0);
  const b = new Date(now);  b.setHours(0,0,0,0);
  const diffDays = Math.round((b - a) / (24*3600*1000));
  if (diffDays === 0) return { key: 'today',      label: 'Hôm nay',    sub: a.toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit' }) };
  if (diffDays === 1) return { key: 'yesterday',  label: 'Hôm qua',    sub: a.toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit' }) };
  if (diffDays < 7)   return { key: 'thisweek',   label: 'Tuần này',   sub: `${diffDays} ngày trước` };
  if (diffDays < 30)  return { key: 'thismonth',  label: 'Tháng này',  sub: `${Math.floor(diffDays/7)} tuần trước` };
  return                   { key: 'older',       label: 'Trước đó',   sub: `${Math.floor(diffDays/30)} tháng trước` };
}

const colorMap = {
  tomato:  { block: '#FFE5D6', label: '#7C2D12' },
  spring:  { block: '#D9F0C1', label: '#365314' },
  sun:     { block: '#FEF3C7', label: '#78350F' },
  ocean:   { block: '#D9EBFA', label: '#1E40AF' },
  rust:    { block: '#FAD7C2', label: '#7C2D12' },
};

// ─────────────────────────────────────────────────────────────
// Stat card
// ─────────────────────────────────────────────────────────────
function StatCard({ action, count, accent, active, onClick }) {
  const s = ACTION_STYLE[action];
  return (
    <button onClick={onClick} style={{
      flex: 1, minWidth: 200,
      background: active ? s.color : '#fff',
      color: active ? '#fff' : HISTORY_BRAND.ink,
      border: `1.5px solid ${active ? s.color : HISTORY_BRAND.border}`,
      borderRadius: 18, padding: '18px 20px',
      display: 'flex', alignItems: 'center', gap: 14,
      cursor: 'pointer', textAlign: 'left',
      fontFamily: HIST_SANS,
      boxShadow: active
        ? `0 8px 22px ${s.color}40`
        : '0 1px 0 rgba(0,0,0,.02), 0 6px 18px rgba(124,45,18,.05)',
      transition: 'all .18s',
    }}>
      <div style={{
        width: 48, height: 48, borderRadius: 14,
        background: active ? 'rgba(255,255,255,.18)' : s.bg,
        color: active ? '#fff' : s.color,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        flexShrink: 0,
      }}>
        {s.icon(22)}
      </div>
      <div style={{ flex: 1 }}>
        <div style={{
          fontFamily: HIST_MONO, fontSize: 10, letterSpacing: '.15em',
          textTransform: 'uppercase', opacity: active ? .85 : .55,
          marginBottom: 2,
        }}>{s.label}</div>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
          <span style={{ fontFamily: HIST_DISPLAY, fontWeight: 800, fontSize: 36, lineHeight: 1, letterSpacing: '-.03em' }}>
            {count}
          </span>
          <span style={{ fontSize: 12, opacity: .7 }}>món</span>
        </div>
      </div>
    </button>
  );
}

// ─────────────────────────────────────────────────────────────
// Single history row
// ─────────────────────────────────────────────────────────────
function HistoryRow({ entry, accent, onOpen, onRepeat }) {
  const r = entry.recipe;
  const a = ACTION_STYLE[entry.action];
  const c = colorMap[r.color] || colorMap.tomato;
  const [hover, setHover] = React.useState(false);
  const [justRepeated, setJustRepeated] = React.useState(false);

  const handleRepeat = () => {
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
        gap: 16, alignItems: 'center',
        padding: '14px 16px',
        background: hover ? '#FFFBF5' : '#fff',
        border: `1px solid ${hover ? HISTORY_BRAND.border : HISTORY_BRAND.borderSoft}`,
        borderRadius: 14, cursor: 'pointer',
        transition: 'all .15s',
      }}
    >
      {/* thumb */}
      <div style={{
        position: 'relative', width: 76, height: 76, borderRadius: 12,
        background: c.block, flexShrink: 0,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        overflow: 'hidden',
      }}>
        <div style={{
          width: 48, height: 48, borderRadius: '50%', background: '#fff',
          border: `1.5px dashed ${c.label}`,
          fontFamily: HIST_MONO, fontSize: 8, color: c.label,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          textAlign: 'center', padding: 2, lineHeight: 1.1,
        }}>
          {r.name.split(' ')[0]}
        </div>
        {/* action badge */}
        <div style={{
          position: 'absolute', bottom: -2, right: -2,
          width: 26, height: 26, borderRadius: '50%',
          background: a.color, color: '#fff',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          border: '2px solid #fff',
        }}>
          {a.icon(13)}
        </div>
      </div>

      {/* main */}
      <div style={{ minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 4 }}>
          <h4 style={{
            fontFamily: HIST_DISPLAY, fontWeight: 700, fontSize: 18,
            margin: 0, color: HISTORY_BRAND.ink, letterSpacing: '-.01em',
          }}>{r.name}</h4>
          <span style={{
            fontFamily: HIST_SANS, fontSize: 11, fontWeight: 600,
            background: a.bg, color: a.color,
            border: `1px solid ${a.border}`,
            padding: '2px 8px', borderRadius: 999,
            display: 'inline-flex', alignItems: 'center', gap: 4,
          }}>
            <span style={{ display: 'inline-flex' }}>{a.icon(10)}</span>
            {a.label}
          </span>
        </div>
        <div style={{
          display: 'flex', gap: 12, flexWrap: 'wrap',
          fontSize: 12, color: HISTORY_BRAND.muted, fontFamily: HIST_SANS,
        }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/></svg>
            {r.time} phút
          </span>
          <span>· {r.diff}</span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
            <svg width="11" height="11" viewBox="0 0 24 24" fill="#F59E0B" stroke="#F59E0B" strokeWidth="1.5"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
            {r.rating}
          </span>
          <span style={{ color: HISTORY_BRAND.border }}>·</span>
          <span style={{ fontFamily: HIST_MONO, fontSize: 11 }}>{timeAgo(entry.time)} · {timeOfDay(entry.time)}</span>
        </div>
        {entry.note && (
          <div style={{
            marginTop: 6, fontSize: 12, color: HISTORY_BRAND.ink,
            fontStyle: 'italic', display: 'inline-flex', alignItems: 'center', gap: 6,
            background: HISTORY_BRAND.cream, padding: '3px 10px', borderRadius: 8,
            border: `1px solid ${HISTORY_BRAND.borderSoft}`,
          }}>
            <span style={{ opacity: .5 }}>“</span>{entry.note}<span style={{ opacity: .5 }}>”</span>
          </div>
        )}
      </div>

      {/* actions */}
      <div style={{ display: 'flex', gap: 6, alignItems: 'center' }} onClick={(e) => e.stopPropagation()}>
        {entry.action === 'cook' && (
          <button
            onClick={handleRepeat}
            title="Đánh dấu nấu lại hôm nay"
            style={{
              width: 34, height: 34, borderRadius: 10,
              background: justRepeated ? '#16A34A' : (hover ? '#fff' : 'transparent'),
              color: justRepeated ? '#fff' : accent,
              border: `1px solid ${justRepeated ? '#16A34A' : (hover ? HISTORY_BRAND.border : 'transparent')}`,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              cursor: 'pointer', transition: 'all .15s',
              transform: justRepeated ? 'scale(1.1)' : 'scale(1)',
            }}>
            {justRepeated ? (
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
            ) : (
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
            )}
          </button>
        )}
        <button onClick={() => onOpen(r)} title="Xem công thức" style={iconBtnStyle(HISTORY_BRAND.ink, hover)}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
        </button>
      </div>
    </div>
  );
}

function iconBtnStyle(color, hover, danger) {
  return {
    width: 34, height: 34, borderRadius: 10,
    background: hover ? '#fff' : 'transparent',
    color: danger ? color : color,
    border: `1px solid ${hover ? HISTORY_BRAND.border : 'transparent'}`,
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    cursor: 'pointer', transition: 'all .15s',
  };
}

// ─────────────────────────────────────────────────────────────
// Empty state
// ─────────────────────────────────────────────────────────────
function EmptyState({ filter, accent, onBack }) {
  const label = filter === 'all' ? 'lịch sử' : ACTION_STYLE[filter]?.label.toLowerCase();
  return (
    <div style={{
      textAlign: 'center', padding: '60px 20px',
      background: '#fff', border: `1.5px dashed ${HISTORY_BRAND.border}`,
      borderRadius: 20,
    }}>
      <div style={{ fontSize: 48, marginBottom: 12 }}>🍽</div>
      <h3 style={{ fontFamily: HIST_DISPLAY, fontWeight: 700, fontSize: 22, margin: '0 0 6px', color: HISTORY_BRAND.ink }}>
        Chưa có {label} nào
      </h3>
      <p style={{ fontFamily: HIST_SANS, fontSize: 14, color: HISTORY_BRAND.muted, margin: '0 0 18px' }}>
        Tương tác với món ăn — thích, lưu, hoặc đánh dấu đã nấu — chúng sẽ xuất hiện ở đây.
      </p>
      <button onClick={onBack} style={{
        background: accent, color: '#fff', border: 'none',
        padding: '10px 22px', borderRadius: 999, cursor: 'pointer',
        fontFamily: HIST_DISPLAY, fontWeight: 700, fontSize: 14,
      }}>Khám phá món ngon</button>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Main screen
// ─────────────────────────────────────────────────────────────
function HistoryScreen({ tone, accent, hist, onBack, onOpenRecipe }) {
  const { history, addCook } = hist;
  const [filter, setFilter]   = React.useState('all');  // 'all' | 'like' | 'save' | 'cook'
  const [query, setQuery]     = React.useState('');
  const [sort, setSort]       = React.useState('recent'); // 'recent' | 'oldest' | 'rating'
  const [toast, setToast]     = React.useState(null);

  const counts = React.useMemo(() => ({
    all:  history.length,
    like: history.filter((h) => h.action === 'like').length,
    save: history.filter((h) => h.action === 'save').length,
    cook: history.filter((h) => h.action === 'cook').length,
  }), [history]);

  const filtered = React.useMemo(() => {
    let list = history.slice();
    if (filter !== 'all') list = list.filter((e) => e.action === filter);
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      list = list.filter((e) => e.recipe.name.toLowerCase().includes(q) || e.recipe.en.toLowerCase().includes(q));
    }
    if (sort === 'recent') list.sort((a, b) => b.time - a.time);
    if (sort === 'oldest') list.sort((a, b) => a.time - b.time);
    if (sort === 'rating') list.sort((a, b) => b.recipe.rating - a.recipe.rating);
    return list;
  }, [history, filter, query, sort]);

  // Group by date bucket — only meaningful when sorted by time
  const grouped = React.useMemo(() => {
    if (sort === 'rating') return [{ group: { key: 'rated', label: 'Sắp theo đánh giá', sub: `${filtered.length} món` }, items: filtered }];
    const map = new Map();
    filtered.forEach((e) => {
      const g = dateGroup(e.time);
      if (!map.has(g.key)) map.set(g.key, { group: g, items: [] });
      map.get(g.key).items.push(e);
    });
    return Array.from(map.values());
  }, [filtered, sort]);

  // Quick-log: "Nấu lại" — adds a fresh cook entry without opening the modal.
  // The user already knows the recipe; they just want to mark today's cooking.
  const repeatCook = (recipe) => {
    addCook(recipe);
    setToast({ recipe, msg: 'Đã ghi nhận nấu lại ✓' });
    clearTimeout(repeatCook._t);
    repeatCook._t = setTimeout(() => setToast(null), 2600);
  };
  const clearAll = () => {};

  // Most cooked dish
  const topCooked = React.useMemo(() => {
    const cooks = history.filter((h) => h.action === 'cook');
    const count = new Map();
    cooks.forEach((c) => count.set(c.recipe.id, (count.get(c.recipe.id) || 0) + 1));
    let bestId = null, best = 0;
    count.forEach((v, k) => { if (v > best) { best = v; bestId = k; } });
    return bestId ? { recipe: window.RECIPES.find((r) => r.id === bestId), n: best } : null;
  }, [history]);

  return (
    <section style={{
      maxWidth: 1200, margin: '0 auto',
      padding: '32px 32px 64px', fontFamily: HIST_SANS,
    }}>
      {/* Back + title */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 22 }}>
        <button onClick={onBack} style={{
          display: 'inline-flex', alignItems: 'center', gap: 8,
          background: '#fff', color: HISTORY_BRAND.ink,
          border: `1.5px solid ${HISTORY_BRAND.border}`,
          padding: '8px 14px 8px 12px', borderRadius: 999,
          fontFamily: HIST_SANS, fontWeight: 600, fontSize: 13,
          cursor: 'pointer',
        }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>
          Quay lại
        </button>
        <span style={{ fontFamily: HIST_MONO, fontSize: 11, color: HISTORY_BRAND.muted, letterSpacing: '.15em', textTransform: 'uppercase' }}>
          / lịch sử tương tác
        </span>
      </div>

      {/* Hero */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 16, marginBottom: 24 }}>
        <div>
          <h1 style={{
            fontFamily: HIST_DISPLAY, fontWeight: 800,
            fontSize: 'clamp(48px, 7vw, 84px)', lineHeight: .92,
            letterSpacing: '-.035em', margin: 0, color: HISTORY_BRAND.ink,
          }}>
            Lịch sử <span style={{ color: accent }}>của bạn</span>
          </h1>
          <p style={{
            fontFamily: HIST_SANS, fontSize: 17, color: HISTORY_BRAND.muted,
            margin: '12px 0 0', maxWidth: 560, fontWeight: 500,
          }}>
            Tất cả món bạn từng <b style={{ color: '#DC2626' }}>thích</b>,{' '}
            <b style={{ color: '#2563EB' }}>lưu</b>, hoặc đánh dấu{' '}
            <b style={{ color: '#16A34A' }}>đã nấu</b> — sắp theo thời gian.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {topCooked && (
            <div style={{
              background: '#fff', border: `1.5px solid ${HISTORY_BRAND.border}`,
              borderRadius: 14, padding: '10px 14px',
              fontFamily: HIST_SANS, fontSize: 12, color: HISTORY_BRAND.ink,
              maxWidth: 240,
            }}>
              <div style={{ fontFamily: HIST_MONO, fontSize: 10, color: HISTORY_BRAND.muted, letterSpacing: '.12em', textTransform: 'uppercase', marginBottom: 2 }}>
                Món bạn nấu nhiều nhất
              </div>
              <div style={{ fontFamily: HIST_DISPLAY, fontWeight: 700, fontSize: 16, color: HISTORY_BRAND.ink }}>
                {topCooked.recipe.name} <span style={{ color: accent }}>· {topCooked.n}×</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Stats — also act as quick filters */}
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 24 }}>
        <button onClick={() => setFilter('all')} style={{
          flex: 1, minWidth: 180,
          background: filter === 'all' ? HISTORY_BRAND.ink : '#fff',
          color: filter === 'all' ? '#fff' : HISTORY_BRAND.ink,
          border: `1.5px solid ${filter === 'all' ? HISTORY_BRAND.ink : HISTORY_BRAND.border}`,
          borderRadius: 18, padding: '18px 20px',
          display: 'flex', alignItems: 'center', gap: 14,
          cursor: 'pointer', textAlign: 'left',
          fontFamily: HIST_SANS,
          boxShadow: filter === 'all' ? '0 8px 22px rgba(28,25,23,.18)' : '0 1px 0 rgba(0,0,0,.02), 0 6px 18px rgba(124,45,18,.05)',
          transition: 'all .18s',
        }}>
          <div style={{
            width: 48, height: 48, borderRadius: 14,
            background: filter === 'all' ? 'rgba(255,255,255,.18)' : HISTORY_BRAND.cream,
            color: filter === 'all' ? '#fff' : HISTORY_BRAND.ink,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontFamily: HIST_MONO, fontSize: 10, letterSpacing: '.15em', textTransform: 'uppercase', opacity: filter === 'all' ? .85 : .55, marginBottom: 2 }}>
              Tất cả
            </div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
              <span style={{ fontFamily: HIST_DISPLAY, fontWeight: 800, fontSize: 36, lineHeight: 1, letterSpacing: '-.03em' }}>{counts.all}</span>
              <span style={{ fontSize: 12, opacity: .7 }}>tương tác</span>
            </div>
          </div>
        </button>
        <StatCard action="like" count={counts.like} accent={accent} active={filter === 'like'} onClick={() => setFilter('like')} />
        <StatCard action="save" count={counts.save} accent={accent} active={filter === 'save'} onClick={() => setFilter('save')} />
        <StatCard action="cook" count={counts.cook} accent={accent} active={filter === 'cook'} onClick={() => setFilter('cook')} />
      </div>

      {/* Hint: how to remove from history */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 10,
        background: HISTORY_BRAND.cream,
        border: `1px solid ${HISTORY_BRAND.borderSoft}`,
        borderRadius: 12, padding: '10px 14px', marginBottom: 14,
        fontFamily: HIST_SANS, fontSize: 13, color: HISTORY_BRAND.ink,
      }}>
        <span style={{
          width: 24, height: 24, borderRadius: '50%', flexShrink: 0,
          background: accent, color: '#fff',
          display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
        </span>
        <span>
          Mở một món rồi bấm lại nút <b style={{ color: '#DC2626' }}>♥ Thích</b> hoặc <b style={{ color: '#2563EB' }}>🔖 Lưu</b> để bỏ khỏi lịch sử. Nút đang bật sẽ sáng lên.
        </span>
      </div>

      {/* Toolbar: search + sort */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap',
        background: '#fff', border: `1.5px solid ${HISTORY_BRAND.border}`,
        borderRadius: 14, padding: '8px 8px 8px 16px', marginBottom: 18,
      }}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={HISTORY_BRAND.muted} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Tìm trong lịch sử…"
          style={{
            flex: 1, minWidth: 200,
            background: 'transparent', border: 'none', outline: 'none',
            fontFamily: HIST_SANS, fontSize: 14, color: HISTORY_BRAND.ink,
            padding: '8px 0',
          }}
        />
        <div style={{ display: 'inline-flex', gap: 4, padding: 3, background: HISTORY_BRAND.cream, borderRadius: 999 }}>
          {[
            { id: 'recent', label: 'Mới nhất' },
            { id: 'oldest', label: 'Cũ nhất' },
            { id: 'rating', label: 'Đánh giá' },
          ].map((o) => (
            <button key={o.id} onClick={() => setSort(o.id)} style={{
              background: sort === o.id ? '#fff' : 'transparent',
              color: HISTORY_BRAND.ink, border: 'none',
              padding: '6px 12px', borderRadius: 999, cursor: 'pointer',
              fontFamily: HIST_SANS, fontWeight: 600, fontSize: 12,
              boxShadow: sort === o.id ? '0 1px 3px rgba(0,0,0,.08)' : 'none',
            }}>{o.label}</button>
          ))}
        </div>
      </div>

      {/* Timeline */}
      {filtered.length === 0 ? (
        <EmptyState filter={filter} accent={accent} onBack={onBack} />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
          {grouped.map(({ group, items }) => (
            <div key={group.key}>
              <div style={{
                display: 'flex', alignItems: 'baseline', gap: 12,
                marginBottom: 10, paddingBottom: 8,
                borderBottom: `1px solid ${HISTORY_BRAND.borderSoft}`,
              }}>
                <h3 style={{
                  fontFamily: HIST_DISPLAY, fontWeight: 700, fontSize: 22,
                  margin: 0, color: HISTORY_BRAND.ink, letterSpacing: '-.02em',
                }}>{group.label}</h3>
                <span style={{ fontFamily: HIST_MONO, fontSize: 11, color: HISTORY_BRAND.muted, letterSpacing: '.05em' }}>
                  {group.sub} · {items.length} món
                </span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {items.map((entry) => (
                  <HistoryRow
                    key={entry.uid}
                    entry={entry}
                    accent={accent}
                    onOpen={onOpenRecipe}
                    onRepeat={repeatCook}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Toast — confirmation for "Nấu lại" */}
      {toast && (
        <div style={{
          position: 'fixed', top: 84, left: '50%', transform: 'translateX(-50%)',
          background: '#16A34A', color: '#fff',
          padding: '16px 22px 16px 18px', borderRadius: 16,
          display: 'inline-flex', alignItems: 'center', gap: 14,
          boxShadow: '0 18px 40px rgba(22,163,74,.35), 0 4px 12px rgba(0,0,0,.15)',
          fontFamily: HIST_SANS, fontSize: 15, fontWeight: 600,
          zIndex: 1000, minWidth: 320, maxWidth: '90vw',
          border: '2px solid rgba(255,255,255,.3)',
          animation: 'toastIn .4s cubic-bezier(.34,1.56,.64,1)',
        }}>
          <span style={{
            width: 36, height: 36, borderRadius: '50%',
            background: 'rgba(255,255,255,.22)', color: '#fff',
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
            flexShrink: 0,
          }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
          </span>
          <div style={{ flex: 1, lineHeight: 1.3 }}>
            <div style={{ fontFamily: HIST_DISPLAY, fontWeight: 700, fontSize: 16 }}>
              {toast.recipe.name}
            </div>
            <div style={{ fontSize: 12, opacity: .9, marginTop: 2 }}>
              {toast.msg} · Đã thêm vào lịch sử lúc {timeOfDay(new Date())}
            </div>
          </div>
          <style>{`@keyframes toastIn { from { opacity: 0; transform: translate(-50%, -20px) scale(.9); } to { opacity: 1; transform: translate(-50%, 0) scale(1); } }`}</style>
        </div>
      )}
    </section>
  );
}

window.HistoryScreen = HistoryScreen;

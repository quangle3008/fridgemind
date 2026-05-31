// auth-modal.jsx — Login / Register modal for Fridge Mind AI
// Matches the brand neo-brutalist style (thick borders, hard shadow,
// Bricolage Grotesque display, Plus Jakarta Sans body, JetBrains Mono labels).
// Two modes inside a single modal: 'login' and 'register'.

(function () {
  const BRAND = window.BRAND || {
    page: '#FFFBF5', card: '#FFFFFF', ink: '#1C1917', muted: '#78716C',
    border: '#E7E0D8', borderSoft: '#F0EAE0',
    primary: '#EA580C', secondary: '#FEF3C7', cream: '#FFF7E8',
  };
  const DISPLAY = '"Bricolage Grotesque", system-ui, sans-serif';
  const SANS = '"Plus Jakarta Sans", system-ui, sans-serif';
  const MONO = '"JetBrains Mono", ui-monospace, monospace';

  // ── BrandMark (lightweight copy so this file is self-contained) ──
  function MiniMark({ accent = BRAND.primary, size = 44 }) {
    return (
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden>
        <rect x="3" y="3" width="42" height="42" rx="11" fill={BRAND.ink} />
        <line x1="24" y1="14" x2="24" y2="40" stroke={BRAND.page} strokeWidth="1.5" opacity=".25" />
        <path d="M14 26c-2.5-1-3.5-3.4-2-5.6 1.4-2.2 4.2-2.4 5.8-.6.6-3 4-4.8 7-3.6 3-1.2 6.4.6 7 3.6 1.6-1.8 4.4-1.6 5.8.6 1.5 2.2.5 4.6-2 5.6v6H14v-6z" fill={accent}/>
        <rect x="14" y="32" width="20" height="4" rx="1" fill={accent}/>
        <path d="M37 11l.9 2.1 2.1.9-2.1.9L37 17l-.9-2.1-2.1-.9 2.1-.9z" fill={accent}/>
      </svg>
    );
  }

  // ── Field ──
  function Field({ label, type = 'text', value, onChange, placeholder, icon, autoFocus, error }) {
    const [focus, setFocus] = React.useState(false);
    return (
      <label style={{ display: 'block', marginBottom: 14 }}>
        <span style={{
          display: 'block',
          fontFamily: MONO, fontSize: 10, fontWeight: 600,
          letterSpacing: '.15em', textTransform: 'uppercase',
          color: error ? '#B91C1C' : BRAND.muted,
          marginBottom: 6,
        }}>
          {label}
        </span>
        <div style={{
          display: 'flex', alignItems: 'center', gap: 10,
          background: '#fff',
          border: `2px solid ${error ? '#B91C1C' : focus ? BRAND.ink : BRAND.border}`,
          borderRadius: 14, padding: '12px 14px',
          transition: 'border-color .15s, box-shadow .15s',
          boxShadow: focus ? `3px 3px 0 ${BRAND.ink}` : 'none',
        }}>
          {icon && (
            <span style={{ color: BRAND.muted, display: 'inline-flex' }}>{icon}</span>
          )}
          <input
            type={type}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onFocus={() => setFocus(true)}
            onBlur={() => setFocus(false)}
            placeholder={placeholder}
            autoFocus={autoFocus}
            style={{
              flex: 1, border: 'none', outline: 'none', background: 'transparent',
              fontFamily: SANS, fontSize: 15, fontWeight: 500, color: BRAND.ink,
              minWidth: 0,
            }}
          />
        </div>
        {error && (
          <span style={{ display: 'block', marginTop: 6, fontFamily: SANS, fontSize: 12, color: '#B91C1C', fontWeight: 500 }}>
            {error}
          </span>
        )}
      </label>
    );
  }

  // ── Icons ──
  const IconUser = (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
  );
  const IconLock = (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
  );
  const IconMail = (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/></svg>
  );
  const IconClose = (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
  );

  // ── Auth Modal ──
  function AuthModal({ open, onClose, accent = BRAND.primary, initialMode = 'login', onAuth }) {
    const [mode, setMode] = React.useState(initialMode);
    const [username, setUsername] = React.useState('');
    const [email, setEmail] = React.useState('');
    const [password, setPassword] = React.useState('');
    const [confirm, setConfirm] = React.useState('');
    const [errors, setErrors] = React.useState({});
    const [showPw, setShowPw] = React.useState(false);

    React.useEffect(() => {
      if (open) {
        setMode(initialMode);
        setErrors({});
      }
    }, [open, initialMode]);

    React.useEffect(() => {
      if (!open) return;
      const onKey = (e) => { if (e.key === 'Escape') onClose(); };
      window.addEventListener('keydown', onKey);
      const prev = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        window.removeEventListener('keydown', onKey);
        document.body.style.overflow = prev;
      };
    }, [open, onClose]);

    if (!open) return null;

    const isLogin = mode === 'login';

    const submit = (e) => {
      e.preventDefault();
      const next = {};
      if (!username.trim()) next.username = 'Vui lòng nhập username';
      else if (username.trim().length < 3) next.username = 'Tối thiểu 3 ký tự';
      if (!password) next.password = 'Vui lòng nhập mật khẩu';
      else if (password.length < 6) next.password = 'Tối thiểu 6 ký tự';
      if (!isLogin) {
        if (!email.trim()) next.email = 'Vui lòng nhập email';
        else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) next.email = 'Email không hợp lệ';
        if (confirm !== password) next.confirm = 'Mật khẩu nhập lại không khớp';
      }
      setErrors(next);
      if (Object.keys(next).length === 0) {
        onAuth && onAuth({ mode, username: username.trim(), email: email.trim(), password });
        // reset light fields, close
        setPassword(''); setConfirm('');
        onClose();
      }
    };

    const switchTo = (m) => {
      setMode(m);
      setErrors({});
    };

    return (
      <div
        role="dialog" aria-modal="true"
        onClick={onClose}
        style={{
          position: 'fixed', inset: 0, zIndex: 1000,
          background: 'rgba(28,25,23,.55)',
          backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          padding: 20, animation: 'fmAuthFadeIn .2s ease-out',
        }}
      >
        <style>{`
          @keyframes fmAuthFadeIn { from { opacity: 0 } to { opacity: 1 } }
          @keyframes fmAuthPop { from { transform: translateY(12px) scale(.97); opacity: 0 } to { transform: none; opacity: 1 } }
        `}</style>

        <div
          onClick={(e) => e.stopPropagation()}
          style={{
            position: 'relative',
            width: 'min(440px, 100%)',
            background: BRAND.page,
            border: `2.5px solid ${BRAND.ink}`,
            borderRadius: 24,
            boxShadow: `10px 10px 0 ${BRAND.ink}`,
            padding: 0,
            overflow: 'hidden',
            animation: 'fmAuthPop .25s cubic-bezier(.2,.9,.3,1.1)',
            fontFamily: SANS,
          }}
        >
          {/* Top decorative band */}
          <div style={{
            background: isLogin ? BRAND.cream : BRAND.secondary,
            borderBottom: `2px solid ${BRAND.ink}`,
            padding: '22px 26px 18px',
            display: 'flex', alignItems: 'center', gap: 14,
            position: 'relative',
          }}>
            <div style={{
              width: 56, height: 56, borderRadius: 16,
              background: '#fff', border: `2px solid ${BRAND.ink}`,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              boxShadow: `3px 3px 0 ${BRAND.ink}`, flexShrink: 0,
            }}>
              <MiniMark accent={accent} size={36} />
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{
                fontFamily: MONO, fontSize: 10, fontWeight: 600,
                letterSpacing: '.18em', textTransform: 'uppercase',
                color: BRAND.muted, marginBottom: 2,
              }}>
                {isLogin ? 'Chào mừng quay lại' : 'Tạo tài khoản mới'}
              </div>
              <div style={{
                fontFamily: DISPLAY, fontWeight: 800, fontSize: 24,
                letterSpacing: '-.02em', lineHeight: 1.1, color: BRAND.ink,
              }}>
                {isLogin ? 'Đăng nhập' : 'Đăng ký'}
              </div>
            </div>

            <button
              onClick={onClose}
              aria-label="Đóng"
              style={{
                position: 'absolute', top: 12, right: 12,
                width: 34, height: 34, borderRadius: 999,
                background: '#fff', border: `1.5px solid ${BRAND.ink}`,
                display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                cursor: 'pointer', color: BRAND.ink,
              }}
            >
              {IconClose}
            </button>
          </div>

          {/* Body */}
          <form onSubmit={submit} style={{ padding: '22px 26px 24px' }}>
            <Field
              label="Username"
              value={username}
              onChange={setUsername}
              placeholder="vd. chef_lan"
              icon={IconUser}
              autoFocus
              error={errors.username}
            />

            {!isLogin && (
              <Field
                label="Email"
                type="email"
                value={email}
                onChange={setEmail}
                placeholder="ban@vidu.com"
                icon={IconMail}
                error={errors.email}
              />
            )}

            <Field
              label="Mật khẩu"
              type={showPw ? 'text' : 'password'}
              value={password}
              onChange={setPassword}
              placeholder={isLogin ? '••••••••' : 'Tối thiểu 6 ký tự'}
              icon={IconLock}
              error={errors.password}
            />

            {!isLogin && (
              <Field
                label="Nhập lại mật khẩu"
                type={showPw ? 'text' : 'password'}
                value={confirm}
                onChange={setConfirm}
                placeholder="••••••••"
                icon={IconLock}
                error={errors.confirm}
              />
            )}

            <div style={{
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              marginTop: -4, marginBottom: 18,
              fontFamily: SANS, fontSize: 12.5, color: BRAND.muted,
            }}>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 7, cursor: 'pointer', userSelect: 'none' }}>
                <input
                  type="checkbox"
                  checked={showPw}
                  onChange={(e) => setShowPw(e.target.checked)}
                  style={{ accentColor: accent, width: 14, height: 14, cursor: 'pointer' }}
                />
                Hiện mật khẩu
              </label>
              {isLogin && (
                <a href="#"
                  onClick={(e) => e.preventDefault()}
                  style={{ color: accent, fontWeight: 600, cursor: 'pointer' }}>
                  Quên mật khẩu?
                </a>
              )}
            </div>

            {/* Submit */}
            <button
              type="submit"
              style={{
                width: '100%',
                background: BRAND.ink, color: BRAND.page,
                border: `2px solid ${BRAND.ink}`,
                padding: '14px 22px', borderRadius: 999,
                fontFamily: DISPLAY, fontWeight: 700, fontSize: 16,
                cursor: 'pointer',
                boxShadow: `4px 4px 0 ${accent}`,
                display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 10,
                transition: 'transform .12s, box-shadow .12s',
              }}
              onMouseEnter={(e) => { e.currentTarget.style.transform = 'translate(-2px,-2px)'; e.currentTarget.style.boxShadow = `6px 6px 0 ${accent}`; }}
              onMouseLeave={(e) => { e.currentTarget.style.transform = ''; e.currentTarget.style.boxShadow = `4px 4px 0 ${accent}`; }}
            >
              {isLogin ? 'Đăng nhập' : 'Tạo tài khoản'}
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
            </button>

            {/* Divider */}
            <div style={{
              display: 'flex', alignItems: 'center', gap: 12,
              margin: '18px 0 14px',
              fontFamily: MONO, fontSize: 10, letterSpacing: '.2em',
              textTransform: 'uppercase', color: BRAND.muted,
            }}>
              <span style={{ flex: 1, height: 1, background: BRAND.border }} />
              hoặc
              <span style={{ flex: 1, height: 1, background: BRAND.border }} />
            </div>

            {/* Switch mode */}
            <div style={{ textAlign: 'center', fontFamily: SANS, fontSize: 14, color: BRAND.ink }}>
              {isLogin ? (
                <span>
                  Chưa có tài khoản?{' '}
                  <button type="button" onClick={() => switchTo('register')} style={{
                    background: 'transparent', border: 'none', padding: 0,
                    color: accent, fontWeight: 700, fontFamily: SANS, fontSize: 14,
                    cursor: 'pointer', textDecoration: 'underline', textUnderlineOffset: 3,
                  }}>
                    Đăng ký ngay
                  </button>
                </span>
              ) : (
                <span>
                  Đã có tài khoản?{' '}
                  <button type="button" onClick={() => switchTo('login')} style={{
                    background: 'transparent', border: 'none', padding: 0,
                    color: accent, fontWeight: 700, fontFamily: SANS, fontSize: 14,
                    cursor: 'pointer', textDecoration: 'underline', textUnderlineOffset: 3,
                  }}>
                    Đăng nhập
                  </button>
                </span>
              )}
            </div>

            {!isLogin && (
              <p style={{
                margin: '14px 0 0', textAlign: 'center',
                fontFamily: SANS, fontSize: 11.5, color: BRAND.muted, lineHeight: 1.5,
              }}>
                Bằng việc đăng ký, bạn đồng ý với <a href="#" onClick={(e) => e.preventDefault()} style={{ color: BRAND.ink, fontWeight: 600 }}>Điều khoản</a> và <a href="#" onClick={(e) => e.preventDefault()} style={{ color: BRAND.ink, fontWeight: 600 }}>Chính sách</a> của Fridge Mind AI.
              </p>
            )}
          </form>
        </div>
      </div>
    );
  }

  window.AuthModal = AuthModal;
})();

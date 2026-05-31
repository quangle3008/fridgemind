'use client';

import { useEffect, useState, useRef } from 'react';
import { BrandMark } from '@/components/fridgemind/BrandMark';
import { useAuth } from '@/contexts/AuthContext';

type Mode = 'login' | 'register';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  initialMode?: Mode;
}

const INK = '#1C1917';
const MUTED = '#78716C';
const BORDER = '#E7E0D8';
const PAGE = '#FFFBF5';
const ACCENT = '#EA580C';
const DANGER = '#B91C1C';
const CREAM = '#FFF7E8';
const SECONDARY = '#FEF3C7';

const DISPLAY = '"Bricolage Grotesque", system-ui, sans-serif';
const SANS = '"Plus Jakarta Sans", system-ui, sans-serif';
const MONO = '"JetBrains Mono", ui-monospace, monospace';

// ── Icons ─────────────────────────────────────────────────────────────────────

function IconUser() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  );
}

function IconLock() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="11" width="18" height="11" rx="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  );
}

function IconMail() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <path d="m22 7-10 6L2 7" />
    </svg>
  );
}

function IconClose() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

function IconArrow() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="5" y1="12" x2="19" y2="12" />
      <polyline points="12 5 19 12 12 19" />
    </svg>
  );
}

// ── Field ─────────────────────────────────────────────────────────────────────

interface FieldProps {
  label: string;
  type?: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  icon: React.ReactNode;
  autoFocus?: boolean;
  error?: string;
}

function Field({ label, type = 'text', value, onChange, placeholder, icon, autoFocus, error }: FieldProps) {
  const [focus, setFocus] = useState(false);

  return (
    <div style={{ marginBottom: 14 }}>
      <label style={{ display: 'block' }}>
        <span style={{
          display: 'block',
          fontFamily: MONO, fontSize: 10, fontWeight: 600,
          letterSpacing: '.15em', textTransform: 'uppercase',
          color: error ? DANGER : MUTED,
          marginBottom: 6,
        }}>
          {label}
        </span>
        <div style={{
          display: 'flex', alignItems: 'center', gap: 10,
          background: '#fff',
          border: `2px solid ${error ? DANGER : focus ? INK : BORDER}`,
          borderRadius: 14, padding: '12px 14px',
          transition: 'border-color .15s, box-shadow .15s',
          boxShadow: focus ? `3px 3px 0 ${INK}` : 'none',
        }}>
          <span style={{ color: MUTED, display: 'inline-flex', flexShrink: 0 }}>{icon}</span>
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
              fontFamily: SANS, fontSize: 15, fontWeight: 500, color: INK,
              minWidth: 0,
            }}
          />
        </div>
      </label>
      {error && (
        <span style={{ display: 'block', marginTop: 6, fontFamily: SANS, fontSize: 12, color: DANGER, fontWeight: 500 }}>
          {error}
        </span>
      )}
    </div>
  );
}

// ── AuthModal ─────────────────────────────────────────────────────────────────

export function AuthModal({ open, onClose, initialMode = 'login' }: AuthModalProps) {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<Mode>(initialMode);
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showPw, setShowPw] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const submitHoverRef = useRef<HTMLButtonElement>(null);

  // Reset on open
  useEffect(() => {
    if (!open) return;
    // eslint-disable-next-line react-compiler/react-compiler
    setMode(initialMode);
    // eslint-disable-next-line react-compiler/react-compiler
    setErrors({});
  }, [open, initialMode]);

  // Escape key + body lock
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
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

  const switchTo = (m: Mode) => { setMode(m); setErrors({}); };

  const handleSubmit = async (e: { preventDefault(): void }) => {
    e.preventDefault();
    const next: Record<string, string> = {};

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
    if (Object.keys(next).length > 0) return;

    setSubmitting(true);
    const result = isLogin
      ? await login(username.trim(), password)
      : await register(username.trim(), email.trim(), password);
    setSubmitting(false);

    if (result.error) {
      const field = result.field ?? 'username';
      setErrors({ [field]: result.error });
      return;
    }

    setPassword('');
    setConfirm('');
    onClose();
  };

  return (
    <>
      <style>{`
        @keyframes fmAuthFadeIn { from { opacity: 0 } to { opacity: 1 } }
        @keyframes fmAuthPop { from { transform: translateY(12px) scale(.97); opacity: 0 } to { transform: none; opacity: 1 } }
      `}</style>

      <div
        role="dialog"
        aria-modal="true"
        onClick={onClose}
        style={{
          position: 'fixed', inset: 0, zIndex: 1000,
          background: 'rgba(28,25,23,.55)',
          backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          padding: 20,
          animation: 'fmAuthFadeIn .2s ease-out',
        }}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          style={{
            position: 'relative',
            width: 'min(440px, 100%)',
            background: PAGE,
            border: `2.5px solid ${INK}`,
            borderRadius: 24,
            boxShadow: `10px 10px 0 ${INK}`,
            overflow: 'hidden',
            animation: 'fmAuthPop .25s cubic-bezier(.2,.9,.3,1.1)',
            fontFamily: SANS,
          }}
        >
          {/* Top band */}
          <div style={{
            background: isLogin ? CREAM : SECONDARY,
            borderBottom: `2px solid ${INK}`,
            padding: '22px 26px 18px',
            display: 'flex', alignItems: 'center', gap: 14,
            position: 'relative',
          }}>
            <div style={{
              width: 56, height: 56, borderRadius: 16,
              background: '#fff', border: `2px solid ${INK}`,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              boxShadow: `3px 3px 0 ${INK}`, flexShrink: 0,
            }}>
              <BrandMark size={36} />
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{
                fontFamily: MONO, fontSize: 10, fontWeight: 600,
                letterSpacing: '.18em', textTransform: 'uppercase',
                color: MUTED, marginBottom: 2,
              }}>
                {isLogin ? 'Chào mừng quay lại' : 'Tạo tài khoản mới'}
              </div>
              <div style={{
                fontFamily: DISPLAY, fontWeight: 800, fontSize: 24,
                letterSpacing: '-.02em', lineHeight: 1.1, color: INK,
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
                background: '#fff', border: `1.5px solid ${INK}`,
                display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                cursor: 'pointer', color: INK, padding: 0,
              }}
            >
              <IconClose />
            </button>
          </div>

          {/* Form body */}
          <form onSubmit={handleSubmit} style={{ padding: '22px 26px 24px' }}>
            <Field
              label="Username"
              value={username}
              onChange={setUsername}
              placeholder="vd. chef_lan"
              icon={<IconUser />}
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
                icon={<IconMail />}
                error={errors.email}
              />
            )}

            <Field
              label="Mật khẩu"
              type={showPw ? 'text' : 'password'}
              value={password}
              onChange={setPassword}
              placeholder={isLogin ? '••••••••' : 'Tối thiểu 6 ký tự'}
              icon={<IconLock />}
              error={errors.password}
            />

            {!isLogin && (
              <Field
                label="Nhập lại mật khẩu"
                type={showPw ? 'text' : 'password'}
                value={confirm}
                onChange={setConfirm}
                placeholder="••••••••"
                icon={<IconLock />}
                error={errors.confirm}
              />
            )}

            {/* Show password + Forgot */}
            <div style={{
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              marginTop: -4, marginBottom: 18,
              fontFamily: SANS, fontSize: 12.5, color: MUTED,
            }}>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 7, cursor: 'pointer', userSelect: 'none' }}>
                <input
                  type="checkbox"
                  checked={showPw}
                  onChange={(e) => setShowPw(e.target.checked)}
                  style={{ accentColor: ACCENT, width: 14, height: 14, cursor: 'pointer' }}
                />
                Hiện mật khẩu
              </label>
              {isLogin && (
                <button
                  type="button"
                  style={{
                    background: 'none', border: 'none', padding: 0,
                    color: ACCENT, fontWeight: 600, fontFamily: SANS, fontSize: 12.5,
                    cursor: 'pointer',
                  }}
                >
                  Quên mật khẩu?
                </button>
              )}
            </div>

            {/* Submit */}
            <button
              ref={submitHoverRef}
              type="submit"
              disabled={submitting}
              style={{
                width: '100%',
                background: INK, color: PAGE,
                border: `2px solid ${INK}`,
                padding: '14px 22px', borderRadius: 999,
                fontFamily: DISPLAY, fontWeight: 700, fontSize: 16,
                cursor: submitting ? 'wait' : 'pointer',
                boxShadow: `4px 4px 0 ${ACCENT}`,
                display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 10,
                transition: 'transform .12s, box-shadow .12s',
                opacity: submitting ? 0.7 : 1,
              }}
              onMouseEnter={(e) => {
                if (!submitting) {
                  e.currentTarget.style.transform = 'translate(-2px,-2px)';
                  e.currentTarget.style.boxShadow = `6px 6px 0 ${ACCENT}`;
                }
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = '';
                e.currentTarget.style.boxShadow = `4px 4px 0 ${ACCENT}`;
              }}
            >
              {submitting ? 'Đang xử lý...' : (isLogin ? 'Đăng nhập' : 'Tạo tài khoản')}
              {!submitting && <IconArrow />}
            </button>

            {/* Divider */}
            <div style={{
              display: 'flex', alignItems: 'center', gap: 12,
              margin: '18px 0 14px',
              fontFamily: MONO, fontSize: 10, letterSpacing: '.2em',
              textTransform: 'uppercase', color: MUTED,
            }}>
              <span style={{ flex: 1, height: 1, background: BORDER }} />
              hoặc
              <span style={{ flex: 1, height: 1, background: BORDER }} />
            </div>

            {/* Switch mode */}
            <div style={{ textAlign: 'center', fontFamily: SANS, fontSize: 14, color: INK }}>
              {isLogin ? (
                <span>
                  Chưa có tài khoản?{' '}
                  <button
                    type="button"
                    onClick={() => switchTo('register')}
                    style={{
                      background: 'transparent', border: 'none', padding: 0,
                      color: ACCENT, fontWeight: 700, fontFamily: SANS, fontSize: 14,
                      cursor: 'pointer', textDecoration: 'underline', textUnderlineOffset: 3,
                    }}
                  >
                    Đăng ký ngay
                  </button>
                </span>
              ) : (
                <span>
                  Đã có tài khoản?{' '}
                  <button
                    type="button"
                    onClick={() => switchTo('login')}
                    style={{
                      background: 'transparent', border: 'none', padding: 0,
                      color: ACCENT, fontWeight: 700, fontFamily: SANS, fontSize: 14,
                      cursor: 'pointer', textDecoration: 'underline', textUnderlineOffset: 3,
                    }}
                  >
                    Đăng nhập
                  </button>
                </span>
              )}
            </div>

            {!isLogin && (
              <p style={{
                margin: '14px 0 0', textAlign: 'center',
                fontFamily: SANS, fontSize: 11.5, color: MUTED, lineHeight: 1.5,
              }}>
                Bằng việc đăng ký, bạn đồng ý với{' '}
                <span style={{ color: INK, fontWeight: 600 }}>Điều khoản</span> và{' '}
                <span style={{ color: INK, fontWeight: 600 }}>Chính sách</span> của Fridge Mind AI.
              </p>
            )}
          </form>
        </div>
      </div>
    </>
  );
}

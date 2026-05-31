'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { BrandMark } from '@/components/fridgemind/BrandMark';
import { useAuth } from '@/contexts/AuthContext';
import { AuthModal } from '@/components/auth/AuthModal';

export type AppView = 'home' | 'history';

interface AppHeaderProps {
  view?: AppView;
  onNavigate?: (v: AppView) => void;
}

const INK = '#1C1917';
const MUTED = '#78716C';
const ACCENT = '#EA580C';
const SANS = '"Plus Jakarta Sans", system-ui, sans-serif';
const DISPLAY = '"Bricolage Grotesque", system-ui, sans-serif';

export function AppHeader({ view = 'home', onNavigate }: AppHeaderProps) {
  const [scrolled, setScrolled] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const { user, logout } = useAuth();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 80);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const navLink = (label: string, targetView: AppView, extra?: React.ReactNode) => {
    const active = view === targetView;
    return (
      <button
        onClick={() => onNavigate?.(targetView)}
        style={{
          background: 'none', border: 'none', padding: 0, cursor: 'pointer',
          color: active ? 'var(--brand)' : 'var(--foreground)',
          fontFamily: 'var(--font-sans-pro)',
          fontWeight: active ? 700 : 500,
          fontSize: 14,
          display: 'inline-flex', alignItems: 'center', gap: 6,
          whiteSpace: 'nowrap',
        }}
      >
        {extra}
        {label}
      </button>
    );
  };

  return (
    <>
      <header
        className="sticky top-0 z-50"
        style={{
          background: scrolled ? 'rgba(255,251,245,.88)' : 'transparent',
          backdropFilter: scrolled ? 'blur(14px) saturate(160%)' : 'none',
          WebkitBackdropFilter: scrolled ? 'blur(14px) saturate(160%)' : 'none',
          borderBottom: scrolled
            ? '1px solid var(--border-soft)'
            : '1px solid transparent',
          transition: 'background .25s, border-color .25s',
        }}
      >
        <div
          style={{
            maxWidth: 1200,
            margin: '0 auto',
            padding: '14px 32px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          {/* Left: brand */}
          <button
            onClick={() => onNavigate?.('home')}
            style={{
              background: 'none', border: 'none', padding: 0, cursor: 'pointer',
              display: 'flex', alignItems: 'center', gap: 12, textDecoration: 'none',
            }}
          >
            <BrandMark size={36} />
            <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1 }}>
              <span
                style={{
                  fontFamily: 'var(--font-display)',
                  fontWeight: 800,
                  fontSize: 18,
                  letterSpacing: '-0.02em',
                  color: 'var(--foreground)',
                  whiteSpace: 'nowrap',
                }}
              >
                Fridge Mind{' '}
                <span style={{ color: 'var(--brand)' }}>AI</span>
              </span>
              <span
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: 9,
                  color: 'var(--muted-foreground)',
                  letterSpacing: '0.15em',
                  textTransform: 'uppercase',
                  marginTop: 3,
                  whiteSpace: 'nowrap',
                }}
              >
                cook · what · you · have
              </span>
            </div>
          </button>

          {/* Right: nav */}
          <nav
            style={{
              display: 'flex',
              gap: 24,
              alignItems: 'center',
              fontFamily: 'var(--font-sans-pro)',
              fontWeight: 500,
              fontSize: 14,
              color: 'var(--foreground)',
            }}
          >
            {navLink(
              'Lịch sử',
              'history',
              <svg
                width="14" height="14" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" strokeWidth="2"
                strokeLinecap="round" strokeLinejoin="round"
              >
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>,
            )}

            {navLink('Yêu thích', 'home')}

            <Link
              href="/analytics"
              style={{ color: 'var(--foreground)', whiteSpace: 'nowrap', fontSize: 14, fontFamily: 'var(--font-sans-pro)', fontWeight: 500 }}
            >
              Analytics
            </Link>

            {user ? (
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                {/* Avatar */}
                <div style={{
                  width: 32, height: 32, borderRadius: 999,
                  background: ACCENT, color: '#fff',
                  fontFamily: DISPLAY, fontWeight: 800, fontSize: 14,
                  border: `2px solid ${INK}`,
                  display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                  flexShrink: 0,
                }}>
                  {user.username[0].toUpperCase()}
                </div>
                {/* Username */}
                <span style={{
                  fontFamily: SANS, fontWeight: 600, fontSize: 13, color: INK,
                  maxWidth: 120, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                }}>
                  {user.username}
                </span>
                {/* Logout */}
                <button
                  onClick={logout}
                  title="Đăng xuất"
                  style={{
                    border: `1.5px solid #E7E0D8`,
                    borderRadius: 999,
                    padding: '6px 12px',
                    background: 'transparent',
                    fontFamily: SANS, fontSize: 12, fontWeight: 600, color: MUTED,
                    cursor: 'pointer', whiteSpace: 'nowrap',
                  }}
                >
                  Thoát
                </button>
              </div>
            ) : (
              <button
                onClick={() => setAuthOpen(true)}
                style={{
                  background: 'var(--foreground)',
                  color: 'var(--page)',
                  border: 'none',
                  padding: '8px 16px',
                  borderRadius: 999,
                  fontFamily: 'var(--font-sans-pro)',
                  fontWeight: 600,
                  fontSize: 13,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                Đăng nhập
              </button>
            )}
          </nav>
        </div>
      </header>

      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        initialMode="login"
      />
    </>
  );
}

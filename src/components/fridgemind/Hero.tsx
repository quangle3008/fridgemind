import { CopyStrings } from '@/lib/copy';

interface HeroProps {
  copy: CopyStrings;
}

export function Hero({ copy }: HeroProps) {
  return (
    <section
      style={{
        position: 'relative',
        padding: '32px 32px 0',
        overflow: 'hidden',
      }}
    >
      {/* Decorative scatter — aria-hidden */}
      <div
        aria-hidden
        style={{
          position: 'absolute',
          top: 50,
          right: '6%',
          width: 240,
          height: 240,
          borderRadius: '50%',
          background: 'var(--secondary)',
          opacity: 0.55,
          filter: 'blur(2px)',
        }}
      />
      <div
        aria-hidden
        style={{
          position: 'absolute',
          top: 220,
          left: '4%',
          width: 70,
          height: 70,
          borderRadius: 20,
          background: 'var(--brand)',
          opacity: 0.12,
          transform: 'rotate(-14deg)',
        }}
      />
      <div
        aria-hidden
        style={{
          position: 'absolute',
          top: 60,
          left: '38%',
          fontFamily: 'var(--font-display)',
          fontSize: 22,
          color: 'var(--brand)',
          opacity: 0.25,
          transform: 'rotate(-8deg)',
        }}
      >
        ★
      </div>

      <div
        style={{
          maxWidth: 1200,
          margin: '0 auto',
          position: 'relative',
          textAlign: 'center',
          paddingTop: 24,
          paddingBottom: 32,
        }}
      >
        {/* Eyebrow pill */}
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            background: '#fff',
            border: '1.5px solid var(--border)',
            padding: '6px 14px',
            borderRadius: 999,
            fontFamily: 'var(--font-mono)',
            fontSize: 11,
            letterSpacing: '0.12em',
            textTransform: 'uppercase',
            color: 'var(--foreground)',
            marginBottom: 22,
            whiteSpace: 'nowrap',
            boxShadow: '0 1px 0 rgba(0,0,0,.02), 0 2px 6px rgba(124,45,18,.06)',
          }}
        >
          <span
            style={{
              width: 6,
              height: 6,
              borderRadius: 3,
              background: '#16A34A',
              flexShrink: 0,
            }}
          />
          {copy.tagline}
        </div>

        {/* Giant headline */}
        <h1
          style={{
            fontFamily: 'var(--font-display)',
            fontWeight: 800,
            fontSize: 'clamp(72px, 11vw, 168px)',
            lineHeight: 0.88,
            letterSpacing: '-0.045em',
            margin: 0,
            color: 'var(--foreground)',
            fontVariationSettings: '"wdth" 108',
          }}
        >
          Fridge Mind{' '}
          <span
            style={{
              position: 'relative',
              display: 'inline-block',
              background: 'var(--brand)',
              color: '#fff',
              padding: '0 26px 8px',
              borderRadius: 24,
              transform: 'rotate(-2.5deg)',
              boxShadow: '8px 8px 0 var(--foreground)',
              marginLeft: 4,
            }}
          >
            AI
            <span
              aria-hidden
              style={{
                position: 'absolute',
                top: -22,
                right: -18,
                fontFamily: 'var(--font-display)',
                fontSize: 36,
                color: 'var(--foreground)',
                transform: 'rotate(18deg)',
                fontWeight: 900,
              }}
            >
              ✦
            </span>
          </span>
        </h1>

        {/* Subtitle */}
        <p
          style={{
            maxWidth: 640,
            margin: '26px auto 0',
            fontFamily: 'var(--font-sans-pro)',
            fontSize: 18,
            lineHeight: 1.55,
            color: 'var(--muted-foreground)',
            fontWeight: 500,
          }}
        >
          {copy.heroSub}
        </p>
      </div>
    </section>
  );
}

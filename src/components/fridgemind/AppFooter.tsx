import { BrandMark } from '@/components/fridgemind/BrandMark';

export function AppFooter() {
  return (
    <footer
      style={{
        borderTop: '1px solid var(--border-soft)',
      }}
    >
      <div
        style={{
          maxWidth: 1200,
          margin: '0 auto',
          padding: '24px 32px 32px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 16,
        }}
      >
        {/* Brand */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <BrandMark size={28} />
          <div>
            <div
              style={{
                fontFamily: 'var(--font-display)',
                fontWeight: 700,
                fontSize: 15,
                color: 'var(--foreground)',
              }}
            >
              Fridge Mind AI
            </div>
            <div
              style={{
                fontFamily: 'var(--font-sans-pro)',
                fontSize: 11,
                color: 'var(--muted-foreground)',
              }}
            >
              © 2026 · Cook-What-You-Have
            </div>
          </div>
        </div>

        {/* Credits */}
        <div
          style={{
            display: 'flex',
            gap: 24,
            fontSize: 12,
            color: 'var(--muted-foreground)',
            fontFamily: 'var(--font-sans-pro)',
            flexWrap: 'wrap',
          }}
        >
          <span>700K rating thật · Food.com (Kaggle)</span>
          <span>231K công thức · MongoDB Vector Search</span>
          <span>&lt; 200ms · top-k retrieval</span>
        </div>
      </div>
    </footer>
  );
}

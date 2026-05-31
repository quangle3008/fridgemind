'use client';

import { useEffect, useRef, useState } from 'react';
import { RecommendResult, FacetCount } from '@/types/index';
import { CopyStrings } from '@/lib/copy';
import { FeedMode } from '@/components/fridgemind/ModeToggle';
import { RecipeCard } from '@/components/fridgemind/RecipeCard';
import { FacetsBar } from '@/components/fridgemind/FacetsBar';
import { FEED_INITIAL_COUNT, FEED_LOAD_MORE_COUNT } from '@/lib/constants';

interface FeedProps {
  mode: FeedMode;
  feed: RecommendResult[];
  ingredients: string[];
  query?: string;
  isPending: boolean;
  error: string | null;
  copy: CopyStrings;
  trendingTitle?: string;
  facets?: FacetCount[];
  activeFacets?: string[];
  onFacetToggle?: (id: string) => void;
  onFacetClear?: () => void;
  onCardClick?: (result: RecommendResult) => void;
  onRetry?: () => void;
}

export function Feed({
  mode,
  feed,
  ingredients,
  query = '',
  isPending,
  error,
  copy,
  trendingTitle,
  facets = [],
  activeFacets = [],
  onFacetToggle,
  onFacetClear,
  onCardClick,
  onRetry,
}: FeedProps) {
  const [shown, setShown] = useState(FEED_INITIAL_COUNT);
  const trimmedQuery = query.trim();
  const fingerprint = `${mode}|${ingredients.join(',')}|${trimmedQuery}`;
  const lastFp = useRef(fingerprint);

  useEffect(() => {
    if (lastFp.current !== fingerprint) {
      lastFp.current = fingerprint;
      setShown(FEED_INITIAL_COUNT);
    }
  }, [fingerprint]);

  const visible = feed.slice(0, shown);
  const remaining = feed.length - shown;
  const isTrending = mode === 'trending';

  const matchParts: string[] = [];
  if (ingredients.length > 0) matchParts.push(`${ingredients.length} nguyên liệu`);
  if (trimmedQuery) matchParts.push(`từ khóa "${trimmedQuery}"`);
  const matchDesc = matchParts.length ? matchParts.join(' + ') : 'tất cả món';

  const eyebrowText = isTrending
    ? '🔥 Live · cập nhật mỗi 5 phút'
    : `🍽 Khớp với ${matchDesc}`;

  const h2Text = isTrending
    ? (trendingTitle ?? copy.feedTrendingTitle)
    : copy.feedResultsTitle;
  const subText = isTrending ? null : copy.feedResultsSub;

  return (
    <section
      style={{
        maxWidth: 1200,
        margin: '0 auto',
        padding: '44px 32px 64px',
      }}
    >
      {/* Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 16,
          marginBottom: 26,
        }}
      >
        <div>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              background: isTrending ? 'var(--brand)' : 'var(--foreground)',
              color: '#fff',
              padding: '5px 12px',
              borderRadius: 999,
              fontFamily: 'var(--font-mono)',
              fontSize: 11,
              fontWeight: 600,
              letterSpacing: '0.1em',
              textTransform: 'uppercase',
              marginBottom: 12,
              whiteSpace: 'nowrap',
            }}
          >
            {eyebrowText}
          </div>
          <h2
            style={{
              fontFamily: 'var(--font-display)',
              fontWeight: 800,
              fontSize: 48,
              lineHeight: 1,
              letterSpacing: '-0.03em',
              margin: 0,
              color: 'var(--foreground)',
            }}
          >
            {isPending ? 'Đang tìm…' : h2Text}
          </h2>
          {subText && (
            <p
              style={{
                fontFamily: 'var(--font-sans-pro)',
                fontSize: 15,
                color: 'var(--muted-foreground)',
                margin: '8px 0 0',
                fontWeight: 500,
              }}
            >
              {subText}
            </p>
          )}
        </div>

        {/* Count */}
        {!isPending && feed.length > 0 && (
          <div
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: 11,
              color: 'var(--muted-foreground)',
              textAlign: 'right',
              letterSpacing: '0.05em',
            }}
          >
            hiển thị{' '}
            <b
              style={{
                color: 'var(--foreground)',
                fontFamily: 'var(--font-display)',
                fontSize: 16,
              }}
            >
              {visible.length}
            </b>
            <br />
            trên {feed.length} món
          </div>
        )}
      </div>

      {/* Error state */}
      {error && (
        <div
          style={{
            background: '#FEF2F2',
            border: '1px solid #FECACA',
            borderRadius: 12,
            padding: '16px 20px',
            color: '#DC2626',
            fontSize: 14,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            marginBottom: 20,
          }}
        >
          <span>{error}</span>
          {onRetry && (
            <button
              onClick={onRetry}
              style={{
                background: 'var(--foreground)',
                color: 'var(--page)',
                border: 'none',
                padding: '6px 14px',
                borderRadius: 999,
                fontWeight: 600,
                fontSize: 13,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
              }}
            >
              Thử lại
            </button>
          )}
        </div>
      )}

      {/* Skeleton loading grid */}
      {isPending && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
            gap: 20,
          }}
        >
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              style={{
                height: 360,
                borderRadius: 20,
                background: '#FFF7E8',
                animation: 'pulse 2s cubic-bezier(.4,0,.6,1) infinite',
              }}
            />
          ))}
        </div>
      )}

      {/* Facets bar — chỉ hiện ở results mode khi có facet data */}
      {!isPending && !isTrending && onFacetToggle && (
        <FacetsBar
          cuisine={facets}
          activeCuisine={activeFacets}
          onToggle={onFacetToggle}
          onClear={onFacetClear ?? (() => {})}
        />
      )}

      {/* Recipe grid */}
      {!isPending && feed.length > 0 && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
            gap: 20,
          }}
        >
          {visible.map((result, i) => (
            <RecipeCard
              key={result.recipe._id.toString()}
              result={result}
              rank={i + 1}
              copy={copy}
              onClick={onCardClick}
            />
          ))}
        </div>
      )}

      {/* Empty state */}
      {!isPending && feed.length === 0 && !error && (
        <div
          style={{
            textAlign: 'center',
            padding: '48px 24px',
            border: '1.5px dashed var(--border)',
            borderRadius: 24,
            background: '#fff',
            color: 'var(--muted-foreground)',
            fontFamily: 'var(--font-sans-pro)',
          }}
        >
          <div
            style={{
              fontFamily: 'var(--font-display)',
              fontWeight: 800,
              fontSize: 22,
              color: 'var(--foreground)',
              marginBottom: 8,
            }}
          >
            {trimmedQuery
              ? `Không có món nào khớp "${trimmedQuery}"`
              : 'Chưa có kết quả'}
          </div>
          <div style={{ fontSize: 14 }}>
            {trimmedQuery
              ? 'Thử từ khóa khác (vd "món việt", "canh", "xào") hoặc bỏ bớt nguyên liệu.'
              : 'Thêm nguyên liệu hoặc gõ từ khóa để tìm món nhé!'}
          </div>
        </div>
      )}

      {/* Xem thêm / back to top */}
      {!isPending && feed.length > 0 && (
        <div style={{ textAlign: 'center', marginTop: 36 }}>
          {remaining > 0 ? (
            <button
              onClick={() => setShown((s) => Math.min(s + FEED_LOAD_MORE_COUNT, feed.length))}
              style={{
                background: '#fff',
                color: 'var(--foreground)',
                border: '2px solid var(--foreground)',
                padding: '14px 32px',
                borderRadius: 999,
                fontFamily: 'var(--font-display)',
                fontWeight: 700,
                fontSize: 16,
                cursor: 'pointer',
                boxShadow: '4px 4px 0 var(--foreground)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 10,
                transition: 'all .15s',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'translate(-2px, -2px)';
                e.currentTarget.style.boxShadow = '6px 6px 0 var(--foreground)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = '';
                e.currentTarget.style.boxShadow = '4px 4px 0 var(--foreground)';
              }}
            >
              {copy.seeMore}
              <span
                style={{
                  background: 'var(--brand)',
                  color: '#fff',
                  padding: '2px 8px',
                  borderRadius: 999,
                  fontFamily: 'var(--font-mono)',
                  fontSize: 12,
                  fontWeight: 700,
                }}
              >
                +{Math.min(FEED_LOAD_MORE_COUNT, remaining)}
              </span>
            </button>
          ) : (
            <div
              style={{
                fontFamily: 'var(--font-sans-pro)',
                color: 'var(--muted-foreground)',
                fontSize: 14,
              }}
            >
              Đã hiện hết {feed.length} món ·{' '}
              <button
                onClick={() => {
                  setShown(FEED_INITIAL_COUNT);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                style={{
                  color: 'var(--brand)',
                  background: 'transparent',
                  border: 'none',
                  cursor: 'pointer',
                  fontWeight: 700,
                  fontSize: 14,
                  fontFamily: 'inherit',
                }}
              >
                {copy.backToTop} ↑
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

interface BrandMarkProps {
  size?: number;
  accent?: string;
}

export function BrandMark({ size = 40, accent = 'var(--brand)' }: BrandMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      aria-label="Fridge Mind AI"
    >
      <rect x="3" y="3" width="42" height="42" rx="11" fill="var(--foreground)" />
      {/* fridge door split */}
      <line x1="24" y1="14" x2="24" y2="40" stroke="var(--page)" strokeWidth="1.5" opacity=".25" />
      {/* chef hat */}
      <path
        d="M14 26c-2.5-1-3.5-3.4-2-5.6 1.4-2.2 4.2-2.4 5.8-.6.6-3 4-4.8 7-3.6 3-1.2 6.4.6 7 3.6 1.6-1.8 4.4-1.6 5.8.6 1.5 2.2.5 4.6-2 5.6v6H14v-6z"
        fill={accent}
      />
      <rect x="14" y="32" width="20" height="4" rx="1" fill={accent} />
      {/* sparkle (AI) */}
      <path
        d="M37 11l.9 2.1 2.1.9-2.1.9L37 17l-.9-2.1-2.1-.9 2.1-.9z"
        fill={accent}
      />
    </svg>
  );
}

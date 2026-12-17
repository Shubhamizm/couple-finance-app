import React from 'react';

interface HoneylyLogoProps {
  size?: number;
  className?: string;
  showSquircle?: boolean;
}

/**
 * Monochrome fine-line Honeyly bee logo inside Fold's signature 34% squircle.
 * Uses CSS theme tokens so it adapts cleanly across light and dark modes.
 */
export const HoneylyLogo: React.FC<HoneylyLogoProps> = ({
  size = 24,
  className = '',
  showSquircle = true,
}) => {
  const isCompact = size <= 24;
  const mainStroke = isCompact ? 3.2 : 2.3;
  const detailStroke = isCompact ? 2.8 : 2.1;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Honeyly Logo"
      style={{ flexShrink: 0, display: 'block' }}
    >
      {showSquircle && (
        <>
          <rect
            x="2"
            y="2"
            width="60"
            height="60"
            rx="20.4"
            fill="color-mix(in srgb, var(--bg-well, #f0f1f5) 78%, var(--bg-card, #ffffff))"
          />
          <rect
            x="2.75"
            y="2.75"
            width="58.5"
            height="58.5"
            rx="19.8"
            stroke="var(--border-color, #dddfe9)"
            strokeWidth={isCompact ? 2 : 1.5}
            fill="none"
          />
        </>
      )}

      {/* Heart wing tucked cleanly behind bee body */}
      <path
        d="M29.8 29.2C30.8 22.5 38.2 19.2 42.2 23.2C45.8 26.8 42.2 34 34.5 34.5"
        stroke="var(--text-primary, #20294c)"
        strokeWidth={mainStroke}
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Antennae */}
      <path
        d="M22.2 28L19 24.2M25 26.2L24.2 21.5"
        stroke="var(--text-primary, #20294c)"
        strokeWidth={detailStroke}
        strokeLinecap="round"
      />

      {/* Tilted geometric bee body (filled with squircle surface to mask wing overlap) */}
      <ellipse
        cx="29"
        cy="36"
        rx="7.2"
        ry="9.8"
        transform="rotate(-38 29 36)"
        fill={showSquircle ? 'color-mix(in srgb, var(--bg-well, #f0f1f5) 78%, var(--bg-card, #ffffff))' : 'var(--bg-card, #ffffff)'}
        stroke="var(--text-primary, #20294c)"
        strokeWidth={mainStroke}
      />

      {/* Fine-line body stripes */}
      {size >= 20 && (
        <>
          <path
            d="M24.2 38.5L32.8 31.8"
            stroke="var(--text-primary, #20294c)"
            strokeWidth={detailStroke}
            strokeLinecap="round"
          />
          <path
            d="M27.6 42.3L34.7 36.8"
            stroke="var(--text-primary, #20294c)"
            strokeWidth={detailStroke}
            strokeLinecap="round"
          />
        </>
      )}
    </svg>
  );
};

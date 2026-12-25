import React from 'react';

interface CardNetworkLogoProps {
  network: string;
  height?: number;
}

/**
 * Renders the card payment network (VISA, Mastercard, RuPay, Amex, Diners)
 * in a clean, muted monochrome logo style matching physical cards and Fold UI.
 */
export const CardNetworkLogo: React.FC<CardNetworkLogoProps> = ({ network, height = 16 }) => {
  const normalized = network.trim().toLowerCase();
  const mutedStyle: React.CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    height: `${height}px`,
    color: 'var(--text-muted)',
    opacity: 0.72,
  };

  if (normalized === 'visa') {
    return (
      <span aria-label="VISA" style={mutedStyle}>
        <svg
          viewBox="0 0 64 20"
          style={{ height: `${height}px`, width: 'auto', display: 'block' }}
          fill="none"
        >
          <path
            d="M1.2 3.5H7.2L10.3 14.2L13.6 3.5H17.8L12.1 17.5H7.8L4.2 6.2C3.7 4.7 2.8 4.0 1.2 3.5Z"
            fill="currentColor"
          />
          <path d="M19.8 3.5H23.6L21.3 17.5H17.5L19.8 3.5Z" fill="currentColor" />
          <path
            d="M34.2 4.1C33.1 3.6 31.6 3.2 29.8 3.2C26.1 3.2 23.6 5.1 23.4 7.8C23.2 9.8 25.1 10.9 26.6 11.6C28.1 12.3 28.6 12.8 28.5 13.5C28.4 14.5 27.3 14.9 26.1 14.9C24.5 14.9 23.4 14.5 22.4 14L21.7 17.1C22.8 17.6 24.5 18 26.2 18C30.2 18 32.8 16.1 32.9 13.2C33.1 10.9 31.2 9.8 29.6 9.1C28.2 8.4 27.7 7.9 27.8 7.2C27.9 6.4 28.8 5.9 30.2 5.9C31.5 5.9 32.6 6.2 33.4 6.6L34.2 4.1Z"
            fill="currentColor"
          />
          <path
            d="M44.6 3.5H41.3C40.3 3.5 39.5 3.9 39.1 4.9L33.2 17.5H37.2L38.1 15.1H42.9L43.3 17.5H46.9L44.6 3.5ZM39.2 12.3L41.2 7L42.3 12.3H39.2Z"
            fill="currentColor"
          />
        </svg>
      </span>
    );
  }

  if (normalized === 'mastercard') {
    return (
      <span
        aria-label="Mastercard"
        style={{
          ...mutedStyle,
          gap: '0.28rem',
        }}
      >
        <svg
          viewBox="0 0 32 20"
          style={{ height: `${height}px`, width: 'auto', display: 'block' }}
        >
          <circle cx="11" cy="10" r="8" fill="currentColor" fillOpacity="0.85" />
          <circle cx="21" cy="10" r="8" fill="currentColor" fillOpacity="0.45" />
        </svg>
        <span
          style={{
            fontSize: `${Math.max(11, Math.round(height * 0.78))}px`,
            fontWeight: 700,
            color: 'currentColor',
            letterSpacing: '-0.03em',
            lineHeight: 1,
            fontFamily: 'system-ui, -apple-system, sans-serif',
          }}
        >
          mastercard
        </span>
      </span>
    );
  }

  if (normalized === 'rupay') {
    return (
      <span
        aria-label="RuPay"
        style={{
          ...mutedStyle,
          gap: '0.14rem',
        }}
      >
        <span
          style={{
            fontSize: `${Math.max(12, Math.round(height * 0.9))}px`,
            fontWeight: 800,
            fontStyle: 'italic',
            color: 'currentColor',
            letterSpacing: '-0.03em',
            lineHeight: 1,
          }}
        >
          RuPay
        </span>
        <svg
          viewBox="0 0 18 14"
          style={{ height: `${Math.round(height * 0.8)}px`, width: 'auto', display: 'block' }}
        >
          <polygon points="1,1 9.5,7 1,13" fill="currentColor" fillOpacity="0.9" />
          <polygon points="7.5,1 16,7 7.5,13" fill="currentColor" fillOpacity="0.5" />
        </svg>
      </span>
    );
  }

  if (normalized === 'amex' || normalized === 'american express') {
    return (
      <span
        aria-label="American Express"
        style={{
          ...mutedStyle,
          padding: '0.1rem 0.32rem',
          borderRadius: '4px',
          border: '1.25px solid currentColor',
          fontSize: `${Math.max(9, Math.round(height * 0.62))}px`,
          fontWeight: 900,
          letterSpacing: '0.05em',
          lineHeight: 1.1,
        }}
      >
        AMEX
      </span>
    );
  }

  if (normalized === 'diners') {
    return (
      <span
        aria-label="Diners Club"
        style={{
          ...mutedStyle,
          gap: '0.28rem',
        }}
      >
        <svg
          viewBox="0 0 20 20"
          style={{ height: `${height}px`, width: 'auto', display: 'block' }}
        >
          <circle cx="10" cy="10" r="8" stroke="currentColor" strokeWidth="1.8" fill="none" />
          <path d="M8.5 4.5A5.5 5.5 0 0 0 8.5 15.5V4.5ZM11.5 4.5V15.5A5.5 5.5 0 0 0 11.5 4.5Z" fill="currentColor" />
        </svg>
        <span
          style={{
            fontSize: `${Math.max(11, Math.round(height * 0.78))}px`,
            fontWeight: 700,
            color: 'currentColor',
            letterSpacing: '-0.02em',
            lineHeight: 1,
          }}
        >
          Diners
        </span>
      </span>
    );
  }

  return (
    <span
      style={{
        fontSize: '0.8rem',
        fontWeight: 700,
        color: 'var(--text-secondary)',
        letterSpacing: '0.02em',
      }}
    >
      {network}
    </span>
  );
};

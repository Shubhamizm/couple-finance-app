import React from 'react';

interface CardNetworkLogoProps {
  network: string;
  height?: number;
}

/**
 * Renders the card payment network (VISA, Mastercard, RuPay, Amex, Diners)
 * in its physical card logo style.
 */
export const CardNetworkLogo: React.FC<CardNetworkLogoProps> = ({ network, height = 16 }) => {
  const normalized = network.trim().toLowerCase();

  if (normalized === 'visa') {
    return (
      <span
        aria-label="VISA"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          height: `${height}px`,
          color: 'var(--text-primary)',
        }}
      >
        <svg
          viewBox="0 0 64 20"
          style={{ height: `${height}px`, width: 'auto', display: 'block' }}
          fill="none"
        >
          {/* Classic Visa V with gold wing accent */}
          <path d="M2.5 3.5H7.2L10.3 14.2L13.6 3.5H17.8L12.1 17.5H7.8L4.2 6.2C3.8 4.9 3.2 4.1 2.5 3.5Z" fill="currentColor" />
          <path d="M1.2 3.5H6.2C5.2 4.3 4.6 5.1 4.1 6.3L1.2 3.5Z" fill="#F7B600" />
          {/* I */}
          <path d="M19.8 3.5H23.6L21.3 17.5H17.5L19.8 3.5Z" fill="currentColor" />
          {/* S */}
          <path
            d="M34.2 4.1C33.1 3.6 31.6 3.2 29.8 3.2C26.1 3.2 23.6 5.1 23.4 7.8C23.2 9.8 25.1 10.9 26.6 11.6C28.1 12.3 28.6 12.8 28.5 13.5C28.4 14.5 27.3 14.9 26.1 14.9C24.5 14.9 23.4 14.5 22.4 14L21.7 17.1C22.8 17.6 24.5 18 26.2 18C30.2 18 32.8 16.1 32.9 13.2C33.1 10.9 31.2 9.8 29.6 9.1C28.2 8.4 27.7 7.9 27.8 7.2C27.9 6.4 28.8 5.9 30.2 5.9C31.5 5.9 32.6 6.2 33.4 6.6L34.2 4.1Z"
            fill="currentColor"
          />
          {/* A */}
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
          display: 'inline-flex',
          alignItems: 'center',
          gap: '0.32rem',
          height: `${height}px`,
        }}
      >
        <svg
          viewBox="0 0 32 20"
          style={{ height: `${height}px`, width: 'auto', display: 'block' }}
        >
          <circle cx="11" cy="10" r="8.5" fill="#EB001B" />
          <circle cx="21" cy="10" r="8.5" fill="#F79E1B" />
          <path
            d="M16 3.35A8.48 8.48 0 0 0 12.5 10a8.48 8.48 0 0 0 3.5 6.65A8.48 8.48 0 0 0 19.5 10a8.48 8.48 0 0 0-3.5-6.65Z"
            fill="#FF5F00"
          />
        </svg>
        <span
          style={{
            fontSize: `${Math.max(11, Math.round(height * 0.78))}px`,
            fontWeight: 700,
            color: 'var(--text-primary)',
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
          display: 'inline-flex',
          alignItems: 'center',
          gap: '0.18rem',
          height: `${height}px`,
        }}
      >
        <span
          style={{
            fontSize: `${Math.max(12, Math.round(height * 0.88))}px`,
            fontWeight: 800,
            fontStyle: 'italic',
            color: 'var(--text-primary)',
            letterSpacing: '-0.03em',
            lineHeight: 1,
          }}
        >
          RuPay
        </span>
        <svg
          viewBox="0 0 18 14"
          style={{ height: `${Math.round(height * 0.82)}px`, width: 'auto', display: 'block' }}
        >
          <polygon points="1,1 10,7 1,13" fill="#F47920" />
          <polygon points="7,1 16,7 7,13" fill="#008C45" />
        </svg>
      </span>
    );
  }

  if (normalized === 'amex' || normalized === 'american express') {
    return (
      <span
        aria-label="American Express"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '0.12rem 0.35rem',
          borderRadius: '4px',
          background: '#006FCF',
          color: '#FFFFFF',
          fontSize: `${Math.max(9, Math.round(height * 0.65))}px`,
          fontWeight: 900,
          letterSpacing: '0.04em',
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
          display: 'inline-flex',
          alignItems: 'center',
          gap: '0.3rem',
          height: `${height}px`,
        }}
      >
        <svg
          viewBox="0 0 20 20"
          style={{ height: `${height}px`, width: 'auto', display: 'block' }}
        >
          <circle cx="10" cy="10" r="8.5" stroke="#0079BE" strokeWidth="2" fill="none" />
          <path d="M8.5 4.2A6 6 0 0 0 8.5 15.8V4.2ZM11.5 4.2V15.8A6 6 0 0 0 11.5 4.2Z" fill="#0079BE" />
        </svg>
        <span
          style={{
            fontSize: `${Math.max(11, Math.round(height * 0.78))}px`,
            fontWeight: 700,
            color: 'var(--text-primary)',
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

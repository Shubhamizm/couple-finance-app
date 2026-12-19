import React from 'react';
import type { Account } from '../types';

export const BANK_ICON_OPTIONS = [
  { key: 'hdfc', label: 'HDFC' },
  { key: 'onecard', label: 'OneCard' },
  { key: 'bob', label: 'BOB' },
  { key: 'axis', label: 'Axis' },
  { key: 'indusind', label: 'IndusInd' },
  { key: 'idfc', label: 'IDFC' },
  { key: 'au', label: 'AU Bank' },
  { key: 'hsbc', label: 'HSBC' },
  { key: 'scapia', label: 'Scapia' },
  { key: 'icici', label: 'ICICI' },
  { key: 'sbi', label: 'SBI' },
  { key: 'kotak', label: 'Kotak' },
  { key: 'amex', label: 'Amex' },
] as const;

export const BANK_ICON_KEYS = new Set<string>(BANK_ICON_OPTIONS.map((b) => b.key));

const GENERIC_ACCOUNT_ICONS = new Set(['', '🏦', '💳', '💵', '📱', '🪙', '🏷️']);

/** Match Indian bank & card names to their Fold-style emblem key. */
export function getBankIconForName(name?: string): string | null {
  const t = (name || '').trim().toLowerCase();
  if (!t) return null;

  if (t.includes('hdfc') || t.includes('millennia') || t.includes('regalia') || t.includes('infinia') || t.includes('diners')) return 'hdfc';
  if (t.includes('onecard') || t.includes('one card') || /\bfpl\b/.test(t)) return 'onecard';
  if (t.includes('bank of baroda') || t.includes('baroda') || /\bbob\b/.test(t) || t.includes('eterna')) return 'bob';
  if (t.includes('axis') || t.includes('magnus') || t.includes('atlas') || t.includes('airtel axis')) return 'axis';
  if (t.includes('indusind') || t.includes('indusland') || t.includes('indus ')) return 'indusind';
  if (t.includes('idfc')) return 'idfc';
  if (t.includes('scapia')) return 'scapia';
  if (t.includes('au small') || t.includes('au bank') || t.includes('ixigo au') || /\bau\b/.test(t)) return 'au';
  if (t.includes('hsbc')) return 'hsbc';
  if (t.includes('icici') || t.includes('sapphiro') || t.includes('rubyx') || t.includes('coral') || t.includes('emeralde') || t.includes('amazon pay')) return 'icici';
  if (t.includes('sbi') || t.includes('state bank')) return 'sbi';
  if (t.includes('kotak')) return 'kotak';
  if (t.includes('amex') || t.includes('american express')) return 'amex';

  return null;
}

/**
 * Resolve display icon for a payment account:
 * 1) Explicit bank icon or intentional custom non-generic icon override,
 * 2) Auto-detected bank emblem from `account.name`,
 * 3) Generic account icon fallback.
 */
export function resolveAccountIcon(account?: Pick<Account, 'name' | 'icon'> | null, fallback = '💳'): string {
  if (!account) return fallback;
  const raw = account.icon?.trim() || '';
  if (raw && (BANK_ICON_KEYS.has(raw) || !GENERIC_ACCOUNT_ICONS.has(raw))) {
    return raw;
  }
  return getBankIconForName(account.name) || raw || fallback;
}

export const BankLogoSvg: React.FC<{
  icon: string;
  size?: number;
  className?: string;
  style?: React.CSSProperties;
}> = ({ icon, size = 16, className, style }) => {
  const baseStyle: React.CSSProperties = {
    display: 'inline-block',
    verticalAlign: 'middle',
    borderRadius: '5px',
    flexShrink: 0,
    ...style,
  };

  if (icon === 'hdfc') {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} className={className} style={baseStyle} aria-hidden="true">
        <rect width="24" height="24" rx="5" fill="#F8FAFC" />
        <rect x="3" y="3" width="18" height="18" rx="1.5" fill="#ED232A" />
        <rect x="10.6" y="2.5" width="2.8" height="19" fill="#FFFFFF" />
        <rect x="2.5" y="10.6" width="19" height="2.8" fill="#FFFFFF" />
        <rect x="7" y="7" width="10" height="10" fill="#FFFFFF" />
        <rect x="9.3" y="9.3" width="5.4" height="5.4" fill="#004C8F" />
      </svg>
    );
  }

  if (icon === 'onecard') {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} className={className} style={baseStyle} aria-hidden="true">
        <rect width="24" height="24" rx="5" fill="#0A0A0A" />
        {/* Official OneCard bold white circle with black "1" */}
        <circle cx="12" cy="12" r="7.5" fill="#FFFFFF" />
        <path d="M9.6 10.4L11.6 8.3H13.4V16H11.2V10.7L9.6 11.9Z" fill="#0A0A0A" />
      </svg>
    );
  }

  if (icon === 'bob') {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} className={className} style={baseStyle} aria-hidden="true">
        <defs>
          <linearGradient id="bobGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#F58220" />
            <stop offset="100%" stopColor="#E6511A" />
          </linearGradient>
        </defs>
        <rect width="24" height="24" rx="5" fill="url(#bobGrad)" />
        {/* Exact official Baroda Sun SVG paths from bankofbaroda.bank.in */}
        <g transform="translate(3.25, 4.7) scale(0.0445) translate(-130.5, -20.5)" fill="#FFFFFF" fillRule="evenodd">
          <path d="M345.6 347.04l-157.2.13 1.13-5.54 114.56-3.28c21.96-.83 43.29-1.99 63.94-9.03 42.32-14.13 76.05-42.95 85.98-78.63 10.64-38.24-13.83-75.46-59.92-78.67 39.05-11.43 72.35-36.18 81.21-68.04 11.51-41.37-9.32-62.28-44.49-69.95 58.5-.91 104.25 18.75 88.68 74.72-8.86 31.86-42.94 56.09-81.76 66.67 45.56 3.4 70.55 46.8 58.48 84.62-12.58 39.38-44.34 63.84-86.66 77.97-20.65 7.04-41.99 8.2-63.94 9.03Z" />
          <path d="M263.1 327.25l-73.77 3.67c-.03-1.89.08-1.46-.14-3.28l186.87-55.27.62-6.75-190.89 49.35c-.59-1.81-.65-1.31-1.43-3.02l199.81-110.63-2.02-5.52L178 301.35c-1.23-1.74-.69-1-2.13-2.58L413.4 76.97l-2.91-6.01-243.35 219.96c-1.16-.82-1.9-1.41-3.13-2.14L338.13 38.13l-7.33.06-178.21 245.37c-1-.35-2.1-.65-3.13-.93L252.94 37.75h-6.58L135.02 280.76c-1.37-.02-4.51.01-4.51.01l72.05-260.26 134.58.41c63.66-3.65 113.94 13.54 97.4 73.01-8.86 31.86-42.15 56.61-80.97 67.19l-.24.85c46.09 3.22 72.06 40.33 61.42 78.56-9.93 35.68-45.4 63.55-87.72 77.68-20.65 7.04-41.98 8.2-63.94 9.03Z" />
        </g>
      </svg>
    );
  }

  if (icon === 'axis') {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} className={className} style={baseStyle} aria-hidden="true">
        <rect width="24" height="24" rx="5" fill="#97144D" />
        {/* Axis Bank burgundy A ribbon cut */}
        <path d="M12 4.6L5.3 18.6H9.2L12 12.2L14.8 18.6H18.7L12 4.6Z" fill="#FFFFFF" />
        <polygon points="10.2,14.5 13.8,14.5 12.6,17.3 9.1,17.3" fill="#97144D" />
      </svg>
    );
  }

  if (icon === 'indusind') {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} className={className} style={baseStyle} aria-hidden="true">
        <rect x="0.5" y="0.5" width="23" height="23" rx="5" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1" />
        {/* IndusInd maroon bull motif */}
        <path
          d="M15.6 5.2C15.1 6.7 15.6 7.9 16.5 8.5C17.4 7.8 17.8 6.5 17.3 5C18.3 6.1 18.4 8.2 17.2 9.4C17.6 10.2 17.5 11.4 16.7 12.3C16.1 13 15.6 13.9 15.4 15.1L14.8 18H13.4L13.7 15.2H9.6L9.1 18H7.7L8.2 14.3C7.3 14.7 6.9 16.2 6.8 18H5.8C5.8 15.3 6.3 13 7.4 11.6C8.3 10.5 10.1 10.2 12 10.2C12.3 9.1 13.1 8.5 14.2 8.7C14.7 7.7 14.7 6.2 15.6 5.2Z"
          fill="#8B2324"
        />
      </svg>
    );
  }

  if (icon === 'idfc') {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} className={className} style={baseStyle} aria-hidden="true">
        <rect width="24" height="24" rx="5" fill="#7A0D18" />
        {/* IDFC FIRST stepped golden-cream F blocks */}
        <rect x="6" y="5.5" width="12" height="3.3" rx="0.8" fill="#E6C473" />
        <rect x="6" y="10.3" width="8.5" height="3.3" rx="0.8" fill="#E6C473" />
        <rect x="6" y="15.1" width="3.8" height="3.4" rx="0.8" fill="#E6C473" />
      </svg>
    );
  }

  if (icon === 'au') {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} className={className} style={baseStyle} aria-hidden="true">
        <rect width="24" height="24" rx="5" fill="#591B6B" />
        {/* AU Bank orange rising sun disc + purple 1 & white ray (matching AU 0101 emblem) */}
        <circle cx="12" cy="12" r="7.4" fill="#EC691F" />
        <path d="M8.5 11.3L11.2 8.2C11.9 7.4 13.2 7.9 13.2 9V15.4C13.2 16.2 12.6 16.8 11.8 16.8C11 16.8 10.4 16.2 10.4 15.4V12.2L9.8 12.8C9.2 13.4 8.2 13 8.1 12.1C8.1 11.8 8.2 11.5 8.5 11.3Z" fill="#591B6B" />
        <path d="M13.9 8.2L16.3 11.6C16.7 12.2 16.3 13.1 15.5 13.2C14.7 13.3 14.1 12.7 14 11.9L13.9 8.2Z" fill="#FFFFFF" />
      </svg>
    );
  }

  if (icon === 'hsbc') {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} className={className} style={baseStyle} aria-hidden="true">
        <rect x="0.5" y="0.5" width="23" height="23" rx="5" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1" />
        <polygon points="7.5,7 16.5,7 12,11.5" fill="#DB0011" />
        <polygon points="7.5,17 16.5,17 12,12.5" fill="#DB0011" />
        <polygon points="7.5,7 7.5,17 3,12" fill="#DB0011" />
        <polygon points="16.5,7 16.5,17 21,12" fill="#DB0011" />
      </svg>
    );
  }

  if (icon === 'scapia') {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} className={className} style={baseStyle} aria-hidden="true">
        <defs>
          <linearGradient id="scapiaSuitcaseGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#EB5328" />
            <stop offset="100%" stopColor="#C93312" />
          </linearGradient>
        </defs>
        <rect width="24" height="24" rx="5" fill="url(#scapiaSuitcaseGrad)" />
        {/* Official Scapia white rolling suitcase emblem */}
        <path d="M10.1 6V4.6C10.1 4.1 10.5 3.7 11 3.7H13C13.5 3.7 13.9 4.1 13.9 4.6V6" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" fill="none" />
        <rect x="7.4" y="6.3" width="9.2" height="12.6" rx="2.1" stroke="#FFFFFF" strokeWidth="1.6" fill="none" />
        <rect x="9.3" y="6.8" width="1.4" height="11.6" fill="#FFFFFF" />
        <rect x="12.1" y="8.4" width="1.9" height="2.4" rx="0.45" fill="#FFFFFF" />
        <circle cx="9.4" cy="19.9" r="1" fill="#FFFFFF" />
        <circle cx="14.6" cy="19.9" r="1" fill="#FFFFFF" />
      </svg>
    );
  }

  if (icon === 'icici') {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} className={className} style={baseStyle} aria-hidden="true">
        <rect x="0.5" y="0.5" width="23" height="23" rx="5" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1" />
        {/* Official ICICI Bank tilted maroon/orange oval & white "i" emblem */}
        <ellipse cx="11.9" cy="12.2" rx="5.5" ry="8.1" transform="rotate(34 11.9 12.2)" fill="#F55208" />
        <ellipse cx="12.4" cy="11.3" rx="5" ry="7.1" transform="rotate(34 12.4 11.3)" fill="#8A0D04" />
        <ellipse cx="14.2" cy="7.2" rx="1.25" ry="1.55" transform="rotate(34 14.2 7.2)" fill="#FFFFFF" />
        <path
          d="M9.6 12.1C9.1 12.4 8.7 12.1 9.1 11.5C10.1 10.2 11.6 9.3 12.9 9.3C13.8 9.3 14.3 9.9 14.0 10.9L12.1 16.5C11.9 17.2 11.8 18.4 11.9 20.1H9.8C10.2 17.8 10.9 15.3 11.1 13.1C11.2 12.1 10.6 11.6 9.6 12.1Z"
          fill="#FFFFFF"
        />
      </svg>
    );
  }

  if (icon === 'sbi') {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} className={className} style={baseStyle} aria-hidden="true">
        <rect width="24" height="24" rx="5" fill="#0072BC" />
        <circle cx="12" cy="12" r="7" fill="#FFFFFF" />
        <circle cx="12" cy="11.2" r="2.4" fill="#0072BC" />
        <rect x="11" y="13.2" width="2" height="5.8" fill="#0072BC" />
      </svg>
    );
  }

  if (icon === 'kotak') {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} className={className} style={baseStyle} aria-hidden="true">
        <rect width="24" height="24" rx="5" fill="#ED1C24" />
        <circle cx="9.2" cy="12" r="3.4" stroke="#FFFFFF" strokeWidth="2.1" fill="none" />
        <circle cx="14.8" cy="12" r="3.4" stroke="#003366" strokeWidth="2.1" fill="none" />
      </svg>
    );
  }

  if (icon === 'amex') {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} className={className} style={baseStyle} aria-hidden="true">
        <rect width="24" height="24" rx="5" fill="#2557D6" />
        <path d="M5.5 16L8.4 8H10.5L13.4 16H11.3L10.8 14.3H8.1L7.6 16H5.5ZM8.6 12.6H10.3L9.45 9.9L8.6 12.6Z" fill="#FFFFFF" />
        <path d="M13.8 16L16.2 12L13.8 8H16L17.4 10.5L18.8 8H20.8L18.4 12L20.8 16H18.8L17.4 13.5L16 16H13.8Z" fill="#93C5FD" />
      </svg>
    );
  }

  return null;
};

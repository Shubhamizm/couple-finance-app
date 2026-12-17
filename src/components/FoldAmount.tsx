import React from 'react';
import { useApp } from '../context/AppContext';

interface FoldAmountProps {
  value: number;
  sign?: '-' | '+' | '';
  overridePrecision?: number;
  customSymbol?: string;
  fontSize?: string;
  color?: string;
  className?: string;
}

export const FoldAmount: React.FC<FoldAmountProps> = ({
  value,
  sign,
  overridePrecision,
  customSymbol,
  fontSize = '0.98rem',
  color = 'var(--text-primary)',
  className = '',
}) => {
  const { household, decimalPrecision, numberFormatStyle } = useApp();
  const precision = overridePrecision !== undefined ? overridePrecision : decimalPrecision;
  const symbol = customSymbol !== undefined ? customSymbol : (household.currency || '₹');
  const effectiveSign = sign !== undefined ? sign : value < 0 ? '-' : '';
  const absValue = Math.abs(value);
  const formatted = absValue.toLocaleString(undefined, {
    minimumFractionDigits: precision,
    maximumFractionDigits: precision,
  });
  const [intPart, decPart] = formatted.split('.');
  const isSuffix = numberFormatStyle === 'Suffix';

  return (
    <span className={`fold-txn-amount ${className}`.trim()} style={{ fontSize, color }}>
      {effectiveSign && <span className="fold-txn-sign">{effectiveSign}</span>}
      {!isSuffix && <span className="fold-txn-currency">{symbol}</span>}
      <span className="fold-txn-digits">
        {intPart}
        {decPart !== undefined && <span className="fold-txn-decimals">.{decPart}</span>}
      </span>
      {isSuffix && <span className="fold-txn-currency">{symbol}</span>}
    </span>
  );
};

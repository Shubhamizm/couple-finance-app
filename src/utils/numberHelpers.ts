import React from 'react';

/**
 * Formats a raw numeric string with commas as thousands separators.
 * Allows digits, at most one decimal dot, and strips other invalid characters.
 */
export const formatNumberString = (value: string): string => {
  if (!value) return '';

  // Strip all characters except digits, commas, and decimal points
  let cleanValue = value.replace(/[^0-9.,]/g, '');

  // Strip existing commas
  cleanValue = cleanValue.replace(/,/g, '');

  // Prepend '0' if it starts with a dot
  if (cleanValue.startsWith('.')) {
    cleanValue = '0' + cleanValue;
  }

  // Split integer and decimal parts
  const parts = cleanValue.split('.');
  const integerPart = parts[0];
  // Ignore subsequent decimal parts if any
  const decimalPart = parts[1] !== undefined ? parts[1] : null;

  // Format integer part with commas
  const formattedInteger = integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');

  // Re-assemble the value
  if (decimalPart !== null) {
    return `${formattedInteger}.${decimalPart}`;
  }
  return formattedInteger;
};

/**
 * Strips all commas from a formatted number string to return a raw numeric string.
 */
export const cleanNumberString = (value: string): string => {
  return value.replace(/,/g, '');
};

/**
 * Parses a formatted number string into a clean float value.
 */
export const parseNumberString = (value: string): number => {
  const clean = cleanNumberString(value);
  const parsed = parseFloat(clean);
  return isNaN(parsed) ? 0 : parsed;
};

/**
 * Helper to handle change events on numeric text inputs, preserving selection range/cursor.
 */
export const handleNumberInputChange = (
  e: React.ChangeEvent<HTMLInputElement>,
  setter: (val: string) => void
) => {
  const input = e.target;
  const rawValue = input.value;
  const formatted = formatNumberString(rawValue);
  
  const oldPosition = input.selectionStart || 0;
  const oldLength = rawValue.length;

  setter(formatted);

  // Sync cursor position after react re-render
  requestAnimationFrame(() => {
    try {
      const newLength = input.value.length;
      const positionDiff = newLength - oldLength;
      let newPosition = oldPosition + positionDiff;
      if (newPosition < 0) newPosition = 0;
      input.setSelectionRange(newPosition, newPosition);
    } catch (err) {
      // Ignore errors if input type doesn't support selection
    }
  });
};

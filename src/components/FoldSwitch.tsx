import React, { useEffect, useRef } from 'react';
import { triggerNativeHaptic } from '../utils/nativeHaptics';

interface FoldSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  compact?: boolean;
  ariaLabel?: string;
  hapticEnabled?: boolean;
}

/**
 * Fold toggle switch backed by a real full-hit-area `<input type="checkbox" switch>`
 * so Safari on iOS 18+ fires native Taptic Engine feedback directly on tap (matching Ionic #29942),
 * while rendering Fold's navy/slate pill track underneath.
 */
export const FoldSwitch: React.FC<FoldSwitchProps> = ({
  checked,
  onChange,
  disabled = false,
  compact = false,
  ariaLabel,
  hapticEnabled = true,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.setAttribute('switch', '');
    }
  }, []);

  const width = compact ? 44 : 48;
  const height = compact ? 24 : 28;
  const thumbSize = compact ? 18 : 22;
  const thumbOffset = compact ? 2 : 3;
  const thumbCheckedLeft = width - thumbSize - thumbOffset - (compact ? 2 : 0);

  return (
    <label
      style={{
        position: 'relative',
        display: 'inline-block',
        width: `${width}px`,
        height: `${height}px`,
        flexShrink: 0,
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.55 : 1,
        WebkitTapHighlightColor: 'transparent',
      }}
    >
      <input
        ref={inputRef}
        type="checkbox"
        {...({ switch: '' } as React.InputHTMLAttributes<HTMLInputElement>)}
        aria-checked={checked}
        aria-label={ariaLabel}
        checked={checked}
        disabled={disabled}
        onChange={(e) => {
          if (disabled) return;
          triggerNativeHaptic('light', hapticEnabled);
          onChange(e.target.checked);
        }}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          margin: 0,
          opacity: 0.001,
          cursor: disabled ? 'not-allowed' : 'pointer',
          zIndex: 2,
          WebkitTapHighlightColor: 'transparent',
        }}
      />
      <span
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          borderRadius: '9999px',
          background: checked
            ? 'var(--fold-navy-btn)'
            : compact
              ? 'var(--bg-well)'
              : 'var(--fold-tray-bg)',
          border: compact ? `1px solid ${checked ? 'transparent' : 'var(--border-color)'}` : 'none',
          transition: 'background-color 0.2s ease, border-color 0.2s ease',
          pointerEvents: 'none',
        }}
      >
        <span
          style={{
            position: 'absolute',
            width: `${thumbSize}px`,
            height: `${thumbSize}px`,
            borderRadius: '50%',
            background: '#ffffff',
            top: `${thumbOffset}px`,
            left: checked ? `${thumbCheckedLeft}px` : `${thumbOffset}px`,
            transition: 'left 0.2s cubic-bezier(0.32, 0.72, 0, 1)',
            boxShadow: '0 1px 3px rgba(10, 45, 103, 0.22)',
            display: 'block',
          }}
        />
      </span>
    </label>
  );
};

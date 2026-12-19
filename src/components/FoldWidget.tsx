import React from 'react';

interface FoldWidgetProps {
  icon?: React.ReactNode;
  title: React.ReactNode;
  rightAction?: React.ReactNode;
  onHeaderClick?: () => void;
  children: React.ReactNode;
  bodyStyle?: React.CSSProperties;
  className?: string;
}

/**
 * Shared Fold single-card widget frame with an ice-slate header strip (`var(--font-sans)`)
 * and flush white content body, matching Home & Recurring widgets.
 */
export const FoldWidget: React.FC<FoldWidgetProps> = ({
  icon,
  title,
  rightAction,
  onHeaderClick,
  children,
  bodyStyle,
  className = '',
}) => (
  <div className={`fold-widget-frame ${className}`.trim()}>
    <div
      className="fold-widget-header"
      onClick={onHeaderClick}
      style={onHeaderClick ? { cursor: 'pointer' } : undefined}
    >
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '0.45rem',
          fontSize: '0.92rem',
          fontWeight: 600,
          color: 'var(--text-secondary)',
          letterSpacing: '-0.01em',
          fontFamily: 'var(--font-sans)',
          minWidth: 0,
        }}
      >
        {icon && (
          <span style={{ display: 'inline-flex', alignItems: 'center', color: 'var(--text-secondary)', flexShrink: 0 }}>
            {icon}
          </span>
        )}
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{title}</span>
      </span>
      {rightAction && (
        <span style={{ flexShrink: 0, whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center' }}>
          {rightAction}
        </span>
      )}
    </div>
    <div className="fold-inner-card" style={bodyStyle}>
      {children}
    </div>
  </div>
);

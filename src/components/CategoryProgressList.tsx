import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { CategoryIcon } from '../context/AppContext';
import { IOS_HAPTIC_SWITCH_ID, isHapticEnabled, triggerNativeHaptic } from '../utils/nativeHaptics';

export interface CategoryProgressItem {
  id?: string;
  category: string;
  amount: number;
  percentage: number;
  count?: number;
  color: string;
  emoji: string;
}

interface CategoryProgressListProps {
  data: CategoryProgressItem[];
  cSign: string;
  itemType?: string;
  expandedKey?: string | null;
  onItemClick?: (item: CategoryProgressItem) => void;
  renderExpanded?: (item: CategoryProgressItem) => React.ReactNode;
}

export const CategoryProgressList: React.FC<CategoryProgressListProps> = ({
  data,
  cSign,
  itemType,
  expandedKey,
  onItemClick,
  renderExpanded
}) => {
  const sortedData = [...data].sort((a, b) => b.amount - a.amount);
  const [expanded, setExpanded] = useState(false);

  const limit = 4;
  const visibleItems = expanded ? sortedData : sortedData.slice(0, limit);
  const hasMore = sortedData.length > limit;
  const maxAmount = sortedData[0]?.amount || 0;
  const maxPct = sortedData[0]?.percentage || 0;
  const maxFillPct = Math.max(60, Math.min(82, maxPct));
  const hapticsEnabled = isHapticEnabled();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', width: '100%' }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
        {visibleItems.map((item) => {
          const rawPct = Math.max(0, Math.min(100, item.percentage || 0));
          const percentageRounded = Math.round(rawPct);
          const itemKey = item.id || item.category;
          const isItemExpanded = !!expandedKey && expandedKey === itemKey;
          const isClickable = !!onItemClick;
          const fillWidthPct =
            item.amount > 0 && maxAmount > 0
              ? Math.max(2, (item.amount / maxAmount) * maxFillPct)
              : 0;

          return (
            <div key={itemKey} style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
              {isClickable ? (
                <label
                  htmlFor={hapticsEnabled ? IOS_HAPTIC_SWITCH_ID : undefined}
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    triggerNativeHaptic('light', hapticsEnabled, { skipIosSwitch: true });
                    onItemClick(item);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      triggerNativeHaptic('light', hapticsEnabled);
                      onItemClick(item);
                    }
                  }}
                  style={{
                    position: 'relative',
                    overflow: 'hidden',
                    borderRadius: '11px',
                    padding: '0.52rem 0.65rem',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '0.6rem',
                    cursor: 'pointer',
                    border: isItemExpanded ? '1px solid var(--fold-focus-border)' : '1px solid transparent',
                    transition: 'border-color 0.15s ease',
                    touchAction: 'manipulation',
                    userSelect: 'none',
                    WebkitUserSelect: 'none',
                  }}
                >
                  {/* Fold Monochrome Proportional Pill Fill */}
                  <div
                    aria-hidden="true"
                    style={{
                      position: 'absolute',
                      left: 0,
                      top: 0,
                      bottom: 0,
                      width: `${fillWidthPct}%`,
                      background: isItemExpanded
                        ? 'color-mix(in srgb, var(--fold-navy-btn) 12%, var(--fold-pill-bg))'
                        : 'var(--fold-pill-bg)',
                      borderRadius: '11px',
                      transition: 'width 0.3s ease, background 0.2s ease',
                      pointerEvents: 'none',
                    }}
                  />

                  <div style={{ position: 'relative', zIndex: 1, display: 'flex', alignItems: 'center', gap: '0.55rem', minWidth: 0, flex: 1 }}>
                    <CategoryIcon icon={item.emoji} size={16} color="var(--text-primary)" style={{ flexShrink: 0 }} />
                    <span
                      style={{
                        fontSize: '0.84rem',
                        fontWeight: 700,
                        color: 'var(--text-primary)',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {item.category}
                    </span>
                  </div>

                  <div style={{ position: 'relative', zIndex: 1, display: 'flex', alignItems: 'center', gap: '0.38rem', flexShrink: 0 }}>
                    <span className="tabular" style={{ fontSize: '0.86rem', fontWeight: 800, fontFamily: 'var(--font-title)', color: 'var(--text-primary)' }}>
                      {cSign}{Math.round(item.amount).toLocaleString()}
                    </span>
                    <span className="tabular" style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                      ({percentageRounded}%)
                    </span>
                    {renderExpanded && (
                      isItemExpanded
                        ? <ChevronUp size={14} style={{ color: 'var(--text-muted)' }} />
                        : <ChevronDown size={14} style={{ color: 'var(--text-muted)' }} />
                    )}
                  </div>
                </label>
              ) : (
                <div
                  style={{
                    position: 'relative',
                    overflow: 'hidden',
                    borderRadius: '11px',
                    padding: '0.52rem 0.65rem',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '0.6rem',
                    cursor: 'default',
                    border: '1px solid transparent',
                    transition: 'border-color 0.15s ease',
                  }}
                >
                  {/* Fold Monochrome Proportional Pill Fill */}
                  <div
                    aria-hidden="true"
                    style={{
                      position: 'absolute',
                      left: 0,
                      top: 0,
                      bottom: 0,
                      width: `${fillWidthPct}%`,
                      background: 'var(--fold-pill-bg)',
                      borderRadius: '11px',
                      transition: 'width 0.3s ease, background 0.2s ease',
                      pointerEvents: 'none',
                    }}
                  />

                  <div style={{ position: 'relative', zIndex: 1, display: 'flex', alignItems: 'center', gap: '0.55rem', minWidth: 0, flex: 1 }}>
                    <CategoryIcon icon={item.emoji} size={16} color="var(--text-primary)" style={{ flexShrink: 0 }} />
                    <span
                      style={{
                        fontSize: '0.84rem',
                        fontWeight: 700,
                        color: 'var(--text-primary)',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {item.category}
                    </span>
                  </div>

                  <div style={{ position: 'relative', zIndex: 1, display: 'flex', alignItems: 'center', gap: '0.38rem', flexShrink: 0 }}>
                    <span className="tabular" style={{ fontSize: '0.86rem', fontWeight: 800, fontFamily: 'var(--font-title)', color: 'var(--text-primary)' }}>
                      {cSign}{Math.round(item.amount).toLocaleString()}
                    </span>
                    <span className="tabular" style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                      ({percentageRounded}%)
                    </span>
                  </div>
                </div>
              )}

              {isItemExpanded && renderExpanded && renderExpanded(item)}
            </div>
          );
        })}
      </div>

      {hasMore && (
        <label
          htmlFor={hapticsEnabled ? IOS_HAPTIC_SWITCH_ID : undefined}
          role="button"
          tabIndex={0}
          onClick={() => {
            triggerNativeHaptic('light', hapticsEnabled, { skipIosSwitch: true });
            setExpanded(!expanded);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              triggerNativeHaptic('light', hapticsEnabled);
              setExpanded(!expanded);
            }
          }}
          style={{
            background: 'var(--bg-well)',
            border: 'var(--border-weight, 1px) solid var(--border-color)',
            borderRadius: 'var(--radius-full)',
            color: 'var(--text-secondary)',
            fontSize: '0.72rem',
            fontWeight: 800,
            cursor: 'pointer',
            padding: '0.35rem 0.85rem',
            alignSelf: 'center',
            outline: 'none',
            marginTop: '0.1rem',
            transition: 'all 0.2s',
            touchAction: 'manipulation',
            userSelect: 'none',
            WebkitUserSelect: 'none',
          }}
          className="btn-secondary"
        >
          {expanded ? 'Show Less' : `+ ${sortedData.length - limit} more ${itemType || 'categories'}`}
        </label>
      )}
    </div>
  );
};

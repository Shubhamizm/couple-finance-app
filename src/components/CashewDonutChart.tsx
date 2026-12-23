import React, { useState, useRef } from 'react';
import { Package } from 'lucide-react';
import { FoldAmount } from './FoldAmount';
import { IOS_HAPTIC_SWITCH_ID, isHapticEnabled, triggerNativeHaptic } from '../utils/nativeHaptics';

interface FoldChartSwatch {
  body: string;
  tabBg: string;
  tabText: string;
}

// Anchored by the Cash Flow Graph semantic colors (#2c8aff, #f05243, #13b145)
const FOLD_CHART_SWATCHES: FoldChartSwatch[] = [
  { body: '#2c8aff', tabBg: '#7bb9ff', tabText: '#0b3366' },
  { body: '#f05243', tabBg: '#f7bbb5', tabText: '#5c1a14' },
  { body: '#13b145', tabBg: '#7ae597', tabText: '#0b4a1e' },
  { body: '#f59e0b', tabBg: '#fde08d', tabText: '#5c3b00' },
  { body: '#6366f1', tabBg: '#c4c6fc', tabText: '#23256b' },
];

const OTHERS_SWATCH: FoldChartSwatch = {
  body: '#94a3b8',
  tabBg: '#dbe2ec',
  tabText: '#2b3648',
};

export interface ChartDataPoint {
  id?: string;
  category: string;
  amount: number;
  percentage: number;
  count?: number;
  color: string;
  emoji: React.ReactNode;
}

interface DisplayChartItem extends ChartDataPoint {
  swatch: FoldChartSwatch;
  isOthers?: boolean;
}

interface CashewDonutChartProps {
  data: ChartDataPoint[];
  totalAmount: number;
  totalCount: number;
  type: 'outgoing' | 'incoming';
  cSign: string;
  onCategoryClick?: (categoryId: string, categoryName: string) => void;
}

export const CashewDonutChart: React.FC<CashewDonutChartProps> = ({
  data,
  totalAmount,
  totalCount,
  type,
  cSign: _cSign,
  onCategoryClick
}) => {
  const sortedData = [...data].sort((a, b) => b.amount - a.amount);
  const [activeIndex, setActiveIndex] = useState<number>(0);

  const touchStartX = useRef<number | null>(null);
  const mouseStartX = useRef<number | null>(null);
  const isDragging = useRef(false);

  const isOutgoing = type === 'outgoing';
  const hapticsEnabled = isHapticEnabled();

  // Keep Top 5 individual categories + roll remaining into "Others" beyond 6 items
  const displayData: DisplayChartItem[] = (() => {
    if (sortedData.length <= 6) {
      return sortedData.map((item, idx) => ({
        ...item,
        swatch: idx < 5 ? FOLD_CHART_SWATCHES[idx] : OTHERS_SWATCH,
      }));
    }
    const topFive = sortedData.slice(0, 5).map((item, idx) => ({
      ...item,
      swatch: FOLD_CHART_SWATCHES[idx],
    }));
    const rest = sortedData.slice(5);
    const othersAmount = rest.reduce((sum, item) => sum + item.amount, 0);
    const othersPct = rest.reduce((sum, item) => sum + item.percentage, 0);
    const hasCounts = rest.some((item) => item.count !== undefined);
    const othersCount = hasCounts ? rest.reduce((sum, item) => sum + (item.count ?? 0), 0) : undefined;

    return [
      ...topFive,
      {
        category: `Others (${rest.length})`,
        amount: othersAmount,
        percentage: othersPct,
        count: othersCount,
        color: OTHERS_SWATCH.body,
        emoji: <Package size={13} strokeWidth={1.9} />,
        swatch: OTHERS_SWATCH,
        isOthers: true,
      },
    ];
  })();

  const totalEntries = displayData.length + 1;
  const clampedActiveIndex = activeIndex < totalEntries ? activeIndex : 0;

  const selectedDetails = clampedActiveIndex > 0 ? displayData[clampedActiveIndex - 1] : null;
  const selectedCategoryName = selectedDetails?.category ?? null;

  const goTo = (idx: number, opts?: { skipIosSwitch?: boolean }) => {
    const nextIdx = Math.max(0, Math.min(totalEntries - 1, idx));
    if (nextIdx !== clampedActiveIndex) {
      triggerNativeHaptic('selection', hapticsEnabled, opts);
    }
    setActiveIndex(nextIdx);
  };

  const numSegments = displayData.length;
  const gapPercent = numSegments > 1 ? 1.9 : 0;
  const totalAvailablePercent = 100 - (numSegments * gapPercent);

  let accumulatedPercent = 0;
  const chartSegments = displayData.map((item) => {
    const adjustedPercentage = (item.percentage / 100) * totalAvailablePercent;
    const offsetPercent = 100 - accumulatedPercent;
    accumulatedPercent += adjustedPercentage + gapPercent;

    return { ...item, adjustedPercentage, offsetPercent };
  });

  const R = 36;
  const C = 2 * Math.PI * R;

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };
  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(dx) < 30) return;
    if (dx < 0) goTo(clampedActiveIndex + 1);
    else goTo(clampedActiveIndex - 1);
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    mouseStartX.current = e.clientX;
    isDragging.current = false;
  };
  const handleMouseMove = (e: React.MouseEvent) => {
    if (mouseStartX.current !== null && Math.abs(e.clientX - mouseStartX.current) > 5) {
      isDragging.current = true;
    }
  };
  const handleMouseUp = (e: React.MouseEvent) => {
    if (mouseStartX.current === null) return;
    const dx = e.clientX - mouseStartX.current;
    mouseStartX.current = null;
    if (!isDragging.current || Math.abs(dx) < 30) { isDragging.current = false; return; }
    isDragging.current = false;
    if (dx < 0) goTo(clampedActiveIndex + 1);
    else goTo(clampedActiveIndex - 1);
  };

  const topItem = displayData[0] ?? null;

  return (
    <div
      className="cashew-chart-panel"
      onClick={() => {/* no-op outer click */}}
      style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}
    >
      {/* Clean Fold Donut with Centered Numeric Callout */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%' }}>
        <div
          style={{
            position: 'relative',
            width: '176px',
            height: '176px',
            flexShrink: 0,
            margin: '0.35rem auto 0.1rem auto'
          }}
        >
          <svg
            width="100%"
            height="100%"
            viewBox="0 0 100 100"
            style={{
              transform: 'rotate(-90deg)',
              transformOrigin: '50% 50%',
              overflow: 'visible'
            }}
          >
            <circle cx="50" cy="50" r={R} fill="none" stroke="var(--bg-well)" strokeWidth="11" pointerEvents="none" />

            {chartSegments.map((segment, idx) => {
              const isSelected = selectedCategoryName === segment.category;
              const isAnySelected = selectedCategoryName !== null;
              const strokeWidth = isSelected ? 14.5 : 11;
              const opacity = isAnySelected ? (isSelected ? 1 : 0.25) : 1;
              const length = Math.max(0, (segment.adjustedPercentage / 100) * C);
              const offset = (segment.offsetPercent / 100) * C;

              return (
                <g key={segment.category}>
                  <circle
                    cx="50"
                    cy="50"
                    r={R}
                    fill="none"
                    stroke={segment.swatch.body}
                    strokeWidth={strokeWidth}
                    strokeDasharray={`${length} ${Math.max(0, C - length)}`}
                    strokeDashoffset={offset}
                    strokeLinecap="round"
                    pointerEvents="none"
                    style={{
                      opacity,
                      transition: 'stroke-width 0.25s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.25s',
                    }}
                  />
                  {/* Generous invisible hit-arc strictly along the ring stroke */}
                  <circle
                    cx="50"
                    cy="50"
                    r={R}
                    fill="none"
                    stroke="rgba(0,0,0,0.001)"
                    strokeWidth={18}
                    strokeDasharray={`${length} ${Math.max(0, C - length)}`}
                    strokeDashoffset={offset}
                    strokeLinecap="round"
                    pointerEvents="stroke"
                    onClick={(e) => {
                      e.stopPropagation();
                      goTo(clampedActiveIndex === idx + 1 ? 0 : idx + 1);
                    }}
                    style={{
                      cursor: 'pointer',
                      touchAction: 'manipulation',
                    }}
                  />
                </g>
              );
            })}
          </svg>

          {/* Centered Fold Readout (circular & strictly inside the donut hole so ring taps are never blocked) */}
          <label
            htmlFor={selectedDetails && hapticsEnabled ? IOS_HAPTIC_SWITCH_ID : undefined}
            role={selectedDetails ? 'button' : undefined}
            tabIndex={selectedDetails ? 0 : undefined}
            onClick={(e) => {
              if (!selectedDetails) return;
              e.stopPropagation();
              goTo(0, { skipIosSwitch: true });
            }}
            onKeyDown={(e) => {
              if (selectedDetails && (e.key === 'Enter' || e.key === ' ')) {
                e.preventDefault();
                goTo(0);
              }
            }}
            style={{
              position: 'absolute',
              inset: '38px',
              borderRadius: '50%',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              textAlign: 'center',
              cursor: selectedDetails ? 'pointer' : 'default',
              pointerEvents: selectedDetails ? 'auto' : 'none',
              padding: '0 0.3rem',
              touchAction: 'manipulation',
              userSelect: 'none',
              WebkitUserSelect: 'none',
            }}
          >
            <span style={{ fontSize: '0.6rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-muted)' }}>
              {selectedDetails ? `${Math.round(selectedDetails.percentage)}% share` : (isOutgoing ? 'Total Spent' : 'Total Inflow')}
            </span>
            <div style={{ marginTop: '0.15rem' }}>
              <FoldAmount
                value={selectedDetails ? selectedDetails.amount : totalAmount}
                sign=""
                overridePrecision={0}
                fontSize="1.05rem"
              />
            </div>
            <span
              style={{
                fontSize: '0.64rem',
                fontWeight: 600,
                color: 'var(--text-secondary)',
                marginTop: '0.15rem',
                maxWidth: '100%',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {selectedDetails
                ? selectedDetails.category
                : sortedData.length > 1
                  ? `${totalCount} txs · ${sortedData.length} cats`
                  : `${totalCount} txs`}
            </span>
          </label>
        </div>
      </div>

      {/* Swipeable Fold Tab-Ear Callout Tray (mirrors Cash Flow Graph) */}
      <div
        className="fold-tray"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onClick={(e) => e.stopPropagation()}
        style={{
          gridTemplateColumns: topItem || selectedDetails ? '1.35fr 1fr' : '1fr',
          cursor: 'grab',
          userSelect: 'none',
          WebkitUserSelect: 'none',
        }}
      >
        {selectedDetails ? (
          <>
            <div className="fold-ear-col">
              <span
                className="fold-ear-tab"
                style={{
                  background: selectedDetails.swatch.tabBg,
                  color: selectedDetails.swatch.tabText,
                  maxWidth: '100%',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.28rem',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', flexShrink: 0, fontSize: '0.72rem' }}>
                  {selectedDetails.emoji}
                </span>
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {selectedDetails.category}
                </span>
              </span>
              <div
                className="fold-ear-body"
                style={{
                  background: selectedDetails.swatch.body,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <FoldAmount
                  value={selectedDetails.amount}
                  sign=""
                  overridePrecision={0}
                  fontSize="0.86rem"
                  color="#ffffff"
                />
              </div>
            </div>

            <div
              className="fold-ear-col"
              onClick={
                onCategoryClick && !selectedDetails.isOthers
                  ? (e) => {
                      e.stopPropagation();
                      triggerNativeHaptic('light', hapticsEnabled);
                      onCategoryClick(selectedDetails.id || selectedDetails.category, selectedDetails.category);
                    }
                  : undefined
              }
              style={{
                cursor: onCategoryClick && !selectedDetails.isOthers ? 'pointer' : 'default',
              }}
              title={onCategoryClick && !selectedDetails.isOthers ? `View ${selectedDetails.category} breakdown` : undefined}
            >
              <span
                className="fold-ear-tab"
                style={{
                  background: '#d5dded',
                  color: '#1e293b',
                  maxWidth: '100%',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {onCategoryClick && !selectedDetails.isOthers ? 'Details ›' : 'Share'}
              </span>
              <div
                className="fold-ear-body"
                style={{
                  background: '#545875',
                  fontSize: '0.8rem',
                }}
              >
                {Math.round(selectedDetails.percentage)}%
                {selectedDetails.count !== undefined ? ` · ${selectedDetails.count} txs` : ''}
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="fold-ear-col">
              <span
                className="fold-ear-tab"
                style={{
                  background: isOutgoing ? '#7bb9ff' : '#7ae597',
                  color: isOutgoing ? '#0b3366' : '#0b4a1e',
                  maxWidth: '100%',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {isOutgoing ? 'All Outgoing' : 'All Inflow'}
              </span>
              <div
                className="fold-ear-body"
                style={{
                  background: isOutgoing ? '#2c8aff' : '#13b145',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <FoldAmount
                  value={totalAmount}
                  sign=""
                  overridePrecision={0}
                  fontSize="0.86rem"
                  color="#ffffff"
                />
              </div>
            </div>

            {topItem && (
              <label
                htmlFor={hapticsEnabled ? IOS_HAPTIC_SWITCH_ID : undefined}
                role="button"
                tabIndex={0}
                className="fold-ear-col"
                onClick={() => goTo(1, { skipIosSwitch: true })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    goTo(1);
                  }
                }}
                style={{ cursor: 'pointer', touchAction: 'manipulation', userSelect: 'none', WebkitUserSelect: 'none' }}
                title={`Inspect ${topItem.category}`}
              >
                <span
                  className="fold-ear-tab"
                  style={{
                    background: topItem.swatch.tabBg,
                    color: topItem.swatch.tabText,
                    maxWidth: '100%',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  Top Category
                </span>
                <div
                  className="fold-ear-body"
                  style={{
                    background: '#143f87',
                    fontSize: '0.78rem',
                    paddingInline: '0.45rem',
                  }}
                >
                  {topItem.category} · {Math.round(topItem.percentage)}%
                </div>
              </label>
            )}
          </>
        )}
      </div>

      {/* Tappable Category Chips (replaces tiny pagination dots) */}
      {displayData.length > 0 && (
        <div
          onClick={(e) => e.stopPropagation()}
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'center',
            gap: '0.35rem',
            paddingTop: '0.05rem',
          }}
        >
          {displayData.map((item, idx) => {
            const isActive = clampedActiveIndex === idx + 1;
            const shortName = item.isOthers ? 'Others' : item.category;
            return (
              <label
                key={`chip-${item.category}`}
                htmlFor={hapticsEnabled ? IOS_HAPTIC_SWITCH_ID : undefined}
                role="button"
                tabIndex={0}
                onClick={() => goTo(isActive ? 0 : idx + 1, { skipIosSwitch: true })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    goTo(isActive ? 0 : idx + 1);
                  }
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.32rem',
                  padding: '0.26rem 0.6rem',
                  borderRadius: 'var(--radius-full)',
                  background: isActive ? item.swatch.tabBg : 'var(--fold-pill-bg)',
                  color: isActive ? item.swatch.tabText : 'var(--text-secondary)',
                  border: `1px solid ${isActive ? item.swatch.body : 'var(--border-color)'}`,
                  fontSize: '0.7rem',
                  fontWeight: isActive ? 700 : 600,
                  cursor: 'pointer',
                  transition: 'background-color 0.2s, color 0.2s, border-color 0.2s',
                  maxWidth: '100%',
                  touchAction: 'manipulation',
                  userSelect: 'none',
                  WebkitUserSelect: 'none',
                }}
              >
                <span
                  style={{
                    width: '7px',
                    height: '7px',
                    borderRadius: '50%',
                    background: item.swatch.body,
                    flexShrink: 0,
                  }}
                />
                <span
                  style={{
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                    maxWidth: '96px',
                  }}
                >
                  {shortName}
                </span>
                <span style={{ fontVariantNumeric: 'tabular-nums', opacity: isActive ? 0.9 : 0.72 }}>
                  {Math.round(item.percentage)}%
                </span>
              </label>
            );
          })}
        </div>
      )}
    </div>
  );
};

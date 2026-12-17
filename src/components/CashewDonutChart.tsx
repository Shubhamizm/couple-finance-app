import React, { useState, useRef } from 'react';
import { PieChart, TrendingUp } from 'lucide-react';
import { FoldAmount } from './FoldAmount';

const FOLD_CHART_PALETTE = [
  '#0a2d67',
  '#2e8cff',
  '#5c9eff',
  '#8cb9ff',
  '#b5d2ff',
  '#545875',
  '#8890ab',
  '#c7cbdb',
];

export interface ChartDataPoint {
  category: string;
  amount: number;
  percentage: number;
  count?: number;
  color: string;
  emoji: React.ReactNode;
}

interface CashewDonutChartProps {
  data: ChartDataPoint[];
  totalAmount: number;
  totalCount: number;
  type: 'outgoing' | 'incoming';
  cSign: string;
}

export const CashewDonutChart: React.FC<CashewDonutChartProps> = ({
  data,
  totalAmount,
  totalCount,
  type,
  cSign: _cSign
}) => {
  const sortedData = [...data].sort((a, b) => b.amount - a.amount);
  const [activeIndex, setActiveIndex] = useState<number>(0);

  const touchStartX = useRef<number | null>(null);
  const mouseStartX = useRef<number | null>(null);
  const isDragging = useRef(false);

  const isOutgoing = type === 'outgoing';
  const totalEntries = sortedData.length + 1;

  const selectedCategoryName = activeIndex === 0 ? null : sortedData[activeIndex - 1]?.category ?? null;
  const selectedDetails = activeIndex > 0 ? sortedData[activeIndex - 1] : null;
  const selectedTone =
    activeIndex > 0
      ? FOLD_CHART_PALETTE[(activeIndex - 1) % FOLD_CHART_PALETTE.length]
      : '#0a2d67';

  const goTo = (idx: number) => {
    setActiveIndex(Math.max(0, Math.min(totalEntries - 1, idx)));
  };

  const numSegments = sortedData.length;
  const gapPercent = numSegments > 1 ? 1.8 : 0;
  const totalAvailablePercent = 100 - (numSegments * gapPercent);

  let accumulatedPercent = 0;
  const chartSegments = sortedData.map((item, idx) => {
    const adjustedPercentage = (item.percentage / 100) * totalAvailablePercent;
    const offsetPercent = 100 - accumulatedPercent;
    accumulatedPercent += adjustedPercentage + gapPercent;
    const foldColor = FOLD_CHART_PALETTE[idx % FOLD_CHART_PALETTE.length];

    return { ...item, adjustedPercentage, offsetPercent, foldColor };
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
    if (dx < 0) goTo(activeIndex + 1);
    else goTo(activeIndex - 1);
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
    if (dx < 0) goTo(activeIndex + 1);
    else goTo(activeIndex - 1);
  };

  return (
    <div
      className="cashew-chart-panel"
      onClick={() => {/* no-op outer click */}}
      style={{ display: 'flex', flexDirection: 'column', gap: '0.95rem' }}
    >
      {/* Clean Fold Donut with Centered Numeric Callout */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%' }}>
        <div
          style={{
            position: 'relative',
            width: '176px',
            height: '176px',
            flexShrink: 0,
            margin: '0.45rem auto 0.2rem auto'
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
            <circle cx="50" cy="50" r={R} fill="transparent" stroke="var(--bg-well)" strokeWidth="11" />

            {chartSegments.map((segment) => {
              const isSelected = selectedCategoryName === segment.category;
              const isAnySelected = selectedCategoryName !== null;
              const strokeWidth = isSelected ? 14 : 11;
              const opacity = isAnySelected ? (isSelected ? 1 : 0.24) : 1;
              const length = Math.max(0, (segment.adjustedPercentage / 100) * C);
              const offset = (segment.offsetPercent / 100) * C;

              return (
                <circle
                  key={segment.category}
                  cx="50"
                  cy="50"
                  r={R}
                  fill="transparent"
                  stroke={segment.foldColor}
                  strokeWidth={strokeWidth}
                  strokeDasharray={`${length} ${Math.max(0, C - length)}`}
                  strokeDashoffset={offset}
                  strokeLinecap="round"
                  onClick={(e) => {
                    e.stopPropagation();
                    const idx = sortedData.findIndex(d => d.category === segment.category);
                    goTo(activeIndex === idx + 1 ? 0 : idx + 1);
                  }}
                  style={{
                    cursor: 'pointer',
                    opacity,
                    transition: 'stroke-width 0.25s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.25s',
                  }}
                />
              );
            })}
          </svg>

          {/* Centered Fold Readout */}
          <div
            onClick={(e) => {
              e.stopPropagation();
              goTo(0);
            }}
            style={{
              position: 'absolute',
              inset: '26px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              textAlign: 'center',
              cursor: 'pointer',
              padding: '0 0.35rem',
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
              {selectedDetails ? selectedDetails.category : `${totalCount} txs`}
            </span>
          </div>
        </div>
      </div>

      {/* Swipeable Detail Card */}
      <div
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onClick={(e) => e.stopPropagation()}
        style={{
          backgroundColor: 'var(--bg-well)',
          border: '1px solid var(--border-color)',
          borderRadius: '16px',
          padding: '0.7rem 0.9rem',
          display: 'flex',
          alignItems: 'center',
          gap: '0.75rem',
          minHeight: '58px',
          cursor: 'grab',
          userSelect: 'none',
          WebkitUserSelect: 'none',
        }}
      >
        {selectedDetails ? (
          <>
            <div
              className="fold-icon-squircle"
              style={{
                width: '38px',
                height: '38px',
                background: 'var(--bg-card)',
                position: 'relative',
              }}
            >
              {selectedDetails.emoji}
              <span
                style={{
                  position: 'absolute',
                  top: '-2px',
                  right: '-2px',
                  width: '8px',
                  height: '8px',
                  borderRadius: '50%',
                  background: selectedTone,
                  border: '1.5px solid var(--bg-card)',
                }}
              />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.12rem', flex: 1, minWidth: 0 }}>
              <h4 style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {selectedDetails.category}
              </h4>
              <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                {Math.round(selectedDetails.percentage)}% of total
              </span>
            </div>

            <div style={{ textAlign: 'right', flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
              <FoldAmount value={selectedDetails.amount} sign="" overridePrecision={0} fontSize="0.9rem" />
              <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)', fontWeight: 600, marginTop: '0.08rem' }}>
                {selectedDetails.count !== undefined ? `${selectedDetails.count} txs` : 'Details'}
              </span>
            </div>
          </>
        ) : (
          <>
            <div
              className="fold-icon-squircle"
              style={{
                width: '38px',
                height: '38px',
                background: 'var(--bg-card)',
              }}
            >
              {isOutgoing ? <PieChart size={17} strokeWidth={1.7} /> : <TrendingUp size={17} strokeWidth={1.7} />}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.12rem', flex: 1, minWidth: 0 }}>
              <h4 style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>All Categories</h4>
              <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)', fontWeight: 600 }}>Tap slice or swipe to inspect</span>
            </div>

            <div style={{ textAlign: 'right', flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
              <FoldAmount value={totalAmount} sign="" overridePrecision={0} fontSize="0.9rem" />
              <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)', fontWeight: 600, marginTop: '0.08rem' }}>
                {totalCount} transactions
              </span>
            </div>
          </>
        )}
      </div>

      {/* Pagination Dots */}
      {sortedData.length > 0 && (
        <div
          onClick={(e) => e.stopPropagation()}
          style={{
            display: 'flex',
            justifyContent: 'center',
            gap: '0.35rem',
            paddingBottom: '0.1rem'
          }}
        >
          <div
            onClick={() => goTo(0)}
            style={{
              width: activeIndex === 0 ? '14px' : '5px',
              height: '5px',
              borderRadius: 'var(--radius-full)',
              backgroundColor: activeIndex === 0 ? 'var(--fold-navy-btn)' : 'var(--bg-opacity-15)',
              cursor: 'pointer',
              transition: 'width 0.2s, background-color 0.2s',
              flexShrink: 0
            }}
            title="All Categories"
          />
          {sortedData.map((item, idx) => {
            const isActive = activeIndex === idx + 1;
            const dotTone = FOLD_CHART_PALETTE[idx % FOLD_CHART_PALETTE.length];
            return (
              <div
                key={`dot-${item.category}`}
                onClick={() => goTo(idx + 1)}
                style={{
                  width: isActive ? '14px' : '5px',
                  height: '5px',
                  borderRadius: 'var(--radius-full)',
                  backgroundColor: isActive ? dotTone : 'var(--bg-opacity-15)',
                  cursor: 'pointer',
                  transition: 'width 0.2s, background-color 0.2s',
                  flexShrink: 0
                }}
                title={item.category}
              />
            );
          })}
        </div>
      )}
    </div>
  );
};

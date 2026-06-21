import React, { useState, useRef } from 'react';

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
  cSign
}) => {
  // Sort data by amount descending
  const sortedData = [...data].sort((a, b) => b.amount - a.amount);

  // Active category index: -1 = "All"
  const [activeIndex, setActiveIndex] = useState<number>(0);

  // Swipe tracking
  const touchStartX = useRef<number | null>(null);
  const mouseStartX = useRef<number | null>(null);
  const isDragging = useRef(false);

  const isOutgoing = type === 'outgoing';
  const amountColor = 'var(--text-primary)';
  const amountPrefix = '';

  // Total entries: 0 = "All", 1..n = categories
  const totalEntries = sortedData.length + 1; // +1 for "All"

  const selectedCategoryName = activeIndex === 0 ? null : sortedData[activeIndex - 1]?.category ?? null;
  const selectedDetails = activeIndex > 0 ? sortedData[activeIndex - 1] : null;

  const goTo = (idx: number) => {
    setActiveIndex(Math.max(0, Math.min(totalEntries - 1, idx)));
  };

  // Gap size between slices
  const numSegments = sortedData.length;
  const gapPercent = numSegments > 1 ? 1.5 : 0;
  const totalAvailablePercent = 100 - (numSegments * gapPercent);

  let accumulatedPercent = 0;
  const chartSegments = sortedData.map((item) => {
    const adjustedPercentage = (item.percentage / 100) * totalAvailablePercent;
    const startPercent = accumulatedPercent;
    const midPercent = startPercent + adjustedPercentage / 2;
    const offsetPercent = 100 - accumulatedPercent;
    accumulatedPercent += adjustedPercentage + gapPercent;

    const angleDegrees = -90 + (midPercent / 100) * 360;
    const angleRadians = (angleDegrees * Math.PI) / 180;
    const badgeX = 50 + 41 * Math.cos(angleRadians);
    const badgeY = 50 + 41 * Math.sin(angleRadians);

    return { ...item, adjustedPercentage, offsetPercent, badgeX, badgeY };
  });

  const R = 32;
  const C = 2 * Math.PI * R;

  // Swipe handlers — touch
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };
  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(dx) < 30) return;
    if (dx < 0) goTo(activeIndex + 1); // swipe left → next
    else goTo(activeIndex - 1);        // swipe right → prev
  };

  // Swipe handlers — mouse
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
      style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}
    >
      {/* Donut Chart */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%' }}>
        <div
          style={{
            position: 'relative',
            width: '160px',
            height: '160px',
            flexShrink: 0,
            margin: '1rem auto 0.5rem auto'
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
            <circle cx="50" cy="50" r="32" fill="transparent" stroke="var(--bg-opacity-02)" strokeWidth="10" />

            {chartSegments.map((segment) => {
              const isSelected = selectedCategoryName === segment.category;
              const isAnySelected = selectedCategoryName !== null;
              const strokeWidth = isSelected ? 10.5 : 7.5;
              const opacity = isAnySelected ? (isSelected ? 1 : 0.25) : 1;
              const length = (segment.adjustedPercentage / 100) * C;
              const offset = (segment.offsetPercent / 100) * C;

              return (
                <circle
                  key={segment.category}
                  cx="50"
                  cy="50"
                  r="32"
                  fill="transparent"
                  stroke={segment.color}
                  strokeWidth={strokeWidth}
                  strokeDasharray={`${length} ${C - length}`}
                  strokeDashoffset={offset}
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

          {/* Floating emoji badges */}
          {chartSegments.map((segment) => {
            const isSelected = selectedCategoryName === segment.category;
            const isAnySelected = selectedCategoryName !== null;
            const renderBadge = segment.percentage > 4 || isSelected;
            if (!renderBadge) return null;

            const badgeOpacity = isAnySelected ? (isSelected ? 1 : 0.45) : 1;
            const scale = isSelected ? 1.15 : 0.95;

            return (
              <div
                key={`badge-${segment.category}`}
                onClick={(e) => {
                  e.stopPropagation();
                  const idx = sortedData.findIndex(d => d.category === segment.category);
                  goTo(activeIndex === idx + 1 ? 0 : idx + 1);
                }}
                style={{
                  position: 'absolute',
                  left: `${segment.badgeX}%`,
                  top: `${segment.badgeY}%`,
                  transform: `translate(-50%, -50%) scale(${scale})`,
                  width: '32px',
                  height: '32px',
                  borderRadius: '50%',
                  backgroundColor: 'var(--bg-card)',
                  border: `2px solid ${segment.color}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '1rem',
                  cursor: 'pointer',
                  opacity: badgeOpacity,
                  boxShadow: '0 2px 6px rgba(0,0,0,0.12)',
                  transition: 'transform 0.25s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.25s',
                  zIndex: isSelected ? 20 : 10
                }}
              >
                {segment.emoji}

                {isSelected && (
                  <div
                    style={{
                      position: 'absolute',
                      bottom: '100%',
                      left: '50%',
                      transform: 'translate(-50%, -6px)',
                      backgroundColor: 'rgba(0,0,0,0.88)',
                      color: '#ffffff',
                      fontSize: '0.6rem',
                      fontWeight: 700,
                      padding: '2px 6px',
                      borderRadius: 'var(--radius-sm)',
                      pointerEvents: 'none',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {Math.round(segment.percentage)}%
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Swipeable legend detail card */}
      <div
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onClick={(e) => e.stopPropagation()}
        style={{
          backgroundColor: 'var(--bg-opacity-02)',
          border: 'var(--border-weight, 1px) solid var(--border-color)',
          borderRadius: 'var(--radius-md)',
          padding: '0.75rem 0.9rem',
          display: 'flex',
          alignItems: 'center',
          gap: '0.75rem',
          minHeight: '60px',
          cursor: 'grab',
          userSelect: 'none',
          WebkitUserSelect: 'none',
        }}
      >
        {selectedDetails ? (
          <>
            {/* Mini donut gauge */}
            <div style={{ position: 'relative', width: '36px', height: '36px', flexShrink: 0 }}>
              <svg width="36" height="36" viewBox="0 0 36 36" style={{ transform: 'rotate(-90deg)' }}>
                <circle cx="18" cy="18" r="15.915" fill="transparent" stroke="var(--bg-opacity-04)" strokeWidth="3" />
                <circle
                  cx="18" cy="18" r="15.915"
                  fill="transparent"
                  stroke={selectedDetails.color}
                  strokeWidth="3.2"
                  strokeDasharray={`${selectedDetails.percentage} ${100 - selectedDetails.percentage}`}
                  strokeDashoffset="0"
                  strokeLinecap="round"
                  style={{ transition: 'stroke-dasharray 0.35s ease-out' }}
                />
              </svg>
              <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', fontSize: '1.05rem', lineHeight: 1 }}>
                {selectedDetails.emoji}
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.1rem', flex: 1, minWidth: 0 }}>
              <h4 style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {selectedDetails.category}
              </h4>
              <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                {Math.round(selectedDetails.percentage)}% of total
              </span>
            </div>

            <div style={{ textAlign: 'right', flexShrink: 0 }}>
              <p style={{ fontSize: '0.85rem', fontWeight: 700, color: amountColor }}>
                {amountPrefix}{cSign}{Math.round(selectedDetails.amount).toLocaleString()}
              </p>
              <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)', fontWeight: 600, display: 'block', marginTop: '0.05rem' }}>
                {selectedDetails.count !== undefined ? `${selectedDetails.count} txs` : 'Details'}
              </span>
            </div>
          </>
        ) : (
          <>
            {/* All categories summary */}
            <div style={{ position: 'relative', width: '36px', height: '36px', flexShrink: 0 }}>
              <svg width="36" height="36" viewBox="0 0 36 36" style={{ transform: 'rotate(-90deg)' }}>
                <circle cx="18" cy="18" r="15.915" fill="transparent" stroke="var(--bg-opacity-04)" strokeWidth="3" />
                <circle cx="18" cy="18" r="15.915" fill="transparent" stroke="var(--text-secondary)" strokeWidth="3.2" strokeDasharray="100 0" strokeDashoffset="0" strokeLinecap="round" />
              </svg>
              <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', fontSize: '1.05rem', lineHeight: 1 }}>
                {isOutgoing ? '📊' : '💰'}
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.1rem', flex: 1, minWidth: 0 }}>
              <h4 style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-primary)' }}>All Categories</h4>
              <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', fontWeight: 600 }}>Combined period summary</span>
            </div>

            <div style={{ textAlign: 'right', flexShrink: 0 }}>
              <p style={{ fontSize: '0.85rem', fontWeight: 700, color: amountColor }}>
                {amountPrefix}{cSign}{Math.round(totalAmount).toLocaleString()}
              </p>
              <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)', fontWeight: 600, display: 'block', marginTop: '0.05rem' }}>
                {totalCount} transactions
              </span>
            </div>
          </>
        )}
      </div>

      {/* Swipe hint + pagination dots */}
      {sortedData.length > 0 && (
        <div
          onClick={(e) => e.stopPropagation()}
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '0.4rem',
            marginTop: '-0.35rem',
            paddingBottom: '0.1rem'
          }}
        >
          {/* Hint label */}
          <span style={{ fontSize: '0.58rem', color: 'var(--text-muted)', letterSpacing: '0.04em', opacity: 0.7 }}>
            swipe or tap chart to browse
          </span>

          {/* Dots */}
          <div style={{ display: 'flex', justifyContent: 'center', gap: '0.35rem' }}>
            {/* All dot */}
            <div
              onClick={() => goTo(0)}
              style={{
                width: activeIndex === 0 ? '14px' : '5px',
                height: '5px',
                borderRadius: 'var(--radius-full)',
                backgroundColor: activeIndex === 0 ? 'var(--text-primary)' : 'var(--bg-opacity-15)',
                cursor: 'pointer',
                transition: 'width 0.2s, background-color 0.2s',
                flexShrink: 0
              }}
              title="All Categories"
            />
            {/* Category dots */}
            {sortedData.map((item, idx) => {
              const isActive = activeIndex === idx + 1;
              return (
                <div
                  key={`dot-${item.category}`}
                  onClick={() => goTo(idx + 1)}
                  style={{
                    width: isActive ? '14px' : '5px',
                    height: '5px',
                    borderRadius: 'var(--radius-full)',
                    backgroundColor: isActive ? item.color : 'var(--bg-opacity-15)',
                    cursor: 'pointer',
                    transition: 'width 0.2s, background-color 0.2s',
                    flexShrink: 0
                  }}
                  title={item.category}
                />
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

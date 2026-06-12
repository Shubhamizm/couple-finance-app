import React, { useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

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
  // Sort data by amount descending to keep it clean
  const sortedData = [...data].sort((a, b) => b.amount - a.amount);

  // Selection state: defaults to largest category if available, otherwise null
  const [selectedCategoryName, setSelectedCategoryName] = useState<string | null>(null);

  // If data changes and we have no selection, default to the largest category (the first one)
  useEffect(() => {
    if (sortedData.length > 0 && selectedCategoryName === null) {
      setSelectedCategoryName(sortedData[0].category);
    }
  }, [data, selectedCategoryName]);

  const activeIndex = selectedCategoryName === null 
    ? -1 
    : sortedData.findIndex(d => d.category === selectedCategoryName);

  const isOutgoing = type === 'outgoing';
  const amountColor = isOutgoing ? 'var(--coral)' : 'var(--primary)';
  const amountPrefix = isOutgoing ? '-' : '+';

  // Gap size between slices (Cashew fl_chart sectionsSpace equivalent)
  const numSegments = sortedData.length;
  const gapPercent = numSegments > 1 ? 1.5 : 0;
  const totalAvailablePercent = 100 - (numSegments * gapPercent);

  // Calculate adjusted segment sizes, dash offsets, and badge coordinate angles
  let accumulatedPercent = 0;
  const chartSegments = sortedData.map((item) => {
    const adjustedPercentage = (item.percentage / 100) * totalAvailablePercent;
    const startPercent = accumulatedPercent;
    const midPercent = startPercent + adjustedPercentage / 2;
    const offsetPercent = 100 - accumulatedPercent;
    accumulatedPercent += adjustedPercentage + gapPercent;

    // Convert midPercent into degrees/radians for absolute outer badge coordinates
    // We rotate SVG by -90 deg so 12 o'clock is 0% start
    const angleDegrees = -90 + (midPercent / 100) * 360;
    const angleRadians = (angleDegrees * Math.PI) / 180;

    // Radius of donut is 32. Outer edge is 32 + 5 = 37.
    // Placing badges at R_badge = 41 inside 100x100 viewBox to prevent overflow clipping
    const badgeX = 50 + 41 * Math.cos(angleRadians);
    const badgeY = 50 + 41 * Math.sin(angleRadians);

    return {
      ...item,
      adjustedPercentage,
      offsetPercent,
      badgeX,
      badgeY,
      angleDegrees
    };
  });

  // SVG parameters
  const R = 32; // radius
  const C = 2 * Math.PI * R; // circumference ~201.06

  const handleSelect = (categoryName: string | null) => {
    setSelectedCategoryName(categoryName);
  };

  const handleNext = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (sortedData.length === 0) return;
    if (activeIndex === -1) {
      setSelectedCategoryName(sortedData[0].category);
    } else {
      const nextIdx = (activeIndex + 1) % sortedData.length;
      setSelectedCategoryName(sortedData[nextIdx].category);
    }
  };

  const handlePrev = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (sortedData.length === 0) return;
    if (activeIndex === -1) {
      setSelectedCategoryName(sortedData[sortedData.length - 1].category);
    } else {
      const prevIdx = (activeIndex - 1 + sortedData.length) % sortedData.length;
      setSelectedCategoryName(sortedData[prevIdx].category);
    }
  };

  // Details for current card view
  const selectedDetails = activeIndex !== -1 ? sortedData[activeIndex] : null;

  return (
    <div 
      className="cashew-chart-panel"
      onClick={() => handleSelect(null)}
      style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}
    >
      {/* Top visual row: Donut Chart centered */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '1rem', flexWrap: 'wrap', width: '100%' }}>
        
        {/* Right Side: Interactive Donut with Floating Badges */}
        <div 
          style={{ 
            position: 'relative', 
            width: '160px', 
            height: '160px', 
            flexShrink: 0,
            margin: '1.25rem auto 0.75rem auto'
          }}
        >
          {/* SVG Donut */}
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
            {/* Center backdrop circle */}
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
                    handleSelect(isSelected ? null : segment.category);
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

          {/* Floating badges overlayed using trigonometry mapping */}
          {chartSegments.map((segment) => {
            const isSelected = selectedCategoryName === segment.category;
            const isAnySelected = selectedCategoryName !== null;
            
            // Only render badge if slice represents > 4% of total OR if it's currently selected
            const renderBadge = segment.percentage > 4 || isSelected;
            if (!renderBadge) return null;

            const badgeOpacity = isAnySelected ? (isSelected ? 1 : 0.45) : 1;
            const scale = isSelected ? 1.15 : 0.95;

            return (
              <div
                key={`badge-${segment.category}`}
                onClick={(e) => {
                  e.stopPropagation();
                  handleSelect(isSelected ? null : segment.category);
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
                  boxShadow: '0 4px 10px rgba(0,0,0,0.18)',
                  transition: 'transform 0.25s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.25s',
                  zIndex: isSelected ? 20 : 10
                }}
              >
                {segment.emoji}

                {/* Percentage black tooltip bubble above the highlighted badge */}
                {isSelected && (
                  <div
                    style={{
                      position: 'absolute',
                      bottom: '100%',
                      left: '50%',
                      transform: 'translate(-50%, -6px)',
                      backgroundColor: 'rgba(0,0,0,0.9)',
                      color: '#ffffff',
                      fontSize: '0.6rem',
                      fontWeight: 700,
                      padding: '2px 6px',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid rgba(255,255,255,0.12)',
                      pointerEvents: 'none',
                      whiteSpace: 'nowrap',
                      boxShadow: '0 2px 5px rgba(0,0,0,0.4)',
                      animation: 'scale-up 0.2s cubic-bezier(0.16, 1, 0.3, 1)'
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

      {/* Bottom detail card row */}
      <div 
        onClick={(e) => e.stopPropagation()}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.55rem',
          width: '100%'
        }}
      >


        {/* Central sliding details card */}
        <div 
          style={{
            flex: 1,
            backgroundColor: 'var(--bg-opacity-02)',
            border: '1px solid var(--border-color)',
            borderRadius: 'var(--radius-md)',
            padding: '0.75rem 0.9rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
            minHeight: '60px',
            boxShadow: 'inset 0 1px 1px var(--bg-opacity-02)'
          }}
        >
          {selectedDetails ? (
            // Category Details state
            <>
              {/* Circular progress gauge indicator */}
              <div style={{ position: 'relative', width: '36px', height: '36px', flexShrink: 0 }}>
                <svg width="36" height="36" viewBox="0 0 36 36" style={{ transform: 'rotate(-90deg)' }}>
                  <circle cx="18" cy="18" r="15.915" fill="transparent" stroke="var(--bg-opacity-04)" strokeWidth="3" />
                  <circle 
                    cx="18" 
                    cy="18" 
                    r="15.915" 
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

              {/* Text metadata */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.1rem', flex: 1, minWidth: 0 }}>
                <h4 style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {selectedDetails.category}
                </h4>
                <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                  {Math.round(selectedDetails.percentage)}% of total
                </span>
              </div>

              {/* Amount and transaction count */}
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
            // Overall summary state
            <>
              {/* Circular gauge showing 100% */}
              <div style={{ position: 'relative', width: '36px', height: '36px', flexShrink: 0 }}>
                <svg width="36" height="36" viewBox="0 0 36 36" style={{ transform: 'rotate(-90deg)' }}>
                  <circle cx="18" cy="18" r="15.915" fill="transparent" stroke="var(--bg-opacity-04)" strokeWidth="3" />
                  <circle 
                    cx="18" 
                    cy="18" 
                    r="15.915" 
                    fill="transparent" 
                    stroke="var(--text-secondary)" 
                    strokeWidth="3.2" 
                    strokeDasharray="100 0" 
                    strokeDashoffset="0"
                    strokeLinecap="round"
                  />
                </svg>
                <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', fontSize: '1.05rem', lineHeight: 1 }}>
                  {isOutgoing ? '📊' : '💰'}
                </div>
              </div>

              {/* Text metadata */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.1rem', flex: 1, minWidth: 0 }}>
                <h4 style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                  All Categories
                </h4>
                <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                  Combined period summary
                </span>
              </div>

              {/* Amount and transaction count */}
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

        {/* Next/Prev Navigation Chevrons on Right */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem', flexShrink: 0 }}>
          <button
            type="button"
            onClick={handlePrev}
            style={{
              width: '28px',
              height: '22px',
              borderTopLeftRadius: 'var(--radius-sm)',
              borderTopRightRadius: 'var(--radius-sm)',
              backgroundColor: 'var(--bg-opacity-02)',
              border: '1px solid var(--border-color)',
              color: 'var(--text-secondary)',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <ChevronLeft size={13} style={{ transform: 'rotate(90deg)' }} />
          </button>
          <button
            type="button"
            onClick={handleNext}
            style={{
              width: '28px',
              height: '22px',
              borderBottomLeftRadius: 'var(--radius-sm)',
              borderBottomRightRadius: 'var(--radius-sm)',
              backgroundColor: 'var(--bg-opacity-02)',
              border: '1px solid var(--border-color)',
              color: 'var(--text-secondary)',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginTop: '-1px'
            }}
          >
            <ChevronRight size={13} style={{ transform: 'rotate(90deg)' }} />
          </button>
        </div>
      </div>

      {/* Pagination dot deck indicators */}
      {sortedData.length > 0 && (
        <div 
          onClick={(e) => e.stopPropagation()}
          style={{ 
            display: 'flex', 
            justifyContent: 'center', 
            gap: '0.35rem', 
            marginTop: '-0.5rem', 
            paddingBottom: '0.25rem' 
          }}
        >
          {/* Dot for 'All' */}
          <div 
            onClick={() => handleSelect(null)}
            style={{
              width: selectedCategoryName === null ? '12px' : '5px',
              height: '5px',
              borderRadius: 'var(--radius-full)',
              backgroundColor: selectedCategoryName === null ? 'var(--text-primary)' : 'var(--bg-opacity-15)',
              cursor: 'pointer',
              transition: 'width 0.2s, background-color 0.2s'
            }}
            title="All Categories"
          />
          {/* Dots for individual categories */}
          {sortedData.map((item) => {
            const isSelected = selectedCategoryName === item.category;
            return (
              <div
                key={`dot-${item.category}`}
                onClick={() => handleSelect(item.category)}
                style={{
                  width: isSelected ? '12px' : '5px',
                  height: '5px',
                  borderRadius: 'var(--radius-full)',
                  backgroundColor: isSelected ? item.color : 'var(--bg-opacity-15)',
                  cursor: 'pointer',
                  transition: 'width 0.2s, background-color 0.2s'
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

import React from 'react';

export interface CategorySegmentItem {
  category: string;
  amount: number;
  percentage: number;
  color: string;
  emoji: string;
}

interface CategorySegmentedBarProps {
  data: CategorySegmentItem[];
  totalAmount: number;
  cSign: string;
}

export const CategorySegmentedBar: React.FC<CategorySegmentedBarProps> = ({
  data,
  totalAmount,
  cSign
}) => {
  // Filter out zero-amount items and sort by amount descending
  const activeItems = data.filter(item => item.amount > 0).sort((a, b) => b.amount - a.amount);
  
  if (activeItems.length === 0) {
    return null;
  }

  // Segment grouping: Top 3 separate, group rest into "Others"
  const limit = 3;
  const topCategories = activeItems.slice(0, limit);
  const otherCategories = activeItems.slice(limit);

  const othersAmount = otherCategories.reduce((sum, item) => sum + item.amount, 0);
  const othersPercentage = otherCategories.reduce((sum, item) => sum + item.percentage, 0);

  const segments: CategorySegmentItem[] = [...topCategories];
  if (othersAmount > 0) {
    segments.push({
      category: 'Others',
      amount: othersAmount,
      percentage: othersPercentage,
      color: '#475569',
      emoji: '🏷️'
    });
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', width: '100%', marginTop: '0.45rem' }}>
      
      {/* Segmented Bar */}
      <div 
        style={{ 
          width: '100%', 
          height: '10px', 
          background: 'var(--bg-opacity-08)', 
          borderRadius: '5px',
          overflow: 'hidden',
          display: 'flex',
          boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.2)'
        }}
      >
        {segments.map((segment, idx) => {
          const widthPct = totalAmount > 0 ? (segment.amount / totalAmount) * 100 : 0;
          if (widthPct <= 0) return null;
          return (
            <div 
              key={segment.category}
              style={{
                width: `${widthPct}%`,
                height: '100%',
                backgroundColor: segment.color,
                borderRight: idx < segments.length - 1 ? 'var(--border-weight, 1.5px) solid var(--bg-card)' : 'none',
                transition: 'width 0.35s ease'
              }}
              title={`${segment.category}: ${cSign}${Math.round(segment.amount)} (${Math.round(widthPct)}%)`}
            />
          );
        })}
      </div>

      {/* Legend Grid */}
      <div 
        style={{ 
          display: 'grid', 
          gridTemplateColumns: 'repeat(2, 1fr)', 
          gap: '0.45rem 0.75rem',
          marginTop: '0.15rem'
        }}
      >
        {segments.map((segment) => {
          const percentageRounded = totalAmount > 0 ? Math.round((segment.amount / totalAmount) * 100) : 0;
          if (percentageRounded <= 0) return null;
          return (
            <div 
              key={segment.category}
              style={{ 
                display: 'flex', 
                alignItems: 'center', 
                gap: '0.4rem', 
                minWidth: 0 
              }}
            >
              <div 
                style={{ 
                  width: '7px', 
                  height: '7px', 
                  borderRadius: '50%', 
                  backgroundColor: segment.color,
                  flexShrink: 0
                }} 
              />
              <span 
                style={{ 
                  fontSize: '0.7rem', 
                  color: 'var(--text-secondary)',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  fontWeight: 600
                }}
              >
                {segment.emoji} {segment.category} <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>({percentageRounded}%)</span>
              </span>
            </div>
          );
        })}
      </div>

    </div>
  );
};

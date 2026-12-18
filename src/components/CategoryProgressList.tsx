import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { CategoryIcon } from '../context/AppContext';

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

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.95rem', width: '100%' }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
        {visibleItems.map((item) => {
          const percentageRounded = Math.round(item.percentage) || 0;
          const itemKey = item.id || item.category;
          const isItemExpanded = !!expandedKey && expandedKey === itemKey;
          const isClickable = !!onItemClick;

          return (
            <div key={itemKey} style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
              <div
                onClick={isClickable ? () => onItemClick(item) : undefined}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.35rem',
                  cursor: isClickable ? 'pointer' : 'default'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', minWidth: 0 }}>
                    <div 
                      className="fold-icon-squircle"
                      style={{
                        width: '36px',
                        height: '36px',
                      }}
                    >
                      <CategoryIcon icon={item.emoji} size={17} color="var(--text-primary)" />
                    </div>
                    <span 
                      style={{ 
                        fontSize: '0.82rem', 
                        fontWeight: 700, 
                        color: 'var(--text-primary)',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis'
                      }}
                    >
                      {item.category}
                    </span>
                  </div>
                  
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexShrink: 0 }}>
                    <span className="tabular" style={{ fontSize: '0.85rem', fontWeight: 850, color: 'var(--text-primary)' }}>
                      {cSign}{Math.round(item.amount).toLocaleString()}
                    </span>
                    <span className="tabular" style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                      ({percentageRounded}%)
                    </span>
                    {isClickable && (
                      isItemExpanded
                        ? <ChevronUp size={14} style={{ color: 'var(--text-muted)' }} />
                        : <ChevronDown size={14} style={{ color: 'var(--text-muted)' }} />
                    )}
                  </div>
                </div>

                {/* Progress Track */}
                <div 
                  style={{ 
                    width: '100%', 
                    height: '5px', 
                    background: 'var(--bg-opacity-08)', 
                    borderRadius: 'var(--radius-full)',
                    overflow: 'hidden',
                    position: 'relative'
                  }}
                >
                  <div 
                    style={{
                      width: `${percentageRounded}%`,
                      height: '100%',
                      background: item.color,
                      borderRadius: 'var(--radius-full)',
                      opacity: 0.85
                    }}
                  />
                </div>
              </div>

              {isItemExpanded && renderExpanded && renderExpanded(item)}
            </div>
          );
        })}
      </div>

      {hasMore && (
        <button
          type="button"
          onClick={() => setExpanded(!expanded)}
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
            transition: 'all 0.2s'
          }}
          className="btn-secondary"
        >
          {expanded ? 'Show Less' : `+ ${sortedData.length - limit} more ${itemType || 'categories'}`}
        </button>
      )}
    </div>
  );
};

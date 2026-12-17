import React, { useState } from 'react';
import { CategoryIcon } from '../context/AppContext';
import { FoldAmount } from './FoldAmount';

const ALLOCATION_SLATE_SHADES = ['#8b94b0', '#99a2bc', '#a8b0c7', '#b6bdd1'];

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
  cSign: _cSign,
}) => {
  const [selectedIdx, setSelectedIdx] = useState<number>(0);
  const activeItems = data.filter((item) => item.amount > 0).sort((a, b) => b.amount - a.amount);

  if (activeItems.length === 0) {
    return null;
  }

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
      color: '#979db5',
      emoji: '🏷️',
    });
  }

  const safeSelectedIdx = Math.min(selectedIdx, segments.length - 1);
  const activeSegment = segments[safeSelectedIdx];
  const activePct = totalAmount > 0 ? Math.round((activeSegment.amount / totalAmount) * 100) : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', width: '100%', marginTop: '0.35rem' }}>
      {/* Fold Allocation Folder-Tab Tray (matching Fold Screenshot 2) */}
      <div
        style={{
          background: 'var(--bg-well)',
          border: '1px solid var(--border-color)',
          borderRadius: '16px',
          padding: '0.42rem',
          display: 'flex',
          gap: '0.35rem',
          width: '100%',
        }}
      >
        {segments.map((segment, idx) => {
          const widthPct = totalAmount > 0 ? (segment.amount / totalAmount) * 100 : 0;
          const pctRounded = Math.round(widthPct);
          if (widthPct <= 0) return null;
          const isSelected = idx === safeSelectedIdx;
          const barBg = isSelected
            ? 'var(--fold-navy-btn)'
            : ALLOCATION_SLATE_SHADES[idx % ALLOCATION_SLATE_SHADES.length];

          return (
            <button
              key={segment.category}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setSelectedIdx(idx);
              }}
              style={{
                flex: `${Math.max(widthPct, 16)} 1 0%`,
                minWidth: 0,
                display: 'flex',
                flexDirection: 'column',
                background: 'none',
                border: 'none',
                padding: 0,
                cursor: 'pointer',
                textAlign: 'left',
              }}
              title={`${segment.category}: ${pctRounded}%`}
            >
              <span
                style={{
                  alignSelf: 'flex-start',
                  maxWidth: '100%',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                  padding: '0.12rem 0.45rem',
                  borderRadius: '7px 7px 0 0',
                  background: isSelected ? 'var(--fold-navy-btn)' : 'var(--border-color)',
                  color: isSelected ? '#ffffff' : 'var(--text-primary)',
                  fontSize: '0.6rem',
                  fontWeight: 700,
                  lineHeight: 1.2,
                  transition: 'background 0.2s ease, color 0.2s ease',
                }}
              >
                {segment.category}
              </span>
              <div
                style={{
                  width: '100%',
                  borderRadius: '0 9px 9px 9px',
                  padding: '0.38rem 0.25rem',
                  background: barBg,
                  color: '#ffffff',
                  textAlign: 'center',
                  fontSize: '0.74rem',
                  fontWeight: 800,
                  fontVariantNumeric: 'tabular-nums',
                  lineHeight: 1.15,
                  transition: 'background 0.2s ease',
                }}
              >
                {pctRounded}%
              </div>
            </button>
          );
        })}
      </div>

      {/* Concise Selected Category Readout */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0.2rem 0.35rem 0 0.35rem',
          fontSize: '0.72rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', minWidth: 0 }}>
          <CategoryIcon icon={activeSegment.emoji} size={13} color="var(--text-primary)" />
          <span style={{ fontWeight: 700, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {activeSegment.category}
          </span>
          <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>({activePct}%)</span>
        </div>
        <FoldAmount value={activeSegment.amount} sign="" overridePrecision={0} fontSize="0.82rem" />
      </div>
    </div>
  );
};

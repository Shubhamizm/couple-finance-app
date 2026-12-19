import React, { useState } from 'react';
import { CategoryIcon } from '../context/AppContext';
import { FoldAmount } from './FoldAmount';
import { IOS_HAPTIC_SWITCH_ID, triggerNativeHaptic } from '../utils/nativeHaptics';

interface SegmentSwatch {
  body: string;
  tabBg: string;
  tabText: string;
}

const CASHFLOW_SEGMENT_SWATCHES: SegmentSwatch[] = [
  { body: '#2c8aff', tabBg: '#7bb9ff', tabText: '#0b3366' },
  { body: '#f05243', tabBg: '#f7bbb5', tabText: '#5c1a14' },
  { body: '#13b145', tabBg: '#7ae597', tabText: '#0b4a1e' },
];

const OTHERS_SEGMENT_SWATCH: SegmentSwatch = {
  body: '#94a3b8',
  tabBg: '#dbe2ec',
  tabText: '#2b3648',
};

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

  const segments: Array<CategorySegmentItem & { swatch: SegmentSwatch }> = topCategories.map((item, idx) => ({
    ...item,
    swatch: CASHFLOW_SEGMENT_SWATCHES[idx % CASHFLOW_SEGMENT_SWATCHES.length],
  }));
  if (othersAmount > 0) {
    segments.push({
      category: 'Others',
      amount: othersAmount,
      percentage: othersPercentage,
      color: OTHERS_SEGMENT_SWATCH.body,
      emoji: '🏷️',
      swatch: OTHERS_SEGMENT_SWATCH,
    });
  }

  const safeSelectedIdx = Math.min(selectedIdx, segments.length - 1);
  const activeSegment = segments[safeSelectedIdx];
  const activePct = totalAmount > 0 ? Math.round((activeSegment.amount / totalAmount) * 100) : 0;
  const hapticsEnabled = localStorage.getItem('us_finance_haptic_feedback') !== 'false';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', width: '100%', marginTop: '0.35rem' }}>
      {/* Fold Cash-Flow-Harmonized Allocation Folder-Tab Tray */}
      <div
        className="fold-tray"
        style={{
          borderRadius: '16px',
          padding: '0.36rem',
          display: 'flex',
          gap: '0.32rem',
          width: '100%',
        }}
      >
        {segments.map((segment, idx) => {
          const widthPct = totalAmount > 0 ? (segment.amount / totalAmount) * 100 : 0;
          const pctRounded = Math.round(widthPct);
          if (widthPct <= 0) return null;
          const isSelected = idx === safeSelectedIdx;
          const swatch = segment.swatch;

          return (
            <label
              key={segment.category}
              htmlFor={hapticsEnabled ? IOS_HAPTIC_SWITCH_ID : undefined}
              role="button"
              tabIndex={0}
              onClick={(e) => {
                e.stopPropagation();
                triggerNativeHaptic('light', hapticsEnabled, { skipIosSwitch: true });
                setSelectedIdx(idx);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  triggerNativeHaptic('light', hapticsEnabled);
                  setSelectedIdx(idx);
                }
              }}
              style={{
                flex: `${Math.max(widthPct, 16)} 1 0%`,
                minWidth: 0,
                display: 'flex',
                flexDirection: 'column',
                padding: 0,
                cursor: 'pointer',
                textAlign: 'left',
                opacity: isSelected ? 1 : 0.72,
                transition: 'opacity 0.2s ease',
                touchAction: 'manipulation',
                userSelect: 'none',
                WebkitUserSelect: 'none',
                WebkitTouchCallout: 'none',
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
                  padding: '0.14rem 0.45rem',
                  borderRadius: '7px 7px 0 0',
                  background: swatch.tabBg,
                  color: swatch.tabText,
                  fontSize: '0.62rem',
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
                  background: isSelected ? swatch.body : swatch.tabBg,
                  color: isSelected ? '#ffffff' : swatch.tabText,
                  textAlign: 'center',
                  fontSize: '0.74rem',
                  fontWeight: 800,
                  fontVariantNumeric: 'tabular-nums',
                  lineHeight: 1.15,
                  boxShadow: isSelected ? 'inset 0 -2px 0 rgba(0, 0, 0, 0.1)' : 'none',
                  transition: 'background 0.2s ease, color 0.2s ease',
                }}
              >
                {pctRounded}%
              </div>
            </label>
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
          fontSize: '0.74rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.42rem', minWidth: 0 }}>
          <span
            style={{
              width: '8px',
              height: '8px',
              borderRadius: '50%',
              background: activeSegment.swatch.body,
              flexShrink: 0,
            }}
          />
          <CategoryIcon icon={activeSegment.emoji} size={13} color="var(--text-primary)" />
          <span style={{ fontWeight: 700, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {activeSegment.category}
          </span>
          <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>({activePct}%)</span>
        </div>
        <FoldAmount value={activeSegment.amount} sign="" overridePrecision={0} fontSize="0.84rem" />
      </div>
    </div>
  );
};

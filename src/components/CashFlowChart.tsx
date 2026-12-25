import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { CashFlowSeriesPoint } from '../utils/cashFlowHelpers';
import {
  IOS_HAPTIC_SWITCH_ID,
  isHapticEnabled,
  prepareHapticSelection,
  triggerNativeHaptic,
} from '../utils/nativeHaptics';

export interface CashFlowChartSeries {
  key: 'incoming' | 'invested' | 'outgoing';
  label: string;
  color: string;
  prefix?: string;
  visible: boolean;
}

interface CashFlowChartProps {
  points: CashFlowSeriesPoint[];
  series: CashFlowChartSeries[];
  selectedIndex: number;
  onSelectIndex: (index: number) => void;
  height?: number;
  cssHeight?: string;
  showGrid?: boolean;
  showAxisSubLabel?: boolean;
  padTopOverride?: number;
  trailingHint?: { title: string; subtitle: string };
}

const COL_WIDTH = 62;

export const CashFlowChart: React.FC<CashFlowChartProps> = ({
  points,
  series,
  selectedIndex,
  onSelectIndex,
  height = 320,
  cssHeight,
  showGrid = true,
  showAxisSubLabel = false,
  padTopOverride = 0,
  trailingHint,
}) => {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const dragScrollRef = useRef({ active: false, startX: 0, startScrollLeft: 0, moved: false });
  const activeIdxRef = useRef(selectedIndex);
  const suppressHapticRef = useRef(false);
  const [viewportWidth, setViewportWidth] = useState(390);
  const [measuredHeight, setMeasuredHeight] = useState(height);

  const hapticsEnabled = isHapticEnabled();
  const activeSeries = useMemo(() => series.filter((s) => s.visible), [series]);

  const effectiveHeight = cssHeight ? measuredHeight : height;
  const labelBandH = showAxisSubLabel ? 48 : 38;
  const padTop = padTopOverride;
  const plotBottom = Math.max(80, effectiveHeight - labelBandH);
  const plotH = Math.max(60, plotBottom - padTop);

  // Measure horizontal viewport width (and height when cssHeight="100%") on mount/resize
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    const updateSize = () => {
      if (el.clientWidth > 0) setViewportWidth(el.clientWidth);
      if (cssHeight && el.clientHeight > 0) setMeasuredHeight(el.clientHeight);
    };
    updateSize();

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(updateSize);
      ro.observe(el);
      return () => ro.disconnect();
    }
  }, [cssHeight]);

  const maxVal = useMemo(() => {
    let max = 0;
    for (const pt of points) {
      for (const s of activeSeries) {
        const v = pt[s.key] || 0;
        if (v > max) max = v;
      }
    }
    return max > 0 ? max * 1.15 : 100;
  }, [points, activeSeries]);

  const toY = (val: number) => {
    const ratio = Math.max(0, Math.min(1, val / maxVal));
    return plotBottom - ratio * plotH;
  };

  const halfViewport = viewportWidth / 2;
  const sidePad = Math.max(0, halfViewport - COL_WIDTH / 2);
  const totalTrackWidth = sidePad * 2 + points.length * COL_WIDTH;

  const xForIndex = (idx: number) => sidePad + idx * COL_WIDTH + COL_WIDTH / 2;
  const safeIdx = Math.max(0, Math.min(points.length - 1, selectedIndex));

  // Center the initial active month/year whenever points length or range changes
  const rangeSignature = `${points[0]?.key || ''}:${points[points.length - 1]?.key || ''}:${points.length}`;
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || points.length === 0) return;

    const targetIdx = Math.max(0, Math.min(points.length - 1, selectedIndex));
    suppressHapticRef.current = true;
    activeIdxRef.current = targetIdx;
    if (targetIdx !== selectedIndex) {
      onSelectIndex(targetIdx);
    }

    const applyScroll = () => {
      suppressHapticRef.current = true;
      activeIdxRef.current = targetIdx;
      el.scrollLeft = targetIdx * COL_WIDTH;
    };

    applyScroll();
    const rafId = requestAnimationFrame(() => {
      applyScroll();
      requestAnimationFrame(() => {
        applyScroll();
        suppressHapticRef.current = false;
      });
    });

    return () => cancelAnimationFrame(rafId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rangeSignature]);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el || points.length === 0 || suppressHapticRef.current) return;
    const rawIdx = Math.round(el.scrollLeft / COL_WIDTH);
    const clampedIdx = Math.max(0, Math.min(points.length - 1, rawIdx));
    if (clampedIdx !== activeIdxRef.current) {
      activeIdxRef.current = clampedIdx;
      onSelectIndex(clampedIdx);
      triggerNativeHaptic('selection', hapticsEnabled, { fromScroll: true });
    }
  };

  const scrollToIndex = (idx: number) => {
    const el = scrollRef.current;
    if (!el) return;
    const clamped = Math.max(0, Math.min(points.length - 1, idx));
    el.scrollTo({ left: clamped * COL_WIDTH, behavior: 'smooth' });
  };

  if (points.length === 0) {
    return (
      <div
        style={{
          height: cssHeight || `${height}px`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--text-muted)',
          fontSize: '0.86rem',
          fontWeight: 600,
        }}
      >
        No data for this period
      </div>
    );
  }

  const containerHeightStyle = cssHeight || `${height}px`;

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: containerHeightStyle,
        flexShrink: 0,
        overflow: 'visible',
      }}
    >
      {/* Stationary Horizontal Background Gridlines (edge-to-edge) */}
      {showGrid && (
        <svg
          width="100%"
          height={effectiveHeight}
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            pointerEvents: 'none',
            zIndex: 0,
          }}
        >
          {[0.06, 0.295, 0.53, 0.765, 1].map((frac) => {
            const gy = padTop + plotH * frac;
            return (
              <line
                key={`hg-${frac}`}
                x1="0"
                y1={gy}
                x2="100%"
                y2={gy}
                stroke="var(--fold-chart-grid)"
                strokeOpacity="1"
                strokeWidth="1.75"
              />
            );
          })}
        </svg>
      )}

      {/* Horizontally Scrollable Timeline with Native Mandatory Snap Columns (matches Trends chart) */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        onTouchStart={() => {
          prepareHapticSelection(hapticsEnabled);
        }}
        onPointerDown={(e) => {
          if (e.pointerType !== 'mouse') return;
          const el = scrollRef.current;
          if (!el) return;
          dragScrollRef.current = {
            active: true,
            startX: e.clientX,
            startScrollLeft: el.scrollLeft,
            moved: false,
          };
        }}
        onPointerMove={(e) => {
          if (!dragScrollRef.current.active || e.pointerType !== 'mouse') return;
          const el = scrollRef.current;
          if (!el) return;
          const dx = e.clientX - dragScrollRef.current.startX;
          if (Math.abs(dx) > 4) dragScrollRef.current.moved = true;
          el.scrollLeft = dragScrollRef.current.startScrollLeft - dx;
        }}
        onPointerUp={() => {
          dragScrollRef.current.active = false;
        }}
        onPointerCancel={() => {
          dragScrollRef.current.active = false;
        }}
        className="no-scrollbar"
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
          overflowX: 'auto',
          overflowY: 'hidden',
          scrollSnapType: 'x mandatory',
          WebkitOverflowScrolling: 'touch',
          touchAction: 'pan-x',
          userSelect: 'none',
          cursor: 'grab',
          zIndex: 1,
        }}
      >
        <div
          style={{
            position: 'relative',
            width: `${totalTrackWidth}px`,
            height: `${effectiveHeight}px`,
            display: 'flex',
            alignItems: 'stretch',
            paddingLeft: `${sidePad}px`,
            paddingRight: `${sidePad}px`,
            boxSizing: 'border-box',
          }}
        >
          {/* Snap columns + tap-to-center hit areas */}
          {points.map((pt, idx) => (
            <label
              key={`snap-${pt.key}`}
              htmlFor={hapticsEnabled ? IOS_HAPTIC_SWITCH_ID : undefined}
              role="button"
              tabIndex={0}
              aria-label={`Inspect ${pt.label}`}
              onClick={() => {
                if (dragScrollRef.current.moved) return;
                triggerNativeHaptic('light', hapticsEnabled, { skipIosSwitch: true });
                scrollToIndex(idx);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  triggerNativeHaptic('light', hapticsEnabled);
                  scrollToIndex(idx);
                }
              }}
              style={{
                display: 'block',
                width: `${COL_WIDTH}px`,
                height: `${effectiveHeight}px`,
                flexShrink: 0,
                scrollSnapAlign: 'center',
                cursor: 'pointer',
                userSelect: 'none',
                WebkitUserSelect: 'none',
                WebkitTouchCallout: 'none',
              }}
            />
          ))}

          {/* Foreground SVG: Vertical Gridlines, Polylines, Hollow/Filled Dots, Labels */}
          <svg
            width={totalTrackWidth}
            height={effectiveHeight}
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              pointerEvents: 'none',
              overflow: 'visible',
            }}
          >
            {showGrid &&
              points.map((pt, idx) => (
                <line
                  key={`vg-${pt.key}`}
                  x1={xForIndex(idx)}
                  y1={0}
                  x2={xForIndex(idx)}
                  y2={plotBottom + 8}
                  stroke="var(--fold-chart-grid)"
                  strokeOpacity="1"
                  strokeWidth="1.75"
                />
              ))}

            {activeSeries.map((s) => {
              const polylinePts = points
                .map((pt, idx) => `${xForIndex(idx)},${toY(pt[s.key] || 0)}`)
                .join(' ');
              return (
                <g key={s.key}>
                  {points.length > 1 && (
                    <polyline
                      fill="none"
                      stroke={s.color}
                      strokeWidth="3.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={polylinePts}
                    />
                  )}
                  {points.map((pt, idx) => {
                    const isActive = idx === safeIdx;
                    const cy = toY(pt[s.key] || 0);
                    return (
                      <circle
                        key={`${s.key}-${pt.key}`}
                        cx={xForIndex(idx)}
                        cy={cy}
                        r={isActive ? 7 : 6.4}
                        fill={isActive ? s.color : 'var(--bg-app)'}
                        stroke={s.color}
                        strokeWidth="3.6"
                      />
                    );
                  })}
                </g>
              );
            })}

            {points.map((pt, idx) => {
              const isActive = idx === safeIdx;
              const x = xForIndex(idx);
              return (
                <g key={`lbl-${pt.key}`}>
                  <text
                    x={x}
                    y={plotBottom + 26}
                    textAnchor="middle"
                    fontSize="13.5"
                    fill={isActive ? 'var(--text-primary)' : 'var(--text-secondary)'}
                    fontWeight={isActive ? '700' : '500'}
                  >
                    {pt.label}
                  </text>
                  {showAxisSubLabel && pt.subLabel && (
                    <text
                      x={x}
                      y={plotBottom + 40}
                      textAnchor="middle"
                      fontSize="9.5"
                      fill="var(--text-muted)"
                      fontWeight="600"
                      opacity="0.7"
                    >
                      {pt.subLabel}
                    </text>
                  )}
                </g>
              );
            })}

            {trailingHint && points.length > 0 && (
              <g>
                <text
                  x={xForIndex(points.length - 1) + COL_WIDTH * 1.45}
                  y={plotBottom + 26}
                  textAnchor="middle"
                  fontSize="11.5"
                  fill="var(--text-muted)"
                  fontWeight="600"
                  opacity="0.72"
                >
                  {trailingHint.title}
                </text>
                <text
                  x={xForIndex(points.length - 1) + COL_WIDTH * 1.45}
                  y={plotBottom + 40}
                  textAnchor="middle"
                  fontSize="9.5"
                  fill="var(--text-muted)"
                  fontWeight="600"
                  opacity="0.58"
                >
                  {trailingHint.subtitle}
                </text>
              </g>
            )}
          </svg>
        </div>
      </div>

      {/* Stationary Center Vertical Crosshair Line + Anchor Dot */}
      <svg
        width="18"
        height={plotBottom + 10}
        viewBox={`0 0 18 ${plotBottom + 10}`}
        style={{
          position: 'absolute',
          left: '50%',
          top: '-6px',
          transform: 'translateX(-50%)',
          pointerEvents: 'none',
          zIndex: 4,
          overflow: 'visible',
        }}
      >
        <line
          x1="9"
          y1="7"
          x2="9"
          y2={plotBottom + 8}
          stroke="var(--fold-chart-indicator)"
          strokeOpacity="0.9"
          strokeWidth="1.9"
        />
        <circle
          cx="9"
          cy="6"
          r="5.6"
          fill="var(--fold-chart-indicator)"
          stroke="var(--bg-card)"
          strokeWidth="2.6"
        />
      </svg>
    </div>
  );
};

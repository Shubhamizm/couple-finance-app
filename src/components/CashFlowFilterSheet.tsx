import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, RotateCcw } from 'lucide-react';
import {
  createDefaultCashFlowPeriod,
  getPresetRange,
  type CashFlowFilterMode,
  type CashFlowPeriodFilter,
  type CashFlowPreset,
} from '../utils/cashFlowHelpers';
import { isHapticEnabled, triggerNativeHaptic } from '../utils/nativeHaptics';

interface CashFlowFilterSheetProps {
  open: boolean;
  period: CashFlowPeriodFilter;
  availableYears: number[];
  onClose: () => void;
  onApply: (next: CashFlowPeriodFilter) => void;
}

const MONTH_LABELS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

const PRESET_OPTIONS: Array<{ id: CashFlowPreset; label: string }> = [
  { id: 'this_week', label: 'This week' },
  { id: 'last_week', label: 'Last week' },
  { id: 'this_month', label: 'This month' },
  { id: 'last_month', label: 'Last month' },
  { id: 'this_quarter', label: 'This quarter' },
  { id: 'last_quarter', label: 'Last quarter' },
  { id: 'this_year', label: 'This year' },
  { id: 'last_year', label: 'Last year' },
  { id: 'this_fy', label: 'This Financial Year' },
  { id: 'last_fy', label: 'Last Financial Year' },
  { id: 'all_time', label: 'All time' },
];

export const CashFlowFilterSheet: React.FC<CashFlowFilterSheetProps> = ({
  open,
  period,
  availableYears,
  onClose,
  onApply,
}) => {
  const [draft, setDraft] = useState<CashFlowPeriodFilter>(period);
  const [wasOpen, setWasOpen] = useState(open);

  if (open && !wasOpen) {
    setDraft(period);
    setWasOpen(true);
  } else if (!open && wasOpen) {
    setWasOpen(false);
  }

  if (!open) return null;

  const years = availableYears.length > 0 ? availableYears : [new Date().getFullYear()];
  const setMode = (mode: CashFlowFilterMode) => {
    triggerNativeHaptic('light', isHapticEnabled());
    setDraft((prev) => ({ ...prev, mode }));
  };

  const formatShortDate = (iso: string) => {
    const d = new Date(`${iso}T00:00:00`);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: '2-digit' }).replace(/ (\d{2})$/, " '$1");
  };

  return createPortal(
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1300,
        background: 'rgba(15, 23, 42, 0.36)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'flex-end',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: 'var(--bg-card)',
          borderTopLeftRadius: '28px',
          borderTopRightRadius: '28px',
          padding: '0.85rem 1.1rem calc(1.35rem + env(safe-area-inset-bottom, 0px))',
          boxShadow: '0 -12px 40px rgba(15, 23, 42, 0.14)',
          display: 'flex',
          flexDirection: 'column',
          gap: '1.1rem',
          maxHeight: '82dvh',
          overflowY: 'auto',
        }}
      >
        {/* Header: Reset | Filter | Apply */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <button
            type="button"
            onClick={() => {
              triggerNativeHaptic('light', isHapticEnabled());
              setDraft(createDefaultCashFlowPeriod());
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              padding: '0.45rem 0.85rem',
              borderRadius: '999px',
              border: 'none',
              background: 'var(--fold-navy-btn)',
              color: 'var(--fold-navy-btn-text)',
              fontSize: '0.72rem',
              fontWeight: 800,
              letterSpacing: '0.04em',
              cursor: 'pointer',
            }}
          >
            <RotateCcw size={13} strokeWidth={2.5} />
            RESET
          </button>

          <span style={{ fontSize: '0.98rem', fontWeight: 700, color: 'var(--text-primary)' }}>
            Filter
          </span>

          <button
            type="button"
            aria-label="Apply filter"
            onClick={() => {
              triggerNativeHaptic('medium', isHapticEnabled());
              onApply(draft);
              onClose();
            }}
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '999px',
              border: 'none',
              background: 'transparent',
              color: '#16a34a',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            <Check size={22} strokeWidth={2.6} />
          </button>
        </div>

        {/* Mode Selector: Range | Month | Year */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-around', padding: '0 0.5rem' }}>
          {(['range', 'month', 'year'] as const).map((m) => {
            const active = draft.mode === m;
            return (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                style={{
                  border: 'none',
                  background: 'transparent',
                  padding: '0.25rem 0.5rem',
                  fontSize: active ? '1.15rem' : '0.98rem',
                  fontWeight: active ? 800 : 600,
                  color: active ? 'var(--text-primary)' : 'var(--text-muted)',
                  opacity: active ? 1 : 0.65,
                  cursor: 'pointer',
                  textTransform: 'capitalize',
                }}
              >
                {m}
              </button>
            );
          })}
        </div>

        {/* Range Mode */}
        {draft.mode === 'range' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.65rem' }}>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                <span style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-muted)', textAlign: 'center' }}>
                  {formatShortDate(draft.startDate)}
                </span>
                <input
                  type="date"
                  value={draft.startDate}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      startDate: e.target.value,
                      preset: undefined,
                    }))
                  }
                  style={{
                    width: '100%',
                    padding: '0.65rem 0.7rem',
                    borderRadius: '12px',
                    border: '1px solid var(--border-color)',
                    background: 'var(--bg-well)',
                    color: 'var(--text-primary)',
                    fontWeight: 700,
                    fontSize: '0.84rem',
                  }}
                />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                <span style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-muted)', textAlign: 'center' }}>
                  {formatShortDate(draft.endDate)}
                </span>
                <input
                  type="date"
                  value={draft.endDate}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      endDate: e.target.value,
                      preset: undefined,
                    }))
                  }
                  style={{
                    width: '100%',
                    padding: '0.65rem 0.7rem',
                    borderRadius: '12px',
                    border: '1px solid var(--border-color)',
                    background: 'var(--bg-well)',
                    color: 'var(--text-primary)',
                    fontWeight: 700,
                    fontSize: '0.84rem',
                  }}
                />
              </label>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted)', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.4rem' }}>
                Presets
              </span>
              {PRESET_OPTIONS.map((p) => {
                const selected = draft.preset === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      triggerNativeHaptic('light', isHapticEnabled());
                      const next = getPresetRange(p.id);
                      setDraft({
                        mode: 'range',
                        ...next,
                        preset: p.id,
                      });
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      width: '100%',
                      padding: '0.85rem 0.95rem',
                      borderRadius: '14px',
                      border: selected ? '1.5px solid var(--fold-navy-btn)' : '1px solid var(--border-color)',
                      background: selected ? 'var(--bg-well)' : 'var(--bg-card)',
                      color: 'var(--text-primary)',
                      fontSize: '0.9rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    <span>{p.label}</span>
                    <span
                      style={{
                        width: '18px',
                        height: '18px',
                        borderRadius: '999px',
                        border: selected ? '5px solid var(--fold-navy-btn)' : '1.5px solid var(--border-color)',
                        boxSizing: 'border-box',
                      }}
                    />
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Month Mode */}
        {draft.mode === 'month' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
            <div style={{ display: 'flex', alignItems: 'center' }}>
              <label
                style={{
                  position: 'relative',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.25rem',
                  padding: '0.35rem 0.75rem',
                  borderRadius: '999px',
                  background: 'var(--bg-well)',
                  fontSize: '0.82rem',
                  fontWeight: 800,
                  color: 'var(--text-primary)',
                }}
              >
                <select
                  value={draft.year}
                  onChange={(e) => {
                    const nextYear = Number(e.target.value);
                    const mPart = draft.month.split('-')[1] || '01';
                    setDraft((prev) => ({ ...prev, year: nextYear, month: `${nextYear}-${mPart}` }));
                  }}
                  style={{
                    appearance: 'none',
                    border: 'none',
                    background: 'transparent',
                    color: 'inherit',
                    fontWeight: 'inherit',
                    fontSize: 'inherit',
                    paddingRight: '1.1rem',
                    cursor: 'pointer',
                  }}
                >
                  {years.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
                <ChevronDown size={14} style={{ position: 'absolute', right: '0.55rem', pointerEvents: 'none' }} />
              </label>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '0.6rem' }}>
              {MONTH_LABELS.map((lbl, idx) => {
                const value = `${draft.year}-${String(idx + 1).padStart(2, '0')}`;
                const active = draft.month === value;
                return (
                  <button
                    key={lbl}
                    type="button"
                    onClick={() => {
                      triggerNativeHaptic('light', isHapticEnabled());
                      setDraft((prev) => ({ ...prev, month: value }));
                    }}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.15rem',
                      padding: '0.85rem 0.25rem',
                      borderRadius: '14px',
                      border: active ? '1px solid var(--fold-navy-btn)' : '1px solid var(--border-color)',
                      background: active ? 'var(--fold-navy-btn)' : 'var(--bg-well)',
                      color: active ? 'var(--fold-navy-btn-text)' : 'var(--text-primary)',
                      cursor: 'pointer',
                    }}
                  >
                    <span style={{ fontSize: '0.82rem', fontWeight: 800, letterSpacing: '0.03em' }}>
                      {lbl}
                    </span>
                    <span style={{ fontSize: '0.66rem', fontWeight: 600, opacity: active ? 0.8 : 0.55 }}>
                      {draft.year}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Year Mode */}
        {draft.mode === 'year' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '0.65rem' }}>
            {years.map((y) => {
              const active = draft.year === y;
              return (
                <button
                  key={y}
                  type="button"
                  onClick={() => {
                    triggerNativeHaptic('light', isHapticEnabled());
                    setDraft((prev) => ({
                      ...prev,
                      year: y,
                      startDate: `${y}-01-01`,
                      endDate: `${y}-12-31`,
                    }));
                  }}
                  style={{
                    padding: '1rem 0.5rem',
                    borderRadius: '14px',
                    border: active ? '1px solid var(--fold-navy-btn)' : '1px solid var(--border-color)',
                    background: active ? 'var(--fold-navy-btn)' : 'var(--bg-well)',
                    color: active ? 'var(--fold-navy-btn-text)' : 'var(--text-primary)',
                    fontSize: '0.96rem',
                    fontWeight: 800,
                    cursor: 'pointer',
                  }}
                >
                  {y}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};

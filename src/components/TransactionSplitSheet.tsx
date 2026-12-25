import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, X } from 'lucide-react';
import type { Expense, Household, OwnershipType, SplitMethod, VisibilityType } from '../types';
import { isHapticEnabled, triggerNativeHaptic } from '../utils/nativeHaptics';

interface TransactionSplitSheetProps {
  open: boolean;
  expense: Expense;
  household: Household;
  currentUser: 'A' | 'B';
  onClose: () => void;
  onSave: (patch: Partial<Omit<Expense, 'id'>>) => void;
}

const SPLIT_METHODS: Array<{ id: SplitMethod; label: string }> = [
  { id: 'equal', label: '50 / 50' },
  { id: 'income', label: 'Income' },
  { id: 'percentage', label: 'Percent' },
  { id: 'exact', label: 'Exact' },
  { id: 'none', label: 'No split' },
];

export const TransactionSplitSheet: React.FC<TransactionSplitSheetProps> = ({
  open,
  expense,
  household,
  currentUser,
  onClose,
  onSave,
}) => {
  const partnerRole: 'A' | 'B' = currentUser === 'A' ? 'B' : 'A';
  const partnerName = currentUser === 'A' ? household.nameB || 'Partner' : household.nameA || 'Partner';
  const currency = household.currency || '₹';

  const [paidBy, setPaidBy] = useState<'A' | 'B'>(expense.paidBy);
  const [ownership, setOwnership] = useState<OwnershipType>(expense.ownership);
  const [visibility, setVisibility] = useState<VisibilityType>(expense.visibility);
  const [splitMethod, setSplitMethod] = useState<SplitMethod>(expense.splitMethod || 'equal');
  const [pctA, setPctA] = useState<number>(
    expense.splitMethod === 'percentage' && expense.splitDetails?.A !== undefined
      ? expense.splitDetails.A
      : 50
  );
  const [exactA, setExactA] = useState<number>(
    expense.splitMethod === 'exact' && expense.splitDetails?.A !== undefined
      ? expense.splitDetails.A
      : Math.round((expense.amount / 2) * 100) / 100
  );
  const [wasOpen, setWasOpen] = useState(open);

  if (open && !wasOpen) {
    setPaidBy(expense.paidBy);
    setOwnership(expense.ownership);
    setVisibility(expense.visibility);
    setSplitMethod(expense.splitMethod || 'equal');
    setPctA(
      expense.splitMethod === 'percentage' && expense.splitDetails?.A !== undefined
        ? expense.splitDetails.A
        : 50
    );
    setExactA(
      expense.splitMethod === 'exact' && expense.splitDetails?.A !== undefined
        ? expense.splitDetails.A
        : Math.round((expense.amount / 2) * 100) / 100
    );
    setWasOpen(true);
  } else if (!open && wasOpen) {
    setWasOpen(false);
  }

  if (!open) return null;

  const hapticsEnabled = isHapticEnabled();
  const totalAmount = expense.amount;
  const totalIncome = (household.incomeA || 0) + (household.incomeB || 0);
  const clampedPctA = Math.max(0, Math.min(100, Number.isFinite(pctA) ? pctA : 50));
  const clampedPctB = Math.max(0, Math.round((100 - clampedPctA) * 100) / 100);
  const clampedExactA = Math.max(0, Math.min(totalAmount, Number.isFinite(exactA) ? exactA : 0));
  const clampedExactB = Math.max(0, Math.round((totalAmount - clampedExactA) * 100) / 100);

  const previewShareA = (() => {
    if (ownership === 'mine') return paidBy === 'A' ? totalAmount : 0;
    if (ownership === 'partner') return paidBy === 'A' ? totalAmount : 0;
    if (splitMethod === 'equal') return totalAmount / 2;
    if (splitMethod === 'income') {
      return totalIncome > 0 ? (totalAmount * (household.incomeA || 0)) / totalIncome : totalAmount / 2;
    }
    if (splitMethod === 'percentage') return (totalAmount * clampedPctA) / 100;
    if (splitMethod === 'exact') return clampedExactA;
    return paidBy === 'A' ? totalAmount : 0;
  })();

  const previewShareB = Math.max(0, totalAmount - previewShareA);
  const myPreview = currentUser === 'A' ? previewShareA : previewShareB;
  const partnerPreview = currentUser === 'A' ? previewShareB : previewShareA;

  const handleSave = () => {
    let nextSplitDetails = { A: 50, B: 50 };
    if (ownership !== 'ours' || splitMethod === 'none') {
      nextSplitDetails = {
        A: paidBy === 'A' ? totalAmount : 0,
        B: paidBy === 'B' ? totalAmount : 0,
      };
    } else if (splitMethod === 'income') {
      nextSplitDetails = { A: household.incomeA || 50, B: household.incomeB || 50 };
    } else if (splitMethod === 'percentage') {
      nextSplitDetails = { A: clampedPctA, B: clampedPctB };
    } else if (splitMethod === 'exact') {
      nextSplitDetails = { A: clampedExactA, B: clampedExactB };
    } else {
      nextSplitDetails = { A: 50, B: 50 };
    }

    triggerNativeHaptic('medium', hapticsEnabled);
    onSave({
      paidBy,
      ownership,
      visibility: ownership === 'ours' ? 'shared' : ownership === 'partner' ? 'gift' : visibility === 'shared' ? 'private' : visibility,
      splitMethod: ownership === 'ours' ? splitMethod : 'none',
      splitDetails: nextSplitDetails,
    });
    onClose();
  };

  return createPortal(
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1400,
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
          padding: '0.85rem 1.15rem calc(1.35rem + env(safe-area-inset-bottom, 0px))',
          boxShadow: '0 -12px 40px rgba(15, 23, 42, 0.14)',
          display: 'flex',
          flexDirection: 'column',
          gap: '1rem',
          maxHeight: '86dvh',
          overflowY: 'auto',
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close split sheet"
            style={{
              width: '34px',
              height: '34px',
              borderRadius: '999px',
              border: 'none',
              background: 'var(--bg-well)',
              color: 'var(--text-primary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            <X size={16} />
          </button>
          <span style={{ fontSize: '0.98rem', fontWeight: 800, color: 'var(--text-primary)' }}>
            Split &amp; Type
          </span>
          <button
            type="button"
            onClick={handleSave}
            aria-label="Save split changes"
            style={{
              width: '34px',
              height: '34px',
              borderRadius: '999px',
              border: 'none',
              background: '#0f2544',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            <Check size={17} strokeWidth={2.5} />
          </button>
        </div>

        {/* Paid by */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
          <span style={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-muted)' }}>
            Paid by
          </span>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.45rem' }}>
            {(
              [
                { role: currentUser, label: 'You' },
                { role: partnerRole, label: partnerName },
              ] as const
            ).map((opt) => {
              const active = paidBy === opt.role;
              return (
                <button
                  key={opt.role}
                  type="button"
                  onClick={() => {
                    triggerNativeHaptic('light', hapticsEnabled);
                    setPaidBy(opt.role);
                  }}
                  style={{
                    padding: '0.68rem 0.75rem',
                    borderRadius: '14px',
                    border: 'none',
                    background: active ? '#0f2544' : 'var(--bg-well)',
                    color: active ? '#ffffff' : 'var(--text-primary)',
                    fontSize: '0.86rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Type / Ownership */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
          <span style={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-muted)' }}>
            Type
          </span>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.45rem' }}>
            {(
              [
                { id: 'ours', label: 'Ours', vis: 'shared' },
                { id: 'mine', label: 'Personal', vis: 'private' },
                { id: 'partner', label: 'Gift', vis: 'gift' },
              ] as const
            ).map((opt) => {
              const active = ownership === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    triggerNativeHaptic('light', hapticsEnabled);
                    setOwnership(opt.id);
                    setVisibility(opt.vis);
                    if (opt.id !== 'ours') setSplitMethod('none');
                    else if (splitMethod === 'none') setSplitMethod('equal');
                  }}
                  style={{
                    padding: '0.68rem 0.5rem',
                    borderRadius: '14px',
                    border: 'none',
                    background: active ? '#0f2544' : 'var(--bg-well)',
                    color: active ? '#ffffff' : 'var(--text-primary)',
                    fontSize: '0.84rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Split Method (when Ours) */}
        {ownership === 'ours' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
            <span style={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-muted)' }}>
              Split method
            </span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.42rem' }}>
              {SPLIT_METHODS.map((m) => {
                const active = splitMethod === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      triggerNativeHaptic('light', hapticsEnabled);
                      setSplitMethod(m.id);
                    }}
                    style={{
                      padding: '0.52rem 0.85rem',
                      borderRadius: '999px',
                      border: 'none',
                      background: active ? '#0f2544' : 'var(--bg-well)',
                      color: active ? '#ffffff' : 'var(--text-primary)',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>

            {splitMethod === 'percentage' && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem', marginTop: '0.25rem' }}>
                <label style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                  <span style={{ fontSize: '0.74rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                    {currentUser === 'A' ? 'Your %' : `${partnerName} %`}
                  </span>
                  <input
                    type="number"
                    inputMode="decimal"
                    min={0}
                    max={100}
                    value={clampedPctA}
                    onChange={(e) => setPctA(parseFloat(e.target.value) || 0)}
                    className="tabular"
                    style={{
                      padding: '0.62rem 0.75rem',
                      borderRadius: '12px',
                      border: '1px solid var(--border-color)',
                      background: 'var(--bg-well)',
                      color: 'var(--text-primary)',
                      fontWeight: 700,
                      fontSize: '0.92rem',
                    }}
                  />
                </label>
                <label style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                  <span style={{ fontSize: '0.74rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                    {currentUser === 'B' ? 'Your %' : `${partnerName} %`}
                  </span>
                  <input
                    type="number"
                    inputMode="decimal"
                    min={0}
                    max={100}
                    value={clampedPctB}
                    onChange={(e) => setPctA(100 - (parseFloat(e.target.value) || 0))}
                    className="tabular"
                    style={{
                      padding: '0.62rem 0.75rem',
                      borderRadius: '12px',
                      border: '1px solid var(--border-color)',
                      background: 'var(--bg-well)',
                      color: 'var(--text-primary)',
                      fontWeight: 700,
                      fontSize: '0.92rem',
                    }}
                  />
                </label>
              </div>
            )}

            {splitMethod === 'exact' && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem', marginTop: '0.25rem' }}>
                <label style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                  <span style={{ fontSize: '0.74rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                    {currentUser === 'A' ? 'Your amount' : `${partnerName} amount`}
                  </span>
                  <input
                    type="number"
                    inputMode="decimal"
                    min={0}
                    max={totalAmount}
                    value={clampedExactA}
                    onChange={(e) => setExactA(parseFloat(e.target.value) || 0)}
                    className="tabular"
                    style={{
                      padding: '0.62rem 0.75rem',
                      borderRadius: '12px',
                      border: '1px solid var(--border-color)',
                      background: 'var(--bg-well)',
                      color: 'var(--text-primary)',
                      fontWeight: 700,
                      fontSize: '0.92rem',
                    }}
                  />
                </label>
                <label style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                  <span style={{ fontSize: '0.74rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                    {currentUser === 'B' ? 'Your amount' : `${partnerName} amount`}
                  </span>
                  <input
                    type="number"
                    inputMode="decimal"
                    min={0}
                    max={totalAmount}
                    value={clampedExactB}
                    onChange={(e) => setExactA(totalAmount - (parseFloat(e.target.value) || 0))}
                    className="tabular"
                    style={{
                      padding: '0.62rem 0.75rem',
                      borderRadius: '12px',
                      border: '1px solid var(--border-color)',
                      background: 'var(--bg-well)',
                      color: 'var(--text-primary)',
                      fontWeight: 700,
                      fontSize: '0.92rem',
                    }}
                  />
                </label>
              </div>
            )}
          </div>
        )}

        {/* Live Share Summary */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '0.75rem 0.9rem',
            borderRadius: '14px',
            background: 'var(--bg-well)',
            fontSize: '0.82rem',
            fontWeight: 700,
            color: 'var(--text-primary)',
          }}
          className="tabular"
        >
          <span>You: {currency}{Math.round(myPreview).toLocaleString('en-IN')}</span>
          <span>{partnerName}: {currency}{Math.round(partnerPreview).toLocaleString('en-IN')}</span>
        </div>

        <button
          type="button"
          onClick={handleSave}
          style={{
            width: '100%',
            padding: '0.82rem',
            borderRadius: '999px',
            border: 'none',
            background: '#0f2544',
            color: '#ffffff',
            fontSize: '0.9rem',
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          Save Split &amp; Type
        </button>
      </div>
    </div>,
    document.body
  );
};

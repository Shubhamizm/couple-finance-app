import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Edit2,
  Paperclip,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { CategoryIcon, resolveItemIcon, useApp } from '../context/AppContext';
import { getCurrencySymbol } from '../constants/appConfig';
import { triggerNativeHaptic } from '../utils/nativeHaptics';
import { useSwipeToDismiss } from '../utils/useSwipeToDismiss';
import { buildFrequencyMap, sortByFrequency } from '../utils/pickerHelpers';
import { getExpenseSplitLabel, getExpenseUserShareDetails } from '../utils/expenseSplitHelpers';
import type { Expense } from '../types';
import { FoldAmount } from './FoldAmount';
import { FoldPickerSheet, type FoldPickerItem } from './FoldPickerSheet';

export interface TransactionDetailSheetProps {
  expense: Expense | null;
  onClose: () => void;
  hasPrev?: boolean;
  hasNext?: boolean;
  onPrev?: () => void;
  onNext?: () => void;
  onEditExpense?: (id: string) => void;
  onPreviewReceipt?: (url: string, title: string) => void;
  portalTarget?: Element | null;
}

/**
 * Fold-style Read-First Transaction Detail bottom sheet with inline editing for
 * Category, Space, Labels, and Notes, preserving `[< >]` review flow.
 */
export const TransactionDetailSheet: React.FC<TransactionDetailSheetProps> = ({
  expense,
  onClose,
  hasPrev = false,
  hasNext = false,
  onPrev,
  onNext,
  onEditExpense,
  onPreviewReceipt,
  portalTarget,
}) => {
  const {
    currentUser,
    household,
    expenses,
    buckets,
    categories,
    accounts,
    profile,
    editExpense,
    deleteExpense,
    formatMoney,
    formatDate,
    showConfirm,
  } = useApp();

  const [pickerMode, setPickerMode] = useState<'category' | 'space' | null>(null);
  const [isEditingTags, setIsEditingTags] = useState(false);
  const { dragHandlers, dragStyle } = useSwipeToDismiss({ isOpen: !!expense, onClose });
  const [tagInput, setTagInput] = useState('');
  const [isEditingNotes, setIsEditingNotes] = useState(false);
  const [noteDraft, setNoteDraft] = useState('');

  // Reset inline editors cleanly when switching transactions with [< >] or closing
  useEffect(() => {
    setPickerMode(null);
    setIsEditingTags(false);
    setTagInput('');
    setIsEditingNotes(false);
    setNoteDraft('');
  }, [expense?.id]);

  if (!expense) return null;

  const isSolo = profile?.status === 'solo';
  const partnerName = currentUser === 'A' ? household.nameB : household.nameA;
  const cSign = household.currency || '₹';

  const catObj = categories.find((c) => c.id === expense.category);
  const catName = catObj?.name || 'Other';
  const catIcon = catObj?.icon || '💳';
  const bucketObj = buckets.find((b) => b.id === expense.bucketId);
  const accountObj = expense.accountId ? accounts.find((a) => a.id === expense.accountId) : null;
  const payerName = expense.paidBy === currentUser ? 'You' : partnerName;
  const { hasSplit, userShare } = getExpenseUserShareDetails(expense, household, currentUser, isSolo);
  const splitLabel = getExpenseSplitLabel(expense, currentUser, cSign);

  const saveExpensePatch = (patch: Partial<Omit<Expense, 'id'>>) => {
    const { id: _id, ...rest } = expense;
    editExpense(expense.id, { ...rest, ...patch });
    triggerNativeHaptic('light');
  };

  // Inline tag helpers
  const activeTags = expense.tags || [];
  const normalizeTag = (raw: string) => raw.trim().toLowerCase().replace(/^#+/, '').replace(/,/g, '');

  const addTagValue = (raw: string) => {
    const cleaned = normalizeTag(raw);
    if (!cleaned || activeTags.includes(cleaned)) return false;
    saveExpensePatch({ tags: [...activeTags, cleaned] });
    return true;
  };

  const removeTagValue = (tagToRemove: string) => {
    saveExpensePatch({ tags: activeTags.filter((t) => t !== tagToRemove) });
  };

  const commitTagsAndClose = () => {
    const cleaned = normalizeTag(tagInput);
    if (cleaned && !activeTags.includes(cleaned)) {
      saveExpensePatch({ tags: [...activeTags, cleaned] });
    }
    setTagInput('');
    setIsEditingTags(false);
  };

  const handleTagInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ' ' || e.key === ',') {
      e.preventDefault();
      if (tagInput.trim()) {
        addTagValue(tagInput);
        setTagInput('');
      } else if (e.key === 'Enter') {
        setIsEditingTags(false);
      }
    } else if (e.key === 'Escape') {
      setTagInput('');
      setIsEditingTags(false);
    }
  };

  // Frequency-sorted tag suggestions for quick 1-tap tagging
  const tagCounts: Record<string, number> = {};
  for (const exp of expenses) {
    for (const tag of exp.tags || []) {
      if (tag) tagCounts[tag] = (tagCounts[tag] || 0) + 1;
    }
  }
  const suggestedTags = Object.keys(tagCounts)
    .filter((t) => !activeTags.includes(t))
    .sort((a, b) => (tagCounts[b] || 0) - (tagCounts[a] || 0))
    .slice(0, 6);

  // Notes save/cancel helpers
  const saveNotesInline = () => {
    const nextNotes = noteDraft.trim();
    if (nextNotes !== (expense.notes || '').trim()) {
      saveExpensePatch({ notes: nextNotes || undefined });
    }
    setIsEditingNotes(false);
  };

  // Inline picker options for Category & Space
  const filteredCategories = categories.filter((c) => !c.isArchived || c.id === expense.category);
  const catFreq = buildFrequencyMap(expenses, (e) => e.category);
  const categoryPickerItems: FoldPickerItem[] = sortByFrequency(
    filteredCategories,
    expense.category,
    catFreq,
  ).map((cat) => ({
    id: cat.id,
    label: cat.name,
    icon: cat.icon,
    keywords: cat.name,
  }));

  const eligibleSpaces = buckets.filter((b) => {
    if (b.status !== 'active' && b.id !== expense.bucketId) return false;
    if (expense.ownership === 'ours') {
      return b.type !== 'personal' || b.id === expense.bucketId;
    }
    return true;
  });
  const spaceFreq = buildFrequencyMap(expenses, (e) => e.bucketId);
  const spacePickerItems: FoldPickerItem[] = sortByFrequency(
    eligibleSpaces,
    expense.bucketId,
    spaceFreq,
  ).map((b) => ({
    id: b.id,
    label: b.name,
    icon: b.icon || '📂',
    subtitle: b.type === 'personal' ? 'Personal Space' : 'Shared Space',
    keywords: b.name,
  }));

  const content = (
    <>
      <div
        className="bottom-sheet-backdrop show"
        onClick={onClose}
        style={{ zIndex: 120 }}
      />
      <div
        className="bottom-sheet-panel show"
        {...dragHandlers}
        style={{ padding: '1rem 1.15rem 1.75rem 1.15rem', zIndex: 121, ...dragStyle }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bottom-sheet-grab" />

        {/* Signature Circular [✕] Transaction [‹ ›] Header */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '72px 1fr 72px',
            alignItems: 'center',
            gap: '0.4rem',
            marginBottom: '0.9rem',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
            <button
              type="button"
              onClick={onClose}
              className="fold-circle-close-btn"
              aria-label="Close transaction detail"
            >
              <X size={16} />
            </button>
          </div>

          <div className="fold-sheet-title-wrap">
            <h3 className="fold-sheet-title">Transaction</h3>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '0.3rem' }}>
            <button
              type="button"
              disabled={!hasPrev}
              onClick={() => {
                if (hasPrev && onPrev) {
                  triggerNativeHaptic('light');
                  onPrev();
                }
              }}
              className="fold-circle-close-btn"
              style={{ width: '32px', height: '32px', opacity: hasPrev ? 1 : 0.35, cursor: hasPrev ? 'pointer' : 'default' }}
              aria-label="Previous transaction"
            >
              <ChevronLeft size={15} />
            </button>
            <button
              type="button"
              disabled={!hasNext}
              onClick={() => {
                if (hasNext && onNext) {
                  triggerNativeHaptic('light');
                  onNext();
                }
              }}
              className="fold-circle-close-btn"
              style={{ width: '32px', height: '32px', opacity: hasNext ? 1 : 0.35, cursor: hasNext ? 'pointer' : 'default' }}
              aria-label="Next transaction"
            >
              <ChevronRight size={15} />
            </button>
          </div>
        </div>

        {/* Fold Read-First Hero Card (Amount + Inline Category Picker + From / On Footer) */}
        <div style={{ marginBottom: '0.75rem' }}>
          <div className="fold-inner-card" style={{ overflow: 'hidden' }}>
            <div
              style={{
                padding: '1.35rem 1rem 1.15rem 1rem',
                textAlign: 'center',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '0.55rem',
              }}
            >
              <FoldAmount
                value={expense.amount}
                sign={expense.isSettlement ? (expense.paidBy === currentUser ? '-' : '+') : '-'}
                fontSize="2.2rem"
                color="var(--text-primary)"
              />
              {expense.originalCurrency &&
                expense.originalCurrency !== (household.primaryCurrencyCode || 'INR') &&
                expense.originalAmount !== undefined && (
                  <div
                    className="tabular"
                    style={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--text-muted)', marginTop: '-0.2rem' }}
                  >
                    Original: {formatMoney(expense.originalAmount, undefined, getCurrencySymbol(expense.originalCurrency))}
                  </div>
                )}

              {expense.isSettlement ? (
                <div className="fold-tag-pill" style={{ padding: '0.32rem 0.8rem', fontSize: '0.74rem' }}>
                  <CategoryIcon icon={catIcon} size={14} color="var(--text-secondary)" />
                  <span>Settlement</span>
                </div>
              ) : (
                <button
                  type="button"
                  data-fold-picker-trigger="true"
                  onClick={() => {
                    triggerNativeHaptic('light');
                    setPickerMode('category');
                  }}
                  className="fold-tag-pill"
                  style={{ padding: '0.32rem 0.72rem 0.32rem 0.8rem', fontSize: '0.74rem', cursor: 'pointer' }}
                  title="Tap to change category"
                >
                  <CategoryIcon
                    icon={resolveItemIcon(expense, catIcon)}
                    size={14}
                    color="var(--text-secondary)"
                  />
                  <span>{catName}</span>
                  <ChevronDown size={12} style={{ color: 'var(--text-muted)', marginLeft: '0.05rem' }} />
                </button>
              )}

              <div style={{ fontSize: '0.94rem', fontWeight: 700, color: 'var(--text-primary)', marginTop: '0.05rem', lineHeight: 1.3 }}>
                {expense.title}
              </div>
            </div>

            {/* 2-Column Hairline-Divided From / On Footer */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', borderTop: '1px solid var(--fold-divider)' }}>
              <div style={{ padding: '0.75rem 0.95rem', borderRight: '1px solid var(--fold-divider)' }}>
                <div
                  style={{
                    fontSize: '0.68rem',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.05em',
                    color: 'var(--text-muted)',
                  }}
                >
                  {accountObj ? 'From' : 'Paid By'}
                </div>
                <div
                  style={{
                    fontSize: '0.84rem',
                    fontWeight: 700,
                    color: 'var(--text-primary)',
                    marginTop: '0.15rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.3rem',
                    minWidth: 0,
                  }}
                >
                  {accountObj ? (
                    <>
                      <CategoryIcon icon={accountObj.icon || '💳'} size={13} color="var(--text-secondary)" />
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {accountObj.name}
                      </span>
                    </>
                  ) : (
                    <span>{payerName}</span>
                  )}
                </div>
              </div>
              <div style={{ padding: '0.75rem 0.95rem' }}>
                <div
                  style={{
                    fontSize: '0.68rem',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.05em',
                    color: 'var(--text-muted)',
                  }}
                >
                  On
                </div>
                <div className="tabular" style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--text-primary)', marginTop: '0.15rem' }}>
                  {formatDate(expense.date)}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Grouped Details Card (Inline Space, Schedule, Split Breakdown, Type, Inline Labels, Receipt) */}
        <div style={{ marginBottom: '0.75rem' }}>
          <div className="fold-inner-card" style={{ padding: '0 0.95rem', overflow: 'hidden' }}>
            {/* Inline Space Row */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.72rem 0' }}>
              <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted)' }}>Space</span>
              {expense.isSettlement ? (
                <span
                  style={{
                    fontSize: '0.84rem',
                    fontWeight: 700,
                    color: 'var(--text-primary)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.32rem',
                  }}
                >
                  {bucketObj ? (
                    <>
                      <CategoryIcon icon={bucketObj.icon || '📂'} size={13} color="var(--text-secondary)" />
                      <span>{bucketObj.name}</span>
                    </>
                  ) : (
                    <span>General</span>
                  )}
                </span>
              ) : (
                <button
                  type="button"
                  data-fold-picker-trigger="true"
                  onClick={() => {
                    triggerNativeHaptic('light');
                    setPickerMode('space');
                  }}
                  style={{
                    background: 'none',
                    border: 'none',
                    padding: 0,
                    fontSize: '0.84rem',
                    fontWeight: 700,
                    color: 'var(--text-primary)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.32rem',
                    cursor: 'pointer',
                  }}
                  title="Tap to move to another space"
                >
                  {bucketObj ? (
                    <>
                      <CategoryIcon icon={bucketObj.icon || '📂'} size={13} color="var(--text-secondary)" />
                      <span>{bucketObj.name}</span>
                    </>
                  ) : (
                    <span>General</span>
                  )}
                  <ChevronRight size={13} style={{ color: 'var(--text-muted)' }} />
                </button>
              )}
            </div>

            {expense.isRecurring && (
              <div
                style={{
                  borderTop: '1px solid var(--fold-divider)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '0.72rem 0',
                }}
              >
                <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted)' }}>Schedule</span>
                <span style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                  {expense.recurringType === 'Subscription' ? 'Subscription' : 'Recurring Bill'}
                </span>
              </div>
            )}

            {!isSolo && (
              <>
                <div
                  style={{
                    borderTop: '1px solid var(--fold-divider)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    gap: '0.75rem',
                    padding: '0.72rem 0',
                  }}
                >
                  <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted)', flexShrink: 0 }}>
                    Split
                  </span>
                  <div style={{ textAlign: 'right' }}>
                    <div className="tabular" style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                      {expense.isSettlement
                        ? `${payerName} · Direct Settlement`
                        : `${payerName} paid · ${splitLabel}`}
                    </div>
                    {!expense.isSettlement && hasSplit && (
                      <div className="tabular" style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-muted)', marginTop: '0.15rem' }}>
                        You: {formatMoney(userShare)} · {partnerName}: {formatMoney(Math.max(0, expense.amount - userShare))}
                      </div>
                    )}
                  </div>
                </div>

                {!expense.isSettlement && (
                  <div
                    style={{
                      borderTop: '1px solid var(--fold-divider)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '0.75rem',
                      padding: '0.72rem 0',
                    }}
                  >
                    <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted)', flexShrink: 0 }}>
                      Type
                    </span>
                    <span style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                      {expense.ownership === 'ours'
                        ? 'Ours (Shared)'
                        : expense.ownership === 'mine'
                          ? 'Mine (Personal)'
                          : `Gift for ${partnerName}`}
                    </span>
                  </div>
                )}
              </>
            )}

            {/* Inline Labels Row */}
            <div style={{ borderTop: '1px solid var(--fold-divider)', padding: '0.72rem 0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.6rem' }}>
                <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted)', flexShrink: 0 }}>
                  Labels
                </span>

                {!isEditingTags ? (
                  activeTags.length > 0 ? (
                    <div style={{ display: 'flex', gap: '0.3rem', flexWrap: 'wrap', justifyContent: 'flex-end', alignItems: 'center' }}>
                      {activeTags.map((tag) => (
                        <span key={tag} className="fold-tag-pill" style={{ fontSize: '0.72rem', padding: '0.2rem 0.58rem' }}>
                          #{tag}
                        </span>
                      ))}
                      <button
                        type="button"
                        onClick={() => {
                          triggerNativeHaptic('light');
                          setIsEditingTags(true);
                        }}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.18rem',
                          background: 'var(--bg-well)',
                          border: '1px solid var(--border-color)',
                          borderRadius: '999px',
                          padding: '0.18rem 0.5rem',
                          fontSize: '0.7rem',
                          fontWeight: 700,
                          color: 'var(--text-secondary)',
                          cursor: 'pointer',
                        }}
                      >
                        <Plus size={11} />
                        <span>Edit</span>
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        triggerNativeHaptic('light');
                        setIsEditingTags(true);
                      }}
                      style={{
                        background: 'none',
                        border: 'none',
                        padding: 0,
                        fontSize: '0.76rem',
                        fontWeight: 600,
                        color: 'var(--text-muted)',
                        cursor: 'pointer',
                      }}
                    >
                      + Add labels
                    </button>
                  )
                ) : (
                  <button
                    type="button"
                    onClick={commitTagsAndClose}
                    style={{
                      background: 'none',
                      border: 'none',
                      padding: '0.1rem 0.2rem',
                      fontSize: '0.76rem',
                      fontWeight: 700,
                      color: 'var(--accent)',
                      cursor: 'pointer',
                    }}
                  >
                    Done
                  </button>
                )}
              </div>

              {isEditingTags && (
                <div style={{ marginTop: '0.55rem', display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      background: 'var(--bg-well)',
                      border: '1px solid var(--border-color)',
                      borderRadius: '10px',
                      padding: '0.38rem 0.65rem',
                    }}
                  >
                    <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)' }}>#</span>
                    <input
                      type="text"
                      autoFocus
                      value={tagInput}
                      onChange={(e) => setTagInput(e.target.value)}
                      onKeyDown={handleTagInputKeyDown}
                      placeholder="Type label & press Enter (e.g. zepto)"
                      style={{
                        flex: 1,
                        background: 'none',
                        border: 'none',
                        outline: 'none',
                        color: 'var(--text-primary)',
                        fontSize: '0.8rem',
                        fontWeight: 500,
                        fontFamily: 'var(--font-sans)',
                      }}
                    />
                    {tagInput.trim() && (
                      <button
                        type="button"
                        onClick={() => {
                          addTagValue(tagInput);
                          setTagInput('');
                        }}
                        aria-label="Add label"
                        style={{
                          width: '24px',
                          height: '24px',
                          borderRadius: '50%',
                          background: 'var(--fold-navy-btn)',
                          color: 'var(--fold-navy-btn-text)',
                          border: 'none',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                          cursor: 'pointer',
                        }}
                      >
                        <Plus size={13} />
                      </button>
                    )}
                  </div>

                  {activeTags.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem' }}>
                      {activeTags.map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => removeTagValue(tag)}
                          className="fold-tag-pill"
                          style={{
                            fontSize: '0.72rem',
                            padding: '0.22rem 0.55rem',
                            background: 'var(--accent-light)',
                            color: 'var(--accent)',
                            border: '1px solid var(--accent-border)',
                            cursor: 'pointer',
                          }}
                          title="Tap to remove label"
                        >
                          <span>#{tag}</span>
                          <X size={11} />
                        </button>
                      ))}
                    </div>
                  )}

                  {suggestedTags.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.66rem', fontWeight: 600, color: 'var(--text-muted)' }}>Quick:</span>
                      {suggestedTags.map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => addTagValue(tag)}
                          style={{
                            border: '1px solid var(--border-color)',
                            background: 'var(--bg-well)',
                            color: 'var(--text-secondary)',
                            fontSize: '0.68rem',
                            fontWeight: 600,
                            padding: '0.2rem 0.52rem',
                            borderRadius: '999px',
                            cursor: 'pointer',
                          }}
                        >
                          +{tag}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Receipt Row */}
            <div
              style={{
                borderTop: '1px solid var(--fold-divider)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '0.6rem',
                padding: '0.72rem 0',
              }}
            >
              <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted)', flexShrink: 0 }}>
                Receipt
              </span>
              {expense.receipt ? (
                <button
                  type="button"
                  className="fold-pill-slate"
                  style={{ padding: '0.28rem 0.72rem', fontSize: '0.73rem' }}
                  onClick={() => onPreviewReceipt?.(expense.receipt || '', expense.title)}
                >
                  <Paperclip size={12} />
                  <span>View Receipt</span>
                </button>
              ) : onEditExpense ? (
                <button
                  type="button"
                  onClick={() => {
                    const id = expense.id;
                    onClose();
                    onEditExpense(id);
                  }}
                  style={{
                    background: 'none',
                    border: 'none',
                    padding: 0,
                    fontSize: '0.76rem',
                    fontWeight: 600,
                    color: 'var(--text-muted)',
                    cursor: 'pointer',
                  }}
                >
                  + Attach receipt
                </button>
              ) : (
                <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>None</span>
              )}
            </div>
          </div>
        </div>

        {/* Inline Editable Notes Card */}
        <div
          className="fold-inner-card"
          onClick={() => {
            if (!isEditingNotes) {
              setNoteDraft(expense.notes || '');
              setIsEditingNotes(true);
            }
          }}
          style={{
            padding: '0.75rem 0.95rem',
            marginBottom: '0.85rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.35rem',
            cursor: isEditingNotes ? 'default' : 'pointer',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span
              style={{
                fontSize: '0.72rem',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
                color: 'var(--text-muted)',
              }}
            >
              Notes
            </span>
            {!isEditingNotes && (
              <span style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                {expense.notes ? 'Edit' : '+ Add'}
              </span>
            )}
          </div>

          {!isEditingNotes ? (
            expense.notes ? (
              <div style={{ fontSize: '0.82rem', color: 'var(--text-primary)', lineHeight: 1.45, whiteSpace: 'pre-wrap' }}>
                {expense.notes}
              </div>
            ) : (
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 500 }}>
                No notes added · Tap to add
              </div>
            )
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }} onClick={(e) => e.stopPropagation()}>
              <textarea
                autoFocus
                rows={3}
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                    e.preventDefault();
                    saveNotesInline();
                  } else if (e.key === 'Escape') {
                    setIsEditingNotes(false);
                  }
                }}
                placeholder="Add a note (e.g. order items, PNR, split context)..."
                style={{
                  width: '100%',
                  background: 'var(--bg-well)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '10px',
                  padding: '0.55rem 0.7rem',
                  color: 'var(--text-primary)',
                  fontSize: '0.82rem',
                  fontWeight: 500,
                  fontFamily: 'var(--font-sans)',
                  lineHeight: 1.45,
                  resize: 'none',
                  outline: 'none',
                }}
              />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.9rem', paddingTop: '0.1rem' }}>
                <button
                  type="button"
                  onClick={() => setIsEditingNotes(false)}
                  style={{
                    background: 'none',
                    border: 'none',
                    padding: '0.15rem 0.25rem',
                    fontSize: '0.76rem',
                    fontWeight: 600,
                    color: 'var(--text-muted)',
                    cursor: 'pointer',
                  }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={saveNotesInline}
                  style={{
                    background: 'none',
                    border: 'none',
                    padding: '0.15rem 0.25rem',
                    fontSize: '0.76rem',
                    fontWeight: 700,
                    color: 'var(--accent)',
                    cursor: 'pointer',
                  }}
                >
                  Save
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Sticky Thumb-Zone Actions */}
        <div className="fold-sheet-sticky-footer">
          {onEditExpense && (
            <button
              type="button"
              className="fold-pill-navy"
              style={{ flex: 1, justifyContent: 'center', padding: '0.72rem 1rem', fontSize: '0.82rem' }}
              onClick={() => {
                const id = expense.id;
                onClose();
                onEditExpense(id);
              }}
            >
              <Edit2 size={14} />
              <span>Edit Expense</span>
            </button>
          )}

          <button
            type="button"
            className="btn btn-secondary"
            style={{
              width: '42px',
              height: '42px',
              padding: 0,
              borderRadius: '50%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--semantic-negative)',
              borderColor: 'var(--semantic-negative-border)',
              background: 'var(--semantic-negative-bg)',
            }}
            onClick={async () => {
              const ok = await showConfirm(
                'Delete Transaction?',
                `Remove "${expense.title}" (${formatMoney(expense.amount)})?`,
                'Delete',
                'Cancel',
                true,
              );
              if (ok) {
                deleteExpense(expense.id);
                onClose();
              }
            }}
            aria-label="Delete transaction"
          >
            <Trash2 size={15} />
          </button>
        </div>
      </div>

      {/* Inline Category Picker */}
      <FoldPickerSheet
        isOpen={pickerMode === 'category'}
        onClose={() => setPickerMode(null)}
        title="Change Category"
        subtitle={`${filteredCategories.length} categories`}
        mode="grid"
        items={categoryPickerItems}
        selectedId={expense.category}
        onSelect={(id) => saveExpensePatch({ category: id })}
        searchPlaceholder="Search categories..."
      />

      {/* Inline Space Picker */}
      <FoldPickerSheet
        isOpen={pickerMode === 'space'}
        onClose={() => setPickerMode(null)}
        title="Move to Space"
        subtitle={`${eligibleSpaces.length} spaces`}
        mode="list"
        items={spacePickerItems}
        selectedId={expense.bucketId}
        onSelect={(id) => saveExpensePatch({ bucketId: id })}
        searchPlaceholder="Search spaces..."
      />
    </>
  );

  return portalTarget ? createPortal(content, portalTarget) : content;
};

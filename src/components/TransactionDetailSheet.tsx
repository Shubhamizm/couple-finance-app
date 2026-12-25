import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Folder,
  Loader2,
  Pencil,
  Plus,
  Repeat,
  Scale,
  Sparkles,
  StickyNote,
  Tag,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { CategoryIcon, resolveItemIcon, resolveAccountIcon, isBrandIconKey, useApp } from '../context/AppContext';
import { calculateExpenseReward } from '../utils/cardRewardEngine';
import { getCurrencySymbol } from '../constants/appConfig';
import { IOS_HAPTIC_SWITCH_ID, isHapticEnabled, triggerNativeHaptic } from '../utils/nativeHaptics';
import { buildFrequencyMap, sortByFrequency } from '../utils/pickerHelpers';
import { getExpenseSplitLabel, getExpenseUserShareDetails } from '../utils/expenseSplitHelpers';
import { readReceiptFileAsDataUrl, RECEIPT_ACCEPT } from '../utils/receiptHelpers';
import type { Expense } from '../types';
import { FoldAmount } from './FoldAmount';
import { FoldPickerSheet, type FoldPickerItem } from './FoldPickerSheet';
import { ReceiptPreviewModal } from './ReceiptPreviewModal';
import { TransactionSplitSheet } from './TransactionSplitSheet';

export const FoldReceiptIcon: React.FC<{ size?: number; style?: React.CSSProperties }> = ({ size = 14, style }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    style={style}
    aria-hidden="true"
  >
    <path d="M5 3.5h14A1.5 1.5 0 0 1 20.5 5v15.5l-2.8-1.9-2.8 1.9-2.9-1.9-2.9 1.9-2.8-1.9-2.8 1.9V5A1.5 1.5 0 0 1 5 3.5z" />
    <rect x="8.2" y="7" width="7.6" height="3" rx="0.8" />
    <line x1="8.2" y1="13" x2="15.8" y2="13" />
    <line x1="8.2" y1="16" x2="13" y2="16" />
  </svg>
);

export interface TransactionDetailSheetProps {
  expense: Expense | null;
  onClose: () => void;
  hasPrev?: boolean;
  hasNext?: boolean;
  onPrev?: () => void;
  onNext?: () => void;
  positionLabel?: string;
  onEditExpense?: (id: string) => void;
  onPreviewReceipt?: (url: string, title: string) => void;
  portalTarget?: Element | null;
}

/**
 * Fold-style Read-First full-screen Transaction Detail page with inline editing for
 * Category, Space, Labels, Notes, and Receipt, preserving `[< >]` review flow.
 */
export const TransactionDetailSheet: React.FC<TransactionDetailSheetProps> = ({
  expense,
  onClose,
  hasPrev = false,
  hasNext = false,
  onPrev,
  onNext,
  positionLabel,
  onEditExpense: _onEditExpense,
  onPreviewReceipt: _onPreviewReceipt,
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
    showAlert,
    showConfirm,
    isLocalMode,
    uploadReceipt,
  } = useApp();

  const [pickerMode, setPickerMode] = useState<'category' | 'space' | 'account' | null>(null);
  const [splitSheetOpen, setSplitSheetOpen] = useState(false);
  const [isEditingAmount, setIsEditingAmount] = useState(false);
  const [amountDraft, setAmountDraft] = useState('');
  const [isEditingTags, setIsEditingTags] = useState(false);
  const [tagInput, setTagInput] = useState('');
  const [isEditingNotes, setIsEditingNotes] = useState(false);
  const [noteDraft, setNoteDraft] = useState('');
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');
  const [previewReceiptOpen, setPreviewReceiptOpen] = useState(false);
  const [isUpdatingReceipt, setIsUpdatingReceipt] = useState(false);

  // Reset inline editors cleanly when switching transactions with [< >] or closing
  useEffect(() => {
    setPickerMode(null);
    setSplitSheetOpen(false);
    setIsEditingAmount(false);
    setAmountDraft('');
    setIsEditingTags(false);
    setTagInput('');
    setIsEditingNotes(false);
    setNoteDraft('');
    setIsEditingTitle(false);
    setTitleDraft('');
    setPreviewReceiptOpen(false);
    setIsUpdatingReceipt(false);
  }, [expense?.id]);

  if (!expense) return null;

  const isSolo = profile?.status === 'solo';
  const hapticsEnabled = isHapticEnabled();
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
  const expenseMonthPrefix = (expense.date || '').slice(0, 7);
  const expenseReward =
    accountObj && accountObj.type === 'credit' && !expense.isSettlement && expense.amount > 0
      ? calculateExpenseReward(
          {
            amount: expense.amount,
            title: expense.title,
            notes: expense.notes,
            categoryId: expense.category,
            categoryName: catName,
            parentCategoryId: catObj?.parentId,
            parentCategoryName: catObj?.parentId ? categories.find(c => c.id === catObj.parentId)?.name : undefined,
          },
          accountObj,
          expenses.filter(
            (e) =>
              e.id !== expense.id &&
              e.accountId === accountObj.id &&
              !e.isSettlement &&
              (e.date || '').startsWith(expenseMonthPrefix) &&
              (e.date || '') <= (expense.date || '')
          )
        )
      : null;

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

  // Title save helper
  const saveTitleInline = () => {
    const nextTitle = titleDraft.trim();
    if (nextTitle && nextTitle !== expense.title.trim()) {
      saveExpensePatch({ title: nextTitle });
    }
    setIsEditingTitle(false);
  };

  // Notes save/cancel helpers
  const saveNotesInline = () => {
    const nextNotes = noteDraft.trim();
    if (nextNotes !== (expense.notes || '').trim()) {
      saveExpensePatch({ notes: nextNotes || undefined });
    }
    setIsEditingNotes(false);
  };

  // Inline receipt attach / replace / remove handlers
  const handleDetailReceiptFile = async (file: File) => {
    try {
      setIsUpdatingReceipt(true);
      const dataUrl = await readReceiptFileAsDataUrl(file);
      const finalReceipt = isLocalMode ? dataUrl : await uploadReceipt(file);
      saveExpensePatch({ receipt: finalReceipt });
    } catch (err: any) {
      await showAlert('Receipt Upload Failed', err?.message || 'Could not update receipt.');
    } finally {
      setIsUpdatingReceipt(false);
    }
  };

  const handleDetailReceiptRemove = async () => {
    const confirmed = await showConfirm(
      'Remove Receipt?',
      'Remove this receipt attachment from the transaction?',
      'Remove',
      'Cancel',
      true,
    );
    if (!confirmed) return;
    saveExpensePatch({ receipt: undefined });
    setPreviewReceiptOpen(false);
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
    parentId: cat.parentId,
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

  const eligibleAccounts = accounts.filter((a) => a.status !== 'archived' || a.id === expense.accountId);
  const accountFreq = buildFrequencyMap(expenses, (e) => e.accountId || '');
  const accountPickerItems: FoldPickerItem[] = sortByFrequency(
    eligibleAccounts,
    expense.accountId || '',
    accountFreq,
  ).map((a) => ({
    id: a.id,
    label: a.name,
    icon: resolveAccountIcon(a, '💳'),
    subtitle: a.last4 ? `**${a.last4}` : a.type.toUpperCase(),
    keywords: `${a.name} ${a.last4 || ''} ${a.type}`,
  }));

  const commitAmount = () => {
    const parsed = parseFloat(amountDraft.replace(/,/g, '').trim());
    if (Number.isFinite(parsed) && parsed > 0 && parsed !== expense.amount) {
      saveExpensePatch({ amount: parsed });
    }
    setIsEditingAmount(false);
  };

  const content = (
    <>
      <div
        className="cf-view-forward"
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 1320,
          background: 'var(--bg-app)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Minimal Fold Full-Page Header: [<] Title / "1 of N" [< >] */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '76px 1fr 76px',
            alignItems: 'center',
            gap: '0.4rem',
            padding: 'calc(0.85rem + env(safe-area-inset-top, 0px)) 1rem 0.65rem',
            flexShrink: 0,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
            <label
              htmlFor={hapticsEnabled ? IOS_HAPTIC_SWITCH_ID : undefined}
              role="button"
              tabIndex={0}
              onClick={() => {
                triggerNativeHaptic('light', hapticsEnabled, { skipIosSwitch: true });
                onClose();
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  triggerNativeHaptic('light', hapticsEnabled);
                  onClose();
                }
              }}
              aria-label="Back"
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '999px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--text-primary)',
                cursor: 'pointer',
                touchAction: 'manipulation',
                userSelect: 'none',
                WebkitUserSelect: 'none',
              }}
            >
              <ChevronLeft size={23} strokeWidth={2.4} />
            </label>
          </div>

          <div className="fold-sheet-title-wrap">
            <h3 className="fold-sheet-title" style={{ fontSize: '1.05rem', fontWeight: 800 }}>
              {positionLabel || 'Transaction'}
            </h3>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '0.3rem' }}>
            {(hasPrev || hasNext) && (
              <>
                <label
                  htmlFor={hasPrev && hapticsEnabled ? IOS_HAPTIC_SWITCH_ID : undefined}
                  role="button"
                  tabIndex={hasPrev ? 0 : -1}
                  aria-disabled={!hasPrev}
                  onClick={() => {
                    if (hasPrev && onPrev) {
                      triggerNativeHaptic('light', hapticsEnabled, { skipIosSwitch: true });
                      onPrev();
                    }
                  }}
                  onKeyDown={(e) => {
                    if ((e.key === 'Enter' || e.key === ' ') && hasPrev && onPrev) {
                      e.preventDefault();
                      triggerNativeHaptic('light', hapticsEnabled);
                      onPrev();
                    }
                  }}
                  className="fold-circle-close-btn"
                  style={{
                    width: '32px',
                    height: '32px',
                    opacity: hasPrev ? 1 : 0.35,
                    cursor: hasPrev ? 'pointer' : 'default',
                    touchAction: 'manipulation',
                    userSelect: 'none',
                    WebkitUserSelect: 'none',
                  }}
                  aria-label="Previous transaction"
                >
                  <ChevronLeft size={15} />
                </label>
                <label
                  htmlFor={hasNext && hapticsEnabled ? IOS_HAPTIC_SWITCH_ID : undefined}
                  role="button"
                  tabIndex={hasNext ? 0 : -1}
                  aria-disabled={!hasNext}
                  onClick={() => {
                    if (hasNext && onNext) {
                      triggerNativeHaptic('light', hapticsEnabled, { skipIosSwitch: true });
                      onNext();
                    }
                  }}
                  onKeyDown={(e) => {
                    if ((e.key === 'Enter' || e.key === ' ') && hasNext && onNext) {
                      e.preventDefault();
                      triggerNativeHaptic('light', hapticsEnabled);
                      onNext();
                    }
                  }}
                  className="fold-circle-close-btn"
                  style={{
                    width: '32px',
                    height: '32px',
                    opacity: hasNext ? 1 : 0.35,
                    cursor: hasNext ? 'pointer' : 'default',
                    touchAction: 'manipulation',
                    userSelect: 'none',
                    WebkitUserSelect: 'none',
                  }}
                  aria-label="Next transaction"
                >
                  <ChevronRight size={15} />
                </label>
              </>
            )}
          </div>
        </div>

        {/* Scrollable Body */}
        <div
          style={{
            flex: 1,
            overflowY: 'auto',
            WebkitOverflowScrolling: 'touch',
            padding: '0.35rem 1rem 1.5rem',
          }}
        >

        {/* Fold Read-First Hero Card (Amount + Category -> FROM | ON -> PAID TO) */}
        <div style={{ marginBottom: '0.8rem' }}>
          <div className="fold-inner-card" style={{ overflow: 'hidden', fontFamily: 'var(--font-sans)' }}>
            {/* Top Centered Amount & Category Pill */}
            <div
              style={{
                padding: '1.6rem 1rem 1.35rem 1rem',
                textAlign: 'center',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '0.7rem',
              }}
            >
              {!isEditingAmount ? (
                <button
                  type="button"
                  onClick={() => {
                    if (expense.isSettlement) return;
                    triggerNativeHaptic('light', hapticsEnabled);
                    setAmountDraft(String(expense.amount));
                    setIsEditingAmount(true);
                  }}
                  style={{
                    border: 'none',
                    background: 'transparent',
                    padding: '0.1rem 0.35rem',
                    borderRadius: '12px',
                    cursor: expense.isSettlement ? 'default' : 'pointer',
                  }}
                  title={expense.isSettlement ? undefined : 'Tap to edit amount'}
                >
                  <FoldAmount
                    value={expense.amount}
                    sign={expense.isSettlement ? (expense.paidBy === currentUser ? '-' : '+') : '-'}
                    fontSize="2.35rem"
                    color="var(--text-primary)"
                  />
                </button>
              ) : (
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    autoFocus
                    value={amountDraft}
                    onChange={(e) => setAmountDraft(e.target.value)}
                    onBlur={commitAmount}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') commitAmount();
                      if (e.key === 'Escape') setIsEditingAmount(false);
                    }}
                    className="tabular"
                    style={{
                      width: '150px',
                      textAlign: 'center',
                      fontSize: '1.85rem',
                      fontWeight: 800,
                      padding: '0.25rem 0.5rem',
                      borderRadius: '12px',
                      border: '1.5px solid #0f2544',
                      background: 'var(--bg-well)',
                      color: 'var(--text-primary)',
                      outline: 'none',
                    }}
                  />
                </div>
              )}
              {expense.originalCurrency &&
                expense.originalCurrency !== (household.primaryCurrencyCode || 'INR') &&
                expense.originalAmount !== undefined && (
                  <div
                    className="tabular"
                    style={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--text-muted)', marginTop: '-0.35rem' }}
                  >
                    Original: {formatMoney(expense.originalAmount, undefined, getCurrencySymbol(expense.originalCurrency))}
                  </div>
                )}

              {expense.isSettlement ? (
                <div
                  className="fold-tag-pill"
                  style={{
                    padding: '0.34rem 0.85rem',
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                    color: 'var(--text-primary)',
                  }}
                >
                  <CategoryIcon icon={catIcon} size={14} color="var(--text-primary)" />
                  <span>Settlement</span>
                </div>
              ) : (
                <label
                  htmlFor={hapticsEnabled ? IOS_HAPTIC_SWITCH_ID : undefined}
                  role="button"
                  tabIndex={0}
                  data-fold-picker-trigger="true"
                  onClick={() => {
                    triggerNativeHaptic('light', hapticsEnabled, { skipIosSwitch: true });
                    setPickerMode('category');
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      triggerNativeHaptic('light', hapticsEnabled);
                      setPickerMode('category');
                    }
                  }}
                  className="fold-tag-pill"
                  style={{
                    padding: '0.34rem 0.78rem 0.34rem 0.82rem',
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                    color: 'var(--text-primary)',
                    cursor: 'pointer',
                    touchAction: 'manipulation',
                    userSelect: 'none',
                    WebkitUserSelect: 'none',
                  }}
                  title="Tap to change category"
                >
                  <CategoryIcon
                    icon={resolveItemIcon(expense, catIcon)}
                    size={14}
                    color="var(--text-primary)"
                  />
                  <span>{catName}</span>
                  <ChevronDown size={12} style={{ color: 'var(--text-muted)', marginLeft: '0.05rem' }} />
                </label>
              )}
            </div>

            {/* 2-Column Hairline-Divided From / On Strip (both inline editable) */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', borderTop: '1px solid var(--fold-divider)' }}>
              <div
                role="button"
                tabIndex={0}
                onClick={() => {
                  if (expense.isSettlement) return;
                  triggerNativeHaptic('light', hapticsEnabled);
                  setPickerMode('account');
                }}
                onKeyDown={(e) => {
                  if ((e.key === 'Enter' || e.key === ' ') && !expense.isSettlement) {
                    e.preventDefault();
                    triggerNativeHaptic('light', hapticsEnabled);
                    setPickerMode('account');
                  }
                }}
                title={expense.isSettlement ? undefined : 'Tap to change account'}
                style={{
                  padding: '0.78rem 0.95rem',
                  borderRight: '1px solid var(--fold-divider)',
                  cursor: expense.isSettlement ? 'default' : 'pointer',
                }}
              >
                <div
                  style={{
                    fontSize: '0.68rem',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.05em',
                    color: 'var(--text-muted)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <span>{accountObj ? 'From' : 'Paid By'}</span>
                  {!expense.isSettlement && <ChevronDown size={11} style={{ opacity: 0.7 }} />}
                </div>
                <div
                  style={{
                    fontSize: '0.86rem',
                    fontWeight: 700,
                    color: 'var(--text-primary)',
                    marginTop: '0.2rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    minWidth: 0,
                  }}
                >
                  {accountObj ? (
                    <>
                      {(() => {
                        const resolvedAccIcon = resolveAccountIcon(accountObj, '💳');
                        return <CategoryIcon icon={resolvedAccIcon} size={isBrandIconKey(resolvedAccIcon) ? 16 : 14} color="var(--text-primary)" />;
                      })()}
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {accountObj.name}
                      </span>
                    </>
                  ) : (
                    <span>{payerName}</span>
                  )}
                </div>
                {expenseReward && expenseReward.points > 0 && (
                  <div
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.25rem',
                      marginTop: '0.28rem',
                      fontSize: '0.68rem',
                      fontWeight: 600,
                      color: 'var(--accent-primary)',
                    }}
                  >
                    <Sparkles size={11} />
                    <span>
                      +{Math.round(expenseReward.points).toLocaleString('en-IN')} {expenseReward.unitName}
                      {expenseReward.valueInInr > 0 && Math.abs(expenseReward.valueInInr - expenseReward.points) >= 1
                        ? ` (~${cSign}${Math.round(expenseReward.valueInInr).toLocaleString('en-IN')})`
                        : ''}
                      {expenseReward.ratePercent > 0 ? ` · ${expenseReward.ratePercent}%` : ''}
                    </span>
                  </div>
                )}
              </div>
              <label
                style={{
                  position: 'relative',
                  padding: '0.78rem 0.95rem',
                  cursor: expense.isSettlement ? 'default' : 'pointer',
                  display: 'block',
                }}
                title={expense.isSettlement ? undefined : 'Tap to change date'}
              >
                <div
                  style={{
                    fontSize: '0.68rem',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.05em',
                    color: 'var(--text-muted)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <span>On</span>
                  {!expense.isSettlement && <ChevronDown size={11} style={{ opacity: 0.7 }} />}
                </div>
                <div className="tabular" style={{ fontSize: '0.86rem', fontWeight: 700, color: 'var(--text-primary)', marginTop: '0.2rem' }}>
                  {formatDate(expense.date)}
                </div>
                {!expense.isSettlement && (
                  <input
                    type="date"
                    value={(expense.date || '').slice(0, 10)}
                    onChange={(e) => {
                      if (e.target.value && e.target.value !== (expense.date || '').slice(0, 10)) {
                        saveExpensePatch({ date: e.target.value });
                      }
                    }}
                    style={{
                      position: 'absolute',
                      inset: 0,
                      opacity: 0,
                      width: '100%',
                      height: '100%',
                      cursor: 'pointer',
                    }}
                    aria-label="Change transaction date"
                  />
                )}
              </label>
            </div>

            {/* Full-Width Paid To / Title Row (Tap to edit inline) */}
            <div style={{ borderTop: '1px solid var(--fold-divider)', padding: '0.78rem 0.95rem' }}>
              <div
                style={{
                  fontSize: '0.68rem',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                  color: 'var(--text-muted)',
                  marginBottom: '0.2rem',
                }}
              >
                {expense.isSettlement ? 'Settlement' : 'Paid To'}
              </div>

              {!isEditingTitle ? (
                <div
                  onClick={() => {
                    if (expense.isSettlement) return;
                    triggerNativeHaptic('light', hapticsEnabled);
                    setTitleDraft(expense.title);
                    setIsEditingTitle(true);
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.55rem',
                    cursor: expense.isSettlement ? 'default' : 'pointer',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', minWidth: 0, flex: 1 }}>
                    {!expense.isSettlement && (
                      <Pencil size={14} style={{ color: 'var(--text-primary)', flexShrink: 0 }} />
                    )}
                    <span
                      style={{
                        fontSize: '0.9rem',
                        fontWeight: 600,
                        color: 'var(--text-primary)',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {expense.title}
                    </span>
                  </div>
                  {!expense.isSettlement && (
                    <ChevronRight size={15} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                  )}
                </div>
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <input
                    type="text"
                    autoFocus
                    value={titleDraft}
                    onChange={(e) => setTitleDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        saveTitleInline();
                      } else if (e.key === 'Escape') {
                        setIsEditingTitle(false);
                      }
                    }}
                    style={{
                      flex: 1,
                      minWidth: 0,
                      background: 'var(--bg-well)',
                      border: '1px solid var(--border-color)',
                      borderRadius: '8px',
                      padding: '0.35rem 0.6rem',
                      fontSize: '0.86rem',
                      fontWeight: 600,
                      color: 'var(--text-primary)',
                      outline: 'none',
                      fontFamily: 'var(--font-sans)',
                    }}
                  />
                  <button
                    type="button"
                    onClick={saveTitleInline}
                    style={{
                      background: 'none',
                      border: 'none',
                      padding: '0.2rem 0.25rem',
                      fontSize: '0.76rem',
                      fontWeight: 700,
                      color: 'var(--accent)',
                      cursor: 'pointer',
                    }}
                  >
                    Save
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Icon-Led Action Rows Card (Space, Schedule, Split, Type, Labels) */}
        <div style={{ marginBottom: '0.8rem' }}>
          <div className="fold-inner-card" style={{ padding: '0 0.95rem', overflow: 'hidden', fontFamily: 'var(--font-sans)' }}>
            {/* Space Row */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.78rem 0', gap: '0.6rem' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.58rem', fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                <Folder size={16} style={{ color: 'var(--text-primary)', flexShrink: 0 }} />
                <span>Space</span>
              </span>
              {expense.isSettlement ? (
                <span
                  style={{
                    fontSize: '0.84rem',
                    fontWeight: 600,
                    color: 'var(--text-secondary)',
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
                <label
                  htmlFor={hapticsEnabled ? IOS_HAPTIC_SWITCH_ID : undefined}
                  role="button"
                  tabIndex={0}
                  data-fold-picker-trigger="true"
                  onClick={() => {
                    triggerNativeHaptic('light', hapticsEnabled, { skipIosSwitch: true });
                    setPickerMode('space');
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      triggerNativeHaptic('light', hapticsEnabled);
                      setPickerMode('space');
                    }
                  }}
                  style={{
                    fontSize: '0.84rem',
                    fontWeight: 600,
                    color: 'var(--text-secondary)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.32rem',
                    cursor: 'pointer',
                    touchAction: 'manipulation',
                    userSelect: 'none',
                    WebkitUserSelect: 'none',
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
                  <ChevronRight size={14} style={{ color: 'var(--text-muted)' }} />
                </label>
              )}
            </div>

            {expense.isRecurring && (
              <div
                style={{
                  borderTop: '1px solid var(--fold-divider)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '0.78rem 0',
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.58rem', fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                  <Repeat size={16} style={{ color: 'var(--text-primary)', flexShrink: 0 }} />
                  <span>Schedule</span>
                </span>
                <span style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                  {expense.recurringType === 'Subscription' ? 'Subscription' : 'Recurring Bill'}
                </span>
              </div>
            )}

            {!isSolo && (
              <>
                <div
                  role={expense.isSettlement ? undefined : 'button'}
                  tabIndex={expense.isSettlement ? undefined : 0}
                  onClick={() => {
                    if (expense.isSettlement) return;
                    triggerNativeHaptic('light', hapticsEnabled);
                    setSplitSheetOpen(true);
                  }}
                  onKeyDown={(e) => {
                    if ((e.key === 'Enter' || e.key === ' ') && !expense.isSettlement) {
                      e.preventDefault();
                      triggerNativeHaptic('light', hapticsEnabled);
                      setSplitSheetOpen(true);
                    }
                  }}
                  style={{
                    borderTop: '1px solid var(--fold-divider)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    gap: '0.75rem',
                    padding: '0.78rem 0',
                    cursor: expense.isSettlement ? 'default' : 'pointer',
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.58rem', fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-primary)', flexShrink: 0 }}>
                    <Scale size={16} style={{ color: 'var(--text-primary)', flexShrink: 0 }} />
                    <span>Split</span>
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.32rem' }}>
                    <div style={{ textAlign: 'right' }}>
                      <div className="tabular" style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                        {expense.isSettlement
                          ? `${payerName} · Direct Settlement`
                          : `${payerName} paid · ${splitLabel}`}
                      </div>
                      {!expense.isSettlement && hasSplit && (
                        <div className="tabular" style={{ fontSize: '0.71rem', fontWeight: 600, color: 'var(--text-muted)', marginTop: '0.15rem' }}>
                          You: {formatMoney(userShare)} · {partnerName}: {formatMoney(Math.max(0, expense.amount - userShare))}
                        </div>
                      )}
                    </div>
                    {!expense.isSettlement && <ChevronRight size={14} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />}
                  </div>
                </div>

                {!expense.isSettlement && (
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      triggerNativeHaptic('light', hapticsEnabled);
                      setSplitSheetOpen(true);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        triggerNativeHaptic('light', hapticsEnabled);
                        setSplitSheetOpen(true);
                      }
                    }}
                    style={{
                      borderTop: '1px solid var(--fold-divider)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '0.75rem',
                      padding: '0.78rem 0',
                      cursor: 'pointer',
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.58rem', fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-primary)', flexShrink: 0 }}>
                      <Users size={16} style={{ color: 'var(--text-primary)', flexShrink: 0 }} />
                      <span>Type</span>
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.32rem', fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                      <span>
                        {expense.ownership === 'ours'
                          ? 'Ours (Shared)'
                          : expense.ownership === 'mine'
                            ? 'Mine (Personal)'
                            : `Gift for ${partnerName}`}
                      </span>
                      <ChevronRight size={14} style={{ color: 'var(--text-muted)' }} />
                    </span>
                  </div>
                )}
              </>
            )}

            {/* Inline Labels Row */}
            <div style={{ borderTop: '1px solid var(--fold-divider)', padding: '0.78rem 0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.6rem' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.58rem', fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-primary)', flexShrink: 0 }}>
                  <Tag size={16} style={{ color: 'var(--text-primary)', flexShrink: 0 }} />
                  <span>Labels</span>
                </span>

                {!isEditingTags ? (
                  activeTags.length > 0 ? (
                    <div style={{ display: 'flex', gap: '0.3rem', flexWrap: 'wrap', justifyContent: 'flex-end', alignItems: 'center' }}>
                      {activeTags.map((tag) => (
                        <span key={tag} className="fold-tag-pill" style={{ fontSize: '0.72rem', fontWeight: 600, padding: '3px 9px' }}>
                          #{tag}
                        </span>
                      ))}
                      <button
                        type="button"
                        onClick={() => {
                          triggerNativeHaptic('light', hapticsEnabled);
                          setIsEditingTags(true);
                        }}
                        className="fold-pill-slate"
                        style={{
                          padding: '3px 8px',
                          fontSize: '0.7rem',
                          gap: '0.2rem',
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
                      padding: '0.1rem 0.25rem',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      color: 'var(--fold-navy-btn)',
                      cursor: 'pointer',
                    }}
                  >
                    Done
                  </button>
                )}
              </div>

              {isEditingTags && (
                <div style={{ marginTop: '0.6rem', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                  {/* Active label chips (calm subtle tint, consistent # prefix) */}
                  {activeTags.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                      {activeTags.map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => removeTagValue(tag)}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.28rem',
                            background: 'var(--fold-slate-btn)',
                            color: 'var(--text-primary)',
                            border: 'none',
                            borderRadius: '999px',
                            fontSize: '0.76rem',
                            fontWeight: 600,
                            padding: '0.28rem 0.62rem 0.28rem 0.7rem',
                            cursor: 'pointer',
                          }}
                          title="Tap to remove label"
                        >
                          <span style={{ opacity: 0.55, fontWeight: 700 }}>#</span>
                          <span>{tag}</span>
                          <X size={12} style={{ color: 'var(--text-secondary)', marginLeft: '0.05rem' }} />
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Flat, borderless input matching Fold card language */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      background: 'var(--bg-well)',
                      border: 'none',
                      borderRadius: '10px',
                      height: '38px',
                      padding: '0 0.7rem',
                      boxSizing: 'border-box',
                    }}
                  >
                    <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-muted)', lineHeight: 1 }}>#</span>
                    <input
                      type="text"
                      autoFocus
                      value={tagInput}
                      onChange={(e) => setTagInput(e.target.value)}
                      onKeyDown={handleTagInputKeyDown}
                      placeholder="Add a label"
                      style={{
                        flex: 1,
                        height: '100%',
                        background: 'transparent',
                        border: 'none',
                        boxShadow: 'none',
                        outline: 'none',
                        padding: 0,
                        margin: 0,
                        color: 'var(--text-primary)',
                        fontSize: '0.84rem',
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

                  {/* Clean flush-left Recent suggestions block */}
                  {suggestedTags.length > 0 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                      <span style={{ fontSize: '0.68rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--text-muted)' }}>
                        Recent
                      </span>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.38rem' }}>
                        {suggestedTags.map((tag) => (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => addTagValue(tag)}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.18rem',
                              background: 'transparent',
                              border: '1px solid var(--border-color)',
                              borderRadius: '999px',
                              color: 'var(--text-secondary)',
                              fontSize: '0.74rem',
                              fontWeight: 600,
                              padding: '0.24rem 0.65rem',
                              cursor: 'pointer',
                            }}
                          >
                            <span style={{ opacity: 0.5 }}>#</span>
                            <span>{tag}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Combined Fold Notes + Add/View Receipt Card */}
        <div
          className="fold-inner-card"
          onClick={() => {
            if (!isEditingNotes) {
              triggerNativeHaptic('light', hapticsEnabled);
              setNoteDraft(expense.notes || '');
              setIsEditingNotes(true);
            }
          }}
          style={{
            padding: '0.9rem 1rem',
            marginBottom: '0.85rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.55rem',
            cursor: isEditingNotes ? 'default' : 'pointer',
            fontFamily: 'var(--font-sans)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.6rem' }}>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.38rem',
                fontSize: '0.7rem',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
                color: 'var(--text-secondary)',
              }}
            >
              <StickyNote size={13} style={{ opacity: 0.78 }} />
              <span>Notes</span>
            </span>

            {expense.receipt ? (
              <label
                htmlFor={hapticsEnabled ? IOS_HAPTIC_SWITCH_ID : undefined}
                role="button"
                tabIndex={0}
                onClick={(e) => {
                  e.stopPropagation();
                  triggerNativeHaptic('light', hapticsEnabled, { skipIosSwitch: true });
                  setPreviewReceiptOpen(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    e.stopPropagation();
                    triggerNativeHaptic('light', hapticsEnabled);
                    setPreviewReceiptOpen(true);
                  }
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.32rem',
                  fontSize: '0.7rem',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.04em',
                  color: 'var(--accent)',
                  cursor: 'pointer',
                  touchAction: 'manipulation',
                  userSelect: 'none',
                  WebkitUserSelect: 'none',
                }}
              >
                <FoldReceiptIcon size={14} />
                <span>View Receipt</span>
              </label>
            ) : !expense.isSettlement ? (
              <label
                onClick={(e) => {
                  e.stopPropagation();
                  triggerNativeHaptic('light', hapticsEnabled);
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.32rem',
                  fontSize: '0.7rem',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.04em',
                  color: 'var(--text-primary)',
                  cursor: isUpdatingReceipt ? 'not-allowed' : 'pointer',
                  opacity: isUpdatingReceipt ? 0.6 : 1,
                  touchAction: 'manipulation',
                  userSelect: 'none',
                  WebkitUserSelect: 'none',
                }}
              >
                {isUpdatingReceipt ? <Loader2 size={13} className="animate-spin" /> : <FoldReceiptIcon size={14} />}
                <span>{isUpdatingReceipt ? 'Uploading...' : 'Add Receipt'}</span>
                <input
                  type="file"
                  accept={RECEIPT_ACCEPT}
                  disabled={isUpdatingReceipt}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (file) {
                      void handleDetailReceiptFile(file);
                    }
                  }}
                  style={{ display: 'none' }}
                />
              </label>
            ) : null}
          </div>

          {!isEditingNotes ? (
            expense.notes ? (
              <div style={{ fontSize: '0.84rem', color: 'var(--text-primary)', lineHeight: 1.48, whiteSpace: 'pre-wrap' }}>
                {expense.notes}
              </div>
            ) : (
              <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', fontWeight: 500, lineHeight: 1.45 }}>
                Something about this transaction you would like to recall later?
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
        </div>

        {/* Fixed Thumb-Zone Delete Action (all fields edit directly inline) */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.65rem',
            padding: '0.75rem 1rem calc(0.95rem + env(safe-area-inset-bottom, 0px))',
            background: 'var(--bg-card)',
            borderTop: '1px solid var(--border-color)',
            flexShrink: 0,
          }}
        >
          <label
            htmlFor={hapticsEnabled ? IOS_HAPTIC_SWITCH_ID : undefined}
            role="button"
            tabIndex={0}
            className="btn btn-secondary"
            style={{
              width: '100%',
              flex: 1,
              height: '44px',
              padding: '0 1rem',
              borderRadius: '999px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.45rem',
              color: 'var(--semantic-negative)',
              borderColor: 'var(--semantic-negative-border)',
              background: 'var(--semantic-negative-bg)',
              fontSize: '0.86rem',
              fontWeight: 700,
              cursor: 'pointer',
              touchAction: 'manipulation',
              userSelect: 'none',
              WebkitUserSelect: 'none',
            }}
            onClick={async () => {
              triggerNativeHaptic('warning', hapticsEnabled, { skipIosSwitch: true });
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
            onKeyDown={async (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                triggerNativeHaptic('warning', hapticsEnabled);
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
              }
            }}
            aria-label="Delete transaction"
          >
            <Trash2 size={15} />
            <span>Delete transaction</span>
          </label>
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

      {/* Inline Account Picker */}
      <FoldPickerSheet
        isOpen={pickerMode === 'account'}
        onClose={() => setPickerMode(null)}
        title="Change Account"
        subtitle={`${eligibleAccounts.length} accounts`}
        mode="list"
        items={accountPickerItems}
        selectedId={expense.accountId || ''}
        onSelect={(id) => saveExpensePatch({ accountId: id })}
        searchPlaceholder="Search accounts..."
      />

      {/* Inline Split & Type Sheet */}
      <TransactionSplitSheet
        open={splitSheetOpen}
        expense={expense}
        household={household}
        currentUser={currentUser}
        onClose={() => setSplitSheetOpen(false)}
        onSave={saveExpensePatch}
      />

      {/* Receipt Preview Modal with PDF support + Replace/Remove */}
      {previewReceiptOpen && expense.receipt && (
        <ReceiptPreviewModal
          imageUrl={expense.receipt}
          onClose={() => setPreviewReceiptOpen(false)}
          title={expense.title || 'Receipt Preview'}
          onReplace={expense.isSettlement ? undefined : handleDetailReceiptFile}
          onRemove={expense.isSettlement ? undefined : handleDetailReceiptRemove}
          isUpdating={isUpdatingReceipt}
        />
      )}
    </>
  );

  return portalTarget ? createPortal(content, portalTarget) : content;
};

import React, { useState, useEffect, useRef } from 'react';
import { useApp, CategoryIcon } from '../context/AppContext';
import { Check, ChevronDown, LayoutGrid, Trash2, Users, X } from 'lucide-react';
import { formatNumberString, handleNumberInputChange } from '../utils/numberHelpers';
import { FoldPickerSheet, type FoldPickerItem } from './FoldPickerSheet';
import { buildFrequencyMap, getQuickPickSlice, sortByFrequency } from '../utils/pickerHelpers';
import { isHapticEnabled, triggerNativeHaptic } from '../utils/nativeHaptics';

interface BudgetFormProps {
  onClose: () => void;
  selectedMonth: string;
  config?: {
    category?: string;
    type?: 'shared' | 'personal';
    limit?: string;
  } | null;
}

export const BudgetForm: React.FC<BudgetFormProps> = ({ onClose, selectedMonth, config }) => {
  const { budgets, updateBudget, deleteBudget, categories, expenses, household, showAlert, showConfirm, profile } = useApp();

  const isSolo = profile?.status === 'solo';
  const hapticsEnabled = isHapticEnabled();
  const cSign = household.currency || '₹';
  const activeCategories = [...categories.filter(c => !c.isArchived && (!c.parentId || c.id === config?.category))].sort((x, y) => x.name.localeCompare(y.name));

  // Form states
  const [selectedCategory, setSelectedCategory] = useState(() => {
    const activeCats = [...categories.filter(c => !c.isArchived && !c.parentId)].sort((x, y) => x.name.localeCompare(y.name));
    return activeCats[0]?.id || '';
  });
  const [budgetType, setBudgetType] = useState<'shared' | 'personal'>('shared');
  const [limit, setLimit] = useState('');
  const [showCategoryPicker, setShowCategoryPicker] = useState(false);

  const catFreq = buildFrequencyMap(expenses, e => e.category);
  const { quickItems: quickCategories, hasMore: hasMoreCategories } = getQuickPickSlice(
    activeCategories,
    selectedCategory,
    catFreq,
    4,
  );
  const categoryPickerItems: FoldPickerItem[] = sortByFrequency(
    activeCategories,
    selectedCategory,
    catFreq,
  ).map(cat => ({
    id: cat.id,
    label: cat.name,
    icon: cat.icon,
    keywords: cat.name,
  }));

  // Sync state when config changes
  const activeCategoriesRef = useRef(activeCategories);
  activeCategoriesRef.current = activeCategories;

  useEffect(() => {
    const defaultCategoryId = activeCategoriesRef.current[0]?.id || '';
    if (config) {
      setSelectedCategory(config.category || defaultCategoryId);
      setBudgetType(config.type || 'shared');
      setLimit(config.limit ? formatNumberString(config.limit) : '');
    } else {
      setSelectedCategory(defaultCategoryId);
      setBudgetType('shared');
      setLimit('');
    }
  }, [config]);

  const activeBudgets = budgets.filter(
    (b) => !b.endMonth || selectedMonth <= b.endMonth
  );

  const isEditing = activeBudgets.some(b => b.category === selectedCategory && b.type === budgetType);

  const handleSaveBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    const lim = parseFloat(limit.replace(/,/g, ''));
    if (isNaN(lim) || lim <= 0) {
      await showAlert('Invalid Limit', 'Please enter a valid budget limit.');
      return;
    }
    triggerNativeHaptic('medium', hapticsEnabled);
    updateBudget(selectedCategory, lim, budgetType);
    setLimit('');
    onClose();
  };

  const handleDeleteBudget = async () => {
    triggerNativeHaptic('warning', hapticsEnabled);
    const confirm = await showConfirm(
      'Delete Budget',
      'Are you sure you want to delete this budget? It will still be retained in history for past months.',
      'Delete',
      'Cancel',
      true
    );
    if (confirm) {
      deleteBudget(selectedCategory, selectedMonth, budgetType);
      setLimit('');
      onClose();
    }
  };

  const selectedCategoryObj = activeCategories.find(c => c.id === selectedCategory);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', fontFamily: 'var(--font-sans)' }}>
      {/* Fold Sheet Header */}
      <div className="fold-sheet-header">
        <button
          type="button"
          onClick={() => {
            triggerNativeHaptic('light', hapticsEnabled);
            onClose();
          }}
          aria-label="Close"
          className="fold-circle-close-btn"
        >
          <X size={16} />
        </button>
        <div className="fold-sheet-title-wrap">
          <h3 className="fold-sheet-title">{isEditing ? 'Edit Budget' : 'New Budget'}</h3>
          <p className="fold-sheet-subtitle">Monthly spending cap</p>
        </div>
        {isEditing ? (
          <button
            type="button"
            onClick={handleDeleteBudget}
            aria-label="Delete budget"
            title="Delete budget"
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '50%',
              background: 'var(--semantic-negative-bg)',
              border: '1px solid var(--semantic-negative-border)',
              color: 'var(--semantic-negative)',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 0,
              flexShrink: 0,
            }}
          >
            <Trash2 size={15} />
          </button>
        ) : (
          <span style={{ width: '36px', flexShrink: 0 }} />
        )}
      </div>

      {/* Budget Setup Form */}
      <form onSubmit={handleSaveBudget} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
        <div className="fold-inner-card" style={{ overflow: 'hidden' }}>
          {/* Hero Row: Category Squircle + Right-Aligned Limit Input */}
          <div className="fold-form-row" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.85rem', paddingTop: '0.95rem', paddingBottom: '0.95rem' }}>
            <button
              type="button"
              onClick={() => {
                triggerNativeHaptic('light', hapticsEnabled);
                setShowCategoryPicker(true);
              }}
              title="Choose category"
              className="fold-icon-squircle"
              style={{
                width: '50px',
                height: '50px',
                position: 'relative',
                cursor: 'pointer',
                padding: 0,
                flexShrink: 0,
              }}
            >
              <CategoryIcon icon={selectedCategoryObj?.icon || '❓'} size={22} color="var(--text-primary)" />
              <span
                style={{
                  position: 'absolute',
                  bottom: '-4px',
                  right: '-4px',
                  width: '18px',
                  height: '18px',
                  borderRadius: '50%',
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-color)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--text-secondary)',
                }}
              >
                <ChevronDown size={11} />
              </span>
            </button>

            <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.15rem' }}>
              <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Monthly Limit
              </span>
              <div style={{ display: 'inline-flex', alignItems: 'baseline', justifyContent: 'flex-end', gap: '0.2rem', width: '100%' }}>
                <span style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
                  {cSign}
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  className="tabular"
                  placeholder="0"
                  value={limit}
                  onChange={(e) => handleNumberInputChange(e, setLimit)}
                  style={{
                    width: '100%',
                    maxWidth: '170px',
                    background: 'none',
                    border: 'none',
                    outline: 'none',
                    padding: 0,
                    textAlign: 'right',
                    fontSize: '1.85rem',
                    fontWeight: 800,
                    fontFamily: 'var(--font-sans)',
                    letterSpacing: '-0.03em',
                    color: 'var(--text-primary)',
                  }}
                  required
                  autoFocus
                />
              </div>
            </div>
          </div>

          {/* Scope Row (Shared vs Personal) */}
          {!isSolo && (
            <div className="fold-form-row" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.65rem' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.58rem', fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                <Users size={16} />
                <span>Scope</span>
              </span>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '3px',
                  padding: '3px',
                  borderRadius: '11px',
                  background: 'var(--bg-well)',
                }}
              >
                {(['shared', 'personal'] as const).map((mode) => {
                  const isSelected = budgetType === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => {
                        triggerNativeHaptic('light', hapticsEnabled);
                        setBudgetType(mode);
                      }}
                      style={{
                        padding: '0.32rem 0.72rem',
                        borderRadius: '8px',
                        border: 'none',
                        background: isSelected ? 'var(--fold-navy-btn)' : 'transparent',
                        color: isSelected ? 'var(--fold-navy-btn-text)' : 'var(--text-secondary)',
                        fontSize: '0.75rem',
                        fontWeight: 600,
                        fontFamily: 'var(--font-sans)',
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                        transition: 'background 0.16s ease, color 0.16s ease',
                        boxShadow: isSelected ? '0 1px 2px rgba(10, 38, 91, 0.12)' : 'none',
                      }}
                    >
                      {mode === 'shared' ? 'Shared' : 'Personal'}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Category Row */}
          <div className="fold-form-row" style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.65rem' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.58rem', fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                <LayoutGrid size={16} />
                <span>Category</span>
              </span>
              <span style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                {selectedCategoryObj?.name || 'Select'}
              </span>
            </div>
            <div
              className="no-scrollbar"
              style={{
                display: 'flex',
                gap: '0.4rem',
                overflowX: 'auto',
                paddingBottom: '0.1rem',
                WebkitOverflowScrolling: 'touch',
                scrollbarWidth: 'none',
              }}
            >
              {quickCategories.map(cat => {
                const isSelected = selectedCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      triggerNativeHaptic('light', hapticsEnabled);
                      setSelectedCategory(cat.id);
                    }}
                    style={{
                      flexShrink: 0,
                      padding: '0.36rem 0.78rem',
                      borderRadius: '9999px',
                      border: 'none',
                      background: isSelected ? 'var(--fold-navy-btn)' : 'var(--fold-slate-btn)',
                      color: isSelected ? 'var(--fold-navy-btn-text)' : 'var(--text-primary)',
                      fontSize: '0.75rem',
                      fontWeight: isSelected ? 700 : 600,
                      fontFamily: 'var(--font-sans)',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      whiteSpace: 'nowrap',
                      transition: 'background 0.16s ease, color 0.16s ease',
                    }}
                  >
                    <CategoryIcon icon={cat.icon} size={14} color={isSelected ? 'var(--fold-navy-btn-text)' : 'var(--text-primary)'} />
                    <span>{cat.name}</span>
                  </button>
                );
              })}
              {hasMoreCategories && (
                <button
                  type="button"
                  onClick={() => {
                    triggerNativeHaptic('light', hapticsEnabled);
                    setShowCategoryPicker(true);
                  }}
                  style={{
                    flexShrink: 0,
                    padding: '0.36rem 0.72rem',
                    borderRadius: '9999px',
                    border: '1px solid var(--border-color)',
                    background: 'var(--bg-well)',
                    color: 'var(--text-primary)',
                    fontSize: '0.74rem',
                    fontWeight: 600,
                    fontFamily: 'var(--font-sans)',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.2rem',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <span>All</span>
                  <ChevronDown size={12} />
                </button>
              )}
            </div>
          </div>
        </div>

        <button
          type="submit"
          className="fold-pill-navy"
          style={{
            width: '100%',
            padding: '0.82rem 1rem',
            fontSize: '0.88rem',
            fontWeight: 700,
            justifyContent: 'center',
            gap: '0.4rem',
          }}
        >
          <Check size={15} />
          <span>{isEditing ? 'Save Budget' : 'Apply Budget'}</span>
        </button>
      </form>

      <FoldPickerSheet
        isOpen={showCategoryPicker}
        onClose={() => setShowCategoryPicker(false)}
        title="Select Category"
        subtitle={`${activeCategories.length} categories`}
        mode="grid"
        items={categoryPickerItems}
        selectedId={selectedCategory}
        onSelect={(id) => {
          triggerNativeHaptic('light', hapticsEnabled);
          setSelectedCategory(id);
        }}
        searchPlaceholder="Search categories..."
      />
    </div>
  );
};

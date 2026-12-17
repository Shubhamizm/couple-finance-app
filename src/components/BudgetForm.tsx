import React, { useState, useEffect } from 'react';
import { useApp, CategoryIcon } from '../context/AppContext';
import { Check, ChevronDown, X, Trash2 } from 'lucide-react';
import { formatNumberString, handleNumberInputChange } from '../utils/numberHelpers';
import { FoldPickerSheet, type FoldPickerItem } from './FoldPickerSheet';
import { buildFrequencyMap, getQuickPickSlice, sortByFrequency } from '../utils/pickerHelpers';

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

  const cSign = household.currency || '₹';
  const activeCategories = [...categories.filter(c => !c.isArchived)].sort((x, y) => x.name.localeCompare(y.name));

  // Form states
  const [selectedCategory, setSelectedCategory] = useState(() => {
    const activeCats = [...categories.filter(c => !c.isArchived)].sort((x, y) => x.name.localeCompare(y.name));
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
  useEffect(() => {
    if (config) {
      setSelectedCategory(config.category || activeCategories[0]?.id || '');
      setBudgetType(config.type || 'shared');
      setLimit(config.limit ? formatNumberString(config.limit) : '');
    } else {
      setSelectedCategory(activeCategories[0]?.id || '');
      setBudgetType('shared');
      setLimit('');
    }
  }, [config]);

  // Filter budgets to only those active in the selected month
  const activeBudgets = budgets.filter(
    (b) => !b.endMonth || selectedMonth <= b.endMonth
  );

  const isEditing = activeBudgets.some(b => b.category === selectedCategory && b.type === budgetType);

  const handleSaveBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    const lim = parseFloat(limit.replace(/,/g, ''));
    if (isNaN(lim) || lim <= 0) {
      await showAlert('Invalid Limit', 'Please enter a valid budget limit');
      return;
    }
    updateBudget(selectedCategory, lim, budgetType);
    setLimit('');
    onClose();
  };

  const handleDeleteBudget = async () => {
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

  // Chip row style helper
  const chipStyle = (isSelected: boolean, accentColor?: string) => {
    let displayColor = accentColor || 'var(--accent)';
    
    if (isSelected && displayColor && displayColor.startsWith('#')) {
      const color = displayColor.slice(1);
      if (color.length === 6 || color.length === 3) {
        const r = parseInt(color.length === 3 ? color[0]+color[0] : color.slice(0, 2), 16);
        const g = parseInt(color.length === 3 ? color[1]+color[1] : color.slice(2, 4), 16);
        const b = parseInt(color.length === 3 ? color[2]+color[2] : color.slice(4, 6), 16);
        
        const yiq = (r * 299 + g * 587 + b * 114) / 1000;
        
        const isDarkMode = document.documentElement.classList.contains('dark-mode') || 
                           !document.documentElement.classList.contains('light-mode');
                           
        if (isDarkMode && yiq < 60) {
          displayColor = 'var(--text-primary)';
        } else if (!isDarkMode && yiq > 200) {
          displayColor = 'var(--text-primary)';
        }
      }
    }

    return {
      flexShrink: 0 as const,
      padding: '0.4rem 0.75rem',
      borderRadius: '20px',
      border: isSelected 
        ? `2px solid ${displayColor}` 
        : 'var(--border-weight, 1px) solid var(--border-color)',
      background: isSelected 
        ? (displayColor.startsWith('var(') ? `${displayColor.replace(')', '-light)')}` : `${displayColor}18`)
        : 'var(--bg-card)',
      color: isSelected 
        ? displayColor 
        : 'var(--text-secondary)',
      fontSize: '0.75rem',
      fontWeight: isSelected ? 700 : 500,
      cursor: 'pointer',
      display: 'flex' as const,
      alignItems: 'center' as const,
      gap: '0.35rem',
      transition: 'all 0.2s ease',
      whiteSpace: 'nowrap' as const,
      opacity: isSelected ? 1 : 0.6,
      boxShadow: isSelected 
        ? `0 2px 8px ${displayColor.startsWith('var(') ? 'rgba(139, 92, 246, 0.15)' : `${displayColor}20`}`
        : 'none'
    };
  };

  const chipRowStyle: React.CSSProperties = {
    display: 'flex',
    gap: '0.4rem',
    overflowX: 'auto',
    paddingBottom: '0.15rem',
    WebkitOverflowScrolling: 'touch',
    scrollbarWidth: 'none',
    msOverflowStyle: 'none'
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h3 style={{ fontSize: '1.1rem', fontWeight: 700, margin: 0, fontFamily: 'var(--font-title)' }}>
          Configure Budget
        </h3>
        <button
          type="button"
          className="info-banner-close"
          onClick={onClose}
          style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 0 }}
        >
          <X size={18} />
        </button>
      </div>
      
      <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.35 }}>
        Set or modify category spending limits
      </p>

      {/* Budget Limit Setup Form */}
      <form onSubmit={handleSaveBudget} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
        {/* Type Switcher */}
        {!isSolo && (
          <div className="segment-tabs" style={{ marginBottom: '0.25rem' }}>
            <button
              type="button"
              className={`segment-tab ${budgetType === 'shared' ? 'active' : ''}`}
              onClick={() => setBudgetType('shared')}
            >
              Shared Budget
            </button>
            <button
              type="button"
              className={`segment-tab ${budgetType === 'personal' ? 'active' : ''}`}
              onClick={() => setBudgetType('personal')}
            >
              Personal Budget
            </button>
          </div>
        )}
        
        {/* Hero Area: Category Icon & Limit Amount */}
        <div style={{ 
          display: 'flex', 
          alignItems: 'center', 
          gap: '1rem', 
          padding: '0.75rem 1rem', 
          background: 'var(--bg-opacity-02)', 
          border: 'var(--border-weight, 1px) solid var(--border-color)', 
          borderRadius: 'var(--radius-lg)' 
        }}>
          <button
            type="button"
            onClick={() => setShowCategoryPicker(true)}
            title="Choose category"
            className="fold-icon-squircle"
            style={{
              flexDirection: 'column',
              width: '56px',
              height: '56px',
              position: 'relative',
              cursor: 'pointer',
              padding: 0,
            }}
          >
            <CategoryIcon icon={selectedCategoryObj?.icon || '❓'} size={24} color="var(--text-primary)" />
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
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontSize: '0.6rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Budget Limit ({cSign})</span>
            <input 
              type="text" 
              inputMode="decimal"
              placeholder="0.00" 
              value={limit}
              onChange={(e) => handleNumberInputChange(e, setLimit)}
              className="form-input"
              style={{ 
                fontSize: '1.75rem', 
                fontWeight: '800', 
                padding: '0.15rem 0', 
                color: 'var(--primary)',
                borderBottom: '2px solid var(--border-color)',
                borderRadius: 0,
                background: 'none',
                width: '100%',
                margin: 0
              }}
              required
              autoFocus
            />
            <button
              type="button"
              onClick={() => setShowCategoryPicker(true)}
              style={{
                fontSize: '0.72rem',
                color: 'var(--text-secondary)',
                marginTop: '0.15rem',
                background: 'transparent',
                border: 'none',
                padding: 0,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.2rem',
                alignSelf: 'flex-start',
              }}
            >
              <span>Category: <strong style={{ color: 'var(--text-primary)' }}>{selectedCategoryObj?.name || 'Unassigned'}</strong></span>
              <ChevronDown size={12} />
            </button>
          </div>
        </div>

        {/* Category Chip Slider (Top Used + All Picker) */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
          <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', fontWeight: 600, minWidth: '52px', flexShrink: 0 }}>
            Category
          </span>
          <div style={chipRowStyle} className="no-scrollbar">
            {quickCategories.map(cat => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                style={chipStyle(selectedCategory === cat.id, cat.color)}
              >
                {selectedCategory === cat.id && <Check size={12} />}
                <CategoryIcon icon={cat.icon} size={14} />
                <span>{cat.name}</span>
              </button>
            ))}
            {hasMoreCategories && (
              <button
                type="button"
                onClick={() => setShowCategoryPicker(true)}
                style={{
                  flexShrink: 0,
                  padding: '0.38rem 0.7rem',
                  borderRadius: '20px',
                  border: '1px solid var(--border-color)',
                  background: 'var(--bg-well)',
                  color: 'var(--text-primary)',
                  fontSize: '0.73rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.22rem',
                  whiteSpace: 'nowrap',
                }}
              >
                <span>All</span>
                <ChevronDown size={12} />
              </button>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.4rem' }}>
          <button 
            type="submit" 
            className="btn btn-primary" 
            style={{ flex: isEditing ? 2 : 1, padding: '0.5rem', fontSize: '0.8rem', borderRadius: 'var(--radius-full)', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem' }}
          >
            <Check size={14} />
            <span>Apply Budget</span>
          </button>
          {isEditing && (
            <button 
              type="button" 
              onClick={handleDeleteBudget}
              className="btn btn-secondary" 
              style={{ 
                flex: 1, 
                padding: '0.5rem', 
                fontSize: '0.8rem', 
                borderRadius: 'var(--radius-full)', 
                fontWeight: 700, 
                color: 'var(--semantic-negative)',
                border: 'var(--border-weight, 1px) solid var(--semantic-negative-border)',
                background: 'var(--semantic-negative-bg)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.35rem'
              }}
            >
              <Trash2 size={14} />
              <span>Delete</span>
            </button>
          )}
        </div>
      </form>

      <FoldPickerSheet
        isOpen={showCategoryPicker}
        onClose={() => setShowCategoryPicker(false)}
        title="Select Category"
        subtitle={`${activeCategories.length} categories`}
        mode="grid"
        items={categoryPickerItems}
        selectedId={selectedCategory}
        onSelect={(id) => setSelectedCategory(id)}
        searchPlaceholder="Search categories..."
      />
    </div>
  );
};

import React, { useState, useEffect } from 'react';
import { useApp, CategoryIcon } from '../context/AppContext';
import { type SplitMethod } from '../types';
import { UI_TERMINOLOGY, AVAILABLE_CURRENCIES } from '../constants/appConfig';
import { FoldPickerSheet, type FoldPickerItem } from './FoldPickerSheet';
import { MessageSquare, Check, Users, User, Gift, Lock, Pencil, ChevronDown, Coins } from 'lucide-react';

interface BucketFormProps {
  bucketId?: string;
  onClose: () => void;
  onOpenIconPicker?: (currentIcon: string, color: string, callback: (emoji: string) => void) => void;
}

const FOLD_SPACE_SHADES = ['#0a2d67', '#2e8cff', '#545875', '#16a34a', '#0ea5e9', '#64748b', '#788dba', '#979db5'];

export const BucketForm: React.FC<BucketFormProps> = ({ bucketId, onClose, onOpenIconPicker }) => {
  const {
    currentUser,
    buckets,
    household,
    addBucket,
    editBucket,
    deleteBucket,
    showConfirm,
    showAlert,
    profile
  } = useApp();

  const isSolo = profile?.status === 'solo';
  const isEditing = !!bucketId;

  const [bucketName, setBucketName] = useState('');
  const [bucketDesc, setBucketDesc] = useState('');
  const [bucketColor, setBucketColor] = useState('#0a2d67');
  const [bucketType, setBucketType] = useState<'shared' | 'personal'>('shared');
  const [bucketOwnership, setBucketOwnership] = useState<'mine' | 'ours' | 'partner'>('ours');
  const [bucketSplitMethod, setBucketSplitMethod] = useState<SplitMethod>('equal');
  const [bucketIcon, setBucketIcon] = useState('🏠');
  const [bucketStatus, setBucketStatus] = useState<'active' | 'closed'>('active');
  const [bucketCurrency, setBucketCurrency] = useState(household.primaryCurrencyCode || 'INR');
  const [splitA, setSplitA] = useState<string>('50');
  const [splitB, setSplitB] = useState<string>('50');
  const [showCurrencyPicker, setShowCurrencyPicker] = useState(false);

  const handleSplitAChange = (val: string) => {
    setSplitA(val);
    const parsed = parseFloat(val);
    if (!isNaN(parsed) && parsed >= 0 && parsed <= 100) {
      setSplitB(String(Math.round((100 - parsed) * 100) / 100));
    }
  };

  const handleSplitBChange = (val: string) => {
    setSplitB(val);
    const parsed = parseFloat(val);
    if (!isNaN(parsed) && parsed >= 0 && parsed <= 100) {
      setSplitA(String(Math.round((100 - parsed) * 100) / 100));
    }
  };

  useEffect(() => {
    if (bucketId) {
      const bucket = buckets.find(b => b.id === bucketId);
      if (bucket) {
        setBucketName(bucket.name);
        setBucketDesc(bucket.description || '');
        setBucketColor(bucket.color || '#0a2d67');
        setBucketType(bucket.type || 'shared');
        setBucketOwnership(bucket.defaultOwnership);

        let method = bucket.defaultSplitMethod;
        if (method === 'income' && (household.incomeA === 0 || household.incomeB === 0)) {
          method = 'equal';
        }
        setBucketSplitMethod(method);

        setBucketIcon(bucket.icon || '🏠');
        setBucketStatus(bucket.status || 'active');
        setBucketCurrency(bucket.currency || household.primaryCurrencyCode || 'INR');
        if (bucket.defaultSplitDetails) {
          setSplitA(String(bucket.defaultSplitDetails.A));
          setSplitB(String(bucket.defaultSplitDetails.B));
        } else {
          setSplitA('50');
          setSplitB('50');
        }
      }
    }
  }, [bucketId, buckets, household.incomeA, household.incomeB, household.primaryCurrencyCode]);

  useEffect(() => {
    if (bucketType === 'personal') {
      setBucketOwnership('mine');
      setBucketSplitMethod('exact');
    }
  }, [bucketType]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bucketName.trim()) return;

    const existingBucket = bucketId ? buckets.find(b => b.id === bucketId) : null;
    const createdBy = existingBucket?.createdBy || currentUser;

    const pctA = parseFloat(splitA);
    const pctB = parseFloat(splitB);
    if (bucketSplitMethod === 'percentage') {
      if (isNaN(pctA) || isNaN(pctB) || Math.round(pctA + pctB) !== 100) {
        showAlert('Invalid Split', 'Custom split percentages must sum to 100%.');
        return;
      }
    }

    const payload = {
      name: bucketName.trim(),
      description: bucketDesc.trim() || undefined,
      color: bucketColor,
      defaultOwnership: bucketOwnership,
      defaultSplitMethod: bucketSplitMethod,
      defaultSplitDetails: bucketSplitMethod === 'percentage' ? { A: pctA, B: pctB } : undefined,
      icon: bucketIcon,
      status: bucketStatus,
      type: bucketType,
      createdBy,
      currency: bucketCurrency
    };

    if (bucketId) {
      editBucket(bucketId, payload);
    } else {
      addBucket(payload);
    }
    onClose();
  };

  const handleDelete = async () => {
    if (!bucketId) return;
    const confirm = await showConfirm(
      'Archive Space',
      `Are you sure you want to archive this ${UI_TERMINOLOGY.bucketLower}? All linked expenses will retain their category history but lose their ${UI_TERMINOLOGY.bucketLower} link.`,
      'Archive',
      'Cancel',
      true
    );
    if (confirm) {
      deleteBucket(bucketId);
      onClose();
    }
  };

  const foldPillStyle = (isSelected: boolean, disabled = false): React.CSSProperties => ({
    flexShrink: 0,
    padding: '0.44rem 0.85rem',
    borderRadius: '9999px',
    border: isSelected ? '1.5px solid var(--accent)' : '1px solid var(--border-color)',
    background: isSelected ? 'var(--accent-light)' : 'var(--bg-card)',
    color: isSelected ? 'var(--accent)' : 'var(--text-secondary)',
    fontSize: '0.78rem',
    fontWeight: isSelected ? 700 : 600,
    cursor: disabled ? 'not-allowed' : 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.35rem',
    transition: 'all 0.15s ease',
    whiteSpace: 'nowrap',
    opacity: disabled ? 0.42 : 1,
    outline: 'none'
  });

  const chipRowStyle: React.CSSProperties = {
    display: 'flex',
    gap: '0.42rem',
    overflowX: 'auto',
    paddingBottom: '0.1rem',
    WebkitOverflowScrolling: 'touch',
    scrollbarWidth: 'none',
    msOverflowStyle: 'none',
    flex: 1
  };

  const labelStyle: React.CSSProperties = {
    fontSize: '0.74rem',
    color: 'var(--text-muted)',
    fontWeight: 600,
    minWidth: '62px',
    flexShrink: 0
  };

  const selectedCurrencyObj = AVAILABLE_CURRENCIES.find(c => c.code === bucketCurrency);
  const currencyPickerItems: FoldPickerItem[] = AVAILABLE_CURRENCIES.map(cur => ({
    id: cur.code,
    label: cur.label,
    icon: '🪙',
    rightTop: cur.symbol,
    keywords: `${cur.code} ${cur.symbol} ${cur.label}`
  }));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }} className="animate-fade-in">
      <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
        {bucketId === 'b-1' && (
          <div>
            <div className="fold-inner-card" style={{ padding: '0.75rem 0.9rem', display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
              <div className="fold-icon-squircle" style={{ width: '32px', height: '32px', flexShrink: 0 }}>
                <Lock size={15} color="var(--text-primary)" />
              </div>
              <p style={{ margin: 0, fontSize: '0.76rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                <strong style={{ color: 'var(--text-primary)' }}>Default Space:</strong> Your primary household space cannot be archived and stays set to Shared.
              </p>
            </div>
          </div>
        )}

        {/* Hero Space Card (Icon, Name & Notes) */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          <div className="fold-inner-card" style={{ overflow: 'hidden' }}>
            <div style={{ padding: '1rem', display: 'flex', alignItems: 'center', gap: '0.9rem' }}>
              <div
                onClick={() => {
                  if (onOpenIconPicker) {
                    onOpenIconPicker(bucketIcon, bucketColor, (emoji) => {
                      setBucketIcon(emoji);
                    });
                  }
                }}
                className="fold-icon-squircle hover-scale"
                style={{
                  position: 'relative',
                  width: '54px',
                  height: '54px',
                  cursor: 'pointer',
                  flexShrink: 0
                }}
              >
                <CategoryIcon icon={bucketIcon || '🏠'} size={24} color="var(--text-primary)" />
                <div style={{
                  position: 'absolute',
                  bottom: '-3px',
                  right: '-3px',
                  width: '20px',
                  height: '20px',
                  borderRadius: '50%',
                  background: 'var(--fold-navy-btn)',
                  color: '#ffffff',
                  border: '2px solid var(--bg-card)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: 'var(--shadow-sm)',
                }}>
                  <Pencil size={10} />
                </div>
              </div>

              <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '0.22rem' }}>
                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 700 }}>
                  {UI_TERMINOLOGY.bucket} Name
                </span>
                <input
                  type="text"
                  placeholder="e.g. Goa Trip, Home Setup"
                  value={bucketName}
                  onChange={(e) => setBucketName(e.target.value)}
                  style={{
                    fontSize: '1.25rem',
                    fontWeight: 800,
                    fontFamily: 'var(--font-title)',
                    padding: '0.15rem 0',
                    color: 'var(--text-primary)',
                    border: 'none',
                    borderBottom: '1.5px solid var(--fold-divider)',
                    borderRadius: 0,
                    background: 'transparent',
                    width: '100%',
                    outline: 'none',
                    margin: 0
                  }}
                  required
                  autoFocus={!isEditing}
                />
              </div>
            </div>

            <div className="fold-hairline" />

            <div style={{ padding: '0.8rem 1rem', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  Description (Optional)
                </span>
                <MessageSquare size={13} style={{ color: 'var(--text-muted)', opacity: 0.7 }} />
              </div>
              <textarea
                placeholder="Add notes, context, or goals for this space..."
                value={bucketDesc}
                onChange={(e) => setBucketDesc(e.target.value)}
                rows={3}
                style={{
                  width: '100%',
                  background: 'none',
                  border: 'none',
                  outline: 'none',
                  color: 'var(--text-primary)',
                  fontSize: '0.9rem',
                  fontWeight: 500,
                  padding: '0.15rem 0',
                  fontFamily: 'var(--font-sans)',
                  resize: 'none',
                  lineHeight: 1.45,
                  boxSizing: 'border-box'
                }}
              />
            </div>
          </div>
        </div>

        {/* Configuration Card */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          <div style={{ padding: '0.15rem 0.35rem 0 0.35rem' }}>
            <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Space Configuration
            </span>
          </div>

          <div className="fold-inner-card" style={{ padding: '0.95rem 1rem', display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
            {/* Calm Shade Picker */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
              <span style={labelStyle}>Shade</span>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', flex: 1 }}>
                {FOLD_SPACE_SHADES.map(color => {
                  const isSelected = bucketColor === color;
                  return (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setBucketColor(color)}
                      aria-label={`Select shade ${color}`}
                      style={{
                        flexShrink: 0,
                        width: '26px',
                        height: '26px',
                        borderRadius: '50%',
                        backgroundColor: color,
                        border: isSelected ? '2px solid var(--bg-card)' : 'none',
                        outline: isSelected ? '2px solid var(--fold-navy-btn)' : 'none',
                        cursor: 'pointer',
                        padding: 0
                      }}
                    />
                  );
                })}
              </div>
            </div>

            {/* Scope (Shared vs Personal) */}
            {!isSolo && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <span style={labelStyle}>Scope</span>
                <div style={chipRowStyle} className="no-scrollbar">
                  {(['shared', 'personal'] as const).map(t => {
                    const isSelected = bucketType === t;
                    const Icon = t === 'shared' ? Users : User;
                    return (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setBucketType(t)}
                        style={foldPillStyle(isSelected)}
                      >
                        <Icon size={13} />
                        <span>{t === 'shared' ? 'Shared' : 'Personal'}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Currency Picker Trigger */}
            {bucketId !== 'b-1' && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <span style={labelStyle}>Currency</span>
                <button
                  type="button"
                  onClick={() => setShowCurrencyPicker(true)}
                  style={{
                    flex: 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    background: 'var(--bg-well)',
                    border: '1px solid var(--border-color)',
                    borderRadius: '12px',
                    padding: '0.58rem 0.8rem',
                    color: 'var(--text-primary)',
                    fontSize: '0.84rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    outline: 'none'
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                    <Coins size={15} color="var(--text-secondary)" />
                    <span>{selectedCurrencyObj?.label || bucketCurrency}</span>
                  </span>
                  <ChevronDown size={15} color="var(--text-muted)" />
                </button>
              </div>
            )}

            {/* Ownership Default */}
            {!isSolo && bucketType === 'shared' && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <span style={labelStyle}>Type</span>
                <div style={chipRowStyle} className="no-scrollbar">
                  {([
                    { id: 'mine', label: 'Mine', Icon: User },
                    { id: 'ours', label: 'Ours', Icon: Users },
                    { id: 'partner', label: 'Gift', Icon: Gift }
                  ] as const).map(({ id, label, Icon }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        setBucketOwnership(id);
                        if (id !== 'ours') setBucketSplitMethod('exact');
                      }}
                      style={foldPillStyle(bucketOwnership === id)}
                    >
                      <Icon size={13} />
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Default Split Method */}
            {!isSolo && bucketOwnership === 'ours' && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <span style={labelStyle}>Split</span>
                <div style={chipRowStyle} className="no-scrollbar">
                  <button type="button" onClick={() => setBucketSplitMethod('equal')} style={foldPillStyle(bucketSplitMethod === 'equal')}>
                    {bucketSplitMethod === 'equal' && <Check size={12} />}
                    <span>50/50</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setBucketSplitMethod('income')}
                    disabled={household.incomeA === 0 || household.incomeB === 0}
                    style={foldPillStyle(bucketSplitMethod === 'income', household.incomeA === 0 || household.incomeB === 0)}
                  >
                    {bucketSplitMethod === 'income' && <Check size={12} />}
                    <span>Income</span>
                  </button>
                  <button type="button" onClick={() => setBucketSplitMethod('percentage')} style={foldPillStyle(bucketSplitMethod === 'percentage')}>
                    {bucketSplitMethod === 'percentage' && <Check size={12} />}
                    <span>% Custom</span>
                  </button>
                  <button type="button" onClick={() => setBucketSplitMethod('exact')} style={foldPillStyle(bucketSplitMethod === 'exact')}>
                    {bucketSplitMethod === 'exact' && <Check size={12} />}
                    <span>Exact</span>
                  </button>
                </div>
              </div>
            )}

            {/* Custom % Inputs */}
            {!isSolo && bucketOwnership === 'ours' && bucketSplitMethod === 'percentage' && (
              <div style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '0.5rem',
                padding: '0.75rem 0.85rem',
                background: 'var(--bg-well)',
                border: '1px solid var(--border-color)',
                borderRadius: '14px'
              }}>
                <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 700 }}>
                  Default Split Ratio (%)
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '0.25rem', minWidth: 0 }}>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}>{household.nameA} (%)</span>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="any"
                      value={splitA}
                      onChange={(e) => handleSplitAChange(e.target.value)}
                      className="form-input"
                      style={{
                        width: '100%',
                        padding: '0.45rem 0.65rem',
                        fontSize: '0.9rem',
                        fontWeight: 700,
                        textAlign: 'center',
                        background: 'var(--bg-card)'
                      }}
                    />
                  </div>
                  <div style={{ alignSelf: 'center', marginTop: '1rem', fontSize: '0.9rem', color: 'var(--text-muted)', fontWeight: 700 }}>:</div>
                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '0.25rem', minWidth: 0 }}>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textAlign: 'right', fontWeight: 600 }}>{household.nameB} (%)</span>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="any"
                      value={splitB}
                      onChange={(e) => handleSplitBChange(e.target.value)}
                      className="form-input"
                      style={{
                        width: '100%',
                        padding: '0.45rem 0.65rem',
                        fontSize: '0.9rem',
                        fontWeight: 700,
                        textAlign: 'center',
                        background: 'var(--bg-card)'
                      }}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Status when editing */}
            {isEditing && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <span style={labelStyle}>Status</span>
                <div style={chipRowStyle} className="no-scrollbar">
                  {(['active', 'closed'] as const).map(s => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setBucketStatus(s)}
                      style={foldPillStyle(bucketStatus === s)}
                    >
                      {bucketStatus === s && <Check size={12} />}
                      <span>{s === 'active' ? 'Active' : 'Closed / Past'}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Fold Navy CTA + Secondary Actions */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', marginTop: '0.25rem' }}>
          <button
            type="submit"
            className="fold-pill-navy"
            style={{
              width: '100%',
              padding: '0.88rem',
              fontSize: '0.9rem',
              fontWeight: 700,
              justifyContent: 'center',
              gap: '0.45rem'
            }}
          >
            <Check size={16} />
            <span>{isEditing ? 'Save Changes' : 'Create Space'}</span>
          </button>

          <div style={{ display: 'grid', gridTemplateColumns: (isEditing && bucketId !== 'b-1') ? '1fr 1fr' : '1fr', gap: '0.6rem' }}>
            <button
              type="button"
              onClick={onClose}
              className="fold-pill-slate"
              style={{
                width: '100%',
                padding: '0.78rem',
                fontSize: '0.85rem',
                fontWeight: 700,
                justifyContent: 'center',
                background: 'var(--bg-card)',
                border: '1px solid var(--border-color)',
                color: 'var(--text-secondary)'
              }}
            >
              Cancel
            </button>
            {isEditing && bucketId !== 'b-1' && (
              <button
                type="button"
                onClick={handleDelete}
                className="fold-pill-slate"
                style={{
                  width: '100%',
                  padding: '0.78rem',
                  fontSize: '0.85rem',
                  fontWeight: 700,
                  justifyContent: 'center',
                  color: 'var(--semantic-negative)',
                  border: '1px solid var(--semantic-negative-border)',
                  background: 'var(--semantic-negative-bg)'
                }}
              >
                Archive
              </button>
            )}
          </div>
        </div>
      </form>

      <FoldPickerSheet
        isOpen={showCurrencyPicker}
        onClose={() => setShowCurrencyPicker(false)}
        title="Space Currency"
        subtitle="Select default currency for transactions in this space"
        mode="list"
        items={currencyPickerItems}
        selectedId={bucketCurrency}
        onSelect={(code) => {
          setBucketCurrency(code);
          setShowCurrencyPicker(false);
        }}
        searchPlaceholder="Search currencies..."
      />
    </div>
  );
};

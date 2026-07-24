

import React, { useState, useEffect } from 'react';
import { useApp, CategoryIcon } from '../context/AppContext';
import { type SplitMethod } from '../types';
import { UI_TERMINOLOGY, AVAILABLE_CURRENCIES } from '../constants/appConfig';
import { MessageSquare, Check } from 'lucide-react';

interface BucketFormProps {
  bucketId?: string;
  onClose: () => void;
  onOpenIconPicker?: (currentIcon: string, color: string, callback: (emoji: string) => void) => void;
}

export const BucketForm: React.FC<BucketFormProps> = ({ bucketId, onClose, onOpenIconPicker }) => {
  const { 
    currentUser,
    buckets, 
    household, 
    addBucket, 
    editBucket, 
    deleteBucket,
    showConfirm,
    profile
  } = useApp();

  const isSolo = profile?.status === 'solo';

  const isEditing = !!bucketId;

  // Form states
  const [bucketName, setBucketName] = useState('');
  const [bucketDesc, setBucketDesc] = useState('');
  const [bucketColor, setBucketColor] = useState('#10b981');
  const [bucketType, setBucketType] = useState<'shared' | 'personal'>('shared');
  const [bucketOwnership, setBucketOwnership] = useState<'mine' | 'ours' | 'partner'>('ours');
  const [bucketSplitMethod, setBucketSplitMethod] = useState<SplitMethod>('equal');
  const [bucketIcon, setBucketIcon] = useState('🏠');
  const [bucketStatus, setBucketStatus] = useState<'active' | 'closed'>('active');
  const [bucketCurrency, setBucketCurrency] = useState(household.primaryCurrencyCode || 'INR');
  const [splitA, setSplitA] = useState<string>('50');
  const [splitB, setSplitB] = useState<string>('50');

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


  // Load existing bucket details if editing
  useEffect(() => {
    if (bucketId) {
      const bucket = buckets.find(b => b.id === bucketId);
      if (bucket) {
        setBucketName(bucket.name);
        setBucketDesc(bucket.description || '');
        setBucketColor(bucket.color);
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
  }, [bucketId, buckets, household.incomeA, household.incomeB]);

  // Force personal defaults if type is personal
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
        alert('Percentages must sum to 100%');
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
      `Archive Space`,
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

  // Chip row style helper
  const chipStyle = (isSelected: boolean, accentColor?: string) => {
    // Determine contrast-safe color if selected
    let displayColor = accentColor || 'var(--accent)';
    
    // If the color is hex-based, let's check its brightness
    if (isSelected && displayColor && displayColor.startsWith('#')) {
      const color = displayColor.slice(1);
      if (color.length === 6 || color.length === 3) {
        const r = parseInt(color.length === 3 ? color[0]+color[0] : color.slice(0, 2), 16);
        const g = parseInt(color.length === 3 ? color[1]+color[1] : color.slice(2, 4), 16);
        const b = parseInt(color.length === 3 ? color[2]+color[2] : color.slice(4, 6), 16);
        
        // YIQ brightness formula
        const yiq = (r * 299 + g * 587 + b * 114) / 1000;
        
        // Determine theme mode (default is dark-mode)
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
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }} className="animate-fade-in">
      {/* Bucket Setup Form */}
      <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
        
        {bucketId === 'b-1' && (
          <div className="info-banner-card" style={{ padding: '0.65rem 0.85rem', marginBottom: '0.2rem' }}>
            <p className="info-banner-body" style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
              🔒 <strong>Default Space:</strong> This is your primary household space. It cannot be deleted or archived, and its type is locked to Shared.
            </p>
          </div>
        )}
        
        {/* Hero Area: Bucket Icon & Name */}
        <div style={{ 
          display: 'flex', 
          alignItems: 'center', 
          gap: '1rem', 
          padding: '0.75rem 1rem', 
          background: 'var(--bg-opacity-02)', 
          border: 'var(--border-weight, 1px) solid var(--border-color)', 
          borderRadius: 'var(--radius-lg)' 
        }}>
          <div 
            onClick={() => {
              if (onOpenIconPicker) {
                onOpenIconPicker(bucketIcon, bucketColor, (emoji) => {
                  setBucketIcon(emoji);
                });
              }
            }}
            style={{
              position: 'relative',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              width: '56px',
              height: '56px',
              borderRadius: 'var(--radius-md)',
              background: 'var(--bg-opacity-03)',
              border: 'var(--border-weight, 1px) solid var(--border-color)',
              fontSize: '1.75rem',
              flexShrink: 0,
              cursor: 'pointer',
              transition: 'transform 0.2s ease, background-color 0.2s ease',
            }}
            className="hover-scale"
          >
            <CategoryIcon icon={bucketIcon || '🏠'} size={28} />
            <div style={{
              position: 'absolute',
              bottom: '-4px',
              right: '-4px',
              width: '18px',
              height: '18px',
              borderRadius: '50%',
              background: 'var(--primary)',
              border: '1.5px solid var(--border-color)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '9px',
              boxShadow: 'var(--shadow-sm)',
            }}>
              ✏️
            </div>
          </div>
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
             <span style={{ fontSize: '0.6rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{UI_TERMINOLOGY.bucket} Name</span>
            <input 
              type="text" 
              placeholder="e.g. Wedding Prep, Living Room" 
              value={bucketName} 
              onChange={(e) => setBucketName(e.target.value)} 
              className="form-input" 
              style={{ 
                fontSize: '1.4rem', 
                fontWeight: '800', 
                padding: '0.15rem 0', 
                color: 'var(--primary)',
                borderBottom: '2px solid var(--bg-opacity-15)',
                borderRadius: 0,
                background: 'none',
                width: '100%',
                margin: 0
              }}
              required
              autoFocus={!isEditing}
            />
          </div>
        </div>

        {/* Color selector */}
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label" style={{ fontSize: '0.62rem' }}>Color</label>
          <div style={{ display: 'flex', gap: '0.45rem', overflowX: 'auto', paddingBottom: '0.35rem', WebkitOverflowScrolling: 'touch', scrollbarWidth: 'none' }}>
            {['#10b981', '#8b5cf6', '#f59e0b', '#f43f5e', '#3b82f6', '#ec4899', '#06b6d4', '#14b8a6'].map(color => (
              <button
                key={color}
                type="button"
                onClick={() => setBucketColor(color)}
                style={{
                  flexShrink: 0,
                  width: '22px',
                  height: '22px',
                  borderRadius: '50%',
                  backgroundColor: color,
                  border: bucketColor === color ? '2px solid white' : '2px solid transparent',
                  cursor: 'pointer',
                  boxShadow: bucketColor === color ? '0 0 8px ' + color : 'none',
                  padding: 0
                }}
              />
            ))}
          </div>
        </div>

        {/* Description Input Card */}
        <div style={{
          background: 'var(--bg-card)',
          border: 'var(--border-weight, 1px) solid var(--border-color)',
          borderRadius: 'var(--radius-md)',
          padding: '0.65rem 0.85rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.35rem'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Description
            </span>
            <MessageSquare size={13} style={{ color: 'var(--text-muted)', flexShrink: 0, opacity: 0.5 }} />
          </div>
          <textarea 
            placeholder="Add notes, context, or goals for this space..." 
            value={bucketDesc} 
            onChange={(e) => setBucketDesc(e.target.value)} 
            rows={4}
            style={{
              width: '100%',
              background: 'none',
              border: 'none',
              outline: 'none',
              color: 'var(--text-primary)',
              fontSize: '0.88rem',
              fontWeight: 500,
              padding: '0.2rem 0',
              fontFamily: 'var(--font-sans)',
              resize: 'none',
              lineHeight: 1.5,
              boxSizing: 'border-box'
            }}
          />
        </div>

        {/* Scope (Shared vs Personal) selector */}
        {!isSolo && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', fontWeight: 600, minWidth: '52px', flexShrink: 0 }}>
              Scope
            </span>
            <div style={chipRowStyle}>
              {(['shared', 'personal'] as const).map(t => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setBucketType(t)}
                  style={chipStyle(bucketType === t)}
                >
                  {bucketType === t && <Check size={12} />}
                  <span>{t === 'shared' ? '👥 Shared' : '👤 Personal'}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Currency Selector */}
        {bucketId !== 'b-1' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', fontWeight: 600, minWidth: '52px', flexShrink: 0 }}>
              Currency
            </span>
            <div style={{ flex: 1, position: 'relative' }}>
              <select
                value={bucketCurrency}
                onChange={(e) => setBucketCurrency(e.target.value)}
                style={{
                  width: '100%',
                  background: 'var(--bg-card)',
                  border: 'var(--border-weight, 1px) solid var(--border-color)',
                  borderRadius: 'var(--radius-md)',
                  color: 'var(--text-primary)',
                  padding: '0.55rem 2rem 0.55rem 0.75rem',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  fontFamily: 'var(--font-sans)',
                  outline: 'none',
                  cursor: 'pointer',
                  appearance: 'none',
                  WebkitAppearance: 'none'
                }}
              >
                {AVAILABLE_CURRENCIES.map(cur => (
                  <option key={cur.code} value={cur.code} style={{ background: 'var(--bg-sheet)', color: 'var(--text-primary)' }}>
                    {cur.label}
                  </option>
                ))}
              </select>
              <div style={{
                position: 'absolute',
                right: '0.75rem',
                top: '50%',
                transform: 'translateY(-50%)',
                pointerEvents: 'none',
                display: 'flex',
                alignItems: 'center',
                color: 'var(--text-secondary)',
                fontSize: '0.55rem'
              }}>
                ▼
              </div>
            </div>
          </div>
        )}
 
        {/* Ownership Chip Row */}
        {!isSolo && bucketType === 'shared' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', fontWeight: 600, minWidth: '52px', flexShrink: 0 }}>
              Type
            </span>
            <div style={chipRowStyle}>
              {(['mine', 'ours', 'partner'] as const).map(o => (
                <button
                  key={o}
                  type="button"
                  onClick={() => {
                    setBucketOwnership(o);
                    if (o !== 'ours') setBucketSplitMethod('exact');
                  }}
                  style={chipStyle(bucketOwnership === o)}
                >
                  {bucketOwnership === o && <Check size={12} />}
                  <span>{o === 'mine' ? '👤 Mine' : o === 'ours' ? '👥 Ours' : '🎁 Gift'}</span>
                </button>
              ))}
            </div>
          </div>
        )}
 
        {/* Split selector chip row (only for ours) */}
        {!isSolo && bucketOwnership === 'ours' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', fontWeight: 600, minWidth: '52px', flexShrink: 0 }}>
              Split
            </span>
            <div style={chipRowStyle}>
              <button type="button" onClick={() => setBucketSplitMethod('equal')} style={chipStyle(bucketSplitMethod === 'equal')}>
                {bucketSplitMethod === 'equal' && <Check size={12} />}
                <span>50/50</span>
              </button>
              <button 
                type="button" 
                onClick={() => setBucketSplitMethod('income')} 
                disabled={household.incomeA === 0 || household.incomeB === 0}
                style={{
                  ...chipStyle(bucketSplitMethod === 'income'),
                  opacity: (household.incomeA === 0 || household.incomeB === 0) ? 0.4 : (bucketSplitMethod === 'income' ? 1 : 0.6)
                }}
              >
                {bucketSplitMethod === 'income' && <Check size={12} />}
                <span>Income</span>
              </button>
              <button type="button" onClick={() => setBucketSplitMethod('percentage')} style={chipStyle(bucketSplitMethod === 'percentage')}>
                {bucketSplitMethod === 'percentage' && <Check size={12} />}
                <span>% Custom</span>
              </button>
              <button type="button" onClick={() => setBucketSplitMethod('exact')} style={chipStyle(bucketSplitMethod === 'exact')}>
                {bucketSplitMethod === 'exact' && <Check size={12} />}
                <span>Exact</span>
              </button>
            </div>
          </div>
        )}

        {!isSolo && bucketOwnership === 'ours' && bucketSplitMethod === 'percentage' && (
          <div style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '0.45rem',
            padding: '0.75rem 0.85rem',
            background: 'var(--bg-opacity-02)',
            border: 'var(--border-weight, 1px) solid var(--border-color)',
            borderRadius: 'var(--radius-md)',
            marginTop: '-0.25rem',
            marginBottom: '0.2rem',
            animation: 'scale-up 0.18s ease'
          }}>
            <span style={{ fontSize: '0.62rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 700 }}>
              Default Custom Split Ratio (%)
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '0.2rem', minWidth: 0 }}>
                <span style={{ fontSize: '0.6rem', color: 'var(--text-muted)' }}>{household.nameA} (%)</span>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="any"
                  value={splitA}
                  onChange={(e) => handleSplitAChange(e.target.value)}
                  style={{
                    width: '100%',
                    boxSizing: 'border-box',
                    background: 'var(--bg-card)',
                    border: 'var(--border-weight, 1px) solid var(--border-color)',
                    borderRadius: 'var(--radius-sm)',
                    padding: '0.35rem 0.65rem',
                    color: 'var(--text-primary)',
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    outline: 'none',
                    textAlign: 'center',
                    fontFamily: 'var(--font-sans)'
                  }}
                />
              </div>
              <div style={{ alignSelf: 'center', marginTop: '0.85rem', fontSize: '0.82rem', color: 'var(--text-muted)', fontWeight: 700 }}>:</div>
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '0.2rem', minWidth: 0 }}>
                <span style={{ fontSize: '0.6rem', color: 'var(--text-muted)', textAlign: 'right' }}>{household.nameB} (%)</span>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="any"
                  value={splitB}
                  onChange={(e) => handleSplitBChange(e.target.value)}
                  style={{
                    width: '100%',
                    boxSizing: 'border-box',
                    background: 'var(--bg-card)',
                    border: 'var(--border-weight, 1px) solid var(--border-color)',
                    borderRadius: 'var(--radius-sm)',
                    padding: '0.35rem 0.65rem',
                    color: 'var(--text-primary)',
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    outline: 'none',
                    textAlign: 'center',
                    fontFamily: 'var(--font-sans)'
                  }}
                />
              </div>
            </div>
          </div>
        )}
 
        {/* Status selector (only shown when editing) */}
        {isEditing && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', fontWeight: 600, minWidth: '52px', flexShrink: 0 }}>
              Status
            </span>
            <div style={chipRowStyle}>
              {(['active', 'closed'] as const).map(s => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setBucketStatus(s)}
                  style={chipStyle(bucketStatus === s)}
                >
                  {bucketStatus === s && <Check size={12} />}
                  <span>{s === 'active' ? 'Active' : 'Closed / Past'}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', marginTop: '0.75rem' }}>
          <button
            type="submit"
            className="btn btn-primary"
            style={{
              width: '100%',
              padding: '0.75rem',
              borderRadius: 'var(--radius-full)',
              background: 'var(--accent)',
              border: 'none',
              color: '#faf7f2',
              fontSize: '0.8rem',
              fontWeight: 700,
              fontFamily: 'var(--font-mono)',
              textTransform: 'uppercase',
              letterSpacing: '0.06em',
              boxShadow: 'none'
            }}
          >
            {isEditing ? 'Save Changes' : 'Create Space'}
          </button>
          
          <div style={{ display: 'grid', gridTemplateColumns: (isEditing && bucketId !== 'b-1') ? '1fr 1fr' : '1fr', gap: '0.65rem' }}>
            <button
              type="button"
              onClick={onClose}
              className="btn btn-secondary"
              style={{
                padding: '0.75rem',
                borderRadius: 'var(--radius-full)',
                fontFamily: 'var(--font-mono)',
                fontSize: '0.78rem',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
                width: '100%',
                background: 'var(--bg-opacity-06)',
                border: 'var(--border-weight, 1px) solid var(--border-color)',
                color: 'var(--text-secondary)'
              }}
            >
              Cancel
            </button>
            {isEditing && bucketId !== 'b-1' && (
              <button
                type="button"
                onClick={handleDelete}
                className="btn btn-secondary"
                style={{
                  padding: '0.75rem',
                  borderRadius: 'var(--radius-full)',
                  fontFamily: 'var(--font-mono)',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                  width: '100%',
                  color: 'var(--coral)',
                  border: 'var(--border-weight, 1px) solid var(--semantic-negative-border)',
                  background: 'var(--semantic-negative-bg)'
                }}
              >
                Archive
              </button>
            )}
          </div>
        </div>

      </form>

    </div>
  );
};

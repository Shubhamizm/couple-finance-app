import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { ArrowLeft } from 'lucide-react';

interface BucketFormProps {
  bucketId?: string;
  onClose: () => void;
}

export const BucketForm: React.FC<BucketFormProps> = ({ bucketId, onClose }) => {
  const { 
    buckets, 
    savingsGoals, 
    household, 
    addBucket, 
    editBucket, 
    deleteBucket 
  } = useApp();

  const isEditing = !!bucketId;

  // Form states
  const [bucketName, setBucketName] = useState('');
  const [bucketDesc, setBucketDesc] = useState('');
  const [bucketColor, setBucketColor] = useState('#10b981');
  const [bucketOwnership, setBucketOwnership] = useState<'mine' | 'ours' | 'partner'>('ours');
  const [bucketSplitMethod, setBucketSplitMethod] = useState<'equal' | 'income' | 'percentage' | 'exact'>('equal');
  const [bucketIcon, setBucketIcon] = useState('🏠');
  const [bucketSavingsGoalId, setBucketSavingsGoalId] = useState('');
  const [bucketStatus, setBucketStatus] = useState<'active' | 'closed'>('active');

  // Load existing bucket details if editing
  useEffect(() => {
    if (bucketId) {
      const bucket = buckets.find(b => b.id === bucketId);
      if (bucket) {
        setBucketName(bucket.name);
        setBucketDesc(bucket.description || '');
        setBucketColor(bucket.color);
        setBucketOwnership(bucket.defaultOwnership);
        
        let method = bucket.defaultSplitMethod;
        if (method === 'income' && (household.incomeA === 0 || household.incomeB === 0)) {
          method = 'equal';
        }
        setBucketSplitMethod(method);
        
        setBucketIcon(bucket.icon || '🏠');
        setBucketSavingsGoalId(bucket.savingsGoalId || '');
        setBucketStatus(bucket.status || 'active');
      }
    }
  }, [bucketId, buckets, household.incomeA, household.incomeB]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bucketName.trim()) return;

    const payload = {
      name: bucketName.trim(),
      description: bucketDesc.trim() || undefined,
      color: bucketColor,
      defaultOwnership: bucketOwnership,
      defaultSplitMethod: bucketSplitMethod,
      icon: bucketIcon,
      savingsGoalId: bucketSavingsGoalId || undefined,
      status: bucketStatus
    };

    if (bucketId) {
      editBucket(bucketId, payload);
    } else {
      addBucket(payload);
    }
    onClose();
  };

  const handleDelete = () => {
    if (bucketId && window.confirm('Are you sure you want to delete this bucket? All linked expenses will retain their category but lose their bucket link.')) {
      deleteBucket(bucketId);
      onClose();
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }} className="animate-fade-in">
      {/* Back Arrow Header */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem', marginBottom: '0.25rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <button 
            type="button"
            onClick={onClose}
            style={{ 
              background: 'none', 
              border: 'none', 
              color: 'var(--text-primary)', 
              cursor: 'pointer', 
              padding: '0.25rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: '50%'
            }}
          >
            <ArrowLeft size={20} />
          </button>
          <h2 style={{ fontSize: '1.25rem', fontFamily: 'var(--font-title)', fontWeight: 700, margin: 0 }}>
            {isEditing ? 'Edit Bucket' : 'Configure Bucket'}
          </h2>
        </div>
        <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginLeft: '2.5rem' }}>
          {isEditing ? 'Modify bucket properties and status' : 'Set up custom group and split rules'}
        </p>
      </div>

      {/* Bucket Setup Form */}
      <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
        
        {/* Hero Area: Bucket Icon & Name */}
        <div style={{ 
          display: 'flex', 
          alignItems: 'center', 
          gap: '1rem', 
          padding: '0.75rem 1rem', 
          background: 'var(--bg-opacity-02)', 
          border: '1px solid var(--border-color)', 
          borderRadius: 'var(--radius-lg)' 
        }}>
          <div style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            width: '56px',
            height: '56px',
            borderRadius: 'var(--radius-md)',
            background: 'var(--bg-opacity-03)',
            border: '1px solid var(--border-color)',
            fontSize: '1.75rem',
            flexShrink: 0
          }}>
            {bucketIcon || '🏠'}
          </div>
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontSize: '0.6rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Bucket Name</span>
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
              autoFocus
            />
          </div>
        </div>

        {/* Icon slider */}
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label" style={{ fontSize: '0.62rem' }}>Icon (Emoji)</label>
          <div style={{ display: 'flex', gap: '0.35rem', overflowX: 'auto', paddingBottom: '0.35rem', WebkitOverflowScrolling: 'touch', scrollbarWidth: 'none' }}>
            {['🏠', '✈️', '🔨', '🎉', '🛍️', '🚗', '❤️', '🍔'].map(emoji => (
              <button
                key={emoji}
                type="button"
                onClick={() => setBucketIcon(emoji)}
                style={{
                  flexShrink: 0,
                  width: '32px',
                  height: '32px',
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: bucketIcon === emoji ? 'var(--bg-opacity-12)' : 'var(--bg-opacity-02)',
                  border: bucketIcon === emoji ? '1.5px solid var(--primary)' : '1px solid var(--border-color)',
                  cursor: 'pointer',
                  fontSize: '1rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: 0
                }}
              >
                {emoji}
              </button>
            ))}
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

        {/* Description */}
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label" style={{ fontSize: '0.62rem' }}>Description</label>
          <input 
            type="text" 
            placeholder="Brief description (optional)" 
            value={bucketDesc} 
            onChange={(e) => setBucketDesc(e.target.value)} 
            className="form-input" 
            style={{ padding: '0.45rem', fontSize: '0.82rem' }}
          />
        </div>

        {/* Link Goal and Ownership Row */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.1fr', gap: '0.75rem' }}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label" style={{ fontSize: '0.62rem' }}>Link Savings Goal (Optional)</label>
            <select
              value={bucketSavingsGoalId}
              onChange={(e) => setBucketSavingsGoalId(e.target.value)}
              className="form-select"
              style={{ padding: '0.42rem', fontSize: '0.8rem' }}
            >
              <option value="">None</option>
              {savingsGoals.map(goal => (
                <option key={goal.id} value={goal.id}>
                  🎯 {goal.name}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label" style={{ fontSize: '0.62rem' }}>Ownership</label>
            <div style={{ display: 'flex', gap: '0.25rem' }}>
              {(['mine', 'ours', 'partner'] as const).map(o => (
                <button
                  key={o}
                  type="button"
                  className="btn"
                  onClick={() => {
                    setBucketOwnership(o);
                    if (o !== 'ours') setBucketSplitMethod('exact');
                  }}
                  style={{
                    flex: 1,
                    padding: '0.42rem 0.2rem',
                    fontSize: '0.72rem',
                    borderRadius: 'var(--radius-full)',
                    backgroundColor: bucketOwnership === o ? 'var(--bg-opacity-08)' : 'transparent',
                    border: bucketOwnership === o ? '1px solid var(--text-secondary)' : '1px solid var(--bg-opacity-05)',
                    color: bucketOwnership === o ? 'var(--text-primary)' : 'var(--text-secondary)'
                  }}
                >
                  {o === 'mine' ? 'Mine' : o === 'ours' ? 'Ours' : 'Gift'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Split selector (only for ours) */}
        {bucketOwnership === 'ours' && (
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label" style={{ fontSize: '0.62rem' }}>Default Split Method</label>
            <select
              value={bucketSplitMethod}
              onChange={(e) => setBucketSplitMethod(e.target.value as any)}
              className="form-select"
              style={{ padding: '0.42rem', fontSize: '0.8rem' }}
            >
              <option value="equal">Equal 50/50</option>
              <option value="income" disabled={household.incomeA === 0 || household.incomeB === 0}>Income Share</option>
              <option value="percentage">Custom %</option>
              <option value="exact">Exact Amount</option>
            </select>
          </div>
        )}

        {/* Status selector (only shown when editing) */}
        {isEditing && (
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label" style={{ fontSize: '0.62rem' }}>Bucket Status</label>
            <div style={{ display: 'flex', gap: '0.25rem' }}>
              {(['active', 'closed'] as const).map(s => (
                <button
                  key={s}
                  type="button"
                  className="btn"
                  onClick={() => setBucketStatus(s)}
                  style={{
                    flex: 1,
                    padding: '0.42rem 0.25rem',
                    fontSize: '0.72rem',
                    borderRadius: 'var(--radius-full)',
                    backgroundColor: bucketStatus === s ? 'var(--bg-opacity-08)' : 'transparent',
                    border: bucketStatus === s ? '1px solid var(--text-secondary)' : '1px solid var(--bg-opacity-05)',
                    color: bucketStatus === s ? 'var(--text-primary)' : 'var(--text-secondary)'
                  }}
                >
                  {s === 'active' ? 'Active' : 'Closed / Past'}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.25rem' }}>
          <button 
            type="button" 
            onClick={onClose}
            className="btn btn-secondary" 
            style={{ flex: 1, padding: '0.5rem', fontSize: '0.75rem', borderRadius: 'var(--radius-full)' }}
          >
            Cancel
          </button>
          {isEditing && bucketId !== 'b-1' && (
            <button 
              type="button" 
              onClick={handleDelete}
              className="btn btn-secondary" 
              style={{ 
                flex: 1, 
                padding: '0.5rem', 
                fontSize: '0.75rem', 
                borderRadius: 'var(--radius-full)', 
                color: 'var(--coral)', 
                border: '1px solid rgba(244,63,94,0.15)', 
                background: 'rgba(244,63,94,0.02)' 
              }}
            >
              Delete
            </button>
          )}
          <button 
            type="submit" 
            className="btn btn-primary" 
            style={{ flex: 1.5, padding: '0.5rem', fontSize: '0.75rem', borderRadius: 'var(--radius-full)', fontWeight: 700 }}
          >
            Save
          </button>
        </div>

      </form>
    </div>
  );
};

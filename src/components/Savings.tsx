import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { Calendar, Check, ArrowLeft, Info, X, MessageSquare, CreditCard, Users, MoreVertical, Target, Star, PiggyBank, ChevronRight } from 'lucide-react';
import { FoldAmount } from './FoldAmount';
import { FoldWidget } from './FoldWidget';
import { handleNumberInputChange } from '../utils/numberHelpers';
import { IOS_HAPTIC_SWITCH_ID, isHapticEnabled, triggerNativeHaptic } from '../utils/nativeHaptics';

interface SavingsProps {
  onGoalClick: (goalId: string) => void;
  isAddingGoal: boolean;
  setIsAddingGoal: (val: boolean) => void;
  onBack?: () => void;
  onOpenSettings?: () => void;
}

export const Savings: React.FC<SavingsProps> = ({ onGoalClick, isAddingGoal, setIsAddingGoal, onBack, onOpenSettings }) => {
  const { 
    savingsGoals, 
    addSavingsGoal, 
    household,
    focusGoalId,
    showAlert,
    showDatePicker,
    profile
  } = useApp();

  const isSolo = profile?.status === 'solo';
  const hapticsEnabled = isHapticEnabled();

  const [typeFilter, setTypeFilter] = useState<'all' | 'shared' | 'personal'>('all');

  const filteredGoals = savingsGoals.filter(goal => {
    if (typeFilter === 'all') return true;
    const goalType = goal.type || 'shared';
    return goalType === typeFilter;
  });

  const cSign = household.currency || '₹';

  // UI state toggles
  const [showInfo, setShowInfo] = useState(() => localStorage.getItem('hide_savings_info_toggle') === 'false');

  // New Goal Form
  const [goalName, setGoalName] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [goalDesc, setGoalDesc] = useState('');
  const [goalType, setGoalType] = useState<'shared' | 'personal'>('shared');

  const handleCreateGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = parseFloat(targetAmount.replace(/,/g, ''));
    if (!goalName.trim() || isNaN(target) || target <= 0) {
      await showAlert('Missing Details', 'Please enter a goal name and a valid target amount.');
      return;
    }
    triggerNativeHaptic('medium', hapticsEnabled);
    addSavingsGoal({
      name: goalName.trim(),
      targetAmount: target,
      currentAmount: 0,
      targetDate: targetDate || new Date().toISOString().split('T')[0],
      description: goalDesc.trim(),
      type: goalType
    });
    setGoalName('');
    setTargetAmount('');
    setTargetDate('');
    setGoalDesc('');
    setGoalType('shared');
    setIsAddingGoal(false);
  };

  const renderFormRowLabel = (icon: React.ReactNode, label: string) => (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '0.58rem',
        fontSize: '0.84rem',
        fontWeight: 600,
        color: 'var(--text-primary)',
        flexShrink: 0,
      }}
    >
      <span style={{ display: 'inline-flex', color: 'var(--text-primary)', flexShrink: 0 }}>{icon}</span>
      <span>{label}</span>
    </span>
  );

  const formatGoalDate = (dateStr?: string) => {
    if (!dateStr) return 'Select date';
    const d = new Date(dateStr + 'T00:00:00');
    if (Number.isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
      {isAddingGoal ? (
        /* Dedicated Fold Creation View */
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }} className="animate-fade-in">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.6rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0 }}>
              <button 
                type="button"
                onClick={() => {
                  triggerNativeHaptic('light', hapticsEnabled);
                  setIsAddingGoal(false);
                  setGoalName('');
                  setTargetAmount('');
                  setTargetDate('');
                  setGoalDesc('');
                }}
                aria-label="Go back"
                className="fold-circle-close-btn"
              >
                <ArrowLeft size={17} />
              </button>
              <h2 style={{ fontSize: '1.2rem', fontFamily: 'var(--font-title)', fontWeight: 800, letterSpacing: '-0.02em', margin: 0 }}>
                New Savings Goal
              </h2>
            </div>
            <span style={{ width: '36px', flexShrink: 0 }} />
          </div>

          <form onSubmit={handleCreateGoal} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            <div className="fold-inner-card" style={{ overflow: 'hidden' }}>
              {/* Goal Name */}
              <div className="fold-form-row" style={{ display: 'flex', alignItems: 'center', gap: '0.58rem', paddingTop: '0.85rem', paddingBottom: '0.85rem' }}>
                <Target size={16} style={{ color: 'var(--text-primary)', flexShrink: 0 }} />
                <input 
                  type="text" 
                  placeholder="Goal name (e.g. Vacation Fund)" 
                  value={goalName} 
                  onChange={(e) => setGoalName(e.target.value)} 
                  style={{
                    flex: 1,
                    minWidth: 0,
                    background: 'none',
                    border: 'none',
                    outline: 'none',
                    color: 'var(--text-primary)',
                    fontSize: '0.94rem',
                    fontWeight: 700,
                    padding: 0,
                    fontFamily: 'var(--font-title)'
                  }}
                  required
                />
              </div>

              {/* Scope Row */}
              {!isSolo && (
                <div className="fold-form-row" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.65rem' }}>
                  {renderFormRowLabel(<Users size={16} />, 'Scope')}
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
                    {(['shared', 'personal'] as const).map(t => {
                      const isSelected = goalType === t;
                      return (
                        <button
                          key={t}
                          type="button"
                          onClick={() => {
                            triggerNativeHaptic('light', hapticsEnabled);
                            setGoalType(t);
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
                          {t === 'shared' ? 'Shared' : 'Personal'}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Target Amount Row */}
              <div className="fold-form-row" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.65rem' }}>
                {renderFormRowLabel(<CreditCard size={16} />, 'Target amount')}
                <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'flex-end', gap: '0.2rem', flex: 1, minWidth: 0 }}>
                  <span style={{ fontSize: '0.84rem', fontWeight: 600, color: targetAmount ? 'var(--text-primary)' : 'var(--text-muted)' }}>
                    {cSign}
                  </span>
                  <input 
                    type="text" 
                    inputMode="decimal"
                    className="tabular"
                    placeholder="0"
                    value={targetAmount} 
                    onChange={(e) => handleNumberInputChange(e, setTargetAmount)} 
                    style={{
                      width: '100%',
                      maxWidth: '140px',
                      background: 'none',
                      border: 'none',
                      outline: 'none',
                      color: 'var(--text-primary)',
                      fontSize: '0.84rem',
                      fontWeight: 600,
                      padding: 0,
                      textAlign: 'right',
                      fontFamily: 'var(--font-sans)'
                    }}
                    required
                  />
                </div>
              </div>

              {/* Target Date Row */}
              <div 
                className="fold-form-row"
                onClick={async () => {
                  triggerNativeHaptic('light', hapticsEnabled);
                  const selected = await showDatePicker(targetDate);
                  if (selected) setTargetDate(selected);
                }}
                style={{ 
                  display: 'flex', 
                  alignItems: 'center', 
                  justifyContent: 'space-between',
                  gap: '0.65rem',
                  cursor: 'pointer',
                }}
              >
                {renderFormRowLabel(<Calendar size={16} />, 'Target date')}
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', minWidth: 0 }}>
                  <span
                    className="tabular"
                    style={{
                      fontSize: '0.84rem',
                      fontWeight: targetDate ? 600 : 500,
                      color: targetDate ? 'var(--text-primary)' : 'var(--text-muted)',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {formatGoalDate(targetDate)}
                  </span>
                  <ChevronRight size={14} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                </div>
              </div>

              {/* Description Row */}
              <div className="fold-form-row" style={{ display: 'flex', alignItems: 'center', gap: '0.58rem' }}>
                <MessageSquare size={16} style={{ color: 'var(--text-primary)', flexShrink: 0 }} />
                <input 
                  type="text" 
                  placeholder="Note (optional)" 
                  value={goalDesc} 
                  onChange={(e) => setGoalDesc(e.target.value)} 
                  style={{
                    flex: 1,
                    minWidth: 0,
                    background: 'none',
                    border: 'none',
                    outline: 'none',
                    color: 'var(--text-primary)',
                    fontSize: '0.84rem',
                    fontWeight: 500,
                    padding: 0,
                    fontFamily: 'var(--font-sans)'
                  }}
                />
              </div>
            </div>

            <button
              type="submit"
              className="fold-pill-navy"
              style={{
                width: '100%',
                padding: '0.82rem 1rem',
                justifyContent: 'center',
                fontSize: '0.88rem',
                fontWeight: 700,
                gap: '0.4rem',
              }}
            >
              <Check size={15} />
              <span>Create Goal</span>
            </button>
          </form>
        </div>
      ) : (
        /* Main Savings List View */
        <>
          {/* Header */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', minHeight: '36px', width: '100%' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                {onBack && (
                  <button 
                    type="button"
                    onClick={() => {
                      triggerNativeHaptic('light', hapticsEnabled);
                      onBack();
                    }}
                    style={{ 
                      background: 'none', 
                      border: 'none', 
                      color: 'var(--text-primary)', 
                      cursor: 'pointer', 
                      padding: '0.25rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderRadius: '50%',
                    }}
                    aria-label="Go back"
                  >
                    <ArrowLeft size={20} />
                  </button>
                )}
                <h2 style={{ fontSize: '1.55rem', fontFamily: 'var(--font-title)', fontWeight: 800, letterSpacing: '-0.02em', margin: 0, color: 'var(--text-primary)' }}>
                  Savings
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    const nextVal = !showInfo;
                    setShowInfo(nextVal);
                    localStorage.setItem('hide_savings_info_toggle', nextVal ? 'false' : 'true');
                  }}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: showInfo ? 'var(--accent)' : 'var(--text-muted)',
                    cursor: 'pointer',
                    padding: '4px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: '50%',
                  }}
                  title="Toggle help information"
                >
                  <Info size={14} />
                </button>
              </div>

              {onOpenSettings && (
                <button
                  type="button"
                  onClick={onOpenSettings}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--text-muted)',
                    cursor: 'pointer',
                    padding: '4px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: '50%',
                  }}
                  title="Page settings"
                >
                  <MoreVertical size={20} />
                </button>
              )}
            </div>

            {/* Fold Filter Pills */}
            {!isSolo && (
              <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                {(['all', 'shared', 'personal'] as const).map((filterKey) => {
                  const active = typeFilter === filterKey;
                  return (
                    <label
                      key={filterKey}
                      htmlFor={hapticsEnabled ? IOS_HAPTIC_SWITCH_ID : undefined}
                      role="button"
                      tabIndex={0}
                      onClick={() => {
                        triggerNativeHaptic('light', hapticsEnabled, { skipIosSwitch: true });
                        setTypeFilter(filterKey);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          triggerNativeHaptic('light', hapticsEnabled);
                          setTypeFilter(filterKey);
                        }
                      }}
                      style={{
                        padding: '0.34rem 0.78rem',
                        fontSize: '0.75rem',
                        fontWeight: active ? 700 : 600,
                        borderRadius: '9999px',
                        background: active ? 'var(--fold-navy-btn)' : 'var(--fold-slate-btn)',
                        color: active ? 'var(--fold-navy-btn-text)' : 'var(--text-primary)',
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                        touchAction: 'manipulation',
                        userSelect: 'none',
                        WebkitUserSelect: 'none',
                        transition: 'background 0.16s ease, color 0.16s ease',
                      }}
                    >
                      {filterKey === 'all' ? 'All' : filterKey === 'shared' ? 'Shared' : 'Personal'}
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          {showInfo && (
            <div className="info-banner-card animate-fade-in">
              <div className="info-banner-header">
                <div className="info-banner-title">
                  <Info size={16} style={{ color: 'var(--accent)' }} />
                  <span>Savings Goals</span>
                </div>
                <button 
                  type="button" 
                  className="info-banner-close"
                  onClick={() => {
                    localStorage.setItem('hide_savings_info_toggle', 'true');
                    setShowInfo(false);
                  }}
                >
                  <X size={14} />
                </button>
              </div>
              <p className="info-banner-body">
                Plan your future together by creating dedicated savings pools. Track target amounts, target dates, contributions by partner, and projected completion velocity.
              </p>
            </div>
          )}

          {/* Fold Summary Card */}
          {savingsGoals.length > 0 && (() => {
            const totalSaved = filteredGoals.reduce((sum, g) => sum + g.currentAmount, 0);
            const totalTarget = filteredGoals.reduce((sum, g) => sum + g.targetAmount, 0);
            const percentage = totalTarget > 0 ? Math.round((totalSaved / totalTarget) * 100) : 0;
            const summaryTitle = typeFilter === 'personal'
              ? 'Personal Goals'
              : typeFilter === 'shared'
                ? 'Shared Goals'
                : 'Savings Summary';
            const barColor = percentage >= 100 ? 'var(--semantic-positive)' : 'var(--fold-blue)';

            return (
              <FoldWidget
                icon={<PiggyBank size={15} />}
                title={summaryTitle}
                rightAction={
                  <span className="fold-tag-pill tabular" style={{ background: 'var(--bg-card)', color: 'var(--text-primary)' }}>
                    {filteredGoals.length} {filteredGoals.length === 1 ? 'goal' : 'goals'}
                  </span>
                }
                bodyStyle={{ padding: '0.95rem 1rem', display: 'flex', flexDirection: 'column', gap: '0.8rem' }}
              >
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '0.12rem' }}>
                    <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 600 }}>Saved so far</span>
                    <FoldAmount value={Math.round(totalSaved)} sign="" overridePrecision={0} fontSize="1.28rem" />
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '0.12rem', paddingLeft: '0.85rem', borderLeft: '1px solid var(--fold-divider)' }}>
                    <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 600 }}>Target goal</span>
                    <FoldAmount value={Math.round(totalTarget)} sign="" overridePrecision={0} fontSize="1.28rem" />
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.42rem', borderTop: '1px solid var(--fold-divider)', paddingTop: '0.7rem' }}>
                  <div className="progress-container" style={{ height: '7px' }}>
                    <div
                      className="progress-bar"
                      style={{
                        width: `${Math.min(percentage, 100)}%`,
                        background: barColor
                      }}
                    />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="tabular" style={{ color: barColor, fontWeight: 700, fontSize: '0.74rem' }}>
                      {percentage}% funded
                    </span>
                    <span className="tabular" style={{ color: 'var(--text-secondary)', fontWeight: 600, fontSize: '0.74rem' }}>
                      {cSign}{Math.round(Math.max(0, totalTarget - totalSaved)).toLocaleString()} remaining
                    </span>
                  </div>
                </div>
              </FoldWidget>
            );
          })()}

          {/* Goals List */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
            {filteredGoals.length === 0 ? (
              <div className="fold-inner-card" style={{ padding: '2.25rem 1.25rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.84rem' }}>
                {savingsGoals.length === 0
                  ? 'No savings goals yet. Tap + to start a shared goal.'
                  : 'No matching savings goals found.'}
              </div>
            ) : (
              [...filteredGoals].sort((x, y) => x.name.localeCompare(y.name)).map((goal) => {
                const percent = goal.targetAmount > 0 ? (goal.currentAmount / goal.targetAmount) * 100 : 0;
                const isComplete = percent >= 100;
                const ringColor = isComplete ? 'var(--semantic-positive)' : 'var(--fold-blue)';

                const today = new Date();
                const tDateObj = new Date(goal.targetDate);
                const msRemaining = tDateObj.getTime() - today.getTime();
                const daysRemaining = Math.max(0, Math.ceil(msRemaining / (1000 * 60 * 60 * 24)));

                let velocity = 0;
                if (goal.contributions && goal.contributions.length > 0) {
                  const sortedContribs = [...goal.contributions].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
                  const firstDate = new Date(sortedContribs[0].date);
                  const msElapsed = today.getTime() - firstDate.getTime();
                  const daysElapsed = Math.ceil(msElapsed / (1000 * 60 * 60 * 24));
                  velocity = daysElapsed > 0 ? goal.currentAmount / daysElapsed : goal.currentAmount;
                }
                const velocityPerMonth = velocity * 30;
                const remainingAmount = Math.max(0, goal.targetAmount - goal.currentAmount);
                const projectedDays = velocity > 0 ? remainingAmount / velocity : Infinity;

                let isOnTrack = true;
                if (remainingAmount > 0) {
                  if (daysRemaining <= 0) {
                    isOnTrack = false;
                  } else if (velocity > 0) {
                    isOnTrack = projectedDays <= daysRemaining;
                  }
                }

                const radius = 21;
                const circumference = 2 * Math.PI * radius;
                const strokeDashoffset = circumference * (1 - Math.min(percent, 100) / 100);

                return (
                  <div
                    key={goal.id}
                    className="fold-inner-card clickable"
                    style={{
                      padding: '0.95rem 1rem',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.85rem',
                      cursor: 'pointer'
                    }}
                    onClick={() => {
                      triggerNativeHaptic('light', hapticsEnabled);
                      onGoalClick(goal.id);
                    }}
                  >
                    <div style={{ position: 'relative', width: '48px', height: '48px', flexShrink: 0 }}>
                      <svg width="48" height="48" viewBox="0 0 50 50">
                        <circle cx="25" cy="25" r={radius} fill="transparent" stroke="var(--bg-well)" strokeWidth="4" />
                        <circle
                          cx="25"
                          cy="25"
                          r={radius}
                          fill="transparent"
                          stroke={ringColor}
                          strokeWidth="4"
                          strokeDasharray={circumference}
                          strokeDashoffset={strokeDashoffset}
                          strokeLinecap="round"
                          transform="rotate(-90 25 25)"
                          style={{ transition: 'stroke-dashoffset 0.4s ease-in-out' }}
                        />
                      </svg>
                      <div
                        className="tabular"
                        style={{
                          position: 'absolute',
                          inset: 0,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '0.68rem',
                          fontWeight: 800,
                          color: 'var(--text-primary)'
                        }}
                      >
                        {Math.round(percent)}%
                      </div>
                    </div>

                    <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.65rem' }}>
                        <div style={{ minWidth: 0 }}>
                          <h3
                            style={{
                              fontSize: '0.95rem',
                              fontFamily: 'var(--font-title)',
                              fontWeight: 700,
                              color: 'var(--text-primary)',
                              margin: 0,
                              display: 'flex',
                              alignItems: 'center',
                              gap: '0.32rem',
                            }}
                          >
                            {goal.id === focusGoalId && (
                              <Star size={12} fill="var(--accent)" style={{ color: 'var(--accent)', flexShrink: 0 }} />
                            )}
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {goal.name}
                            </span>
                          </h3>
                          {goal.description && (
                            <p style={{ fontSize: '0.73rem', color: 'var(--text-muted)', marginTop: '0.12rem', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {goal.description}
                            </p>
                          )}
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.32rem', flexWrap: 'wrap', marginTop: '0.28rem' }}>
                            {!isSolo && (
                              <span className="fold-tag-pill">
                                {goal.type === 'personal' ? 'Personal' : 'Shared'}
                              </span>
                            )}
                            {percent < 100 && (
                              <span
                                className="fold-tag-pill"
                                style={{
                                  borderColor: isOnTrack ? 'var(--semantic-positive-border)' : 'var(--semantic-negative-border)',
                                  background: isOnTrack ? 'var(--semantic-positive-bg)' : 'var(--semantic-negative-bg)',
                                  color: isOnTrack ? 'var(--semantic-positive)' : 'var(--semantic-negative)'
                                }}
                              >
                                {isOnTrack ? 'On Track' : 'Behind'}
                              </span>
                            )}
                          </div>
                        </div>

                        <div style={{ textAlign: 'right', flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
                          <FoldAmount
                            value={Math.round(goal.currentAmount)}
                            sign=""
                            overridePrecision={0}
                            fontSize="1.04rem"
                            color={isComplete ? 'var(--semantic-positive)' : 'var(--text-primary)'}
                          />
                          <span className="tabular" style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '0.06rem' }}>
                            of {cSign}{Math.round(goal.targetAmount).toLocaleString()}
                          </span>
                        </div>
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.7rem', color: 'var(--text-secondary)', borderTop: '1px solid var(--fold-divider)', paddingTop: '0.4rem' }}>
                        <span className="tabular" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.28rem' }}>
                          <Calendar size={11} style={{ color: 'var(--text-muted)' }} />
                          <span>Target {formatGoalDate(goal.targetDate)}</span>
                        </span>
                        {percent < 100 && velocityPerMonth > 0 && (
                          <span className="tabular" style={{ color: 'var(--text-muted)', fontWeight: 600 }}>
                            {cSign}{Math.round(velocityPerMonth).toLocaleString()}/mo avg
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </>
      )}
    </div>
  );
};

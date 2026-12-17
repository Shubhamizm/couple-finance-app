

import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { Calendar, Check, ArrowLeft, Info, X, Type, MessageSquare, CreditCard, Users, User, MoreVertical, Target, Star } from 'lucide-react';
import { FoldAmount } from './FoldAmount';
import { handleNumberInputChange } from '../utils/numberHelpers';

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
    showDatePicker,
    profile
  } = useApp();

  const isSolo = profile?.status === 'solo';

  const [typeFilter, setTypeFilter] = useState<'all' | 'shared' | 'personal'>('all');

  const filteredGoals = savingsGoals.filter(goal => {
    if (typeFilter === 'all') return true;
    const goalType = goal.type || 'shared';
    return goalType === typeFilter;
  });

  const cSign = household.currency || '₹';

  const chipRowStyle: React.CSSProperties = {
    display: 'flex',
    gap: '0.4rem',
    overflowX: 'auto',
    paddingBottom: '0.15rem',
    WebkitOverflowScrolling: 'touch',
    scrollbarWidth: 'none',
    msOverflowStyle: 'none'
  };

  // UI state toggles
  const [showInfo, setShowInfo] = useState(() => localStorage.getItem('hide_savings_info_toggle') === 'false');

  // New Goal Form
  const [goalName, setGoalName] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [goalDesc, setGoalDesc] = useState('');
  const [goalType, setGoalType] = useState<'shared' | 'personal'>('shared');

  const handleCreateGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const target = parseFloat(targetAmount.replace(/,/g, ''));
    if (!goalName.trim() || isNaN(target) || target <= 0) {
      alert('Please fill out name and a valid target amount.');
      return;
    }
    addSavingsGoal({
      name: goalName.trim(),
      targetAmount: target,
      currentAmount: 0,
      targetDate: targetDate || new Date().toISOString().split('T')[0],
      description: goalDesc.trim(),
      type: goalType
    });
    // Reset
    setGoalName('');
    setTargetAmount('');
    setTargetDate('');
    setGoalDesc('');
    setGoalType('shared');
    setIsAddingGoal(false);
  };

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {isAddingGoal ? (
        /* Dedicated Full-Page Creation View */
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }} className="animate-fade-in">
          {/* Back Arrow Header */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem', marginBottom: '0.25rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <button 
                type="button"
                onClick={() => {
                  setIsAddingGoal(false);
                  setGoalName('');
                  setTargetAmount('');
                  setTargetDate('');
                  setGoalDesc('');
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
                  borderRadius: '50%'
                }}
              >
                <ArrowLeft size={20} />
              </button>
              <h2 style={{ fontSize: '1.25rem', fontFamily: 'var(--font-title)', fontWeight: 700, margin: 0 }}>Create Savings Target</h2>
            </div>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginLeft: '2.5rem' }}>Build shared savings goals for the future</p>
          </div>



          {/* Goal creation Form */}
          <form onSubmit={handleCreateGoal} className="fold-well" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <div className="fold-inner-card" style={{ padding: '0.95rem 1rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            {/* Scope (Shared vs Personal) selector */}
            {!isSolo && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '0.1rem' }}>
                <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 600, minWidth: '52px', flexShrink: 0 }}>
                  Scope
                </span>
                <div style={chipRowStyle}>
                  {(['shared', 'personal'] as const).map(t => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setGoalType(t)}
                      className={`filter-chip-item ${goalType === t ? 'active' : ''}`}
                      style={{
                        padding: '0.35rem 0.78rem',
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        cursor: 'pointer'
                      }}
                    >
                      {t === 'shared' ? <Users size={12} /> : <User size={12} />}
                      <span>{t === 'shared' ? 'Shared' : 'Personal'}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Goal Name Input Card */}
            <div style={{
              background: 'var(--bg-card)',
              border: 'var(--border-weight, 1px) solid var(--border-color)',
              borderRadius: 'var(--radius-md)',
              padding: '0.15rem 0.85rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem'
            }}>
              <input 
                type="text" 
                placeholder="Goal Name (e.g., Vacation Fund)" 
                value={goalName} 
                onChange={(e) => setGoalName(e.target.value)} 
                style={{
                  flex: 1,
                  background: 'none',
                  border: 'none',
                  outline: 'none',
                  color: 'var(--text-primary)',
                  fontSize: '0.88rem',
                  fontWeight: 500,
                  padding: '0.65rem 0',
                  fontFamily: 'var(--font-sans)'
                }}
                required
              />
              <Type size={16} style={{ color: 'var(--text-muted)', flexShrink: 0, opacity: 0.5 }} />
            </div>

            {/* Target Amount & Target Date Row */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
              {/* Target Amount Input Card */}
              <div style={{
                background: 'var(--bg-card)',
                border: 'var(--border-weight, 1px) solid var(--border-color)',
                borderRadius: 'var(--radius-md)',
                padding: '0.15rem 0.85rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem'
              }}>
                <input 
                  type="text" 
                  inputMode="decimal"
                  placeholder={`Target (${cSign})`}
                  value={targetAmount} 
                  onChange={(e) => handleNumberInputChange(e, setTargetAmount)} 
                  style={{
                    flex: 1,
                    background: 'none',
                    border: 'none',
                    outline: 'none',
                    color: 'var(--text-primary)',
                    fontSize: '0.88rem',
                    fontWeight: 500,
                    padding: '0.65rem 0',
                    fontFamily: 'var(--font-sans)'
                  }}
                  required
                />
                <CreditCard size={16} style={{ color: 'var(--text-muted)', flexShrink: 0, opacity: 0.5 }} />
              </div>

              {/* Target Date Picker Card */}
              <div 
                onClick={async () => {
                  const selected = await showDatePicker(targetDate);
                  if (selected) setTargetDate(selected);
                }}
                style={{ 
                  display: 'flex', 
                  alignItems: 'center', 
                  justifyContent: 'space-between',
                  padding: '0.65rem 0.85rem',
                  background: 'var(--bg-card)',
                  border: 'var(--border-weight, 1px) solid var(--border-color)',
                  borderRadius: 'var(--radius-md)',
                  cursor: 'pointer',
                  position: 'relative'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', overflow: 'hidden' }}>
                  <Calendar size={18} style={{ color: 'var(--accent)', flexShrink: 0 }} />
                  <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-primary)', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>
                    {targetDate ? targetDate : 'Target Date'}
                  </span>
                </div>
              </div>
            </div>

            {/* Description Input Card */}
            <div style={{
              background: 'var(--bg-card)',
              border: 'var(--border-weight, 1px) solid var(--border-color)',
              borderRadius: 'var(--radius-md)',
              padding: '0.15rem 0.85rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem'
            }}>
              <input 
                type="text" 
                placeholder="Description (Optional)" 
                value={goalDesc} 
                onChange={(e) => setGoalDesc(e.target.value)} 
                style={{
                  flex: 1,
                  background: 'none',
                  border: 'none',
                  outline: 'none',
                  color: 'var(--text-primary)',
                  fontSize: '0.88rem',
                  fontWeight: 500,
                  padding: '0.65rem 0',
                  fontFamily: 'var(--font-sans)'
                }}
              />
              <MessageSquare size={16} style={{ color: 'var(--text-muted)', flexShrink: 0, opacity: 0.5 }} />
            </div>

            </div>

            <button type="submit" className="fold-pill-navy" style={{ width: '100%', padding: '0.72rem 1rem', justifyContent: 'center', fontSize: '0.82rem' }}>
              <Check size={15} />
              <span>Create Goal</span>
            </button>
          </form>
        </div>
      ) : (
        /* Main Savings List View */
        <>
          {/* Consolidated Header (Redesigned Dashboard Card Layout) */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', marginBottom: '1.2rem' }}>
            {/* Row 1: Title and Actions */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', minHeight: '36px', width: '100%' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                {onBack && (
                  <button 
                    type="button"
                    onClick={onBack}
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
                      transition: 'background-color 0.2s',
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'var(--bg-card-hover)'}
                    onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                  >
                    <ArrowLeft size={20} />
                  </button>
                )}
                <h2 style={{ fontSize: '1.55rem', fontFamily: 'var(--font-title)', fontWeight: 800, letterSpacing: '-0.02em', margin: 0, color: 'var(--text-primary)' }}>Savings</h2>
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
                    transition: 'all 0.2s',
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'var(--bg-card-hover)'}
                  onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                  title="Toggle help information"
                >
                  <Info size={14} />
                </button>
              </div>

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
                  transition: 'all 0.2s',
                }}
                onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'var(--bg-card-hover)'}
                onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                title="Page settings"
              >
                <MoreVertical size={20} />
              </button>
            </div>

            {/* Row 1.5: Filter Chips for Personal & Shared */}
            {!isSolo && (
              <div style={{ 
                display: 'flex', 
                gap: '0.45rem', 
                alignItems: 'center',
                marginTop: '-0.25rem',
                marginBottom: '0.15rem'
              }}>
                <button
                  type="button"
                  onClick={() => setTypeFilter('all')}
                  style={{
                    padding: '0 0.75rem',
                    fontSize: '0.7rem',
                    borderRadius: 'var(--radius-full)',
                    background: typeFilter === 'all' ? 'var(--fold-pill-bg)' : 'var(--bg-card)',
                    border: 'var(--border-weight, 1px) solid ' + (typeFilter === 'all' ? 'var(--text-secondary)' : 'var(--border-color)'),
                    color: typeFilter === 'all' ? 'var(--text-primary)' : 'var(--text-secondary)',
                    cursor: 'pointer',
                    fontWeight: 600,
                    height: '26px',
                    display: 'flex',
                    alignItems: 'center',
                    transition: 'all 0.2s ease'
                  }}
                >
                  All
                </button>
                <button
                  type="button"
                  onClick={() => setTypeFilter('shared')}
                  style={{
                    padding: '0 0.75rem',
                    fontSize: '0.7rem',
                    borderRadius: 'var(--radius-full)',
                    background: typeFilter === 'shared' ? 'var(--primary-light)' : 'var(--bg-card)',
                    border: 'var(--border-weight, 1px) solid ' + (typeFilter === 'shared' ? 'var(--primary)' : 'var(--border-color)'),
                    color: typeFilter === 'shared' ? 'var(--primary-hover)' : 'var(--text-secondary)',
                    cursor: 'pointer',
                    fontWeight: 600,
                    height: '26px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.3rem',
                    transition: 'all 0.2s ease'
                  }}
                >
                  <Users size={11} />
                  <span>Shared</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTypeFilter('personal')}
                  style={{
                    padding: '0 0.75rem',
                    fontSize: '0.7rem',
                    borderRadius: 'var(--radius-full)',
                    background: typeFilter === 'personal' ? 'var(--accent-light)' : 'var(--bg-card)',
                    border: 'var(--border-weight, 1px) solid ' + (typeFilter === 'personal' ? 'var(--accent)' : 'var(--border-color)'),
                    color: typeFilter === 'personal' ? 'var(--badge-accent-text-color, #a78bfa)' : 'var(--text-secondary)',
                    cursor: 'pointer',
                    fontWeight: 600,
                    height: '26px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.3rem',
                    transition: 'all 0.2s ease'
                  }}
                >
                  <User size={11} />
                  <span>Personal</span>
                </button>
              </div>
            )}

            {/* Row 2: Redesigned Premium Summary Stats Card */}
            {savingsGoals.length > 0 && (() => {
              const totalSaved = filteredGoals.reduce((sum, g) => sum + g.currentAmount, 0);
              const targetAmount = filteredGoals.reduce((sum, g) => sum + g.targetAmount, 0);
              const percentage = targetAmount > 0 ? Math.round((totalSaved / targetAmount) * 100) : 0;
              
              const accentColor = typeFilter === 'shared' ? 'var(--semantic-positive)' : 'var(--accent)';
              
              const savedLabel = typeFilter === 'personal' 
                ? 'Personal Saved' 
                : typeFilter === 'shared' 
                  ? 'Shared Saved' 
                  : 'Total Saved';
                  
              const targetLabel = typeFilter === 'personal' 
                ? 'Personal Target' 
                : typeFilter === 'shared' 
                  ? 'Shared Target' 
                  : 'Target Goal';
                  
              const progressLabel = typeFilter === 'personal' 
                ? 'Personal Progress' 
                : typeFilter === 'shared' 
                  ? 'Shared Progress' 
                  : 'Overall Progress';

              return (
                <div className="fold-well animate-fade-in">
                  <div
                    className="fold-inner-card"
                    style={{
                      padding: '1rem 1.1rem',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.85rem'
                    }}
                  >
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                        <span style={{ fontSize: '0.64rem', textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-muted)', fontWeight: 700 }}>
                          {savedLabel}
                        </span>
                        <span className="tabular" style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--text-primary)', display: 'flex', alignItems: 'baseline', gap: '0.15rem', letterSpacing: '-0.02em' }}>
                          <span style={{ fontSize: '0.9rem', color: accentColor, fontWeight: 700 }}>{cSign}</span>
                          <span>{Math.round(totalSaved).toLocaleString()}</span>
                        </span>
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem', borderLeft: '1px solid var(--fold-divider)', paddingLeft: '1rem' }}>
                        <span style={{ fontSize: '0.64rem', textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-muted)', fontWeight: 700 }}>
                          {targetLabel}
                        </span>
                        <span className="tabular" style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--text-primary)', display: 'flex', alignItems: 'baseline', gap: '0.15rem', letterSpacing: '-0.02em' }}>
                          <span style={{ fontSize: '0.9rem', color: 'var(--text-muted)', fontWeight: 700 }}>{cSign}</span>
                          <span>{Math.round(targetAmount).toLocaleString()}</span>
                        </span>
                      </div>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', borderTop: '1px solid var(--fold-divider)', paddingTop: '0.7rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.72rem' }}>
                        <span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>{progressLabel}</span>
                        <span className="tabular" style={{ fontWeight: 800, color: accentColor, fontSize: '0.74rem' }}>
                          {percentage}%
                        </span>
                      </div>
                      <div className="progress-container" style={{ height: '7px' }}>
                        <div
                          className="progress-bar"
                          style={{
                            width: `${Math.min(percentage, 100)}%`,
                            background: accentColor
                          }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>

          {showInfo && (
            <div className="info-banner-card animate-fade-in" style={{ marginBottom: '1.25rem' }}>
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
                Plan your future together by creating dedicated savings pools (e.g., travel funds, emergency reserves, or housing down-payments). You can set target amounts and dates, and log individual deposits for either partner. Honeyly tracks progress in real-time, displays percentage milestones, and calculates remaining target balances to keep you both motivated.
              </p>
            </div>
          )}

          {/* Goals Display (Fold Nested Well) */}
          <div className="fold-well" style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
            {filteredGoals.length === 0 ? (
              <div className="fold-inner-card" style={{ padding: '2.25rem 1.25rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.82rem' }}>
                {savingsGoals.length === 0
                  ? 'No savings goals yet. Tap + to start a shared goal.'
                  : 'No matching savings goals found.'}
              </div>
            ) : (
              [...filteredGoals].sort((x, y) => x.name.localeCompare(y.name)).map((goal) => {
                const percent = goal.targetAmount > 0 ? (goal.currentAmount / goal.targetAmount) * 100 : 0;
                const isComplete = percent >= 100;
                const accentColor = isComplete ? 'var(--primary)' : 'var(--accent)';

                // Calculate trajectory status
                const today = new Date();
                const targetDate = new Date(goal.targetDate);
                const msRemaining = targetDate.getTime() - today.getTime();
                const daysRemaining = Math.max(0, Math.ceil(msRemaining / (1000 * 60 * 60 * 24)));
                
                let velocity = 0;
                if (goal.contributions && goal.contributions.length > 0) {
                  const sortedContribs = [...goal.contributions].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
                  const firstDate = new Date(sortedContribs[0].date);
                  const msElapsed = today.getTime() - firstDate.getTime();
                  const daysElapsed = Math.ceil(msElapsed / (1000 * 60 * 60 * 24));
                  if (daysElapsed > 0) {
                    velocity = goal.currentAmount / daysElapsed;
                  } else {
                    velocity = goal.currentAmount;
                  }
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
                  } else {
                    isOnTrack = true;
                  }
                }

                // SVG Circular Calculations
                const radius = 22;
                const circumference = 2 * Math.PI * radius;
                const strokeDashoffset = circumference * (1 - Math.min(percent, 100) / 100);

                return (
                  <div
                    key={goal.id}
                    className="fold-inner-card"
                    style={{
                      padding: '0.95rem 1.05rem',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.95rem',
                      cursor: 'pointer'
                    }}
                    onClick={() => {
                      onGoalClick(goal.id);
                    }}
                  >
                    <div style={{ position: 'relative', width: '50px', height: '50px', flexShrink: 0 }}>
                      <svg width="50" height="50" viewBox="0 0 52 52">
                        <circle cx="26" cy="26" r={radius} fill="transparent" stroke="var(--bg-well)" strokeWidth="4" />
                        <circle cx="26" cy="26" r={radius} fill="transparent" stroke={accentColor} strokeWidth="4"
                                strokeDasharray={circumference}
                                strokeDashoffset={strokeDashoffset}
                                strokeLinecap="round"
                                transform="rotate(-90 26 26)"
                                style={{ transition: 'stroke-dashoffset 0.4s ease-in-out' }} />
                      </svg>
                      <div className="tabular" style={{
                        position: 'absolute',
                        inset: 0,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '0.68rem',
                        fontWeight: 800,
                        color: 'var(--text-primary)'
                      }}>
                        {Math.round(percent)}%
                      </div>
                    </div>

                    {/* Right: Content panel */}
                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                            <h3 style={{ fontSize: '0.92rem', fontFamily: 'var(--font-title)', fontWeight: 700, color: 'var(--text-primary)', margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                              <Target size={14} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
                              {goal.id === focusGoalId && <Star size={12} fill="var(--accent)" style={{ color: 'var(--accent)', flexShrink: 0 }} />}
                              <span>{goal.name}</span>
                            </h3>
                            {!isSolo && (
                              <span className="fold-tag-pill">
                                {goal.type === 'personal' ? <User size={10} /> : <Users size={10} />}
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
                          {goal.description && (
                            <p style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: '0.15rem', margin: 0 }}>{goal.description}</p>
                          )}
                        </div>
                        <div style={{ textAlign: 'right', flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
                          <FoldAmount
                            value={Math.round(goal.currentAmount)}
                            sign=""
                            overridePrecision={0}
                            fontSize="1.05rem"
                            color={isComplete ? 'var(--primary)' : 'var(--text-primary)'}
                          />
                          <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', display: 'block', marginTop: '0.05rem' }}>
                            of {cSign}{goal.targetAmount.toLocaleString()}
                          </span>
                        </div>
                      </div>

                      {/* Timeline status info line */}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.68rem', color: 'var(--text-secondary)', borderTop: '1px solid var(--fold-divider)', paddingTop: '0.35rem', marginTop: '0.15rem' }}>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                          <Calendar size={11} style={{ color: 'var(--accent)' }} /> Target: {goal.targetDate}
                        </span>
                        {percent < 100 && velocityPerMonth > 0 && (
                          <span style={{ color: 'var(--text-muted)', fontSize: '0.65rem' }}>
                            Saving {cSign}{Math.round(velocityPerMonth).toLocaleString()}/mo avg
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

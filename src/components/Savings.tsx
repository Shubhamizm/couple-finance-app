

import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { Calendar, Check, ArrowLeft, Info, X, Type, MessageSquare, CreditCard, Users, User, MoreVertical } from 'lucide-react';
import { handleNumberInputChange } from '../utils/numberHelpers';

interface SavingsProps {
  onGoalClick: (goalId: string) => void;
  isAddingGoal: boolean;
  setIsAddingGoal: (val: boolean) => void;
  onBack?: () => void;
  progressBarStyle?: 'simple' | 'detailed';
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

  // Chip styling helper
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

  // UI state toggles
  const [showInfo, setShowInfo] = useState(() => localStorage.getItem('hide_savings_info_toggle') !== 'true');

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
          <form onSubmit={handleCreateGoal} className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            {/* Scope (Shared vs Personal) selector */}
            {!isSolo && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '0.2rem' }}>
                <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', fontWeight: 600, minWidth: '52px', flexShrink: 0 }}>
                  Scope
                </span>
                <div style={chipRowStyle}>
                  {(['shared', 'personal'] as const).map(t => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setGoalType(t)}
                      style={chipStyle(goalType === t)}
                    >
                      {goalType === t && <Check size={12} />}
                      <span>{t === 'shared' ? '👥 Shared' : '👤 Personal'}</span>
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

            <button type="submit" className="btn btn-primary" style={{ padding: '0.65rem', borderRadius: 'var(--radius-full)', fontWeight: 700 }}>
              <Check size={16} />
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
                <h2 style={{ fontSize: '1.45rem', fontFamily: 'var(--font-title)', fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>Savings</h2>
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
                    background: typeFilter === 'all' ? 'rgba(255, 255, 255, 0.08)' : 'rgba(255, 255, 255, 0.02)',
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
                    background: typeFilter === 'shared' ? 'var(--primary-light)' : 'rgba(255, 255, 255, 0.02)',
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
                    background: typeFilter === 'personal' ? 'var(--accent-light)' : 'rgba(255, 255, 255, 0.02)',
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
              
              const accentColor = typeFilter === 'shared' ? 'var(--primary)' : 'var(--accent)';
              const cardBg = `linear-gradient(135deg, var(--bg-card) 0%, color-mix(in srgb, ${accentColor} 3%, var(--bg-card)) 100%)`;
              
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
                <div 
                  className="glass-panel animate-fade-in" 
                  style={{ 
                    padding: '1.15rem 1.25rem', 
                    display: 'flex', 
                    flexDirection: 'column', 
                    gap: '0.95rem',
                    background: cardBg,
                    boxShadow: 'var(--shadow-sm)'
                  }}
                >
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                    {/* Total Saved */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                      <span style={{ 
                        fontSize: '0.65rem', 
                        textTransform: 'uppercase', 
                        letterSpacing: '0.08em', 
                        color: 'var(--text-secondary)',
                        fontWeight: 700
                      }}>
                        {savedLabel}
                      </span>
                      <span style={{ 
                        fontSize: '1.45rem', 
                        fontWeight: 700, 
                        color: 'var(--text-primary)',
                        display: 'flex',
                        alignItems: 'baseline',
                        gap: '0.2rem'
                      }}>
                        <span style={{ fontSize: '0.95rem', color: accentColor, fontWeight: 600, fontFamily: 'var(--font-sans)' }}>{cSign}</span>
                        <span style={{ fontFamily: 'var(--font-sans)', letterSpacing: 'normal' }}>{Math.round(totalSaved).toLocaleString()}</span>
                      </span>
                    </div>

                    {/* Target */}
                    <div style={{ 
                      display: 'flex', 
                      flexDirection: 'column', 
                      gap: '0.15rem', 
                      borderLeft: 'var(--border-weight, 1.5px) solid var(--border-color)', 
                      paddingLeft: '1.25rem' 
                    }}>
                      <span style={{ 
                        fontSize: '0.65rem', 
                        textTransform: 'uppercase', 
                        letterSpacing: '0.08em', 
                        color: 'var(--text-secondary)',
                        fontWeight: 700
                      }}>
                        {targetLabel}
                      </span>
                      <span style={{ 
                        fontSize: '1.45rem', 
                        fontWeight: 700, 
                        color: 'var(--text-primary)',
                        display: 'flex',
                        alignItems: 'baseline',
                        gap: '0.2rem'
                      }}>
                        <span style={{ fontSize: '0.95rem', color: 'var(--text-muted)', fontWeight: 600, fontFamily: 'var(--font-sans)' }}>{cSign}</span>
                        <span style={{ fontFamily: 'var(--font-sans)', letterSpacing: 'normal' }}>{Math.round(targetAmount).toLocaleString()}</span>
                      </span>
                    </div>
                  </div>

                  {/* Progress Bar & Percentage */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', marginTop: '0.1rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.7rem' }}>
                      <span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>{progressLabel}</span>
                      <span style={{ 
                        fontFamily: 'var(--font-sans)', 
                        fontWeight: 800, 
                        color: accentColor,
                        fontSize: '0.72rem'
                      }}>
                        {percentage}%
                      </span>
                    </div>
                    {/* Progress Bar Track */}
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

          {/* Goals Display */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
            {filteredGoals.length === 0 ? (
              <div className="glass-panel" style={{ padding: '2.5rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                {savingsGoals.length === 0 
                  ? "No savings goals set. Start a shared dream today!" 
                  : "No matching savings goals found."}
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
                    className="premium-card"
                    style={{ 
                      padding: '1rem 1.15rem',
                      border: `var(--border-weight, 1px) solid ${accentColor}25`,
                      '--card-tint': `${accentColor}12`,
                      '--card-border-hover': `${accentColor}60`,
                      '--card-shadow-hover': `${accentColor}15`,
                      display: 'flex',
                      alignItems: 'center',
                      gap: '1rem',
                      cursor: 'pointer'
                    } as React.CSSProperties}
                    onClick={() => {
                      onGoalClick(goal.id);
                    }}
                  >
                    {/* Left: SVG Circular progress */}
                    <div style={{ position: 'relative', width: '52px', height: '52px', flexShrink: 0 }}>
                      <svg width="52" height="52" viewBox="0 0 52 52">
                        <circle cx="26" cy="26" r={radius} fill="transparent" stroke="var(--border-color)" strokeWidth="3.5" />
                        <circle cx="26" cy="26" r={radius} fill="transparent" stroke={accentColor} strokeWidth="3.5"
                                strokeDasharray={circumference}
                                strokeDashoffset={strokeDashoffset}
                                strokeLinecap="round"
                                transform="rotate(-90 26 26)"
                                style={{ transition: 'stroke-dashoffset 0.4s ease-in-out' }} />
                      </svg>
                      <div style={{
                        position: 'absolute',
                        inset: 0,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '0.65rem',
                        fontWeight: 800,
                        color: 'var(--text-primary)',
                        fontFamily: 'monospace'
                      }}>
                        {Math.round(percent)}%
                      </div>
                    </div>

                    {/* Right: Content panel */}
                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                            <h3 style={{ fontSize: '0.92rem', fontFamily: 'var(--font-title)', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                              🎯 {goal.id === focusGoalId ? '⭐ ' : ''}{goal.name}
                            </h3>
                            {!isSolo && (
                              <span 
                                className={`badge ${goal.type === 'personal' ? 'badge-mine' : 'badge-shared'}`}
                                style={{ fontSize: '0.55rem', padding: '0.08rem 0.35rem', borderRadius: 'var(--radius-full)', fontWeight: 700 }}
                              >
                                {goal.type === 'personal' ? '👤 Personal' : '👥 Shared'}
                              </span>
                            )}
                            {percent < 100 && (
                              <span 
                                style={{ 
                                  fontSize: '0.52rem', 
                                  padding: '0.08rem 0.35rem', 
                                  borderRadius: 'var(--radius-full)', 
                                  fontWeight: 700,
                                  border: `1px solid ${isOnTrack ? 'rgba(16, 185, 129, 0.2)' : 'rgba(239, 68, 68, 0.2)'}`,
                                  background: isOnTrack ? 'rgba(16, 185, 129, 0.05)' : 'rgba(239, 68, 68, 0.05)',
                                  color: isOnTrack ? '#10b981' : '#f87171'
                                }}
                              >
                                {isOnTrack ? 'On Track' : 'Behind'}
                              </span>
                            )}
                          </div>
                          {goal.description && (
                            <p style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: '0.1rem', margin: 0 }}>{goal.description}</p>
                          )}
                        </div>
                        <div style={{ textAlign: 'right', flexShrink: 0 }}>
                          <span style={{ fontSize: '1rem', fontWeight: 700, color: isComplete ? 'var(--primary)' : 'var(--text-primary)' }}>
                            {cSign}{goal.currentAmount.toLocaleString()}
                          </span>
                          <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', display: 'block', marginTop: '0.05rem' }}>
                            of {cSign}{goal.targetAmount.toLocaleString()}
                          </span>
                        </div>
                      </div>

                      {/* Timeline status info line */}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.68rem', color: 'var(--text-secondary)', borderTop: '1px solid rgba(255,255,255,0.03)', paddingTop: '0.2rem', marginTop: '0.1rem' }}>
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

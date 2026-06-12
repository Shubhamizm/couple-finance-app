import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { Calendar, Check, ArrowLeft, Info, X } from 'lucide-react';

interface SavingsProps {
  onGoalClick: (goalId: string) => void;
  isAddingGoal: boolean;
  setIsAddingGoal: (val: boolean) => void;
  onBack?: () => void;
  progressBarStyle?: 'simple' | 'detailed';
}

export const Savings: React.FC<SavingsProps> = ({ onGoalClick, isAddingGoal, setIsAddingGoal, onBack, progressBarStyle = 'detailed' }) => {
  const { savingsGoals, addSavingsGoal, household } = useApp();

  const cSign = household.currency || '₹';

  // UI state toggles
  const [showInfo, setShowInfo] = useState(() => localStorage.getItem('hide_savings_info_toggle') !== 'true');

  // New Goal Form
  const [goalName, setGoalName] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [goalDesc, setGoalDesc] = useState('');

  const handleCreateGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const target = parseFloat(targetAmount);
    if (!goalName.trim() || isNaN(target) || target <= 0) {
      alert('Please fill out name and a valid target amount.');
      return;
    }
    addSavingsGoal({
      name: goalName.trim(),
      targetAmount: target,
      currentAmount: 0,
      targetDate: targetDate || new Date().toISOString().split('T')[0],
      description: goalDesc.trim()
    });
    // Reset
    setGoalName('');
    setTargetAmount('');
    setTargetDate('');
    setGoalDesc('');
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
          <form onSubmit={handleCreateGoal} className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Goal Name</label>
              <input 
                type="text" 
                placeholder="e.g., Vacation Fund, Car Down Payment" 
                value={goalName} 
                onChange={(e) => setGoalName(e.target.value)} 
                className="form-input" 
                required
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Target Amount ({cSign})</label>
                <input 
                  type="number" 
                  placeholder="Amount" 
                  value={targetAmount} 
                  onChange={(e) => setTargetAmount(e.target.value)} 
                  className="form-input" 
                  required
                />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Target Date</label>
                <input 
                  type="date" 
                  value={targetDate} 
                  onChange={(e) => setTargetDate(e.target.value)} 
                  className="form-input" 
                  required
                />
              </div>
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Description (Optional)</label>
              <input 
                type="text" 
                placeholder="Why are we saving for this?" 
                value={goalDesc} 
                onChange={(e) => setGoalDesc(e.target.value)} 
                className="form-input" 
              />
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
          {/* Consolidated Header (2-Row Layout) */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginBottom: '0.5rem' }}>
            {/* Row 1: Title and Actions */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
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
                      borderRadius: '50%'
                    }}
                  >
                    <ArrowLeft size={20} />
                  </button>
                )}
                <h2 style={{ fontSize: '1.25rem', fontFamily: 'var(--font-title)', fontWeight: 700, margin: 0 }}>Savings</h2>
                <span className="badge badge-ours" style={{ fontSize: '0.62rem', padding: '0.12rem 0.45rem', borderRadius: 'var(--radius-full)', fontWeight: 700 }}>
                  {savingsGoals.length} Goals
                </span>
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
                    padding: '2px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: '4px',
                    transition: 'all 0.2s'
                  }}
                  title="Toggle help information"
                >
                  <Info size={13} />
                </button>
              </div>
              <button 
                className="btn btn-primary"
                style={{ padding: '0.4rem 0.85rem', fontSize: '0.75rem', borderRadius: 'var(--radius-full)', fontWeight: 700 }}
                onClick={() => {
                  setIsAddingGoal(true);
                }}
              >
                New Goal
              </button>
            </div>

            {/* Row 2: Dynamic Savings Summary Stats Bar */}
            {savingsGoals.length > 0 && (
              <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center', flexWrap: 'wrap' }}>
                <span className="badge badge-ours" style={{ fontSize: '0.68rem', padding: '0.25rem 0.6rem', borderRadius: 'var(--radius-full)', fontWeight: 700 }}>
                  Total Saved: {cSign}{Math.round(savingsGoals.reduce((sum, g) => sum + g.currentAmount, 0)).toLocaleString()}
                </span>
                <span className="badge badge-shared" style={{ fontSize: '0.68rem', padding: '0.25rem 0.6rem', borderRadius: 'var(--radius-full)', fontWeight: 700 }}>
                  Target: {cSign}{Math.round(savingsGoals.reduce((sum, g) => sum + g.targetAmount, 0)).toLocaleString()} ({Math.round(savingsGoals.reduce((sum, g) => sum + g.targetAmount, 0) > 0 ? (savingsGoals.reduce((sum, g) => sum + g.currentAmount, 0) / savingsGoals.reduce((sum, g) => sum + g.targetAmount, 0)) * 100 : 0)}%)
                </span>
              </div>
            )}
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
                A savings goal represents a target amount you want to save over time. Set up shared saving targets, log savings deposits, and visualize progress toward achieving your future couple milestones.
              </p>
            </div>
          )}

          {/* Goals Display */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
            {savingsGoals.length === 0 ? (
              <div className="glass-panel" style={{ padding: '2.5rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                No savings goals set. Start a shared dream today!
              </div>
            ) : (
              savingsGoals.map((goal) => {
                const percent = goal.targetAmount > 0 ? (goal.currentAmount / goal.targetAmount) * 100 : 0;
                const isComplete = percent >= 100;
                const accentColor = isComplete ? 'var(--primary)' : 'var(--accent)';

                return (
                  <div 
                    key={goal.id} 
                    className="premium-card"
                    style={{ 
                      padding: '1.1rem 1.25rem',
                      border: `1px solid ${accentColor}25`,
                      '--card-tint': `${accentColor}12`,
                      '--card-border-hover': `${accentColor}60`,
                      '--card-shadow-hover': `${accentColor}15`,
                    } as React.CSSProperties}
                    onClick={() => {
                      onGoalClick(goal.id);
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <h3 style={{ fontSize: '0.95rem', fontFamily: 'var(--font-title)', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>🎯 {goal.name}</h3>
                        {goal.description && (
                          <p style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: '0.2rem', margin: 0 }}>{goal.description}</p>
                        )}
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <span style={{ fontSize: '1.02rem', fontWeight: 700, color: isComplete ? 'var(--primary)' : 'var(--text-primary)' }}>
                          {cSign}{goal.currentAmount.toLocaleString()}
                        </span>
                        <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', display: 'block', marginTop: '0.1rem' }}>
                          of {cSign}{goal.targetAmount.toLocaleString()}
                        </span>
                      </div>
                    </div>

                    {/* Progress bar */}
                    <div className="progress-container" style={{ height: '6px' }}>
                      <div 
                        className="progress-bar" 
                        style={{ 
                          width: `${Math.min(percent, 100)}%`, 
                          background: isComplete 
                            ? 'var(--primary)' 
                            : 'linear-gradient(90deg, var(--accent) 0%, var(--primary) 100%)'
                        }} 
                      />
                    </div>

                    {progressBarStyle !== 'simple' && (
                      <div className="premium-card-well">
                        <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', color: 'var(--text-secondary)', fontSize: '0.68rem', fontWeight: 700 }}>
                          <Calendar size={12} style={{ color: 'var(--accent)' }} /> Target: {goal.targetDate}
                        </span>
                        <span style={{ color: accentColor, fontWeight: 700, fontSize: '0.72rem' }}>
                          {Math.round(percent)}% Complete
                        </span>
                      </div>
                    )}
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

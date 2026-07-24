import React from 'react';
import { useApp } from '../context/AppContext';
import { Scale, Heart, Info, ArrowUpRight } from 'lucide-react';

export const Fairness: React.FC = () => {
  const { household, expenses } = useApp();

  const cSign = household.currency || '₹';
  const totalIncome = household.incomeA + household.incomeB;
  const ratioA = totalIncome > 0 ? (household.incomeA / totalIncome) * 100 : 50;
  const ratioB = totalIncome > 0 ? (household.incomeB / totalIncome) * 100 : 50;

  // Calculate actual shared payments made by each partner (excluding settlements from base spent, but adding them net-balanced)
  const sharedExpenses = expenses.filter(e => e.visibility === 'shared' && !e.isSettlement);
  const totalSharedSpent = sharedExpenses.reduce((sum, e) => sum + e.amount, 0);

  const settlements = expenses.filter(e => e.isSettlement);
  const settlementsA = settlements.filter(e => e.paidBy === 'A').reduce((sum, e) => sum + e.amount, 0);
  const settlementsB = settlements.filter(e => e.paidBy === 'B').reduce((sum, e) => sum + e.amount, 0);

  const rawPaidA = sharedExpenses
    .filter(e => e.paidBy === 'A')
    .reduce((sum, e) => sum + e.amount, 0);

  const rawPaidB = sharedExpenses
    .filter(e => e.paidBy === 'B')
    .reduce((sum, e) => sum + e.amount, 0);

  const actualPaidA = Math.max(0, rawPaidA + settlementsA - settlementsB);
  const actualPaidB = Math.max(0, rawPaidB + settlementsB - settlementsA);

  const actualRatioA = totalSharedSpent > 0 ? (actualPaidA / totalSharedSpent) * 100 : 50;
  const actualRatioB = totalSharedSpent > 0 ? (actualPaidB / totalSharedSpent) * 100 : 50;

  const diffA = actualRatioA - ratioA;

  // Create friendly analysis insights
  let insightText = '';
  let insightColor = 'var(--accent)';

  if (totalSharedSpent === 0) {
    insightText = "Log some shared expenses to calculate contribution equity metrics.";
  } else if (Math.abs(diffA) <= 5) {
    insightText = `Perfect harmony! Your actual contributions (${Math.round(actualRatioA)}% vs ${Math.round(actualRatioB)}%) align beautifully with your income shares (${Math.round(ratioA)}% vs ${Math.round(ratioB)}%).`;
    insightColor = 'var(--primary)';
  } else if (diffA > 5) {
    insightText = `${household.nameA} is contributing ${Math.round(Math.abs(diffA))}% more than their expected income ratio. Consider checking split settings if you want to align contributions more equitably.`;
    insightColor = 'var(--amber)';
  } else {
    insightText = `${household.nameB} is contributing ${Math.round(Math.abs(diffA))}% more than their expected income ratio. Consider talking about adjustments if needed.`;
    insightColor = 'var(--coral)';
  }

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      
      {/* Title */}
      <div>
        <h2 style={{ fontSize: '1.25rem', fontFamily: 'var(--font-title)', fontWeight: 800 }}>Equity</h2>
        <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Comparing contributions with income share</p>
      </div>

      {/* Main equity gauge */}
      <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '1rem', background: 'var(--bg-card)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span className="stat-label" style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', color: 'var(--accent)', fontWeight: 700 }}>
            <Scale size={14} /> Equity Analyzer
          </span>
          <span className="badge badge-ours" style={{ fontSize: '0.65rem' }}>Informational Only</span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {/* Partner A split */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem' }}>
              <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{household.nameA}</span>
              <span style={{ color: 'var(--text-secondary)' }}>
                Earns {Math.round(ratioA)}% • Pays {Math.round(actualRatioA)}%
              </span>
            </div>
            
            {/* Visual comparison bar */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
              <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)', display: 'flex', justifyContent: 'space-between' }}>
                <span>Income share</span>
                <span>{Math.round(ratioA)}%</span>
              </div>
              <div className="progress-container" style={{ height: '5px' }}>
                <div className="progress-bar" style={{ width: `${ratioA}%`, backgroundColor: 'rgba(255,255,255,0.08)' }} />
              </div>
              
              <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)', display: 'flex', justifyContent: 'space-between', marginTop: '0.2rem' }}>
                <span>Contribution share</span>
                <span style={{ color: 'var(--primary)', fontWeight: 700 }}>{Math.round(actualRatioA)}%</span>
              </div>
              <div className="progress-container" style={{ height: '7px' }}>
                <div className="progress-bar" style={{ width: `${actualRatioA}%`, backgroundColor: 'var(--primary)' }} />
              </div>
            </div>
          </div>

          <hr style={{ border: 'none', borderTop: 'var(--border-weight, 1px) solid var(--border-color)' }} />

          {/* Partner B split */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem' }}>
              <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{household.nameB}</span>
              <span style={{ color: 'var(--text-secondary)' }}>
                Earns {Math.round(ratioB)}% • Pays {Math.round(actualRatioB)}%
              </span>
            </div>

            {/* Visual comparison bar */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
              <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)', display: 'flex', justifyContent: 'space-between' }}>
                <span>Income share</span>
                <span>{Math.round(ratioB)}%</span>
              </div>
              <div className="progress-container" style={{ height: '5px' }}>
                <div className="progress-bar" style={{ width: `${ratioB}%`, backgroundColor: 'rgba(255,255,255,0.08)' }} />
              </div>
              
              <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)', display: 'flex', justifyContent: 'space-between', marginTop: '0.2rem' }}>
                <span>Contribution share</span>
                <span style={{ color: 'var(--accent)', fontWeight: 700 }}>{Math.round(actualRatioB)}%</span>
              </div>
              <div className="progress-container" style={{ height: '7px' }}>
                <div className="progress-bar" style={{ width: `${actualRatioB}%`, backgroundColor: 'var(--accent)' }} />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Equity Insights Panel */}
      <div className="glass-panel" style={{ borderLeft: `4px solid ${insightColor}`, background: 'rgba(255, 255, 255, 0.01)' }}>
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-start' }}>
          <Info size={16} style={{ color: insightColor, marginTop: '2px', flexShrink: 0 }} />
          <div>
            <h4 style={{ fontSize: '0.85rem', fontWeight: 750, color: insightColor, marginBottom: '0.25rem', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
              Equity Insight
            </h4>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', lineHeight: '1.4' }}>
              {insightText}
            </p>
          </div>
        </div>
      </div>

      {/* Relationship Tip Card */}
      <div className="glass-panel" style={{ background: 'linear-gradient(135deg, var(--semantic-negative-bg) 0%, var(--bg-card) 100%)', border: 'var(--border-weight, 1px) solid var(--semantic-negative-border)' }}>
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-start' }}>
          <Heart size={16} style={{ color: 'var(--coral)', marginTop: '2px', flexShrink: 0 }} />
          <div>
            <h4 style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.25rem' }}>Equity Advice</h4>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', lineHeight: '1.4' }}>
              Remember, household equity isn't just a mathematical equation. Milestones are built by merging your efforts. 
              Gifts, home chores, emotional support, and timeline planning contribute value that sheets can't track! 
              Equity balances build a life, not debt.
            </p>
          </div>
        </div>
      </div>

      {/* Income Settings Summary */}
      <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
        <h4 style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-secondary)' }}>Household Incomes</h4>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', fontSize: '0.8rem' }}>
          <div>
            <span style={{ color: 'var(--text-muted)' }}>{household.nameA}: </span>
            <span style={{ fontWeight: 700 }}>{cSign}{household.incomeA.toLocaleString()}/mo</span>
          </div>
          <div>
            <span style={{ color: 'var(--text-muted)' }}>{household.nameB}: </span>
            <span style={{ fontWeight: 700 }}>{cSign}{household.incomeB.toLocaleString()}/mo</span>
          </div>
        </div>
        <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
          Modify these values under settings to recalculate expected ratios. <ArrowUpRight size={12} />
        </p>
      </div>

    </div>
  );
};

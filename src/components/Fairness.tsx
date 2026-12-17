import React from 'react';
import { useApp } from '../context/AppContext';
import { Scale, Heart, Info, ArrowUpRight } from 'lucide-react';
import { FoldAmount } from './FoldAmount';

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

  let insightText = '';
  let insightTone: 'positive' | 'negative' | 'neutral' = 'neutral';

  if (totalSharedSpent === 0) {
    insightText = 'Log some shared expenses to calculate contribution equity metrics.';
  } else if (Math.abs(diffA) <= 5) {
    insightText = `Balanced alignment: your actual contributions (${Math.round(actualRatioA)}% vs ${Math.round(actualRatioB)}%) track closely with your income shares (${Math.round(ratioA)}% vs ${Math.round(ratioB)}%).`;
    insightTone = 'positive';
  } else if (diffA > 5) {
    insightText = `${household.nameA} is contributing ${Math.round(Math.abs(diffA))}% more than their expected income ratio. Consider adjusting split presets if you want closer equity.`;
    insightTone = 'neutral';
  } else {
    insightText = `${household.nameB} is contributing ${Math.round(Math.abs(diffA))}% more than their expected income ratio. Consider adjusting split presets if you want closer equity.`;
    insightTone = 'negative';
  }

  const partnerSplits = [
    {
      key: 'A' as const,
      name: household.nameA,
      incomeRatio: ratioA,
      actualRatio: actualRatioA,
      actualPaid: actualPaidA,
    },
    {
      key: 'B' as const,
      name: household.nameB,
      incomeRatio: ratioB,
      actualRatio: actualRatioB,
      actualPaid: actualPaidB,
    },
  ];

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {/* Title */}
      <div>
        <h2 style={{ fontSize: '1.55rem', fontFamily: 'var(--font-title)', fontWeight: 800, letterSpacing: '-0.02em', margin: 0 }}>Equity</h2>
        <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: '0.15rem 0 0 0' }}>
          Comparing shared contributions with income share
        </p>
      </div>

      {/* Main Equity Analyzer Well */}
      <div className="fold-well" style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.15rem 0.35rem 0 0.35rem' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-secondary)' }}>
            <Scale size={13} style={{ color: 'var(--text-primary)' }} /> Equity Analyzer
          </span>
          <span className="fold-tag-pill">Informational</span>
        </div>

        <div className="fold-inner-card" style={{ padding: '0.95rem 1rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          {/* Fold Proportional Contribution vs Target */}
          <div
            style={{
              background: 'var(--bg-well)',
              border: '1px solid var(--border-color)',
              borderRadius: '14px',
              padding: '0.38rem',
              display: 'flex',
              gap: '0.35rem',
              width: '100%',
            }}
          >
            {partnerSplits.map((partner) => {
              const pctRounded = Math.round(partner.actualRatio);
              const isPrimary = partner.key === 'A' ? actualRatioA >= actualRatioB : actualRatioB > actualRatioA;
              return (
                <div
                  key={partner.key}
                  style={{
                    flex: `${Math.max(pctRounded, 18)} 1 0%`,
                    minWidth: 0,
                    display: 'flex',
                    flexDirection: 'column',
                  }}
                >
                  <span
                    style={{
                      alignSelf: 'flex-start',
                      maxWidth: '100%',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                      padding: '0.1rem 0.42rem',
                      borderRadius: '6px 6px 0 0',
                      background: isPrimary ? 'var(--fold-navy-btn)' : 'var(--border-color)',
                      color: isPrimary ? '#ffffff' : 'var(--text-primary)',
                      fontSize: '0.58rem',
                      fontWeight: 700,
                      lineHeight: 1.2,
                    }}
                  >
                    {partner.name}
                  </span>
                  <div
                    style={{
                      width: '100%',
                      borderRadius: '0 8px 8px 8px',
                      padding: '0.32rem 0.25rem',
                      background: isPrimary ? 'var(--fold-navy-btn)' : '#8b94b0',
                      color: '#ffffff',
                      textAlign: 'center',
                      fontSize: '0.72rem',
                      fontWeight: 800,
                      fontVariantNumeric: 'tabular-nums',
                      lineHeight: 1.15,
                    }}
                  >
                    {pctRounded}% paid
                  </div>
                </div>
              );
            })}
          </div>

          {/* Hairline Partner Rows */}
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {partnerSplits.map((partner, idx) => (
              <div
                key={partner.key}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.45rem',
                  paddingTop: idx === 0 ? '0.1rem' : '0.75rem',
                  paddingBottom: idx === 0 ? '0.75rem' : '0.1rem',
                  borderTop: idx > 0 ? '1px solid var(--fold-divider)' : 'none',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <div
                      style={{
                        width: '26px',
                        height: '26px',
                        borderRadius: '50%',
                        background: partner.key === 'A' ? 'var(--fold-navy-btn)' : 'var(--bg-well)',
                        color: partner.key === 'A' ? '#ffffff' : 'var(--text-primary)',
                        border: partner.key === 'A' ? 'none' : '1px solid var(--border-color)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        flexShrink: 0,
                      }}
                    >
                      {partner.name ? partner.name[0] : partner.key}
                    </div>
                    <span style={{ fontWeight: 700, fontSize: '0.86rem', color: 'var(--text-primary)' }}>
                      {partner.name}
                    </span>
                  </div>
                  <FoldAmount value={Math.round(partner.actualPaid)} sign="" overridePrecision={0} fontSize="0.92rem" />
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.28rem' }}>
                  <div style={{ fontSize: '0.66rem', color: 'var(--text-muted)', display: 'flex', justifyContent: 'space-between', fontWeight: 600 }}>
                    <span>Target income share</span>
                    <span>{Math.round(partner.incomeRatio)}%</span>
                  </div>
                  <div className="progress-container" style={{ height: '5px' }}>
                    <div className="progress-bar" style={{ width: `${partner.incomeRatio}%`, backgroundColor: 'var(--fold-tertiary-border)' }} />
                  </div>

                  <div style={{ fontSize: '0.66rem', color: 'var(--text-muted)', display: 'flex', justifyContent: 'space-between', fontWeight: 600, marginTop: '0.15rem' }}>
                    <span>Actual contribution</span>
                    <span style={{ color: 'var(--text-primary)', fontWeight: 700 }}>{Math.round(partner.actualRatio)}%</span>
                  </div>
                  <div className="progress-container" style={{ height: '6px' }}>
                    <div
                      className="progress-bar"
                      style={{
                        width: `${partner.actualRatio}%`,
                        backgroundColor: partner.key === 'A' ? 'var(--fold-navy-btn)' : '#8b94b0',
                      }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Equity Insight & Advice */}
      <div className="fold-well" style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
        <div className="fold-inner-card" style={{ padding: '0.9rem 1rem', display: 'flex', gap: '0.65rem', alignItems: 'flex-start' }}>
          <div className="fold-icon-squircle" style={{ width: '32px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <Info
              size={15}
              style={{
                color: insightTone === 'positive'
                  ? 'var(--semantic-positive)'
                  : insightTone === 'negative'
                    ? 'var(--semantic-negative)'
                    : 'var(--text-primary)',
              }}
            />
          </div>
          <div>
            <h4 style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)', margin: '0 0 0.25rem 0', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Equity Insight
            </h4>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', lineHeight: '1.45', margin: 0 }}>
              {insightText}
            </p>
          </div>
        </div>

        <div className="fold-inner-card" style={{ padding: '0.9rem 1rem', display: 'flex', gap: '0.65rem', alignItems: 'flex-start' }}>
          <div className="fold-icon-squircle" style={{ width: '32px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <Heart size={15} style={{ color: 'var(--text-primary)' }} />
          </div>
          <div>
            <h4 style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)', margin: '0 0 0.25rem 0', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Equity Note
            </h4>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', lineHeight: '1.45', margin: 0 }}>
              Household equity isn&apos;t only math — shared responsibilities, gifts, and planning contribute value beyond expenses.
            </p>
          </div>
        </div>
      </div>

      {/* Household Incomes Summary */}
      <div className="fold-well" style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.15rem 0.35rem 0 0.35rem' }}>
          <h4 style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', margin: 0 }}>
            Household Incomes
          </h4>
          <span style={{ fontSize: '0.64rem', color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}>
            Settings <ArrowUpRight size={11} />
          </span>
        </div>

        <div className="fold-inner-card" style={{ padding: '0.85rem 1rem', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '0.15rem' }}>
            <span style={{ fontSize: '0.64rem', color: 'var(--text-muted)', fontWeight: 600 }}>{household.nameA} / mo</span>
            <FoldAmount value={Math.round(household.incomeA)} sign="" overridePrecision={0} fontSize="0.96rem" />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '0.15rem', paddingLeft: '0.75rem', borderLeft: '1px solid var(--fold-divider)' }}>
            <span style={{ fontSize: '0.64rem', color: 'var(--text-muted)', fontWeight: 600 }}>{household.nameB} / mo</span>
            <FoldAmount value={Math.round(household.incomeB)} sign="" overridePrecision={0} fontSize="0.96rem" />
          </div>
        </div>
        <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', padding: '0 0.35rem' }}>
          Update monthly incomes in Settings ({cSign} values) to adjust target equity splits.
        </span>
      </div>
    </div>
  );
};

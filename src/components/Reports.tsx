import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { getLocalDateString } from '../utils/dateHelpers';
import { BarChart, PieChart, TrendingUp, Tag } from 'lucide-react';
import { Fairness } from './Fairness';
import { CategoryProgressList } from './CategoryProgressList';
import { FoldAmount } from './FoldAmount';

export const Reports: React.FC = () => {
  const { expenses, savingsGoals, household, categories } = useApp();

  const getCategoryColor = (catId: string) => {
    return categories.find(c => c.id === catId)?.color || '#6b7280';
  };
  const getCategoryIcon = (catId: string) => {
    return categories.find(c => c.id === catId)?.icon || '🏷️';
  };
  const getCategoryName = (catId?: string) => {
    if (!catId) return '';
    return categories.find(c => c.id === catId)?.name || catId;
  };

  const currentMonthStr = getLocalDateString().substring(0, 7);
  const [yearStr, monthStrNum] = currentMonthStr.split('-');
  const dateObjForLabel = new Date(parseInt(yearStr), parseInt(monthStrNum) - 1, 1);
  const currentMonthLabel = dateObjForLabel.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
  const currentMonthFullName = dateObjForLabel.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const currentMonthNameOnly = dateObjForLabel.toLocaleDateString('en-US', { month: 'long' });
  const cSign = household.currency || '₹';
  const [selectedTrendBar, setSelectedTrendBar] = useState<number>(3);
  
  // 1. FILTER AND GROUP SHARED EXPENSES BY CATEGORY FOR JUNE 2026
  const juneExpenses = expenses.filter(
    (e) => e.date.startsWith(currentMonthStr) && e.visibility === 'shared' && !e.isSettlement
  );
  
  const totalJuneSharedSpent = juneExpenses.reduce((sum, e) => sum + e.amount, 0);

  // Group by category
  const categorySpentMap: Record<string, number> = {};
  juneExpenses.forEach((e) => {
    categorySpentMap[e.category] = (categorySpentMap[e.category] || 0) + e.amount;
  });

  const categoryData = Object.entries(categorySpentMap)
    .map(([category, amount]) => ({
      category,
      amount,
      percentage: totalJuneSharedSpent > 0 ? (amount / totalJuneSharedSpent) * 100 : 0
    }))
    .sort((a, b) => b.amount - a.amount);

  // Group by tags/labels
  const tagSpentMap: Record<string, number> = {};
  const tagCountMap: Record<string, number> = {};
  juneExpenses.forEach((e) => {
    if (e.tags && e.tags.length > 0) {
      e.tags.forEach((tag) => {
        tagSpentMap[tag] = (tagSpentMap[tag] || 0) + e.amount;
        tagCountMap[tag] = (tagCountMap[tag] || 0) + 1;
      });
    }
  });

  const TAG_COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#f43f5e', '#a855f7', '#06b6d4', '#14b8a6', '#6366f1'];
  const getTagColor = (tag: string) => {
    let hash = 0;
    for (let i = 0; i < tag.length; i++) {
      hash = tag.charCodeAt(i) + ((hash << 5) - hash);
    }
    const index = Math.abs(hash) % TAG_COLORS.length;
    return TAG_COLORS[index];
  };

  const tagData = Object.entries(tagSpentMap)
    .map(([tag, amount]) => ({
      category: `#${tag}`,
      amount,
      percentage: totalJuneSharedSpent > 0 ? (amount / totalJuneSharedSpent) * 100 : 0,
      count: tagCountMap[tag] || 0,
      color: getTagColor(tag),
      emoji: '#'
    }))
    .sort((a, b) => b.amount - a.amount);

  // 2. SAVINGS RATE CALCULATION
  const totalSavingsThisMonth = savingsGoals.reduce((sum, goal) => {
    const monthContributions = goal.contributions
      .filter(c => c.date.startsWith(currentMonthStr))
      .reduce((s, c) => s + c.amount, 0);
    return sum + monthContributions;
  }, 0);

  const totalInflow = totalJuneSharedSpent + totalSavingsThisMonth;
  const savingsRate = totalInflow > 0 ? (totalSavingsThisMonth / totalInflow) * 100 : 0;

  // 3. REAL TRAILING 4-MONTH SPENDING & SAVINGS TRENDS
  const trendData = Array.from({ length: 4 }, (_, idx) => {
    const offset = idx - 3;
    const d = new Date(parseInt(yearStr), parseInt(monthStrNum) - 1 + offset, 1);
    const mKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
    const spent = expenses
      .filter((e) => e.date.startsWith(mKey) && e.visibility === 'shared' && !e.isSettlement)
      .reduce((sum, e) => sum + e.amount, 0);
    const savings = savingsGoals.reduce((sum, goal) => {
      const monthContrib = goal.contributions
        .filter((c) => c.date.startsWith(mKey))
        .reduce((s, c) => s + c.amount, 0);
      return sum + monthContrib;
    }, 0);
    return { month: label, spent, savings };
  });
  const _unusedLabel = currentMonthLabel;
  void _unusedLabel;



  const categoryCountMap: Record<string, number> = {};
  juneExpenses.forEach((e) => {
    categoryCountMap[e.category] = (categoryCountMap[e.category] || 0) + 1;
  });

  const chartPoints = categoryData.map(item => ({
    category: getCategoryName(item.category),
    amount: item.amount,
    percentage: item.percentage,
    count: categoryCountMap[item.category] || 0,
    color: getCategoryColor(item.category),
    emoji: getCategoryIcon(item.category)
  }));

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      
      {/* Title */}
      <div>
        <h2 style={{ fontSize: '1.55rem', fontFamily: 'var(--font-title)', fontWeight: 800, letterSpacing: '-0.02em' }}>Analytics</h2>
        <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Monthly spending reports</p>
      </div>

      {/* Financial Health Summary Cards (Fold Well) */}
      <div className="fold-well" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.55rem' }}>
        <div className="fold-inner-card" style={{ padding: '0.9rem 1rem', display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
          <span className="stat-label">Total Outflow</span>
          <FoldAmount value={totalJuneSharedSpent} sign="" overridePrecision={0} fontSize="1.35rem" color="var(--text-primary)" />
          <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)' }}>
            Shared spent this month
          </span>
        </div>

        <div className="fold-inner-card" style={{ padding: '0.9rem 1rem', display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
          <span className="stat-label">Savings Rate</span>
          <span className="tabular" style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--semantic-positive)' }}>
            {Math.round(savingsRate)}%
          </span>
          <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)' }}>
            Target: 25% or higher
          </span>
        </div>
      </div>

      {/* Category Breakdown */}
      <div className="fold-well" style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        <div style={{ padding: '0.1rem 0.35rem 0 0.35rem' }}>
          <h3 style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '0.45rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', margin: 0 }}>
            <PieChart size={14} style={{ color: 'var(--accent)' }} />
            <span>Category Breakdown</span>
          </h3>
        </div>
        <div className="fold-inner-card" style={{ padding: '0.95rem 1rem' }}>
          {totalJuneSharedSpent === 0 ? (
            <p style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.8rem', padding: '1.5rem 0', margin: 0 }}>
              No shared spending recorded for {currentMonthNameOnly}.
            </p>
          ) : (
            <div onClick={(e) => e.stopPropagation()}>
              <CategoryProgressList
                data={chartPoints}
                cSign={cSign}
              />
            </div>
          )}
        </div>
      </div>

      {/* Spending by Labels */}
      <div className="fold-well" style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        <div style={{ padding: '0.1rem 0.35rem 0 0.35rem' }}>
          <h3 style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '0.45rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', margin: 0 }}>
            <Tag size={14} style={{ color: 'var(--accent)' }} />
            <span>Spending by Labels</span>
          </h3>
        </div>
        <div className="fold-inner-card" style={{ padding: '0.95rem 1rem' }}>
          {tagData.length === 0 ? (
            <p style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.8rem', padding: '1.5rem 0', margin: 0 }}>
              No labels tagged on shared transactions for {currentMonthNameOnly}.
            </p>
          ) : (
            <div onClick={(e) => e.stopPropagation()}>
              <CategoryProgressList
                data={tagData}
                cSign={cSign}
                itemType="labels"
              />
            </div>
          )}
        </div>
      </div>

      {/* Fold Grouped Capsule Bar Chart (Trends) */}
      <div className="fold-well" style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.1rem 0.35rem 0 0.35rem' }}>
          <h3 style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '0.45rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', margin: 0 }}>
            <BarChart size={14} style={{ color: 'var(--accent)' }} />
            <span>Spending &amp; Savings Trends</span>
          </h3>
          <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)', fontWeight: 600 }}>
            Tap bar to inspect
          </span>
        </div>
        {(() => {
          const activeIdx = Math.min(Math.max(selectedTrendBar, 0), trendData.length - 1);
          const activeItem = trendData[activeIdx];
          const maxVal = Math.max(1000, ...trendData.map(d => Math.max(d.spent, d.savings)));

          return (
            <div className="fold-inner-card" style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              {/* Selected Month Summary Header */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                  {activeItem.month}
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: 'var(--fold-navy-btn)' }} />
                    <FoldAmount value={activeItem.spent} sign="" overridePrecision={0} fontSize="0.88rem" />
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: 'var(--semantic-positive)' }} />
                    <FoldAmount value={activeItem.savings} sign="+" overridePrecision={0} fontSize="0.88rem" color="var(--semantic-positive)" />
                  </div>
                </div>
              </div>

              {/* Clean Dynamic Grouped Bars */}
              <div style={{ display: 'flex', height: '126px', alignItems: 'flex-end', justifyContent: 'space-around', borderBottom: '1px solid var(--fold-divider)', paddingBottom: '0.5rem' }}>
                {trendData.map((data, idx) => {
                  const isActive = idx === activeIdx;
                  const spentHeight = data.spent > 0 ? Math.max(4, (data.spent / maxVal) * 96) : 3;
                  const savingsHeight = data.savings > 0 ? Math.max(4, (data.savings / maxVal) * 96) : 3;

                  return (
                    <button
                      key={data.month}
                      type="button"
                      onClick={() => setSelectedTrendBar(idx)}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: '0.45rem',
                        width: '23%',
                        background: 'none',
                        border: 'none',
                        padding: 0,
                        cursor: 'pointer',
                        opacity: isActive ? 1 : 0.48,
                        transition: 'opacity 0.2s ease',
                      }}
                    >
                      <div style={{ height: '98px', display: 'flex', alignItems: 'flex-end', gap: '5px' }}>
                        <div
                          style={{
                            height: `${spentHeight}px`,
                            width: '13px',
                            background: 'var(--fold-navy-btn)',
                            borderRadius: '6px 6px 2px 2px',
                            transition: 'height 0.3s ease',
                          }}
                        />
                        <div
                          style={{
                            height: `${savingsHeight}px`,
                            width: '13px',
                            background: data.savings > 0 ? 'var(--semantic-positive)' : 'var(--bg-well)',
                            borderRadius: '6px 6px 2px 2px',
                            transition: 'height 0.3s ease',
                          }}
                        />
                      </div>
                      <span
                        style={{
                          fontSize: '0.66rem',
                          color: isActive ? 'var(--text-primary)' : 'var(--text-muted)',
                          textTransform: 'uppercase',
                          letterSpacing: '0.04em',
                          fontWeight: isActive ? 800 : 600,
                        }}
                      >
                        {data.month.split(' ')[0]}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div style={{ display: 'flex', gap: '1.1rem', justifyContent: 'center', fontSize: '0.7rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: 'var(--fold-navy-btn)' }} />
                  <span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>Shared Outflow</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: 'var(--semantic-positive)' }} />
                  <span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>Goals Saved</span>
                </div>
              </div>
            </div>
          );
        })()}
      </div>

      {/* Monthly Household Summary Box */}
      <div className="fold-well">
        <div className="fold-inner-card" style={{ padding: '1rem' }}>
          <h3 style={{ fontSize: '0.84rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '0.45rem', color: 'var(--text-primary)' }}>
            <TrendingUp size={15} style={{ color: 'var(--accent)' }} /> {currentMonthFullName} Summary
          </h3>
          <p className="tabular" style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', lineHeight: '1.55', margin: 0 }}>
            • Total spent together: <strong>{cSign}{totalJuneSharedSpent.toLocaleString()}</strong>.<br />
            • Combined savings: <strong>{cSign}{totalSavingsThisMonth.toLocaleString()}</strong> ({Math.round(savingsRate)}% rate).<br />
            • Top category: <strong>{getCategoryName(categoryData[0]?.category) || 'None'}</strong> ({cSign}{categoryData[0]?.amount.toLocaleString() || 0}).
          </p>
        </div>
      </div>

      {/* Fairness & Equity Dashboard Integration */}
      <div className="fold-hairline" style={{ margin: '0.25rem 0' }} />
      <Fairness />

    </div>
  );
};

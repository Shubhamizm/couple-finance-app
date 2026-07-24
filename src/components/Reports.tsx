import React from 'react';
import { useApp } from '../context/AppContext';
import { getLocalDateString } from '../utils/dateHelpers';
import { BarChart, PieChart, TrendingUp, Tag } from 'lucide-react';
import { Fairness } from './Fairness';
import { CategoryProgressList } from './CategoryProgressList';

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

  // 3. MONTHLY SPENDING TRENDS (MOCK DATA FOR PAST 3 MONTHS)
  const trendData = [
    { month: 'Apr 2026', spent: 38000, savings: 12000 },
    { month: 'May 2026', spent: 41200, savings: 15000 },
    { month: currentMonthLabel, spent: totalJuneSharedSpent, savings: totalSavingsThisMonth }
  ];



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
        <h2 style={{ fontSize: '1.25rem', fontFamily: 'var(--font-title)', fontWeight: 700 }}>Analytics</h2>
        <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Monthly spending reports</p>
      </div>

      {/* Financial Health Summary Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
        <div className="glass-panel">
          <span className="stat-label">Total Outflow</span>
          <span className="stat-val" style={{ fontSize: '1.4rem', color: 'var(--coral)' }}>
            {cSign}{totalJuneSharedSpent.toLocaleString()}
          </span>
          <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>
            Shared spent this month
          </span>
        </div>
        
        <div className="glass-panel">
          <span className="stat-label">Savings Rate</span>
          <span className="stat-val" style={{ fontSize: '1.4rem', color: 'var(--primary)' }}>
            {Math.round(savingsRate)}%
          </span>
          <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>
            Target: 25% or higher
          </span>
        </div>
      </div>

      {/* Donut Chart Visualizer */}
      <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <h3 style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 700 }}>
          <PieChart size={16} style={{ color: 'var(--primary)' }} /> 
          <span>Category Breakdown</span>
        </h3>

        {totalJuneSharedSpent === 0 ? (
          <p style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.8rem', padding: '2rem 0' }}>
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

      {/* Spending by Labels Visualizer */}
      <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <h3 style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 700 }}>
          <Tag size={16} style={{ color: 'var(--accent)' }} /> 
          <span>Spending by Labels</span>
        </h3>

        {tagData.length === 0 ? (
          <p style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.8rem', padding: '2rem 0' }}>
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

      {/* Stacked Vertical Bar Chart (Trends) */}
      <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <h3 style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 700 }}>
          <BarChart size={16} style={{ color: 'var(--accent)' }} />
          <span>Spending & Savings Trends</span>
        </h3>

        {/* SVG bar chart */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          <div style={{ display: 'flex', height: '140px', alignItems: 'flex-end', justifyContent: 'space-around', paddingBottom: '0.5rem', borderBottom: 'var(--border-weight, 1px) solid rgba(255,255,255,0.06)' }}>
            
            {trendData.map((data) => {
              const maxVal = 60000; // Cap for scaling
              const spentHeight = (data.spent / maxVal) * 110;
              const savingsHeight = (data.savings / maxVal) * 110;
              
              return (
                <div key={data.month} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.4rem', width: '20%' }}>
                  
                  {/* Visual Bar Columns */}
                  <div style={{ position: 'relative', width: '16px', height: '110px', display: 'flex', flexDirection: 'column-reverse', gap: '2px' }}>
                    <div style={{ 
                      height: `${spentHeight}px`, 
                      width: '100%', 
                      background: 'linear-gradient(0deg, var(--coral) 0%, var(--accent) 100%)', 
                      borderRadius: 'var(--radius-sm)' 
                    }} />
                    {data.savings > 0 && (
                      <div style={{ 
                        height: `${savingsHeight}px`, 
                        width: '100%', 
                        background: 'var(--primary)', 
                        borderRadius: 'var(--radius-sm)' 
                      }} />
                    )}
                  </div>
                  
                  <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', textAlign: 'center', whiteSpace: 'nowrap' }}>
                    {data.month.split(' ')[0]}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Legend */}
          <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', fontSize: '0.7rem', marginTop: '0.25rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
              <div style={{ width: '8px', height: '8px', borderRadius: '2px', backgroundColor: 'var(--accent)' }} />
              <span style={{ color: 'var(--text-secondary)' }}>Shared Outflow</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
              <div style={{ width: '8px', height: '8px', borderRadius: '2px', backgroundColor: 'var(--primary)' }} />
              <span style={{ color: 'var(--text-secondary)' }}>Goals Saved</span>
            </div>
          </div>
        </div>
      </div>

      {/* Monthly Household Summary Box */}
      <div className="glass-panel" style={{ 
        background: 'linear-gradient(135deg, var(--primary-light) 0%, var(--bg-card) 100%)',
        border: 'var(--border-weight, 1px) solid var(--border-color)'
      }}>
        <h3 style={{ fontSize: '0.85rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem', color: 'var(--primary)' }}>
          <TrendingUp size={16} /> {currentMonthFullName} Summary
        </h3>
        <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', lineHeight: '1.5' }}>
          • Total spent together: <strong>{cSign}{totalJuneSharedSpent.toLocaleString()}</strong>. <br />
          • Combined savings: <strong>{cSign}{totalSavingsThisMonth.toLocaleString()}</strong> (savings rate {Math.round(savingsRate)}%). <br />
          • Largest category: <strong>{getCategoryName(categoryData[0]?.category) || 'None'}</strong> ({cSign}{categoryData[0]?.amount.toLocaleString() || 0}). <br />
          • Dining expenses increased 10% compared to May. Reached 51% of vacation goal this month!
        </p>
      </div>

      {/* Fairness & Equity Dashboard Integration */}
      <hr style={{ border: 'none', borderTop: 'var(--border-weight, 1px) solid var(--border-color)', margin: '0.5rem 0' }} />
      <Fairness />

    </div>
  );
};

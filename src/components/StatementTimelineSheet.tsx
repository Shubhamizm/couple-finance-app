import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, CheckCircle2, FileText, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Account, CardStatement } from '../types';
import { triggerNativeHaptic, isHapticEnabled } from '../utils/nativeHaptics';
import { FoldAmount } from './FoldAmount';
import { StatementPdfModal } from './StatementPdfModal';

interface StatementTimelineSheetProps {
  isOpen: boolean;
  account: Account | null;
  onClose: () => void;
}

function formatOrdinalDate(dateStr?: string): string {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const suffix =
    d % 10 === 1 && d !== 11
      ? 'st'
      : d % 10 === 2 && d !== 12
        ? 'nd'
        : d % 10 === 3 && d !== 13
          ? 'rd'
          : 'th';
  const monthShort = new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short' });
  return `${d}${suffix} ${monthShort}.`;
}

function formatMonthBanner(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  if (!y || !m) return ym.toUpperCase();
  const monthLong = new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'long' }).toUpperCase();
  return `${monthLong} '${String(y).slice(-2)}`;
}

export const StatementTimelineSheet: React.FC<StatementTimelineSheetProps> = ({
  isOpen,
  account,
  onClose,
}) => {
  const { cardStatements, expenses, household, markStatementPaid, formatDate } = useApp();
  const hapticsEnabled = isHapticEnabled();
  const currency = household.currency || '₹';

  const accountStatements = useMemo(
    () =>
      account
        ? cardStatements
            .filter((s) => s.accountId === account.id)
            .sort((a, b) => b.statementMonth.localeCompare(a.statementMonth))
        : [],
    [cardStatements, account]
  );

  const years = useMemo(() => {
    const yrs = Array.from(
      new Set(accountStatements.map((s) => s.statementMonth.slice(0, 4)).filter(Boolean))
    ).sort((a, b) => b.localeCompare(a));
    return yrs.length > 0 ? yrs : [String(new Date().getFullYear())];
  }, [accountStatements]);

  const [selectedYear, setSelectedYear] = useState<string>(years[0]);
  const [viewingStatement, setViewingStatement] = useState<CardStatement | null>(null);

  if (!isOpen || !account) return null;

  const target =
    typeof document !== 'undefined'
      ? document.querySelector('.mobile-shell') || document.body
      : null;
  if (!target) return null;

  const activeYear = years.includes(selectedYear) ? selectedYear : years[0];
  const filteredStatements = accountStatements.filter((s) =>
    s.statementMonth.startsWith(activeYear)
  );

  const billPayments = expenses.filter(
    (e) =>
      e.accountId === account.id &&
      (e.isSettlement ||
        e.title?.toLowerCase().includes('bill payment') ||
        e.notes?.toLowerCase().includes('credit card bill payment')) &&
      (e.date || '').startsWith(activeYear)
  );

  const allMonths = Array.from(
    new Set([
      ...filteredStatements.map((s) => s.statementMonth),
      ...billPayments.map((p) => (p.date || '').slice(0, 7)),
    ])
  )
    .filter(Boolean)
    .sort((a, b) => b.localeCompare(a));

  return createPortal(
    <>
      <div className="bottom-sheet-backdrop show" onClick={onClose} style={{ zIndex: 120 }} />
      <div
        className="bottom-sheet-panel show"
        onClick={(e) => e.stopPropagation()}
        style={{
          zIndex: 121,
          padding: '0.85rem 1.05rem 1.8rem 1.05rem',
          maxHeight: '90dvh',
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.9rem',
        }}
      >
        <div className="bottom-sheet-grab" />

        {/* Header */}
        <div className="fold-sheet-header">
          <button
            type="button"
            onClick={() => {
              triggerNativeHaptic('light', hapticsEnabled);
              onClose();
            }}
            className="fold-circle-close-btn"
            aria-label="Close statement timeline"
          >
            <X size={16} />
          </button>
          <div className="fold-sheet-title-wrap">
            <h3 className="fold-sheet-title">{account.name} Statements</h3>
          </div>
          <span style={{ width: '36px' }} />
        </div>

        {/* Year Filter Pill */}
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              padding: '0.34rem 0.85rem',
              borderRadius: '12px',
              background: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              fontSize: '0.8rem',
              fontWeight: 700,
              color: 'var(--text-primary)',
              position: 'relative',
            }}
          >
            <Calendar size={14} style={{ color: 'var(--text-muted)' }} />
            <span>{activeYear}</span>
            {years.length > 1 && (
              <select
                value={activeYear}
                onChange={(e) => setSelectedYear(e.target.value)}
                style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer' }}
                aria-label="Select statement year"
              >
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {/* Empty State */}
        {allMonths.length === 0 ? (
          <div className="fold-inner-card" style={{ padding: '2rem 1.1rem', textAlign: 'center', display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
            <span style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--text-primary)' }}>
              No statements captured yet
            </span>
            <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)', lineHeight: 1.45 }}>
              Forward or auto-forward {account.name} monthly statement emails to your Resend inbox and they’ll appear here automatically.
            </span>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
            {allMonths.map((ym) => {
              const stmt = filteredStatements.find((s) => s.statementMonth === ym);
              const monthPayments = billPayments.filter((p) => (p.date || '').startsWith(ym));

              return (
                <div key={ym} style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                  {/* Fold-style Month Banner with top accent stripe */}
                  <div style={{ display: 'inline-flex', flexDirection: 'column', alignSelf: 'flex-start' }}>
                    <div
                      style={{
                        height: '3px',
                        width: '72%',
                        borderRadius: '999px',
                        background: stmt?.status === 'paid' ? 'var(--semantic-positive)' : '#ef4444',
                        marginBottom: '0.2rem',
                      }}
                    />
                    <span
                      style={{
                        fontSize: '0.72rem',
                        fontWeight: 800,
                        letterSpacing: '0.06em',
                        color: 'var(--text-primary)',
                        padding: '0.22rem 0.65rem',
                        borderRadius: '8px',
                        background: 'var(--bg-card)',
                        border: '1px solid var(--border-color)',
                      }}
                    >
                      {formatMonthBanner(ym)}
                    </span>
                  </div>

                  {/* Bill Payment Cards */}
                  {monthPayments.map((pay) => (
                    <div
                      key={pay.id}
                      className="fold-inner-card"
                      style={{ padding: '0.85rem 1rem', display: 'flex', flexDirection: 'column', gap: '0.45rem' }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.76rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                        <span>Bill Payment</span>
                        <span>{formatDate(pay.date)}</span>
                      </div>
                      <div style={{ fontSize: '1.12rem', fontWeight: 800, color: 'var(--semantic-positive)', fontFamily: 'var(--font-title)' }}>
                        +{currency}{Math.round(pay.amount).toLocaleString('en-IN')}
                      </div>
                    </div>
                  ))}

                  {/* Statement Summary Card */}
                  {stmt && (
                    <div
                      className="fold-inner-card"
                      style={{ padding: '0.95rem 1rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                          <Calendar size={14} style={{ color: 'var(--text-muted)' }} />
                          <span>
                            {stmt.statementDate
                              ? `Statement arrived on ${formatOrdinalDate(stmt.statementDate)}`
                              : `${formatMonthBanner(ym)} Statement`}
                          </span>
                        </div>
                        {stmt.status === 'paid' && (
                          <span
                            className="fold-tag-pill"
                            style={{
                              background: 'var(--semantic-positive-bg)',
                              color: 'var(--semantic-positive)',
                              border: '1px solid var(--semantic-positive-border)',
                              fontSize: '0.68rem',
                              fontWeight: 700,
                            }}
                          >
                            <CheckCircle2 size={11} /> Paid
                          </span>
                        )}
                      </div>

                      {/* Dotted leader lines: Min. due & Total due */}
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.48rem' }}>
                        <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.5rem' }}>
                          <FoldAmount value={Math.round(stmt.minDue)} sign="" overridePrecision={0} fontSize="1rem" />
                          <div style={{ flex: 1, borderBottom: '1px dotted var(--border-color)', marginBottom: '0.25rem' }} />
                          <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)', fontWeight: 600 }}>Min. due</span>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.5rem' }}>
                          <FoldAmount value={Math.round(stmt.totalDue)} sign="" overridePrecision={0} fontSize="1.05rem" />
                          <div style={{ flex: 1, borderBottom: '1px dotted var(--border-color)', marginBottom: '0.25rem' }} />
                          <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                            Total due{stmt.dueDate ? ` · ${formatOrdinalDate(stmt.dueDate)}` : ''}
                          </span>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.5rem' }}>
                          <span
                            className="tabular"
                            style={{
                              fontSize: '0.96rem',
                              fontWeight: 800,
                              color: (stmt.rewardsCredited || 0) > 0 ? 'var(--semantic-positive)' : 'var(--text-muted)',
                            }}
                          >
                            {!stmt.rewardsUnit || stmt.rewardsUnit === 'Cashback'
                              ? `${(stmt.rewardsCredited || 0) > 0 ? '+' : ''}${currency}${(stmt.rewardsCredited || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
                              : `${(stmt.rewardsCredited || 0) > 0 ? '+' : ''}${(stmt.rewardsCredited || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })} ${stmt.rewardsUnit}`}
                          </span>
                          <div style={{ flex: 1, borderBottom: '1px dotted var(--border-color)', marginBottom: '0.25rem' }} />
                          <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                            {stmt.rewardsUnit || 'Rewards'} credited
                          </span>
                        </div>
                      </div>

                      <div style={{ display: 'flex', gap: '0.55rem' }}>
                        {stmt.pdfPath && (
                          <button
                            type="button"
                            onClick={() => {
                              triggerNativeHaptic('light', hapticsEnabled);
                              setViewingStatement(stmt);
                            }}
                            style={{
                              flex: 1,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '0.4rem',
                              padding: '0.65rem 0.85rem',
                              borderRadius: '14px',
                              background: 'var(--bg-well)',
                              border: '1px solid var(--border-color)',
                              color: 'var(--text-primary)',
                              fontSize: '0.8rem',
                              fontWeight: 700,
                              cursor: 'pointer',
                            }}
                          >
                            <FileText size={14} style={{ color: 'var(--accent)' }} />
                            <span>View PDF statement</span>
                          </button>
                        )}
                        {stmt.status !== 'paid' && (
                          <button
                            type="button"
                            onClick={() => {
                              triggerNativeHaptic('medium', hapticsEnabled);
                              void markStatementPaid(stmt.id);
                            }}
                            className="fold-pill-navy"
                            style={{
                              padding: '0.65rem 0.9rem',
                              borderRadius: '14px',
                              fontSize: '0.78rem',
                              fontWeight: 700,
                              justifyContent: 'center',
                            }}
                          >
                            Mark as paid
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <StatementPdfModal
        statement={viewingStatement}
        account={account}
        onClose={() => setViewingStatement(null)}
      />
    </>,
    target
  );
};

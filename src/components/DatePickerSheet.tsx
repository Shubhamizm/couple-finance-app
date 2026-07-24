import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';

export const DatePickerSheet: React.FC = () => {
  const { datePickerConfig, closeDatePicker } = useApp();
  
  // Local state to keep track of the month/year currently viewed in the calendar grid
  const [viewYear, setViewYear] = useState<number>(() => new Date().getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(() => new Date().getMonth()); // 0-indexed

  useEffect(() => {
    if (datePickerConfig.isOpen && datePickerConfig.currentValue) {
      const parts = datePickerConfig.currentValue.split('-');
      if (parts.length === 3) {
        const y = parseInt(parts[0], 10);
        const m = parseInt(parts[1], 10) - 1;
        if (!isNaN(y) && !isNaN(m)) {
          setViewYear(y);
          setViewMonth(m);
        }
      }
    }
  }, [datePickerConfig.isOpen, datePickerConfig.currentValue]);

  if (!datePickerConfig.isOpen) return null;

  // Constants
  const MONTHS = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

  // Calculate calendar grid days
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const startDayOfWeek = new Date(viewYear, viewMonth, 1).getDay(); // 0 = Sunday, 6 = Saturday

  const calendarDays: (number | null)[] = [];
  // Fill in blanks for previous month's padding
  for (let i = 0; i < startDayOfWeek; i++) {
    calendarDays.push(null);
  }
  // Fill in days of current month
  for (let i = 1; i <= daysInMonth; i++) {
    calendarDays.push(i);
  }
  // Pad with nulls at the end to make it exactly 42 slots (6 rows of 7 days)
  while (calendarDays.length < 42) {
    calendarDays.push(null);
  }

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear(prev => prev - 1);
    } else {
      setViewMonth(prev => prev - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear(prev => prev + 1);
    } else {
      setViewMonth(prev => prev + 1);
    }
  };

  const selectDate = (dayNum: number) => {
    const formattedMonth = String(viewMonth + 1).padStart(2, '0');
    const formattedDay = String(dayNum).padStart(2, '0');
    const dateStr = `${viewYear}-${formattedMonth}-${formattedDay}`;
    closeDatePicker(dateStr);
  };

  // Quick Preset Helper
  const applyPreset = (type: 'today' | 'yesterday' | 'startOfMonth' | 'endOfMonth') => {
    const now = new Date();
    let target = new Date();

    if (type === 'yesterday') {
      target.setDate(now.getDate() - 1);
    } else if (type === 'startOfMonth') {
      target = new Date(viewYear, viewMonth, 1);
    } else if (type === 'endOfMonth') {
      target = new Date(viewYear, viewMonth + 1, 0);
    }

    const y = target.getFullYear();
    const m = String(target.getMonth() + 1).padStart(2, '0');
    const d = String(target.getDate()).padStart(2, '0');
    closeDatePicker(`${y}-${m}-${d}`);
  };

  // Helper to check if a day is the currently selected date
  const isSelectedDay = (dayNum: number) => {
    if (!datePickerConfig.currentValue) return false;
    const formattedMonth = String(viewMonth + 1).padStart(2, '0');
    const formattedDay = String(dayNum).padStart(2, '0');
    const dateStr = `${viewYear}-${formattedMonth}-${formattedDay}`;
    return datePickerConfig.currentValue === dateStr;
  };

  // Helper to check if a day is "today"
  const isToday = (dayNum: number) => {
    const today = new Date();
    return today.getDate() === dayNum && 
           today.getMonth() === viewMonth && 
           today.getFullYear() === viewYear;
  };

  return (
    <>
      {/* Backdrop */}
      <div 
        className="bottom-sheet-backdrop show"
        onClick={() => closeDatePicker()}
        style={{ zIndex: 1200 }}
      />

      {/* Sliding Sheet Panel */}
      <div 
        className="bottom-sheet-panel show"
        style={{ 
          zIndex: 1201, 
          maxHeight: '90%', 
          padding: '1.25rem 1.25rem calc(1.5rem + env(safe-area-inset-bottom, 0px)) 1.25rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '1rem'
        }}
      >
        {/* Grab Handle */}
        <div className="bottom-sheet-grab" style={{ marginBottom: '0.25rem' }} />

        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.1rem' }}>
          <div>
            <h3 style={{ fontSize: '1.15rem', fontFamily: 'var(--font-title)', fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>
              {datePickerConfig.title || 'Select Date'}
            </h3>
            <p style={{ fontSize: '0.68rem', color: 'var(--text-muted)', margin: 0, marginTop: '0.1rem' }}>
              {datePickerConfig.subtitle || 'Choose a specific date for transactions'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => closeDatePicker()}
            style={{
              background: 'var(--bg-opacity-05)',
              border: 'var(--border-weight, 1px) solid var(--border-color)',
              color: 'var(--text-secondary)',
              borderRadius: 'var(--radius-sm)',
              width: '28px',
              height: '28px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer'
            }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Presets Row */}
        <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', marginBottom: '0.2rem' }}>
          {[
            { label: 'Today', action: () => applyPreset('today') },
            { label: 'Yesterday', action: () => applyPreset('yesterday') },
            { label: '1st of Month', action: () => applyPreset('startOfMonth') },
            { label: 'Last of Month', action: () => applyPreset('endOfMonth') }
          ].map((p, idx) => (
            <button
              key={idx}
              type="button"
              onClick={p.action}
              className="filter-chip-item"
              style={{
                padding: '0.35rem 0.65rem',
                fontSize: '0.68rem',
                fontWeight: 600,
                borderRadius: 'var(--radius-sm)',
                border: 'var(--border-weight, 1px) solid var(--border-color)',
                cursor: 'pointer',
                background: 'none'
              }}
            >
              {p.label}
            </button>
          ))}
        </div>

        {/* Calendar Picker Panel */}
        <div className="glass-panel" style={{ padding: '0.85rem 1rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          
          {/* Calendar Navigation Header */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <button 
              type="button" 
              onClick={handlePrevMonth}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--text-primary)',
                cursor: 'pointer',
                padding: '0.25rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <ChevronLeft size={18} />
            </button>
            <span style={{ fontSize: '0.88rem', fontWeight: 700, fontFamily: 'var(--font-title)', color: 'var(--text-primary)', letterSpacing: '0.01em' }}>
              {MONTHS[viewMonth]} {viewYear}
            </span>
            <button 
              type="button" 
              onClick={handleNextMonth}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--text-primary)',
                cursor: 'pointer',
                padding: '0.25rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <ChevronRight size={18} />
            </button>
          </div>

          {/* Weekdays Row */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '0.25rem', textAlign: 'center' }}>
            {WEEKDAYS.map((day, idx) => (
              <span 
                key={idx} 
                style={{ 
                  fontSize: '0.62rem', 
                  fontWeight: 700, 
                  color: 'var(--text-muted)',
                  fontFamily: 'var(--font-mono, monospace)',
                  textTransform: 'uppercase'
                }}
              >
                {day}
              </span>
            ))}
          </div>

          {/* Days Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '0.25rem', textAlign: 'center' }}>
            {calendarDays.map((day, idx) => {
              if (day === null) {
                return (
                  <div 
                    key={`empty-${idx}`} 
                    style={{ 
                      padding: '0.45rem 0', 
                      fontSize: '0.8rem', 
                      visibility: 'hidden',
                      border: '1.5px solid transparent'
                    }}
                  >
                    &nbsp;
                  </div>
                );
              }

              const selected = isSelectedDay(day);
              const current = isToday(day);

              return (
                <button
                  key={`day-${day}`}
                  type="button"
                  onClick={() => selectDate(day)}
                  style={{
                    background: selected ? 'var(--accent)' : 'none',
                    border: current ? '1px solid var(--accent)' : '1.5px solid transparent',
                    borderRadius: 'var(--radius-sm)',
                    color: selected 
                      ? (document.documentElement.classList.contains('light-mode') ? '#faf7f2' : '#1c1a17')
                      : 'var(--text-primary)',
                    fontFamily: 'var(--font-sans)',
                    fontSize: '0.8rem',
                    fontWeight: selected || current ? 700 : 500,
                    padding: '0.45rem 0',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transition: 'all 0.15s ease',
                    boxShadow: selected ? '0 1px 3px rgba(0,0,0,0.12)' : 'none'
                  }}
                  className="calendar-day-btn"
                >
                  {day}
                </button>
              );
            })}
          </div>
        </div>

        {/* Embedded Style for Calendar days hover */}
        <style>{`
          .calendar-day-btn:hover {
            background-color: var(--bg-opacity-08, rgba(255,255,255,0.08)) !important;
          }
          .light-mode .calendar-day-btn:hover {
            background-color: rgba(200, 132, 60, 0.08) !important;
          }
        `}</style>

      </div>
    </>
  );
};

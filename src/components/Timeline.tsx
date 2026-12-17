import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { 
  Check, 
  Calendar,
  ArrowLeft,
  Info,
  X,
  Trash2
} from 'lucide-react';

// Legacy mapping for old icon strings to unicode emojis
const LEGACY_ICON_MAP: Record<string, string> = {
  Heart: '💖',
  Home: '🏡',
  Award: '🏆',
  Compass: '🧭',
  TrendingUp: '📈',
  Coffee: '☕',
  Star: '⭐'
};

const getMilestoneIcon = (iconStr: string): string => {
  return LEGACY_ICON_MAP[iconStr] || iconStr;
};

interface TimelineProps {
  onBack?: () => void;
  isAdding?: boolean;
  setIsAdding?: (val: boolean) => void;
}

export const Timeline: React.FC<TimelineProps> = ({ onBack, isAdding: propIsAdding, setIsAdding: propSetIsAdding }) => {
  const { milestones, addMilestone, deleteMilestone, expenses, categories, showConfirm, showDatePicker } = useApp();

  const [showInfo, setShowInfo] = useState<boolean>(() => localStorage.getItem('hide_timeline_info_toggle') === 'false');

  const [localIsAdding, setLocalIsAdding] = useState(false);
  const isAdding = propIsAdding !== undefined ? propIsAdding : localIsAdding;
  const setIsAdding = propSetIsAdding !== undefined ? propSetIsAdding : setLocalIsAdding;
  
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [type, setType] = useState<'life' | 'financial'>('life');
  const [description, setDescription] = useState('');
  const [selectedIcon, setSelectedIcon] = useState('💖');
  const [customEmoji, setCustomEmoji] = useState('');
  const [activeFilter, setActiveFilter] = useState<'all' | 'life' | 'financial'>('all');
  const [selectedYear, setSelectedYear] = useState<string>('all');

  const handleCreateMilestone = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) {
      alert('Please fill out title and description.');
      return;
    }
    
    let finalIcon = selectedIcon;
    if (customEmoji.trim()) {
      const emojiArr = Array.from(customEmoji.trim());
      if (emojiArr.length > 0) {
        finalIcon = emojiArr[0];
      }
    }

    addMilestone({
      title: title.trim(),
      date,
      type,
      description: description.trim(),
      icon: finalIcon
    });

    // Reset
    setTitle('');
    setDate(new Date().toISOString().split('T')[0]);
    setType('life');
    setDescription('');
    setSelectedIcon('💖');
    setCustomEmoji('');
    setIsAdding(false);
  };

  const presetEmojis = ['💖', '🏡', '📈', '🏆', '💍', '✈️', '🐱', '👶', '🎉', '📅', '🍽️', '🚗'];

  // All-time relationship highlights calculations based on ledger expenses
  const nonSettlementExpenses = expenses.filter(e => !e.isSettlement);

  const diningCat = categories.find(c => {
    const n = c.name.toLowerCase();
    return n.includes('dining') || n.includes('restaurant') || n.includes('food') || n.includes('cafe');
  });
  const diningCatId = diningCat?.id || 'cat-dining';

  const travelCat = categories.find(c => {
    const n = c.name.toLowerCase();
    return n.includes('travel') || n.includes('trip') || n.includes('flight') || n.includes('vacation');
  });
  const travelCatId = travelCat?.id || 'cat-travel';

  const entCat = categories.find(c => {
    const n = c.name.toLowerCase();
    return n.includes('entertainment') || n.includes('fun') || n.includes('movie') || n.includes('show') || n.includes('leisure');
  });
  const entCatId = entCat?.id || 'cat-ent';

  const groceriesCat = categories.find(c => {
    const n = c.name.toLowerCase();
    return n.includes('groceries') || n.includes('grocery') || n.includes('supermarket') || n.includes('supplies');
  });
  const groceriesCatId = groceriesCat?.id || 'cat-groceries';

  const dinnerCount = nonSettlementExpenses.filter(e => e.category === diningCatId || e.category === 'cat-dining').length;
  const travelCount = nonSettlementExpenses.filter(e => e.category === travelCatId || e.category === 'cat-travel').length;
  const coffeeCount = nonSettlementExpenses.filter(e => {
    const titleLower = e.title.toLowerCase();
    return titleLower.includes('coffee') || titleLower.includes('cafe') || titleLower.includes('starbucks') || titleLower.includes('tea') || titleLower.includes('boba');
  }).length;
  const funCount = nonSettlementExpenses.filter(e => e.category === entCatId || e.category === 'cat-ent').length;
  const groceryCount = nonSettlementExpenses.filter(e => e.category === groceriesCatId || e.category === 'cat-groceries').length;
  const totalAllTimeHighlights = dinnerCount + travelCount + coffeeCount + funCount + groceryCount;

  // Get all unique years from milestones (sorted descending)
  const availableYears = Array.from(
    new Set(milestones.map(m => m.date.substring(0, 4)))
  ).sort().reverse();

  // Filter milestones based on segment selector and year filter
  const filteredMilestones = milestones.filter(m => {
    const matchesFilter = activeFilter === 'all' || m.type === activeFilter;
    const matchesYear = selectedYear === 'all' || m.date.startsWith(selectedYear);
    return matchesFilter && matchesYear;
  });

  const resolveDescription = (desc: string) => {
    if (!desc) return '';
    const uuidRegex = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
    return desc.replace(uuidRegex, (match) => {
      const cat = categories.find(c => c.id === match);
      return cat ? `"${cat.name}"` : match;
    });
  };

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      
      {/* Header and Toggle */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginBottom: '0.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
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
          <h2 style={{ fontSize: '1.55rem', fontFamily: 'var(--font-title)', fontWeight: 800, letterSpacing: '-0.02em', margin: 0 }}>Journey Map</h2>
        </div>
        
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginLeft: onBack ? '2.5rem' : '0' }}>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: 0 }}>Life milestones we built together</p>
            <button
              type="button"
              onClick={() => {
                const nextVal = !showInfo;
                setShowInfo(nextVal);
                localStorage.setItem('hide_timeline_info_toggle', nextVal ? 'false' : 'true');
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
              <Info size={14} />
            </button>
          </div>
          <button 
            className="btn btn-secondary"
            style={{ padding: '0.4rem 0.85rem', fontSize: '0.75rem', borderRadius: 'var(--radius-full)' }}
            onClick={() => setIsAdding(!isAdding)}
          >
            {isAdding ? 'Cancel' : 'Add Event'}
          </button>
        </div>
      </div>

      {showInfo && (
        <div className="info-banner-card animate-fade-in" style={{ marginBottom: '0.5rem' }}>
          <div className="info-banner-header">
            <div className="info-banner-title">
              <Info size={16} style={{ color: 'var(--accent)' }} />
              <span>Journey Map</span>
            </div>
            <button 
              type="button" 
              className="info-banner-close"
              onClick={() => {
                localStorage.setItem('hide_timeline_info_toggle', 'true');
                setShowInfo(false);
              }}
            >
              <X size={14} />
            </button>
          </div>
          <p className="info-banner-body">
            Document your relationship's major milestones—both financial achievements and memorable life events. Track when you started sharing expenses, moved in together, reached a major savings goal, or went on a special trip. Customize each entry with dedicated icons and descriptions to build a visual, chronological scrapbook of your shared path.
          </p>
        </div>
      )}

      {/* All-Time Highlights Stats Widget */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', marginBottom: '0.25rem' }}>
        <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          All-Time Highlights 💖
        </span>
        {totalAllTimeHighlights === 0 ? (
          <div className="glass-panel" style={{
            padding: '1.25rem 0.5rem', 
            textAlign: 'center', 
            fontSize: '0.78rem', 
            color: 'var(--text-muted)',
            lineHeight: 1.4,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '0.35rem'
          }}>
            <span>No shared highlights recorded yet.</span>
            <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>Log some shared experiences in the Ledger! 🍕✨</span>
          </div>
        ) : (
          <div className="bucket-scroll-row" style={{ display: 'flex', gap: '0.75rem', overflowX: 'auto', paddingBottom: '0.5rem', marginBottom: '0.25rem' }}>
            
            {/* Dinner Dates */}
            <div className="glass-panel" style={{
              flex: '0 0 135px',
              padding: '0.75rem',
              borderRadius: 'var(--radius-md)',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              background: 'var(--bg-card)',
              border: 'var(--border-weight, 1px) solid var(--border-color)',
              boxShadow: 'var(--shadow-sm)',
              minHeight: '105px'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '1.2rem' }}>🍽️</span>
                <span style={{ fontSize: '0.6rem', color: 'var(--accent)', fontWeight: 700 }}>DINING</span>
              </div>
              <div style={{ marginTop: '0.4rem' }}>
                <div style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--text-primary)', fontFamily: 'var(--font-title)', lineHeight: 1.1 }}>
                  {dinnerCount}
                </div>
                <div style={{ fontSize: '0.7rem', fontWeight: 600, color: 'var(--text-secondary)', marginTop: '0.1rem' }}>
                  Dinner Dates
                </div>
              </div>
              <div style={{ fontSize: '0.58rem', color: 'var(--text-muted)', marginTop: '0.25rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {dinnerCount > 0 ? 'Delicious meals' : 'Time for a date!'}
              </div>
            </div>

            {/* Coffee Runs */}
            <div className="glass-panel" style={{
              flex: '0 0 135px',
              padding: '0.75rem',
              borderRadius: 'var(--radius-md)',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              background: 'var(--bg-card)',
              border: 'var(--border-weight, 1px) solid var(--border-color)',
              boxShadow: 'var(--shadow-sm)',
              minHeight: '105px'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '1.2rem' }}>☕</span>
                <span style={{ fontSize: '0.6rem', color: 'var(--text-secondary)', fontWeight: 700 }}>CAFFEINE</span>
              </div>
              <div style={{ marginTop: '0.4rem' }}>
                <div style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--text-primary)', fontFamily: 'var(--font-title)', lineHeight: 1.1 }}>
                  {coffeeCount}
                </div>
                <div style={{ fontSize: '0.7rem', fontWeight: 600, color: 'var(--text-secondary)', marginTop: '0.1rem' }}>
                  Coffee Runs
                </div>
              </div>
              <div style={{ fontSize: '0.58rem', color: 'var(--text-muted)', marginTop: '0.25rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {coffeeCount > 0 ? 'Fueling chats' : 'Need coffee?'}
              </div>
            </div>

            {/* Trips */}
            <div className="glass-panel" style={{
              flex: '0 0 135px',
              padding: '0.75rem',
              borderRadius: 'var(--radius-md)',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              background: 'var(--bg-card)',
              border: 'var(--border-weight, 1px) solid var(--border-color)',
              boxShadow: 'var(--shadow-sm)',
              minHeight: '105px'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '1.2rem' }}>✈️</span>
                <span style={{ fontSize: '0.6rem', color: 'var(--accent)', fontWeight: 700 }}>TRAVEL</span>
              </div>
              <div style={{ marginTop: '0.4rem' }}>
                <div style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--text-primary)', fontFamily: 'var(--font-title)', lineHeight: 1.1 }}>
                  {travelCount}
                </div>
                <div style={{ fontSize: '0.7rem', fontWeight: 600, color: 'var(--text-secondary)', marginTop: '0.1rem' }}>
                  Getaways
                </div>
              </div>
              <div style={{ fontSize: '0.58rem', color: 'var(--text-muted)', marginTop: '0.25rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {travelCount > 0 ? 'Making memories' : 'Where to next?'}
              </div>
            </div>

            {/* Movie Nights */}
            <div className="glass-panel" style={{
              flex: '0 0 135px',
              padding: '0.75rem',
              borderRadius: 'var(--radius-md)',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              background: 'var(--bg-card)',
              border: 'var(--border-weight, 1px) solid var(--border-color)',
              boxShadow: 'var(--shadow-sm)',
              minHeight: '105px'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '1.2rem' }}>🍿</span>
                <span style={{ fontSize: '0.6rem', color: 'var(--accent)', fontWeight: 700 }}>FUN</span>
              </div>
              <div style={{ marginTop: '0.4rem' }}>
                <div style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--text-primary)', fontFamily: 'var(--font-title)', lineHeight: 1.1 }}>
                  {funCount}
                </div>
                <div style={{ fontSize: '0.7rem', fontWeight: 600, color: 'var(--text-secondary)', marginTop: '0.1rem' }}>
                  Movie Nights
                </div>
              </div>
              <div style={{ fontSize: '0.58rem', color: 'var(--text-muted)', marginTop: '0.25rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {funCount > 0 ? 'Laughter & films' : 'How about a movie?'}
              </div>
            </div>

            {/* Grocery Runs */}
            <div className="glass-panel" style={{
              flex: '0 0 135px',
              padding: '0.75rem',
              borderRadius: 'var(--radius-md)',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              background: 'var(--bg-card)',
              border: 'var(--border-weight, 1px) solid var(--border-color)',
              boxShadow: 'var(--shadow-sm)',
              minHeight: '105px'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '1.2rem' }}>🛒</span>
                <span style={{ fontSize: '0.6rem', color: 'var(--text-secondary)', fontWeight: 700 }}>NEST</span>
              </div>
              <div style={{ marginTop: '0.4rem' }}>
                <div style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--text-primary)', fontFamily: 'var(--font-title)', lineHeight: 1.1 }}>
                  {groceryCount}
                </div>
                <div style={{ fontSize: '0.7rem', fontWeight: 600, color: 'var(--text-secondary)', marginTop: '0.1rem' }}>
                  Grocery Runs
                </div>
              </div>
              <div style={{ fontSize: '0.58rem', color: 'var(--text-muted)', marginTop: '0.25rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {groceryCount > 0 ? 'Stocking our nest' : 'Fridge is empty!'}
              </div>
            </div>

          </div>
        )}
      </div>

      {/* Add Milestone Form */}
      {isAdding && (
        <form onSubmit={handleCreateMilestone} className="glass-panel animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <h3 style={{ fontSize: '0.95rem', fontFamily: 'var(--font-title)', fontWeight: 700 }}>Log Event</h3>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            {/* Title Input Card */}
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
                placeholder="e.g., Anniversary, Moved in together, Adopted a pet" 
                value={title} 
                onChange={(e) => setTitle(e.target.value)} 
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
            </div>

            {/* Date Input Card */}
            <div 
              onClick={async () => {
                const selected = await showDatePicker(date);
                if (selected) setDate(selected);
              }}
              style={{
                background: 'var(--bg-card)',
                border: 'var(--border-weight, 1px) solid var(--border-color)',
                borderRadius: 'var(--radius-md)',
                padding: '0.65rem 0.85rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                cursor: 'pointer',
                flex: 1
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <Calendar size={18} style={{ color: 'var(--accent)', flexShrink: 0 }} />
                <span style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                  {date ? new Date(date + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Select Date'}
                </span>
              </div>
            </div>

            {/* Event Type Chip Row */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
              <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', fontWeight: 600, minWidth: '52px', flexShrink: 0 }}>
                Type
              </span>
              <div style={{ display: 'flex', gap: '0.4rem', flex: 1 }}>
                <button
                  type="button"
                  onClick={() => setType('life')}
                  style={{
                    flex: 1,
                    padding: '0.4rem 0.75rem',
                    borderRadius: '20px',
                    border: type === 'life' ? 'var(--border-weight, 1.5px) solid var(--accent)' : 'var(--border-weight, 1px) solid var(--border-color)',
                    background: type === 'life' ? 'var(--accent-light)' : 'var(--bg-card)',
                    color: type === 'life' ? 'var(--accent)' : 'var(--text-secondary)',
                    fontSize: '0.75rem',
                    fontWeight: type === 'life' ? 600 : 500,
                    cursor: 'pointer',
                    textAlign: 'center'
                  }}
                >
                  Life Event
                </button>
                <button
                  type="button"
                  onClick={() => setType('financial')}
                  style={{
                    flex: 1,
                    padding: '0.4rem 0.75rem',
                    borderRadius: '20px',
                    border: type === 'financial' ? 'var(--border-weight, 1.5px) solid var(--primary)' : 'var(--border-weight, 1px) solid var(--border-color)',
                    background: type === 'financial' ? 'var(--primary-light)' : 'var(--bg-card)',
                    color: type === 'financial' ? 'var(--primary)' : 'var(--text-secondary)',
                    fontSize: '0.75rem',
                    fontWeight: type === 'financial' ? 600 : 500,
                    cursor: 'pointer',
                    textAlign: 'center'
                  }}
                >
                  Financial
                </button>
              </div>
            </div>
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Choose Emoji Icon</label>
            <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', marginBottom: '0.5rem' }}>
              {presetEmojis.map(emoji => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => {
                    setSelectedIcon(emoji);
                    setCustomEmoji('');
                  }}
                  className="btn"
                  style={{
                    padding: '0',
                    background: (selectedIcon === emoji && !customEmoji) ? 'var(--primary-light)' : 'var(--bg-opacity-02)',
                    border: (selectedIcon === emoji && !customEmoji) ? 'var(--border-weight, 1px) solid var(--primary)' : 'var(--border-weight, 1px) solid var(--border-color)',
                    borderRadius: 'var(--radius-full)',
                    width: '36px',
                    height: '36px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '1rem',
                    cursor: 'pointer'
                  }}
                >
                  {emoji}
                </button>
              ))}
            </div>
            
            {/* Custom Emoji Input Card */}
            <div style={{
              background: 'var(--bg-card)',
              border: 'var(--border-weight, 1px) solid var(--border-color)',
              borderRadius: 'var(--radius-md)',
              padding: '0.15rem 0.85rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem'
            }}>
              <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', fontWeight: 500 }}>Or type custom emoji:</span>
              <input 
                type="text" 
                placeholder="e.g. 💍, 🏡, 🐱" 
                value={customEmoji} 
                onChange={(e) => {
                  setCustomEmoji(e.target.value);
                }} 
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
            </div>
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Description</label>
            <textarea 
              value={description} 
              onChange={(e) => setDescription(e.target.value)} 
              placeholder="What makes this event special?" 
              className="form-textarea"
              rows={2}
              required
            />
          </div>

          <button type="submit" className="btn btn-primary" style={{ padding: '0.6rem', borderRadius: 'var(--radius-full)', fontWeight: 700 }}>
            <Check size={16} />
            <span>Add Event</span>
          </button>
        </form>
      )}

      {/* Segmented Filter Selector */}
      <div className="segment-tabs" style={{ marginBottom: '0.5rem' }}>
        <button
          type="button"
          onClick={() => setActiveFilter('all')}
          className={`segment-tab ${activeFilter === 'all' ? 'active' : ''}`}
        >
          All Events
        </button>
        <button
          type="button"
          onClick={() => setActiveFilter('life')}
          className={`segment-tab ${activeFilter === 'life' ? 'active' : ''}`}
        >
          Life 💖
        </button>
        <button
          type="button"
          onClick={() => setActiveFilter('financial')}
          className={`segment-tab ${activeFilter === 'financial' ? 'active' : ''}`}
        >
          Financial 📈
        </button>
      </div>

      {/* Year Filter Row */}
      {availableYears.length > 1 && (
        <div style={{ 
          display: 'flex', 
          gap: '0.45rem', 
          overflowX: 'auto', 
          paddingBottom: '0.35rem', 
          marginTop: '-0.25rem',
          marginBottom: '0.5rem',
          WebkitOverflowScrolling: 'touch'
        }} className="no-scrollbar">
          <button
            type="button"
            onClick={() => setSelectedYear('all')}
            style={{
              padding: '0.35rem 0.8rem',
              borderRadius: 'var(--radius-full)',
              fontSize: '0.72rem',
              fontWeight: 700,
              border: 'var(--border-weight, 1px) solid ' + (selectedYear === 'all' ? 'var(--accent-border)' : 'var(--border-color)'),
              background: selectedYear === 'all' ? 'var(--accent-light)' : 'var(--bg-card)',
              color: selectedYear === 'all' ? 'var(--accent)' : 'var(--text-secondary)',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              transition: 'all 0.2s ease',
              outline: 'none'
            }}
          >
            All Years
          </button>
          {availableYears.map(year => {
            const isActive = selectedYear === year;
            return (
              <button
                key={year}
                type="button"
                onClick={() => setSelectedYear(year)}
                style={{
                  padding: '0.35rem 0.8rem',
                  borderRadius: 'var(--radius-full)',
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  border: 'var(--border-weight, 1px) solid ' + (isActive ? 'var(--accent-border)' : 'var(--border-color)'),
                  background: isActive ? 'var(--accent-light)' : 'var(--bg-card)',
                  color: isActive ? 'var(--accent)' : 'var(--text-secondary)',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  transition: 'all 0.2s ease',
                  outline: 'none'
                }}
              >
                {year}
              </button>
            );
          })}
        </div>
      )}

      {/* Vertical Timeline Tree */}
      <div style={{ position: 'relative', paddingLeft: '2.25rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        
        {/* Central connecting line */}
        <div style={{ 
          position: 'absolute', 
          left: '15px', 
          top: '10px', 
          bottom: '10px', 
          width: '2px', 
          backgroundColor: 'var(--border-color)'
        }} />

        {filteredMilestones.length === 0 ? (
          <p style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '2rem 0', fontSize: '0.85rem' }}>
            {activeFilter === 'all' 
              ? 'No milestones added. Log an event to start building your relationship journey map!'
              : `No ${activeFilter} milestones found.`}
          </p>
        ) : (
          [...filteredMilestones].sort((a, b) => b.date.localeCompare(a.date)).map((m) => {
            const isFinancial = m.type === 'financial';

            return (
              <div key={m.id} style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                
                {/* Milestone Node Badge */}
                <div style={{
                  position: 'absolute',
                  left: '-32px',
                  top: '12px',
                  width: '22px',
                  height: '22px',
                  borderRadius: 'var(--radius-full)',
                  backgroundColor: isFinancial ? 'var(--primary-light)' : 'var(--accent-light)',
                  border: `var(--border-weight, 1.5px) solid ${isFinancial ? 'var(--primary)' : 'var(--accent)'}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  zIndex: 2,
                  fontSize: '0.8rem'
                }}>
                  {getMilestoneIcon(m.icon)}
                </div>

                {/* Content Panel */}
                <div style={{ 
                  padding: '0.65rem 0 0.85rem 0',
                  borderBottom: 'var(--border-weight, 1px) solid var(--border-color)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.25rem'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
                    <h3 style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0, flex: 1 }}>
                      {m.title}
                    </h3>
                    
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexShrink: 0 }}>
                      <span style={{ 
                        fontSize: '0.65rem', 
                        color: 'var(--text-muted)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.2rem'
                      }}>
                        <Calendar size={10} />
                        {m.date}
                      </span>
                      
                      <button
                        type="button"
                        onClick={async () => {
                          const confirm = await showConfirm(
                            'Delete Milestone',
                            `Are you sure you want to delete "${m.title}"?`,
                            'Delete',
                            'Cancel',
                            true
                          );
                          if (confirm) {
                            deleteMilestone(m.id);
                          }
                        }}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: 'var(--text-muted)',
                          cursor: 'pointer',
                          padding: '2px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          borderRadius: '4px',
                          transition: 'color 0.2s'
                        }}
                        title="Delete milestone"
                        onMouseEnter={(e) => e.currentTarget.style.color = 'var(--coral)'}
                        onMouseLeave={(e) => e.currentTarget.style.color = 'var(--text-muted)'}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>

                  <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', lineHeight: '1.4', margin: 0 }}>
                    {resolveDescription(m.description)}
                  </p>
                  
                  <div style={{ display: 'flex', gap: '0.25rem', marginTop: '0.15rem' }}>
                    <span className={`badge ${isFinancial ? 'badge-ours' : 'badge-mine'}`} style={{ fontSize: '0.55rem', padding: '0.05rem 0.35rem' }}>
                      {isFinancial ? 'financial' : 'journey'}
                    </span>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

    </div>
  );
};

import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { 
  Heart, 
  Home, 
  Award, 
  Compass, 
  TrendingUp, 
  Coffee, 
  Star, 
  Check, 
  Calendar,
  ArrowLeft,
  Info,
  X 
} from 'lucide-react';

// Map icon string to Lucide component
const IconMap: Record<string, React.ComponentType<any>> = {
  Heart: Heart,
  Home: Home,
  Award: Award,
  Compass: Compass,
  TrendingUp: TrendingUp,
  Coffee: Coffee,
  Star: Star
};

interface TimelineProps {
  onBack?: () => void;
  isAdding?: boolean;
  setIsAdding?: (val: boolean) => void;
}

export const Timeline: React.FC<TimelineProps> = ({ onBack, isAdding: propIsAdding, setIsAdding: propSetIsAdding }) => {
  const { milestones, addMilestone } = useApp();

  const [showInfo, setShowInfo] = useState<boolean>(() => localStorage.getItem('hide_timeline_info_toggle') !== 'true');

  const [localIsAdding, setLocalIsAdding] = useState(false);
  const isAdding = propIsAdding !== undefined ? propIsAdding : localIsAdding;
  const setIsAdding = propSetIsAdding !== undefined ? propSetIsAdding : setLocalIsAdding;
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [type, setType] = useState<'life' | 'financial'>('life');
  const [description, setDescription] = useState('');
  const [selectedIcon, setSelectedIcon] = useState('Heart');

  const handleCreateMilestone = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) {
      alert('Please fill out title and description.');
      return;
    }
    addMilestone({
      title: title.trim(),
      date,
      type,
      description: description.trim(),
      icon: selectedIcon
    });
    // Reset
    setTitle('');
    setDate(new Date().toISOString().split('T')[0]);
    setType('life');
    setDescription('');
    setSelectedIcon('Heart');
    setIsAdding(false);
  };

  const icons = ['Heart', 'Home', 'Award', 'Compass', 'TrendingUp', 'Coffee', 'Star'];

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
          <h2 style={{ fontSize: '1.25rem', fontFamily: 'var(--font-title)', fontWeight: 800, margin: 0 }}>Journey Map</h2>
        </div>
        
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginLeft: onBack ? '2.5rem' : '0' }}>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: 0 }}>Life milestones we built together</p>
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
            Log personal and financial milestones of your couple journey. Build a beautiful visual timeline of shared achievements.
          </p>
        </div>
      )}

      {/* Add Milestone Form */}
      {isAdding && (
        <form onSubmit={handleCreateMilestone} className="glass-panel animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <h3 style={{ fontSize: '0.95rem', fontFamily: 'var(--font-title)', fontWeight: 700 }}>Log Event</h3>
          
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Title</label>
            <input 
              type="text" 
              placeholder="e.g., Anniversary, Moved in together, Adopted a pet" 
              value={title} 
              onChange={(e) => setTitle(e.target.value)} 
              className="form-input" 
              required
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1.2fr', gap: '0.75rem' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Date</label>
              <input 
                type="date" 
                value={date} 
                onChange={(e) => setDate(e.target.value)} 
                className="form-input" 
                required
              />
            </div>
            
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Type</label>
              <select 
                value={type} 
                onChange={(e) => setType(e.target.value as 'life' | 'financial')}
                className="form-select"
              >
                <option value="life">Life Event</option>
                <option value="financial">Financial milestone</option>
              </select>
            </div>
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Icon Symbol</label>
            <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
              {icons.map(ic => {
                const Comp = IconMap[ic] || Star;
                return (
                  <button
                    key={ic}
                    type="button"
                    onClick={() => setSelectedIcon(ic)}
                    className="btn"
                    style={{
                      padding: '0.4rem',
                      background: selectedIcon === ic ? 'var(--primary-glow)' : 'rgba(255,255,255,0.02)',
                      border: selectedIcon === ic ? '1px solid var(--primary)' : '1px solid rgba(255,255,255,0.08)',
                      borderRadius: 'var(--radius-full)',
                      width: '32px',
                      height: '32px'
                    }}
                  >
                    <Comp size={14} style={{ color: selectedIcon === ic ? 'var(--primary)' : 'inherit' }} />
                  </button>
                );
              })}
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

          <button type="submit" className="btn btn-primary" style={{ padding: '0.6rem', borderRadius: 'var(--radius-full)', fontWeight: 800 }}>
            <Check size={16} />
            <span>Add Event</span>
          </button>
        </form>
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
          backgroundColor: 'rgba(255,255,255,0.06)'
        }} />

        {milestones.length === 0 ? (
          <p style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '2rem 0', fontSize: '0.85rem' }}>
            No milestones added. Log an event to start building your relationship journey map!
          </p>
        ) : (
          milestones.map((m) => {
            const IconComp = IconMap[m.icon] || Star;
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
                  backgroundColor: isFinancial ? 'var(--primary-glow)' : 'var(--accent-glow)',
                  border: `1.5px solid ${isFinancial ? 'var(--primary)' : 'var(--accent)'}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  zIndex: 2,
                  color: isFinancial ? 'var(--primary)' : 'var(--accent)'
                }}>
                  <IconComp size={10} />
                </div>

                {/* Content Panel */}
                <div style={{ 
                  padding: '0.65rem 0 0.85rem 0',
                  borderBottom: '1px solid rgba(255, 255, 255, 0.04)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.25rem'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h3 style={{ fontSize: '0.9rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
                      {m.title}
                    </h3>
                    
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
                  </div>

                  <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', lineHeight: '1.4', margin: 0 }}>
                    {m.description}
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

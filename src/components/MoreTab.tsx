import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { 
  Settings, 
  LineChart, 
  RotateCcw, 
  Wallet, 
  FolderHeart, 
  Compass, 
  Info,
  Sliders,
  Check,
  HelpCircle,
  MoreVertical,
  Activity,
  PiggyBank,
  Share2,
  X,
  Tag,
  Users,
  GripVertical
} from 'lucide-react';

interface MoreTabProps {
  pinnedTabs: string[];
  onUpdatePinnedTabs: (tabs: string[]) => void;
  onNavigateSubScreen: (screenName: string) => void;
  onOpenSettings: () => void;
  onOpenReports: () => void;
  onOpenSubscriptions: () => void;
}

const DEFAULT_TILE_ORDER = [
  'settings',
  'reports',
  'subscriptions',
  'budgets',
  'savings',
  'buckets',
  'timeline',
  'partnerLink',
  'incomes',
  'categories'
];

export const MoreTab: React.FC<MoreTabProps> = ({
  pinnedTabs,
  onUpdatePinnedTabs,
  onNavigateSubScreen,
  onOpenSettings,
  onOpenReports,
  onOpenSubscriptions
}) => {
  const { household, partnerInvited, currentUser, setCurrentUser } = useApp();
  const [showCustomizer, setShowCustomizer] = useState(false);
  const [selectedTabs, setSelectedTabs] = useState<string[]>(pinnedTabs);
  const [showModeGuide, setShowModeGuide] = useState(false);

  const [showMenu, setShowMenu] = useState(false);
  const [isRearranging, setIsRearranging] = useState(false);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);

  const [tileOrder, setTileOrder] = useState<string[]>(() => {
    const saved = localStorage.getItem('more_tiles_order');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length === DEFAULT_TILE_ORDER.length) {
          const allExist = parsed.every(item => DEFAULT_TILE_ORDER.includes(item));
          if (allExist) return parsed;
        }
      } catch (e) {
        // fallback
      }
    }
    return DEFAULT_TILE_ORDER;
  });

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>, index: number) => {
    if (!isRearranging) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDraggedIndex(index);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>, index: number) => {
    if (draggedIndex === null || draggedIndex !== index) return;

    const element = document.elementFromPoint(e.clientX, e.clientY);
    if (!element) return;

    const cardElement = element.closest('[data-index]');
    if (!cardElement) return;

    const hoverIndex = parseInt(cardElement.getAttribute('data-index') || '', 10);
    if (isNaN(hoverIndex) || hoverIndex === draggedIndex) return;

    const newOrder = [...tileOrder];
    const temp = newOrder[draggedIndex];
    newOrder[draggedIndex] = newOrder[hoverIndex];
    newOrder[hoverIndex] = temp;

    setTileOrder(newOrder);
    setDraggedIndex(hoverIndex);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (draggedIndex === null) return;
    e.currentTarget.releasePointerCapture(e.pointerId);
    setDraggedIndex(null);
    localStorage.setItem('more_tiles_order', JSON.stringify(tileOrder));
  };

  const handleResetOrder = () => {
    if (window.confirm('Reset the More menu tiles to the default order?')) {
      localStorage.removeItem('more_tiles_order');
      setTileOrder(DEFAULT_TILE_ORDER);
      setShowMenu(false);
    }
  };

  const tileDefinitions: Record<string, {
    label: string;
    desc: string;
    icon: React.ComponentType<any>;
    color: string;
    bg?: string;
    fullWidth?: boolean;
    badge?: React.ReactNode;
    onClick: () => void;
  }> = {
    settings: {
      label: 'Settings & Customization',
      desc: 'Profiles, incomes, sharing modes, and currencies',
      icon: Settings,
      color: 'var(--text-secondary)',
      bg: 'linear-gradient(135deg, rgba(255,255,255,0.02) 0%, rgba(255,255,255,0.005) 100%)',
      fullWidth: true,
      onClick: onOpenSettings
    },
    reports: {
      label: 'All Spending Summary',
      desc: 'Joint analytics breakdown and monthly cashflow',
      icon: LineChart,
      color: 'var(--accent)',
      bg: 'linear-gradient(135deg, var(--accent-light) 0%, var(--bg-card) 100%)',
      fullWidth: true,
      onClick: onOpenReports
    },
    subscriptions: {
      label: 'Recurring',
      desc: 'Obligations summary, recurring bills, and subscriptions',
      icon: RotateCcw,
      color: 'var(--accent)',
      onClick: onOpenSubscriptions
    },
    budgets: {
      label: 'Budgets',
      desc: 'Category limit targets and warnings',
      icon: Wallet,
      color: '#f59e0b',
      onClick: () => onNavigateSubScreen('budgets')
    },
    savings: {
      label: 'Savings Goals',
      desc: 'Goa trip and housing contribution pools',
      icon: PiggyBank,
      color: '#10b981',
      onClick: () => onNavigateSubScreen('savings')
    },
    buckets: {
      label: 'Buckets',
      desc: 'Separate trip accounts and general ledger',
      icon: FolderHeart,
      color: '#fb7185',
      onClick: () => onNavigateSubScreen('buckets')
    },
    timeline: {
      label: 'Milestones',
      desc: 'Anniversary logs and spending milestones',
      icon: Compass,
      color: '#3b82f6',
      onClick: () => onNavigateSubScreen('timeline')
    },
    partnerLink: {
      label: 'Link Partner',
      desc: 'Generate invite code or sync timelines',
      icon: Share2,
      color: 'var(--primary)',
      badge: partnerInvited ? <span style={{ fontSize: '0.55rem', color: 'var(--primary)', fontWeight: 600 }}>Linked</span> : undefined,
      onClick: () => onNavigateSubScreen('partnerLink')
    },
    incomes: {
      label: 'Partner Incomes',
      desc: 'Profiles, incomes, and money sharing modes',
      icon: Users,
      color: 'var(--accent)',
      onClick: () => onNavigateSubScreen('incomes')
    },
    categories: {
      label: 'Categories',
      desc: 'Manage custom expense categories',
      icon: Tag,
      color: '#ec4899',
      onClick: () => onNavigateSubScreen('categories')
    }
  };

  const availableTabs = [
    { id: 'dashboard', label: 'Home', icon: Sliders, desc: 'Overview, balances, flow summary' },
    { id: 'ledger', label: 'Summary', icon: Activity, desc: 'Transaction history and filter cockpit' },
    { id: 'subscriptions', label: 'Recurring', icon: RotateCcw, desc: 'Recurring bills, subscriptions, upcoming obligations' },
    { id: 'savings', label: 'Goals', icon: PiggyBank, desc: 'Joint vacation and house targets' },
    { id: 'budgets', label: 'Budgets', icon: Wallet, desc: 'Category-specific monthly warning limits' },
    { id: 'buckets', label: 'Buckets', icon: FolderHeart, desc: 'Scope transactions to specific projects' },
    { id: 'timeline', label: 'Timeline', icon: Compass, desc: 'Joint achievements and anniversaries log' },
    { id: 'categories', label: 'Categories', icon: Tag, desc: 'Add or remove custom expense categories' },
    { id: 'incomes', label: 'Incomes', icon: Users, desc: 'Manage partner profiles and income details' }
  ];

  const handleToggleTab = (tabId: string) => {
    if (selectedTabs.includes(tabId)) {
      setSelectedTabs(prev => prev.filter(id => id !== tabId));
    } else {
      if (selectedTabs.length >= 4) {
        alert('You can select up to 4 items. Please unselect another item first.');
        return;
      }
      setSelectedTabs(prev => [...prev, tabId]);
    }
  };

  const handleSaveCustomizer = () => {
    if (selectedTabs.length < 1 || selectedTabs.length > 4) {
      alert('Please select between 1 and 4 items to pin to the bottom navigation bar.');
      return;
    }
    onUpdatePinnedTabs(selectedTabs);
    setShowCustomizer(false);
  };

  const isPinned = (tabId: string) => pinnedTabs.includes(tabId);

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', paddingBottom: '2.5rem' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
        <div>
          <h2 style={{ fontSize: '1.25rem', fontFamily: 'var(--font-title)', fontWeight: 800 }}>More</h2>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Additional features & customize navigation</p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', color: 'var(--text-muted)', position: 'relative' }}>
          <HelpCircle size={18} style={{ cursor: 'pointer' }} onClick={() => setShowModeGuide(true)} />
          <button 
            type="button"
            onClick={() => setShowMenu(!showMenu)}
            style={{ 
              background: 'none', 
              border: 'none', 
              color: 'var(--text-secondary)', 
              cursor: 'pointer', 
              padding: 0,
              display: 'flex',
              alignItems: 'center'
            }}
          >
            <MoreVertical size={18} />
          </button>
          
          {showMenu && (
            <>
              <div 
                onClick={() => setShowMenu(false)}
                style={{ 
                  position: 'fixed', 
                  top: 0, 
                  left: 0, 
                  right: 0, 
                  bottom: 0, 
                  zIndex: 99 
                }}
              />
              <div 
                className="glass-panel animate-fade-in"
                style={{
                  position: 'absolute',
                  top: '1.5rem',
                  right: 0,
                  width: '160px',
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-color)',
                  borderRadius: 'var(--radius-md)',
                  padding: '0.25rem',
                  zIndex: 100,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.1rem',
                  boxShadow: 'var(--shadow-lg)'
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    setIsRearranging(true);
                    setShowMenu(false);
                  }}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--text-primary)',
                    padding: '0.5rem 0.75rem',
                    textAlign: 'left',
                    fontSize: '0.75rem',
                    cursor: 'pointer',
                    borderRadius: 'var(--radius-sm)',
                    width: '100%',
                    fontWeight: 700
                  }}
                  className="dropdown-item"
                >
                  Rearrange Tiles
                </button>
                <button
                  type="button"
                  onClick={handleResetOrder}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--coral)',
                    padding: '0.5rem 0.75rem',
                    textAlign: 'left',
                    fontSize: '0.75rem',
                    cursor: 'pointer',
                    borderRadius: 'var(--radius-sm)',
                    width: '100%',
                    fontWeight: 700
                  }}
                  className="dropdown-item"
                >
                  Reset to Default
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Rearrange Mode Instructions Banner */}
      {isRearranging && (
        <div className="rearrange-banner animate-fade-in" style={{ marginBottom: '0.25rem' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
            <span style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--accent)' }}>Tile Rearranging Mode</span>
            <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>Drag and drop any card to reorder them in the menu.</span>
          </div>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setIsRearranging(false)}
            style={{ padding: '0.4rem 1.15rem', fontSize: '0.72rem', borderRadius: 'var(--radius-full)', fontWeight: 800 }}
          >
            Done
          </button>
        </div>
      )}

      {/* Profile Switcher Card */}
      <div 
        className="glass-panel animate-fade-in" 
        style={{ 
          background: 'rgba(255, 255, 255, 0.01)', 
          border: '1px solid var(--border-color)', 
          padding: '0.85rem 1rem', 
          display: 'flex', 
          justifyContent: 'space-between', 
          alignItems: 'center',
          borderRadius: 'var(--radius-lg)'
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
          <h4 style={{ fontSize: '0.75rem', color: 'var(--accent)', fontWeight: 800, margin: 0, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Simulate Partner View
          </h4>
          <p style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', margin: 0 }}>
            Viewing as: <strong>{currentUser === 'A' ? household.nameA : household.nameB}</strong>
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCurrentUser(currentUser === 'A' ? 'B' : 'A')}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.45rem',
            background: 'rgba(255, 255, 255, 0.04)',
            padding: '0.4rem 0.75rem',
            borderRadius: 'var(--radius-full)',
            cursor: 'pointer',
            border: '1px solid var(--border-color)',
            transition: 'all 0.2s ease',
            color: 'var(--text-primary)',
            fontSize: '0.72rem',
            fontWeight: 800
          }}
        >
          <div style={{
            width: '18px',
            height: '18px',
            borderRadius: 'var(--radius-full)',
            background: currentUser === 'A' ? 'var(--primary)' : 'var(--accent)',
            color: '#0c0d12',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '0.65rem',
            fontWeight: '900'
          }}>
            {currentUser}
          </div>
          <span>Switch User</span>
        </button>
      </div>

      {/* Mode Guide Banner Modal */}
      {showModeGuide && (
        <div className="glass-panel animate-fade-in" style={{ background: 'var(--bg-card)', padding: '1rem', border: '1px solid var(--accent)', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h4 style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--accent)', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
              <Info size={14} /> money modes guide
            </h4>
            <button type="button" onClick={() => setShowModeGuide(false)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
              <X size={14} />
            </button>
          </div>
          <p style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', lineHeight: '1.4' }}>
            <strong>Fully Shared:</strong> Both partners share all logged expenses 50/50.<br />
            <strong>Income-Based:</strong> Splits expenses dynamically based on partner income ratio (current: {household.incomeA} vs {household.incomeB}).<br />
            <strong>Shared Only:</strong> Shared transactions are split equally; personal items remain completely private.
          </p>
        </div>
      )}

      {/* Navigation Customizer Card */}
      <div className="glass-panel" style={{ background: 'rgba(255,255,255,0.01)', border: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', gap: '0.75rem', padding: '1rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h4 style={{ fontSize: '0.8rem', color: 'var(--primary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <Sliders size={14} /> Configure Bottom Bar
          </h4>
          <button 
            type="button" 
            className="btn btn-secondary" 
            onClick={() => {
              setSelectedTabs(pinnedTabs);
              setShowCustomizer(!showCustomizer);
            }}
            style={{ padding: '0.25rem 0.65rem', fontSize: '0.7rem', borderRadius: 'var(--radius-md)' }}
          >
            {showCustomizer ? 'Cancel' : 'Edit'}
          </button>
        </div>
        <p style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', lineHeight: '1.35', margin: 0 }}>
          Pick up to 4 screens you want to pin directly to the bottom navigation bar. Unpinned tools will remain accessible here.
        </p>

        {showCustomizer ? (
          <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', borderTop: '1px solid var(--border-color)', paddingTop: '0.75rem', marginTop: '0.25rem' }}>
            <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>
              Select Pinned Screens ({selectedTabs.length}/4)
            </span>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              {availableTabs.map(tab => {
                const isSelected = selectedTabs.includes(tab.id);
                const IconComp = tab.icon;
                return (
                  <div 
                    key={tab.id}
                    className={`customizer-item ${isSelected ? 'selected' : ''}`}
                    onClick={() => handleToggleTab(tab.id)}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <IconComp size={15} style={{ color: isSelected ? 'var(--primary)' : 'var(--text-muted)' }} />
                      <div>
                        <span style={{ fontSize: '0.75rem', fontWeight: 700, color: isSelected ? 'var(--text-primary)' : 'var(--text-secondary)' }}>{tab.label}</span>
                        <span style={{ display: 'block', fontSize: '0.6rem', color: 'var(--text-muted)', marginTop: '0.05rem' }}>{tab.desc}</span>
                      </div>
                    </div>
                    <div style={{ 
                      width: '16px', 
                      height: '16px', 
                      borderRadius: 'var(--radius-sm)', 
                      border: `1px solid ${isSelected ? 'var(--primary)' : 'var(--border-color)'}`,
                      background: isSelected ? 'var(--primary)' : 'none',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}>
                      {isSelected && <Check size={10} style={{ color: '#0c0d12', strokeWidth: 4 }} />}
                    </div>
                  </div>
                );
              })}
            </div>
            <button 
              type="button" 
              className="btn btn-primary"
              onClick={handleSaveCustomizer}
              disabled={selectedTabs.length < 1 || selectedTabs.length > 4}
              style={{ padding: '0.55rem', fontSize: '0.75rem', borderRadius: 'var(--radius-full)', fontWeight: 800, marginTop: '0.35rem' }}
            >
              Apply Pinned Tabs
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', marginTop: '0.1rem' }}>
            {pinnedTabs.map(tabId => {
              const tab = availableTabs.find(t => t.id === tabId);
              return tab ? (
                <span key={tabId} className="badge badge-ours" style={{ fontSize: '0.62rem', padding: '0.2rem 0.5rem', borderRadius: 'var(--radius-sm)', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                  📌 {tab.label}
                </span>
              ) : null;
            })}
          </div>
        )}
      </div>

      {/* Dynamic Grid Flow (All 10 Cards) */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        {!isRearranging && (
          <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Couples Features & Tools
          </span>
        )}
        
        <div className="more-grid" style={{ position: 'relative' }}>
          {tileOrder.map((tileId, index) => {
            const tile = tileDefinitions[tileId];
            if (!tile) return null;
            const Icon = tile.icon;
            
            const isDraggingThis = draggedIndex === index;
            
            return (
              <div 
                key={tileId} 
                data-index={index}
                className={`more-card ${isRearranging ? 'wiggle-effect rearrange-active' : ''} ${isDraggingThis ? 'rearrange-dragging' : ''}`}
                onPointerDown={(e) => handlePointerDown(e, index)}
                onPointerMove={(e) => handlePointerMove(e, index)}
                onPointerUp={handlePointerUp}
                onClick={isRearranging ? undefined : tile.onClick}
                style={{ 
                  gridColumn: tile.fullWidth ? 'span 2' : 'auto',
                  background: tile.bg || 'rgba(255, 255, 255, 0.015)',
                  touchAction: isRearranging ? 'none' : 'auto',
                  cursor: isRearranging ? (isDraggingThis ? 'grabbing' : 'grab') : 'pointer',
                  userSelect: 'none',
                  position: 'relative'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                    <Icon size={16} style={{ color: tile.color }} />
                    {isRearranging && (
                      <span style={{ color: 'var(--text-muted)', display: 'flex', alignItems: 'center' }}>
                        <GripVertical size={12} />
                      </span>
                    )}
                  </div>
                  <div style={{ display: 'flex', gap: '0.25rem', alignItems: 'center' }}>
                    {tile.badge}
                    {isPinned(tileId) && <span style={{ fontSize: '0.55rem', opacity: 0.6 }}>📌 Pinned</span>}
                  </div>
                </div>
                <span className="more-card-title" style={{ marginTop: '0.15rem' }}>
                  {tile.label}
                </span>
                <span className="more-card-desc">
                  {tile.desc}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

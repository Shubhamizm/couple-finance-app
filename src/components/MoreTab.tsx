import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { UI_TERMINOLOGY } from '../constants/appConfig';
import { 
  Settings, 
  LineChart, 
  RotateCcw, 
  Wallet, 
  FolderHeart, 
  Compass, 
  Info,
  HelpCircle,
  MoreVertical,
  Activity,
  PiggyBank,
  Share2,
  X,
  Tag,
  Users,
  User,
  GripVertical,
  LogOut,
  CreditCard
} from 'lucide-react';

interface MoreTabProps {
  pinnedTabs: string[];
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
  'accounts',
  'buckets',
  'timeline',
  'activityLog',
  'partnerLink',
  'incomes',
  'categories'
];

export const MoreTab: React.FC<MoreTabProps> = ({
  pinnedTabs,
  onNavigateSubScreen,
  onOpenSettings,
  onOpenReports,
  onOpenSubscriptions
}) => {
  const { 
    household, 
    partnerInvited, 
    session, 
    profile, 
    signOut, 
    currentUser, 
    setCurrentUser, 
    isLocalMode, 
    setIsLocalMode, 
    isDemoMode, 
    clearAllLocalData, 
    showConfirm
  } = useApp();
  const isSolo = profile?.status === 'solo';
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

  const handleResetOrder = async () => {
    const confirm = await showConfirm(
      'Reset Order',
      'Reset the More menu tiles to the default order?',
      'Reset',
      'Cancel'
    );
    if (confirm) {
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
      bg: 'linear-gradient(135deg, var(--bg-opacity-02) 0%, var(--bg-opacity-01) 100%)',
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
    accounts: {
      label: 'Payment Accounts',
      desc: 'Cards, checking accounts, and spending limits',
      icon: CreditCard,
      color: '#4f46e5',
      onClick: () => onNavigateSubScreen('accounts')
    },
    buckets: {
      label: UI_TERMINOLOGY.bucketPlural,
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
    activityLog: {
      label: 'Activity History',
      desc: 'Chronological feed of updates, edits, and deletions',
      icon: Activity,
      color: '#a855f7',
      onClick: () => onNavigateSubScreen('activityLog')
    },
    partnerLink: {
      label: 'Link Partner',
      desc: 'Generate invite code or sync timelines',
      icon: Share2,
      color: 'var(--primary)',
      badge: isLocalMode ? <span style={{ fontSize: '0.55rem', color: 'var(--text-muted)', fontWeight: 600 }}>🔒 Offline</span> : (partnerInvited ? <span style={{ fontSize: '0.55rem', color: 'var(--primary)', fontWeight: 600 }}>Linked</span> : undefined),
      onClick: () => onNavigateSubScreen('partnerLink')
    },
    incomes: {
      label: isSolo ? 'Profile & Income' : 'Partner Incomes',
      desc: isSolo ? 'Edit your name, income, and currency' : 'Profiles, incomes, and money sharing modes',
      icon: isSolo ? User : Users,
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

  const isPinned = (tabId: string) => pinnedTabs.includes(tabId);

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', paddingBottom: '2.5rem' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
        <div>
          <h2 style={{ fontSize: '1.25rem', fontFamily: 'var(--font-title)', fontWeight: 700 }}>More</h2>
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
                  border: 'var(--border-weight, 1px) solid var(--border-color)',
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
            <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--accent)' }}>Tile Rearranging Mode</span>
            <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>Drag and drop any card to reorder them in the menu.</span>
          </div>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setIsRearranging(false)}
            style={{ padding: '0.4rem 1.15rem', fontSize: '0.72rem', borderRadius: 'var(--radius-full)', fontWeight: 700 }}
          >
            Done
          </button>
        </div>
      )}

      {/* Profile Info & Log Out Card */}
      {!isRearranging && (
        <div 
          className="glass-panel animate-fade-in" 
          style={{ 
            background: 'var(--bg-opacity-02)', 
            border: 'var(--border-weight, 1px) solid var(--border-color)', 
            padding: '1rem', 
            display: 'flex', 
            flexDirection: isDemoMode ? 'column' : 'row', 
            justifyContent: 'space-between', 
            alignItems: isDemoMode ? 'stretch' : 'center',
            borderRadius: 'var(--radius-lg)',
            marginBottom: '0.75rem',
            gap: isDemoMode ? '0.75rem' : 'unset'
          }}
        >
          {isDemoMode ? (
            <div style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '0.75rem',
              width: '100%'
            }}>
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                width: '100%'
              }}>
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  <span style={{ 
                    fontSize: '0.62rem', 
                    fontWeight: 800, 
                    color: '#a855f7', 
                    textTransform: 'uppercase', 
                    letterSpacing: '0.06em' 
                  }}>
                    SIMULATE PARTNER VIEW
                  </span>
                  <span style={{ 
                    fontSize: '0.72rem', 
                    color: 'var(--text-muted)', 
                    marginTop: '0.15rem' 
                  }}>
                    Viewing as: <strong style={{ color: 'var(--text-primary)', fontWeight: 700 }}>{currentUser === 'A' ? (household.nameA || 'Partner A') : (household.nameB || 'Partner B')}</strong>
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setCurrentUser(currentUser === 'A' ? 'B' : 'A')}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    background: 'var(--bg-card)',
                    padding: '0.35rem 0.7rem',
                    borderRadius: 'var(--radius-full)',
                    cursor: 'pointer',
                    border: 'var(--border-weight, 1px) solid var(--border-color)',
                    color: 'var(--text-primary)',
                    fontSize: '0.68rem',
                    fontWeight: 700,
                    transition: 'all 0.15s ease'
                  }}
                >
                  <span style={{
                    width: '14px',
                    height: '14px',
                    borderRadius: '50%',
                    backgroundColor: '#10b981',
                    color: 'white',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '0.55rem',
                    fontWeight: 900
                  }}>
                    {currentUser === 'A' ? 'B' : 'A'}
                  </span>
                  <span>Switch User</span>
                </button>
              </div>

              {/* Divider line */}
              <div style={{ height: '1px', background: 'var(--border-color)', opacity: 0.4 }} />

              {/* Exit Demo button */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', width: '100%' }}>
                <button
                  type="button"
                  onClick={async () => {
                    const confirm = await showConfirm(
                      'Exit Demo',
                      'Exit demo mode and start using Honeyly fresh? This will clear all sample data.',
                      'Exit Demo',
                      'Cancel',
                      true
                    );
                    if (confirm) {
                      clearAllLocalData();
                      setIsLocalMode(false);
                    }
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.3rem',
                    background: 'rgba(239, 68, 68, 0.08)',
                    padding: '0.35rem 0.75rem',
                    borderRadius: 'var(--radius-full)',
                    cursor: 'pointer',
                    border: 'var(--border-weight, 1px) solid rgba(239, 68, 68, 0.2)',
                    transition: 'all 0.2s ease',
                    color: '#fca5a5',
                    fontSize: '0.68rem',
                    fontWeight: 700
                  }}
                >
                  <LogOut size={12} style={{ color: 'var(--coral)' }} />
                  <span>Exit Demo</span>
                </button>
              </div>
            </div>
          ) : (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0 }}>
                <div style={{
                  width: '42px',
                  height: '42px',
                  borderRadius: 'var(--radius-full)',
                  background: 'var(--primary-glow)',
                  border: '1.5px solid var(--primary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '1.3rem'
                }}>
                  {currentUser === 'A' ? '🍯' : '🐝'}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem', minWidth: 0 }}>
                  <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {isLocalMode ? 'Device-Only Offline Mode' : (profile?.display_name || (currentUser === 'A' ? household.nameA : household.nameB))}
                  </span>
                  <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {isLocalMode ? '🔒 Device-Only (100% Private)' : (session?.user?.email || 'Cloud Mode')}
                  </span>
                </div>
              </div>
              {isLocalMode ? (
                <button
                  type="button"
                  onClick={async () => {
                    const confirm = await showConfirm(
                      'Enable Cloud Sync',
                      'Would you like to switch to Cloud Sync Mode? This will allow you to pair with a partner and sync data.',
                      'Switch to Cloud',
                      'Cancel'
                    );
                    if (confirm) {
                      setIsLocalMode(false);
                    }
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    background: 'linear-gradient(135deg, rgba(212, 149, 39, 0.12) 0%, rgba(212, 149, 39, 0.06) 100%)',
                    padding: '0.4rem 0.8rem',
                    borderRadius: 'var(--radius-full)',
                    cursor: 'pointer',
                    border: 'var(--border-weight, 1px) solid var(--primary)',
                    transition: 'all 0.2s ease',
                    color: 'var(--text-primary)',
                    fontSize: '0.7rem',
                    fontWeight: 700
                  }}
                >
                  <Share2 size={13} style={{ color: 'var(--primary)' }} />
                  <span>Go Cloud</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={async () => {
                    const confirm = await showConfirm(
                      'Log Out',
                      'Are you sure you want to log out?',
                      'Log Out',
                      'Cancel',
                      true
                    );
                    if (confirm) {
                      signOut();
                    }
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    background: 'var(--bg-opacity-04)',
                    padding: '0.4rem 0.8rem',
                    borderRadius: 'var(--radius-full)',
                    cursor: 'pointer',
                    border: 'var(--border-weight, 1px) solid var(--border-color)',
                    transition: 'all 0.2s ease',
                    color: 'var(--text-primary)',
                    fontSize: '0.7rem',
                    fontWeight: 700
                  }}
                >
                  <LogOut size={13} style={{ color: 'var(--accent)' }} />
                  <span>Log Out</span>
                </button>
              )}
            </>
          )}
        </div>
      )}

      {/* Mode Guide Banner Modal */}
      {showModeGuide && (
        <div className="glass-panel animate-fade-in" style={{ background: 'var(--bg-card)', padding: '1rem', border: 'var(--border-weight, 1px) solid var(--accent)', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h4 style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--accent)', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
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



      {/* Dynamic Grid Flow (All 10 Cards) */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        {!isRearranging && (
          <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            {isSolo ? 'App Features & Tools' : 'Couples Features & Tools'}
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
                  background: tile.bg || 'var(--bg-opacity-02)',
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

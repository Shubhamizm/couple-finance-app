import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronLeft, ChevronRight, Search, X } from 'lucide-react';
import { CategoryIcon } from '../context/AppContext';
import { useSwipeToDismiss } from '../utils/useSwipeToDismiss';
import { IOS_HAPTIC_SWITCH_ID, isHapticEnabled, triggerNativeHaptic } from '../utils/nativeHaptics';

export interface FoldPickerItem {
  id: string;
  label: string;
  icon: string;
  subtitle?: string;
  rightTop?: string;
  rightBottom?: string;
  badge?: string;
  dotColor?: string;
  keywords?: string;
  parentId?: string;
}

export interface FoldPickerSheetProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  mode: 'grid' | 'list';
  items: FoldPickerItem[];
  selectedId: string;
  onSelect: (id: string) => void;
  searchPlaceholder?: string;
  allowClear?: boolean;
  clearLabel?: string;
  onClear?: () => void;
}

type FoldPickerSheetBodyProps = Omit<FoldPickerSheetProps, 'isOpen'>;

const FoldPickerSheetBody: React.FC<FoldPickerSheetBodyProps> = ({
  onClose,
  title,
  subtitle,
  mode,
  items,
  selectedId,
  onSelect,
  searchPlaceholder = 'Search...',
  allowClear = false,
  clearLabel = 'None',
  onClear,
}) => {
  const [query, setQuery] = useState('');
  const [activeParentId, setActiveParentId] = useState<string | null>(null);
  const { dragHandlers, dragStyle } = useSwipeToDismiss({ onClose });
  const normalized = query.trim().toLowerCase();
  const hapticsEnabled = isHapticEnabled();

  const hasHierarchy = items.some((item) => !!item.parentId);
  const itemById = new Map(items.map((item) => [item.id, item]));
  const childrenByParent = new Map<string, FoldPickerItem[]>();
  if (hasHierarchy) {
    for (const item of items) {
      if (!item.parentId) continue;
      const list = childrenByParent.get(item.parentId) || [];
      list.push(item);
      childrenByParent.set(item.parentId, list);
    }
    for (const [pId, list] of childrenByParent.entries()) {
      list.sort((a, b) => {
        const aOthers = a.label.trim().toLowerCase() === 'others';
        const bOthers = b.label.trim().toLowerCase() === 'others';
        if (aOthers && !bOthers) return 1;
        if (!aOthers && bOthers) return -1;
        return 0;
      });
      childrenByParent.set(pId, list);
    }
  }

  const selectedItem = selectedId ? itemById.get(selectedId) : undefined;
  const activeParentItem = activeParentId ? itemById.get(activeParentId) : undefined;

  const filtered = normalized
    ? items.filter((item) => {
        const parentLabel = item.parentId ? itemById.get(item.parentId)?.label || '' : '';
        const haystack = `${item.label} ${item.subtitle || ''} ${item.keywords || ''} ${parentLabel}`.toLowerCase();
        return haystack.includes(normalized);
      })
    : hasHierarchy
      ? activeParentId
        ? childrenByParent.get(activeParentId) || []
        : items.filter((item) => !item.parentId)
      : items;

  const handlePick = (id: string) => {
    onSelect(id);
    onClose();
  };

  const handleClear = () => {
    if (onClear) {
      onClear();
    } else {
      onSelect('');
    }
    onClose();
  };

  return (
    <>
      <div
        data-fold-picker="true"
        className="bottom-sheet-backdrop show"
        onClick={onClose}
        style={{ zIndex: 1200 }}
      />
      <div
        data-fold-picker="true"
        className="bottom-sheet-panel show"
        {...dragHandlers}
        style={{
          zIndex: 1201,
          maxHeight: '82vh',
          display: 'flex',
          flexDirection: 'column',
          padding: '0.6rem 1.1rem 1.25rem 1.1rem',
          ...dragStyle,
        }}
      >
        <div className="bottom-sheet-grab" style={{ marginBottom: '0.75rem' }} />

        {/* Signature Fold Circular [✕] Header */}
        <div className="fold-sheet-header" style={{ marginBottom: '0.75rem' }}>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close picker"
            className="fold-circle-close-btn"
          >
            <X size={16} />
          </button>
          <div className="fold-sheet-title-wrap">
            <h3 className="fold-sheet-title">{title}</h3>
            {subtitle && (
              <div className="fold-sheet-subtitle">{subtitle}</div>
            )}
          </div>
          <span style={{ width: '36px' }} />
        </div>

        {/* Search Input (Fold Figma #f0f1f5 8px + #788dba 2px focus ring) */}
        <div
          className="fold-search-box"
          style={{ marginBottom: '0.85rem' }}
        >
          <Search size={18} color="var(--text-muted)" style={{ flexShrink: 0 }} />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={searchPlaceholder}
            style={{
              flex: 1,
              border: 'none',
              background: 'transparent',
              outline: 'none',
              color: 'var(--text-primary)',
              fontSize: '0.92rem',
              fontWeight: 500,
              minWidth: 0,
            }}
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              style={{
                border: 'none',
                background: 'transparent',
                padding: '0.1rem',
                display: 'flex',
                alignItems: 'center',
                color: 'var(--text-muted)',
                cursor: 'pointer',
              }}
            >
              <X size={16} />
            </button>
          )}
        </div>

        {/* Body */}
        <div
          className="no-scrollbar"
          style={{
            overflowY: 'auto',
            flex: 1,
            paddingBottom: '0.25rem',
          }}
        >
          {allowClear && !normalized && (
            <label
              htmlFor={hapticsEnabled ? IOS_HAPTIC_SWITCH_ID : undefined}
              role="button"
              tabIndex={0}
              onClick={() => {
                triggerNativeHaptic('light', hapticsEnabled, { skipIosSwitch: true });
                handleClear();
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  triggerNativeHaptic('light', hapticsEnabled);
                  handleClear();
                }
              }}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '0.7rem 0.9rem',
                marginBottom: '0.65rem',
                borderRadius: '14px',
                background: !selectedId ? 'var(--accent-light)' : 'var(--bg-well)',
                border: !selectedId
                  ? '1.5px solid var(--accent)'
                  : '1px solid var(--border-color)',
                color: 'var(--text-primary)',
                fontSize: '0.82rem',
                fontWeight: 600,
                cursor: 'pointer',
                boxSizing: 'border-box',
                touchAction: 'manipulation',
                userSelect: 'none',
                WebkitUserSelect: 'none',
              }}
            >
              <span>{clearLabel}</span>
              {!selectedId && <Check size={15} color="var(--accent)" />}
            </label>
          )}

          {hasHierarchy && !normalized && activeParentItem && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.5rem',
                marginBottom: '0.65rem',
                padding: '0.45rem 0.65rem',
                borderRadius: '14px',
                background: 'var(--bg-well)',
                border: '1px solid var(--border-color)',
              }}
            >
              <button
                type="button"
                onClick={() => {
                  triggerNativeHaptic('light', hapticsEnabled);
                  setActiveParentId(null);
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.25rem',
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '999px',
                  padding: '0.28rem 0.62rem 0.28rem 0.42rem',
                  fontSize: '0.74rem',
                  fontWeight: 700,
                  color: 'var(--text-primary)',
                  cursor: 'pointer',
                }}
              >
                <ChevronLeft size={14} />
                <span>All</span>
              </button>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', minWidth: 0 }}>
                <CategoryIcon icon={activeParentItem.icon} size={15} color="var(--text-primary)" />
                <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {activeParentItem.label}
                </span>
              </div>
              <span style={{ width: '44px' }} />
            </div>
          )}

          {filtered.length === 0 ? (
            <div
              className="fold-inner-card"
              style={{
                padding: '1.75rem 1rem',
                textAlign: 'center',
                color: 'var(--text-muted)',
                fontSize: '0.82rem',
              }}
            >
              No matches for "{query}"
            </div>
          ) : mode === 'grid' ? (
            <div
              style={{
                padding: '0.1rem 0',
                display: 'grid',
                gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                gap: '0.5rem',
              }}
            >
              {filtered.map((item) => {
                const childCount = !normalized && !activeParentId ? (childrenByParent.get(item.id)?.length || 0) : 0;
                const isParentOfSelected = !normalized && !activeParentId && selectedItem?.parentId === item.id;
                const isSelected = item.id === selectedId || isParentOfSelected;
                const parentLabel = normalized && item.parentId ? itemById.get(item.parentId)?.label : undefined;
                return (
                  <label
                    key={item.id}
                    htmlFor={hapticsEnabled ? IOS_HAPTIC_SWITCH_ID : undefined}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      triggerNativeHaptic('selection', hapticsEnabled, { skipIosSwitch: true });
                      if (childCount > 0) {
                        setActiveParentId(item.id);
                      } else {
                        handlePick(item.id);
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        triggerNativeHaptic('selection', hapticsEnabled);
                        if (childCount > 0) {
                          setActiveParentId(item.id);
                        } else {
                          handlePick(item.id);
                        }
                      }
                    }}
                    className="fold-inner-card"
                    style={{
                      padding: '0.75rem 0.45rem',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.45rem',
                      cursor: 'pointer',
                      position: 'relative',
                      border: isSelected
                        ? '1.5px solid var(--accent)'
                        : '1px solid var(--border-color)',
                      background: isSelected ? 'var(--accent-light)' : 'var(--bg-card)',
                      transition: 'all 0.15s ease',
                      touchAction: 'manipulation',
                      userSelect: 'none',
                      WebkitUserSelect: 'none',
                    }}
                  >
                    {isSelected && (
                      <span
                        style={{
                          position: 'absolute',
                          top: '6px',
                          right: '6px',
                          width: '16px',
                          height: '16px',
                          borderRadius: '50%',
                          background: 'var(--accent)',
                          color: '#fff',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Check size={10} strokeWidth={3} />
                      </span>
                    )}
                    {!isSelected && childCount > 0 && (
                      <span
                        style={{
                          position: 'absolute',
                          top: '6px',
                          right: '6px',
                          color: 'var(--text-muted)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <ChevronRight size={12} />
                      </span>
                    )}
                    <div
                      className="fold-icon-squircle"
                      style={{
                        width: '42px',
                        height: '42px',
                      }}
                    >
                      <CategoryIcon icon={item.icon} size={19} color="var(--text-primary)" />
                    </div>
                    <span
                      style={{
                        fontSize: '0.73rem',
                        fontWeight: isSelected ? 700 : 600,
                        color: 'var(--text-primary)',
                        textAlign: 'center',
                        lineHeight: 1.2,
                        maxWidth: '100%',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                      }}
                    >
                      {item.label}
                    </span>
                    {(parentLabel || (isParentOfSelected && selectedItem)) && (
                      <span
                        style={{
                          fontSize: '0.62rem',
                          fontWeight: 600,
                          color: isParentOfSelected ? 'var(--accent)' : 'var(--text-muted)',
                          textAlign: 'center',
                          lineHeight: 1.1,
                          maxWidth: '100%',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                          marginTop: '-0.2rem',
                        }}
                      >
                        {isParentOfSelected && selectedItem ? selectedItem.label : `in ${parentLabel}`}
                      </span>
                    )}
                  </label>
                );
              })}
            </div>
          ) : (
            <div>
              <div className="fold-stack-list">
                {filtered.map((item) => {
                  const isSelected = item.id === selectedId;
                  return (
                    <label
                      key={item.id}
                      htmlFor={hapticsEnabled ? IOS_HAPTIC_SWITCH_ID : undefined}
                      role="button"
                      tabIndex={0}
                      className="fold-stack-item"
                      onClick={() => {
                        triggerNativeHaptic('selection', hapticsEnabled, { skipIosSwitch: true });
                        handlePick(item.id);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          triggerNativeHaptic('selection', hapticsEnabled);
                          handlePick(item.id);
                        }
                      }}
                      style={{
                        width: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.75rem',
                        padding: '0.72rem 0.9rem',
                        background: isSelected ? 'var(--accent-light)' : undefined,
                        borderColor: isSelected ? 'var(--accent)' : undefined,
                        cursor: 'pointer',
                        textAlign: 'left',
                        boxSizing: 'border-box',
                        touchAction: 'manipulation',
                        userSelect: 'none',
                        WebkitUserSelect: 'none',
                      }}
                    >
                      <div
                        className="fold-icon-squircle"
                        style={{
                          width: '40px',
                          height: '40px',
                          position: 'relative',
                        }}
                      >
                        <CategoryIcon icon={item.icon} size={18} color="var(--text-primary)" />
                        {item.dotColor && (
                          <span
                            style={{
                              position: 'absolute',
                              top: '-2px',
                              right: '-2px',
                              width: '8px',
                              height: '8px',
                              borderRadius: '50%',
                              background: item.dotColor,
                              border: '1.5px solid var(--bg-card)',
                            }}
                          />
                        )}
                      </div>

                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.4rem',
                            flexWrap: 'wrap',
                          }}
                        >
                          <span
                            style={{
                              fontSize: '0.86rem',
                              fontWeight: isSelected ? 700 : 600,
                              color: 'var(--text-primary)',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {item.label}
                          </span>
                          {item.badge && (
                            <span
                              style={{
                                fontSize: '0.64rem',
                                fontWeight: 700,
                                padding: '0.12rem 0.42rem',
                                borderRadius: '999px',
                                background: 'var(--bg-well)',
                                border: '1px solid var(--border-color)',
                                color: 'var(--accent)',
                              }}
                            >
                              {item.badge}
                            </span>
                          )}
                        </div>
                        {item.subtitle && (
                          <div
                            style={{
                              fontSize: '0.73rem',
                              color: 'var(--text-muted)',
                              marginTop: '0.12rem',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {item.subtitle}
                          </div>
                        )}
                      </div>

                      {(item.rightTop || item.rightBottom) && (
                        <div
                          style={{
                            textAlign: 'right',
                            flexShrink: 0,
                            fontVariantNumeric: 'tabular-nums',
                          }}
                        >
                          {item.rightTop && (
                            <div
                              style={{
                                fontSize: '0.82rem',
                                fontWeight: 700,
                                color: 'var(--text-primary)',
                              }}
                            >
                              {item.rightTop}
                            </div>
                          )}
                          {item.rightBottom && (
                            <div
                              style={{
                                fontSize: '0.69rem',
                                color: 'var(--text-muted)',
                                marginTop: '0.08rem',
                              }}
                            >
                              {item.rightBottom}
                            </div>
                          )}
                        </div>
                      )}

                      {isSelected && (
                        <Check
                          size={16}
                          color="var(--accent)"
                          strokeWidth={2.5}
                          style={{ flexShrink: 0 }}
                        />
                      )}
                    </label>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
};

export const FoldPickerSheet: React.FC<FoldPickerSheetProps> = ({ isOpen, ...props }) => {
  if (!isOpen) return null;
  const target =
    typeof document !== 'undefined'
      ? document.querySelector('.mobile-shell') || document.body
      : null;
  if (!target) return null;

  return createPortal(<FoldPickerSheetBody {...props} />, target);
};

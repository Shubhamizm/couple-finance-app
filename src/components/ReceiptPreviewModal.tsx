import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Download, ExternalLink, FileText, Loader2, RefreshCw, RotateCw, Trash2, X, ZoomIn, ZoomOut } from 'lucide-react';
import { isPdfReceipt, RECEIPT_ACCEPT } from '../utils/receiptHelpers';
import { triggerNativeHaptic, isHapticEnabled } from '../utils/nativeHaptics';

interface ReceiptPreviewModalProps {
  imageUrl: string | null;
  onClose: () => void;
  title?: string;
  onReplace?: (file: File) => void | Promise<void>;
  onRemove?: () => void | Promise<void>;
  isUpdating?: boolean;
}

export const ReceiptPreviewModal: React.FC<ReceiptPreviewModalProps> = ({
  imageUrl,
  onClose,
  title = 'Receipt Preview',
  onReplace,
  onRemove,
  isUpdating = false,
}) => {
  const [zoom, setZoom] = useState<number>(1);
  const [rotation, setRotation] = useState<number>(0);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isTouchActive, setIsTouchActive] = useState<boolean>(false);
  const [position, setPosition] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [dragStart, setDragStart] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null);

  const viewerRef = useRef<HTMLDivElement | null>(null);
  const zoomRef = useRef<number>(1);
  const positionRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const lastTapTimeRef = useRef<number>(0);
  const gestureRef = useRef<{
    mode: 'idle' | 'pan' | 'pinch';
    startDist: number;
    startZoom: number;
    startTouch: { x: number; y: number };
    startMidOffset: { x: number; y: number };
    startPos: { x: number; y: number };
    moved: boolean;
  }>({
    mode: 'idle',
    startDist: 0,
    startZoom: 1,
    startTouch: { x: 0, y: 0 },
    startMidOffset: { x: 0, y: 0 },
    startPos: { x: 0, y: 0 },
    moved: false,
  });

  zoomRef.current = zoom;
  positionRef.current = position;

  const isPdf = isPdfReceipt(imageUrl);

  // Convert data:application/pdf URIs to an object Blob URL so iOS/Safari preview & open work reliably
  useEffect(() => {
    if (!imageUrl || !isPdf || !imageUrl.startsWith('data:')) {
      setPdfBlobUrl(null);
      return;
    }

    let createdUrl: string | null = null;
    try {
      const commaIdx = imageUrl.indexOf(',');
      if (commaIdx !== -1) {
        const base64 = imageUrl.slice(commaIdx + 1);
        const binary = atob(base64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i += 1) {
          bytes[i] = binary.charCodeAt(i);
        }
        const blob = new Blob([bytes], { type: 'application/pdf' });
        createdUrl = URL.createObjectURL(blob);
        setPdfBlobUrl(createdUrl);
      }
    } catch {
      setPdfBlobUrl(null);
    }

    return () => {
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [imageUrl, isPdf]);

  // Reset image view properties when modal opens/changes attachment
  useEffect(() => {
    if (imageUrl) {
      setZoom(1);
      setRotation(0);
      setPosition({ x: 0, y: 0 });
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [imageUrl]);

  // Handle escape key to close
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  if (!imageUrl) return null;

  const resolvedUrl = pdfBlobUrl || imageUrl;
  const safeSlug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'download';
  const downloadFilename = isPdf ? `receipt-${safeSlug}.pdf` : `receipt-${safeSlug}`;

  const handleZoomIn = () => {
    triggerNativeHaptic('light', isHapticEnabled());
    setZoom(prev => Math.min(prev + 0.25, 4));
  };
  const handleZoomOut = () => {
    triggerNativeHaptic('light', isHapticEnabled());
    setZoom(prev => {
      const next = Math.max(prev - 0.25, 1);
      if (next === 1) setPosition({ x: 0, y: 0 });
      return next;
    });
  };
  const handleRotate = () => {
    triggerNativeHaptic('light', isHapticEnabled());
    setRotation(prev => (prev + 90) % 360);
  };
  const handleReset = () => {
    triggerNativeHaptic('light', isHapticEnabled());
    setZoom(1);
    setRotation(0);
    setPosition({ x: 0, y: 0 });
  };

  const getTouchCenterOffset = (t1: React.Touch, t2: React.Touch) => {
    const rect = viewerRef.current?.getBoundingClientRect();
    const cx = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
    const cy = rect ? rect.top + rect.height / 2 : window.innerHeight / 2;
    return {
      x: (t1.clientX + t2.clientX) / 2 - cx,
      y: (t1.clientY + t2.clientY) / 2 - cy,
    };
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (isPdf) return;
    setIsTouchActive(true);
    if (e.touches.length >= 2) {
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      gestureRef.current = {
        mode: 'pinch',
        startDist: Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY) || 1,
        startZoom: zoomRef.current,
        startTouch: { x: 0, y: 0 },
        startMidOffset: getTouchCenterOffset(t1, t2),
        startPos: positionRef.current,
        moved: true,
      };
    } else if (e.touches.length === 1) {
      const t = e.touches[0];
      gestureRef.current = {
        mode: 'pan',
        startDist: 0,
        startZoom: zoomRef.current,
        startTouch: { x: t.clientX, y: t.clientY },
        startMidOffset: { x: 0, y: 0 },
        startPos: positionRef.current,
        moved: false,
      };
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (isPdf) return;
    if (e.touches.length >= 2) {
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY) || 1;
      if (gestureRef.current.mode !== 'pinch') {
        gestureRef.current = {
          mode: 'pinch',
          startDist: dist,
          startZoom: zoomRef.current,
          startTouch: { x: 0, y: 0 },
          startMidOffset: getTouchCenterOffset(t1, t2),
          startPos: positionRef.current,
          moved: true,
        };
        return;
      }
      const rawScale = (dist / gestureRef.current.startDist) * gestureRef.current.startZoom;
      const nextZoom = Math.min(Math.max(rawScale, 0.75), 4);
      const ratio = nextZoom / gestureRef.current.startZoom;
      const curMid = getTouchCenterOffset(t1, t2);
      const nextX = curMid.x - (gestureRef.current.startMidOffset.x - gestureRef.current.startPos.x) * ratio;
      const nextY = curMid.y - (gestureRef.current.startMidOffset.y - gestureRef.current.startPos.y) * ratio;
      setZoom(nextZoom);
      setPosition({ x: nextX, y: nextY });
    } else if (e.touches.length === 1 && gestureRef.current.mode === 'pan') {
      const t = e.touches[0];
      const dx = t.clientX - gestureRef.current.startTouch.x;
      const dy = t.clientY - gestureRef.current.startTouch.y;
      if (Math.abs(dx) > 6 || Math.abs(dy) > 6) {
        gestureRef.current.moved = true;
      }
      if (zoomRef.current > 1) {
        setPosition({
          x: gestureRef.current.startPos.x + dx,
          y: gestureRef.current.startPos.y + dy,
        });
      }
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (isPdf) return;
    if (e.touches.length === 1) {
      // Transition cleanly from 2-finger pinch back to 1-finger pan
      const t = e.touches[0];
      gestureRef.current = {
        mode: 'pan',
        startDist: 0,
        startZoom: zoomRef.current,
        startTouch: { x: t.clientX, y: t.clientY },
        startMidOffset: { x: 0, y: 0 },
        startPos: positionRef.current,
        moved: true,
      };
      return;
    }

    setIsTouchActive(false);

    // Double-tap to toggle 1x <-> 2x zoom when no drag occurred
    if (e.touches.length === 0 && !gestureRef.current.moved && gestureRef.current.mode === 'pan') {
      const now = Date.now();
      if (now - lastTapTimeRef.current < 280) {
        lastTapTimeRef.current = 0;
        triggerNativeHaptic('light', isHapticEnabled());
        if (zoomRef.current > 1.05) {
          setZoom(1);
          setPosition({ x: 0, y: 0 });
        } else {
          const rect = viewerRef.current?.getBoundingClientRect();
          const cx = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
          const cy = rect ? rect.top + rect.height / 2 : window.innerHeight / 2;
          const tap = e.changedTouches[0];
          const nextZoom = 2;
          setZoom(nextZoom);
          setPosition({
            x: (cx - tap.clientX) * 0.65,
            y: (cy - tap.clientY) * 0.65,
          });
        }
        gestureRef.current.mode = 'idle';
        return;
      }
      lastTapTimeRef.current = now;
    }

    // Snap back cleanly if pinched smaller than 1x
    if (zoomRef.current < 1) {
      setZoom(1);
      setPosition({ x: 0, y: 0 });
    }
    gestureRef.current.mode = 'idle';
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (isPdf || zoom <= 1) return; // Only allow panning when zoomed in on images
    e.preventDefault();
    setIsDragging(true);
    setDragStart({ x: e.clientX - position.x, y: e.clientY - position.y });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    setPosition({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y
    });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const modalContent = (
    <div 
      className="date-picker-overlay show" 
      style={{ 
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 2000, 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'center', 
        padding: '16px',
        opacity: 1,
        pointerEvents: 'auto'
      }} 
      onClick={onClose}
    >
      <div 
        className="fold-inner-card" 
        style={{ 
          width: '100%', 
          maxWidth: '640px', 
          maxHeight: '90vh', 
          borderRadius: '22px',
          display: 'flex', 
          flexDirection: 'column', 
          padding: 0, 
          overflow: 'hidden',
          boxShadow: 'var(--shadow-lg)',
          animation: 'slideUp 0.28s cubic-bezier(0.16, 1, 0.3, 1)'
        }} 
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div 
          style={{ 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'space-between', 
            gap: '0.75rem',
            padding: '0.9rem 1.1rem', 
            borderBottom: '1px solid var(--fold-divider)',
            background: 'var(--bg-card)'
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
            <h3 style={{ margin: 0, fontFamily: 'var(--font-title)', fontSize: '1.02rem', fontWeight: 700, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {title}
            </h3>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontFamily: 'var(--font-sans)', fontWeight: 500 }}>
              {isPdf ? 'PDF Receipt' : 'Receipt Attachment'}
            </span>
          </div>
          <button 
            type="button"
            onClick={onClose}
            className="fold-circle-close-btn"
            aria-label="Close receipt preview"
            title="Close"
          >
            <X size={16} />
          </button>
        </div>

        {/* Viewer Body */}
        <div 
          ref={viewerRef}
          style={{ 
            flex: 1, 
            backgroundColor: isPdf ? '#f8fafc' : '#111', 
            position: 'relative', 
            overflow: 'hidden', 
            minHeight: '350px',
            maxHeight: '60vh',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            touchAction: isPdf ? 'auto' : 'none',
            cursor: !isPdf && zoom > 1 ? (isDragging ? 'grabbing' : 'grab') : 'default'
          }}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onTouchCancel={handleTouchEnd}
        >
          {isPdf ? (
            <iframe
              src={resolvedUrl}
              title={title}
              style={{
                width: '100%',
                height: '100%',
                minHeight: '350px',
                border: 'none',
                background: '#f8fafc',
              }}
            />
          ) : (
            <img 
              src={resolvedUrl} 
              alt="Receipt Preview" 
              style={{
                maxWidth: '100%',
                maxHeight: '100%',
                objectFit: 'contain',
                userSelect: 'none',
                transform: `translate(${position.x}px, ${position.y}px) scale(${zoom}) rotate(${rotation}deg)`,
                transition: isDragging || isTouchActive ? 'none' : 'transform 0.2s ease',
                boxShadow: '0 4px 20px rgba(0, 0, 0, 0.5)'
              }}
              draggable={false}
            />
          )}

          {isUpdating && (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                background: 'rgba(15, 23, 42, 0.45)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.5rem',
                color: '#fff',
                fontSize: '0.84rem',
                fontWeight: 600,
              }}
            >
              <Loader2 size={16} className="animate-spin" />
              <span>Updating receipt...</span>
            </div>
          )}
          
          {/* Zoom Level Indicator (images only) */}
          {!isPdf && zoom !== 1 && (
            <div 
              style={{ 
                position: 'absolute', 
                bottom: '16px', 
                left: '16px', 
                backgroundColor: 'rgba(0,0,0,0.7)', 
                color: '#fff', 
                padding: '4px 8px', 
                borderRadius: '4px',
                fontSize: '0.75rem',
                fontFamily: 'var(--font-mono)'
              }}
            >
              {Math.round(zoom * 100)}%
            </div>
          )}
        </div>

        {/* Controls Bar */}
        <div 
          style={{ 
            padding: '0.8rem 1.1rem', 
            borderTop: '1px solid var(--fold-divider)',
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.55rem',
            background: 'var(--bg-card)'
          }}
        >
          {/* Left controls: Image zoom/rotate OR PDF external open */}
          <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
            {isPdf ? (
              <>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.3rem',
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    color: 'var(--text-secondary)',
                    padding: '0.35rem 0.55rem',
                    background: 'var(--bg-well)',
                    borderRadius: '9999px',
                  }}
                >
                  <FileText size={13} />
                  <span>PDF</span>
                </span>
                <a
                  href={resolvedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="fold-pill-slate"
                  style={{ padding: '0.42rem 0.78rem', fontSize: '0.75rem', textDecoration: 'none' }}
                >
                  <ExternalLink size={13} />
                  <span>Open</span>
                </a>
              </>
            ) : (
              <>
                <button 
                  type="button"
                  onClick={handleZoomOut}
                  className="fold-pill-slate"
                  style={{ padding: '0.42rem 0.65rem', fontSize: '0.76rem' }}
                  aria-label="Zoom out"
                  title="Zoom Out"
                >
                  <ZoomOut size={15} />
                </button>
                <button 
                  type="button"
                  onClick={handleZoomIn}
                  className="fold-pill-slate"
                  style={{ padding: '0.42rem 0.65rem', fontSize: '0.76rem' }}
                  aria-label="Zoom in"
                  title="Zoom In"
                >
                  <ZoomIn size={15} />
                </button>
                <button 
                  type="button"
                  onClick={handleRotate}
                  className="fold-pill-slate"
                  style={{ padding: '0.42rem 0.65rem', fontSize: '0.76rem' }}
                  aria-label="Rotate 90 degrees"
                  title="Rotate 90°"
                >
                  <RotateCw size={15} />
                </button>
                {(zoom !== 1 || rotation !== 0) && (
                  <button 
                    type="button"
                    onClick={handleReset}
                    className="fold-pill-slate"
                    style={{ padding: '0.42rem 0.72rem', fontSize: '0.74rem' }}
                    title="Reset View"
                  >
                    Reset
                  </button>
                )}
              </>
            )}
          </div>

          {/* Right action buttons: Replace, Remove, Download, Close */}
          <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center', flexWrap: 'wrap' }}>
            {onReplace && (
              <label
                className="fold-pill-slate"
                style={{
                  padding: '0.45rem 0.78rem',
                  fontSize: '0.75rem',
                  cursor: isUpdating ? 'not-allowed' : 'pointer',
                  opacity: isUpdating ? 0.55 : 1,
                }}
              >
                <RefreshCw size={13} />
                <span>Replace</span>
                <input
                  type="file"
                  accept={RECEIPT_ACCEPT}
                  disabled={isUpdating}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (file) {
                      void onReplace(file);
                    }
                  }}
                  style={{ display: 'none' }}
                />
              </label>
            )}
            {onRemove && (
              <button
                type="button"
                disabled={isUpdating}
                onClick={() => {
                  triggerNativeHaptic('medium', isHapticEnabled());
                  void onRemove();
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.32rem',
                  padding: '0.45rem 0.78rem',
                  borderRadius: '9999px',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  fontFamily: 'var(--font-sans)',
                  background: 'var(--semantic-negative-bg)',
                  border: '1px solid var(--semantic-negative-border)',
                  color: 'var(--semantic-negative)',
                  cursor: isUpdating ? 'not-allowed' : 'pointer',
                  opacity: isUpdating ? 0.55 : 1,
                }}
              >
                <Trash2 size={13} />
                <span>Remove</span>
              </button>
            )}
            <a 
              href={resolvedUrl} 
              download={downloadFilename}
              target="_blank" 
              rel="noreferrer"
              className="fold-pill-navy"
              style={{ 
                padding: '0.45rem 0.85rem', 
                fontSize: '0.75rem', 
                textDecoration: 'none',
              }}
            >
              <Download size={14} />
              <span>Download</span>
            </a>
            <button 
              type="button"
              onClick={() => {
                triggerNativeHaptic('light', isHapticEnabled());
                onClose();
              }}
              className="fold-pill-slate"
              style={{ padding: '0.45rem 0.82rem', fontSize: '0.75rem' }}
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
};

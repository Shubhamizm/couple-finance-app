import React, { useState, useEffect } from 'react';
import { Download, RotateCw, X, ZoomIn, ZoomOut } from 'lucide-react';

interface ReceiptPreviewModalProps {
  imageUrl: string | null;
  onClose: () => void;
  title?: string;
}

export const ReceiptPreviewModal: React.FC<ReceiptPreviewModalProps> = ({
  imageUrl,
  onClose,
  title = 'Receipt Preview'
}) => {
  const [zoom, setZoom] = useState<number>(1);
  const [rotation, setRotation] = useState<number>(0);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [position, setPosition] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [dragStart, setDragStart] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  // Reset image view properties when modal opens/changes image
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

  const handleZoomIn = () => setZoom(prev => Math.min(prev + 0.25, 3));
  const handleZoomOut = () => setZoom(prev => Math.max(prev - 0.25, 0.5));
  const handleRotate = () => setRotation(prev => (prev + 90) % 360);
  const handleReset = () => {
    setZoom(1);
    setRotation(0);
    setPosition({ x: 0, y: 0 });
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (zoom <= 1) return; // Only allow panning when zoomed in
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

  return (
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
              Receipt Attachment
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

        {/* Image Container */}
        <div 
          style={{ 
            flex: 1, 
            backgroundColor: '#111', 
            position: 'relative', 
            overflow: 'hidden', 
            minHeight: '350px',
            maxHeight: '60vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: zoom > 1 ? (isDragging ? 'grabbing' : 'grab') : 'default'
          }}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
        >
          <img 
            src={imageUrl} 
            alt="Receipt Preview" 
            style={{
              maxWidth: '100%',
              maxHeight: '100%',
              objectFit: 'contain',
              userSelect: 'none',
              transform: `translate(${position.x}px, ${position.y}px) scale(${zoom}) rotate(${rotation}deg)`,
              transition: isDragging ? 'none' : 'transform 0.2s ease',
              boxShadow: '0 4px 20px rgba(0, 0, 0, 0.5)'
            }}
            draggable={false}
          />
          
          {/* Zoom Level Indicator */}
          {zoom !== 1 && (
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
            gap: '0.65rem',
            background: 'var(--bg-card)'
          }}
        >
          {/* Zoom & Rotation controls */}
          <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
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
          </div>

          {/* Action buttons */}
          <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center' }}>
            <a 
              href={imageUrl} 
              download={`receipt-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'download'}`}
              target="_blank" 
              rel="noreferrer"
              className="fold-pill-navy"
              style={{ 
                padding: '0.45rem 0.9rem', 
                fontSize: '0.76rem', 
                textDecoration: 'none',
              }}
            >
              <Download size={14} />
              <span>Download</span>
            </a>
            <button 
              type="button"
              onClick={onClose}
              className="fold-pill-slate"
              style={{ padding: '0.45rem 0.9rem', fontSize: '0.76rem' }}
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

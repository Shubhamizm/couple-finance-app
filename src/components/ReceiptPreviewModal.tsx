import React, { useState, useEffect } from 'react';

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
        className="date-picker-modal glass-panel" 
        style={{ 
          width: '100%', 
          maxWidth: '680px', 
          maxHeight: '90vh', 
          display: 'flex', 
          flexDirection: 'column', 
          padding: 0, 
          overflow: 'hidden',
          animation: 'slideUp 0.3s ease'
        }} 
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div 
          style={{ 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'space-between', 
            padding: '16px 20px', 
            borderBottom: '1px solid var(--border-color)',
            background: 'rgba(255, 255, 255, 0.02)'
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <h3 style={{ margin: 0, fontFamily: 'var(--font-title)', fontSize: '1.1rem', fontWeight: 600, color: 'var(--text-primary)' }}>
              {title}
            </h3>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontFamily: 'var(--font-sans)' }}>
              Receipt Attachment
            </span>
          </div>
          <button 
            onClick={onClose}
            className="icon-btn-pill"
            style={{ 
              border: 'none', 
              cursor: 'pointer', 
              width: '32px', 
              height: '32px', 
              display: 'flex', 
              alignItems: 'center', 
              justifyContent: 'center',
              borderRadius: '50%'
            }}
            title="Close"
          >
            ✕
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
            padding: '12px 20px', 
            borderTop: '1px solid var(--border-color)',
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px',
            background: 'var(--bg-card)'
          }}
        >
          {/* Zoom & Rotation controls */}
          <div style={{ display: 'flex', gap: '8px' }}>
            <button 
              onClick={handleZoomOut}
              className="icon-btn-pill"
              style={{ padding: '6px 10px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '4px' }}
              title="Zoom Out"
            >
              <span>➖</span>
            </button>
            <button 
              onClick={handleZoomIn}
              className="icon-btn-pill"
              style={{ padding: '6px 10px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '4px' }}
              title="Zoom In"
            >
              <span>➕</span>
            </button>
            <button 
              onClick={handleRotate}
              className="icon-btn-pill"
              style={{ padding: '6px 10px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '4px' }}
              title="Rotate 90°"
            >
              <span>🔄</span>
            </button>
            {(zoom !== 1 || rotation !== 0) && (
              <button 
                onClick={handleReset}
                className="icon-btn-pill"
                style={{ padding: '6px 10px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '4px' }}
                title="Reset View"
              >
                <span>Reset</span>
              </button>
            )}
          </div>

          {/* Action buttons */}
          <div style={{ display: 'flex', gap: '8px' }}>
            <a 
              href={imageUrl} 
              download={`receipt-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'download'}`}
              target="_blank" 
              rel="noreferrer"
              className="btn btn-primary"
              style={{ 
                padding: '6px 14px', 
                fontSize: '0.78rem', 
                textDecoration: 'none',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              <span>📥</span> Download
            </a>
            <button 
              onClick={onClose}
              className="btn"
              style={{ padding: '6px 14px', fontSize: '0.78rem' }}
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

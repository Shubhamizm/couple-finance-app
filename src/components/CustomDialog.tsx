import React, { useEffect, useRef } from 'react';
import { useApp } from '../context/AppContext';
import { HelpCircle, AlertCircle, Info, AlertTriangle, CheckCircle2 } from 'lucide-react';

export const CustomDialog: React.FC = () => {
  const { modalConfig, resolveModal } = useApp();
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (modalConfig.isOpen) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else {
      if (dialog.open) {
        dialog.close();
      }
    }
  }, [modalConfig.isOpen]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleCancel = (e: Event) => {
      e.preventDefault();
      resolveModal(false);
    };

    dialog.addEventListener('cancel', handleCancel);
    return () => {
      dialog.removeEventListener('cancel', handleCancel);
    };
  }, [modalConfig, resolveModal]);

  if (!modalConfig.isOpen || !modalConfig.options) return null;

  const { type, title, message, confirmText, cancelText, isDangerous } = modalConfig.options;

  const handleBackdropClick = (e: React.MouseEvent<HTMLDialogElement>) => {
    if (e.target !== dialogRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const isInside = (
      rect.top <= e.clientY &&
      e.clientY <= rect.top + rect.height &&
      rect.left <= e.clientX &&
      e.clientX <= rect.left + rect.width
    );
    if (!isInside) {
      if (type === 'confirm') {
        resolveModal(false);
      } else {
        resolveModal(undefined);
      }
    }
  };

  const getIcon = () => {
    const iconSize = 26;
    if (isDangerous) {
      return <AlertTriangle size={iconSize} style={{ color: 'var(--semantic-negative, #b91c1c)' }} />;
    }
    if (type === 'confirm') {
      return <HelpCircle size={iconSize} style={{ color: 'var(--accent)' }} />;
    }
    if (message.toLowerCase().includes('success') || message.includes('💖') || message.includes('🎉')) {
      return <CheckCircle2 size={iconSize} style={{ color: 'var(--semantic-positive)' }} />;
    }
    if (message.toLowerCase().includes('warning') || message.toLowerCase().includes('error')) {
      return <AlertCircle size={iconSize} style={{ color: 'var(--semantic-negative)' }} />;
    }
    return <Info size={iconSize} style={{ color: 'var(--primary)' }} />;
  };

  return (
    <>
      <style>{`
        dialog.premium-dialog {
          background: var(--bg-sheet);
          border: var(--border-weight, 1.5px) solid var(--border-color);
          border-radius: var(--radius-lg);
          padding: 1.5rem;
          max-width: 380px;
          width: calc(100% - 2.5rem);
          box-shadow: var(--shadow-lg);
          margin: auto;
          color: var(--text-primary);
          outline: none;
          box-sizing: border-box;
        }
        dialog.premium-dialog::backdrop {
          background: rgba(12, 13, 18, 0.6);
          backdrop-filter: blur(8px);
          -webkit-backdrop-filter: blur(8px);
        }
        .light-mode dialog.premium-dialog::backdrop {
          background: rgba(42, 37, 32, 0.35);
        }
        @keyframes dialogReveal {
          from {
            opacity: 0;
            transform: scale(0.96) translateY(8px);
          }
          to {
            opacity: 1;
            transform: scale(1) translateY(0);
          }
        }
        dialog.premium-dialog[open] {
          animation: dialogReveal 0.22s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
        }
      `}</style>
      
      <dialog
        ref={dialogRef}
        onClick={handleBackdropClick}
        className="premium-dialog"
        style={{ padding: '1.5rem 1.6rem' }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', textAlign: 'center', alignItems: 'center' }}>
          
          {/* Header Icon */}
          <div style={{
            width: '52px',
            height: '52px',
            borderRadius: '50%',
            background: isDangerous ? 'var(--semantic-negative-bg, rgba(185, 28, 28, 0.08))' : 'var(--bg-opacity-05)',
            border: `1.5px solid ${isDangerous ? 'var(--semantic-negative-border, rgba(185, 28, 28, 0.2))' : 'var(--border-color)'}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: '0.2rem'
          }}>
            {getIcon()}
          </div>

          {/* Title & Message */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', width: '100%' }}>
            <h3 style={{
              margin: 0,
              fontSize: '1.15rem',
              fontWeight: 700,
              fontFamily: 'var(--font-title)',
              color: isDangerous ? 'var(--semantic-negative)' : 'var(--text-primary)'
            }}>
              {title || (type === 'confirm' ? 'Confirmation' : 'Alert')}
            </h3>
            <p style={{
              margin: 0,
              fontSize: '0.86rem',
              lineHeight: 1.45,
              color: 'var(--text-secondary)',
              fontFamily: 'var(--font-sans)',
              whiteSpace: 'pre-line'
            }}>
              {message}
            </p>
          </div>

          {/* Action Buttons */}
          <div style={{
            display: 'flex',
            gap: '0.65rem',
            width: '100%',
            marginTop: '0.6rem',
            justifyContent: 'center'
          }}>
            {type === 'confirm' && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => resolveModal(false)}
                style={{
                  flex: 1,
                  padding: '0.6rem',
                  fontSize: '0.78rem',
                  borderRadius: 'var(--radius-md)',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.04em',
                  cursor: 'pointer'
                }}
              >
                {cancelText || 'Cancel'}
              </button>
            )}
            <button
              type="button"
              className={isDangerous ? "btn btn-danger" : "btn btn-primary"}
              onClick={() => resolveModal(type === 'confirm' ? true : undefined)}
              style={{
                flex: 1,
                padding: '0.6rem',
                fontSize: '0.78rem',
                borderRadius: 'var(--radius-md)',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.04em',
                cursor: 'pointer',
                ...(isDangerous ? {} : {
                  background: 'var(--accent)',
                  border: 'none',
                  color: '#ffffff'
                })
              }}
            >
              {confirmText || 'OK'}
            </button>
          </div>
          
        </div>
      </dialog>
    </>
  );
};

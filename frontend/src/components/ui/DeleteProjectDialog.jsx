import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Loader2, Trash2, X } from 'lucide-react';

/**
 * Viewport-centered permanent deletion confirmation modal.
 * - Rendered via React Portal directly into `document.body` so ancestor
 *   transforms/animations (e.g. `.page-enter`) never trap `position: fixed`.
 * - Locks background page scrolling while open and restores it on close.
 * - Supports Escape, backdrop click, accessible dialog semantics, and double-submit guard.
 * - Requires typing the exact project name to confirm permanent deletion.
 */
export default function DeleteProjectDialog({
  open,
  projectName,
  isBackendProject = false,
  deleting = false,
  error = '',
  onConfirm,
  onCancel,
}) {
  const [confirmText, setConfirmText] = useState('');
  const inputRef = useRef(null);
  const submittingRef = useRef(false);

  // Reset confirmation input when modal closes
  useEffect(() => {
    if (!open) {
      setConfirmText('');
      submittingRef.current = false;
    }
  }, [open]);

  // Reset local double-submit lock when parent finishes deletion attempt
  useEffect(() => {
    if (!deleting) submittingRef.current = false;
  }, [deleting]);

  // Lock background scrolling while open and restore on close/unmount
  useEffect(() => {
    if (!open || typeof document === 'undefined') return undefined;
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
    };
  }, [open]);

  // Focus input on open and close on Escape
  useEffect(() => {
    if (!open) return undefined;
    const focusTimer = setTimeout(() => {
      inputRef.current?.focus();
    }, 10);

    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !deleting && !submittingRef.current) {
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, deleting, onCancel]);

  if (!open || typeof document === 'undefined') return null;

  const trimmedName = String(projectName || '').trim();
  const matches = trimmedName.length > 0 && confirmText.trim() === trimmedName;

  const handleConfirmClick = () => {
    if (!matches || deleting || submittingRef.current) return;
    submittingRef.current = true;
    onConfirm();
  };

  const modal = (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-project-dialog-title"
      aria-describedby="delete-project-dialog-desc"
      onClick={() => {
        if (!deleting && !submittingRef.current) onCancel();
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9990,
        display: 'grid',
        placeItems: 'center',
        padding: 'clamp(16px, 3vw, 24px)',
        background: 'rgba(9, 13, 24, 0.8)',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
        overflowY: 'auto',
        boxSizing: 'border-box',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 'min(480px, 100%)',
          maxHeight: 'min(90vh, 640px)',
          overflowY: 'auto',
          background: '#141C2E',
          color: '#F8FAFC',
          border: '1px solid rgba(239, 68, 68, 0.4)',
          borderRadius: '12px',
          padding: 'clamp(20px, 4vw, 26px)',
          boxShadow: '0 24px 72px rgba(0, 0, 0, 0.78), 0 0 0 1px rgba(139, 92, 246, 0.14)',
          boxSizing: 'border-box',
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span
              style={{
                width: 40,
                height: 40,
                borderRadius: 10,
                background: 'rgba(239, 68, 68, 0.14)',
                border: '1px solid rgba(239, 68, 68, 0.38)',
                color: '#ef4444',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <AlertTriangle size={20} />
            </span>
            <div>
              <h3
                id="delete-project-dialog-title"
                style={{ fontSize: 18, fontWeight: 700, color: '#F8FAFC', lineHeight: 1.25 }}
              >
                Delete Project?
              </h3>
              <p
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: 10,
                  letterSpacing: '0.12em',
                  color: '#ef4444',
                  marginTop: 2,
                }}
              >
                PERMANENT ACTION
              </p>
            </div>
          </div>

          <button
            type="button"
            className="btn-icon"
            onClick={onCancel}
            disabled={deleting}
            aria-label="Close delete confirmation dialog"
          >
            <X size={16} />
          </button>
        </div>

        {/* Project Name & Warning */}
        <div
          style={{
            marginTop: 16,
            padding: '10px 12px',
            borderRadius: 8,
            background: '#090D18',
            border: '1px solid rgba(139, 92, 246, 0.3)',
            fontSize: 14,
            fontWeight: 600,
            color: '#22D3EE',
            wordBreak: 'break-word',
          }}
        >
          {projectName}
        </div>

        <p
          id="delete-project-dialog-desc"
          style={{
            marginTop: 14,
            fontSize: 13.5,
            color: '#CBD5E1',
            lineHeight: 1.6,
          }}
        >
          This action will permanently delete this project and its associated project data
          {isBackendProject ? ' from the database' : ' from this session'}. This action cannot be undone.
        </p>

        {/* Explicit Confirmation Input */}
        <div className="field" style={{ marginTop: 16 }}>
          <label className="field-label" htmlFor="confirm-delete-project-input" style={{ color: '#A8B3C7' }}>
            <span>
              Type <strong style={{ color: '#F8FAFC' }}>{projectName}</strong> to confirm
            </span>
          </label>
          <input
            ref={inputRef}
            id="confirm-delete-project-input"
            type="text"
            className="input"
            style={{
              background: '#090D18',
              color: '#F8FAFC',
              borderColor: matches ? '#ef4444' : 'rgba(148, 163, 184, 0.25)',
            }}
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && matches && !deleting) {
                e.preventDefault();
                handleConfirmClick();
              }
            }}
            placeholder={projectName}
            disabled={deleting}
            autoComplete="off"
          />
        </div>

        {/* Backend Error Banner */}
        {error && (
          <div
            role="alert"
            style={{
              marginTop: 14,
              padding: '10px 12px',
              borderRadius: 8,
              border: '1px solid rgba(239, 68, 68, 0.45)',
              background: 'rgba(239, 68, 68, 0.14)',
              color: '#FCA5A5',
              fontSize: 12.5,
              lineHeight: 1.5,
            }}
          >
            {error}
          </div>
        )}

        {/* Actions */}
        <div
          style={{
            marginTop: 22,
            display: 'flex',
            justifyContent: 'flex-end',
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onCancel}
            disabled={deleting}
            style={{
              background: 'transparent',
              borderColor: 'rgba(148, 163, 184, 0.3)',
              color: '#F8FAFC',
            }}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirmClick}
            disabled={!matches || deleting}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              padding: '9px 16px',
              borderRadius: 6,
              border: '1px solid #ef4444',
              background: !matches || deleting ? 'rgba(239, 68, 68, 0.35)' : '#ef4444',
              color: '#FFFFFF',
              fontSize: 12.5,
              fontWeight: 700,
              cursor: !matches || deleting ? 'not-allowed' : 'pointer',
              opacity: !matches ? 0.65 : 1,
            }}
          >
            {deleting ? <Loader2 size={14} className="is-spinning" /> : <Trash2 size={14} />}
            {deleting ? 'Deleting…' : 'Permanently Delete'}
          </button>
        </div>
      </div>
    </div>
  );

  return createPortal(modal, document.body);
}

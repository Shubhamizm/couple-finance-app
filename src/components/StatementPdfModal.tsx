import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import * as pdfjsLib from 'pdfjs-dist';
import { Lock, Loader2, Share2, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Account, CardStatement } from '../types';
import { triggerNativeHaptic, isHapticEnabled } from '../utils/nativeHaptics';
import { useSwipeToDismiss } from '../utils/useSwipeToDismiss';
import { parseStatementWithRegex } from '../../supabase/functions/_shared/statementParser';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

interface StatementPdfModalProps {
  statement: CardStatement | null;
  account: Account | null;
  onClose: () => void;
}

export const StatementPdfModal: React.FC<StatementPdfModalProps> = ({
  statement,
  account,
  onClose,
}) => {
  const { getStatementPdfBytes, editAccount, updateCardStatementDetails } = useApp();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsPassword, setNeedsPassword] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [savePassword, setSavePassword] = useState(true);
  const [pageCount, setPageCount] = useState(0);
  const [zoom, setZoom] = useState(1);
  const zoomRef = useRef(1);
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartZoomRef = useRef(1);
  const pinchOriginRef = useRef<{ midX: number; midY: number; originX: number; originY: number } | null>(null);
  const liveZoomRef = useRef(1);
  const lastTapRef = useRef(0);
  const scrollViewportRef = useRef<HTMLDivElement | null>(null);
  const canvasContainerRef = useRef<HTMLDivElement | null>(null);
  const pdfBytesRef = useRef<ArrayBuffer | null>(null);
  const objectUrlsRef = useRef<string[]>([]);
  const observerRef = useRef<IntersectionObserver | null>(null);
  const renderTokenRef = useRef(0);
  const rerenderVisibleAtZoomRef = useRef<((z: number) => void) | null>(null);
  const scrollZoomTimerRef = useRef<number | null>(null);
  const hapticsEnabled = isHapticEnabled();
  const sheetSwipe = useSwipeToDismiss({
    isOpen: Boolean(statement && account),
    onClose,
  });

  const cleanupRenderedPages = () => {
    renderTokenRef.current += 1;
    rerenderVisibleAtZoomRef.current = null;
    if (scrollZoomTimerRef.current !== null) {
      window.clearTimeout(scrollZoomTimerRef.current);
      scrollZoomTimerRef.current = null;
    }
    if (observerRef.current) {
      observerRef.current.disconnect();
      observerRef.current = null;
    }
    for (const u of objectUrlsRef.current) {
      URL.revokeObjectURL(u);
    }
    objectUrlsRef.current = [];
  };

  const applyZoomToCanvases = (nextZoom: number) => {
    const clamped = nextZoom <= 1.03 ? 1 : Math.min(3.5, Math.max(1, nextZoom));
    zoomRef.current = clamped;
    liveZoomRef.current = clamped;
    const container = canvasContainerRef.current;
    if (!container) return;
    container.style.transform = '';
    container.style.transformOrigin = '';
    const pages = container.querySelectorAll<HTMLElement>('img, canvas');
    pages.forEach((el) => {
      const baseW = Number(el.dataset.baseW || 0);
      const baseH = Number(el.dataset.baseH || 0);
      if (baseW > 0 && baseH > 0) {
        el.style.width = `${Math.floor(baseW * clamped)}px`;
        el.style.height = `${Math.floor(baseH * clamped)}px`;
      }
    });
    if (clamped === 1 && scrollViewportRef.current) {
      scrollViewportRef.current.scrollLeft = 0;
    } else if (clamped > 1.25) {
      rerenderVisibleAtZoomRef.current?.(clamped);
    }
  };

  const renderPdfWithPassword = async (bytes: ArrayBuffer, password?: string) => {
    setLoading(true);
    setError(null);
    setNeedsPassword(false);

    try {
      const loadingTask = pdfjsLib.getDocument({
        data: bytes.slice(0),
        password: password || undefined,
      });
      const pdf = await loadingTask.promise;
      setPageCount(pdf.numPages);

      // Backfill missing due date, total/min due, and credit limit from the decrypted PDF
      if (statement && account) {
        (async () => {
          try {
            const pagesToScan = Math.min(pdf.numPages, 3);
            const parts: string[] = [];
            for (let i = 1; i <= pagesToScan; i++) {
              const p = await pdf.getPage(i);
              const tc = await p.getTextContent();
              parts.push(
                (tc.items || [])
                  .map((item: any) => (typeof item?.str === 'string' ? item.str : ''))
                  .filter(Boolean)
                  .join(' ')
              );
            }
            const parsed = parseStatementWithRegex(
              '',
              `${account.name} statement`,
              parts.join('\n'),
              `${statement.statementMonth}-15`
            );
            const stmtPatch: Record<string, any> = {};
            if (parsed) {
              if (!statement.dueDate && parsed.dueDate) stmtPatch.dueDate = parsed.dueDate;
              if ((statement.totalDue <= 0 || (statement.totalDue < 10 && parsed.totalDue >= 10)) && parsed.totalDue > 0) {
                stmtPatch.totalDue = parsed.totalDue;
                stmtPatch.status = 'unpaid';
              }
              if ((statement.minDue <= 0 || (statement.minDue < 10 && parsed.minDue >= 10)) && parsed.minDue > 0) {
                stmtPatch.minDue = parsed.minDue;
              }
              if ((!statement.rewardsCredited || statement.rewardsCredited <= 0) && parsed.rewardsCredited && parsed.rewardsCredited > 0) {
                stmtPatch.rewardsCredited = parsed.rewardsCredited;
                if (parsed.rewardsUnit) stmtPatch.rewardsUnit = parsed.rewardsUnit;
              }
              if (Object.keys(stmtPatch).length > 0) {
                await updateCardStatementDetails(statement.id, stmtPatch);
              }
              if (parsed.creditLimit && parsed.creditLimit > 0 && account.limit !== parsed.creditLimit) {
                editAccount(account.id, { limit: parsed.creditLimit });
              }
            }
          } catch {
            // Non-blocking enrichment
          }
        })();
      }

      const container = canvasContainerRef.current;
      const viewportEl = scrollViewportRef.current;
      if (!container) return;
      cleanupRenderedPages();
      const myToken = renderTokenRef.current;
      container.innerHTML = '';
      if (viewportEl) viewportEl.scrollTop = 0;

      const containerWidth = Math.max(280, viewportEl?.clientWidth || container.clientWidth || 360);
      const outputScale = Math.max(window.devicePixelRatio || 1, 3);
      const page1 = await pdf.getPage(1);
      const p1Unscaled = page1.getViewport({ scale: 1 });
      const defaultBaseW = Math.floor(containerWidth);
      const defaultBaseH = Math.floor((p1Unscaled.height / p1Unscaled.width) * containerWidth);

      const scratchCanvas = document.createElement('canvas');
      const scratchCtx = scratchCanvas.getContext('2d');
      let renderChain = Promise.resolve();

      const enqueuePageRender = (pageNum: number, imgEl: HTMLImageElement, targetOutputScale = outputScale) => {
        const alreadyScale = Number(imgEl.dataset.renderedScale || 0);
        const queuedScale = Number(imgEl.dataset.queuedScale || 0);
        if (alreadyScale >= targetOutputScale || queuedScale >= targetOutputScale) return;
        imgEl.dataset.queuedScale = String(targetOutputScale);

        renderChain = renderChain.then(async () => {
          if (renderTokenRef.current !== myToken || !scratchCtx) return;
          try {
            const page = pageNum === 1 ? page1 : await pdf.getPage(pageNum);
            const unscaled = page.getViewport({ scale: 1 });
            const baseScale = containerWidth / unscaled.width;
            // Cap canvas dimensions at 4096px for iOS WebKit safety
            const maxScaleByW = 4096 / (unscaled.width * baseScale);
            const maxScaleByH = 4096 / (unscaled.height * baseScale);
            const safeOutputScale = Math.min(targetOutputScale, maxScaleByW, maxScaleByH);
            const vp = page.getViewport({ scale: baseScale * safeOutputScale });

            const baseW = Math.floor(containerWidth);
            const baseH = Math.floor((unscaled.height / unscaled.width) * containerWidth);
            imgEl.dataset.baseW = String(baseW);
            imgEl.dataset.baseH = String(baseH);
            const currentZoom = zoomRef.current;
            imgEl.style.width = `${Math.floor(baseW * currentZoom)}px`;
            imgEl.style.height = `${Math.floor(baseH * currentZoom)}px`;

            scratchCanvas.width = Math.floor(vp.width);
            scratchCanvas.height = Math.floor(vp.height);
            await page.render({ canvasContext: scratchCtx, viewport: vp, canvas: scratchCanvas }).promise;
            if (renderTokenRef.current !== myToken) return;

            const blob = await new Promise<Blob | null>((resolve) =>
              scratchCanvas.toBlob((b) => resolve(b), 'image/png')
            );
            if (!blob || renderTokenRef.current !== myToken) return;
            const url = URL.createObjectURL(blob);
            objectUrlsRef.current.push(url);
            imgEl.src = url;
            imgEl.dataset.renderedScale = String(targetOutputScale);
          } catch {
            // Skip failed page render without blocking remaining pages
          }
        });
      };

      rerenderVisibleAtZoomRef.current = (z: number) => {
        if (renderTokenRef.current !== myToken || !viewportEl) return;
        const desiredScale = Math.min(7.5, Math.max(outputScale, Math.ceil(outputScale * z)));
        const vpRect = viewportEl.getBoundingClientRect();
        imgEls.forEach((imgEl, idx) => {
          const r = imgEl.getBoundingClientRect();
          if (r.bottom >= vpRect.top - 250 && r.top <= vpRect.bottom + 250) {
            enqueuePageRender(idx + 1, imgEl, desiredScale);
          }
        });
      };

      const imgEls: HTMLImageElement[] = [];
      for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
        const img = document.createElement('img');
        img.alt = `Page ${pageNum}`;
        img.dataset.pageNum = String(pageNum);
        img.dataset.baseW = String(defaultBaseW);
        img.dataset.baseH = String(defaultBaseH);
        img.style.width = `${defaultBaseW}px`;
        img.style.height = `${defaultBaseH}px`;
        img.style.background = '#ffffff';
        img.style.display = 'block';
        img.style.marginBottom = '0.4rem';
        container.appendChild(img);
        imgEls.push(img);
      }

      // Render first 2 pages immediately for instant open
      for (let i = 0; i < Math.min(2, imgEls.length); i++) {
        enqueuePageRender(i + 1, imgEls[i]);
      }

      if (typeof IntersectionObserver !== 'undefined') {
        const obs = new IntersectionObserver(
          (entries) => {
            for (const entry of entries) {
              if (entry.isIntersecting) {
                const targetImg = entry.target as HTMLImageElement;
                const pNum = Number(targetImg.dataset.pageNum || 0);
                if (pNum > 0) {
                  enqueuePageRender(pNum, targetImg);
                  obs.unobserve(targetImg);
                }
              }
            }
          },
          {
            root: viewportEl || null,
            rootMargin: '700px 0px',
          }
        );
        observerRef.current = obs;
        imgEls.forEach((el) => obs.observe(el));
      } else {
        imgEls.forEach((el, idx) => enqueuePageRender(idx + 1, el));
      }
    } catch (err: any) {
      if (err?.name === 'PasswordException') {
        setNeedsPassword(true);
        if (password) {
          setError('Incorrect statement password. Please re-enter.');
        }
      } else {
        setError(err?.message || 'Unable to render statement PDF.');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!statement?.pdfPath || !account) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    setNeedsPassword(false);
    setPasswordInput('');
    setPageCount(0);
    setZoom(1);
    zoomRef.current = 1;

    (async () => {
      const bytes = await getStatementPdfBytes(statement.pdfPath!);
      if (cancelled) return;
      if (!bytes) {
        setLoading(false);
        setError('Could not download statement PDF.');
        return;
      }
      pdfBytesRef.current = bytes;
      await renderPdfWithPassword(bytes, account.statementPdfPassword);
    })();

    return () => {
      cancelled = true;
      cleanupRenderedPages();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statement?.id]);

  if (!statement || !account) return null;

  const target =
    typeof document !== 'undefined'
      ? document.querySelector('.mobile-shell') || document.body
      : null;
  if (!target) return null;

  const handleUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordInput.trim() || !pdfBytesRef.current) return;
    const pwd = passwordInput.trim();
    if (savePassword) {
      editAccount(account.id, { statementPdfPassword: pwd });
    }
    await renderPdfWithPassword(pdfBytesRef.current, pwd);
  };

  const handleShareOrDownload = async () => {
    if (!pdfBytesRef.current || !statement || !account) return;
    triggerNativeHaptic('light', hapticsEnabled);
    const safeName = account.name.replace(/[^a-z0-9]+/gi, '_').replace(/^_+|_+$/g, '');
    const filename = `${safeName || 'Statement'}_${statement.statementMonth}.pdf`;
    const blob = new Blob([pdfBytesRef.current], { type: 'application/pdf' });
    const file = new File([blob], filename, { type: 'application/pdf' });

    if (typeof navigator !== 'undefined' && navigator.share && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({
          title: `${account.name} Statement (${statement.statementMonth})`,
          files: [file],
        });
        return;
      } catch (err: any) {
        if (err?.name === 'AbortError') return;
      }
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  return createPortal(
    <>
      <div
        className="bottom-sheet-backdrop show"
        onClick={onClose}
        onTouchStart={(e) => e.stopPropagation()}
        onTouchMove={(e) => e.stopPropagation()}
        onTouchEnd={(e) => e.stopPropagation()}
        style={{ zIndex: 130 }}
      />
      <div
        className="bottom-sheet-panel show pdf-viewer-sheet"
        onClick={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
        onTouchMove={(e) => e.stopPropagation()}
        onTouchEnd={(e) => e.stopPropagation()}
        onTouchCancel={(e) => e.stopPropagation()}
        style={{
          zIndex: 131,
          height: '90dvh',
          maxHeight: '90dvh',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.55rem',
          ...sheetSwipe.dragStyle,
        }}
      >
        <div {...sheetSwipe.dragHandlers} style={{ touchAction: 'none', flexShrink: 0 }}>
          <div className="bottom-sheet-grab" />

          <div className="fold-sheet-header" style={{ padding: '0 1rem' }}>
            <button
              type="button"
              onClick={() => {
                triggerNativeHaptic('light', hapticsEnabled);
                onClose();
              }}
              className="fold-circle-close-btn"
              aria-label="Close statement viewer"
            >
              <X size={16} />
            </button>
            <div className="fold-sheet-title-wrap">
              <h3 className="fold-sheet-title">{account.name} Statement</h3>
              <p className="fold-sheet-subtitle" style={{ margin: 0 }}>
                {statement.statementMonth}
                {pageCount > 0 ? ` · ${pageCount} ${pageCount === 1 ? 'page' : 'pages'}` : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={handleShareOrDownload}
              disabled={!pdfBytesRef.current || loading}
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '9999px',
                background: 'var(--bg-well)',
                border: '1px solid var(--border-color)',
                color: 'var(--text-primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                opacity: !pdfBytesRef.current || loading ? 0.45 : 1,
                flexShrink: 0,
              }}
              aria-label="Share or download statement PDF"
            >
              <Share2 size={15} />
            </button>
          </div>
        </div>

        {loading && (
          <div style={{ padding: '2.5rem 1rem', textAlign: 'center', color: 'var(--text-muted)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.6rem' }}>
            <Loader2 size={22} className="animate-spin" />
            <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>Unlocking &amp; rendering PDF…</span>
          </div>
        )}

        {needsPassword && (
          <form onSubmit={handleUnlockSubmit} className="fold-inner-card" style={{ margin: '0 1rem', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Lock size={16} color="var(--accent)" />
              <span style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                Enter Bank PDF Password
              </span>
            </div>
            <p style={{ margin: 0, fontSize: '0.76rem', color: 'var(--text-muted)', lineHeight: 1.4 }}>
              Bank statements are password-protected (usually 4 letters of your name + DOB). Save it once to auto-open future statements.
            </p>
            <input
              type="password"
              value={passwordInput}
              onChange={(e) => setPasswordInput(e.target.value)}
              placeholder="e.g. SHUB1508"
              autoFocus
              style={{
                padding: '0.7rem 0.85rem',
                borderRadius: '12px',
                border: '1px solid var(--border-color)',
                background: 'var(--bg-well)',
                color: 'var(--text-primary)',
                fontSize: '0.9rem',
                outline: 'none',
              }}
            />
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.76rem', color: 'var(--text-secondary)', cursor: 'pointer' }}>
              <input type="checkbox" checked={savePassword} onChange={(e) => setSavePassword(e.target.checked)} />
              <span>Remember password for {account.name}</span>
            </label>
            {error && <div style={{ fontSize: '0.76rem', color: 'var(--semantic-negative)', fontWeight: 600 }}>{error}</div>}
            <button type="submit" className="fold-pill-navy" style={{ width: '100%', justifyContent: 'center', padding: '0.72rem' }}>
              Unlock Statement
            </button>
          </form>
        )}

        {!needsPassword && error && (
          <div className="fold-inner-card" style={{ margin: '0 1rem', padding: '1rem', textAlign: 'center', color: 'var(--semantic-negative)', fontSize: '0.82rem' }}>
            {error}
          </div>
        )}

        <div
          ref={scrollViewportRef}
          className="no-scrollbar"
          onScroll={() => {
            if (zoomRef.current <= 1.25 || !rerenderVisibleAtZoomRef.current) return;
            if (scrollZoomTimerRef.current !== null) {
              window.clearTimeout(scrollZoomTimerRef.current);
            }
            scrollZoomTimerRef.current = window.setTimeout(() => {
              if (zoomRef.current > 1.25) {
                rerenderVisibleAtZoomRef.current?.(zoomRef.current);
              }
            }, 140);
          }}
          onTouchStart={(e) => {
            if (e.touches.length === 2) {
              const dx = e.touches[0].clientX - e.touches[1].clientX;
              const dy = e.touches[0].clientY - e.touches[1].clientY;
              pinchStartDistRef.current = Math.hypot(dx, dy);
              pinchStartZoomRef.current = zoomRef.current;
              liveZoomRef.current = zoomRef.current;
              const vp = scrollViewportRef.current;
              if (vp) {
                const rect = vp.getBoundingClientRect();
                const midX = (e.touches[0].clientX + e.touches[1].clientX) / 2 - rect.left;
                const midY = (e.touches[0].clientY + e.touches[1].clientY) / 2 - rect.top;
                pinchOriginRef.current = {
                  midX,
                  midY,
                  originX: vp.scrollLeft + midX,
                  originY: vp.scrollTop + midY,
                };
                vp.style.overflow = 'hidden';
              }
            } else if (e.touches.length === 1) {
              const now = Date.now();
              if (now - lastTapRef.current < 280) {
                const targetZoom = zoomRef.current > 1.2 ? 1 : 2;
                applyZoomToCanvases(targetZoom);
                setZoom(targetZoom);
                lastTapRef.current = 0;
              } else {
                lastTapRef.current = now;
              }
            }
          }}
          onTouchMove={(e) => {
            if (e.touches.length === 2 && pinchStartDistRef.current) {
              e.preventDefault();
              const dx = e.touches[0].clientX - e.touches[1].clientX;
              const dy = e.touches[0].clientY - e.touches[1].clientY;
              const dist = Math.hypot(dx, dy);
              const nextZoom = Math.min(3.5, Math.max(1, pinchStartZoomRef.current * (dist / pinchStartDistRef.current)));
              liveZoomRef.current = nextZoom;
              if (canvasContainerRef.current) {
                const ratio = nextZoom / zoomRef.current;
                const orig = pinchOriginRef.current;
                canvasContainerRef.current.style.transformOrigin = orig
                  ? `${orig.originX}px ${orig.originY}px`
                  : '50% 50%';
                canvasContainerRef.current.style.transform = `scale(${ratio})`;
              }
            }
          }}
          onTouchEnd={(e) => {
            if (pinchStartDistRef.current !== null && e.touches.length < 2) {
              const prevZoom = zoomRef.current;
              const orig = pinchOriginRef.current;
              pinchStartDistRef.current = null;
              pinchOriginRef.current = null;
              if (scrollViewportRef.current) {
                scrollViewportRef.current.style.overflow = 'auto';
              }
              applyZoomToCanvases(liveZoomRef.current);
              const newZoom = zoomRef.current;
              if (orig && scrollViewportRef.current && newZoom > 1) {
                const ratio = newZoom / prevZoom;
                scrollViewportRef.current.scrollLeft = Math.max(0, orig.originX * ratio - orig.midX);
                scrollViewportRef.current.scrollTop = Math.max(0, orig.originY * ratio - orig.midY);
              }
              setZoom(Number(newZoom.toFixed(2)));
            }
          }}
          onTouchCancel={() => {
            if (pinchStartDistRef.current !== null) {
              pinchStartDistRef.current = null;
              pinchOriginRef.current = null;
              if (scrollViewportRef.current) {
                scrollViewportRef.current.style.overflow = 'auto';
              }
              applyZoomToCanvases(liveZoomRef.current);
              setZoom(Number(zoomRef.current.toFixed(2)));
            }
          }}
          style={{
            overflowY: 'auto',
            overflowX: zoom > 1.03 ? 'auto' : 'hidden',
            WebkitOverflowScrolling: 'touch',
            touchAction: zoom > 1.03 ? 'pan-x pan-y' : 'pan-y',
            flex: 1,
            minHeight: 0,
            display: needsPassword ? 'none' : 'block',
          }}
        >
          <div ref={canvasContainerRef} />
        </div>
      </div>
    </>,
    target
  );
};

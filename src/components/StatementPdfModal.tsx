import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import * as pdfjsLib from 'pdfjs-dist';
import { Lock, Loader2, Share2, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Account, CardStatement } from '../types';
import { triggerNativeHaptic, isHapticEnabled } from '../utils/nativeHaptics';
import { useSwipeToDismiss } from '../utils/useSwipeToDismiss';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

interface StatementPdfModalProps {
  statement: CardStatement | null;
  account: Account | null;
  onClose: () => void;
}

const MONTHS: Record<string, string> = {
  jan: '01', january: '01',
  feb: '02', february: '02',
  mar: '03', march: '03',
  apr: '04', april: '04',
  may: '05',
  jun: '06', june: '06',
  jul: '07', july: '07',
  aug: '08', august: '08',
  sep: '09', sept: '09', september: '09',
  oct: '10', october: '10',
  nov: '11', november: '11',
  dec: '12', december: '12',
};

function parseStatementDateToken(raw: string): string | undefined {
  const s = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const dmy = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
  if (dmy) {
    const year = dmy[3].length === 2 ? `20${dmy[3]}` : dmy[3];
    return `${year}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  }
  const dMonY = s.match(/^(\d{1,2})\s+([A-Za-z]{3,9}),?\s+(\d{2,4})$/);
  if (dMonY) {
    const mon = MONTHS[dMonY[2].toLowerCase()];
    if (mon) {
      const year = dMonY[3].length === 2 ? `20${dMonY[3]}` : dMonY[3];
      return `${year}-${mon}-${dMonY[1].padStart(2, '0')}`;
    }
  }
  const monDY = s.match(/^([A-Za-z]{3,9})\s+(\d{1,2}),?\s+(\d{4})$/);
  if (monDY) {
    const mon = MONTHS[monDY[1].toLowerCase()];
    if (mon) return `${monDY[3]}-${mon}-${monDY[2].padStart(2, '0')}`;
  }
  return undefined;
}

function extractPdfSummary(text: string): {
  dueDate?: string;
  totalDue?: number;
  minDue?: number;
  creditLimit?: number;
  rewardsCredited?: number;
  rewardsUnit?: string;
} {
  const pickAmount = (labels: string[]): number | undefined => {
    for (const label of labels) {
      const re = new RegExp(`(?:${label})[^\\d\\n]{0,35}(?:INR|Rs\\.?|₹)?\\s*([0-9,]+(?:\\.\\d{1,2})?)`, 'i');
      const m = text.match(re);
      if (m?.[1]) {
        const val = parseFloat(m[1].replace(/,/g, ''));
        if (Number.isFinite(val) && val >= 0) return val;
      }
    }
    return undefined;
  };
  const pickDate = (labels: string[]): string | undefined => {
    for (const label of labels) {
      const re = new RegExp(
        `(?:${label})[^\\dA-Za-z\\n]{0,25}(\\d{1,2}[/-]\\d{1,2}[/-]\\d{2,4}|\\d{1,2}\\s+[A-Za-z]{3,9},?\\s+\\d{2,4}|[A-Za-z]{3,9}\\s+\\d{1,2},?\\s+\\d{4}|\\d{4}-\\d{2}-\\d{2})`,
        'i'
      );
      const m = text.match(re);
      if (m?.[1]) {
        const iso = parseStatementDateToken(m[1]);
        if (iso) return iso;
      }
    }
    return undefined;
  };

  const cashbackCredited = pickAmount([
    'cashback\\s+credit(?:ed)?',
    'total\\s+cashback(?:\\s+earned)?',
    'cashback\\s+earned',
    'cashback\\s+for\\s+this\\s+statement',
  ]);
  const pointsEarned =
    cashbackCredited && cashbackCredited > 0
      ? undefined
      : pickAmount([
          'neucoins\\s+earned',
          'cashpoints\\s+earned',
          'reward\\s+points\\s+earned',
          'points\\s+earned(?:\\s+in\\s+this\\s+statement)?',
          'opening\\s+balance\\s+[0-9,]+\\s+earned',
        ]);
  const rewardsCredited = cashbackCredited && cashbackCredited > 0 ? cashbackCredited : pointsEarned;
  const rewardsUnit =
    cashbackCredited && cashbackCredited > 0
      ? 'Cashback'
      : pointsEarned && pointsEarned > 0
        ? /\bneucoin/i.test(text)
          ? 'NeuCoins'
          : /\bcashpoint/i.test(text)
            ? 'CashPoints'
            : 'Points'
        : undefined;

  return {
    dueDate: pickDate(['payment due date', 'due date', 'due by', 'pay by']),
    totalDue: pickAmount(['total amount due', 'total payment due', 'total due', 'amount payable']),
    minDue: pickAmount(['minimum amount due', 'minimum payment due', 'min\\.? amount due', 'min\\.? due']),
    creditLimit: pickAmount(['total credit limit', 'credit limit', 'card limit', 'sanctioned limit']),
    rewardsCredited,
    rewardsUnit,
  };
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
  const hapticsEnabled = isHapticEnabled();
  const sheetSwipe = useSwipeToDismiss({
    isOpen: Boolean(statement && account),
    onClose,
  });

  const cleanupRenderedPages = () => {
    renderTokenRef.current += 1;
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
            const parsed = extractPdfSummary(parts.join('\n'));
            const stmtPatch: Record<string, any> = {};
            if (!statement.dueDate && parsed.dueDate) stmtPatch.dueDate = parsed.dueDate;
            if (statement.totalDue <= 0 && parsed.totalDue && parsed.totalDue > 0) {
              stmtPatch.totalDue = parsed.totalDue;
              stmtPatch.status = 'unpaid';
            }
            if (statement.minDue <= 0 && parsed.minDue && parsed.minDue > 0) {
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
      const renderedPages = new Set<number>();
      let renderChain = Promise.resolve();

      const enqueuePageRender = (pageNum: number, imgEl: HTMLImageElement) => {
        if (renderedPages.has(pageNum)) return;
        renderedPages.add(pageNum);
        renderChain = renderChain.then(async () => {
          if (renderTokenRef.current !== myToken || !scratchCtx) return;
          try {
            const page = pageNum === 1 ? page1 : await pdf.getPage(pageNum);
            const unscaled = page.getViewport({ scale: 1 });
            const scale = containerWidth / unscaled.width;
            const vp = page.getViewport({ scale: scale * outputScale });
            const baseW = Math.floor(containerWidth);
            const baseH = Math.floor(vp.height / outputScale);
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
          } catch {
            // Skip failed page render without blocking remaining pages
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

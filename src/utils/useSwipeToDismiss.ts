import { useRef, useState, type CSSProperties, type TouchEvent } from 'react';
import { triggerNativeHaptic } from './nativeHaptics';

interface UseSwipeToDismissOptions {
  isOpen?: boolean;
  onClose: () => void;
  threshold?: number;
}

/**
 * Provides smooth iOS-style drag-down-to-dismiss gestures for `.bottom-sheet-panel` sheets.
 * Respects inner scroll containers: only starts dragging when the touched scroll container is at `scrollTop === 0`.
 */
export const useSwipeToDismiss = ({
  isOpen = true,
  onClose,
  threshold = 85,
}: UseSwipeToDismissOptions) => {
  const [dragY, setDragY] = useState(0);
  const startYRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);
  const canDragRef = useRef(false);
  const isDraggingRef = useRef(false);

  const isTargetScrollAtTop = (target: EventTarget | null, container: HTMLElement): boolean => {
    let el = target as HTMLElement | null;
    while (el && el !== container) {
      const style = window.getComputedStyle(el);
      const isScrollableY =
        (style.overflowY === 'auto' || style.overflowY === 'scroll') &&
        el.scrollHeight > el.clientHeight;
      if (isScrollableY && el.scrollTop > 2) {
        return false;
      }
      el = el.parentElement;
    }
    return container.scrollTop <= 2;
  };

  const onTouchStart = (e: TouchEvent<HTMLElement>) => {
    if (e.touches.length !== 1) return;
    const container = e.currentTarget;
    if (!isTargetScrollAtTop(e.target, container)) {
      canDragRef.current = false;
      return;
    }
    canDragRef.current = true;
    isDraggingRef.current = false;
    startYRef.current = e.touches[0].clientY;
    startTimeRef.current = Date.now();
  };

  const onTouchMove = (e: TouchEvent<HTMLElement>) => {
    if (!canDragRef.current || startYRef.current === null || e.touches.length !== 1) return;
    const dy = e.touches[0].clientY - startYRef.current;

    if (!isDraggingRef.current) {
      // Wait for small intentional downward pull before locking drag
      if (dy > 8 && isTargetScrollAtTop(e.target, e.currentTarget)) {
        isDraggingRef.current = true;
      } else if (dy < -6) {
        // User is scrolling up into content; cancel swipe-down tracking for this gesture
        canDragRef.current = false;
        return;
      }
    }

    if (isDraggingRef.current) {
      setDragY(Math.max(0, dy));
    }
  };

  const finishGesture = (clientY?: number) => {
    if (isDraggingRef.current && startYRef.current !== null) {
      const dy = clientY !== undefined ? Math.max(0, clientY - startYRef.current) : dragY;
      const elapsed = Math.max(1, Date.now() - startTimeRef.current);
      const velocity = dy / elapsed;

      if (dy >= threshold || (dy >= 34 && velocity >= 0.45)) {
        const hapticsEnabled = localStorage.getItem('us_finance_haptic_feedback') !== 'false';
        triggerNativeHaptic('light', hapticsEnabled);
        setDragY(0);
        startYRef.current = null;
        canDragRef.current = false;
        isDraggingRef.current = false;
        onClose();
        return;
      }
    }

    setDragY(0);
    startYRef.current = null;
    canDragRef.current = false;
    isDraggingRef.current = false;
  };

  const onTouchEnd = (e: TouchEvent<HTMLElement>) => {
    finishGesture(e.changedTouches[0]?.clientY);
  };

  const onTouchCancel = () => {
    finishGesture();
  };

  const effectiveDragY = isOpen ? dragY : 0;
  const dragStyle: CSSProperties =
    effectiveDragY > 0
      ? {
          transform: `translateY(${effectiveDragY}px)`,
          transition: 'none',
        }
      : {};

  return {
    dragHandlers: {
      onTouchStart,
      onTouchMove,
      onTouchEnd,
      onTouchCancel,
    },
    dragStyle,
  };
};

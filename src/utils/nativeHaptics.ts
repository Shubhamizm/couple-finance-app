import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';

export type HapticType = 'light' | 'medium' | 'heavy' | 'selection' | 'success' | 'warning' | 'error';

export interface HapticOptions {
  /** Set true when triggered from a continuous scroll listener so iOS Safari doesn't lose scroll momentum on synthetic label clicks. */
  fromScroll?: boolean;
  /** Set true when the tapped element itself is already a native `<input type="checkbox" switch>` (avoids double-firing). */
  skipIosSwitch?: boolean;
}

export const IOS_HAPTIC_SWITCH_ID = 'ios-haptic-switch';
const IOS_HAPTIC_LABEL_ID = 'ios-haptic-label';

export const isHapticEnabled = (): boolean =>
  typeof localStorage === 'undefined' || localStorage.getItem('us_finance_haptic_feedback') !== 'false';

let sharedAudioCtx: AudioContext | null = null;
let unlockListenersAttached = false;
let selectionGeneratorPrepared = false;

export const prepareHapticSelection = async (enabled: boolean = true) => {
  if (!enabled || !Capacitor.isNativePlatform()) return;
  try {
    await Haptics.selectionStart();
    selectionGeneratorPrepared = true;
  } catch { }
};

const getAudioContextConstructor = (): typeof AudioContext | undefined => {
  if (typeof window === 'undefined') return undefined;
  return window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
};

const getOrCreateAudioContext = (): AudioContext | null => {
  const AudioCtx = getAudioContextConstructor();
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    try {
      sharedAudioCtx = new AudioCtx();
    } catch {
      return null;
    }
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
};

export const unlockHapticAudio = () => {
  const ctx = getOrCreateAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
};

if (typeof document !== 'undefined' && !unlockListenersAttached) {
  unlockListenersAttached = true;
  const onFirstGesture = () => {
    unlockHapticAudio();
  };
  document.addEventListener('pointerdown', onFirstGesture, { passive: true });
  document.addEventListener('touchstart', onFirstGesture, { passive: true });
}

const isIosWebKit = (): boolean => {
  if (typeof navigator === 'undefined') return false;
  return /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
};

export const ensureIosHapticSwitch = (): HTMLLabelElement | null => {
  if (typeof document === 'undefined') return null;
  let iosSwitch = document.getElementById(IOS_HAPTIC_SWITCH_ID) as HTMLInputElement | null;
  let iosLabel = document.getElementById(IOS_HAPTIC_LABEL_ID) as HTMLLabelElement | null;

  if (!iosSwitch) {
    iosSwitch = document.createElement('input');
    iosSwitch.type = 'checkbox';
    iosSwitch.setAttribute('switch', '');
    iosSwitch.id = IOS_HAPTIC_SWITCH_ID;
    iosSwitch.tabIndex = -1;
    iosSwitch.setAttribute('aria-hidden', 'true');
    iosSwitch.style.cssText =
      'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0.001;pointer-events:none;margin:0;padding:0;border:0;z-index:0;';
    document.body.appendChild(iosSwitch);
  }

  if (!iosLabel) {
    iosLabel = document.createElement('label');
    iosLabel.htmlFor = IOS_HAPTIC_SWITCH_ID;
    iosLabel.id = IOS_HAPTIC_LABEL_ID;
    iosLabel.setAttribute('aria-hidden', 'true');
    iosLabel.style.cssText =
      'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0.001;pointer-events:none;margin:0;padding:0;z-index:0;';
    document.body.appendChild(iosLabel);
  }

  return iosLabel;
};

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      ensureIosHapticSwitch();
    }, { once: true });
  } else {
    ensureIosHapticSwitch();
  }
}

const triggerIosSwitchHaptic = () => {
  const iosLabel = ensureIosHapticSwitch();
  // On iOS 18+ Safari/PWA, native UISwitch Taptic feedback fires via a label click inside a user gesture
  iosLabel?.click();
};

/**
 * Native Apple Taptic Engine feedback with graceful web fallbacks.
 * When running inside iOS Capacitor, triggers genuine hardware haptic motors (UIImpactFeedbackGenerator).
 * When running in web browsers / PWAs, falls back to navigator.vibrate (Android), iOS 18+ switch click, and unlocked Web Audio clicks.
 */
export const triggerNativeHaptic = async (
  type: HapticType = 'light',
  enabled: boolean = true,
  options?: HapticOptions
) => {
  if (!enabled) return;

  // 1. Genuine Native Apple Taptic Engine via Capacitor
  if (Capacitor.isNativePlatform()) {
    try {
      if (type === 'light') {
        await Haptics.impact({ style: ImpactStyle.Light });
        return;
      }
      if (type === 'medium') {
        await Haptics.impact({ style: ImpactStyle.Medium });
        return;
      }
      if (type === 'heavy') {
        await Haptics.impact({ style: ImpactStyle.Heavy });
        return;
      }
      if (type === 'selection') {
        if (!selectionGeneratorPrepared) {
          await Haptics.selectionStart();
          selectionGeneratorPrepared = true;
        }
        await Haptics.selectionChanged();
        return;
      }
      if (type === 'success') {
        await Haptics.notification({ type: NotificationType.Success });
        return;
      }
      if (type === 'warning') {
        await Haptics.notification({ type: NotificationType.Warning });
        return;
      }
      if (type === 'error') {
        await Haptics.notification({ type: NotificationType.Error });
        return;
      }
    } catch {
      // Fall through to web fallbacks if native call fails
    }
  }

  // 2. Android / Chrome web vibration
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      if (type === 'light' || type === 'selection') {
        navigator.vibrate(15);
      } else if (type === 'medium') {
        navigator.vibrate(30);
      } else if (type === 'success') {
        navigator.vibrate([15, 60, 20]);
      } else if (type === 'error') {
        navigator.vibrate([40, 80, 40]);
      } else {
        navigator.vibrate([30, 50, 30]);
      }
    } catch { }
  }

  // 3. iOS 18+ Safari / PWA Checkbox Switch Taptic feedback (for discrete taps);
  // allow subtle Web Audio fallback only during fromScroll chart scrubbing when unmuted.
  if (isIosWebKit()) {
    if (!options?.fromScroll) {
      if (!options?.skipIosSwitch) {
        try {
          triggerIosSwitchHaptic();
        } catch { }
      }
      return;
    }
  }

  // 4. Singleton Web Audio API tactile tap fallback (unlocked on first touch/pointerdown)
  try {
    const ctx = getOrCreateAudioContext();
    if (ctx && ctx.state === 'running') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      const freq = type === 'light' || type === 'selection' ? 750 : type === 'medium' ? 550 : 350;
      const duration = type === 'light' || type === 'selection' ? 0.008 : type === 'medium' ? 0.015 : 0.025;
      const baseVolume = type === 'light' || type === 'selection' ? 0.025 : type === 'medium' ? 0.05 : 0.08;
      const volume = options?.fromScroll ? 0.014 : baseVolume;

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      gain.gain.setValueAtTime(volume, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + duration);
    }
  } catch { }
};

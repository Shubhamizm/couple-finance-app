import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';

export type HapticType = 'light' | 'medium' | 'heavy' | 'selection' | 'success' | 'warning' | 'error';

/**
 * Native Apple Taptic Engine feedback with graceful web fallbacks.
 * When running inside iOS Capacitor, triggers genuine hardware haptic motors (UIImpactFeedbackGenerator).
 * When running in web browsers, falls back to web vibration and tactile Web Audio clicks.
 */
export const triggerNativeHaptic = async (type: HapticType = 'light', enabled: boolean = true) => {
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
  if (typeof navigator !== 'undefined' && navigator.vibrate) {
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

  // 3. iOS 18+ Safari Checkbox Switch Hack
  try {
    let iosSwitch = document.getElementById('ios-haptic-switch') as HTMLInputElement;
    if (!iosSwitch) {
      iosSwitch = document.createElement('input');
      iosSwitch.type = 'checkbox';
      iosSwitch.setAttribute('switch', '');
      iosSwitch.id = 'ios-haptic-switch';
      iosSwitch.style.position = 'absolute';
      iosSwitch.style.opacity = '0';
      iosSwitch.style.pointerEvents = 'none';
      iosSwitch.style.width = '1px';
      iosSwitch.style.height = '1px';
      iosSwitch.style.left = '-999px';
      iosSwitch.style.top = '-999px';
      document.body.appendChild(iosSwitch);
    }
    iosSwitch.checked = !iosSwitch.checked;
    iosSwitch.dispatchEvent(new Event('change', { bubbles: true }));
  } catch { }

  // 4. Web Audio API tactile tap fallback for desktop & browsers without hardware vibration
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (AudioCtx) {
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      const freq = type === 'light' || type === 'selection' ? 750 : type === 'medium' ? 550 : 350;
      const duration = type === 'light' || type === 'selection' ? 0.008 : type === 'medium' ? 0.015 : 0.025;
      const volume = type === 'light' || type === 'selection' ? 0.02 : type === 'medium' ? 0.05 : 0.08;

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

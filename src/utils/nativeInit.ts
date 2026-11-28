import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import { Keyboard } from '@capacitor/keyboard';

/**
 * Initializes native iOS capabilities when running inside Capacitor.
 * Configures the native iOS status bar style, keyboard accessory bar, and viewport behavior.
 */
export const initNativeCapabilities = async (isDarkMode: boolean = false) => {
  if (!Capacitor.isNativePlatform()) return;

  try {
    // 1. Configure iOS Status Bar
    await StatusBar.setStyle({
      style: isDarkMode ? Style.Dark : Style.Light
    });

    // 2. Configure Native Keyboard
    await Keyboard.setAccessoryBarVisible({ isVisible: true });
    await Keyboard.setScroll({ isDisabled: false });
  } catch (err) {
    console.warn('Native capability initialization warning:', err);
  }
};

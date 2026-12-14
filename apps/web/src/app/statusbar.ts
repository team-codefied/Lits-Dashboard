// iPhone only: the page runs underneath the status bar, so the clock and battery must be white on dark
// headers and dark on light ones. (On Android the page starts below the bar, see capacitor.config.ts.)
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core';

/** True when whatever is painted at the very top of the screen is dark. */
export function topIsDark() {
  const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  if (!ctx) return false;
  for (let el = document.elementFromPoint(window.innerWidth / 2, 2); el; el = el.parentElement) {
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = getComputedStyle(el).backgroundColor; // any CSS colour format
    ctx.fillRect(0, 0, 1, 1);
    const [r = 0, g = 0, b = 0, a = 0] = ctx.getImageData(0, 0, 1, 1).data;
    if (a > 128) return 0.299 * r + 0.587 * g + 0.114 * b < 128;
  }
  return false;
}

export function syncStatusBar() {
  if (Capacitor.getPlatform() !== 'ios') return;
  // Once straight away and once after the screen's data has arrived.
  for (const ms of [50, 600]) setTimeout(() => void SystemBars.setStyle({ style: topIsDark() ? SystemBarsStyle.Dark : SystemBarsStyle.Light }), ms);
}

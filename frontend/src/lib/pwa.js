// PWA: pendaftaran service worker + tawaran "Pasang aplikasi".
import { useSyncExternalStore } from 'react';

const DISMISS_KEY = 'cs_install_dismissed';
let deferredPrompt = null; // event beforeinstallprompt (Chrome/Edge Android & desktop)
const listeners = new Set();
const emit = () => listeners.forEach((fn) => fn());

/** Sudah dibuka sebagai aplikasi terpasang (bukan tab browser)? */
export function isStandalone(win = globalThis.window) {
  if (!win) return false;
  return Boolean(win.matchMedia?.('(display-mode: standalone)').matches || win.navigator?.standalone);
}

/** iPhone/iPad di Safari tidak punya tombol instal otomatis; perlu petunjuk manual. */
export function isIosSafari(userAgent = '') {
  const ios = /iphone|ipad|ipod/i.test(userAgent);
  const otherBrowser = /crios|fxios|edgios|opios/i.test(userAgent);
  return ios && !otherBrowser;
}

/**
 * Jenis tawaran yang ditampilkan:
 * 'prompt' = tombol instal bawaan browser tersedia, 'ios' = tampilkan petunjuk Safari, null = tidak usah.
 */
export function installMode({ standalone, dismissed, hasPrompt, userAgent }) {
  if (standalone || dismissed) return null;
  if (hasPrompt) return 'prompt';
  if (isIosSafari(userAgent)) return 'ios';
  return null;
}

const readDismissed = () => {
  try {
    return localStorage.getItem(DISMISS_KEY) === '1';
  } catch {
    return false;
  }
};

const snapshot = () =>
  installMode({
    standalone: isStandalone(),
    dismissed: readDismissed(),
    hasPrompt: Boolean(deferredPrompt),
    userAgent: globalThis.navigator?.userAgent || '',
  });

export function dismissInstall() {
  try {
    localStorage.setItem(DISMISS_KEY, '1');
  } catch { /* abaikan */ }
  emit();
}

export async function promptInstall() {
  if (!deferredPrompt) return false;
  deferredPrompt.prompt();
  const { outcome } = await deferredPrompt.userChoice;
  deferredPrompt = null;
  emit();
  return outcome === 'accepted';
}

/** 'prompt' | 'ios' | null */
export function useInstallMode() {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    snapshot,
    () => null,
  );
}

/** Dipanggil sekali dari main.jsx */
export function setupPwa() {
  if (typeof window === 'undefined') return;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); // tahan dulu, tampilkan lewat tombol kita sendiri
    deferredPrompt = e;
    emit();
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    emit();
  });
  // Service worker hanya di build produksi, supaya tidak mengganggu `npm run dev`.
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(() => { /* aplikasi tetap jalan tanpa SW */ });
    });
  }
}

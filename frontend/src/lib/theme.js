// Tema warna merek: 'biru' (default, warna logo) atau 'cokelat' (tema lama).
// Disimpan per perangkat. Nilai warna ada di src/index.css; skrip di index.html
// memasang tema tersimpan sebelum React dimuat.
import { useSyncExternalStore } from 'react';

export const THEMES = [
  { id: 'biru', label: 'Biru', color: '#0c2957' },
  { id: 'cokelat', label: 'Cokelat', color: '#6f4e37' },
];
export const DEFAULT_THEME = 'biru';
const KEY = 'cs_theme';
const listeners = new Set();

const normalize = (name) => (THEMES.some((t) => t.id === name) ? name : DEFAULT_THEME);

export function getTheme() {
  try {
    return normalize(localStorage.getItem(KEY));
  } catch {
    return DEFAULT_THEME;
  }
}

export function applyTheme(name) {
  const theme = normalize(name);
  if (typeof document === 'undefined') return theme;
  const root = document.documentElement;
  if (theme === DEFAULT_THEME) delete root.dataset.theme;
  else root.dataset.theme = theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', THEMES.find((t) => t.id === theme).color);
  return theme;
}

export function setTheme(name) {
  const theme = normalize(name);
  try {
    localStorage.setItem(KEY, theme);
  } catch { /* abaikan */ }
  applyTheme(theme);
  listeners.forEach((fn) => fn());
  return theme;
}

const subscribe = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

/** [tema aktif, setTheme] untuk komponen React */
export function useTheme() {
  return [useSyncExternalStore(subscribe, getTheme, () => DEFAULT_THEME), setTheme];
}

import { beforeEach, describe, expect, it } from 'vitest';
import { applyTheme, getTheme, setTheme } from '../theme';

// Lingkungan tes berjalan tanpa DOM: siapkan localStorage dan document tiruan seperlunya.
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};
const meta = { content: '', setAttribute(_, v) { this.content = v; } };
globalThis.document = { documentElement: { dataset: {} }, querySelector: () => meta };

describe('tema warna', () => {
  beforeEach(() => {
    store.clear();
    document.documentElement.dataset = {};
  });

  it('default biru bila belum pernah dipilih', () => {
    expect(getTheme()).toBe('biru');
  });

  it('setTheme("cokelat") tersimpan, memasang data-theme, dan warna bilah browser', () => {
    setTheme('cokelat');
    expect(getTheme()).toBe('cokelat');
    expect(document.documentElement.dataset.theme).toBe('cokelat');
    expect(meta.content).toBe('#6f4e37');
  });

  it('kembali ke biru menghapus data-theme', () => {
    setTheme('cokelat');
    setTheme('biru');
    expect(document.documentElement.dataset.theme).toBeUndefined();
    expect(meta.content).toBe('#0c2957');
  });

  it('nilai tidak dikenal dianggap biru', () => {
    store.set('cs_theme', 'ungu');
    expect(getTheme()).toBe('biru');
    expect(applyTheme('ungu')).toBe('biru');
  });
});

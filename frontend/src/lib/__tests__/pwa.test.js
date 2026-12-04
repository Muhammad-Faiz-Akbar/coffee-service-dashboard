import { describe, expect, it } from 'vitest';
import { installMode, isIosSafari, isStandalone } from '../pwa';

const IPHONE_SAFARI = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const IPHONE_CHROME = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0 Mobile/15E148 Safari/604.1';
const ANDROID_CHROME = 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36';

describe('deteksi perangkat', () => {
  it('mengenali Safari di iPhone, bukan Chrome iPhone atau Android', () => {
    expect(isIosSafari(IPHONE_SAFARI)).toBe(true);
    expect(isIosSafari(IPHONE_CHROME)).toBe(false);
    expect(isIosSafari(ANDROID_CHROME)).toBe(false);
  });

  it('mengenali mode aplikasi terpasang', () => {
    expect(isStandalone({ matchMedia: () => ({ matches: true }), navigator: {} })).toBe(true);
    expect(isStandalone({ matchMedia: () => ({ matches: false }), navigator: { standalone: true } })).toBe(true);
    expect(isStandalone({ matchMedia: () => ({ matches: false }), navigator: {} })).toBe(false);
  });
});

describe('installMode (kapan tawaran pasang aplikasi tampil)', () => {
  const base = { standalone: false, dismissed: false, hasPrompt: false, userAgent: ANDROID_CHROME };

  it('tombol instal bila browser menawarkan', () => {
    expect(installMode({ ...base, hasPrompt: true })).toBe('prompt');
  });

  it('petunjuk manual untuk Safari iPhone', () => {
    expect(installMode({ ...base, userAgent: IPHONE_SAFARI })).toBe('ios');
  });

  it('tidak tampil bila sudah terpasang, sudah ditutup, atau browser tidak mendukung', () => {
    expect(installMode({ ...base, hasPrompt: true, standalone: true })).toBeNull();
    expect(installMode({ ...base, hasPrompt: true, dismissed: true })).toBeNull();
    expect(installMode(base)).toBeNull();
  });
});

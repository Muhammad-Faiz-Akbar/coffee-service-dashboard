import { describe, expect, it } from 'vitest';
import { API_URL } from '../api';
import { fileToDataUrl, imageUrlFor } from '../image';

describe('imageUrlFor', () => {
  it('menyertakan ?v= agar foto baru tidak tertahan cache', () => {
    const version = '2026-12-04T05:00:00.000Z';
    const url = imageUrlFor({ id: 7, hasImage: true, imageVersion: version });
    expect(url).toBe(`${API_URL}/api/v1/products/7/image?v=${new Date(version).getTime()}`);
  });

  it('tanpa versi, URL tetap valid tanpa parameter v', () => {
    expect(imageUrlFor({ id: 7, hasImage: true })).toBe(`${API_URL}/api/v1/products/7/image`);
  });

  it('null bila menu tidak punya foto', () => {
    expect(imageUrlFor({ id: 7, hasImage: false })).toBeNull();
    expect(imageUrlFor(null)).toBeNull();
  });
});

// Validasi awal fileToDataUrl berjalan sebelum menyentuh canvas, jadi bisa diuji tanpa DOM.
describe('fileToDataUrl — validasi file', () => {
  it('menolak bila tidak ada file', async () => {
    await expect(fileToDataUrl(null)).rejects.toThrow('Tidak ada file');
  });

  it('menolak format selain JPG/PNG/WebP', async () => {
    await expect(fileToDataUrl({ type: 'application/pdf', size: 1000 })).rejects.toThrow('JPG, PNG, atau WebP');
  });

  it('menolak foto di atas 12 MB', async () => {
    await expect(fileToDataUrl({ type: 'image/jpeg', size: 13 * 1024 * 1024 })).rejects.toThrow('terlalu besar');
  });
});

import { describe, expect, it } from 'vitest';
import { errorMessage, fieldErrors, isRetryable } from '../api';

const httpError = (status, data = {}) => ({ response: { status, data } });

describe('errorMessage', () => {
  it('memakai pesan dari server bila ada (mis. validasi 422)', () => {
    expect(errorMessage(httpError(422, { message: 'Jumlah harus lebih dari 0' }))).toBe('Jumlah harus lebih dari 0');
  });

  it('memberi pesan koneksi saat server tidak terjangkau', () => {
    expect(errorMessage({ message: 'Network Error' })).toMatch(/Tidak bisa terhubung ke server/);
  });

  it('memberi pesan timeout yang jelas', () => {
    expect(errorMessage({ code: 'ECONNABORTED' })).toMatch(/terlalu lama/);
  });

  it('memakai pesan cadangan untuk 500 tanpa pesan dan untuk error kosong', () => {
    expect(errorMessage(httpError(500))).toBe('Terjadi kesalahan. Silakan coba lagi.');
    expect(errorMessage(null, 'Gagal menyimpan')).toBe('Gagal menyimpan');
  });
});

describe('fieldErrors', () => {
  it('mengembalikan pesan per-field dari respons 422', () => {
    const errs = { qty: 'Jumlah wajib diisi' };
    expect(fieldErrors(httpError(422, { errors: errs }))).toEqual(errs);
  });

  it('mengembalikan objek kosong bila tidak ada detail', () => {
    expect(fieldErrors(httpError(500))).toEqual({});
    expect(fieldErrors(undefined)).toEqual({});
  });
});

describe('isRetryable (antrean offline)', () => {
  it('mencoba ulang saat jaringan putus, server error, atau dibatasi', () => {
    expect(isRetryable({})).toBe(true);
    expect(isRetryable(httpError(503))).toBe(true);
    expect(isRetryable(httpError(429))).toBe(true);
  });

  it('tidak mencoba ulang error validasi atau otorisasi', () => {
    expect(isRetryable(httpError(422))).toBe(false);
    expect(isRetryable(httpError(401))).toBe(false);
  });
});

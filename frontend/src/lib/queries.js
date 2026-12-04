import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api } from './api';

const get = (url, params) => api.get(url, { params }).then((r) => r.data.data);

export const useProducts = (includeInactive = false) =>
  useQuery({
    queryKey: ['products', includeInactive],
    queryFn: () => get('/products', { includeInactive }).then((d) => d.products),
    staleTime: 5 * 60_000,
  });

export const useDaily = (date) =>
  useQuery({ queryKey: ['daily', date], queryFn: () => get('/reports/daily', { date }), placeholderData: keepPreviousData });

export const useSummary = ({ from, to, groupBy }) =>
  useQuery({
    queryKey: ['summary', from, to, groupBy],
    queryFn: () => get('/reports/summary', { from, to, groupBy }),
    placeholderData: keepPreviousData,
  });

export const useTransactions = (params) =>
  useQuery({
    queryKey: ['transactions', params],
    queryFn: () => get('/transactions', params),
    placeholderData: keepPreviousData,
  });

export const useCashEntries = (params) =>
  useQuery({ queryKey: ['cash', params], queryFn: () => get('/cash-entries', params).then((d) => d.entries) });

export const useCashCategories = () =>
  useQuery({
    queryKey: ['cash-categories'],
    queryFn: () => get('/cash-entries/categories').then((d) => d.categories),
    staleTime: Infinity,
  });

export const useCategories = () =>
  useQuery({
    queryKey: ['categories'],
    queryFn: () => get('/categories').then((d) => d.categories),
    staleTime: 5 * 60_000,
  });

// Pengaturan struk ikut disimpan di perangkat agar struk tetap bisa dicetak saat offline.
const RECEIPT_CACHE = 'cs_receipt_settings_v1';
const cachedReceipt = () => {
  try { return JSON.parse(localStorage.getItem(RECEIPT_CACHE) || 'null') || undefined; } catch { return undefined; }
};

export const useReceiptSettings = () =>
  useQuery({
    queryKey: ['settings', 'receipt'],
    queryFn: () => get('/settings/receipt').then((d) => {
      try { localStorage.setItem(RECEIPT_CACHE, JSON.stringify(d.receipt)); } catch { /* abaikan */ }
      return d.receipt;
    }),
    placeholderData: cachedReceipt,
    staleTime: 10 * 60_000,
  });

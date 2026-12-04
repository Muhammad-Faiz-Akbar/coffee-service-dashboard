// Menyusun konteks data untuk asisten AI (dipakai halaman Asisten AI dan webhook WhatsApp).
import { prisma } from '../db.js';
import { buildSummary } from './reportService.js';
import { todayKey } from '../utils/time.js';

const compactSummary = (s) => ({
  period: { from: s.range.from, to: s.range.to },
  totals: s.totals,
  previous_totals: s.previousTotals,
  change_pct: s.change,
  top_products: s.products.slice(0, 5).map((p) => ({ name: p.name, qty: p.qty, sales: p.sales })),
  least_products: s.products.slice(-3).map((p) => ({ name: p.name, qty: p.qty, sales: p.sales })),
  expense_by_category: s.expenseByCategory,
  payments: s.payments,
});

/** Ringkasan hari ini + bulan berjalan + daftar menu, siap dikirim ke ai-service. */
export async function buildChatContext() {
  const today = todayKey();
  const monthStart = `${today.slice(0, 7)}-01`;
  const [todaySum, monthSum, products] = await Promise.all([
    buildSummary(today, today, 'day'),
    buildSummary(monthStart, today, 'week'),
    prisma.product.findMany({ where: { isActive: true }, select: { name: true, price: true, category: { select: { name: true } } } }),
  ]);
  return {
    today: { date: today, ...compactSummary(todaySum) },
    this_month: compactSummary(monthSum),
    menu: products.map((p) => ({ ...p, category: p.category.name })),
  };
}

export { compactSummary };

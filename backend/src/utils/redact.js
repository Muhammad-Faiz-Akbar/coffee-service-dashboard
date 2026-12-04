// Menghapus angka margin dari data laporan sebelum dikirim ke kasir.
//
// HPP, laba kotor, dan laba per menu adalah informasi pemilik. Tampilan sudah
// menyembunyikannya (`isOwner`), tetapi respons API tetap membawanya sehingga
// kasir bisa melihatnya lewat DevTools. Fungsi ini menutupnya di server.
//
// Kasir tetap menerima angka yang ia butuhkan untuk bekerja: penjualan,
// pengeluaran, saldo bersih, jumlah transaksi, cup, rata-rata, metode bayar.

const MARGIN_TOTAL_KEYS = ['hpp', 'grossProfit'];
const MARGIN_PRODUCT_KEYS = ['hpp', 'unitHpp', 'grossProfit'];

export function redactMargins(data) {
  if (!data || typeof data !== 'object') return data;

  const totals = data.totals
    ? Object.fromEntries(Object.entries(data.totals).filter(([k]) => !MARGIN_TOTAL_KEYS.includes(k)))
    : data.totals;

  const products = Array.isArray(data.products)
    ? data.products.map((p) =>
        p && typeof p === 'object'
          ? Object.fromEntries(Object.entries(p).filter(([k]) => !MARGIN_PRODUCT_KEYS.includes(k)))
          : p,
      )
    : data.products;

  return { ...data, totals, products };
}

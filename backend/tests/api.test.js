// Tes API. Bagian pertama tidak butuh database.
// Bagian kedua (integrasi DB) hanya jalan lewat `npm run test:db` (butuh DATABASE_URL di .env) —
// data uji memakai prefix 'test-' dan dibersihkan setelah selesai.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import ExcelJS from 'exceljs';

try { process.loadEnvFile('.env'); } catch { /* .env opsional */ }
process.env.DATABASE_URL ||= 'postgresql://x:y@127.0.0.1:1/none';
process.env.DIRECT_URL ||= process.env.DATABASE_URL;

const { createApp } = await import('../src/app.js');
const { signToken } = await import('../src/middleware/auth.js');
const app = createApp();

describe('API tanpa database', () => {
  it('endpoint tidak dikenal -> 404 dengan pesan jelas', async () => {
    const res = await request(app).get('/api/v1/tidak-ada');
    expect(res.status).toBe(404);
    expect(res.body.message).toMatch(/tidak ditemukan/);
  });

  it('tanpa token -> 401', async () => {
    const res = await request(app).get('/api/v1/products');
    expect(res.status).toBe(401);
    expect(res.body.message).toMatch(/login/i);
  });

  it('login dengan body kosong -> 422 + pesan per field (Bahasa Indonesia)', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({});
    expect(res.status).toBe(422);
    expect(res.body.errors.username).toBe('Username wajib diisi');
    expect(res.body.errors.password).toBe('Password wajib diisi');
  });

  it('kategori tanpa token -> 401', async () => {
    expect((await request(app).get('/api/v1/categories')).status).toBe(401);
  });

  it('JSON rusak -> 400', async () => {
    const res = await request(app).post('/api/v1/auth/login').set('Content-Type', 'application/json').send('{"a":');
    expect(res.status).toBe(400);
  });
});

const RUN_DB = process.env.RUN_DB_TESTS === '1' || import.meta.env.MODE === 'db';

const { prisma } = await import('../src/db.js');
const { todayKey } = await import('../src/utils/time.js');

describe.runIf(RUN_DB)('API dengan database (integrasi)', { timeout: 30000 }, () => {
  let kasir;
  let owner;
  let product;
  let kopi;
  const auth = (u) => ({ Authorization: `Bearer ${signToken(u)}` });
  const today = todayKey();

  beforeAll(async () => {
    await prisma.$connect();
    owner = await prisma.user.upsert({ where: { username: 'test_owner' }, update: { active: true }, create: { name: 'Test Owner', username: 'test_owner', role: 'OWNER', passwordHash: 'x' } });
    kasir = await prisma.user.upsert({ where: { username: 'test_kasir' }, update: { active: true }, create: { name: 'Test Kasir', username: 'test_kasir', role: 'KASIR', passwordHash: 'x' } });
    kopi = await prisma.category.upsert({ where: { name: 'test-Kopi' }, update: {}, create: { name: 'test-Kopi', color: '#6f4e37' } });
    product = await prisma.product.upsert({ where: { name: 'Test Kopi' }, update: { isActive: true, price: 18000, hpp: 7000, categoryId: kopi.id }, create: { name: 'Test Kopi', categoryId: kopi.id, price: 18000, hpp: 7000 } });
  });

  afterAll(async () => {
    await prisma.transaction.deleteMany({ where: { clientId: { startsWith: 'test-' } } });
    await prisma.cashEntry.deleteMany({ where: { clientId: { startsWith: 'test-' } } });
    await prisma.aiLog.deleteMany({ where: { userId: { in: [owner.id, kasir.id] } } });
    await prisma.product.deleteMany({ where: { name: { in: ['Test Kopi', 'Test Menu Baru'] } } });
    await prisma.category.deleteMany({ where: { name: { startsWith: 'test-', mode: 'insensitive' } } });
    await prisma.setting.deleteMany({ where: { key: 'receipt' } });
    // pakai id, bukan username: tes ubah-username bisa meninggalkan nama lain bila gagal di tengah
    await prisma.user.deleteMany({ where: { id: { in: [owner.id, kasir.id] } } });
    await prisma.$disconnect();
  });

  it('qty kosong/0 ditolak 422', async () => {
    const res = await request(app).post('/api/v1/transactions').set(auth(kasir))
      .send({ clientId: 'test-invalid-0001', items: [{ productId: product.id, qty: 0 }] });
    expect(res.status).toBe(422);
    expect(res.body.message).toMatch(/Jumlah pesanan minimal 1/);
  });

  it('simpan transaksi + autosave idempoten (clientId sama = 1 transaksi)', async () => {
    const body = { clientId: 'test-idem-0001', items: [{ productId: product.id, qty: 3 }], paymentMethod: 'QRIS' };
    const first = await request(app).post('/api/v1/transactions').set(auth(kasir)).send(body);
    expect(first.status).toBe(201);
    expect(first.body.data.transaction.total).toBe(54000);
    const second = await request(app).post('/api/v1/transactions').set(auth(kasir)).send(body);
    expect(second.status).toBe(200);
    expect(second.body.data.duplicate).toBe(true);
    expect(await prisma.transaction.count({ where: { clientId: 'test-idem-0001' } })).toBe(1);
  });

  it('pengeluaran tercatat & rekap harian ter-update', async () => {
    const before = (await request(app).get(`/api/v1/reports/daily?date=${today}`).set(auth(kasir))).body.data.totals;
    const res = await request(app).post('/api/v1/cash-entries').set(auth(kasir))
      .send({ clientId: 'test-cash-0001', type: 'PENGELUARAN', category: 'Bahan Baku', amount: 25000, description: 'Susu' });
    expect(res.status).toBe(201);
    const after = (await request(app).get(`/api/v1/reports/daily?date=${today}`).set(auth(kasir))).body.data.totals;
    expect(after.expense - before.expense).toBe(25000);
    expect(after.net - before.net).toBe(-25000);
  });

  it('owner bisa mengubah nama & username akun', async () => {
    const res = await request(app).patch(`/api/v1/users/${kasir.id}`).set(auth(owner))
      .send({ name: 'Barista Pagi', username: 'test_kasir_baru' });
    expect(res.status).toBe(200);
    expect(res.body.data.user.name).toBe('Barista Pagi');
    expect(res.body.data.user.username).toBe('test_kasir_baru');

    // dipakai untuk login, jadi harus unik
    const bentrok = await request(app).patch(`/api/v1/users/${kasir.id}`).set(auth(owner))
      .send({ username: 'test_owner' });
    expect(bentrok.status).toBe(422);
    expect(bentrok.body.errors.username).toMatch(/sudah dipakai/);

    // kembalikan agar tes lain tetap memakai akun kasir yang sama
    await request(app).patch(`/api/v1/users/${kasir.id}`).set(auth(owner))
      .send({ name: 'Test Kasir', username: 'test_kasir' });
  });

  it('kasir tidak boleh mengubah akun siapa pun (403)', async () => {
    const res = await request(app).patch(`/api/v1/users/${owner.id}`).set(auth(kasir))
      .send({ name: 'Dibajak' });
    expect(res.status).toBe(403);
  });

  it('owner bisa unggah & hapus foto menu; daftar produk tidak memuat data gambar', async () => {
    const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

    const up = await request(app).post(`/api/v1/products/${product.id}/image`).set(auth(owner)).send({ dataUrl: PNG });
    expect(up.status).toBe(200);

    const img = await request(app).get(`/api/v1/products/${product.id}/image`);
    expect(img.status).toBe(200);
    expect(img.headers['content-type']).toMatch(/image\/png/);
    // tanpa ?v= tidak boleh di-cache: foto yang dihapus harus benar-benar hilang
    expect(img.headers['cache-control']).toMatch(/no-store/);
    // frontend beda origin: tanpa ini browser memblokir <img> (ikon rusak)
    expect(img.headers['cross-origin-resource-policy']).toBe('cross-origin');

    const versi = await request(app).get(`/api/v1/products/${product.id}/image?v=123`);
    expect(versi.headers['cache-control']).toMatch(/max-age=604800/);

    const list = await request(app).get('/api/v1/products').set(auth(owner));
    const row = list.body.data.products.find((p) => p.id === product.id);
    expect(row.hasImage).toBe(true);
    expect(row.imageData).toBeUndefined();

    const del = await request(app).delete(`/api/v1/products/${product.id}/image`).set(auth(owner));
    expect(del.status).toBe(200);
    expect((await request(app).get(`/api/v1/products/${product.id}/image`)).status).toBe(404);
  });

  it('foto menu: kasir ditolak 403, format salah & kebesaran ditolak 422', async () => {
    const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

    expect((await request(app).post(`/api/v1/products/${product.id}/image`).set(auth(kasir)).send({ dataUrl: PNG })).status).toBe(403);

    const salah = await request(app).post(`/api/v1/products/${product.id}/image`).set(auth(owner))
      .send({ dataUrl: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=' });
    expect(salah.status).toBe(422);

    const besar = await request(app).post(`/api/v1/products/${product.id}/image`).set(auth(owner))
      .send({ dataUrl: `data:image/png;base64,${'A'.repeat(700 * 1024)}` });
    expect(besar.status).toBe(422);
    expect(besar.body.message).toMatch(/terlalu besar/i);
  });

  it('hpp & laba tidak dikirim ke kasir, tetapi tetap ada untuk owner', async () => {
    const kasirProduk = await request(app).get('/api/v1/products').set(auth(kasir));
    expect(kasirProduk.status).toBe(200);
    const barisKasir = kasirProduk.body.data.products.find((p) => p.id === product.id);
    expect(barisKasir.price).toBe(18000);          // kasir tetap butuh harga
    expect(barisKasir.hpp).toBeUndefined();        // margin milik owner

    const ownerProduk = await request(app).get('/api/v1/products').set(auth(owner));
    expect(ownerProduk.body.data.products.find((p) => p.id === product.id).hpp).toBe(7000);

    const kasirHarian = await request(app).get(`/api/v1/reports/daily?date=${today}`).set(auth(kasir));
    expect(kasirHarian.status).toBe(200);
    expect(kasirHarian.body.data.totals.sales).toBeDefined();       // tetap bisa lihat penjualan
    expect(kasirHarian.body.data.totals.hpp).toBeUndefined();
    expect(kasirHarian.body.data.totals.grossProfit).toBeUndefined();
    for (const p of kasirHarian.body.data.products) {
      expect(p.hpp).toBeUndefined();
      expect(p.unitHpp).toBeUndefined();
      expect(p.grossProfit).toBeUndefined();
    }

    const ownerHarian = await request(app).get(`/api/v1/reports/daily?date=${today}`).set(auth(owner));
    expect(ownerHarian.body.data.totals.hpp).toBeDefined();
    expect(ownerHarian.body.data.totals.grossProfit).toBeDefined();
  });

  it('kategori: owner tambah, ubah warna, dipakai menu, tampil sebagai tag', async () => {
    const add = await request(app).post('/api/v1/categories').set(auth(owner)).send({ name: 'test-Musiman', color: '#AA3377' });
    expect(add.status).toBe(201);
    expect(add.body.data.category.color).toBe('#aa3377'); // disimpan huruf kecil
    const catId = add.body.data.category.id;

    const dobel = await request(app).post('/api/v1/categories').set(auth(owner)).send({ name: 'TEST-musiman', color: '#000000' });
    expect(dobel.status).toBe(409);
    expect(dobel.body.errors.name).toMatch(/sudah dipakai/);

    const salah = await request(app).post('/api/v1/categories').set(auth(owner)).send({ name: 'test-X1', color: 'merah' });
    expect(salah.status).toBe(422);

    const ubah = await request(app).put(`/api/v1/categories/${catId}`).set(auth(owner)).send({ name: 'test-Musim Hujan', color: '#0f766e' });
    expect(ubah.status).toBe(200);
    expect(ubah.body.data.category).toMatchObject({ name: 'test-Musim Hujan', color: '#0f766e', productCount: 0 });

    const menu = await request(app).post('/api/v1/products').set(auth(owner))
      .send({ name: 'Test Menu Baru', categoryId: catId, price: 20000, hpp: 8000 });
    expect(menu.status).toBe(201);
    expect(menu.body.data.product.category).toMatchObject({ id: catId, name: 'test-Musim Hujan', color: '#0f766e' });
    expect(menu.body.data.product.legacyCategory).toBeUndefined();

    const list = await request(app).get('/api/v1/products').set(auth(kasir));
    const row = list.body.data.products.find((p) => p.name === 'Test Menu Baru');
    expect(row.category.name).toBe('test-Musim Hujan');
    expect(row.legacyCategory).toBeUndefined();

    const tanpaKategori = await request(app).post('/api/v1/products').set(auth(owner))
      .send({ name: 'Test Menu Lain', categoryId: 999999, price: 20000, hpp: 8000 });
    expect(tanpaKategori.status).toBe(422);

    // Masih dipakai menu -> tidak boleh dihapus
    const hapus = await request(app).delete(`/api/v1/categories/${catId}`).set(auth(owner));
    expect(hapus.status).toBe(409);
    expect(hapus.body.message).toMatch(/masih dipakai 1 menu/);
  });

  it('kategori: kasir bisa melihat, tetapi tidak bisa menambah/mengubah/menghapus', async () => {
    const list = await request(app).get('/api/v1/categories').set(auth(kasir));
    expect(list.status).toBe(200);
    expect(list.body.data.categories.some((c) => c.id === kopi.id)).toBe(true);
    expect((await request(app).post('/api/v1/categories').set(auth(kasir)).send({ name: 'test-Kasir', color: '#000000' })).status).toBe(403);
    expect((await request(app).put(`/api/v1/categories/${kopi.id}`).set(auth(kasir)).send({ name: 'test-Kopi', color: '#000000' })).status).toBe(403);
    expect((await request(app).delete(`/api/v1/categories/${kopi.id}`).set(auth(kasir))).status).toBe(403);
  });

  it('struk: uang diterima disimpan untuk tunai, diabaikan untuk non-tunai atau bila kurang', async () => {
    const tunai = await request(app).post('/api/v1/transactions').set(auth(kasir))
      .send({ clientId: 'test-paid-0001', items: [{ productId: product.id, qty: 1 }], paymentMethod: 'TUNAI', paidAmount: 20000 });
    expect(tunai.status).toBe(201);
    expect(tunai.body.data.transaction.paidAmount).toBe(20000);

    const qris = await request(app).post('/api/v1/transactions').set(auth(kasir))
      .send({ clientId: 'test-paid-0002', items: [{ productId: product.id, qty: 1 }], paymentMethod: 'QRIS', paidAmount: 20000 });
    expect(qris.body.data.transaction.paidAmount).toBeNull();

    const kurang = await request(app).post('/api/v1/transactions').set(auth(kasir))
      .send({ clientId: 'test-paid-0003', items: [{ productId: product.id, qty: 1 }], paymentMethod: 'TUNAI', paidAmount: 5000 });
    expect(kurang.body.data.transaction.paidAmount).toBeNull();

    const list = await request(app).get(`/api/v1/transactions?from=${today}&to=${today}&q=`).set(auth(owner));
    expect(list.body.data.transactions.find((t) => t.id === tunai.body.data.transaction.id).paidAmount).toBe(20000);
  });

  it('pengaturan struk: bawaan terisi, pemilik bisa ubah, kasir hanya baca', async () => {
    await prisma.setting.deleteMany({ where: { key: 'receipt' } });
    const awal = await request(app).get('/api/v1/settings/receipt').set(auth(kasir));
    expect(awal.status).toBe(200);
    expect(awal.body.data.receipt.storeName).toBe('Coffee Service');

    const ubah = await request(app).put('/api/v1/settings/receipt').set(auth(owner))
      .send({ storeName: 'Coffee Service Cees', address: 'Jl. Contoh No. 1', phone: '', footer: 'Sampai jumpa!', showLogo: false, logo: 'data:image/png;base64,iVBORw0KGgo=' });
    expect(ubah.status).toBe(200);
    const baca = await request(app).get('/api/v1/settings/receipt').set(auth(kasir));
    expect(baca.body.data.receipt).toMatchObject({ storeName: 'Coffee Service Cees', footer: 'Sampai jumpa!', showLogo: false, logo: 'data:image/png;base64,iVBORw0KGgo=' });

    expect((await request(app).put('/api/v1/settings/receipt').set(auth(kasir)).send({ storeName: 'X Toko' })).status).toBe(403);
    expect((await request(app).put('/api/v1/settings/receipt').set(auth(owner)).send({ storeName: '' })).status).toBe(422);
  });

  it('kategori kosong bisa dihapus', async () => {
    const add = await request(app).post('/api/v1/categories').set(auth(owner)).send({ name: 'test-Kosong', color: '#123456' });
    const del = await request(app).delete(`/api/v1/categories/${add.body.data.category.id}`).set(auth(owner));
    expect(del.status).toBe(200);
  });

  it('kasir tidak boleh akses rekap periode / export (403)', async () => {
    expect((await request(app).get(`/api/v1/reports/summary?from=${today}&to=${today}`).set(auth(kasir))).status).toBe(403);
    expect((await request(app).get(`/api/v1/exports?from=${today}&to=${today}`).set(auth(kasir))).status).toBe(403);
  });

  it('summary 5 hari: total bucket = total keseluruhan', async () => {
    const res = await request(app).get(`/api/v1/reports/summary?from=${today.slice(0, 7)}-01&to=${today}&groupBy=5day`).set(auth(owner));
    expect(res.status).toBe(200);
    const { buckets, totals } = res.body.data;
    expect(buckets.reduce((s, b) => s + b.net, 0)).toBe(totals.net);
  });

  it('void transaksi -> tidak dihitung di rekap', async () => {
    const trx = await prisma.transaction.findUnique({ where: { clientId: 'test-idem-0001' } });
    const before = (await request(app).get(`/api/v1/reports/daily?date=${today}`).set(auth(owner))).body.data.totals.sales;
    const res = await request(app).patch(`/api/v1/transactions/${trx.id}/void`).set(auth(kasir)).send({ reason: 'Salah input' });
    expect(res.status).toBe(200);
    const after = (await request(app).get(`/api/v1/reports/daily?date=${today}`).set(auth(owner))).body.data.totals.sales;
    expect(before - after).toBe(54000);
  });

  it('export xlsx berisi sheet yang dipilih', async () => {
    const res = await request(app).get(`/api/v1/exports?from=${today}&to=${today}&format=xlsx&include=harian,kas`)
      .set(auth(owner)).buffer(true).parse((r, cb) => { const d = []; r.on('data', (c) => d.push(c)); r.on('end', () => cb(null, Buffer.concat(d))); });
    expect(res.status).toBe(200);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(res.body);
    expect(wb.worksheets.map((w) => w.name)).toEqual(['Ringkasan', 'Rekap Harian', 'Pemasukan & Pengeluaran']);
  });

  it('export csv lebih dari 1 isi data ditolak 422', async () => {
    const res = await request(app).get(`/api/v1/exports?from=${today}&to=${today}&format=csv&include=harian,kas`).set(auth(owner));
    expect(res.status).toBe(422);
  });

  it('AI insight selalu 200 (available=false bila AI service mati)', async () => {
    const res = await request(app).post('/api/v1/ai/insight').set(auth(owner)).send({ from: today, to: today });
    expect(res.status).toBe(200);
    expect(typeof res.body.data.available).toBe('boolean');
  });
});

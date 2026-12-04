// Mengubah logo unggahan pemilik menjadi PNG hitam-putih kecil untuk printer thermal.
// Printer thermal hanya mencetak titik hitam, jadi warna & abu-abu diubah ke hitam/putih
// di sini (bukan oleh printer) supaya hasilnya bisa dilihat dulu di pratinjau.

const MAX_INPUT_MB = 5;
const WORK_EDGE = 600; // sisi terpanjang saat mencari batas logo
// Logo dicetak paling besar 28 x 18 mm. Printer 58 mm = 8 titik/mm, dibuat 2x agar tajam di layar.
const OUT_W = 28 * 8 * 2;
const OUT_H = 18 * 8 * 2;

export const DEFAULT_THRESHOLD = 160;

export function loadImageFile(file) {
  if (!file) return Promise.reject(new Error('Tidak ada file yang dipilih.'));
  if (!/^image\/(jpeg|jpg|png|webp)$/i.test(file.type)) {
    return Promise.reject(new Error('Pilih file logo JPG, PNG, atau WebP.'));
  }
  if (file.size > MAX_INPUT_MB * 1024 * 1024) {
    return Promise.reject(new Error(`File logo terlalu besar. Maksimal ${MAX_INPUT_MB} MB.`));
  }
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('File ini tidak bisa dibaca sebagai gambar.')); };
    img.src = url;
  });
}

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#fff'; // latar transparan jadi putih (kertas)
  ctx.fillRect(0, 0, w, h);
  return [c, ctx];
}

/** Piksel lebih gelap dari `threshold` jadi hitam, sisanya putih. */
function toBlackWhite(ctx, w, h, threshold) {
  const data = ctx.getImageData(0, 0, w, h);
  const px = data.data;
  for (let i = 0; i < px.length; i += 4) {
    const lum = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
    const v = lum < threshold ? 0 : 255;
    px[i] = px[i + 1] = px[i + 2] = v;
    px[i + 3] = 255;
  }
  ctx.putImageData(data, 0, 0);
  return px;
}

/**
 * @param {HTMLImageElement} img
 * @param {number} threshold 0–255; makin besar makin banyak bagian yang jadi hitam (logo lebih tebal)
 * @returns {string} data URL PNG hitam-putih
 */
export function logoToPng(img, threshold = DEFAULT_THRESHOLD) {
  const scale = Math.min(1, WORK_EDGE / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));
  const [work, wctx] = canvas(w, h);
  wctx.drawImage(img, 0, 0, w, h);
  const px = toBlackWhite(wctx, w, h, threshold);

  // Potong tepi putih supaya logo memakai seluruh ruang yang tersedia.
  let x0 = w; let y0 = h; let x1 = -1; let y1 = -1;
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      if (px[(y * w + x) * 4] === 0) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < 0) throw new Error('Logo terlalu terang sehingga tidak ada yang tercetak. Geser "Ketebalan" ke kanan atau pakai logo yang lebih gelap.');
  const cw = x1 - x0 + 1;
  const ch = y1 - y0 + 1;

  const fit = Math.min(OUT_W / cw, OUT_H / ch, 4);
  const ow = Math.max(1, Math.round(cw * fit));
  const oh = Math.max(1, Math.round(ch * fit));
  const [out, octx] = canvas(ow, oh);
  octx.drawImage(work, x0, y0, cw, ch, 0, 0, ow, oh);
  toBlackWhite(octx, ow, oh, 128); // tepi hasil perbesaran kembali jadi hitam/putih tegas
  return out.toDataURL('image/png');
}

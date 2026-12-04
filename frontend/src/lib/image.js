// Mengubah file foto dari galeri/kamera menjadi data URL yang cukup kecil untuk
// disimpan di database. Dilakukan di browser supaya foto 4 MB dari kamera HP
// tidak perlu dikirim utuh — gambar diperkecil dulu, baru diunggah.

import { API_URL } from './api';

const MAX_INPUT_MB = 12;
const MAX_EDGE = 900; // piksel sisi terpanjang
const QUALITY = 0.82;

export function imageUrlFor(product) {
  if (!product?.hasImage) return null;
  const v = product.imageVersion ? new Date(product.imageVersion).getTime() : '';
  return `${API_URL}/api/v1/products/${product.id}/image${v ? `?v=${v}` : ''}`;
}

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('File ini tidak bisa dibaca sebagai gambar.')); };
    img.src = url;
  });
}

/**
 * @returns {Promise<string>} data URL JPEG siap dikirim ke API
 */
export async function fileToDataUrl(file) {
  if (!file) throw new Error('Tidak ada file yang dipilih.');
  if (!/^image\/(jpeg|jpg|png|webp)$/i.test(file.type)) {
    throw new Error('Pilih file JPG, PNG, atau WebP.');
  }
  if (file.size > MAX_INPUT_MB * 1024 * 1024) {
    throw new Error(`Foto terlalu besar. Maksimal ${MAX_INPUT_MB} MB sebelum diperkecil.`);
  }

  const img = await loadImage(file);
  const scale = Math.min(1, MAX_EDGE / Math.max(img.width, img.height));
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  // Latar putih: PNG transparan tidak jadi hitam saat diubah ke JPEG
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  let quality = QUALITY;
  let dataUrl = canvas.toDataURL('image/jpeg', quality);
  // Turunkan kualitas bertahap bila masih di atas batas server (500 KB)
  while (dataUrl.length * 0.75 > 500 * 1024 && quality > 0.4) {
    quality -= 0.12;
    dataUrl = canvas.toDataURL('image/jpeg', quality);
  }
  if (dataUrl.length * 0.75 > 500 * 1024) {
    throw new Error('Foto masih terlalu besar setelah diperkecil. Coba foto lain.');
  }
  return dataUrl;
}

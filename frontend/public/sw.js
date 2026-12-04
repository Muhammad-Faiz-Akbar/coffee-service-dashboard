// Service worker Coffee Service: membuat aplikasi bisa dipasang dan tampilannya tetap
// terbuka saat sinyal putus. Hanya file aplikasi (HTML/JS/CSS/ikon) yang disimpan.
// Data dari API (domain lain) TIDAK pernah disimpan di sini, jadi angka penjualan
// selalu diambil langsung dari server. Transaksi saat offline ditangani antrean di aplikasi.
const VERSION = 'cs-v2';
const SHELL = ['/', '/index.html', '/manifest.webmanifest', '/favicon.svg', '/icons/icon-192.png', '/icons/icon-512.png', '/receipt-logo.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const put = (req, res) => {
  if (res && res.ok && res.type === 'basic') {
    const copy = res.clone();
    caches.open(VERSION).then((c) => c.put(req, copy));
  }
  return res;
};

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  // Halaman: ambil versi terbaru dari jaringan; bila offline pakai index.html tersimpan.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => put('/index.html', res))
        .catch(() => caches.match('/index.html')),
    );
    return;
  }

  // File build ber-hash (/assets/…) tidak pernah berubah isinya: pakai yang tersimpan dulu.
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(caches.match(request).then((hit) => hit || fetch(request).then((res) => put(request, res))));
    return;
  }

  // Ikon & file statis lain: tampilkan yang tersimpan, perbarui di latar belakang.
  event.respondWith(
    caches.match(request).then((hit) => {
      const net = fetch(request).then((res) => put(request, res)).catch(() => hit);
      return hit || net;
    }),
  );
});

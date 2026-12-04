// Cetak struk lewat dialog cetak browser. Di Android, dialog ini diteruskan oleh
// aplikasi print service (mis. RawBT) ke printer thermal Bluetooth.
// Hanya struk yang ikut tercetak: elemen lain disembunyikan saat media print.
import { useState } from 'react';
import { RECEIPT_LOGO_URL, logoSrc } from './receipt';

const ROOT_ID = 'receipt-print-root';
const PAGE_STYLE_ID = 'receipt-page-style';
const PX_PER_MM = 96 / 25.4;
const AUTO_KEY = 'cs_autoprint';

const escapeHtml = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// Muat logo bawaan lebih awal supaya sudah ada di cache saat kasir mencetak.
if (typeof Image !== 'undefined') new Image().src = RECEIPT_LOGO_URL;

export function receiptHtml(lines) {
  const body = lines
    .map((l) => (l.logo
      ? `<img class="receipt-logo" src="${logoSrc(l.logo)}" alt="Logo toko">`
      : `<div class="receipt-line${l.bold ? ' receipt-bold' : ''}">${escapeHtml(l.text) || '&nbsp;'}</div>`))
    .join('');
  return `<div class="receipt-paper">${body}</div>`;
}

function rootEl() {
  let el = document.getElementById(ROOT_ID);
  if (!el) {
    el = document.createElement('div');
    el.id = ROOT_ID;
    el.setAttribute('aria-hidden', 'true');
    document.body.appendChild(el);
  }
  return el;
}

const imagesReady = (el) => Promise.all([...el.querySelectorAll('img')].map((img) => (
  img.complete ? null : new Promise((resolve) => { img.onload = resolve; img.onerror = resolve; })
)));

/** Cetak daftar baris struk dari lib/receipt.js */
export async function printReceipt(lines) {
  const el = rootEl();
  el.innerHTML = receiptHtml(lines);
  await imagesReady(el); // logo harus sudah termuat sebelum diukur & dicetak

  // Tinggi halaman disesuaikan panjang struk, supaya kertas roll tidak terbuang.
  el.classList.add('receipt-measure');
  const heightMm = Math.ceil(el.getBoundingClientRect().height / PX_PER_MM) + 4;
  el.classList.remove('receipt-measure');
  let pageStyle = document.getElementById(PAGE_STYLE_ID);
  if (!pageStyle) {
    pageStyle = document.createElement('style');
    pageStyle.id = PAGE_STYLE_ID;
    document.head.appendChild(pageStyle);
  }
  pageStyle.textContent = `@media print { @page { size: 58mm ${Math.max(heightMm, 40)}mm; margin: 0; } }`;

  const html = document.documentElement;
  html.classList.add('printing-receipt');
  const done = () => {
    html.classList.remove('printing-receipt');
    window.removeEventListener('afterprint', done);
  };
  window.addEventListener('afterprint', done);
  window.print();
}

/** Sakelar "langsung cetak setelah simpan", disimpan per perangkat. */
export function useAutoPrint() {
  const [on, setOn] = useState(() => {
    try { return localStorage.getItem(AUTO_KEY) === '1'; } catch { return false; }
  });
  const update = (value) => {
    setOn(value);
    try { localStorage.setItem(AUTO_KEY, value ? '1' : '0'); } catch { /* abaikan */ }
  };
  return [on, update];
}

import { useState } from 'react';
import { Link } from 'react-router';
import { Printer, Settings2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useReceiptSettings } from '../lib/queries';
import { RECEIPT_DEFAULTS, buildReceipt } from '../lib/receipt';
import { printReceipt, receiptHtml } from '../lib/printReceipt';
import { Button, Field, Modal } from './ui';

/** Pratinjau struk sebelum cetak. Kasir boleh menambah isian; isian tidak disimpan ke server. */
export function ReceiptPreview({ lines }) {
  // receiptHtml meng-escape semua teks, jadi aman dirender sebagai HTML.
  return <div className="receipt-preview overflow-x-auto rounded-xl bg-stone-100 p-3" dangerouslySetInnerHTML={{ __html: receiptHtml(lines) }} />;
}

export function useReceiptStore() {
  const q = useReceiptSettings();
  return { ...RECEIPT_DEFAULTS, ...(q.data || {}) };
}

export default function ReceiptDialog({ trx, onClose }) {
  const { isOwner } = useAuth();
  const store = useReceiptStore();
  const [extra, setExtra] = useState({ customer: '', table: '', note: '' });
  if (!trx) return null;
  const lines = buildReceipt(trx, store, extra);
  const set = (k) => (e) => setExtra((x) => ({ ...x, [k]: e.target.value }));

  return (
    <Modal open onClose={onClose} title="Cetak struk" size="lg">
      <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
        <div className="space-y-3">
          <p className="text-sm text-stone-600">Struk sudah terisi otomatis. Tambahkan isian bila perlu, lalu cetak.</p>
          <Field label="Nama pelanggan (opsional)">
            <input className="input" value={extra.customer} onChange={set('customer')} maxLength={24} placeholder="mis. Andi" />
          </Field>
          <Field label="Nomor meja (opsional)">
            <input className="input" value={extra.table} onChange={set('table')} maxLength={10} placeholder="mis. 5" />
          </Field>
          <Field label="Catatan tambahan (opsional)">
            <input className="input" value={extra.note} onChange={set('note')} maxLength={80} placeholder="mis. Pesanan dibungkus" />
          </Field>
          {isOwner && (
            <Link to="/struk" onClick={onClose} className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 hover:underline">
              <Settings2 className="size-4" /> Ubah nama toko, alamat & teks bawah
            </Link>
          )}
        </div>
        <ReceiptPreview lines={lines} />
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>Tutup</Button>
        <Button icon={Printer} onClick={() => printReceipt(lines)}>Cetak</Button>
      </div>
    </Modal>
  );
}

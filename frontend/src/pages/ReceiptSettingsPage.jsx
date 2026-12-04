import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Printer, Save } from 'lucide-react';
import { api, errorMessage, fieldErrors } from '../lib/api';
import { useReceiptSettings } from '../lib/queries';
import { RECEIPT_DEFAULTS, SAMPLE_TRANSACTION, buildReceipt } from '../lib/receipt';
import { printReceipt } from '../lib/printReceipt';
import { ReceiptPreview } from '../components/ReceiptDialog';
import { Button, Card, ErrorState, Field, PageHeader, Skeleton, cx } from '../components/ui';

function SettingsForm({ initial }) {
  const qc = useQueryClient();
  const [form, setForm] = useState({ ...RECEIPT_DEFAULTS, ...initial });
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const mut = useMutation({
    mutationFn: (body) => api.put('/settings/receipt', body),
    onSuccess: (res) => {
      toast.success(res.data.message);
      qc.setQueryData(['settings', 'receipt'], res.data.data.receipt);
      try { localStorage.setItem('cs_receipt_settings_v1', JSON.stringify(res.data.data.receipt)); } catch { /* abaikan */ }
    },
    onError: (err) => toast.error(errorMessage(err)),
  });
  const errors = fieldErrors(mut.error);
  const sample = buildReceipt(SAMPLE_TRANSACTION, form, { table: '3' });

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_auto]">
      <Card className="p-5">
        <form
          className="space-y-4"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            if (form.storeName.trim().length < 2) return toast.error('Nama toko minimal 2 karakter.');
            mut.mutate({ ...form, storeName: form.storeName.trim() });
          }}
        >
          <Field label="Nama toko" error={errors.storeName} hint="Dicetak tebal di bagian atas. Maks 32 karakter.">
            <input className={cx('input', errors.storeName && 'input-error')} value={form.storeName} onChange={set('storeName')} maxLength={32} />
          </Field>
          <Field label="Alamat" error={errors.address}>
            <input className="input" value={form.address} onChange={set('address')} maxLength={120} placeholder="mis. Jl. T. Nyak Arief No. 1, Banda Aceh" />
          </Field>
          <Field label="Kontak (opsional)" error={errors.phone} hint="Mis. nomor WhatsApp atau akun Instagram toko.">
            <input className="input" value={form.phone} onChange={set('phone')} maxLength={32} placeholder="mis. IG @coffeeservice" />
          </Field>
          <Field label="Teks bawah" error={errors.footer}>
            <textarea className="input min-h-20" value={form.footer} onChange={set('footer')} maxLength={160} />
          </Field>
          <label className="flex items-center gap-2 text-sm font-medium">
            <input type="checkbox" className="size-4 accent-brand-700" checked={form.showCashier} onChange={(e) => setForm((f) => ({ ...f, showCashier: e.target.checked }))} />
            Tampilkan nama kasir di struk
          </label>
          <div className="flex flex-wrap gap-2 pt-1">
            <Button type="submit" icon={Save} loading={mut.isPending}>Simpan pengaturan</Button>
            <Button type="button" variant="secondary" icon={Printer} onClick={() => printReceipt(sample)}>Cetak uji</Button>
          </div>
          <p className="text-xs text-stone-500">
            "Cetak uji" mencetak struk contoh, berguna untuk mencoba printer pertama kali. Pengaturan berlaku untuk semua HP kasir.
          </p>
        </form>
      </Card>
      <div>
        <div className="label mb-2">Pratinjau (struk contoh)</div>
        <ReceiptPreview lines={sample} />
      </div>
    </div>
  );
}

export default function ReceiptSettingsPage() {
  const q = useReceiptSettings();
  return (
    <div>
      <PageHeader title="Pengaturan Struk" subtitle="Kepala & kaki struk yang dicetak kasir ke printer thermal 58 mm." />
      {q.isError && !q.data ? (
        <Card><ErrorState message={errorMessage(q.error)} onRetry={q.refetch} /></Card>
      ) : q.isPending && !q.data ? (
        <Card className="space-y-3 p-5">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-10" />)}</Card>
      ) : (
        // key: form diisi ulang setelah data server tiba (bukan placeholder dari cache)
        <SettingsForm key={q.isPlaceholderData ? 'cache' : 'server'} initial={q.data} />
      )}
    </div>
  );
}

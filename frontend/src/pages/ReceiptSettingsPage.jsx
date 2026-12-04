import { useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ImageUp, Printer, RotateCcw, Save } from 'lucide-react';
import { api, errorMessage, fieldErrors } from '../lib/api';
import { useReceiptSettings } from '../lib/queries';
import { RECEIPT_DEFAULTS, SAMPLE_TRANSACTION, buildReceipt, logoSrc } from '../lib/receipt';
import { DEFAULT_THRESHOLD, loadImageFile, logoToPng } from '../lib/receiptLogo';
import { printReceipt } from '../lib/printReceipt';
import { ReceiptPreview } from '../components/ReceiptDialog';
import { Button, Card, ErrorState, Field, PageHeader, Skeleton, cx } from '../components/ui';

/** Logo struk: pemilik bisa mengganti logo; hasilnya otomatis hitam-putih untuk printer thermal. */
function LogoField({ form, setForm }) {
  const fileRef = useRef(null);
  const [source, setSource] = useState(null); // gambar asli yang baru dipilih, untuk atur ketebalan
  const [threshold, setThreshold] = useState(DEFAULT_THRESHOLD);

  const apply = (img, t) => {
    try {
      const logo = logoToPng(img, t);
      setForm((f) => ({ ...f, logo, showLogo: true }));
    } catch (err) {
      toast.error(err.message);
    }
  };
  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // file yang sama bisa dipilih lagi
    if (!file) return;
    try {
      const img = await loadImageFile(file);
      setSource(img);
      setThreshold(DEFAULT_THRESHOLD);
      apply(img, DEFAULT_THRESHOLD);
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <fieldset className="space-y-3 rounded-xl border border-stone-200 p-4">
      <legend className="label px-1">Logo struk</legend>
      <label className="flex items-center gap-2 text-sm font-medium">
        <input type="checkbox" className="size-4 accent-brand-700" checked={form.showLogo} onChange={(e) => setForm((f) => ({ ...f, showLogo: e.target.checked }))} />
        Cetak logo di bagian atas struk
      </label>
      {form.showLogo ? (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <div className="grid h-20 w-28 shrink-0 place-items-center rounded-lg border border-stone-200 bg-white p-2">
              <img src={logoSrc(form.logo)} alt="Logo struk saat ini" className="max-h-16 max-w-24 object-contain" />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="secondary" size="sm" icon={ImageUp} onClick={() => fileRef.current?.click()}>Ganti logo</Button>
              {form.logo && (
                <Button type="button" variant="ghost" size="sm" icon={RotateCcw} onClick={() => { setSource(null); setForm((f) => ({ ...f, logo: null })); }}>
                  Pakai logo bawaan
                </Button>
              )}
            </div>
            <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={onFile} />
          </div>
          {source && form.logo && (
            <label className="block text-sm text-stone-600">
              Ketebalan hitam
              <input
                type="range" min={60} max={230} step={10} value={threshold}
                onChange={(e) => { const t = Number(e.target.value); setThreshold(t); apply(source, t); }}
                className="mt-1 w-full accent-brand-700"
              />
            </label>
          )}
          <p className="text-xs text-stone-500">
            Logo diubah otomatis jadi hitam-putih karena printer thermal hanya mencetak hitam. Paling bagus memakai logo
            berlatar putih atau transparan. Tekan <b>Simpan pengaturan</b> agar logo baru dipakai di semua HP kasir.
          </p>
        </>
      ) : (
        <p className="text-xs text-stone-500">Tanpa logo, nama toko dicetak sebagai teks tebal di bagian atas.</p>
      )}
    </fieldset>
  );
}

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
  const sample = buildReceipt(SAMPLE_TRANSACTION, form, { customer: 'Andi' });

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
          <Field label="Nama toko" error={errors.storeName} hint="Dicetak bila logo dimatikan. Maks 32 karakter.">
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
          <LogoField form={form} setForm={setForm} />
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

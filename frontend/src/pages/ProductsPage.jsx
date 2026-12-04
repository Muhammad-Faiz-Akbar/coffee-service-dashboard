import { useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Coffee, ImagePlus, Pencil, Plus, Trash2 } from 'lucide-react';
import { api, errorMessage, fieldErrors } from '../lib/api';
import { num, parseNumber, rupiah } from '../lib/format';
import { useProducts } from '../lib/queries';
import { fileToDataUrl, imageUrlFor } from '../lib/image';
import {
  Button, CategoryTag, Card, EmptyState, ErrorState, Field, Modal, PageHeader, Skeleton, cx,
} from '../components/ui';
import CategorySelect from '../components/CategorySelect';

const EMPTY = { name: '', categoryId: null, price: '', hpp: '', isActive: true, sortOrder: 0 };

function ProductForm({ initial, onSubmit, submitting, serverErrors, photoPreview, onPickPhoto, onRemovePhoto, picking }) {
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState({});
  const fileRef = useRef(null);
  const all = { ...serverErrors, ...errors };
  const price = parseNumber(form.price);
  const hpp = parseNumber(form.hpp);
  const margin = price > 0 ? Math.round(((price - hpp) / price) * 100) : 0;

  const submit = (e) => {
    e.preventDefault();
    const err = {};
    if (form.name.trim().length < 2) err.name = 'Nama menu minimal 2 karakter';
    if (!form.categoryId) err.categoryId = 'Pilih kategori';
    if (price <= 0) err.price = 'Harga jual wajib diisi';
    if (hpp > price) err.hpp = 'HPP lebih besar dari harga jual — periksa lagi';
    setErrors(err);
    if (err.name || err.price || err.categoryId) return;
    const { name, categoryId, isActive, sortOrder } = form;
    onSubmit({ name: name.trim(), categoryId, price, hpp, isActive, sortOrder });
  };

  return (
    <form id="product-form" onSubmit={submit} className="space-y-4" noValidate>
      <Field label="Nama menu" error={all.name}>
        <input className={cx('input', all.name && 'input-error')} value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="mis. Ice Aren Latte" />
      </Field>
      <Field label="Kategori" error={all.categoryId} hint="Tambah atau ubah kategori (nama & warna tag) dari daftar ini.">
        <CategorySelect
          value={form.categoryId}
          onChange={(categoryId) => setForm((f) => ({ ...f, categoryId }))}
          invalid={Boolean(all.categoryId)}
        />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Harga jual (Rp)" error={all.price}>
          <input inputMode="numeric" className={cx('input tabular', all.price && 'input-error')} value={form.price === '' ? '' : num(price)} onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))} placeholder="18.000" />
        </Field>
        <Field label="HPP per cup (Rp)" error={all.hpp} hint="Biaya bahan per cup">
          <input inputMode="numeric" className={cx('input tabular', all.hpp && 'input-error')} value={form.hpp === '' ? '' : num(hpp)} onChange={(e) => setForm((f) => ({ ...f, hpp: e.target.value }))} placeholder="7.000" />
        </Field>
      </div>
      {price > 0 && <p className="text-sm text-stone-600">Laba kotor per cup: <b className="tabular">{rupiah(price - hpp)}</b> ({margin}%)</p>}

      <Field label="Foto menu (opsional)" hint="Tampil di halaman kasir. JPG/PNG/WebP, otomatis diperkecil. Maks 500 KB setelah diperkecil.">
        <div className="flex items-center gap-3">
          {photoPreview ? (
            <img src={photoPreview} alt="Pratinjau foto menu" className="size-20 rounded-xl border border-stone-200 object-cover" />
          ) : (
            <div className="grid size-20 place-items-center rounded-xl border border-dashed border-stone-300 text-stone-400">
              <ImagePlus className="size-6" />
            </div>
          )}
          <div className="flex flex-col gap-1.5">
            <Button type="button" variant="secondary" size="sm" icon={ImagePlus} loading={picking} onClick={() => fileRef.current?.click()}>
              {photoPreview ? 'Ganti foto' : 'Pilih foto'}
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => { onPickPhoto(e.target.files?.[0]); e.target.value = ''; }}
            />
            {photoPreview && (
              <Button type="button" variant="ghost" size="sm" icon={Trash2} onClick={onRemovePhoto}>Hapus foto</Button>
            )}
          </div>
        </div>
      </Field>
      <label className="flex items-center gap-2 text-sm font-medium">
        <input type="checkbox" className="size-4 accent-brand-700" checked={form.isActive} onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))} />
        Tampilkan di halaman kasir (aktif)
      </label>
      <Button type="submit" className="w-full" loading={submitting}>Simpan menu</Button>
    </form>
  );
}

export default function ProductsPage() {
  const qc = useQueryClient();
  const q = useProducts(true);
  const [editing, setEditing] = useState(null); // null | 'new' | product
  const [photoPreview, setPhotoPreview] = useState(null); // data URL baru atau URL foto lama
  const [pendingPhoto, setPendingPhoto] = useState(null); // data URL yang belum diunggah
  const [dropPhoto, setDropPhoto] = useState(false); // foto lama ditandai hapus
  const [picking, setPicking] = useState(false);

  const openEditor = (target) => {
    mut.reset();
    setPendingPhoto(null);
    setDropPhoto(false);
    setPhotoPreview(target === 'new' ? null : imageUrlFor(target));
    setEditing(target);
  };

  const pickPhoto = async (file) => {
    if (!file) return;
    setPicking(true);
    try {
      const dataUrl = await fileToDataUrl(file);
      setPendingPhoto(dataUrl);
      setPhotoPreview(dataUrl);
      setDropPhoto(false);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setPicking(false);
    }
  };

  const removePhoto = () => {
    setPendingPhoto(null);
    setPhotoPreview(null);
    setDropPhoto(Boolean(editing && editing !== 'new' && editing.hasImage));
  };

  const mut = useMutation({
    mutationFn: (values) => (editing === 'new' ? api.post('/products', values) : api.put(`/products/${editing.id}`, values)),
    onSuccess: async (res) => {
      // Foto diunggah setelah menu tersimpan, karena butuh id menu (menu baru belum punya).
      const id = res.data.data.product.id;
      try {
        if (pendingPhoto) await api.post(`/products/${id}/image`, { dataUrl: pendingPhoto });
        else if (dropPhoto) await api.delete(`/products/${id}/image`);
        toast.success(res.data.message);
      } catch (err) {
        toast.error(`Menu tersimpan, tetapi foto gagal diunggah: ${errorMessage(err)}`);
      }
      qc.invalidateQueries({ queryKey: ['products'] });
      qc.invalidateQueries({ queryKey: ['categories'] }); // jumlah menu per kategori
      setEditing(null);
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const toggleMut = useMutation({
    mutationFn: (p) => api.put(`/products/${p.id}`, { name: p.name, categoryId: p.categoryId, price: p.price, hpp: p.hpp, isActive: !p.isActive, sortOrder: p.sortOrder }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['products'] }),
    onError: (err) => toast.error(errorMessage(err)),
  });

  const products = q.data || [];

  return (
    <div>
      <PageHeader title="Menu & Harga" subtitle="Harga & HPP dipakai untuk menghitung pendapatan dan laba kotor. Perubahan harga tidak mengubah transaksi lama.">
        <Button icon={Plus} onClick={() => openEditor('new')}>Tambah menu</Button>
      </PageHeader>

      <Card className="overflow-hidden">
        {q.isError ? <ErrorState message={errorMessage(q.error)} onRetry={q.refetch} /> : q.isLoading ? (
          <div className="space-y-2 p-5">{[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-10" />)}</div>
        ) : !products.length ? (
          <EmptyState icon={Coffee} title="Belum ada menu" action={<Button icon={Plus} onClick={() => openEditor('new')}>Tambah menu</Button>} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px]">
              <thead className="border-b border-stone-100 bg-stone-50">
                <tr>
                  <th className="th">Menu</th><th className="th">Kategori</th><th className="th text-right">Harga jual</th>
                  <th className="th text-right">HPP</th><th className="th text-right">Laba / cup</th><th className="th">Status</th><th className="th w-12" />
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {products.map((p) => (
                  <tr key={p.id} className={cx(!p.isActive && 'bg-stone-50/70 text-stone-400')}>
                    <td className="td font-semibold">
                      <div className="flex items-center gap-2.5">
                        {p.hasImage ? (
                          <img src={imageUrlFor(p)} alt="" className="size-9 shrink-0 rounded-lg border border-stone-200 object-cover" loading="lazy" />
                        ) : (
                          <div className="grid size-9 shrink-0 place-items-center rounded-lg border border-dashed border-stone-200 text-stone-300"><ImagePlus className="size-4" /></div>
                        )}
                        <span>{p.name}</span>
                      </div>
                    </td>
                    <td className="td"><CategoryTag category={p.category} /></td>
                    <td className="td tabular text-right">{rupiah(p.price)}</td>
                    <td className="td tabular text-right text-stone-500">{rupiah(p.hpp)}</td>
                    <td className="td tabular text-right font-semibold">{rupiah(p.price - p.hpp)}</td>
                    <td className="td">
                      <button type="button" onClick={() => toggleMut.mutate(p)} className={cx('rounded-full px-2.5 py-1 text-xs font-semibold', p.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-stone-200 text-stone-600')}>
                        {p.isActive ? 'Aktif' : 'Nonaktif'}
                      </button>
                    </td>
                    <td className="td"><Button variant="ghost" size="icon" onClick={() => openEditor(p)} aria-label={`Ubah ${p.name}`}><Pencil className="size-4" /></Button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title={editing === 'new' ? 'Tambah menu' : 'Ubah menu'}>
        {editing && (
          <ProductForm
            initial={editing === 'new' ? EMPTY : { ...editing, price: String(editing.price), hpp: String(editing.hpp) }}
            onSubmit={(v) => mut.mutate(v)}
            submitting={mut.isPending}
            serverErrors={fieldErrors(mut.error)}
            photoPreview={photoPreview}
            onPickPhoto={pickPhoto}
            onRemovePhoto={removePhoto}
            picking={picking}
          />
        )}
      </Modal>
    </div>
  );
}

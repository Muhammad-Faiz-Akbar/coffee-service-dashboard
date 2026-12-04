import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Check, ChevronDown, Pencil, Plus, Trash2 } from 'lucide-react';
import { api, errorMessage, fieldErrors } from '../lib/api';
import { useCategories } from '../lib/queries';
import { DEFAULT_COLOR, HEX_COLOR, PRESET_COLORS } from '../lib/categories';
import { Button, CategoryTag, Field, Modal, cx } from './ui';

/**
 * Dropdown kategori untuk form menu (pemilik).
 * Tiap kategori punya tombol ubah; "Tambah kategori" ada di paling bawah.
 * Keduanya membuka pop-up konfigurasi nama + warna.
 */
export default function CategorySelect({ value, onChange, invalid }) {
  const q = useCategories();
  const categories = q.data || [];
  const selected = categories.find((c) => c.id === value);
  const [open, setOpen] = useState(false);
  const [dialog, setDialog] = useState(null); // null | 'new' | kategori
  const rootRef = useRef(null);
  const listId = useId();

  // Tutup saat klik di luar.
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (!rootRef.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  const openDialog = (target) => {
    setOpen(false);
    setDialog(target);
  };

  return (
    <div
      ref={rootRef}
      className="relative"
      onKeyDown={(e) => {
        // Escape menutup dropdown saja, bukan form menu di belakangnya.
        if (e.key === 'Escape' && open) { e.stopPropagation(); setOpen(false); }
      }}
    >
      <button
        type="button"
        className={cx('input flex items-center justify-between gap-2 text-left', invalid && 'input-error')}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((o) => !o)}
      >
        {selected ? <CategoryTag category={selected} /> : (
          <span className="text-stone-400">{q.isLoading ? 'Memuat kategori…' : 'Pilih kategori'}</span>
        )}
        <ChevronDown className={cx('size-4 shrink-0 text-stone-500 transition', open && 'rotate-180')} />
      </button>

      {open && (
        <div className="absolute inset-x-0 top-full z-20 mt-1 overflow-hidden rounded-xl border border-stone-200 bg-white shadow-lg">
          <ul id={listId} role="listbox" aria-label="Kategori" className="max-h-64 overflow-y-auto py-1">
            {q.isError && <li className="px-3 py-2 text-sm text-red-600">{errorMessage(q.error)}</li>}
            {!q.isLoading && !q.isError && !categories.length && (
              <li className="px-3 py-2 text-sm text-stone-500">Belum ada kategori.</li>
            )}
            {categories.map((c) => (
              <li key={c.id} role="option" aria-selected={c.id === value} className="flex items-center gap-1 px-1">
                <button
                  type="button"
                  className="flex min-w-0 flex-1 items-center gap-2 rounded-lg px-2 py-2 text-left hover:bg-stone-50"
                  onClick={() => { onChange(c.id); setOpen(false); }}
                >
                  <CategoryTag category={c} />
                  <span className="shrink-0 text-xs text-stone-400">{c.productCount} menu</span>
                  {c.id === value && <Check className="ml-auto size-4 shrink-0 text-brand-700" />}
                </button>
                <button
                  type="button"
                  className="rounded-lg p-2 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
                  aria-label={`Ubah kategori ${c.name}`}
                  onClick={() => openDialog(c)}
                >
                  <Pencil className="size-4" />
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            className="flex w-full items-center gap-2 border-t border-stone-100 px-3 py-2.5 text-sm font-semibold text-brand-700 hover:bg-brand-50"
            onClick={() => openDialog('new')}
          >
            <Plus className="size-4" /> Tambah kategori
          </button>
        </div>
      )}

      {/* Portal: pop-up ini berada di luar <form> menu, jadi submit-nya tidak bercampur. */}
      {dialog && createPortal(
        <CategoryDialog
          target={dialog}
          onClose={() => setDialog(null)}
          onSaved={(cat) => { if (dialog === 'new') onChange(cat.id); setDialog(null); }}
          onDeleted={(id) => { if (id === value) onChange(null); setDialog(null); }}
        />,
        document.body,
      )}
    </div>
  );
}

function CategoryDialog({ target, onClose, onSaved, onDeleted }) {
  const qc = useQueryClient();
  const isNew = target === 'new';
  const [name, setName] = useState(isNew ? '' : target.name);
  const [color, setColor] = useState(isNew ? DEFAULT_COLOR : target.color);
  const [localError, setLocalError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['categories'] });
    qc.invalidateQueries({ queryKey: ['products'] });
  };

  const save = useMutation({
    mutationFn: (body) => (isNew ? api.post('/categories', body) : api.put(`/categories/${target.id}`, body)),
    onSuccess: (res) => {
      toast.success(res.data.message);
      refresh();
      onSaved(res.data.data.category);
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const remove = useMutation({
    mutationFn: () => api.delete(`/categories/${target.id}`),
    onSuccess: (res) => {
      toast.success(res.data.message);
      refresh();
      onDeleted(target.id);
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const submit = (e) => {
    e.preventDefault();
    e.stopPropagation(); // event React tetap merambat lewat portal ke form menu
    const trimmed = name.trim();
    if (trimmed.length < 2) return setLocalError('Nama kategori minimal 2 karakter');
    setLocalError('');
    save.mutate({ name: trimmed, color });
  };

  const nameError = localError || fieldErrors(save.error).name;
  const isPreset = PRESET_COLORS.some((p) => p.hex === color.toLowerCase());
  const preview = { name: name.trim() || 'Nama kategori', color: HEX_COLOR.test(color) ? color : DEFAULT_COLOR };

  return (
    <Modal open onClose={onClose} size="sm" title={isNew ? 'Tambah kategori' : 'Ubah kategori'}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field label="Nama kategori" error={nameError}>
          <input
            className={cx('input', nameError && 'input-error')}
            value={name}
            maxLength={30}
            onChange={(e) => setName(e.target.value)}
            placeholder="mis. Musiman"
            autoFocus
          />
        </Field>

        <fieldset>
          <legend className="label">Warna tag</legend>
          <div className="grid grid-cols-6 gap-2">
            {PRESET_COLORS.map((p) => (
              <button
                key={p.hex}
                type="button"
                title={p.name}
                aria-label={p.name}
                aria-pressed={color.toLowerCase() === p.hex}
                onClick={() => setColor(p.hex)}
                className={cx(
                  'grid aspect-square place-items-center rounded-full ring-offset-2 transition',
                  color.toLowerCase() === p.hex ? 'ring-2 ring-stone-900' : 'hover:scale-105',
                )}
                style={{ backgroundColor: p.hex }}
              >
                {color.toLowerCase() === p.hex && <Check className="size-4 text-white" />}
              </button>
            ))}
          </div>
          <label className="mt-3 flex cursor-pointer items-center gap-2 text-sm text-stone-600">
            <input
              type="color"
              value={HEX_COLOR.test(color) ? color : DEFAULT_COLOR}
              onChange={(e) => setColor(e.target.value)}
              className="size-8 cursor-pointer rounded-lg border border-stone-300 bg-white p-0.5"
            />
            <span>Warna lain{!isPreset && <span className="tabular ml-1 text-stone-400">{color}</span>}</span>
          </label>
        </fieldset>

        <div className="flex items-center gap-2 rounded-xl bg-stone-50 px-3 py-2.5 text-sm text-stone-500">
          Pratinjau: <CategoryTag category={preview} />
        </div>

        {!isNew && target.productCount > 0 && (
          <p className="text-xs text-stone-500">Dipakai {target.productCount} menu. Kategori yang masih dipakai tidak bisa dihapus.</p>
        )}

        <div className="flex items-center gap-2 pt-1">
          {!isNew && target.productCount === 0 && (confirmDelete ? (
            <Button type="button" variant="danger" size="sm" icon={Trash2} loading={remove.isPending} onClick={() => remove.mutate()}>
              Yakin hapus?
            </Button>
          ) : (
            <Button type="button" variant="ghost" size="sm" icon={Trash2} className="text-red-600" onClick={() => setConfirmDelete(true)}>
              Hapus
            </Button>
          ))}
          <Button type="button" variant="secondary" className="ml-auto" onClick={onClose}>Batal</Button>
          <Button type="submit" loading={save.isPending}>{isNew ? 'Tambah' : 'Simpan'}</Button>
        </div>
      </form>
    </Modal>
  );
}

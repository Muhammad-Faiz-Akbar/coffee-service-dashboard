import { Download, Share, X } from 'lucide-react';
import { dismissInstall, promptInstall, useInstallMode } from '../lib/pwa';
import { cx } from './ui';

/** Tawaran "Pasang aplikasi". Tidak tampil bila sudah terpasang atau pernah ditutup. */
export default function InstallBanner({ className }) {
  const mode = useInstallMode();
  if (!mode) return null;

  return (
    <div className={cx('flex items-start gap-3 rounded-2xl border border-brand-200 bg-brand-50 p-3 text-sm', className)} role="region" aria-label="Pasang aplikasi">
      <img src="/icons/icon-192.png" alt="" className="size-10 shrink-0 rounded-xl" />
      <div className="min-w-0 flex-1">
        <div className="font-semibold text-stone-900">Pasang Coffee Service di HP ini</div>
        {mode === 'prompt' ? (
          <p className="mt-0.5 text-stone-600">Buka langsung dari layar utama, tampil penuh seperti aplikasi.</p>
        ) : (
          <p className="mt-0.5 text-stone-600">
            Di Safari, ketuk <Share className="inline size-4 align-text-bottom" aria-label="Bagikan" /> lalu pilih <b>Tambahkan ke Layar Utama</b>.
          </p>
        )}
        {mode === 'prompt' && (
          <button type="button" onClick={promptInstall} className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-brand-700 px-3 py-1.5 font-semibold text-white hover:bg-brand-800">
            <Download className="size-4" /> Pasang aplikasi
          </button>
        )}
      </div>
      <button type="button" onClick={dismissInstall} className="rounded-lg p-1 text-stone-500 hover:bg-white" aria-label="Tutup tawaran pasang aplikasi">
        <X className="size-4" />
      </button>
    </div>
  );
}

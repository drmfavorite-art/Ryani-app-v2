import React, { useState, useRef } from 'react';
import {
  Check,
  CloudDownload,
  CloudUpload,
  Code2,
  Copy,
  Database,
  Download,
  Image as ImageIcon,
  Lock,
  RotateCcw,
  Shield,
} from 'lucide-react';
import { AppSettings } from '../types/ryani';
import { compressImageFile } from '../utils/formatters';
import { DEFAULT_GAS_URL, DEFAULT_RYANI_LOGO } from '../constants/assets';
import { RYANI_APPS_SCRIPT_GS } from '../utils/gasSync';

interface SettingsViewProps {
  settings: AppSettings;
  logoSrc: string;
  isSyncing: boolean;
  lastSyncMsg: string;
  onUpdateSettings: (partial: Partial<AppSettings>, requirePinCheck?: boolean) => void;
  onPullSheets: () => void;
  onPushSheets: () => void;
  onLoadDemoMode: () => void;
  onChangePinProtected: (newPinAktif: boolean, newPinKode: string) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  logoSrc,
  isSyncing,
  lastSyncMsg,
  onUpdateSettings,
  onPullSheets,
  onPushSheets,
  onLoadDemoMode,
  onChangePinProtected,
}) => {
  const [gasUrlInput, setGasUrlInput] = useState(settings.gasUrl);
  const [newPin, setNewPin] = useState(settings.pinKode || '1234');
  const [copiedGs, setCopiedGs] = useState(false);
  const [copiedHtml, setCopiedHtml] = useState(false);
  const [showGsCode, setShowGsCode] = useState(false);
  const logoInputRef = useRef<HTMLInputElement>(null);

  const handleLogoUpload = async (file: File | undefined) => {
    if (!file) return;
    const compressed = await compressImageFile(file, 420, 0.85);
    onUpdateSettings({ logoCustomBase64: compressed });
  };

  const handleCopyGs = async () => {
    await navigator.clipboard.writeText(RYANI_APPS_SCRIPT_GS);
    setCopiedGs(true);
    setTimeout(() => setCopiedGs(false), 2000);
  };

  const handleDownloadStandaloneHtml = async () => {
    const res = await fetch('/ryani-standalone.html');
    const html = await res.text();
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'RYaNi-Boutique-POS-GoogleSites.html';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleCopyStandaloneHtml = async () => {
    const res = await fetch('/ryani-standalone.html');
    const html = await res.text();
    await navigator.clipboard.writeText(html);
    setCopiedHtml(true);
    setTimeout(() => setCopiedHtml(false), 2200);
  };

  return (
    <div className="space-y-5 max-w-5xl">
      {/* Sync & Google Sheets Section */}
      <section className="rounded-2xl border border-[#d6b46c]/30 bg-[#15171c] p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-editorial text-xl font-semibold text-[#f3efe6]">
              Sinkronisasi Google Sheets & Mode Demo
            </h2>
            <p className="text-xs text-[#9b978c] mt-0.5">
              Hubungkan aplikasi ke Google Apps Script (mendukung 8 tab termasuk LIST_EVENT & STOK_EVENT).
            </p>
          </div>
          {lastSyncMsg && (
            <span className="text-xs text-[#ebd094] font-medium">{lastSyncMsg}</span>
          )}
        </div>

        <div className="space-y-2 text-xs">
          <label className="block text-[#c8c2b4]">URL Endpoint Google Apps Script (Web App)</label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              value={gasUrlInput}
              onChange={(e) => setGasUrlInput(e.target.value)}
              className="flex-1 rounded-lg border border-white/15 bg-[#0e0f12] px-3 py-2 font-mono text-[11px] text-[#f3efe6]"
            />
            <button
              type="button"
              onClick={() => onUpdateSettings({ gasUrl: gasUrlInput.trim() || DEFAULT_GAS_URL }, true)}
              className="rounded-lg border border-[#d6b46c]/40 bg-[#d6b46c]/15 px-4 py-2 font-semibold text-[#ebd094] hover:bg-[#d6b46c]/25 whitespace-nowrap"
            >
              Simpan Endpoint
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <button
            type="button"
            disabled={isSyncing}
            onClick={onPullSheets}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#d6b46c] px-4 py-2.5 text-xs font-bold text-[#111215] hover:bg-[#e5c98b] disabled:opacity-50"
          >
            <CloudDownload className="w-4 h-4" />
            Tarik Data (Google Sheets)
          </button>
          <button
            type="button"
            disabled={isSyncing}
            onClick={onPushSheets}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#d6b46c]/40 bg-[#1b1e24] px-4 py-2.5 text-xs font-semibold text-[#ebd094] hover:bg-[#232730] disabled:opacity-50"
          >
            <CloudUpload className="w-4 h-4" />
            Kirim Data (Sync Semua)
          </button>
          <button
            type="button"
            onClick={onLoadDemoMode}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-medium text-[#f3efe6] hover:bg-white/10"
          >
            <Database className="w-4 h-4 text-[#d6b46c]" />
            Muat Mode Demo / Reset Data
          </button>
        </div>
      </section>

      {/* Logo Brand RYaNi & Struk Settings */}
      <section className="rounded-2xl border border-white/10 bg-[#15171c] p-5 space-y-4">
        <h3 className="text-base font-semibold text-[#f3efe6]">
          Logo Brand RYaNi, Struk & Identitas Butik
        </h3>

        <div className="flex flex-wrap items-center gap-4 rounded-xl border border-white/10 bg-[#0e0f12] p-4">
          <div className="h-20 w-28 rounded-lg bg-black border border-[#d6b46c]/30 p-1.5 flex items-center justify-center shrink-0">
            <img src={logoSrc} alt="Logo RYaNi" className="max-h-full max-w-full object-contain" />
          </div>
          <div className="space-y-2 text-xs">
            <div className="font-semibold text-[#f3efe6]">Logo Resmi RYaNi ("SYAR'I KAN HIJABMU")</div>
            <p className="text-[11px] text-[#9b978c]">
              Digunakan di header aplikasi, Laporan Penjualan, Laporan Stok, Struk Thermal, dan Watermark samar.
            </p>
            <div className="flex flex-wrap gap-2">
              <input
                ref={logoInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleLogoUpload(e.target.files?.[0])}
              />
              <button
                type="button"
                onClick={() => logoInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#d6b46c]/20 border border-[#d6b46c]/40 px-3 py-1.5 font-medium text-[#ebd094]"
              >
                <ImageIcon className="w-3.5 h-3.5" />
                Upload / Ganti Logo
              </button>
              {settings.logoCustomBase64 && (
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ logoCustomBase64: '' })}
                  className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-3 py-1.5 text-[#c8c2b4]"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Pakai Logo Bawaan RYaNi
                </button>
              )}
              <img src={DEFAULT_RYANI_LOGO} alt="" className="hidden" />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block text-[#c8c2b4] mb-1">Nama Butik</label>
            <input
              value={settings.namaButik}
              onChange={(e) => onUpdateSettings({ namaButik: e.target.value })}
              className="w-full rounded-lg border border-white/15 bg-[#0e0f12] px-3 py-2 text-[#f3efe6]"
            />
          </div>
          <div>
            <label className="block text-[#c8c2b4] mb-1">Slogan Struk (`slogan_struk`)</label>
            <input
              value={settings.sloganStruk}
              onChange={(e) => onUpdateSettings({ sloganStruk: e.target.value })}
              className="w-full rounded-lg border border-white/15 bg-[#0e0f12] px-3 py-2 text-[#f3efe6]"
            />
          </div>
          <div>
            <label className="block text-[#c8c2b4] mb-1">Alamat Butik</label>
            <input
              value={settings.alamatButik}
              onChange={(e) => onUpdateSettings({ alamatButik: e.target.value })}
              className="w-full rounded-lg border border-white/15 bg-[#0e0f12] px-3 py-2 text-[#f3efe6]"
            />
          </div>
          <div>
            <label className="block text-[#c8c2b4] mb-1">Kontak & Sosial Media</label>
            <input
              value={settings.kontakButik}
              onChange={(e) => onUpdateSettings({ kontakButik: e.target.value })}
              className="w-full rounded-lg border border-white/15 bg-[#0e0f12] px-3 py-2 text-[#f3efe6]"
            />
          </div>
          <div>
            <label className="block text-[#c8c2b4] mb-1">Nama Kasir / Admin Default</label>
            <input
              value={settings.namaKasirDefault}
              onChange={(e) => onUpdateSettings({ namaKasirDefault: e.target.value })}
              className="w-full rounded-lg border border-white/15 bg-[#0e0f12] px-3 py-2 text-[#f3efe6]"
            />
          </div>
          <div className="flex flex-col justify-center gap-2 pt-2">
            <label className="inline-flex items-center gap-2 cursor-pointer text-[#c8c2b4]">
              <input
                type="checkbox"
                checked={settings.tampilWatermark}
                onChange={(e) => onUpdateSettings({ tampilWatermark: e.target.checked })}
                className="accent-[#d6b46c] w-4 h-4"
              />
              Tampilkan Watermark Logo RYaNi pada Struk (`tampil_watermark`)
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer text-[#c8c2b4]">
              <input
                type="checkbox"
                checked={settings.soundEnabled}
                onChange={(e) => onUpdateSettings({ soundEnabled: e.target.checked })}
                className="accent-[#d6b46c] w-4 h-4"
              />
              Aktifkan Suara Efek Kasir (Web Audio API)
            </label>
          </div>
        </div>
      </section>

      {/* PIN Security Section */}
      <section className="rounded-2xl border border-white/10 bg-[#15171c] p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Shield className="w-5 h-5 text-[#d6b46c]" />
            <div>
              <h3 className="text-base font-semibold text-[#f3efe6]">Keamanan PIN Operasional</h3>
              <p className="text-xs text-[#9b978c]">
                Melindungi Tarik/Kirim Data, Edit/Hapus Transaksi, Penyesuaian Stok, Tutup Event, Mode Demo & Pengaturan Endpoint.
              </p>
            </div>
          </div>
          <span
            className={`text-xs font-semibold ${
              settings.pinAktif ? 'text-emerald-400' : 'text-[#9b978c]'
            }`}
          >
            {settings.pinAktif ? 'PIN AKTIF' : 'PIN NONAKTIF'}
          </span>
        </div>

        <div className="flex flex-wrap items-end gap-3 text-xs">
          <div>
            <label className="block text-[#c8c2b4] mb-1">Buat / Ganti PIN (4–6 digit)</label>
            <input
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={newPin}
              onChange={(e) => setNewPin(e.target.value)}
              className="w-40 rounded-lg border border-white/15 bg-[#0e0f12] px-3 py-2 text-[#f3efe6] tracking-widest tabular-nums"
            />
          </div>
          <button
            type="button"
            onClick={() => onChangePinProtected(true, newPin)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#d6b46c] px-4 py-2 font-semibold text-[#111215]"
          >
            <Lock className="w-3.5 h-3.5" />
            {settings.pinAktif ? 'Simpan & Perbarui PIN' : 'Aktifkan PIN'}
          </button>
          {settings.pinAktif && (
            <button
              type="button"
              onClick={() => onChangePinProtected(false, newPin)}
              className="rounded-lg border border-rose-400/40 bg-rose-500/10 px-4 py-2 font-medium text-rose-300"
            >
              Nonaktifkan PIN
            </button>
          )}
        </div>
      </section>

      {/* Google Sites Standalone HTML & GAS Script */}
      <section className="rounded-2xl border border-[#d6b46c]/25 bg-[#15171c] p-5 space-y-4">
        <div>
          <h3 className="text-base font-semibold text-[#f3efe6]">
            File HTML Mandiri (Google Sites Full Page Embed) & Kode Google Apps Script
          </h3>
          <p className="text-xs text-[#9b978c] mt-0.5">
            Unduh atau salin 1 file HTML mandiri murni (HTML + CSS + JS tanpa dependensi eksternal) untuk dipasang di Google Sites Full Page Embed, serta salin skrip <code>Kode.gs</code> untuk Google Sheets.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5 text-xs">
          <button
            type="button"
            onClick={handleDownloadStandaloneHtml}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#d6b46c] px-4 py-2 font-bold text-[#111215] hover:bg-[#e5c98b]"
          >
            <Download className="w-4 h-4" />
            Unduh HTML Mandiri (.html)
          </button>
          <button
            type="button"
            onClick={handleCopyStandaloneHtml}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#d6b46c]/40 bg-[#1b1e24] px-4 py-2 font-semibold text-[#ebd094]"
          >
            {copiedHtml ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {copiedHtml ? 'Kode HTML Tersalin!' : 'Salin Kode HTML Google Sites'}
          </button>
          <button
            type="button"
            onClick={handleCopyGs}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-4 py-2 font-medium text-[#f3efe6]"
          >
            {copiedGs ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
            {copiedGs ? 'Kode.gs Tersalin!' : 'Salin Kode Apps Script (.gs)'}
          </button>
          <button
            type="button"
            onClick={() => setShowGsCode((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3.5 py-2 text-[#c8c2b4]"
          >
            <Code2 className="w-4 h-4" />
            {showGsCode ? 'Sembunyikan Kode.gs' : 'Lihat Kode.gs'}
          </button>
        </div>

        {showGsCode && (
          <pre className="max-h-72 overflow-auto rounded-xl border border-white/10 bg-[#0b0c0e] p-4 text-[11px] font-mono text-[#d6d0c4]">
            {RYANI_APPS_SCRIPT_GS}
          </pre>
        )}
      </section>
    </div>
  );
};

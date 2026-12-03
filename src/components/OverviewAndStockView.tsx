import React, { useState, useMemo, useRef } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  Camera,
  Check,
  Edit3,
  Plus,
  Printer,
  RefreshCw,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import {
  CategoryType,
  ListEvent,
  MitraEvent,
  NavTab,
  ProdukPusat,
  StokEvent,
  StokKanal,
  TransaksiItem,
  TransaksiPos,
} from '../types/ryani';
import { compressImageFile, formatRupiah, nowTimestampStr, todayISO } from '../utils/formatters';
import { CategoryArt } from './CategoryArt';

const CATEGORIES: CategoryType[] = [
  'Gamis / Abaya',
  'Hijab / Khimar',
  'Outer / Blazer',
  'Vest',
  'Tunik',
  'Top / Skirt / Pants',
  'Aksesori',
];

interface OverviewAndStockViewProps {
  mode: 'overview' | 'stok_pusat';
  produk: ProdukPusat[];
  mitra: MitraEvent[];
  stokKanal: StokKanal[];
  listEvent: ListEvent[];
  stokEvent: StokEvent[];
  transaksi: TransaksiPos[];
  searchQuery: string;
  selectedKanalFilter: string;
  onChangeKanalFilter: (id: string) => void;
  onSaveProduct: (product: ProdukPusat, isEdit: boolean) => void;
  onDeleteProduct: (sku: string) => void;
  onQuickStockAdjust: (sku: string, delta: number, reason: string) => void;
  onNavigate: (tab: NavTab) => void;
  onOpenTransferModal: (sku: string) => void;
  onPrintLabel: (product: ProdukPusat) => void;
  onPrintSalesToday: () => void;
  onSyncNow: () => void;
}

export const OverviewAndStockView: React.FC<OverviewAndStockViewProps> = ({
  mode,
  produk,
  mitra,
  stokKanal,
  listEvent,
  stokEvent,
  transaksi,
  searchQuery,
  selectedKanalFilter,
  onChangeKanalFilter,
  onSaveProduct,
  onDeleteProduct,
  onQuickStockAdjust,
  onNavigate,
  onOpenTransferModal,
  onPrintLabel,
  onPrintSalesToday,
  onSyncNow,
}) => {
  const [selectedSku, setSelectedSku] = useState<string>(produk[0]?.Kode_SKU || '');
  const [categoryFilter, setCategoryFilter] = useState<string>('SEMUA');
  const [showLowOnly, setShowLowOnly] = useState<boolean>(false);

  // Add / Edit Product Modal
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingSku, setEditingSku] = useState<string | null>(null);
  const [formSku, setFormSku] = useState('');
  const [formNama, setFormNama] = useState('');
  const [formKat, setFormKat] = useState<string>('Gamis / Abaya');
  const [formWarna, setFormWarna] = useState('');
  const [formUkuran, setFormUkuran] = useState('');
  const [formModal, setFormModal] = useState('0');
  const [formJual, setFormJual] = useState('0');
  const [formStok, setFormStok] = useState('0');
  const [formMin, setFormMin] = useState('5');
  const [formFoto, setFormFoto] = useState<string | undefined>(undefined);
  const [photoBusy, setPhotoBusy] = useState(false);

  // Quick Stock Adjust Modal
  const [adjustModalSku, setAdjustModalSku] = useState<string | null>(null);
  const [adjustDelta, setAdjustDelta] = useState<string>('5');
  const [adjustReason, setAdjustReason] = useState<string>('Stok Masuk / Restok Produksi');

  const spotlightFileRef = useRef<HTMLInputElement>(null);
  const modalFileRef = useRef<HTMLInputElement>(null);

  const filteredProduk = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return produk.filter((p) => {
      if (showLowOnly && p.Stok_Pusat > p.Min_Stok) return false;
      if (categoryFilter !== 'SEMUA' && p.Kategori !== categoryFilter) return false;
      if (selectedKanalFilter !== 'ALL' && selectedKanalFilter !== 'KNL-PUSAT') {
        const inKanal = stokKanal.some(
          (k) => k.ID_Kanal === selectedKanalFilter && k.Kode_SKU === p.Kode_SKU && k.Stok_Tersedia > 0
        );
        const inEvent = stokEvent.some(
          (e) => e.ID_Event === selectedKanalFilter && e.Kode_SKU === p.Kode_SKU && e.Stok_Sisa > 0
        );
        if (!inKanal && !inEvent) return false;
      }
      if (q) {
        return (
          p.Kode_SKU.toLowerCase().includes(q) ||
          p.Nama_Barang.toLowerCase().includes(q) ||
          p.Kategori.toLowerCase().includes(q) ||
          p.Warna.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [produk, searchQuery, showLowOnly, categoryFilter, selectedKanalFilter, stokKanal, stokEvent]);

  const spotlightProduct = useMemo(() => {
    return (
      produk.find((p) => p.Kode_SKU === selectedSku) ||
      filteredProduk[0] ||
      produk[0] ||
      null
    );
  }, [produk, filteredProduk, selectedSku]);

  const spotlightBreakdown = useMemo(() => {
    if (!spotlightProduct) return { mitraItems: [], eventTotal: 0 };
    const mitraItems = stokKanal.filter((s) => s.Kode_SKU === spotlightProduct.Kode_SKU);
    const eventTotal = stokEvent
      .filter((e) => e.Kode_SKU === spotlightProduct.Kode_SKU)
      .reduce((acc, e) => acc + e.Stok_Sisa, 0);
    return { mitraItems, eventTotal };
  }, [spotlightProduct, stokKanal, stokEvent]);

  // Daily summary metrics for bottom bar
  const todayStats = useMemo(() => {
    const today = todayISO();
    const validToday = transaksi.filter(
      (t) => t.Tanggal_Transaksi === today && t.Status !== 'DIBATALKAN'
    );
    const omzet = validToday.reduce((s, t) => s + t.Total_Bersih, 0);
    const hpp = validToday.reduce((s, t) => {
      try {
        const items: TransaksiItem[] = JSON.parse(t.Detail_Items_JSON || '[]');
        return s + items.reduce((a, it) => a + (it.Harga_Modal || 0) * it.Qty, 0);
      } catch {
        return s;
      }
    }, 0);
    return {
      omzet,
      laba: omzet - hpp,
      count: validToday.length,
    };
  }, [transaksi]);

  const openAddModal = () => {
    setEditingSku(null);
    setFormSku(`RY-${Math.random().toString(36).substring(2, 6).toUpperCase()}`);
    setFormNama('');
    setFormKat('Gamis / Abaya');
    setFormWarna('');
    setFormUkuran('All Size');
    setFormModal('150000');
    setFormJual('285000');
    setFormStok('10');
    setFormMin('5');
    setFormFoto(undefined);
    setProductModalOpen(true);
  };

  const openEditModal = (p: ProdukPusat) => {
    setEditingSku(p.Kode_SKU);
    setFormSku(p.Kode_SKU);
    setFormNama(p.Nama_Barang);
    setFormKat(p.Kategori);
    setFormWarna(p.Warna);
    setFormUkuran(p.Ukuran);
    setFormModal(String(p.Harga_Modal));
    setFormJual(String(p.Harga_Jual));
    setFormStok(String(p.Stok_Pusat));
    setFormMin(String(p.Min_Stok));
    setFormFoto(p.Foto_Base64);
    setProductModalOpen(true);
  };

  const handlePhotoUpload = async (
    file: File | undefined,
    target: 'modal' | 'spotlight'
  ) => {
    if (!file) return;
    setPhotoBusy(true);
    try {
      const compressed = await compressImageFile(file, 480, 0.72);
      if (target === 'modal') {
        setFormFoto(compressed);
      } else if (spotlightProduct) {
        onSaveProduct(
          {
            ...spotlightProduct,
            Foto_Base64: compressed,
            Update_Terakhir: nowTimestampStr(),
          },
          true
        );
      }
    } finally {
      setPhotoBusy(false);
    }
  };

  const submitProductForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formSku.trim() || !formNama.trim()) return;
    const item: ProdukPusat = {
      Kode_SKU: formSku.trim().toUpperCase(),
      Nama_Barang: formNama.trim(),
      Kategori: formKat,
      Warna: formWarna.trim() || '-',
      Ukuran: formUkuran.trim() || 'All Size',
      Harga_Modal: Math.max(0, Number(formModal) || 0),
      Harga_Jual: Math.max(0, Number(formJual) || 0),
      Stok_Pusat: Math.max(0, Number(formStok) || 0),
      Min_Stok: Math.max(0, Number(formMin) || 0),
      Update_Terakhir: nowTimestampStr(),
      Foto_Base64: formFoto,
    };
    onSaveProduct(item, Boolean(editingSku));
    setSelectedSku(item.Kode_SKU);
    setProductModalOpen(false);
  };

  return (
    <div className="space-y-5">
      {/* Sub-header Filter Strip matching UI Reference */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#15171c] px-4 py-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-xs font-semibold tracking-wider text-[#d6b46c]">
            {mode === 'overview' ? 'RINGKASAN INVENTORI' : 'KATALOG GUDANG PUSAT'}
          </span>
          <span className="text-white/20" aria-hidden="true">·</span>
          <select
            value={selectedKanalFilter}
            onChange={(e) => onChangeKanalFilter(e.target.value)}
            aria-label="Filter Kanal Lokasi"
            className="rounded-lg border border-white/10 bg-[#0e0f12] px-3 py-1.5 text-xs text-[#f3efe6] focus:border-[#d6b46c] focus:outline-none"
          >
            <option value="ALL">Semua Kanal (Pusat · Mitra · Event)</option>
            <option value="KNL-PUSAT">Gudang Pusat (Bandung)</option>
            {mitra
              .filter((m) => m.Tipe !== 'PUSAT')
              .map((m) => (
                <option key={m.ID_Kanal} value={m.ID_Kanal}>
                  {m.Nama_Kanal} ({m.Tipe})
                </option>
              ))}
            {listEvent
              .filter((e) => e.Status === 'AKTIF')
              .map((ev) => (
                <option key={ev.ID_Event} value={ev.ID_Event}>
                  Event: {ev.Nama_Event}
                </option>
              ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowLowOnly((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              showLowOnly
                ? 'border-amber-400/50 bg-amber-500/15 text-amber-300'
                : 'border-white/10 bg-[#0e0f12] text-[#c8c2b4] hover:text-white'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
            Stok Rendah
          </button>
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#d6b46c] px-3.5 py-1.5 text-xs font-semibold text-[#111215] hover:bg-[#e5c98b] transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Tambah Artikel
          </button>
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {['SEMUA', ...CATEGORIES].map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategoryFilter(cat)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              categoryFilter === cat
                ? 'bg-[#d6b46c]/20 text-[#ebd094] border border-[#d6b46c]/40'
                : 'bg-[#15171c] text-[#9b978c] border border-white/5 hover:text-[#f3efe6]'
            }`}
          >
            {cat === 'SEMUA' ? 'Semua Kategori' : cat}
          </button>
        ))}
      </div>

      {/* Spotlight Hero Card matching UI Reference */}
      {spotlightProduct && (
        <section className="rounded-2xl border border-[#d6b46c]/25 bg-gradient-to-br from-[#191b21] via-[#15171c] to-[#121318] p-5 sm:p-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Left Detail Column */}
            <div className="lg:col-span-8 flex flex-col justify-between space-y-4">
              <div>
                <div className="text-xs font-medium text-[#d6b46c] tracking-wide">
                  Artikel Terpilih · {spotlightProduct.Kategori}
                </div>
                <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#f7f3ea] mt-1 leading-tight">
                  {spotlightProduct.Nama_Barang}
                </h2>
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#a9a499]">
                  <span>Kode: <strong className="text-[#f3efe6] font-mono">{spotlightProduct.Kode_SKU}</strong></span>
                  <span aria-hidden="true">|</span>
                  <span>Warna: {spotlightProduct.Warna}</span>
                  <span aria-hidden="true">|</span>
                  <span>Size: {spotlightProduct.Ukuran}</span>
                </div>
              </div>

              {/* 3-Column Stock Breakdown */}
              <div className="grid grid-cols-3 gap-4 border-y border-white/10 py-3.5">
                <div>
                  <div className="text-xs text-[#9b978c]">Stok Pusat</div>
                  <div className="mt-0.5 text-xl sm:text-2xl font-bold text-[#f3efe6] tabular-nums">
                    {spotlightProduct.Stok_Pusat} <span className="text-xs font-normal text-[#9b978c]">pcs</span>
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#9b978c]">
                    {spotlightBreakdown.mitraItems[0]?.Nama_Kanal || 'Mitra Konsinyasi'}
                  </div>
                  <div className="mt-0.5 text-xl sm:text-2xl font-bold text-[#ebd094] tabular-nums">
                    {spotlightBreakdown.mitraItems.reduce((s, m) => s + m.Stok_Tersedia, 0)}{' '}
                    <span className="text-xs font-normal text-[#9b978c]">pcs</span>
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#9b978c]">Stok Event / Bazar</div>
                  <div className="mt-0.5 text-xl sm:text-2xl font-bold text-[#f3efe6] tabular-nums">
                    {spotlightBreakdown.eventTotal} <span className="text-xs font-normal text-[#9b978c]">pcs</span>
                  </div>
                </div>
              </div>

              {/* HPP & Price + Margin */}
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm tabular-nums">
                <span className="text-[#a9a499]">
                  HPP: <strong className="text-[#f3efe6]">{formatRupiah(spotlightProduct.Harga_Modal)}</strong>
                </span>
                <span className="text-[#a9a499]">
                  Jual: <strong className="text-[#ebd094]">{formatRupiah(spotlightProduct.Harga_Jual)}</strong>
                </span>
                <span className="text-xs text-emerald-400 font-medium">
                  Margin:{' '}
                  {spotlightProduct.Harga_Jual > 0
                    ? `${Math.round(
                        ((spotlightProduct.Harga_Jual - spotlightProduct.Harga_Modal) /
                          spotlightProduct.Harga_Jual) *
                          100
                      )}%`
                    : '0%'}{' '}
                  ({formatRupiah(spotlightProduct.Harga_Jual - spotlightProduct.Harga_Modal)}/pcs)
                </span>
              </div>

              {/* Quick Actions */}
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => onOpenTransferModal(spotlightProduct.Kode_SKU)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#d6b46c] px-4 py-2 text-xs font-semibold text-[#111215] hover:bg-[#e5c98b] transition-colors whitespace-nowrap"
                >
                  <ArrowRightLeft className="w-3.5 h-3.5" />
                  Alokasikan Ke Mitra / Event
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAdjustModalSku(spotlightProduct.Kode_SKU);
                    setAdjustDelta('5');
                    setAdjustReason('Stok Masuk / Restok Produksi');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-medium text-[#f3efe6] hover:bg-white/10 transition-colors whitespace-nowrap"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-[#d6b46c]" />
                  Update Stok
                </button>
                <button
                  type="button"
                  onClick={() => onPrintLabel(spotlightProduct)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-medium text-[#f3efe6] hover:bg-white/10 transition-colors whitespace-nowrap"
                >
                  <Tag className="w-3.5 h-3.5 text-[#d6b46c]" />
                  Cetak Label
                </button>
                <button
                  type="button"
                  onClick={() => openEditModal(spotlightProduct)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-medium text-[#f3efe6] hover:bg-white/10 transition-colors whitespace-nowrap"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Edit Artikel
                </button>
              </div>
            </div>

            {/* Right Visual Frame */}
            <div className="lg:col-span-4 relative group min-h-[220px]">
              <CategoryArt
                category={spotlightProduct.Kategori}
                fotoBase64={spotlightProduct.Foto_Base64}
                alt={spotlightProduct.Nama_Barang}
                frameClassName="w-full h-full min-h-[220px] rounded-xl border border-[#d6b46c]/25"
              />
              <input
                ref={spotlightFileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handlePhotoUpload(e.target.files?.[0], 'spotlight')}
              />
              <button
                type="button"
                onClick={() => spotlightFileRef.current?.click()}
                disabled={photoBusy}
                className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-lg border border-[#d6b46c]/40 bg-[#0e0f12]/85 backdrop-blur-sm px-3 py-1.5 text-xs font-medium text-[#ebd094] hover:bg-[#1a1c22] transition-colors"
              >
                <Camera className="w-3.5 h-3.5" />
                {photoBusy ? 'Mengompres...' : spotlightProduct.Foto_Base64 ? 'Ganti Foto' : 'Upload Foto'}
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Grid: Daftar Artikel Populer & Stok Rendah */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-[#f3efe6]">
            {mode === 'overview'
              ? 'Daftar Artikel Populer & Stok Rendah'
              : `Semua Artikel Gudang Pusat (${filteredProduk.length})`}
          </h3>
          <span className="text-xs text-[#9b978c] tabular-nums">
            Klik kartu untuk lihat detail & mutasi
          </span>
        </div>

        {filteredProduk.length === 0 ? (
          <div className="rounded-xl border border-white/10 bg-[#15171c] p-10 text-center">
            <p className="text-sm text-[#9b978c]">
              Tidak ada artikel yang cocok dengan filter atau pencarian.
            </p>
            <button
              type="button"
              onClick={openAddModal}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#d6b46c] px-4 py-2 text-xs font-semibold text-[#111215]"
            >
              <Plus className="w-4 h-4" />
              Tambah Artikel Baru
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3.5">
            {filteredProduk.map((item) => {
              const isLow = item.Stok_Pusat <= item.Min_Stok;
              const isSelected = spotlightProduct?.Kode_SKU === item.Kode_SKU;
              const mitraSum = stokKanal
                .filter((k) => k.Kode_SKU === item.Kode_SKU)
                .reduce((s, k) => s + k.Stok_Tersedia, 0);

              return (
                <div
                  key={item.Kode_SKU}
                  onClick={() => setSelectedSku(item.Kode_SKU)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') setSelectedSku(item.Kode_SKU);
                  }}
                  className={`text-left rounded-xl border p-3 transition-all cursor-pointer flex flex-col justify-between ${
                    isSelected
                      ? 'border-[#d6b46c] bg-[#1a1d24]'
                      : 'border-white/10 bg-[#15171c] hover:border-[#d6b46c]/40'
                  }`}
                >
                  <div>
                    <CategoryArt
                      category={item.Kategori}
                      fotoBase64={item.Foto_Base64}
                      alt={item.Nama_Barang}
                      frameClassName="w-full aspect-[4/3] rounded-lg border border-white/5 mb-3"
                    />
                    <div className="text-xs font-mono text-[#9b978c] truncate">{item.Kode_SKU}</div>
                    <div className="mt-0.5 text-sm font-semibold text-[#f3efe6] line-clamp-1">
                      {item.Nama_Barang}
                    </div>
                    <div className="mt-0.5 text-xs text-[#9b978c] truncate">
                      {item.Warna} · {item.Ukuran}
                    </div>
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-white/5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-[#ebd094] tabular-nums">
                        {formatRupiah(item.Harga_Jual)}
                      </span>
                      <span className="text-xs text-[#c8c2b4] tabular-nums">
                        Stok: <strong>{item.Stok_Pusat}</strong>
                      </span>
                    </div>
                    {mitraSum > 0 && (
                      <div className="text-[11px] text-[#9b978c] tabular-nums">
                        Di Mitra: {mitraSum} pcs
                      </div>
                    )}
                    {isLow && (
                      <div className="inline-flex items-center gap-1 rounded bg-amber-500/15 border border-amber-400/30 px-2 py-0.5 text-[11px] font-medium text-amber-300">
                        <AlertTriangle className="w-3 h-3 shrink-0" />
                        Stok Rendah
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Tabular Catalog in Stok Pusat Mode */}
      {mode === 'stok_pusat' && filteredProduk.length > 0 && (
        <section className="rounded-xl border border-white/10 bg-[#15171c] overflow-hidden">
          <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#f3efe6]">Tabel Rincian Stok & HPP</h3>
            <span className="text-xs text-[#9b978c] tabular-nums">
              Total {filteredProduk.reduce((s, p) => s + p.Stok_Pusat, 0)} pcs di Gudang Pusat
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#0e0f12] text-[#9b978c] border-b border-white/10">
                <tr>
                  <th className="py-2.5 px-3 font-medium">SKU / Artikel</th>
                  <th className="py-2.5 px-3 font-medium">Kategori & Varian</th>
                  <th className="py-2.5 px-3 font-medium text-right">HPP</th>
                  <th className="py-2.5 px-3 font-medium text-right">Harga Jual</th>
                  <th className="py-2.5 px-3 font-medium text-right">Stok Pusat</th>
                  <th className="py-2.5 px-3 font-medium text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredProduk.map((p) => (
                  <tr key={p.Kode_SKU} className="hover:bg-white/[0.02]">
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-[#f3efe6]">{p.Nama_Barang}</div>
                      <div className="font-mono text-[11px] text-[#9b978c]">{p.Kode_SKU}</div>
                    </td>
                    <td className="py-2.5 px-3 text-[#c8c2b4]">
                      <div>{p.Kategori}</div>
                      <div className="text-[11px] text-[#9b978c]">{p.Warna} · {p.Ukuran}</div>
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums text-[#c8c2b4]">
                      {formatRupiah(p.Harga_Modal)}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-semibold text-[#ebd094]">
                      {formatRupiah(p.Harga_Jual)}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums">
                      <span
                        className={`font-bold ${
                          p.Stok_Pusat <= p.Min_Stok ? 'text-amber-400' : 'text-[#f3efe6]'
                        }`}
                      >
                        {p.Stok_Pusat} pcs
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditModal(p)}
                          className="rounded p-1.5 text-[#c8c2b4] hover:bg-white/10 hover:text-white"
                          title="Edit Produk"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteProduct(p.Kode_SKU)}
                          className="rounded p-1.5 text-rose-400 hover:bg-rose-500/15"
                          title="Hapus Produk"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Bottom Summary & Quick Action Bar matching UI Reference */}
      <section className="rounded-xl border border-[#d6b46c]/25 bg-[#15171c] px-4 py-3.5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-6 tabular-nums">
          <div>
            <div className="text-[11px] text-[#9b978c]">Total Penjualan Hari Ini</div>
            <div className="text-base font-bold text-[#f3efe6]">{formatRupiah(todayStats.omzet)}</div>
          </div>
          <div>
            <div className="text-[11px] text-[#9b978c]">Laba Kotor</div>
            <div className="text-base font-bold text-[#ebd094]">{formatRupiah(todayStats.laba)}</div>
          </div>
          <div>
            <div className="text-[11px] text-[#9b978c]">Transaksi</div>
            <div className="text-base font-bold text-[#f3efe6]">{todayStats.count} Struk</div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('pos')}
            className="rounded-lg bg-[#d6b46c] px-3.5 py-2 text-xs font-bold text-[#111215] hover:bg-[#e5c98b] transition-colors whitespace-nowrap"
          >
            BUKA KASIR POS
          </button>
          <button
            type="button"
            onClick={() => onNavigate('mutasi')}
            className="rounded-lg border border-[#d6b46c]/35 bg-[#1b1e24] px-3.5 py-2 text-xs font-semibold text-[#ebd094] hover:bg-[#232730] transition-colors whitespace-nowrap"
          >
            MUTASI BARANG
          </button>
          <button
            type="button"
            onClick={onPrintSalesToday}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#d6b46c]/35 bg-[#1b1e24] px-3.5 py-2 text-xs font-semibold text-[#ebd094] hover:bg-[#232730] transition-colors whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            CETAK LAPORAN
          </button>
          <button
            type="button"
            onClick={onSyncNow}
            className="rounded-lg border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-[#f3efe6] hover:bg-white/10 transition-colors whitespace-nowrap"
          >
            SINKRONISASI SHEETS
          </button>
        </div>
      </section>

      {/* Add / Edit Product Modal */}
      {productModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg rounded-2xl border border-[#d6b46c]/30 bg-[#16181d] p-5 sm:p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-editorial text-xl font-semibold text-[#f3efe6]">
                {editingSku ? `Edit Artikel ${editingSku}` : 'Tambah Artikel Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                className="rounded-lg p-1.5 text-[#9b978c] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={submitProductForm} className="space-y-3.5 text-xs">
              {/* Photo Upload */}
              <div className="flex items-center gap-4 rounded-xl border border-white/10 bg-[#0e0f12] p-3">
                <CategoryArt
                  category={formKat}
                  fotoBase64={formFoto}
                  alt="Preview Artikel"
                  frameClassName="w-20 h-20 rounded-lg border border-white/10 shrink-0"
                />
                <div className="space-y-1.5">
                  <div className="font-medium text-[#f3efe6]">Foto Produk (Kompresi Otomatis)</div>
                  <p className="text-[11px] text-[#9b978c]">
                    Jika kosong, otomatis menampilkan ilustrasi line-art emas sesuai kategori.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <input
                      ref={modalFileRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handlePhotoUpload(e.target.files?.[0], 'modal')}
                    />
                    <button
                      type="button"
                      onClick={() => modalFileRef.current?.click()}
                      className="rounded-md bg-[#d6b46c]/20 border border-[#d6b46c]/40 px-2.5 py-1 text-[11px] font-medium text-[#ebd094]"
                    >
                      {photoBusy ? 'Mengompres...' : 'Pilih / Kamera'}
                    </button>
                    {formFoto && (
                      <button
                        type="button"
                        onClick={() => setFormFoto(undefined)}
                        className="rounded-md border border-white/15 px-2.5 py-1 text-[11px] text-rose-300"
                      >
                        Hapus Foto
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#c8c2b4] mb-1">Kode SKU *</label>
                  <input
                    required
                    disabled={Boolean(editingSku)}
                    value={formSku}
                    onChange={(e) => setFormSku(e.target.value)}
                    className="w-full rounded-lg border border-white/15 bg-[#0e0f12] px-3 py-2 text-[#f3efe6] font-mono disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="block text-[#c8c2b4] mb-1">Kategori</label>
                  <select
                    value={formKat}
                    onChange={(e) => setFormKat(e.target.value)}
                    className="w-full rounded-lg border border-white/15 bg-[#0e0f12] px-3 py-2 text-[#f3efe6]"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[#c8c2b4] mb-1">Nama Barang / Artikel *</label>
                <input
                  required
                  value={formNama}
                  onChange={(e) => setFormNama(e.target.value)}
                  placeholder="Contoh: Gamis / Abaya Medina Silk"
                  className="w-full rounded-lg border border-white/15 bg-[#0e0f12] px-3 py-2 text-[#f3efe6]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#c8c2b4] mb-1">Warna</label>
                  <input
                    value={formWarna}
                    onChange={(e) => setFormWarna(e.target.value)}
                    placeholder="Warm Taupe"
                    className="w-full rounded-lg border border-white/15 bg-[#0e0f12] px-3 py-2 text-[#f3efe6]"
                  />
                </div>
                <div>
                  <label className="block text-[#c8c2b4] mb-1">Ukuran</label>
                  <input
                    value={formUkuran}
                    onChange={(e) => setFormUkuran(e.target.value)}
                    placeholder="S, M, L, XL"
                    className="w-full rounded-lg border border-white/15 bg-[#0e0f12] px-3 py-2 text-[#f3efe6]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[#c8c2b4] mb-1">HPP / Modal</label>
                  <input
                    type="number"
                    min={0}
                    value={formModal}
                    onChange={(e) => setFormModal(e.target.value)}
                    className="w-full rounded-lg border border-white/15 bg-[#0e0f12] px-3 py-2 text-[#f3efe6] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[#c8c2b4] mb-1">Harga Jual</label>
                  <input
                    type="number"
                    min={0}
                    value={formJual}
                    onChange={(e) => setFormJual(e.target.value)}
                    className="w-full rounded-lg border border-white/15 bg-[#0e0f12] px-3 py-2 text-[#f3efe6] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[#c8c2b4] mb-1">Stok Pusat</label>
                  <input
                    type="number"
                    min={0}
                    value={formStok}
                    onChange={(e) => setFormStok(e.target.value)}
                    className="w-full rounded-lg border border-white/15 bg-[#0e0f12] px-3 py-2 text-[#f3efe6] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[#c8c2b4] mb-1">Min. Stok</label>
                  <input
                    type="number"
                    min={0}
                    value={formMin}
                    onChange={(e) => setFormMin(e.target.value)}
                    className="w-full rounded-lg border border-white/15 bg-[#0e0f12] px-3 py-2 text-[#f3efe6] tabular-nums"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setProductModalOpen(false)}
                  className="rounded-lg border border-white/15 px-4 py-2 text-[#c8c2b4]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#d6b46c] px-4 py-2 font-semibold text-[#111215]"
                >
                  <Check className="w-4 h-4" />
                  Simpan Artikel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick Stock Adjustment Modal */}
      {adjustModalSku && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-2xl border border-[#d6b46c]/30 bg-[#16181d] p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-semibold text-[#f3efe6]">
                Penyesuaian Stok ({adjustModalSku})
              </h3>
              <button
                type="button"
                onClick={() => setAdjustModalSku(null)}
                className="rounded p-1 text-[#9b978c] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[#c8c2b4] mb-1">
                  Perubahan Kuantitas (+ untuk masuk, - untuk koreksi keluar)
                </label>
                <input
                  type="number"
                  value={adjustDelta}
                  onChange={(e) => setAdjustDelta(e.target.value)}
                  className="w-full rounded-lg border border-white/15 bg-[#0e0f12] px-3 py-2 text-sm font-bold text-[#f3efe6] tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[#c8c2b4] mb-1">Keterangan Mutasi</label>
                <input
                  value={adjustReason}
                  onChange={(e) => setAdjustReason(e.target.value)}
                  className="w-full rounded-lg border border-white/15 bg-[#0e0f12] px-3 py-2 text-[#f3efe6]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAdjustModalSku(null)}
                  className="rounded-lg border border-white/15 px-3.5 py-2 text-[#c8c2b4]"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const delta = Number(adjustDelta) || 0;
                    if (delta !== 0) {
                      onQuickStockAdjust(adjustModalSku, delta, adjustReason);
                    }
                    setAdjustModalSku(null);
                  }}
                  className="rounded-lg bg-[#d6b46c] px-4 py-2 font-semibold text-[#111215]"
                >
                  Terapkan Stok
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

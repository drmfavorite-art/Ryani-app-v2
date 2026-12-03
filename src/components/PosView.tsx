import React, { useState, useMemo } from 'react';
import {
  Minus,
  Plus,
  Receipt,
  ShoppingBag,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  AppSettings,
  CartItem,
  ListEvent,
  MitraEvent,
  ProdukPusat,
  StokEvent,
  StokKanal,
  TransaksiPos,
} from '../types/ryani';
import { formatRupiah, todayISO } from '../utils/formatters';
import { CategoryArt } from './CategoryArt';
import { playTone } from '../utils/audio';

interface PosViewProps {
  produk: ProdukPusat[];
  mitra: MitraEvent[];
  stokKanal: StokKanal[];
  listEvent: ListEvent[];
  stokEvent: StokEvent[];
  settings: AppSettings;
  searchQuery: string;
  onToggleSound: () => void;
  onCompleteSale: (payload: {
    kanalId: string;
    kanalNama: string;
    tanggal: string;
    kasir: string;
    metodeBayar: string;
    diskonNominal: number;
    catatan: string;
    items: CartItem[];
  }) => TransaksiPos | null;
  onPrintReceipt: (tx: TransaksiPos) => void;
}

export const PosView: React.FC<PosViewProps> = ({
  produk,
  mitra,
  stokKanal,
  listEvent,
  stokEvent,
  settings,
  searchQuery,
  onToggleSound,
  onCompleteSale,
  onPrintReceipt,
}) => {
  const channels = useMemo(() => {
    const list: { id: string; nama: string; tipe: 'PUSAT' | 'MITRA' | 'EVENT' }[] = [
      { id: 'KNL-PUSAT', nama: 'Gudang Pusat (Bandung)', tipe: 'PUSAT' },
    ];
    mitra
      .filter((m) => m.Tipe !== 'PUSAT' && m.Status === 'AKTIF')
      .forEach((m) => list.push({ id: m.ID_Kanal, nama: m.Nama_Kanal, tipe: 'MITRA' }));
    listEvent
      .filter((e) => e.Status === 'AKTIF')
      .forEach((ev) => list.push({ id: ev.ID_Event, nama: `Event: ${ev.Nama_Event}`, tipe: 'EVENT' }));
    return list;
  }, [mitra, listEvent]);

  const [selectedKanalId, setSelectedKanalId] = useState<string>(channels[0]?.id || 'KNL-PUSAT');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [diskonInput, setDiskonInput] = useState<string>('0');
  const [metodeBayar, setMetodeBayar] = useState<string>('QRIS');
  const [tanggalTx, setTanggalTx] = useState<string>(todayISO());
  const [kasirName, setKasirName] = useState<string>(settings.namaKasirDefault || 'Admin Ryani');
  const [catatan, setCatatan] = useState<string>('');
  const [stockAlert, setStockAlert] = useState<string>('');
  const [lastTx, setLastTx] = useState<TransaksiPos | null>(null);

  const selectedKanal = channels.find((c) => c.id === selectedKanalId) || channels[0];

  // Build sellable items list with strictly validated channel stock
  const sellableItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return produk
      .map((p) => {
        let available = 0;
        if (selectedKanal?.tipe === 'PUSAT') {
          available = p.Stok_Pusat;
        } else if (selectedKanal?.tipe === 'MITRA') {
          const row = stokKanal.find(
            (s) => s.ID_Kanal === selectedKanal.id && s.Kode_SKU === p.Kode_SKU
          );
          available = row ? row.Stok_Tersedia : 0;
        } else if (selectedKanal?.tipe === 'EVENT') {
          const row = stokEvent.find(
            (e) => e.ID_Event === selectedKanal.id && e.Kode_SKU === p.Kode_SKU
          );
          available = row ? row.Stok_Sisa : 0;
        }
        return { ...p, availableStock: Math.max(0, available) };
      })
      .filter((item) => {
        if (!q) return true;
        return (
          item.Kode_SKU.toLowerCase().includes(q) ||
          item.Nama_Barang.toLowerCase().includes(q) ||
          item.Warna.toLowerCase().includes(q)
        );
      });
  }, [produk, selectedKanal, stokKanal, stokEvent, searchQuery]);

  const handleChannelChange = (newId: string) => {
    setSelectedKanalId(newId);
    setCart([]); // Clear cart on channel switch to prevent stock mismatch across locations
    setStockAlert('');
  };

  const addToCart = (item: ProdukPusat & { availableStock: number }) => {
    if (item.availableStock <= 0) {
      setStockAlert(`Stok ${item.Nama_Barang} di ${selectedKanal.nama} habis (0 pcs).`);
      playTone('warning', settings.soundEnabled);
      return;
    }

    const existing = cart.find((c) => c.Kode_SKU === item.Kode_SKU);
    const currentQty = existing ? existing.Qty : 0;

    if (currentQty + 1 > item.availableStock) {
      setStockAlert(
        `Maksimum stok tersedia untuk ${item.Kode_SKU} adalah ${item.availableStock} pcs.`
      );
      playTone('warning', settings.soundEnabled);
      return;
    }

    setStockAlert('');
    playTone('add', settings.soundEnabled);

    if (existing) {
      setCart((prev) =>
        prev.map((c) =>
          c.Kode_SKU === item.Kode_SKU
            ? { ...c, Qty: c.Qty + 1, Max_Stok: item.availableStock }
            : c
        )
      );
    } else {
      setCart((prev) => [
        ...prev,
        {
          Kode_SKU: item.Kode_SKU,
          Nama_Barang: item.Nama_Barang,
          Warna: item.Warna,
          Ukuran: item.Ukuran,
          Harga_Modal: item.Harga_Modal,
          Harga_Jual: item.Harga_Jual,
          Qty: 1,
          Max_Stok: item.availableStock,
        },
      ]);
    }
  };

  const updateCartQty = (sku: string, delta: number) => {
    setStockAlert('');
    setCart((prev) =>
      prev
        .map((c) => {
          if (c.Kode_SKU !== sku) return c;
          const next = c.Qty + delta;
          if (next <= 0) return null;
          if (next > c.Max_Stok) {
            setStockAlert(`Stok ${c.Kode_SKU} tersisa hanya ${c.Max_Stok} pcs.`);
            playTone('warning', settings.soundEnabled);
            return c;
          }
          playTone('click', settings.soundEnabled);
          return { ...c, Qty: next };
        })
        .filter((x): x is CartItem => x !== null)
    );
  };

  const subtotal = useMemo(
    () => cart.reduce((s, c) => s + c.Harga_Jual * c.Qty, 0),
    [cart]
  );
  const diskonNominal = Math.min(subtotal, Math.max(0, Number(diskonInput) || 0));
  const totalBersih = Math.max(0, subtotal - diskonNominal);

  const handleCheckout = () => {
    if (cart.length === 0) return;
    // Double check stock integrity right before checkout (no minus / off-by-one)
    for (const c of cart) {
      const live = sellableItems.find((s) => s.Kode_SKU === c.Kode_SKU);
      if (!live || c.Qty > live.availableStock || c.Qty <= 0) {
        setStockAlert(
          `Validasi stok gagal untuk ${c.Kode_SKU}. Stok tersedia: ${live?.availableStock ?? 0} pcs.`
        );
        playTone('warning', settings.soundEnabled);
        return;
      }
    }

    const tx = onCompleteSale({
      kanalId: selectedKanal.id,
      kanalNama: selectedKanal.nama,
      tanggal: tanggalTx,
      kasir: kasirName.trim() || 'Admin Ryani',
      metodeBayar,
      diskonNominal,
      catatan: catatan.trim(),
      items: cart,
    });

    if (tx) {
      playTone('checkout', settings.soundEnabled);
      setLastTx(tx);
      setCart([]);
      setDiskonInput('0');
      setCatatan('');
      setStockAlert('');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left: Product Catalog for POS */}
      <div className="lg:col-span-7 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#15171c] p-4">
          <div className="flex-1 min-w-[200px]">
            <label className="block text-[11px] text-[#9b978c] mb-1">Lokasi / Kanal Penjualan</label>
            <select
              value={selectedKanalId}
              onChange={(e) => handleChannelChange(e.target.value)}
              className="w-full rounded-lg border border-[#d6b46c]/30 bg-[#0e0f12] px-3 py-2 text-xs font-medium text-[#f3efe6] focus:border-[#d6b46c] focus:outline-none"
            >
              {channels.map((ch) => (
                <option key={ch.id} value={ch.id}>
                  {ch.nama}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={onToggleSound}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#0e0f12] px-3 py-2 text-xs text-[#c8c2b4] hover:text-white self-end"
            title="Suara Efek Kasir"
          >
            {settings.soundEnabled ? (
              <>
                <Volume2 className="w-4 h-4 text-[#d6b46c]" />
                Suara Aktif
              </>
            ) : (
              <>
                <VolumeX className="w-4 h-4 text-[#9b978c]" />
                Mute
              </>
            )}
          </button>
        </div>

        {stockAlert && (
          <div className="rounded-xl border border-amber-400/40 bg-amber-500/15 px-4 py-2.5 text-xs text-amber-200">
            {stockAlert}
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {sellableItems.map((item) => {
            const disabled = item.availableStock <= 0;
            return (
              <button
                key={item.Kode_SKU}
                type="button"
                disabled={disabled}
                onClick={() => addToCart(item)}
                className={`text-left rounded-xl border p-3 transition-all flex flex-col justify-between ${
                  disabled
                    ? 'border-white/5 bg-[#121317] opacity-45 cursor-not-allowed'
                    : 'border-white/10 bg-[#15171c] hover:border-[#d6b46c]/50 active:scale-[0.98]'
                }`}
              >
                <div>
                  <CategoryArt
                    category={item.Kategori}
                    fotoBase64={item.Foto_Base64}
                    alt={item.Nama_Barang}
                    frameClassName="w-full aspect-[4/3] rounded-lg border border-white/5 mb-2.5"
                  />
                  <div className="text-[11px] font-mono text-[#9b978c]">{item.Kode_SKU}</div>
                  <div className="text-xs font-semibold text-[#f3efe6] line-clamp-2 mt-0.5">
                    {item.Nama_Barang}
                  </div>
                </div>
                <div className="mt-2.5 pt-2 border-t border-white/5 flex items-center justify-between gap-1 tabular-nums">
                  <span className="text-xs font-bold text-[#ebd094]">
                    {formatRupiah(item.Harga_Jual)}
                  </span>
                  <span
                    className={`text-[11px] font-medium ${
                      item.availableStock > 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    Stok: {item.availableStock}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Right: POS Cart & Checkout */}
      <div className="lg:col-span-5 space-y-4 lg:sticky lg:top-20">
        <div className="rounded-2xl border border-[#d6b46c]/30 bg-[#15171c] p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <div className="flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-[#d6b46c]" />
              <h3 className="text-sm font-semibold text-[#f3efe6]">Keranjang Kasir POS</h3>
            </div>
            <span className="text-xs text-[#9b978c] tabular-nums">
              {cart.reduce((s, c) => s + c.Qty, 0)} item
            </span>
          </div>

          {/* Cart Items */}
          <div className="max-h-[260px] overflow-y-auto space-y-2.5 pr-1">
            {cart.length === 0 ? (
              <div className="py-8 text-center text-xs text-[#9b978c]">
                Pilih artikel di sebelah kiri untuk ditambahkan ke keranjang.
              </div>
            ) : (
              cart.map((c) => (
                <div
                  key={c.Kode_SKU}
                  className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#0e0f12] p-2.5 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-[#f3efe6] truncate">{c.Nama_Barang}</div>
                    <div className="text-[11px] text-[#9b978c] tabular-nums">
                      {c.Kode_SKU} · {formatRupiah(c.Harga_Jual)} (maks {c.Max_Stok})
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => updateCartQty(c.Kode_SKU, -1)}
                      className="rounded border border-white/15 p-1 text-[#c8c2b4] hover:bg-white/10"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="w-6 text-center font-bold tabular-nums">{c.Qty}</span>
                    <button
                      type="button"
                      onClick={() => updateCartQty(c.Kode_SKU, 1)}
                      className="rounded border border-white/15 p-1 text-[#c8c2b4] hover:bg-white/10"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => updateCartQty(c.Kode_SKU, -c.Qty)}
                      className="rounded p-1 text-rose-400 hover:bg-rose-500/15 ml-0.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Transaction Inputs */}
          <div className="grid grid-cols-2 gap-2.5 text-xs pt-2 border-t border-white/10">
            <div>
              <label className="block text-[#9b978c] mb-1">Tanggal Transaksi</label>
              <input
                type="date"
                value={tanggalTx}
                onChange={(e) => setTanggalTx(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#0e0f12] px-2.5 py-2 text-[#f3efe6]"
              />
            </div>
            <div>
              <label className="block text-[#9b978c] mb-1">Metode Bayar</label>
              <select
                value={metodeBayar}
                onChange={(e) => setMetodeBayar(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#0e0f12] px-2.5 py-2 text-[#f3efe6]"
              >
                <option value="QRIS">QRIS</option>
                <option value="Tunai">Tunai</option>
                <option value="Transfer Bank">Transfer Bank</option>
                <option value="Kartu Debit/EDC">Kartu Debit/EDC</option>
              </select>
            </div>
            <div>
              <label className="block text-[#9b978c] mb-1">Diskon Nominal (Rp)</label>
              <input
                type="number"
                min={0}
                value={diskonInput}
                onChange={(e) => setDiskonInput(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#0e0f12] px-2.5 py-2 text-[#f3efe6] tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[#9b978c] mb-1">Nama Kasir</label>
              <input
                value={kasirName}
                onChange={(e) => setKasirName(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#0e0f12] px-2.5 py-2 text-[#f3efe6]"
              />
            </div>
          </div>

          <div className="text-xs">
            <input
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              placeholder="Catatan pembeli / keterangan (opsional)"
              className="w-full rounded-lg border border-white/15 bg-[#0e0f12] px-3 py-2 text-[#f3efe6]"
            />
          </div>

          {/* Summary Totals */}
          <div className="space-y-1.5 border-t border-white/10 pt-3 text-xs tabular-nums">
            <div className="flex justify-between text-[#9b978c]">
              <span>Subtotal</span>
              <span>{formatRupiah(subtotal)}</span>
            </div>
            <div className="flex justify-between text-rose-300">
              <span>Diskon</span>
              <span>-{formatRupiah(diskonNominal)}</span>
            </div>
            <div className="flex justify-between text-base font-bold text-[#ebd094] pt-1">
              <span>Total Bayar</span>
              <span>{formatRupiah(totalBersih)}</span>
            </div>
          </div>

          <button
            type="button"
            disabled={cart.length === 0}
            onClick={handleCheckout}
            className="w-full rounded-xl bg-[#d6b46c] py-3 text-xs font-bold tracking-wide text-[#111215] hover:bg-[#e5c98b] disabled:opacity-40 transition-colors"
          >
            PROSES TRANSAKSI & TERBITKAN STRUK
          </button>

          {lastTx && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 flex items-center justify-between gap-2 text-xs">
              <div>
                <div className="font-semibold text-emerald-300">
                  Transaksi {lastTx.No_Invoice} tersimpan
                </div>
                <div className="text-[11px] text-emerald-200/80 tabular-nums">
                  {formatRupiah(lastTx.Total_Bersih)} · {lastTx.Metode_Bayar}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onPrintReceipt(lastTx)}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-400 px-3 py-1.5 font-semibold text-[#0e0f12] hover:bg-emerald-300 whitespace-nowrap"
              >
                <Receipt className="w-3.5 h-3.5" />
                Cetak Struk
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

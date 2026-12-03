import React, { useState, useMemo } from 'react';
import {
  ArrowRightLeft,
  Edit3,
  Receipt,
  RefreshCw,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import {
  ListEvent,
  LogMutasi,
  MitraEvent,
  ProdukPusat,
  TransaksiItem,
  TransaksiPos,
} from '../types/ryani';
import { formatRupiah } from '../utils/formatters';

interface MutasiReturViewProps {
  mode: 'mutasi' | 'retur';
  produk: ProdukPusat[];
  mitra: MitraEvent[];
  listEvent: ListEvent[];
  logMutasi: LogMutasi[];
  transaksi: TransaksiPos[];
  initialTransferSku?: string | null;
  onExecuteMutation: (params: {
    jenis: 'STOK_MASUK' | 'TRANSFER_MITRA' | 'ALOKASI_EVENT' | 'PENYESUAIAN';
    sku: string;
    qty: number;
    targetId?: string;
    keterangan: string;
  }) => void;
  onEditTransaction: (updatedTx: TransaksiPos) => void;
  onDeleteTransaction: (noInvoice: string) => void;
  onProcessReturnExchange: (params: {
    noInvoice: string;
    returnSku: string;
    returnQty: number;
    actionType: 'RETUR' | 'TUKAR';
    exchangeSku?: string;
    note: string;
  }) => void;
  onPrintReceipt: (tx: TransaksiPos) => void;
}

export const MutasiReturView: React.FC<MutasiReturViewProps> = ({
  mode,
  produk,
  mitra,
  listEvent,
  logMutasi,
  transaksi,
  initialTransferSku,
  onExecuteMutation,
  onEditTransaction,
  onDeleteTransaction,
  onProcessReturnExchange,
  onPrintReceipt,
}) => {
  // Mutasi Form State
  const [jenis, setJenis] = useState<'STOK_MASUK' | 'TRANSFER_MITRA' | 'ALOKASI_EVENT' | 'PENYESUAIAN'>(
    initialTransferSku ? 'TRANSFER_MITRA' : 'TRANSFER_MITRA'
  );
  const [sku, setSku] = useState<string>(initialTransferSku || produk[0]?.Kode_SKU || '');
  const [qty, setQty] = useState<string>('2');
  const [targetId, setTargetId] = useState<string>(
    mitra.find((m) => m.Tipe === 'MITRA')?.ID_Kanal || ''
  );
  const [keterangan, setKeterangan] = useState<string>('');

  // Edit Transaction Modal State
  const [editingTx, setEditingTx] = useState<TransaksiPos | null>(null);
  const [editDate, setEditDate] = useState('');
  const [editMetode, setEditMetode] = useState('');
  const [editDiskon, setEditDiskon] = useState('0');
  const [editCatatan, setEditCatatan] = useState('');
  const [editItems, setEditItems] = useState<TransaksiItem[]>([]);

  // Return / Exchange Modal State
  const [returnTx, setReturnTx] = useState<TransaksiPos | null>(null);
  const [returnSku, setReturnSku] = useState('');
  const [returnQty, setReturnQty] = useState('1');
  const [actionType, setActionType] = useState<'RETUR' | 'TUKAR'>('TUKAR');
  const [exchangeSku, setExchangeSku] = useState(produk[0]?.Kode_SKU || '');
  const [returnNote, setReturnNote] = useState('');

  const mitraList = useMemo(() => mitra.filter((m) => m.Tipe !== 'PUSAT'), [mitra]);
  const activeEvents = useMemo(
    () => listEvent.filter((e) => e.Status === 'AKTIF'),
    [listEvent]
  );

  const parseItems = (json: string): TransaksiItem[] => {
    try {
      const arr = JSON.parse(json);
      return Array.isArray(arr) ? arr : [];
    } catch {
      return [];
    }
  };

  const handleMutasiSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numQty = Number(qty) || 0;
    if (!sku || numQty === 0) return;
    onExecuteMutation({
      jenis,
      sku,
      qty: numQty,
      targetId:
        jenis === 'TRANSFER_MITRA'
          ? targetId || mitraList[0]?.ID_Kanal
          : jenis === 'ALOKASI_EVENT'
          ? targetId || activeEvents[0]?.ID_Event
          : undefined,
      keterangan: keterangan.trim() || jenis.replace('_', ' '),
    });
    setKeterangan('');
  };

  const openEditTx = (tx: TransaksiPos) => {
    setEditingTx(tx);
    setEditDate(tx.Tanggal_Transaksi);
    setEditMetode(tx.Metode_Bayar);
    setEditDiskon(String(tx.Diskon_Nominal));
    setEditCatatan(tx.Catatan);
    setEditItems(parseItems(tx.Detail_Items_JSON));
  };

  const saveEditTx = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTx) return;
    const validItems = editItems.filter((it) => it.Qty > 0);
    const sub = validItems.reduce((s, it) => s + it.Harga_Jual * it.Qty, 0);
    const disc = Math.min(sub, Math.max(0, Number(editDiskon) || 0));
    onEditTransaction({
      ...editingTx,
      Tanggal_Transaksi: editDate,
      Metode_Bayar: editMetode,
      Diskon_Nominal: disc,
      Subtotal: sub,
      Total_Bersih: Math.max(0, sub - disc),
      Catatan: editCatatan,
      Detail_Items_JSON: JSON.stringify(
        validItems.map((it) => ({ ...it, Subtotal_Item: it.Harga_Jual * it.Qty }))
      ),
    });
    setEditingTx(null);
  };

  const openReturnTx = (tx: TransaksiPos) => {
    const items = parseItems(tx.Detail_Items_JSON);
    setReturnTx(tx);
    setReturnSku(items[0]?.Kode_SKU || '');
    setReturnQty('1');
    setActionType('TUKAR');
    setExchangeSku(produk[0]?.Kode_SKU || '');
    setReturnNote('');
  };

  const submitReturnExchange = (e: React.FormEvent) => {
    e.preventDefault();
    if (!returnTx || !returnSku) return;
    onProcessReturnExchange({
      noInvoice: returnTx.No_Invoice,
      returnSku,
      returnQty: Math.max(1, Number(returnQty) || 1),
      actionType,
      exchangeSku: actionType === 'TUKAR' ? exchangeSku : undefined,
      note: returnNote.trim() || (actionType === 'TUKAR' ? 'Tukar ukuran/artikel' : 'Retur barang'),
    });
    setReturnTx(null);
  };

  if (mode === 'mutasi') {
    return (
      <div className="space-y-5">
        <div className="rounded-2xl border border-white/10 bg-[#15171c] p-5">
          <h2 className="font-editorial text-xl font-semibold text-[#f3efe6] mb-1">
            Mutasi Stok & Distribusi Barang
          </h2>
          <p className="text-xs text-[#9b978c] mb-4">
            Catat stok masuk produksi, kirim ke Mitra, alokasi Event, atau penyesuaian stok manual (dilindungi PIN bila aktif).
          </p>

          <form onSubmit={handleMutasiSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
            <div>
              <label className="block text-[#c8c2b4] mb-1">Jenis Mutasi</label>
              <select
                value={jenis}
                onChange={(e) => {
                  const val = e.target.value as typeof jenis;
                  setJenis(val);
                  if (val === 'TRANSFER_MITRA') setTargetId(mitraList[0]?.ID_Kanal || '');
                  if (val === 'ALOKASI_EVENT') setTargetId(activeEvents[0]?.ID_Event || '');
                }}
                className="w-full rounded-lg border border-white/15 bg-[#0e0f12] px-3 py-2.5 text-[#f3efe6]"
              >
                <option value="TRANSFER_MITRA">Kirim ke Mitra</option>
                <option value="ALOKASI_EVENT">Alokasi ke Event</option>
                <option value="STOK_MASUK">Stok Masuk Pusat (+)</option>
                <option value="PENYESUAIAN">Penyesuaian Manual (+/-)</option>
              </select>
            </div>

            <div>
              <label className="block text-[#c8c2b4] mb-1">Artikel (SKU)</label>
              <select
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#0e0f12] px-3 py-2.5 text-[#f3efe6]"
              >
                {produk.map((p) => (
                  <option key={p.Kode_SKU} value={p.Kode_SKU}>
                    {p.Kode_SKU} — {p.Nama_Barang} (Pusat: {p.Stok_Pusat})
                  </option>
                ))}
              </select>
            </div>

            {(jenis === 'TRANSFER_MITRA' || jenis === 'ALOKASI_EVENT') && (
              <div>
                <label className="block text-[#c8c2b4] mb-1">
                  {jenis === 'TRANSFER_MITRA' ? 'Mitra Tujuan' : 'Event Tujuan'}
                </label>
                <select
                  value={targetId}
                  onChange={(e) => setTargetId(e.target.value)}
                  className="w-full rounded-lg border border-white/15 bg-[#0e0f12] px-3 py-2.5 text-[#f3efe6]"
                >
                  {jenis === 'TRANSFER_MITRA'
                    ? mitraList.map((m) => (
                        <option key={m.ID_Kanal} value={m.ID_Kanal}>
                          {m.Nama_Kanal}
                        </option>
                      ))
                    : activeEvents.map((ev) => (
                        <option key={ev.ID_Event} value={ev.ID_Event}>
                          {ev.Nama_Event}
                        </option>
                      ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-[#c8c2b4] mb-1">Qty (pcs)</label>
              <input
                type="number"
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#0e0f12] px-3 py-2.5 text-[#f3efe6] tabular-nums"
              />
            </div>

            <div className="flex flex-col justify-end">
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#d6b46c] px-4 py-2.5 font-semibold text-[#111215] hover:bg-[#e5c98b]"
              >
                <ArrowRightLeft className="w-4 h-4" />
                Proses Mutasi
              </button>
            </div>

            <div className="sm:col-span-2 lg:col-span-5">
              <input
                value={keterangan}
                onChange={(e) => setKeterangan(e.target.value)}
                placeholder="Keterangan mutasi / nomor resi / alasan koreksi (opsional)"
                className="w-full rounded-lg border border-white/15 bg-[#0e0f12] px-3 py-2 text-[#f3efe6]"
              />
            </div>
          </form>
        </div>

        {/* Log Mutasi Ledger */}
        <div className="rounded-xl border border-white/10 bg-[#15171c] overflow-hidden">
          <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#f3efe6]">Riwayat LOG_MUTASI</h3>
            <span className="text-xs text-[#9b978c] tabular-nums">{logMutasi.length} entri</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#0e0f12] text-[#9b978c] border-b border-white/10">
                <tr>
                  <th className="py-2.5 px-3 font-medium">Waktu / ID</th>
                  <th className="py-2.5 px-3 font-medium">Jenis</th>
                  <th className="py-2.5 px-3 font-medium">Sumber → Tujuan</th>
                  <th className="py-2.5 px-3 font-medium">Artikel</th>
                  <th className="py-2.5 px-3 font-medium text-right">Qty</th>
                  <th className="py-2.5 px-3 font-medium">Keterangan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {logMutasi.map((l) => (
                  <tr key={l.ID_Mutasi} className="hover:bg-white/[0.02]">
                    <td className="py-2.5 px-3 tabular-nums whitespace-nowrap">
                      <div className="font-mono text-[#ebd094]">{l.ID_Mutasi}</div>
                      <div className="text-[11px] text-[#9b978c]">{l.Tanggal}</div>
                    </td>
                    <td className="py-2.5 px-3 font-medium text-[#f3efe6]">{l.Jenis_Mutasi}</td>
                    <td className="py-2.5 px-3 text-[#c8c2b4]">
                      {l.Sumber} → <span className="text-[#f3efe6]">{l.Tujuan}</span>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="text-[#f3efe6]">{l.Nama_Barang}</div>
                      <div className="font-mono text-[11px] text-[#9b978c]">{l.Kode_SKU}</div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold tabular-nums text-[#ebd094]">
                      {l.Qty}
                    </td>
                    <td className="py-2.5 px-3 text-[#9b978c]">{l.Keterangan}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // MODE === 'retur' (Retur, Tukar Barang & Edit Transaksi)
  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-white/10 bg-[#15171c] p-5">
        <h2 className="font-editorial text-xl font-semibold text-[#f3efe6] mb-1">
          Retur / Tukar Barang & Edit Transaksi POS
        </h2>
        <p className="text-xs text-[#9b978c]">
          Kelola penukaran ukuran/artikel, retur barang dengan pemulihan stok otomatis, maupun koreksi transaksi POS.
        </p>
      </div>

      <div className="rounded-xl border border-white/10 bg-[#15171c] overflow-hidden">
        <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[#f3efe6]">Daftar Transaksi (TRANSAKSI_POS)</h3>
          <span className="text-xs text-[#9b978c] tabular-nums">{transaksi.length} invoice</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#0e0f12] text-[#9b978c] border-b border-white/10">
              <tr>
                <th className="py-2.5 px-3 font-medium">Invoice / Tanggal</th>
                <th className="py-2.5 px-3 font-medium">Kanal & Item</th>
                <th className="py-2.5 px-3 font-medium">Status</th>
                <th className="py-2.5 px-3 font-medium text-right">Total Bersih</th>
                <th className="py-2.5 px-3 font-medium text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {transaksi.map((tx) => {
                const items = parseItems(tx.Detail_Items_JSON);
                return (
                  <tr key={tx.No_Invoice} className="hover:bg-white/[0.02] align-top">
                    <td className="py-3 px-3 tabular-nums whitespace-nowrap">
                      <div className="font-mono font-bold text-[#ebd094]">{tx.No_Invoice}</div>
                      <div className="text-[11px] text-[#9b978c]">{tx.Tanggal_Transaksi}</div>
                      <div className="text-[11px] text-[#9b978c]">{tx.Metode_Bayar}</div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-semibold text-[#f3efe6]">{tx.Nama_Kanal}</div>
                      <div className="mt-1 space-y-0.5 text-[11px] text-[#9b978c]">
                        {items.map((it, idx) => (
                          <div key={idx}>
                            {it.Nama_Barang} ({it.Qty}× {formatRupiah(it.Harga_Jual)})
                          </div>
                        ))}
                      </div>
                      {tx.Catatan && (
                        <div className="mt-1 text-[11px] italic text-[#d6b46c]/80">{tx.Catatan}</div>
                      )}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span
                        className={`text-[11px] font-semibold ${
                          tx.Status === 'LUNAS'
                            ? 'text-emerald-400'
                            : tx.Status === 'DIBATALKAN'
                            ? 'text-rose-400'
                            : 'text-amber-300'
                        }`}
                      >
                        {tx.Status}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right font-bold tabular-nums text-[#f3efe6] whitespace-nowrap">
                      {formatRupiah(tx.Total_Bersih)}
                    </td>
                    <td className="py-3 px-3 text-right whitespace-nowrap">
                      <div className="inline-flex flex-wrap justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => onPrintReceipt(tx)}
                          className="inline-flex items-center gap-1 rounded border border-white/15 px-2 py-1 text-[11px] text-[#c8c2b4] hover:bg-white/10"
                        >
                          <Receipt className="w-3 h-3" />
                          Struk
                        </button>
                        {tx.Status !== 'DIBATALKAN' && (
                          <>
                            <button
                              type="button"
                              onClick={() => openReturnTx(tx)}
                              className="inline-flex items-center gap-1 rounded border border-[#d6b46c]/40 bg-[#d6b46c]/10 px-2 py-1 text-[11px] text-[#ebd094] hover:bg-[#d6b46c]/20"
                            >
                              <Undo2 className="w-3 h-3" />
                              Retur / Tukar
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditTx(tx)}
                              className="inline-flex items-center gap-1 rounded border border-white/15 px-2 py-1 text-[11px] text-[#c8c2b4] hover:bg-white/10"
                            >
                              <Edit3 className="w-3 h-3" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteTransaction(tx.No_Invoice)}
                              className="inline-flex items-center gap-1 rounded border border-rose-500/30 px-2 py-1 text-[11px] text-rose-400 hover:bg-rose-500/15"
                            >
                              <Trash2 className="w-3 h-3" />
                              Hapus
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Transaction Modal */}
      {editingTx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg rounded-2xl border border-[#d6b46c]/30 bg-[#16181d] p-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold text-[#f3efe6]">
                Edit Transaksi {editingTx.No_Invoice}
              </h3>
              <button
                type="button"
                onClick={() => setEditingTx(null)}
                className="text-[#9b978c] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={saveEditTx} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#c8c2b4] mb-1">Tanggal</label>
                  <input
                    type="date"
                    value={editDate}
                    onChange={(e) => setEditDate(e.target.value)}
                    className="w-full rounded-lg border border-white/15 bg-[#0e0f12] px-3 py-2 text-[#f3efe6]"
                  />
                </div>
                <div>
                  <label className="block text-[#c8c2b4] mb-1">Metode Bayar</label>
                  <select
                    value={editMetode}
                    onChange={(e) => setEditMetode(e.target.value)}
                    className="w-full rounded-lg border border-white/15 bg-[#0e0f12] px-3 py-2 text-[#f3efe6]"
                  >
                    <option value="QRIS">QRIS</option>
                    <option value="Tunai">Tunai</option>
                    <option value="Transfer Bank">Transfer Bank</option>
                    <option value="Kartu Debit/EDC">Kartu Debit/EDC</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[#c8c2b4] mb-1">Kuantitas Item (Stok menyesuaikan otomatis)</label>
                <div className="space-y-2 rounded-lg border border-white/10 bg-[#0e0f12] p-2.5">
                  {editItems.map((it, idx) => (
                    <div key={it.Kode_SKU} className="flex items-center justify-between gap-2">
                      <span className="truncate text-[#f3efe6]">{it.Nama_Barang}</span>
                      <input
                        type="number"
                        min={0}
                        value={it.Qty}
                        onChange={(e) => {
                          const q = Math.max(0, Number(e.target.value) || 0);
                          setEditItems((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, Qty: q } : row))
                          );
                        }}
                        className="w-16 rounded border border-white/15 bg-[#16181d] px-2 py-1 text-right text-[#f3efe6] tabular-nums"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#c8c2b4] mb-1">Diskon Nominal (Rp)</label>
                  <input
                    type="number"
                    min={0}
                    value={editDiskon}
                    onChange={(e) => setEditDiskon(e.target.value)}
                    className="w-full rounded-lg border border-white/15 bg-[#0e0f12] px-3 py-2 text-[#f3efe6] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[#c8c2b4] mb-1">Catatan</label>
                  <input
                    value={editCatatan}
                    onChange={(e) => setEditCatatan(e.target.value)}
                    className="w-full rounded-lg border border-white/15 bg-[#0e0f12] px-3 py-2 text-[#f3efe6]"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setEditingTx(null)}
                  className="rounded-lg border border-white/15 px-4 py-2 text-[#c8c2b4]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#d6b46c] px-4 py-2 font-semibold text-[#111215]"
                >
                  Simpan Perubahan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Return / Exchange Modal */}
      {returnTx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#d6b46c]/30 bg-[#16181d] p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-semibold text-[#f3efe6]">
                Retur / Tukar Barang ({returnTx.No_Invoice})
              </h3>
              <button
                type="button"
                onClick={() => setReturnTx(null)}
                className="text-[#9b978c] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={submitReturnExchange} className="space-y-3 text-xs">
              <div>
                <label className="block text-[#c8c2b4] mb-1">Jenis Proses</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setActionType('TUKAR')}
                    className={`rounded-lg border py-2 font-semibold ${
                      actionType === 'TUKAR'
                        ? 'border-[#d6b46c] bg-[#d6b46c]/20 text-[#ebd094]'
                        : 'border-white/10 bg-[#0e0f12] text-[#9b978c]'
                    }`}
                  >
                    <RefreshCw className="w-3.5 h-3.5 inline mr-1" />
                    Tukar Barang
                  </button>
                  <button
                    type="button"
                    onClick={() => setActionType('RETUR')}
                    className={`rounded-lg border py-2 font-semibold ${
                      actionType === 'RETUR'
                        ? 'border-[#d6b46c] bg-[#d6b46c]/20 text-[#ebd094]'
                        : 'border-white/10 bg-[#0e0f12] text-[#9b978c]'
                    }`}
                  >
                    <Undo2 className="w-3.5 h-3.5 inline mr-1" />
                    Retur Kembali Stok
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[#c8c2b4] mb-1">Item yang Dikembalikan</label>
                <select
                  value={returnSku}
                  onChange={(e) => setReturnSku(e.target.value)}
                  className="w-full rounded-lg border border-white/15 bg-[#0e0f12] px-3 py-2 text-[#f3efe6]"
                >
                  {parseItems(returnTx.Detail_Items_JSON).map((it) => (
                    <option key={it.Kode_SKU} value={it.Kode_SKU}>
                      {it.Nama_Barang} (Qty beli: {it.Qty})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[#c8c2b4] mb-1">Qty Retur / Tukar</label>
                <input
                  type="number"
                  min={1}
                  max={
                    parseItems(returnTx.Detail_Items_JSON).find((i) => i.Kode_SKU === returnSku)
                      ?.Qty || 1
                  }
                  value={returnQty}
                  onChange={(e) => setReturnQty(e.target.value)}
                  className="w-full rounded-lg border border-white/15 bg-[#0e0f12] px-3 py-2 text-[#f3efe6] tabular-nums"
                />
              </div>

              {actionType === 'TUKAR' && (
                <div>
                  <label className="block text-[#c8c2b4] mb-1">Artikel Pengganti</label>
                  <select
                    value={exchangeSku}
                    onChange={(e) => setExchangeSku(e.target.value)}
                    className="w-full rounded-lg border border-white/15 bg-[#0e0f12] px-3 py-2 text-[#f3efe6]"
                  >
                    {produk.map((p) => (
                      <option key={p.Kode_SKU} value={p.Kode_SKU}>
                        {p.Kode_SKU} — {p.Nama_Barang} ({formatRupiah(p.Harga_Jual)})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-[#c8c2b4] mb-1">Alasan / Catatan</label>
                <input
                  value={returnNote}
                  onChange={(e) => setReturnNote(e.target.value)}
                  placeholder="Contoh: Tukar size M ke L"
                  className="w-full rounded-lg border border-white/15 bg-[#0e0f12] px-3 py-2 text-[#f3efe6]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setReturnTx(null)}
                  className="rounded-lg border border-white/15 px-3.5 py-2 text-[#c8c2b4]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#d6b46c] px-4 py-2 font-semibold text-[#111215]"
                >
                  Proses Sekarang
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

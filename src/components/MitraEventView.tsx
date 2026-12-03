import React, { useState, useMemo } from 'react';
import {
  ArrowLeftRight,
  Calendar,
  CheckCircle2,
  LockKeyhole,
  MapPin,
  Plus,
  Store,
  Undo2,
  X,
} from 'lucide-react';
import { ListEvent, MitraEvent, ProdukPusat, StokEvent, StokKanal } from '../types/ryani';
import { formatRupiah, generateId, todayISO } from '../utils/formatters';

interface MitraEventViewProps {
  activeTab: 'mitra' | 'event';
  produk: ProdukPusat[];
  mitra: MitraEvent[];
  stokKanal: StokKanal[];
  listEvent: ListEvent[];
  stokEvent: StokEvent[];
  onAddMitra: (m: MitraEvent) => void;
  onAddEvent: (ev: ListEvent) => void;
  onAllocateMitra: (kanalId: string, items: { sku: string; qty: number }[], note: string) => void;
  onReturnMitraToPusat: (kanalId: string, sku: string, qty: number) => void;
  onAllocateEvent: (eventId: string, items: { sku: string; qty: number }[], note: string) => void;
  onCloseEventAutoReturn: (eventId: string) => void;
}

export const MitraEventView: React.FC<MitraEventViewProps> = ({
  activeTab,
  produk,
  mitra,
  stokKanal,
  listEvent,
  stokEvent,
  onAddMitra,
  onAddEvent,
  onAllocateMitra,
  onReturnMitraToPusat,
  onAllocateEvent,
  onCloseEventAutoReturn,
}) => {
  const mitraOnly = useMemo(() => mitra.filter((m) => m.Tipe !== 'PUSAT'), [mitra]);

  const [selectedMitraId, setSelectedMitraId] = useState<string>(mitraOnly[0]?.ID_Kanal || '');
  const [selectedEventId, setSelectedEventId] = useState<string>(listEvent[0]?.ID_Event || '');

  // Modals
  const [showNewMitra, setShowNewMitra] = useState(false);
  const [mNama, setMNama] = useState('');
  const [mPic, setMPic] = useState('');
  const [mKontak, setMKontak] = useState('');
  const [mCatatan, setMCatatan] = useState('');

  const [showNewEvent, setShowNewEvent] = useState(false);
  const [eNama, setENama] = useState('');
  const [eLokasi, setELokasi] = useState('');
  const [eMulai, setEMulai] = useState(todayISO());
  const [eSelesai, setESelesai] = useState(todayISO());
  const [ePic, setEPic] = useState('');
  const [eTarget, setETarget] = useState('15000000');
  const [eCatatan, setECatatan] = useState('');

  // Bulk allocation drawer state
  const [bulkAllocOpen, setBulkAllocOpen] = useState(false);
  const [bulkQtyMap, setBulkQtyMap] = useState<Record<string, number>>({});
  const [bulkNote, setBulkNote] = useState('');

  const activeMitra = mitraOnly.find((m) => m.ID_Kanal === selectedMitraId) || mitraOnly[0];
  const activeMitraStock = useMemo(
    () => stokKanal.filter((s) => s.ID_Kanal === activeMitra?.ID_Kanal && s.Stok_Tersedia > 0),
    [stokKanal, activeMitra]
  );

  const activeEvent = listEvent.find((e) => e.ID_Event === selectedEventId) || listEvent[0];
  const activeEventStock = useMemo(
    () => stokEvent.filter((se) => se.ID_Event === activeEvent?.ID_Event),
    [stokEvent, activeEvent]
  );

  const handleCreateMitra = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mNama.trim()) return;
    const id = generateId('KNL');
    onAddMitra({
      ID_Kanal: id,
      Nama_Kanal: mNama.trim(),
      Tipe: 'MITRA',
      PIC: mPic.trim() || '-',
      Kontak: mKontak.trim() || '-',
      Status: 'AKTIF',
      Tanggal_Mulai: todayISO(),
      Catatan: mCatatan.trim(),
    });
    setSelectedMitraId(id);
    setMNama('');
    setMPic('');
    setMKontak('');
    setMCatatan('');
    setShowNewMitra(false);
  };

  const handleCreateEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!eNama.trim()) return;
    const id = generateId('EVT');
    onAddEvent({
      ID_Event: id,
      Nama_Event: eNama.trim(),
      Lokasi: eLokasi.trim() || '-',
      Tanggal_Mulai: eMulai,
      Tanggal_Selesai: eSelesai,
      PIC: ePic.trim() || 'Tim Event Ryani',
      Target_Omzet: Math.max(0, Number(eTarget) || 0),
      Status: 'AKTIF',
      Catatan: eCatatan.trim(),
    });
    setSelectedEventId(id);
    setENama('');
    setELokasi('');
    setEPic('');
    setECatatan('');
    setShowNewEvent(false);
  };

  const submitBulkAlloc = () => {
    const items = Object.entries(bulkQtyMap)
      .filter(([, qty]) => qty > 0)
      .map(([sku, qty]) => ({ sku, qty }));
    if (items.length === 0) return;

    if (activeTab === 'mitra' && activeMitra) {
      onAllocateMitra(activeMitra.ID_Kanal, items, bulkNote || 'Alokasi stok mitra');
    } else if (activeTab === 'event' && activeEvent) {
      onAllocateEvent(activeEvent.ID_Event, items, bulkNote || 'Alokasi stok event/bazar');
    }
    setBulkQtyMap({});
    setBulkNote('');
    setBulkAllocOpen(false);
  };

  return (
    <div className="space-y-5">
      {activeTab === 'mitra' ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#15171c] p-4">
            <div>
              <h2 className="font-editorial text-xl font-semibold text-[#f3efe6]">
                Mitra & Konsinyasi Butik
              </h2>
              <p className="text-xs text-[#9b978c] mt-0.5">
                Pantau stok tersebar di mitra (Lina Kartika, Pasar Kreatif, Galeri Braga) dan kirim stok dari Pusat.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setShowNewMitra(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-medium text-[#f3efe6] hover:bg-white/10"
              >
                <Plus className="w-3.5 h-3.5" />
                Mitra Baru
              </button>
              {activeMitra && (
                <button
                  type="button"
                  onClick={() => {
                    setBulkQtyMap({});
                    setBulkAllocOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#d6b46c] px-3.5 py-2 text-xs font-semibold text-[#111215] hover:bg-[#e5c98b]"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  Kirim Stok ke Mitra
                </button>
              )}
            </div>
          </div>

          {/* Mitra Selector Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {mitraOnly.map((m) => {
              const totalQty = stokKanal
                .filter((s) => s.ID_Kanal === m.ID_Kanal)
                .reduce((acc, s) => acc + s.Stok_Tersedia, 0);
              const isSelected = activeMitra?.ID_Kanal === m.ID_Kanal;
              return (
                <button
                  key={m.ID_Kanal}
                  type="button"
                  onClick={() => setSelectedMitraId(m.ID_Kanal)}
                  className={`text-left rounded-xl border p-4 transition-colors ${
                    isSelected
                      ? 'border-[#d6b46c] bg-[#1a1d24]'
                      : 'border-white/10 bg-[#15171c] hover:border-[#d6b46c]/40'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-semibold text-[#f3efe6]">
                      <Store className="w-4 h-4 text-[#d6b46c]" />
                      <span>{m.Nama_Kanal}</span>
                    </div>
                    <span className="text-[11px] font-medium text-emerald-400">{m.Status}</span>
                  </div>
                  <div className="mt-2 text-xs text-[#9b978c]">
                    PIC: {m.PIC} · {m.Kontak}
                  </div>
                  <div className="mt-2.5 text-sm font-bold text-[#ebd094] tabular-nums">
                    {totalQty} pcs tersedia
                  </div>
                </button>
              );
            })}
          </div>

          {/* Active Mitra Stock Table */}
          {activeMitra && (
            <div className="rounded-xl border border-white/10 bg-[#15171c] overflow-hidden">
              <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-[#f3efe6]">
                    Stok di {activeMitra.Nama_Kanal}
                  </h3>
                  <p className="text-[11px] text-[#9b978c]">{activeMitra.Catatan || 'Stok konsinyasi aktif'}</p>
                </div>
                <span className="text-xs text-[#ebd094] font-semibold tabular-nums">
                  {activeMitraStock.reduce((s, k) => s + k.Stok_Tersedia, 0)} pcs
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#0e0f12] text-[#9b978c] border-b border-white/10">
                    <tr>
                      <th className="py-2.5 px-3 font-medium">SKU / Artikel</th>
                      <th className="py-2.5 px-3 font-medium">Varian</th>
                      <th className="py-2.5 px-3 font-medium text-right">Harga Jual</th>
                      <th className="py-2.5 px-3 font-medium text-right">Stok Mitra</th>
                      <th className="py-2.5 px-3 font-medium text-right">Retur ke Pusat</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {activeMitraStock.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-[#9b978c]">
                          Belum ada stok dialokasikan ke mitra ini.
                        </td>
                      </tr>
                    ) : (
                      activeMitraStock.map((row) => (
                        <tr key={row.ID_Stok_Kanal} className="hover:bg-white/[0.02]">
                          <td className="py-2.5 px-3">
                            <div className="font-semibold text-[#f3efe6]">{row.Nama_Barang}</div>
                            <div className="font-mono text-[11px] text-[#9b978c]">{row.Kode_SKU}</div>
                          </td>
                          <td className="py-2.5 px-3 text-[#c8c2b4]">
                            {row.Warna} · {row.Ukuran}
                          </td>
                          <td className="py-2.5 px-3 text-right tabular-nums text-[#ebd094]">
                            {formatRupiah(row.Harga_Jual)}
                          </td>
                          <td className="py-2.5 px-3 text-right tabular-nums font-bold text-[#f3efe6]">
                            {row.Stok_Tersedia} pcs
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <button
                              type="button"
                              onClick={() => onReturnMitraToPusat(row.ID_Kanal, row.Kode_SKU, 1)}
                              className="inline-flex items-center gap-1 rounded border border-white/15 px-2.5 py-1 text-[11px] text-[#c8c2b4] hover:bg-white/5"
                            >
                              <Undo2 className="w-3 h-3" />
                              Retur 1 pcs
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      ) : (
        <>
          {/* EVENT & BAZAR (LIST_EVENT & STOK_EVENT) */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#15171c] p-4">
            <div>
              <h2 className="font-editorial text-xl font-semibold text-[#f3efe6]">
                Event & Bazar (LIST_EVENT & STOK_EVENT)
              </h2>
              <p className="text-xs text-[#9b978c] mt-0.5">
                Kelola jadwal bazar, alokasi stok event, pantau terjual vs sisa, dan tutup event dengan auto-retur sisa ke Pusat.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setShowNewEvent(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-medium text-[#f3efe6] hover:bg-white/10"
              >
                <Plus className="w-3.5 h-3.5" />
                Buat Event Baru
              </button>
              {activeEvent && activeEvent.Status === 'AKTIF' && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setBulkQtyMap({});
                      setBulkAllocOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#d6b46c] px-3.5 py-2 text-xs font-semibold text-[#111215] hover:bg-[#e5c98b]"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5" />
                    Alokasi Stok Event
                  </button>
                  <button
                    type="button"
                    onClick={() => onCloseEventAutoReturn(activeEvent.ID_Event)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-500/15 px-3.5 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/25"
                  >
                    <LockKeyhole className="w-3.5 h-3.5" />
                    Tutup Event & Auto-Retur Sisa
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {listEvent.map((ev) => {
              const rows = stokEvent.filter((s) => s.ID_Event === ev.ID_Event);
              const totalAlokasi = rows.reduce((s, r) => s + r.Stok_Alokasi, 0);
              const totalTerjual = rows.reduce((s, r) => s + r.Stok_Terjual, 0);
              const totalSisa = rows.reduce((s, r) => s + r.Stok_Sisa, 0);
              const isSelected = activeEvent?.ID_Event === ev.ID_Event;
              return (
                <button
                  key={ev.ID_Event}
                  type="button"
                  onClick={() => setSelectedEventId(ev.ID_Event)}
                  className={`text-left rounded-xl border p-4 transition-colors ${
                    isSelected
                      ? 'border-[#d6b46c] bg-[#1a1d24]'
                      : 'border-white/10 bg-[#15171c] hover:border-[#d6b46c]/40'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-sm font-semibold text-[#f3efe6]">{ev.Nama_Event}</div>
                    <span
                      className={`text-[11px] font-semibold ${
                        ev.Status === 'AKTIF' ? 'text-emerald-400' : 'text-[#9b978c]'
                      }`}
                    >
                      {ev.Status}
                    </span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-[#9b978c]">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3 h-3" /> {ev.Lokasi}
                    </span>
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Calendar className="w-3 h-3" /> {ev.Tanggal_Mulai} s/d {ev.Tanggal_Selesai}
                    </span>
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2 border-t border-white/10 pt-2.5 text-xs tabular-nums">
                    <div>
                      <div className="text-[#9b978c]">Alokasi</div>
                      <div className="font-bold text-[#f3efe6]">{totalAlokasi} pcs</div>
                    </div>
                    <div>
                      <div className="text-[#9b978c]">Terjual</div>
                      <div className="font-bold text-emerald-400">{totalTerjual} pcs</div>
                    </div>
                    <div>
                      <div className="text-[#9b978c]">Sisa Booth</div>
                      <div className="font-bold text-[#ebd094]">{totalSisa} pcs</div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {activeEvent && (
            <div className="rounded-xl border border-white/10 bg-[#15171c] overflow-hidden">
              <div className="px-4 py-3 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-[#f3efe6]">
                    Rincian Stok Event: {activeEvent.Nama_Event}
                  </h3>
                  <p className="text-[11px] text-[#9b978c]">
                    PIC: {activeEvent.PIC} · Target Omzet: {formatRupiah(activeEvent.Target_Omzet)}
                  </p>
                </div>
                {activeEvent.Status === 'DITUTUP' && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Event Ditutup (Sisa sudah diretur ke Pusat)
                  </span>
                )}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#0e0f12] text-[#9b978c] border-b border-white/10">
                    <tr>
                      <th className="py-2.5 px-3 font-medium">SKU / Artikel</th>
                      <th className="py-2.5 px-3 font-medium">Varian</th>
                      <th className="py-2.5 px-3 font-medium text-right">Alokasi</th>
                      <th className="py-2.5 px-3 font-medium text-right">Terjual</th>
                      <th className="py-2.5 px-3 font-medium text-right">Sisa Event</th>
                      <th className="py-2.5 px-3 font-medium text-right">Harga Jual</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {activeEventStock.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-[#9b978c]">
                          Belum ada stok dialokasikan untuk event ini.
                        </td>
                      </tr>
                    ) : (
                      activeEventStock.map((row) => (
                        <tr key={row.ID_Stok_Event} className="hover:bg-white/[0.02]">
                          <td className="py-2.5 px-3">
                            <div className="font-semibold text-[#f3efe6]">{row.Nama_Barang}</div>
                            <div className="font-mono text-[11px] text-[#9b978c]">{row.Kode_SKU}</div>
                          </td>
                          <td className="py-2.5 px-3 text-[#c8c2b4]">
                            {row.Warna} · {row.Ukuran}
                          </td>
                          <td className="py-2.5 px-3 text-right tabular-nums">{row.Stok_Alokasi}</td>
                          <td className="py-2.5 px-3 text-right tabular-nums text-emerald-400 font-semibold">
                            {row.Stok_Terjual}
                          </td>
                          <td className="py-2.5 px-3 text-right tabular-nums font-bold text-[#ebd094]">
                            {row.Stok_Sisa} pcs
                          </td>
                          <td className="py-2.5 px-3 text-right tabular-nums">
                            {formatRupiah(row.Harga_Jual)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {/* Bulk Allocation Modal */}
      {bulkAllocOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-2xl rounded-2xl border border-[#d6b46c]/30 bg-[#16181d] p-5 max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="font-editorial text-lg font-semibold text-[#f3efe6]">
                  Alokasi Massal dari Gudang Pusat
                </h3>
                <p className="text-xs text-[#9b978c]">
                  Tujuan:{' '}
                  <strong className="text-[#ebd094]">
                    {activeTab === 'mitra' ? activeMitra?.Nama_Kanal : activeEvent?.Nama_Event}
                  </strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBulkAllocOpen(false)}
                className="rounded p-1 text-[#9b978c] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mb-3">
              <input
                value={bulkNote}
                onChange={(e) => setBulkNote(e.target.value)}
                placeholder="Catatan pengiriman / surat jalan (opsional)"
                className="w-full rounded-lg border border-white/15 bg-[#0e0f12] px-3 py-2 text-xs text-[#f3efe6]"
              />
            </div>

            <div className="flex-1 overflow-y-auto border border-white/10 rounded-xl divide-y divide-white/5">
              {produk.map((p) => {
                const qty = bulkQtyMap[p.Kode_SKU] || 0;
                return (
                  <div
                    key={p.Kode_SKU}
                    className="flex items-center justify-between gap-3 px-3 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-[#f3efe6] truncate">{p.Nama_Barang}</div>
                      <div className="text-[11px] text-[#9b978c] tabular-nums">
                        {p.Kode_SKU} · Stok Pusat: <strong>{p.Stok_Pusat} pcs</strong>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <input
                        type="number"
                        min={0}
                        max={p.Stok_Pusat}
                        value={qty || ''}
                        placeholder="0"
                        onChange={(e) => {
                          const v = Math.max(0, Math.min(p.Stok_Pusat, Number(e.target.value) || 0));
                          setBulkQtyMap((prev) => ({ ...prev, [p.Kode_SKU]: v }));
                        }}
                        className="w-20 rounded-lg border border-white/15 bg-[#0e0f12] px-2.5 py-1.5 text-right text-[#f3efe6] tabular-nums"
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex justify-end gap-2 pt-4">
              <button
                type="button"
                onClick={() => setBulkAllocOpen(false)}
                className="rounded-lg border border-white/15 px-4 py-2 text-xs text-[#c8c2b4]"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={submitBulkAlloc}
                className="rounded-lg bg-[#d6b46c] px-4 py-2 text-xs font-semibold text-[#111215]"
              >
                Kirim Alokasi Sekarang
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Tambah Mitra */}
      {showNewMitra && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#d6b46c]/30 bg-[#16181d] p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-semibold text-[#f3efe6]">Tambah Mitra Baru</h3>
              <button
                type="button"
                onClick={() => setShowNewMitra(false)}
                className="text-[#9b978c] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateMitra} className="space-y-3 text-xs">
              <div>
                <label className="block text-[#c8c2b4] mb-1">Nama Mitra / Galeri *</label>
                <input
                  required
                  value={mNama}
                  onChange={(e) => setMNama(e.target.value)}
                  placeholder="Contoh: Butik Muslimah Setiabudi"
                  className="w-full rounded-lg border border-white/15 bg-[#0e0f12] px-3 py-2 text-[#f3efe6]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#c8c2b4] mb-1">Nama PIC</label>
                  <input
                    value={mPic}
                    onChange={(e) => setMPic(e.target.value)}
                    className="w-full rounded-lg border border-white/15 bg-[#0e0f12] px-3 py-2 text-[#f3efe6]"
                  />
                </div>
                <div>
                  <label className="block text-[#c8c2b4] mb-1">Kontak WA</label>
                  <input
                    value={mKontak}
                    onChange={(e) => setMKontak(e.target.value)}
                    className="w-full rounded-lg border border-white/15 bg-[#0e0f12] px-3 py-2 text-[#f3efe6]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[#c8c2b4] mb-1">Catatan</label>
                <input
                  value={mCatatan}
                  onChange={(e) => setMCatatan(e.target.value)}
                  className="w-full rounded-lg border border-white/15 bg-[#0e0f12] px-3 py-2 text-[#f3efe6]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewMitra(false)}
                  className="rounded-lg border border-white/15 px-3.5 py-2 text-[#c8c2b4]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#d6b46c] px-4 py-2 font-semibold text-[#111215]"
                >
                  Simpan Mitra
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Tambah Event */}
      {showNewEvent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#d6b46c]/30 bg-[#16181d] p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-semibold text-[#f3efe6]">Buat Event / Bazar Baru</h3>
              <button
                type="button"
                onClick={() => setShowNewEvent(false)}
                className="text-[#9b978c] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateEvent} className="space-y-3 text-xs">
              <div>
                <label className="block text-[#c8c2b4] mb-1">Nama Event / Bazar *</label>
                <input
                  required
                  value={eNama}
                  onChange={(e) => setENama(e.target.value)}
                  placeholder="Contoh: Ramadhan Modest Fair 2026"
                  className="w-full rounded-lg border border-white/15 bg-[#0e0f12] px-3 py-2 text-[#f3efe6]"
                />
              </div>
              <div>
                <label className="block text-[#c8c2b4] mb-1">Lokasi</label>
                <input
                  value={eLokasi}
                  onChange={(e) => setELokasi(e.target.value)}
                  className="w-full rounded-lg border border-white/15 bg-[#0e0f12] px-3 py-2 text-[#f3efe6]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#c8c2b4] mb-1">Tgl Mulai</label>
                  <input
                    type="date"
                    value={eMulai}
                    onChange={(e) => setEMulai(e.target.value)}
                    className="w-full rounded-lg border border-white/15 bg-[#0e0f12] px-3 py-2 text-[#f3efe6]"
                  />
                </div>
                <div>
                  <label className="block text-[#c8c2b4] mb-1">Tgl Selesai</label>
                  <input
                    type="date"
                    value={eSelesai}
                    onChange={(e) => setESelesai(e.target.value)}
                    className="w-full rounded-lg border border-white/15 bg-[#0e0f12] px-3 py-2 text-[#f3efe6]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#c8c2b4] mb-1">PIC Booth</label>
                  <input
                    value={ePic}
                    onChange={(e) => setEPic(e.target.value)}
                    className="w-full rounded-lg border border-white/15 bg-[#0e0f12] px-3 py-2 text-[#f3efe6]"
                  />
                </div>
                <div>
                  <label className="block text-[#c8c2b4] mb-1">Target Omzet (Rp)</label>
                  <input
                    type="number"
                    min={0}
                    value={eTarget}
                    onChange={(e) => setETarget(e.target.value)}
                    className="w-full rounded-lg border border-white/15 bg-[#0e0f12] px-3 py-2 text-[#f3efe6] tabular-nums"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[#c8c2b4] mb-1">Catatan</label>
                <input
                  value={eCatatan}
                  onChange={(e) => setECatatan(e.target.value)}
                  className="w-full rounded-lg border border-white/15 bg-[#0e0f12] px-3 py-2 text-[#f3efe6]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewEvent(false)}
                  className="rounded-lg border border-white/15 px-3.5 py-2 text-[#c8c2b4]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#d6b46c] px-4 py-2 font-semibold text-[#111215]"
                >
                  Simpan Event
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

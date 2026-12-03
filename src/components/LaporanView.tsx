import React, { useState, useMemo } from 'react';
import { Calculator, FileSpreadsheet, Printer } from 'lucide-react';
import {
  ListEvent,
  MitraEvent,
  ProdukPusat,
  TransaksiItem,
  TransaksiPos,
} from '../types/ryani';
import { formatRupiah, todayISO } from '../utils/formatters';

interface LaporanViewProps {
  produk: ProdukPusat[];
  mitra: MitraEvent[];
  listEvent: ListEvent[];
  transaksi: TransaksiPos[];
  onPrintSalesReport: (params: {
    transactions: TransaksiPos[];
    kanalLabel: string;
    dateFrom: string;
    dateTo: string;
    includeHpp: boolean;
    notes: string;
  }) => void;
  onPrintStockReport: (includeHpp: boolean) => void;
}

export const LaporanView: React.FC<LaporanViewProps> = ({
  produk,
  mitra,
  listEvent,
  transaksi,
  onPrintSalesReport,
  onPrintStockReport,
}) => {
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>(todayISO());
  const [kanalFilter, setKanalFilter] = useState<string>('ALL');
  const [includeHppPrint, setIncludeHppPrint] = useState<boolean>(true);
  const [reportNotes, setReportNotes] = useState<string>('');

  // HPP Profit Simulator State
  const [simSku, setSimSku] = useState<string>(produk[0]?.Kode_SKU || '');
  const [simQty, setSimQty] = useState<string>('10');
  const [simDiskonPct, setSimDiskonPct] = useState<string>('0');
  const [simBiayaOps, setSimBiayaOps] = useState<string>('0');

  const parseItems = (json: string): TransaksiItem[] => {
    try {
      const arr = JSON.parse(json);
      return Array.isArray(arr) ? arr : [];
    } catch {
      return [];
    }
  };

  const filteredTx = useMemo(() => {
    return transaksi.filter((tx) => {
      if (tx.Status === 'DIBATALKAN') return false;
      if (kanalFilter !== 'ALL' && tx.ID_Kanal !== kanalFilter) return false;
      if (dateFrom && tx.Tanggal_Transaksi < dateFrom) return false;
      if (dateTo && tx.Tanggal_Transaksi > dateTo) return false;
      return true;
    });
  }, [transaksi, kanalFilter, dateFrom, dateTo]);

  const metrics = useMemo(() => {
    const omzetKotor = filteredTx.reduce((s, t) => s + t.Subtotal, 0);
    const totalDiskon = filteredTx.reduce((s, t) => s + t.Diskon_Nominal, 0);
    const totalBersih = filteredTx.reduce((s, t) => s + t.Total_Bersih, 0);
    const totalHpp = filteredTx.reduce((s, t) => {
      const items = parseItems(t.Detail_Items_JSON);
      return s + items.reduce((a, it) => a + (it.Harga_Modal || 0) * it.Qty, 0);
    }, 0);
    const labaKotor = totalBersih - totalHpp;
    const marginPct = totalBersih > 0 ? (labaKotor / totalBersih) * 100 : 0;
    return { omzetKotor, totalDiskon, totalBersih, totalHpp, labaKotor, marginPct };
  }, [filteredTx]);

  const kanalLabel = useMemo(() => {
    if (kanalFilter === 'ALL') return 'Semua Kanal (Pusat, Mitra & Event)';
    const m = mitra.find((x) => x.ID_Kanal === kanalFilter);
    if (m) return m.Nama_Kanal;
    const ev = listEvent.find((x) => x.ID_Event === kanalFilter);
    if (ev) return `Event: ${ev.Nama_Event}`;
    return kanalFilter;
  }, [kanalFilter, mitra, listEvent]);

  // HPP Simulator calculation
  const simProduct = produk.find((p) => p.Kode_SKU === simSku) || produk[0];
  const simCalc = useMemo(() => {
    if (!simProduct) return null;
    const qty = Math.max(1, Number(simQty) || 1);
    const discPct = Math.min(90, Math.max(0, Number(simDiskonPct) || 0));
    const ops = Math.max(0, Number(simBiayaOps) || 0);
    const gross = simProduct.Harga_Jual * qty;
    const net = gross * (1 - discPct / 100);
    const modal = simProduct.Harga_Modal * qty;
    const profit = net - modal - ops;
    const margin = net > 0 ? (profit / net) * 100 : 0;
    return { gross, net, modal, profit, margin };
  }, [simProduct, simQty, simDiskonPct, simBiayaOps]);

  return (
    <div className="space-y-5">
      {/* Filter & Print Action Bar */}
      <div className="rounded-2xl border border-white/10 bg-[#15171c] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-editorial text-xl font-semibold text-[#f3efe6]">
              Laporan Penjualan & Kalkulator Laba (HPP)
            </h2>
            <p className="text-xs text-[#9b978c] mt-0.5">
              Analisis omzet kotor, diskon, total bersih, HPP modal, serta cetak PDF format editorial A4 RYaNi.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onPrintStockReport(includeHppPrint)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-[#f3efe6] hover:bg-white/10"
            >
              <FileSpreadsheet className="w-4 h-4 text-[#d6b46c]" />
              Cetak Laporan Stok (A4)
            </button>
            <button
              type="button"
              onClick={() =>
                onPrintSalesReport({
                  transactions: filteredTx,
                  kanalLabel,
                  dateFrom,
                  dateTo,
                  includeHpp: includeHppPrint,
                  notes: reportNotes,
                })
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#d6b46c] px-4 py-2 text-xs font-bold text-[#111215] hover:bg-[#e5c98b]"
            >
              <Printer className="w-4 h-4" />
              Cetak / PDF Laporan Penjualan
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs pt-2 border-t border-white/10">
          <div>
            <label className="block text-[#9b978c] mb-1">Kanal Penjualan</label>
            <select
              value={kanalFilter}
              onChange={(e) => setKanalFilter(e.target.value)}
              className="w-full rounded-lg border border-white/15 bg-[#0e0f12] px-3 py-2 text-[#f3efe6]"
            >
              <option value="ALL">Semua Kanal</option>
              {mitra.map((m) => (
                <option key={m.ID_Kanal} value={m.ID_Kanal}>
                  {m.Nama_Kanal}
                </option>
              ))}
              {listEvent.map((ev) => (
                <option key={ev.ID_Event} value={ev.ID_Event}>
                  Event: {ev.Nama_Event}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[#9b978c] mb-1">Dari Tanggal</label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full rounded-lg border border-white/15 bg-[#0e0f12] px-3 py-2 text-[#f3efe6]"
            />
          </div>
          <div>
            <label className="block text-[#9b978c] mb-1">Sampai Tanggal</label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full rounded-lg border border-white/15 bg-[#0e0f12] px-3 py-2 text-[#f3efe6]"
            />
          </div>
          <div className="flex items-end pb-1">
            <label className="inline-flex items-center gap-2 cursor-pointer text-[#c8c2b4]">
              <input
                type="checkbox"
                checked={includeHppPrint}
                onChange={(e) => setIncludeHppPrint(e.target.checked)}
                className="accent-[#d6b46c] w-4 h-4"
              />
              Sertakan HPP & Laba pada PDF
            </label>
          </div>
        </div>

        <div className="text-xs">
          <input
            value={reportNotes}
            onChange={(e) => setReportNotes(e.target.value)}
            placeholder="Catatan khusus di bagian bawah laporan cetak (opsional)"
            className="w-full rounded-lg border border-white/15 bg-[#0e0f12] px-3 py-2 text-[#f3efe6]"
          />
        </div>
      </div>

      {/* KPI Metrics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 tabular-nums">
        <div className="rounded-xl border border-white/10 bg-[#15171c] p-4">
          <div className="text-xs text-[#9b978c]">Omzet Kotor</div>
          <div className="mt-1 text-lg font-bold text-[#f3efe6]">
            {formatRupiah(metrics.omzetKotor)}
          </div>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#15171c] p-4">
          <div className="text-xs text-[#9b978c]">Total Diskon</div>
          <div className="mt-1 text-lg font-bold text-rose-400">
            -{formatRupiah(metrics.totalDiskon)}
          </div>
        </div>
        <div className="rounded-xl border border-[#d6b46c]/30 bg-[#1a1d24] p-4">
          <div className="text-xs text-[#d6b46c]">Total Penjualan Bersih</div>
          <div className="mt-1 text-lg font-bold text-[#ebd094]">
            {formatRupiah(metrics.totalBersih)}
          </div>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#15171c] p-4">
          <div className="text-xs text-[#9b978c]">Total Modal (HPP)</div>
          <div className="mt-1 text-lg font-bold text-[#c8c2b4]">
            {formatRupiah(metrics.totalHpp)}
          </div>
        </div>
        <div className="col-span-2 lg:col-span-1 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4">
          <div className="text-xs text-emerald-300">Estimasi Laba Bersih</div>
          <div className="mt-1 text-lg font-bold text-emerald-300">
            {formatRupiah(metrics.labaKotor)}
          </div>
          <div className="text-[11px] text-emerald-200/80">
            Margin: {metrics.marginPct.toFixed(1)}%
          </div>
        </div>
      </div>

      {/* Interactive HPP & Margin Calculator */}
      {simProduct && simCalc && (
        <div className="rounded-2xl border border-[#d6b46c]/25 bg-[#15171c] p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Calculator className="w-4 h-4 text-[#d6b46c]" />
            <h3 className="text-sm font-semibold text-[#f3efe6]">
              Kalkulator Simulasi Laba & Margin (HPP)
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div>
              <label className="block text-[#9b978c] mb-1">Pilih Artikel</label>
              <select
                value={simSku}
                onChange={(e) => setSimSku(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#0e0f12] px-3 py-2 text-[#f3efe6]"
              >
                {produk.map((p) => (
                  <option key={p.Kode_SKU} value={p.Kode_SKU}>
                    {p.Nama_Barang} (HPP {formatRupiah(p.Harga_Modal)})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[#9b978c] mb-1">Target Qty Terjual (pcs)</label>
              <input
                type="number"
                min={1}
                value={simQty}
                onChange={(e) => setSimQty(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#0e0f12] px-3 py-2 text-[#f3efe6] tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[#9b978c] mb-1">Diskon Promo / Komisi Mitra (%)</label>
              <input
                type="number"
                min={0}
                max={90}
                value={simDiskonPct}
                onChange={(e) => setSimDiskonPct(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#0e0f12] px-3 py-2 text-[#f3efe6] tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[#9b978c] mb-1">Biaya Operasional / Booth (Rp)</label>
              <input
                type="number"
                min={0}
                value={simBiayaOps}
                onChange={(e) => setSimBiayaOps(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#0e0f12] px-3 py-2 text-[#f3efe6] tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-xl border border-white/10 bg-[#0e0f12] p-3.5 text-xs tabular-nums">
            <div>
              <div className="text-[#9b978c]">Proyeksi Omzet Bersih</div>
              <div className="text-sm font-bold text-[#f3efe6] mt-0.5">
                {formatRupiah(simCalc.net)}
              </div>
            </div>
            <div>
              <div className="text-[#9b978c]">Total Modal HPP</div>
              <div className="text-sm font-bold text-[#c8c2b4] mt-0.5">
                {formatRupiah(simCalc.modal)}
              </div>
            </div>
            <div>
              <div className="text-[#9b978c]">Estimasi Laba Bersih</div>
              <div
                className={`text-sm font-bold mt-0.5 ${
                  simCalc.profit >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {formatRupiah(simCalc.profit)}
              </div>
            </div>
            <div>
              <div className="text-[#9b978c]">Margin Bersih</div>
              <div className="text-sm font-bold text-[#ebd094] mt-0.5">
                {simCalc.margin.toFixed(1)}%
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Filtered Transactions Table */}
      <div className="rounded-xl border border-white/10 bg-[#15171c] overflow-hidden">
        <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[#f3efe6]">Rincian Penjualan Periode Terpilih</h3>
          <span className="text-xs text-[#9b978c] tabular-nums">{filteredTx.length} transaksi</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#0e0f12] text-[#9b978c] border-b border-white/10">
              <tr>
                <th className="py-2.5 px-3 font-medium">Invoice / Tanggal</th>
                <th className="py-2.5 px-3 font-medium">Kanal</th>
                <th className="py-2.5 px-3 font-medium text-right">Subtotal</th>
                <th className="py-2.5 px-3 font-medium text-right">Diskon</th>
                <th className="py-2.5 px-3 font-medium text-right">Total Bersih</th>
                <th className="py-2.5 px-3 font-medium text-right">Laba (HPP)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filteredTx.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-[#9b978c]">
                    Belum ada transaksi pada rentang tanggal/kanal ini.
                  </td>
                </tr>
              ) : (
                filteredTx.map((tx) => {
                  const items = parseItems(tx.Detail_Items_JSON);
                  const txHpp = items.reduce((s, it) => s + (it.Harga_Modal || 0) * it.Qty, 0);
                  const txLaba = tx.Total_Bersih - txHpp;
                  return (
                    <tr key={tx.No_Invoice} className="hover:bg-white/[0.02]">
                      <td className="py-2.5 px-3 tabular-nums">
                        <div className="font-mono font-semibold text-[#ebd094]">{tx.No_Invoice}</div>
                        <div className="text-[11px] text-[#9b978c]">{tx.Tanggal_Transaksi}</div>
                      </td>
                      <td className="py-2.5 px-3 text-[#f3efe6]">
                        <div>{tx.Nama_Kanal}</div>
                        <div className="text-[11px] text-[#9b978c]">{tx.Metode_Bayar}</div>
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums">
                        {formatRupiah(tx.Subtotal)}
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums text-rose-400">
                        {tx.Diskon_Nominal > 0 ? `-${formatRupiah(tx.Diskon_Nominal)}` : 'Rp 0'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-bold tabular-nums text-[#f3efe6]">
                        {formatRupiah(tx.Total_Bersih)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-semibold tabular-nums text-emerald-400">
                        {formatRupiah(txLaba)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

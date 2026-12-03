import React from 'react';
import { Printer, X, FileText, Receipt, Tag } from 'lucide-react';
import {
  AppSettings,
  ProdukPusat,
  StokEvent,
  StokKanal,
  TransaksiItem,
  TransaksiPos,
} from '../types/ryani';
import { formatRupiah, todayISO } from '../utils/formatters';

export type PrintDocumentType =
  | { kind: 'receipt'; tx: TransaksiPos; mode: '58mm' | '80mm' | 'ringkas' }
  | {
      kind: 'sales_report';
      transactions: TransaksiPos[];
      kanalLabel: string;
      dateFrom: string;
      dateTo: string;
      includeHpp: boolean;
      notes: string;
    }
  | {
      kind: 'stock_report';
      produk: ProdukPusat[];
      stokKanal: StokKanal[];
      stokEvent: StokEvent[];
      kanalFilterLabel: string;
      includeHpp: boolean;
    }
  | { kind: 'label'; product: ProdukPusat };

interface PrintViewProps {
  doc: PrintDocumentType | null;
  logoSrc: string;
  settings: AppSettings;
  onClose: () => void;
  onChangeReceiptMode?: (mode: '58mm' | '80mm' | 'ringkas') => void;
}

export const PrintView: React.FC<PrintViewProps> = ({
  doc,
  logoSrc,
  settings,
  onClose,
  onChangeReceiptMode,
}) => {
  if (!doc) return null;

  const parseItems = (json: string): TransaksiItem[] => {
    try {
      const arr = JSON.parse(json);
      return Array.isArray(arr) ? arr : [];
    } catch {
      return [];
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black/85 backdrop-blur-sm overflow-y-auto print:static print:bg-white print:overflow-visible">
      {/* Toolbar (hidden on print) */}
      <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#14161b] px-4 py-3 no-print">
        <div className="flex items-center gap-2.5 text-sm font-medium text-[#f3efe6]">
          {doc.kind === 'receipt' ? (
            <Receipt className="w-4 h-4 text-[#d6b46c]" />
          ) : doc.kind === 'label' ? (
            <Tag className="w-4 h-4 text-[#d6b46c]" />
          ) : (
            <FileText className="w-4 h-4 text-[#d6b46c]" />
          )}
          <span>
            {doc.kind === 'receipt'
              ? `Pratinjau Struk ${doc.tx.No_Invoice}`
              : doc.kind === 'sales_report'
              ? 'Pratinjau Laporan Penjualan (A4 / PDF)'
              : doc.kind === 'stock_report'
              ? 'Pratinjau Laporan Stok (A4 / PDF)'
              : `Pratinjau Label SKU ${doc.product.Kode_SKU}`}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {doc.kind === 'receipt' && onChangeReceiptMode && (
            <div className="flex items-center rounded-lg bg-[#0e0f12] p-1 border border-white/10">
              {(['58mm', '80mm', 'ringkas'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => onChangeReceiptMode(m)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                    doc.mode === m
                      ? 'bg-[#d6b46c] text-[#111215]'
                      : 'text-[#9b978c] hover:text-[#f3efe6]'
                  }`}
                >
                  {m === 'ringkas' ? 'Ringkas' : `Thermal ${m}`}
                </button>
              ))}
            </div>
          )}
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#d6b46c] px-4 py-2 text-xs font-semibold text-[#111215] hover:bg-[#e4c683] transition-colors"
          >
            <Printer className="w-4 h-4" />
            Cetak / Simpan PDF
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-3 py-2 text-xs font-medium text-[#c8c2b4] hover:bg-white/5"
          >
            <X className="w-4 h-4" />
            Tutup
          </button>
        </div>
      </div>

      {/* Printable Document Canvas */}
      <div className="flex-1 flex justify-center p-4 sm:p-8 print:p-0 print:block">
        {doc.kind === 'receipt' && (
          <div
            className={`relative bg-white text-[#111827] shadow-2xl print:shadow-none mx-auto overflow-hidden ${
              doc.mode === '58mm'
                ? 'w-[240px] p-3 text-[11px]'
                : doc.mode === '80mm'
                ? 'w-[320px] p-4 text-[12px]'
                : 'w-[360px] p-5 text-[12px] rounded-md'
            }`}
            style={{ fontFamily: "'Courier New', Courier, monospace" }}
          >
            {/* Watermark logo RYaNi samar di area isi struk */}
            {settings.tampilWatermark && (
              <div
                className="pointer-events-none absolute inset-0 flex items-center justify-center"
                aria-hidden="true"
              >
                <img
                  src={logoSrc}
                  alt=""
                  className="w-44 h-44 object-contain opacity-[0.08] grayscale"
                />
              </div>
            )}

            <div className="relative z-10">
              {/* Header Struk */}
              <div className="text-center border-b border-dashed border-gray-400 pb-2.5 mb-2.5">
                <div className="mx-auto mb-1.5 w-24 h-16 bg-[#0d0e11] rounded px-1.5 py-1 flex items-center justify-center">
                  <img src={logoSrc} alt="RYaNi Logo" className="max-h-full max-w-full object-contain" />
                </div>
                <div className="font-bold text-sm tracking-wide">{settings.namaButik}</div>
                <div className="text-[10px] tracking-widest font-semibold text-gray-700">
                  {settings.sloganStruk}
                </div>
                <div className="text-[10px] text-gray-600 mt-0.5">{settings.alamatButik}</div>
                <div className="text-[10px] text-gray-600">{settings.kontakButik}</div>
              </div>

              {/* Meta Transaksi */}
              <div className="space-y-0.5 border-b border-dashed border-gray-400 pb-2 mb-2 text-[11px]">
                <div className="flex justify-between">
                  <span>No:</span>
                  <span className="font-bold">{doc.tx.No_Invoice}</span>
                </div>
                <div className="flex justify-between">
                  <span>Tgl:</span>
                  <span>{doc.tx.Waktu_Input || doc.tx.Tanggal_Transaksi}</span>
                </div>
                <div className="flex justify-between">
                  <span>Kanal:</span>
                  <span className="text-right max-w-[65%] truncate">{doc.tx.Nama_Kanal}</span>
                </div>
                <div className="flex justify-between">
                  <span>Kasir:</span>
                  <span>{doc.tx.Kasir}</span>
                </div>
                <div className="flex justify-between">
                  <span>Bayar:</span>
                  <span className="font-semibold">{doc.tx.Metode_Bayar}</span>
                </div>
              </div>

              {/* Item List */}
              <div className="space-y-1.5 border-b border-dashed border-gray-400 pb-2.5 mb-2.5">
                {parseItems(doc.tx.Detail_Items_JSON).map((item, idx) => (
                  <div key={`${item.Kode_SKU}-${idx}`}>
                    <div className="font-bold leading-tight">{item.Nama_Barang}</div>
                    {doc.mode !== 'ringkas' && (
                      <div className="text-[10px] text-gray-600">
                        {item.Kode_SKU} · {item.Warna} · {item.Ukuran}
                      </div>
                    )}
                    <div className="flex justify-between tabular-nums">
                      <span>
                        {item.Qty} x {formatRupiah(item.Harga_Jual)}
                      </span>
                      <span className="font-semibold">{formatRupiah(item.Subtotal_Item)}</span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Totals */}
              <div className="space-y-1 tabular-nums border-b border-dashed border-gray-400 pb-2.5 mb-2.5">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span>{formatRupiah(doc.tx.Subtotal)}</span>
                </div>
                {doc.tx.Diskon_Nominal > 0 && (
                  <div className="flex justify-between">
                    <span>Diskon</span>
                    <span>-{formatRupiah(doc.tx.Diskon_Nominal)}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm font-bold pt-1 border-t border-gray-300">
                  <span>TOTAL BERSIH</span>
                  <span>{formatRupiah(doc.tx.Total_Bersih)}</span>
                </div>
                <div className="flex justify-between text-[10px] text-gray-600">
                  <span>Status</span>
                  <span className="font-semibold">{doc.tx.Status}</span>
                </div>
              </div>

              {doc.tx.Catatan && (
                <div className="text-[10px] text-gray-700 mb-2 italic">Catatan: {doc.tx.Catatan}</div>
              )}

              {/* Footer Struk */}
              <div className="text-center text-[10px] text-gray-700 pt-1">
                <div className="font-semibold">Terima Kasih Telah Berbelanja</div>
                <div>{settings.sloganStruk}</div>
                <div className="mt-1 text-[9px] text-gray-500">
                  Barang dapat ditukar maks. 3 hari dengan tag utuh
                </div>
              </div>
            </div>
          </div>
        )}

        {doc.kind === 'sales_report' && (() => {
          const validTxs = doc.transactions.filter((t) => t.Status !== 'DIBATALKAN');
          const totalSubtotal = validTxs.reduce((s, t) => s + t.Subtotal, 0);
          const totalDiskon = validTxs.reduce((s, t) => s + t.Diskon_Nominal, 0);
          const totalBersih = validTxs.reduce((s, t) => s + t.Total_Bersih, 0);
          const totalHpp = validTxs.reduce((s, t) => {
            const items = parseItems(t.Detail_Items_JSON);
            return s + items.reduce((a, i) => a + (i.Harga_Modal || 0) * i.Qty, 0);
          }, 0);
          const totalLaba = totalBersih - totalHpp;

          const paymentBreakdown = validTxs.reduce<Record<string, number>>((acc, t) => {
            const key = t.Metode_Bayar || 'Lainnya';
            acc[key] = (acc[key] || 0) + t.Total_Bersih;
            return acc;
          }, {});

          const reportId = `RPT-${todayISO().replace(/-/g, '')}`;

          return (
            <div
              className="w-full max-w-[794px] min-h-[1060px] bg-white text-[#111827] shadow-2xl print:shadow-none flex flex-col justify-between overflow-hidden"
              style={{ fontFamily: "'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif" }}
            >
              <div>
                {/* Geometric Header Banner matching reference desain_laporan_penjualan */}
                <div className="relative bg-[#0f1724] text-white overflow-hidden">
                  <div className="flex items-stretch justify-between">
                    {/* Left Brand Block */}
                    <div className="relative z-10 flex items-center gap-4 px-7 py-6">
                      <div className="h-16 w-24 rounded bg-[#08090c] border border-[#e59d1c]/40 p-1 flex items-center justify-center shrink-0">
                        <img
                          src={logoSrc}
                          alt="Logo RYaNi"
                          className="max-h-full max-w-full object-contain"
                        />
                      </div>
                      <div>
                        <div className="text-xl font-bold tracking-wider text-white">
                          {settings.namaButik}
                        </div>
                        <div className="text-[11px] tracking-[0.22em] text-[#f0b43c] font-semibold mt-0.5">
                          {settings.sloganStruk}
                        </div>
                      </div>
                    </div>

                    {/* Diagonal Gold & Dark Slant */}
                    <div className="relative flex items-center justify-end px-8 py-6 min-w-[270px]">
                      <div
                        className="absolute inset-y-0 -left-10 w-8 bg-[#f09b14]"
                        style={{ transform: 'skewX(-28deg)' }}
                      />
                      <div
                        className="absolute inset-y-0 -left-2 w-4 bg-[#f09b14]/35"
                        style={{ transform: 'skewX(-28deg)' }}
                      />
                      <div className="relative z-10 text-right">
                        <div className="text-2xl font-extrabold tracking-wide text-[#f09b14]">
                          LAPORAN PENJUALAN
                        </div>
                        <div className="text-xs text-gray-200 mt-1 tabular-nums">
                          ID NO : {reportId}
                        </div>
                        <div className="text-[11px] text-gray-300 tabular-nums">
                          Periode: {doc.dateFrom || 'Semua'} s/d {doc.dateTo || todayISO()}
                        </div>
                      </div>
                    </div>
                  </div>
                  {/* Bottom Gold Accent Strip under Header */}
                  <div className="h-2.5 w-full flex">
                    <div className="w-[44%] bg-[#f09b14]" />
                    <div className="w-[6%] bg-[#f09b14]/45" />
                    <div className="flex-1 bg-white" />
                  </div>
                </div>

                {/* Two Info Blocks */}
                <div className="grid grid-cols-2 gap-8 px-8 pt-6 pb-5 text-xs">
                  <div>
                    <div className="inline-flex items-stretch mb-2">
                      <span className="bg-[#0f1724] text-white font-semibold px-3 py-1 text-xs">
                        Sumber / Kanal & Periode :
                      </span>
                      <span className="w-2.5 bg-[#f09b14]" />
                    </div>
                    <div className="font-bold text-sm text-[#0f1724]">{doc.kanalLabel}</div>
                    <div className="text-gray-600 mt-0.5">
                      Rentang Tanggal: {doc.dateFrom || 'Awal'} — {doc.dateTo || todayISO()}
                    </div>
                    <div className="text-gray-600 tabular-nums">
                      Jumlah Transaksi Aktif: {validTxs.length} Struk
                    </div>
                  </div>

                  <div>
                    <div className="inline-flex items-stretch mb-2">
                      <span className="bg-[#0f1724] text-white font-semibold px-3 py-1 text-xs">
                        Diterbitkan Oleh :
                      </span>
                      <span className="w-2.5 bg-[#f09b14]" />
                    </div>
                    <div className="font-bold text-sm text-[#0f1724]">{settings.namaButik}</div>
                    <div className="text-gray-600 mt-0.5">{settings.alamatButik}</div>
                    <div className="text-gray-600">{settings.kontakButik}</div>
                    <div className="text-gray-600 tabular-nums">
                      Dicetak: {todayISO()} · Kasir/Admin: {settings.namaKasirDefault}
                    </div>
                  </div>
                </div>

                {/* Sales Detail Table with Gold Header & Slanted White Separators */}
                <div className="px-8">
                  <table className="w-full border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#f09b14] text-white">
                        <th className="py-2.5 px-3 text-left font-bold tracking-wide">
                          TANGGAL / INVOICE
                        </th>
                        <th className="py-2.5 px-3 text-left font-bold tracking-wide border-l-2 border-white/70">
                          KANAL & RINCIAN ITEM
                        </th>
                        <th className="py-2.5 px-3 text-right font-bold tracking-wide border-l-2 border-white/70">
                          SUBTOTAL
                        </th>
                        <th className="py-2.5 px-3 text-right font-bold tracking-wide border-l-2 border-white/70">
                          DISKON
                        </th>
                        <th className="py-2.5 px-3 text-right font-bold tracking-wide border-l-2 border-white/70">
                          TOTAL
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#0f1724]/30">
                      {validTxs.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-8 text-center text-gray-500">
                            Tidak ada transaksi pada periode atau kanal yang dipilih.
                          </td>
                        </tr>
                      ) : (
                        validTxs.map((tx) => {
                          const items = parseItems(tx.Detail_Items_JSON);
                          return (
                            <tr key={tx.No_Invoice} className="align-top">
                              <td className="py-2.5 px-3 tabular-nums whitespace-nowrap">
                                <div className="font-bold text-[#0f1724]">{tx.No_Invoice}</div>
                                <div className="text-[11px] text-gray-600">
                                  {tx.Tanggal_Transaksi}
                                </div>
                                <div className="text-[10px] text-gray-500">{tx.Metode_Bayar}</div>
                              </td>
                              <td className="py-2.5 px-3">
                                <div className="font-semibold text-[#0f1724]">{tx.Nama_Kanal}</div>
                                <div className="text-[11px] text-gray-600 mt-0.5 space-y-0.5">
                                  {items.map((it, i) => (
                                    <div key={i}>
                                      {it.Nama_Barang} ({it.Qty}× {formatRupiah(it.Harga_Jual)})
                                    </div>
                                  ))}
                                </div>
                              </td>
                              <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                                {formatRupiah(tx.Subtotal)}
                              </td>
                              <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap text-rose-700">
                                {tx.Diskon_Nominal > 0
                                  ? `-${formatRupiah(tx.Diskon_Nominal)}`
                                  : 'Rp 0'}
                              </td>
                              <td className="py-2.5 px-3 text-right font-bold tabular-nums whitespace-nowrap">
                                {formatRupiah(tx.Total_Bersih)}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Bottom Payment, HPP Summary & Totals */}
                <div className="grid grid-cols-12 gap-6 px-8 pt-6 pb-4 text-xs">
                  <div className="col-span-7 grid grid-cols-2 gap-4">
                    <div>
                      <div className="inline-flex items-stretch mb-2">
                        <span className="bg-[#0f1724] text-white font-semibold px-3 py-1">
                          Metode Pembayaran :
                        </span>
                        <span className="w-2 bg-[#f09b14]" />
                      </div>
                      <div className="space-y-1 tabular-nums text-gray-700">
                        {Object.entries(paymentBreakdown).map(([method, sum]) => (
                          <div key={method} className="flex justify-between gap-2">
                            <span>{method}</span>
                            <span className="font-semibold">{formatRupiah(sum)}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="inline-flex items-stretch mb-2">
                        <span className="bg-[#0f1724] text-white font-semibold px-3 py-1">
                          {doc.includeHpp ? 'Ringkasan Laba (HPP) :' : 'Info Kontak :'}
                        </span>
                        <span className="w-2 bg-[#f09b14]" />
                      </div>
                      {doc.includeHpp ? (
                        <div className="space-y-1 tabular-nums text-gray-700">
                          <div className="flex justify-between gap-2">
                            <span>Total HPP</span>
                            <span className="font-semibold">{formatRupiah(totalHpp)}</span>
                          </div>
                          <div className="flex justify-between gap-2">
                            <span>Laba Bersih</span>
                            <span className="font-bold text-emerald-700">
                              {formatRupiah(totalLaba)}
                            </span>
                          </div>
                          <div className="flex justify-between gap-2">
                            <span>Margin</span>
                            <span className="font-semibold">
                              {totalBersih > 0
                                ? `${((totalLaba / totalBersih) * 100).toFixed(1)}%`
                                : '0%'}
                            </span>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-1 text-gray-700">
                          <div>{settings.namaButik}</div>
                          <div>{settings.kontakButik}</div>
                        </div>
                      )}
                    </div>

                    <div className="col-span-2 pt-3">
                      <div className="font-bold text-sm text-[#0f1724] mb-1">
                        Catatan & Terima Kasih
                      </div>
                      <p className="text-[11px] text-gray-600 leading-relaxed">
                        {doc.notes ||
                          `Laporan resmi penjualan ${settings.namaButik} (${settings.sloganStruk}). Seluruh transaksi tercatat otomatis pada sistem inventori & Google Sheets.`}
                      </p>
                    </div>
                  </div>

                  {/* Right Summary + Signature */}
                  <div className="col-span-5 flex flex-col justify-between">
                    <div className="space-y-1.5 tabular-nums text-xs">
                      <div className="flex justify-between px-3">
                        <span className="text-gray-600 font-medium">Subtotal :</span>
                        <span className="font-semibold">{formatRupiah(totalSubtotal)}</span>
                      </div>
                      <div className="flex justify-between px-3">
                        <span className="text-gray-600 font-medium">Total Diskon :</span>
                        <span className="font-semibold text-rose-700">
                          -{formatRupiah(totalDiskon)}
                        </span>
                      </div>
                      {doc.includeHpp && (
                        <div className="flex justify-between px-3">
                          <span className="text-gray-600 font-medium">Estimasi HPP :</span>
                          <span className="font-semibold">{formatRupiah(totalHpp)}</span>
                        </div>
                      )}
                      <div className="mt-2 flex items-center justify-between bg-[#f09b14] text-[#0f1724] font-extrabold text-sm px-3 py-2">
                        <span>TOTAL BERSIH</span>
                        <span>{formatRupiah(totalBersih)}</span>
                      </div>
                    </div>

                    <div className="mt-10 text-center">
                      <div className="h-12" />
                      <div className="mx-auto w-48 border-b-2 border-[#0f1724] pb-1 font-bold text-xs text-[#0f1724]">
                        {settings.namaKasirDefault}
                      </div>
                      <div className="text-[10px] tracking-widest text-gray-600 mt-1">
                        TANDA TANGAN & CAP BUTIK
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Geometric Footer Banner matching reference */}
              <div className="h-6 w-full flex overflow-hidden mt-4">
                <div className="w-[54%] bg-[#f09b14]" />
                <div className="relative flex-1 bg-[#0f1724]">
                  <div
                    className="absolute inset-y-0 -left-3 w-6 bg-[#0f1724]"
                    style={{ transform: 'skewX(-28deg)' }}
                  />
                </div>
              </div>
            </div>
          );
        })()}

        {doc.kind === 'stock_report' && (() => {
          const totalPcsPusat = doc.produk.reduce((s, p) => s + p.Stok_Pusat, 0);
          const totalHppAsset = doc.produk.reduce(
            (s, p) => s + p.Stok_Pusat * p.Harga_Modal,
            0
          );
          const totalJualAsset = doc.produk.reduce(
            (s, p) => s + p.Stok_Pusat * p.Harga_Jual,
            0
          );
          const totalMitraPcs = doc.stokKanal.reduce((s, k) => s + k.Stok_Tersedia, 0);
          const totalEventPcs = doc.stokEvent.reduce((s, e) => s + e.Stok_Sisa, 0);

          return (
            <div
              className="w-full max-w-[794px] min-h-[1060px] bg-white text-[#111827] shadow-2xl print:shadow-none flex flex-col justify-between overflow-hidden"
              style={{ fontFamily: "'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif" }}
            >
              <div>
                <div className="relative bg-[#0f1724] text-white overflow-hidden">
                  <div className="flex items-stretch justify-between">
                    <div className="flex items-center gap-4 px-7 py-6">
                      <div className="h-16 w-24 rounded bg-[#08090c] border border-[#e59d1c]/40 p-1 flex items-center justify-center shrink-0">
                        <img
                          src={logoSrc}
                          alt="Logo RYaNi"
                          className="max-h-full max-w-full object-contain"
                        />
                      </div>
                      <div>
                        <div className="text-xl font-bold tracking-wider">{settings.namaButik}</div>
                        <div className="text-[11px] tracking-[0.22em] text-[#f0b43c] font-semibold mt-0.5">
                          {settings.sloganStruk}
                        </div>
                      </div>
                    </div>

                    <div className="relative flex items-center justify-end px-8 py-6 min-w-[270px]">
                      <div
                        className="absolute inset-y-0 -left-10 w-8 bg-[#f09b14]"
                        style={{ transform: 'skewX(-28deg)' }}
                      />
                      <div className="relative z-10 text-right">
                        <div className="text-2xl font-extrabold tracking-wide text-[#f09b14]">
                          LAPORAN STOK
                        </div>
                        <div className="text-xs text-gray-200 mt-1 tabular-nums">
                          TGL CETAK : {todayISO()}
                        </div>
                        <div className="text-[11px] text-gray-300">{doc.kanalFilterLabel}</div>
                      </div>
                    </div>
                  </div>
                  <div className="h-2.5 w-full flex">
                    <div className="w-[44%] bg-[#f09b14]" />
                    <div className="flex-1 bg-white" />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-8 px-8 pt-6 pb-5 text-xs">
                  <div>
                    <div className="inline-flex items-stretch mb-2">
                      <span className="bg-[#0f1724] text-white font-semibold px-3 py-1">
                        Ringkasan Kuantitas Stok :
                      </span>
                      <span className="w-2.5 bg-[#f09b14]" />
                    </div>
                    <div className="space-y-0.5 tabular-nums text-gray-700">
                      <div>Gudang Pusat: <strong>{totalPcsPusat} pcs</strong> ({doc.produk.length} SKU)</div>
                      <div>Stok di Mitra: <strong>{totalMitraPcs} pcs</strong></div>
                      <div>Sisa di Event/Bazar: <strong>{totalEventPcs} pcs</strong></div>
                    </div>
                  </div>
                  <div>
                    <div className="inline-flex items-stretch mb-2">
                      <span className="bg-[#0f1724] text-white font-semibold px-3 py-1">
                        Diterbitkan Oleh :
                      </span>
                      <span className="w-2.5 bg-[#f09b14]" />
                    </div>
                    <div className="font-bold text-sm text-[#0f1724]">{settings.namaButik}</div>
                    <div className="text-gray-600">{settings.alamatButik}</div>
                    <div className="text-gray-600">Admin: {settings.namaKasirDefault}</div>
                  </div>
                </div>

                <div className="px-8">
                  <table className="w-full border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#f09b14] text-white">
                        <th className="py-2 px-2.5 text-left font-bold">SKU & ARTIKEL</th>
                        <th className="py-2 px-2.5 text-left font-bold border-l border-white/60">
                          KATEGORI / VARIAN
                        </th>
                        <th className="py-2 px-2.5 text-right font-bold border-l border-white/60">
                          PUSAT
                        </th>
                        <th className="py-2 px-2.5 text-right font-bold border-l border-white/60">
                          MITRA
                        </th>
                        <th className="py-2 px-2.5 text-right font-bold border-l border-white/60">
                          EVENT
                        </th>
                        <th className="py-2 px-2.5 text-right font-bold border-l border-white/60">
                          HARGA JUAL
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-300">
                      {doc.produk.map((p) => {
                        const mitraQty = doc.stokKanal
                          .filter((k) => k.Kode_SKU === p.Kode_SKU)
                          .reduce((s, k) => s + k.Stok_Tersedia, 0);
                        const eventQty = doc.stokEvent
                          .filter((e) => e.Kode_SKU === p.Kode_SKU)
                          .reduce((s, e) => s + e.Stok_Sisa, 0);
                        return (
                          <tr key={p.Kode_SKU}>
                            <td className="py-2 px-2.5">
                              <div className="font-bold text-[#0f1724]">{p.Nama_Barang}</div>
                              <div className="text-[10px] text-gray-500">{p.Kode_SKU}</div>
                            </td>
                            <td className="py-2 px-2.5 text-gray-700">
                              <div>{p.Kategori}</div>
                              <div className="text-[10px] text-gray-500">
                                {p.Warna} · {p.Ukuran}
                              </div>
                            </td>
                            <td className="py-2 px-2.5 text-right font-bold tabular-nums">
                              {p.Stok_Pusat}
                              {p.Stok_Pusat <= p.Min_Stok ? ' (Low)' : ''}
                            </td>
                            <td className="py-2 px-2.5 text-right tabular-nums">{mitraQty}</td>
                            <td className="py-2 px-2.5 text-right tabular-nums">{eventQty}</td>
                            <td className="py-2 px-2.5 text-right font-semibold tabular-nums">
                              {formatRupiah(p.Harga_Jual)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="grid grid-cols-12 gap-6 px-8 pt-6 pb-4 text-xs">
                  <div className="col-span-7 text-gray-600">
                    <div className="font-bold text-[#0f1724] mb-1">Catatan Audit Stok</div>
                    Stok bertanda (Low) menandakan kuantitas gudang pusat telah menyentuh atau di
                    bawah batas minimum restok.
                  </div>
                  <div className="col-span-5 space-y-1.5 tabular-nums">
                    {doc.includeHpp && (
                      <div className="flex justify-between px-3">
                        <span>Valuasi Aset HPP (Pusat)</span>
                        <span className="font-semibold">{formatRupiah(totalHppAsset)}</span>
                      </div>
                    )}
                    <div className="flex justify-between bg-[#f09b14] text-[#0f1724] font-extrabold px-3 py-2 text-sm">
                      <span>POTENSI JUAL PUSAT</span>
                      <span>{formatRupiah(totalJualAsset)}</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="h-6 w-full flex overflow-hidden mt-4">
                <div className="w-[54%] bg-[#f09b14]" />
                <div className="flex-1 bg-[#0f1724]" />
              </div>
            </div>
          );
        })()}

        {doc.kind === 'label' && (
          <div className="bg-white text-[#111827] w-[300px] border-2 border-[#0f1724] p-4 rounded-md shadow-xl print:shadow-none mx-auto my-auto">
            <div className="flex items-center justify-between border-b border-gray-300 pb-2 mb-2.5">
              <div className="h-10 w-16 bg-[#0d0e11] rounded p-1 flex items-center justify-center">
                <img src={logoSrc} alt="RYaNi" className="max-h-full max-w-full object-contain" />
              </div>
              <div className="text-right">
                <div className="text-xs font-bold tracking-wider">{settings.namaButik}</div>
                <div className="text-[9px] tracking-widest text-gray-600">
                  {settings.sloganStruk}
                </div>
              </div>
            </div>
            <div className="text-sm font-bold leading-snug">{doc.product.Nama_Barang}</div>
            <div className="text-xs text-gray-600 mt-1">
              Warna: {doc.product.Warna} · Size: {doc.product.Ukuran}
            </div>
            <div className="mt-3 flex items-end justify-between border-t border-dashed border-gray-400 pt-2">
              <div className="font-mono text-xs font-semibold tracking-wider bg-gray-100 px-2 py-1 rounded">
                {doc.product.Kode_SKU}
              </div>
              <div className="text-lg font-extrabold tabular-nums">
                {formatRupiah(doc.product.Harga_Jual)}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

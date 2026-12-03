import { RyaniDatabase } from '../types/ryani';

export interface GasSyncResult {
  ok: boolean;
  message: string;
  data?: Partial<RyaniDatabase>;
}

function normalizeNumber(val: unknown, fallback = 0): number {
  if (typeof val === 'number' && !Number.isNaN(val)) return val;
  if (typeof val === 'string') {
    const cleaned = val.replace(/[^0-9.-]/g, '');
    const parsed = Number(cleaned);
    return Number.isNaN(parsed) ? fallback : parsed;
  }
  return fallback;
}

export async function pullFromGoogleSheets(gasUrl: string): Promise<GasSyncResult> {
  if (!gasUrl || !gasUrl.startsWith('http')) {
    return { ok: false, message: 'URL Google Apps Script tidak valid.' };
  }

  try {
    const sep = gasUrl.includes('?') ? '&' : '?';
    const url = `${gasUrl}${sep}action=getAll&t=${Date.now()}`;
    const res = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
    });

    if (!res.ok) {
      return { ok: false, message: `Server GAS merespons HTTP ${res.status}.` };
    }

    const raw = await res.json();
    const payload = (raw && raw.data ? raw.data : raw) as Record<string, unknown>;

    if (!payload || typeof payload !== 'object') {
      return { ok: false, message: 'Format respons JSON dari Google Sheets tidak dikenali.' };
    }

    const data: Partial<RyaniDatabase> = {};

    if (Array.isArray(payload.PRODUK_PUSAT)) {
      data.PRODUK_PUSAT = payload.PRODUK_PUSAT.map((r: Record<string, unknown>) => ({
        Kode_SKU: String(r.Kode_SKU ?? ''),
        Nama_Barang: String(r.Nama_Barang ?? ''),
        Kategori: String(r.Kategori ?? 'Gamis / Abaya'),
        Warna: String(r.Warna ?? '-'),
        Ukuran: String(r.Ukuran ?? 'All Size'),
        Harga_Modal: normalizeNumber(r.Harga_Modal),
        Harga_Jual: normalizeNumber(r.Harga_Jual),
        Stok_Pusat: normalizeNumber(r.Stok_Pusat),
        Min_Stok: normalizeNumber(r.Min_Stok, 5),
        Update_Terakhir: String(r.Update_Terakhir ?? ''),
        Foto_Base64: r.Foto_Base64 ? String(r.Foto_Base64) : undefined,
      })).filter((p) => p.Kode_SKU);
    }

    if (Array.isArray(payload.MITRA_EVENT)) {
      data.MITRA_EVENT = payload.MITRA_EVENT.map((r: Record<string, unknown>) => ({
        ID_Kanal: String(r.ID_Kanal ?? ''),
        Nama_Kanal: String(r.Nama_Kanal ?? ''),
        Tipe: (String(r.Tipe ?? 'MITRA').toUpperCase() as 'PUSAT' | 'MITRA' | 'EVENT'),
        PIC: String(r.PIC ?? ''),
        Kontak: String(r.Kontak ?? ''),
        Status: String(r.Status ?? 'AKTIF'),
        Tanggal_Mulai: String(r.Tanggal_Mulai ?? ''),
        Catatan: String(r.Catatan ?? ''),
      })).filter((m) => m.ID_Kanal);
    }

    if (Array.isArray(payload.STOK_KANAL)) {
      data.STOK_KANAL = payload.STOK_KANAL.map((r: Record<string, unknown>) => ({
        ID_Stok_Kanal: String(r.ID_Stok_Kanal ?? ''),
        ID_Kanal: String(r.ID_Kanal ?? ''),
        Nama_Kanal: String(r.Nama_Kanal ?? ''),
        Kode_SKU: String(r.Kode_SKU ?? ''),
        Nama_Barang: String(r.Nama_Barang ?? ''),
        Warna: String(r.Warna ?? ''),
        Ukuran: String(r.Ukuran ?? ''),
        Harga_Jual: normalizeNumber(r.Harga_Jual),
        Stok_Tersedia: normalizeNumber(r.Stok_Tersedia),
        Update_Terakhir: String(r.Update_Terakhir ?? ''),
      })).filter((s) => s.ID_Kanal && s.Kode_SKU);
    }

    if (Array.isArray(payload.TRANSAKSI_POS)) {
      data.TRANSAKSI_POS = payload.TRANSAKSI_POS.map((r: Record<string, unknown>) => ({
        No_Invoice: String(r.No_Invoice ?? ''),
        Tanggal_Transaksi: String(r.Tanggal_Transaksi ?? '').slice(0, 10),
        Waktu_Input: String(r.Waktu_Input ?? ''),
        ID_Kanal: String(r.ID_Kanal ?? ''),
        Nama_Kanal: String(r.Nama_Kanal ?? ''),
        Kasir: String(r.Kasir ?? ''),
        Metode_Bayar: String(r.Metode_Bayar ?? 'Tunai'),
        Subtotal: normalizeNumber(r.Subtotal),
        Diskon_Nominal: normalizeNumber(r.Diskon_Nominal),
        Total_Bersih: normalizeNumber(r.Total_Bersih),
        Status: String(r.Status ?? 'LUNAS'),
        Detail_Items_JSON:
          typeof r.Detail_Items_JSON === 'string'
            ? r.Detail_Items_JSON
            : JSON.stringify(r.Detail_Items_JSON ?? []),
        Catatan: String(r.Catatan ?? ''),
      })).filter((t) => t.No_Invoice);
    }

    if (Array.isArray(payload.LOG_MUTASI)) {
      data.LOG_MUTASI = payload.LOG_MUTASI.map((r: Record<string, unknown>) => ({
        ID_Mutasi: String(r.ID_Mutasi ?? ''),
        Tanggal: String(r.Tanggal ?? ''),
        Jenis_Mutasi: String(r.Jenis_Mutasi ?? ''),
        Sumber: String(r.Sumber ?? ''),
        Tujuan: String(r.Tujuan ?? ''),
        Kode_SKU: String(r.Kode_SKU ?? ''),
        Nama_Barang: String(r.Nama_Barang ?? ''),
        Qty: normalizeNumber(r.Qty),
        Stok_Akhir_Sumber: normalizeNumber(r.Stok_Akhir_Sumber),
        Keterangan: String(r.Keterangan ?? ''),
      })).filter((l) => l.ID_Mutasi);
    }

    if (Array.isArray(payload.PENGATURAN)) {
      data.PENGATURAN = payload.PENGATURAN.map((r: Record<string, unknown>) => ({
        Kunci: String(r.Kunci ?? ''),
        Nilai: String(r.Nilai ?? ''),
      })).filter((p) => p.Kunci);
    }

    if (Array.isArray(payload.LIST_EVENT)) {
      data.LIST_EVENT = payload.LIST_EVENT.map((r: Record<string, unknown>) => ({
        ID_Event: String(r.ID_Event ?? ''),
        Nama_Event: String(r.Nama_Event ?? ''),
        Lokasi: String(r.Lokasi ?? ''),
        Tanggal_Mulai: String(r.Tanggal_Mulai ?? ''),
        Tanggal_Selesai: String(r.Tanggal_Selesai ?? ''),
        PIC: String(r.PIC ?? ''),
        Target_Omzet: normalizeNumber(r.Target_Omzet),
        Status: String(r.Status ?? 'AKTIF'),
        Catatan: String(r.Catatan ?? ''),
      })).filter((e) => e.ID_Event);
    }

    if (Array.isArray(payload.STOK_EVENT)) {
      data.STOK_EVENT = payload.STOK_EVENT.map((r: Record<string, unknown>) => ({
        ID_Stok_Event: String(r.ID_Stok_Event ?? ''),
        ID_Event: String(r.ID_Event ?? ''),
        Nama_Event: String(r.Nama_Event ?? ''),
        Kode_SKU: String(r.Kode_SKU ?? ''),
        Nama_Barang: String(r.Nama_Barang ?? ''),
        Warna: String(r.Warna ?? ''),
        Ukuran: String(r.Ukuran ?? ''),
        Harga_Jual: normalizeNumber(r.Harga_Jual),
        Stok_Alokasi: normalizeNumber(r.Stok_Alokasi),
        Stok_Terjual: normalizeNumber(r.Stok_Terjual),
        Stok_Sisa: normalizeNumber(r.Stok_Sisa),
        Update_Terakhir: String(r.Update_Terakhir ?? ''),
      })).filter((se) => se.ID_Event && se.Kode_SKU);
    }

    return {
      ok: true,
      message: 'Berhasil menarik data terbaru dari Google Sheets.',
      data,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Gagal menghubungi Google Apps Script.';
    return { ok: false, message: `Koneksi gagal: ${msg}` };
  }
}

export async function pushToGoogleSheets(
  gasUrl: string,
  db: RyaniDatabase
): Promise<GasSyncResult> {
  if (!gasUrl || !gasUrl.startsWith('http')) {
    return { ok: false, message: 'URL Google Apps Script tidak valid.' };
  }

  try {
    // Strip large local product photos if needed? Keep Foto_Base64 out of standard Sheets columns unless small,
    // actually Sheets cells have 50k char limit; our compressed photos are <40k chars, or strip if >45k.
    const safeProduk = db.PRODUK_PUSAT.map((p) => ({
      Kode_SKU: p.Kode_SKU,
      Nama_Barang: p.Nama_Barang,
      Kategori: p.Kategori,
      Warna: p.Warna,
      Ukuran: p.Ukuran,
      Harga_Modal: p.Harga_Modal,
      Harga_Jual: p.Harga_Jual,
      Stok_Pusat: p.Stok_Pusat,
      Min_Stok: p.Min_Stok,
      Update_Terakhir: p.Update_Terakhir,
    }));

    const payload = {
      action: 'syncAll',
      timestamp: new Date().toISOString(),
      data: {
        PRODUK_PUSAT: safeProduk,
        MITRA_EVENT: db.MITRA_EVENT,
        STOK_KANAL: db.STOK_KANAL,
        TRANSAKSI_POS: db.TRANSAKSI_POS,
        LOG_MUTASI: db.LOG_MUTASI,
        PENGATURAN: db.PENGATURAN,
        LIST_EVENT: db.LIST_EVENT,
        STOK_EVENT: db.STOK_EVENT,
      },
    };

    const res = await fetch(gasUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      redirect: 'follow',
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      return { ok: false, message: `Gagal kirim ke GAS (HTTP ${res.status}).` };
    }

    const json = await res.json().catch(() => ({ status: 'ok' }));
    if (json && json.status === 'error') {
      return { ok: false, message: json.message || 'GAS mengembalikan error.' };
    }

    return {
      ok: true,
      message: 'Seluruh data (termasuk LIST_EVENT & STOK_EVENT) berhasil dikirim ke Google Sheets.',
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Gagal mengirim data ke Google Sheets.';
    return { ok: false, message: `Gagal sinkronisasi: ${msg}` };
  }
}

export const RYANI_APPS_SCRIPT_GS = `/**
 * RYaNi Boutique Inventory & POS — Google Apps Script (v2 Compatible)
 * Mendukung 8 Tab Otomatis:
 * PRODUK_PUSAT, MITRA_EVENT, STOK_KANAL, TRANSAKSI_POS,
 * LOG_MUTASI, PENGATURAN, LIST_EVENT, STOK_EVENT
 */

const SHEET_SCHEMAS = {
  PRODUK_PUSAT: [
    'Kode_SKU', 'Nama_Barang', 'Kategori', 'Warna', 'Ukuran',
    'Harga_Modal', 'Harga_Jual', 'Stok_Pusat', 'Min_Stok', 'Update_Terakhir'
  ],
  MITRA_EVENT: [
    'ID_Kanal', 'Nama_Kanal', 'Tipe', 'PIC', 'Kontak',
    'Status', 'Tanggal_Mulai', 'Catatan'
  ],
  STOK_KANAL: [
    'ID_Stok_Kanal', 'ID_Kanal', 'Nama_Kanal', 'Kode_SKU', 'Nama_Barang',
    'Warna', 'Ukuran', 'Harga_Jual', 'Stok_Tersedia', 'Update_Terakhir'
  ],
  TRANSAKSI_POS: [
    'No_Invoice', 'Tanggal_Transaksi', 'Waktu_Input', 'ID_Kanal', 'Nama_Kanal',
    'Kasir', 'Metode_Bayar', 'Subtotal', 'Diskon_Nominal', 'Total_Bersih',
    'Status', 'Detail_Items_JSON', 'Catatan'
  ],
  LOG_MUTASI: [
    'ID_Mutasi', 'Tanggal', 'Jenis_Mutasi', 'Sumber', 'Tujuan',
    'Kode_SKU', 'Nama_Barang', 'Qty', 'Stok_Akhir_Sumber', 'Keterangan'
  ],
  PENGATURAN: ['Kunci', 'Nilai'],
  LIST_EVENT: [
    'ID_Event', 'Nama_Event', 'Lokasi', 'Tanggal_Mulai', 'Tanggal_Selesai',
    'PIC', 'Target_Omzet', 'Status', 'Catatan'
  ],
  STOK_EVENT: [
    'ID_Stok_Event', 'ID_Event', 'Nama_Event', 'Kode_SKU', 'Nama_Barang',
    'Warna', 'Ukuran', 'Harga_Jual', 'Stok_Alokasi', 'Stok_Terjual',
    'Stok_Sisa', 'Update_Terakhir'
  ]
};

function ensureAllSheets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(SHEET_SCHEMAS).forEach((name) => {
    let sheet = ss.getSheetByName(name);
    const headers = SHEET_SCHEMAS[name];
    if (!sheet) {
      sheet = ss.insertSheet(name);
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
      sheet.setFrozenRows(1);
    } else if (sheet.getLastRow() === 0) {
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
      sheet.setFrozenRows(1);
    }
  });
  return ss;
}

function readSheetObjects(ss, name) {
  const sheet = ss.getSheetByName(name);
  if (!sheet || sheet.getLastRow() < 2) return [];
  const values = sheet.getDataRange().getValues();
  const headers = values[0];
  return values.slice(1).map((row) => {
    const obj = {};
    headers.forEach((h, i) => {
      obj[String(h).trim()] = row[i];
    });
    return obj;
  });
}

function writeSheetObjects(ss, name, rows) {
  const headers = SHEET_SCHEMAS[name];
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }
  sheet.clearContents();
  sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  sheet.setFrozenRows(1);
  if (Array.isArray(rows) && rows.length > 0) {
    const matrix = rows.map((r) => headers.map((h) => (r[h] !== undefined && r[h] !== null ? r[h] : '')));
    sheet.getRange(2, 1, matrix.length, headers.length).setValues(matrix);
  }
}

function doGet(e) {
  try {
    const ss = ensureAllSheets();
    const data = {};
    Object.keys(SHEET_SCHEMAS).forEach((name) => {
      data[name] = readSheetObjects(ss, name);
    });
    return ContentService.createTextOutput(JSON.stringify({ status: 'ok', data: data }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ status: 'error', message: err.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const ss = ensureAllSheets();
    const body = JSON.parse(e.postData.contents || '{}');
    const payload = body.data || body;

    Object.keys(SHEET_SCHEMAS).forEach((name) => {
      if (Array.isArray(payload[name])) {
        writeSheetObjects(ss, name, payload[name]);
      }
    });

    return ContentService.createTextOutput(JSON.stringify({
      status: 'ok',
      message: 'Sinkronisasi 8 sheet RYaNi berhasil.',
      updatedAt: new Date().toISOString()
    })).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ status: 'error', message: err.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  } finally {
    lock.releaseLock();
  }
}
`;

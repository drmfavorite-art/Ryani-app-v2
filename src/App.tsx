import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  ArrowLeftRight,
  BarChart3,
  Bell,
  CalendarDays,
  Home,
  Menu,
  Package,
  RefreshCw,
  Search,
  Settings,
  ShoppingCart,
  Store,
  Undo2,
  Users,
  X,
} from 'lucide-react';
import {
  AppSettings,
  CartItem,
  ListEvent,
  LogMutasi,
  MitraEvent,
  NavTab,
  ProdukPusat,
  RyaniDatabase,
  SyncStatus,
  TransaksiItem,
  TransaksiPos,
} from './types/ryani';
import {
  createDemoDatabase,
  DEFAULT_APP_SETTINGS,
  entriesToSettings,
  settingsToEntries,
} from './data/demoData';
import { DEFAULT_RYANI_LOGO } from './constants/assets';
import { generateId, nowTimestampStr, nowTimeStr, todayISO } from './utils/formatters';
import { pullFromGoogleSheets, pushToGoogleSheets } from './utils/gasSync';
import { playTone } from './utils/audio';
import { PinModal } from './components/PinModal';
import { PrintDocumentType, PrintView } from './components/PrintView';
import { OverviewAndStockView } from './components/OverviewAndStockView';
import { MitraEventView } from './components/MitraEventView';
import { PosView } from './components/PosView';
import { MutasiReturView } from './components/MutasiReturView';
import { LaporanView } from './components/LaporanView';
import { SettingsView } from './components/SettingsView';

const STORAGE_KEY = 'ryani_boutique_db_v2';

function loadInitialDb(): RyaniDatabase {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<RyaniDatabase>;
      if (parsed && Array.isArray(parsed.PRODUK_PUSAT)) {
        const demo = createDemoDatabase();
        return {
          PRODUK_PUSAT: parsed.PRODUK_PUSAT,
          MITRA_EVENT: Array.isArray(parsed.MITRA_EVENT) ? parsed.MITRA_EVENT : demo.MITRA_EVENT,
          STOK_KANAL: Array.isArray(parsed.STOK_KANAL) ? parsed.STOK_KANAL : demo.STOK_KANAL,
          TRANSAKSI_POS: Array.isArray(parsed.TRANSAKSI_POS)
            ? parsed.TRANSAKSI_POS
            : demo.TRANSAKSI_POS,
          LOG_MUTASI: Array.isArray(parsed.LOG_MUTASI) ? parsed.LOG_MUTASI : demo.LOG_MUTASI,
          PENGATURAN: Array.isArray(parsed.PENGATURAN) ? parsed.PENGATURAN : demo.PENGATURAN,
          LIST_EVENT: Array.isArray(parsed.LIST_EVENT) ? parsed.LIST_EVENT : demo.LIST_EVENT,
          STOK_EVENT: Array.isArray(parsed.STOK_EVENT) ? parsed.STOK_EVENT : demo.STOK_EVENT,
        };
      }
    }
  } catch {
    // Fallback to demo data
  }
  return createDemoDatabase();
}

export default function App() {
  const [db, setDb] = useState<RyaniDatabase>(loadInitialDb);
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedKanalFilter, setSelectedKanalFilter] = useState<string>('ALL');
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('local');
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [lastSyncMsg, setLastSyncMsg] = useState<string>('');
  const [toastMsg, setToastMsg] = useState<string>('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [transferInitialSku, setTransferInitialSku] = useState<string | null>(null);
  const [printDoc, setPrintDoc] = useState<PrintDocumentType | null>(null);

  // PIN verification state
  const [pendingPinAction, setPendingPinAction] = useState<{
    label: string;
    run: () => void;
  } | null>(null);

  const settings = useMemo<AppSettings>(
    () => entriesToSettings(db.PENGATURAN, DEFAULT_APP_SETTINGS),
    [db.PENGATURAN]
  );

  const logoSrc = settings.logoCustomBase64 || DEFAULT_RYANI_LOGO;

  // Save to localStorage whenever DB changes
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch {
      // Handle storage quota gracefully
    }
  }, [db]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? '' : prev));
    }, 3400);
  }, []);

  const requirePin = useCallback(
    (label: string, action: () => void) => {
      if (!settings.pinAktif) {
        action();
        return;
      }
      setPendingPinAction({ label, run: action });
    },
    [settings.pinAktif]
  );

  const totalPcsPusat = useMemo(
    () => db.PRODUK_PUSAT.reduce((s, p) => s + p.Stok_Pusat, 0),
    [db.PRODUK_PUSAT]
  );

  const lowStockCount = useMemo(
    () => db.PRODUK_PUSAT.filter((p) => p.Stok_Pusat <= p.Min_Stok).length,
    [db.PRODUK_PUSAT]
  );

  // Settings updater
  const handleUpdateSettings = (partial: Partial<AppSettings>, pinProtected = false) => {
    const apply = () => {
      const next = { ...settings, ...partial };
      setDb((prev) => ({
        ...prev,
        PENGATURAN: settingsToEntries(next),
      }));
      showToast('Pengaturan diperbarui.');
    };
    if (pinProtected) {
      requirePin('Ubah Endpoint / Pengaturan Sistem', apply);
    } else {
      apply();
    }
  };

  const handleChangePinProtected = (newPinAktif: boolean, newPinKode: string) => {
    if (newPinAktif && newPinKode.trim().length < 4) {
      showToast('PIN minimal 4 digit angka.');
      return;
    }
    requirePin(
      newPinAktif ? 'Aktifkan / Perbarui PIN Keamanan' : 'Nonaktifkan PIN Keamanan',
      () => {
        const next = {
          ...settings,
          pinAktif: newPinAktif,
          pinKode: newPinKode.trim() || settings.pinKode,
        };
        setDb((prev) => ({
          ...prev,
          PENGATURAN: settingsToEntries(next),
        }));
        showToast(newPinAktif ? 'PIN Keamanan berhasil diaktifkan.' : 'PIN Keamanan dinonaktifkan.');
      }
    );
  };

  // Google Sheets Sync (Pull / Push)
  const handlePullSheets = () => {
    requirePin('Tarik Data dari Google Sheets', async () => {
      setIsSyncing(true);
      setSyncStatus('syncing');
      const res = await pullFromGoogleSheets(settings.gasUrl);
      setIsSyncing(false);
      setLastSyncMsg(res.message);
      if (res.ok && res.data) {
        setDb((prev) => {
          // Preserve local photos if Sheets didn't carry Foto_Base64
          const photoMap = new Map(
            prev.PRODUK_PUSAT.map((p) => [p.Kode_SKU, p.Foto_Base64])
          );
          const mergedProduk = res.data?.PRODUK_PUSAT
            ? res.data.PRODUK_PUSAT.map((p) => ({
                ...p,
                Foto_Base64: p.Foto_Base64 || photoMap.get(p.Kode_SKU),
              }))
            : prev.PRODUK_PUSAT;

          return {
            PRODUK_PUSAT: mergedProduk.length > 0 ? mergedProduk : prev.PRODUK_PUSAT,
            MITRA_EVENT: res.data?.MITRA_EVENT?.length ? res.data.MITRA_EVENT : prev.MITRA_EVENT,
            STOK_KANAL: res.data?.STOK_KANAL ?? prev.STOK_KANAL,
            TRANSAKSI_POS: res.data?.TRANSAKSI_POS ?? prev.TRANSAKSI_POS,
            LOG_MUTASI: res.data?.LOG_MUTASI ?? prev.LOG_MUTASI,
            PENGATURAN: res.data?.PENGATURAN?.length ? res.data.PENGATURAN : prev.PENGATURAN,
            LIST_EVENT: res.data?.LIST_EVENT ?? prev.LIST_EVENT,
            STOK_EVENT: res.data?.STOK_EVENT ?? prev.STOK_EVENT,
          };
        });
        setSyncStatus('synced');
        showToast('Data berhasil ditarik dari Google Sheets.');
      } else {
        setSyncStatus('error');
        showToast(res.message);
      }
    });
  };

  const handlePushSheets = () => {
    requirePin('Kirim Semua Data ke Google Sheets', async () => {
      setIsSyncing(true);
      setSyncStatus('syncing');
      const res = await pushToGoogleSheets(settings.gasUrl, db);
      setIsSyncing(false);
      setLastSyncMsg(res.message);
      setSyncStatus(res.ok ? 'synced' : 'error');
      showToast(res.message);
    });
  };

  const handleLoadDemo = () => {
    requirePin('Muat Mode Demo & Reset Cache Lokal', () => {
      const demo = createDemoDatabase();
      // Preserve custom endpoint or pin if user wants clean demo reset
      setDb(demo);
      setSyncStatus('demo');
      showToast('Mode Demo RYaNi berhasil dimuat.');
    });
  };

  // Product CRUD & Stock Adjustment
  const handleSaveProduct = (product: ProdukPusat, isEdit: boolean) => {
    setDb((prev) => {
      const exists = prev.PRODUK_PUSAT.some((p) => p.Kode_SKU === product.Kode_SKU);
      const nextProduk = exists
        ? prev.PRODUK_PUSAT.map((p) => (p.Kode_SKU === product.Kode_SKU ? product : p))
        : [product, ...prev.PRODUK_PUSAT];

      const log: LogMutasi = {
        ID_Mutasi: generateId('MUT'),
        Tanggal: nowTimestampStr(),
        Jenis_Mutasi: isEdit ? 'PENYESUAIAN' : 'STOK_MASUK',
        Sumber: 'Gudang Pusat',
        Tujuan: 'Katalog Pusat',
        Kode_SKU: product.Kode_SKU,
        Nama_Barang: product.Nama_Barang,
        Qty: product.Stok_Pusat,
        Stok_Akhir_Sumber: product.Stok_Pusat,
        Keterangan: isEdit ? 'Update data artikel' : 'Artikel baru ditambahkan',
      };
      return {
        ...prev,
        PRODUK_PUSAT: nextProduk,
        LOG_MUTASI: [log, ...prev.LOG_MUTASI],
      };
    });
    showToast(`Artikel ${product.Kode_SKU} tersimpan.`);
  };

  const handleDeleteProduct = (sku: string) => {
    requirePin(`Hapus Artikel ${sku}`, () => {
      setDb((prev) => ({
        ...prev,
        PRODUK_PUSAT: prev.PRODUK_PUSAT.filter((p) => p.Kode_SKU !== sku),
      }));
      showToast(`Artikel ${sku} dihapus.`);
    });
  };

  const handleQuickStockAdjust = (sku: string, delta: number, reason: string) => {
    const exec = () => {
      setDb((prev) => {
        const target = prev.PRODUK_PUSAT.find((p) => p.Kode_SKU === sku);
        if (!target) return prev;
        const nextStok = Math.max(0, target.Stok_Pusat + delta);
        const nextProduk = prev.PRODUK_PUSAT.map((p) =>
          p.Kode_SKU === sku
            ? { ...p, Stok_Pusat: nextStok, Update_Terakhir: nowTimestampStr() }
            : p
        );
        const log: LogMutasi = {
          ID_Mutasi: generateId('MUT'),
          Tanggal: nowTimestampStr(),
          Jenis_Mutasi: delta >= 0 ? 'STOK_MASUK' : 'PENYESUAIAN',
          Sumber: 'Gudang Pusat (Bandung)',
          Tujuan: 'Gudang Pusat (Bandung)',
          Kode_SKU: sku,
          Nama_Barang: target.Nama_Barang,
          Qty: delta,
          Stok_Akhir_Sumber: nextStok,
          Keterangan: reason,
        };
        return {
          ...prev,
          PRODUK_PUSAT: nextProduk,
          LOG_MUTASI: [log, ...prev.LOG_MUTASI],
        };
      });
      showToast(`Stok ${sku} diperbarui.`);
    };

    if (delta < 0) {
      requirePin(`Penyesuaian Stok Manual (${sku})`, exec);
    } else {
      exec();
    }
  };

  // Mitra & Event Operations
  const handleAddMitra = (m: MitraEvent) => {
    setDb((prev) => ({
      ...prev,
      MITRA_EVENT: [...prev.MITRA_EVENT, m],
    }));
    showToast(`Mitra ${m.Nama_Kanal} ditambahkan.`);
  };

  const handleAddEvent = (ev: ListEvent) => {
    setDb((prev) => ({
      ...prev,
      LIST_EVENT: [ev, ...prev.LIST_EVENT],
    }));
    showToast(`Event ${ev.Nama_Event} dibuat.`);
  };

  const handleAllocateMitra = (
    kanalId: string,
    items: { sku: string; qty: number }[],
    note: string
  ) => {
    const kanal = db.MITRA_EVENT.find((m) => m.ID_Kanal === kanalId);
    if (!kanal) return;
    const ts = nowTimestampStr();

    setDb((prev) => {
      let nextProduk = [...prev.PRODUK_PUSAT];
      const nextStokKanal = [...prev.STOK_KANAL];
      const newLogs: LogMutasi[] = [];

      items.forEach(({ sku, qty }) => {
        const prodIdx = nextProduk.findIndex((p) => p.Kode_SKU === sku);
        if (prodIdx < 0) return;
        const prod = nextProduk[prodIdx];
        const actualQty = Math.min(qty, prod.Stok_Pusat);
        if (actualQty <= 0) return;

        const sisaPusat = prod.Stok_Pusat - actualQty;
        nextProduk[prodIdx] = { ...prod, Stok_Pusat: sisaPusat, Update_Terakhir: ts };

        const skIdx = nextStokKanal.findIndex(
          (s) => s.ID_Kanal === kanalId && s.Kode_SKU === sku
        );
        if (skIdx >= 0) {
          nextStokKanal[skIdx] = {
            ...nextStokKanal[skIdx],
            Stok_Tersedia: nextStokKanal[skIdx].Stok_Tersedia + actualQty,
            Update_Terakhir: ts,
          };
        } else {
          nextStokKanal.push({
            ID_Stok_Kanal: generateId('SK'),
            ID_Kanal: kanalId,
            Nama_Kanal: kanal.Nama_Kanal,
            Kode_SKU: sku,
            Nama_Barang: prod.Nama_Barang,
            Warna: prod.Warna,
            Ukuran: prod.Ukuran,
            Harga_Jual: prod.Harga_Jual,
            Stok_Tersedia: actualQty,
            Update_Terakhir: ts,
          });
        }

        newLogs.push({
          ID_Mutasi: generateId('MUT'),
          Tanggal: ts,
          Jenis_Mutasi: 'TRANSFER_MITRA',
          Sumber: 'Gudang Pusat (Bandung)',
          Tujuan: kanal.Nama_Kanal,
          Kode_SKU: sku,
          Nama_Barang: prod.Nama_Barang,
          Qty: actualQty,
          Stok_Akhir_Sumber: sisaPusat,
          Keterangan: note,
        });
      });

      return {
        ...prev,
        PRODUK_PUSAT: nextProduk,
        STOK_KANAL: nextStokKanal,
        LOG_MUTASI: [...newLogs, ...prev.LOG_MUTASI],
      };
    });

    showToast(`Stok berhasil dialokasikan ke ${kanal.Nama_Kanal}.`);
  };

  const handleReturnMitraToPusat = (kanalId: string, sku: string, qty: number) => {
    const ts = nowTimestampStr();
    setDb((prev) => {
      const skIdx = prev.STOK_KANAL.findIndex(
        (s) => s.ID_Kanal === kanalId && s.Kode_SKU === sku
      );
      if (skIdx < 0 || prev.STOK_KANAL[skIdx].Stok_Tersedia <= 0) return prev;
      const sk = prev.STOK_KANAL[skIdx];
      const actualQty = Math.min(qty, sk.Stok_Tersedia);

      const nextStokKanal = prev.STOK_KANAL.map((row, idx) =>
        idx === skIdx
          ? { ...row, Stok_Tersedia: row.Stok_Tersedia - actualQty, Update_Terakhir: ts }
          : row
      );
      const nextProduk = prev.PRODUK_PUSAT.map((p) =>
        p.Kode_SKU === sku
          ? { ...p, Stok_Pusat: p.Stok_Pusat + actualQty, Update_Terakhir: ts }
          : p
      );
      const log: LogMutasi = {
        ID_Mutasi: generateId('MUT'),
        Tanggal: ts,
        Jenis_Mutasi: 'RETUR_MITRA',
        Sumber: sk.Nama_Kanal,
        Tujuan: 'Gudang Pusat (Bandung)',
        Kode_SKU: sku,
        Nama_Barang: sk.Nama_Barang,
        Qty: actualQty,
        Stok_Akhir_Sumber: sk.Stok_Tersedia - actualQty,
        Keterangan: 'Retur stok mitra ke Gudang Pusat',
      };
      return {
        ...prev,
        PRODUK_PUSAT: nextProduk,
        STOK_KANAL: nextStokKanal,
        LOG_MUTASI: [log, ...prev.LOG_MUTASI],
      };
    });
    showToast(`Retur ${sku} dari mitra ke Pusat diproses.`);
  };

  const handleAllocateEvent = (
    eventId: string,
    items: { sku: string; qty: number }[],
    note: string
  ) => {
    const ev = db.LIST_EVENT.find((e) => e.ID_Event === eventId);
    if (!ev) return;
    const ts = nowTimestampStr();

    setDb((prev) => {
      let nextProduk = [...prev.PRODUK_PUSAT];
      const nextStokEvent = [...prev.STOK_EVENT];
      const newLogs: LogMutasi[] = [];

      items.forEach(({ sku, qty }) => {
        const prodIdx = nextProduk.findIndex((p) => p.Kode_SKU === sku);
        if (prodIdx < 0) return;
        const prod = nextProduk[prodIdx];
        const actualQty = Math.min(qty, prod.Stok_Pusat);
        if (actualQty <= 0) return;

        const sisaPusat = prod.Stok_Pusat - actualQty;
        nextProduk[prodIdx] = { ...prod, Stok_Pusat: sisaPusat, Update_Terakhir: ts };

        const seIdx = nextStokEvent.findIndex(
          (se) => se.ID_Event === eventId && se.Kode_SKU === sku
        );
        if (seIdx >= 0) {
          nextStokEvent[seIdx] = {
            ...nextStokEvent[seIdx],
            Stok_Alokasi: nextStokEvent[seIdx].Stok_Alokasi + actualQty,
            Stok_Sisa: nextStokEvent[seIdx].Stok_Sisa + actualQty,
            Update_Terakhir: ts,
          };
        } else {
          nextStokEvent.push({
            ID_Stok_Event: generateId('SE'),
            ID_Event: eventId,
            Nama_Event: ev.Nama_Event,
            Kode_SKU: sku,
            Nama_Barang: prod.Nama_Barang,
            Warna: prod.Warna,
            Ukuran: prod.Ukuran,
            Harga_Jual: prod.Harga_Jual,
            Stok_Alokasi: actualQty,
            Stok_Terjual: 0,
            Stok_Sisa: actualQty,
            Update_Terakhir: ts,
          });
        }

        newLogs.push({
          ID_Mutasi: generateId('MUT'),
          Tanggal: ts,
          Jenis_Mutasi: 'ALOKASI_EVENT',
          Sumber: 'Gudang Pusat (Bandung)',
          Tujuan: ev.Nama_Event,
          Kode_SKU: sku,
          Nama_Barang: prod.Nama_Barang,
          Qty: actualQty,
          Stok_Akhir_Sumber: sisaPusat,
          Keterangan: note,
        });
      });

      return {
        ...prev,
        PRODUK_PUSAT: nextProduk,
        STOK_EVENT: nextStokEvent,
        LOG_MUTASI: [...newLogs, ...prev.LOG_MUTASI],
      };
    });

    showToast(`Stok event ${ev.Nama_Event} berhasil dialokasikan.`);
  };

  const handleCloseEventAutoReturn = (eventId: string) => {
    const ev = db.LIST_EVENT.find((e) => e.ID_Event === eventId);
    if (!ev) return;

    requirePin(`Tutup Event "${ev.Nama_Event}" & Auto-Retur Sisa Stok`, () => {
      const ts = nowTimestampStr();
      setDb((prev) => {
        let nextProduk = [...prev.PRODUK_PUSAT];
        const newLogs: LogMutasi[] = [];

        const nextStokEvent = prev.STOK_EVENT.map((se) => {
          if (se.ID_Event !== eventId || se.Stok_Sisa <= 0) return se;
          const sisa = se.Stok_Sisa;
          nextProduk = nextProduk.map((p) =>
            p.Kode_SKU === se.Kode_SKU
              ? { ...p, Stok_Pusat: p.Stok_Pusat + sisa, Update_Terakhir: ts }
              : p
          );
          newLogs.push({
            ID_Mutasi: generateId('MUT'),
            Tanggal: ts,
            Jenis_Mutasi: 'TUTUP_EVENT_RETUR',
            Sumber: se.Nama_Event,
            Tujuan: 'Gudang Pusat (Bandung)',
            Kode_SKU: se.Kode_SKU,
            Nama_Barang: se.Nama_Barang,
            Qty: sisa,
            Stok_Akhir_Sumber: 0,
            Keterangan: `Auto-retur sisa stok tutup event ${se.Nama_Event}`,
          });
          return { ...se, Stok_Sisa: 0, Update_Terakhir: ts };
        });

        const nextEvents = prev.LIST_EVENT.map((e) =>
          e.ID_Event === eventId ? { ...e, Status: 'DITUTUP' } : e
        );

        return {
          ...prev,
          PRODUK_PUSAT: nextProduk,
          STOK_EVENT: nextStokEvent,
          LIST_EVENT: nextEvents,
          LOG_MUTASI: [...newLogs, ...prev.LOG_MUTASI],
        };
      });

      showToast(`Event ${ev.Nama_Event} ditutup. Seluruh sisa stok dikembalikan ke Pusat.`);
    });
  };

  // POS Checkout
  const handleCompleteSale = (payload: {
    kanalId: string;
    kanalNama: string;
    tanggal: string;
    kasir: string;
    metodeBayar: string;
    diskonNominal: number;
    catatan: string;
    items: CartItem[];
  }): TransaksiPos | null => {
    const subtotal = payload.items.reduce((s, i) => s + i.Harga_Jual * i.Qty, 0);
    const totalBersih = Math.max(0, subtotal - payload.diskonNominal);
    const noInvoice = generateId('INV-RY');
    const ts = `${payload.tanggal} ${nowTimeStr()}`;

    const detailItems: TransaksiItem[] = payload.items.map((i) => ({
      Kode_SKU: i.Kode_SKU,
      Nama_Barang: i.Nama_Barang,
      Warna: i.Warna,
      Ukuran: i.Ukuran,
      Qty: i.Qty,
      Harga_Modal: i.Harga_Modal,
      Harga_Jual: i.Harga_Jual,
      Subtotal_Item: i.Harga_Jual * i.Qty,
    }));

    const newTx: TransaksiPos = {
      No_Invoice: noInvoice,
      Tanggal_Transaksi: payload.tanggal,
      Waktu_Input: ts,
      ID_Kanal: payload.kanalId,
      Nama_Kanal: payload.kanalNama,
      Kasir: payload.kasir,
      Metode_Bayar: payload.metodeBayar,
      Subtotal: subtotal,
      Diskon_Nominal: payload.diskonNominal,
      Total_Bersih: totalBersih,
      Status: 'LUNAS',
      Detail_Items_JSON: JSON.stringify(detailItems),
      Catatan: payload.catatan,
    };

    const isEvent = db.LIST_EVENT.some((e) => e.ID_Event === payload.kanalId);
    const isPusat = payload.kanalId === 'KNL-PUSAT';

    setDb((prev) => {
      let nextProduk = [...prev.PRODUK_PUSAT];
      let nextStokKanal = [...prev.STOK_KANAL];
      let nextStokEvent = [...prev.STOK_EVENT];
      const newLogs: LogMutasi[] = [];

      payload.items.forEach((item) => {
        let sisaSumber = 0;
        if (isPusat) {
          nextProduk = nextProduk.map((p) => {
            if (p.Kode_SKU !== item.Kode_SKU) return p;
            sisaSumber = Math.max(0, p.Stok_Pusat - item.Qty);
            return { ...p, Stok_Pusat: sisaSumber, Update_Terakhir: ts };
          });
        } else if (isEvent) {
          nextStokEvent = nextStokEvent.map((se) => {
            if (se.ID_Event !== payload.kanalId || se.Kode_SKU !== item.Kode_SKU) return se;
            sisaSumber = Math.max(0, se.Stok_Sisa - item.Qty);
            return {
              ...se,
              Stok_Terjual: se.Stok_Terjual + item.Qty,
              Stok_Sisa: sisaSumber,
              Update_Terakhir: ts,
            };
          });
        } else {
          nextStokKanal = nextStokKanal.map((sk) => {
            if (sk.ID_Kanal !== payload.kanalId || sk.Kode_SKU !== item.Kode_SKU) return sk;
            sisaSumber = Math.max(0, sk.Stok_Tersedia - item.Qty);
            return { ...sk, Stok_Tersedia: sisaSumber, Update_Terakhir: ts };
          });
        }

        newLogs.push({
          ID_Mutasi: generateId('MUT'),
          Tanggal: ts,
          Jenis_Mutasi: 'PENJUALAN_POS',
          Sumber: payload.kanalNama,
          Tujuan: noInvoice,
          Kode_SKU: item.Kode_SKU,
          Nama_Barang: item.Nama_Barang,
          Qty: item.Qty,
          Stok_Akhir_Sumber: sisaSumber,
          Keterangan: `Kasir ${payload.kasir} (${payload.metodeBayar})`,
        });
      });

      return {
        ...prev,
        PRODUK_PUSAT: nextProduk,
        STOK_KANAL: nextStokKanal,
        STOK_EVENT: nextStokEvent,
        TRANSAKSI_POS: [newTx, ...prev.TRANSAKSI_POS],
        LOG_MUTASI: [...newLogs, ...prev.LOG_MUTASI],
      };
    });

    showToast(`Transaksi ${noInvoice} berhasil dicatat!`);
    return newTx;
  };

  // Mutasi View Executor
  const handleExecuteMutation = (params: {
    jenis: 'STOK_MASUK' | 'TRANSFER_MITRA' | 'ALOKASI_EVENT' | 'PENYESUAIAN';
    sku: string;
    qty: number;
    targetId?: string;
    keterangan: string;
  }) => {
    if (params.jenis === 'TRANSFER_MITRA' && params.targetId) {
      handleAllocateMitra(params.targetId, [{ sku: params.sku, qty: Math.abs(params.qty) }], params.keterangan);
      return;
    }
    if (params.jenis === 'ALOKASI_EVENT' && params.targetId) {
      handleAllocateEvent(params.targetId, [{ sku: params.sku, qty: Math.abs(params.qty) }], params.keterangan);
      return;
    }
    handleQuickStockAdjust(
      params.sku,
      params.jenis === 'STOK_MASUK' ? Math.abs(params.qty) : params.qty,
      params.keterangan
    );
  };

  // Helper to restore or deduct stock on a channel during Edit / Delete / Return
  const adjustChannelStockInDb = (
    prev: RyaniDatabase,
    kanalId: string,
    sku: string,
    deltaQty: number // + adds back to channel, - deducts from channel
  ): RyaniDatabase => {
    const ts = nowTimestampStr();
    const isPusat = kanalId === 'KNL-PUSAT';
    const isEvent = prev.LIST_EVENT.some((e) => e.ID_Event === kanalId);

    if (isPusat) {
      return {
        ...prev,
        PRODUK_PUSAT: prev.PRODUK_PUSAT.map((p) =>
          p.Kode_SKU === sku
            ? { ...p, Stok_Pusat: Math.max(0, p.Stok_Pusat + deltaQty), Update_Terakhir: ts }
            : p
        ),
      };
    }
    if (isEvent) {
      return {
        ...prev,
        STOK_EVENT: prev.STOK_EVENT.map((se) =>
          se.ID_Event === kanalId && se.Kode_SKU === sku
            ? {
                ...se,
                Stok_Sisa: Math.max(0, se.Stok_Sisa + deltaQty),
                Stok_Terjual: Math.max(0, se.Stok_Terjual - deltaQty),
                Update_Terakhir: ts,
              }
            : se
        ),
      };
    }
    return {
      ...prev,
      STOK_KANAL: prev.STOK_KANAL.map((sk) =>
        sk.ID_Kanal === kanalId && sk.Kode_SKU === sku
          ? {
              ...sk,
              Stok_Tersedia: Math.max(0, sk.Stok_Tersedia + deltaQty),
              Update_Terakhir: ts,
            }
          : sk
      ),
    };
  };

  const handleEditTransaction = (updatedTx: TransaksiPos) => {
    requirePin(`Edit Transaksi ${updatedTx.No_Invoice}`, () => {
      setDb((prev) => {
        const oldTx = prev.TRANSAKSI_POS.find((t) => t.No_Invoice === updatedTx.No_Invoice);
        if (!oldTx) return prev;
        let nextDb = { ...prev };

        const oldItems: TransaksiItem[] = JSON.parse(oldTx.Detail_Items_JSON || '[]');
        const newItems: TransaksiItem[] = JSON.parse(updatedTx.Detail_Items_JSON || '[]');

        // Reconcile stock differences per SKU
        const allSkus = new Set([
          ...oldItems.map((i) => i.Kode_SKU),
          ...newItems.map((i) => i.Kode_SKU),
        ]);

        allSkus.forEach((sku) => {
          const oldQ = oldItems.find((i) => i.Kode_SKU === sku)?.Qty || 0;
          const newQ = newItems.find((i) => i.Kode_SKU === sku)?.Qty || 0;
          const diff = oldQ - newQ; // + means items returned to stock, - means extra sold
          if (diff !== 0) {
            nextDb = adjustChannelStockInDb(nextDb, oldTx.ID_Kanal, sku, diff);
          }
        });

        nextDb.TRANSAKSI_POS = nextDb.TRANSAKSI_POS.map((t) =>
          t.No_Invoice === updatedTx.No_Invoice ? updatedTx : t
        );
        return nextDb;
      });
      showToast(`Transaksi ${updatedTx.No_Invoice} diperbarui.`);
    });
  };

  const handleDeleteTransaction = (noInvoice: string) => {
    requirePin(`Batalkan / Hapus Transaksi ${noInvoice}`, () => {
      setDb((prev) => {
        const oldTx = prev.TRANSAKSI_POS.find((t) => t.No_Invoice === noInvoice);
        if (!oldTx) return prev;
        let nextDb = { ...prev };
        const oldItems: TransaksiItem[] = JSON.parse(oldTx.Detail_Items_JSON || '[]');

        oldItems.forEach((it) => {
          nextDb = adjustChannelStockInDb(nextDb, oldTx.ID_Kanal, it.Kode_SKU, it.Qty);
        });

        nextDb.TRANSAKSI_POS = nextDb.TRANSAKSI_POS.map((t) =>
          t.No_Invoice === noInvoice ? { ...t, Status: 'DIBATALKAN' } : t
        );

        nextDb.LOG_MUTASI = [
          {
            ID_Mutasi: generateId('MUT'),
            Tanggal: nowTimestampStr(),
            Jenis_Mutasi: 'RETUR_PENJUALAN',
            Sumber: noInvoice,
            Tujuan: oldTx.Nama_Kanal,
            Kode_SKU: oldItems[0]?.Kode_SKU || '-',
            Nama_Barang: `Pembatalan ${noInvoice}`,
            Qty: oldItems.reduce((s, i) => s + i.Qty, 0),
            Stok_Akhir_Sumber: 0,
            Keterangan: 'Transaksi dibatalkan & stok dipulihkan',
          },
          ...nextDb.LOG_MUTASI,
        ];
        return nextDb;
      });
      showToast(`Transaksi ${noInvoice} dibatalkan dan stok dipulihkan.`);
    });
  };

  const handleProcessReturnExchange = (params: {
    noInvoice: string;
    returnSku: string;
    returnQty: number;
    actionType: 'RETUR' | 'TUKAR';
    exchangeSku?: string;
    note: string;
  }) => {
    requirePin(`${params.actionType === 'TUKAR' ? 'Tukar Barang' : 'Retur Barang'} (${params.noInvoice})`, () => {
      setDb((prev) => {
        const tx = prev.TRANSAKSI_POS.find((t) => t.No_Invoice === params.noInvoice);
        if (!tx) return prev;
        let nextDb = { ...prev };
        const items: TransaksiItem[] = JSON.parse(tx.Detail_Items_JSON || '[]');
        const targetItem = items.find((i) => i.Kode_SKU === params.returnSku);
        if (!targetItem) return prev;

        const rQty = Math.min(params.returnQty, targetItem.Qty);
        // 1. Return old item back to channel stock
        nextDb = adjustChannelStockInDb(nextDb, tx.ID_Kanal, params.returnSku, rQty);

        let updatedItems = items
          .map((it) =>
            it.Kode_SKU === params.returnSku
              ? {
                  ...it,
                  Qty: it.Qty - rQty,
                  Subtotal_Item: it.Harga_Jual * (it.Qty - rQty),
                }
              : it
          )
          .filter((it) => it.Qty > 0);

        // 2. If exchange, deduct new SKU from Gudang Pusat (or channel) & add to invoice
        if (params.actionType === 'TUKAR' && params.exchangeSku) {
          const exProd = nextDb.PRODUK_PUSAT.find((p) => p.Kode_SKU === params.exchangeSku);
          if (exProd) {
            nextDb = adjustChannelStockInDb(nextDb, 'KNL-PUSAT', exProd.Kode_SKU, -rQty);
            const existingEx = updatedItems.find((i) => i.Kode_SKU === exProd.Kode_SKU);
            if (existingEx) {
              existingEx.Qty += rQty;
              existingEx.Subtotal_Item = existingEx.Qty * existingEx.Harga_Jual;
            } else {
              updatedItems.push({
                Kode_SKU: exProd.Kode_SKU,
                Nama_Barang: exProd.Nama_Barang,
                Warna: exProd.Warna,
                Ukuran: exProd.Ukuran,
                Qty: rQty,
                Harga_Modal: exProd.Harga_Modal,
                Harga_Jual: exProd.Harga_Jual,
                Subtotal_Item: exProd.Harga_Jual * rQty,
              });
            }
          }
        }

        const newSub = updatedItems.reduce((s, i) => s + i.Subtotal_Item, 0);
        const newNet = Math.max(0, newSub - tx.Diskon_Nominal);
        const nextStatus =
          params.actionType === 'TUKAR'
            ? 'DITUKAR'
            : updatedItems.length === 0
            ? 'RETUR_PENUH'
            : 'RETUR_SEBAGIAN';

        nextDb.TRANSAKSI_POS = nextDb.TRANSAKSI_POS.map((t) =>
          t.No_Invoice === tx.No_Invoice
            ? {
                ...t,
                Subtotal: newSub,
                Total_Bersih: newNet,
                Status: nextStatus,
                Detail_Items_JSON: JSON.stringify(updatedItems),
                Catatan: `${t.Catatan ? t.Catatan + ' · ' : ''}${params.note}`,
              }
            : t
        );

        nextDb.LOG_MUTASI = [
          {
            ID_Mutasi: generateId('MUT'),
            Tanggal: nowTimestampStr(),
            Jenis_Mutasi: params.actionType === 'TUKAR' ? 'TUKAR_BARANG' : 'RETUR_PENJUALAN',
            Sumber: tx.No_Invoice,
            Tujuan: tx.Nama_Kanal,
            Kode_SKU: params.returnSku,
            Nama_Barang: targetItem.Nama_Barang,
            Qty: rQty,
            Stok_Akhir_Sumber: 0,
            Keterangan: params.note,
          },
          ...nextDb.LOG_MUTASI,
        ];

        return nextDb;
      });
      showToast(
        params.actionType === 'TUKAR'
          ? 'Tukar barang selesai & stok disesuaikan.'
          : 'Retur barang selesai & stok dipulihkan.'
      );
    });
  };

  const navItems: { id: NavTab; label: string; icon: React.ReactNode }[] = [
    { id: 'overview', label: 'Dashboard Overview', icon: <Home className="w-4 h-4" /> },
    { id: 'stok_pusat', label: 'Stok Pusat', icon: <Package className="w-4 h-4" /> },
    { id: 'mitra', label: 'Mitra & Konsinyasi', icon: <Users className="w-4 h-4" /> },
    { id: 'event', label: 'Event & Bazar', icon: <CalendarDays className="w-4 h-4" /> },
    { id: 'pos', label: 'Kasir POS', icon: <ShoppingCart className="w-4 h-4" /> },
    { id: 'mutasi', label: 'Mutasi & Alokasi', icon: <ArrowLeftRight className="w-4 h-4" /> },
    { id: 'retur', label: 'Retur & Tukar', icon: <Undo2 className="w-4 h-4" /> },
    { id: 'laporan', label: 'Laporan & Laba (HPP)', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'pengaturan', label: 'Pengaturan / Sync', icon: <Settings className="w-4 h-4" /> },
  ];

  const handleOpenTransferFromSpotlight = (sku: string) => {
    setTransferInitialSku(sku);
    setActiveTab('mutasi');
  };

  const syncStatusLabel =
    syncStatus === 'synced'
      ? 'Terhubung (Google Sheets)'
      : syncStatus === 'syncing'
      ? 'Menyinkronkan...'
      : syncStatus === 'demo'
      ? 'Mode Demo'
      : syncStatus === 'error'
      ? 'Gagal Sync (Cache Lokal)'
      : 'Cache Lokal Siap';

  return (
    <div className="min-h-screen bg-[#0e0f12] text-[#f3efe6] flex flex-col lg:flex-row">
      {/* Desktop Sidebar Navigation */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-white/10 bg-[#121318] no-print">
        {/* Brand Header with Exact RYaNi Logo */}
        <div className="px-5 py-5 border-b border-white/10 flex items-center gap-3">
          <div className="h-12 w-14 rounded-lg bg-black border border-[#d6b46c]/30 p-1 flex items-center justify-center shrink-0">
            <img src={logoSrc} alt="RYaNi Logo" className="max-h-full max-w-full object-contain" />
          </div>
          <div className="min-w-0">
            <div className="font-editorial text-xl font-bold tracking-wider text-[#ebd094] leading-none">
              RYaNi
            </div>
            <div className="text-[10px] tracking-[0.18em] text-[#a8a296] mt-1 truncate">
              {settings.sloganStruk}
            </div>
          </div>
        </div>

        {/* Navigation List */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  playTone('click', settings.soundEnabled);
                  setActiveTab(item.id);
                }}
                className={`w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-xs font-medium transition-colors text-left ${
                  active
                    ? 'bg-[#d6b46c]/15 text-[#ebd094] border border-[#d6b46c]/35'
                    : 'text-[#a8a296] hover:text-[#f3efe6] hover:bg-white/5 border border-transparent'
                }`}
              >
                <span className={active ? 'text-[#d6b46c]' : 'text-[#847f75]'}>{item.icon}</span>
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Sidebar Summary Footer matching UI Reference */}
        <div className="p-3.5 space-y-3 border-t border-white/10">
          <button
            type="button"
            onClick={() => setActiveTab('stok_pusat')}
            className="w-full text-left rounded-xl border border-white/10 bg-[#181a20] p-3 hover:border-[#d6b46c]/35 transition-colors"
          >
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#a8a296]">Total Stok Pusat:</span>
              <strong className="text-[#f3efe6] tabular-nums">{totalPcsPusat} pcs</strong>
            </div>
            <div className="flex items-center justify-between text-xs mt-1.5">
              <span className="text-amber-300/90">Low Stock Alert:</span>
              <strong className="text-amber-300 tabular-nums">{lowStockCount} SKU</strong>
            </div>
          </button>

          <div className="flex items-center gap-2.5 px-1">
            <div className="h-8 w-8 rounded-full bg-[#d6b46c]/20 border border-[#d6b46c]/40 flex items-center justify-center text-xs font-bold text-[#ebd094] shrink-0">
              RY
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#f3efe6] truncate">
                {settings.namaKasirDefault}
              </div>
              <div className="text-[11px] text-[#847f75] truncate">{settings.namaButik}</div>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-h-screen pb-20 lg:pb-6">
        {/* Top Bar matching UI Reference */}
        <header className="sticky top-0 z-30 border-b border-white/10 bg-[#101115]/95 backdrop-blur-md px-4 sm:px-6 py-3 no-print">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Left: Mobile Logo + Workspace Title */}
            <div className="flex items-center gap-3 min-w-0">
              <div className="lg:hidden h-10 w-12 rounded-md bg-black border border-[#d6b46c]/30 p-0.5 flex items-center justify-center shrink-0">
                <img src={logoSrc} alt="RYaNi" className="max-h-full max-w-full object-contain" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-semibold text-[#ebd094] tracking-wider">RYaNi</span>
                  <span className="text-white/25" aria-hidden="true">·</span>
                  <span className="text-[#a8a296] truncate">Pusat, Mitra & Event</span>
                </div>
              </div>
            </div>

            {/* Right: Search + Low Stock Bell + Sync Status + KASIR POS CTA */}
            <div className="flex items-center gap-2.5 sm:gap-3 flex-1 sm:flex-initial justify-end">
              <div className="relative hidden sm:block w-56 md:w-64">
                <Search className="w-3.5 h-3.5 text-[#847f75] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari produk, SKU, warna..."
                  className="w-full rounded-lg border border-white/10 bg-[#17191f] pl-8 pr-3 py-1.5 text-xs text-[#f3efe6] placeholder:text-[#726e65] focus:border-[#d6b46c]/50 focus:outline-none"
                />
              </div>

              <button
                type="button"
                onClick={() => setActiveTab('stok_pusat')}
                className="relative rounded-lg border border-white/10 bg-[#17191f] p-2 text-[#c8c2b4] hover:text-white"
                title={`Peringatan Stok Rendah (${lowStockCount})`}
              >
                <Bell className="w-4 h-4" />
                {lowStockCount > 0 && (
                  <span className="absolute -top-1 -right-1 h-4 min-w-4 rounded-full bg-amber-500 px-1 text-[10px] font-bold text-black flex items-center justify-center tabular-nums">
                    {lowStockCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('pengaturan')}
                className="hidden md:inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#17191f] px-3 py-1.5 text-xs text-[#c8c2b4] hover:border-[#d6b46c]/40 whitespace-nowrap"
                title="Buka Pengaturan & Sinkronisasi"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${
                    syncStatus === 'synced'
                      ? 'text-emerald-400'
                      : syncStatus === 'error'
                      ? 'text-rose-400'
                      : 'text-[#d6b46c]'
                  } ${isSyncing ? 'animate-spin' : ''}`}
                />
                <span>{syncStatusLabel}</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('pos')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#d6b46c] px-3.5 py-2 text-xs font-bold text-[#111215] hover:bg-[#e5c98b] transition-colors whitespace-nowrap shrink-0"
              >
                <ShoppingCart className="w-3.5 h-3.5" />
                KASIR POS
              </button>
            </div>
          </div>

          {/* Mobile Search Bar */}
          <div className="mt-2.5 sm:hidden relative">
            <Search className="w-3.5 h-3.5 text-[#847f75] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari produk, kode SKU, warna..."
              className="w-full rounded-lg border border-white/10 bg-[#17191f] pl-8 pr-3 py-2 text-xs text-[#f3efe6] placeholder:text-[#726e65] focus:border-[#d6b46c]/50 focus:outline-none"
            />
          </div>
        </header>

        {/* Workspace Viewport */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1400px] w-full mx-auto no-print">
          {(activeTab === 'overview' || activeTab === 'stok_pusat') && (
            <OverviewAndStockView
              mode={activeTab}
              produk={db.PRODUK_PUSAT}
              mitra={db.MITRA_EVENT}
              stokKanal={db.STOK_KANAL}
              listEvent={db.LIST_EVENT}
              stokEvent={db.STOK_EVENT}
              transaksi={db.TRANSAKSI_POS}
              searchQuery={searchQuery}
              selectedKanalFilter={selectedKanalFilter}
              onChangeKanalFilter={setSelectedKanalFilter}
              onSaveProduct={handleSaveProduct}
              onDeleteProduct={handleDeleteProduct}
              onQuickStockAdjust={handleQuickStockAdjust}
              onNavigate={setActiveTab}
              onOpenTransferModal={handleOpenTransferFromSpotlight}
              onPrintLabel={(product) => setPrintDoc({ kind: 'label', product })}
              onPrintSalesToday={() =>
                setPrintDoc({
                  kind: 'sales_report',
                  transactions: db.TRANSAKSI_POS.filter(
                    (t) => t.Tanggal_Transaksi === todayISO()
                  ),
                  kanalLabel: 'Semua Kanal (Hari Ini)',
                  dateFrom: todayISO(),
                  dateTo: todayISO(),
                  includeHpp: true,
                  notes: '',
                })
              }
              onSyncNow={() => setActiveTab('pengaturan')}
            />
          )}

          {(activeTab === 'mitra' || activeTab === 'event') && (
            <MitraEventView
              activeTab={activeTab}
              produk={db.PRODUK_PUSAT}
              mitra={db.MITRA_EVENT}
              stokKanal={db.STOK_KANAL}
              listEvent={db.LIST_EVENT}
              stokEvent={db.STOK_EVENT}
              onAddMitra={handleAddMitra}
              onAddEvent={handleAddEvent}
              onAllocateMitra={handleAllocateMitra}
              onReturnMitraToPusat={handleReturnMitraToPusat}
              onAllocateEvent={handleAllocateEvent}
              onCloseEventAutoReturn={handleCloseEventAutoReturn}
            />
          )}

          {activeTab === 'pos' && (
            <PosView
              produk={db.PRODUK_PUSAT}
              mitra={db.MITRA_EVENT}
              stokKanal={db.STOK_KANAL}
              listEvent={db.LIST_EVENT}
              stokEvent={db.STOK_EVENT}
              settings={settings}
              searchQuery={searchQuery}
              onToggleSound={() => handleUpdateSettings({ soundEnabled: !settings.soundEnabled })}
              onCompleteSale={handleCompleteSale}
              onPrintReceipt={(tx) => setPrintDoc({ kind: 'receipt', tx, mode: '58mm' })}
            />
          )}

          {(activeTab === 'mutasi' || activeTab === 'retur') && (
            <MutasiReturView
              mode={activeTab}
              produk={db.PRODUK_PUSAT}
              mitra={db.MITRA_EVENT}
              listEvent={db.LIST_EVENT}
              logMutasi={db.LOG_MUTASI}
              transaksi={db.TRANSAKSI_POS}
              initialTransferSku={transferInitialSku}
              onExecuteMutation={handleExecuteMutation}
              onEditTransaction={handleEditTransaction}
              onDeleteTransaction={handleDeleteTransaction}
              onProcessReturnExchange={handleProcessReturnExchange}
              onPrintReceipt={(tx) => setPrintDoc({ kind: 'receipt', tx, mode: '58mm' })}
            />
          )}

          {activeTab === 'laporan' && (
            <LaporanView
              produk={db.PRODUK_PUSAT}
              mitra={db.MITRA_EVENT}
              listEvent={db.LIST_EVENT}
              transaksi={db.TRANSAKSI_POS}
              onPrintSalesReport={(params) =>
                setPrintDoc({ kind: 'sales_report', ...params })
              }
              onPrintStockReport={(includeHpp) =>
                setPrintDoc({
                  kind: 'stock_report',
                  produk: db.PRODUK_PUSAT,
                  stokKanal: db.STOK_KANAL,
                  stokEvent: db.STOK_EVENT,
                  kanalFilterLabel: 'Seluruh Kanal (Pusat, Mitra & Event)',
                  includeHpp,
                })
              }
            />
          )}

          {activeTab === 'pengaturan' && (
            <SettingsView
              settings={settings}
              logoSrc={logoSrc}
              isSyncing={isSyncing}
              lastSyncMsg={lastSyncMsg}
              onUpdateSettings={handleUpdateSettings}
              onPullSheets={handlePullSheets}
              onPushSheets={handlePushSheets}
              onLoadDemoMode={handleLoadDemo}
              onChangePinProtected={handleChangePinProtected}
            />
          )}
        </main>
      </div>

      {/* Ergonomic Mobile / iPhone Bottom Navigation Bar */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-white/10 bg-[#121318]/95 backdrop-blur-md px-2 py-1.5 pb-[calc(0.35rem+env(safe-area-inset-bottom))] grid grid-cols-5 gap-1 no-print">
        {[
          { id: 'overview' as NavTab, label: 'Overview', icon: <Home className="w-4 h-4" /> },
          { id: 'stok_pusat' as NavTab, label: 'Stok', icon: <Package className="w-4 h-4" /> },
          { id: 'pos' as NavTab, label: 'Kasir', icon: <ShoppingCart className="w-4 h-4" /> },
          { id: 'mitra' as NavTab, label: 'Mitra', icon: <Store className="w-4 h-4" /> },
        ].map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setActiveTab(tab.id);
              }}
              className={`flex flex-col items-center justify-center py-1 rounded-lg text-[10px] font-medium transition-colors ${
                active ? 'text-[#ebd094] bg-[#d6b46c]/15' : 'text-[#9b978c]'
              }`}
            >
              {tab.icon}
              <span className="mt-0.5">{tab.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileMenuOpen((v) => !v)}
          className={`flex flex-col items-center justify-center py-1 rounded-lg text-[10px] font-medium ${
            mobileMenuOpen ? 'text-[#ebd094] bg-[#d6b46c]/15' : 'text-[#9b978c]'
          }`}
        >
          <Menu className="w-4 h-4" />
          <span className="mt-0.5">Menu</span>
        </button>
      </nav>

      {/* Mobile Drawer Sheet for Secondary Tabs */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end no-print">
          <div className="w-full rounded-t-2xl border-t border-[#d6b46c]/30 bg-[#15171c] p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] space-y-3">
            <div className="flex items-center justify-between mb-1">
              <span className="font-editorial text-lg font-semibold text-[#ebd094]">
                Menu Operasional RYaNi
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg p-1.5 text-[#9b978c]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              {[
                { id: 'event' as NavTab, label: 'Event & Bazar', icon: <CalendarDays className="w-4 h-4" /> },
                { id: 'mutasi' as NavTab, label: 'Mutasi & Alokasi', icon: <ArrowLeftRight className="w-4 h-4" /> },
                { id: 'retur' as NavTab, label: 'Retur & Tukar', icon: <Undo2 className="w-4 h-4" /> },
                { id: 'laporan' as NavTab, label: 'Laporan & HPP', icon: <BarChart3 className="w-4 h-4" /> },
                { id: 'pengaturan' as NavTab, label: 'Pengaturan / Sync', icon: <Settings className="w-4 h-4" /> },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(m.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-3 text-left font-medium ${
                    activeTab === m.id
                      ? 'border-[#d6b46c] bg-[#d6b46c]/15 text-[#ebd094]'
                      : 'border-white/10 bg-[#0e0f12] text-[#f3efe6]'
                  }`}
                >
                  <span className="text-[#d6b46c]">{m.icon}</span>
                  <span>{m.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed bottom-20 lg:bottom-6 right-4 z-50 rounded-xl border border-[#d6b46c]/40 bg-[#181a20] px-4 py-2.5 text-xs font-medium text-[#ebd094] shadow-2xl no-print">
          {toastMsg}
        </div>
      )}

      {/* PIN Modal */}
      <PinModal
        open={Boolean(pendingPinAction)}
        actionLabel={pendingPinAction?.label || ''}
        expectedPin={settings.pinKode}
        onSuccess={() => {
          const fn = pendingPinAction?.run;
          setPendingPinAction(null);
          fn?.();
        }}
        onCancel={() => setPendingPinAction(null)}
        onErrorSound={() => playTone('pin_error', settings.soundEnabled)}
      />

      {/* Print / PDF Preview Overlay */}
      <PrintView
        doc={printDoc}
        logoSrc={logoSrc}
        settings={settings}
        onClose={() => setPrintDoc(null)}
        onChangeReceiptMode={(mode) => {
          if (printDoc && printDoc.kind === 'receipt') {
            setPrintDoc({ ...printDoc, mode });
          }
        }}
      />
    </div>
  );
}

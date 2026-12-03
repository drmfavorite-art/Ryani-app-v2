export type CategoryType =
  | 'Gamis / Abaya'
  | 'Hijab / Khimar'
  | 'Outer / Blazer'
  | 'Vest'
  | 'Tunik'
  | 'Top / Skirt / Pants'
  | 'Aksesori';

export interface ProdukPusat {
  Kode_SKU: string;
  Nama_Barang: string;
  Kategori: CategoryType | string;
  Warna: string;
  Ukuran: string;
  Harga_Modal: number;
  Harga_Jual: number;
  Stok_Pusat: number;
  Min_Stok: number;
  Update_Terakhir: string;
  Foto_Base64?: string;
}

export type ChannelType = 'PUSAT' | 'MITRA' | 'EVENT';

export interface MitraEvent {
  ID_Kanal: string;
  Nama_Kanal: string;
  Tipe: ChannelType;
  PIC: string;
  Kontak: string;
  Status: 'AKTIF' | 'NONAKTIF' | 'SELESAI' | string;
  Tanggal_Mulai: string;
  Catatan: string;
}

export interface StokKanal {
  ID_Stok_Kanal: string;
  ID_Kanal: string;
  Nama_Kanal: string;
  Kode_SKU: string;
  Nama_Barang: string;
  Warna: string;
  Ukuran: string;
  Harga_Jual: number;
  Stok_Tersedia: number;
  Update_Terakhir: string;
}

export interface ListEvent {
  ID_Event: string;
  Nama_Event: string;
  Lokasi: string;
  Tanggal_Mulai: string;
  Tanggal_Selesai: string;
  PIC: string;
  Target_Omzet: number;
  Status: 'AKTIF' | 'SELESAI' | 'DITUTUP' | string;
  Catatan: string;
}

export interface StokEvent {
  ID_Stok_Event: string;
  ID_Event: string;
  Nama_Event: string;
  Kode_SKU: string;
  Nama_Barang: string;
  Warna: string;
  Ukuran: string;
  Harga_Jual: number;
  Stok_Alokasi: number;
  Stok_Terjual: number;
  Stok_Sisa: number;
  Update_Terakhir: string;
}

export interface TransaksiItem {
  Kode_SKU: string;
  Nama_Barang: string;
  Warna: string;
  Ukuran: string;
  Qty: number;
  Harga_Modal: number;
  Harga_Jual: number;
  Subtotal_Item: number;
}

export interface TransaksiPos {
  No_Invoice: string;
  Tanggal_Transaksi: string; // YYYY-MM-DD
  Waktu_Input: string; // HH:mm:ss or ISO
  ID_Kanal: string;
  Nama_Kanal: string;
  Kasir: string;
  Metode_Bayar: 'Tunai' | 'QRIS' | 'Transfer Bank' | 'Kartu Debit/EDC' | string;
  Subtotal: number;
  Diskon_Nominal: number;
  Total_Bersih: number;
  Status: 'LUNAS' | 'RETUR_SEBAGIAN' | 'RETUR_PENUH' | 'DITUKAR' | 'DIBATALKAN' | string;
  Detail_Items_JSON: string;
  Catatan: string;
}

export interface LogMutasi {
  ID_Mutasi: string;
  Tanggal: string;
  Jenis_Mutasi:
    | 'STOK_MASUK'
    | 'TRANSFER_MITRA'
    | 'ALOKASI_EVENT'
    | 'RETUR_MITRA'
    | 'TUTUP_EVENT_RETUR'
    | 'PENYESUAIAN'
    | 'PENJUALAN_POS'
    | 'RETUR_PENJUALAN'
    | 'TUKAR_BARANG'
    | string;
  Sumber: string;
  Tujuan: string;
  Kode_SKU: string;
  Nama_Barang: string;
  Qty: number;
  Stok_Akhir_Sumber: number;
  Keterangan: string;
}

export interface PengaturanEntry {
  Kunci: string;
  Nilai: string;
}

export interface AppSettings {
  gasUrl: string;
  namaButik: string;
  sloganStruk: string;
  alamatButik: string;
  kontakButik: string;
  tampilWatermark: boolean;
  soundEnabled: boolean;
  pinAktif: boolean;
  pinKode: string;
  logoCustomBase64: string;
  namaKasirDefault: string;
}

export interface RyaniDatabase {
  PRODUK_PUSAT: ProdukPusat[];
  MITRA_EVENT: MitraEvent[];
  STOK_KANAL: StokKanal[];
  TRANSAKSI_POS: TransaksiPos[];
  LOG_MUTASI: LogMutasi[];
  PENGATURAN: PengaturanEntry[];
  LIST_EVENT: ListEvent[];
  STOK_EVENT: StokEvent[];
}

export type NavTab =
  | 'overview'
  | 'stok_pusat'
  | 'mitra'
  | 'event'
  | 'pos'
  | 'mutasi'
  | 'retur'
  | 'laporan'
  | 'pengaturan';

export type SyncStatus = 'synced' | 'local' | 'syncing' | 'demo' | 'error';

export interface CartItem {
  Kode_SKU: string;
  Nama_Barang: string;
  Warna: string;
  Ukuran: string;
  Harga_Modal: number;
  Harga_Jual: number;
  Qty: number;
  Max_Stok: number;
}

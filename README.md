# Rekap HMCRG

Web rekap **bulanan** penjualan **SP & VCR** dan stok **ACC, VCR, HP** untuk
HM Caringin. Minimalis, tanpa framework, tanpa CDN. Data disimpan di repo
GitHub private sebagai satu file JSON.

- **Aplikasi:** https://dailicius.github.io/rekap-hmcrg/
- **Database:** repo private `dailicius/rekap-hmcrg-data` → `data-v3.json`

## Cara pakai

1. Buka aplikasi.
2. Pilih **periode bulan** di bar atas.
3. Tab **Penjualan** → tambah produk di dalam grup, lalu isi qty. Tekan
   **Enter** untuk pindah ke kolom qty berikutnya.
4. Tab **Laporan** → salin teks laporan.
5. Tab **Stok** → isi stok ACC / VCR / HP per item.
6. Tab **Pengaturan** → tempel token GitHub supaya data tersimpan ke repo
   data dan bisa dipakai dari perangkat lain.

Tanpa token, aplikasi tetap berjalan dan menyimpan data di browser
(`localStorage`). Data baru dikirim ke GitHub setelah terhubung.

## Katalog awal

Saat ini katalog **hanya berisi grup, belum ada produk**. Produk ditambahkan
sendiri lewat tombol **+ Tambah produk** di tiap grup.

**SP**

`IM3`, `TRI`, `XL`, `AXIS`, `TSEL`, `BYU`, `SMART`

**VCR**

`SMART`, `TSEL`, `BYU`, `XL`, `AIGO`, `ISAT`, `TRI`

Grup bawaan tersebut **terkunci**: namanya tidak bisa diubah dan grupnya tidak
bisa dihapus. Produk di dalamnya tetap bisa ditambah, diubah, dan dihapus.
Kalau perlu grup baru di luar daftar itu, gunakan **+ Tambah grup**.

## Model data

```json
{
  "version": 3,
  "updatedAt": "2026-12-04T07:00:00.000Z",
  "catalog": {
    "SP": [
      {
        "id": "sp-im3",
        "name": "IM3",
        "flat": false,
        "locked": true,
        "items": []
      }
    ],
    "VCR": [
      {
        "id": "vcr-smart",
        "name": "SMART",
        "flat": false,
        "locked": true,
        "items": []
      }
    ]
  },
  "sales": {
    "2026-12": { "sp-im3-01": 5 }
  },
  "stock": {
    "ACC": [{ "id": "stk-...", "name": "Contoh item", "qty": 10 }],
    "VCR": [],
    "HP": []
  },
  "branch": "HMCRG"
}
```

- `catalog.SP` / `catalog.VCR` berisi grup. Tiap grup punya produk di `items`.
- `locked: true` membuat grup tidak bisa diganti nama atau dihapus.
- `flat: true` membuat judul grup tidak dicetak di laporan. Grup bawaan
  memakai judul; opsi ini tersedia untuk grup tambahan.
- `sales` menyimpan qty per **bulan** per id produk.
- Menghapus produk/grup juga menghapus qty-nya di semua bulan.
- `branch` dipakai pada baris `Cabang: …` di laporan.

## Format laporan

```
Laporan perhitungan penjualan produk bulan Desember 2026
Cabang: HMCRG

IM3:

VOC IM3 2.5/5: 5
VOC FU 5.5:

TRI:

...
```

- Default **tanpa total** agar sama seperti contoh. Ada opsi
  **Sertakan total**.
- Opsi **Hanya yang terjual** menyembunyikan produk dengan qty 0.
- Laporan bisa disalin atau diunduh sebagai `.txt`.

## Keamanan

- Token **hanya** disimpan di `localStorage` browser, tidak pernah ditulis ke
  repo atau dikirim ke server lain selain `api.github.com`.
- Gunakan fine-grained token yang dibatasi ke repo data saja, permission
  **Contents: Read and write**.
- Jika token bocor: revoke di GitHub → buat token baru → tempel ulang.
- Aplikasi publik, tetapi data tetap private karena repo data private dan
  butuh token untuk membaca/menulis.

## Pengembangan

Semua file statis:

```
index.html
favicon.svg
assets/styles.css
assets/app.js
```

Buka dengan server lokal:

```bash
python3 -m http.server 8080
```

Lalu buka `http://localhost:8080`.

## Backup

Tab **Pengaturan** → **Unduh JSON**. Simpan file tersebut secara berkala.
Untuk memulihkan, gunakan **Impor JSON**.

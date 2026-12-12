# Rekap HMCRG

Web rekap **penjualan bulanan SP & VCR** untuk HM Caringin. Penjualan diisi
sebagai **entri qty berulang** — satu produk boleh punya banyak entri dalam
sebulan, lalu otomatis dijumlah. Minimalis, tanpa framework, tanpa CDN. Data
disimpan otomatis di **localStorage browser**; cadangan manual lewat ekspor
JSON.

- **Aplikasi:** https://dailicius.github.io/rekap-hmcrg/
- **Penyimpanan:** localStorage browser (per perangkat, tanpa server data)

## Halaman

1. **Laporan** — beranda. Ringkasan SP/VCR/total bulan dan teks laporan siap
   salin.
2. **Penjualan** — pilih bulan, lalu tambahkan qty tiap produk. Entri bisa
   ditambah berkali-kali; total bulan dijumlah otomatis. Tombol
   **Scan MegaSoft** menarik qty SP/VCR sebulan langsung dari database COJ.
3. **Pengaturan** — nama cabang, URL API MegaSoft, penyimpanan lokal, dan
   cadangan data.

Tidak ada lagi halaman stok ACC/HP atau dashboard terpisah.

## Cara pakai

1. Buka aplikasi.
2. Pilih **periode bulan** di bar atas.
3. Tab **Penjualan**.
4. Tambah produk di dalam grup, lalu ketik qty dan tekan **Enter** atau
   tombol **+**. Entri bisa ditambah berkali-kali untuk produk yang sama,
   termasuk beberapa transaksi di hari yang sama.
5. Setiap entri muncul sebagai chip di bawah produk dan bisa dihapus satu
   per satu. Semua entri dijumlah menjadi total bulan.
6. Tab **Laporan** → salin teks laporan.

Setiap perubahan langsung tersimpan otomatis di browser ini. Tidak perlu
token atau koneksi database.

## Atur posisi & kategori

- **Urutan grup** — tombol `↑` / `↓` di kepala grup memindahkan grup di dalam
  SP atau VCR. Urutan ini ikut menentukan urutan heading di laporan.
- **Pindah produk** — tombol `⇄` di tiap produk membuka pilihan grup. Produk
  bisa dipindah ke grup lain, termasuk dari **SP ke VCR** atau sebaliknya.
  Qty yang sudah diisi tetap ikut karena tersimpan per ID produk.
- **Pindah grup** — grup tambahan punya tombol `⇄` di kepalanya untuk pindah
  seluruh grup (beserta produk dan qty-nya) ke SP/VCR. Grup bawaan tidak bisa
  dipindah kategori, tetapi produk di dalamnya bisa dipindah satu per satu.
- Pilihan posisi/kategori disimpan bersama data di browser ini. Produk hasil
  scan yang sudah dipindah tetap di posisi pilihan saat scan diulang (tidak
  dibuat duplikat).

## Scan otomatis dari MegaSoft

Tombol **Scan MegaSoft** di tab Penjualan memanggil endpoint rekap milik
dashboard COJ:

```
GET https://coj-beige.vercel.app/api/rekap?bulan=YYYY-MM
```

Endpoint itu membaca detail penjualan gudang HMCRG langsung dari MegaSoft
(satu request per hari, hanya baca), lalu mengembalikan qty per produk untuk
kategori **SP** dan **VCR**.

Saat scan:

- Produk SP/VCR yang terjual otomatis ditambahkan ke grup yang cocok
  (`XL`, `TSEL`, `SMART`, `AIGO`, `ISAT`, `BYU`, `TRI`, `IM3`, `AXIS`).
  Varian Tri seperti `V AON`, `V HAPPY`, dan `V MINI` masuk grup **V TRI**.
  Produk yang tidak dikenali masuk grup **LAINNYA**.
- Tiap baris penjualan menjadi satu entri qty, jadi riwayat chip tetap
  terlihat seperti input manual.
- Entri hasil scan bulan itu **disinkronkan ulang** (tidak menumpuk) saat
  tombol ditekan lagi. Entri manual yang bukan hasil scan tidak disentuh.
- ID produk hasil scan memakai SKU MegaSoft, mis.
  `ms-vcr-00001429`, supaya stabil antar bulan. Produk hasil scan disimpan
  terpisah dari produk manual, walaupun namanya sama; ini menjaga entri
  manual tidak tertimpa saat scan diulang.
- Produk hasil scan yang tidak terjual di bulan terpilih otomatis tidak
  muncul di laporan; produk manual tetap muncul seperti biasa.
- Bulan berjalan ditarik sampai hari ini; bulan lampau ditarik penuh.

URL API bisa diganti di **Pengaturan → Database MegaSoft**.

Kalau server MegaSoft tidak bisa dihubungi dari cloud, aplikasi otomatis
mencoba `rekap_bulanan.json` di URL yang sama. Berkas itu dibuat oleh refresh
harian di server cadangan dan berisi rekap bulan berjalan + bulan sebelumnya.
Toast akan menyebut waktu snapshot, mis. `cadangan 2026-12-11 06:00 WIB`.
Kalau snapshot juga tidak ada, scan menampilkan pesan gagal dan data yang
sudah ada **tidak diubah** (tidak pernah memakai rekap sebagian).

## Grup awal

Katalog awal hanya berisi grup; produk ditambahkan sendiri lewat tombol
**+ Tambah produk** di tiap grup.

**SP** — ditulis dengan awalan `SP` di aplikasi dan laporan:

`SP IM3`, `SP TRI`, `SP XL`, `SP AXIS`, `SP TSEL`, `SP BYU`, `SP SMART`

**VCR** — ditulis dengan awalan `V`:

`V SMART`, `V TSEL`, `V BYU`, `V XL`, `V AIGO`, `V ISAT`, `V TRI`

Grup bawaan **terkunci**: namanya tidak bisa diubah, grupnya tidak bisa
dihapus, dan kategorinya tidak bisa dipindah. Urutannya tetap bisa digeser
dengan `↑` / `↓`, dan produk di dalamnya bisa ditambah, diubah, dipindah, atau
dihapus. Grup tambahan di luar daftar itu tetap bisa dibuat lewat
**+ Tambah grup** dan bisa dipindah ke SP/VCR.

## Model data

```json
{
  "version": 5,
  "updatedAt": "2026-12-04T08:00:00.000Z",
  "catalog": {
    "SP": [
      {
        "id": "sp-xl",
        "name": "XL",
        "flat": false,
        "locked": true,
        "items": [{ "id": "it-...", "name": "3" }]
      }
    ],
    "VCR": [
      {
        "id": "vcr-aigo",
        "name": "AIGO",
        "flat": false,
        "locked": true,
        "items": []
      }
    ]
  },
  "sales": {
    "2026-12": {
      "it-...": [10, 2, 5]
    }
  },
  "branch": "HMCRG"
}
```

- `catalog.SP` / `catalog.VCR` berisi grup. Tiap grup punya produk di `items`.
- `locked: true` membuat grup tidak bisa diganti nama, dihapus, atau dipindah
  kategori. Urutan grup tetap bisa diubah.
- `flat: true` membuat judul grup tidak dicetak di laporan (khusus grup
  tambahan).
- `sales[bulan][idProduk]` menyimpan daftar entri qty. Setiap angka adalah
  satu entri; urutan tidak penting.
- Total bulan = jumlah seluruh entri produk itu.
- Data lama yang masih memakai tanggal otomatis digabung menjadi entri.

## Format laporan

```
Laporan perhitungan penjualan produk bulan Desember 2026
Cabang: HMCRG

SP XL:
3: 10
5: 50

V AIGO:
3: 5
```

- Judul grup memakai awalan `SP ` atau `V `.
- Tidak ada baris kosong setelah judul grup; produk langsung di bawahnya.
- Default **tanpa total** agar sama seperti contoh. Ada opsi
  **Sertakan total**.
- Opsi **Hanya yang terjual** menyembunyikan produk dengan qty 0.
- Laporan bisa disalin atau diunduh sebagai `.txt`.

## Penyimpanan & cadangan

- Semua data disimpan di `localStorage` dengan kunci
  `rekap_hmcrg_data_v5`, hanya di browser dan perangkat yang dipakai.
- Aplikasi meminta penyimpanan permanen ke browser bila didukung, supaya data
  tidak mudah dibersihkan otomatis. Tetap unduh cadangan berkala.
- Data **tidak** dikirim ke GitHub, server data, atau layanan lain. Hanya scan
  MegaSoft yang memanggil API rekap (read-only).
- Menghapus data situs, memakai mode privat, atau berganti perangkat/browser
  akan menghilangkan rekap lokal.
- Pindah perangkat: **Unduh cadangan** di perangkat lama, lalu **Impor
  cadangan** di perangkat baru.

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

Tab **Pengaturan** → **Unduh cadangan**. Simpan file JSON tersebut secara
berkala di penyimpanan lain (Google Drive, WhatsApp sendiri, atau komputer).
Untuk memulihkan, gunakan **Impor cadangan**.

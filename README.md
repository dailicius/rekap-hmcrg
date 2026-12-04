# Rekap HMCRG

Web rekap **bulanan** penjualan **SP & VCR** dan stok **ACC, VCR, HP** untuk
HM Caringin. Minimalis, tanpa framework, tanpa CDN. Data disimpan di repo
GitHub private sebagai satu file JSON.

- **Aplikasi:** https://dailicius.github.io/rekap-hmcrg/
- **Database:** repo private `dailicius/rekap-hmcrg-data` → `data.json`

## Cara pakai

1. Buka aplikasi.
2. Pilih **periode bulan** di bar atas.
3. Tab **Penjualan** → isi qty tiap produk. Tekan **Enter** untuk pindah ke
   kolom qty berikutnya.
4. Tab **Laporan** → salin teks laporan (formatnya sama seperti laporan
   bulanan manual).
5. Tab **Stok** → isi stok ACC / VCR / HP per item.
6. Tab **Pengaturan** → tempel token GitHub supaya data tersimpan ke repo
   data dan bisa dipakai dari perangkat lain.

Tanpa token, aplikasi tetap berjalan dan menyimpan data di browser
(`localStorage`). Data baru dikirim ke GitHub setelah terhubung.

## Model data

```json
{
  "version": 2,
  "updatedAt": "2026-12-04T07:00:00.000Z",
  "catalog": {
    "SP": [
      {
        "id": "sp-im3-3",
        "name": "IM3 3",
        "flat": false,
        "items": [{ "id": "sp-im3-3-01", "name": "VOC IM3 2.5/5" }]
      }
    ],
    "VCR": [
      {
        "id": "vcr-vcr",
        "name": "VCR",
        "flat": true,
        "items": [{ "id": "vcr-vcr-01", "name": "V KOSONG TRI" }]
      }
    ]
  },
  "sales": {
    "2026-12": { "sp-im3-3-01": 5, "vcr-vcr-01": 2 }
  },
  "stock": {
    "ACC": [{ "id": "stk-...", "name": "Contoh item", "qty": 10 }],
    "VCR": [],
    "HP": []
  },
  "branch": "HMCRG"
}
```

- `catalog.SP` / `catalog.VCR` berisi grup. Tiap grup punya produk.
- `flat: true` membuat **judul grup tidak dicetak** di laporan; produknya
  langsung tampil seperti contoh laporan (mis. AXIS, AIGO, TSEL, SMART).
- `sales` menyimpan qty per **bulan** per id produk.
- Menghapus produk/grup juga menghapus qty-nya di semua bulan.
- `branch` dipakai pada baris `Cabang: …` di laporan.

## Format laporan

```
Laporan perhitungan penjualan produk bulan Desember 2026
Cabang: HMCRG

IM3 3:

VOC IM3 2.5/5: 5
VOC FU 5.5:

AXIS 3GB: 2
AXIS 4,5:
```

- Default **tanpa total** agar sama seperti contoh. Ada opsi
  **Sertakan total**.
- Opsi **Hanya yang terjual** menyembunyikan produk dengan qty 0.
- Laporan bisa disalin atau diunduh sebagai `.txt`.

## Katalog awal

Grup SP: `IM3 3`, `XL 3/30`, `AXIS`, `AIGO`, `TSEL`, `SP BYU 3`,
`SP HAPPY 3`, `SMART`, `Lain-lain`. Grup VCR: `VCR`.

Semua grup dan produk bisa ditambah, diubah namanya, atau dihapus. Pada form
tambah grup ada opsi **Tanpa judul di laporan**; opsi ini juga bisa diubah
kapan saja lewat checkbox `flat` di kartu grup.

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

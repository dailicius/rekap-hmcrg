# Rekap HMCRG

Web rekap penjualan **VCR & SP** dan stok **ACC, VCR, HP** untuk HM Caringin.
Minimalis, tanpa framework, tanpa CDN. Data disimpan di repo GitHub private
sebagai satu file JSON.

- **Aplikasi:** https://dailicius.github.io/rekap-hmcrg/
- **Database:** repo private `dailicius/rekap-hmcrg-data` → `data.json`

## Cara pakai

1. Buka aplikasi.
2. Tab **Pengaturan** → isi token GitHub (fine-grained, hanya repo data,
   permission **Contents: Read and write**).
3. Klik **Simpan & hubungkan**.
4. Mulai isi di tab **Penjualan** dan **Stok**.

Tanpa token, aplikasi tetap berjalan dan menyimpan data di browser
(`localStorage`). Data baru dikirim ke GitHub setelah terhubung.

## Struktur data

```json
{
  "version": 1,
  "updatedAt": "2026-12-03T02:00:00.000Z",
  "types": {
    "VCR": [{ "id": "vcr-reg", "name": "Reguler" }],
    "SP": {
      "IM3": [{ "id": "sp-im3-reg", "name": "Reguler" }],
      "TRI": [], "XL": [], "AXIS": [], "BYU": [], "SMART": []
    }
  },
  "sales": {
    "2026-12-03": {
      "VCR": { "vcr-reg": 12 },
      "SP": { "sp-im3-reg": 5 }
    }
  },
  "stock": {
    "ACC": [{ "id": "it-...", "name": "Contoh item", "qty": 10 }],
    "VCR": [],
    "HP": []
  }
}
```

- `types.SP` selalu berisi enam operator: IM3, TRI, XL, AXIS, BYU, SMART.
- Setiap operator bisa punya banyak jenis (mis. BYU UNLI, BYU 3).
- `sales` menyimpan qty per tanggal per id jenis.
- `stock` menyimpan item per kategori.

## Keamanan

- Token **hanya** disimpan di `localStorage` browser, tidak pernah ditulis ke
  repo atau dikirim ke server lain selain `api.github.com`.
- Gunakan fine-grained token yang dibatasi ke repo data saja.
- Jika token bocor, revoke di GitHub → token baru → tempel ulang di Pengaturan.
- Aplikasi ini publik, tetapi data tetap private karena repo data private dan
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

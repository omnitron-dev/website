---
id: "id/titan/modules/storage"
slug: "/id/docs/titan/modules/storage"
title: "Modul titan-storage"
description: "Penyimpanan objek lokal dan S3 di balik satu kontrak adaptor streaming."
locale: "id"
canonicalId: "titan/modules/storage"
canonicalSha256: "3106ef0e10469399"
---

# Modul titan-storage {#titan-storage}

`@omnitron-dev/titan-storage` menyediakan `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `StorageModule`, serta token injeksi `STORAGE_ADAPTER`.
Paket ini mengelola byte objek dan siklus hidup adaptor. Catatan akun, otorisasi,
tenant, kuota, tautan berbagi, dan metadata aplikasi tetap menjadi tanggung jawab kode aplikasi.

```ts
import { StorageModule } from '@omnitron-dev/titan-storage';

const storage = StorageModule.forRoot({ backend: 'local' });
// Include `storage` in the application's module imports.
```

Modul ini mendaftarkan satu adaptor yang dipilih menggunakan dependensi konfigurasi
dan logger Titan. Paket ini saat ini menyertakan dependensi S3 SDK; memilih
backend lokal akan menghindari inisialisasi klien S3, tetapi tidak menghapus
paket-paket tersebut dari instalasi. Kedua adaptor mengimplementasikan antarmuka
streaming sisi server yang sama; modul ini bukan klien unggah browser.

## Konfigurasi dan siklus hidup {#configuration-and-lifecycle}

| Backend | Konfigurasi |
| --- | --- |
| Lokal | `storage.local.basePath`; default ke `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; opsional `endpoint`, `region`, `forcePathStyle`, `maxSockets`, `connectionTimeout`, `socketTimeout` |

Jika `storage.s3` tidak ada, S3 membaca `S3_ENDPOINT`, `S3_ACCESS_KEY`,
`S3_SECRET_KEY`, dan `S3_BUCKET` dari environment. Sediakan kredensial melalui
konfigurasi runtime. Inisialisasi lokal me-resolve jalur yang dikonfigurasi terhadap
direktori kerja aplikasi tanpa membuat file. Operasi penyimpanan pertama
akan membuat dan memvalidasi root; operasi yang berjalan bersamaan berbagi pekerjaan ini.
Dengan demikian, adaptor lokal yang tidak digunakan tidak menyentuh sistem file saat
penyedia lain melayani aplikasi. Inisialisasi yang gagal akan diteruskan ke setiap pemanggil
yang menunggu dan dapat dicoba ulang setelah masalah penyimpanan diperbaiki.

Inisialisasi S3 membuat kliennya; teardown menghancurkannya. Kepemilikan siklus hidup
berada pada Titan saat adaptor didaftarkan sebagai provider modul. Pemanggil
yang mengonstruksi adaptor secara langsung harus memanggil siklus hidupnya sendiri.

`exists()` mengembalikan `false` untuk objek yang tidak ditemukan. Kesalahan izin, jalur
yang tidak aman, dan metadata yang rusak tetap dianggap sebagai error. Penghitungan penggunaan
akan gagal pada direktori yang tidak dapat dibaca alih-alih mengembalikan total parsial yang
tampak lengkap. Simpan data persisten di luar runtime aplikasi dan execution-owner yang tersegel.

## Operasi {#operations}

Teruskan kunci objek asli ke adaptor S3 saat menyalin. Kunci seperti `каталог/a b%20.png` tetap mempertahankan spasi maupun karakter literal `%20`-nya. Adaptor akan melakukan encoding pada header salinan.

| Cakupan | Metode |
| --- | --- |
| Byte dan metadata objek | `put`, `get`, `head`, `exists` |
| Daftar dan penyalinan | `list`, `copy` |
| Penghapusan | `delete`, `deleteMany` dengan kegagalan per kunci |
| Pengiriman sementara | `getSignedUrl` |
| Unggahan multipart | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Penggunaan | `getStorageInfo` |

`put` menerima `Readable` atau `Buffer` Node dan `PutOptions`; `get` mengembalikan
stream beserta metadata konten serta mendukung rentang byte dan pembacaan bersyarat.
`list` menggunakan token kelanjutan dan dapat mengelompokkan prefiks. Hasil salinan dan unggahan
membawa ETag dan dapat membawa ID versi backend. Jangan menyimpulkan adanya versioning hanya dari
field hasil yang bersifat opsional.

Untuk penyimpanan lokal, berikan layanan akses tulis eksklusif ke direktori root-nya.
Operasi objek menolak jalur yang keluar dari root dan symbolic link di bawahnya.
Direktori `.uploads` dan file sidecar `.meta.json` merupakan milik adaptor.
Kursor daftar terikat pada prefiks dan pembatas yang menerbitkannya.
Satu halaman menghitung baik objek maupun prefiks yang dikelompokkan ke dalam batas `maxKeys`.

ID unggahan multipart terikat pada kunci objek aslinya. Finalisasi
memvalidasi nomor bagian dan ETag yang diberikan serta merakit objek pada
sistem file yang sama sebelum mengganti isinya. Tanda terima bagian yang bermasalah membiarkan
isi sebelumnya tetap tersedia dan bagian yang telah diunggah siap untuk dicoba ulang.

Gunakan `listParts` untuk mendapatkan nomor bagian dan ETag yang otoritatif dari backend
sebelum menyelesaikan unggahan multipart. Pencatatan multipart lokal berada di memori
dan akan hilang saat proses dimulai ulang; gunakan backend yang persisten jika batasan tersebut
tidak dapat diterima. Perilaku URL bertanda tangan pada adaptor lokal juga memerlukan rute
pengiriman HTTP di aplikasi. Pelaporan penggunaan S3 bersifat cache; pelaporan tersebut bukan gerbang kuota atomik.

## Batasan aplikasi {#application-boundary}

Tentukan kunci objek yang diizinkan sebelum memanggil adaptor. Terapkan kepemilikan
sumber daya, kebijakan akses, batas unggahan, dan perubahan metadata transaksional di
layanan aplikasi. Jangan pernah menyimpulkan otorisasi semata-mata dari operasi penyimpanan
yang berhasil. Kesalahan penghapusan parsial harus tetap terlihat oleh tugas pembersihan.

Lihat [batasan komposisi](../../foundations/composition.md),
[kebijakan akses bersama](../../auth/access-policy.md), dan
[indeks API](../../reference/api-index.mdx) untuk daftar lengkap tipe yang diekspor.

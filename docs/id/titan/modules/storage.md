---
id: "id/titan/modules/storage"
slug: "/id/docs/titan/modules/storage"
title: "Modul titan-storage"
description: "Penyimpanan objek lokal dan S3 di balik satu kontrak adaptor streaming."
locale: "id"
canonicalId: "titan/modules/storage"
canonicalSha256: "ef5a8cc8e212e2c4"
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

Modul ini mendaftarkan satu adaptor yang dipilih menggunakan dependensi konfigurasi dan logger
Titan. Paket ini saat ini menyertakan dependensi S3 SDK; memilih
backend lokal akan menghindari inisialisasi klien S3, tetapi tidak menghapus
paket-paket tersebut dari instalasi. Kedua adaptor mengimplementasikan antarmuka streaming sisi server
yang sama; paket ini bukan klien unggah browser.

## Konfigurasi dan siklus hidup {#configuration-and-lifecycle}

| Backend | Konfigurasi |
| --- | --- |
| Lokal | `storage.local.basePath`; bawaannya `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; opsional `endpoint`, `region`, `forcePathStyle`, `maxSockets`, `connectionTimeout`, `socketTimeout` |

Jika `storage.s3` tidak ada, S3 membaca `S3_ENDPOINT`, `S3_ACCESS_KEY`,
`S3_SECRET_KEY`, dan `S3_BUCKET` dari environment. Berikan kredensial melalui
konfigurasi runtime. Inisialisasi lokal me-resolve jalur yang dikonfigurasi terhadap
direktori kerja aplikasi tanpa membuat berkas. Operasi penyimpanan pertama
membuat dan memvalidasi root; operasi yang berjalan bersamaan berbagi pekerjaan ini.
Oleh karena itu, adaptor lokal yang tidak digunakan membiarkan sistem berkas tidak tersentuh ketika
penyedia lain melayani aplikasi. Inisialisasi yang gagal akan diteruskan ke setiap pemanggil yang menunggu dan dapat dicoba ulang setelah masalah penyimpanan diperbaiki.

Inisialisasi S3 membuat kliennya; teardown menghancurkannya. Kepemilikan siklus hidup
berada di tangan Titan ketika adaptor didaftarkan sebagai provider modul. Pemanggil
yang mengonstruksi adaptor secara langsung harus memanggil siklus hidupnya sendiri.

`exists()` mengembalikan `false` untuk objek yang tidak ditemukan. Kesalahan izin, jalur yang tidak aman,
dan metadata yang rusak tetap dianggap sebagai error. Perhitungan penggunaan akan gagal pada direktori yang tidak dapat dibaca alih-alih mengembalikan total parsial yang tampak lengkap.
Simpan data persisten di luar runtime aplikasi yang tersegel dan runtime execution-owner.

## Operasi {#operations}

Teruskan kunci objek asli ke adaptor S3 saat menyalin. Kunci seperti `каталог/a b%20.png` mempertahankan baik spasinya maupun literal `%20`. Adaptor akan melakukan encoding pada header salinan.

| Cakupan | Metode |
| --- | --- |
| Byte dan metadata objek | `put`, `get`, `head`, `exists` |
| Pendaftaran dan penyalinan | `list`, `copy` |
| Penghapusan | `delete`, `deleteMany` dengan kegagalan per kunci |
| Pengiriman sementara | `getSignedUrl` |
| Unggahan multipart | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Penggunaan | `getStorageInfo` |

`put` menerima `Readable` Node atau `Buffer` serta `PutOptions`; `get` mengembalikan
stream beserta metadata konten dan mendukung rentang byte serta pembacaan bersyarat.
`list` menggunakan token kelanjutan (continuation token) dan dapat mengelompokkan prefiks. Hasil penyalinan dan unggahan
membawa ETag dan dapat membawa ID versi backend. Jangan menyimpulkan pembuatan versi dari
kolom hasil yang bersifat opsional.

### Baca/tulis streaming dan signed URL {#streaming-and-signed-urls}

```typescript
import { Readable } from 'node:stream';
import type { StorageAdapter } from '@omnitron-dev/titan-storage';

export async function storeAndDownload(storage: StorageAdapter, key: string) {
  const { etag } = await storage.put(key, Readable.from([Buffer.from('report')]), {
    contentType: 'text/plain; charset=utf-8',
    cacheControl: 'private, max-age=60',
    metadata: { source: 'worker' },
  });

  const result = await storage.get(key, { range: { start: 0, end: 5 } });
  const downloadUrl = await storage.getSignedUrl(key, 300); // 5-minute TTL
  return { etag, contentLength: result.contentLength, downloadUrl, stream: result.body };
}
```

### Alur unggahan multipart {#multipart-upload-flow}

```typescript
import type { StorageAdapter } from '@omnitron-dev/titan-storage';

export async function uploadLargeObject(
  storage: StorageAdapter,
  key: string,
  chunks: Buffer[],
) {
  const { uploadId } = await storage.createMultipartUpload({
    key,
    contentType: 'application/octet-stream',
  });

  try {
    for (let i = 0; i < chunks.length; i++) {
      const body = chunks[i]!;
      await storage.uploadPart({
        uploadId,
        key,
        partNumber: i + 1,
        body,
        contentLength: body.length,
      });
    }

    // Read authoritative part numbers and ETags back from the backend before finalizing.
    const uploaded = await storage.listParts(uploadId, key);
    return await storage.completeMultipartUpload(
      uploadId,
      key,
      uploaded.map(({ partNumber, etag }) => ({ partNumber, etag })),
    );
  } catch (error) {
    await storage.abortMultipartUpload(uploadId, key);
    throw error;
  }
}
```

Untuk penyimpanan lokal, berikan layanan akses tulis eksklusif ke root-nya.
Operasi objek menolak jalur yang keluar dari root serta tautan simbolik (symbolic link) di bawahnya.
Direktori `.uploads` dan berkas sidecar `.meta.json` adalah milik adaptor.
Kursor daftar terikat pada prefiks dan pembatas (delimiter) yang mengeluarkannya.
Satu halaman menghitung baik objek maupun prefiks yang dikelompokkan terhadap `maxKeys`.

ID unggahan multipart terikat pada kunci objek aslinya. Finalisasi
memvalidasi nomor bagian dan ETag yang diberikan serta merakit objek pada
sistem berkas yang sama sebelum mengganti isinya. Tanda terima bagian yang tidak valid membiarkan
isi sebelumnya tetap tersedia dan bagian-bagian yang telah diunggah siap untuk dicoba ulang.

Gunakan `listParts` untuk mendapatkan nomor bagian dan ETag otoritatif dari backend
sebelum menyelesaikan unggahan multipart. Pencatatan multipart lokal berada di memori
dan akan hilang saat proses dimulai ulang; gunakan backend yang persisten jika batasan tersebut tidak dapat diterima. Perilaku signed URL pada adaptor lokal juga memerlukan rute pengiriman HTTP aplikasi. Pelaporan penggunaan S3 bersifat cache; pelaporan ini bukan gerbang kuota atomik.

## Batasan aplikasi {#application-boundary}

Tentukan kunci objek yang diizinkan sebelum memanggil adaptor. Terapkan kepemilikan sumber daya,
kebijakan akses, batas unggahan, dan perubahan metadata transaksional di dalam
layanan aplikasi. Jangan pernah menyimpulkan otorisasi hanya dari operasi penyimpanan
yang berhasil. Error penghapusan parsial harus tetap terlihat oleh tugas pembersihan.

Lihat [batasan komposisi](../../foundations/composition.md),
[kebijakan akses bersama](../../auth/access-policy.md), dan
[indeks API](../../reference/api-index.mdx) untuk daftar lengkap tipe yang diekspor.

---
id: "id/titan/modules/storage"
slug: "/id/docs/titan/modules/storage"
title: "Penyimpanan titan-storage"
description: "Penyimpanan objek lokal dan S3 di balik satu kontrak adaptor streaming."
locale: "id"
canonicalId: "titan/modules/storage"
canonicalSha256: "dbeb31d880c0a5bc"
---

# Penyimpanan titan-storage {#titan-storage}

`@omnitron-dev/titan-storage` menyediakan `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `StorageModule`, dan token injeksi `STORAGE_ADAPTER`.
Paket ini mengelola byte objek dan siklus hidup adaptor. Catatan akun, otorisasi,
tenant, kuota, tautan berbagi, dan metadata aplikasi tetap berada di kode aplikasi.

```ts
import { Module, Inject, Injectable } from '@omnitron-dev/titan';
import {
  StorageModule,
  STORAGE_ADAPTER,
  type StorageAdapter,
} from '@omnitron-dev/titan-storage';

@Injectable()
class ReportsStore {
  constructor(@Inject(STORAGE_ADAPTER) private readonly storage: StorageAdapter) {}

  async save(key: string, body: Buffer) {
    return this.storage.put(key, body, { contentType: 'application/pdf' });
  }
}

@Module({
  imports: [StorageModule.forRoot({ backend: 'local' })],
  providers: [ReportsStore],
  exports: [ReportsStore],
})
export class ReportsModule {}
```

Modul ini mendaftarkan satu adaptor yang dipilih menggunakan dependensi konfigurasi dan logger
Titan. Paket ini saat ini menyertakan dependensi S3 SDK; memilih
backend lokal menghindari inisialisasi klien S3, tetapi tidak menghapus paket-paket tersebut
dari instalasi. Kedua adaptor mengimplementasikan antarmuka streaming sisi server
yang sama; ini bukan klien unggah browser.

## Konfigurasi dan siklus hidup {#configuration-and-lifecycle}

| Backend | Konfigurasi |
| --- | --- |
| Lokal | `storage.local.basePath`; default ke `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; opsional `endpoint`, `region`, `forcePathStyle`, `maxSockets`, `connectionTimeout`, `socketTimeout` |

Jika `storage.s3` tidak ada, S3 membaca `S3_ENDPOINT`, `S3_ACCESS_KEY`,
`S3_SECRET_KEY`, dan `S3_BUCKET` dari environment. Berikan kredensial melalui
konfigurasi runtime. Inisialisasi lokal me-resolve path yang dikonfigurasi terhadap
direktori kerja aplikasi tanpa membuat file. Operasi penyimpanan pertama
membuat dan memvalidasi root; operasi yang berjalan bersamaan berbagi pekerjaan ini.
Oleh karena itu, adaptor lokal yang tidak digunakan membiarkan sistem file tetap utuh ketika provider lain
melayani aplikasi. Inisialisasi yang gagal akan diterima oleh setiap pemanggil yang menunggu
dan dapat dicoba ulang setelah masalah penyimpanan diperbaiki.

Inisialisasi S3 membuat kliennya; teardown menghancurkannya. Kepemilikan siklus hidup
berada di Titan saat adaptor didaftarkan sebagai provider modul. Pemanggil
yang mengonstruksi adaptor secara langsung harus memanggil siklus hidupnya sendiri.

`exists()` mengembalikan `false` untuk objek yang tidak ada. Kesalahan izin, path yang tidak aman,
dan metadata yang rusak tetap menjadi error. Penghitungan penggunaan gagal pada direktori yang tidak dapat dibaca
alih-alih mengembalikan total parsial yang tampak lengkap.
Simpan data persisten di luar runtime aplikasi dan execution-owner yang tersegel.

## Operasi {#operations}

Berikan key objek asli ke adaptor S3 saat menyalin. Key seperti `каталог/a b%20.png` mempertahankan spasi maupun literal `%20`-nya. Adaptor melakukan encoding pada header salinan.

| Area | Metode |
| --- | --- |
| Byte objek dan metadata | `put`, `get`, `head`, `exists` |
| Daftar dan penyalinan | `list`, `copy` |
| Penghapusan | `delete`, `deleteMany` dengan kegagalan per key |
| Pengiriman sementara | `getSignedUrl` |
| Unggahan multipart | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Penggunaan | `getStorageInfo` |

`put` menerima `Readable` Node atau `Buffer` dan `PutOptions`; `get` mengembalikan
stream dengan metadata konten serta mendukung rentang byte dan pembacaan kondisional.
`list` menggunakan token kelanjutan dan dapat mengelompokkan prefiks. Hasil salinan dan unggahan
membawa ETag dan dapat membawa ID versi backend. Jangan menyimpulkan pembuatan versi dari
field hasil yang bersifat opsional.

| Kontrak opsi | Field |
| --- | --- |
| `PutOptions` | `contentType`, `cacheControl`, `contentDisposition`, `contentEncoding`, `contentLength`, `checksumSHA256`, `metadata` |
| `GetOptions` | `range` (`{ start, end? }`), `ifNoneMatch`, `ifModifiedSince` |
| `CopyOptions` | `metadataDirective` (`'COPY' \| 'REPLACE'`), `contentType`, `metadata` |
| `ListOptions` | `prefix`, `delimiter`, `maxKeys`, `continuationToken` |

`S3Adapter` meng-cache hasil `getStorageInfo()` selama `60_000` ms (`STORAGE_INFO_CACHE_TTL`)
dan mengelompokkan pemanggilan `deleteMany` dalam batch berisi `1_000` key (`S3_DELETE_BATCH`).

### Baca/tulis streaming dan URL bertanda tangan {#streaming-and-signed-urls}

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
Operasi objek menolak path yang keluar dari root dan symbolic link di bawahnya.
Direktori `.uploads` dan file pendamping `.meta.json` adalah milik adaptor.
Kursor daftar terikat pada prefiks dan pembatas yang menerbitkannya.
Satu halaman menghitung baik objek maupun prefiks yang dikelompokkan terhadap `maxKeys`.

ID unggahan multipart terikat pada key objek aslinya. Finalisasi
memvalidasi nomor bagian dan ETag yang diberikan serta merakit objek pada
sistem file yang sama sebelum mengganti isinya. Bukti terima bagian yang buruk membiarkan
isi sebelumnya tetap tersedia dan bagian-bagian yang telah diunggah siap untuk dicoba ulang.

Gunakan `listParts` untuk mendapatkan nomor bagian dan ETag otoritatif dari backend
sebelum menyelesaikan unggahan multipart. Pencatatan multipart lokal berada di memori
dan hilang saat proses dimulai ulang; gunakan backend yang persisten jika batasan tersebut tidak dapat
diterima. Perilaku URL bertanda tangan adaptor lokal juga memerlukan rute pengiriman HTTP
aplikasi. Pelaporan penggunaan S3 di-cache; ini bukan gerbang kuota atomik.

## Batasan aplikasi {#application-boundary}

Tentukan key objek yang diizinkan sebelum memanggil adaptor. Terapkan kepemilikan
sumber daya, kebijakan akses, batas unggahan, dan perubahan metadata transaksional di
layanan aplikasi. Jangan pernah menyimpulkan otorisasi hanya dari operasi penyimpanan yang
berhasil. Error penghapusan sebagian harus tetap terlihat oleh job pembersihan.

Lihat [batasan komposisi](../../foundations/composition.md),
[kebijakan akses bersama](../../auth/access-policy.md), dan
[indeks API](../../reference/api-index.mdx) untuk daftar lengkap tipe yang diekspor.

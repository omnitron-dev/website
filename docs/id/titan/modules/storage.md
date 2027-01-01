---
id: "id/titan/modules/storage"
slug: "/id/docs/titan/modules/storage"
title: "Penyimpanan titan-storage"
description: "Penyimpanan objek lokal dan S3 di balik satu kontrak adaptor streaming."
locale: "id"
canonicalId: "titan/modules/storage"
canonicalSha256: "882ffdfa6da728d1"
---

# Penyimpanan titan-storage {#titan-storage}

`@omnitron-dev/titan-storage` menyediakan `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `StorageModule`, dan token injeksi `STORAGE_ADAPTER`.
Paket ini mengelola byte objek serta siklus hidup adaptor. Data akun, otorisasi,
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

Modul ini menyediakan `StorageModule.forRoot({ backend: 's3' | 'local' })` (tanpa
opsi `forRootAsync` atau `isGlobal`) dan mendaftarkan satu adaptor terpilih menggunakan
dependensi konfigurasi dan logger milik Titan. Paket ini saat ini menyertakan dependensi
SDK S3; memilih backend lokal akan menghindari inisialisasi klien S3,
tetapi tidak menghapus paket-paket tersebut dari instalasi. Kedua adaptor mengimplementasikan
antarmuka streaming sisi server yang sama; paket ini bukan klien unggah browser.

## Konfigurasi dan siklus hidup {#configuration-and-lifecycle}

| Backend | Konfigurasi |
| --- | --- |
| Lokal | `storage.local.basePath`; default ke `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; opsional `endpoint`, `region` (`'us-east-1'`), `forcePathStyle` (`true`), `maxSockets` (`200`), `connectionTimeout` (`5000`), `socketTimeout` (`30000`) |

Jika `storage.s3` tidak ada, S3 membaca `S3_ENDPOINT`, `S3_ACCESS_KEY`,
`S3_SECRET_KEY`, dan `S3_BUCKET` dari lingkungan — keempat variabel tersebut harus
diatur atau inisialisasi akan melempar galat. Berikan kredensial melalui
konfigurasi runtime. Inisialisasi lokal menentukan jalur yang dikonfigurasi relatif terhadap
direktori kerja aplikasi tanpa membuat berkas. Operasi penyimpanan pertama
akan membuat dan memvalidasi root; operasi konkuren berbagi pekerjaan ini.
Oleh karena itu, adaptor lokal yang tidak digunakan tidak akan menyentuh sistem berkas ketika penyedia
lain melayani aplikasi. Inisialisasi yang gagal akan menjangkau setiap pemanggil
yang menunggu dan dapat dicoba ulang setelah masalah penyimpanan diperbaiki.

Inisialisasi S3 membuat kliennya; proses teardown menghancurkannya. Kepemilikan siklus hidup
berada di tangan Titan ketika adaptor didaftarkan sebagai penyedia modul. Pemanggil
yang membangun adaptor secara langsung harus memanggil siklus hidupnya sendiri.

Baik `LocalAdapter.exists()` maupun `S3Adapter.exists()` mengembalikan `false` **hanya**
untuk objek yang tidak ada (`ENOENT` secara lokal; HTTP 404 `NotFound` atau `NoSuchKey` di
S3) sembari membiarkan galat izin (403), jalur tidak aman, kegagalan koneksi,
dan galat ambigu diteruskan. Penghitungan
penggunaan gagal pada direktori yang tidak dapat dibaca alih-alih mengembalikan total parsial
yang tampak lengkap. Simpan data persisten di luar runtime aplikasi dan
execution-owner yang tersegel.

## Operasi {#operations}

Teruskan kunci objek asli ke adaptor S3 saat menyalin. Kunci seperti `каталог/a b%20.png` mempertahankan spasi maupun literal `%20`-nya. Adaptor yang akan melakukan pengodean header salinan.

| Cakupan | Metode |
| --- | --- |
| Byte objek dan metadata | `put`, `get`, `head`, `exists` |
| Daftar dan penyalinan | `list`, `copy` |
| Penghapusan | `delete`, `deleteMany` dengan kegagalan per kunci |
| Pengiriman sementara | `getSignedUrl` |
| Unggahan multipart | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Penggunaan | `getStorageInfo` |

`put` menerima `Readable` atau `Buffer` Node serta `PutOptions`; `get` mengembalikan
stream dengan metadata konten dan mendukung rentang byte serta pembacaan kondisional.
`list` menggunakan token kelanjutan dan dapat mengelompokkan prefiks. Hasil penyalinan dan unggahan
membawa ETag dan dapat membawa ID versi backend. Jangan menyimpulkan adanya versioning dari
bidang hasil yang bersifat opsional.

| Kontrak opsi | Bidang |
| --- | --- |
| `PutOptions` | `contentType`, `cacheControl`, `contentDisposition`, `contentEncoding`, `contentLength`, `checksumSHA256`, `metadata` |
| `GetOptions` | `range` (`{ start: number; end: number }`), `ifNoneMatch`, `ifModifiedSince`, `signal?: AbortSignal` |
| `HeadOptions` | `signal?: AbortSignal` |
| `CopyOptions` | `sourceKey`, `destinationKey`, `metadata`, `metadataDirective` (`'COPY' \| 'REPLACE'`) |
| `ListOptions` | `prefix`, `delimiter`, `maxKeys`, `continuationToken` |

`get(key, { signal })` dan `head(key, { signal })` menerima `AbortSignal` pada
`S3Adapter` maupun `LocalAdapter`: pembatalan akan membatalkan permintaan SDK atau sistem berkas
yang tertunda, menghancurkan stream S3 yang belum diklaim di tengah header, dan menghentikan stream
yang dikembalikan (termasuk pembacaan rentang byte).

`S3Adapter` meng-cache hasil `getStorageInfo()` selama `60_000` ms (`STORAGE_INFO_CACHE_TTL`),
menggabungkan pemindaian bucket dingin yang konkuren di seluruh pemanggil (mengisi cache hanya
setelah penelusuran selesai, mengembalikan salinan dangkal, dan membatalkan pemindaian aktif saat
`onDestroy()` atau inisialisasi ulang), mengelompokkan panggilan `deleteMany` dalam potongan `1_000` kunci
(`S3_DELETE_BATCH`), menolak token paginasi S3 yang hilang, kosong, siklik, atau tidak maju
pada `list()`, `listParts()`, dan `getStorageInfo()`, serta
mengembalikan `contentType: ''` pada entri `list()` (gunakan `head()` untuk tipe konten
yang tersimpan). Periksa penghitung transport baca S3 dan antrean soket agen HTTP melalui
`S3Adapter.getReadMetrics(): S3ReadMetrics` (mengekspos `S3ReadCounters` numerik
untuk `GET`/`HEAD`/`LIST` ditambah `pool: { active, idle, queued }`, tidak termasuk
`ListParts` dan pemanggil tunggu yang dibatalkan, tanpa kunci, bucket, endpoint, atau header). Pada `LocalAdapter`, `put()` menghitung ETag MD5 dan mengabaikan
`checksumSHA256` / `contentLength`; `get()` melempar `new Error('Not Modified')`
pada ketidakcocokan kondisional; `list()` menetapkan nilai default `maxKeys` menjadi `1000` (melempar
`RangeError` pada nilai yang tidak valid); `uploadPart()` memvalidasi `partNumber` dalam rentang `1..10000`; dan `getSignedUrl()`
mengembalikan URI `file` lokal placeholder yang membawa `?expires=<ms>`.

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
Operasi objek menolak jalur yang keluar dari root dan tautan simbolis di bawahnya.
Direktori `.uploads` dan file pendamping `.meta.json` adalah milik adaptor.
Kursor daftar terikat pada prefiks dan pembatas yang menerbitkannya.
Satu halaman menghitung baik objek maupun prefiks yang dikelompokkan terhadap `maxKeys`.

ID unggahan multipart terikat pada kunci objek aslinya. Finalisasi
memvalidasi nomor bagian dan ETag yang diberikan serta merakit objek pada
sistem berkas yang sama sebelum mengganti isinya. Tanda terima bagian yang buruk akan membiarkan
isi sebelumnya tetap tersedia dan bagian yang telah diunggah siap untuk dicoba ulang.

Gunakan `listParts` untuk mendapatkan nomor bagian dan ETag yang otoritatif dari backend
sebelum menyelesaikan unggahan multipart. Pencatatan multipart lokal berada di memori
dan akan hilang saat proses dimulai ulang; gunakan backend yang tahan lama apabila batasan tersebut tidak dapat
diterima. Perilaku URL bertanda tangan pada adaptor lokal juga memerlukan rute
pengiriman HTTP aplikasi. Pelaporan penggunaan S3 di-cache; pelaporan ini bukanlah gerbang kuota atomik.

## Batas aplikasi {#application-boundary}

Tentukan kunci objek yang diizinkan sebelum memanggil adaptor. Terapkan kepemilikan
sumber daya, kebijakan akses, batas unggahan, dan perubahan metadata transaksional di
layanan aplikasi. Jangan pernah menyimpulkan otorisasi semata-mata dari operasi
penyimpanan yang berhasil. Galat penghapusan parsial harus tetap terlihat oleh pekerjaan pembersihan.

Lihat [batasan komposisi](../../foundations/composition.md),
[kebijakan akses bersama](../../auth/access-policy.md), dan
[indeks API](../../reference/api-index.mdx) untuk tipe lengkap yang diekspor.

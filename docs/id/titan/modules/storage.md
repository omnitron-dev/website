---
id: "id/titan/modules/storage"
slug: "/id/docs/titan/modules/storage"
title: "Penyimpanan titan-storage"
description: "Penyimpanan objek lokal dan S3 di balik satu kontrak adaptor streaming."
locale: "id"
canonicalId: "titan/modules/storage"
canonicalSha256: "e1a9899d2412659e"
---

# Penyimpanan titan-storage {#titan-storage}

`@omnitron-dev/titan-storage` menyediakan `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `S3Destination`, `S3PutOutcomeUnknownError`,
`S3PutAcknowledgementError`, `StorageModule`, serta token injeksi
`STORAGE_ADAPTER`. Paket ini mengelola byte objek dan siklus hidup adaptor.
Catatan akun, otorisasi, tenant, kuota, tautan berbagi, dan metadata aplikasi
tetap menjadi tanggung jawab kode aplikasi.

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
opsi `forRootAsync` atau `isGlobal`) dan mendaftarkan satu adaptor yang dipilih
menggunakan dependensi konfigurasi dan logger dari Titan. Paket ini saat ini
menyertakan dependensi S3 SDK; memilih backend lokal akan menghindari inisialisasi
klien S3, tetapi tidak menghapus paket-paket tersebut dari instalasi. Kedua
adaptor mengimplementasikan antarmuka streaming sisi server yang sama; ini bukan
klien unggahan browser.

## Konfigurasi dan siklus hidup {#configuration-and-lifecycle}

| Backend | Konfigurasi |
| --- | --- |
| Lokal | `storage.local.basePath`; default ke `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; opsional `endpoint`, `region` (`'us-east-1'`), `forcePathStyle` (`true`), `maxSockets` (`200`), `connectionTimeout` (`5000`), `socketTimeout` (`30000`) |

Jika `storage.s3` tidak ada, S3 membaca `S3_ENDPOINT`, `S3_ACCESS_KEY`,
`S3_SECRET_KEY`, dan `S3_BUCKET` dari environment — keempat variabel tersebut
harus diatur atau inisialisasi akan melempar error. Sediakan kredensial melalui
konfigurasi runtime. Inisialisasi lokal menyelesaikan path yang dikonfigurasi
terhadap direktori kerja aplikasi tanpa membuat file. Operasi penyimpanan
pertama membuat dan memvalidasi root; operasi yang berjalan bersamaan berbagi
pekerjaan ini. Oleh karena itu, adaptor lokal yang tidak digunakan tidak
menyentuh sistem file ketika provider lain melayani aplikasi. Inisialisasi yang
gagal akan diteruskan ke setiap pemanggil yang menunggu dan dapat dicoba ulang
setelah masalah penyimpanan diperbaiki.

Inisialisasi S3 membuat dua klien SDK yang berbagi satu kumpulan soket HTTP —
klien percobaan ulang standar dan klien percobaan tunggal khusus untuk penulisan
`singleAttempt: true` — dan tidak mencatat nilai bucket atau endpoint ke log.
`toJSON()` mengembalikan `{ backend: 's3' }` sehingga serialisasi adaptor tidak
dapat membocorkan konfigurasi, kredensial, atau klien. `onDestroy()` menghancurkan
kedua klien dan menghapus tujuan aktif. Kepemilikan siklus hidup berada pada
Titan ketika adaptor didaftarkan sebagai provider modul. Pemanggil yang
mengonstruksi adaptor secara langsung harus memanggil siklus hidupnya sendiri.

### Mengunci tujuan S3 {#pinning-an-s3-destination}

Ketika operasi penyimpanan harus menargetkan satu bucket dan endpoint yang telah
ditinjau — tidak pernah ke endpoint AWS sekitar atau konfigurasi runtime yang
dimodifikasi — kunci sebuah `S3Destination` (`endpoint`, `bucket`, `region`,
`forcePathStyle`) yang dimuat dari rencana tepercaya yang independen:

- `S3Adapter.createVerified(config, logger, expected)` menginisialisasi adaptor
  baru dan memverifikasi rute aktifnya tanpa melakukan panggilan jaringan, serta
  menghancurkan adaptor jika verifikasi gagal (pemanggil tetap memiliki
  tanggung jawab atas `onDestroy()`).
- Pada adaptor yang diinjeksi DI, persempit dengan `storage instanceof S3Adapter`
  dan panggil `storage.assertDestination(expected)` setelah inisialisasi.
- `endpoint` harus berupa origin HTTP atau HTTPS yang eksplisit dan bebas
  kredensial (tanpa userinfo, awalan path, string kueri, atau fragmen); `bucket`,
  `region` (default `'us-east-1'`), dan `forcePathStyle` (default `true`) harus
  cocok secara persis.
- Setelah dikunci, middleware memverifikasi baik konfigurasi saat ini maupun
  permintaan HTTP yang diselesaikan (`protocol`, `hostname`, `port`, dan awalan
  path bucket) sebelum setiap pengiriman SDK — **termasuk percobaan ulang**,
  `getSignedUrl()`, dan `getStorageInfo()` (bahkan sebelum mengembalikan
  penggunaan yang di-cache).
- Setiap ketidakcocokan tujuan, rute yang tidak valid, atau penyimpangan
  konfigurasi akan melempar error yang telah disanitasi
  `S3 destination is unavailable or has changed` tanpa membocorkan kredensial,
  URL, atau nama bucket. Adaptor yang sudah dikunci menolak inisialisasi ulang
  (`onInit()` melempar error bahkan setelah `onDestroy()`); buat `S3Adapter`
  baru setelah mengubah pengaturan atau merotasi kredensial.

Penguncian (pinning) memverifikasi rute permintaan yang diselesaikan terhadap
rencana yang Anda harapkan; fitur ini tidak dapat mengidentifikasi apa yang
berada di balik nama DNS atau proxy, membatalkan permintaan yang sudah dikirim,
atau membuktikan otorisasi pemanggil.

```ts
import {
  S3Adapter,
  type S3Destination,
} from '@omnitron-dev/titan-storage';
import type { ConfigService } from '@omnitron-dev/titan/module/config';
import type { ILoggerModule } from '@omnitron-dev/titan/module/logger';

const expected: S3Destination = {
  endpoint: 'https://s3.internal.example:9000',
  bucket: 'approved-artifacts',
  region: 'us-east-1',
  forcePathStyle: true,
};

export async function withPinnedStorage<T>(
  config: ConfigService,
  logger: ILoggerModule,
  work: (storage: S3Adapter) => Promise<T>,
): Promise<T> {
  const storage = await S3Adapter.createVerified(config, logger, expected);
  try {
    return await work(storage);
  } finally {
    storage.onDestroy();
  }
}
```

Baik `LocalAdapter.exists()` maupun `S3Adapter.exists()` mengembalikan `false`
**hanya** untuk objek yang tidak ada (`ENOENT` secara lokal; HTTP 404 `NotFound`
atau `NoSuchKey` pada S3) sembari membiarkan error izin (403), path yang tidak
aman, kegagalan koneksi, dan error yang ambigu tetap diteruskan. Penghitungan
penggunaan akan gagal pada direktori yang tidak dapat dibaca alih-alih
mengembalikan total parsial yang tampak lengkap. Simpan data persisten di luar
runtime aplikasi dan execution-owner yang tersegel.

## Operasi {#operations}

Berikan kunci objek asli ke adaptor S3 saat menyalin. Kunci seperti `каталог/a b%20.png` mempertahankan spasi maupun `%20` literalnya. Adaptor akan menyandikan header salinan.

| Cakupan | Metode |
| --- | --- |
| Byte dan metadata objek | `put`, `get`, `head`, `exists` |
| Pencatatan daftar dan penyalinan | `list`, `copy` |
| Penghapusan | `delete`, `deleteMany` dengan kegagalan per kunci |
| Pengiriman sementara | `getSignedUrl` |
| Unggahan multipart | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Penggunaan | `getStorageInfo` |

`put` menerima `Readable` atau `Buffer` Node dan `PutOptions`; `get` mengembalikan
stream beserta metadata konten serta mendukung rentang byte dan pembacaan
bersyarat. `list` menggunakan token kelanjutan (continuation token) dan dapat
mengelompokkan awalan (prefix). Hasil penyalinan dan unggahan membawa ETag dan
dapat membawa ID versi backend. Jangan menyimpulkan pembuatan versi dari kolom
hasil yang bersifat opsional.

| Kontrak opsi | Kolom |
| --- | --- |
| `PutOptions` | `contentType`, `singleAttempt?: boolean`, `cacheControl`, `contentDisposition`, `contentEncoding`, `contentLength`, `checksumSHA256`, `metadata` |
| `GetOptions` | `range` (`{ start: number; end: number }`), `ifNoneMatch`, `ifModifiedSince`, `signal?: AbortSignal` |
| `HeadOptions` | `signal?: AbortSignal` |
| `CopyOptions` | `sourceKey`, `destinationKey`, `metadata`, `metadataDirective` (`'COPY' \| 'REPLACE'`) |
| `ListOptions` | `prefix`, `delimiter`, `maxKeys`, `continuationToken` |

`get(key, { signal })` dan `head(key, { signal })` menerima `AbortSignal` pada
`S3Adapter` maupun `LocalAdapter`: pembatalan akan menghentikan permintaan SDK
atau sistem file yang tertunda, menghancurkan stream S3 yang belum diklaim di
tengah header, dan menghentikan stream yang dikembalikan (termasuk pembacaan
rentang byte).

`S3Adapter` menyimpan cache hasil `getStorageInfo()` selama `60_000` md
(`STORAGE_INFO_CACHE_TTL`), menggabungkan pemindaian bucket dingin yang berjalan
bersamaan di seluruh pemanggil (mengisi cache hanya pada penelusuran yang
selesai penuh, mengembalikan salinan dangkal, dan membatalkan pemindaian aktif
pada `onDestroy()` atau inisialisasi ulang), menolak token paginasi S3 yang
hilang, kosong, siklik, atau tidak maju pada `list()`, `listParts()`, dan
`getStorageInfo()`, serta mengembalikan `contentType: ''` pada entri `list()`
(gunakan `head()` untuk tipe konten yang tersimpan). Periksa penghitung
transpor baca S3 dan antrean soket agen HTTP melalui
`S3Adapter.getReadMetrics(): S3ReadMetrics` (yang mengekspos `S3ReadCounters`
numerik untuk `GET`/`HEAD`/`LIST` ditambah `pool: { active, idle, queued }`,
tidak termasuk `ListParts` dan penunggu yang dibatalkan, tanpa kunci, bucket,
endpoint, atau header). Pada `LocalAdapter`, `put()` menghitung ETag MD5 dan
mengabaikan `checksumSHA256`, `contentLength`, serta `singleAttempt`; `get()`
melempar `new Error('Not Modified')` saat ketidakcocokan bersyarat; `list()`
menetapkan default `maxKeys` ke `1000` (melempar `RangeError` pada nilai yang
tidak valid); `uploadPart()` memvalidasi `partNumber` dalam rentang `1..10000`;
dan `getSignedUrl()` mengembalikan URI `file` lokal placeholder yang membawa
`?expires=<ms>`.

### Unggahan S3 percobaan tunggal {#single-attempt-s3-uploads}

Berikan `singleAttempt: true` di `PutOptions` ketika sebuah unggahan termasuk
dalam pekerjaan yang dikontrol kapasitasnya atau dilacak idempotensinya dan S3
SDK tidak boleh mencoba ulang `PutObject` secara otomatis. Adaptor mengirimkan
permintaan tersebut melalui klien terisolasinya (`maxAttempts: 1`,
`followRegionRedirects: false`) tanpa memengaruhi PUT biasa, pembacaan,
penyalinan, unggahan multipart, atau pemanggil lain yang berjalan bersamaan.

- **Penolakan pra-pengiriman atau penolakan eksplisit** diteruskan tanpa
  perubahan: kegagalan validasi, penandatanganan, atau tujuan terkunci sebelum
  pengiriman jaringan, HTTP `3xx` (termasuk `301`/`307` tanpa mengikuti
  pengalihan), `4xx` eksplisit kecuali `408`, HTTP `507`, dan
  `XMinioStorageFull`.
- **Kegagalan pasca-pengiriman yang ambigu** (koneksi terputus, `408`, `5xx`
  selain `507`/`XMinioStorageFull`) melempar `S3PutOutcomeUnknownError`
  (`code: 'S3_PUT_OUTCOME_UNKNOWN'`, `cause` dipertahankan; `error.key`
  mengembalikan kunci objek sembari tetap menyembunyikannya dari `error.message`
  dan serialisasi JSON).
- **ETag yang hilang atau kosong** pada keberhasilan `singleAttempt: true`
  melempar `S3PutAcknowledgementError` (`code: 'S3_PUT_ACKNOWLEDGEMENT_MISSING'`,
  bukan `S3PutOutcomeUnknownError`). PUT biasa tetap mempertahankan perilaku
  pengembalian `{ etag }` yang sudah ada.

Catat kunci objek unik, ID operasi, dan digest yang diharapkan sebelum
pengiriman, rekonsiliasi hasil yang tidak pasti dengan `head(key)` dan
`get(key)` pada adaptor yang sama, dan andalkan bukti aplikasi yang tahan lama
alih-alih memperlakukan error unggahan atau pembacaan berikutnya sebagai bukti
komit aplikasi. `singleAttempt` hanya membatasi percobaan ulang SDK — opsi ini
tidak mencegah pemutaran ulang (replay) oleh pemanggil atau percobaan ulang oleh
proxy.

```ts
import {
  S3PutAcknowledgementError,
  S3PutOutcomeUnknownError,
  type StorageAdapter,
} from '@omnitron-dev/titan-storage';

export async function uploadOnce(
  storage: StorageAdapter,
  key: string,
  bytes: Buffer,
  operationId: string,
) {
  try {
    const receipt = await storage.put(key, bytes, {
      contentType: 'application/octet-stream',
      metadata: { operation: operationId },
      singleAttempt: true,
    });
    return { outcome: 'acknowledged', receipt } as const;
  } catch (error) {
    if (error instanceof S3PutAcknowledgementError) {
      return { outcome: 'missing-receipt', key, operationId } as const;
    }
    if (error instanceof S3PutOutcomeUnknownError) {
      return { outcome: 'unknown', key: error.key, operationId } as const;
    }
    throw error;
  }
}
```

### Tanda terima penghapusan massal {#bulk-deletion-receipts}

`S3Adapter.deleteMany(keys)` mengambil snapshot dan menduplikasi `keys` di awal
(memutasi array input setelah pemanggilan tidak berpengaruh; ejaan kunci literal
yang tepat tetap dipertahankan) serta memvalidasi bahwa setiap entri adalah
string yang tidak kosong sebelum mengirim batch apa pun (`Invalid S3 deletion key`).
Kunci dikirim dalam batch berisi `1_000` kunci (`S3_DELETE_BATCH`, `Quiet: false`)
dan setiap kunci yang diminta di setiap batch harus muncul **tepat satu kali**
di `Deleted` dan `Errors` dengan ejaan yang cocok:

- Kunci yang hilang ditolak dengan `Incomplete S3 deletion result`.
- Kunci yang kosong, duplikat, bertentangan (berada di `Deleted` dan `Errors`),
  atau tidak terkait ditolak dengan `Unexpected or repeated S3 deletion result`.
- Error per kunci jatuh kembali ke `Message || Code || 'Deletion failed'`.

Penolakan akan langsung berhenti sebelum batch berikutnya dikirim. Batch
sebelumnya mungkin sudah menghapus objek, sehingga pemanggil harus merekonsiliasi
kunci sebelumnya saat terjadi penolakan dan tetap memeriksa `errors` setiap kali
promise terselesaikan.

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

Untuk penyimpanan lokal, berikan akses tulis eksklusif kepada layanan ke root-nya.
Operasi objek menolak path yang keluar dari root dan symlink di bawahnya.
Direktori `.uploads` dan file pendamping `.meta.json` adalah milik adaptor.
Kursor daftar merupakan milik awalan dan pembatas (delimiter) yang menerbitkannya.
Satu halaman menghitung objek maupun awalan yang dikelompokkan terhadap `maxKeys`.

ID unggahan multipart terikat pada kunci objek aslinya. Finalisasi memvalidasi
nomor bagian (part number) dan ETag yang diberikan lalu merakit objek pada
sistem file yang sama sebelum mengganti isinya. Tanda terima bagian yang buruk
akan membiarkan isi sebelumnya tetap tersedia dan bagian yang telah diunggah
siap untuk dicoba ulang.

Gunakan `listParts` untuk mendapatkan nomor bagian dan ETag otoritatif dari
backend sebelum menyelesaikan unggahan multipart. Pencatatan multipart lokal
disimpan di memori dan akan hilang saat proses dimulai ulang; gunakan backend
yang tahan lama ketika batasan tersebut tidak dapat diterima. Perilaku URL
bertanda tangan adaptor lokal juga memerlukan rute pengiriman HTTP aplikasi.
Pelaporan penggunaan S3 di-cache; fitur ini bukan gerbang kuota atomik.

## Batas aplikasi {#application-boundary}

Selesaikan kunci objek yang diizinkan sebelum memanggil adaptor. Terapkan
kepemilikan sumber daya, kebijakan akses, batas unggahan, dan perubahan metadata
transaksional di layanan aplikasi. Jangan pernah menyimpulkan otorisasi hanya
dari keberhasilan operasi penyimpanan. Error penghapusan sebagian harus tetap
terlihat oleh pekerjaan pembersihan (cleanup jobs).

Lihat [batasan komposisi](../../foundations/composition.md),
[kebijakan akses bersama](../../auth/access-policy.md), dan
[indeks API](../../reference/api-index.mdx) untuk tipe yang diekspor secara lengkap.

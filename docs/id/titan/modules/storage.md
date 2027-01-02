---
id: "id/titan/modules/storage"
slug: "/id/docs/titan/modules/storage"
title: "Modul Penyimpanan titan-storage"
description: "Penyimpanan objek lokal dan S3 di balik satu kontrak adaptor streaming."
locale: "id"
canonicalId: "titan/modules/storage"
canonicalSha256: "080af754aee4f108"
---

# Modul Penyimpanan titan-storage {#titan-storage}

`@omnitron-dev/titan-storage` menyediakan `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `S3Destination`, `S3PutOutcomeUnknownError`,
`S3PutAcknowledgementError`, `S3DeleteVersionOutcomeUnknownError`,
`StorageModule`, serta token injeksi `STORAGE_ADAPTER`. Paket ini mengelola byte
objek dan siklus hidup adaptor. Data akun, otorisasi, tenant, kuota, tautan
berbagi, dan metadata aplikasi tetap berada di kode aplikasi.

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
menyertakan dependensi SDK S3; memilih backend lokal memang menghindari
inisialisasi klien S3, tetapi tidak menghapus paket-paket tersebut dari
instalasi. Kedua adaptor mengimplementasikan antarmuka streaming sisi server
yang sama; ini bukan klien unggahan browser.

## Konfigurasi dan siklus hidup {#configuration-and-lifecycle}

| Backend | Konfigurasi |
| --- | --- |
| Lokal | `storage.local.basePath`; default `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; opsional `endpoint`, `region` (`'us-east-1'`), `forcePathStyle` (`true`), `maxSockets` (`200`), `connectionTimeout` (`5000`), `socketTimeout` (`30000`) |

Jika `storage.s3` tidak ada, S3 membaca `S3_ENDPOINT`, `S3_ACCESS_KEY`,
`S3_SECRET_KEY`, dan `S3_BUCKET` dari environment — keempat variabel tersebut
harus diatur atau inisialisasi akan melempar galat. Berikan kredensial melalui
konfigurasi runtime. Inisialisasi lokal menyelesaikan path yang dikonfigurasi
terhadap direktori kerja aplikasi tanpa membuat file. Operasi penyimpanan
pertama membuat dan memvalidasi root; operasi yang berjalan bersamaan berbagi
pekerjaan ini. Oleh karena itu, adaptor lokal yang tidak digunakan akan
membiarkan sistem file tetap tidak tersentuh ketika penyedia lain melayani
aplikasi. Inisialisasi yang gagal akan diteruskan ke setiap pemanggil yang
menunggu dan dapat dicoba ulang setelah masalah penyimpanan diperbaiki.

Inisialisasi S3 membuat dua klien SDK yang berbagi satu pool soket HTTP — klien
percobaan ulang standar dan klien percobaan tunggal khusus untuk penulisan
`singleAttempt: true` — serta tidak mencatat nilai bucket atau endpoint ke log.
`toJSON()` mengembalikan `{ backend: 's3' }` sehingga serialisasi adaptor tidak
dapat membocorkan konfigurasi, kredensial, atau klien. `onDestroy()`
menghancurkan kedua klien dan menghapus tujuan aktif. Kepemilikan siklus hidup
berada di tangan Titan saat adaptor didaftarkan sebagai provider modul.
Pemanggil yang mengonstruksi adaptor secara langsung harus memanggil siklus
hidupnya sendiri.

### Menyematkan tujuan S3 {#pinning-an-s3-destination}

Ketika operasi penyimpanan harus menargetkan satu bucket dan endpoint yang telah
ditinjau — bukan endpoint AWS sekitar atau konfigurasi runtime yang
dimodifikasi — sematkan `S3Destination` (`endpoint`, `bucket`, `region`,
`forcePathStyle`) yang dimuat dari rencana tepercaya yang independen:

- `S3Adapter.createVerified(config, logger, expected)` menginisialisasi adaptor
  baru dan memverifikasi rute aktifnya tanpa melakukan panggilan jaringan, lalu
  menghancurkan adaptor jika verifikasi gagal (pemanggil tetap memiliki tanggung
  jawab atas `onDestroy()`).
- Pada adaptor yang diinjeksi melalui DI, persempit tipe dengan
  `storage instanceof S3Adapter` dan panggil `storage.assertDestination(expected)`
  setelah inisialisasi.
- `endpoint` harus berupa origin HTTP atau HTTPS yang eksplisit dan bebas
  kredensial (tanpa userinfo, awalan path, query string, atau fragment);
  `bucket`, `region` (default `'us-east-1'`), dan `forcePathStyle` (default
  `true`) harus cocok persis.
- Setelah disematkan, middleware memverifikasi baik konfigurasi saat ini maupun
  permintaan HTTP yang telah diselesaikan (`protocol`, `hostname`, `port`, dan
  awalan path bucket) sebelum setiap pengiriman SDK — **termasuk percobaan
  ulang**, `getSignedUrl()`, dan `getStorageInfo()` (bahkan sebelum
  mengembalikan data penggunaan yang di-cache). Pada
  `put(..., { singleAttempt: true })`, `head()`, `get()`, `deleteVersionOnce()`,
  dan `scanPrefix()` percobaan tunggal, adaptor yang disematkan juga
  memberlakukan key objek yang tidak ambigu (tanpa segmen titik, backslash, atau
  karakter kontrol), memverifikasi metode HTTP terserialisasi yang persis, path
  yang di-escape, `host`, parameter kueri, dan ketiadaan `x-amz-copy-source`
  tepat sebelum transport, serta memeriksa ulang penyematan aktif saat kembali
  (mencegah pengiriman ganda pada `putOnce` dan menghancurkan respons
  `GET`/`HEAD` yang terlambat jika terjadi pergeseran tujuan).
- Setiap ketidakcocokan tujuan, rute yang tidak valid, atau pergeseran
  konfigurasi akan melempar galat tersanitasi
  `S3 destination is unavailable or has changed` tanpa membocorkan kredensial,
  URL, atau nama bucket. Adaptor yang disematkan menolak inisialisasi ulang
  (`onInit()` melempar galat bahkan setelah `onDestroy()`); konstruksi
  `S3Adapter` baru setelah mengubah pengaturan atau merotasi kredensial.

Penyematan memverifikasi rute permintaan yang diselesaikan terhadap rencana yang
Anda harapkan; penyematan tidak dapat mengidentifikasi apa yang berada di balik
nama DNS atau proxy, membatalkan permintaan yang sudah dikirim, atau membuktikan
otorisasi pemanggil.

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
**hanya** untuk objek yang tidak ada (`ENOENT` secara lokal; HTTP 404
`NotFound` atau `NoSuchKey` di S3) sembari membiarkan galat izin (403), path
yang tidak aman, kegagalan koneksi, dan galat ambigu tetap diteruskan.
Penghitungan penggunaan gagal pada direktori yang tidak dapat dibaca alih-alih
mengembalikan total parsial yang tampak lengkap. Simpan data persisten di luar
runtime aplikasi yang tersegel dan execution-owner.

## Operasi {#operations}

Teruskan kunci objek asli ke adaptor S3 saat menyalin. Kunci seperti `каталог/a b%20.png` tetap mempertahankan spasi maupun literal `%20`-nya. Adaptor mengodekan header salinan.

| Permukaan | Metode |
| --- | --- |
| Byte dan metadata objek | `put`, `get`, `head`, `exists` |
| Pencantuman daftar dan penyalinan | `list`, `copy` |
| Penghapusan | `delete`, `deleteMany` dengan kegagalan per kunci, `deleteVersionOnce` (S3 berversi) |
| Pengiriman sementara | `getSignedUrl` |
| Unggahan multipart | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Penggunaan | `getStorageInfo`, `scanPrefix` (inventaris S3 terbatas tanpa cache) |

`put` menerima `Readable` atau `Buffer` Node dan `PutOptions`; `get` mengembalikan
stream beserta metadata konten serta mendukung rentang byte dan pembacaan kondisional.
`list` menggunakan token kelanjutan dan dapat mengelompokkan prefiks. Hasil penyalinan dan unggahan
membawa ETag dan mungkin membawa ID versi backend. Jangan menyimpulkan pembuatan versi dari
kolom hasil yang bersifat opsional.

| Kontrak opsi | Kolom |
| --- | --- |
| `PutOptions` | `contentType`, `singleAttempt?: boolean`, `cacheControl`, `contentDisposition`, `contentEncoding`, `contentLength`, `checksumSHA256`, `metadata` |
| `GetOptions` | `range` (`{ start: number; end: number }`), `ifNoneMatch`, `ifModifiedSince`, `signal?: AbortSignal` |
| `HeadOptions` | `signal?: AbortSignal` |
| `CopyOptions` | `sourceKey`, `destinationKey`, `metadata`, `metadataDirective` (`'COPY' \| 'REPLACE'`) |
| `ListOptions` | `prefix`, `delimiter`, `maxKeys`, `continuationToken` |

`get(key, { signal })` dan `head(key, { signal })` menerima `AbortSignal` pada
`S3Adapter` maupun `LocalAdapter`: pembatalan membatalkan permintaan SDK atau sistem berkas
yang tertunda, menghancurkan stream S3 yang belum diklaim di tengah pengiriman header, dan menghentikan stream yang dikembalikan
(termasuk pembacaan rentang byte).

`S3Adapter` meng-cache hasil `getStorageInfo()` selama `60_000` ms (`STORAGE_INFO_CACHE_TTL`),
menggabungkan pemindaian bucket dingin yang berjalan bersamaan di seluruh pemanggil (hanya mengisi cache
pada penelusuran lengkap, mengembalikan salinan dangkal, dan membatalkan pemindaian aktif pada
`onDestroy()` atau inisialisasi ulang), menolak token paginasi S3 yang hilang, kosong, siklik, atau tidak maju
pada `list()`, `listParts()`, dan `getStorageInfo()`, serta
mengembalikan `contentType: ''` pada entri `list()` (gunakan `head()` untuk jenis konten
yang tersimpan). Periksa penghitung transport baca S3 dan antrean soket agen HTTP melalui
metode instans `storage.getReadMetrics(): S3ReadMetrics` pada `S3Adapter` yang telah
diinisialisasi (mengekspos `S3ReadCounters` numerik untuk `GET`/`HEAD`/`LIST` ditambah
`pool: { active, idle, queued }`, mengecualikan `ListParts` dan penunggu yang dibatalkan,
tanpa kunci, bucket, endpoint, atau header; melempar galat jika dipanggil sebelum `onInit()`). Pada `LocalAdapter`, `put()` menghitung MD5 ETag dan mengabaikan
`checksumSHA256`, `contentLength`, dan `singleAttempt`; `get()` melempar `new Error('Not Modified')`
pada ketidakcocokan kondisional; `list()` menetapkan `maxKeys` default ke `1000` (melempar
`RangeError` untuk nilai yang tidak valid); `uploadPart()` memvalidasi `partNumber` dalam rentang `1..10000`; dan `getSignedUrl()`
mengembalikan URI `file` lokal placeholder yang membawa `?expires=<ms>`.

### Unggahan S3 percobaan tunggal {#single-attempt-s3-uploads}

Teruskan `singleAttempt: true` di `PutOptions` saat unggahan termasuk dalam
pekerjaan yang dikendalikan kapasitasnya atau dilacak idempotensinya dan SDK S3 tidak boleh mencoba ulang
`PutObject` secara otomatis. Adaptor mengirimkan permintaan tersebut melalui klien
terisolasinya (`maxAttempts: 1`, `followRegionRedirects: false`) tanpa memengaruhi
PUT biasa, pembacaan, penyalinan, unggahan multipart, atau pemanggil bersamaan.

- **Penolakan pra-pengiriman atau eksplisit** diteruskan tanpa perubahan: kegagalan validasi,
  penandatanganan, atau tujuan yang disematkan sebelum pengiriman jaringan, HTTP `3xx`
  (termasuk `301`/`307` tanpa mengikuti pengalihan), `4xx` eksplisit kecuali
  `408`, HTTP `507`, dan `XMinioStorageFull`.
- **Kegagalan pasca-pengiriman yang ambigu** (koneksi terputus, `408`, `5xx` selain
  `507`/`XMinioStorageFull`) melempar `S3PutOutcomeUnknownError`
  (`code: 'S3_PUT_OUTCOME_UNKNOWN'`, `cause` dipertahankan; `error.key` mengembalikan
  kunci objek sambil mengecualikannya dari `error.message` dan serialisasi JSON).
- **ETag yang hilang atau kosong** pada keberhasilan `singleAttempt: true` melempar
  `S3PutAcknowledgementError` (`code: 'S3_PUT_ACKNOWLEDGEMENT_MISSING'`, bukan
  `S3PutOutcomeUnknownError`). PUT biasa mempertahankan perilaku pengembalian `{ etag }`
  yang ada.

Catat kunci objek unik, ID operasi, dan digest yang diharapkan sebelum pengiriman,
rekonsiliasi hasil yang tidak pasti dengan `head(key)` dan `get(key)` pada adaptor yang
sama, serta andalkan bukti aplikasi yang persisten alih-alih menganggap galat unggahan
atau pembacaan berikutnya sebagai bukti komit aplikasi. `singleAttempt` hanya membatasi
percobaan ulang SDK — opsi ini tidak mencegah pemutaran ulang oleh pemanggil atau percobaan ulang oleh proxy.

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

### Penghapusan versi percobaan tunggal (`deleteVersionOnce`) {#single-attempt-version-deletion}

Pada bucket S3 berversi yang disematkan, panggil
`storage.deleteVersionOnce(expected, key, versionId)` untuk menghapus satu versi objek
imutabel yang telah ditinjau melalui klien percobaan tunggal terisolasi
(`maxAttempts: 1`, `followRegionRedirects: false`):

- Menolak **sebelum pengiriman** (`Invalid S3 version deletion target`) pada
  `versionId` yang kosong/hanya spasi/non-printable/terlalu panjang (`> 1024`), literal
  `'null'`/`'undefined'`/`'*'` (tidak peka huruf besar/kecil), atau `key` yang ambigu (segmen
  titik, garis miring terbalik, karakter kontrol, `> 1024` byte UTF-8, Unicode
  tidak valid).
- Memverifikasi `expected` terhadap penyematan aktif, memeriksa metode
  `DELETE`, host, jalur yang di-escape, dan kueri `versionId` yang diserialisasikan secara persis (menolak parameter
  kueri tambahan selain `x-id=DeleteObject`) tepat sebelum transport, dan
  memeriksa ulang penyematan aktif saat kembali.
- Menyelesaikan `{ versionId }` **hanya** pada HTTP `204` dengan
  `VersionId === versionId` yang cocok dan `!DeleteMarker`. Status pasca-pengiriman lainnya,
  tanda terima yang hilang/tidak cocok, pergeseran tujuan, atau kegagalan transport
  melempar `S3DeleteVersionOutcomeUnknownError`
  (`code: 'S3_DELETE_VERSION_OUTCOME_UNKNOWN'`). Jangan pernah mencoba ulang secara membabi buta atau
  kembali ke `delete()` yang hanya menggunakan kunci; rekonsiliasi pasangan `(key, versionId)` yang tepat sebelum
  melepaskan kuota.

### Inventaris prefiks terbatas (`scanPrefix`) {#bounded-prefix-inventory}

Untuk rekonsiliasi kuota terhadap status S3 langsung, panggil
`storage.scanPrefix(expected, prefix, { signal, maxPages })` pada `S3Adapter` yang
disematkan. Tidak seperti `getStorageInfo()`, `scanPrefix` tidak pernah bergabung dengan cache
penggunaan 60 detik:

- Memvalidasi `prefix` yang tidak kosong dan terbentuk dengan benar (`<= 1024` byte UTF-8) serta bilangan bulat aman
  `maxPages >= 1` (`Invalid S3 prefix scan bounds`), dan memverifikasi permintaan
  `GET` `ListObjectsV2` yang diserialisasikan secara persis (`list-type=2`, `max-keys=1000`,
  `prefix`, `continuation-token`, tanpa `delimiter` atau parameter tambahan) pada setiap halaman.
- Menerapkan HTTP `200` (`$metadata.httpStatusCode === 200`, menolak balasan parsial
  seperti `206`), menolak respons dengan `StartAfter` atau
  `Delimiter` yang tidak kosong sehingga daftar parsial atau berbatas bawah tidak dapat membuktikan prefiks kosong
  sebelum menyelesaikan kuota penyimpanan, menerapkan pengurutan kunci byte UTF-8 secara ketat, dan
  gagal secara eksplisit pada ukuran yang hilang, negatif, atau tidak aman, `CommonPrefixes`,
  kunci berulang, atau paginasi yang tidak lengkap / terlampaui (`Incomplete or
  inconsistent S3 prefix page`, `Invalid S3 prefix object`,
  `Unordered S3 prefix objects`, `S3 prefix scan exceeded its page limit`),
  serta mengembalikan `{ usedBytes, objectCount }` hanya setelah halaman terakhir diverifikasi.

### Tanda terima penghapusan massal {#bulk-deletion-receipts}

`S3Adapter.deleteMany(keys)` mengambil snapshot dan mendeduplikasi `keys` sejak awal (mengubah
larik masukan setelah pemanggilan tidak berpengaruh; ejaan kunci literal yang tepat
dipertahankan) dan memvalidasi bahwa setiap entri berupa string tidak kosong sebelum mengirim
batch apa pun (`Invalid S3 deletion key`). Kunci dikirim dalam batch berisi `1_000` kunci
(`S3_DELETE_BATCH`, `Quiet: false`) dan setiap kunci yang diminta dalam setiap batch harus
muncul **tepat satu kali** di seluruh `Deleted` dan `Errors` dengan ejaan yang cocok:

- Kunci yang hilang ditolak dengan `Incomplete S3 deletion result`.
- Kunci kosong, duplikat, kontradiktif (ada di `Deleted` maupun `Errors`), atau tidak terkait
  ditolak dengan `Unexpected or repeated S3 deletion result`.
- Galat per kunci jatuh kembali ke `Message || Code || 'Deletion failed'`.

Penolakan langsung berhenti sebelum batch berikutnya dikirim. Batch sebelumnya
mungkin sudah menghapus objek, sehingga pemanggil harus merekonsiliasi kunci sebelumnya saat
terjadi penolakan dan tetap memeriksa `errors` setiap kali promise terselesaikan.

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
Operasi objek menolak jalur yang keluar dari root dan tautan simbolik di bawahnya.
Direktori `.uploads` dan file pendamping `.meta.json` adalah milik adaptor.
Kursor daftar milik prefiks dan pembatas yang menerbitkannya.
Satu halaman menghitung objek maupun prefiks yang dikelompokkan ke dalam `maxKeys`.

ID unggahan multipart terikat pada kunci objek aslinya. Finalisasi
memvalidasi nomor bagian dan ETag yang diberikan serta merakit objek pada
sistem berkas yang sama sebelum mengganti isinya. Bukti bagian yang buruk membiarkan
isi sebelumnya tetap tersedia dan bagian yang diunggah siap untuk dicoba ulang.

Gunakan `listParts` untuk mendapatkan nomor bagian dan ETag otoritatif dari backend
sebelum menyelesaikan unggahan multipart. Pencatatan multipart lokal berada di memori
dan akan hilang saat proses dimulai ulang; gunakan backend yang tahan lama bila batasan tersebut
tidak dapat diterima. Perilaku URL bertanda tangan milik adaptor lokal juga memerlukan rute
pengiriman HTTP aplikasi. Pelaporan penggunaan S3 di-cache; ini bukanlah gerbang kuota atomik.

## Batas aplikasi {#application-boundary}

Tentukan kunci objek yang diizinkan sebelum memanggil adaptor. Terapkan kepemilikan
sumber daya, kebijakan akses, batas unggahan, dan perubahan metadata transaksional di
layanan aplikasi. Jangan pernah menurunkan otorisasi semata-mata dari operasi
penyimpanan yang berhasil. Galat penghapusan parsial harus tetap terlihat oleh tugas pembersihan.

Lihat [batas komposisi](../../foundations/composition.md),
[kebijakan akses bersama](../../auth/access-policy.md), dan
[indeks API](../../reference/api-index.mdx) untuk tipe lengkap yang diekspor.

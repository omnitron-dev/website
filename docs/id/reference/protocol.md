---
id: "id/reference/protocol"
slug: "/id/docs/reference/protocol"
title: "Primitif protokol dan HTTP"
description: "Kontrak wire bersama dan mekanisme HTTP yang digunakan oleh server serta klien browser."
locale: "id"
canonicalId: "reference/protocol"
canonicalSha256: "5058269f56c5825e"
---

# Primitif protokol dan HTTP {#protocol-and-http-primitives}

Dua paket menyimpan definisi yang digunakan bersama oleh Titan dan klien browser.
Sebagian besar aplikasi menggunakan API [server](../titan/netron.md) dan [klien](../frontend/netron/browser.md) tingkat tinggi. Paket-paket ini penting saat Anda membangun adaptor, memeriksa kontrak wire, atau mendiagnosis kompatibilitas.

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| Kelompok ekspor | Tujuan |
| --- | --- |
| `ServiceDescriptor`, `isServiceDescriptor`, `InterfaceOf`, `ServiceMethodName`, `ServiceArguments`, `ServiceResult` | Kontrak layanan bertipe sumber tunggal kebenaran yang digunakan bersama di `@Service(...)`, `netron-browser`, dan `netron-react` |
| `Uid`, `uuid`, `MAX_UID_VALUE` | Pembuatan pengidentifikasi dan batas wire-nya |
| `Definition`, `Reference` | Definisi layanan dan referensi jarak jauh |
| `ServiceContract`, `ServiceMetadata`, `ServiceMetadataWithContract`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | Tipe deskripsi layanan bersama |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | Konstruksi paket, kode operasi, dan jenis aliran |
| `CORE_TASK_*` (`CORE_TASK_EMIT`, `CORE_TASK_SUBSCRIBE`, `CORE_TASK_UNSUBSCRIBE`, `CORE_TASK_EXPOSE_SERVICE`, `CORE_TASK_UNEXPOSE_SERVICE`, `CORE_TASK_UNREF_SERVICE`, `CORE_TASK_AUTHENTICATE`, `CORE_TASK_QUERY_INTERFACE`, `CORE_TASK_INVALIDATE_CACHE`) | Nama tugas wire eksplisit yang digunakan bersama antara Titan dan peer browser sehingga build yang diminifikasi tetap mempertahankan nama perutean |
| `RemoteSubscriptions` | Koordinator langganan per-koneksi bersama yang digunakan oleh `RemotePeer` Titan dan `WebSocketPeer` browser: menggabungkan listener bersamaan ke dalam satu `subscribe` jarak jauh, mengakui paket `emit` masuk yang tiba sebelum penerimaan dan mengantrekan hingga `1000` event tertunda (`maxQueued`) untuk pemutaran ulang berurutan, membuang event yang diantrekan saat ditolak, merutekan error pemutaran ulang ke `onReplayError`, serta membersihkan/menolak operasi tertunda saat koneksi terputus |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA`, `decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs` | Taksonomi error, pendekodean respons error HTTP, dan helper jeda `Retry-After` yang digunakan bersama oleh kedua sisi |
| `TitanError`, `AggregateError`, `ErrorPool` | Kegagalan terstruktur (`TitanError.responseStatus` menyimpan status transport HTTP mentah secara terpisah dari `httpStatus` yang dipetakan, dan dikecualikan dari amplop wire RPC) |
| `createError`, `ensureError`, `isErrorCode` | Konstruksi dan penyempitan tipe error |
| `isClientError`, `isServerError`, `isRetryableError`, `getErrorCategory`, `toHttpStatus` | Klasifikasi untuk pemanggil dan transport |
| `getErrorName`, `getDefaultMessage` | Nama stabil dan deskripsi cadangan |

```typescript
import {
  ServiceDescriptor,
  Packet,
  createPacket,
  TYPE_CALL,
  decodeHttpError,
} from '@omnitron-dev/netron-protocol';

interface Catalog {
  read(id: string): Promise<string>;
}

export const CatalogDesc = ServiceDescriptor.of<Catalog>('Catalog', '1.0.0');
export const callPacket = createPacket(
  Packet.nextId(),
  1, // PacketImpulse: 1 = request, 0 = response
  TYPE_CALL,
  { service: CatalogDesc.qualifiedName },
);
export const decoded = decodeHttpError(404, { code: 404, message: 'Not found' });
```

Paket ini tidak memiliki dependensi runtime. Paket ini lebih dari sekadar kumpulan konstanta numerik: definisi layanan, bentuk paket, dan hierarki error juga digunakan bersama. Periksa [indeks API](./api-index.mdx) untuk melihat ekspor yang tepat pada pohon sumber saat ini.

Paket yang kompatibel tidak serta-merta membangun autentikasi atau memvalidasi payload bisnis. Pertahankan tanggung jawab tersebut pada batasannya masing-masing sebagaimana terdokumentasi. Jangan menetapkan makna privat pada kode operasi yang sudah ada; kedua peer harus menyepakati setiap ekstensi protokol.

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| Ekspor | Tanggung jawab |
| --- | --- |
| `HttpCacheManager` | Mekanisme cache HTTP bersama: generasi `scope` yang dirotasi saat `clear()`, penggabungan single-flight sesuai kebijakan `getShared()` dengan penjaga keaktifan `canContinue`, `captureEntry()`, penggusuran `maxEntries` + `maxSizeBytes` berdasarkan urutan penulisan (melewati entri tunggal yang melebihi ukuran), serta pelepasan invalidasi saat permintaan sedang berjalan |
| `RetryManager` | Percobaan ulang dan pemutus sirkuit jendela bergulir: mewajibkan `idempotent: true` untuk HTTP `429` serta `408`, `5xx`, reset, dan timeout (mematuhi `retryDelayFloorMs` hingga `maxDelay` dan `2_147_483_647` ms), memvalidasi batas timer dengan `RangeError`, mengisolasi pengecualian pengamat, serta memagari probe half-open |
| `QueryBuilder` | Konfigurasi kueri fasih: mengambil snapshot opsi dan mengkloning `methodInput` untuk percobaan ulang atau penyegaran `.background(interval)`, menolak `.optimistic()` + `.background()`, membatasi cakupan `.dedupe(intentId)` ke transport/cache-scope/service/method/intent/optimistic (tidak pernah menduplikasi penulisan optimis hanya berdasarkan kunci cache), serta menerapkan `.invalidateOn(tags)` saat berhasil |
| `ConfigurableProxy` | Konfigurasi permintaan fasih di sekitar eksekutor |
| `IHttpRequestExecutor` | Kontrak adaptor untuk mengeksekusi permintaan yang dikonfigurasi |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | Tipe permintaan yang digunakan bersama oleh adaptor |
| `HttpCoreLogger` | Kontrak pencatatan log minimal |

Tipe pendampingnya mencakup `CacheOptions`, `CacheStats`, `RetryOptions`, `RetryStats`, `CircuitBreakerOptions`, dan `QueryOptions` (perhatikan bahwa `QueryOptions.customMiddleware` dideklarasikan pada tipe tersebut, tetapi belum diimplementasikan saat runtime pada `v0.4.46`).
Titik masuk ini tidak mengekspor `RequestBatcher`.

Gunakan [antarmuka HTTP klien browser](../frontend/netron/browser.md) kecuali Anda sedang mengimplementasikan eksekutor. Tetapkan kepemilikan untuk invalidasi cache, pembatalan, dan pembersihan sumber daya. Ulangi permintaan yang menimbulkan efek samping hanya jika kontrak idempotensi operasi tersebut mengizinkannya.

## Tingkatkan versi server dan klien secara terencana {#upgrade-server-and-client-deliberately}

Sematkan dependensi aplikasi dan pertahankan lockfile. Lakukan kompilasi terhadap kontrak yang dituju, lalu uji panggilan nyata dan alur bolak-balik error. Klien yang sudah di-deploy tidak memperoleh kontrak baru ketika server dibangun ulang. Lihat [kompatibilitas](./compatibility.md) dan [serialisasi](../titan/netron/serialization.md).

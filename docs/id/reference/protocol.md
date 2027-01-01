---
id: "id/reference/protocol"
slug: "/id/docs/reference/protocol"
title: "Primitif protokol dan HTTP"
description: "Kontrak wire bersama dan mekanisme HTTP yang digunakan oleh klien server dan browser."
locale: "id"
canonicalId: "reference/protocol"
canonicalSha256: "1bb7f4f1c3ab49e9"
---

# Primitif protokol dan HTTP {#protocol-and-http-primitives}

Dua paket menyimpan definisi yang digunakan bersama oleh Titan dan klien browser.
Sebagian besar aplikasi menggunakan API
[server](../titan/netron.md) dan [klien](../frontend/netron/browser.md)
tingkat lebih tinggi. Paket-paket ini penting saat membangun adaptor, memeriksa kontrak
wire, atau mendiagnosis kompatibilitas.

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| Kelompok ekspor | Tujuan |
| --- | --- |
| `ServiceDescriptor`, `isServiceDescriptor`, `InterfaceOf`, `ServiceMethodName`, `ServiceArguments`, `ServiceResult` | Kontrak layanan bertipe sebagai sumber kebenaran tunggal yang digunakan bersama oleh `@Service(...)`, `netron-browser`, dan `netron-react` |
| `Uid`, `uuid`, `MAX_UID_VALUE` | Pembuatan pengidentifikasi dan batas wire-nya |
| `Definition`, `Reference` | Definisi layanan dan referensi jarak jauh |
| `ServiceContract`, `ServiceMetadata`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | Tipe deskripsi layanan bersama |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | Konstruksi paket, kode operasi, dan jenis aliran |
| `CORE_TASK_*` (`CORE_TASK_EMIT`, `CORE_TASK_SUBSCRIBE`, `CORE_TASK_UNSUBSCRIBE`, `CORE_TASK_EXPOSE_SERVICE`, `CORE_TASK_UNEXPOSE_SERVICE`, `CORE_TASK_UNREF_SERVICE`, `CORE_TASK_AUTHENTICATE`, `CORE_TASK_QUERY_INTERFACE`, `CORE_TASK_INVALIDATE_CACHE`) | Nama tugas wire eksplisit yang digunakan bersama antara peer Titan dan browser sehingga build yang diminifikasi tetap mempertahankan nama perutean |
| `RemoteSubscriptions` | Koordinator langganan per-koneksi bersama yang digunakan oleh `RemotePeer` Titan dan `WebSocketPeer` browser: menggabungkan listener konkuren ke dalam satu `subscribe` jarak jauh, mengakui paket `emit` masuk yang tiba sebelum penerimaan dan mengantrekan hingga `1000` event tertunda (`maxQueued`) untuk pemutaran ulang berurutan, membuang event dalam antrean saat penolakan, merutekan error pemutaran ulang ke `onReplayError`, serta membersihkan/menolak operasi tertunda saat koneksi terputus |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA`, `decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs` | Taksonomi error, pendekodean respons error HTTP, dan helper penundaan `Retry-After` yang digunakan bersama oleh kedua sisi |
| `TitanError`, `AggregateError`, `ErrorPool` | Kegagalan terstruktur (`TitanError.responseStatus` menyimpan status transport HTTP mentah secara terpisah dari `httpStatus` yang dipetakan, dikecualikan dari amplop wire RPC) |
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

Paket ini tidak memiliki dependensi runtime. Isinya lebih dari sekadar kumpulan
konstanta numerik: definisi layanan, bentuk paket, dan hierarki error juga
digunakan bersama. Periksa [indeks API](./api-index.mdx) untuk melihat ekspor persis
dalam pohon sumber saat ini.

Paket yang kompatibel tidak membuktikan autentikasi atau memvalidasi payload
bisnis. Pertahankan urusan tersebut pada batasnya yang terdokumentasi.
Jangan menetapkan makna privat pada kode operasi yang sudah ada; kedua peer
harus menyepakati setiap ekstensi protokol.

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| Ekspor | Tanggung jawab |
| --- | --- |
| `HttpCacheManager` | Mekanisme cache HTTP bersama: generasi `scope` dirotasi pada `clear()`, penggabungan single-flight yang cocok dengan kebijakan `getShared()` dengan penjaga keaktifan `canContinue`, `captureEntry()`, penggusuran `maxEntries` + `maxSizeBytes` berdasarkan urutan tulis (melewati entri tunggal yang terlalu besar), dan pemisahan invalidasi in-flight |
| `RetryManager` | Percobaan ulang dan circuit breaker jendela bergulir: mensyaratkan `idempotent: true` untuk HTTP `429` serta `408`, `5xx`, reset, dan timeout (mematuhi `retryDelayFloorMs` hingga `maxDelay` dan `2_147_483_647` ms), memvalidasi batas timer dengan `RangeError`, mengisolasi pengecualian observer, dan membatasi probe half-open |
| `QueryBuilder` | Konfigurasi kueri fluent: mengambil snapshot opsi dan mengkloning `methodInput` untuk percobaan ulang atau penyegaran `.background(interval)`, menolak `.optimistic()` + `.background()`, membatasi cakupan `.dedupe(intentId)` pada transport/cache-scope/service/method/intent/optimistic (tidak pernah mendeduplikasi penulisan optimistik hanya berdasarkan kunci cache), dan menerapkan `.invalidateOn(tags)` saat berhasil |
| `ConfigurableProxy` | Konfigurasi permintaan fluent di sekitar eksekutor |
| `IHttpRequestExecutor` | Kontrak adaptor untuk mengeksekusi permintaan yang telah dikonfigurasi |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | Tipe permintaan yang digunakan bersama oleh adaptor |
| `HttpCoreLogger` | Kontrak logging minimal |

Tipe pendampingnya meliputi `CacheOptions`, `CacheStats`, `RetryOptions`,
`RetryStats`, `CircuitBreakerOptions`, dan `QueryOptions`.
Titik masuk ini tidak mengekspor `RequestBatcher`.

Utamakan [antarmuka HTTP klien browser](../frontend/netron/browser.md)
kecuali Anda sedang mengimplementasikan eksekutor. Tetapkan kepemilikan untuk
invalidasi cache, pembatalan, dan pembersihan (disposal). Lakukan percobaan ulang permintaan yang memiliki efek samping
hanya jika kontrak idempotensi operasi mengizinkannya.

## Tingkatkan versi server dan klien secara terencana {#upgrade-server-and-client-deliberately}

Sematkan dependensi aplikasi dan pertahankan lockfile. Lakukan kompilasi terhadap
kontrak yang dimaksud, lalu uji panggilan nyata dan perjalanan bolak-balik (round trip) error.
Klien yang sudah di-deploy tidak otomatis mendapatkan kontrak baru saat server
dibangun ulang. Lihat [kompatibilitas](./compatibility.md) dan
[serialisasi](../titan/netron/serialization.md).

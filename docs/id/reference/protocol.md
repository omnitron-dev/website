---
id: "id/reference/protocol"
slug: "/id/docs/reference/protocol"
title: "Protokol dan primitif HTTP"
description: "Kontrak wire bersama dan mekanisme HTTP yang digunakan oleh server dan klien browser."
locale: "id"
canonicalId: "reference/protocol"
canonicalSha256: "037e958a378e5b0c"
---

# Protokol dan primitif HTTP {#protocol-and-http-primitives}

Dua paket menyimpan definisi yang dibagikan oleh Titan dan klien browser.
Sebagian besar aplikasi menggunakan API
[server](../titan/netron.md) dan [klien](../frontend/netron/browser.md)
tingkat lebih tinggi. Paket-paket ini penting saat Anda membangun adapter, memeriksa kontrak
wire, atau mendiagnosis kompatibilitas.

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| Kelompok ekspor | Tujuan |
| --- | --- |
| `ServiceDescriptor`, `isServiceDescriptor`, `InterfaceOf`, `ServiceMethodName`, `ServiceArguments`, `ServiceResult` | Kontrak layanan bertipe sebagai sumber kebenaran tunggal yang dibagikan di `@Service(...)`, `netron-browser`, dan `netron-react` |
| `Uid`, `uuid`, `MAX_UID_VALUE` | Pembuatan pengidentifikasi dan batas wire-nya |
| `Definition`, `Reference` | Definisi layanan dan referensi jarak jauh |
| `ServiceContract`, `ServiceMetadata`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | Tipe deskripsi layanan bersama |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | Konstruksi paket, kode operasi, dan jenis stream |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA`, `decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs` | Taksonomi error, dekode respons error HTTP, dan helper penundaan `Retry-After` yang dibagikan oleh kedua sisi |
| `TitanError`, `AggregateError`, `ErrorPool` | Kegagalan terstruktur (`TitanError.responseStatus` menyimpan status transpor HTTP mentah secara terpisah dari `httpStatus` yang dipetakan, dikecualikan dari amplop wire RPC) |
| `createError`, `ensureError`, `isErrorCode` | Konstruksi dan penyempitan tipe error |
| `isClientError`, `isServerError`, `isRetryableError`, `getErrorCategory`, `toHttpStatus` | Klasifikasi untuk pemanggil dan transpor |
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

Paket ini tidak memiliki dependensi runtime. Paket ini lebih dari sekadar kumpulan
konstanta numerik: definisi layanan, bentuk paket, dan hierarki error juga
dibagikan bersama. Periksa [indeks API](./api-index.mdx) untuk mengetahui ekspor yang tepat
pada source tree saat ini.

Paket yang kompatibel tidak menetapkan autentikasi ataupun memvalidasi
payload bisnis. Pertahankan aspek-aspek tersebut pada batas yang telah didokumentasikan.
Jangan memberikan makna privat pada kode operasi yang sudah ada; kedua pihak
harus menyepakati setiap ekstensi protokol.

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| Ekspor | Tanggung jawab |
| --- | --- |
| `HttpCacheManager` | Mekanisme cache HTTP bersama: generasi `scope` yang dirotasi saat `clear()`, penggabungan single-flight yang sesuai kebijakan pada `getShared()` dengan penjaga keaktifan `canContinue`, `captureEntry()`, penggusuran berdasarkan urutan tulis `maxEntries` + `maxSizeBytes` (melewati entri tunggal yang berukuran melebihi batas), dan pelepasan invalidasi yang sedang berlangsung |
| `RetryManager` | Percobaan ulang dan circuit breaker berbasis jendela bergulir: mensyaratkan `idempotent: true` untuk HTTP `429` serta `408`, `5xx`, reset, dan timeout (mematuhi `retryDelayFloorMs` hingga `maxDelay` dan `2_147_483_647` ms), memvalidasi batas timer dengan `RangeError`, mengisolasi eksepsi observer, dan membatasi probe half-open |
| `QueryBuilder` | Konfigurasi kueri fasih: mengambil snapshot opsi dan mengkloning `methodInput` untuk percobaan ulang atau penyegaran `.background(interval)`, menolak `.optimistic()` + `.background()`, membatasi cakupan `.dedupe(intentId)` ke transpor/cache-scope/layanan/metode/intent/optimistic (tidak pernah mendeduplikasi penulisan optimistik berdasarkan kunci cache saja), dan menerapkan `.invalidateOn(tags)` saat berhasil |
| `ConfigurableProxy` | Konfigurasi permintaan fasih di sekitar eksekutor |
| `IHttpRequestExecutor` | Kontrak adapter untuk mengeksekusi permintaan yang telah dikonfigurasi |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | Tipe permintaan yang dibagikan oleh adapter |
| `HttpCoreLogger` | Kontrak logging minimal |

Tipe pendamping mencakup `CacheOptions`, `CacheStats`, `RetryOptions`,
`RetryStats`, `CircuitBreakerOptions`, dan `QueryOptions`.
Titik masuk ini tidak mengekspor `RequestBatcher`.

Utamakan penggunaan [antarmuka HTTP klien browser](../frontend/netron/browser.md)
kecuali Anda sedang mengimplementasikan sebuah eksekutor. Tetapkan kepemilikan untuk
invalidasi cache, pembatalan, dan pembersihan sumber daya. Lakukan percobaan ulang terhadap
permintaan yang menimbulkan efek samping hanya jika kontrak idempotensi operasi tersebut mengizinkannya.

## Tingkatkan server dan klien secara terencana {#upgrade-server-and-client-deliberately}

Sematkan dependensi aplikasi dan pertahankan lockfile. Kompilasi terhadap
kontrak yang dimaksud, lalu uji panggilan nyata dan siklus bolak-balik error.
Klien yang sudah di-deploy tidak otomatis memperoleh kontrak baru ketika server
dibangun ulang. Lihat [kompatibilitas](./compatibility.md) dan
[serialisasi](../titan/netron/serialization.md).

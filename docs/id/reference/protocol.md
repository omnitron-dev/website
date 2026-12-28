---
id: "id/reference/protocol"
slug: "/id/docs/reference/protocol"
title: "Protokol dan primitif HTTP"
description: "Kontrak wire bersama dan mekanisme HTTP yang digunakan oleh server dan klien browser."
locale: "id"
canonicalId: "reference/protocol"
canonicalSha256: "7cc203fda4d30f8c"
---

# Protokol dan primitif HTTP {#protocol-and-http-primitives}

Dua paket menyimpan definisi yang digunakan bersama oleh Titan dan klien browser.
Sebagian besar aplikasi menggunakan API tingkat lebih tinggi untuk
[server](../titan/netron.md) dan [klien](../frontend/netron/browser.md).
Paket-paket ini penting saat Anda membangun adapter, memeriksa kontrak wire,
atau mendiagnosis kompatibilitas.

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| Kelompok ekspor | Tujuan |
| --- | --- |
| `ServiceDescriptor`, `isServiceDescriptor`, `InterfaceOf`, `ServiceMethodName`, `ServiceArguments`, `ServiceResult` | Kontrak layanan bertipe sumber tunggal kebenaran yang digunakan bersama di `@Service(...)`, `netron-browser`, dan `netron-react` |
| `Uid`, `uuid`, `MAX_UID_VALUE` | Pembuatan pengidentifikasi dan batas wire-nya |
| `Definition`, `Reference` | Definisi layanan dan referensi jarak jauh |
| `ServiceContract`, `ServiceMetadata`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | Tipe deskripsi layanan bersama |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | Pembuatan paket, kode operasi, dan jenis stream |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA`, `decodeHttpError` | Taksonomi error dan dekode respons error HTTP yang digunakan bersama oleh kedua sisi |
| `TitanError`, `AggregateError`, `ErrorPool` | Kegagalan terstruktur |
| `createError`, `ensureError`, `isErrorCode` | Pembuatan dan penyempitan tipe error |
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
digunakan bersama. Periksa [indeks API](./api-index.mdx) untuk melihat daftar
ekspor yang tepat pada pohon sumber saat ini.

Paket yang kompatibel tidak membuktikan autentikasi ataupun memvalidasi
payload bisnis. Pertahankan urusan tersebut pada batas-batas yang telah
didokumentasikan. Jangan menetapkan makna privat pada kode operasi yang sudah
ada; kedua pihak harus menyepakati setiap ekstensi protokol.

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| Ekspor | Tanggung jawab |
| --- | --- |
| `HttpCacheManager` | Mekanisme cache HTTP bersama |
| `RetryManager` | Percobaan ulang dan perilaku circuit-breaker |
| `QueryBuilder` | Konfigurasi kueri |
| `ConfigurableProxy` | Konfigurasi permintaan fluent di sekitar eksekutor |
| `IHttpRequestExecutor` | Kontrak adapter untuk mengeksekusi permintaan yang telah dikonfigurasi |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | Tipe permintaan yang digunakan bersama oleh adapter |
| `HttpCoreLogger` | Kontrak pencatatan log minimal |

Tipe pendampingnya mencakup `CacheOptions`, `CacheStats`, `RetryOptions`,
`RetryStats`, `CircuitBreakerOptions`, dan `QueryOptions`.
Titik masuk ini tidak mengekspor `RequestBatcher`.

Utamakan [antarmuka HTTP klien browser](../frontend/netron/browser.md)
kecuali Anda sedang mengimplementasikan eksekutor. Tetapkan kepemilikan untuk
invalidasi cache, pembatalan, dan pembersihan sumber daya. Ulangi permintaan
yang menimbulkan efek samping hanya jika kontrak idempotensi operasi tersebut
mengizinkannya.

## Tingkatkan server dan klien secara terencana {#upgrade-server-and-client-deliberately}

Sematkan dependensi aplikasi dan pertahankan lockfile. Kompilasi terhadap
kontrak yang dituju, lalu uji pemanggilan nyata serta alur error bolak-balik.
Klien yang sudah di-deploy tidak otomatis memperoleh kontrak baru saat server
dibangun ulang. Lihat [kompatibilitas](./compatibility.md) dan
[serialisasi](../titan/netron/serialization.md).

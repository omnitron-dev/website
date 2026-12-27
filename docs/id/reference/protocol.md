---
id: "id/reference/protocol"
slug: "/id/docs/reference/protocol"
title: "Primitif Protokol dan HTTP"
description: "Kontrak wire bersama dan mekanisme HTTP yang digunakan oleh server dan klien browser."
locale: "id"
canonicalId: "reference/protocol"
canonicalSha256: "f1cf1144d9b74335"
---

# Primitif protokol dan HTTP {#protocol-and-http-primitives}

Dua paket menyimpan definisi yang digunakan bersama oleh Titan dan klien browser. Sebagian besar aplikasi menggunakan API [server](../titan/netron.md) dan [klien](../frontend/netron/browser.md) tingkat yang lebih tinggi. Paket-paket ini penting saat Anda membangun adapter, memeriksa kontrak wire, atau mendiagnosis kompatibilitas.

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| Keluarga ekspor | Tujuan |
| --- | --- |
| `Uid`, `uuid`, `MAX_UID_VALUE` | Pembuatan pengidentifikasi dan batas wire-nya |
| `Definition`, `Reference` | Definisi layanan dan referensi jarak jauh |
| `ServiceContract`, `ServiceMetadata`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | Tipe deskripsi layanan bersama |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | Pembuatan paket, kode operasi, dan jenis stream |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA` | Taksonomi error yang digunakan bersama oleh kedua ujung |
| `TitanError`, `AggregateError`, `ErrorPool` | Kegagalan terstruktur |
| `createError`, `ensureError`, `isErrorCode` | Pembuatan dan penyempitan error |
| `isClientError`, `isServerError`, `isRetryableError`, `getErrorCategory`, `toHttpStatus` | Klasifikasi untuk pemanggil dan transport |
| `getErrorName`, `getDefaultMessage` | Nama yang stabil dan deskripsi cadangan |

Paket ini tidak memiliki dependensi runtime. Paket ini lebih dari sekadar kumpulan konstanta numerik: definisi layanan, bentuk paket, dan hierarki error juga digunakan bersama. Periksa [indeks API](./api-index.mdx) untuk ekspor yang tepat di pohon sumber saat ini.

Paket yang kompatibel tidak membuktikan autentikasi atau memvalidasi payload bisnis. Pertahankan kekhawatiran tersebut pada batas yang telah didokumentasikan. Jangan menetapkan arti privat pada kode operasi yang sudah ada; kedua pihak harus menyetujui setiap ekstensi protokol.

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| Ekspor | Tanggung jawab |
| --- | --- |
| `HttpCacheManager` | Mekanisme cache HTTP bersama |
| `RetryManager` | Perilaku percobaan ulang dan circuit-breaker |
| `QueryBuilder` | Konfigurasi kueri |
| `ConfigurableProxy` | Konfigurasi permintaan fluent di sekitar eksekutor |
| `IHttpRequestExecutor` | Kontrak adapter untuk mengeksekusi permintaan yang telah dikonfigurasi |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | Tipe permintaan yang digunakan bersama oleh adapter |
| `HttpCoreLogger` | Kontrak logging minimal |

Tipe pendamping mencakup `CacheOptions`, `CacheStats`, `RetryOptions`, `RetryStats`, `CircuitBreakerOptions`, dan `QueryOptions`. Titik masuk ini tidak mengekspor `RequestBatcher`.

Utamakan [antarmuka HTTP klien browser](../frontend/netron/browser.md) kecuali Anda sedang mengimplementasikan eksekutor. Tentukan kepemilikan untuk pembatalan validasi cache, pembatalan permintaan, dan pembuangan resource. Lakukan percobaan ulang permintaan yang menimbulkan efek samping hanya jika kontrak idempotensi operasi tersebut mengizinkannya.

## Tingkatkan server dan klien secara terencana {#upgrade-server-and-client-deliberately}

Sematkan dependensi aplikasi dan pertahankan lockfile. Kompilasi terhadap kontrak yang dimaksud, lalu uji panggilan nyata dan perjalanan bolak-balik error. Klien yang sudah di-deploy tidak memperoleh kontrak baru saat server dibangun ulang. Lihat [kompatibilitas](./compatibility.md) dan [serialisasi](../titan/netron/serialization.md).

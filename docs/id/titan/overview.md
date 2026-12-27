---
sidebar_position: 1
id: "id/titan/overview"
slug: "/id/docs/titan/overview"
title: "Kerangka Kerja Titan"
description: "Kerangka kerja backend TypeScript yang dapat dikomposisi — DI, siklus hidup, validasi, dan lapisan RPC yang agnostik terhadap transpor."
locale: "id"
canonicalId: "titan/overview"
canonicalSha256: "cc075064c446fd88"
---

# Kerangka Kerja Titan {#titan-framework}

Titan adalah **kerangka kerja backend**. Titan berjalan di dalam aplikasi Node.js Anda
dan dapat dijalankan langsung dengan `node dist/main.js`. Instal dependensi
runtime-nya serta sediakan konfigurasi dan infrastruktur yang dibutuhkan oleh
modul-modul pilihan Anda. Deployment produksi juga memerlukan prosedur kesiapan,
keamanan, migrasi data, dan pemulihan milik aplikasi itu sendiri; lihat
[kesiapan produksi](../deployment/production-readiness.md).

> **Titan bersifat mandiri.** [Omnitron](../omnitron/overview.md)
> adalah lapisan opsional (opt-in) terpisah di atasnya — berguna untuk armada multi-aplikasi,
> konsol web, provisi infrastruktur deklaratif, dan server MCP untuk agen
> AI. Untuk satu layanan backend saja, Anda tidak memerlukannya. Lihat
> [Titan vs Omnitron](../foundations/titan-vs-omnitron.md) untuk
> batasan tepatnya.

Titan dirancang sengaja ramping pada intinya dan luas pada permukaannya —
sebuah kernel aplikasi yang terfokus ditambah katalog modul opt-in
yang lengkap.

## Apa itu Titan {#what-titan-is}

Sebuah kerangka kerja backend memberi Anda empat hal yang jika tidak ada, harus Anda bangun sendiri:

1. **Cara mendeklarasikan struktur** — layanan apa saja yang ada, bagaimana mereka saling
   bergantung, serta kapan mereka dimulai dan dihentikan.
2. **Cara mengeksposnya** — melalui jaringan, di balik autentikasi,
   dengan observabilitas bawaan.
3. **Cara mengoperasikannya** — konfigurasi, logging, pemeriksaan kesehatan, metrik,
   trace, dan pekerjaan terjadwal.
4. **Cara memulihkannya** — error bertipe, graceful shutdown, percobaan ulang (retry),
   circuit breaker, dan lock.

Titan menyediakan keempatnya dengan inti yang sengaja dibuat minimal (`Application`,
`Container`, `Lifecycle`) serta pustaka modul yang dapat dikomposisi menjadi
runtime yang benar-benar Anda inginkan.

## Apa yang bukan Titan {#what-titan-is-not}

- **Bukan runtime "serba ada".** Modul-modulnya adalah paket workspace yang dapat
  diinstal secara terpisah. Anda dapat menjalankan aplikasi Titan hanya dengan salah satunya.
- **Bukan tanpa opini.** Titan memiliki pendekatan tegas mengenai kejelasan eksplisit:
  provider yang dideklarasikan dan kepemilikan siklus hidup yang eksplisit. Konteks permintaan
  menggunakan AsyncLocalStorage di bagian yang diperlukan oleh API transpor dan autentikasi.
- **Bukan API dekorator yang dapat dipertukarkan begitu saja.** Nexus menyediakan injeksi
  dependensi Titan; Titan dan Netron mendefinisikan kontrak modul, siklus hidup, dan layanannya
  masing-masing. Periksa batasan tersebut saat memigrasikan aplikasi yang sudah ada.
  [Panduan migrasi NestJS](./migrations/from-nestjs.md) memetakan API-API tersebut;
  kemiripan tidak berarti berasal dari desain yang sama. Lihat
  [kompatibilitas](../reference/compatibility.md) untuk dukungan runtime.

## Model mental {#the-mental-model}

```mermaid
flowchart TB
  subgraph App["Application (kernel)"]
    Bootstrap[Bootstrap]
    Container[Nexus DI Container]
    Lifecycle[Lifecycle State Machine]
    Events[Application Event Bus]
  end

  subgraph Modules["Your modules + ecosystem modules"]
    UserMod[User Modules]
    Auth[titan-auth]
    DB[titan-database]
    Cache[titan-cache]
    Etc[…]
  end

  subgraph Netron["Netron RPC Plane"]
    Services[Your @Service classes]
    Transports[HTTP / WS / TCP / Unix]
    Auth2[Authn + Authz]
    Middleware[Middleware Stack]
  end

  Bootstrap --> Container
  Container --> Modules
  Container --> Services
  Lifecycle --> Modules
  Modules --> Container
  Services --> Transports
  Auth2 --> Middleware
  Middleware --> Services
```

Kernel Application memiliki container, siklus hidup (lifecycle), dan event
bus. Modul mendaftarkan provider ke dalam container. Layanan (service) adalah
provider yang juga mendaftarkan dirinya ke Netron. Netron mengeksposnya melalui
berbagai transpor. Middleware membungkus setiap pemanggilan.

Sesederhana itu. Segala hal lainnya — modul ekosistem opsional, dekorator
validasi, helper ketahanan (resilience) — dibangun di atas keempat primitif
tersebut.

## Apa yang dibahas di bagian ini {#what-this-section-covers}

Ini adalah bagian referensi untuk Titan itu sendiri. Isinya padat, teknis,
dan mengasumsikan Anda telah membaca
[pengantar](../intro.md) serta mencoba
[panduan mulai cepat](../getting-started/quickstart.md).

| Area                                                          | Kapan membacanya                                       |
| ------------------------------------------------------------- | ------------------------------------------------------ |
| [Konsep](./concepts/design-principles.md)                     | Sebelum merancang sistem baru berbasis Titan           |
| [Aplikasi](./application/bootstrap.md)                        | Saat Anda memulai, menghentikan, atau mengawasi aplikasi |
| [Modul](./modules-system/defining-modules.md)                 | Saat Anda menata layanan menjadi unit yang dapat digunakan ulang |
| [Injeksi Dependensi](./di/overview.md)                        | Saat Anda perlu mengontrol cara komponen dikonstruksi  |
| [Dekorator](./decorators/index.md)                            | Referensi untuk setiap dekorator bawaan kerangka kerja |
| [Validasi](./validation/overview.md)                          | Saat input melintasi batas kepercayaan (trust boundary) |
| [Error](./errors/overview.md)                                 | Saat Anda memerlukan kegagalan bertipe dan terklasifikasi |
| [Netron RPC](./netron.md)                                     | Saat Anda mengekspos layanan melalui jaringan          |
| [Konfigurasi](./configuration/overview.md)                   | Saat runtime perlu membaca pengaturan                  |
| [Logging](./logging/overview.md)                              | Saat Anda memerlukan log terstruktur yang sadar konteks |
| [Tracing](./tracing.md)                                       | Saat Anda mengkorelasikan pekerjaan lintas layanan     |
| [Ketahanan](./resilience/overview.md)                         | Saat Anda melindungi sistem dari kegagalan parsial     |
| [Pengujian](./testing/overview.md)                            | Saat Anda menulis pengujian yang cepat dan deterministik |
| [Praktik Terbaik](./best-practices/structuring-services.md)   | Saat Anda ingin tim menyepakati konvensi yang sama     |
| [Katalog Modul](./modules/index.mdx)                          | Modul publik dan integrasinya                          |

## Pembuatan versi dan batasan publik {#versioning-and-public-boundaries}

Titan masih berada pada tahap pra-1.0. Gunakan titik masuk paket yang dideklarasikan,
sematkan (pin) versi, dan verifikasi pembaruan terhadap kontrak yang dikonsumsi
oleh aplikasi Anda. Rilis minor dapat mengubah kontrak publik. Lihat [kompatibilitas](../reference/compatibility.md).

[Indeks API](../reference/api-index.mdx) menurunkan jalur impor dari manifes
paket dan simbol dari ekspor TypeScript. Berkas sumber yang tidak dapat
dijangkau melalui titik masuk tersebut merupakan detail implementasi. Anotasi
sumber saja tidak menjadikan impor mendalam (deep import) secara sembarang didukung.

Baca selanjutnya: [Prinsip Desain](./concepts/design-principles.md).

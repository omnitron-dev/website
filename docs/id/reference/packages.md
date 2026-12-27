---
sidebar_position: 1
id: "id/reference/packages"
slug: "/id/docs/reference/packages"
title: "Indeks Paket"
description: "Setiap paket yang dirilis dari monorepo, dikelompokkan berdasarkan perannya."
locale: "id"
canonicalId: "reference/packages"
canonicalSha256: "eafa5abed6233a4a"
---

# Indeks Paket {#package-index}

Paket-paket ini berasal dari [registri privat Omnitron](../getting-started/package-registry.md). Konfigurasikan proyek Anda dan periksa akses baca sebelum menjalankan perintah instalasi.

Pilih paket sesuai dengan bagian sistem yang sedang Anda bangun. [Indeks API](./api-index.mdx) mencantumkan titik masuk publik dan deklarasi simbol pada commit yang terindeks. Untuk SDK sumber atau aplikasi dengan versi campuran, periksa [panduan kompatibilitas](./compatibility.md) dan [batasan komposisi](../foundations/composition.md).

## Sisi Server / Backend {#server-side--backend}

### Framework inti {#core-framework}

| Paket | Fungsi | Wajib? |
| ------- | ---- | :-------: |
| [`@omnitron-dev/titan`](../titan/overview.md) | Framework backend — DI, modul, siklus hidup, **Netron sisi server dengan keempat transport (HTTP/WS/TCP/Unix) bawaan**, validasi, error | ✓ |

`@omnitron-dev/titan` bersifat **mandiri (self-sufficient)**. Netron sisi
server — termasuk semua transport — disertakan di dalamnya sebagai ekspor
subpath (`@omnitron-dev/titan/netron`,
`@omnitron-dev/titan/netron/transport/{http,websocket,tcp,unix}`).
Tidak diperlukan paket tambahan untuk server.

### Modul backend (opt-in) {#backend-modules-opt-in}

Paket yang dapat diinstal secara terpisah dari rilis workspace yang sama. Instal peer
yang dideklarasikan dan driver opsional untuk backend yang dipilih; jangan menyimpulkan
kompatibilitas versi secara independen dari batas paket.

| Paket | Tujuan |
| ------- | ------- |
| [`@omnitron-dev/titan-auth`](../titan/modules/auth.mdx) | Autentikasi JWT (HS256 / RS256 / ES256, JWKS, cache token) |
| [`@omnitron-dev/titan-cache`](../titan/modules/cache.mdx) | LRU/LFU dan adaptor L2 opsional yang disediakan pemanggil |
| [`@omnitron-dev/titan-database`](../titan/modules/database.mdx) | Kysely + migrasi + plugin RLS |
| [`@omnitron-dev/titan-discovery`](../titan/modules/discovery.mdx) | Penemuan layanan (service discovery) berbasis Redis + heartbeat |
| [`@omnitron-dev/titan-events`](../titan/modules/events.mdx) | Event bus dalam proses beserta riwayat |
| [`@omnitron-dev/titan-health`](../titan/modules/health.mdx) | Probe kesehatan + kesiapan (format k8s) |
| [`@omnitron-dev/titan-lock`](../titan/modules/lock.mdx) | Kunci Redis terdistribusi (skrip Lua, kepemilikan UUID) |
| [`@omnitron-dev/titan-lumen`](../lumen/overview.md) | Layanan dokumen yang di-host di Titan, pemfilteran akses, penyuntingan langsung, dan adaptor MCP |
| [`@omnitron-dev/titan-mailer`](../titan/modules/mailer.mdx) | Layanan SMTP, templat, dan worker outbox SQL persisten opsional |
| [`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx) | Counter / gauge / histogram native dan penyimpanan time-series; ekspor teks opsional |
| [`@omnitron-dev/titan-notifications`](../titan/modules/notifications.mdx) | Pengiriman multi-kanal + DLQ + perpesanan rotif |
| [`@omnitron-dev/titan-pm`](../titan/modules/pm.mdx) | Manajer proses / worker pool / penskalaan otomatis (autoscaling) |
| [`@omnitron-dev/titan-ratelimit`](../titan/modules/ratelimit.mdx) | Token-bucket / sliding-window / fixed-window |
| [`@omnitron-dev/titan-redis`](../titan/modules/redis.mdx) | Klien Redis (cluster, sentinel, instans bernama) |
| [`@omnitron-dev/titan-storage`](../titan/modules/storage.md) | Adaptor objek lokal dan S3 |
| [`@omnitron-dev/titan-scheduler`](../titan/modules/scheduler.mdx) | Cron / interval / timeout dengan persistensi |
| [`@omnitron-dev/titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) | Telemetri store-and-forward (didukung WAL) |

## Sisi Browser / Frontend {#browser-side--frontend}

| Paket | Framework | Diperlukan saat |
| ------- | --------- | ------------- |
| [`@omnitron-dev/netron-browser`](../frontend/netron/browser.md) | **Agnostik terhadap framework** — vanilla JS, Vue, Svelte, Solid, Angular, Lit, React, Web Workers | Anda membangun klien browser yang memanggil backend Titan |
| [`@omnitron-dev/netron-react`](../frontend/netron/react.md) | **Khusus React** — lapisan opsional di atas netron-browser | Frontend Anda menggunakan React |
| [`@omnitron-dev/prism`](../frontend/prism/index.md) | **Khusus React** — sistem desain MUI v9 | Frontend Anda menggunakan React dan Anda menginginkan komponen siap pakai |

**Matriks penggunaan:**

| Stack frontend | Instal |
| -------------- | ------- |
| Vanilla JS / TypeScript | Hanya `netron-browser` |
| Vue 3 | Hanya `netron-browser` (bungkus dalam `reactive`/`ref`) |
| Svelte | Hanya `netron-browser` (bungkus dalam store) |
| Solid | Hanya `netron-browser` (bungkus dalam signal) |
| Angular | Hanya `netron-browser` (bungkus dalam service / RxJS) |
| Lit | Hanya `netron-browser` |
| React 19 (Prism) | `netron-browser` + `netron-react` (+ opsional `prism`) |
| Web Worker | Hanya `netron-browser` |

## Supervisor (opt-in) {#supervisor-opt-in}

| Paket | Fungsi |
| ------- | ---- |
| [`@omnitron-dev/omnitron`](../omnitron/overview.md) | Supervisor aplikasi + CLI + konsol web + server MCP. Opsional. Lihat [Titan vs Omnitron](../foundations/titan-vs-omnitron.md). |

## Utilitas bersama (agnostik terhadap framework) {#shared-utilities-framework-agnostic}

Paket-paket terfokus. Digunakan secara internal oleh semua paket di
atas; dapat digunakan kembali dalam proyek non-Omnitron.

| Paket | Tujuan |
| ------- | ------- |
| [`@omnitron-dev/access`](../auth/access-policy.md) | Peran tanpa dependensi, katalog izin, dan pemeriksaan terkompilasi |
| [`@omnitron-dev/common`](../utilities/common.md) | Predikat tipe, helper promise, utilitas objek, struktur data |
| [`@omnitron-dev/cuid`](../utilities/cuid.md) | ID unik tahan tabrakan dan aman untuk URL |
| [`@omnitron-dev/eventemitter`](../utilities/eventemitter.md) | Event emitter asinkron dengan eksekusi paralel/serial/reduce |
| [`@omnitron-dev/msgpack`](../utilities/msgpack.md) | MessagePack yang dapat diperluas dengan tipe JS native (Date, Map, Set, BigInt, Error) |
| [`@omnitron-dev/kb`](../utilities/kb.md) | Framework basis pengetahuan (mendukung `omnitron kb mcp`) |
| [`@omnitron-dev/testing`](../testing/testing-package.md) | Utilitas pengujian lintas-runtime (Node + Bun + Deno) |

### Internal bersama {#shared-internals}

Ada dua paket lagi yang tersedia dan dipublikasikan, tetapi Anda tidak perlu
menginstal keduanya: `titan` dan `netron-browser` sama-sama bergantung pada keduanya,
dan itulah intinya — masing-masing merupakan satu definisi tunggal yang sebelumnya
berupa sepasang salinan yang perlahan tidak sinkron di kedua sisi jaringan.

| Paket | Tujuan |
| ------- | ------- |
| [`@omnitron-dev/netron-protocol`](./protocol.md) | Paket jaringan (wire packets), definisi layanan, pengenal, dan hierarki error bersama. Tanpa dependensi |
| [`@omnitron-dev/netron-http-core`](./protocol.md) | Primitif HTTP netral-lingkungan — manajer cache, manajer retry, pembuat kueri, proxy permintaan yang dapat dikonfigurasi |

Versinya bergerak mengikuti paket yang menggunakannya; sematkan (pin)
versi paket pengguna tersebut, bukan paket-paket ini.

Lihat [Protokol dan primitif HTTP](./protocol.md) untuk paket-paket ini dan
[Indeks API](./api-index.mdx) untuk seluruh titik masuk yang dideklarasikan.

## Lisensi {#license}

MIT untuk setiap paket.

## Matriks instalasi {#install-matrices}

### Hanya layanan backend {#backend-service-only}

```bash
pnpm add @omnitron-dev/titan
# + any titan-* modules you need
```

### Backend + klien browser (framework apa pun) {#backend--browser-client-any-framework}

```bash
# Backend (server Netron + 4 transports already inside):
pnpm add @omnitron-dev/titan

# Browser (works with any framework):
pnpm add @omnitron-dev/netron-browser
```

### Backend + frontend React {#backend--react-frontend}

```bash
# Backend:
pnpm add @omnitron-dev/titan

# React frontend:
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react @omnitron-dev/prism
```

### Platform lengkap yang disupervisi Omnitron {#full-omnitron-supervised-platform}

```bash
pnpm add @omnitron-dev/titan
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react
pnpm add -D @omnitron-dev/omnitron
```

## Lihat juga {#see-also}

- [Instalasi](../getting-started/installation.md) — jalur instalasi mendetail + impor subpath
- [Titan vs Omnitron](../foundations/titan-vs-omnitron.md) — apa yang berjalan tanpa Omnitron
- [Arsitektur](../foundations/architecture.md) — bagaimana lapisan-lapisan tersusun
- [Perbandingan](../comparison.md) — dibandingkan stack alternatif

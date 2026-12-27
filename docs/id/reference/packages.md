---
sidebar_position: 1
id: "id/reference/packages"
slug: "/id/docs/reference/packages"
title: "Indeks Paket"
description: "Setiap paket yang dirilis dari monorepo, dikelompokkan berdasarkan peran."
locale: "id"
canonicalId: "reference/packages"
canonicalSha256: "cfeb2585dcc0a3a6"
---

# Indeks Paket {#package-index}

Paket-paket ini berasal dari [registri privat Omnitron](../getting-started/package-registry.md). Konfigurasikan proyek Anda dan periksa akses baca sebelum menjalankan perintah instalasi.

Pilih paket sesuai bagian sistem yang sedang Anda bangun. [Indeks API](./api-index.mdx) mencantumkan titik masuk publik dan deklarasi simbol pada komit yang terindeks. Untuk SDK sumber atau aplikasi dengan versi campuran, periksa [panduan kompatibilitas](./compatibility.md) dan [batasan komposisi](../foundations/composition.md).

## Sisi Server / Backend {#server-side--backend}

### Kerangka kerja inti {#core-framework}

| Paket | Deskripsi | Wajib? |
| ----- | --------- | :----: |
| [`@omnitron-dev/titan`](../titan/overview.md) | Kerangka kerja backend — DI, modul, siklus hidup, **Netron sisi server dengan keempat transpor (HTTP/WS/TCP/Unix) bawaan**, validasi, galat | ✓ |

`@omnitron-dev/titan` bersifat **mandiri**. Netron sisi server — termasuk setiap transpor — sudah tersedia di dalamnya sebagai ekspor subjalur (`@omnitron-dev/titan/netron`, `@omnitron-dev/titan/netron/transport/{http,websocket,tcp,unix}`). Tidak ada paket tambahan yang diperlukan untuk server.

### Modul backend (opsional) {#backend-modules-opt-in}

Paket yang dapat diinstal secara terpisah dari rilis workspace yang sama. Instal dependensi peer yang dideklarasikan dan driver opsional untuk backend yang dipilih; jangan menyimpulkan kompatibilitas versi yang independen dari batasan paket.

| Paket | Tujuan |
| ----- | ------ |
| [`@omnitron-dev/titan-auth`](../titan/modules/auth.mdx) | Autentikasi JWT (HS256 / RS256 / ES256, JWKS, cache token) |
| [`@omnitron-dev/titan-cache`](../titan/modules/cache.mdx) | LRU/LFU dan adaptor L2 opsional yang disediakan oleh pemanggil |
| [`@omnitron-dev/titan-database`](../titan/modules/database.mdx) | Kysely + migrasi + plugin RLS |
| [`@omnitron-dev/titan-discovery`](../titan/modules/discovery.mdx) | Penemuan layanan berbasis Redis + heartbeat |
| [`@omnitron-dev/titan-events`](../titan/modules/events.mdx) | Bus peristiwa dalam proses beserta riwayat |
| [`@omnitron-dev/titan-health`](../titan/modules/health.mdx) | Pemeriksaan kesehatan + kesiapan (bergaya k8s) |
| [`@omnitron-dev/titan-lock`](../titan/modules/lock.mdx) | Kunci Redis terdistribusi (skrip Lua, kepemilikan UUID) |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Layanan dokumen yang di-host Titan, pemfilteran akses, penyuntingan langsung, dan adaptor MCP |
| [`@omnitron-dev/titan-mailer`](../titan/modules/mailer.mdx) | Layanan SMTP, templat, dan worker outbox SQL tahan lama yang opsional |
| [`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx) | Penghitung / pengukur / histogram bawaan dan penyimpanan deret waktu; ekspor teks opsional |
| [`@omnitron-dev/titan-notifications`](../titan/modules/notifications.mdx) | Pengiriman multi-kanal + DLQ + perpesanan rotif |
| [`@omnitron-dev/titan-pm`](../titan/modules/pm.mdx) | Manajer proses / pool worker / penskalaan otomatis |
| [`@omnitron-dev/titan-ratelimit`](../titan/modules/ratelimit.mdx) | Token-bucket / sliding-window / fixed-window |
| [`@omnitron-dev/titan-redis`](../titan/modules/redis.mdx) | Klien Redis (kluster, sentinel, instans bernama) |
| [`@omnitron-dev/titan-storage`](../titan/modules/storage.md) | Adaptor objek lokal dan S3 |
| [`@omnitron-dev/titan-scheduler`](../titan/modules/scheduler.mdx) | Cron / interval / batas waktu dengan persistensi |
| [`@omnitron-dev/titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) | Telemetri simpan-dan-teruskan (berbasis WAL) |

## Sisi Peramban / Frontend {#browser-side--frontend}

| Paket | Kerangka Kerja | Diperlukan saat |
| ----- | -------------- | --------------- |
| [`@omnitron-dev/netron-browser`](../frontend/netron/browser.md) | **Agnostik kerangka kerja** — vanilla JS, Vue, Svelte, Solid, Angular, Lit, React, Web Workers | Anda membangun klien peramban yang memanggil backend Titan |
| [`@omnitron-dev/netron-react`](../frontend/netron/react.md) | **Khusus React** — lapisan opsional di atas netron-browser | Frontend Anda menggunakan React |
| [`@omnitron-dev/prism`](../frontend/prism/index.md) | **Khusus React** — sistem desain MUI v9 | Frontend Anda menggunakan React dan Anda menginginkan komponen siap pakai |

**Matriks penggunaan:**

| Stack frontend | Instal |
| -------------- | ------ |
| Vanilla JS / TypeScript | `netron-browser` saja |
| Vue 3 | `netron-browser` saja (bungkus dalam `reactive`/`ref`) |
| Svelte | `netron-browser` saja (bungkus dalam store) |
| Solid | `netron-browser` saja (bungkus dalam signal) |
| Angular | `netron-browser` saja (bungkus dalam service / RxJS) |
| Lit | `netron-browser` saja |
| React 19 (Prism) | `netron-browser` + `netron-react` (+ `prism` opsional) |
| Web Worker | `netron-browser` saja |

## Dokumentasi dan publikasi (Lumen) {#documentation-and-publishing-lumen}

| Paket | Peran |
| ----- | ----- |
| [`@omnitron-dev/lumen`](../lumen/overview.md) | Kompilator dokumentasi statis, grafik korpus, gerbang verifikasi, pencarian Pagefind, dan CLI |
| [`@omnitron-dev/lumen-ast`](../lumen/authoring.md) | Parser Markdown/PDX, AST bertipe, transformasi HTML/Markdown/Typst, penyorotan sintaks, diagram, dan kontrak MCP |
| [`@omnitron-dev/lumen-ui`](../lumen/this-site.md) | Tata letak dokumentasi, dialog pencarian terlokalisasi, dan runtime hidrasi island selektif |
| [`@omnitron-dev/lumen-migrate`](../lumen/this-site.md) | Migrasi konten Docusaurus dan perbandingan kontrak rute/jangkar |

## Supervisor (opsional) {#supervisor-opt-in}

| Paket | Deskripsi |
| ----- | --------- |
| [`@omnitron-dev/omnitron`](../omnitron/overview.md) | Supervisor aplikasi + CLI + konsol web + server MCP. Opsional. Lihat [Titan vs Omnitron](../foundations/titan-vs-omnitron.md). |

## Utilitas bersama (agnostik kerangka kerja) {#shared-utilities-framework-agnostic}

Paket-paket terfokus. Digunakan secara internal oleh semua komponen di atas; dapat digunakan kembali di proyek non-Omnitron.

| Paket | Tujuan |
| ----- | ------ |
| [`@omnitron-dev/access`](../auth/access-policy.md) | Peran bebas dependensi, katalog izin, dan pemeriksaan terkompilasi |
| [`@omnitron-dev/common`](../utilities/common.md) | Predikat tipe, pembantu promise, perkakas objek, struktur data |
| [`@omnitron-dev/cuid`](../utilities/cuid.md) | ID unik yang aman untuk URL dan tahan tabrakan |
| [`@omnitron-dev/eventemitter`](../utilities/eventemitter.md) | Event emitter asinkron dengan paralel/serial/reduce |
| [`@omnitron-dev/msgpack`](../utilities/msgpack.md) | MessagePack yang dapat diperluas dengan tipe JS bawaan (Date, Map, Set, BigInt, Error) |
| [`@omnitron-dev/kb`](../utilities/kb.md) | Kerangka kerja basis pengetahuan (mendukung `omnitron kb mcp`) |
| [`@omnitron-dev/testing`](../testing/testing-package.md) | Utilitas pengujian lintas-runtime (Node + Bun + Deno) |

### Internal bersama {#shared-internals}

Ada dua paket lagi yang tersedia dan dipublikasikan, tetapi Anda tidak perlu menginstal keduanya: `titan` dan `netron-browser` sama-sama bergantung pada paket tersebut, dan itulah intinya — masing-masing merupakan satu definisi tunggal yang sebelumnya berupa sepasang salinan yang sering menyimpang di kedua sisi jaringan.

| Paket | Tujuan |
| ----- | ------ |
| [`@omnitron-dev/netron-protocol`](./protocol.md) | Paket jaringan, definisi layanan, pengidentifikasi, dan hierarki galat bersama. Bebas dependensi |
| [`@omnitron-dev/netron-http-core`](./protocol.md) | Primitif HTTP yang netral lingkungan — manajer cache, manajer percobaan ulang, pembangun kueri, proksi permintaan yang dapat dikonfigurasi |

Versinya bergerak mengikuti paket yang menggunakannya; sematkan versi paket pengguna tersebut, bukan paket ini.

Lihat [Protokol dan primitif HTTP](./protocol.md) untuk paket-paket ini dan [Indeks API](./api-index.mdx) untuk semua titik masuk yang dideklarasikan.

## Lisensi {#license}

MIT untuk setiap paket.

## Matriks instalasi {#install-matrices}

### Layanan backend saja {#backend-service-only}

```bash
pnpm add @omnitron-dev/titan
# + any titan-* modules you need
```

### Backend + klien peramban (kerangka kerja apa pun) {#backend--browser-client-any-framework}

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

### Platform lengkap yang diawasi Omnitron {#full-omnitron-supervised-platform}

```bash
pnpm add @omnitron-dev/titan
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react
pnpm add -D @omnitron-dev/omnitron
```

## Lihat juga {#see-also}

- [Instalasi](../getting-started/installation.md) — jalur instalasi terperinci + impor subjalur
- [Titan vs Omnitron](../foundations/titan-vs-omnitron.md) — apa saja yang berjalan tanpa Omnitron
- [Arsitektur](../foundations/architecture.md) — bagaimana lapisan-lapisan disusun
- [Perbandingan](../comparison.md) — dibandingkan dengan stack alternatif

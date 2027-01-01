---
sidebar_position: 1
id: "id/reference/packages"
slug: "/id/docs/reference/packages"
title: "Indeks Paket"
description: "Setiap paket yang dirilis dari monorepo, dikelompokkan berdasarkan peran."
locale: "id"
canonicalId: "reference/packages"
canonicalSha256: "250b2f53b434bb82"
---

# Indeks Paket {#package-index}

Paket-paket ini berasal dari [registri privat Omnitron](../getting-started/package-registry.md). Konfigurasikan proyek Anda dan periksa akses baca sebelum menjalankan perintah instalasi.

Pilih paket berdasarkan bagian sistem yang sedang Anda bangun. [Indeks API](./api-index.mdx) mencantumkan titik masuk publik dan deklarasi simbol pada commit yang terindeks. Untuk SDK sumber atau aplikasi dengan versi campuran, periksa [panduan kompatibilitas](./compatibility.md) dan [batasan komposisi](../foundations/composition.md).

## Sisi server / Backend {#server-side--backend}

### Kerangka kerja inti {#core-framework}

| Paket | Deskripsi | Wajib? |
| ----- | --------- | :----: |
| [`@omnitron-dev/titan`](../titan/overview.md) | Kerangka kerja backend — DI, modul, siklus hidup, **Netron sisi server dengan keempat transport (HTTP/WS/TCP/Unix) bawaan**, validasi, error | ✓ |

`@omnitron-dev/titan` bersifat **mandiri (self-sufficient)**. Netron sisi server — termasuk setiap transport — tersedia di dalamnya sebagai ekspor subjalur (`@omnitron-dev/titan/netron`, `@omnitron-dev/titan/netron/transport/{http,websocket,tcp,unix}`). Tidak diperlukan paket tambahan untuk server.

### Modul backend (opsional) {#backend-modules-opt-in}

Paket yang dapat diinstal secara terpisah dari rilis workspace yang sama. Instal peer dependency yang dideklarasikan dan driver opsional untuk backend yang dipilih; jangan menyimpulkan kompatibilitas versi yang independen dari batasan paket.

| Paket | Tujuan |
| ----- | ------ |
| [`@omnitron-dev/titan-auth`](../titan/modules/auth.mdx) | Autentikasi JWT/JWKS (HS256 / RS256 / ES256), preset shared-session, session-authority dan `service-token`, transport token cookie/bearer serta pemulihan owner |
| [`@omnitron-dev/titan-cache`](../titan/modules/cache.mdx) | LRU/LFU dan adaptor L2 opsional yang disediakan pemanggil |
| [`@omnitron-dev/titan-database`](../titan/modules/database.mdx) | Kysely + migrasi + plugin RLS |
| [`@omnitron-dev/titan-discovery`](../titan/modules/discovery.mdx) | Penemuan layanan berbasis Redis + heartbeat |
| [`@omnitron-dev/titan-events`](../titan/modules/events.mdx) | Bus event dalam proses dengan riwayat |
| [`@omnitron-dev/titan-health`](../titan/modules/health.mdx) | Pemeriksaan health + readiness (berpola k8s) |
| [`@omnitron-dev/titan-lock`](../titan/modules/lock.mdx) | Kunci terdistribusi Redis (skrip Lua, kepemilikan UUID) |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Layanan dokumen yang di-host Titan, pemfilteran akses, penyuntingan langsung, dan adaptor MCP |
| [`@omnitron-dev/titan-mailer`](../titan/modules/mailer.mdx) | Layanan SMTP, templat, dan worker SQL outbox tahan lama opsional |
| [`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx) | Counter / gauge / histogram native dan penyimpanan deret waktu; ekspor teks opsional |
| [`@omnitron-dev/titan-notifications`](../titan/modules/notifications.mdx) | Pengiriman multi-kanal + DLQ + perpesanan rotif |
| [`@omnitron-dev/titan-pm`](../titan/modules/pm.mdx) | Manajer proses / pool worker / penskalaan otomatis |
| [`@omnitron-dev/titan-ratelimit`](../titan/modules/ratelimit.mdx) | Token-bucket / sliding-window / fixed-window |
| [`@omnitron-dev/titan-redis`](../titan/modules/redis.mdx) | Klien Redis (kluster, sentinel, instance bernama) |
| [`@omnitron-dev/titan-storage`](../titan/modules/storage.md) | Adaptor objek lokal dan S3 |
| [`@omnitron-dev/titan-scheduler`](../titan/modules/scheduler.mdx) | Cron / interval / timeout dengan persistensi |
| [`@omnitron-dev/titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) | Telemetri store-and-forward (berbasis WAL) |

## Sisi browser / Frontend {#browser-side--frontend}

| Paket | Kerangka kerja | Diperlukan saat |
| ----- | -------------- | --------------- |
| [`@omnitron-dev/netron-browser`](../frontend/netron/browser.md) | **Independen terhadap kerangka kerja** — vanilla JS, Vue, Svelte, Solid, Angular, Lit, React, Web Workers | Anda membangun klien browser yang memanggil backend Titan |
| [`@omnitron-dev/netron-react`](../frontend/netron/react.md) | **Khusus React** — lapisan opsional di atas netron-browser | Frontend Anda menggunakan React |
| [`@omnitron-dev/prism`](../frontend/prism/index.md) | **Khusus React** — sistem desain MUI v9 | Frontend Anda menggunakan React dan Anda menginginkan komponen siap pakai |

**Matriks penggunaan:**

| Stack frontend | Instal |
| -------------- | ------ |
| Vanilla JS / TypeScript | Hanya `netron-browser` |
| Vue 3 | Hanya `netron-browser` (bungkus dalam `reactive`/`ref`) |
| Svelte | Hanya `netron-browser` (bungkus dalam stores) |
| Solid | Hanya `netron-browser` (bungkus dalam signals) |
| Angular | Hanya `netron-browser` (bungkus dalam services / RxJS) |
| Lit | Hanya `netron-browser` |
| React 19 (Prism) | `netron-browser` + `netron-react` (+ opsional `prism`) |
| Web Worker | Hanya `netron-browser` |

## Dokumentasi dan penerbitan (Lumen) {#documentation-and-publishing-lumen}

| Paket | Peran |
| ----- | ----- |
| [`@omnitron-dev/lumen`](../lumen/overview.md) | Kompilator dokumentasi statis, graf korpus, gerbang verifikasi, pencarian Pagefind, dan CLI |
| [`@omnitron-dev/lumen-ast`](../lumen/authoring.md) | Parser Markdown/PDX, AST bertipe, transformasi HTML/Markdown/Typst, penyorotan sintaks, diagram, dan kontrak MCP |
| [`@omnitron-dev/lumen-ui`](../lumen/this-site.md) | Tata letak dokumentasi, dialog pencarian terlokalisasi, dan runtime hidrasi island selektif |
| [`@omnitron-dev/lumen-migrate`](../lumen/this-site.md#layout-search-and-migration-packages) | Migrasi konten Docusaurus dan perbandingan kontrak rute/jangkar |

## Supervisor (opsional) {#supervisor-opt-in}

| Paket | Deskripsi |
| ----- | --------- |
| [`@omnitron-dev/omnitron`](../omnitron/overview.md) | Supervisor aplikasi + CLI + konsol web + server MCP. Opsional. Lihat [Titan vs Omnitron](../foundations/titan-vs-omnitron.md). |

## Utilitas bersama (independen terhadap kerangka kerja) {#shared-utilities-framework-agnostic}

Paket-paket terfokus. Digunakan secara internal oleh seluruh paket di atas; dapat digunakan kembali dalam proyek non-Omnitron.

| Paket | Tujuan |
| ----- | ------ |
| [`@omnitron-dev/access`](../auth/access-policy.md) | Peran tanpa dependensi, katalog izin, dan pemeriksaan terkompilasi |
| [`@omnitron-dev/common`](../utilities/common.md) | Predikat tipe, helper promise, utilitas objek, struktur data |
| [`@omnitron-dev/cuid`](../utilities/cuid.md) | ID unik yang aman untuk URL dan tahan kolisi |
| [`@omnitron-dev/eventemitter`](../utilities/eventemitter.md) | Event emitter asinkron dengan paralel/serial/reduce |
| [`@omnitron-dev/msgpack`](../utilities/msgpack.md) | MessagePack yang dapat diperluas dengan tipe JS native (Date, Map, Set, BigInt, Error) |
| [`@omnitron-dev/kb`](../utilities/kb.md) | Kerangka kerja basis pengetahuan (mendukung `omnitron kb mcp`) |
| [`@omnitron-dev/testing`](../testing/testing-package.md) | Utilitas pengujian lintas runtime (Node + Bun + Deno) |

### Internal bersama {#shared-internals}

Dua paket lainnya tersedia dan dipublikasikan, namun Anda tidak perlu menginstal keduanya: `titan` dan `netron-browser` sama-sama bergantung pada paket tersebut, dan itulah tujuannya — masing-masing merupakan definisi tunggal yang dulunya berupa sepasang salinan yang perlahan menyimpang di kedua sisi jaringan.

| Paket | Tujuan |
| ----- | ------ |
| [`@omnitron-dev/netron-protocol`](./protocol.md) | Paket wire, definisi layanan, pengidentifikasi, dan hierarki error bersama. Tanpa dependensi |
| [`@omnitron-dev/netron-http-core`](./protocol.md) | Primitif HTTP netral terhadap lingkungan — manajer cache, manajer retry, pembangun kueri, proxy permintaan yang dapat dikonfigurasi |

Versinya bergerak mengikuti paket-paket yang menggunakannya; sematkan versi paket-paket tersebut, bukan paket internal ini.

Lihat [Protokol dan primitif HTTP](./protocol.md) untuk paket-paket ini dan [Indeks API](./api-index.mdx) untuk semua titik masuk yang dideklarasikan.

## Lisensi {#license}

MIT di seluruh paket.

## Matriks instalasi {#install-matrices}

### Layanan backend saja {#backend-service-only}

```bash
pnpm add @omnitron-dev/titan
# + any titan-* modules you need
```

### Backend + klien browser (kerangka kerja apa pun) {#backend--browser-client-any-framework}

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

### Platform penuh yang diawasi Omnitron {#full-omnitron-supervised-platform}

```bash
pnpm add @omnitron-dev/titan
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react
pnpm add -D @omnitron-dev/omnitron
```

## Lihat juga {#see-also}

- [Instalasi](../getting-started/installation.md) — jalur instalasi mendetail + impor subjalur
- [Titan vs Omnitron](../foundations/titan-vs-omnitron.md) — apa saja yang berjalan tanpa Omnitron
- [Arsitektur](../foundations/architecture.md) — bagaimana lapisan-lapisan saling tersusun
- [Perbandingan](../comparison.md) — dibandingkan stack alternatif

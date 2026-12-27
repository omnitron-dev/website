---
sidebar_position: 3
id: "id/foundations/monorepo"
slug: "/id/docs/foundations/monorepo"
title: "Tata Letak Monorepo"
description: "Temukan supervisor, paket publik, tugas build, dan pengujian di repositori sumber Omnitron."
locale: "id"
canonicalId: "foundations/monorepo"
canonicalSha256: "465ea11dada4d0c3"
---

# Tata Letak Monorepo {#monorepo-layout}

Pohon sumber Omnitron di <https://github.com/omnitron-dev/omni>.

:::filetree{title="omni/"}
- `apps/`
  - `omnitron/` — Supervisor, CLI, dan bidang kontrol (*control plane*)
    - `webapp/` — Console, terdaftar sebagai workspace-nya sendiri
- `packages/`
  - `titan/` — Siklus hidup aplikasi, injeksi dependensi, dan inti Netron
  - `titan-auth/` — Autentikasi
  - `titan-cache/` — Caching
  - `titan-database/` — Integrasi Kysely dan migrasi
  - `titan-discovery/` — Penemuan layanan (*service discovery*)
  - `titan-events/` — Bus acara (*event bus*)
  - `titan-health/` — Indikator kesehatan
  - `titan-lock/` — Kunci terdistribusi (*distributed locks*)
  - `titan-lumen/` — Layanan dokumen terotorisasi dan penulisan tahan lama (*durable authoring*)
  - `titan-mailer/` — Pengiriman email
  - `titan-metrics/` — Pengumpulan dan persistensi metrik
  - `titan-notifications/` — Saluran notifikasi
  - `titan-pm/` — Manajemen proses
  - `titan-ratelimit/` — Pembatasan laju (*rate limiting*)
  - `titan-redis/` — Integrasi Redis
  - `titan-scheduler/` — Tugas terjadwal
  - `titan-storage/` — Kontrak dan adaptor penyimpanan
  - `titan-telemetry-relay/` — Pengiriman telemetri tahan lama
  - `prism/` — Komponen React bersama dan sistem desain
  - `lumen/` — Build dokumentasi, CLI, dan pembuatan situs statis
  - `lumen-ast/` — Kompilator dokumen serta keluaran HTML, Markdown, dan Typst
  - `lumen-ui/` — Navigasi dokumen dan komponen interaktif
  - `lumen-migrate/` — Alat migrasi dokumentasi
  - `netron-browser/` — Klien RPC browser
  - `netron-http-core/` — Kontrak transport HTTP bersama
  - `netron-protocol/` — Protokol kawat (*wire protocol*) bersama
  - `netron-react/` — Integrasi RPC React
  - `access/` — Primitif kontrol akses bersama
  - `common/` — Utilitas bersama
  - `cuid/` — Pengidentifikasi unik
  - `eventemitter/` — Acara sinkron dan asinkron
  - `msgpack/` — Serialisasi MessagePack
  - `testing/` — Helper pengujian dan adaptor runtime
  - `kb/` — Alat basis pengetahuan (*knowledge base*)
- `.xec/` — Perintah repositori dan rilis
- `pnpm-workspace.yaml` — Kebijakan workspace dan dependensi
- `turbo.json` — Grafik tugas dan konfigurasi cache
- `package.json` — Titik masuk repositori
:::

## Batas workspace {#workspace-boundaries}

`pnpm-workspace.yaml` mendeklarasikan tiga glob workspace:

```yaml
packages:
  - apps/*
  - apps/omnitron/webapp
  - packages/*
```

Konsol web didaftarkan secara eksplisit karena berada di dalam pohon
aplikasi `omnitron`, tetapi merupakan workspace-nya sendiri.

## Orkestrasi build {#build-orchestration}

Xec mengorkestrasi kualifikasi repositori dan rilis. Turbo menyediakan
grafik tugas paket dan cache build yang dideklarasikan dalam `turbo.json`. Skrip paket
tetap tersedia untuk pengembangan yang terfokus:

```bash
pnpm build       # turbo build + turbo build:titan
pnpm test        # turbo test
pnpm lint        # eslint across apps/ + packages/
```

## Independensi paket {#package-independence}

Setiap paket di `packages/` dikirimkan secara independen. Konsumen hanya
mengambil apa yang mereka butuhkan; tidak ada apa pun di `@omnitron-dev/titan` yang mengimpor
`@omnitron-dev/prism` atau sebaliknya.

Modul Titan mendeklarasikan dependensi dan persyaratan peer-nya sendiri. Pilih
integrasi yang dibutuhkan aplikasi; misalnya, `titan-cache` tidak
memerlukan `titan-database`. Lihat setiap manifes paket untuk kontrak pastinya.

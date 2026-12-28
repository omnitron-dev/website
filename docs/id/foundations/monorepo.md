---
sidebar_position: 3
id: "id/foundations/monorepo"
slug: "/id/docs/foundations/monorepo"
title: "Tata Letak Monorepo"
description: "Temukan supervisor, paket publik, tugas build, dan pengujian di repositori sumber Omnitron."
locale: "id"
canonicalId: "foundations/monorepo"
canonicalSha256: "cc18448e529d02ce"
---

# Tata Letak Monorepo {#monorepo-layout}

Struktur sumber Omnitron tersedia di <https://github.com/omnitron-dev/omni>.

:::filetree{title="omni/"}
- `apps/`
  - `omnitron/` — Supervisor, CLI, dan control plane
    - `webapp/` — Console, terdaftar sebagai workspace-nya sendiri
- `packages/`
  - `titan/` — Siklus hidup aplikasi, dependency injection, dan inti Netron
  - `titan-auth/` — Autentikasi
  - `titan-cache/` — Caching
  - `titan-database/` — Integrasi Kysely dan migrasi
  - `titan-discovery/` — Penemuan layanan
  - `titan-events/` — Event bus
  - `titan-health/` — Indikator kesehatan
  - `titan-lock/` — Kunci terdistribusi
  - `titan-lumen/` — Layanan dokumen terotorisasi dan penulisan tahan lama
  - `titan-mailer/` — Pengiriman email
  - `titan-metrics/` — Pengumpulan dan persistensi metrik
  - `titan-notifications/` — Saluran notifikasi
  - `titan-pm/` — Manajemen proses
  - `titan-ratelimit/` — Pembatasan laju
  - `titan-redis/` — Integrasi Redis
  - `titan-scheduler/` — Tugas terjadwal
  - `titan-storage/` — Kontrak dan adaptor penyimpanan
  - `titan-telemetry-relay/` — Pengiriman telemetri tahan lama
  - `prism/` — Komponen React bersama dan sistem desain
  - `lumen/` — Build dokumentasi, CLI, dan pembuatan situs statis
  - `lumen-ast/` — Kompilator dokumen serta keluaran HTML, Markdown, dan Typst
  - `lumen-ui/` — Navigasi dokumentasi dan komponen interaktif
  - `lumen-migrate/` — Alat migrasi dokumentasi
  - `netron-browser/` — Klien RPC browser
  - `netron-http-core/` — Kontrak transport HTTP bersama
  - `netron-protocol/` — Protokol wire bersama
  - `netron-react/` — Integrasi RPC React
  - `access/` — Primitif kontrol akses bersama
  - `common/` — Utilitas bersama
  - `cuid/` — Pengidentifikasi unik
  - `eventemitter/` — Event sinkron dan asinkron
  - `msgpack/` — Serialisasi MessagePack
  - `testing/` — Helper pengujian dan adaptor runtime
  - `kb/` — Alat basis pengetahuan
- `tools/` — Perkakas internal repositori (seperti `tools/lint`)
- `.xec/` — Perintah repositori dan rilis
- `pnpm-workspace.yaml` — Kebijakan workspace dan dependensi
- `turbo.json` — Konfigurasi grafik tugas dan cache
- `package.json` — Titik masuk repositori
:::

## Batas workspace {#workspace-boundaries}

`pnpm-workspace.yaml` mendeklarasikan empat glob workspace:

```yaml
packages:
  - apps/*
  - apps/omnitron/webapp
  - packages/*
  - tools/*
```

Konsol web didaftarkan secara eksplisit karena berada di dalam struktur
aplikasi `omnitron` tetapi merupakan workspace-nya sendiri.

## Orkestrasi build {#build-orchestration}

Xec mengorkestrasi kualifikasi dan rilis repositori. Turbo menyediakan
grafik tugas paket dan cache build yang dideklarasikan di `turbo.json`. Skrip paket
tetap tersedia untuk pengembangan yang terfokus:

```bash
pnpm build       # turbo build + turbo build:titan
pnpm test        # turbo test
pnpm lint        # eslint across apps/ + packages/
```

## Independensi paket {#package-independence}

Setiap paket di `packages/` didistribusikan secara independen. Konsumen hanya mengambil
apa yang mereka perlukan; tidak ada bagian di `@omnitron-dev/titan` yang mengimpor
`@omnitron-dev/prism` atau sebaliknya.

Modul Titan mendeklarasikan dependensi dan persyaratan peer-nya sendiri. Pilih
integrasi yang dibutuhkan aplikasi; misalnya, `titan-cache` tidak
memerlukan `titan-database`. Lihat manifes masing-masing paket untuk mengetahui kontrak pastinya.

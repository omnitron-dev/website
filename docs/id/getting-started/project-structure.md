---
sidebar_position: 3
id: "id/getting-started/project-structure"
slug: "/id/docs/getting-started/project-structure"
title: "Struktur Proyek"
description: "Susun aplikasi Titan, kontrak layanannya, klien, dan pengujian di dalam ruang kerja proyek."
locale: "id"
canonicalId: "getting-started/project-structure"
canonicalSha256: "67b8b9d66bdf7c27"
---

# Struktur Proyek {#project-structure}

Tata letak referensi untuk proyek berbasis Titan. Monorepo Omnitron sendiri
mengikuti bentuk ini; proyek pengguna tidak harus berupa monorepo untuk
menggunakan konvensi yang sama.

## Tata letak aplikasi tunggal {#single-app-layout}

:::filetree{title="my-app/"}
- `src/`
  - `modules/`
    - `users/`
      - `users.service.ts`
      - `users.module.ts`
      - `users.types.ts`
    - `orders/`
  - `app.module.ts` — Modul akar yang mengimpor modul lainnya
  - `main.ts` — Application.create + start
- `tsconfig.json`
- `package.json`
:::

## Tata letak monorepo {#monorepo-layout}

Untuk proyek multi-layanan, tiru struktur monorepo Omnitron:

:::filetree{title="my-monorepo/"}
- `apps/`
  - `api/` — Layanan Titan yang diekspos melalui HTTP/WS
  - `worker/` — Layanan Titan yang hanya diekspos melalui TCP
  - `web/` — Frontend React (Prism + netron-react)
- `packages/`
  - `shared-types/` — Antarmuka layanan yang digunakan bersama oleh semua aplikasi
  - `shared-modules/` — Modul Titan yang dapat digunakan ulang
- `pnpm-workspace.yaml`
- `turbo.json`
:::

### `pnpm-workspace.yaml` {#pnpm-workspaceyaml}

```yaml
packages:
  - apps/*
  - packages/*
```

### Berbagi tipe layanan {#sharing-service-types}

Antarmuka layanan sebaiknya berada di dalam paket bersama agar implementasi
server maupun pemanggilan `queryInterface<T>()` pada klien melihat tipe yang sama:

:::filetree{title="packages/shared-types/"}
- `src/`
  - `users.contract.ts` — `interface UsersContract { … }`
  - `orders.contract.ts`
- `package.json`
:::

Kelas server mengimplementasikan kontrak tersebut; klien melakukan parameterisasi
`queryInterface<UsersContract>()` terhadap kontrak tersebut.

## Konfigurasi {#configuration}

`ConfigModule` milik Titan membaca dari kombinasi berkas, variabel lingkungan,
dan penimpaan yang divalidasi skema. Proyek pada umumnya memiliki struktur berikut:

:::filetree{title="my-app/"}
- `config/`
  - `default.yaml` — Nilai bawaan yang berlaku di mana saja
  - `development.yaml` — Penimpaan pengembangan lokal
  - `production.yaml` — Penimpaan produksi
- `src/`
  - `app.module.ts` — Modul akar dan registrasi konfigurasi
:::

Lihat [ConfigModule](../titan/modules/config.mdx) untuk sumber konfigurasi, validasi, dan prioritasnya.

## Konvensi {#conventions}

- **Satu modul per bounded context.** Kelompokkan layanan, repositori, dan
  skema berdasarkan domain, bukan berdasarkan lapisan.
- **Kontrak di dalam paket bersama.** Jaga agar berkas `*.contract.ts` bebas dari
  impor runtime sehingga bundel browser tidak ikut menarik kode server.
- **Satu `main.ts` per aplikasi.** Berkas akar menjalankan `Application.create`;
  berkas ini harus menjadi satu-satunya titik masuk yang melakukan efek samping saat waktu impor.

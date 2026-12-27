---
sidebar_position: 1
id: "id/titan/migrations/index"
slug: "/id/docs/titan/migrations"
title: "Panduan Migrasi"
description: "Memindahkan layanan yang sudah ada ke Titan — satu bagian dalam satu waktu."
locale: "id"
canonicalId: "titan/migrations/index"
canonicalSha256: "088d37878bc1b182"
---

# Panduan migrasi {#migration-guides}

Berpindah dari framework lain atau tumpukan Node yang dirakit sendiri? Panduan ini membahas titik awal yang paling umum dan menunjukkan seperti apa padanannya di Titan.

Saran utama untuk semuanya: **lakukan migrasi satu bagian dalam satu waktu**. Jangan mencoba mengubah seluruh basis kode ke Titan dalam satu PR. Mulailah dengan salah satu dari berikut:

- Modul fitur baru — tulis dengan gaya Titan; sisanya tetap berada di tempatnya.
- Satu bagian yang sudah ada (autentikasi, metrik, penjadwalan) — tukar bagian itu saja, biarkan logika bisnis tidak tersentuh.
- Lapisan bootstrap — pindahkan titik masuk (*entry point*) aplikasi ke `Application.create` milik Titan; pertahankan layanan Anda yang ada sebagai penyedia (`provider`) `@Injectable`.

## Panduan {#guides}

| Sumber                                            | Apa yang Anda pertahankan, apa yang Anda ganti                 |
| ------------------------------------------------- | -------------------------------------------------------------- |
| [Dari NestJS](./from-nestjs.md)                   | Sebagian besar konsep dipetakan 1:1; perbedaannya ada pada nama dekorator, `Netron` untuk RPC, dan siklus hidup |
| [Dari Express / Fastify polos](./from-express.md) | Tambahkan struktur: sistem modul, container DI, siklus hidup, RPC bertipe |
| [Dari prom-client](./from-prom-client.md)         | Ganti lapisan metrik saja — pertahankan semua bagian lainnya   |

## Pola umum terlepas dari sumbernya {#common-patterns-regardless-of-source}

### Strangler fig — modul demi modul {#strangler-fig--module-by-module}

Strategi migrasi yang paling aman adalah pola **strangler fig**:

```mermaid
flowchart LR
  subgraph T0["Today"]
    Old1[Legacy: auth]
    Old2[Legacy: orders]
    Old3[Legacy: payments]
    Old4[Legacy: notifications]
  end

  subgraph W1["Week 1"]
    New1[Titan: auth]
    Old2b[Legacy: orders]
    Old3b[Legacy: payments]
    Old4b[Legacy: notifications]
  end

  subgraph W4["Week 4"]
    New1c[Titan: auth]
    New2c[Titan: orders]
    Old3c[Legacy: payments]
    Old4c[Legacy: notifications]
  end

  subgraph W12["Week 12"]
    New1d[Titan: auth]
    New2d[Titan: orders]
    New3d[Titan: payments]
    New4d[Titan: notifications]
  end

  T0 --> W1 --> W4 --> W12
```

Di setiap titik pemeriksaan (*checkpoint*), aplikasi berjalan, pengujian lolos, dan produksi tetap aktif.

### Penjembatanan saat boot {#boot-time-bridging}

Jika aplikasi lama Anda memiliki bootstrap sendiri, bungkus dengan `Application.create({ providers: [...] })` milik Titan:

```typescript
import { Application } from '@omnitron-dev/titan';
import { existingService } from './legacy/services.js';

const app = await Application.create({
  providers: [
    [EXISTING_SERVICE_TOKEN, { useValue: existingService }],
  ],
  modules: [
    NewFeatureModule,                          // new code lives here
  ],
});

await app.start();
```

Kode lama tetap berjalan; modul Titan baru dapat melakukan `@Inject` ke dalamnya; Anda bermigrasi sesuai kecepatan Anda sendiri.

### Jembatan dua arah {#two-way-bridges}

Layanan Titan dapat memanggil fungsi lama; fungsi lama dapat memanggil layanan Titan melalui container. Gunakan pendekatan ini untuk bermigrasi secara bertahap tanpa menduplikasi logika.

```typescript
// In a Titan service:
constructor(@Inject(LEGACY_PAYMENT_TOKEN) private readonly pay: any) {}

// Or from legacy code:
const titanService = container.resolve(NewService);
await titanService.doSomething();
```

## Pengujian selama migrasi {#testing-during-migration}

Jalankan kode baru di bawah pengujian integrasi yang sama dengan kode lama. Jika Anda dapat menukar implementasi di DI, Anda dapat:

1. Menjalankan pengujian terhadap implementasi lama — hijau.
2. Mengalihkan pengikatan DI ke implementasi Titan — jalankan ulang pengujian — hijau.
3. Menghapus kode lama.

Ini langsung mendeteksi penyimpangan perilaku (*behavioural drift*).

## Lihat juga {#see-also}

- [Praktik Terbaik / Menyusun struktur layanan](../best-practices/structuring-services.md) — tempat layanan bergaya Titan berada
- [Sistem modul / Mendefinisikan modul](../modules-system/defining-modules.md) — unit komposisi yang baru
- [Pengujian](../testing/overview.md) — cara memverifikasi migrasi

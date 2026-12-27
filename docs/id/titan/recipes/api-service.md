---
sidebar_position: 2
id: "id/titan/recipes/api-service"
slug: "/id/docs/titan/recipes/api-service"
title: "Stack layanan API"
description: "Menyusun infrastruktur API dengan batasan autentikasi, caching, kesehatan layanan, dan instrumentasi yang eksplisit."
locale: "id"
canonicalId: "titan/recipes/api-service"
canonicalSha256: "c99eacfb70c5a8b5"
---

# Stack layanan API {#api-service-stack}

Resep ini menyusun provider untuk sebuah aplikasi API. Mengimpor modul-modul
tersebut tidak otomatis membuka server HTTP, mengotorisasi permintaan, atau
menginstrumentasi setiap metode. Aplikasi harus menghubungkan provider tersebut
ke jalur layanan dan transport-nya sendiri.

## Struktur {#shape}

| Persyaratan | Batasan implementasi |
| --- | --- |
| Autentikasi | Konfigurasikan autentikasi Netron dan otorisasi aplikasi; `titan-auth` menyediakan primitif verifikasi |
| Database | Sediakan koneksi, skema, dan kebijakan repositori |
| Cache | Mulai dengan cache lokal; L2 bersama memerlukan `IL2CacheAdapter` |
| Pembatasan laju | Periksa kunci yang diturunkan dari identitas pemanggil terverifikasi; penyimpanan bersama harus benar-benar terhubung |
| Kesehatan | Daftarkan indikator dependensi dan ekspos rute probe HTTP apa pun secara eksplisit |
| Metrik | Catat observasi aplikasi dan pilih penyimpanan riwayat; keluaran teks opsional bersifat terpisah |

## Arsitektur {#architecture}

```mermaid
flowchart LR
  Client[Client] --> Boundary[Configured Netron authentication]
  Boundary --> API[Application authorization and service methods]
  API --> Limit[RateLimitService]
  API --> Cache[Local cache]
  API --> DB[DatabaseManager and repositories]
  API --> Metrics[MetricsService]
  Limit --> Redis[(Configured Redis client)]
  DB --> PG[(PostgreSQL)]
  Metrics --> History[(Selected metric history store)]
  Probe[Application HTTP probe route] --> Health[HealthService indicators]
```

Aplikasi mengimplementasikan alur panah dari penanganan permintaan menuju
pembatasan laju, cache, dan metrik. Konfigurasikan indikator kesehatan untuk
dependensi yang dibutuhkan oleh kebijakan readiness; impor modul tidak
mendaftarkan setiap dependensi secara otomatis.

## `AppModule` {#appmodule}

Konfigurasi provider ini mengasumsikan PostgreSQL dan Redis tersedia. Konfigurasi
ini menggunakan cache dalam memori dan riwayat metrik sehingga masa hidupnya
eksplisit.

```typescript
import { Module } from '@omnitron-dev/titan';
import { LoggerModule } from '@omnitron-dev/titan/module/logger';
import { TitanRedisModule } from '@omnitron-dev/titan-redis';
import { TitanDatabaseModule } from '@omnitron-dev/titan-database';
import { TitanCacheModule } from '@omnitron-dev/titan-cache';
import { TitanRateLimitModule } from '@omnitron-dev/titan-ratelimit';
import { TitanHealthModule } from '@omnitron-dev/titan-health';
import { TitanMetricsModule } from '@omnitron-dev/titan-metrics';

@Module({
  imports: [
    LoggerModule.forRoot({ level: 'info', redact: ['password', 'token'] }),
    TitanRedisModule.forRoot({
      config: { host: 'localhost', port: 6379, db: 0 },
    }),
    TitanDatabaseModule.forRoot({
      connection: {
        dialect: 'postgres',
        connection: process.env.DATABASE_URL!,
      },
    }),
    TitanCacheModule.forRoot({ maxSize: 5_000, defaultTtl: 60, evictionPolicy: 'lru' }),
    TitanRateLimitModule.forRoot({
      storageType: 'redis',
      strategy: 'sliding-window',
      defaultLimit: 100,
      defaultWindowMs: 60_000,
    }),
    TitanHealthModule.forRoot({
      enableMemoryIndicator: true,
      enableEventLoopIndicator: true,
      timeout: 3_000,
    }),
    TitanMetricsModule.forRoot({
      appName: 'my-api',
      collection: { process: true, system: false, interval: 10_000 },
      storage: { type: 'memory', batchSize: 500, flushInterval: 10_000 },
    }),
  ],
})
export class AppModule {}
```

Validasi konfigurasi yang diperlukan sebelum boot. Daftarkan provider layanan
aplikasi dan konfigurasikan [autentikasi Netron](../netron/authentication.md)-nya
sebelum mengekspos listener. Lihat [auth](../modules/auth.mdx) untuk konfigurasi
verifikasi; mengimpor modul tersebut saja tidak mengautentikasi panggilan Netron.

Factory pembatasan laju menggunakan layanan Redis default. Jika tidak dapat
memperoleh klien, factory tersebut dapat beralih ke memori, jadi verifikasi
penyimpanan yang dipilih pada aplikasi yang sedang berjalan. Nama Redis tidak
secara implisit menetapkan klien ke modul lain. Tambahkan persistensi metrik SQL
menggunakan [kontrak adaptor penyimpanan](../modules/metrics.mdx#storage-and-commit-boundaries).

## `@Service` yang umum {#a-typical-service}

Sebuah layanan dapat membuat reader ini sekali dan memanggilnya setelah otorisasi
dan pembatasan laju. Pemanggil menyediakan cache, provider metrik, dan pencarian
repositori; helper ini adalah kode aplikasi, bukan ekspor Titan.

```typescript
import { createCacheGetOrSet, type ICache } from '@omnitron-dev/titan-cache';
import type { IMetricsService } from '@omnitron-dev/titan-metrics';

export function createCachedReader<T>(
  cache: ICache<T>,
  metrics: IMetricsService,
  load: (id: string) => Promise<T>,
) {
  const getOrSet = createCacheGetOrSet(cache);
  return async (id: string): Promise<T> => {
    const started = performance.now();
    const labels = { app: 'my-api', operation: 'read' };
    try {
      return await getOrSet(`record:${id}`, () => load(id), { ttl: 60 });
    } finally {
      metrics.recordTyped('histogram', 'api_read_duration_seconds', labels,
        (performance.now() - started) / 1000);
    }
  };
}
```

Untuk hasil yang bergantung pada tenant, sertakan tenant terverifikasi di dalam
kunci dan terapkan kebijakan akses repositori sebelum mengembalikan data. Jangan
menyimpan hasil ke cache di bawah kunci yang digunakan bersama oleh pemanggil
dengan visibilitas berbeda. Hapus validitas kunci yang terdampak setelah
penulisan berhasil. Helper ini menggabungkan pemuatan serentak hanya di dalam
instance helper tersebut; ini bukan transaksi terdistribusi atau buku besar
idempotensi.

`recordTyped` memperbarui registri dan mengantrekan sampel riwayat. Sebaliknya,
`@Metrics` memerlukan `attachMetricsService(instance, service)` dan hanya
memperbarui registri. Tidak satu pun dari kedua jalur tersebut dipasang secara
otomatis oleh `collection.rpc`.

## Catatan penghubungan lintas modul {#cross-module-wiring-notes}

| Aspek | Penghubungan yang diperlukan |
| --- | --- |
| Cache bersama | Implementasikan/sediakan `IL2CacheAdapter`; klien `ioredis` mentah tidak memenuhi kontrak adaptor cache |
| Kesehatan database | Sediakan `execute`, `raw`, atau `query` melalui adaptor; objek Kysely tidak dapat diteruskan secara langsung |
| Kesehatan Redis | Teruskan klien yang dipilih secara eksplisit ke indikator |
| Pencabutan JWT | Kedaluwarsa cache verifikasi bukanlah pencabutan token; implementasikan kebijakan pencabutan/sesi yang diperlukan secara terpisah |
| Dekorator autentikasi metode | `@RequireAuth` memerlukan `__authMiddleware__` dan argumen mirip permintaan dengan header; argumen RPC sembarang tidak menyediakan konteks tersebut |
| Dekorator pembatasan laju | Menyelesaikan `__rateLimitService__` atau layanan terkonfigurasi sekitar; ketiadaan layanan akan mengizinkan panggilan. Gunakan identitas terverifikasi untuk kunci |
| Endpoint kesehatan | `HealthService` menyediakan hasil; rute aplikasi memilih status HTTP, akses, dan kebijakan liveness/readiness |
| Pembersihan | Hentikan produsen dan tunggu persistensi selesai; panggil pembersihan yang diwajibkan oleh [kontrak siklus hidup](../modules/lifecycle-reference.mdx) secara eksplisit |

## Daftar periksa produksi {#production-checklist}

- Verifikasi jalur klien terautentikasi dan penolakan operasi yang tidak diotorisasi.
- Uji cache miss, penulisan, invalidasi, dan pemisahan tenant melalui layanan.
- Verifikasi pembatasan laju di seluruh instance aplikasi menggunakan backend bersama yang sebenarnya.
- Daftarkan dan uji indikator kesehatan dependensi; jangan menandai readiness hanya dari pemeriksaan memori saja.
- Catat, flush, dan kueri metrik yang diketahui; riwayat memori hilang saat restart.
- Uji penghentian dan pemulihan menggunakan penyimpanan serta pemilik koneksi yang dipilih.

Tidak ada listener HTTP `/metrics`, `/healthz`, atau `/readyz` bawaan di dalam
modul-modul ini. Ekspos dan amankan rute yang benar-benar dibutuhkan oleh
deployment.

## Lihat juga {#see-also}

- [Armada worker](./worker-fleet.md) — saat beban kerja berupa tugas
  asinkron, bukan handler permintaan
- [Stack observabilitas](./observability-stack.md) — melampaui metrik:
  trace + telemetry-relay untuk pengiriman lintas pod
- [SaaS multi-tenant](./multi-tenant-saas.md) — memperluas stack ini
  dengan isolasi tenant berbasis RLS

---
sidebar_position: 2
id: "id/titan/recipes/api-service"
slug: "/id/docs/titan/recipes/api-service"
title: "Tumpukan layanan API"
description: "Susun infrastruktur API dengan batasan autentikasi, caching, kesehatan, dan instrumentasi yang eksplisit."
locale: "id"
canonicalId: "titan/recipes/api-service"
canonicalSha256: "b357f04172e32e06"
---

# Tumpukan layanan API {#api-service-stack}

Resep ini menyusun penyedia (provider) untuk aplikasi API. Mengimpor modul
tidak otomatis mengekspos server HTTP, mengotorisasi permintaan, atau menginstrumentasi setiap metode.
Aplikasi harus menghubungkan penyedia tersebut ke jalur layanan dan transportasinya.

## Bentuk {#shape}

| Kebutuhan | Batasan implementasi |
| --- | --- |
| Autentikasi | Konfigurasikan autentikasi Netron dan otorisasi aplikasi; `titan-auth` menyediakan primitif verifikasi |
| Basis data | Sediakan koneksi, skema, dan kebijakan repositori |
| Cache | Mulai dengan cache lokal; L2 bersama memerlukan `IL2CacheAdapter` |
| Batas laju | Periksa kunci yang diturunkan dari identitas pemanggil terverifikasi; penyimpanan bersama harus benar-benar terhubung |
| Kesehatan | Daftarkan indikator dependensi dan ekspos rute probe HTTP apa pun secara eksplisit |
| Metrik | Catat observasi aplikasi dan pilih penyimpanan riwayat; output teks opsional terpisah |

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

Aplikasi mengimplementasikan panah dari penanganan permintaan ke pembatasan laju,
cache, dan metrik. Konfigurasikan indikator kesehatan untuk dependensi yang dibutuhkan oleh kebijakan kesiapan (readiness);
impor modul tidak mendaftarkan setiap dependensi secara otomatis.

## `AppModule` {#appmodule}

Konfigurasi penyedia ini mengasumsikan PostgreSQL dan Redis tersedia. Konfigurasi ini menggunakan
cache dalam memori dan riwayat metrik agar masa hidupnya eksplisit.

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

Validasi konfigurasi yang diperlukan sebelum boot. Daftarkan penyedia layanan aplikasi
dan konfigurasikan [autentikasi Netron](../netron/authentication.md)-nya
sebelum mengekspos listener. Lihat [auth](../modules/auth.mdx) untuk konfigurasi verifikasi;
mengimpor modul tersebut saja tidak mengautentikasi panggilan Netron.

Factory batas laju menggunakan layanan Redis default saat `storageType: 'redis'`
dikonfigurasi. Jika tidak ada klien Titan Redis default yang terdaftar, factory akan melempar galat
(factory ini **tidak** beralih kembali ke memori), jadi daftarkan `TitanRedisModule` sebelum
menggunakan pembatasan laju berbasis Redis. Nama Redis tidak menetapkan klien secara implisit
ke modul lain. Tambahkan persistensi metrik SQL menggunakan [kontrak adaptor penyimpanan](../modules/metrics.mdx#storage-and-commit-boundaries).

## `@Service` yang umum {#a-typical-service}

Sebuah layanan dapat membuat reader ini sekali dan memanggilnya setelah otorisasi dan pembatasan
laju. Pemanggil menyediakan cache, penyedia metrik, dan pencarian repositori;
helper ini adalah kode aplikasi, bukan ekspor Titan.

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

Untuk hasil yang bergantung pada tenant, sertakan tenant yang terverifikasi dalam kunci dan terapkan
kebijakan akses repositori sebelum mengembalikan data. Jangan menyimpan hasil dalam cache di bawah
kunci yang digunakan bersama oleh pemanggil dengan visibilitas berbeda. Batalkan validasi (invalidate) kunci yang terpengaruh
setelah penulisan berhasil. Helper ini menggabungkan pemuatan konkuren hanya dalam instans helper tersebut;
ini bukan transaksi terdistribusi atau buku besar idempotensi.

`recordTyped` memperbarui registri dan mengantrekan sampel riwayat. Sebaliknya, `@Metrics`
memerlukan `attachMetricsService(instance, service)` dan hanya memperbarui registri.
Tidak satu pun dari kedua jalur tersebut yang dipasang secara otomatis oleh `collection.rpc`.

## Catatan pengkabelan lintas modul {#cross-module-wiring-notes}

| Hal yang perlu diperhatikan | Pengkabelan yang diperlukan |
| --- | --- |
| Cache bersama | Implementasikan/sediakan `IL2CacheAdapter`; klien `ioredis` mentah tidak memenuhi kontrak adaptor cache |
| Kesehatan basis data | Sediakan `execute`, `raw`, atau `query` melalui adaptor; objek Kysely tidak dapat diteruskan secara langsung |
| Kesehatan Redis | Teruskan klien yang dipilih secara eksplisit ke indikator |
| Pencabutan JWT | Kedaluwarsa cache verifikasi bukanlah pencabutan token; implementasikan kebijakan pencabutan/sesi yang diperlukan secara terpisah |
| Dekorator autentikasi metode | `@RequireAuth` membutuhkan `__authMiddleware__` dan argumen mirip permintaan dengan header; argumen RPC sembarang tidak menyediakan konteks tersebut |
| Dekorator batas laju | Menyelesaikan `__rateLimitService__` atau layanan ambient yang dikonfigurasi; layanan yang tidak ada akan mengizinkan panggilan. Gunakan identitas terverifikasi untuk kunci |
| Endpoint kesehatan | `HealthService` menyediakan hasil; rute aplikasi memilih status HTTP, akses, dan kebijakan liveness/readiness |
| Pembersihan | Hentikan produsen dan tunggu persistensi; panggil secara eksplisit pembersihan yang diperlukan oleh [kontrak siklus hidup](../modules/lifecycle-reference.mdx) |

## Daftar periksa produksi {#production-checklist}

- Verifikasi jalur klien terautentikasi dan penolakan operasi yang tidak diotorisasi.
- Uji cache miss, penulisan, pembatalan validasi, dan pemisahan tenant melalui layanan.
- Verifikasi batas laju di seluruh instans aplikasi menggunakan backend bersama yang sebenarnya.
- Daftarkan dan uji indikator kesehatan dependensi; jangan tandai kesiapan hanya dari pemeriksaan memori.
- Catat, flush, dan kueri metrik yang diketahui; riwayat memori hilang saat restart.
- Uji penutupan (shutdown) dan pemulihan menggunakan penyimpanan dan pemilik koneksi yang dipilih.

Tidak ada listener HTTP `/metrics`, `/healthz`, atau `/readyz` bawaan di dalam modul-modul ini.
Ekspos dan amankan rute yang benar-benar dibutuhkan oleh deployment.

## Lihat juga {#see-also}

- [Armada worker](./worker-fleet.md) — saat beban kerja berupa tugas
  asinkron, bukan penangan permintaan
- [Tumpukan observabilitas](./observability-stack.md) — lebih dari sekadar metrik:
  jejak (trace) + telemetry-relay untuk pengiriman lintas pod
- [SaaS multi-tenant](./multi-tenant-saas.md) — memperluas tumpukan ini
  dengan isolasi tenant berbasis RLS

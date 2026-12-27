---
sidebar_position: 3
id: "id/titan/recipes/worker-fleet"
slug: "/id/docs/titan/recipes/worker-fleet"
title: "Armada worker"
description: "Pemrosesan pekerjaan latar belakang lintas pod — process manager, kunci terdistribusi, penjadwal, metrik."
locale: "id"
canonicalId: "titan/recipes/worker-fleet"
canonicalSha256: "dccf9408940b1294"
---

# Armada worker {#worker-fleet}

Gunakan pengiriman penjadwal, lease Redis, dan worker tersupervisi untuk pekerjaan latar belakang. Sebuah lease mengoordinasikan suatu jendela waktu; ia tidak menjadikan efek bisnis berjalan tepat satu kali. Simpan idempotensi dan status penyelesaian di penyimpanan yang memiliki operasi tersebut.

## Struktur {#shape}

- `titan-scheduler` mendaftarkan dan memanggil handler cron, interval, dan timeout.
- `titan-lock` dapat menyediakan lease koordinasi per eksekusi untuk penjadwal.
- `titan-pm` membuat worker atau pool tersupervisi melalui pemanggilan API eksplisit.
- `titan-metrics` mencatat pekerjaan yang diinstrumentasikan secara eksplisit dan melakukan kueri terhadap riwayat yang telah dicatat.

Daftarkan handler pada setiap boot. Status penjadwal yang diserialisasi tidak dapat merekonstruksi closure fungsi sembarang. Restart proses dapat menginterupsi pekerjaan yang sudah diterima.

## Arsitektur {#architecture}

```mermaid
flowchart TB
  subgraph "Pod A"
    SchedA[titan-scheduler<br/>cron tick]
    SchedA --> WL_A{distributed lock?}
    WL_A -- acquired --> RunA[run job]
    WL_A -- held --> SkipA[skip]
    RunA --> PoolA[titan-pm worker pool]
    PoolA --> WorkerA1[Worker]
    PoolA --> WorkerA2[Worker]
  end

  subgraph "Pod B"
    SchedB[titan-scheduler<br/>cron tick]
    SchedB --> WL_B{distributed lock?}
    WL_B -- held --> SkipB[skip]
  end

  WL_A -.atomic.-> Redis[(Redis)]
  WL_B -.atomic.-> Redis
  RunA --> Metrics[titan-metrics]
  Health[titan-health] -.indicators.-> Redis
```

## `AppModule` {#appmodule}

```typescript
import { Module } from '@omnitron-dev/titan';
import { TitanRedisModule } from '@omnitron-dev/titan-redis';
import { TitanLockModule, LOCK_SERVICE_TOKEN, type IDistributedLockService }
  from '@omnitron-dev/titan-lock';
import { SchedulerModule } from '@omnitron-dev/titan-scheduler';
import { ProcessManagerModule } from '@omnitron-dev/titan-pm';
import { TitanMetricsModule } from '@omnitron-dev/titan-metrics';

@Module({
  imports: [
    TitanRedisModule.forRoot({ config: { url: process.env.REDIS_URL } }),
    TitanLockModule.forRoot({ keyPrefix: 'worker-locks', defaultTtl: 60_000 }),
    SchedulerModule.forRootAsync({
      inject: [LOCK_SERVICE_TOKEN],
      useFactory: (lockProvider: IDistributedLockService) => ({
        enabled: true,
        timezone: 'UTC',
        distributed: { enabled: true, lockTTL: 60_000 },
        lockProvider,
        shutdownTimeout: 30_000,
      }),
    }),
    ProcessManagerModule.forRoot({ isolation: 'worker', handleSignals: false }),
    TitanMetricsModule.forRoot({ appName: 'worker-fleet', storage: { type: 'memory' } }),
  ],
})
export class AppModule {}
```

Tambahkan provider pekerjaan Anda ke modul fitur, atau ke `SchedulerModule.forFeature([...])`. Contoh ini sengaja menggunakan riwayat metrik volatil: SQL memerlukan adapter/koneksi/skema yang eksplisit. Persistensi penjadwal Redis juga memerlukan provider yang dibangun secara eksplisit dan tidak mengubah handler menjadi alur kerja yang tahan lama.

## Tugas terjadwal yang terkoordinasi {#a-scheduled-task-exactly-once}

```typescript
import { Injectable } from '@omnitron-dev/titan';
import { Schedulable, Cron, CronExpression } from '@omnitron-dev/titan-scheduler';

@Injectable()
@Schedulable()
class CleanupTasks {
  @Cron(CronExpression.EVERY_HOUR, { name: 'cleanup:hourly', timezone: 'UTC' })
  async hourlyCleanup() {
    await deleteExpiredRecords(); // application operation with idempotent effects
  }
}
```

Dengan `distributed.enabled` dan `lockProvider` yang dikonfigurasi di atas, eksekusi terjadwal saling memperebutkan kunci yang diturunkan dari pekerjaan dan jendela waktu. Penjadwal menahan lease tersebut hingga TTL berakhir alih-alih melepaskannya setelah handler selesai dengan cepat. Dekorator `@WithDistributedLock` biasa langsung melepaskan kunci saat fungsi kembali, sehingga pod lain dapat mengambilnya dan berjalan lagi dalam jam yang sama. Kedua pendekatan tersebut bukan jaminan tepat satu kali: jeda eksekusi, kedaluwarsa TTL, efek samping yang gagal, dan pemenang kunci yang mengalami crash tetap memerlukan logika pemulihan. Pemanggilan manual `triggerJob` melewati koordinasi eksekusi terjadwal.

## Pool worker yang terikat CPU {#a-cpu-bound-worker-pool}

Buat pool satu kali dan gunakan kembali di seluruh permintaan. Pool itu sendiri merupakan proksi layanan; panggil metode publik worker padanya:

```typescript
import { Process, Public, ProcessManager } from '@omnitron-dev/titan-pm';

@Process({ name: 'calculation-worker' })
export class CalculationWorker {
  @Public()
  sumSquares(limit: number): number {
    if (!Number.isInteger(limit) || limit < 0 || limit > 100_000) {
      throw new RangeError('limit must be an integer from 0 to 100000');
    }
    let total = 0;
    for (let i = 0; i < limit; i++) total += i * i;
    return total;
  }
}

export async function createCalculationPool(pm: ProcessManager) {
  return pm.pool(CalculationWorker, { size: 2 });
}
```

Simpan kelas worker di dalam modul yang dapat diimpor sesuai [persyaratan entry-point PM](../modules/pm.mdx). Host menghentikan penerimaan tugas baru dan menunggu `pm.shutdown()` selama dependensi masih tersedia. `ProcessManagerModule` tidak memasang jembatan shutdown tersebut; `handleSignals: true` merupakan opsi terpisah yang bersifat opt-in. Jangan membuat pool baru untuk setiap permintaan.

## Catatan penghubungan lintas modul {#cross-module-wiring-notes}

| Aspek | Perilaku yang diperlukan |
| --- | --- |
| Koordinasi penjadwal | Sediakan lock provider dan aktifkan mode terdistribusi; koneksi Redis saja tidak cukup |
| Pemulihan handler | Daftarkan handler yang dapat dipanggil pada setiap boot; persistensi tidak dapat memulihkan closure |
| Efek bisnis | Simpan idempotensi/penyelesaian secara transaksional; kepemilikan lease bukanlah bukti penyelesaian |
| Shutdown PM | Host menunggu `shutdown`; handler sinyal bersifat opt-in |
| Batas sumber daya | Verifikasi penerapan oleh spawner yang dipilih; `resources.maxCpu` bukanlah implementasi kuota CPU |
| Metrik | Sediakan label `app` kustom dan instrumentasi eksplisit; konfigurasikan adapter SQL untuk persistensi |

## Daftar periksa produksi {#production-checklist}

- Uji jalur eksekusi terjadwal pada node yang saling bersaing, termasuk kondisi ketika pemegang lease terhenti.
- Verifikasi pemulihan setelah restart dan idempotensi untuk operasi bisnis itu sendiri.
- Daftarkan ulang handler saat boot dan pastikan pekerjaan yang diharapkan berhasil ditemukan.
- Gunakan kembali pool, hentikan penerimaan baru, tunggu shutdown PM, lalu tutup koneksi bersama.
- Verifikasi riwayat metrik melalui pencatatan, flush, dan kueri; periksa kesalahan atau kehilangan pada penyimpanan.
- Tetapkan batas sumber daya host/kontainer apabila kuota sistem operasi diperlukan.

## Lihat juga {#see-also}

- [`titan-scheduler`](../modules/scheduler.mdx) — referensi lengkap penjadwal
- [`titan-lock`](../modules/lock.mdx) — semantik kunci terdistribusi
- [`titan-pm`](../modules/pm.mdx) — referensi lengkap pengelola proses
- [Ketahanan / Retry](../resilience/retry.md) — padukan dengan mekanisme retry untuk kegagalan sementara

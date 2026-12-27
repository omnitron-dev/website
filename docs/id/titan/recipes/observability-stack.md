---
sidebar_position: 4
id: "id/titan/recipes/observability-stack"
slug: "/id/docs/titan/recipes/observability-stack"
title: "Stack observabilitas"
description: "Log, metrik, trace, dan pemeriksaan kesehatan — dikumpulkan dan dikirim melalui telemetry relay."
locale: "id"
canonicalId: "titan/recipes/observability-stack"
canonicalSha256: "d9fc71f442e472e7"
---

# Stack observabilitas {#observability-stack}

Susun sinyal yang dibutuhkan aplikasi: log terstruktur, metrik eksplisit,
konteks trace, dan pemeriksaan kesehatan berbasis pull. Telemetry relay opsional
memindahkan rekaman yang disediakan aplikasi ke sink yang disediakan aplikasi.
Tidak ada satu pun dari modul ini yang secara otomatis memasang backend
observabilitas eksternal.

## Struktur {#shape}

| Komponen | Apa yang didapatkan aplikasi | Apa yang disediakan aplikasi |
| --- | --- | --- |
| Logger | Log Pino terstruktur, processor, dan transport | Destinasi dan processor konteks trace apa pun |
| Metrics | Registry, sampel proses, antrean riwayat, dan adaptor penyimpanan | Instrumentasi bisnis/RPC, label `app` kustom, serta koneksi/skema SQL |
| Tracing | Konteks trace dan propagasi lingkup asinkron | Perekaman/ekspor span jika diperlukan |
| Health | Hasil indikator dan layanan RPC Netron opsional | Rute probe HTTP dan pemeriksaan dependensi kustom apa pun |
| Relay | Buffer terbatas, WAL opsional, penanganan retry/ack | Bridge dari sinyal, transport terautentikasi, dan sink durabel |

## Arsitektur {#architecture}

```mermaid
flowchart LR
  App[Application] --> Logs[Logger]
  App --> Metrics[MetricsService]
  App --> Context[Trace context]
  App --> Health[HealthService]
  Logs -- configured transport --> Dest[Log destination]
  Metrics -- flush --> History[(Metric storage)]
  History -- querySeries --> Charts[Application charts]
  App -- explicit emit calls --> Relay[Telemetry relay]
  Relay -- configured WAL and transport --> Sink[Application sink]
```

Panah yang berlabel terkonfigurasi (*configured*) atau eksplisit (*explicit*)
memerlukan kode aplikasi. Konteks trace saja bukanlah span durasi yang
diekspor; riwayat metrik tidak diisi hanya dengan membaca registry.

## `AppModule` — sisi producer {#appmodule--producer-side}

```typescript
import { Module } from '@omnitron-dev/titan';
import { LoggerModule } from '@omnitron-dev/titan/module/logger';
import { TitanMetricsModule } from '@omnitron-dev/titan-metrics';
import { TitanHealthModule } from '@omnitron-dev/titan-health';

@Module({
  imports: [
    LoggerModule.forRoot({ level: 'info', redact: ['password', 'token'] }),
    TitanMetricsModule.forRoot({
      appName: 'my-service',
      collection: { enabled: true, process: true, system: false, interval: 10_000 },
      storage: { type: 'memory', batchSize: 500, flushInterval: 10_000 },
      retention: { maxAge: '24h' },
    }),
    TitanHealthModule.forRoot({
      enableMemoryIndicator: true,
      enableEventLoopIndicator: true,
      timeout: 3_000,
      enableCaching: true,
      cacheTtl: 1_000,
    }),
  ],
})
export class AppModule {}
```

Konfigurasi ini memulai pengumpulan proses lokal saat provider metrik dibuat.
Riwayat di memori akan hilang saat restart. Untuk persistensi, sediakan adaptor
SQL, koneksi, dan skema yang dijelaskan di [penyimpanan metrik](../modules/metrics.mdx#storage-and-commit-boundaries).
`collection.rpc` dan `collection.custom` tidak mengontrol instrumentasi runtime.

## Menghubungkan telemetry relay {#wiring-the-telemetry-relay}

```typescript
import { TelemetryRelayService } from '@omnitron-dev/titan-telemetry-relay';

const relay = new TelemetryRelayService({
  role: 'producer',
  nodeId: 'service-node-1',
  buffer: { maxBufferSize: 10_000, flushIntervalMs: 5_000, maxBatchSize: 500 },
  wal: { directory: './data/telemetry-wal', maxSizeBytes: 10 * 1024 * 1024, maxSegments: 7 },
});
relay.setTransport(myAuthenticatedTransport); // application implementation
await relay.start();
relay.emitMetric('jobs_completed_total', 1, { queue: 'default' }, 'my-service');
// After stopping all producers:
await relay.stop();
```

Gunakan ID node yang stabil dan direktori yang persisten. `record` awalnya
menerima data ke memori; penulisan WAL terjadi saat flush. Crash sebelum batas
tersebut, drop pada buffer terbatas, dan pengusiran segmen WAL dapat
menghilangkan rekaman. Periksa `stats()` untuk kondisi-kondisi ini. WAL
diaktifkan secara default untuk peran producer/both; `wal: false`
menonaktifkannya. Relay tidak memiliki transport Netron bawaan maupun bridge
logger/metrik.

## Pod aggregator {#aggregator-pod}

Implementasikan `TelemetryAggregator.ingest(nodeId, entries)` dan `query(filter)`,
lalu teruskan objek tersebut ke `relay.setAggregator(...)`. Handler penerima yang
terautentikasi memanggil `relay.receive(nodeId, entries)`; relay tidak membuka port.

Kembalikan jumlah yang diakui hanya setelah penulisan durabel yang diperlukan
selesai. Batch yang dicoba ulang dapat mengulang rekaman, jadi lakukan
deduplikasi ID entri yang stabil per producer yang terautentikasi. Pengakuan
parsial mempertahankan seluruh snapshot untuk percobaan ulang. Tidak ada
exporter bawaan untuk OTLP, Loki, Tempo, maupun Prometheus remote-write;
penggunaan protokol tersebut memerlukan implementasi sink terpisah.

## Propagasi trace di kode Anda {#trace-propagation-in-your-code}

```typescript
import { currentTrace, startSpan, withTrace } from '@omnitron-dev/titan/tracing';

await withTrace(startSpan(), async () => {
  const trace = currentTrace();
  logger.info({ traceId: trace?.traceId, spanId: trace?.spanId }, 'work started');
  await performWork();
});
```

`startSpan` membuat konteks; `withTrace` membatasi lingkupnya ke pekerjaan
asinkron. Netron membawa konteks tersebut di seluruh panggilan RPC yang
didukung. Membaca `currentTrace()` di dalam processor logger dapat melampirkan
ID secara konsisten. Hal ini tidak mengukur durasi span maupun mengirim trace
ke kolektor eksternal.

## Layanan terinstrumentasi yang umum {#a-typical-instrumented-service}

Wrapper ini dapat dipanggil oleh layanan di sekitar operasi yang ingin diukur:

```typescript
import type { IMetricsService } from '@omnitron-dev/titan-metrics';

export async function measure<T>(
  metrics: IMetricsService,
  method: string,
  operation: () => Promise<T>,
): Promise<T> {
  const started = performance.now();
  const labels = { app: 'my-service', method };
  try {
    const result = await operation();
    metrics.recordTyped('counter', 'work_completed_total', labels, 1);
    return result;
  } catch (error) {
    metrics.recordTyped('counter', 'work_errors_total', labels, 1);
    throw error;
  } finally {
    metrics.recordTyped('histogram', 'work_duration_seconds', labels,
      (performance.now() - started) / 1000);
  }
}
```

Pastikan nilai `method` tetap terbatas. `recordTyped` menulis ke registry dan
antrean riwayat sekaligus; `await metrics.flush()` membuat observasi yang diterima
tersedia untuk kueri riwayat. Observasi counter yang disimpan di sini berupa
penambahan (increment), sedangkan registry mengekspos jumlah kumulatifnya.
`@Metrics` adalah jalur yang berbeda: lampirkan layanan secara eksplisit, dan
harapkan output hanya dari registry.

## Catatan penghubungan lintas modul {#cross-module-wiring-notes}

| Topik | Batasan |
| --- | --- |
| Pengukuran RPC | Instrumentasi eksplisit; tidak ada handler otomatis yang dipasang oleh `collection.rpc` |
| Probe kesehatan | `isAlive()` mengembalikan true jika dapat dipanggil; `isReady()` menolak `unhealthy`, menerima `degraded`; routing HTTP adalah kode aplikasi |
| Teks metrik | `getPrometheusText()` adalah ekspor registry opsional, terpisah dari riwayat SQL |
| Relay | Aplikasi memanggil emitter atau menyediakan bridge; tidak ada langganan metrik/log/span otomatis |
| Pengiriman SQL vs relay | Commit metrik dan pengakuan relay adalah operasi terpisah; gunakan outbox transaksional jika atomisitasnya penting |

## Daftar periksa produksi {#production-checklist}

- Verifikasi observasi kustom melalui jalur perekaman, flush, dan kueri biasa.
- Periksa pembacaan kehilangan/kesalahan antrean dan buktikan pemulihan restart untuk penyimpanan yang dipilih.
- Verifikasi rute probe dan kebijakan akses dari klien yang sebenarnya.
- Hentikan producer sebelum mengosongkan (drain) relay; berikan waktu untuk penulisan yang tertunda.
- Uji pengakuan sink, percobaan ulang, dan penanganan duplikat selama simulasi gangguan.
- Konfigurasikan scraper atau exporter eksternal hanya jika deployment membutuhkannya.

## Lihat juga {#see-also}

- [Logging / Ringkasan](../logging/overview.md) dan referensi per halaman
- [Tracing](../tracing.md) — referensi primitif tracing lengkap
- [`titan-metrics`](../modules/metrics.mdx) — referensi metrik lengkap
- [`titan-health`](../modules/health.mdx) — referensi health lengkap
- [`titan-telemetry-relay`](../modules/telemetry-relay.mdx) — referensi relay
- [Praktik Terbaik / Observabilitas](../best-practices/observability.md)

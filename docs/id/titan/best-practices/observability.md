---
sidebar_position: 3
id: "id/titan/best-practices/observability"
slug: "/id/docs/titan/best-practices/observability"
title: "Observabilitas"
description: "Log, metrik, trace — tiga pilar dan cara menggunakan masing-masing."
locale: "id"
canonicalId: "titan/best-practices/observability"
canonicalSha256: "5af01d4b42502ae1"
---

# Observabilitas {#observability}

Tiga pilar, tiga tujuan:

| Pilar   | Menjawab                                                      | Biaya per event |
| ------- | ------------------------------------------------------------- | --------------- |
| Log     | "Apa yang terjadi?" — konteks persis untuk satu event         | Tertinggi       |
| Metrik  | "Berapa banyak, seberapa sering?" — agregat dari banyak event | Terendah        |
| Trace   | "Bagaimana alur kerjanya?" — hubungan antar-event             | Sedang          |

Setiap pilar menjawab pertanyaan yang tidak dapat dijawab oleh pilar lainnya. Anda membutuhkan ketiganya.

## Log {#logs}

Untuk setiap event yang suatu hari nanti mungkin perlu Anda investigasi. Terstruktur,
kontekstual, dan sesuai level.

```typescript
this.logger.info({
  orderId:  order.id,
  userId:   order.userId,
  amount:   order.total,
  currency: order.currency,
}, 'order created');
```

Jangan:

- Mencatat log di dalam tight loop tanpa sampling.
- Mencatat rahasia ke dalam log (gunakan `RedactionProcessor`).
- Mencatat objek tanpa batas ukuran — ukurannya bisa membengkak hingga bermegabita-megabita.

→ Lihat [Logging](../logging/overview.md).

## Metrik {#metrics}

Untuk setiap besaran yang ingin Anda tampilkan dalam grafik, jadikan dasar alert, atau kueri secara
agregat.

```typescript
metrics.recordTyped('histogram', 'order_processing_ms', { tier: order.tier }, durationMs);
metrics.recordTyped('counter', 'order_created_total', { source: 'web' }, 1);
metrics.recordTyped('gauge', 'cache_size', {}, this.cache.size);
```

Tiga tipe metrik:

- **Counter** — meningkat secara monotonik. Jumlah total event.
- **Gauge** — nilai pada titik waktu tertentu. Ukuran saat ini, koneksi aktif saat ini.
- **Histogram** — distribusi nilai. Latensi, ukuran.

Kardinalitas itu penting: setiap kombinasi unik nilai label
menciptakan time series tersendiri. `tier=basic|pro|enterprise` tidak masalah
(3 seri); `userId=…` bermasalah (jutaan seri).

→ Lihat [titan-metrics](../modules/metrics).

## Trace {#traces}

Untuk menemukan panggilan ke layanan mana yang menyebabkan kelambatan atau
kegagalan. Satu trace per permintaan, span untuk sub-operasi.

```typescript
import { startSpan, withTrace } from '@omnitron-dev/titan/tracing';

// startSpan(parent?) returns a child TraceContext; withTrace installs
// it for the duration of the work. The propagation layer carries the
// context — span timing/attributes/export belong to a telemetry layer
// (the relay module or an OTel sink) on top.
const span = startSpan();
return await withTrace(span, () => this.fetch());
```

Jangan membuat span untuk setiap pemanggilan fungsi. Buat span untuk:

- Panggilan RPC / HTTP masuk (hubungkan `extractTraceparent(req.headers)` +
  `withTrace` di middleware ingress Anda — Netron tidak mengekstrak
  `traceparent` secara otomatis di `v0.4.51`).
- Panggilan HTTP / DB / RPC keluar (sisipkan `formatTraceparent(currentTrace())`
  secara eksplisit).
- Unit kerja berdurasi panjang yang dapat gagal.

→ Lihat [Tracing](../tracing.md).

## Apa yang perlu diinstrumentasi {#what-to-instrument}

Layanan kanonis mengekspos:

| Sinyal                                         | Tipe      | Alasan                                 |
| ---------------------------------------------- | --------- | -------------------------------------- |
| `rpc_requests_total{method,status}`            | Counter   | Throughput, tingkat error              |
| `rpc_request_duration_seconds{method}`         | Histogram | Distribusi latensi                     |
| `db.query.duration_ms{table}`                  | Histogram | Latensi ekor (tail latency) basis data |
| `outbound.duration_ms{provider}`               | Histogram | Performa pihak ketiga                  |
| `cache.hit_rate{cache}`                        | Gauge     | Efektivitas cache                      |
| `app.active_connections{transport}`            | Gauge     | Utilisasi sumber daya                  |
| `lifecycle.boot_ms`                            | Histogram | SLA boot                               |

Pasangan `rpc_requests_total` / `rpc_request_duration_seconds`
dipancarkan oleh `titan-metrics` untuk metode yang didekorasi dengan `@TrackMetrics`
dari `@omnitron-dev/titan-metrics` (tidak otomatis untuk metode RPC
tanpa dekorator; perhatikan bahwa durasi dinyatakan dalam **detik**, mengikuti
konvensi Prometheus). Selebihnya adalah nama ilustratif untuk sinyal yang Anda
pasang per layanan. Metrik kustom digunakan untuk besaran spesifik domain.

## Kebijakan alerting {#alerting-policy}

Berikan alert pada:

- **Tingkat error** — `rpc_requests_total{status=error}` dibagi
  `rpc_requests_total` melebihi ambang batas.
- **Latensi** — `rpc_request_duration_seconds` p99 > SLO.
- **Kehabisan sumber daya** — pool koneksi penuh, kedalaman antrean tinggi.
- **Kesehatan** — readiness berubah menjadi `unhealthy`.

Jangan berikan alert pada:

- Baris log individual (gunakan log untuk investigasi, bukan alerting).
- Perubahan laju counter yang bukan error (perubahan level info tidak perlu
  membangunkan siapa pun).
- Penyimpangan kosmetik (kenaikan latensi 5% adalah noise normal).

## Korelasi {#correlation}

Ketiga pilar berkorelasi melalui pengidentifikasi bersama:

- **`traceId`** — sama di setiap baris log dan setiap span dalam satu
  trace.
- **`service` / `method`** — label pada metrik, field pada log.
- **`userId` / `requestId`** — field pada log dan atribut span.

Dalam praktiknya: permintaan yang lambat di dasbor Anda (metrik) memiliki
`traceId`; tarik trace-nya (span) untuk melihat di mana waktu dihabiskan; tarik
log berdasarkan `traceId` untuk melihat apa yang terjadi di setiap span.

## Anti-pola {#anti-patterns}

- **Satu pilar saja.** Hanya log: tidak bisa diagregasi. Hanya metrik:
  tidak bisa diinvestigasi. Hanya trace: tidak bisa dikuantifikasi. Gunakan ketiganya.
- **Log sebagai metrik.** Menghitung `grep error /var/log/app.log` itu
  lambat, rapuh, dan rentan kehilangan data. Pancarkan counter; pasang alert pada counter tersebut.
- **Metrik sebagai log.** Metrik dengan label `userId` merupakan
  time series berkardinalitas tinggi yang membebani backend metrik secara ekstrem.
  Gunakan log untuk data per pengguna.
- **Tracing tanpa sampling.** Setiap span berakhir di
  collector; biayanya nyata. Lakukan sampling pada skala besar (relay menangani
  hal ini).

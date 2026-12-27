---
sidebar_position: 3
id: "id/titan/best-practices/observability"
slug: "/id/docs/titan/best-practices/observability"
title: "Observabilitas"
description: "Log, metrik, trace — tiga pilar dan cara menggunakan masing-masing."
locale: "id"
canonicalId: "titan/best-practices/observability"
canonicalSha256: "3aaf409da85e542b"
---

# Observabilitas {#observability}

Tiga pilar, tiga tujuan:

| Pilar  | Menjawab                                                        | Biaya per event |
| ------ | --------------------------------------------------------------- | --------------- |
| Log    | "Apa yang terjadi?" — konteks persis untuk satu event           | Tertinggi       |
| Metrik | "Berapa banyak, seberapa sering?" — agregasi dari banyak event  | Terendah        |
| Trace  | "Bagaimana alur kerjanya?" — hubungan antar-event               | Sedang          |

Setiap pilar menjawab pertanyaan yang tidak dapat dijawab oleh pilar lainnya. Anda membutuhkan ketiganya.

## Log {#logs}

Untuk setiap event yang mungkin perlu Anda selidiki suatu hari nanti. Terstruktur,
kontekstual, dan sesuai levelnya.

```typescript
this.logger.info({
  orderId:  order.id,
  userId:   order.userId,
  amount:   order.total,
  currency: order.currency,
}, 'order created');
```

Jangan:

- Mencatat log di dalam loop ketat tanpa sampling.
- Mencatat rahasia ke dalam log (gunakan `RedactionProcessor`).
- Mencatat objek tanpa batas ukuran — ukurannya bisa membengkak hingga bermegabita-megabita.

→ Lihat [Logging](../logging/overview.md).

## Metrik {#metrics}

Untuk setiap kuantitas yang ingin Anda buat grafiknya, jadikan pemicu peringatan (alert), atau kueri secara
agregat.

```typescript
metrics.histogram('order.processing.ms', { tier: order.tier }, durationMs);
metrics.counter('order.created.total', { source: 'web' }, 1);
metrics.gauge('cache.size', {}, this.cache.size);
```

Tiga jenis metrik:

- **Counter** — meningkat secara monotonik. Jumlah total event.
- **Gauge** — nilai pada suatu titik waktu. Ukuran saat ini, jumlah koneksi saat ini.
- **Histogram** — distribusi nilai. Latensi, ukuran.

Kardinalitas itu penting: setiap kombinasi unik dari nilai label
akan membuat deret waktu (time series) terpisah. `tier=basic|pro|enterprise` tidak masalah
(3 seri); `userId=…` tidak boleh (jutaan seri).

→ Lihat [titan-metrics](../modules/metrics).

## Trace {#traces}

Untuk menemukan panggilan mana ke layanan mana yang menyebabkan kelambatan atau
kegagalan. Satu trace per permintaan (request), dengan span untuk sub-operasi.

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

- Panggilan RPC masuk (Netron melakukan ini secara otomatis).
- Panggilan HTTP / DB keluar (tanggung jawab Anda).
- Unit kerja berdurasi lama yang dapat gagal.

→ Lihat [Tracing](../tracing.md).

## Apa yang perlu diinstrumentasi {#what-to-instrument}

Sebuah layanan kanonik mengekspos:

| Sinyal                                         | Jenis     | Alasan                             |
| ---------------------------------------------- | --------- | ---------------------------------- |
| `rpc_requests_total{method,status}`            | Counter   | Throughput, tingkat error          |
| `rpc_request_duration_seconds{method}`         | Histogram | Distribusi latensi                 |
| `db.query.duration_ms{table}`                  | Histogram | Tail latency basis data            |
| `outbound.duration_ms{provider}`               | Histogram | Performa pihak ketiga              |
| `cache.hit_rate{cache}`                        | Gauge     | Efektivitas cache                  |
| `app.active_connections{transport}`            | Gauge     | Utilisasi sumber daya              |
| `lifecycle.boot_ms`                            | Histogram | SLA boot                           |

Pasangan `rpc_requests_total` / `rpc_request_duration_seconds` dipancarkan secara otomatis
oleh `titan-metrics` (catatan: durasi dalam satuan **detik**,
mengikuti konvensi Prometheus). Sisanya adalah nama-nama ilustratif untuk
sinyal yang Anda hubungkan per layanan. Metrik kustom digunakan untuk
kuantitas khusus domain.

## Kebijakan alerting {#alerting-policy}

Kirim alert untuk:

- **Tingkat error** — `rpc_requests_total{status=error}` dibagi dengan
  `rpc_requests_total` melebihi ambang batas.
- **Latensi** — p99 `rpc_request_duration_seconds` > SLO.
- **Kehabisan sumber daya** — connection pool penuh, kedalaman antrean (queue depth) tinggi.
- **Kesehatan** — readiness berubah menjadi `unhealthy`.

Jangan mengirim alert untuk:

- Baris log individual (gunakan log untuk investigasi, bukan alerting).
- Perubahan laju counter yang bukan error (perubahan tingkat info tidak
  perlu membangunkan siapa pun).
- Penyimpangan kosmetik (kenaikan latensi 5% adalah noise normal).

## Korelasi {#correlation}

Ketiga pilar saling berkorelasi melalui pengidentifikasi bersama:

- **`traceId`** — sama di setiap baris log dan setiap span dalam satu
  trace.
- **`service` / `method`** — label pada metrik, field pada log.
- **`userId` / `requestId`** — field pada log dan atribut span.

Dalam praktiknya: sebuah permintaan lambat di dasbor Anda (metrik) memiliki
`traceId`; tarik trace tersebut (span) untuk melihat di mana waktu dihabiskan; tarik
log berdasarkan `traceId` untuk melihat apa yang terjadi di setiap span.

## Anti-pola {#anti-patterns}

- **Satu pilar saja.** Log saja: tidak bisa diagregasi. Metrik saja:
  tidak bisa diselidiki. Trace saja: tidak bisa dikuantifikasi. Gunakan ketiganya.
- **Log sebagai metrik.** Menghitung dengan `grep error /var/log/app.log` itu
  lambat, rapuh, dan rentan kehilangan data. Pancarkan sebuah counter; buat alert berdasarkan counter tersebut.
- **Metrik sebagai log.** Metrik dengan label `userId` adalah
  deret waktu berkardinalitas tinggi yang meledakkan backend metrik.
  Gunakan log untuk data per pengguna.
- **Tracing tanpa sampling.** Setiap span berakhir di
  collector; biayanya nyata. Lakukan sampling pada skala besar (relay menangani
  hal ini).

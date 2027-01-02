---
sidebar_position: 3
id: "id/titan/best-practices/observability"
slug: "/id/docs/titan/best-practices/observability"
title: "Observabilitas"
description: "Log, metrik, trace — tiga pilar dan cara menggunakan masing-masingnya."
locale: "id"
canonicalId: "titan/best-practices/observability"
canonicalSha256: "140733a4a7b4eb24"
---

# Observabilitas {#observability}

Tiga pilar, tiga tujuan:

| Pilar  | Menjawab                                                          | Biaya per peristiwa |
| ------ | ----------------------------------------------------------------- | ------------------- |
| Log    | "Apa yang terjadi?" — konteks persis untuk satu peristiwa         | Tertinggi           |
| Metrik | "Berapa banyak, seberapa sering?" — agregat dari banyak peristiwa | Terendah            |
| Trace  | "Bagaimana alur kerjanya?" — hubungan antar-peristiwa             | Sedang              |

Setiap pilar menjawab pertanyaan yang tidak dapat dijawab oleh pilar lainnya. Anda memerlukan ketiganya.

## Log {#logs}

Untuk setiap peristiwa yang mungkin perlu Anda selidiki suatu hari nanti. Terstruktur,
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

- Mencatat log di dalam loop yang rapat tanpa sampling.
- Mencatat secret ke log (gunakan `RedactionProcessor`).
- Mencatat objek tanpa batas ukuran — objek tersebut dapat membesar hingga bermegabita.

→ Lihat [Pencatatan Log](../logging/overview.md).

## Metrik {#metrics}

Untuk setiap besaran yang ingin Anda tampilkan dalam grafik, jadikan dasar
peringatan, atau kueri secara agregat.

```typescript
metrics.histogram('order.processing.ms', { tier: order.tier }, durationMs);
metrics.counter('order.created.total', { source: 'web' }, 1);
metrics.gauge('cache.size', {}, this.cache.size);
```

Tiga jenis metrik:

- **Counter** — meningkat secara monotonik. Total jumlah peristiwa.
- **Gauge** — nilai pada titik waktu tertentu. Ukuran saat ini, jumlah koneksi saat ini.
- **Histogram** — distribusi nilai. Latensi, ukuran.

Kardinalitas sangat penting: setiap kombinasi unik nilai label menciptakan
time series yang terpisah. `tier=basic|pro|enterprise` tidak masalah (3 seri);
`userId=…` bermasalah (jutaan seri).

→ Lihat [titan-metrics](../modules/metrics).

## Trace {#traces}

Untuk menemukan panggilan mana ke layanan mana yang menyebabkan kelambatan atau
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

Jangan buat span untuk setiap pemanggilan fungsi. Buat span untuk:

- Panggilan RPC / HTTP masuk (hubungkan `extractTraceparent(req.headers)` +
  `withTrace` di middleware ingress Anda — Netron tidak mengekstrak
  `traceparent` secara otomatis pada `v0.4.47`).
- Panggilan HTTP / DB / RPC keluar (sisipkan `formatTraceparent(currentTrace())`
  secara eksplisit).
- Unit pekerjaan berdurasi lama yang dapat gagal.

→ Lihat [Pelacakan](../tracing.md).

## Apa yang perlu diinstrumentasi {#what-to-instrument}

Layanan kanonik mengekspos:

| Sinyal                                         | Jenis     | Alasan                                 |
| ---------------------------------------------- | --------- | -------------------------------------- |
| `rpc_requests_total{method,status}`            | Counter   | Throughput, tingkat kesalahan          |
| `rpc_request_duration_seconds{method}`         | Histogram | Distribusi latensi                     |
| `db.query.duration_ms{table}`                  | Histogram | Latensi ekor (tail latency) basis data |
| `outbound.duration_ms{provider}`               | Histogram | Performa pihak ketiga                  |
| `cache.hit_rate{cache}`                        | Gauge     | Efektivitas cache                      |
| `app.active_connections{transport}`            | Gauge     | Utilisasi sumber daya                  |
| `lifecycle.boot_ms`                            | Histogram | SLA boot                               |

Pasangan `rpc_requests_total` / `rpc_request_duration_seconds` dipancarkan
secara otomatis oleh `titan-metrics` (catatan: durasi menggunakan satuan
**detik**, mengikuti konvensi Prometheus). Sisanya adalah contoh nama
ilustratif untuk sinyal yang Anda hubungkan per layanan. Metrik kustom
ditujukan untuk besaran yang spesifik terhadap domain.

## Kebijakan peringatan {#alerting-policy}

Pasang peringatan pada:

- **Tingkat kesalahan** — `rpc_requests_total{status=error}` dibagi
  `rpc_requests_total` melebihi ambang batas.
- **Latensi** — `rpc_request_duration_seconds` p99 > SLO.
- **Kehabisan sumber daya** — connection pool penuh, kedalaman antrean tinggi.
- **Kesehatan** — status readiness berubah menjadi `unhealthy`.

Jangan pasang peringatan pada:

- Baris log individual (gunakan log untuk investigasi, bukan untuk peringatan).
- Perubahan laju counter yang bukan kesalahan (perubahan level info tidak
  perlu memicu panggilan darurat kepada siapa pun).
- Penyimpangan kosmetik (kenaikan latensi 5% adalah derau normal).

## Korelasi {#correlation}

Ketiga pilar saling berkorelasi melalui pengidentifikasi bersama:

- **`traceId`** — sama di seluruh setiap baris log dan setiap span dalam satu
  trace.
- **`service` / `method`** — label pada metrik, field pada log.
- **`userId` / `requestId`** — field pada log dan atribut span.

Dalam praktiknya: permintaan yang lambat di dasbor Anda (metrik) memiliki
`traceId`; ambil trace-nya (span) untuk melihat di mana waktu dihabiskan;
ambil log berdasarkan `traceId` untuk melihat apa yang terjadi di setiap span.

## Anti-pola {#anti-patterns}

- **Satu pilar saja.** Log saja: tidak bisa diagregasi. Metrik saja:
  tidak bisa diselidiki. Trace saja: tidak bisa dikuantifikasi. Gunakan ketiganya.
- **Log sebagai metrik.** Menghitung `grep error /var/log/app.log` itu
  lambat, rapuh, dan rentan kehilangan data. Pancarkan counter; pasang
  peringatan pada counter tersebut.
- **Metrik sebagai log.** Metrik dengan label `userId` adalah time series
  berkardinalitas tinggi yang membuat backend metrik meledak. Gunakan log
  untuk data per pengguna.
- **Tracing tanpa sampling.** Setiap span berakhir di collector; biayanya
  nyata. Lakukan sampling pada skala besar (relay menangani hal ini).

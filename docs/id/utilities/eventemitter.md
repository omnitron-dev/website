---
sidebar_position: 4
id: "id/utilities/eventemitter"
slug: "/id/docs/utilities/eventemitter"
title: "Pemancar Event"
description: "Pemancar event asinkron dengan pola paralel, serial, dan reduce."
locale: "id"
canonicalId: "utilities/eventemitter"
canonicalSha256: "68f3d536b02008db"
---

# @omnitron-dev/eventemitter {#omnitron-dev-eventemitter}

```bash
pnpm add @omnitron-dev/eventemitter
```

Pemancar event yang mengutamakan asinkron (implementasi kustom — tanpa dependensi `eventemitter3`) yang berfungsi di Node, Bun, dan browser. Menambahkan pola pemancaran paralel/serial/reduce di atas pemancar sinkron standar, serta subkelas `EnhancedEventEmitter` dengan wildcard, riwayat, metrik, dan penjadwalan.

Diverifikasi terhadap `packages/eventemitter/src/`.

## Mengapa tidak menggunakan pemancar sinkron biasa saja? {#why-not-just-a-plain-sync-emitter}

`EventEmitter` bawaan Node memanggil handler secara **sinkron** sesuai urutan pendaftaran. Hal itu tidak tepat untuk dua kasus umum:

1. **Handler asinkron yang perlu berjalan secara paralel** — pemancaran sinkron tidak menunggu; promise terlewat begitu saja melalui `.emit()`.
2. **Handler asinkron yang menghasilkan nilai turunan** — tidak ada cara bawaan untuk melakukan reduce.

Paket ini menyelesaikan keduanya. Antarmuka standar `on` / `once` / `emit` / `off` tetap dipertahankan; metode asinkron `emit*` bersifat tambahan.

## Mulai cepat {#quick-start}

```typescript
import { EventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EventEmitter();

bus.on('user.created', async (user) => {
  await sendWelcomeEmail(user);
});

await bus.emitParallel('user.created', newUser);
```

> Kelas dasar `EventEmitter` **tidak** bersifat generik terhadap peta event dan menggunakan pengetikan longgar `(event, ...args)`. Untuk event terpetakan yang aman terhadap tipe (`emitTyped`), wildcard, riwayat, dan metrik, gunakan `EnhancedEventEmitter<TEventMap>` (di bawah).

## Empat pola pemancaran {#four-emission-patterns}

| Metode | Perilaku | Kasus penggunaan |
| ------ | -------- | ---------------- |
| `emit(event, ...args)` | Sinkron, mengembalikan `boolean` | Fire-and-forget, handler sinkron |
| `emitParallel(event, ...args)` | Menunggu semua handler secara bersamaan; terselesaikan menjadi array hasil | Efek samping independen (email + log + analitik) |
| `emitSerial(event, ...args)` | Menunggu handler satu per satu sesuai urutan pendaftaran; terselesaikan menjadi array hasil | Pipeline yang peka terhadap urutan |
| `emitReduce(event, ...args)` | Merangkai handler; masing-masing menerima nilai kembalian sebelumnya | Membangun hasil secara bertahap melalui middleware |
| `emitReduceRight(event, ...args)` | Seperti `emitReduce` tetapi dengan urutan terbalik | Pipeline asosiatif kanan |

### `emitParallel` {#emitparallel}

```typescript
bus.on('order.placed', async (order) => sendConfirmation(order));
bus.on('order.placed', async (order) => updateInventory(order));
bus.on('order.placed', async (order) => trackAnalytics(order));

await bus.emitParallel('order.placed', order);
// All three handlers run concurrently; resolves when all complete.
// If any throws, the others still run; the error propagates.
```

### `emitSerial` {#emitserial}

```typescript
bus.on('migration.run', async () => createTables());
bus.on('migration.run', async () => seedDefaults());
bus.on('migration.run', async () => buildIndexes());

await bus.emitSerial('migration.run');
// Runs in order; awaits each before next.
// If one throws, subsequent handlers don't run.
```

### `emitReduce` {#emitreduce}

```typescript
bus.on('request.transform', async (req) => ({ ...req, signed: true }));
bus.on('request.transform', async (req) => ({ ...req, compressed: true }));
bus.on('request.transform', async (req) => ({ ...req, retries: 3 }));

const final = await bus.emitReduce('request.transform', initialReq);
// final = { ...initialReq, signed: true, compressed: true, retries: 3 }
```

Seed adalah argumen yang Anda teruskan setelah nama event; setiap handler menerima **nilai kembalian** dari handler sebelumnya sebagai argumennya. Bergaya middleware.

## Kontrol konkurensi {#concurrency-control}

```typescript
const bus = new EventEmitter(3);     // or: bus.setConcurrency(3)

bus.on('image.process', heavyTransform);

// Even if you emit 100 events in a tight loop, at most 3
// instances of heavyTransform run concurrently.
for (const img of images) {
  bus.emitParallel('image.process', img);
}
```

Berguna untuk menghindari lonjakan handler secara bersamaan yang mengakses sumber daya terbatas (koneksi basis data, API pihak ketiga, pekerjaan yang terikat CPU).

## Manajemen langganan {#subscription-management}

```typescript
const unsubscribe = bus.subscribe('user.created', handler);
// later:
unsubscribe();

// Or use once:
bus.once('user.created', handleFirstOnly);
```

`subscribe()` mengembalikan `() => void` — lebih bersih daripada `.off()` dalam pembersihan `useEffect` React.

## Langganan wildcard {#wildcard-subscriptions}

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();   // wildcards on by default; delimiter '.'

bus.on('user.*', (data, metadata) => {
  // wildcard handlers receive (data, metadata); the matched event
  // name is in metadata.event
  console.log(`user event: ${metadata.event}`, data);
});

bus.emit('user.created', user);    // matches
bus.emit('user.deleted', user);    // matches
bus.emit('order.placed', order);   // doesn't match
```

`EnhancedEventEmitter` (subkelas dari `EventEmitter`) menambahkan penanganan wildcard + namespace, beserta riwayat, metrik, dan penjadwalan. Konstruktornya menerima `{ wildcard?, delimiter?, concurrency? }` — wildcard diaktifkan kecuali `wildcard: false`. Gunakan `**` untuk mencocokkan lintas level pemisah.

## Riwayat {#history}

Riwayat sudah tertanam di dalam `EnhancedEventEmitter` — aktifkan, lalu lakukan kueri atau putar ulang:

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();
bus.enableHistory({ maxSize: 1_000, ttl: 60_000 });   // options: { maxSize?, ttl?, filter?, storage? }

bus.emit('user.created', user);

await bus.getHistory({ event: 'user.*' });   // EventFilter: { event?, from?, to?, tags?, correlationId? }
await bus.replay({ event: 'user.created' });
// Re-fires matching events through the bus (useful for debugging / disaster recovery)
```

Didukung oleh `MemoryEventStorage` (buffer terbatas) secara bawaan; teruskan `storage` kustom yang mengimplementasikan antarmuka `EventStorage`. Kelas `EventHistory` / `MemoryEventStorage` juga diekspor jika Anda ingin merangkai riwayat secara manual.

## Metrik {#metrics}

Metrik juga tertanam di dalam `EnhancedEventEmitter`:

```typescript
const bus = new EnhancedEventEmitter();
bus.enableMetrics({ slowThreshold: 100, sampleRate: 1 });

// Some time later:
const m = bus.getMetrics();
// {
//   eventsEmitted, eventsFailed,
//   eventCounts:       Map<event, count>,
//   errorCounts:       Map<event, count>,
//   avgProcessingTime: Map<event, ms>,
//   slowestEvents:     Array<{ event, duration }>,
//   listenerCount:     Map<event, count>,
//   memoryUsage,
// }

bus.getMetricsSummary();   // human-readable string
```

Jumlah per event, jumlah error, dan latensi. Kelas pengumpul yang mendasarinya diekspor sebagai `MetricsCollector`.

## Pemancaran terjadwal {#scheduled-emissions}

Penjadwalan sudah tertanam di dalam `EnhancedEventEmitter` melalui `schedule()`:

```typescript
const bus = new EnhancedEventEmitter();

// Fire once in 5 seconds:
bus.schedule('reminder.fire', { userId }, { delay: 5_000 });

// Fire at a specific time:
const id = bus.schedule('report.run', {}, { at: new Date('2026-01-01T00:00:00Z') });

// Cancel:
bus.cancelSchedule(id);
```

`ScheduleOptions` adalah `{ delay?, at?, cron?, retry?, persistent? }`. Kelas mandiri `EventScheduler` — `schedule(event, data, options, emitFn)`, `cancel(id)`, `cancelAll()` — juga diekspor.

## Tempat penggunaannya dalam stack {#where-its-used-in-the-stack}

| Modul | Kegunaan |
| ----- | -------- |
| `titan-events` | Fondasi dari `EventsService` / `EventBusService` |
| `titan-telemetry-relay` | Bus internal untuk entri telemetri (subkelas dari EventEmitter) |
| Omnitron daemon | Persinyalan antar-subsistem |
| `titan-pm` | Event siklus hidup proses (`process:crash`, `pool:scaled`, …) |
| `titan-discovery` | Event registri node |

## Kapan menggunakan paket ini dibandingkan `titan-events` {#when-to-use-this-vs-titan-events}

| Jika Anda… | Gunakan |
| ---------- | ------- |
| Membutuhkan pemancar dalam proses di satu kelas / modul | Paket ini secara langsung |
| Membutuhkan modul terintegrasi Titan dengan DI, validasi skema, persistensi | [`titan-events`](../titan/modules/events.mdx) |
| Membutuhkan event lintas proses dengan pengiriman setidaknya sekali | [`titan-notifications`](../titan/modules/notifications.mdx) |

Paket ini adalah **primitifnya**; `titan-events` adalah integrasi kerangka kerja di sekitarnya.

## Performa {#performance}

| Operasi | Waktu |
| ------- | ----- |
| `emit()` sinkron tunggal | < 1 μs (pencarian listener berbasis Map) |
| `emitParallel` dengan N handler asinkron | didominasi oleh handler paling lambat |
| `emitSerial` dengan N handler asinkron | jumlah seluruh handler + overhead Promise |
| Pencocokan wildcard | O(handlers) per pemancaran (pemindaian linear) |
| Berlangganan / berhenti berlangganan | O(1) |

## Lihat juga {#see-also}

- [titan-events](../titan/modules/events.mdx) — Modul Titan yang dibangun di atas paket ini
- [common](./common.md) — utilitas sejenis (`pLimit` menggerakkan pembatas konkurensi)

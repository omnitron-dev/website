---
sidebar_position: 4
id: "id/utilities/eventemitter"
slug: "/id/docs/utilities/eventemitter"
title: "Pemancar Event (eventemitter)"
description: "Pemancar event asinkron dengan pola paralel/serial/reduce."
locale: "id"
canonicalId: "utilities/eventemitter"
canonicalSha256: "fd6ee606235d437f"
---

# @omnitron-dev/eventemitter {#omnitron-dev-eventemitter}

```bash
pnpm add @omnitron-dev/eventemitter
```

Pemancar event yang mengutamakan asinkronisitas (implementasi kustom — tanpa dependensi `eventemitter3`) yang berjalan di Node, Bun, dan browser. Menambahkan pola pemancaran parallel/serial/reduce di atas pemancar sinkron standar, serta subkelas `EnhancedEventEmitter` dengan wildcard, riwayat, metrik, dan penjadwalan.

Diverifikasi terhadap `packages/eventemitter/src/`.

## Mengapa tidak menggunakan pemancar sinkron biasa saja? {#why-not-just-a-plain-sync-emitter}

`EventEmitter` bawaan Node memanggil handler secara **sinkron** sesuai urutan pendaftaran. Hal itu keliru untuk dua kasus umum:

1. **Handler asinkron yang perlu berjalan secara paralel** — pemancaran sinkron tidak melakukan await; promise lolos begitu saja melalui `.emit()`.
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

> `EventEmitter` dasar **tidak** bersifat generik terhadap peta event dan
> menggunakan pengetikan longgar `(event, ...args)`. Untuk event terpetakan yang aman secara tipe
> (`emitTyped`), wildcard, riwayat, dan metrik, gunakan
> `EnhancedEventEmitter<TEventMap>` (di bawah).

## Empat pola pemancaran {#four-emission-patterns}

| Metode | Perilaku | Kasus penggunaan |
| ------ | -------- | ---------------- |
| `emit(event, ...args)` | Sinkron, mengembalikan `boolean` | Fire-and-forget, handler sinkron |
| `emitParallel(event, ...args)` | Menunggu semua handler secara bersamaan; me-resolve menjadi array hasil | Efek samping independen (email + log + analitik) |
| `emitSerial(event, ...args)` | Menunggu handler satu per satu sesuai urutan pendaftaran; me-resolve menjadi array hasil | Pipeline yang sensitif terhadap urutan |
| `emitReduce(event, ...args)` | Merangkai handler; masing-masing menerima nilai kembalian sebelumnya | Membangun hasil melalui middleware |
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

Nilai awal (seed) adalah argumen yang Anda teruskan setelah nama event; setiap handler menerima **nilai kembalian** dari handler sebelumnya sebagai argumennya. Bergaya middleware.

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

Berguna untuk menghindari lonjakan handler yang mengakses sumber daya terbatas (koneksi database, API pihak ketiga, pekerjaan yang terikat CPU).

## Manajemen langganan {#subscription-management}

```typescript
const unsubscribe = bus.subscribe('user.created', handler);
// later:
unsubscribe();

// Or use once:
bus.once('user.created', handleFirstOnly);
```

`subscribe()` mengembalikan `() => void` — lebih rapi daripada `.off()` pada pembersihan `useEffect` React.

## Langganan wildcard {#wildcard-subscriptions}

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();   // wildcards on by default; delimiter '.'

bus.on('user.*', (data, metadata) => {
  // wildcard handlers receive (data, metadata); the matched event
  // name is in metadata.event
  console.log(`user event: ${metadata.event}`, data);
});

// Use emitEnhanced() / emitTyped() / emitAcknowledged() — plain sync emit()
// delegates to base EventEmitter.emit() and skips wildcards, metadata,
// history, and metrics.
await bus.emitEnhanced('user.created', user);    // matches
await bus.emitEnhanced('user.deleted', user);    // matches
await bus.emitEnhanced('order.placed', order);   // doesn't match
```

`EnhancedEventEmitter<TEventMap>` (subkelas dari `EventEmitter`) menambahkan penanganan wildcard + namespace, peta bertipe (`onTyped`, `emitTyped`), handler yang ditingkatkan (`onEnhanced`, `subscribeEnhanced`), pengiriman dengan konfirmasi (`emitAcknowledged`), batching (`subscribeBatch`), interceptor (`addInterceptor`), `throttle`/`debounce`, `dispose()`, ditambah riwayat, metrik, dan penjadwalan. Konstruktornya menerima `{ wildcard?, delimiter?, concurrency? }` — wildcard aktif kecuali `wildcard: false`. Gunakan `**` untuk mencocokkan lintas level pembatas (delimiter).

> **Penting:** Memanggil `.emit(event, ...args)` biasa pada
> `EnhancedEventEmitter` hanya memeriksa throttle/debounce dan langsung mendelegasikan
> ke `super.emit()` — metode tersebut **tidak pernah** mengirimkan event ke listener wildcard, melampirkan
> `metadata`, atau mencatat riwayat/metrik. Gunakan `emitEnhanced()`, `emitTyped()`,
> atau `emitAcknowledged()` untuk fitur-fitur tersebut. Perhatikan juga bahwa
> `EnhancedEventEmitter.emitReduce(event, data, initialValue, metadata?)` menerima
> tanda tangan argumen yang berbeda dari `EventEmitter.emitReduce(event, ...args)` dasar.

## Riwayat {#history}

Riwayat sudah terintegrasi ke dalam `EnhancedEventEmitter` — aktifkan, lalu kueri atau putar ulang:

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();
bus.enableHistory({ maxSize: 1_000, ttl: 60_000 });   // options: { maxSize?, ttl?, filter?, storage? }

await bus.emitEnhanced('user.created', user);

await bus.getHistory({ event: 'user.*' });   // EventFilter: { event?, from?, to?, tags?, correlationId? }
await bus.replay({ event: 'user.created' });
// Re-fires matching events through the bus (useful for debugging / disaster recovery)
```

Didukung oleh `MemoryEventStorage` (buffer terbatas) secara default; teruskan `storage` kustom yang mengimplementasikan antarmuka `EventStorage`. Kelas `EventHistory` / `MemoryEventStorage` juga diekspor jika Anda ingin merangkai riwayat secara manual.

## Metrik {#metrics}

Metrik juga sudah terintegrasi ke dalam `EnhancedEventEmitter`:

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

Jumlah per-event, jumlah error, latensi. Kelas kolektor yang mendasarinya diekspor sebagai `MetricsCollector`.

## Pemancaran terjadwal {#scheduled-emissions}

Penjadwalan sudah terintegrasi ke dalam `EnhancedEventEmitter` melalui `schedule()`:

```typescript
const bus = new EnhancedEventEmitter();

// Fire once in 5 seconds:
bus.schedule('reminder.fire', { userId }, { delay: 5_000 });

// Fire at a specific time:
const id = bus.schedule('report.run', {}, { at: new Date('2026-01-01T00:00:00Z') });

// Cancel:
bus.cancelSchedule(id);
```

`ScheduleOptions` mendukung `{ delay?, at?, cron?, retry? }`. Semua pemancaran terjadwal sepenuhnya tersimpan di memori dan akan hilang saat proses dimulai ulang (properti opsional `persistent` hanya ada pada antarmuka TypeScript dan **tidak diimplementasikan**). Kelas mandiri `EventScheduler` — `schedule(event, data, options, emitFn)`, `cancel(id)`, `cancelAll()` — juga diekspor.

## Di mana digunakan dalam stack {#where-its-used-in-the-stack}

| Modul | Kegunaan |
| ----- | -------- |
| `titan-events` | Fondasi dari `EventsService` / `EventBusService` |
| `titan-telemetry-relay` | Bus internal untuk entri telemetri (subkelas dari EventEmitter) |
| Daemon Omnitron | Pensinyalan antar-subsistem |
| `titan-pm` | Event siklus hidup proses (`process:crash`, `pool:scaled`, …) |
| `titan-discovery` | Event registri node |

## Kapan menggunakan ini vs `titan-events` {#when-to-use-this-vs-titan-events}

| Jika Anda… | Gunakan |
| ---------- | ------- |
| Membutuhkan pemancar dalam-proses di satu kelas / modul | Paket ini secara langsung |
| Membutuhkan modul terintegrasi Titan dengan DI, validasi skema, persistensi | [`titan-events`](../titan/modules/events.mdx) |
| Membutuhkan event lintas-proses dengan pengiriman minimal-sekali (at-least-once) | [`titan-notifications`](../titan/modules/notifications.mdx) |

Paket ini adalah **primitif**; `titan-events` adalah integrasi kerangka kerja di atasnya.

## Performa {#performance}

| Operasi | Waktu |
| ------- | ----- |
| `emit()` sinkron tunggal | < 1 μs (pencarian listener berbasis Map) |
| `emitParallel` dengan N handler asinkron | didominasi oleh handler yang paling lambat |
| `emitSerial` dengan N handler asinkron | jumlah seluruh handler + overhead Promise |
| Pencocokan wildcard | O(handlers) per pemancaran (pemindaian linear) |
| Berlangganan / berhenti berlangganan | O(1) |

## Lihat juga {#see-also}

- [titan-events](../titan/modules/events.mdx) — Modul Titan yang dibangun di atas paket ini
- [common](./common.md) — utilitas saudara (`pLimit` menggerakkan pembatas konkurensi)

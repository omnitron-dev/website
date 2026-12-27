---
sidebar_position: 5
id: "id/titan/application/events"
slug: "/id/docs/titan/application/events"
title: "Event Aplikasi"
description: "Bus event framework — apa yang dipicu, apa yang perlu disubscribe, dan apa yang perlu diabaikan."
locale: "id"
canonicalId: "titan/application/events"
canonicalSha256: "eef849f0b9763539"
---

# Event Aplikasi {#application-events}

Kernel memancarkan sekumpulan event bertipe melalui bus event `Application`. Lakukan subscribe saat Anda perlu mengamati perilaku framework atau menginstrumentasikan runtime.

## API {#api}

```typescript
import { ApplicationEvent } from '@omnitron-dev/titan';

app.on(ApplicationEvent.Started, (data) => { /* … */ });
app.off(ApplicationEvent.Started, handler);
app.once(ApplicationEvent.Started, (data) => { /* … */ });
app.emit('user.created', { id, email });   // user events too
```

`on` menerima nilai enum `ApplicationEvent` bertipe (atau string untuk event kustom). Handler menerima `(data, meta?)` di mana `meta` membawa metadata event. Nilai kembalian handler diabaikan.

## Event yang dipancarkan framework {#framework-emitted-events}

| Enum                              | Nilai string             | Payload (seperti yang dipancarkan kernel)        |
| --------------------------------- | ------------------------ | ------------------------------------------------ |
| `ApplicationEvent.Starting`       | `'starting'`             | _(tidak ada)_                                    |
| `ApplicationEvent.Started`        | `'started'`              | _(tidak ada)_                                    |
| `ApplicationEvent.Stopping`       | `'stopping'`             | _(tidak ada)_                                    |
| `ApplicationEvent.Stopped`        | `'stopped'`              | _(tidak ada)_                                    |
| `ApplicationEvent.Error`          | `'error'`                | `Error` mentah (atau `{ error }` dari bus)       |
| `ApplicationEvent.ModuleRegistered` | `'module:registered'`  | `{ module }`                                     |
| `ApplicationEvent.ModuleStarted`  | `'module:started'`       | `{ module }`                                     |
| `ApplicationEvent.ModuleStopped`  | `'module:stopped'`       | `{ module }`                                     |
| `ApplicationEvent.ConfigChanged`  | `'config:changed'`       | `{ config }` (rekonfigurasi penuh) atau `{ key, value }` (`setConfig`) |
| `ApplicationEvent.HealthCheck`    | `'health:check'`         | _(dicadangkan; tidak dipancarkan oleh kernel itu sendiri)_ |
| `ApplicationEvent.Signal`         | `'signal'`               | `{ signal }`                                     |
| `ApplicationEvent.UncaughtException` | `'uncaughtException'` | `{ error }` (atau `{ error, recovered: true }`)    |
| `ApplicationEvent.UnhandledRejection` | `'unhandledRejection'` | `{ reason, promise }`                          |
| `ApplicationEvent.StateSave`      | `'state:save'`           | _(tidak ada)_                                    |
| `ApplicationEvent.ShutdownStart`  | `'shutdown:start'`       | `{ reason, details }`                            |
| `ApplicationEvent.ShutdownComplete` | `'shutdown:complete'`  | `{ reason, success }`                            |
| `ApplicationEvent.ShutdownError`  | `'shutdown:error'`       | `{ reason, error }`                              |
| `ApplicationEvent.ShutdownTaskComplete` | `'shutdown:task:complete'` | `{ task }`                               |
| `ApplicationEvent.ShutdownTaskError` | `'shutdown:task:error'` | `{ task, error }`                               |
| `ApplicationEvent.LifecyclePhaseEvent` | `'lifecycle:phase'`   | `LifecyclePhaseEvent` (`{ phase, kind, taskName?, error?, … }`) |
| `ApplicationEvent.ProcessExit`    | `'process:exit'`         | `{ code }`                                       |
| `ApplicationEvent.Custom`         | `'custom'`               | bergantung pada pemancar (emitter)               |

Enum lengkapnya diekspor sebagai `ApplicationEvent` dari
`@omnitron-dev/titan/application` atau melalui root barrel.

## Handler bertipe {#typed-handlers}

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.counter('app.shutdown', { reason, success: String(success) }).inc();
});
```

Tipe data adalah apa yang benar-benar dipancarkan kernel untuk event tersebut; bentuk field yang tepat dapat berubah antar versi minor, sehingga handler yang membaca field bersarang dalam sebaiknya bersifat defensif (gunakan optional chaining).

## Event kustom {#custom-events}

Modul dapat memancarkan dan melakukan subscribe terhadap event miliknya sendiri. Nama event berupa string bebas; payload diberi tipe oleh pemancar (emitter).

```typescript
app.emit('user.created', { id, email });

app.on('user.created', (data) => { /* … */ });
```

Gunakan seperlunya saja. Untuk event domain antar layanan, lebih baik gunakan modul [`titan-events`](../modules/events) — modul ini memberi Anda validasi skema, pengiriman terjadwal, dan komposisi handler terstruktur. Bus event aplikasi ditujukan untuk pensinyalan *tingkat framework* dan notifikasi ringan ad-hoc, bukan untuk alur kerja bisnis.

## Langganan umum {#common-subscriptions}

### Waktu boot {#boot-timing}

`Started` tidak membawa payload — baca `app.uptime` (ms sejak mulai) saat event tersebut dipicu:

```typescript
app.on(ApplicationEvent.Started, () => {
  metrics.histogram('app.boot.ms').observe(app.uptime);
});
```

### Sinyal crash {#crash-signals}

`Error` mengirimkan `Error` mentah (bus event dalam proses mungkin membungkusnya sebagai `{ error }` — bersikaplah defensif):

```typescript
app.on(ApplicationEvent.Error, (data) => {
  const error = data instanceof Error ? data : (data as { error?: Error }).error;
  oncall.page({ message: 'Titan lifecycle error', error });
});
```

### Audit perubahan konfigurasi {#config-change-audit}

```typescript
app.on(ApplicationEvent.ConfigChanged, (data) => {
  // `{ config }` on a full reconfigure, `{ key, value }` on setConfig().
  audit.log('config.changed', data);
});
```

### Pencatatan shutdown {#shutdown-bookkeeping}

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.counter('app.shutdown', { reason, success: String(success) }).inc();
});
```

## Jaminan urutan event {#event-ordering-guarantees}

- Event framework untuk fase yang sama dipicu sesuai urutan dependensi (sama seperti hook itu sendiri).
- Event yang dipancarkan dari dalam handler akan dimasukkan ke antrean; event tersebut dijalankan setelah handler saat ini selesai (return).
- `emit` **tidak** menunggu (await) handler. Untuk koordinasi sinkron, gunakan hook siklus hidup sebagai gantinya.

## Anti-pola {#anti-patterns}

- **Mengubah state aplikasi dari dalam handler.** Handler adalah pengamat (observer). Jika Anda mendapati diri Anda memulai / menghentikan provider dari sebuah handler, kemungkinan besar yang Anda butuhkan adalah hook siklus hidup.
- **Pekerjaan async berdurasi lama di dalam handler.** Handler tidak ditunggu (awaited). Handler `async` yang melakukan pekerjaan berat tetap akan berjalan, tetapi bus event tidak akan menunda event berikutnya karenanya. Untuk pekerjaan berdurasi lama, gunakan job terjadwal dan picu dari handler.
- **Memperlakukan event pengguna sebagai transport.** Bus event aplikasi berjalan di dalam proses (in-process) dan tidak memiliki jaminan pengiriman. Untuk event lintas proses, gunakan `titan-events` melalui redis atau modul notifikasi.

[Mendefinisikan modul](../modules-system/defining-modules.md) menjelaskan di mana mendaftarkan provider yang memancarkan dan menangani event.

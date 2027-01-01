---
sidebar_position: 5
id: "id/titan/application/events"
slug: "/id/docs/titan/application/events"
title: "Event Aplikasi"
description: "Event bus framework — event apa saja yang dipicu, mana yang perlu Anda subscribe, dan mana yang sebaiknya diabaikan."
locale: "id"
canonicalId: "titan/application/events"
canonicalSha256: "62090be699f21db4"
---

# Event Aplikasi {#application-events}

Kernel memancarkan sekumpulan event bertipe melalui event bus `Application`. Lakukan subscribe saat Anda perlu mengamati perilaku framework atau menginstrumentasi runtime.

## API {#api}

```typescript
import { ApplicationEvent } from '@omnitron-dev/titan';

app.on(ApplicationEvent.Started, (data) => { /* … */ });
app.off(ApplicationEvent.Started, handler);
app.once(ApplicationEvent.Started, (data) => { /* … */ });
app.emit(ApplicationEvent.Custom, { type: 'user.created', id, email });
```

`on`, `once`, dan `off` bertipe nilai enum `ApplicationEvent` (sedangkan `emit` dan `emitAsync` menerima `ApplicationEvent | string`). Handler menerima `(data, meta?)` di mana `meta` membawa metadata event. Nilai kembalian handler diabaikan.

## Event yang dipicu framework {#framework-emitted-events}

| Enum                                   | Nilai string               | Payload (seperti yang dipancarkan oleh kernel)                     |
| -------------------------------------- | -------------------------- | ------------------------------------------------------------------ |
| `ApplicationEvent.Starting`            | `'starting'`               | _(tidak ada)_                                                      |
| `ApplicationEvent.Started`             | `'started'`                | _(tidak ada)_                                                      |
| `ApplicationEvent.Stopping`            | `'stopping'`               | _(tidak ada)_                                                      |
| `ApplicationEvent.Stopped`             | `'stopped'`                | _(tidak ada)_                                                      |
| `ApplicationEvent.Error`               | `'error'`                  | `Error` mentah (atau `{ error }` dari bus)                         |
| `ApplicationEvent.ModuleRegistered`    | `'module:registered'`      | `{ module }`                                                       |
| `ApplicationEvent.ModuleStarted`       | `'module:started'`         | `{ module }`                                                       |
| `ApplicationEvent.ModuleStopped`       | `'module:stopped'`         | `{ module }`                                                       |
| `ApplicationEvent.ConfigChanged`       | `'config:changed'`         | `{ config }` (konfigurasi ulang penuh) atau `{ key, value }` (`setConfig`) |
| `ApplicationEvent.HealthCheck`         | `'health:check'`           | _(dicadangkan; tidak dipancarkan oleh kernel itu sendiri)_         |
| `ApplicationEvent.Signal`              | `'signal'`                 | `{ signal }`                                                       |
| `ApplicationEvent.UncaughtException`   | `'uncaughtException'`      | `{ error }` (atau `{ error, recovered: true }`)                    |
| `ApplicationEvent.UnhandledRejection`  | `'unhandledRejection'`     | `{ reason, promise }` (atau `{ reason, promise, recovered: true }` untuk rejection operasional yang berhasil dipulihkan) |
| `ApplicationEvent.StateSave`           | `'state:save'`             | _(tidak ada)_                                                      |
| `ApplicationEvent.ShutdownStart`       | `'shutdown:start'`         | `{ reason, details }`                                              |
| `ApplicationEvent.ShutdownComplete`    | `'shutdown:complete'`      | `{ reason, success }`                                              |
| `ApplicationEvent.ShutdownError`       | `'shutdown:error'`         | `{ reason, error }`                                                |
| `ApplicationEvent.ShutdownTaskComplete`| `'shutdown:task:complete'` | `{ task }`                                                         |
| `ApplicationEvent.ShutdownTaskError`   | `'shutdown:task:error'`    | `{ task, error }`                                                  |
| `ApplicationEvent.LifecyclePhaseEvent` | `'lifecycle:phase'`        | `LifecyclePhaseEvent` (`{ phase, kind, taskName?, error?, … }`)    |
| `ApplicationEvent.ProcessExit`         | `'process:exit'`           | `{ code }`                                                         |
| `ApplicationEvent.Custom`              | `'custom'`                 | bergantung pada emitter                                            |

Enum lengkap diekspor sebagai `ApplicationEvent` dari `@omnitron-dev/titan/application` atau melalui root barrel.

## Handler bertipe {#typed-handlers}

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.recordTyped('counter', 'app_shutdown_total', {
    app:     'my-api',
    reason,
    success: String(success),
  }, 1);
});
```

Tipe data tersebut adalah tipe yang benar-benar dipancarkan oleh kernel untuk event tersebut; bentuk field pastinya dapat berubah antar versi minor, sehingga handler yang membaca field bersarang dalam sebaiknya bersifat defensif (gunakan optional chaining).

## Event kustom {#custom-events}

Modul dapat memancarkan payload kustom pada `ApplicationEvent.Custom` (atau melakukan cast nama event string kustom ke `ApplicationEvent` saat melakukan subscribe, karena `on` / `once` / `off` membatasi tipe parameternya ke `ApplicationEvent` sementara `emit` / `emitAsync` menerima `ApplicationEvent | string`):

```typescript
app.emit(ApplicationEvent.Custom, { type: 'user.created', id, email });
app.on(ApplicationEvent.Custom, (data) => { /* … */ });

// Or with a custom string channel (requires cast on `on` in strict TS):
app.emit('user.created', { id, email });
app.on('user.created' as ApplicationEvent, (data) => { /* … */ });
```

Gunakan seperlunya saja. Untuk domain event antar layanan, pilih modul [`titan-events`](../modules/events) — modul ini memberi Anda validasi skema, pengiriman terjadwal, dan komposisi handler yang terstruktur. Event bus aplikasi ditujukan untuk pensinyalan *tingkat framework* dan notifikasi ringan ad-hoc, bukan untuk alur kerja bisnis.

## Subscription umum {#common-subscriptions}

### Pencatatan waktu boot {#boot-timing}

`Started` tidak membawa payload — baca `app.uptime` (ms sejak mulai) tepat saat event dipicu:

```typescript
app.on(ApplicationEvent.Started, () => {
  metrics.recordTyped('histogram', 'app_boot_ms', { app: 'my-api' }, app.uptime);
});
```

### Sinyal crash {#crash-signals}

`Error` mengirimkan `Error` mentah (event bus dalam proses mungkin membungkusnya sebagai `{ error }` — bersikaplah defensif):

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
  metrics.recordTyped('counter', 'app_shutdown_total', {
    app:     'my-api',
    reason,
    success: String(success),
  }, 1);
});
```

## Jaminan urutan event {#event-ordering-guarantees}

- Event framework untuk fase yang sama dipicu sesuai urutan dependensi
  (sama seperti hook-nya sendiri).
- Event yang dipancarkan dari dalam sebuah handler dikirim secara **sinkron
  dan re-entrant** (tidak ada antrean internal — listener untuk event bersarang
  langsung berjalan sebelum `emit()` kembali ke handler luar).
- `emit` **tidak** melakukan await terhadap handler. Untuk koordinasi sinkron,
  gunakan lifecycle hook sebagai gantinya.

## Anti-pattern {#anti-patterns}

- **Mengubah state aplikasi dari dalam handler.** Handler adalah
  observer. Jika Anda mendapati diri Anda menyalakan / menghentikan provider
  dari dalam handler, kemungkinan besar yang Anda butuhkan adalah lifecycle hook.
- **Pekerjaan asinkron berdurasi lama di dalam handler.** Handler tidak
  ditunggu (awaited). Handler `async` yang melakukan pekerjaan berat akan tetap berjalan,
  tetapi event bus tidak akan menunda event berikutnya untuk menunggunya. Untuk
  pekerjaan yang memakan waktu lama, gunakan pekerjaan terjadwal dan picu dari handler.
- **Memperlakukan event pengguna sebagai transport.** Event bus aplikasi
  bersifat in-process dan tidak memiliki jaminan pengiriman. Untuk
  event lintas proses, gunakan `titan-events` melalui redis atau modul
  notifikasi.

[Mendefinisikan modul](../modules-system/defining-modules.md) menjelaskan di mana mendaftarkan provider yang memancarkan dan menangani event.

---
sidebar_position: 3
id: "id/titan/application/shutdown"
slug: "/id/docs/titan/application/shutdown"
title: "Penghentian Terkendali"
description: "Penghentian bertahap dengan jaminan keluar paksa."
locale: "id"
canonicalId: "titan/application/shutdown"
canonicalSha256: "f99875d408b51cd2"
---

# Penghentian Terkendali {#graceful-shutdown}

Sistem produksi harus berhenti dengan bersih dalam tiga kondisi:

1. Orkestrator mengirim `SIGTERM` (deploy, pengurangan skala, mulai ulang).
2. Operator menekan Ctrl-C (`SIGINT`).
3. Supervisor proses memberi sinyal muat ulang (`SIGHUP`).

Titan menangani ketiganya dengan koordinator penghentian bertahap yang
menjamin keluar paksa dalam `gracefulShutdownTimeout`, terlepas
dari pekerjaan yang masih berlangsung.

## Penghentian berbasis hook {#hook-driven-shutdown}

Untuk sebagian besar provider, Anda tidak mendaftarkan tugas penghentian secara langsung —
Anda mengimplementasikan `OnStop` dan/atau `OnDestroy`:

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnStop, OnDestroy {
  async onStop()    { await this.queue.drain(); }
  async onDestroy() { await this.metrics.flush(); }
}
```

Koordinator penghentian menjalankan `onStop` dalam urutan dependensi terbalik,
lalu `onDestroy` dalam urutan yang sama, kemudian memberikan jaminan
keluar paksa terakhir.

## Memicu penghentian {#triggering-shutdown}

| Sumber                     | Efek                                                        |
| -------------------------- | ----------------------------------------------------------- |
| `await app.stop()`         | Terprogram; alasan = `ShutdownReason.Manual`                |
| `SIGTERM`                  | Penghentian orkestrator standar; alasan = `SIGTERM`         |
| `SIGINT`                   | Ctrl-C; alasan = `SIGINT`                                   |
| `SIGHUP`                   | Muat ulang; alasan = `SIGHUP`                               |
| Eksepsi tak tertangkap     | alasan = `UncaughtException`                                |
| Penolakan tak tertangani   | alasan = `UnhandledRejection`                               |

Alasan (dari enum `ShutdownReason`): `Manual`, `SIGTERM`, `SIGINT`,
`SIGHUP`, `Signal`, `UncaughtException`, `UnhandledRejection`,
`Timeout`, `Error`, `Reload`, `Upgrade`, `Maintenance`.

## Opsi `app.stop()` {#appstop-options}

`IShutdownOptions` adalah `{ timeout?, force?, graceful?, signal? }`:

```typescript
await app.stop({
  timeout:  10_000,   // override gracefulShutdownTimeout for this call
  force:    false,    // true → swallow hook/task/module errors, push to Stopped
  graceful: true,     // false → a module-stop error aborts (unless force)
});
```

Pemanggilan `app.stop()` secara langsung selalu melaporkan `ShutdownReason.Manual` ke
handler tugas penghentian dan event `ShutdownComplete`. Varian alasan
(`SIGTERM`, `Maintenance`, …) berasal dari jalur sinyal/terprogram
yang memanggil entri internal `shutdown(reason)`, bukan dari
field `reason` pada `stop()`.

Saat memanggil `app.stop({ timeout })` secara langsung dengan `timeout` positif yang terbatas
dan `force` tidak disetel atau `false`, Titan menghitung satu batas waktu monotonik
(`performance.now() + timeout`) dan membagi sisa anggaran tersebut ke setiap
fase penghentian terkendali: pengurasan Netron masuk, hook penghentian berurutan terbalik (dibatasi pada
`Math.min(remaining, hook.timeout)`), tugas penghentian pengguna, pembongkaran instance DI,
`onStop` dan `onDestroy` modul, penghentian transport Netron, handler pembersihan, dan
giliran flush logger terakhir. Pemblokiran event-loop sinkron yang menghabiskan batas waktu
terdeteksi segera setelah kontrol kembali; error batas waktu selama
pembuangan container, pembongkaran modul, penghentian Netron, atau pembersihan akan diteruskan keluar alih-alih
ditelan, dan handler pembersihan berikutnya tidak dimulai. Memberikan `force: true`
mempertahankan timeout per langkah secara best-effort. Penghentian yang dipicu sinyal tetap menggunakan
`gracefulShutdownTimeout` (default `30_000` ms).

## Menguras pekerjaan Netron {#draining-netron-work}

Sebelum pembongkaran provider, gerbang masuk menolak panggilan baru, pembacaan/penulisan properti, dan tugas Netron dengan `SHUTTING_DOWN`. Pekerjaan yang sudah diterima tetap dihitung hingga hasil atau error-nya ditulis ke transport. Proses pengurasan memiliki batas waktu; proses ini tidak dapat menjanjikan penyelesaian operasi yang berlangsung lebih lama dari proses penghentian.

Jika koneksi terputus lebih dulu, pemanggil yang tertunda menerima `TransportLostError` beserta ID paket alih-alih menunggu timeout permintaan. Respons yang hilang tidak mengungkapkan apakah suatu mutasi telah di-commit. Netron tidak memutar ulangnya secara otomatis. Lakukan rekonsiliasi berdasarkan ID operasi atau state, dan coba lagi hanya berdasarkan kontrak idempotensi yang ditentukan aplikasi.

Menghentikan Netron juga membatalkan handshake yang belum selesai dan timer koneksi ulang. Stream berumur panjang dan langganan event terikat pada koneksi aslinya dan harus dibuka kembali secara eksplisit; gunakan jurnal tahan lama (durable journal) atau outbox ketika pesan harus bertahan melewati koneksi tersebut.

## Tugas penghentian kustom {#custom-shutdown-tasks}

Untuk tugas yang tidak termasuk dalam satu provider tertentu, daftarkan
langsung pada aplikasi:

```typescript
import { ShutdownPriority } from '@omnitron-dev/titan';

app.registerShutdownTask({
  id:       'audit.flush',
  name:     'Flush audit log',
  priority: ShutdownPriority.High,
  timeout:  5_000,
  handler:  async () => {
    await auditClient.flush();
  },
});

// Later, if you no longer want this task:
app.unregisterShutdownTask('audit.flush');
```

`ShutdownPriority` adalah enum numerik (lebih kecil = berjalan lebih dulu):
`First (0)`, `VeryHigh (10)`, `High (20)`, `AboveNormal (30)`,
`Normal (50)`, `BelowNormal (70)`, `Low (80)`, `VeryLow (90)`,
`Last (100)`.

### Penyelesaian dan batas waktu {#completion-and-deadlines}

Handler penghentian yang melakukan reject dianggap telah selesai. Jika bersifat nonkritis, Titan mencatat
kegagalannya dan melanjutkan pembersihan. Handler yang batas waktunya habis mungkin masih
menulis atau menggunakan dependensi. Hasil tersebut adalah penghentian tidak lengkap, bahkan ketika
`critical` bernilai false: tugas berikutnya dan fase pembuangan tidak dimulai, dan
penghentian me-reject dengan `LifecycleTimeoutError`. Controller mandiri keluar
dengan kode bukan nol. Fase yang gagal tidak memancarkan `phase-finish`.

Tugas paralel yang sudah diterima digabungkan dalam anggaran fase. Tugas sekuensial
menerima sisa anggaran fase secara langsung (dibatasi oleh timeout tugas yang lebih singkat)
menggunakan pewaktuan monotonik `performance.now()`; jika anggaran fase habis
sebelum tugas sekuensial dimulai, `LifecycleController` memancarkan `phase-timeout`
tanpa `taskName` dan melempar `LifecycleTimeoutError`, dan pemblokiran sinkron
yang melewati batas tugas juga dilaporkan saat penyelesaian (settlement). Kegagalan kritis
mempertahankan penyebabnya; beberapa kegagalan digabungkan (diagregasi). Application
menggunakan hasil controller yang sama, tanpa timer kedua atau inferensi dari
event telemetri. Pemanggil menerima kontrak penyelesaian yang sama baik saat menggunakan
controller mandiri maupun tugas penghentian Application.

Batas waktu tidak dapat menghentikan JavaScript sembarang atau menarik kembali penulisan jarak jauh.
Host tersemat harus memperlakukan penghentian tidak lengkap sebagai kegagalan dan menghindari penggunaan ulang atau
pembuangan resource yang mungkin masih diakses oleh pekerjaan yang belum selesai. Kebijakan penghentian paksa
eksplisit terpisah dari penyelesaian terkendali. Jangan mencoba ulang efek bisnis yang mengalami timeout
tanpa bukti penerima atau kontrak idempotensi.

## `LifecycleController` Mandiri (`@omnitron-dev/titan/lifecycle`) {#standalone-lifecycle-controller}

Skrip dan proses worker yang tidak mem-boot `Application` Titan secara penuh dapat menggunakan
koordinator penghentian bertahap yang sama secara langsung dari `@omnitron-dev/titan/lifecycle`
(`LifecycleController`, `LifecycleTimeoutError`, `bucketOf`, `LifecycleControllerOptions`,
`LifecyclePhase`, `LifecyclePhaseEvent`):

```typescript
import {
  LifecycleController,
  LifecycleTimeoutError,
  bucketOf,
} from '@omnitron-dev/titan/lifecycle';

const lifecycle = new LifecycleController({
  bucketTimeoutMs: 10_000,
  totalTimeoutMs: 30_000,
  onPhaseEvent: (ev) => {
    console.info(ev.phase, ev.kind);
  },
});

const drainPhase = bucketOf(20); // maps numeric priority to its LifecyclePhase bucket
lifecycle.register({
  id: 'drain-worker',
  name: `drain-worker (${drainPhase})`,
  priority: 20,
  handler: async () => {
    // flush buffers and close connections
  },
});

lifecycle.installSignalHandlers();

export async function stopWorker() {
  try {
    await lifecycle.shutdown('manual');
  } catch (err) {
    if (err instanceof LifecycleTimeoutError) throw err;
    throw err;
  }
}
```

Gunakan `setExitOverride(fn)` dalam pengujian agar `LifecycleController` melaporkan kode
keluarnya alih-alih menghentikan proses test runner.

## Jaminan keluar paksa {#the-hard-exit-guarantee}

Koordinator menjalankan timer watchdog untuk keseluruhan penghentian:

```typescript
gracefulShutdownTimeout: 30_000  // default
```

Jika timer terpicu sebelum penghentian selesai, proses keluar
dengan kode bukan nol. Handler yang bermasalah tidak dapat menahan proses tetap
hidup selamanya.

> **Mengapa ini penting.** Satu `await db.disconnect()` yang macet
> karena koneksi setengah tertutup dapat menyebabkan deadlock pada seluruh
> proses. Di produksi, hal ini berarti loop restart orkestrator
> terhenti; deploy menggantung; tim on-call mendapat peringatan. Keluar paksa
> jelas lebih baik: penghentian paksa dapat dipulihkan, sedangkan macet tanpa batas
> tidak dapat dipulihkan.

## Menonaktifkan auto-binding {#disabling-auto-binding}

Jika Anda menyematkan Titan di dalam proses Node.js yang lebih besar (test harness,
framework lain, renderer Electron), setel
`disableGracefulShutdown: true`. Titan tidak akan mengikat handler
sinyal; Anda memanggil `app.stop()` sendiri.

```typescript
const app = await Application.create({
  modules: [AppModule],
  disableGracefulShutdown: true,
});
```

## Observabilitas {#observability}

Koordinator penghentian memancarkan event-event berikut melalui bus event
Application:

| Event                                | Payload                                       |
| ------------------------------------ | --------------------------------------------- |
| `ApplicationEvent.ShutdownStart`     | `{ reason, details }`                         |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }`                                 |
| `ApplicationEvent.ShutdownTaskError` | `{ task, error }`                             |
| `ApplicationEvent.ShutdownComplete`  | `{ reason, success }`                         |
| `ApplicationEvent.ShutdownError`     | `{ reason, error }`                           |

Pewaktuan per fase mengalir melalui `ApplicationEvent.LifecyclePhaseEvent`
(sebuah `LifecyclePhaseEvent` dengan field `phase`, `kind`, dan pewaktuan), yang
merupakan tempat histogram durasi seharusnya berada. Berlanggananlah di produksi untuk mencatat
hasil penghentian:

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.counter('app.shutdown', { reason, success: String(success) }).inc();
});
```

## Anti-pola {#anti-patterns}

- **Pekerjaan berdurasi lama di luar `onStop`/`onDestroy`.** Apa pun yang
  perlu dibersihkan saat penghentian harus dikaitkan melalui antarmuka siklus hidup,
  bukan dimulai dengan `setTimeout`.
- **Menangkap error dalam tugas penghentian lalu melanjutkan.** Tugas yang gagal
  harus dibiarkan gagal (dan biarkan koordinator melanjutkan atau melakukan eskalasi),
  bukan menelannya secara diam-diam. Koordinator sudah mengisolasi kegagalan.
- **Memulai pekerjaan asinkron baru saat penghentian.** Framework tidak dapat menunggu
  promise yang tidak Anda kembalikan. Jika Anda menjalankan `setTimeout` untuk sesuatu
  selama penghentian, hal tersebut akan dihentikan paksa saat keluar paksa.
- **Kode sinkron yang memblokir dalam waktu lama.** Koordinator hanya dapat memberi timeout
  pada pekerjaan asinkron. Loop CPU sinkron selama 30 detik tidak akan diinterupsi.

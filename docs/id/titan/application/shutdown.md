---
sidebar_position: 3
id: "id/titan/application/shutdown"
slug: "/id/docs/titan/application/shutdown"
title: "Penghentian Terkendali"
description: "Penghentian bertahap dengan jaminan keluar paksa."
locale: "id"
canonicalId: "titan/application/shutdown"
canonicalSha256: "d0fad211651e770b"
---

# Penghentian Terkendali {#graceful-shutdown}

Sistem produksi harus berhenti secara bersih dalam tiga kondisi:

1. Orkestrator mengirimkan `SIGTERM` (deploy, scale-down, restart).
2. Operator menekan Ctrl-C (`SIGINT`).
3. Supervisor proses mengirimkan sinyal reload (`SIGHUP`).

Titan menangani ketiganya dengan koordinator penghentian bertahap yang
menjamin keluar paksa dalam batas `gracefulShutdownTimeout`, terlepas
dari pekerjaan yang sedang berjalan (*in-flight*).

## Penghentian berbasis hook {#hook-driven-shutdown}

Untuk sebagian besar provider, Anda tidak mendaftarkan tugas penghentian secara langsung —
implementasikan `OnDestroy` (`onDestroy()` / `dispose()` / `@PreDestroy`) pada
provider, dan `onStop(app)` pada kelas `@Module` (atau `app.onStop(...)`) untuk
pekerjaan penghentian di tingkat modul. (Nexus DI memanggil `onDestroy()` / `dispose()` pada
provider `@Injectable()` / `@Service()`, bukan `onStop()`, dan jika sebuah provider
mendefinisikan baik `dispose()` maupun `onDestroy()`, hanya `dispose()` yang dijalankan.)

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnDestroy {
  async onDestroy() {
    await this.queue.drain();
    await this.metrics.flush();
  }
}
```

Koordinator penghentian menguras pekerjaan Netron yang masuk, menjalankan hook `app.onStop()`
dan tugas penghentian kustom, membuang (*dispose*) instance provider DI (`onDestroy` /
`dispose`) serta menjalankan hook `onStop` / `onDestroy` modul dalam urutan dependensi
terbalik, lalu memberlakukan jaminan keluar paksa terakhir.

## Memicu penghentian {#triggering-shutdown}

| Sumber                     | Efek                                                        |
| -------------------------- | ----------------------------------------------------------- |
| `await app.stop()`         | Terprogram; reason = `ShutdownReason.Manual`                |
| `SIGTERM`                  | Penghentian orkestrator standar; reason = `SIGTERM`         |
| `SIGINT`                   | Ctrl-C; reason = `SIGINT`                                   |
| `SIGHUP`                   | Reload; reason = `SIGHUP`                                   |
| Exception tak tertangkap   | reason = `UncaughtException`                                |
| Rejection tak tertangani   | reason = `UnhandledRejection`                               |

Alasan (dari enum `ShutdownReason`): `Manual`, `SIGTERM`, `SIGINT`,
`SIGHUP`, `Signal`, `UncaughtException`, `UnhandledRejection`,
`Timeout`, `Error`, `Reload`, `Upgrade`, `Maintenance`.

## Opsi `app.stop()` {#appstop-options}

`IShutdownOptions` adalah `{ timeout?, drainTimeout?, force?, graceful?, signal? }`
(`drainTimeout` secara default menggunakan `TITAN_DRAIN_TIMEOUT_MS` jika diatur):

```typescript
await app.stop({
  timeout:      10_000, // override gracefulShutdownTimeout for this call
  drainTimeout: 5_000,  // bound inbound Netron drain wait
  force:        false,  // true → swallow hook/task/module errors, push to Stopped
  graceful:     true,   // false → a module-stop error aborts (unless force)
});
```

Pemanggilan `app.stop()` secara langsung selalu melaporkan `ShutdownReason.Manual` ke
handler tugas penghentian dan event `ShutdownComplete`. Varian alasan
(`SIGTERM`, `Maintenance`, …) berasal dari jalur sinyal/terprogram
yang memanggil titik masuk internal `shutdown(reason)`, bukan dari
field `reason` pada `stop()`.

Saat memanggil `app.stop({ timeout })` secara langsung dengan `timeout` positif hingga
dan `force` tidak diatur atau `false`, Titan menghitung satu tenggat waktu monotonik tunggal
(`performance.now() + timeout`) dan membagikan sisa anggaran waktu tersebut ke setiap
fase penghentian terkendali: pengurasan Netron masuk, hook penghentian urutan terbalik (dibatasi pada
`Math.min(remaining, hook.timeout)`), tugas penghentian pengguna, pembongkaran instance DI,
`onStop` dan `onDestroy` modul, penghentian transport Netron, handler pembersihan, dan
giliran *flush* logger terakhir. Pemblokiran event-loop sinkron yang menghabiskan
tenggat waktu dideteksi segera setelah kendali kembali; error tenggat waktu selama
pembuangan container, pembongkaran modul, penghentian Netron, atau pembersihan akan diteruskan ke luar alih-alih
ditelan, dan handler pembersihan berikutnya tidak dimulai. Memberikan `force: true`
mempertahankan timeout per langkah secara *best-effort*. Penghentian yang dipicu sinyal tetap menggunakan
`gracefulShutdownTimeout` (default `30_000` ms).

## Menguras pekerjaan Netron {#draining-netron-work}

Sebelum pembongkaran provider, gerbang masuk menolak panggilan baru, pembacaan/penulisan properti, dan tugas Netron dengan `SHUTTING_DOWN`. Pekerjaan yang sudah diterima tetap dihitung hingga hasil atau error-nya ditulis ke transport. Proses pengurasan memiliki tenggat waktu; proses ini tidak dapat menjamin penyelesaian operasi yang berlangsung lebih lama daripada penghentian.

Jika koneksi terputus terlebih dahulu, pemanggil yang menunggu menerima `TransportLostError` beserta ID paket alih-alih menunggu timeout permintaan. Respons yang hilang tidak mengungkapkan apakah suatu mutasi telah dikomit. Netron tidak memutar ulangnya secara otomatis. Lakukan rekonsiliasi berdasarkan ID operasi atau state, dan coba ulang hanya di bawah kontrak idempotensi yang didefinisikan aplikasi.

Menghentikan Netron juga membatalkan handshake yang belum selesai dan timer koneksi ulang. Stream berumur panjang dan langganan event terikat pada koneksi aslinya dan harus dibuka kembali secara eksplisit; gunakan jurnal atau *outbox* yang tahan lama jika pesan harus bertahan melewati koneksi tersebut.

## Tugas penghentian kustom {#custom-shutdown-tasks}

Untuk tugas yang tidak dimiliki oleh satu provider pun, daftarkan
secara langsung ke aplikasi:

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

### Penyelesaian dan tenggat waktu {#completion-and-deadlines}

Handler penghentian yang melakukan *reject* dianggap telah selesai. Jika bersifat non-kritis, Titan mencatat
kegagalannya dan melanjutkan pembersihan. Handler yang tenggat waktunya habis mungkin masih
menulis atau menggunakan dependensi. Hasil tersebut adalah penghentian yang tidak lengkap, bahkan ketika
`critical` bernilai `false`: tugas berikutnya dan fase pembuangan tidak dimulai, dan
penghentian melakukan *reject* dengan `LifecycleTimeoutError`. Controller mandiri keluar
dengan kode bukan nol. Fase yang gagal tidak memancarkan `phase-finish`.

Tugas paralel yang sudah diterima digabungkan dalam anggaran fase. Tugas sekuensial
menerima sisa anggaran fase secara langsung (dibatasi oleh timeout tugas yang lebih pendek)
menggunakan pewaktuan monotonik `performance.now()`; jika anggaran fase habis
sebelum tugas sekuensial dimulai, `LifecycleController` memancarkan `phase-timeout`
tanpa `taskName` dan melempar `LifecycleTimeoutError`, dan pemblokiran sinkron
yang melewati batas tugas juga dilaporkan saat penyelesaian. Kegagalan kritis
mempertahankan penyebabnya; kegagalan ganda diagregasikan. Application
menggunakan hasil controller yang sama, tanpa timer kedua atau inferensi dari
event telemetri. Pemanggil menerima kontrak penyelesaian yang sama baik saat menggunakan
controller mandiri maupun tugas penghentian Application.

Tenggat waktu tidak dapat menghentikan JavaScript sembarang atau menarik kembali penulisan jarak jauh.
Host tersemat harus memperlakukan penghentian yang tidak lengkap sebagai kegagalan dan menghindari penggunaan ulang atau
pembuangan resource yang mungkin masih diakses oleh pekerjaan yang belum selesai. Kebijakan penghentian paksa
eksplisit terpisah dari penyelesaian terkendali. Jangan mencoba ulang efek bisnis yang mengalami timeout
tanpa bukti penerima atau kontrak idempotensi.

## `LifecycleController` Mandiri (`@omnitron-dev/titan/lifecycle`) {#standalone-lifecycle-controller}

Skrip dan proses worker yang tidak melakukan *boot* penuh terhadap `Application` Titan dapat menggunakan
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

### Gerbang pekerjaan yang disiapkan (`PreparedWork`) {#prepared-work-gating}

`@omnitron-dev/titan/lifecycle` juga mengekspor `PreparedWork` dan
`PreparedOperation` untuk membatasi pekerjaan latar belakang berefek samping di balik kesiapan
generasi penyajian yang terverifikasi (digunakan oleh hook proses `activation: 'after-ready'`
milik Omnitron, `hooks.prepare(app, signal)`):

```typescript
import { PreparedWork, type PreparedOperation } from '@omnitron-dev/titan/lifecycle';

export async function runPreparedPoller(operationId: string) {
  const work = await PreparedWork.prepare(async (): Promise<PreparedOperation> => ({
    operationId,
    claim:    async () => 'claimed',
    activate: async () => { /* start polling once all workers & probes pass */ },
    drain:    async () => { /* stop accepting work & await active cycle */ },
  }));

  await work.claim();
  await work.activate();
  await work.drain();
}
```

`PreparedWork.prepare(fn)` memberikan `AbortSignal` ke `fn`, memvalidasi
`PreparedOperation` yang dikembalikan (`operationId`, `claim`, `activate`, `drain`), dan
melakukan *drain* secara otomatis saat gagal. Panggil `await work.claim()` sebelum
`await work.activate()` agar hanya generasi penyajian yang terkonfirmasi yang mengaktifkan
operasi tersebut (panggilan RPC berulang bergabung dengan hasil yang sama), dan panggil
`await work.drain()` sebelum pembuangan provider agar pekerjaan yang sudah disiapkan atau aktif
diselesaikan secara bersih selama penghentian.

## Jaminan keluar paksa {#the-hard-exit-guarantee}

Koordinator menjalankan timer *watchdog* untuk seluruh proses penghentian:

```typescript
gracefulShutdownTimeout: 30_000  // default
```

Jika timer berakhir sebelum penghentian selesai, proses keluar
dengan kode bukan nol. Handler yang bermasalah tidak dapat menahan proses
tetap hidup selamanya.

> **Mengapa ini penting.** Satu saja `await db.disconnect()` yang menggantung
> karena koneksi setengah tertutup dapat menyebabkan *deadlock* pada seluruh
> proses. Di lingkungan produksi, ini berarti loop restart orkestrator
> terhenti; deploy menggantung; tim *on-call* mendapat panggilan darurat. Keluar paksa
> jelas lebih baik: keluar paksa dapat dipulihkan, sedangkan menggantung tanpa batas waktu
> tidak dapat dipulihkan.

## Menonaktifkan pengikatan otomatis {#disabling-auto-binding}

Jika Anda menyematkan Titan di dalam proses Node.js yang lebih besar (test harness,
framework lain, renderer Electron), atur `processHandlers: false` agar Titan
tidak mengikat `SIGTERM` / `SIGINT` / `SIGHUP` atau handler error fatal (Anda memanggil
`app.stop()` sendiri). `disableGracefulShutdown: true` bersifat terpisah: opsi ini hanya
melewati penyemaian tugas penghentian default Titan (`flushLogs` dan `StateSave`).

```typescript
const app = await Application.create({
  modules:                 [AppModule],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

## Observabilitas {#observability}

Koordinator penghentian memancarkan event berikut melalui event bus
Application:

| Event                                   | Payload                                       |
| --------------------------------------- | --------------------------------------------- |
| `ApplicationEvent.ShutdownStart`        | `{ reason, details }`                         |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }`                                    |
| `ApplicationEvent.ShutdownTaskError`    | `{ task, error }`                             |
| `ApplicationEvent.ShutdownComplete`     | `{ reason, success }`                         |
| `ApplicationEvent.ShutdownError`        | `{ reason, error }`                           |

Pewaktuan per fase mengalir melalui `ApplicationEvent.LifecyclePhaseEvent`
(sebuah `LifecyclePhaseEvent` dengan `phase`, `kind`, dan field pewaktuan), yang
merupakan tempat yang tepat untuk histogram durasi. Berlanggananlah di lingkungan produksi untuk mencatat
hasil penghentian:

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.recordTyped('counter', 'app_shutdown_total', {
    app:     'my-api',
    reason,
    success: String(success),
  }, 1);
});
```

## Anti-pola {#anti-patterns}

- **Pekerjaan berdurasi lama di luar `onStop`/`onDestroy`.** Apa pun yang
  perlu dibersihkan saat penghentian harus dikaitkan melalui antarmuka
  lifecycle, bukan dimulai dengan `setTimeout`.
- **Menangkap error di dalam tugas penghentian lalu melanjutkan.** Tugas yang
  gagal seharusnya gagal (dan membiarkan koordinator melanjutkan atau melakukan eskalasi),
  bukan ditelan secara diam-diam. Koordinator sudah mengisolasi kegagalan.
- **Memunculkan pekerjaan async baru saat penghentian.** Framework tidak dapat menunggu
  promise yang tidak Anda kembalikan. Jika Anda menjalankan `setTimeout` untuk sesuatu
  selama penghentian, hal tersebut akan dimatikan saat keluar paksa.
- **Kode sinkron yang memblokir terlalu lama.** Koordinator hanya dapat memberi timeout
  pekerjaan async. Loop CPU sinkron selama 30 detik tidak akan diinterupsi.

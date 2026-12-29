---
sidebar_position: 3
id: "id/titan/application/shutdown"
slug: "/id/docs/titan/application/shutdown"
title: "Shutdown Secara Teratur"
description: "Shutdown bertahap dengan jaminan penghentian paksa."
locale: "id"
canonicalId: "titan/application/shutdown"
canonicalSha256: "e5834d4900fc2ccc"
---

# Shutdown Secara Teratur {#graceful-shutdown}

Sistem produksi harus berhenti dengan bersih dalam tiga kondisi:

1. Orkestrator mengirimkan `SIGTERM` (deploy, penurunan skala, restart).
2. Operator menekan Ctrl-C (`SIGINT`).
3. Supervisor proses memberi sinyal muat ulang (`SIGHUP`).

Titan menangani ketiganya dengan koordinator shutdown bertahap yang
menjamin penghentian paksa dalam batas `gracefulShutdownTimeout`, terlepas
dari pekerjaan yang sedang berjalan.

## Shutdown berbasis hook {#hook-driven-shutdown}

Untuk sebagian besar provider, Anda tidak perlu mendaftarkan tugas shutdown secara langsung —
implementasikan `OnDestroy` (`onDestroy()` / `dispose()` / `@PreDestroy`) pada
provider, dan `onStop(app)` pada kelas `@Module` (atau `app.onStop(...)`) untuk
pekerjaan penghentian di tingkat modul. (Nexus DI memanggil `onDestroy()` / `dispose()` pada
provider `@Injectable()` / `@Service()`, bukan `onStop()`, dan jika sebuah provider
mendefinisikan `dispose()` sekaligus `onDestroy()`, hanya `dispose()` yang dijalankan.)

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnDestroy {
  async onDestroy() {
    await this.queue.drain();
    await this.metrics.flush();
  }
}
```

Koordinator shutdown menguras (drain) pekerjaan Netron yang masuk, menjalankan hook `app.onStop()`
dan tugas shutdown kustom, membuang instance provider DI (`onDestroy` /
`dispose`) serta menjalankan hook `onStop` / `onDestroy` modul dalam urutan dependensi
terbalik, lalu menegakkan jaminan penghentian paksa akhir.

## Memicu shutdown {#triggering-shutdown}

| Sumber                     | Efek                                                        |
| -------------------------- | ----------------------------------------------------------- |
| `await app.stop()`         | Terprogram; reason = `ShutdownReason.Manual`                |
| `SIGTERM`                  | Penghentian standar orkestrator; reason = `SIGTERM`         |
| `SIGINT`                   | Ctrl-C; reason = `SIGINT`                                   |
| `SIGHUP`                   | Muat ulang; reason = `SIGHUP`                               |
| Uncaught exception         | reason = `UncaughtException`                                |
| Unhandled rejection        | reason = `UnhandledRejection`                               |

Alasan (dari enum `ShutdownReason`): `Manual`, `SIGTERM`, `SIGINT`,
`SIGHUP`, `Signal`, `UncaughtException`, `UnhandledRejection`,
`Timeout`, `Error`, `Reload`, `Upgrade`, `Maintenance`.

## Opsi `app.stop()` {#appstop-options}

`IShutdownOptions` berbentuk `{ timeout?, drainTimeout?, force?, graceful?, signal? }`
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
handler tugas shutdown dan event `ShutdownComplete`. Varian alasan lainnya
(`SIGTERM`, `Maintenance`, …) berasal dari jalur sinyal/terprogram
yang memanggil entri internal `shutdown(reason)`, bukan dari field
`reason` pada `stop()`.

Saat memanggil `app.stop({ timeout })` secara langsung dengan `timeout` positif yang terbatas
dan `force` tidak diatur atau bernilai `false`, Titan menghitung satu tenggat waktu monotonik
(`performance.now() + timeout`) dan membagi sisa anggaran waktu tersebut ke setiap
fase penghentian teratur: pengurasan Netron masuk, hook penghentian berurutan terbalik (dibatasi pada
`Math.min(remaining, hook.timeout)`), tugas shutdown pengguna, pembongkaran instance DI,
`onStop` dan `onDestroy` modul, penghentian transport Netron, handler pembersihan, dan
giliran flush logger terakhir. Pemblokiran event-loop sinkron yang menghabiskan
tenggat waktu dideteksi segera setelah kontrol kembali; error tenggat waktu selama
pembuangan container, pembongkaran modul, penghentian Netron, atau pembersihan akan diteruskan ke luar alih-alih
ditelan, dan handler pembersihan berikutnya tidak dimulai. Memberikan `force: true`
tetap mempertahankan timeout upaya terbaik per langkah. Shutdown yang dipicu sinyal tetap menggunakan
`gracefulShutdownTimeout` (default `30_000` ms).

## Menguras pekerjaan Netron {#draining-netron-work}

Sebelum pembongkaran provider, gerbang masuk menolak panggilan baru, pembacaan/penulisan properti, dan tugas Netron dengan `SHUTTING_DOWN`. Pekerjaan yang sudah diterima tetap dihitung hingga hasil atau error-nya ditulis ke transport. Proses drain memiliki tenggat waktu; ia tidak dapat menjanjikan penyelesaian operasi yang bertahan melebihi waktu shutdown.

Jika koneksi terputus lebih dahulu, pemanggil yang tertunda menerima `TransportLostError` beserta ID paket alih-alih menunggu timeout permintaan. Respons yang hilang tidak mengungkapkan apakah mutasi telah di-commit. Netron tidak memutarnya ulang secara otomatis. Lakukan rekonsiliasi berdasarkan ID operasi atau state, dan coba ulang hanya di bawah kontrak idempotensi yang ditentukan oleh aplikasi.

Menghentikan Netron juga membatalkan jabat tangan (handshake) yang belum selesai dan timer koneksi ulang. Stream berumur panjang dan langganan event terikat pada koneksi aslinya dan harus dibuka kembali secara eksplisit; gunakan jurnal tahan lama atau outbox ketika pesan harus bertahan melewati koneksi tersebut.

## Tugas shutdown kustom {#custom-shutdown-tasks}

Untuk tugas yang bukan milik satu provider tertentu, daftarkan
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

`ShutdownPriority` adalah enum numerik (nilai lebih kecil = dijalankan lebih dulu):
`First (0)`, `VeryHigh (10)`, `High (20)`, `AboveNormal (30)`,
`Normal (50)`, `BelowNormal (70)`, `Low (80)`, `VeryLow (90)`,
`Last (100)`.

### Penyelesaian dan tenggat waktu {#completion-and-deadlines}

Handler shutdown yang me-reject dianggap telah selesai. Jika bersifat nonkritis, Titan mencatat
kegagalannya dan melanjutkan pembersihan. Handler yang tenggat waktunya habis mungkin masih
menulis atau menggunakan dependensi. Hasil tersebut merupakan shutdown yang tidak lengkap, bahkan ketika
`critical` bernilai false: tugas dan fase pembuangan berikutnya tidak dijalankan, dan
shutdown me-reject dengan `LifecycleTimeoutError`. Controller mandiri keluar
dengan kode bukan nol. Fase yang gagal tidak memancarkan `phase-finish`.

Tugas paralel yang sudah diterima digabungkan dalam anggaran fase. Tugas sekuensial
menerima sisa anggaran fase secara langsung (dibatasi oleh timeout tugas yang lebih pendek
jika ada) menggunakan pewaktuan monotonik `performance.now()`; jika anggaran fase habis
sebelum tugas sekuensial dimulai, `LifecycleController` memancarkan `phase-timeout`
tanpa `taskName` dan melempar `LifecycleTimeoutError`, dan pemblokiran sinkron
yang melewati batas tugas juga dilaporkan saat penyelesaian. Kegagalan kritis
mempertahankan penyebabnya; beberapa kegagalan digabungkan. Aplikasi
menggunakan hasil controller yang sama, tanpa timer kedua atau inferensi dari
event telemetri. Pemanggil menerima kontrak penyelesaian yang sama, baik mereka menggunakan
controller mandiri maupun tugas shutdown Aplikasi.

Tenggat waktu tidak dapat menghentikan JavaScript sembarang atau menarik kembali penulisan jarak jauh.
Host tertanam harus memperlakukan shutdown yang tidak lengkap sebagai kegagalan dan menghindari penggunaan kembali atau
pembuangan resource yang mungkin masih diakses oleh pekerjaan yang belum selesai. Kebijakan penghentian paksa eksplisit
terpisah dari penyelesaian yang teratur. Jangan mencoba ulang efek bisnis yang mengalami timeout
tanpa bukti dari penerima atau kontrak idempotensi.

## `LifecycleController` Mandiri (`@omnitron-dev/titan/lifecycle`) {#standalone-lifecycle-controller}

Skrip dan proses worker yang tidak menjalankan `Application` Titan secara penuh dapat menggunakan
koordinator shutdown bertahap yang sama secara langsung dari `@omnitron-dev/titan/lifecycle`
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

## Jaminan penghentian paksa {#the-hard-exit-guarantee}

Koordinator menjalankan timer watchdog untuk keseluruhan proses shutdown:

```typescript
gracefulShutdownTimeout: 30_000  // default
```

Jika timer berakhir sebelum shutdown selesai, proses keluar
dengan kode bukan nol. Handler yang bermasalah tidak dapat menahan proses
tetap hidup selamanya.

> **Mengapa ini penting.** Satu panggilan `await db.disconnect()` yang macet
> karena koneksi setengah tertutup (half-closed) dapat menyebabkan deadlock pada seluruh
> proses. Di produksi, hal ini berarti loop restart orkestrator
> terhenti; deploy tertahan; tim on-call mendapat peringatan. Penghentian paksa jauh
> lebih baik: keluar paksa dapat dipulihkan, sedangkan macet tanpa batas
> tidak.

## Menonaktifkan auto-binding {#disabling-auto-binding}

Jika Anda menanamkan Titan di dalam proses Node.js yang lebih besar (test harness,
framework lain, renderer Electron), atur `processHandlers: false` agar Titan
tidak mengikat `SIGTERM` / `SIGINT` / `SIGHUP` atau handler error fatal (Anda memanggil
`app.stop()` sendiri). `disableGracefulShutdown: true` bersifat terpisah: opsi ini hanya
melewati pengisian tugas shutdown bawaan Titan (`flushLogs` dan `StateSave`).

```typescript
const app = await Application.create({
  modules:                 [AppModule],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

## Observabilitas {#observability}

Koordinator shutdown memancarkan event berikut melalui event bus
Application:

| Event                                   | Payload                                       |
| --------------------------------------- | --------------------------------------------- |
| `ApplicationEvent.ShutdownStart`        | `{ reason, details }`                         |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }`                                    |
| `ApplicationEvent.ShutdownTaskError`    | `{ task, error }`                             |
| `ApplicationEvent.ShutdownComplete`     | `{ reason, success }`                         |
| `ApplicationEvent.ShutdownError`        | `{ reason, error }`                           |

Pewaktuan per fase mengalir melalui `ApplicationEvent.LifecyclePhaseEvent`
(sebuah `LifecyclePhaseEvent` dengan field `phase`, `kind`, dan pewaktuan), yang
merupakan tempat untuk histogram durasi. Berlanggananlah di produksi untuk mencatat
hasil shutdown:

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

- **Pekerjaan berumur panjang di luar `onStop`/`onDestroy`.** Apa pun yang
  perlu dibersihkan saat shutdown harus dikaitkan melalui antarmuka
  siklus hidup, bukan dimulai dengan `setTimeout`.
- **Menangkap error pada tugas shutdown lalu melanjutkan.** Tugas yang gagal
  seharusnya gagal (dan membiarkan koordinator melanjutkan atau melakukan eskalasi),
  bukan menelannya secara diam-diam. Koordinator sudah mengisolasi kegagalan.
- **Memunculkan pekerjaan asinkron baru saat shutdown.** Framework tidak dapat menunggu
  promise yang tidak Anda kembalikan. Jika Anda menjalankan `setTimeout` pada sesuatu
  selama shutdown, pekerjaan itu akan dihentikan paksa saat hard exit.
- **Kode sinkron pemblokir berdurasi panjang.** Koordinator hanya dapat menerapkan timeout
  pada pekerjaan asinkron. Loop CPU sinkron selama 30 detik tidak akan terinterupsi.

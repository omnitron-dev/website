---
sidebar_position: 3
id: "id/titan/application/shutdown"
slug: "/id/docs/titan/application/shutdown"
title: "Penghentian Terkendali"
description: "Penghentian bertahap dengan jaminan keluar paksa (hard-exit)."
locale: "id"
canonicalId: "titan/application/shutdown"
canonicalSha256: "a4f7299161014eb5"
---

# Penghentian Terkendali {#graceful-shutdown}

Sistem produksi harus dapat berhenti dengan bersih dalam tiga kondisi:

1. Orkestrator mengirimkan `SIGTERM` (deploy, scale-down, restart).
2. Operator menekan Ctrl-C (`SIGINT`).
3. Supervisor proses memberi sinyal muat ulang (`SIGHUP`).

Titan menangani ketiganya dengan koordinator penghentian bertahap yang
menjamin proses keluar paksa dalam batas waktu `gracefulShutdownTimeout`,
terlepas dari pekerjaan yang masih berjalan.

## Penghentian berbasis hook {#hook-driven-shutdown}

Untuk sebagian besar provider, Anda tidak perlu mendaftarkan tugas penghentian secara langsung —
implementasikan `OnDestroy` (`onDestroy()` / `dispose()` / `@PreDestroy`) pada
provider, dan `onStop(app)` pada kelas `@Module` (atau `app.onStop(...)`) untuk
pekerjaan penghentian tingkat modul. (Nexus DI memanggil `onDestroy()` / `dispose()` pada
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

Koordinator penghentian mengosongkan pekerjaan Netron yang masuk, menjalankan hook `app.onStop()`
dan tugas penghentian kustom, membuang instance provider DI (`onDestroy` /
`dispose`), serta menjalankan hook `onStop` / `onDestroy` modul dalam urutan dependensi
terbalik, lalu memberlakukan jaminan keluar paksa sebagai langkah akhir.

## Memicu penghentian {#triggering-shutdown}

| Sumber                     | Efek                                                        |
| -------------------------- | ----------------------------------------------------------- |
| `await app.stop()`         | Terprogram; alasan = `ShutdownReason.Manual`                |
| `SIGTERM`                  | Penghentian standar orkestrator; alasan = `SIGTERM`         |
| `SIGINT`                   | Ctrl-C; alasan = `SIGINT`                                   |
| `SIGHUP`                   | Muat ulang; alasan = `ShutdownReason.Reload` pada `Application` (`LifecycleController` mandiri menggunakan `'SIGHUP'`) |
| Uncaught exception         | alasan = `UncaughtException`                                |
| Unhandled rejection        | alasan = `UnhandledRejection`                               |

Alasan (dari enum `ShutdownReason`): `Manual`, `SIGTERM`, `SIGINT`,
`SIGHUP`, `Signal`, `UncaughtException`, `UnhandledRejection`,
`Timeout`, `Error`, `Reload`, `Upgrade`, `Maintenance`.

## Opsi `app.stop()` {#appstop-options}

`IShutdownOptions` adalah `{ timeout?, drainTimeout?, force?, graceful?, signal? }`
(`drainTimeout` secara default bernilai `TITAN_DRAIN_TIMEOUT_MS` jika diatur):

```typescript
await app.stop({
  timeout:      10_000, // override gracefulShutdownTimeout for this call
  drainTimeout: 5_000,  // bound inbound Netron drain wait
  force:        false,  // true → swallow hook/task/module errors, push to Stopped
  graceful:     true,   // false → a module-stop error aborts (unless force)
});
```

Pemanggilan langsung `app.stop()` selalu melaporkan `ShutdownReason.Manual` ke
handler tugas penghentian dan event `ShutdownComplete`. Varian alasan lainnya
(`SIGTERM`, `Maintenance`, …) berasal dari jalur sinyal/terprogram yang
memanggil titik masuk internal `shutdown(reason)`, bukan dari field `reason`
pada `stop()`.

Saat memanggil `app.stop({ timeout })` secara langsung dengan nilai `timeout` positif yang terbatas
serta `force` tidak diatur atau bernilai `false`, Titan menghitung satu batas waktu monotonik tunggal
(`performance.now() + timeout`) dan membagi sisa anggaran waktu tersebut ke setiap
fase penghentian terkendali: pengosongan (drain) Netron masuk, hook penghentian berurutan terbalik (dibatasi pada
`Math.min(remaining, hook.timeout)`), tugas penghentian pengguna, pembongkaran instance DI,
`onStop` dan `onDestroy` modul, penghentian transport Netron, handler pembersihan, dan
giliran flush logger terakhir. Pemblokiran event-loop sinkron yang menghabiskan
batas waktu akan terdeteksi segera setelah kontrol kembali; error batas waktu selama
pembuangan container, pembongkaran modul, penghentian Netron, atau pembersihan akan diteruskan ke luar alih-alih
ditelan, dan handler pembersihan berikutnya tidak akan dijalankan. Memberikan `force: true`
akan mempertahankan batas waktu per-langkah secara best-effort. Penghentian yang dipicu sinyal tetap menggunakan
`gracefulShutdownTimeout` (default `30_000` ms).

## Mengosongkan pekerjaan Netron {#draining-netron-work}

Sebelum pembongkaran provider, gerbang masuk menolak panggilan baru, pembacaan/penulisan properti, dan tugas Netron dengan `SHUTTING_DOWN`. Pekerjaan yang sudah terlanjur diterima tetap dihitung hingga hasil atau error-nya ditulis ke transport. Proses pengosongan ini memiliki batas waktu; ia tidak dapat menjamin penyelesaian operasi yang berlangsung lebih lama daripada waktu penghentian.

Jika koneksi terputus lebih dulu, pemanggil yang menunggu akan menerima `TransportLostError` beserta ID paketnya alih-alih menunggu batas waktu permintaan. Respons yang hilang tidak mengungkapkan apakah suatu mutasi telah di-commit. Netron tidak memutar ulangnya secara otomatis. Lakukan rekonsiliasi berdasarkan ID operasi atau state, dan ulangi hanya di bawah kontrak idempotensi yang ditentukan oleh aplikasi.

Menghentikan Netron juga membatalkan handshake yang belum selesai dan timer koneksi ulang. Stream berumur panjang serta langganan event terikat pada koneksi asalnya dan harus dibuka kembali secara eksplisit; gunakan jurnal tahan lama (durable journal) atau outbox apabila pesan harus tetap bertahan melampaui koneksi tersebut.

## Tugas penghentian kustom {#custom-shutdown-tasks}

Untuk tugas yang tidak dimiliki oleh satu provider tertentu, daftarkan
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

`ShutdownPriority` adalah enum numerik (lebih rendah = berjalan lebih dulu):
`First (0)`, `VeryHigh (10)`, `High (20)`, `AboveNormal (30)`,
`Normal (50)`, `BelowNormal (70)`, `Low (80)`, `VeryLow (90)`,
`Last (100)`.

### Penyelesaian dan batas waktu {#completion-and-deadlines}

Handler penghentian yang melakukan reject berarti telah selesai. Jika bersifat non-kritis, Titan mencatat
kegagalannya dan melanjutkan pembersihan. Handler yang batas waktunya habis mungkin masih
menulis atau menggunakan dependensi. Hasil tersebut merupakan penghentian yang tidak lengkap, meskipun
`critical` bernilai false: tugas dan fase pembuangan berikutnya tidak akan dimulai, dan
penghentian di-reject dengan `LifecycleTimeoutError`. Controller mandiri akan keluar
dengan kode bukan nol. Fase yang gagal tidak memancarkan `phase-finish`.

Tugas paralel yang sudah diterima akan digabungkan dalam anggaran waktu fase. Tugas sekuensial
menerima sisa anggaran waktu fase secara langsung (dibatasi oleh batas waktu tugas yang lebih singkat jika ada)
menggunakan pewaktuan monotonik `performance.now()`; jika anggaran fase habis
sebelum tugas sekuensial dimulai, `LifecycleController` memancarkan `phase-timeout`
tanpa `taskName` dan melempar `LifecycleTimeoutError`, dan pemblokiran sinkron
yang melewati batas tugas juga dilaporkan saat penyelesaian. Kegagalan kritis
mempertahankan penyebabnya; beberapa kegagalan digabungkan (aggregated). Application
menggunakan hasil controller yang sama, tanpa timer kedua ataupun inferensi dari
event telemetri. Pemanggil menerima kontrak penyelesaian yang sama baik saat menggunakan
controller mandiri maupun tugas penghentian Application.

Batas waktu tidak dapat menghentikan JavaScript sembarang atau menarik kembali penulisan jarak jauh.
Host tertanam harus memperlakukan penghentian yang tidak lengkap sebagai kegagalan dan menghindari penggunaan ulang atau
pembuangan resource yang mungkin masih diakses oleh pekerjaan yang belum selesai. Kebijakan penghentian paksa eksplisit
terpisah dari penyelesaian terkendali. Jangan mengulangi efek bisnis yang melampaui batas waktu
tanpa bukti dari penerima atau kontrak idempotensi.

## `LifecycleController` mandiri (`@omnitron-dev/titan/lifecycle`) {#standalone-lifecycle-controller}

Skrip dan proses worker yang tidak melakukan boot `Application` Titan secara penuh dapat menggunakan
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

Berikan `exitOverride: (code) => false` ke `new LifecycleController({ exitOverride: (code) => false })`
dalam pengujian agar `LifecycleController` melaporkan kode keluarnya alih-alih menghentikan
proses test runner.

### Pembatasan pekerjaan tersiap (`PreparedWork`) {#prepared-work-gating}

`@omnitron-dev/titan/lifecycle` juga mengekspor `PreparedWork` dan
`PreparedOperation` untuk membatasi pekerjaan latar belakang yang memiliki efek samping di balik kesiapan
serving-generation yang terverifikasi (digunakan oleh hook proses `activation: 'after-ready'`
milik Omnitron, yaitu `hooks.prepare(app, signal)`):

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

`PreparedWork.prepare(fn)` memberikan sebuah `AbortSignal` ke `fn`, memvalidasi
`PreparedOperation` yang dikembalikan (`operationId`, `claim`, `activate`, `drain`), dan
mengosongkannya secara otomatis saat gagal. Panggil `await work.claim()` sebelum
`await work.activate()` sehingga hanya serving generation yang terkonfirmasi yang mengaktifkan
operasi tersebut (panggilan RPC berulang bergabung ke hasil yang sama), dan panggil
`await work.drain()` sebelum pembuangan provider agar pekerjaan yang sudah disiapkan atau sedang aktif
selesai dengan bersih selama penghentian.

## Jaminan keluar paksa (hard-exit) {#the-hard-exit-guarantee}

Koordinator menjalankan timer watchdog untuk keseluruhan proses penghentian:

```typescript
gracefulShutdownTimeout: 30_000  // default
```

Jika timer berbunyi sebelum penghentian selesai, proses akan keluar
dengan kode bukan nol. Handler yang bermasalah tidak dapat menahan proses
tetap hidup selamanya.

> **Mengapa ini penting.** Satu saja `await db.disconnect()` yang macet
> karena koneksi berada dalam status half-closed dapat menyebabkan deadlock pada seluruh
> proses. Di lingkungan produksi, hal ini berarti loop restart orkestrator
> terhenti; deploy menjadi macet; tim on-call mendapat panggilan darurat. Keluar paksa
> jauh lebih baik: penghentian paksa dapat dipulihkan, sedangkan macet tanpa batas waktu
> tidak dapat dipulihkan.

## Menonaktifkan pengikatan otomatis (auto-binding) {#disabling-auto-binding}

Jika Anda menyematkan Titan di dalam proses Node.js yang lebih besar (test harness,
framework lain, renderer Electron), atur `processHandlers: false` agar Titan
tidak mengikat `SIGTERM` / `SIGINT` / `SIGHUP` atau handler error fatal (Anda memanggil
`app.stop()` sendiri). `disableGracefulShutdown: true` adalah opsi terpisah: opsi ini hanya melewatkan
penanaman tiga tugas penghentian default Titan (`flush-logs` pada `ShutdownPriority.Last`,
`close-connections` pada `ShutdownPriority.High`, dan `save-state` pada
`ShutdownPriority.VeryHigh`).

```typescript
const app = await Application.create({
  modules:                 [AppModule],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

## Observabilitas {#observability}

Koordinator penghentian memancarkan event-event berikut melalui event bus Application:

| Event                                | Payload                                       |
| ------------------------------------ | --------------------------------------------- |
| `ApplicationEvent.ShutdownStart`     | `{ reason, details }`                         |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }`                                 |
| `ApplicationEvent.ShutdownTaskError` | `{ task, error }`                             |
| `ApplicationEvent.ShutdownComplete`  | `{ reason, success }`                         |
| `ApplicationEvent.ShutdownError`     | `{ reason, error }`                           |

Pewaktuan per-fase mengalir melalui `ApplicationEvent.LifecyclePhaseEvent`
(sebuah `LifecyclePhaseEvent` dengan field `phase`, `kind`, dan pewaktuan), yang merupakan
tempat yang tepat untuk histogram durasi. Berlanggananlah di lingkungan produksi untuk mencatat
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
- **Menangkap error dalam tugas penghentian lalu melanjutkannya.** Tugas yang
  gagal harus gagal (dan membiarkan koordinator melanjutkan atau melakukan eskalasi),
  bukan ditelan secara diam-diam. Koordinator sudah mengisolasi kegagalan.
- **Memicu pekerjaan asinkron baru saat penghentian.** Framework tidak dapat menunggu
  promise yang tidak Anda kembalikan. Jika Anda menjalankan `setTimeout` untuk sesuatu
  selama penghentian, pekerjaan itu akan dihentikan paksa saat hard exit.
- **Kode sinkron yang memblokir terlalu lama.** Koordinator hanya dapat memberi batas waktu pada
  pekerjaan asinkron. Loop CPU sinkron selama 30 detik tidak akan diinterupsi.

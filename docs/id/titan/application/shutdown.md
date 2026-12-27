---
sidebar_position: 3
id: "id/titan/application/shutdown"
slug: "/id/docs/titan/application/shutdown"
title: "Penghentian Terkendali"
description: "Penghentian bertahap dengan jaminan keluar paksa."
locale: "id"
canonicalId: "titan/application/shutdown"
canonicalSha256: "822c61fd9223dc66"
---

# Penghentian Terkendali {#graceful-shutdown}

Sistem produksi harus berhenti dengan bersih pada tiga kondisi:

1. Orkestrator mengirimkan `SIGTERM` (deploy, scale-down, restart).
2. Operator menekan Ctrl-C (`SIGINT`).
3. Supervisor proses mengirimkan sinyal muat ulang (`SIGHUP`).

Titan menangani ketiganya dengan koordinator shutdown bertahap yang
menjamin keluar paksa dalam batas waktu `gracefulShutdownTimeout`, terlepas
dari pekerjaan yang sedang berlangsung.

## Shutdown berbasis hook {#hook-driven-shutdown}

Untuk sebagian besar provider, Anda tidak mendaftarkan tugas shutdown secara langsung —
Anda mengimplementasikan `OnStop` dan/atau `OnDestroy`:

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnStop, OnDestroy {
  async onStop()    { await this.queue.drain(); }
  async onDestroy() { await this.metrics.flush(); }
}
```

Koordinator shutdown menjalankan `onStop` dalam urutan dependensi terbalik,
lalu `onDestroy` dalam urutan yang sama, kemudian memberikan jaminan
keluar paksa terakhir.

## Memicu shutdown {#triggering-shutdown}

| Sumber                     | Efek                                                        |
| -------------------------- | ----------------------------------------------------------- |
| `await app.stop()`         | Terprogram; reason = `ShutdownReason.Manual`                |
| `SIGTERM`                  | Penghentian orkestrator standar; reason = `SIGTERM`         |
| `SIGINT`                   | Ctrl-C; reason = `SIGINT`                                   |
| `SIGHUP`                   | Muat ulang; reason = `SIGHUP`                               |
| Uncaught exception         | reason = `UncaughtException`                                |
| Unhandled rejection        | reason = `UnhandledRejection`                               |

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
handler tugas shutdown dan event `ShutdownComplete`. Varian alasan
(`SIGTERM`, `Maintenance`, …) berasal dari jalur sinyal/terprogram
yang memanggil titik masuk internal `shutdown(reason)`, bukan dari
field `reason` pada `stop()`.

## Mengosongkan pekerjaan Netron {#draining-netron-work}

Sebelum teardown provider, gerbang inbound menolak panggilan baru, pembacaan/penulisan properti, dan tugas Netron dengan `SHUTTING_DOWN`. Pekerjaan yang sudah diterima tetap dihitung hingga hasil atau error-nya ditulis ke transport. Proses pengosongan memiliki tenggat waktu; proses ini tidak dapat menjanjikan penyelesaian operasi yang bertahan lebih lama daripada shutdown.

Jika koneksi terputus lebih dulu, pemanggil yang tertunda menerima `TransportLostError` beserta ID paket alih-alih menunggu timeout permintaan. Respons yang hilang tidak mengungkapkan apakah suatu mutasi telah di-commit. Netron tidak memutar ulangnya secara otomatis. Lakukan rekonsiliasi berdasarkan ID operasi atau state, dan coba ulang hanya di bawah kontrak idempotensi yang ditentukan aplikasi.

Menghentikan Netron juga membatalkan handshake yang belum selesai dan timer koneksi ulang. Stream berumur panjang dan langganan event milik koneksi aslinya dan harus dibuka ulang secara eksplisit; gunakan jurnal tahan lama atau outbox ketika pesan harus bertahan melampaui koneksi tersebut.

## Tugas shutdown kustom {#custom-shutdown-tasks}

Untuk tugas yang tidak termasuk dalam satu provider mana pun, daftarkan tugas tersebut
secara langsung pada aplikasi:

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

### Penyelesaian dan tenggat waktu {#completion-and-deadlines}

Handler shutdown yang melakukan reject dianggap telah selesai. Jika bersifat nonkritis, Titan mencatat
kegagalannya dan melanjutkan pembersihan. Handler yang tenggat waktunya habis mungkin masih
menulis atau menggunakan dependensi. Hasil tersebut adalah shutdown yang tidak lengkap, meskipun
`critical` bernilai false: tugas berikutnya dan fase disposal tidak dimulai, dan
shutdown melakukan reject dengan `LifecycleTimeoutError`. Controller mandiri keluar
dengan kode bukan nol. Fase yang gagal tidak memancarkan `phase-finish`.

Tugas paralel yang sudah diterima digabungkan dalam anggaran waktu fase. Kegagalan
kritis mempertahankan penyebabnya; beberapa kegagalan diagregasikan. Application
menggunakan hasil controller yang sama, tanpa timer kedua atau inferensi dari
event telemetri. Pemanggil menerima kontrak penyelesaian yang sama baik ketika mereka menggunakan
controller mandiri maupun tugas shutdown Application.

Tenggat waktu tidak dapat menghentikan JavaScript sembarang atau menarik kembali penulisan jarak jauh.
Host tertanam harus memperlakukan shutdown yang tidak lengkap sebagai kegagalan dan menghindari penggunaan ulang atau
pembuangan resource yang mungkin masih diakses oleh pekerjaan yang belum selesai. Kebijakan penghentian paksa eksplisit
terpisah dari penyelesaian terkendali. Jangan mencoba ulang efek bisnis yang mengalami timeout
tanpa bukti penerima atau kontrak idempotensi.

## Jaminan keluar paksa {#the-hard-exit-guarantee}

Koordinator menjalankan timer watchdog untuk keseluruhan shutdown:

```typescript
gracefulShutdownTimeout: 30_000  // default
```

Jika timer berakhir sebelum shutdown selesai, proses keluar
dengan kode bukan nol. Handler yang bermasalah tidak dapat menahan proses
tetap hidup selamanya.

> **Mengapa ini penting.** Satu `await db.disconnect()` yang macet
> karena koneksi berstatus half-closed dapat menyebabkan deadlock pada seluruh
> proses. Di lingkungan produksi, hal ini berarti loop restart orkestrator
> terhenti; deploy tertahan; tim on-call mendapat panggilan darurat. Keluar paksa
> jauh lebih baik: penghentian paksa dapat dipulihkan, sedangkan macet tanpa batas waktu
> tidak dapat dipulihkan.

## Menonaktifkan auto-binding {#disabling-auto-binding}

Jika Anda menyematkan Titan di dalam proses Node.js yang lebih besar (test harness,
framework lain, renderer Electron), atur
`disableGracefulShutdown: true`. Titan tidak akan mengikat handler
sinyal; Anda memanggil `app.stop()` sendiri.

```typescript
const app = await Application.create({
  modules: [AppModule],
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

Pengaturan waktu per fase mengalir melalui `ApplicationEvent.LifecyclePhaseEvent`
(sebuah `LifecyclePhaseEvent` dengan field `phase`, `kind`, dan waktu), yang merupakan
tempat histogram durasi seharusnya berada. Berlanggananlah di lingkungan produksi untuk mencatat
hasil shutdown:

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.counter('app.shutdown', { reason, success: String(success) }).inc();
});
```

## Anti-pola {#anti-patterns}

- **Pekerjaan berumur panjang di luar `onStop`/`onDestroy`.** Apa pun yang
  perlu dibersihkan saat shutdown harus dikaitkan melalui antarmuka
  siklus hidup, bukan dimulai dengan `setTimeout`.
- **Menangkap error di tugas shutdown lalu melanjutkan.** Tugas yang gagal
  seharusnya gagal (dan membiarkan koordinator melanjutkan atau melakukan eskalasi),
  bukan menelannya secara diam-diam. Koordinator sudah mengisolasi kegagalan.
- **Memunculkan pekerjaan asinkron baru saat shutdown.** Framework tidak dapat menunggu
  promise yang tidak Anda kembalikan. Jika Anda menjalankan `setTimeout` untuk sesuatu
  selama shutdown, pekerjaan itu akan dihentikan saat keluar paksa.
- **Kode sinkron pemblokir yang lama.** Koordinator hanya dapat memberi batas waktu pada
  pekerjaan asinkron. Loop CPU sinkron selama 30 detik tidak akan diinterupsi.

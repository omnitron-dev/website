---
sidebar_position: 3
id: "id/titan/application/shutdown"
slug: "/id/docs/titan/application/shutdown"
title: "Penghentian Terkendali (Graceful Shutdown)"
description: "Penghentian bertahap dengan jaminan penghentian paksa."
locale: "id"
canonicalId: "titan/application/shutdown"
canonicalSha256: "62ecab78fe7b508c"
---

# Penghentian Terkendali (Graceful Shutdown) {#graceful-shutdown}

Sistem produksi harus berhenti dengan bersih dalam tiga kondisi:

1. Orkestrator mengirim `SIGTERM` (deploy, scale-down, restart).
2. Operator menekan Ctrl-C (`SIGINT`).
3. Supervisor proses memberi sinyal reload (`SIGHUP`).

Titan menangani ketiganya dengan koordinator penghentian bertahap yang
menjamin penghentian paksa (hard exit) dalam batas `gracefulShutdownTimeout`, terlepas
dari pekerjaan yang masih berjalan.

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
kemudian `onDestroy` dalam urutan yang sama, lalu memberikan jaminan
penghentian paksa terakhir.

## Memicu penghentian {#triggering-shutdown}

| Sumber                     | Efek                                                        |
| -------------------------- | ----------------------------------------------------------- |
| `await app.stop()`         | Terprogram; alasan = `ShutdownReason.Manual`                |
| `SIGTERM`                  | Penghentian standar orkestrator; alasan = `SIGTERM`         |
| `SIGINT`                   | Ctrl-C; alasan = `SIGINT`                                   |
| `SIGHUP`                   | Reload; alasan = `SIGHUP`                                   |
| Uncaught exception         | alasan = `UncaughtException`                                |
| Unhandled rejection        | alasan = `UnhandledRejection`                               |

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

Pemanggilan langsung `app.stop()` selalu melaporkan `ShutdownReason.Manual` ke
handler tugas penghentian dan event `ShutdownComplete`. Varian alasan lainnya
(`SIGTERM`, `Maintenance`, …) berasal dari jalur sinyal/terprogram
yang memanggil entri internal `shutdown(reason)`, bukan dari field
`reason` pada `stop()`.

Saat memanggil `app.stop({ timeout })` secara langsung dengan `timeout` positif yang terbatas
dan `force` tidak diatur atau `false`, Titan menghitung satu tenggat waktu monotonik tunggal
(`performance.now() + timeout`) dan membagi sisa anggaran waktu tersebut ke setiap
fase penghentian terkendali: pengurasan (drain) Netron masuk, hook penghentian berurutan terbalik (dibatasi pada
`Math.min(remaining, hook.timeout)`), tugas penghentian pengguna, pembongkaran (teardown) instans DI,
`onStop` dan `onDestroy` modul, penghentian transport Netron, handler pembersihan, dan
giliran flush logger terakhir. Pemblokiran event-loop sinkron yang menghabiskan
tenggat waktu terdeteksi segera setelah kontrol kembali; error tenggat waktu selama
pembuangan container, pembongkaran modul, penghentian Netron, atau pembersihan akan diteruskan alih-alih
ditelan, dan handler pembersihan berikutnya tidak akan dimulai. Memberikan `force: true`
mempertahankan timeout per langkah secara best-effort. Penghentian yang dipicu sinyal tetap menggunakan
`gracefulShutdownTimeout` (bawaan `30_000` ms).

## Menguras pekerjaan Netron {#draining-netron-work}

Sebelum pembongkaran provider, gerbang masuk menolak panggilan baru, pembacaan/penulisan properti, dan tugas Netron dengan `SHUTTING_DOWN`. Pekerjaan yang sudah diterima tetap dihitung hingga hasil atau error-nya ditulis ke transport. Proses pengurasan memiliki tenggat waktu; ia tidak dapat menjanjikan penyelesaian operasi yang bertahan melampaui batas penghentian.

Jika koneksi terputus lebih dulu, pemanggil yang tertunda menerima `TransportLostError` beserta ID paket alih-alih menunggu timeout permintaan. Respons yang hilang tidak menunjukkan apakah mutasi telah berhasil diterapkan. Netron tidak memutar ulangnya secara otomatis. Lakukan rekonsiliasi berdasarkan ID operasi atau state, dan coba ulang hanya di bawah kontrak idempotensi yang ditentukan aplikasi.

Menghentikan Netron juga membatalkan jabat tangan yang belum selesai dan timer koneksi ulang. Stream berumur panjang dan langganan event terikat pada koneksi aslinya dan harus dibuka kembali secara eksplisit; gunakan jurnal persisten atau outbox jika pesan harus tetap bertahan melampaui koneksi tersebut.

## Tugas penghentian kustom {#custom-shutdown-tasks}

Untuk tugas yang tidak termasuk dalam satu provider tertentu, daftarkan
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

### Penyelesaian dan tenggat waktu {#completion-and-deadlines}

Handler penghentian yang menolak (reject) dianggap telah selesai. Jika bersifat nonkritis, Titan mencatat
kegagalannya dan melanjutkan pembersihan. Handler yang tenggat waktunya habis mungkin masih
menulis atau menggunakan dependensi. Hasil tersebut adalah penghentian yang tidak lengkap, bahkan ketika
`critical` bernilai false: tugas berikutnya dan fase pembuangan tidak dimulai, dan
penghentian ditolak dengan `LifecycleTimeoutError`. Pengontrol mandiri keluar
dengan kode bukan nol. Fase yang gagal tidak memancarkan `phase-finish`.

Tugas paralel yang sudah diterima digabungkan dalam anggaran waktu fase. Tugas sekuensial
menerima sisa anggaran fase secara langsung (dibatasi oleh timeout tugas apa pun yang lebih pendek)
menggunakan pewaktuan monotonik `performance.now()`; jika anggaran fase habis
sebelum tugas sekuensial dimulai, `LifecycleController` memancarkan `phase-timeout`
tanpa `taskName` dan melempar `LifecycleTimeoutError`, dan pemblokiran sinkron
yang melampaui batas tugas juga dilaporkan saat penyelesaian. Kegagalan kritis
mempertahankan penyebabnya; beberapa kegagalan diagregasi. Application
menggunakan hasil pengontrol yang sama, tanpa timer kedua atau inferensi dari
event telemetri. Pemanggil menerima kontrak penyelesaian yang sama baik saat menggunakan
pengontrol mandiri maupun tugas penghentian Application.

Tenggat waktu tidak dapat menghentikan JavaScript sembarang atau menarik kembali penulisan jarak jauh.
Host tersemat harus memperlakukan penghentian tidak lengkap sebagai kegagalan dan menghindari penggunaan ulang atau
pembuangan resource yang mungkin masih diakses oleh pekerjaan yang belum selesai. Kebijakan penghentian paksa eksplisit
terpisah dari penyelesaian terkendali. Jangan mencoba ulang efek bisnis yang mengalami timeout
tanpa bukti dari penerima atau kontrak idempotensi.

## Jaminan penghentian paksa {#the-hard-exit-guarantee}

Koordinator menjalankan timer pengawas (watchdog) untuk seluruh proses penghentian:

```typescript
gracefulShutdownTimeout: 30_000  // default
```

Jika timer aktif sebelum penghentian selesai, proses keluar
dengan kode bukan nol. Handler yang bermasalah tidak dapat menahan proses
tetap hidup selamanya.

> **Mengapa ini penting.** Satu `await db.disconnect()` saja yang macet
> karena koneksi dalam kondisi half-closed dapat menyebabkan deadlock pada seluruh
> proses. Di lingkungan produksi, ini berarti loop restart orkestrator
> terhenti; deployment macet; tim on-call mendapat panggilan darurat. Penghentian paksa
> jelas lebih baik: keluar secara paksa dapat dipulihkan, sedangkan kondisi macet tanpa batas
> tidak.

## Menonaktifkan pengikatan otomatis {#disabling-auto-binding}

Jika Anda menyematkan Titan di dalam proses Node.js yang lebih besar (test harness,
framework lain, atau renderer Electron), atur
`disableGracefulShutdown: true`. Titan tidak akan mengikat handler
sinyal; Anda memanggil `app.stop()` sendiri.

```typescript
const app = await Application.create({
  modules: [AppModule],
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
(sebuah `LifecyclePhaseEvent` dengan field `phase`, `kind`, dan pewaktuan), yang
merupakan tempat bagi histogram durasi. Berlanggananlah di lingkungan produksi untuk mencatat
hasil penghentian:

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.counter('app.shutdown', { reason, success: String(success) }).inc();
});
```

## Anti-pola {#anti-patterns}

- **Pekerjaan berdurasi panjang di luar `onStop`/`onDestroy`.** Apa pun yang
  perlu dibersihkan saat penghentian harus dikaitkan melalui antarmuka
  siklus hidup, bukan dimulai dengan `setTimeout`.
- **Menangkap error di tugas penghentian lalu melanjutkan.** Tugas yang
  gagal harus tetap gagal (dan membiarkan koordinator melanjutkan atau mengeskalasi),
  bukan menelannya secara diam-diam. Koordinator sudah mengisolasi kegagalan.
- **Memulai pekerjaan asinkron baru saat penghentian.** Framework tidak dapat menunggu
  promise yang tidak Anda kembalikan. Jika Anda menjalankan `setTimeout` untuk sesuatu
  selama penghentian, proses tersebut akan dimatikan saat penghentian paksa.
- **Kode sinkron yang memblokir terlalu lama.** Koordinator hanya dapat menerapkan timeout
  pada pekerjaan asinkron. Loop CPU sinkron selama 30 detik tidak akan diinterupsi.

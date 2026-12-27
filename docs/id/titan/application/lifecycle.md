---
sidebar_position: 2
id: "id/titan/application/lifecycle"
slug: "/id/docs/titan/application/lifecycle"
title: "Siklus Hidup"
description: "OnInit, OnStart, OnStop, OnDestroy — kapan masing-masing dijalankan, dalam urutan apa, dan apa yang harus ditempatkan di dalamnya."
locale: "id"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "b5ea167e2bb3a0c1"
---

# Siklus Hidup {#lifecycle}

Setiap provider di dalam container memiliki opsi untuk berpartisipasi dalam siklus hidup aplikasi. Tersedia empat antarmuka hook yang dijalankan sesuai urutan dependensi dengan kontrak bertipe.

## Keempat hook {#the-four-hooks}

| Antarmuka     | Metode            | Dijalankan saat                                                         |
| ------------- | ----------------- | ----------------------------------------------------------------------- |
| `OnInit`      | `onInit()`        | Setelah container menyelesaikan provider; sebelum `onStart`             |
| `OnStart`     | `onStart()`       | Setelah semua `onInit` selesai; saat aplikasi memasuki status berjalan  |
| `OnStop`      | `onStop()`        | Saat `app.stop()` berjalan; dalam urutan dependensi **terbalik**        |
| `OnDestroy`   | `onDestroy()`     | Fase pembersihan akhir; setelah `onStop`                                |

Diagram di bawah menunjukkan fase hook terhadap sumbu `ApplicationState` publik (`created → starting → started → stopping → stopped`, ditambah `failed`). `onInit` berjalan di dalam transisi `starting` (sebagian besar selama inisialisasi eager — lihat [Bootstrap](./bootstrap.md)):

```mermaid
stateDiagram-v2
  [*] --> Created: Application.create()
  Created --> Starting: app.start()
  Starting --> Started: onInit then onStart (dep order)
  Started --> Stopping: app.stop() | signal
  Stopping --> Stopped: onStop (reverse) + onDestroy
  Stopped --> [*]
  Starting --> Failed: hook throws
  Started --> Failed: uncaught
  Failed --> [*]
```

```typescript
import type { OnInit, OnStart, OnStop, OnDestroy } from '@omnitron-dev/titan/application';
```

Implementasikan hanya yang Anda butuhkan. Provider tanpa hook sama sekali tetap valid — provider tersebut tetap dikonstruksi dan digunakan; tidak ada kode siklus hidup yang dijalankan untuknya.

## Kapan menggunakan masing-masing {#when-to-use-which}

- **`onInit`** — pekerjaan yang menghasilkan state yang menjadi tempat bergantung *konsumen konstruktor* Anda. Cache warming, validasi skema, prakompilasi decoder. Berjalan sebelum layanan apa pun yang bergantung pada Anda dapat menyelesaikan `onInit` *miliknya*.
- **`onStart`** — pekerjaan yang membuka sumber daya eksternal atau memulai aktivitas latar belakang. Connection pool basis data, klien Redis, pendaftaran tugas terjadwal, file watcher.
- **`onStop`** — tutup apa yang dibuka oleh `onStart`. Selesaikan pekerjaan yang sedang berjalan (in-flight). Batalkan timer.
- **`onDestroy`** — pembersihan akhir. Kosongkan (flush) buffer. Tulis state terakhir ke disk. **Jangan memulai pekerjaan baru di sini.**

## Signature hook {#hook-signatures}

```typescript
import { Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import type { OnInit, OnStart, OnStop, OnDestroy } from '@omnitron-dev/titan/application';

@Service({ name: 'Users', version: '1.0.0' })
export class UsersService
  implements OnInit, OnStart, OnStop, OnDestroy
{
  async onInit(): Promise<void> {
    await this.cache.warm();
  }

  async onStart(): Promise<void> {
    await this.db.connect();
  }

  async onStop(): Promise<void> {
    await this.db.disconnect();
  }

  async onDestroy(): Promise<void> {
    await this.metricsBuffer.flush();
  }
}
```

Keempat metode tersebut boleh bersifat `async`. Framework akan menunggu masing-masing metode selesai. Signature-nya adalah `() => void | Promise<void>`.

## Hook bertanda decorator {#decorator-marked-hooks}

Padanan decorator untuk `OnInit` dan `OnDestroy` adalah `@PostConstruct` dan `@PreDestroy`:

```typescript
import { Service, PostConstruct, PreDestroy } from '@omnitron-dev/titan';

@Service({ name: 'Users' })
export class UsersService {
  @PostConstruct()
  async warm() { /* runs once, after construction */ }

  @PreDestroy()
  async drain() { /* runs once, during destruction */ }
}
```

`@PostConstruct` setara dengan `OnInit.onInit()`; `@PreDestroy` setara dengan `OnDestroy.onDestroy()`. Untuk `OnStart` dan `OnStop`, implementasikan bentuk antarmukanya — tidak ada padanan decorator untuk keduanya, dan ini disengaja (batas start/stop secara semantik berbeda dan penggunaan antarmuka memaksa pilihan tersebut secara eksplisit).

## Jaminan urutan dependensi {#dependency-order-guarantees}

Diketahui:

```
A   (no deps)
B   depends on A
C   depends on B
D   depends on A
```

Urutan siklus hidupnya adalah:

| Fase      | Urutan                                                             |
| --------- | ------------------------------------------------------------------ |
| `onInit`  | `A`, lalu `B` dan `D` secara paralel, kemudian `C`                 |
| `onStart` | Sama seperti `onInit`                                              |
| `onStop`  | `C`, lalu `B` dan `D` secara paralel, kemudian `A`                 |
| `onDestroy` | Urutan terbalik; koordinasi bertahap — lihat [Shutdown](./shutdown.md) |

**Jaminan.** `onInit` Anda tidak akan dipanggil sampai setiap provider yang menjadi dependensi konstruktor Anda selesai menjalankan `onInit`. `onStop` Anda akan dipanggil sebelum `onStop` milik provider mana pun yang menjadi dependensi konstruktor Anda dipanggil.

## Semantik kegagalan {#failure-semantics}

- **Kegagalan di `onInit` atau `onStart`** — proses startup dibatalkan. Modul yang sudah menyelesaikan `onStart` akan di-rollback melalui `onStop` masing-masing dalam urutan terbalik, container dibuang (disposed), aplikasi bertransisi ke `Failed`, dan `start()` melakukan reject dengan error asal (kegagalan modul dibungkus dengan nama modul serta fase yang gagal).
- **Kegagalan di `onStop`** — proses shutdown tetap berlanjut. Kegagalan dicatat ke log bersama nama provider yang gagal; `onStop` dari provider berikutnya tetap dijalankan. `onStop` yang gagal tidak boleh membuat sumber daya yang dipegang oleh provider lain terbengkalai.
- **Kegagalan di `onDestroy`** — sama seperti `onStop`. Shutdown bertahap tetap memiliki batas waktu keras (hard timeout); lihat [Shutdown](./shutdown.md).

## Hook siklus hidup tingkat aplikasi {#application-level-lifecycle-hooks}

Antarmuka `IApplication` juga menyediakan metode pendaftaran sederhana untuk hook ad-hoc (tidak terikat pada provider tertentu):

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

Hook ini berguna untuk penyiapan tingkat aplikasi yang tidak termasuk dalam satu modul mana pun (misalnya mengikat SDK pihak ketiga).

## Anti-pola {#anti-patterns}

- **Loop sleep di dalam hook siklus hidup.** Jika Anda mendapati diri Anda menulis `while (!this.ready) await sleep(100)`, berarti Anda membalikkan dependensi. Jadikan apa pun yang menghasilkan kesiapan tersebut sebagai dependensi dari provider ini; framework akan mengurutkannya untuk Anda.
- **State lintas provider di `onInit`.** Membaca state milik provider lain selama `onInit` merupakan perilaku yang tidak terdefinisi — provider lain tersebut mungkin belum menyelesaikan `onInit` miliknya sendiri. Gunakan `onStart` untuk state lintas provider jika memang diperlukan.
- **Melempar error untuk kondisi yang dapat dicoba ulang.** Error yang dilempar akan membatalkan startup. Jika basis data tidak tersedia sebentar saat boot, Anda seharusnya membuat `onStart` mencoba ulang dengan backoff (gunakan helper `computeBackoff` di `utils/backoff`), bukan membuat proses crash.
- **Melupakan `onStop`.** Apa pun yang Anda buka di `onStart` harus ditutup di `onStop`. Framework tidak dapat melepaskan file descriptor, socket, atau handle timer untuk Anda.

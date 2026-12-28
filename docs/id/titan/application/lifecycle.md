---
sidebar_position: 2
id: "id/titan/application/lifecycle"
slug: "/id/docs/titan/application/lifecycle"
title: "Siklus Hidup"
description: "OnInit, OnStart, OnStop, OnDestroy — kapan masing-masing dijalankan, dalam urutan apa, dan apa yang harus diletakkan di masing-masing."
locale: "id"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "c0e808edbfef529f"
---

# Siklus Hidup {#lifecycle}

Setiap provider dalam container memiliki opsi untuk berpartisipasi dalam siklus hidup aplikasi. Empat antarmuka hook, dijalankan sesuai urutan dependensi, dengan kontrak bertipe.

## Empat hook {#the-four-hooks}

| Antarmuka     | Metode            | Dijalankan saat                                                         |
| ------------- | ----------------- | ----------------------------------------------------------------------- |
| `OnInit`      | `onInit()`        | Setelah container me-resolve provider; sebelum `onStart`                |
| `OnStart`     | `onStart()`       | Setelah semua `onInit` selesai; saat aplikasi memasuki status running   |
| `OnStop`      | `onStop()`        | Saat `app.stop()` berjalan; dalam urutan dependensi **terbalik**        |
| `OnDestroy`   | `onDestroy()`     | Fase pembersihan akhir; setelah `onStop`                                |

Diagram di bawah ini menampilkan fase-fase hook terhadap sumbu publik `ApplicationState` (`created → starting → started → stopping → stopped`, ditambah `failed`). `onInit` berjalan di dalam transisi `starting` (sebagian besar selama inisialisasi eager — lihat [Bootstrap](./bootstrap.md)):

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

Implementasikan hanya yang Anda butuhkan. Provider tanpa hook tidak menjadi masalah — provider tersebut dikonstruksi dan digunakan; tidak ada kode siklus hidup yang berjalan untuknya.

## Kapan menggunakan yang mana {#when-to-use-which}

- **`onInit`** — pekerjaan yang menghasilkan state yang menjadi tempat bergantung *konsumen konstruktor Anda*. Pemanasan cache, validasi skema, prakompilasi dekoder. Berjalan sebelum layanan mana pun yang bergantung pada Anda dapat menyelesaikan `onInit` *miliknya*.
- **`onStart`** — pekerjaan yang membuka sumber daya eksternal atau memulai aktivitas latar belakang. Pool koneksi basis data, klien redis, registrasi pekerjaan terjadwal, file watcher.
- **`onStop`** — menutup apa yang dibuka oleh `onStart`. Menguras pekerjaan yang sedang berlangsung (in-flight). Membatalkan timer.
- **`onDestroy`** — pembersihan akhir. Mengosongkan buffer. Menulis state terakhir ke disk. **Jangan memulai pekerjaan baru di sini.**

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

Keempat metode dapat bersifat `async`. Framework melakukan `await` pada masing-masing metode. Signature-nya adalah `() => void | Promise<void>`.

## Hook yang ditandai dekorator {#decorator-marked-hooks}

Padanan dekorator untuk `OnInit` dan `OnDestroy` adalah `@PostConstruct` dan `@PreDestroy`:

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

`@PostConstruct` setara dengan `OnInit.onInit()`; `@PreDestroy` setara dengan `OnDestroy.onDestroy()`. Untuk `OnStart` dan `OnStop`, implementasikan dalam bentuk antarmuka — tidak ada padanan dekoratornya, dan hal ini disengaja (batasan start/stop berbeda secara semantik dan penggunaan antarmuka memaksa pemilihan tersebut secara eksplisit).

## Jaminan urutan dependensi {#dependency-order-guarantees}

Diberikan:

```
A   (no deps)
B   depends on A
C   depends on B
D   depends on A
```

Urutan siklus hidupnya adalah:

| Fase     | Urutan                                                          |
| --------- | -------------------------------------------------------------- |
| `onInit`  | `A`, lalu `B` dan `D` secara paralel, lalu `C`                 |
| `onStart` | Sama seperti `onInit`                                          |
| `onStop`  | `C`, lalu `B` dan `D` secara paralel, lalu `A`                 |
| `onDestroy` | Urutan terbalik; koordinasi bertahap — lihat [Shutdown](./shutdown.md) |

**Jaminan.** `onInit` Anda tidak akan dipanggil sampai setiap provider yang menjadi dependensi konstruktor Anda telah menyelesaikan `onInit`. `onStop` Anda akan dipanggil sebelum provider mana pun yang menjadi dependensi konstruktor Anda dipanggil `onStop`-nya.

## Semantik kegagalan {#failure-semantics}

- **Kegagalan di `onInit` atau `onStart`** — startup dibatalkan. Modul yang sudah menyelesaikan `onStart` di-rollback melalui `onStop` miliknya dalam urutan terbalik, container di-dispose, aplikasi bertransisi ke `Failed`, dan `start()` melakukan reject dengan error asal (kegagalan modul dibungkus dengan nama modul dan fase yang gagal).
- **Kegagalan di `onStop`** — shutdown berlanjut. Kegagalan dicatat ke log bersama nama provider yang gagal; `onStop` provider berikutnya tetap berjalan. `onStop` yang gagal tidak boleh menelantarkan sumber daya yang dipegang oleh provider lain.
- **Kegagalan di `onDestroy`** — sama seperti `onStop`. Shutdown bertahap tetap memiliki batas waktu keras; lihat [Shutdown](./shutdown.md).

## Hook siklus hidup tingkat aplikasi {#application-level-lifecycle-hooks}

Antarmuka `IApplication` juga mengekspos metode registrasi sederhana untuk hook ad-hoc (tidak terikat pada suatu provider):

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

Metode-metode ini berguna untuk penyiapan tingkat aplikasi yang bukan milik satu modul tertentu (misalnya mengikat SDK pihak ketiga).

## Anti-pola {#anti-patterns}

- **Loop sleep di dalam hook siklus hidup.** Jika Anda mendapati diri Anda menulis `while (!this.ready) await sleep(100)`, Anda sedang membalikkan dependensi. Jadikan apa pun yang menghasilkan kesiapan tersebut sebagai dependensi dari provider ini; framework akan mengurutkannya untuk Anda.
- **State lintas-provider di `onInit`.** Membaca state provider lain selama `onInit` adalah perilaku yang tidak terdefinisi — provider lain tersebut mungkin belum menyelesaikan `onInit`-nya sendiri. Gunakan `onStart` untuk state lintas-provider jika Anda memang harus melakukannya.
- **Melempar error untuk kondisi yang dapat dicoba ulang.** Error yang dilempar akan membatalkan startup. Jika basis data tidak tersedia sebentar saat boot, Anda tentu ingin `onStart` mencoba ulang dengan backoff (gunakan helper `computeBackoff` di `@omnitron-dev/titan/utils`), bukan membuat proses crash.
- **Koordinasi shutdown mandiri.** Saat menjalankan worker di luar `Application`, gunakan `LifecycleController` dari `@omnitron-dev/titan/lifecycle` secara langsung — lihat [Shutdown Teratur](./shutdown.md#standalone-lifecycle-controller).
- **Melupakan `onStop`.** Apa pun yang Anda buka di `onStart` harus ditutup di `onStop`. Framework tidak dapat melepaskan file descriptor, socket, atau handle timer untuk Anda.

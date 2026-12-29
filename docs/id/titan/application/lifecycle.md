---
sidebar_position: 2
id: "id/titan/application/lifecycle"
slug: "/id/docs/titan/application/lifecycle"
title: "Siklus Hidup"
description: "OnInit, OnStart, OnStop, OnDestroy — kapan masing-masing dijalankan, urutannya, dan apa yang harus ditempatkan di dalamnya."
locale: "id"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "a667f3c504f9638b"
---

# Siklus Hidup {#lifecycle}

Provider dan modul berpartisipasi dalam siklus hidup aplikasi melalui kontrak hook yang berbeda:

- **Provider (`@Injectable()` / `@Service()`)** — Nexus DI memanggil
  `onInit()` / `initialize()` / `@PostConstruct` saat inisialisasi dan
  `onDestroy()` / `dispose()` / `@PreDestroy` saat pembongkaran (jika sebuah provider
  mendefinisikan `dispose()` sekaligus `onDestroy()`, **hanya `dispose()` yang dijalankan**).
  Nexus DI **tidak** memanggil `onStart()` atau `onStop()` pada provider.
- **Modul (`@Module` / `IModule`) dan `Application`** — Titan memanggil
  `onRegister(app)`, `onStart(app)`, dan `onStop(app)` pada kelas `@Module`
  yang terdaftar, serta callback yang didaftarkan melalui `app.onStart()` dan `app.onStop()`.

## Empat hook {#the-four-hooks}

| Antarmuka / Hook | Metode | Pemilik | Dijalankan saat |
| ---------------- | ------ | ------- | --------------- |
| `OnInit` | `onInit()` / `initialize()` | Provider (`@Injectable` / `@Service`) | Setelah container me-resolve provider; sebelum `onStart` modul |
| `IModule` (`OnStart`) | `onStart(app)` | Kelas `@Module` & `app.onStart()` | Setelah `onInit` provider eager; begitu aplikasi memasuki state berjalan (`onRegister(app)` berjalan lebih awal saat registrasi) |
| `IModule` (`OnStop`) | `onStop(app)` | Kelas `@Module` & `app.onStop()` | Saat `app.stop()` dijalankan; urutan dependensi modul **terbalik** |
| `OnDestroy` | `onDestroy()` / `dispose()` | Provider (`@Injectable` / `@Service`) | Fase pembuangan akhir container DI; setelah `onStop` |

Diagram di bawah menunjukkan fase hook terhadap sumbu
`ApplicationState` publik (`created → starting → started → stopping →
stopped`, ditambah `failed`). `onInit` berjalan di dalam transisi `starting`
(sebagian besar selama inisialisasi eager — lihat [Bootstrap](./bootstrap.md)):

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

Implementasikan hanya yang Anda perlukan. Provider tanpa hook tidak masalah —
provider tersebut dikonstruksi dan digunakan; tidak ada kode siklus hidup yang dijalankan untuknya.

## Kapan menggunakan yang mana {#when-to-use-which}

- **`onInit` (provider)** — pekerjaan yang menghasilkan state yang menjadi dependensi
  *konsumen konstruktor Anda*. Pemanasan cache, validasi skema, prakompilasi
  decoder. Berjalan sebelum provider mana pun yang bergantung pada Anda dapat
  menyelesaikan `onInit` *miliknya*.
- **`onStart` (`@Module` / `app.onStart`)** — pekerjaan yang membuka sumber daya
  eksternal atau memulai aktivitas latar belakang setelah pengkabelan DI selesai.
  Pool koneksi basis data, klien redis, registrasi pekerjaan terjadwal,
  file watcher.
- **`onStop` (`@Module` / `app.onStop`)** — tutup apa yang dibuka oleh `onStart`.
  Kuras pekerjaan yang sedang berjalan (in-flight). Batalkan timer.
- **`onDestroy` / `dispose` (provider)** — pembersihan sumber daya akhir selama
  pembuangan container. Flush buffer, tutup handle. **Jangan memulai pekerjaan baru di sini.**

## Signature hook {#hook-signatures}

Provider mengimplementasikan `onInit()` / `onDestroy()` (atau `@PostConstruct` /
`@PreDestroy`):

```typescript
import { Module, Service } from '@omnitron-dev/titan';
import type { IApplication, OnInit, OnDestroy } from '@omnitron-dev/titan/application';
import type { IModule } from '@omnitron-dev/titan/nexus';

@Service({ name: 'Users', version: '1.0.0' })
export class UsersService implements OnInit, OnDestroy {
  async onInit(): Promise<void> {
    await this.cache.warm();
  }

  async onDestroy(): Promise<void> {
    await this.metricsBuffer.flush();
  }
}

@Module({ providers: [UsersService] })
export class UsersModule implements IModule {
  readonly name = 'UsersModule';

  async onRegister(_app: IApplication): Promise<void> {
    // optional pre-start module registration hook
  }

  async onStart(_app: IApplication): Promise<void> {
    await this.db.connect();
  }

  async onStop(_app: IApplication): Promise<void> {
    await this.db.disconnect();
  }
}
```

Semua metode hook dapat bersifat `async`. Framework melakukan await pada masing-masing metode.
Hook provider tidak menerima argumen; hook modul `onRegister` / `onStart` / `onStop`
menerima instance `IApplication`.

## Hook bertanda dekorator {#decorator-marked-hooks}

Padanan dekorator untuk `OnInit` dan `OnDestroy` adalah
`@PostConstruct` dan `@PreDestroy`:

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

`@PostConstruct` setara dengan `OnInit.onInit()`; `@PreDestroy`
setara dengan `OnDestroy.onDestroy()` (ingat: jika sebuah provider mendefinisikan
`dispose()`, Nexus DI memanggil `dispose()` alih-alih `onDestroy()`). Untuk fase
start/stop modul, implementasikan `onStart(app)` / `onStop(app)` pada kelas `@Module`
Anda (atau daftarkan `app.onStart()` / `app.onStop()`) — tidak ada padanan
dekoratornya, dan `onStart` / `onStop` pada provider `@Injectable()` atau `@Service()`
tidak dipanggil oleh Nexus DI.

## Jaminan urutan dependensi {#dependency-order-guarantees}

Diberikan:

```
A   (no deps)
B   depends on A
C   depends on B
D   depends on A
```

Urutan siklus hidupnya adalah:

| Fase | Urutan |
| ---- | ------ |
| `onInit` | `A`, lalu `B` dan `D` secara paralel, lalu `C` |
| `onStart` | Sama seperti `onInit` |
| `onStop` | `C`, lalu `B` dan `D` secara paralel, lalu `A` |
| `onDestroy` | Urutan terbalik; koordinasi bertahap — lihat [Shutdown](./shutdown.md) |

**Jaminan.** `onInit` Anda tidak akan dipanggil hingga setiap provider
yang menjadi dependensi konstruktor Anda selesai menjalankan `onInit`. `onStop` Anda
akan dipanggil sebelum provider mana pun yang menjadi dependensi konstruktor Anda
dipanggil `onStop`-nya.

## Semantik kegagalan {#failure-semantics}

- **Kegagalan pada `onInit` atau `onStart`** — startup dibatalkan. Modul
  yang sudah menyelesaikan `onStart` akan di-rollback melalui `onStop` mereka
  dalam urutan terbalik, container dibuang, aplikasi beralih ke
  `Failed`, dan `start()` menolak dengan error pemicu awal (kegagalan modul
  dibungkus dengan nama modul dan fase yang gagal).
- **Kegagalan pada `onStop`** — shutdown tetap berlanjut. Kegagalan tersebut
  dicatat ke log bersama nama provider yang gagal; `onStop` provider berikutnya
  tetap dijalankan. `onStop` yang gagal tidak boleh membuat sumber daya yang dipegang
  oleh provider lain terbengkalai.
- **Kegagalan pada `onDestroy`** — sama seperti `onStop`. Terlepas dari itu,
  shutdown bertahap memiliki batas waktu keras (hard timeout); lihat
  [Shutdown](./shutdown.md).

## Hook siklus hidup tingkat aplikasi {#application-level-lifecycle-hooks}

Antarmuka `IApplication` juga menyediakan metode registrasi
sederhana untuk hook ad-hoc (tidak terikat pada sebuah provider):

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

Metode ini berguna untuk penyiapan tingkat aplikasi yang tidak termasuk dalam
satu modul tertentu (misalnya mengikat SDK pihak ketiga).

## Anti-pattern {#anti-patterns}

- **Loop sleep di dalam hook siklus hidup.** Jika Anda mendapati diri Anda menulis
  `while (!this.ready) await sleep(100)`, Anda membalikkan arah
  dependensi. Jadikan apa pun yang menghasilkan kesiapan tersebut sebagai dependensi
  dari provider ini; framework akan mengurutkannya untuk Anda.
- **State lintas-provider di `onInit`.** Membaca state provider lain
  selama `onInit` merupakan perilaku tak terdefinisi (undefined behaviour) — provider lain
  tersebut mungkin belum menyelesaikan `onInit`-nya sendiri. Gunakan `onStart` untuk
  state lintas-provider jika Anda memang membutuhkannya.
- **Melempar error untuk kondisi yang dapat dicoba ulang.** Error yang dilempar
  membatalkan startup. Jika basis data tidak tersedia sesaat saat boot, sebaiknya
  `onStart` melakukan percobaan ulang dengan backoff (gunakan helper `computeBackoff`
  di `@omnitron-dev/titan/utils`), bukan membuat proses crash.
- **Koordinasi shutdown mandiri.** Saat menjalankan worker di luar `Application`,
  gunakan `LifecycleController` dari `@omnitron-dev/titan/lifecycle` secara langsung — lihat
  [Graceful Shutdown](./shutdown.md#standalone-lifecycle-controller).
- **Melupakan `onStop`.** Apa pun yang Anda buka di `onStart` harus
  ditutup di `onStop`. Framework tidak dapat melepaskan file descriptor,
  socket, atau timer handle untuk Anda.

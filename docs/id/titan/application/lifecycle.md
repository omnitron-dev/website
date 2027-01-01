---
sidebar_position: 2
id: "id/titan/application/lifecycle"
slug: "/id/docs/titan/application/lifecycle"
title: "Siklus Hidup"
description: "OnInit, OnStart, OnStop, OnDestroy — kapan masing-masing dipicu, dalam urutan apa, dan apa yang harus ditempatkan di dalamnya."
locale: "id"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "fec13d8a70aa1a8c"
---

# Siklus Hidup {#lifecycle}

Provider dan modul berpartisipasi dalam siklus hidup aplikasi melalui
kontrak hook yang berbeda:

- **Provider (`@Injectable()` / `@Service()`)** — Nexus DI memanggil
  `onInit()` / `initialize()` / `@PostConstruct` saat inisialisasi dan
  `onDestroy()` / `dispose()` / `@PreDestroy` saat pembongkaran (jika suatu provider
  mendefinisikan `dispose()` sekaligus `onDestroy()`, **hanya `dispose()` yang berjalan**).
  Nexus DI **tidak** memanggil `onStart()` atau `onStop()` pada provider.
- **Modul (`@Module` / `IModule`) dan `Application`** — Titan memanggil
  `onRegister(app)`, `onStart(app)`, dan `onStop(app)` pada kelas `@Module`
  yang terdaftar, serta callback yang didaftarkan melalui `app.onStart()` dan `app.onStop()`.

## Empat hook utama {#the-four-hooks}

| Antarmuka / Hook | Metode | Pemilik | Dipicu saat |
| ---------------- | ------ | ------- | ----------- |
| `OnInit` | `onInit()` / `initialize()` | Provider (`@Injectable` / `@Service`) | Setelah container me-resolve provider (singleton eager berjalan selama `Application.create()`); sebelum `onStart` modul |
| `IModule` (`OnStart`) | `onStart(app)` | Kelas `@Module` & `app.onStart()` | Secara berurutan mengikuti urutan dependensi modul selama `app.start()` (`onRegister(app)` berjalan lebih awal saat pendaftaran) |
| `OnDestroy` | `onDestroy()` / `dispose()` | Provider (`@Injectable` / `@Service`) | Selama `app.stop()` **sebelum** `onStop` / `onDestroy` modul (sehingga provider dapat menguras pekerjaan sementara pool milik modul tetap terbuka) |
| `IModule` (`OnStop`) | `onStop(app)` | Kelas `@Module` & `app.onStop()` | Selama `app.stop()` **setelah** pembuangan provider (`destroyInstances()`), secara berurutan dalam urutan dependensi modul **terbalik**, diikuti penghentian Netron dan pembersihan |

Diagram di bawah ini menampilkan fase-fase hook terhadap sumbu
`ApplicationState` publik (`created → starting → started → stopping →
stopped`, serta `failed`). `onInit` provider eager berjalan selama
`Application.create()` (dengan sisa inisialisasi yang disapu selama `start()`), dan
selama `stop()` Titan menjalankan hook `app.onStop` → tugas shutdown → `onDestroy` /
`dispose` provider → `onStop` / `onDestroy` modul → penghentian Netron →
pembersihan:

```mermaid
stateDiagram-v2
  [*] --> Created: Application.create() (eager onInit)
  Created --> Starting: app.start()
  Starting --> Started: module onStart (dep order) + app.onStart
  Started --> Stopping: app.stop() | signal
  Stopping --> Stopped: app.onStop → provider onDestroy → module onStop (reverse)
  Stopped --> [*]
  Starting --> Failed: hook throws
  Started --> Failed: uncaught
  Failed --> [*]
```

```typescript
import type { OnInit, OnStart, OnStop, OnDestroy } from '@omnitron-dev/titan/application';
```

Implementasikan hanya yang Anda butuhkan. Provider tanpa hook tidak masalah —
provider tersebut tetap dikonstruksi dan digunakan; tidak ada kode siklus hidup yang dijalankan untuknya.

## Kapan menggunakan masing-masing {#when-to-use-which}

- **`onInit` (provider)** — pekerjaan yang menghasilkan state yang menjadi tempat bergantung
  *konsumen konstruktor Anda*. Pemanasan cache, validasi skema, prakompilasi
  decoder. Berjalan sebelum provider mana pun yang bergantung pada Anda dapat
  menyelesaikan `onInit` *miliknya*.
- **`onStart` (`@Module` / `app.onStart`)** — pekerjaan yang membuka sumber daya
  eksternal atau memulai aktivitas latar belakang setelah wiring DI selesai.
  Pool koneksi basis data, klien redis, pendaftaran pekerjaan terjadwal,
  pemantau berkas.
- **`onStop` (`@Module` / `app.onStop`)** — menutup apa yang dibuka oleh `onStart`.
  Menguras pekerjaan yang sedang berjalan (in-flight). Membatalkan timer.
- **`onDestroy` / `dispose` (provider)** — pembersihan sumber daya akhir selama
  pembuangan container. Mengosongkan buffer, menutup handle. **Jangan memulai pekerjaan baru di sini.**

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

Semua metode hook dapat berupa `async`. Framework menunggu setiap metode selesai. Hook provider tidak
menerima argumen; hook modul `onRegister` / `onStart` / `onStop` menerima
instans `IApplication`.

## Hook yang ditandai dekorator {#decorator-marked-hooks}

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
setara dengan `OnDestroy.onDestroy()` (ingat: jika suatu provider mendefinisikan
`dispose()`, Nexus DI memanggil `dispose()` alih-alih `onDestroy()`). Untuk fase
mulai/henti modul, implementasikan `onStart(app)` / `onStop(app)` pada kelas `@Module`
Anda (atau daftarkan `app.onStart()` / `app.onStop()`) — tidak ada padanan
dekorator untuk ini, dan `onStart` / `onStop` pada provider `@Injectable()` atau `@Service()`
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

| Fase      | Urutan                                                         |
| --------- | -------------------------------------------------------------- |
| `onInit` (provider) | Urutan dependensi topologis (`A`, lalu `B` dan `D` setelah `A`, lalu `C` setelah `B`) |
| `onStart` (modul)   | Urutan modul topologis **berurutan** (`A`, lalu `B`, `D`, `C`) |
| `onDestroy` / `dispose` (provider) | Berjalan **sebelum** `onStop` modul sehingga provider yang sedang menguras pekerjaan masih dapat menggunakan pool milik modul |
| `onStop` / `onDestroy` (modul) | Urutan modul topologis terbalik **berurutan** (`C`, `D`, `B`, lalu `A`) |

**Jaminan.** `onInit` provider Anda tidak akan dipanggil sampai setiap provider
yang menjadi dependensi konstruktor Anda telah menyelesaikan `onInit`. Selama shutdown, provider
DI dibuang sebelum modul menjalankan `onStop` dalam urutan dependensi terbalik,
dan hook modul dieksekusi secara berurutan (tidak pernah berpacu dengan modul saudara).

## Semantik kegagalan {#failure-semantics}

- **Kegagalan di `onInit` atau `onStart`** — startup dibatalkan. Modul
  yang telah menyelesaikan `onStart` di-rollback melalui `onStop` masing-masing
  dalam urutan terbalik, container dibuang, aplikasi bertransisi ke
  `Failed`, dan `start()` me-reject dengan galat asal (kegagalan modul
  dibungkus dengan nama modul dan fase yang gagal).
- **Kegagalan di `onStop`** — shutdown tetap berlanjut. Kegagalan dicatat
  di log bersama nama provider yang gagal; `onStop` milik provider berikutnya
  tetap berjalan. `onStop` yang gagal tidak boleh membuat sumber daya yang
  dipegang provider lain terlantar.
- **Kegagalan di `onDestroy`** — sama seperti `onStop`. Shutdown bertahap
  tetap memiliki batas waktu keras (hard timeout); lihat
  [Penghentian](./shutdown.md).

## Hook siklus hidup tingkat aplikasi {#application-level-lifecycle-hooks}

Antarmuka `IApplication` juga menyediakan metode pendaftaran sederhana
untuk hook ad-hoc (tidak terikat pada suatu provider):

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

Hook ini berguna untuk penyiapan tingkat aplikasi yang bukan milik
modul tertentu saja (misalnya mengikat SDK pihak ketiga).

## Anti-pola {#anti-patterns}

- **Loop sleep di dalam hook siklus hidup.** Jika Anda mendapati diri Anda menulis
  `while (!this.ready) await sleep(100)`, berarti Anda membalikkan
  dependensi. Jadikan apa pun yang menghasilkan kesiapan tersebut sebagai dependensi
  provider Anda; framework akan mengatur urutannya untuk Anda.
- **State lintas provider di `onInit`.** Membaca state provider lain
  selama `onInit` adalah perilaku yang tidak terdefinisi (undefined behaviour) — provider lain
  tersebut mungkin belum menyelesaikan `onInit` miliknya sendiri. Gunakan `onStart` untuk
  state lintas provider jika memang diperlukan.
- **Melempar galat untuk kondisi yang dapat dicoba ulang.** Galat yang dilempar akan membatalkan
  startup. Jika basis data sempat tidak tersedia saat boot, Anda sebaiknya membuat
  `onStart` mencoba ulang dengan backoff (gunakan helper `computeBackoff`
  di `@omnitron-dev/titan/utils`), bukan membuat proses crash.
- **Koordinasi shutdown mandiri.** Saat menjalankan worker di luar `Application`,
  gunakan `LifecycleController` dari `@omnitron-dev/titan/lifecycle` secara langsung — lihat
  [Penghentian Terkendali](./shutdown.md#standalone-lifecycle-controller).
- **Melupakan `onStop`.** Apa pun yang Anda buka di `onStart` harus
  ditutup di `onStop`. Framework tidak dapat melepaskan deskriptor berkas,
  soket, atau handle timer untuk Anda.

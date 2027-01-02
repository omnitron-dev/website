---
sidebar_position: 2
id: "id/titan/application/lifecycle"
slug: "/id/docs/titan/application/lifecycle"
title: "Siklus Hidup"
description: "OnInit, OnStart, OnStop, OnDestroy — kapan masing-masing dijalankan, dalam urutan apa, dan apa yang harus diletakkan di dalamnya."
locale: "id"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "ef98fa978c99b539"
---

# Siklus Hidup {#lifecycle}

Provider dan modul berpartisipasi dalam siklus hidup aplikasi melalui kontrak hook yang berbeda:

- **Provider (`@Injectable()` / `@Service()`)** — Nexus DI memanggil
  `onInit()` / `initialize()` / `@PostConstruct` saat inisialisasi dan
  `onDestroy()` / `dispose()` / `@PreDestroy` saat teardown (jika sebuah provider
  mendefinisikan `dispose()` sekaligus `onDestroy()`, **hanya `dispose()` yang berjalan**).
  Nexus DI **tidak** memanggil `onStart()` atau `onStop()` pada provider.
- **Modul (`@Module` / `IModule`) dan `Application`** — Titan memanggil
  `onRegister(app)`, `onStart(app)`, dan `onStop(app)` pada kelas `@Module`
  yang terdaftar, serta callback yang didaftarkan melalui `app.onStart()` dan `app.onStop()`.

## Keempat hook {#the-four-hooks}

| Antarmuka / Hook | Metode | Pemilik | Dijalankan saat |
| ---------------- | ------ | ------- | --------------- |
| `OnInit` | `onInit()` / `initialize()` | Provider (`@Injectable` / `@Service`) | Setelah container me-resolve provider (singleton eager berjalan selama `Application.create()`); sebelum `onStart` modul |
| `IModule` (`OnStart`) | `onStart(app)` | Kelas `@Module` & `app.onStart()` | Secara berurutan mengikuti urutan dependensi modul selama `app.start()` (`onRegister(app)` berjalan selama `app.start()` tepat sebelum `onStart(app)` masing-masing modul) |
| `OnDestroy` | `onDestroy()` / `dispose()` | Provider (`@Injectable` / `@Service`) | Selama `app.stop()` **sebelum** `onStop` / `onDestroy` modul (sehingga provider dapat mengosongkan antrean sementara pool milik modul masih terbuka) |
| `IModule` (`OnStop`) | `onStop(app)` | Kelas `@Module` & `app.onStop()` | Selama `app.stop()` **setelah** penghancuran provider (`destroyInstances()`), secara berurutan dalam urutan dependensi modul **terbalik**, diikuti oleh penghentian Netron dan pembersihan |

Diagram di bawah menunjukkan fase-fase hook terhadap sumbu
`ApplicationState` publik (`created → starting → started → stopping →
stopped`, ditambah `failed`). `onInit` provider eager berjalan selama
`Application.create()` (dengan sisa init apa pun disapu selama `start()`), dan
selama `stop()` Titan menjalankan hook `app.onStop` → tugas shutdown →
`onDestroy` / `dispose` provider → `onStop` / `onDestroy` modul → penghentian Netron →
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

Implementasikan hanya yang Anda perlukan. Provider tanpa hook tidak masalah —
provider tersebut tetap dikonstruksi dan digunakan; tidak ada kode siklus hidup yang berjalan untuknya.

## Kapan menggunakan masing-masing {#when-to-use-which}

- **`onInit` (provider)** — pekerjaan yang menghasilkan state yang bergantung pada
  *konsumen konstruktor* Anda. Pemanasan cache, validasi skema, prakompilasi
  decoder. Berjalan sebelum provider mana pun yang bergantung pada Anda dapat
  menyelesaikan `onInit` *miliknya*.
- **`onStart` (`@Module` / `app.onStart`)** — pekerjaan yang membuka sumber daya
  eksternal atau memulai aktivitas latar belakang setelah wiring DI selesai.
  Pool koneksi basis data, klien redis, pendaftaran job terjadwal,
  file watcher.
- **`onStop` (`@Module` / `app.onStop`)** — menutup apa yang dibuka oleh `onStart`.
  Menyelesaikan pekerjaan yang sedang berjalan (in-flight). Membatalkan timer.
- **`onDestroy` / `dispose` (provider)** — pembersihan sumber daya akhir selama
  penghancuran container. Mengosongkan buffer, menutup handle. **Jangan memulai pekerjaan baru di sini.**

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

Semua metode hook dapat bersifat `async`. Framework menunggu (await) masing-masing hook. Hook provider
tidak menerima argumen; hook `onRegister` / `onStart` / `onStop` modul menerima
instance `IApplication`.

## Hook bertanda decorator {#decorator-marked-hooks}

Padanan decorator untuk `OnInit` dan `OnDestroy` adalah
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
decorator, dan `onStart` / `onStop` pada provider `@Injectable()` atau `@Service()`
tidak dipanggil oleh Nexus DI.

## Jaminan urutan dependensi {#dependency-order-guarantees}

Diketahui:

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
| `onStart` (modul) | Urutan modul topologis **berurutan** (`A`, lalu `B`, `D`, `C`) |
| `onDestroy` / `dispose` (provider) | Berjalan **sebelum** `onStop` modul sehingga provider yang sedang mengosongkan pekerjaan masih dapat menggunakan pool milik modul |
| `onStop` / `onDestroy` (modul) | Urutan modul topologis terbalik **berurutan** (`C`, `D`, `B`, lalu `A`) |

**Jaminan.** `onInit` provider Anda tidak akan dipanggil sampai setiap provider
yang menjadi dependensi konstruktor Anda selesai menjalankan `onInit`. Selama shutdown,
provider DI dihancurkan sebelum modul menjalankan `onStop` dalam urutan dependensi terbalik,
dan hook modul dieksekusi secara berurutan (tidak pernah berpacu dengan modul saudara).

## Semantik kegagalan {#failure-semantics}

- **Kegagalan di `onInit` atau `onStart`** — provider singleton eager yang
  `onInit`-nya melempar error selama `eagerlyInitialize()` milik `Application.create()` akan langsung
  me-reject `Application.create()` (sedangkan hook tersisa yang disapu oleh
  `container.initialize()` di akhir `start()` menangkap dan mencatat error tanpa
  membatalkan start). Kegagalan di `onStart` modul atau aplikasi membatalkan startup: modul
  yang sudah menyelesaikan `onStart` di-rollback melalui `onStop` masing-masing
  dalam urutan terbalik, container dihancurkan, aplikasi bertransisi ke
  `Failed`, dan `start()` me-reject dengan error asal (kegagalan modul
  dibungkus dengan nama modul dan fase yang gagal).
- **Kegagalan di `onStop`** — selama graceful shutdown (default), kegagalan
  `onStop` modul dicatat di log dan shutdown tetap berlanjut sehingga modul yang gagal tidak
  menelantarkan sumber daya yang dipegang oleh modul lain. Memanggil `app.stop({ graceful: false })`
  (tanpa `force: true`) melempar ulang error `onStop` modul.
- **Kegagalan di `onDestroy`** — sama seperti `onStop` graceful. Shutdown bertahap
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
modul mana pun (misalnya mengikat SDK pihak ketiga).

## Anti-pola {#anti-patterns}

- **Loop sleep di dalam hook siklus hidup.** Jika Anda mendapati diri Anda menulis
  `while (!this.ready) await sleep(100)`, berarti Anda membalik
  dependensi. Jadikan apa pun yang menghasilkan kesiapan tersebut sebagai dependensi
  dari provider ini; framework akan mengurutkannya untuk Anda.
- **State lintas provider di `onInit`.** Membaca state provider lain
  selama `onInit` merupakan perilaku yang tidak terdefinisi — provider lain tersebut
  mungkin belum menyelesaikan `onInit`-nya sendiri. Gunakan `onStart` untuk
  state lintas provider jika memang harus.
- **Melempar error untuk kondisi yang dapat dicoba ulang.** Error yang dilempar akan membatalkan
  startup. Jika basis data sempat tidak tersedia saat boot, Anda sebaiknya
  membuat `onStart` mencoba ulang dengan backoff (gunakan helper `computeBackoff`
  di `@omnitron-dev/titan/utils`), bukan membuat proses crash.
- **Koordinasi shutdown mandiri.** Saat menjalankan worker di luar `Application`,
  gunakan `LifecycleController` dari `@omnitron-dev/titan/lifecycle` secara langsung — lihat
  [Penghentian Bertahap](./shutdown.md#standalone-lifecycle-controller).
- **Melupakan `onStop`.** Apa pun yang Anda buka di `onStart` harus
  ditutup di `onStop`. Framework tidak dapat melepaskan file descriptor,
  socket, atau handle timer untuk Anda.

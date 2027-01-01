---
sidebar_position: 1
id: "id/titan/application/index"
slug: "/id/docs/titan/application"
title: "Aplikasi"
description: "Kernel aplikasi Titan — apa yang dimilikinya, apa yang dieksposnya, dan cara menggunakannya."
locale: "id"
canonicalId: "titan/application/index"
canonicalSha256: "6248245b1035aa24"
---

# Aplikasi {#application}

Objek `Application` adalah kernel runtime. Objek ini memiliki container,
siklus hidup, registri modul, dan event bus. Setiap proses Titan
memiliki tepat satu objek ini.

## Antarmuka publik {#public-surface}

```typescript
import {
  Application,
  createApp,
  createAndStartApp,
  startApp,
  ApplicationToken,
  type IApplication,
  type IApplicationOptions,
} from '@omnitron-dev/titan';
```

| Simbol                  | Tujuan                                                  |
| ----------------------- | -------------------------------------------------------- |
| `Application`           | Kelas orkestrator                                   |
| `Application.create()`  | Factory **asinkron** statis; mendaftarkan modul + modul inti, mengembalikan aplikasi yang telah dikonfigurasi (belum dijalankan) |
| `createApp`             | `new Application(options)` sinkron — hanya membungkus konstruktor; **tidak** mendaftarkan modul atau modul inti (keduanya dijalankan secara lazy saat `start()`) |
| `createAndStartApp()`   | Bootstrap sekali panggil: `createApp` + `app.use(...)` per modul + `app.start()` |
| `startApp`              | `createApp` sinkron + `await app.start()`                  |
| `IApplication`          | Antarmuka publik                                         |
| `IApplicationOptions`   | Opsi konstruktor                                      |
| `ApplicationToken`      | Token DI untuk menginjeksi aplikasi ke dalam provider       |

## Aplikasi minimal {#the-minimal-app}

```typescript
import { Application, Module, Injectable, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';

@Injectable()
@Service({ name: 'Calculator' })
class CalculatorService {
  @Public()
  add(a: number, b: number): number {
    return a + b;
  }
}

@Module({
  providers: [CalculatorService],
})
class AppModule {}

const app = await Application.create({ modules: [AppModule] });
await app.start();
```

Tiga hal terjadi, secara berurutan:

1. `Application.create` membangun container, mendaftarkan `AppModule`,
   dan me-resolve `CalculatorService` (cakupan singleton, default).
2. `app.start()` menjalankan fase siklus hidup untuk setiap provider.
3. Aplikasi kini **berjalan**. Pemanggilan ke `CalculatorService.add`
   diteruskan melalui container.

> **Jaringan tidak ada di dalam kernel.** Inti Titan tidak melakukan binding
> transport HTTP/WebSocket/TCP/Unix secara langsung. Transport Netron
> dihubungkan melalui modul khusus (atau melalui pengaturan provider Anda sendiri
> yang mengonstruksi `Netron` dan mendaftarkan transport). Lihat
> [Netron RPC](../netron.md) untuk pola binding transport.

## `Application.create` — dua overload {#applicationcreate--two-overloads}

```typescript
// Form 1: module-first.
static create(module: ModuleInput, options?: IApplicationOptions): Promise<Application>;

// Form 2: options-only (matches the canonical README example).
static create(options?: CreateOptions): Promise<Application>;
```

`CreateOptions` memperluas `IApplicationOptions` dengan pengkabelan modul:

```typescript
const app = await Application.create({
  // From IApplicationOptions
  name:    'my-api',
  version: '2.3.1',
  container: undefined,
  config:    undefined,
  debug:     false,
  logging:   { level: 'info' },
  gracefulShutdownTimeout: 30_000,
  processHandlers:         true,
  disableGracefulShutdown: false,
  disableCoreModules:      false,

  // Module wiring
  modules:    [AppModule],
  imports:    [],            // module tokens to import without registering classes
  providers:  [],            // [token, providerDef][] tuples for root-level providers

  // Auto-discovery (off by default)
  autoDiscovery: false,
  scanPaths:     ['./modules', './src/modules'],
  excludePaths:  [],
});
```

Semua field bersifat opsional. Framework memilih nilai default yang masuk akal —
pemanggilan tanpa argumen mengembalikan aplikasi yang siap pakai (meskipun kosong).

## Modul inti {#core-modules}

Ketika `disableCoreModules` bernilai `false` (default), framework
memuat tiga layanan inti secara otomatis:

- `ConfigModule` — konfigurasi bertipe dengan sumber file/env/objek/argv.
  Lihat [Konfigurasi](../configuration/overview.md).
- `LoggerModule` — logging terstruktur berbasis pino. Lihat
  [Logging](../logging/overview.md).
- `Netron` (`NETRON_TOKEN`) — instance RPC Netron singleton yang dikonfigurasi dari
  `config.netron`. Lihat [Netron RPC](../netron.md).

Berikan `disableCoreModules: true` jika Anda menyediakan binding konfigurasi,
logger, dan Netron Anda sendiri.

## Aplikasi sebagai partisipan DI {#the-application-as-a-di-participant}

Aplikasi mendaftarkan dirinya sendiri di dalam container di bawah
`ApplicationToken`. Injeksikan token ini di tempat Anda membutuhkan akses ke API
publiknya:

```typescript
import { ApplicationToken, type IApplication, Inject, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';

@Service({ name: 'AdminService' })
export class AdminService {
  constructor(@Inject(ApplicationToken) private readonly app: IApplication) {}

  @Public()
  state() { return this.app.state; }

  @Public()
  uptime() { return this.app.uptime; }
}
```

Sebagian besar layanan sebaiknya tidak bergantung pada `IApplication` secara langsung —
bergantunglah pada layanan spesifik yang Anda butuhkan (`LoggerService`, `ConfigService`).
Gunakan `ApplicationToken` hanya ketika Anda membutuhkan kernel itu sendiri
(kontrol siklus hidup, langganan event, metrik runtime).

## Apa yang diekspos kernel {#what-the-kernel-exposes}

Baca referensi per halaman untuk setiap kapabilitas:

| Kapabilitas       | Halaman                                               |
| ----------------- | ----------------------------------------------------- |
| Bootstrap         | [Bootstrap](./bootstrap.md)                           |
| Hook siklus hidup | [Siklus Hidup](./lifecycle.md)                        |
| Graceful shutdown | [Shutdown](./shutdown.md)                             |
| Kesehatan         | [Kesehatan](./health.md)                              |
| Event             | [Event](./events.md)                                  |

## Konvensi {#conventions}

- **Satu Application per proses.** `Application.create()` kedua
  di dalam proses yang sama didukung, tetapi jarang berguna —
  container, siklus hidup, dan registri Netron semuanya bercakupan proses.
- **`await` tingkat atas.** `Application.create` dan `start` bersifat
  asinkron. Selalu `await` keduanya di tingkat atas.
- **Jangan tangkap semua error.** Kegagalan pada `start()` harus menghentikan
  proses. Supervisor (orkestrator Omnitron, systemd, K8s) akan
  memulainya ulang. Menangkap error dan melanjutkan eksekusi membiarkan proses
  berjalan dalam kondisi setengah terinisialisasi — kondisi yang justru dirancang
  untuk dihindari oleh Titan.

→ Referensi: [Aplikasi Omnitron](../../omnitron/overview.md)

---
sidebar_position: 1
id: "id/titan/di/overview"
slug: "/id/docs/titan/di/overview"
title: "Injeksi Dependensi"
description: "Nexus — kontainer IoC yang mengelola setiap objek yang diatur oleh Titan."
locale: "id"
canonicalId: "titan/di/overview"
canonicalSha256: "6b9b3f56e80d89dc"
---

# Injeksi Dependensi {#dependency-injection}

Kontainer DI adalah sumber kebenaran tunggal untuk setiap objek dalam
aplikasi Titan. Kontainer ini bernama **Nexus** dan tersedia di
subpath `@omnitron-dev/titan/nexus`.

```typescript
import { Container, createContainer } from '@omnitron-dev/titan/nexus';
```

Halaman ini adalah titik masuk utama. Mekanisme detailnya dibahas pada referensi per halaman.

## Apa yang dilakukan kontainer DI {#what-a-di-container-does}

Tiga tugas utama:

1. **Registrasi** — Anda memberi tahu kontainer "token ini dipetakan ke
   provider ini".
2. **Resolusi** — Anda meminta sebuah token kepada kontainer; kontainer
   akan membangun (atau mengembalikan instance yang di-cache dari) apa pun
   yang didefinisikan oleh provider.
3. **Masa hidup (Lifetime)** — kontainer menentukan kapan suatu instance
   yang telah dibangun digunakan kembali, dibatasi cakupannya (*scoped*),
   atau dibuang (*disposed*).

Dalam aplikasi Titan, Anda hampir tidak pernah memanggil `container.resolve`
secara langsung. Anda cukup mendeklarasikan kelas dengan dependensi di
konstruktor; kontainer akan menelusuri signature konstruktor, me-resolve
setiap dependensi, dan menyuntikkannya.

```typescript
@Service({ name: 'users' })
export class UsersService {
  // The container resolves Database and LoggerService from the
  // module's import graph and injects them here.
  constructor(
    private readonly db:     Database,
    private readonly logger: LoggerService,
  ) {}
}
```

## Keunggulan Nexus di luar kontainer DI dasar {#what-nexus-brings-beyond-a-basic-di-container}

```mermaid
flowchart LR
  subgraph Core
    Reg[Registration]
    Res[Resolution]
    Sc[Scoping]
    Lc[Lifecycle]
  end
  subgraph Advanced
    Mt[Multi-tokens]
    Cx[Contextual injection]
    Mw[DI middleware pipeline]
    Ld[Lazy / Async / Conditional]
  end
  subgraph Diagnostics
    Dt[Dependency-graph export]
    Lc2[Lifecycle observers]
  end
  Core --> Advanced
  Advanced --> Diagnostics
```

> Modul eksperimental Service Mesh, Distributed Tracing, dan debugger
> DevTools telah dihapus (`NEXUS_FEATURES.SERVICE_MESH`,
> `DISTRIBUTED_TRACING`, dan `DEVTOOLS` semuanya bernilai `false`).
> Ekspor graf dependensi dan pengamat siklus hidup (*lifecycle observers*)
> tetap dipertahankan sebagai diagnostik yang stabil — lihat [DevTools](./devtools.md).

- **Multi-token** — satu token dapat menampung beberapa provider
  (`createMultiToken<T[]>('Validators')`).
- **Injeksi kontekstual** — `ContextManager` + strategi
  (`RoleBasedStrategy`, `EnvironmentStrategy`, `FeatureFlagStrategy`,
  `TenantStrategy`) me-resolve provider yang berbeda per permintaan /
  tenant / feature flag.
- **Middleware DI** — `RetryMiddleware`, `CachingMiddleware`,
  `LoggingMiddleware`, `RateLimitMiddleware`,
  `CircuitBreakerMiddleware`, `ValidationMiddleware`,
  `TransactionMiddleware` membungkus proses resolusi itu sendiri.
- **Lintas platform** — Node, Bun, Deno, browser. Deteksi runtime
  melalui `Runtime`, `detectRuntime()`, `isBun()`, `isNode()`, `isDeno()`,
  `isBrowser()`.
- **Lifecycle hooks** — `LifecycleManager`, `LifecycleEvent`,
  `LifecycleObserver`, ditambah observer bawaan (`AuditObserver`,
  `MemoryObserver`, `PerformanceObserver`).

Anda tidak perlu mempelajari model mental yang baru — Nexus adalah "DI
seperti yang sudah Anda kenal" — namun halaman-halaman lanjutannya
membahas bagian-bagian yang melampaui dasar tersebut.

## Contoh lengkap {#a-complete-example}

```typescript
import {
  Container,
  createContainer,
  createToken,
  Scope,
} from '@omnitron-dev/titan/nexus';

interface ILogger {
  info(message: string): void;
}

const LOGGER = createToken<ILogger>('Logger');

class ConsoleLogger implements ILogger {
  info(message: string) { console.log(message); }
}

class UsersService {
  constructor(private readonly logger: ILogger) {}
  list() { this.logger.info('listing users'); return []; }
}

const container = createContainer();

container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
});

container.register(UsersService, {
  useClass: UsersService,
  inject:   [LOGGER],
  scope:    Scope.Singleton,
});

const users = container.resolve(UsersService);
users.list();
```

Dalam aplikasi Titan, Anda tidak menulis pemanggilan `container.register`
secara manual — `@Module`, `@Service`, dan `@Injectable` diterjemahkan
menjadi registrasi yang sama di balik layar.

## Apa yang dijamin oleh kontainer {#what-the-container-guarantees}

| Jaminan                                       | Penjelasan                                                             |
| --------------------------------------------- | ---------------------------------------------------------------------- |
| **Resolusi topologis**                        | Dependensi dibangun sebelum komponen yang bergantung padanya           |
| **Deteksi siklus**                            | Melempar `CircularDependencyError` saat waktu resolusi                 |
| **Kebenaran cakupan (Scope)**                 | `Singleton` mengembalikan instance yang sama setiap kali               |
| **Disposal**                                  | `container.dispose()` menjalankan pembersihan (*teardown*) siklus hidup |
| **Keamanan tipe**                             | Token memiliki tipe; `resolve(LOGGER)` mengembalikan `ILogger`         |
| **Resolusi asinkron**                         | `resolveAsync<T>(token)` untuk provider asinkron                       |

## Tipe error yang diekspos {#error-types-exposed}

Hierarki error Nexus (`NexusError` → subkelas terspesialisasi):

| Kelas error                       | Kapan terjadi                                           |
| --------------------------------- | ------------------------------------------------------- |
| `RegistrationError`               | Registrasi provider tidak valid                         |
| `ResolutionError`                 | Kegagalan resolusi umum                                 |
| `DependencyNotFoundError`         | Provider untuk token belum terdaftar                    |
| `CircularDependencyError`         | Siklus konstruktor terdeteksi                           |
| `ScopeMismatchError`              | Scope yang lebih sempit tertangkap di scope lebih luas  |
| `NotInjectableError`              | Kelas tidak memiliki dekorasi `@Injectable`             |
| `DuplicateRegistrationError`      | Dua provider untuk satu token tunggal yang sama         |
| `InvalidProviderError`            | Definisi provider tidak sesuai format                   |
| `InitializationError`             | Konstruksi provider melempar error                      |
| `AsyncResolutionError`            | Memanggil `resolve()` sinkron pada provider asinkron    |
| `ContainerDisposedError`          | Melakukan resolve setelah kontainer di-dispose          |
| `DisposalError`                   | Error saat proses pembersihan (*teardown*)              |
| `NexusAggregateError`             | Beberapa error digabungkan (misalnya disposal paralel)  |
| `ModuleError`                     | Error konfigurasi di tingkat modul                      |

## Baca halaman lanjutan {#read-the-deep-pages}

| Topik                                              | Kapan dibaca                                              |
| -------------------------------------------------- | --------------------------------------------------------- |
| [Provider](./providers.md)                         | Jenis-jenis provider dan kapan menggunakan masing-masing  |
| [Scope](./scopes.md)                               | Transient / Singleton / Scoped / Request                  |
| [Token](./tokens.md)                               | Token kelas, simbol, multi-, lazy, async, dan opsional    |
| [Multi-injeksi](./multi-injection.md)              | Pola plugin, rantai middleware                            |
| [Injeksi kontekstual](./contextual-injection.md) | Per-request / per-tenant / per-environment                |
| [Middleware](./middleware.md)                      | Membungkus proses resolusi itu sendiri                    |
| [Dependensi Sirkular](./circular-dependencies.md)  | Mendiagnosis dan memperbaiki siklus dependensi            |
| [DevTools](./devtools.md)                          | Menginspeksi kontainer saat runtime                       |

---
sidebar_position: 1
id: "id/titan/di/overview"
slug: "/id/docs/titan/di/overview"
title: "Injeksi Dependensi"
description: "Nexus — kontainer IoC yang mengelola setiap objek yang dikelola Titan."
locale: "id"
canonicalId: "titan/di/overview"
canonicalSha256: "d4c36f631f53f358"
---

# Injeksi Dependensi {#dependency-injection}

Kontainer DI adalah sumber kebenaran tunggal untuk setiap objek dalam
aplikasi Titan. Kontainer ini bernama **Nexus** dan tersedia pada
subpath `@omnitron-dev/titan/nexus`.

```typescript
import { Container, createContainer } from '@omnitron-dev/titan/nexus';
```

Halaman ini merupakan titik masuk utama. Detail mekanismenya dibahas pada referensi per halaman.

## Apa yang dilakukan kontainer DI {#what-a-di-container-does}

Ada tiga tugas utama:

1. **Registrasi** — Anda memberi tahu kontainer "token ini dipetakan ke
   provider ini".
2. **Resolusi** — Anda meminta sebuah token dari kontainer; kontainer
   akan membangun (atau mengembalikan instance yang di-cache dari) apa pun yang ditentukan provider.
3. **Masa hidup** — kontainer menentukan kapan instance yang dibangun
   digunakan kembali, dibatasi pada scope tertentu, atau didispose.

Dalam aplikasi Titan, Anda hampir tidak pernah memanggil `container.resolve` sendiri.
Anda mendeklarasikan kelas dengan dependensi konstruktor; kontainer
menelusuri signature konstruktor, meresolusi setiap dependensi, lalu
menginjeksikannya.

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
> Ekspor grafik dependensi dan observer siklus hidup tetap dipertahankan sebagai
> fitur diagnostik yang stabil — lihat [DevTools](./devtools.md).

- **Multi-token** — satu token dapat menampung beberapa provider
  (`createMultiToken<T>('Validators')`, diresolusi melalui `resolveAll` atau `@InjectAll`).
- **Injeksi kontekstual** — `ContextManager` + strategi
  (`RoleBasedStrategy`, `EnvironmentStrategy`, `FeatureFlagStrategy`,
  `TenantStrategy`) meresolusi provider yang berbeda per permintaan /
  tenant / feature flag.
- **Middleware DI** — `RetryMiddleware`, `CachingMiddleware`,
  `LoggingMiddleware`, `RateLimitMiddleware`,
  `CircuitBreakerMiddleware`, `ValidationMiddleware`,
  `TransactionMiddleware` membungkus proses resolusi itu sendiri.
- **Lintas platform** — Node, Bun, Deno, browser. Deteksi runtime
  melalui `Runtime`, `detectRuntime()`, `isBun()`, `isNode()`, `isDeno()`,
  `isBrowser()`.
- **Hook siklus hidup** — `LifecycleManager`, `LifecycleEvent`,
  `LifecycleObserver`, beserta observer bawaan (`AuditObserver`,
  `MemoryObserver`, `PerformanceObserver`).

Anda tidak perlu mempelajari model mental baru — Nexus adalah "DI seperti yang
sudah Anda kenal" — namun halaman-halaman lanjutan membahas bagian-bagian yang melampaui
dasar-dasarnya.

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

Dalam aplikasi Titan, Anda tidak menulis pemanggilan `container.register` —
`@Module`, `@Service`, dan `@Injectable` diterjemahkan menjadi
registrasi yang sama di balik layar.

## Apa yang dijamin oleh kontainer {#what-the-container-guarantees}

| Jaminan                                       | Penjelasan                                                     |
| --------------------------------------------- | -------------------------------------------------------------- |
| **Resolusi topologis**                        | Dependensi dibangun sebelum kelas yang bergantung padanya      |
| **Deteksi siklus**                            | Melempar `CircularDependencyError` saat waktu resolusi         |
| **Kebenaran scope**                           | `Singleton` selalu mengembalikan instance yang sama setiap saat |
| **Disposal**                                  | `container.dispose()` menjalankan teardown siklus hidup        |
| **Keamanan tipe**                             | Token bertipe kuat; `resolve(LOGGER)` mengembalikan `ILogger`  |
| **Resolusi asinkron**                         | `resolveAsync<T>(token)` untuk provider asinkron               |

## Tipe error yang diekspos {#error-types-exposed}

Hierarki error Nexus (`NexusError` → subkelas khusus):

| Kelas error                       | Kapan terjadi                                     |
| --------------------------------- | ------------------------------------------------- |
| `RegistrationError`               | Registrasi provider tidak valid                   |
| `ResolutionError`                 | Kegagalan resolusi umum                           |
| `DependencyNotFoundError`         | Provider untuk token tidak terdaftar              |
| `CircularDependencyError`         | Siklus konstruktor terdeteksi                     |
| `ScopeMismatchError`              | Scope lebih sempit tertangkap di scope lebih luas |
| `NotInjectableError`              | Kelas tidak memiliki dekorator `@Injectable`      |
| `DuplicateRegistrationError`      | Dua provider untuk token tunggal yang sama        |
| `InvalidProviderError`            | Definisi provider tidak valid                     |
| `InitializationError`             | Konstruksi provider melempar error                |
| `AsyncResolutionError`            | Pemanggilan sinkron `resolve()` pada provider asinkron |
| `ContainerDisposedError`          | Resolusi setelah container didispose              |
| `DisposalError`                   | Error saat teardown                               |
| `NexusAggregateError`             | Beberapa error digabungkan (mis. disposal paralel) |
| `ModuleError`                     | Error konfigurasi di tingkat modul                |

## Baca halaman lanjutan {#read-the-deep-pages}

| Topik                                             | Kapan harus dibaca                                        |
| ------------------------------------------------- | --------------------------------------------------------- |
| [Provider](./providers.md)                        | Jenis-jenis provider dan kapan menggunakan masing-masing  |
| [Scope](./scopes.md)                              | Transient / Singleton / Scoped / Request                  |
| [Token](./tokens.md)                              | Token kelas, simbol, multi-, lazy, asinkron, dan opsional |
| [Multi-injeksi](./multi-injection.md)             | Pola plugin, rantai middleware                            |
| [Injeksi kontekstual](./contextual-injection.md)  | Per-request / per-tenant / per-environment                |
| [Middleware](./middleware.md)                     | Membungkus proses resolusi itu sendiri                    |
| [Dependensi Sirkular](./circular-dependencies.md) | Mendiagnosis dan memperbaiki siklus dependensi            |
| [DevTools](./devtools.md)                         | Menginspeksi kontainer saat runtime                       |

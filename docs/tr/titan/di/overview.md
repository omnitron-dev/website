---
sidebar_position: 1
id: "tr/titan/di/overview"
slug: "/tr/docs/titan/di/overview"
title: "Bağımlılık Enjeksiyonu"
description: "Nexus — Titan tarafından yönetilen her nesnenin sahibi olan IoC kapsayıcısı."
locale: "tr"
canonicalId: "titan/di/overview"
canonicalSha256: "6b9b3f56e80d89dc"
---

# Bağımlılık Enjeksiyonu {#dependency-injection}

DI kapsayıcısı, bir Titan uygulamasındaki her nesne için tek doğruluk kaynağıdır. **Nexus** olarak adlandırılır ve `@omnitron-dev/titan/nexus` alt yolunda sunulur.

```typescript
import { Container, createContainer } from '@omnitron-dev/titan/nexus';
```

Bu sayfa başlangıç noktasıdır. İşleyiş ayrıntıları ilgili başvuru sayfalarında yer alır.

## Bir DI kapsayıcısı ne yapar {#what-a-di-container-does}

Üç temel görevi vardır:

1. **Kayıt (Registration)** — kapsayıcıya "bu belirteç (token) bu sağlayıcıya (provider) karşılık gelir" dersiniz.
2. **Çözümleme (Resolution)** — kapsayıcıdan bir belirteç istersiniz; kapsayıcı, sağlayıcının belirttiği nesneyi oluşturur (veya önbelleğe alınmış örneğini döndürür).
3. **Yaşam Süresi (Lifetime)** — kapsayıcı, oluşturulan bir örneğin ne zaman yeniden kullanılacağına, kapsama alınacağına veya yok edileceğine karar verir.

Bir Titan uygulamasında neredeyse hiçbir zaman `container.resolve` metodunu kendiniz çağırmazsınız. Kurucu (constructor) bağımlılıklarına sahip bir sınıf tanımlarsınız; kapsayıcı kurucu imzasını tarar, her bağımlılığı çözümler ve bunları enjekte eder.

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

## Nexus'un temel bir DI kapsayıcısının ötesinde sundukları {#what-nexus-brings-beyond-a-basic-di-container}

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

> Deneysel Service Mesh, Distributed Tracing ve DevTools hata ayıklayıcı modülleri kaldırılmıştır (`NEXUS_FEATURES.SERVICE_MESH`, `DISTRIBUTED_TRACING` ve `DEVTOOLS` değerlerinin tümü `false` olarak ayarlıdır). Bağımlılık grafiği dışa aktarımı ve yaşam döngüsü gözlemcileri kararlı tanılama araçları olarak varlığını sürdürür — bkz. [DevTools](./devtools.md).

- **Çoklu belirteçler (Multi-tokens)** — tek bir belirteç birden fazla sağlayıcıyı tutabilir (`createMultiToken<T[]>('Validators')`).
- **Bağlamsal enjeksiyon (Contextual injection)** — `ContextManager` + stratejiler (`RoleBasedStrategy`, `EnvironmentStrategy`, `FeatureFlagStrategy`, `TenantStrategy`) istek / kiracı / özellik bayrağı bazında farklı sağlayıcıları çözümler.
- **DI ara katmanı (middleware)** — `RetryMiddleware`, `CachingMiddleware`, `LoggingMiddleware`, `RateLimitMiddleware`, `CircuitBreakerMiddleware`, `ValidationMiddleware`, `TransactionMiddleware` çözümleme işleminin kendisini sarmalar.
- **Çapraz platform** — Node, Bun, Deno, tarayıcı. `Runtime`, `detectRuntime()`, `isBun()`, `isNode()`, `isDeno()`, `isBrowser()` aracılığıyla çalışma zamanı algılama.
- **Yaşam döngüsü kancaları (Lifecycle hooks)** — `LifecycleManager`, `LifecycleEvent`, `LifecycleObserver` ve yerleşik gözlemciler (`AuditObserver`, `MemoryObserver`, `PerformanceObserver`).

Yeni bir zihinsel model öğrenmenize gerek yoktur — Nexus "zaten bildiğiniz DI" yaklaşımını izler — ancak ileri düzey sayfalar temellerin ötesine geçen özellikleri kapsar.

## Tam bir örnek {#a-complete-example}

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

Bir Titan uygulamasında `container.register` çağrılarını elle yazmazsınız — `@Module`, `@Service` ve `@Injectable` arka planda aynı kayıtlara dönüşür.

## Kapsayıcının garantileri {#what-the-container-guarantees}

| Garanti | Açıklama |
| --- | --- |
| **Topolojik çözümleme** | Bağımlılıklar, kendilerine bağımlı olan nesnelerden önce oluşturulur |
| **Döngü algılama** | Çözümleme sırasında `CircularDependencyError` fırlatır |
| **Kapsam doğruluğu** | Bir `Singleton` her seferinde aynı örneği döndürür |
| **Yok etme (Disposal)** | `container.dispose()` yaşam döngüsü sonlandırma işlemlerini çalıştırır |
| **Tür güvenliği** | Belirteçler tür güvenlidir; `resolve(LOGGER)` çağrısı `ILogger` döndürür |
| **Eşzamansız çözümleme** | Eşzamansız sağlayıcılar için `resolveAsync<T>(token)` |

## Sunulan hata türleri {#error-types-exposed}

Nexus hata hiyerarşisi (`NexusError` → özelleştirilmiş alt sınıflar):

| Hata sınıfı | Ne zaman oluşur |
| --- | --- |
| `RegistrationError` | Geçersiz sağlayıcı kaydı |
| `ResolutionError` | Genel çözümleme hatası |
| `DependencyNotFoundError` | Belirteç için sağlayıcı kayıtlı değil |
| `CircularDependencyError` | Kurucu döngüsü algılandı |
| `ScopeMismatchError` | Daha dar bir kapsam daha geniş bir kapsam içinde yakalandı |
| `NotInjectableError` | Sınıfta `@Injectable` dekoratörü eksik |
| `DuplicateRegistrationError` | Aynı tekil belirteç için iki sağlayıcı |
| `InvalidProviderError` | Sağlayıcı tanımı hatalı biçimlendirilmiş |
| `InitializationError` | Sağlayıcı oluşturulurken hata fırlatıldı |
| `AsyncResolutionError` | Eşzamansız bir sağlayıcıda eşzamanlı `resolve()` çağrısı |
| `ContainerDisposedError` | Kapsayıcı yok edildikten sonra çözümleme |
| `DisposalError` | Sonlandırma (teardown) sırasında hata |
| `NexusAggregateError` | Birden fazla hatanın gruplanması (ör. paralel yok etme sırasında) |
| `ModuleError` | Modül düzeyinde yapılandırma hatası |

## İleri düzey sayfaları okuyun {#read-the-deep-pages}

| Konu | Ne zaman okunmalı |
| --- | --- |
| [Sağlayıcılar](./providers.md) | Sağlayıcı türleri ve her birinin ne zaman kullanılacağı |
| [Kapsamlar](./scopes.md) | Transient / Singleton / Scoped / Request |
| [Belirteçler](./tokens.md) | Sınıf, sembol, çoklu, tembel, eşzamansız ve isteğe bağlı belirteçler |
| [Çoklu enjeksiyon](./multi-injection.md) | Eklenti desenleri, ara katman zincirleri |
| [Bağlamsal enjeksiyon](./contextual-injection.md) | İstek / kiracı / ortam bazlı çözümleme |
| [Ara katman](./middleware.md) | Çözümleme işleminin kendisini sarmalama |
| [Döngüsel Bağımlılıklar](./circular-dependencies.md) | Döngüleri teşhis etme ve giderme |
| [DevTools](./devtools.md) | Kapsayıcıyı çalışma zamanında inceleme |

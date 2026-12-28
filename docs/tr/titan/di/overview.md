---
sidebar_position: 1
id: "tr/titan/di/overview"
slug: "/tr/docs/titan/di/overview"
title: "Bağımlılık Enjeksiyonu"
description: "Nexus — Titan tarafından yönetilen her nesneye sahip olan IoC konteyneri."
locale: "tr"
canonicalId: "titan/di/overview"
canonicalSha256: "d4c36f631f53f358"
---

# Bağımlılık Enjeksiyonu {#dependency-injection}

DI konteyneri, bir Titan uygulamasındaki her nesne için tek doğruluk kaynağıdır.
Adı **Nexus**'tur ve `@omnitron-dev/titan/nexus` alt yolunda sunulur.

```typescript
import { Container, createContainer } from '@omnitron-dev/titan/nexus';
```

Bu sayfa giriş noktasıdır. Mekanizmalar ilgili alt sayfa referanslarında yer alır.

## Bir DI konteyneri ne yapar {#what-a-di-container-does}

Üç temel görev:

1. **Kayıt (Registration)** — konteynere "bu token şu provider ile
   eşleşir" bilgisini verirsiniz.
2. **Çözümleme (Resolution)** — konteynerden bir token istersiniz; provider
   ne tanımlıyorsa onu oluşturur (veya önbelleğe alınmış örneğini döndürür).
3. **Yaşam Döngüsü (Lifetime)** — konteyner, oluşturulan bir örneğin ne zaman
   yeniden kullanılacağına, kapsama (scope) alınacağına veya sonlandırılacağına karar verir.

Bir Titan uygulamasında neredeyse hiçbir zaman `container.resolve` çağrısını
kendiniz yapmazsınız. Yapıcı (constructor) bağımlılıklarına sahip bir sınıf
tanımlarsınız; konteyner yapıcı imzasını inceler, her bir bağımlılığı
çözümler ve bunları enjekte eder.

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

## Nexus temel bir DI konteynerinin ötesinde neler sunar {#what-nexus-brings-beyond-a-basic-di-container}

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

> Deneysel Service Mesh, Distributed Tracing ve DevTools hata ayıklayıcı
> modülleri kaldırılmıştır (`NEXUS_FEATURES.SERVICE_MESH`, `DISTRIBUTED_TRACING`
> ve `DEVTOOLS` değerlerinin tümü `false` olarak ayarlıdır). Bağımlılık grafiği
> dışa aktarımı ve yaşam döngüsü gözlemcileri kararlı tanılama araçları olarak
> varlığını sürdürür — bkz. [DevTools](./devtools.md).

- **Çoklu token'lar (Multi-tokens)** — tek bir token birden fazla provider tutabilir
  (`createMultiToken<T>('Validators')`, `resolveAll` veya `@InjectAll` aracılığıyla çözümlenir).
- **Bağlamsal enjeksiyon (Contextual injection)** — `ContextManager` ve stratejiler
  (`RoleBasedStrategy`, `EnvironmentStrategy`, `FeatureFlagStrategy`,
  `TenantStrategy`) istek / kiracı (tenant) / özellik bayrağı (feature flag)
  bazında farklı provider'lar çözümler.
- **DI ara yazılımı (DI middleware)** — `RetryMiddleware`, `CachingMiddleware`,
  `LoggingMiddleware`, `RateLimitMiddleware`, `CircuitBreakerMiddleware`,
  `ValidationMiddleware`, `TransactionMiddleware` doğrudan çözümleme
  sürecini sarmalar.
- **Çapraz platform** — Node, Bun, Deno, tarayıcı. Çalışma zamanı algılama
  `Runtime`, `detectRuntime()`, `isBun()`, `isNode()`, `isDeno()`,
  `isBrowser()` ile yapılır.
- **Yaşam döngüsü kancaları (Lifecycle hooks)** — `LifecycleManager`,
  `LifecycleEvent`, `LifecycleObserver` ve yerleşik gözlemciler (`AuditObserver`,
  `MemoryObserver`, `PerformanceObserver`).

Yeni bir zihinsel model öğrenmenize gerek yoktur — Nexus "zaten bildiğiniz
gibi bir DI" sunar — ancak ileri düzey sayfalar temellerin ötesine geçen
bölümleri ele alır.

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

Bir Titan uygulamasında `container.register` çağrıları yazmazsınız —
`@Module`, `@Service` ve `@Injectable` perde arkasında aynı kayıtlara
dönüştürülür.

## Konteynerin garanti ettikleri {#what-the-container-guarantees}

| Garanti                                       | Açıklama                                                       |
| --------------------------------------------- | -------------------------------------------------------------- |
| **Topolojik çözümleme**                       | Bağımlılıklar, kendilerine bağımlı olan nesnelerden önce oluşturulur |
| **Döngü algılama**                            | Çözümleme sırasında `CircularDependencyError` fırlatır         |
| **Kapsam (Scope) doğruluğu**                  | Bir `Singleton` her seferinde aynı örneği döndürür             |
| **Sonlandırma (Disposal)**                    | `container.dispose()` yaşam döngüsü temizleme işlemlerini çalıştırır |
| **Tip güvenliği**                             | Token'lar tiplidir; `resolve(LOGGER)` `ILogger` döndürür       |
| **Asenkron çözümleme**                        | Asenkron provider'lar için `resolveAsync<T>(token)`            |

## Sunulan hata tipleri {#error-types-exposed}

Nexus hata hiyerarşisi (`NexusError` → özelleştirilmiş alt sınıflar):

| Hata sınıfı                       | Ne zaman                                          |
| --------------------------------- | ------------------------------------------------- |
| `RegistrationError`               | Geçersiz provider kaydı                           |
| `ResolutionError`                 | Genel çözümleme hatası                            |
| `DependencyNotFoundError`         | Token için kayıtlı provider bulunamadı            |
| `CircularDependencyError`         | Yapıcı (constructor) döngüsü algılandı            |
| `ScopeMismatchError`              | Daha dar kapsamlı bağımlılık daha geniş kapsamda yakalandı |
| `NotInjectableError`              | Sınıfta `@Injectable` dekoratörü eksik            |
| `DuplicateRegistrationError`      | Aynı tekil token için iki provider tanımlı        |
| `InvalidProviderError`            | Provider tanımı hatalı biçimlendirilmiş           |
| `InitializationError`             | Provider oluşturma sırasında hata fırlatıldı      |
| `AsyncResolutionError`            | Asenkron bir provider üzerinde senkron `resolve()` çağrısı |
| `ContainerDisposedError`          | Dispose işleminden sonra çözümleme denemesi       |
| `DisposalError`                   | Temizleme (teardown) sırasında hata               |
| `NexusAggregateError`             | Birden fazla hatanın toplu hali (ör. paralel sonlandırma) |
| `ModuleError`                     | Modül düzeyinde yapılandırma hatası               |

## İleri düzey sayfaları okuyun {#read-the-deep-pages}

| Konu                                          | Ne zaman okunmalı                                         |
| --------------------------------------------- | --------------------------------------------------------- |
| [Provider'lar](./providers.md)                | Provider türleri ve hangisinin ne zaman kullanılacağı     |
| [Kapsamlar (Scopes)](./scopes.md)             | Transient / Singleton / Scoped / Request                  |
| [Token'lar](./tokens.md)                      | Class, symbol, multi-, lazy, async, optional token'lar    |
| [Çoklu enjeksiyon](./multi-injection.md)      | Eklenti desenleri, ara yazılım (middleware) zincirleri    |
| [Bağlamsal enjeksiyon](./contextual-injection.md) | İstek / kiracı (tenant) / ortam bazlı çözümleme       |
| [Ara yazılım (Middleware)](./middleware.md)   | Çözümlemenin kendisini sarmalama                          |
| [Döngüsel Bağımlılıklar](./circular-dependencies.md) | Döngüleri teşhis etme ve düzeltme                  |
| [DevTools](./devtools.md)                     | Konteyneri çalışma zamanında inceleme                     |

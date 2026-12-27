---
sidebar_position: 6
id: "tr/titan/di/contextual-injection"
slug: "/tr/docs/titan/di/contextual-injection"
title: "Bağlamsal Enjeksiyon"
description: "Çalışma zamanı bağlamına — mevcut kullanıcı, ortam, özellik bayrakları, kiracı — göre farklı sağlayıcıları çözümleyin."
locale: "tr"
canonicalId: "titan/di/contextual-injection"
canonicalSha256: "32a1087d8b426eee"
---

# Bağlamsal Enjeksiyon {#contextual-injection}

Bağlamsal enjeksiyon, tek bir belirtecin (token) çalışma zamanı bağlamına — mevcut kullanıcı, etkin kiracı (tenant), ortam veya bir özellik bayrağı — bağlı olarak **farklı sağlayıcılara** çözümlenmesini sağlar. Aynı bağımlılık, istek veya kapsam başına seçilen farklı bir uygulamayla sunulur.

Tüm alt sistem [`packages/titan/src/nexus/context.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.40/packages/titan/src/nexus/context.ts) dosyasında yer alır. Dört temel bileşenden oluşur:

- **`ContextProvider`** — üst zincirli kalıtıma (parent-chained inheritance) sahip, bağlam değerlerini tutan bir anahtar/değer torbasıdır (`get`/`set`/`has`/…).
- **`ContextManager`** — etkin `ContextProvider` örneğinin (`AsyncLocalStorage` aracılığıyla asenkron akış başına yalıtılmış) ve çözümleme stratejileri kaydının sahibidir.
- **`ResolutionStrategy`** — `{ name, applies(token, ctx), select(providers, ctx) }`; bir aday sağlayıcı dizisi ve bir `ResolutionContext` verildiğinde bunlardan birini seçer.
- **`ContextAwareProvider`** — `{ provide(ctx), canProvide?(ctx) }`; değeri çözümleme bağlamından hesaplanan bir sağlayıcıdır.

```typescript
import {
  ContextKeys,
  InjectContext,
  TenantStrategy,
  ContextManager,
  createContextKey,
  getContextManager,
  RoleBasedStrategy,
  EnvironmentStrategy,
  FeatureFlagStrategy,
  DefaultContextProvider,
  createContextAwareProvider,
  type ContextKey,
  type ContextProvider,
  type ResolutionStrategy,
  type ContextAwareProvider,
} from '@omnitron-dev/titan/nexus';
```

## Ne zaman ihtiyaç duyarsınız {#when-you-need-it}

Hepsi "bu bağımlılık kimin sorduğuna bağlıdır" noktasına indirgenen üç senaryo:

1. **Çoklu kiracılık (Multi-tenancy).** A kiracısı, B kiracısından farklı bir depolama arka ucu kullanır.
2. **Özellik bayrakları (Feature flags).** Yeni kullanıcılar yeni ödeme işlemcisini, eski kullanıcılar ise eski (legacy) olanı alır.
3. **Rol tabanlı davranış.** Yöneticiler denetim (audit) farkındalığına sahip sorgular görürken, normal kullanıcılar düz sorgular görür.

Bağlamsal enjeksiyon olmasaydı, her tüketicide `if (tenant === 'X') { useA() } else { useB() }` yazmanız gerekirdi. Bağlamsal enjeksiyon bu kararı konteynerin içine taşır.

## Çözümleme bağlamı nasıl aktarır {#how-resolution-threads-context}

```mermaid
flowchart TD
  Req[Incoming request]
  Set["Middleware: ctx.set(KEY, value)<br/>on the current ContextProvider"]
  Run["runWithContext(ctx, handler)<br/>(AsyncLocalStorage frame)"]
  RC["createResolutionContext(container, scope)<br/>→ folds context values into metadata"]
  Sel["selectProvider(token, providers, rc)<br/>→ runs strategies in order"]
  Resolved[Chosen provider]
  Req --> Set --> Run --> RC --> Sel --> Resolved
```

Bu akışla ilgili iki gerçeği baştan netleştirmekte fayda var:

1. **Bağlam değerleri `ContextManager` üzerinde değil, bir `ContextProvider` üzerinde tutulur.** `ContextManager.getCurrentContext()` etkin `ContextProvider` örneğini döndürür; `get`/`set`/`has`/`delete`/`clear`/`keys`/`toObject`/`createChild` metotlarının tamamı *o* nesne (`nexus/context.ts` içindeki `ContextProvider` arayüzü) üzerindedir.
2. **Strateji seçimi açık bir çağrıdır.** Bir strateji, yalın bir `container.resolve(token)` çağrısında hiçbir zaman "otomatik olarak" çalışmaz. Bir belirteç için birden fazla aday sağlayıcıya sahip olan kod, kayıtlı stratejileri gezip tek bir sağlayıcı döndüren `ContextManager.selectProvider(token, providers, resolutionContext)` metodunu çağırır (`ContextManager.selectProvider`). Okuduğu `ResolutionContext.metadata` nesnesi, mevcut `ContextProvider` örneğini `toObject()` aracılığıyla düz bir nesneye dönüştüren `createResolutionContext` tarafından oluşturulur (`createResolutionContext`).

Dört yapı taşı şunlardır:

- **`ContextProvider`** — akış başına anahtar/değer torbası.
- **`ContextKey<T>`** — tek bir bağlam parçası için tiplenmiş anahtar.
- **`ResolutionStrategy`** — `(aday sağlayıcılar, bağlam) → tek sağlayıcı` eşlemesini yapar.
- **`ContextAwareProvider`** — değeri çözümleme bağlamından hesaplanan sağlayıcı.

## Yerleşik stratejiler {#built-in-strategies}

| Strateji                | Okuduğu değer                         |
| ----------------------- | ------------------------------------- |
| `TenantStrategy`        | Bağlamdan kiracı kimliği              |
| `RoleBasedStrategy`     | Mevcut kullanıcının rolü              |
| `EnvironmentStrategy`   | NODE_ENV / yapılandırma tabanlı ortam |
| `FeatureFlagStrategy`   | Bayrak sorgusu                        |

Bunlar, çözümlemeyi yönlendirmek için `ContextManager` ile birleşerek çalışır.

## Bağlam anahtarı tanımlama {#defining-a-context-key}

```typescript
import { createContextKey } from '@omnitron-dev/titan/nexus';

const TENANT_ID = createContextKey<string>('tenant.id');
const USER_ROLE = createContextKey<string>('user.role');
```

`ContextKeys`, çerçevenin kullandığı önceden tanımlanmış anahtarların kaydıdır (kanonik küme için kaynak koda bakın).

## İstek başına bağlam ayarlama {#setting-context-per-request}

`ContextManager`, strateji kaydının ve etkin bağlamın sahibidir. Anahtar/değer erişimcileri — `get`/`set`/`has`/`delete`/`clear`/`keys`/`toObject`/`createChild` — `getCurrentContext()` tarafından döndürülen **`ContextProvider`** üzerinde bulunur; bu nedenle istek ara yazılımı (middleware) değerleri ayarlamak için yönetici üzerinden bu nesneye ulaşır:

```typescript
import { ContextManager, ContextKeys } from '@omnitron-dev/titan/nexus';

@Injectable()
class TenantMiddleware {
  constructor(private readonly contextManager: ContextManager) {}

  async handle(ctx: any, next: () => Promise<any>) {
    const tenantId = ctx.headers.get('x-tenant-id');
    // Set on the active ContextProvider, not on the manager itself.
    this.contextManager.getCurrentContext().set(ContextKeys.Tenant, {
      id: tenantId,
      name: tenantId,
    });
    return next();
  }
}
```

Bir bağlamı tek bir asenkron akışa bağlamak — böylece eşzamanlı isteklerin birbirlerinin değerlerini görmemesini sağlamak — için istek işleyicisini `runWithContext` ile sarmalayın. Etkin `ContextProvider` bir `AsyncLocalStorage` çerçevesinde saklanır; bu sayede geri çağrı (callback) içindeki her `getCurrentContext()` çağrısı (`await` sınırları boyunca dahil) aynı sağlayıcıyı görür (`ContextManager.runWithContext`):

```typescript
const requestContext = contextManager.createScopedContext();
requestContext.set(ContextKeys.Tenant, { id: 'acme', name: 'Acme' });

await contextManager.runWithContext(requestContext, async () => {
  // Everything here resolves against the `acme` tenant context.
  await handleRequest();
});
```

> Nexus `Container` kendi `ContextManager` ve kök `ContextProvider` örneğini barındırır. `container.getContext()` bu sağlayıcıyı döndürür ve `container.withContext(fn)`, `fn` fonksiyonunu konteynerin bağlam çerçevesi içinde çalıştırır (`Container.getContext` / `Container.withContext`) — bir HTTP katmanı dışında bağlam kurarken oldukça kullanışlıdır.

## Uçtan uca: bağlam odaklı sağlayıcı seçimi {#end-to-end-context-driven-provider-selection}

`test/nexus/context/context.spec.ts` içindeki entegrasyon testini yansıtan tam döngü aşağıdadır. İstek kapsamlı (request-scoped) bir bağlamı dolduruyor, içinde bir işleyici çalıştırıyor, bir `ResolutionContext` oluşturuyor ve stratejilerin aday dizisinden doğru sağlayıcıyı seçmesine izin veriyoruz:

```typescript
import {
  ContextManager,
  ContextKeys,
  Scope,
} from '@omnitron-dev/titan/nexus';

const manager = new ContextManager(); // default strategies pre-registered

// 1. Build the request context and fill it with the facts strategies read.
const requestContext = manager.createScopedContext();
requestContext.set(ContextKeys.User, { id: '1', name: 'Ada', roles: ['admin'] });
requestContext.set(ContextKeys.Tenant, { id: 'tenant1', name: 'Acme' });
requestContext.set(ContextKeys.Environment, 'production');
requestContext.set(ContextKeys.Features, ['newUI']);

// 2. The candidate providers for one logical token. Each carries the
//    discriminator its strategy looks at (environment / tenant / feature /
//    requiredRole). These are plain descriptors, not container registrations.
const providers = [
  { environment: 'development', value: 'dev-service' },
  { environment: 'production', value: 'prod-service' },
];

// 3. Run the handler inside the context, then select.
const chosen = await manager.runWithContext(requestContext, async () => {
  const resolutionContext = manager.createResolutionContext(
    /* container */ undefined,
    Scope.Request,
  );
  // resolutionContext.metadata now contains { user, tenant, environment,
  // features, ... } flattened from the current ContextProvider.

  return manager.selectProvider(SOME_TOKEN, providers, resolutionContext);
});

chosen.value; // 'prod-service' — EnvironmentStrategy matched 'production'
```

`ContextManager.selectProvider` işleyişini adım adım inceleyelim:

- `selectProvider`, 0 veya 1 aday olduğunda kısa devre yapar.
- Aksi halde stratejileri **kayıt sırasına göre** (varsayılan olarak önce `environment`, sonra `feature-flag`, sonra `tenant`, sonra `role-based`) dolaşır ve her biri üzerinde `applies(token, ctx)` metodunu çağırır.
- `applies` sonucu `true` dönen ilk strateji `select(providers, ctx)` metodunu çalıştırır; bu metot doğruluk değeri taşıyan (truthy) bir sağlayıcı döndürürse o sağlayıcı kazanır. Burada `EnvironmentStrategy.applies` doğrudur (metadata `environment` içerir) ve `select` metodu `provider.environment === 'production'` koşulunu eşleştirir.
- Hiçbir strateji uygulanmazsa (veya hiçbiri seçim yapmazsa), `providers[0]` değerine geri dönülür.

`environment` ilk sırada kayıtlı olduğu için, her ikisinin de eşleşebileceği durumlarda `tenant` stratejisine göre öncelik kazanır — eşitlik bozucu kriter kayıt sırasıdır.

## Bağlam duyarlı sağlayıcı oluşturma {#building-a-context-aware-provider}

`createContextAwareProvider`, `ContextAwareProvider` arayüzü — `{ provide(context), canProvide?(context) }` — üzerinde çalışan bir kimlik (identity) yardımcısıdır (`nexus/context.ts` içinde `createContextAwareProvider`). Argümanını değiştirmeden döndürür; tek görevi size tiplenmiş yapıyı sağlamaktır. `provide` geri çağrısı etkin `ResolutionContext` nesnesini alır ve değeri (veya bunun bir Promise'ini) döndürür; isteğe bağlı `canProvide` ise bir sağlayıcının belirli bir bağlamdan çekilmesine (opt out) olanak tanır:

```typescript
import { createContextAwareProvider } from '@omnitron-dev/titan/nexus';

const storageProvider = createContextAwareProvider<IStorage>({
  provide(context) {
    const tenant = context.metadata?.['tenant'];
    return tenant?.tier === 'enterprise' ? new S3Storage() : new LocalStorage();
  },
  canProvide(context) {
    return context.metadata?.['tenant'] !== undefined;
  },
});

const storage = await storageProvider.provide(resolutionContext);
```

Tüm dallanma mantığı `provide` içinde yer alır; ihtiyacınız olan her şeyi, `createResolutionContext` tarafından mevcut `ContextProvider` üzerinden `toObject()` ile doldurulan `context.metadata` içinden okuyabilirsiniz — dolayısıyla `ContextKeys.Tenant` (adı `'tenant'`) olarak ayarlanan bir anahtar `context.metadata['tenant']` konumundan okunabilir.

Bu, `ResolutionStrategy` mekanizmasından **ayrı** bir mekanizmadır. Bağlam duyarlı bir sağlayıcı bağlamdan *tek* bir değer hesaplar; stratejiler ise önceden oluşturulmuş *birden fazla* sağlayıcı arasından *seçim yapar*. Değeri satır içi hesaplamak maliyetli değilse bağlam duyarlı sağlayıcı kullanın; arasından seçim yapacağınız birkaç somut uygulamanız varsa stratejileri (+ `selectProvider`) kullanın.

## Kapsamlarla bileşim {#composition-with-scopes}

Bağlamsal sağlayıcılar genellikle `Request` kapsamında yaşar — bağlam istek başına değişir, dolayısıyla çözümleme de öyle olmalıdır. `Singleton` bir bağlamsal sağlayıcı yalnızca bir kez çözümlenir ve sonucu önbellekler, bu da amacı boşa çıkarır.

| Kapsam      | Bağlamsal davranış                                                            |
| ----------- | ----------------------------------------------------------------------------- |
| `Singleton` | Strateji ilk çözümlemede bir kez çalışır; sonuç sonsuza kadar önbelleklenir   |
| `Request`   | Strateji istek başına bir kez çalışır; sonuç istek boyunca önbelleklenir      |
| `Transient` | Strateji her çözümlemede çalışır                                              |

`Request` neredeyse her zaman doğru yanıttır. (Bu, `selectProvider`/`provide` çağrısını o kapsamda kayıtlı bir fabrikaya bağladığınızı varsayar — kapsam, söz konusu fabrikanın ne sıklıkla yeniden çalışacağını belirler ve strateji ya da bağlam duyarlı `provide` da o fabrika içinde çağrılır.)

## `@InjectContext` dekoratörü {#injectcontext-decorator}

`@InjectContext(key)`, bir yapıcı (constructor) veya metot parametresini, `ContextKey` ile tanımlanan tek bir bağlam **değerini** alacak şekilde işaretleyen bir **parametre** dekoratörüdür — `ContextManager` örneğini enjekte etmez:

```typescript
import { InjectContext, ContextKeys } from '@omnitron-dev/titan/nexus';

@Service({ name: 'users' })
class UsersService {
  constructor(
    @InjectContext(ContextKeys.Tenant) private readonly tenant: { id: string; name: string },
  ) {}

  @Public()
  async whoAmI() {
    return this.tenant?.id;
  }
}
```

Dekoratör arka planda yalnızca üstveri (metadata) kaydeder: anahtarı, `Reflect.defineMetadata('context:inject', …)` aracılığıyla parametre indeksine göre anahtarlanmış bir `context:inject` haritasına yazar (`InjectContext` dekoratörü). Entegre eden çalışma zamanı bu üstveriyi okur ve işaretlenen parametre için `getCurrentContext().get(key)` değerini sağlar. (Yalın `container.resolve()` tek başına `context:inject` üstverisini yorumlamaz — bu, örneği oluşturan servis katmanı tarafından tüketilir.)

Bunu ölçülü kullanın. Bağlamı iş kodunun içine çekmek, bağlamsal enjeksiyonun çekmeyi amaçladığı sınırı bulanıklaştırır: ideal olarak bir servise doğru *uygulama* verilir ve servis bağlamın kendisini asla incelemez.

## Özel stratejiler {#custom-strategies}

`ResolutionStrategy` arayüzünü — `{ name, applies(token, ctx), select(providers, ctx) }` — uygulayın ve `contextManager.registerStrategy(...)` ile kaydedin:

```typescript
import type { ResolutionStrategy } from '@omnitron-dev/titan/nexus';

const PaymentTierStrategy: ResolutionStrategy = {
  name: 'payment-tier',
  applies: (_token, ctx) => ctx.metadata?.['user']?.tier !== undefined,
  select: (providers, ctx) => {
    const tier = ctx.metadata?.['user']?.tier;     // 'free' | 'premium' | …
    return providers.find((p) => p.tier === tier) ?? providers[0];
  },
};
```

`select`, aday sağlayıcı **dizisini** ve `ResolutionContext` nesnesini alır ve seçilen sağlayıcıyı döndürür. `applies` ise stratejinin belirli bir belirteç/bağlam için çalışıp çalışmayacağını denetler.

`registerStrategy` stratejileri `name` değerine göre anahtarlar; bu nedenle adı yerleşik bir stratejiyle eşleşen bir strateji kaydetmek o stratejinin yerini alır; varsayılanların yanına eklemek için yeni bir ad kullanın veya yerleşik bir stratejiyi kaldırmak için `unregisterStrategy('environment')` çağrısı yapın. Yeni kaydedilen stratejiler sona eklenir, bu nedenle dört varsayılandan *sonra* değerlendirilirler — sıra önemlidir çünkü hem `applies` koşulunu sağlayan hem de bir sağlayıcı döndüren ilk strateji kazanır (strateji kaydı ve `selectProvider`).

## Anti-kalıplar {#anti-patterns}

- **Statik kararlar için bağlamsal enjeksiyon kullanmak.** "Hangi depolama kullanılacak" kararı başlangıçta (boot) veriliyorsa, normal bir sağlayıcı (veya kayıt zamanında `EnvironmentStrategy`) kullanın. Bağlamsal yaklaşım çalışma zamanı maliyeti ekler.
- **Servislerin içinde bağlamı elle okumak.** Bağlamsal enjeksiyonun amacı, kararı iş mantığına değil, bir stratejiye veya bağlam duyarlı sağlayıcıya itmektir.
- **Bağlamı ayarlamayı unutmak.** Hiç ayarlanmamış bir bağlamdan `tenant` okuyan bir stratejinin eşleştireceği hiçbir şey yoktur, bu yüzden `selectProvider` otomatik olarak `providers[0]` seçeneğine düşer. Seçim gerçekleşmeden önce bağlamı ayarlayan ara yazılımın (`runWithContext` içinde) çalıştığından emin olun.
- **Yan etkileri olan stratejiler.** Stratejiler çözümleme sırasında sorgulanır; bağlamın saf (pure) fonksiyonları olmalıdırlar.

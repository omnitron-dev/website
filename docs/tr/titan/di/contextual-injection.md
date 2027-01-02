---
sidebar_position: 6
id: "tr/titan/di/contextual-injection"
slug: "/tr/docs/titan/di/contextual-injection"
title: "Bağlamsal Enjeksiyon"
description: "Çalışma zamanı bağlamına — mevcut kullanıcı, ortam, özellik bayrakları, kiracı — göre farklı sağlayıcılar çözümleyin."
locale: "tr"
canonicalId: "titan/di/contextual-injection"
canonicalSha256: "0110e674ca9222c4"
---

# Bağlamsal Enjeksiyon {#contextual-injection}

Bağlamsal enjeksiyon, tek bir belirtecin çalışma zamanı bağlamına — mevcut kullanıcı, aktif kiracı, ortam veya bir özellik bayrağı — bağlı olarak **farklı sağlayıcılara** çözümlenmesini sağlar. Aynı bağımlılık, istek başına veya kapsam başına seçilen farklı bir uygulama ile sunulur.

Alt sistemin tamamı
[`packages/titan/src/nexus/context.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.48/packages/titan/src/nexus/context.ts)
dosyasında yer alır. Dört hareketli parçadan oluşur:

- **`ContextProvider`** — üst zincirli kalıtıma sahip bir bağlam
  değerleri anahtar/değer torbası (`get`/`set`/`has`/…).
- **`ContextManager`** — aktif `ContextProvider` örneğini
  (`AsyncLocalStorage` aracılığıyla her asenkron akış için izole edilmiş olarak)
  ve çözümleme stratejileri kayıt defterini yönetir.
- **`ResolutionStrategy`** — `{ name, applies(token, ctx), select(providers, ctx) }`;
  bir aday sağlayıcı dizisi ve bir `ResolutionContext` verildiğinde
  birini seçer.
- **`ContextAwareProvider`** — `{ provide(ctx), canProvide?(ctx) }`;
  değeri çözümleme bağlamından hesaplanan bir sağlayıcı.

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

Tümü "bu bağımlılık kimin sorduğuna bağlıdır" durumuna indirgenen
üç senaryo:

1. **Çoklu kiracılık.** A kiracısı, B kiracısından farklı bir depolama
   arka ucu kullanır.
2. **Özellik bayrakları.** Yeni kullanıcılar yeni ödeme işlemcisini alır;
   eski kullanıcılar eski sürümü kullanmaya devam eder.
3. **Role göre davranış.** Yöneticiler denetim farkındalığına sahip
   sorgular görür; normal kullanıcılar düz sorgular görür.

Bağlamsal enjeksiyon olmadan her tüketicide
`if (tenant === 'X') { useA() } else { useB() }` yazmanız gerekirdi.
Bağlamsal enjeksiyon bu kararı konteynerin içine taşır.

## Çözümleme bağlamı nasıl taşır {#how-resolution-threads-context}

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

Bu akış hakkında baştan netleştirilmesi gereken iki gerçek vardır:

1. **Bağlam değerleri `ContextManager` üzerinde değil, bir `ContextProvider`
   üzerinde yaşar.** `ContextManager.getCurrentContext()` aktif
   `ContextProvider` örneğini döndürür ve `get`/`set`/`has`/`delete`/`clear`/
   `keys`/`toObject`/`createChild` yöntemlerinin tümü *bu* nesne üzerindedir
   (`nexus/context.ts` içindeki `ContextProvider` arayüzü).
2. **Strateji seçimi açık bir çağrıdır.** Bir strateji asla çıplak bir
   `container.resolve(token)` çağrısında "otomatik olarak" çalışmaz. Bir
   belirteç için birden fazla aday sağlayıcıya sahip olan kod, kayıtlı
   stratejileri dolaşıp bir sağlayıcı döndüren
   `ContextManager.selectProvider(token, providers, resolutionContext)`
   yöntemini çağırır (`ContextManager.selectProvider`). Okuduğu
   `ResolutionContext.metadata` nesnesi, mevcut `ContextProvider` örneğini
   `toObject()` aracılığıyla düz bir nesneye dönüştüren
   `createResolutionContext` tarafından oluşturulur (`createResolutionContext`).

Dört yapı taşı:

- **`ContextProvider`** — akış başına anahtar/değer torbası.
- **`ContextKey<T>`** — tek bir bağlam parçası için tiplenmiş anahtar.
- **`ResolutionStrategy`** — `(aday sağlayıcılar, bağlam) → tek sağlayıcı`
  eşlemesini yapar.
- **`ContextAwareProvider`** — değeri çözümleme bağlamından hesaplanan bir
  sağlayıcı.

## Yerleşik stratejiler {#built-in-strategies}

| Strateji                | Okuduğu değer                      |
| ----------------------- | ---------------------------------- |
| `TenantStrategy`        | Bağlamdan kiracı kimliği           |
| `RoleBasedStrategy`     | Mevcut kullanıcının rolü           |
| `EnvironmentStrategy`   | `context.metadata['environment']` (`ContextKeys.Environment` ile ayarlanır — `process.env.NODE_ENV` değerini otomatik olarak okumaz) |
| `FeatureFlagStrategy`   | Bayrak sorgusu                     |

Bunlar çözümlemeyi yönlendirmek için `ContextManager` ile birleştirilir.

## Bağlam anahtarı tanımlama {#defining-a-context-key}

```typescript
import { createContextKey } from '@omnitron-dev/titan/nexus';

const TENANT_ID = createContextKey<string>('tenant.id');
const USER_ROLE = createContextKey<string>('user.role');
```

`ContextKeys`, çerçevenin kullandığı önceden tanımlanmış anahtarların bir
kayıt defteridir (kanonik küme için kaynak koda bakın).

## İstek başına bağlam ayarlama {#setting-context-per-request}

`ContextManager`, strateji kayıt defterinin ve aktif bağlamın sahibidir.
Anahtar/değer erişimcileri —
`get`/`set`/`has`/`delete`/`clear`/`keys`/`toObject`/`createChild` —
`getCurrentContext()` tarafından döndürülen **`ContextProvider`** üzerinde
yaşar, bu nedenle istek ara yazılımı değerleri ayarlamak için yönetici
üzerinden erişir:

`ContextManager` otomatik olarak bir konteyner sağlayıcısı olarak
kaydedilmez; ya bir örneği açıkça kaydedin ya da
`@omnitron-dev/titan/nexus` içinden `getContextManager()` çağrısı yapın.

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

Bir bağlamı tek bir asenkron akışa bağlamak — böylece eşzamanlı
isteklerin birbirinin değerlerini görmemesini sağlamak — için istek
işleyicisini `runWithContext` ile sarmalayın. Aktif `ContextProvider`, bir
`AsyncLocalStorage` çerçevesinde saklanır; bu sayede geri çağırım içindeki
her `getCurrentContext()` çağrısı (`await` sınırları boyunca olanlar dahil)
aynı sağlayıcıyı görür (`ContextManager.runWithContext`):

```typescript
const requestContext = contextManager.createScopedContext();
requestContext.set(ContextKeys.Tenant, { id: 'acme', name: 'Acme' });

await contextManager.runWithContext(requestContext, async () => {
  // Everything here resolves against the `acme` tenant context.
  await handleRequest();
});
```

> Nexus `Container`, kendi `ContextManager` örneğini ve bir kök
> `ContextProvider` tutar. `container.getContext()` bu sağlayıcıyı döndürür
> ve `container.withContext(fn)` ise `fn` işlevini konteynerin bağlam
> çerçevesi içinde çalıştırır (`Container.getContext` / `Container.withContext`)
> — HTTP katmanı dışında bağlam kurgularken kullanışlıdır.

## Uçtan uca: bağlam odaklı sağlayıcı seçimi {#end-to-end-context-driven-provider-selection}

`test/nexus/context/context.spec.ts` içindeki entegrasyon testini
yansıtan tam döngü aşağıdadır. İstek kapsamlı bir bağlamı dolduruyor,
içinde bir işleyici çalıştırıyor, bir `ResolutionContext` oluşturuyor ve
stratejilerin aday dizisinden doğru sağlayıcıyı seçmesini sağlıyoruz:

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

`ContextManager.selectProvider` akışının incelenmesi:

- `selectProvider`, 0 veya 1 aday olduğunda kısa devre yapar.
- Aksi takdirde stratejileri **kayıt sırasına göre**
  (varsayılan olarak `environment`, ardından `feature-flag`, ardından
  `tenant`, ardından `role-based`) yineler ve her biri üzerinde
  `applies(token, ctx)` çağrısı yapar.
- `applies` değeri `true` döndüren ilk strateji `select(providers, ctx)`
  yöntemini çalıştırır; bu doğruluk veren bir sağlayıcı döndürürse kazanır.
  Burada `EnvironmentStrategy.applies` doğrudur (`metadata` içinde
  `environment` vardır) ve `select` yöntemi `provider.environment ===
  'production'` koşulunu eşleştirir.
- Hiçbir strateji uygulanmazsa (veya hiçbiri seçim yapmazsa),
  `providers[0]` değerine geri döner.

`environment` ilk sırada kayıtlı olduğu için, her ikisinin de
eşleşebileceği durumlarda `tenant` stratejisine göre öncelik alır —
eşitlik bozma kuralı kayıt sırasıdır.

## Bağlam duyarlı sağlayıcı oluşturma {#building-a-context-aware-provider}

`createContextAwareProvider`, `ContextAwareProvider` arayüzü —
`{ provide(context), canProvide?(context) }` — üzerinde bir özdeşlik
yardımcısıdır (`nexus/context.ts` içindeki `createContextAwareProvider`).
Argümanını değiştirmeden döndürür; tek görevi size tiplenmiş yapıyı
sağlamaktır. `provide` geri çağırımı aktif `ResolutionContext` örneğini
alır ve değeri (veya bunun bir Promise'ini) döndürür; isteğe bağlı
`canProvide` ise bir sağlayıcının bir bağlamın dışında kalmasına olanak
tanır:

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

Tüm dallanma `provide` içinde yer alır; ihtiyacınız olan her şeyi,
`createResolutionContext` tarafından mevcut `ContextProvider` üzerinden
`toObject()` ile doldurulan `context.metadata` içinden okuyun — dolayısıyla
`ContextKeys.Tenant` (adı `'tenant'`) olarak ayarlanan bir anahtar
`context.metadata['tenant']` üzerinden okunabilir.

Bu, `ResolutionStrategy` mekanizmasından **farklı** bir mekanizmadır.
Bağlam duyarlı bir sağlayıcı bağlamdan *tek bir* değer hesaplar;
stratejiler ise önceden oluşturulmuş *birkaç* sağlayıcı *arasından seçim
yapar*. Değerin satır içi hesaplanması ucuz olduğunda bağlam duyarlı bir
sağlayıcı kullanın; aralarından seçim yapılacak birkaç somut uygulamanız
olduğunda stratejileri (+ `selectProvider`) kullanın.

## Kapsamlarla bileşim {#composition-with-scopes}

Bağlamsal sağlayıcılar genellikle `Request` kapsamında yaşar — bağlam
istek başına değişir, dolayısıyla çözümleme de öyle olmalıdır. `Singleton`
bir bağlamsal sağlayıcı bir kez çözümlenir ve sonucu önbelleğe alır, bu da
amacı boşa çıkarır.

| Kapsam        | Bağlamsal ile davranış                                                         |
| ------------- | ------------------------------------------------------------------------------ |
| `Singleton`   | Strateji ilk çözümlemede bir kez çalışır; sonuç sonsuza dek önbelleğe alınır   |
| `Request`     | Strateji istek başına bir kez çalışır; sonuç istek boyunca önbelleğe alınır    |
| `Transient`   | Strateji her çözümlemede çalışır                                               |

`Request` neredeyse her zaman doğru yanıttır. (Bu,
`selectProvider`/`provide` çağrılarını o kapsamda kayıtlı bir fabrikaya
bağladığınızı varsayar — kapsam bu fabrikanın ne sıklıkla yeniden
çalışacağını yönetir ve fabrika, stratejinin veya bağlam duyarlı `provide`
yönteminin çağrıldığı yerdir.)

## `@InjectContext` dekoratörü {#injectcontext-decorator}

`@InjectContext(key)`, bir yapıcı (veya yöntem) parametresini
`ContextKey` ile tanımlanan tek bir bağlam **değerini** alacak şekilde
işaretleyen bir **parametre** dekoratörüdür — `ContextManager` örneğini
enjekte etmez:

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

Perde arkasında dekoratör yalnızca üstveri kaydeder:
`Reflect.defineMetadata('context:inject', …)` aracılığıyla (`InjectContext`
dekoratörü) anahtarı parametre dizinine göre anahtarlanmış bir
`context:inject` haritasına yazar. Şu anda ne `container.resolve()` ne de
herhangi bir yerleşik Titan servis katmanı `'context:inject'` üstverisini
otomatik olarak okumaz — bunu kendi özel fabrikanızda veya çözümleyicinizde
tüketin ya da doğrudan `getContextManager().getCurrentContext().get(key)`
çağrısı yapın.

Bunu idareli kullanın. Bağlamı iş kodunun içine çekmek, bağlamsal
enjeksiyonun çizmeyi amaçladığı sınırı bulanıklaştırır: ideal olarak bir
servise doğru *uygulama* verilir ve servis bağlamın kendisini asla
incelemez.

## Özel stratejiler {#custom-strategies}

`ResolutionStrategy` — `{ name, applies(token, ctx), select(providers, ctx) }`
— arayüzünü uygulayın ve `contextManager.registerStrategy(...)` ile
kaydedin:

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

`select`, aday sağlayıcı **dizisini** ve `ResolutionContext` nesnesini
alır ve seçilen sağlayıcıyı döndürür. `applies`, stratejinin belirli bir
belirteç/bağlam için çalışıp çalışmayacağını belirler.

`registerStrategy` stratejileri `name` alanına göre anahtarlar; bu nedenle
adı yerleşik bir stratejiyle eşleşen bir strateji kaydetmek onun yerini
alır; varsayılanların yanına eklemek için yeni bir ad kullanın veya
yerleşik bir stratejiyi kaldırmak için `unregisterStrategy('environment')`
çağırın. Yeni kaydedilen stratejiler sona eklenir, bu nedenle dört
varsayılan stratejiden *sonra* danışılırlar — sıra önemlidir çünkü hem
`applies` koşulunu sağlayan hem de bir sağlayıcı döndüren ilk strateji
kazanır (strateji kaydı ve `selectProvider`).

## Karşıt örüntüler {#anti-patterns}

- **Statik kararlar için bağlamsal yaklaşım kullanmak.** "Hangi depolama"
  kararı başlangıçta veriliyorsa normal bir sağlayıcı (veya kayıt
  zamanında `EnvironmentStrategy`) kullanın. Bağlamsal yaklaşım çalışma
  zamanı maliyeti ekler.
- **Servislerin içinde bağlamı manuel olarak okumak.** Bağlamsal
  enjeksiyonun amacı, kararı iş mantığına değil, bir stratejiye veya
  bağlam duyarlı sağlayıcıya itmektir.
- **Bağlamı ayarlamayı unutmak.** Hiç ayarlanmamış bir bağlamdan
  `tenant` okuyan bir stratejinin eşleşecek hiçbir şeyi yoktur, bu yüzden
  `selectProvider` `providers[0]` değerine geri döner. Bağlamı ayarlayan
  ara yazılımın seçim gerçekleşmeden önce (`runWithContext` içinde)
  çalıştığından emin olun.
- **Yan etkileri olan stratejiler.** Stratejiler çözümleme sırasında
  sorgulanır; bağlamın saf işlevleri olmalıdırlar.

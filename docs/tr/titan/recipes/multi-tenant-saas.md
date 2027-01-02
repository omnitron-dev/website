---
sidebar_position: 6
id: "tr/titan/recipes/multi-tenant-saas"
slug: "/tr/docs/titan/recipes/multi-tenant-saas"
title: "Çok kiracılı SaaS"
description: "Kiracı yalıtımlı veritabanı (RLS), kiracı başına bağlamsal enjeksiyon, kiracı kapsamlı hız sınırları."
locale: "tr"
canonicalId: "titan/recipes/multi-tenant-saas"
canonicalSha256: "e1566a15fcddf516"
---

# Çok kiracılı SaaS {#multi-tenant-saas}

Tek bir sürecin birden fazla kiracıya hizmet verdiği ve aralarında
**kesinlikle** veri sızdırmaması gereken bir SaaS arka ucu. Üç temel
yapı taşı bunu hem güvenli hem de ergonomik kılar:

1. **Veritabanında satır düzeyi güvenlik (RLS).** Her sorgu otomatik
   olarak etkin kiracıyla sınırlandırılır.
2. **DI kapsayıcısında bağlamsal enjeksiyon.** Aynı servis belirteci
   (token), kodunuzun haberi olmadan kiracıya göre farklı sağlayıcılara
   çözümlenebilir.
3. **Kiracı kapsamlı hız sınırları.** Süreç başına değil, kiracı
   başına free / pro / enterprise katmanları uygulanır.

Bu tarif [API servis yığını](./api-service.md) tarifini genişletir —
önce onu okuyun; buradaki farklar, üzerine eklenen kiracı yalıtımı
örüntüleridir.

## Yapı {#shape}

- **Kimlik → kiracı.** JWT, `tenantId` bilgisini taşır; kimlik
  doğrulama middleware'i bunu istek bağlamına yazar.
- **Her sorguda RLS.** Repository'lerdeki `@Policy`, `@Filter`,
  `@Allow`, `@Deny` dekoratörleri sonuçları `tenantId` değerine göre
  kısıtlar.
- **Kiracı başına çözümleme.** Bir `STORAGE` belirteci enterprise
  kiracılar için S3'e, ücretsiz katman için yerel diske çözümlenir —
  aynı kod, farklı arka uç.
- **Katmanlı sınırlar.** Her kiracının hız sınırı kendi planını
  yansıtır.
- **Kiracı başına önbellek anahtarları.** Okumaların kiracılar
  arasında karışmaması için önbellek anahtarları kiracı önekini içerir.

## Mimari {#architecture}

```mermaid
flowchart LR
  Req[Incoming request<br/>JWT with tenantId]
  Req --> Auth[titan-auth<br/>validate JWT]
  Auth --> Ctx[ContextManager<br/>set TENANT_ID]
  Ctx --> Strat[ResolutionStrategy<br/>per-tenant provider selection]
  Strat --> Service[Your @Service classes]
  Service --> RLS[titan-database<br/>RLS-enforced query]
  Service --> Cache[titan-cache<br/>key prefixed with tenantId]
  Service --> RL[titan-ratelimit<br/>tier from tenant plan]
  RLS --> PG[(PostgreSQL)]
  Cache -.L2.-> Redis[(Redis)]
  RL --> Redis
```

## Kiracı bağlamını ayarlama {#setting-the-tenant-context}

JWT doğrulamasından sonra `tenantId` değerini istek bağlamına işleyen
özel bir kimlik doğrulama middleware adımı:

```typescript
import { Injectable, Inject } from '@omnitron-dev/titan';
import { getContextManager, createContextKey }
  from '@omnitron-dev/titan/nexus';
import { JWTService, JWT_SERVICE_TOKEN } from '@omnitron-dev/titan-auth';

export const TENANT_ID = createContextKey<string>('tenant.id');
export const USER_TIER = createContextKey<string>('user.tier');

@Injectable()
class TenantContextMiddleware {
  constructor(
    @Inject(JWT_SERVICE_TOKEN) private readonly jwt: JWTService,
  ) {}

  async handle(request: { headers: Record<string, string> }, next: () => Promise<unknown>) {
    const token = request.headers['authorization']?.replace(/^Bearer /, '');
    const ctxMgr = getContextManager();
    const scoped = ctxMgr.createScopedContext();
    if (token) {
      // IJWTPayload uses snake_case `tenant_id`; `tier` is a custom claim.
      const claims = await this.jwt.verify(token);
      // Always populate a per-request scoped context (never mutate globalContext).
      scoped.set(TENANT_ID, claims.tenant_id as string);
      scoped.set(USER_TIER, claims.tier as string);
    }
    return ctxMgr.runWithContext(scoped, () => next());
  }
}
```

Her `@Service` metodundan önce çalışması için bunu bir Netron
middleware'i olarak (ya da taşıma bağdaştırıcınızda) bağlayın.

## Kiracı başına DI — bağlamsal sağlayıcılar {#per-tenant-di--contextual-providers}

Amaç şudur: tek bir `STORAGE` belirteci enterprise kiracılar için
S3'e, ücretsiz katman için yerel diske çözümlenir — aynı servis kodu,
farklı arka uç ve iş mantığına sızan `if` blokları yok.

`STORAGE` belirtecini Nexus içinde, etkin kapsamlı bağlamdan
`USER_TIER` değerini okuyan bir **`Scope.Request` fabrika sağlayıcısı**
olarak kaydedin (`Scope.Singleton` ilk kiracının arka ucunu herkes
için önbelleğe alır):

```typescript
import { createToken, getContextManager, Scope }
  from '@omnitron-dev/titan/nexus';

const STORAGE = createToken<IStorage>('Storage');

const storageProvider = {
  provide: STORAGE,
  scope:   Scope.Request,
  useFactory: () => {
    const tier = getContextManager().getCurrentContext().get(USER_TIER);
    return tier === 'enterprise' ? new S3Storage() : new LocalDiskStorage();
  },
};
```

> **`createContextAwareProvider` ile Nexus `Container` sağlayıcılarının farkı:**
> `createContextAwareProvider` (`@omnitron-dev/titan/nexus` içinden),
> doğrudan bir `Container` sağlayıcı tanımı olarak geçirilmek yerine
> `ContextManager.selectProvider(...)` ve `ResolutionStrategy` sınıfları
> (`TenantStrategy` vb.) için bir `ContextAwareProvider` nesnesi
> (`{ provide(context), canProvide?(context) }`) oluşturur.
> `createContextAwareProvider` işlevini
> `ContextManager.createResolutionContext()` ile kullanırken `USER_TIER`
> değerini etkin bağlamdan türsüz bir `'tenant'` anahtarıyla değil,
> `getContextManager().getCurrentContext().get(USER_TIER)` ile okuyun.
> Bağlamsal sağlayıcı modelinin tamamı, `@InjectContext` ve özel bir
> `ResolutionStrategy` yazma hakkında bilgi için
> [DI / Bağlamsal Enjeksiyon](../di/contextual-injection.md) sayfasına
> bakın.

## Her repository'de RLS {#rls-on-every-repository}

```typescript
import { BaseRepository, Repository, Policy, Filter, BypassRLS }
  from '@omnitron-dev/titan-database';
import { rlsContext } from '@kysera/rls';

@Repository<Order>({ table: 'orders' })
@Policy({ skipFor: ['admin', 'service_role'] })       // these roles bypass RLS
// BaseRepository is an alias of @kysera/repository's ContextAwareRepository,
// which takes two parameters: the DB schema and the table name. The row type
// comes from Database['orders'] — there is no third parameter.
class OrdersRepository extends BaseRepository<Database, 'orders'> {
  // Filter: auto-adds a WHERE clause to reads. The context is the
  // @kysera/rls auth context (ctx.auth), NOT the DI ContextManager.
  @Filter({ operations: ['select', 'update', 'delete'] })
  tenantFilter(ctx: { auth: { tenantId: string } }) {
    return { tenant_id: ctx.auth.tenantId };
  }

  @BypassRLS()
  async adminListAllAcrossTenants() {
    // Reserved for admin / system flows
    return this.findAll();
  }
}
```

RLS bağlamı, sorgu çevresinde `rlsContext.runAsync(...)` (`@kysera/rls`
içinden) ile kurulur — her isteğin kendi kiracı bağlamında çalışması
için bunu kimlik doğrulama middleware'inizden bağlayın:

```typescript
import { rlsContext } from '@kysera/rls';

return rlsContext.runAsync(
  { auth: { userId, tenantId, roles, isSystem: false }, timestamp: new Date() },
  async () => this.ordersRepo.findAll(),   // automatically filtered by tenant_id
);
```

Bundan sonra `OrdersRepository` üzerinden yapılan her normal sorgu,
etkin RLS bağlamındaki kiracıyla sınırlandırılır. `@BypassRLS`,
kiracılar arası işlemler için açık kaçış yoludur — her kullanımı
denetlenmelidir.

> RLS zorlaması için bağlantıda Kysera `rlsPlugin` eklentisinin etkin
> olması gerekir (`kysera.plugins` içine ekleyin). `@Policy`/`@Filter`/
> `@Allow`/`@Deny` dekoratörleri kuralları tanımlar; eklenti ise bunları
> uygular.

## Kiracı kapsamlı önbellek anahtarları {#tenant-scoped-cache-keys}

`@Cacheable` dekoratörünün `keyGenerator`/`tags` geri çağırma
fonksiyonları, ortam bağlamını değil **metot argümanlarını**
(`(...args)`) alır. Dolayısıyla anahtarın başına eklenecek `tenantId`
argümanlardan erişilebilir olmalıdır — en basit sözleşme onu açıkça
geçirmektir:

```typescript
import { Inject, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/netron';
import {
  Cacheable,
  CacheInvalidate,
  CACHE_SERVICE_TOKEN,
  type ICacheService,
} from '@omnitron-dev/titan-cache';

@Service('users@1.0.0')
class UsersService {
  constructor(
    private readonly repo: UsersRepository,
    // @Cacheable and @CacheInvalidate read the cache off `this.cacheService`
    @Inject(CACHE_SERVICE_TOKEN) private readonly cacheService: ICacheService,
  ) {}

  @Public()
  @Cacheable({
    cacheName:    'users',
    keyGenerator: (tenantId: string, id: string) => `${tenantId}:u:${id}`,
    ttl:          60,
    tags:         (tenantId: string, id: string) => [`tenant:${tenantId}:user:${id}`],
  })
  async findById(tenantId: string, id: string) {
    return this.repo.find(id);            // RLS applies inside the repo
  }

  @CacheInvalidate({
    cacheName: 'users',
    tags:      (tenantId: string, input: { id: string }) => [`tenant:${tenantId}:user:${input.id}`],
  })
  async update(tenantId: string, input: { id: string; patch: Partial<User> }) {
    return this.repo.update(input.id, input.patch);
  }
}
```

Önbellek anahtarları `tenantId` önekiyle oluşturulur; A kiracısı için
önbellek isabeti B kiracısına **döndürülemez**. (Kiracıyı bir parametre
yerine istek bağlamından türetmeyi tercih ederseniz, metot gövdesi
içinde nexus `ContextManager` üzerinden okuyun ve anahtarı
`keyGenerator` yerine `keyPrefix` + çağrı başına bir önbellek
tanıtıcısıyla oluşturun.)

## Kiracı katmanına göre hız sınırları {#tenant-tier-rate-limits}

```typescript
TitanRateLimitModule.forRoot({
  storageType: 'redis',
  strategy:    'sliding-window',
  defaultTier: { name: 'free', limit: 100, windowMs: 60_000 },
  tiers: {                                          // each tier needs a `name`
    free:       { name: 'free',       limit: 100,     windowMs: 60_000 },
    pro:        { name: 'pro',        limit: 1_000,   windowMs: 60_000 },
    enterprise: { name: 'enterprise', limit: 100_000, windowMs: 60_000 },
  },
})
```

Servisinizde. `@RateLimit` yalnızca bir seçenek nesnesi alır;
`keyGenerator` (bir bağlam değil) metot argümanlarını alır ve `tier`
bir katman adı dizesidir. Kiracıyı (ve çözümlenmiş katmanını) argüman
olarak geçirin:

```typescript
@Public()
@RateLimit({
  tier:         'pro',                              // tier name from this tenant's plan
  keyGenerator: (tenantId: string) => `tenant:${tenantId}`,
})
async create(tenantId: string, input: CreateInput) { /* … */ }
```

> `@RateLimit` önce `this.__rateLimitService__` özelliğini kontrol eder
> ve bulunamazsa `TitanRateLimitModule` tarafından yayımlanan ortam
> `RateLimitService` örneğine geri döner
> (`@Inject(RATE_LIMIT_SERVICE_TOKEN) private readonly __rateLimitService__`
> enjeksiyonu bağımlılığı açık hâle getirir ve `TitanRateLimitModule`
> dışında çalışırken zorunludur).

## Modüller arası bağlantı notları {#cross-module-wiring-notes}

| Konu                             | Bağlantı ayrıntısı                                                                                                                                                                                                                              |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Bağlam yayılımı                  | İki ayrı bağlam vardır: nexus `ContextManager` (middleware'de ayarlanır) `ResolutionStrategy` + kiracı başına DI akışını besler; `@kysera/rls` kimlik doğrulama bağlamı (`rlsContext.runAsync` ile ayarlanır) RLS `@Filter`/`@Allow` kurallarını besler. Önbellek/hız sınırı anahtarları metot argümanlarından gelir |
| RLS atlatma                      | `@BypassRLS` yapısaldır — her kullanım senaryosu için yazılı bir gerekçe gerekir; bir denetim günlüğüyle eşleştirin                                                                                                                             |
| Önbellek anahtarı öneki          | Kiracıyı her zaman `keyGenerator` içine katın (bir metot argümanından) — anahtarı asla ham bir kimlik üzerine kurmayın                                                                                                                           |
| Kiracı başına veritabanı (ileri düzey) | Fiziksel yalıtım için birden fazla adlandırılmış bağlantı kaydedin (`TitanDatabaseModule.forRoot({ connections: { tenantA, tenantB }})`) + bağlamsal sağlayıcı doğru olanı seçsin                                                           |
| Hız sınırı anahtarı              | Kiracı kapsamlı anahtar, bir kiracının başka bir kiracının kotasını tüketmesini önler                                                                                                                                                           |
| JWT claim'leri                   | `tenantId` ve `tier`, JWT üzerinde imzalı claim'ler olmalıdır — istemci tarafından sağlanamazlar                                                                                                                                                  |
| Strateji saflığı                 | Bir `ResolutionStrategy`'nin `applies`/`select` metotları (ve bir sağlayıcının `provide` metodu) bağlamın saf fonksiyonları olmalıdır — yan etkiler bunları test edilemez ve sıra bağımlı hâle getirir                                            |

## Üretim kontrol listesi {#production-checklist}

- [ ] **JWT, `tenantId` ve `tier` değerlerini imzalı claim'ler olarak taşır** (başlıktan alınmaz)
- [ ] **Her repository'de kiracı kapsamı için `@Filter` bulunur** YA DA `@BypassRLS` gerekçelendirilmiştir
- [ ] **Her önbellek anahtarı kiracı önekini içerir** — istisna yok
- [ ] **Hız sınırı anahtarları kiracı önekini içerir** — aynı şekilde
- [ ] **`STORAGE` (veya diğer kiracıya bağlı sağlayıcılar) istek başına çözümlenir** (istek kapsamı) — bir `Singleton` ilk kiracının örneğini herkes için önbelleğe alır
- [ ] **Kiracılar arası sorgular (yönetici akışları) denetlenir** — her `@BypassRLS` çağrısı günlüğe kaydedilir
- [ ] **`TENANT_ID` ve `USER_TIER` bağlam anahtarları tek bir yerde tanımlanır** ve her yerde oradan içe aktarılır — anahtarlardaki yazım hataları kiracı ayrımının fark edilmeden devre dışı kalmasına yol açar
- [ ] **Entegrasyon testleri kiracılar arası erişim denemelerini kapsar** — sızıntı girişimlerinin erişim değil boş sonuç döndürdüğünü doğrulayın

## Çok kiracılı mimariye özgü anti-pattern'ler {#anti-patterns-specific-to-multi-tenant}

- **Kiracı öneki olmadan önbellekleme.** A kiracısı için önbellek
  isabeti B kiracısına döner. Kod incelemesinde gözden kaçırması
  kolaydır; `@Cacheable` üzerinde `keyGenerator` zorunlu kılan bir
  lint kuralıyla yakalayın.
- **`Singleton` bağlamsal sağlayıcılar.** İlk kiracının örneği
  süresiz olarak önbellekte kalır. Her zaman `Scope.Request` kullanın.
- **Havuz sınırı olmadan kiracı başına veritabanı bağlantıları.**
  100 kiracılı bir pod × maksimum havuz 20 = 2_000 bağlantı; Postgres
  birkaç yüz bağlantıdan sonra yeni bağlantıları reddeder.
- **Denetim izi olmadan `@BypassRLS`.** Her atlatma çağrısını
  günlüğe kaydeden metot başına bir denetim dekoratörü kullanın.
- **Başlıktan alınan `tenantId`.** Kolayca taklit edilebilir. Her
  zaman imzalı JWT claim'lerinden türetin.

## Ayrıca bakın {#see-also}

- [API servis yığını](./api-service.md) — bu tarifin genişlettiği temel
- [DI / Bağlamsal Enjeksiyon](../di/contextual-injection.md) — altta yatan örüntü
- [`titan-database` RLS](../modules/database.mdx#row-level-security) — `@Policy`, `@Filter`, `@Allow`, `@Deny`, `@BypassRLS`
- [`titan-cache`](../modules/cache.mdx) — kiracı başına anahtarlar için `keyGenerator`
- [`titan-ratelimit`](../modules/ratelimit.mdx) — katmanlı planlar

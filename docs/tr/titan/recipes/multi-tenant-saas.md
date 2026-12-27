---
sidebar_position: 6
id: "tr/titan/recipes/multi-tenant-saas"
slug: "/tr/docs/titan/recipes/multi-tenant-saas"
title: "Çok Kiracılı SaaS"
description: "Kiracı bazlı yalıtılmış veritabanı (RLS), kiracıya özel bağlamsal enjeksiyon, kiracı kapsamlı hız sınırları."
locale: "tr"
canonicalId: "titan/recipes/multi-tenant-saas"
canonicalSha256: "6045c30932867097"
---

# Çok Kiracılı SaaS {#multi-tenant-saas}

Tek bir sürecin birçok kiracıya hizmet verdiği ve aralarında veri
sızıntısına **kesinlikle** yol açmaması gereken bir SaaS arka ucu. Üç
temel yapı taşı bunu güvenli ve ergonomik kılar:

1. **Veritabanında satır düzeyi güvenlik (RLS).** Her sorgu otomatik
   olarak mevcut kiracıyla sınırlandırılır.
2. **DI kapsayıcısında bağlamsal enjeksiyon.** Aynı servis belirteci,
   kodunuzun haberi olmadan farklı kiracı sağlayıcılarına çözümlenebilir.
3. **Kiracı kapsamlı hız sınırları.** Süreç başına değil, kiracı başına
   ücretsiz / pro / kurumsal katmanlar.

Bu tarif [API servis yığını](./api-service.md) üzerine kuruludur — önce
onu okuyun; buradaki farklar onun üzerine katmanlanan kiracı yalıtımı
örüntüleridir.

## Yapı {#shape}

- **Kimlik → kiracı.** JWT `tenantId` taşır; kimlik doğrulama ara
  yazılımı bunu istek bağlamına atar.
- **Her sorguda RLS.** Depolardaki `@Policy`, `@Filter`, `@Allow`, `@Deny`
  dekoratörleri sonuçları `tenantId` ile sınırlar.
- **Kiracı başına çözümleme.** Bir `STORAGE` belirteci kurumsal kiracılar
  için S3'e, ücretsiz katman için yerel diske çözümlenir — aynı kod,
  farklı arka uç.
- **Katmanlı sınırlar.** Her kiracının hız sınırı kendi planını yansıtır.
- **Kiracı başına önbellek anahtarları.** Önbellek anahtarları kiracı
  ön ekini içerir, böylece okumalar asla kiracılar arasında karışmaz.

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
özel kimlik doğrulama ara yazılımı adımı:

```typescript
import { Injectable, Inject } from '@omnitron-dev/titan';
import { ContextManager, createContextKey }
  from '@omnitron-dev/titan/nexus';
import { JWTService, JWT_SERVICE_TOKEN } from '@omnitron-dev/titan-auth';

export const TENANT_ID = createContextKey<string>('tenant.id');
export const USER_TIER = createContextKey<string>('user.tier');

@Injectable()
class TenantContextMiddleware {
  constructor(
    @Inject(JWT_SERVICE_TOKEN) private readonly jwt:     JWTService,
    private readonly context:                            ContextManager,
  ) {}

  async handle(request: { headers: Record<string, string> }, next: () => Promise<unknown>) {
    const token = request.headers['authorization']?.replace(/^Bearer /, '');
    if (token) {
      // IJWTPayload uses snake_case `tenant_id`; `tier` is a custom claim.
      const claims = await this.jwt.verify(token);
      // `set` lives on the ContextProvider, not on the manager: the manager
      // selects and scopes providers, the provider holds the values.
      const ctx = this.context.getCurrentContext();
      ctx.set(TENANT_ID, claims.tenant_id as string);
      ctx.set(USER_TIER, claims.tier as string);
    }
    return next();
  }
}
```

Her `@Service` metodundan önce çalışması için bunu bir Netron ara
yazılımı olarak (veya aktarım bağdaştırıcınızda) bağlayın.

## Kiracı başına DI — bağlamsal sağlayıcılar {#per-tenant-di--contextual-providers}

Amaç: tek bir `STORAGE` belirtecinin kurumsal kiracılar için S3'e,
ücretsiz katman için yerel diske çözümlenmesi — aynı servis kodu, farklı
arka uç, iş mantığına sızan `if` ifadeleri olmadan.

`createContextAwareProvider`, `ContextAwareProvider` arayüzü üzerinde
bir kimlik yardımcısıdır — `provide(context)` metoduna ve isteğe bağlı
`canProvide(context)` korumasına sahip tek bir nesne (`packages/titan/src/nexus/context.ts`
içindeki `createContextAwareProvider`). **Hiçbir** `strategies` dizisi ve
**hiçbir** `factory` anahtarı yoktur; dallanma `provide` içinde yaşar ve
kiracı bilgisi çözümleme bağlamının `metadata` alanından okunur:

```typescript
import { createContextAwareProvider, createToken }
  from '@omnitron-dev/titan/nexus';

const STORAGE = createToken<IStorage>('Storage');

const storageProvider = createContextAwareProvider<IStorage>({
  // `context` is the active ResolutionContext; read tenant from its metadata.
  provide(context) {
    const tenant = context.metadata?.['tenant'] as { id: string; tier: string } | undefined;
    return tenant?.tier === 'enterprise' ? new S3Storage() : new LocalDiskStorage();
  },
});
```

Kiracı bilgisinin `context.metadata` içine düşmesinin nedeni,
`ContextManager.createResolutionContext` metodunun etkin
`ContextProvider` nesnesini `metadata` içine katlamasıdır (böylece ara
yazılımınızın ayarladığı `TENANT_ID` ve yerleşik `ContextKeys.Tenant`
orada görünür olur). Yerleşik `ResolutionStrategy` sınıfları
(`TenantStrategy` vb.) **ayrı** bir mekanizmadır —
`ContextManager.selectProvider()` bunları kayıtlı *birden fazla* sağlayıcı
arasından seçim yapmak için kullanır; `createContextAwareProvider` içine
geçirilmezler.

`provide` geri çağrısının her istekte yeniden çalışması için
`storageProvider`'ı **`Scope.Request`** kapsamında çözümleyin (`Singleton`
ilk kiracının arka ucunu herkes için önbelleğe alırdı). Tam bağlamsal
sağlayıcı modeli, `@InjectContext` ve özel `ResolutionStrategy` yazımı
için [DI / Bağlamsal Enjeksiyon](../di/contextual-injection.md) sayfasına
bakın.

## Her depoda RLS {#rls-on-every-repository}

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

RLS bağlamı sorgunun etrafında `rlsContext.runAsync(...)` (`@kysera/rls`
paketinden) ile kurulur — her isteğin kendi kiracısının bağlamı içinde
çalışması için bunu kimlik doğrulama ara yazılımınızdan bağlayın:

```typescript
import { rlsContext } from '@kysera/rls';

return rlsContext.runAsync(
  { auth: { userId, tenantId, roles, isSystem: false }, timestamp: new Date() },
  async () => this.ordersRepo.findAll(),   // automatically filtered by tenant_id
);
```

Böylece `OrdersRepository` üzerinden yapılan her olağan sorgu, etkin RLS
bağlamındaki kiracıyla sınırlandırılır. `@BypassRLS`, kiracılar arası
işlemler için açık kaçış kapısıdır — her kullanımı denetlenmelidir.

> RLS zorunluluğu, bağlantı üzerinde Kysera `rlsPlugin` eklentisinin etkin
> olmasını gerektirir (bunu `kysera.plugins` içine ekleyin). `@Policy`/
> `@Filter`/`@Allow`/`@Deny` dekoratörleri kuralları bildirir; eklenti
> ise bunları uygular.

## Kiracı kapsamlı önbellek anahtarları {#tenant-scoped-cache-keys}

`@Cacheable` dekoratörünün `keyGenerator`/`tags` geri çağrıları ortam
bağlamını değil **metot argümanlarını** (`(...args)`) alır. Dolayısıyla
anahtarın başına eklenecek `tenantId` argümanlardan erişilebilir
olmalıdır — en basit sözleşme bunu açıkça geçirmektir:

```typescript
import { Cacheable, CacheInvalidate } from '@omnitron-dev/titan-cache';

@Service('users@1.0.0')
class UsersService {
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

Önbellek anahtarlarının başına `tenantId` eklenir; A kiracısı için
bulunan bir önbellek kaydı B kiracısına **döndürülemez**. (Kiracıyı
parametre yerine istek bağlamından türetmeyi tercih ederseniz, metot
gövdesi içinde nexus `ContextManager`'dan okuyun ve anahtarı
`keyGenerator` yerine `keyPrefix` + çağrı başına önbellek tutamacı ile
oluşturun.)

## Kiracı katmanlı hız sınırları {#tenant-tier-rate-limits}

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

Servisinizde `@RateLimit` yalnızca bir seçenekler nesnesi alır;
`keyGenerator` metot argümanlarını (bağlamı değil) alır ve `tier` bir
katman adı dizesidir. Kiracıyı (ve çözümlenen katmanını) argüman olarak
geçirin:

```typescript
@Public()
@RateLimit({
  tier:         'pro',                              // tier name from this tenant's plan
  keyGenerator: (tenantId: string) => `tenant:${tenantId}`,
})
async create(tenantId: string, input: CreateInput) { /* … */ }
```

> Dekoratör ayrıca sınırlayıcının `__rateLimitService__` olarak
> enjekte edilmesini (`@Inject(RATE_LIMIT_SERVICE_TOKEN)`) gerektirir —
> API servis yığınına bakın — aksi halde her isteğe sessizce izin verir.

## Modüller arası bağlantı notları {#cross-module-wiring-notes}

| Konu                             | Bağlantı detayı                                                                                     |
| -------------------------------- | --------------------------------------------------------------------------------------------------- |
| Bağlam yayılımı                  | İki ayrı bağlam vardır: nexus `ContextManager` (ara yazılımda ayarlanır) `ResolutionStrategy` + kiracı başına DI'ı besler; `@kysera/rls` kimlik doğrulama bağlamı (`rlsContext.runAsync` ile ayarlanır) RLS `@Filter`/`@Allow` kurallarını besler. Önbellek/hız sınırı anahtarları metot argümanlarından gelir |
| RLS atlama                       | `@BypassRLS` yapısaldır — her kullanım senaryosu yazılı bir gerekçe gerektirir; bir denetim günlüğüyle eşleştirin |
| Önbellek anahtarı ön eki         | Kiracıyı her zaman `keyGenerator` içine katın (bir metot argümanından) — asla ham bir id üzerinden anahtar oluşturmayın |
| Kiracı başına veritabanı (ileri) | Fiziksel yalıtım için birden fazla adlandırılmış bağlantı kaydedin (`TitanDatabaseModule.forRoot({ connections: { tenantA, tenantB }})`) + bağlamsal sağlayıcı doğru olanı seçer |
| Hız sınırı anahtarı              | Kiracı kapsamlı anahtar, bir kiracının başka bir kiracının kotasını tüketmesini önler               |
| JWT hak talepleri                | `tenantId` ve `tier`, JWT üzerinde imzalanmış hak talepleri olmalıdır — istemci tarafından sağlanamazlar |
| Strateji saflığı                 | Bir `ResolutionStrategy`'nin `applies`/`select` metotları (ve bir sağlayıcının `provide` metodu) bağlamın saf fonksiyonları olmalıdır — yan etkiler bunları test edilemez ve sıraya bağımlı hale getirir |

## Üretim kontrol listesi {#production-checklist}

- [ ] **JWT, `tenantId` ve `tier` değerlerini imzalanmış hak talepleri olarak taşır** (başlık üzerinden sağlanmaz)
- [ ] **Her depoda kiracı kapsamı için `@Filter` bulunur** VEYA `@BypassRLS` gerekçelendirilmiştir
- [ ] **Her önbellek anahtarı kiracı ön ekini içerir** — istisna yok
- [ ] **Hız sınırı anahtarları kiracı ön ekini içerir** — aynı şekilde
- [ ] **`STORAGE` (veya diğer kiracıya koşullu sağlayıcılar) istek başına çözümlenir** (istek başına kapsam) — bir `Singleton` ilk kiracının örneğini herkes için önbelleğe alırdı
- [ ] **Kiracılar arası sorgular (yönetici akışları) denetlenir** — her `@BypassRLS` çağrısı günlüğe kaydedilir
- [ ] **`TENANT_ID` ve `USER_TIER` bağlam anahtarları tek bir yerde tanımlanır** ve her yere oradan içe aktarılır — anahtarlardaki yazım hataları kiracı ayrımını sessizce geçersiz kılar
- [ ] **Entegrasyon testleri kiracılar arası erişim girişimlerini kapsar** — sızıntı girişimlerinin erişim değil boş sonuç döndürdüğünü doğrulayın

## Çok kiracılı mimariye özgü anti-örüntüler {#anti-patterns-specific-to-multi-tenant}

- **Kiracı ön eki olmadan önbelleğe alma.** A kiracısı için bulunan
  önbellek kaydının B kiracısına döndürülmesi. Kod incelemesinde gözden
  kaçması kolaydır; `@Cacheable` üzerinde `keyGenerator` zorunlu kılan
  bir lint kuralıyla yakalayın.
- **`Singleton` bağlamsal sağlayıcılar.** İlk kiracının örneği sonsuza
  dek önbellekte kalır. Her zaman `Scope.Request` kullanın.
- **Havuz sınırı olmayan kiracı başına veritabanı bağlantıları.** 100
  kiracılı bir pod × havuz azamisi 20 = 2.000 bağlantı; Postgres birkaç
  yüz bağlantıdan sonra reddeder.
- **Denetim izi olmadan `@BypassRLS`.** Her atlama çağrısını günlüğe
  kaydeden metot başına bir denetim dekoratörü kullanın.
- **Başlıktan okunan `tenantId`.** Kolayca taklit edilir. Her zaman
  imzalanmış JWT hak taleplerinden türetin.

## Ayrıca bakınız {#see-also}

- [API servis yığını](./api-service.md) — bu tarifin genişlettiği temel
- [DI / Bağlamsal Enjeksiyon](../di/contextual-injection.md) — altta yatan örüntü
- [`titan-database` RLS](../modules/database.mdx#row-level-security) — `@Policy`, `@Filter`, `@Allow`, `@Deny`, `@BypassRLS`
- [`titan-cache`](../modules/cache.mdx) — kiracı başına anahtarlar için `keyGenerator`
- [`titan-ratelimit`](../modules/ratelimit.mdx) — katmanlı planlar

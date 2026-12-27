---
sidebar_position: 3
id: "tr/titan/decorators/method-traits"
slug: "/tr/docs/titan/decorators/method-traits"
title: "Metot Nitelikleri"
description: "Tek bir metot üzerinde dekoratörleri birleştirme — sıra, anlambilim, yaygın yığınlar."
locale: "tr"
canonicalId: "titan/decorators/method-traits"
canonicalSha256: "e02e7eb3644a17d1"
---

# Metot Nitelikleri {#method-traits}

"Metot niteliği" (method trait), dekoratör aracılığıyla uygulanan kesişen bir ilgidir (cross-cutting concern). Çoğu metodun bir niteliği vardır ya da hiç yoktur; bazı metotlar ise birkaç tanesini üst üste uygular.

## Aynı şeyi ifade etmenin iki yolu {#two-ways-to-express-the-same-thing}

`@Public(options)`, `@Auth`, `@RateLimit`, `@Cache` ve `@Audit` dekoratörlerinin ayrı ayrı ayarladığı yapılandırmanın aynısını kabul eder. Bu iki stil birbirine eşdeğerdir.

### Satır içi (tek dekoratör): {#inline-single-decorator}

```typescript
@Public({
  auth:      { roles: ['admin'] },
  rateLimit: { limit: 10, window: 60_000 },
  cache:     { ttl: 30_000 },
})
async dangerousOp(input: Input) { /* … */ }
```

### Birleşik (üst üste dizilmiş dekoratörler): {#composed-stacked-decorators}

```typescript
@Public()
@Auth({ roles: ['admin'] })
@RateLimit({ limit: 10, window: 60_000 })
@Cache({ ttl: 30_000 })
async dangerousOp(input: Input) { /* … */ }
```

Her proje için bir stil seçin. Satır içi stil daha kısadır; birleşik stil yukarıdan aşağıya kolayca okunur ve rahatça gruplanır.

## Sıralama kuralı (birleştirme yaparken) {#the-order-rule-when-composing}

Dekoratörler bildirim sırasında **dıştan içe** doğru değerlendirilir; çağrı zamanında ise **içten dışa** doğru yürütülür.

```typescript
@Public()                                              //  ← outer, processes last
@Auth({ roles: ['admin'] })                            //
@RateLimit({ limit: 10, window: 60_000 })              //
@Validate({ input: InputSchema })                      //  ← inner, processes first
async dangerousOp(input: Input) { /* … */ }
```

Önce `@Validate`, ardından `@RateLimit`, sonra `@Auth` çalışır; son olarak `@Public` yönlendirmeyi (dispatch) tamamlar. Çalışma zamanı sırası, hatalı biçimlendirilmiş isteklerin hız sınırı bütçesini tüketmemesi için "hız sınırından önce doğrula" gibi yığınlarda kritik öneme sahiptir.

## Yaygın yığınlar {#common-stacks}

### Herkese açık okuma uç noktası {#public-read-endpoint}

```typescript
@Public({
  cache:     { ttl: 30_000 },
  rateLimit: { limit: 100, window: 60_000 },
})
@Validate({ input: IdSchema })
async findById(id: string) { /* … */ }
```

- Önbellek en dışta — önbellek isabetleri diğer her şeyi atlar.
- Doğrulamadan önce hız sınırı.

### Kimlik doğrulamalı yazma uç noktası {#authenticated-write-endpoint}

```typescript
@Public({
  auth:      { scopes: ['orders:write'] },
  rateLimit: { limit: 10, window: 60_000 },
})
@Validate({ input: CreateOrderSchema })
async create(input: z.infer<typeof CreateOrderSchema>) { /* … */ }
```

- Hız sınırı *tüm* çağırıcılara uygulanır (kimlik doğrulaması yapılmış olsun ya da olmasın).
- Kimlik doğrulama bir kapsam (scope) zorunlu kılar.

### Yalnızca yönetici uç noktası {#admin-only-endpoint}

```typescript
@Public({ auth: { roles: ['admin'] } })
@Validate({ input: InputSchema })
async resetDatabase(input: Input) { /* … */ }
```

Hız sınırı yok — yönetici işlemleri kasıtlı ve seyrektir.
Önbellek yok — yönetici işlemleri her zaman çalışmalıdır.

### Dahili metot (RPC değil) {#internal-method-not-rpc}

```typescript
// No @Public — not exposed.
@Retry({ attempts: 3, delay: 100 })
async fetchFromUpstream(id: string) { /* … */ }
```

Dahili metotlar `/decorators/utility.ts` içindeki `@Retry`, `@Memoize`, `@Timeout` vb. dekoratörleri kullanır — ancak yalnızca ağ sınırında anlamlı olan `@Public`, `@Auth` veya `@RateLimit` dekoratörlerini kullanmaz.

## Yaşam döngüsü dekoratörlerini birleştirme {#combining-lifecycle-decorators}

`@PostConstruct` ve `@PreDestroy`, metotları yaşam döngüsü aşamaları için işaretler. Metot nitelikleriyle **birleştirilmezler** — işaretlenen metot normal bir çağrı için sarmalayıcı olarak değil, yaşam döngüsü sırasında yürütülür.

```typescript
// Wrong — @Memoize on a lifecycle hook.
@PostConstruct()
@Memoize()
async warm() { /* … */ }
```

Yaşam döngüsü çalışmasında önbellekleme (memoisation) gerekiyorsa, önbelleklenen yardımcı metodu ayrı çıkarın:

```typescript
@PostConstruct()
async warm() {
  this.dictionary = await this.loadDictionary();
}

@Memoize()
private async loadDictionary() { /* … */ }
```

## `createMethodInterceptor` ile özel nitelikler {#custom-traits-via-createmethodinterceptor}

Yerleşik niteliklerin kapsamadığı bir niteliğe ihtiyacınız varsa kendinizinkini yazın:

```typescript
import { createMethodInterceptor } from '@omnitron-dev/titan/decorators';

const AuditLog = createMethodInterceptor<{ resource: string }>(
  'AuditLog',
  async (originalMethod, args, context) => {
    const result = await originalMethod(...args);
    auditLog.append({
      resource: context.options?.resource,
      method:   context.propertyKey,
      args,
      at: Date.now(),
    });
    return result;
  },
);
```

Kullanım:

```typescript
@Public()
@AuditLog({ resource: 'orders' })
async create(input: Input) { /* … */ }
```

Özel yakalayıcılar (interceptors) yerleşik olanlarla birlikte içten dışa doğru yığılır.

## Sınıf düzeyi ve metot düzeyi {#class-level-vs-method-level}

Birçok nitelik sınıf düzeyinde uygulamayı da destekler — sınıftaki her `@Public` metoduna uygulanırlar:

```typescript
@Service('orders@1.0.0')
@Auth({ scopes: ['orders:*'] })                          // class-level
@RateLimit({ limit: 100, window: 60_000 })               // class-level
class OrdersService {
  @Public() async list() { /* inherits class-level traits */ }

  @Public()
  @Auth({ scopes: ['orders:write'] })                    // overrides class-level
  async create(input: CreateInput) { /* … */ }
}
```

Metot düzeyindeki dekoratörler, o metot için sınıf düzeyindekileri **geçersiz kılar (override)**.

## Anti-kalıplar {#anti-patterns}

- **Kimlik doğrulama korumalı bir metodun dışında önbellek.** Önbellek isabetleri kimlik doğrulama denetimini atlar — önbelleği ısıtabilen herkes içeriğini okuyabilir. `@Auth` dekoratörünü `@Cache` dışına koyun ya da kullanıcı kimliğini içeren bir `keyGenerator` ile kullanıcı bazlı önbellekleme yapın.
- **Kimlik doğrulama içinde hız sınırı.** Kimliği doğrulanmamış kötüye kullanıcılar kimlik doğrulama arka ucunuza tam hızla yüklenir. Hız sınırını kimlik doğrulamadan *önce* uygulayın (veya tüm metotları kapsaması için hız sınırını sınıf düzeyinde uygulayın).
- **Düşük maliyetli uç noktalarda hız sınırından sonra doğrulama.** Hatalı biçimlendirilmiş istekler hız sınırı bütçesini tüketmeden reddedilmelidir — `@Validate` içte yer almalıdır (önce yürütülür).
- **Benzer dekoratörleri üst üste dizme.** `@Cache` ve `@Memoize` birlikte aynı çağrıyı iki kez önbelleğe alır. Birini seçin — paylaşılan için `@Cache`, örnek bazlı için `@Memoize`.

→ [Dekoratörler](./index.md) sayfasına dön.

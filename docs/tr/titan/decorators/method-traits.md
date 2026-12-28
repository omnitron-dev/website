---
sidebar_position: 3
id: "tr/titan/decorators/method-traits"
slug: "/tr/docs/titan/decorators/method-traits"
title: "Metot Nitelikleri"
description: "Tek bir metot üzerinde dekoratörlerin birleştirilmesi — sıralama, semantik ve yaygın yığınlar."
locale: "tr"
canonicalId: "titan/decorators/method-traits"
canonicalSha256: "3d4bd23db5bdbc11"
---

# Metot Nitelikleri {#method-traits}

"Metot niteliği", dekoratör aracılığıyla uygulanan kesişen bir ilgidir (cross-cutting concern).
Çoğu metotta bir nitelik bulunur veya hiç bulunmaz; bazı metotlarda ise birden fazlası üst üste uygulanır.

## Aynı şeyi ifade etmenin iki yolu {#two-ways-to-express-the-same-thing}

`@Public(options)`, `@Auth`, `@RateLimit` ve `@Cache` dekoratörlerinin ayrı ayrı
ayarladığı aynı üst veriyi kabul eder (bir `@Audit` dekoratörü yoktur; `audit`
ve `prefetch` yalnızca `@Public(options)` içinde üst veri anahtarları olarak
bulunur).

> **Çalışma zamanı uygulama notu:** Netron, yönlendirme (dispatch) sırasında
> `@Auth` / `@Public({ auth })`, `transports`, `readonly` ve `holds` kurallarını
> uygular. `@omnitron-dev/titan/decorators` paketindeki `@RateLimit`, `@Cache`,
> `audit` ve `prefetch` yalnızca Reflect üst verisi depolar — Netron bunlara
> dayanarak hız sınırlaması veya yanıt önbelleklemesi **uygulamaz**. Hız
> sınırlarını `TransportRequestLimiter`, HTTP ara yazılımı (middleware) veya
> `@omnitron-dev/titan-ratelimit` üzerinden uygulayın; paylaşılan önbellekleme
> için ise `@omnitron-dev/titan-cache` kullanın.

### Satır içi (tek dekoratör): {#inline-single-decorator}

```typescript
@Public({
  auth:       { roles: ['admin'] },
  transports: ['http', 'ws'],
})
async dangerousOp(input: Input) { /* … */ }
```

### Bileşik (üst üste dizilmiş dekoratörler): {#composed-stacked-decorators}

```typescript
@Public({ transports: ['http', 'ws'] })
@Auth({ roles: ['admin'] })
async dangerousOp(input: Input) { /* … */ }
```

Proje başına bir stil seçin. Satır içi yazım daha özlüdür; bileşik yazım
yukarıdan aşağıya daha rahat okunur ve kolayca gruplanır.

## Sıralama kuralı (birleştirme sırasında) {#the-order-rule-when-composing}

Üst veri dekoratörleri (`@Public`, `@Auth`, `@Validate`, `@RateLimit`, `@Cache`)
yalnızca `Reflect.defineMetadata(...)` çağrısı yapar — bunların sırasını
değiştirmek, Netron'un sabit istek iş hattı (taşıma kabulü → kimlik
doğrulama/yetkilendirme → doğrulama → metot çağrısı) tarafından kontrol edilen
çağrı zamanı yürütme sırasını **değiştirmez**.

Sarmalayıcı kesiciler (`@Memoize`, `@Retry`, `@Retryable`, `@Timeout`, `@Log`,
`@Monitor`, `@Deprecated` ve özel `createMethodInterceptor` dekoratörleri)
`descriptor.value` değerini değiştirir: TypeScript dekoratörleri aşağıdan
yukarıya uygular; bu nedenle en dıştaki sarmalayıcı çağrı girişinde **ilk**,
dönüşte ise **son** olarak çalışır.

```typescript
@Public()
@Auth({ roles: ['admin'] })
@Validate({ input: InputSchema })
@Timeout({ ms: 5_000 })                // wrapper: outermost enters first
@Retry({ attempts: 2, delay: 100 })    // wrapper: runs inside Timeout
async dangerousOp(input: Input) { /* … */ }
```

## Yaygın yığınlar {#common-stacks}

### Herkese açık okuma uç noktası {#public-read-endpoint}

```typescript
@Public()
@Validate({ input: IdSchema })
async findById(id: string) {
  return this.cache.getOrSet(`user:${id}`, () => this.repo.findById(id), 30_000);
}
```

### Kimlik doğrulamalı yazma uç noktası {#authenticated-write-endpoint}

```typescript
@Public({
  auth: { scopes: ['orders:write'] },
})
@Validate({ input: CreateOrderSchema })
async create(input: z.infer<typeof CreateOrderSchema>) { /* … */ }
```

- Taşıma/istemci başına hız bütçelerini `TransportRequestLimiter` veya
  `@omnitron-dev/titan-ratelimit` ile uygulayın.
- Auth, işleyici çalışmadan önce gerekli kapsamı (scope) zorunlu kılar.

### Yalnızca yönetici uç noktası {#admin-only-endpoint}

```typescript
@Public({ auth: { roles: ['admin'] } })
@Validate({ input: InputSchema })
async resetDatabase(input: Input) { /* … */ }
```

Hız sınırı yok — yönetici işlemleri kasıtlı ve seyrek yapılır.
Önbellek yok — yönetici işlemleri her zaman çalışmalıdır.

### Dahili metot (RPC olmayan) {#internal-method-not-rpc}

```typescript
// No @Public — not exposed.
@Retry({ attempts: 3, delay: 100 })
async fetchFromUpstream(id: string) { /* … */ }
```

Dahili metotlar RPC sınırında uygulanan `@Public` veya `@Auth` yerine `@Retry`,
`@Retryable`, `@Memoize`, `@Timeout` dekoratörlerini (tümü
`@omnitron-dev/titan/decorators` paketinden dışa aktarılır) kullanır.

## Yaşam döngüsü dekoratörlerini birleştirme {#combining-lifecycle-decorators}

`@PostConstruct` ve `@PreDestroy`, metotları yaşam döngüsü aşamaları için
işaretler. Bunlar metot nitelikleriyle üst üste **birleştirilmez** — işaretlenen
metot, normal bir çağrı için sarmalayıcı olarak değil, yaşam döngüsü sırasında
yürütülür.

```typescript
// Wrong — @Memoize on a lifecycle hook.
@PostConstruct()
@Memoize()
async warm() { /* … */ }
```

Yaşam döngüsü işlerinde memoizasyon (sonuç önbellekleme) gerekiyorsa, memoize
edilmiş yardımcı metodu ayırın:

```typescript
@PostConstruct()
async warm() {
  this.dictionary = await this.loadDictionary();
}

@Memoize()
private async loadDictionary() { /* … */ }
```

## `createMethodInterceptor` ile özel nitelikler {#custom-traits-via-createmethodinterceptor}

Yerleşik özelliklerin kapsamadığı bir niteliğe ihtiyacınız varsa kendiniz
yazabilirsiniz:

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

Özel kesiciler, yerleşik olanlarla içten dışa doğru sıralanır.

## Sınıf düzeyi ve metot düzeyi {#class-level-vs-method-level}

`@Auth`, `@RateLimit` ve `@Cache` **yalnızca metot dekoratörleridir** — bunları
bir sınıfa uygulamak TypeScript derlemesinin başarısız olmasına yol açar ve
Netron'un metot okuyucusunun hiçbir zaman başvurmadığı üst veriler yazar. Servis
genelindeki varsayılanlar `@Service(...)` üzerine (örneğin `transports`) veya
Netron ara yazılımına (middleware) aittir; metot bazlı yetkilendirme ise
doğrudan her bir `@Public()` metoduna uygulanır:

```typescript
@Service({ name: 'orders', version: '1.0.0', transports: ['http', 'ws'] })
class OrdersService {
  @Public()
  @Auth({ scopes: ['orders:read'] })
  async list() { /* ... */ }

  @Public()
  @Auth({ scopes: ['orders:write'] })
  async create(input: CreateInput) { /* ... */ }
}
```

## Kaçınılması gereken pratikler {#anti-patterns}

- **`@Auth` veya `@RateLimit` dekoratörlerini bir sınıfa uygulamak.** Her ikisi
  de yalnızca metot dekoratörüdür; `@Auth` dekoratörünü korunan her
  `@Public()` metodunun üzerine koyun.
- **Uygulama (enforcement) için yalnızca üst veri tutan `@RateLimit` /
  `@Cache` dekoratörlerine güvenmek.** Bunların hiçbiri Netron'da çalışma
  zamanında yürütülmez; bunun yerine `TransportRequestLimiter` /
  `@omnitron-dev/titan-ratelimit` ve `@omnitron-dev/titan-cache` kullanın.
- **Dekoratör bildirim sırasının Netron'un iş hattını yeniden sıraladığını
  varsaymak.** Üst veri dekoratörleri (`@Public`, `@Auth`, `@Validate`) metodu
  sarmalamaz; yalnızca `createMethodInterceptor` sarmalayıcıları sıraya göre
  dizilir.
- **Örnek başına `@Memoize` kullanımını kimliği doğrulanmış kullanıcılar
  (principals) arasında paylaşmak.** `@Memoize` anahtarlamayı yalnızca
  serileştirilmiş argümanlar üzerinden yapar — çağıran kimliğini anahtara
  dahil etmeden, sonucu çağıran kimliğine göre değişen metotlarda asla
  kullanmayın.

→ [Dekoratörler](./index.md) sayfasına dönün.

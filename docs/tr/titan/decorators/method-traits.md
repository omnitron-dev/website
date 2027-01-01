---
sidebar_position: 3
id: "tr/titan/decorators/method-traits"
slug: "/tr/docs/titan/decorators/method-traits"
title: "Metot Nitelikleri"
description: "Tek bir metotta dekoratörleri birleştirme — sıralama, semantik ve yaygın yığınlar."
locale: "tr"
canonicalId: "titan/decorators/method-traits"
canonicalSha256: "7dd2a85bbf6ada57"
---

# Metot Nitelikleri {#method-traits}

"Metot niteliği", bir dekoratör aracılığıyla uygulanan kesişen ilgidir (cross-cutting concern).
Çoğu metot tek bir niteliğe sahiptir veya hiç niteliğe sahip değildir; bazı metotlarda ise birden fazla nitelik üst üste uygulanır.

## Aynı şeyi ifade etmenin iki yolu {#two-ways-to-express-the-same-thing}

`@Public(options)`, `@Auth`, `@RateLimit` ve `@Cache` dekoratörlerinin ayrı ayrı ayarladığı
meta verilerin aynısını kabul eder (`@Audit` dekoratörü yoktur; `audit` ve
`prefetch` yalnızca `@Public(options)` içindeki meta veri anahtarları olarak mevcuttur).

> **Çalışma zamanı uygulama notu:** Netron, yönlendirme (dispatch) sırasında `@Auth` / `@Public({ auth })`,
> `transports`, `readonly` ve `holds` değerlerini uygular. `@omnitron-dev/titan/decorators` paketindeki
> `@RateLimit`, `@Cache`, `audit` ve `prefetch` yalnızca Reflect meta verisi depolar — Netron bunlara
> dayanarak hız sınırlaması veya yanıt önbelleklemesi **uygulamaz**. Hız sınırlarını
> `TransportRequestLimiter`, HTTP ara yazılımı (middleware) veya `@omnitron-dev/titan-ratelimit` ile
> uygulayın ve paylaşımlı önbellekleme için `@omnitron-dev/titan-cache` kullanın.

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

Proje başına bir stil seçin. Satır içi stil daha özlüdür; bileşik stil yukarıdan aşağıya
okunur ve kolayca gruplanır.

## Sıralama kuralı (birleştirme yaparken) {#the-order-rule-when-composing}

Meta veri dekoratörleri (`@Public`, `@Auth`, `@Validate`, `@RateLimit`, `@Cache`)
yalnızca `Reflect.defineMetadata(...)` çağrısı yapar — sıralarını değiştirmek çağrı
sırasındaki yürütme sırasını **değiştirmez**; bu sıra Netron'un sabit istek işlem hattı
tarafından kontrol edilir (aktarım kabulü → kimlik doğrulama/yetkilendirme → sınıf düzeyinde
`@Contract` girdi doğrulaması → metot çağrısı). `@Validate` dekoratörünün yalnızca
`new ValidationMiddleware(new ValidationEngine())` ile sarmalandığında çalıştığını unutmayın;
otomatik Netron RPC girdi doğrulaması için `@Service` üzerine sınıf düzeyinde bir `@Contract` ekleyin.

Sarmalayıcı yakalayıcılar (wrapping interceptors) (`@Memoize`, `@Retry`, `@Retryable`, `@Timeout`, `@Log`,
`@Monitor`, `@Deprecated` ve özel `createMethodInterceptor` dekoratörleri)
`descriptor.value` değerini değiştirir: TypeScript dekoratörleri aşağıdan yukarıya uygular, bu nedenle
en dıştaki sarmalayıcı çağrı girişinde **ilk**, dönüşte ise **son** çalışır.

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

- Aktarım veya istemci başına hız bütçelerini `TransportRequestLimiter` ya da
  `@omnitron-dev/titan-ratelimit` ile uygulayın.
- Auth, işleyici çalışmadan önce gerekli kapsamı (scope) zorunlu kılar.

### Yalnızca yöneticiye özel uç nokta {#admin-only-endpoint}

```typescript
@Public({ auth: { roles: ['admin'] } })
@Validate({ input: InputSchema })
async resetDatabase(input: Input) { /* … */ }
```

Hız sınırı yoktur — yönetici işlemleri kasıtlı ve seyrektir.
Önbellek yoktur — yönetici işlemleri her zaman çalıştırılmalıdır.

### Dahili metot (RPC değil) {#internal-method-not-rpc}

```typescript
// No @Public — not exposed.
@Retry({ attempts: 3, delay: 100 })
async fetchFromUpstream(id: string) { /* … */ }
```

Dahili metotlar RPC sınırında uygulanan `@Public` veya `@Auth` yerine
`@Retry`, `@Retryable`, `@Memoize`, `@Timeout` (tümü `@omnitron-dev/titan/decorators`
paketinden dışa aktarılır) kullanır.

## Yaşam döngüsü dekoratörlerini birleştirme {#combining-lifecycle-decorators}

`@PostConstruct` ve `@PreDestroy`, metotları yaşam döngüsü aşamaları için işaretler.
Metot nitelikleriyle **birlikte yığınlanmazlar** — işaretlenen metot normal bir çağrı için
sarmalayıcı olarak değil, yaşam döngüsü sırasında yürütülür.

```typescript
// Wrong — @Memoize on a lifecycle hook.
@PostConstruct()
@Memoize()
async warm() { /* … */ }
```

Yaşam döngüsü çalışmasında memoization'a ihtiyacınız varsa memoized
yardımcı metodu ayırın:

```typescript
@PostConstruct()
async warm() {
  this.dictionary = await this.loadDictionary();
}

@Memoize()
private async loadDictionary() { /* … */ }
```

## `createMethodInterceptor` ile özel nitelikler {#custom-traits-via-createmethodinterceptor}

Yerleşik dekoratörlerin kapsamadığı bir niteliğe ihtiyacınız varsa kendi niteliğinizi yazın:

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

Özel yakalayıcılar yerleşik yakalayıcılarla içten dışa doğru yığınlanır.

## Sınıf düzeyi ve metot düzeyi karşılaştırması {#class-level-vs-method-level}

`@Auth`, `@RateLimit` ve `@Cache` **yalnızca metot dekoratörleridir** — bunları bir
sınıfa uygulamak TypeScript derlemesinin başarısız olmasına yol açar ve Netron'un metot
okuyucusunun hiçbir zaman dikkate almadığı meta veriler yazar. Hizmet genelindeki varsayılanlar
`@Service(...)` üzerinde (örneğin `transports` veya `contract`) ya da Netron ara yazılımında
tanımlanmalıdır; metot bazlı yetkilendirme ise doğrudan her `@Public()` metodunun üzerine eklenir.

> **Aktarım seçeneği türleri farklıdır:** `@Service({ transports })` `ITransport[]`
> **örnekleri** alır (dize geçmek sınıf dekorasyonu sırasında `BadRequest` hatası fırlatır),
> `@Public({ transports })` ise `string[]` aktarım adları alır.

```typescript
import { Auth, Public, Service } from '@omnitron-dev/titan/decorators';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
import { WebSocketTransport } from '@omnitron-dev/titan/netron/transport/websocket';

@Service({
  name: 'orders',
  version: '1.0.0',
  transports: [new HttpTransport(), new WebSocketTransport()],
})
class OrdersService {
  @Public()
  @Auth({ scopes: ['orders:read'] })
  async list() { /* ... */ }

  @Public()
  @Auth({ scopes: ['orders:write'] })
  async create(input: CreateInput) { /* ... */ }
}
```

## Kaçınılması gereken kalıplar {#anti-patterns}

- **Bir sınıfa `@Auth` veya `@RateLimit` uygulamak.** Her ikisi de yalnızca metot
  dekoratörüdür; `@Auth` dekoratörünü korunan her `@Public()` metodunun üzerine koyun.
- **Uygulama için yalnızca meta veri yazan `@RateLimit` / `@Cache` dekoratörlerine güvenmek.**
  İkisi de Netron'da çalışma zamanında çalışmaz; bunun yerine `TransportRequestLimiter` /
  `@omnitron-dev/titan-ratelimit` ve `@omnitron-dev/titan-cache` kullanın.
- **Dekoratör bildirim sırasının Netron'un işlem hattını yeniden sıraladığını varsaymak.**
  Meta veri dekoratörleri (`@Public`, `@Auth`, `@Validate`) metodu sarmalamaz;
  yalnızca `createMethodInterceptor` sarmalayıcıları sıraya göre yığınlanır.
- **Kimliği doğrulanmış sorumlular (principals) arasında örnek bazlı `@Memoize` paylaşmak.**
  `@Memoize` anahtarlamayı yalnızca serileştirilmiş argümanlara göre yapar — anahtara
  sorumluyu dahil etmeden sonuçları çağıran kimliğine göre değişen metotlarda asla kullanmayın.

→ [Dekoratörler](./index.md) sayfasına dönün.

---
sidebar_position: 4
id: "tr/titan/logging/child-loggers"
slug: "/tr/docs/titan/logging/child-loggers"
title: "Alt Logger'lar"
description: "Bir logger örneğine bağlam bağlayın — servis, istek, trace."
locale: "tr"
canonicalId: "titan/logging/child-loggers"
canonicalSha256: "eeb70c0f00aab10e"
---

# Alt Logger'lar {#child-loggers}

Alt logger, kendisine ek bağlam (context) bağlanmış bir logger örneğidir. Alt
logger üzerinden yazılan her log satırı, bağlı alanları otomatik olarak taşır.

Her çağrı noktasında alanları tekrarlamadan çağrı bazlı veya istek bazlı alanlar
eklemenin doğru yolu budur.

## Alt logger oluşturma {#creating-a-child}

```typescript
const child = this.logger.child({ requestId: 'r_42', userId: 'u_91' });

child.info('processing');
// → {"level":"info","requestId":"r_42","userId":"u_91","msg":"processing", …}

// Object-first when you have per-call fields:
child.error({ reason: 'db timeout' }, 'oops');
// → {"level":"error","requestId":"r_42","userId":"u_91","reason":"db timeout","msg":"oops", …}
```

Alt logger, bağlı alanları kalıcı olarak taşır. Onu yardımcı fonksiyonlara,
diğer servislere, kuyruk işleyicilerine iletin — üzerinden geçen her log
satırı aynı bağlama sahip olur.

## Servis bazlı bağlama (otomatik) {#per-service-binding-automatic}

Bir `@Service` sınıfına enjekte edilen her `LoggerService`, otomatik olarak
`service: <ClassName>` alanına bağlı bir alt logger'dır:

```typescript
@Service('users@1.0.0')
class UsersService {
  constructor(private readonly logger: LoggerService) {}
  // logger.info('hello') → {"service":"UsersService","msg":"hello"}
}
```

Bunu ayarlamanıza gerek yoktur; çerçeve (framework) otomatik olarak bağlar.

## Bağlam üzerinden çağrı bazlı bağlama {#per-call-binding-via-context}

Netron çağrıları için `NetronContext` içinde istek kapsamlı (request-scoped)
bir logger mevcuttur. Şu alanlar hâlihazırda bağlıdır:

| Alan            | Kaynak                                      |
| --------------- | ------------------------------------------- |
| `service`       | Servis tanımlayıcısı                        |
| `method`        | Çağrılan metot                              |
| `traceId`       | Trace bağlamı                               |
| `spanId`        | Trace bağlamı                               |
| `requestId`     | Her çağrıda oluşturulur                     |
| `userId`        | Kimlik doğrulama bağlamı (doğrulanmışsa)    |

Bunu `@Context()` aracılığıyla kullanın:

```typescript
@Public()
async findById(id: string, @Context() ctx: NetronContext) {
  ctx.logger.debug({ id }, 'looking up user');
  return this.repo.findById(id);
}
```

Bu metottan çıkan her log satırı istek bağlamını taşır — manuel olarak
iletmeniz gerekmez.

## Asenkron sınırların ötesinde {#across-async-boundaries}

Alt logger'lar asenkron sınırları *referans geçirilerek* aşar. Trace bağlamının
aksine `AsyncLocalStorage` üzerinden otomatik olarak yayılmazlar. Bir arka plan
görevi başlatırsanız logger'ı parametre olarak geçirin:

```typescript
@Public()
async findById(id: string, @Context() ctx: NetronContext) {
  const logger = ctx.logger;        // capture
  void this.warmCache(id, logger);  // pass into the task
  return this.repo.findById(id);
}

private async warmCache(id: string, logger: ILogger) {
  logger.debug({ id }, 'warming cache');
  // …
}
```

Parametre geçirmenin zahmetli olduğu derin çağrı zincirlerinde yayılım için
trace entegrasyonunu kullanın — log satırları aktif trace bağlamından `traceId`
ve `spanId` değerlerini otomatik olarak taşır.

## Üst logger'ı geçirmeyin {#dont-pass-the-parent-logger}

Yaygın bir hata:

```typescript
// Wrong — uses the unbound parent.
@Public()
async findById(id: string) {
  this.logger.info({ id }, 'looking up');   // no requestId, no traceId
}
```

Bunun yerine `@Context()` enjekte edin ve `ctx.logger` kullanın. Üst
`this.logger` örneğinde çağrı bazlı bağlam bulunmaz.

## Performans {#performance}

Alt logger oluşturmak ucuzdur (üst logger'ın bağlı alanlarının sığ bir
kopyasıdır). Bir alt logger üzerinden log yazmak, üst logger üzerinden log
yazmakla aynı maliyete sahiptir.

Sıkı döngülerde yaygın bir kalıp:

```typescript
// Bind once outside the loop.
const itemLogger = ctx.logger.child({ batch: 'b_42' });

for (const item of items) {
  itemLogger.debug({ id: item.id }, 'processing item');
}
```

Alt logger bir kez oluşturulur; her log satırı normal maliyetle yazılır.

## Anti-pattern'ler {#anti-patterns}

- **Her çağrıda aynı alt logger'ı yeniden oluşturmak.** Her yerde
  `this.logger.child({ service: 'X' })` yazdığınızı fark ederseniz,
  `@Context()` zaten bunu sizin için sağlar.
- **Bağlandıktan sonra bağlı alanları değiştirmek.** Alt logger'ların alanları
  oluşturulma anında dondurulur. Bağlamı değiştirmek için yeni bir alt logger
  oluşturun.
- **`console.log` ile log yazmak.** Çerçeveyi (framework) atlar — bağlam yok,
  seviye yok, transport yönlendirmesi yok. Her zaman enjekte edilen logger'ı
  kullanın.

→ [Loglamaya Genel Bakış](./overview.md) sayfasına dönün.

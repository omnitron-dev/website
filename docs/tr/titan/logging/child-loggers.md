---
sidebar_position: 4
id: "tr/titan/logging/child-loggers"
slug: "/tr/docs/titan/logging/child-loggers"
title: "Alt Logger'lar"
description: "Bir logger örneğine bağlam bağlayın — servis, istek, iz."
locale: "tr"
canonicalId: "titan/logging/child-loggers"
canonicalSha256: "067bdcc641444399"
---

# Alt Logger'lar {#child-loggers}

Alt logger, kendisine ek bağlam bağlanmış bir logger'dır. Bu alt logger
üzerinden yazılan her log satırı, bağlı alanları otomatik olarak taşır.

Her çağrı noktasında alanları tekrarlamadan çağrı bazlı veya istek bazlı
alanlar eklemenin doğru yolu budur.

## Alt logger oluşturma {#creating-a-child}

```typescript
const child = this.logger.child({ requestId: 'r_42', userId: 'u_91' });

child.info('processing');
// → {"level":"info","requestId":"r_42","userId":"u_91","msg":"processing", …}

// Object-first when you have per-call fields:
child.error({ reason: 'db timeout' }, 'oops');
// → {"level":"error","requestId":"r_42","userId":"u_91","reason":"db timeout","msg":"oops", …}
```

Alt logger, bağlı alanları yaşam süresi boyunca taşır. Bunu yardımcı
işlevlere, diğer servislere, kuyruk işleyicilerine aktarın — üzerinden
yazılan her log satırı aynı bağlama sahip olur.

## Servis bazlı bağlama {#per-service-binding-automatic}

`ILogger` arayüzünü `LOGGER_TOKEN` aracılığıyla enjekte edin (`create`,
`child`, `setLevel` ve `logger` üyelerini sunan `ILoggerModule` fabrikası
olan `LoggerService`'i değil) ve yapıcı metotta servis alt logger'ını bir
kez bağlayın — otomatik sınıf adı bağlaması yoktur:

```typescript
import { Service, Inject } from '@omnitron-dev/titan';
import { LOGGER_TOKEN, type ILogger } from '@omnitron-dev/titan/module/logger';

@Service('users@1.0.0')
class UsersService {
  private readonly log: ILogger;

  constructor(@Inject(LOGGER_TOKEN) logger: ILogger) {
    this.log = logger.child({ service: 'UsersService' });
  }
  // this.log.info('hello') → {"service":"UsersService","msg":"hello"}
}
```

## Çağrı ve iz bağlamı üzerinden çağrı bazlı bağlama {#per-call-binding-via-context}

Herhangi bir Netron `@Public()` işleyicisi içinde, istek bazlı bir alt
logger oluşturmak için etkin çağrı bağlamını `getCurrentInvocationContext()`
(`@omnitron-dev/titan/netron`) üzerinden ve etkin span'i `currentTrace()`
(`@omnitron-dev/titan/tracing`) üzerinden okuyun:

| Alan            | Kaynak                                  |
| --------------- | --------------------------------------- |
| `serviceName`   | `invocation?.serviceName`               |
| `methodName`    | `invocation?.methodName`                |
| `requestId`     | `invocation?.requestId`                 |
| `peerId`        | `invocation?.peerId`                    |
| `userId`        | `invocation?.auth?.userId`              |
| `traceId`       | `currentTrace()?.traceId`               |
| `spanId`        | `currentTrace()?.spanId`                |

```typescript
import { Service, Inject } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { LOGGER_TOKEN, type ILogger } from '@omnitron-dev/titan/module/logger';
import { getCurrentInvocationContext } from '@omnitron-dev/titan/netron';
import { currentTrace } from '@omnitron-dev/titan/tracing';

@Service('users@1.0.0')
class UsersService {
  private readonly log: ILogger;

  constructor(@Inject(LOGGER_TOKEN) logger: ILogger) {
    this.log = logger.child({ service: 'UsersService' });
  }

  private requestLogger(): ILogger {
    const inv = getCurrentInvocationContext();
    const trace = currentTrace();
    return this.log.child({
      requestId: inv?.requestId,
      userId: inv?.auth?.userId,
      traceId: trace?.traceId,
      spanId: trace?.spanId,
    });
  }

  @Public()
  async findById(id: string) {
    const log = this.requestLogger();
    log.debug({ id }, 'looking up user');
    return { id };
  }
}
```

## Asenkron sınırlar boyunca {#across-async-boundaries}

Alt logger'lar arka plan asenkron sınırlarını *referansı aktararak* geçer.
İstek yaşam döngüsü dışında bir arka plan görevi başlatırsanız, bağlı
alt logger'ı yakalayıp içeri aktarın:

```typescript
const log = this.requestLogger();
void this.warmCache(id, log);
```

Tek bir istek içindeki eşzamanlı görünümlü çağrı zincirlerinde
`currentTrace()` ve `getCurrentInvocationContext()`, `AsyncLocalStorage`
aracılığıyla otomatik olarak yayılır.

## Bağlanmamış kök logger ile loglama yapmayın {#dont-pass-the-parent-logger}

Yaygın bir hata, servis veya istek alanlarını bağlamadan doğrudan kök
`ILogger` üzerinde loglama yapmaktır — oluşan kayıtlarda `service`,
`requestId` veya `userId` bulunmaz ve bu da olay incelemesini yavaşlatır.
Yapıcı metotta bir servis alt logger'ı bağlayın ve giriş noktasında
`getCurrentInvocationContext()` ile `currentTrace()` kullanarak bir istek
alt logger'ı türetin.

## Performans {#performance}

Alt logger oluşturmak ucuzdur (üst logger'ın bağlı alanlarının sığ bir
kopyasıdır). Alt logger üzerinden loglama yapmak, üst logger üzerinden
loglama yapmakla aynı maliyete sahiptir.

Sıkı döngülerde yaygın kullanılan bir desen:

```typescript
// Bind once outside the loop.
const itemLogger = log.child({ batch: 'b_42' });

for (const item of items) {
  itemLogger.debug({ id: item.id }, 'processing item');
}
```

Alt logger bir kez oluşturulur; her log normal maliyette çalışır.

## Anti-desenler {#anti-patterns}

- **Her çağrıda aynı statik alt logger'ı yeniden oluşturmak.** Metot
  çağrısı başına yeniden kurmak yerine yapıcı metotta
  `this.log = logger.child({ service: 'X' })` atamasını bir kez yapın.
- **Bağlamadan sonra bağlı alanları değiştirmek.** Alt logger'ların
  alanları oluşturulma anında dondurulur. Bağlamı değiştirmek için yeni
  bir alt logger oluşturun.
- **`console.log` ile loglama yapmak.** Çerçeveyi atlar — bağlam yok,
  seviye yok, aktarım yönlendirmesi yok. Her zaman enjekte edilen
  logger'ı kullanın.

→ [Loglamaya Genel Bakış](./overview.md) sayfasına dönün.

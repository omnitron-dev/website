---
sidebar_position: 1
id: "tr/titan/logging/overview"
slug: "/tr/docs/titan/logging/overview"
title: "Günlükleme"
description: "Alt günlükleyiciler, taşıyıcılar ve işlemciler içeren yapılandırılmış pino tabanlı günlükleme."
locale: "tr"
canonicalId: "titan/logging/overview"
canonicalSha256: "2f59ffee5f8c6920"
---

# Günlükleme {#logging}

`LoggerModule`, her Titan uygulamasıyla (yanında `ConfigModule` ve `NETRON_TOKEN` `Netron` tekil örneği ile birlikte) otomatik olarak yüklenen çekirdek servislerden biridir. Kendi uygulamanızı sağlamanız gerekiyorsa `disableCoreModules: true` ile devre dışı bırakın.

```typescript
import {
  LoggerModule,
  LoggerService,
  ConsoleTransport,
  RedactionProcessor,
  Logger,
  Log,
  Monitor,
  LOGGER_TOKEN,
  LOGGER_SERVICE_TOKEN,
  type ILogger,
  type ILoggerOptions,
  type ILoggerModuleOptions,
  type ITransport,
  type ILogProcessor,
} from '@omnitron-dev/titan/module/logger';
```

## `ILogger` arayüzü {#the-ilogger-interface}

```typescript
interface ILogger {
  // Six levels (Pino-compatible). Each is overloaded: object-first
  // (Pino v9 style) or message-first.
  trace(obj: object, msg?: string, ...args: any[]): void;
  trace(msg: string, ...args: any[]): void;
  debug(obj: object, msg?: string, ...args: any[]): void;
  debug(msg: string, ...args: any[]): void;
  info(obj: object, msg?: string, ...args: any[]): void;
  info(msg: string, ...args: any[]): void;
  warn(obj: object, msg?: string, ...args: any[]): void;
  warn(msg: string, ...args: any[]): void;
  error(obj: object, msg?: string, ...args: any[]): void;
  error(msg: string, ...args: any[]): void;
  fatal(obj: object, msg?: string, ...args: any[]): void;
  fatal(msg: string, ...args: any[]): void;

  // Child logger with bound context
  child(bindings: object): ILogger;

  // Timing + level control
  time(label?: string): () => void;       // returns a stop() that logs elapsed ms
  isLevelEnabled(level: LogLevel): boolean;
  setLevel(level: LogLevel): void;
  getLevel(): LogLevel;
}
```

> **Altı seviye.** `ILogger`, Pino setinin tamamını sunar —
> `trace`, `debug`, `info`, `warn`, `error`, `fatal`. `LogLevel` türü
> `'fatal' | 'error' | 'warn' | 'info' | 'debug' | 'trace' | 'silent'` şeklindedir.

> **Önce nesne alan imzalar.** Pino v9'u takip ederek yapılandırılmış veriyi
> **önce**, ardından mesajı geçin: `logger.info({ userId }, 'login')`.
> Yalın dize (string) çağrısı da çalışır: `logger.info('login')`.

## Minimal kullanım {#the-minimal-usage}

```typescript
import { LOGGER_TOKEN, type ILogger } from '@omnitron-dev/titan/module/logger';

@Service({ name: 'users' })
class UsersService {
  // LOGGER_TOKEN yields an ILogger — the thing with the level methods.
  // `LoggerService` is the module facade and has no `.info()`; from it you
  // reach a logger through `.logger` or `.child({ … })`.
  constructor(@Inject(LOGGER_TOKEN) private readonly logger: ILogger) {}

  @Public()
  async findById(id: string) {
    this.logger.info({ id }, 'findById');   // object first, message second
    return this.repo.findById(id);
  }
}
```

Çıktı (pino biçimlendirmeli JSON):

```json
{"level":"info","time":"2026-05-15T20:00:00.000Z","service":"users","msg":"findById","id":"u_42"}
```

## Neden yapılandırılmış bir günlükleyici {#why-a-structured-logger}

Üç neden:

1. **Aranabilirlik.** Bir günlük satırı, adlandırılmış alanlara sahip bir JSON
   nesnesidir. `level=error service=users method=findById userId=u_42`
   sorgulanabilirken serbest metin bir dize sorgulanamaz.
2. **Bağlam yayılımı.** Bir alt günlükleyici, üst günlükleyicisinin bağlamını
   devralır. İstek kapsamlı bir günlükleyici, her günlüğü otomatik olarak
   izleme kimliği (trace ID), kullanıcı kimliği ve çağrı kimliği ile etiketler.
3. **Performans.** Pino asenkron çalışır ve sıcak yolda (hot path)
   JSON serileştirmesinden kaçınır.

## Seviyeyi ayarlama {#setting-the-level}

```typescript
LoggerModule.forRoot({
  level: process.env.LOG_LEVEL ?? 'info',
})
```

Alt günlükleyiciler aracılığıyla bağlam başına seviye geçersiz kılmaları — `ILogger.child(bindings)`
tek bir bağlama (bindings) nesnesi alır; ardından döndürülen alt günlükleyici
üzerinde `child.setLevel('debug')` çağırın.

## Çıktı biçimi (JSON veya geliştirmede okunaklı çıktı) {#output-format-json-or-pretty-in-dev}

Günlükleyici varsayılan olarak satır başına bir kayıt olacak şekilde **yapılandırılmış JSON**
yazar — günlük aktarıcılarının (Loki, ELK, Datadog) beklediği biçim budur. Üretimde bunu koruyun.

Yerelde insan tarafından okunması kolay bir çıktı için `LoggerModule.forRoot(...)` içinde
`prettyPrint: true` (veya `logger.prettyPrint` / `logger.pretty` `ConfigService` anahtarlarını)
ayarlayın. Günlükleyici bu durumda stdout hedefi olarak tanımlı bir bağımlılık olan
[`pino-pretty`](https://github.com/pinojs/pino-pretty) paketini kullanır ve renklendirilmiş,
insan tarafından okunabilir satırlar üretir. pino-pretty doğrudan fd 1'e yazar:

```typescript
LoggerModule.forRoot({
  prettyPrint: true,   // colorised human-readable output for dev
})
```

```yaml
# or via ConfigService
logger:
  prettyPrint: true
```

`LoggerService`, okunaklı çıktıyı (`prettyDecision()`) **yalnızca stdout bir TTY
olduğunda (`process.stdout.isTTY === true`)** ve `prettyPrint === true`, `pretty === true`
veya `environment === 'development'` (hiçbir bayrak `false` olarak ayarlanmamışken)
durumlarından biri geçerli olduğunda seçer. Stdout bir TTY **olmadığında** (yönlendirmeler/pipes,
arka plan servisleri/daemons, TTY olmayan Docker konteynerleri), `LoggerService` okunaklı
çıktıyı her zaman reddeder ve yapılandırılmış JSON'u korur (okunaklı çıktı açıkça istendiyse
bir kerelik bir bildirim günlüğe kaydeder). Okunaklı zaman damgaları UTC kullanır
(`translateTime: 'UTC:yyyy-mm-dd HH:MM:ss.l'`). Günlük aktarıcılarının her satırı
ayrıştırabilmesi için üretimde okunaklı çıktıyı kapalı tutun.

İsterseniz günlükleyicinin JSON çıktısı `pino-pretty` ile uyumlu olduğundan,
JSON çıktısını harici olarak `pino-pretty` üzerinden yönlendirmeye devam edebilirsiniz
(`node dist/main.js | npx pino-pretty`).

## Dekoratörler {#decorators}

```typescript
import { Logger, Log, Monitor } from '@omnitron-dev/titan/module/logger';

@Service({ name: 'users' })
class UsersService {
  @Logger() private readonly logger!: ILogger;          // lazy property injection

  @Public()
  @Log()                                                 // auto-log entry/exit
  async findById(id: string) { /* … */ }

  @Public()
  @Monitor()                                             // track performance
  async heavyMethod(input: Input) { /* … */ }
}
```

`@Logger(name?)`, ilk özellik erişiminde kapsayıcı geri referansı aracılığıyla
`LOGGER_SERVICE_TOKEN` belirtecini **tembel (lazy)** olarak çözümler ve
`name || this.constructor.name` değerini bağlar. Özellik, kapsayıcı örneğe
bağlanmadan *önce* yapıcı (constructor) içinde okunursa önbelleğe alınmamış bir
boş günlükleyici (null logger) döndürür (yapım sonrası sonraki okumalar gerçek alt
günlükleyiciyi çözümler ve önbelleğe alır).

## İzleme ile entegrasyon {#integration-with-tracing}

Etkin bir izleme (trace) bağlamı varsa, aynı asenkron kapsamdaki her günlük satırı
`traceId` ve `spanId` taşıyabilir. Bunu `currentTrace()` işlevini okuyan bir
`ILogProcessor` aracılığıyla bağlayın:

```typescript
import { currentTrace } from '@omnitron-dev/titan/tracing';
import type { ILogProcessor } from '@omnitron-dev/titan/module/logger';

const TraceContextProcessor: ILogProcessor = {
  process(record) {
    const trace = currentTrace();
    if (trace) {
      record.traceId = trace.traceId;
      record.spanId  = trace.spanId;
    }
    return record;
  },
};

LoggerModule.forRoot({ processors: [TraceContextProcessor] });
```

Günlük toplayıcınızda servisler arası günlükleri `traceId` ile ilişkilendirin.

## Yardımcılar {#helpers}

- `createNullLogger()` — her şeyi atan bir `ILogger` döndürür. Testlerde kullanışlıdır.
- `isLogger(value)` — tür koruyucusu (type guard).

## Belirteçler {#tokens}

| Belirteç                       | Amaç                                 |
| ------------------------------ | ------------------------------------ |
| `LOGGER_TOKEN`                 | Varsayılan `ILogger`                 |
| `LOGGER_SERVICE_TOKEN`         | `LoggerService` sarmalayıcısı        |
| `LOGGER_OPTIONS_TOKEN`         | Çözümlenmiş seçenek paketi           |
| `LOGGER_TRANSPORTS_TOKEN`      | Kayıtlı taşıyıcılar                  |
| `LOGGER_PROCESSORS_TOKEN`      | Kayıtlı işlemciler                   |

## Okumaya devam edin {#read-on}

- [Taşıyıcılar](./transports.md) — takılabilir hedefler.
- [İşlemciler](./processors.md) — dönüştürme / filtreleme ardışık düzeni.
- [Alt Günlükleyiciler](./child-loggers.md) — bağlı bağlam.

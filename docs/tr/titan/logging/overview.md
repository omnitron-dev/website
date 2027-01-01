---
sidebar_position: 1
id: "tr/titan/logging/overview"
slug: "/tr/docs/titan/logging/overview"
title: "Loglama"
description: "Alt loglayıcılar, taşıyıcılar ve işleyicilerle pino tabanlı yapılandırılmış loglama."
locale: "tr"
canonicalId: "titan/logging/overview"
canonicalSha256: "1c3df92c5ea9f048"
---

# Loglama {#logging}

`LoggerModule`, her Titan uygulamasıyla birlikte otomatik olarak yüklenen çekirdek
servislerden biridir (`ConfigModule` ve `NETRON_TOKEN` `Netron` singleton'ının yanında).
Kendi çözümünüzü sağlamanız gerekiyorsa `disableCoreModules: true` ile devre dışı bırakabilirsiniz.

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

> **Altı seviye.** `ILogger`, Pino kümesinin tamamını sunar —
> `trace`, `debug`, `info`, `warn`, `error`, `fatal`. `LogLevel` ise
> `'fatal' | 'error' | 'warn' | 'info' | 'debug' | 'trace' | 'silent'` şeklindedir.

> **Önce nesne imzaları.** Pino v9'u takip ederek yapılandırılmış veriyi
> **önce**, ardından mesajı geçin: `logger.info({ userId }, 'login')`.
> Yalnızca metin içeren bir çağrı da çalışır: `logger.info('login')`.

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

Çıktı (pino biçimlendirmesiyle JSON):

```json
{"level":"info","time":"2026-05-15T20:00:00.000Z","service":"users","msg":"findById","id":"u_42"}
```

## Neden yapılandırılmış bir loglayıcı {#why-a-structured-logger}

Üç neden:

1. **Aranabilirlik.** Bir log satırı, adlandırılmış alanlara sahip bir
   JSON nesnesidir. `level=error service=users method=findById userId=u_42`
   sorgulanabilir; serbest metin bir dize ise değildir.
2. **Bağlam yayılımı.** Bir alt loglayıcı, üst loglayıcısının bağlamını
   devralır. İstek kapsamlı bir loglayıcı her logu otomatik olarak
   trace ID, user ID ve call ID ile etiketler.
3. **Performans.** Pino asenkrondur ve sıcak yolda (hot path) JSON
   serileştirmesinden kaçınır.

## Seviyeyi ayarlama {#setting-the-level}

```typescript
LoggerModule.forRoot({
  level: process.env.LOG_LEVEL ?? 'info',
})
```

Alt loglayıcılar aracılığıyla bağlam bazlı seviye geçersiz kılmaları (`child`,
pino üzerinde `level` alanını da içeren bir seçenekler nesnesi kabul eder).

## Çıktı biçimi (JSON veya geliştirme ortamında okunabilir biçim) {#output-format-json-or-pretty-in-dev}

Varsayılan olarak loglayıcı, satır başına bir kayıt olacak şekilde **yapılandırılmış JSON**
yazar — log toplayıcıların (Loki, ELK, Datadog) beklediği biçim budur. Üretim ortamında bunu koruyun.

Yerel ortamda insanlar için okunabilir çıktı almak amacıyla `prettyPrint`
(veya `pretty` takma adını ya da `logger.prettyPrint` ConfigService anahtarını)
ayarlayın. Loglayıcı bu durumda stdout hedefi olarak — tanımlı bir bağımlılık olan —
[`pino-pretty`](https://github.com/pinojs/pino-pretty) paketini kullanır ve
renklendirilmiş, insan tarafından okunabilir satırlar üretir. pino-pretty doğrudan fd 1'e yazar:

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

`LoggerService`, okunabilir çıktıyı (`prettyDecision()`) **yalnızca stdout
bir TTY olduğunda (`process.stdout.isTTY === true`)** ve `prettyPrint === true`,
`pretty === true` veya `environment === 'development'` koşullarından biri
sağlandığında (her iki bayrak da `false` olarak ayarlanmamışken) seçer. Stdout
bir TTY **olmadığında** (pipe'lar, arka plan servisleri, TTY olmayan Docker
konteynerleri), `LoggerService` okunabilir çıktıyı her zaman reddeder ve
yapılandırılmış JSON biçimini korur (okunabilir çıktı açıkça istenmişse tek
seferlik bir bildirim loglar). Okunabilir zaman damgaları UTC kullanır
(`translateTime: 'UTC:yyyy-mm-dd HH:MM:ss.l'`). Log toplayıcıların her satırı
ayrıştırabilmesi için üretimde okunabilir çıktıyı kapalı tutun.

İsterseniz JSON çıktısını harici olarak `pino-pretty` üzerinden yine
geçirebilirsiniz (`node dist/main.js | npx pino-pretty`), çünkü loglayıcının
JSON çıktısı `pino-pretty` ile uyumludur.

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

`@Logger(name?)`, ilk özellik erişiminde kapsayıcı (container) geri referansı
üzerinden `LOGGER_SERVICE_TOKEN` değerini **tembel (lazy)** olarak çözümler ve
`name || this.constructor.name` ile bağlar. Özellik, kapsayıcı örneğe bağlanmadan
*önce* constructor içinde okunursa önbelleğe alınmayan bir null loglayıcı döndürür
(kurulum sonrası sonraki okumalar gerçek alt loglayıcıyı çözümler ve önbelleğe alır).

## İzleme (tracing) ile entegrasyon {#integration-with-tracing}

Aktif bir izleme bağlamı (trace context) varsa, aynı asenkron kapsamdaki
her log satırı `traceId` ve `spanId` taşıyabilir. Bunu `currentTrace()`
çağrısını okuyan bir `ILogProcessor` aracılığıyla bağlayın:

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

Log toplayıcınızda servisler arası logları `traceId` üzerinden ilişkilendirin.

## Yardımcılar {#helpers}

- `createNullLogger()` — her şeyi yok sayan bir `ILogger` döndürür.
  Testlerde kullanışlıdır.
- `isLogger(value)` — tür koruyucu (type guard).

## Token'lar {#tokens}

| Token                          | Amaç                                 |
| ------------------------------ | ------------------------------------ |
| `LOGGER_TOKEN`                 | Varsayılan `ILogger`                 |
| `LOGGER_SERVICE_TOKEN`         | `LoggerService` sarmalayıcısı        |
| `LOGGER_OPTIONS_TOKEN`         | Çözümlenmiş seçenek paketi           |
| `LOGGER_TRANSPORTS_TOKEN`      | Kayıtlı taşıyıcılar                  |
| `LOGGER_PROCESSORS_TOKEN`      | Kayıtlı işleyiciler                  |

## Devamını okuyun {#read-on}

- [Taşıyıcılar](./transports.md) — takılabilir hedefler.
- [İşleyiciler](./processors.md) — dönüştürme / filtreleme ardışık düzeni.
- [Alt Loglayıcılar](./child-loggers.md) — bağlı bağlam.

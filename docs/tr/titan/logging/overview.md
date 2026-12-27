---
sidebar_position: 1
id: "tr/titan/logging/overview"
slug: "/tr/docs/titan/logging/overview"
title: "Günlükleme"
description: "Alt günlükleyiciler, aktarıcılar ve işleyicilerle pino tabanlı yapılandırılmış günlükleme."
locale: "tr"
canonicalId: "titan/logging/overview"
canonicalSha256: "5fa5c172ad32410a"
---

# Günlükleme {#logging}

`LoggerModule`, her Titan uygulamasıyla birlikte otomatik olarak yüklenen iki çekirdek modülden biridir (diğeri `ConfigModule`'dür). Kendi modülünüzü sağlamanız gerekiyorsa `disableCoreModules: true` ile devre dışı bırakın.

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
> `trace`, `debug`, `info`, `warn`, `error`, `fatal`. `LogLevel`,
> `'fatal' | 'error' | 'warn' | 'info' | 'debug' | 'trace' | 'silent'` şeklindedir.

> **Önce nesne imzaları.** Pino v9 ile uyumlu olarak yapılandırılmış
> veriyi **önce**, ardından mesajı geçirin: `logger.info({ userId }, 'login')`.
> Yalnızca düz metin dizesiyle yapılan bir çağrı da çalışır: `logger.info('login')`.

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

## Neden yapılandırılmış bir günlükleyici {#why-a-structured-logger}

Üç neden:

1. **Aranabilirlik.** Bir günlük satırı, adlandırılmış alanlara sahip
   bir JSON nesnesidir. `level=error service=users method=findById userId=u_42`
   sorgulanabilir; serbest metin bir dize ise sorgulanamaz.
2. **Bağlam yayılımı.** Bir alt günlükleyici, üst günlükleyicisinin
   bağlamını devralır. İstek kapsamlı bir günlükleyici, her günlüğü
   otomatik olarak iz kimliği, kullanıcı kimliği ve çağrı kimliği ile etiketler.
3. **Performans.** Pino eşzamansızdır ve sıcak yolda (hot path) JSON
   serileştirmesinden kaçınır.

## Seviyeyi ayarlama {#setting-the-level}

```typescript
LoggerModule.forRoot({
  level: process.env.LOG_LEVEL ?? 'info',
})
```

Alt günlükleyiciler aracılığıyla bağlam başına seviye geçersiz kılmaları (`child`,
pino üzerinde `level` içeren bir seçenek nesnesi kabul eder).

## Çıktı biçimi (JSON veya geliştirmede okunaklı biçim) {#output-format-json-or-pretty-in-dev}

Varsayılan olarak günlükleyici, her satırda bir kayıt olacak şekilde **yapılandırılmış JSON** yazar —
günlük ileticilerinin (Loki, ELK, Datadog) beklediği biçim budur. Üretim ortamında bunu koruyun.

Yerel ortamda insan tarafından kolayca okunabilen bir çıktı için `prettyPrint` (veya `pretty`
takma adını ya da `logger.prettyPrint` ConfigService anahtarını) ayarlayın. Günlükleyici bu durumda
stdout hedefi olarak — tanımlı bir bağımlılık olan — [`pino-pretty`](https://github.com/pinojs/pino-pretty)
paketini kullanır ve renklendirilmiş, insan tarafından okunabilir satırlar üretir. pino-pretty doğrudan fd 1'e yazar:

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

`LoggerService`, `prettyPrint === true` olduğunda, `pretty` takma adı true
olduğunda veya ortam `development` olup her iki bayrak da açıkça `false` olarak
ayarlanmadığında okunaklı (pretty) çıktıyı seçer; aksi halde yapılandırılmış
JSON'da kalır (`LoggerService.initialize`'ın `prettyPrint` dalı,
`packages/titan/src/modules/logger/logger.service.ts`).
Günlük ileticilerinin her satırı ayrıştırabilmesi için üretimde bunu kapalı (JSON) bırakın.

Tercih ederseniz günlükleyicinin ürettiği JSON `pino-pretty` ile uyumlu olduğundan,
JSON çıktısını harici olarak `pino-pretty` üzerinden yönlendirmeye devam
edebilirsiniz (`node dist/main.js | npx pino-pretty`).

## Dekoratörler {#decorators}

```typescript
import { Logger, Log, Monitor } from '@omnitron-dev/titan/module/logger';

@Service({ name: 'users' })
class UsersService {
  @Logger() private readonly logger!: ILogger;          // property injection

  @Public()
  @Log()                                                 // auto-log entry/exit
  async findById(id: string) { /* … */ }

  @Public()
  @Monitor()                                             // track performance
  async heavyMethod(input: Input) { /* … */ }
}
```

## İzleme ile entegrasyon {#integration-with-tracing}

Bir izleme bağlamı etkinse, aynı eşzamansız kapsamdaki her günlük satırı
`traceId` ve `spanId` taşıyabilir. Bunu `currentTrace()` okuyan bir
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

Günlük toplayıcınızda servisler arasındaki günlükleri `traceId` üzerinden ilişkilendirin.

## Yardımcılar {#helpers}

- `createNullLogger()` — her şeyi yok sayan bir `ILogger` döndürür.
  Testlerde kullanışlıdır.
- `isLogger(value)` — tür koruması.

## Belirteçler {#tokens}

| Belirteç                       | Amaç                                 |
| ------------------------------ | ------------------------------------ |
| `LOGGER_TOKEN`                 | Varsayılan `ILogger`                 |
| `LOGGER_SERVICE_TOKEN`         | `LoggerService` sarmalayıcısı        |
| `LOGGER_OPTIONS_TOKEN`         | Çözümlenmiş seçenek paketi           |
| `LOGGER_TRANSPORTS_TOKEN`      | Kayıtlı aktarıcılar                  |
| `LOGGER_PROCESSORS_TOKEN`      | Kayıtlı işleyiciler                  |

## Devamını okuyun {#read-on}

- [Aktarıcılar](./transports.md) — takılabilir hedefler.
- [İşleyiciler](./processors.md) — dönüştürme / filtreleme ardışık düzeni.
- [Alt Günlükleyiciler](./child-loggers.md) — bağlı bağlam.

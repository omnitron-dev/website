---
sidebar_position: 1
id: "id/titan/logging/overview"
slug: "/id/docs/titan/logging/overview"
title: "Pencatatan Log"
description: "Pencatatan log terstruktur berbasis pino dengan child logger, transport, dan prosesor."
locale: "id"
canonicalId: "titan/logging/overview"
canonicalSha256: "5fa5c172ad32410a"
---

# Pencatatan Log {#logging}

`LoggerModule` adalah salah satu dari dua modul inti yang dimuat secara otomatis bersama setiap aplikasi Titan (modul lainnya adalah `ConfigModule`). Nonaktifkan dengan `disableCoreModules: true` jika Anda perlu menyediakan modul milik Anda sendiri.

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

## Antarmuka `ILogger` {#the-ilogger-interface}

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

> **Enam level.** `ILogger` mengekspos seluruh himpunan Pino —
> `trace`, `debug`, `info`, `warn`, `error`, `fatal`. `LogLevel` adalah
> `'fatal' | 'error' | 'warn' | 'info' | 'debug' | 'trace' | 'silent'`.

> **Signature berorientasi objek terlebih dahulu.** Mengikuti Pino v9, teruskan
> data terstruktur **terlebih dahulu**, lalu pesannya: `logger.info({ userId }, 'login')`.
> Pemanggilan dengan string saja juga dapat digunakan: `logger.info('login')`.

## Penggunaan minimal {#the-minimal-usage}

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

Output (JSON, dengan pemformatan pino):

```json
{"level":"info","time":"2026-05-15T20:00:00.000Z","service":"users","msg":"findById","id":"u_42"}
```

## Mengapa menggunakan logger terstruktur {#why-a-structured-logger}

Tiga alasan:

1. **Kemudahan pencarian.** Satu baris log adalah objek JSON dengan field
   bernama. `level=error service=users method=findById userId=u_42`
   dapat dikueri; string teks bebas tidak.
2. **Propagasi konteks.** Child logger mewarisi konteks
   induknya. Logger dengan cakupan permintaan (request-scoped) secara otomatis menandai setiap log
   dengan trace ID, user ID, dan call ID.
3. **Performa.** Pino bersifat asinkron dan menghindari serialisasi JSON
   di hot path.

## Mengatur level {#setting-the-level}

```typescript
LoggerModule.forRoot({
  level: process.env.LOG_LEVEL ?? 'info',
})
```

Penimpaan level per konteks dilakukan melalui child logger (`child` menerima
objek opsi yang menyertakan `level` pada pino).

## Format output (JSON, atau pretty saat pengembangan) {#output-format-json-or-pretty-in-dev}

Secara default logger menulis **JSON terstruktur**, satu catatan per baris —
format yang diharapkan oleh log shipper (Loki, ELK, Datadog). Pertahankan pengaturan ini di produksi.

Untuk output lokal yang ramah pembaca, atur `prettyPrint` (atau alias
`pretty`, atau kunci ConfigService `logger.prettyPrint`). Logger kemudian
menggunakan [`pino-pretty`](https://github.com/pinojs/pino-pretty) — sebuah dependensi
terdeklarasi — sebagai tujuan stdout-nya, menghasilkan baris berwarna yang
mudah dibaca manusia. pino-pretty menulis langsung ke fd 1:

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

`LoggerService` memilih output pretty saat `prettyPrint === true`, saat
alias `pretty` bernilai true, atau saat lingkungan adalah `development` dan
tidak satu pun flag bernilai `false` secara eksplisit; jika tidak, ia tetap menggunakan
JSON terstruktur (cabang `prettyPrint` dari `LoggerService.initialize`,
`packages/titan/src/modules/logger/logger.service.ts`).
Biarkan nonaktif (JSON) untuk produksi agar log shipper dapat mem-parse setiap baris.

Anda tetap dapat menyalurkan (pipe) output JSON melalui `pino-pretty` secara eksternal jika
diinginkan (`node dist/main.js | npx pino-pretty`), karena JSON dari logger ini
kompatibel dengan `pino-pretty`.

## Dekorator {#decorators}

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

## Integrasi dengan tracing {#integration-with-tracing}

Jika konteks trace sedang aktif, setiap baris log dalam cakupan asinkron
yang sama dapat membawa `traceId` dan `spanId`. Hubungkan hal ini melalui
`ILogProcessor` yang membaca `currentTrace()`:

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

Korelasikan log lintas layanan berdasarkan `traceId` di agregator log Anda.

## Helper {#helpers}

- `createNullLogger()` — mengembalikan `ILogger` yang membuang
  semua log. Berguna dalam pengujian.
- `isLogger(value)` — type guard.

## Token {#tokens}

| Token                          | Tujuan                               |
| ------------------------------ | ------------------------------------ |
| `LOGGER_TOKEN`                 | `ILogger` default                    |
| `LOGGER_SERVICE_TOKEN`         | Pembungkus `LoggerService`           |
| `LOGGER_OPTIONS_TOKEN`         | Bundel opsi yang telah diresolusi    |
| `LOGGER_TRANSPORTS_TOKEN`      | Transport yang terdaftar             |
| `LOGGER_PROCESSORS_TOKEN`      | Prosesor yang terdaftar              |

## Bacaan lanjutan {#read-on}

- [Transport](./transports.md) — tujuan yang dapat dipasang secara modular.
- [Prosesor](./processors.md) — pipeline transformasi / filter.
- [Child Logger](./child-loggers.md) — konteks terikat.

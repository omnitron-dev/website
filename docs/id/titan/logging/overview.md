---
sidebar_position: 1
id: "id/titan/logging/overview"
slug: "/id/docs/titan/logging/overview"
title: "Pencatatan Log"
description: "Pencatatan log terstruktur berbasis pino dengan child logger, transport, dan processor."
locale: "id"
canonicalId: "titan/logging/overview"
canonicalSha256: "2f59ffee5f8c6920"
---

# Pencatatan Log {#logging}

`LoggerModule` adalah salah satu layanan inti yang dimuat secara otomatis bersama setiap
aplikasi Titan (bersamaan dengan `ConfigModule` dan singleton `Netron` `NETRON_TOKEN`).
Nonaktifkan dengan `disableCoreModules: true` jika Anda perlu menyediakan implementasi sendiri.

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

> **Enam level.** `ILogger` mengekspos seluruh rangkaian level Pino —
> `trace`, `debug`, `info`, `warn`, `error`, `fatal`. `LogLevel` adalah
> `'fatal' | 'error' | 'warn' | 'info' | 'debug' | 'trace' | 'silent'`.

> **Signature dengan objek terlebih dahulu.** Mengikuti Pino v9, berikan data
> terstruktur **terlebih dahulu**, baru kemudian pesannya: `logger.info({ userId }, 'login')`.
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

1. **Kemudahan pencarian.** Satu baris log merupakan objek JSON dengan field
   bernama. `level=error service=users method=findById userId=u_42`
   dapat di-query; string teks bebas tidak.
2. **Propagasi konteks.** Child logger mewarisi konteks dari
   induknya. Logger dengan cakupan request secara otomatis menandai setiap log
   dengan trace ID, user ID, dan call ID.
3. **Performa.** Pino bersifat asinkron dan menghindari serialisasi
   JSON pada jalur panas (*hot path*).

## Mengatur level {#setting-the-level}

```typescript
LoggerModule.forRoot({
  level: process.env.LOG_LEVEL ?? 'info',
})
```

Pengaturan ulang level per konteks dilakukan melalui child logger — `ILogger.child(bindings)`
menerima satu objek bindings, lalu panggil `child.setLevel('debug')` pada
child logger yang dikembalikan.

## Format output (JSON, atau pretty di dev) {#output-format-json-or-pretty-in-dev}

Secara bawaan, logger menulis **JSON terstruktur**, satu catatan per baris —
format yang diharapkan oleh log shipper (Loki, ELK, Datadog). Pertahankan pengaturan ini di lingkungan produksi.

Untuk output lokal yang mudah dibaca manusia, atur `prettyPrint: true` di
`LoggerModule.forRoot(...)` (atau kunci `ConfigService` `logger.prettyPrint` /
`logger.pretty`). Logger kemudian
menggunakan [`pino-pretty`](https://github.com/pinojs/pino-pretty) — sebuah dependensi yang telah
dideklarasikan — sebagai tujuan stdout-nya, menghasilkan baris yang berwarna dan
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

`LoggerService` memilih output pretty (`prettyDecision()`) **hanya ketika stdout
merupakan TTY (`process.stdout.isTTY === true`)** dan salah satu dari `prettyPrint === true`,
`pretty === true`, atau `environment === 'development'` terpenuhi (tanpa satu pun flag bernilai
`false`). Ketika stdout **bukan** TTY (pipe, daemon, atau kontainer Docker
tanpa TTY), `LoggerService` selalu menolak output pretty dan tetap menggunakan
JSON terstruktur (sambil mencatat pemberitahuan satu kali jika output pretty diminta secara
eksplisit). Stempel waktu pretty menggunakan UTC (`translateTime: 'UTC:yyyy-mm-dd HH:MM:ss.l'`).
Nonaktifkan output pretty di produksi agar log shipper dapat mengurai setiap baris log.

Anda tetap dapat menyalurkan output JSON melalui `pino-pretty` secara eksternal jika
diinginkan (`node dist/main.js | npx pino-pretty`), karena JSON dari logger ini
kompatibel dengan `pino-pretty`.

## Dekorator {#decorators}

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

`@Logger(name?)` melakukan resolusi `LOGGER_SERVICE_TOKEN` secara **lazy** melalui referensi balik
container saat properti diakses pertama kali dan mengikat `name || this.constructor.name`.
Jika properti dibaca di dalam konstruktor *sebelum* container terpasang
ke instance, dekorator ini mengembalikan null logger yang tidak di-cache (pembacaan berikutnya setelah
konstruksi akan me-resolve dan menyimpan cache child logger yang sebenarnya).

## Integrasi dengan tracing {#integration-with-tracing}

Jika konteks trace sedang aktif, setiap baris log dalam cakupan asinkron
yang sama dapat menyertakan `traceId` dan `spanId`. Hubungkan hal ini melalui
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

| Token                          | Kegunaan                             |
| ------------------------------ | ------------------------------------ |
| `LOGGER_TOKEN`                 | `ILogger` bawaan                     |
| `LOGGER_SERVICE_TOKEN`         | Wrapper `LoggerService`              |
| `LOGGER_OPTIONS_TOKEN`         | Bundel opsi yang telah di-resolve    |
| `LOGGER_TRANSPORTS_TOKEN`      | Transport yang terdaftar             |
| `LOGGER_PROCESSORS_TOKEN`      | Processor yang terdaftar             |

## Bacaan lanjutan {#read-on}

- [Transports](./transports.md) — tujuan log yang dapat dipasang-lepas (*pluggable*).
- [Processors](./processors.md) — pipeline transformasi / penyaringan.
- [Child Loggers](./child-loggers.md) — konteks yang terikat.

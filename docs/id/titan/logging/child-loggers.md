---
sidebar_position: 4
id: "id/titan/logging/child-loggers"
slug: "/id/docs/titan/logging/child-loggers"
title: "Child Logger"
description: "Mengikat konteks ke instance logger — layanan, permintaan, jejak."
locale: "id"
canonicalId: "titan/logging/child-loggers"
canonicalSha256: "067bdcc641444399"
---

# Child Logger {#child-loggers}

Child logger adalah logger dengan konteks tambahan yang terikat padanya.
Setiap baris log yang ditulis melalui child secara otomatis membawa field
yang terikat tersebut.

Ini adalah cara yang tepat untuk menambahkan field per panggilan atau per
permintaan tanpa mengulanginya di setiap titik pemanggilan.

## Membuat child {#creating-a-child}

```typescript
const child = this.logger.child({ requestId: 'r_42', userId: 'u_91' });

child.info('processing');
// → {"level":"info","requestId":"r_42","userId":"u_91","msg":"processing", …}

// Object-first when you have per-call fields:
child.error({ reason: 'db timeout' }, 'oops');
// → {"level":"error","requestId":"r_42","userId":"u_91","reason":"db timeout","msg":"oops", …}
```

Child tersebut membawa field yang terikat selamanya. Teruskan ke helper,
ke layanan lain, ke handler antrean — setiap baris log melaluinya memiliki
konteks yang sama.

## Pengikatan per layanan {#per-service-binding-automatic}

Suntikkan `ILogger` melalui `LOGGER_TOKEN` (bukan `LoggerService`, yang merupakan
factory `ILoggerModule` yang mengekspos `create`, `child`, `setLevel`, dan
`logger`) dan ikat child layanan sekali di konstruktor Anda — tidak ada
pengikatan nama kelas secara otomatis:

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

## Pengikatan per panggilan melalui konteks pemanggilan dan jejak {#per-call-binding-via-context}

Di dalam handler `@Public()` Netron mana pun, baca konteks panggilan aktif dari
`getCurrentInvocationContext()` (`@omnitron-dev/titan/netron`) dan span aktif
dari `currentTrace()` (`@omnitron-dev/titan/tracing`) untuk membuat child
logger per permintaan:

| Field           | Sumber                                  |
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

## Melintasi batas asinkron {#across-async-boundaries}

Child logger melintasi batas asinkron latar belakang dengan *meneruskan referensinya*.
Jika Anda menjalankan tugas latar belakang di luar siklus hidup permintaan,
tangkap child yang terikat dan teruskan ke dalamnya:

```typescript
const log = this.requestLogger();
void this.warmCache(id, log);
```

Untuk rantai panggilan yang tampak sinkron dalam satu permintaan,
`currentTrace()` dan `getCurrentInvocationContext()` merambat secara otomatis
melalui `AsyncLocalStorage`.

## Jangan melakukan logging dengan root logger yang tidak terikat {#dont-pass-the-parent-logger}

Kesalahan umum adalah melakukan logging langsung pada root `ILogger` tanpa
mengikat field layanan atau permintaan — entri yang dihasilkan tidak membawa
`service`, `requestId`, atau `userId`, sehingga memperlambat triase insiden.
Ikat child layanan di konstruktor dan turunkan child permintaan melalui
`getCurrentInvocationContext()` dan `currentTrace()` di titik masuk.

## Performa {#performance}

Membuat child sangat ringan (ini adalah salinan dangkal dari field terikat milik
induknya). Melakukan logging melalui child memiliki biaya yang sama dengan
melakukan logging melalui induknya.

Pola umum dalam loop yang ketat:

```typescript
// Bind once outside the loop.
const itemLogger = log.child({ batch: 'b_42' });

for (const item of items) {
  itemLogger.debug({ id: item.id }, 'processing item');
}
```

Child dibuat sekali; setiap log berbiaya normal.

## Anti-pola {#anti-patterns}

- **Membuat ulang child statis yang sama pada setiap panggilan.** Ikat
  `this.log = logger.child({ service: 'X' })` sekali di konstruktor daripada
  membangunnya kembali per pemanggilan metode.
- **Mengubah field terikat setelah pengikatan.** Field milik child logger
  dibekukan saat pembuatan. Untuk mengubah konteks, buat child baru.
- **Melakukan logging melalui `console.log`.** Melewati framework — tanpa
  konteks, tanpa level, tanpa perutean transport. Selalu gunakan logger yang
  disuntikkan.

→ Kembali ke [Ikhtisar Logging](./overview.md).

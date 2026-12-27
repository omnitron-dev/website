---
sidebar_position: 4
id: "id/titan/logging/child-loggers"
slug: "/id/docs/titan/logging/child-loggers"
title: "Logger Turunan"
description: "Mengikat konteks ke instance logger — layanan, permintaan, trace."
locale: "id"
canonicalId: "titan/logging/child-loggers"
canonicalSha256: "eeb70c0f00aab10e"
---

# Logger Turunan {#child-loggers}

Logger turunan (*child logger*) adalah logger dengan konteks tambahan yang terikat padanya. Setiap baris log yang ditulis melalui logger turunan secara otomatis membawa field yang telah diikat tersebut.

Ini adalah cara yang tepat untuk menambahkan field per panggilan atau per permintaan tanpa harus mengulanginya di setiap lokasi pemanggilan.

## Membuat logger turunan {#creating-a-child}

```typescript
const child = this.logger.child({ requestId: 'r_42', userId: 'u_91' });

child.info('processing');
// → {"level":"info","requestId":"r_42","userId":"u_91","msg":"processing", …}

// Object-first when you have per-call fields:
child.error({ reason: 'db timeout' }, 'oops');
// → {"level":"error","requestId":"r_42","userId":"u_91","reason":"db timeout","msg":"oops", …}
```

Logger turunan membawa field yang terikat tersebut selamanya. Teruskan ke fungsi pembantu (*helper*), ke layanan lain, atau ke penangan antrean (*queue handler*) — setiap baris log melaluinya akan memiliki konteks yang sama.

## Pengikatan per layanan (otomatis) {#per-service-binding-automatic}

Setiap `LoggerService` yang disuntikkan (*injected*) ke dalam kelas `@Service` secara otomatis merupakan logger turunan yang terikat pada `service: <ClassName>`:

```typescript
@Service('users@1.0.0')
class UsersService {
  constructor(private readonly logger: LoggerService) {}
  // logger.info('hello') → {"service":"UsersService","msg":"hello"}
}
```

Anda tidak perlu mengaturnya; framework akan menghubungkannya secara otomatis.

## Pengikatan per panggilan melalui konteks {#per-call-binding-via-context}

Untuk panggilan Netron, logger dengan cakupan permintaan (*request-scoped*) tersedia di dalam `NetronContext`. Logger tersebut sudah terikat pada:

| Field           | Sumber                                         |
| --------------- | ---------------------------------------------- |
| `service`       | Pengidentifikasi layanan                       |
| `method`        | Metode yang sedang dipanggil                   |
| `traceId`       | Konteks trace                                  |
| `spanId`        | Konteks trace                                  |
| `requestId`     | Dihasilkan per panggilan                       |
| `userId`        | Konteks autentikasi (jika terautentikasi)      |

Gunakan melalui `@Context()`:

```typescript
@Public()
async findById(id: string, @Context() ctx: NetronContext) {
  ctx.logger.debug({ id }, 'looking up user');
  return this.repo.findById(id);
}
```

Setiap baris log dari metode ini membawa konteks permintaan — tanpa perlu meneruskannya secara manual.

## Melintasi batas asinkron {#across-async-boundaries}

Logger turunan melintasi batas asinkron dengan *meneruskan referensinya*. Logger ini tidak menyebar melalui `AsyncLocalStorage` secara otomatis (tidak seperti konteks trace). Jika Anda menjalankan tugas latar belakang (*background task*), teruskan logger tersebut:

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

Untuk penyebaran melalui rantai pemanggilan yang dalam ketika meneruskan logger terasa merepotkan, gunakan integrasi trace — baris log akan secara otomatis membawa `traceId` dan `spanId` dari konteks trace yang aktif.

## Jangan meneruskan logger induk {#dont-pass-the-parent-logger}

Kesalahan yang umum terjadi:

```typescript
// Wrong — uses the unbound parent.
@Public()
async findById(id: string) {
  this.logger.info({ id }, 'looking up');   // no requestId, no traceId
}
```

Suntikkan `@Context()` dan gunakan `ctx.logger` sebagai gantinya. `this.logger` induk tidak memiliki konteks per panggilan.

## Performa {#performance}

Membuat logger turunan itu ringan (ini merupakan salinan dangkal/*shallow clone* dari field yang terikat pada induknya). Mencatat log melalui logger turunan memiliki biaya yang sama dengan mencatat log melalui induknya.

Pola umum dalam loop yang ketat (*tight loop*):

```typescript
// Bind once outside the loop.
const itemLogger = ctx.logger.child({ batch: 'b_42' });

for (const item of items) {
  itemLogger.debug({ id: item.id }, 'processing item');
}
```

Logger turunan dibuat sekali; setiap pencatatan log memiliki biaya normal.

## Anti-pola {#anti-patterns}

- **Membuat ulang logger turunan yang sama di setiap panggilan.** Jika Anda mendapati diri Anda menulis `this.logger.child({ service: 'X' })` di mana-mana, itulah yang sudah disediakan oleh `@Context()`.
- **Mengubah field yang terikat setelah pengikatan.** Field pada logger turunan dibekukan (*frozen*) saat pembuatan. Untuk mengubah konteks, buatlah logger turunan baru.
- **Mencatat log melalui `console.log`.** Cara ini melewati framework — tanpa konteks, tanpa level, tanpa perutean transport. Selalu gunakan logger yang disuntikkan.

→ Kembali ke [Ringkasan Logging](./overview.md).

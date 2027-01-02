---
sidebar_position: 1
id: "tr/titan/errors/overview"
slug: "/tr/docs/titan/errors/overview"
title: "Hatalar"
description: "TitanError, HTTP durum kodları ve ErrorCode tabanlı fabrika işlevleri üzerine kurulu tipli hata sistemi."
locale: "tr"
canonicalId: "titan/errors/overview"
canonicalSha256: "879aeec551b16d33"
---

# Hatalar {#errors}

Titan'da hatalar **değerlerdir** — bir kod, HTTP tarzı bir durum, bir ileti ve yapılandırılmış bir `details` nesnesi taşıyan `TitanError` (veya daraltılmış alt sınıflarından biri) örnekleridir. Netron üzerinden kimliklerini koruyarak serileştirilirler.

Bu sayfa giriş noktasıdır. Ayrıntılar için:

- [Hiyerarşi](./hierarchy.md) — her hata sınıfı.
- [Fabrikalar](./factories.md) — `Errors`, `NetronErrors`, `HttpErrors`, `AuthErrors` ad alanları.
- [Sınıflandırma](./classification.md) — telemetri ve dayanıklılık için hataların bölümlendirilmesi.

## Temel sınıf — `TitanError` {#the-base-class--titanerror}

```typescript
class TitanError extends Error {
  readonly code:        ErrorCode | number;
  readonly category:    ErrorCategory;
  readonly httpStatus:  number;
  readonly details:     Record<string, any>;
  readonly context:     ErrorContext;
  readonly timestamp:   number;
  readonly requestId?:     string;
  readonly correlationId?: string;
  readonly spanId?:     string;
  readonly traceId?:    string;
  // …plus isRetryable() / getRetryStrategy() / withContext() /
  //    withDetails() / toJSON() helpers
}
```

Yerel `Error` sınıfından miras almasının üç nedeni vardır:

- `instanceof Error`, üçüncü taraf araçların sorunsuz çalışmasını sağlar.
- `stack` özelliği korunur.
- Modern Node'daki asenkron yığın izleri doğal olarak eklenir.

Hiçbir fabrika uygun olmadığında doğrudan oluşturulur:

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

throw new TitanError({
  code:    ErrorCode.CONFLICT,
  message: 'Cannot delete user with active orders',
  details: { userId, orderCount: 5 },
});
```

## `ErrorCode` — evrensel sözlük {#errorcode--the-universal-vocabulary}

`ErrorCode`, çerçevenin hataları sınıflandırmak için kullandığı numaralandırmadır (enum). Her kod şunlarla eşleşir:

- Bir HTTP durumu (400, 401, 404, 422, 429, 500, 503, …).
- Bir `ErrorCategory` (istemci hatası, sunucu hatası veya geçici hata).
- Varsayılan bir ileti.
- Bir yeniden deneme politikası ipucu.

```typescript
import { ErrorCode } from '@omnitron-dev/titan/errors';

ErrorCode.BAD_REQUEST          // 400
ErrorCode.UNAUTHORIZED         // 401
ErrorCode.FORBIDDEN            // 403
ErrorCode.NOT_FOUND            // 404
ErrorCode.CONFLICT             // 409
ErrorCode.VALIDATION_ERROR     // 422
ErrorCode.RATE_LIMITED         // 429
ErrorCode.INTERNAL_ERROR       // 500
ErrorCode.SERVICE_UNAVAILABLE  // 503
// …more
```

## Doğru hatayı fırlatma {#throwing-the-right-error}

Hata fırlatmanın deyimsel yolu, uygun şekilde tiplenmiş bir `TitanError` üreten kısa fabrika yöntemleri sunan `Errors` ad alanını kullanmaktır:

```typescript
import { Errors } from '@omnitron-dev/titan/errors';

@Public()
async findById(id: string) {
  const user = await this.repo.findById(id);
  if (!user) throw Errors.notFound('user', id);
  return user;
}

@Public()
async create(input: CreateInput) {
  if (await this.repo.findByEmail(input.email)) {
    throw Errors.alreadyExists('user', input.email);
  }
  return this.repo.create(input);
}
```

`Errors` ad alanı yaygın durumların her biri için yöntemler içerir:

| Fabrika                              | Durum | Kod                   |
| ------------------------------------ | ----- | --------------------- |
| `Errors.badRequest(msg, …)`          | 400   | `BAD_REQUEST`         |
| `Errors.unauthorized(...)`           | 401   | `UNAUTHORIZED`        |
| `Errors.forbidden(...)`              | 403   | `FORBIDDEN`           |
| `Errors.notFound(resource, id?)`     | 404   | `NOT_FOUND`           |
| `Errors.conflict(msg, …)`            | 409   | `CONFLICT`            |
| `Errors.alreadyExists(resource, id?)`| 409   | `CONFLICT`            |
| `Errors.validation(fields, opts?)`   | 422   | `VALIDATION_ERROR`    |
| `Errors.tooManyRequests(retryAfter?)`| 429   | `TOO_MANY_REQUESTS`   |
| `Errors.internal(msg, ...)`          | 500   | `INTERNAL_ERROR`      |
| `Errors.unavailable(...)`            | 503   | `SERVICE_UNAVAILABLE` |

Diğer ad alanları:

- **`NetronErrors`** — aktarım katmanına özgü (`serviceNotFound`, `methodNotFound`, `connectionFailed`, `rpcTimeout`, …).
- **`HttpErrors`** — özellikle bir `HttpError` alt sınıfı istediğinizde.
- **`AuthErrors`** — `AuthError` ve `PermissionError` alt sınıfları için (`RateLimitError` için `Errors.tooManyRequests` / `HttpErrors.tooManyRequests` kullanın).

Tüm yüzey için bkz. [Fabrikalar](./factories.md).

## HTTP durum kodu evrenseldir {#the-http-status-code-is-universal}

Durum kodları her aktarım katmanı ile her çerçeve arasındaki köprüdür. WebSocket üzerinden hizmet verseniz bile, istemcinin (veya herhangi bir ara yazılımın) buna göre yönlendirme yapabilmesi için hatanız HTTP tarzı bir durum kodu taşır.

## İstemci tarafında {#on-the-client}

Netron, ağ üzerinden hata `code`, `httpStatus`, `message` ve `details` bilgilerini korur. Uzak istemciler bu yükün korunduğu bir `TitanError` alır (ikili aktarım katmanları ve `@omnitron-dev/netron-browser` genelinde ağ üzerinden seri durumdan çıkarılan hatalar `TitanError` olarak gelir; yalnızca Node HTTP'nin `parseHttpError` işlevi ek olarak `401` için `AuthError` ve `429` için `RateLimitError` yeniden oluşturur — `PermissionError`, `DomainError` ve `AggregateError` uzak istemcilerde hiçbir zaman alt sınıf olarak yeniden oluşturulmaz):

```typescript
import { TitanError, ErrorCode, getDomainCode } from '@omnitron-dev/titan/errors';

try {
  await users.findById('missing');
} catch (e) {
  if (e instanceof TitanError && e.code === ErrorCode.NOT_FOUND) {
    // e.details.resource === 'user', e.details.id === 'missing'
  }
}
```

Uzak istemcilerde her zaman `e instanceof TitanError` ile birlikte `e.code` (veya alana özgü kodlar için `getDomainCode(e)`) üzerinden ayrım yapın. Daha dar alt sınıf `instanceof` kontrollerini (`AuthError`, `PermissionError`, `RateLimitError`, `AggregateError`, `DomainError`) süreç içi yakalamalara (veya Node HTTP `401` / `429` durumlarına) saklayın — bkz. [Hiyerarşi](./hierarchy.md).

## Dahili hatalar ve alan hataları {#internal-vs-domain-errors}

Çerçevenin ayırt ettiği iki kategori vardır:

- **Alan hataları (Domain errors)** — iş mantığınızdan fırlatılan `TitanError` (veya alt sınıflarının) örnekleri. İstemci tarafından görülebilir. İstemci; kodu, durumu ve ayrıntıları bozulmamış tipli hatayı alır.
- **Yerel / üçüncü taraf hatalar** — `toTitanError(error)` aracılığıyla dönüştürülür:
  - Zod doğrulama hataları yapılandırılmış `issues` ile `400 BAD_REQUEST` olur.
  - PostgreSQL `SQLSTATE` `22xxx` `400` olur ve `23xxx` `409` olur (istemci için güvenli maskelenmiş iletilerle).
  - `.status` / `.statusCode` taşıyan hatalar kendi HTTP durumlarını ve iletilerini korur.
  - Programlama hataları (`TypeError`, `RangeError`, `ReferenceError`, `SyntaxError`), sistem hataları (`errno` / `syscall` / `ERR_*`) ve diğer veritabanı arızaları genel `500 INTERNAL_ERROR` yanıtları olarak maskelenir; böylece iç ayrıntılar ve yığın izleri asla sızdırılmaz.
  - Bu işaretçileri taşımayan düz `new Error('...')` hataları, iletilerini koruyarak `500 INTERNAL_ERROR` olur (bu nedenle düz `Error` iletilerine asla gizli anahtarlar veya dahili dosya yolları yerleştirmeyin).

**İstemci tarafından görülebilir arızalar için her zaman (bir fabrika aracılığıyla) `TitanError` fırlatın.** Düz `throw new Error('user not found')`, çağırana üzerinde işlem yapabileceği hiçbir yapı sunmayan bir 500 hatasına dönüşür.

## Yaşam döngüsü kancalarındaki hatalar {#errors-in-lifecycle-hooks}

Arıza yönetimi aşamaya göre değişir:

- **Eager sağlayıcı `onInit()` / `@PostConstruct`** — `eagerlyInitialize()` sırasında `Application.create()` çağrısını reddeder (`start()` sonunda `container.initialize()` tarafından taranan kalan kancalar başlatmayı durdurmadan hataları günlüğe kaydeder).
- **Modül veya uygulama `onStart`** — başarısız olan modülü/kancayı günlüğe kaydeder, başlatılan modülleri ters sırada geri alır, kapsayıcıyı elden çıkarır ve hatayı `Application.start()` içinden yeniden fırlatır.
- **Uygulama `onStop`** — `app.stop({ force: true })` geçirilmedikçe hatayı yeniden fırlatır.
- **Modül `onStop` ve sağlayıcı `onDestroy`** — kalan kapatma kancalarının çalışmaya devam edebilmesi için zarif kapatma (graceful shutdown) sırasında günlüğe kaydedilir ve yalıtılır (`force: true` olmadan `app.stop({ graceful: false })` modül `onStop` hatalarını yeniden fırlatır).

Modül `onStart` (veya `app.onStart`) içinde yeniden denenebilir durumlar için, kendi yeniden deneme döngünüzle `@omnitron-dev/titan/utils` içindeki `computeBackoff` yardımcısını kullanın. Geçici bir arızanın tüm önyüklemeyi çökertmesine izin vermeyin.

## Yardımcı işlevler {#helper-functions}

- `createError(options)` — `{ code, message, details, ... }` üzerinden bir `TitanError` oluşturur.
- `isErrorCode(error, code)` — `error` nesnesinin `code` taşıyıp taşımadığını kontrol eden düz bir `boolean` döndürür (`error` üzerinde TypeScript tip daraltma koruması yapmaz).
- `ensureError(value)` — fırlatılan herhangi bir değeri bir `TitanError` içine zorlar. Bilinmeyen değerleri yakalayan bağdaştırıcılar için kullanışlıdır.
- `toTitanError(error)` — yerel bir `Error` (veya başka bir hata sınıfı) nesnesini bir `TitanError` nesnesine dönüştürür.
- `assert(condition, errorOrMessage)` — koşul yanlışsa (falsy) bir `TitanError` fırlatır. Değeri tip olarak daraltır.

RPC yanıtları dışında yapılandırılmış, kimlik bilgileri gizlenmiş operasyonel hata raporlaması için `@omnitron-dev/titan/diagnostics`, `DiagnosticEvent` / `DiagnosticSink` sözleşmesinin yanında `describeError`, `redactDiagnosticText` ve `sanitizeDiagnostic` işlevlerini dışa aktarır. Bkz. [Operasyonel tanılama](../../omnitron/diagnostics.md#one-transport-independent-contract).

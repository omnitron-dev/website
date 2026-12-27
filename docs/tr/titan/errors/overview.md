---
sidebar_position: 1
id: "tr/titan/errors/overview"
slug: "/tr/docs/titan/errors/overview"
title: "Hatalar"
description: "TitanError, HTTP durum kodları ve ErrorCode tabanlı fabrikalar üzerine kurulu tiplenmiş bir hata sistemi."
locale: "tr"
canonicalId: "titan/errors/overview"
canonicalSha256: "2eb8ab0a1d2d954c"
---

# Hatalar {#errors}

Titan'da hatalar birer **değerdir** — bir kod, HTTP tarzı bir durum, bir mesaj ve yapılandırılmış bir `details` nesnesi taşıyan `TitanError` (veya dar alt sınıflarından birinin) örnekleridir. Netron üzerinden kimliklerini koruyarak serileştirilirler.

Bu sayfa giriş noktasıdır. Ayrıntılar:

- [Hiyerarşi](./hierarchy.md) — tüm hata sınıfları.
- [Fabrikalar](./factories.md) — `Errors`, `NetronErrors`, `HttpErrors`, `AuthErrors` ad alanları.
- [Sınıflandırma](./classification.md) — telemetri ve dayanıklılık için hataları bölümlendirme.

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

Yerleşik `Error` sınıfından miras almasının üç nedeni:

- `instanceof Error` üçüncü taraf araçlarla uyumluluğu korur.
- `stack` özelliği korunur.
- Modern Node'da asenkron yığın izleri (stack traces) doğal olarak eklenir.

Hiçbir fabrika uygun olmadığında doğrudan oluşturulur:

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

throw new TitanError({
  code:    ErrorCode.CONFLICT,
  message: 'Cannot delete user with active orders',
  details: { userId, orderCount: 5 },
});
```

## `ErrorCode` — evrensel sözcük dağarcığı {#errorcode--the-universal-vocabulary}

`ErrorCode`, çatının hataları sınıflandırmak için kullandığı enum'dır. Her kod şunlarla eşleşir:

- Bir HTTP durum kodu (400, 401, 404, 422, 429, 500, 503, …).
- Bir `ErrorCategory` (istemci hatası, sunucu hatası veya geçici hata).
- Varsayılan bir mesaj.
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

Hata fırlatmanın deyimsel yolu, düzgün tiplenmiş bir `TitanError` üreten kısa fabrika metotları sunan `Errors` ad alanını kullanmaktır:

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

`Errors` ad alanı yaygın durumların her biri için metotlar içerir:

| Fabrika                      | Durum  | Kod                   |
| ---------------------------- | ------ | --------------------- |
| `Errors.badRequest(msg, …)`  | 400    | `BAD_REQUEST`         |
| `Errors.unauthorized(...)`   | 401    | `UNAUTHORIZED`        |
| `Errors.forbidden(...)`      | 403    | `FORBIDDEN`           |
| `Errors.notFound(resource, id?)` | 404 | `NOT_FOUND`          |
| `Errors.conflict(msg, …)`    | 409    | `CONFLICT`            |
| `Errors.alreadyExists(resource, id?)` | 409 | `CONFLICT`       |
| `Errors.validation(fields, opts?)` | 422 | `VALIDATION_ERROR`  |
| `Errors.tooManyRequests(retryAfter?)` | 429 | `TOO_MANY_REQUESTS` |
| `Errors.internal(msg, ...)`  | 500    | `INTERNAL_ERROR`      |
| `Errors.unavailable(...)`    | 503    | `SERVICE_UNAVAILABLE` |

Diğer ad alanları:

- **`NetronErrors`** — taşıma katmanına özgü (`serviceNotFound`, `methodNotFound`, `connectionFailed`, `rpcTimeout`, …).
- **`HttpErrors`** — özellikle bir `HttpError` alt sınıfı istediğinizde.
- **`AuthErrors`** — `AuthError` / `PermissionError` / `RateLimitError` alt sınıfları için.

Tüm yüzey için [Fabrikalar](./factories.md) sayfasına bakın.

## HTTP durum kodu evrenseldir {#the-http-status-code-is-universal}

Durum kodları her taşıma katmanı ile her çatı arasındaki köprüdür. WebSocket üzerinden hizmet verseniz bile, istemcinin (veya herhangi bir ara katmanın) buna göre yönlendirme yapabilmesi için hatanız HTTP tarzı bir durum kodu taşır.

## İstemci tarafında {#on-the-client}

Netron, ağ üzerinden hata kodunu, durumunu ve ayrıntılarını korur. İstemci aynı yük ile bir `TitanError` (veya eşleşen bir alt sınıf) alır:

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

try {
  await users.findById('missing');
} catch (e) {
  if (e instanceof TitanError && e.code === ErrorCode.NOT_FOUND) {
    // e.details.resource === 'user', e.details.id === 'missing'
  }
}
```

Sınıf tabanlı ayrım için daha dar hata sınıflarına (`HttpError`, `AuthError`, `PermissionError`, `RateLimitError`, `AggregateError`, `DomainError`) göre kontrol edin — bkz. [Hiyerarşi](./hierarchy.md).

## Dahili hatalar vs alan (domain) hataları {#internal-vs-domain-errors}

Çatının birbirinden ayırdığı iki kategori:

- **Alan (domain) hataları** — iş mantığınızdan fırlatılan `TitanError` (veya alt sınıflarının) örnekleri. İstemci tarafından görülebilir. İstemci tiplenmiş hatayı eksiksiz kod, durum ve ayrıntılarla alır.
- **Dahili hatalar** — servis kodunuzdan yukarıya kabaran yerleşik `Error` örnekleri. Çatı bunları `INTERNAL_ERROR` (durum 500) olarak sarmalar, orijinal hatayı tam yığın iziyle günlüğe kaydeder ve istemciye genel bir mesaj gönderir. İstemci yığın izinizi veya dahili sınıf adlarını asla görmez.

**İstemci tarafından görülebilen başarısızlıklar için her zaman (bir fabrika aracılığıyla) `TitanError` fırlatın.** Yalın `throw new Error('user not found')` ifadesi çağırana, üzerinde işlem yapabileceği bir yapı olmaksızın 500 olarak döner.

## Yaşam döngüsü kancalarındaki hatalar {#errors-in-lifecycle-hooks}

Hata fırlatan bir yaşam döngüsü kancası ilgili aşamayı iptal eder. Hata, başarısız olan sağlayıcının adıyla birlikte günlüğe kaydedilir ve `Application.start()` içinden yeniden fırlatılır (`onInit` / `onStart` için) ya da günlüğe kaydedilip izole edilir (`onStop` / `onDestroy` için).

`onStart` içindeki yeniden denenebilir durumlar için, kendi yeniden deneme döngünüzle birlikte `@omnitron-dev/titan/utils/backoff` içindeki `computeBackoff` yardımcısını kullanın. Geçici bir başarısızlığın tüm başlatma sürecini çökertmesine izin vermeyin.

## Yardımcı fonksiyonlar {#helper-functions}

- `createError(options)` — `{ code, message, details, ... }` değerlerinden bir `TitanError` oluşturur.
- `isErrorCode(error, code)` — belirli bir kod için tip daraltmalı kontrol yapar.
- `ensureError(value)` — fırlatılan herhangi bir değeri `TitanError` türüne zorlar. Bilinmeyen değerleri yakalayan bağdaştırıcılar için kullanışlıdır.
- `toTitanError(error)` — yerleşik bir `Error` (veya başka bir hata sınıfı) örneğini `TitanError` örneğine dönüştürür.
- `assert(condition, errorOrMessage)` — koşul falsy ise bir `TitanError` fırlatır. Değeri tip olarak daraltır.

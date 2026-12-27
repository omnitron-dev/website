---
sidebar_position: 2
id: "tr/titan/errors/hierarchy"
slug: "/tr/docs/titan/errors/hierarchy"
title: "Hata Hiyerarşisi"
description: "Çatının dışa aktardığı sınıflar ve bunların ne olduğunu sınıflandıran kodlar."
locale: "tr"
canonicalId: "titan/errors/hierarchy"
canonicalSha256: "f50ef04bfcdaf503"
---

# Hata Hiyerarşisi {#error-hierarchy}

Titan, **sınıflar** (`instanceof` ile kontrol edebileceğiniz JavaScript türleri) ile **kodlar** (alttaki hatayı sınıflandıran `ErrorCode` enum değerleri) arasında ayrım yapar. Hataların çoğu belirli bir `ErrorCode` değerine sahip `TitanError` örnekleridir; birkaçının ise kendine özgü alt sınıfları vardır.

## Sınıf hiyerarşisi {#class-hierarchy}

```mermaid
classDiagram
  Error <|-- TitanError
  TitanError <|-- HttpError
  HttpError <|-- AuthError
  HttpError <|-- PermissionError
  HttpError <|-- RateLimitError
  TitanError <|-- AggregateError
  TitanError <|-- DomainError

  class TitanError {
    +code: ErrorCode | number
    +category: ErrorCategory
    +httpStatus: number
    +details: object
    +context?: ErrorContext
    +correlationId?: string
    +traceId?: string
  }
  class HttpError { +httpStatus }
  class AuthError { 401 }
  class PermissionError { 403 }
  class RateLimitError { 429 }
  class AggregateError { +errors }
  class DomainError { +domainCode }
```

Sınıf ağacının tamamı budur.

"Bulunamadı" (404), "çakışma" (409), "doğrulama" (422) gibi hatalar ayrı sınıflar **değildir** — bunlar `code: ErrorCode.NOT_FOUND`, `ErrorCode.CONFLICT`, `ErrorCode.VALIDATION_ERROR` kodlarına sahip `TitanError` örnekleridir. Bunları fırlatmak için `Errors` ad alanını; istemci tarafında ayırt etmek için ise `e.code === ErrorCode.X` ifadesini kullanın.

## Dar alt sınıflar — sınıf kimliğinin önemli olduğu durumlar {#the-narrow-subclasses--when-class-identity-matters}

Üç alt sınıf, `TitanError` sınıfının taşıdıklarının ötesinde ek alanlara ihtiyaç duyduğu için özel olarak ayrılmıştır:

### `AuthError` (401) {#autherror-401}

Kimlik doğrulama hatası. Kimlik doğrulamaya özgü bağlam taşır (sağlayıcı, neden, istemcinin yeniden nasıl kimlik doğrulayacağına dair ipuçları).

```typescript
import { AuthError } from '@omnitron-dev/titan/errors';

// Constructor is positional: (message?, details?, options?)
throw new AuthError('session expired', { reason: 'token_expired', refreshable: true });

// Or use a static factory:
throw AuthError.tokenExpired();
throw AuthError.bearerTokenRequired('api');
throw AuthError.invalidToken('signature mismatch');
```

Kimlik doğrulamaya özgü bir işleme (ör. giriş sayfasına yönlendirme) istediğinizde `instanceof AuthError` ile yakalayın. Üçüncü `options` argümanı, `WWW-Authenticate` başlığı için `{ authType, realm }` bilgisini taşır.

### `PermissionError` (403) {#permissionerror-403}

Yetkilendirme hatası — çağıran taraf bilinmektedir ancak doğru kapsama veya role sahip değildir. Tanılama için eksik olan yetki bilgisini taşır.

```typescript
import { PermissionError } from '@omnitron-dev/titan/errors';

// Constructor is positional: (message?, details?, options?)
throw new PermissionError('users:write scope required', undefined, {
  requiredPermission: 'users:write',
  userPermissions:    ['users:read'],
});

// Or use the static factory:
throw PermissionError.insufficientPermissions('users:write', ['users:read']);
```

### `RateLimitError` (429) {#ratelimiterror-429}

Hız sınırlama. Yeniden deneme süresi (retry-after) ipucunu taşır:

```typescript
import { RateLimitError } from '@omnitron-dev/titan/errors';

// Constructor is positional: (message?, details?, options?)
throw new RateLimitError('too many requests', undefined, { retryAfter: 60 }); // seconds

// Or, most commonly, via the factory:
import { Errors } from '@omnitron-dev/titan/errors';
throw Errors.tooManyRequests(60);
```

`options`, `{ limit, remaining, resetTime, retryAfter }` alanlarını kabul eder; `getRateLimitHeaders()` eşleşen `X-RateLimit-*` / `Retry-After` yanıt başlıklarını oluşturur.

### `AggregateError` {#aggregateerror}

Birden fazla hatanın tek bir hata içinde toplanmış halidir. Toplu bir işlem kısmen başarısız olduğunda kullanışlıdır:

```typescript
import { AggregateError, toTitanError, type TitanError } from '@omnitron-dev/titan/errors';

const errors: TitanError[] = [];
for (const item of batch) {
  try {
    await this.processItem(item);
  } catch (e) {
    errors.push(toTitanError(e));
  }
}
if (errors.length > 0) {
  // Constructor is positional: (errors[], options?). Code is MULTIPLE_ERRORS (600),
  // message is auto-generated ("N errors occurred"); pass { deduplicate: true } to
  // collapse identical code+message pairs.
  throw new AggregateError(errors, { deduplicate: true });
}
```

Toplanan hatalar `.errors` üzerinde, tek satırlık özet ise `.summary` üzerinde sunulur. `TitanError.aggregate(errors, opts?)` eşdeğer bir statik kısayoldur.

### `DomainError` {#domainerror}

Projeye özgü hata sınıfları için temel sınıf. Tipli bir kod ad alanı bildirmek için `defineDomainCodes` yardımcısını kullanın, ardından buradan hatalar oluşturun:

```typescript
import { defineDomainCodes, DomainError } from '@omnitron-dev/titan/errors';

// Code config keys are `status` (HTTP) + `message` (+ optional `retryable`).
const BillingCodes = defineDomainCodes('BILLING', {
  CARD_DECLINED:        { status: 402, message: 'Payment declined' },
  INSUFFICIENT_BALANCE: { status: 409, message: 'Insufficient balance' },
  FRAUD_DETECTED:       { status: 403, message: 'Fraudulent activity detected' },
});

// BillingCodes.CARD_DECLINED is the string 'BILLING_CARD_DECLINED'.
// DomainError takes { domainCode, httpStatus?, message, details? }.
throw new DomainError({
  domainCode: BillingCodes.CARD_DECLINED,
  httpStatus: 402,
  message:    'Card 4242 declined',
  details:    { last4: '4242', reason: 'do_not_honor' },
});
```

Çatı daha zengin tipleme için `createDomainErrorFactory`, `createSimpleDomainFactory`, `isDomainCode`, `isDomainError`, `getDomainCode` yardımcılarını sağlar — güncel imzalar için kaynak koda bakın.

## `ErrorCode` yapısının geniş kullanımı {#the-wide-use-of-errorcode}

Yukarıdaki sınıf ağacında yer *almayan* her şey için uygun `ErrorCode` değerini kullanın:

| Durum  | Kod                        | Fırlatma yöntemi                   |
| ------ | -------------------------- | ---------------------------------- |
| 400    | `BAD_REQUEST`              | `Errors.badRequest(...)`           |
| 401    | `UNAUTHORIZED`             | `Errors.unauthorized(...)` veya `new AuthError(...)` |
| 403    | `FORBIDDEN`                | `Errors.forbidden(...)` veya `new PermissionError(...)` |
| 404    | `NOT_FOUND`                | `Errors.notFound(resource, id?)`   |
| 409    | `CONFLICT`                 | `Errors.conflict(...)` / `Errors.alreadyExists(...)` |
| 422    | `VALIDATION_ERROR`         | `Errors.validation(fields, opts?)` |
| 429    | `TOO_MANY_REQUESTS`        | `Errors.tooManyRequests(retryAfter?)` veya `new RateLimitError(...)` |
| 500    | `INTERNAL_ERROR`           | `Errors.internal(...)` (nadiren; çatı genellikle sarmalar) |
| 503    | `SERVICE_UNAVAILABLE`      | `Errors.unavailable(...)`          |

`NetronErrors` ad alanı aktarım katmanına özgü hataları kapsar: `serviceNotFound`, `methodNotFound`, `connectionFailed`, `connectionTimeout`, `connectionClosed`, `transportLost`, `peerNotFound`, `rpcTimeout`, `invalidRequest`, `streamClosed`, `serializeEncode`/`serializeDecode`. Bunlar uygun kodla birlikte eşleşen `NetronError` alt sınıfını (`ServiceNotFoundError`, `TransportError`, `RpcError`, …) üretir.

## İstemci tarafında hata ayrımı {#discrimination-on-the-client}

İki yol vardır, ikisi de desteklenir:

```typescript
import { TitanError, ErrorCode, AuthError, PermissionError, RateLimitError }
  from '@omnitron-dev/titan/errors';

catch (e) {
  // By class (works for the four subclasses above + DomainError)
  if (e instanceof AuthError)        return redirectToLogin();
  if (e instanceof PermissionError)  return showForbiddenScreen();
  if (e instanceof RateLimitError)   return backoff(e.details.retryAfter);

  // By code (for everything else)
  if (e instanceof TitanError) {
    switch (e.code) {
      case ErrorCode.NOT_FOUND:        return show404();
      case ErrorCode.CONFLICT:         return showConflict(e.details);
      case ErrorCode.VALIDATION_ERROR: return showFormErrors(e.details);
    }
  }

  // Unknown — re-throw
  throw e;
}
```

Bir alt sınıfınız olduğunda sınıf tabanlı yönlendirmeyi kullanın. `TitanError` çeşitlerinin geri kalan büyük bölümü için ise kod tabanlı yönlendirmeyi kullanın.

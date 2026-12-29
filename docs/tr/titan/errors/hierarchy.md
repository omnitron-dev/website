---
sidebar_position: 2
id: "tr/titan/errors/hierarchy"
slug: "/tr/docs/titan/errors/hierarchy"
title: "Hata Hiyerarşisi"
description: "Framework'ün dışa aktardığı sınıflar — ve bunların ne olduğunu sınıflandıran kodlar."
locale: "tr"
canonicalId: "titan/errors/hierarchy"
canonicalSha256: "75f7118e2742da15"
---

# Hata Hiyerarşisi {#error-hierarchy}

Titan, **sınıflar** (`instanceof` ile kontrol edebileceğiniz JavaScript türleri) ile **kodlar** (alttaki hatayı sınıflandıran `ErrorCode` enum değerleri) arasında ayrım yapar. Çoğu hata, belirli bir `ErrorCode` değerine sahip bir `TitanError` örneğidir; birkaçının ise özel alt sınıfları vardır.

## Sınıf hiyerarşisi {#class-hierarchy}

```mermaid
classDiagram
  Error <|-- TitanError
  TitanError <|-- HttpError
  HttpError <|-- AuthError
  HttpError <|-- PermissionError
  HttpError <|-- RateLimitError
  TitanError <|-- ValidationError
  TitanError <|-- ServiceError
  TitanError <|-- ContractError
  TitanError <|-- AggregateError
  TitanError <|-- DomainError
  TitanError <|-- NetronError

  class TitanError {
    +code: ErrorCode | number
    +category: ErrorCategory
    +httpStatus: number
    +responseStatus?: number
    +details: object
    +context?: ErrorContext
    +correlationId?: string
    +traceId?: string
  }
  class HttpError { +httpStatus }
  class AuthError { 401 }
  class PermissionError { 403 }
  class RateLimitError { 429 }
  class ValidationError { 422 }
  class ServiceError { service faults }
  class ContractError { schema/contract }
  class AggregateError { +errors }
  class DomainError { +domainCode }
  class NetronError { 8 RPC/transport subclasses }
```

`NetronError`, ayrıca 8 alt sınıfa ayrılır: `ServiceNotFoundError`,
`MethodNotFoundError`, `TransportError`, `TransportLostError`, `PeerError`,
`RpcError`, `StreamError` ve `SerializationError`.

"Bulunamadı" (404) ve "çakışma" (409) gibi hatalar ayrı birer sınıf **değildir** —
bunlar `code: ErrorCode.NOT_FOUND` ve `ErrorCode.CONFLICT` kodlarına sahip
`TitanError` örnekleridir. `Errors.validation(...)`, `@omnitron-dev/titan/errors`
paketindeki `ValidationError` sınıfını (`code: ErrorCode.VALIDATION_ERROR`, 422)
döndürür. Bunları fırlatmak için `Errors` ad alanını kullanın; istemci tarafında
ayrım yapmak için `e.code === ErrorCode.X` ifadesinden yararlanın.

:::note{title="İki farklı `ValidationError` / `ServiceError` sınıfı"}
`@omnitron-dev/titan/validation`, `@omnitron-dev/titan/errors` içindeki
`ValidationError` / `ServiceError` sınıflarıyla aynı `instanceof` hiyerarşisini
**paylaşmayan** kendi `ValidationError` ve `ServiceError` sınıflarını dışa
aktarır. Her iki giriş noktasından gelen hataları işlerken doğrulama modülü
hataları üzerinde `.toCanonical()` metodunu çağırın veya `e.code` değerini
kontrol edin.
:::

Bir HTTP yanıtından çözümlendiğinde, `TitanError.responseStatus` eşlenmiş
`httpStatus` değerinden bağımsız olarak gerçek HTTP aktarım durumunu kaydeder
(gövde kodunun bir aktarım durumunu taklit edememesi için RPC iletişim
zarflarından hariç tutulur ve `TitanError.isRetryable()` tarafından kontrol
edilir).

## Dar alt sınıflar — sınıf kimliğinin önemli olduğu durumlar {#the-narrow-subclasses--when-class-identity-matters}

Üç alt sınıf, `TitanError`'ın taşıdıklarının ötesinde ek alanlara ihtiyaç
duydukları için özel olarak ayrılmıştır:

### `AuthError` (401) {#autherror-401}

Kimlik doğrulama hatası. Kimlik doğrulamaya özgü bağlamı (sağlayıcı, neden,
istemcinin nasıl yeniden kimlik doğrulaması yapacağına dair ipuçları) taşır.

```typescript
import { AuthError } from '@omnitron-dev/titan/errors';

// Constructor is positional: (message?, details?, options?)
throw new AuthError('session expired', { reason: 'token_expired', refreshable: true });

// Or use a static factory:
throw AuthError.tokenExpired();
throw AuthError.bearerTokenRequired('api');
throw AuthError.invalidToken('signature mismatch');
```

Kimlik doğrulamaya özgü bir işlem (örneğin giriş sayfasına yönlendirme) yapmak
istediğinizde `instanceof AuthError` ile yakalayın. Üçüncü `options` argümanı,
`WWW-Authenticate` başlığı için `{ authType, realm }` bilgilerini taşır.

### `PermissionError` (403) {#permissionerror-403}

Yetkilendirme hatası — çağıran bilinir ancak doğru kapsama veya role sahip
değildir. Tanılama için eksik olan yetkinliği taşır.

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

Hız sınırlama (throttling). Yeniden deneme süresi (retry-after) ipucunu taşır:

```typescript
import { RateLimitError } from '@omnitron-dev/titan/errors';

// Constructor is positional: (message?, details?, options?)
throw new RateLimitError('too many requests', undefined, { retryAfter: 60 }); // seconds

// Or, most commonly, via the factory:
import { Errors } from '@omnitron-dev/titan/errors';
throw Errors.tooManyRequests(60);
```

`options`, `{ limit, remaining, resetTime, retryAfter }` alanlarını kabul eder;
`getRateLimitHeaders()` ise eşleşen `X-RateLimit-*` / `Retry-After` yanıt
başlıklarını oluşturur. HTTP `429` ve `503` yanıtlarında, `parseHttpError` /
`decodeHttpError` işlevleri `Retry-After` başlığı ile `details.retryAfter`
değerlerinden uzun olanını korur; `TitanError.getRetryStrategy()` ise bu alt
sınırı dikkate alır ve gereken gecikme geçersizse veya `2_147_483_647` ms
sınırını aşıyorsa `shouldRetry: false` döndürür.

### `AggregateError` {#aggregateerror}

Tek bir hata altında toplanmış birden fazla hata. Toplu bir işlem kısmen
başarısız olduğunda kullanışlıdır:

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

Toplanan hatalar `.errors` üzerinde, tek satırlık özet ise `.summary` üzerinde
sunulur. `TitanError.aggregate(errors, opts?)` eşdeğer bir statik kısayoldur.

### `DomainError` {#domainerror}

Projeye özgü hata sınıfları için temel sınıf. Tiplenmiş bir kod ad alanı
tanımlamak için `defineDomainCodes` yardımcısını kullanın, ardından buradan
hatalar oluşturun:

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

Framework, daha zengin tipleme için `createDomainErrorFactory`,
`createSimpleDomainFactory`, `isDomainCode`, `isDomainError`, `getDomainCode`
yardımcılarını sağlar — güncel imzalar için kaynak koda bakın.

## `ErrorCode`'un geniş kullanımı {#the-wide-use-of-errorcode}

Yukarıdaki sınıf ağacında *yer almayan* her şey için uygun `ErrorCode` değerini
kullanın:

| Durum | Kod                        | Fırlatma yöntemi                   |
| ------ | -------------------------- | ---------------------------------- |
| 400    | `BAD_REQUEST`              | `Errors.badRequest(...)`           |
| 401    | `UNAUTHORIZED`             | `Errors.unauthorized(...)` veya `new AuthError(...)` |
| 403    | `FORBIDDEN`                | `Errors.forbidden(...)` veya `new PermissionError(...)` |
| 404    | `NOT_FOUND`                | `Errors.notFound(resource, id?)`   |
| 409    | `CONFLICT`                 | `Errors.conflict(...)` / `Errors.alreadyExists(...)` |
| 422    | `VALIDATION_ERROR`         | `Errors.validation(fields, opts?)` |
| 429    | `TOO_MANY_REQUESTS`        | `Errors.tooManyRequests(retryAfter?)` veya `new RateLimitError(...)` |
| 500    | `INTERNAL_ERROR`           | `Errors.internal(...)` (nadir; framework genellikle sarmalar) |
| 503    | `SERVICE_UNAVAILABLE`      | `Errors.unavailable(...)`          |

`NetronErrors` ad alanı aktarıma özgü hataları kapsar: `serviceNotFound`,
`methodNotFound`, `connectionFailed`, `connectionTimeout`, `connectionClosed`,
`transportLost`, `peerNotFound`, `rpcTimeout`, `invalidRequest`, `streamClosed`,
`serializeEncode`/`serializeDecode`. Bunlar, uygun koda sahip eşleşen
`NetronError` alt sınıfını (`ServiceNotFoundError`, `TransportError`,
`RpcError`, …) üretir.

## İstemci tarafında ayrım {#discrimination-on-the-client}

İkisi de desteklenen iki yöntem vardır:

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

Elinizde bir alt sınıf olduğunda sınıf tabanlı yönlendirmeyi kullanın.
`TitanError` varyantlarının geri kalan geniş yelpazesi için ise kod tabanlı
yönlendirmeyi tercih edin.

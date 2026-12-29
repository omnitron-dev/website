---
sidebar_position: 3
id: "tr/titan/errors/factories"
slug: "/tr/docs/titan/errors/factories"
title: "Hata Fabrikaları"
description: "Errors / NetronErrors / HttpErrors / AuthErrors ad alanları."
locale: "tr"
canonicalId: "titan/errors/factories"
canonicalSha256: "9ce69ab9ce11fa4b"
---

# Hata Fabrikaları {#error-factories}

Fabrika, yaygın bir örüntü için uygun tipte bir `TitanError` üreten bir fonksiyondur. Titan, fabrikaları dört ad alanı altında gruplar.

## `Errors` — genel ad alanı {#errors--the-general-namespace}

```typescript
import { Errors } from '@omnitron-dev/titan/errors';
```

| Fabrika                                          | Durum    | Kod                   |
| ------------------------------------------------ | -------- | --------------------- |
| `Errors.badRequest(message?, details?)`          | 400      | `BAD_REQUEST`         |
| `Errors.unauthorized(message?, details?)`        | 401      | `UNAUTHORIZED`        |
| `Errors.forbidden(message?, details?)`           | 403      | `FORBIDDEN`           |
| `Errors.notFound(resource, id?)`                 | 404      | `NOT_FOUND`           |
| `Errors.conflict(message, details?)`             | 409      | `CONFLICT`            |
| `Errors.alreadyExists(resource, identifier?)`    | 409      | `CONFLICT`            |
| `Errors.validation(fields, options?)`            | 422      | `VALIDATION_ERROR`    |
| `Errors.tooManyRequests(retryAfter?)`            | 429      | `TOO_MANY_REQUESTS`   |
| `Errors.timeout(operation, timeoutMs)`           | 408      | `REQUEST_TIMEOUT`     |
| `Errors.internal(message?, cause?)`              | 500      | `INTERNAL_ERROR`      |
| `Errors.notImplemented(feature)`                 | 501      | `NOT_IMPLEMENTED`     |
| `Errors.unavailable(service, reason?)`           | 503      | `SERVICE_UNAVAILABLE` |
| `Errors.invalidCredentials(message?)`            | 401      | `UNAUTHORIZED`        |
| `Errors.permissionDenied(permission)`            | 403      | `FORBIDDEN`           |
| `Errors.create(code, message, details?)`         | değişken | herhangi biri         |

`Errors.validation(fields, options?)` bir mesaj dizesi değil,
`{ field, message, code? }` nesnelerinden oluşan bir dizi alır (işlemi
`ValidationError.fromFieldErrors` metoduna devreder).
`Errors.tooManyRequests` bir `RateLimitError` alt sınıfı döndürür.

Katalog kapsamlıdır; en güncel metotlar için kaynak kodu kontrol
edin. Özel bir fabrikası olmayan kodlar için `Errors.create(code, message, details)`
kullanın.

## `NetronErrors` — RPC'ye özgü {#netronerrors--rpc-specific}

```typescript
import { NetronErrors } from '@omnitron-dev/titan/errors';
```

Aktarım katmanı hatalarını sarmalar. Netron tarafından dahili olarak
kullanılır; bunları genellikle sunucuda fırlatmak yerine istemci
tarafında yakalarsınız.

| Fabrika                                                                                     | Temsil ettiği durum                            |
| ------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| `NetronErrors.serviceNotFound(serviceId)`                                                   | Böyle bir servis yok                           |
| `NetronErrors.methodNotFound(serviceId, method)`                                            | Serviste böyle bir metot yok                   |
| `NetronErrors.connectionFailed(transport, address, cause?)`                                 | Bağlantı kurulamadı                            |
| `NetronErrors.connectionTimeout(transport, address)`                                        | Bağlantı girişimi zaman aşımına uğradı         |
| `NetronErrors.connectionClosed(transport, reason?)`                                         | Bağlantı kapatıldı (temiz kapanış)             |
| `NetronErrors.transportLost(transport, peerId, packetId?, reason?)`                         | Bağlantı RPC sırasında koptu (sonuç belirsiz)  |
| `NetronErrors.rpcTimeout(serviceId, method, timeoutMs)`                                     | RPC çağrısı süre sınırını aştı                 |
| `NetronErrors.invalidRequest(reason, details?)` / `invalidResponse(...)`                    | Hatalı biçimlendirilmiş RPC isteği veya yanıtı |
| `NetronErrors.peerNotFound(peerId)` / `peerDisconnected(...)` / `peerUnauthorized(...)`     | Eş (peer) düzeyindeki hatalar                  |
| `NetronErrors.streamClosed(streamId, reason?)` / `streamBackpressure(...)` / `streamError(...)` | Akış (stream) düzeyindeki hatalar          |
| `NetronErrors.serializeEncode(value, cause?)` / `serializeDecode(...)`                      | Serileştirme / seriden çıkarma hataları        |

Her biri karşılık gelen `NetronError` alt sınıfını
(`ServiceNotFoundError`, `TransportError`, `TransportLostError`,
`RpcError`, `PeerError`, `StreamError`, `SerializationError`) döndürür.

## `HttpErrors` — bir `HttpError` alt sınıfına ihtiyaç duyduğunuzda {#httperrors--when-you-need-an-httperror-subclass}

```typescript
import { HttpErrors } from '@omnitron-dev/titan/errors';
```

`Errors` ile aynıdır; ancak `instanceof HttpError` kontrolünün
çalışabilmesi için `HttpError` (veya alt sınıflarının) örneklerini üretir:

```typescript
import { HttpErrors, HttpError } from '@omnitron-dev/titan/errors';

try {
  const user = await users.findById(userId);
  if (!user) throw HttpErrors.notFound('User not found', { userId });
} catch (e) {
  if (e instanceof HttpError) {
    console.log(e.httpStatus);
  }
  throw e;
}
```

`HttpErrors` ayrıca `HttpErrors.fromStatus(status, message?, details?)`
ve `HttpErrors.tooManyRequests(retryAfter?)` (`RateLimitError` döndürür)
metotlarını da sunar.

## `AuthErrors` — kimlik doğrulamaya özgü alt sınıflar {#autherrors--auth-specific-subclasses}

```typescript
import { AuthErrors } from '@omnitron-dev/titan/errors';
```

`bearerTokenRequired`, `invalidToken`, `tokenExpired` (`AuthError` üretir)
ve `insufficientPermissions` (`PermissionError` üretir) metotlarını dışa açar.
`RateLimitError` için `Errors.tooManyRequests` veya `HttpErrors.tooManyRequests`
kullanın.

## Dönüştürme yardımcıları {#conversion-helpers}

### `toTitanError(error)` {#totitanerrorerror}

Fırlatılan herhangi bir değeri (yerleşik bir `Error`, bir string veya bir
nesne) `TitanError` örneğine dönüştürür; Zod hatalarını (`400`), PostgreSQL
`SQLSTATE` `22xxx` (`400`) / `23xxx` (`409`) ve HTTP durum hatalarını
(`.status` / `.statusCode`) sınıflandırırken programlama, sistem ve diğer
veritabanı arızalarını genel `500` hataları olarak maskeler:

```typescript
try {
  await someThirdPartyCall();
} catch (e) {
  throw toTitanError(e);
}
```

Ne fırlatıldığını kontrol etmediğiniz sınır noktalarında kullanışlıdır.

### `ensureError(value)` {#ensureerrorvalue}

Bir değeri `TitanError` türüne dönüştürür. `toTitanError` aksine `ensureError`,
düz bir `Error` nesnesini her zaman ham mesajıyla birlikte `500 INTERNAL_ERROR`
olarak sarmalar (Zod / SQLSTATE eşlemesi veya arıza maskelemesi yapmaz).

### `assert(condition, errorOrMessage, details?)` {#assertcondition-errorormessage-details}

Koşul yanlış (falsy) ise bir `TitanError` fırlatır (düz bir string mesaj
geçmek `500 INTERNAL_ERROR` fırlatır; belirli bir durum kodu için bir
`TitanError` örneği geçin). Doğru (truthy) dalda tip daraltması
(type narrowing) yapar:

```typescript
import { assert, Errors } from '@omnitron-dev/titan/errors';

function process(input: Input | null) {
  assert(input !== null, Errors.badRequest('input required'));
  // input is `Input` here, not `Input | null`.
}
```

### `assertDefined(value, message)` {#assertdefinedvalue-message}

null/undefined kontrolleri için özelleştirilmiş `assert` — `404` yerine
`500 INTERNAL_ERROR` fırlattığına dikkat edin; bu nedenle istemciye dönük
404 yanıtları için `if (!user) throw Errors.notFound(...)` veya
`assert(user != null, Errors.notFound('user', id))` kullanın:

```typescript
import { assertDefined } from '@omnitron-dev/titan/errors';

const config = registry.get('primary');
assertDefined(config, 'primary config missing');
// `config` is narrowed to non-null / non-undefined.
```

### `assertType(value, predicate, message)` {#asserttypevalue-predicate-message}

Tip belirteci (type predicate) ile özelleştirilmiş `assert` (uyumsuzluk
durumunda `400 BAD_REQUEST` fırlatır).

`@omnitron-dev/titan/errors` tarafından dışa aktarılan ek hata yönetimi
yardımcıları arasında `tryAsync`, `trySync`, `handleError`, `ErrorHandlerChain`,
`createErrorBoundary`, `retryWithBackoff`, `ErrorLogger`, `ErrorMatcher` ve
`documentContractErrors` yer alır. (`@omnitron-dev/titan/errors` ayrıca
`@omnitron-dev/titan/utils` içindeki tam kapsamlı olay yayınlayan
`CircuitBreaker` sınıfından ayrı, hafif bir `CircuitBreaker<T>` sınıfı da
dışa aktarır.)

## Özel proje fabrikaları {#custom-project-factories}

Modüller arasında tekrarlanan alana özgü hatalar için genel fabrikaları
alan bazlı bir yardımcı içinde sarmalayın:

```typescript
// users/errors.ts
import { Errors } from '@omnitron-dev/titan/errors';

export const usersErrors = {
  notFound:   (id: string)    => Errors.notFound('user', id),
  emailTaken: (email: string) => Errors.alreadyExists('user', email),
  inactive:   (id: string)    => Errors.conflict('user inactive', { userId: id }),
};
```

```typescript
// users/users.service.ts
import { usersErrors } from './errors.js';

throw usersErrors.notFound(id);
```

Aynı hata birden fazla metotta göründüğünde uygulamaya değer.

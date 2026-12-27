---
sidebar_position: 3
id: "tr/titan/errors/factories"
slug: "/tr/docs/titan/errors/factories"
title: "Hata Fabrikaları"
description: "Errors / NetronErrors / HttpErrors / AuthErrors ad alanları."
locale: "tr"
canonicalId: "titan/errors/factories"
canonicalSha256: "aff9751fb130d35f"
---

# Hata Fabrikaları {#error-factories}

Fabrika (factory), yaygın bir kalıp için doğru tiplendirilmiş bir `TitanError`
üreten fonksiyondur. Titan, fabrikaları dört ad alanında gruplandırır.

## `Errors` — genel ad alanı {#errors--the-general-namespace}

```typescript
import { Errors } from '@omnitron-dev/titan/errors';
```

| Fabrika                                          | Durum  | Kod                   |
| ------------------------------------------------ | ------ | --------------------- |
| `Errors.badRequest(message?, details?)`          | 400    | `BAD_REQUEST`         |
| `Errors.unauthorized(message?, details?)`        | 401    | `UNAUTHORIZED`        |
| `Errors.forbidden(message?, details?)`           | 403    | `FORBIDDEN`           |
| `Errors.notFound(resource, id?)`                 | 404    | `NOT_FOUND`           |
| `Errors.conflict(message, details?)`             | 409    | `CONFLICT`            |
| `Errors.alreadyExists(resource, identifier?)`    | 409    | `CONFLICT`            |
| `Errors.validation(fields, options?)`            | 422    | `VALIDATION_ERROR`    |
| `Errors.tooManyRequests(retryAfter?)`            | 429    | `TOO_MANY_REQUESTS`   |
| `Errors.timeout(operation, timeoutMs)`           | 408    | `REQUEST_TIMEOUT`     |
| `Errors.internal(message?, cause?)`              | 500    | `INTERNAL_ERROR`      |
| `Errors.notImplemented(feature)`                 | 501    | `NOT_IMPLEMENTED`     |
| `Errors.unavailable(service, reason?)`           | 503    | `SERVICE_UNAVAILABLE` |
| `Errors.invalidCredentials(message?)`            | 401    | `UNAUTHORIZED`        |
| `Errors.permissionDenied(permission)`            | 403    | `FORBIDDEN`           |
| `Errors.create(code, message, details?)`         | değişken | herhangi biri       |

`Errors.validation(fields, options?)`, bir mesaj dizesi yerine
`{ field, message, code? }` öğelerinden oluşan bir dizi alır (işlemi
`ValidationError.fromFieldErrors` metoduna devreder).
`Errors.tooManyRequests`, bir `RateLimitError` alt sınıfı döndürür.

Bu liste kapsamlı değildir — en güncel metotlar için kaynak kodu
kontrol edin. Özel bir fabrikası bulunmayan kodlar için
`Errors.create(code, message, details)` kullanın.

## `NetronErrors` — RPC'ye özgü {#netronerrors--rpc-specific}

```typescript
import { NetronErrors } from '@omnitron-dev/titan/errors';
```

Aktarım katmanı (transport-layer) hatalarını sarmalar. Netron
tarafından dahili olarak kullanılır; bunları genellikle sunucuda
fırlatmak yerine istemci tarafında yakalarsınız.

| Fabrika                                                            | Temsil ettiği durum                              |
| ------------------------------------------------------------------ | ------------------------------------------------ |
| `NetronErrors.serviceNotFound(serviceId)`                          | Böyle bir servis yok                             |
| `NetronErrors.methodNotFound(serviceId, method)`                   | Serviste böyle bir metot yok                     |
| `NetronErrors.connectionFailed(transport, address, cause?)`        | Bağlantı kurulamadı                              |
| `NetronErrors.connectionTimeout(transport, address)`               | Bağlantı denemesi zaman aşımına uğradı           |
| `NetronErrors.connectionClosed(transport, reason?)`                | Bağlantı kapandı (temiz kapanış)                 |
| `NetronErrors.transportLost(transport, peerId, packetId?, reason?)` | Bağlantı RPC sırasında koptu (sonuç bilinmiyor) |
| `NetronErrors.rpcTimeout(serviceId, method, timeoutMs)`            | RPC çağrısı süre sınırını aştı                   |
| `NetronErrors.invalidRequest(reason, details?)`                    | Hatalı biçimlendirilmiş RPC isteği               |
| `NetronErrors.peerNotFound(peerId)` / `peerDisconnected(...)`      | Eş (peer) düzeyindeki hatalar                    |
| `NetronErrors.streamClosed(streamId, reason?)` / `streamBackpressure(...)` | Akış (stream) düzeyindeki hatalar        |
| `NetronErrors.serializeEncode(value, cause?)` / `serializeDecode(...)` | Serileştirme / seriden çıkarma hataları      |

Her biri ilgili `NetronError` alt sınıfını döndürür
(`ServiceNotFoundError`, `TransportError`, `TransportLostError`,
`RpcError`, `PeerError`, `StreamError`, `SerializationError`).

## `HttpErrors` — bir `HttpError` alt sınıfına ihtiyaç duyduğunuzda {#httperrors--when-you-need-an-httperror-subclass}

```typescript
import { HttpErrors } from '@omnitron-dev/titan/errors';
```

`Errors` gibidir, ancak `instanceof HttpError` kontrolünün çalışması
için `HttpError` örnekleri (veya alt sınıflarını) üretir:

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

## `AuthErrors` — kimlik doğrulamaya özgü alt sınıflar {#autherrors--auth-specific-subclasses}

```typescript
import { AuthErrors } from '@omnitron-dev/titan/errors';
```

`AuthError`, `PermissionError` veya `RateLimitError` örnekleri üretir.
İstemci tarafında sınıf tabanlı yönlendirme (dispatch) önemli
olduğunda kullanın.

## Dönüştürme yardımcıları {#conversion-helpers}

### `toTitanError(error)` {#totitanerrorerror}

Fırlatılan herhangi bir değeri (yerel bir `Error`, bir dize, bir nesne)
bir `TitanError` örneğine dönüştürür:

```typescript
try {
  await someThirdPartyCall();
} catch (e) {
  throw toTitanError(e);
}
```

Ne fırlatıldığını kontrol edemediğiniz sınırlarda kullanışlıdır.

### `ensureError(value)` {#ensureerrorvalue}

Bir değeri `TitanError` tipine zorlar. `toTitanError` ile aynıdır,
ancak hata olmayan girdiler için biraz farklı bir politika izler.

### `assert(condition, errorOrMessage, details?)` {#assertcondition-errorormessage-details}

Koşul falsy ise bir `TitanError` fırlatır. Truthy dalda tip daraltması
(type-narrowing) yapar:

```typescript
import { assert, Errors } from '@omnitron-dev/titan/errors';

function process(input: Input | null) {
  assert(input !== null, Errors.badRequest('input required'));
  // input is `Input` here, not `Input | null`.
}
```

### `assertDefined(value, message)` {#assertdefinedvalue-message}

`null`/`undefined` durumları için özelleştirilmiş `assert`:

```typescript
import { assertDefined } from '@omnitron-dev/titan/errors';

const user = await this.repo.findById(id);
assertDefined(user, 'user not found');
// `user` is `User`, not `User | undefined`.
```

### `assertType(value, predicate, message)` {#asserttypevalue-predicate-message}

Bir tip yüklemi (type predicate) ile özelleştirilmiş `assert`.

## Özel proje fabrikaları {#custom-project-factories}

Modüller arasında tekrar eden alana özgü hatalar için genel fabrikaları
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

Aynı hata birden fazla metotta ortaya çıktığında yapmaya değerdir.

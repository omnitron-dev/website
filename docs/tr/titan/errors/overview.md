---
sidebar_position: 1
id: "tr/titan/errors/overview"
slug: "/tr/docs/titan/errors/overview"
title: "Hatalar"
description: "TitanError, HTTP durum kodları ve ErrorCode tabanlı factory yapıları üzerine kurulu tiplenmiş bir hata sistemi."
locale: "tr"
canonicalId: "titan/errors/overview"
canonicalSha256: "419fef0b16e1975e"
---

# Hatalar {#errors}

Titan'da hatalar birer **değerdir** — bir hata kodu, HTTP benzeri bir durum kodu, bir mesaj ve yapılandırılmış bir `details` nesnesi taşıyan `TitanError` (veya özelleşmiş alt sınıflarından biri) örnekleridir. Netron üzerinden serileştirilirken kimliklerini korurlar.

Bu sayfa giriş noktasıdır. Ayrıntılar için:

- [Hiyerarşi](./hierarchy.md) — tüm hata sınıfları.
- [Factory Yapıları](./factories.md) — `Errors`, `NetronErrors`,
  `HttpErrors`, `AuthErrors` ad alanları.
- [Sınıflandırma](./classification.md) — telemetri ve dayanıklılık için
  hataların ayrıştırılması.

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

Yerleşik `Error` sınıfından kalıtım almasının üç nedeni vardır:

- `instanceof Error` kontrolü üçüncü parti araçlarla uyumu korur.
- `stack` özelliği korunur.
- Modern Node sürümlerindeki asenkron yığın izleri (stack trace) doğal olarak eklenir.

Hiçbir factory uygun olmadığında doğrudan oluşturulur:

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

throw new TitanError({
  code:    ErrorCode.CONFLICT,
  message: 'Cannot delete user with active orders',
  details: { userId, orderCount: 5 },
});
```

## `ErrorCode` — evrensel sözlük {#errorcode--the-universal-vocabulary}

`ErrorCode`, çerçevenin hataları sınıflandırmak için kullandığı enum'dır. Her
kod şunlarla eşleşir:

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

Hata fırlatmanın standart yolu, doğru tiplenmiş bir `TitanError` üreten kısa
factory metotları sunan `Errors` ad alanını kullanmaktır:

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

| Factory                               | Durum | Kod                   |
| ------------------------------------- | ----- | --------------------- |
| `Errors.badRequest(msg, …)`           | 400   | `BAD_REQUEST`         |
| `Errors.unauthorized(...)`            | 401   | `UNAUTHORIZED`        |
| `Errors.forbidden(...)`               | 403   | `FORBIDDEN`           |
| `Errors.notFound(resource, id?)`      | 404   | `NOT_FOUND`           |
| `Errors.conflict(msg, …)`             | 409   | `CONFLICT`            |
| `Errors.alreadyExists(resource, id?)` | 409   | `CONFLICT`            |
| `Errors.validation(fields, opts?)`    | 422   | `VALIDATION_ERROR`    |
| `Errors.tooManyRequests(retryAfter?)` | 429   | `TOO_MANY_REQUESTS`   |
| `Errors.internal(msg, ...)`           | 500   | `INTERNAL_ERROR`      |
| `Errors.unavailable(...)`             | 503   | `SERVICE_UNAVAILABLE` |

Diğer ad alanları:

- **`NetronErrors`** — aktarım katmanına özgü (`serviceNotFound`,
  `methodNotFound`, `connectionFailed`, `rpcTimeout`, …).
- **`HttpErrors`** — özellikle bir `HttpError` alt sınıfı
  istediğinizde.
- **`AuthErrors`** — `AuthError` / `PermissionError` /
  `RateLimitError` alt sınıfları için.

Tüm API yüzeyi için [Factory Yapıları](./factories.md) sayfasına bakın.

## HTTP durum kodu evrenseldir {#the-http-status-code-is-universal}

Durum kodları her aktarım katmanı ile her çerçeve arasındaki köprüdür.
WebSocket üzerinden hizmet verseniz bile hatanız HTTP benzeri bir durum
kodu taşır; böylece istemci (veya herhangi bir ara katman) bu koda göre
yönlendirme yapabilir.

## İstemci tarafında {#on-the-client}

Netron hata kodunu, durum kodunu ve ayrıntıları ağ üzerinden aktarırken
korur. İstemci aynı yükü (payload) içeren bir `TitanError` (veya
eşleşen alt sınıfı) alır:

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

Sınıf tabanlı ayrım için daha özelleşmiş hata sınıflarına (`HttpError`,
`AuthError`, `PermissionError`, `RateLimitError`, `AggregateError`,
`DomainError`) göre kontrol edin — bkz. [Hiyerarşi](./hierarchy.md).

## Dahili hatalar ve alan (domain) hataları {#internal-vs-domain-errors}

Çerçevenin birbirinden ayırdığı iki kategori vardır:

- **Alan (domain) hataları** — iş mantığınızdan fırlatılan `TitanError`
  (veya alt sınıflarının) örnekleridir. İstemci tarafından görülebilir.
  İstemci; kodu, durum kodu ve ayrıntıları bozulmamış, tiplenmiş hatayı alır.
- **Dahili hatalar** — servis kodunuzdan dışarı sızan yerleşik `Error`
  örnekleridir. Çerçeve bunları `INTERNAL_ERROR` (durum 500) olarak
  sarmalar, orijinal hatayı tam yığın iziyle günlüğe kaydeder ve
  istemciye genel bir mesaj gönderir. İstemci yığın izinizi veya dahili
  sınıf adlarınızı asla görmez.

**İstemcinin görmesi gereken başarısızlıklarda her zaman (bir factory
aracılığıyla) `TitanError` fırlatın.** Düz bir
`throw new Error('user not found')` ifadesi çağırana 500 hatası olarak
döner ve istemcinin aksiyon alabileceği bir yapı sunmaz.

## Yaşam döngüsü kancalarındaki hatalar {#errors-in-lifecycle-hooks}

Hata fırlatan bir yaşam döngüsü kancası (lifecycle hook) ilgili aşamayı
iptal eder. Hata, başarısız olan sağlayıcının adıyla günlüğe kaydedilir
ve (`onInit` / `onStart` için) `Application.start()` tarafından yeniden
fırlatılır ya da (`onStop` / `onDestroy` için) günlüğe kaydedilip izole edilir.

`onStart` içindeki yeniden denenebilir durumlar için
`@omnitron-dev/titan/utils` içindeki `computeBackoff` yardımcısını kendi
yeniden deneme döngünüzle kullanın. Geçici bir hatanın tüm başlatma
sürecini çökertmesine izin vermeyin.

## Yardımcı fonksiyonlar {#helper-functions}

- `createError(options)` — `{ code, message, details, ... }` nesnesinden
  bir `TitanError` oluşturur.
- `isErrorCode(error, code)` — belirli bir kod için tip daraltıcı
  (type-narrow) kontrol yapar.
- `ensureError(value)` — fırlatılan herhangi bir değeri `TitanError`
  türüne dönüştürür. Bilinmeyen değerleri yakalayan bağdaştırıcılar
  (adapter) için kullanışlıdır.
- `toTitanError(error)` — yerleşik bir `Error` (veya başka bir hata
  sınıfını) `TitanError` nesnesine dönüştürür.
- `assert(condition, errorOrMessage)` — koşul yanlış (falsy) ise bir
  `TitanError` fırlatır. Değerin tipini daraltır.

RPC yanıtları dışında yapılandırılmış ve kimlik bilgileri gizlenmiş
operasyonel hata raporlaması için `@omnitron-dev/titan/diagnostics`,
`DiagnosticEvent` / `DiagnosticSink` sözleşmesinin yanı sıra
`describeError`, `redactDiagnosticText` ve `sanitizeDiagnostic`
fonksiyonlarını dışa aktarır. Bkz.
[Operasyonel tanılama](../../omnitron/diagnostics.md#one-transport-independent-contract).

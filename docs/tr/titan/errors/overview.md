---
sidebar_position: 1
id: "tr/titan/errors/overview"
slug: "/tr/docs/titan/errors/overview"
title: "Hatalar"
description: "TitanError, HTTP durum kodları ve ErrorCode tabanlı üreticiler üzerine kurulu tipli bir hata sistemi."
locale: "tr"
canonicalId: "titan/errors/overview"
canonicalSha256: "4232f2fd219eb592"
---

# Hatalar {#errors}

Titan'da hatalar birer **değerdir** — bir kod, HTTP tarzı bir durum kodu, bir mesaj ve yapılandırılmış bir `details` nesnesi taşıyan `TitanError` (veya daraltılmış alt sınıflarından birinin) örnekleridir. Netron üzerinden kimliklerini koruyarak serileştirilirler.

Bu sayfa giriş noktasıdır. Ayrıntılar için:

- [Hiyerarşi](./hierarchy.md) — tüm hata sınıfları.
- [Üreticiler](./factories.md) — `Errors`, `NetronErrors`,
  `HttpErrors`, `AuthErrors` ad alanları.
- [Sınıflandırma](./classification.md) — telemetri ve dayanıklılık için
  hataların bölümlendirilmesi.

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

- `instanceof Error` kontrolü üçüncü taraf araçlarla uyumluluğu korur.
- `stack` özelliği korunur.
- Modern Node sürümlerindeki asenkron yığın izleri (stack trace) doğal olarak eklenir.

Hiçbir üretici uygun olmadığında doğrudan oluşturulur:

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

throw new TitanError({
  code:    ErrorCode.CONFLICT,
  message: 'Cannot delete user with active orders',
  details: { userId, orderCount: 5 },
});
```

## `ErrorCode` — evrensel sözlük {#errorcode--the-universal-vocabulary}

`ErrorCode`, çatının hataları sınıflandırmak için kullandığı enum'dur. Her
kod şunlara karşılık gelir:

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

Hata fırlatmanın standart yolu `Errors` ad alanını kullanmaktır —
doğru tiplenmiş bir `TitanError` üreten kısa üretici metotlar:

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

`Errors` ad alanında her yaygın durum için metotlar bulunur:

| Üretici | Durum | Kod |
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

- **`NetronErrors`** — aktarım katmanına özgü (`serviceNotFound`,
  `methodNotFound`, `connectionFailed`, `rpcTimeout`, …).
- **`HttpErrors`** — özellikle bir `HttpError` alt sınıfı
  istediğinizde.
- **`AuthErrors`** — `AuthError` ve `PermissionError` alt sınıfları için
  (`RateLimitError` için `Errors.tooManyRequests` / `HttpErrors.tooManyRequests`
  kullanın).

Tam API yüzeyi için [Üreticiler](./factories.md) sayfasına bakın.

## HTTP durum kodu evrenseldir {#the-http-status-code-is-universal}

Durum kodları tüm aktarım katmanları ile tüm çatılar arasındaki
köprüdür. WebSocket üzerinden hizmet verseniz bile hatanız HTTP
tarzı bir durum kodu taşır; böylece istemci (veya herhangi bir
ara yazılım) buna göre yönlendirme yapabilir.

## İstemci tarafında {#on-the-client}

Netron, hata kodunu, durumunu ve ayrıntılarını ağ üzerinden
koruyarak iletir. İstemci aynı yükle birlikte bir `TitanError`
(veya eşleşen alt sınıfını) alır:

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

Sınıf tabanlı ayrım için daha dar kapsamlı hata sınıflarına
(`HttpError`, `AuthError`, `PermissionError`, `RateLimitError`,
`AggregateError`, `DomainError`) karşı kontrol yapın — bkz.
[Hiyerarşi](./hierarchy.md).

## Dahili hatalar vs alan (domain) hataları {#internal-vs-domain-errors}

Çatının ayırt ettiği iki kategori vardır:

- **Alan (domain) hataları** — iş mantığınızdan fırlatılan `TitanError`
  (veya alt sınıflarının) örnekleridir. İstemci tarafından görülebilir.
  İstemci; bozulmamış kod, durum ve ayrıntılarla tiplenmiş hatayı alır.
- **Yerleşik / üçüncü taraf hatalar** — `toTitanError(error)` aracılığıyla dönüştürülür:
  - Zod doğrulama hataları yapılandırılmış `issues` alanıyla `400 BAD_REQUEST` hatasına dönüşür.
  - PostgreSQL `SQLSTATE` `22xxx` kodları `400`'e, `23xxx` kodları ise `409`'a dönüşür
    (istemci için güvenli şekilde maskelenmiş mesajlarla).
  - `.status` / `.statusCode` taşıyan hatalar HTTP durumlarını ve
    mesajlarını korur.
  - Programlama hataları (`TypeError`, `RangeError`, `ReferenceError`,
    `SyntaxError`), sistem hataları (`errno` / `syscall` / `ERR_*`) ve diğer
    veritabanı arızaları genel `500 INTERNAL_ERROR` yanıtları olarak maskelenir;
    böylece iç detaylar ve yığın izleri asla sızdırılmaz.
  - Bu işaretçileri taşımayan düz `new Error('...')` hataları, mesajını koruyarak
    `500 INTERNAL_ERROR` hatasına dönüşür (bu nedenle düz `Error` mesajlarının içine
    asla gizli anahtarları veya dahili dosya yollarını yerleştirmeyin).

**İstemcinin görmesi gereken hatalar için her zaman (bir üretici aracılığıyla)
`TitanError` fırlatın.** Düz `throw new Error('user not found')` ifadesi çağırana
500 olarak döner ve üzerinde işlem yapabilecekleri hiçbir yapı sunmaz.

## Yaşam döngüsü kancalarındaki hatalar {#errors-in-lifecycle-hooks}

Hata fırlatan bir yaşam döngüsü kancası ilgili aşamayı iptal eder. Hata,
başarısız olan sağlayıcı veya modül adıyla günlüğe kaydedilir ve `Application.start()`
üzerinden yeniden fırlatılır (sağlayıcı `onInit` veya modül / uygulama `onStart` için)
ya da günlüğe kaydedilip izole edilir (modül / uygulama `onStop` veya sağlayıcı `onDestroy` için).

Modül `onStart` (veya `app.onStart`) içinde yeniden denenebilir durumlar için
`@omnitron-dev/titan/utils` içindeki `computeBackoff` yardımcısını kendi yeniden
deneme döngünüzle kullanın. Geçici bir arızanın tüm başlatma sürecini çökertmesine izin vermeyin.

## Yardımcı fonksiyonlar {#helper-functions}

- `createError(options)` — `{ code, message, details, ... }` nesnesinden
  bir `TitanError` oluşturur.
- `isErrorCode(error, code)` — `error` nesnesinin `code` taşıyıp taşımadığını
  kontrol eden düz bir `boolean` döndürür (`error` için TypeScript tip daraltıcı
  görevi görmez).
- `ensureError(value)` — fırlatılan herhangi bir değeri `TitanError` türüne
  dönüştürür. Bilinmeyen değerleri yakalayan adaptörler için kullanışlıdır.
- `toTitanError(error)` — yerleşik bir `Error` (veya başka bir hata
  sınıfını) `TitanError` sınıfına dönüştürür.
- `assert(condition, errorOrMessage)` — koşul yanlış (falsy) ise bir
  `TitanError` fırlatır. Değerin tipini daraltır.

RPC yanıtları dışında yapılandırılmış ve kimlik bilgileri gizlenmiş operasyonel
hata raporlaması için `@omnitron-dev/titan/diagnostics`, `DiagnosticEvent` /
`DiagnosticSink` sözleşmesinin yanı sıra `describeError`, `redactDiagnosticText` ve
`sanitizeDiagnostic` fonksiyonlarını dışa aktarır. Bkz.
[Operasyonel tanılama](../../omnitron/diagnostics.md#one-transport-independent-contract).

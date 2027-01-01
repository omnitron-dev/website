---
sidebar_position: 3
id: "tr/titan/validation/error-handling"
slug: "/tr/docs/titan/validation/error-handling"
title: "Doğrulama Hatası Yönetimi"
description: "Doğrulama başarısız olduğunda istemcilerin gördüğü hata yapıları ve bunların nasıl şekillendirileceği."
locale: "tr"
canonicalId: "titan/validation/error-handling"
canonicalSha256: "70f48231769aff08"
---

# Doğrulama Hatası Yönetimi {#validation-error-handling}

Doğrulama hataları, hangi katmanın çalıştığına bağlı olarak iki hata yapısından birini alır:

- **Otomatik Netron RPC `@Contract` girdi doğrulaması (`validateMethodInput`)**,
  `code: ErrorCode.INVALID_ARGUMENT` (`400`), `message: 'Input validation failed'`
  ve **yalnızca** `NODE_ENV === 'development'` olduğunda doldurulan `details.fields`
  ile bir `TitanError` fırlatır (üretim ortamında asgari ayrıntı verilmesi şema
  ifşasını önler).
- **`ValidationEngine` / `ValidationMiddleware` (`@Validate` veya `@Contract`
  dekoratörlerini açıkça sarmalayan)**, yapılandırılmış alan bazlı hatalar içeren
  `ValidationError` (`422` durum kodu) fırlatır.

Bu sayfa her iki hata yapısını ve istemciye dönük doğrulama iletilerinin nasıl
özelleştirileceğini ele alır.

## Varsayılan hata yapısı {#default-error-shape}

### Otomatik Netron RPC `@Contract` hatası (`400 INVALID_ARGUMENT`) {#automatic-netron-rpc-contract-failure-400-invalidargument}

Netron'un yerleşik RPC dağıtıcısı geçersiz bir `@Contract` `input` argümanını
reddettiğinde, istemciler `ValidationError` (`422`) yerine bir `TitanError`
(`400`) alır:

```typescript
{
  name:       'TitanError',
  code:       400,                       // ErrorCode.INVALID_ARGUMENT
  httpStatus: 400,
  message:    'Input validation failed',
  details: {
    message: 'Invalid input',
    // fields is included ONLY when NODE_ENV === 'development'
    fields:  [{ path: 'email', message: 'Invalid email address', code: 'invalid_format' }],
  },
}
```

### `@omnitron-dev/titan/errors` ve `ValidationMiddleware` kaynaklı `ValidationError` (`422`) {#validationerror-422-from-omnitron-dev-titan-errors-and-validationmiddleware}

Kanonik `ValidationError` (`@omnitron-dev/titan/errors` paketinden), `TitanError`
sınıfını genişletir; dolayısıyla diğer hatalar gibi `code` / `httpStatus` /
`details` alanlarını taşır. Doğrulama sorunları `details.errors` içinde yer alır
ve her sorunun konumu **nokta ile ayrılmış bir metin olan `path`** alanındadır:

```typescript
{
  name:       'ValidationError',
  code:       422,                       // ErrorCode.VALIDATION_ERROR
  httpStatus: 422,
  message:    'Validation failed',
  details: {
    errors: [
      { path: 'email', message: 'Invalid email address', code: 'invalid_format' },
      { path: 'age',   message: 'Too small: expected number to be >=13', code: 'too_small' },
    ],
  },
  timestamp:  1747339200000,
}
```

> `@omnitron-dev/titan/validation` içindeki hafif `ValidationError` sınıfı
> (`ValidationEngine` tarafından kullanılır) bundan farklıdır: orada `code`
> `'VALIDATION_ERROR'` dizesidir, `statusCode` `422`'dir ve `toJSON()` çıktısı
> `{ code, message, errors }` döndürür. Her ikisi de sorunları `fields` yerine
> bir `errors` dizisi altında sunar.

`422` durum kodu, "sözdizimsel olarak geçerli ancak anlamsal olarak hatalı"
anlamındaki REST geleneğini izler. Hiç ayrıştırılamayan istekler için (bozuk
msgpack, bilinmeyen servis) çerçeve `400` kullanır.

## İstemci tarafında {#on-the-client-side}

Hem `ValidationError` (`422` — servisiniz kanonik bir `ValidationError`
fırlattığında veya `ValidationMiddleware` ile sarmalandığında) hem de
`ErrorCode.INVALID_ARGUMENT` (`400` — Netron'un otomatik `@Contract` girdi
denetimi bir çağrıyı reddettiğinde) durumlarını kontrol edin:

```typescript
import { ErrorCode, TitanError, ValidationError } from '@omnitron-dev/titan/errors';

try {
  await users.create(input);
} catch (e) {
  if (e instanceof ValidationError) {
    for (const err of e.validationErrors) {       // also at e.details.errors
      console.log(`field=${err.path}: ${err.message}`);
    }
  } else if (e instanceof TitanError && e.code === ErrorCode.INVALID_ARGUMENT) {
    console.log('Invalid RPC input:', e.message);
  }
}
```

Bir servis `@omnitron-dev/titan/errors` içindeki kanonik `ValidationError`
hatasını (veya Netron'un otomatik `@Contract` denetiminden gelen `TitanError`
hatasını) fırlattığında, Netron `TitanError` nesnesini serileştirir ve ikili
(binary) eşler üzerinde yeniden oluşturur (HTTP üzerinde ise `code`, `httpStatus`
ve `details` alanlarını koruyarak HTTP durum kodu + JSON gövdesine eşler).

:::caution{title="Süreç içi (in-process) çift sınıf tuzağı"}
`ValidationEngine` veya `ValidationMiddleware` (`@Validate` / `@Contract`
sarmalayıcısı) kaynaklı doğrulama hatalarını **süreç içi** yakalarken fırlatılan
nesne, `@omnitron-dev/titan/errors` içindeki `TitanError` alt sınıfı **değil**,
`@omnitron-dev/titan/validation` içindeki hafif `ValidationError` sınıfıdır.
`/errors` sınıfına karşı `e instanceof ValidationError` kontrolü süreç içi
çağrılarda `false` döndürür; `@omnitron-dev/titan/validation` içinden eşleşen
`ValidationError` sınıfını içe aktarın veya
`e?.code === 'VALIDATION_ERROR' || e?.code === ErrorCode.VALIDATION_ERROR`
koşulunu kontrol edin.
:::

## Yapılandırılmış alan hataları {#structured-field-errors}

`validationErrors` içindeki her bir girdi (`details.errors` altında yansıtılır):

| Alan       | Tür        | Anlamı                                                         |
| ---------- | ---------- | -------------------------------------------------------------- |
| `path`     | `string`   | Hatalı alana giden nokta ile ayrılmış yol (`'address.zip'`)    |
| `message`  | `string`   | İnsan tarafından okunabilir ileti (Zod veya geçersiz kılma kaynaklı) |
| `code`     | `string`   | Zod sorun kodu (`invalid_format`, `too_small`)                 |
| `expected` | `unknown?` | Beklenen değer (uygulanabilir olduğunda)                       |
| `received` | `unknown?` | Alınan değer (uygulanabilir olduğunda)                         |

`path`, Zod sorun yolunun `.` ile birleştirilmesiyle oluşturulur — böylece iç
içe alanlar `'address.zip'` biçiminde görünür. Ön yüz formları bunu doğrudan
kullanabilir:

```typescript
catch (e) {
  if (e instanceof ValidationError) {
    e.validationErrors.forEach((err) => {
      form.setFieldError(err.path, err.message);
    });
  }
}
```

## İletileri özelleştirme {#customising-messages}

Zod üzerinden alan bazlı iletiler:

```typescript
const Schema = z.object({
  email: z.string().email({ message: 'Please enter a valid email address.' }),
  age:   z.number().int().min(13, { message: 'You must be 13 or older.' }),
});
```

Veya özel bir hata haritası (error map) aracılığıyla genel olarak:

```typescript
import { z } from '@omnitron-dev/titan/validation';

// zod 4: the map takes ONE argument. A second parameter makes the function
// unassignable to `$ZodErrorMap`, and there is no `ctx.defaultError` — return
// `undefined` to fall through to zod's own message.
z.setErrorMap((issue) => {
  if (issue.code === 'invalid_format' && issue.format === 'email') {
    return { message: 'Bad email.' };
  }
  return undefined;
});
```

## İstemci biçimlerine dönüştürme {#translating-to-client-formats}

Kanonik `ValidationError`, yaygın biçimler ve alan bazlı sorgular için yardımcı
yöntemlere sahiptir:

```typescript
const e = ...; // ValidationError instance

e.getSimpleFormat();
// { code: 'VALIDATION_ERROR', message, errors: ['Invalid email format', …] }

e.getDetailedFormat();
// { code: 'VALIDATION_ERROR', message, errors: [{ path, message, code, expected?, received? }, …] }

e.hasFieldError('email');   // boolean
e.getFieldErrors('email');  // [{ message, code }, …]
```

(`getSimpleFormat` / `getDetailedFormat` ayrıca bir API yanıt gövdesine koymak
için en uygun yöntemlerdir.)

## Doğrulama ve alan (domain) hataları {#validation-vs-domain-errors}

Karıştırılması kolay iki hata kategorisi vardır:

- **`ValidationError`** — girdi şemayla eşleşmiyor. Durum kodu 422. İstemci
  girdiyi düzeltmelidir.
- **Çakışma / alan (domain) hatası** — girdi şemayla eşleşiyor ancak
  uygulanamıyor (e-posta adresi zaten alınmış, sipariş zaten kargolanmış).
  Durum kodu 409; `Errors.conflict(...)` (`ErrorCode.CONFLICT` içeren bir
  `TitanError`) veya bir `DomainError` ile fırlatılır. İstemci farklı bir
  girdiyle yeniden denemeli ya da alana özgü bir ileti göstermelidir.

Doğru olanı kullanın. "E-posta zaten alınmış" durumu için `ValidationError`
fırlatmak, istemciye "e-postanız hatalı biçimlendirilmiş" demek anlamına gelir ki
bu yanlıştır.

```typescript
@Public()
@Validate({ input: CreateUserSchema })
async create(input: z.infer<typeof CreateUserSchema>) {
  const existing = await this.repo.findByEmail(input.email);
  if (existing) throw Errors.conflict('email already registered', { email: input.email });
  // … create user
}
```

## Anti-pattern'ler {#anti-patterns}

- **`ValidationError` yakalayıp `Error` olarak yeniden fırlatmak.**
  Yapılandırılmış ayrıntıyı siler; istemci anlaşılmaz bir 500 hatası görür.
- **Yöntem gövdesinde manuel doğrulama yapmak.** Önceden derlenmiş
  doğrulayıcının performans kazancını boşa çıkarır ve şemayı kopyalar.
  `@Validate` veya `@Contract` kullanın.
- **Doğrulama hatalarını başarılı dönüş değeri olarak döndürmek.** İçinde
  `errors` dizisi bulunan bir 200 yanıtı, istemciyi hem HTTP durumunu hem de
  gövdeyi kontrol etmeye zorlar. Hatayı fırlatın; başarısızlığı çerçevenin
  bildirmesine izin verin.

→ [Doğrulama Genel Bakışı](./overview.md) sayfasına geri dönün.

## Reddedilen HTTP yüklemeleri {#rejected-http-uploads}

Yerel Node HTTP aktarımı, beyan edilen uzunluk veya akış halindeki gövde
`maxRequestSize` sınırını aştığında servisi çağırmadan önce ilişkili bir `413`
yanıtı döndürür. Parçalarını bellekte tutmadan kalan girdiyi atar. Reddi
gönderdikten hemen sonra soketi kapatmak, hâlâ devam etmekte olan bir yüklemeyi
sıfırlayabilir ve istemcinin HTTP sonucu yerine `EPIPE` veya `ECONNRESET`
görmesine neden olabilir. Bu nedenle aktarım, istenen kapatma işleminden önce
yanıt ve istek yönlerinin tamamlanmasına izin verir.

Reddedilen yüklemeler `requestTimeout` ile sınırlı kalmaya devam eder; olağan
istek yürütmesi bu zaman aşımını açıkça devre dışı bırakmış olsa bile,
reddedilen bir gövdenin bertarafı normal 30 saniyelik varsayılan süreyle
sınırlandırılır. Yüklemeyi hiç tamamlamayan bir istemci, reddedilen bu isteği
sonsuza kadar açık tutamaz. Kabul sınırları ile servis doğrulaması birbirinden
bağımsızdır.

---
sidebar_position: 3
id: "tr/titan/validation/error-handling"
slug: "/tr/docs/titan/validation/error-handling"
title: "Doğrulama Hatası İşleme"
description: "Doğrulama başarısız olduğunda istemcilerin ne gördüğü ve bunun nasıl şekillendirileceği."
locale: "tr"
canonicalId: "titan/validation/error-handling"
canonicalSha256: "a9fb770b00921c71"
---

# Doğrulama Hatası İşleme {#validation-error-handling}

Doğrulama hataları, hangi katmanın çalıştığına bağlı olarak iki hata yapısından birini alır:

- **Otomatik Netron RPC `@Contract` girdi doğrulaması (`validateMethodInput`)**,
  `code: ErrorCode.INVALID_ARGUMENT` (`400`) ve
  `message: 'Input validation failed'` ile bir `TitanError` fırlatır;
  `details.fields` alanı **yalnızca** `NODE_ENV === 'development'` olduğunda
  doldurulur (üretim ortamındaki minimum ayrıntılar şema bilgisinin sızmasını
  önler).
- **`ValidationEngine` / `ValidationMiddleware` (`@Validate` veya `@Contract`
  öğelerini açıkça sarmalayan)**, yapılandırılmış alan bazlı hatalar içeren
  `ValidationError` (durum `422`) fırlatır.

Bu sayfa her iki hata yapısını ve istemciye dönük doğrulama mesajlarının
nasıl özelleştirileceğini kapsar.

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
    message: 'Request data does not match expected format',
    // fields is a string[] of dotted field paths, included ONLY when NODE_ENV === 'development'
    fields:  ['email'],
  },
}
```

### `@omnitron-dev/titan/errors` ve `ValidationMiddleware` kaynaklı `ValidationError` (`422`) {#validationerror-422-from-omnitron-dev-titan-errors-and-validationmiddleware}

Kanonik `ValidationError` (`@omnitron-dev/titan/errors` modülünden)
`TitanError` sınıfından türetilir, bu nedenle diğer hatalar gibi `code` /
`httpStatus` / `details` alanlarını taşır. Doğrulama sorunları
`details.errors` içinde yer alır ve her sorunun konumu **noktalı dize
biçiminde bir `path`** ile ifade edilir:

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

> `@omnitron-dev/titan/validation` içindeki hafif `ValidationError`
> (`ValidationEngine` tarafından kullanılan) bundan farklıdır: orada `code`
> değeri `'VALIDATION_ERROR'` dizesi, `statusCode` değeri `422`'dir ve
> `toJSON()` çıktısı `{ code, message, errors }` üretir. Her ikisi de
> sorunları `fields` yerine `errors` dizisi altında sunar.

`422` durum kodu, "sözdizimsel olarak geçerli ancak anlamsal olarak hatalı"
durumları ifade eden REST geleneğini izler. Hiç ayrıştırılamayan istekler için
(hatalı biçimlendirilmiş msgpack, bilinmeyen servis) çerçeve `400` kullanır.

## İstemci tarafında {#on-the-client-side}

Hem `ValidationError` (`422`, servisiniz kanonik bir `ValidationError`
fırlattığında veya `ValidationMiddleware` ile sarmaladığında) hem de
`ErrorCode.INVALID_ARGUMENT` (`400`, Netron'un otomatik `@Contract` girdi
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

Bir servis `@omnitron-dev/titan/errors` modülünden kanonik `ValidationError`
(veya Netron'un otomatik `@Contract` denetiminden `TitanError`)
fırlattığında, Netron `TitanError` nesnesini serileştirir ve ikili eşler
üzerinde yeniden oluşturur (HTTP üzerinde ise `code`, `httpStatus` ve
`details` alanlarını koruyarak HTTP durum kodu + JSON gövdesine eşler).

:::caution{title="Süreç içi çift sınıf tuzağı"}
Doğrulama hatalarını (`@Validate` / `@Contract` öğelerini sarmalayan)
`ValidationEngine` veya `ValidationMiddleware` üzerinden **süreç içi
(in-process)** olarak yakaladığınızda, fırlatılan nesne
`@omnitron-dev/titan/validation` içindeki hafif `ValidationError` sınıfıdır —
`@omnitron-dev/titan/errors` içindeki `TitanError` alt sınıfı **değildir**.
`/errors` sınıfına karşı `e instanceof ValidationError` denetimi süreç
içinde `false` döndürür; `@omnitron-dev/titan/validation` modülünden
eşleşen `ValidationError` sınıfını içe aktarın veya
`e?.code === 'VALIDATION_ERROR' || e?.code === ErrorCode.VALIDATION_ERROR`
koşulunu kontrol edin.
:::

## Yapılandırılmış alan hataları {#structured-field-errors}

`validationErrors` içindeki (`details.errors` altında yansıtılan) her bir girdi:

| Alan       | Tür        | Anlam                                                            |
| ---------- | ---------- | ---------------------------------------------------------------- |
| `path`     | `string`   | Hatalı alana giden noktalı yol (`'address.zip'`)                 |
| `message`  | `string`   | İnsan tarafından okunabilir mesaj (Zod'dan veya geçersiz kılmadan) |
| `code`     | `string`   | Zod sorun kodu (`invalid_format`, `too_small`)                   |
| `expected` | `unknown?` | Beklenen değer (uygulanabilir olduğunda)                         |
| `received` | `unknown?` | Alınan değer (uygulanabilir olduğunda)                           |

`path`, Zod sorun yolunun `.` ile birleştirilmesiyle oluşturulur — bu nedenle
iç içe alanlar `'address.zip'` şeklinde okunur. Ön yüz formları bunu doğrudan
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

## Mesajları özelleştirme {#customising-messages}

Zod üzerinden alan bazlı mesajlar:

```typescript
const Schema = z.object({
  email: z.string().email({ message: 'Please enter a valid email address.' }),
  age:   z.number().int().min(13, { message: 'You must be 13 or older.' }),
});
```

Veya özel bir hata haritası aracılığıyla genel olarak:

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

## İstemci formatlarına dönüştürme {#translating-to-client-formats}

Kanonik `ValidationError`, yaygın formatlar ve alan bazlı sorgular için
yardımcı metotlara sahiptir:

```typescript
const e = ...; // ValidationError instance

e.getSimpleFormat();
// { code: 'VALIDATION_ERROR', message, errors: ['Invalid email format', …] }

e.getDetailedFormat();
// { code: 'VALIDATION_ERROR', message, errors: [{ path, message, code, expected?, received? }, …] }

e.hasFieldError('email');   // boolean
e.getFieldErrors('email');  // [{ message, code }, …]
```

(`getSimpleFormat` / `getDetailedFormat`, bir API yanıt gövdesine koymak için
de doğru seçenektir.)

## Doğrulama hataları ve alan (domain) hataları {#validation-vs-domain-errors}

İki hata kategorisini birbirine karıştırmak kolaydır:

- **`ValidationError`** — girdi şemayla eşleşmiyor. Durum kodu 422. İstemci
  girdiyi düzeltmelidir.
- **Çakışma / alan (domain) hatası** — girdi şemayla eşleşir ancak
  uygulanamaz (e-posta zaten alınmış, sipariş zaten kargolanmış). Durum kodu
  409; `Errors.conflict(...)` (`ErrorCode.CONFLICT` içeren bir `TitanError`)
  veya bir `DomainError` aracılığıyla fırlatılır. İstemci farklı bir girdiyle
  yeniden denemeli veya alana özgü bir mesaj göstermelidir.

Doğru olanı kullanın. "E-posta zaten alınmış" durumu için `ValidationError`
fırlatmak istemciye "e-postanız hatalı biçimlendirilmiş" mesajını verir ki bu
yanlıştır.

```typescript
@Public()
@Validate({ input: CreateUserSchema })
async create(input: z.infer<typeof CreateUserSchema>) {
  const existing = await this.repo.findByEmail(input.email);
  if (existing) throw Errors.conflict('email already registered', { email: input.email });
  // … create user
}
```

## Kaçınılması gereken yaklaşımlar {#anti-patterns}

- **`ValidationError` yakalayıp `Error` olarak yeniden fırlatmak.**
  Yapılandırılmış ayrıntıyı ortadan kaldırır; istemci belirsiz bir 500 hatası
  görür.
- **Metot gövdesinde manuel doğrulama yapmak.** Önceden derlenmiş
  doğrulayıcının performans kazancını boşa çıkarır ve şemayı yineler.
  `@Validate` veya `@Contract` kullanın.
- **Doğrulama hatalarını başarı değeri olarak döndürmek.** `errors` dizisi
  içeren bir 200 yanıtı, istemcinin hem HTTP durumunu hem de gövdeyi kontrol
  etmesini gerektirir. Hatayı fırlatın; başarısızlığı çerçevenin bildirmesine
  izin verin.

→ [Doğrulamaya Genel Bakış](./overview.md) sayfasına dönün.

## Reddedilen HTTP yüklemeleri {#rejected-http-uploads}

Yerel Node HTTP aktarımı, bildirilen uzunluk veya akış halindeki gövde
`maxRequestSize` değerini aştığında bir servisi çağırmadan önce ilişkili bir
`413` yanıtı döndürür. Kalan girdiyi parçalarını bellekte tutmadan atar.
Ret yanıtını gönderdikten hemen sonra soketi kapatmak hâlâ devam eden bir
yüklemeyi sıfırlayabilir ve istemcinin HTTP sonucu yerine `EPIPE` veya
`ECONNRESET` görmesine neden olabilir. Bu nedenle aktarım katmanı, istenen
kapatma işleminden önce yanıt ve istek yönlerinin tamamlanmasına izin verir.

Reddedilen yüklemeler `requestTimeout` ile sınırlandırılmaya devam eder;
normal istek yürütmesi bu zaman aşımını açıkça devre dışı bırakmış olsa bile,
reddedilen bir gövdenin bertaraf edilmesini standart 30 saniyelik varsayılan
süre sınırlar. Yüklemeyi hiç tamamlamayan bir istemci, reddedilen o isteği
süresiz olarak canlı tutamaz. Kabul sınırları ve servis doğrulaması
birbirinden bağımsız kalır.

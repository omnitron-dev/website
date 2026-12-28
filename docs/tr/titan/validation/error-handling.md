---
sidebar_position: 3
id: "tr/titan/validation/error-handling"
slug: "/tr/docs/titan/validation/error-handling"
title: "Doğrulama Hata Yönetimi"
description: "Doğrulama başarısız olduğunda istemcilerin ne gördüğü ve bunun nasıl şekillendirileceği."
locale: "tr"
canonicalId: "titan/validation/error-handling"
canonicalSha256: "48a521823c61380a"
---

# Doğrulama Hata Yönetimi {#validation-error-handling}

Doğrulama başarısız olduğunda framework bir `ValidationError` fırlatır.
İstemci, ağ üzerinden aynı yük (payload) ile aynı sınıfı alır.
Bu sayfa, hatanın içinde nelerin bulunduğunu ve istemciye dönen yapının
nasıl özelleştirileceğini kapsar.

## Varsayılan hata yapısı {#default-error-shape}

Kanonik `ValidationError` (`@omnitron-dev/titan/errors` içinden),
`TitanError` sınıfından türetilmiştir; bu nedenle diğer tüm hatalar gibi
`code` / `httpStatus` / `details` alanlarını taşır. Doğrulama sorunları
`details.errors` içinde yer alır ve her sorunun konumu **noktalı dize biçiminde bir `path`** değeridir:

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
> (`ValidationEngine` tarafından kullanılır) bundan farklıdır: orada
> `code` değeri `'VALIDATION_ERROR'` dizesi, `statusCode` değeri `422`dir
> ve `toJSON()` çıktısı `{ code, message, errors }` biçimindedir. Her ikisi de
> sorunları `fields` altında değil, bir `errors` dizisi altında sunar.

`422` durum kodu, "sözdizimsel olarak geçerli ancak anlamsal olarak hatalı"
durumu için REST standardını izler. Hiç ayrıştırılamayan istekler için
(bozuk msgpack, bilinmeyen servis) framework `400` kullanır.

## İstemci tarafında {#on-the-client-side}

```typescript
import { ValidationError } from '@omnitron-dev/titan/errors';

try {
  await users.create(input);
} catch (e) {
  if (e instanceof ValidationError) {
    for (const err of e.validationErrors) {       // also at e.details.errors
      console.log(`field=${err.path}: ${err.message}`);
    }
  }
}
```

Hata ağ üzerinden korunur — Netron, `TitanError` nesnesini serileştirir
ve aynı sınıf olarak yeniden oluşturur (hiyerarşi `@omnitron-dev/netron-protocol`
üzerinden paylaşılır); böylece `code`, `httpStatus` ve `details` bozulmadan kalır.

:::caution{title="Süreç içi çift sınıf tuzağı"}
Doğrulama hatalarını **süreç içinde** (Netron ağ serileştirme/deserileştirme
dışında) yakalarken, `ValidationEngine`, `@Validate` ve `@Contract`
`@omnitron-dev/titan/errors` içindeki `TitanError` alt sınıfını **değil**,
`@omnitron-dev/titan/validation` içindeki hafif `ValidationError` sınıfını
fırlatır. Süreç içinde `/errors` sınıfına karşı `e instanceof ValidationError`
kontrolü `false` döner; eşleşen `ValidationError` sınıfını
`@omnitron-dev/titan/validation` içinden içe aktarın veya
`e?.code === 'VALIDATION_ERROR' || e?.code === ErrorCode.VALIDATION_ERROR`
şeklinde kontrol edin.
:::

## Yapılandırılmış alan hataları {#structured-field-errors}

`validationErrors` içindeki her girdi (`details.errors` içinde de birebir yansıtılır):

| Alan       | Tür        | Anlamı                                                     |
| ---------- | ---------- | ---------------------------------------------------------- |
| `path`     | `string`   | Hatalı alana giden noktalı yol (`'address.zip'`)           |
| `message`  | `string`   | İnsan tarafından okunabilir mesaj (Zod veya geçersiz kılma) |
| `code`     | `string`   | Zod sorun kodu (`invalid_format`, `too_small`)             |
| `expected` | `unknown?` | Beklenen değer (uygulanabilir olduğunda)                   |
| `received` | `unknown?` | Alınan değer (uygulanabilir olduğunda)                     |

`path`, Zod sorun yolunun `.` ile birleştirilmesiyle oluşturulur — böylece iç içe
alanlar `'address.zip'` gibi okunur. Frontend formları bunu doğrudan kullanabilir:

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

(`getSimpleFormat` / `getDetailedFormat` ayrıca bir API yanıt gövdesine
koymak için doğru seçeneklerdir.)

## Doğrulama hataları ve alan (domain) hataları {#validation-vs-domain-errors}

Kolayca karıştırılabilen iki hata kategorisi vardır:

- **`ValidationError`** — girdi şemayla eşleşmiyor. Durum kodu
  422. İstemci girdiyi düzeltmelidir.
- **Çakışma / alan (domain) hatası** — girdi şemayla eşleşiyor ancak
  uygulanamıyor (e-posta zaten alınmış, sipariş zaten kargoya verilmiş).
  Durum kodu 409; `Errors.conflict(...)` (`ErrorCode.CONFLICT` içeren bir
  `TitanError`) veya bir `DomainError` ile fırlatılır. İstemci farklı bir
  girdiyle yeniden denemeli veya bir alan mesajı göstermelidir.

Doğru olanı kullanın. "E-posta zaten alınmış" durumu için `ValidationError`
fırlatmak, istemciye "e-postanızın biçimi bozuk" demektir ki bu yanlıştır.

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
- **Metot gövdesinde manuel olarak doğrulama yapmak.** Önceden derlenmiş
  doğrulayıcının performans kazancını ortadan kaldırır ve şemayı yineler.
  `@Validate` veya `@Contract` kullanın.
- **Doğrulama hatalarını başarılı dönüş değeri olarak döndürmek.** İçinde
  `errors` dizisi olan bir 200 yanıtı, istemcinin hem HTTP durumunu hem de
  gövdeyi kontrol etmesini gerektirir. Hatayı fırlatın; başarısızlığı
  framework'ün bildirmesine izin verin.

→ [Doğrulama Genel Bakış](./overview.md) sayfasına dönün.

## Reddedilen HTTP yüklemeleri {#rejected-http-uploads}

Yerel Node HTTP aktarımı, bildirilen uzunluk veya akış halindeki gövde
`maxRequestSize` sınırını aştığında, bir servisi çağırmadan önce ilişkili
bir `413` yanıtı döndürür. Kalan girdiyi parçalarını bellekte tutmadan
atar. Reddi gönderdikten hemen sonra soketi kapatmak, hala devam eden bir
yüklemeyi sıfırlayarak istemcinin HTTP sonucu yerine `EPIPE` veya
`ECONNRESET` görmesine neden olabilir. Bu nedenle aktarım katmanı, istenen
kapatma işleminden önce yanıt ve istek yönlerinin tamamlanmasına izin verir.

Reddedilen yüklemeler `requestTimeout` ile sınırlı kalmaya devam eder;
normal istek yürütmesi bu zaman aşımını açıkça devre dışı bırakmışsa,
reddedilen gövdenin elden çıkarılmasını yine normal 30 saniyelik varsayılan
süre sınırlar. Yüklemeyi hiç tamamlamayan bir istemci, reddedilen bu isteği
süresiz olarak canlı tutamaz. Kabul sınırları ve servis doğrulaması birbirinden
bağımsız kalır.

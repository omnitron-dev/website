---
sidebar_position: 3
id: "tr/titan/validation/error-handling"
slug: "/tr/docs/titan/validation/error-handling"
title: "Doğrulama Hatası Yönetimi"
description: "Doğrulama başarısız olduğunda istemcilerin gördükleri — ve bunların nasıl şekillendirileceği."
locale: "tr"
canonicalId: "titan/validation/error-handling"
canonicalSha256: "5739b2e9c6766fe3"
---

# Doğrulama Hatası Yönetimi {#validation-error-handling}

Doğrulama başarısız olduğunda, çatı bir `ValidationError` fırlatır. İstemci,
ağ üzerinden aynı yük ile aynı sınıfı alır. Bu sayfa, hatanın neleri
içerdiğini ve istemciye dönük yapının nasıl özelleştirileceğini kapsar.

## Varsayılan hata yapısı {#default-error-shape}

Kurallı (canonical) `ValidationError` (`@omnitron-dev/titan/errors` içinden),
`TitanError` sınıfından türetilmiştir; bu nedenle diğer tüm hatalar gibi
`code` / `httpStatus` / `details` alanlarını taşır. Doğrulama sorunları
`details.errors` içinde yer alır ve her sorunun konumu **noktayla ayrılmış
bir `path` dizesidir**:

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
> (`ValidationEngine` tarafından kullanılır) farklılık gösterir: burada
> `code` `'VALIDATION_ERROR'` dizesidir, `statusCode` ise `422`
> değerindedir ve `toJSON()` çıktısı `{ code, message, errors }`
> biçimindedir. Her ikisi de sorunları `fields` altında değil, bir
> `errors` dizisi altında sunar.

`422` durum kodu, "sözdizimsel olarak geçerli ancak anlamsal olarak hatalı"
durumu için REST geleneğini izler. Hiç ayrıştırılamayan istekler için
(bozuk msgpack, bilinmeyen servis) çatı `400` kullanır.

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

Hata ağ boyunca korunur — Netron, `TitanError` nesnesini serileştirir
ve aynı sınıf olarak yeniden oluşturur (sınıf hiyerarşisi
`@omnitron-dev/netron-protocol` üzerinden paylaşılır); böylece `code`,
`httpStatus` ve `details` bozulmadan kalır.

## Yapılandırılmış alan hataları {#structured-field-errors}

`validationErrors` içindeki her bir öğe (`details.errors` içinde de yansıtılır):

| Alan       | Tür        | Anlam                                                      |
| ---------- | ---------- | ---------------------------------------------------------- |
| `path`     | `string`   | Hatalı alana giden noktalı yol (`'address.zip'`)           |
| `message`  | `string`   | İnsan tarafından okunabilir mesaj (Zod veya geçersiz kılma) |
| `code`     | `string`   | Zod sorun kodu (`invalid_format`, `too_small`)             |
| `expected` | `unknown?` | Beklenen değer (uygulanabilir olduğunda)                   |
| `received` | `unknown?` | Alınan değer (uygulanabilir olduğunda)                     |

`path`, Zod sorun yolunun `.` ile birleştirilmesiyle oluşturulur — bu
nedenle iç içe geçmiş alanlar `'address.zip'` gibi görünür. Ön uç (frontend)
formları bunu doğrudan kullanabilir:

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

Zod aracılığıyla alan bazlı mesajlar:

```typescript
const Schema = z.object({
  email: z.string().email({ message: 'Please enter a valid email address.' }),
  age:   z.number().int().min(13, { message: 'You must be 13 or older.' }),
});
```

Veya özel bir hata eşlemesi (error map) aracılığıyla genel olarak:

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

Kurallı `ValidationError`, yaygın biçimler ve alan bazlı sorgular için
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

(`getSimpleFormat` / `getDetailedFormat`, bir API yanıt gövdesine koymak
için de doğru seçeneklerdir.)

## Doğrulama ve alan (domain) hataları karşılaştırması {#validation-vs-domain-errors}

Karıştırılması kolay iki hata kategorisi vardır:

- **`ValidationError`** — girdi şemayla eşleşmiyor. Durum kodu 422.
  İstemci girdiyi düzeltmelidir.
- **Çakışma / alan (domain) hatası** — girdi şemayla eşleşiyor ancak
  uygulanamıyor (e-posta zaten alınmış, sipariş zaten kargolanmış).
  Durum kodu 409; `Errors.conflict(...)` (`ErrorCode.CONFLICT` içeren
  bir `TitanError`) veya bir `DomainError` ile fırlatılır. İstemci farklı
  bir girdiyle yeniden denemeli veya bir alan mesajı göstermelidir.

Doğru olanı kullanın. "E-posta zaten alınmış" durumu için `ValidationError`
fırlatmak istemciye "e-postanız hatalı biçimlendirilmiş" mesajını verir
ki bu yanlıştır.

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
  Yapılandırılmış ayrıntıyı ortadan kaldırır; istemci belirsiz bir 500
  hatası görür.
- **Doğrulamayı metot gövdesinde manuel olarak yapmak.** Önceden
  derlenmiş doğrulayıcının performans kazanımını boşa çıkarır ve şemayı
  yineler. `@Validate` veya `@Contract` kullanın.
- **Doğrulama hatalarını başarılı değerler olarak döndürmek.** `errors`
  dizisi içeren bir 200 yanıtı, istemcinin hem HTTP durumunu hem de
  gövdeyi kontrol etmesini gerektirir. Hatayı fırlatın; başarısızlığı
  çatının bildirmesine izin verin.

→ [Doğrulama Genel Bakışı](./overview.md) sayfasına dönün.

## Reddedilen HTTP yüklemeleri {#rejected-http-uploads}

Yerel Node HTTP aktarımı, bildirilen uzunluk veya akış gövdesi
`maxRequestSize` sınırını aştığında, bir servisi çağırmadan önce
ilişkilendirilmiş bir `413` yanıtı döndürür. Kalan girdiyi parçalarını
tutmadan atar. Reddi gönderdikten hemen sonra soketi kapatmak, hâlâ
devam etmekte olan bir yüklemeyi sıfırlayabilir ve istemcinin HTTP sonucu
yerine `EPIPE` veya `ECONNRESET` görmesine neden olabilir. Bu nedenle
aktarım, talep edilen bir kapatmadan önce yanıt ve istek yönlerinin
tamamlanmasına izin verir.

Reddedilen yüklemeler `requestTimeout` ile sınırlı kalır; normal istek
yürütmesi bu zaman aşımını açıkça devre dışı bırakmış olsa bile,
reddedilen bir gövdenin bertaraf edilmesi yine normal 30 saniyelik
varsayılan süreyle sınırlandırılır. Yüklemeyi hiçbir zaman tamamlamayan
bir istemci, bu reddedilen isteği süresiz olarak canlı tutamaz. Kabul
sınırları ve servis doğrulaması birbirinden bağımsız kalır.

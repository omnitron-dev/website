---
sidebar_position: 1
id: "tr/titan/validation/overview"
slug: "/tr/docs/titan/validation/overview"
title: "Doğrulama"
description: "Servis sınırında şema güdümlü girdi doğrulaması."
locale: "tr"
canonicalId: "titan/validation/overview"
canonicalSha256: "ce52c913af4b15cd"
---

# Doğrulama {#validation}

Bir servisin işi, aldığı girdilere güvenebilmektir. Bunun için çerçevenin,
girdilerin sahip olması gereken *yapıyı* bilmesi gerekir. Titan'ın
doğrulama sistemi servis sınırında Zod şemalarını kullanır —
bildirimsel, hızlı ve tür güvenli.

## Titan neleri doğrular {#what-titan-validates}

Varsayılan olarak, **yalnızca sizin istediklerinizi**. Titan her parametreyi
otomatik olarak doğrulamaz — bu, tür sisteminin halihazırda güvence verdiği
durumlarda bile her metot için bir şema tanımlamanızı zorunlu kılardı.

Doğrulamanın karşılığını verdiği yerler:

| Sınır                                                           | Doğrula      |
| --------------------------------------------------------------- | ------------ |
| Bir Netron istemcisinden çağrılan `@Public` metot               | Evet         |
| Süreç içi başka bir `@Service` tarafından çağrılan dahili metot | İsteğe bağlı |
| Sınıf içindeki private yardımcı metot                           | Hayır        |
| Yapıcı (constructor) parametreleri                              | Hayır        |

Genel kural şudur: *güven sınırlarında* doğrulama yapın. Bir `@Public` metot
temel güven sınırıdır; ağ üzerinden gelen her veri, bir şemaya göre
ayrıştırılana kadar güvenilmez kabul edilir.

## Minimal örnek {#the-minimal-example}

```typescript
import { z } from '@omnitron-dev/titan/validation';
import { Validate } from '@omnitron-dev/titan/decorators';

const CreateUserSchema = z.object({
  email: z.string().email(),
  name:  z.string().min(1).max(120),
  age:   z.number().int().min(13).optional(),
});

@Service('users@1.0.0')
class UsersService {
  // @Validate is a METHOD decorator taking a MethodContract
  // ({ input, output?, options? }) — not a parameter decorator.
  @Public()
  @Validate({ input: CreateUserSchema })
  async create(input: z.infer<typeof CreateUserSchema>) {
    // The first argument is parsed and trusted here.
    // The TypeScript type matches the schema exactly.
    return this.repo.create(input);
  }
}
```

`@Validate`, metodun **ilk argümanını** `input` şemasına göre doğrular.
Yaygın kullanım senaryoları için `@ValidateInput(schema, options?)` ve
`@ValidateOutput(schema, options?)` kısaltmaları mevcuttur.

`create` metodunun gövdesi yalnızca girdi doğrulamayı geçerse çalışır.
Aksi halde çağıran taraf, şemanın alan düzeyindeki hata mesajlarını içeren
tür güvenli bir `ValidationError` alır.

## Doğrulama nasıl çalışır {#how-validation-runs}

```mermaid
flowchart LR
  Wire[Bytes arrive] --> Decode[msgpack decode]
  Decode --> Lookup[Service descriptor lookup]
  Lookup --> Validate{"@Validate / @Contract"}
  Validate -- valid --> Body[Method body runs]
  Validate -- invalid --> Err[ValidationError 422]
  Body --> Output[Result]
  Output --> Encode[msgpack encode]
  Err --> Encode
  Encode --> WireOut[Bytes sent]
```

Doğrulama, Netron çağrı yönlendirmesinin (dispatch) bir parçası olarak
metot gövdesinden **önce** gerçekleşir:

1. Taşıma katmanı baytları alır.
2. msgpack, veriyi çağrının argüman nesnesine çözer.
3. `@Validate({ input })` (veya sınıf düzeyinde bir `@Contract`),
   şemayı metodun ilk argümanı üzerinde çalıştırır.
4. Başarılı olursa: ayrıştırılmış (ve varsa dönüştürülmüş) değer ham
   girdinin yerini alır. Metot gövdesi bu güvenilir değerle çalışır.
5. Başarısız olursa: istemciye bir `ValidationError` geri gönderilir.
   Metot gövdesi çalıştırılmaz.

Şema her çağrıda değil, dekoratör aşamasında **önceden derlenir**.
Tipik şemalar için çağrı başına doğrulama ek yükü mikrosaniyeler düzeyindedir.

## Neleri ifade edebilirsiniz {#what-you-can-express}

Zod size eksiksiz bir araç seti sunar:

- İlkel türler (`string`, `number`, `boolean`, `date`).
- Bileşik türler (`object`, `array`, `tuple`, `union`, `intersection`).
- Kısıtlamalar ve ince ayarlar (`min`, `max`, `regex`, `email`, özel doğrulama fonksiyonları).
- Dönüşümler (`trim`, `toLowerCase`, özel dönüştürme işlevleri).
- Ayrıştırılmış birleşimler (`z.discriminatedUnion`).
- Özyinelemeli şemalar (`z.lazy`).
- Markalı türler (`.brand<'UserId'>`).

```typescript
const OrderSchema = z.object({
  id:        z.string().uuid(),
  items:     z.array(z.object({
    productId: z.string(),
    quantity:  z.number().int().positive(),
  })).min(1),
  payment:   z.discriminatedUnion('method', [
    z.object({ method: z.literal('card'),    last4: z.string().length(4) }),
    z.object({ method: z.literal('bank'),    iban:  z.string() }),
  ]),
  metadata:  z.record(z.string(), z.unknown()).optional(),
});
```

Metot gövdenizin gördüğü TypeScript türü, `z.infer<typeof OrderSchema>` türüdür.

## Doğrulama sonucu seçenekleri {#validation-result-options}

Davranış, sözleşmenin `options` (`ValidationOptions`) ayarıyla kontrol edilir.
`mode` alanı, bilinmeyen anahtarların nasıl ele alınacağını belirler:

```typescript
@Validate({ input: Schema, options: { mode: 'strip' } })        // unknown keys dropped
@Validate({ input: Schema, options: { mode: 'passthrough' } })  // unknown keys preserved
@Validate({ input: Schema, options: { mode: 'strict' } })       // unknown keys rejected
```

Diğer `ValidationOptions` seçenekleri arasında `abortEarly`, `coerce`,
`errorFormat` (`'simple' | 'detailed'`), `errorMap` ve
`cacheValidators` yer alır. Kesin varsayılan davranış şemaya bağlıdır (yalın bir
`z.object`, `.strict()`/`.passthrough()` uygulanmadıkça bilinmeyen anahtarları
temizler); üretim API'leri için bu davranışı açıkça belirtin.

## Okumaya devam edin {#read-on}

| Sayfa                                        | Ne zaman okunmalı                                       |
| -------------------------------------------- | ------------------------------------------------------- |
| [Sözleşmeler](./contracts.md)                | Metot bazında girdi + çıktı şemalarının sözleşme tanımı |
| [Hata Yönetimi](./error-handling.md)         | Doğrulama başarısız olduğunda istemcilerin ne gördüğü   |

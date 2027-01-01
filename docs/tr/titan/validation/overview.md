---
sidebar_position: 1
id: "tr/titan/validation/overview"
slug: "/tr/docs/titan/validation/overview"
title: "Doğrulama"
description: "Servis sınırında şema odaklı girdi doğrulama."
locale: "tr"
canonicalId: "titan/validation/overview"
canonicalSha256: "7c3b1fb5a1c2706a"
---

# Doğrulama {#validation}

Bir servisin görevi girdilerine güvenmektir. Bunun için framework'ün,
girdilerin sahip olması gereken *yapıyı* (*shape*) bilmesi gerekir. Titan'ın
doğrulama sistemi servis sınırında Zod şemalarını kullanır —
bildirimsel, hızlı ve tip güvenli.

## Titan neleri doğrular {#what-titan-validates}

Varsayılan olarak, **yalnızca sizin istediğiniz şeyleri**. Titan her
parametreyi otomatik olarak doğrulamaz — aksi halde, tip sistemi size
zaten bu garantiyi verdiğinde bile her metot için bir şema tanımlamak
zorunda kalırdınız.

Doğrulamanın karşılığını verdiği noktalar:

| Sınır                                                               | Doğrula      |
| ------------------------------------------------------------------- | ------------ |
| Bir Netron istemcisinden çağrılan `@Public` metot                   | Evet         |
| Aynı süreç içinde başka bir `@Service` tarafından çağrılan iç metot | İsteğe bağlı |
| Bir sınıf içindeki private yardımcı metot                           | Hayır        |
| Constructor parametreleri                                           | Hayır        |

Genel kural şudur: *güven sınırlarında* (*trust boundaries*) doğrulama yapın.
`@Public` bir metot kanonik güven sınırıdır; ağ üzerinden gelen veriler bir
şemaya göre ayrıştırılana (parse) kadar güvenilmezdir.

## En sade örnek {#the-minimal-example}

Otomatik Netron RPC yönlendirmesi (dispatch), `@Service(...)` **üzerine**
yerleştirilen sınıf düzeyindeki `@Contract(...)` dekoratörü aracılığıyla
bildirilen **`input` şemalarını** doğrular (veya `@Service({ name, version, contract })`
olarak geçirilenleri):

```typescript
import { z, contract } from '@omnitron-dev/titan/validation';
import { Service, Public, Contract } from '@omnitron-dev/titan/decorators';

const CreateUserSchema = z.object({
  email: z.string().email(),
  name:  z.string().min(1).max(120),
  age:   z.number().int().min(13).optional(),
});

const UsersContract = contract(
  { create: { input: CreateUserSchema } },
  { name: 'users', version: '1.0.0' },
);

@Contract(UsersContract)          // must appear ABOVE @Service (or pass via @Service({ contract }))
@Service('users@1.0.0')
class UsersService {
  @Public()
  async create(input: z.infer<typeof CreateUserSchema>) {
    // The first argument is validated against CreateUserSchema before this runs.
    // The TypeScript type matches the schema exactly.
    return this.repo.create(input);
  }
}
```

Bir Netron RPC çağrısında otomatik `@Contract` girdi doğrulaması başarısız
olduğunda metot gövdesi çalıştırılmaz ve Netron `INVALID_ARGUMENT` kodlu
bir `TitanError` fırlatır (`400`; şema bilgisinin sızmasını önlemek için
alan ayrıntıları yalnızca `NODE_ENV === 'development'` olduğunda dahil edilir).

### Metot düzeyinde `@Validate` ve `ValidationMiddleware` {#method-level-validate-and-validationmiddleware}

`@Validate({ input?, output?, options? })`, `@ValidateInput(schema, options?)`
ve `@ValidateOutput(schema, options?)` metot dekoratörleri metot üzerinde
doğrulama üstverisi (metadata) kaydeder; ancak **Netron RPC yönlendirmesi
`v0.4.46` sürümünde `ValidationMiddleware`'i otomatik olarak çağırmaz**.
`@Validate`, `@ValidateInput`, `@ValidateOutput` ya da sözleşme `output` /
`stream` doğrulamasını zorunlu kılmak için (`ValidationError`, durum `422`
fırlatır), `@omnitron-dev/titan/validation` içinden
`new ValidationMiddleware(new ValidationEngine())` oluşturun ve
`applyToInstance(instance)` / `wrapService(instance, contract)` (veya yalnızca
`@Validate` kullanan metotlar için `wrapMethod(instance, method, middleware.getMethodContract(instance, method))`)
çağırın:

```typescript
import {
  ValidationEngine,
  ValidationMiddleware,
  z,
} from '@omnitron-dev/titan/validation';
import { Validate } from '@omnitron-dev/titan/decorators';

const CreateUserInput = z.object({ email: z.string().email() });

class UsersLocalService {
  @Validate({ input: CreateUserInput })
  async create(input: z.infer<typeof CreateUserInput>) {
    return input;
  }
}

const service = new UsersLocalService();
const validation = new ValidationMiddleware(new ValidationEngine());
const createValidated = validation.wrapMethod(
  service,
  'create',
  validation.getMethodContract(service, 'create'),
);
```

## Doğrulama nasıl çalışır {#how-validation-runs}

```mermaid
flowchart LR
  Wire[Bytes arrive] --> Decode[msgpack decode]
  Decode --> Lookup[Service descriptor lookup]
  Lookup --> Validate{"@Contract input check"}
  Validate -- valid --> Body[Method body runs]
  Validate -- invalid --> Err["TitanError 400<br/>(INVALID_ARGUMENT)"]
  Body --> Output[Result]
  Output --> Encode[msgpack encode]
  Err --> Encode
  Encode --> WireOut[Bytes sent]
```

Otomatik Netron RPC yönlendirmesi için:

1. Aktarım katmanı (transport) baytları alır.
2. msgpack, veriyi çağrının argüman listesine çözer (decode).
3. Netron, metot için sınıf düzeyindeki `@Contract` girdisini arar
   (`validateMethodInput`) ve ilk argümanı `contract.input` şemasına göre
   ayrıştırır.
4. Başarılı olursa: ayrıştırılmış değer metot gövdesine iletilir.
5. Başarısız olursa: Netron `TitanError` (`ErrorCode.INVALID_ARGUMENT` / `400`)
   fırlatır. Metot gövdesi çalıştırılmaz.

`@Validate` dekoratörlerinin, `output` şemalarının veya `stream` yığın (chunk)
doğrulamasının da çalışmasını istiyorsanız, servisi
`new ValidationMiddleware(new ValidationEngine()).applyToInstance(instance)`
(veya `wrapService(instance, contract)` / `wrapMethod(...)`) ile sarmalayın —
bu sarmalayıcı metot gövdesinden önce/sonra doğrulama yapar ve `ValidationError` (`422`)
fırlatır. `ValidationEngine`, derlenmiş doğrulayıcıları ilk kullanımdan sonra
koşulsuz olarak önbelleğe alır.

## Neler ifade edebilirsiniz {#what-you-can-express}

Zod size eksiksiz bir araç seti sunar:

- İlkel (primitive) tipler (`string`, `number`, `boolean`, `date`).
- Bileşik (composite) tipler (`object`, `array`, `tuple`, `union`, `intersection`).
- Kısıtlamalar / iyileştirmeler (`min`, `max`, `regex`, `email`, özel doğrulama yüklemleri).
- Dönüşümler (`trim`, `toLowerCase`, özel dönüştürme işlevleri).
- Ayırt edici birleşimler / discriminated unions (`z.discriminatedUnion`).
- Özyinelemeli (recursive) şemalar (`z.lazy`).
- Markalı (branded) tipler (`.brand<'UserId'>`).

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

Metot gövdesinin gördüğü TypeScript tipi `z.infer<typeof OrderSchema>` tipidir.

## Doğrulama sonucu seçenekleri {#validation-result-options}

Davranış, sözleşmenin `options` (`ValidationOptions`) alanıyla kontrol edilir.
`mode` alanı, bilinmeyen anahtarların nasıl ele alınacağına karar verir:

```typescript
@Validate({ input: Schema, options: { mode: 'strip' } })        // unknown keys dropped
@Validate({ input: Schema, options: { mode: 'passthrough' } })  // unknown keys preserved
@Validate({ input: Schema, options: { mode: 'strict' } })       // unknown keys rejected
```

Diğer etkin `ValidationOptions` alanları arasında `abortEarly`, `coerce` ve
`errorFormat` (`'simple' | 'detailed'`) bulunur. `v0.4.46` sürümünde
`cacheValidators`, `lazyCompilation` ve çağrı başına `errorMap` tipte yer
alır ancak çalışma zamanında etkisizdir (no-op) — derlenmiş doğrulayıcılar
koşulsuz olarak önbelleğe alınır ve özel hata eşlemelerinin (error map)
`z.setErrorMap(...)` ile küresel olarak kaydedilmesi gerekir. Bilinmeyen
anahtarlar için kesin varsayılan davranış şemaya bağlıdır (düz bir `z.object`,
`.strict()` / `.passthrough()` uygulanmadıkça bilinmeyen anahtarları ayıklar);
üretim API'leri için bunu açıkça belirtin.

## Okumaya devam edin {#read-on}

| Sayfa                                | Ne zaman okunmalı                                     |
| ------------------------------------ | ----------------------------------------------------- |
| [Sözleşmeler](./contracts.md)        | Sözleşme olarak metot başına girdi + çıktı şemaları   |
| [Hata Yönetimi](./error-handling.md) | Doğrulama başarısız olduğunda istemcilerin ne gördüğü |

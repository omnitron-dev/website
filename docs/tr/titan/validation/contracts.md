---
sidebar_position: 2
id: "tr/titan/validation/contracts"
slug: "/tr/docs/titan/validation/contracts"
title: "Sözleşmeler"
description: "Metot sözleşmeleri — girdi + çıktı şemalarını tek bir bildirimde birleştirin."
locale: "tr"
canonicalId: "titan/validation/contracts"
canonicalSha256: "effc5e2ffd288602"
---

# Sözleşmeler {#contracts}

Bir `Contract`, tüm bir servis için metot başına girdi/çıktı şemalarını (ve isteğe bağlı meta verileri) bir araya getirir. `@Contract`, bunu servis **sınıfına** uygulayarak her metot adını kendi `{ input, output, … }` tanımıyla eşler.

## Temel yapı {#basic-shape}

```typescript
import { contract } from '@omnitron-dev/titan/validation';
import { Contract } from '@omnitron-dev/titan/decorators';

// A contract is a map of method-name → MethodContract, plus metadata.
const UsersContract = contract(
  {
    findById: {
      input:  z.object({ id: z.string().uuid() }),
      output: z.union([UserSchema, z.null()]),
    },
  },
  { name: 'users', version: '1.0.0', description: 'User service' },
);

@Service('users@1.0.0')
@Contract(UsersContract)          // class-level, not per-method
class UsersService {
  @Public()
  async findById(input: { id: string }) {
    return this.repo.findById(input.id);
  }
}
```

Her `MethodContract`; `input`, `output`, `errors` (bir `Record<httpStatus, ZodSchema>`), `stream`, `options` (`ValidationOptions`) ve bir `http` uzantısı (`{ status?, contentType?, streaming?, responseHeaders?, openapi? }`) bildirebilir. Sözleşme uygulandığında `ValidationMiddleware`, sözleşmesinde `input` veya `output` bildirilen her metodu sarmalar (`src/validation/validation-middleware.ts`):

1. **Girdi doğrulaması.** Metot gövdesi çalışmadan önce ilk argüman, metodun `input` şemasına göre ayrıştırılır. Başarısızlık durumunda `ValidationError` (durum kodu 422) fırlatılır.
2. **Çıktı doğrulaması.** Metot gövdesi çalıştıktan sonra dönüş değeri `output` şemasına göre ayrıştırılır. Başarısızlıklar aynı `ValidationError` hatasını fırlatır — çıktı doğrulaması, girdi ile birebir aynı `validateAsync` yolundan geçer. Bir `stream` metodunda, üretilen (yield edilen) her öğe `output` şemasına göre doğrulanır.
3. **Meta veri paylaşımı.** Dekoratör, sözleşmeyi yansıma meta verilerinde (`validation:contract`) saklar ve servisin `netron:service` meta verileriyle birleştirir; böylece istemciler (ve Omnitron konsolu) sözleşmeyi inceleyebilir.

## Neden yalnızca şemalar değil de sözleşmeler {#why-contracts-not-just-schemas}

Metot düzeyindeki `@Validate(mc)` tek bir metodu yerinde doğrular. Sınıf düzeyindeki `@Contract` ise şunları ekler:

- **Tüm servis için tek bir sözleşme nesnesi.** Her metodun `input`/`output` tanımlarını tek bir eşlemede belirleyin, içe aktarın ve istemcide yeniden kullanın.
- **Sınırda çıktı doğrulaması.** "Bir `User` sözü verdiğimde `undefined` döndürdüm" türündeki hataları değer servisten çıkmadan yakalar. (Hem geliştirme hem de üretim ortamında çalışır — aşağıya bakın.)
- **İletim biçimi içe bakışı (introspection).** Sözleşme servisin meta verilerinde saklandığından, Omnitron konsolu kayıtlı herhangi bir servis için bunu görselleştirebilir.
- **Sürümleme.** Bir sözleşme, servis sürümünün yanında `version` bilgisini de içeren meta veriler taşır.
- **Durum koduna göre hata şemaları.** Bir `MethodContract` içindeki `errors` eşlemesi, metodun döndürebileceği her HTTP durum koduna bir Zod şeması bağlar.

## Sürümleme {#versioning}

Bir sözleşmenin `version` değeri, servis sürümünden bağımsız olarak kendi meta verilerinde yer alır:

```typescript
const UsersContractV2 = contract(
  {
    findById: {
      input:  z.object({ id: z.string().uuid(), include: z.array(z.string()).optional() }),
      output: UserSchemaV2,
    },
  },
  { name: 'users', version: '2.0.0' },   // contract metadata
);
```

## Yanıt dağıtım uyumluluğu (`checkResponseCompatibility`) {#response-rollout-compatibility}

Bağımsız olarak dağıtılan okuyucular ve sağlayıcılar arasında bir yanıt şeması değişikliğini devreye almadan veya geri almadan önce, `@omnitron-dev/titan/validation` paketindeki `checkResponseCompatibility({ current, next })` (`ResponseSamples`, `ResponseOrder`, `ResponseCompatibility`) ile dağıtım sıralamasını kontrol edin:

```typescript
import { z, checkResponseCompatibility } from '@omnitron-dev/titan/validation';

const CurrentUser = z.object({ id: z.string(), name: z.string() });
const NextUser = z.object({ id: z.string(), name: z.string(), tier: z.string().optional() });

export async function verifyUserRollout() {
  const result = await checkResponseCompatibility({
    current: {
      accepts: (value) => CurrentUser.safeParse(value).success,
      samples: [{ id: 'u1', name: 'Ada' }],
    },
    next: {
      accepts: (value) => NextUser.safeParse(value).success,
      samples: [{ id: 'u1', name: 'Ada', tier: 'pro' }],
    },
  });
  // result.rollout / result.rollback: 'either' | 'readers-first' | 'providers-first' | 'blocked'
  // result.currentReaderRejectsNext / result.nextReaderRejectsCurrent
  return result;
}
```

Şemaların örnek verileri değiştirememesi için her örnek doğrulamadan önce `structuredClone` ile klonlanır; kendi sürümünün örneklerini reddeden bir şema anında hata fırlatır. Okuyucuların mı yoksa sağlayıcıların mı önce dağıtılması gerektiğini ya da değişikliğin `blocked` olup çok adımlı bir genişletme gerektirip gerektirmediğini doğrulamak için sürüm kapılarında (release gates) `result.rollout` ve `result.rollback` değerlerini kullanın.

## Önceden tanımlı sözleşme şablonları {#predefined-contract-templates}

`Contracts` ad alanı hazır yapılar sunar:

```typescript
import { Contracts } from '@omnitron-dev/titan/validation';

// create/read/update/delete/list; second arg overrides the id schema
// (default z.string().uuid()). Ships 409 on create, 404 on update/delete,
// and a paginated { items, total, offset, limit } list output.
const UserContract = Contracts.crud(UserSchema);
const KeyedContract = Contracts.crud(UserSchema, z.number());

// subscribe (stream: true) + unsubscribe; second arg is the filter schema
const FeedContract = Contracts.streaming(PostSchema);

// single execute(input) -> output method
const CalcContract = Contracts.rpc(InputSchema, OutputSchema);
```

Tamamen özel bir sözleşme için akıcı (fluent) `contractBuilder()` da mevcuttur: `contractBuilder().method(name, mc).withMetadata({ … }).build()`.

## Durum koduna göre hata şemaları {#per-status-error-schemas}

Bir `MethodContract`, her durum kodu için hata yükünü (payload) bildirebilir (`errors` alanı `Record<number, ZodSchema>` türündedir — HTTP durum kodu → yük şeması):

```typescript
const UsersContract = contract({
  create: {
    input:  CreateUserSchema,
    output: UserSchema,
    errors: {
      409: z.object({ code: z.literal('ALREADY_EXISTS'), message: z.string() }),
    },
  },
});
```

Bu şemalar otomatik bir yakalayıcı (interceptor) değil, *yaydığınız hatalar için tiplenmiş sözleşmelerdir*. Sözleşmeyle doğrulanan bir hatayı `ContractError.create(contract, method, status, payload)` ile fırlatın — bu çağrı ilgili metot+durum kodu için şemayı bulur ve `payload` değerini buna göre ayrıştırır; böylece hatalı biçimlendirilmiş bir hata yükü daha kaynağında hızla hata verir:

```typescript
import { ContractError } from '@omnitron-dev/titan/errors';

async create(input: CreateUser) {
  if (await this.repo.exists(input.email)) {
    // payload is type-checked against the 409 schema above
    throw ContractError.create(UsersContract, 'create', 409, {
      code: 'ALREADY_EXISTS',
      message: 'A user with that email already exists',
    });
  }
  return this.repo.create(input);
}
```

`payload` değerinin statik tipi `ContractTypes.Errors` aracılığıyla sözleşmeden çıkarılır; bu nedenle listede olmayan bir durum kodu veya şemayla eşleşmeyen bir yük derleme zamanı hatasına yol açar.

## `@Validate` ve `@Contract` ne zaman kullanılır {#when-to-use-validate-vs-contract}

Her iki dekoratör de **aynı `MethodContract` yapısını** taşır — `@Validate` tek bir `MethodContract` alırken `@Contract` bunların bir eşlemesini alır. Dolayısıyla seçim *hangi doğrulama özelliklerini* alacağınızla ilgili değildir (ikisi de `input`, `output`, `errors`, `stream`, `options` destekler); seçim *şemanın nerede yaşayacağı* ve adlandırılmış, sürümlenmiş, incelenebilir tek bir sözleşme nesnesi isteyip istemediğinizle ilgilidir.

| Şu durumlarda `@Validate(mc)` (metot) kullanın … | Şu durumlarda `@Contract(c)` (sınıf) kullanın … |
| --------------------------------------------------- | ----------------------------------------------- |
| Tek bir metodu yerinde işaretlemek istiyorsanız     | Birden çok metodu kapsayan tek bir sözleşme istiyorsanız |
| Şema o metoda özgü ve yerelse                       | Yeniden kullanılabilir tek bir sözleşme nesnesi istiyorsanız |
| Adlandırılmış/sürümlenmiş bir sözleşmeye ihtiyacınız yoksa | Sözleşme kararlıysa ve sürümlemeye değerse |
| Sözleşme yüzeyi küçük / geçiciyse                  | İstemciler/konsol tüm API'yi inceleyebilmeliyse |

`@Validate` metot başına uygulanan metot dekoratörüdür; `@Contract` ise servis genelinde uygulanan sınıf dekoratörüdür. İkisi birden mevcut olduğunda, o metot için metot düzeyindeki `@Validate` geçerli olur (ara yazılım, sınıf sözleşmesinden önce `validation:method` bilgisini kontrol eder). Yalnızca girdi / yalnızca çıktı durumları için kolaylık takma adları olan `@ValidateInput(schema)` ve `@ValidateOutput(schema)` dekoratörleri `@Validate` dekoratörünü sarmalar.

## Çıktı doğrulama {#output-validation}

Bir `MethodContract` `output` bildirdiğinde, dönüş değeri doğrulanır (hem geliştirme hem de üretim ortamında). Maliyeti küçüktür ancak sıfır değildir (nesne başına ~1µs). Sözleşmede ortam bazlı yerleşik bir açma/kapama alanı yoktur; profilleme bunun önemli olduğunu gösterirse (örneğin geliştirme ortamı dışında `output` alanını çıkararak veya `options` üzerinden) bunu kendiniz koşullandırabilirsiniz. Çıktı doğrulaması, aksi halde iletim biçimiyle uyumsuz yanıtlar olarak yayınlanacak hataları yakalar.

## Anti-pattern'ler {#anti-patterns}

- **Her metotta satır içi (inline) şema tanımlamak.** Şemaları bir kez (örneğin bir `schemas.ts` dosyasında) tanımlayıp içe aktarın. Satır içi şemalar sunucu ile istemci arasında tutarsızlıklara yol açar.
- **Her metodun çıktısını doğrulamak.** Çıktı şemalarını `@Public` metotlar için saklayın. Dahili metotlar TypeScript tarafından tiplendirilir; orada çalışma zamanı doğrulaması fayda sağlamayan ek yük oluşturur.

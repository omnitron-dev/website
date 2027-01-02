---
sidebar_position: 2
id: "tr/titan/validation/contracts"
slug: "/tr/docs/titan/validation/contracts"
title: "Sözleşmeler"
description: "Metot sözleşmeleri — girdi + çıktı şemalarını tek bir bildirim olarak bağlayın."
locale: "tr"
canonicalId: "titan/validation/contracts"
canonicalSha256: "e53df0dfc3e42e68"
---

# Sözleşmeler {#contracts}

Bir `Contract`, tüm bir servis için metot bazlı girdi/çıktı şemalarını (ve isteğe bağlı meta verileri) bir araya getirir. `@Contract`, bunu servis **sınıfına** uygular ve her metot adını kendi `{ input, output, … }` tanımıyla eşler.

## Temel yapı {#basic-shape}

```typescript
import { contract, z } from '@omnitron-dev/titan/validation';
import { Contract, Public, Service } from '@omnitron-dev/titan/decorators';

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

@Contract(UsersContract)          // place ABOVE @Service, or pass @Service({ name: 'users', version: '1.0.0', contract: UsersContract })
@Service('users@1.0.0')
class UsersService {
  @Public()
  async findById(input: { id: string }) {
    return this.repo.findById(input.id);
  }
}
```

:::caution{title="WebSocket / TCP / Unix üzerinde dekoratör sırası önemlidir"}
TypeScript sınıf dekoratörlerini aşağıdan yukarıya doğru yürütür ve `@Contract`, `'netron:service'` meta verisine yalnızca `'netron:service'` zaten mevcut olduğunda birleştirilir. `@Contract(...)` dekoratörünü `@Service(...)` **altına** yerleştirmek, `@Service`'in `'netron:service'` meta verisini `contract: undefined` ile üzerine yazmasına yol açar: HTTP, `'validation:contract'` değerine geri döner; ancak WebSocket, TCP ve Unix (`RemotePeer`) yalnızca `stub.definition.meta` alanını okur ve doğrulamayı sessizce atlar. `@Contract(...)` dekoratörünü her zaman `@Service(...)` **üstüne** yerleştirin veya `@Service({ name, version, contract })` şeklinde geçin.
:::

Her `MethodContract`; `input`, `output`, `errors` (bir `Record<httpStatus, ZodSchema>`), `stream`, `options` (`ValidationOptions`) ve bir `http` uzantısı (`{ status?, contentType?, streaming?, responseHeaders?, openapi? }`) bildirebilir. Çalışma zamanı uygulaması `v0.4.48` sürümünde iki katmana ayrılır:

1. **Otomatik Netron RPC girdi doğrulaması (`validateMethodInput`).** Gelen her HTTP, WebSocket, TCP ve Unix RPC çağrısında Netron, işleyiciyi çağırmadan önce ilk argümanı metodun `input` şemasına göre ayrıştırır. Başarısızlık durumunda `ErrorCode.INVALID_ARGUMENT` koduna sahip `TitanError` fırlatılır (`400` durumu; `details.fields` yalnızca `NODE_ENV === 'development'` olduğunda dahil edilir). Netron, `output` veya `stream` doğrulamasını otomatik olarak **çalıştırmaz**.
2. **Tam `ValidationMiddleware` uygulaması (`applyToInstance` / `wrapService`).** Bir servis örneğini `@omnitron-dev/titan/validation` paketinden `new ValidationMiddleware(new ValidationEngine()).applyToInstance(instance)` (veya `wrapService(instance, UsersContract)`) ile sarmalamak; `input`, `output` ve `stream` parça doğrulamasını zorunlu kılar (ayrıca `wrapMethod(instance, method, middleware.getMethodContract(instance, method))` metot düzeyindeki `@Validate` dekoratörlerini uygular) ve hata durumunda `ValidationError` (`422` durumu) fırlatır.
3. **Sunucu tarafı meta veri sunumu.** `@Contract`, sözleşmeyi `validation:contract` içinde saklar ve sunucu tarafı yönlendirme ile HTTP OpenAPI üretimi için `netron:service` içine birleştirir. Zod şemaları msgpack ile serileştirilebilir olmadığından, `publicServiceMetadata` servis tanımlarını ikili Netron hattı üzerinden göndermeden önce `contract` alanını açıkça çıkarır.

## Neden yalnızca şemalar değil de sözleşmeler {#why-contracts-not-just-schemas}

Metot düzeyindeki `@Validate(mc)`, `ValidationMiddleware` için tek bir metot üzerine yerinde meta veri kaydeder. Sınıf düzeyindeki `@Contract` ise şunları ekler:

- **Otomatik Netron RPC girdi doğrulaması.** Örneği elle sarmalamaya gerek kalmadan doğrudan HTTP, WebSocket, TCP ve Unix yönlendirmesine bağlanır.
- **Tüm servis için tek bir sözleşme nesnesi.** Her metodun `input`/`output` tanımını tek bir eşlemede tanımlayın, içe aktarın ve istemcide yeniden kullanın.
- **`ValidationMiddleware` ile isteğe bağlı çıktı doğrulaması.** `new ValidationMiddleware(new ValidationEngine()).applyToInstance(instance)` (veya `wrapService(instance, contract)`) ile sarmalandığında, "`User` sözü vermişken `undefined` döndürdüm" hatalarını değer servisten çıkmadan yakalar.
- **Sunucu tarafı OpenAPI ve içe bakış (introspection) meta verileri.** Sunucu tarafında servis tanımı üzerinde saklanır (Zod şemaları msgpack ile serileştirilemediği için ikili Netron hat tanımlarından çıkarılır).
- **Sürümleme.** Bir sözleşme, servis sürümünün yanında `version` dahil meta verileri taşır.
- **Durum bazlı hata şemaları.** Bir `MethodContract` içindeki `errors` eşlemesi, metodun döndürebileceği her HTTP durumuna bir Zod şeması bağlar.

## Sürümleme {#versioning}

Bir sözleşmenin `version` bilgisi, servis sürümünden bağımsız olarak kendi meta verilerinde yer alır:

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

Bağımsız olarak dağıtılan okuyucular ve sağlayıcılar arasında bir yanıt şeması değişikliğini kullanıma almadan veya geri almadan önce, `@omnitron-dev/titan/validation` içindeki `checkResponseCompatibility({ current, next })` (`ResponseSamples`, `ResponseOrder`, `ResponseCompatibility`) ile dağıtım sırasını kontrol edin:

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

Şemaların test verilerini değiştirememesi için her örnek doğrulamadan önce `structuredClone` ile klonlanır; kendi sürümünün örneklerini reddeden bir şema anında hata fırlatır. Okuyucuların mı yoksa sağlayıcıların mı önce dağıtılması gerektiğini ya da değişikliğin `blocked` olup çok adımlı bir genişletme gerektirip gerektirmediğini doğrulamak için sürüm kapılarında `result.rollout` ve `result.rollback` değerlerini kullanın.

## Önceden tanımlı sözleşme şablonları {#predefined-contract-templates}

`Contracts` ad alanı hazır şablonlar sunar:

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

Tamamen özel bir sözleşme için akıcı `contractBuilder()` da mevcuttur:
`contractBuilder().method(name, mc).withMetadata({ … }).build()`.

## Durum bazlı hata şemaları {#per-status-error-schemas}

Bir `MethodContract`, her durum için hata yükünü bildirebilir (`errors` alanı `Record<number, ZodSchema>` biçimindedir — HTTP durumu → yük şeması):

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

Bu şemalar otomatik bir yakalayıcı (interceptor) değil, *yaydığınız hatalar için tiplenmiş sözleşmelerdir*. Sözleşmeyle doğrulanmış bir hatayı `ContractError.create(contract, method, status, payload)` ile fırlatın — bu çağrı ilgili metot+durum için şemayı bulur ve `payload` değerini bu şemaya göre ayrıştırır; böylece hatalı biçimlendirilmiş bir hata yükü kaynağında hızlıca başarısız olur:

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

`payload` değerinin statik tipi `ContractTypes.Errors` aracılığıyla sözleşmeden çıkarsanır; bu nedenle listede olmayan bir durum veya şemayla eşleşmeyen bir yük derleme zamanı hatası verir.

## `@Validate` ve `@Contract` ne zaman kullanılmalı {#when-to-use-validate-vs-contract}

Her iki dekoratör de **aynı `MethodContract` yapısını** taşır — `@Validate` tek bir `MethodContract`, `@Contract` ise bunların bir eşlemesini alır. Ancak `v0.4.48` sürümünde yalnızca sınıf düzeyindeki **`@Contract`**, Netron RPC yönlendirmesi tarafından otomatik olarak uygulanır (yalnızca `input` için); metot düzeyindeki **`@Validate`**, `@ValidateInput`, `@ValidateOutput` ve `output`/`stream` kontrolleri `new ValidationMiddleware(new ValidationEngine())` (`applyToInstance` / `wrapService` / `wrapMethod`) ile sarmalama gerektirir.

| `@Validate(mc)` (metot) kullanım durumları …                | `@Contract(c)` (sınıf) kullanım durumları …              |
| ----------------------------------------------------------- | -------------------------------------------------------- |
| Servisi `ValidationMiddleware` ile sarmalıyorsanız          | Otomatik Netron RPC girdi doğrulaması istiyorsanız       |
| Tek bir metodu yerinde açıklamak istiyorsanız               | Birçok metodu kapsayan tek bir sözleşme istiyorsanız     |
| Şema yalnızca o metoda özgü (yerel) ise                     | Yeniden kullanılabilir, sürümlenmiş tek bir sözleşme istiyorsanız |
| `output` veya `stream` doğrulamasına da ihtiyacınız varsa   | Sunucu tarafı HTTP OpenAPI meta verileri istiyorsanız   |

`@Validate` metot bazlı metot dekoratörüdür; `@Contract` ise servis genelindeki sınıf dekoratörüdür. `ValidationMiddleware` çalıştığında ve her ikisi de mevcut olduğunda, o metot için metot düzeyindeki `@Validate` geçerli olur (ara katman yazılımı sınıf sözleşmesinden önce `validation:method` alanını kontrol eder). Yardımcı takma adlar olan `@ValidateInput(schema)` ve `@ValidateOutput(schema)`, yalnızca girdi / yalnızca çıktı durumları için `@Validate` dekoratörünü sarmalar.

## Çıktı doğrulama {#output-validation}

Bir `MethodContract` `output` bildirdiğinde **ve** servis `new ValidationMiddleware(new ValidationEngine()).applyToInstance(instance)` (veya `wrapService(instance, contract)`) ile sarmalandığında, dönüş değeri doğrulanır (hem geliştirme hem üretim ortamında; Netron RPC yönlendirmesi tek başına yalnızca `input` doğrular). Maliyeti küçüktür ancak sıfır değildir (nesne başına ~1µs). Sözleşmede yerleşik bir ortam bazlı açma/kapama alanı yoktur; profilleme bunun önemli olduğunu gösterirse kendiniz koşullandırın (ör. geliştirme dışında `output` alanını çıkarın veya `options` üzerinden yönetin). Çıktı doğrulama, aksi halde hatla uyumsuz yanıtlar olarak yayınlanacak hataları yakalar.

## Anti-pattern'ler {#anti-patterns}

- **Her metotta satır içi şema tanımlamak.** Şemaları bir kez (bir `schemas.ts` dosyasında) tanımlayın ve içe aktarın. Satır içi şemalar sunucu ile istemci arasında tutarsızlığa (drift) yol açar.
- **Her metodun çıktısını doğrulamak.** Çıktı şemalarını `@Public` metotlara ayırın. Dahili metotlar TypeScript tarafından tiplendirilir; bu metotlarda çalışma zamanı doğrulaması fayda sağlamadan ek yük oluşturur.

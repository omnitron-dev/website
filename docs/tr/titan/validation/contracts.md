---
sidebar_position: 2
id: "tr/titan/validation/contracts"
slug: "/tr/docs/titan/validation/contracts"
title: "Sözleşmeler"
description: "Metot sözleşmeleri — girdi + çıktı şemalarını tek bir bildirim olarak bağlayın."
locale: "tr"
canonicalId: "titan/validation/contracts"
canonicalSha256: "44707a55327c4f7c"
---

# Sözleşmeler {#contracts}

Bir `Contract`, tüm bir servis için metot başına girdi/çıktı şemalarını (ve isteğe bağlı üst veriyi) bir araya getirir. `@Contract` bunu servis **sınıfına** uygulayarak her metot adını kendi `{ input, output, … }` tanımıyla eşler.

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

Her `MethodContract`; `input`, `output`, `errors` (bir `Record<httpStatus, ZodSchema>`), `stream`, `options` (`ValidationOptions`) ve bir `http` uzantısı (`{ status?, contentType?, streaming?, responseHeaders?, openapi? }`) bildirebilir. Sözleşme uygulandığında gerçekleşenler — `ValidationMiddleware`, sözleşmesi bir `input` veya `output` bildiren her metodu sarmalar (`src/validation/validation-middleware.ts`):

1. **Girdi doğrulaması.** Metot gövdesi çalışmadan önce ilk argüman metodun `input` şemasına göre ayrıştırılır. Başarısızlıklar `ValidationError` (durum 422) fırlatır.
2. **Çıktı doğrulaması.** Metot gövdesi çalıştıktan sonra dönüş değeri `output` şemasına göre ayrıştırılır. Başarısızlıklar aynı `ValidationError` hatasını fırlatır — çıktı doğrulaması girdi ile birebir aynı `validateAsync` yolundan geçer. Bir `stream` metodu için üretilen her öğe `output` şemasına göre doğrulanır.
3. **Üst veri sunumu.** Dekoratör, sözleşmeyi yansıma üst verisinde (`validation:contract`) saklar ve servisin `netron:service` üst verisiyle birleştirir; böylece istemciler (ve Omnitron konsolu) sözleşmeyi inceleyebilir.

## Neden yalnızca şemalar değil de sözleşmeler {#why-contracts-not-just-schemas}

Metot düzeyindeki `@Validate(mc)` tek bir metodu yerinde doğrular. Sınıf düzeyindeki `@Contract` ise şunları ekler:

- **Tüm servis için tek bir sözleşme nesnesi.** Her metodun `input`/`output` tanımını tek bir eşlemde (map) tanımlayın, içe aktarın ve istemcide yeniden kullanın.
- **Sınırda çıktı doğrulaması.** Değer servisten çıkmadan önce "`User` sözü verip `undefined` döndürdüm" türündeki hataları yakalar. (Geliştirme ve üretim ortamlarında aynı şekilde çalışır — aşağıya bakın.)
- **İletim biçimi (wire-format) incelemesi.** Sözleşme servisin üst verisinde saklandığı için Omnitron konsolu kayıtlı herhangi bir servis için onu görselleştirebilir.
- **Sürümleme.** Bir sözleşme, servis sürümünün yanı sıra `version` bilgisini de içeren üst veri taşır.
- **Durum koduna göre hata şemaları.** Bir `MethodContract`'ın `errors` eşlemi, metodun döndürebileceği her HTTP durum koduna bir Zod şeması bağlar.

## Sürümleme {#versioning}

Bir sözleşmenin `version` bilgisi, servis sürümünden bağımsız olarak kendi üst verisinde yer alır:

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

## Önceden tanımlı sözleşme şablonları {#predefined-contract-templates}

`Contracts` ad alanı hazır yapılarla birlikte gelir:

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

Tamamen özel bir sözleşme için akıcı (fluent) bir `contractBuilder()` da bulunur: `contractBuilder().method(name, mc).withMetadata({ … }).build()`.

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

Bu şemalar otomatik bir kesici (interceptor) değil, *yaydığınız hatalar için tipli sözleşmelerdir*. Sözleşmeyle doğrulanmış bir hatayı `ContractError.create(contract, method, status, payload)` ile fırlatın — ilgili metot ve durum kodu için şemayı bulur ve `payload` değerini ona göre ayrıştırır; böylece hatalı biçimlendirilmiş bir hata yükü daha kaynağında hızlıca başarısız olur:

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

`payload` statik tipi, sözleşmeden `ContractTypes.Errors` aracılığıyla çıkarılır; bu nedenle listede olmayan bir durum kodu veya şemayla eşleşmeyen bir yük, derleme zamanı hatası verir.

## `@Validate` ve `@Contract` ne zaman kullanılır {#when-to-use-validate-vs-contract}

Her iki dekoratör de **aynı `MethodContract` yapısını** taşır — `@Validate` tek bir `MethodContract`, `@Contract` ise bunlardan oluşan bir eşlem alır. Dolayısıyla seçim *hangi doğrulama özelliklerini* aldığınızla ilgili değildir (ikisi de `input`, `output`, `errors`, `stream`, `options` destekler); seçim *şemanın nerede yaşadığı* ve adlandırılmış, sürümlenmiş, incelenebilir tek bir sözleşme nesnesi isteyip istemediğinizle ilgilidir.

| `@Validate(mc)` (metot) ne zaman kullanılır … | `@Contract(c)` (sınıf) ne zaman kullanılır … |
| --------------------------------------------- | -------------------------------------------- |
| Tek bir metodu yerinde açıklamak istediğinizde | Birden çok metodu kapsayan tek bir sözleşme istediğinizde |
| Şema yalnızca o metoda yerel olduğunda | Yeniden kullanılabilir tek bir sözleşme nesnesi istediğinizde |
| Adlandırılmış/sürümlenmiş bir sözleşmeye ihtiyacınız olmadığında | Sözleşme kararlı olduğunda ve sürümlemeye değdiğinde |
| Sözleşme yüzeyi küçük / amaca özel (ad hoc) olduğunda | İstemcilerin/konsolun tüm API'yi incelemesi gerektiğinde |

`@Validate` metot başına uygulanan metot dekoratörüdür; `@Contract` ise servis genelindeki sınıf dekoratörüdür. İkisi birden mevcut olduğunda, o metot için metot düzeyindeki `@Validate` önceliklidir (ara katman, sınıf sözleşmesinden önce `validation:method` bilgisini kontrol eder). Kullanım kolaylığı sağlayan `@ValidateInput(schema)` ve `@ValidateOutput(schema)` takma adları, yalnızca girdi / yalnızca çıktı durumları için `@Validate` dekoratörünü sarmalar.

## Çıktı doğrulaması {#output-validation}

Bir `MethodContract`, `output` bildirdiğinde dönüş değeri (geliştirme ve üretim ortamlarında aynı şekilde) doğrulanır. Maliyeti küçüktür ancak sıfır değildir (nesne başına ~1µs). Sözleşme üzerinde ortama göre açıp kapatmaya yönelik yerleşik bir alan yoktur; profilleme bunun önemli olduğunu gösterirse kendiniz koşullandırın (ör. geliştirme ortamı dışında `output` alanını hariç tutarak veya `options` üzerinden). Çıktı doğrulaması, aksi takdirde iletim biçimiyle uyumsuz yanıtlar olarak yayınlanacak hataları yakalar.

## Kaçınılması gereken kalıplar {#anti-patterns}

- **Her metotta satır içi şema tanımlama.** Şemaları bir kez (örneğin bir `schemas.ts` dosyasında) tanımlayın ve içe aktarın. Satır içi şemalar sunucu ile istemci arasında tutarsızlığa yol açar.
- **Her metodun çıktısını doğrulama.** Çıktı şemalarını `@Public` metotlara ayırın. Dahili metotlar TypeScript tarafından tiplendirilir; orada çalışma zamanı doğrulaması hiçbir fayda sağlamayan ek yüktür.

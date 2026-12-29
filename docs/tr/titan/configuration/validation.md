---
sidebar_position: 3
id: "tr/titan/configuration/validation"
slug: "/tr/docs/titan/configuration/validation"
title: "Yapılandırma Doğrulama"
description: "Şema denetimli yapılandırma — gece 3'te değil, başlatma anında hata alın."
locale: "tr"
canonicalId: "titan/configuration/validation"
canonicalSha256: "f3e5405c5cfb8e15"
---

# Yapılandırma Doğrulama {#configuration-validation}

Yapılandırmanız için tiplenmiş bir şema tanımlamak, elde edebileceğiniz en düşük maliyetli güvenilirlik kazanımıdır. Yanlış yapılandırma, saatler sonra çalışma zamanında oluşan bir çökme yerine başlatma anında yakalanan bir hataya dönüşür.

## Şema tanımlama {#defining-a-schema}

```typescript
import { z } from '@omnitron-dev/titan/validation';

export const AppConfigSchema = z.object({
  port:        z.number().int().min(1).max(65535),
  environment: z.enum(['development', 'staging', 'production']),
  database: z.object({
    url:  z.string().url(),
    pool: z.object({
      min: z.number().int().nonnegative().default(2),
      max: z.number().int().positive().default(20),
    }),
  }),
  cache: z.object({
    tier:  z.enum(['memory', 'redis']).default('memory'),
    ttlMs: z.number().int().positive().default(60_000),
  }).prefault({}),
  features: z.object({
    enableBilling: z.boolean().default(false),
  }).prefault({}),
});

export type AppConfig = z.infer<typeof AppConfigSchema>;
```

:::warning{title="İç içe bir nesnede .default({}) kullanımı iç varsayılanları devre dışı bırakır"}

Zod 4'te `.default(v)` bir **çıktı (output)** varsayılanıdır: anahtar mevcut olmadığında `v` ayrıştırılmadan olduğu gibi döndürülür. Bu nedenle `z.object({ tier: …default('memory') }).default({})` ifadesi `{}` döndürür — iç varsayılanlar hiçbir zaman çalışmaz ve şema böyle olamayacakmış gibi görünse bile `config.cache.tier` değeri `undefined` olur. TypeScript bunu reddeder (varsayılan değer çıktı türünü karşılamalıdır); bu kontrolü tür dönüştürmeyle (cast) aşmamak en doğrusudur.

`.prefault({})` ise **girdi (input)** varsayılanıdır: değer ayrıştırılır, böylece iç varsayılanlar uygulanır ve `{ tier: 'memory', ttlMs: 60000 }` sonucunu alırsınız. Nesneyi tam olarak yazmak da — `.default({ tier: 'memory', ttlMs: 60_000 })` — işe yarar, ancak her varsayılanı iki kez belirtmeniz gerekir.
:::

Şemayı bağlayın. **`validateOnStartup` zorunludur** — bir varsayılanı yoktur; bu yüzden tek başına bir şema hiçbir şey tarafından ayrıştırılmaz ve geçersiz bir yapılandırma sessizce yüklenir:

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  validateOnStartup: true,
  sources: [...],
})
```

## Başlatma sırasında neler olur {#what-happens-at-boot}

1. Kaynaklar yüklenir ve tek bir aday yapılandırma nesnesinde birleştirilir.
2. Hem `validateOnStartup: true` hem de `schema` ayarlandığında, `ConfigService.onInit()` birleştirilmiş yapılandırmayı şemaya göre doğrular (not: `ConfigValidatorService` geçerliliği kontrol etmek için `schema.parse(config)` çalıştırır ve ayrıştırılmış kopyayı atar — `this.config` nesnesini dondurmaz ve Zod `.default()` / `.prefault({})` değerlerini ham `ConfigService` deposuna geri **yazmaz**).
3. Başarılı olursa: yüklenen yapılandırma `ConfigService` üzerinden sunulur (şema varsayılanlarının uygulandığı Zod ile ayrıştırılmış nesneyi almak için `config.getTyped(AppConfigSchema)` veya `ConfigModule.forFeature(name, schema)` kullanın).
4. Başarısız olursa: `ConfigService.onInit()` `Errors.badRequest('Configuration validation failed', { errors })` hatasını fırlatır; bu da `BAD_REQUEST` kodlu bir `TitanError` olarak yüzeye çıkar. Ayrı bir `ConfigValidationError` sınıfı yoktur.

Her geçersiz alan, Zod sorunu başına bir girdi olacak şekilde `details.errors` içinde taşınır:

```typescript
try {
  await app.start();
} catch (err) {
  if (err instanceof TitanError && err.code === ErrorCode.BAD_REQUEST) {
    // [{ path, message, expected, received }, …]
    console.error(err.details.errors);
  }
}
```

```
[
  { path: 'port',          message: 'Expected number, received string', expected: 'number', received: 'string' },
  { path: 'database.url',  message: 'Required',                          expected: 'string', received: 'undefined' },
  { path: 'cache.tier',    message: "Invalid enum value. Expected 'memory' | 'redis', received 'redos'" }
]
```

`path`, `.` ile birleştirilmiş Zod sorun yoludur; yani iç içe bir alan `database.url` olarak görünür. Bunu CI'da hızlıca hata almak için kullanın: yerelde doğrulanmayan bir yapılandırma üretim ortamında da doğrulanmayacaktır.

Bu işlem, yukarıda belirtildiği gibi yalnızca hem `validateOnStartup` hem de `schema` ayarlandığında çalışır.

## Varsayılan değerler {#defaults}

Şema düzeyindeki varsayılanlar (`z.number().default(60_000)`), `config.getTyped(schema, path?)` veya `ConfigModule.forFeature(name, schema)` üzerinden okuma yaparken uygulanır (başlatma doğrulaması tek başına Zod varsayılanlarını ham `config.get(...)` sorgularına geri yazmaz — ham sorgular için `config.get(path, fallback)` ile bir yedek değer geçin veya `ConfigModule.forRoot({ defaults })` kullanın). Burası "geliştirme ortamı için makul varsayılanlar" belirlemek adına doğru yerdir:

```typescript
cache: z.object({
  ttlMs: z.number().int().positive().default(60_000),
})
```

Üretim (production) varsayılanlarını buraya koymayın — bunların açıkça görülebilmesi için `production.yaml` dosyasından gelmeleri gerekir.

## Tür dönüştürme {#coercion}

`@omnitron-dev/titan/validation`, özel bir tür dönüştürme (coercion) sarmalayıcısı olmadan standart Zod'u yeniden dışa aktarır (`export { z } from 'zod'`). Bunun yerine `ConfigLoaderService.parseEnvValue()`, ortam değişkeni dizgilerini önceden mantıksal değerlere (`true` / `false`), tam/ondalıklı sayılara, `null` değerine ve JSON dizilerine/nesnelerine ayrıştırır — dolayısıyla bir `z.number()` veya `z.boolean()` alanı, `env` kaynağından ayrıştırılmış ilkel (primitive) değeri alır. Tarihler `parseEnvValue()` tarafından otomatik olarak **ayrıştırılmaz** (şemanız `z.coerce.date()` kullanmadıkça dizgi olarak kalırlar).

## Bölüm bazlı doğrulama {#per-section-validation}

Tüm şemayı yüklemeden yapılandırmanın yalnızca bir dilimini doğrulayabilirsiniz:

```typescript
const cacheConfig = this.config.getTyped<CacheConfig>(CacheConfigSchema, 'cache');
//      ^? CacheConfig (z.infer<typeof CacheConfigSchema>)
```

`getTyped<T>(schema, path?)`, `path` konumundaki değeri (veya `path` belirtilmemişse tüm yapılandırmayı) ayrıştırır ve eşleşmezse hata fırlatır.

Seçenekleri genel yapılandırmanın bir alt ağacı olan dinamik modüllerde kullanışlıdır.

## Güvenlik için markalı türler {#branded-types-for-safety}

Yanlışlıkla birbirine dönüştürülmemesi gereken değerler için (ör. URL'ler ile düz dizgiler) Zod'un `.brand` özelliğini kullanın:

```typescript
const DatabaseUrl = z.string().url().brand<'DatabaseUrl'>();
type DatabaseUrl = z.infer<typeof DatabaseUrl>;

const Schema = z.object({
  database: z.object({ url: DatabaseUrl }),
});
```

`DatabaseUrl` ve `string` artık birbirinden farklı türlerdir; `DatabaseUrl` beklenen bir yere düz bir dizgi geçemezsiniz. "Doğru yapılandırma anahtarını okumayı unuttum" hatalarını tür düzeyinde yakalar.

## Anti-pattern'ler {#anti-patterns}

- **Her yerde `z.unknown()` kullanmak.** Amacı ortadan kaldırır. Belirli türler kullanın; bir değer birkaç farklı yapıda olabiliyorsa bir birleşim (`union`) kullanın.
- **Şema yerine kod içinde doğrulama yapmak.** Duruma bağlı değişmezler (ör. veritabanı şemasının kodunuzla eşleşmesi) için `onInit` içinde çalışma zamanı kontrolü uygundur, ancak yapılandırma biçimi için uygun değildir — şema bunun içindir.
- **Üretim değerleri için opsiyonel vs. varsayılan kullanımı.** Varsayılanları geliştirme kolaylıkları için kullanın. Eksik bir değerin başlatmayı durdurabilmesi için üretim değerleri zorunlu olmalıdır.

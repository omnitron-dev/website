---
sidebar_position: 3
id: "tr/titan/configuration/validation"
slug: "/tr/docs/titan/configuration/validation"
title: "Yapılandırma Doğrulaması"
description: "Şema denetimli yapılandırma — gece 3'te değil, başlangıçta hata verin."
locale: "tr"
canonicalId: "titan/configuration/validation"
canonicalSha256: "fe27845eded521eb"
---

# Yapılandırma Doğrulaması {#configuration-validation}

Yapılandırmanız için tiplenmiş bir şema kullanmak, elde edebileceğiniz en
düşük maliyetli güvenilirlik kazanımıdır. Hatalı yapılandırma, saatler
sonra çalışma zamanında çökmek yerine başlangıçta bir hataya dönüşür.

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

:::warning{title="İç içe bir nesne üzerindeki .default({}) iç varsayılanları düşürür"}

zod 4'te `.default(v)` bir **çıktı** varsayılanıdır: anahtar mevcut
olmadığında `v`, ayrıştırılmadan olduğu gibi döndürülür. Dolayısıyla
`z.object({ tier: …default('memory') }).default({})` ifadesi `{}`
döndürür — iç varsayılanlar hiç çalışmaz ve şema bunun mümkün
olamayacağını söylerken `config.cache.tier` değeri `undefined` olur.
TypeScript bunu reddeder (varsayılan değer çıktı tipini karşılamalıdır);
bu uyarıyı tip dönüşümü ile bastırmamakta fayda vardır.

`.prefault({})` ise **girdi** varsayılanıdır: değer ayrıştırılır,
böylece iç varsayılanlar uygulanır ve `{ tier: 'memory', ttlMs: 60000 }`
elde edersiniz. Nesneyi açıkça tam haliyle yazmak —
`.default({ tier: 'memory', ttlMs: 60_000 })` — da işe yarar, ancak her
varsayılanı iki kez belirtmeniz gerekir.
:::

Bunu sisteme bağlayın. **`validateOnStartup` zorunludur** — varsayılan
bir değeri yoktur, bu nedenle tek başına bir şema hiçbir şey tarafından
ayrıştırılmaz ve geçersiz bir yapılandırma sessizce yüklenir:

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  validateOnStartup: true,
  sources: [...],
})
```

## Başlangıçta neler olur {#what-happens-at-boot}

1. Kaynaklar yüklenir ve aday bir yapılandırma nesnesinde birleştirilir.
2. Hem `validateOnStartup: true` hem de `schema` ayarlandığında,
   `ConfigService.onInit()` birleştirilmiş yapılandırmayı şemaya göre
   doğrular (not: `ConfigValidatorService`, geçerliliği kontrol etmek
   için `schema.parse(config)` çalıştırır ve ayrıştırılmış kopyayı atar —
   `this.config` nesnesini dondur**maz** ve Zod `.default()` /
   `.prefault({})` değerlerini ham `ConfigService` deposuna geri
   yaz**maz**).
3. Başarılı olursa: yüklenen yapılandırma `ConfigService` aracılığıyla
   sunulur (şema varsayılanlarının uygulandığı, Zod ile ayrıştırılmış
   nesneyi almak için `config.getTyped(AppConfigSchema)` veya
   `ConfigModule.forFeature(name, schema)` kullanın).
4. Başarısız olursa: `ConfigService.onInit()` çağrısı
   `Errors.badRequest('Configuration validation failed', { errors })`
   hatasını fırlatır ve bu hata `BAD_REQUEST` koduna sahip bir
   `TitanError` olarak yüzeye çıkar. `ConfigValidationError` adında bir
   sınıf yoktur.

Her geçersiz alan, Zod sorunu başına bir girdi olacak şekilde
`details.errors` içinde taşınır:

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

`path`, Zod sorun yolunun `.` ile birleştirilmiş halidir; dolayısıyla iç
içe geçmiş bir alan `database.url` şeklinde görünür. CI ortamında hızlıca
hata almak için bunu kullanın: yerelde doğrulanmayan bir yapılandırma
üretimde de doğrulanmayacaktır.

Bu işlem yalnızca yukarıdaki gibi hem `validateOnStartup` hem de `schema`
ayarlandığında çalışır.

## Varsayılanlar {#defaults}

Şema düzeyindeki varsayılanlar (`z.number().default(60_000)`),
`config.getTyped(schema, path?)` veya `ConfigModule.forFeature(name, schema)`
üzerinden okuma yaparken uygulanır (başlangıç doğrulaması tek başına Zod
varsayılanlarını ham `config.get(...)` aramalarına geri yazmaz —
`config.get(path, fallback)` çağrısına bir yedek argüman geçirin,
`sources` belirtilmediğinde `ConfigModule.forRoot({ defaults })` kullanın
veya açıkça `sources` belirtirken ilk girdi olarak
`{ type: 'object', data: { ... } }` ekleyin). "Geliştirme ortamı için
makul varsayılan" değerler için doğru yer burasıdır:

```typescript
cache: z.object({
  ttlMs: z.number().int().positive().default(60_000),
})
```

Üretim ortamı varsayılanlarını buraya koymayın — açık ve net olmaları
için `production.yaml` dosyasından gelmelidirler.

## Tip zorlama (Coercion) {#coercion}

`@omnitron-dev/titan/validation`, özel bir tip zorlama sarmalayıcısı
olmadan standart Zod'u yeniden dışa aktarır (`export { z } from 'zod'`).
Bunun yerine `ConfigLoaderService.parseEnvValue()`, ortam değişkeni
dizgilerini önceden boolean (`true` / `false`), tam sayı/ondalıklı sayı,
`null` ve JSON dizileri/nesnelerine ayrıştırır — böylece bir
`z.number()` veya `z.boolean()` alanı, `env` kaynağından ayrıştırılmış
ilkel değeri alır. Tarihler `parseEnvValue()` tarafından otomatik olarak
**ayrıştırılmaz** (şemanız `z.coerce.date()` kullanmadığı sürece string
olarak kalırlar).

## Bölüm bazlı doğrulama {#per-section-validation}

Tüm şemayı yüklemeden yapılandırmanın yalnızca bir bölümünü
doğrulayabilirsiniz:

```typescript
const cacheConfig = this.config.getTyped<CacheConfig>(CacheConfigSchema, 'cache');
//      ^? CacheConfig (z.infer<typeof CacheConfigSchema>)
```

`getTyped<T>(schema, path?)`, `path` konumundaki değeri (veya `path`
belirtilmediğinde tüm yapılandırmayı) ayrıştırır ve eşleşmezse hata
fırlatır.

Seçenekleri genel yapılandırmanın bir alt ağacı olan dinamik modüllerde
kullanışlıdır.

## Güvenlik için markalanmış (branded) tipler {#branded-types-for-safety}

Yanlışlıkla birbirine dönüştürülmemesi gereken değerler için (ör.
URL'ler ile düz string'ler) Zod'un `.brand` özelliğini kullanın:

```typescript
const DatabaseUrl = z.string().url().brand<'DatabaseUrl'>();
type DatabaseUrl = z.infer<typeof DatabaseUrl>;

const Schema = z.object({
  database: z.object({ url: DatabaseUrl }),
});
```

`DatabaseUrl` ve `string` artık farklı tiplerdir; `DatabaseUrl` beklenen
bir yere düz bir string geçiremezsiniz. "Doğru yapılandırma anahtarını
okumayı unuttum" hatalarını tip düzeyinde yakalar.

## Kaçınılması gereken kalıplar {#anti-patterns}

- **Her yerde `z.unknown()` kullanmak.** Amacı ortadan kaldırır.
  Belirli tipler kullanın; bir değer birkaç farklı biçimden biri
  olabiliyorsa union kullanın.
- **Şema yerine kod içinde doğrulama yapmak.** `onInit` içinde bir
  çalışma zamanı kontrolü, durumdan türetilen değişmezler (örneğin
  veritabanı şemasının kodumla eşleşmesi) için uygundur; ancak
  yapılandırma biçimi için değil — şema bunun için vardır.
- **Üretim değerleri için opsiyonel veya varsayılan tanımlamak.**
  Varsayılanları geliştirme ortamı kolaylıkları için kullanın. Üretim
  değerleri zorunlu olmalıdır ki eksik bir değer başlangıcın başarısız
  olmasına yol açsın.

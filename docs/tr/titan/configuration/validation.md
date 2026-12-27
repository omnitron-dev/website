---
sidebar_position: 3
id: "tr/titan/configuration/validation"
slug: "/tr/docs/titan/configuration/validation"
title: "Yapılandırma Doğrulama"
description: "Şema denetimli yapılandırma — gece 3'te değil, başlangıçta hata verin."
locale: "tr"
canonicalId: "titan/configuration/validation"
canonicalSha256: "aa5b9356a2622c13"
---

# Yapılandırma Doğrulama {#configuration-validation}

Yapılandırmanız için tipli bir şema, elde edebileceğiniz en düşük maliyetli güvenilirlik kazanımıdır. Hatalı yapılandırma, saatler sonra çalışma zamanında çökmek yerine başlangıçta yakalanan bir hataya dönüşür.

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

:::warning{title="İç içe bir nesnede .default({}) kullanımı iç varsayılanları düşürür"}

zod 4 içinde `.default(v)` bir **çıkış (output)** varsayılanıdır: anahtar mevcut olmadığında `v`, ayrıştırılmadan olduğu gibi döndürülür. Dolayısıyla `z.object({ tier: …default('memory') }).default({})` ifadesi `{}` döndürür — iç varsayılanlar hiç çalışmaz ve şema böyle olamayacağını söylüyormuş gibi görünse de `config.cache.tier` değeri `undefined` olur. TypeScript bunu reddeder (varsayılan değer çıkış tipini karşılamalıdır); bu uyarıyı tip zorlamasıyla (cast) susturmamakta fayda vardır.

`.prefault({})` ise **giriş (input)** varsayılanıdır: değer ayrıştırılır, böylece iç varsayılanlar uygulanır ve `{ tier: 'memory', ttlMs: 60000 }` elde edersiniz. Nesneyi açıkça yazmak da — `.default({ tier: 'memory', ttlMs: 60_000 })` — işe yarar; ancak her varsayılanı iki kez belirtme maliyetiyle.
:::

Şemayı bağlayın. **`validateOnStartup` zorunludur** — varsayılan bir değeri yoktur; bu nedenle tek başına bir şema hiçbir şey tarafından ayrıştırılmaz ve geçersiz bir yapılandırma sessizce yüklenir:

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  validateOnStartup: true,
  sources: [...],
})
```

## Başlangıçta ne olur {#what-happens-at-boot}

1. Kaynaklar yüklenir ve aday bir yapılandırma nesnesinde birleştirilir.
2. Aday nesne şemaya göre ayrıştırılır.
3. Başarılı olursa: tipli sonuç dondurulur ve `ConfigService` üzerinden sunulur.
4. Başarısız olursa: `ConfigService.initialize()` metodu `Errors.badRequest('Configuration validation failed', { errors })` fırlatır ve bu durum `BAD_REQUEST` kodlu bir `TitanError` olarak yüzeye çıkar. Ayrı bir `ConfigValidationError` sınıfı yoktur.

Geçersiz olan her alan, her Zod sorunu için bir girdi olacak şekilde `details.errors` içinde taşınır:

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

`path`, Zod sorun yolunun `.` ile birleştirilmiş halidir; dolayısıyla iç içe bir alan `database.url` olarak görünür. CI'da hızlı hata almak (fail fast) için bunu kullanın: yerelde doğrulanmayan bir yapılandırma üretim ortamında da doğrulanmayacaktır.

Bu mekanizma, yukarıdaki gibi yalnızca hem `validateOnStartup` hem de `schema` ayarlandığında çalışır.

## Varsayılanlar {#defaults}

Şema düzeyindeki varsayılanlar (`z.number().default(60_000)`), hiçbir kaynak bu değeri sağlamadığında uygulanır. Burası "geliştirme için makul varsayılan" değerler için doğru yerdir:

```typescript
cache: z.object({
  ttlMs: z.number().int().positive().default(60_000),
})
```

Üretim varsayılanlarını buraya koymayın — açıkça görünmeleri için `production.yaml` dosyasından gelmelidirler.

## Tip zorlama (Coercion) {#coercion}

`@omnitron-dev/titan/validation`, ortam değişkeni kaynakları için tip zorlama (coercion) etkinleştirilmiş Zod sunar. Bir `z.number()` alanı değerini `"3000"` string'inden okuyup sayıya dönüştürebilir. Aynı durum boolean ve tarih tipleri için de geçerlidir.

Daha katı ayrıştırma için (kaynağın doğru tipi sağlaması gerektiğinde) `z.number().strict()` vb. kullanın.

## Bölüm bazlı doğrulama {#per-section-validation}

Tüm şemayı yüklemeden yapılandırmanın yalnızca belirli bir dilimini doğrulayabilirsiniz:

```typescript
const cacheConfig = this.config.getTyped<CacheConfig>(CacheConfigSchema, 'cache');
//      ^? CacheConfig (z.infer<typeof CacheConfigSchema>)
```

`getTyped<T>(schema, path?)`, `path` konumundaki değeri (veya `path` belirtilmezse tüm yapılandırmayı) ayrıştırır ve eşleşmezse hata fırlatır.

Seçenekleri genel yapılandırmanın bir alt ağacı olan dinamik modüllerde kullanışlıdır.

## Güvenlik için markalı tipler (Branded types) {#branded-types-for-safety}

Asla yanlışlıkla birbirinin yerine kullanılmaması gereken değerler için (örneğin URL'ler ile düz string'ler), Zod'un `.brand` özelliğini kullanın:

```typescript
const DatabaseUrl = z.string().url().brand<'DatabaseUrl'>();
type DatabaseUrl = z.infer<typeof DatabaseUrl>;

const Schema = z.object({
  database: z.object({ url: DatabaseUrl }),
});
```

`DatabaseUrl` ve `string` artık birbirinden farklı tiplerdir; `DatabaseUrl` beklenen bir yere düz bir string geçemezsiniz. "Doğru yapılandırma anahtarını okumayı unuttum" hatalarını tip düzeyinde yakalar.

## Kaçınılması gereken kalıplar {#anti-patterns}

- **Her yerde `z.unknown()` kullanmak.** Amacı ortadan kaldırır. Belirli tipler kullanın; bir değer birkaç farklı biçimden biri olabiliyorsa union kullanın.
- **Şema yerine kod içinde doğrulama yapmak.** `onInit` içinde çalışma zamanı kontrolü durumdan türetilen değişmezler (veritabanı şemasının kodumla eşleşmesi gibi) için uygundur, ancak yapılandırma biçimi için değil — şema tam olarak bunun içindir.
- **Üretim değerleri için isteğe bağlı (optional) ve varsayılan (default) kullanımı.** Varsayılanları geliştirme kolaylıkları için kullanın. Üretim değerleri zorunlu olmalıdır; böylece eksik bir değer başlangıcı durdurur.

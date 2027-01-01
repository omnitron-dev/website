---
sidebar_position: 1
id: "tr/titan/configuration/overview"
slug: "/tr/docs/titan/configuration/overview"
title: "Yapılandırma"
description: "Titan uygulamaları için katmanlı, doğrulanmış ve çalışırken yeniden yüklenebilir yapılandırma."
locale: "tr"
canonicalId: "titan/configuration/overview"
canonicalSha256: "c6d85656dab426b0"
---

# Yapılandırma {#configuration}

`ConfigModule`, her Titan uygulamasıyla (`LoggerModule` ve `NETRON_TOKEN` `Netron` singleton'ı ile birlikte) otomatik olarak yüklenen çekirdek servislerden biridir. Kendi modülünüzü sağlamanız gerekiyorsa `disableCoreModules: true` ile devre dışı bırakın.

Bu giriş noktasıdır. Ayrıntılar şuralarda:

- [Kaynaklar](./sources.md) — dosyalar, env, argv, nesneler, uzak kaynaklar.
- [Doğrulama](./validation.md) — başlangıçta şema kontrollü yapılandırma.
- [Anlık Yeniden Yükleme](./hot-reload.md) — `ConfigWatcherService` ve `onChange` geri çağrısı.

## Zihinsel model {#the-mental-model}

Yapılandırma **katmanlıdır**: birden fazla kaynak tek bir tiplenmiş nesne içinde birleşir. Sonraki kaynaklar öncekilerin üzerine yazar. İsteğe bağlı olarak bir Zod şemasına göre doğrulanır.

```typescript
import { ConfigModule } from '@omnitron-dev/titan/module/config';

@Module({
  imports: [
    ConfigModule.forRoot({
      schema: AppConfigSchema,
      sources: [
        { type: 'file', path: 'config/default.yaml' },
        { type: 'env',  prefix: 'APP_' },
      ],
      validateOnStartup: true,
      watchForChanges:   true,
    }),
  ],
})
class AppModule {}
```

`ConfigModule.forRoot` ayrıca `defaults` (satır içi varsayılanlar için kısa yol), `cache: { enabled, ttl }`, `global` ve `environment` seçeneklerini de kabul eder. Asenkron kurulum için `ConfigModule.forRootAsync({ useFactory, inject?, imports?, global? })`, tiplenmiş özellik alt ağaçları için ise `ConfigModule.forFeature(name, schema)` kullanın.

> **`v0.4.46` sürümünde üç `ConfigModule` uyarısı:**
> - `defaults`, **`sources` da sağlandığında yoksayılır** — `sources` geçiriyorsanız, bunun yerine `sources` içinde ilk sıraya `{ type: 'object', data: defaults }` ekleyin.
> - `ConfigModule.forRootAsync({ imports })`, `imports` seçeneğini döndürülen `DynamicModule` içine **eklemez** — `inject` için gereken modülleri doğrudan kök veya özellik modülünüzde içe aktarın.
> - `ConfigModule.forFeature(name, schema)`, doğrulanmış asenkron fabrika sağlayıcısını `createToken(\`Config:${name}\`)` (`@omnitron-dev/titan/nexus` içinden) altında kaydeder; dolayısıyla tiplenmiş dilimi almak için bu token'ı enjekte edin.

## Yapılandırmayı okuma {#reading-config}

### `ConfigService` üzerinden {#through-configservice}

```typescript
import { Inject, Service } from '@omnitron-dev/titan';
import { ConfigService, CONFIG_SERVICE_TOKEN } from '@omnitron-dev/titan/module/config';

@Service({ name: 'Users' })
class UsersService {
  constructor(@Inject(CONFIG_SERVICE_TOKEN) private readonly config: ConfigService) {}

  @Public()
  async findById(id: string) {
    const ttl = this.config.get<number>('cache.ttlMs', 60_000);
    // For schema-validated, default-populated reads, use getTyped():
    const cache = this.config.getTyped(CacheConfigSchema, 'cache');
    // …
  }
}
```

`get<T>(path, default?)`, noktalı yoldaki değeri çağıranın sağladığı `<T>` jenerik tipini kullanarak döndürür (modül düzeyindeki Zod şemasından **otomatik olarak tiplenmez**). Zod doğrulaması, çıkarılan dönüş tipleri ve Zod `.default()` / `.prefault()` değerlerinin uygulanmasını istediğinizde `getTyped<T>(schema, path?)` (veya `ConfigModule.forFeature(name, schema)`) kullanın.

### Dekoratörler üzerinden {#through-decorators}

```typescript
import { Service } from '@omnitron-dev/titan';
import { ConfigService, InjectConfig } from '@omnitron-dev/titan/module/config';

@Service({ name: 'Users' })
class UsersService {
  constructor(@InjectConfig() private readonly config: ConfigService) {}
}
```

`@omnitron-dev/titan/module/config` içindeki `@InjectConfig()`, `@Inject(CONFIG_SERVICE_TOKEN)` için bir parametre dekoratörü kısa yoludur — ham bir yapılandırma nesnesi değil, **`ConfigService` örneğini** enjekte eder. (Not: `@omnitron-dev/titan/decorators`, Nexus'un dahili yapılandırma deposu tarafından desteklenen ayrı bir `@InjectConfig(path)` dekoratörü dışa aktarır.)

:::warning{title="`v0.4.46` sürümünde yalnızca meta veri içeren yapılandırma dekoratörleri"}
`@omnitron-dev/titan/module/config` içindeki `@Config`, `@ConfigSchema`, `@Configuration`, `@ConfigWatch`, `@ConfigDefaults` ve `@ConfigProvider` (bir metot dekoratörü), `v0.4.46` sürümünde yalnızca meta veri tutan taslaklardır ve `ConfigModule`, `ConfigService` veya Nexus DI'ya **bağlı değildir** (`@Config`, hiçbir şeyin atamadığı `this.__configService` alanını okur, bu yüzden her zaman `undefined` olarak değerlendirilir). `ConfigService`'i her zaman `@Inject(CONFIG_SERVICE_TOKEN)` (veya `@InjectConfig()`) aracılığıyla enjekte edin ve değişikliklere `config.onChange(...)` ile abone olun.
:::

## Neden başlangıçta doğrulamalı? {#why-validate-at-boot}

Yapılandırmanız için tiplenmiş bir şema şu anlamlara gelir:

- **Hatalı yapılandırma başlangıçta çöker**, hatalı değere ihtiyaç duyan ilk çağrıda değil.
- **Tiplenmiş alt ağaç okumaları** — `config.getTyped(CacheConfigSchema, 'cache')` ve `ConfigModule.forFeature('cache', CacheConfigSchema)`, varsayılanların uygulandığı çıkarılmış Zod tipini döndürür.
- **Dokümantasyon şemanın içinde yaşar** — okuyucular, Zod şemasını okuyarak uygulamanın hangi yapılandırmayı kabul ettiğini bilir.

## Ne zaman ne kullanmalı {#when-to-use-what}

| Yaklaşım | Ne zaman |
| -------- | -------- |
| `ConfigService.get(path, default?)` | Tekil anahtarları veya dinamik anahtar yollarını okurken |
| `ConfigService.getTyped(schema, path?)` | Zod varsayılanları uygulanmış, doğrulanmış, tiplenmiş alt ağaç okumalarında |
| `ConfigModule.forFeature(name, schema)` | Bir modüle doğrulanmış bir özellik yapılandırma dilimi sağlarken |
| Derleme zamanı sabitleri | Ortama göre değişmeyen derleme zamanı değerleri |

Ortama göre değişen değerler için **her zaman** yapılandırma kullanın — kodun içine sabit kodlanmış `localhost:5432` sizi tek bir dağıtıma kilitler.

## Okumaya devam edin {#read-on}

- [Kaynaklar](./sources.md) — her kaynak türü ve kabul ettiği değerler.
- [Doğrulama](./validation.md) — şema desenleri ve hata yönetimi.
- [Anlık Yeniden Yükleme](./hot-reload.md) — `ConfigWatcherService` ve `ConfigService.onChange()` geri çağrısı.

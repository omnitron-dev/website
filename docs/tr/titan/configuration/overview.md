---
sidebar_position: 1
id: "tr/titan/configuration/overview"
slug: "/tr/docs/titan/configuration/overview"
title: "Yapılandırma"
description: "Titan uygulamaları için katmanlı, doğrulanabilir ve çalışma anında yeniden yüklenebilir yapılandırma."
locale: "tr"
canonicalId: "titan/configuration/overview"
canonicalSha256: "05dead749f17bccd"
---

# Yapılandırma {#configuration}

`ConfigModule`, her Titan uygulamasıyla birlikte otomatik olarak yüklenen
iki çekirdek modülden biridir (diğeri `LoggerModule`'dür). Kendi modülünüzü
sağlamanız gerekiyorsa `disableCoreModules: true` ile devre dışı bırakabilirsiniz.

Bu sayfa giriş noktasıdır. Ayrıntılar için:

- [Kaynaklar](./sources.md) — dosyalar, ortam değişkenleri, argv, nesneler ve uzak kaynaklar.
- [Doğrulama](./validation.md) — başlatma sırasında şema denetimli yapılandırma.
- [Anında Yeniden Yükleme](./hot-reload.md) — `ConfigWatcherService` ve `onChange` geri çağrısı.

## Zihinsel model {#the-mental-model}

Yapılandırma **katmanlıdır**: birden fazla kaynak tek bir tipli nesnede
birleşir. Sonraki kaynaklar öncekilerin üzerine yazar. İsteğe bağlı
olarak bir Zod şemasına göre doğrulanır.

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

`ConfigModule.forRoot` ayrıca `defaults` (kısaltılmış satır içi varsayılanlar),
`cache: { enabled, ttl }`, `global` ve `environment` seçeneklerini de kabul eder.
Asenkron kurulum için `ConfigModule.forRootAsync({ useFactory, inject?, imports?, global? })`,
tipli özellik alt ağaçları için ise `ConfigModule.forFeature(name, schema)` kullanın.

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

`get<T>(path, default?)`, nokta ayrılmış yoldaki değeri çağıran tarafından
sağlanan `<T>` jenerik tipiyle döndürür (modül düzeyindeki Zod şemasından
**otomatik olarak tiplenmez**). Zod doğrulaması, çıkarımlanan dönüş tipleri ve
Zod `.default()` / `.prefault()` değerlerinin uygulanmasını istediğinizde
`getTyped<T>(schema, path?)` (veya `ConfigModule.forFeature(name, schema)`) kullanın.

### Dekoratörler üzerinden {#through-decorators}

```typescript
import { Service } from '@omnitron-dev/titan';
import { ConfigService, InjectConfig } from '@omnitron-dev/titan/module/config';

@Service({ name: 'Users' })
class UsersService {
  constructor(@InjectConfig() private readonly config: ConfigService) {}
}
```

`@omnitron-dev/titan/module/config` içindeki `@InjectConfig()`,
`@Inject(CONFIG_SERVICE_TOKEN)` için bir parametre dekoratörü kısaltmasıdır —
ham bir yapılandırma nesnesi değil, **`ConfigService` örneğini** enjekte eder.
(Not: `@omnitron-dev/titan/decorators`, Nexus'un dahili yapılandırma deposu
tarafından desteklenen ayrı bir `@InjectConfig(path)` dekoratörü dışa aktarır.)

:::warning{title="`v0.4.43` sürümünde yalnızca meta veri sağlayan yapılandırma dekoratörleri"}
`@omnitron-dev/titan/module/config` içindeki `@Config`, `@ConfigSchema`,
`@Configuration`, `@ConfigWatch`, `@ConfigDefaults` ve `@ConfigProvider`
(bir metot dekoratörü) `v0.4.43` sürümünde yalnızca meta veri ekleyen
taslaklardır ve `ConfigModule`, `ConfigService` veya Nexus DI ile bağlantılı
**değildir** (`@Config`, hiçbir şey tarafından atanmayan `this.__configService`
alanını okuduğundan her zaman `undefined` döner). `ConfigService`'i her zaman
`@Inject(CONFIG_SERVICE_TOKEN)` (veya `@InjectConfig()`) aracılığıyla
enjekte edin ve değişikliklere `config.onChange(...)` ile abone olun.
:::

## Neden başlatma sırasında doğrulanmalı {#why-validate-at-boot}

Yapılandırmanız için tipli bir şema kullanmak şu avantajları sağlar:

- **Hatalı yapılandırma başlatma anında başarısız olur**; hatalı değere
  ihtiyaç duyan ilk çağrıda değil.
- **Tipli alt ağaç okumaları** — `config.getTyped(CacheConfigSchema, 'cache')`
  ve `ConfigModule.forFeature('cache', CacheConfigSchema)`, varsayılanlar
  uygulanmış çıkarımlanan Zod tipini döndürür.
- **Dokümantasyon şemanın içinde yaşar** — okuyucular, Zod şemasını
  inceleyerek uygulamanın hangi yapılandırmaları kabul ettiğini görebilir.

## Ne zaman hangisi kullanılmalı {#when-to-use-what}

| Yaklaşım | Ne zaman |
| -------- | -------- |
| `ConfigService.get(path, default?)` | Tekil anahtarları veya dinamik anahtar yollarını okurken |
| `ConfigService.getTyped(schema, path?)` | Zod varsayılanları uygulanmış, doğrulanmış ve tipli alt ağaç okumaları için |
| `ConfigModule.forFeature(name, schema)` | Bir modüle doğrulanmış özellik yapılandırma dilimi sağlarken |
| Derleme zamanı sabitleri | Ortama göre değişmeyen derleme zamanı değerleri için |

Ortama göre değişen değerler için **her zaman** yapılandırma kullanın —
koda sabitlenmiş `localhost:5432`, sizi tek bir dağıtıma kilitler.

## Okumaya devam edin {#read-on}

- [Kaynaklar](./sources.md) — her kaynak türü ve kabul ettiği seçenekler.
- [Doğrulama](./validation.md) — şema desenleri ve hata yönetimi.
- [Anında Yeniden Yükleme](./hot-reload.md) — `ConfigWatcherService` ve
  `ConfigService.onChange()` geri çağrısı.

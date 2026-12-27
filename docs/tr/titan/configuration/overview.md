---
sidebar_position: 1
id: "tr/titan/configuration/overview"
slug: "/tr/docs/titan/configuration/overview"
title: "Yapılandırma"
description: "Titan uygulamaları için katmanlı, doğrulanmış ve çalışırken yeniden yüklenebilir yapılandırma."
locale: "tr"
canonicalId: "titan/configuration/overview"
canonicalSha256: "c0bf5c65f3708429"
---

# Yapılandırma {#configuration}

`ConfigModule`, her Titan uygulamasıyla otomatik yüklenen iki çekirdek
modülden biridir (diğeri `LoggerModule`'dür). Kendi modülünüzü sağlamanız
gerekiyorsa `disableCoreModules: true` ile devre dışı bırakın.

Burası giriş noktasıdır. Ayrıntılar şu sayfalardadır:

- [Kaynaklar](./sources.md) — dosyalar, ortam değişkenleri (env), argv, nesneler, uzak kaynaklar.
- [Doğrulama](./validation.md) — başlangıçta şema ile denetlenmiş yapılandırma.
- [Çalışırken Yeniden Yükleme](./hot-reload.md) — `ConfigWatcherService` ve `onChange` geri çağrısı.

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
    // …
  }
}
```

`get<T>(path, default?)` noktalı yoldaki tipli değeri döndürür.
Anahtar eksikse varsayılan değer döndürülür.

### Dekoratörler üzerinden {#through-decorators}

```typescript
import { Config, InjectConfig } from '@omnitron-dev/titan/module/config';

@Service({ name: 'Users' })
class UsersService {
  @Config('cache.ttlMs', 60_000)
  private readonly cacheTtl!: number;

  @InjectConfig()
  private readonly fullConfig!: AppConfig;
}
```

`@Config(path, default?)` belirli bir değeri enjekte eder. `@InjectConfig()`
tam yapılandırma nesnesini enjekte eder.

Ek yapılandırma dekoratörleri:

| Dekoratör                  | Etki                                                  |
| -------------------------- | ------------------------------------------------------- |
| `@ConfigSchema(schema)`    | Bu sınıfın yapılandırma alt ağacı için sınıf düzeyinde Zod şeması |
| `@Configuration(prefix?)`  | Bir sınıfı yapılandırma ön ekine bağlar (alanları otomatik doldurur) |
| `@ConfigWatch(path)`       | İzlenen yol değiştiğinde metot çalışır               |
| `@ConfigDefaults({...})`   | Sınıf düzeyinde varsayılan değerler sağlar                         |
| `@ConfigProvider(name)`    | Bir sınıfı özel yapılandırma sağlayıcısı olarak işaretler |

## Neden başlangıçta doğrulanmalı {#why-validate-at-boot}

Yapılandırmanız için tipli bir şema şu anlama gelir:

- **Hatalı yapılandırma başlangıçta çöker**, hatalı değere ihtiyaç duyan
  ilk çağrıda değil.
- **Kodda tip güvenliği** — `config.get('database.url')` `string | undefined`
  değil, şemanın tipini döndürür.
- **Dokümantasyon şemanın içinde yaşar** — okuyucular Zod şemasını
  okuyarak uygulamanın hangi yapılandırmaları kabul ettiğini bilir.

## Ne zaman ne kullanılmalı {#when-to-use-what}

| Yaklaşım                  | Ne zaman                                                |
| ------------------------- | --------------------------------------------------- |
| `ConfigService.get(path)` | İlişkisiz birden fazla anahtarı okurken; dinamik anahtar yolları |
| `@Config(path, default?)` | Bir sınıf bir veya iki belirli değere ihtiyaç duyduğunda |
| `@Configuration(prefix)`  | Bir sınıf bir yapılandırma alt ağacının *tipli bir görünümü* olduğunda |
| Derleme zamanı sabitleri    | Ortama göre değişmeyen derleme zamanı değerleri |

Ortama göre değişen değerler için **her zaman** yapılandırma kullanın —
koda sabitlenmiş `localhost:5432` sizi tek bir dağıtıma kilitler.

## Okumaya devam edin {#read-on}

- [Kaynaklar](./sources.md) — her kaynak türü ve kabul ettiği değerler.
- [Doğrulama](./validation.md) — şema desenleri ve hata
  yönetimi.
- [Çalışırken Yeniden Yükleme](./hot-reload.md) — `ConfigWatcherService` ve
  `ConfigService.onChange()` geri çağrısı.

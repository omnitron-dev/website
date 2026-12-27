---
sidebar_position: 1
id: "tr/titan/application/index"
slug: "/tr/docs/titan/application"
title: "Uygulama"
description: "Titan uygulama çekirdeği — nelere sahip olduğu, neleri dışa açtığı ve nasıl kullanıldığı."
locale: "tr"
canonicalId: "titan/application/index"
canonicalSha256: "a12eb4fe4d0be7f3"
---

# Uygulama {#application}

`Application` nesnesi çalışma zamanı çekirdeğidir. Konteyneri, yaşam döngüsünü,
modül kayıt defterini ve olay veri yolunu bünyesinde barındırır. Her Titan
sürecinde tam olarak bir tane bulunur.

## Genel arayüz {#public-surface}

```typescript
import {
  Application,
  createApp,
  createAndStartApp,
  startApp,
  ApplicationToken,
  type IApplication,
  type IApplicationOptions,
} from '@omnitron-dev/titan';
```

| Sembol                  | Amaç                                                     |
| ----------------------- | -------------------------------------------------------- |
| `Application`           | Orkestratör sınıfı                                       |
| `Application.create()`  | Statik **eşzamansız (async)** fabrika metodu; modülleri ve çekirdek modülleri kaydeder, yapılandırılmış (henüz başlatılmamış) bir uygulama döndürür |
| `createApp`             | Eşzamanlı `new Application(options)` — yalnızca kurucuyu (constructor) sarmalar; modülleri veya çekirdek modülleri **kaydetmez** (bunlar `start()` sırasında tembel olarak çalıştırılır) |
| `createAndStartApp()`   | Tek çağrıda önyükleme: `createApp` + her modül için `app.use(...)` + `app.start()` |
| `startApp`              | Eşzamanlı `createApp` + `await app.start()`              |
| `IApplication`          | Genel arayüz                                             |
| `IApplicationOptions`   | Kurucu (constructor) seçenekleri                         |
| `ApplicationToken`      | Uygulamayı bir sağlayıcıya (provider) enjekte etmek için DI belirteci |

## Minimal uygulama {#the-minimal-app}

```typescript
import { Application, Module, Injectable, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';

@Injectable()
@Service({ name: 'Calculator' })
class CalculatorService {
  @Public()
  add(a: number, b: number): number {
    return a + b;
  }
}

@Module({
  providers: [CalculatorService],
})
class AppModule {}

const app = await Application.create({ modules: [AppModule] });
await app.start();
```

Sırasıyla üç şey gerçekleşir:

1. `Application.create` konteyneri oluşturur, `AppModule` modülünü kaydeder
   ve `CalculatorService` servisini çözümler (varsayılan olarak singleton kapsamı).
2. `app.start()` her sağlayıcı için yaşam döngüsü aşamalarını çalıştırır.
3. Uygulama **çalışır durumdadır**. `CalculatorService.add` çağrıları
   konteyner üzerinden yönlendirilir.

> **Ağ iletişimi çekirdekte yer almaz.** Titan'ın çekirdeği kendi başına
> HTTP/WebSocket/TCP/Unix aktarımlarına (transport) bağlanmaz. Netron
> aktarımları, bu iş için ayrılmış modüller aracılığıyla (veya `Netron`
> nesnesini oluşturup bir aktarım kaydeden kendi sağlayıcı kurulumunuzla)
> bağlanır. Aktarım bağlama kalıpları için
> [Netron RPC](../netron.md) sayfasına bakın.

## `Application.create` — iki aşırı yükleme (overload) {#applicationcreate--two-overloads}

```typescript
// Form 1: module-first.
static create(module: ModuleInput, options?: IApplicationOptions): Promise<Application>;

// Form 2: options-only (matches the canonical README example).
static create(options?: CreateOptions): Promise<Application>;
```

`CreateOptions`, modül bağlantılarıyla `IApplicationOptions` arayüzünü genişletir:

```typescript
const app = await Application.create({
  // From IApplicationOptions
  name:    'my-api',
  version: '2.3.1',
  container: undefined,
  config:    undefined,
  debug:     false,
  logging:   { level: 'info' },
  gracefulShutdownTimeout: 30_000,
  disableGracefulShutdown: false,
  disableCoreModules:      false,

  // Module wiring
  modules:    [AppModule],
  imports:    [],            // module tokens to import without registering classes
  providers:  [],            // [token, providerDef][] tuples for root-level providers

  // Auto-discovery (off by default)
  autoDiscovery: false,
  scanPaths:     ['./modules', './src/modules'],
  excludePaths:  [],
});
```

Tüm alanlar isteğe bağlıdır. Çatı (framework) makul varsayılan değerler
seçer — argümansız bir çağrı, boş da olsa kullanılabilir bir uygulama döndürür.

## Çekirdek modüller {#core-modules}

`disableCoreModules` değeri `false` olduğunda (varsayılan), çatı iki
modülü otomatik olarak yükler:

- `ConfigModule` — dosya/ortam değişkeni/nesne/argv kaynaklarıyla tipli
  yapılandırma. Bkz. [Yapılandırma](../configuration/overview.md).
- `LoggerModule` — pino tabanlı yapısal günlükleme (logging). Bkz.
  [Günlükleme](../logging/overview.md).

Kendi yapılandırma ve günlükleyici kaynaklarınızı sağlıyorsanız
`disableCoreModules: true` geçin.

## DI katılımcısı olarak uygulama {#the-application-as-a-di-participant}

Uygulama, konteynere kendisini `ApplicationToken` altında kaydeder.
Genel API'sine erişmeniz gereken yerlerde bunu enjekte edin:

```typescript
import { ApplicationToken, type IApplication, Inject, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';

@Service({ name: 'AdminService' })
export class AdminService {
  constructor(@Inject(ApplicationToken) private readonly app: IApplication) {}

  @Public()
  state() { return this.app.state; }

  @Public()
  uptime() { return this.app.uptime; }
}
```

Çoğu servis doğrudan `IApplication` arayüzüne bağımlı olmamalıdır —
gereksinim duyduğunuz belirli servise (`LoggerService`, `ConfigService`)
bağımlı olun. `ApplicationToken` belirtecine yalnızca çekirdeğin kendisine
ihtiyaç duyduğunuzda (yaşam döngüsü denetimi, olay aboneliği, çalışma zamanı
metrikleri) başvurun.

## Çekirdeğin dışa açtıkları {#what-the-kernel-exposes}

Her yetenek için ilgili başvuru sayfasını inceleyin:

| Yetenek                 | Sayfa                                                 |
| ----------------------- | ----------------------------------------------------- |
| Önyükleme (Bootstrap)   | [Önyükleme](./bootstrap.md)                           |
| Yaşam döngüsü kancaları | [Yaşam Döngüsü](./lifecycle.md)                       |
| Zarif kapatma           | [Kapatma](./shutdown.md)                              |
| Sağlık durumu           | [Sağlık Durumu](./health.md)                          |
| Olaylar                 | [Olaylar](./events.md)                                |

## Kurallar ve yaklaşımlar {#conventions}

- **Süreç başına bir Application.** Aynı süreç içinde ikinci bir
  `Application.create()` çağrısı desteklenir ancak nadiren yararlıdır —
  konteyner, yaşam döngüsü ve Netron kayıt defteri süreç kapsamlıdır.
- **Üst düzey `await`.** `Application.create` ve `start` eşzamansızdır
  (async). Bunları her zaman üst düzeyde `await` ile bekleyin.
- **Her hatayı yakalamayın.** `start()` içindeki bir hata süreci
  çökertmelidir. Bir denetleyici (Omnitron orkestratörü, systemd, K8s)
  süreci yeniden başlatır. Hatayı yakalayıp devam etmek, yarı başlatılmış
  bir sürecin çalışmaya devam etmesine yol açar — ki Titan tam olarak bu
  durumu önlemek için tasarlanmıştır.

→ Başvuru: [Omnitron Uygulaması](../../omnitron/overview.md)

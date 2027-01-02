---
sidebar_position: 1
id: "tr/titan/application/index"
slug: "/tr/docs/titan/application"
title: "Uygulama"
description: "Titan uygulama çekirdeği — nelere sahip olduğu, neleri dışa açtığı ve nasıl kullanılacağı."
locale: "tr"
canonicalId: "titan/application/index"
canonicalSha256: "0525581f3f9ee997"
---

# Uygulama {#application}

`Application` nesnesi çalışma zamanı çekirdeğidir. Konteynerin, yaşam döngüsünün, modül kayıt defterinin ve olay veri yolunun (event bus) sahibidir. Her Titan sürecinde tam olarak bir adet bulunur.

## Genel API yüzeyi {#public-surface}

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

| Sembol | Amaç |
| --- | --- |
| `Application` | Orkestratör sınıfı |
| `Application.create()` | Statik **eşzamansız (async)** fabrika metodu; modülleri + çekirdek modülleri kaydeder, yapılandırılmış (henüz başlatılmamış) bir uygulama döndürür |
| `createApp` | Eşzamanlı `new Application(options)` — yalnızca yapıcıyı (constructor) sarmalar; modülleri veya çekirdek modülleri **kaydetmez** (bunlar `start()` çağrısında tembel olarak çalıştırılır) |
| `createAndStartApp()` | Tek çağrıda önyükleme: `createApp` + her modül için `app.use(...)` + `app.start()` |
| `startApp` | Eşzamanlı `createApp` + `await app.start()` |
| `IApplication` | Genel arayüz |
| `IApplicationOptions` | Yapıcı (constructor) seçenekleri |
| `ApplicationToken` | Uygulamayı bir sağlayıcıya enjekte etmek için kullanılan DI belirteci (token) |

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

1. `Application.create` konteyneri oluşturur, `AppModule` modülünü kaydeder ve `CalculatorService` servisini (varsayılan olarak singleton kapsamıyla) çözümler.
2. `app.start()` her sağlayıcı için yaşam döngüsü aşamalarını çalıştırır.
3. Uygulama artık **çalışır durumdadır**. `CalculatorService.add` çağrıları konteyner üzerinden yönlendirilir.

> **Ağ iletişimi çekirdeğin içinde değildir.** Titan'ın çekirdeği tek başına HTTP/WebSocket/TCP/Unix aktarımlarını (transports) bağlamaz. Netron aktarımları özel modüller aracılığıyla (veya `Netron` oluşturan ve bir aktarım kaydeden kendi sağlayıcı kurulumunuzla) bağlanır. Aktarım bağlama kalıpları için bkz. [Netron RPC](../netron.md).

## `Application.create` — iki aşırı yükleme (overload) {#applicationcreate--two-overloads}

```typescript
// Form 1: module-first.
static create(module: ModuleInput, options?: IApplicationOptions): Promise<Application>;

// Form 2: options-only (matches the canonical README example).
static create(options?: CreateOptions): Promise<Application>;
```

`CreateOptions`, `IApplicationOptions` arayüzünü modül bağlama seçenekleriyle genişletir:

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
  processHandlers:         true,
  disableGracefulShutdown: false,
  disableCoreModules:      false,

  // Module wiring
  modules:    [AppModule],
  imports:    [],            // module tokens to import without registering classes
  providers:  [],            // [token, providerDef][] tuples for root-level providers

  // Auto-discovery (off by default)
  autoDiscovery: false,
  scanPaths:     ['./src/modules', './dist/modules', './lib/modules'], // default in Application.create(); titan() uses ['./modules', './src/modules']
  excludePaths:  [],
});
```

Tüm alanlar isteğe bağlıdır. Çatı mantıklı varsayılan değerler seçer — argümansız bir çağrı, boş olsa da kullanılabilir bir uygulama döndürür.

## Çekirdek modüller {#core-modules}

`disableCoreModules` değeri `false` olduğunda (varsayılan), çatı üç çekirdek servisi otomatik olarak yükler:

- `ConfigModule` — dosya/ortam değişkeni (env)/nesne/argv kaynaklarıyla tipli yapılandırma. Bkz. [Yapılandırma](../configuration/overview.md).
- `LoggerModule` — pino tabanlı yapılandırılmış günlükleme (logging). Bkz. [Günlükleme](../logging/overview.md).
- `Netron` (`NETRON_TOKEN`) — `config.netron` üzerinden yapılandırılan singleton bir Netron RPC örneği. Bkz. [Netron RPC](../netron.md).

Kendi yapılandırma, günlükleyici ve Netron bağlamalarınızı sağlıyorsanız `disableCoreModules: true` geçin.

## Bir DI katılımcısı olarak uygulama {#the-application-as-a-di-participant}

Uygulama kendisini konteynere `ApplicationToken` altında kaydeder. Genel API'sine erişmeniz gereken yerlerde onu enjekte edin:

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

Çoğu servis doğrudan `IApplication` arayüzüne bağımlı olmamalıdır — gereksinim duyduğunuz belirli servise (`LoggerService`, `ConfigService`) bağımlı olun. `ApplicationToken` belirtecine yalnızca çekirdeğin kendisine (yaşam döngüsü denetimi, olay aboneliği, çalışma zamanı metrikleri) ihtiyaç duyduğunuzda başvurun.

## Çekirdeğin dışa açtıkları {#what-the-kernel-exposes}

Her bir yetenek için ilgili başvuru sayfasını inceleyin:

| Yetenek | Sayfa |
| --- | --- |
| Önyükleme (Bootstrap) | [Önyükleme](./bootstrap.md) |
| Yaşam döngüsü kancaları | [Yaşam Döngüsü](./lifecycle.md) |
| Düzgün kapatma | [Kapatma](./shutdown.md) |
| Sağlık | [Sağlık](./health.md) |
| Olaylar | [Olaylar](./events.md) |

## Yerleşik kurallar {#conventions}

- **Süreç başına bir Application.** Aynı süreç içinde ikinci bir `Application.create()` çağrısı desteklenir ancak nadiren yararlıdır — konteyner, yaşam döngüsü ve Netron kayıt defteri süreç kapsamlıdır.
- **Üst düzey `await`.** `Application.create` ve `start` eşzamansızdır (async). Bunları her zaman üst düzeyde `await` ile bekleyin.
- **Her hatayı yakalamayın.** `start()` içindeki bir başarısızlık süreci sonlandırmalıdır (crash). Bir gözetmen (Omnitron orkestratörü, systemd, K8s) süreci yeniden başlatır. Hatayı yakalayıp devam etmek yarı başlatılmış bir sürecin çalışır kalmasına yol açar — tam olarak Titan'ın önlemek için tasarlandığı durum budur.

→ Başvuru: [Omnitron Uygulaması](../../omnitron/overview.md)

---
sidebar_position: 1
id: "tr/titan/application/index"
slug: "/tr/docs/titan/application"
title: "Uygulama"
description: "Titan uygulama çekirdeği — nelere sahip olduğu, neleri sunduğu ve nasıl kullanıldığı."
locale: "tr"
canonicalId: "titan/application/index"
canonicalSha256: "6248245b1035aa24"
---

# Uygulama {#application}

`Application` nesnesi çalışma zamanı çekirdeğidir. Konteyneri, yaşam döngüsünü, modül kayıt defterini ve olay veri yolunu (event bus) yönetir. Her Titan sürecinde tam olarak bir tane bulunur.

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
| `createApp`             | Eşzamanlı `new Application(options)` — yalnızca yapıcıyı sarar; modülleri veya çekirdek modülleri **kaydetmez** (bunlar `start()` çağrıldığında tembel olarak çalıştırılır) |
| `createAndStartApp()`   | Tek çağrılık başlatma: `createApp` + her modül için `app.use(...)` + `app.start()` |
| `startApp`              | Eşzamanlı `createApp` + `await app.start()`              |
| `IApplication`          | Genel arayüz                                             |
| `IApplicationOptions`   | Yapıcı seçenekleri                                       |
| `ApplicationToken`      | Uygulamayı bir sağlayıcıya enjekte etmek için DI belirteci |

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

1. `Application.create` konteyneri oluşturur, `AppModule` modülünü kaydeder ve `CalculatorService` sağlayıcısını (varsayılan olarak singleton kapsamı) çözümler.
2. `app.start()` her sağlayıcı için yaşam döngüsü aşamalarını çalıştırır.
3. Uygulama **çalışır** duruma geçer. `CalculatorService.add` çağrıları konteyner üzerinden yönlendirilir.

> **Ağ iletişimi çekirdeğin içinde değildir.** Titan'ın çekirdeği HTTP/WebSocket/TCP/Unix aktarım katmanlarını kendi başına bağlamaz. Netron aktarım katmanları özel modüller aracılığıyla (veya `Netron` örneği oluşturup bir aktarım kaydeden kendi sağlayıcı kurulumunuzla) bağlanır. Aktarım bağlama kalıpları için [Netron RPC](../netron.md) sayfasına bakın.

## `Application.create` — iki aşırı yükleme {#applicationcreate--two-overloads}

```typescript
// Form 1: module-first.
static create(module: ModuleInput, options?: IApplicationOptions): Promise<Application>;

// Form 2: options-only (matches the canonical README example).
static create(options?: CreateOptions): Promise<Application>;
```

`CreateOptions`, `IApplicationOptions` arayüzünü modül bağlantılarıyla genişletir:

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
  scanPaths:     ['./modules', './src/modules'],
  excludePaths:  [],
});
```

Tüm alanlar isteğe bağlıdır. Çerçeve makul varsayılanları seçer — argümansız bir çağrı bile kullanılabilir (boş olsa da) bir uygulama döndürür.

## Çekirdek modüller {#core-modules}

`disableCoreModules` değeri `false` olduğunda (varsayılan), çerçeve üç çekirdek servisi otomatik olarak yükler:

- `ConfigModule` — dosya/ortam değişkeni/nesne/argv kaynaklı tip güvenli yapılandırma. Bkz. [Yapılandırma](../configuration/overview.md).
- `LoggerModule` — pino tabanlı yapılandırılmış günlükleme. Bkz. [Günlükleme](../logging/overview.md).
- `Netron` (`NETRON_TOKEN`) — `config.netron` üzerinden yapılandırılmış singleton bir Netron RPC örneği. Bkz. [Netron RPC](../netron.md).

Kendi yapılandırma, günlükleyici ve Netron bağlamalarınızı sağlıyorsanız `disableCoreModules: true` geçirin.

## Bir DI bileşeni olarak uygulama {#the-application-as-a-di-participant}

Uygulama, konteynere `ApplicationToken` altında kendisini kaydeder. Genel API'sine erişmeniz gereken yerlerde onu enjekte edin:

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

Çoğu servis doğrudan `IApplication` arayüzüne bağımlı olmamalıdır — ihtiyacınız olan spesifik servise (`LoggerService`, `ConfigService`) bağımlı olun. `ApplicationToken` belirtecini yalnızca çekirdeğin kendisine ihtiyacınız olduğunda (yaşam döngüsü denetimi, olay aboneliği, çalışma zamanı metrikleri) kullanın.

## Çekirdeğin sundukları {#what-the-kernel-exposes}

Her yetenek için ilgili referans sayfasını okuyun:

| Yetenek                 | Sayfa                                                 |
| ----------------------- | ----------------------------------------------------- |
| Önyükleme (Bootstrap)   | [Önyükleme](./bootstrap.md)                           |
| Yaşam döngüsü kancaları | [Yaşam Döngüsü](./lifecycle.md)                       |
| Zarif kapatma           | [Kapatma](./shutdown.md)                              |
| Sağlık                  | [Sağlık](./health.md)                                 |
| Olaylar                 | [Olaylar](./events.md)                                |

## İlkeler {#conventions}

- **Süreç başına bir Application.** Aynı süreç içinde ikinci bir `Application.create()` çağrısı desteklenir ancak nadiren işe yarar — konteyner, yaşam döngüsü ve Netron kayıt defteri tümüyle süreç kapsamlıdır.
- **Üst düzey `await`.** `Application.create` ve `start` eşzamansızdır. Bunları her zaman üst düzeyde (top-level) `await` ile bekleyin.
- **Her hatayı yakalamayın.** `start()` içindeki bir başarısızlık süreci çökertmelidir. Bir denetleyici (Omnitron orkestratörü, systemd, K8s) süreci yeniden başlatacaktır. Hatayı yakalayıp devam etmek yarı başlatılmış bir sürecin çalışır kalmasına yol açar — tam da Titan'ın önlemek için tasarlandığı durum budur.

→ Referans: [Omnitron Uygulaması](../../omnitron/overview.md)

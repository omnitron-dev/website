---
sidebar_position: 2
id: "tr/titan/concepts/architecture"
slug: "/tr/docs/titan/concepts/architecture"
title: "Mimari"
description: "Alt sistemler, sınırlar ve çalışma zamanında neyin neye sahip olduğu."
locale: "tr"
canonicalId: "titan/concepts/architecture"
canonicalSha256: "bace854d1d59d58c"
---

# Mimari {#architecture}

Titan, dokuz odaklanmış alt sistem üzerinde çalışan bir orkestratördür. Her alt sistemin tek bir sorumluluğu, tek bir giriş noktası ve diğerleriyle tiplenmiş (typed) bir sözleşmesi vardır. Sınırları anlamak, çerçeveyi kavramayı ve üzerinde akıl yürütmeyi önemli ölçüde kolaylaştırır.

## Dokuz alt sistem {#the-nine-subsystems}

```mermaid
flowchart TB
  Client[Client / CLI / Console]

  subgraph App["Application Kernel"]
    direction TB
    Bootstrap["Bootstrap<br/>(create + start)"]
    Lifecycle["Lifecycle State Machine"]
    EventBus["Event Bus"]
    ModuleRegistry["Module Registry"]
    ConfigStore["Config Store"]
    HealthAggregator["Health Aggregator"]
    ShutdownCoord["Shutdown Coordinator"]
    ProcessHost["Process Host<br/>(signals, exit)"]
    ServiceExposer["Service Exposer<br/>(Netron binding)"]
  end

  subgraph DI["Nexus DI Container"]
    Providers[Providers]
    Scopes[Scopes]
    Middleware[DI Middleware]
  end

  subgraph Netron["Netron RPC"]
    Services["@Service classes"]
    Transports[Transports]
    NetMiddleware[RPC Middleware]
  end

  Client --> Transports
  Bootstrap --> ModuleRegistry --> DI
  Lifecycle --> ModuleRegistry
  ServiceExposer --> Netron
  DI --> Services
  Transports --> NetMiddleware --> Services
```

Diyagramdaki her blok, belgelenmiş bir genel (public) arayüze sahip gerçek bir tiptir. `src/types/` içinde tanımlanan sözleşmeler dışında hiçbiri diğerini tanımaz.

## Alt sistem sorumlulukları {#subsystem-responsibilities}

### Önyükleme (`Application.create`, `.start`, `.stop`) {#bootstrap-applicationcreate-start-stop}

Önyükleme (bootstrap) katmanı tek giriş noktasıdır. Üç şey yapar ve başka hiçbir şey yapmaz:

1. **Container**'ı oluşturur (aşağıdaki DI bölümüne bakın).
2. **Module Registry**'yi çözümler ve örnekler (aşağıdaki Modüller bölümüne bakın).
3. Kontrolü **Lifecycle** durum makinesine devreder.

Önyükleme tamamlandıktan sonra `Application` nesnesi bir façade (ön yüz) görevi görür — diğer alt sistemlere referanslar tutar ve yeteneklerini küçük bir genel (public) yüzey üzerinden (`use`, `resolve`, `on`, `emit`, `config`) dışa açar.

→ Referans: [Uygulama Önyükleme](../application/bootstrap.md)

### Yaşam döngüsü durum makinesi {#lifecycle-state-machine}

Durumlar arasındaki geçişleri (`created → starting → started → stopping → stopped`) yönetir ve her geçişte kancaları (hooks) **bağımlılık sırasına** göre tetikler. Zaman aşımlarını, paralellik kurallarını ve zorunlu çıkış (hard-exit) garantisini üstlenir.

Durumlar. Genel `app.state` özelliği, çekirdeğin geçiş yaptığı kaba ekseni oluşturan altı değerli **`ApplicationState`** enum'unu bildirir:

| `ApplicationState` | Anlamı                                                                  |
| ------------------ | ----------------------------------------------------------------------- |
| `created`          | Container oluşturuldu, henüz hiçbir kanca tetiklenmedi                  |
| `starting`         | Başlatma dizisi çalışıyor (`onStart` kancaları + modül başlatmaları)    |
| `started`          | Başlatma tamamlandı; servis yüzeyleri yayında                           |
| `stopping`         | Durdurma dizisi çalışıyor (ters bağımlılık sırasıyla)                   |
| `stopped`          | Durdurma tamamlandı                                                     |
| `failed`           | Bir aşama hata fırlattı; uygulama bozulmuş (poisoned) durumda           |

Tanılama amacıyla daha ayrıntılı, ayrı bir **`LifecycleState`** enum'u (`created`, `initializing`, `initialized`, `starting`, `running`, `stopping`, `stopped`, `shuttingDown`, `error`) `getProcessMetrics().state` üzerinden sunulur. İkisini karıştırmayın: `app.state`, `ApplicationState` türündedir.

→ Referans: [Yaşam Döngüsü](../application/lifecycle.md), [Kapanış](../application/shutdown.md)

### Olay Veri Yolu (Event Bus) {#event-bus}

Çerçeve olaylarını (`module:registered`, `config:changed`, `lifecycle:phase`, `shutdown:complete` vb.) `app.on(event, handler)` ile kayıtlı abonelere yayınlar. Olay adları `ApplicationEvent` enum'undan gelir; tam liste ve her birinin taşıdığı veri yükü için [Uygulama Olayları](../application/events.md) sayfasına bakın.

→ Referans: [Uygulama Olayları](../application/events.md)

### Modül Kayıt Defteri (Module Registry) {#module-registry}

Uygulamaya yüklenen her modülden haberdardır. Modüller arasındaki bağımlılık grafiğini hesaplar. Döngüsel içe aktarmaları (circular imports) tespit eder. Sıralı başlatmayı yönetir.

Bir modül, statik veya dinamik bir tanımlayıcıdır:

```typescript
@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

→ Referans: [Modüller](../modules-system/defining-modules.md), [Dinamik Modüller](../modules-system/dynamic-modules.md)

### Yapılandırma Deposu (Config Store) {#config-store}

Tiplenmiş, katmanlı ve çalışırken yeniden yüklenebilir (hot-reloadable) bir yapılandırma kaynağıdır. Birden fazla kaynak derin birleştirme (deep-merge) semantiğiyle birleştirilir; her anahtar için son kaynak geçerli olur. Doğrulayıcılar kaynak bazında veya genel olarak uygulanır.

→ Referans: [Yapılandırma](../configuration/overview.md)

### Sağlık Toplayıcısı (Health Aggregator) {#health-aggregator}

Kayıtlı göstergelerden (veritabanı, redis, disk alanı, özel) gelen sağlık yoklamalarını toplar. Tek bir `IHealthStatus` (`healthy | degraded | unhealthy`) durumu ile gösterge bazında ayrıntıları sunar. `/healthz`, yük dengeleyiciler ve Omnitron orkestratörü tarafından kullanılır.

→ Referans: [Sağlık](../application/health.md)

### Kapanış Koordinatörü (Shutdown Coordinator) {#shutdown-coordinator}

Aşamalı zarif kapanış (graceful shutdown). Görevler bir öncelik, bir zaman aşımı ve bir kritik bayrak (critical flag) bildirir; öncelik üç aşamadan birine yerleştirilir (`pre-stop → stop-runtime → dispose`). Koordinatör her aşamayı tamamlanana (veya zaman aşımına uğrayana) kadar çalıştırır, ardından bir sonrakine geçer. Son aşamadan sonra zorunlu çıkış yapar.

→ Referans: [Kapanış](../application/shutdown.md)

### Süreç Konağı (Process Host) {#process-host}

İşletim sistemi sinyallerini (`SIGTERM`, `SIGINT`, `SIGHUP`) bağlar, yakalanmamış istisna / işlenmemiş reddetme (uncaught exception / unhandled rejection) işleyicilerini kurar ve çalışma zamanı metriklerini (`uptime`, `memoryUsage`, `cpuUsage`, `pid`) dışa açar. Titan'ı daha büyük bir sürece gömüyorsanız `disableGracefulShutdown: true` ile devre dışı bırakın.

### Servis Sunucusu (Service Exposer) {#service-exposer}

DI container ile Netron arasındaki köprüdür. `@Service` ile işaretlenmiş bir sağlayıcı (provider) çözümlendiğinde, Service Exposer bunu çalışan Netron `LocalPeer` örneğine kaydeder; böylece `@Public` metotları ağ üzerinden çağrılabilir hale gelir.

→ Referans: [Netron Servisleri](../netron/services.md)

## İki RPC katmanı {#the-two-rpc-layers}

Netron, birbirine karıştırılması kolay iki ara katman (middleware) katmanına sahiptir:

- **DI ara katmanı (middleware)** — **container çözümlemesini** sarmalar. Oluşturma zamanında çalışır. Nesne grafiğini kesen yatay ilgiler (cross-cutting concerns) için kullanılır (örneklemeyi günlüğe kaydetme, oluşturma hatasında yeniden deneme, çözümlenen örnekleri önbelleğe alma).
- **RPC ara katmanı (middleware)** — **Netron çağrılarını** sarmalar. Çağrı başına çalışır. Ağ iletişimini kesen yatay ilgiler için kullanılır (kimlik doğrulama, hız sınırlama, izleme, serileştirme ayarlamaları).

Bunlar birbirinden bağımsızdır. Tipik bir uygulama ihtiyacına göre ikisini de kullanmayabilir, birini veya her ikisini birden kullanabilir.

→ Referans: [DI Ara Katmanı](../di/middleware.md), [RPC Ara Katmanı](../netron/middleware.md)

## Neyin nerede bulunduğu {#what-lives-where}

| Sorumluluk / Alan                      | Alt Yol (Subpath)                             |
| -------------------------------------- | --------------------------------------------- |
| Uygulama + yaşam döngüsü               | `@omnitron-dev/titan/application`             |
| Yaşam döngüsü arayüzleri               | `@omnitron-dev/titan/lifecycle`               |
| DI container (Nexus)                   | `@omnitron-dev/titan/nexus`                   |
| Dekoratörler                           | `@omnitron-dev/titan/decorators`              |
| Doğrulama                              | `@omnitron-dev/titan/validation`              |
| Hatalar                                | `@omnitron-dev/titan/errors`                  |
| Netron RPC                             | `@omnitron-dev/titan/netron`                  |
| Aktarım katmanları (netron alt yolları) | `…/netron/transport/{http,websocket,tcp,unix}` |
| Kimlik doğrulama (netron alt yolu)     | `…/netron/auth`                               |
| Çoklu arka uç (multi-backend)          | `…/netron/multi-backend`                      |
| Yapılandırma modülü                    | `@omnitron-dev/titan/module/config`           |
| Günlükleme (logger) modülü             | `@omnitron-dev/titan/module/logger`           |
| İzleme (tracing)                       | `@omnitron-dev/titan/tracing`                 |
| Dayanıklılık (resilience) yardımcıları | `@omnitron-dev/titan/utils`                   |

Bu alt yollar (subpath) kararlıdır. Kök modül (alt yol olmadan) bilinçli olarak küçük bir yüzeyi — DI dekoratörlerini, `Application`, `startApp`/`createApp`, token'ları — yeniden dışa aktarır, geri kalanını **aktarmaz**. `@Public`, `@Validate`, `@Timeout`, `@RateLimit` ve `@Cache`, yalnızca `@omnitron-dev/titan/decorators` üzerinden erişilebilen on sekiz dekoratör arasındadır; `OnStart`/`OnStop` ise `@omnitron-dev/titan/application` içinden gelir. Öncelikle alt yolu tercih edin: sembolün gerçekte yaşadığı yer orasıdır ve paket boyutunu (bundle) daha küçük tutar.

## Alt sistemler arasındaki sınırlar {#boundaries-between-subsystems}

Sınırlar yalnızca mimari diyagramlardan ibaret değildir — çerçevenin zorunlu kıldığı somut kurallardır:

- **Application çekirdeği asla iş durumuna (business state) sahip olmaz.** Modüller, sağlayıcılar ve yaşam döngüsü hakkındaki üst veriye (metadata) sahiptir. İş durumu, container tarafından sahiplenilen servislerinizde yaşar.
- **Container asla Netron'dan haberdar değildir.** `@Service` ile işaretlenmiş servisler aynı zamanda Netron'a kaydedilir, ancak container bunları sıradan sağlayıcılar olarak ele alır.
- **Netron asla iş mantığınızdan haberdar değildir.** Çağrıları metotlara yönlendirir. Metotlar yalın TypeScript ile yazılır; ağ üzerinden çağrıldıklarının farkında değildirler.
- **Modüller birbirini asla doğrudan çağırmaz.** Modüller *sağlayıcıları* içe ve dışa aktarır. Enjekte edilen şey sağlayıcılardır. Bir modül örneği adreslenebilir bir nesne değil, pasif bir tanımlayıcıdır.

Titan'ın temiz bir şekilde test edilebilmesinin nedeni bu sınırlardır: herhangi bir alt sistemi izole biçimde değiştirebilirsiniz. Container'ı taklit (mock) edebilirsiniz. Netron olmadan önyükleme yapabilirsiniz. Soket kullanmadan uçtan uca testler için sahte bir aktarım katmanı (transport) bağlayabilirsiniz.

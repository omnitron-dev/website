---
sidebar_position: 2
id: "tr/titan/concepts/architecture"
slug: "/tr/docs/titan/concepts/architecture"
title: "Mimari"
description: "Alt sistemler, sınırlar ve çalışma zamanında neyin neye sahip olduğu."
locale: "tr"
canonicalId: "titan/concepts/architecture"
canonicalSha256: "69e1df91671c893a"
---

# Mimari {#architecture}

Titan, odaklanmış dokuz alt sistem üzerinde çalışan bir orkestratördür. Her alt sistemin tek bir sorumluluğu, tek bir giriş noktası ve diğerleriyle tipli (typed) bir sözleşmesi vardır. Sınırları anlamak, framework hakkında akıl yürütmeyi önemli ölçüde kolaylaştırır.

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

Diyagramdaki her blok, belgelenmiş bir genel (public) arayüze sahip gerçek bir tiptir. `src/types/` içinde tanımlanan sözleşmeler dışında hiçbiri diğerinden haberdar değildir.

## Alt sistem sorumlulukları {#subsystem-responsibilities}

### Önyükleme (`Application.create`, `.start`, `.stop`) {#bootstrap-applicationcreate-start-stop}

Önyükleme (bootstrap) katmanı tek giriş noktasıdır. Yalnızca şu üç işi yapar ve başka hiçbir şey yapmaz:

1. **Container**'ı oluşturur (aşağıdaki DI bölümüne bakın).
2. **Modül Kayıt Defterini (Module Registry)** çözümler ve örnekler (aşağıdaki Modüller bölümüne bakın).
3. Kontrolü **Yaşam Döngüsü (Lifecycle)** durum makinesine devreder.

Önyükleme tamamlandıktan sonra `Application` nesnesi bir cephe (façade) görevi görür — diğer alt sistemlere referanslar tutar ve yeteneklerini küçük bir genel arayüz (`use`, `resolve`, `on`, `emit`, `config`) üzerinden dışa açar.

→ Başvuru: [Uygulama Önyükleme](../application/bootstrap.md)

### Yaşam döngüsü durum makinesi {#lifecycle-state-machine}

Durumlar arasındaki geçişleri (`created → starting → started → stopping → stopped`) yönetir ve her geçişte kancaları (hooks) **bağımlılık sırasıyla** tetikler. Zaman aşımlarına, paralellik kurallarına ve zorunlu çıkış (hard-exit) garantisine sahiptir.

Durumlar. Genel `app.state` özelliği **`ApplicationState`** enum'ını raporlar — çekirdeğin geçiş yaptığı kaba ekseni oluşturan altı değer:

| `ApplicationState` | Anlamı                                                                  |
| ------------------ | ----------------------------------------------------------------------- |
| `created`          | Container oluşturuldu, henüz hiçbir kanca tetiklenmedi                  |
| `starting`         | Başlatma sırası çalışıyor (`onStart` kancaları + modül başlatmaları)    |
| `started`          | Başlatma tamamlandı; servis arayüzleri yayında                          |
| `stopping`         | Durdurma sırası çalışıyor (ters bağımlılık sırası)                      |
| `stopped`          | Durdurma tamamlandı                                                     |
| `failed`           | Bir aşama hata fırlattı; uygulama bozulmuş (poisoned) durumda           |

Daha ayrıntılı ayrı bir **`LifecycleState`** enum'ı (`created`,
`initializing`, `initialized`, `starting`, `running`, `stopping`,
`stopped`, `shuttingDown`, `error`), tanılama (diagnostics) amacıyla
`getProcessMetrics().state` üzerinden sunulur. İkisini karıştırmayın:
`app.state`, `ApplicationState` türündedir.

→ Başvuru: [Yaşam Döngüsü](../application/lifecycle.md), [Kapatma](../application/shutdown.md)

### Olay Veri Yolu (Event Bus) {#event-bus}

Framework olaylarını (`module:registered`, `config:changed`,
`lifecycle:phase`, `shutdown:complete` vb.) `app.on(event, handler)` aracılığıyla kayıtlı abonelere yayınlar. Olay adları `ApplicationEvent` enum'ından gelir; tam liste ve her birinin taşıdığı veri yükü (payload) için [Uygulama Olayları](../application/events.md) sayfasına bakın.

→ Başvuru: [Uygulama Olayları](../application/events.md)

### Modül Kayıt Defteri (Module Registry) {#module-registry}

Uygulamaya yüklenen her modülden haberdardır. Modüller arasındaki bağımlılık grafiğini hesaplar. Döngüsel içe aktarmaları (circular imports) tespit eder. Sıralı başlatmayı yönetir.

Bir modül, statik veya dinamik bir tanımlayıcıdır (descriptor):

```typescript
@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

→ Başvuru: [Modüller](../modules-system/defining-modules.md), [Dinamik Modüller](../modules-system/dynamic-modules.md)

### Yapılandırma Deposu (Config Store) {#config-store}

Tipli, katmanlı ve çalışma anında yeniden yüklenebilir (hot-reloadable) bir yapılandırma kaynağıdır. Birden fazla kaynak derin birleştirme (deep-merge) semantiğiyle birleştirilir; her anahtar için son kaynak geçerli olur. Doğrulayıcılar (validators) kaynak bazında veya global olarak uygulanır.

→ Başvuru: [Yapılandırma](../configuration/overview.md)

### Sağlık Toplayıcı (Health Aggregator) {#health-aggregator}

Kayıtlı göstergelerden (veritabanı, redis, disk alanı, özel göstergeler) gelen sağlık yoklamalarını (health probes) toplar. Tek bir `IHealthStatus` (`healthy | degraded | unhealthy`) ve gösterge bazında ayrıntı sunar. `/healthz`, yük dengeleyiciler ve Omnitron orkestratörü tarafından kullanılır.

→ Başvuru: [Sağlık](../application/health.md)

### Kapatma Koordinatörü (Shutdown Coordinator) {#shutdown-coordinator}

Aşamalı zarif kapatma (graceful shutdown) sağlar. Görevler bir öncelik, bir zaman aşımı ve bir kritik bayrak bildirir; öncelik üç aşamadan birine (`pre-stop → stop-runtime → dispose`) gruplanır. Herhangi bir aşamanın veya görevin süresi dolarsa `LifecycleController`, sonraki aşamalara geçmek yerine kapatmayı `LifecycleTimeoutError` ile derhal iptal eder; bu sırada global watchdog zorunlu çıkışı uygular.

→ Başvuru: [Kapatma](../application/shutdown.md)

### Süreç Sunucusu (Process Host) {#process-host}

İşletim sistemi sinyallerini (`SIGTERM`, `SIGINT`, `SIGHUP`) bağlar, yakalanmayan istisna (uncaught exception) / işlenmeyen reddetme (unhandled rejection) işleyicilerini kurar ve çalışma zamanı metriklerini (`uptime`, `memoryUsage`, `cpuUsage`, `pid`) dışa açar. Titan'ı daha büyük bir sürece veya test düzeneğine gömüyorsanız `processHandlers: false` ile işletim sistemi sinyali ve ölümcül hata bağlamasını devre dışı bırakın (`disableGracefulShutdown: true` ayrıdır ve yalnızca varsayılan kapatma görevlerinin eklenmesini atlar).

### Servis Sunucusu (Service Exposer) {#service-exposer}

DI container ile Netron arasındaki köprüdür. `@Service` ile işaretlenmiş bir sağlayıcı (provider) çözümlendiğinde, Service Exposer bunu çalışan Netron `LocalPeer` örneğine kaydeder; böylece `@Public` metotları ağ üzerinden çağrılabilir hale gelir.

→ Başvuru: [Netron Servisleri](../netron/services.md)

## İki RPC katmanı {#the-two-rpc-layers}

Netron, birbiriyle karıştırılması kolay iki ara katman (middleware) katmanına sahiptir:

- **DI ara katmanı (DI middleware)** — **container çözümlemesini** sarmalar. Oluşturma zamanında (construction time) çalışır. Nesne grafiğine yönelik kesişen ilgiler (örnekleme günlüğü tutma, oluşturma hatasında yeniden deneme, çözümlenmiş örnekleri önbelleğe alma) için kullanılır.
- **RPC ara katmanı (RPC middleware)** — **Netron çağrılarını** sarmalar. Çağrı başına çalışır. Ağ katmanına yönelik kesişen ilgiler (kimlik doğrulama, hız sınırlama, izleme, serileştirme ayarları) için kullanılır.

Bu iki katman birbirinden bağımsızdır. Tipik bir uygulama ihtiyacına göre bunlardan hiçbirini, yalnızca birini veya her ikisini birden kullanabilir.

→ Başvuru: [DI Ara Katmanı](../di/middleware.md), [RPC Ara Katmanı](../netron/middleware.md)

## Neyin nerede bulunduğu {#what-lives-where}

| Sorumluluk / Alan | Alt Yol (Subpath) |
| --- | --- |
| Uygulama + yaşam döngüsü kancaları (`OnInit`, `OnStart`, `OnStop`, `OnDestroy`) | `@omnitron-dev/titan/application` |
| Aşamalı kapatma ve hazırlık işi denetimi (`LifecycleController`, `LifecycleTimeoutError`, `bucketOf`, `PreparedWork`) | `@omnitron-dev/titan/lifecycle` |
| Paylaşılan çekirdek arayüzler (`ILifecycle`, `IApplication`, `IApplicationOptions`) | `@omnitron-dev/titan/types` |
| DI container (Nexus) | `@omnitron-dev/titan/nexus` |
| Dekoratörler | `@omnitron-dev/titan/decorators` |
| Doğrulama | `@omnitron-dev/titan/validation` |
| Hatalar | `@omnitron-dev/titan/errors` |
| Netron RPC | `@omnitron-dev/titan/netron` |
| Aktarım katmanları (netron altındaki alt yollar) | `…/netron/transport/{http,websocket,tcp,unix}` |
| Kimlik doğrulama (netron altındaki alt yol) | `…/netron/auth` |
| Çoklu arka uç (Multi-backend) | `…/netron/multi-backend` |
| Yapılandırma modülü | `@omnitron-dev/titan/module/config` |
| Günlük (Logger) modülü | `@omnitron-dev/titan/module/logger` |
| RLS modülü ve korumaları (guards) | `@omnitron-dev/titan/module/rls` |
| Tanılama (Diagnostics) | `@omnitron-dev/titan/diagnostics` |
| İzleme (Tracing) | `@omnitron-dev/titan/tracing` |
| Dayanıklılık ve çalışma zamanı yardımcıları | `@omnitron-dev/titan/utils` |

Bu alt yollar kararlıdır (stable). Kök yol (alt yol olmadan) kasıtlı olarak küçük bir yüzeyi — DI dekoratörleri, `Application`, `startApp`/`createApp` ve belirteçleri (tokens) — yeniden dışa aktarır, ancak geri kalanını **aktarmaz**. `@Public`, `@Validate`, `@Timeout`, `@RateLimit` ve `@Cache`, yalnızca `@omnitron-dev/titan/decorators` alt yolundan erişilebilen on sekiz dekoratör arasındadır; `OnStart`/`OnStop` ise `@omnitron-dev/titan/application` içinden gelir. Önce alt yola başvurun: sembolün gerçekte bulunduğu yer orasıdır ve paket (bundle) boyutunu daha küçük tutar.

## Alt sistemler arasındaki sınırlar {#boundaries-between-subsystems}

Sınırlar yalnızca mimari diyagramlardan ibaret değildir — framework'ün zorunlu kıldığı somut kurallardır:

- **Application çekirdeği asla iş durumuna (business state) sahip olmaz.** Modüller, sağlayıcılar ve yaşam döngüsü hakkındaki üst verileri (metadata) tutar. İş durumu, container tarafından sahiplenilen servislerinizde yer alır.
- **Container, Netron hakkında hiçbir şey bilmez.** `@Service` ile işaretlenmiş servisler Netron'a da kaydedilir, ancak container bunları sıradan sağlayıcılar olarak ele alır.
- **Netron, iş mantığınız hakkında hiçbir şey bilmez.** Çağrıları metotlara yönlendirir. Metotlar düz TypeScript ile yazılmıştır; ağ üzerinden çağrıldıklarının farkında değillerdir.
- **Modüller asla birbirini doğrudan çağırmaz.** Modüller *sağlayıcıları (providers)* içe ve dışa aktarır. Enjekte edilen şey sağlayıcılardır. Bir modül örneği adreslenebilir bir nesne değil, pasif bir tanımlayıcıdır.

Titan'ın temiz bir şekilde test edilebilmesinin nedeni bu sınırlardır: herhangi bir alt sistemi izole biçimde değiştirebilirsiniz. Container'ı taklit (mock) edebilirsiniz. Netron olmadan önyükleme yapabilirsiniz. Soket kullanmadan uçtan uca testler için sahte bir aktarım katmanı (transport) bağlayabilirsiniz.

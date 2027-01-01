---
sidebar_position: 2
id: "tr/titan/application/lifecycle"
slug: "/tr/docs/titan/application/lifecycle"
title: "Yaşam Döngüsü"
description: "OnInit, OnStart, OnStop, OnDestroy — her birinin ne zaman, hangi sırada tetiklendiği ve içlerine nelerin konacağı."
locale: "tr"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "fec13d8a70aa1a8c"
---

# Yaşam Döngüsü {#lifecycle}

Sağlayıcılar ve modüller, ayrı kanca (hook) sözleşmeleri aracılığıyla uygulama yaşam döngüsüne katılır:

- **Sağlayıcılar (`@Injectable()` / `@Service()`)** — Nexus DI, başlatma sırasında
  `onInit()` / `initialize()` / `@PostConstruct` kancalarını ve sonlandırma
  sırasında `onDestroy()` / `dispose()` / `@PreDestroy` kancalarını çağırır (bir
  sağlayıcı hem `dispose()` hem de `onDestroy()` tanımlarsa **yalnızca `dispose()`
  çalışır**). Nexus DI, sağlayıcılar üzerinde `onStart()` veya `onStop()`
  kancalarını **çağırmaz**.
- **Modüller (`@Module` / `IModule`) ve `Application`** — Titan, kayıtlı
  `@Module` sınıfları üzerinde `onRegister(app)`, `onStart(app)` ve `onStop(app)`
  yöntemlerini; ayrıca `app.onStart()` ve `app.onStop()` ile kaydedilen geri
  çağırma (callback) işlevlerini çağırır.

## Dört kanca {#the-four-hooks}

| Arayüz / Kanca | Yöntem | Sahibi | Ne zaman tetiklenir |
| ---------------- | ------ | ----- | ---------- |
| `OnInit` | `onInit()` / `initialize()` | Sağlayıcılar (`@Injectable` / `@Service`) | Kapsayıcı (container) sağlayıcıyı çözümledikten sonra (erken singleton'lar `Application.create()` sırasında çalışır); modül `onStart` kancasından önce |
| `IModule` (`OnStart`) | `onStart(app)` | `@Module` sınıfları ve `app.onStart()` | `app.start()` sırasında modül bağımlılık sırasıyla ardışık olarak (`onRegister(app)` daha önce kayıt sırasında çalışır) |
| `OnDestroy` | `onDestroy()` / `dispose()` | Sağlayıcılar (`@Injectable` / `@Service`) | `app.stop()` sırasında modül `onStop` / `onDestroy` kancalarından **önce** (böylece modül sahipliğindeki havuzlar açıkken sağlayıcılar işlerini boşaltabilir) |
| `IModule` (`OnStop`) | `onStop(app)` | `@Module` sınıfları ve `app.onStop()` | `app.stop()` sırasında sağlayıcı imhasından (`destroyInstances()`) **sonra**, **ters** modül bağımlılık sırasıyla ardışık olarak; ardından Netron durdurma ve temizleme işlemleri gelir |

Aşağıdaki diyagram, kanca aşamalarını herkese açık `ApplicationState` ekseni
(`created → starting → started → stopping → stopped` ve ayrıca `failed`)
üzerinde göstermektedir. Erken (eager) sağlayıcı `onInit` kancası
`Application.create()` sırasında çalışır (kalan başlatmalar `start()` sırasında
tamamlanır); `stop()` sırasında ise Titan şu sırayı izler: `app.onStop`
kancaları → kapatma görevleri → sağlayıcı `onDestroy` / `dispose` → modül
`onStop` / `onDestroy` → Netron durdurma → temizlik:

```mermaid
stateDiagram-v2
  [*] --> Created: Application.create() (eager onInit)
  Created --> Starting: app.start()
  Starting --> Started: module onStart (dep order) + app.onStart
  Started --> Stopping: app.stop() | signal
  Stopping --> Stopped: app.onStop → provider onDestroy → module onStop (reverse)
  Stopped --> [*]
  Starting --> Failed: hook throws
  Started --> Failed: uncaught
  Failed --> [*]
```

```typescript
import type { OnInit, OnStart, OnStop, OnDestroy } from '@omnitron-dev/titan/application';
```

Yalnızca ihtiyacınız olanları uygulayın. Hiçbir kancası olmayan bir sağlayıcı
da sorunsuz çalışır — oluşturulur ve kullanılır; onun için herhangi bir yaşam
döngüsü kodu çalıştırılmaz.

## Hangisini ne zaman kullanmalı {#when-to-use-which}

- **`onInit` (sağlayıcı)** — *yapıcınızı (constructor) tüketen bileşenlerin*
  bağımlı olduğu durumu üreten işler. Önbellek ısıtma, şema doğrulama, çözücü
  (decoder) ön derleme. Size bağımlı olan herhangi bir sağlayıcı *kendi*
  `onInit` aşamasını tamamlamadan önce çalışır.
- **`onStart` (`@Module` / `app.onStart`)** — DI bağlantıları tamamlandıktan
  sonra harici kaynakları açan veya arka plan etkinliklerini başlatan işler.
  Veritabanı bağlantı havuzu, Redis istemcisi, zamanlanmış görev kaydı, dosya
  izleyici.
- **`onStop` (`@Module` / `app.onStop`)** — `onStart` aşamasında açılanları
  kapatın. Devam eden işleri tamamlayıp boşaltın (drain). Zamanlayıcıları iptal
  edin.
- **`onDestroy` / `dispose` (sağlayıcı)** — kapsayıcı imhası sırasında son
  kaynak temizliği. Tamponları (buffer) boşaltın, tanıtıcıları (handle) kapatın.
  **Burada yeni bir iş başlatmayın.**

## Kanca imzaları {#hook-signatures}

Sağlayıcılar `onInit()` / `onDestroy()` (veya `@PostConstruct` / `@PreDestroy`)
uygular:

```typescript
import { Module, Service } from '@omnitron-dev/titan';
import type { IApplication, OnInit, OnDestroy } from '@omnitron-dev/titan/application';
import type { IModule } from '@omnitron-dev/titan/nexus';

@Service({ name: 'Users', version: '1.0.0' })
export class UsersService implements OnInit, OnDestroy {
  async onInit(): Promise<void> {
    await this.cache.warm();
  }

  async onDestroy(): Promise<void> {
    await this.metricsBuffer.flush();
  }
}

@Module({ providers: [UsersService] })
export class UsersModule implements IModule {
  readonly name = 'UsersModule';

  async onRegister(_app: IApplication): Promise<void> {
    // optional pre-start module registration hook
  }

  async onStart(_app: IApplication): Promise<void> {
    await this.db.connect();
  }

  async onStop(_app: IApplication): Promise<void> {
    await this.db.disconnect();
  }
}
```

Tüm kanca yöntemleri `async` olabilir. Çatı (framework) her birini bekler.
Sağlayıcı kancaları argüman almaz; modül `onRegister` / `onStart` / `onStop`
kancaları ise `IApplication` örneğini alır.

## Dekoratörle işaretlenmiş kancalar {#decorator-marked-hooks}

`OnInit` ve `OnDestroy` arayüzlerinin dekoratör karşılıkları `@PostConstruct` ve
`@PreDestroy` dekoratörleridir:

```typescript
import { Service, PostConstruct, PreDestroy } from '@omnitron-dev/titan';

@Service({ name: 'Users' })
export class UsersService {
  @PostConstruct()
  async warm() { /* runs once, after construction */ }

  @PreDestroy()
  async drain() { /* runs once, during destruction */ }
}
```

`@PostConstruct`, `OnInit.onInit()` ile eşdeğerdir; `@PreDestroy` ise
`OnDestroy.onDestroy()` ile eşdeğerdir (unutmayın: bir sağlayıcı `dispose()`
tanımlarsa Nexus DI, `onDestroy()` yerine `dispose()` yöntemini çağırır). Modül
başlatma/durdurma aşamaları için `@Module` sınıfınızda `onStart(app)` /
`onStop(app)` yöntemlerini uygulayın (veya `app.onStart()` / `app.onStop()`
kaydedin) — bunların dekoratör karşılıkları yoktur ve `@Injectable()` veya
`@Service()` sağlayıcılarındaki `onStart` / `onStop` yöntemleri Nexus DI
tarafından çağrılmaz.

## Bağımlılık sırası garantileri {#dependency-order-guarantees}

Şu yapı verildiğinde:

```
A   (no deps)
B   depends on A
C   depends on B
D   depends on A
```

Yaşam döngüsü sırası şöyledir:

| Aşama | Sıra |
| ----- | ---- |
| `onInit` (sağlayıcılar) | Topolojik bağımlılık sırası (önce `A`, ardından `A`'dan sonra `B` ve `D`, sonra `B`'den sonra `C`) |
| `onStart` (modüller) | **Ardışık** topolojik modül sırası (`A`, sonra `B`, `D`, `C`) |
| `onDestroy` / `dispose` (sağlayıcılar) | Modül `onStop` kancasından **önce** çalışır; böylece işlerini boşaltan sağlayıcılar modül sahipliğindeki havuzları hâlâ kullanabilir |
| `onStop` / `onDestroy` (modüller) | **Ardışık** ters topolojik modül sırası (`C`, `D`, `B`, sonra `A`) |

**Garanti.** Sağlayıcınızın `onInit` kancası, yapıcınızın (constructor) bağımlı
olduğu tüm sağlayıcılar kendi `onInit` aşamalarını tamamlayana kadar çağrılmaz.
Kapanış sırasında, modüller ters bağımlılık sırasıyla `onStop` kancasını
çalıştırmadan önce DI sağlayıcıları imha edilir ve modül kancaları ardışık
olarak yürütülür (kardeş modüller hiçbir zaman birbiriyle yarış durumuna
girmez).

## Hata semantiği {#failure-semantics}

- **`onInit` veya `onStart` içinde hata** — başlatma iptal edilir. `onStart`
  aşamasını hâlihazırda tamamlamış modüller ters sırada kendi `onStop` kancaları
  üzerinden geri alınır, kapsayıcı imha edilir, uygulama `Failed` durumuna geçer
  ve `start()` kaynak hatayla reddedilir (modül hataları, modül adı ve başarısız
  olan aşama ile sarmalanır).
- **`onStop` içinde hata** — kapanış devam eder. Hata, başarısız olan
  sağlayıcının adıyla günlüğe kaydedilir; bir sonraki sağlayıcının `onStop`
  kancası çalıştırılır. Başarısız bir `onStop`, diğer sağlayıcıların tuttuğu
  kaynakları ortada bırakmamalıdır.
- **`onDestroy` içinde hata** — `onStop` ile aynıdır. Aşamalı kapanış her
  durumda kesin bir zaman aşımına sahiptir; bkz. [Kapanış](./shutdown.md).

## Uygulama düzeyinde yaşam döngüsü kancaları {#application-level-lifecycle-hooks}

`IApplication` arayüzü ayrıca (bir sağlayıcıya bağlı olmayan) duruma özel
kancalar için basit kayıt yöntemleri sunar:

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

Bunlar, tek bir modüle ait olmayan uygulama düzeyindeki kurulumlar (örneğin
üçüncü taraf bir SDK bağlamak) için kullanışlıdır.

## Kaçınılması gereken kalıplar {#anti-patterns}

- **Yaşam döngüsü kancalarında uyku (sleep) döngüleri.** Kendinizi
  `while (!this.ready) await sleep(100)` yazarken buluyorsanız bağımlılığı
  tersine çeviriyorsunuz demektir. Hazır olma durumunu üreten bileşeni bu
  sağlayıcının bir bağımlılığı hâline getirin; çatı sıralamayı sizin yerinize
  yapacaktır.
- **`onInit` içinde sağlayıcılar arası durum erişimi.** `onInit` sırasında
  başka bir sağlayıcının durumunu okumak tanımsız davranıştır — diğer sağlayıcı
  kendi `onInit` aşamasını henüz tamamlamamış olabilir. Sağlayıcılar arası
  durum gerekiyorsa `onStart` kullanın.
- **Yeniden denenebilir koşullar için hata fırlatmak.** Fırlatılan bir hata
  başlatmayı iptal eder. Başlangıçta bir veritabanına kısa süreli erişilemiyorsa
  sürecin çökmesini değil, `onStart` içinde geri çekilmeli (backoff) yeniden
  deneme yapılmasını istersiniz (`@omnitron-dev/titan/utils` içindeki
  `computeBackoff` yardımcısını kullanın).
- **Bağımsız kapanış koordinasyonu.** İşçileri (worker) `Application` dışında
  çalıştırırken doğrudan `@omnitron-dev/titan/lifecycle` içindeki
  `LifecycleController` sınıfını kullanın — bkz.
  [Düzgün Kapanış](./shutdown.md#standalone-lifecycle-controller).
- **`onStop` kancasını unutmak.** `onStart` içinde açtığınız her şey `onStop`
  içinde kapatılmalıdır. Çatı dosya tanımlayıcılarını, soketleri veya
  zamanlayıcı tanıtıcılarını sizin yerinize serbest bırakamaz.

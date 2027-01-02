---
sidebar_position: 2
id: "tr/titan/application/lifecycle"
slug: "/tr/docs/titan/application/lifecycle"
title: "Yaşam Döngüsü"
description: "OnInit, OnStart, OnStop, OnDestroy — her birinin ne zaman tetiklendiği, hangi sırada çalıştığı ve içlerine ne konulması gerektiği."
locale: "tr"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "ef98fa978c99b539"
---

# Yaşam Döngüsü {#lifecycle}

Sağlayıcılar ve modüller, uygulama yaşam döngüsüne farklı kanca sözleşmeleri üzerinden katılır:

- **Sağlayıcılar (`@Injectable()` / `@Service()`)** — Nexus DI, başlatma sırasında `onInit()` / `initialize()` / `@PostConstruct` ve sonlandırma sırasında `onDestroy()` / `dispose()` / `@PreDestroy` yöntemlerini çağırır (bir sağlayıcı hem `dispose()` hem de `onDestroy()` tanımlıyorsa **yalnızca `dispose()` çalışır**). Nexus DI, sağlayıcılar üzerinde `onStart()` veya `onStop()` **çağırmaz**.
- **Modüller (`@Module` / `IModule`) ve `Application`** — Titan, kayıtlı `@Module` sınıfları üzerinde `onRegister(app)`, `onStart(app)` ve `onStop(app)` yöntemlerini; ayrıca `app.onStart()` ve `app.onStop()` aracılığıyla kaydedilen geri çağrıları çalıştırır.

## Dört kanca {#the-four-hooks}

| Arayüz / Kanca | Yöntem | Sahibi | Ne zaman tetiklenir |
| ---------------- | ------ | ----- | ---------- |
| `OnInit` | `onInit()` / `initialize()` | Sağlayıcılar (`@Injectable` / `@Service`) | Kapsayıcı sağlayıcıyı çözümledikten sonra (eager singleton'lar `Application.create()` sırasında çalışır); modül `onStart` öncesinde |
| `IModule` (`OnStart`) | `onStart(app)` | `@Module` sınıfları ve `app.onStart()` | `app.start()` sırasında modül bağımlılık sırasına göre sıralı biçimde (`onRegister(app)`, `app.start()` sırasında her modülün `onStart(app)` kancasından hemen önce çalışır) |
| `OnDestroy` | `onDestroy()` / `dispose()` | Sağlayıcılar (`@Injectable` / `@Service`) | `app.stop()` sırasında modül `onStop` / `onDestroy` kancalarından **önce** (böylece sağlayıcılar, modüle ait havuzlar açıkken işlerini boşaltabilir) |
| `IModule` (`OnStop`) | `onStop(app)` | `@Module` sınıfları ve `app.onStop()` | `app.stop()` sırasında sağlayıcı imhasından (`destroyInstances()`) **sonra**, **ters** modül bağımlılık sırasına göre sıralı biçimde; ardından Netron durdurma ve temizlik gelir |

Aşağıdaki diyagram, genel `ApplicationState` eksenine (`created → starting → started → stopping → stopped` ve ayrıca `failed`) göre kanca aşamalarını göstermektedir. Eager sağlayıcı `onInit` kancaları `Application.create()` sırasında çalışır (kalan başlatmalar ise `start()` sırasında taranır) ve `stop()` sırasında Titan şu sırayı izler: `app.onStop` kancaları → kapatma görevleri → sağlayıcı `onDestroy` / `dispose` → modül `onStop` / `onDestroy` → Netron durdurma → temizlik:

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

Yalnızca ihtiyaç duyduklarınızı uygulayın. Hiçbir kancası olmayan bir sağlayıcı tamamen geçerlidir — oluşturulur ve kullanılır; onun için yaşam döngüsü kodu çalışmaz.

## Hangisi ne zaman kullanılır {#when-to-use-which}

- **`onInit` (sağlayıcı)** — *yapıcınızın tüketicilerinin* bağımlı olduğu durumu üreten işler. Önbellek ısıtma, şema doğrulama, çözücü ön derlemesi. Size bağımlı olan herhangi bir sağlayıcı *kendi* `onInit` aşamasını tamamlayamadan önce çalışır.
- **`onStart` (`@Module` / `app.onStart`)** — DI bağlantıları tamamlandıktan sonra harici kaynakları açan veya arka plan etkinliklerini başlatan işler. Veritabanı bağlantı havuzu, redis istemcisi, zamanlanmış görev kaydı, dosya izleyici.
- **`onStop` (`@Module` / `app.onStop`)** — `onStart` içinde açılanları kapatır. Devam eden işleri boşaltır. Zamanlayıcıları iptal eder.
- **`onDestroy` / `dispose` (sağlayıcı)** — kapsayıcı imhası sırasındaki son kaynak temizliği. Tamponları boşaltın, tanıtıcıları kapatın. **Burada yeni bir iş başlatmayın.**

## Kanca imzaları {#hook-signatures}

Sağlayıcılar `onInit()` / `onDestroy()` (veya `@PostConstruct` / `@PreDestroy`) uygular:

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

Tüm kanca yöntemleri `async` olabilir. Çerçeve her birini `await` ile bekler. Sağlayıcı kancaları argüman almaz; modül `onRegister` / `onStart` / `onStop` kancaları ise `IApplication` örneğini alır.

## Dekoratörle işaretlenen kancalar {#decorator-marked-hooks}

`OnInit` ve `OnDestroy` için dekoratör karşılıkları `@PostConstruct` ve `@PreDestroy` şeklindedir:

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

`@PostConstruct`, `OnInit.onInit()` ile eşdeğerdir; `@PreDestroy`, `OnDestroy.onDestroy()` ile eşdeğerdir (unutmayın: bir sağlayıcı `dispose()` tanımlıyorsa Nexus DI, `onDestroy()` yerine `dispose()` yöntemini çağırır). Modül başlatma/durdurma aşamaları için `@Module` sınıfınızda `onStart(app)` / `onStop(app)` uygulayın (veya `app.onStart()` / `app.onStop()` kaydedin) — bunların dekoratör karşılıkları yoktur ve `@Injectable()` veya `@Service()` sağlayıcılarındaki `onStart` / `onStop` yöntemleri Nexus DI tarafından çağrılmaz.

## Bağımlılık sırası garantileri {#dependency-order-guarantees}

Şu yapı verildiğinde:

```
A   (no deps)
B   depends on A
C   depends on B
D   depends on A
```

Yaşam döngüsü sırası şöyledir:

| Aşama     | Sıra                                                          |
| --------- | -------------------------------------------------------------- |
| `onInit` (sağlayıcılar) | Topolojik bağımlılık sırası (`A`, ardından `A` sonrasında `B` ve `D`, ardından `B` sonrasında `C`) |
| `onStart` (modüller)  | **Sıralı** topolojik modül sırası (`A`, ardından `B`, `D`, `C`) |
| `onDestroy` / `dispose` (sağlayıcılar) | İşini boşaltan sağlayıcıların modüle ait havuzları hâlâ kullanabilmesi için modül `onStop` öncesinde çalışır |
| `onStop` / `onDestroy` (modüller) | **Sıralı** ters topolojik modül sırası (`C`, `D`, `B`, ardından `A`) |

**Garanti.** Yapıcınızın bağımlı olduğu her sağlayıcı `onInit` aşamasını bitirene kadar sizin sağlayıcınızın `onInit` kancası çağrılmaz. Kapanış sırasında DI sağlayıcıları, modüller `onStop` kancalarını ters bağımlılık sırasıyla çalıştırmadan önce imha edilir ve modül kancaları sıralı olarak yürütülür (kardeş modüller arasında yarış koşulu oluşmaz).

## Hata semantiği {#failure-semantics}

- **`onInit` veya `onStart` içinde hata** — `Application.create()` içindeki `eagerlyInitialize()` sırasında `onInit` kancası hata fırlatan bir eager singleton sağlayıcı, `Application.create()` çağrısını hemen reddeder (buna karşılık `start()` sonunda `container.initialize()` tarafından taranan kalan kancalar hataları yakalayıp günlüğe kaydeder ancak başlatmayı durdurmaz). Modül veya uygulama `onStart` kancasındaki bir hata başlatmayı durdurur: `onStart` aşamasını tamamlamış modüller ters sırada `onStop` üzerinden geri alınır, kapsayıcı imha edilir, uygulama `Failed` durumuna geçer ve `start()` kaynak hatayla reddedilir (modül hataları, modül adı ve başarısız olan aşama ile sarmalanır).
- **`onStop` içinde hata** — düzgün kapanış (varsayılan) sırasında modül `onStop` hataları günlüğe kaydedilir ve kapanış devam eder; böylece başarısız olan bir modül diğer modüllerin tuttuğu kaynakları askıda bırakmaz. `app.stop({ graceful: false })` çağrısı (`force: true` olmadan) modül `onStop` hatalarını yeniden fırlatır.
- **`onDestroy` içinde hata** — düzgün `onStop` ile aynıdır. Aşamalı kapanış her durumda kesin bir zaman aşımına sahiptir; bkz. [Kapanış](./shutdown.md).

## Uygulama düzeyinde yaşam döngüsü kancaları {#application-level-lifecycle-hooks}

`IApplication` arayüzü ayrıca bir sağlayıcıya bağlı olmayan amaca özel kancalar için basit kayıt yöntemleri sunar:

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

Bunlar, tek bir modüle ait olmayan uygulama düzeyindeki kurulumlar (ör. üçüncü taraf bir SDK bağlama) için kullanışlıdır.

## Anti-kalıplar {#anti-patterns}

- **Yaşam döngüsü kancalarında uyku döngüleri.** Kendinizi `while (!this.ready) await sleep(100)` yazarken buluyorsanız bağımlılığı tersine çeviriyorsunuz demektir. Hazır olma durumunu üreten bileşeni bu sağlayıcının bir bağımlılığı hâline getirin; çerçeve sıralamayı sizin yerinize yapar.
- **`onInit` içinde sağlayıcılar arası durum okuma.** `onInit` sırasında başka bir sağlayıcının durumunu okumak tanımsız davranıştır — diğer sağlayıcı kendi `onInit` aşamasını henüz bitirmemiş olabilir. Zorunluysanız sağlayıcılar arası durum için `onStart` kullanın.
- **Yeniden denenebilir koşullar için hata fırlatma.** Fırlatılan bir hata başlatmayı durdurur. Bir veritabanı açılışta kısa süreliğine erişilemezse, süreci çökertmek yerine `onStart` içinde geri çekilme ile yeniden deneme yapmalısınız (`@omnitron-dev/titan/utils` içindeki `computeBackoff` yardımcısını kullanın).
- **Tek başına kapanış koordinasyonu.** Çalışanları `Application` dışında çalıştırırken doğrudan `@omnitron-dev/titan/lifecycle` içindeki `LifecycleController` kullanın — bkz. [Düzgün Kapanış](./shutdown.md#standalone-lifecycle-controller).
- **`onStop` kancasını unutmak.** `onStart` içinde açtığınız her şey `onStop` içinde kapatılmalıdır. Çerçeve dosya tanıtıcılarını, soketleri veya zamanlayıcı tanıtıcılarını sizin yerinize serbest bırakamaz.

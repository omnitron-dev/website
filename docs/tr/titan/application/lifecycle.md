---
sidebar_position: 2
id: "tr/titan/application/lifecycle"
slug: "/tr/docs/titan/application/lifecycle"
title: "Yaşam Döngüsü"
description: "OnInit, OnStart, OnStop, OnDestroy — her birinin ne zaman, hangi sırada tetiklendiği ve içine ne yazılması gerektiği."
locale: "tr"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "a667f3c504f9638b"
---

# Yaşam Döngüsü {#lifecycle}

Sağlayıcılar ve modüller, uygulama yaşam döngüsüne farklı kanca (hook)
sözleşmeleri aracılığıyla katılır:

- **Sağlayıcılar (`@Injectable()` / `@Service()`)** — Nexus DI, başlatma
  sırasında `onInit()` / `initialize()` / `@PostConstruct` ve sonlandırma
  sırasında `onDestroy()` / `dispose()` / `@PreDestroy` kancalarını çağırır
  (bir sağlayıcı hem `dispose()` hem de `onDestroy()` tanımlıyorsa **yalnızca
  `dispose()` çalışır**). Nexus DI, sağlayıcılar üzerinde `onStart()` veya
  `onStop()` **çağırmaz**.
- **Modüller (`@Module` / `IModule`) ve `Application`** — Titan, kayıtlı
  `@Module` sınıfları üzerinde `onRegister(app)`, `onStart(app)` ve
  `onStop(app)` yöntemlerinin yanı sıra `app.onStart()` ve `app.onStop()` ile
  kaydedilen geri çağrıları çalıştırır.

## Dört kanca {#the-four-hooks}

| Arayüz / Kanca | Yöntem | Sahibi | Ne zaman tetiklenir |
| -------------- | ------ | ------ | ------------------- |
| `OnInit` | `onInit()` / `initialize()` | Sağlayıcılar (`@Injectable` / `@Service`) | Kapsayıcı sağlayıcıyı çözümledikten sonra; modül `onStart` öncesinde |
| `IModule` (`OnStart`) | `onStart(app)` | `@Module` sınıfları ve `app.onStart()` | Erken (eager) sağlayıcı `onInit` aşamasından sonra; uygulama çalışıyor durumuna geçtiğinde (`onRegister(app)` daha önce kayıt sırasında çalışır) |
| `IModule` (`OnStop`) | `onStop(app)` | `@Module` sınıfları ve `app.onStop()` | `app.stop()` çalıştığında; **ters** modül bağımlılık sırasıyla |
| `OnDestroy` | `onDestroy()` / `dispose()` | Sağlayıcılar (`@Injectable` / `@Service`) | Son DI kapsayıcısı sonlandırma aşaması; `onStop` sonrasında |

Aşağıdaki diyagram, kanca aşamalarını genel `ApplicationState` eksenine göre
(`created → starting → started → stopping → stopped` ve ek olarak `failed`)
gösterir. `onInit`, `starting` geçişi içinde çalışır (çoğunlukla erken
başlatma sırasında — bkz. [Önyükleme](./bootstrap.md)):

```mermaid
stateDiagram-v2
  [*] --> Created: Application.create()
  Created --> Starting: app.start()
  Starting --> Started: onInit then onStart (dep order)
  Started --> Stopping: app.stop() | signal
  Stopping --> Stopped: onStop (reverse) + onDestroy
  Stopped --> [*]
  Starting --> Failed: hook throws
  Started --> Failed: uncaught
  Failed --> [*]
```

```typescript
import type { OnInit, OnStart, OnStop, OnDestroy } from '@omnitron-dev/titan/application';
```

Yalnızca ihtiyacınız olanları uygulayın. Hiçbir kancası olmayan bir sağlayıcı
sorun değildir — oluşturulur ve kullanılır; onun için herhangi bir yaşam
döngüsü kodu çalışmaz.

## Hangisini ne zaman kullanmalı {#when-to-use-which}

- **`onInit` (sağlayıcı)** — *yapıcınızın (constructor) tüketicilerinin*
  bağımlı olduğu durumu üreten işler. Önbellek ısıtma, şema doğrulama,
  çözücü (decoder) ön derlemesi. Size bağımlı olan herhangi bir sağlayıcı
  *kendi* `onInit` aşamasını tamamlayamadan önce çalışır.
- **`onStart` (`@Module` / `app.onStart`)** — DI bağlantıları tamamlandıktan
  sonra harici kaynakları açan veya arka plan etkinliğini başlatan işler.
  Veritabanı bağlantı havuzu, redis istemcisi, zamanlanmış görev kaydı,
  dosya izleyici.
- **`onStop` (`@Module` / `app.onStop`)** — `onStart` aşamasının açtıklarını
  kapatın. Devam eden (in-flight) işleri boşaltın. Zamanlayıcıları iptal edin.
- **`onDestroy` / `dispose` (sağlayıcı)** — kapsayıcı sonlandırılırken
  yapılan son kaynak temizliği. Tamponları boşaltın, tanıtıcıları (handles)
  kapatın. **Burada yeni iş başlatmayın.**

## Kanca imzaları {#hook-signatures}

Sağlayıcılar `onInit()` / `onDestroy()` (veya `@PostConstruct` /
`@PreDestroy`) uygular:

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

Tüm kanca yöntemleri `async` olabilir. Çatı her birini bekler. Sağlayıcı
kancaları argüman almaz; modülün `onRegister` / `onStart` / `onStop` kancaları
`IApplication` örneğini alır.

## Dekoratör ile işaretlenen kancalar {#decorator-marked-hooks}

`OnInit` ve `OnDestroy` için dekoratör karşılıkları `@PostConstruct` ve
`@PreDestroy` şeklindedir:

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

`@PostConstruct`, `OnInit.onInit()` ile eşdeğerdir; `@PreDestroy`,
`OnDestroy.onDestroy()` ile eşdeğerdir (unutmayın: bir sağlayıcı `dispose()`
tanımlıyorsa Nexus DI, `onDestroy()` yerine `dispose()` yöntemini çağırır).
Modül başlatma/durdurma aşamaları için `@Module` sınıfınızda `onStart(app)` /
`onStop(app)` uygulayın (veya `app.onStart()` / `app.onStop()` kaydedin) —
bunların dekoratör karşılıkları yoktur ve `@Injectable()` ya da `@Service()`
sağlayıcılarındaki `onStart` / `onStop` yöntemleri Nexus DI tarafından
çağrılmaz.

## Bağımlılık sırası garantileri {#dependency-order-guarantees}

Verilen yapı için:

```
A   (no deps)
B   depends on A
C   depends on B
D   depends on A
```

Yaşam döngüsü sırası şöyledir:

| Aşama | Sıra |
| ----- | ---- |
| `onInit` | `A`, ardından paralel olarak `B` ve `D`, ardından `C` |
| `onStart` | `onInit` ile aynı |
| `onStop` | `C`, ardından paralel olarak `B` ve `D`, ardından `A` |
| `onDestroy` | Ters sıra; aşamalı koordinasyon — bkz. [Kapatma](./shutdown.md) |

**Garanti.** Yapıcınızın bağımlı olduğu her sağlayıcı `onInit` aşamasını
tamamlamadan sizin `onInit` kancanız çağrılmaz. Yapıcınızın bağımlı olduğu
herhangi bir sağlayıcının `onStop` kancası çağrılmadan önce sizin `onStop`
kancanız çağrılır.

## Hata semantiği {#failure-semantics}

- **`onInit` veya `onStart` içinde hata** — başlatma iptal edilir. `onStart`
  aşamasını zaten tamamlamış olan modüller ters sırada `onStop` aracılığıyla
  geri alınır, kapsayıcı sonlandırılır, uygulama `Failed` durumuna geçer ve
  `start()` kaynak hatayla reddedilir (modül hataları, modül adı ve başarısız
  olan aşama ile sarmalanır).
- **`onStop` içinde hata** — kapatma devam eder. Hata, başarısız olan
  sağlayıcının adıyla günlüğe kaydedilir; bir sonraki sağlayıcının `onStop`
  kancası çalışır. Başarısız bir `onStop`, diğer sağlayıcılar tarafından
  tutulan kaynakları sahipsiz bırakmamalıdır.
- **`onDestroy` içinde hata** — `onStop` ile aynıdır. Aşamalı kapatma her
  koşulda kesin bir zaman aşımına sahiptir; bkz. [Kapatma](./shutdown.md).

## Uygulama düzeyinde yaşam döngüsü kancaları {#application-level-lifecycle-hooks}

`IApplication` arayüzü ayrıca özel amaçlı kancalar (bir sağlayıcıya bağlı
olmayan) için basit kayıt yöntemleri de sunar:

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

Bunlar, tek bir modüle ait olmayan uygulama düzeyindeki kurulumlar (ör.
üçüncü taraf bir SDK bağlamak) için kullanışlıdır.

## Anti-kalıplar {#anti-patterns}

- **Yaşam döngüsü kancalarında uyku (sleep) döngüleri.** Kendinizi
  `while (!this.ready) await sleep(100)` yazarken buluyorsanız bağımlılığı
  tersine çeviriyorsunuz demektir. Hazır olma durumunu üreten bileşeni bu
  sağlayıcının bir bağımlılığı yapın; çatı sıralamayı sizin yerinize
  halledecektir.
- **`onInit` içinde sağlayıcılar arası durum erişimi.** `onInit` sırasında
  başka bir sağlayıcının durumunu okumak tanımsız davranıştır — diğer
  sağlayıcı henüz kendi `onInit` aşamasını bitirmemiş olabilir. Zorunluysa
  sağlayıcılar arası durum için `onStart` kullanın.
- **Yeniden denenebilir koşullar için hata fırlatma.** Fırlatılan bir hata
  başlatmayı iptal eder. Açılışta bir veritabanı kısa süreliğine erişilemez
  durumdaysa, sürecin çökmesi yerine `onStart` içinde geri çekilme (backoff)
  ile yeniden deneme yapmalısınız (`@omnitron-dev/titan/utils` içindeki
  `computeBackoff` yardımcısını kullanın).
- **Bağımsız kapatma koordinasyonu.** Çalışanları (workers) `Application`
  dışında çalıştırırken doğrudan `@omnitron-dev/titan/lifecycle` içindeki
  `LifecycleController` sınıfını kullanın — bkz.
  [Düzgün Kapatma](./shutdown.md#standalone-lifecycle-controller).
- **`onStop` aşamasını unutmak.** `onStart` içinde açtığınız her şey `onStop`
  içinde kapatılmalıdır. Çatı dosya tanımlayıcılarını (file descriptors),
  soketleri veya zamanlayıcı tanıtıcılarını sizin yerinize serbest bırakamaz.

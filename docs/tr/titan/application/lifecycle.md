---
sidebar_position: 2
id: "tr/titan/application/lifecycle"
slug: "/tr/docs/titan/application/lifecycle"
title: "Yaşam Döngüsü"
description: "OnInit, OnStart, OnStop, OnDestroy — her birinin ne zaman, hangi sırayla tetiklendiği ve içlerine nelerin konulacağı."
locale: "tr"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "c0e808edbfef529f"
---

# Yaşam Döngüsü {#lifecycle}

Kapsayıcıdaki (container) her sağlayıcı (provider), uygulama yaşam döngüsüne katılma seçeneğine sahiptir. Bağımlılık sırasına göre tetiklenen, tipli sözleşmelere sahip dört kanca (hook) arayüzü bulunur.

## Dört kanca {#the-four-hooks}

| Arayüz        | Metot             | Ne zaman tetiklenir                                                              |
| ------------- | ----------------- | -------------------------------------------------------------------------------- |
| `OnInit`      | `onInit()`        | Kapsayıcı sağlayıcıyı çözümledikten sonra; `onStart` öncesinde                   |
| `OnStart`     | `onStart()`       | Tüm `onInit` çağrıları tamamlandıktan sonra; uygulama çalışır duruma geçtiğinde  |
| `OnStop`      | `onStop()`        | `app.stop()` çalıştığında; **ters** bağımlılık sırasıyla                       |
| `OnDestroy`   | `onDestroy()`     | Son temizleme aşaması; `onStop` sonrasında                                       |

Aşağıdaki diyagram, kanca aşamalarını genel `ApplicationState` eksenine (`created → starting → started → stopping → stopped` ve ayrıca `failed`) göre göstermektedir. `onInit`, `starting` geçişi sırasında (çoğunlukla erken başlatma aşamasında — bkz. [Önyükleme](./bootstrap.md)) çalışır:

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

Yalnızca ihtiyacınız olanları uygulayın. Hiçbir kancaya sahip olmayan bir sağlayıcı da sorunsuz çalışır — oluşturulur ve kullanılır; onun için herhangi bir yaşam döngüsü kodu çalıştırılmaz.

## Hangisi ne zaman kullanılır {#when-to-use-which}

- **`onInit`** — *yapıcınızın (constructor) tüketicilerinin* bağımlı olduğu durumu üreten işler. Önbellek ısıtma, şema doğrulama, çözücü (decoder) ön derleme. Size bağımlı olan herhangi bir servis *kendi* `onInit` adımını bitirmeden önce çalışır.
- **`onStart`** — harici kaynakları açan veya arka plan etkinliği başlatan işler. Veritabanı bağlantı havuzu, redis istemcisi, zamanlanmış görev kaydı, dosya izleyici.
- **`onStop`** — `onStart` içinde açılanları kapatma. Devam eden (in-flight) işleri boşaltma (drain). Zamanlayıcıları iptal etme.
- **`onDestroy`** — son temizlik. Tamponları (buffer) boşaltma. Son durumu diske yazma. **Burada yeni iş başlatmayın.**

## Kanca imzaları {#hook-signatures}

```typescript
import { Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import type { OnInit, OnStart, OnStop, OnDestroy } from '@omnitron-dev/titan/application';

@Service({ name: 'Users', version: '1.0.0' })
export class UsersService
  implements OnInit, OnStart, OnStop, OnDestroy
{
  async onInit(): Promise<void> {
    await this.cache.warm();
  }

  async onStart(): Promise<void> {
    await this.db.connect();
  }

  async onStop(): Promise<void> {
    await this.db.disconnect();
  }

  async onDestroy(): Promise<void> {
    await this.metricsBuffer.flush();
  }
}
```

Dört metodun tamamı `async` olabilir. Çatı (framework) her birini bekler. İmzalar `() => void | Promise<void>` şeklindedir.

## Dekoratör ile işaretlenmiş kancalar {#decorator-marked-hooks}

`OnInit` ve `OnDestroy` arayüzlerinin dekoratör karşılıkları `@PostConstruct` ve `@PreDestroy` dekoratörleridir:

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

`@PostConstruct`, `OnInit.onInit()` ile; `@PreDestroy` ise `OnDestroy.onDestroy()` ile eşdeğerdir. `OnStart` ve `OnStop` için arayüz biçimini uygulayın — bunların dekoratör karşılıkları yoktur ve bu bilinçli bir tercihtir (başlatma/durdurma sınırı anlamsal olarak farklıdır ve arayüz kullanımı bu seçimi zorunlu kılar).

## Bağımlılık sırası garantileri {#dependency-order-guarantees}

Örneğin:

```
A   (no deps)
B   depends on A
C   depends on B
D   depends on A
```

Yaşam döngüsü sırası şu şekildedir:

| Aşama       | Sıra                                                             |
| ----------- | ---------------------------------------------------------------- |
| `onInit`    | `A`, ardından paralel olarak `B` ve `D`, ardından `C`            |
| `onStart`   | `onInit` ile aynı                                                |
| `onStop`    | `C`, ardından paralel olarak `B` ve `D`, ardından `A`            |
| `onDestroy` | Ters sıra; aşamalı koordinasyon — bkz. [Kapatma](./shutdown.md)  |

**Garanti.** Yapıcınızın bağımlı olduğu her sağlayıcı kendi `onInit` adımını tamamlamadan sizin `onInit` metodunuz çağrılmaz. Yapıcınızın bağımlı olduğu herhangi bir sağlayıcının `onStop` metodu çağrılmadan önce sizin `onStop` metodunuz çağrılır.

## Hata semantiği {#failure-semantics}

- **`onInit` veya `onStart` içinde hata** — başlatma iptal edilir. `onStart` adımını halihazırda tamamlamış modüller, ters sırada kendi `onStop` metotları aracılığıyla geri alınır, kapsayıcı bertaraf edilir, uygulama `Failed` durumuna geçer ve `start()` kaynak hatayla reddedilir (modül hataları, modül adı ve başarısız olan aşama ile sarmalanır).
- **`onStop` içinde hata** — kapatma devam eder. Hata, başarısız olan sağlayıcının adıyla günlüğe kaydedilir; bir sonraki sağlayıcının `onStop` metodu çalıştırılır. Başarısız bir `onStop`, diğer sağlayıcıların tuttuğu kaynakları sahipsiz bırakmamalıdır.
- **`onDestroy` içinde hata** — `onStop` ile aynıdır. Aşamalı kapatma her halükarda kesin bir zaman aşımına sahiptir; bkz. [Kapatma](./shutdown.md).

## Uygulama düzeyinde yaşam döngüsü kancaları {#application-level-lifecycle-hooks}

`IApplication` arayüzü ayrıca (belirli bir sağlayıcıya bağlı olmayan) amaca özel kancalar için basit kayıt metotları da sunar:

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

Bunlar, tek bir modüle ait olmayan uygulama düzeyindeki kurulumlar için (örneğin, üçüncü taraf bir SDK'yı bağlamak) kullanışlıdır.

## Kaçınılması gereken kalıplar {#anti-patterns}

- **Yaşam döngüsü kancalarında uyku (sleep) döngüleri.** Kendinizi `while (!this.ready) await sleep(100)` yazarken bulursanız, bağımlılığı tersine çeviriyorsunuz demektir. Hazır olma durumunu üreten şey neyse onu bu sağlayıcının bir bağımlılığı haline getirin; çatı sıralamayı sizin yerinize yapacaktır.
- **`onInit` içinde sağlayıcılar arası durum.** `onInit` sırasında başka bir sağlayıcının durumunu okumak tanımsız davranıştır — diğer sağlayıcı henüz kendi `onInit` adımını bitirmemiş olabilir. Zorunluysa sağlayıcılar arası durum için `onStart` kullanın.
- **Yeniden denenebilir koşullar için hata fırlatma.** Fırlatılan bir hata başlatmayı iptal eder. Başlangıçta bir veritabanına kısa süreliğine ulaşılamıyorsa, sürecin çökmesi yerine `onStart` adımının geri çekilme (backoff) ile yeniden denemesini istersiniz (`@omnitron-dev/titan/utils` içindeki `computeBackoff` yardımcısını kullanın).
- **Tek başına kapatma koordinasyonu.** Çalışanları (worker) `Application` dışında çalıştırırken doğrudan `@omnitron-dev/titan/lifecycle` içinden `LifecycleController` kullanın — bkz. [Düzgün Kapatma](./shutdown.md#standalone-lifecycle-controller).
- **`onStop` adımını unutma.** `onStart` içinde açtığınız her şey `onStop` içinde kapatılmalıdır. Çatı; dosya tanımlayıcılarını, soketleri veya zamanlayıcı tutamaçlarını sizin yerinize serbest bırakamaz.

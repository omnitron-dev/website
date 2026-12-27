---
sidebar_position: 2
id: "tr/titan/application/lifecycle"
slug: "/tr/docs/titan/application/lifecycle"
title: "Yaşam Döngüsü"
description: "OnInit, OnStart, OnStop, OnDestroy — her birinin ne zaman ve hangi sırada tetiklendiği, içlerine neler yazılması gerektiği."
locale: "tr"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "b5ea167e2bb3a0c1"
---

# Yaşam Döngüsü {#lifecycle}

Konteynerdeki her sağlayıcı, uygulama yaşam döngüsüne katılma seçeneğine sahiptir. Tiplenmiş sözleşmelere sahip dört kanca (hook) arayüzü, bağımlılık sırasına göre tetiklenir.

## Dört kanca {#the-four-hooks}

| Arayüz | Metot | Ne zaman tetiklenir |
| ------------- | ----------------- | ----------------------------------------------------------------------- |
| `OnInit` | `onInit()` | Konteyner sağlayıcıyı çözümledikten sonra; `onStart` öncesinde |
| `OnStart` | `onStart()` | Tüm `onInit` çağrıları tamamlandıktan sonra; uygulama çalışır duruma geçtiğinde |
| `OnStop` | `onStop()` | `app.stop()` çalıştığında; **ters** bağımlılık sırasıyla |
| `OnDestroy` | `onDestroy()` | Son temizlik aşaması; `onStop` sonrasında |

Aşağıdaki diyagram, genel `ApplicationState` ekseni (`created → starting → started → stopping → stopped` ve ayrıca `failed`) üzerinde kanca aşamalarını göstermektedir. `onInit`, `starting` geçişi içinde çalışır (çoğunlukla erken başlatma sırasında — bkz. [Önyükleme](./bootstrap.md)):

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

Yalnızca ihtiyacınız olanları uygulayın. Hiçbir kancası olmayan bir sağlayıcı da sorunsuz çalışır — oluşturulur ve kullanılır; onun için herhangi bir yaşam döngüsü kodu çalışmaz.

## Hangisini ne zaman kullanmalı {#when-to-use-which}

- **`onInit`** — *yapıcınızın tüketicilerinin* bağımlı olduğu durumu üreten işler. Önbellek ısıtma, şema doğrulama, çözücü ön derlemesi. Size bağımlı olan herhangi bir servis *kendi* `onInit` aşamasını bitiremeden önce çalışır.
- **`onStart`** — harici kaynakları açan veya arka plan etkinliği başlatan işler. Veritabanı bağlantı havuzu, redis istemcisi, zamanlanmış görev kaydı, dosya izleyici.
- **`onStop`** — `onStart` içinde açılanları kapatın. Devam eden işleri tamamlayıp boşaltın. Zamanlayıcıları iptal edin.
- **`onDestroy`** — son temizlik. Tamponları boşaltın. Son durumu diske yazın. **Burada yeni bir iş başlatmayın.**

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

Dört metodun tamamı `async` olabilir. Çatı her birini `await` ile bekler. İmzalar `() => void | Promise<void>` şeklindedir.

## Dekoratör ile işaretlenmiş kancalar {#decorator-marked-hooks}

`OnInit` ve `OnDestroy` arayüzlerinin dekoratör karşılıkları `@PostConstruct` ve `@PreDestroy` şeklindedir:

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

`@PostConstruct`, `OnInit.onInit()` ile; `@PreDestroy` ise `OnDestroy.onDestroy()` ile eşdeğerdir. `OnStart` ve `OnStop` için arayüz biçimini uygulayın — bunların dekoratör karşılıkları yoktur ve bu bilinçli bir tercihtir (başlatma/durdurma sınırı anlamsal olarak belirgindir ve arayüz bu seçimi yapmaya zorlar).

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
| --------- | -------------------------------------------------------------- |
| `onInit` | `A`, ardından paralel olarak `B` ve `D`, ardından `C` |
| `onStart` | `onInit` ile aynı |
| `onStop` | `C`, ardından paralel olarak `B` ve `D`, ardından `A` |
| `onDestroy` | Ters sıra; aşamalı koordinasyon — bkz. [Kapanış](./shutdown.md) |

**Garanti.** Yapıcınızın bağımlı olduğu her sağlayıcı `onInit` aşamasını bitirene kadar sizin `onInit` metodunuz çağrılmaz. Yapıcınızın bağımlı olduğu herhangi bir sağlayıcının `onStop` metodu çağrılmadan önce sizin `onStop` metodunuz çağrılır.

## Hata semantiği {#failure-semantics}

- **`onInit` veya `onStart` sırasında hata** — başlatma iptal edilir. `onStart` aşamasını zaten tamamlamış olan modüller ters sırada kendi `onStop` metotlarıyla geri alınır, konteyner elden çıkarılır, uygulama `Failed` durumuna geçer ve `start()` kaynak hatayla reddedilir (modül hataları, modül adı ve başarısız olan aşama ile sarmalanır).
- **`onStop` sırasında hata** — kapanış devam eder. Hata, başarısız olan sağlayıcının adıyla günlüğe kaydedilir; bir sonraki sağlayıcının `onStop` metodu çalışır. Başarısız bir `onStop`, diğer sağlayıcıların tuttuğu kaynakları askıda bırakmamalıdır.
- **`onDestroy` sırasında hata** — `onStop` ile aynıdır. Yine de aşamalı kapanışın kesin bir zaman aşımı süresi vardır; bkz. [Kapanış](./shutdown.md).

## Uygulama düzeyinde yaşam döngüsü kancaları {#application-level-lifecycle-hooks}

`IApplication` arayüzü ayrıca özel durumlar için (tek bir sağlayıcıya bağlı olmayan) basit kayıt metotları da sunar:

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

Bunlar, tek bir modüle ait olmayan uygulama düzeyindeki kurulumlar için kullanışlıdır (ör. üçüncü taraf bir SDK'yı bağlamak).

## Kaçınılması gereken kalıplar {#anti-patterns}

- **Yaşam döngüsü kancalarında uyku döngüleri.** Kendinizi `while (!this.ready) await sleep(100)` yazarken bulursanız, bağımlılığı tersine çeviriyorsunuz demektir. Hazır olma durumunu üreten bileşeni bu sağlayıcının bir bağımlılığı haline getirin; çatı sıralamayı sizin yerinize halledecektir.
- **`onInit` içinde sağlayıcılar arası durum okuma.** `onInit` sırasında başka bir sağlayıcının durumunu okumak tanımsız davranışa yol açar — diğer sağlayıcı kendi `onInit` aşamasını henüz bitirmemiş olabilir. Zorunluysa sağlayıcılar arası durum için `onStart` kullanın.
- **Yeniden denenebilir koşullar için hata fırlatma.** Fırlatılan bir hata başlatmayı durdurur. Açılışta bir veritabanı kısa süreliğine erişilemezse, süreci çökertmek yerine `onStart` içinde geri çekilme (backoff) ile yeniden deneme yapmalısınız (`utils/backoff` içindeki `computeBackoff` yardımcısını kullanın).
- **`onStop` metodunu unutma.** `onStart` içinde açtığınız her şey `onStop` içinde kapatılmalıdır. Çatı; dosya tanımlayıcılarını, soketleri veya zamanlayıcı tutamaçlarını sizin yerinize serbest bırakamaz.

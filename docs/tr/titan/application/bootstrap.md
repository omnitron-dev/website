---
sidebar_position: 1
id: "tr/titan/application/bootstrap"
slug: "/tr/docs/titan/application/bootstrap"
title: "Önyükleme"
description: "Application.create ve start süreçlerinin gerçekte nasıl çalıştığı."
locale: "tr"
canonicalId: "titan/application/bootstrap"
canonicalSha256: "0fa8ebb009e6c831"
---

# Önyükleme {#bootstrap}

Önyükleme, "Elimde bir sınıf var" ile "Çalışan bir servisim var" arasındaki köprüdür. Bu sırayla üç adımdan oluşur.

```mermaid
sequenceDiagram
  participant Code as Your code
  participant App as Application
  participant Cont as Container
  participant Mods as Modules
  participant Prov as Providers
  participant Net as Netron / Transports

  Code->>App: Application.create({ modules: [AppModule] })
  App->>Cont: new Container()
  App->>Mods: register core + AppModule + transitive imports
  Mods->>Cont: register providers
  Cont->>Cont: analyse graph, detect cycles
  App->>Prov: eagerly init singletons
  App-->>Code: Application (state: Created)

  Code->>App: app.start()
  App->>Prov: onInit (dep order)
  App->>Prov: onStart (dep order)
  App->>Net: bind transports (if configured)
  App-->>Code: state: Started
```

## Adım 1 — `Application.create(...)` {#step-1--applicationcreate}

İki aşırı yükleme (overload):

```typescript
// Form 1: module-first.
Application.create(AppModule, options?)

// Form 2: options-only — matches the canonical README example.
Application.create({ modules: [AppModule], ...otherOptions })
```

İlgili yardımcılar:

```typescript
import { createApp, createAndStartApp } from '@omnitron-dev/titan';

createApp           // sync new Application(options) — constructor only;
                    // core/extra modules register lazily on start()
createAndStartApp   // create + start in one call (see Step 2)
```

> **`createApp`, `Application.create` değildir.** Paket kökünden dışa
> aktarılan `createApp`, yapıcı metot (`new Application(options)`)
> üzerinde ince bir senkron sarmalayıcıdır. Ana modülü veya çekirdek
> modülleri kaydetmez, otomatik keşfi (auto-discovery) de çalıştırmaz —
> bunlar asenkron `Application.create` fabrikası içinde (veya `start()`
> sırasında tembel olarak) gerçekleşir. Tüm bağlantıları en baştan
> kurmak istediğinizde `Application.create({ modules: [...] })` kullanın.
> (`@omnitron-dev/titan/application` Simple API içinde
> `Application.create` ile bağlı ayrı bir `createApp` vardır; ancak kök
> dizin dışa aktarımı senkron olanıdır.)

`create` içinde gerçekleşenler:

1. **Uygulama örneği** — `new Application(options)`; kapsayıcısı
   (container), yaşam döngüsü durum makinesi, modül kayıt defteri ve
   kapatma koordinatörüyle birlikte örneği oluşturur.
2. **Ana modül kaydı** — ilk argüman olarak bir modül sınıfı
   geçirdiyseniz kaydedilir.
3. **Çekirdek modüller** — `disableCoreModules: true` belirtilmedikçe
   `ConfigModule` ve `LoggerModule` kaydedilir.
4. **Otomatik keşif** — `autoDiscovery: true` veya `scanPaths`
   ayarlanmışsa modüller dosya sisteminden keşfedilir (varsayılan olarak
   kapalıdır).
5. **Ek modüller** — ardından `options.modules` içindeki her şey
   kaydedilir; `options.imports` içindekiler belirteç (token) ile içe
   aktarılır.
6. **Kök düzeyindeki sağlayıcılar** — `options.providers` ayarlanmışsa
   sentetik bir kök modül bunları sarmalar ve her birini kapsayıcıya
   kaydeder.
7. **Önceden singleton başlatma** — yaşam döngüsü kancaları (hooks)
   tetiklendiğinde modüller arası bağımlılıkların çözümlenebilmesi için
   `container.eagerlyInitialize()` çalıştırılır.

`create` döndükten sonra kapsayıcı tamamen bağlanmış olur, ancak **henüz
hiçbir yaşam döngüsü kancası tetiklenmemiştir**. Durum `Created` olur.

## Adım 2 — `app.start()` {#step-2--appstart}

```typescript
await app.start();
```

Sırasıyla gerçekleşenler:

1. **Durum geçişi** — `Created → Starting`. Yaşam döngüsü durum
   makinesi yönetimi devralır.
2. **`onInit` aşaması** — `OnInit` uygulayan (veya `@PostConstruct`
   metoduna sahip) her sağlayıcı **bağımlılık sırasına göre** çalışır.
3. **`onStart` aşaması** — `OnStart` uygulayan her sağlayıcı bağımlılık
   sırasına göre çalışır. Çoğu modülün harici bağlantıları açtığı aşama
   burasıdır.
4. **Durum geçişi** — `Starting → Started`.

`start` çözümlendikten sonra her sağlayıcının `onInit` ve `onStart`
metotları çağrılmış olur. Uygulama artık **canlıdır**.

> **Uygulama notu.** Yukarıdaki aşamalar, çatının garanti ettiği
> *sözleşmedir*; `_doStart` içindeki çağrı sırasının birebir karşılığı
> değildir. Pratikte Nexus kapsayıcısı, sağlayıcıların çoğu `onInit` /
> `@PostConstruct` kancasını `Application.create` içinde çalışan önceden
> singleton başlatma sırasında (ve `start` sonunda yapılan son bir
> `container.initialize()` taramasında) tetiklerken, modül `onStart`
> kancaları `start` sırasında çalışır. Güvenebileceğiniz nokta şudur:
> bir sağlayıcının `onInit` kancası kendi `onStart` kancasından önce
> tamamlanır ve her ikisi de bağımlılık sırasına uyar. İlişkisiz
> sağlayıcıların aşamalarının mutlak zamanlamadaki iç içe geçme sırasına
> bağımlı olmayın.

Herhangi bir aşamadaki hata başlatmayı iptal eder, `onStart` aşamasına
ulaşmış modülleri (ters sırada) `onStop` metotları üzerinden geri alır,
kapsayıcıyı imha eder (dispose), durumu `Failed` olarak değiştirir ve
orijinal hatayla reddeder.

## Adım 3 — çalışma durumu {#step-3--running}

`start` ile `stop` arasında uygulama kendi başına neredeyse hiçbir şey
yapmaz. Çekirdek (kernel) şunları dinleyerek bekler:

- Bir `stop()` çağrısını.
- Bağlı bir işletim sistemi sinyalini (`SIGTERM`, `SIGINT`, `SIGHUP`).
- Yakalanmamış bir istisnayı veya işlenmemiş bir Promise reddini
  (yapılandırılabilir).

Bunlardan biri tetiklendiğinde çekirdek `Stopping` durumuna geçer ve
kapatma koordinatörünü çalıştırır (bkz. [Kapatma](./shutdown.md)).

## Kullanışlı varyantlar {#useful-variants}

### `createAndStartApp` — iki çağrıyı birlikte istediğinizde {#createandstartapp--when-you-want-both-calls-together}

```typescript
import { createAndStartApp } from '@omnitron-dev/titan';

const app = await createAndStartApp({
  name:    'my-app',
  version: '1.0.0',
  modules: [AppModule],
});
```

İmza (gerçek kaynak koddan):

```typescript
createAndStartApp(options?: {
  name?:    string;
  version?: string;
  config?:  any;
  modules?: IModule[];
}): Promise<IApplication>;
```

Bu fonksiyon `createApp(...)` çağrısını yapar, listedeki modülleri
`app.use()` aracılığıyla kaydeder ve ardından `app.start()` işlemini
bekler. Ara `Created` durumuna ihtiyaç duymadığınızda kullanın.

### `titan()` — en basit giriş noktası {#titan--the-simplest-entry-point}

`@omnitron-dev/titan/application` içindeki Simple API (paketin
varsayılan dışa aktarımı olarak yeniden dışa aktarılır) her şeyi
sarmalar:

```typescript
import titan from '@omnitron-dev/titan/application';

// Either a module…
const app = await titan(AppModule);

// …or a bare config, which builds the module for you:
const appFromConfig = await titan({ port: 3000, redis: 'localhost:6379' });
```

Akıllı varsayılanlar: geliştirme ortamında okunaklı günlükleme, üretim
ortamında JSON, zarif kapatma (graceful shutdown) etkin ve tarama yolları
ayarlıdır. Prototipler ve küçük uygulamalar için kullanın; üretim
yığınları için yapılandırmanın görünür olması adına açıkça
`Application.create` kullanın.

## Önyükleme tanılaması {#bootstrap-diagnostics}

Yapılandırılmış günlüklerde her aşamayı görmek için `debug: true` veya
`logging: { level: 'debug' }` ayarlayın. Yaşam döngüsü sırasını izlemek
için `phase` ve `provider` alanlarına bakın.

## Anti-kalıplar {#anti-patterns}

- **`start` metodunu iki kez çağırmak.** İlk başarılı başlatmadan
  sonra etkisizdir (no-op), ancak idempotensiye güvenmek hataları
  gizler.
- **Yapıcı metotlardan (constructor) günlükleme yapmak.** Yapıcılar,
  `LoggerModule` tam olarak başlamadan önce kapsayıcı çözümlemesi
  sırasında çalışır. Bunun yerine `onInit` veya `onStart` kullanın.
- **Yapıcı metotlarda bağlantı açmak.** Yapıcılar hafif olmalıdır.
  Maliyetli kaynakları `onStart` içinde açın.
- **`start` hatalarını yakalayıp devam etmek.** Başarısız bir `start`
  uygulamayı `Failed` durumunda bırakır. Hatayı yeniden fırlatın ve
  süreci denetleyicinin (supervisor) yeniden başlatmasına izin verin.

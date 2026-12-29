---
sidebar_position: 1
id: "tr/titan/application/bootstrap"
slug: "/tr/docs/titan/application/bootstrap"
title: "Önyükleme"
description: "Application.create ve start süreçlerinin gerçekte nasıl çalıştığı."
locale: "tr"
canonicalId: "titan/application/bootstrap"
canonicalSha256: "889eca110e40f07d"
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

> **`createApp`, `Application.create` değildir.** Hem paket kökü hem de
> `@omnitron-dev/titan/application`, yapıcı metot (`new Application(options)`)
> üzerinde aynı ince senkron `createApp` sarmalayıcısını dışa aktarır. Ana
> modülü veya çekirdek modülleri kaydetmez ya da otomatik keşif çalıştırmaz —
> bunlar asenkron `Application.create` fabrikası içinde (veya `start()` sırasında
> tembel olarak) gerçekleşir. Tüm bağlantıları baştan kurmak istediğinizde
> `Application.create({ modules: [...] })` kullanın.

`create` içinde gerçekleşen adımlar:

1. **Application örneği** — `new Application(options)`, kapsayıcısı (container),
   yaşam döngüsü durum makinesi, modül kayıt defteri ve kapatma koordinatörü ile
   birlikte örneği oluşturur.
2. **Ana modül kaydı** — ilk argüman olarak bir modül sınıfı geçirdiyseniz
   kaydedilir.
3. **Çekirdek modüller** — `disableCoreModules: true` belirtilmediği sürece
   `ConfigModule` ve `LoggerModule` kaydedilir.
4. **Otomatik keşif** — `autoDiscovery: true` veya `scanPaths` ayarlanmışsa
   modüller dosya sisteminden keşfedilir (varsayılan olarak kapalıdır).
5. **Ek modüller** — `options.modules` içindeki her şey ardından kaydedilir;
   `options.imports` içindeki her şey ise token üzerinden içe aktarılır.
6. **Kök düzeyinde sağlayıcılar (providers)** — `options.providers` ayarlanmışsa
   yapay bir kök modül bunları sarmalar ve her birini kapsayıcıya kaydeder.
7. **Erken tekil (eager singleton) başlatma** — `container.eagerlyInitialize()`
   çalışır; böylece yaşam döngüsü kancaları (hooks) tetiklendiğinde modüller arası
   bağımlılıklar çözümlenebilir durumda olur.

`create` döndükten sonra kapsayıcının tüm bağlantıları kurulmuş olur ancak
**henüz hiçbir yaşam döngüsü kancası tetiklenmemiştir**. Durum `Created` olur.

## Adım 2 — `app.start()` {#step-2--appstart}

```typescript
await app.start();
```

Sırasıyla gerçekleşenler:

1. **Durum geçişi** — `Created → Starting`. Yaşam döngüsü durum makinesi
   kontrolü devralır.
2. **`onInit` aşaması (sağlayıcılar)** — `OnInit` uygulayan (veya
   `@PostConstruct` metoduna sahip olan) her sağlayıcı **bağımlılık sırasıyla**
   çalışır.
3. **`onStart` aşaması (modüller ve uygulama kancaları)** — `onStart(app)`
   uygulayan her kayıtlı `@Module` sınıfı modül bağımlılık sırasıyla çalışır,
   ardından `app.onStart()` geri çağrıları (callbacks) yürütülür. (Nexus DI,
   tekil `@Injectable()` / `@Service()` sağlayıcıları üzerinde `onStart()`
   çağırmaz — bkz. [Yaşam Döngüsü](./lifecycle.md).)
4. **Durum geçişi** — `Starting → Started`.

`start` çözümlendikten sonra sağlayıcılar `onInit`, modüller ise `onStart`
çalıştırmış olur. Uygulama artık **canlıdır**.

> **Uygulama notu.** Yukarıdaki aşamalar çerçevenin garanti ettiği
> *sözleşmedir*, `_doStart` içindeki çağrı sırasının birebir 1:1 karşılığı
> değildir. Pratikte Nexus kapsayıcısı çoğu sağlayıcı `onInit` / `@PostConstruct`
> kancasını `Application.create` içinde çalışan erken tekil başlatma sırasında
> (ve `start` sonundaki son bir `container.initialize()` taramasında) tetiklerken,
> modül `onStart` kancaları `start` sırasında çalışır. Güvenebileceğiniz garanti
> şudur: bir sağlayıcının `onInit` aşaması kendi `onStart` aşamasından önce
> tamamlanır ve her ikisi de bağımlılık sırasına uyar. İlgisiz sağlayıcıların
> aşamalarının mutlak zaman içindeki iç içe geçme sırasına bel bağlamayın.

Herhangi bir aşamadaki bir hata başlatmayı iptal eder, `onStart` aşamasına
ulaşmış modülleri (ters sırada) `onStop` metotları aracılığıyla geri alır,
kapsayıcıyı elden çıkarır (dispose), durumu `Failed` olarak değiştirir ve özgün
hatayla reddeder (reject).

## Adım 3 — çalışma {#step-3--running}

`start` ile `stop` arasında uygulama kendi başına neredeyse hiçbir şey yapmaz.
Çekirdek (kernel) şunları dinleyerek bekler:

- Bir `stop()` çağrısı.
- Bağlı bir işletim sistemi sinyali (`SIGTERM`, `SIGINT`, `SIGHUP`).
- Yakalanmamış bir istisna (uncaught exception) veya işlenmemiş bir promise reddi
  (unhandled rejection) (yapılandırılabilir).

Bunlardan biri tetiklendiğinde çekirdek `Stopping` durumuna geçer ve kapatma
koordinatörünü çalıştırır (bkz. [Kapatma](./shutdown.md)).

## Faydalı varyantlar {#useful-variants}

### `createAndStartApp` — iki çağrıyı birden istediğinizde {#createandstartapp--when-you-want-both-calls-together}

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

Bu fonksiyon `createApp(...)` çağrısı yapar, listedeki tüm modülleri `app.use()`
aracılığıyla kaydeder ve ardından `app.start()` işlemini bekler. Ara `Created`
durumuna ihtiyaç duymadığınızda kullanın.

### `titan()` — en basit giriş noktası {#titan--the-simplest-entry-point}

`@omnitron-dev/titan/application` içindeki Basit API
(`@omnitron-dev/titan/application` modülünün varsayılan dışa aktarımıdır;
`@omnitron-dev/titan` paket kökünün varsayılan dışa aktarımı yoktur) her şeyi
sarmalar:

```typescript
import titan from '@omnitron-dev/titan/application';

// Either a module…
const app = await titan(AppModule);

// …or a bare config, which builds the module for you:
const appFromConfig = await titan({ port: 3000, redis: 'localhost:6379' });
```

Akıllı varsayılanlar: geliştirme ortamında okunaklı günlükleme, üretim ortamında
JSON, zarif kapatma (graceful shutdown) etkin, tarama yolları ayarlı.
Prototipler ve küçük uygulamalar için kullanın; üretim yığınları için
yapılandırmanın görünür olması amacıyla `Application.create` metodunu açıkça
kullanın.

## Önyükleme tanılama {#bootstrap-diagnostics}

Yapılandırılmış günlükte (structured log) her aşamayı görmek için `debug: true`
veya `logging: { level: 'debug' }` ayarlayın. Yaşam döngüsü sırasını izlemek
için `phase` ve `provider` alanlarına bakın.

## Kaçınılması gereken kalıplar {#anti-patterns}

- **`start` metodunu iki kez çağırmak.** İlk başarılı başlatmadan sonra etkisiz
  (no-op) kalır, ancak eşgüçlülüğe (idempotency) güvenmek hataları gizler.
- **Yapıcı metotlardan (constructor) günlük kaydı yazmak.** Yapıcı metotlar,
  `LoggerModule` henüz tam olarak başlamadan önce kapsayıcı çözümlemesi
  sırasında çalışır. Bunun yerine `onInit` veya `onStart` kullanın.
- **Yapıcı metotlarda bağlantı açmak.** Yapıcı metotlar hafif olmalıdır.
  Maliyetli kaynakları `onStart` içinde açın.
- **`start` hatalarını yakalayıp devam etmek.** Başarısız olan bir `start`
  çağrısı uygulamayı `Failed` durumunda bırakır. Hatayı yeniden fırlatın ve
  süreci denetleyicinin (supervisor) yeniden başlatmasına izin verin.

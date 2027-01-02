---
sidebar_position: 1
id: "tr/titan/application/bootstrap"
slug: "/tr/docs/titan/application/bootstrap"
title: "Önyükleme (Bootstrap)"
description: "Application.create + start çağrılarının gerçekte nasıl çalıştığı."
locale: "tr"
canonicalId: "titan/application/bootstrap"
canonicalSha256: "e0ab2ddf1214640a"
---

# Önyükleme (Bootstrap) {#bootstrap}

Önyükleme, "bir sınıfım var" ile "çalışan bir servisim var" arasındaki köprüdür. Bu sırayla üç adımdan oluşur.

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
> `@omnitron-dev/titan/application`, yapıcı (`new Application(options)`) üzerinde
> aynı ince senkron `createApp` sarmalayıcısını dışa aktarır. Bu yardımcı bir
> ana modül veya çekirdek modüller kaydetmez ya da otomatik keşif (auto-discovery)
> çalıştırmaz — bunlar asenkron `Application.create` fabrikasının içinde (veya
> `start()` sırasında tembel olarak) gerçekleşir. Tüm bağlantıları en baştan
> kurmak istediğinizde `Application.create({ modules: [...] })` kullanın.

`create` içinde gerçekleşenler:

1. **Uygulama örneği** — `new Application(options)`, konteynerini, yaşam döngüsü
   durum makinesini, modül kayıt defterini ve kapatma koordinatörünü içeren
   örneği oluşturur.
2. **Ana modül kaydı** — ilk argüman olarak bir modül sınıfı geçirdiyseniz
   kaydedilir.
3. **Çekirdek servisler** — `disableCoreModules: true` olmadığı sürece
   `ConfigModule`, `LoggerModule` **ve** tekil (singleton) bir `Netron` örneği
   (`NETRON_TOKEN`, `config.netron` üzerinden yapılandırılır) kaydedilir.
4. **Otomatik keşif (Auto-discovery)** — `autoDiscovery: true` veya `scanPaths`
   ayarlanmışsa modüller dosya sisteminden keşfedilir (varsayılan olarak kapalıdır).
5. **Ek modüller** — `options.modules` içindeki her şey ardından kaydedilir;
   `options.imports` içindeki her şey belirteç (token) üzerinden içe aktarılır.
6. **Kök düzeyinde sağlayıcılar (providers)** — `options.providers` ayarlanmışsa her
   `[token, providerDef]` ikilisi doğrudan konteynere kaydedilir (`{ override: true }`
   olmadan; dolayısıyla mevcut bir modül belirteciyle çakışmak
   `DuplicateRegistrationError` fırlatır).
7. **Erken tekil (eager singleton) başlatma** — `container.eagerlyInitialize()`
   çalışır ve erken tekilleri çözümler (`@PostConstruct` / `onInit()` kancalarını
   tam burada çalıştırır — eğer erken bir sağlayıcının `onInit()` kancası hata
   fırlatırsa `Application.create()` doğrudan `app.start()` aşamasına ulaşılmadan
   reddedilir).

`create` döndükten sonra konteyner bağlanmış ve erken sağlayıcılar başlatılmış
olur; ancak modül `onStart` kancaları henüz tetiklenmemiştir. Durum
`Created` şeklindedir.

## Adım 2 — `app.start()` {#step-2--appstart}

```typescript
await app.start();
```

Sırasıyla gerçekleşenler:

1. **Durum geçişi** — `Created → Starting`. Yaşam döngüsü durum makinesi
   kontrolü devralır.
2. **`onInit` aşaması (sağlayıcılar)** — erken tekil sağlayıcılar,
   `Application.create()` içindeki `eagerlyInitialize()` sırasında **bağımlılık
   sırasıyla** hızlı başarısız olan (fail-fast) `onInit` / `@PostConstruct`
   kancalarını zaten çalıştırmıştır; `start()` sonunda `container.initialize()`,
   henüz başlatılmamış kalan kancaları `Promise.all` üzerinden eşzamanlı olarak
   tarar (başlatmayı durdurmadan kanca hatalarını yakalayıp günlüğe yazar).
3. **`onStart` aşaması (modüller ve uygulama kancaları)** — `onStart(app)`
   uygulayan her kayıtlı `@Module` sınıfı modül bağımlılık sırasıyla çalışır,
   ardından `app.onStart()` geri çağrıları gelir. (Nexus DI, tekil `@Injectable()` /
   `@Service()` sağlayıcılarında `onStart()` çağırmaz — bkz.
   [Yaşam Döngüsü](./lifecycle.md).)
4. **Durum geçişi** — `Starting → Started`.

`start` çözümlendikten sonra sağlayıcılar `onInit` ve modüller `onStart`
kancalarını çalıştırmış olur. Uygulama **canlıdır**.

> **Uygulama notu.** Hızlı başarısız olan, bağımlılık sıralı sağlayıcı
> `onInit` / `@PostConstruct` kancaları `Application.create()` içindeki
> `eagerlyInitialize()` sırasında çalışırken; `start()` sonundaki
> `container.initialize()` taraması kalan başlatılmamış kancaları
> `Promise.all` ile eşzamanlı olarak çağırır ve başlatmayı iptal etmeden
> hataları günlüğe yazar. Modül `onStart(app)` kancaları `start()` sırasında
> bağımlılık sırasıyla ardışık olarak çalışır. Güvenebileceğiniz garanti şudur:
> erken tekiller, herhangi bir modül `onStart` çalışmadan önce bağımlılık
> sırasıyla `onInit` aşamasını tamamlar. İlgisiz sağlayıcıların aşamalarının
> mutlak duvar saati zamanı (wall-clock) örtüşmesine bağımlı olmayın.

Herhangi bir aşamadaki hata başlatmayı iptal eder, `onStart` aşamasına ulaşmış
modülleri `onStop` üzerinden (ters sırada) geri alır, konteyneri temizler
(dispose), durumu `Failed` olarak değiştirir ve özgün hatayla reddeder.

## Adım 3 — Çalışma {#step-3--running}

`start` ile `stop` arasında uygulamanın kendisi neredeyse hiçbir şey yapmaz.
Çekirdek şunları dinleyerek bekler:

- Bir `stop()` çağrısı.
- Bağlı bir işletim sistemi sinyali (`SIGTERM`, `SIGINT`, `SIGHUP`).
- Yakalanmamış bir istisna (uncaught exception) veya işlenmemiş bir reddetme
  (unhandled rejection) (yapılandırılabilir).

Bunlardan biri tetiklendiğinde çekirdek `Stopping` durumuna geçer ve kapatma
koordinatörünü çalıştırır (bkz. [Kapatma](./shutdown.md)).

## Kullanışlı varyantlar {#useful-variants}

### `createAndStartApp` — her iki çağrıyı birlikte istediğinizde {#createandstartapp--when-you-want-both-calls-together}

```typescript
import { createAndStartApp } from '@omnitron-dev/titan';

const app = await createAndStartApp({
  name:    'my-app',
  version: '1.0.0',
  modules: [new AppModule()], // IModule instances; for @Module classes/dynamic modules use Application.create({ modules: [AppModule] })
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

Bu işlev `createApp(...)` çağrısını yapar, listedeki her `IModule` örneğini
`app.use()` ile kaydeder ve ardından `app.start()` sonucunu bekler. Buraya
sınıf yapıcılarını değil, örneklendirilmiş `IModule` nesnelerini geçirin;
`@Module` ile dekore edilmiş sınıflar veya dinamik modüller (`forRoot()`) için
`Application.create({ modules: [AppModule] })` ve ardından `await app.start()`
kullanın. Elinizde `IModule` örnekleri olduğunda ve ara `Created` durumuna
ihtiyaç duymadığınızda `createAndStartApp` kullanın.

### `titan()` — en basit giriş noktası {#titan--the-simplest-entry-point}

`@omnitron-dev/titan/application` içindeki Basit API
(`@omnitron-dev/titan/application` modülünün varsayılan dışa aktarımı;
`@omnitron-dev/titan` paket kökünün varsayılan dışa aktarımı yoktur) her şeyi
sarmalar:

```typescript
import titan from '@omnitron-dev/titan/application';

// Either a module…
const app = await titan(AppModule);

// …or shortcut options (normalizes port/redis/db and starts with modules: [] and autoDiscovery: true):
const appFromConfig = await titan({ port: 3000, redis: 'localhost:6379' });
```

Akıllı varsayılanlar: geliştirmede okunaklı günlükleme (pretty logging),
üretimde JSON, zarif kapatma (graceful shutdown) etkin, tarama yolları
ayarlı. Prototipler ve küçük uygulamalar için kullanın; üretim yığınları için
yapılandırmanın görünür olması adına `Application.create` yöntemini açıkça
kullanın.

## Önyükleme tanılaması {#bootstrap-diagnostics}

Yapılandırılmış günlükte her aşamayı görmek için `debug: true` veya
`logging: { level: 'debug' }` ayarlayın. Yaşam döngüsü sıralamasını izlemek
için `phase` ve `provider` alanlarına bakın.

## Kaçınılması gereken pratikler {#anti-patterns}

- **`start` yöntemini iki kez çağırmak.** `app.state === 'started'` olduktan
  sonra ikinci bir `app.start()` çağrısı `Conflict` (`409` —
  `'Application is already started or starting'`) hatası fırlatır; yalnızca
  uygulama hâlâ `Starting` durumundayken yapılan eşzamanlı çağrılar devam eden
  başlatma sözü (promise) üzerinde birleştirilir.
- **Yapıcılardan (constructors) günlük yazmak.** Yapıcılar, `LoggerModule`
  tam olarak başlamadan önce konteyner çözümlemesi sırasında çalışır. Bunun
  yerine `onInit` veya `onStart` kullanın.
- **Yapıcılarda bağlantı açmak.** Yapıcılar hafif olmalıdır. Maliyetli
  kaynakları `onStart` içinde açın.
- **`start` hatalarını yakalayıp devam etmek.** Başarısız bir `start`,
  uygulamayı `Failed` durumunda bırakır. Hatayı yeniden fırlatın ve süreci
  denetleyicinin (supervisor) yeniden başlatmasına izin verin.

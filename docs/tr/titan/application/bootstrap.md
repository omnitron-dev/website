---
sidebar_position: 1
id: "tr/titan/application/bootstrap"
slug: "/tr/docs/titan/application/bootstrap"
title: "Önyükleme"
description: "Application.create + start sürecinin gerçekte nasıl çalıştığı."
locale: "tr"
canonicalId: "titan/application/bootstrap"
canonicalSha256: "03a8dc7481c1acf4"
---

# Önyükleme {#bootstrap}

Önyükleme, "elimde bir sınıf var" noktası ile "çalışan bir servisim var" noktası arasındaki köprüdür. Bu sırayla üç adımdan oluşur.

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
> `@omnitron-dev/titan/application`, yapıcı (`new Application(options)`)
> üzerinde aynı ince senkron `createApp` sarmalayıcısını dışa aktarır.
> Ana modülü veya çekirdek modülleri kaydetmez ya da otomatik keşif
> çalıştırmaz — bunlar asenkron `Application.create` fabrikasının içinde
> (veya `start()` sırasında tembel olarak) gerçekleşir. Tüm bağlantıları
> en baştan kurmak istediğinizde `Application.create({ modules: [...] })` kullanın.

`create` içinde gerçekleşenler:

1. **Application örneği** — `new Application(options)`, örneği kendi
   konteyneri, yaşam döngüsü durum makinesi, modül kayıt defteri ve
   kapatma koordinatörü ile oluşturur.
2. **Ana modül kaydı** — ilk argüman olarak bir modül sınıfı verdiyseniz
   kaydedilir.
3. **Çekirdek servisler** — `disableCoreModules: true` belirtilmediği sürece
   `ConfigModule`, `LoggerModule` **ve** tekil (singleton) bir `Netron` örneği
   (`NETRON_TOKEN`, `config.netron` üzerinden yapılandırılır) kaydedilir.
4. **Otomatik keşif** — `autoDiscovery: true` veya `scanPaths` ayarlanmışsa
   modüller dosya sisteminden keşfedilir (varsayılan olarak kapalıdır).
5. **Ek modüller** — `options.modules` içindekiler sıradaki adımda kaydedilir;
   `options.imports` içindekiler ise token ile içe aktarılır.
6. **Kök düzeyinde sağlayıcılar** — `options.providers` ayarlanmışsa
   her `[token, providerDef]` demeti doğrudan konteynere kaydedilir
   (`{ override: true }` olmadan; dolayısıyla mevcut bir modül token'ı ile
   çakışması `DuplicateRegistrationError` hatası fırlatır).
7. **Erken tekil başlatma (eager singleton init)** — `container.eagerlyInitialize()`
   çalışır ve erken tekilleri çözümler (`@PostConstruct` / `onInit()` kancalarını
   tam burada çalıştırır — erken bir sağlayıcının `onInit()` metodu hata
   fırlatırsa `app.start()` aşamasına ulaşılmadan `Application.create()`
   doğrudan reddedilir).

`create` döndükten sonra konteyner bağlanmış ve erken sağlayıcılar
başlatılmış olur; modül `onStart` kancaları ise henüz tetiklenmemiştir.
Durum `Created` olur.

## Adım 2 — `app.start()` {#step-2--appstart}

```typescript
await app.start();
```

Sırasıyla gerçekleşenler:

1. **Durum geçişi** — `Created → Starting`. Yaşam döngüsü durum makinesi
   kontrolü devralır.
2. **`onInit` aşaması (sağlayıcılar)** — `OnInit` arayüzünü uygulayan (veya
   `@PostConstruct` metoduna sahip) her sağlayıcı **bağımlılık sırasına** göre çalışır.
3. **`onStart` aşaması (modüller ve uygulama kancaları)** — `onStart(app)`
   metodunu uygulayan kayıtlı her `@Module` sınıfı modül bağımlılık sırasına
   göre çalışır; ardından `app.onStart()` geri çağrıları (callback) çalıştırılır.
   (Nexus DI, bireysel `@Injectable()` / `@Service()` sağlayıcılarında
   `onStart()` çağırmaz — bkz. [Yaşam Döngüsü](./lifecycle.md).)
4. **Durum geçişi** — `Starting → Started`.

`start` çözümlendikten sonra sağlayıcılar `onInit` ve modüller `onStart`
kancalarını çalıştırmış olur. Uygulama **yayındadır**.

> **Uygulama notu.** Yukarıdaki aşamalar çerçevenin garanti ettiği *sözleşmedir*;
> `_doStart` içindeki çağrı sırasının birebir 1:1 karşılığı değildir. Pratikte
> Nexus konteyneri, sağlayıcı `onInit` / `@PostConstruct` kancalarının çoğunu
> `Application.create` içinde çalışan erken tekil başlatma sırasında (ve
> `start` sonunda yapılan son bir `container.initialize()` taramasında)
> tetiklerken modül `onStart` kancaları `start` sırasında çalışır.
> Güvenebileceğiniz garanti şudur: bir sağlayıcının `onInit` aşaması kendi
> `onStart` aşamasından önce tamamlanır ve her ikisi de bağımlılık sırasına
> uyar. İlişkisiz sağlayıcıların aşamalarının mutlak zamanlama bakımından
> iç içe geçme sırasına bağlı kalmayın.

Herhangi bir aşamadaki hata başlatmayı durdurur, `onStart` aşamasına ulaşmış
modülleri `onStop` aracılığıyla (ters sırada) geri alır, konteyneri elden
çıkarır (dispose), `Failed` durumuna geçer ve özgün hata ile reddedilir.

## Adım 3 — çalışma {#step-3--running}

`start` ile `stop` arasında uygulamanın kendisi neredeyse hiçbir şey
yapmaz. Çekirdek (kernel) aşağıdakileri dinleyerek bekler:

- Bir `stop()` çağrısı.
- Bağlı bir işletim sistemi sinyali (`SIGTERM`, `SIGINT`, `SIGHUP`).
- Yakalanmamış bir istisna (uncaught exception) veya işlenmemiş bir ret
  (unhandled rejection) (yapılandırılabilir).

Bunlardan biri tetiklendiğinde çekirdek `Stopping` durumuna geçer ve
kapatma koordinatörünü çalıştırır (bkz. [Kapatma](./shutdown.md)).

## Kullanışlı varyantlar {#useful-variants}

### `createAndStartApp` — her iki çağrıyı birlikte istediğinizde {#createandstartapp--when-you-want-both-calls-together}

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

Bu işlev `createApp(...)` çağrısını yapar, listedeki tüm modülleri
`app.use()` ile kaydeder ve ardından `app.start()` çağrısını bekler.
Ara `Created` durumuna ihtiyacınız olmadığında kullanın.

### `titan()` — en basit giriş noktası {#titan--the-simplest-entry-point}

`@omnitron-dev/titan/application` içindeki Basit API (`@omnitron-dev/titan/application`
alt yolunun varsayılan dışa aktarımıdır; `@omnitron-dev/titan` paket kökünün
varsayılan dışa aktarımı yoktur) her şeyi sarmalar:

```typescript
import titan from '@omnitron-dev/titan/application';

// Either a module…
const app = await titan(AppModule);

// …or a bare config, which builds the module for you:
const appFromConfig = await titan({ port: 3000, redis: 'localhost:6379' });
```

Akıllı varsayılanlar: geliştirmede okunaklı (pretty) günlükleme, üretimde
JSON, zarif kapatma (graceful shutdown) etkin, tarama yolları ayarlı.
Prototipler ve küçük uygulamalar için kullanın; üretim yığınları
için yapılandırmanın görünür olması adına `Application.create` yöntemini
açıkça kullanın.

## Önyükleme tanılaması {#bootstrap-diagnostics}

Yapılandırılmış günlükte (structured log) her aşamayı görmek için
`debug: true` veya `logging: { level: 'debug' }` ayarlayın. Yaşam döngüsü
sıralamasını izlemek için `phase` ve `provider` alanlarına bakın.

## Kaçınılması gereken kalıplar {#anti-patterns}

- **`start` metodunu iki kez çağırmak.** `app.state === 'started'`
  olduğunda ikinci bir `app.start()` çağrısı `Conflict` (`409` —
  `'Application is already started or starting'`) hatası fırlatır;
  yalnızca uygulama hâlâ `Starting` durumundayken yapılan eşzamanlı
  çağrılar devam eden başlatma vaadinde (promise) birleştirilir.
- **Yapıcılardan (constructor) günlük kaydı yazmak.** Yapıcılar,
  `LoggerModule` tam olarak başlamadan önce konteyner çözümlemesi
  sırasında çalışır. Bunun yerine `onInit` veya `onStart` kullanın.
- **Yapıcılarda bağlantı açmak.** Yapıcılar hafif olmalıdır. Maliyetli
  kaynakları `onStart` içinde açın.
- **`start` hatalarını yakalayıp devam etmek.** Başarısız bir `start`
  uygulamayı `Failed` durumunda bırakır. Hatayı yeniden fırlatın ve
  süreci denetleyicinin (supervisor) yeniden başlatmasına izin verin.

---
sidebar_position: 3
id: "tr/titan/concepts/mental-model"
slug: "/tr/docs/titan/concepts/mental-model"
title: "Zihinsel Model"
description: "Çalışan bir Titan uygulamasını üç bakış açısından anlayın: Netron iletişim sözleşmesi, DI servis iç yapısı ve modül yaşam döngüsü."
locale: "tr"
canonicalId: "titan/concepts/mental-model"
canonicalSha256: "b5bc956ca8a9eacc"
---

# Zihinsel Model {#mental-model}

Çalışan bir Titan uygulamasının üç bakış açısından görünümü:

## Bakış Açısı 1 — Sürecin dışından {#viewpoint-1--from-outside-the-process}

Ağ üzerinden bakıldığında bir Titan servisi, **sürümlenmiş bir tanımlayıcının arkasındaki adlandırılmış metotlar kümesidir**. Tanımlayıcı `name@semver` biçimindedir, metotlar `@Public` ile işaretlenmiş olanlardır ve iletişim formatı Netron'dur — aktarım katmanınızı (transport) kendiniz seçebilirsiniz.

```
http://localhost:3000  → service "users@1.0.0":
                          findById(id: string): Promise<User|null>
                          create(input: CreateInput): Promise<User>
                          remove(id: string): Promise<void>
```

Bir istemci servisi hangi DI container'ın örneklediğini, hangi modülün tanımladığını veya hangi yaşam döngüsü aşamasının çalıştığını umursamaz. Yalnızca iletişim sözleşmesini (wire contract) önemser. **İletişim sözleşmesi, TypeScript arayüzüdür.**

## Bakış Açısı 2 — Bir servis metodunun içinden {#viewpoint-2--from-inside-a-service-method}

Bir metot gövdesinin içinde servisiniz sıradan bir TypeScript sınıfıdır:

```typescript
import { Inject } from '@omnitron-dev/titan';
import { Contract, Public, Service } from '@omnitron-dev/titan/decorators';
import { LOGGER_TOKEN, type ILogger } from '@omnitron-dev/titan/module/logger';
import { contract } from '@omnitron-dev/titan/validation';

const OrdersContract = contract({ findById: { input: IdSchema } });

@Contract(OrdersContract)
@Service('orders@1.0.0')
export class OrdersService {
  constructor(
    private readonly db:    Database,                       // injected
    private readonly cache: CacheService,                   // injected
    @Inject(LOGGER_TOKEN) private readonly logger: ILogger, // injected
  ) {}

  @Public()
  async findById(id: string): Promise<Order> {
    this.logger.debug({ id }, 'findById');
    const cache = this.cache.getCache<Order>();
    const key = `order:${id}`;
    const cached = await cache.get(key);
    if (cached !== undefined) return cached;
    const order = await this.db.findOrder(id);
    await cache.set(key, order);
    return order;
  }
}
```

Metot gövdesinden *görünmeyen*, ancak gerçekte var olan davranışlar şunlardır:

- Container bu nesneyi tam olarak bir kez örnekler (varsayılan kapsam: Singleton) ve her çağrı için yeniden kullanır.
- `this.logger`, `LoggerModule` üzerinden gelir (ve `logger.child({ service: 'orders' })` veya `@Logger('orders')` ile kapsama alınabilir).
- `@Contract(OrdersContract)`, `@Service`'in üzerinde yer aldığı için Netron, metot gövdesi çalışmadan *önce* `id` argümanını `IdSchema` şemasına göre doğrular (uyumsuzluk durumunda `TitanError` `400 INVALID_ARGUMENT` fırlatır; `422 ValidationError` ile `@Validate` veya `output` doğrulaması için `ValidationMiddleware` ile sarmalayın).
- Giriş (ingress) ara katmanınıza `@omnitron-dev/titan/tracing` kurarsanız (`extractTraceparent` + `withTrace`), `currentTrace()` asenkron kapsam boyunca bağlı kalır (Netron'un `v0.4.51` sürümünde `traceparent` üstbilgilerini otomatik olarak yaymadığını unutmayın — giden üstbilgileri `formatTraceparent` üzerinden açıkça bağlayın).
- Hata iletişim (wire) davranışı aktarım katmanına bağlıdır:
  - `TitanError` (`NetronError`, `HttpError`, `ValidationError` gibi alt sınıflar dahil), tüm aktarım katmanlarında `code`, `httpStatus`, `message` ve `details` alanlarıyla bozulmadan taşınır.
  - **HTTP** üzerinden fırlatılan düz bir `Error` / `TypeError`, `toTitanError` içinden geçer ve `500 INTERNAL_ERROR` olarak döndürülür. **İkili aktarım katmanlarında (binary transports)** (WebSocket, TCP, Unix) ise msgpack serileştiricisi, standart `Error` alt sınıflarını ext `126` aracılığıyla kodlar; sınıf kimliğini ve mesajı korurken varsayılan olarak yığın izlerini (stack traces) temizler (bkz. [Serileştirme](../netron/serialization.md)).

  Bu durum, hata mesajına ne yazdığınız açısından önemlidir: ikili aktarım katmanlarında **mesaj karşı tarafa birebir iletilir**; bu nedenle `throw new Error(\`bad password for ${user}\`)` ifadesi bu dizeyi çağırana gönderir. Beklenen hatalar için istemciye yönelik bilinçli bir mesajla `TitanError` fırlatın ve hassas ayrıntıları ayrı olarak günlüğe (log) kaydedin.

Siz metodu bunlar yokmuş gibi yazarsınız; framework ise hepsini arka planda birbirine bağlar.

## Bakış Açısı 3 — Yaşam döngüsü perspektifinden {#viewpoint-3--from-the-lifecycles-perspective}

Yaşam döngüsü durum makinesi, uygulamayı **topolojik olarak sıralanmış bir sağlayıcılar (providers) kümesi** olarak görür:

```
Container has these providers:
  ConfigService     (no deps)
  LoggerService     (depends on: ConfigService)
  Database          (depends on: ConfigService, LoggerService)
  CacheService      (depends on: ConfigService)
  OrdersService     (depends on: Database, CacheService, LoggerService)
  PaymentsService   (depends on: Database, OrdersService, LoggerService)

Topological order for onInit:
  ConfigService → LoggerService → Database → CacheService → OrdersService → PaymentsService

Topological order for onDestroy (reverse):
  PaymentsService → OrdersService → CacheService → Database → LoggerService → ConfigService
```

Framework şunları garanti eder:

- Bir sağlayıcının `onInit` metodu, yalnızca tüm bağımlılıklarının `onInit` çağrıları çözümlendikten sonra çağrılır.
- Sağlayıcılar, kendilerine sahip olan modüller ters modül bağımlılık sırasıyla `onStop` / `onDestroy` çalıştırmadan önce sonlandırılır (`onDestroy` / `dispose` / `@PreDestroy`).
- Erken (eager) `onInit` sırasında oluşan bir hata `Application.create()` çağrısını reddeder; modül `onStart` aşamasındaki bir hata ise başlatılmış modülleri `onStop` ile geri alır ve container'ı elden çıkarır (dispose).
- `onStop` / `onDestroy` sırasındaki bir hata (zaman aşımı olmaksızın) günlüğe kaydedilir ve kalan modüller/sağlayıcılar için temizleme işlemi devam eder.

Bu, modern DI framework'lerinin (Spring, Guice, Dagger) sağladığı garantinin aynısıdır. Yaşam döngüsü durum uygulaması [kaynak deposunda](https://github.com/omnitron-dev/omni/blob/v0.4.51/packages/titan/src/application/_internal/lifecycle-state.ts) mevcuttur. Bu kaynak dosyası desteklenen bir paket içe aktarımı (import) değildir; herkese açık [uygulama ve yaşam döngüsü API'lerini](../../reference/api-index.mdx) kullanın.

## İçselleştirilmesi gereken üç ilke {#three-things-to-internalise}

### 1. Container, tüm dünyadır {#1-the-container-is-the-world}

"X nereden geliyor?" diye merak ettiğinizde yanıt her zaman şudur: "Container bunu bir modülde tanımlanmış bir sağlayıcıdan çözümledi." Global değişkenler yoktur. `Object` üzerinde saklanan veya bir `state.ts` dosyasından içe aktarılan singleton'lar yoktur. Kendinizi modül düzeyinde bir duruma (state) erişmeye çalışırken bulursanız, Titan'ın modelinin dışına çıkıyorsunuz demektir.

### 2. Metotlar yalnızca metottur {#2-methods-are-just-methods}

`@Public` bir metot, Netron'un ona yönlendirme (dispatch) yapabilmesi dışında özel (private) bir metottan farksızdır. Aynı sınıfın içinden `this.findById(...)` çağrısı yapabilirsiniz; bu normal bir metot çağrısıdır. Aynı süreçteki başka bir servisten `other.findById(...)` çağrısı yapabilirsiniz; bu da normal bir metot çağrısıdır. Netron yalnızca çağrı ağ üzerinden (wire) geçtiğinde devreye girer — ve Netron'un bu müdahalesi metot gövdesi için tamamen görünmezdir.

Titan servislerini test etmenin kolay olmasının nedeni budur: sınıfı sahte (mock) bağımlılıklarla örnekleyin ve metotları doğrudan çağırın. İletişim katmanının kendisini test etmediğiniz sürece bir "test istemcisine" ihtiyaç yoktur.

### 3. Framework aradan çekilir {#3-the-framework-gets-out-of-the-way}

Bir `Application` başladıktan sonra framework bir istek sırasında neredeyse hiçbir şey yapmaz. Netron bir paketin kodunu çözer, bir Map içinde servisi bulur, parametreleri doğrular, metodu çağırır ve sonucu kodlar. Her çağrıda container'a danışılmaz (servisler varsayılan olarak singleton'dır; örnekleri zaten bellektedir). Yaşam döngüsüne danışılmaz (`onStart` aşamasını tamamlamıştır ve `onStop` çağrısını beklemektedir).

Bir Node.js sürecinde bir TypeScript metodu çalıştırıyorsunuz. Framework her çağrıyı yorumlayan bir katman değil, etrafını saran bir iskeledir.

## Bunun performans açısından anlamı {#what-this-means-for-performance}

Bir Titan servisinin sıcak yolu (hot path) şöyledir:

1. Aktarım katmanı baytları alır.
2. msgpack baytları bir isteğe seri durumdan çıkarır (deserialise).
3. Servis tanımlayıcı araması (tek bir Map araması).
4. Parametre doğrulama (önceden derlenmiş Zod doğrulayıcı).
5. Metot çağrısı.
6. Sonuç serileştirme.
7. Aktarım katmanı baytları gönderir.

3–6. adımlar framework kodudur ve çağrı başına O(1) karmaşıklığındadır. DI container sıcak yolda değildir. Yaşam döngüsü sıcak yolda değildir. Olay veriyolu (event bus) sıcak yolda değildir.

Titan'ı yüksek iş hacmi (throughput) için optimize ederken aslında kendi metot gövdenizi, doğrulama şemalarınızı ve aktarım katmanı yapılandırmanızı optimize edersiniz. Framework'ün kendisi çalışma zamanında neredeyse görünmezdir.

Titan'ın container'ı oluşturma ve aktarım katmanlarını başlatma sırası için [uygulama başlatma](../application/bootstrap.md) bölümüne bakın.

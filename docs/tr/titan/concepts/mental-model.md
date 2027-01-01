---
sidebar_position: 3
id: "tr/titan/concepts/mental-model"
slug: "/tr/docs/titan/concepts/mental-model"
title: "Zihinsel Model"
description: "Çalışan bir Titan uygulamasını nasıl anlamalısınız."
locale: "tr"
canonicalId: "titan/concepts/mental-model"
canonicalSha256: "8017e2ef1b5f0742"
---

# Zihinsel Model {#mental-model}

Çalışan bir Titan uygulamasının üç farklı açıdan görünümü:

## Bakış Açısı 1 — Süreç dışından {#viewpoint-1--from-outside-the-process}

Ağ üzerinden bakıldığında bir Titan servisi, **sürümlenmiş bir tanımlayıcının arkasındaki adlandırılmış metotlar kümesidir**. Tanımlayıcı `name@semver`, metotlar `@Public` ile işaretlenmiş olanlar, aktarım biçimi ise Netron'dur — kullanacağınız aktarım katmanını kendiniz seçersiniz.

```
http://localhost:3000  → service "users@1.0.0":
                          findById(id: string): Promise<User|null>
                          create(input: CreateInput): Promise<User>
                          remove(id: string): Promise<void>
```

Bir istemci; servisi hangi DI konteynerinin örneklediğini, onu hangi modülün bildirdiğini veya hangi yaşam döngüsü aşamasının çalıştığını önemsemez. İstemci yalnızca kablo sözleşmesini (wire contract) önemser. **Kablo sözleşmesi, TypeScript arayüzünün kendisidir.**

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

Metot gövdesinden görünmeyen — ancak gerçek olan — şeyler ise şunlardır:

- Konteyner bu nesneyi tam olarak bir kez örnekler (varsayılan kapsam: Singleton) ve her çağrıda yeniden kullanır.
- `this.logger`, `LoggerModule` üzerinden gelir (ve `logger.child({ service: 'orders' })` ya da `@Logger('orders')` ile kapsama alınabilir).
- `@Contract(OrdersContract)` dekoratörü `@Service` üzerinde yer aldığı için Netron, metot gövdesi çalışmadan *önce* `id` argümanını `IdSchema` karşısında doğrular (uyuşmazlıkta `TitanError` `400 INVALID_ARGUMENT` fırlatır; `@Validate` veya `422 ValidationError` ile `output` doğrulaması için `ValidationMiddleware` ile sarmalayın).
- Giriş ara katmanınızda (ingress middleware) `@omnitron-dev/titan/tracing` kurarsanız (`extractTraceparent` + `withTrace`), `currentTrace()` async kapsam boyunca bağlı kalır (`v0.4.46` sürümünde Netron'un `traceparent` başlıklarını otomatik olarak iletmediğini unutmayın — giden başlıkları `formatTraceparent` ile açıkça bağlayın).
- Hatanın kablo üzerindeki davranışı aktarım katmanına bağlıdır:
  - Bir `TitanError` (`NetronError`, `HttpError`, `ValidationError` gibi alt sınıflar dahil), tüm aktarım katmanlarında `code`, `httpStatus`, `message` ve `details` alanlarıyla bozulmadan taşınır.
  - **HTTP** üzerinden fırlatılan düz bir `Error` / `TypeError`, `toTitanError` içinden geçer ve `500 INTERNAL_ERROR` olarak döndürülür. **İkili (binary) aktarım katmanlarında** (WebSocket, TCP, Unix) ise msgpack serileştiricisi standart `Error` alt sınıflarını ext `126` üzerinden kodlar; sınıf kimliğini ve mesajı korurken varsayılan olarak yığın izlerini (stack trace) temizler (bkz. [Serileştirme](../netron/serialization.md)).

  Bu durum bir mesaja ne yazdığınız açısından önemlidir: ikili aktarım katmanlarında **mesaj karşıya olduğu gibi geçer**, dolayısıyla `throw new Error(\`bad password for ${user}\`)` ifadesi o dizeyi çağırana gönderir. Beklenen hatalar için istemciye yönelik bilinçli bir mesaj içeren bir `TitanError` fırlatın ve hassas ayrıntıları ayrı olarak günlükleyin (loglayın).

Metodu sanki bunlar yokmuş gibi yazarsınız. Çatı bunları arka planda birbirine bağlar.

## Bakış Açısı 3 — Yaşam döngüsü perspektifinden {#viewpoint-3--from-the-lifecycles-perspective}

Yaşam döngüsü durum makinesi, uygulamayı **topolojik olarak sıralanmış bir sağlayıcı (provider) kümesi** olarak görür:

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

Çatı şunları garanti eder:

- Bir sağlayıcının `onInit` metodu, yalnızca tüm bağımlılıklarının `onInit` çağrıları çözümlendikten sonra çağrılır.
- Sağlayıcılar, sahip olan modülleri ters modül bağımlılığı sırasıyla `onStop` / `onDestroy` çalıştırmadan önce sonlandırılır (`onDestroy` / `dispose` / `@PreDestroy`).
- Erken (eager) `onInit` sırasındaki bir hata `Application.create()` çağrısını reddeder; modül `onStart` sırasındaki bir hata başlatılmış modülleri `onStop` ile geri alır ve konteyneri elden çıkarır (dispose eder).
- `onStop` / `onDestroy` sırasındaki bir hata (zaman aşımı olmadan) günlüklenir ve kalan modüller/sağlayıcılar için temizleme işlemi devam eder.

Bu, modern DI çatılarının (Spring, Guice, Dagger) sağladığı garantinin aynısıdır. Yaşam döngüsü durum implementasyonu [kaynak deposunda](https://github.com/omnitron-dev/omni/blob/v0.4.46/packages/titan/src/application/_internal/lifecycle-state.ts) mevcuttur. Bu kaynak dosya desteklenen bir paket içe aktarımı (import) değildir; genel [uygulama ve yaşam döngüsü API'lerini](../../reference/api-index.mdx) kullanın.

## Özümsenmesi gereken üç nokta {#three-things-to-internalise}

### 1. Dünyanın kendisi konteynerdir {#1-the-container-is-the-world}

"X nereden geliyor?" diye merak ettiğinizde yanıt her zaman "konteyner onu bir modülde bildirilen bir sağlayıcıdan çözümledi" olur. Her zaman. Global değişkenler yoktur. `Object` üzerinde saklanan veya bir `state.ts` dosyasından içe aktarılan singleton'lar yoktur. Kendinizi modül düzeyinde durum tutmaya yönelirken bulursanız, Titan'ın modelinin dışına çıkıyorsunuz demektir.

### 2. Metotlar sadece metottur {#2-methods-are-just-methods}

Bir `@Public` metot, Netron'un ona yönlendirme yapabilmesi dışında özel (private) bir metottan farksızdır. Aynı sınıfın içinden `this.findById(...)` çağırabilirsiniz; bu normal bir metot çağrısıdır. Aynı süreçteki başka bir servisten `other.findById(...)` çağırabilirsiniz; bu da normal bir metot çağrısıdır. Netron yalnızca çağrı kablo sınırını aştığında devreye girer — ve Netron'un bu dahil oluşu metot gövdesi için görünmezdir.

Titan servislerini test etmenin kolay olmasının nedeni budur: sınıfı sahte (mock) bağımlılıklarla örnekleyin ve metotları doğrudan çağırın. Kablo katmanının kendisini test etmediğiniz sürece hiçbir "test istemcisine" ihtiyaç yoktur.

### 3. Çatı aradan çekilir {#3-the-framework-gets-out-of-the-way}

Bir `Application` başladıktan sonra çatı bir istek sırasında neredeyse hiçbir şey yapmaz. Netron bir paketi çözer, bir eşlemden (map) servisi bulur, parametreleri doğrular, metodu çağırır ve sonucu kodlar. Her çağrıda konteynere danışılmaz (servisler varsayılan olarak singleton'dır; örnekleri zaten bellektedir). Yaşam döngüsüne danışılmaz (`onStart` aşamasını tamamlamıştır ve `onStop` beklemektedir).

Bir Node.js süreci üzerinde sıradan bir TypeScript metodu çalıştırıyorsunuz. Çatı, her çağrıda çalışan bir yorumlayıcı değil, etrafı saran iskeledir.

## Bunun performans açısından anlamı {#what-this-means-for-performance}

Bir Titan servisinin sıcak yolu (hot path) şudur:

1. Aktarım katmanı baytları alır.
2. msgpack bir isteğe geri serileştirir (deserialise).
3. Servis tanımlayıcısı aranır (tek bir Map araması).
4. Parametre doğrulaması yapılır (önceden derlenmiş Zod doğrulayıcısı).
5. Metot çağrılır.
6. Sonuç serileştirilir.
7. Aktarım katmanı baytları gönderir.

3–6 arası adımlar çatı kodudur. Bunlar çağrı başına O(1) maliyetindedir. DI konteyneri sıcak yolda değildir. Yaşam döngüsü sıcak yolda değildir. Olay veri yolu (event bus) sıcak yolda değildir.

Titan'ı yüksek iş hacmi (throughput) için eniyilediğinizde, aslında metot gövdenizi, doğrulama şemalarınızı ve aktarım katmanı yapılandırmanızı eniyilersiniz. Çatının kendisi çalışma zamanında neredeyse görünmezdir.

Titan'ın konteyneri hangi sırayla kurduğunu ve aktarım katmanlarını nasıl başlattığını görmek için [uygulama önyüklemesi](../application/bootstrap.md) sayfasına bakın.

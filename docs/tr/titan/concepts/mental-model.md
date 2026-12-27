---
sidebar_position: 3
id: "tr/titan/concepts/mental-model"
slug: "/tr/docs/titan/concepts/mental-model"
title: "Zihinsel Model"
description: "Çalışan bir Titan uygulamasını nasıl kavramalısınız."
locale: "tr"
canonicalId: "titan/concepts/mental-model"
canonicalSha256: "9e6be04ec635ceea"
---

# Zihinsel Model {#mental-model}

Çalışan bir Titan uygulamasının üç farklı bakış açısından görünümü:

## Bakış Açısı 1 — Sürecin dışından {#viewpoint-1--from-outside-the-process}

Ağ üzerinden bakıldığında bir Titan servisi, **sürümlenmiş bir tanımlayıcının arkasındaki adlandırılmış metotlar kümesidir**. Tanımlayıcı `name@semver` biçimindedir, metotlar `@Public` ile işaretlenmiş olanlardır ve aktarım biçimi Netron'dur — taşıma katmanını siz seçersiniz.

```
http://localhost:3000  → service "users@1.0.0":
                          findById(id: string): Promise<User|null>
                          create(input: CreateInput): Promise<User>
                          remove(id: string): Promise<void>
```

Bir istemci servisi hangi DI konteynerinin örneklediğini, hangi modülün bildirdiğini veya hangi yaşam döngüsü aşamasının çalıştığını umursamaz. Yalnızca aktarım sözleşmesini önemser. **Aktarım sözleşmesi TypeScript arayüzüdür.**

## Bakış Açısı 2 — Bir servis metodunun içinden {#viewpoint-2--from-inside-a-service-method}

Bir metot gövdesinin içinde servisiniz sıradan bir TypeScript sınıfıdır:

```typescript
@Service('orders@1.0.0')
export class OrdersService {
  constructor(
    private readonly db:    Database,    // injected
    private readonly cache: CacheService, // injected
    private readonly logger: Logger,     // injected
  ) {}

  @Public()
  @Validate({ input: IdSchema })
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

Metot gövdesinden *görünmeyen* — ancak gerçekte var olan — şeyler şunlardır:

- Konteyner bu nesneyi yalnızca bir kez örneklemiştir (varsayılan kapsam: Singleton) ve her çağrı için aynı örneği yeniden kullanır.
- `this.logger` servis adına bağlıdır; bu nedenle her günlük satırı otomatik olarak `service: 'orders'` alanını taşır.
- `id` parametresi, metot gövdesi çalışmadan *önce* `IdSchema` şemasına göre doğrulanmıştır.
- Mevcut asenkron kapsama bir izleme bağlamı (trace context) eklenmiştir; bu metottan diğer servislere yapılan çağrılar bu bağlamı iletir.
- Bu metodun fırlattığı her hata istemciye **kendi sınıfı olarak** ulaşır. Bir `TitanError` kendi `code`, `message` ve ayrıntılarıyla bir `TitanError` olarak; sıradan bir `Error` bir `Error` olarak, bir `TypeError` ise bir `TypeError` olarak iletilir — serileştirici standart hataları `TitanError` ile birlikte kaydeder, böylece sınıf kimliği ağ üzerinden geçerken korunur. Bir `NetronError` sınıfı veya `InternalError` sarmalayıcısı yoktur.

  Bu durum mesajın içine ne koyduğunuz açısından önemlidir: **mesaj olduğu gibi karşıya geçer**, yani `throw new Error(\`bad password for ${user}\`)` ifadesi o metni çağırana gönderir. Varsayılan olarak ayıklanan kısım yığın izleridir (bkz. [Serileştirme](../netron/serialization.md)); mesaj ayıklanmaz. İstemcinin görmesi gereken her şey için bilinçli bir mesajla `TitanError` fırlatın ve ayrıntıyı ayrıca günlüğe kaydedin.

Metodu sanki bunlar yokmuş gibi yazarsınız. Çatı bunları arka planda birbirine bağlar.

## Bakış Açısı 3 — Yaşam döngüsünün perspektifinden {#viewpoint-3--from-the-lifecycles-perspective}

Yaşam döngüsü durum makinesi, uygulamayı **topolojik olarak sıralanmış bir sağlayıcılar kümesi** olarak görür:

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

Topological order for onStop (reverse):
  PaymentsService → OrdersService → CacheService → Database → LoggerService → ConfigService
```

Çatı şunları garanti eder:

- Bir sağlayıcının `onInit` metodu yalnızca tüm bağımlılıklarının `onInit` metotları tamamlandıktan sonra çağrılır.
- Bir sağlayıcının `onStop` metodu herhangi bir bağımlılığının `onStop` metodundan önce çağrılır.
- `onInit` sırasındaki bir hata tüm başlatmayı iptal eder; kısmen başlatılmış sağlayıcıların `onStop` metotları temizlik aşamasında çağrılır.
- `onStop` sırasındaki bir hata kapatmayı iptal etmez; hata günlüğe kaydedilir ve bir sonraki sağlayıcının `onStop` metodu çalıştırılır.

Bu, modern DI çatılarının (Spring, Guice, Dagger) sunduğu garantinin aynısıdır. Yaşam döngüsü durumu uygulaması [kaynak deposunda](https://github.com/omnitron-dev/omni/blob/v0.4.40/packages/titan/src/application/_internal/lifecycle-state.ts) bulunabilir. Bu kaynak dosya desteklenen bir paket içe aktarımı değildir; herkese açık [uygulama ve yaşam döngüsü API'lerini](../../reference/api-index.mdx) kullanın.

## İçselleştirmeniz gereken üç temel ilke {#three-things-to-internalise}

### 1. Konteyner her şeydir {#1-the-container-is-the-world}

"X nereden geliyor?" diye merak ettiğinizde yanıt her zaman "konteyner onu bir modülde bildirilmiş bir sağlayıcıdan çözdü" şeklindedir. Her zaman. Global değişkenler yoktur. `Object` üzerinde saklanan veya bir `state.ts` dosyasından içe aktarılan singleton'lar yoktur. Kendinizi modül düzeyinde durum (state) kullanmaya çalışırken bulursanız, Titan'ın modelinin dışına çıkıyorsunuz demektir.

### 2. Metotlar yalnızca metottur {#2-methods-are-just-methods}

Bir `@Public` metot, Netron'un ona yönlendirme yapabilmesi dışında özel (private) bir metottan farksızdır. Aynı sınıfın içinden `this.findById(...)` çağrısı yapabilirsiniz; bu normal bir metot çağrısıdır. Aynı süreçteki başka bir servisten `other.findById(...)` çağrısı yapabilirsiniz; bu da normal bir metot çağrısıdır. Netron yalnızca çağrı ağ üzerinden geçtiğinde devreye girer — ve Netron'un müdahalesi metot gövdesi için görünmezdir.

Titan servislerini test etmenin kolay olmasının nedeni budur: sınıfı sahte (mock) bağımlılıklarla örnekleyin ve metotları doğrudan çağırın. Aktarım katmanının kendisini test etmediğiniz sürece bir "test istemcisine" gerek yoktur.

### 3. Çatı aradan çekilir {#3-the-framework-gets-out-of-the-way}

Bir `Application` başlatıldıktan sonra çatı bir istek sırasında neredeyse hiçbir şey yapmaz. Netron paketi çözer, bir eşlemde (map) servisi bulur, parametreleri doğrular, metodu çağırır ve sonucu kodlar. Her çağrıda konteynere danışılmaz (servisler varsayılan olarak singleton'dır; örnekleri zaten bellektedir). Yaşam döngüsüne danışılmaz (`onStart` aşamasını tamamlamıştır ve `onStop` çağrısını beklemektedir).

Bir Node.js sürecinde bir TypeScript metodu çalıştırıyorsunuz. Çatı çevredeki iskeledir, her çağrıda çalışan bir yorumlayıcı değil.

## Bunun performans açısından anlamı {#what-this-means-for-performance}

Bir Titan servisinin sıcak yolu (hot path) şöyledir:

1. Taşıma katmanı baytları alır.
2. msgpack bunları bir isteğe seri durumdan çıkarır.
3. Servis tanımlayıcısı aranır (tek bir Map araması).
4. Parametre doğrulaması yapılır (önceden derlenmiş Zod doğrulayıcı).
5. Metot çağrılır.
6. Sonuç serileştirilir.
7. Taşıma katmanı baytları gönderir.

3–6. adımlar çatı kodudur. Çağrı başına O(1) karmaşıklığındadırlar. DI konteyneri sıcak yolda değildir. Yaşam döngüsü sıcak yolda değildir. Olay veriyolu sıcak yolda değildir.

Titan'ı işlem hacmi (throughput) için optimize ederken aslında metot gövdenizi, doğrulama şemalarınızı ve taşıma yapılandırmanızı optimize edersiniz. Çatının kendisi çalışma zamanında neredeyse görünmezdir.

Titan'ın konteyneri oluşturma ve taşıma katmanlarını başlatma sırası için [uygulama başlatma](../application/bootstrap.md) bölümüne bakın.

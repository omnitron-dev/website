---
sidebar_position: 1
id: "tr/titan/best-practices/structuring-services"
slug: "/tr/docs/titan/best-practices/structuring-services"
title: "Servisleri Yapılandırma"
description: "Kod tabanı büyüdükçe servislerin nasıl boyutlandırılacağı, düzenleneceği ve bir araya getirileceği."
locale: "tr"
canonicalId: "titan/best-practices/structuring-services"
canonicalSha256: "c179097a238554be"
---

# Servisleri Yapılandırma {#structuring-services}

Servis davranış birimidir. Modül ise birleşim birimidir. Boyutları doğru ayarlarsanız kod tabanı ölçeklenir; yanlış ayarlarsanız ölçeklenmez.

## Servisi sınırlı bağlamına göre boyutlandırın {#size-a-service-by-its-bounded-context}

Bir servis tek bir *sınırlı bağlama* (bounded context) — yani iş anlamı bakımından tutarlı tek bir alana — karşılık gelmelidir. Tek bir veritabanı tablosuna, tek bir HTTP uç noktasına ya da tek bir ekrana değil; bir sınırlı bağlama.

| Kötü boyutlandırma | Daha iyisi |
| ------------------------------------------- | --------------------------------- |
| `UsersTableService` (tek bir tablo) | `UsersService` (kullanıcı kavramı) |
| `LoginEndpointService` (tek bir rota) | `AuthService` (genel olarak kimlik doğrulama) |
| `OrderListPageService` (tek bir ekran) | `OrdersService` (genel olarak siparişler) |

Çok küçük bir servis kod tabanını koordinasyon amaçlı basmakalıp kodlara boğar. Çok büyük bir servis ise test etmesi ve yeniden düzenlemesi zor bir hale gelir.

Genel kural: 5–15 `@Public` metot sağlıklıdır. 20'yi geçtiğinde bölmeye başlayın.

## Uygulamalar arası çağrılar {#calls-across-applications}

Tek bir süreç içinde servisi enjekte edin. Titan uygulamaları arasında ise sürümlendirilmiş bir Netron servisi dışa açın ve tipli arayüzünü Netron istemcisi üzerinden çağırın. Servis metoduna yetkilendirme politikasını bir kez tanımlayın. Servis; tarayıcı, CLI ve servis çağırıcıları için aynı politikayı değerlendirir. Her çağırıcının kimliği doğrulanmış kimliğine göre erişim izni verin.

Bağlantıya uygun bir Netron aktarımı (transport) kullanın. Örneğin bir tarayıcı, istekler için HTTP, abonelikler için WebSocket kullanabilir. Netron bu bağlantılardaki el sıkışma, metot çağırma ve olay çerçeveleme işlemlerini yönetir. Kendi iletişim protokolüne sahip bir sağlayıcıyı entegre ederken bu istemciyi sağlayıcı bağdaştırıcısında tutun ve uygulama işlemini Netron üzerinden sunun. [Netron aktarımları](../netron/transports.md)

## Servisleri modüllerde katmana göre değil, alanlara göre gruplayın {#group-services-into-modules-by-domain-not-by-layer}

**Yanlış** — katmana göre:

```
@Module({ providers: [UsersController, OrdersController, BillingController] })
class ControllersModule {}

@Module({ providers: [UsersRepository, OrdersRepository, BillingRepository] })
class RepositoriesModule {}
```

"controllers modülü" ortak hiçbir şeye sahip değildir; yalnızca aynı katman adını paylaştıkları için birbiriyle ilgisiz özellikleri bir araya toplar.

**Doğru** — alana göre:

```
@Module({ providers: [UsersService, UsersRepository] })
class UsersModule {}

@Module({ providers: [OrdersService, OrdersRepository] })
class OrdersModule {}
```

Artık `UsersModule` kendi içinde bütündür. Onu yeniden düzenlemek ilgisiz kodlara dokunmaz.

## `@Public` metotları küçük tutun {#keep-public-methods-small}

Bir `@Public` metot bir iletişim sözleşmesidir (wire contract). Şunları yapmalıdır:

- Tipli girdi almak (sınırda doğrulanmış olarak).
- Asıl işi özel (private) yardımcılara devretmek.
- Tipli bir çıktı döndürmek.

Mantığın büyük kısmı özel metotlarda veya enjekte edilen yardımcılarda (repository'ler, doğrulayıcılar, hesaplayıcılar) yer almalıdır. `@Public` metot bir kabuktur.

```typescript
@Public()
@Validate({ input: CreateOrderSchema })
async create(input: CreateOrder): Promise<Order> {
  await this.validateOwnership(input.userId, input.cartId);
  const order = await this.repo.create(input);
  await this.events.emit('order.created', { orderId: order.id });
  return order;
}

private async validateOwnership(userId: string, cartId: string) { /* … */ }
```

`@Public` metodunu okumak, okuyucuya iletişim sözleşmesini ve üst düzey akışı verir. Ayrıntıları yardımcılar doldurur.

## Mümkün olduğunda aynı süreç içinde servisten servise çağrılardan kaçının {#avoid-service-to-service-calls-in-the-same-process-when-you-can}

Aynı süreçteki iki servis DI aracılığıyla birbirini doğrudan çağırabilir. Bu sorun değildir; ancak sıkı bağımlılığı gizleyebilir. Tercih edilecek iki kalıp:

- **Paylaşılan repository.** Hem `UsersService` hem de `OrdersService` kullanıcıları sorgulamaya ihtiyaç duyuyorsa, ikisi de `UsersRepository` enjekte eder. `UsersService`'in kendisine ihtiyaçları yoktur.
- **Alan olayları (Domain events).** `OrdersService` bir kullanıcı değişikliğine tepki vermeliyse, doğrudan `UsersService`'i çağırmak yerine `user.updated` olayına abone olun.

Bunlar doğrudan servisten servise bağımlılıkları azaltır ve ileride ayrı süreçlere bölmeyi kolaylaştırır.

## Modüle özel sağlayıcıları cömertçe kullanın {#use-module-private-providers-liberally}

`providers` içinde yer alıp `exports` içinde yer almayan bir sağlayıcı diğer modüller için görünmezdir. Bunu şunlar için kullanın:

- Dahili repository'ler (`UsersRepository`).
- Doğrulayıcılar (`UsersValidator`).
- Eşleyiciler (`UsersDtoMapper`).
- Herkese açık API'nin kullandığı ancak başka kimsenin ihtiyaç duymadığı yardımcılar.

Daha küçük dışa aktarım yüzeyleri daha az bağımlılık anlamına gelir.

## "Servis servisten türer" kalıbından kaçının {#avoid-the-service-sub-classes-service-pattern}

```typescript
class BaseService { /* shared methods */ }

@Service('users@1.0.0')
class UsersService extends BaseService { /* … */ }

@Service('orders@1.0.0')
class OrdersService extends BaseService { /* … */ }
```

İki sorun:

- **Gizli bağımlılık.** `BaseService` içindeki bir değişiklik her alt sınıfı etkiler.
- **DI karmaşası.** `BaseService` içine ne enjekte edilir? Her alt sınıf için aynı şey mi yoksa farklı şeyler mi?

Bileşimi (composition) tercih edin: paylaşılan mantığı bir yardımcı servise çıkarın ve onu enjekte edin.

```typescript
@Injectable()
class CommonHelper { /* shared methods */ }

@Service('users@1.0.0')
class UsersService {
  constructor(private readonly common: CommonHelper) {}
}
```

## Anti-kalıplar {#anti-patterns}

- **Tanrı servisler (God services).** Her alanı kapsayan 30 metotlu tek bir `AppService`. Her zaman bölünebilir.
- **Anemik servisler (Anemic services).** İşi tek bir repository çağrısına devreden tek metotlu servis. Satır içine alın (inline); servis hiçbir değer katmaz.
- **`@Public` metotlarda doğrudan veritabanı erişimi.** İletişim sözleşmesini şemaya sıkı sıkıya bağlar. İnce de olsa bir repository kullanın.
- **Singleton servislerde durum (state) tutma.** Örnek durumu (instance state) her çağrı arasında paylaşılır. Ya `Request` kapsamlı bir servise taşıyın ya da veritabanında saklayın.

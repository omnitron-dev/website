---
sidebar_position: 1
id: "tr/titan/netron/services"
slug: "/tr/docs/titan/netron/services"
title: "Servisler"
description: "@Service, @Public, servis tanımlayıcıları ve eşler."
locale: "tr"
canonicalId: "titan/netron/services"
canonicalSha256: "7f4d298b51d69b57"
---

# Servisler {#services}

Bir Netron servisi, çatı tarafından ağ üzerinde adlandırılmış ve sürümlenmiş
bir tanımlayıcıya bağlanan bir TypeScript sınıfıdır.

## `@Service('name@version')` {#servicenameversion}

```typescript
@Service('users@1.0.0')
class UsersService {
  // …
}
```

Tanımlayıcı `name@semver` biçimindedir. Bu iki parça birlikte servisin
*genel kimliğini* oluşturur; istemciler `queryInterface` çağrısında bu kimliği kullanır.

Sürüm bilgisi bir uygulama ayrıntısı değil, doğrudan kimliğin bir parçasıdır.
`users@1.0.0` ve `users@2.0.0`, aynı uygulamada bir arada bulunabilen, farklı
metot imzaları sunabilen ve istemcilerin birine veya diğerine sabitlenerek
çağırabildiği **ayrı servislerdir**.

```typescript
@Service('users@1.0.0')
class UsersServiceV1 { /* legacy */ }

@Service('users@2.0.0')
class UsersServiceV2 { /* new */ }

// Both classes registered; both reachable.
@Module({ providers: [UsersServiceV1, UsersServiceV2] })
class AppModule {}
```

API sürümlemesi yapmanın standart yolu budur. İstemciler yazıldıkları
sürüme sabitlenir; sunucular ise istemciler geçiş yapana kadar birden fazla
sürümü yan yana çalıştırabilir.

## `@Public()` — açık izinli dışa aktarım {#public--opt-in-exposure}

Metotlar varsayılan olarak yalnızca süreç içinde özeldir. `@Public()`, bir metodu
RPC ile çağrılabilir olarak işaretler.

```typescript
@Service('users@1.0.0')
class UsersService {
  @Public()
  async findById(id: string): Promise<User | null> { /* exposed */ }

  @Public()
  async create(input: CreateInput): Promise<User> { /* exposed */ }

  private async hash(password: string) { /* internal — not callable */ }
}
```

Bu *bilinçli* bir kontrol noktasıdır. Pek çok çatı tüm genel (public) metotları
otomatik olarak dışa açar; Netron ise bunu yapmaz. Bunun nedeni şudur: süreç
içinde sorunsuz görünen metotlar (yalnızca dahili işlemler, doğrulamayı atlayan
yardımcı metotlar, kullanımdan kaldırılmış yollar) dışa açıldığında tehlikeli
olabilir. `@Public()`, her metot için açık bir karar verilmesini gerektirir.

## Servis tanımlayıcıları {#service-descriptors}

Bir `@Service` sınıfını kaydettiğinizde Netron, `reflect-metadata` tasarım
tiplerinden oluşturulan bir *servis üst verisi* (metadata) kaydı çıkarır:

```typescript
{
  name:    'users',
  version: '1.0.0',
  methods: {
    findById: {
      type:      'Promise',                 // design:returntype name
      arguments: [{ index: 0, type: 'String' }],
    },
    create: { /* … */ },
  },
  properties: { /* @Public properties, if any */ },
}
```

(Yansıma tam şemaları değil, çalışma zamanı *tip adlarını* kaydeder — örneğin
`Promise`, `String`, `Object`. Genel (generic) tip argümanları silinir.)

`queryInterface<T>()` çağrısının çözümleme yaptığı veri bu üst veridir.
Genel `<T>` parametresi istemci tarafında sağlanan TypeScript arayüzünüzdür;
ağ üzerinden taşınan ise yukarıdaki üst veridir.

Tanımlayıcı üst verisi `@Service` dekoratörü tarafından (`reflect-metadata`
aracılığıyla) sınıfa işlenir ve servis dışa açıldığında geri okunur. Yerel eşe
çalışan `Netron` örneği üzerinden erişilebilir:

```typescript
const peer = app.netron?.getLocalPeer();   // app.netron may be undefined before start()
const names = peer?.getServiceNames();      // qualified names of exposed services
```

Omnitron konsolu da aynı üst veriyi operatör servisi üzerinden sunar.

## Servis sürümü seçimi {#selecting-a-service-version}

HTTP ve kalıcı Netron aktarımları adları birebir aynı şekilde çözümler.
Çağrıyı yapan taraf `orders` istediğinde, `orders` gibi tam ve sürümsüz bir
yayın, `orders@2.0.0` sürümüne göre önceliklidir. Sürümsüz bir yayın yoksa,
sürüm belirtilmemiş bir istek en yüksek geçerli anlamsal sürümü (semver) seçer.
`orders@1.0.0` için yapılan açık bir istek ise tam olarak o yayını gerektirir;
asla başka bir sürüme geri düşmez. Kayıt sırası bu kararı değiştirmez.
Bir yayının kaldırılması diğer sürümleri erişilebilir bırakır. Bir uygulama
belirli bir ağ sözleşmesine bağımlı olduğunda sürümleri açıkça belirtin.

## Eşler {#peers}

Netron'un çalışma zamanı modelinde iki eş (peer) türü vardır:

- **`LocalPeer`** — mevcut süreci temsil eder. Kayıtlı servisler kümesinin
  sahibidir. Her `Application` için bir tane bulunur.
- **`RemotePeer`** — başka bir sürece açılan vekildir (proxy). Vekil üzerindeki
  çağrılar RPC paketleri olarak serileştirilip iletilir.

Uygulamanın `LocalPeer` nesnesine `app.netron?.getLocalPeer()` üzerinden
erişilebilir. Bununla doğrudan nadiren etkileşime girersiniz; çatı, servisleri
onun adına birbirine bağlar.

`RemotePeer` ise istemci tarafındaki görünümdür. `netron.connect(address)`
çağrısı bir `RemotePeer` döndürür; tipli vekili bunun
`queryInterface<T>('name@version')` metoduyla alırsınız.

## Yerel ve uzak çağrılar — aynı kod {#local-vs-remote-calls--the-same-code}

Aynı süreç içindeki bir servis, hiçbir RPC devreye girmeden normal bir metot
gibi çağrılabilir:

```typescript
@Service('orders@1.0.0')
class OrdersService {
  constructor(private readonly users: UsersService) {}

  @Public()
  async create(userId: string, items: Item[]) {
    const user = await this.users.findById(userId);   // direct method call
    if (!user) throw Errors.notFound('user', userId);
    // …
  }
}
```

Çatı, `users` servisinin yerel bir sağlayıcı olduğunu algılar ve çağrıları
doğrudan yönlendirir. Serileştirme, aktarım veya ara katman (middleware) yoktur.
Aynı kod süreç dışından çağrıldığında ise ağ üzerinden geçer.

Bu da **servisleri nereden çağrılacaklarından bağımsız olarak aynı şekilde
yazacağınız** anlamına gelir. Ağ ile yerel çağrı arasındaki optimizasyon görünmezdir.

## Sınıf başına birden fazla servis? Hayır. {#multiple-services-per-class-no}

Bir sınıf = bir servis = bir tanımlayıcı. Bir sınıfta farklı servislere ait
metotlar varsa sınıfı ikiye bölün.

Bu bilinçli bir tercihtir. İlgisiz metotları tek bir serviste toplamak, ağ
üzerindeki sözleşmenin bütünlüğünü zedeler ve sürüm yönetimini karmaşıklaştırır.

## Servis düzeyinde dekoratörler {#service-level-decorators}

Metot düzeyindeki dekoratörlere ek olarak `@Auth` dekoratörünü **sınıf**
düzeyinde de uygulayabilirsiniz; bu durumda sınıftaki her `@Public` metodu
kapsar:

```typescript
import { Service, Public, Auth } from '@omnitron-dev/titan/decorators';

@Service('orders@1.0.0')
@Auth({ scopes: ['orders:read'] })                    // class-level auth
class OrdersService {
  @Public() async list() { /* … */ }
  @Public() async get(id: string) { /* … */ }
  @Public()
  @Auth({ scopes: ['orders:write'] })                 // override for this method
  async create(input: CreateInput) { /* … */ }
}
```

Metot düzeyindeki `@Auth`, o metot için sınıf düzeyindeki yapılandırmayı
**geçersiz kılar** (daha ince ayarlı kontrol için `AuthConfig` üzerindeki
`inherit` / `override` bayraklarını kullanın). Tek bir metotta anonim erişime
izin vermek için `@Auth({ allowAnonymous: true })` bildirin.

> Sınıf düzeyinde bu şekilde birleşen tek dekoratör `@Auth` dekoratörüdür.
> `@RateLimit`, `@Cache` ve `@Public` dekoratörünün diğer seçenekleri yalnızca
> metot düzeyindedir.

## Kaçınılması gereken kalıplar {#anti-patterns}

- **Değiştirilebilir servis durumu.** Tekil (singleton) servisler çağrılar
  arasında paylaşılır. `this` üzerinde tutulan durum paylaşılan durumdur ve
  bunun beraberinde getirdiği tüm eşzamanlılık risklerini taşır. Servis örneği
  durumunu yalnızca referanslarla (veritabanı, önbellek, yapılandırma) sınırlı
  tutun; çağrıya özel durumlar metot içi yerel değişkenlere veya `Request`
  kapsamlı bir bağlama aittir.
- **Özel metotları `@Public` ile süslemek.** Özel (private) metotlar dışarıdan
  çağrılmak için tasarlanmamıştır. Genel bir metoda ihtiyacınız varsa adını
  değiştirin ve onu sözleşmenin bir parçası haline getirin.
- **Tek bir sınıfta servis kimliklerini karıştırmak.** Yardımcı metotları
  paylaşsalar bile "UsersService" ve "AdminService" iki ayrı sınıf olmalıdır.
  Ağ sözleşmesi sınıf bazlıdır.
- **Sürümü atlamak.** `@Service('users')` kullanımı sürümü **boş** bırakır
  (tam nitelikli ad `users@1.0.0` değil, yalnızca `users` olur). Bu geçerli
  bir kimliktir ancak istemciler `'users'` adını bir sürüm sabitlemesi olmadan
  çözümler. Her zaman açık bir sürüm yazın.

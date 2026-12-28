---
sidebar_position: 1
id: "tr/titan/netron/services"
slug: "/tr/docs/titan/netron/services"
title: "Servisler"
description: "@Service, @Public, servis tanımlayıcıları ve peer'lar."
locale: "tr"
canonicalId: "titan/netron/services"
canonicalSha256: "f52fadc8dd30394e"
---

# Servisler {#services}

Bir Netron servisi, framework'ün ağ katmanında adlandırılmış ve sürümlendirilmiş bir tanımlayıcıya bağladığı bir TypeScript sınıfıdır.

## `@Service('name@version')` {#servicenameversion}

```typescript
@Service('users@1.0.0')
class UsersService {
  // …
}
```

Tanımlayıcı `name@semver` biçimindedir. İkisi birlikte servisin *genel kimliğini* — istemcilerin `queryInterface` çağrısına geçtiği değeri — oluşturur.

Sürüm, bir uygulama detayı değil, kimliğin parçasıdır. `users@1.0.0` ve `users@2.0.0`, aynı uygulama üzerinde bir arada bulunabilen, farklı metot imzaları sunabilen ve bunlardan birine sabitleyen istemciler tarafından çağrılabilen **ayrı servislerdir**.

```typescript
@Service('users@1.0.0')
class UsersServiceV1 { /* legacy */ }

@Service('users@2.0.0')
class UsersServiceV2 { /* new */ }

// Both classes registered; both reachable.
@Module({ providers: [UsersServiceV1, UsersServiceV2] })
class AppModule {}
```

Bu, API sürümlendirmesi yapmanın standart yoludur. İstemciler yazıldıkları sürüme sabitlenir; sunucular ise istemciler geçiş yapana kadar birden fazla sürümü yan yana çalıştırabilir.

## `@Public()` — açık onayla dışa açma {#public--opt-in-exposure}

Metotlar varsayılan olarak sürece özeldir. `@Public()`, bir metodu RPC ile çağrılabilir olarak işaretler.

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

Bu, *bilinçli* bir sürtünme noktasıdır. Birçok framework her public metodu otomatik olarak dışa açar; Netron bunu yapmaz. Nedeni: süreç içinde sorunsuz görünen metotlar dışa açıldığında tehlikeli olabilir (yalnızca dahili işlemler, doğrulamayı atlayan yardımcı metotlar, kullanımdan kaldırılmış rotalar). `@Public()`, her metot için açık bir karar verilmesini gerektirir.

## Servis tanımlayıcıları {#service-descriptors}

Bir `@Service` sınıfını kaydettiğinizde Netron, `reflect-metadata` tasarım tiplerinden oluşturulmuş bir kayıt olan *servis üst verisini* çıkarır:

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

(Reflection tam şemaları değil, yalnızca çalışma zamanı *tip adlarını* kaydeder — örneğin `Promise`, `String`, `Object`. Generic tip argümanları silinir.)

Bu üst veri, `queryInterface<T>()` çağrısının çözümleme yaparken kullandığı veridir. `<T>` generic'i istemci tarafında sağladığınız TypeScript arayüzüdür; ağ üzerinden ise yukarıdaki üst veri taşınır.

Tanımlayıcı üst verisi, `@Service` dekoratörü tarafından sınıfın üzerine damgalanır (`reflect-metadata` aracılığıyla) ve servis dışa açıldığında geri okunur. Yerel peer'a çalışan `Netron` örneği üzerinden erişilebilir:

```typescript
const peer = app.netron?.getLocalPeer();   // app.netron may be undefined before start()
const names = peer?.getServiceNames();      // qualified names of exposed services
```

### Paylaşılan tipli sözleşmeler — `ServiceDescriptor.of<T>` {#shared-service-descriptor}

Her iki uçta da string adları ve istemci tarafı generic'lerini tekrarlamak yerine, `@omnitron-dev/netron-protocol` kullanarak bir sözleşme paketinde tek bir paylaşılan `ServiceDescriptor` tanımlayın ve bunu sunucuda `@Service(...)`, tarayıcı ve React istemcilerinde ise `client.service(...)` / `client.invoke(...)` ile kullanın:

```typescript
import { ServiceDescriptor } from '@omnitron-dev/netron-protocol';
import { Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { getCurrentInvocationContext } from '@omnitron-dev/titan/netron';

export interface CatalogContract {
  read(id: string): Promise<{ id: string; caller?: string }>;
}

export const CatalogServiceDesc = ServiceDescriptor.of<CatalogContract>('Catalog', '1.0.0');

@Service(CatalogServiceDesc)
export class CatalogService implements CatalogContract {
  @Public()
  async read(id: string) {
    const inv = getCurrentInvocationContext();
    return { id, caller: inv?.auth?.userId };
  }
}
```

Herhangi bir `@Public()` işleyicisinin içinde, parametre dekoratörleri icat etmeye gerek kalmadan etkin `serviceName`, `methodName`, `requestId`, `peerId`, `transport` ve doğrulanmış `auth` bağlamını incelemek için `@omnitron-dev/titan/netron` üzerinden `getCurrentInvocationContext()` çağrısını yapın.

Omnitron konsolu da aynı üst veriyi operatör servisi aracılığıyla sunar.

## Servis sürümü seçimi {#selecting-a-service-version}

HTTP ve kalıcı Netron aktarımları adları aynı şekilde çözümler. İstemci `orders` istediğinde, `orders` gibi tam ve sürümsüz bir yayın `orders@2.0.0` yayınına göre önceliklidir. Sürümsüz bir yayın yoksa, sürüm belirtilmemiş bir istek en yüksek geçerli semantik sürümü seçer. `orders@1.0.0` için yapılan açık bir istek yalnızca o tam yayını gerektirir; hiçbir zaman başka bir sürüme geri dönmez. Kayıt sırası bu kararı değiştirmez. Bir yayını kaldırmak diğer sürümleri kullanılabilir bırakır. Bir uygulama belirli bir ağ sözleşmesine bağımlıysa açık sürümler kullanın.

## Peer'lar {#peers}

Netron'un çalışma zamanı modelinde iki peer türü vardır:

- **`LocalPeer`** — mevcut süreci temsil eder. Kayıtlı servisler kümesinin sahibidir. Her `Application` için bir tane bulunur.
- **`RemotePeer`** — başka bir sürece yönelik bir vekildir. Proxy üzerindeki çağrılar RPC paketleri olarak paketlenir.

Uygulamanın `LocalPeer` örneğine `app.netron?.getLocalPeer()` üzerinden erişilebilir. Onunla doğrudan nadiren etkileşime girersiniz — framework servisleri onun adına bağlar.

`RemotePeer` ise istemci tarafı görünümdür. `netron.connect(address)` bir tane döndürür; tipli proxy'yi bunun `queryInterface<T>('name@version')` metodu üzerinden alırsınız.

## Yerel ve uzak çağrılar — aynı kod {#local-vs-remote-calls--the-same-code}

Aynı süreç içindeki bir servis, normal bir metot gibi çağrılabilir — arada RPC yoktur:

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

Framework, `users` servisinin yerel bir sağlayıcı olduğunu algılar ve çağrıları doğrudan yönlendirir. Serileştirme yok, aktarım yok, ara katman yok. Süreç dışından gelen aynı kod ise ağ katmanı üzerinden geçer.

Bu, **servisleri nereden çağrıldıklarından bağımsız olarak aynı şekilde yazabileceğiniz** anlamına gelir. Ağ ve yerel çağrı optimizasyonu görünmezdir.

## Sınıf başına birden fazla servis? Hayır. {#multiple-services-per-class-no}

Tek sınıf = tek servis = tek tanımlayıcı. Bir sınıfta farklı servislere ait metotlar varsa, sınıfı ikiye bölün.

Bu bilinçli bir tasarımdır. İlişkisiz metotları tek bir serviste toplamak ağ sözleşmesinin tutarlılığını azaltır ve sürümlendirmeyi zorlaştırır.

## Servis düzeyinde dekoratörler {#service-level-decorators}

Metot düzeyindeki dekoratörlere ek olarak, `@Auth` dekoratörünü **sınıf** düzeyinde de uygulayabilirsiniz — bu durumda sınıftaki her `@Public` metodunu kapsar:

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

Metot düzeyindeki `@Auth`, o metot için sınıf düzeyindeki yapılandırmayı **geçersiz kılar** (daha hassas kontrol için `AuthConfig` üzerindeki `inherit` / `override` bayraklarını kullanın). Tek bir metotta anonim erişime izin vermek için `@Auth({ allowAnonymous: true })` bildirin.

> `@Auth`, sınıf düzeyinde bu şekilde birleştirilen tek dekoratördür. `@RateLimit`, `@Cache` ve `@Public` dekoratörünün diğer seçenekleri yalnızca metot düzeyindedir.

## Anti-pattern'ler {#anti-patterns}

- **Değişebilir servis durumu.** Singleton servisler çağrılar arasında paylaşılır. `this` içinde tutulan durum paylaşılan durumdur ve beraberinde tüm eşzamanlılık tehlikelerini getirir. Servis örneği durumunu yalnızca referanslarla (veritabanı, önbellek, yapılandırma) sınırlı tutun; çağrı başına durumlar metot içi yerel değişkenlere veya `Request` kapsamlı bir bağlama aittir.
- **Private metotları `@Public` ile işaretlemek.** Private metotlar dışarıdan çağrılmak üzere tasarlanmamıştır. Dışa açık bir metoda ihtiyacınız varsa, yeniden adlandırın ve sözleşmenin bir parçası haline getirin.
- **Tek sınıfta servis kimliklerini karıştırmak.** Yardımcı metotları paylaşsalar bile "UsersService" ve "AdminService" iki ayrı sınıf olmalıdır. Ağ sözleşmesi sınıf bazındadır.
- **Sürümü atlamak.** `@Service('users')` sürümü **boş** bırakır (nitelikli ad `users@1.0.0` değil, yalnızca `users` olur). Bu geçerli bir kimliktir, ancak istemciler bu durumda `'users'` adını sürüm sabitlemesi olmadan çözümler. Her zaman açık sürümü yazın.

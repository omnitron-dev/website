---
sidebar_position: 1
id: "tr/titan/netron/services"
slug: "/tr/docs/titan/netron/services"
title: "Servisler"
description: "@Service, @Public, servis tanımlayıcıları ve peer'lar."
locale: "tr"
canonicalId: "titan/netron/services"
canonicalSha256: "bf43f26276eca9bc"
---

# Servisler {#services}

Bir Netron servisi, çerçevenin ağ üzerinde adlandırılmış ve sürümlendirilmiş bir tanımlayıcıya bağladığı bir TypeScript sınıfıdır.

## `@Service('name@version')` {#servicenameversion}

```typescript
@Service('users@1.0.0')
class UsersService {
  // …
}
```

Tanımlayıcı `name@semver` biçimindedir. Bunlar birlikte servisin *genel kimliğini* (public identity) oluşturur — istemcilerin `queryInterface` çağrısına geçirdiği değer budur.

Sürüm, bir uygulama ayrıntısı değil, kimliğin bir parçasıdır. `users@1.0.0` ve `users@2.0.0`, aynı uygulama üzerinde bir arada bulunabilen, farklı metot imzaları sunabilen ve istemciler tarafından birine veya diğerine sabitlenerek çağrılabilen **ayrı servislerdir**.

```typescript
@Service('users@1.0.0')
class UsersServiceV1 { /* legacy */ }

@Service('users@2.0.0')
class UsersServiceV2 { /* new */ }

// Both classes registered; both reachable.
@Module({ providers: [UsersServiceV1, UsersServiceV2] })
class AppModule {}
```

API sürümlemesi yapmanın kurallı yolu budur. İstemciler yazıldıkları sürüme sabitlenir; sunucular ise istemciler geçiş yapana kadar birden fazla sürümü yan yana çalıştırabilir.

## `@Public()` — açık onayla dışa açma {#public--opt-in-exposure}

Metotlar varsayılan olarak süreç içine özeldir. `@Public()`, bir metodu RPC ile çağrılabilir olarak işaretler.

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

Bu *kasıtlı* bir sürtünme noktasıdır. Pek çok çerçeve her genel (public) metodu otomatik olarak dışa açar; Netron bunu yapmaz. Nedeni şudur: Süreç içinde sorunsuz görünen metotlar (yalnızca dahili işlemler, doğrulamayı atlayan yardımcı metotlar, kullanımdan kaldırılmış rotalar) dışa açıldığında tehlikeli olabilir. `@Public()`, her metot için açık bir karar verilmesini gerektirir.

## Servis tanımlayıcıları {#service-descriptors}

Bir `@Service` sınıfını kaydettiğinizde Netron, `reflect-metadata` tasarım tiplerinden oluşturulan bir kayıt olan *servis üst verisini* (service metadata) çıkarır:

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

(Yansıma, tam şemaları değil çalışma zamanı *tip adlarını* kaydeder — örneğin `Promise`, `String`, `Object`. Generic tip argümanları silinir.)

`queryInterface<T>()` çağrısının çözümlediği şey bu üst veridir. `<T>` generic'i istemci tarafında sağlanan TypeScript arayüzünüzdür; ağ üzerinden ise yukarıdaki üst veri taşınır.

Tanımlayıcı üst verisi `@Service` dekoratörü tarafından (`reflect-metadata` aracılığıyla) sınıfa damgalanır ve servis dışa açıldığında geri okunur. Yerel peer'a çalışan `Netron` örneği üzerinden ulaşılabilir:

```typescript
const peer = app.netron?.getLocalPeer();   // app.netron may be undefined before start()
const names = peer?.getServiceNames();      // qualified names of exposed services
```

### Paylaşılan tipli sözleşmeler — `ServiceDescriptor.of<T>` {#shared-service-descriptor}

Her iki uçta da string adları ve istemci tarafı generic'lerini tekrarlamak yerine, `@omnitron-dev/netron-protocol` kullanarak bir sözleşme paketinde tek bir paylaşılan `ServiceDescriptor` tanımlayın ve bunu sunucuda `@Service(...)` dekoratörüne, tarayıcı ve React istemcilerinde ise `client.service(...)` / `client.invoke(...)` çağrılarına geçirin:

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

Herhangi bir `@Public()` işleyicisinin içinde, parametre dekoratörleri icat etmeden etkin `serviceName`, `methodName`, `requestId`, `peerId`, `transport` ve doğrulanmış `auth` bağlamını incelemek için `@omnitron-dev/titan/netron` içinden `getCurrentInvocationContext()` fonksiyonunu çağırın.

Omnitron konsolu, operatör servisi aracılığıyla aynı üst veriyi sunar.

## Servis sürümü seçimi {#selecting-a-service-version}

HTTP ve kalıcı Netron aktarım katmanları adları aynı şekilde çözümler. İstemci `orders` istediğinde, `orders` gibi tam ve sürümsüz bir yayın `orders@2.0.0` yayınına göre öncelik alır. Sürümsüz bir yayın yoksa, nitelenmemiş bir istek geçerli en yüksek anlamsal sürümü (semantic version) seçer. `orders@1.0.0` için yapılan açık bir istek tam olarak o yayını gerektirir; hiçbir zaman başka bir sürüme geri düşmez. Kayıt sırası bu kararı değiştirmez. Bir yayının kaldırılması diğer sürümleri erişilebilir bırakır. Bir uygulama belirli bir ağ sözleşmesine bağımlı olduğunda açık sürümler kullanın.

## Peer'lar {#peers}

Netron'un çalışma zamanı modelinde iki peer türü vardır:

- **`LocalPeer`** — mevcut süreci temsil eder. Kayıtlı servis kümesinin sahibidir. Her `Application` başına bir tane bulunur.
- **`RemotePeer`** — başka bir sürece yönelik bir vekildir (proxy). Vekil üzerindeki çağrılar RPC paketleri olarak serileştirilir.

Uygulamanın `LocalPeer` örneğine `app.netron?.getLocalPeer()` üzerinden erişilebilir. Onunla doğrudan nadiren etkileşime geçersiniz — çerçeve servisleri onun adına bağlar.

`RemotePeer` ise istemci tarafı görünümdür. `netron.connect(address)` bir `RemotePeer` döndürür; tipli vekili onun `queryInterface<T>('name@version')` metoduyla alırsınız.

## Yerel ve uzak çağrılar — aynı kod {#local-vs-remote-calls--the-same-code}

Aynı süreçteki bir servis normal bir metot gibi çağrılabilir — RPC devreye girmez:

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

Çerçeve `users` servisinin yerel bir sağlayıcı olduğunu algılar ve çağrıları doğrudan yönlendirir. Serileştirme yok, aktarım katmanı yok, ara katman (middleware) yok. Sürecin dışından gelen aynı kod ise ağ üzerinden geçer.

Bu, **servisleri nereden çağrıldıklarından bağımsız olarak aynı şekilde yazdığınız** anlamına gelir. Ağ veya yerel çağrı optimizasyonu görünmezdir.

## Tek sınıfta birden fazla servis? Hayır. {#multiple-services-per-class-no}

Tek sınıf = tek servis = tek tanımlayıcı. Bir sınıfta farklı servislere ait metotlar varsa, sınıfı iki sınıfa ayırın.

Bu kasıtlıdır. İlgisiz metotları tek bir serviste toplamak ağ sözleşmesinin tutarlılığını azaltır ve sürümlemeyi karmaşıklaştırır.

## Servis düzeyinde ve metot düzeyinde yetkilendirme {#service-level-decorators}

`@Service`, `@Public()` örnek alanlarını içe aktarma zamanında sınıfı örneklemeden prototip üst verisinden (`netron:public-fields`) keşfeder ve alt sınıflar üst sınıflarını değiştirmeden alan üst verilerini devralabilir ve geçersiz kılabilir. Çekirdek Netron ağ görevleri (`CORE_TASK_*`), küçültmenin (minification) yönlendirmeyi asla bozmaması için açık ağ adlarıyla (`TaskManager.addTask(fn, wireName)`) kaydedilir.

`@Auth(...)`, `v0.4.45` sürümünde **yalnızca metot düzeyinde bir dekoratördür** — bir sınıf bildirimi üzerinde derlenmez ve Netron'un metot yetkilendiricisi sınıf düzeyindeki `@Auth` üst verilerini (veya `AuthConfig.inherit` / `override` ayarlarını) hiçbir zaman okumaz. Dışa açılan her `@Public()` metodu üzerinde `@Auth(...)` (veya `@Public({ auth: ... })`) bildirin:

```typescript
import { Service, Public, Auth } from '@omnitron-dev/titan/decorators';

@Service('orders@1.0.0')
class OrdersService {
  @Public()
  @Auth({ scopes: ['orders:read'] })
  async list() { /* … */ }

  @Public()
  @Auth({ scopes: ['orders:read'] })
  async get(id: string) { /* … */ }

  @Public()
  @Auth({ scopes: ['orders:write'] })
  async create(input: CreateInput) { /* … */ }
}
```

Her metot genelinde servis çapında varsayılan kurallar için (`methodACL.__override` aracılığıyla isteğe bağlı metot bazlı geçersiz kılmalarla birlikte), `AuthorizationManager` üzerinde bir servis ACL'si kaydedin ve açık bir politika veya ACL'si eksik olan herhangi bir metodun kapalı durumda başarısız olması (fail closed) için `authDefaultDeny: true` ayarını etkinleştirin. Bkz. [Kimlik Doğrulama](./authentication.md#class-level-vs-method-level).

> `@RateLimit`, `@Cache` ve `@Public` seçenekleri de yalnızca metot düzeyindedir (ve `@omnitron-dev/titan/decorators` içindeki `@RateLimit` / `@Cache` dekoratörlerinin yalnızca üst veri sakladığını unutmayın — bkz. [RPC Ara Katmanı](./middleware.md#per-method-policy-via-decorators)).

## Anti-pattern'ler {#anti-patterns}

- **Değiştirilebilir servis durumu.** Tekil (singleton) servisler çağrılar arasında paylaşılır. `this` içinde saklanan durum paylaşılan durumdur ve bunun getirdiği tüm eşzamanlılık tehlikelerini taşır. Servis örneği durumunu yalnızca referanslarla (veritabanı, önbellek, yapılandırma) sınırlı tutun; çağrı bazlı durum metot içi yerel değişkenlere veya `Request` kapsamlı bir bağlama aittir.
- **Özel (private) metotları `@Public` ile dekore etmek.** Özel metotlar dışarıdan çağrılmak için tasarlanmamıştır. Genel bir metoda ihtiyacınız varsa, adını değiştirin ve onu sözleşmenin bir parçası haline getirin.
- **Tek sınıfta servis kimliklerini karıştırmak.** "UsersService" ve "AdminService", yardımcı metotları paylaşsalar bile iki ayrı sınıf olmalıdır. Ağ sözleşmesi sınıf bazındadır.
- **Sürümü atlamak.** `@Service('users')` sürümü **boş** bırakır (nitelenmiş ad `users@1.0.0` değil, yalnızca `users` olur). Bu geçerli bir kimliktir, ancak bu durumda istemciler `'users'` adını sürüm sabitlemesi olmadan çözümler. Her zaman açık sürümü yazın.

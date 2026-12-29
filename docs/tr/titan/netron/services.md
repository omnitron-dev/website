---
sidebar_position: 1
id: "tr/titan/netron/services"
slug: "/tr/docs/titan/netron/services"
title: "Servisler"
description: "@Service, @Public, servis tanımlayıcıları ve eşler."
locale: "tr"
canonicalId: "titan/netron/services"
canonicalSha256: "1e78784c7ff36bd8"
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

Tanımlayıcı `name@semver` biçimindedir. Bu ikisi birlikte servisin *genel kimliğini* — istemcilerin `queryInterface` metoduna geçirdiği değeri — oluşturur.

Sürüm bir uygulama ayrıntısı değil, kimliğin bir parçasıdır. `users@1.0.0` ve `users@2.0.0` aynı uygulamada bir arada bulunabilen, farklı metot imzaları sunabilen ve birine ya da diğerine sabitlenmiş istemciler tarafından çağrılabilen **ayrı servislerdir**.

```typescript
@Service('users@1.0.0')
class UsersServiceV1 { /* legacy */ }

@Service('users@2.0.0')
class UsersServiceV2 { /* new */ }

// Both classes registered; both reachable.
@Module({ providers: [UsersServiceV1, UsersServiceV2] })
class AppModule {}
```

API sürümlendirmesinin kurallı yolu budur. İstemciler yazıldıkları sürüme sabitlenir; sunucular ise istemciler geçiş yapana kadar birden fazla sürümü yan yana çalıştırabilir.

## `@Public()` — isteğe bağlı dışa açma {#public--opt-in-exposure}

Metotlar varsayılan olarak sürece özeldir. `@Public()`, bir metodu RPC üzerinden çağrılabilir olarak işaretler.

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

Bu *kasıtlı* bir kontrol noktasıdır. Pek çok çerçeve her genel metodu otomatik olarak dışa açar; Netron bunu yapmaz. Nedeni şudur: süreç içinde sorunsuz görünen metotlar dışa açıldığında tehlikeli olabilir (yalnızca iç kullanıma yönelik işlemler, doğrulamayı atlayan yardımcı metotlar, kullanımdan kaldırılmış rotalar). `@Public()`, her metot için açık bir karar verilmesini gerektirir.

## Servis tanımlayıcıları {#service-descriptors}

Bir `@Service` sınıfını kaydettiğinizde Netron, `reflect-metadata` tasarım tiplerinden oluşturulan bir kayıt olan *servis üst verisini* çıkarır:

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

(Yansıma, tam şemaları değil çalışma zamanı *tip adlarını* — ör. `Promise`, `String`, `Object` — kaydeder. Genel tip argümanları silinir.)

`queryInterface<T>()` çözümlemeyi bu üst veriye göre yapar. `<T>` genel tipi istemci tarafında sağlanan TypeScript arayüzünüzdür; ağ üzerinden ise yukarıdaki üst veri taşınır.

Tanımlayıcı üst verisi `@Service` dekoratörü tarafından (`reflect-metadata` aracılığıyla) sınıfa işlenir ve servis dışa açıldığında geri okunur. Yerel eşe çalışan `Netron` örneği üzerinden erişilebilir:

```typescript
const peer = app.netron?.getLocalPeer();   // app.netron may be undefined before start()
const names = peer?.getServiceNames();      // qualified names of exposed services
```

### Paylaşılan tipli sözleşmeler — `ServiceDescriptor.of<T>` {#shared-service-descriptor}

Metin tabanlı adları ve istemci tarafı genel tiplerini her iki uçta tekrarlamak yerine, `@omnitron-dev/netron-protocol` kullanarak bir sözleşme paketinde tek bir paylaşılan `ServiceDescriptor` tanımlayın ve bunu sunucuda `@Service(...)` dekoratörüne, tarayıcı ve React istemcilerinde ise `client.service(...)` / `client.invoke(...)` çağrılarına geçirin:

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

Herhangi bir `@Public()` işleyicisinin içinde, yeni parametre dekoratörleri icat etmeden etkin `serviceName`, `methodName`, `requestId`, `peerId`, `transport` ve doğrulanmış `auth` bağlamını incelemek için `@omnitron-dev/titan/netron` paketinden `getCurrentInvocationContext()` fonksiyonunu çağırın.

Omnitron konsolu aynı üst veriyi operatör servisi aracılığıyla dışa sunar.

## Servis sürümü seçimi {#selecting-a-service-version}

HTTP ve kalıcı Netron aktarımları adları aynı biçimde çözümler. Çağıran taraf `orders` istediğinde, `orders` gibi birebir eşleşen sürümsüz bir yayın `orders@2.0.0` yayınına göre öncelik alır. Sürümsüz bir yayın yoksa, nitelenmemiş bir istek geçerli en yüksek anlamsal sürümü seçer. `orders@1.0.0` için yapılan açık bir istek tam olarak o yayını gerektirir; hiçbir zaman başka bir sürüme geri düşmez. Kayıt sırası bu kararı değiştirmez. Bir yayının kaldırılması diğer sürümleri erişilebilir bırakır. Bir uygulama belirli bir ağ sözleşmesine bağımlı olduğunda açık sürümler kullanın.

## Eşler {#peers}

Netron'un çalışma zamanı modelinde iki eş türü vardır:

- **`LocalPeer`** — mevcut süreci temsil eder. Kayıtlı servisler kümesinin sahibidir. Her `Application` için bir tane bulunur.
- **`RemotePeer`** — başka bir sürece yönelik bir vekildir (proxy). Vekil üzerindeki çağrılar RPC paketleri olarak paketlenir.

Uygulamanın `LocalPeer` örneğine `app.netron?.getLocalPeer()` üzerinden erişilebilir. Onunla nadiren doğrudan etkileşime girersiniz — çerçeve servisleri onun adına bağlar.

`RemotePeer` istemci tarafı görünümdür. `netron.connect(address)` bir `RemotePeer` döndürür; tipli vekili onun `queryInterface<T>('name@version')` metoduyla alırsınız.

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

Çerçeve `users` servisinin yerel bir sağlayıcı olduğunu algılar ve çağrıları doğrudan yönlendirir. Serileştirme yok, aktarım yok, ara katman yok. Süreç dışından gelen aynı kod ise ağ üzerinden geçer.

Bu, **servisleri nereden çağrıldıklarından bağımsız olarak aynı şekilde yazmanız** anlamına gelir. Ağ ve yerel çağrı optimizasyonu şeffaftır.

## Sınıf başına birden fazla servis? Hayır. {#multiple-services-per-class-no}

Tek sınıf = tek servis = tek tanımlayıcı. Bir sınıfta farklı servislere ait metotlar varsa, sınıfı iki ayrı sınıfa bölün.

Bu kasıtlıdır. İlgisiz metotları tek bir serviste toplamak ağ sözleşmesinin tutarlılığını azaltır ve sürümlendirmeyi karmaşıklaştırır.

## Servis düzeyinde ve metot düzeyinde yetkilendirme {#service-level-decorators}

`@Auth(...)`, `v0.4.43` sürümünde **yalnızca metot düzeyinde bir dekoratördür** — sınıf bildiriminde derlenmez ve Netron'un metot yetkilendiricisi hiçbir zaman sınıf düzeyindeki `@Auth` üst verisini (veya `AuthConfig.inherit` / `override` ayarlarını) okumaz. Dışa açılan her `@Public()` metodunda `@Auth(...)` (veya `@Public({ auth: ... })`) bildirin:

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

Her metotta geçerli servis geneli varsayılan kurallar için (isteğe bağlı olarak `methodACL.__override` ile metot bazında geçersiz kılmalarla), `AuthorizationManager` üzerinde bir servis ACL'si kaydedin ve açık bir politika ya da ACL içermeyen tüm metotların kapalı başarısız olması (fail closed) için `authDefaultDeny: true` seçeneğini etkinleştirin. Bkz. [Kimlik Doğrulama](./authentication.md#class-level-vs-method-level).

> `@RateLimit`, `@Cache` ve `@Public` seçenekleri de yalnızca metot düzeyindedir (ayrıca `@omnitron-dev/titan/decorators` altındaki `@RateLimit` / `@Cache` dekoratörlerinin yalnızca üst veri sakladığını unutmayın — bkz. [RPC Ara Katmanı](./middleware.md#per-method-policy-via-decorators)).

## Kaçınılması gereken pratikler {#anti-patterns}

- **Değiştirilebilir servis durumu.** Tekil (singleton) servisler çağrılar arasında paylaşılır. `this` üzerinde saklanan durum, beraberinde getirdiği tüm eşzamanlılık tehlikeleriyle birlikte paylaşılan durumdur. Servis örneği durumunu yalnızca referanslarla (veritabanı, önbellek, yapılandırma) sınırlı tutun; çağrıya özgü durum metot içi yerel değişkenlere veya `Request` kapsamlı bir bağlama aittir.
- **Özel (private) metotları `@Public` ile süslemek.** Özel metotlar dışarıdan çağrılmak üzere tasarlanmamıştır. Genel bir metoda ihtiyacınız varsa, onu yeniden adlandırın ve sözleşmenin bir parçası haline getirin.
- **Servis kimliklerini tek sınıfta karıştırmak.** Ortak yardımcıları paylaşsalar bile "UsersService" ve "AdminService" iki ayrı sınıf olmalıdır. Ağ sözleşmesi sınıf bazındadır.
- **Sürümü atlamak.** `@Service('users')` sürümü **boş** bırakır (nitelenmiş ad `users@1.0.0` değil yalnızca `users` olur). Bu geçerli bir kimliktir ancak istemciler bu durumda `'users'` adını sürüm sabitlemesi olmadan çözümler. Her zaman açık sürümü yazın.

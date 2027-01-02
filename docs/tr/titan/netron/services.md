---
sidebar_position: 1
id: "tr/titan/netron/services"
slug: "/tr/docs/titan/netron/services"
title: "Servisler"
description: "@Service, @Public, servis tanımlayıcıları ve eşler."
locale: "tr"
canonicalId: "titan/netron/services"
canonicalSha256: "2b81a2e652698acb"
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

Tanımlayıcı `name@semver` biçimindedir. İkisi birlikte servisin
*genel kimliğini* (public identity) — yani istemcilerin `queryInterface`
çağrısına geçirdiği değeri — oluşturur.

Sürüm, bir uygulama ayrıntısı değil kimliğin ayrılmaz bir parçasıdır.
`users@1.0.0` ve `users@2.0.0` aynı uygulama üzerinde bir arada bulunabilen,
farklı metot imzaları sunabilen ve birine ya da diğerine sabitlenmiş (pinned)
istemciler tarafından çağrılabilen **farklı servislerdir**.

```typescript
@Service('users@1.0.0')
class UsersServiceV1 { /* legacy */ }

@Service('users@2.0.0')
class UsersServiceV2 { /* new */ }

// Both classes registered; both reachable.
@Module({ providers: [UsersServiceV1, UsersServiceV2] })
class AppModule {}
```

> **Otomatik dışa açma için sınıf belirteci (class-token) gereksinimi:** `ServiceExposer`,
> `@Service` sınıflarını `LocalPeer`'a bağlarken `container.has(serviceClass)`
> kontrolü yapar. Otomatik olarak dışa açılan her `@Service` sınıfını kendi sınıf
> belirteci altında kaydedin (örneğin `providers: [UsersServiceV1]`) — sınıf
> **yalnızca** bir sembol belirteci altında kaydedilirse (`{ provide: USERS_TOKEN, useClass: UsersServiceV1 }`),
> otomatik dışa açma bu sınıfı atlar. Ayrıca bir sembol belirteci de kullanmak
> istiyorsanız, bunu `useExisting: UsersServiceV1` ile takma ad (alias) olarak
> tanımlayın.

Bu, API sürümlendirmenin standart yoludur. İstemciler yazıldıkları
sürüme sabitlenir; sunucular ise istemciler geçiş yapana kadar birden fazla
sürümü yan yana çalıştırabilir.

## `@Public()` — isteğe bağlı dışa açma {#public--opt-in-exposure}

Metotlar varsayılan olarak sürece özeldir (private). `@Public()` bir
metodu RPC ile çağrılabilir olarak işaretler.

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

Bu *bilinçli* bir sürtünme noktasıdır. Pek çok çerçeve her public
metodu otomatik olarak dışa açar; Netron açmaz. Nedeni şudur: süreç
içinde sorunsuz görünen metotlar dışa açıldığında tehlikeli olabilir
(yalnızca dahili işlemler, doğrulamayı atlayan yardımcı metotlar,
kullanımdan kaldırılmış rotalar). `@Public()` her metot için açık bir
karar verilmesini gerektirir.

## Servis tanımlayıcıları {#service-descriptors}

Bir `@Service` sınıfı kaydettiğinizde Netron, `reflect-metadata` tasarım
tiplerinden oluşturulan bir kayıt olan *servis meta verilerini* çıkarır:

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

(Reflection tam şemaları değil, çalışma zamanı *tip adlarını*
kaydeder — örneğin `Promise`, `String`, `Object`. Generic tip
argümanları silinir.)

Bu meta veri, `queryInterface<T>()` çağrısının çözümleme yaptığı
temeldir. Generic `<T>` istemci tarafında sağlanan kendi TypeScript
arayüzünüzdür; ağ üzerinden taşınan ise yukarıdaki meta veridir.

Tanımlayıcı meta verisi `@Service` dekoratörü tarafından
(`reflect-metadata` aracılığıyla) sınıfın üzerine işlenir ve servis
dışa açıldığında geri okunur. Yerel eşe (local peer) çalışan `Netron`
örneği üzerinden ulaşılabilir:

```typescript
const peer = app.netron?.getLocalPeer();   // app.netron may be undefined before start()
const names = peer?.getServiceNames();      // qualified names of exposed services
```

### Paylaşılan tipli sözleşmeler — `ServiceDescriptor.of<T>` {#shared-service-descriptor}

Her iki uçta da string adlarını ve istemci tarafı generic tiplerini tekrarlamak
yerine, `@omnitron-dev/netron-protocol` kullanarak bir sözleşme paketinde tek
bir paylaşılan `ServiceDescriptor` tanımlayın ve bunu sunucuda `@Service(...)`
dekoratörüne, tarayıcı ve React istemcilerinde ise `client.service(...)` /
`client.invoke(...)` çağrılarına geçirin:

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

Herhangi bir `@Public()` işleyicisinin içinde, parametre dekoratörleri icat
etmeye gerek kalmadan etkin `serviceName`, `methodName`, `requestId`, `peerId`,
`transport` ve doğrulanmış `auth` bağlamını incelemek için
`@omnitron-dev/titan/netron` paketinden `getCurrentInvocationContext()`
fonksiyonunu çağırın.

Omnitron konsolu da aynı meta veriyi operatör servisi aracılığıyla sunar.

## Servis sürümü seçimi {#selecting-a-service-version}

HTTP ve kalıcı (persistent) Netron aktarımları adları birebir aynı şekilde
çözümler. Çağıran `orders` istediğinde, `orders` gibi sürümsüz tam bir yayın
`orders@2.0.0` sürümüne göre öncelik alır. Sürümsüz bir yayın yoksa,
nitelendirilmemiş bir istek geçerli en yüksek semantik sürümü seçer.
`orders@1.0.0` için yapılan açık bir istek ise tam olarak o yayını gerektirir;
hiçbir zaman başka bir sürüme geri dönmez (fallback). Kayıt sırası bu kararı
değiştirmez. Bir yayının kaldırılması diğer sürümleri kullanılabilir durumda
bırakır. Bir uygulama belirli bir ağ sözleşmesine bağımlı olduğunda açık
sürümler kullanın.

## Eşler {#peers}

Netron'ın çalışma zamanı modelinde iki eş (peer) türü vardır:

- **`LocalPeer`** — mevcut süreci temsil eder. Kayıtlı servisler
  kümesinin sahibidir. Her `Application` için bir tane bulunur.
- **`RemotePeer`** — başka bir sürece açılan bir vekildir (proxy). Bu
  vekil üzerindeki çağrılar RPC paketleri olarak serileştirilir (marshal edilir).

Uygulamanın `LocalPeer` örneğine `app.netron?.getLocalPeer()` üzerinden
erişilebilir. Bununla doğrudan nadiren etkileşime geçersiniz — çerçeve
servisleri onun adına bağlar.

`RemotePeer` ise istemci tarafı görünümdür. `netron.connect(address)`
bir `RemotePeer` döndürür; tipli vekili bunun
`queryInterface<T>('name@version')` metodu üzerinden alırsınız.

## Yerel ve uzak çağrılar — aynı kod {#local-vs-remote-calls--the-same-code}

Aynı süreçteki bir servis, normal bir metot gibi çağrılabilir — arada
RPC yoktur:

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

Çerçeve, `users` sağlayıcısının yerel olduğunu algılar ve çağrıları
doğrudan yönlendirir. Serileştirme yok, aktarım yok, ara katman yok.
Süreç dışından yapılan aynı kod çağrısı ise ağ üzerinden geçer.

Bu da **servisleri nereden çağrıldıklarından bağımsız olarak aynı şekilde
yazdığınız** anlamına gelir. Ağ-karşı-yerel optimizasyonu görünmezdir.

## Tek sınıfta birden fazla servis mi? Hayır. {#multiple-services-per-class-no}

Bir sınıf = bir servis = bir tanımlayıcı. Bir sınıfta farklı servislere
ait metotlar varsa, onu iki sınıfa bölün.

Bu bilinçli bir tercihtir. İlgisiz metotları tek bir serviste toplamak
ağ sözleşmesinin tutarlılığını azaltır ve sürümlendirmeyi zorlaştırır.

## Servis düzeyinde ve metot düzeyinde yetkilendirme {#service-level-decorators}

`@Service`, `@Public()` örnek alanlarını (instance fields) sınıfı içe aktarma
anında örneklemeden prototip meta verilerinden (`netron:public-fields`)
keşfeder; alt sınıflar üst sınıflarını değiştirmeden alan meta verilerini
miras alır ve geçersiz kılabilir. Çekirdek Netron ağ görevleri (`CORE_TASK_*`),
küçültmenin (minification) yönlendirmeyi asla bozmaması için açık ağ adlarıyla
(`TaskManager.addTask(fn, wireName)`) kaydedilir.

`@Auth(...)`, `v0.4.48` sürümünde **yalnızca metot düzeyinde bir
dekoratördür** — bir sınıf bildirimi üzerinde derlenmez ve Netron'ın metot
yetkilendiricisi sınıf düzeyindeki `@Auth` meta verilerini (veya
`AuthConfig.inherit` / `override` ayarlarını) asla okumaz. `@Auth(...)`
(veya `@Public({ auth: ... })`) bildirimini dışa açılan her `@Public()`
metodu üzerinde tanımlayın:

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

Her metot genelinde geçerli servis çapında varsayılan kurallar için
(`methodACL.__override` ile isteğe bağlı metot bazlı geçersiz kılmalarla
birlikte), `AuthorizationManager` üzerinde bir servis ACL'si kaydedin ve açık
bir politika veya ACL eksik olan her metodun güvenli biçimde reddedilmesi
(fail closed) için `authDefaultDeny: true` ayarını etkinleştirin. Bkz.
[Kimlik Doğrulama](./authentication.md#class-level-vs-method-level).

> `@RateLimit`, `@Cache` ve `@Public` seçenekleri de yalnızca metot
> düzeyindedir (ayrıca `@omnitron-dev/titan/decorators` paketindeki
> `@RateLimit` / `@Cache` dekoratörlerinin yalnızca meta veri sakladığını
> unutmayın — bkz. [RPC Ara Katmanı](./middleware.md#per-method-policy-via-decorators)).

## Anti-kalıplar {#anti-patterns}

- **Değiştirilebilir (mutable) servis durumu.** Tekil (singleton) servisler
  çağrılar arasında paylaşılır. `this` içinde tutulan durum paylaşılan
  durumdur ve beraberinde tüm eşzamanlılık tehlikelerini getirir. Servis
  örneği durumunu yalnızca referanslarla (veritabanı, önbellek,
  yapılandırma) sınırlı tutun; çağrı başına durum metot içi yerel
  değişkenlere veya `Request` kapsamlı bir bağlama aittir.
- **Private metotları `@Public` ile süslemek.** Private metotlar
  dışarıdan çağrılmak üzere tasarlanmamıştır. Genel bir metoda ihtiyacınız
  varsa, onu yeniden adlandırın ve sözleşmenin bir parçası haline getirin.
- **Tek bir sınıfta servis kimliklerini karıştırmak.** Ortak yardımcıları
  paylaşsalar bile "UsersService" ve "AdminService" iki ayrı sınıf
  olmalıdır. Ağ sözleşmesi sınıf bazındadır.
- **Sürümü atlamak.** `@Service('users')` sürümü **boş** bırakır
  (nitelendirilmiş ad `users@1.0.0` değil, yalnızca `users` olur). Bu
  geçerli bir kimliktir, ancak istemciler `'users'` adını sürüm
  sabitlemesi olmadan çözümler. Her zaman açık sürüm yazın.

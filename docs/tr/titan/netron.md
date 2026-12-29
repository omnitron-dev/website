---
sidebar_position: 1
id: "tr/titan/netron"
slug: "/tr/docs/titan/netron"
title: "Netron RPC Düzlemi"
description: "Taşıma katmanından bağımsız bir RPC düzlemi — HTTP, WebSocket, TCP ve Unix üzerinde aynı servis yüzeyi."
locale: "tr"
canonicalId: "titan/netron"
canonicalSha256: "c5e69ee0023764c0"
---

# Netron RPC Düzlemi {#netron-rpc}

Netron, Titan ile birlikte sunulan RPC düzlemidir. Tek bir işi yapar: bir TypeScript sınıfını alır, metotlarını ağ üzerinden dışa açar ve gelen çağrıları bu metotlara yönlendirir. Ağ biçimi ikili (binary) msgpack'tir; sözleşme ise TypeScript arayüzüdür.

Bu sayfa Netron'a giriş noktasıdır. Ayrıntılı mekanikler şu sayfalarda yer alır:

| Sayfa                                             | Konu                                                                     |
| ------------------------------------------------- | ------------------------------------------------------------------------ |
| [Servisler](./netron/services.md)                 | `@Service` sınıflarını, tanımlayıcıları ve eşleri (peer) tanımlama       |
| [Taşıma Katmanları](./netron/transports.md)       | HTTP / WebSocket / TCP / Unix — hangisini ne zaman seçmeli               |
| [Ara Yazılım](./netron/middleware.md)             | Çağrı bazlı sarmalama (kimlik doğrulama, hız sınırı, izleme)             |
| [Kimlik Doğrulama](./netron/authentication.md)    | Kimlik, talepler (claims), politikalar                                   |
| [Veri Akışı](./netron/streaming.md)               | AsyncIterable metotlar, geri basınç (backpressure)                       |
| [Çoklu Arka Uç](./netron/multi-backend.md)        | İstemci → çoklu sunucu, hata devretme (failover), yük dengeleme          |
| [Serileştirme](./netron/serialization.md)         | Ağ biçimi, msgpack, özel kodlayıcılar                                    |

## Kısa bir tur {#the-short-tour}

Sunucu — servisi tanımlayın, ardından çalışan `Netron` örneğine bir taşıma sunucusu bağlayın:

```typescript
import { Service, Public } from '@omnitron-dev/titan/decorators';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

@Service('users@1.0.0')
class UsersService {
  @Public() async findById(id: string): Promise<User | null> { /* … */ }
}

const app = await Application.create(AppModule);
app.netron!.registerTransport('http', () => new HttpTransport());
app.netron!.registerTransportServer('http', { name: 'api', options: { host: '127.0.0.1', port: 3000 } });
await app.start();
```

İstemci — bir `RemotePeer` almak için bağlanın, ardından tiplenmiş bir proxy çözümleyin:

```typescript
const peer  = await app.netron!.connect('http://127.0.0.1:3000');
const users = await peer.queryInterface<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');
```

Temel API yüzeyi bundan ibarettir. Sürümleme, yönlendirme, serileştirme, hata eşleme ve iz (trace) yayılımı tümüyle arka planda gerçekleşir.

> Tarayıcı içi istemci, kendi bağlantı API'sine sahip ayrı bir pakettir
> (`@omnitron-dev/netron-browser`); bu sayfa sunucu tarafındaki
> `@omnitron-dev/titan/netron` çalışma zamanını kapsar.

## Netron nedir? {#what-netron-is}

Her biri bilinçli bir kapsama sahip birkaç temel bileşen:

- **Bir servis tanımlayıcı sistemi.** `@Service` tiplenmiş bir sözleşme
  kaydeder; istemciler bunu ad ve sürüme göre çözümler.
- **Bir taşıma soyutlaması.** Aynı servis yüzeyini paylaşan dört
  yerleşik taşıma katmanı; özel taşıma katmanları için genişletilebilir yapı.
- **Bir ara yazılım hattı (HTTP taşıma katmanı).** Kesişen endişeler için
  çağrı bazlı sarmalama — kimlik doğrulama, hız sınırlama, izleme,
  günlükleme. Kalıcı taşıma katmanları (WS/TCP/Unix), kimlik doğrulamayı
  bu hat üzerinden değil, doğrudan dağıtım (dispatch) aşamasında satır içi
  olarak uygular.
- **Bir yetkilendirme politikası çerçevesi.** Kimlik doğrulama ve
  yetkilendirme ayrı katmanlardır; `BuiltInPolicies`
  (`requireRole`, `requireAnyRole`, `requirePermission`, …) aracılığıyla
  birleştirilebilir politikalar sunar.
- **Çoklu arka uç destekli bir istemci.** Tek bir istemci; sağlık
  durumuna duyarlı hata devretme (failover), devre kesici (circuit breaking)
  ve servis bazlı yönlendirme kurallarıyla birden fazla sunucuya
  yönlendirme yapabilir.
- **Bir veri akışı ilkel yapısı.** `NetronReadableStream` /
  `NetronWritableStream` (`readable-stream` üzerinden nesne modunda Node
  akışları), WebSocket / TCP / Unix üzerinde uzun ömürlü verileri taşır.
  Bir `async *` üreteç (generator) metodu, uzak çağrıcılar için otomatik
  olarak bir akışa sarmalanır.

## Netron ne değildir? {#what-netron-is-not}

- **Bir servis ağı (service mesh) değildir.** Küme çapında servis keşfi,
  mTLS ve trafik şekillendirme kapsam dışıdır. Bunun için gerçek bir
  servis ağı (Linkerd, Istio, Consul Connect) kullanın.
- **Bir kuyruk değildir.** Netron çağrıları istek/yanıt modelindedir;
  yanıt bir akış olabilir. Ayrık (decoupled) işler için
  [`titan-events`](./modules/events) veya
  [`titan-notifications`](./modules/notifications) kullanın.
- **Bir şema dili değildir.** Şemanın kendisi TypeScript arayüzüdür.
  `.proto` dosyaları veya OpenAPI YAML yoktur.

## Performans özellikleri {#performance-characteristics}

Isınmış bir bağlantıda çağrı başına maliyet (HTTP/1.1, localhost,
ara yazılım olmadan):

| İşlem                           | Yaklaşık maliyet  |
| ------------------------------- | ----------------- |
| msgpack kodlama (küçük yük)     | 5–10 µs           |
| Servis tanımlayıcı araması      | <1 µs             |
| Doğrulama (tipik şema)          | 1–5 µs            |
| Metot çağrısı (sizin kodunuz)   | değişken          |
| msgpack kod çözme               | 5–10 µs           |
| HTTP çerçeveleme                | 50–200 µs         |

Sürekli yüksek aktarım hızı için WebSocket (çağrı başına HTTP çerçeveleme
maliyeti olmadan) veya TCP kullanın. Ani ve kısa ömürlü istemciler için
HTTP uygundur ve herhangi bir ters proxy (reverse proxy) arkasından
sorunsuz çalışır.

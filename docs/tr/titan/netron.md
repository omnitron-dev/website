---
sidebar_position: 1
id: "tr/titan/netron"
slug: "/tr/docs/titan/netron"
title: "Netron RPC Düzlemi"
description: "Taşıma katmanından bağımsız bir RPC düzlemi — HTTP, WebSocket, TCP ve Unix üzerinde aynı servis yüzeyi."
locale: "tr"
canonicalId: "titan/netron"
canonicalSha256: "e7f0a9b5c103a74f"
---

# Netron RPC Düzlemi {#netron-rpc}

Netron, Titan ile birlikte gelen RPC düzlemidir. Tek bir iş yapar: bir TypeScript sınıfını alır, metotlarını ağ üzerinden erişilebilir kılar ve gelen çağrıları tekrar bu metotlara yönlendirir. Kalıcı paket taşıma katmanları (WebSocket, TCP, Unix) ikili msgpack formatını kullanırken HTTP, JSON kullanır; sözleşme ise TypeScript arayüzüdür.

Bu sayfa Netron için giriş noktasıdır. Ayrıntılı işleyiş şu sayfalarda ele alınır:

| Sayfa                                             | Konu                                                    |
| ------------------------------------------------- | ------------------------------------------------------- |
| [Servisler](./netron/services.md)                 | `@Service` sınıflarını, tanımlayıcıları ve eşleri tanımlama |
| [Taşıma Katmanları](./netron/transports.md)       | HTTP / WebSocket / TCP / Unix — hangisi ne zaman seçilmeli |
| [Ara Katman](./netron/middleware.md)              | Çağrı bazlı sarmalama (kimlik doğrulama, hız sınırlama, izleme) |
| [Kimlik Doğrulama](./netron/authentication.md)    | Kimlik, hak talepleri (claims), politikalar             |
| [Akış (Streaming)](./netron/streaming.md)         | AsyncIterable metotlar, geri basınç (backpressure)      |
| [Çoklu Arka Uç](./netron/multi-backend.md)        | İstemci → birden fazla sunucu, yük devretme, yük dengeleme |
| [Serileştirme](./netron/serialization.md)         | İletim formatı, msgpack, özel kodlayıcı/çözücüler (codecs) |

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

İstemci — bir `RemotePeer` almak için bağlanın, ardından tipli bir vekil (proxy) çözümleyin:

```typescript
const peer  = await app.netron!.connect('http://127.0.0.1:3000');
const users = await peer.queryInterface<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');
```

Temel API yüzeyi bundan ibarettir. Sürümleme, yönlendirme, serileştirme ve hata eşleme işlemlerinin tamamı arka planda gerçekleşir (dağıtık iz yayılımı için `@omnitron-dev/titan/tracing` paketini ara katmanda ve giden çağrıcılarda açıkça bağlayın).

> Tarayıcı içi istemci kendi bağlantı API'sine sahip ayrı bir pakettir (`@omnitron-dev/netron-browser`); bu sayfa sunucu tarafındaki `@omnitron-dev/titan/netron` çalışma zamanını kapsar.

## Netron nedir? {#what-netron-is}

Her biri bilinçli bir kapsama sahip birkaç temel bileşendir:

- **Bir servis tanımlayıcı sistemi.** `@Service` tipli bir sözleşme kaydeder; istemciler bunu ad ve sürüm üzerinden çözümler.
- **Bir taşıma soyutlaması.** Aynı servis yüzeyini paylaşan dört yerleşik taşıma katmanı sunar; özel taşıma katmanları için takılabilir (pluggable) yapıdadır.
- **Bir ara katman hattı (HTTP taşıma katmanı).** Kesişen ilgiler (cross-cutting concerns) için çağrı bazlı sarmalama sağlar — kimlik doğrulama, hız sınırlama, izleme, günlükleme. Kalıcı taşıma katmanları (WS/TCP/Unix) kimlik doğrulamayı bu hat üzerinden değil, doğrudan dağıtım (dispatch) aşamasında satır içi uygular.
- **Bir yetkilendirme politikası çatısı.** Kimlik doğrulama ve yetkilendirme birbirinden ayrı ilgilerdir; `BuiltInPolicies` (`requireRole`, `requireAnyRole`, `requirePermission`, …) aracılığıyla birleştirilebilir politikalar sunar.
- **Çoklu arka uç destekli bir istemci.** Tek bir istemci; sağlık durumuna duyarlı yük devretme, devre kesici (circuit breaking) ve servis bazlı yönlendirme kurallarıyla birden fazla sunucuya yönlendirme yapabilir.
- **Bir akış (streaming) temel bileşeni.** `NetronReadableStream` / `NetronWritableStream` (`readable-stream` üzerinden object-mode Node akışları), WebSocket / TCP / Unix üzerinde uzun ömürlü veri taşır. Bir `async *` üreteç (generator) metodu, uzak çağrıcılar için otomatik olarak bir akışa sarılır.

## Netron ne değildir? {#what-netron-is-not}

- **Bir servis ağı (service mesh) değildir.** Küme ölçeğinde keşif, mTLS ve trafik şekillendirme kapsam dışındadır. Bunun için gerçek bir servis ağı (Linkerd, Istio, Consul Connect) kullanın.
- **Bir kuyruk değildir.** Netron çağrıları istek/yanıt modelindedir; yanıt bir akış olabilir. Gevşek bağlı (decoupled) işler için [`titan-events`](./modules/events) veya [`titan-notifications`](./modules/notifications) kullanın.
- **Bir şema dili değildir.** Şemanın kendisi TypeScript arayüzüdür. `.proto` dosyaları veya OpenAPI YAML yoktur.

## Performans özellikleri {#performance-characteristics}

Isınmış bir bağlantıdaki çağrı başına maliyet (HTTP/1.1 ve JSON ile, localhost, ara katman yok — WebSocket/TCP/Unix üzerinde ikili msgpack kodlama/çözme yaklaşık 5–10 µs sürer):

| İşlem                               | Yaklaşık maliyet  |
| ----------------------------------- | ----------------- |
| JSON kodlama (küçük yük)            | 5–15 µs           |
| Servis tanımlayıcı araması          | <1 µs             |
| Doğrulama (tipik şema)              | 1–5 µs            |
| Metot çağrısı (sizin kodunuz)       | değişken          |
| JSON çözme                          | 5–15 µs           |
| HTTP çerçeveleme (framing)          | 50–200 µs         |

Sürekli yüksek aktarım hızı için WebSocket (çağrı başına HTTP çerçeveleme maliyeti yoktur) veya TCP kullanın. Anlık yoğunluklu, kısa ömürlü istemciler için HTTP uygundur ve herhangi bir ters vekil (reverse proxy) arkasında sorunsuz çalışır.

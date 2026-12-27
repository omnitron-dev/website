---
sidebar_position: 1
id: "tr/titan/netron"
slug: "/tr/docs/titan/netron"
title: "Netron Uzaktan Yordam Çağrısı (RPC)"
description: "Aktarım katmanından bağımsız bir RPC düzlemi — HTTP, WebSocket, TCP ve Unix üzerinde aynı servis yüzeyi."
locale: "tr"
canonicalId: "titan/netron"
canonicalSha256: "927e8164ab2fcdba"
---

# Netron Uzaktan Yordam Çağrısı (RPC) {#netron-rpc}

Netron, Titan ile birlikte sunulan RPC düzlemidir. Tek bir iş yapar: bir
TypeScript sınıfını alır, metotlarını ağ üzerinden dışa açar ve gelen
çağrıları tekrar bu metotlara yönlendirir. İletim formatı ikili (binary) msgpack,
sözleşme ise TypeScript arayüzüdür.

Bu sayfa Netron'un giriş noktasıdır. Ayrıntılı işleyiş şu sayfalarda yer alır:

| Sayfa                                               | Konu                                                                 |
| --------------------------------------------------- | -------------------------------------------------------------------- |
| [Servisler](./netron/services.md)                   | `@Service` sınıflarını, tanımlayıcıları ve eşleri (peers) tanımlama  |
| [Aktarım Katmanları](./netron/transports.md)        | HTTP / WebSocket / TCP / Unix — hangisini ne zaman seçmeli           |
| [Ara Katman Yazılımı](./netron/middleware.md)       | Çağrı başına sarmalama (kimlik doğrulama, hız sınırı, izleme)        |
| [Kimlik Doğrulama](./netron/authentication.md)      | Kimlik, talepler (claims), politikalar                               |
| [Akış](./netron/streaming.md)                       | AsyncIterable metotlar, geri basınç (backpressure)                   |
| [Çoklu Arka Uç](./netron/multi-backend.md)          | İstemci → çoklu sunucu, yük devretme (failover), yük dengeleme       |
| [Serileştirme](./netron/serialization.md)           | İletim formatı, msgpack, özel kodekler                               |

## Kısa tur {#the-short-tour}

Sunucu — servisi tanımlayın, ardından çalışan `Netron` örneğine bir
aktarım sunucusu bağlayın:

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

İstemci — bir `RemotePeer` edinmek için bağlanın, ardından tipli (typed) bir proxy çözümleyin:

```typescript
const peer  = await app.netron!.connect('http://127.0.0.1:3000');
const users = await peer.queryInterface<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');
```

Çekirdek API yüzeyi bundan ibarettir. Sürümleme, yönlendirme, serileştirme,
hata eşleme ve iz (trace) yayılımı tümüyle bunun arkasında gerçekleşir.

> Tarayıcı içi istemci, kendi bağlantı API'sine sahip ayrı bir pakettir
> (`@omnitron-dev/netron-browser`); bu sayfa sunucu tarafındaki
> `@omnitron-dev/titan/netron` çalışma zamanını kapsar.

## Netron nedir {#what-netron-is}

Her biri bilinçli bir kapsama sahip birkaç belirli özellik sunar:

- **Bir servis tanımlayıcı sistemidir.** `@Service` tipli bir sözleşme
  kaydeder; istemciler bunu ad ve sürüm ile çözümler.
- **Bir aktarım soyutlamasıdır.** Tümünün aynı servis yüzeyini paylaştığı
  dört yerleşik aktarım katmanı içerir; özel aktarımlar için genişletilebilir yapıdadır.
- **Bir ara katman yazılımı (middleware) hattıdır (HTTP aktarımı).** Kesişen
  ilgiler — kimlik doğrulama, hız sınırlama, izleme, günlükleme — için çağrı
  başına sarmalama sağlar. Kalıcı aktarım katmanları (WS/TCP/Unix), kimlik
  doğrulamayı bu hat üzerinden değil, doğrudan dağıtım (dispatch) aşamasında satır içi olarak uygular.
- **Bir kimlik doğrulama politikası çerçevesidir.** Kimlik doğrulama ve
  yetkilendirme ayrı sorumluluklardır ve `BuiltInPolicies` (`requireRole`,
  `requireAnyRole`, `requirePermission`, …) aracılığıyla birleştirilebilir politikalar sunar.
- **Çoklu arka uç destekli bir istemcidir.** Tek bir istemci; sağlık durumuna
  duyarlı yük devretme (failover), devre kesici (circuit breaking) ve servis başına
  yönlendirme kurallarıyla birden çok sunucuya yönlendirme yapabilir.
- **Bir akış (streaming) temel bileşenidir.** `NetronReadableStream` /
  `NetronWritableStream` (Node Web Streams), WebSocket / TCP / Unix üzerinden
  uzun ömürlü veri taşır. Bir `async *` üreteç (generator) metodu, uzak
  çağırıcılar için otomatik olarak bir akışa sarılır.

## Netron ne değildir {#what-netron-is-not}

- **Bir servis ağı (service mesh) değildir.** Küme (cluster) çapında servis
  keşfi, mTLS ve trafik şekillendirme kapsam dışıdır. Bunlar için gerçek bir
  servis ağı (Linkerd, Istio, Consul Connect) kullanın.
- **Bir kuyruk değildir.** Netron çağrıları istek/yanıt biçimindedir; yanıt
  bir akış olabilir. Ayrık (decoupled) işler için
  [`titan-events`](./modules/events) veya
  [`titan-notifications`](./modules/notifications) kullanın.
- **Bir şema dili değildir.** Şemanın kendisi TypeScript arayüzüdür.
  `.proto` dosyaları ya da OpenAPI YAML yoktur.

## Performans özellikleri {#performance-characteristics}

Isınmış bir bağlantıda çağrı başına maliyet (HTTP/1.1, localhost,
ara katman yazılımı yok):

| İşlem                           | Yaklaşık maliyet  |
| ------------------------------- | ----------------- |
| msgpack kodlama (küçük yük)     | 5–10 µs           |
| Servis tanımlayıcı araması      | <1 µs             |
| Doğrulama (tipik şema)          | 1–5 µs            |
| Metot çağrısı (sizin kodunuz)   | değişken          |
| msgpack çözme                   | 5–10 µs           |
| HTTP çerçeveleme (framing)      | 50–200 µs         |

Sürekli yüksek aktarım hızı (throughput) için WebSocket (çağrı başına HTTP
çerçeveleme maliyeti yoktur) veya TCP kullanın. Ani patlamalı kısa ömürlü
istemciler için HTTP uygundur ve herhangi bir ters vekil (reverse proxy) üzerinden çalışır.

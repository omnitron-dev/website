---
sidebar_position: 1
id: "tr/titan/netron"
slug: "/tr/docs/titan/netron"
title: "Netron RPC Düzlemi"
description: "Aktarımdan bağımsız bir RPC düzlemi — HTTP, WebSocket, TCP ve Unix üzerinde aynı servis yüzeyi."
locale: "tr"
canonicalId: "titan/netron"
canonicalSha256: "2c1ba40b81d4213b"
---

# Netron RPC Düzlemi {#netron-rpc}

Netron, Titan ile birlikte gelen RPC düzlemidir. Tek bir iş yapar: bir
TypeScript sınıfını alır, metotlarını ağ üzerinden erişime açar ve gelen
çağrıları bu metotlara yönlendirir. Ağ biçimi ikili (binary) msgpack,
sözleşme ise TypeScript arayüzüdür.

Bu sayfa Netron'un giriş noktasıdır. Ayrıntılı mekanikler şu sayfalarda yer alır:

| Sayfa                                             | Konu                                                    |
| ------------------------------------------------- | ------------------------------------------------------- |
| [Servisler](./netron/services.md)                 | `@Service` sınıflarını, tanımlayıcıları ve eşleri (peer) tanımlama |
| [Aktarım Katmanları](./netron/transports.md)      | HTTP / WebSocket / TCP / Unix — hangisini ne zaman seçmeli |
| [Ara Katman](./netron/middleware.md)              | Çağrı başına sarmalama (kimlik doğrulama, hız sınırlama, izleme) |
| [Kimlik Doğrulama](./netron/authentication.md)    | Kimlik, hak talepleri (claims), politikalar             |
| [Akış](./netron/streaming.md)                     | AsyncIterable metotları, geri basınç (backpressure)     |
| [Çoklu Arka Uç](./netron/multi-backend.md)        | İstemci → çoklu sunucu, hata devri (failover), yük dengeleme |
| [Serileştirme](./netron/serialization.md)         | Ağ biçimi, msgpack, özel kodlayıcılar (codecs)          |

## Kısa tur {#the-short-tour}

Sunucu — servisi tanımlayın, ardından çalışan `Netron` örneği üzerine bir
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

İstemci — bir `RemotePeer` almak için bağlanın, ardından tipli bir vekil
(proxy) çözümleyin:

```typescript
const peer  = await app.netron!.connect('http://127.0.0.1:3000');
const users = await peer.queryInterface<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');
```

Temel API yüzeyi bundan ibarettir. Sürümleme, yönlendirme, serileştirme ve hata
eşleme işlemlerinin tümü bunun arkasında gerçekleşir (dağıtık iz yayılımı için
ara katmanda ve giden çağırıcılarda `@omnitron-dev/titan/tracing` paketini açıkça bağlayın).

> Tarayıcı içi istemci, kendi bağlantı API'sine sahip ayrı bir pakettir
> (`@omnitron-dev/netron-browser`); bu sayfa sunucu tarafındaki
> `@omnitron-dev/titan/netron` çalışma zamanını kapsar.

## Netron nedir {#what-netron-is}

Her biri bilinçli bir kapsama sahip birkaç temel bileşendir:

- **Bir servis tanımlayıcı sistemi.** `@Service`, tipli bir sözleşme
  kaydeder; istemciler bunu ad ve sürüme göre çözümler.
- **Bir aktarım soyutlaması.** Aynı servis yüzeyini paylaşan dört yerleşik
  aktarım katmanı sunar; özel aktarımlar için tak-çıkar yapıdadır.
- **Bir ara katman hattı (HTTP aktarımı).** Kimlik doğrulama, hız sınırlama,
  izleme ve günlükleme gibi kesişen sorumluluklar için çağrı başına sarmalama
  sağlar. Kalıcı aktarımlar (WS/TCP/Unix), kimlik doğrulamayı bu hat üzerinden
  değil, doğrudan dağıtım (dispatch) aşamasında satır içi uygular.
- **Bir kimlik doğrulama ve yetkilendirme politikası çerçevesi.** Kimlik doğrulama
  ve yetkilendirme, `BuiltInPolicies` (`requireRole`, `requireAnyRole`,
  `requirePermission`, …) aracılığıyla birleştirilebilir politikalarla birbirinden
  ayrılmış sorumluluklardır.
- **Bir çoklu arka uç istemcisi.** Tek bir istemci, sağlık durumuna duyarlı
  hata devri (failover), devre kesici (circuit breaking) ve servis bazlı
  yönlendirme kurallarıyla birden fazla sunucuya yönlendirme yapabilir.
- **Bir akış ilkel yapısı.** `NetronReadableStream` / `NetronWritableStream`
  (`readable-stream` üzerinden nesne modunda Node akışları), WebSocket / TCP / Unix
  üzerinde uzun ömürlü veri taşır. Bir `async *` üreteç (generator) metodu, uzak
  çağırıcılar için otomatik olarak bir akışa sarmalanır.

## Netron ne değildir {#what-netron-is-not}

- **Bir servis ağı (service mesh) değildir.** Küme ölçeğinde keşif, mTLS ve
  trafik şekillendirme kapsam dışındadır. Bunlar için gerçek bir servis ağı
  (Linkerd, Istio, Consul Connect) kullanın.
- **Bir kuyruk değildir.** Netron çağrıları istek/yanıt modelindedir; yanıt bir
  akış olabilir. Ayrık (decoupled) işler için
  [`titan-events`](./modules/events) veya
  [`titan-notifications`](./modules/notifications) kullanın.
- **Bir şema dili değildir.** Şemanın kendisi TypeScript arayüzüdür.
  `.proto` dosyaları veya OpenAPI YAML yoktur.

## Performans özellikleri {#performance-characteristics}

Isınmış bir bağlantı üzerinde çağrı başına maliyet (HTTP/1.1, localhost,
ara katman olmadan):

| İşlem                              | Yaklaşık maliyet |
| ---------------------------------- | ---------------- |
| msgpack kodlama (küçük yük)        | 5–10 µs          |
| Servis tanımlayıcı araması         | <1 µs            |
| Doğrulama (tipik şema)             | 1–5 µs           |
| Metot çağrısı (sizin kodunuz)      | değişken         |
| msgpack çözme                      | 5–10 µs          |
| HTTP çerçeveleme (framing)         | 50–200 µs        |

Sürekli yüksek aktarım hızı için WebSocket (çağrı başına HTTP çerçeveleme maliyeti
olmadan) veya TCP kullanın. Ani yoğunluklu ve kısa ömürlü istemciler için HTTP
yeterlidir ve tüm ters vekil (reverse proxy) sunucuları üzerinden sorunsuz çalışır.

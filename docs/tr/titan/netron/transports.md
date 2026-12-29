---
sidebar_position: 2
id: "tr/titan/netron/transports"
slug: "/tr/docs/titan/netron/transports"
title: "Taşıma Protokolleri"
description: "HTTP, WebSocket, TCP, Unix — hangisini seçmeli ve nasıl yapılandırmalı."
locale: "tr"
canonicalId: "titan/netron/transports"
canonicalSha256: "7fab247f93d7e835"
---

# Taşıma Protokolleri {#transports}

Taşıma protokolü, Netron'un kullandığı hat (wire) protokolüdür. Dördü yerleşik olarak
gelir; her biri isteğe bağlı olarak etkinleştirilir. Aynı `@Service` sınıfına,
aynı çağrı kuralı ve aynı ara yazılım (middleware) yığınıyla bağladığınız
herhangi bir taşıma protokolü üzerinden erişilebilir.

## Dört taşıma protokolü {#the-four-transports}

| Taşıma Protokolü | En uygun kullanım alanı                                   | Gecikme  | Veri Aktarım Hızı | Akış (Streaming) |
| ---------------- | --------------------------------------------------------- | -------- | ----------------- | ---------------- |
| HTTP             | Tarayıcılar, REST entegrasyonları, ters vekil ortamları   | Orta     | Düşük–orta        | Hayır            |
| WebSocket        | Tarayıcı abonelikleri, kalıcı istemci oturumları          | Düşük    | Yüksek            | Evet             |
| TCP              | Küme içi servisten servise iletişim                       | En düşük | En yüksek         | Evet             |
| Unix             | Sidecar'lar, CLI ↔ daemon, düşük ek yüklü yerel IPC       | En düşük | En yüksek         | Evet             |

## Taşıma protokollerini yapılandırma {#configuring-transports}

Taşıma protokollerini uygulamanın `Netron` örneğine **başlatmadan
önce** kaydedin. `registerTransportServer` bir sunucu yapılandırmasını saklar;
`app.start()` ise kayıtlı dinleyicileri başlatır:

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
// WebSocket / TCP / Unix transports auto-register in Node (and are also
// directly importable from `@omnitron-dev/titan/netron/transport/websocket`,
// `/transport/tcp`, and `/transport/unix`). HTTP must be registered explicitly.

const app = await Application.create(AppModule);
const netron = app.netron!;

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http',      { name: 'api',  options: { port: 3000 } });
netron.registerTransportServer('websocket', { name: 'ws',   options: { port: 3001 } });
netron.registerTransportServer('tcp',       { name: 'tcp',  options: { port: 4001 } });
netron.registerTransportServer('unix',      { name: 'sock', options: { path: '/tmp/myapp.sock' } });
await app.start();
```

`registerTransportServer(name, { name, options })` bir taşıma protokolü
anahtarı, bir sunucu etiketi ve bir `options` nesnesi (`{ host?, port?, path?, … }`) alır.
Yalnızca başlattığınız taşıma protokolleri bağlanır. Kısıtlanmamış olarak yayınlanan bir
servise bağlı olan her taşıma protokolü üzerinden erişilebilir. Uzak erişim yüzeyini
servis veya üye bildiriminde kısıtlayın:

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

Etkin yüzey, servis ve üye kısıtlamalarının kesişimidir.
`transports` alanının atlanması hiçbir kısıtlama eklemez; `[]` ise tüm uzak taşıma protokollerini reddeder.
`ws`, `websocket` olarak normalize edilir. Özel taşıma protokolleri, bir dinleyici etiketi değil
kendi uygulamalarının `name` değerini kullanır. Geçersiz bildirimler yayınlama sırasında başarısız olur.
Kısıtlamalar dinleyici başlatmaz ve kimlik doğrulama ile izinlerin yerini almaz.

Gelen taşıma protokolünü sunucu belirler. Bir istek başlığı veya RPC argümanı
başka bir taşıma protokolü kimliği seçemez. HTTP çağrıları ve toplu işlemler (batch), kalıcı
yöntem çağrıları ve özellik (property) işlemleri aynı sınırı uygular. Keşif (discovery),
OpenAPI ve döndürülen iç içe servis arayüzleri karşılık gelen yüzeyi gösterir;
bilinen bir servis adını veya tanım kimliğini çağırmak bunu atlatmaz. Güvenilir
süreç içi çağrılar yerel işlemler olarak kalır.

Arayüz keşfi bir taşıma protokolü kısıtlaması nedeniyle reddedilirse, istemci
bilinmeyen bir servisle aynı servis bulunamadı yanıtını alır. Sunucu; istenen servisi,
eş (peer) kimliğini ve gerçek gelen taşıma protokolünü içeren bir uyarı günlüğü kaydeder;
böylece operatörler, özel bir servisi çağırana ifşa etmeden reddedilen bir rotayı
eksik bir yayından ayırt edebilir.

İletilen (forwarded) tanımlar isteğe bağlı taşıma protokolü kısıtlamaları taşır. Bir ağ geçidi (gateway)
bunları genişletemez; bu alanlar olmadan daha eski yayıncılardan gelen tanımlar taşıma protokolüne
göre kısıtlanmamış olarak kalır. Uzaktan iletim ayrıca açık bir
[ağ geçidi ACL'i](./authentication.md#forwarding-through-a-gateway) gerektirir.

## Hangisini ne zaman seçmeli {#when-to-choose-what}

### HTTP {#http}

Şu durumlarda HTTP'yi seçin:

- Tarayıcılar servisinizi doğrudan çağırıyorsa. (Yalnızca akış veya uzun ömürlü
  oturumlara ihtiyacınız varsa WebSocket kullanın.)
- İstemci ile sunucu arasında bir ters vekil (NGINX, Cloud Load
  Balancer, K8s Ingress) bulunuyorsa. HTTP/1.1 bunların içinden özel bir
  yapılandırma olmadan geçer.
- curl ile hata ayıklanabilir uç noktalar istiyorsanız.

Maliyet: çağrı başına HTTP çerçeveleme ek yükü (~50–200 µs). İnsan odaklı
trafik için ihmal edilebilir düzeydedir; servisten servise sıcak yollar (hot paths) için önemlidir. Node.js üzerinde
`HttpNativeServer`, küçük HTTP `200` `application/json` `/netron/invoke`
yanıtlarını (`<= 4096` karakter, `content-encoding` olmadan) bir Web
`ReadableStream` içine sarmak yerine geri basınç (backpressure) boşaltmasıyla doğrudan
`ServerResponse` nesnesine yazar.

### WebSocket {#websocket}

Şu durumlarda WebSocket'i seçin:

- Sunucu itmesine (abonelikler, uzun ömürlü olaylar) ihtiyacınız varsa.
- Kalıcı oturumlara ihtiyacınız varsa (kimlik doğrulama bağlantı başına bir kez kurulur,
  birçok çağrıda yeniden kullanılır).
- Tarayıcıdan düşük çağrı başı ek yükü istiyorsanız.

Maliyet: sunucuda bağlantı durumu (connection state) tutulması. WebSocket durum bilgisi tutar (stateful);
pod başına bir bağlantı sınırı uygulanır.

### TCP {#tcp}

Şu durumlarda TCP'yi seçin:

- Küme içinde, özel bir ağ arkasında sunucudan sunucuya iletişim kuruyorsanız.
- Mümkün olan en düşük gecikmeye ihtiyacınız varsa.
- Bir ters vekile ihtiyacınız yoksa (TCP, çoğu yalnızca HTTP destekleyen
  vekilden geçmez).

Maliyet: eş çifti başına bir kalıcı TCP bağlantısı. RPC çağrıları bu bağlantı üzerinde
çoğullanır (multiplexed); ek bir bağlantı havuzuna gerek yoktur.

### Unix soketleri {#unix-sockets}

Şu durumlarda Unix'i seçin:

- Aynı ana makinedeki iki sürecin iletişim kurması gerekiyorsa (sidecar deseni,
  CLI ↔ daemon).
- Dosya sistemi izinleri aracılığıyla işletim sistemi düzeyinde erişim kontrolü istiyorsanız.
- Sıfır TCP/TLS ek yükü istiyorsanız.

Sınırlama: yalnızca aynı ana makine içindedir. Omnitron CLI, yerel denetleyicilerle
konuşmak için Unix soketlerini kullanır.

## Taşıma protokolü seçenekleri — ortak {#transport-options--common}

Tüm taşıma protokolleri ortak bir `TransportOptions` temelini genişletir
(`netron/transport/types.ts`). En sık kullanılan alanlar:

| Seçenek             | Varsayılan                                                 | Etki                                                                     |
| ------------------- | ---------------------------------------------------------- | ------------------------------------------------------------------------ |
| `port` / `path`     | —                                                          | Nerede dinleneceği (sunucu `options` üzerinden ayarlanır)                |
| `host`              | `'0.0.0.0'` (TCP/WS), `'localhost'` (HTTP)                 | Bağlanılacak arayüz                                                      |
| `maxPacketSize`     | `16 * 1024 * 1024` (16 MiB)                                | Gelen bir pakette kod çözmeden önce kontrol edilen kesin üst sınır       |
| `connectTimeout`    | `10_000`                                                   | İstemci ve sunucuda taşıma kurulumu ve eş selamlama zaman aşımı          |
| `requestTimeout`    | `5_000` (temel); `HttpNativeServer` üzerinde `30_000` (`0` devre dışı bırakır) | İstek başına zaman aşımı                            |
| `streamTimeout`     | `30_000`                                                   | Boşta kalan akış zaman aşımı                                             |
| `keepAlive`         | `{ enabled?, interval?, timeout? }`                        | Keepalive yapılandırma nesnesi                                           |
| `compression`       | `false`                                                    | İleti sıkıştırmasını etkinleştir                                         |

Taşıma protokolüne özgü seçenekler bunun üzerine katmanlanır:

- **WebSocket** — `maxPayload`, `perMessageDeflate`, `handshakeTimeout`,
  `protocols`, `pathPrefix`.
- **TCP** — `noDelay` (Nagle'ı devre dışı bırak), `keepAliveDelay`, `allowHalfOpen`.
- **HTTP** — `cors`, `maxRequestSize` (örneğin `'10mb'`),
  `keepAliveTimeout`, `customRoutes`, `maxAsyncGeneratorItems`,
  `pathPrefix`.

Birleşik bir `maxPayloadBytes` / `keepAliveMs` /
`connectionTimeoutMs` seçeneği **yoktur** — bu adlar mevcut değildir; yukarıdaki
gerçek adları kullanın.

## HTTP ve WebSocket arasında istek bütçesini paylaşma {#share-a-request-budget-across-http-and-websocket}

Süreç başına bir sınırlayıcı (limiter) oluşturun ve aynı istemcilere hizmet veren dinleyicilere aynı nesneyi geçin. Bir istemci anahtarı, her iki taşıma protokolü genelinde tek bir sabit pencereye sahiptir. Sınırlayıcı ayrıca tüm istemciler için de bir sabit pencereye sahiptir. Her pencere ilk kabul edilen istekle başlar ve `windowMs` sonrasında sıfırlanır.

```typescript
import { TransportRequestLimiter } from '@omnitron-dev/titan/netron';

const requestLimiter = new TransportRequestLimiter({
  enabled: true, windowMs: 60_000, maxRequests: 300, globalMaxRequests: 2_000,
});
netron.registerTransportServer('http', {
  name: 'api', options: { host: '127.0.0.1', port: 8010, requestLimiter },
});
netron.registerTransportServer('websocket', {
  name: 'events', options: { host: '127.0.0.1', port: 8011, requestLimiter },
});
```

HTTP, gövdeyi okumadan önce bir birim ayırır. N çağrılık bir toplu işlem (batch), ilk işleyici çalışmadan önce N−1 birim daha gerektirir. Toplu işlem kalan kotayı aşarsa, gelen istek yine de sayılır ve hiçbir işleyici çalışmaz. Bir WebSocket açmak ve bir çağrı ya da görev başlatmak da birer birim tüketir. Pencere dolduğunda halihazırda yürütülmekte olan isteklerin yanıtları tamamlanabilir.

Varsayılan anahtar uzak soket adresidir. `trustProxy` seçeneğini yalnızca, sıradan isteklerde ve yükseltmelerde (upgrade) iletme başlıklarının (forwarding headers) üzerine yazan güvenilir bir vekil aracılığıyla münhasıran erişilebilen bir dinleyicide etkinleştirin. Kotası dolmuş bir HTTP isteği veya yükseltmesi `429` ve saniye cinsinden `Retry-After` alır (bunu `HttpClient`, ikinci bir gönderim yapmadan `retryAfterMs` olarak ayrıştırır; paylaşılan `RetryManager` varsayılan ilkesi, bir işleyici yazma işlemini onayladıktan sonra `429` döndürebileceğinden, HTTP `429`'u otomatik olarak yeniden denemeden önce `idempotent: true` gerektirir). Hem istemci başına pencere hem de genel pencere aynı anda tükendiğinde, sınırlayıcı her iki bütçeden de harcama yapmadan reddi `clientRefusals` altında bir kez sayar, `limit: maxRequests` bildirir ve `retryAfter` her iki pencereyi de kapsayacak şekilde `resetAt = Math.max(client.resetAt, global.resetAt)` hesaplar.

Canlı kabul toplamlarını `totals` altında incelemek için `requestLimiter.getStats()` çağırın: `{ admitted, refunded, clientRefusals, globalRefusals }` (oluşturulmadan veya dört sayacın tümünü `0`'a sıfırlayan son `destroy()` çağrısından bu yana kabul edilen/iade edilen maliyet birimlerini ve retleri sayar). Kurulmuş bir WebSocket üzerinde çağırıcı bir Netron hız sınırı (rate-limit) hatası alır. Bir sonraki çerçevesini iletemeyen bir akış veya reddi henüz beklemedeyken göndermeye devam eden bir eş, WebSocket 1013 koduyla kapanır. Bu kapanışı sınırlı yeniden bağlanma geri çekilmesi (bounded reconnect backoff) ile ele alın. İsteğe bağlı `whitelist` üzerindeki bir anahtar her iki üst sınırı da atlar. Ayrı daemon süreçleri bağımsız pencereler tutar. Taşıma kabulünden sonra yöntem yetkilendirmesi yine de uygulanır.

## Bağlantı sınırları ve yaşam döngüsü {#connection-limits-and-lifecycle}

`Netron`, `maxTotalConnections` (varsayılan **100**) ve
`maxConnectionsPerPeer` (varsayılan **10**) sınırlarını tek bir bağlantı yöneticisi üzerinden uygular. Bekleyen
gelen selamlamalar (greetings) kapasite işgal eder. Giden HTTP eş tutamaçları da sayılır;
gelen HTTP istekleri kendi taşıma ara yazılımı sınırlarını kullanır. Bu ayarların yalnızca
uyarı verdiği daha eski bir sürümden yükseltme yapmadan önce sınırları ölçülen en yüksek eşzamanlılığa göre yapılandırın.

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()` gerçek bağlantıları, eş başına sayıları
ve taşıma bayt toplamlarını bildirir. Yuvalar; bağlantı kesilmesi, reddedilen el sıkışma (handshake)
ve kapatma sırasında (hiçbir zaman dinleyen bir sunucu başlatmayan istemciler dahil) serbest bırakılır.

Bir eş kimliği (peer ID) bir kimlik doğrulama **değil**, bir yönlendirme kimliğidir. Gelen selamlamalar
halihazırda bağlı olan bir kimliğin yerini alamaz. Her eşzamanlı kimliği doğrulanmış sorumlu (principal)
için ayrı bir `Netron` örneği kullanın; aynı sunucuda kimliğini yeniden kullanmadan önce
eski bağlantıyı kesin. Kimlikler boşluk/kontrol karakterleri olmadan 256 karakterle sınırlıdır.
Bir selamlama 4096 bayta sığmalı ve `connectTimeout` içinde tamamlanmalıdır.

Netron, yeniden bağlanmayı eş el sıkışmasıyla birlikte yönetir. Sahip olduğu soketler için
ham taşıma yeniden bağlanması devre dışı bırakılarak rekabet eden kurtarma döngüleri önlenir. Netron'u durdurmak
bekleyen el sıkışmaları ve yeniden bağlanmaları iptal eder; geç gelen sonuçlar kapatılır.

Başlatma yalnızca yapılandırılan her sunucu taşıma protokolü kullanılabilir olduğunda ve
başlatıldığında başarılı olur. Herhangi bir dinleyici başarısız olursa Netron diğer fabrikaların (factories) sonuçlanmasını bekler,
ardından oluşturulan tüm dinleyicileri ve bağlantıları `stop()` ile aynı temizleme yolu üzerinden kapatır.
Geç kalan bir fabrika, başarısız bir başlatmanın arkasında açık bir soket bırakamaz.
WebSocket hazırlığı, ana makine çözümlemesi ve harici bir HTTP sunucusu dahil olmak üzere
yerel dinleyiciyi bekler. Bağlama (bind) hataları, hazır bir bağdaştırıcı döndürmek yerine başlatmayı reddeder.
Seçeneklerde veya bir `ws://host:0` adresinde `0` portu, işletim sisteminden boş bir port ister;
hiçbir zaman protokol varsayılanını seçmez.
Eşzamanlı `stop()` bu yaşam döngüsüne katılır; temizleme çalışırken yeni bir `start()` veya `connect()`
reddedilir. Yapılandırma, yeniden deneme için kullanılabilir durumda kalır.

Bir kapatma hatası, temiz bir durdurma olarak değerlendirilmek yerine raporlanır. Diğer kaynaklar
yine de serbest bırakılır; başarısız dinleyiciler `stop()` işlevinin yeniden deneyebilmesi için kayıtlı kalır.
`start()`, eksik bir temizleme tarafından bırakılan bir dinleyici üzerinde hazır olduğunu iddia edemez.
Yeniden denemeden önce orijinal başlatma hatasını ve varsa temizleme hatalarını inceleyin.

Kalıcı RPC bağlantıları, bağlantı kesilene kadar kiralanmış (leased) olarak kalır. Havuz boyutu, boşta temizleme
ve havuz kalp atışı (heartbeat) seçenekleri, doğrudan `connectionManager` üzerinden yönetilen
kiralanmamış yedek bağlantılar için geçerlidir; ek RPC soketleri oluşturmazlar ve aksi halde
boşta duran kalıcı bir eşi tahliye etmezler. Taşıma keepalive mekanizması kendi canlılığını yönetir.

## TLS {#tls}

Netron taşıma protokolleri şu anda yerleşik bir TLS/`tls`
seçeneği sunmamaktadır. TLS'yi sürecin önündeki yük dengeleyicide (load balancer), ingress üzerinde veya ters vekilde
sonlandırın — HTTP ve WebSocket bunların içinden sorunsuz geçer.
Ana makineler arasında TCP için bunu özel bir ağ veya tünel üzerinden çalıştırın.

Unix soketleri taşıma şifrelemesine ihtiyaç duymaz; erişim kontrolleri
dosya sistemi izinleridir.

## Aynı servis, birden fazla aktarım — neler değişir? {#same-service-multiple-transports--what-changes}

Servis kodunda hiçbir şey değişmez. Aynı yönlendirme (dispatch) mantığı, aynı ara katman yazılımı
yığını, aynı hata eşleme. Aktarım katmanı metot gövdesi için görünmezdir.

İstemci tarafında birkaç fark vardır:

- **Tarayıcı** yalnızca HTTP ve WebSocket kullanabilir.
- **Akış (streaming) metotları** (`AsyncIterable<T>` döndürenler) WS, TCP
  veya Unix gerektirir — HTTP akış yapamaz.
- **WS bağlantı durumu** çağrılar arasında kalıcıdır. Başlangıçtaki kimlik bilgisi
  her çağrıdan önce yeniden doğrulanır; iptal ve rol değişiklikleri bağlantı
  anında dondurulmaz. HTTP ise her istekte kimlik doğrulaması yapar.

## Aktarım kayıt defteri {#the-transport-registry}

Aktarımlar takılabilir (pluggable) yapıdadır. **Her `Netron` örneği kendi kayıt
defterine sahiptir** (yapıcıda `new TransportRegistry()`), ve bu kayıt defteri
`tcp`, `ws`/`websocket` ile `unix` aktarımlarını otomatik olarak kaydeder. Kendi
aktarımınızı, aktarım arayüzünü uygulayarak ve bunu **örnek üzerinde** kaydederek
ekleyebilirsiniz:

```typescript
import { Netron } from '@omnitron-dev/titan/netron';
// ITransport ships from the http entry point — that is currently its only
// public path, though the interface itself is transport-agnostic.
import type {
  ITransport, ITransportConnection, ITransportServer,
  TransportOptions, TransportAddress,
} from '@omnitron-dev/titan/netron/transport/http';

class QuicTransport implements ITransport {
  readonly name = 'quic';
  readonly capabilities = {
    streaming: true, bidirectional: true, binary: true,
    reconnection: true, multiplexing: true, server: true,
  };

  async connect(address: string, options?: TransportOptions): Promise<ITransportConnection> {
    throw new Error('not implemented');
  }
  async createServer(options?: TransportOptions): Promise<ITransportServer> {
    throw new Error('not implemented');
  }
  isValidAddress(address: string) { return address.startsWith('quic://'); }
  parseAddress(address: string): TransportAddress {
    return { protocol: 'quic', host: 'localhost', port: 4433 };
  }
}

// registerTransport takes a *factory*, not the class itself.
netron.registerTransport('quic', () => new QuicTransport());
netron.registerTransportServer('quic', { name: 'quic', options: { port: 4433 } });
```

`registerTransportServer`, ad daha önce kaydedilmemişse `NotFound` fırlatır;
bu nedenle iki çağrı sıralı olmalıdır.

Özel aktarımları, bunları sunan her Netron örneğine kaydedin. Aktarım kayıt defterinin sahibi örneğin kendisidir.

## Çalışma zamanları arası aktarım kullanılabilirliği {#cross-runtime-transport-availability}

| Çalışma Zamanı | HTTP | WebSocket | TCP | Unix |
| -------------- | ---- | --------- | --- | ---- |
| Node           | ✓    | ✓         | ✓   | ✓    |
| Bun            | ✓    | ✓         | ✓   | ✓    |
| Deno           | ✓    | ✓         | ✓   | ✓    |
| Tarayıcı       | ✓    | ✓         | —   | —    |

Yeni bir `Netron` örneği zaten `tcp`, `ws`/`websocket` ve `unix` aktarımlarına sahiptir.
**HTTP hiçbir zaman otomatik olarak kaydedilmez** — bir HTTP sunucusu başlatmadan
önce bunu örnek üzerine kaydedin:

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

Tarayıcılar için [Netron tarayıcı istemcisini](../../frontend/netron/browser.md) kullanın.

## HTTP hataları ve zaman sınırları {#http-failures-and-deadlines}

Titan ve tarayıcı istemcisi, HTTP hatalarını aynı `netron-protocol` sözleşmesi
üzerinden çözer. Sayısal, ondalık dizge ve paylaşılan sembolik kodlar; eş (peer),
doğrudan bağlantı ve istek başına ipucu yollarında kategorilerini korur.
Bilinmeyen uygulama sembolleri, kategori olarak HTTP başarısızlık durumuyla birlikte
`details.errorCode` içinde kalır. İstek, korelasyon ve izleme (trace) başlıkları
çözümleme sonrasında da korunur. Bir 401/403 reddi, dahili bir hataya veya yeniden
denenebilir bir kesintiye dönüşmemelidir.

Bir istek zaman sınırı (deadline) hem yanıt başlıklarını hem de gövde tüketimini
kapsar. Eşzamanlı her isteğin kendi iptal denetleyicisi vardır; bağlantıyı kapatmak
bekleyen tüm istekleri iptal eder. `connection.send()` üzerinden gönderilen geçerli
bir istek, aktarım hatalarını ve uzak retleri çağırana iletir. Zaman aşımı, onayın
alınmadığı anlamına gelir; uzak bir mutasyonun geri alındığı anlamına gelmez.

## Anti-kalıplar {#anti-patterns}

- **Varsayılan olarak dört aktarımın tümünü bağlamak.** Açık olan her aktarım
  bir port ve bir saldırı yüzeyidir. Yalnızca gerekenleri bağlayın.
- **Servisten servise yoğun (hot) yollar için HTTP kullanmak.** Çağrı başına çerçeveleme
  maliyeti baskın hale gelir. Küme içinde TCP veya WS kullanın.
- **Kısa ömürlü istemciler için WebSocket kullanmak.** Bağlanan, tek bir çağrı
  yapıp bağlantıyı kesen kısa ömürlü bir istemci, bağlantı kurulum maliyetini
  tekrar tekrar öder. HTTP daha basittir.
- **Paket tavanını 16 MiB varsayılanında bırakmak.** `maxPacketSize` (ve HTTP'nin
  `maxRequestSize`) değerini sözleşmenizin gerçekten ihtiyaç duyduğu boyuta düşürün —
  bu, güvenilmeyen eş aktarımlarında kazara oluşabilecek bellek büyütme
  sorunlarına karşı koruma sağlar.

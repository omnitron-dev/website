---
sidebar_position: 2
id: "tr/titan/netron/transports"
slug: "/tr/docs/titan/netron/transports"
title: "Aktarım Protokolleri"
description: "HTTP, WebSocket, TCP, Unix — nasıl seçilir ve nasıl yapılandırılır."
locale: "tr"
canonicalId: "titan/netron/transports"
canonicalSha256: "3bfd744d8d648b5a"
---

# Aktarım Protokolleri {#transports}

Aktarım (transport), Netron'un haberleşmek için kullandığı ağ protokolüdür. Dört tanesi yerleşik olarak gelir; her biri isteğe bağlı olarak etkinleştirilir. Aynı `@Service` sınıfına, bağladığınız herhangi bir aktarım üzerinden aynı çağrı kuralı ve aynı ara yazılım (middleware) yığınıyla erişilebilir.

## Dört aktarım protokolü {#the-four-transports}

| Aktarım   | En uygun kullanım                                   | Gecikme  | Aktarım hızı | Akış (Streaming) |
| --------- | --------------------------------------------------- | -------- | ------------ | ---------------- |
| HTTP      | Tarayıcılar, REST entegrasyonları, ters proxy ortamları | Orta     | Düşük–orta   | Hayır            |
| WebSocket | Tarayıcı abonelikleri, kalıcı istemci oturumları    | Düşük    | Yüksek       | Evet             |
| TCP       | Küme içi servisler arası iletişim                   | En düşük | En yüksek    | Evet             |
| Unix      | Sidecar'lar, CLI ↔ daemon, düşük ek yüklü yerel IPC | En düşük | En yüksek    | Evet             |

## Aktarım protokollerini yapılandırma {#configuring-transports}

Aktarım protokollerini, uygulamanın `Netron` örneğine **başlatmadan önce** kaydedin. `registerTransportServer` bir sunucu yapılandırmasını saklar; `app.start()` ise kayıtlı dinleyicileri başlatır:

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

`registerTransportServer(name, { name, options })` bir aktarım anahtarı, bir sunucu etiketi ve bir `options` nesnesi (`{ host?, port?, path?, … }`) alır. Yalnızca başlattığınız aktarımlar bağlanır. Kısıtlanmamış olarak yayımlanan bir servise, bağlı olan her aktarım üzerinden erişilebilir. Servisin uzak erişim yüzeyini servis veya üye bildiriminde kısıtlayın:

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

Geçerli yüzey, servis ve üye kısıtlamalarının kesişimidir. `transports` alanını belirtmemek hiçbir kısıtlama eklemez; `[]` ise tüm uzak aktarımları reddeder. `ws` değeri `websocket` olarak normalize edilir. Özel aktarımlar, bir dinleyici etiketi yerine kendi uygulamalarının `name` değerini kullanır. Geçersiz bildirimler yayımlama sırasında başarısız olur. Kısıtlamalar dinleyicileri başlatmaz veya kimlik doğrulama ve izinlerin yerini almaz.

Giriş aktarımını sunucu belirler. Bir istek başlığı veya RPC argümanı başka bir aktarım kimliği seçemez. HTTP çağrıları ve toplu istekler (batch), kalıcı metot çağrıları ve özellik (property) işlemleri aynı sınırı uygular. Keşif (discovery), OpenAPI ve döndürülen iç içe servis arayüzleri karşılık gelen yüzeyi gösterir; bilinen bir servis adını veya tanım kimliğini (definition ID) çağırmak bu sınırı aşmaz. Güvenilir süreç içi (in-process) çağrılar yerel işlem olarak kalır.

Arayüz keşfi bir aktarım kısıtlaması nedeniyle reddedilirse, istemci bilinmeyen bir servis için aldığı servis bulunamadı yanıtının aynısını alır. Sunucu; istenen servisi, eş kimliğini (peer ID) ve gerçek giriş aktarımını içeren bir uyarı günlüğü kaydeder; böylece operatörler çağırana gizli bir servisi ifşa etmeden reddedilen bir rotayı eksik bir yayımdan ayırt edebilir.

Yönlendirilen tanımlar isteğe bağlı aktarım kısıtlamaları taşır. Bir ağ geçidi (gateway) bunları genişletemez; bu alanları içermeyen eski yayımcılardan gelen tanımlar aktarım açısından kısıtlanmamış olarak kalır. Uzak yönlendirme ayrıca açık bir [ağ geçidi ACL](./authentication.md#forwarding-through-a-gateway) gerektirir.

## Ne zaman hangisi seçilmeli {#when-to-choose-what}

### HTTP {#http}

HTTP'yi şu durumlarda seçin:

- Tarayıcılar servisinizi doğrudan çağırıyorsa. (Yalnızca akış veya uzun ömürlü oturumlara ihtiyacınız varsa WebSocket kullanın.)
- İstemci ile sunucu arasında bir ters proxy bulunuyorsa (NGINX, Cloud Load Balancer, K8s Ingress). HTTP/1.1 bunlar üzerinden özel bir yapılandırma olmadan geçer.
- curl ile hata ayıklanabilen uç noktalar (endpoint) istiyorsanız.

Maliyet: çağrı başına HTTP çerçeveleme ek yükü (~50–200 µs). İnsan kaynaklı trafik için ihmal edilebilir düzeydedir; servisler arası yoğun yollarda (hot path) ise belirgindir. Node.js üzerinde `HttpNativeServer`, küçük HTTP `200` `application/json` `/netron/invoke` yanıtlarını (`<= 4096` karakter, `content-encoding` olmadan) bir Web `ReadableStream` içine sarmak yerine geri basınç (backpressure) boşaltmasıyla doğrudan `ServerResponse` nesnesine yazar.

### WebSocket {#websocket}

WebSocket'i şu durumlarda seçin:

- Sunucudan istemciye veri itme (server-push; abonelikler, uzun ömürlü olaylar) gerekiyorsa.
- Kalıcı oturumlara ihtiyacınız varsa (bağlantı başına bir kez kimlik doğrulama kurulumu yapılıp birçok çağrıda yeniden kullanılır).
- Tarayıcıdan çağrı başına düşük ek yük istiyorsanız.

Maliyet: sunucuda bağlantı durumu tutulması. WebSocket durum bilgisi tutar (stateful); pod başına bir bağlantı sınırı uygulanır.

### TCP {#tcp}

TCP'yi şu durumlarda seçin:

- Özel bir ağın arkasında, küme içi sunucudan sunucuya iletişim kuruyorsanız.
- Mümkün olan en düşük gecikmeye ihtiyacınız varsa.
- Ters proxy'ye ihtiyacınız yoksa (TCP, yalnızca HTTP destekleyen çoğu proxy'den geçmez).

Maliyet: eş çifti başına bir kalıcı TCP bağlantısı. RPC çağrıları bu bağlantı üzerinden çoğullanır (multiplexed); ek bir bağlantı havuzuna gerek yoktur.

### Unix soketleri {#unix-sockets}

Unix'i şu durumlarda seçin:

- Aynı ana makinedeki iki sürecin iletişim kurması gerekiyorsa (sidecar deseni, CLI ↔ daemon).
- Dosya sistemi izinleri aracılığıyla işletim sistemi düzeyinde erişim kontrolü istiyorsanız.
- Sıfır TCP/TLS ek yükü istiyorsanız.

Sınırlama: yalnızca aynı ana makineyle sınırlıdır. Omnitron CLI, yerel süpervizörlerle konuşmak için Unix soketlerini kullanır.

## Aktarım seçenekleri — ortak {#transport-options--common}

Tüm aktarımlar ortak bir `TransportOptions` temelini (`netron/transport/types.ts`) genişletir. En sık kullanılan alanlar:

| Seçenek             | Varsayılan                                 | Etki                                                                     |
| ------------------- | ------------------------------------------ | ------------------------------------------------------------------------ |
| `port` / `path`     | —                                          | Dinlenecek konum (sunucu `options` üzerinden ayarlanır)                  |
| `host`              | `'0.0.0.0'` (TCP/WS), `'localhost'` (HTTP) | Bağlanılacak ağ arayüzü                                                  |
| `maxPacketSize`     | `16 * 1024 * 1024` (16 MiB)                | Gelen bir paket için kesin üst sınır; çözümlemeden (decode) önce denetlenir |
| `connectTimeout`    | `10_000`                                   | İstemci ve sunucuda aktarım kurulumu ve eş selamlama (greeting) zaman aşımı |
| `requestTimeout`    | `5_000`                                    | İstek başına zaman aşımı                                                 |
| `streamTimeout`     | `30_000`                                   | Boşta kalan akış zaman aşımı                                             |
| `keepAlive`         | `{ enabled?, interval?, timeout? }`        | Keepalive yapılandırma nesnesi                                           |
| `compression`       | `false`                                    | İleti sıkıştırmasını etkinleştir                                         |

Aktarıma özgü seçenekler bunun üzerine eklenir:

- **WebSocket** — `maxPayload`, `perMessageDeflate`, `handshakeTimeout`, `protocols`, `pathPrefix`.
- **TCP** — `noDelay` (Nagle'ı devre dışı bırak), `keepAliveDelay`, `allowHalfOpen`.
- **HTTP** — `cors`, `maxRequestSize` (ör. `'10mb'`), `keepAliveTimeout`, `customRoutes`, `maxAsyncGeneratorItems`, `pathPrefix`.

Birleştirilmiş bir `maxPayloadBytes` / `keepAliveMs` / `connectionTimeoutMs` seçeneği **yoktur** — bu adlar mevcut değildir; yukarıdaki gerçek adları kullanın.

## HTTP ve WebSocket arasında istek bütçesi paylaşma {#share-a-request-budget-across-http-and-websocket}

Süreç başına bir sınırlayıcı (limiter) oluşturun ve aynı istemcilere hizmet veren dinleyicilere aynı nesneyi geçirin. Bir istemci anahtarının her iki aktarım boyunca tek bir sabit penceresi vardır. Sınırlayıcı ayrıca tüm istemciler için de tek bir sabit pencereye sahiptir. Her pencere, kabul edilen ilk istekle başlar ve `windowMs` sonrasında sıfırlanır.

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

HTTP, gövdeyi okumadan önce bir birim ayırır. N çağrılık bir toplu istek (batch), ilk işleyici (handler) çalışmadan önce ek olarak N−1 birim daha gerektirir. Toplu istek kalan kotayı aşarsa giriş isteği yine de sayılır ve hiçbir işleyici çalışmaz. Bir WebSocket açmak ve bir çağrı ya da görev başlatmak her biri birer birim tüketir. Pencere dolduğunda, halihazırda işlemde olan isteklerin yanıtları tamamlanabilir.

Varsayılan anahtar uzak soket adresidir. `trustProxy` seçeneğini yalnızca, normal isteklerde ve protokol yükseltmelerinde (upgrade) yönlendirme başlıklarını üzerine yazan güvenilir bir proxy üzerinden erişilebilen dinleyicilerde etkinleştirin. Kotası tükenmiş bir HTTP isteği veya yükseltmesi `429` ve saniye cinsinden `Retry-After` alır (`HttpClient` bunu ikinci bir gönderim yapmadan `retryAfterMs` değerine ayrıştırır; paylaşılan `RetryManager` varsayılan ilkesi, bir işleyici yazma işlemini tamamladıktan sonra da `429` döndürebileceğinden HTTP `429` yanıtını otomatik olarak yeniden denemeden önce `idempotent: true` olmasını gerektirir). Hem istemci başına pencere hem de genel pencere aynı anda tükendiğinde, sınırlayıcı reddi her iki bütçeden de harcamadan `clientRefusals` altında bir kez sayar, `limit: maxRequests` bildirir ve `retryAfter` değerinin her iki pencereyi de kapsaması için `resetAt = Math.max(client.resetAt, global.resetAt)` hesaplamasını yapar.

Oluşturulmasından veya dört sayacı da `0` değerine sıfırlayan son `destroy()` çağrısından bu yana kabul edilen/iade edilen maliyet birimlerini ve retleri sayan `totals` altındaki canlı kabul toplamlarını (`{ admitted, refunded, clientRefusals, globalRefusals }`) incelemek için `requestLimiter.getStats()` çağrısı yapın. Kurulmuş bir WebSocket üzerinde çağıran taraf bir Netron hız sınırı hatası alır. Bir sonraki çerçevesini teslim edemeyen bir akış veya reddi hâlâ beklerken göndermeye devam eden bir eş, WebSocket kodu 1013 ile kapanır. Bu kapanışı sınırlı bir yeniden bağlanma geri çekilmesi (bounded reconnect backoff) ile yönetin. İsteğe bağlı `whitelist` üzerindeki bir anahtar her iki üst sınırı da atlar. Ayrı daemon süreçleri bağımsız pencereler tutar. Aktarım kabulünden sonra metot yetkilendirmesi yine uygulanır.

## Bağlantı sınırları ve yaşam döngüsü {#connection-limits-and-lifecycle}

`Netron`, tek bir bağlantı yöneticisi üzerinden `maxTotalConnections` (varsayılan **100**) ve `maxConnectionsPerPeer` (varsayılan **10**) sınırlarını uygular. Bekleyen gelen selamlamalar kapasiteyi doldurur. Giden HTTP eş tanıtıcıları (handle) da sayılır; gelen HTTP istekleri ise kendi aktarım ara yazılımı sınırlarını kullanır. Bu ayarların yalnızca uyarı verdiği eski bir sürümden yükseltme yapmadan önce sınırları ölçülen en yüksek eşzamanlılığa göre yapılandırın.

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()` gerçek bağlantıları, eş başına sayıları ve aktarım bayt toplamlarını raporlar. Hiçbir zaman dinleyen bir sunucu başlatmayan istemciler dahil olmak üzere bağlantı kesilmesinde, reddedilen el sıkışmada (handshake) ve kapatmada yuvalar (slot) serbest bırakılır.

Eş kimliği (peer ID) bir yönlendirme kimliğidir, **kimlik doğrulama değildir**. Gelen selamlamalar halihazırda bağlı olan bir kimliğin yerini alamaz. Eşzamanlı kimliği doğrulanmış her sorumlu (principal) için ayrı bir `Netron` örneği kullanın; aynı sunucuda kimliğini yeniden kullanmadan önce eski bağlantıyı kesin. Kimlikler boşluk veya kontrol karakteri içermeden 256 karakterle sınırlıdır. Bir selamlama 4096 bayta sığmalı ve `connectTimeout` süresi içinde tamamlanmalıdır.

Netron, eş el sıkışmasıyla birlikte yeniden bağlanmayı da yönetir. Kendi sahip olduğu soketler için ham aktarım yeniden bağlanması devre dışı bırakılarak rekabet eden kurtarma döngüleri önlenir. Netron'u durdurmak bekleyen el sıkışmaları ve yeniden bağlanmaları iptal eder; geç gelen sonuçlar kapatılır.

Başlatma yalnızca yapılandırılan her sunucu aktarımı kullanılabilir olduğunda ve başlatıldığında başarılı olur. Herhangi bir dinleyici başarısız olursa Netron diğer fabrikaların (factory) tamamlanmasını bekler, ardından oluşturulan tüm dinleyicileri ve bağlantıları `stop()` ile aynı temizleme yolu üzerinden kapatır. Geç tamamlanan bir fabrika başarısız bir başlatmanın arkasında açık bir soket bırakamaz. WebSocket hazırlığı; ana makine çözümlemesi ve harici bir HTTP sunucusu dahil olmak üzere yerel dinleyiciyi bekler. Bağlama (bind) hataları hazır bir bağdaştırıcı döndürmek yerine başlatmayı reddeder. Seçeneklerdeki veya `ws://host:0` adresindeki `0` portu işletim sisteminden boş bir port ister; hiçbir zaman protokol varsayılanını seçmez. Eşzamanlı `stop()` çağrıları bu yaşam döngüsüne katılır; temizleme sürerken yeni bir `start()` veya `connect()` çağrısı reddedilir. Yapılandırma yeniden deneme için kullanılabilir kalır.

Kapatma başarısızlığı temiz bir durdurma olarak kabul edilmek yerine raporlanır. Diğer kaynaklar yine de serbest bırakılır; `stop()` çağrısının yeniden deneyebilmesi için başarısız olan dinleyiciler kayıtlı kalır. `start()`, tamamlanmamış bir temizlemeden kalan bir dinleyici üzerinde hazır olduğunu iddia edemez. Yeniden denemeden önce özgün başlatma hatasını ve varsa temizleme hatalarını inceleyin.

Kalıcı RPC bağlantıları bağlantı kesilene kadar kiralanmış (leased) durumda kalır. Havuz boyutu, boşta temizleme ve havuz nabız (heartbeat) seçenekleri doğrudan `connectionManager` üzerinden yönetilen kiralanmamış yedek bağlantılar için geçerlidir; bunlar ne ek RPC soketleri oluşturur ne de bunun dışında boşta duran kalıcı bir eşi havuzdan çıkarır. Aktarım keepalive mekanizması kendi canlılığını yönetir.

## TLS {#tls}

Netron aktarımları şu anda yerleşik bir TLS/`tls` seçeneği sunmamaktadır. TLS sonlandırmasını sürecin önündeki yük dengeleyicide (load balancer), ingress'te veya ters proxy'de yapın — HTTP ve WebSocket bunların üzerinden sorunsuz geçer. Ana makineler arasındaki TCP için ise bunu özel bir ağ veya tünel üzerinden çalıştırın.

Unix soketlerinin aktarım şifrelemesine ihtiyacı yoktur; erişim kontrolleri dosya sistemi izinleriyle sağlanır.

## Aynı servis, birden fazla aktarım — ne değişir? {#same-service-multiple-transports--what-changes}

Servis kodunda hiçbir şey değişmez. Aynı yönlendirme mantığı, aynı ara yazılım
yığını, aynı hata eşlemesi geçerlidir. Aktarım, metot gövdesi için görünmezdir.

İstemci tarafında birkaç fark vardır:

- **Tarayıcı** yalnızca HTTP ve WebSocket kullanabilir.
- **Akış metotları** (`AsyncIterable<T>` döndürenler) WS, TCP veya Unix gerektirir — HTTP akış yapamaz.
- **WS bağlantı durumu** çağrılar boyunca korunur. Başlangıçtaki kimlik bilgisi
  her çağrıdan önce yeniden doğrulanır; iptal ve rol değişiklikleri bağlantı anında
  dondurulmaz. HTTP ise her istekte kimlik doğrulaması yapar.

## Aktarım kayıt defteri {#the-transport-registry}

Aktarımlar takılabilir (pluggable) yapıdadır. **Her `Netron` örneği kendi
kayıt defterine sahiptir** (yapıcı metotta `new TransportRegistry()`); bu defter
`tcp`, `ws`/`websocket` ve `unix` aktarımlarını otomatik olarak kaydeder. Aktarım
arayüzünü gerçekleyip **örnek üzerinde** kaydederek kendi aktarımınızı ekleyebilirsiniz:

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

`registerTransportServer`, ad önceden kaydedilmemişse `NotFound` hatası
fırlatır; bu nedenle bu iki çağrı sıralı yapılmalıdır.

Özel aktarımları, bunları sunan her Netron örneğine kaydedin. Örnek kendi aktarım kayıt defterine sahiptir.

## Çalışma zamanlarına göre aktarım kullanılabilirliği {#cross-runtime-transport-availability}

| Çalışma Zamanı | HTTP | WebSocket | TCP | Unix |
| -------------- | ---- | --------- | --- | ---- |
| Node           | ✓    | ✓         | ✓   | ✓    |
| Bun            | ✓    | ✓         | ✓   | ✓    |
| Deno           | ✓    | ✓         | ✓   | ✓    |
| Tarayıcı       | ✓    | ✓         | —   | —    |

Yeni bir `Netron` örneği halihazırda `tcp`, `ws`/`websocket` ve `unix` aktarımlarına sahiptir.
**HTTP hiçbir zaman otomatik olarak kaydedilmez** — bir HTTP sunucusu başlatmadan önce
bunu örnek üzerinde kaydedin:

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

Tarayıcılar için [Netron tarayıcı istemcisi](../../frontend/netron/browser.md) dokümanını kullanın.

## HTTP hataları ve zaman sınırları {#http-failures-and-deadlines}

Titan ve tarayıcı istemcisi, HTTP hatalarını aynı `netron-protocol` sözleşmesi
üzerinden çözer. Sayısal, ondalık dizge ve paylaşılan sembolik kodlar; eş (peer),
doğrudan bağlantı ve istek başına ipucu (per-request-hint) yollarında kategorilerini korur.
Bilinmeyen uygulama sembolleri, kategori olarak HTTP hata durumuyla birlikte `details.errorCode`
içinde kalır. İstek, korelasyon ve izleme (trace) başlıkları çözümleme sonrasında korunur.
401/403 reddi, bir iç hataya veya yeniden denenebilir bir kesintiye dönüşmemelidir.

Bir istek zaman sınırı hem yanıt başlıklarını hem de gövde tüketimini kapsar. Her
eşzamanlı isteğin kendi iptal denetleyicisi vardır; bağlantının kapatılması bekleyen
tüm istekleri iptal eder. `connection.send()` üzerinden gönderilen geçerli bir istek,
aktarım hatalarını ve uzak reddetmeleri çağırana iletir. Zaman aşımı, onayın
alınamadığı anlamına gelir; uzak taraftaki bir değişikliğin geri alındığı anlamına gelmez.

## Kaçınılması gereken pratikler {#anti-patterns}

- **Varsayılan olarak dört aktarımın tümünü bağlamak.** Açık olan her aktarım
  bir port ve bir saldırı yüzeyidir. Yalnızca gerekenleri bağlayın.
- **Servisler arası yoğun (hot path) yollarda HTTP kullanmak.** Çağrı başına
  çerçeveleme maliyeti baskın hale gelir. Küme içinde TCP veya WS kullanın.
- **Kısa ömürlü istemciler için WebSocket kullanmak.** Bağlanıp tek bir çağrı yapan
  ve bağlantıyı kesen kısa ömürlü bir istemci, bağlantı kurulum maliyetini tekrar
  tekrar öder. HTTP daha basittir.
- **Paket üst sınırını 16 MiB varsayılan değerinde bırakmak.** `maxPacketSize`
  (ve HTTP'nin `maxRequestSize`) değerini sözleşmenizin gerçekten ihtiyaç duyduğu
  boyuta indirin — bu, güvenilmeyen eş aktarımlarında kazara bellek büyümesine
  karşı koruma sağlar.

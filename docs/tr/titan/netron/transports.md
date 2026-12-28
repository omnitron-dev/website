---
sidebar_position: 2
id: "tr/titan/netron/transports"
slug: "/tr/docs/titan/netron/transports"
title: "Aktarım Protokolleri"
description: "HTTP, WebSocket, TCP, Unix — nasıl seçilir ve nasıl yapılandırılır."
locale: "tr"
canonicalId: "titan/netron/transports"
canonicalSha256: "7517a70b16ea8eb6"
---

# Aktarım Protokolleri {#transports}

Aktarım protokolü, Netron'un iletişim kurduğu hat protokolüdür. Dört tanesi yerleşik olarak gelir ve her biri isteğe bağlı olarak etkinleştirilir. Aynı `@Service` sınıfına bağladığınız herhangi bir aktarım protokolü üzerinden, aynı çağrı kuralı ve aynı ara katman (middleware) yığınıyla erişilebilir.

## Dört aktarım protokolü {#the-four-transports}

| Aktarım | En uygun kullanım | Gecikme | İş Hacmi | Akış |
| ------- | ----------------- | ------- | -------- | ---- |
| HTTP | Tarayıcılar, REST entegrasyonları, ters vekil (reverse proxy) ortamları | Orta | Düşük–orta | Hayır |
| WebSocket | Tarayıcı abonelikleri, kalıcı istemci oturumları | Düşük | Yüksek | Evet |
| TCP | Küme içi servisten servise iletişim | En düşük | En yüksek | Evet |
| Unix | Sidecar yapıları, CLI ↔ daemon, düşük ek yüklü yerel IPC | En düşük | En yüksek | Evet |

## Aktarım protokollerini yapılandırma {#configuring-transports}

Aktarım protokollerini **başlatmadan önce** uygulamanın `Netron` örneğine kaydedin. `registerTransportServer` bir sunucu yapılandırmasını saklar; `app.start()` kayıtlı dinleyicileri başlatır:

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

`registerTransportServer(name, { name, options })` bir aktarım anahtarı, bir sunucu etiketi ve bir `options` nesnesi (`{ host?, port?, path?, … }`) alır. Yalnızca başlattığınız aktarım protokolleri bağlanır. Kısıtlanmamış olarak yayımlanan bir servise bağlı olan her aktarım protokolü üzerinden erişilebilir. Uzak erişim yüzeyini servis veya üye bildiriminde kısıtlayabilirsiniz:

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

Etkin yüzey, servis ve üye kısıtlamalarının kesişimidir. `transports` alanını belirtmemek hiçbir kısıtlama eklemez; `[]` ise tüm uzak aktarım protokollerini reddeder. `ws`, `websocket` olarak normalleştirilir. Özel aktarım protokolleri, bir dinleyici etiketi değil kendi implementasyonlarının `name` değerini kullanır. Geçersiz bildirimler yayımlama sırasında başarısız olur. Kısıtlamalar dinleyicileri başlatmaz veya kimlik doğrulama ile izinlerin yerine geçmez.

Giriş aktarım protokolünü sunucu belirler. Bir istek başlığı veya RPC argümanı başka bir aktarım kimliği seçemez. HTTP çağrıları ve toplu işlemler (batch), kalıcı metot çağrıları ve özellik (property) işlemleri aynı sınırı uygular. Keşif (discovery), OpenAPI ve döndürülen iç içe servis arayüzleri karşılık gelen yüzeyi gösterir; bilinen bir servis adını veya tanım kimliğini çağırmak bu sınırı aşmaz. Güvenilir süreç içi çağrılar yerel işlemler olarak kalır.

Arayüz keşfi bir aktarım kısıtlaması nedeniyle reddedilirse, istemci bilinmeyen bir servisle aynı servis bulunamadı yanıtını alır. Sunucu; istenen servis, eş kimliği (peer ID) ve gerçek giriş aktarım protokolü ile bir uyarı günlüğü kaydeder; böylece operatörler çağıran tarafa özel bir servisi ifşa etmeden reddedilen bir rotayı eksik bir yayımlamadan ayırt edebilir.

Yönlendirilen tanımlar isteğe bağlı aktarım kısıtlamaları taşır. Bir ağ geçidi (gateway) bunları genişletemez; bu alanlara sahip olmayan daha eski yayıncılardan gelen tanımlar aktarım açısından kısıtlanmamış olarak kalır. Uzak yönlendirme ayrıca açık bir [ağ geçidi ACL'i](./authentication.md#forwarding-through-a-gateway) gerektirir.

## Hangisini ne zaman seçmeli {#when-to-choose-what}

### HTTP {#http}

Şu durumlarda HTTP'yi seçin:

- Tarayıcılar servisinizi doğrudan çağırıyorsa. (Yalnızca akışa veya uzun ömürlü oturumlara ihtiyacınız varsa WebSocket kullanın.)
- İstemci ile sunucu arasında bir ters vekil (NGINX, Cloud Load Balancer, K8s Ingress) bulunuyorsa. HTTP/1.1 özel bir yapılandırma olmadan bunlardan geçer.
- curl ile hata ayıklanabilir uç noktalar istiyorsanız.

Maliyet: çağrı başına HTTP çerçeveleme ek yükü (~50–200 µs). İnsan kaynaklı trafik için ihmal edilebilir düzeydedir; servisten servise sıcak yollar (hot path) için önemlidir.

### WebSocket {#websocket}

Şu durumlarda WebSocket'i seçin:

- Sunucu itmesine (abonelikler, uzun ömürlü olaylar) ihtiyacınız varsa.
- Kalıcı oturumlara ihtiyacınız varsa (kimlik doğrulama bağlantı başına bir kez kurulur, birçok çağrıda yeniden kullanılır).
- Tarayıcıdan düşük çağrı başı ek yükü istiyorsanız.

Maliyet: sunucu üzerinde bağlantı durumu. WebSocket durum bilgisi tutar (stateful); pod başına bağlantı sınırı uygulanır.

### TCP {#tcp}

Şu durumlarda TCP'yi seçin:

- Özel bir ağ arkasında, küme içi sunucudan sunucuya iletişimde.
- Mümkün olan en düşük gecikmeye ihtiyacınız varsa.
- Ters vekile ihtiyacınız yoksa (TCP yalnızca HTTP destekleyen çoğu vekilden geçmez).

Maliyet: her eş çifti başına bir kalıcı TCP bağlantısı. RPC çağrıları bu bağlantı üzerinde çoğullanır; ek bir bağlantı havuzuna gerek yoktur.

### Unix soketleri {#unix-sockets}

Şu durumlarda Unix'i seçin:

- Aynı ana makinedeki iki sürecin iletişim kurması gerektiğinde (sidecar deseni, CLI ↔ daemon).
- Dosya sistemi izinleri aracılığıyla işletim sistemi düzeyinde erişim kontrolü istiyorsanız.
- Sıfır TCP/TLS ek yükü istiyorsanız.

Kısıtlama: yalnızca aynı ana makineyle sınırlıdır. Omnitron CLI, yerel denetleyicilerle (supervisor) konuşmak için Unix soketlerini kullanır.

## Aktarım seçenekleri — ortak {#transport-options--common}

Tüm aktarım protokolleri ortak bir `TransportOptions` temelini (`netron/transport/types.ts`) genişletir. En sık kullanılan alanlar:

| Seçenek | Varsayılan | Etki |
| ------------------- | ---------------------- | ----------------------------------------------- |
| `port` / `path` | — | Dinlenecek adres (sunucu `options` üzerinden ayarlanır) |
| `host` | `'0.0.0.0'` (TCP/WS), `'localhost'` (HTTP) | Bağlanılacak arayüz |
| `maxPacketSize` | `16 * 1024 * 1024` (16 MiB) | Gelen paket için kod çözme öncesi kontrol edilen kesin üst sınır |
| `connectTimeout` | `10_000` | İstemci ve sunucuda aktarım kurulumu ve eş selamlama zaman aşımı |
| `requestTimeout` | `5_000` | İstek başına zaman aşımı |
| `streamTimeout` | `30_000` | Boşta kalan akış zaman aşımı |
| `keepAlive` | `{ enabled?, interval?, timeout? }` | Keepalive yapılandırma nesnesi |
| `compression` | `false` | İleti sıkıştırmasını etkinleştirir |

Aktarım protokolüne özgü seçenekler bunun üzerine eklenir:

- **WebSocket** — `maxPayload`, `perMessageDeflate`, `handshakeTimeout`, `protocols`, `pathPrefix`.
- **TCP** — `noDelay` (Nagle algoritmasını devre dışı bırakır), `keepAliveDelay`, `allowHalfOpen`.
- **HTTP** — `cors`, `maxRequestSize` (ör. `'10mb'`), `keepAliveTimeout`, `customRoutes`, `maxAsyncGeneratorItems`, `pathPrefix`.

Birleşik bir `maxPayloadBytes` / `keepAliveMs` / `connectionTimeoutMs` seçeneği **yoktur** — bu adlar mevcut değildir; yukarıdaki gerçek adları kullanın.

## HTTP ve WebSocket arasında istek bütçesi paylaşma {#share-a-request-budget-across-http-and-websocket}

Süreç başına bir sınırlayıcı (limiter) oluşturun ve aynı nesneyi aynı istemcilere hizmet veren dinleyicilere geçirin. Bir istemci anahtarının her iki aktarım protokolünde tek bir sabit penceresi vardır. Sınırlayıcı ayrıca tüm istemciler için de sabit bir pencereye sahiptir. Her pencere kabul edilen ilk istekle başlar ve `windowMs` sonrasında sıfırlanır.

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

HTTP, gövdeyi okumadan önce bir birim ayırır. N çağrıdan oluşan bir toplu işlem (batch), ilk işleyici çalışmadan önce N−1 birim daha gerektirir. Toplu işlem kalan kotayı aşarsa, giriş isteği yine de sayılır ve hiçbir işleyici çalışmaz. Bir WebSocket bağlantısı açmak ve bir çağrı veya görev başlatmak her biri birer birim tüketir. Pencere dolduğunda halihazırda işlemde olan isteklere verilen yanıtlar tamamlanabilir.

Varsayılan anahtar uzak soket adresidir. `trustProxy` seçeneğini yalnızca olağan isteklerde ve yükseltmelerde (upgrade) yönlendirme başlıklarının üzerine yazan güvenilir bir vekil üzerinden erişilebilen dinleyicilerde etkinleştirin. Kotası tükenen bir HTTP isteği veya yükseltmesi `429` ve saniye cinsinden `Retry-After` alır (`HttpClient` ikinci bir gönderim yapmadan bunu `retryAfterMs` olarak ayrıştırır). Hem istemci başına pencere hem de genel pencere aynı anda tükendiğinde, sınırlayıcı reddi her iki bütçeden de harcamadan `clientRefusals` altında bir kez sayar, `limit: maxRequests` bildirir ve `retryAfter` değerinin her iki pencereyi de kapsaması için `resetAt = Math.max(client.resetAt, global.resetAt)` hesaplar.

`totals` altında canlı kabul toplamlarını incelemek için `requestLimiter.getStats()` çağrısı yapın: `{ admitted, refunded, clientRefusals, globalRefusals }` (oluşturulmasından veya dört sayacı da `0` değerine sıfırlayan son `destroy()` çağrısından bu yana kabul edilen/iade edilen maliyet birimlerini ve retleri sayar). Kurulmuş bir WebSocket bağlantısında çağıran taraf bir Netron hız sınırı hatası alır. Bir sonraki çerçevesini iletemeyen bir akış veya reddi hâlâ beklerken göndermeye devam eden bir eş, WebSocket 1013 koduyla kapatılır. Bu kapanışı sınırlı bir yeniden bağlanma geri çekilmesiyle (reconnect backoff) yönetin. İsteğe bağlı `whitelist` içindeki bir anahtar her iki üst sınırı da atlar. Ayrı daemon süreçleri bağımsız pencereler tutar. Aktarım kabulünden sonra metot yetkilendirmesi yine uygulanır.

## Bağlantı sınırları ve yaşam döngüsü {#connection-limits-and-lifecycle}

`Netron`, tek bir bağlantı yöneticisi aracılığıyla `maxTotalConnections` (varsayılan **100**) ve `maxConnectionsPerPeer` (varsayılan **10**) sınırlarını uygular. Bekleyen gelen selamlamalar (greeting) kapasite kaplar. Giden HTTP eş tanıtıcıları (handle) da sayılır; gelen HTTP istekleri ise kendi aktarım ara katmanı sınırlarını kullanır. Bu ayarların yalnızca uyarı ürettiği daha eski bir sürümden yükseltme yapmadan önce sınırları ölçülen tepe eşzamanlılığa göre yapılandırın.

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()` gerçek bağlantıları, eş başına sayıları ve aktarım bayt toplamlarını raporlar. Hiç dinleyici sunucu başlatmayan istemciler dahil olmak üzere bağlantı kesilmesinde, reddedilen el sıkışmada (handshake) ve kapatmada yuvalar serbest bırakılır.

Eş kimliği (peer ID) bir yönlendirme kimliğidir, **kimlik doğrulama değildir**. Gelen selamlamalar halihazırda bağlı olan bir kimliğin yerini alamaz. Eşzamanlı kimliği doğrulanmış her sorumlu (principal) için ayrı bir `Netron` örneği kullanın; aynı sunucuda kimliğini yeniden kullanmadan önce eski bağlantıyı kesin. Kimlikler boşluk/kontrol karakteri içermeyen 256 karakterle sınırlıdır. Bir selamlama 4096 bayta sığmalı ve `connectTimeout` süresi içinde tamamlanmalıdır.

Netron, eş el sıkışmasıyla birlikte yeniden bağlanma (reconnect) sürecini de yönetir. Sahip olduğu soketler için ham aktarım yeniden bağlanması devre dışı bırakılır, böylece birbiriyle rekabet eden kurtarma döngüleri önlenir. Netron'u durdurmak bekleyen el sıkışmaları ve yeniden bağlanmaları iptal eder; geç gelen sonuçlar kapatılır.

Başlatma yalnızca yapılandırılan her sunucu aktarım protokolü kullanılabilir olduğunda ve başlatıldığında başarılı olur. Herhangi bir dinleyici başarısız olursa Netron diğer fabrikaların (factory) sonuçlanmasını bekler, ardından oluşturulan tüm dinleyicileri ve bağlantıları `stop()` ile aynı temizleme yolu üzerinden kapatır. Geç tamamlanan bir fabrika başarısız bir başlatmanın ardından açık bir soket bırakamaz. WebSocket hazırlığı, ana makine çözümlemesi ve harici bir HTTP sunucusu dahil olmak üzere yerel (native) dinleyiciyi bekler. Bağlama (bind) hataları, hazır bir bağdaştırıcı döndürmek yerine başlatmayı reddeder. Seçeneklerde veya `ws://host:0` adresinde `0` portu işletim sisteminden boş bir port ister; hiçbir zaman protokol varsayılanını seçmez. Eşzamanlı `stop()` çağrısı bu yaşam döngüsüne katılır; temizleme çalışırken yeni bir `start()` veya `connect()` çağrısı reddedilir. Yapılandırma yeniden deneme için kullanılabilir kalır.

Bir kapatma hatası temiz bir durdurma olarak ele alınmak yerine raporlanır. Diğer kaynaklar yine de serbest bırakılır; `stop()` çağrısının yeniden deneyebilmesi için başarısız olan dinleyiciler kayıtlı kalır. `start()`, eksik bir temizlemeden kalan bir dinleyici üzerinde hazır olduğunu iddia edemez. Yeniden denemeden önce ilk başlatma hatasını ve varsa temizleme hatalarını inceleyin.

Kalıcı RPC bağlantıları bağlantı kesilene kadar kiralı (leased) kalır. Havuz boyutu, boşta kalma temizliği ve havuz nabız (heartbeat) seçenekleri doğrudan `connectionManager` üzerinden yönetilen kiralanmamış yedek bağlantılar için geçerlidir; bunlar ne ek RPC soketleri oluşturur ne de başka türlü boşta olan kalıcı bir eşi çıkarır. Canlılık kontrolü aktarım keepalive mekanizmasına aittir.

## TLS {#tls}

Netron aktarım protokolleri şu anda yerleşik bir TLS/`tls` seçeneği sunmamaktadır. TLS sonlandırmasını sürecin önündeki yük dengeleyicide, ingress katmanında veya ters vekilde gerçekleştirin — HTTP ve WebSocket bunlardan sorunsuz geçer. Ana makineler arasındaki TCP trafiği için özel bir ağ veya tünel üzerinden çalıştırın.

Unix soketleri aktarım şifrelemesine ihtiyaç duymaz; erişim kontrolleri dosya sistemi izinleridir.

## Aynı servis, birden fazla aktarım protokolü — neler değişir? {#same-service-multiple-transports--what-changes}

Servis kodunda hiçbir şey değişmez. Aynı yönlendirme (dispatch) mantığı, aynı ara katman yığını, aynı hata eşleme. Aktarım protokolü metot gövdesi için görünmezdir.

İstemci tarafında birkaç fark vardır:

- **Tarayıcı** yalnızca HTTP ve WebSocket kullanabilir.
- **Akış metotları** (`AsyncIterable<T>` döndürenler) WS, TCP veya Unix gerektirir — HTTP akış yapamaz.
- **WS bağlantı durumu** çağrılar arasında kalıcıdır. İlk kimlik bilgisi her çağrıdan önce yeniden doğrulanır; iptal ve rol değişiklikleri bağlantı anında dondurulmaz. HTTP her istekte kimlik doğrulaması yapar.

## Taşıma kayıt defteri {#the-transport-registry}

Taşımalar eklenti tabanlıdır. **Her `Netron` örneği kendi kayıt defterine
sahiptir** (yapıcı metotta `new TransportRegistry()`), bu kayıt defteri `tcp`,
`ws`/`websocket` ve `unix` taşımalarını otomatik olarak kaydeder. Taşıma
arayüzünü uygulayıp **örnek üzerinde** kaydederek kendi taşımanızı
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

İsim önceden kaydedilmemişse `registerTransportServer` çağrısı `NotFound`
hatası fırlatır; bu nedenle iki çağrının sırası önemlidir.

Özel taşımaları, onlara hizmet veren her Netron örneğine kaydedin. Her örnek kendi taşıma kayıt defterinin sahibidir.

## Çalışma zamanları arası taşıma kullanılabilirliği {#cross-runtime-transport-availability}

| Çalışma Zamanı | HTTP | WebSocket | TCP | Unix |
| -------------- | ---- | --------- | --- | ---- |
| Node           | ✓    | ✓         | ✓   | ✓    |
| Bun            | ✓    | ✓         | ✓   | ✓    |
| Deno           | ✓    | ✓         | ✓   | ✓    |
| Tarayıcı       | ✓    | ✓         | —   | —    |

Yeni bir `Netron` örneğinde `tcp`, `ws`/`websocket` ve `unix` halihazırda
mevcuttur. **HTTP hiçbir zaman otomatik olarak kaydedilmez** — bir HTTP
sunucusu başlatmadan önce HTTP'yi örnek üzerine kaydedin:

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

Tarayıcılar için [Netron tarayıcı istemcisini](../../frontend/netron/browser.md) kullanın.

## HTTP hataları ve zaman sınırları {#http-failures-and-deadlines}

Titan ve tarayıcı istemcisi, HTTP hatalarını aynı `netron-protocol` sözleşmesi
üzerinden çözümler. Sayısal, ondalık dize ve paylaşılan sembolik kodlar; eş
(peer), doğrudan bağlantı ve istek başına ipucu (per-request-hint) yollarında
kategorilerini korur. Bilinmeyen uygulama sembolleri, HTTP hata durumu kategori
olacak şekilde `details.errorCode` içinde kalır. İstek, korelasyon ve izleme
başlıkları çözümleme sonrasında da korunur. 401/403 reddi, dahili bir hataya
veya yeniden denenebilir bir kesintiye dönüşmemelidir.

Bir istek zaman sınırı, hem yanıt başlıklarını hem de gövde tüketimini kapsar.
Her eşzamanlı isteğin kendi iptal denetleyicisi vardır; bağlantının kapatılması
bekleyen tüm istekleri iptal eder. `connection.send()` üzerinden gönderilen
geçerli bir istek, taşıma hatalarını ve uzak reddetmeleri çağırana iletir.
Zaman aşımı, onayın alınmadığı anlamına gelir; uzak bir değişikliğin geri
alındığı anlamına gelmez.

## Kaçınılması gereken kalıplar {#anti-patterns}

- **Varsayılan olarak dört taşımanın tamamını bağlamak.** Açık her taşıma
  ayrı bir port ve ayrı bir saldırı yüzeyidir. Yalnızca gerekenleri bağlayın.
- **Servisler arası yoğun (hot) yollar için HTTP kullanmak.** Çağrı başına
  çerçeveleme maliyeti baskın hale gelir. Küme içinde TCP veya WS kullanın.
- **Kısa ömürlü istemciler için WebSocket kullanmak.** Bağlanıp tek bir çağrı
  yapan ve bağlantıyı kesen kısa ömürlü bir istemci, bağlantı kurulum maliyetini
  tekrar tekrar öder. HTTP daha basittir.
- **Paket üst sınırını 16 MiB varsayılanında bırakmak.** `maxPacketSize`
  (ve HTTP'nin `maxRequestSize`) değerini sözleşmenizin gerçekten ihtiyaç
  duyduğu düzeye indirin — bu, güvenilmeyen eş taşımalarında kazara
  oluşabilecek bellek büyümesine karşı koruma sağlar.

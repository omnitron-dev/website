---
sidebar_position: 2
id: "tr/titan/netron/transports"
slug: "/tr/docs/titan/netron/transports"
title: "Aktarımlar"
description: "HTTP, WebSocket, TCP, Unix — nasıl seçilir ve nasıl yapılandırılır."
locale: "tr"
canonicalId: "titan/netron/transports"
canonicalSha256: "20c1e87cf940b905"
---

# Aktarımlar {#transports}

Aktarım (transport), Netron'un iletişim için kullandığı tel protokolüdür. Dört tanesi yerleşik olarak gelir; her biri isteğe bağlı (opt-in) olarak etkinleştirilir. Aynı `@Service` sınıfına, bağladığınız herhangi bir aktarım üzerinden aynı çağrı kuralı ve aynı ara yazılım (middleware) yığınıyla erişilebilir.

## Dört aktarım {#the-four-transports}

| Aktarım   | En uygun kullanım alanı                                           | Gecikme  | Aktarım hızı | Akış (Streaming) |
| --------- | ----------------------------------------------------------------- | -------- | ------------ | ---------------- |
| HTTP      | Tarayıcılar, REST entegrasyonları, ters vekil (reverse-proxy) ortamları | Orta     | Düşük–orta   | Hayır            |
| WebSocket | Tarayıcı abonelikleri, kalıcı istemci oturumları                  | Düşük    | Yüksek       | Evet             |
| TCP       | Küme içinde servisten servise iletişim                            | En düşük | En yüksek    | Evet             |
| Unix      | Sidecar yapıları, CLI ↔ daemon, düşük ek yüklü yerel IPC          | En düşük | En yüksek    | Evet             |

## Aktarımları yapılandırma {#configuring-transports}

Aktarımları **başlatmadan önce** uygulamanın `Netron` örneğine kaydedin. `registerTransportServer` bir sunucu yapılandırması saklar; `app.start()` ise kayıtlı dinleyicileri başlatır:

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

`registerTransportServer(name, { name, options })` bir aktarım anahtarı, bir sunucu etiketi ve bir `options` nesnesi (`{ host?, port?, path?, … }`) alır. Yalnızca başlattığınız aktarımlar bağlanır. Kısıtlanmamış olarak yayımlanan bir servise, bağlı her aktarım üzerinden erişilebilir. Uzak erişim yüzeyini servis veya üye bildiriminde kısıtlayabilirsiniz:

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

Etkin erişim yüzeyi, servis ve üye kısıtlamalarının kesişimidir. `transports` alanının belirtilmemesi herhangi bir kısıtlama eklemez; `[]` tüm uzak aktarımları reddeder. `ws`, `websocket` olarak normalleştirilir. Özel aktarımlar, bir dinleyici etiketi yerine kendi uygulamalarının `name` değerini kullanır. Geçersiz bildirimler yayımlama sırasında başarısız olur. Kısıtlamalar dinleyicileri başlatmaz ve kimlik doğrulama ile izinlerin yerine geçmez.

Giriş aktarımını sunucu belirler. Bir istek başlığı veya RPC argümanı başka bir aktarım kimliği seçemez. HTTP çağrıları ve toplu istekler (batch), kalıcı metot çağrıları ve özellik (property) işlemleri aynı sınırı uygular. Keşif (discovery), OpenAPI ve döndürülen iç içe servis arayüzleri ilgili erişim yüzeyini gösterir; bilinen bir servis adını veya tanım kimliğini çağırmak bu sınırı aşmaz. Güvenilir süreç içi (in-process) çağrılar yerel işlem olarak kalır.

Arayüz keşfi bir aktarım kısıtlaması nedeniyle reddedilirse istemci, bilinmeyen bir servis için dönenle aynı servis-bulunamadı yanıtını alır. Sunucu; istenen servisi, eş kimliğini (peer ID) ve gerçek giriş aktarımını içeren bir uyarı günlüğü kaydeder. Böylece operatörler, özel bir servisi çağırana ifşa etmeden reddedilen bir rotayı eksik bir yayımdan ayırt edebilir.

Yönlendirilen tanımlar isteğe bağlı aktarım kısıtlamaları taşır. Bir ağ geçidi (gateway) bunları genişletemez; bu alanlara sahip olmayan daha eski yayıncılardan gelen tanımlar aktarım açısından kısıtlamasız kalır. Uzak yönlendirme ayrıca açık bir [ağ geçidi ACL'si](./authentication.md#forwarding-through-a-gateway) gerektirir.

## Hangisini ne zaman seçmeli {#when-to-choose-what}

### HTTP {#http}

Şu durumlarda HTTP'yi seçin:

- Tarayıcılar servisinizi doğrudan çağırıyorsa. (Yalnızca akış veya uzun ömürlü oturumlara ihtiyacınız varsa WebSocket kullanın.)
- İstemci ile sunucu arasında bir ters vekil (reverse proxy) varsa (NGINX, Cloud Load Balancer, K8s Ingress). HTTP/1.1 bunlardan özel bir yapılandırma olmadan geçer.
- curl ile hata ayıklanabilir uç noktalar istiyorsanız.

Maliyet: çağrı başına HTTP çerçeveleme ek yükü (~50–200 µs). İnsan kaynaklı trafik için ihmal edilebilir düzeydedir; servisten servise yoğun yollarda (hot path) ise belirgindir. Node.js üzerinde `HttpNativeServer`, `res.once('close', ...)` olayına bir `AbortController` bağlar (gövde okunurken istemci bağlantıyı keserse hız sınırlayıcıyı `499` durumuyla sonlandırır), gövdesiz `Request` örneklerini klonlamadan yeniden kullanır ve küçük HTTP `200` `application/json` `/netron/invoke` yanıtlarını (`<= 4096` karakter, `content-encoding` olmadan) bir Web `ReadableStream` içine sarmak yerine geri basınç (backpressure) boşaltmasıyla doğrudan `ServerResponse` üzerine yazar.

### WebSocket {#websocket}

Şu durumlarda WebSocket'i seçin:

- Sunucu taraflı itmeye (server-push; abonelikler, uzun ömürlü olaylar) ihtiyacınız varsa.
- Kalıcı oturumlara ihtiyacınız varsa (kimlik doğrulama bağlantı başına bir kez kurulur ve birçok çağrıda yeniden kullanılır).
- Bir tarayıcıdan çağrı başına düşük ek yük istiyorsanız.

Maliyet: sunucu üzerinde bağlantı durumu (state). WebSocket durum bilgilidir (stateful); pod başına bağlantı sınırı uygulanır.

### TCP {#tcp}

Şu durumlarda TCP'yi seçin:

- Özel bir ağın arkasında, küme içi sunucudan sunucuya iletişimde.
- Mümkün olan en düşük gecikmeye ihtiyacınız varsa.
- Bir ters vekile ihtiyacınız yoksa (TCP yalnızca HTTP destekleyen vekillerin çoğundan geçmez).

Maliyet: eş çifti başına bir kalıcı TCP bağlantısı. RPC çağrıları bu bağlantı üzerinde çoğullanır (multiplexing); ek bir bağlantı havuzu gerekmez.

### Unix soketleri {#unix-sockets}

Şu durumlarda Unix soketlerini seçin:

- Aynı konak üzerindeki iki sürecin iletişim kurması gerektiğinde (sidecar deseni, CLI ↔ daemon).
- Dosya sistemi izinleri aracılığıyla işletim sistemi düzeyinde erişim denetimi istiyorsanız.
- Sıfır TCP/TLS ek yükü istiyorsanız.

Kısıtlama: yalnızca aynı konak içinde çalışır. Omnitron CLI, yerel denetleyicilerle (supervisor) konuşmak için Unix soketlerini kullanır.

## Aktarım seçenekleri — ortak {#transport-options--common}

Tüm aktarımlar ortak bir `TransportOptions` temelini (`netron/transport/types.ts`) genişletir. En sık kullanılan alanlar:

| Seçenek          | Varsayılan                                                                 | Etki                                                                       |
| ---------------- | -------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `port` / `path`  | —                                                                          | Dinlenecek adres (sunucu `options` üzerinden ayarlanır)                    |
| `host`           | `'0.0.0.0'` (TCP/WS), `'localhost'` (HTTP)                                 | Bağlanılacak arayüz                                                        |
| `maxPacketSize`  | `16 * 1024 * 1024` (16 MiB)                                                | Gelen paket için kod çözme öncesi denetlenen kesin üst sınır               |
| `connectTimeout` | `10_000`                                                                   | İstemci ve sunucuda aktarım kurulumu ve eş selamlama (greeting) zaman aşımı |
| `requestTimeout` | `5_000` (temel); `HttpNativeServer` üzerinde `30_000` (`0` devre dışı bırakır) | İstek başına zaman aşımı                                                   |
| `streamTimeout`  | `30_000`                                                                   | Boşta kalan akış zaman aşımı                                               |
| `keepAlive`      | `{ enabled?, interval?, timeout? }`                                        | Canlı tutma (keepalive) yapılandırma nesnesi                               |
| `compression`    | `false`                                                                    | İleti sıkıştırmasını etkinleştirir                                         |

Aktarıma özgü seçenekler bunun üzerine eklenir:

- **WebSocket** — `maxPayload`, `perMessageDeflate`, `handshakeTimeout`, `protocols`, `pathPrefix`.
- **TCP** — `noDelay` (Nagle algoritmasını devre dışı bırakır), `keepAliveDelay`, `allowHalfOpen`.
- **HTTP** — `cors`, `maxRequestSize` (ör. `'10mb'`), `keepAliveTimeout`, `customRoutes`, `maxAsyncGeneratorItems`, `pathPrefix`.

Birleşik bir `maxPayloadBytes` / `keepAliveMs` / `connectionTimeoutMs` seçeneği **yoktur** — bu adlar mevcut değildir; yukarıdaki gerçek seçenek adlarını kullanın.

## HTTP ve WebSocket arasında istek bütçesini paylaşma {#share-a-request-budget-across-http-and-websocket}

Süreç başına bir sınırlayıcı oluşturun ve aynı istemcilere hizmet veren dinleyicilere aynı nesneyi geçirin. Bir istemci anahtarının her iki aktarım genelinde tek bir sabit penceresi vardır. Sınırlayıcının ayrıca tüm istemciler için ortak bir sabit penceresi bulunur. Her pencere kabul edilen ilk istekle başlar ve `windowMs` sonrasında sıfırlanır.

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

HTTP, gövdeyi okumadan önce bir birim ayırır. N çağrıdan oluşan bir toplu istek (batch), ilk işleyici (handler) çalışmadan önce ek N−1 birim daha gerektirir. Toplu istek kalan kotayı aşarsa giriş isteği yine de sayılır ve hiçbir işleyici çalıştırılmaz. Bir WebSocket açmak ve bir çağrı veya görev başlatmak her biri bir birim tüketir. Pencere dolduğunda halihazırda işlenmekte olan isteklerin yanıtları tamamlanabilir.

Varsayılan anahtar uzak soket adresidir. `trustProxy` seçeneğini yalnızca, sıradan isteklerde ve yükseltmelerde (upgrade) yönlendirme başlıklarının üzerine yazan güvenilir bir vekil üzerinden erişilebilen bir dinleyicide etkinleştirin. Kotası dolmuş bir HTTP isteği veya yükseltmesi `429` durum kodu ve saniye cinsinden `Retry-After` başlığı alır (`HttpClient` bunu ikinci bir gönderim yapmadan `retryAfterMs` değerine ayrıştırır; paylaşılan `RetryManager` varsayılan politikası, bir işleyici yazma işlemini kesinleştirdikten sonra `429` döndürebileceği için HTTP `429` yanıtını otomatik olarak yeniden denemeden önce `idempotent: true` koşulunu gerektirir). Hem istemci başına pencere hem de genel pencere aynı anda tükendiğinde sınırlayıcı reddi her iki bütçeden de harcama yapmadan `clientRefusals` altında bir kez sayar, `limit: maxRequests` bildirir ve `retryAfter` değerinin her iki pencereyi de kapsaması için `resetAt = Math.max(client.resetAt, global.resetAt)` hesaplamasını yapar.

`totals` altındaki canlı kabul toplamlarını incelemek için `requestLimiter.getStats()` çağrısı yapın: `{ admitted, refunded, clientRefusals, globalRefusals }` (oluşturulmadan veya dört sayacı da `0` değerine sıfırlayan son `destroy()` çağrısından bu yana kabul edilen/iade edilen maliyet birimlerini ve retleri sayar). Kurulmuş bir WebSocket üzerinde çağıran taraf bir Netron hız sınırı (rate-limit) hatası alır. Bir sonraki çerçevesini teslim edemeyen bir akış ya da reddi hâlâ beklerken göndermeye devam eden bir eş, 1013 WebSocket koduyla kapanır. Bu kapanışı sınırlı bir yeniden bağlanma geri çekilmesiyle (reconnect backoff) ele alın. İsteğe bağlı `whitelist` içindeki bir anahtar her iki üst sınırı da atlar. Ayrı daemon süreçleri bağımsız pencereler tutar. Aktarım kabulünden sonra metot yetkilendirmesi uygulanmaya devam eder.

## Bağlantı sınırları ve yaşam döngüsü {#connection-limits-and-lifecycle}

`Netron`, tek bir bağlantı yöneticisi üzerinden `maxTotalConnections` (varsayılan **100**) ve `maxConnectionsPerPeer` (varsayılan **10**) sınırlarını uygular. Bekleyen gelen selamlamalar (greeting) kapasite kaplar. Giden HTTP eş tutamaçları (handle) da sayılır; gelen HTTP istekleri kendi aktarım ara yazılımı sınırlarını kullanır. Bu ayarların yalnızca uyarı verdiği daha eski bir derlemeyi yükseltmeden önce sınırları ölçülen tepe eşzamanlılığa göre yapılandırın.

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()` gerçek bağlantıları, eş başına sayıları ve aktarım bayt toplamlarını raporlar. Yuvalar; hiçbir zaman dinleyen bir sunucu başlatmayan istemciler dahil olmak üzere bağlantı kesildiğinde, el sıkışma (handshake) reddedildiğinde ve kapatma sırasında serbest bırakılır.

Bir eş kimliği (peer ID) bir yönlendirme kimliğidir, **kimlik doğrulama değildir**. Gelen selamlamalar halihazırda bağlı bir kimliğin yerini alamaz. Her eşzamanlı kimliği doğrulanmış sorumlu (principal) için ayrı bir `Netron` örneği kullanın; aynı sunucuda kimliğini yeniden kullanmadan önce eski bağlantıyı kesin. Kimlikler boşluk/denetim karakteri içermeyen 256 karakterle sınırlıdır. Bir selamlama 4096 bayta sığmalı ve `connectTimeout` süresi içinde tamamlanmalıdır.

Netron, eş el sıkışmasıyla birlikte yeniden bağlanmanın da sahibidir. Sahip olduğu soketler için ham aktarım yeniden bağlanması devre dışı bırakılarak rekabet eden kurtarma döngüleri önlenir. Netron'u durdurmak bekleyen el sıkışmalarını ve yeniden bağlanmaları iptal eder; geç gelen sonuçlar kapatılır.

Başlatma, yalnızca yapılandırılan her sunucu aktarımı kullanılabilir olduğunda ve başladığında başarılı olur. Herhangi bir dinleyici başarısız olursa Netron diğer fabrikaların (factory) sonuçlanmasını bekler, ardından oluşturulan tüm dinleyicileri ve bağlantıları `stop()` ile aynı temizleme yolu üzerinden kapatır. Geç tamamlanan bir fabrika, başarısız bir başlatmanın ardından geride açık bir soket bırakamaz. WebSocket hazırlığı; konak çözümlemesi ve harici bir HTTP sunucusu dahil olmak üzere yerel dinleyiciyi bekler. Bağlama (bind) hataları, hazır bir bağdaştırıcı (adapter) döndürmek yerine başlatmayı reddeder. Seçeneklerde veya `ws://host:0` adresinde `0` portu işletim sisteminden boş bir port ister; hiçbir zaman protokol varsayılanını seçmez. Eşzamanlı `stop()` çağrısı bu yaşam döngüsüne katılır; temizleme çalışırken yeni bir `start()` veya `connect()` reddedilir. Yapılandırma yeniden deneme için kullanılabilir kalır.

Kapatma hatası, temiz bir durdurma olarak değerlendirilmek yerine raporlanır. Diğer kaynaklar yine de serbest bırakılır; başarısız dinleyiciler `stop()` çağrısının yeniden deneyebilmesi için kayıtlı kalır. `start()`, eksik bir temizlemeden geriye kalan bir dinleyici üzerinde hazır olduğunu iddia edemez. Yeniden denemeden önce özgün başlatma hatasını ve varsa temizleme hatalarını inceleyin.

Kalıcı RPC bağlantıları bağlantı kesilene kadar kiralanmış (leased) durumda kalır. Havuz boyutu, boşta temizleme ve havuz kalp atışı (heartbeat) seçenekleri doğrudan `connectionManager` üzerinden yönetilen kiralanmamış yedek bağlantılara uygulanır; bunlar ne ek RPC soketleri oluşturur ne de aksi halde boşta duran kalıcı bir eşi çıkarır. `ConnectionManager` alma/edinme/hata/kapatma (checkout/acquire/error/close) sırasında eski sağlık yoklamalarını iptal eder, aktarım kapatmalarını sıraya koyar (`stop()` içinde halihazırda kapanmakta olan bağlantıları bekler), `connection:idle` sonrasında boşta kalan adayları yeniden kontrol eder ve dinleyici istisnalarını yalıtır. `BaseConnection`, kodu çözülmüş bir ikili paketi yeniden kodlamadan doğrudan tek bir `BinaryTransportAdapter` → `RemotePeer` dinleyicisine iletir; ek dinleyiciler kayıtlı olduğunda ise sıralı `'packet'` / `'message'` olaylarını teslim etmeye devam eder. Aktarım canlı tutma (keepalive) mekanizması kendi canlılığının sahibidir.

## TLS {#tls}

Netron aktarımları şu anda yerleşik bir TLS/`tls` seçeneği sunmaz. TLS sonlandırmasını sürecin önündeki yük dengeleyici (load balancer), ingress veya ters vekil (reverse proxy) katmanında yapın — HTTP ve WebSocket bunların üzerinden sorunsuz geçer. Sunucular arası TCP trafiği için özel bir ağ veya tünel üzerinden çalıştırın.

Unix soketleri aktarım şifrelemesi gerektirmez; erişim kontrolleri dosya sistemi izinleriyle sağlanır.

## Aynı servis, birden fazla aktarım — ne değişir? {#same-service-multiple-transports--what-changes}

Servis kodunda hiçbir şey değişmez. Aynı yönlendirme (dispatch) mantığı, aynı ara katman (middleware) yığını, aynı hata eşleme (error mapping) geçerlidir. Aktarım katmanı, metot gövdesi için görünmezdir.

İstemci tarafında birkaç fark vardır:

- **Tarayıcı** yalnızca HTTP ve WebSocket kullanabilir.
- **Akış (streaming) metotları** (`AsyncIterable<T>` döndürenler) WS, TCP veya Unix gerektirir — HTTP akış yapamaz.
- **WS bağlantı durumu** çağrılar boyunca korunur. Başlangıç kimlik bilgisi her çağrıdan önce yeniden doğrulanır; iptal ve rol değişiklikleri bağlantı anında dondurulmaz. HTTP ise her istek için ayrı kimlik doğrulaması yapar.

## Aktarım kayıt defteri {#the-transport-registry}

Aktarımlar takılabilir (pluggable) yapıdadır. **Her `Netron` örneği kendi kayıt defterine sahiptir** (yapıcı metotta `new TransportRegistry()`) ve bu defter `tcp`, `ws`/`websocket` ile `unix` aktarımlarını otomatik olarak kaydeder. Aktarım arayüzünü uygulayıp **doğrudan örnek üzerinde** kaydederek kendi aktarımınızı ekleyebilirsiniz:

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

`registerTransportServer`, ad daha önce kaydedilmemişse `NotFound` fırlatır; bu nedenle iki çağrının sırası önemlidir.

Özel aktarımları, bunlara hizmet veren her Netron örneği üzerinde kaydedin. Örnek, kendi aktarım kayıt defterinin sahibidir.

## Çalışma zamanları arası aktarım kullanılabilirliği {#cross-runtime-transport-availability}

| Çalışma Zamanı | HTTP | WebSocket | TCP | Unix |
| -------------- | ---- | --------- | --- | ---- |
| Node           | ✓    | ✓         | ✓   | ✓    |
| Bun            | ✓    | ✓         | ✓   | ✓    |
| Deno           | ✓    | ✓         | ✓   | ✓    |
| Tarayıcı       | ✓    | ✓         | —   | —    |

Yeni bir `Netron` örneği halihazırda `tcp`, `ws`/`websocket` ve `unix` aktarımlarına sahiptir. **HTTP hiçbir zaman otomatik olarak kaydedilmez** — bir HTTP sunucusu başlatmadan önce onu örnek üzerinde kaydedin:

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

Tarayıcılar için [Netron tarayıcı istemcisini](../../frontend/netron/browser.md) kullanın.

## HTTP hataları ve zaman sınırları {#http-failures-and-deadlines}

Titan ve tarayıcı istemcisi, HTTP hatalarını aynı `netron-protocol` sözleşmesi üzerinden çözer. Sayısal, ondalık dizge ve paylaşılan sembolik kodlar; eş (peer), doğrudan bağlantı ve istek başına ipucu (per-request-hint) yollarında kategorilerini korur. Bilinmeyen uygulama sembolleri, kategori olarak HTTP hata durumuyla birlikte `details.errorCode` içinde kalır. İstek, korelasyon ve izleme (trace) üstbilgileri çözümleme sırasında korunur. 401/403 reddi, bir dahili hataya veya yeniden denenebilir bir kesintiye dönüşmemelidir.

Bir istek zaman sınırı (deadline), hem yanıt üstbilgilerini hem de gövde tüketimini kapsar. HTTP sunucusunda geçerli çağrı zaman sınırı, `requestTimeout` ile çağıranın `hints.timeout` değerlerinden daha kısa olan pozitif değerdir (`2_147_483_647` ms ile sınırlandırılır; `requestTimeout: 0` sunucu üst sınırını devre dışı bırakırken pozitif çağıran ipuçları uygulanmaya devam eder). Sıralı toplu işlem (batch) öğelerinin her biri kendi zaman sınırını toplu işlem başlangıcından itibaren ölçer ve zaman aşımına uğrayan bir önceki öğe geri sarılırken (unwind) sırasını korur. Hem hızlı yol (fast-path) hem de ara katman çağrıları `getCurrentInvocationContext()` ve `NetronMiddlewareContext` üzerinde `signal` (`AbortSignal`) ve `deadline` (yerel `performance.now()` saati) alanlarını sunar; ara katman, işleyici ve async-generator `yield` noktaları çevresinde iptali denetler; yarıda kesilen işleyiciler `finishing` içinde izlenmeye devam eder, böylece `HttpServer.drain()` (boşaltma zaman aşımına kadar) onları bekler. Node Netron HTTP istemcileri (`HttpTransportClient`, `HttpConnection`, `HttpRemotePeer`) üst çağrının `signal`/`deadline` bilgisini otomatik olarak devralır, ağ üzerinden yalnızca kalan göreli `hints.timeout` değerini iletir ve `/netron/invoke` POST isteklerinde `redirect: 'error'` kuralını zorunlu kılar. Her eşzamanlı isteğin kendi iptal denetleyicisi vardır; bağlantıyı kapatmak bekleyen tüm istekleri iptal eder. `connection.send()` üzerinden gönderilen geçerli bir istek, aktarım hatalarını ve uzak redleri çağıranına iletir. Zaman aşımı, onayın alınamadığı anlamına gelir; uzak bir mutasyonun geri alındığı anlamına gelmez.

## Anti-kalıplar {#anti-patterns}

- **Varsayılan olarak dört aktarımın tümünü bağlamak.** Açılan her aktarım yeni bir port ve yeni bir saldırı yüzeyi demektir. Yalnızca gerekenleri bağlayın.
- **Servisler arası sıcak yollar (hot paths) için HTTP kullanmak.** Çağrı başına çerçeveleme (framing) maliyeti baskın hale gelir. Küme içinde TCP veya WS kullanın.
- **Kısa ömürlü istemciler için WebSocket kullanmak.** Bağlanıp tek bir çağrı yapan ve ardından bağlantıyı kesen kısa ömürlü bir istemci, bağlantı kurulum maliyetini tekrar tekrar öder. HTTP daha basittir.
- **Paket üst sınırını varsayılan 16 MiB değerinde bırakmak.** `maxPacketSize` (ve HTTP'nin `maxRequestSize`) değerini sözleşmenizin gerçekten ihtiyaç duyduğu boyuta düşürün — bu, güvenilmeyen eş aktarımlarında kazara bellek şişmesine (memory amplification) karşı koruma sağlar.

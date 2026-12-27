---
sidebar_position: 2
id: "tr/titan/netron/transports"
slug: "/tr/docs/titan/netron/transports"
title: "Aktarımlar"
description: "HTTP, WebSocket, TCP, Unix — hangisinin ne zaman seçileceği ve nasıl yapılandırılacağı."
locale: "tr"
canonicalId: "titan/netron/transports"
canonicalSha256: "98f84a6370ebdf1d"
---

# Aktarımlar {#transports}

Aktarım, Netron'un konuştuğu hat protokolüdür (wire protocol). Dört tanesi yerleşik olarak gelir; her biri isteğe bağlı olarak etkinleştirilir. Bağladığınız herhangi bir aktarım üzerinden aynı `@Service` sınıfına, aynı çağrı kuralı ve aynı ara katman (middleware) yığınıyla erişilebilir.

## Dört aktarım {#the-four-transports}

| Aktarım    | En uygun olduğu durumlar                                       | Gecikme   | Aktarım hacmi | Akış       |
| ---------- | -------------------------------------------------------------- | --------- | ------------- | ---------- |
| HTTP       | Tarayıcılar, REST entegrasyonları, ters proxy ortamları        | Orta      | Düşük–orta    | Hayır      |
| WebSocket  | Tarayıcı abonelikleri, kalıcı istemci oturumları               | Düşük     | Yüksek        | Evet       |
| TCP        | Küme (cluster) içi servisten servise iletişim                  | En düşük  | En yüksek     | Evet       |
| Unix       | Sidecar'lar, CLI ↔ daemon, düşük ek yüklü yerel IPC           | En düşük  | En yüksek     | Evet       |

## Aktarımları yapılandırma {#configuring-transports}

Aktarımları **başlatma öncesinde** uygulamanın `Netron` örneğine kaydedin. `registerTransportServer` bir sunucu yapılandırması saklar; `app.start()` kayıtlı dinleyicileri başlatır:

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
// WebSocket / TCP / Unix transports auto-register in Node; HTTP must be
// registered explicitly.

const app = await Application.create(AppModule);
const netron = app.netron!;

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http',      { name: 'api',  options: { port: 3000 } });
netron.registerTransportServer('websocket', { name: 'ws',   options: { port: 3001 } });
netron.registerTransportServer('tcp',       { name: 'tcp',  options: { port: 4001 } });
netron.registerTransportServer('unix',      { name: 'sock', options: { path: '/tmp/myapp.sock' } });
await app.start();
```

`registerTransportServer(name, { name, options })` bir aktarım anahtarı, bir sunucu etiketi ve bir `options` nesnesi (`{ host?, port?, path?, … }`) alır. Yalnızca başlattığınız aktarımlar bağlanır. Kısıtlanmamış olarak yayımlanan bir servise, bağlanan her aktarım üzerinden erişilebilir. Uzak yüzeyini servis veya üye bildiriminde kısıtlayın:

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

Etkin yüzey, servis ve üye kısıtlamalarının kesişimidir. `transports` alanının belirtilmemesi herhangi bir kısıtlama eklemez; `[]` ise tüm uzak aktarımları reddeder. `ws`, `websocket` olarak normalleştirilir. Özel aktarımlar, bir dinleyici etiketi yerine kendi uygulamalarının `name` değerini kullanır. Geçersiz bildirimler yayımlama sırasında başarısız olur. Kısıtlamalar dinleyici başlatmaz ya da kimlik doğrulama ve izinlerin yerini almaz.

Giriş (ingress) aktarımını sunucu belirler. Bir istek başlığı (header) veya RPC argümanı başka bir aktarım kimliği seçemez. HTTP çağrıları ve toplu işlemleri (batch), kalıcı yöntem çağrıları ve özellik işlemleri aynı sınırı uygular. Keşif (discovery), OpenAPI ve döndürülen iç içe servis arayüzleri karşılık gelen yüzeyi gösterir; bilinen bir servis adını veya tanım kimliğini (definition ID) çağırmak bu sınırı aşmaz. Güvenilen süreç içi (in-process) çağrılar yerel işlemler olarak kalır.

Arayüz keşfi bir aktarım kısıtlaması nedeniyle reddedilirse, istemci bilinmeyen bir servis için verilenle aynı servis-bulunamadı yanıtını alır. Sunucu; istenen servisi, eş (peer) kimliğini ve gerçek giriş aktarımını içeren bir uyarı günlüğe kaydeder; böylece operatörler özel bir servisi çağırana ifşa etmeden, reddedilen bir rotayı eksik bir yayımdan ayırt edebilir.

Yönlendirilen (forwarded) tanımlar isteğe bağlı aktarım kısıtlamaları taşır. Bir ağ geçidi (gateway) bunları genişletemez; bu alanlar olmadan daha eski yayımlayıcılardan gelen tanımlar aktarım açısından kısıtlamasız kalır. Uzak yönlendirme ayrıca açık bir [ağ geçidi ACL'si](./authentication.md#forwarding-through-a-gateway) gerektirir.

## Hangisini ne zaman seçmeli {#when-to-choose-what}

### HTTP {#http}

HTTP'yi şu durumlarda seçin:

- Tarayıcılar servisinizi doğrudan çağırıyorsa. (WebSocket'i yalnızca akışa veya uzun ömürlü oturumlara ihtiyacınız varsa kullanın.)
- İstemci ile sunucu arasında bir ters proxy (NGINX, Cloud Load Balancer, K8s Ingress) varsa. HTTP/1.1 özel bir yapılandırma olmadan bunlardan geçer.
- `curl` ile hata ayıklanabilir uç noktalar istiyorsanız.

Maliyet: çağrı başına HTTP çerçeveleme ek yükü (~50–200 µs). İnsan odaklı trafik için ihmal edilebilir düzeydedir; servisten servise yoğun (hot-path) yollar için önemlidir.

### WebSocket {#websocket}

WebSocket'i şu durumlarda seçin:

- Sunucu itmesine (abonelikler, uzun ömürlü olaylar) ihtiyacınız varsa.
- Kalıcı oturumlara (bağlantı başına bir kez yapılan ve birçok çağrı boyunca yeniden kullanılan kimlik doğrulama kurulumu) ihtiyacınız varsa.
- Tarayıcıdan düşük çağrı başı ek yükü istiyorsanız.

Maliyet: sunucu üzerinde bağlantı durumu. WebSocket durum bilgisi tutar (stateful); pod başına bir bağlantı limiti uygulanır.

### TCP {#tcp}

TCP'yi şu durumlarda seçin:

- Özel bir ağ arkasında, küme içi sunucudan sunucuya iletişimde.
- Mümkün olan en düşük gecikmeye ihtiyacınız varsa.
- Ters proxy'ye ihtiyacınız yoksa (TCP yalnızca HTTP destekleyen çoğu proxy'den geçmez).

Maliyet: eş çifti başına bir kalıcı TCP bağlantısı. RPC çağrıları bu bağlantı üzerinde çoğullanır (multiplexed); ek bir bağlantı havuzu gerekmez.

### Unix soketleri {#unix-sockets}

Unix'i şu durumlarda seçin:

- Aynı konak (host) üzerindeki iki sürecin iletişim kurması gerekiyorsa (sidecar deseni, CLI ↔ daemon).
- Dosya sistemi izinleri aracılığıyla işletim sistemi düzeyinde erişim denetimi istiyorsanız.
- Sıfır TCP/TLS ek yükü istiyorsanız.

Sınırlama: yalnızca aynı konak üzerinde çalışır. Omnitron CLI, yerel gözetmenlerle (supervisor) konuşmak için Unix soketleri kullanır.

## Aktarım seçenekleri — ortak {#transport-options--common}

Tüm aktarımlar ortak bir `TransportOptions` temelini (`netron/transport/types.ts`) genişletir. En sık kullanılan alanlar:

| Seçenek             | Varsayılan                                 | Etki                                                                     |
| ------------------- | ------------------------------------------ | ------------------------------------------------------------------------ |
| `port` / `path`     | —                                          | Nerede dinleneceği (sunucu `options` üzerinden ayarlanır)                |
| `host`              | `'0.0.0.0'` (TCP/WS), `'localhost'` (HTTP) | Bağlanılacak ağ arayüzü                                                  |
| `maxPacketSize`     | `16 * 1024 * 1024` (16 MiB)                | Gelen bir paket için kod çözme öncesi kontrol edilen kesin üst sınır     |
| `connectTimeout`    | `10_000`                                   | Hem istemci hem sunucuda aktarım kurulumu ve eş selamlama zaman aşımı    |
| `requestTimeout`    | `5_000`                                    | İstek başına zaman aşımı                                                 |
| `streamTimeout`     | `30_000`                                   | Boştaki akış zaman aşımı                                                 |
| `keepAlive`         | `{ enabled?, interval?, timeout? }`        | Keepalive yapılandırma nesnesi                                           |
| `compression`       | `false`                                    | İleti sıkıştırmasını etkinleştirir                                       |

Aktarıma özgü seçenekler bunun üzerine eklenir:

- **WebSocket** — `maxPayload`, `perMessageDeflate`, `handshakeTimeout`, `protocols`, `pathPrefix`.
- **TCP** — `noDelay` (Nagle'ı devre dışı bırakır), `keepAliveDelay`, `allowHalfOpen`.
- **HTTP** — `cors`, `maxRequestSize` (örn. `'10mb'`), `keepAliveTimeout`, `customRoutes`, `maxAsyncGeneratorItems`, `pathPrefix`.

Birleşik bir `maxPayloadBytes` / `keepAliveMs` / `connectionTimeoutMs` seçeneği **yoktur** — bu adlar mevcut değildir; yukarıdaki gerçek adları kullanın.

## HTTP ve WebSocket arasında istek bütçesi paylaşımı {#share-a-request-budget-across-http-and-websocket}

Süreç başına bir sınırlayıcı (limiter) oluşturun ve aynı istemcilere hizmet veren dinleyicilere aynı nesneyi geçirin. Bir istemci anahtarı, her iki aktarım genelinde tek bir sabit pencereye sahiptir. Sınırlayıcının ayrıca tüm istemciler için sabit bir penceresi vardır. Her pencere ilk kabul edilen istekle başlar ve `windowMs` sonrasında sıfırlanır.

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

HTTP, gövdeyi okumadan önce bir birim rezerve eder. N çağrıdan oluşan bir toplu işlem, ilk işleyici çalışmadan önce N−1 birim daha gerektirir. Toplu işlem kalan kotayı aşarsa, giriş isteği yine de sayılır ve hiçbir işleyici çalışmaz. Bir WebSocket açmak ve bir çağrı veya görev başlatmak birer birim tüketir. Pencere dolduğunda, halihazırda işlemde olan (in-flight) isteklerin yanıtları tamamlanabilir.

Varsayılan anahtar uzak soket adresidir. `trustProxy` seçeneğini yalnızca, sıradan isteklerde ve yükseltmelerde (upgrade) yönlendirme başlıklarının üzerine yazan güvenilir bir proxy aracılığıyla erişilebilen bir dinleyicide etkinleştirin. Kotası dolmuş bir HTTP isteği veya yükseltmesi `429` ve saniye cinsinden `Retry-After` yanıtı alır. Kurulmuş bir WebSocket üzerinde çağırana bir Netron hız sınırı (rate-limit) hatası döner. Bir sonraki çerçevesini teslim edemeyen bir akış veya reddedilmesi hâlâ beklerken göndermeye devam eden bir eş, WebSocket kodu 1013 ile kapatılır. Bu kapanmayı sınırlı yeniden bağlanma geri çekilmesiyle (bounded reconnect backoff) ele alın. İsteğe bağlı `whitelist` içindeki bir anahtar her iki üst sınırı da atlar. Ayrı daemon süreçleri bağımsız pencereler tutar. Aktarım kabulünden sonra yöntem yetkilendirmesi yine de uygulanır.

## Bağlantı limitleri ve yaşam döngüsü {#connection-limits-and-lifecycle}

`Netron`, tek bir bağlantı yöneticisi üzerinden `maxTotalConnections` (varsayılan **100**) ve `maxConnectionsPerPeer` (varsayılan **10**) sınırlarını zorunlu kılar. Bekleyen gelen selamlamalar kapasite kaplar. Giden HTTP eş tanıtıcıları (handle) da sayılır; gelen HTTP istekleri kendi aktarım ara katmanı limitlerini kullanır. Bu ayarların yalnızca uyarı verdiği daha eski bir derlemeden yükseltme yapmadan önce, ölçülen tepe eşzamanlılığa göre limitleri yapılandırın.

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()`, gerçek bağlantıları, eş başına sayıları ve aktarım bayt toplamlarını raporlar. Bağlantı kesildiğinde, el sıkışma (handshake) reddedildiğinde ve kapatma sırasında — hiçbir zaman dinleyen bir sunucu başlatmayan istemciler dahil olmak üzere — yuvalar serbest bırakılır.

Bir eş kimliği (peer ID) bir yönlendirme kimliğidir, **kimlik doğrulama değildir**. Gelen selamlamalar halihazırda bağlı bir kimliğin yerini alamaz. Eşzamanlı kimliği doğrulanmış her sorumlu (principal) için ayrı bir `Netron` örneği kullanın; aynı sunucuda kimliğini yeniden kullanmadan önce eski bağlantıyı kesin. Kimlikler, boşluk/denetim karakterleri olmaksızın 256 karakterle sınırlıdır. Bir selamlama 4096 bayta sığmalı ve `connectTimeout` içinde tamamlanmalıdır.

Netron, eş el sıkışmasıyla birlikte yeniden bağlanmayı da yönetir. Sahip olduğu soketler için ham aktarım yeniden bağlanması devre dışı bırakılır; bu da rekabet eden kurtarma döngülerini önler. Netron'u durdurmak bekleyen el sıkışmaları ve yeniden bağlanmaları iptal eder; geç gelen sonuçlar kapatılır.

Başlatma yalnızca yapılandırılmış her sunucu aktarımı kullanılabilir olduğunda ve başlatıldığında başarılı olur. Herhangi bir dinleyici başarısız olursa, Netron diğer fabrikaların tamamlanmasını bekler, ardından oluşturulan tüm dinleyicileri ve bağlantıları `stop()` ile aynı temizleme yolu üzerinden kapatır. Geç kalan bir fabrika, başarısız bir başlatmanın arkasında soket bırakamaz. WebSocket hazırlığı, konak çözümlemesi ve harici bir HTTP sunucusu dahil olmak üzere yerel dinleyiciyi bekler. Bağlama (bind) hataları, hazır bir bağdaştırıcı (adapter) döndürmek yerine başlatmayı reddeder. Seçeneklerde veya bir `ws://host:0` adresinde `0` portu kullanmak işletim sisteminden boş bir port ister; hiçbir zaman protokol varsayılanını seçmez. Eşzamanlı `stop()` çağrısı bu yaşam döngüsüne katılır; temizleme sürerken yeni bir `start()` veya `connect()` çağrısı reddedilir. Yapılandırma yeniden deneme için kullanılabilir kalır.

Bir kapatma hatası, temiz bir durdurma olarak ele alınmak yerine raporlanır. Diğer kaynaklar yine de serbest bırakılır; başarısız dinleyiciler `stop()` çağrısının yeniden denenebilmesi için kayıtlı kalır. `start()`, eksik bir temizlemenin bıraktığı bir dinleyici üzerinden hazır olduğunu iddia edemez. Yeniden denemeden önce özgün başlatma hatasını ve varsa temizleme hatalarını inceleyin.

Kalıcı RPC bağlantıları bağlantı kesilene kadar kiralanmış (leased) halde kalır. Havuz boyutu, boşta kalma temizliği ve havuz kalp atışı (heartbeat) seçenekleri, doğrudan `connectionManager` üzerinden yönetilen kiralanmamış yedek bağlantılar için geçerlidir; ne ek RPC soketleri oluştururlar ne de başka türlü boşta olan kalıcı bir eşi çıkarırlar (evict). Canlılığını aktarım keepalive mekanizması yönetir.

## TLS {#tls}

Netron aktarımları şu anda yerleşik bir TLS/`tls` seçeneği sunmaz. TLS'yi sürecin önündeki yük dengeleyicide (load balancer), girişte (ingress) veya ters proxy'de sonlandırın — HTTP ve WebSocket bunlardan sorunsuz geçer. Konaklar arası TCP için özel bir ağ veya tünel üzerinden çalıştırın.

Unix soketleri aktarım şifrelemesine ihtiyaç duymaz; erişim denetimleri dosya sistemi izinleridir.

## Aynı servis, birden fazla aktarım — ne değişir? {#same-service-multiple-transports--what-changes}

Servis kodunda hiçbir şey değişmez. Aynı dağıtım (dispatch) mantığı, aynı ara katman yığını, aynı hata eşleme. Aktarım, yöntem gövdesi için görünmezdir.

İstemci tarafında birkaç fark vardır:

- **Tarayıcı** yalnızca HTTP ve WebSocket kullanabilir.
- **Akış yöntemleri** (`AsyncIterable<T>` döndürenler) WS, TCP veya Unix gerektirir — HTTP akış yapamaz.
- **WS bağlantı durumu** çağrılar arasında kalıcıdır. İlk kimlik bilgisi her çağrıdan önce yeniden doğrulanır; iptal (revocation) ve rol değişiklikleri bağlantı anında dondurulmaz. HTTP ise her istekte kimlik doğrulaması yapar.

## Aktarım kayıt defteri {#the-transport-registry}

Aktarımlar takılabilir (pluggable) yapıdadır. **Her `Netron` örneği kendi kayıt defterine sahiptir** (yapıcıda `new TransportRegistry()`), ve bu defter `tcp`, `ws`/`websocket` ile `unix` aktarımlarını otomatik olarak kaydeder. Aktarım arayüzünü uygulayıp **örnek üzerine** kaydederek kendi aktarımınızı ekleyin:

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

Ad daha önce kaydedilmemişse `registerTransportServer` `NotFound` hatası fırlatır, bu nedenle iki çağrı sıralıdır.

Özel aktarımları, bunlara hizmet veren her Netron örneğine kaydedin. Örnek kendi aktarım kayıt defterine sahiptir.

## Çalışma zamanları arası aktarım kullanılabilirliği {#cross-runtime-transport-availability}

| Çalışma Zamanı | HTTP | WebSocket | TCP | Unix |
| -------------- | ---- | --------- | --- | ---- |
| Node           | ✓    | ✓         | ✓   | ✓    |
| Bun            | ✓    | ✓         | ✓   | ✓    |
| Deno           | ✓    | ✓         | ✓   | ✓    |
| Tarayıcı       | ✓    | ✓         | —   | —    |

Yeni oluşturulmuş bir `Netron` örneği `tcp`, `ws`/`websocket` ve `unix` aktarımlarına zaten sahiptir.
**HTTP hiçbir zaman otomatik olarak kaydedilmez** — bir HTTP sunucusu başlatmadan önce onu örnek üzerine kaydedin:

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

Tarayıcılar için [Netron tarayıcı istemcisini](../../frontend/netron/browser.md) kullanın.

## HTTP hataları ve zaman sınırları {#http-failures-and-deadlines}

Titan ve tarayıcı istemcisi, HTTP hatalarını aynı `netron-protocol` sözleşmesi üzerinden çözümler. Sayısal, ondalık dize ve paylaşılan sembolik kodlar; eş, doğrudan bağlantı ve istek başına ipucu yollarında kategorilerini korur. Bilinmeyen uygulama sembolleri, kategori olarak HTTP hata durumuyla birlikte `details.errorCode` içinde kalır. İstek, korelasyon ve izleme üstbilgileri çözümleme sırasında korunur. Bir 401/403 reddi, dahili bir hataya veya yeniden denenebilir bir kesintiye dönüşmemelidir.

Bir istek zaman sınırı, hem yanıt üstbilgilerini hem de gövde tüketimini kapsar. Eşzamanlı her isteğin kendi iptal denetleyicisi vardır; bağlantıyı kapatmak bekleyen tüm istekleri iptal eder. `connection.send()` üzerinden gönderilen geçerli bir istek, aktarım hatalarını ve uzak taraftaki retleri çağırana iletir. Zaman aşımı, uzak taraftaki bir değişikliğin geri alındığı anlamına değil, onayın alınamadığı anlamına gelir.

## Kaçınılması gereken kalıplar {#anti-patterns}

- **Varsayılan olarak dört aktarımın tamamını bağlamak.** Açık olan her aktarım bir port ve bir saldırı yüzeyidir. Yalnızca gerekenleri bağlayın.
- **Servisten servise yoğun yollar için HTTP kullanmak.** Çağrı başına çerçeveleme maliyeti baskın hale gelir. Küme içinde TCP veya WS kullanın.
- **Kısa ömürlü istemciler için WebSocket kullanmak.** Bağlanan, tek bir çağrı yapan ve bağlantıyı kesen kısa ömürlü bir istemci, bağlantı kurulum maliyetini tekrar tekrar öder. HTTP daha basittir.
- **Paket üst sınırını 16 MiB varsayılanında bırakmak.** `maxPacketSize` (ve HTTP'nin `maxRequestSize`) değerini sözleşmenizin gerçekten ihtiyaç duyduğu boyuta düşürün — bu, güvenilmeyen eş aktarımlarında kazara oluşabilecek bellek büyütmesine karşı koruma sağlar.

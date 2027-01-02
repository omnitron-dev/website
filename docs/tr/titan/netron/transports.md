---
sidebar_position: 2
id: "tr/titan/netron/transports"
slug: "/tr/docs/titan/netron/transports"
title: "Aktarım Protokolleri"
description: "HTTP, WebSocket, TCP, Unix — hangisini seçmeli ve nasıl yapılandırmalı."
locale: "tr"
canonicalId: "titan/netron/transports"
canonicalSha256: "fda5b2ac3cad52a5"
---

# Aktarım Protokolleri {#transports}

Aktarım protokolü (transport), Netron'un iletişimde kullandığı hat protokolüdür. Dört tanesi yerleşik olarak gelir ve her biri isteğe bağlı olarak etkinleştirilir. Aynı `@Service` sınıfına bağladığınız herhangi bir aktarım protokolü üzerinden; aynı çağrı kuralı, çağırma yetkilendirmesi ve hata eşlemesi ile erişilebilir (HTTP buna ek olarak `MiddlewarePipeline` çalıştırır).

## Dört aktarım protokolü {#the-four-transports}

| Aktarım   | En uygun kullanım alanı                                                  | Gecikme   | İş Hacmi   | Akış |
| --------- | ------------------------------------------------------------------------ | --------- | ---------- | ---- |
| HTTP      | Tarayıcılar, REST entegrasyonları, ters vekil (reverse proxy) ortamları  | Orta      | Düşük–orta | Hayır |
| WebSocket | Tarayıcı abonelikleri, kalıcı istemci oturumları                         | Düşük     | Yüksek     | Evet |
| TCP       | Küme içi servisten servise iletişim                                      | En düşük  | En yüksek  | Evet |
| Unix      | Sidecar'lar, CLI ↔ daemon, düşük ek yüklü yerel IPC                      | En düşük  | En yüksek  | Evet |

## Aktarım protokollerini yapılandırma {#configuring-transports}

Uygulamanın `Netron` örneğine aktarım protokollerini **başlatmadan önce** kaydedin. `registerTransportServer` bir sunucu yapılandırması saklar; `app.start()` ise kayıtlı dinleyicileri başlatır:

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

`registerTransportServer(name, { name, options })` bir aktarım anahtarı, bir sunucu etiketi ve bir `options` nesnesi (`{ host?, port?, path?, … }`) alır. Yalnızca başlattığınız aktarım protokolleri bağlanır. Kısıtlanmamış olarak yayımlanan bir servise bağlı olan tüm aktarım protokollerinden erişilebilir. Uzak yüzeyini servis veya üye bildiriminde kısıtlayın:

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

Geçerli yüzey, servis ve üye kısıtlamalarının kesişimidir. `transports` alanını belirtmemek herhangi bir kısıtlama eklemez; `[]` ise tüm uzak aktarım protokollerini reddeder. `ws`, `websocket` olarak normalleştirilir. Özel aktarım protokolleri dinleyici etiketini değil, kendi uygulamalarının `name` değerini kullanır. Geçersiz bildirimler yayımlama sırasında başarısız olur. Kısıtlamalar dinleyicileri başlatmaz veya kimlik doğrulama ve izinlerin yerini almaz.

Gelen aktarım protokolünü sunucu belirler. Bir istek başlığı veya RPC argümanı başka bir aktarım kimliği seçemez. HTTP çağrıları ve toplu istekler, kalıcı metot çağrıları ve özellik işlemleri aynı sınırı uygular. Keşif, OpenAPI ve döndürülen iç içe servis arayüzleri karşılık gelen yüzeyi gösterir; bilinen bir servis adını veya tanım kimliğini çağırmak bu kısıtlamayı aşmaz. Güvenilir süreç içi çağrılar yerel işlemler olarak kalır.

Arayüz keşfi bir aktarım kısıtlaması tarafından reddedilirse istemci, bilinmeyen bir servis için verilenle aynı servis-bulunamadı yanıtını alır. Sunucu; istenen servisi, eş kimliğini ve gerçek gelen aktarım protokolünü içeren bir uyarı günlüğü kaydeder; böylece operatörler özel bir servisi çağırana ifşa etmeden reddedilen bir rotayı eksik bir yayımdan ayırt edebilir.

Yönlendirilen tanımlar isteğe bağlı aktarım kısıtlamaları taşır. Bir ağ geçidi bunları genişletemez; bu alanlara sahip olmayan daha eski yayıncılardan gelen tanımlar aktarım bakımından kısıtlanmamış olarak kalır. Uzak yönlendirme ayrıca açık bir [ağ geçidi ACL'si](./authentication.md#forwarding-through-a-gateway) gerektirir.

## Hangisini ne zaman seçmeli {#when-to-choose-what}

### HTTP {#http}

HTTP'yi şu durumlarda seçin:

- Tarayıcılar servisinizi doğrudan çağırıyorsa. (Yalnızca akışa veya uzun ömürlü oturumlara ihtiyacınız varsa WebSocket kullanın.)
- İstemci ile sunucu arasında bir ters vekil (NGINX, Cloud Load Balancer, K8s Ingress) bulunuyorsa. HTTP/1.1 özel bir yapılandırma olmadan bunlardan geçer.
- curl ile hata ayıklanabilir uç noktalar istiyorsanız.

Maliyet: çağrı başına HTTP çerçeveleme ek yükü (~50–200 µs). İnsan kaynaklı trafik için önemsizdir; servisten servise sıcak yollar için önemlidir. Node.js üzerinde `HttpNativeServer`, `res.once('close', ...)` olayına bir `AbortController` bağlar (istemci gövdeyi okurken bağlantıyı keserse hız sınırlayıcıyı `499` durumuyla sonlandırır), gövdesiz `Request` örneklerini klonlamadan yeniden kullanır ve küçük HTTP `200` `application/json` `/netron/invoke` yanıtlarını (`<= 4096` karakter, `content-encoding` olmadan) bir Web `ReadableStream` içine sarmak yerine geri basınç boşaltmasıyla doğrudan `ServerResponse` üzerine yazar.

### WebSocket {#websocket}

WebSocket'i şu durumlarda seçin:

- Sunucudan istemciye itme (abonelikler, uzun ömürlü olaylar) gerekiyorsa.
- Kalıcı oturumlara (bağlantı başına bir kez kimlik doğrulama kurulumu yapılıp birçok çağrı boyunca yeniden kullanılması) ihtiyacınız varsa.
- Bir tarayıcıdan çağrı başına düşük ek yük istiyorsanız.

Maliyet: sunucuda bağlantı durumu tutulması. WebSocket durumludur; pod başına bir bağlantı sınırı uygulanır.

### TCP {#tcp}

TCP'yi şu durumlarda seçin:

- Özel bir ağın arkasında, küme içi sunucudan sunucuya iletişim kuruyorsanız.
- Mümkün olan en düşük gecikmeye ihtiyacınız varsa.
- Bir ters vekile ihtiyacınız yoksa (TCP yalnızca HTTP destekleyen çoğu vekil sunucudan geçmez).

Maliyet: eş çifti başına bir kalıcı TCP bağlantısı. RPC çağrıları bu bağlantı üzerinde çoğullanır; ek bir bağlantı havuzuna gerek yoktur.

### Unix soketleri {#unix-sockets}

Unix'i şu durumlarda seçin:

- Aynı makinedeki iki sürecin haberleşmesi gerekiyorsa (sidecar deseni, CLI ↔ daemon).
- Dosya sistemi izinleri aracılığıyla işletim sistemi düzeyinde erişim kontrolü istiyorsanız.
- Sıfır TCP/TLS ek yükü istiyorsanız.

Sınırlama: yalnızca aynı makine içinde çalışır. Omnitron CLI, yerel denetleyicilerle konuşmak için Unix soketlerini kullanır.

## Aktarım seçenekleri — ortak {#transport-options--common}

Tüm aktarım protokolleri ortak bir `TransportOptions` temelini (`netron/transport/types.ts`) genişletir. En sık kullanılan alanlar:

| Seçenek             | Varsayılan                                 | Etki                                                                 |
| ------------------- | ------------------------------------------ | -------------------------------------------------------------------- |
| `port` / `path`     | —                                          | Dinlenecek konum (sunucu `options` üzerinden ayarlanır)              |
| `host`              | `'0.0.0.0'` (TCP/WS), `'localhost'` (HTTP) | Bağlanılacak ağ arayüzü                                              |
| `maxPacketSize`     | `16 * 1024 * 1024` (16 MiB)                | Gelen paket için kod çözme öncesi denetlenen kesin üst sınır         |
| `connectTimeout`    | `10_000`                                   | İstemci ve sunucuda aktarım kurulumu ve eş selamlama son süresi      |
| `requestTimeout`    | `5_000` (temel); `HttpNativeServer` üzerinde `30_000` (`0` devre dışı bırakır) | İstek başına zaman aşımı |
| `streamTimeout`     | `60_000` (`NetronOptions` üzerinde)        | Boşta kalan akış zaman aşımı (`NetronReadableStream`, aktarım bazlı `TransportOptions` yerine `NetronOptions.streamTimeout` değerini okur) |
| `keepAlive`         | `{ enabled?, interval?, timeout? }`        | Keepalive yapılandırma nesnesi                                       |
| `compression`       | `false`                                    | İleti sıkıştırmasını etkinleştirir                                   |

Aktarım protokolüne özgü seçenekler bunun üzerine eklenir:

- **WebSocket** — `maxPayload`, `perMessageDeflate`, `handshakeTimeout`, `protocols`, `pathPrefix`.
- **TCP** — `noDelay` (Nagle'ı devre dışı bırakır), `keepAliveDelay`, `allowHalfOpen`.
- **HTTP** — `cors`, `maxRequestSize` (ör. `'10mb'`), `keepAliveTimeout`, `customRoutes`, `maxAsyncGeneratorItems`, `pathPrefix`.

Birleşik bir `maxPayloadBytes` / `keepAliveMs` / `connectionTimeoutMs` seçeneği **yoktur** — bu adlar mevcut değildir; yukarıdaki gerçek adları kullanın.

## HTTP ve WebSocket arasında istek bütçesi paylaşımı {#share-a-request-budget-across-http-and-websocket}

Süreç başına bir sınırlayıcı oluşturun ve aynı istemcilere hizmet veren dinleyicilere aynı nesneyi geçirin. Bir istemci anahtarı her iki aktarım protokolü genelinde tek bir sabit pencereye sahiptir. Sınırlayıcı ayrıca tüm istemciler için ortak bir sabit pencere de tutar. Her pencere kabul edilen ilk istekle başlar ve `windowMs` sonrasında sıfırlanır.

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

HTTP, gövdeyi okumadan önce bir birim ayırır. N çağrılık bir toplu istek, ilk işleyici çalışmadan önce N−1 birim daha gerektirir. Toplu istek kalan kotayı aşarsa gelen istek yine sayılır ve hiçbir işleyici çalışmaz. Bir WebSocket bağlantısı açmak ve bir çağrı veya görev başlatmak birer birim tüketir. Pencere dolduğunda halihazırda işlemde olan isteklerin yanıtları tamamlanabilir.

Varsayılan anahtar uzak soket adresidir. `trustProxy` seçeneğini yalnızca sıradan isteklerde ve yükseltmelerde yönlendirme başlıklarının üzerine yazan güvenilir bir vekil sunucu üzerinden erişilebilen dinleyicilerde etkinleştirin. Kotası tükenen bir HTTP isteği veya yükseltmesi `429` durum kodu ve saniye cinsinden `Retry-After` başlığı alır (`HttpClient` bunu ikinci bir gönderim yapmadan `retryAfterMs` değerine ayrıştırır; ortak `RetryManager` varsayılan ilkesi, bir işleyici yazma işlemini tamamladıktan sonra `429` döndürebileceğinden HTTP `429` yanıtını otomatik olarak yeniden denemeden önce `idempotent: true` olmasını gerektirir). Hem istemci başına pencere hem de genel pencere aynı anda tükendiğinde sınırlayıcı, her iki bütçeden de harcama yapmadan reddi `clientRefusals` altında bir kez sayar, `limit: maxRequests` değerini raporlar ve `retryAfter` süresinin her iki pencereyi de kapsaması için `resetAt = Math.max(client.resetAt, global.resetAt)` hesaplar.

`totals` altında canlı kabul toplamlarını incelemek için `requestLimiter.getStats()` çağrısını yapın: `{ admitted, refunded, clientRefusals, globalRefusals }` (oluşturulmasından veya dört sayacın tümünü `0` değerine sıfırlayan son `destroy()` çağrısından bu yana kabul edilen/iade edilen maliyet birimlerini ve retleri sayar). Kurulmuş bir WebSocket üzerinde çağırana bir Netron hız sınırı hatası döner. Bir sonraki çerçevesini teslim edemeyen bir akış veya reddi hâlâ beklerken göndermeye devam eden bir eş, WebSocket kodu 1013 ile kapatılır. Bu kapanışı sınırlı yeniden bağlanma geri çekilmesiyle ele alın. İsteğe bağlı `whitelist` listesindeki bir anahtar her iki üst sınırı da atlar. Ayrı daemon süreçleri bağımsız pencereler tutar. Aktarım kabulünden sonra metot yetkilendirmesi yine de uygulanır.

## Bağlantı limitleri ve yaşam döngüsü {#connection-limits-and-lifecycle}

`Netron`, `maxTotalConnections` (varsayılan **100**) ve
`maxConnectionsPerPeer` (varsayılan **10**) limitlerini tek bir bağlantı yöneticisi üzerinden uygular. Bekleyen
gelen selamlamalar da kapasite kullanır. Giden HTTP eş tanıtıcıları da sayılır;
gelen HTTP istekleri kendi aktarım ara katmanı limitlerini kullanır. Bu ayarların yalnızca
uyarı verdiği eski bir sürümden yükseltme yapmadan önce, limitleri ölçülen tepe
eşzamanlılığa göre yapılandırın.

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()` gerçek bağlantıları, eş başına sayıları
ve aktarım bayt toplamlarını raporlar. Bağlantı kesildiğinde, el sıkışma reddedildiğinde
ve kapatma sırasında — hiç dinleme sunucusu başlatmayan istemciler dahil — yuvalar serbest bırakılır.

Bir eş kimliği (peer ID) bir yönlendirme kimliğidir; **kimlik doğrulama değildir**. Gelen selamlamalar
hâlihazırda bağlı olan bir kimliğin yerine geçemez. Eşzamanlı kimliği doğrulanmış her sorumlu için
ayrı bir `Netron` örneği kullanın; aynı sunucuda kimliğini yeniden kullanmadan önce
eski bağlantıyı kesin. Kimlikler, boşluk veya kontrol karakteri içermeyen en fazla 256 karakterle
sınırlıdır. Bir selamlama 4096 bayta sığmalı ve `connectTimeout` süresi içinde
tamamlanmalıdır.

Netron, eş el sıkışmasıyla birlikte yeniden bağlanmayı da yönetir. Sahip olduğu soketler için
ham aktarım yeniden bağlanması devre dışı bırakılır; bu da rekabet eden kurtarma döngülerini önler.
Netron'u durdurmak bekleyen el sıkışmaları ve yeniden bağlanmaları iptal eder; geç gelen sonuçlar kapatılır.

Başlatma, yalnızca yapılandırılmış tüm sunucu aktarımları kullanılabilir olduğunda ve
başlatıldığında başarılı olur. Herhangi bir dinleyici başarısız olursa Netron diğer fabrikaların sonuçlanmasını bekler,
ardından oluşturulan tüm dinleyicileri ve bağlantıları `stop()` ile aynı temizleme yolunu kullanarak
kapatır. Geç tamamlanan bir fabrika, başarısız bir başlatmanın ardından geride açık bir soket bırakamaz.
WebSocket hazırlığı, ana bilgisayar çözümlemesi ve harici bir HTTP sunucusu dahil olmak üzere
yerel dinleyiciyi bekler. Bağlama hataları, hazır bir bağdaştırıcı döndürmek yerine başlatmayı reddeder.
Seçeneklerde veya `ws://host:0` adresinde `0` portu işletim sisteminden boş bir port
ister; hiçbir zaman protokol varsayılanını seçmez.
Eşzamanlı `stop()` çağrıları bu yaşam döngüsüne katılır; temizleme çalışırken yeni bir
`start()` veya `connect()` çağrısı reddedilir. Yapılandırma yeniden deneme için kullanılabilir kalır.

Kapatma hatası temiz bir durdurma olarak ele alınmaz, raporlanır. Diğer kaynaklar
yine de serbest bırakılır; başarısız dinleyiciler kayıtlı kalır, böylece `stop()` yeniden denenebilir.
`start()`, tamamlanmamış bir temizlemeden kalan bir dinleyici üzerinde hazır olduğunu iddia edemez.
Yeniden denemeden önce özgün başlatma hatasını ve varsa temizleme hatalarını inceleyin.

Kalıcı RPC bağlantıları, bağlantı kesilene kadar kiralanmış durumda kalır. Havuz boyutu, boşta kalma
temizliği ve havuz nabız (heartbeat) seçenekleri doğrudan `connectionManager` üzerinden yönetilen
kiralanmamış yedek bağlantılar için geçerlidir; ne ek RPC soketleri oluşturur ne de aksi takdirde
boşta duran kalıcı bir eşi havuzdan çıkarır. `ConnectionManager`, kontrol/edinme/hata/kapatma
sırasında bayat sağlık yoklamalarını iptal eder, aktarım kapatmalarını sıralar (`stop()` içinde
hâlihazırda kapanmakta olan bağlantıları bekler), `connection:idle` sonrasında boşta adayları
yeniden kontrol eder ve dinleyici istisnalarını izole eder. `BaseConnection`, kodu çözülmüş ikili
bir paketi yeniden kodlamadan doğrudan tekil `BinaryTransportAdapter` → `RemotePeer`
dinleyicisine iletir; ek dinleyiciler kayıtlı olduğunda ise sıralı `'packet'` /
`'message'` olaylarını teslim etmeye devam eder. Aktarım canlı tutma (keepalive) mekanizması kendi canlılığını yönetir.

## TLS {#tls}

Netron aktarımları şu anda yerleşik bir TLS/`tls` seçeneği
sunmaz. TLS'i sürecin önündeki yük dengeleyicide, ingress'te veya ters vekilde
sonlandırın — HTTP ve WebSocket bunların üzerinden sorunsuz geçer.
Ana bilgisayarlar arası TCP için özel bir ağ veya tünel üzerinden çalıştırın.

Unix soketleri aktarım şifrelemesine ihtiyaç duymaz; erişim kontrolleri
dosya sistemi izinleriyle sağlanır.

## Aynı servis, birden fazla aktarım — ne değişir? {#same-service-multiple-transports--what-changes}

Servis kodunda hiçbir şey değişmez. Aynı yönlendirme mantığı, aynı çağrı
yetkilendirmesi ve aynı hata eşlemesi kullanılır (HTTP ek olarak
`MiddlewarePipeline` çalıştırır). Aktarım, metot gövdesi için görünmezdir.

İstemci tarafında birkaç fark vardır:

- **Tarayıcı** yalnızca HTTP ve WebSocket kullanabilir.
- **Akış metotları** (`AsyncIterable<T>` döndürenler) WS, TCP veya Unix
  gerektirir — HTTP akış yapamaz.
- **WS bağlantı durumu** çağrılar arasında korunur. Başlangıçtaki kimlik bilgisi
  her çağrıdan önce yeniden doğrulanır; yetki iptali ve rol değişiklikleri bağlantı anında
  dondurulmaz. HTTP ise her istekte kimlik doğrulaması yapar.

## Aktarım kayıt defteri {#the-transport-registry}

Aktarımlar takılabilir yapıdadır. **Her `Netron` örneği kendi kayıt defterine
sahiptir** (yapıcıda `new TransportRegistry()`), bu da `tcp`, `ws`/`websocket`
ve `unix` aktarımlarını otomatik olarak kaydeder. Aktarım arayüzünü uygulayıp
**örnek üzerine** kaydederek kendi aktarımınızı ekleyebilirsiniz:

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

Ad önce kaydedilmediyse `registerTransportServer` `NotFound` fırlatır,
dolayısıyla bu iki çağrı sıralıdır.

Özel aktarımları, onları sunan her Netron örneğine kaydedin. Aktarım kayıt defterinin sahibi örneğin kendisidir.

## Çalışma zamanları arasında aktarım kullanılabilirliği {#cross-runtime-transport-availability}

| Çalışma Zamanı | HTTP | WebSocket | TCP | Unix |
| -------------- | ---- | --------- | --- | ---- |
| Node           | ✓    | ✓         | ✓   | ✓    |
| Bun            | ✓    | ✓         | ✓   | ✓    |
| Deno           | ✓    | ✓         | ✓   | ✓    |
| Tarayıcı       | ✓    | ✓         | —   | —    |

Yeni bir `Netron` örneğinde `tcp`, `ws`/`websocket` ve `unix` zaten kayıtlıdır.
**HTTP hiçbir zaman otomatik olarak kaydedilmez** — bir HTTP sunucusu başlatmadan
önce örnek üzerine kaydedin:

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

Tarayıcılar için [Netron tarayıcı istemcisini](../../frontend/netron/browser.md) kullanın.

## HTTP hataları ve son teslim süreleri {#http-failures-and-deadlines}

Titan ve tarayıcı istemcisi, HTTP hatalarını aynı `netron-protocol` sözleşmesi
üzerinden çözümler. Sayısal, ondalık dize ve paylaşılan sembolik kodlar; eş,
doğrudan bağlantı ve istek başına ipucu yollarında kategorilerini korur.
Bilinmeyen uygulama sembolleri, kategori olarak HTTP başarısızlık durumuyla birlikte
`details.errorCode` içinde kalır. İstek, korelasyon ve izleme başlıkları çözümleme sonrasında korunur.
Bir 401/403 reddi, dahili bir hataya veya yeniden denenebilir bir kesintiye dönüşmemelidir.

Bir istek son teslim süresi hem yanıt başlıklarını hem de gövde tüketimini kapsar.
HTTP sunucusunda geçerli çağrı son teslim süresi, `requestTimeout` ve çağıranın
`hints.timeout` değerlerinden daha kısa olan pozitif değerdir (`2_147_483_647` ms ile sınırlandırılmıştır;
`requestTimeout: 0` sunucu üst sınırını devre dışı bırakırken pozitif çağıran ipuçları geçerli
olmaya devam eder). Sıralı toplu iş (batch) öğelerinin her biri kendi son teslim süresini toplu iş
başlangıcından itibaren ölçer ve zaman aşımına uğrayan bir önceki öğe geri sarılırken sırasını korur.
Hem hızlı yol hem de ara katman çağrıları `getCurrentInvocationContext()` ve
`NetronMiddlewareContext` üzerinde `signal` (`AbortSignal`) ve `deadline` (yerel
`performance.now()` saati) sunar; ara katman, işleyiciler ve eşzamansız üreteç `yield`
noktaları çevresinde iptali denetler; yarıda kesilen işleyiciler `finishing` içinde izlenmeye
devam eder, böylece `HttpServer.drain()` (boşaltma zaman aşımına kadar) onları bekler. Node Netron HTTP
istemcileri (`HttpTransportClient`, `HttpConnection`, `HttpRemotePeer`) üst çağrının
`signal`/`deadline` değerlerini otomatik olarak devralır, ağ üzerinden yalnızca kalan göreli
`hints.timeout` değerini iletir ve `/netron/invoke` POST isteklerinde `redirect: 'error'`
uygular. Eşzamanlı her isteğin kendi iptal denetleyicisi vardır; bağlantıyı kapatmak
bekleyen tüm istekleri iptal eder. `connection.send()` üzerinden gönderilen geçerli bir istek,
aktarım hatalarını ve uzak reddetmeleri çağırana iletir. Zaman aşımı,
onayın alınmadığı anlamına gelir; uzak bir mutasyonun geri alındığı anlamına gelmez.

## Kaçınılması gereken kalıplar {#anti-patterns}

- **Varsayılan olarak dört aktarımın tamamını bağlamak.** Her açık aktarım
  bir port ve bir saldırı yüzeyidir. Yalnızca gerekenleri bağlayın.
- **Servisten servise sık kullanılan yollar için HTTP kullanmak.** Çağrı başına
  çerçeveleme maliyeti baskın hâle gelir. Küme içinde TCP veya WS kullanın.
- **Kısa ömürlü istemciler için WebSocket kullanmak.** Bağlanan, tek bir çağrı
  yapan ve bağlantıyı kesen kısa ömürlü bir istemci, bağlantı kurulum maliyetini
  tekrar tekrar öder. HTTP daha basittir.
- **Paket tavanını 16 MiB varsayılanında bırakmak.** `maxPacketSize`
  (ve HTTP'nin `maxRequestSize`) değerini sözleşmenizin gerçekten ihtiyaç
  duyduğu boyuta indirin — bu, güvenilmeyen eş aktarımlarında kazara oluşabilecek
  bellek büyümesine karşı koruma sağlar.

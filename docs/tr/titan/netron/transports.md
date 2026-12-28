---
sidebar_position: 2
id: "tr/titan/netron/transports"
slug: "/tr/docs/titan/netron/transports"
title: "Aktarım Protokolleri"
description: "HTTP, WebSocket, TCP, Unix — nasıl seçilir ve nasıl yapılandırılır."
locale: "tr"
canonicalId: "titan/netron/transports"
canonicalSha256: "fc36c063e97b8338"
---

# Aktarım Protokolleri {#transports}

Aktarım protokolü (transport), Netron'un hat üzerinde konuştuğu iletişim protokolüdür. Dört tanesi yerleşik olarak gelir; her biri isteğe bağlı olarak etkinleştirilir. Aynı `@Service` sınıfına, bağladığınız herhangi bir aktarım protokolü üzerinden aynı çağrı kuralı ve aynı middleware yığınıyla erişilebilir.

## Dört aktarım protokolü {#the-four-transports}

| Aktarım Protokolü | En uygun kullanım | Gecikme | Aktarım hızı | Akış (Streaming) |
| ----------------- | --------------------------------------------------------------------- | -------- | ------------ | ---------------- |
| HTTP | Tarayıcılar, REST entegrasyonları, ters vekil (reverse-proxy) ortamları | Orta | Düşük–orta | Hayır |
| WebSocket | Tarayıcı abonelikleri, kalıcı istemci oturumları | Düşük | Yüksek | Evet |
| TCP | Küme içi servisten servise iletişim | En düşük | En yüksek | Evet |
| Unix | Sidecar'lar, CLI ↔ arka plan servisi (daemon), düşük ek yüklü yerel IPC | En düşük | En yüksek | Evet |

## Aktarım protokollerini yapılandırma {#configuring-transports}

Aktarım protokollerini uygulamanın `Netron` örneğine **başlatmadan önce** kaydedin. `registerTransportServer` bir sunucu yapılandırması saklar; `app.start()` ise kayıtlı dinleyicileri başlatır:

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

`registerTransportServer(name, { name, options })` bir aktarım anahtarı, bir sunucu etiketi ve bir `options` nesnesi (`{ host?, port?, path?, … }`) alır. Yalnızca başlattığınız aktarım protokolleri bağlanır. Kısıtlanmamış olarak yayımlanan bir servise bağlı olan her aktarım protokolü üzerinden erişilebilir. Uzak erişim yüzeyini servis veya üye bildiriminde kısıtlayın:

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

Etkin erişim yüzeyi, servis ve üye kısıtlamalarının kesişimidir. `transports` alanını belirtmemek herhangi bir kısıtlama eklemez; `[]` ise tüm uzak aktarım protokollerini reddeder. `ws`, `websocket` olarak normalleştirilir. Özel aktarım protokolleri, dinleyici etiketini değil kendi uygulamalarının `name` değerini kullanır. Geçersiz bildirimler yayımlama sırasında başarısız olur. Kısıtlamalar dinleyici başlatmaz ya da kimlik doğrulama ve izinlerin yerini almaz.

Giriş aktarım protokolünü sunucu belirler. Bir istek başlığı veya RPC argümanı başka bir aktarım kimliği seçemez. HTTP çağrıları ve toplu istekler (batch), kalıcı yöntem çağrıları ve özellik (property) işlemlerinin tümü aynı sınırı uygular. Keşif (discovery), OpenAPI ve döndürülen iç içe servis arayüzleri karşılık gelen erişim yüzeyini gösterir; bilinen bir servis adını veya tanım kimliğini çağırmak bu kısıtlamayı aşmaz. Güvenilir süreç içi (in-process) çağrılar yerel işlem olarak kalır.

Arayüz keşfi bir aktarım kısıtlaması tarafından reddedilirse, istemci bilinmeyen bir servis için aldığıyla aynı servis bulunamadı yanıtını alır. Sunucu; istenen servis, eş (peer) kimliği ve gerçek giriş aktarım protokolü ile bir uyarı günlüğü kaydeder; böylece operatörler özel bir servisi çağırana ifşa etmeden reddedilen bir rotayı eksik bir yayımlamadan ayırt edebilir.

Yönlendirilen (forwarded) tanımlar isteğe bağlı aktarım kısıtlamaları taşır. Bir ağ geçidi bunları genişletemez; bu alanlara sahip olmayan daha eski yayıncılardan gelen tanımlarda aktarım açısından kısıtlama bulunmaz. Uzak yönlendirme ayrıca açık bir [ağ geçidi ACL'si](./authentication.md#forwarding-through-a-gateway) gerektirir.

## Hangisini ne zaman seçmeli {#when-to-choose-what}

### HTTP {#http}

Şu durumlarda HTTP seçin:

- Tarayıcılar servisinizi doğrudan çağırıyorsa. (Yalnızca akış veya uzun ömürlü oturumlara ihtiyacınız varsa WebSocket kullanın.)
- İstemci ile sunucu arasında bir ters vekil (NGINX, Cloud Load Balancer, K8s Ingress) bulunuyorsa. HTTP/1.1 özel yapılandırma gerektirmeden bunlardan geçer.
- `curl` ile hata ayıklanabilir uç noktalar istiyorsanız.

Maliyet: çağrı başına HTTP çerçeveleme ek yükü (~50–200 µs). İnsan odaklı trafik için ihmal edilebilir düzeydedir; servisten servise yoğun (hot-path) iletişimde ise belirgindir.

### WebSocket {#websocket}

Şu durumlarda WebSocket seçin:

- Sunucu taraflı itme (server-push; abonelikler, uzun ömürlü olaylar) gerekiyorsa.
- Kalıcı oturumlara ihtiyacınız varsa (kimlik doğrulama bağlantı başına bir kez kurulur ve birçok çağrıda yeniden kullanılır).
- Tarayıcıdan çağrı başına düşük ek yük istiyorsanız.

Maliyet: sunucuda bağlantı durumu (state) tutulması. WebSocket durum bilgilidir (stateful); pod başına bağlantı sınırı uygulanır.

### TCP {#tcp}

Şu durumlarda TCP seçin:

- Özel bir ağ arkasında, küme içi sunucudan sunucuya iletişim kuruyorsanız.
- Mümkün olan en düşük gecikmeye ihtiyacınız varsa.
- Ters vekile ihtiyacınız yoksa (TCP, yalnızca HTTP destekleyen çoğu vekilden geçmez).

Maliyet: her eş çifti başına bir kalıcı TCP bağlantısı. RPC çağrıları bu bağlantı üzerinde çoğullanır (multiplexed); ek bir bağlantı havuzu gerekmez.

### Unix soketleri {#unix-sockets}

Şu durumlarda Unix seçin:

- Aynı makine (host) üzerindeki iki sürecin iletişim kurması gerekiyorsa (sidecar deseni, CLI ↔ daemon).
- Dosya sistemi izinleri aracılığıyla işletim sistemi düzeyinde erişim denetimi istiyorsanız.
- Sıfır TCP/TLS ek yükü istiyorsanız.

Sınırlama: yalnızca aynı makine içinde çalışır. Omnitron CLI, yerel denetleyicilerle (supervisor) konuşmak için Unix soketlerini kullanır.

## Aktarım seçenekleri — ortak {#transport-options--common}

Tüm aktarım protokolleri ortak bir `TransportOptions` tabanını (`netron/transport/types.ts`) genişletir. En sık kullanılan alanlar:

| Seçenek | Varsayılan | Etki |
| ---------------- | ------------------------------------------ | ------------------------------------------------------------------------ |
| `port` / `path` | — | Dinlenecek adres (sunucu `options` üzerinden ayarlanır) |
| `host` | `'0.0.0.0'` (TCP/WS), `'localhost'` (HTTP) | Bağlanılacak ağ arayüzü |
| `maxPacketSize` | `16 * 1024 * 1024` (16 MiB) | Gelen paket için çözümleme öncesi kontrol edilen kesin üst sınır |
| `connectTimeout` | `10_000` | İstemci ve sunucuda aktarım kurulumu ve eş selamlama (greeting) zaman aşımı |
| `requestTimeout` | `5_000` | İstek başına zaman aşımı |
| `streamTimeout` | `30_000` | Boşta kalan akış zaman aşımı |
| `keepAlive` | `{ enabled?, interval?, timeout? }` | Keepalive yapılandırma nesnesi |
| `compression` | `false` | Mesaj sıkıştırmayı etkinleştirir |

Aktarım protokolüne özgü seçenekler bunun üzerine eklenir:

- **WebSocket** — `maxPayload`, `perMessageDeflate`, `handshakeTimeout`, `protocols`, `pathPrefix`.
- **TCP** — `noDelay` (Nagle algoritmasını devre dışı bırakır), `keepAliveDelay`, `allowHalfOpen`.
- **HTTP** — `cors`, `maxRequestSize` (ör. `'10mb'`), `keepAliveTimeout`, `customRoutes`, `maxAsyncGeneratorItems`, `pathPrefix`.

Birleştirilmiş bir `maxPayloadBytes` / `keepAliveMs` / `connectionTimeoutMs` seçeneği **yoktur** — bu adlar mevcut değildir; yukarıdaki gerçek seçenek adlarını kullanın.

## HTTP ve WebSocket arasında istek bütçesini paylaşma {#share-a-request-budget-across-http-and-websocket}

Süreç başına bir sınırlayıcı (limiter) oluşturun ve aynı istemcilere hizmet veren dinleyicilere aynı nesneyi geçin. Bir istemci anahtarı, her iki aktarım protokolü genelinde tek bir sabit pencereye sahiptir. Sınırlayıcının ayrıca tüm istemciler için sabit bir penceresi bulunur. Her pencere kabul edilen ilk istekle başlar ve `windowMs` sonrasında sıfırlanır.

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

HTTP, gövdeyi okumadan önce bir birim rezerve eder. N adet çağrıdan oluşan bir toplu istek (batch), ilk işleyici (handler) çalışmadan önce N−1 birim daha gerektirir. Toplu istek kalan kotayı aşarsa, giriş isteği yine de sayılır ve hiçbir işleyici çalışmaz. Bir WebSocket açmak ve bir çağrı veya görev başlatmak birer birim tüketir. Pencere dolduğunda, halihazırda işlenmekte olan (in-flight) isteklerin yanıtları tamamlanabilir.

Varsayılan anahtar uzak soket adresidir. `trustProxy` seçeneğini yalnızca olağan isteklerde ve yükseltmelerde (upgrade) yönlendirme başlıklarının üzerine yazan güvenilir bir vekil üzerinden erişilebilen dinleyicilerde etkinleştirin. Kotası tükenen bir HTTP isteği veya yükseltmesi `429` yanıtı ve saniye cinsinden `Retry-After` başlığı alır. Kurulmuş bir WebSocket bağlantısında ise çağırana bir Netron hız sınırı (rate-limit) hatası döner. Bir sonraki çerçevesini iletemeyen bir akış veya reddi hala beklerken göndermeye devam eden bir eş, WebSocket kodu 1013 ile kapatılır. Bu kapanışı sınırlı yeniden bağlanma geri çekilmesiyle (bounded reconnect backoff) ele alın. İsteğe bağlı `whitelist` içindeki bir anahtar her iki üst sınırı da atlar. Ayrı daemon süreçleri bağımsız pencereler tutar. Yöntem yetkilendirmesi, aktarım kabulünden sonra yine uygulanır.

## Bağlantı limitleri ve yaşam döngüsü {#connection-limits-and-lifecycle}

`Netron`, tek bir bağlantı yöneticisi aracılığıyla `maxTotalConnections` (varsayılan **100**) ve `maxConnectionsPerPeer` (varsayılan **10**) sınırlarını uygular. Bekleyen gelen selamlamalar kapasite kaplar. Giden HTTP eş tanıtıcıları (handle) da sayılır; gelen HTTP istekleri ise kendi aktarım middleware limitlerini kullanır. Bu ayarların yalnızca uyarı verdiği eski bir sürümden yükseltme yapmadan önce, ölçülen tepe eşzamanlılığa göre limitleri yapılandırın.

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()`, gerçek bağlantıları, eş başına sayıları ve aktarım bayt toplamlarını raporlar. Yuvalar (slot); bağlantı kesildiğinde, el sıkışma (handshake) reddedildiğinde ve kapatma (shutdown) sırasında serbest bırakılır — buna hiçbir zaman dinleyici sunucu başlatmayan istemciler de dahildir.

Eş kimliği (peer ID) bir yönlendirme kimliğidir, **kimlik doğrulama değildir**. Gelen selamlamalar halihazırda bağlı bir kimliğin yerine geçemez. Her eşzamanlı kimliği doğrulanmış sorumlu (principal) için ayrı bir `Netron` örneği kullanın; aynı sunucuda bir kimliği yeniden kullanmadan önce eski bağlantıyı kesin. Kimlikler boşluk/denetim karakteri içermeyen en fazla 256 karakterle sınırlıdır. Bir selamlama 4096 bayta sığmalı ve `connectTimeout` içinde tamamlanmalıdır.

Netron, eş el sıkışmasıyla birlikte yeniden bağlanmayı da yönetir. Kendi yönettiği soketlerde ham aktarım yeniden bağlanması devre dışı bırakılır; böylece çakışan kurtarma döngüleri önlenir. Netron'u durdurmak bekleyen el sıkışmaları ve yeniden bağlanmaları iptal eder; geç gelen sonuçlar kapatılır.

Başlatma, yalnızca yapılandırılan her sunucu aktarım protokolü kullanılabilir olduğunda ve başlatıldığında başarılı olur. Herhangi bir dinleyici başarısız olursa Netron diğer fabrikaların sonuçlanmasını bekler, ardından oluşturulan tüm dinleyicileri ve bağlantıları `stop()` ile aynı temizleme yolu üzerinden kapatır. Geç tamamlanan bir fabrika, başarısız bir başlatmanın ardından geride açık bir soket bırakamaz. WebSocket hazırlığı; ana bilgisayar çözümlemesi ve harici bir HTTP sunucusu dahil olmak üzere yerel dinleyiciyi bekler. Bağlama (bind) hataları hazır bir bağdaştırıcı döndürmek yerine başlatmayı reddeder. Seçeneklerde veya `ws://host:0` adresinde `0` portu kullanmak işletim sisteminden boş bir port ister; hiçbir zaman varsayılan protokol portunu seçmez.
Eşzamanlı `stop()` çağrısı bu yaşam döngüsüne katılır; temizleme çalışırken yeni bir `start()` veya `connect()` çağrısı reddedilir. Yapılandırma yeniden deneme için kullanılabilir durumda kalır.

Kapatma hatası temiz bir durdurma olarak değerlendirilmek yerine raporlanır. Diğer kaynaklar yine de serbest bırakılır; `stop()` çağrısının yeniden denenebilmesi için başarısız dinleyiciler kayıtlı kalır. `start()`, eksik bir temizlemenin geride bıraktığı bir dinleyici üzerinde hazır olduğunu iddia edemez. Yeniden denemeden önce özgün başlatma hatasını ve varsa temizleme hatalarını inceleyin.

Kalıcı RPC bağlantıları bağlantı kesilene kadar kiralanmış (leased) halde kalır. Havuz boyutu, boşta kalma temizliği ve havuz kalp atışı (heartbeat) seçenekleri doğrudan `connectionManager` üzerinden yönetilen kiralanmamış yedek bağlantılar için geçerlidir; ne ek RPC soketleri oluştururlar ne de aksi halde boşta olan kalıcı bir eşi tahliye ederler. Canlılık kontrolü aktarım keepalive mekanizmasına aittir.

## TLS {#tls}

Netron aktarım protokolleri şu anda yerleşik bir TLS/`tls` seçeneği sunmamaktadır. TLS sonlandırmasını sürecin önündeki yük dengeleyicide (load balancer), ingress'te veya ters vekilde gerçekleştirin — HTTP ve WebSocket bunlardan sorunsuz geçer. Ana makineler arası TCP için özel bir ağ veya tünel üzerinden çalıştırın.

Unix soketleri aktarım şifrelemesine ihtiyaç duymaz; erişim denetimleri dosya sistemi izinleridir.

## Aynı servis, birden fazla aktarım protokolü — ne değişir? {#same-service-multiple-transports--what-changes}

Servis kodunda hiçbir şey değişmez. Aynı dağıtım (dispatch) mantığı, aynı middleware yığını, aynı hata eşleme. Aktarım protokolü yöntem gövdesi için görünmezdir.

İstemci tarafında birkaç fark vardır:

- **Tarayıcı** yalnızca HTTP ve WebSocket kullanabilir.
- **Akış yöntemleri** (`AsyncIterable<T>` döndürenler) WS, TCP veya Unix gerektirir — HTTP akış yapamaz.
- **WS bağlantı durumu** çağrılar arasında kalıcıdır. İlk kimlik bilgisi her çağrıdan önce yeniden doğrulanır; iptal ve rol değişiklikleri bağlantı anında dondurulmaz. HTTP ise her istekte kimlik doğrulaması yapar.

## Aktarım kayıt defteri {#the-transport-registry}

Aktarım protokolleri eklenti (pluggable) yapısındadır. **Her `Netron` örneği kendi kayıt defterine sahiptir** (kurucuda `new TransportRegistry()`), bu da `tcp`, `ws`/`websocket` ve `unix` protokollerini otomatik olarak kaydeder. Aktarım arayüzünü uygulayıp **örnek üzerine** kaydederek kendi protokolünüzü ekleyin:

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

Önce adı kaydedilmemişse `registerTransportServer` bir `NotFound` hatası fırlatır; bu nedenle iki çağrı sıralıdır.

Özel aktarım protokollerini, bunları sunan her Netron örneğine kaydedin. Aktarım kayıt defterinin sahibi örneğin kendisidir.

## Çalışma zamanları arası aktarım kullanılabilirliği {#cross-runtime-transport-availability}

| Çalışma Zamanı | HTTP | WebSocket | TCP | Unix |
| -------------- | ---- | --------- | --- | ---- |
| Node           | ✓    | ✓         | ✓   | ✓    |
| Bun            | ✓    | ✓         | ✓   | ✓    |
| Deno           | ✓    | ✓         | ✓   | ✓    |
| Tarayıcı       | ✓    | ✓         | —   | —    |

Yeni oluşturulan bir `Netron` örneğinde `tcp`, `ws`/`websocket` ve `unix` zaten mevcuttur.
**HTTP hiçbir zaman otomatik olarak kaydedilmez** — bir HTTP sunucusu başlatmadan önce
bunu örnek üzerine kaydedin:

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

Tarayıcılar için [Netron tarayıcı istemcisini](../../frontend/netron/browser.md) kullanın.

## HTTP hataları ve zaman sınırları {#http-failures-and-deadlines}

Titan ve tarayıcı istemcisi, HTTP hatalarını aynı `netron-protocol` sözleşmesi üzerinden
çözümler. Sayısal, ondalık dize ve paylaşılan sembolik kodlar; eş (peer), doğrudan
bağlantı ve istek başına ipucu yollarında kategorilerini korur. Bilinmeyen uygulama
sembolleri `details.errorCode` içinde kalır ve HTTP hata durumu kategori olarak kullanılır.
İstek, korelasyon ve izleme üstbilgileri çözümleme sırasında korunur.
Bir 401/403 reddi, iç hataya veya yeniden denenebilir bir kesintiye dönüşmemelidir.

Bir istek zaman sınırı, hem yanıt üstbilgilerini hem de gövde tüketimini kapsar.
Her eşzamanlı isteğin kendi iptal denetleyicisi vardır; bağlantının kapatılması bekleyen
tüm istekleri iptal eder. `connection.send()` üzerinden gönderilen geçerli bir istek,
aktarım hatalarını ve uzak reddetmeleri çağırana iletir. Zaman aşımı, onayın alınamadığı
anlamına gelir; uzak taraftaki bir değişikliğin geri alındığı anlamına gelmez.

## Kaçınılması gereken kalıplar {#anti-patterns}

- **Varsayılan olarak dört aktarımın tamamını bağlamak.** Açık olan her aktarım
  bir port ve bir saldırı yüzeyidir. Yalnızca gerekenleri bağlayın.
- **Servisten servise yoğun iletişim yollarında (hot path) HTTP kullanmak.** Çağrı başına
  çerçeveleme maliyeti baskın hale gelir. Küme içinde TCP veya WS kullanın.
- **Kısa ömürlü istemciler için WebSocket kullanmak.** Bağlanıp tek bir çağrı yapan
  ve ardından bağlantıyı kesen kısa ömürlü bir istemci, bağlantı kurulum maliyetini
  tekrar tekrar öder. HTTP daha basittir.
- **Paket üst sınırını varsayılan 16 MiB değerinde bırakmak.** `maxPacketSize`
  (ve HTTP için `maxRequestSize`) değerini sözleşmenizin gerçekten ihtiyaç duyduğu
  boyuta indirin — bu, güvenilmeyen eş aktarımlarında kazara oluşan bellek
  artışına karşı koruma sağlar.

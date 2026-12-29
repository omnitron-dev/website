---
sidebar_position: 4
id: "tr/frontend/netron/transports"
slug: "/tr/docs/frontend/netron/transports"
title: "Taşıyıcılar"
description: "Bir Netron taşıyıcısı seçin, bir çağrının yaşam süresini sınırlayın ve bağlantı kurtarmayı gözlemleyin."
locale: "tr"
canonicalId: "frontend/netron/transports"
canonicalSha256: "31abc4a471d5b770"
---

# Taşıyıcılar {#transports}

Çağırdığınız URL'de servisin sunduğu taşıyıcıyı seçin. Bir ağ geçidi, bir
yolda HTTP RPC ve başka bir yolda WebSocket yükseltmeleri sunabilir.

| İstemci | Kullanım amacı | Taşıyıcı seçimi |
| --- | --- | --- |
| `createClient` / `NetronClient` | Tek bir arka uca yönelik framework bağımsız RPC | Varsayılan olarak `http` veya açıkça `websocket` |
| `HttpClient` | Kimlik doğrulamalı veya özel ara yazılımlı HTTP RPC | HTTP |
| `WebSocketClient` | İkili (binary) RPC, sunucu tarafından başlatılan görevler ve yeniden bağlanma olayları | WebSocket |
| `createMultiBackendClient` | Ayrı uç noktalara ve politikalara sahip birden fazla arka uç | Her arka uç için `http` veya `websocket` yapılandırması |
| `NetronReactClient` | React sorguları, mutasyonlar ve olay abonelikleri | `http`, `websocket` veya React'a özgü `auto` |

## HTTP {#http}

Mutlak bir temel URL sağlayın. Tarayıcı istemcisi sonuna `/netron/invoke` ekler ve
bir JSON POST isteği gönderir. HTTP `connect()` istemciyi yerel olarak başlatır.
Bir servisin erişilebilir olup olmadığını kontrol etmek için izin verilen bir okuma
çağrısı yapın veya hazırlık yoklamasını (readiness probe) çağırın.

```typescript
import { createClient } from '@omnitron-dev/netron-browser';

const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  timeout: 10_000,
  headers: { 'X-Client': 'web/1.0' },
  http: { retry: true, maxRetries: 3, redirect: 'error' },
});
await client.connect();
```

### Çağrı yaşam süresi ve yeniden oynatma {#invocation-lifetime-and-replay}

```typescript
const controller = new AbortController();
const result = await client.invoke('Catalog', 'list', [], {
  signal: controller.signal,
  timeout: 10_000,
  idempotent: true,
});
```

`signal` yerel bir kontrol durumudur; hiçbir zaman ağ yükünün (wire payload) bir
parçası değildir. İptal işlemi `signal.reason` ile reddedilir. Çağrı zaman aşımı
süresi **`PRE_REQUEST` ara yazılımından önce** başlar (ara yazılım
`ctx.request.timeout` değerini daraltabilir ancak sayacı yeniden başlatamaz veya
uzatamaz) ve `PRE_REQUEST`, WebSocket keşfi, taşıyıcı denemeleri, geri çekilme
(backoff), yanıt gövdesinin çözümlenmesi ve `POST_RESPONSE` ara yazılımını kapsar.
Üstbilgileri zaman aşımı süresinden önce ulaşan bir yanıt, gövdesi okunurken
zaman aşımına uğrayabilir. `HttpClient` üzerinde `disconnect()` çağrılması veya
`WebSocketClient` bağlantısının kapatılması/kesilmesi, tüm etkin ve kuyruğa alınmış
çağrıları durdurur; böylece yedek bir bağlantı üzerinden asla devam etmezler.
İptal ve zaman aşımı süresinin dolması, ağ yeniden denemesini veya kimlik
doğrulama yenilemesini tetiklemez. Çağıranın iptali, sunucu tarafından zaten kabul
edilmiş bir işlemi geri almaz.

Ağ yeniden denemeleri **hem** istemcide `http.retry: true` hem de çağrıda
`idempotent: true` ayarını gerektirir. İkinci seçenek, bir idempotency anahtarı
veya sunucu tarafında tekilleştirme garantisi değil, çağıranın işlem hakkındaki
beyanıdır. Yalnızca başarısız bir bağlantı yanıt döndürmedi diye bir yazma işlemi
için bu değeri ayarlamayın. Bir yazma işleminin yeniden denenmesi gerektiğinde,
sunucu tarafında yeniden oynatma semantiğine sahip bir alan işlem kimliği
(domain operation ID) kullanın. Doğrudan HTTP istemcisi bu özelliği bir metot
adından çıkaramaz.

Sabit bir RPC uç noktası için `createClient` üzerinde `http.redirect` kullanın
veya doğrudan `HttpClient` yapısına `redirect: 'error'` geçirin. Bu durumda Fetch,
isteği başka bir adreste yeniden oynatmadan önce yönlendirmeyi reddeder. Bu,
yayın gövdelerini ve özel kimlik bilgisi üstbilgilerini korur. Birden fazla arka
uçta, bu politikaya ihtiyaç duyan arka uç üzerinde `http.redirect` değerini
ayarlayın. Seçeneğin belirtilmemesi varsayılan Fetch yönlendirme davranışını korur.

Servis sorgu kancaları (hooks) sorgu iptal sinyalini iletir. Bir bileşenin
kaldırılması (unmount) bir mutasyonu otomatik olarak iptal etmez: sunucu
tarafındaki sonucu çoktan işlenmiş olabilir.

### HTTP ağ biçimi {#http-wire-format}

Doğrudan tarayıcı taşıyıcısı `/netron/invoke` adresine JSON gönderir:

```json
{"id":"request-id","service":"Catalog","method":"list","input":[]}
```

Başarılı bir yanıt aynı `id` değerini, `success: true` ve `data` alanlarını
içerir. Başarısız bir çağrı ise `success: false` ve yapılandırılmış bir `error`
içerir. Titan ayrıca bir isteği RPC kabulünden önce bir HTTP taşıyıcı hatasıyla
reddedebilir. İstemci bu reddi başarılı bir RPC zarfından (envelope) ayırt eder.
Eşleşmeyen bir kimlik, hatalı biçimlendirilmiş bir zarf veya RPC başarısı taşıyan
bir HTTP hatası reddedilir. Uygulama yükleri yine de kendi çalışma zamanı
şemalarını gerektirir; bir TypeScript dönüş tipi ağ üzerinden alınan baytları
doğrulayamaz.

## WebSocket {#websocket}

İkili (binary) bir Netron WebSocket dinleyicisinin URL'sini kullanın. Çağrı
yapmadan önce `connect()` işlemini bekleyin (`await`). Bu işlem Netron el
sıkışmasını (handshake) bekler. Bağlantı olayları, servis keşfi veya sunucu
tarafından başlatılan görev işleyicileri için doğrudan istemciyi kullanın.

```typescript
import { WebSocketClient } from '@omnitron-dev/netron-browser';

const socket = new WebSocketClient({
  url: 'wss://api.example.com/rpc',
  enableServiceDiscovery: true,
  reconnect: true,
  reconnectInterval: 1_000,
  maxReconnectAttempts: 12,
});

socket.on('reconnecting', ({ attempt, delay, announced }) => {
  console.info(announced ? 'Server restarting' : 'Connection lost', { attempt, delay });
});
await socket.connect();
try {
  const items = await socket.invoke('Catalog@1.0.0', 'list', []);
  console.info(items);
} finally {
  await socket.disconnect();
}
```

Servis keşfi, bağlı sunucuda bir servisin ağ tanım kimliğini (wire definition ID)
çözümler. İsteğe bağlıdır (opt-in). Yalnızca güvenilir bir uç nokta için
etkinleştirin. Alternatif olarak, bilinen bir `serviceDefinitions` eşlemesi
sağlayın. Servis sözleşmesi gerektirdiğinde, sunucu tarafından başlatılan adlandırılmış
bir görevi `socket.onTask(name, handler)` ile kaydedin. `discoverServices()`,
eşzamanlı aramaları otomatik `invoke()` keşfiyle birleştirirken,
`clearDiscoveredDefinitions()` ve yeniden bağlanmalar bekleyen aramaları
sonlandırır (geç gelen yanıtlar `ConnectionError` ile reddedilir). Bir çağrı
eski bir tanım hatasıyla karşılaşırsa, `WebSocketClient` önbelleğe alınmış `defId`
değerini temizler ve **yalnızca `options.idempotent === true` olduğunda** aynı
çağrı içinde otomatik olarak yeniden keşfeder ve yeniden dener; idempotent olmayan
çağrılar önbelleğe alınmış tanımı geçersiz kılar ve hatayı yeniden fırlatır.

`isConnected()` yalnızca Netron el sıkışması tamamlandıktan sonra `true` olur ve
`'connect'` olayı yalnızca bundan sonra yayılır. Soket dinleyicileri kesin olarak
geçerli soket örneğine bağlıdır; bu nedenle devre dışı bırakılmış veya kapatılmış
bir soketten gelen geri çağrılar (callbacks) ya da görev yanıtları yoksayılır.

### Yeniden bağlanma davranışı {#reconnect-behaviour}

Otomatik yeniden bağlanma varsayılan olarak etkindir. Temel yeniden deneme
aralığı 1.000 ms ve varsayılan deneme sınırı `Infinity` değeridir. Sıradan
yeniden denemeler, jitter ile üstel geri çekilme (exponential backoff) kullanır
ve varsayılan temel değerle 30 saniyeyle sınırlandırılır. 1012 kapatma koduyla
duyurulan bir sunucu yeniden başlatması, 1–3 saniyelik ilk jitter'lı gecikmeyi
alır. `reconnecting` olayı gerçek gecikmeyi sunar. Sonlu bir sınırın tükenmesi
durumu `failed` olarak ayarlar ve `reconnect-failed` olayını yayar. Açıkça
`disconnect()` çağrılması yeniden bağlanma döngüsünü sonlandırır.

Kapatılmış bir soket bekleyen çağrılarını reddeder. Kesintiye uğramış bir yazma
işlemi için, tekrar göndermeden önce kaydedilen sonucunu kontrol edin. Olaylar
için React abonelik yöneticisi, yeniden bağlandıktan sonra abone olunan adları
yeniden kaydeder. Kesinti sırasında kaçırılan olayları servisin imlecini (cursor)
veya yeni bir anlık görüntüyü (snapshot) kullanarak kurtarın.

Doğrudan istemci sınıfları ayrıca `@omnitron-dev/netron-browser/client/http` ve
`@omnitron-dev/netron-browser/client/websocket` üzerinden ayrı ayrı içe
aktarılabilir.

### Çoklu sekme WebSocket lider seçimi {#multi-tab-leader-election}

Birden fazla açık sekmede tarayıcı profili başına tek bir paylaşılan WebSocket
tutmak için `@omnitron-dev/netron-browser` paketinden `createLeaderElection`
kullanın (`createWebLocksAdapter` ve `createBroadcastChannelAdapter` veya
testlerde enjekte edilebilir `ILeaderLock` / `ILeaderChannel` bağdaştırıcıları
ile desteklenir; ne Web Locks ne de BroadcastChannel mevcut olmadığında
`LeaderElectionUnavailableError` fırlatır):

```typescript
import { createLeaderElection } from '@omnitron-dev/netron-browser';

export function startTabElection(userId: string, onOpen: () => void, onClose: () => void) {
  const election = createLeaderElection({
    lockName: `ws:${userId}`,
    channelName: `ws:${userId}:bus`,
  });

  election.onRoleChange((role) => {
    if (role === 'leader') onOpen();
    else onClose();
  });

  election.onMessage((data) => {
    console.debug('broadcast event', data);
  });

  return election;
}
```

Lider sekme kapandığında veya `dispose()` çağırdığında, tarayıcı Web Lock
kilidini serbest bırakır ve bekleyen bir sonraki sekmeyi otomatik olarak yükseltir.

## React taşıyıcı seçimi {#react-transport-selection}

Bir HTTP ağ geçidinin arkasındaki React uygulaması dahil olmak üzere yalnızca HTTP
kullanan bir API için `transport: 'http'` kullanın. Yalnızca WebSocket kullanan
bir servis için `'websocket'` kullanın.

`NetronReactClient` varsayılan olarak `'auto'` değerini alır. Bir tarayıcı
`window` nesnesi olmadan HTTP seçer. Tarayıcıda ise önce WebSocket açar, el
sıkışmayı bekler, ardından aynı yapılandırılmış URL ile HTTP'yi başlatır. Çağrılar
bağlı WebSocket'i tercih eder ve soket kapalıyken başlatılmış HTTP istemcisini
kullanabilir. İlk WebSocket bağlantısı başarısız olursa `connect()`, HTTP
başlatılmadan önce reddedilir. Bu mod için hem WebSocket yükseltmesini hem de
HTTP RPC yolunu sunan mutlak bir HTTP(S) temel adresi sağlayın. Ayrı uç noktalar
için her arka ucu açıkça yapılandırın.

## Bağlantı durumu ve metrikler {#connection-state-and-metrics}

Doğrudan tarayıcı istemcileri `getState()` ve `getMetrics()` metotlarını sunar.
Bağlantı durumları `disconnected`, `connecting`, `connected`, `reconnecting` ve
`failed` değerleridir. `NetronProvider` içindeki bir React bileşeni
`useNetronConnection()` üzerinden `state`, `error` ve `reconnect` değerlerini
okuyabilir.

```typescript
const { transport, state, requestsSent, responsesReceived, errors, avgLatency } =
  client.getMetrics();
```

Bu sayaçlar bu istemciye aittir. `avgLatency` isteğe bağlıdır ve milisaniye
cinsinden ölçülür. Tekil okumalar önbelleğe alma veya tekilleştirme
gerektirdiğinde bir sorgu önbelleği veya [akıcı HTTP arayüzünü](./browser.md#fluent-http-interface--caching-retry-circuit-breaking)
kullanın.

## Ayrıca bakınız {#see-also}

- [HTTP ve WebSocket istemcileri](./browser.md)
- [Kimlik doğrulama ve çerez taşıyıcısı](./auth.md)
- [React abonelikleri](./react.md)
- [Çoklu arka uç yönlendirmesi](./multi-backend.md)

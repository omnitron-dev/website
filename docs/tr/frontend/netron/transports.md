---
sidebar_position: 4
id: "tr/frontend/netron/transports"
slug: "/tr/docs/frontend/netron/transports"
title: "Aktarım Katmanları"
description: "Bir Netron aktarımı seçin, çağrı yaşam süresini sınırlandırın ve bağlantı kurtarmayı gözlemleyin."
locale: "tr"
canonicalId: "frontend/netron/transports"
canonicalSha256: "4ff3413f5424bbb7"
---

# Aktarım Katmanları {#transports}

Çağırdığınız URL'de servisin sunduğu aktarımı seçin. Bir ağ geçidi, bir yolda HTTP RPC ve başka bir yolda WebSocket yükseltmeleri sunabilir.

| İstemci | Kullanım amacı | Aktarım seçimi |
| --- | --- | --- |
| `createClient` / `NetronClient` | Tek bir arka uca yönelik framework bağımsız RPC | Varsayılan olarak `http` veya açıkça `websocket` |
| `HttpClient` | Kimlik doğrulamalı veya özel ara yazılımlı HTTP RPC | HTTP |
| `WebSocketClient` | İkili (binary) RPC, sunucu tarafından başlatılan görevler ve yeniden bağlanma olayları | WebSocket |
| `createMultiBackendClient` | Ayrı uç noktalara ve politikalara sahip birden fazla arka uç | Her arka uç için `http` veya `websocket` yapılandırması |
| `NetronReactClient` | React sorguları, mutasyonları ve olay abonelikleri | `http`, `websocket` veya React'e özgü `auto` |

## HTTP {#http}

Mutlak bir temel URL sağlayın. Tarayıcı istemcisi `/netron/invoke` yolunu ekler ve JSON formatında bir POST isteği gönderir. HTTP `connect()` istemciyi yerel olarak başlatır. Bir servisin erişilebilir olup olmadığını kontrol etmek için izin verilen bir okuma çağrısı veya hazırlık (readiness) yoklamasını çalıştırın.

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

`signal` yerel kontrol durumudur, hiçbir zaman ağ yükünün (wire payload) bir parçası değildir. İptal işlemi `signal.reason` ile reddedilir. Çağrı zaman aşımı (deadline) **`PRE_REQUEST` ara yazılımından önce** başlar (ara yazılım `ctx.request.timeout` değerini daraltabilir ancak sayacı yeniden başlatamaz veya uzatamaz) ve `PRE_REQUEST`, WebSocket keşfi, aktarım denemeleri, geri çekilme (backoff), yanıt gövdesi çözümleme ve `POST_RESPONSE` ara yazılımını kapsar. Başlıkları zaman aşımından önce ulaşan bir yanıt, gövdesi okunurken yine de zaman aşımına uğrayabilir. `HttpClient` üzerinde `disconnect()` çağırmak veya `WebSocketClient` bağlantısını kapatmak/kesmek, tüm etkin ve kuyruktaki çağrıları iptal ederek yeni bir bağlantı üzerinden devam etmelerini önler. İptal ve zaman aşımı dolması, ağ yeniden denemesi veya kimlik doğrulama yenilemesi tetiklemez. Çağrıyı yapan tarafı iptal etmek, sunucu tarafından zaten kabul edilmiş bir işlemi geri almaz.

Ağ yeniden denemeleri, **hem** istemci tarafında `http.retry: true` **hem de** çağrıda `idempotent: true` ayarını gerektirir. İkinci seçenek, bir idempotency anahtarı veya sunucu tekilleştirme garantisi değil, çağıran tarafın işleme dair beyanıdır. Başarısız bir bağlantı yanıt döndürmedi diye bunu bir yazma işlemi için ayarlamayın. Bir yazma işleminin yeniden denenmesi gerektiğinde, sunucu tarafında yeniden oynatma semantiğine sahip bir alan (domain) işlem kimliği kullanın. Doğrudan HTTP istemcisi bu özelliği metot adından çıkarmaz.

Sabit bir RPC uç noktası için `createClient` üzerinde `http.redirect` kullanın veya doğrudan `HttpClient` içine `redirect: 'error'` geçirin. Bu durumda Fetch, isteği başka bir adreste yeniden oynatmadan önce yönlendirmeyi reddeder. Bu yaklaşım, yayın gövdelerini ve özel kimlik bilgisi başlıklarını korur. Birden fazla arka uç söz konusu olduğunda, `http.redirect` ayarını bu politikaya ihtiyaç duyan arka uçta yapın. Seçeneğin belirtilmemesi varsayılan Fetch yönlendirme davranışını korur.

Servis sorgu hook'ları, sorgu iptal sinyalini iletir. Bir bileşenin DOM'dan kaldırılması (unmount), bir mutasyonu otomatik olarak iptal etmez: sunucu tarafındaki sonucu çoktan işlenmiş (commit edilmiş) olabilir.

### HTTP ağ biçimi {#http-wire-format}

Doğrudan tarayıcı aktarımı `/netron/invoke` yoluna JSON gönderir:

```json
{"id":"request-id","service":"Catalog","method":"list","input":[]}
```

Başarılı bir yanıt aynı `id`, `success: true` ve `data` alanlarını içerir. Başarısız bir çağrı `success: false` ve yapılandırılmış bir `error` içerir. Titan veya yukarı akış (upstream) ağ geçidi, bir isteği RPC kabulünden önce ilişkilendirilmemiş bir HTTP `429`/`503` reddiyle de geri çevirebilir (`id`/`data`/`result` içermeyen `{ success: false, error: { code, message, details? } }` ya da `id`/`success`/`data`/`result` içermeyen Titan'ın düz `error: true` biçimi) ve `Retry-After` değerini `HttpRefusalError.retryAfterMs` olarak korur. Eşleşmeyen bir kimlik, karışık/bozuk bir zarf (envelope) veya RPC başarısı taşıyan bir HTTP hatası `InvalidResponseError` ile reddedilir. Uygulama yükleri hâlâ kendi çalışma zamanı şemalarını gerektirir; bir TypeScript dönüş türü ağ üzerinden alınan baytları doğrulayamaz.

## WebSocket {#websocket}

İkili (binary) bir Netron WebSocket dinleyicisinin URL'sini kullanın. Çağrı göndermeden önce `connect()` işlemini bekleyin (`await`). Bu işlem Netron el sıkışmasını (handshake) bekler. Bağlantı olayları, servis keşfi veya sunucu tarafından başlatılan görev işleyicileri için doğrudan istemciyi kullanın.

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

Servis keşfi, bağlı sunucuda bir servisin ağ tanım kimliğini (wire definition ID) çözümler. İsteğe bağlıdır (opt-in). Yalnızca güvenilen bir uç nokta için etkinleştirin. Alternatif olarak, bilinen bir `serviceDefinitions` haritası sağlayın. Servis sözleşmesi gerektirdiğinde sunucu tarafından başlatılan adlandırılmış bir görevi `socket.onTask(name, handler)` ile kaydedin. `discoverServices()`, eşzamanlı aramaları otomatik `invoke()` keşfiyle birleştirirken, `clearDiscoveredDefinitions()` ve yeniden bağlantılar bekleyen aramaları sonlandırır (geç gelen yanıtlar `ConnectionError` ile reddedilir). Bir çağrı eski tanım (stale definition) hatasına çarparsa `WebSocketClient`, önbelleğe alınmış `defId` değerini temizler ve **yalnızca `options.idempotent === true` olduğunda** aynı çağrıda otomatik olarak yeniden keşif yapıp yeniden dener; idempotent olmayan çağrılar önbellekteki tanımı geçersiz kılar ve hatayı yeniden fırlatır.

`isConnected()` yalnızca Netron el sıkışması tamamlandıktan sonra `true` olur ve `'connect'` olayı da ancak bundan sonra tetiklenir. Soket dinleyicileri kesinlikle mevcut soket örneğine bağlıdır; böylece sonlandırılmış/kapatılmış bir soketten gelen geri çağrılar veya görev yanıtları yok sayılır.

Eşler arası (peer-to-peer) WebSocket bağlantıları için `WebSocketPeer.connect()`, varsayılan olarak `netronHandshake: true` seçeneğini etkinleştirir (`connectTimeout` içinde metin veya küçük ikili UTF-8 `{ type: 'id' }` / `{ type: 'client-id' }` karşılamasını kapsar; ham `WebSocketConnection` varsayılan olarak `netronHandshake` değerini `false` yapar, yeniden bağlanmadan önce `CLOSING` durumundaki her soketi kapatır ve keep-alive pong yanıtlarını kesinlikle `keepAlivePingId` üzerinden eşleştirir). `WebSocketPeer`, `set`, `get`, `call`, `query_interface` ve `invalidate_cache` işlemlerini Titan'ın konumsal dizi ağ biçiminde gönderir, `subscribe`/`unsubscribe`/gelen `emit` görevlerini paylaşılan `RemoteSubscriptions` bileşenine devreder ve `invalidateDefinitionCache(pattern)` çağrısında veya bağlantı kesildiğinde hem tanım önbelleklerini hem de keşif servisi girdilerini/takma adlarını temizler.

### Yeniden bağlanma davranışı {#reconnect-behaviour}

Otomatik yeniden bağlanma varsayılan olarak etkindir. Temel yeniden deneme aralığı 1.000 ms, varsayılan deneme sınırı ise `Infinity` değeridir. Sıradan yeniden denemeler, jitter ile üstel geri çekilme (exponential backoff) kullanır ve varsayılan temel değerle 30 saniyede sınırlandırılır. 1012 kapanış koduyla bildirilen bir sunucu yeniden başlatması, 1–3 saniyelik jitter'lı bir başlangıç gecikmesi alır. `reconnecting` olayı gerçek gecikmeyi dışa aktarır. Sonlu bir sınırın tükenmesi durumu `failed` olarak ayarlar ve `reconnect-failed` olayını tetikler. Açıkça çağrılan `disconnect()`, yeniden bağlanma döngüsünü sonlandırır.

Kapanan bir soket, bekleyen çağrılarını reddeder. Kesintiye uğrayan bir yazma işlemi için, yeniden göndermeden önce kaydedilmiş sonucunu kontrol edin. Olaylar için React abonelik yöneticisi, yeniden bağlandıktan sonra abone olunan adları yeniden kaydeder. Kesinti sırasında kaçırılan olayları servisin imlecini (cursor) veya yeni bir anlık görüntüyü (snapshot) kullanarak kurtarın.

Doğrudan istemci sınıfları ayrıca `@omnitron-dev/netron-browser/client/http` ve `@omnitron-dev/netron-browser/client/websocket` üzerinden tekil olarak da içe aktarılabilir.

### Çoklu sekme WebSocket lider seçimi {#multi-tab-leader-election}

Birden fazla açık sekme arasında tarayıcı profili başına tek bir paylaşılan WebSocket tutmak için `@omnitron-dev/netron-browser` paketinden `createLeaderElection` kullanın (`createWebLocksAdapter` ve `createBroadcastChannelAdapter` tarafından desteklenir veya testlerde `ILeaderLock` / `ILeaderChannel` bağdaştırıcıları enjekte edilebilir; `mode: 'single-tab'` içinde yerel mikro görev kendi kendine teslimatıyla çalışan `fallback: 'single-tab'` seçeneğini tercih etmediğiniz sürece ne Web Locks ne de BroadcastChannel mevcut değilse `LeaderElectionUnavailableError` hatası fırlatır):

```typescript
import { createLeaderElection } from '@omnitron-dev/netron-browser';

export function startTabElection(userId: string, onOpen: () => void, onClose: () => void) {
  const election = createLeaderElection({
    lockName: `ws:${userId}`,
    channelName: `ws:${userId}:bus`,
    heartbeatIntervalMs: 5_000, // default 5000 ms; pass `heartbeatChannel` when supplying a custom `channel`
    fallback: 'single-tab',
  });

  election.onRoleChange((role) => {
    if (role === 'leader') onOpen();
    else onClose();
  });

  election.onLeaderStatusChange((status) => {
    console.debug('leader liveness:', status); // 'unknown' | 'alive' | 'stale' (after 3 missed intervals)
  });

  election.onMessage((data) => {
    console.debug('broadcast event', data);
  });

  return election;
}
```

Tanıtıcı (handle), kalp atışı (heartbeat) canlılığının hiçbir zaman Web Lock sahipliğini ele geçirmemesi için ayrı bir kalp atışı kontrol kanalı kullanarak `mode` (`'coordinated' | 'single-tab'`) ve `leaderStatus` (`LeaderStatus`: `'unknown' | 'alive' | 'stale'`) değerlerini dışa aktarır. `pagehide` veya belge `freeze` olayında sekme Web Lock kilidini serbest bırakır (kuyruktaki tüm `ILeaderLock.acquire(..., signal)` çağrılarını iptal eder), gizli veya dondurulmuş durumdayken `broadcast`/teslimatı duraklatır ve `pageshow`/`resume` olayında yeniden katılır. Lider sekme kapandığında veya `dispose()` çağırdığında tarayıcı Web Lock kilidini serbest bırakır ve bekleyen bir sonraki sekmeyi otomatik olarak liderliğe yükseltir.

## React aktarım seçimi {#react-transport-selection}

Bir HTTP ağ geçidinin arkasındaki React uygulaması da dahil olmak üzere yalnızca HTTP sunan bir API için `transport: 'http'` kullanın. Yalnızca WebSocket sunan bir servis için `'websocket'` kullanın.

`NetronReactClient` varsayılan olarak `'auto'` değerini alır. Tarayıcıda `window` nesnesi yoksa HTTP'yi seçer. Tarayıcıda önce WebSocket bağlantısını açar, el sıkışmayı bekler ve ardından aynı yapılandırılmış URL ile HTTP'yi başlatır. Çağrılar bağlı olan WebSocket'i tercih eder ve soket kapalıyken başlatılmış HTTP istemcisini kullanabilir. İlk WebSocket bağlantısı başarısız olursa `connect()` işlemi HTTP başlatılmadan önce reddedilir. Bu mod için hem WebSocket yükseltmesini hem de HTTP RPC yolunu sunan mutlak bir HTTP(S) temel URL'si sağlayın. Ayrı uç noktalar için her arka ucu açıkça yapılandırın.

## Bağlantı durumu ve metrikler {#connection-state-and-metrics}

Doğrudan tarayıcı istemcileri `getState()` ve `getMetrics()` metotlarını sunar. Bağlantı durumları `disconnected`, `connecting`, `connected`, `reconnecting` ve `failed` şeklindedir. `NetronProvider` içindeki bir React bileşeni `useNetronConnection()` üzerinden `state`, `error` ve `reconnect` değerlerini okuyabilir.

```typescript
const { transport, state, requestsSent, responsesReceived, errors, avgLatency } =
  client.getMetrics();
```

Bu sayaçlar bu istemciye aittir. `avgLatency` isteğe bağlıdır ve milisaniye cinsinden ölçülür. Tekil okumalar önbellekleme veya tekilleştirme gerektirdiğinde bir sorgu önbelleği ya da [akıcı (fluent) HTTP arayüzü](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) kullanın.

## Ayrıca bkz. {#see-also}

- [HTTP ve WebSocket istemcileri](./browser.md)
- [Kimlik doğrulama ve çerez aktarımı](./auth.md)
- [React abonelikleri](./react.md)
- [Çoklu arka uç yönlendirmesi](./multi-backend.md)

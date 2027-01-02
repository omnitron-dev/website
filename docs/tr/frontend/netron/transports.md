---
sidebar_position: 4
id: "tr/frontend/netron/transports"
slug: "/tr/docs/frontend/netron/transports"
title: "Aktarım Katmanları"
description: "Bir Netron aktarım katmanı seçin, çağrı yaşam süresini sınırlayın ve bağlantı kurtarma sürecini gözlemleyin."
locale: "tr"
canonicalId: "frontend/netron/transports"
canonicalSha256: "04c16a36e3fcd684"
---

# Aktarım Katmanları {#transports}

Çağırdığınız URL'de servisin sunduğu aktarım katmanını seçin. Bir ağ geçidi,
bir yolda HTTP RPC sunarken başka bir yolda WebSocket yükseltmeleri sunabilir.

| İstemci | Kullanım amacı | Aktarım seçimi |
| --- | --- | --- |
| `createClient` / `NetronClient` | Tek bir arka uca framework'ten bağımsız RPC | Varsayılan olarak `http` veya açıkça belirtilen `websocket` |
| `HttpClient` | Kimlik doğrulamalı veya özel ara yazılımlı HTTP RPC | HTTP |
| `WebSocketClient` | İkili (binary) RPC, sunucu tarafından başlatılan görevler ve yeniden bağlanma olayları | WebSocket |
| `createMultiBackendClient` | Ayrı uç noktalara ve politikalara sahip birden fazla arka uç | Her arka uç için `http` veya `websocket` yapılandırması |
| `NetronReactClient` | React sorguları, mutasyonlar ve olay abonelikleri | `http`, `websocket` veya React'a özel `auto` |

## HTTP {#http}

Mutlak bir temel URL sağlayın. Tarayıcı istemcisi `/netron/invoke` yolunu ekler ve
bir JSON POST isteği gönderir. HTTP `connect()` çağrısı istemciyi yerel olarak başlatır.
Bir servisin erişilebilir olup olmadığını kontrol etmek için izin verilen bir okuma işlemi
veya hazırlık yoklaması (readiness probe) çağırın.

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

`signal` yerel bir kontrol durumudur; hiçbir zaman ağ yükünün (wire payload) bir parçası değildir.
İptal işlemi `signal.reason` ile reddedilir. Çağrı son teslim süresi (deadline) **`PRE_REQUEST` ara yazılımından önce** başlar
(ara yazılım `ctx.request.timeout` değerini daraltabilir ancak sayacı sıfırlayamaz veya uzatamaz) ve
`PRE_REQUEST`, WebSocket keşfi, aktarım denemeleri, geri çekilme (backoff) beklemesi, yanıt gövdesinin çözümlenmesi ve
`POST_RESPONSE` ara yazılımı aşamalarının tamamını kapsar. Başlıkları süre dolmadan ulaşan bir yanıt,
gövdesi okunurken yine de zaman aşımına uğrayabilir. `HttpClient` üzerinde `disconnect()` çağırmak veya
`WebSocketClient` bağlantısını kapatmak/kesmek, tüm etkin ve kuyruktaki çağrıları iptal eder; böylece
yedek bir bağlantı üzerinden asla devam etmezler. İptal ve süre aşımı, ağ yeniden denemesini veya kimlik doğrulama
yenilemesini tetiklemez. Çağıran tarafın işlemi iptal etmesi, sunucu tarafından halihazırda kabul edilmiş bir işlemi geri almaz.

Ağ yeniden denemeleri için **hem** istemcide `http.retry: true` **hem de** çağrıda
`idempotent: true` ayarlı olmalıdır. İkinci seçenek, çağıranın işlem hakkındaki beyanıdır;
bir idempotency anahtarı veya sunucu tarafında tekilleştirme (deduplication) garantisi değildir.
Başarısız bir bağlantı yanıt döndürmedi diye bir yazma işlemi için bu seçeneği etkinleştirmeyin.
Bir yazma işleminin yeniden denenmesi gerektiğinde, sunucu tarafı yeniden oynatma semantiğine sahip
bir alan (domain) işlem kimliği kullanın. Doğrudan HTTP istemcisi bu özelliği bir metot adından çıkarsamaz.

Sabit bir RPC uç noktası için `createClient` üzerinde `http.redirect` kullanın veya
doğrudan `HttpClient`'a `redirect: 'error'` geçirin.
Bu durumda Fetch, isteği başka bir adreste yeniden oynatmadan önce yönlendirmeyi reddeder.
Bu, yayın (publication) gövdelerini ve özel kimlik bilgisi başlıklarını korur. Birden fazla
arka uçta, bu politikaya ihtiyaç duyan arka uç üzerinde `http.redirect` ayarlayın. Bu seçeneğin
belirtilmemesi varsayılan Fetch yönlendirme davranışını korur.

Servis sorgu kancaları (query hooks) sorgu iptal sinyalini iletir. Bir bileşenin kaldırılması (unmount)
bir mutasyonu otomatik olarak iptal etmez: sunucu tarafındaki sonucu halihazırda işlenmiş olabilir.

### HTTP ağ biçimi {#http-wire-format}

Doğrudan tarayıcı aktarım katmanı `/netron/invoke` adresine JSON POST isteği gönderir:

```json
{"id":"request-id","service":"Catalog","method":"list","input":[]}
```

Başarılı bir yanıt aynı `id` değerini, `success: true` alanını ve `data` içeriğini barındırır.
Başarısız bir çağrı `success: false` ve yapılandırılmış bir `error` içerir. Titan
veya bir yukarı akış (upstream) ağ geçidi, bir isteği RPC kabulünden önce ilişkisiz bir
HTTP `429`/`503` reddiyle de geri çevirebilir (`id`/`data`/`result` olmadan
`{ success: false, error: { code, message, details? } }` veya `id`/`success`/`data`/`result`
olmadan Titan'ın düz `error: true` biçimi); bu durumda `Retry-After` başlığı
`HttpRefusalError.retryAfterMs` olarak korunur. Uyuşmayan bir ID, karışık/hatalı biçimli bir zarf veya
RPC başarısı taşıyan bir HTTP hatası `InvalidResponseError` ile reddedilir.
Uygulama yükleri yine kendi çalışma zamanı şemalarını gerektirir; bir TypeScript
dönüş türü ağ üzerinden alınan baytları doğrulayamaz.

## WebSocket {#websocket}

İkili (binary) bir Netron WebSocket dinleyicisinin URL'sini kullanın. Çağrı yapmadan önce
`connect()` çağrısını bekleyin (`await`). Bu çağrı Netron el sıkışmasını (handshake) bekler.
Bağlantı olayları, servis keşfi veya sunucu tarafından başlatılan görev işleyicileri için doğrudan istemciyi kullanın.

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

Servis keşfi, bağlı sunucudaki bir servisin ağ tanım kimliğini (wire definition ID) çözümler.
İsteğe bağlıdır (opt-in). Yalnızca güvenilen bir uç nokta için etkinleştirin. Alternatif olarak,
bilinen bir `serviceDefinitions` eşlemesi sağlayın. Servis sözleşmesi gerektirdiğinde
`socket.onTask(name, handler)` ile adlandırılmış bir sunucu başlatmalı görev kaydedin.
`discoverServices()`, eşzamanlı aramaları otomatik `invoke()` keşfiyle birleştirirken,
`clearDiscoveryCache()` ve yeniden bağlanmalar bekleyen aramaları sonlandırır (geç gelen
yanıtlar `ConnectionError` ile reddedilir). Bir çağrı bayat tanım (stale definition) hatasıyla karşılaşırsa,
`WebSocketClient` önbellekteki `defId` değerini temizler ve **yalnızca `options.idempotent === true` olduğunda**
aynı çağrı içinde otomatik yeniden keşif + yeniden deneme yapar; idempotent olmayan çağrılar
önbellekteki tanımı geçersiz kılar ve hatayı yeniden fırlatır.

`isConnected()` yalnızca Netron el sıkışması tamamlandıktan sonra `true` olur ve `'connect'` olayı yayılır.
Soket dinleyicileri kesin olarak geçerli soket örneğine bağlıdır; bu nedenle kullanımdan kalkmış/kapanmış bir soketten
gelen geri çağrılar (callbacks) veya görev yanıtları yoksayılır.

Eşler arası (peer-to-peer) WebSocket bağlantıları için `WebSocketPeer.connect()` varsayılan olarak
`netronHandshake: true` ayarını etkinleştirir (`connectTimeout` süresi içinde metin veya küçük ikili UTF-8
`{ type: 'id' }` / `{ type: 'client-id' }` selamlamasını kapsar; ham `WebSocketConnection` varsayılan olarak
`netronHandshake` değerini `false` tutar, yeniden bağlanmadan önce `CLOSING` durumundaki herhangi bir soketi kapatır
ve canlı tutma (keep-alive) pong yanıtlarını kesin olarak `keepAlivePingId` ile eşleştirir). `WebSocketPeer`,
`set`, `get`, `call`, `query_interface` ve `invalidate_cache` işlemlerini Titan'ın konumsal dizi ağ biçiminde
(positional array wire format) gönderir; `subscribe`/`unsubscribe`/gelen `emit` görevlerini paylaşılan
`RemoteSubscriptions` bileşenine devreder ve `invalidateDefinitionCache(pattern)` çağrısında veya bağlantı
kesildiğinde hem tanım önbelleklerini hem de keşif servisi girdilerini/takma adlarını temizler.

### Yeniden bağlanma davranışı {#reconnect-behaviour}

Otomatik yeniden bağlanma varsayılan olarak etkindir. Temel yeniden deneme aralığı 1.000 ms
ve varsayılan deneme sınırı `Infinity` değeridir. Olağan yeniden denemeler, varsayılan temel değerle
30 saniyeyle sınırlandırılmış, sapmalı (jitter) üstel geri çekilme (exponential backoff) kullanır.
1012 kapatma koduyla duyurulan bir sunucu yeniden başlatması, 1–3 saniyelik sapmalı bir başlangıç gecikmesi alır.
`reconnecting` olayı gerçek gecikmeyi dışa aktarır. Sonlu bir sınırın tükenmesi durumu `failed` olarak
ayarlar ve `reconnect-failed` olayını yayar. Açıkça çağrılan `disconnect()` yeniden bağlanma döngüsünü sonlandırır.

Kapanmış bir soket bekleyen çağrılarını reddeder. Kesintiye uğrayan bir yazma işlemi için,
tekrar göndermeden önce kaydedilen sonucunu kontrol edin. Olaylar için React abonelik yöneticisi,
yeniden bağlandıktan sonra abone olunan adları yeniden kaydeder. Kesinti sırasında kaçırılan olayları
servisin imlecini (cursor) veya yeni bir anlık görüntüyü (snapshot) kullanarak kurtarın.

Doğrudan istemci sınıfları ayrıca `@omnitron-dev/netron-browser/client/http` ve
`@omnitron-dev/netron-browser/client/websocket` yollarından ayrı ayrı içe aktarılabilir.

### Çok sekmeli WebSocket lider seçimi {#multi-tab-leader-election}

Birden fazla açık sekme genelinde tarayıcı profili başına tek bir paylaşılan WebSocket bağlantısı tutmak için
`@omnitron-dev/netron-browser` paketinden `createLeaderElection` işlevini kullanın (`createWebLocksAdapter` ve
`createBroadcastChannelAdapter` ile ya da testlerde enjekte edilebilir `ILeaderLock` / `ILeaderChannel`
adaptörleriyle desteklenir; `mode: 'single-tab'` içinde yerel mikrogörev (microtask) öz-iletimiyle çalışan
`fallback: 'single-tab'` seçeneğini tercih etmediğiniz sürece, ne Web Locks ne de BroadcastChannel mevcut
değilse `LeaderElectionUnavailableError` fırlatır):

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

Tanıtıcı (handle), canlılık denetiminin Web Lock sahipliğini asla gasp etmemesi için ayrı bir kalp atışı (heartbeat)
kontrol kanalı kullanarak `mode` (`'coordinated' | 'single-tab'`) ve `leaderStatus`
(`LeaderStatus`: `'unknown' | 'alive' | 'stale'`) değerlerini dışa aktarır. `pagehide` veya
belge `freeze` olayında bir sekme Web Lock kilidini serbest bırakır (kuyruktaki tüm
`ILeaderLock.acquire(..., signal)` çağrılarını iptal eder), gizli veya donmuş durumdayken
`broadcast`/iletimi duraklatır ve `pageshow`/`resume` olayında yeniden katılır. Lider sekme kapandığında veya
`dispose()` çağırdığında tarayıcı Web Lock kilidini serbest bırakır ve bekleyen bir sonraki sekmeyi otomatik olarak yükseltir.

## React aktarım seçimi {#react-transport-selection}

Bir HTTP ağ geçidinin arkasındaki React uygulaması da dahil olmak üzere yalnızca HTTP sunan bir API için
`transport: 'http'` kullanın. Yalnızca WebSocket sunan bir servis için `'websocket'` kullanın.

`NetronReactClient` varsayılan olarak `'auto'` seçeneğini kullanır. Tarayıcı `window` nesnesi olmadan
HTTP'yi seçer. Tarayıcıda ise önce WebSocket'i açar, el sıkışmayı bekler, ardından aynı yapılandırılmış URL ile
HTTP'yi başlatır. Çağrılar bağlı WebSocket'i tercih eder ve soket kapalıyken başlatılmış HTTP istemcisini
kullanabilir. İlk WebSocket bağlantısı başarısız olursa `connect()` HTTP başlatılmadan önce reddedilir.
Bu mod için hem WebSocket yükseltmesini hem de HTTP RPC yolunu sunan mutlak bir HTTP(S) temel URL'si
sağlayın. Ayrı uç noktalar için her arka ucu açıkça yapılandırın.

## Bağlantı durumu ve metrikler {#connection-state-and-metrics}

Doğrudan tarayıcı istemcileri `getState()` ve `getMetrics()` yöntemlerini dışa aktarır.
Bağlantı durumları `disconnected`, `connecting`, `connected`, `reconnecting` ve `failed` şeklindedir.
`NetronProvider` içindeki bir React bileşeni `useNetronConnection()` üzerinden `state`, `error` ve
`reconnect` değerlerini okuyabilir.

```typescript
const { transport, state, requestsSent, responsesReceived, errors, avgLatency } =
  client.getMetrics();
```

Bu sayaçlar bu istemciye aittir. `avgLatency` isteğe bağlıdır ve milisaniye cinsinden ölçülür.
Tekil okumalar önbellekleme veya tekilleştirme gerektirdiğinde bir sorgu önbelleği veya
[akıcı HTTP arayüzünü](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) kullanın.

## Ayrıca bakınız {#see-also}

- [HTTP ve WebSocket istemcileri](./browser.md)
- [Kimlik doğrulama ve çerez aktarımı](./auth.md)
- [React abonelikleri](./react.md)
- [Çoklu arka uç yönlendirmesi](./multi-backend.md)

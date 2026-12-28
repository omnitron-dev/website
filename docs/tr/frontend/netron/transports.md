---
sidebar_position: 4
id: "tr/frontend/netron/transports"
slug: "/tr/docs/frontend/netron/transports"
title: "Aktarımlar"
description: "Bir Netron aktarımı seçin, çağrının yaşam süresini sınırlandırın ve bağlantı kurtarmayı gözlemleyin."
locale: "tr"
canonicalId: "frontend/netron/transports"
canonicalSha256: "c1d29e861c45552e"
---

# Aktarımlar {#transports}

Çağırdığınız URL'de servisin sunduğu aktarımı seçin. Bir ağ geçidi, bir yolda HTTP RPC sunarken başka bir yolda WebSocket yükseltmeleri sunabilir.

| İstemci | Kullanım amacı | Aktarım seçimi |
| --- | --- | --- |
| `createClient` / `NetronClient` | Tek bir arka uca çerçeveden bağımsız RPC | Varsayılan olarak `http` veya açıkça `websocket` |
| `HttpClient` | Kimlik doğrulama veya özel ara katman içeren HTTP RPC | HTTP |
| `WebSocketClient` | İkili RPC, sunucu tarafından başlatılan görevler ve yeniden bağlanma olayları | WebSocket |
| `createMultiBackendClient` | Ayrı uç noktalara ve politikalara sahip birden fazla arka uç | Her arka uç için `http` veya `websocket` yapılandırın |
| `NetronReactClient` | React sorguları, mutasyonlar ve olay abonelikleri | `http`, `websocket` veya React'a özgü `auto` |

## HTTP {#http}

Mutlak bir temel URL sağlayın. Tarayıcı istemcisi sonuna `/netron/invoke` ekler ve bir JSON POST isteği gönderir. HTTP `connect()` istemciyi yerel olarak başlatır. Bir servisin erişilebilir olup olmadığını kontrol etmek için izin verilen bir okuma çağrısı veya hazırlık yoklaması çağırın.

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

`signal` yerel bir kontrol durumudur; hiçbir zaman ağ üzerinden gönderilen yükün parçası olmaz. İptal işlemi `signal.reason` ile reddedilir. Bitiş süresi; aktarım denemelerini, geri çekilmeyi (backoff), yanıt gövdesinin çözümlenmesini ve yanıt ara katmanını kapsar. Başlıkları bitiş süresinden önce ulaşan bir yanıt, gövdesi okunurken yine de zaman aşımına uğrayabilir. İptal ve bitiş süresinin dolması, ağ yeniden denemesini veya kimlik doğrulama yenilemesini tetiklemez. Çağıran tarafta iptal etmek, sunucu tarafından zaten kabul edilmiş bir işlemi geri almaz.

Ağ yeniden denemeleri, **hem** istemci tarafında `http.retry: true` **hem de** çağrı tarafında `idempotent: true` ayarını gerektirir. İkinci seçenek, çağıranın işlem hakkındaki beyanıdır; bir idempotency anahtarı veya sunucu taraflı tekilleştirme garantisi değildir. Bir yazma işlemi için yalnızca başarısız bir bağlantı yanıt döndürmedi diye bu seçeneği ayarlamayın. Bir yazma işleminin yeniden denenmesi gerektiğinde, sunucu taraflı yeniden oynatma semantiğine sahip bir alan işlem kimliği kullanın. Doğrudan HTTP istemcisi bu özelliği bir metot adından çıkarmaz.

Sabit bir RPC uç noktası için `createClient` üzerinde `http.redirect` kullanın veya doğrudan `HttpClient`'a `redirect: 'error'` geçirin. Bu durumda Fetch, isteği başka bir adreste yeniden oynatmadan önce yönlendirmeyi reddeder. Bu, yayın gövdelerini ve özel kimlik bilgisi başlıklarını korur. Birden fazla arka uç varken, bu politikaya ihtiyaç duyan arka uçta `http.redirect` ayarını yapın. Seçeneğin belirtilmemesi, varsayılan Fetch yönlendirme davranışını korur.

Servis sorgu kancaları, sorgu iptal sinyalini iletir. Bir bileşenin kaldırılması (unmount) mutasyonu otomatik olarak iptal etmez: sunucu tarafındaki sonucu zaten işlenmiş olabilir.

### HTTP aktarım biçimi {#http-wire-format}

Doğrudan tarayıcı aktarımı `/netron/invoke` adresine JSON POST isteği gönderir:

```json
{"id":"request-id","service":"Catalog","method":"list","input":[]}
```

Başarılı bir yanıt aynı `id`, `success: true` ve `data` alanlarını içerir. Başarısız bir çağrı `success: false` ve yapılandırılmış bir `error` içerir. Titan, bir isteği RPC kabulünden önce bir HTTP aktarım hatasıyla da reddedebilir. İstemci, bu reddi başarılı bir RPC zarfından ayırt eder. Eşleşmeyen bir kimlik, hatalı biçimlendirilmiş bir zarf veya RPC başarısı taşıyan bir HTTP hatası reddedilir. Uygulama yükleri yine de kendi çalışma zamanı şemalarını gerektirir; bir TypeScript dönüş tipi, ağ üzerinden alınan baytları doğrulayamaz.

## WebSocket {#websocket}

İkili bir Netron WebSocket dinleyicisinin URL'sini kullanın. Çağrı yapmadan önce `connect()` işlemini `await` ile bekleyin. Bu işlem Netron el sıkışmasını bekler. Bağlantı olayları, servis keşfi veya sunucu tarafından başlatılan görev işleyicileri için doğrudan istemciyi kullanın.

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

Servis keşfi, bağlı sunucudaki bir servisin aktarım tanım kimliğini çözümler. İsteğe bağlıdır (opt-in). Yalnızca güvenilir bir uç nokta için etkinleştirin. Alternatif olarak, bilinen bir `serviceDefinitions` haritası sağlayın. Servis sözleşmesi gerektirdiğinde, sunucu tarafından başlatılan adlandırılmış bir görevi `socket.onTask(name, handler)` ile kaydedin.

### Yeniden bağlanma davranışı {#reconnect-behaviour}

Otomatik yeniden bağlanma varsayılan olarak etkindir. Temel yeniden deneme aralığı 1.000 ms, varsayılan deneme sınırı ise `Infinity`'dir. Sıradan yeniden denemeler, rastgele gecikme (jitter) eklenmiş üstel geri çekilme kullanır ve varsayılan taban değerle 30 saniyede sınırlandırılır. Kapatma kodu 1012 ile bildirilen bir sunucu yeniden başlatması, başlangıçta 1–3 saniyelik rastgeleleştirilmiş bir gecikme alır. `reconnecting` olayı gerçek gecikmeyi dışa aktarır. Sonlu bir sınırın tükenmesi durumu `failed` olarak ayarlar ve `reconnect-failed` olayını yayar. Açıkça `disconnect()` çağrılması yeniden bağlanma döngüsünü sonlandırır.

Kapanan bir soket, bekleyen çağrılarını reddeder. Kesintiye uğramış bir yazma işlemini yeniden göndermeden önce kaydedilmiş sonucunu kontrol edin. Olaylar için React abonelik yöneticisi, yeniden bağlanmanın ardından abone olunan adları yeniden kaydeder. Kesinti sırasında kaçırılan olayları servisin imlecini veya yeni bir anlık görüntüyü kullanarak kurtarın.

Doğrudan istemci sınıfları ayrıca `@omnitron-dev/netron-browser/client/http` ve `@omnitron-dev/netron-browser/client/websocket` modüllerinden ayrı ayrı içe aktarılabilir.

### Çoklu sekme WebSocket lider seçimi {#multi-tab-leader-election}

Birden fazla açık sekmede tarayıcı profili başına tek bir paylaşımlı WebSocket tutmak için `@omnitron-dev/netron-browser` paketinden `createLeaderElection` işlevini kullanın (`createWebLocksAdapter` ve `createBroadcastChannelAdapter` ile desteklenir veya testlerde enjekte edilebilir `ILeaderLock` / `ILeaderChannel` bağdaştırıcıları kullanılabilir; Web Locks ve BroadcastChannel'ın ikisi de mevcut olmadığında `LeaderElectionUnavailableError` hatası fırlatır):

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

Lider sekme kapandığında veya `dispose()` çağırdığında, tarayıcı Web Lock kilidini serbest bırakır ve bekleyen bir sonraki sekmeyi otomatik olarak yükseltir.

## React aktarım seçimi {#react-transport-selection}

Bir HTTP ağ geçidi arkasındaki React uygulaması dahil olmak üzere yalnızca HTTP sunan bir API için `transport: 'http'` kullanın. Yalnızca WebSocket sunan bir servis için `'websocket'` kullanın.

`NetronReactClient` varsayılan olarak `'auto'` değerini alır. Tarayıcı `window` nesnesi olmadığında HTTP'yi seçer. Tarayıcıda ise önce WebSocket bağlantısını açar, el sıkışmayı bekler, ardından aynı yapılandırılmış URL ile HTTP'yi başlatır. Çağrılar bağlı olan WebSocket'i tercih eder ve soket kapalıyken başlatılmış HTTP istemcisini kullanabilir. İlk WebSocket bağlantısı başarısız olursa `connect()`, HTTP başlatılmadan önce reddedilir. Bu mod için hem WebSocket yükseltmesini hem de HTTP RPC yolunu sunan mutlak bir HTTP(S) temel URL'si sağlayın. Ayrı uç noktalar için her arka ucu açıkça yapılandırın.

## Bağlantı durumu ve metrikler {#connection-state-and-metrics}

Doğrudan tarayıcı istemcileri `getState()` ve `getMetrics()` metotlarını sunar. Bağlantı durumları `disconnected`, `connecting`, `connected`, `reconnecting` ve `failed`'dır. `NetronProvider` içindeki bir React bileşeni, `useNetronConnection()` kancasından `state`, `error` ve `reconnect` değerlerini okuyabilir.

```typescript
const { transport, state, requestsSent, responsesReceived, errors, avgLatency } =
  client.getMetrics();
```

Bu sayaçlar bu istemciye aittir. `avgLatency` isteğe bağlıdır ve milisaniye cinsinden ölçülür. Tekil okumalar önbellekleme veya tekilleştirme gerektirdiğinde bir sorgu önbelleği veya [akıcı HTTP arayüzünü](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) kullanın.

## Ayrıca bakınız {#see-also}

- [HTTP ve WebSocket istemcileri](./browser.md)
- [Kimlik doğrulama ve çerez aktarımı](./auth.md)
- [React abonelikleri](./react.md)
- [Çoklu arka uç yönlendirmesi](./multi-backend.md)

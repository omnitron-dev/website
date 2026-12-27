---
sidebar_position: 4
id: "tr/frontend/netron/transports"
slug: "/tr/docs/frontend/netron/transports"
title: "Aktarım Katmanları"
description: "Bir Netron aktarım katmanı seçin, bir çağrının yaşam süresini sınırlandırın ve bağlantı kurtarma sürecini gözlemleyin."
locale: "tr"
canonicalId: "frontend/netron/transports"
canonicalSha256: "9c09021dbb39c9a8"
---

# Aktarım Katmanları {#transports}

Çağırdığınız URL'de servisin sunduğu aktarım katmanını seçin. Bir ağ geçidi, bir yolda HTTP RPC sunarken başka bir yolda WebSocket yükseltmeleri sunabilir.

| İstemci | Kullanım amacı | Aktarım seçimi |
| --- | --- | --- |
| `createClient` / `NetronClient` | Tek bir arka uca çerçeveden bağımsız RPC | Varsayılan olarak `http` veya açıkça belirtilen `websocket` |
| `HttpClient` | Kimlik doğrulama veya özel ara katman ile HTTP RPC | HTTP |
| `WebSocketClient` | İkili RPC, sunucu başlatmalı görevler ve yeniden bağlanma olayları | WebSocket |
| `createMultiBackendClient` | Ayrı uç noktalara ve ilkelere sahip birden fazla arka uç | Arka uç başına `http` veya `websocket` yapılandırması |
| `NetronReactClient` | React sorguları, mutasyonları ve olay abonelikleri | `http`, `websocket` veya React'e özgü `auto` |

## HTTP {#http}

Mutlak bir temel URL sağlayın. Tarayıcı istemcisi `/netron/invoke` yolunu ekler ve bir JSON POST isteği gönderir. HTTP `connect()` çağrısı istemciyi yerel olarak başlatır. Bir servisin erişilebilir olup olmadığını kontrol etmek için izin verilen bir okuma işlemini veya servisin hazırlık yoklamasını (readiness probe) çağırın.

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

`signal` yerel bir kontrol durumudur; hiçbir zaman ağ yükünün bir parçası değildir. İptal işlemi `signal.reason` ile reddedilir. Zaman sınırı; aktarım denemelerini, bekleme sürelerini (backoff), yanıt gövdesi çözümlemesini ve yanıt ara katmanını kapsar. Üstbilgileri zaman sınırından önce ulaşan bir yanıt, gövdesi okunurken yine de zaman aşımına uğrayabilir. İptal ve zaman sınırının dolması ağ yeniden denemelerini veya kimlik doğrulama yenilemesini tetiklemez. Çağıran tarafın işlemi iptal etmesi, sunucu tarafından halihazırda kabul edilmiş bir işlemi geri almaz.

Ağ yeniden denemeleri, **hem** istemci tarafında `http.retry: true` **hem de** çağrı tarafında `idempotent: true` ayarını gerektirir. İkinci seçenek, çağıranın işlem hakkındaki beyanıdır; bir idempotency anahtarı veya sunucu tekilleştirme garantisi değildir. Başarısız bir bağlantının yanıt döndürmemesi nedeniyle bir yazma işlemi için bu seçeneği ayarlamayın. Bir yazma işleminin yeniden denenmesi gerektiğinde, sunucu taraflı yeniden oynatma semantiğine sahip bir alan (domain) işlem kimliği kullanın. Doğrudan HTTP istemcisi bu özelliği bir metot adından çıkarmaz.

Sabit bir RPC uç noktası için `createClient` üzerinde `http.redirect` kullanın veya doğrudan `HttpClient`'a `redirect: 'error'` geçirin. Bu durumda Fetch, isteği başka bir adreste yeniden yürütmeden önce yönlendirmeyi reddeder. Bu, yayın gövdelerini ve özel kimlik bilgisi üstbilgilerini korur. Birden fazla arka uç kullanıldığında, `http.redirect` ayarını bu ilkeye ihtiyaç duyan arka uçta yapın. Bu seçeneğin belirtilmemesi, varsayılan Fetch yönlendirme davranışını korur.

Servis sorgu kancaları, sorgu iptal sinyalini iletir. Bir bileşenin DOM'dan kaldırılması (unmount) bir mutasyonu otomatik olarak iptal etmez: sunucu taraflı sonucu halihazırda kalıcı hale getirilmiş olabilir.

### HTTP ağ biçimi {#http-wire-format}

Doğrudan tarayıcı aktarımı `/netron/invoke` adresine JSON POST isteği gönderir:

```json
{"id":"request-id","service":"Catalog","method":"list","input":[]}
```

Başarılı bir yanıt aynı `id` değerini, `success: true` alanını ve `data` verisini içerir. Başarısız bir çağrı ise `success: false` ve yapılandırılmış bir `error` içerir. Titan ayrıca bir isteği RPC kabulünden önce bir HTTP aktarım hatasıyla reddedebilir. İstemci bu reddi başarılı bir RPC zarfından ayırt eder. Eşleşmeyen bir kimlik, bozuk bir zarf veya RPC başarısı taşıyan bir HTTP hatası reddedilir. Uygulama yükleri yine de kendi çalışma zamanı şemalarını gerektirir; bir TypeScript dönüş tipi ağ üzerinden alınan baytları doğrulayamaz.

## WebSocket {#websocket}

İkili bir Netron WebSocket dinleyicisinin URL'sini kullanın. Çağrı yapmadan önce `connect()` işlemini bekleyin; bu işlem Netron el sıkışmasını bekler. Bağlantı olayları, servis keşfi veya sunucu başlatmalı görev işleyicileri için doğrudan istemciyi kullanın.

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

Servis keşfi, bağlı sunucu üzerindeki bir servisin ağ tanım kimliğini çözümler. İsteğe bağlıdır (opt-in); yalnızca güvenilir bir uç nokta için etkinleştirin. Alternatif olarak, bilinen bir `serviceDefinitions` eşlemesi sağlayın. Servis sözleşmesi gerektirdiğinde `socket.onTask(name, handler)` ile adlandırılmış bir sunucu başlatmalı görev kaydedin.

### Yeniden bağlanma davranışı {#reconnect-behaviour}

Otomatik yeniden bağlanma varsayılan olarak etkindir. Temel yeniden deneme aralığı 1.000 ms, varsayılan deneme sınırı ise `Infinity` değeridir. Olağan yeniden denemeler, varsayılan temel değerle 30 saniye ile sınırlandırılmış rastgele sapmalı (jitter) üstel geri çekilme (exponential backoff) kullanır. 1012 kapanış koduyla bildirilen bir sunucu yeniden başlatması, 1–3 saniyelik rastgele sapmalı bir başlangıç gecikmesi alır. `reconnecting` olayı gerçek gecikmeyi dışa aktarır. Sonlu bir deneme sınırının tükenmesi durumu `failed` olarak ayarlar ve `reconnect-failed` olayını yayar. Açık `disconnect()` çağrısı yeniden bağlanma döngüsünü sonlandırır.

Kapanan bir soket bekleyen çağrılarını reddeder. Kesintiye uğramış bir yazma işlemi için, tekrar göndermeden önce kaydedilmiş sonucunu kontrol edin. Olaylar için React abonelik yöneticisi yeniden bağlanmanın ardından abone olunan adları yeniden kaydeder. Kesinti sırasında kaçırılan olayları servisin imlecini veya yeni bir anlık görüntüyü kullanarak kurtarın.

## React aktarım seçimi {#react-transport-selection}

Bir HTTP ağ geçidi arkasındaki React uygulaması dahil yalnızca HTTP sunan bir API için `transport: 'http'` kullanın. Yalnızca WebSocket sunan bir servis için `'websocket'` kullanın.

`NetronReactClient` varsayılan olarak `'auto'` kullanır. Tarayıcı `window` nesnesi olmadığında HTTP'yi seçer. Tarayıcıda ise önce WebSocket bağlantısını açar, el sıkışmayı bekler ve ardından yapılandırılmış aynı URL ile HTTP'yi başlatır. Çağrılar bağlı WebSocket'i tercih eder ve soket kapalıyken başlatılmış HTTP istemcisini kullanabilir. İlk WebSocket bağlantısı başarısız olursa `connect()` HTTP başlatılmadan önce reddedilir. Bu mod için hem WebSocket yükseltmesini hem de HTTP RPC yolunu sunan mutlak bir HTTP(S) temel URL'si sağlayın. Ayrı uç noktalar için her arka ucu açıkça yapılandırın.

## Bağlantı durumu ve metrikler {#connection-state-and-metrics}

Doğrudan tarayıcı istemcileri `getState()` ve `getMetrics()` metotlarını sunar. Bağlantı durumları `disconnected`, `connecting`, `connected`, `reconnecting` ve `failed` şeklindedir. `NetronProvider` içindeki bir React bileşeni `useNetronConnection()` üzerinden `state`, `error` ve `reconnect` değerlerini okuyabilir.

```typescript
const { transport, state, requestsSent, responsesReceived, errors, avgLatency } =
  client.getMetrics();
```

Bu sayaçlar bu istemciye aittir. `avgLatency` isteğe bağlıdır ve milisaniye cinsinden ölçülür. Tekil okuma işlemleri önbellekleme veya tekilleştirme gerektirdiğinde bir sorgu önbelleği ya da [akıcı HTTP arayüzünü](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) kullanın.

## Ayrıca bakınız {#see-also}

- [HTTP ve WebSocket istemcileri](./browser.md)
- [Kimlik doğrulama ve çerez aktarımı](./auth.md)
- [React abonelikleri](./react.md)
- [Çoklu arka uç yönlendirmesi](./multi-backend.md)

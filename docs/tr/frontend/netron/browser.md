---
sidebar_position: 3
id: "tr/frontend/netron/browser"
slug: "/tr/docs/frontend/netron/browser"
title: "netron-browser Tarayıcı İstemcisi"
description: "Tarayıcı için optimize edilmiş Netron RPC istemcisi — HTTP / WebSocket / çoklu arka uç."
locale: "tr"
canonicalId: "frontend/netron/browser"
canonicalSha256: "532689123ac67d99"
---

# netron-browser Tarayıcı İstemcisi {#netron-browser}

`@omnitron-dev/netron-browser`, Titan servisleri için **framework'ten bağımsız
bir tarayıcı RPC istemcisidir**. Çift aktarım desteği (HTTP + WebSocket),
tip güvenli servis vekilleri (proxy), ara katman (middleware) hattı (kimlik
doğrulama / günlükleme / zamanlama / hata dönüştürme / CSRF), önbellekleme /
yeniden deneme / devre kesici (circuit breaker) için isteğe bağlı akıcı (fluent)
HTTP arayüzü, sekmeler arası senkronizasyona sahip bir `AuthenticationClient` ve
birden fazla Netron sunucusuyla iletişim kurduğunuzda kullanabileceğiniz çoklu
arka uç havuzu sunar.

> **Herhangi bir frontend ile çalışır.** Vanilla JS, Vue, Svelte, Solid,
> Angular, Lit, React, Web Workers, Electron renderer'ları — ES modülü
> `import` edebildiğiniz her yerde çalışır. React'e bağımlı değildir.
> React'e özgü hook'lar, provider'lar ve önbellek entegrasyonu için bu
> paketin üzerine kurulu **isteğe bağlı** bir katman olan
> [netron-react](./react.md) belgesine bakın.
>
> **Sunucu tarafı**, Titan içinde `@omnitron-dev/titan/netron` konumunda
> (dört aktarım mekanizmasının tümüyle birlikte) yer alır. Bu istemciyi
> söz konusu sunucuyla eşleştirin.

`packages/netron-browser/src/` ile doğrulanmıştır.

```bash
pnpm add @omnitron-dev/netron-browser
```

## Mimari {#architecture}

```mermaid
flowchart TB
  subgraph App["Your app"]
    Code["Code calls client.service(...)"]
  end

  subgraph Client["NetronClient"]
    Proxy[Service proxy]
    MW[Middleware pipeline<br/>auth / logging / timing / CSRF]
    Auth[AuthenticationClient]
    Transport{Transport selector}
  end

  subgraph Transports
    HTTP[HttpClient<br/>fetch + retry option]
    WS[WebSocketClient<br/>persistent + reconnect]
  end

  Code --> Proxy
  Proxy --> MW
  MW --> Auth
  Auth --> Transport
  Transport -- 'http' --> HTTP
  Transport -- 'websocket' --> WS

  HTTP --> Server[(Netron server<br/>HTTP transport)]
  WS --> Server2[(Netron server<br/>WS transport)]
```

> Önbellekleme, daha gelişmiş yeniden deneme ve devre kesici mantığı çağırma
> hattında **yer almaz** — bunlar `peer.queryFluentInterface(...)` üzerinden
> erişilen isteğe bağlı [akıcı HTTP arayüzü](#fluent-http-interface--caching-retry-circuit-breaking)
> içinde bulunur.

## Hızlı başlangıç {#quick-start}

```typescript
import { createClient, WebSocketClient } from '@omnitron-dev/netron-browser';

const client = createClient({
  url:       'http://localhost:3000',
  transport: 'http',
});

await client.connect();

// 1. Direct invocation
const result = await client.invoke('calculator', 'add', [2, 3]);

// 2. Type-safe proxy
interface Calculator {
  add(a: number, b: number): Promise<number>;
}

const calc = client.service<Calculator>('calculator');
const sum  = await calc.add(2, 3);

// 3. Same call over WebSocket
const ws = new WebSocketClient({ url: 'wss://api.example.com/rpc', enableServiceDiscovery: true });
await ws.connect();
try {
  const liveSum = await ws.invoke('calculator@1.0.0', 'add', [2, 3]);
  console.log(liveSum);
} finally {
  await ws.disconnect();
}
```

## İstemci seçenekleri {#client-options}

```typescript
interface NetronClientOptions {
  url:        string;
  transport?: 'http' | 'websocket';      // default 'http'
  timeout?:   number;                     // ms
  headers?:   Record<string, string>;
  http?: {
    redirect?:   RequestRedirect;
    retry?:      boolean;
    maxRetries?: number;
  };
  websocket?: {
    protocols?:            string | string[];
    reconnect?:            boolean;
    reconnectInterval?:    number;
    maxReconnectAttempts?: number;
  };
}
```

## Aktarımlar {#transports}

`createClient` varsayılan olarak HTTP'yi seçer. İkili (binary) bir Netron
dinleyicisi için `'websocket'` seçin. Her iki durumda da mutlak bir temel URL
(base URL) sağlayın.

```typescript
const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  http: { retry: true, maxRetries: 3 },
});

await client.connect();
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

Doğrudan HTTP istemcisi, bir ağ hatasını yalnızca istemcide yeniden denemeler
etkinleştirildiğinde ve ilgili çağrı `idempotent: true` olarak bildirildiğinde
yeniden dener. İptal edilme ve son teslim süresinin (deadline) dolması çağrıyı
sonlandırır. Sunucu HTTP `429` veya `503` ile yanıt verdiğinde `HttpClient`,
ilişkilendirilmemiş ağ geçidi retlerini (`id`/`data`/`result` olmadan
`{ success: false, error: { code, message, details? } }`) kabul eder, sayısal
veya RFC-UTC tarihli `Retry-After` başlıklarını ayrıştırır ve fırlatılan
`HttpRefusalError` hatasına `retryAfterMs?: number` alanını ekler (`Retry-After`
mevcut değilse veya hatalı biçimlendirilmişse ayarlanmaz); karma RPC zarfları
(örneğin `id`, `success`, `data` veya `result` ile birleştirilmiş Titan düz
`error: true` yapısı) `InvalidResponseError` ile reddedilir. Hem `HttpClient` hem
de `WebSocketClient`, `PRE_REQUEST` öncesinde geçerli `AuthenticationClient`
oturum revizyonunu yakalar ve iletimden önce oturum değişirse çağrıyı
`DOMException('Session changed', 'AbortError')` ile durdurur. Bir WebSocket
yeniden bağlanması yeni bir bağlantı açar; kapanan sokette hâlâ bekleyen
çağrılar reddedilir.

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

İletim biçimi (wire format), el sıkışma (handshake), yeniden bağlanma olayları
ve yeniden deneme politikaları için [Aktarımlar](./transports.md) belgesine
bakın. Çağrı başına önbellekleme ve yinelenen istekleri birleştirme (deduplication)
için [akıcı HTTP arayüzü](#fluent-http-interface--caching-retry-circuit-breaking)
bölümüne bakın.

## Servis vekilleri — tipli RPC {#service-proxies--typed-rpc}

```typescript
interface UserService {
  findById(id: string):      Promise<User>;
  list(filter: UserFilter):  Promise<User[]>;
  create(input: CreateUser): Promise<User>;
}

const users = client.service<UserService>('users');

await users.findById('u_42');           // Promise<User>
await users.create({ email: '...' });   // Promise<User>
```

Bu vekil (proxy), herhangi bir özellik erişimini adı verilen servise karşı bir
`Promise` döndüren RPC `invoke(...)` çağrısına çözümleyen bir `Proxy` nesnesidir
(bir `AsyncIterable` döndürmez — WebSocket üzerinden sunucu tarafından itilen
abonelikler için `WebSocketClient.runTask(CORE_TASK_SUBSCRIBE, ...)`,
`WebSocketPeer` veya `@omnitron-dev/netron-react` içindeki `useSubscription`
olanaklarını kullanın). Kod üretimi gerekmez — paylaştığınız `.d.ts` dosyası
yeterlidir.

Sunucu ve istemci arasında string servis adlarını ve generic türleri tekrarlamaktan
kaçınmak için `@omnitron-dev/netron-protocol` içinden paylaşılan bir
`ServiceDescriptor.of<T>(name, version?)` tanımını doğrudan `client.service(desc)`
veya `client.invoke(desc, method, args)` içine geçirin:

```typescript
import { ServiceDescriptor } from '@omnitron-dev/netron-protocol';
import { createClient } from '@omnitron-dev/netron-browser';

interface Catalog {
  read(id: string): Promise<string>;
}

const CatalogDesc = ServiceDescriptor.of<Catalog>('Catalog', '1.0.0');

export async function readCatalogItem(url: string, id: string) {
  const client = createClient({ url, transport: 'http' });
  await client.connect();
  return client.service(CatalogDesc).read(id);
}
```

### Servis tanımlayıcısı {#service-descriptor}

```typescript
const desc = await client.getServiceDescriptor('users');
// desc.name, desc.version, desc.methods
```

Çalışma zamanında bir servisi inceleyen genel kullanıcı arayüzleri (UI)
oluşturmak için kullanışlıdır.

## Ara katman hattı {#middleware-pipeline}

Ara katman (middleware) her çağrının etrafında çalışır. Üç aşama vardır:

```mermaid
flowchart LR
  In[Invoke] --> Pre[pre-request stage]
  Pre --> Send[send to transport]
  Send --> Post[post-response stage]
  Post --> Out[Return value]
  Send -. throws .-> Err[error stage]
  Err --> Out
```

Her ara katmanın bir `priority` değeri vardır — kendi aşaması içinde daha düşük
değerli olan önce çalışır.

### Yerleşik ara katmanlar {#built-in-middleware}

Tüm yerleşik ara katmanlar birer **fabrika fonksiyonudur** (`create*`):

| Ara katman | Aşama | Amaç |
| ---------- | ----- | ---- |
| `createAuthMiddleware` | pre | Bir token sağlayıcısından `Authorization: Bearer ...` başlığını ekler |
| `createLoggingMiddleware` | pre + post + error | Yapılandırılmış istek/yanıt günlüklemesi yapar |
| `createTimingMiddleware` | pre + post | Çağrı başına süre metrikleri toplar |
| `createErrorTransformMiddleware` | error | Aktarım hatalarını tutarlı bir biçime normalleştirir |
| `createCsrfMiddleware` | pre | Çift gönderimli CSRF başlığını ekler (çerez modu) |

> Yeniden deneme, önbellek veya devre kesici ara katmanı **yoktur**.
> Yeniden deneme bir `HttpClient` seçeneğidir; önbellekleme ve devre kesici
> ise [akıcı HTTP arayüzü](#fluent-http-interface--caching-retry-circuit-breaking)
> içinde yer alır. Bkz. [Ara katman → Ara katman olmayanlar](./middleware.md#not-middleware).

> `createClient(...)`, `.use()` metodunu dışa açmayan `NetronClient` döndürür.
> Ara katmanları doğrudan `HttpClient` veya `WebSocketClient` üzerine kaydedin.

```typescript
import {
  HttpClient,
  createAuthMiddleware,
  createLoggingMiddleware,
} from '@omnitron-dev/netron-browser';

const http = new HttpClient({ url: 'https://api.example.com' });
http.use(createAuthMiddleware({ tokenProvider: { getToken: () => localStorage.getItem('token') } }));
http.use(createLoggingMiddleware({ logRequestPayload: false }));
```

### Özel ara katman {#custom-middleware}

Bir ara katman sade bir `(ctx, next) => Promise<void>` fonksiyonudur; bunu
`http.use(fn, config?, stage?)` (veya `ws.use(...)`) ile kaydedersiniz:

```typescript
import {
  HttpClient,
  type MiddlewareFunction,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser';

const http = new HttpClient({ url: 'https://api.example.com' });

const timingMiddleware: MiddlewareFunction = async (ctx, next) => {
  const start = performance.now();
  try {
    await next();
  } finally {
    console.debug(`${ctx.service}.${ctx.method}`, performance.now() - start, 'ms');
  }
};

http.use(timingMiddleware, { name: 'timing', priority: 100 }, MiddlewareStage.POST_RESPONSE);
```

Tam bağlam (context) yapısı, aşamalar ve kayıt kuralları için
[Ara katman](./middleware.md) belgesine bakın.

## Akıcı HTTP arayüzü — önbellekleme, yeniden deneme, devre kesici {#fluent-http-interface--caching-retry-circuit-breaking}

HTTP aktarımı çağrıları için, ara katman hattına dokunmadan çağrı başına
önbellekleme, yeniden deneme, yinelenen istekleri birleştirme (deduplication),
zaman aşımı ve daha fazlasını ekleyen **akıcı bir arayüz (fluent interface)**
kullanabilirsiniz. Bu arayüze HTTP eşinin (peer) `queryFluentInterface<T>(...)`
metodu üzerinden erişilir (yalnızca HTTP aktarımı içindir; WebSocket üzerinde
kullanılamaz):

```typescript
import { HttpRemotePeer } from '@omnitron-dev/netron-browser';

// `peer` is the HttpRemotePeer for an HTTP connection.
const users = await peer.queryFluentInterface<UserService>('users@1.0.0');

// Chainable per-call configuration, then call the method:
const user = await users
  .cache(60_000)              // cache for 60s (number → { maxAge })
  .retry({ attempts: 5 })     // fluent RetryOptions
  .timeout(3_000)
  .api.findById('u_42');
```

Zincirlenebilen her metot (`.cache()`, `.retry()`, `.timeout()`,
`.priority()`, `.dedupe()`, `.transform()`, `.fallback()`, …)
yapılandırılabilir bir vekil (proxy) döndürür; çalıştırmak için ilgili metoda
`.api` üzerinden erişin (veya doğrudan vekil üzerinde çağırın). Yapılandırma
yalnızca o tek çağrıya uygulanır.

> Akıcı ilkeller (`FluentInterface`, `HttpCacheManager`,
> `RetryManager`, `QueryBuilder`, `CircuitBreakerOptions`,
> `CacheOptions`, `RetryOptions`) paket kökünden yeniden dışa aktarılır
> (re-export) ve `@omnitron-dev/netron-http-core` ile paylaşılır.

### Önbellekleme {#caching}

Önbellekleme, bir ara katman tarafından değil akıcı arayüzün `HttpCacheManager`
bileşeni tarafından sağlanır. Çağrı başına `.cache(...)` ile yapılandırın:

```typescript
// CacheOptions:
//   { maxAge, staleWhileRevalidate?, tags?, cacheOnError?, key? }
const user = await users
  .cache({
    maxAge:               60_000,
    staleWhileRevalidate: 10_000,        // serve stale up to 10s while refreshing
    tags:                 ['user:u_42', 'tier:pro'],
  })
  .api.findById('u_42');

// Invalidate by cache-key pattern (string = exact/prefix, or a RegExp):
users.invalidate('user:u_42*');
users.clearCache();
```

Oluşturduğu her akıcı arayüzün aynı önbelleği ve istatistikleri kullanması için
— ve **etikete (tag)** göre geçersiz kılma yapabilmeniz için (`invalidate()`
metodunun dizi biçimi anahtarları değil etiketleri eşleştirir) — eşe (peer)
paylaşılan bir `HttpCacheManager` bağlanabilir:

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **Not:** `NetronClientOptions.http` (`createClient`) yerleşik önbellekleme
> seçeneklerine sahip değildir (yalnızca `{ redirect?, retry?, maxRetries? }`);
> sadece çoklu arka uç `HttpBackendOptions` yapısı işlevsiz eski
> `caching`/`cacheTTL`/`batching` alanlarını korur. Yanıt önbellekleme için
> akıcı arayüzü (`HttpCacheManager`) veya `netron-react` sorgu önbelleğini
> (bkz. [Önbellekleme](./caching.md)) kullanın.

`LRUCache` (`@omnitron-dev/netron-browser/utils` içinden), genel amaçlı sınırlandırılmış
bir önbellek yardımcı aracıdır — bir istek önbelleği ara katmanı değildir.

### Yeniden deneme ve devre kesici {#retry--circuit-breaking}

Akıcı `.retry(...)` metodu bir `RetryOptions` alır (varsayılan `shouldRetry`,
`408`, `5xx`, bağlantı sıfırlamaları ve zaman aşımlarının yanı sıra HTTP `429`
için de `idempotent: true` gerektirir; yalnızca `ECONNREFUSED`/`ENOTFOUND` gibi
bağlantı öncesi hatalar `idempotent: true` olmadan yeniden denenir ve
`TitanError.responseStatus`, çözümlenen kodlara göre önceliklidir). `RetryManager`,
sunucunun `retryAfterMs` / `details.retryAfter` pencerelerine uyar (gereken
bekleme süresi `maxDelay` veya `2_147_483_647` ms değerini aşarsa hemen
başarısız olur), devre kesme için tek bir yarı açık (half-open) yoklama içeren
kayan zaman damgası penceresi kullanır ve dinleyici hatalarının tamamlanmış bir
çağrıyı asla yeniden oynatmaması için gözlemci (observer) istisnalarını yalıtır:

```typescript
// RetryOptions:
//   { attempts, backoff?, initialDelay?, maxDelay?, jitter?,
//     shouldRetry?, onRetry?, attemptTimeout?, factor?, idempotent? }
const user = await users
  .retry({
    attempts:     3,
    backoff:      'exponential',         // 'exponential' | 'linear' | 'constant'
    initialDelay: 500,
    maxDelay:     8_000,
    jitter:       0.1,
    idempotent:   true,                  // allow retrying ambiguous failures
  })
  .api.findById('u_42');
```

Devre kesici, bir `RetryManager` üzerinde `CircuitBreakerOptions` aracılığıyla
yapılandırılır ve eşe (peer) bağlanır:

```typescript
import { RetryManager } from '@omnitron-dev/netron-browser';

// CircuitBreakerOptions:
//   { threshold, windowTime, cooldownTime, successThreshold? }
const retryManager = new RetryManager({
  circuitBreaker: {
    threshold:    5,           // open after 5 failures…
    windowTime:   10_000,      // …within a 10s window
    cooldownTime: 30_000,      // try half-open after 30s
  },
});

peer.setRetryManager(retryManager);
```

Devre kesici açıkken çağrılar, soğuma süresi (cooldown) dolana kadar bir
`TitanError` (`code: ErrorCode.SERVICE_UNAVAILABLE`, ileti
`"Circuit breaker is open"`) ile hızlıca başarısız olur; soğuma süresi dolduktan
sonra bir yoklama çalışır ve başarılı olursa devre kesiciyi kapatır.
`CircuitOpenError` adında bir sınıf yoktur — `e.code === ErrorCode.SERVICE_UNAVAILABLE`
koşulunu kontrol edin.

## Kimlik doğrulama {#authentication}

Gerçek sınıf (`@omnitron-dev/netron-browser` içindeki) **`AuthenticationClient`**
sınıfıdır — `AuthManager` diye bir sınıf yoktur. Bir örnek oluşturun, bunu
aktarım istemcisine bağlayın, ardından `setAuth()` / `clearAuth()` / `logout()`
ile yönetin:

```typescript
import { HttpClient } from '@omnitron-dev/netron-browser';
import { AuthenticationClient, LocalTokenStorage } from '@omnitron-dev/netron-browser';

const auth = new AuthenticationClient({
  storage:           new LocalTokenStorage('platform:token'),  // or Session/Memory/Noop
  refreshConfig:     { endpoint: '/auth/refresh' },
  inactivityConfig:  { timeout: 30 * 60_000 },                 // 30 min
  crossTabSync:      { enabled: true },                        // storage-event sync
});

// Attach to the transport (HttpClient / WebSocketClient accept `auth`):
const client = new HttpClient({ url: '/api', auth });

// On sign-in — pass the server's AuthResult:
auth.setAuth(result);

// On sign-out:
await auth.logout();   // POSTs logoutConfig.endpoint if set, then clears state
auth.clearAuth();      // local-only clear (no server call)
```

`AuthenticationClient` özellikleri:

- **Token depolama** — `LocalTokenStorage` / `SessionTokenStorage`
  / `MemoryTokenStorage` (varsayılan) / `NoopTokenStorage` (çerez
  modu).
- **Otomatik yenileme ve oturum yalıtımı** — `refreshConfig` üzerinden süre
  dolmadan önce yenileme planlar; `refreshToken()`, yenileme token'ı başına
  çağrıları birleştirir (coalesce) ve oturum değiştiğinde (`getSessionRevision()`)
  hükümsüz kalan yenilemeleri durdurur.
- **Kapsam izleme** — `watchAuthScope(auth, onChange)`, sıradan aynı kapsamlı
  yenilemeleri yok sayarken etkin kimlik veya yetkiler değiştiğinde önbellek
  sahiplerini bilgilendirir.
- **Sekmeler arası senkronizasyon** — bir sekmedeki oturum açma / kapatma
  işlemi tüm açık sekmelere yayılır (`storage` olayı üzerinden).
- **Etkinlik dışı kalma zaman aşımı** — N ms boyunca etkinlik olmadığında
  otomatik `clearAuth()` çağırır (`inactivityConfig`).
- **Olaylar** — `auth.on('authenticated' | 'token-refreshed' |
  'unauthenticated' | 'error' | 'inactivity', cb)`.

Geçerli token'ı `auth.getToken()` (senkron, `string | undefined`) ile okuyun
ve durumu `auth.isAuthenticated()` ile kontrol edin. Tam başvuru kılavuzu —
depolama arka uçları, token aktarımları, çerez modu — için
[Kimlik Doğrulama](./auth.md) belgesine bakın.

## Çoklu arka uç istemcisi {#multi-backend-client}

Uygulama birden fazla Netron sunucusuyla — örneğin biri kimlik, biri medya,
biri analitik için — iletişim kurduğunda her birini bir `BackendClient` içine
sarın ve bir havuzda toplayın:

```typescript
import { createMultiBackendClient } from '@omnitron-dev/netron-browser';

// Backends sit behind one origin, separated by path — a gateway with
// /auth, /media, /analytics under it. One auth client and one middleware
// chain then cover all of them.
const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:      { path: '/auth' },
    media:     { path: '/media' },
    analytics: { path: '/analytics' },
  },
  defaultBackend: 'auth',
  routing: {
    // String patterns match by prefix, not as globs.
    patterns: [
      { pattern: 'objects', backend: 'media' },
      { pattern: 'reports', backend: 'analytics' },
    ],
  },
});

const users = client.service<UserService>('users');
await users.findById('u_42');        // unrouted → defaultBackend, 'auth'
```

Bir string deseni glob olarak değil, önek (prefix) olarak eşleşir; daha
fazlası için bir `RegExp` kullanın. Hiçbir kuralla eşleşmeyen bir çağrı, hata
fırlatmak yerine `defaultBackend` hedefine gider. `MultiBackendClient` ve
`BackendPool` ayrıca `getQueryScopeRevision()` ve `onQueryScopeChange(listener)`
metotlarını dışa açar — bunlar yapılandırılmış `AuthenticationClient` örneklerini
`watchAuthScope` üzerinden otomatik olarak izler ve arka uçlar güncellendiğinde
veya kaldırıldığında revizyonu artırır. Adlandırılmış bir arka uca giden yeni
çağrıları duraklatıp sürmekte olan çağrıların tamamlanmasına izin vermek için
(asla başka bir arka uca yeniden yönlendirmeden), yapılandırmasında
`draining: true` ayarlayın veya `client.setBackendDraining(name, true)` çağrısı
yapın ve `client.getBackendStatus(name)` (`BackendAdmission`: `{ draining, inFlight }`)
durumunu inceleyin: yeni çağrılar (tutulan servis vekilleri dahil) hemen
`503` `SERVICE_UNAVAILABLE` (`details: { draining: true }`) ile reddedilir ve
HTTP kimlik doğrulama/ağ yeniden denemeleri durdurulur.

### Sağlık kontrolleri {#health-checks}

`enableHealthChecks` (varsayılan olarak kapalı) ve `healthCheckInterval`
(30s) havuzun arka uçlarını periyodik olarak yoklamasını sağlar. Hiçbir şey
sağlıksız bir arka uçtan uzağa yeniden yönlendirme yapmaz — bir yük devretme
(failover) haritası veya `onUnhealthy` politikası yoktur; çökmüş bir arka uca
yapılan çağrı diğer herhangi bir çağrı gibi başarısız olur.

→ Yönlendirme, arka uç başına kimlik doğrulama ve React sağlayıcısı için
[Çoklu arka uç](./multi-backend.md) belgesine bakın.

## Hatalar {#errors}

Hata biçimleri kullandığınız taşıma katmanına bağlıdır:

- **Varsayılan `HttpClient`** (`createClient({ transport: 'http' })`, `NetronReactClient({ transport: 'http' })` ve HTTP `MultiBackendClient`), sunucu retleri için `HttpRefusalError` arayüzü olarak tiplenmiş düz bir `Error` (`{ status?, code?, details?, retryAfterMs? }`, yalnızca tip olarak dışa aktarılır — çalışma zamanı sınıfı değildir) fırlatır; istemci zaman aşımları ve ağ hataları içinse `code: 'TIMEOUT'` veya `code: 'NETWORK_ERROR'` içeren düz bir `Error` fırlatır. HTTP RPC üzerinden `code`, ya bir dize HTTP durumu (`'404'`, `'401'`) ya da bir iş mantığı `details.errorCode` değeridir.
- **İkili `WebSocketClient`** ve daha alt düzey akıcı **`HttpRemotePeer` / `HttpConnection`**, `TitanError` örneklerini (sayısal `ErrorCode` ile) yeniden oluşturur ve `NetworkError` / `TimeoutError` fırlatır.

Kodun hem HTTP hem de WebSocket taşıma katmanlarında çalışması için `@omnitron-dev/netron-browser/middleware` içinden `errorStatus(e)` kullanın (veya `e instanceof TitanError` ile birlikte `(e as HttpRefusalError).status` kontrolü yapın):

```typescript
import { ErrorCode } from '@omnitron-dev/netron-browser/errors';
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

try {
  await users.findById('missing');
} catch (e) {
  switch (errorStatus(e)) {
    case ErrorCode.NOT_FOUND:         return null;
    case ErrorCode.UNAUTHORIZED:      return triggerReauth();
    case ErrorCode.TOO_MANY_REQUESTS: return scheduleRetry(e);
    default:                          throw e;
  }
}
```

→ Tam hata kodu referansı için [Hata yönetimi](./errors.md) ve [Titan / Hata kataloğu](../../titan/modules/errors-catalog.mdx)
sayfalarına bakın.

## Alt yollar {#subpaths}

| Alt yol | İçerik |
| ------- | ------ |
| `@omnitron-dev/netron-browser` | `AuthenticationClient`, belirteç depolama + taşıma yardımcıları, `ConnectionManager` (havuzlanmış WebSocket yaşam döngüsü/yeniden bağlanma yönetimi için `ConnectionManagerState`, `ManagedConnectionState`, `DEFAULT_CONNECTION_MANAGER_CONFIG`) ve `calculateBackoff` dahil olmak üzere her şey |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `HttpRefusalError`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | Yalnızca `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | Yalnızca `WebSocketClient` |
| `@omnitron-dev/netron-browser/client/backend` | Yalnızca `BackendClient` (ilk `connect()`/`invoke()` çağrısında yalnızca yapılandırılan taşıma katmanını dinamik olarak yükler) |
| `@omnitron-dev/netron-browser/client/multi-backend` | `MultiBackendClient`, `createMultiBackendClient`, `MultiBackendClientEvent` (yalnızca ihtiyaç duyulan taşıma katmanlarını isteğe bağlı olarak yükler) |
| `@omnitron-dev/netron-browser/middleware` | Tüm yerleşik ara yazılımlar |
| `@omnitron-dev/netron-browser/packet` | Aktarım biçimi yardımcıları (nadiren doğrudan kullanılır) |
| `@omnitron-dev/netron-browser/errors` | `TitanError` hiyerarşi yansıması |
| `@omnitron-dev/netron-browser/utils` | URL ayrıştırma, başlık normalleştirme, `LRUCache`, `calculateBackoff(attempt, baseDelay?, maxDelay?)` |
| `@omnitron-dev/netron-browser/types` | Tüm genel tipler (`BackendAdmission`, `LeaderStatus` dahil) |

`/core`, `/core-tasks`, `/transport` veya `/routing` alt yolu yoktur — bu
satırlar paketin sahip olmadığı bir yapıyı tanımlamaktaydı ve bunlardan herhangi birini izleyen
bir içe aktarma çözümlenemez. Bunların adlandırdığı öğeler kök dizinde veya `/client` altındadır.
`AuthenticationClient` da benzer şekilde `/auth` alt yolunda değil, kök dizindedir.

## Performans özellikleri {#performance-characteristics}

| İşlem | Maliyet |
| ----- | ------- |
| LAN üzerinden HTTP RPC | 0.5–2 ms |
| Bağlantı kurulduktan sonra WebSocket RPC | 0.1–0.5 ms |
| Soğuk başlangıçtan WS yeniden bağlanma | 100 ms – 1 s (geri çekilme süresine bağlıdır) |
| Önbelleğe alınmış çağrı (LRU isabeti) | ~0.01 ms (ağ erişimi yok) |
| Çağrı başına ara yazılım ek yükü | Kayıtlı ara yazılım başına ~0.05 ms |
| Proxy erişimi | Özellik okuma başına ~0.01 ms |

Paket boyutu: Kök içe aktarma için gzip ile sıkıştırılmış ~20–30 kB. Alt yol içe aktarmaları
yalnızca kullandığınız taşıma katmanını dahil edebilir (yalnızca HTTP: ~12 kB).

## Örnekler {#examples}

`packages/netron-browser/examples/readable-stream-example.ts`, ikili
WebSocket `ReadableStream` tüketimini gösterir; HTTP, kimlik doğrulama ve yönlendirme tarifleri için
[Taşıma katmanları](./transports.md), [Kimlik doğrulama](./auth.md), [Çoklu arka uç](./multi-backend.md) ve
[Ara yazılım](./middleware.md) sayfalarına bakın.

## En iyi uygulamalar {#best-practices}

- **Ham `invoke` yerine servis proxy'lerini kullanın.** Tipler uçtan uca aktarılır;
  yeniden düzenlemeler güvenli kalır.
- **Her arka uç için tek bir istemci kullanın.** Her işlemede (render) yeniden oluşturmayın —
  istemciye uzun ömürlü bir tekil nesne (singleton) gibi davranın.
- **`AuthenticationClient` bağlamasını bir kez yapın.** Sekmeler arası eşitleme,
  durumun `storage` olayı üzerinden paylaşılması için tek bir örnek gerektirir.
- **Yazma işlemlerini değil, eşgüçlü (idempotent) okumaları önbelleğe alın.** Değişiklik işlemleri
  önbelleğe alınmamalı, etiket bazında geçersiz kılma (invalidation) yapmalıdır.
- **Yeniden denemeden önce devre kesici kullanın.** `circuitBreaker` ile yapılandırılmış bir `RetryManager`,
  her denemeden önce devre kesiciyi kontrol eder; böylece tetiklenmiş bir devre kesici,
  yeniden deneme döngüsünün yanıt vermeyen bir arka uca sürekli istek göndermesini engeller.
- **`timeout` değerini** açıkça ayarlayın. Tarayıcı fetch varsayılanlarında pratikte
  zaman aşımı yoktur; temiz bir istemci kullanıcı deneyimi için bunu `TimeoutError` olarak yüzeye çıkarın.
- **Yeniden bağlanmayı sınırlandırın.** `maxReconnectAttempts`, kalıcı bir kesintiden sonra
  sekmelerin sonsuza dek bağlanmaya çalışmasını önler.

## Kaçınılması gereken kalıplar {#anti-patterns}

- **Belirteçleri hem çerezlerde hem de localStorage'da saklamak.** Birini seçin. Siteler arası
  bağlamlar HttpOnly çerezlerle daha iyi çalışır; aynı site uygulamaları ise
  localStorage + `AuthenticationClient` ile daha iyi çalışır.
- **Her çağrıda yeni istemci oluşturmak.** Önbellek kullanımını boşa çıkarır,
  WS yeniden bağlanma sürecini kesintiye uğratır ve bağlantı kaynaklarını tüketir.
- **`Error` hatasını genel olarak yakalamak.** Tiplenmiş `code` bilgisini kaybedersiniz;
  her zaman `instanceof TitanError` kontrolü yapın.
- **`HttpClient` `retry` seçeneğini akıcı `.retry(...)` ile üst üste bindirmek.**
  Çift yeniden deneme hata yükünü katlar; tek bir katman seçin.
- **`maxReconnectAttempts: Infinity`.** Gerçekten erişilemeyen bir sunucuya
  her sekmeden sonsuza dek açık bağlantı girişimi bırakır.

## Ayrıca bakınız {#see-also}

- [netron-react](./react.md) — bu istemci üzerine kurulu React kancaları (hooks)
- [Titan / Netron](../../titan/netron.md) — sunucu tarafı
- [Titan / Hata kataloğu](../../titan/modules/errors-catalog.mdx) — tiplenmiş hatalar
- [Prism](../prism/index.md) — bu istemciyle eşleşen kullanıcı arayüzü bileşenleri

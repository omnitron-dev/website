---
sidebar_position: 3
id: "tr/frontend/netron/browser"
slug: "/tr/docs/frontend/netron/browser"
title: "netron-browser tarayıcı istemcisi"
description: "Tarayıcı için optimize edilmiş Netron RPC istemcisi — HTTP / WebSocket / çoklu arka uç."
locale: "tr"
canonicalId: "frontend/netron/browser"
canonicalSha256: "433ff43a3a30ae14"
---

# netron-browser {#netron-browser}

`@omnitron-dev/netron-browser`, Titan servisleri için
**framework bağımsız tarayıcı RPC istemcisidir**. Çift taşıma
katmanı (HTTP + WebSocket), tip güvenli servis proxy'leri, bir
middleware (ara katman) hattı (kimlik doğrulama / günlükleme /
zamanlama / hata dönüştürme / CSRF), önbellekleme / yeniden deneme
/ devre kesici için isteğe bağlı akıcı bir HTTP arayüzü, sekmeler
arası senkronizasyona sahip bir `AuthenticationClient` ve birden
fazla Netron sunucusuyla konuşmanız gerektiğinde çoklu arka uç
havuzu sunar.

> **Herhangi bir frontend ile çalışır.** Vanilla JS, Vue, Svelte,
> Solid, Angular, Lit, React, Web Workers, Electron renderer'ları —
> bir ES modülünü `import` edebildiğiniz her yerde. React'e bağlı
> değildir. React'e özel hook'lar / provider'lar / önbellek
> entegrasyonu için bu paketin üzerinde yer alan **isteğe bağlı**
> bir katman olan [netron-react](./react.md) sayfasına bakın.
>
> **Sunucu tarafı**, Titan içinde `@omnitron-dev/titan/netron`
> altında (dört taşıma katmanının tamamıyla) yer alır. Bu istemciyi
> o sunucuyla eşleştirin.

`packages/netron-browser/src/` üzerinde doğrulandı.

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

> Önbellekleme, daha gelişmiş yeniden deneme ve devre kesici,
> çağrı hattında **yer almaz** — bunlar `peer.queryFluentInterface(...)`
> üzerinden erişilen isteğe bağlı [akıcı HTTP arayüzünde](#fluent-http-interface--caching-retry-circuit-breaking)
> bulunur.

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

## Taşıma katmanları {#transports}

`createClient` varsayılan olarak HTTP seçer. İkili (binary) bir
Netron dinleyicisi için `'websocket'` seçin. Her iki durumda da
mutlak bir temel URL sağlayın.

```typescript
const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  http: { retry: true, maxRetries: 3 },
});

await client.connect();
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

Doğrudan HTTP istemcisi, bir ağ hatasını yalnızca istemcide yeniden
deneme etkinleştirildiğinde ve ilgili çağrı `idempotent: true`
bildirdiğinde yeniden dener. İptal ve süre aşımı (deadline expiry)
çağrıyı sonlandırır. Sunucu HTTP `429` veya `503` ile yanıt
verdiğinde `HttpClient`, korelasyonsuz ağ geçidi retlerini
(`id`/`data`/`result` olmadan `{ success: false, error: { code, message, details? } }`)
kabul eder, sayısal veya RFC-UTC tarih biçimindeki `Retry-After`
başlıklarını ayrıştırır ve fırlatılan `HttpRefusalError` hatasına
`retryAfterMs?: number` alanını ekler (`Retry-After` yoksa veya
bozuksa ayarlanmaz); karma RPC zarfları (örneğin `id`, `success`,
`data` veya `result` ile birleştirilmiş düz Titan `error: true`
biçimi) `InvalidResponseError` ile reddedilir. Hem `HttpClient`
hem de `WebSocketClient`, `PRE_REQUEST` öncesinde geçerli
`AuthenticationClient` oturum revizyonunu yakalar ve iletimden önce
oturum değişirse `DOMException('Session changed', 'AbortError')` ile
işlemi durdurur. Bir WebSocket yeniden bağlantısı yeni bir bağlantı
kurar; kapanan sokette hâlâ bekleyen çağrılar reddedilir.

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

İletişim biçimi (wire format), el sıkışma (handshake), yeniden
bağlanma olayları ve yeniden deneme politikaları için [Taşıma katmanları](./transports.md)
sayfasına bakın. Okuma başına önbellekleme ve tekilleştirme için
[akıcı HTTP arayüzüne](#fluent-http-interface--caching-retry-circuit-breaking)
bakın.

## Servis proxy'leri — tipli RPC {#service-proxies--typed-rpc}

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

Proxy, herhangi bir özellik erişimini adlandırılmış servise karşı
`Promise` döndüren bir RPC `invoke(...)` çağrısına çözümleyen bir
`Proxy` nesnesidir (`AsyncIterable` döndürmez — WebSocket üzerinden
sunucudan gönderilen abonelikler için
`WebSocketClient.runTask(CORE_TASK_SUBSCRIBE, ...)`, `WebSocketPeer`
veya `@omnitron-dev/netron-react` paketinden `useSubscription`
kullanın). Kod üretimi gerekmez — paylaşılan `.d.ts` dosyanız
yeterlidir.

Sunucu ve istemci genelinde metin servis adlarını ve jenerik
tipleri tekrarlamaktan kaçınmak için,
`@omnitron-dev/netron-protocol` içinden paylaşılan bir
`ServiceDescriptor.of<T>(name, version?)` tanımlayıcısını doğrudan
`client.service(desc)` veya `client.invoke(desc, method, args)`
çağrısına geçirin:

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

Bir servisi çalışma zamanında inceleyen genel amaçlı kullanıcı
arayüzleri oluşturmak için kullanışlıdır.

## Middleware hattı {#middleware-pipeline}

Middleware her çağrının çevresinde çalışır. Üç aşama vardır:

```mermaid
flowchart LR
  In[Invoke] --> Pre[pre-request stage]
  Pre --> Send[send to transport]
  Send --> Post[post-response stage]
  Post --> Out[Return value]
  Send -. throws .-> Err[error stage]
  Err --> Out
```

Her middleware bir `priority` değerine sahiptir — kendi aşaması
içinde daha düşük değer önce çalışır.

### Yerleşik middleware {#built-in-middleware}

Tüm yerleşik middleware'ler **fabrika fonksiyonlarıdır** (`create*`):

| Middleware | Aşama | Amaç |
| ---------- | ----- | ---- |
| `createAuthMiddleware` | pre | Bir belirteç (token) sağlayıcısından `Authorization: Bearer ...` başlığını ekler |
| `createLoggingMiddleware` | pre + post + error | Yapılandırılmış istek/yanıt günlüklemesi |
| `createTimingMiddleware` | pre + post | Çağrı başına süre metrikleri |
| `createErrorTransformMiddleware` | error | Taşıma hatalarını tutarlı bir biçime normalleştirir |
| `createCsrfMiddleware` | pre | CSRF çift gönderim (double-submit) başlığını ekler (çerez modu) |

> Yeniden deneme, önbellek veya devre kesici middleware'i
> **yoktur**. Yeniden deneme bir `HttpClient` seçeneğidir;
> önbellekleme ve devre kesici [akıcı HTTP arayüzünde](#fluent-http-interface--caching-retry-circuit-breaking)
> yer alır. Bkz. [Middleware → Middleware olmayanlar](./middleware.md#not-middleware).

> `createClient(...)`, `.use()` metodunu dışa **açmayan**
> `NetronClient` döndürür. Middleware'i doğrudan `HttpClient` veya
> `WebSocketClient` üzerinde kaydedin.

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

### Özel middleware {#custom-middleware}

Bir middleware düz bir `(ctx, next) => Promise<void>` fonksiyonudur;
onu `http.use(fn, config?, stage?)` (veya `ws.use(...)`) ile
kaydedin:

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

Tam bağlam yapısı, aşamalar ve kayıt kuralları için
[Middleware](./middleware.md) sayfasına bakın.

## Akıcı HTTP arayüzü — önbellekleme, yeniden deneme, devre kesici {#fluent-http-interface--caching-retry-circuit-breaking}

HTTP taşıma katmanı çağrıları için middleware hattına dokunmadan
çağrı başına önbellekleme, yeniden deneme, tekilleştirme, zaman
aşımı ve daha fazlasını ekleyen **akıcı bir arayüze** isteğe bağlı
olarak geçiş yapabilirsiniz. Bu arayüze HTTP peer'ının
`queryFluentInterface<T>(...)` metoduyla erişilir (yalnızca HTTP
taşıma katmanı; WebSocket üzerinden kullanılamaz):

```typescript
import { HttpRemotePeer } from '@omnitron-dev/netron-browser';

// `peer` is the HttpRemotePeer for an HTTP connection.
const users = await peer.queryFluentInterface<UserService>('users@1.0.0');

// Chainable per-call configuration, then invoke the method directly on the proxy:
const user = await users
  .cache(60_000)              // cache for 60s (number → { maxAge })
  .retry({ attempts: 5 })     // fluent RetryOptions
  .timeout(3_000)
  .findById('u_42');
```

Zincirlenebilir her metot (`.cache()`, `.retry()`, `.timeout()`,
`.priority()`, `.dedupe()`, `.transform()`, `.fallback()`, …) bir
`ConfigurableProxy` döndürür; yürütmek için servis metodunu doğrudan
dönen proxy üzerinde çağırın (zincirlemeden sonra `.api`
**eklemeyin** — `.api` yalnızca yapılandırılmamış çağrılar için
`FluentInterface` üzerinde bulunur; katı TypeScript kipinde
yapılandırılmış proxy'nin tipini daraltın veya `QueryBuilder`
kullanın). Yapılandırma yalnızca o tek çağrıya uygulanır.

> Akıcı arayüz temel öğeleri (`FluentInterface`, `HttpCacheManager`,
> `RetryManager`, `QueryBuilder`, `CircuitBreakerOptions`,
> `CacheOptions`, `RetryOptions`) paket kökünden yeniden dışa
> aktarılır ve `@omnitron-dev/netron-http-core` ile paylaşılır.

### Önbellekleme {#caching}

Önbellekleme bir middleware tarafından değil, akıcı arayüzün
`HttpCacheManager` bileşeni tarafından sağlanır. `.cache(...)` ile
çağrı başına yapılandırın:

```typescript
// CacheOptions:
//   { maxAge, staleWhileRevalidate?, tags?, cacheOnError?, key? }
const user = await users
  .cache({
    maxAge:               60_000,
    staleWhileRevalidate: 10_000,        // serve stale up to 10s while refreshing
    tags:                 ['user:u_42', 'tier:pro'],
  })
  .findById('u_42');

// Invalidate by cache-key pattern (string = exact/prefix, or a RegExp):
users.invalidate('user:u_42*');
users.clearCache();
```

Oluşturduğu her akıcı arayüzün aynı önbelleği ve istatistikleri
kullanması — ve **etikete** göre geçersiz kılma yapabilmeniz
(`invalidate()` metodunun dizi biçimi anahtarları değil etiketleri
eşleştirir) — için peer'a paylaşılan bir `HttpCacheManager`
bağlanabilir:

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **Not:** `NetronClientOptions.http` (`createClient`) yerleşik
> önbellekleme seçeneklerine sahip değildir (yalnızca
> `{ redirect?, retry?, maxRetries? }`); yalnızca çoklu arka uç
> `HttpBackendOptions` yapısı etkisiz eski
> `caching`/`cacheTTL`/`batching` alanlarını korur. Yanıt
> önbelleklemesi için akıcı arayüzü (`HttpCacheManager`) veya
> `netron-react` sorgu önbelleğini (bkz. [Önbellekleme](./caching.md))
> kullanın.

`LRUCache` (`@omnitron-dev/netron-browser/utils` içinden) genel
amaçlı sınırlı bir önbellek yardımcı aracıdır — bir istek önbellek
middleware'i değildir.

### Yeniden deneme ve devre kesici {#retry--circuit-breaking}

Akıcı `.retry(...)` metodu bir `RetryOptions` alır (varsayılan
`shouldRetry`, HTTP `429` ile `408`, `5xx`, bağlantı sıfırlamaları
ve zaman aşımları için `idempotent: true` gerektirir; yalnızca
`ECONNREFUSED`/`ENOTFOUND` gibi bağlantı öncesi hatalar
`idempotent: true` olmadan yeniden denenir ve
`TitanError.responseStatus`, kodu çözülmüş durum kodlarına göre
önceliklidir). `RetryManager`, sunucunun `retryAfterMs` /
`details.retryAfter` pencerelerine uyar (gereken bekleme süresi
`maxDelay` veya `2_147_483_647` ms değerini aşarsa anında hata
verir), devre kesici için tek bir yarı açık (half-open) deneme
isteğiyle kayan zaman damgası penceresi kullanır ve dinleyici
hatalarının onaylanmış bir çağrıyı asla yeniden yürütmemesi için
gözlemci istisnalarını yalıtır:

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
  .findById('u_42');
```

Devre kesici, bir `RetryManager` üzerinde `CircuitBreakerOptions`
aracılığıyla yapılandırılır ve peer'a bağlanır:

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

Devre kesici açıkken, soğuma süresi dolana kadar çağrılar hızla
bir `TitanError` (`code: ErrorCode.SERVICE_UNAVAILABLE`, mesaj
`"Circuit breaker is open"`) ile başarısız olur; soğuma süresinden
sonra devre kesici `half-open` durumuna geçer ve art arda
`successThreshold` deneme isteğinin (varsayılan `3`) başarılı
olmasının ardından kapanır. `CircuitOpenError` sınıfı yoktur —
`e.code === ErrorCode.SERVICE_UNAVAILABLE` koşulunu kontrol edin.

## Kimlik doğrulama {#authentication}

Gerçek sınıf **`AuthenticationClient`** (`@omnitron-dev/netron-browser`
içinden) sınıfıdır — `AuthManager` diye bir sınıf yoktur. Bir tane
oluşturun, taşıma istemcisine bağlayın, ardından `setAuth()` /
`clearAuth()` / `logout()` ile yönetin:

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

- **Belirteç depolama** — `LocalTokenStorage` /
  `SessionTokenStorage` / `MemoryTokenStorage` (varsayılan) /
  `NoopTokenStorage` (çerez modu).
- **Otomatik yenileme ve oturum yalıtımı** — `refreshConfig`
  aracılığıyla süre dolmadan önce yenileme zamanlar;
  `refreshToken()`, çağrıları yenileme belirteci başına birleştirir
  ve oturum değiştiğinde (`getSessionRevision()`) geçersiz kalan
  yenilemeleri iptal eder.
- **Kapsam izleme** — `watchAuthScope(auth, onChange)`, aynı
  kapsamdaki rutin yenilemeleri yok sayarken etkin kimlik veya
  yetkiler değiştiğinde önbellek sahiplerine bildirim gönderir.
- **Sekmeler arası senkronizasyon** — bir sekmedeki oturum açma /
  kapatma işlemi tüm açık sekmelere yayılır (`storage` olayı
  aracılığıyla).
- **Hareketsizlik zaman aşımı** — N ms hareketsizlikten sonra
  otomatik `clearAuth()` çağrısı (`inactivityConfig`).
- **Olaylar** — `auth.on('authenticated' | 'token-refreshed' | 'unauthenticated' | 'error' | 'inactivity', cb)`.

Geçerli belirteci `auth.getToken()` (senkron, `string | undefined`)
ile okuyun ve durumu `auth.isAuthenticated()` ile kontrol edin.
Depolama arka uçları, belirteç taşıma yöntemleri ve çerez modu
dahil tam başvuru için [Kimlik doğrulama](./auth.md) sayfasına
bakın.

## Çoklu arka uç istemcisi {#multi-backend-client}

Uygulama birden fazla Netron sunucusuyla konuştuğunda — örneğin
biri kimlik, biri medya, biri analitik için — her birini bir
`BackendClient` içine sarıp havuzda toplayın:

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

Metin (string) desenleri glob olarak değil önek olarak eşleşir;
daha karmaşık eşleştirmeler için `RegExp` kullanılır. Hiçbir kuralla
eşleşmeyen bir çağrı hata fırlatmak yerine `defaultBackend` arka
ucuna yönlendirilir. `MultiBackendClient` ve `BackendPool` ayrıca
`getQueryScopeRevision()` ve `onQueryScopeChange(listener)`
metotlarını da sunar — yapılandırılmış `AuthenticationClient`
örneklerini `watchAuthScope` aracılığıyla otomatik olarak izler ve
arka uçlar güncellendiğinde veya kaldırıldığında revizyonu artırırlar.
Devam eden çağrıların tamamlanmasına izin verirken adlandırılmış tek
bir arka uca yapılan yeni çağrıları duraklatmak için (hiçbir zaman
başka bir arka uca yeniden yönlendirmeden), yapılandırmasında
`draining: true` ayarlayın veya `client.setBackendDraining(name, true)`
çağrısı yapıp `client.getBackendStatus(name)` (`BackendAdmission`:
`{ draining, inFlight }`) durumunu inceleyin: yeni çağrılar (elde
tutulan servis proxy'leri dahil) anında `503` `SERVICE_UNAVAILABLE`
(`details: { draining: true }`) ile reddedilir ve HTTP kimlik
doğrulama/ağ yeniden denemeleri durdurulur.

### Sağlık kontrolleri {#health-checks}

`enableHealthChecks` (varsayılan olarak kapalı) ve
`healthCheckInterval` (30 sn), havuzun arka uçlarını düzenli olarak
sorgulamasını sağlar. Sağlıksız bir arka uçtan başka birine yönlendirme
yapılmaz — yük devretme haritası (failover map) ve `onUnhealthy`
politikası yoktur; çalışmayan bir arka uca yapılan çağrı diğer tüm
çağrılar gibi başarısız olur.

→ Yönlendirme, arka uç başına kimlik doğrulama ve React provider
için [Çoklu arka uç](./multi-backend.md) sayfasına bakın.

## Hatalar {#errors}

Hata yapıları, kullandığınız aktarım katmanına göre değişir:

- **Varsayılan `HttpClient`** (`createClient({ transport: 'http' })`, `NetronReactClient({ transport: 'http' })` ve HTTP `MultiBackendClient`), sunucu retlerinde `HttpRefusalError` arayüzü olarak tiplendirilmiş (`{ status?, code?, details?, retryAfterMs? }`, yalnızca tip olarak dışa aktarılır — çalışma zamanı sınıfı değildir) düz bir `Error` fırlatır; istemci zaman aşımları ve ağ hataları için ise `code: 'TIMEOUT'` veya `code: 'NETWORK_ERROR'` alanına sahip düz bir `Error` fırlatır. HTTP RPC üzerinden `code` alanı ya metin biçiminde bir HTTP durum kodu (`'404'`, `'401'`) ya da bir iş mantığı `details.errorCode` değeridir.
- **İkili `WebSocketClient`** ile daha alt seviyedeki akıcı (fluent) **`HttpRemotePeer` / `HttpConnection`**, `TitanError` örneklerini (sayısal `ErrorCode` ile) yeniden oluşturur ve `NetworkError` / `TimeoutError` fırlatır.

Kodunuzun hem HTTP hem de WebSocket aktarım katmanlarında çalışması için `@omnitron-dev/netron-browser/middleware` alt yolundaki `errorStatus(e)` yardımcısını kullanın (veya `e instanceof TitanError` ile birlikte `(e as HttpRefusalError).status` kontrolü yapın):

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

→ Tüm kod referansı için [Hata yönetimi](./errors.md) ve [Titan / Hata kataloğu](../../titan/modules/errors-catalog.mdx)
sayfalarına bakın.

## Alt yollar {#subpaths}

| Alt yol | İçerik |
| ------- | ------ |
| `@omnitron-dev/netron-browser` | `AuthenticationClient`, token depolama + aktarım yardımcıları, `ConnectionManager` (havuzlanmış WebSocket yaşam döngüsü/yeniden bağlanma yönetimi için `ConnectionManagerState`, `ManagedConnectionState`, `DEFAULT_CONNECTION_MANAGER_CONFIG`), `LeaderStatus` ve `calculateBackoff` dahil her şey |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `HttpRefusalError`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | Yalnızca `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | Yalnızca `WebSocketClient` |
| `@omnitron-dev/netron-browser/client/backend` | Yalnızca `BackendClient` (yalnızca yapılandırılan aktarım katmanını ilk `connect()`/`invoke()` çağrısında dinamik olarak yükler) |
| `@omnitron-dev/netron-browser/client/multi-backend` | `MultiBackendClient`, `createMultiBackendClient`, `MultiBackendClientEvent` (yalnızca ihtiyaç duyulan aktarım katmanlarını gerektiğinde yükler) |
| `@omnitron-dev/netron-browser/middleware` | Tüm yerleşik ara katmanlar (middleware) |
| `@omnitron-dev/netron-browser/packet` | İletim formatı (wire-format) yardımcıları (nadiren doğrudan kullanılır) |
| `@omnitron-dev/netron-browser/errors` | `TitanError` hiyerarşi yansıması |
| `@omnitron-dev/netron-browser/utils` | URL ayrıştırma, başlık normalleştirme, `LRUCache`, `calculateBackoff(attempt, baseDelay?, maxDelay?)` |
| `@omnitron-dev/netron-browser/types` | Tüm genel tipler (`BackendAdmission` dahil) |

`/core`, `/core-tasks`, `/transport` veya `/routing` alt yolu yoktur; bu
satırlar pakette bulunmayan bir düzeni tanımlıyordu ve bunlardan herhangi birini
kullanan bir içe aktarma çözümlenemez. Bu isimlerle kastedilen öğeler kök dizinde
veya `/client` altındadır. `AuthenticationClient` da benzer şekilde `/auth` alt
yolunda değil, kök dizindedir.

## Performans özellikleri {#performance-characteristics}

| İşlem | Maliyet |
| ----- | ------- |
| LAN üzerinden HTTP RPC | 0.5–2 ms |
| Bağlantı sonrası WebSocket RPC | 0.1–0.5 ms |
| Sıfırdan WS yeniden bağlantısı | 100 ms – 1 sn (backoff süresine bağlı) |
| Önbellekli çağrı (LRU isabeti) | ~0.01 ms (ağ yok) |
| Çağrı başına ara katman ek yükü | Kayıtlı ara katman başına ~0.05 ms |
| Proxy erişimi | Özellik okuması başına ~0.01 ms |

Paket boyutu (bundle): kök içe aktarma için gzip ile sıkıştırılmış ~20–30 kB. Alt yol içe aktarmaları
yalnızca kullandığınız aktarım katmanını içerebilir (yalnızca HTTP: ~12 kB).

## Örnekler {#examples}

`packages/netron-browser/examples/readable-stream-example.ts` dosyası,
ikili WebSocket `ReadableStream` tüketimini gösterir; HTTP, kimlik doğrulama ve yönlendirme
örnekleri için [Aktarım katmanları](./transports.md),
[Kimlik doğrulama](./auth.md), [Çoklu arka uç](./multi-backend.md) ve
[Ara katmanlar](./middleware.md) sayfalarına bakın.

## En iyi uygulamalar {#best-practices}

- **Ham `invoke` yerine servis proxy'lerini kullanın.** Tipler uçtan uca korunur;
  yeniden düzenlemeler (refactor) güvenli kalır.
- **Her arka uç için tek istemci.** Her render sırasında yeniden oluşturmayın —
  istemciyi uzun ömürlü bir tekil nesne (singleton) olarak ele alın.
- **`AuthenticationClient` bağlantısını bir kez kurun.** Sekmeler arası eşitleme,
  durumun `storage` olayı üzerinden paylaşılması için tek bir örnek gerektirir.
- **Yazmaları değil, eş etkisiz (idempotent) okumaları önbelleğe alın.** Değişiklik
  işlemleri (mutation) önbelleğe almak yerine etikete göre geçersiz kılmalıdır.
- **Yeniden denemeden önce devre kesici (circuit breaker).** `circuitBreaker` ile
  yapılandırılmış bir `RetryManager`, her denemeden önce devre kesiciyi kontrol eder;
  böylece devreye girmiş bir kesici, yeniden deneme döngüsünün yanıt vermeyen bir
  arka ucu sürekli zorlamasını engeller.
- **`timeout` değerini açıkça ayarlayın.** `HttpClient`, `timeout` değerini
  varsayılan olarak `30_000` ms ayarlar ve aktarım retlerinde düz bir `Error`
  (`code: 'TIMEOUT'`) veya `HttpRefusalError` ile reddeder (`WebSocketClient`
  ve `HttpRemotePeer`, `TitanError` / `TimeoutError` yeniden oluşturur);
  öngörülebilir bir istemci deneyimi için zaman aşımlarını uç nokta bazında ayarlayın.
- **Sınırlı yeniden bağlanma.** `maxReconnectAttempts`, kalıcı bir kesintiden
  sonra sekmelerin sonsuza kadar bağlanmaya çalışmasını engeller.

## Kaçınılması gereken yaklaşımlar {#anti-patterns}

- **Token'ları hem çerezlerde hem de localStorage'da saklamak.** Birini seçin.
  Çapraz site bağlamları HttpOnly çerezlerle; aynı site uygulamaları ise
  localStorage + `AuthenticationClient` ile daha iyi çalışır.
- **Her çağrıda yeni istemci oluşturmak.** Önbelleklemeden yararlanmayı engeller,
  WS bağlantı yenileme sürecini kesintiye uğratır ve bağlantı kaynaklarını boşa harcar.
- **`Error` hatasını genel olarak yakalamak.** Tiplendirilmiş kodların veya HTTP
  durumlarının kaybedilmesi aksiyon alınabilir hataları gizler; `instanceof TitanError`
  (ve `HttpClient` doğrudan çağrıldığında `errorStatus(e)` / `HttpRefusalError`)
  kontrolü yapın.
- **`HttpClient` `retry` seçeneğini akıcı `.retry(...)` ile üst üste eklemek.**
  Çift yeniden deneme hata yükünü büyütür; tek bir katman seçin.
- **`maxReconnectAttempts: Infinity`.** Gerçekten yanıt vermeyen bir sunucu,
  her sekmeden sonsuza kadar açık bağlantı tutar.

## Ayrıca bkz. {#see-also}

- [netron-react](./react.md) — Bu istemci üzerine kurulu React kancaları (hooks)
- [Titan / Netron](../../titan/netron.md) — Sunucu tarafı
- [Titan / Hata kataloğu](../../titan/modules/errors-catalog.mdx) — Tiplendirilmiş hatalar
- [Prism](../prism/index.md) — Bu istemciyle eşleşen UI bileşenleri

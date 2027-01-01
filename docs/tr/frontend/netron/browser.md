---
sidebar_position: 3
id: "tr/frontend/netron/browser"
slug: "/tr/docs/frontend/netron/browser"
title: "netron-browser İstemcisi"
description: "Tarayıcı için optimize edilmiş Netron RPC istemcisi — HTTP / WebSocket / çoklu arka uç."
locale: "tr"
canonicalId: "frontend/netron/browser"
canonicalSha256: "793f21b5d952d238"
---

# netron-browser {#netron-browser}

`@omnitron-dev/netron-browser`, Titan servisleri için **çatıdan bağımsız (framework-agnostic) bir tarayıcı RPC istemcisidir**. Çift aktarım katmanı (HTTP + WebSocket), tip güvenli servis proxy'leri, ara katman (middleware) hattı (kimlik doğrulama / günlükleme / zamanlama / hata dönüştürme / CSRF), önbellekleme / yeniden deneme / devre kesici için isteğe bağlı akıcı (fluent) HTTP arayüzü, sekmeler arası senkronizasyona sahip `AuthenticationClient` ve birden fazla Netron sunucusuyla iletişim kurarken kullanabileceğiniz çoklu arka uç havuzu sunar.

> **Herhangi bir frontend ile çalışır.** Vanilla JS, Vue, Svelte, Solid,
> Angular, Lit, React, Web Workers, Electron renderer'ları —
> ES modülünü `import` edebileceğiniz her yerde kullanılabilir. React'e bağımlı değildir.
> React'e özgü hook'lar / sağlayıcılar / önbellek entegrasyonu için
> bu paketin üzerine eklenen **isteğe bağlı** bir katman olan [netron-react](./react.md)
> sayfasına bakın.
>
> **Sunucu tarafı** Titan içinde `@omnitron-dev/titan/netron` adresinde yer alır
> (dört aktarım katmanının tamamıyla). Bu istemciyi söz konusu sunucuyla eşleştirin.

`packages/netron-browser/src/` kaynak koduna göre doğrulanmıştır.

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

> Önbellekleme, gelişmiş yeniden deneme ve devre kesici mekanizmaları
> çağrı hattının (invocation pipeline) içinde **değildir** — bunlar
> `peer.queryFluentInterface(...)` üzerinden erişilen isteğe bağlı
> [akıcı HTTP arayüzünde](#fluent-http-interface--caching-retry-circuit-breaking)
> yer alır.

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

## Aktarım katmanları {#transports}

`createClient` varsayılan olarak HTTP seçer. İkili (binary) bir Netron
dinleyicisi için `'websocket'` seçin. Her iki durumda da mutlak bir temel URL (base URL) sağlayın.

```typescript
const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  http: { retry: true, maxRetries: 3 },
});

await client.connect();
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

Doğrudan HTTP istemcisi, bir ağ hatasını yalnızca istemcide yeniden deneme
etkinleştirilmişse ve ilgili çağrı `idempotent: true` olarak bildirilmişse yeniden dener.
İptal ve son tarih (deadline) süresinin dolması çağrıyı sonlandırır. Sunucu HTTP `429` veya `503` ile
yanıt verdiğinde `HttpClient`, korelasyonsuz ağ geçidi retlerini (`id`/`data`/`result` içermeyen
`{ success: false, error: { code, message, details? } }`) kabul eder, sayısal veya
RFC-UTC tarih formatındaki `Retry-After` üstbilgilerini ayrıştırır ve fırlatılan
`HttpRefusalError` hatasına `retryAfterMs?: number` alanını ekler (`Retry-After` yoksa
veya hatalı biçimlendirilmişse atanmaz); karma RPC zarfları (örneğin `id`, `success`, `data`
veya `result` ile birleştirilmiş Titan düz `error: true` yapısı) `InvalidResponseError` ile
reddedilir. Hem `HttpClient` hem de `WebSocketClient`, `PRE_REQUEST` öncesinde geçerli
`AuthenticationClient` oturum revizyonunu yakalar ve iletimden önce oturum değişirse
`DOMException('Session changed', 'AbortError')` ile işlemi iptal eder. WebSocket yeniden
bağlantısı yeni bir bağlantı açar; kapanan sokette hâlâ beklemekte olan çağrılar reddedilir.

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

İletim biçimi, el sıkışma (handshake), yeniden bağlantı olayları ve yeniden deneme politikaları için
[Aktarım katmanları](./transports.md) sayfasına bakın. Çağrı başına önbellekleme ve tekilleştirme
(deduplication) için [akıcı HTTP arayüzüne](#fluent-http-interface--caching-retry-circuit-breaking) göz atın.

## Servis proxy'leri — tipli RPC {#service-proxies--typed-rpc}

```typescript
interface UserService {
  findById(id: string):                    Promise<User>;
  list(filter: UserFilter):                Promise<User[]>;
  create(input: CreateUser):               Promise<User>;
  subscribe(filter: UserFilter):           AsyncIterable<UserEvent>;
}

const users = client.service<UserService>('users');

await users.findById('u_42');           // Promise<User>
await users.create({ email: '...' });   // Promise<User>

for await (const evt of users.subscribe({ tier: 'pro' })) {
  console.log(evt);                       // streamed over WS
}
```

Proxy, her özellik erişimini adlandırılmış servise yönelik bir RPC çağrısına
dönüştüren bir `Proxy` nesnesidir. Kod üretimi gerekmez —
paylaşılan `.d.ts` dosyanız yeterlidir.

Sunucu ve istemci arasında string servis adlarını ve jenerikleri tekrarlamamak için
`@omnitron-dev/netron-protocol` paketinden paylaşılan `ServiceDescriptor.of<T>(name, version?)`
tanımlayıcısını doğrudan `client.service(desc)` veya `client.invoke(desc, method, args)` metoduna iletebilirsiniz:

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
// desc.methods, desc.subscriptions, desc.types, ...
```

Çalışma zamanında bir servisi inceleyen genel amaçlı kullanıcı arayüzleri oluşturmak için kullanışlıdır.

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

Her ara katmanın bir `priority` değeri vardır — daha düşük değer, kendi aşaması içinde daha önce çalışır.

### Yerleşik ara katmanlar {#built-in-middleware}

Tüm yerleşik ara katmanlar **fabrika fonksiyonlarıdır** (`create*`):

| Ara katman | Aşama | Amaç |
| ---------- | ----- | ---- |
| `createAuthMiddleware` | pre | Bir token sağlayıcıdan `Authorization: Bearer ...` üstbilgisini ekle |
| `createLoggingMiddleware` | pre + post + error | Yapılandırılmış istek/yanıt günlükleme |
| `createTimingMiddleware` | pre + post | Çağrı başına süre metrikleri |
| `createErrorTransformMiddleware` | error | Aktarım hatalarını tutarlı bir biçime dönüştür |
| `createCsrfMiddleware` | pre | CSRF double-submit üstbilgisini ekle (çerez modu) |

> Yeniden deneme, önbellek veya devre kesici ara katmanı **yoktur**.
> Yeniden deneme bir `HttpClient` seçeneğidir; önbellekleme ve devre kesici
> mekanizmaları [akıcı HTTP arayüzünde](#fluent-http-interface--caching-retry-circuit-breaking)
> yer alır. Bkz. [Ara katman → Ara katman olmayanlar](./middleware.md#not-middleware).

> `createClient(...)` çağrısı `.use()` metodunu dışa **açmayan** `NetronClient` döndürür.
> Ara katmanları doğrudan `HttpClient` veya `WebSocketClient` üzerinde kaydedin.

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

Bir ara katman sade bir `(ctx, next) => Promise<void>` fonksiyonudur;
bunu `http.use(fn, config?, stage?)` (veya `ws.use(...)`) ile kaydedebilirsiniz:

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

Tam bağlam yapısı, aşamalar ve kayıt kuralları için [Ara katman](./middleware.md)
sayfasına bakın.

## Akıcı HTTP arayüzü — önbellekleme, yeniden deneme, devre kesici {#fluent-http-interface--caching-retry-circuit-breaking}

HTTP aktarımı çağrılarında, ara katman hattına dokunmadan çağrı başına
önbellekleme, yeniden deneme, tekilleştirme, zaman aşımı ve daha fazlasını ekleyen
**akıcı arayüzü (fluent interface)** kullanabilirsiniz. Bu arayüze HTTP eşinin (peer)
`queryFluentInterface<T>(...)` metodu üzerinden erişilir (yalnızca HTTP aktarımı
içindir; WebSocket üzerinden kullanılamaz):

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

Her zincirlenebilir metot (`.cache()`, `.retry()`, `.timeout()`,
`.priority()`, `.dedupe()`, `.transform()`, `.fallback()`, …)
yapılandırılabilir bir proxy döndürür; çalıştırmak için metoda `.api` üzerinden erişin
(veya doğrudan proxy üzerinde çağırın). Yapılandırma yalnızca o çağrı için geçerlidir.

> Akıcı arayüz temel bileşenleri (`FluentInterface`, `HttpCacheManager`,
> `RetryManager`, `QueryBuilder`, `CircuitBreakerOptions`,
> `CacheOptions`, `RetryOptions`) paket kökünden yeniden dışa aktarılır ve
> `@omnitron-dev/netron-http-core` ile paylaşılır.

### Önbellekleme {#caching}

Önbellekleme bir ara katman tarafından değil, akıcı arayüzün `HttpCacheManager`
sınıfı tarafından sağlanır. Bunu çağrı başına `.cache(...)` ile yapılandırın:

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

Oluşturduğu her akıcı arayüzün aynı önbelleği ve istatistikleri kullanması ve ayrıca
**etikete (tag)** göre geçersiz kılma yapabilmeniz için eşe (peer) paylaşılan bir
`HttpCacheManager` bağlanabilir (`invalidate()` metodunun dizi biçimi anahtarları değil
etiketleri eşleştirir):

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **Not:** `createClient` işlevinin `http.caching` / `http.cacheTTL`
> seçenekleri şu anda etkisizdir — temel `HttpClient` önbellekleme yapmaz.
> Yanıt önbelleklemesi için akıcı arayüzü (veya `netron-react` sorgu önbelleğini —
> bkz. [Önbellekleme](./caching.md)) kullanın.

`LRUCache` (`@omnitron-dev/netron-browser/utils` içinden),
genel amaçlı sınırlı bir önbellek yardımcı aracıdır — bir istek önbellek
ara katmanı değildir.

### Yeniden deneme ve devre kesici {#retry--circuit-breaking}

Akıcı `.retry(...)` metodu bir `RetryOptions` alır (varsayılan `shouldRetry`,
HTTP `429` yanı sıra `408`, `5xx`, sıfırlamalar ve zaman aşımları için `idempotent: true`
gerektirir; yalnızca `ECONNREFUSED`/`ENOTFOUND` gibi bağlantı öncesi hatalar
`idempotent: true` olmadan yeniden denenir ve `TitanError.responseStatus`, çözümlenen
kodlara göre önceliklidir). `RetryManager`, sunucunun `retryAfterMs` /
`details.retryAfter` pencerelerine uyar (gerekli bekleme süresi `maxDelay` veya
`2_147_483_647` ms değerini aşarsa hemen başarısız olur), devre kesici için tek bir
yarı açık (half-open) yoklama içeren kayan zaman damgası penceresi kullanır ve dinleyici
hatalarının kesinleşmiş bir çağrıyı asla yeniden oynatmaması için gözlemci istisnalarını izole eder:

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

Devre kesici açıkken çağrılar, soğuma süresi (cooldown) dolana kadar `TitanError`
(`code: ErrorCode.SERVICE_UNAVAILABLE`, ileti `"Circuit breaker is open"`) ile
hızla başarısız olur; soğuma süresinden sonra bir yoklama (probe) çalışır ve
başarılı olursa devre kesiciyi kapatır. `CircuitOpenError` diye bir sınıf yoktur —
`e.code === ErrorCode.SERVICE_UNAVAILABLE` kontrolünü yapın.

## Kimlik doğrulama {#authentication}

Gerçek sınıf **`AuthenticationClient`**'tır (`@omnitron-dev/netron-browser` içinden) —
`AuthManager` diye bir sınıf yoktur. Bir örnek oluşturun, bunu aktarım istemcisine
bağlayın ve ardından `setAuth()` / `clearAuth()` / `logout()` ile yönetin:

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
- **Otomatik yenileme ve oturum izolasyonu** — `refreshConfig` aracılığıyla
  süre dolmadan önce yenileme zamanlar; `refreshToken()` çağrıları yenileme
  token'ı başına birleştirir ve oturum değiştiğinde (`getSessionRevision()`)
  geçersiz kalan yenilemeleri iptal eder.
- **Kapsam izleme** — `watchAuthScope(auth, onChange)` etkin kimlik veya
  yetkiler değiştiğinde önbellek sahiplerini bilgilendirir ve aynı kapsamdaki
  rutin yenilemeleri yok sayar.
- **Sekmeler arası senkronizasyon** — bir sekmedeki oturum açma / oturum kapatma
  işlemi (`storage` olayı aracılığıyla) açık olan tüm sekmelere yayılır.
- **Etkinlik dışı kalma zaman aşımı** — N ms boyunca etkinlik olmadığında
  otomatik olarak `clearAuth()` çağırır (`inactivityConfig`).
- **Olaylar** — `auth.on('authenticated' | 'token-refreshed' |
  'unauthenticated' | 'error' | 'inactivity', cb)`.

Geçerli token'ı `auth.getToken()` (senkron, `string | undefined`) ile okuyun ve
durumu `auth.isAuthenticated()` ile kontrol edin. Tam başvuru kılavuzu — depolama
arka uçları, token aktarımları, çerez modu — için [Kimlik Doğrulama](./auth.md)
sayfasına bakın.

## Çoklu arka uç istemcisi {#multi-backend-client}

Uygulama birden fazla Netron sunucusuyla iletişim kurduğunda — örneğin biri
kimlik, biri medya, biri analitik için — her birini bir `BackendClient` içine
sarın ve havuzda toplayın:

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

Bir string deseni glob olarak değil, ön ek (prefix) olarak eşleşir; daha fazlası
için bir `RegExp` kullanabilirsiniz. Hiçbir kuralla eşleşmeyen bir çağrı hata
fırlatmak yerine `defaultBackend` üzerine yönlendirilir. `MultiBackendClient` ve
`BackendPool` ayrıca `getQueryScopeRevision()` ve `onQueryScopeChange(listener)`
metotlarını da sunar — bunlar yapılandırılmış `AuthenticationClient` örneklerini
`watchAuthScope` üzerinden otomatik olarak izler ve arka uçlar güncellendiğinde
veya kaldırıldığında revizyonu artırır. Adlandırılmış bir arka uca yapılan yeni
çağrıları duraklatırken devam eden çağrıların tamamlanmasına izin vermek için
(hiçbir zaman başka bir arka uca yeniden yönlendirmeden), yapılandırmasında
`draining: true` ayarlayın veya `client.setBackendDraining(name, true)` çağrısı
yapın ve `client.getBackendStatus(name)` (`BackendAdmission`: `{ draining, inFlight }`)
ile durumu inceleyin: yeni çağrılar (tutulan servis proxy'leri dahil) hemen `503`
`SERVICE_UNAVAILABLE` (`details: { draining: true }`) ile reddedilir ve HTTP kimlik
doğrulama/ağ yeniden denemelerini durdurur.

### Sağlık kontrolleri {#health-checks}

`enableHealthChecks` (varsayılan olarak kapalı) ve `healthCheckInterval`
(30 sn), havuzun arka uçlarını periyodik olarak yoklamasını sağlar. Sağlıksız bir
arka uçtan uzağa yeniden yönlendirme yapılmaz — bir yük devretme (failover)
haritası ve `onUnhealthy` politikası yoktur; çalışmayan bir arka uca yapılan çağrı
diğer herhangi bir çağrı gibi başarısız olur.

→ Yönlendirme, arka uç başına kimlik doğrulama ve React sağlayıcısı için
[Çoklu arka uç](./multi-backend.md) sayfasına bakın.

## Hatalar {#errors}

Sunucu tarafındaki `TitanError` alt sınıfları istemciye aynı sınıf olarak
ulaşır — iletim biçimi yapıcı (constructor) adını ve `code` değerini korur:

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/netron-browser/errors';

try {
  await users.findById('missing');
} catch (e) {
  if (!(e instanceof TitanError)) throw e;

  switch (e.code) {
    case ErrorCode.NOT_FOUND:        return null;
    case ErrorCode.UNAUTHORIZED:     return triggerReauth();
    case ErrorCode.TOO_MANY_REQUESTS: return scheduleRetry(e);
    default:                          throw e;
  }
}
```

→ Tam kod referansı için [Titan / Hatalar kataloğu](../../titan/modules/errors-catalog.mdx)
sayfasına bakın.

## Alt yollar {#subpaths}

| Alt yol | İçerik |
| ------- | -------- |
| `@omnitron-dev/netron-browser` | `AuthenticationClient`, belirteç depolama + aktarım yardımcıları, `ConnectionManager` (havuzlanmış WebSocket yaşam döngüsü ve yeniden bağlanma yönetimi için `ConnectionManagerState`, `ManagedConnectionState`, `DEFAULT_CONNECTION_MANAGER_CONFIG`) ve `calculateBackoff` dahil olmak üzere her şey |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `HttpRefusalError`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | Yalnızca `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | Yalnızca `WebSocketClient` |
| `@omnitron-dev/netron-browser/client/backend` | Yalnızca `BackendClient` (yalnızca yapılandırılan aktarımı ilk `connect()`/`invoke()` çağrısında dinamik olarak yükler) |
| `@omnitron-dev/netron-browser/client/multi-backend` | `MultiBackendClient`, `createMultiBackendClient`, `MultiBackendClientEvent` (yalnızca gereken aktarımları talep üzerine yükler) |
| `@omnitron-dev/netron-browser/middleware` | Tüm yerleşik ara katmanlar |
| `@omnitron-dev/netron-browser/packet` | İletim biçimi yardımcıları (nadiren doğrudan kullanılır) |
| `@omnitron-dev/netron-browser/errors` | `TitanError` hiyerarşisinin yansıması |
| `@omnitron-dev/netron-browser/utils` | URL ayrıştırma, başlık normalleştirme, `LRUCache`, `calculateBackoff(attempt, baseDelay?, maxDelay?)` |
| `@omnitron-dev/netron-browser/types` | Tüm genel tipler (`BackendAdmission`, `LeaderStatus` dahil) |

`/core`, `/core-tasks`, `/transport` veya `/routing` alt yolu yoktur; bu satırlar
paketin sahip olmadığı bir yapıyı tanımlıyordu ve bunlardan herhangi birini izleyen
bir içe aktarma çözümlenemez. Bunların adlandırdığı öğeler kök dizinde veya `/client`
altındadır. `AuthenticationClient` da benzer şekilde `/auth` alt yolunda değil, kök
dizindedir.

## Performans özellikleri {#performance-characteristics}

| İşlem | Maliyet |
| --------- | ---- |
| Yerel ağ (LAN) üzerinden HTTP RPC | 0.5–2 ms |
| Bağlantı kurulduktan sonra WebSocket RPC | 0.1–0.5 ms |
| Soğuk başlangıçtan WS yeniden bağlanma | 100 ms – 1 sn (geri çekilme süresine bağlıdır) |
| Önbelleğe alınmış çağrı (LRU isabeti) | ~0.01 ms (ağ trafiği yok) |
| Çağrı başına ara katman ek yükü | Kayıtlı ara katman başına ~0.05 ms |
| Proxy erişimi | Özellik okuma başına ~0.01 ms |

Paket boyutu: Kök içe aktarma için gzip sıkıştırmalı ~20–30 kB. Alt yol içe
aktarmaları yalnızca kullandığınız aktarımı paketleyebilir (yalnızca HTTP: ~12 kB).

## Örnekler {#examples}

Paket, `packages/netron-browser/examples/` altında şu konuları kapsayan
çalıştırılabilir örneklerle birlikte gelir:

- Temel HTTP kullanımı
- WebSocket abonelikleri
- Kimlik doğrulama akışı
- Çoklu arka uç yönlendirmesi
- Özel ara katmanlar

## En iyi uygulamalar {#best-practices}

- **Ham `invoke` yerine servis proxy'lerini kullanın.** Tipler doğrudan aktarılır;
  yeniden düzenlemeler güvenli kalır.
- **Her arka uç için tek bir istemci kullanın.** Her render işleminde yeniden
  oluşturmayın — istemciyi uzun ömürlü bir tekil (singleton) nesne olarak ele alın.
- **`AuthenticationClient` bileşenini bir kez bağlayın.** Sekmeler arası eşitleme,
  durumu `storage` olayı üzerinden paylaşmak için tek bir örnek gerektirir.
- **Yazma işlemlerini değil, idempotent okuma işlemlerini önbelleğe alın.** Değişiklik
  işlemleri önbelleğe alınmamalı, etiket ile geçersiz kılınmalıdır.
- **Yeniden denemeden önce devre kesici kullanın.** `circuitBreaker` ile yapılandırılmış
  bir `RetryManager`, her denemeden önce kesiciyi kontrol eder; böylece devreye girmiş
  bir kesici, yeniden deneme döngüsünün yanıt vermeyen bir arka ucu sürekli
  zorlamasını engeller.
- **`timeout` değerini açıkça ayarlayın.** Tarayıcı fetch varsayılanlarında fiilen
  zaman aşımı yoktur; temiz bir istemci deneyimi için bunu `TimeoutError` olarak
  yüzeye çıkarın.
- **Yeniden bağlanmayı sınırlandırın.** `maxReconnectAttempts`, kalıcı bir kesintiden
  sonra sekmelerin sonsuza kadar bağlanmaya çalışmasını önler.

## Kaçınılması gereken kalıplar {#anti-patterns}

- **Belirteçleri hem çerezlerde hem de localStorage'da saklamak.** İkisinden birini
  seçin. Siteler arası bağlamlar HttpOnly çerezlerle daha iyi çalışır; aynı site
  uygulamaları ise localStorage + `AuthenticationClient` ile daha iyi çalışır.
- **Her çağrı için yeni istemci oluşturmak.** Önbellekten yararlanmayı engeller,
  WebSocket yeniden bağlanma akışını aksatır ve bağlantıları israf eder.
- **`Error` hatasını genel olarak yakalamak.** Tiplendirilmiş `code` bilgisini
  kaybedersiniz; her zaman `instanceof TitanError` kontrolü yapın.
- **`HttpClient` üzerindeki `retry` seçeneğini akıcı `.retry(...)` ile üst üste
  bindirmek.** Çift yeniden deneme, hata yükünü katlayarak artırır; yalnızca bir
  katman seçin.
- **`maxReconnectAttempts: Infinity`.** Gerçekten çökmüş bir sunucu için her
  sekmeden sonsuza dek açık bağlantılar bırakır.

## Ayrıca bakınız {#see-also}

- [netron-react](./react.md) — bu istemci üzerine inşa edilmiş React hook'ları
- [Titan / Netron](../../titan/netron.md) — sunucu tarafı
- [Titan / Hata kataloğu](../../titan/modules/errors-catalog.mdx) — tiplendirilmiş hatalar
- [Prism](../prism/index.md) — bu istemciyle eşleşen kullanıcı arayüzü bileşenleri

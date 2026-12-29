---
sidebar_position: 3
id: "tr/frontend/netron/browser"
slug: "/tr/docs/frontend/netron/browser"
title: "netron-browser Tarayıcı İstemcisi"
description: "Tarayıcı için optimize edilmiş Netron RPC istemcisi — HTTP / WebSocket / çoklu backend."
locale: "tr"
canonicalId: "frontend/netron/browser"
canonicalSha256: "77feb15a449c9a08"
---

# netron-browser İstemcisi {#netron-browser}

`@omnitron-dev/netron-browser`, Titan servisleri için **framework bağımsız tarayıcı RPC istemcisidir**. Çift taşıma katmanı (HTTP + WebSocket), tip güvenli servis proxy'leri, bir middleware hattı (kimlik doğrulama / günlükleme / zamanlama / hata dönüştürme / CSRF), önbellekleme / yeniden deneme / devre kesici için isteğe bağlı akıcı bir HTTP arayüzü, sekmeler arası senkronizasyona sahip bir `AuthenticationClient` ve birden fazla Netron sunucusuyla iletişim kurduğunuzda kullanabileceğiniz çoklu backend havuzu sunar.

> **Herhangi bir frontend ile çalışır.** Vanilla JS, Vue, Svelte, Solid,
> Angular, Lit, React, Web Workers, Electron renderer'ları —
> ES modülü `import` edebildiğiniz her yerde kullanılabilir. React'a bağlı değildir.
> React'a özel hook'lar / sağlayıcılar / önbellek entegrasyonu için bu paketin
> üzerine kurulu **isteğe bağlı** bir katman olan [netron-react](./react.md)
> sayfasına bakın.
>
> **Sunucu tarafı**, Titan içinde `@omnitron-dev/titan/netron` altında yer alır
> (dört taşıma katmanının tamamıyla birlikte). Bu istemciyi söz konusu sunucuyla
> eşleştirin.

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

> Önbellekleme, daha gelişmiş yeniden deneme ve devre kesici mekanizmaları çağrı
> hattında **yer almaz** — bunlar `peer.queryFluentInterface(...)` üzerinden
> erişilen isteğe bağlı [akıcı HTTP
> arayüzünde](#fluent-http-interface--caching-retry-circuit-breaking) bulunur.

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

`createClient` varsayılan olarak HTTP'yi seçer. İkili (binary) bir Netron
dinleyicisi için `'websocket'` seçeneğini tercih edin. Her iki durumda da mutlak
bir temel URL sağlayın.

```typescript
const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  http: { retry: true, maxRetries: 3 },
});

await client.connect();
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

Doğrudan HTTP istemcisi bir ağ hatasını yalnızca istemcide yeniden denemeler
etkinleştirilmişse ve ilgili çağrı `idempotent: true` bildiriyorsa yeniden dener.
İptal ve son tarih (deadline) süresinin dolması çağrıyı sonlandırır. Sunucu HTTP
`429` veya `503` ile yanıt verdiğinde `HttpClient`, sayısal veya RFC-UTC-date
biçimli `Retry-After` başlıklarını ayrıştırır ve fırlatılan `RefusalError`
nesnesine `retryAfterMs?: number` alanını ekler. Hem `HttpClient` hem de
`WebSocketClient`, `PRE_REQUEST` öncesinde geçerli `AuthenticationClient` oturum
revizyonunu yakalar ve oturum iletimden önce değişirse
`DOMException('Session changed', 'AbortError')` ile işlemi iptal eder. WebSocket
yeniden bağlanması yeni bir bağlantı açar; kapanan soket üzerinde hâlâ bekleyen
çağrılar reddedilir.

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

İletim biçimi (wire format), el sıkışma, yeniden bağlanma olayları ve yeniden
deneme politikaları için [Taşıma Katmanları](./transports.md) sayfasına bakın.
Okuma başına önbellekleme ve tekilleştirme için [akıcı HTTP
arayüzüne](#fluent-http-interface--caching-retry-circuit-breaking) göz atın.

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

Proxy, herhangi bir özellik erişimini adlandırılmış servise yönelik bir RPC
çağrısına dönüştüren bir `Proxy` nesnesidir. Kod üretimi gerekmez — paylaşılan
`.d.ts` dosyanız yeterlidir.

Sunucu ve istemci arasında string servis adlarını ve generic tipleri
tekrarlamaktan kaçınmak için, `@omnitron-dev/netron-protocol` paketinden alınan
paylaşılan `ServiceDescriptor.of<T>(name, version?)` tanımlayıcısını doğrudan
`client.service(desc)` veya `client.invoke(desc, method, args)` çağrılarına
geçirebilirsiniz:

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

Çalışma zamanında bir servisi inceleyen genel amaçlı kullanıcı arayüzleri
oluşturmak için kullanışlıdır.

## Middleware hattı {#middleware-pipeline}

Middleware her çağrının etrafında çalışır. Üç aşaması vardır:

```mermaid
flowchart LR
  In[Invoke] --> Pre[pre-request stage]
  Pre --> Send[send to transport]
  Send --> Post[post-response stage]
  Post --> Out[Return value]
  Send -. throws .-> Err[error stage]
  Err --> Out
```

Her middleware'in bir `priority` değeri vardır — kendi aşaması içinde düşük
değerli olan daha önce çalışır.

### Yerleşik middleware'ler {#built-in-middleware}

Tüm yerleşik middleware'ler **fabrika fonksiyonlarıdır** (`create*`):

| Middleware | Aşama | Amaç |
| ---------- | ----- | ---- |
| `createAuthMiddleware` | pre | Bir belirteç sağlayıcıdan `Authorization: Bearer ...` başlığı ekler |
| `createLoggingMiddleware` | pre + post + error | Yapılandırılmış istek/yanıt günlüklemesi |
| `createTimingMiddleware` | pre + post | Çağrı başına süre metrikleri |
| `createErrorTransformMiddleware` | error | Taşıma hatalarını tutarlı bir biçime normalleştirir |
| `createCsrfMiddleware` | pre | CSRF çift gönderim (double-submit) başlığını ekler (çerez modu) |

> Yeniden deneme, önbellek veya devre kesici middleware'i **yoktur**.
> Yeniden deneme bir `HttpClient` seçeneğidir; önbellekleme ve devre kesici ise
> [akıcı HTTP arayüzünde](#fluent-http-interface--caching-retry-circuit-breaking)
> yer alır. Bkz. [Middleware → Middleware olmayanlar](./middleware.md#not-middleware).

> `createClient(...)` işlevi `.use()` yöntemini sunmayan `NetronClient` döndürür.
> Middleware'i doğrudan `HttpClient` veya `WebSocketClient` üzerine kaydedin.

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

Bir middleware basit bir `(ctx, next) => Promise<void>` fonksiyonudur;
`http.use(fn, config?, stage?)` (veya `ws.use(...)`) ile kaydedilir:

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

Bağlam (context) yapısı, aşamalar ve kayıt kurallarının tamamı için
[Middleware](./middleware.md) sayfasına bakın.

## Akıcı HTTP arayüzü — önbellekleme, yeniden deneme, devre kesici {#fluent-http-interface--caching-retry-circuit-breaking}

HTTP taşıma çağrıları için, middleware hattına dokunmadan çağrı başına
önbellekleme, yeniden deneme, tekilleştirme, zaman aşımı ve daha fazlasını
ekleyen **akıcı arayüzü (fluent interface)** tercih edebilirsiniz. Buna HTTP
eşinin (peer) `queryFluentInterface<T>(...)` yöntemiyle erişilir (yalnızca HTTP
taşımacılığı içindir; WebSocket üzerinden kullanılamaz):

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

Zincirlenebilir her yöntem (`.cache()`, `.retry()`, `.timeout()`, `.priority()`,
`.dedupe()`, `.transform()`, `.fallback()`, …) yapılandırılabilir bir proxy
döndürür; çalıştırmak için yönteme `.api` üzerinden erişin (veya doğrudan proxy
üzerinde çağırın). Yapılandırma yalnızca o çağrı için geçerlidir.

> Akıcı yapı taşları (`FluentInterface`, `HttpCacheManager`, `RetryManager`,
> `QueryBuilder`, `CircuitBreakerOptions`, `CacheOptions`, `RetryOptions`)
> paketin kökünden yeniden dışa aktarılır ve `@omnitron-dev/netron-http-core`
> ile paylaşılır.

### Önbellekleme {#caching}

Önbellekleme bir middleware tarafından değil, akıcı arayüzün `HttpCacheManager`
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

Oluşturduğu her akıcı arayüzün aynı önbellek ve istatistikleri kullanması ve
**etikete (tag)** göre geçersiz kılma yapabilmeniz için eşe (peer) paylaşılan
bir `HttpCacheManager` bağlanabilir (`invalidate()` yönteminin dizi biçimi
anahtarları değil, etiketleri eşleştirir):

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **Not:** `createClient`'ın `http.caching` / `http.cacheTTL` seçenekleri şu
> anda etkisizdir — temel `HttpClient` önbellekleme yapmaz. Yanıt önbellekleme
> için akıcı arayüzü (veya netron-react'ın sorgu önbelleğini — bkz.
> [Önbellekleme](./caching.md)) kullanın.

`LRUCache` (`@omnitron-dev/netron-browser/utils` içinde), genel amaçlı sınırlı
bir önbellek yardımcı aracıdır — bir istek önbellekleme middleware'i değildir.

### Yeniden deneme ve devre kesici {#retry--circuit-breaking}

Akıcı `.retry(...)` yöntemi bir `RetryOptions` alır (varsayılan `shouldRetry`,
`408`, `5xx`, sıfırlamalar ve zaman aşımlarının yanı sıra HTTP `429` için de
`idempotent: true` gerektirir; yalnızca `ECONNREFUSED`/`ENOTFOUND` gibi bağlantı
öncesi hatalar `idempotent: true` olmadan yeniden denenir ve
`TitanError.responseStatus`, çözümlenen kodlara göre önceliklidir).
`RetryManager`, sunucu kaynaklı `retryAfterMs` / `details.retryAfter`
pencerelerine uyar (gereken bekleme süresi `maxDelay` veya `2_147_483_647` ms'yi
aşarsa hemen başarısız olur), devre kesici için tek bir yarı açık (half-open)
yoklama ile kayan zaman damgası penceresi kullanır ve dinleyici hatalarının
tamamlanmış bir çağrıyı asla yeniden oynatmaması için gözlemci istisnalarını
yalıtır:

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

Devre kesici açıkken, soğuma süresi (cooldown) dolana kadar çağrılar
`TitanError` (`code: ErrorCode.SERVICE_UNAVAILABLE`, mesaj
`"Circuit breaker is open"`) ile hızlıca başarısız olur; soğuma süresinin
ardından bir yoklama çalışır ve başarı durumunda devre kesici kapanır. Ayrı bir
`CircuitOpenError` sınıfı yoktur — `e.code === ErrorCode.SERVICE_UNAVAILABLE`
koşulunu kontrol edin.

## Kimlik doğrulama {#authentication}

Gerçek sınıf **`AuthenticationClient`**'tır (`@omnitron-dev/netron-browser`
içinden) — `AuthManager` diye bir sınıf yoktur. Bir örnek oluşturun, taşıma
istemcisine bağlayın, ardından `setAuth()` / `clearAuth()` / `logout()` ile
yönetin:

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

- **Belirteç depolama** — `LocalTokenStorage` / `SessionTokenStorage` /
  `MemoryTokenStorage` (varsayılan) / `NoopTokenStorage` (çerez modu).
- **Otomatik yenileme ve oturum yalıtımı** — `refreshConfig` aracılığıyla süre
  dolmadan önce yenileme zamanlar; `refreshToken()` her yenileme belirteci için
  çağrıları birleştirir ve oturum değiştiğinde (`getSessionRevision()`) hükmünü
  yitiren yenilemeleri iptal eder.
- **Kapsam izleme** — `watchAuthScope(auth, onChange)` etkin kimlik veya yetkiler
  değiştiğinde önbellek sahiplerini bilgilendirir, aynı kapsamdaki rutin
  yenilemeleri ise yoksayar.
- **Sekmeler arası senkronizasyon** — bir sekmede oturum açma / kapatma işlemi
  açık tüm sekmelere yayılır (`storage` olayı aracılığıyla).
- **Hareketsizlik zaman aşımı** — N ms boyunca etkinlik olmadığında otomatik
  `clearAuth()` uygular (`inactivityConfig`).
- **Olaylar** — `auth.on('authenticated' | 'token-refreshed' | 'unauthenticated' | 'error' | 'inactivity', cb)`.

Geçerli belirteci `auth.getToken()` ile (senkron, `string | undefined`) okuyun
ve durumu `auth.isAuthenticated()` ile kontrol edin. Tam referans için —
depolama arka uçları, belirteç taşıyıcıları, çerez modu — [Kimlik
Doğrulama](./auth.md) sayfasına bakın.

## Çoklu backend istemcisi {#multi-backend-client}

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

String bir desen glob olarak değil, önek (prefix) bazında eşleşir; daha
kapsamlı eşleştirmeler için `RegExp` kullanılır. Hiçbir kuralla eşleşmeyen bir
çağrı hata fırlatmak yerine `defaultBackend`'e gider. `MultiBackendClient` ve
`BackendPool` ayrıca `getQueryScopeRevision()` ve
`onQueryScopeChange(listener)` yöntemlerini sunar — yapılandırılmış
`AuthenticationClient` örneklerini `watchAuthScope` aracılığıyla otomatik olarak
izler ve backend'ler güncellendiğinde veya kaldırıldığında revizyonu artırırlar.

### Sağlık kontrolleri {#health-checks}

`enableHealthChecks` (varsayılan olarak kapalıdır) ve `healthCheckInterval`
(30s) havuzun kendi backend'lerini yoklamasını sağlar. Sağlıksız bir
backend'den trafiği başka yere yönlendiren bir mekanizma yoktur — yük devretme
(failover) haritası veya `onUnhealthy` politikası bulunmaz; kapalı olan bir
backend'e yapılan çağrı diğer tüm çağrılar gibi başarısız olur.

→ Yönlendirme, backend başına kimlik doğrulama ve React sağlayıcısı için [Çoklu
Backend](./multi-backend.md) sayfasına bakın.

## Hatalar {#errors}

Sunucu tarafındaki `TitanError` alt sınıfları istemciye aynı sınıf olarak ulaşır
— iletim biçimi kurucu (constructor) adını ve `code` değerini korur:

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

→ Tam kod referansı için [Titan / Hata
kataloğu](../../titan/modules/errors-catalog.mdx) belgesine bakın.

## Alt yollar {#subpaths}

| Alt yol | İçerik |
| ------- | ------ |
| `@omnitron-dev/netron-browser` | `AuthenticationClient`, belirteç depolama + taşıma yardımcıları, `ConnectionManager` (havuzlanmış WebSocket yaşam döngüsü/yeniden bağlanma yönetimi için `ConnectionManagerState`, `ManagedConnectionState`, `DEFAULT_CONNECTION_MANAGER_CONFIG`) ve `calculateBackoff` dahil her şey |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | Yalnızca `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | Yalnızca `WebSocketClient` |
| `@omnitron-dev/netron-browser/client/backend` | Yalnızca `BackendClient` (yalnızca yapılandırılan taşıma katmanını ilk `connect()`/`invoke()` çağrısında dinamik olarak yükler) |
| `@omnitron-dev/netron-browser/client/multi-backend` | `MultiBackendClient`, `createMultiBackendClient`, `MultiBackendClientEvent` (yalnızca ihtiyaç duyulan taşıma katmanlarını isteğe bağlı yükler) |
| `@omnitron-dev/netron-browser/middleware` | Tüm yerleşik middleware'ler |
| `@omnitron-dev/netron-browser/packet` | İletim biçimi yardımcıları (doğrudan nadiren kullanılır) |
| `@omnitron-dev/netron-browser/errors` | `TitanError` hiyerarşisi yansıması |
| `@omnitron-dev/netron-browser/utils` | URL ayrıştırma, başlık normalleştirme, `LRUCache`, `calculateBackoff(attempt, baseDelay?, maxDelay?)` |
| `@omnitron-dev/netron-browser/types` | Tüm genel tipler |

`/core`, `/core-tasks`, `/transport` veya `/routing` şeklinde bir alt yol yoktur
— bu satırlar paketin sahip olmadığı bir yerleşimi tarif ediyordu ve bunlardan
herhangi birini izleyen bir içe aktarma çözümlenemez. Bunların adlandırdığı
öğeler kök dizinde veya `/client` altındadır. `AuthenticationClient` da aynı
şekilde `/auth` alt yolunda değil, kök dizindedir.

## Performans özellikleri {#performance-characteristics}

| İşlem | Maliyet |
| ----- | ------- |
| LAN üzerinden HTTP RPC | 0.5–2 ms |
| Bağlantı sonrası WebSocket RPC | 0.1–0.5 ms |
| Soğuk başlangıçtan WS yeniden bağlantısı | 100 ms – 1 sn (geri çekilme süresine bağlı) |
| Önbelleğe alınmış çağrı (LRU isabeti) | ~0.01 ms (ağ trafiği yok) |
| Çağrı başına ara katman ek yükü | Kayıtlı ara katman başına ~0.05 ms |
| Proxy erişimi | Özellik okuması başına ~0.01 ms |

Paket boyutu: Kök içe aktarma için gzip ile sıkıştırılmış ~20–30 kB. Alt yol
(subpath) içe aktarmaları yalnızca kullandığınız aktarım katmanını
gönderebilir (yalnızca HTTP: ~12 kB).

## Örnekler {#examples}

Paket, `packages/netron-browser/examples/` dizininde şu konuları kapsayan
çalıştırılabilir örneklerle birlikte gelir:

- Temel HTTP kullanımı
- WebSocket abonelikleri
- Kimlik doğrulama akışı
- Çoklu arka uç (backend) yönlendirmesi
- Özel ara katman (middleware)

## En iyi uygulamalar {#best-practices}

- **Ham `invoke` yerine servis proxy'lerini kullanın.** Türler kesintisiz
  aktarılır; yeniden düzenlemeler (refactor) güvenli kalır.
- **Arka uç başına tek istemci.** Her render işleminde yeniden oluşturmayın;
  istemciyi uzun ömürlü bir tekil nesne (singleton) olarak ele alın.
- **`AuthenticationClient` örneğini bir kez bağlayın.** Sekmeler arası
  eşitleme, `storage` olayı üzerinden durum paylaşımı için tek bir örnek
  gerektirir.
- **Yazma işlemlerini değil, eşgüçlü (idempotent) okuma işlemlerini önbelleğe
  alın.** Değişiklik işlemleri önbelleğe almak yerine etikete göre geçersiz
  kılma (invalidate) yapmalıdır.
- **Yeniden denemeden önce devre kesici (circuit breaker).** `circuitBreaker`
  ile yapılandırılmış bir `RetryManager`, her denemeden önce devre kesiciyi
  kontrol eder; böylece tetiklenmiş bir devre kesici, yeniden deneme
  döngüsünün yanıt vermeyen bir arka uca yüklenmesini önler.
- **`timeout` değerini açıkça ayarlayın.** Tarayıcıların varsayılan fetch
  davranışı fiilen zaman aşımı içermez; temiz bir istemci kullanıcı deneyimi
  için bunu `TimeoutError` olarak yüzeye çıkarın.
- **Yeniden bağlantıyı sınırlandırın.** `maxReconnectAttempts`, kalıcı bir
  kesintiden sonra sekmelerin sonsuza dek bağlanmaya çalışmasını engeller.

## Kaçınılması gereken yaklaşımlar {#anti-patterns}

- **Belirteçleri (token) hem çerezlerde hem de localStorage'da saklamak.**
  Birini seçin. Siteler arası (cross-site) bağlamlar HttpOnly çerezlerle,
  aynı site (same-site) uygulamaları ise localStorage + `AuthenticationClient`
  ile daha iyi çalışır.
- **Her çağrıda yeni istemci oluşturmak.** Önbelleklemeyi işlevsiz kılar,
  WS yeniden bağlantı sürecini sekteye uğratır ve bağlantı kaynaklarını
  gereksiz tüketir.
- **`Error` türünü genel olarak yakalamak.** Türü tanımlı `code` alanını
  kaybedersiniz; her zaman `instanceof TitanError` kontrolü yapın.
- **`HttpClient` `retry` seçeneğini akıcı `.retry(...)` ile üst üste
  bindirmek.** Çift yeniden deneme hata yükünü katlar; yalnızca bir katmanı
  seçin.
- **`maxReconnectAttempts: Infinity`.** Gerçekten yanıt vermeyen bir sunucu,
  her sekmeden sonsuza dek açık bağlantı girişimlerine maruz kalır.

## Ayrıca bakınız {#see-also}

- [netron-react](./react.md) — Bu istemci üzerine inşa edilmiş React kancaları (hooks)
- [Titan / Netron](../../titan/netron.md) — Sunucu tarafı
- [Titan / Hata kataloğu](../../titan/modules/errors-catalog.mdx) — Türü tanımlı hatalar
- [Prism](../prism/index.md) — Bu istemciyle eşleşen kullanıcı arayüzü bileşenleri

---
sidebar_position: 3
id: "tr/frontend/netron/browser"
slug: "/tr/docs/frontend/netron/browser"
title: "netron-browser Tarayıcı İstemcisi"
description: "Tarayıcı için optimize edilmiş Netron RPC istemcisi — HTTP / WebSocket / çoklu arka uç."
locale: "tr"
canonicalId: "frontend/netron/browser"
canonicalSha256: "160e9def2ac419a2"
---

# netron-browser {#netron-browser}

`@omnitron-dev/netron-browser`, Titan servisleri için **çatıdan (framework) bağımsız
bir tarayıcı RPC istemcisidir**. Çift aktarım katmanı
(HTTP + WebSocket), tip güvenli servis proxy'leri, bir middleware
ardışık düzeni (auth / logging / timing / error-transform / CSRF),
önbellekleme / yeniden deneme / devre kesici (circuit breaking) için isteğe bağlı
akıcı (fluent) bir HTTP arayüzü, sekmeler arası senkronizasyona sahip bir `AuthenticationClient`
ve birden fazla Netron sunucusuyla iletişim kurduğunuzda kullanabileceğiniz
çoklu arka uç (multi-backend) havuzu sunar.

> **Herhangi bir önyüz (frontend) ile çalışır.** Vanilla JS, Vue, Svelte, Solid,
> Angular, Lit, React, Web Workers, Electron renderer süreçleri —
> bir ES modülünü `import` edebileceğiniz her yerde çalışır. React'a bağımlı değildir.
> React'a özel hook'lar / sağlayıcılar / önbellek entegrasyonu için bu paketin
> üzerine kurulu **isteğe bağlı** bir katman olan [netron-react](./react.md)
> belgesine bakın.
>
> **Sunucu tarafı**, Titan içinde `@omnitron-dev/titan/netron` altında yer alır
> (dört aktarım katmanının tümüyle birlikte). Bu istemciyi söz konusu sunucuyla
> eşleştirin.

`packages/netron-browser/src/` dizinine göre doğrulanmıştır.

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

> Önbellekleme, gelişmiş yeniden deneme ve devre kesici mekanizmaları çağrı
> ardışık düzeninde **yer almaz** — bunlar `peer.queryFluentInterface(...)`
> üzerinden erişilen isteğe bağlı [akıcı HTTP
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

## Aktarım katmanları {#transports}

`createClient` varsayılan olarak HTTP'yi seçer. İkili (binary) bir Netron
dinleyicisi için `'websocket'` seçeneğini tercih edin. Her iki durumda da mutlak
bir temel (base) URL sağlayın.

```typescript
const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  http: { retry: true, maxRetries: 3 },
});

await client.connect();
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

Doğrudan HTTP istemcisi bir ağ hatasını yalnızca istemci yeniden denemeleri
etkinleştirdiğinde ve söz konusu çağrı `idempotent: true` olarak bildirildiğinde
yeniden dener. İptal etme ve son tarih (deadline) süresinin dolması çağrıyı
sonlandırır. Sunucu HTTP `429` veya `503` ile yanıt verdiğinde `HttpClient`,
sayısal veya RFC-UTC tarih biçimindeki `Retry-After` başlıklarını ayrıştırır ve
fırlatılan `RefusalError` hatasına `retryAfterMs?: number` alanını ekler. Hem
`HttpClient` hem de `WebSocketClient`, `PRE_REQUEST` öncesinde geçerli
`AuthenticationClient` oturum revizyonunu yakalar ve aktarım öncesinde oturum
değişirse `DOMException('Session changed', 'AbortError')` ile işlemi iptal
eder. Bir WebSocket yeniden bağlantısı yeni bir bağlantı açar; kapalı soket
üzerinde hâlâ bekleyen çağrılar reddedilir.

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

İletişim biçimi (wire format), el sıkışma (handshake), yeniden bağlanma olayları
ve yeniden deneme politikaları için [Aktarım Katmanları](./transports.md)
bölümüne bakın. Çağrı bazında önbellekleme ve tekilleştirme (deduplication) için
[akıcı HTTP arayüzüne](#fluent-http-interface--caching-retry-circuit-breaking)
göz atın.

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

Proxy, her türlü özellik erişimini adlandırılmış servise yönelik bir RPC
çağrısına dönüştüren bir `Proxy` nesnesidir. Kod üretimine gerek yoktur —
paylaşılan `.d.ts` dosyanız yeterlidir.

Sunucu ve istemci arasında metinsel servis adlarını ve jenerikleri tekrarlamamak
için `@omnitron-dev/netron-protocol` paketinden paylaşılan bir
`ServiceDescriptor.of<T>(name, version?)` nesnesini doğrudan
`client.service(desc)` veya `client.invoke(desc, method, args)` metoduna iletin:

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

## Middleware ardışık düzeni {#middleware-pipeline}

Middleware her çağrının etrafında çalışır. Üç aşama vardır:

```mermaid
flowchart LR
  In[Invoke] --> Pre[pre-request stage]
  Pre --> Send[send to transport]
  Send --> Post[post-response stage]
  Post --> Out[Return value]
  Send -. throws .-> Err[error stage]
  Err --> Out
```

Her middleware bir `priority` değerine sahiptir — kendi aşaması içinde düşük
değerli olan daha önce çalışır.

### Yerleşik middleware'ler {#built-in-middleware}

Tüm yerleşik middleware'ler birer **fabrika fonksiyonudur** (`create*`):

| Middleware | Aşama | Amaç |
| ---------- | ----- | ---- |
| `createAuthMiddleware` | pre | Bir token sağlayıcıdan `Authorization: Bearer ...` başlığını ekler |
| `createLoggingMiddleware` | pre + post + error | Yapılandırılmış istek/yanıt günlüklemesi (logging) |
| `createTimingMiddleware` | pre + post | Çağrı başına süre metrikleri |
| `createErrorTransformMiddleware` | error | Aktarım hatalarını tutarlı bir biçime dönüştürür |
| `createCsrfMiddleware` | pre | CSRF çift gönderim (double-submit) başlığını ekler (çerez modu) |

> Yeniden deneme, önbellek veya devre kesici middleware'i **yoktur**.
> Yeniden deneme bir `HttpClient` seçeneğidir; önbellekleme ve devre kesici ise
> [akıcı HTTP arayüzünde](#fluent-http-interface--caching-retry-circuit-breaking)
> yer alır. Bkz. [Middleware → Middleware Olmayanlar](./middleware.md#not-middleware).

> `createClient(...)`, `.use()` metodunu dışa açmayan `NetronClient` nesnesini
> döndürür. Middleware'leri doğrudan `HttpClient` veya `WebSocketClient`
> üzerine kaydedin.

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

Tam bağlam (context) yapısı, aşamalar ve kayıt kuralları için
[Middleware](./middleware.md) belgesine bakın.

## Akıcı HTTP arayüzü — önbellekleme, yeniden deneme, devre kesici {#fluent-http-interface--caching-retry-circuit-breaking}

HTTP aktarımı üzerinden yapılan çağrılarda, middleware ardışık düzenine
dokunmadan çağrı başına önbellekleme, yeniden deneme, tekilleştirme (deduplication),
zaman aşımı ve daha fazlasını ekleyen **akıcı bir arayüz (fluent interface)**
kullanmayı seçebilirsiniz. Buna HTTP eşinin `queryFluentInterface<T>(...)` metodu
aracılığıyla erişilir (yalnızca HTTP aktarımı içindir; WebSocket üzerinden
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

Zincirlenebilir her metot (`.cache()`, `.retry()`, `.timeout()`,
`.priority()`, `.dedupe()`, `.transform()`, `.fallback()`, …) yapılandırılabilir
bir proxy döndürür; çalıştırmak için metoda `.api` üzerinden erişin (veya
doğrudan proxy üzerinde çağırın). Yapılandırma yalnızca o çağrı için geçerli olur.

> Akıcı arayüz ilkelleri (`FluentInterface`, `HttpCacheManager`,
> `RetryManager`, `QueryBuilder`, `CircuitBreakerOptions`,
> `CacheOptions`, `RetryOptions`) paketin kökünden yeniden dışa aktarılır ve
> `@omnitron-dev/netron-http-core` ile paylaşılır.

### Önbellekleme {#caching}

Önbellekleme bir middleware tarafından değil, akıcı arayüzün `HttpCacheManager`
bileşeni tarafından sağlanır. Bunu çağrı başına `.cache(...)` ile yapılandırın:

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

Oluşturduğu her akıcı arayüzün aynı önbellek ve istatistikleri kullanabilmesi
— ve **etikete (tag)** göre geçersiz kılma yapabilmeniz (`invalidate()` metodunun
dizi biçimi anahtarları değil etiketleri eşleştirir) — için eşe paylaşılan bir
`HttpCacheManager` bağlanabilir:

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

`LRUCache` (`@omnitron-dev/netron-browser/utils` içinden), genel amaçlı sınırlandırılmış
bir önbellek yardımcı aracıdır — bir istek önbelleği middleware'i değildir.

### Yeniden deneme ve devre kesici {#retry--circuit-breaking}

Akıcı `.retry(...)` metodu bir `RetryOptions` alır:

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

Devre kesici (circuit breaking), bir `RetryManager` üzerinde `CircuitBreakerOptions`
ile yapılandırılır ve eşe bağlanır:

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

Devre kesici açıkken, soğuma süresi (cooldown) dolana kadar çağrılar hızla
`TitanError` (`code: ErrorCode.SERVICE_UNAVAILABLE`, mesaj
`"Circuit breaker is open"`) ile başarısız olur; soğuma süresinin ardından tek bir
yoklama (probe) çağrısı çalıştırılır ve başarılı olursa devre kesici kapanır.
Ayrı bir `CircuitOpenError` sınıfı yoktur — `e.code ===
ErrorCode.SERVICE_UNAVAILABLE` kontrolünü kullanın.

## Kimlik doğrulama {#authentication}

Gerçek sınıf **`AuthenticationClient`**'tır (`@omnitron-dev/netron-browser`
paketinden) — `AuthManager` diye bir sınıf yoktur. Bir örnek oluşturun, aktarım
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

- **Token depolama** — `LocalTokenStorage` / `SessionTokenStorage`
  / `MemoryTokenStorage` (varsayılan) / `NoopTokenStorage` (çerez modu).
- **Otomatik yenileme ve oturum izolasyonu** — `refreshConfig` aracılığıyla
  süre dolmadan önce yenileme planlar; `refreshToken()` yenileme token'ı başına
  çağrıları birleştirir ve oturum değiştiğinde (`getSessionRevision()`) hükmünü
  yitirmiş yenilemeleri iptal eder.
- **Kapsam (scope) izleme** — `watchAuthScope(auth, onChange)` etkin kimlik
  veya yetkiler değiştiğinde önbellek sahiplerini bilgilendirirken aynı kapsamdaki
  rutin yenilemeleri yok sayar.
- **Sekmeler arası senkronizasyon** — bir sekmede oturum açma / kapatma işlemi
  (`storage` olayı aracılığıyla) tüm açık sekmelere yayılır.
- **Hareketsizlik zaman aşımı** — N ms boyunca etkinlik olmadığında otomatik
  `clearAuth()` uygular (`inactivityConfig`).
- **Olaylar** — `auth.on('authenticated' | 'token-refreshed' |
  'unauthenticated' | 'error' | 'inactivity', cb)`.

Geçerli token'ı `auth.getToken()` (senkron, `string | undefined`) ile okuyun ve
durumu `auth.isAuthenticated()` ile kontrol edin. Depolama arka uçları, token
aktarımları ve çerez modu dahil tam referans için [Kimlik Doğrulama](./auth.md)
bölümüne bakın.

## Çoklu arka uç istemcisi {#multi-backend-client}

Uygulama birden fazla Netron sunucusuyla iletişim kurduğunda — örneğin biri
kimlik, biri medya, biri analitik için — her birini bir `BackendClient` içine
sarıp havuzda toplayın:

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

Bir string deseni glob olarak değil, ön ek (prefix) olarak eşleşir; daha
fazlasını bir `RegExp` kapsar. Hiçbir kuralla eşleşmeyen bir çağrı hata
fırlatmak yerine `defaultBackend` hedefine gider. `MultiBackendClient` ve
`BackendPool` ayrıca `getQueryScopeRevision()` ve `onQueryScopeChange(listener)`
metotlarını da sunar — bunlar yapılandırılmış `AuthenticationClient` örneklerini
`watchAuthScope` üzerinden otomatik olarak izler ve arka uçlar güncellendiğinde
veya kaldırıldığında revizyonu artırır.

### Sağlık kontrolleri {#health-checks}

`enableHealthChecks` (varsayılan olarak kapalı) ve `healthCheckInterval`
(30 sn), havuzun arka uçlarını periyodik olarak yoklamasını sağlar. Sağlıksız
bir arka uçtan başka birine otomatik yönlendirme yapılmaz — bir yük devretme
(failover) haritası veya `onUnhealthy` politikası yoktur; erişilemeyen bir arka
uca yapılan çağrı, diğer tüm çağrılar gibi başarısız olur.

→ Yönlendirme, arka uç başına kimlik doğrulama ve React sağlayıcısı için
[Çoklu arka uç](./multi-backend.md) bölümüne bakın.

## Hatalar {#errors}

Sunucu tarafındaki `TitanError` alt sınıfları istemciye aynı sınıf olarak
ulaşır — iletişim biçimi (wire format) yapıcı (constructor) adını ve `code`
alanını korur:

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

→ Tam hata kodu referansı için [Titan / Hatalar kataloğu](../../titan/modules/errors-catalog.mdx)
belgesine bakın.

## Alt yollar {#subpaths}

| Alt yol | İçerik |
| ------- | ------ |
| `@omnitron-dev/netron-browser` | `AuthenticationClient` ile token depolama ve aktarım yardımcıları dahil her şey |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | Yalnızca `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | Yalnızca `WebSocketClient` |
| `@omnitron-dev/netron-browser/middleware` | Tüm yerleşik middleware'ler |
| `@omnitron-dev/netron-browser/packet` | İletişim biçimi (wire-format) yardımcıları (nadiren doğrudan kullanılır) |
| `@omnitron-dev/netron-browser/errors` | `TitanError` hiyerarşisinin istemci tarafı yansıması |
| `@omnitron-dev/netron-browser/utils` | URL ayrıştırma, başlık normalleştirme, `LRUCache` |
| `@omnitron-dev/netron-browser/types` | Tüm genel tipler |

`/core`, `/core-tasks`, `/transport` veya `/routing` alt yolları yoktur — bu
satırlar paketin sahip olmadığı bir yerleşimi tanımlıyordu ve bunlardan herhangi
birini izleyen bir içe aktarma (import) çözümlenemez. Bunların adlandırdığı
öğeler kök dizinde veya `/client` altındadır. `AuthenticationClient` da aynı
şekilde `/auth` alt yolunda değil, kök dizindedir.

## Performans özellikleri {#performance-characteristics}

| İşlem | Maliyet |
| ----- | ------- |
| LAN üzerinden HTTP RPC | 0,5–2 ms |
| Bağlantı sonrası WebSocket RPC | 0,1–0,5 ms |
| Soğuk başlangıçtan WS yeniden bağlantısı | 100 ms – 1 sn (geri çekilme süresine bağlıdır) |
| Önbelleğe alınmış çağrı (LRU isabeti) | ~0,01 ms (ağ yok) |
| Çağrı başına middleware ek yükü | Kayıtlı middleware başına ~0,05 ms |
| Proxy erişimi | Özellik okuması başına ~0,01 ms |

Paket (bundle) boyutu: kök içe aktarma için gzip sıkıştırmalı ~20–30 kB. Alt
yol içe aktarmaları yalnızca kullandığınız aktarım katmanını paketleyebilir
(yalnızca HTTP: ~12 kB).

## Örnekler {#examples}

Paket, `packages/netron-browser/examples/` altında şu konuları kapsayan
çalıştırılabilir örneklerle birlikte gelir:

- Temel HTTP kullanımı
- WebSocket abonelikleri
- Kimlik doğrulama akışı
- Çoklu arka uç yönlendirmesi
- Özel middleware

## En iyi uygulamalar {#best-practices}

- **Ham `invoke` yerine servis proxy'lerini kullanın.** Türler
  otomatik olarak aktarılır; kod yeniden düzenlemeleri güvenli kalır.
- **Her arka uç (backend) için tek bir istemci kullanın.** Her
  render işleminde yeniden oluşturmayın — istemciye uzun ömürlü
  bir tekil nesne (singleton) gibi davranın.
- **`AuthenticationClient` bağlantısını bir kez kurun.** Sekmeler
  arası eşitleme, durum bilgisini `storage` olayı üzerinden
  paylaşmak için tek bir örnek gerektirir.
- **Yazma işlemlerini değil, idempotent okuma işlemlerini önbelleğe
  alın.** Mutasyonlar önbelleğe alınmamalı, etiketlere göre
  önbelleği geçersiz kılmalıdır.
- **Yeniden denemeden önce devre kesici (circuit breaker) kullanın.**
  `circuitBreaker` ile yapılandırılmış bir `RetryManager` her
  denemeden önce devre kesiciyi kontrol eder; böylece tetiklenmiş
  bir devre kesici, yeniden deneme döngüsünün yanıt vermeyen bir
  arka uca sürekli istek göndermesini engeller.
- **`timeout` değerini** açıkça belirleyin. Tarayıcı fetch
  varsayılanlarında fiilen zaman aşımı yoktur; temiz bir istemci
  kullanıcı deneyimi için durumu `TimeoutError` olarak yansıtın.
- **Yeniden bağlantıyı sınırlandırın.** `maxReconnectAttempts`,
  kalıcı bir kesintiden sonra sekmelerin sonsuza dek bağlanmaya
  çalışmasını engeller.

## Kaçınılması gereken yaklaşımlar {#anti-patterns}

- **Belirteçleri (token) hem çerezlerde hem localStorage'da saklamak.**
  Birini seçin. Siteler arası (cross-site) bağlamlar HttpOnly
  çerezlerle; aynı site (same-site) uygulamaları ise localStorage +
  `AuthenticationClient` ile daha iyi çalışır.
- **Her çağrıda yeni istemci oluşturmak.** Önbelleklemeyi etkisiz
  kılar, WS yeniden bağlantı akışını sekteye uğratır ve bağlantı
  kaynaklarını boşa tüketir.
- **`Error` sınıfını genel olarak yakalamak.** Türü belirlenmiş
  `code` bilgisini kaybedersiniz; her zaman `instanceof TitanError`
  kontrolü yapın.
- **`HttpClient` `retry` seçeneğini akıcı `.retry(...)` çağrısıyla
  üst üste bindirmek.** Çift yeniden deneme hata yükünü katlar;
  yalnızca tek bir katman seçin.
- **`maxReconnectAttempts: Infinity` kullanmak.** Gerçekten çökmüş
  bir sunucuya her sekmeden sonsuza kadar açık bağlantı istekleri
  gönderilmesine yol açar.

## Ayrıca bakınız {#see-also}

- [netron-react](./react.md) — bu istemci üzerine kurulmuş React hook'ları
- [Titan / Netron](../../titan/netron.md) — sunucu tarafı
- [Titan / Hata kataloğu](../../titan/modules/errors-catalog.mdx) — tür güvenli hatalar
- [Prism](../prism/index.md) — bu istemciyle uyumlu çalışan arayüz (UI) bileşenleri

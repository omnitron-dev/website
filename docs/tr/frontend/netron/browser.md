---
sidebar_position: 3
id: "tr/frontend/netron/browser"
slug: "/tr/docs/frontend/netron/browser"
title: "netron-browser İstemcisi"
description: "Tarayıcı için optimize edilmiş Netron RPC istemcisi — HTTP / WebSocket / çoklu arka uç desteği."
locale: "tr"
canonicalId: "frontend/netron/browser"
canonicalSha256: "467472481e7dc56a"
---

# netron-browser İstemcisi {#netron-browser}

`@omnitron-dev/netron-browser`, Titan servisleri için **çerçeveden bağımsız
tarayıcı RPC istemcisidir**. Çift aktarım katmanı (HTTP + WebSocket),
tip güvenli servis vekilleri (proxy), bir ara yazılım (middleware) hattı
(auth / logging / timing / error-transform / CSRF), önbellekleme / yeniden
deneme / devre kesme (circuit breaking) için isteğe bağlı akıcı (fluent) bir
HTTP arayüzü, sekmeler arası senkronizasyonlu bir `AuthenticationClient` ve
birden fazla Netron sunucusuyla iletişim kurduğunuzda kullanabileceğiniz bir
çoklu arka uç havuzu sunar.

> **Herhangi bir frontend ile çalışır.** Vanilla JS, Vue, Svelte, Solid,
> Angular, Lit, React, Web Worker'lar, Electron renderer'ları —
> bir ES modülünü `import` edebileceğiniz her yerde. React'e bağlı değildir.
> React'e özgü hook'lar / provider'lar / önbellek entegrasyonu için bkz.
> [netron-react](./react.md) — bu paketin üzerine eklenen **isteğe bağlı** bir katman.
>
> **Sunucu tarafı**, Titan içinde `@omnitron-dev/titan/netron` konumunda
> (dört aktarım katmanının tamamıyla) yer alır. Bu istemciyi söz konusu
> sunucuyla eşleştirin.

`packages/netron-browser/src/` üzerinde doğrulanmıştır.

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

> Önbellekleme, daha gelişmiş yeniden deneme ve devre kesme özellikleri çağrı
> hattında **yer almaz** — bunlar `peer.queryFluentInterface(...)`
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

## Aktarım katmanları {#transports}

`createClient` varsayılan olarak HTTP seçer. İkili (binary) bir Netron dinleyicisi
için `'websocket'` seçin. Her iki durumda da mutlak bir temel URL sağlayın.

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
etkinleştirildiğinde ve ilgili çağrı `idempotent: true` bildirdiğinde yeniden dener.
İptal ve son teslim süresinin (deadline) dolması çağrıyı sonlandırır.
Bir WebSocket yeniden bağlantısı yeni bir bağlantı açar; kapalı sokette hâlâ
beklemede olan çağrılar reddedilir.

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

İletim formatı, el sıkışma (handshake), yeniden bağlanma olayları ve yeniden
deneme politikaları için [Aktarım katmanları](./transports.md) sayfasına bakın.
Okuma başına önbellekleme ve tekilleştirme (deduplication) için
[akıcı HTTP arayüzüne](#fluent-http-interface--caching-retry-circuit-breaking) göz atın.

## Servis vekilleri — tipli RPC {#service-proxies--typed-rpc}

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

Bu vekil, herhangi bir özellik erişimini belirtilen servise yönelik bir
RPC çağrısına dönüştüren bir `Proxy` nesnesidir. Kod üretimi gerekmez —
paylaşılan `.d.ts` dosyanız yeterlidir.

Sunucu ve istemci arasında metin tabanlı servis adlarını ve generic tipleri
tekrarlamamak için `@omnitron-dev/netron-protocol` paketinden paylaşılan bir
`ServiceDescriptor.of<T>(name, version?)` tanımını doğrudan `client.service(desc)`
veya `client.invoke(desc, method, args)` metoduna geçirin:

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

## Ara yazılım hattı {#middleware-pipeline}

Ara yazılımlar her çağrının etrafında çalışır. Üç aşamadan oluşur:

```mermaid
flowchart LR
  In[Invoke] --> Pre[pre-request stage]
  Pre --> Send[send to transport]
  Send --> Post[post-response stage]
  Post --> Out[Return value]
  Send -. throws .-> Err[error stage]
  Err --> Out
```

Her ara yazılımın bir `priority` değeri vardır — kendi aşaması içinde düşük
olan değer önce çalışır.

### Yerleşik ara yazılımlar {#built-in-middleware}

Tüm yerleşik ara yazılımlar **fabrika fonksiyonlarıdır** (`create*`):

| Ara Yazılım | Aşama | Amaç |
| ----------- | ----- | ---- |
| `createAuthMiddleware` | pre | Bir belirteç sağlayıcıdan `Authorization: Bearer ...` başlığı ekler |
| `createLoggingMiddleware` | pre + post + error | Yapılandırılmış istek/yanıt günlüklemesi |
| `createTimingMiddleware` | pre + post | Çağrı başına süre metrikleri |
| `createErrorTransformMiddleware` | error | Aktarım hatalarını tutarlı bir biçime normalleştirir |
| `createCsrfMiddleware` | pre | CSRF çift gönderim (double-submit) başlığını ekler (çerez modu) |

> Retry, cache veya circuit-breaker ara yazılımı **yoktur**.
> Yeniden deneme bir `HttpClient` seçeneğidir; önbellekleme ve devre kesme
> [akıcı HTTP arayüzünde](#fluent-http-interface--caching-retry-circuit-breaking)
> yer alır. Bkz. [Ara yazılımlar → Ara yazılım olmayanlar](./middleware.md#not-middleware).

> `createClient(...)`, `.use()` metodunu dışa açmayan `NetronClient` döndürür.
> Ara yazılımları doğrudan `HttpClient` veya `WebSocketClient` üzerine kaydedin.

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

### Özel ara yazılım {#custom-middleware}

Bir ara yazılım yalın bir `(ctx, next) => Promise<void>` fonksiyonudur;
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

Tam bağlam yapısı, aşamalar ve kayıt kuralları için
[Ara yazılımlar](./middleware.md) bölümüne bakın.

## Akıcı HTTP arayüzü — önbellekleme, yeniden deneme, devre kesme {#fluent-http-interface--caching-retry-circuit-breaking}

HTTP aktarım çağrıları için, ara yazılım hattına dokunmadan çağrı başına
önbellekleme, yeniden deneme, tekilleştirme, zaman aşımı ve daha fazlasını
ekleyen **akıcı bir arayüz** tercih edebilirsiniz. Buna HTTP eşinin
`queryFluentInterface<T>(...)` metodu üzerinden ulaşılır (yalnızca HTTP
aktarımı içindir; WebSocket üzerinden kullanılamaz):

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
`.priority()`, `.dedupe()`, `.transform()`, `.fallback()`, …)
yapılandırılabilir bir vekil döndürür; yürütmek için metoda `.api`
üzerinden erişin (veya doğrudan vekil üzerinde çağırın). Yapılandırma
yalnızca o tek çağrıya uygulanır.

> Akıcı temel bileşenler (`FluentInterface`, `HttpCacheManager`,
> `RetryManager`, `QueryBuilder`, `CircuitBreakerOptions`,
> `CacheOptions`, `RetryOptions`) paket kökünden yeniden dışa aktarılır ve
> `@omnitron-dev/netron-http-core` ile paylaşılır.

### Önbellekleme {#caching}

Önbellekleme bir ara yazılım tarafından değil, akıcı arayüzün `HttpCacheManager`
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

Oluşturduğu her akıcı arayüzün aynı önbelleği ve istatistikleri kullanması —
ve **etikete (tag)** göre geçersiz kılma yapabilmeniz (`invalidate()` metodunun
dizi biçimi anahtarları değil etiketleri eşleştirir) — için eşe paylaşılan bir
`HttpCacheManager` bağlanabilir:

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **Not:** `createClient`'ın `http.caching` / `http.cacheTTL` seçenekleri
> şu anda etkisizdir — temel `HttpClient` önbellekleme yapmaz. Yanıt
> önbelleklemesi için akıcı arayüzü (veya netron-react'in sorgu önbelleğini —
> bkz. [Önbellekleme](./caching.md)) kullanın.

`LRUCache` (`@omnitron-dev/netron-browser/utils` içinden), genel amaçlı sınırlandırılmış
bir önbellek yardımcı aracıdır — bir istek önbellekleme ara yazılımı değildir.

### Yeniden deneme ve devre kesme {#retry--circuit-breaking}

Akıcı `.retry(...)` metodu bir `RetryOptions` nesnesi alır:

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

Devre kesme, `CircuitBreakerOptions` aracılığıyla bir `RetryManager` üzerinde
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

Devre kesici açık olduğunda, bekleme süresi dolana kadar çağrılar bir
`TitanError` (`code: ErrorCode.SERVICE_UNAVAILABLE`, mesaj
`"Circuit breaker is open"`) ile hızlıca başarısız olur; bekleme süresinin
ardından bir yoklama isteği çalışır ve başarılı olursa devre kesici kapanır.
`CircuitOpenError` adında bir sınıf yoktur — `e.code === ErrorCode.SERVICE_UNAVAILABLE`
kontrolünü yapın.

## Kimlik doğrulama {#authentication}

Asıl sınıf **`AuthenticationClient`** (`@omnitron-dev/netron-browser` içinden)
sınıfıdır — `AuthManager` diye bir sınıf yoktur. Bir tane oluşturun, aktarım
istemcisine bağlayın, ardından `setAuth()` / `clearAuth()` / `logout()` ile yönetin:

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

- **Belirteç depolama** — `LocalTokenStorage` / `SessionTokenStorage`
  / `MemoryTokenStorage` (varsayılan) / `NoopTokenStorage` (çerez modu).
- **Otomatik yenileme** — `refreshConfig` aracılığıyla süre dolmadan önce
  yenileme zamanlar; `refreshToken()` eşzamanlı çağrıları birleştirir.
- **Sekmeler arası senkronizasyon** — bir sekmede oturum açma / kapatma
  işlemleri tüm açık sekmelere yayılır (`storage` olayı üzerinden).
- **Etkinlik dışı kalma zaman aşımı** — N ms boyunca etkinlik olmadığında
  otomatik `clearAuth()` çalıştırır (`inactivityConfig`).
- **Olaylar** — `auth.on('authenticated' | 'token-refreshed' |
  'unauthenticated' | 'error' | 'inactivity', cb)`.

Geçerli belirteci `auth.getToken()` (senkron, `string | undefined`) ile okuyun
ve durumu `auth.isAuthenticated()` ile kontrol edin. Tam başvuru kılavuzu için —
depolama arka uçları, belirteç aktarım yöntemleri, çerez modu —
[Kimlik Doğrulama](./auth.md) sayfasına bakın.

## Çoklu arka uç istemcisi {#multi-backend-client}

Uygulama birden fazla Netron sunucusuyla iletişim kurduğunda — örneğin biri
kimlik, biri medya, biri analitik için — her birini bir `BackendClient` ile
sarmalayın ve havuzda toplayın:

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

Bir dize deseni glob olarak değil, ön ek (prefix) olarak eşleşir; daha fazlası
için bir `RegExp` kullanılır. Hiçbir kuralla eşleşmeyen bir çağrı hata
fırlatmak yerine `defaultBackend` hedefine gider.

### Sağlık kontrolleri {#health-checks}

`enableHealthChecks` (varsayılan olarak kapalı) ve `healthCheckInterval`
(30s) havuzun arka uçlarını yoklamasını sağlar. Sağlıksız bir arka uçtan
başka birine otomatik yeniden yönlendirme yapılmaz — bir yük devretme (failover)
haritası veya `onUnhealthy` politikası yoktur; çalışmayan bir arka uca yapılan
çağrı diğer tüm çağrılar gibi başarısız olur.

→ Yönlendirme, arka uç başına kimlik doğrulama ve React sağlayıcısı için
[Çoklu arka uç](./multi-backend.md) sayfasına bakın.

## Hatalar {#errors}

Sunucu tarafındaki `TitanError` alt sınıfları istemciye aynı sınıf olarak
ulaşır — iletim formatı kurucu adını ve `code` değerini korur:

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
sayfasına bakın.

## Alt yollar {#subpaths}

| Alt yol | İçerik |
| ------- | ------ |
| `@omnitron-dev/netron-browser` | `AuthenticationClient` ile belirteç depolama + aktarım yardımcıları dahil her şey |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | Yalnızca `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | Yalnızca `WebSocketClient` |
| `@omnitron-dev/netron-browser/middleware` | Tüm yerleşik ara yazılımlar |
| `@omnitron-dev/netron-browser/packet` | İletim formatı yardımcıları (nadiren doğrudan kullanılır) |
| `@omnitron-dev/netron-browser/errors` | `TitanError` hiyerarşi yansıması |
| `@omnitron-dev/netron-browser/utils` | URL ayrıştırma, başlık normalleştirme, `LRUCache` |
| `@omnitron-dev/netron-browser/types` | Tüm genel tipler |

`/core`, `/core-tasks`, `/transport` veya `/routing` alt yolu yoktur — bu
satırlar paketin sahip olmadığı bir yapıyı tanımlıyordu ve bunlardan herhangi
birini izleyen bir içe aktarma çözümlenemez. Bunların adlandırdığı bileşenler
kök dizinde veya `/client` altındadır. `AuthenticationClient` da benzer şekilde
`/auth` alt yolunda değil, kök dizindedir.

## Performans karakteristikleri {#performance-characteristics}

| İşlem | Maliyet |
| ----- | ------- |
| LAN üzerinden HTTP RPC | 0.5–2 ms |
| Bağlantı sonrası WebSocket RPC | 0.1–0.5 ms |
| Soğuk başlangıçtan WS yeniden bağlantısı | 100 ms – 1 s (geri çekilme süresine bağlı) |
| Önbelleğe alınmış çağrı (LRU isabeti) | ~0.01 ms (ağ trafiği yok) |
| Çağrı başına ara yazılım ek yükü | Kayıtlı ara yazılım başına ~0.05 ms |
| Vekil erişimi | Özellik okuması başına ~0.01 ms |

Paket boyutu: Kök içe aktarma için gzip ile ~20–30 kB. Alt yol içe
aktarmaları yalnızca kullandığınız aktarım katmanını gönderebilir (yalnızca
HTTP: ~12 kB).

## Örnekler {#examples}

Paket, `packages/netron-browser/examples/` altında şu konuları kapsayan
çalıştırılabilir örnekler içerir:

- Temel HTTP kullanımı
- WebSocket abonelikleri
- Kimlik doğrulama akışı
- Çoklu arka uç yönlendirmesi
- Özel ara yazılım

## En iyi uygulamalar {#best-practices}

- **Ham `invoke` yerine servis vekillerini kullanın.** Tipler uçtan uca aktarılır;
  yeniden düzenlemeler güvenli kalır.
- **Arka uç başına tek istemci kullanın.** Her render'da yeniden oluşturmayın —
  istemciyi uzun ömürlü bir tekil nesne olarak ele alın.
- **`AuthenticationClient` kurulumunu bir kez yapın.** Sekmeler arası senkronizasyon,
  `storage` olayı üzerinden durum paylaşmak için tek bir örnek gerektirir.
- **Yazma işlemlerini değil, idempotent okuma işlemlerini önbelleğe alın.**
  Değişiklik işlemleri önbelleğe almak yerine etikete göre geçersiz kılmalıdır.
- **Yeniden denemeden önce devre kesici kullanın.** `circuitBreaker` ile
  yapılandırılmış bir `RetryManager`, her denemeden önce devre kesiciyi kontrol eder;
  böylece tetiklenmiş bir devre kesici, yeniden deneme döngüsünün çalışmayan bir
  arka uca sürekli yüklenmesini önler.
- **`timeout` değerini açıkça ayarlayın.** Tarayıcı fetch varsayılanları pratikte
  zaman aşımı içermez; temiz bir istemci deneyimi için bunu `TimeoutError` olarak
  yüzeye çıkarın.
- **Yeniden bağlanmayı sınırlandırın.** `maxReconnectAttempts`, kalıcı bir kesinti
  sonrasında sekmelerin sonsuza dek bağlanmaya çalışmasını engeller.

## Kaçınılması gerekenler {#anti-patterns}

- **Belirteçleri hem çerezlerde hem de localStorage'da saklamak.** Birini seçin.
  Siteler arası bağlamlarda HttpOnly çerezler daha iyi çalışır; aynı site
  uygulamalarında ise localStorage + `AuthenticationClient` daha uygundur.
- **Her çağrıda yeni istemci oluşturmak.** Önbelleklemeyi geçersiz kılar, WS
  yeniden bağlanma mekanizmasını aksatır ve bağlantıları boşa harcar.
- **`Error` sınıfını genel olarak yakalamak.** Tipli `code` bilgisini kaybedersiniz;
  her zaman `instanceof TitanError` kontrolü yapın.
- **`HttpClient` `retry` seçeneğini akıcı `.retry(...)` ile üst üste bindirmek.**
  Çift katmanlı yeniden denemeler hata yükünü büyütür; tek bir katman seçin.
- **`maxReconnectAttempts: Infinity`.** Gerçekten kapanmış bir sunucu, her
  sekmeden sonsuza kadar açık bağlantı istekleri almaya devam eder.

## Ayrıca bkz. {#see-also}

- [netron-react](./react.md) — bu istemci üzerine kurulu React hook'ları
- [Titan / Netron](../../titan/netron.md) — sunucu tarafı
- [Titan / Hata kataloğu](../../titan/modules/errors-catalog.mdx) — tipli hatalar
- [Prism](../prism/index.md) — bu istemciyle eşleşen kullanıcı arayüzü bileşenleri

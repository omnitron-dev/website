---
sidebar_position: 3
id: "tr/frontend/netron/browser"
slug: "/tr/docs/frontend/netron/browser"
title: "netron-browser İstemcisi"
description: "Tarayıcı için optimize edilmiş Netron RPC istemcisi — HTTP / WebSocket / çoklu arka uç."
locale: "tr"
canonicalId: "frontend/netron/browser"
canonicalSha256: "af0dd6a4989e9318"
---

# netron-browser {#netron-browser}

`@omnitron-dev/netron-browser`, Titan servisleri için **framework'ten
bağımsız tarayıcı RPC istemcisidir**. Çift aktarım desteği
(HTTP + WebSocket), tip güvenli servis vekilleri, bir ara yazılım
hattı (kimlik doğrulama / günlükleme / zamanlama / hata dönüştürme / CSRF),
önbellekleme / yeniden deneme / devre kesici için isteğe bağlı
akıcı bir HTTP arayüzü, sekmeler arası senkronizasyona sahip bir
`AuthenticationClient` ve birden fazla Netron sunucusuyla iletişim
kurduğunuzda kullanabileceğiniz çoklu arka uç havuzu sunar.

> **Her frontend ile çalışır.** Vanilla JS, Vue, Svelte, Solid,
> Angular, Lit, React, Web Workers, Electron renderer süreçleri —
> bir ES modülünü `import` edebileceğiniz her yerde çalışır. React'a
> bağlı değildir. React'a özgü hook'lar / sağlayıcılar / önbellek
> entegrasyonu için bu paketin üzerinde yer alan **isteğe bağlı**
> bir katman olan [netron-react](./react.md) sayfasına bakın.
>
> **Sunucu tarafı**, Titan içinde `@omnitron-dev/titan/netron`
> konumunda bulunur (dört aktarım türünün tamamıyla birlikte).
> Bu istemciyi söz konusu sunucuyla eşleştirin.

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

> Önbellekleme, daha gelişmiş yeniden deneme ve devre kesici
> mekanizmaları çağrı hattında **yer almaz** — bunlar
> `peer.queryFluentInterface(...)` üzerinden erişilen isteğe bağlı
> [akıcı HTTP arayüzünde](#fluent-http-interface--caching-retry-circuit-breaking)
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

`createClient` varsayılan olarak HTTP seçer. İkili bir Netron
dinleyicisi için `'websocket'` seçin. Her iki durumda da mutlak bir
temel URL sağlayın.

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
denemeler etkinleştirildiğinde ve ilgili çağrı `idempotent: true`
bildirdiğinde yeniden dener. İptal ve son tarih süresinin dolması
çağrıyı sonlandırır. WebSocket yeniden bağlantısı yeni bir bağlantı
açar; kapanan soket üzerinde hâlâ bekleyen çağrılar reddedilir.

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

Kablo formatı, el sıkışma, yeniden bağlantı olayları ve yeniden deneme
politikaları için [Aktarım katmanları](./transports.md) sayfasına bakın.
Okuma başına önbellekleme ve tekilleştirme için
[akıcı HTTP arayüzüne](#fluent-http-interface--caching-retry-circuit-breaking)
göz atın.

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

Bu vekil, herhangi bir özellik erişimini adlandırılmış servise yapılan
bir RPC çağrısına çözümleyen bir `Proxy` nesnesidir. Kod üretimi
gerekmez — paylaşılan `.d.ts` dosyanız yeterlidir.

### Servis tanımlayıcısı {#service-descriptor}

```typescript
const desc = await client.getServiceDescriptor('users');
// desc.methods, desc.subscriptions, desc.types, ...
```

Bir servisi çalışma zamanında inceleyen genel kullanıcı arayüzleri
oluşturmak için kullanışlıdır.

## Ara yazılım hattı {#middleware-pipeline}

Ara yazılım her çağrının etrafında çalışır. Üç aşama vardır:

```mermaid
flowchart LR
  In[Invoke] --> Pre[pre-request stage]
  Pre --> Send[send to transport]
  Send --> Post[post-response stage]
  Post --> Out[Return value]
  Send -. throws .-> Err[error stage]
  Err --> Out
```

Her ara yazılımın bir `priority` değeri vardır — kendi aşaması içinde
düşük değerli olan daha önce çalışır.

### Yerleşik ara yazılımlar {#built-in-middleware}

Tüm yerleşik ara yazılımlar **fabrika fonksiyonlarıdır** (`create*`):

| Ara yazılım | Aşama | Amaç |
| ----------- | ----- | ---- |
| `createAuthMiddleware` | pre | Bir belirteç sağlayıcıdan `Authorization: Bearer ...` başlığını ekler |
| `createLoggingMiddleware` | pre + post + error | Yapılandırılmış istek/yanıt günlüklemesi |
| `createTimingMiddleware` | pre + post | Çağrı başına süre metrikleri |
| `createErrorTransformMiddleware` | error | Aktarım hatalarını tutarlı bir yapıya normalleştirir |
| `createCsrfMiddleware` | pre | CSRF double-submit başlığını ekler (çerez modu) |

> Yeniden deneme, önbellek veya devre kesici ara yazılımı **yoktur**.
> Yeniden deneme bir `HttpClient` seçeneğidir; önbellekleme ve
> devre kesici ise [akıcı HTTP
> arayüzünde](#fluent-http-interface--caching-retry-circuit-breaking)
> yer alır. Bkz. [Ara yazılımlar → Ara yazılım olmayanlar](./middleware.md#not-middleware).

```typescript
import {
  createAuthMiddleware,
  createLoggingMiddleware,
} from '@omnitron-dev/netron-browser';

client.use(createAuthMiddleware({ tokenProvider: { getToken: () => localStorage.getItem('token') } }));
client.use(createLoggingMiddleware({ logRequestPayload: false }));
```

### Özel ara yazılım {#custom-middleware}

Ara yazılım sade bir `(ctx, next) => Promise<void>` fonksiyonudur;
bunu `client.use(fn, config?, stage?)` ile kaydedin:

```typescript
import {
  type MiddlewareFunction,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser';

const timingMiddleware: MiddlewareFunction = async (ctx, next) => {
  const start = performance.now();
  try {
    await next();
  } finally {
    console.debug(`${ctx.service}.${ctx.method}`, performance.now() - start, 'ms');
  }
};

client.use(timingMiddleware, { name: 'timing', priority: 100 }, MiddlewareStage.POST_RESPONSE);
```

Tam bağlam yapısı, aşamalar ve kayıt kuralları için
[Ara yazılımlar](./middleware.md) sayfasına bakın.

## Akıcı HTTP arayüzü — önbellekleme, yeniden deneme, devre kesici {#fluent-http-interface--caching-retry-circuit-breaking}

HTTP aktarımı çağrıları için, ara yazılım hattına dokunmadan çağrı
başına önbellekleme, yeniden deneme, tekilleştirme, zaman aşımı ve daha
fazlasını ekleyen bir **akıcı arayüz** kullanabilirsiniz. Buna HTTP
eşinin `queryFluentInterface<T>(...)` metodu üzerinden ulaşılır
(yalnızca HTTP aktarımı içindir; WebSocket üzerinden kullanılamaz):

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
yapılandırılabilir bir vekil döndürür; çalıştırmak için metoda `.api`
üzerinden erişin (veya doğrudan vekil üzerinde çağırın). Yapılandırma
yalnızca o tek çağrı için geçerlidir.

> Akıcı temel bileşenler (`FluentInterface`, `HttpCacheManager`,
> `RetryManager`, `QueryBuilder`, `CircuitBreakerOptions`,
> `CacheOptions`, `RetryOptions`) paket kökünden yeniden dışa
> aktarılır ve `@omnitron-dev/netron-http-core` ile paylaşılır.

### Önbellekleme {#caching}

Önbellekleme bir ara yazılım tarafından değil, akıcı arayüzün
`HttpCacheManager` bileşeni tarafından sağlanır. Çağrı başına
`.cache(...)` ile yapılandırın:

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

Oluşturduğu her akıcı arayüzün aynı önbelleği ve istatistikleri
kullanması için eşe paylaşılan bir `HttpCacheManager` bağlanabilir —
böylece **etikete** göre de geçersiz kılma yapabilirsiniz
(`invalidate()` metodunun dizi biçimi anahtarları değil, etiketleri
eşleştirir):

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **Not:** `createClient` içindeki `http.caching` / `http.cacheTTL`
> seçenekleri şu anda etkisizdir — temel `HttpClient` önbellekleme
> yapmaz. Yanıt önbelleklemesi için akıcı arayüzü (veya
> netron-react'ın sorgu önbelleğini — bkz. [Önbellekleme](./caching.md))
> kullanın.

`LRUCache` (`@omnitron-dev/netron-browser/utils` içinden), genel
amaçlı sınırlı bir önbellek yardımcı aracıdır — bir istek önbelleği
ara yazılımı değildir.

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

Devre kesici, `CircuitBreakerOptions` aracılığıyla bir `RetryManager`
üzerinde yapılandırılır ve eşe bağlanır:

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

Devre kesici açık olduğunda, soğuma süresi dolana kadar çağrılar hızla
bir `TitanError` ile (`code: ErrorCode.SERVICE_UNAVAILABLE`, mesaj
`"Circuit breaker is open"`) başarısız olur; soğuma süresinden sonra bir
yoklama çalışır ve başarılı olursa devre kesici kapanır. Ayrı bir
`CircuitOpenError` sınıfı yoktur — `e.code ===
ErrorCode.SERVICE_UNAVAILABLE` koşulunu kontrol edin.

## Kimlik doğrulama {#authentication}

Gerçek sınıf **`AuthenticationClient`** sınıfıdır
(`@omnitron-dev/netron-browser` içinden) — `AuthManager` diye bir
sınıf yoktur. Bir örnek oluşturun, bunu aktarım istemcisine bağlayın,
ardından `setAuth()` / `clearAuth()` / `logout()` ile yönetin:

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
  / `MemoryTokenStorage` (varsayılan) / `NoopTokenStorage` (çerez
  modu).
- **Otomatik yenileme** — `refreshConfig` aracılığıyla süre dolmadan
  önce bir yenileme zamanlar; `refreshToken()` eşzamanlı çağrıları
  birleştirir.
- **Sekmeler arası senkronizasyon** — bir sekmedeki oturum açma /
  oturum kapatma işlemi tüm açık sekmelere yayılır (`storage` olayı
  aracılığıyla).
- **Hareketsizlik zaman aşımı** — N ms boyunca etkinlik olmadığında
  otomatik `clearAuth()` çalıştırır (`inactivityConfig`).
- **Olaylar** — `auth.on('authenticated' | 'token-refreshed' |
  'unauthenticated' | 'error' | 'inactivity', cb)`.

Geçerli belirteci `auth.getToken()` (senkron, `string | undefined`)
ile okuyun ve durumu `auth.isAuthenticated()` ile kontrol edin.
Depolama arka uçları, belirteç aktarım yöntemleri ve çerez modu dahil
tam başvuru için [Kimlik Doğrulama](./auth.md) sayfasına bakın.

## Çoklu arka uç istemcisi {#multi-backend-client}

Uygulama birden fazla Netron sunucusuyla — örneğin kimlik için bir
tane, medya için bir tane, analitik için bir tane — iletişim
kurduğunda her birini bir `BackendClient` içine sarın ve havuzlayın:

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

Bir dize deseni glob olarak değil, ön ek olarak eşleşir; daha fazlası
için bir `RegExp` kullanabilirsiniz. Hiçbir kurala uymayan bir çağrı
hata fırlatmak yerine `defaultBackend` hedefine gider.

### Sağlık kontrolleri {#health-checks}

`enableHealthChecks` (varsayılan olarak kapalı) ve
`healthCheckInterval` (30 sn) havuzun arka uçlarını periyodik olarak
sorgulamasını sağlar. Sağlıksız bir arka uçtan otomatik yönlendirme
değişikliği yapılmaz — bir yük devretme haritası veya `onUnhealthy`
politikası yoktur; çalışmayan bir arka uca yapılan çağrı diğer tüm
çağrılar gibi başarısız olur.

Yönlendirme, arka uç başına kimlik doğrulama ve React sağlayıcısı
için → [Çoklu arka uç](./multi-backend.md).

## Hatalar {#errors}

Sunucu tarafındaki `TitanError` alt sınıfları istemciye aynı sınıf
olarak ulaşır — kablo formatı kurucu adını ve `code` değerini korur:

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

Tam kod başvurusu için → Bkz. [Titan / Hatalar kataloğu](../../titan/modules/errors-catalog.mdx).

## Alt yollar {#subpaths}

| Alt yol | İçerik |
| ------- | ------ |
| `@omnitron-dev/netron-browser` | `AuthenticationClient` ve belirteç depolama + aktarım yardımcıları dahil her şey |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | Yalnızca `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | Yalnızca `WebSocketClient` |
| `@omnitron-dev/netron-browser/middleware` | Tüm yerleşik ara yazılımlar |
| `@omnitron-dev/netron-browser/packet` | Kablo formatı yardımcıları (nadiren doğrudan kullanılır) |
| `@omnitron-dev/netron-browser/errors` | `TitanError` hiyerarşi yansıması |
| `@omnitron-dev/netron-browser/utils` | URL ayrıştırma, başlık normalleştirme, `LRUCache` |
| `@omnitron-dev/netron-browser/types` | Tüm genel tipler |

`/core`, `/core-tasks`, `/transport` veya `/routing` alt yolu yoktur —
bu satırlar pakette bulunmayan bir düzeni tanımlıyordu ve bunlardan
herhangi birini izleyen bir içe aktarma çözümlenemez. Bunların
adlandırdığı bileşenler kökte veya `/client` altındadır. Aynı şekilde
`AuthenticationClient` da bir `/auth` alt yolunda değil, kök
dizindedir.

## Performans özellikleri {#performance-characteristics}

| İşlem | Maliyet |
| ----- | ------- |
| Yerel ağ üzerinden HTTP RPC | 0.5–2 ms |
| Bağlantı sonrası WebSocket RPC | 0.1–0.5 ms |
| Soğuk başlangıçtan WS yeniden bağlantısı | 100 ms – 1 sn (geri çekilme süresine bağlı) |
| Önbelleğe alınmış çağrı (LRU isabeti) | ~0.01 ms (ağ yok) |
| Çağrı başına ara yazılım ek yükü | Kayıtlı ara yazılım başına ~0.05 ms |
| Vekil erişimi | Özellik okuma başına ~0.01 ms |

Paket boyutu: kök içe aktarma için gzip ile ~20–30 kB. Alt yol içe
aktarmaları yalnızca kullandığınız aktarım katmanını paketleyebilir
(yalnızca HTTP: ~12 kB).

## Örnekler {#examples}

Paket, `packages/netron-browser/examples/` altında şu konuları
kapsayan çalıştırılabilir örnekler içerir:

- Temel HTTP kullanımı
- WebSocket abonelikleri
- Kimlik doğrulama akışı
- Çoklu arka uç yönlendirmesi
- Özel ara yazılım

## En iyi uygulamalar {#best-practices}

- **Ham `invoke` yerine servis vekilleri kullanın.** Tipler uçtan uca
  aktarılır; yeniden düzenlemeler güvenli kalır.
- **Arka uç başına tek istemci.** Her render işleminde yeniden
  oluşturmayın — istemciye uzun ömürlü bir tekil nesne gibi davranın.
- **`AuthenticationClient` nesnesini bir kez bağlayın.** Sekmeler
  arası senkronizasyon, durumu `storage` olayı üzerinden paylaşmak için
  tek bir örnek gerektirir.
- **Yazmaları değil, eşgüçlü okumaları önbelleğe alın.** Değişiklik
  işlemleri önbelleğe almak yerine etikete göre geçersiz kılmalıdır.
- **Yeniden denemeden önce devre kesici.** `circuitBreaker` ile
  yapılandırılmış bir `RetryManager`, her denemeden önce devre
  kesiciyi kontrol eder; böylece tetiklenmiş bir devre kesici, yeniden
  deneme döngüsünün çalışmayan bir arka uca sürekli yüklenmesini
  önler.
- **`timeout` değerini açıkça ayarlayın.** Tarayıcı fetch
  varsayılanları fiilen zaman aşımı olmadan çalışır; temiz bir
  istemci deneyimi için bunları `TimeoutError` olarak yüzeye çıkarın.
- **Sınırlı yeniden bağlanma kullanın.** `maxReconnectAttempts`,
  kalıcı bir kesintiden sonra sekmelerin sonsuza dek bağlanmaya
  çalışmasını engeller.

## Kaçınılması gerekenler {#anti-patterns}

- **Belirteçleri hem çerezlerde hem localStorage'da saklamak.** Birini
  seçin. Siteler arası bağlamlar HttpOnly çerezlerle daha iyi çalışır;
  aynı site uygulamalar ise localStorage + `AuthenticationClient` ile
  daha iyi çalışır.
- **Çağrı başına yeni istemci oluşturmak.** Önbelleklemeyi
  etkisizleştirir, WebSocket yeniden bağlantısını aksatır ve bağlantı
  kaynaklarını boşa harcar.
- **`Error` sınıfını genel olarak yakalamak.** Tipli `code`
  bilgisini kaybedersiniz; her zaman `instanceof TitanError` kontrolü
  yapın.
- **`HttpClient` `retry` seçeneğini akıcı `.retry(...)` ile üst üste
  bindirmek.** Çift yeniden denemeler hata yükünü katlar; bir katman
  seçin.
- **`maxReconnectAttempts: Infinity`.** Gerçekten kapalı olan bir
  sunucu, her sekmeden sonsuza kadar açık bağlantı almaya devam eder.

## Ayrıca bakınız {#see-also}

- [netron-react](./react.md) — bu istemci üzerine kurulu React hook'ları
- [Titan / Netron](../../titan/netron.md) — sunucu tarafı
- [Titan / Hatalar kataloğu](../../titan/modules/errors-catalog.mdx) — tipli hatalar
- [Prism](../prism/index.md) — bu istemciyle eşleşen kullanıcı arayüzü bileşenleri

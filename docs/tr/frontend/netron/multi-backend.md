---
sidebar_position: 8
id: "tr/frontend/netron/multi-backend"
slug: "/tr/docs/frontend/netron/multi-backend"
title: "Çoklu Backend"
description: "Tek frontend, birden fazla Netron sunucusu — yönlendirme, hook'lar, bileşenler."
locale: "tr"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "bac53ce269ea8dc1"
---

# Çoklu Backend {#multi-backend}

Uygulama birden fazla Netron backend'i ile iletişim kurduğunda — fan-out mimarilerinde tipik olduğu üzere — tümü için tek bir istemci oluşturun ve bunu `MultiBackendProvider` bileşenine verin.

Bu istemcinin yapısından kaynaklanan ve örneklere geçmeden önce bilinmesi gereken iki nokta vardır. Backend'ler **tek bir `baseUrl` arkasında, yola (path) göre ayrılmış** olarak yer alır — her hostname için ayrı bir istemci değil, altında `/auth`, `/media`, `/streams` yollarını barındıran tek bir ağ geçidi söz konusudur. Ayrıca sağlayıcı (provider) istemciyi kendisi oluşturmaz: sizin oluşturduğunuz istemciyi alır; bu sayede aynı istemci ikinci bir yapılandırma gerekmeden React dışında (bir worker, bir SSR geçişi veya bir test içinde) da kullanılabilir.

## Kurulum {#setup}

```tsx
import {
  createMultiBackendClient,
  type MultiBackendClientEvent,
} from '@omnitron-dev/netron-browser/client/multi-backend';
import { MultiBackendProvider, useBackendService }
  from '@omnitron-dev/netron-react';

const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:    { path: '/auth' },
    media:   { path: '/media' },
    streams: { path: '/streams', transport: 'websocket' },
    reports: { path: '/reports', transport: 'http' },
  },
  defaultBackend: 'auth',
  routing: {
    services: { objects: 'media', transforms: 'media' },
    patterns: [
      { pattern: 'users',    backend: 'auth' },
      { pattern: 'sessions', backend: 'auth' },
      { pattern: /^events\./, backend: 'streams' },
    ],
  },
});

function App({ workspaceRevision }: { workspaceRevision: string }) {
  return (
    <MultiBackendProvider
      client={client}
      autoConnect
      cacheScope={workspaceRevision}
      cacheOptions={{ maxConcurrent: 16, maxQueued: 256 }}
    >
      <Outlet />
    </MultiBackendProvider>
  );
}
```

Dize (string) biçimindeki bir desen glob olarak değil **ön ek (prefix)** ile eşleşir — bkz. [Yönlendirme desenleri](#routing-patterns). Hiçbir desenle eşleşmeyen bir çağrı `defaultBackend`'e gider; hata fırlatmaz.

## Varsayılan backend {#default-backend}

`defaultBackend`, yönlendirilemeyen her çağrının düştüğü yerdir ve pratikte gereklidir — bu ayar olmadan yapılandırmadaki ilk backend kullanılır; bu da geri dönüş (fallback) davranışını anahtar sırasına bağımlı hale getirir.

```tsx
const client = createMultiBackendClient({
  baseUrl: '/api',
  backends: {
    main:  { path: '/main' },
    media: { path: '/media' },
  },
  defaultBackend: 'main',
  routing: { services: { objects: 'media' } },
});
```

Eşleşmeyen her şey `defaultBackend`'e yönlendirilir. Servislerin çoğu tek bir backend üzerinde yaşarken yalnızca birkaçının ayrıldığı durumlarda kullanışlıdır.

## Backend başına servis hook'ları {#per-backend-service-hooks}

```tsx
import { useBackendService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  const users = useBackendService<UserService>('auth', 'users');
  const { data } = users.getUser.useQuery([userId]);
  return data ? <div>{data.email}</div> : null;
}

function MediaPreview({ id }: { id: string }) {
  const media = useBackendService<MediaService>('media', 'objects');
  const { data } = media.getMetadata.useQuery([id]);
  return data ? <img src={data.thumbnailUrl} /> : null;
}
```

`useBackendService(backend, service)` belirli bir backend'i açıkça hedefler; yönlendiricinin (router) desen eşleştirmesi atlanır. `useBackend` veya `useBackendService`'e `autoConnect: true` geçirildiğinde, ilgili backend zaten bir bağlantı reddi hatası (`backendState?.error`) kaydetmişse otomatik bağlantı durur ve sonsuz yeniden bağlanma döngüleri önlenir; bir reddedilmeden sonra yeniden denemek için açıkça `connect()` çağrısı yapın.

## Yönlendirilmiş `useService` {#routed-useservice}

Yönlendirilmiş formu kullandığınızda yönlendirici, servis adından hangi backend'in kullanılacağını çözümler:

```tsx
import { useService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const users = useService<UserService>('users');
  const { data } = users.getUser.useQuery([userId]);
}
```

Yönlendirici tabanlı form önerilir — bileşenlerin bir servisin hangi backend üzerinde bulunduğunu bilmesi gerekmez; sözleşmeyi yönlendirme yapılandırması belirler.

## Backend başına hook'lar {#per-backend-hooks}

| Hook | Amaç |
| ---- | ---- |
| `useBackend(name)` | Ada göre tipli backend istemcisini alır |
| `useBackendConnectionState(name)` | Backend başına bağlantı durumunu döner |
| `useBackendService(backend, service)` | Belirli bir backend'den tipli servis alır |
| `useBackendQuery(backend, query)` | Belirli bir backend'e karşı sorgu çalıştırır |
| `useBackendMutation(backend, mutation)` | Belirli bir backend'e karşı mutasyon çalıştırır |
| `useAllBackendsConnected()` | Yalnızca tüm backend'ler bağlıysa `true` döner |
| `useAnyBackendConnected()` | En az bir backend bağlıysa `true` döner |
| `useMultiBackendContext()` / `useMultiBackend()` | Tam bağlam değeri (gelişmiş kullanım; `useMultiBackend` bir takma addır; güvenli null olabilir varyantlar `useMultiBackendContextSafe` / `useMultiBackendConnectionStateSafe` ve ham bağlamlar `MultiBackendContext` / `MultiBackendConnectionContext` de dışa aktarılır) |
| `useMultiBackendConnectionState()` | Tüm backend'lerin bağlantı durumlarını döner |

(`@omnitron-dev/netron-react/hooks` ayrıca varsayılan bağlam hook takma adları olan `useQueryDefault`, `useQueriesDefault`, `useInfiniteQueryDefault`, `useMutationDefault`, `useSubscriptionDefault` ve `useServiceDefault` hook'larını da dışa aktarır.)

## Bağlantıya duyarlı render {#connection-aware-rendering}

```tsx
import {
  BackendConnectionAware, BackendStatus, MultiBackendConnectionAware, RequireBackendConnection,
} from '@omnitron-dev/netron-react';

function Operations() {
  return (
    <>
      <RequireBackendConnection backend="media" fallback={<MediaOffline />}>
        <UploadForm />
      </RequireBackendConnection>
      <BackendConnectionAware backend="reports" connecting={<Spinner />}
        disconnected={<OfflineBanner />} error={(cause, retry) => <ErrorCard error={cause} onRetry={retry} />}>
        <Reports />
      </BackendConnectionAware>
      <MultiBackendConnectionAware backends={['auth', 'media']} requireAll disconnected={<OfflineBanner />}>
        <Dashboard />
      </MultiBackendConnectionAware>
      <MultiBackendConnectionAware backends={['auth-primary', 'auth-backup']} requireAll={false} disconnected={<OfflineBanner />}>
        <SignInButton />
      </MultiBackendConnectionAware>
      <BackendStatus backend="streams" showError />
    </>
  );
}
```

Sağlayıcıdaki her backend'i kontrol etmek için `RequireAllBackends` veya `RequireAnyBackend` kullanın. Adlandırılmış bir alt küme için `MultiBackendConnectionAware` bileşenine `backends` ve `requireAll` özelliklerini geçirin. Bağlantısız durum için bir fallback sağladığınızda, seçilen koşul karşılandığında alt bileşenleri (children) render edilir.

## Backend başına kimlik doğrulama {#per-backend-auth}

Bir backend'in `auth` alanı, önceden oluşturduğunuz bir `AuthenticationClient` örneğini veya istemcinin oluşturması için `AuthOptions` yapılandırmasını alır:

```tsx
import { AuthenticationClient, createMultiBackendClient } from '@omnitron-dev/netron-browser';

const jwtAuth = new AuthenticationClient();

const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:   { path: '/auth',   auth: jwtAuth },
    public: { path: '/public' },          // omit `auth` — no credentials sent
  },
  defaultBackend: 'auth',
});
```

Bir backend'in kimlik doğrulamasız çalışması için `auth` alanını hiç vermemeniz gerekir; `auth: false` gibi bir seçenek yoktur.

Backend'ler arasında bir `AuthenticationClient`'ı yalnızca aynı kimlik bilgilerini kabul ediyorlarsa paylaşın. Farklı kimlikler için ayrı istemciler atayın. Örnek, belirteci (token) bellekte tutar. Uygulama tarayıcıda kalıcılık gerektiriyorsa açık bir `LocalTokenStorage` bağdaştırıcısı kullanın.

## Sağlık kontrolleri {#health-checks}

İstemcinin altındaki katman olan `BackendPool`, backend'lerini yoklayabilir (poll): `enableHealthChecks` (varsayılan olarak kapalı) ve `healthCheckInterval` (30sn). Bunun sağladığı şey **yönlendirme değişimi değil, gözlemlenebilirliktir**.

Kütüphane içindeki hiçbir mekanizma ortaya çıkan bayrağı okumaz: `invoke(backend, service, method)` backend adını çağırandan alır, dolayısıyla sağlık sonucunun değiştireceği bir yönlendirme kararı yoktur. Tek tüketiciler genel `getHealthyBackends()` / `getUnhealthyBackends()` yöntemleridir — bunlar bir durum göstergesi için kullanışlıdır ve yük devretme (failover) mantığını kendinizin kuracağı yerdir.

Dolayısıyla yerleşik bir `failover` haritası, `onUnhealthy` politikası veya istek kuyruğu yoktur. Çökmüş bir backend'e yapılan çağrı diğer herhangi bir çağrı gibi başarısız olur.

### Adlandırılmış bir backend'i boşaltma {#draining-a-named-backend}

Bakım veya devre dışı bırakma sırasında devam eden çağrıların tamamlanmasına izin verirken belirli bir backend'e yeni RPC'leri duraklatmak için backend'i `draining: true` ile başlatın veya `client.setBackendDraining('core', true)` çağrısı yapın ve `client.getBackendStatus('core')` (`BackendAdmission`: `{ draining, inFlight }`) ile durumu kontrol edin:

- Yeni çağrılar (daha önce edinilmiş servis vekilleri üzerinden yapılanlar dahil) anında `TitanError` (`ErrorCode.SERVICE_UNAVAILABLE`, `details: { draining: true }`) ile reddedilir, HTTP kimlik doğrulama/ağ yeniden denemeleri durur ve backend `getHealthyBackends()` ile `ServiceRouter.isBackendAvailable()` sonuçlarından hariç tutulur.
- Adlandırılmış servisler **asla** başka bir backend'e yeniden yönlendirilmez.
- `removeBackend` ve `updateBackend`, elde tutulan vekillerin aynı ada sahip yeni bir backend üzerinde yeniden açılmaması için `destroy()` beklenmeden önce önceki havuz girdisini anında emekliye ayırır (`updateBackend`, `config.draining` verilmediği sürece `draining` durumunu korur).

### `MultiBackendProvider` altında WebSocket abonelikleri {#multi-backend-subscriptions}

`MultiBackendProvider` içinde [`useSubscription`](./react.md#usesubscription--live-data) kullanırken WebSocket etkin bir backend'i işaret eden `backend: '<ws-backend-name>'` seçeneğini geçirin (bu seçenek `MultiBackendProvider` altında zorunludur, tek backend'li `NetronProvider` altında yasaktır). İlgili backend tembel (lazy) başlatılıyorsa abonelik ilk `connect` işleminde otomatik olarak bağlanır.

:::note{title="Aynı seçenek sunucu tarafında farklı bir anlama gelir"}
`@omnitron-dev/titan` paketinin çoklu backend yapısı sağlığa göre yönlendirme yapar — sağlıksız olarak işaretlenen backend'leri atlar ve bir devre kesiciye (circuit breaker) sahiptir. Aynı monorepo içindeki iki pakette aynı seçenek adı bulunsa da tarayıcı tarafındaki sürüm hiçbir şeye kendisi karar vermez.
:::

## Paylaşılan önbellek {#shared-cache}

Sağlayıcının sorgu motoru, tüm backend'ler arasında paylaşılan ve `cacheOptions` (`QueryLimits`'i varsayılan `16` `maxConcurrent` ve varsayılan `256` `maxQueued` ile genişleten `MultiBackendQueryEngineConfig`) ile sınırlandırılmış tek bir `QueryCache` örneğine sahiptir. Önbellek anahtarları girdileri birbirinden ayırır — aynı servis adı birden fazla backend üzerinde bulunuyorsa backend adını anahtarın içine kodlayın (ör. `['auth', 'users', 'getUser', 'u_42']`).

`MultiBackendProvider`, `client.onQueryScopeChange` olayına abone olur (yapılandırılmış `AuthenticationClient` örneklerini ve backend yapılandırma değişikliklerini izler) ve ayrıca uygulama düzeyindeki sınırlar için açık bir `cacheScope?: string | number` prop'u kabul eder (örneğin bir kiracı, organizasyon veya izin revizyonu — asla token geçirmeyin). Kimlik doğrulama kapsamı veya `cacheScope` değiştiğinde sağlayıcı, aktarım bağlantılarını kesmeden veya yeniden açmadan yeni bir `MultiBackendQueryEngine` oluşturur (`pendingConnections` ve aktarım sahipliği kesinlikle `client`'a bağlı kalır).

Backend'ler arası geçersiz kılma (invalidation) — köprülenmiş istemci paylaşılan önbellek üzerinden geçersiz kılma uygular:

```tsx
import { useNetronClient } from '@omnitron-dev/netron-react';

function CacheManager() {
  const client = useNetronClient();
  return (
    <Button onClick={() => client.invalidateQueries({ queryKey: ['users'] })}>
      Refresh users everywhere
    </Button>
  );
}
```

## Backend havuzu (React olmadan) {#backend-pool-no-react}

Saf JS / web worker'lar / SSR için:

```typescript
import { createMultiBackendClient } from '@omnitron-dev/netron-browser';

// One gateway, several backends behind it — the model is a shared origin
// with a path per backend, not a client per host. That is what makes one
// auth client, one middleware chain and one set of shared options apply
// across all of them.
const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:    { path: '/auth' },
    media:   { path: '/media' },
    streams: { path: '/streams', transport: 'websocket' },
  },
  defaultBackend: 'auth',
  routing: {
    // Explicit mappings win over patterns.
    services: { objects: 'media' },
    // A string pattern is a PREFIX, not a glob — 'users' matches
    // `users`, `users.admin`, `usersLegacy`. Use a RegExp when you need
    // more than that.
    patterns: [
      { pattern: 'users',        backend: 'auth' },
      { pattern: /^events\./,    backend: 'streams' },
    ],
  },
});

const users = client.service<UserService>('users');
const user = await users.getUser('u_42');   // routed to 'auth'
```

Bir backend'e yönlendirme yerine adıyla ulaşmak için `client.backend('media')` çağrısı ilgili `BackendClient` örneğini döner. `createMultiBackendClient` / `MultiBackendClient` öğelerini `@omnitron-dev/netron-browser/client/multi-backend` alt yolundan (veya `BackendClient` öğesini `@omnitron-dev/netron-browser/client/backend` alt yolundan) içe aktarmak aktarım yüklemesini erteler; böylece yalnızca yapılandırılmış HTTP veya WebSocket istemci modülü ilk `connect()` / `invoke()` çağrısında dinamik olarak içe aktarılır, eşzamanlı başlatmalar paylaşılır ve önce `disconnect()` veya `destroy()` çalışırsa bekleyen içe aktarmalar iptal edilir (`DOMException('Backend disconnected', 'AbortError')`). Kurucu (constructor) kimliği kök, `/client`, `/client/backend` ve `/client/multi-backend` giriş noktaları arasında korunur. Alttaki katman olan `BackendPool` yalnızca kayıt defteridir: `get(name)`, `connect(name)`, `connectAll()` yöntemlerini sunar ve kendi başına bir yönlendirme yapmaz.

`MultiBackendProvider` aynı istemciyi alır — yönlendirme mantığı istemcide yaşar, sağlayıcı ise yalnızca React abonelik bağlantısını ekler. Bu ayrım, yukarıdaki istemcinin bir worker veya SSR geçişinde hiçbir değişiklik olmadan çalışabilmesinin nedenidir.

## Yönlendirme desenleri {#routing-patterns}

Glob değildir. Dize biçimindeki bir desen **ön ek** ile (veya bire bir) eşleşir; daha gelişmiş ifadeler için `RegExp` kullanılır. Desenler dizi sırasına göre denenir ve ilk eşleşen kazanır — uzunluk hiçbir rol oynamaz.

| Desen | Eşleşir | Eşleşmez |
| ----- | ------- | -------- |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | tam olarak bu ad ve bununla başlayan her şey | — |

`'users.*'`, `'*.public'` ve `'**'` burada sıradan dizelerdir: `*` karakterinin özel bir anlamı yoktur; bu nedenle `'users.*'` yalnızca kelimenin tam anlamıyla `users.*…` şeklinde adlandırılmış bir servisle eşleşir. "Geri kalan her şey" için `defaultBackend` değerini ayarlayın — geri dönüş hedefi budur ve açık bir eşleme ya da desen eşleşmediğinde devreye girer.

Çözümleme sırası: `routing.services` (bire bir eşleşme, doğrudan kazanır) → `routing.patterns` (sırasıyla) → `defaultBackend`.

Fonksiyon biçimi yoktur: `routing` yalnızca `services` ve `patterns` alır; bir ön ekin ifade edemediği her şey için kaçış yolu `RegExp` desenidir.

```typescript
routing: {
  patterns: [
    { pattern: /^Auth/,  backend: 'auth' },
    { pattern: /^Media/, backend: 'media' },
  ],
},
defaultBackend: 'default',
```

## Prism entegrasyonu {#prism-integration}

`@omnitron-dev/prism/netron`, `MultiBackendProvider` bileşenini doğrudan `@omnitron-dev/netron-react` paketinden (`createMultiBackendClient`, `useNetronSensitiveQuery`, `SensitiveQueryOptions`, `QueryCapacityError`, `QueryLimits` ve Netron hook'ları ile birlikte) Prism'in arayüz ve kimlik doğrulama koruma bileşenlerinin yanında tek bir içe aktarma yüzeyi olarak yeniden dışa aktarır:

```tsx
import { createMultiBackendClient, MultiBackendProvider }
  from '@omnitron-dev/prism/netron';

const client = createMultiBackendClient({
  baseUrl:        '',
  backends: {
    main:    { path: '/api/main' },
    storage: { path: '/api/storage' },
  },
  defaultBackend: 'main',
});

<MultiBackendProvider client={client} autoConnect>
  <Outlet />
</MultiBackendProvider>
```

Bu, `@omnitron-dev/netron-react` içindeki `MultiBackendProvider` ile bire bir aynı davranışa sahip doğrudan bir yeniden dışa aktarmadır — Prism tema ve ayarları için `<PrismProvider>` bileşenini ayrı olarak bağlayın.

## En iyi uygulamalar {#best-practices}

- **Uygulama başına tek bir `MultiBackendProvider`**, kök bileşende bağlanmalıdır.
- **Sözleşme yönlendirme yapılandırmasıdır.** Bileşenler hangi backend'e istek attıklarını bilmemelidir.
- **Backend sınırlarını mantıksal sorumluluklarla eşleştirin.** Keyfi olarak bölmeyin; yalnızca ölçekleme / sahiplik / yaşam döngüsü gerçekten farklılaştığında bölün.
- Fan-out mimarilerinde backend'ler arasında **paylaşılan `AuthenticationClient`** kullanın.
- Belirli bir backend'in ayakta olmasını gerektiren rotalar için **`RequireBackendConnection`** kullanın — hızlı hata veren (fail-fast) kullanıcı deneyimi, belirsiz bir yükleme durumundan daha iyidir.
- **Bir backend devre dışı kaldığında müdahale edebileceğiniz noktada bunu ele alın.** İstemci sağlıksız bir backend'den başka bir yere yeniden yönlendirme yapmaz; bu nedenle bir backend kapandığında ayakta kalması gereken bir bileşenin kendi fallback mekanizmasına sahip olması gerekir.

## Anti-pattern'ler {#anti-patterns}

- **Rota başına `MultiBackendProvider`.** Bağlantı paylaşımını ve önbelleği kaybeder; her rota değişiminde yeniden bağlanır.
- Fan-out mimarisinde **backend başına `AuthenticationClient`**. Birden fazla örnek, uyumsuz token'lar ve oturum kapatma işleminin yayılmamasına yol açar.
- **Her şeyi yakalayan (catch-all) bir desen.** Bunu yazabileceğiniz bir glob sözdizimi yoktur ve `defaultBackend` zaten geri dönüş hedefidir.
- **Bileşenlerde backend adlarını sabit kodlamak.** Bileşenlerin aktarım katmanından bağımsız kalması için (yönlendirilmiş) `useService` kullanın.

## Ayrıca bakınız {#see-also}

- [netron-react](./react.md) — tek backend karşılıkları
- [Kimlik doğrulama yöneticisi](./auth.md) — backend'ler arası paylaşılan kimlik doğrulama
- [Önbellekleme](./caching.md) — backend'ler arası paylaşılan önbellek
- [Aktarım katmanları](./transports.md) — backend başına aktarım yapılandırması

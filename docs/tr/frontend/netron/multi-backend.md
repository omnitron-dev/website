---
sidebar_position: 8
id: "tr/frontend/netron/multi-backend"
slug: "/tr/docs/frontend/netron/multi-backend"
title: "Çoklu arka uç"
description: "Tek ön yüz, birden çok Netron sunucusu — yönlendirme, hook'lar, bileşenler."
locale: "tr"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "c4bcf2ed3f196b59"
---

# Çoklu arka uç {#multi-backend}

Uygulama birden çok Netron arka ucuyla konuştuğunda — dağıtık (fan-out) mimarilerde yaygın olduğu gibi — hepsi için tek bir istemci oluşturun ve bunu `MultiBackendProvider` bileşenine verin.

Bu istemcinin yapısından iki önemli sonuç ortaya çıkar ve örneklere geçmeden önce bunları bilmek gerekir. Arka uçlar **tek bir `baseUrl` arkasında, yola (path) göre ayrılmış** olarak yer alır — her ana bilgisayar adı (hostname) için ayrı bir istemci yerine altında `/auth`, `/media`, `/streams` bulunan bir ağ geçidi kullanılır. Ayrıca sağlayıcı (provider) istemciyi kendisi oluşturmaz; sizin oluşturduğunuz istemciyi alır. Bu sayede aynı istemci, ikinci bir yapılandırmaya gerek kalmadan React dışında (bir worker, SSR aşaması veya test ortamında) da kullanılabilir.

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

Dize (string) deseni bir glob olarak değil, **ön ek (prefix)** ile eşleşir — bkz. [Yönlendirme desenleri](#routing-patterns). Hiçbir şeyle eşleşmeyen bir çağrı `defaultBackend` üzerine gider; hata fırlatmaz.

## Varsayılan arka uç {#default-backend}

`defaultBackend`, yönlendirilmeyen her çağrının düştüğü yerdir ve pratikte gereklidir — o olmadan yapılandırmadaki ilk arka uç kullanılır, bu da yedek davranışının anahtar sırasına bağımlı hale gelmesine yol açar.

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

Eşleşmeyen her şey `defaultBackend` adresine yönlendirilir. Çoğu servis tek bir arka uçta yer alıp yalnızca birkaçı ayrıldığında kullanışlıdır.

## Arka uca özel servis hook'ları {#per-backend-service-hooks}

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

`useBackendService(backend, service)` doğrudan belirli bir arka ucu hedefler; yönlendiricinin (router) desen eşleştirmesi atlanır. `useBackend` veya `useBackendService` hook'una `autoConnect: true` geçirildiğinde, söz konusu arka uç zaten bir bağlantı reddi hatası (`backendState?.error`) kaydetmişse otomatik bağlantı durdurularak sonsuz yeniden bağlanma döngüleri önlenir; bir reddin ardından yeniden denemek için açıkça `connect()` çağrısı yapın.

## Yönlendirilen `useService` {#routed-useservice}

`useService` tek arka uçlu `<NetronProvider>` bağlamlarını hedefler — bunu `<MultiBackendProvider>` içinde çağırmak başarısız olur çünkü `MultiBackendQueryEngine`, `invoke()` yöntemini sunmaz. `<MultiBackendProvider>` içinde belirli bir arka ucu hedeflerken `useBackendService(backend, service)` (veya `useBackendQuery` / `useBackendMutation`) kullanın ya da `useMultiBackend().client.service<T>(name)` üzerinden yönlendirici tarafından çözümlenmiş bir servis proxy'si alıp çağrısını `useQuery` / `useMutation` hook'larına geçirin:

```tsx
import { useMultiBackend, useQuery } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const { client } = useMultiBackend();
  const users = client.service<UserService>('users');
  const { data } = useQuery({
    queryKey: ['users', 'getUser', userId],
    queryFn: () => users.getUser(userId),
  });
}
```

`client.service<T>()` üzerinden yönlendirme yapmak bileşenleri arka uç adlarından bağımsız tutar — sözleşme olarak yönlendirme yapılandırması kalır.

## Arka uca özel hook'lar {#per-backend-hooks}

| Hook | Amaç |
| ---- | ---- |
| `useBackend(name)` | Ada göre tipli arka uç istemcisini alır |
| `useBackendConnectionState(name)` | Arka uca özel bağlantı durumu |
| `useBackendService(backend, service)` | Belirli bir arka uçtan tipli servis |
| `useBackendQuery(backend, query)` | Belirli bir arka uca karşı sorgu (query) |
| `useBackendMutation(backend, mutation)` | Belirli bir arka uca karşı mutasyon (mutation) |
| `useAllBackendsConnected()` | Yalnızca tüm arka uçlar bağlıysa true |
| `useAnyBackendConnected()` | En az bir arka uç bağlıysa true |
| `useMultiBackendContext()` / `useMultiBackend()` | Tam bağlam değeri (ileri düzey; `useMultiBackend` bir takma addır; güvenli null alabilen `useMultiBackendContextSafe` / `useMultiBackendConnectionStateSafe` varyantları ve ham `MultiBackendContext` / `MultiBackendConnectionContext` bağlamları da dışa aktarılır) |
| `useMultiBackendConnectionState()` | Tüm arka uçların bağlantı durumları |

(`@omnitron-dev/netron-react/hooks` ayrıca varsayılan bağlam hook takma adları olan `useQueryDefault`, `useQueriesDefault`, `useInfiniteQueryDefault`, `useMutationDefault`, `useSubscriptionDefault` ve `useServiceDefault` hook'larını da dışa aktarır.)

## Bağlantı duyarlı işleme {#connection-aware-rendering}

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

Sağlayıcıdaki her arka ucu kontrol etmek için `RequireAllBackends` veya `RequireAnyBackend` kullanın. Adlandırılmış bir alt küme için `MultiBackendConnectionAware` bileşenine `backends` ve `requireAll` prop'larını geçirin. Bağlantı kesildiğinde gösterilecek bir yedek (fallback) sağladığınızda, seçilen koşul karşılanır karşılanmaz alt bileşenleri (children) işlenir.

## Arka uca özel kimlik doğrulama {#per-backend-auth}

Bir arka ucun `auth` alanı, önceden oluşturduğunuz bir `AuthenticationClient` örneğini veya istemcinin bir tane oluşturması için `AuthOptions` seçeneklerini alır:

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

Bir arka ucun kimlik doğrulamasız çalışması için `auth` alanını belirtmeyin; `auth: false` diye bir seçenek yoktur.

Arka uçlar arasında bir `AuthenticationClient` örneğini yalnızca aynı kimlik bilgilerini kabul ettiklerinde paylaşın. Ayrı kimlikler için ayrı istemciler atayın. Örnek, belirteci (token) bellekte tutar. Uygulama tarayıcıda kalıcılık gerektiriyorsa açıkça bir `LocalTokenStorage` bağdaştırıcısı kullanın.

## Sağlık kontrolleri {#health-checks}

İstemcinin altındaki katman olan `BackendPool`, arka uçlarını yoklayabilir (poll): `enableHealthChecks` (varsayılan olarak kapalı) ve `healthCheckInterval` (30sn). Bunun sağladığı şey **otomatik geçiş değil, gözlemlenebilirliktir**.

Kütüphane içindeki hiçbir şey oluşan bayrağı okumaz: `invoke(backend, service, method)` arka uç adını çağırandan alır, dolayısıyla bir sağlık sonucunun değiştireceği bir yönlendirme kararı yoktur. Tek tüketiciler genel `getHealthyBackends()` / `getUnhealthyBackends()` yöntemleridir — bunlar bir durum göstergesi için ve yük devretme (failover) mantığını kendiniz kurmanız için kullanışlıdır.

Dolayısıyla `failover` haritası, `onUnhealthy` politikası ve istek kuyruğu yoktur. Kapalı olan bir arka uca yapılan çağrı, diğer tüm çağrılar gibi başarısız olur.

### Adlandırılmış bir arka ucu boşaltma {#draining-a-named-backend}

Bakım veya kullanımdan kaldırma sırasında devam eden çağrıların tamamlanmasına izin verirken belirli bir arka uca yönelik yeni RPC'leri duraklatmak için arka ucu `draining: true` ile başlatın ya da `client.setBackendDraining('core', true)` çağrısı yapıp `client.getBackendStatus('core')` (`BackendAdmission`: `{ draining, inFlight }`) durumunu kontrol edin:

- Yeni çağrılar (daha önce edinilmiş servis proxy'leri üzerinden yapılanlar dahil) hemen `TitanError` (`ErrorCode.SERVICE_UNAVAILABLE`, `details: { draining: true }`) ile reddedilir, HTTP kimlik doğrulama/ağ yeniden denemeleri durdurulur ve arka uç `getHealthyBackends()` ile `ServiceRouter.isBackendAvailable()` kapsamından çıkarılır.
- Adlandırılmış servisler **asla** başka bir arka uca yeniden yönlendirilmez.
- `BackendPool.removeBackend` ve `BackendPool.updateBackend`, elde tutulan proxy'lerin aynı ada sahip yedek bir arka uç üzerinde yeniden açılmasını önlemek için `destroy()` işlemini beklemeden hemen önce önceki havuz girdisini emekliye ayırır (`updateBackend`, `config.draining` sağlanmadıkça `draining` durumunu korur).

### `MultiBackendProvider` altında WebSocket abonelikleri {#multi-backend-subscriptions}

`MultiBackendProvider` içinde [`useSubscription`](./react.md#usesubscription--live-data) kullanırken, WebSocket etkin bir arka ucu işaret eden `backend: '<ws-backend-name>'` parametresini geçirin (bu parametre `MultiBackendProvider` altında zorunludur, tek arka uçlu `NetronProvider` altında yasaktır). Bu arka uç tembel (lazy) olarak başlatılırsa, abonelik ilk `connect` işleminde otomatik olarak bağlanır.

:::note{title="Aynı seçenek sunucuda farklı bir anlama gelir"}
`@omnitron-dev/titan` paketinin çoklu arka uç yapısı sağlığa göre yönlendirme yapar — sağlıksız olarak işaretlenen arka uçları atlar ve bir devre kesiciye (circuit breaker) sahiptir. Aynı monorepo'daki iki pakette tek bir seçenek adı bulunur ve tarayıcı tarafındaki paket bu seçenekle hiçbir karar vermez.
:::

## Paylaşılan önbellek {#shared-cache}

Sağlayıcının sorgu motoru, tüm arka uçlar arasında paylaşılan ve `cacheOptions` (`QueryLimits` arayüzünü varsayılan `16` `maxConcurrent` ve varsayılan `256` `maxQueued` değerleriyle genişleten `MultiBackendQueryEngineConfig`) ile sınırlandırılan tek bir `QueryCache` örneğine sahiptir. Önbellek anahtarları girdileri birbirinden ayırır — aynı servis adı birden çok arka uçta bulunuyorsa arka ucu anahtarın içine kodlayın (ör. `['auth', 'users', 'getUser', 'u_42']`).

`MultiBackendProvider`, `client.onQueryScopeChange` olayına abone olur (yapılandırılmış `AuthenticationClient` örneklerini ve arka uç yapılandırma değişikliklerini izler) ve ayrıca uygulama düzeyindeki sınırlar (kiracı, organizasyon veya izin revizyonu gibi — asla belirteç geçirmeyin) için açık bir `cacheScope?: string | number` prop'u kabul eder. Kimlik doğrulama kapsamı veya `cacheScope` değiştiğinde sağlayıcı, aktarım bağlantılarını kesmeden veya yeniden açmadan yeni bir `MultiBackendQueryEngine` oluşturur (`pendingConnections` ve aktarım sahipliği sıkı sıkıya `client` nesnesine bağlı kalır).

Arka uçlar arası geçersiz kılma — köprülenmiş (bridged) istemci paylaşılan önbellek üzerinden geçersiz kılar:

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

## Arka uç havuzu (React olmadan) {#backend-pool-no-react}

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

Bir arka uca yönlendirme yerine adıyla ulaşmak için `client.backend('media')` ilgili `BackendClient` örneğini döndürür. `@omnitron-dev/netron-browser/client/multi-backend` yolundan `createMultiBackendClient` / `MultiBackendClient` (veya `@omnitron-dev/netron-browser/client/backend` yolundan `BackendClient`) içe aktarmak aktarım yüklemesini erteler; böylece ilk `connect()` / `invoke()` çağrısında yalnızca yapılandırılmış HTTP veya WebSocket istemci modülü dinamik olarak içe aktarılır, eşzamanlı başlatma paylaşılır ve eğer `disconnect()` ya da `destroy()` daha önce çalışırsa bekleyen içe aktarmalar sonlandırılır (`DOMException('Backend disconnected', 'AbortError')`). Yapıcı (constructor) kimliği kök, `/client`, `/client/backend` ve `/client/multi-backend` giriş noktaları arasında korunur. Alt katmandaki `BackendPool` ise kendi yönlendirmesi olmayan salt kayıt defteridir: `get(name)`, `connect(name)`, `connectAll()`.

`MultiBackendProvider` bu aynı istemciyi alır — yönlendirme istemci içinde yaşar, sağlayıcı ise React abonelik bağlantısını ekler. Bu ayrım sayesinde yukarıdaki istemci bir worker'da veya SSR aşamasında hiçbir değişiklik yapılmadan çalışır.

## Yönlendirme desenleri {#routing-patterns}

Glob değildir. Bir dize deseni **ön ek** ile (veya birebir) eşleşir; daha ifadeli her şey için `RegExp` kullanılır. Desenler dizi sırasıyla denenir ve ilk eşleşen kazanır — uzunluğun bir rolü yoktur.

| Desen | Eşleşir | Eşleşmez |
| ----- | ------- | -------- |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | tam olarak bu ad ve bununla başlayan her şey | — |

`'users.*'`, `'*.public'` ve `'**'` burada sıradan dizelerdir: `*` karakterinin özel bir anlamı yoktur, bu yüzden `'users.*'` yalnızca adı birebir `users.*…` ile başlayan bir servisle eşleşir. "Diğer her şey" için `defaultBackend` ayarlayın — yedek mekanizma budur ve açık bir eşleme veya desen eşleşmediğinde devreye girer.

Çözümleme sırası: `routing.services` (birebir eşleşme, doğrudan kazanır) → `routing.patterns` (sırayla) → `defaultBackend`.

İşlev (function) biçimi yoktur: `routing` yalnızca `services` ve `patterns` alır ve bir ön ekin ifade edemediği her şey için kaçış yolu `RegExp` desenidir.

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

`@omnitron-dev/prism/netron` paketi, Prism'in arayüz ve kimlik doğrulama koruma (auth-guard) bileşenlerinin yanında tek bir içe aktarma yüzeyi olarak `MultiBackendProvider` bileşenini doğrudan `@omnitron-dev/netron-react` paketinden (`createMultiBackendClient`, `useNetronSensitiveQuery`, `SensitiveQueryOptions`, `QueryCapacityError`, `QueryLimits` ve Netron hook'larıyla birlikte) yeniden dışa aktarır:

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

`@omnitron-dev/netron-react` paketindeki `MultiBackendProvider` ile birebir aynı davranışa sahip doğrudan bir yeniden dışa aktarmadır — Prism tema ve ayarları için `<PrismProvider>` bileşenini ayrı olarak bağlayın (mount edin).

## En iyi uygulamalar {#best-practices}

- **Uygulama başına tek `MultiBackendProvider`**, köke (root) yerleştirilmiş olarak.
- **Sözleşme yönlendirme yapılandırmasıdır.** Bileşenler hangi arka uca istek attıklarını bilmemelidir.
- **Arka uç sınırlarını mantıksal sorumluluklarla eşleştirin.** Rastgele bölmeyin; yalnızca ölçeklendirme / sahiplik / yaşam döngüsü gerçekten farklılaştığında ayırın.
- Dağıtık (fan-out) mimarilerde arka uçlar arasında **paylaşılan `AuthenticationClient`**.
- Belirli bir arka ucun ayakta olmasını gerektiren rotalar için **`RequireBackendConnection`** — hızlı hata veren (fail-fast) kullanıcı deneyimi, belirsiz yüklenme durumundan iyidir.
- **Bir arka ucun çökmesini müdahale edebileceğiniz yerde ele alın.** İstemci sağlıksız bir arka uçtan uzağa yönlendirme yapmaz; bu nedenle bir arka uç devre dışı kaldığında ayakta kalması gereken bileşen kendi yedek davranışına sahip olmalıdır.

## Anti-pattern'ler {#anti-patterns}

- **Rota başına `MultiBackendProvider`.** Bağlantı paylaşımını ve önbelleği kaybettirir; her rota değişiminde yeniden bağlanır.
- Dağıtık (fan-out) bir mimaride **arka uca özel `AuthenticationClient`**. Birden çok örnek oluşur, belirteçler (token) uyumsuzlaşır ve çıkış yapma (sign-out) işlemi yayılmaz.
- **Her şeyi yakalayan (catch-all) bir desen.** Bunu yazabileceğiniz bir glob yoktur ve `defaultBackend` zaten yedek mekanizmadır.
- **`MultiBackendProvider` içinde `useService` çağırmak veya bileşenler genelinde arka uç adlarını sabit kodlamak.** `useService` yalnızca tek arka uçlu `<NetronProvider>` içindir; `<MultiBackendProvider>` içinde `useMultiBackend().client.service<T>(name)` üzerinden yönlendirme yapın ya da arka uç adlarını `useBackendService` sarmalayan alan (domain) hook'larında merkezileştirin.

## Ayrıca bakınız {#see-also}

- [netron-react](./react.md) — tek backend karşılıkları
- [Kimlik doğrulama yöneticisi](./auth.md) — backend'ler arasında paylaşılan kimlik doğrulama
- [Önbellekleme](./caching.md) — backend'ler arasında paylaşılan önbellek
- [Aktarımlar](./transports.md) — backend başına aktarım

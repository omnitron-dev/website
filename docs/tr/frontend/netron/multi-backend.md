---
sidebar_position: 8
id: "tr/frontend/netron/multi-backend"
slug: "/tr/docs/frontend/netron/multi-backend"
title: "Çoklu arka uç"
description: "Tek ön yüz, birden fazla Netron sunucusu — yönlendirme, hook'lar, bileşenler."
locale: "tr"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "57ad42965d2df352"
---

# Çoklu arka uç {#multi-backend}

Uygulama birden fazla Netron arka ucuyla iletişim kurduğunda — fan-out (dağıtık çağrı) mimarisinde tipik bir durumdur — hepsi için bir istemci oluşturun ve bunu `MultiBackendProvider` bileşenine verin.

Bu istemcinin yapısından iki sonuç ortaya çıkar ve örneklere geçmeden önce bunları bilmek faydalıdır. Arka uçlar **yola göre ayrılmış tek bir `baseUrl`** arkasında yaşar — her ana bilgisayar adı için ayrı bir istemci yerine altında `/auth`, `/media`, `/streams` yollarını barındıran bir ağ geçidi gibi. Ayrıca sağlayıcı istemciyi kendisi oluşturmaz: sizin oluşturduğunuz istemciyi alır; bu sayede aynı istemci, ikinci bir yapılandırmaya gerek kalmadan React dışında da (bir worker, bir SSR geçişi, bir test) kullanılabilir.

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

Bir dize deseni glob olarak değil, **ön ek (prefix)** ile eşleşir — bkz. [Yönlendirme desenleri](#routing-patterns). Hiçbir şeyle eşleşmeyen bir çağrı `defaultBackend` üzerine gider; hata fırlatmaz.

## Varsayılan arka uç {#default-backend}

`defaultBackend`, yönlendirilmemiş her şeyin ulaştığı yerdir ve pratikte gereklidir — bu ayar olmadan yapılandırmadaki ilk arka uç kullanılır, bu da yedek hedefin anahtar sırasına bağlı olmasına yol açar.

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

Eşleşmeyen her şey `defaultBackend` hedefine yönlendirilir. Çoğu servisin tek bir arka uçta bulunduğu ve birkaçının ayrıldığı durumlarda kullanışlıdır.

## Arka uç bazlı servis hook'ları {#per-backend-service-hooks}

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

`useBackendService(backend, service)` doğrudan belirli bir arka ucu hedefler; yönlendiricinin desen eşleştirmesi atlanır. `useBackend` veya `useBackendService` hook'una `autoConnect: true` geçirildiğinde, söz konusu arka uç daha önce bir bağlantı reddi hatası (`backendState?.error`) kaydetmişse otomatik bağlantı durur ve sonsuz yeniden bağlanma döngüleri engellenir; bir reddin ardından yeniden denemek için doğrudan `connect()` çağrısı yapın.

## Yönlendirilmiş `useService` {#routed-useservice}

Yönlendirilmiş biçimi kullandığınızda, yönlendirici arka ucu servis adından çözümler:

```tsx
import { useService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const users = useService<UserService>('users');
  const { data } = users.getUser.useQuery([userId]);
}
```

Yönlendirici tabanlı biçim önerilir — bileşenlerin bir servisin hangi arka uçta bulunduğunu bilmesi gerekmez; sözleşme yönlendirme yapılandırmasıdır.

## Arka uç bazlı hook'lar {#per-backend-hooks}

| Hook | Amaç |
| ---- | ---- |
| `useBackend(name)` | Ada göre tipli arka uç istemcisini alın |
| `useBackendConnectionState(name)` | Arka uç bazlı bağlantı durumu |
| `useBackendService(backend, service)` | Belirli bir arka uçtan tipli servis |
| `useBackendQuery(backend, query)` | Belirli bir arka uca karşı sorgu |
| `useBackendMutation(backend, mutation)` | Belirli bir arka uca karşı mutasyon |
| `useAllBackendsConnected()` | Ancak ve ancak tüm arka uçlar bağlıysa `true` |
| `useAnyBackendConnected()` | Ancak ve ancak en az bir arka uç bağlıysa `true` |
| `useMultiBackendContext()` / `useMultiBackend()` | Tam bağlam değeri (ileri düzey; `useMultiBackend` bir takma addır; güvenli null olabilen varyantlar `useMultiBackendContextSafe` / `useMultiBackendConnectionStateSafe` ve ham bağlamlar `MultiBackendContext` / `MultiBackendConnectionContext` de dışa aktarılır) |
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

Sağlayıcıdaki her arka ucu kontrol etmek için `RequireAllBackends` veya `RequireAnyBackend` kullanın. Adlandırılmış bir alt küme için `MultiBackendConnectionAware` bileşenine `backends` ve `requireAll` özelliklerini geçirin. Bağlantısı kesilmiş bir yedek görünüm (fallback) sağladığınızda, seçilen koşul karşılandığı anda alt bileşenleri işlenir.

## Arka uç bazlı kimlik doğrulama {#per-backend-auth}

Bir arka ucun `auth` alanı, önceden oluşturduğunuz bir `AuthenticationClient` örneğini ya da istemcinin oluşturması için `AuthOptions` yapılandırmasını alır:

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

`auth` alanını belirtmemek bir arka ucun kimlik doğrulamasız çalışmasını sağlar; `auth: false` diye bir seçenek yoktur.

Bir `AuthenticationClient` örneğini arka uçlar arasında yalnızca aynı kimlik bilgilerini kabul ettiklerinde paylaşın. Ayrı kimliklere ayrı istemciler atayın. Örnek, belirteci (token) bellekte tutar. Uygulama tarayıcıda kalıcılık gerektiriyorsa açık bir `LocalTokenStorage` bağdaştırıcısı kullanın.

## Sağlık kontrolleri {#health-checks}

İstemcinin altındaki katman olan `BackendPool`, arka uçlarını yoklayabilir: `enableHealthChecks` (varsayılan olarak kapalıdır) ve `healthCheckInterval` (30 sn). Bunun sağladığı şey **yönlendirme değişimi değil, gözlemlenebilirliktir**.

Kütüphane içinde hiçbir şey ortaya çıkan bayrağı okumaz: `invoke(backend, service, method)` arka uç adını çağırandan alır; dolayısıyla bir sağlık sonucunun değiştireceği bir yönlendirme kararı yoktur. Tek tüketiciler herkese açık `getHealthyBackends()` / `getUnhealthyBackends()` metotlarıdır — bir durum göstergesi için kullanışlıdır ve yük devretme (failover) mantığını kendiniz kuracağınız yerdir.

Yani `failover` eşlemesi, `onUnhealthy` politikası ve istek kuyruğu yoktur. Çökmüş bir arka uca yapılan çağrı, diğer tüm çağrılar gibi başarısız olur.

:::note{title="Aynı seçenek sunucu tarafında farklı bir anlama gelir"}
`@omnitron-dev/titan` paketinin çoklu arka uç yapısı sağlığa göre yönlendirme yapar — sağlıksız olarak işaretlenen arka uçları atlar ve bir devre kesiciye (circuit breaker) sahiptir. Aynı monorepo içindeki iki pakette tek seçenek adı vardır ve tarayıcı tarafındaki paket bu konuda hiçbir karar vermez.
:::

## Paylaşılan önbellek {#shared-cache}

Sağlayıcının sorgu motoru, tüm arka uçlar arasında paylaşılan tek bir `QueryCache` örneğine sahiptir ve `cacheOptions` (`QueryLimits` arayüzünü varsayılan `16` olan `maxConcurrent` ve varsayılan `256` olan `maxQueued` ile genişleten `MultiBackendQueryEngineConfig`) ile sınırlandırılır. Önbellek anahtarları girdileri birbirinden ayırır — aynı servis adı birden fazla arka uçta bulunuyorsa arka ucu anahtarın içine kodlayın (ör. `['auth', 'users', 'getUser', 'u_42']`).

`MultiBackendProvider`, `client.onQueryScopeChange` olayına abone olur (yapılandırılmış `AuthenticationClient` örneklerini ve arka uç yapılandırma değişikliklerini izler) ve ayrıca uygulama düzeyindeki sınırlar için açık bir `cacheScope?: string | number` özelliği kabul eder (örneğin bir kiracı, organizasyon veya izin revizyonu — asla belirteç geçirmeyin). Kimlik doğrulama kapsamı ya da `cacheScope` değiştiğinde sağlayıcı, aktarım bağlantılarını kesmeden veya yeniden açmadan yeni bir `MultiBackendQueryEngine` oluşturur (`pendingConnections` ve aktarım sahipliği kesin olarak `client` nesnesine bağlı kalır).

Çapraz arka uç geçersiz kılma (invalidation) — köprülenen istemci paylaşılan önbellek üzerinden geçersiz kılma yapar:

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

Bir arka uca yönlendirme yerine adıyla ulaşmak için `client.backend('media')` çağrısı onun `BackendClient` örneğini döndürür. `createMultiBackendClient` / `MultiBackendClient` sembollerini `@omnitron-dev/netron-browser/client/multi-backend` alt yolundan (veya `BackendClient` sembolünü `@omnitron-dev/netron-browser/client/backend` alt yolundan) içe aktarmak aktarım yüklemesini erteler; böylece yalnızca yapılandırılan HTTP veya WebSocket istemci modülü ilk `connect()` / `invoke()` çağrısında dinamik olarak içe aktarılır, eşzamanlı başlatmayı paylaşır ve önce `disconnect()` veya `destroy()` çalışırsa bekleyen içe aktarmaları (`DOMException('Backend disconnected', 'AbortError')`) sonlandırır. Kurucu (constructor) kimliği kök, `/client`, `/client/backend` ve `/client/multi-backend` arasında korunur. Altındaki katman olan `BackendPool` yalnızca kayıt defteridir: `get(name)`, `connect(name)`, `connectAll()`, kendi başına hiçbir yönlendirme yapmaz.

`MultiBackendProvider` bu aynı istemciyi alır — yönlendirme istemcide yaşar, sağlayıcı React abonelik bağlantısını ekler. Bu ayrım, yukarıdaki istemcinin bir worker veya SSR geçişinde değişiklik olmadan çalışabilmesinin nedenidir.

## Yönlendirme desenleri {#routing-patterns}

Glob değildir. Bir dize deseni **ön ekle** (veya birebir) eşleşir; daha kapsamlı ifadeler için `RegExp` kullanılır. Desenler dizi sırasıyla denenir ve ilk eşleşme kazanır — uzunluğun bir önemi yoktur.

| Desen | Eşleşir | Eşleşmez |
| ----- | ------- | -------- |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | birebir bu ad ve bununla başlayan her şey | — |

`'users.*'`, `'*.public'` ve `'**'` burada sıradan dizelerdir: `*` karakterinin özel bir anlamı yoktur, dolayısıyla `'users.*'` yalnızca kelimesi kelimesine `users.*…` adındaki bir servisle eşleşir. "Diğer her şey" için `defaultBackend` ayarlayın — yedek hedef budur ve açık bir eşleme veya eşleşen bir desen olmadığında devreye girer.

Çözümleme sırası: `routing.services` (birebir, doğrudan kazanır) → `routing.patterns` (sırayla) → `defaultBackend`.

Fonksiyon biçimi yoktur: `routing` yalnızca `services` ve `patterns` alır ve bir ön ekin ifade edemediği her şey için kaçış yolu `RegExp` desenidir.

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

`@omnitron-dev/prism/netron`, `MultiBackendProvider` bileşenini doğrudan `@omnitron-dev/netron-react` paketinden (`createMultiBackendClient`, `useNetronSensitiveQuery`, `SensitiveQueryOptions`, `QueryCapacityError`, `QueryLimits` ve Netron hook'larıyla birlikte) Prism'in arayüz ve kimlik doğrulama koruma bileşenlerinin yanında tek bir içe aktarma yüzeyi olarak yeniden dışa aktarır:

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

`@omnitron-dev/netron-react` paketindeki `MultiBackendProvider` ile birebir aynı davranışa sahip doğrudan bir yeniden dışa aktarmadır — Prism tema ve ayarları için `<PrismProvider>` bileşenini ayrı olarak bağlayın.

## En iyi uygulamalar {#best-practices}

- **Uygulama başına tek `MultiBackendProvider`**, kök düzeyde bağlanmalıdır.
- **Sözleşme yönlendirme yapılandırmasıdır.** Bileşenler hangi arka uca istek attıklarını bilmemelidir.
- **Arka uç sınırlarını mantıksal sorumluluklara göre belirleyin.** Keyfi olarak bölmeyin; ölçekleme / sahiplik / yaşam döngüsü gerçekten farklılaştığında ayırın.
- Fan-out mimarilerinde arka uçlar arasında **paylaşılan `AuthenticationClient`**.
- Belirli bir arka ucun ayakta olmasını gerektiren rotalar için **`RequireBackendConnection`** — hızlı başarısız olan (fail-fast) kullanıcı deneyimi, belirsiz bir yükleme durumundan daha iyidir.
- **Bir arka ucun çökmesini müdahale edebileceğiniz yerde yönetin.** İstemci sağlıksız bir arka uçtan uzağa yeniden yönlendirme yapmaz; bu nedenle bir arka uç devre dışı kaldığında ayakta kalması gereken bir bileşenin kendi yedek mekanizmasına sahip olması gerekir.

## Kaçınılması gereken kalıplar {#anti-patterns}

- **Rota bazlı `MultiBackendProvider`.** Bağlantı paylaşımını ve önbelleği kaybeder; her rota değişiminde yeniden bağlanır.
- Fan-out mimarisinde **arka uç bazlı `AuthenticationClient`**. Birden fazla örnek oluşur, belirteçler uyumsuzlaşır, oturum kapatma diğerlerine yayılmaz.
- **Her şeyi yakalayan bir desen.** Bunu yazabileceğiniz bir glob yoktur ve `defaultBackend` zaten yedek olarak görev yapar.
- **Bileşenlerde arka uç adlarını sabit kodlamak.** Bileşenlerin aktarımdan bağımsız kalması için (yönlendirilmiş) `useService` kullanın.

## Ayrıca bkz. {#see-also}

- [netron-react](./react.md) — tek arka uçlu karşılıkları
- [Kimlik doğrulama yöneticisi](./auth.md) — arka uçlar arasında paylaşılan kimlik doğrulama
- [Önbellekleme](./caching.md) — arka uçlar arasında paylaşılan önbellek
- [Aktarımlar](./transports.md) — arka uç bazlı aktarım

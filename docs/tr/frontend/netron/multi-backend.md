---
sidebar_position: 8
id: "tr/frontend/netron/multi-backend"
slug: "/tr/docs/frontend/netron/multi-backend"
title: "Çoklu arka uç"
description: "Tek ön yüz, birden fazla Netron sunucusu — yönlendirme, hook'lar, bileşenler."
locale: "tr"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "d56c856310254e5c"
---

# Çoklu arka uç {#multi-backend}

Uygulama birden fazla Netron arka ucuyla iletişim kurduğunda — fan-out mimarilerinde yaygın bir durumdur — hepsi için tek bir istemci oluşturun ve bunu `MultiBackendProvider` bileşenine verin.

Bu istemcinin yapısından kaynaklanan ve örneklere geçmeden önce bilinmesinde fayda olan iki nokta vardır. Arka uçlar **tek bir `baseUrl` arkasında, yol ile ayrılmış olarak** yer alır — her ana bilgisayar adı için ayrı bir istemci yerine, altında `/auth`, `/media`, `/streams` yollarını barındıran bir ağ geçidi söz konusudur. Ayrıca sağlayıcı (provider) istemciyi kendisi oluşturmaz; sizin oluşturduğunuz istemciyi alır. Bu sayede aynı istemci, ikinci bir yapılandırmaya gerek kalmadan React dışında da (bir worker, SSR geçişi veya test ortamında) kullanılabilir.

## Kurulum {#setup}

```tsx
import { createMultiBackendClient } from '@omnitron-dev/netron-browser';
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

Bir string desen glob olarak değil, **ön ek (prefix)** ile eşleşir — bkz. [Yönlendirme desenleri](#routing-patterns). Hiçbir desenle eşleşmeyen çağrılar `defaultBackend` hedefine gider; hata fırlatmaz.

## Varsayılan arka uç {#default-backend}

Yönlendirilmeyen her şey `defaultBackend` hedefine düşer ve pratikte tanımlanması gereklidir — bu ayar olmadığında yapılandırmadaki ilk arka uç kullanılır; bu da geri dönüş (fallback) davranışını anahtar sırasına bağımlı hale getirir.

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

Eşleşmeyen her çağrı `defaultBackend` hedefine yönlendirilir. Servislerin çoğu tek bir arka uçta yer alıp yalnızca birkaçı ayrıştırıldığında kullanışlıdır.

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

`useBackendService(backend, service)` belirli bir arka ucu açıkça hedefler; yönlendiricinin (router) desen eşleştirmesi atlanır. `useBackend` veya `useBackendService` hook'larına `autoConnect: true` geçirildiğinde, söz konusu arka uç halihazırda bir bağlantı reddi hatası (`backendState?.error`) kaydetmişse otomatik bağlantı durur ve sonsuz yeniden bağlanma döngüleri engellenir; bir reddin ardından yeniden denemek için açıkça `connect()` çağrısı yapın.

## Yönlendirilmiş `useService` {#routed-useservice}

Yönlendirilmiş biçimi kullandığınızda, yönlendirici servis adından arka ucu kendisi çözer:

```tsx
import { useService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const users = useService<UserService>('users');
  const { data } = users.getUser.useQuery([userId]);
}
```

Yönlendirici tabanlı biçim önerilir — bileşenlerin bir servisin hangi arka uçta bulunduğunu bilmesi gerekmez; sözleşmeyi yönlendirme yapılandırması belirler.

## Arka uca özel hook'lar {#per-backend-hooks}

| Hook | Amaç |
| ---- | ---- |
| `useBackend(name)` | Ada göre tipli arka uç istemcisini alır |
| `useBackendConnectionState(name)` | Arka uca özel bağlantı durumunu döndürür |
| `useBackendService(backend, service)` | Belirli bir arka uçtan tipli servis alır |
| `useBackendQuery(backend, query)` | Belirli bir arka uca karşı sorgu çalıştırır |
| `useBackendMutation(backend, mutation)` | Belirli bir arka uca karşı mutasyon çalıştırır |
| `useAllBackendsConnected()` | Yalnızca tüm arka uçlar bağlıysa true döndürür |
| `useAnyBackendConnected()` | En az bir arka uç bağlıysa true döndürür |
| `useMultiBackendContext()` | Tam bağlam (context) değerini döndürür (ileri düzey) |
| `useMultiBackendConnectionState()` | Tüm arka uçların bağlantı durumlarını döndürür |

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

Sağlayıcıdaki her arka ucu kontrol etmek için `RequireAllBackends` veya `RequireAnyBackend` kullanın. Adlandırılmış bir alt küme için `MultiBackendConnectionAware` bileşenine `backends` ve `requireAll` prop'larını geçirin. Bağlantısı kesik durum için bir fallback sağladığınızda, seçilen koşul karşılandığı anda alt bileşenleri render edilir.

## Arka uca özel kimlik doğrulama {#per-backend-auth}

Bir arka ucun `auth` alanı, halihazırda oluşturduğunuz bir `AuthenticationClient` örneğini veya istemcinin kendisinin oluşturması için `AuthOptions` yapılandırmasını alır:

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

Bir arka ucun kimlik doğrulamasız çalışması için `auth` alanını belirtmemeniz gerekir; `auth: false` diye bir seçenek yoktur.

Bir `AuthenticationClient` örneğini arka uçlar arasında yalnızca aynı kimlik bilgilerini kabul ediyorlarsa paylaşın. Farklı kimlikler için ayrı istemciler atayın. Örnek, token'ı bellekte tutmaktadır. Uygulama tarayıcıda kalıcı depolama gerektiriyorsa açıkça bir `LocalTokenStorage` bağdaştırıcısı kullanın.

## Sağlık kontrolleri {#health-checks}

İstemcinin altındaki katman olan `BackendPool`, arka uçlarını yoklayabilir: `enableHealthChecks` (varsayılan olarak kapalıdır) ve `healthCheckInterval` (30sn). Bunun sağladığı şey **gözlemlenebilirliktir, geçiş (switching) değil**.

Kütüphane içindeki hiçbir yapı ortaya çıkan bayrağı okumaz: `invoke(backend, service, method)` arka uç adını çağırandan alır; dolayısıyla bir sağlık kontrolü sonucunun değiştireceği bir yönlendirme kararı yoktur. Tek tüketiciler herkese açık `getHealthyBackends()` / `getUnhealthyBackends()` metodlarıdır — bir durum göstergesi oluşturmak ve yük devretme (failover) mantığını kendiniz kurmak için kullanışlıdır.

Dolayısıyla `failover` haritası, `onUnhealthy` politikası ve istek kuyruğu yoktur. Çökmüş bir arka uca yapılan çağrı, diğer tüm çağrılar gibi başarısız olur.

:::note{title="Aynı seçenek sunucu tarafında farklı bir anlama gelir"}
`@omnitron-dev/titan` paketinin çoklu arka uç yapısı sağlık durumuna göre yönlendirme yapar — sağlıksız olarak işaretlenen arka uçları atlar ve bir devre kesiciye (circuit breaker) sahiptir. Aynı monorepo içindeki iki pakette aynı seçenek adı kullanılır, ancak tarayıcı tarafındaki paket bu seçenekle hiçbir yönlendirme kararı vermez.
:::

## Paylaşılan önbellek {#shared-cache}

Sağlayıcının sorgu motoru, her arka uç arasında paylaşılan ve `cacheOptions` (`maxConcurrent` varsayılanı `16`, `maxQueued` varsayılanı `256` olacak şekilde `QueryLimits` arayüzünü genişleten `MultiBackendQueryEngineConfig`) ile sınırlandırılan tek bir `QueryCache` örneğine sahiptir. Önbellek anahtarları girdileri birbirinden ayırt eder — aynı servis adı birden fazla arka uçta bulunuyorsa arka ucu anahtarın içine kodlayın (ör. `['auth', 'users', 'getUser', 'u_42']`).

`MultiBackendProvider`, `client.onQueryScopeChange` olayına abone olur (yapılandırılmış `AuthenticationClient` örneklerini ve arka uç yapılandırma değişikliklerini izler) ve ayrıca uygulama düzeyindeki sınırlar (örneğin bir kiracı, organizasyon veya izin revizyonu — kesinlikle token geçirmeyin) için açık bir `cacheScope?: string | number` prop'u kabul eder. Kimlik doğrulama kapsamı veya `cacheScope` değiştiğinde sağlayıcı, aktarım bağlantılarını kesmeden veya yeniden açmadan yeni bir `MultiBackendQueryEngine` oluşturur (`pendingConnections` ve aktarım sahipliği kesin olarak `client` nesnesine bağlı kalır).

Arka uçlar arası önbellek geçersiz kılma (invalidation) — köprülenmiş istemci, paylaşılan önbellek üzerinde geçersiz kılma işlemi yapar:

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

Bir arka uca yönlendirme yerine adıyla ulaşmak için `client.backend('media')` çağrısı ilgili `BackendClient` nesnesini döndürür. Alt katmandaki `BackendPool` yalnızca kayıt defteridir: `get(name)`, `connect(name)`, `connectAll()` metodlarını sunar ve kendi başına yönlendirme yapmaz.

`MultiBackendProvider` da aynı istemciyi alır — yönlendirme mantığı istemcinin içinde yaşar, sağlayıcı yalnızca React abonelik bağlantısını ekler. Bu ayrım sayesinde yukarıdaki istemci bir worker içinde veya bir SSR geçişinde değişiklik gerektirmeden çalışır.

## Yönlendirme desenleri {#routing-patterns}

Glob değildir. Bir string desen **ön ek (prefix)** ile (veya birebir) eşleşir; daha gelişmiş ifadeler için `RegExp` kullanılır. Desenler dizi sırasına göre denenir ve ilk eşleşen kazanır — uzunluğun bir önemi yoktur.

| Desen | Eşleşir | Eşleşmez |
| ----- | ------- | -------- |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | tam olarak bu ad ve bununla başlayan her şey | — |

`'users.*'`, `'*.public'` ve `'**'` burada sıradan string'lerdir: `*` karakterinin özel bir anlamı yoktur; bu nedenle `'users.*'` yalnızca kelimenin tam anlamıyla `users.*…` ile başlayan bir servisle eşleşir. "Diğer her şey" için `defaultBackend` değerini ayarlayın — geri dönüş (fallback) budur ve açık bir eşleme ya da desen eşleşmediğinde devreye girer.

Çözümleme sırası: `routing.services` (birebir eşleşme, doğrudan kazanır) → `routing.patterns` (sırayla) → `defaultBackend`.

Fonksiyon biçimi yoktur: `routing` yalnızca `services` ve `patterns` alır; ön ek ile ifade edilemeyen her durum için kaçış yolu `RegExp` desenidir.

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

`@omnitron-dev/prism/netron`, Prism'in kullanıcı arayüzü ve kimlik doğrulama koruma bileşenlerinin yanında tek bir içe aktarma yüzeyi sunmak için `MultiBackendProvider` bileşenini doğrudan `@omnitron-dev/netron-react` paketinden (`createMultiBackendClient`, `QueryCapacityError`, `QueryLimits` ve Netron hook'ları ile birlikte) yeniden dışa aktarır:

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

Bu, `@omnitron-dev/netron-react` içindeki `MultiBackendProvider` ile birebir aynı davranışa sahip doğrudan bir aktarımdır — Prism tema ve ayarları için `<PrismProvider>` bileşenini ayrı olarak bağlayın.

## En iyi uygulamalar {#best-practices}

- **Uygulama başına tek `MultiBackendProvider`**, kök bileşene bağlanır.
- **Sözleşme, yönlendirme yapılandırmasıdır.** Bileşenler hangi arka uca istek attığını bilmemelidir.
- **Arka uç sınırlarını mantıksal sorumluluklarla eşleştirin.** Keyfi olarak bölmeyin; ölçekleme, sahiplik veya yaşam döngüsü gerçekten farklılaştığında bölün.
- Fan-out mimarilerinde arka uçlar arasında **paylaşılan `AuthenticationClient`** kullanın.
- Belirli bir arka ucun ayakta olmasını gerektiren rotalar için **`RequireBackendConnection`** kullanın — hızlı hata veren (fail-fast) kullanıcı deneyimi, belirsiz yükleme durumlarından iyidir.
- **Bir arka ucun çökmesini, aksiyon alabileceğiniz noktada ele alın.** İstemci sağlıksız bir arka uçtan başka bir yere yeniden yönlendirme yapmaz; bu nedenle bir arka ucun devreden çıkmasına dayanması gereken bileşenin kendi geri dönüş mekanizması olmalıdır.

## Kaçınılması gereken kalıplar {#anti-patterns}

- **Rota başına `MultiBackendProvider`.** Bağlantı ve önbellek paylaşımını kaybeder; her rota değişiminde yeniden bağlanır.
- Fan-out mimarisinde **arka uca özel `AuthenticationClient`**. Birden fazla örnek, uyumsuz token'lar oluşturur ve oturum kapatma diğerlerine yayılmaz.
- **Her şeyi yakalayan (catch-all) bir desen.** Bunu yazabileceğiniz bir glob desteği yoktur ve `defaultBackend` zaten bu geri dönüş işlevini görür.
- **Bileşenlerde arka uç adlarını sabit kodlamak.** Bileşenlerin aktarım katmanından bağımsız kalması için (yönlendirilmiş) `useService` kullanın.

## Ayrıca bkz. {#see-also}

- [netron-react](./react.md) — tek arka uçlu eşdeğerleri
- [Auth yöneticisi](./auth.md) — arka uçlar arasında paylaşılan kimlik doğrulama
- [Önbellekleme](./caching.md) — arka uçlar arasında paylaşılan önbellek
- [Aktarım katmanları](./transports.md) — arka uca özel aktarım

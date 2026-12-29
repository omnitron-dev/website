---
sidebar_position: 8
id: "tr/frontend/netron/multi-backend"
slug: "/tr/docs/frontend/netron/multi-backend"
title: "Çoklu Arka Uç"
description: "Tek ön yüz, birden fazla Netron sunucusu — yönlendirme, hook'lar ve bileşenler."
locale: "tr"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "654edd3a933c7fb5"
---

# Çoklu arka uç {#multi-backend}

Uygulama birden fazla Netron arka ucuyla konuştuğunda — dağıtık (fan-out) bir mimaride yaygın olduğu gibi — tümü için tek bir istemci oluşturup bunu `MultiBackendProvider` bileşenine verin.

Bu istemcinin yapısından kaynaklanan ve örneklere geçmeden önce bilinmesi gereken iki önemli nokta vardır. Arka uçlar **tek bir `baseUrl` arkasında, yola (path) göre ayrılmış** şekilde konumlanır — yani her sunucu adı için ayrı bir istemci değil, altında `/auth`, `/media`, `/streams` yollarını barındıran tek bir ağ geçidi söz konusudur. Ayrıca provider istemciyi kendisi oluşturmaz; sizin oluşturduğunuz istemciyi alır. Bu sayede aynı istemci, ikinci bir yapılandırmaya ihtiyaç duymadan React dışında da (bir worker, bir SSR geçişi veya bir test içinde) kullanılabilir.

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

Bir dize deseni glob olarak değil, **ön ek (prefix)** ile eşleşir — bkz. [Yönlendirme desenleri](#routing-patterns). Hiçbir desenle eşleşmeyen bir çağrı `defaultBackend`'e gider; hata fırlatmaz.

## Varsayılan arka uç {#default-backend}

`defaultBackend`, yönlendirilmemiş her çağrının düştüğü yerdir ve pratikte zorunludur — o olmadan yapılandırmadaki ilk arka uç kullanılır; bu da geri dönüş (fallback) davranışının anahtar sırasına bağlı hale gelmesine yol açar.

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

Eşleşmeyen her şey `defaultBackend`'e yönlendirilir. Servislerin çoğunun tek bir arka uçta yer aldığı ve yalnızca birkaçının ayrıldığı durumlarda kullanışlıdır.

## Arka uca özgü servis hook'ları {#per-backend-service-hooks}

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

`useBackendService(backend, service)` belirli bir arka uca doğrudan hitap eder; yönlendiricinin desen eşleştirmesi atlanır. `useBackend` veya `useBackendService`'e `autoConnect: true` geçirildiğinde, söz konusu arka uç zaten bir bağlantı reddi hatası (`backendState?.error`) kaydetmişse otomatik bağlantı durur; böylece sonsuz yeniden bağlanma döngüleri önlenir. Bir reddin ardından yeniden denemek için açıkça `connect()` çağırın.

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

Yönlendirici tabanlı biçim önerilir — bileşenlerin bir servisin hangi arka uçta bulunduğunu bilmesi gerekmez; sözleşme, yönlendirme yapılandırmasıdır.

## Arka uca özgü hook'lar {#per-backend-hooks}

| Hook | Amaç |
| ---- | ---- |
| `useBackend(name)` | Ada göre tipli arka uç istemcisini alır |
| `useBackendConnectionState(name)` | Arka uca özgü bağlantı durumu |
| `useBackendService(backend, service)` | Belirli bir arka uçtan tipli servis |
| `useBackendQuery(backend, query)` | Belirli bir arka uca karşı sorgu |
| `useBackendMutation(backend, mutation)` | Belirli bir arka uca karşı mutasyon |
| `useAllBackendsConnected()` | Yalnızca tüm arka uçlar bağlıysa true |
| `useAnyBackendConnected()` | En az bir arka uç bağlıysa true |
| `useMultiBackendContext()` | Tam bağlam değeri (ileri düzey) |
| `useMultiBackendConnectionState()` | Tüm arka uçların bağlantı durumları |

## Bağlantı durumuna duyarlı render {#connection-aware-rendering}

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

Sağlayıcıdaki her arka ucu kontrol etmek için `RequireAllBackends` veya `RequireAnyBackend` kullanın. Adlandırılmış bir alt küme için `MultiBackendConnectionAware` bileşenine `backends` ve `requireAll` geçirin. Bağlantısız durum için bir geri dönüş (fallback) sağladığınızda, seçilen koşul karşılandığı anda alt bileşenleri render edilir.

## Arka uca özgü kimlik doğrulama {#per-backend-auth}

Bir arka ucun `auth` seçeneği, önceden oluşturduğunuz bir `AuthenticationClient` örneğini ya da istemcinin kendi başına oluşturabilmesi için `AuthOptions` yapılandırmasını alır:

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

Bir arka ucun kimlik doğrulamasız çalışması için `auth` alanının belirtilmemesi gerekir; `auth: false` diye bir seçenek yoktur.

Bir `AuthenticationClient` örneğini arka uçlar arasında yalnızca aynı kimlik bilgilerini kabul ettiklerinde paylaşın. Ayrı kimlikler için ayrı istemciler atayın. Örnek, belirteci (token) bellekte tutar. Uygulama tarayıcıda kalıcılık gerektiriyorsa açıkça bir `LocalTokenStorage` bağdaştırıcısı kullanın.

## Sağlık kontrolleri {#health-checks}

İstemcinin altındaki katman olan `BackendPool`, arka uçlarını yoklayabilir: `enableHealthChecks` (varsayılan olarak kapalı) ve `healthCheckInterval` (30sn). Bunun sağladığı şey **gözlemlenebilirliktir, yönlendirme değişikliği değil**.

Kütüphane içindeki hiçbir yapı ortaya çıkan bu bayrağı okumaz: `invoke(backend, service, method)` arka uç adını çağırandan alır; dolayısıyla bir sağlık kontrolü sonucunun değiştirebileceği bir yönlendirme kararı yoktur. Tek tüketiciler herkese açık `getHealthyBackends()` / `getUnhealthyBackends()` metotlarıdır — durum göstergesi oluşturmak ve yük devretmeyi (failover) kendiniz kurgulamak için kullanışlıdır.

Dolayısıyla bir `failover` haritası, `onUnhealthy` politikası veya istek kuyruğu yoktur. Çökmüş bir arka uca yapılan çağrı, diğer herhangi bir çağrı gibi başarısız olur.

:::note{title="Aynı seçenek sunucuda farklı bir anlama gelir"}
`@omnitron-dev/titan` paketindeki çoklu arka uç gerçekten sağlık durumuna göre yönlendirme yapar — sağlıksız olarak işaretlenen arka uçları atlar ve bir devre kesiciye (circuit breaker) sahiptir. Aynı monorepo içinde tek seçenek adı, iki farklı paket; tarayıcı tarafındaki ise hiçbir şeye karar vermeyen taraftır.
:::

## Paylaşılan önbellek {#shared-cache}

Sağlayıcının sorgu motoru, tüm arka uçlar arasında paylaşılan ve `cacheOptions` (`QueryLimits`'i varsayılan `16` olan `maxConcurrent` ve varsayılan `256` olan `maxQueued` ile genişleten `MultiBackendQueryEngineConfig`) ile sınırlandırılan tek bir `QueryCache` örneğine sahiptir. Önbellek anahtarları girdileri birbirinden ayırır — aynı servis adı birden fazla arka uçta bulunuyorsa arka ucu anahtarın içine kodlayın (ör. `['auth', 'users', 'getUser', 'u_42']`).

`MultiBackendProvider`, `client.onQueryScopeChange` olayına abone olur (yapılandırılmış `AuthenticationClient` örneklerini ve arka uç yapılandırma değişikliklerini izler) ve ayrıca uygulama düzeyindeki sınırlar için açık bir `cacheScope?: string | number` prop'u kabul eder (kiracı, organizasyon veya izin revizyonu gibi — kesinlikle belirteç geçirmeyin). Kimlik doğrulama kapsamı veya `cacheScope` değiştiğinde sağlayıcı, aktarım bağlantılarını kesmeden veya yeniden açmadan yeni bir `MultiBackendQueryEngine` oluşturur (`pendingConnections` ve aktarım sahipliği kesinlikle `client`'a bağlı kalır).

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

Bir arka uca yönlendirme yerine adıyla ulaşmak için `client.backend('media')` ilgili `BackendClient` örneğini döndürür. `createMultiBackendClient` / `MultiBackendClient` öğelerini `@omnitron-dev/netron-browser/client/multi-backend` altından (veya `BackendClient` öğesini `@omnitron-dev/netron-browser/client/backend` altından) içe aktarmak, aktarım katmanı yüklemesini erteler; böylece yalnızca yapılandırılmış HTTP veya WebSocket istemci modülü ilk `connect()` / `invoke()` çağrısında dinamik olarak içe aktarılır, eşzamanlı başlatmalar paylaşılır ve önce `disconnect()` veya `destroy()` çalışırsa bekleyen içe aktarmalar sonlandırılır (`DOMException('Backend disconnected', 'AbortError')`). Kurucu (constructor) kimliği kök, `/client`, `/client/backend` ve `/client/multi-backend` yolları boyunca korunur. Altındaki katman olan `BackendPool` yalnızca bir kayıt defteridir: `get(name)`, `connect(name)`, `connectAll()` sunar ve kendi başına yönlendirme yapmaz.

`MultiBackendProvider` aynı istemciyi alır — yönlendirme istemci içinde yaşar, sağlayıcı ise React abonelik yapıştırıcısını ekler. Bu ayrım sayesinde yukarıdaki istemci bir worker veya SSR geçişi içinde hiç değiştirilmeden çalışır.

## Yönlendirme desenleri {#routing-patterns}

Glob değildir. Bir dize deseni **ön ekle** (veya birebir) eşleşir; daha kapsamlı ifadeler için `RegExp` kullanılır. Desenler dizi sırasıyla denenir ve ilk eşleşen kazanır — uzunluğun bir etkisi yoktur.

| Desen | Eşleşir | Eşleşmez |
| ----- | ------- | -------- |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | birebir bu ad ve bununla başlayan her şey | — |

`'users.*'`, `'*.public'` ve `'**'` burada sıradan dizelerdir: `*` karakterinin özel bir anlamı yoktur; bu nedenle `'users.*'` yalnızca kelimenin tam anlamıyla `users.*…` ile başlayan bir servisle eşleşir. "Diğer her şey" için `defaultBackend` tanımlayın — bu bir geri dönüş (fallback) yoludur ve hiçbir açık eşleme ya da desen eşleşmediğinde devreye girer.

Çözümleme sırası: `routing.services` (birebir eşleşme, doğrudan kazanır) → `routing.patterns` (sırayla) → `defaultBackend`.

Fonksiyon biçimi yoktur: `routing` yalnızca `services` ve `patterns` alır ve bir ön ekin ifade edemediği her durum için `RegExp` deseni kaçış yoludur.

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

`@omnitron-dev/prism/netron`, `MultiBackendProvider`'ı (birlikte `createMultiBackendClient`, `useNetronSensitiveQuery`, `SensitiveQueryOptions`, `QueryCapacityError`, `QueryLimits` ve Netron hook'larıyla) Prism'in arayüz ve kimlik doğrulama koruma bileşenlerinin yanında tek bir içe aktarma yüzeyi olarak doğrudan `@omnitron-dev/netron-react` paketinden yeniden dışa aktarır:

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

`@omnitron-dev/netron-react` içindeki `MultiBackendProvider` ile birebir aynı davranışa sahip doğrudan bir yeniden dışa aktarmadır — Prism temalandırması ve ayarları için `<PrismProvider>` bileşenini ayrı olarak bağlayın.

## En iyi uygulamalar {#best-practices}

- **Uygulama başına tek `MultiBackendProvider`**, kök bileşene bağlanır.
- **Sözleşme, yönlendirme yapılandırmasıdır.** Bileşenler hangi arka uca istek attıklarını bilmemelidir.
- **Arka uç sınırlarını mantıksal sorumluluk alanlarıyla eşleştirin.** Keyfi olarak bölmeyin; ölçekleme / sahiplik / yaşam döngüsü gerçekten farklılaştığında ayırın.
- Dağıtık (fan-out) mimarilerde arka uçlar arasında **paylaşılan `AuthenticationClient`** kullanın.
- Belirli bir arka ucun ayakta olmasını gerektiren rotalar için **`RequireBackendConnection`** kullanın — hızlı hata veren kullanıcı deneyimi, belirsiz yüklenme durumlarından iyidir.
- **Bir arka ucun çökmesini müdahale edebileceğiniz yerde ele alın.** İstemci sağlıksız bir arka uçtan uzağa yeniden yönlendirme yapmaz; bu nedenle bir arka uç devre dışı kaldığında ayakta kalması gereken bileşenin kendi geri dönüş (fallback) mekanizmasına sahip olması gerekir.

## Kaçınılması gereken desenler {#anti-patterns}

- **Rota başına `MultiBackendProvider`.** Bağlantı paylaşımını ve önbelleği kaybeder; her rota değişiminde yeniden bağlanır.
- Dağıtık (fan-out) bir mimaride **arka uca özgü `AuthenticationClient`**. Birden fazla örnek, uyumsuz belirteçler (token) ve çıkış işleminin yayılmaması sorunlarına yol açar.
- **Her şeyi yakalayan (catch-all) bir desen.** Bunu yazabileceğiniz bir glob yoktur ve `defaultBackend` zaten geri dönüş yoludur.
- **Bileşenlerin içine arka uç adlarını sabit kodlamak.** Bileşenlerin aktarım katmanından bağımsız kalması için (yönlendirilmiş) `useService` kullanın.

## Ayrıca bakınız {#see-also}

- [netron-react](./react.md) — tek arka uçlu karşılıkları
- [Kimlik doğrulama yöneticisi](./auth.md) — arka uçlar arasında paylaşılan kimlik doğrulama
- [Önbellekleme](./caching.md) — arka uçlar arasında paylaşılan önbellek
- [Aktarım katmanları](./transports.md) — arka uç başına aktarım katmanı

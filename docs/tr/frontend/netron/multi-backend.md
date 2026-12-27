---
sidebar_position: 8
id: "tr/frontend/netron/multi-backend"
slug: "/tr/docs/frontend/netron/multi-backend"
title: "Çoklu arka uç"
description: "Tek ön yüz, birden fazla Netron sunucusu — yönlendirme, hook'lar, bileşenler."
locale: "tr"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "afb47bc04ce00130"
---

# Çoklu arka uç {#multi-backend}

Uygulama birden fazla Netron arka ucuyla iletişim kurduğunda — fan-out mimarisinde yaygın bir durumdur — tümü için bir istemci oluşturun ve bunu `MultiBackendProvider` bileşenine verin.

Bu istemcinin yapısından iki sonuç çıkar ve örneklere geçmeden önce bunları bilmekte fayda vardır. Arka uçlar, her ana bilgisayar adı için ayrı bir istemci yerine, **tek bir `baseUrl` arkasında yol (path) ile ayrılmış şekilde** yer alır — örneğin altında `/auth`, `/media`, `/streams` yollarını barındıran bir ağ geçidi gibi. Ayrıca sağlayıcı istemciyi kendisi oluşturmaz; sizin oluşturduğunuz istemciyi alır. Bu sayede aynı istemci, ikinci bir yapılandırmaya gerek kalmadan React dışında da (bir worker, bir SSR geçişi veya bir test içinde) kullanılabilir.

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

function App() {
  return (
    <MultiBackendProvider client={client} autoConnect>
      <Outlet />
    </MultiBackendProvider>
  );
}
```

Bir dize deseni glob olarak değil, **ön ek (prefix)** ile eşleşir — bkz. [Yönlendirme desenleri](#routing-patterns). Hiçbir şeyle eşleşmeyen bir çağrı `defaultBackend` üzerine gider; hata fırlatmaz.

## Varsayılan arka uç {#default-backend}

`defaultBackend`, yönlendirilmeyen her şeyin düştüğü yerdir ve pratikte gereklidir — o olmadan yapılandırmadaki ilk arka uç kullanılır; bu da geri dönüş (fallback) davranışının anahtar sırasına bağlı olmasına yol açar.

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

Eşleşmeyen her şey `defaultBackend` üzerine yönlendirilir. Çoğu servisin tek bir arka uçta bulunduğu ve yalnızca birkaçının ayrıldığı durumlarda kullanışlıdır.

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

`useBackendService(backend, service)` doğrudan belirli bir arka ucu hedefler; yönlendiricinin desen eşleştirmesi atlanır.

## Yönlendirmeli `useService` {#routed-useservice}

Yönlendirmeli biçimi kullandığınızda, yönlendirici servis adından arka ucu kendisi çözümler:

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
| `useBackend(name)` | Ada göre tiplenmiş arka uç istemcisini alır |
| `useBackendConnectionState(name)` | Arka uca özel bağlantı durumu |
| `useBackendService(backend, service)` | Belirli bir arka uçtan tiplenmiş servis |
| `useBackendQuery(backend, query)` | Belirli bir arka uca karşı sorgu |
| `useBackendMutation(backend, mutation)` | Belirli bir arka uca karşı mutasyon |
| `useAllBackendsConnected()` | Yalnızca tüm arka uçlar bağlıysa true |
| `useAnyBackendConnected()` | En az bir arka uç bağlıysa true |
| `useMultiBackendContext()` | Tam bağlam (context) değeri (ileri düzey) |
| `useMultiBackendConnectionState()` | Tüm arka uçların bağlantı durumları |

## Bağlantı durumuna duyarlı işleme {#connection-aware-rendering}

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

Sağlayıcıdaki her arka ucu kontrol etmek için `RequireAllBackends` veya `RequireAnyBackend` kullanın. Adlandırılmış bir alt küme için `MultiBackendConnectionAware` bileşenine `backends` ve `requireAll` geçirin. Bağlantısız durum için bir geri dönüş (fallback) sağladığınızda, seçilen koşul karşılandığı anda alt bileşenler işlenir.

## Arka uca özel kimlik doğrulama {#per-backend-auth}

Bir arka ucun `auth` alanı, önceden oluşturduğunuz bir `AuthenticationClient` örneğini veya istemcinin bir tane oluşturması için `AuthOptions` yapılandırmasını alır:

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

Bir arka ucun kimlik doğrulamasız çalışması için `auth` alanını belirtmemek gerekir; `auth: false` diye bir seçenek yoktur.

Bir `AuthenticationClient` örneğini arka uçlar arasında yalnızca aynı kimlik bilgilerini kabul ettiklerinde paylaşın. Ayrı kimlikler için ayrı istemciler atayın. Örnek, belirteci (token) bellekte tutar. Uygulama tarayıcıda kalıcılık gerektiriyorsa açıkça bir `LocalTokenStorage` bağdaştırıcısı (adapter) kullanın.

## Sağlık kontrolleri {#health-checks}

İstemcinin altındaki katman olan `BackendPool`, arka uçlarını yoklayabilir: `enableHealthChecks` (varsayılan olarak kapalı) ve `healthCheckInterval` (30 sn). Bunun sağladığı şey **anahtarlama (switching) değil, gözlemlenebilirliktir**.

Kütüphane içinde ortaya çıkan bayrağı okuyan hiçbir şey yoktur: `invoke(backend, service, method)` arka uç adını çağırandan alır; dolayısıyla bir sağlık sonucunun değiştirebileceği bir yönlendirme kararı bulunmaz. Tek tüketiciler herkese açık `getHealthyBackends()` / `getUnhealthyBackends()` metotlarıdır — durum göstergesi için kullanışlıdır ve yük devretme (failover) mantığını kendiniz kuracağınız yerdir.

Bu nedenle `failover` haritası, `onUnhealthy` ilkesi veya istek kuyruğu yoktur. Çökmüş bir arka uca yapılan çağrı, diğer tüm çağrılar gibi başarısız olur.

:::note{title="Aynı seçenek sunucuda farklı bir anlama gelir"}
`@omnitron-dev/titan` paketinin çoklu arka ucu sağlık durumuna göre yönlendirme yapar — sağlıksız olarak işaretlenen arka uçları atlar ve bir devre kesiciye (circuit breaker) sahiptir. Aynı monorepo içinde tek bir seçenek adı, iki farklı paket vardır; tarayıcı tarafındaki paket hiçbir şeye karar vermez.
:::

## Paylaşılan önbellek {#shared-cache}

Sağlayıcının sorgu motoru, her arka uç arasında paylaşılan tek bir QueryCache'e sahiptir. Önbellek anahtarları girdileri birbirinden ayırır — aynı servis adı birden fazla arka uçta bulunuyorsa anahtarın içine arka ucu da kodlayın (ör. `['auth', 'users', 'getUser', 'u_42']`).

Arka uçlar arası önbellek geçersiz kılma — köprülenmiş istemci, paylaşılan önbellek üzerinden geçersiz kılar:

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

Yönlendirme yerine ada göre bir arka uca ulaşmak için `client.backend('media')` kendi `BackendClient` örneğini döndürür. Alttaki katman olan `BackendPool` yalnızca kayıt defteridir: `get(name)`, `connect(name)`, `connectAll()`; kendi yönlendirmesi yoktur.

`MultiBackendProvider` bu aynı istemciyi alır — yönlendirme istemcide yaşar, sağlayıcı ise React abonelik yapıştırıcısını ekler. Bu ayrım sayesinde yukarıdaki istemci bir worker veya SSR geçişi içinde hiç değiştirilmeden çalışır.

## Yönlendirme desenleri {#routing-patterns}

Glob değildir. Bir dize deseni **ön ek (prefix)** ile (veya tam olarak) eşleşir; daha kapsamlı ifadeler için `RegExp` kullanılır. Desenler dizi sırasına göre denenir ve ilk eşleşme kazanır — uzunluk hiçbir rol oynamaz.

| Desen | Eşleşir | Eşleşmez |
| ----- | ------- | -------- |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | tam olarak bu ad ve bununla başlayan her şey | — |

`'users.*'`, `'*.public'` ve `'**'` burada sıradan dizelerdir: `*` karakterinin özel bir anlamı yoktur, dolayısıyla `'users.*'` yalnızca tam anlamıyla `users.*…` adında bir servisle eşleşir. "Diğer her şey" için `defaultBackend` ayarlayın — geri dönüş (fallback) budur ve hiçbir açık eşleme ya da desen eşleşmediğinde devreye girer.

Çözümleme sırası: `routing.services` (tam eşleşme, doğrudan kazanır) → `routing.patterns` (sırayla) → `defaultBackend`.

İşlev (function) biçimi yoktur: `routing` yalnızca `services` ve `patterns` alır; bir ön ekin ifade edemediği her şey için kaçış yolu `RegExp` desenidir.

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

Prism, `MultiBackendProvider` bileşenini ek varsayılanlarla (tema, ayar deposu hook'ları, snackbar host) yeniden dışa aktarır:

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

Halihazırda Prism kullanan uygulamalar için Prism sürümünü tercih edin — Prism bağlamına entegre olur.

## En iyi uygulamalar {#best-practices}

- **Uygulama başına tek `MultiBackendProvider`**, kök bileşene bağlanır.
- **Sözleşme, yönlendirme yapılandırmasıdır.** Bileşenler hangi arka uca istek attığını bilmemelidir.
- **Arka uç sınırlarını mantıksal sorumluluk alanlarıyla eşleştirin.** Gelişigüzel bölmeyin; ölçekleme / sahiplik / yaşam döngüsü gerçekten farklılaştığında bölün.
- **Fan-out mimarilerinde arka uçlar arasında paylaşılan `AuthenticationClient`.**
- **Belirli bir arka ucun ayakta olmasını gerektiren rotalar için `RequireBackendConnection`** — hızlı başarısız olan (fail-fast) kullanıcı deneyimi, gizemli yükleniyor durumlarından iyidir.
- **Bir arka ucun çökmesini, aksiyon alabileceğiniz yerde ele alın.** İstemci sağlıksız bir arka uçtan uzağa yeniden yönlendirme yapmaz; bu nedenle bir arka ucun gitmesine dayanıklı olması gereken bir bileşen kendi geri dönüş (fallback) çözümünü sağlamalıdır.

## Kaçınılması gereken kalıplar {#anti-patterns}

- **Rota başına `MultiBackendProvider`.** Bağlantı paylaşımını ve önbelleği kaybeder; her rota değişiminde yeniden bağlanır.
- **Fan-out mimarisinde arka uca özel `AuthenticationClient`.** Birden fazla örnek, uyumsuz belirteçler (token) oluşturur ve oturum kapatma diğerlerine yayılmaz.
- **Her şeyi yakalayan (catch-all) bir desen.** Bunu yazabileceğiniz bir glob yoktur ve `defaultBackend` zaten geri dönüşü (fallback) sağlar.
- **Bileşenlerde arka uç adlarını sabit kodlamak.** Bileşenlerin aktarım katmanından bağımsız kalması için (yönlendirmeli) `useService` kullanın.

## Ayrıca bakınız {#see-also}

- [netron-react](./react.md) — tek arka uç karşılıkları
- [Kimlik doğrulama yöneticisi](./auth.md) — arka uçlar arasında paylaşılan kimlik doğrulama
- [Önbellekleme](./caching.md) — arka uçlar arasında paylaşılan önbellek
- [Aktarım katmanları](./transports.md) — arka uca özel aktarım katmanı

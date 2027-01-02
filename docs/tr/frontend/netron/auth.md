---
sidebar_position: 7
id: "tr/frontend/netron/auth"
slug: "/tr/docs/frontend/netron/auth"
title: "Kimlik doğrulama istemcisi"
description: "AuthenticationClient — token depolama, otomatik yenileme, sekmeler arası senkronizasyon ve hareketsizlik zaman aşımı."
locale: "tr"
canonicalId: "frontend/netron/auth"
canonicalSha256: "fe1837192dab7ab0"
---

# Kimlik doğrulama istemcisi {#auth-client}

:::info
Çerçeve genelindeki yetkilendirme modeli (izin dizeleri, ABAC, RLS köprüsü) için
[Kimlik Doğrulama ve Yetkilendirme](../../auth/index.md) sayfasından başlayın.
Bu sayfa, tarayıcı tarafındaki **token yaşam döngüsü** başvuru kılavuzudur.
:::

`AuthenticationClient` (`@omnitron-dev/netron-browser` paketinden),
tarayıcı tarafındaki kimlik doğrulama durumunun yönetiminden sorumludur:
token'ın nerede saklanacağı, ne zaman yenileneceği, oturum açma/kapatma
işlemlerinin sekmeler arasında nasıl yayılacağı ve boşta kalan bir oturumun
ne zaman zaman aşımına uğratılacağı burada yönetilir.

Bunu bir aktarım istemcisine (HTTP veya WebSocket) bağladığınızda her RPC
çağrısı token'ı taşır ve 401 yanıtında otomatik olarak yenileme tetiklenir.
React uygulamalarında genellikle netron-react'in
[`AuthProvider`](./react.md#authentication) bileşeniyle sarmalanır; ancak
istemci tek başına da çalışabilir.

`packages/netron-browser/src/auth/` dizinine göre doğrulanmıştır.

## Bağlantı ve yapılandırma {#wiring}

Aktarım istemcisine bir `AuthenticationClient` örneği geçirin. İstemci
token'ı her isteğe ekler ve yerleşik `auth-error-handler` ara katmanı
(middleware) 401 durumunda token'ı yenileyip isteği yeniden dener:

```typescript
import { HttpClient, MiddlewareStage } from '@omnitron-dev/netron-browser';
import { AuthenticationClient, LocalTokenStorage } from '@omnitron-dev/netron-browser';
import { createAuthErrorMiddleware } from '@omnitron-dev/netron-browser/middleware';

const auth = new AuthenticationClient({
  storage:          new LocalTokenStorage('platform:token'),
  autoRefresh:      true,
  refreshThreshold: 5 * 60_000,                 // refresh 5 min before expiry
  refreshConfig:    { endpoint: '/auth/refresh' },
  inactivityConfig: { timeout: 30 * 60_000 },   // 30 min
  crossTabSync:     { enabled: true },
});

const client = new HttpClient({ url: 'https://api.example.com', auth });

// Refresh-then-retry on 401 (and surface 403 / 429) — must run in ERROR stage:
client.use(
  createAuthErrorMiddleware({
    authClient:        auth,
    onSessionExpired:  () => location.assign('/sign-in?reason=expired'),
  }),
  undefined,
  MiddlewareStage.ERROR,
);

// On sign-in success (an AuthResult from your authenticate call):
auth.setAuth(result);

// On sign-out:
try {
  await auth.logout(); // POSTs logoutConfig.endpoint if set, then calls clearAuth()
} finally {
  auth.clearAuth();    // guarantees local sign-out if logoutConfig fetch throws or returns !ok
}
```

> Gerçek sınıf `AuthenticationClient` şeklindedir — `AuthManager`, `setTokens`
> veya `clear()` bulunmaz. `setAuth()` / `clearAuth()` / `logout()` ve
> `getToken()` yöntemlerini kullanın.

## Yapıcı (constructor) seçenekleri {#constructor-options}

`new AuthenticationClient(options: AuthOptions)` — tüm alanlar isteğe bağlıdır:

| Seçenek | Varsayılan | Notlar |
| ------- | ---------- | ------ |
| `storage` | `new MemoryTokenStorage()` | Bir `TokenStorage` örneği (aşağıya bakın). **Varsayılan olarak güvenli** — localStorage değil, bellek. |
| `storageKey` | `'netron_auth_token'` | Kolaylık sağlar: `storage` belirtilmez ancak `storageKey` ayarlanırsa bir `LocalTokenStorage(storageKey)` oluşturulur |
| `autoRefresh` | `true` | Süre dolmadan önce yenileme zamanla |
| `refreshThreshold` | `5 * 60_000` | `expiresAt` değerinden bu kadar ms önce yenile |
| `autoAttach` | `true` | Giden isteklere token'ı ekle |
| `refreshConfig` | — | `{ endpoint, method?, headers?, buildBody? }` |
| `logoutConfig` | — | `{ endpoint, method?, headers?, includeToken? }` |
| `inactivityConfig` | `{ timeout: 30*60_000, events: ['click','keypress','mousemove'] }` | Boşta kalma durumunda otomatik oturum kapatma |
| `crossTabSync` | `{ enabled: true, syncKey: 'netron_auth_sync' }` | Oturum açma/kapatma durumunu sekmeler arasında senkronize et |
| `transport` | — | Bir token aktarım stratejisi (Bearer / Cookie / Hybrid — aşağıya bakın) |

## Depolama arka uçları {#storage-backends}

`storage` seçeneği bir dize değil, bir `TokenStorage` **örneği** alır.
`@omnitron-dev/netron-browser` paketinden dört farklı uygulama sunulur:

| Sınıf | Kalıcılık | Kullanım alanı |
| ----- | --------- | -------------- |
| `MemoryTokenStorage` | yok (sayfa yenilemede temizlenir) | **Varsayılan.** En yüksek güvenlik; kullanıcı sayfa yenilendiğinde yeniden kimlik doğrular |
| `LocalTokenStorage(key?)` | sekme kapatma + sayfa yenileme | Uzun ömürlü oturumlar; çoğu uygulama |
| `SessionTokenStorage(key?)` | sekme kapatma (sekme başına) | "Beni hatırla kapalı" senaryosu |
| `NoopTokenStorage` | — | Çerez modu — tarayıcı bir HttpOnly çerez tutar, istemci tarafında hiçbir şey saklanmaz |

```typescript
import { LocalTokenStorage, MemoryTokenStorage, NoopTokenStorage }
  from '@omnitron-dev/netron-browser';

new AuthenticationClient({ storage: new LocalTokenStorage('myapp:token') });
```

`TokenStorage` arayüzü `getToken() / setToken() / removeToken() / hasToken()`
yöntemlerinin yanı sıra genel amaçlı `getValue() / setValue() / removeValue()`
yöntemlerinden oluşur (istemci, token ile birlikte serileştirilmiş bir bağlamı
da kalıcı olarak saklar). `LocalTokenStorage` ve `SessionTokenStorage` en iyi
çaba (best-effort) esasıyla çalışır: depolama yazma hataları (örneğin gizli
gezinme kısıtlamaları veya aşılan kota) hata fırlatmak yerine sessizce yutulur.

### Token aktarım yöntemleri (Bearer / Cookie / Hybrid) {#token-transports-bearer--cookie--hybrid}

Token'ın sunucuya nasıl ulaşacağı, takılabilir bir `IClientTokenTransport`
(T#176) ile belirlenir. `transport` seçeneği olarak birini geçirin:

| Aktarım | Gönderdiği | Seçenekler / Kullanım |
| ------- | ---------- | --------------------- |
| `BearerClientTokenTransport` | `Authorization: Bearer <token>` başlığı (+ WS üzerinde `?token=`) | Varsayılan bearer-token modeli; `{ headerName?, tokenPrefix?, wsQueryParam? }` kabul eder |
| `CookieClientTokenTransport` | hiçbir şey — tarayıcının HttpOnly çerezi göndermesi için `credentials: 'include'` ayarlar | Çerez modu kimlik doğrulama (`NoopTokenStorage` ile eşleştirin); `{ credentials? }` kabul eder |
| `HybridClientTokenTransport` | her ikisi de — çerez kimlik bilgileri + bearer başlığı | Geçiş / çift mod; `{ bearer?, cookie? }` kabul eder |

```typescript
import { AuthenticationClient, NoopTokenStorage } from '@omnitron-dev/netron-browser';
import { CookieClientTokenTransport } from '@omnitron-dev/netron-browser';

// HttpOnly-cookie auth: no client-side token, browser sends the cookie.
const auth = new AuthenticationClient({
  storage:   new NoopTokenStorage(),
  transport: new CookieClientTokenTransport(),
});
```

:::warning{title="Çerez modunda yenileme ve çıkış uyarısı"}
`v0.4.48` sürümünde, `AuthenticationClient`'ın yerleşik `refreshConfig` ve
`logoutConfig` `fetch()` çağrıları `transport`'un `credentials: 'include'`
ayarını **iletmez** ve istemci tarafında tutulan bir `refreshToken` mevcut
olmadığında (`NoopTokenStorage` kullanımında bu her zaman geçerlidir)
`refreshToken()` anında `{ success: false, error: 'No refresh token available' }`
döndürür. HttpOnly çerez modunda, yenileme ve çıkış işlemlerini açık bir
`fetch(..., { credentials: 'include' })` veya RPC çağrısı üzerinden
gerçekleştirip ardından `auth.setAuth(result)` / `auth.clearAuth()` yöntemlerini
çağırın.
:::

## Token ve sonuç yapıları {#token--result-shapes}

Kimlik doğrulamanın ardından istemciye bir `AuthResult` (sunucunuzun
kimlik doğrulama görevinin döndürdüğü yapı) verirsiniz:

```typescript
interface AuthResult {
  success:   boolean;
  context?:  AuthContext;            // user identity + roles/permissions
  error?:    string;
  metadata?: Record<string, any>;    // tokens live here: { accessToken, refreshToken, refreshTokenExpiresAt }
}

interface AuthContext {
  userId:       string;
  roles:        string[];
  permissions:  string[];
  scopes?:      string[];
  token?:       { type: 'bearer' | 'mac' | 'custom'; expiresAt?: Date; issuer?: string; audience?: string[] };
  metadata?:    Record<string, any>;
}
```

`!result.success || !result.context` ise `setAuth(result)` sessiz bir no-op
olarak davranır; aksi halde erişim token'ını `metadata.accessToken` üzerinden
çözümler (yoksa `metadata.token` ve `context.metadata.token` alanlarına geri
döner), `metadata.refreshToken` değerini okur ve proaktif yenileme için
`context.token.expiresAt` değerini kullanır. Tam bir sonuç nesnesi olmadan
yalnızca ham bir token için `setToken(token, context?)` kullanın: boş bir dize
geçirmek `clearAuth()` çağırır; aynı kullanıcıya ait güncellemeler mevcut
`refreshToken` ve `sessionId` değerlerini korur; kullanıcıyı değiştirmek veya
opak bir token vermek ise önceki `refreshToken`'ı düşürür ve `sessionId`'yi
döndürür (rotate eder).

## Otomatik yenileme akışı {#auto-refresh-flow}

```mermaid
sequenceDiagram
  participant App
  participant MW as auth-error-handler
  participant Auth as AuthenticationClient
  participant Server

  App->>Auth: getAuthHeaders()  (attached to every call)
  Note over Auth: a timer fires refreshToken() ~refreshThreshold before expiry
  Auth->>Server: POST refreshConfig.endpoint(refreshToken)
  Server-->>Auth: AuthResult { metadata.accessToken' }
  Auth->>Auth: setAuth(...)  → emits 'token-refreshed'
  App->>Server: invoke with Authorization
  alt 401 from server
    Server--xMW: 401 Unauthorized
    MW->>Auth: refreshToken()
    Auth->>Server: POST refreshConfig.endpoint
    Server-->>Auth: AuthResult { accessToken' }
    MW->>Server: retry invoke
    Server-->>App: 200
  else 200
    Server-->>App: result
  end
```

Proaktif yaklaşım (`autoRefresh` + `refreshThreshold`) saat kaymasını (clock
skew) ve yavaş ağları telafi eder; reaktif `auth-error-handler` ara katmanı
ise istek sırasında süresi dolan token için tetiklenen yenilemeyi ele alır.

### Eşzamanlı istek tekilleştirme ve oturum izolasyonu {#concurrent-request-deduplication}

`refreshToken()` eşzamanlı çağrıları yalnızca **aynı yenileme token'ını**
paylaştıklarında birleştirir. Bir yenileme işlemi devam ederken oturum
kapatma, oturum değiştirme (`setAuth` / `clearAuth`) veya token değişikliği
gerçekleşirse, `AuthenticationClient` geçersiz kalan `fetch` isteğini iptal
eder ve eski yenilemeyi bekleyen çağrıları
`{ success: false, error: 'Token refresh superseded' }` sonucuyla sonlandırır.

Her oturum geçişi `auth.getSessionRevision()` değerini artırır (aynı
kullanıcıya ait olağan yenilemeler revizyonu sabit tutar). `HttpClient`,
`WebSocketClient` ve `createAuthErrorMiddleware` bir isteği göndermeden önce
`auth:revision` değerini yakalar: gönderimden önce oturum değişirse çağrı
bir `AbortError` (`'Session changed'`) ile iptal edilir ve önceki bir
oturumdan kalan gecikmiş bir `401` yanıtı, daha yeni bir oturumu asla
temizlemez veya onun yerine yeniden deneme yapmaz.

### Kimlik doğrulama kapsamı değişikliklerini izleme (`watchAuthScope`) {#watching-auth-scope-changes}

Rutin aynı kapsamlı token yenilemelerinde sıfırlama yapmadan, etkin kimlik
veya yetki kapsamı değiştiğinde uygulama ya da önbellek durumunu temizlemek
için (`@omnitron-dev/netron-browser` paketinden dışa aktarılan)
`watchAuthScope(auth, onChange)` işlevini kullanın:

```typescript
import { AuthenticationClient, watchAuthScope } from '@omnitron-dev/netron-browser';

const auth = new AuthenticationClient();
const stopWatching = watchAuthScope(auth, () => {
  // Runs when sessionId, userId, roles, permissions, scopes, token
  // type/issuer/audience change, or when tokens are opaque / carry metadata
});
```

`watchAuthScope`; `'authenticated'`, `'unauthenticated'` ve `'cross-tab-sync'`
olaylarına abone olur, `[sessionId, userId, roles, permissions, scopes,
token.type, token.issuer, token.audience]` değerlerini karşılaştırır ve opak
token'larda (`sessionId` veya `userId` eksik olduğunda) ya da boş olmayan
`context.metadata` durumunda ihtiyatlı biçimde tetiklenir. `NetronReactClient`
ve `MultiBackendClient`, `watchAuthScope` işlevini otomatik olarak bağlar.

## Sekmeler arası senkronizasyon {#cross-tab-sync}

`crossTabSync: { enabled: true }` ayarlandığında, bir sekmedeki oturum
açma / kapatma işlemi depolama `storage` olayı üzerinden diğer sekmelere
yayılır (istemci `crossTabSync.syncKey` anahtarına bir kayıt yazar):

```mermaid
sequenceDiagram
  participant Tab1
  participant LS as localStorage (storage event)
  participant Tab2

  Tab1->>Tab1: setAuth(...)
  Tab1->>LS: write syncKey record
  LS-->>Tab2: 'storage' event
  Tab2->>Tab2: re-read state → emit 'cross-tab-sync'

  Note over Tab1: user signs out
  Tab1->>Tab1: clearAuth()
  Tab1->>LS: write syncKey record
  LS-->>Tab2: 'storage' event
  Tab2->>Tab2: clear local state
```

(Çalışma zamanında `enableCrossTabSync()` / `disableCrossTabSync()` ile
açılıp kapatılabilir.) Sekmeler arası senkronizasyon olayında, alıcı sekme
depolamadan durumu geri yüklemeden önce kendi yerel durumunu kimliği
doğrulanmamış duruma sıfırlar ve hareketsizlik zamanlayıcısını da sıfırlar.
Sekmeler arası kimlik doğrulama senkronizasyonu `storage` olaylarını kullanır;
ayrı olan çok sekmeli WebSocket lider seçimi özelliği bununla ilişkili değildir.

## Hareketsizlik zaman aşımı {#inactivity-timeout}

```typescript
new AuthenticationClient({
  inactivityConfig: {
    timeout: 30 * 60_000,
    events:  ['click', 'keypress', 'mousemove'],   // activity resets the timer
    onInactivity: () => { /* optional callback */ },
  },
});
```

Zaman aşımı dolduğunda istemci `'inactivity'` olayını yayar, verilmişse
`onInactivity` işlevini çağırır ve ardından `clearAuth()` çalıştırır.
Uygulamanızda tepki vermek için abone olun:

```typescript
auth.on('inactivity', () => navigate('/sign-in?reason=timeout'));
```

## Olay abonelikleri {#event-subscriptions}

`on(event, handler)` ile abone olun / `off(event, handler)` ile aboneliği
iptal edin. Altı olay türü şunlardır:

```typescript
auth.on('authenticated',   ({ context })      => { /* signed in */ });
auth.on('unauthenticated', ()                 => { /* signed out / cleared */ });
auth.on('token-refreshed', ({ context })      => { /* token rotated */ });
auth.on('error',           ({ error, context })=> { /* refresh/logout failed */ });
auth.on('inactivity',      ({ lastActivity }) => { /* idle timeout */ });
auth.on('cross-tab-sync',  ({ type })         => { /* another tab changed auth */ });
```

## React entegrasyonu {#react-integration}

netron-react'in `AuthProvider` bileşeni kimlik doğrulama yaşam döngüsünü
sarmalar ve `useAuth()` kancasını (hook) sunar. Oturum açma işlemi
sağlayıcının `onLogin` işleyicisi üzerinden yürür; bileşenler `login` /
`logout` çağırır (eksiksiz sağlayıcı API'si için
[netron-react kimlik doğrulama bölümüne](./react.md#authentication) bakın):

```tsx
import { AuthenticationClient, LocalTokenStorage } from '@omnitron-dev/netron-browser';
import { NetronReactClient, NetronProvider } from '@omnitron-dev/netron-react';
import { AuthProvider, useAuth } from '@omnitron-dev/netron-react/auth';

// Share one AuthenticationClient between NetronReactClient and AuthProvider
// so outgoing RPC calls attach tokens and cache scope clears on auth changes.
const auth = new AuthenticationClient({
  refreshConfig: { endpoint: '/auth/refresh' },
  storage: new LocalTokenStorage(),
  autoRefresh: true,
});
const client = new NetronReactClient({
  url: 'https://api.example.com',
  transport: 'http',
  auth: { client: auth },
});

<NetronProvider client={client}>
  <AuthProvider
    client={auth}
    onLogin={(credentials) => client.invoke('auth', 'signIn', [credentials])}
  >
    <Outlet />
  </AuthProvider>
</NetronProvider>

function UserMenu() {
  const { user, isAuthenticated, login, logout } = useAuth();

  if (!isAuthenticated) {
    return <Button onClick={() => login(credentials)}>Sign in</Button>;
  }
  return (
    <Menu>
      <MenuItem disabled>{user?.id}</MenuItem>
      <MenuDivider />
      <MenuItem onClick={() => logout()}>Sign out</MenuItem>
    </Menu>
  );
}
```

`useAuth()` şunları döndürür: `{ isAuthenticated, isLoading, user, token,
error, login, logout, refresh, getAuthHeaders, hasRole, hasPermission,
hasAnyRole, hasAllRoles }`.

Kimlik doğrulamayı `NetronReactClient` ile paylaşırken veya
`CookieClientTokenTransport`, `HybridClientTokenTransport`, `inactivityConfig`
ya da `crossTabSync` yapılandırırken `AuthProvider`'ın `client` prop'u
üzerinden mevcut bir `AuthenticationClient` örneği geçirin (`AuthConfig`
yalnızca `storage: 'local' | 'session' | 'memory'`, `autoRefresh`,
`refreshThreshold`, `refreshEndpoint` ve `logoutEndpoint` seçeneklerini
iletir). `AuthProvider` ayrıca `onAuthenticated`, `onLogout` ve `onError`
geri çağrılarını (callbacks) da kabul eder. `@omnitron-dev/netron-react/auth`
modülünden sunulan yardımcı dışa aktarımlar arasında `useAuthRequired`,
`useUser`, `useIsAuthenticated`, `<Show>` ve `<Hide>` yer alır.

### Rota koruyucuları (route guards) {#route-guards}

```tsx
import { AuthGuard, GuestGuard } from '@omnitron-dev/netron-react/auth';

<Routes>
  <Route element={<GuestGuard redirectTo="/"><AuthCenteredLayout><Outlet /></AuthCenteredLayout></GuestGuard>}>
    <Route path="/sign-in" element={<SignInPage />} />
  </Route>
  <Route element={<AuthGuard redirectTo="/sign-in"><DashboardLayout /></AuthGuard>}>
    <Route path="/" element={<Dashboard />} />
  </Route>
</Routes>
```

`<AuthGuard>` kimlik doğrulandığında alt bileşenleri (children), aksi
halde `fallback` veya `loading` durumunu işler ve yerleşik RBAC/özel
prop'ları (`roles`, `allRoles`, `permissions`, `allPermissions`, `authorize`)
da kabul eder; `<GuestGuard>` bunun tersidir. `<RoleGuard role="…">` ve
`<PermissionGuard permission="…">` ise adanmış RBAC kapıları sağlar.
`AuthGuard` ve `GuestGuard` üzerindeki `redirectTo` özelliğinin SPA yönlendirici
gezinmesi yerine `window.location.href = redirectTo` ile (tam sayfa yenilemesi)
yönlendirme yaptığını unutmayın.

### Role dayalı içerik denetimi {#role-gated-content}

```tsx
import { useAuth } from '@omnitron-dev/netron-react/auth';

function AdminPanel() {
  const { hasRole } = useAuth();
  if (!hasRole('admin')) return null;
  return <DestructiveOperations />;
}
```

`hasRole(role)` bağlamın `roles` alanını denetler; `hasAnyRole(roles)` /
`hasAllRoles(roles)` ise dizi durumlarını kapsar.

## 2FA ile oturum açma akışı {#sign-in-flow-with-2fa}

```tsx
async function handleSignIn(values: { email: string; password: string; totpCode?: string }) {
  try {
    const result = await client.invoke('auth', 'signIn', [values]);   // returns AuthResult

    if (result.metadata?.requires2fa) {
      setPendingMfa(true);                  // show 2FA input, call signIn again with totpCode
      return;
    }

    auth.setAuth(result);                   // stores token + context, emits 'authenticated'
    navigate('/');
  } catch (e) {
    form.setError('root', { message: (e as Error).message });
  }
}
```

İki adımlı akış, ihtiyaç duyulana kadar 2FA girişini parola formunun dışında
tutar. (React üzerinden `useAuth().login(values)` kullanmayı tercih edin —
sağlayıcının `onLogin` işlevini çalıştırır ve sizin yerinize `setAuth` çağırır.)

## WebAuthn / passkey ile oturum açma akışı {#sign-in-flow-with-webauthn--passkey}

```typescript
const challenge  = await client.invoke('auth', 'getWebAuthnChallenge', [{ email }]);
const credential = await navigator.credentials.get({ publicKey: challenge });
const result     = await client.invoke('auth', 'verifyWebAuthn', [{ credential }]);
auth.setAuth(result);
```

İstemci kaynağın ne olduğuyla ilgilenmez — `setAuth`, yöntemden bağımsız olarak
sonucu aynı şekilde saklar.

## Programatik token erişimi (ileri düzey) {#programmatic-token-access-advanced}

```typescript
const state    = auth.getState();              // full AuthState snapshot
const token    = auth.getToken();              // string | undefined (synchronous)
const refresh  = auth.getRefreshToken();       // string | undefined
const isAuth   = auth.isAuthenticated();
const expired  = auth.isTokenExpired();        // plus isRefreshTokenExpired(), needsRefresh()
const revision = auth.getSessionRevision();    // monotonic session counter (stable across same-user refresh)
const context  = auth.getContext();            // AuthContext | undefined (userId, roles, …)
const session  = auth.getSessionMetadata();    // { sessionId, loginTime, … } | undefined
const headers  = auth.getAuthHeaders();        // e.g. { Authorization: 'Bearer …' }
const creds    = auth.getRequestCredentials(); // fetch RequestCredentials from transport
const transport = auth.getTransport();         // configured IClientTokenTransport
```

Bir yenileme token'ını doğrudan güncellemek için
`auth.setRefreshToken(token, expiresAt?)` kullanın ve bir istemci örneğini
elden çıkarırken `window` depolama/etkinlik dinleyicilerini ve zamanlayıcılarını
ayırmak için `auth.destroy()` çağırın. RPC istemcisi dışındaki doğrudan `fetch`
çağrıları (dosya yüklemeleri, üçüncü taraf SDK'lar) için kullanışlıdır —
isteğinize `getAuthHeaders()` ve `getRequestCredentials()` sonuçlarını ekleyin.

## Özel yenileme {#custom-refresh}

`refreshConfig` yenileme isteğini şekillendirir — yenileme işlemi düz bir
`POST { refreshToken }` olmadığında `buildBody` / `headers` / `method` kullanın:

```typescript
new AuthenticationClient({
  refreshConfig: {
    endpoint:  '/auth/refresh',
    method:    'POST',
    headers:   { 'X-CSRF-Token': readCsrfCookie() },
    buildBody: (refreshToken) => ({ refreshToken }), // plain object; AuthenticationClient serializes to JSON
  },
});
```

## Güvenlik hususları {#security-considerations}

- **Varsayılan depolama bellektir** — varsayılan olarak güvenli. Yalnızca
  sayfa yenilemeleri arasında kalıcılığa ihtiyacınız olduğunda
  `LocalTokenStorage` kullanımını seçin ve localStorage token'larına aynı
  köken (origin) üzerindeki herhangi bir betik tarafından erişilebileceğini
  (XSS = token ele geçirilmesi) göz önünde bulundurun.
- **HttpOnly çerezler** XSS'e karşı bağışıktır ancak CSRF koruması
  gerektirir — `CookieClientTokenTransport` + `NoopTokenStorage` ve `csrf`
  ara katmanını (`createCsrfMiddleware`) kullanın. Tek bir model seçin ve
  ona bağlı kalın.
- **Token'ları günlüğe kaydetmeyin.** `debug` seviyesinde bile.
- **Hareketsizlik zaman aşımı** paylaşılan / herkese açık bilgisayarlar için
  önemlidir — varsayılan 30 dakikadır; yönetici arayüzleri için kısa tutun.
- **Token döndürme kancaları** (`auth.on('token-refreshed', …)`) bir
  güvenlik panosunda oturum döndürme olaylarını görünür kılabilir.

## En iyi uygulamalar {#best-practices}

- **Uygulama başına bir `AuthenticationClient`** kullanın ve bunu
  herhangi bir RPC çağrısı yapılmadan önce bağlayın.
- **Aktarım katmanına (transport) bağlayın** (`new HttpClient({ url, auth })`),
  böylece token'lar otomatik olarak iletilir; 401 durumunda yenileme
  için `createAuthErrorMiddleware` ekleyin.
- **Gerçek bir `expiresAt` değeri kullanın** (sonucun
  `context.token.expiresAt` alanı üzerinden); böylece `autoRefresh` her
  döngüde bir isteğin başarısız olmasını beklemek yerine proaktif olarak
  tetiklenir.
- Kullanmamanız için özel bir nedeniniz yoksa
  **`crossTabSync: { enabled: true }`** ayarını etkinleştirin.

## Kaçınılması gerekenler {#anti-patterns}

- **Token'ları hem çerezlerde hem de localStorage'da saklamak.** Tek bir
  aktarım modeli seçin; karma yaklaşımlar yenileme ve temizleme hatalarına
  yol açar.
- **`AuthManager` / `setTokens` kullanmaya çalışmak.** Bunlar mevcut
  değildir — doğrusu `AuthenticationClient` + `setAuth` / `clearAuth`
  kullanımıdır.

## Ayrıca bakınız {#see-also}

- [netron-react kimlik doğrulama](./react.md#authentication) — React sağlayıcısı (provider) + korumalar (guards)
- [Ara katman (Middleware)](./middleware.md) — `createAuthMiddleware`, `createAuthErrorMiddleware`, `createCsrfMiddleware`
- [Çerez tabanlı kimlik doğrulama](../../auth/index.md) — kapalı platform çerez modeli

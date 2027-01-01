---
sidebar_position: 7
id: "tr/frontend/netron/auth"
slug: "/tr/docs/frontend/netron/auth"
title: "Kimlik doğrulama istemcisi"
description: "AuthenticationClient — token depolama, otomatik yenileme, sekmeler arası senkronizasyon, hareketsizlik zaman aşımı."
locale: "tr"
canonicalId: "frontend/netron/auth"
canonicalSha256: "39df1be61120f185"
---

# Kimlik doğrulama istemcisi {#auth-client}

:::info
Çatı genelindeki yetkilendirme modeli (izin dizeleri, ABAC, RLS köprüsü) için [Kimlik Doğrulama ve Yetkilendirme](../../auth/index.md) sayfasından başlayın. Bu sayfa, tarayıcı tarafı **token yaşam döngüsü** referansıdır.
:::

`AuthenticationClient` (`@omnitron-dev/netron-browser` paketinden), tarayıcı tarafındaki kimlik doğrulama durumunun sahibidir: token'ın nerede yaşayacağı, ne zaman yenileneceği, oturum açma/kapama işlemlerinin sekmeler arasında nasıl yayılacağı ve boşta kalan bir oturumun ne zaman zaman aşımına uğrayacağı burada yönetilir.

Bunu bir aktarım istemcisine (HTTP veya WebSocket) bağlarsınız; böylece her RPC çağrısı token'ı taşır ve 401 durumunda otomatik olarak bir yenileme tetiklenir. React uygulamalarında genellikle netron-react'in [`AuthProvider`](./react.md#authentication) bileşeniyle sarmalanır — ancak istemci tek başına da çalışır.

`packages/netron-browser/src/auth/` karşısında doğrulanmıştır.

## Bağlama {#wiring}

Aktarım istemcisine bir `AuthenticationClient` iletin. İstemci, token'ı her isteğe ekler ve yerleşik `auth-error-handler` ara yazılımı 401 durumunda token'ı yenileyip isteği yeniden dener:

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

> `AuthenticationClient` gerçek sınıftır — `AuthManager`, `setTokens` veya `clear()` yoktur. `setAuth()` / `clearAuth()` / `logout()` ve `getToken()` yöntemlerini kullanın.

## Yapıcı (constructor) seçenekleri {#constructor-options}

`new AuthenticationClient(options: AuthOptions)` — tüm alanlar isteğe bağlıdır:

| Seçenek | Varsayılan | Notlar |
| ------- | ---------- | ------ |
| `storage` | `new MemoryTokenStorage()` | Bir `TokenStorage` örneği (aşağıya bakın). **Varsayılan olarak güvenli** — localStorage değil, bellek. |
| `storageKey` | `'netron_auth_token'` | Kolaylık seçeneği: `storage` belirtilmez ancak `storageKey` ayarlanırsa bir `LocalTokenStorage(storageKey)` oluşturulur |
| `autoRefresh` | `true` | Süre dolmadan önce yenileme zamanla |
| `refreshThreshold` | `5 * 60_000` | `expiresAt` zamanından bu kadar ms önce yenile |
| `autoAttach` | `true` | Giden isteklere token'ı ekle |
| `refreshConfig` | — | `{ endpoint, method?, headers?, buildBody? }` |
| `logoutConfig` | — | `{ endpoint, method?, headers?, includeToken? }` |
| `inactivityConfig` | `{ timeout: 30*60_000, events: ['click','keypress','mousemove'] }` | Boşta kalma durumunda otomatik oturum kapatma |
| `crossTabSync` | `{ enabled: true, syncKey: 'netron_auth_sync' }` | Sekmeler arasında oturum açma/kapama senkronizasyonu |
| `transport` | — | Bir token aktarım stratejisi (Bearer / Cookie / Hybrid — aşağıya bakın) |

## Depolama arka uçları {#storage-backends}

`storage`, bir dize değil bir `TokenStorage` **örneği** alır. `@omnitron-dev/netron-browser` içinden dört implementasyon sunulur:

| Sınıf | Kalıcılık | Kullanım alanı |
| ----- | --------- | -------------- |
| `MemoryTokenStorage` | yok (sayfa yenilemesi temizler) | **Varsayılan.** En yüksek güvenlik; kullanıcı yenilemede yeniden kimlik doğrular |
| `LocalTokenStorage(key?)` | sekme kapanması + sayfa yenilemesi | Uzun ömürlü oturumlar; çoğu uygulama |
| `SessionTokenStorage(key?)` | sekme kapanması (sekme başına) | "Beni hatırla kapalı" |
| `NoopTokenStorage` | — | Çerez modu — tarayıcı bir HttpOnly çerezi tutar, istemci tarafında hiçbir şey saklanmaz |

```typescript
import { LocalTokenStorage, MemoryTokenStorage, NoopTokenStorage }
  from '@omnitron-dev/netron-browser';

new AuthenticationClient({ storage: new LocalTokenStorage('myapp:token') });
```

`TokenStorage` arayüzü `getToken() / setToken() / removeToken() / hasToken()` yöntemlerinin yanı sıra genel `getValue() / setValue() / removeValue()` yöntemlerinden oluşur (istemci, token'ın yanında serileştirilmiş bir bağlamı da kalıcı hale getirir). `LocalTokenStorage` ve `SessionTokenStorage` en iyi çaba (best-effort) esasına göre çalışır: depolama yazma hataları (gizli gezinme kısıtlamaları veya aşılan kota gibi) hata fırlatmak yerine sessizce yutulur.

### Token aktarımları (Bearer / Cookie / Hybrid) {#token-transports-bearer--cookie--hybrid}

Token'ın sunucuya nasıl ulaşacağı takılabilir bir `IClientTokenTransport` (T#176) ile belirlenir. `transport` olarak birini iletin:

| Aktarım | Ne gönderir | Seçenekler / Kullanım |
| ------- | ----------- | --------------------- |
| `BearerClientTokenTransport` | `Authorization: Bearer <token>` başlığı (+ WS üzerinde `?token=`) | Varsayılan bearer-token modeli; `{ headerName?, tokenPrefix?, wsQueryParam? }` kabul eder |
| `CookieClientTokenTransport` | hiçbir şey — tarayıcının HttpOnly çerezini göndermesi için `credentials: 'include'` ayarlar | Çerez modu kimlik doğrulaması (`NoopTokenStorage` ile eşleştirin); `{ credentials? }` kabul eder |
| `HybridClientTokenTransport` | her ikisi — çerez kimlik bilgileri + bearer başlığı | Geçiş / çift mod; `{ bearer?, cookie? }` kabul eder |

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
`v0.4.46` sürümünde `AuthenticationClient`'ın yerleşik `refreshConfig` ve `logoutConfig` `fetch()` çağrıları `transport`'un `credentials: 'include'` ayarını **iletmez** ve istemci tarafında tutulan bir `refreshToken` bulunmadığında (ki `NoopTokenStorage` ile her zaman böyledir) `refreshToken()` doğrudan `{ success: false, error: 'No refresh token available' }` döndürür. HttpOnly çerez modunda, yenileme ve çıkış işlemlerini açık bir `fetch(..., { credentials: 'include' })` veya RPC çağrısı üzerinden gerçekleştirip ardından `auth.setAuth(result)` / `auth.clearAuth()` çağırın.
:::

## Token + sonuç yapıları {#token--result-shapes}

Kimlik doğrulamanın ardından istemciye bir `AuthResult` (sunucunuzun kimlik doğrulama görevinin döndürdüğü yapı) verirsiniz:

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

`!result.success || !result.context` ise `setAuth(result)` sessiz bir no-op'tur; aksi halde erişim token'ını `metadata.accessToken` üzerinden çözer, yoksa `metadata.token` ve `context.metadata.token` alanlarına geri döner, `metadata.refreshToken` değerini okur ve proaktif yenileme için `context.token.expiresAt` kullanır. Yalnızca ham bir token (tam sonuç olmadan) için `setToken(token, context?)` kullanın: boş bir dize iletmek `clearAuth()` çağrısını tetikler, aynı kullanıcıya yapılan güncellemeler mevcut `refreshToken` ve `sessionId` değerlerini korur; kullanıcının değiştirilmesi veya opak bir token ise önceki `refreshToken` değerini düşürüp `sessionId` değerini döndürür (rotate).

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

Proaktif yenileme (`autoRefresh` + `refreshThreshold`) saat sapmalarını ve yavaş ağları telafi eder; reaktif `auth-error-handler` ara yazılımı ise istek ortasında tetiklenen bir yenilemeyi karşılar.

### Eşzamanlı istek tekilleştirme ve oturum izolasyonu {#concurrent-request-deduplication}

`refreshToken()`, eşzamanlı çağrıları yalnızca **aynı yenileme token'ını** paylaştıklarında birleştirir. Bir yenileme uçuş halindeyken çıkış, oturum değiştirme (`setAuth` / `clearAuth`) veya token değişikliği gerçekleşirse `AuthenticationClient` geçersiz kalan `fetch` isteğini iptal eder ve eski yenilemeyi çağıranları `{ success: false, error: 'Token refresh superseded' }` ile çözümler.

Her oturum geçişi `auth.getSessionRevision()` değerini artırır (sıradan aynı kullanıcı yenilemeleri revizyonu sabit tutar). `HttpClient`, `WebSocketClient` ve `createAuthErrorMiddleware`, bir isteği göndermeden önce `auth:revision` değerini yakalar: gönderimden önce oturum değişirse çağrı bir `AbortError` (`'Session changed'`) ile iptal edilir ve önceki bir oturumdan kalan bayat bir `401` yanıtı hiçbir zaman daha yeni bir oturumu temizlemez veya ona yeniden deneme yapmaz.

### Kimlik doğrulama kapsamı değişikliklerini izleme (`watchAuthScope`) {#watching-auth-scope-changes}

Rutin aynı kapsamlı token yenilemelerinde sıfırlama yapmadan, etkin kimlik veya yetki kapsamı değiştiğinde uygulama ya da önbellek durumunu temizlemek için (`@omnitron-dev/netron-browser` paketinden dışa aktarılan) `watchAuthScope(auth, onChange)` işlevini kullanın:

```typescript
import { AuthenticationClient, watchAuthScope } from '@omnitron-dev/netron-browser';

const auth = new AuthenticationClient();
const stopWatching = watchAuthScope(auth, () => {
  // Runs when sessionId, userId, roles, permissions, scopes, token
  // type/issuer/audience change, or when tokens are opaque / carry metadata
});
```

`watchAuthScope`; `'authenticated'`, `'unauthenticated'` ve `'cross-tab-sync'` olaylarına abone olur, `[sessionId, userId, roles, permissions, scopes, token.type, token.issuer, token.audience]` alanlarını karşılaştırır ve opak token'larda (`sessionId` veya `userId` eksik olduğunda) ya da boş olmayan `context.metadata` durumunda ihtiyatlı biçimde tetiklenir. `NetronReactClient` ve `MultiBackendClient`, `watchAuthScope` işlevini otomatik olarak bağlar.

## Sekmeler arası senkronizasyon {#cross-tab-sync}

`crossTabSync: { enabled: true }` ile bir sekmedeki oturum açma / kapama işlemi depolama `storage` olayı üzerinden diğer sekmelere yayılır (istemci `crossTabSync.syncKey` anahtarına bir kayıt yazar):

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

(`enableCrossTabSync()` / `disableCrossTabSync()` çalışma zamanında bunu açıp kapatır.) Bir sekmeler arası senkronizasyon olayında alıcı sekme, depolamadan geri yüklemeden önce yerel durumunu kimlik doğrulanmamış duruma sıfırlar ve hareketsizlik zamanlayıcısını sıfırlar. Sekmeler arası kimlik doğrulama senkronizasyonu `storage` olaylarını kullanır; ayrı olan çok sekmeli WebSocket lider seçimi özelliği bununla ilişkili değildir.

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

Zaman aşımı dolduğunda istemci `'inactivity'` olayını yayar, (verilmişse) `onInactivity` geri çağırımını çağırır ve ardından `clearAuth()` çalıştırır. Uygulamanızda tepki vermek için abone olun:

```typescript
auth.on('inactivity', () => navigate('/sign-in?reason=timeout'));
```

## Olay abonelikleri {#event-subscriptions}

`on(event, handler)` ile abone olun / `off(event, handler)` ile aboneliği kaldırın. Altı olay türü:

```typescript
auth.on('authenticated',   ({ context })      => { /* signed in */ });
auth.on('unauthenticated', ()                 => { /* signed out / cleared */ });
auth.on('token-refreshed', ({ context })      => { /* token rotated */ });
auth.on('error',           ({ error, context })=> { /* refresh/logout failed */ });
auth.on('inactivity',      ({ lastActivity }) => { /* idle timeout */ });
auth.on('cross-tab-sync',  ({ type })         => { /* another tab changed auth */ });
```

## React entegrasyonu {#react-integration}

netron-react'in `AuthProvider` bileşeni kimlik doğrulama yaşam döngüsünü sarmalar ve `useAuth()` kancasını sunar. Oturum açma işlemi sağlayıcının `onLogin` işleyicisi üzerinden yürür; bileşenler `login` / `logout` çağırır (tam sağlayıcı API'si için [netron-react kimlik doğrulama bölümü](./react.md#authentication) sayfasına bakın):

```tsx
import { AuthProvider, useAuth } from '@omnitron-dev/netron-react/auth';

<AuthProvider
  config={{ refreshEndpoint: '/auth/refresh', storage: 'local', autoRefresh: true }}
  onLogin={(credentials) => client.invoke('auth', 'signIn', [credentials])}
>
  <Outlet />
</AuthProvider>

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

`useAuth()`, `{ isAuthenticated, isLoading, user, token, error, login, logout, refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole, hasAllRoles }` döndürür.

Kimlik doğrulamayı `NetronReactClient` ile paylaşırken veya `CookieClientTokenTransport`, `HybridClientTokenTransport`, `inactivityConfig` ya da `crossTabSync` yapılandırırken `AuthProvider`'ın `client` prop'u üzerinden mevcut bir `AuthenticationClient` iletin (`AuthConfig` yalnızca `storage: 'local' | 'session' | 'memory'`, `autoRefresh`, `refreshThreshold`, `refreshEndpoint` ve `logoutEndpoint` seçeneklerini iletir). `AuthProvider` ayrıca `onAuthenticated`, `onLogout` ve `onError` geri çağırımlarını da kabul eder. `@omnitron-dev/netron-react/auth` modülünden sunulan yardımcı dışa aktarımlar arasında `useAuthRequired`, `useUser`, `useIsAuthenticated`, `<Show>` ve `<Hide>` yer alır.

### Rota koruyucuları (Route guards) {#route-guards}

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

`<AuthGuard>` kimlik doğrulandığında alt bileşenlerini (children), aksi durumda `fallback` veya `loading` durumunu işler ve ayrıca yerleşik RBAC/özel prop'ları (`roles`, `allRoles`, `permissions`, `allPermissions`, `authorize`) kabul eder; `<GuestGuard>` bunun tersidir. `<RoleGuard role="…">` ve `<PermissionGuard permission="…">` ise özel RBAC geçitleri sağlar. `AuthGuard` ve `GuestGuard` üzerindeki `redirectTo` özelliğinin SPA yönlendirici gezintisi yerine `window.location.href = redirectTo` (tam sayfa yenilemesi) ile yönlendirme yaptığını unutmayın.

### Role dayalı içerik denetimi {#role-gated-content}

```tsx
import { useAuth } from '@omnitron-dev/netron-react/auth';

function AdminPanel() {
  const { hasRole } = useAuth();
  if (!hasRole('admin')) return null;
  return <DestructiveOperations />;
}
```

`hasRole(role)` bağlamın `roles` alanını denetler; `hasAnyRole(roles)` / `hasAllRoles(roles)` ise dizi durumlarını kapsar.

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

İki adımlı akış, ihtiyaç duyulana kadar 2FA girişini parola formunun dışında tutar. (React üzerinden `useAuth().login(values)` kullanmayı tercih edin — bu yöntem sağlayıcının `onLogin` işleyicisini çalıştırır ve sizin yerinize `setAuth` çağrısı yapar.)

## WebAuthn / passkey ile oturum açma akışı {#sign-in-flow-with-webauthn--passkey}

```typescript
const challenge  = await client.invoke('auth', 'getWebAuthnChallenge', [{ email }]);
const credential = await navigator.credentials.get({ publicKey: challenge });
const result     = await client.invoke('auth', 'verifyWebAuthn', [{ credential }]);
auth.setAuth(result);
```

İstemci kaynağı önemsemez — `setAuth` yöntemden bağımsız olarak sonucu aynı şekilde depolar.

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

Bir yenileme token'ını doğrudan güncellemek için `auth.setRefreshToken(token, expiresAt?)` kullanın ve bir istemci örneğini elden çıkarırken `window` depolama/etkinlik dinleyicilerini ve zamanlayıcılarını ayırmak için `auth.destroy()` çağırın. RPC istemcisi dışındaki doğrudan `fetch` çağrıları (dosya yüklemeleri, üçüncü taraf SDK'lar) için kullanışlıdır — isteğinize `getAuthHeaders()` ve `getRequestCredentials()` sonuçlarını birleştirin.

## Özel yenileme {#custom-refresh}

`refreshConfig` yenileme isteğini şekillendirir — yenileme işlemi düz bir `POST { refreshToken }` olmadığında `buildBody` / `headers` / `method` kullanın:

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

- **Varsayılan depolama bellektir** — varsayılan olarak güvenli. Yalnızca sayfa yenilemeleri arasında kalıcılığa ihtiyaç duyduğunuzda `LocalTokenStorage` seçin ve localStorage token'larına aynı kökendeki (origin) herhangi bir betiğin erişebileceğini (XSS = token ele geçirilmesi) unutmayın.
- **HttpOnly çerezler** XSS'e karşı bağışıktır ancak CSRF koruması gerektirir — `CookieClientTokenTransport` + `NoopTokenStorage` ve `csrf` ara yazılımını (`createCsrfMiddleware`) kullanın. Tek bir model seçin ve ona sadık kalın.
- **Token'ları günlüğe (log) yazmayın.** `debug` düzeyinde bile.
- **Hareketsizlik zaman aşımı** paylaşılan / halka açık bilgisayarlar için önemlidir — varsayılan 30 dk'dır; yönetim arayüzleri için kısa tutun.
- **Token döndürme kancaları** (`auth.on('token-refreshed', …)`), oturum döndürme olaylarını bir güvenlik panosunda görünür kılabilir.

## En iyi uygulamalar {#best-practices}

- **Uygulama başına tek bir `AuthenticationClient`**, herhangi bir RPC çağrısı tetiklenmeden önce bağlanmalıdır.
- Token'ların otomatik olarak iletilmesi için **taşıyıcıya bağlayın** (`new HttpClient({ url, auth })`); 401 durumunda yenileme için `createAuthErrorMiddleware` ekleyin.
- `autoRefresh` mekanizmasının her döngüde bir başarısız istek sonrasında değil proaktif olarak tetiklenmesi için **gerçek bir `expiresAt` kullanın** (sonucun `context.token.expiresAt` alanı üzerinden).
- Aksini gerektiren özel bir nedeniniz yoksa **`crossTabSync: { enabled: true }`** kullanın.

## Kaçınılması gereken yaklaşımlar {#anti-patterns}

- **Token'ları hem çerezlerde hem de localStorage'da saklamak.** Tek bir taşıma modeli seçin; karma yaklaşımlar yenileme / temizleme hatalarına yol açar.
- **`AuthManager` / `setTokens` aramak.** Bunlar mevcut değildir — bunun yerine `AuthenticationClient` + `setAuth` / `clearAuth` kullanılır.

## Ayrıca bakınız {#see-also}

- [netron-react kimlik doğrulama](./react.md#authentication) — React sağlayıcısı ve korumalar
- [Ara katman](./middleware.md) — `createAuthMiddleware`, `createAuthErrorMiddleware`, `createCsrfMiddleware`
- [Çerez modu kimlik doğrulama](../../auth/index.md) — kapalı platform çerez modeli

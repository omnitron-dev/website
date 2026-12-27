---
sidebar_position: 7
id: "tr/frontend/netron/auth"
slug: "/tr/docs/frontend/netron/auth"
title: "Kimlik doğrulama istemcisi"
description: "AuthenticationClient — token depolama, otomatik yenileme, sekmeler arası senkronizasyon ve hareketsizlik zaman aşımı."
locale: "tr"
canonicalId: "frontend/netron/auth"
canonicalSha256: "6cfb556ff018bfde"
---

# Kimlik doğrulama istemcisi {#auth-client}

:::info
Çerçeve genelindeki yetkilendirme modeli (izin dizeleri,
ABAC, RLS köprüsü) için [Kimlik Doğrulama ve Yetkilendirme](../../auth/index.md) sayfasından başlayın.
Bu sayfa, tarayıcı tarafındaki **token yaşam döngüsü** başvuru kılavuzudur.
:::

`AuthenticationClient` (`@omnitron-dev/netron-browser` paketinden),
tarayıcı tarafındaki kimlik doğrulama durumunu yönetir: token'ın nerede saklanacağı,
ne zaman yenileneceği, oturum açma/kapatma işlemlerinin sekmeler arasında nasıl yayılacağı ve
etkin olmayan bir oturumun ne zaman zaman aşımına uğrayacağı.

Her RPC çağrısının token'ı taşıması ve 401 durumunda yenilemenin otomatik olarak tetiklenmesi için
bunu bir taşıma istemcisine (HTTP veya WebSocket) bağlarsınız. React uygulamalarında genellikle netron-react'ın
[`AuthProvider`](./react.md#authentication) bileşeniyle sarmalanır; ancak istemci
tek başına da çalışır.

`packages/netron-browser/src/auth/` dizinine göre doğrulanmıştır.

## Bağlantı kurma {#wiring}

Taşıma istemcisine bir `AuthenticationClient` iletin. İstemci
her isteğe token'ı ekler ve yerleşik
`auth-error-handler` ara yazılımı 401 yanıtında yenileyip isteği yeniden dener:

```typescript
import { HttpClient } from '@omnitron-dev/netron-browser';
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

// Refresh-then-retry on 401 (and surface 403 / 429):
client.use(createAuthErrorMiddleware({
  authClient:        auth,
  onSessionExpired:  () => location.assign('/sign-in?reason=expired'),
}));

// On sign-in success (an AuthResult from your authenticate call):
auth.setAuth(result);

// On sign-out:
await auth.logout();   // POSTs logoutConfig.endpoint if set, then clearAuth()
```

> `AuthenticationClient` gerçek sınıftır — `AuthManager`,
> `setTokens` veya `clear()` yoktur. `setAuth()` /
> `clearAuth()` / `logout()` ve `getToken()` kullanın.

## Yapıcı seçenekleri {#constructor-options}

`new AuthenticationClient(options: AuthOptions)` — tüm alanlar isteğe bağlıdır:

| Seçenek | Varsayılan | Notlar |
| ------- | ---------- | ------ |
| `storage` | `new MemoryTokenStorage()` | Bir `TokenStorage` örneği (aşağıya bakın). **Varsayılan olarak güvenli** — localStorage değil, bellek. |
| `storageKey` | `'netron_auth_token'` | Kolaylık: `storage` belirtilmez ancak `storageKey` ayarlanırsa bir `LocalTokenStorage(storageKey)` oluşturulur |
| `autoRefresh` | `true` | Süre dolmadan önce yenileme zamanlar |
| `refreshThreshold` | `5 * 60_000` | `expiresAt` zamanından bu kadar ms önce yeniler |
| `autoAttach` | `true` | Giden isteklere token'ı ekler |
| `refreshConfig` | — | `{ endpoint, method?, headers?, buildBody? }` |
| `logoutConfig` | — | `{ endpoint, method?, headers?, includeToken? }` |
| `inactivityConfig` | `{ timeout: 30*60_000, events: ['click','keypress','mousemove'] }` | Hareketsizlikte otomatik oturum kapatma |
| `crossTabSync` | `{ enabled: true, syncKey: 'netron_auth_sync' }` | Sekmeler arasında oturum açma/kapatmayı senkronize eder |
| `transport` | — | Bir token aktarım stratejisi (Bearer / Çerez / Hibrit — aşağıya bakın) |

## Depolama arka uçları {#storage-backends}

`storage` parametresi bir `TokenStorage` **örneği** alır (dize değil).
`@omnitron-dev/netron-browser` içinden dört gerçekleme gelir:

| Sınıf | Kalıcılık | Kullanım alanı |
| ----- | --------- | -------------- |
| `MemoryTokenStorage` | yok (sayfa yenilemede silinir) | **Varsayılan.** En yüksek güvenlik; kullanıcı sayfa yenilemede yeniden kimlik doğrular |
| `LocalTokenStorage(key?)` | sekme kapatma + sayfa yenileme | Uzun ömürlü oturumlar; çoğu uygulama |
| `SessionTokenStorage(key?)` | sekme kapatma (sekme başına) | "Beni hatırla kapalı" |
| `NoopTokenStorage` | — | Çerez modu — tarayıcı bir HttpOnly çerezi tutar, istemci tarafında hiçbir şey saklanmaz |

```typescript
import { LocalTokenStorage, MemoryTokenStorage, NoopTokenStorage }
  from '@omnitron-dev/netron-browser';

new AuthenticationClient({ storage: new LocalTokenStorage('myapp:token') });
```

`TokenStorage` arayüzü `getToken() / setToken() /
removeToken() / hasToken()` yöntemlerinin yanı sıra genel `getValue() / setValue()
/ removeValue()` yöntemlerini içerir (istemci, token'ın yanında serileştirilmiş bir bağlamı kalıcı olarak saklar).

### Token aktarımları (Bearer / Çerez / Hibrit) {#token-transports-bearer--cookie--hybrid}

Token'ın sunucuya nasıl ulaştığı, takılabilir bir
`IClientTokenTransport` (T#176) ile belirlenir. Bir tanesini `transport` olarak iletin:

| Aktarım | Gönderdiği veri | Kullanım |
| ------- | --------------- | -------- |
| `BearerClientTokenTransport` | `Authorization: Bearer <token>` başlığı (+ WS üzerinde `?token=`) | Varsayılan bearer-token modeli |
| `CookieClientTokenTransport` | hiçbir şey — tarayıcının HttpOnly çerezi göndermesi için `credentials: 'include'` ayarlar | Çerez modu kimlik doğrulaması (`NoopTokenStorage` ile eşleştirin) |
| `HybridClientTokenTransport` | her ikisi — çerez kimlik bilgileri + bearer başlığı | Geçiş / çift mod |

```typescript
import { AuthenticationClient, NoopTokenStorage } from '@omnitron-dev/netron-browser';
import { CookieClientTokenTransport } from '@omnitron-dev/netron-browser';

// HttpOnly-cookie auth: no client-side token, browser sends the cookie.
const auth = new AuthenticationClient({
  storage:   new NoopTokenStorage(),
  transport: new CookieClientTokenTransport(),
});
```

## Token ve sonuç yapıları {#token--result-shapes}

Kimlik doğrulamanın ardından istemciye bir `AuthResult` verirsiniz (sunucunuzun
authenticate görevinin döndürdüğü yapı):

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

`setAuth(result)`, erişim token'ını
`metadata.accessToken` alanından, yenileme token'ını ise
`metadata.refreshToken` alanından okur ve proaktif yenileme için `context.token.expiresAt` değerini kullanır. Yalnızca yalın bir token için (tam sonuç olmadan)
`setToken(token, context?)` kullanın.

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

Proaktif yaklaşım (`autoRefresh` + `refreshThreshold`), saat kaymasını
ve yavaş ağları kapsar; reaktif `auth-error-handler` ara yazılımı ise
istek ortasında tetiklenen bir yenilemeyi ele alır.

### Eşzamanlı istek tekilleştirme {#concurrent-request-deduplication}

`refreshToken()`, tek bir paylaşılan
`refreshPromise` üzerinden eşzamanlı çağrıları birleştirir — aynı anda 401 alan birden fazla istek,
hepsi uç noktaya ayrı ayrı istek atmak yerine tek bir yenileme çağrısını paylaşır.

## Sekmeler arası senkronizasyon {#cross-tab-sync}

`crossTabSync: { enabled: true }` ile, bir sekmedeki oturum açma / oturum kapatma
storage `storage` olayı aracılığıyla diğer sekmelere yayılır (istemci
`crossTabSync.syncKey` anahtarına bir kayıt yazar):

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

(`enableCrossTabSync()` / `disableCrossTabSync()` çalışma zamanında açıp kapatır.) Sekmeler arası kimlik doğrulama senkronizasyonu `storage` olaylarını kullanır; ayrı olan
çok sekmeli WebSocket lider seçimi özelliği bundan bağımsızdır.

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

Zaman aşımı dolduğunda istemci `'inactivity'` olayını yayar,
(verilmişse) `onInactivity` işlevini çağırır ve ardından `clearAuth()` çalıştırır. Uygulamanızda tepki vermek için abone olun:

```typescript
auth.on('inactivity', () => navigate('/sign-in?reason=timeout'));
```

## Olay abonelikleri {#event-subscriptions}

`on(event, handler)` ile abone olun / `off(event, handler)` ile aboneliği kaldırın.
Altı olay türü:

```typescript
auth.on('authenticated',   ({ context })      => { /* signed in */ });
auth.on('unauthenticated', ()                 => { /* signed out / cleared */ });
auth.on('token-refreshed', ({ context })      => { /* token rotated */ });
auth.on('error',           ({ error, context })=> { /* refresh/logout failed */ });
auth.on('inactivity',      ({ lastActivity }) => { /* idle timeout */ });
auth.on('cross-tab-sync',  ({ type })         => { /* another tab changed auth */ });
```

## React entegrasyonu {#react-integration}

netron-react'ın `AuthProvider` bileşeni kimlik doğrulama yaşam döngüsünü sarmalar ve
`useAuth()` kancasını dışa açar. Oturum açma, sağlayıcının
`onLogin` işleyicisi üzerinden çalışır; bileşenler `login` / `logout` çağırır (tam sağlayıcı API'si için
[netron-react kimlik doğrulama bölümüne](./react.md#authentication) bakın):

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

`useAuth()` şunları döndürür: `{ isAuthenticated, user, login, logout,
refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole,
hasAllRoles }`.

### Rota koruyucuları {#route-guards}

```tsx
import { AuthGuard, GuestGuard } from '@omnitron-dev/netron-react/auth';

<Routes>
  <Route element={<GuestGuard redirectTo="/"><AuthLayout /></GuestGuard>}>
    <Route path="/sign-in" element={<SignInPage />} />
  </Route>
  <Route element={<AuthGuard redirectTo="/sign-in"><DashboardLayout /></AuthGuard>}>
    <Route path="/" element={<Dashboard />} />
  </Route>
</Routes>
```

`<AuthGuard>` kimlik doğrulandığında alt bileşenleri, aksi halde
`fallback` içeriğini işler (ve `redirectTo` yapabilir); `<GuestGuard>` bunun tersidir.
`<RoleGuard role="…">` / `<PermissionGuard permission="…">` ise RBAC'ye göre erişimi denetler.

### Rol tabanlı içerik erişimi {#role-gated-content}

```tsx
import { useAuth } from '@omnitron-dev/netron-react/auth';

function AdminPanel() {
  const { hasRole } = useAuth();
  if (!hasRole('admin')) return null;
  return <DestructiveOperations />;
}
```

`hasRole(role)` bağlamın `roles` alanını denetler; `hasAnyRole(roles)`
/ `hasAllRoles(roles)` ise dizi durumlarını kapsar.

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

İki adımlı akış, ihtiyaç duyulana kadar 2FA girişini parola formunun
dışında tutar. (React üzerinden `useAuth().login(values)` kullanmayı tercih edin —
sağlayıcının `onLogin` işlevini çalıştırır ve sizin yerinize `setAuth` çağırır.)

## WebAuthn / passkey ile oturum açma akışı {#sign-in-flow-with-webauthn--passkey}

```typescript
const challenge  = await client.invoke('auth', 'getWebAuthnChallenge', [{ email }]);
const credential = await navigator.credentials.get({ publicKey: challenge });
const result     = await client.invoke('auth', 'verifyWebAuthn', [{ credential }]);
auth.setAuth(result);
```

İstemci kaynağı önemsemez — yöntemden bağımsız olarak `setAuth`,
sonucu aynı şekilde saklar.

## Programatik token erişimi (ileri düzey) {#programmatic-token-access-advanced}

```typescript
const token   = auth.getToken();              // string | undefined (synchronous)
const isAuth  = auth.isAuthenticated();
const context = auth.getContext();            // AuthContext | undefined (userId, roles, …)
const session = auth.getSessionMetadata();    // { sessionId, loginTime, … } | undefined
const headers = auth.getAuthHeaders();        // e.g. { Authorization: 'Bearer …' }
```

RPC istemcisi dışındaki doğrudan `fetch` çağrıları için kullanışlıdır (dosya
yüklemeleri, üçüncü taraf SDK'lar) — `getAuthHeaders()` çıktısını isteğinize birleştirin.

## Özel yenileme {#custom-refresh}

`refreshConfig`, yenileme isteğini şekillendirir — yenileme işlemi düz bir
`POST { refreshToken }` olmadığında `buildBody` /
`headers` / `method` kullanın:

```typescript
new AuthenticationClient({
  refreshConfig: {
    endpoint:  '/auth/refresh',
    method:    'POST',
    headers:   { 'X-CSRF-Token': readCsrfCookie() },
    buildBody: (refreshToken) => JSON.stringify({ refreshToken }),
  },
});
```

## Güvenlik değerlendirmeleri {#security-considerations}

- **Varsayılan depolama bellektir** — varsayılan olarak güvenlidir. Yalnızca
  sayfa yenilemeleri arasında kalıcılığa ihtiyacınız olduğunda
  `LocalTokenStorage` seçin ve localStorage token'larına aynı kökendeki
  herhangi bir betik tarafından erişilebileceğini unutmayın (XSS = token ele geçirilmesi).
- **HttpOnly çerezler** XSS'e karşı bağışıktır ancak CSRF
  koruması gerektirir — `CookieClientTokenTransport` + `NoopTokenStorage`
  ve `csrf` ara yazılımını (`createCsrfMiddleware`) kullanın. Tek bir
  model seçin ve ona bağlı kalın.
- **Token'ları günlüğe yazmayın.** `debug` seviyesinde bile.
- **Hareketsizlik zaman aşımı** paylaşılan / herkese açık bilgisayarlar için önemlidir —
  varsayılan 30 dakikadır; yönetici arayüzleri için kısa tutun.
- **Token döndürme kancaları** (`auth.on('token-refreshed', …)`),
  bir güvenlik panosunda oturum döndürmeyi görünür kılabilir.

## En iyi uygulamalar {#best-practices}

- **Uygulama başına tek `AuthenticationClient`**, herhangi bir RPC
  çağrısı tetiklenmeden önce bağlanmış olmalıdır.
- **Token'ların otomatik akması için taşıyıcıya bağlayın** (`new HttpClient({ url, auth })`);
  401'de yenileme için `createAuthErrorMiddleware` ekleyin.
- **Gerçek bir `expiresAt` kullanın** (sonucun
  `context.token.expiresAt` alanı üzerinden); böylece `autoRefresh`
  her döngüde bir başarısız istek yerine proaktif olarak tetiklenir.
- Aksini gerektiren özel bir nedeniniz yoksa **`crossTabSync: { enabled: true }`** kullanın.

## Kaçınılması gereken yaklaşımlar {#anti-patterns}

- **Token'ları hem çerezlerde hem de localStorage'da saklamak.** Tek bir
  aktarım modeli seçin; karma yaklaşımlar yenileme / temizleme hatalarına yol açar.
- **`AuthManager` / `setTokens` aramak.** Bunlar
  mevcut değildir — doğrusu `AuthenticationClient` + `setAuth` / `clearAuth`'tır.

## Ayrıca bkz. {#see-also}

- [netron-react kimlik doğrulama](./react.md#authentication) — React sağlayıcısı + koruyucular
- [Ara yazılım](./middleware.md) — `createAuthMiddleware`, `createAuthErrorMiddleware`, `createCsrfMiddleware`
- [Çerez modu kimlik doğrulama](../../auth/index.md) — kapalı platform çerez modeli

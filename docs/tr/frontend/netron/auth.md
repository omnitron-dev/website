---
sidebar_position: 7
id: "tr/frontend/netron/auth"
slug: "/tr/docs/frontend/netron/auth"
title: "Kimlik doğrulama istemcisi"
description: "AuthenticationClient — token saklama, otomatik yenileme, sekmeler arası senkronizasyon ve hareketsizlik zaman aşımı."
locale: "tr"
canonicalId: "frontend/netron/auth"
canonicalSha256: "e097f5be95bfaffe"
---

# Kimlik doğrulama istemcisi {#auth-client}

:::info
Çatı genelindeki yetkilendirme modeli (izin dizeleri, ABAC, RLS köprüsü)
için [Kimlik Doğrulama ve Yetkilendirme](../../auth/index.md) sayfasından
başlayın. Bu sayfa, tarayıcı tarafındaki **token yaşam döngüsü** başvuru
kılavuzudur.
:::

`AuthenticationClient` (`@omnitron-dev/netron-browser` paketinden)
tarayıcı tarafındaki kimlik doğrulama durumunu yönetir: token'ın nerede
tutulacağı, ne zaman yenileneceği, oturum açma/kapama işlemlerinin sekmeler
arasında nasıl yayılacağı ve boşta kalan bir oturumun ne zaman zaman aşımına
uğratılacağı.

Bunu bir aktarım istemcisine (HTTP veya WebSocket) bağlarsınız; böylece
her RPC çağrısı token'ı taşır ve 401 yanıtında otomatik olarak yenileme
tetiklenir. React uygulamalarında genellikle netron-react'in
[`AuthProvider`](./react.md#authentication) bileşeniyle sarmalanır — ancak
istemci tek başına da çalışır.

`packages/netron-browser/src/auth/` dizinine göre doğrulanmıştır.

## Bağlantı kurulumu {#wiring}

Aktarım istemcisine bir `AuthenticationClient` örneği geçirin. İstemci her
isteğe token'ı ekler ve yerleşik `auth-error-handler` ara katmanı 401
durumunda yenileme yapıp isteği yeniden dener:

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
await auth.logout();   // POSTs logoutConfig.endpoint if set, then clearAuth()
```

> Gerçek sınıf `AuthenticationClient`'tır — `AuthManager`, `setTokens` veya
> `clear()` diye bir yapı yoktur. `setAuth()` / `clearAuth()` / `logout()`
> ve `getToken()` kullanın.

## Yapıcı seçenekleri {#constructor-options}

`new AuthenticationClient(options: AuthOptions)` — tüm alanlar isteğe bağlıdır:

| Seçenek | Varsayılan | Notlar |
| ------- | ---------- | ------ |
| `storage` | `new MemoryTokenStorage()` | Bir `TokenStorage` örneği (aşağıya bakın). **Varsayılan olarak güvenli** — localStorage değil, bellek. |
| `storageKey` | `'netron_auth_token'` | Kolaylık seçeneği: `storage` belirtilmez ancak `storageKey` ayarlanırsa bir `LocalTokenStorage(storageKey)` oluşturulur |
| `autoRefresh` | `true` | Süre dolmadan önce yenileme zamanlar |
| `refreshThreshold` | `5 * 60_000` | `expiresAt` değerinden bu kadar ms önce yeniler |
| `autoAttach` | `true` | Giden isteklere token'ı ekler |
| `refreshConfig` | — | `{ endpoint, method?, headers?, buildBody? }` |
| `logoutConfig` | — | `{ endpoint, method?, headers?, includeToken? }` |
| `inactivityConfig` | `{ timeout: 30*60_000, events: ['click','keypress','mousemove'] }` | Boşta kalma durumunda otomatik oturum kapatma |
| `crossTabSync` | `{ enabled: true, syncKey: 'netron_auth_sync' }` | Oturum açma/kapama durumunu sekmeler arasında senkronize eder |
| `transport` | — | Bir token aktarım stratejisi (Bearer / Cookie / Hybrid — aşağıya bakın) |

## Depolama arka uçları {#storage-backends}

`storage` parametresi bir dize değil, bir `TokenStorage` **örneği** alır.
`@omnitron-dev/netron-browser` içinden dört gerçekleme sunulur:

| Sınıf | Kalıcılık | Kullanım alanı |
| ----- | --------- | -------------- |
| `MemoryTokenStorage` | yok (sayfa yenilemede silinir) | **Varsayılan.** En yüksek güvenlik; kullanıcı yenilemede tekrar giriş yapar |
| `LocalTokenStorage(key?)` | sekme kapatma + yenileme | Uzun ömürlü oturumlar; çoğu uygulama |
| `SessionTokenStorage(key?)` | sekme kapatma (sekme başına) | "Beni hatırla kapalı" |
| `NoopTokenStorage` | — | Çerez modu — tarayıcı bir HttpOnly çerez tutar, istemci tarafında hiçbir şey saklanmaz |

```typescript
import { LocalTokenStorage, MemoryTokenStorage, NoopTokenStorage }
  from '@omnitron-dev/netron-browser';

new AuthenticationClient({ storage: new LocalTokenStorage('myapp:token') });
```

`TokenStorage` arayüzü `getToken() / setToken() / removeToken() /
hasToken()` metotlarının yanı sıra genel amaçlı `getValue() / setValue() /
removeValue()` metotlarını içerir (istemci, token'ın yanında serileştirilmiş
bir bağlamı da kalıcı olarak saklar).

### Token aktarım yöntemleri (Bearer / Cookie / Hybrid) {#token-transports-bearer--cookie--hybrid}

Token'ın sunucuya nasıl ulaştırıldığı, takılabilir bir
`IClientTokenTransport` (T#176) ile belirlenir. `transport` olarak birini
geçirin:

| Aktarım | Gönderdiği | Kullanım |
| ------- | ---------- | -------- |
| `BearerClientTokenTransport` | `Authorization: Bearer <token>` başlığı (+ WS üzerinde `?token=`) | Varsayılan bearer-token modeli |
| `CookieClientTokenTransport` | hiçbir şey — tarayıcının HttpOnly çerezi göndermesi için `credentials: 'include'` ayarlar | Çerez modunda kimlik doğrulama (`NoopTokenStorage` ile eşleştirin) |
| `HybridClientTokenTransport` | her ikisi de — çerez kimlik bilgileri + bearer başlığı | Geçiş / çift mod |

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

Kimlik doğrulamasından sonra istemciye bir `AuthResult` (sunucunuzun
authenticate görevinin döndürdüğü yapı) verirsiniz:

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

`setAuth(result)` erişim token'ını `metadata.accessToken` alanından,
yenileme token'ını `metadata.refreshToken` alanından okur ve proaktif
yenileme için `context.token.expiresAt` değerini kullanır. Yalın bir token
(tam sonuç olmadan) için `setToken(token, context?)` kullanın; `setToken`
çağrısı önceki yenileme token'ını düşürür ve kullanıcı ya da opak token
değiştiğinde `sessionId` değerini yeniler.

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

Proaktif yenileme (`autoRefresh` + `refreshThreshold`) saat sapmalarını ve
yavaş ağları kapsar; reaktif `auth-error-handler` ara katmanı ise istek
sırasında tetiklenen bir yenilemeyi ele alır.

### Eşzamanlı istek tekilleştirme ve oturum yalıtımı {#concurrent-request-deduplication}

`refreshToken()` eşzamanlı çağrıları yalnızca **aynı yenileme token'ını**
paylaştıklarında birleştirir. Bir yenileme işlemi sürerken oturum kapatma,
oturum değiştirme (`setAuth` / `clearAuth`) veya token değişikliği olursa,
`AuthenticationClient` geçersiz kılınan `fetch` isteğini iptal eder ve eski
yenilemeyi çağıranlara `{ success: false, error: 'Token refresh superseded' }`
sonucuyla döner.

Her oturum geçişi `auth.getSessionRevision()` değerini artırır (aynı
kullanıcı için sıradan yenilemeler revizyonu sabit tutar). `HttpClient`,
`WebSocketClient` ve `createAuthErrorMiddleware` bir isteği göndermeden
önce `auth:revision` değerini yakalar: gönderimden önce oturum değişirse
çağrı bir `AbortError` (`'Session changed'`) ile iptal edilir ve önceki bir
oturumdan kalan eski bir `401` yanıtı yeni bir oturumu asla temizlemez veya
onun içine yeniden deneme yapmaz.

### Kimlik doğrulama kapsamı değişikliklerini izleme (`watchAuthScope`) {#watching-auth-scope-changes}

Rutin aynı kapsamlı token yenilemelerinde sıfırlama yapmadan, etkin kimlik
veya yetki kapsamı değiştiğinde uygulama ya da önbellek durumunu temizlemek
için `@omnitron-dev/netron-browser` paketinden dışa aktarılan
`watchAuthScope(auth, onChange)` işlevini kullanın:

```typescript
import { AuthenticationClient, watchAuthScope } from '@omnitron-dev/netron-browser';

const auth = new AuthenticationClient();
const stopWatching = watchAuthScope(auth, () => {
  // Runs when sessionId, userId, roles, permissions, scopes, token
  // type/issuer/audience change, or when tokens are opaque / carry metadata
});
```

`watchAuthScope`, `'authenticated'`, `'unauthenticated'` ve
`'cross-tab-sync'` olaylarına abone olur; `[sessionId, userId, roles,
permissions, scopes, token.type, token.issuer, token.audience]` alanlarını
karşılaştırır ve opak token'larda (`sessionId` veya `userId` eksik) ya da
boş olmayan `context.metadata` durumunda ihtiyatlı biçimde tetiklenir.
`NetronReactClient` ve `MultiBackendClient`, `watchAuthScope` bağlantısını
otomatik olarak kurar.

## Sekmeler arası senkronizasyon {#cross-tab-sync}

`crossTabSync: { enabled: true }` ayarlandığında, bir sekmedeki oturum
açma / kapatma işlemi `storage` olayı aracılığıyla diğer sekmelere yayılır
(istemci `crossTabSync.syncKey` anahtarına bir kayıt yazar):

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

(`enableCrossTabSync()` / `disableCrossTabSync()` bunu çalışma zamanında
açıp kapatır.) Sekmeler arası senkronizasyon olayında, alıcı sekme
depolamadan geri yükleme yapmadan önce yerel durumunu kimlik doğrulanmamış
duruma sıfırlar ve hareketsizlik zamanlayıcısını da sıfırlar. Sekmeler arası
kimlik doğrulama senkronizasyonu `storage` olaylarını kullanır; ayrı çok
sekmeli WebSocket lider seçimi özelliği bununla ilişkili değildir.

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

Zaman aşımı dolduğunda istemci `'inactivity'` olayını yayınlar,
verilmişse `onInactivity` işlevini çağırır ve ardından `clearAuth()`
çalıştırır. Uygulamanızda tepki vermek için abone olun:

```typescript
auth.on('inactivity', () => navigate('/sign-in?reason=timeout'));
```

## Olay abonelikleri {#event-subscriptions}

`on(event, handler)` ile abone olun / `off(event, handler)` ile aboneliği
kaldırın. Altı olay türü şunlardır:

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
sarmalar ve `useAuth()` hook'unu sunar. Oturum açma işlemi sağlayıcının
`onLogin` işleyicisi üzerinden çalışır; bileşenler `login` / `logout`
çağırır (tam sağlayıcı API'si için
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

`<AuthGuard>` kimlik doğrulandığında alt bileşenleri, aksi halde `fallback`
prop'unu işler (ve `redirectTo` ile yönlendirme yapabilir); `<GuestGuard>`
bunun tersidir. `<RoleGuard role="…">` / `<PermissionGuard permission="…">`
ise RBAC temelinde erişim kapısı uygular.

### Rol kısıtlamalı içerik {#role-gated-content}

```tsx
import { useAuth } from '@omnitron-dev/netron-react/auth';

function AdminPanel() {
  const { hasRole } = useAuth();
  if (!hasRole('admin')) return null;
  return <DestructiveOperations />;
}
```

`hasRole(role)` bağlamın `roles` alanını kontrol eder; `hasAnyRole(roles)` /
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

İki adımlı akış, ihtiyaç duyulana kadar 2FA girişini parola formunun
dışında tutar. (React üzerinden `useAuth().login(values)` kullanmanız
önerilir — sağlayıcının `onLogin` işlevini çalıştırır ve sizin yerinize
`setAuth` çağırır.)

## WebAuthn / passkey ile oturum açma akışı {#sign-in-flow-with-webauthn--passkey}

```typescript
const challenge  = await client.invoke('auth', 'getWebAuthnChallenge', [{ email }]);
const credential = await navigator.credentials.get({ publicKey: challenge });
const result     = await client.invoke('auth', 'verifyWebAuthn', [{ credential }]);
auth.setAuth(result);
```

İstemci kaynağın ne olduğunu önemsemez — yöntemden bağımsız olarak
`setAuth` sonucu aynı şekilde saklar.

## Programatik token erişimi (ileri düzey) {#programmatic-token-access-advanced}

```typescript
const token    = auth.getToken();              // string | undefined (synchronous)
const isAuth   = auth.isAuthenticated();
const revision = auth.getSessionRevision();    // monotonic session counter (stable across same-user refresh)
const context  = auth.getContext();            // AuthContext | undefined (userId, roles, …)
const session  = auth.getSessionMetadata();    // { sessionId, loginTime, … } | undefined
const headers  = auth.getAuthHeaders();        // e.g. { Authorization: 'Bearer …' }
```

RPC istemcisi dışındaki doğrudan `fetch` çağrıları (dosya yüklemeleri,
üçüncü taraf SDK'lar) için kullanışlıdır — `getAuthHeaders()` sonucunu
isteğinize birleştirin.

## Özel yenileme {#custom-refresh}

`refreshConfig` yenileme isteğini şekillendirir — yenileme işlemi düz bir
`POST { refreshToken }` olmadığında `buildBody` / `headers` / `method`
alanlarını kullanın:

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

## Güvenlik değerlendirmeleri {#security-considerations}

- **Varsayılan depolama bellektir** — varsayılan olarak güvenlidir.
  Yalnızca sayfa yenilemeleri arasında kalıcılığa ihtiyacınız olduğunda
  `LocalTokenStorage` kullanmayı seçin ve localStorage içindeki token'lara
  aynı kökendeki (origin) herhangi bir betiğin erişebileceğini (XSS = token
  ele geçirilmesi) göz önünde bulundurun.
- **HttpOnly çerezler** XSS'e karşı bağışıktır ancak CSRF koruması
  gerektirir — `CookieClientTokenTransport` + `NoopTokenStorage` ve `csrf`
  ara katmanını (`createCsrfMiddleware`) kullanın. Tek bir model seçin ve
  ona sadık kalın.
- **Token'ları günlüğe (log) yazmayın.** `debug` düzeyinde bile.
- **Hareketsizlik zaman aşımı** paylaşılan / halka açık bilgisayarlar için
  önemlidir — varsayılan 30 dakikadır; yönetici arayüzleri için kısa tutun.
- **Token rotasyon kancaları** (`auth.on('token-refreshed', …)`) bir
  güvenlik panosunda oturum rotasyonunu görünür kılabilir.

## En iyi uygulamalar {#best-practices}

- **Uygulama başına bir `AuthenticationClient`**, herhangi bir RPC
  çağrısı yapılmadan önce bağlanmalıdır.
- **Aktarım katmanına bağlayın** (`new HttpClient({ url, auth })`),
  böylece token'lar otomatik olarak akar; 401 durumunda yenileme için
  `createAuthErrorMiddleware` ekleyin.
- **Gerçek bir `expiresAt` kullanın** (sonucun `context.token.expiresAt`
  alanı üzerinden), böylece `autoRefresh` döngü başına bir başarısız istek
  yerine proaktif olarak tetiklenir.
- Özel bir nedeniniz yoksa **`crossTabSync: { enabled: true }`** kullanın.

## Kaçınılması gereken kalıplar {#anti-patterns}

- **Token'ları hem çerezlerde hem de localStorage'da saklamak.** Tek bir
  aktarım modeli seçin; karma yaklaşımlar yenileme / temizleme hatalarına yol
  açar.
- **`AuthManager` / `setTokens` aramak.** Bunlar mevcut değildir — doğrusu
  `AuthenticationClient` + `setAuth` / `clearAuth`'tur.

## Ayrıca bkz. {#see-also}

- [netron-react kimlik doğrulama](./react.md#authentication) — React sağlayıcısı ve koruyucuları
- [Ara katmanlar (Middleware)](./middleware.md) — `createAuthMiddleware`, `createAuthErrorMiddleware`, `createCsrfMiddleware`
- [Çerez modunda kimlik doğrulama](../../auth/index.md) — kapalı platform çerez modeli

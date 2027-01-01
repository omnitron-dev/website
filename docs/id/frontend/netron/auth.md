---
sidebar_position: 7
id: "id/frontend/netron/auth"
slug: "/id/docs/frontend/netron/auth"
title: "Klien autentikasi"
description: "AuthenticationClient — penyimpanan token, pembaruan otomatis, sinkronisasi lintas tab, batas waktu ketidakaktifan."
locale: "id"
canonicalId: "frontend/netron/auth"
canonicalSha256: "4d01ef18af2b77ed"
---

# Klien autentikasi {#auth-client}

:::info
Untuk model otorisasi di seluruh kerangka kerja (string izin,
ABAC, jembatan RLS), mulailah dari [Autentikasi & Otorisasi](../../auth/index.md).
Halaman ini adalah referensi **siklus hidup token** di sisi browser.
:::

`AuthenticationClient` (dari `@omnitron-dev/netron-browser`)
mengelola status autentikasi di sisi browser: di mana token disimpan,
kapan harus diperbarui, cara menyebarkan status masuk/keluar antar tab, dan
kapan menghentikan sesi yang menganggur.

Anda melampirkannya ke klien transpor (HTTP atau WebSocket) sehingga setiap
panggilan RPC membawa token, dan pembaruan dijalankan secara otomatis saat
terjadi 401. Pada aplikasi React, ini biasanya dibungkus oleh
[`AuthProvider`](./react.md#authentication) dari netron-react — namun klien ini
tetap dapat bekerja secara mandiri.

Diverifikasi terhadap `packages/netron-browser/src/auth/`.

## Penghubungan {#wiring}

Berikan `AuthenticationClient` ke klien transpor. Klien
akan melampirkan token ke setiap permintaan dan middleware bawaan
`auth-error-handler` akan memperbarui + mencoba ulang saat terjadi 401:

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

> `AuthenticationClient` adalah kelas yang sebenarnya — tidak ada
> `AuthManager`, tidak ada `setTokens`, dan tidak ada `clear()`. Gunakan `setAuth()` /
> `clearAuth()` / `logout()` dan `getToken()`.

## Opsi konstruktor {#constructor-options}

`new AuthenticationClient(options: AuthOptions)` — semua field bersifat opsional:

| Opsi | Default | Catatan |
| ---- | ------- | ------- |
| `storage` | `new MemoryTokenStorage()` | Sebuah instans `TokenStorage` (lihat di bawah). **Aman secara default** — memori, bukan localStorage. |
| `storageKey` | `'netron_auth_token'` | Kemudahan: jika `storage` tidak diisi tetapi `storageKey` diatur, sebuah `LocalTokenStorage(storageKey)` akan dibuat |
| `autoRefresh` | `true` | Jadwalkan pembaruan sebelum kedaluwarsa |
| `refreshThreshold` | `5 * 60_000` | Perbarui sekian ms sebelum `expiresAt` |
| `autoAttach` | `true` | Lampirkan token ke permintaan keluar |
| `refreshConfig` | — | `{ endpoint, method?, headers?, buildBody? }` |
| `logoutConfig` | — | `{ endpoint, method?, headers?, includeToken? }` |
| `inactivityConfig` | `{ timeout: 30*60_000, events: ['click','keypress','mousemove'] }` | Keluar otomatis saat menganggur |
| `crossTabSync` | `{ enabled: true, syncKey: 'netron_auth_sync' }` | Sinkronkan status masuk/keluar antar tab |
| `transport` | — | Strategi transpor token (Bearer / Cookie / Hybrid — lihat di bawah) |

## Backend penyimpanan {#storage-backends}

`storage` menerima **instans** `TokenStorage` (bukan string).
Empat implementasi tersedia dari `@omnitron-dev/netron-browser`:

| Kelas | Bertahan melewati | Kasus penggunaan |
| ----- | ----------------- | ---------------- |
| `MemoryTokenStorage` | tidak ada (reload menghapus data) | **Default.** Keamanan tertinggi; pengguna mengautentikasi ulang saat reload |
| `LocalTokenStorage(key?)` | penutupan tab + reload | Sesi berumur panjang; sebagian besar aplikasi |
| `SessionTokenStorage(key?)` | penutupan tab (per-tab) | "Remember me nonaktif" |
| `NoopTokenStorage` | — | Mode cookie — browser menyimpan cookie HttpOnly, tidak ada yang disimpan di sisi klien |

```typescript
import { LocalTokenStorage, MemoryTokenStorage, NoopTokenStorage }
  from '@omnitron-dev/netron-browser';

new AuthenticationClient({ storage: new LocalTokenStorage('myapp:token') });
```

Antarmuka `TokenStorage` terdiri dari `getToken() / setToken() /
removeToken() / hasToken()` ditambah metode generik `getValue() / setValue()
/ removeValue()` (klien menyimpan konteks yang diserialisasi
bersama token). `LocalTokenStorage` dan `SessionTokenStorage` bersifat
best-effort: kegagalan penulisan penyimpanan (seperti pembatasan penjelajahan privat atau
kuota yang terlampaui) diabaikan secara diam-diam alih-alih melempar error.

### Transpor token (Bearer / Cookie / Hybrid) {#token-transports-bearer--cookie--hybrid}

Cara token mencapai server menggunakan
`IClientTokenTransport` (T#176) yang dapat diganti-ganti. Berikan salah satunya sebagai `transport`:

| Transpor | Mengirim | Opsi / Penggunaan |
| -------- | -------- | ----------------- |
| `BearerClientTokenTransport` | Header `Authorization: Bearer <token>` (+ `?token=` pada WS) | Model bearer-token default; menerima `{ headerName?, tokenPrefix?, wsQueryParam? }` |
| `CookieClientTokenTransport` | tidak ada — menyetel `credentials: 'include'` agar browser mengirim cookie HttpOnly | Autentikasi mode cookie (pasangkan dengan `NoopTokenStorage`); menerima `{ credentials? }` |
| `HybridClientTokenTransport` | keduanya — kredensial cookie + header bearer | Migrasi / mode ganda; menerima `{ bearer?, cookie? }` |

```typescript
import { AuthenticationClient, NoopTokenStorage } from '@omnitron-dev/netron-browser';
import { CookieClientTokenTransport } from '@omnitron-dev/netron-browser';

// HttpOnly-cookie auth: no client-side token, browser sends the cookie.
const auth = new AuthenticationClient({
  storage:   new NoopTokenStorage(),
  transport: new CookieClientTokenTransport(),
});
```

:::warning{title="Batasan pembaruan dan logout pada mode cookie"}
Pada `v0.4.46`, pemanggilan `fetch()` bawaan `AuthenticationClient` untuk `refreshConfig` dan `logoutConfig`
**tidak** meneruskan `credentials: 'include'` milik `transport`, dan
`refreshToken()` langsung mengembalikan `{ success: false, error: 'No refresh token available' }`
ketika tidak ada `refreshToken` yang disimpan di klien (yang selalu terjadi dengan
`NoopTokenStorage`). Dalam mode cookie HttpOnly, lakukan pembaruan dan logout melalui
pemanggilan `fetch(..., { credentials: 'include' })` atau RPC secara eksplisit lalu panggil
`auth.setAuth(result)` / `auth.clearAuth()`.
:::

## Bentuk token + hasil {#token--result-shapes}

Setelah mengautentikasi, Anda menyerahkan `AuthResult` kepada klien (bentuk
yang dikembalikan oleh task autentikasi server Anda):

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

`setAuth(result)` tidak melakukan apa-apa secara diam-diam jika `!result.success || !result.context`;
jika valid, metode ini mengambil token akses dari `metadata.accessToken`, dengan fallback
ke `metadata.token` dan `context.metadata.token`, membaca `metadata.refreshToken`,
dan menggunakan `context.token.expiresAt` untuk pembaruan proaktif. Untuk token mentah (tanpa
hasil lengkap), gunakan `setToken(token, context?)`: memberikan string kosong akan memanggil
`clearAuth()`, pembaruan pengguna yang sama mempertahankan `refreshToken` dan
`sessionId` yang ada, serta mengganti pengguna atau token buram (opaque) akan membuang
`refreshToken` sebelumnya dan merotasi `sessionId`.

## Alur pembaruan otomatis {#auto-refresh-flow}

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

Pendekatan proaktif (`autoRefresh` + `refreshThreshold`) menangani perbedaan jam (clock skew)
dan jaringan lambat; middleware reaktif `auth-error-handler`
menangani pembaruan yang terpicu di tengah permintaan.

### Deduplikasi permintaan konkuren dan isolasi sesi {#concurrent-request-deduplication}

`refreshToken()` menggabungkan panggilan konkuren hanya jika keduanya berbagi **refresh
token yang sama**. Jika logout, penggantian sesi (`setAuth` / `clearAuth`), atau
perubahan token terjadi saat pembaruan sedang berjalan, `AuthenticationClient` membatalkan
`fetch` yang tergantikan dan menyelesaikan pemanggil dari pembaruan lama dengan
`{ success: false, error: 'Token refresh superseded' }`.

Setiap transisi sesi menaikkan nilai `auth.getSessionRevision()` (pembaruan biasa
untuk pengguna yang sama mempertahankan revisi tetap stabil). `HttpClient`, `WebSocketClient`,
dan `createAuthErrorMiddleware` menangkap `auth:revision` sebelum mengirim
permintaan: jika sesi berubah sebelum dikirim, panggilan dibatalkan dengan
`AbortError` (`'Session changed'`), dan `401` usang dari sesi sebelumnya
tidak akan pernah menghapus atau mencoba ulang ke dalam sesi yang lebih baru.

### Memantau perubahan cakupan autentikasi (`watchAuthScope`) {#watching-auth-scope-changes}

Gunakan `watchAuthScope(auth, onChange)` (diekspor dari
`@omnitron-dev/netron-browser`) untuk menghapus status aplikasi atau cache ketika
identitas efektif atau cakupan izin berubah tanpa mereset pada pembaruan
token rutin dengan cakupan yang sama:

```typescript
import { AuthenticationClient, watchAuthScope } from '@omnitron-dev/netron-browser';

const auth = new AuthenticationClient();
const stopWatching = watchAuthScope(auth, () => {
  // Runs when sessionId, userId, roles, permissions, scopes, token
  // type/issuer/audience change, or when tokens are opaque / carry metadata
});
```

`watchAuthScope` berlangganan pada `'authenticated'`, `'unauthenticated'`, dan
`'cross-tab-sync'`, membandingkan `[sessionId, userId, roles, permissions, scopes,
token.type, token.issuer, token.audience]`, serta secara konservatif terpicu pada
token buram (`sessionId` atau `userId` tidak ada) atau `context.metadata` yang tidak kosong.
`NetronReactClient` dan `MultiBackendClient` menghubungkan `watchAuthScope` secara otomatis.

## Sinkronisasi lintas tab {#cross-tab-sync}

Dengan `crossTabSync: { enabled: true }`, proses masuk / keluar di satu
tab disebarkan ke tab lain melalui event `storage` (klien
menulis rekaman ke `crossTabSync.syncKey`):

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

(`enableCrossTabSync()` / `disableCrossTabSync()` mengaktifkan atau menonaktifkannya saat
runtime.) Pada event sinkronisasi lintas tab, tab penerima mereset status lokalnya menjadi
tidak terautentikasi sebelum memulihkan dari penyimpanan dan mereset timer ketidakaktifan.
Sinkronisasi autentikasi lintas tab menggunakan event `storage`; fitur pemilihan
pemimpin WebSocket multi-tab yang terpisah tidak berkaitan dengan ini.

## Batas waktu ketidakaktifan {#inactivity-timeout}

```typescript
new AuthenticationClient({
  inactivityConfig: {
    timeout: 30 * 60_000,
    events:  ['click', 'keypress', 'mousemove'],   // activity resets the timer
    onInactivity: () => { /* optional callback */ },
  },
});
```

Ketika batas waktu habis, klien memancarkan `'inactivity'`, memanggil
`onInactivity` (jika diberikan), lalu `clearAuth()`. Berlangganan untuk bereaksi
di aplikasi Anda:

```typescript
auth.on('inactivity', () => navigate('/sign-in?reason=timeout'));
```

## Langganan event {#event-subscriptions}

Berlangganan dengan `on(event, handler)` / berhenti berlangganan dengan
`off(event, handler)`. Keenam tipe event tersebut adalah:

```typescript
auth.on('authenticated',   ({ context })      => { /* signed in */ });
auth.on('unauthenticated', ()                 => { /* signed out / cleared */ });
auth.on('token-refreshed', ({ context })      => { /* token rotated */ });
auth.on('error',           ({ error, context })=> { /* refresh/logout failed */ });
auth.on('inactivity',      ({ lastActivity }) => { /* idle timeout */ });
auth.on('cross-tab-sync',  ({ type })         => { /* another tab changed auth */ });
```

## Integrasi React {#react-integration}

`AuthProvider` dari netron-react membungkus siklus hidup autentikasi dan
mengekspos `useAuth()`. Proses masuk berjalan melalui handler `onLogin` milik
provider; komponen memanggil `login` / `logout` (lihat
[bagian autentikasi netron-react](./react.md#authentication) untuk
API provider selengkapnya):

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

`useAuth()` mengembalikan `{ isAuthenticated, isLoading, user, token, error, login,
logout, refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole,
hasAllRoles }`.

Berikan `AuthenticationClient` yang sudah ada melalui prop `client` pada `AuthProvider` saat
berbagi autentikasi dengan `NetronReactClient` atau saat mengonfigurasi
`CookieClientTokenTransport`, `HybridClientTokenTransport`, `inactivityConfig`,
atau `crossTabSync` (`AuthConfig` hanya meneruskan `storage: 'local' | 'session' | 'memory'`,
`autoRefresh`, `refreshThreshold`, `refreshEndpoint`, dan `logoutEndpoint`).
`AuthProvider` juga menerima callback `onAuthenticated`, `onLogout`, dan `onError`.
Ekspor pendamping dari `@omnitron-dev/netron-react/auth` mencakup
`useAuthRequired`, `useUser`, `useIsAuthenticated`, `<Show>`, dan `<Hide>`.

### Penjaga rute {#route-guards}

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

`<AuthGuard>` merender children saat terautentikasi, atau merender status `fallback`
atau `loading`-nya, dan juga menerima prop RBAC/kustom bawaan (`roles`,
`allRoles`, `permissions`, `allPermissions`, `authorize`); `<GuestGuard>` adalah
kebalikannya. `<RoleGuard role="…">` dan `<PermissionGuard permission="…">`
menyediakan gerbang RBAC khusus. Perhatikan bahwa `redirectTo` pada `AuthGuard` dan
`GuestGuard` menavigasi melalui `window.location.href = redirectTo` (muat ulang
halaman penuh alih-alih navigasi router SPA).

### Konten berbasis peran {#role-gated-content}

```tsx
import { useAuth } from '@omnitron-dev/netron-react/auth';

function AdminPanel() {
  const { hasRole } = useAuth();
  if (!hasRole('admin')) return null;
  return <DestructiveOperations />;
}
```

`hasRole(role)` memeriksa `roles` milik konteks; `hasAnyRole(roles)`
/ `hasAllRoles(roles)` menangani kasus array.

## Alur masuk dengan 2FA {#sign-in-flow-with-2fa}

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

Alur dua langkah memisahkan input 2FA dari formulir kata sandi
sampai diperlukan. (Melalui React, utamakan `useAuth().login(values)` —
ini menjalankan `onLogin` milik provider dan memanggil `setAuth` untuk Anda.)

## Alur masuk dengan WebAuthn / passkey {#sign-in-flow-with-webauthn--passkey}

```typescript
const challenge  = await client.invoke('auth', 'getWebAuthnChallenge', [{ email }]);
const credential = await navigator.credentials.get({ publicKey: challenge });
const result     = await client.invoke('auth', 'verifyWebAuthn', [{ credential }]);
auth.setAuth(result);
```

Klien tidak mempedulikan sumbernya — `setAuth` menyimpan
hasilnya dengan cara yang sama terlepas dari metodenya.

## Akses token secara programatik (lanjutan) {#programmatic-token-access-advanced}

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

Gunakan `auth.setRefreshToken(token, expiresAt?)` untuk memperbarui refresh token
secara langsung, dan panggil `auth.destroy()` saat membuang instans klien untuk melepaskan
listener penyimpanan/aktivitas `window` serta timernya. Berguna untuk pemanggilan `fetch` langsung
di luar klien RPC (unggah berkas, SDK pihak ketiga) — gabungkan
`getAuthHeaders()` dan `getRequestCredentials()` ke dalam permintaan Anda.

## Pembaruan kustom {#custom-refresh}

`refreshConfig` membentuk permintaan pembaruan — gunakan `buildBody` /
`headers` / `method` saat pembaruan bukan sekadar
`POST { refreshToken }`:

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

## Pertimbangan keamanan {#security-considerations}

- **Penyimpanan default adalah memori** — aman secara default. Pilih
  `LocalTokenStorage` hanya ketika Anda membutuhkan persistensi melewati
  reload, dan pahami bahwa token di localStorage dapat diakses
  oleh skrip mana pun pada origin tersebut (XSS = kompromi token).
- **Cookie HttpOnly** kebal terhadap XSS tetapi memerlukan perlindungan
  CSRF — gunakan `CookieClientTokenTransport` + `NoopTokenStorage`
  serta middleware `csrf` (`createCsrfMiddleware`). Pilih satu
  model dan konsistenlah menggunakannya.
- **Jangan mencatat token ke log.** Bahkan pada level `debug`.
- **Batas waktu ketidakaktifan** penting untuk komputer bersama / publik —
  default 30 menit; buat tetap singkat untuk antarmuka admin.
- **Hook rotasi token** (`auth.on('token-refreshed', …)`) dapat
  menampilkan rotasi sesi di dasbor keamanan.

## Praktik terbaik {#best-practices}

- **Satu `AuthenticationClient` per aplikasi**, dihubungkan sebelum panggilan RPC
  apa pun dijalankan.
- **Pasang ke transport** (`new HttpClient({ url, auth })`)
  agar token mengalir secara otomatis; tambahkan `createAuthErrorMiddleware`
  untuk penyegaran saat 401.
- **Gunakan `expiresAt` yang sebenarnya** (melalui
  `context.token.expiresAt` pada hasil) agar `autoRefresh` berjalan secara proaktif
  alih-alih mengalami satu permintaan gagal per siklus.
- **`crossTabSync: { enabled: true }`** kecuali Anda memiliki
  alasan khusus untuk tidak menggunakannya.

## Anti-pola {#anti-patterns}

- **Menyimpan token di cookie dan localStorage sekaligus.** Pilih satu
  model transport; pendekatan campuran menyebabkan bug penyegaran / penghapusan.
- **Mencoba menggunakan `AuthManager` / `setTokens`.** Keduanya tidak
  ada — yang benar adalah `AuthenticationClient` + `setAuth` / `clearAuth`.

## Lihat juga {#see-also}

- [Autentikasi netron-react](./react.md#authentication) — provider + guard React
- [Middleware](./middleware.md) — `createAuthMiddleware`, `createAuthErrorMiddleware`, `createCsrfMiddleware`
- [Autentikasi mode cookie](../../auth/index.md) — model cookie platform tertutup

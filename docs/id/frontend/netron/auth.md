---
sidebar_position: 7
id: "id/frontend/netron/auth"
slug: "/id/docs/frontend/netron/auth"
title: "Klien autentikasi"
description: "AuthenticationClient — penyimpanan token, pembaruan otomatis, sinkronisasi lintas-tab, batas waktu ketidakaktifan."
locale: "id"
canonicalId: "frontend/netron/auth"
canonicalSha256: "e097f5be95bfaffe"
---

# Klien autentikasi {#auth-client}

:::info
Untuk model otorisasi di seluruh framework (string izin,
ABAC, jembatan RLS), mulailah dari [Autentikasi & Otorisasi](../../auth/index.md).
Halaman ini adalah referensi **siklus hidup token** di sisi browser.
:::

`AuthenticationClient` (dari `@omnitron-dev/netron-browser`)
mengelola state autentikasi di sisi browser: di mana token disimpan,
kapan harus diperbarui, cara menyebarkan status masuk/keluar antar tab, dan
kapan sesi yang diam harus berakhir.

Anda memasangnya ke klien transport (HTTP atau WebSocket) sehingga setiap
panggilan RPC membawa token, dan pembaruan token berjalan otomatis saat
respons 401. Di aplikasi React, klien ini biasanya dibungkus oleh
[`AuthProvider`](./react.md#authentication) milik netron-react — namun
klien ini juga bekerja secara mandiri.

Diverifikasi terhadap `packages/netron-browser/src/auth/`.

## Penyambungan {#wiring}

Berikan `AuthenticationClient` ke klien transport. Klien
melampirkan token ke setiap permintaan dan middleware bawaan
`auth-error-handler` memperbarui + mencoba ulang saat terjadi 401:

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

> `AuthenticationClient` adalah kelas yang sebenarnya — tidak ada
> `AuthManager`, tidak ada `setTokens`, tidak ada `clear()`. Gunakan `setAuth()` /
> `clearAuth()` / `logout()` dan `getToken()`.

## Opsi konstruktor {#constructor-options}

`new AuthenticationClient(options: AuthOptions)` — semua field bersifat opsional:

| Opsi | Default | Catatan |
| ---- | ------- | ------- |
| `storage` | `new MemoryTokenStorage()` | Instance `TokenStorage` (lihat di bawah). **Aman secara default** — memori, bukan localStorage. |
| `storageKey` | `'netron_auth_token'` | Kemudahan praktis: jika `storage` tidak diisi tetapi `storageKey` disetel, `LocalTokenStorage(storageKey)` akan dibuat |
| `autoRefresh` | `true` | Menjadwalkan pembaruan sebelum kedaluwarsa |
| `refreshThreshold` | `5 * 60_000` | Memperbarui sekian ms sebelum `expiresAt` |
| `autoAttach` | `true` | Melampirkan token ke permintaan keluar |
| `refreshConfig` | — | `{ endpoint, method?, headers?, buildBody? }` |
| `logoutConfig` | — | `{ endpoint, method?, headers?, includeToken? }` |
| `inactivityConfig` | `{ timeout: 30*60_000, events: ['click','keypress','mousemove'] }` | Keluar otomatis saat idle |
| `crossTabSync` | `{ enabled: true, syncKey: 'netron_auth_sync' }` | Menyelaraskan status masuk/keluar antar tab |
| `transport` | — | Strategi transport token (Bearer / Cookie / Hybrid — lihat di bawah) |

## Backend penyimpanan {#storage-backends}

`storage` menerima **instance** `TokenStorage` (bukan string).
Empat implementasi tersedia dari `@omnitron-dev/netron-browser`:

| Kelas | Bertahan setelah | Kasus penggunaan |
| ----- | ---------------- | ---------------- |
| `MemoryTokenStorage` | tidak ada (hilang saat muat ulang) | **Default.** Keamanan tertinggi; pengguna mengautentikasi ulang saat memuat ulang |
| `LocalTokenStorage(key?)` | penutupan tab + muat ulang | Sesi berumur panjang; sebagian besar aplikasi |
| `SessionTokenStorage(key?)` | penutupan tab (per-tab) | "Ingat saya" nonaktif |
| `NoopTokenStorage` | — | Mode cookie — browser menyimpan cookie HttpOnly, tidak ada yang disimpan di sisi klien |

```typescript
import { LocalTokenStorage, MemoryTokenStorage, NoopTokenStorage }
  from '@omnitron-dev/netron-browser';

new AuthenticationClient({ storage: new LocalTokenStorage('myapp:token') });
```

Antarmuka `TokenStorage` adalah `getToken() / setToken() /
removeToken() / hasToken()` ditambah metode generik `getValue() / setValue()
/ removeValue()` (klien menyimpan konteks yang diserialisasi
bersama token).

### Transport token (Bearer / Cookie / Hybrid) {#token-transports-bearer--cookie--hybrid}

Cara token mencapai server adalah `IClientTokenTransport` yang dapat diganti-pasang
(T#176). Berikan salah satunya sebagai `transport`:

| Transport | Mengirim | Penggunaan |
| --------- | -------- | ---------- |
| `BearerClientTokenTransport` | Header `Authorization: Bearer <token>` (+ `?token=` pada WS) | Model bearer-token default |
| `CookieClientTokenTransport` | tidak mengirim header — menyetel `credentials: 'include'` agar browser mengirim cookie HttpOnly | Autentikasi mode cookie (pasangkan dengan `NoopTokenStorage`) |
| `HybridClientTokenTransport` | keduanya — kredensial cookie + header bearer | Migrasi / mode ganda |

```typescript
import { AuthenticationClient, NoopTokenStorage } from '@omnitron-dev/netron-browser';
import { CookieClientTokenTransport } from '@omnitron-dev/netron-browser';

// HttpOnly-cookie auth: no client-side token, browser sends the cookie.
const auth = new AuthenticationClient({
  storage:   new NoopTokenStorage(),
  transport: new CookieClientTokenTransport(),
});
```

## Bentuk token dan hasil {#token--result-shapes}

Setelah mengautentikasi, Anda memberikan `AuthResult` ke klien (bentuk
data yang dikembalikan oleh task autentikasi server Anda):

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

`setAuth(result)` membaca access token dari
`metadata.accessToken` dan refresh token dari
`metadata.refreshToken`, serta menggunakan `context.token.expiresAt` untuk
pembaruan proaktif. Untuk token mentah saja (tanpa hasil lengkap), gunakan
`setToken(token, context?)`; memanggil `setToken` akan menghapus refresh token sebelumnya
dan merotasi `sessionId` ketika pengguna atau opaque token berubah.

## Alur auto-refresh {#auto-refresh-flow}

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

Pembaruan proaktif (`autoRefresh` + `refreshThreshold`) menangani perbedaan waktu
(clock skew) dan jaringan yang lambat; middleware reaktif `auth-error-handler`
menangani pembaruan yang terpicu di tengah permintaan.

### Deduplikasi permintaan konkuren dan isolasi sesi {#concurrent-request-deduplication}

`refreshToken()` menggabungkan panggilan konkuren hanya ketika panggilan tersebut berbagi **refresh
token yang sama**. Jika logout, penggantian sesi (`setAuth` / `clearAuth`), atau
perubahan token terjadi saat pembaruan sedang berlangsung, `AuthenticationClient` membatalkan
`fetch` yang tergantikan dan menyelesaikan pemanggil pembaruan lama dengan
`{ success: false, error: 'Token refresh superseded' }`.

Setiap transisi sesi menaikkan `auth.getSessionRevision()` (pembaruan rutin
untuk pengguna yang sama menjaga revisi tetap stabil). `HttpClient`, `WebSocketClient`,
dan `createAuthErrorMiddleware` menangkap `auth:revision` sebelum mengirim
permintaan: jika sesi berubah sebelum dikirim, panggilan dibatalkan dengan
`AbortError` (`'Session changed'`), dan `401` usang dari sesi sebelumnya
tidak pernah menghapus atau mencoba ulang ke dalam sesi yang lebih baru.

### Memantau perubahan cakupan autentikasi (`watchAuthScope`) {#watching-auth-scope-changes}

Gunakan `watchAuthScope(auth, onChange)` (diekspor dari
`@omnitron-dev/netron-browser`) untuk membersihkan state aplikasi atau cache ketika
identitas efektif atau cakupan izin berubah tanpa mereset pada pembaruan token rutin
dalam cakupan yang sama:

```typescript
import { AuthenticationClient, watchAuthScope } from '@omnitron-dev/netron-browser';

const auth = new AuthenticationClient();
const stopWatching = watchAuthScope(auth, () => {
  // Runs when sessionId, userId, roles, permissions, scopes, token
  // type/issuer/audience change, or when tokens are opaque / carry metadata
});
```

`watchAuthScope` berlangganan ke `'authenticated'`, `'unauthenticated'`, dan
`'cross-tab-sync'`, membandingkan `[sessionId, userId, roles, permissions, scopes,
token.type, token.issuer, token.audience]`, dan secara konservatif memicu perubahan pada
opaque token (tidak memiliki `sessionId` atau `userId`) atau `context.metadata` yang tidak kosong.
`NetronReactClient` dan `MultiBackendClient` menyambungkan `watchAuthScope` secara otomatis.

## Sinkronisasi lintas-tab {#cross-tab-sync}

Dengan `crossTabSync: { enabled: true }`, aktivitas masuk / keluar di satu
tab menyebar ke tab lain melalui event `storage` (klien
menulis catatan ke `crossTabSync.syncKey`):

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
runtime.) Pada event sinkronisasi lintas-tab, tab penerima mereset state lokalnya ke
belum terautentikasi sebelum memulihkan dari penyimpanan dan mereset timer ketidakaktifan.
Sinkronisasi autentikasi lintas-tab menggunakan event `storage`; fitur pemilihan pemimpin
(leader-election) WebSocket multi-tab yang terpisah tidak terkait dengan mekanisme ini.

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
`onInactivity` (jika diberikan), lalu `clearAuth()`. Berlanggananlah untuk bereaksi
di aplikasi Anda:

```typescript
auth.on('inactivity', () => navigate('/sign-in?reason=timeout'));
```

## Langganan event {#event-subscriptions}

Berlangganan dengan `on(event, handler)` / berhenti berlangganan dengan
`off(event, handler)`. Keenam jenis event tersebut:

```typescript
auth.on('authenticated',   ({ context })      => { /* signed in */ });
auth.on('unauthenticated', ()                 => { /* signed out / cleared */ });
auth.on('token-refreshed', ({ context })      => { /* token rotated */ });
auth.on('error',           ({ error, context })=> { /* refresh/logout failed */ });
auth.on('inactivity',      ({ lastActivity }) => { /* idle timeout */ });
auth.on('cross-tab-sync',  ({ type })         => { /* another tab changed auth */ });
```

## Integrasi React {#react-integration}

`AuthProvider` milik netron-react membungkus siklus hidup autentikasi dan
mengekspos `useAuth()`. Proses masuk berjalan melalui handler `onLogin` milik
provider; komponen memanggil `login` / `logout` (lihat
[bagian autentikasi netron-react](./react.md#authentication) untuk API
provider selengkapnya):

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

`useAuth()` mengembalikan `{ isAuthenticated, user, login, logout,
refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole,
hasAllRoles }`.

### Penjaga rute {#route-guards}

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

`<AuthGuard>` merender children saat sudah terautentikasi, jika tidak maka merender
`fallback`-nya (dan dapat melakukan `redirectTo`); `<GuestGuard>` adalah kebalikannya.
`<RoleGuard role="…">` / `<PermissionGuard permission="…">` membatasi akses
berdasarkan RBAC.

### Konten berbasis peran {#role-gated-content}

```tsx
import { useAuth } from '@omnitron-dev/netron-react/auth';

function AdminPanel() {
  const { hasRole } = useAuth();
  if (!hasRole('admin')) return null;
  return <DestructiveOperations />;
}
```

`hasRole(role)` memeriksa `roles` pada konteks; `hasAnyRole(roles)`
/ `hasAllRoles(roles)` menangani kasus berupa array.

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

Alur dua langkah ini menjaga input 2FA tetap terpisah dari formulir kata sandi
sampai diperlukan. (Melalui React, sebaiknya gunakan `useAuth().login(values)` —
metode ini menjalankan `onLogin` milik provider dan memanggil `setAuth` untuk Anda.)

## Alur masuk dengan WebAuthn / passkey {#sign-in-flow-with-webauthn--passkey}

```typescript
const challenge  = await client.invoke('auth', 'getWebAuthnChallenge', [{ email }]);
const credential = await navigator.credentials.get({ publicKey: challenge });
const result     = await client.invoke('auth', 'verifyWebAuthn', [{ credential }]);
auth.setAuth(result);
```

Klien tidak peduli dari mana sumbernya — `setAuth` menyimpan
hasilnya dengan cara yang sama terlepas dari metodenya.

## Akses token secara programatik (lanjutan) {#programmatic-token-access-advanced}

```typescript
const token    = auth.getToken();              // string | undefined (synchronous)
const isAuth   = auth.isAuthenticated();
const revision = auth.getSessionRevision();    // monotonic session counter (stable across same-user refresh)
const context  = auth.getContext();            // AuthContext | undefined (userId, roles, …)
const session  = auth.getSessionMetadata();    // { sessionId, loginTime, … } | undefined
const headers  = auth.getAuthHeaders();        // e.g. { Authorization: 'Bearer …' }
```

Berguna untuk panggilan `fetch` langsung di luar klien RPC (unggah file,
SDK pihak ketiga) — gabungkan `getAuthHeaders()` ke dalam permintaan Anda.

## Refresh kustom {#custom-refresh}

`refreshConfig` membentuk permintaan pembaruan token — gunakan `buildBody` /
`headers` / `method` ketika pembaruan bukan sekadar
`POST { refreshToken }` biasa:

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
  `LocalTokenStorage` hanya jika Anda membutuhkan persistensi setelah
  muat ulang halaman, dan pahami bahwa token localStorage dapat dijangkau
  oleh skrip apa pun di origin tersebut (XSS = kompromi token).
- **Cookie HttpOnly** kebal terhadap XSS tetapi membutuhkan perlindungan CSRF —
  gunakan `CookieClientTokenTransport` + `NoopTokenStorage`
  dan middleware `csrf` (`createCsrfMiddleware`). Pilih satu
  model dan konsistenlah menggunakannya.
- **Jangan mencatat token ke log.** Bahkan pada level `debug`.
- **Batas waktu ketidakaktifan** penting untuk komputer bersama / publik —
  default 30 menit; buat tetap singkat untuk antarmuka admin.
- **Hook rotasi token** (`auth.on('token-refreshed', …)`) dapat
  menampilkan rotasi sesi di dasbor keamanan.

## Praktik terbaik {#best-practices}

- **Satu `AuthenticationClient` per aplikasi**, disambungkan sebelum panggilan RPC
  apa pun dijalankan.
- **Pasang ke transport** (`new HttpClient({ url, auth })`)
  agar token mengalir secara otomatis; tambahkan `createAuthErrorMiddleware`
  untuk pembaruan token saat 401.
- **Gunakan `expiresAt` yang sebenarnya** (melalui
  `context.token.expiresAt` pada hasil) agar `autoRefresh` berjalan secara proaktif
  alih-alih mengalami satu permintaan gagal per siklus.
- **`crossTabSync: { enabled: true }`** kecuali Anda memiliki
  alasan khusus untuk menonaktifkannya.

## Anti-pola {#anti-patterns}

- **Menyimpan token di cookie dan localStorage sekaligus.** Pilih satu
  model transport; pendekatan campuran menyebabkan bug refresh / penghapusan.
- **Mencari `AuthManager` / `setTokens`.** Keduanya tidak
  ada — yang digunakan adalah `AuthenticationClient` + `setAuth` / `clearAuth`.

## Lihat juga {#see-also}

- [Autentikasi netron-react](./react.md#authentication) — provider + guard React
- [Middleware](./middleware.md) — `createAuthMiddleware`, `createAuthErrorMiddleware`, `createCsrfMiddleware`
- [Autentikasi mode cookie](../../auth/index.md) — model cookie pada platform tertutup

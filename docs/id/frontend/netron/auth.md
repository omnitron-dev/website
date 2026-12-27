---
sidebar_position: 7
id: "id/frontend/netron/auth"
slug: "/id/docs/frontend/netron/auth"
title: "Klien autentikasi"
description: "AuthenticationClient — penyimpanan token, auto-refresh, sinkronisasi lintas tab, dan batas waktu ketidakaktifan."
locale: "id"
canonicalId: "frontend/netron/auth"
canonicalSha256: "6cfb556ff018bfde"
---

# Klien autentikasi {#auth-client}

:::info
Untuk model otorisasi tingkat framework (string izin,
ABAC, jembatan RLS), mulailah dari [Autentikasi & Otorisasi](../../auth/index.md).
Halaman ini adalah referensi **siklus hidup token** di sisi browser.
:::

`AuthenticationClient` (dari `@omnitron-dev/netron-browser`)
mengelola status autentikasi di sisi browser: di mana token disimpan,
kapan melakukan refresh, cara menyebarkan status masuk/keluar antar tab, dan
kapan mengakhiri sesi yang diam (idle).

Anda menghubungkannya ke klien transport (HTTP atau WebSocket) agar setiap
panggilan RPC membawa token, dan refresh berjalan otomatis saat menerima respons
401. Pada aplikasi React, klien ini biasanya dibungkus oleh
[`AuthProvider`](./react.md#authentication) dari netron-react — namun klien ini
juga dapat bekerja secara mandiri.

Diverifikasi terhadap `packages/netron-browser/src/auth/`.

## Penghubungan {#wiring}

Berikan instans `AuthenticationClient` ke klien transport. Klien
akan menyertakan token pada setiap permintaan dan middleware bawaan
`auth-error-handler` akan melakukan refresh serta mencoba ulang pada status 401:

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

> `AuthenticationClient` adalah kelas yang sebenarnya — tidak ada
> `AuthManager`, tidak ada `setTokens`, dan tidak ada `clear()`. Gunakan `setAuth()` /
> `clearAuth()` / `logout()` dan `getToken()`.

## Opsi konstruktor {#constructor-options}

`new AuthenticationClient(options: AuthOptions)` — semua field bersifat opsional:

| Opsi | Default | Catatan |
| ---- | ------- | ------- |
| `storage` | `new MemoryTokenStorage()` | Instans `TokenStorage` (lihat di bawah). **Aman secara default** — menggunakan memori, bukan localStorage. |
| `storageKey` | `'netron_auth_token'` | Opsi praktis: jika `storage` tidak diisi tetapi `storageKey` diatur, `LocalTokenStorage(storageKey)` akan dibuat |
| `autoRefresh` | `true` | Menjadwalkan refresh sebelum kedaluwarsa |
| `refreshThreshold` | `5 * 60_000` | Melakukan refresh sekian md sebelum `expiresAt` |
| `autoAttach` | `true` | Menyertakan token pada permintaan keluar |
| `refreshConfig` | — | `{ endpoint, method?, headers?, buildBody? }` |
| `logoutConfig` | — | `{ endpoint, method?, headers?, includeToken? }` |
| `inactivityConfig` | `{ timeout: 30*60_000, events: ['click','keypress','mousemove'] }` | Keluar otomatis saat tidak aktif |
| `crossTabSync` | `{ enabled: true, syncKey: 'netron_auth_sync' }` | Sinkronisasi masuk/keluar lintas tab |
| `transport` | — | Strategi transport token (Bearer / Cookie / Hybrid — lihat di bawah) |

## Backend penyimpanan {#storage-backends}

`storage` menerima **instans** `TokenStorage` (bukan string).
Empat implementasi tersedia dari `@omnitron-dev/netron-browser`:

| Kelas | Bertahan saat | Kasus penggunaan |
| ----- | ------------- | ---------------- |
| `MemoryTokenStorage` | tidak ada (hilang saat muat ulang) | **Default.** Keamanan tertinggi; pengguna melakukan autentikasi ulang saat muat ulang |
| `LocalTokenStorage(key?)` | tab ditutup + muat ulang | Sesi jangka panjang; sebagian besar aplikasi |
| `SessionTokenStorage(key?)` | tab ditutup (per tab) | "Ingat saya nonaktif" |
| `NoopTokenStorage` | — | Mode cookie — browser menyimpan cookie HttpOnly, tidak ada yang disimpan di sisi klien |

```typescript
import { LocalTokenStorage, MemoryTokenStorage, NoopTokenStorage }
  from '@omnitron-dev/netron-browser';

new AuthenticationClient({ storage: new LocalTokenStorage('myapp:token') });
```

Antarmuka `TokenStorage` terdiri dari `getToken() / setToken() /
removeToken() / hasToken()` ditambah metode generik `getValue() / setValue()
/ removeValue()` (klien menyimpan konteks yang diserialisasi
bersama token).

### Transport token (Bearer / Cookie / Hybrid) {#token-transports-bearer--cookie--hybrid}

Cara token mencapai server ditentukan melalui
`IClientTokenTransport` yang dapat diganti-ganti (T#176). Berikan salah satunya sebagai `transport`:

| Transport | Mengirimkan | Kegunaan |
| --------- | ----------- | -------- |
| `BearerClientTokenTransport` | Header `Authorization: Bearer <token>` (+ `?token=` di WS) | Model bearer-token default |
| `CookieClientTokenTransport` | tidak ada — mengatur `credentials: 'include'` agar browser mengirim cookie HttpOnly | Autentikasi mode cookie (pasangkan dengan `NoopTokenStorage`) |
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
refresh proaktif. Untuk token tunggal saja (tanpa hasil lengkap), gunakan
`setToken(token, context?)`.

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

Refresh proaktif (`autoRefresh` + `refreshThreshold`) menangani perbedaan jam
(clock skew) dan jaringan yang lambat; middleware reaktif `auth-error-handler`
menangani refresh yang terpicu di tengah permintaan.

### Deduplikasi permintaan bersamaan {#concurrent-request-deduplication}

`refreshToken()` menggabungkan pemanggilan bersamaan melalui satu
`refreshPromise` bersama — beberapa permintaan yang menerima 401 secara bersamaan
berbagi satu panggilan refresh alih-alih semuanya memukul endpoint.

## Sinkronisasi lintas tab {#cross-tab-sync}

Dengan `crossTabSync: { enabled: true }`, proses masuk / keluar di satu
tab akan disebarkan ke tab lain melalui event `storage` (klien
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
runtime.) Sinkronisasi autentikasi lintas tab menggunakan event `storage`; fitur
pemilihan leader WebSocket multi-tab yang terpisah tidak berkaitan dengan ini.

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

Saat batas waktu habis, klien memancarkan event `'inactivity'`, memanggil
`onInactivity` (jika diberikan), lalu memanggil `clearAuth()`. Berlanggananlah untuk bereaksi
di aplikasi Anda:

```typescript
auth.on('inactivity', () => navigate('/sign-in?reason=timeout'));
```

## Langganan event {#event-subscriptions}

Berlanggananlah dengan `on(event, handler)` / berhenti berlangganan dengan
`off(event, handler)`. Keenam jenis event tersebut adalah:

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
mengekspos `useAuth()`. Proses masuk dijalankan melalui handler `onLogin` milik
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

`<AuthGuard>` merender children ketika terautentikasi, atau merender
`fallback` miliknya (dan dapat menggunakan `redirectTo`); `<GuestGuard>` adalah kebalikannya.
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

Alur dua langkah ini menjaga input 2FA tetap tersembunyi dari formulir kata sandi
sampai diperlukan. (Melalui React, utamakan menggunakan `useAuth().login(values)` —
metode ini menjalankan `onLogin` milik provider dan memanggil `setAuth` untuk Anda.)

## Alur masuk dengan WebAuthn / passkey {#sign-in-flow-with-webauthn--passkey}

```typescript
const challenge  = await client.invoke('auth', 'getWebAuthnChallenge', [{ email }]);
const credential = await navigator.credentials.get({ publicKey: challenge });
const result     = await client.invoke('auth', 'verifyWebAuthn', [{ credential }]);
auth.setAuth(result);
```

Klien tidak peduli dari mana sumbernya — `setAuth` menyimpan
hasilnya dengan cara yang sama terlepas dari metode yang digunakan.

## Akses token secara terprogram (lanjutan) {#programmatic-token-access-advanced}

```typescript
const token   = auth.getToken();              // string | undefined (synchronous)
const isAuth  = auth.isAuthenticated();
const context = auth.getContext();            // AuthContext | undefined (userId, roles, …)
const session = auth.getSessionMetadata();    // { sessionId, loginTime, … } | undefined
const headers = auth.getAuthHeaders();        // e.g. { Authorization: 'Bearer …' }
```

Berguna untuk panggilan `fetch` langsung di luar klien RPC (unggah
file, SDK pihak ketiga) — gabungkan `getAuthHeaders()` ke dalam permintaan
Anda.

## Refresh kustom {#custom-refresh}

`refreshConfig` membentuk permintaan refresh — gunakan `buildBody` /
`headers` / `method` ketika refresh bukan sekadar permintaan biasa
`POST { refreshToken }`:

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

## Pertimbangan keamanan {#security-considerations}

- **Penyimpanan default adalah memori** — aman secara default. Gunakan
  `LocalTokenStorage` hanya jika Anda membutuhkan persistensi lintas
  muat ulang, dan pahami bahwa token di localStorage dapat diakses
  oleh skrip apa pun pada origin yang sama (XSS = kompromi token).
- **Cookie HttpOnly** kebal terhadap XSS tetapi memerlukan perlindungan
  CSRF — gunakan `CookieClientTokenTransport` + `NoopTokenStorage`
  serta middleware `csrf` (`createCsrfMiddleware`). Pilih satu
  model dan konsistenlah menggunakannya.
- **Jangan mencatat token ke log.** Bahkan pada level `debug`.
- **Batas waktu ketidakaktifan** penting untuk komputer bersama / publik —
  default 30 menit; buat lebih singkat untuk antarmuka admin.
- **Hook rotasi token** (`auth.on('token-refreshed', …)`) dapat
  menampilkan rotasi sesi pada dasbor keamanan.

## Praktik terbaik {#best-practices}

- **Satu `AuthenticationClient` per aplikasi**, dihubungkan sebelum panggilan RPC
  apa pun dijalankan.
- **Pasang ke transport** (`new HttpClient({ url, auth })`)
  agar token mengalir secara otomatis; tambahkan `createAuthErrorMiddleware`
  untuk refresh saat menerima 401.
- **Gunakan `expiresAt` yang sebenarnya** (melalui
  `context.token.expiresAt` pada hasil) sehingga `autoRefresh` berjalan secara proaktif
  alih-alih mengalami satu permintaan gagal per siklus.
- **`crossTabSync: { enabled: true }`** kecuali Anda memiliki
  alasan khusus untuk menonaktifkannya.

## Anti-pola {#anti-patterns}

- **Menyimpan token di cookie dan localStorage sekaligus.** Pilih satu
  model transport; pendekatan campuran menyebabkan bug pada proses refresh / clear.
- **Mencari `AuthManager` / `setTokens`.** Keduanya tidak
  ada — gunakan `AuthenticationClient` + `setAuth` / `clearAuth`.

## Lihat juga {#see-also}

- [Autentikasi netron-react](./react.md#authentication) — provider + penjaga untuk React
- [Middleware](./middleware.md) — `createAuthMiddleware`, `createAuthErrorMiddleware`, `createCsrfMiddleware`
- [Autentikasi mode cookie](../../auth/index.md) — model cookie platform tertutup

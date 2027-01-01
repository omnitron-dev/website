---
sidebar_position: 4
id: "id/titan/netron/authentication"
slug: "/id/docs/titan/netron/authentication"
title: "Autentikasi"
description: "Autentikasi dan otorisasi Netron dengan AuthenticationManager, AuthorizationManager, BuiltInPolicies, dan AuthConfig."
locale: "id"
canonicalId: "titan/netron/authentication"
canonicalSha256: "85a28f3d0fd66101"
---

# Autentikasi {#authentication}

:::info
Halaman ini adalah referensi lapisan Netron untuk `AuthConfig`,
PolicyEngine, dan pustaka `BuiltInPolicies`. Untuk cakupan
otorisasi ujung ke ujung (tata bahasa izin, penimpaan per pengguna,
jembatan RLS, audit), mulailah dari
[Autentikasi & Otorisasi](../../auth/index.md). Untuk
dekorator fasad tingkat lebih tinggi yang dikompilasi ke bentuk
`@Auth({policies})` di bawah ini, lihat [Izin →
Cakupan](../../auth/permissions.md#scopes).
:::

Netron memisahkan **autentikasi** (siapa pemanggilnya?) dari
**otorisasi** (apakah pemanggil ini diizinkan melakukan ini?). Dua
manajer, satu mesin kebijakan bersama, kebijakan yang dapat dikomposisikan.

Jalur impor:

```typescript
import {
  AuthenticationManager,
  AuthorizationManager,
  PolicyEngine,
  BuiltInPolicies,
} from '@omnitron-dev/titan/netron/auth';
```

## Kedua manajer {#the-two-managers}

| Manajer                  | Tugas                                                       |
| ------------------------ | ----------------------------------------------------------- |
| `AuthenticationManager`  | Memvalidasi kredensial, menghasilkan konteks autentikasi    |
| `AuthorizationManager`   | Mengevaluasi kebijakan terhadap konteks autentikasi         |

```mermaid
flowchart LR
  Req[Incoming RPC call]
  Req --> Authn[AuthenticationManager<br/>validate JWT / token]
  Authn -->|valid| Ctx[AuthContext<br/>userId, roles, scopes]
  Authn -->|invalid| F1[TitanError<br/>UNAUTHORIZED / 401]
  Ctx --> Authz[AuthorizationManager<br/>evaluate policies]
  Authz -->|allowed| Method[Method body]
  Authz -->|denied| F2[TitanError<br/>FORBIDDEN / 403]
```

Pada saat startup aplikasi, teruskan manajer autentikasi dan otorisasi ke `netron.configureAuth`. [Tutorial sesi](../../tutorial/03-auth.md#wire-the-module) menghubungkan preset sesi bersama ke PostgreSQL dan memasang kedua manajer sebelum HTTP listener dimulai.

## Satu keputusan pemanggilan di seluruh transport {#one-invocation-decision-across-transports}

HTTP dan transport Netron persisten menggunakan keputusan otorisasi yang sama:
ACL layanan yang terdaftar, lalu persyaratan metode yang dideklarasikan, kemudian
`authDefaultDeny` opsional. Ketiadaan manajer autentikasi atau otorisasi tidak pernah
menonaktifkan metode yang dilindungi secara eksplisit. Konfigurasikan penyedia identitas
dan kebijakan yang diperlukan; permintaan tanpa otoritas yang memadai ditolak sebelum
metode dieksekusi.

Dengan `authDefaultDeny: true`, metode yang dipublikasikan memerlukan ACL atau
deklarasi otorisasi eksplisit. `@Public()` saja merupakan eksposur, bukan izin.
Deklarasikan akses anonim yang disengaja secara eksplisit. Instans layanan yang tidak
tersedia atau metadata otorisasi yang hilang akan menghasilkan error layanan tidak
tersedia alih-alih melewati pemeriksaan. Pipeline HTTP memerlukan logger peer selama
konfigurasi agar pemeriksaan yang gagal memiliki jalur diagnostik yang normal.

Pemilihan layanan terjadi sebelum otorisasi. Identitas layanan yang dipublikasikan
secara persis digunakan untuk evaluasi ACL dan kebijakan, termasuk panggilan HTTP batch.
Memilih suatu versi tidak pernah mengevaluasi izin versi lain.

## Penerusan melalui gateway {#forwarding-through-a-gateway}

Memublikasikan `Interface` jarak jauh di titik akhir Netron lain menciptakan batas
delegasi. Daftarkan ACL `AuthorizationManager` untuk layanan atau metode yang
diteruskan di gateway tersebut. Netron memeriksa pemanggil masuk yang sebenarnya terhadap
ACL tersebut sebelum meneruskan; kredensial upstream milik gateway tidak memberikan akses
kepada kliennya. ACL yang hilang menolak permintaan, termasuk permintaan anonim
dan pengecualian autentikasi HTTP. Pencabutan ACL berlaku untuk panggilan berikutnya
dan operasi properti pada koneksi yang sudah ada.

Layanan upstream tetap menerapkan penjaga miliknya sendiri. Definisi membawa pembatasan
transport, bukan kebijakan otorisasi yang dapat dieksekusi, sehingga gateway harus
mendeklarasikan kebijakan delegasinya sendiri. Panggilan lokal tepercaya melalui sebuah
interface mempertahankan kontrak in-process-nya. Utamakan pemberian izin metode yang sempit
dan versi layanan yang eksplisit.

## Konteks autentikasi {#auth-context}

Setiap panggilan yang terautentikasi membawa konteks autentikasi berisi:

```typescript
{
  userId:       string;
  roles:        string[];
  permissions:  string[];
  scopes?:      string[];                // optional
  claims?:      Record<string, unknown>; // optional token claims
  token?:       { /* … */ };             // optional, integration extras
  metadata?:    Record<string, any>;     // optional
}
```

Inilah yang dicocokkan oleh kebijakan `AuthConfig`. (`userId`, `roles`,
dan `permissions` wajib ada; `scopes`, `claims`, `token`, dan `metadata`
bersifat opsional.)

## `@Auth(config)` — mengonfigurasi sebuah metode {#authconfig--configuring-a-method}

`AuthConfig` (dari `@omnitron-dev/titan/decorators`):

```typescript
interface AuthConfig {
  roles?:        string[];     // ANY role grants access
  permissions?:  string[];     // ALL required
  scopes?:       string[];     // ALL OAuth2 scopes required
  policies?:     string[] | { all: string[] } | { any: string[] } | PolicyExpression;
  allowAnonymous?: boolean;
  inherit?:      boolean;      // declared on type; not evaluated at runtime in v0.4.45
  override?:     boolean;      // declared on type; not evaluated at runtime in v0.4.45
}
```

Penggunaan:

```typescript
import { Public, Auth } from '@omnitron-dev/titan/decorators';

@Service('orders@1.0.0')
class OrdersService {
  @Public()
  @Auth({ scopes: ['orders:read'] })
  async list() { /* … */ }

  @Public()
  @Auth({ roles: ['admin'] })
  async deleteAll() { /* … */ }

  @Public()
  @Auth({ allowAnonymous: true })          // explicit anonymous
  async ping() { /* … */ }

  @Public()
  @Auth({ policies: { any: ['policy:admin', 'policy:resource-owner'] } })
  async modifyResource(id: string) { /* … */ }
}
```

Konfigurasi yang sama juga diterima secara inline melalui `@Public`:

```typescript
@Public({ auth: { scopes: ['orders:read'] } })
async list() { /* … */ }
```

Pilih satu gaya untuk setiap proyek.

## `BuiltInPolicies` — definisi kebijakan yang dapat digunakan ulang {#builtinpolicies--reusable-policy-definitions}

Namespace `BuiltInPolicies` menghasilkan definisi kebijakan yang dapat Anda
daftarkan ke mesin kebijakan:

```typescript
import { BuiltInPolicies } from '@omnitron-dev/titan/netron/auth';

const policies = [
  BuiltInPolicies.requireRole('admin'),
  BuiltInPolicies.requireAnyRole(['admin', 'support']),
  BuiltInPolicies.requireAllRoles(['user', 'verified']),
  BuiltInPolicies.requirePermission('users:read'),
  // 21 built-in helpers in v0.4.45: requireAuth, requireAnyPermission,
  // requirePermissionPattern, requireScope, requireAnyScope,
  // requireResourceOwner, requireTenantIsolation, requireAttribute,
  // requireEnvironment, requireFeatureFlag, requireIP, requireIPRange,
  // blockIP, requireTimeWindow, requireBusinessHours, rateLimit, …
];

// Register them with the engine:
policyEngine.registerPolicies(policies);   // array form; single: registerPolicy(p)
```

Referensikan berdasarkan nama di `AuthConfig`:

```typescript
@Auth({ policies: ['role:admin'] })
async deleteAll() { /* … */ }
```

Nama kebijakan mengikuti konvensi yang ditunjukkan pada helper
(`role:admin`, `role:any:admin,support`, dll.) — pendaftaran
menetapkan namanya berdasarkan logika helper tersebut.

## Kebijakan kustom {#custom-policies}

Sebuah kebijakan adalah `PolicyDefinition`:

```typescript
import type { PolicyDefinition } from '@omnitron-dev/titan/netron/auth';

const IsResourceOwner: PolicyDefinition = {
  name:        'resource:owner',
  description: 'Caller must own the resource referenced by the first argument',
  evaluate: async (context) => {
    const resourceId = context.method?.args?.[0];      // method args live here
    const userId = context.auth?.userId;
    if (!userId || typeof resourceId !== 'string') return { allowed: false, reason: 'Missing identity or resource' };
    const resource = await ordersRepo.findById(resourceId);
    const allowed = resource?.userId === userId;
    return {
      allowed,
      reason: allowed ? 'Owner' : 'Not owner',
    };
  },
};

policyEngine.registerPolicies([IsResourceOwner]);

class Orders {
  @Public()
  @Auth({ policies: ['resource:owner'] })
  async getOrder(orderId: string) { return ordersRepo.findById(orderId); }
}
```

Konteks yang diteruskan ke `evaluate` adalah `ExecutionContext`
(`{ auth?, service?, method?: { name, args }, resource?, environment?, request? }`).
Perhatikan bahwa **tidak** ada `context.args` (gunakan `context.method?.args`) dan
**tidak** ada hook DI pada konteks tersebut — lakukan closure atas dependensi yang
dibutuhkan kebijakan Anda. Di dalam metode layanan `@Public()` mana pun, baca
autentikasi terverifikasi dan metadata permintaan dari pemanggilan saat ini melalui
`getCurrentInvocationContext()` dari `@omnitron-dev/titan/netron`.

## Pencatatan log audit, sesi, pemeriksaan origin, dan autentikasi WebSocket {#audit-sessions-origin-and-ws-auth}

Selain mesin kebijakan, `@omnitron-dev/titan/netron/auth` dan
`@omnitron-dev/titan/netron/transport/websocket` mengekspor blok penyusun keamanan
pendamping:

| Ekspor | Titik masuk | Peran |
| --- | --- | --- |
| `AuditLogger` / `FileAuditAdapter` / `MemoryAuditAdapter` | `@omnitron-dev/titan/netron/auth` | Pencatatan log audit autentikasi/RPC terstruktur dengan sink berkas atau dalam memori |
| `SessionManager` | `@omnitron-dev/titan/netron/auth` | Pelacakan sesi sisi server dan pemeriksaan pencabutan |
| `createOriginMiddleware` / `readRequestOrigin` | `@omnitron-dev/titan/netron/auth` | Verifikasi `Origin` persis untuk permintaan browser yang diautentikasi dengan cookie |
| `createCompositeCookieBearer` / `CompositeTokenTransport` | `@omnitron-dev/titan/netron/auth` | Menerima cookie HTTP-only atau token `Authorization: Bearer` |
| `WebSocketAuthHandler` / `createWebSocketAuthHandler` | `@omnitron-dev/titan/netron/transport/websocket` | Mengautentikasi handshake upgrade dan memvalidasi ulang kredensial WS per pemanggilan |
| `Netron.setTransportAuthContext(transportName, context)` | `@omnitron-dev/titan/netron` | Mengikat `AuthContext` ambien tetap ke transport lokal tepercaya (misalnya, soket Unix `0600`) |
| `@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`, `@RequirePermission`, `@RequireAdmin`, `@RlsProtected`, `RlsGuardError`, `withSystemRLSContext`, `mapAuthToRLSContext`, `mapAuthToRLSAuthContext` | `@omnitron-dev/titan/netron/auth` & `@omnitron-dev/titan/module/rls` | Dekorator guard RLS dan pemeta konteks autentikasi-ke-RLS |

## ACL tingkat layanan vs `@Auth` tingkat metode {#class-level-vs-method-level}

:::warning{title="`@Auth` hanya berlaku di tingkat metode pada `v0.4.45`"}
**Jangan** tempatkan `@Auth(...)` pada deklarasi kelas `@Service`: `@Auth`
diketik sebagai dekorator metode, dan otorisator Netron hanya memeriksa metadata
`METHOD_AUTH` tingkat metode (otorisator ini tidak pernah membaca `@Auth` tingkat
kelas atau `AuthConfig.inherit` / `override`).
:::

Untuk memberlakukan kebijakan default di setiap metode suatu layanan sambil menimpa
metode tertentu, daftarkan ACL layanan pada `AuthorizationManager` (menggunakan
`__override: true` pada ACL metode untuk menggantikan default layanan) dan aktifkan
`authDefaultDeny: true` pada `netron.configureAuth(...)` — atau teruskan
`{ authDefaultDeny: true }` secara langsung ke `new AuthorizationManager(logger, { authDefaultDeny: true })`
untuk pemeriksaan ACL mandiri (yang mewajibkan ACL yang cocok sebelum bypass super-admin;
`AuthorizationManager` mandiri tidak memeriksa dekorator metode):

```typescript
authorizationManager.registerServiceACL('orders@1.0.0', {
  scopes: ['orders:*'],
  methods: {
    listPublic: { allowAnonymous: true, __override: true },
    deleteAll:  { roles: ['admin'],     __override: true },
  },
});

@Service('orders@1.0.0')
class OrdersService {
  @Public()
  async list() { /* covered by service ACL */ }

  @Public()
  @Auth({ allowAnonymous: true })
  async listPublic() { /* explicit anonymous */ }

  @Public()
  @Auth({ roles: ['admin'] })
  async deleteAll() { /* requires admin role */ }
}
```

## Pasang otoritas HTTP sebelum mendengarkan {#install-http-authority-before-listening}

Konfigurasikan autentikasi asli dan keamanan cookie sebelum memulai transport
HTTP. Jangan menjangkau pipeline middleware privat milik transport dari hook
`afterStart`: soket sudah dapat menerima permintaan pada titik tersebut.

```typescript
import { CookieTokenTransport, CsrfManager } from '@omnitron-dev/titan/netron/auth';

const csrf = new CsrfManager({
  headerName: 'X-CSRF-Token',
  cookie: { name: 'app_csrf', path: '/', secure: true, sameSite: 'Lax' },
});
netron.configureAuth(authenticationManager, authorizationManager, {
  tokenTransport: new CookieTokenTransport({
    accessCookie: { name: 'app_session', path: '/', httpOnly: true, secure: true, sameSite: 'Lax' },
    csrf,
  }),
  httpSecurity: {
    authenticateEndpoint: 'disabled', // Auth.login owns the application's sign-in flow
    origin: { allowedOrigins: ['https://app.example'], alwaysEnforce: true },
    csrf: { csrf, accessCookieName: 'app_session', exempt: ['Auth.login'] },
  },
});
```

Server HTTP memasang gerbang ini selama pengikatan peer, sebelum `listen`, baik
untuk pemanggilan tunggal maupun batch. Mengonfigurasi keamanan HTTP setelah transport
dimulai akan ditolak. Mengecualikan login awal dari double-submit CSRF tidak
mengecualikannya dari gerbang Origin.

`httpSecurity.authenticateEndpoint` mengontrol titik akhir bawaan `/netron/authenticate`.
Nilainya secara default adalah `'enabled'` untuk klien yang sudah ada. Aplikasi dengan
layanan masuk mereka sendiri sebaiknya mengaturnya ke `'disabled'`: rute bawaan kemudian
mengembalikan 404 tanpa mengeksekusi penyedia kredensial atau mengembalikan konteks autentikasi.
Saat diaktifkan, titik akhir ini memberlakukan kebijakan Origin yang dikonfigurasi bahkan
ketika tidak ada cookie yang dikirim. Daftar pengecualian CSRF RPC tidak mengecualikan
titik akhir ini dari validasi Origin.

Transport Node HTTP menolak badan permintaan yang dideklarasikan atau dialirkan di atas
`maxRequestSize` dengan HTTP 413 sebelum memanggil layanan. Penolakan tidak boleh lolos
dari callback permintaan Node atau menghentikan server. Pemutusan koneksi klien juga
membatalkan stream respons yang tertunda, termasuk ketika respons menjadi siap setelah
koneksi ditutup.

Pemverifikasi kredensial dapat menyelesaikan sesi opaque terhadap basis data; JWT
tidak diwajibkan. `AuthenticationManager` men-cache token yang telah diverifikasi secara default
(`60_000` ms TTL, `10_000` entri), melakukan shallow-clone `AuthContext` per penerimaan
(`bindToken`) agar dua token atau perangkat yang berbagi satu prinsipal tetap independen di
`contextTokens`, meneruskan `{ transport, serviceName, methodName }` yang diselesaikan server
ke `validateToken(token, target)` untuk token layanan dengan cakupan metode, dan mengembalikan
`AuthenticationUnavailableError` (HTTP `503`) jika invalidasi cache berpacu dengan
pemeriksaan yang sedang berlangsung. Setelah mencabut sesi di sumbernya, invalidasikan cache lokal
pada **setiap** instans yang melayani (`netron.revokeToken` /
`netron.revokeUserSessions`, dengan melakukan commit perubahan sumber sebelum menginvalidasi) —
atau nonaktifkan cache token autentikasi jika pencabutan harus langsung berlaku pada
pemanggilan HTTP atau WebSocket aktif berikutnya tanpa invalidasi lintas instans.
Transisi status sensitif harus memeriksa ulang kepemilikan sesi di dalam
transaksi yang sama yang mengubah kredensial.

`issueTokens` dan `clearTokens` menerbitkan cookie melalui cakupan permintaan asli.
Jangan pernah menerima metadata penerbitan token atau `authContext` dari klien. Transport
HTTP merekonstruksi otoritas dari kredensial yang terverifikasi. Layanan yang menggunakan
`withAuthRLSContext` dapat membaca cakupan server saat ini melalui
`getCurrentRLSAuthContext()`; pemanggilan anonim harus menerima cakupan
kosongnya sendiri alih-alih mewarisi aktor yang melingkupinya.

## Kegagalan verifikasi versus kegagalan layanan {#verification-failure-versus-service-failure}

Kredensial yang ditolak dan pemverifikasi kredensial yang tidak tersedia memiliki makna
yang berbeda. Kembalikan hasil kredensial tidak valid biasa untuk token yang
berhasil diperiksa dan ditolak oleh pemverifikasi. Lemparkan `AuthenticationUnavailableError`
untuk kegagalan basis data, penyedia identitas, atau infrastruktur verifikasi yang setara.
Batas waktu autentikasi asli menggunakan hasil tidak tersedia yang sama.

```typescript
import { AuthenticationUnavailableError } from '@omnitron-dev/titan/netron/auth';

async function validateToken(token: string) {
  let session;
  try { session = await sessions.resolve(token); }
  catch (cause) {
    throw new AuthenticationUnavailableError(cause instanceof Error ? cause : undefined);
  }
  if (!session) throw new Error('invalid_session');
  return session.authContext;
}
```

Pemverifikasi yang tidak tersedia mengembalikan HTTP 503 dengan kode error stabil
`authentication_unavailable`; ini tidak mengeksekusi handler anonim atau menghapus
cookie. Pembedaan ini dipertahankan pada permintaan tunggal maupun batch berurutan
dan paralel. Hal ini memungkinkan editor mempertahankan drafnya selama pemadaman tanpa
memberikan otoritas dari identitas browser yang di-cache. Respons publik menyembunyikan
error basis data/penyedia yang mendasarinya.

## Semantik kegagalan {#failure-semantics}

Jalur penegakan Netron melempar `TitanError` biasa yang membawa
**kode** error (bukan subkelas `AuthError`/`PermissionError`):

| Kegagalan                                | Yang Dilempar | Kode / Status          |
| ---------------------------------------- | ------------- | ---------------------- |
| Tidak ada kredensial                     | `TitanError`  | `UNAUTHORIZED` / 401   |
| Token tidak valid                        | `TitanError`  | `UNAUTHORIZED` / 401   |
| Terautentikasi tetapi ditolak kebijakan  | `TitanError`  | `FORBIDDEN` / 403      |

Bedakan berdasarkan **kode**-nya, bukan kelasnya — misalnya
`err.code === ErrorCode.UNAUTHORIZED` vs `ErrorCode.FORBIDDEN` (atau
status HTTP 401/403). Kelas `AuthError` / `PermissionError` memang ada
di modul error (keduanya mewarisi `HttpError` yang mewarisi
`TitanError`), tetapi lapisan autentikasi tidak menginstansiasinya,
sehingga `instanceof AuthError` tidak akan cocok dengan error
autentikasi yang dilempar.

## Anti-pola {#anti-patterns}

- **Pemeriksaan autentikasi di dalam tubuh metode.** Mengabaikan fungsi
  kerangka kerja kebijakan. Gunakan `@Auth(...)`. Pemeriksaan sebaris
  menduplikasi kebijakan dan menyimpang dari bagian basis kode lainnya.
- **Super-scope tunggal (`'admin'`).** Model cakupan datar akan runtuh
  seiring pertumbuhan sistem. Utamakan cakupan hierarkis (`orders:*`,
  `orders:read`, `orders:write`) agar Anda dapat memberikan hak akses
  minimal.
- **Autentikasi sebagai satu-satunya pemeriksaan.** Autentikasi hanya
  menentukan *siapa* yang dapat memanggil. Autentikasi tidak menentukan
  *apakah input valid* atau *apakah sumber daya berada dalam status yang
  tepat*. Gabungkan dengan `@Validate` dan pemeriksaan domain.

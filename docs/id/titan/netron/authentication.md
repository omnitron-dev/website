---
sidebar_position: 4
id: "id/titan/netron/authentication"
slug: "/id/docs/titan/netron/authentication"
title: "Autentikasi"
description: "Dokumentasi untuk AuthenticationManager, AuthorizationManager, BuiltInPolicies, dan AuthConfig."
locale: "id"
canonicalId: "titan/netron/authentication"
canonicalSha256: "afb248ee5b81d2e0"
---

# Autentikasi {#authentication}

:::info
Halaman ini adalah referensi lapisan Netron untuk `AuthConfig`,
PolicyEngine, dan pustaka `BuiltInPolicies`. Untuk cakupan otorisasi
end-to-end (tata bahasa izin, override per pengguna, jembatan RLS,
audit), mulailah dari [Autentikasi & Otorisasi](../../auth/index.md).
Untuk dekorator fasad tingkat lebih tinggi yang dikompilasi ke bentuk
`@Auth({policies})` di bawah ini, lihat [Izin → Cakupan](../../auth/permissions.md#scopes).
:::

Netron memisahkan **autentikasi** (siapa pemanggilnya?) dari
**otorisasi** (apakah pemanggil ini diizinkan melakukan tindakan ini?).
Dua manajer, satu mesin kebijakan bersama, kebijakan yang dapat disusun.

Jalur impor:

```typescript
import {
  AuthenticationManager,
  AuthorizationManager,
  PolicyEngine,
  BuiltInPolicies,
} from '@omnitron-dev/titan/netron/auth';
```

## Dua manajer {#the-two-managers}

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

Saat aplikasi dimulai, teruskan manajer autentikasi dan otorisasi ke `netron.configureAuth`. [Tutorial sesi](../../tutorial/03-auth.md#wire-the-module) menghubungkan preset sesi bersama ke PostgreSQL dan melampirkan kedua manajer tersebut sebelum listener HTTP dimulai.

## Satu keputusan pemanggilan lintas transport {#one-invocation-decision-across-transports}

HTTP dan transport Netron persisten menggunakan keputusan otorisasi yang sama:
ACL layanan yang terdaftar, lalu persyaratan metode yang dideklarasikan, lalu
`authDefaultDeny` opsional. Manajer autentikasi atau otorisasi yang tidak ada
tidak pernah menonaktifkan metode yang dilindungi secara eksplisit. Konfigurasikan
penyedia identitas dan kebijakan yang diperlukan; permintaan tanpa otoritas yang
memadai ditolak sebelum metode dieksekusi.

Dengan `authDefaultDeny: true`, metode yang dipublikasikan memerlukan ACL atau
deklarasi otorisasi eksplisit. `@Public()` saja adalah eksposur, bukan izin.
Deklarasikan akses anonim yang disengaja secara eksplisit. Instans layanan yang
tidak tersedia atau metadata otorisasi yang hilang akan menghasilkan galat
layanan tidak tersedia alih-alih melewati pemeriksaan. Pipeline HTTP memerlukan
logger peer selama konfigurasi agar pemeriksaan yang gagal memiliki jalur
diagnostik normal.

Pemilihan layanan terjadi sebelum otorisasi. Identitas layanan yang
dipublikasikan secara tepat digunakan untuk evaluasi ACL dan kebijakan,
termasuk panggilan HTTP batch. Memilih suatu versi tidak pernah mengevaluasi
izin milik versi lain.

## Penerusan melalui gateway {#forwarding-through-a-gateway}

Memublikasikan `Interface` jarak jauh pada endpoint Netron lain akan menciptakan
batas delegasi. Daftarkan ACL `AuthorizationManager` untuk layanan atau metode
yang diteruskan pada gateway tersebut. Netron memeriksa pemanggil masuk yang
sebenarnya terhadap ACL tersebut sebelum meneruskan; kredensial upstream gateway
tidak memberikan akses kepada kliennya. ACL yang tidak ada akan menolak permintaan,
termasuk permintaan anonim dan pengecualian autentikasi HTTP. Pencabutan ACL
berlaku untuk panggilan berikutnya dan operasi properti pada koneksi yang ada.

Layanan upstream tetap menerapkan penjaganya sendiri. Definisi hanya membawa
batasan transport, bukan kebijakan otorisasi yang dapat dieksekusi, sehingga
gateway harus mendeklarasikan kebijakan delegasinya sendiri. Panggilan lokal
tepercaya melalui interface mempertahankan kontrak in-process-nya. Utamakan
pemberian izin metode yang sempit dan versi layanan yang eksplisit.

## Konteks autentikasi {#auth-context}

Setiap panggilan yang terautentikasi membawa konteks autentikasi berisi:

```typescript
{
  userId:       string;
  roles:        string[];
  permissions:  string[];
  scopes?:      string[];                // optional
  token?:       { /* … */ };             // optional, integration extras
  metadata?:    Record<string, any>;     // optional
}
```

Inilah yang dicocokkan oleh kebijakan `AuthConfig`. (`userId`, `roles`,
dan `permissions` bersifat wajib; `scopes` bersifat opsional.)

## `@Auth(config)` — mengonfigurasi metode {#authconfig--configuring-a-method}

`AuthConfig` (dari `@omnitron-dev/titan/decorators`):

```typescript
interface AuthConfig {
  roles?:        string[];     // ANY role grants access
  permissions?:  string[];     // ALL required
  scopes?:       string[];     // ALL OAuth2 scopes required
  policies?:     string[] | { all: string[] } | { any: string[] } | PolicyExpression;
  allowAnonymous?: boolean;
  inherit?:      boolean;      // inherit class-level policies
  override?:     boolean;      // override class-level policies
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

Pilih satu gaya per proyek.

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
  // …~18 helpers in the source: requireAnyPermission, requireScope,
  // requireResourceOwner, requireIP, requireRateLimit, …
];

// Register them with the engine:
policyEngine.registerPolicies(policies);   // array form; single: registerPolicy(p)
```

Referensikan berdasarkan nama di dalam `AuthConfig`:

```typescript
@Auth({ policies: ['role:admin'] })
async deleteAll() { /* … */ }
```

Nama kebijakan mengikuti konvensi yang ditunjukkan pada helper
(`role:admin`, `role:any:admin,support`, dll.) — proses pendaftaran
menetapkan nama berdasarkan logika helper tersebut.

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
Perhatikan bahwa **tidak ada** `context.args` (gunakan `context.method?.args`) dan
**tidak ada** hook DI pada konteks — tutup (close over) dependensi yang
dibutuhkan kebijakan Anda. Di dalam metode layanan `@Public()` mana pun, baca
metadata autentikasi dan permintaan terverifikasi dari pemanggilan saat ini
melalui `getCurrentInvocationContext()` dari `@omnitron-dev/titan/netron`.

## Pencatatan audit, sesi, pemeriksaan origin, dan autentikasi WebSocket {#audit-sessions-origin-and-ws-auth}

Di luar mesin kebijakan, `@omnitron-dev/titan/netron/auth` dan
`@omnitron-dev/titan/netron/transport/websocket` mengekspor blok penyusun
keamanan pendamping:

| Ekspor | Titik masuk | Peran |
| --- | --- | --- |
| `AuditLogger` / `FileAuditAdapter` / `MemoryAuditAdapter` | `@omnitron-dev/titan/netron/auth` | Pencatatan audit auth/RPC terstruktur dengan sink file atau in-memory |
| `SessionManager` | `@omnitron-dev/titan/netron/auth` | Pelacakan sesi sisi server dan pemeriksaan pencabutan |
| `createOriginMiddleware` / `readRequestOrigin` | `@omnitron-dev/titan/netron/auth` | Verifikasi `Origin` persis untuk permintaan browser yang diautentikasi dengan cookie |
| `createCompositeCookieBearer` / `CompositeTokenTransport` | `@omnitron-dev/titan/netron/auth` | Menerima cookie HTTP-only atau token `Authorization: Bearer` |
| `WebSocketAuthHandler` / `createWebSocketAuthHandler` | `@omnitron-dev/titan/netron/transport/websocket` | Mengautentikasi handshake upgrade dan memvalidasi ulang kredensial WS per pemanggilan |

## Tingkat kelas vs tingkat metode {#class-level-vs-method-level}

Keduanya berfungsi; tingkat metode menimpa tingkat kelas untuk metode tersebut:

```typescript
@Service('orders@1.0.0')
@Auth({ scopes: ['orders:*'] })                     // class-level default
class OrdersService {
  @Public()                                          // inherits class-level
  async list() { /* … */ }

  @Public()
  @Auth({ allowAnonymous: true })                    // override
  async listPublic() { /* … */ }

  @Public()
  @Auth({ roles: ['admin'] })                        // override
  async deleteAll() { /* … */ }
}
```

Gunakan flag `inherit` / `override` di `AuthConfig` untuk mengontrol
semantik kombinasi pada kasus-kasus yang lebih mendetail.

## Pasang otoritas HTTP sebelum mulai mendengarkan {#install-http-authority-before-listening}

Konfigurasikan autentikasi native dan keamanan cookie sebelum memulai transport
HTTP. Jangan menyentuh pipeline middleware privat milik transport dari hook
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

Server HTTP memasang gerbang ini selama binding peer, sebelum `listen`, baik
untuk pemanggilan tunggal maupun batch. Mengonfigurasi keamanan HTTP setelah
startup transport akan ditolak. Mengecualikan login awal dari double-submit CSRF
tidak mengecualikannya dari gerbang Origin.

`httpSecurity.authenticateEndpoint` mengontrol endpoint bawaan
`/netron/authenticate`. Nilai default-nya adalah `'enabled'` untuk klien yang
sudah ada. Aplikasi yang memiliki layanan sign-in native sendiri sebaiknya
mengaturnya ke `'disabled'`: rute bawaan tersebut kemudian akan mengembalikan 404
tanpa mengeksekusi penyedia kredensial atau mengembalikan konteks autentikasi.
Saat diaktifkan, endpoint ini menegakkan kebijakan Origin yang dikonfigurasi
meskipun tidak ada cookie yang dikirim. Daftar pengecualian CSRF RPC tidak
mengecualikan endpoint ini dari validasi Origin.

Transport HTTP Node menolak body permintaan yang dideklarasikan atau di-stream
di atas `maxRequestSize` dengan HTTP 413 sebelum memanggil layanan. Penolakan
tidak boleh lolos dari callback permintaan Node atau menghentikan server.
Terputusnya koneksi klien juga membatalkan stream respons yang tertunda,
termasuk ketika respons baru siap setelah koneksi ditutup.

Verifikator kredensial dapat menyelesaikan sesi opaque terhadap basis data;
JWT tidak wajib. Nonaktifkan cache token autentikasi jika pencabutan peran/sesi
harus langsung memengaruhi permintaan berikutnya dan tidak ada protokol
invalidasi cache yang eksplisit. Transisi status yang sensitif sebaiknya
memeriksa ulang kepemilikan sesi di dalam transaksi yang sama dengan yang
mengubah kredensial.

`issueTokens` dan `clearTokens` menerbitkan cookie melalui cakupan permintaan
native. Jangan pernah menerima metadata penerbitan token atau `authContext` dari
klien. Transport HTTP merekonstruksi otoritas dari kredensial yang terverifikasi.
Layanan yang menggunakan `withAuthRLSContext` dapat membaca cakupan server saat
ini melalui `getCurrentRLSAuthContext()`; pemanggilan anonim harus menerima
cakupan kosongnya sendiri alih-alih mewarisi aktor yang melingkupinya.

## Kegagalan verifikasi versus kegagalan layanan {#verification-failure-versus-service-failure}

Kredensial yang ditolak dan verifikator kredensial yang tidak tersedia memiliki
arti yang berbeda. Kembalikan hasil kredensial tidak valid biasa untuk token
yang berhasil diperiksa dan ditolak oleh verifikator. Lemparkan
`AuthenticationUnavailableError` untuk kegagalan basis data, penyedia identitas,
atau infrastruktur verifikasi yang setara. Timeout autentikasi native
menggunakan hasil tidak tersedia yang sama.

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

Verifikator yang tidak tersedia mengembalikan HTTP 503 dengan kode galat stabil
`authentication_unavailable`; hal ini tidak mengeksekusi handler anonim maupun
menghapus cookie. Pembedaan ini dipertahankan pada permintaan tunggal maupun
batch berurutan dan paralel. Ini memungkinkan editor mempertahankan drafnya
selama gangguan tanpa memberikan otoritas dari identitas browser yang di-cache.
Respons publik menyembunyikan galat basis data/penyedia yang mendasarinya.

## Semantik kegagalan {#failure-semantics}

Jalur penegakan Netron melemparkan `TitanError` biasa yang membawa
**kode** galat (bukan subkelas `AuthError`/`PermissionError`):

| Kegagalan                              | Dilempar                                     | Kode / Status                |
| -------------------------------------- | -------------------------------------------- | ---------------------------- |
| Tidak ada kredensial                   | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Token tidak valid                      | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Terautentikasi tetapi kebijakan ditolak | `TitanError`                                 | `FORBIDDEN` / 403            |

Bedakan berdasarkan **kode**, bukan kelasnya — misalnya
`err.code === ErrorCode.UNAUTHORIZED` vs `ErrorCode.FORBIDDEN` (atau status
HTTP 401/403). Kelas `AuthError` / `PermissionError` memang ada di modul
errors (keduanya memperluas `HttpError` yang memperluas `TitanError`), tetapi
lapisan autentikasi tidak membuat instansnya, sehingga `instanceof AuthError`
tidak akan cocok dengan galat autentikasi yang dilempar.

## Anti-pola {#anti-patterns}

- **Pemeriksaan autentikasi di dalam body metode.** Menggagalkan fungsi
  kerangka kebijakan. Gunakan `@Auth(...)`. Pemeriksaan inline menduplikasi
  kebijakan dan menyimpang dari bagian lain basis kode.
- **Satu super-scope (`'admin'`).** Model cakupan datar akan runtuh seiring
  pertumbuhan. Utamakan cakupan hierarkis (`orders:*`, `orders:read`,
  `orders:write`) agar Anda dapat memberikan hak istimewa minimal.
- **Autentikasi sebagai satu-satunya pemeriksaan.** Autentikasi menentukan
  *siapa* yang boleh memanggil. Hal ini tidak menentukan *apakah input valid*
  atau *apakah sumber daya berada dalam status yang tepat*. Gabungkan dengan
  `@Validate` dan pemeriksaan domain.

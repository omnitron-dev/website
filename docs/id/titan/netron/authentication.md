---
sidebar_position: 4
id: "id/titan/netron/authentication"
slug: "/id/docs/titan/netron/authentication"
title: "Autentikasi"
description: "Referensi AuthenticationManager, AuthorizationManager, BuiltInPolicies, dan AuthConfig pada lapisan Netron."
locale: "id"
canonicalId: "titan/netron/authentication"
canonicalSha256: "c2b89a9f809f6372"
---

# Autentikasi {#authentication}

:::info
Halaman ini merupakan referensi lapisan Netron untuk `AuthConfig`,
PolicyEngine, dan pustaka `BuiltInPolicies`. Untuk permukaan
otorisasi menyeluruh (tata bahasa izin, penimpaan per pengguna,
jembatan RLS, audit), mulai dari [Autentikasi & Otorisasi](../../auth/index.md).
Untuk dekorator fasad tingkat tinggi yang dikompilasi menjadi bentuk
`@Auth({policies})` di bawah ini, lihat [Izin → Cakupan](../../auth/permissions.md#scopes).
:::

Netron memisahkan **autentikasi** (siapa pemanggilnya?) dari
**otorisasi** (apakah pemanggil ini diizinkan melakukan tindakan ini?). Dua
manajer, satu mesin kebijakan bersama, dan kebijakan yang dapat dikomposisikan.

Jalur impor:

```typescript
import {
  AuthenticationManager,
  AuthorizationManager,
  PolicyEngine,
  BuiltInPolicies,
} from '@omnitron-dev/titan/netron/auth';
```

## Dua manajer utama {#the-two-managers}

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

Saat aplikasi mulai berjalan, teruskan manajer autentikasi dan otorisasi ke `netron.configureAuth`. [Tutorial sesi](../../tutorial/03-auth.md#wire-the-module) menghubungkan preset sesi bersama ke PostgreSQL dan melampirkan kedua manajer sebelum pendengar HTTP dimulai.

## Satu keputusan pemanggilan di seluruh transport {#one-invocation-decision-across-transports}

HTTP dan transport Netron persisten menggunakan keputusan otorisasi yang sama:
ACL layanan terdaftar, lalu persyaratan metode yang dideklarasikan, lalu
`authDefaultDeny` opsional. Manajer autentikasi atau otorisasi yang tidak ada tidak pernah
menonaktifkan metode yang dilindungi secara eksplisit. Konfigurasikan penyedia identitas
dan kebijakan yang diperlukan; permintaan tanpa otoritas yang memadai ditolak sebelum metode dieksekusi.

Dengan `authDefaultDeny: true`, metode yang dipublikasikan memerlukan ACL atau deklarasi
otorisasi eksplisit. `@Public()` tanpa konfigurasi adalah paparan, bukan izin. Deklarasikan
akses anonim yang disengaja secara eksplisit. Instans layanan yang tidak tersedia atau
metadata otorisasi yang hilang akan menghasilkan kesalahan layanan tidak tersedia alih-alih
melewati pemeriksaan. Alur HTTP memerlukan logger peer selama konfigurasi agar pemeriksaan
yang gagal memiliki jalur diagnostik yang normal.

Pemilihan layanan terjadi sebelum otorisasi. Identitas layanan yang dipublikasikan secara persis
digunakan untuk evaluasi ACL dan kebijakan, termasuk panggilan HTTP batch. Memilih suatu versi
tidak pernah mengevaluasi izin milik versi lain.

## Penerusan melalui gateway {#forwarding-through-a-gateway}

Memublikasikan `Interface` jarak jauh di titik akhir Netron lain menciptakan batas
delegasi. Daftarkan ACL `AuthorizationManager` untuk layanan atau metode yang diteruskan
di gateway tersebut. Netron memeriksa pemanggil masuk yang sebenarnya terhadap ACL tersebut
sebelum meneruskan; kredensial hulu milik gateway tidak memberikan akses kepada kliennya.
ACL yang hilang akan menolak permintaan, termasuk permintaan anonim dan pengecualian
autentikasi HTTP. Pencabutan ACL berlaku untuk panggilan berikutnya dan operasi properti
pada koneksi yang sudah ada.

Layanan hulu tetap menerapkan penjaganya sendiri. Definisi hanya membawa pembatasan
transport, bukan kebijakan otorisasi yang dapat dieksekusi, sehingga gateway harus mendeklarasikan
kebijakan delegasinya sendiri. Panggilan lokal tepercaya melalui antarmuka tetap mempertahankan
kontrak dalam prosesnya. Utamakan pemberian izin metode yang sempit dan versi layanan yang eksplisit.

## Konteks autentikasi {#auth-context}

Setiap panggilan terautentikasi membawa konteks autentikasi dengan:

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

Konfigurasi yang sama juga diterima secara sebaris melalui `@Public`:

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

Referensikan berdasarkan nama di `AuthConfig`:

```typescript
@Auth({ policies: ['role:admin'] })
async deleteAll() { /* … */ }
```

Nama kebijakan mengikuti konvensi yang ditunjukkan pada fungsi pembantu
(`role:admin`, `role:any:admin,support`, dll.) — pendaftaran menetapkan nama
berdasarkan logika pembantu tersebut.

## Kebijakan kustom {#custom-policies}

Kebijakan adalah sebuah `PolicyDefinition`:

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
**tidak ada** hook DI pada konteks — tutup atas (*close over*) dependensi yang
dibutuhkan kebijakan Anda. Bentuk pastinya berada di `netron/auth/policy-engine.ts`
dan `netron/auth/types.ts`.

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
semantik kombinasi pada kasus yang lebih terperinci.

## Pasang otoritas HTTP sebelum mendengarkan permintaan {#install-http-authority-before-listening}

Konfigurasikan autentikasi bawaan dan keamanan cookie sebelum memulai transport
HTTP. Jangan menyentuh alur middleware privat milik transport dari hook
`afterStart`: soket mungkin sudah menerima permintaan pada saat itu.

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

Server HTTP memasang gerbang ini selama pengikatan peer, sebelum `listen`, untuk
pemanggilan tunggal maupun batch. Mengonfigurasi keamanan HTTP setelah transport
dimulai akan ditolak. Mengecualikan login awal dari CSRF double-submit tidak
mengecualikannya dari gerbang Origin.

`httpSecurity.authenticateEndpoint` mengontrol titik akhir bawaan `/netron/authenticate`.
Nilai bawaannya adalah `'enabled'` untuk klien yang sudah ada. Aplikasi dengan layanan
masuk bawaannya sendiri harus mengaturnya ke `'disabled'`: rute bawaan kemudian
mengembalikan 404 tanpa mengeksekusi penyedia kredensial atau mengembalikan konteks autentikasi.
Saat diaktifkan, titik akhir ini memberlakukan kebijakan Origin yang dikonfigurasi meskipun tidak ada cookie yang dikirim.
Daftar pengecualian CSRF RPC tidak mengecualikan titik akhir ini dari validasi Origin.

Transport HTTP Node menolak isi permintaan yang dideklarasikan atau di-stream di atas
`maxRequestSize` dengan HTTP 413 sebelum memanggil layanan. Penolakan tidak boleh lolos
dari callback permintaan Node atau menghentikan server. Pemutusan koneksi klien juga membatalkan
aliran respons yang tertunda, termasuk ketika respons menjadi siap setelah koneksi
sudah ditutup.

Pemverifikasi kredensial dapat menyelesaikan sesi buram (*opaque session*) terhadap basis data; JWT
tidak diwajibkan. Nonaktifkan cache token autentikasi jika pencabutan peran/sesi
harus langsung memengaruhi permintaan berikutnya dan tidak ada protokol pembatalan cache
yang eksplisit. Transisi status sensitif harus memeriksa ulang kepemilikan sesi di dalam
transaksi yang sama yang mengubah kredensial.

`issueTokens` dan `clearTokens` menerbitkan cookie melalui cakupan permintaan bawaan.
Jangan pernah menerima metadata penerbitan token atau `authContext` dari klien. Transport HTTP
merekonstruksi otoritas dari kredensial yang terverifikasi. Layanan yang menggunakan
`withAuthRLSContext` dapat membaca cakupan server saat ini melalui
`getCurrentRLSAuthContext()`; pemanggilan anonim harus menerima cakupan kosongnya sendiri
alih-alih mewarisi aktor yang melingkupinya.

## Kegagalan verifikasi vs kegagalan layanan {#verification-failure-versus-service-failure}

Kredensial yang ditolak dan pemverifikasi kredensial yang tidak tersedia memiliki
arti yang berbeda. Kembalikan hasil kredensial tidak valid biasa untuk token yang
berhasil diperiksa dan ditolak oleh pemverifikasi. Lemparkan `AuthenticationUnavailableError`
untuk kegagalan basis data, penyedia identitas, atau infrastruktur verifikasi yang setara.
Batas waktu autentikasi bawaan menggunakan hasil tidak tersedia yang sama.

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

Pemverifikasi yang tidak tersedia mengembalikan HTTP 503 dengan kode kesalahan stabil
`authentication_unavailable`; ia tidak mengeksekusi penangan anonim atau menghapus
cookie. Perbedaan ini dipertahankan dalam permintaan tunggal serta batch sekuensial
maupun paralel. Hal ini memungkinkan editor mempertahankan drafnya selama gangguan berlangsung tanpa
memberikan otoritas dari identitas peramban yang di-cache. Respons publik menghilangkan
kesalahan basis data/penyedia yang mendasarinya.

## Semantik kegagalan {#failure-semantics}

Jalur penegakan Netron melemparkan `TitanError` biasa yang membawa
**kode** kesalahan (bukan subkelas `AuthError`/`PermissionError`):

| Kegagalan                              | Yang Dilempar                                | Kode / Status                |
| -------------------------------------- | -------------------------------------------- | ---------------------------- |
| Tidak ada kredensial                   | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Token tidak valid                      | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Terautentikasi tetapi kebijakan ditolak | `TitanError`                                 | `FORBIDDEN` / 403            |

Bedakan berdasarkan **kode**, bukan kelasnya — misalnya
`err.code === ErrorCode.UNAUTHORIZED` vs `ErrorCode.FORBIDDEN` (atau status
HTTP 401/403). Kelas `AuthError` / `PermissionError` memang ada
di modul kesalahan (keduanya mewarisi `HttpError` yang mewarisi
`TitanError`), tetapi lapisan autentikasi tidak membuat instansnya, sehingga
`instanceof AuthError` tidak akan cocok dengan kesalahan autentikasi yang dilempar.

## Anti-pola {#anti-patterns}

- **Pemeriksaan autentikasi di dalam isi metode.** Menggagalkan fungsi kerangka kerja kebijakan.
  Gunakan `@Auth(...)`. Pemeriksaan sebaris menduplikasi kebijakan dan menyimpang
  dari bagian basis kode lainnya.
- **Cakupan super tunggal (`'admin'`).** Model cakupan datar akan runtuh
  seiring pertumbuhan. Utamakan cakupan hierarkis (`orders:*`,
  `orders:read`, `orders:write`) sehingga Anda dapat memberikan hak istimewa minimal.
- **Autentikasi sebagai satu-satunya pemeriksaan.** Autentikasi menyatakan *siapa* yang boleh memanggil. Ia tidak
  menyatakan *apakah input valid* atau *apakah sumber daya berada dalam
  status yang tepat*. Gabungkan dengan `@Validate` dan pemeriksaan domain.

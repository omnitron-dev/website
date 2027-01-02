---
sidebar_position: 14
id: "id/omnitron/auth-rbac"
slug: "/id/docs/omnitron/auth-rbac"
title: "Autentikasi & RBAC"
description: "Autentikasi, sesi, JWT, peran RBAC, propagasi konteks RLS."
locale: "id"
canonicalId: "omnitron/auth-rbac"
canonicalSha256: "78ae48de9c20d3e5"
---

# Autentikasi & RBAC {#auth-rbac}

:::info
Halaman ini membahas permukaan autentikasi **berorientasi operator**
(CLI, webapp, MCP, layanan-ke-layanan). Untuk primitif
otorisasi yang agnostik terhadap framework (tata bahasa izin,
override per pengguna, kondisi ABAC, jembatan RLS, jejak
audit), mulailah dari [Autentikasi & Otorisasi](../auth/index.md).
:::

Omnitron mengautentikasi operator manusia dan identitas mesin pada bidang kontrol (control plane). [Akses Console](./access.md) mendokumentasikan alur manajemen akun yang diimplementasikan dan digunakan bersama oleh webapp serta CLI. Contoh tentang identitas pengguna akhir di bawah ini adalah pola integrasi aplikasi; contoh tersebut bukan metode login Console tambahan.

## Tiga permukaan identitas {#three-identity-surfaces}

| Permukaan | Sumber kepercayaan | Alur autentikasi |
| --------- | ------------------ | ---------------- |
| CLI Lokal | Izin berkas tingkat OS (soket Unix `0o600`) | Admin implisit — tidak memerlukan JWT |
| Webapp / CLI jarak jauh | JWT yang diterbitkan oleh `OmnitronAuth.signIn` | Peer berbasis token; otoritas saat ini diperiksa pada setiap pemanggilan |
| Layanan-ke-layanan (cluster, fleet, sync) | Rahasia penandatanganan khusus node yang diakses melalui koneksi SSH terdaftar | JWT `service_role` berumur pendek pada peer yang terautentikasi |

Aplikasi di ekosistem Anda menambahkan permukaan **keempat** — pengguna akhir
yang mengautentikasi ke salah satu aplikasi Anda. Pola yang direkomendasikan
(digunakan oleh referensi produksi) adalah:

| Permukaan Anda | Sumber kepercayaan | Alur autentikasi |
| -------------- | ------------------ | ---------------- |
| Panggilan HTTP / WS pengguna akhir | JWT yang diterbitkan oleh aplikasi identitas *Anda* | JWT yang sama diverifikasi oleh setiap aplikasi dalam fan-out |

## Tiga peran RBAC {#three-rbac-roles}

| Peran | Mewarisi | Apa yang dapat dilakukan |
| ----- | -------- | ------------------------ |
| `viewer` | — | Hanya-baca: list / inspect / status / metrics / health / logs |
| `operator` | `viewer` | Viewer + siklus hidup: start / stop / restart / reload / scale |
| `admin` | `operator`, `viewer` | Operator + eksekusi arbitrer, SSH, otomatisasi, shutdown / reloadConfig / secrets / setMetricsEnabled |

Ingesti replikasi dan pengakuan (acknowledgement) outbox memerlukan otoritas administrator
atau layanan. Operator dapat memeriksa diagnostik tetapi tidak dapat memalsukan bukti
persistensi atau melepaskan rekaman yang diantrekan.

Metode mendeklarasikan daftar peran eksplisit melalui `VIEWER_ROLES`, `OPERATOR_ROLES`, dan `ADMIN_ROLES`. Hierarki bersama di `@omnitron-dev/access/roles` juga mendukung pemeriksaan principal secara langsung pada batas akun dan terminal. Peran yang tidak dikenal tidak menerima pemberian izin implisit.

Validasi token manusia pada master membaca peran akun saat ini dari PostgreSQL. Klaim peran JWT lama tidak dapat mempertahankan peran yang telah diturunkan. `OmnitronAccess.describe()` menurunkan katalog UI dari dekorator layanan yang sedang berjalan dan aturan otorisasi Titan. Lihat [perilaku pencabutan](./access.md#change-roles-and-revoke-sessions).

```typescript
// From the daemon RPC service:
@Public({ auth: { roles: CONTROL_PLANE_READ_ROLES } }) // ['admin','operator','viewer','service_role']
async list(): Promise<ProcessInfoDto[]> { /* ... */ }

@Public({ auth: { roles: OPERATOR_ROLES } }) // ['admin','operator']
async startApp(...) { /* ... */ }

@Public({ auth: { roles: ADMIN_ROLES } })    // ['admin']
async shutdown(...) { /* ... */ }

@Public({ auth: { allowAnonymous: true } })  // no token required
async ping() { /* ... */ }
```

→ Lihat [Permukaan Daemon / RPC](./daemon.md#rpc-surface--omnitrondaemon-service)
untuk peta peran metode-demi-metode selengkapnya.

## JWT bersama di seluruh aplikasi fan-out {#shared-jwt-across-fan-out-apps}

Satu pemilik identitas menerbitkan token pengguna; setiap backend memverifikasi tanda tangannya
dan menanyakan sesi serta pemberian izin saat ini kepada pemilik tersebut. Validitas tanda tangan saja
tidak membuktikan otoritas saat ini. Pertahankan kredensial manusia dan layanan di bawah
kontrol penerbit eksplisit, serta isolasikan kredensial penandatanganan berdasarkan batas kepercayaan.

```mermaid
sequenceDiagram
  participant U as User
  participant App as Application backend
  participant Auth as Session authority
  participant DB as Canonical database
  U->>App: Request with access token
  App->>App: Verify signature, issuer and expiry
  App->>Auth: Authenticated session and subject lookup
  Auth->>DB: One consistent session, account and grants snapshot
  DB-->>Auth: Current authority
  Auth-->>App: Live session and permissions
  App->>App: Enforce role, permission and resource policy
  App-->>U: Response
```

## Pola factory autentikasi bersama {#shared-auth-factory-pattern}

Gunakan [preset shared-session](../titan/modules/shared-session.md) yang tersedia
dan sediakan adaptor `sessionAuthority(sessionId, userId)` milik aplikasi.
Pemilik membaca basis datanya secara langsung; backend lain memanggil layanan
`SessionAuthority` yang dilindungi. Bagikan pengkabelan bootstrap dalam satu paket workspace,
sembari menjaga definisi kebijakan tetap berada di lapisan Access yang aman untuk browser.

Mode kompatibilitas registri mendukung `sessionRedis` dan `sessionLookup`, tetapi
tidak pernah memulihkan entri cache secara otomatis. Pemulihan cache dan pencabutan
harus berbagi protokol serialisasi yang sama. Hit Redis tidak membuktikan bahwa
pencabutan basis data atau pengeditan izin yang lebih baru telah disebarkan.

## Otoritas aplikasi tanpa mesin kebijakan duplikat {#application-authority-without-duplicate-policy-engines}

Pisahkan tiga tanggung jawab berikut:

- **Access** mengevaluasi kunci izin, hierarki peran sistem, dan kebijakan sesi.
- **Titan / Titan Auth** memvalidasi kredensial, menyelesaikan otoritas saat ini, mengisolasi
  konteks pemanggilan, dan menegakkan admisi transport/metode.
- **Aplikasi** memiliki rekaman akun, penugasan, dan sumber dayanya sendiri. Adaptor
  kanonikalnya membaca snapshot basis data yang konsisten dan menggunakan predikat
  bersama; kontrol CLI dan browser mengonsumsi otoritas ini.

Peran izin aplikasi yang dapat digunakan kembali harus merujuk ke suatu definisi, bukan menyalin
pemberian izinnya ke setiap akun. Pisahkan peringkat sistem dari definisi tersebut:
mengganti nama peran kustom tidak boleh membuat identitas layanan atau tingkat administratif.
Gabungkan pemberian izin yang berlaku, tetapi wajibkan **semua** kebijakan sesi yang berlaku. Definisi
yang ditugaskan namun hilang harus menolak akses alih-alih menghapus pembatasan secara diam-diam.

Serialisasikan perubahan penugasan yang sensitif bersama aktor, target, dan definisi peran
saat ini. Verifikasi batas delegasi dan commit rekaman audit dalam
[transaksi basis data Titan](../titan/modules/database.mdx) yang sama. Formulir harus
membawa versi atau penugasan yang dieditnya, sehingga perubahan bersamaan mengembalikan
konflik alih-alih menimpa pekerjaan administrator lain.

Rotasi refresh token, perpanjangan sesi, dan penerbitan access token juga termasuk
dalam satu transaksi. Kegagalan penandatanganan atau penyimpanan otoritas harus mempertahankan
kredensial refresh yang disajikan. Repositori bergabung dengan konteks transaksi Titan,
yang mendelegasikan perilaku transaksi/savepoint ke Kysera; repositori tidak boleh memulai
transaksi independen di dalam operasi tersebut. Perbarui cache kompatibilitas setelah
commit, dan jauhkan cache tersebut dari keputusan otorisasi.

Ini adalah persyaratan integrasi aplikasi. Preset shared-session tidak
membuat skema penugasan peran aplikasi, penyimpanan refresh token, atau editor.

## Mengaktifkan pembaruan otorisasi {#activate-an-authorization-update}

Perlakukan controller, execution owner residen, dan runtime aplikasi sebagai
artefak yang terpisah. Handoff backend yang berhasil memperbarui controller; hal itu tidak
menggantikan kode yang sudah dimuat oleh owner atau oleh aplikasi. Periksa setiap
artefak sebelum menyatakan peluncuran keamanan selesai. Memulai ulang owner
memerlukan jendela pemeliharaan aplikasi; jangan menyimpulkan pemutakhiran owner tanpa jeda
dari `handoffSupported`.

Untuk otoritas sesi bersama, terapkan perubahan skema aditif yang kompatibel terlebih dahulu,
lalu perbarui otoritas, konsumennya, dan UI manajemen akun. Konfigurasikan
endpoint otoritas secara eksplisit. Berikan klien Netron yang bersamaan identitas
routing yang unik; label diagnostik bersama bukanlah sebuah identitas. Sebelum memulai
suatu artefak, pastikan adaptor bootstrap dan aplikasinya menyelesaikan runtime
Titan yang sama.

Bandingkan `omnitron access show --json` dengan Console **Access**, tetapi perhitungkan
identitasnya: soket lokal khusus owner memberikan otoritas administratif lokal,
sedangkan browser memiliki peran akun yang sedang masuk. Verifikasi viewer
dan operator melalui transport token yang sesungguhnya, termasuk panggilan langsung ke
metode yang ditolak. Menyembunyikan item navigasi saja bukanlah pemeriksaan izin. Ubah
peran akun pengujian saat terhubung dan verifikasi pencabutan sesi; hapus
akun sementara beserta sesinya setelah pemeriksaan selesai.

Pertahankan kolom aditif selama rollback kode. Setelah penugasan izin baru atau
pembatasan sesi digunakan, artefak lama yang mengabaikannya bukanlah target
rollback yang aman meskipun dapat membaca skema tersebut. Periksa kompatibilitas data maupun
semantik otorisasi sebelum memulihkannya.

## Cache token {#token-cache}

Preset shared-session dan daemon Omnitron menonaktifkan caching
hasil autentikasi. Verifikasi tanda tangan dapat di-cache secara independen. Netron memvalidasi ulang
peer berbasis token persisten sebelum setiap pemanggilan, sehingga perubahan peran langsung
mencapai gerbang metode tanpa perlu menyambung ulang. Kedaluwarsa juga membatasi hasil yang di-cache
ketika aplikasi lain mengaktifkan caching secara eksplisit.

Kegagalan penyimpanan otoritas tetap mengembalikan 503. Kegagalan tersebut tidak mengizinkan otorisasi yang basi.
Operasi yang sedang berjalan mempertahankan konteks saat operasi tersebut diterima; mutasi
kritis harus secara tambahan menggunakan pemeriksaan kepemilikan dan otoritas tingkat transaksi.

## Pengikatan token melalui `cnf.fp` {#token-binding-via-cnffp}

Autentikasi JWT standar memiliki satu kelemahan: token berumur pendek yang dicuri
tetap berfungsi hingga kedaluwarsa. **`cnf.fp` mengikat JWT ke rantai
refresh** — jika rantai berotasi atau dicabut, JWT menjadi
tidak valid seketika bahkan sebelum waktu kedaluwarsanya habis.

Cara kerjanya:

1. Aplikasi identitas menerbitkan refresh token, lalu mencatat id-nya `rtid`.
2. Saat mencetak access JWT, aplikasi tersebut menyematkan
   `cnf.fp = HMAC(secret, rtid)` ke dalam klaim JWT.
3. Setiap backend, setelah memverifikasi tanda tangan + sesi, juga:
   a. Mencari id refresh token yang **sedang aktif** milik sesi tersebut
      dari snapshot otoritas kanonikal.
   b. Menghitung `HMAC(secret, currentRtid)`.
   c. Jika `cnf.fp` tidak cocok → tolak dengan 401.

Hasilnya: jika rantai refresh berotasi (pengguna masuk di tempat lain)
atau dicabut (pengguna mengganti kata sandi), JWT seketika berhenti
berfungsi tanpa menunggu `exp`.

```typescript
import { createSharedSessionAuthManager } from '@omnitron-dev/titan-auth/preset/shared-session';

const authManager = createSharedSessionAuthManager({
  logger,
  jwtService,
  sessionAuthority,
  cnfHmacSecret: process.env.JWT_SECRET,  // typically the same JWT signing key
});
```

Rahasia HMAC secara konvensional sama dengan kunci penandatanganan JWT —
satu permukaan rotasi yang ditangani oleh mekanisme `kid`.

## Rotasi refresh token {#refresh-token-rotation}

```mermaid
sequenceDiagram
  participant Client
  participant Auth as identity app

  Client->>Auth: POST /sign-in
  Auth-->>Client: { access: JWT(short), refresh: rtid_1 }
  Note over Client: rtid_1 stored in HttpOnly cookie

  loop access expires
    Client->>Auth: POST /refresh (rtid_1)
    Auth->>Auth: mark rtid_1 used<br/>create rtid_2
    Auth-->>Client: { access: JWT(cnf.fp = HMAC(rtid_2)), refresh: rtid_2 }
    Note over Client: rtid_1 now used<br/>only rtid_2 is presentable
  end

  Note over Client: token stolen and used after refresh
  Note over Auth: stolen JWT carries cnf.fp(rtid_1)<br/>session's<br/>currently-active is rtid_2 → mismatch → 401
```

Refresh token bersifat **sekali pakai** — menggunakan `rtid_N` akan membatalkannya
dan menghasilkan `rtid_N+1`. Penggunaan ulang refresh token lama adalah
sinyal kuat adanya pencurian token.

## Verifikasi JWT multi-kunci (rotasi tanpa waktu henti) {#multi-key-jwt-verification-rotation-without-downtime}

```typescript
import { TitanAuthModule } from '@omnitron-dev/titan-auth';

TitanAuthModule.forRoot({
  algorithm: 'HS256',
  jwtSecret: 'current-key',                  // legacy / fallback
  verificationKeys: {
    'k2025-01': 'older-key-still-valid',
    'k2025-04': 'current-key',
    'k2025-07': 'next-key',
  },
});
```

Saat menerbitkan, tetapkan `kid: 'k2025-04'` pada header JWT. Verifikator
memilih kunci yang cocok berdasarkan `kid`. Lakukan rotasi dengan cara:

1. Tambahkan kunci baru di bawah `kid` baru.
2. Mulai menandatangani dengan `kid` baru (di semua tempat — deploy terkoordinasi).
3. Tunggu semua token berkunci lama kedaluwarsa (`exp`).
4. Hapus kunci lama dari `verificationKeys`.

Tanpa waktu henti, tanpa keluar sesi paksa.

## Propagasi konteks RLS {#rls-context-propagation}

Manajer autentikasi Netron mengisi `authContext` dalam metadata
pemanggilan; **invocation wrapper** memetakan nilai tersebut ke dalam cakupan RLS
kysera sehingga kebijakan Postgres melihat variabel sesi yang tepat.

```typescript
// Shared wrapper:
import { mapAuthToRLSContext } from '@omnitron-dev/titan/netron/auth';
import { rlsContext }          from '@omnitron-dev/titan-database/rls';

export function createRlsInvocationWrapper() {
  return async (metadata: Map<string, unknown>, fn: () => Promise<unknown>) => {
    const authCtx = metadata.get('authContext') as AuthContext | undefined;
    if (authCtx) {
      const rlsCtx = mapAuthToRLSContext(authCtx);
      return rlsContext.runAsync(rlsCtx, fn);
    }
    return fn();
  };
}

// Supply this object as the auth option in the application's Netron configuration.
const auth = {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper(),
};
```

Pemanggilan yang terautentikasi memasang konteks RLS-nya selama durasi panggilan berlangsung. Repositori yang dikonfigurasi dengan plugin RLS Kysera membaca konteks tersebut. Wrapper ini meneruskan panggilan tanpa konteks autentikasi ke metode publik aplikasi dan kebijakan basis data.

:::note{title="Satu wrapper, dua tempat yang menerapkannya"}
`transport/http/server.ts` menerapkannya per permintaan. Setiap transport
soket — WebSocket, TCP, Unix — dikirimkan melalui
`remote-peer.ts`, yang menerapkannya per pemanggilan pada cabang `CALL`
dan membangun peta metadata dengan bentuk yang sama, sehingga wrapper
yang ditulis untuk HTTP bekerja tanpa perubahan.

Hingga baru-baru ini hanya bagian HTTP yang ada, dan panggilan yang tiba
melalui WebSocket berjalan **tanpa konteks RLS**. Hal itu gagal secara tertutup (fail-closed)
alih-alih terbuka — kysera memberi `SELECT` predikat yang mustahil
dan membuat `UPDATE` / `DELETE` tidak menyentuh baris mana pun — sehingga muncul sebagai
halaman realtime yang tampak kosong begitu saja, itulah sebabnya masalah ini bertahan lama:
jawaban yang salah terlihat seperti tidak ada data alih-alih sebuah galat.
:::

## Pola hierarki peran untuk RBAC pengguna akhir {#role-hierarchy-patterns-for-end-user-rbac}

Untuk sistem peran aplikasi Anda sendiri (terpisah dari
peran operator di atas), deklarasikan hierarki dan biarkan fungsi
pustaka menangani presedensinya:

```typescript
// packages/auth-utils/src/role-hierarchy.ts
export const ROLE_PRIORITY = {
  guest:     0,
  user:      10,
  contributor: 20,
  moderator: 50,
  admin:     100,
} as const;

export type RoleName = keyof typeof ROLE_PRIORITY;

export function effectiveLevel(roles: readonly RoleName[]): number {
  return Math.max(0, ...roles.map(r => ROLE_PRIORITY[r] ?? 0));
}

export function canModerateUserWithRole(
  actor: readonly RoleName[],
  target: readonly RoleName[],
): boolean {
  return effectiveLevel(actor) > effectiveLevel(target);
}

export function visibleRolesFor(viewerRoles: readonly RoleName[]): RoleName[] {
  const cap = effectiveLevel(viewerRoles);
  return (Object.keys(ROLE_PRIORITY) as RoleName[]).filter(r => ROLE_PRIORITY[r] <= cap);
}
```

Hierarki terpusat = tidak ada pemeriksaan ad-hoc per fitur. Visibilitas
bertingkat (hasil pencarian, tampilan profil) dan moderasi bertingkat
(siapa dapat memblokir siapa) tersusun dari primitif-primitif ini.

## Endpoint anonim dan service-to-service {#anonymous-and-service-to-service-endpoints}

Tiga bentuk autentikasi per metode:

```typescript
// 1. Public — anyone with socket access
@Public({ auth: { allowAnonymous: true } })
async ping() { /* ... */ }

// 2. Authenticated user — any logged-in user
@Public({ auth: { roles: ['user', 'admin'] } })
async getProfile() { /* ... */ }

// 3. Recipient protocol — authenticated machine only
@Public({ auth: { roles: ['service_role'] } })
async prepareNodeStackStop(data: NodeStackStopRequest) { /* ... */ }
```

Jalur master-ke-node diimplementasikan di `cluster/mesh-link.ts` dan `cluster/slave-connector.ts`. Jalur ini menggunakan koneksi SSH node yang terdaftar untuk memperoleh signing secret node tersebut, menerbitkan JWT HS256 dengan issuer `omnitron` dan peran `service_role` (masa berlaku default lima menit), lalu mengautentikasi peer persisten. Setiap RPC harus mengizinkan identitas tersebut secara eksplisit. `CONTROL_PLANE_ROLES` dan `CONTROL_PLANE_READ_ROLES` membuat pembedaan ini dapat digunakan ulang.

Identitas mesin berada di luar hierarki peran manusia. Identitas ini tidak memberikan hak administrasi akun maupun SSH interaktif. Jangan membuat akun manusia dengan `service_role`, menggunakan ulang sesi Console sebagai kredensial mesin, atau menyimpulkan akses mesin dari peringkat peran.

## Pola API key (untuk integrasi headless) {#api-key-pattern-for-headless-integrations}

Untuk agen CI, integrasi mitra, atau klien skrip yang tidak seharusnya melalui proses masuk interaktif:

```typescript
// In your identity app:
async createApiKey(userId: string, scopes: string[], expiresAt?: Date) {
  const apiKey = `pk_${crypto.randomBytes(32).toString('base64url')}`;
  const hash   = await argon2.hash(apiKey);
  await db.insertInto('api_keys').values({ userId, hash, scopes, expiresAt }).execute();
  return apiKey;     // returned ONCE; not stored in plaintext anywhere
}

async verifyApiKey(presented: string): Promise<AuthContext | null> {
  // Look up by prefix (first 8 chars) for fast filter
  const candidates = await db.selectFrom('api_keys')
    .where('hashPrefix', '=', presented.slice(3, 11))
    .selectAll().execute();
  for (const row of candidates) {
    if (await argon2.verify(row.hash, presented)) {
      return buildAuthContext(row.userId, row.scopes);
    }
  }
  return null;
}
```

Lalu di auth manager Anda, terima baik JWT maupun API key:

```typescript
if (token.startsWith('pk_')) return verifyApiKey(token);
return verifyJwt(token);
```

API key membawa daftar scope-nya sendiri — lebih sempit daripada peran JWT — sehingga key yang bocor hanya membuka akses yang memang Anda berikan.

## Faktor kedua TOTP / WebAuthn {#totp--webauthn-second-factor}

Untuk pengguna manusia (terutama admin), wajibkan faktor kedua saat masuk:

```typescript
async signIn({ email, password, totpCode }) {
  const user = await this.users.verifyPassword(email, password);
  if (!user) throw Errors.unauthorized('invalid credentials');

  if (user.totpEnabled) {
    if (!totpCode) return { requires2fa: true };
    const ok = await verifyTotp(user.totpSecret, totpCode, /* window */ 1);
    if (!ok) throw Errors.unauthorized('invalid 2FA code');
  }

  return this.createSession(user);
}
```

WebAuthn / passkey lebih kuat; dengan bentuk alur yang sama.

Console saat ini belum memiliki alur pendaftaran maupun verifikasi MFA. Field `totpEnabled` / `pgpEnabled` yang tersimpan tidak mengimplementasikan alur tersebut. `requiresMfa` bukanlah opsi RPC Titan yang ditegakkan. Gerbang faktor kedua di masa depan harus memverifikasi bukti di sisi server, mengikatnya ke sesi saat ini, dan menegakkannya di jalur otorisasi bersama sebelum UI dapat menampilkannya.

## Memulihkan akun yang dipasangkan sebagai pemilik instalasi {#installation-owner-recovery}

*Protokol v1 (Omnitron 0.4.17+).* Satu pemilik instalasi yang telah didaftarkan sebelumnya dapat mengganti kata sandi akun yang dipasangkan di aplikasi yang berpartisipasi setelah kehilangan akses aplikasi. Tidak seperti penggantian kata sandi biasa, peran daemon atau soket Unix lokal saja tidak dapat membuktikan identitas ini.

### Commissioning instalasi {#commissioning-owner-recovery}

1. **Buat passkey pemilik:** buka `/auth/owner-recovery/enroll` pada origin HTTPS Console untuk membuat passkey ES256 dengan verifikasi pengguna dan ekspor `id`, `publicKey` (SPKI PEM), serta `userHandle`. Simpan kunci commissioning Ed25519 offline di host provisioning.
2. **Tanda tangani manifes secara offline:** tetapkan ID instalasi/pemilik/subjek yang bersifat immutable, generasi bernilai positif, origin HTTPS yang persis sama, kunci publik pengontrol & penerima, deskriptor passkey yang diekspor, dan `enrollmentTokenHash` (SHA-256 huruf kecil dari token pendaftaran base64url acak 32-byte yang diserahkan secara privat kepada pemilik):

   ```bash
   omnitron access sign-owner-recovery manifest.json \
     --key-file offline-key.pem \
     --output signed-manifest.json
   ```

3. **Sediakan penyimpanan ganda yang independen:** buat dua berkas reguler kosong `0600` yang dimiliki oleh daemon (`databasePath` dan `continuityPath`) di direktori `0700` terpisah dengan kebijakan pencadangan/pemulihan yang independen. SQLite menggunakan super-journal rollback di kedua berkas untuk mendeteksi rollback snapshot penyimpanan tunggal.
4. **Konfigurasikan pengontrol:** tulis JSON otoritas `0600` milik daemon yang berisi `commissioningPublicKey`, `signingPrivateKey` (PKCS#8 PEM), `databasePath`, `continuityPath`, dan `commission` (manifes yang telah ditandatangani), lalu atur `ownerRecovery.authorityFile` di `~/.omnitron/config.json` milik master. Slave tidak pernah mengekspos layanan otoritas.
5. **Pasangkan saat masih masuk:** pemilik memulai pemasangan dari sesi aplikasi aktifnya, mengirimkan token pendaftaran di Console, dan memverifikasi passkey. `OmnitronOwnerRecovery.enroll` mengembalikan **8 kode pemulihan offline 128-bit sekali pakai** satu kali saja — simpan secara terpisah dari autentikator. Otoritas membatasi peninjauan tertunda hingga `64` dan membatasi percobaan kode offline hingga `8` per 5 menit.

### Protokol pemulihan runtime lima langkah {#owner-recovery-runtime-protocol}

1. **Begin:** backend aplikasi memanggil `OmnitronOwnerRecovery@1.0.0.begin` melalui Netron yang terautentikasi, mengikat digest maksud (intent digest) dan tenggat waktu 5 menit ke sesi peramban privat yang memiliki masa kedaluwarsa.
2. **Approve:** pada origin HTTPS pengontrol yang terdaftar (`/auth/owner-recovery`), pemilik memverifikasi asersi WebAuthn dan mengirimkan satu kode offline ke `approve`, yang secara atomik menggunakan kode tersebut dan memperoleh kunci subjek.
3. **Return:** pengontrol merilis kelanjutan sekali pakai berumur pendek hanya ke peramban yang melakukan pembuktian, yang mengirimkannya kembali ke callback HTTPS terdaftar milik aplikasi dengan pemeriksaan sesi peramban yang sama.
4. **Claim & apply:** pemilik memasukkan kata sandi baru pada origin aplikasi; aplikasi memanggil `claim` untuk memperoleh grant yang dipisahkan berdasarkan domain dan menjalankan `ApplicationOwnerRecovery@1.replaceOwnPassword`, yang memperbarui pemverifikasi kata sandi, memajukan epoch pencabutan sesi, dan menulis tanda terima bertanda tangan dalam satu transaksi.
5. **Acknowledge / reconcile:** aplikasi mengirimkan tanda terima bertanda tangan ke `OmnitronOwnerRecovery.acknowledge`. Jika balasan hilang setelah `claim`, `OmnitronOwnerRecovery.status` dan `cancel` mengembalikan otorisasi `receipt-query` / `fence` bertanda tangan yang dijalankan aplikasi terhadap layanan `ApplicationOwnerRecovery@1` miliknya sendiri (`cancel` hanya menutup operasi yang belum diklaim; percobaan ulang tidak dapat menerbitkan ulang otoritas hanya dari ID operasi).

[Integrasi aplikasi](../titan/modules/auth.mdx#owner-recovery-protocol) · [Protokol commissioning dan pemulihan](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/OWNER-ACCESS-RECOVERY.md)

## Autentikasi di WebSocket {#auth-in-websockets}

Autentikasi WS hanya diverifikasi pada **permintaan upgrade**:

```typescript
ws.on('upgrade', async (req) => {
  const token = extractBearer(req) ?? extractCookieToken(req);
  if (!token) return ws.reject(401);
  const authCtx = await authManager.verify(token);
  ws.context = authCtx;
});
```

Setelah upgrade, Netron menyimpan kredensial secara privat dan memvalidasi ulang otoritasnya sebelum setiap pemanggilan. Perubahan peran langsung memengaruhi gerbang metode; kredensial yang dicabut atau kedaluwarsa akan ditolak. Kredensial autentikasi tidak pernah diekspos dalam konteks yang diserialisasi.

Untuk rotasi token saat soket terbuka: klien menerima push `token.expiring-soon`, menyegarkan token melalui HTTP, lalu menyambungkan ulang WS. Aplikasi juga dapat menggunakan tugas autentikasi yang diaktifkan secara eksplisit; aplikasi yang hanya menggunakan cookie HTTP harus mempertahankan alur penyegaran yang sudah ada.

## Penyimpanan runtime privat {#private-runtime-storage}

Pada sistem POSIX, direktori runtime disegel ke `0700` dan berkas state, cadangan, serta jurnal ke `0600`. Penyegelan membuka target tanpa mengikuti symlink daun (leaf symlink), memeriksa tipe dan pemiliknya, mengubah izin pada berkas yang terbuka tersebut, dan memverifikasi hasilnya. Berkas yang memiliki hard-link bersama dan pemilik yang tidak kompatibel akan ditolak. Kegagalan perubahan izin adalah kegagalan operasi, bukan cadangan tidak aman yang dianggap berhasil.

Berkas utama harus ada. Berkas pendamping SQLite `-wal`/`-shm` opsional yang tidak ada diperbolehkan; kesalahan akses lainnya diteruskan. Jangan gunakan symlink sebagai pengganti berkas runtime privat. Pemeriksaan ini khusus untuk POSIX; deployment Windows memerlukan kebijakan ACL khusus pemilik yang setara. Pemeriksaan ini tidak menjadikan direktori induk yang dapat ditulis sebagai sandbox terhadap proses lokal yang memiliki hak istimewa.

## Pencatatan audit {#audit-logging}

Daemon menyimpan peristiwa control-plane melalui `AuditService`. Field wire saat ini adalah `action`, `resourceType`, `resourceId`, dan `details`; identitas aktor berasal dari konteks permintaan. Baca peristiwa melalui halaman **Audit** di Console atau `omnitron audit`.

Pembuatan akun, perubahan peran, dan pencabutan sesi menulis baris auditnya dalam transaksi PostgreSQL yang sama dengan mutasi. Kegagalan audit akan melakukan rollback pada operasi tersebut. SSH interaktif memerlukan penulisan audit yang berhasil sebelum perubahan kepercayaan host atau pembukaan sesi; penyelesaian siklus hidup bersifat best-effort. Banyak jalur operasional lama masih menggunakan audit best-effort untuk menjaga ketersediaan. Jaminan ini berbeda-beda dan tidak boleh dianggap sebagai kebijakan audit fail-closed yang berlaku universal.

Token, kata sandi, kunci SSH, perintah, dan transkrip terminal dikecualikan dari detail audit akun/terminal baru. Jejak basis data bukanlah arsip eksternal yang tahan manipulasi; deployment yang memerlukan properti tersebut membutuhkan sink audit yang dikontrol secara terpisah.

## Anti-pattern {#anti-patterns}

- **Pemeriksaan autentikasi di rute HTTP kustom yang lebih lemah daripada permukaan RPC.** Selalu panggil predikat akses yang sama (`assertAccess`, `requireRole`) dari kedua jalur.
- **Token di URL.** Akan muncul di log proxy, riwayat peramban, dan header referer. Selalu gunakan `Authorization: Bearer`.
- **Tidak ada `cnf.fp` pada operasi bernilai tinggi.** JWT 15 menit sudah memadai untuk API baca; untuk tindakan destruktif, utamakan token-binding agar rotasi langsung membatalkan validitasnya.
- **Melewati RLS untuk layanan "internal".** Pemanggil internal membawa AuthContext-nya sendiri; kueri aplikasi identitas sendiri pun mendapat manfaat dari RLS sebagai pertahanan berlapis.
- **API key tanpa scope.** API key tanpa scope adalah kredensial berkekuatan penuh yang terselubung. Selalu wajibkan daftar scope.
- **Satu key untuk semuanya.** Pisahkan key per integrasi agar rotasi / pencabutan bersifat granular.
- **Mencatat token ke log.** Bahkan di level debug, JWT di log memungkinkan siapa saja yang memiliki akses log untuk menyamar sebagai pengguna. Catat `kid` + `code` saat gagal, jangan pernah mencatat token lengkap.
- **`allowAnonymous: true` pada endpoint yang melakukan mutasi.** Bersikaplah eksplisit; penemuan otomatis read-only tidak masalah, tetapi apa pun yang menulis state harus mewajibkan autentikasi.

## Lihat juga {#see-also}

- [Daemon / Alur autentikasi](./daemon.md#auth-flow) — autentikasi daemon itu sendiri
- [Akses Console](./access.md) — manajemen akun dan izin efektif
- [Workspace SSH](./terminal.md) — terminal yang disematkan dan kepemilikan
- [Referensi layanan](./services-reference.md) — `OmnitronAuth`, `OmnitronAccess`, dan metode terminal
- [Praktik terbaik / Autentikasi bersama](./best-practices.md#shared-authentication-across-apps)
- [`titan-auth`](../titan/modules/auth.mdx) — referensi modul JWT
- [`titan-database`](../titan/modules/database.mdx) — plugin RLS

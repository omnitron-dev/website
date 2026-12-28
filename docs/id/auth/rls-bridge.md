---
sidebar_position: 4
id: "id/auth/rls-bridge"
slug: "/id/docs/auth/rls-bridge"
title: "Jembatan RLS"
description: "Proposal desain untuk meneruskan izin aplikasi ke dalam kebijakan row-level security PostgreSQL."
locale: "id"
canonicalId: "auth/rls-bridge"
canonicalSha256: "0cd833488be9f571"
---

# Jembatan RLS {#rls-bridge}

:::caution{title="Primitif bawaan vs arsitektur aplikasi"}
Primitif jembatan RLS tingkat rendah **sudah tersedia** di
`@omnitron-dev/titan/netron/auth` dan `@omnitron-dev/titan-database/rls`:
`mapAuthToRLSAuthContext`, `mapAuthToRLSContext`, `withAuthRLSContext`,
`withSystemRLSContext`, `getCurrentRLSAuthContext`, serta decorator guard
`@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`,
`@RequirePermission`, `@RequireAdmin`, `@RlsProtected`, dan `RlsGuardError`.
Wrapper aplikasi tingkat tinggi (`createRlsInvocationWrapper`, penegakan
`permVer` Redis, dan flusher `touchUserActivity`) yang ditunjukkan di bawah
adalah arsitektur referensi yang Anda susun di paket auth aplikasi Anda sendiri.
:::

Lapisan auth di atas menjaga **pemanggilan**. `@kysera/rls` menjaga
**baris data**. Keduanya menggunakan identitas yang sama — `AuthContext`
milik pengguna — yang dijembatani dari wrapper pemanggilan Netron ke dalam
cakupan AsyncLocalStorage RLS @kysera.

Halaman ini membahas wrapper, bentuk penulisan kebijakan, dan
penegakan versi izin per permintaan (`permVer`) yang berbagi
hot path wrapper tersebut.

## Wrapper bersama {#the-shared-wrapper}

Setiap backend dalam armada (misalnya `main`, `accounting`, `storage`,
`messaging`, `analytics`) menghubungkan `createRlsInvocationWrapper` yang SAMA
dari `@yourorg/auth-utils`. Wrapper ini melakukan **empat** hal pada setiap
RPC yang terautentikasi:

```ts
// packages/auth-utils/src/rls-invocation-wrapper.ts
export function createRlsInvocationWrapper(options) {
  return async (metadata, fn) => {
    const authCtx = metadata.get('authContext');
    if (!authCtx) return fn();                               // 1. anon → no RLS scope

    // 2. permVer check (stale-permissions defence)
    if (options.permVerRedis) {
      const tokenPv = authCtx.metadata?.pv ?? 0;
      const currentPv = parseInt(await options.permVerRedis.get(`perm-v:${authCtx.userId}`) ?? '0', 10);
      if (currentPv > tokenPv) {
        throw Object.assign(new Error('Permission version stale'), {
          code: 'PERMISSION_VERSION_STALE',
          statusCode: 401,
        });
      }
    }

    // 3. User-activity touch — debounced Redis marker that
    //    the flusher worker in `main` batches into
    //    `users.last_active_at`. Fire-and-forget; a Redis
    //    hiccup must never delay the request.
    if (options.activityRedis) {
      void touchUserActivity(options.activityRedis, authCtx.userId).catch(() => undefined);
    }

    // 4. RLS context propagation
    const rlsCtx = mapAuthToRLSContext(authCtx, { defaultTenantId: authCtx.metadata?.tenantId ?? 'default' });
    return rlsContext.runAsync(rlsCtx, fn);
  };
}
```

Di `bootstrap.ts`:

```ts
auth: {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper({
    permVerRedis: deferredPermVerRedis.ref,
    activityRedis: deferredPermVerRedis.activityRef,
  }),
}
```

Referensi `deferredPermVerRedis` diisi di `afterCreate` setelah Redis
dapat di-resolve dari kontainer DI; klien dasar yang sama berfungsi ganda
baik sebagai lookup permVer maupun sink activity-touch.

### Aktivitas pengguna {#user-activity}

Helper `touchUserActivity` melakukan operasi atomik
`SET omni:activity:dirty:{userId} <iso-now> NX EX 60` — paling banyak satu
penulisan Redis per pengguna setiap 60 detik, terlepas dari volume permintaan
di kelima backend. Sebuah `UserActivityFlusherService` khusus di `main`
berjalan pada interval 30 detik untuk melakukan SCAN pada namespace dirty,
memperbarui `users.last_active_at` secara batch dengan UPDATE FROM VALUES
yang dibatasi `GREATEST()` (monotonik dan idempoten), lalu melakukan UNLINK
pada kunci-kunci tersebut.

Keterlambatan kasus terburuk dari "pengguna melakukan sesuatu" hingga
"`users.last_active_at` bertambah" adalah `windowSeconds + flushIntervalMs` ≈ 90 detik.
Tidak ada lalu lintas RPC antar-backend baru — setiap backend menulis ke
namespace Redis bersama; hanya `main` yang membaca.

## Kebijakan RLS {#rls-policies}

Kebijakan adalah aturan allow/deny/filter per tabel yang berjalan di dalam
plugin SEBELUM setiap SELECT / INSERT / UPDATE / DELETE. Builder
`defineRLSSchema`, `allow`, `deny`, `filter` adalah API `@kysera/rls` yang
sebenarnya, diekspor ulang dari `@omnitron-dev/titan-database/rls`. Fungsi
kondisi menerima `PolicyEvaluationContext`: `ctx.auth` untuk identitas dan
`ctx.row` (baca/perbarui/hapus) atau `ctx.data` (buat) untuk rekaman yang
sedang dievaluasi:

```ts
// rls-schema.ts
import { defineRLSSchema, allow } from '@omnitron-dev/titan-database/rls';

export const platformRLSSchema = defineRLSSchema<Database>({
  users: {
    policies: [
      allow('read', () => true, { name: 'publicProfiles' }),
      allow('update', (ctx) => ctx.auth.userId === ctx.row?.id, { name: 'ownUpdate' }),
      allow('update', (ctx) => {
        const targetRole = (ctx.row?.platformRole as string) ?? 'user';
        return canModerateUserWithRole(ctx.auth.roles, targetRole);
      }, { name: 'tieredAdminUpdate' }),
    ],
    skipFor: ['system'],
    defaultDeny: false,
  },
  // …
});
```

`ctx.auth` (sebuah `RLSAuthContext`) membawa `userId`, `roles`,
`permissions`, `tenantId`, `attributes`, dan `isSystem` — jembatan
mengisinya dari `AuthContext` aplikasi sehingga lapisan DB melihat identitas
yang sama dengan yang diperiksa oleh gerbang sisi pemanggilan.

## Tingkat plugin STRICT vs PERMISSIVE {#strict-vs-permissive-plugin-tiers}

Satu instans plugin tunggal dengan `allowUnfilteredQueries: true`
secara historis menurunkan RLS menjadi sekadar petunjuk penasihat.
Skema dibagi menjadi dua tingkat melalui dua instans plugin:

```ts
// modules/rbac/rls-plugins.ts
const strict = rlsPlugin({
  schema: platformRLSSchema,
  bypassRoles: ['superadmin'],
  requireContext: true,         // fail closed on missing context
  allowUnfilteredQueries: false, // fail closed on missing filters
});

const permissive = rlsPlugin({
  schema: platformRLSSchema,
  bypassRoles: ['superadmin'],
  requireContext: false,         // anonymous reads OK
  allowUnfilteredQueries: true,
});

for (const t of STRICT_RLS_TABLES) registerTablePlugins(t, […existing, strict]);
for (const t of PERMISSIVE_RLS_TABLES) registerTablePlugins(t, […existing, permissive]);
```

| Tingkat     | Tabel                                                                      | Perilaku                                                                   |
|-------------|----------------------------------------------------------------------------|----------------------------------------------------------------------------|
| STRICT      | `audit_logs`, `platform_roles`, `users`, `user_sessions`, `organization_roles` | Kueri tanpa konteks auth → 0 baris / ditolak. Pintu keluar darurat `'system'`. |
| PERMISSIVE  | `posts`, `comments`, `organizations`, `employees`, `shops`, `products`, `orders`, `notifications`, `disputes` | Pembacaan publik anonim berfungsi. Kebijakan berlaku untuk pemanggil yang terautentikasi. |

skipFor `'system'` terpasang di setiap kebijakan sebagai jalur keluar
yang sah untuk migrasi, worker latar belakang, dan transaksi lapisan
layanan secara eksplisit.

## Penghitung permVer {#permver-counter}

Kunci Redis `perm-v:{userId}` dinaikkan oleh setiap jalur kode
yang mengubah set izin efektif pengguna:

```ts
authService.bumpPermissionVersion(userId)     // single bump (INCR + EXPIRE)
authService.bumpPermissionVersionMany(userIds) // batched pipeline
```

Lokasi kenaikan (produksi):

| Mutasi                                            | Pemanggil                                         |
|---------------------------------------------------|---------------------------------------------------|
| Perubahan peran platform (`adminUpdateRole`)      | `UsersService.adminUpdateRole`                    |
| Pemberian / pencabutan override platform per pengguna | `UserPermissionService.{grant,revoke,replaceAll}` |
| Pemberian / pencabutan override organisasi per karyawan | `EmployeePermissionService.{grant,revoke,replaceAll}` |
| Pemindahan paksa kepemilikan organisasi           | `OrganizationsService.forceTransferOwnership`     |

JWT membawa snapshot di klaim `pv`. Wrapper pemanggilan di setiap backend
memeriksa penghitung langsung pada setiap pemanggilan — ketidakcocokan ⇒
`PERMISSION_VERSION_STALE` (401) ⇒ pembaruan klien mencetak JWT baru dengan
set izin terkini.

## Fail-open Redis {#redis-fail-open}

Pemeriksaan permVer bersifat best-effort: gangguan Redis pada operasi GET akan
melakukan fail-open dengan tag log `auth.permver.fail_open`, mencerminkan
`auth.session.fail_open` (MED-2). Jalur pencabutan sesi di sisi DB tetap
menjadi kill switch yang otoritatif.

## Lihat juga {#see-also}

- [Override per pengguna](./overrides.md) — apa yang memicu kenaikan.
- [Jejak audit](./audit-trail.md) — setiap kenaikan dicatat dalam log audit
  bersamaan dengan mutasi yang memicunya.
- Dokumentasi upstream `@kysera/rls` — detail penulisan skema di luar
  jembatan di atas.

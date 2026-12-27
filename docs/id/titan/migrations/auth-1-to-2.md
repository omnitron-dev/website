---
sidebar_position: 50
id: "id/titan/migrations/auth-1-to-2"
slug: "/id/docs/titan/migrations/auth-1-to-2"
title: "Migrasi Auth v1 → v2"
description: "Proposal desain untuk memindahkan aplikasi ke model otorisasi yang direncanakan."
locale: "id"
canonicalId: "titan/migrations/auth-1-to-2"
canonicalSha256: "92fe5050cc5cb8e8"
---

# Migrasi: Auth v1 → v2 {#migration-auth-v1-v2}

:::caution{title="RFC Desain"}
Rencana migrasi ini menyertai stack otorisasi terencana yang didokumentasikan di [Autentikasi & Otorisasi](../../auth/index.md). Mesin izin terpadu, klaim `pv`, dan jembatan RLS merupakan bentuk target — bukan perubahan yang telah benar-benar dirilis pada build Omnitron saat ini. Perlakukan langkah-langkah di bawah ini sebagai kontrak peningkatan versi yang Anda berikan kepada tim platform yang mengadopsi stack tersebut.
:::

Permukaan Auth mendapatkan mesin izin terpadu, fasad dekorator, override per pengguna, propagasi `permVer` secara langsung, serta pengelompokan tingkat RLS yang lebih ketat. Bentuk JWT di tingkat wire bertambah satu klaim baru (`pv`); selebihnya kompatibel ke belakang atau dapat ditangani dengan codemod.

Halaman ini mencantumkan perubahan pada call-site untuk aplikasi yang sudah ada saat meningkatkan versi dari permukaan sebelum penyatuan.

## Ringkasan (TL;DR) {#tldr}

| Sebelum                                                         | Sesudah                                                                            |
|-----------------------------------------------------------------|------------------------------------------------------------------------------------|
| `@Public({auth:{roles:['admin','superadmin'], permissions:['admin.users.ban']}})` | `@RequirePlatformPermission('admin.users.ban', { roles: ['admin','superadmin'] })` |
| `@Public({auth:{permissions:['admin.users.list']}})`             | `@RequirePlatformPermission('admin.users.list')`                                   |
| Metode layanan `this.requirePermission(actor, orgId, 'shops.create')` | (secara bertahap) `@RequireOrgPermission('org.shops.create')` pada RPC; pertahankan guard lapisan layanan sebagai pertahanan berlapis |
| Frontend `user.platformRole === 'admin'`                          | `usePermission('admin.x.y')` / `<PermissionGuard permission="admin.x.y">`           |
| Frontend `<RoleGuard roles={['admin','superadmin']}>`            | `<PermissionGuard anyOf={['admin.users.list', 'admin.audit.view', …]}>`             |
| Inline `ADMIN_ROLES = ['admin','superadmin']` di tiga file      | `import { ADMIN_ROLES, isAdminRole } from 'src/auth/admin-roles'`                   |

## String izin {#permission-strings}

Key izin tidak berubah. Himpunannya BERTAMBAH (entri baru: `admin.users.permissions`, `admin.orgs.*`, `admin.security.impersonate`, serta seluruh registri `org.*`); key lama tetap berfungsi. Matcher kini konsisten di seluruh cakupan — wildcard (`admin.*`) dan pemberian izin awalan hierarkis (`admin.users` memberikan `admin.users.ban`) bekerja secara identik di tingkat platform maupun org.

## Fasad dekorator {#decorator-façades}

Dekorator `@RequirePlatformPermission` dan `@RequireOrgPermission` dikompilasi menjadi:

| Dekorator                                     | Implementasi Dasar                                           |
|-----------------------------------------------|--------------------------------------------------------------|
| `@RequirePlatformPermission(p)`               | `@Public({auth:{permissions:[p]}})`                          |
| `@RequirePlatformPermission(p, { roles })`    | `@Public({auth:{permissions:[p], roles}})`                   |
| `@RequireOrgPermission(p)`                    | `@Public({auth:{policies:[org-permission:p:default]}})`      |
| `@RequireOrgPermission(p, { argIndex, field })` | `@Public({auth:{policies:[org-permission:p:argIdx.field]}})` |
| `@RequireAnyOrgPermission([a, b])`            | `@Public({auth:{policies:[org-permission:any:a,b:default]}})` |
| `@RequirePlatformOrOrgPermission(plat, org)`  | Komposit OR (platform || org)                                |

Migrasinya bersifat mekanis. Codemod bawaan (di `scripts/migrate-auth-decorators.mjs`) menangani kedua bentuk tersebut — atau cukup cari dengan grep untuk `@Public({ auth: { ` dan tulis ulang secara manual; varian platform sejauh ini paling umum digunakan.

## Klaim JWT `permVer` {#permver-jwt-claim}

Token akses mendapatkan satu klaim baru:

```ts
{
  sub: '<userId>',
  roles: [...],
  permissions: [...],
  pv: 7,                  // ← NEW. Snapshot of user's permission-version counter at mint time.
  // ... existing claims
}
```

Verifikator yang **tidak** memeriksa `pv` tetap berfungsi; field tersebut diabaikan. Verifikator yang menggunakan `createRlsInvocationWrapper` dari `@yourorg/auth-utils` mendapatkan penegakan `pv` secara langsung setelah meneruskan klien `permVerRedis`.

Handler di sisi klien harus memperlakukan `PERMISSION_VERSION_STALE` (401) sama seperti `TOKEN_EXPIRED` — picu alur refresh, lalu coba ulang panggilan tersebut. Implementasi kanoniknya menambahkan tiga baris ke logika refresh-on-401 yang sudah ada di wrapper RPC Netron Anda.

## Override izin per pengguna {#per-user-permission-overrides}

Permukaan baru; aplikasi yang sudah ada tidak perlu melakukan migrasi — mengadopsi override sepenuhnya bersifat aditif. Bagian-bagian yang relevan:

- DB: `users.customPermissions: jsonb` (migrasi 045).
- Layanan: `UserPermissionService.{grant, revoke, replaceAll, list}`.
- RPC: `adminListUserPermissions` / `adminGrantUserPermission` / `adminRevokeUserPermission` / `adminSetUserPermissions` pada `UsersService`, yang dibatasi oleh `admin.users.permissions`.
- Bentuk cakupan org yang identik pada `employees.customPermissions` melalui `EmployeePermissionService`.

Lihat [Override per pengguna](../../auth/overrides.md) untuk penjelasan runtime-nya.

## Pemisahan plugin RLS {#rls-plugin-split}

`rlsPlugin({ allowUnfilteredQueries: true, requireContext: false })` tunggal sebelum perbaikan digantikan oleh dua instance plugin:

```ts
const strict = rlsPlugin({ schema, bypassRoles: ['superadmin'], requireContext: true,  allowUnfilteredQueries: false });
const permissive = rlsPlugin({ schema, bypassRoles: ['superadmin'], requireContext: false, allowUnfilteredQueries: true });

for (const t of STRICT_RLS_TABLES) registerTablePlugins(t, [...existing, strict]);
for (const t of PERMISSIVE_RLS_TABLES) registerTablePlugins(t, [...existing, permissive]);
```

Jika aplikasi Anda memiliki background worker atau skrip yang mengakses tabel STRICT (`audit_logs`, `platform_roles`, `users`, `user_sessions`, `organization_roles`) tanpa konteks terautentikasi, worker atau skrip tersebut HARUS masuk ke konteks peran `'system'` — bypass diam-diam sebelumnya melalui konteks yang tidak ada telah dihilangkan.

Lihat [Jembatan RLS](../../auth/rls-bridge.md) untuk kontrak jembatan dan mekanisme escape hatch `'system'`.

## Frontend {#frontend}

Gate presentasional terpecah menjadi dua primitif:

```tsx
// Capability-based (preferred for new surfaces)
<PermissionGuard permission="admin.users.ban">…</PermissionGuard>

// Any-of (for routes accessible to multiple roles via different perms)
<PermissionGuard anyOf={['admin.users.list', 'admin.audit.view']}>…</PermissionGuard>

// Role-set (kept for the rare legitimate role-set semantics)
<RoleGuard roles={['admin', 'superadmin']}>…</RoleGuard>
```

Gate bagian `/admin` merupakan migrasi yang paling berdampak — sebelumnya menggunakan himpunan peran `['admin','superadmin']` yang di-hardcode sehingga mengunci `moderator` dan `security`; kini `PermissionGuard` dengan any-of izin admin umum membuka bagian tersebut bagi setiap tingkat yang memiliki setidaknya satu kapabilitas admin.

## DTO — field aktor yang dihapus {#dtos--removed-actor-fields}

Setiap DTO RPC `admin*` telah menghapus field `adminId: string`. Hal yang sama berlaku untuk `viewerId` pada `getProfile` / `getProfileByUsername` / `getFollowers` / `getFollowing`. Server menurunkan aktor dari JWT yang telah diverifikasi melalui `actorId()` — tidak ada lagi cara bagi klien untuk mengklaim bertindak sebagai admin lain.

Jika klien Anda mengirimkan field-field tersebut, DTO baru akan menolaknya di batas zod; cukup hapus field tersebut dari panggilan.

## Pemeriksaan cepat {#quick-sanity-check}

Setelah meningkatkan versi, setiap backend harus:

1. Melakukan boot melalui omnitron tanpa error.
2. Mengembalikan `HTTP 200` pada `/health`.
3. Mencatat entri log pada panggilan terautentikasi PERTAMA yang tidak mencatat apa pun (jalur normal) ATAU `auth.session.fail_open` jika Redis tidak dapat dijangkau (tag telemetri MED-2).

Respons `PERMISSION_VERSION_STALE` (401) tepat saat peran berubah merupakan perilaku normal yang baru — alur refresh-token klien menanganinya secara transparan.

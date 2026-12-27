---
sidebar_position: 2
id: "id/auth/overrides"
slug: "/id/docs/auth/overrides"
title: "Penimpaan Per Pengguna"
description: "Proposal desain untuk memberikan atau menolak izin individual di samping bawaan peran."
locale: "id"
canonicalId: "auth/overrides"
canonicalSha256: "ec1dfd6e8b4ff9d0"
---

# Penimpaan Per Pengguna {#per-user-overrides}

:::caution{title="RFC Desain"}
Penimpaan izin per pengguna di atas bawaan peran merupakan bagian dari tumpukan otorisasi yang direncanakan. Saat ini Omnitron hanya menyimpan `(user, role)`; tabel penimpaan dan aturan penggabungan di bawah ini adalah desain target.
:::

**Set izin efektif** seorang pengguna adalah gabungan (union) dari:

1. Izin bawaan dari setiap peran yang dimilikinya, DAN
2. Semua **izin kustom** yang diberikan secara langsung kepadanya.

Lapisan penimpaan bersifat aditif sepenuhnya — penimpaan hanya dapat
MENAMBAH; untuk menghapus izin yang berasal dari peran, ubahlah peran
pengguna alih-alih menegasikan entri individual. Hal ini menjaga
jalur "resolve" tetap berupa satu penggabungan himpunan tanpa semantik
pengurangan yang tak terduga.

## Mengapa penimpaan diperlukan {#why-overrides-exist}

Tanpa penimpaan, satu-satunya cara untuk memberikan satu kapabilitas
tambahan kepada seorang moderator — misalnya `admin.security.alerts` —
adalah dengan mempromosikannya ke tingkat `security`, yang membawa
seluruh kumpulan `admin.security.*`. Penimpaan mengekspresikan maksud
yang lebih spesifik tanpa efek samping.

## Dua cakupan, bentuk yang identik {#two-scopes-identical-shape}

| Cakupan  | Kolom penyimpanan                           | Layanan                                  |
|----------|---------------------------------------------|------------------------------------------|
| Platform | `users.customPermissions: string[]`         | `UserPermissionService`                  |
| Org      | `employees.customPermissions: string[]`     | `EmployeePermissionService`              |

Setiap layanan mengekspos tiga operasi yang sama:

```ts
service.grant(targetId, permission, actorId)
service.revoke(targetId, permission, actorId)
service.replaceAll(targetId, permissions, actorId)
```

Setiap mutasi melakukan tiga hal secara atomik:

1. **Memvalidasi** kunci izin terhadap registri kanonis
   (`isValidPlatformPermission` / `isValidOrgPermission`). Kesalahan ketik ditolak.
2. **Menulis baris log audit** (`actorType: 'admin'`,
   `targetType: 'user'|'employee'`, `details: { permission }`).
3. **Menaikkan versi izin target** sehingga setiap token akses aktif
   yang dimilikinya menjadi kedaluwarsa pada permintaan berikutnya dan
   alur refresh menerbitkan ulang token dengan set yang diperbarui.

## Resolusi {#resolution}

`auth.service.signin` / `refresh` membaca set yang berasal dari peran
maupun penimpaan dan memasukkan gabungannya ke dalam JWT:

```ts
const rolePerms = await rbacService.resolvePermissions(user.platformRole);
const overrides = parseUserOverrides(user.customPermissions);
const effective = rbacService.resolveEffectivePermissions(
  user.platformRole,
  overrides,
  rolePerms,
);
const accessToken = await createAccessToken(user.id, user.platformRole, effective, …);
```

Bentuk yang sama berlaku dalam cakupan org melalui
`DynamicPolicyService.loadPermissions`.

## Propagasi langsung {#live-propagation}

Pemberian atau pencabutan izin memicu `AuthService.bumpPermissionVersion(userId)`
yang menaikkan penghitung `omni:perm-v:{userId}` di Redis.
Pada setiap panggilan terautentikasi, pembungkus pemanggilan
([jembatan RLS → penegakan permVer](./rls-bridge.md)) membandingkan
klaim `pv` pada JWT dengan penghitung langsung:

- Sama → permintaan dilanjutkan.
- Snapshot token lebih lama → `PERMISSION_VERSION_STALE` (401).
  Alur refresh-token klien menerbitkan JWT baru dengan set izin
  terbaru; permintaan asli diulang secara otomatis.
  Tanpa perlu masuk ulang.

Jendela propagasi dibatasi oleh satu perjalanan pulang-pergi RPC.

## Permukaan RPC admin {#admin-rpc-surface}

Endpoint di sisi platform berada di `UsersService` dan dibatasi oleh
`admin.users.permissions` (dideklarasikan sebagai `critical` di
registri — peran `admin` umum TIDAK mendapatkannya secara bawaan,
operator memberikannya secara eksplisit):

```
adminListUserPermissions({ userId }): { permissions: string[] }
adminGrantUserPermission({ userId, permission })
adminRevokeUserPermission({ userId, permission })
adminSetUserPermissions({ userId, permissions: string[] })
```

Endpoint di sisi org berada di `Organizations` dan menggunakan
izin `org.roles.assign` yang sama dengan yang digunakan oleh penetapan peran
(penimpaan per karyawan berada pada permukaan otoritas yang sama dengan
penetapan peran di dalam sebuah org):

```
grantEmployeePermission({ employeeId, permission })
revokeEmployeePermission({ employeeId, permission })
setEmployeePermissions({ employeeId, permissions: string[] })
```

## Lihat juga {#see-also}

- [Izin](./permissions.md) — registri, tata bahasa, pencocok.
- [Jembatan RLS](./rls-bridge.md) — penghitung permVer + pembungkus
  pemanggilan.
- [Jejak audit](./audit-trail.md) — apa yang ditulis oleh setiap mutasi.

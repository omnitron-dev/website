---
sidebar_position: 1
id: "id/auth/permissions"
slug: "/id/docs/auth/permissions"
title: "Izin"
description: "Periksa bagaimana pola izin dicocokkan di inti akses bersama dan di mana aplikasi harus memberlakukan hasilnya."
locale: "id"
canonicalId: "auth/permissions"
canonicalSha256: "1daaac829243e36b"
---

# Izin {#permissions}

Pencocokan izin diimplementasikan di [inti akses bersama](./access-policy.md).
`@Auth({ permissions })` milik Netron menggunakan pencocokan **eksplisit**. Kebijakan aplikasi
dapat memilih pencocokan **hierarkis**, yang merupakan bawaan dari `access/permissions`.
Contoh-contoh di halaman ini menjelaskan gerbang transport dan katalog aplikasi;
peran operator supervisor tetap menjadi kebijakan yang terpisah.

## Tata Bahasa {#grammar}

```
<scope>.<resource>[.<action>][.<sub>]
```

| Token       | Contoh                                    | Catatan                                       |
|-------------|-------------------------------------------|-----------------------------------------------|
| `scope`     | `admin`, `site`, `commerce`, `org`        | Domain tingkat atas                           |
| `resource`  | `users`, `shops`, `employees`             | Entitas di dalam cakupan                      |
| `action`    | `list`, `view`, `create`, `edit`, `delete`| Kata kerja pada sumber daya                   |
| `sub`       | `own`, `assigned`                         | Perincian opsional (mis. `posts.edit.own`)    |

Contoh kunci untuk registri milik aplikasi:

```
admin.users.list
admin.users.ban
admin.users.permissions
admin.orgs.recovery
site.posts.edit.own
org.shops.create
org.employees.invite
```

## Wildcard {#wildcards}

Memberikan wildcard mengotorisasi setiap kunci yang cocok dengan prefiks tersebut.

| Diberikan            | Mengotorisasi                                                       |
|----------------------|---------------------------------------------------------------------|
| `*`                  | Setiap izin di setiap cakupan (khusus untuk peran pemilik)          |
| `admin.*`            | Setiap kunci yang diawali dengan `admin.` (`admin.users.list`, `admin.users.ban`, …) |
| `admin.users.*`      | `admin.users.list`, `admin.users.ban`, …                             |

Akhiran `.*` adalah bentuk wildcard eksplisit (dan satu-satunya): entri yang
diberikan harus diakhiri dengan `.*` agar ekspansi prefiks berlaku. Prefiks
tanpa tanda bintang (`admin.users`) dalam **mode eksplisit** **hanya** mengotorisasi
kunci persis `admin.users` — ini tidak secara implisit memberikan kunci-kunci
di bawahnya. Tuliskan `.*` secara lengkap ketika Anda memaksudkan "semua yang ada
di bawah sini".

## Komposisi {#composition}

Sebuah metode yang mencantumkan dua izin di `@Auth({permissions})`
memerlukan *keduanya* secara bawaan:

```ts
@Auth({ permissions: ['admin.orders.view', 'admin.users.view'] })
```

Untuk semantik *salah satu* (*either-of*), daftarkan `BuiltInPolicies.requireAnyPermission`
pada `PolicyEngine` dan referensikan dengan nama yang dihasilkannya. Bidang
`policies` pada `@Auth` menerima **string nama** kebijakan (atau ekspresi
`{ all } / { any }` / `and|or|not` dari nama-nama tersebut), tidak pernah
berupa objek kebijakan inline:

```ts
// bootstrap
policyEngine.registerPolicy(
  BuiltInPolicies.requireAnyPermission(['admin.orders.view', 'admin.users.view']),
);

// service — the factory names itself `permission:any:admin.orders.view,admin.users.view`
@Auth({ policies: ['permission:any:admin.orders.view,admin.users.view'] })
```

Lihat [kondisi ABAC](./abac-conditions.md) untuk komposisi yang lebih kaya
(and / or / not, waktu dalam sehari, gerbang MFA).

## Pencocok {#matcher}

`permissionMatches(granted, required)` mengembalikan nilai true ketika:

1. `granted === '*'` (wildcard penuh)
2. `granted === required` (kecocokan persis)
3. `granted` diakhiri dengan `.*` dan `required` diawali dengan prefiks tersebut
   (mis. `admin.users.*` mencakup `admin.users.ban`)

```ts
permissionMatches('admin.*', 'admin.users.ban')          // true
permissionMatches('admin.users.*', 'admin.users.ban')    // true
permissionMatches('admin.users', 'admin.users.ban')      // false (no trailing .*)
permissionMatches('admin.users.list', 'admin.users.ban') // false
permissionMatches('admin.*', 'site.posts.create')        // false
```

Pencocok ini berada di
[`@omnitron-dev/titan/netron/auth`](../titan/netron/authentication.md)
(`netron/auth/utils.ts`). `hasPermission(grantedPermissions, required)`
menerapkannya di seluruh himpunan yang diberikan (true ketika ada entri yang diberikan
mencakup `required`). `@Auth({ permissions })` memerlukan **semua**
izin yang tercantum, masing-masing diselesaikan melalui pencocok ini.

## Cakupan {#scopes}

:::caution{title="Pola milik aplikasi"}
`@omnitron-dev/access` dan `@omnitron-dev/titan` menyediakan pencocok izin
(`permissionMatches`, `hasPermission`, `isValidPermissionKey`) serta gerbang
`@Auth({ permissions, policies })` milik Netron. Dekorator khusus cakupan
(`@RequirePlatformPermission`, `@RequireOrgPermission`), tabel peran, dan
konstanta katalog (`PLATFORM_PERMISSIONS`) adalah **pola lapisan aplikasi**
yang Anda definisikan di atas primitif tersebut — bukan ekspor bawaan paket.
:::

Tata letak multi-tenant yang umum mendefinisikan dua cakupan aplikasi yang berbagi
pencocok, bentuk registri, dan mekanisme penimpaan yang sama, hanya berbeda pada
tempat setiap pemberian izin disimpan:

| Cakupan     | Penyimpanan aplikasi yang umum                      | Contoh dekorator kustom          |
|-------------|-----------------------------------------------------|----------------------------------|
| `platform`  | `users.platformRole` + `users.customPermissions`    | `@RequirePlatformPermission(p)`  |
| `org`       | `employees.roleIds[]` + `employees.customPermissions` | `@RequireOrgPermission(p)`     |

Saat Anda mengimplementasikan dekorator cakupan organisasi di aplikasi Anda, buat agar menerima
`OrgIdResolver` sehingga satu kunci izin dibatasi cakupannya ke sebuah organisasi yang diekstrak
dari argumen pemanggilan:

```ts
// Example application-defined decorators (not built-in exports):
@RequireOrgPermission('org.shops.create')                          // default: args[0].organizationId
@RequireOrgPermission('org.shops.update', { argIndex: 0, field: 'orgId' })
@RequireOrgPermission('org.disputes.respond', (args) => args[0].dispute.organizationId)
```

## Validasi {#validation}

Validasi setiap kunci izin yang direferensikan dalam mutasi peran aplikasi
terhadap katalog aplikasi Anda menggunakan `isValidPermissionKey` dari
`@omnitron-dev/access/permissions`:

```ts
import { isValidPermissionKey } from '@omnitron-dev/access/permissions';

isValidPermissionKey('admin.users.ban', APP_PERMISSIONS) // true
isValidPermissionKey('admin.users.*',   APP_PERMISSIONS) // true (wildcard, at least one key under it)
isValidPermissionKey('admin.users.lban', APP_PERMISSIONS) // false — typo refused
```

Tolak seluruh mutasi pembuatan peran atau pembaruan peran di layanan aplikasi Anda
jika ditemukan kunci yang tidak dikenal — katalog adalah sumber kebenaran sehingga kesalahan ketik
tidak pernah masuk ke penyimpanan persisten.

## Lihat juga {#see-also}

- [Penimpaan per pengguna](./overrides.md) — pemberian izin tambahan pada
  satu pengguna tanpa menaikkan perannya.
- [Kondisi ABAC](./abac-conditions.md) — gerbang non-izin
  (rentang waktu, MFA, IP).
- [Model mental](./mental-model.md) — bagaimana lapisan-lapisan saling tersusun.

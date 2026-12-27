---
sidebar_position: 1
id: "id/auth/permissions"
slug: "/id/docs/auth/permissions"
title: "Izin"
description: "Periksa cara pencocokan pola izin di inti akses bersama dan di mana aplikasi harus memberlakukan hasilnya."
locale: "id"
canonicalId: "auth/permissions"
canonicalSha256: "371150379e38a1c6"
---

# Izin {#permissions}

Pencocokan izin diimplementasikan di [inti akses bersama](./access-policy.md).
`@Auth({ permissions })` milik Netron menggunakan pencocokan **eksplisit**. Kebijakan aplikasi
dapat memilih pencocokan **hierarkis**, yang merupakan bawaan dari `access/permissions`.
Contoh-contoh di halaman ini menjelaskan gerbang transport dan katalog aplikasi;
peran operator supervisor tetap menjadi kebijakan terpisah.

## Tata Bahasa {#grammar}

```
<scope>.<resource>[.<action>][.<sub>]
```

| Token       | Contoh                                    | Catatan                                       |
|-------------|-------------------------------------------|-----------------------------------------------|
| `scope`     | `admin`, `site`, `commerce`, `org`        | Domain tingkat atas                           |
| `resource`  | `users`, `shops`, `employees`             | Entitas di dalam cakupan                      |
| `action`    | `list`, `view`, `create`, `edit`, `delete`| Kata kerja pada sumber daya                   |
| `sub`       | `own`, `assigned`                         | Penyempurnaan opsional (mis. `posts.edit.own`)|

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

Pemberian wildcard mengotorisasi setiap kunci yang cocok dengan awalan tersebut.

| Diberikan            | Mengotorisasi                                                       |
|----------------------|---------------------------------------------------------------------|
| `*`                  | Setiap izin di setiap cakupan (khusus untuk peran pemilik)          |
| `admin.*`            | Setiap kunci yang diawali dengan `admin.` (`admin.users.list`, `admin.users.ban`, …) |
| `admin.users.*`      | `admin.users.list`, `admin.users.ban`, …                             |

Akhiran `.*` adalah bentuk wildcard eksplisit (dan satu-satunya):
entri yang diberikan harus diakhiri dengan `.*` agar ekspansi awalan berlaku.
Awalan polos tanpa tanda bintang (`admin.users`) dalam **mode eksplisit** **hanya** mengotorisasi
kunci persis `admin.users` — itu tidak secara implisit memberikan
kunci-kunci di bawahnya. Tuliskan `.*` secara lengkap saat Anda memaksudkan "semua yang ada di bawah
sini".

## Komposisi {#composition}

Metode yang mencantumkan dua izin di dalam `@Auth({permissions})`
secara bawaan memerlukan *keduanya*:

```ts
@Auth({ permissions: ['admin.orders.view', 'admin.users.view'] })
```

Untuk semantik *salah satu dari* (*either-of*), daftarkan `BuiltInPolicies.requireAnyPermission`
pada `PolicyEngine` dan referensikan menggunakan nama yang dihasilkannya. Bidang
`policies` pada `@Auth` menerima **string nama** kebijakan (atau
ekspresi `{ all } / { any }` / `and|or|not` dari nama-nama tersebut), tidak pernah
objek kebijakan sebaris (*inline*):

```ts
// bootstrap
policyEngine.registerPolicy(
  BuiltInPolicies.requireAnyPermission(['admin.orders.view', 'admin.users.view']),
);

// service — the factory names itself `permission:any:admin.orders.view,admin.users.view`
@Auth({ policies: ['permission:any:admin.orders.view,admin.users.view'] })
```

Lihat [kondisi ABAC](./abac-conditions.md) untuk komposisi
yang lebih kaya (and / or / not, waktu dalam sehari, gerbang MFA).

## Pencocok {#matcher}

`permissionMatches(granted, required)` mengembalikan nilai true jika:

1. `granted === '*'` (wildcard penuh)
2. `granted === required` (kecocokan persis)
3. `granted` diakhiri dengan `.*` dan `required` diawali dengan awalan tersebut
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
menerapkannya ke seluruh set izin yang diberikan (bernilai true jika ada entri yang diberikan
mencakup `required`). `@Auth({ permissions })` memerlukan **semua**
izin yang tercantum, yang masing-masing diselesaikan melalui pencocok ini.

## Cakupan {#scopes}

Dua cakupan tersedia secara langsung (*out of the box*); keduanya berbagi pencocok,
bentuk registri, dan mekanisme penimpaan yang sama — perbedaannya hanya pada
tempat pemberian izin disimpan.

| Cakupan     | Penyimpanan                                    | Dekorator                         |
|-------------|------------------------------------------------|-----------------------------------|
| `platform`  | `users.platformRole` + `users.customPermissions` | `@RequirePlatformPermission(p)`   |
| `org`       | `employees.roleIds[]` + `employees.customPermissions` | `@RequireOrgPermission(p)`        |

Dekorator cakupan org menerima `OrgIdResolver` sehingga satu
izin berlaku untuk organisasi tertentu yang diekstrak dari
argumen pemanggilan:

```ts
@RequireOrgPermission('org.shops.create')                          // default: args[0].organizationId
@RequireOrgPermission('org.shops.update', { argIndex: 0, field: 'orgId' })
@RequireOrgPermission('org.disputes.respond', (args) => args[0].dispute.organizationId)
```

## Validasi {#validation}

Setiap kunci izin yang direferensikan dalam definisi peran
divalidasi terhadap registri pada saat penulisan:

```ts
isValidPermissionKey('admin.users.ban', PLATFORM_PERMISSIONS) // true
isValidPermissionKey('admin.users.*',   PLATFORM_PERMISSIONS) // true (wildcard, at least one key under it)
isValidPermissionKey('admin.users.lban', PLATFORM_PERMISSIONS) // false — typo refused
```

`createRole` / `updateRole` menolak seluruh mutasi jika terdapat
kunci yang tidak dikenal — registri adalah sumber kebenaran dan salah ketik
tidak akan pernah mencapai lapisan persistensi.

## Lihat juga {#see-also}

- [Penimpaan per pengguna](./overrides.md) — pemberian tambahan pada
  satu pengguna tanpa menaikkan perannya.
- [Kondisi ABAC](./abac-conditions.md) — gerbang non-izin
  (rentang waktu, MFA, IP).
- [Model mental](./mental-model.md) — cara lapisan-lapisan tersusun.

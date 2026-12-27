---
id: "id/auth/access-policy"
slug: "/id/docs/auth/access-policy"
title: "Kebijakan akses bersama"
description: "Peran dan izin yang ringkas dan portabel untuk digunakan bersama oleh penerbit, server, dan antarmuka."
locale: "id"
canonicalId: "auth/access-policy"
canonicalSha256: "0fe572dc00beb837"
---

# Kebijakan akses bersama {#shared-access-policy}

`@omnitron-dev/access` adalah inti kebijakan yang telah diimplementasikan tanpa dependensi. Paket ini berjalan di browser, server, dan worker. Gunakan kosakata peran dan katalog izin Anda sendiri, atau impor preset platform opsional. Autentikasi, persistensi, kepemilikan sumber daya, dan infrastruktur tetap menjadi pilihan terpisah.

Panduan ini mengikuti ruang kerja sumber saat ini. Untuk rilis registri yang menyertakan paket ini, pasang seperti biasa:

```bash
pnpm add @omnitron-dev/access
```

Sebelum rilis tersebut tersedia, bangun dan kemas paket dari ruang kerja framework, lalu tambahkan arsip hasilnya ke aplikasi Anda dan commit lockfile-nya:

```bash
pnpm --filter @omnitron-dev/access build
pnpm --filter @omnitron-dev/access pack --pack-destination /tmp/access-package
# In the consuming application:
mkdir -p vendor
cp /tmp/access-package/omnitron-dev-access-0.3.1.tgz vendor/
pnpm add ./vendor/omnitron-dev-access-0.3.1.tgz
```

Untuk checkout yang dapat direproduksi, salin arsip tersebut ke direktori `vendor/` aplikasi dan gunakan dependensi relatif `file:vendor/...tgz`. Ruang kerja framework dan versi registri yang terpasang dapat berbeda; verifikasi `exports` pada paket yang terpasang sebelum mengadopsi entry point baru.

## Pilih persis apa yang Anda butuhkan {#choose-exactly-what-you-need}

| Entry point | Cakupan |
| --- | --- |
| `@omnitron-dev/access` | Factory peran dan primitif izin |
| `@omnitron-dev/access/roles` | `createRoleHierarchy`, `RoleDefinition`, `RoleHierarchy` |
| `@omnitron-dev/access/permissions` | Pencocokan, pemeriksaan terkompilasi, helper katalog, dan tipe |
| `@omnitron-dev/access/platform` | Preset opsional `user` → `superadmin` |
| `@omnitron-dev/titan-auth/access` | Fasad kompatibilitas untuk inti dan preset platform |

Paket ini menyediakan ESM dan deklarasi dengan `sideEffects: false`. Paket ini tidak mengimpor modul bawaan Node, pustaka JWT, kontainer Titan, React, maupun klien jaringan. Baik impor spesifik maupun impor bernama dari root sama-sama mendukung tree shaking. Mengimpor helper izin tidak membentuk hierarki platform.

## Definisikan kebijakan peran {#define-a-role-policy}

```ts
import { createRoleHierarchy } from '@omnitron-dev/access/roles';

export const rolePolicy = createRoleHierarchy({
  reader: { level: 0 },
  author: { level: 10, inherits: ['reader'] },
  reviewer: { level: 20, inherits: ['reader'] },
  editor: { level: 30, inherits: ['author', 'reviewer'] },
  owner: { level: 40, inherits: ['editor'], assignable: false },
});

rolePolicy.expandRoles('reviewer'); // ['reader', 'reviewer']
rolePolicy.canSeeRole(['editor'], 'editor'); // true: visible peers
rolePolicy.canModerateRole(['editor'], 'editor'); // false: strictly higher rank required
rolePolicy.assignableRolesFor(['owner'], ['reader', 'editor', 'owner']);
// ['reader', 'editor']; nonassignable roles stay out of selection lists
```

Peringkat dan pewarisan menjawab pertanyaan yang berbeda. `level` mengurutkan visibilitas, moderasi, dan penugasan. `inherits` menambahkan kapabilitas secara eksplisit. Seorang reviewer memiliki peringkat lebih tinggi daripada author, tetapi tidak mewarisi hak kepenulisan. Peran riset dan pelanggan dengan peringkat setara dapat tetap independen. Pewarisan harus bersifat asiklik; induk yang tidak dikenal, peringkat tidak valid, dan definisi kosong akan gagal saat konstruksi.

Definisi disalin dan ekspansi dihitung di awal. Array yang dikembalikan tidak dapat mengubah kebijakan. Aplikasi yang independen dapat menggunakan kembali nama peran tanpa konfigurasi global atau state bersama.

| Operasi | Kontrak |
| --- | --- |
| `rolePriority(role)` | Peringkat yang dikenal; `-1` untuk tidak dikenal, null, atau undefined |
| `effectiveLevel(roles)` | Peringkat tertinggi yang dikenali; `-1` jika tidak ada |
| `canSeeRole(actorRoles, targetRole)` | Target yang dikenal berada pada atau di bawah peringkat aktor |
| `canModerateRole(actorRoles, targetRole)` | Target yang dikenal mutlak di bawah peringkat aktor |
| `visibleRolesFor(actorRoles, candidates)` | Menyaring kandidat berdasarkan visibilitas |
| `assignableRolesFor(actorRoles, candidates, currentRole?)` | Kandidat yang dikenal dan dapat ditugaskan dalam batas peringkat; mengecualikan peran saat ini yang diberikan |
| `expandRoles(role)` / `expandRoleSet(roles)` | Ekspansi pewarisan yang stabil dan terdeduplikasi |
| `priorities` | Lookup beku tanpa prototipe untuk adaptor seperti pembuatan SQL |

Peran yang tidak dikenal tidak pernah menjadi target visibilitas, moderasi, atau penugasan. Ekspansi mempertahankan klaim yang tidak dikenal untuk aplikasi dengan peran independen; mempertahankan sebuah string tidak berarti menetapkan otoritasnya. Autentikasi principal sebelum memanggil kebijakan dan validasi izin yang tersimpan terhadap katalog Anda.

## Bagikan katalog izin {#share-a-permission-catalog}

```ts
import {
  definePermission, isValidPermissionKey, createPermissionChecker, resolvePermissions,
} from '@omnitron-dev/access/permissions';

export const catalog = [
  definePermission('workspace.documents.read', 'workspace', 'documents', 'content',
    'Read documents', 'Read documents in the current workspace'),
  definePermission('workspace.documents.edit', 'workspace', 'documents', 'content',
    'Edit documents', 'Change documents in the current workspace', 'high'),
];

isValidPermissionKey('workspace.documents.*', catalog); // true
const allows = createPermissionChecker(['workspace.documents.*'], 'explicit');
allows('workspace.documents.edit'); // true
resolvePermissions(['workspace.documents.*'], catalog, 'explicit');
// ['workspace.documents.read', 'workspace.documents.edit']
```

`PermissionDefinition<Scope>` mempertahankan kosakata cakupan milik aplikasi. `domain`, `category`, `label`, `description`, dan `risk` mendukung antarmuka administratif; semuanya tidak mengubah pencocokan. Batasi katalog ke cakupan yang relevan sebelum memvalidasi izin baru. `*` diterima oleh validator, jadi terapkan pembatasan siapa yang boleh mendelegasikannya secara terpisah.

## Pilih semantik pencocokan secara eksplisit {#select-matching-semantics-explicitly}

| Izin diberikan → diperlukan | `explicit` | `hierarchical` (default) |
| --- | --- | --- |
| `documents.read` → `documents.read` | true | true |
| `documents` → `documents.read` | false | true |
| `documents.*` → `documents.read` | true | true |
| `documents.*` → `documents` | false | false |
| `documents.*` → `documents.` | true, kompatibilitas transport | false |
| `document` → `documents.read` | false | false |
| `research` → `research:read` | false | false |
| `*` → kunci apa pun | true | true |

Titik mendefinisikan hierarki; titik dua adalah karakter literal. Tidak ada bahasa glob umum atau regex. Hanya `*` penuh dan akhiran `.*` yang memiliki makna wildcard. Utamakan kunci konkret yang tervalidasi dan tidak kosong di dalam katalog aplikasi.

`permissionGrants` membandingkan satu izin. `hasPermission` memindai daftar untuk satu kunci yang diperlukan. `createPermissionChecker` mengambil snapshot izin sekali, menggunakan lookup Set persis, dan memeriksa batas titik pada kunci yang diperlukan. Dengan demikian, pemeriksaan berulang tidak memindai setiap izin. Bangun ulang checker setelah mengubah principal atau izin; jangan menyimpan checker global lintas permintaan.

`hasAllPermissions` dan `hasAnyPermission` dikompilasi sekali per pemanggilan. Persyaratan kosong memenuhi all-of dan gagal pada any-of. `resolvePermissions` mengembalikan kunci efektif yang dikenali sesuai urutan katalog. `expandWildcards` adalah helper kompatibilitas: ia mengekspansi wildcard tetapi mempertahankan izin konkret secara verbatim, termasuk yang tidak terdaftar.

## Susun autentikasi dan penegakan kebijakan {#compose-authentication-and-enforcement}

- Dengan sesi opaque, muat akun dan izin dari adaptor sesi Anda, lalu evaluasi kebijakan murni. JWT dan Titan Auth tidak diperlukan.
- Dengan [preset shared-session](../titan/modules/shared-session.md), teruskan `roleExpander: rolePolicy.expandRoleSet`. Gunakan definisi yang sama saat penerbitan dan verifikasi token. Simpan penerbit, namespace sesi, dan kebijakan pencabutan di dalam adaptor autentikasi.
- Dengan gerbang `@Auth` Netron, pencocokan izin tetap **eksplisit**. Helper yang sudah ada kini mendelegasikan ke inti ini tanpa mengubah kontrak transport tersebut.
- Di dalam UI, gunakan katalog dan pencocok yang sama untuk menentukan tindakan mana yang ditampilkan. Setiap mutasi tetap memerlukan keputusan server terhadap otoritas saat ini.

Sebelum menetapkan peran, periksa bahwa aktor boleh memoderasi peran target saat ini, validasi peran yang diminta terhadap pilihan yang diizinkan, serta terapkan aturan pengeditan diri dan tenant. Pilihan pada dropdown saja bukanlah gerbang akses. Untuk penyaringan SQL, tolak peringkat target yang tidak dikenal sebelum membandingkan level: `-1 <= 3` saja akan secara keliru mengekspos peran yang tidak dikenal. Saat lookup kebijakan gagal, tolak akses; daftar pengecualian yang kosong adalah izin tanpa batas.

Identitas layanan terpisah dari peringkat peran manusia. Klaim bernama `service_role` tidak dengan sendirinya mengautentikasi mesin atau melewati kebijakan sumber daya. Hanya batas autentikasi tepercaya yang dapat menetapkan identitas tersebut.

## Preset platform opsional dan migrasi {#optional-platform-preset-and-migration}

Preset ini mengekspor `PLATFORM_ROLES`, `PlatformRole`, `ROLE_PRIORITY`, `rolePriority`, `effectiveLevel`, `canSeeUserWithRole`, `canModerateUserWithRole`, `visibleRolesFor`, `assignableRolesFor`, `expandRoles`, dan `expandRoleSet`.

Peringkatnya adalah `user: 0`, `moderator: 1`, `security: 2`, `admin: 3`, `superadmin: 4`. Security hanya mewarisi user; admin menggabungkan moderasi dan keamanan. Klaim `boss` yang sudah dipensiunkan diekspansi menjadi `user` demi kompatibilitas, tetapi tidak memiliki peringkat independen maupun kemampuan untuk ditugaskan. Klaim yang tidak dikenal diteruskan melalui ekspansi tanpa menjadi peran platform yang dapat ditugaskan.

Impor `titan-auth/access` yang sudah ada tetap didukung. Kebijakan UI/server bersama yang baru sebaiknya mengimpor `access/permissions` serta `access/roles` atau `access/platform` secara langsung. Pengetatan yang signifikan adalah bahwa peran target yang tidak dikenal akan ditolak. Peran platform yang valid dan pola izin yang sudah ada mempertahankan perilakunya. Pastikan mode eksplisit Netron dan mode hierarkis aplikasi tetap disengaja saat bermigrasi.

## Verifikasi dan anggaran build {#verification-and-build-budget}

Jalankan `pnpm --filter @omnitron-dev/access test` dan `pnpm --filter @omnitron-dev/access check:bundle` di ruang kerja sumber. Pemeriksaan bundel mengompilasi ESM browser, menolak modul runtime eksternal dan preset peran yang tidak diinginkan, serta menerapkan anggaran 8 KiB ter-minify per entri yang diuji. Dengan esbuild 0.28.2, fixture permission-checker berukuran 328 byte ter-minify / 242 byte gzip; fixture role-factory berukuran 1.651 / 797 byte. Ini adalah fixture terisolasi, bukan ukuran bundel aplikasi atau pengukuran latensi.

Rangkaian uji regresi mencakup hierarki independen, siklus, nama berbentuk prototipe, peran yang tidak dikenal, snapshot yang tidak dapat diubah, serta kesesuaian menyeluruh antara pencocokan terkompilasi dan pencocokan izin tunggal pada kedua mode. Pengujian konsumen juga harus mencakup kepemilikan tenant, pencabutan token/sesi, dan penegakan di tingkat basis data.

---
id: "id/auth/access-policy"
slug: "/id/docs/auth/access-policy"
title: "Kebijakan akses bersama"
description: "Peran dan izin yang ringkas serta portabel untuk digunakan bersama oleh penerbit, server, dan antarmuka."
locale: "id"
canonicalId: "auth/access-policy"
canonicalSha256: "b823d8583659c913"
---

# Kebijakan akses bersama {#shared-access-policy}

`@omnitron-dev/access` adalah inti kebijakan yang telah diimplementasikan dan bebas dependensi. Pustaka ini berjalan di peramban, server, dan worker. Gunakan kosakata peran dan katalog izin Anda sendiri, atau impor preset platform opsional. Autentikasi, persistensi, kepemilikan sumber daya, dan infrastruktur tetap menjadi pilihan terpisah.

Pasang paket ini dari [registri paket Omnitron](../getting-started/package-registry.md):

```bash
pnpm add @omnitron-dev/access
```

## Pilih tepat sesuai kebutuhan Anda {#choose-exactly-what-you-need}

| Titik masuk | Mencakup |
| --- | --- |
| `@omnitron-dev/access` | Factory peran dan primitif izin |
| `@omnitron-dev/access/roles` | `createRoleHierarchy`, `RoleDefinition`, `RoleHierarchy` |
| `@omnitron-dev/access/permissions` | Pencocokan, pemeriksaan terkompilasi, helper katalog, dan tipe |
| `@omnitron-dev/access/platform` | Preset opsional `user` → `superadmin` |
| `@omnitron-dev/access/session-policy` | `evaluateSessionPolicy`, `SessionPolicy`, `SessionFacts`, `SessionPolicyDecision` |
| `@omnitron-dev/titan-auth/access` | Fasad kompatibilitas untuk inti dan preset platform |

Paket ini mengirimkan ESM dan deklarasi dengan `sideEffects: false`. Paket ini tidak mengimpor modul bawaan Node, pustaka JWT, kontainer Titan, React, maupun klien jaringan. Impor spesifik (*narrow imports*) dan impor bernama (*named import*) dari root keduanya mendukung *tree shaking*. Mengimpor helper izin tidak akan membangun hierarki platform.

## Tentukan kebijakan peran {#define-a-role-policy}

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

Peringkat dan pewarisan menjawab pertanyaan yang berbeda. `level` mengatur visibilitas, moderasi, dan penugasan. `inherits` menambahkan kapabilitas secara eksplisit. Seorang peninjau (*reviewer*) memiliki peringkat yang lebih tinggi daripada penulis (*author*), tetapi tidak mewarisi hak kepenulisan. Peran riset dan pelanggan dengan peringkat yang setara dapat tetap independen. Pewarisan harus bersifat asiklik; induk yang tidak dikenal, peringkat yang tidak valid, dan definisi kosong akan gagal saat konstruksi.

Definisi disalin dan ekspansi dihitung terlebih dahulu (*precomputed*). Array yang dikembalikan tidak dapat memutasi kebijakan. Aplikasi yang independen dapat menggunakan kembali nama peran tanpa konfigurasi global atau state bersama.

| Operasi | Kontrak |
| --- | --- |
| `rolePriority(role)` | Peringkat yang dikenal; `-1` untuk peran yang tidak dikenal, null, atau undefined |
| `effectiveLevel(roles)` | Peringkat tertinggi yang dikenali; `-1` jika tidak ada |
| `canSeeRole(actorRoles, targetRole)` | Target yang dikenal pada atau di bawah peringkat aktor |
| `canModerateRole(actorRoles, targetRole)` | Target yang dikenal secara ketat di bawah peringkat aktor |
| `visibleRolesFor(actorRoles, candidates)` | Menyaring kandidat menggunakan visibilitas |
| `assignableRolesFor(actorRoles, candidates, currentRole?)` | Kandidat yang dikenal dan dapat ditugaskan dalam batas peringkat; mengecualikan peran saat ini yang diberikan |
| `expandRoles(role)` / `expandRoleSet(roles)` | Ekspansi pewarisan yang stabil dan terdeduplikasi |
| `priorities` | Pencarian yang dibekukan dan bebas prototipe untuk adaptor seperti pembuatan SQL |

Peran yang tidak dikenal tidak pernah menjadi target visibilitas, moderasi, atau penugasan. Ekspansi mempertahankan klaim yang tidak dikenal untuk aplikasi dengan peran independen; mempertahankan sebuah string tidak menetapkan otoritasnya. Autentikasi prinsipal sebelum memanggil kebijakan dan validasi pemberian hak (*grant*) yang tersimpan terhadap katalog Anda.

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

`PermissionDefinition<Scope>` mempertahankan kosakata cakupan (*scope*) aplikasi. `domain`, `category`, `label`, `description`, dan `risk` mendukung antarmuka administratif; properti-properti tersebut tidak mengubah pencocokan. Batasi katalog ke cakupan yang relevan sebelum memvalidasi pemberian hak baru. `*` diterima oleh validator, sehingga terapkan secara terpisah siapa yang boleh mendelegasikannya.

## Pilih semantik pencocokan secara eksplisit {#select-matching-semantics-explicitly}

| Grant → diperlukan | `explicit` | `hierarchical` (default) |
| --- | --- | --- |
| `documents.read` → `documents.read` | true | true |
| `documents` → `documents.read` | false | true |
| `documents.*` → `documents.read` | true | true |
| `documents.*` → `documents` | false | false |
| `documents.*` → `documents.` | true, kompatibilitas transport | false |
| `document` → `documents.read` | false | false |
| `research` → `research:read` | false | false |
| `*` → kunci apa pun | true | true |

Titik menentukan hierarki; titik dua adalah karakter literal. Tidak ada bahasa glob atau regex umum. Hanya `*` penuh dan akhiran `.*` yang memiliki makna wildcard. Utamakan kunci konkret yang tervalidasi dan tidak kosong di dalam katalog aplikasi.

`permissionGrants` membandingkan satu grant. `hasPermission` memindai daftar untuk satu kunci yang diperlukan. `createPermissionChecker` mengambil cuplikan (*snapshot*) grant satu kali, menggunakan pencarian Set persis, dan memeriksa batas titik dari kunci yang diperlukan. Oleh karena itu, pemeriksaan berulang tidak memindai setiap grant. Bangun ulang pemeriksa setelah mengubah prinsipal atau grant; jangan menyimpan pemeriksa global lintas permintaan (*request*).

`hasAllPermissions` dan `hasAnyPermission` mengompilasi satu kali per pemanggilan. Persyaratan kosong memenuhi all-of dan gagal pada any-of. `resolvePermissions` mengembalikan kunci efektif yang dikenali sesuai urutan katalog. `expandWildcards` adalah helper kompatibilitas: fungsi ini memperluas wildcard tetapi mempertahankan grant konkret secara verbatim, termasuk yang tidak terdaftar.

## Susun autentikasi dan penegakan kebijakan {#compose-authentication-and-enforcement}

- Dengan sesi buram (*opaque sessions*), muat akun dan grant dari adaptor sesi Anda, lalu evaluasi kebijakan murni. JWT dan Titan Auth tidak diperlukan.
- Dengan [preset shared-session](../titan/modules/shared-session.md), teruskan `roleExpander: rolePolicy.expandRoleSet`. Gunakan definisi yang sama selama penerbitan dan verifikasi token. Simpan penerbit (*issuer*), namespace sesi, dan kebijakan pencabutan (*revocation*) di adaptor autentikasi.
- Dengan gerbang `@Auth` milik Netron, pencocokan izin tetap **eksplisit**. Helper yang ada sekarang mendelegasikan ke inti ini tanpa mengubah kontrak transport tersebut.
- Di UI, gunakan katalog dan pencocok (*matcher*) yang sama untuk menentukan tindakan mana yang ditampilkan. Setiap mutasi tetap memerlukan keputusan server terhadap otoritas saat ini.

Sebelum menugaskan peran, periksa bahwa aktor boleh memoderasi peran target saat ini, validasi peran yang diminta terhadap pilihan yang diizinkan, serta tegakkan aturan penyuntingan mandiri (*self-edit*) dan tenant. Pilihan pada dropdown saja bukanlah gerbang akses. Untuk penyaringan SQL, tolak peringkat target yang tidak dikenal sebelum membandingkan level: `-1 <= 3` saja akan secara keliru mengekspos peran yang tidak dikenal. Saat pencarian kebijakan gagal, tolak akses; daftar pengecualian yang kosong adalah pemberian hak tanpa batas.

Identitas layanan terpisah dari peringkat peran manusia. Klaim bernama `service_role` tidak dengan sendirinya mengautentikasi mesin atau melewati kebijakan sumber daya. Hanya batas autentikasi tepercaya yang dapat menetapkan identitas tersebut.

## Evaluasi batasan kebijakan sesi {#evaluate-session-policy}

Gunakan `@omnitron-dev/access/session-policy` untuk menegakkan batasan yang independen terhadap transport dan penyimpanan pada sesi yang sudah terautentikasi:

```typescript
import {
  evaluateSessionPolicy,
  type SessionPolicy,
  type SessionFacts,
} from '@omnitron-dev/access/session-policy';

const policy: SessionPolicy = {
  requireMfa: true,
  maxSessionDuration: 480, // absolute age in minutes; token refresh does not reset it
  timeWindows: [
    { days: [1, 2, 3, 4, 5], startHour: 8, endHour: 20, timezone: 'UTC' },
  ],
};

const facts: SessionFacts = {
  hasMfa: true,
  createdAt: Date.now() - 60_000,
};

const decision = evaluateSessionPolicy(policy, facts);
// { allowed: true } or { allowed: false, reason: 'invalid_policy' | 'mfa_required' | 'session_expired' | 'outside_time_window' }
```

`evaluateSessionPolicy` bersifat *fail closed* pada kunci yang tidak dikenal, durasi yang tidak valid, jendela waktu yang salah format (hingga 64 jendela, nama zona waktu IANA yang valid), atau stempel waktu `createdAt` di masa depan (diperiksa setiap kali `maxSessionDuration` disetel). Jendela lintas malam (`startHour > endHour`) berlangsung dari `startHour` pada setiap hari yang tercantum hingga `endHour` pada hari berikutnya dalam zona waktu jendela tersebut. Meneruskan `null` secara eksplisit mengizinkan sesi tanpa batasan tambahan.

## Preset platform opsional dan migrasi {#optional-platform-preset-and-migration}

Preset ini mengekspor `PLATFORM_ROLES`, `PlatformRole`, `ROLE_PRIORITY`, `rolePriority`, `effectiveLevel`, `canSeeUserWithRole`, `canModerateUserWithRole`, `visibleRolesFor`, `assignableRolesFor`, `expandRoles`, dan `expandRoleSet`.

Peringkatnya adalah `user: 0`, `moderator: 1`, `security: 2`, `admin: 3`, `superadmin: 4`. Security hanya mewarisi user; admin menggabungkan moderasi dan security. Klaim `boss` yang sudah dipensiunkan diekspansikan ke `user` demi kompatibilitas, tetapi tidak memiliki peringkat independen atau kelayakan penugasan. Klaim yang tidak dikenal lolos melalui ekspansi tanpa menjadi peran platform yang dapat ditugaskan.

Impor `titan-auth/access` yang sudah ada tetap didukung. Kebijakan UI/server bersama yang baru sebaiknya mengimpor `access/permissions` dan `access/roles` atau `access/platform` secara langsung. Pengetatan yang paling berarti adalah bahwa peran target yang tidak dikenal akan ditolak. Peran platform yang valid dan pola izin yang ada tetap mempertahankan perilakunya. Pastikan mode eksplisit Netron dan mode hierarkis aplikasi tetap disengaja saat bermigrasi.

## Verifikasi dan anggaran build {#verification-and-build-budget}

Jalankan `pnpm --filter @omnitron-dev/access test` dan `pnpm --filter @omnitron-dev/access check:bundle` di workspace sumber. Pemeriksaan bundel mengompilasi ESM peramban, menolak modul runtime eksternal dan preset peran yang tidak diinginkan, serta menegakkan anggaran 8 KiB ter-minifikasi per entri yang diuji. Dengan esbuild 0.28.2, fixture permission-checker berukuran 328 byte ter-minifikasi / 242 byte gzip; fixture role-factory berukuran 1.651 / 797 byte. Ini adalah fixture terisolasi, bukan ukuran bundel aplikasi atau pengukuran latensi.

Rangkaian regresi mencakup hierarki independen, siklus, nama berbentuk prototipe, peran yang tidak dikenal, cuplikan imutabel, serta kesesuaian menyeluruh antara pencocokan terkompilasi dan single-grant pada kedua mode. Pengujian konsumen juga harus mencakup kepemilikan tenant, pencabutan token/sesi, dan penegakan di basis data.

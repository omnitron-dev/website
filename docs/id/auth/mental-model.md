---
sidebar_position: 6
id: "id/auth/mental-model"
slug: "/id/docs/auth/mental-model"
title: "Model Mental"
description: "Lacak keputusan akses aplikasi yang diusulkan dari aktor yang terautentikasi hingga izin dan sumber daya."
locale: "id"
canonicalId: "auth/mental-model"
canonicalSha256: "50b7a311ca757997"
---

# Model Mental {#mental-model}

:::caution{title="RFC Desain"}
Halaman ini menjelaskan model otorisasi target. Omnitron saat ini baru menyediakan permukaan autentikasi dasar; pelapisan peran/izin/kondisi/RLS yang ditunjukkan di bawah ini merupakan referensi desain.
:::

```mermaid
flowchart TB
  Token["Verified JWT: sub, roles, permissions, pv, sid, cnf.fp"]
  Counter[("Permission version in Redis")]
  Invocation["Netron invocation wrapper"]
  Context["Admitted AuthContext"]
  Token --> Invocation
  Counter -->|Check permission version| Invocation
  Invocation -->|Admit request| Context
  Context --> Gate["Authorization gate"]
  Context --> RLS["Kysera row-level policies"]
  Context --> Policy["Organization policy"]
  Context --> Service["Service permission checks"]
  Gate --> Audit["Privileged-action audit"]
  RLS --> Audit
  Policy --> Audit
  Service --> Audit
```

Empat lapisan. Semuanya berbagi **satu** identitas (`AuthContext` yang diselesaikan dari JWT), **satu** pencocok izin (`permissionMatches` / `hasPermission` di `netron/auth/utils.ts`), **satu** penghitung (`perm-v:{userId}`), dan **satu** penampung audit (`audit_logs`).

## Lapisan 1 — Peran {#layer-1--roles}

Pengguna memiliki satu atau beberapa peran. Setiap peran menentukan sekumpulan izin default. Peran bersifat garis besar — kurang dari sepuluh di tingkat platform dan hanya beberapa per organisasi. Predikat tingkat (`canModerateUserWithRole`) berada di `@yourorg/auth-utils/role-hierarchy` dan merupakan satu-satunya konsumen angka prioritas peran; gerbang yang memedulikan kapabilitas spesifik memeriksa **izin**, bukan peran.

## Lapisan 2 — Izin {#layer-2--permissions}

String dalam registri kanonis, dicocokkan oleh `permissionMatches`, dan disematkan ke dalam JWT saat pencetakan. Wildcard `.*` diperluas ke kumpulan kunci di bawah prefiksnya (prefiks polos tanpa tanda bintang *bukan* pemberian hak hierarkis — ini hanya mencocokkan kunci persis). Pencocok ini adalah **sumber kebenaran tunggal** untuk "apakah kumpulan yang diberikan ini mengotorisasi izin yang dibutuhkan?" — digunakan tanpa perubahan di cakupan platform maupun organisasi, pada dekorator `@Auth` di server, pada ctx kebijakan @kysera/rls, serta pada `<PermissionGuard>` / `usePermission()` di frontend.

## Lapisan 3 — Kondisi ABAC {#layer-3--abac-conditions}

Ketika peran + izin saja tidak cukup, `PolicyDefinition` melampirkan pengujian atribut: jendela waktu, MFA step-up terbaru, IP permintaan, feature flag, batas laju. Factory bawaan mencakup bentuk-bentuk umum; kebijakan kustom berupa objek biasa yang didaftarkan pada `PolicyEngine`. Komposisi dilakukan melalui `{and|or|not}`.

## Lapisan 4 — RLS {#layer-4--rls}

Kebijakan @kysera/rls dijalankan pada setiap kueri DB dan menggunakan `AuthContext` yang SAMA seperti yang dilihat oleh gerbang di sisi aplikasi. Tingkat STRICT (`audit_logs`, `platform_roles`, `users`, `user_sessions`, `organization_roles`) gagal secara tertutup jika konteks autentikasi tidak ada — SQL mentah tanpa konteks tidak dapat bocor. Tabel lain berjalan permisif untuk pembacaan anonim.

## Propagasi langsung {#live-propagation}

Setiap mutasi pada kumpulan izin efektif pengguna menaikkan nilai `perm-v:{userId}`. Pembungkus pemanggilan membandingkan snapshot `pv` milik JWT dengan penghitung langsung pada setiap panggilan; ketidakcocokan ⇒ alur refresh-token ⇒ JWT baru dengan kumpulan izin yang diperbarui. Jendela propagasi dibatasi oleh satu perjalanan bolak-balik RPC — tanpa perlu masuk ulang.

## Mengapa satu model mental? {#why-one-mental-model}

Sebelum penyatuan:

- Pencocok cakupan platform (`shared/permissions.ts`) hanya menerima wildcard `.*`.
- Pencocok cakupan organisasi (`dynamic-policy.service.ts`) menelusuri wildcard segmen DAN menghormati pemberian hak prefiks hierarkis.
- Dua registri (`shared/permissions.ts` + JSON peran organisasi) bisa saling bertentangan.
- Tiga salinan frontend dari `ADMIN_ROLES = ['admin','superadmin']` mengalami pergeseran.
- `audit_logs` memiliki kebijakan RLS pass-through.
- Rute `/admin` dijaga dengan himpunan peran yang ditulis manual dan secara diam-diam mengecualikan tingkat moderator dan keamanan.

Masing-masing dari hal tersebut adalah bug nyata. Arsitektur di atas menutup celah tersebut dengan membuat semua lapisan berbagi substrat — hanya ada satu tempat untuk diperiksa ketika sesuatu melakukan otorisasi (atau gagal melakukannya) secara tidak terduga.

## Lihat juga {#see-also}

- [Izin](./permissions.md) — tata bahasa, pencocok, registri.
- [Penimpaan per pengguna](./overrides.md) — pemberian hak aditif dan propagasi langsung.
- [Kondisi ABAC](./abac-conditions.md) — gerbang non-izin.
- [Jembatan RLS](./rls-bridge.md) — penegakan lapisan DB + penyambungan permVer.
- [Jejak audit](./audit-trail.md) — lapisan akuntabilitas.

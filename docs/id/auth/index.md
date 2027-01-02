---
sidebar_position: 0
id: "id/auth/index"
slug: "/id/docs/auth"
title: "Autentikasi & Otorisasi"
description: "Temukan API akses dan token yang telah diimplementasikan, lalu pelajari model otorisasi aplikasi yang diusulkan."
locale: "id"
canonicalId: "auth/index"
canonicalSha256: "b4ee3486931112a4"
---

# Autentikasi & Otorisasi {#authentication-authorisation}

:::info{title="Status implementasi"}
[Kebijakan akses bersama](./access-policy.md), adaptor JWT/sesi Titan, dan gerbang otorisasi Netron telah diimplementasikan. Halaman yang secara eksplisit ditandai sebagai Design RFC menjelaskan arsitektur aplikasi tambahan. Daemon Omnitron saat ini menyertakan penerbitan JWT, siklus hidup sesi, serta peran `admin`, `operator`, dan `viewer` (lihat `OmnitronAuth` di [services-reference](../omnitron/services-reference.md#omnitronauth--authrpc-servicets)). Halaman-halaman ini menjelaskan desain otorisasi aplikasi yang lebih luas. Lihat [autentikasi operator](../omnitron/auth-rbac.md) untuk pemeriksaan peran daemon yang telah diimplementasikan.
:::

Permukaan autentikasi Titan/Omnitron terbagi menjadi empat lapisan. Setiap
lapisan dapat disusun secara independen; halaman berikutnya yang perlu Anda baca
sebaiknya dipilih berdasarkan apa yang ingin Anda lakukan.

| Jika Anda ingin…                                               | Mulai di sini                             |
|----------------------------------------------------------------|-------------------------------------------|
| Berbagi peran dan izin antara server dan UI                    | [Kebijakan akses bersama](./access-policy.md) |
| Memverifikasi JWT dan me-resolve pengguna                    | [Primitif JWT `@titan-auth`](../titan/modules/auth.mdx) (ditambah `./preset/shared-session`, `./preset/session-authority` — `SessionAuthorityService` yang dibatasi pada `service_role` + `sessions.resolve` — `./preset/service-token` untuk token `ServiceTokenPolicy` S2S terlingkup, dan `./owner-recovery` untuk pemulihan kode offline/passkey) |
| Membatasi metode RPC berdasarkan peran / izin / kebijakan    | [Dekorator `@Auth` & PolicyEngine](../titan/netron/authentication.md) |
| Menyusun string izin (tata bahasa, wildcard, hierarki)       | [Izin](./permissions.md)                  |
| Memberikan izin kepada satu pengguna di atas perannya        | [Override per pengguna](./overrides.md)   |
| Menerapkan kondisi berbasis atribut (rentang waktu, MFA, IP) | [Kondisi ABAC](./abac-conditions.md)      |
| Memproyeksikan konteks auth ke kebijakan `@kysera/rls`        | [Jembatan RLS](./rls-bridge.md)           |
| Merekam setiap keputusan otorisasi untuk audit               | [Jejak audit](./audit-trail.md)           |
| Mengirimkan token ke klien — cookie atau bearer, dan CSRF    | [Penerbitan & transport token](./token-issuance.md) |
| Memahami bagaimana keempat lapisan saling terhubung          | [Model mental](./mental-model.md)         |
| Bermigrasi dari `@RequireRole(...)` ke string izin           | [Migrasi: auth v1 → v2](../titan/migrations/auth-1-to-2.md) |

## Urutan bacaan untuk integrator pertama kali {#reading-order-for-first-time-integrators}

1. **[Model mental](./mental-model.md)** — satu halaman, satu diagram,
   bagaimana peran / izin / kondisi / RLS digabungkan.
2. **[Izin](./permissions.md)** — tata bahasa, wildcard,
   pemberian prefiks hierarkis. Baca sekali, jadikan referensi selamanya.
3. **[`@titan-auth`](../titan/modules/auth.mdx)** — siapkan
   verifikator JWT dan dekorator `@Auth`.
4. **[Kondisi ABAC](./abac-conditions.md)** saat Anda membutuhkan
   gerbang di luar peran/izin (waktu dalam sehari, peningkatan MFA,
   IP permintaan, feature flag).
5. **[Jembatan RLS](./rls-bridge.md)** saat gerbang Anda juga perlu
   diterapkan pada lapisan basis data.
6. **[Jejak audit](./audit-trail.md)** saat Anda perlu membuktikan,
   setelah kejadian, bahwa suatu keputusan dibuat sebagaimana mestinya.

Setiap halaman menautkan kembali ke contoh yang dapat dijalankan di
[`recipes/api-service`](../titan/recipes/api-service.md) dan
[`recipes/multi-tenant-saas`](../titan/recipes/multi-tenant-saas.md).

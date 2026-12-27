---
sidebar_position: 0
id: "id/auth/index"
slug: "/id/docs/auth"
title: "Autentikasi & Otorisasi"
description: "Temukan API akses dan token yang sudah diimplementasikan, lalu pelajari model otorisasi aplikasi yang diusulkan."
locale: "id"
canonicalId: "auth/index"
canonicalSha256: "f7eadce22db5bbb7"
---

# Autentikasi & Otorisasi {#authentication-authorisation}

:::info{title="Status implementasi"}
[Kebijakan akses bersama](./access-policy.md), adaptor JWT/sesi Titan, dan gerbang otorisasi Netron sudah diimplementasikan. Halaman yang secara eksplisit ditandai sebagai Design RFC menjelaskan arsitektur aplikasi tambahan. Daemon Omnitron saat ini menyertakan penerbitan JWT, siklus hidup sesi, serta peran `admin`, `operator`, dan `viewer` (lihat `OmnitronAuth` di [referensi layanan](../omnitron/services-reference.md#omnitronauth--authrpc-servicets)). Halaman-halaman ini menjelaskan desain otorisasi aplikasi yang lebih luas. Lihat [autentikasi operator](../omnitron/auth-rbac.md) untuk pemeriksaan peran daemon yang sudah diimplementasikan.
:::

Permukaan autentikasi Titan/Omnitron dibagi menjadi empat lapisan. Setiap
lapisan dapat dikomposisikan secara independen; halaman berikutnya yang
Anda baca sebaiknya dipilih berdasarkan apa yang ingin Anda lakukan.

| Jika Anda ingin…                                               | Mulai di sini                             |
|----------------------------------------------------------------|-------------------------------------------|
| Berbagi peran dan izin antara server dan UI                    | [Kebijakan akses bersama](./access-policy.md) |
| Memverifikasi JWT dan me-resolve pengguna                      | [Primitif JWT `@titan-auth`](../titan/modules/auth.mdx) |
| Membatasi metode RPC berdasarkan peran / izin / kebijakan      | [Dekorator `@Auth` & PolicyEngine](../titan/netron/authentication.md) |
| Menyusun string izin (tata bahasa, wildcard, hierarki)         | [Izin](./permissions.md)                  |
| Memberikan izin kepada satu pengguna di atas perannya          | [Override per pengguna](./overrides.md)   |
| Menerapkan kondisi berbasis atribut (rentang waktu, MFA, IP)   | [Kondisi ABAC](./abac-conditions.md)      |
| Memproyeksikan konteks autentikasi ke kebijakan `@kysera/rls`   | [Jembatan RLS](./rls-bridge.md)           |
| Mencatat setiap keputusan otorisasi untuk audit                | [Jejak audit](./audit-trail.md)           |
| Mengirim token ke klien — cookie atau bearer, serta CSRF       | [Penerbitan token & transport](./token-issuance.md) |
| Memahami bagaimana keempat lapisan saling terhubung            | [Model mental](./mental-model.md)         |
| Bermigrasi dari `@RequireRole(...)` ke string izin             | [Migrasi: auth v1 → v2](../titan/migrations/auth-1-to-2.md) |

## Urutan bacaan untuk integrator pertama kali {#reading-order-for-first-time-integrators}

1. **[Model mental](./mental-model.md)** — satu halaman, satu diagram,
   bagaimana peran / izin / kondisi / RLS digabungkan.
2. **[Izin](./permissions.md)** — tata bahasa, wildcard,
   pemberian awalan hierarkis. Baca sekali, jadikan referensi selamanya.
3. **[`@titan-auth`](../titan/modules/auth.mdx)** — siapkan
   pemverifikasi JWT dan dekorator `@Auth`.
4. **[Kondisi ABAC](./abac-conditions.md)** saat Anda membutuhkan
   gerbang di luar peran/izin (waktu dalam sehari, step-up MFA,
   IP permintaan, feature flag).
5. **[Jembatan RLS](./rls-bridge.md)** saat gerbang Anda juga perlu
   diterapkan pada lapisan basis data.
6. **[Jejak audit](./audit-trail.md)** saat Anda perlu membuktikan,
   di kemudian hari, bahwa suatu keputusan dibuat sebagaimana mestinya.

Setiap halaman tertaut kembali ke contoh yang dapat dijalankan di
[`recipes/api-service`](../titan/recipes/api-service.md) dan
[`recipes/multi-tenant-saas`](../titan/recipes/multi-tenant-saas.md).

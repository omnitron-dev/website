---
id: "id/reference/compatibility"
slug: "/id/docs/reference/compatibility"
title: "Kompatibilitas dan status"
description: "Persyaratan runtime, batasan paket, pembuatan versi, serta perbedaan antara API yang sudah diimplementasikan dan proposal desain."
locale: "id"
canonicalId: "reference/compatibility"
canonicalSha256: "e9b7107871f25403"
---

# Kompatibilitas dan status {#compatibility-and-status}

[Indeks API](./api-index.mdx) mencatat snapshot Git dari ekspor publik. Periksa commit yang ditampilkan di sana terhadap build yang Anda gunakan. Untuk pemasangan dari registri, lihat deklarasi yang disertakan dan tag untuk versi paket Anda yang tepat. [Catatan rilis](../community/changelog.md) menautkan ke fitur yang telah dirilis beserta panduannya.

| Permukaan | Persyaratan atau batasan |
| --- | --- |
| Titan | Node.js 22 atau yang lebih baru (Bun `>=1.2.0` opsional), ESM |
| Lumen, `titan-lumen`, `netron-react` dan `testing` | Node.js 22.12 atau yang lebih baru (`>=22.12.0`) |
| CLI dan daemon Omnitron | Node.js 22.14+ pada 22.x, 23.6+ pada 23.x, atau 24+ ([persyaratan pemasangan](../getting-started/installation.md#prerequisites)) |
| Workspace sumber | pnpm 12.31.0; gunakan versi pada field `packageManager` di root |
| Aplikasi TypeScript | Decorator lama dan metadata decorator; lihat [panduan cepat](../getting-started/quickstart.md) |
| RPC Peramban | `netron-browser`; HTTP dan WebSocket, independen dari framework UI |
| Integrasi React | `netron-react` dan Prism; lihat `peerDependencies` masing-masing untuk dependensi React dan UI |
| Runtime lainnya | [Pengujian lintas-runtime](../testing/cross-runtime.md) mencakup paket terpilih; pengujian tersebut tidak menetapkan dukungan daemon pada Bun atau Deno |
| IPC Daemon | Soket Unix; validasi sistem operasi dan target deployment Anda sebelum mengadopsi daemon |
| Penyediaan infrastruktur | Docker untuk infrastruktur berbasis kontainer; [bare-metal](../deployment/bare-metal.md) memiliki persyaratan terpisah |
| Situs dokumentasi | Konsumen Lumen terpisah dengan manifes dan versi TypeScript tersendiri; gunakan bridge SDK kanonik untuk kode sumber yang belum dipublikasikan dan lock registri untuk paket yang sudah dirilis |

## API terimplementasi versus desain {#implemented-api-versus-design}

[Agent Studio](../omnitron/studio.md#team-room) dan [Event flows](../omnitron/flows.md) mencakup alur kerja yang tersedia sejak 0.4.15 (rilis saat ini: `0.4.45`). Halaman yang ditandai **Design proposal** atau **Design RFC** menjelaskan jaminan tambahan atau perilaku tingkat aplikasi. [Bagian otorisasi](../auth/index.md) mencakup desain semacam itu; bagian tersebut bukanlah sakelar yang memasang sistem izin yang lengkap.

Daemon mendefinisikan peran operator `admin`, `operator`, dan `viewer`. Akses diperiksa terhadap daftar peran eksplisit masing-masing metode. Kredensial control-plane menggunakan identitas layanan terpisah. Lihat [Auth & RBAC](../omnitron/auth-rbac.md) untuk batasan-batasannya; aplikasi mendefinisikan peran pengguna akhirnya sendiri.

## Pembuatan versi {#versioning}

Omnitron masih berstatus pra-1.0. Rilis minor dapat mengubah kontrak publik. Sebelum melakukan peningkatan versi:

1. Baca [changelog](../community/changelog.md) dan panduan migrasi yang relevan.
2. Lakukan commit pada lockfile paket dan bangun dari grafik dependensi tersebut secara persis.
3. Kompilasi server dan klien terhadap kontrak yang dituju.
4. Uji panggilan RPC nyata, autentikasi, dan prosedur pemulihan Anda.
5. Simpan artefak aplikasi sebelumnya dan rencana pemulihan basis data.

Tipe bersama mendeteksi kode yang tidak kompatibel saat kompilasi. Hal tersebut tidak dapat mencegah klien lama yang sudah terpasang memanggil server yang lebih baru. Rencanakan kompatibilitas mundur atau peluncuran terkoordinasi untuk kasus tersebut.

## Melaporkan masalah kompatibilitas {#reporting-a-compatibility-problem}

Sertakan versi paket, versi Node.js, sistem operasi, transport, konfigurasi kompiler, dan reproduksi minimal dalam sebuah [issue](https://github.com/omnitron-dev/omni/issues).

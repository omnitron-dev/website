---
id: "id/reference/compatibility"
slug: "/id/docs/reference/compatibility"
title: "Kompatibilitas dan status"
description: "Persyaratan runtime, batasan paket, pembuatan versi, serta perbedaan antara API yang sudah diimplementasikan dan proposal desain."
locale: "id"
canonicalId: "reference/compatibility"
canonicalSha256: "21a21fd8dce5147d"
---

# Kompatibilitas dan status {#compatibility-and-status}

[Indeks API](./api-index.mdx) mencatat snapshot Git dari ekspor publik. Periksa commit yang ditampilkan di sana terhadap build yang Anda gunakan. Untuk pemasangan dari registri, rujuk deklarasi yang disertakan dan tag untuk versi paket persis Anda. [Catatan rilis](../community/changelog.md) menautkan fitur yang telah dirilis beserta panduannya.

| Area | Persyaratan atau batasan |
| --- | --- |
| Titan | Node.js 22 atau lebih baru, ESM |
| Omnitron CLI dan daemon | Node.js 22.14+ pada 22.x, 23.6+ pada 23.x, atau 24+ ([persyaratan instalasi](../getting-started/installation.md#prerequisites)) |
| Ruang kerja sumber | pnpm 12.16.1; gunakan versi pada field `packageManager` di root |
| Aplikasi TypeScript | Decorator lama (legacy decorators) dan metadata decorator; lihat [panduan cepat](../getting-started/quickstart.md) |
| RPC Browser | `netron-browser`; HTTP dan WebSocket, independen dari framework UI |
| Integrasi React | `netron-react` dan Prism; periksa `peerDependencies` masing-masing untuk dependensi React dan UI |
| Runtime lainnya | [Pengujian lintas-runtime](../testing/cross-runtime.md) mencakup paket terpilih; pengujian tersebut tidak menjamin dukungan daemon pada Bun atau Deno |
| IPC Daemon | Soket Unix; validasi sistem operasi dan target deployment Anda sebelum mengadopsi daemon |
| Penyediaan infrastruktur | Docker untuk infrastruktur berbasis kontainer; [bare-metal](../deployment/bare-metal.md) memiliki persyaratan terpisah |
| Situs dokumentasi | Konsumen Lumen terpisah dengan manifes dan versi TypeScript sendiri; gunakan jembatan SDK kanonis untuk sumber yang belum diterbitkan dan lock registri untuk paket yang sudah dirilis |

## API terimplementasi vs. desain {#implemented-api-versus-design}

[Agent Studio](../omnitron/studio.md#team-room) dan [Event flows](../omnitron/flows.md) menyertakan alur kerja yang dapat Anda gunakan di versi 0.4.15. Halaman yang ditandai **Design proposal** atau **Design RFC** menjelaskan jaminan tambahan atau perilaku di tingkat aplikasi. Bagian
[otorisasi](../auth/index.md) mencakup desain semacam itu; bagian tersebut bukanlah
sakelar yang langsung memasang sistem izin yang lengkap.

Daemon mendefinisikan peran operator `admin`, `operator`, dan `viewer`. Akses
diperiksa terhadap daftar peran eksplisit milik setiap metode. Kredensial control-plane
menggunakan identitas layanan terpisah. Lihat [Auth & RBAC](../omnitron/auth-rbac.md)
untuk batasannya; aplikasi mendefinisikan sendiri peran pengguna akhirnya.

## Pembuatan versi {#versioning}

Omnitron masih berada pada versi pra-1.0. Rilis minor dapat mengubah kontrak publik.
Sebelum melakukan peningkatan versi:

1. Baca [catatan perubahan](../community/changelog.md) dan panduan migrasi yang relevan.
2. Commit berkas kunci paket (lockfile) dan lakukan build dari grafik dependensi yang persis sama.
3. Kompilasi server dan klien terhadap kontrak yang dituju.
4. Uji pemanggilan RPC nyata, autentikasi, dan prosedur pemulihan Anda.
5. Simpan artefak aplikasi sebelumnya dan rencana pemulihan basis data.

Tipe bersama menangkap kode yang tidak kompatibel saat kompilasi. Hal tersebut tidak dapat
mencegah klien lama yang sudah ter-deploy memanggil server yang lebih baru.
Rencanakan kompatibilitas mundur atau peluncuran terkoordinasi untuk kasus tersebut.

## Melaporkan masalah kompatibilitas {#reporting-a-compatibility-problem}

Sertakan versi paket, versi Node.js, sistem operasi, transport,
konfigurasi kompiler, dan reproduksi kecil di dalam sebuah
[issue](https://github.com/omnitron-dev/omni/issues).

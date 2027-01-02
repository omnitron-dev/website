---
id: "id/reference/compatibility"
slug: "/id/docs/reference/compatibility"
title: "Kompatibilitas dan status"
description: "Persyaratan runtime, batasan paket, pembuatan versi, serta perbedaan antara API yang sudah diimplementasikan dan proposal rancangan."
locale: "id"
canonicalId: "reference/compatibility"
canonicalSha256: "e6d620041b21f9e9"
---

# Kompatibilitas dan status {#compatibility-and-status}

[Indeks API](./api-index.mdx) mencatat snapshot Git dari ekspor publik. Periksa commit yang tercantum di sana terhadap build yang Anda gunakan. Untuk instalasi dari registry, rujuk deklarasi yang disertakan dan tag untuk versi paket Anda yang tepat. [Catatan rilis](../community/changelog.md) menautkan ke fitur yang sudah dirilis beserta panduannya.

| Area | Persyaratan atau batasan |
| --- | --- |
| Titan | Node.js 22 atau lebih baru (Bun `>=1.2.0` opsional), ESM |
| Lumen, `titan-lumen`, `netron-react`, dan `testing` | Node.js 22.12 atau lebih baru (`>=22.12.0`) |
| Omnitron CLI dan daemon | Node.js 22.14+ pada 22.x, 23.6+ pada 23.x, atau 24+ ([persyaratan instalasi](../getting-started/installation.md#prerequisites)) |
| Jurnal tugas penyimpanan (`openStorageJournal`) | Host POSIX dan Node.js `node:sqlite` dengan `enableDefensive` serta `StatementSync.prototype.iterate` (baseline teruji: Node.js 24.13.0) |
| Workspace sumber | pnpm 12.31.0; gunakan versi pada field `packageManager` di root |
| Aplikasi TypeScript | Decorator lama dan metadata decorator; lihat [panduan mulai cepat](../getting-started/quickstart.md) |
| RPC Browser | `netron-browser`; HTTP dan WebSocket, independen terhadap framework UI |
| Integrasi React | `netron-react` dan Prism; periksa `peerDependencies` masing-masing untuk dependensi React dan UI |
| Runtime lainnya | [Pengujian lintas runtime](../testing/cross-runtime.md) mencakup paket tertentu; pengujian ini tidak menjamin dukungan daemon pada Bun atau Deno |
| IPC Daemon | Soket Unix; validasi sistem operasi dan target deployment Anda sebelum mengadopsi daemon |
| Penyediaan infrastruktur | Docker untuk infrastruktur berbasis kontainer; [bare-metal](../deployment/bare-metal.md) memiliki persyaratan terpisah |
| Situs dokumentasi | Konsumen Lumen terpisah dengan manifes dan versi TypeScript tersendiri; gunakan bridge SDK kanonik untuk sumber yang belum dipublikasikan dan lock registry untuk paket yang sudah dirilis |

## API terimplementasi versus rancangan {#implemented-api-versus-design}

[Agent Studio](../omnitron/studio.md#team-room) dan [Alur event](../omnitron/flows.md) mencakup alur kerja yang tersedia sejak 0.4.15 (rilis saat ini: `0.4.51`). Halaman yang ditandai **Design proposal** atau **Design RFC** menjelaskan jaminan tambahan atau perilaku tingkat aplikasi. [Bagian otorisasi](../auth/index.md) mencakup rancangan tersebut; bagian ini bukanlah tombol yang langsung memasang sistem izin lengkap.

Daemon mendefinisikan peran operator `admin`, `operator`, dan `viewer`. Akses diperiksa terhadap daftar peran eksplisit pada setiap metode. Kredensial control-plane menggunakan identitas layanan terpisah. Lihat [Auth & RBAC](../omnitron/auth-rbac.md) untuk batasannya; aplikasi mendefinisikan peran pengguna akhirnya sendiri.

## Pembuatan versi {#versioning}

Omnitron masih berada pada versi pra-1.0. Rilis minor dapat mengubah kontrak publik.
Sebelum melakukan upgrade:

1. Baca [catatan perubahan](../community/changelog.md) dan panduan migrasi yang relevan.
2. Commit lockfile paket dan lakukan build dari graf dependensi tersebut secara persis.
3. Kompilasi server maupun klien terhadap kontrak yang dituju.
4. Uji panggilan RPC nyata, autentikasi, serta prosedur pemulihan Anda.
5. Simpan artefak aplikasi sebelumnya dan rencana pemulihan basis data.

Tipe bersama menangkap kode yang tidak kompatibel saat kompilasi. Hal ini tidak dapat mencegah klien versi lama yang sudah terpasang memanggil server versi yang lebih baru. Rencanakan kompatibilitas mundur atau rollout terkoordinasi untuk kasus tersebut.

## Melaporkan masalah kompatibilitas {#reporting-a-compatibility-problem}

Sertakan versi paket, versi Node.js, sistem operasi, transport, konfigurasi kompilator, dan reproduksi kecil dalam sebuah [issue](https://github.com/omnitron-dev/omni/issues).

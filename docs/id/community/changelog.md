---
sidebar_position: 3
id: "id/community/changelog"
slug: "/id/docs/community/changelog"
title: "Catatan rilis"
description: "Apa saja yang dirilis di Omnitron, di mana menemukan kode sumber yang sesuai, dan cara merencanakan peningkatan versi."
locale: "id"
canonicalId: "community/changelog"
canonicalSha256: "75ff28cdcdad8bd1"
---

# Catatan rilis {#release-notes}

[Indeks API](../reference/api-index.mdx) mencakup 35 paket di
[Omnitron 0.4.39](https://github.com/omnitron-dev/omni/tree/v0.4.39).
Halaman ini menyoroti perubahan yang memengaruhi penyiapan, kode aplikasi, dan operasional.
Untuk setiap rilis, lihat [changelog lengkap](https://github.com/omnitron-dev/omni/blob/v0.4.39/CHANGELOG.md).

## Apa yang dirilis di 0.4.39 {#where-to-find-release-notes}

| Tugas | Hal yang perlu diperiksa |
| --- | --- |
| Melakukan commit [batch event Titan](../titan/modules/events.mdx#transactions) | Proses commit kini menunggu setiap acknowledgement dan berhenti jika terjadi kegagalan. Gunakan setiap batch sekali saja dan rekonsiliasi efek sebelumnya. |
| Membiarkan pekerjaan yang belum disimpan tetap terbuka | [Pemberitahuan pembaruan Prism](../frontend/prism/components.md#update-notices) memisahkan build baru dari kegagalan pemuatan resource. [Console](../omnitron/console.md#publishing-console-updates) menawarkan muat ulang sambil mempertahankan editor. |
| Mendiagnosis restart | Gunakan [generasi peluncuran](../omnitron/console.md#which-launch) saat membaca kesiapan. Riwayat log dapat mencakup beberapa restart. Penolakan akses akan menghapus snapshot yang terdampak. |
| Meningkatkan first paint | [Tata letak Lumen](../lumen/this-site.md#client-asset-url) dapat melakukan preload font ber-fingerprint dan berbagi URL CSS yang identik. Prism memosisikan halaman aktif di sidebar sebelum aktivasi. |
| Meninjau branch yang lebih baru | [Sematkan kedua revisi sumber](../omnitron/releases.md#published-source) untuk satu pembaruan. Checkout yang terdaftar tetap berada di tempatnya. |
| Memverifikasi bukti infrastruktur sebelumnya | [Pemeriksaan mount](../omnitron/backend-handoff.md#historical-mounts) dapat memvalidasi tanda terima historis lengkap menggunakan observasi Docker yang sama. Pengiriman native memperhitungkan anggaran waktu untuk validasi maupun ekstraksi arsip. |

## Apa yang dirilis di 0.4.38 {#release-0-4-38}

| Tugas | Perubahan |
| --- | --- |
| Menginstal paket | Workstation dan CI dapat [mengunduh paket tanpa login](../getting-started/package-registry.md). Publikasi tetap memerlukan publisher terkelola. |
| Mengonfirmasi pengiriman event lokal | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) memungkinkan produser menunggu listener langsung sebelum menandai item outbox sebagai terkirim. Konsumer tetap harus menangani duplikat. |
| Memperbarui gateway | [Perubahan gateway](../omnitron/releases.md#prepare-gateway) yang telah ditinjau dapat men-stage satu modul Lua OpenResty yang sudah ada pada host yang kompatibel. Peninjauan mencakup worker yang sedang berjalan, kedua tree, dan rilis pengembalian. |
| Menilai peluncuran yang gagal | Jalur deployment yang dipertahankan memeriksa hasil probe HTTP terbaru. Melihat kegagalan yang sama dari cache beberapa kali tidak dapat mengotorisasi rollback. |
| Memulihkan publikasi | Jika hanya rilis GitHub yang hilang, [verifikasi workspace rilis asli](./contributing.md#browser-approval-for-a-package-batch) sebelum memperbaikinya. |

## Perubahan terbaru berdasarkan tugas {#recent-changes}

- **0.4.37** menjadikan pelestarian infrastruktur sebagai default untuk pembaruan
  stack Xec. Gateway langsung yang sudah ada dapat men-stage aset statis baru
  sebelum beralih. Periksa [admisi rilis](../omnitron/releases.md) terlebih dahulu.
- **0.4.35–0.4.36** menambahkan transisi SDK registri yang ditinjau serta penyiapan
  snapshot rollback saat aplikasi terus berjalan.
- **0.4.32** menambahkan penyalinan sumber yang dapat diakses lewat keyboard di Lumen. Netron
  React menambahkan penghapusan kueri dan pembersihan cache untuk view yang ter-mount.

## Apa yang dirilis di 0.4.17 {#release-0-4-17}

| Area | Perubahan bagi Anda |
| --- | --- |
| Pemulihan akses | Pemilik instalasi dapat mendaftarkan passkey dan menyimpan kode sekali pakai secara offline. Aplikasi yang dipasangkan kemudian dapat mengganti kata sandi pemilik dan mencabut sesi sebelumnya. [Pemulihan pemilik](../omnitron/auth-rbac.md#installation-owner-recovery) |
| SDK Proyek | Sebuah rilis dapat mewajibkan arsip SDK yang di-commit bersama aplikasi. Setelah pengembangan lokal, pulihkan distribusi tersebut dengan `omnitron sdk vendored` dan verifikasi file yang terinstal dengan `omnitron sdk status`. [Pemilihan SDK](../omnitron/releases.md) |
| Penyimpanan objek | Salinan S3 mempertahankan key yang berisi Unicode, spasi, dan escape persen literal. [Operasi penyimpanan](../titan/modules/storage.md#operations) |

## Apa yang dirilis di 0.4.16 {#release-0-4-16}

| Area | Perubahan bagi Anda |
| --- | --- |
| Deployment jarak jauh | Ketika koneksi terputus, controller dapat menggunakan hasil startup node penerima dan file yang telah diperiksa untuk mencoba kembali. Start parsial melaporkan aplikasi yang sudah online. [Pemulihan deployment](../omnitron/releases.md) |
| Dokumentasi | Lumen mempertahankan header tabel dan perataan kolom di HTML, Markdown, dan PDF. Komentar kode tetap terbaca jelas di kedua tema. Breadcrumb mengikuti tema aktif sejak halaman pertama yang dirender. [Lumen](../lumen/architecture.md) |
| Aplikasi React | Prism mempertahankan state child saat daftar provider dibangun ulang. Netron mengisolasi sesi memori default per klien dan menghormati penyimpanan browser eksplisit di klien React serta penyedia autentikasinya. [Netron untuk React](../frontend/netron/multi-backend.md) |
| Notifikasi | Menutup Rotif saat startup akan melepaskan publisher yang menunggu. Langganan multiproses mempertahankan pola channel secara utuh. [Notifikasi Titan](../titan/modules/notifications.mdx) |

## Apa yang dirilis di 0.4.15 {#release-0-4-15}

| Jika Anda ingin… | Mulai di sini |
| --- | --- |
| Bekerja dengan beberapa agen dalam satu proyek | Buat ruang, pilih pemimpin, dan hubungkan adaptor lokal. Anggota dapat berbagi catatan dan mengambil tugas. [Agent Studio](../omnitron/studio.md#team-room) |
| Mengotomatiskan suatu operasi | Gambar alur, pratinjau sampel event, dan tinjau revisi berikutnya sebelum aktivasi. Controller lain yang terdaftar dapat menerima draf tidak aktif untuk ditinjau sendiri. [Alur event](../omnitron/flows.md) |
| Mengetahui alasan node memicu peringatan penyimpanan | Periksa observasi RAID dan NVMe milik node Linux yang melapor di Console. [Kesehatan penyimpanan host](../omnitron/diagnostics.md#host-storage-health) |
| Membangun situs dokumentasi | Lumen melakukan yield antarhalaman selama rendering paralel dan dapat menyajikan generasi yang telah dipublikasikan tanpa memuat renderer-nya. [Merender korpus besar](../lumen/architecture.md#rendering-a-large-corpus) |

Rilis ini juga mencakup pembaruan controller, retensi rilis, Netron React, dan Prism. Untuk daftar lengkap dan rilis sebelumnya, baca [changelog repositori](https://github.com/omnitron-dev/omni/blob/v0.4.15/CHANGELOG.md).

## Mencocokkan instalasi dengan kode sumbernya {#versioning-policy}

1. Periksa paket yang terinstal dengan `npm ls @omnitron-dev/titan`, atau ganti dengan paket yang digunakan aplikasi Anda.
2. Buka tag Git yang sesuai. Manifesnya mendeklarasikan runtime yang didukung dan rentang peer dependency.
3. Untuk perubahan yang dijelaskan sebagai **main**, periksa commit yang disebutkan sebelum bergantung padanya. **Design proposal** mengidentifikasi spesifikasi yang pekerjaannya masih perlu diimplementasikan.

### Cara versi paket diselaraskan {#per-package-versioning}

Alur kerja rilis Xec mempromosikan catatan **Unreleased** yang telah ditulis ke dalam bagian berversi saat menyiapkan rilis. Repositori ini menggunakan satu versi rilis untuk seluruh paket yang dipublikasikan. Proyek independen seperti Xec dan Kysera memiliki riwayat rilisnya sendiri. [Proses rilis](./contributing.md#release-process)

### Kompatibilitas pra-1.0 {#pre-10-exception}

Rilis minor pra-1.0 dapat mengubah kontrak publik. Periksa klien dan server Anda secara bersamaan saat meningkatkan versi layanan yang di-deploy secara independen.

## Merencanakan peningkatan versi {#upgrade-guides}

Baca entri changelog di antara versi, sematkan graf dependensi Anda, dan uji jalur yang digunakan proyek Anda. Pembaruan runtime juga memerlukan build aplikasi yang kompatibel serta jalur pemulihan yang teruji. [Kompatibilitas](../reference/compatibility.md) · [Pembaruan runtime](../omnitron/cli.md#local-runtime-updates)

### Mengidentifikasi perubahan yang memutus kompatibilitas {#breaking-change-communication}

Bandingkan kedua changelog bertag, deklarasi publik, dan catatan migrasi untuk jalur yang digunakan aplikasi Anda. [Panduan migrasi](../titan/migrations/index.md) menjelaskan transisi spesifik dan mengidentifikasi desain yang diusulkan.

### Memeriksa dukungan {#support-windows}

Untuk persyaratan runtime, lihat [Kompatibilitas](../reference/compatibility.md). [Kebijakan keamanan](./security.md#supported-versions) mengidentifikasi lini rilis yang didukung untuk pelaporan kerentanan.

## Mengikuti rilis {#subscribe-to-releases}

### Tanggal publikasi {#release-cadence}

Gunakan tag Git untuk menentukan tanggal suatu rilis. [Registri paket](../getting-started/package-registry.md) mencatat waktu impor untuk arsip yang dimigrasikan. Periksa versi paket dan integritas yang tepat saat membandingkan rilis.

GitHub menyediakan [arsip rilis](https://github.com/omnitron-dev/omni/releases) dan [feed Atom](https://github.com/omnitron-dev/omni/releases.atom). Untuk memeriksa paket secara mandiri, jalankan `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`.

### Referensi terkait {#see-also}

Temukan paket berdasarkan perannya di [indeks paket](../reference/packages.md), atau periksa simbol publik di [indeks API](../reference/api-index.mdx).

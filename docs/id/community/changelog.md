---
sidebar_position: 3
id: "id/community/changelog"
slug: "/id/docs/community/changelog"
title: "Catatan rilis"
description: "Apa saja yang dirilis di Omnitron, di mana menemukan sumber kode yang sesuai, dan cara merencanakan peningkatan."
locale: "id"
canonicalId: "community/changelog"
canonicalSha256: "270e13247ee784de"
---

# Catatan rilis {#release-notes}

[Indeks API](../reference/api-index.mdx) mencakup 35 paket dalam
[Omnitron 0.4.40](https://github.com/omnitron-dev/omni/tree/v0.4.40).
Halaman ini menyoroti perubahan yang memengaruhi penyiapan, kode aplikasi, dan operasional.
Untuk setiap rilis, lihat [changelog lengkap](https://github.com/omnitron-dev/omni/blob/v0.4.40/CHANGELOG.md).

## Apa yang dirilis di 0.4.40 {#where-to-find-release-notes}

| Tugas | Hal yang perlu diperiksa |
| --- | --- |
| Tinjau cadangan dan cakupan ruang kerja di [Console](../omnitron/console.md#backups) | Bilah sisi dan palet perintah mengelompokkan tugas pengontrol dan proyek ke dalam lima bagian. Halaman **Backups** yang baru (`/backups`) menampilkan cakupan, catatan arsip yang dapat dicari, dan tanda terima operasi. Mengedit tujuan SSH sebuah node akan menghapus kredensial sebelumnya dan mewajibkan pemilihan secara eksplisit. |
| Muat ulang modul Lua gateway lokal | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) meninjau satu perubahan `lua/*.lua` di antara dua commit Git terhadap file yang terpasang secara langsung dan memverifikasi worker OpenResty pengganti sembari mempertahankan kontainer. |
| Pulihkan unggahan gateway langsung yang ditolak | Penerima menulis arsip masuk sebagai akun layanan terdaftar (`0600`) dan memvalidasi identitas file sebelum publikasi. [Staging gateway](../omnitron/releases.md#prepare-gateway) mendukung satu kali percobaan ulang khusus statis yang telah ditinjau setelah penolakan. |
| Lanjutkan serah terima backend yang terputus | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) memeriksa aktivasi yang terputus secara baca-saja. Instalasi pengguna macOS terkelola memverifikasi supervisi yang telah dilepas muatannya dan mendukung [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement) setelah sumber yang dipulihkan keluar. |
| Batasi penghentian teratur di [Titan](../titan/application/shutdown.md#appstop-options) | Pemanggilan langsung `app.stop({ timeout })` berbagi satu tenggat waktu monotonik di seluruh drain, hook, tugas penghentian, disposal, penghentian Netron, dan handler pembersihan. |
| Jaga fokus dan pengguliran tetap terprediksi di UI | [Prism `MobileSidenav`](../frontend/prism/layouts.md#behaviour) menutup lacinya serta melepaskan jebakan fokus dan kunci gulir saat tampilan desktop mengambil alih. [Grafik pengetahuan](../frontend/prism/components.md#knowledgegraph) memberi label pada dialog yang diperluas dari judulnya dan mengembalikan fokus ke tombol Expand. [Tab Lumen](../lumen/architecture.md#static-html-and-selective-react-activation) menjaga panel yang sedang fokus tetap aktif selama hidrasi dan menunda penutupan panel selama penekanan pointer. |

## Apa yang dirilis di 0.4.39 {#release-0-4-39}

| Tugas | Hal yang perlu diperiksa |
| --- | --- |
| Commit [batch event Titan](../titan/modules/events.mdx#transactions) | Commit kini menunggu setiap pengakuan (acknowledgement) dan berhenti jika terjadi kegagalan. Gunakan setiap batch satu kali saja dan rekonsiliasi efek sebelumnya. |
| Jaga pekerjaan yang belum disimpan tetap terbuka | [Pemberitahuan pembaruan Prism](../frontend/prism/components.md#update-notices) memisahkan build baru dari kegagalan pemuatan sumber daya. [Console](../omnitron/console.md#publishing-console-updates) menawarkan muat ulang sembari mempertahankan editor. |
| Diagnosis restart | Gunakan [generasi peluncuran](../omnitron/console.md#which-launch) saat membaca kesiapan. Riwayat log dapat melintasi beberapa restart. Penolakan akses menghapus snapshot yang terdampak. |
| Tingkatkan first paint | [Tata letak Lumen](../lumen/this-site.md#client-asset-url) dapat memuat awal font ber-fingerprint dan berbagi URL CSS yang identik. Prism memosisikan halaman aktif di bilah sisi sebelum aktivasi. |
| Tinjau branch yang lebih baru | [Sematkan kedua revisi sumber](../omnitron/releases.md#published-source) untuk satu pembaruan. Checkout yang terdaftar tetap berada di tempatnya. |
| Verifikasi bukti infrastruktur sebelumnya | [Pemeriksaan mount](../omnitron/backend-handoff.md#historical-mounts) dapat memvalidasi tanda terima historis yang lengkap menggunakan pengamatan Docker yang sama. Pengiriman native mengalokasikan anggaran untuk validasi dan ekstraksi arsip. |

## Apa yang dirilis di 0.4.38 {#release-0-4-38}

| Tugas | Perubahan |
| --- | --- |
| Instal paket | Workstation dan CI dapat [mengunduh paket tanpa login](../getting-started/package-registry.md). Publikasi tetap memerlukan publisher terkelola. |
| Konfirmasi pengiriman event lokal | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) memungkinkan produser menunggu listener langsung sebelum menandai item outbox sebagai terkirim. Konsumen tetap perlu menangani duplikat. |
| Perbarui gateway | [Perubahan gateway](../omnitron/releases.md#prepare-gateway) yang telah ditinjau dapat menyiapkan satu modul Lua OpenResty yang ada pada host yang kompatibel. Tinjauan mencakup worker yang berjalan, kedua struktur direktori, dan rilis pengembalian. |
| Nilai peluncuran yang gagal | Jalur deployment yang dipertahankan memeriksa hasil probe HTTP terbaru. Melihat kegagalan yang sama dari cache beberapa kali tidak dapat mengotorisasi rollback. |
| Pulihkan publikasi | Jika hanya rilis GitHub yang hilang, [verifikasi ruang kerja rilis asli](./contributing.md#browser-approval-for-a-package-batch) sebelum memperbaikinya. |

## Perubahan terbaru berdasarkan tugas {#recent-changes}

- **0.4.37** menjadikan pelestarian infrastruktur sebagai default untuk pembaruan
  stack Xec. Gateway langsung yang sudah ada dapat melakukan staging aset statis
  baru sebelum beralih. Periksa [penerimaan rilis](../omnitron/releases.md) terlebih dahulu.
- **0.4.35–0.4.36** menambahkan transisi SDK registri yang ditinjau serta
  persiapan snapshot rollback sementara aplikasi terus berjalan.
- **0.4.32** menambahkan penyalinan sumber yang dapat diakses keyboard di Lumen.
  Netron React menambahkan penghapusan kueri dan pembersihan cache untuk tampilan yang terpasang.

## Apa yang dirilis di 0.4.17 {#release-0-4-17}

| Area | Apa yang berubah untuk Anda |
| --- | --- |
| Pemulihan akses | Pemilik instalasi dapat mendaftarkan passkey dan menyimpan kode sekali pakai secara offline. Aplikasi yang dipasangkan kemudian dapat mengganti kata sandi pemilik dan mencabut sesi sebelumnya. [Pemulihan pemilik](../omnitron/auth-rbac.md#installation-owner-recovery) |
| SDK Proyek | Sebuah rilis dapat mewajibkan arsip SDK yang di-commit bersama aplikasi. Setelah pengembangan lokal, pulihkan distribusi tersebut dengan `omnitron sdk vendored` dan verifikasi file yang terinstal dengan `omnitron sdk status`. [Pemilihan SDK](../omnitron/releases.md) |
| Penyimpanan objek | Penyalinan S3 mempertahankan key yang berisi Unicode, spasi, dan escape persen literal. [Operasi penyimpanan](../titan/modules/storage.md#operations) |

## Apa yang dirilis di 0.4.16 {#release-0-4-16}

| Area | Apa yang berubah untuk Anda |
| --- | --- |
| Deployment jarak jauh | Saat koneksi terputus, pengontrol dapat menggunakan hasil startup node penerima dan file yang telah diperiksa untuk mencoba kembali. Startup parsial melaporkan aplikasi yang sudah online. [Pemulihan deployment](../omnitron/releases.md) |
| Dokumentasi | Lumen mempertahankan header tabel dan perataan kolom di seluruh HTML, Markdown, dan PDF. Komentar kode tetap terbaca di kedua tema. Breadcrumb mengikuti tema aktif sejak halaman pertama yang dirender. [Lumen](../lumen/architecture.md) |
| Aplikasi React | Prism mempertahankan state anak saat daftar provider dibangun ulang. Netron mengisolasi sesi memori default per klien dan menghormati penyimpanan browser eksplisit dalam klien React dan provider autentikasinya. [Netron untuk React](../frontend/netron/multi-backend.md) |
| Notifikasi | Menutup Rotif selama startup akan melepaskan publisher yang menunggu. Langganan multiproses mempertahankan pola saluran secara lengkap. [Notifikasi Titan](../titan/modules/notifications.mdx) |

## Apa yang dirilis di 0.4.15 {#release-0-4-15}

| Jika Anda ingin… | Mulai di sini |
| --- | --- |
| Bekerja dengan beberapa agen dalam satu proyek | Buat sebuah room, pilih lead, dan hubungkan adapter lokal. Anggota dapat berbagi catatan dan mengambil tugas. [Agent Studio](../omnitron/studio.md#team-room) |
| Mengotomatiskan suatu operasi | Gambar sebuah alur, pratinjau contoh event, dan tinjau revisi berikutnya sebelum aktivasi. Pengontrol terdaftar lainnya dapat menerima draf tidak aktif untuk ditinjau sendiri. [Alur event](../omnitron/flows.md) |
| Mencari tahu mengapa sebuah node memicu peringatan penyimpanan | Periksa pengamatan RAID dan NVMe node Linux yang melapor di Console. [Kesehatan penyimpanan host](../omnitron/diagnostics.md#host-storage-health) |
| Membangun situs dokumentasi | Lumen memberi jeda antarhalaman selama rendering paralel dan dapat menyajikan generasi yang telah dipublikasikan tanpa memuat renderer-nya. [Merender korpus besar](../lumen/architecture.md#rendering-a-large-corpus) |

Rilis ini juga mencakup pembaruan pengontrol, retensi rilis, Netron React, dan Prism. Untuk daftar lengkap dan rilis sebelumnya, baca [changelog repositori](https://github.com/omnitron-dev/omni/blob/v0.4.15/CHANGELOG.md).

## Mencocokkan instalasi dengan sumbernya {#versioning-policy}

1. Periksa paket yang terinstal dengan `npm ls @omnitron-dev/titan`, atau ganti dengan paket yang digunakan aplikasi Anda.
2. Buka tag Git yang sesuai. Manifesnya mendeklarasikan runtime yang didukung dan rentang peer dependency.
3. Untuk perubahan yang dijelaskan sebagai **main**, periksa commit yang disebutkan sebelum bergantung padanya. **Design proposal** mengidentifikasi spesifikasi dengan pekerjaan yang masih harus diimplementasikan.

### Bagaimana versi paket diselaraskan {#per-package-versioning}

Alur kerja rilis Xec mempromosikan catatan **Unreleased** yang telah ditulis ke bagian berversi saat menyiapkan rilis. Repositori menggunakan satu versi rilis untuk set yang dipublikasikan. Proyek independen seperti Xec dan Kysera memiliki riwayat rilisnya masing-masing. [Proses rilis](./contributing.md#release-process)

### Kompatibilitas pra-1.0 {#pre-10-exception}

Rilis minor pra-1.0 dapat mengubah kontrak publik. Periksa klien dan server Anda secara bersamaan saat meningkatkan layanan yang di-deploy secara independen.

## Merencanakan peningkatan {#upgrade-guides}

Baca entri changelog di antaranya, sematkan grafik dependensi Anda, dan uji jalur yang digunakan proyek Anda. Pembaruan runtime juga memerlukan build aplikasi yang kompatibel dan jalur pemulihan yang teruji. [Kompatibilitas](../reference/compatibility.md) · [Pembaruan runtime](../omnitron/cli.md#local-runtime-updates)

### Mengidentifikasi perubahan yang memutus kompatibilitas {#breaking-change-communication}

Bandingkan kedua changelog bertanda tag, deklarasi publik, dan catatan migrasi untuk jalur yang digunakan aplikasi Anda. [Panduan migrasi](../titan/migrations/index.md) menjelaskan transisi spesifik dan mengidentifikasi desain yang diusulkan.

### Memeriksa dukungan {#support-windows}

Untuk persyaratan runtime, lihat [Kompatibilitas](../reference/compatibility.md). [Kebijakan keamanan](./security.md#supported-versions) mengidentifikasi lini rilis yang didukung untuk laporan kerentanan.

## Mengikuti rilis {#subscribe-to-releases}

### Tanggal publikasi {#release-cadence}

Gunakan tag Git untuk menentukan tanggal rilis. [Registri paket](../getting-started/package-registry.md) mencatat waktu impor untuk arsip yang dimigrasikan. Periksa versi paket dan integritas yang tepat saat membandingkan rilis.

GitHub menyediakan [arsip rilis](https://github.com/omnitron-dev/omni/releases) dan [feed Atom](https://github.com/omnitron-dev/omni/releases.atom). Untuk memeriksa paket secara independen, jalankan `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`.

### Referensi terkait {#see-also}

Temukan paket berdasarkan perannya di [indeks paket](../reference/packages.md), atau periksa simbol publik di [indeks API](../reference/api-index.mdx).

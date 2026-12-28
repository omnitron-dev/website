---
sidebar_position: 3
id: "id/community/changelog"
slug: "/id/docs/community/changelog"
title: "Catatan rilis"
description: "Apa saja yang dirilis di Omnitron, di mana menemukan sumber yang sesuai, dan cara merencanakan peningkatan versi."
locale: "id"
canonicalId: "community/changelog"
canonicalSha256: "2f44954f8293062d"
---

# Catatan rilis {#release-notes}

[Indeks API](../reference/api-index.mdx) mencakup 35 paket dalam
[Omnitron 0.4.42](https://github.com/omnitron-dev/omni/tree/v0.4.42).
Halaman ini menyoroti perubahan yang memengaruhi penyiapan, kode aplikasi, dan operasional.
Untuk setiap rilis, lihat [changelog lengkap](https://github.com/omnitron-dev/omni/blob/v0.4.42/CHANGELOG.md).

## Apa yang dirilis di 0.4.42 {#where-to-find-release-notes}

- Lumen menerapkan gaya dari server sebelum komponen bersama menyiapkan cache. Contoh interaktif tetap dimuat saat dibutuhkan.
- Netron React dan Prism dapat menggabungkan permintaan baca serentak dalam cakupan akses yang eksplisit. Titan menyediakan penghitung penerimaan permintaan dan mematuhi jeda percobaan ulang.
- Administrator dapat menghapus metrik dan log operasional secara terpisah melalui CLI atau Console. [`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- Tinjau perubahan gateway lokal setelah proses mulai dingin tanpa menjalankan aplikasi. [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## Apa yang dirilis di 0.4.41 {#release-0-4-41}

| Tugas | Yang perlu diperiksa |
| --- | --- |
| Menguji coba migrasi PostgreSQL aditif dengan pemilik data independen | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) dan `OmnitronProject` (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`) memverifikasi rilis petahana, kandidat, dan rilis pengembalian yang kompatibel terhadap pemilik data PostgreSQL khusus (`OmnitronPreservedDataOwner`) dengan *writer fencing*, pemeriksaan partisi bulanan, dan bukti pemulihan yang tahan lama. [`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) menyiapkan pengembalian handler dengan SDK yang sama dan `reviewRegistryCliRelease` memverifikasi program migrasi registri historis. |
| Menjalankan pekerjaan PostgreSQL online di antara migrasi yang telah di-commit | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks) menambahkan callback `afterMigration` dan `afterMigrationPrefix` yang berbagi satu *advisory lock* sesi, `MigrationSqlClient` pinjaman, Kysely `db` pinjaman, dan `advisoryLockKey`; `HardenedMigrationRunner.upTo(target)` menerapkan prefiks inklusif. |
| Berkolaborasi pada dokumen langsung dan alur kerja peninjauan terstruktur | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) memperluas `LumenService` menjadi 38 metode RPC di 14 migrasi (`lumen_001`–`lumen_014`): pengeditan rentang dengan kursor yang dapat dilanjutkan, riwayat revisi dan pemulihan, diskusi berjangkar dan penyebutan, saran, rute/tahap/kuorum/pengingat/eskalasi/penyeimbangan ulang peninjauan bersyarat, aliran ringkasan/analitik peninjauan, tanda terima baca kotak masuk pribadi, dan sinkronisasi pilihan Redis multi-instans (`createRedisLiveEditBus`). [Ruang kerja riset Prism](../frontend/prism/research.md) menambahkan `CollaborativeResearchEditor`, `ResearchArticle`, `ResearchComparison`, `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox`, persamaan/tabel TipTap visual, dan `useKnowledgeNavigation`. |
| Memetakan pilihan DOM ke sumber Markdown dan melacak alternatif pembuktian matematis | `@omnitron-dev/lumen-ast` menambahkan `projectTextRange` untuk proyeksi sumber-ke-teks UTF-16 yang presisi ([Penulisan](../lumen/authoring.md#programmatic-ast-and-ui)), dan `@omnitron-dev/lumen` menambahkan publikasi matematis `CorpusGraph` dan komputasi ulang dukungan multi-pembuktian ([Ringkasan Lumen](../lumen/overview.md#mathematical-publications)). |
| Membersihkan cache usang saat pencabutan akses | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) membersihkan entri kueri reguler maupun *infinite* serta `keepPreviousData` pada respons akhir 401/403 dan membatalkan pembacaan yang tertunda pada `setError`; `@omnitron-dev/netron-browser/middleware` (dan `@omnitron-dev/prism/netron`) mengekspor `errorStatus` bersama `isAuthError`. |
| Memilah peringatan, alur, kontainer, jejak, dan dasbor di [Console](../omnitron/console.md) | Kotak masuk notifikasi peringatan dan alur terpadu (`OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead`, `daemon.inbox_changed`, Prism `NotificationCenter` dan `ReviewDialog`), penjaga revisi optimistik pada aturan peringatan (`expectedRevision`), pengikatan `expectedContainerId` untuk tindakan kontainer, navigasi Log-ke-Jejak, pencarian proyek dan pipeline, kedaluwarsa kesiapan usang, dan pengeditan dasbor melalui papan tik. |

## Apa yang dirilis di 0.4.40 {#release-0-4-40}

| Tugas | Yang perlu diperiksa |
| --- | --- |
| Meninjau cadangan dan cakupan ruang kerja di [Console](../omnitron/console.md#backups) | Bilah sisi dan palet perintah mengelompokkan tugas pengontrol dan proyek ke dalam lima bagian. Halaman **Backups** yang baru (`/backups`) menampilkan cakupan, rekaman arsip yang dapat dicari, dan bukti operasi. Mengedit tujuan SSH suatu node menghapus kredensial sebelumnya dan memerlukan pemilihan eksplisit. |
| Memuat ulang modul Lua gateway lokal | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) meninjau satu perubahan `lua/*.lua` di antara dua commit Git terhadap berkas terpasang yang aktif dan memverifikasi pekerja OpenResty pengganti sambil mempertahankan kontainer. |
| Memulihkan unggahan gateway langsung yang ditolak | Penerima menulis arsip masuk sebagai akun layanan terdaftar (`0600`) dan memvalidasi identitas berkas sebelum publikasi. [Penyiapan gateway](../omnitron/releases.md#prepare-gateway) mendukung satu percobaan ulang khusus statis yang ditinjau setelah penolakan. |
| Melanjutkan serah terima backend yang terganggu | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) memeriksa aktivasi yang terganggu dalam mode baca-saja. Instalasi pengguna macOS terkelola memverifikasi supervisi yang tidak dimuat dan mendukung [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement) setelah sumber yang dipulihkan keluar. |
| Membatasi penghentian bertahap di [Titan](../titan/application/shutdown.md#appstop-options) | `app.stop({ timeout })` langsung berbagi satu tenggat waktu monotonik di seluruh proses pengurasan, hook, tugas penghentian, pembersihan sumber daya, penghentian Netron, dan handler pembersihan. |
| Menjaga fokus dan pengguliran tetap terprediksi di UI | [Prism `MobileSidenav`](../frontend/prism/layouts.md#behaviour) menutup lacinya serta melepaskan perangkap fokus dan kunci gulir saat desktop mengambil alih. [Grafik pengetahuan](../frontend/prism/components.md#knowledgegraph) melabeli dialog yang diperluas dari judulnya dan mengembalikan fokus ke Expand. [Tab Lumen](../lumen/architecture.md#static-html-and-selective-react-activation) menjaga panel yang difokuskan tetap aktif selama hidrasi dan menunda penutupan panel saat penekanan penunjuk. |

## Apa yang dirilis di 0.4.39 {#release-0-4-39}

| Tugas | Yang perlu diperiksa |
| --- | --- |
| Melakukan commit pada [batch acara Titan](../titan/modules/events.mdx#transactions) | Commit kini menunggu setiap tanda terima (*acknowledgement*) dan berhenti saat terjadi kegagalan. Gunakan setiap batch sekali saja dan rekonsiliasikan efek sebelumnya. |
| Mempertahankan pekerjaan yang belum disimpan tetap terbuka | [Pemberitahuan pembaruan Prism](../frontend/prism/components.md#update-notices) memisahkan build baru dari pemuatan sumber daya yang gagal. [Console](../omnitron/console.md#publishing-console-updates) menawarkan pemuatan ulang sambil mempertahankan editor. |
| Mendiagnosis *restart* | Gunakan [generasi peluncuran](../omnitron/console.md#which-launch) saat membaca kesiapan. Riwayat log dapat mencakup beberapa kali mulai ulang. Penolakan akses menghapus snapshot yang terdampak. |
| Meningkatkan *first paint* | [Tata letak Lumen](../lumen/this-site.md#client-asset-url) dapat melakukan pramuat font ber-fingerprint dan berbagi URL CSS yang identik. Prism memosisikan halaman aktif di bilah sisi sebelum aktivasi. |
| Meninjau cabang yang lebih baru | [Sematkan kedua revisi sumber](../omnitron/releases.md#published-source) untuk satu pembaruan. Checkout terdaftar tetap berada di tempatnya. |
| Memverifikasi bukti infrastruktur sebelumnya | [Pemeriksaan mount](../omnitron/backend-handoff.md#historical-mounts) dapat memvalidasi bukti historis yang lengkap menggunakan pengamatan Docker yang sama. Pengiriman native menganggarkan validasi sekaligus ekstraksi arsip. |

## Apa yang dirilis di 0.4.38 {#release-0-4-38}

| Tugas | Perubahan |
| --- | --- |
| Menginstal paket | Workstation dan CI dapat [mengunduh paket tanpa masuk](../getting-started/package-registry.md). Publikasi tetap memerlukan penerbit terkelola. |
| Mengonfirmasi pengiriman acara lokal | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) memungkinkan produsen menunggu pendengar langsung sebelum menandai item outbox sebagai terkirim. Konsumen tetap perlu menangani duplikat. |
| Memperbarui gateway | [Perubahan gateway](../omnitron/releases.md#prepare-gateway) yang telah ditinjau dapat menyiapkan satu modul Lua OpenResty yang ada pada host yang kompatibel. Peninjauan mencakup pekerja yang berjalan, kedua pohon berkas, dan rilis pengembalian. |
| Menilai peluncuran yang gagal | Jalur deployment yang dipertahankan memeriksa hasil probe HTTP yang baru. Melihat kegagalan ter-cache yang sama beberapa kali tidak dapat mengotorisasi *rollback*. |
| Memulihkan publikasi | Jika hanya rilis GitHub yang hilang, [verifikasi ruang kerja rilis asli](./contributing.md#browser-approval-for-a-package-batch) sebelum memperbaikinya. |

## Perubahan terbaru berdasarkan tugas {#recent-changes}

- **0.4.37** menjadikan pelestarian infrastruktur sebagai bawaan untuk pembaruan tumpukan
  Xec. Gateway langsung yang ada dapat menyiapkan aset statis baru sebelum
  beralih. Periksa [penerimaan rilis](../omnitron/releases.md) terlebih dahulu.
- **0.4.35–0.4.36** menambahkan transisi SDK registri yang ditinjau dan penyiapan
  snapshot *rollback* sementara aplikasi terus berjalan.
- **0.4.32** menambahkan penyalinan sumber yang dapat diakses papan tik di Lumen. Netron
  React menambahkan penghapusan kueri dan pembersihan cache untuk tampilan yang terpasang.

## Apa yang dirilis di 0.4.17 {#release-0-4-17}

| Area | Apa yang berubah untuk Anda |
| --- | --- |
| Pemulihan akses | Pemilik instalasi dapat mendaftarkan *passkey* dan menyimpan kode sekali pakai secara luring. Aplikasi yang dipasangkan kemudian dapat mengganti kata sandi pemilik dan mencabut sesi sebelumnya. [Pemulihan pemilik](../omnitron/auth-rbac.md#installation-owner-recovery) |
| SDK proyek | Suatu rilis dapat mewajibkan arsip SDK yang di-commit bersama aplikasi. Setelah pengembangan lokal, pulihkan distribusi tersebut dengan `omnitron sdk vendored` dan verifikasi berkas yang terinstal dengan `omnitron sdk status`. [Pemilihan SDK](../omnitron/releases.md) |
| Penyimpanan objek | Penyalinan S3 mempertahankan kunci yang berisi Unicode, spasi, dan *percent escape* literal. [Operasi penyimpanan](../titan/modules/storage.md#operations) |

## Apa yang dirilis di 0.4.16 {#release-0-4-16}

| Area | Apa yang berubah untuk Anda |
| --- | --- |
| Deployment jarak jauh | Ketika koneksi terputus, pengontrol dapat menggunakan hasil startup node penerima dan berkas yang telah diperiksa untuk mencoba kembali. Startup parsial melaporkan aplikasi yang sudah online. [Pemulihan deployment](../omnitron/releases.md) |
| Dokumentasi | Lumen mempertahankan tajuk tabel dan perataan kolom di seluruh HTML, Markdown, dan PDF. Komentar kode tetap terbaca di kedua tema. Breadcrumb mengikuti tema aktif dari halaman pertama yang dirender. [Lumen](../lumen/architecture.md) |
| Aplikasi React | Prism mempertahankan status anak saat daftar penyedia dibuat ulang. Netron mengisolasi sesi memori default per klien dan mematuhi penyimpanan peramban eksplisit di klien React serta penyedia autentikasinya. [Netron untuk React](../frontend/netron/multi-backend.md) |
| Notifikasi | Menutup Rotif saat startup melepaskan penerbit yang menunggu. Langganan multiproses mempertahankan pola saluran yang lengkap. [Notifikasi Titan](../titan/modules/notifications.mdx) |

## Apa yang dirilis di 0.4.15 {#release-0-4-15}

| Jika Anda ingin… | Mulai di sini |
| --- | --- |
| Bekerja dengan beberapa agen dalam satu proyek | Buat ruang, pilih pemimpin, dan hubungkan adapter lokal. Anggota dapat berbagi catatan dan mengambil tugas. [Agent Studio](../omnitron/studio.md#team-room) |
| Mengotomatiskan suatu operasi | Gambar alur, pratinjau contoh acara, dan tinjau revisi berikutnya sebelum aktivasi. Pengontrol terdaftar lain dapat menerima draf tidak aktif untuk ditinjau sendiri. [Alur acara](../omnitron/flows.md) |
| Mengetahui mengapa suatu node memicu peringatan penyimpanan | Periksa pengamatan RAID dan NVMe node Linux yang melaporkan di Console. [Kesehatan penyimpanan host](../omnitron/diagnostics.md#host-storage-health) |
| Membangun situs dokumentasi | Lumen memberi jeda antarhalaman selama rendering paralel dan dapat menyajikan generasi yang telah diterbitkan tanpa memuat renderer-nya. [Merender korpus besar](../lumen/architecture.md#rendering-a-large-corpus) |

Rilis ini juga mencakup pembaruan pengontrol, retensi rilis, Netron React, dan Prism. Untuk daftar lengkap dan rilis sebelumnya, baca [changelog repositori](https://github.com/omnitron-dev/omni/blob/v0.4.42/CHANGELOG.md).

## Mencocokkan instalasi dengan sumbernya {#versioning-policy}

1. Periksa paket yang terpasang dengan `npm ls @omnitron-dev/titan`, atau ganti dengan paket yang digunakan aplikasi Anda.
2. Buka tag Git yang sesuai. Manifesnya mendeklarasikan runtime yang didukung dan rentang peer dependency.
3. Untuk perubahan yang dijelaskan sebagai **main**, periksa commit yang disebutkan sebelum bergantung padanya. **Design proposal** mengidentifikasi spesifikasi dengan pekerjaan yang masih harus diimplementasikan.

### Bagaimana versi paket disejajarkan {#per-package-versioning}

Alur kerja rilis Xec mempromosikan catatan **Unreleased** yang telah ditulis ke dalam bagian berversi saat menyiapkan rilis. Repositori ini menggunakan satu versi rilis untuk set yang dipublikasikan. Proyek independen seperti Xec dan Kysera memiliki riwayat rilisnya masing-masing. [Proses rilis](./contributing.md#release-process)

### Kompatibilitas pra-1.0 {#pre-10-exception}

Rilis minor pra-1.0 dapat mengubah kontrak publik. Periksa klien dan server Anda secara bersamaan saat memutakhirkan layanan yang di-deploy secara terpisah.

## Merencanakan pemutakhiran {#upgrade-guides}

Baca entri changelog di antaranya, sematkan graf dependensi Anda, dan uji jalur yang digunakan proyek Anda. Pembaruan runtime juga memerlukan build aplikasi yang kompatibel dan jalur pemulihan yang teruji. [Kompatibilitas](../reference/compatibility.md) · [Pembaruan runtime](../omnitron/cli.md#local-runtime-updates)

### Mengidentifikasi perubahan yang memutus kompatibilitas {#breaking-change-communication}

Bandingkan kedua changelog bertag, deklarasi publik, dan catatan migrasi untuk jalur yang digunakan aplikasi Anda. [Panduan migrasi](../titan/migrations/index.md) menjelaskan transisi spesifik dan mengidentifikasi desain yang diusulkan.

### Memeriksa dukungan {#support-windows}

Untuk persyaratan runtime, lihat [Kompatibilitas](../reference/compatibility.md). [Kebijakan keamanan](./security.md#supported-versions) mengidentifikasi lini rilis yang didukung untuk laporan kerentanan.

## Mengikuti rilis {#subscribe-to-releases}

### Tanggal publikasi {#release-cadence}

Gunakan tag Git untuk menentukan tanggal rilis. [Registri paket](../getting-started/package-registry.md) mencatat waktu impor untuk arsip yang dimigrasikan. Periksa versi paket yang tepat dan integritasnya saat membandingkan rilis.

GitHub menyediakan [arsip rilis](https://github.com/omnitron-dev/omni/releases) dan [umpan Atom](https://github.com/omnitron-dev/omni/releases.atom). Untuk memeriksa paket secara mandiri, jalankan `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`.

### Referensi terkait {#see-also}

Temukan paket berdasarkan perannya di [indeks paket](../reference/packages.md), atau periksa simbol publik di [indeks API](../reference/api-index.mdx).

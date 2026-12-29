---
sidebar_position: 3
id: "id/community/changelog"
slug: "/id/docs/community/changelog"
title: "Catatan rilis"
description: "Apa yang dirilis di Omnitron, di mana menemukan sumber yang sesuai, dan cara merencanakan peningkatan versi."
locale: "id"
canonicalId: "community/changelog"
canonicalSha256: "43248f587d4349f1"
---

# Catatan rilis {#release-notes}

[Indeks API](../reference/api-index.mdx) mencakup 35 paket dalam
[Omnitron 0.4.43](https://github.com/omnitron-dev/omni/tree/v0.4.43).
Halaman ini menyoroti perubahan yang memengaruhi penyiapan, kode aplikasi, dan operasi.
Untuk setiap rilis, lihat [catatan perubahan lengkap](https://github.com/omnitron-dev/omni/blob/v0.4.43/CHANGELOG.md).

## Apa yang dirilis di 0.4.43 {#where-to-find-release-notes}

| Area | Hal yang perlu diperiksa |
| --- | --- |
| Perketat pemeriksaan kesehatan Docker JSON-RPC dan kredensial probe | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#health-checks-per-service) menambahkan opsi ikut serta `boundedProbe`, `requireResult`, `probeNetrcFile`, dan `probeNetrcAuth` (`'basic' \| 'digest'`), yang dipasangkan dengan [`omnitron secret sync-probe-netrc`](../omnitron/cli.md#secrets-encrypted-at-rest). [`IStackInfraStatus`](../omnitron/infrastructure.md#container-state) melaporkan `startedAt` dan `healthCheck` (`{ completedAt, exitCode }`) yang difilter untuk inkarnasi kontainer saat ini. |
| Batasi gerbang rilis, paralelkan retensi SDK, dan lacak baseline registri | [`omnitron.release.gateTimeoutMinutes`](../omnitron/releases.md#qualify-a-separate-working-copy) menetapkan batas waktu per gerbang (`1..1440` menit, bawaan `120` menit) yang disematkan ke Git dan diperiksa ulang sebelum setiap gerbang. Retensi SDK menyalin dan melakukan hash secara paralel dengan keluaran progres setiap 2 detik, [`sdk status --stack`](../omnitron/cli.md#development-sdk) memverifikasi rantai pembaruan `local-sync` yang diterima (`registrySdk`), dan [serah terima backend](../omnitron/backend-handoff.md#replace-the-backend) memverifikasi artefak kandidat maupun rollback serta titik pemeriksaan guardian `prepareBinding`. |
| Susun alat MCP Lumen dan batalkan penyorotan/pemindaian yang usang | [`registerLumenMcp`](../lumen/overview.md#local-mcp-access) melampirkan alat dan sumber daya Lumen ke `McpServer` milik aplikasi dengan batas 128 elemen per alat dan rollback konflik atomik. [`highlightCode`](../lumen/authoring.md#programmatic-ast-and-ui) menerima `{ signal }`, `CodeBlock` membatalkan penyorotan yang tergantikan dan menciutkan bagian ekor tanpa gaya, `DocumentCode` menyegarkan secara inkremental, dan [`LiveEditService.getLiveReviewOverview`](../titan/modules/lumen.mdx#durable-live-editing) membatalkan pemindaian SQL yang dibatalkan pada batas halaman. |
| Perketat jaminan cache, kesehatan, basis data, penjadwal, dan event Titan | [`HealthService`](../titan/modules/health.mdx#ttl-caching) menggabungkan pemeriksaan cache konkuren per generasi dan mengisolasi probe driver DB/Redis yang terbengkalai. [`withTransactionRetry`](../titan/modules/database.mdx#transaction-context) membatasi transaksi bersarang/eksternal dan membatasi percobaan ulang finalisasi PostgreSQL hanya pada `40001`/`40P01` langsung. [`titan-scheduler`](../titan/modules/scheduler.mdx#ischedulermoduleoptions) menambahkan `context.preventRetry()`, `observerTimeout`, dan `maxPendingObservers`. [`MultiTierCache`](../titan/modules/cache.mdx#multi-tier-api--imultitiercachet-extends-icachet) menambahkan `getL2TagStats()`, penulisan luapan khusus L1 pada 50.000 pasangan tag, `IL2CacheAdapter.expiresAt`, write-back berseri dengan batas waktu absolut, serta pembatasan dekorator. [`titan-events`](../titan/modules/events.mdx#acknowledged-delivery) mengambil snapshot listener yang diakui setelah interseptor `before` dan memverifikasi kesesuaian versi `@omnitron-dev/eventemitter`. |
| Isolasi pembacaan browser sensitif dan perketat transport Netron | [`useSensitiveQuery`](../frontend/netron/react.md#usesensitivequery) (serta `useNetronSensitiveQuery` di `@omnitron-dev/prism/netron`) menghapus data pribadi secara sinkron saat `pagehide`, tab tersembunyi, atau window blur opsional dan tetap berada di luar dehidrasi SSR. [`RetryManager`](../frontend/netron/errors.md#retry-classification) bawaan kini memerlukan `idempotent: true` untuk HTTP `429`, percobaan ulang autentikasi HTTP memerlukan `preRpc401` atau `idempotent: true`, [`parseRetryAfterMs` / `retryDelayFloorMs`](../reference/protocol.md#omnitron-devnetron-protocol) memberlakukan batas bawah `Retry-After`, dan [`@omnitron-dev/netron-browser/client/{backend,multi-backend}`](../frontend/netron/multi-backend.md#backend-pool-no-react) hanya memuat transport yang dikonfigurasi secara malas (lazy-load). |
| Rampingkan bundel rute Prism dan tingkatkan aksesibilitas | Prism menambahkan sembilan subjalur tertarget termasuk [`@omnitron-dev/prism/core/ltr`](../frontend/prism/theme.md#fixed-ltr-provider) fixed-LTR, [`/update-monitor`](../frontend/prism/components.md#update-notices) dan [`/utils/format-crypto`](../frontend/prism/components.md#additional-exported-components) yang netral terhadap server, [`/components/markdown-view`](../frontend/prism/components.md#contentrenderer), [`/components/tiptap-renderer`](../frontend/prism/components.md#editor--tiptaprenderer), [`/components/editor/plain`](../frontend/prism/components.md#editor--tiptaprenderer), serta [`/components/emoji`](../frontend/prism/components.md#content); menambahkan [`ComparisonScale`](../frontend/prism/components.md#table) dan [`iconFocusRingProps`](../frontend/prism/theme.md#mixins); serta memuat MapLibre, PMTiles, dan kolom `DateRangePicker` secara malas sesuai permintaan. |

## Apa yang dirilis di 0.4.42 {#release-0-4-42}

- Lumen menerapkan gaya yang dirender di server sebelum komponen bersama menginisialisasi cache-nya. Contoh interaktif tetap dimuat sesuai permintaan.
- Netron React dan Prism dapat berbagi pembacaan konkuren dalam cakupan akses eksplisit. Titan melaporkan penghitung admisi dan mengamati jendela percobaan ulang.
- Administrator dapat mereset metrik dan log operasional secara terpisah di CLI atau Console. [`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- Tinjau perubahan gateway lokal setelah cold start tanpa meluncurkan aplikasi. [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## Apa yang dirilis di 0.4.41 {#release-0-4-41}

| Tugas | Hal yang perlu diperiksa |
| --- | --- |
| Uji coba migrasi PostgreSQL aditif dengan pemilik data independen | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) dan `OmnitronProject` (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`) memverifikasi rilis petahana, kandidat, dan rilis kembali yang kompatibel terhadap pemilik data PostgreSQL khusus (`OmnitronPreservedDataOwner`) dengan pembatasan penulis, pemeriksaan partisi bulanan, serta tanda terima pemulihan yang tahan lama. [`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) menyiapkan pengembalian handler dengan SDK yang sama dan `reviewRegistryCliRelease` memverifikasi program migrasi registri historis. |
| Jalankan pekerjaan PostgreSQL online di antara migrasi yang telah di-commit | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks) menambahkan callback `afterMigration` dan `afterMigrationPrefix` yang berbagi satu session advisory lock, `MigrationSqlClient` pinjaman, `db` Kysely pinjaman, dan `advisoryLockKey`; `HardenedMigrationRunner.upTo(target)` menerapkan prefiks inklusif. |
| Berkolaborasi pada dokumen langsung dan alur kerja tinjauan terstruktur | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) memperluas `LumenService` menjadi 38 metode RPC di seluruh 14 migrasi (`lumen_001`–`lumen_014`): pengeditan rentang dengan kursor yang dapat dilanjutkan, riwayat dan pemulihan revisi, diskusi berjangkar dan penyebutan, saran, rute/tahap/kuorum/pengingat/eskalasi/penyeimbangan ulang tinjauan bersyarat, aliran ringkasan/analitik tinjauan, tanda terima baca kotak masuk pribadi, serta sinkronisasi seleksi Redis multi-instans (`createRedisLiveEditBus`). [Ruang kerja riset Prism](../frontend/prism/research.md) menambahkan `CollaborativeResearchEditor`, `ResearchArticle`, `ResearchComparison`, `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox`, persamaan/tabel visual TipTap, dan `useKnowledgeNavigation`. |
| Petakan seleksi DOM ke sumber Markdown dan lacak alternatif pembuktian matematis | `@omnitron-dev/lumen-ast` menambahkan `projectTextRange` untuk proyeksi sumber-ke-teks UTF-16 yang presisi ([Penulisan](../lumen/authoring.md#programmatic-ast-and-ui)), dan `@omnitron-dev/lumen` menambahkan publikasi matematis `CorpusGraph` serta komputasi ulang dukungan multi-pembuktian ([Ringkasan Lumen](../lumen/overview.md#mathematical-publications)). |
| Bersihkan cache usang saat pencabutan akses | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) membersihkan entri kueri reguler maupun tak terbatas serta `keepPreviousData` pada respons akhir 401/403 dan membatalkan pembacaan yang tertunda pada `setError`; `@omnitron-dev/netron-browser/middleware` (dan `@omnitron-dev/prism/netron`) mengekspor `errorStatus` bersama `isAuthError`. |
| Triase peringatan, aliran, kontainer, jejak, dan dasbor di [Console](../omnitron/console.md) | Kotak masuk notifikasi peringatan dan aliran terpadu (`OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead`, `daemon.inbox_changed`, Prism `NotificationCenter` dan `ReviewDialog`), penjaga revisi optimistis pada aturan peringatan (`expectedRevision`), pengikatan `expectedContainerId` untuk tindakan kontainer, navigasi Log-ke-Jejak, pencarian proyek dan pipeline, kedaluwarsa kesiapan yang usang, serta pengeditan dasbor menggunakan papan ketik. |

## Apa yang dirilis di 0.4.40 {#release-0-4-40}

| Tugas | Hal yang perlu diperiksa |
| --- | --- |
| Tinjau pencadangan dan cakupan ruang kerja di [Console](../omnitron/console.md#backups) | Bilah sisi dan palet perintah mengelompokkan tugas pengontrol dan proyek ke dalam lima bagian. Halaman **Pencadangan** (`/backups`) yang baru menampilkan cakupan, catatan arsip yang dapat dicari, dan tanda terima operasi. Mengedit tujuan SSH sebuah node akan menghapus kredensial sebelumnya dan memerlukan pemilihan eksplisit. |
| Muat ulang modul Lua gateway lokal | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) meninjau satu perubahan `lua/*.lua` antara dua commit Git terhadap berkas yang terpasang langsung dan memverifikasi worker OpenResty pengganti sembari mempertahankan kontainer. |
| Pulihkan unggahan gateway langsung yang ditolak | Penerima menulis arsip masuk sebagai akun layanan yang terdaftar (`0600`) dan memvalidasi identitas berkas sebelum publikasi. [Penyiapan gateway](../omnitron/releases.md#prepare-gateway) mendukung satu kali percobaan ulang khusus statis yang ditinjau setelah penolakan. |
| Lanjutkan serah terima backend yang terputus | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) memeriksa aktivasi yang terputus dalam mode baca-saja. Instalasi pengguna macOS terkelola memverifikasi supervisi yang tidak dimuat dan mendukung [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement) setelah sumber yang dipulihkan keluar. |
| Batasi pematian terkendali di [Titan](../titan/application/shutdown.md#appstop-options) | `app.stop({ timeout })` langsung berbagi satu batas waktu monotonik di seluruh proses pengurasan, hook, tugas pematian, pembersihan sumber daya, penghentian Netron, dan handler pembersihan. |
| Jaga agar fokus dan pengguliran tetap dapat diprediksi di UI | [Prism `MobileSidenav`](../frontend/prism/layouts.md#behaviour) menutup lacinya serta melepaskan perangkap fokus dan kunci gulir saat tampilan desktop mengambil alih. [Grafik pengetahuan](../frontend/prism/components.md#knowledgegraph) melabeli dialog yang diperluas dari judulnya dan mengembalikan fokus ke Perluas. [Tab Lumen](../lumen/architecture.md#static-html-and-selective-react-activation) menjaga panel yang difokuskan tetap aktif selama hidrasi dan menunda penciutan panel selama penekanan penunjuk. |

## Apa yang dirilis di 0.4.39 {#release-0-4-39}

| Tugas | Hal yang perlu diperiksa |
| --- | --- |
| Melakukan commit [batch event Titan](../titan/modules/events.mdx#transactions) | Commit sekarang menunggu setiap konfirmasi (acknowledgement) dan berhenti saat terjadi kegagalan. Gunakan setiap batch satu kali dan rekonsiliasi efek sebelumnya. |
| Menjaga pekerjaan yang belum disimpan tetap terbuka | [Pemberitahuan pembaruan Prism](../frontend/prism/components.md#update-notices) memisahkan build baru dari pemuatan sumber daya yang gagal. [Console](../omnitron/console.md#publishing-console-updates) menawarkan muat ulang sambil mempertahankan editor. |
| Mendiagnosis mulai ulang | Gunakan [generasi peluncuran](../omnitron/console.md#which-launch) saat membaca kesiapan. Riwayat log dapat mencakup lintas mulai ulang. Penolakan akses menghapus snapshot yang terdampak. |
| Meningkatkan first paint | [Tata letak Lumen](../lumen/this-site.md#client-asset-url) dapat melakukan preload font dengan fingerprint dan berbagi URL CSS yang identik. Prism memosisikan halaman aktif di sidebar sebelum aktivasi. |
| Meninjau branch yang lebih baru | [Sematkan kedua revisi sumber](../omnitron/releases.md#published-source) untuk satu pembaruan. Checkout yang terdaftar tetap berada di tempatnya. |
| Memverifikasi bukti infrastruktur sebelumnya | [Pemeriksaan mount](../omnitron/backend-handoff.md#historical-mounts) dapat memvalidasi tanda terima historis yang lengkap menggunakan observasi Docker yang sama. Pengiriman native menganggarkan validasi arsip sekaligus ekstraksi. |

## Apa yang dirilis di 0.4.38 {#release-0-4-38}

| Tugas | Perubahan |
| --- | --- |
| Menginstal paket | Workstation dan CI dapat [mengunduh paket tanpa login](../getting-started/package-registry.md). Publikasi tetap memerlukan publisher terkelola. |
| Mengonfirmasi pengiriman event lokal | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) memungkinkan produsen menunggu listener langsung sebelum menandai item outbox sebagai terkirim. Konsumen tetap perlu menangani duplikat. |
| Memperbarui gateway | [Perubahan gateway](../omnitron/releases.md#prepare-gateway) yang telah ditinjau dapat menyiapkan satu modul OpenResty Lua yang ada di host yang kompatibel. Peninjauan mencakup worker yang berjalan, kedua tree, dan rilis pengembalian. |
| Menilai peluncuran yang gagal | Jalur deployment yang dipertahankan memeriksa hasil probe HTTP terbaru. Melihat kegagalan cache yang sama beberapa kali tidak dapat mengotorisasi rollback. |
| Memulihkan publikasi | Jika hanya rilis GitHub yang hilang, [verifikasi ruang kerja rilis asli](./contributing.md#browser-approval-for-a-package-batch) sebelum memperbaikinya. |

## Perubahan terbaru berdasarkan tugas {#recent-changes}

- **0.4.37** menjadikan pelestarian infrastruktur sebagai bawaan untuk pembaruan
  stack Xec. Gateway langsung yang ada dapat menyiapkan aset statis baru sebelum
  beralih. Periksa [penerimaan rilis](../omnitron/releases.md) terlebih dahulu.
- **0.4.35–0.4.36** menambahkan transisi SDK registri yang ditinjau serta persiapan
  snapshot rollback saat aplikasi terus berjalan.
- **0.4.32** menambahkan penyalinan sumber yang dapat diakses keyboard di Lumen. Netron
  React menambahkan penghapusan query dan pembersihan cache untuk tampilan yang terpasang.

## Apa yang dirilis di 0.4.17 {#release-0-4-17}

| Area | Apa yang berubah bagi Anda |
| --- | --- |
| Pemulihan akses | Pemilik instalasi dapat mendaftarkan passkey dan menyimpan kode sekali pakai secara offline. Aplikasi yang dipasangkan kemudian dapat mengganti kata sandi pemilik dan mencabut sesi sebelumnya. [Pemulihan pemilik](../omnitron/auth-rbac.md#installation-owner-recovery) |
| SDK Proyek | Sebuah rilis dapat mewajibkan arsip SDK yang di-commit bersama aplikasi. Setelah pengembangan lokal, pulihkan distribusi tersebut dengan `omnitron sdk vendored` dan verifikasi file yang terinstal dengan `omnitron sdk status`. [Pemilihan SDK](../omnitron/releases.md) |
| Penyimpanan objek | Penyalinan S3 mempertahankan key yang berisi Unicode, spasi, dan escape persen literal. [Operasi penyimpanan](../titan/modules/storage.md#operations) |

## Apa yang dirilis di 0.4.16 {#release-0-4-16}

| Area | Apa yang berubah bagi Anda |
| --- | --- |
| Deployment jarak jauh | Ketika koneksi terputus, controller dapat menggunakan hasil startup node penerima dan file yang telah diperiksa untuk mencoba lagi. Startup parsial melaporkan aplikasi yang sudah online. [Pemulihan deployment](../omnitron/releases.md) |
| Dokumentasi | Lumen mempertahankan header tabel dan perataan kolom di seluruh HTML, Markdown, dan PDF. Komentar kode tetap mudah dibaca di kedua tema. Breadcrumb mengikuti tema aktif sejak halaman pertama yang dirender. [Lumen](../lumen/architecture.md) |
| Aplikasi React | Prism mempertahankan state turunan (child state) saat daftar provider dibangun ulang. Netron mengisolasi sesi memori bawaan per klien dan menghormati penyimpanan browser eksplisit di klien React serta penyedia autentikasinya. [Netron untuk React](../frontend/netron/multi-backend.md) |
| Notifikasi | Menutup Rotif selama startup akan melepaskan publisher yang menunggu. Langganan multiproses mempertahankan pola saluran yang lengkap. [Notifikasi Titan](../titan/modules/notifications.mdx) |

## Apa yang dirilis di 0.4.15 {#release-0-4-15}

| Jika Anda ingin… | Mulai di sini |
| --- | --- |
| Bekerja dengan beberapa agen dalam satu proyek | Buat room, pilih pemimpin, dan hubungkan adaptor lokal. Anggota dapat berbagi catatan dan mengambil tugas. [Agent Studio](../omnitron/studio.md#team-room) |
| Mengotomatiskan suatu operasi | Gambar alur, pratinjau sampel event, dan tinjau revisi berikutnya sebelum aktivasi. Controller terdaftar lainnya dapat menerima draf tidak aktif untuk ditinjau sendiri. [Alur event](../omnitron/flows.md) |
| Mengetahui mengapa node memicu peringatan penyimpanan | Periksa observasi RAID dan NVMe pada node Linux yang melapor di Console. [Kesehatan penyimpanan host](../omnitron/diagnostics.md#host-storage-health) |
| Membangun situs dokumentasi | Lumen memberi jeda antarhalaman selama rendering paralel dan dapat menyajikan generasi yang dipublikasikan tanpa memuat renderer-nya. [Merender korpus besar](../lumen/architecture.md#rendering-a-large-corpus) |

Rilis ini juga mencakup pembaruan controller, retensi rilis, Netron React, dan Prism. Untuk daftar lengkap dan rilis sebelumnya, baca [changelog repositori](https://github.com/omnitron-dev/omni/blob/v0.4.43/CHANGELOG.md).

## Mencocokkan instalasi dengan sumbernya {#versioning-policy}

1. Periksa paket yang terinstal dengan `npm ls @omnitron-dev/titan`, atau ganti dengan paket yang digunakan aplikasi Anda.
2. Buka tag Git yang cocok. Manifesnya mendeklarasikan runtime yang didukung dan rentang peer dependency.
3. Untuk perubahan yang dijelaskan sebagai **main**, periksa commit yang disebutkan sebelum bergantung padanya. **Design proposal** mengidentifikasi spesifikasi dengan pekerjaan yang masih harus diimplementasikan.

### Bagaimana versi paket diselaraskan {#per-package-versioning}

Alur kerja rilis Xec mempromosikan catatan **Unreleased** yang telah ditulis ke bagian berversi saat menyiapkan rilis. Repositori menggunakan satu versi rilis untuk set yang dipublikasikan. Proyek independen seperti Xec dan Kysera memiliki riwayat rilis masing-masing. [Proses rilis](./contributing.md#release-process)

### Kompatibilitas pra-1.0 {#pre-10-exception}

Rilis minor pra-1.0 dapat mengubah kontrak publik. Periksa klien dan server Anda secara bersamaan saat meningkatkan layanan yang di-deploy secara independen.

## Merencanakan peningkatan {#upgrade-guides}

Baca entri changelog di antaranya, sematkan graf dependensi Anda, dan uji jalur yang digunakan proyek Anda. Pembaruan runtime juga memerlukan build aplikasi yang kompatibel dan jalur pemulihan yang teruji. [Kompatibilitas](../reference/compatibility.md) · [Pembaruan runtime](../omnitron/cli.md#local-runtime-updates)

### Mengidentifikasi perubahan yang memutus kompatibilitas {#breaking-change-communication}

Bandingkan kedua changelog yang diberi tag, deklarasi publik, dan catatan migrasi untuk jalur yang digunakan aplikasi Anda. [Panduan migrasi](../titan/migrations/index.md) menjelaskan transisi spesifik dan mengidentifikasi desain yang diusulkan.

### Memeriksa dukungan {#support-windows}

Untuk persyaratan runtime, lihat [Kompatibilitas](../reference/compatibility.md). [Kebijakan keamanan](./security.md#supported-versions) mengidentifikasi lini rilis yang didukung untuk laporan kerentanan.

## Mengikuti rilis {#subscribe-to-releases}

### Tanggal publikasi {#release-cadence}

Gunakan tag Git untuk menentukan tanggal rilis. [Registri paket](../getting-started/package-registry.md) mencatat waktu impor untuk arsip yang dimigrasikan. Periksa versi paket yang tepat dan integritasnya saat membandingkan rilis.

GitHub menyediakan [arsip rilis](https://github.com/omnitron-dev/omni/releases) dan [umpan Atom](https://github.com/omnitron-dev/omni/releases.atom). Untuk memeriksa paket secara independen, jalankan `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`.

### Referensi terkait {#see-also}

Temukan paket berdasarkan perannya di [indeks paket](../reference/packages.md), atau periksa simbol publik di [indeks API](../reference/api-index.mdx).

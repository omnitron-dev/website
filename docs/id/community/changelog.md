---
sidebar_position: 3
id: "id/community/changelog"
slug: "/id/docs/community/changelog"
title: "Catatan rilis"
description: "Apa saja yang dirilis di Omnitron, di mana menemukan kode sumber yang sesuai, dan cara merencanakan peningkatan."
locale: "id"
canonicalId: "community/changelog"
canonicalSha256: "86d8b82d626d596d"
---

# Catatan rilis {#release-notes}

[Indeks API](../reference/api-index.mdx) mencakup 35 paket dalam
[Omnitron 0.4.45](https://github.com/omnitron-dev/omni/tree/v0.4.45).
Halaman ini menyoroti perubahan yang memengaruhi penyiapan, kode aplikasi, dan operasional.
Untuk setiap rilis, lihat [changelog lengkap](https://github.com/omnitron-dev/omni/blob/v0.4.45/CHANGELOG.md).

## Apa yang dirilis di 0.4.45 {#where-to-find-release-notes}

| Area | Hal yang perlu diperiksa |
| --- | --- |
| Perketat admisi penyimpanan lokal, probe native, dan pemulihan Docker | [`omnitron storage roots`](../omnitron/cli.md#omnitron-doctor) dan [`@omnitron-dev/omnitron/storage-batch`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) / [`/runtime-space`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) membatasi pertumbuhan disk dan MinIO secara bersamaan dengan reservasi controller persisten; [`omnitron doctor --volumes-only` / `--compare-volumes`](../omnitron/cli.md#omnitron-doctor) memeriksa volume yang terpasang sesuai permintaan; probe Docker native (`probe-unverified`) serta **Check space** / **Not ready** di Console memverifikasi pemeriksaan kesehatan kontainer baru; pemulihan Docker exit-255 lokal dan [`stack revalidate --checkout-restart`](../omnitron/cli.md#stack-management) memulihkan gateway checkout. |
| Tambahkan kebijakan kapasitas klaster, penahanan penempatan Fleet, dan peningkatan alur kerja Console | [`IStackConfig.capacity`](../omnitron/configuration.md#istackconfig) dan [`omnitron topology capacity`](../omnitron/topology.md#cli-parity) menghitung anggaran replika serta menjeda pembaruan bergulir sebelum melampaui kapasitas cadangan. [`omnitron fleet list \| drain \| resume \| release-offline`](../omnitron/cluster.md#operations) mengelola penahanan penempatan exact-endpoint (`OmnitronFleet`: 9 metode). [Console](../omnitron/console.md) menambahkan grup dasbor **By project** yang dapat dilipat, tautan `?tab=` yang dapat di-bookmark di Settings dan Backups, pembaca riwayat metrik bersama, **Replica capacity**, **Remove registration**, **Releases → Prune** bercakupan dengan digest peninjauan, dan isolasi draf Studio per percakapan. |
| Satukan deployment tanpa pengawasan, peningkatan Linux langsung, dan reatestasi SDK | [`xec update deploy`](../community/contributing.md#managed-controller-updates) dan `xec update host-auto` mengoordinasikan penggantian sistem Linux cold A→C langsung (termasuk systemd 249 dan pemulihan `observe-prepare`/`observe` melalui `service system-preview` serta `fleet rollout system-preview`). [`omnitron sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) dan `sdk status --explain` mengonfirmasi peluncuran preserve serta suntingan `staticCheckoutFiles` pada tanda terima APFS-UUID. [`omnitron infra migrate --release --ledger`](../omnitron/migrations.md#preview-and-diagnosis) memvalidasi migrasi rilis lokal yang telah disiapkan, dan `--add-application` / `--return-expansion` mengaktifkan ekspansi aplikasi tunggal yang dapat dibalik. |
| Perketat failover, tenggat waktu, stream, metrik, penyimpanan, dan PM Titan | [`MultiBackendClient`](../titan/netron/multi-backend.md#failover) kini melakukan satu percobaan secara default dan memerlukan `hints.idempotent: true` per panggilan untuk failover; menambahkan `setBackendDraining`, `hints.signal`, dan `getBackendCallFailure`. Transport HTTP memberlakukan tenggat `min(requestTimeout, hints.timeout)` dengan `AbortSignal`, [`@omnitron-dev/titan-auth/preset/service-token`](../titan/modules/auth.mdx#server-to-server-http-reads) menambahkan token baca ES256 bercakupan metode, [`PreparedWork`](../titan/application/shutdown.md) membatasi `activation: 'after-ready'`, dan [`checkResponseCompatibility`](../titan/validation/contracts.md) memeriksa urutan peluncuran. [`titan-metrics`](../titan/modules/metrics.mdx) menambahkan `maxSeries` terbatas (`getSeriesStatus()`), `METRICS_POSTGRES_SCHEMA_V2`, anggaran label pra-buffer, dan hak akses `MetricsRpcService` yang diperketat; [`titan-storage`](../titan/modules/storage.md) memperbaiki propagasi galat `S3Adapter.exists()` serta menambahkan `AbortSignal` dan `getReadMetrics()`; [`titan-pm`](../titan/modules/pm.mdx) mengimplementasikan `heartbeat.maxMissed` dan serah terima unconfirmed-spawn; [`titan-notifications`](../titan/modules/notifications.mdx) menambahkan `NotificationWorkerService.onDestroy()`; [`titan-discovery`](../titan/modules/discovery.mdx) menutup Redis mandiri milik modul saat destroy. |
| Konfirmasi langganan Netron, revisi baca, dan perketat Prism/Lumen | [`netron-react`](../frontend/netron/react.md) menambahkan `QueryRead` (`lastReadRevision`, `isReadConfirmed`), observer `useQuery` nonaktif pasif tanpa `queryFn`, dan `useSubscription` WebSocket native terkonfirmasi (`status`, `generation`, `gap`, `onGap`, `backend`). [`netron-browser`](../frontend/netron/transports.md) menambahkan draining backend bernamakan, `HttpRefusalError`, framing `WebSocketPeer` posisional, dan pemilihan pemimpin multi-tab yang diperketat (serah terima `pagehide`/`freeze`, heartbeat, `fallback: 'single-tab'`). [`prism`](../frontend/prism/index.md) membatasi percobaan ulang HTTP default hanya pada metode aman (`GET`/`HEAD`/`OPTIONS`) dan menolak respons JSON yang tidak terbaca, mengekspor ulang `EmptyConfig`/`DashboardBlockLabels` dari `/blocks`, menambahkan `/components/field/upload`, `/components/image` (`ImageAction`), `PrismProvider.muiLocale`, `createPrismThemeWithLocale`, `Table.rowGroup`, `Tabs.compactBelow` responsif, `ConfirmDialog.mobileSheet`, `Markdown.math`, `placeMapLabels`, dan `SettingsDrawer.labels`. [`lumen-ui`](../lumen/this-site.md) memvalidasi jangkar pencarian dan menampilkan terjemahan bab yang hilang (`resolveSearchSelection`). |

## Apa yang dirilis di 0.4.44 {#release-0-4-44}

- **0.4.44** memperkenalkan reservasi batch penyimpanan lokal terbatas (`storage-batch`, `runtime-space`), `omnitron storage roots`, `omnitron fleet list/drain/resume/release-offline`, `omnitron topology capacity`, `omnitron sdk reattest`, `xec update deploy` / `host-auto` / `local-cleanup --installed`, `activation: 'after-ready'` (`PreparedWork`), `checkResponseCompatibility`, `@omnitron-dev/titan-auth/preset/service-token`, percobaan ulang HTTP Prism khusus metode aman, langganan WebSocket native terkonfirmasi, dan revisi `QueryRead`. **0.4.45** melengkapi jalur deployment Linux A→C langsung, migrasi rilis lokal yang disiapkan (`infra migrate --release --ledger`), tanda terima SDK UUID volume APFS macOS, pengelompokan **By project** serta diagnostik **Check space** / **Not ready** di Console, dan meningkatkan pin ruang kerja ke pnpm `12.31.0`, Xec `^0.13.11`, serta Kysera `0.10.8`.

## Apa yang dirilis di 0.4.43 {#release-0-4-43}

| Area | Hal yang perlu diperiksa |
| --- | --- |
| Perketat pemeriksaan kesehatan JSON-RPC Docker dan kredensial probe | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#health-checks-per-service) menambahkan opsi `boundedProbe`, `requireResult`, `probeNetrcFile`, dan `probeNetrcAuth` (`'basic' \| 'digest'`), yang dipasangkan dengan [`omnitron secret sync-probe-netrc`](../omnitron/cli.md#secrets-encrypted-at-rest). [`IStackInfraStatus`](../omnitron/infrastructure.md#container-state) melaporkan `startedAt` dan `healthCheck` (`{ completedAt, exitCode }`) yang difilter ke inkarnasi kontainer saat ini. |
| Batasi gerbang rilis, paralelkan retensi SDK, dan lacak baseline registri | [`omnitron.release.gateTimeoutMinutes`](../omnitron/releases.md#qualify-a-separate-working-copy) menetapkan tenggat waktu per gerbang (`1..1440` menit, default `120` menit) yang disematkan ke Git dan diperiksa ulang sebelum setiap gerbang. Retensi SDK menyalin dan melakukan hash secara paralel dengan output progres 2 detik, [`sdk status --stack`](../omnitron/cli.md#development-sdk) memverifikasi rantai pembaruan `local-sync` yang diterima (`registrySdk`), dan [serah terima backend](../omnitron/backend-handoff.md#replace-the-backend) memverifikasi baik artefak kandidat maupun rollback serta checkpoint `prepareBinding` guardian. |
| Susun perkakas MCP Lumen dan batalkan penyorotan/pemindaian usang | [`registerLumenMcp`](../lumen/overview.md#local-mcp-access) melampirkan perkakas dan sumber daya Lumen ke `McpServer` milik aplikasi dengan batas 128 elemen per perkakas dan rollback konflik atomik. [`highlightCode`](../lumen/authoring.md#programmatic-ast-and-ui) menerima `{ signal }`, `CodeBlock` membatalkan penyorotan yang tergantikan dan menciutkan ekor tanpa gaya, `DocumentCode` menyegarkan secara inkremental, dan [`LiveEditService.getLiveReviewOverview`](../titan/modules/lumen.mdx#durable-live-editing) menghentikan pemindaian SQL yang dibatalkan pada batas halaman. |
| Perketat jaminan cache, kesehatan, basis data, penjadwal, dan event Titan | [`HealthService`](../titan/modules/health.mdx#ttl-caching) menggabungkan pemeriksaan cache bersamaan per generasi dan mengisolasi probe driver DB/Redis yang terbengkalai. [`withTransactionRetry`](../titan/modules/database.mdx#transaction-context) membatasi transaksi bersarang/asing dan membatasi percobaan ulang finalisasi PostgreSQL hanya pada `40001`/`40P01` langsung. [`titan-scheduler`](../titan/modules/scheduler.mdx#ischedulermoduleoptions) menambahkan `context.preventRetry()`, `observerTimeout`, dan `maxPendingObservers`. [`MultiTierCache`](../titan/modules/cache.mdx#multi-tier-api--imultitiercachet-extends-icachet) menambahkan `getL2TagStats()`, penulisan luapan khusus L1 pada 50.000 pasangan tag, `IL2CacheAdapter.expiresAt`, write-back berseri dengan tenggat absolut, dan pemagaran dekorator. [`titan-events`](../titan/modules/events.mdx#acknowledged-delivery) mengambil cuplikan listener yang diakui setelah interceptor `before` serta memverifikasi versi `@omnitron-dev/eventemitter` yang cocok. |
| Isolasi pembacaan peramban sensitif dan perketat transport Netron | [`useSensitiveQuery`](../frontend/netron/react.md#usesensitivequery) (dan `useNetronSensitiveQuery` di `@omnitron-dev/prism/netron`) menghapus data pribadi secara sinkron saat `pagehide`, tab tersembunyi, atau blur jendela opsional serta tidak masuk ke dehidrasi SSR. [`RetryManager`](../frontend/netron/errors.md#retry-classification) default kini memerlukan `idempotent: true` untuk HTTP `429`, percobaan ulang autentikasi HTTP memerlukan `preRpc401` atau `idempotent: true`, [`parseRetryAfterMs` / `retryDelayFloorMs`](../reference/protocol.md#omnitron-devnetron-protocol) memberlakukan batas bawah `Retry-After`, dan [`@omnitron-dev/netron-browser/client/{backend,multi-backend}`](../frontend/netron/multi-backend.md#backend-pool-no-react) hanya memuat lambat transport yang dikonfigurasi. |
| Rampingkan bundel rute Prism dan tingkatkan aksesibilitas | Prism menambahkan sembilan subjalur terarah termasuk [`@omnitron-dev/prism/core/ltr`](../frontend/prism/theme.md#fixed-ltr-provider) dengan LTR tetap, [`/update-monitor`](../frontend/prism/components.md#update-notices) yang netral terhadap server dan [`/utils/format-crypto`](../frontend/prism/components.md#additional-exported-components), [`/components/markdown-view`](../frontend/prism/components.md#contentrenderer), [`/components/tiptap-renderer`](../frontend/prism/components.md#editor--tiptaprenderer), [`/components/editor/plain`](../frontend/prism/components.md#editor--tiptaprenderer), serta [`/components/emoji`](../frontend/prism/components.md#content); menambahkan [`ComparisonScale`](../frontend/prism/components.md#table) dan [`iconFocusRingProps`](../frontend/prism/theme.md#mixins); serta memuat lambat MapLibre, PMTiles, dan bidang `DateRangePicker` sesuai permintaan. |

## Apa yang dirilis di 0.4.42 {#release-0-4-42}

- Lumen menerapkan gaya yang dirender server sebelum komponen bersama menginisialisasi cache mereka. Contoh interaktif tetap dimuat sesuai permintaan.
- Netron React dan Prism dapat berbagi pembacaan bersamaan dalam cakupan akses eksplisit. Titan melaporkan penghitung admisi dan mengamati jendela percobaan ulang.
- Administrator dapat mengatur ulang metrik dan log operasional secara terpisah di CLI atau Console. [`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- Tinjau perubahan gateway lokal setelah cold start tanpa meluncurkan aplikasi. [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## Yang dirilis di 0.4.41 {#release-0-4-41}

| Tugas | Hal yang perlu diperiksa |
| --- | --- |
| Melakukan gladi resik migrasi PostgreSQL aditif dengan pemilik data independen | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) dan `OmnitronProject` (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`) memverifikasi rilis petahana, kandidat, dan rilis pengembalian yang kompatibel terhadap pemilik data PostgreSQL khusus (`OmnitronPreservedDataOwner`) dengan writer fencing, pemeriksaan partisi bulanan, serta tanda terima pemulihan yang tahan lama. [`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) menyiapkan pengembalian handler dengan SDK yang sama dan `reviewRegistryCliRelease` memverifikasi program migrasi registri historis. |
| Menjalankan pekerjaan PostgreSQL online di antara migrasi yang telah di-commit | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks) menambahkan callback `afterMigration` dan `afterMigrationPrefix` yang berbagi satu session advisory lock, `MigrationSqlClient` pinjaman, Kysely `db` pinjaman, dan `advisoryLockKey`; `HardenedMigrationRunner.upTo(target)` menerapkan prefiks inklusif. |
| Berkolaborasi pada dokumen live dan alur kerja peninjauan terstruktur | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) memperluas `LumenService` menjadi 38 metode RPC di seluruh 14 migrasi (`lumen_001`–`lumen_014`): pengeditan rentang dengan kursor yang dapat dilanjutkan, riwayat revisi dan pemulihan, diskusi berjangkar dan penyebutan, saran, rute/tahap/kuorum/pengingat/eskalasi/penyeimbangan ulang peninjauan bersyarat, aliran ikhtisar/analitik peninjauan, tanda terima baca kotak masuk pribadi, dan sinkronisasi seleksi Redis multi-instans (`createRedisLiveEditBus`). [Ruang kerja riset Prism](../frontend/prism/research.md) menambahkan `CollaborativeResearchEditor`, `ResearchArticle`, `ResearchComparison`, `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox`, persamaan/tabel TipTap visual, dan `useKnowledgeNavigation`. |
| Memetakan seleksi DOM ke sumber Markdown dan melacak alternatif pembuktian matematis | `@omnitron-dev/lumen-ast` menambahkan `projectTextRange` untuk proyeksi sumber-ke-teks UTF-16 yang presisi ([Penulisan](../lumen/authoring.md#programmatic-ast-and-ui)), dan `@omnitron-dev/lumen` menambahkan publikasi matematis `CorpusGraph` serta komputasi ulang dukungan multi-pembuktian ([Ikhtisar Lumen](../lumen/overview.md#mathematical-publications)). |
| Menghapus cache usang saat pencabutan akses | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) menghapus entri kueri reguler maupun infinite serta `keepPreviousData` pada respons final 401/403 dan membatalkan pembacaan yang tertunda pada `setError`; `@omnitron-dev/netron-browser/middleware` (dan `@omnitron-dev/prism/netron`) mengekspor `errorStatus` bersama `isAuthError`. |
| Melakukan triase peringatan, alur, kontainer, trace, dan dasbor di [Console](../omnitron/console.md) | Kotak masuk notifikasi peringatan dan alur terpadu (`OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead`, `daemon.inbox_changed`, Prism `NotificationCenter` dan `ReviewDialog`), penjaga revisi optimistis pada aturan peringatan (`expectedRevision`), pengikatan `expectedContainerId` untuk tindakan kontainer, navigasi Logs-to-Traces, pencarian proyek dan pipeline, kedaluwarsa kesiapan yang usang, serta pengeditan dasbor menggunakan keyboard. |

## Yang dirilis di 0.4.40 {#release-0-4-40}

| Tugas | Hal yang perlu diperiksa |
| --- | --- |
| Meninjau cadangan dan cakupan ruang kerja di [Console](../omnitron/console.md#backups) | Bilah sisi dan palet perintah mengelompokkan tugas controller dan proyek ke dalam lima bagian. Halaman **Backups** baru (`/backups`) menampilkan cakupan, catatan arsip yang dapat dicari, dan tanda terima operasi. Mengedit tujuan SSH node akan menghapus kredensial sebelumnya dan memerlukan pemilihan eksplisit. |
| Memuat ulang modul Lua gateway lokal | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) meninjau satu perubahan `lua/*.lua` antara dua commit Git terhadap file live yang terpasang dan memverifikasi worker OpenResty pengganti sambil mempertahankan kontainer. |
| Memulihkan unggahan gateway langsung yang ditolak | Penerima menulis arsip masuk sebagai akun layanan yang terdaftar (`0600`) dan memvalidasi identitas file sebelum publikasi. [Staging gateway](../omnitron/releases.md#prepare-gateway) mendukung satu kali percobaan ulang khusus aset statis yang ditinjau setelah penolakan. |
| Melanjutkan serah terima backend yang terputus | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) memeriksa aktivasi yang terputus secara baca-saja. Instalasi pengguna macOS terkelola memverifikasi supervisi yang telah dilepas muatannya dan mendukung [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement) setelah sumber yang dipulihkan keluar. |
| Membatasi penghentian bertahap di [Titan](../titan/application/shutdown.md#appstop-options) | `app.stop({ timeout })` langsung berbagi satu tenggat waktu monotonik di seluruh proses drain, hook, tugas penghentian, pembuangan sumber daya, penghentian Netron, dan handler pembersihan. |
| Menjaga fokus dan pengguliran tetap terprediksi di UI | [Prism `MobileSidenav`](../frontend/prism/layouts.md#behaviour) menutup laci dan melepaskan perangkap fokus serta kunci gulir saat tampilan desktop mengambil alih. [Grafik pengetahuan](../frontend/prism/components.md#knowledgegraph) melabeli dialog yang diperluas dari judulnya dan mengembalikan fokus ke Expand. [Tab Lumen](../lumen/architecture.md#static-html-and-selective-react-activation) mempertahankan panel yang sedang fokus tetap aktif selama hidrasi dan menunda penutupan panel saat pointer ditekan. |

## Yang dirilis di 0.4.39 {#release-0-4-39}

| Tugas | Hal yang perlu diperiksa |
| --- | --- |
| Melakukan commit [batch peristiwa Titan](../titan/modules/events.mdx#transactions) | Commit kini menunggu setiap konfirmasi penerimaan dan berhenti jika terjadi kegagalan. Gunakan setiap batch satu kali saja dan rekonsiliasi efek sebelumnya. |
| Mempertahankan pekerjaan yang belum disimpan tetap terbuka | [Pemberitahuan pembaruan Prism](../frontend/prism/components.md#update-notices) memisahkan build baru dari kegagalan pemuatan sumber daya. [Console](../omnitron/console.md#publishing-console-updates) menawarkan muat ulang sambil mempertahankan editor tetap terbuka. |
| Mendiagnosis restart | Gunakan [generasi peluncuran](../omnitron/console.md#which-launch) saat membaca kesiapan. Riwayat log dapat melintasi beberapa restart. Penolakan akses menghapus snapshot yang terdampak. |
| Meningkatkan first paint | [Tata letak Lumen](../lumen/this-site.md#client-asset-url) dapat melakukan preload font ber-fingerprint dan berbagi URL CSS yang identik. Prism memosisikan halaman aktif di bilah sisi sebelum aktivasi. |
| Meninjau branch yang lebih baru | [Sematkan kedua revisi sumber](../omnitron/releases.md#published-source) untuk satu pembaruan. Checkout yang terdaftar tetap berada di tempatnya. |
| Memverifikasi bukti infrastruktur sebelumnya | [Pemeriksaan mount](../omnitron/backend-handoff.md#historical-mounts) dapat memvalidasi tanda terima historis lengkap menggunakan pengamatan Docker yang sama. Pengiriman native menganggarkan validasi arsip sekaligus ekstraksi. |

## Yang dirilis di 0.4.38 {#release-0-4-38}

| Tugas | Perubahan |
| --- | --- |
| Memasang paket | Workstation dan CI dapat [mengunduh paket tanpa login](../getting-started/package-registry.md). Publikasi tetap memerlukan publisher terkelola. |
| Mengonfirmasi pengiriman peristiwa lokal | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) memungkinkan produser menunggu listener langsung sebelum menandai item outbox telah terkirim. Konsumen tetap perlu menangani duplikat. |
| Memperbarui gateway | [Perubahan gateway](../omnitron/releases.md#prepare-gateway) yang telah ditinjau dapat melakukan staging satu modul Lua OpenResty yang ada pada host yang kompatibel. Peninjauan mencakup worker yang berjalan, kedua tree, dan rilis pengembalian. |
| Menilai peluncuran yang gagal | Jalur deployment yang dipertahankan memeriksa hasil probe HTTP terbaru. Melihat kegagalan cache yang sama beberapa kali tidak dapat mengotorisasi rollback. |
| Memulihkan publikasi | Jika hanya rilis GitHub yang hilang, [verifikasi ruang kerja rilis asli](./contributing.md#browser-approval-for-a-package-batch) sebelum memperbaikinya. |

## Perubahan terbaru menurut tugas {#recent-changes}

- **0.4.37** menjadikan pelestarian infrastruktur sebagai bawaan untuk pembaruan
  stack Xec. Gateway langsung yang sudah ada dapat melakukan staging aset statis
  baru sebelum beralih. Periksa [penerimaan rilis](../omnitron/releases.md)
  terlebih dahulu.
- **0.4.35–0.4.36** menambahkan transisi SDK registri yang ditinjau dan
  persiapan snapshot rollback sementara aplikasi terus berjalan.
- **0.4.32** menambahkan penyalinan sumber yang dapat diakses keyboard di
  Lumen. Netron React menambahkan penghapusan kueri dan pembersihan cache untuk
  tampilan yang terpasang.

## Yang dirilis di 0.4.17 {#release-0-4-17}

| Area | Yang berubah untuk Anda |
| --- | --- |
| Pemulihan akses | Pemilik instalasi dapat mendaftarkan passkey dan menyimpan kode sekali pakai secara offline. Aplikasi yang dipasangkan kemudian dapat mengganti kata sandi pemilik dan mencabut sesi sebelumnya. [Pemulihan pemilik](../omnitron/auth-rbac.md#installation-owner-recovery) |
| SDK proyek | Sebuah rilis dapat mewajibkan arsip SDK yang di-commit bersama aplikasi. Setelah pengembangan lokal, pulihkan distribusi tersebut dengan `omnitron sdk vendored` dan verifikasi file yang terpasang dengan `omnitron sdk status`. [Pemilihan SDK](../omnitron/releases.md) |
| Penyimpanan objek | Penyalinan S3 mempertahankan kunci yang berisi Unicode, spasi, dan literal percent escapes. [Operasi penyimpanan](../titan/modules/storage.md#operations) |

## Yang dirilis di 0.4.16 {#release-0-4-16}

| Area | Yang berubah untuk Anda |
| --- | --- |
| Deployment jarak jauh | Ketika koneksi terputus, controller dapat menggunakan hasil startup node penerima dan file yang diperiksa untuk mencoba kembali. Startup parsial melaporkan aplikasi yang sudah online. [Pemulihan deployment](../omnitron/releases.md) |
| Dokumentasi | Lumen mempertahankan header tabel dan perataan kolom di seluruh HTML, Markdown, dan PDF. Komentar kode tetap mudah dibaca di kedua tema. Breadcrumb mengikuti tema aktif sejak halaman pertama yang dirender. [Lumen](../lumen/architecture.md) |
| Aplikasi React | Prism mempertahankan state anak saat daftar provider dibangun ulang. Netron mengisolasi sesi memori bawaan per klien dan mematuhi penyimpanan browser eksplisit dalam klien React serta provider autentikasinya. [Netron untuk React](../frontend/netron/multi-backend.md) |
| Notifikasi | Menutup Rotif saat startup akan melepaskan publisher yang menunggu. Langganan multiproses mempertahankan pola saluran yang lengkap. [Notifikasi Titan](../titan/modules/notifications.mdx) |

## Yang dirilis di 0.4.15 {#release-0-4-15}

| Jika Anda ingin… | Mulai di sini |
| --- | --- |
| Bekerja dengan beberapa agen dalam satu proyek | Buat ruangan, pilih pemimpin, dan hubungkan adapter lokal. Anggota dapat berbagi catatan dan mengambil tugas. [Agent Studio](../omnitron/studio.md#team-room) |
| Mengotomatiskan suatu operasi | Gambar sebuah alur, pratinjau sampel peristiwa, dan tinjau revisi berikutnya sebelum aktivasi. Controller lain yang terdaftar dapat menerima draf tidak aktif untuk ditinjau sendiri. [Alur peristiwa](../omnitron/flows.md) |
| Mencari tahu mengapa sebuah node memicu peringatan penyimpanan | Periksa pengamatan RAID dan NVMe node Linux yang melaporkan di Console. [Kesehatan penyimpanan host](../omnitron/diagnostics.md#host-storage-health) |
| Membangun situs dokumentasi | Lumen melakukan jeda (yield) antarhalaman selama rendering paralel dan dapat menyajikan generasi yang dipublikasikan tanpa memuat perendernya. [Merender korpus besar](../lumen/architecture.md#rendering-a-large-corpus) |

Rilis ini juga mencakup pembaruan controller, retensi rilis, Netron React, dan Prism. Untuk daftar lengkap dan rilis sebelumnya, baca [changelog repositori](https://github.com/omnitron-dev/omni/blob/v0.4.45/CHANGELOG.md).

## Cocokkan instalasi dengan sumbernya {#versioning-policy}

1. Periksa paket yang terpasang dengan `npm ls @omnitron-dev/titan`, atau ganti dengan paket yang digunakan aplikasi Anda.
2. Buka tag Git yang sesuai. Manifesnya mendeklarasikan runtime yang didukung dan rentang dependensi peer.
3. Untuk perubahan yang dijelaskan sebagai **main**, periksa commit yang disebutkan sebelum bergantung padanya. **Proposal desain** mengidentifikasi spesifikasi dengan pekerjaan yang masih harus diimplementasikan.

### Bagaimana versi paket diselaraskan {#per-package-versioning}

Alur kerja rilis Xec mempromosikan catatan **Unreleased** yang ditulis ke bagian berversi saat menyiapkan rilis. Repositori menggunakan satu versi rilis untuk kumpulan yang diterbitkan. Proyek independen seperti Xec dan Kysera memiliki riwayat rilisnya sendiri. [Proses rilis](./contributing.md#release-process)

### Kompatibilitas pra-1.0 {#pre-10-exception}

Rilis minor pra-1.0 dapat mengubah kontrak publik. Periksa klien dan server Anda bersama-sama saat memutakhirkan layanan yang di-deploy secara independen.

## Rencanakan pemutakhiran {#upgrade-guides}

Baca entri changelog di antaranya, sematkan grafik dependensi Anda, dan uji jalur yang digunakan proyek Anda. Pembaruan runtime juga memerlukan build aplikasi yang kompatibel dan jalur pemulihan yang telah diuji. [Kompatibilitas](../reference/compatibility.md) · [Pembaruan runtime](../omnitron/cli.md#local-runtime-updates)

### Identifikasi perubahan yang memutus kompatibilitas {#breaking-change-communication}

Bandingkan kedua changelog yang diberi tag, deklarasi publik, dan catatan migrasi untuk jalur yang digunakan aplikasi Anda. [Panduan migrasi](../titan/migrations/index.md) menjelaskan transisi spesifik dan mengidentifikasi desain yang diusulkan.

### Periksa dukungan {#support-windows}

Untuk persyaratan runtime, lihat [Kompatibilitas](../reference/compatibility.md). [Kebijakan keamanan](./security.md#supported-versions) mengidentifikasi lini rilis yang didukung untuk laporan kerentanan.

## Ikuti rilis {#subscribe-to-releases}

### Tanggal publikasi {#release-cadence}

Gunakan tag Git untuk menentukan tanggal rilis. [Registri paket](../getting-started/package-registry.md) mencatat waktu impor untuk arsip yang dimigrasikan. Periksa versi paket dan integritas yang tepat saat membandingkan rilis.

GitHub menyediakan [arsip rilis](https://github.com/omnitron-dev/omni/releases) dan [feed Atom](https://github.com/omnitron-dev/omni/releases.atom). Untuk memeriksa paket secara independen, jalankan `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`.

### Referensi terkait {#see-also}

Temukan paket berdasarkan perannya di [indeks paket](../reference/packages.md), atau periksa simbol publik di [indeks API](../reference/api-index.mdx).

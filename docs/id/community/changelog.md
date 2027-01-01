---
sidebar_position: 3
id: "id/community/changelog"
slug: "/id/docs/community/changelog"
title: "Catatan rilis"
description: "Apa saja yang dirilis di Omnitron, di mana menemukan sumber yang sesuai, dan bagaimana merencanakan pemutakhiran."
locale: "id"
canonicalId: "community/changelog"
canonicalSha256: "986bfe3c474ed634"
---

# Catatan rilis {#release-notes}

[Indeks API](../reference/api-index.mdx) mencakup 35 paket dalam
[Omnitron 0.4.46](https://github.com/omnitron-dev/omni/tree/v0.4.46).
Halaman ini menyoroti perubahan yang memengaruhi penyiapan, kode aplikasi, dan operasional.
Untuk setiap rilis, lihat [changelog lengkap](https://github.com/omnitron-dev/omni/blob/v0.4.46/CHANGELOG.md).

## Apa saja yang dirilis di 0.4.46 {#where-to-find-release-notes}

| Area | Hal yang perlu diperiksa |
| --- | --- |
| Mempertahankan persetujuan penyimpanan terbatas dan merekonsiliasi job yang terinterupsi | [`openStorageJournal` dan `bindStorageJob`](../omnitron/infrastructure.md#trusted-storage-jobs) pada `@omnitron-dev/omnitron/storage-batch` memungkinkan penjadwal tepercaya mempertahankan persetujuan terbatas yang disegel HMAC (default `1024` entri, kuota `25.75 MiB`, `StorageJournalFullError`), mereservasi kapasitas bersama dengan `observedSettlement: true` dan penyelesaian pasca-tulis terbaru (`settleStorage({ ticket, outcome, snapshot })`), memverifikasi pemilik saat ini sebelum penyelesaian, mempertahankan kelayakan penyelesaian jika akses kedaluwarsa pada pembacaan tanda terima akhir, dan memulihkan pekerjaan yang terinterupsi berdasarkan ID bisnis (`reconcile`). Memerlukan direktori POSIX `0700` privat dan mode defensif `node:sqlite` (baseline teruji: Node.js `24.13.0`, [kompatibilitas](../reference/compatibility.md)). |
| Melindungi cadangan virtual-host selama ingesti metrik dan membatasi scrape Prometheus | [`ControllerMetricsStorage`](../omnitron/observability.md#virtual-host-reserve-protection) memeriksa root penyimpanan `vm` dan `backing` serta mengurangi reservasi yang belum diselesaikan sebelum membuka transaksi tulis metrik PostgreSQL (mempertahankan cadangan ekstra `1/16` sementara retensi tetap berjalan), menyesuaikan irama arsip dengan histeresis `3×`/`2×` (`60 s` saat tertekan, `5 s` untuk scrape `/metrics` bersamaan dengan ruang sisa yang cukup), melaporkan `sampledOut` secara bersih di [`metricsStorageReading`](../omnitron/observability.md#metric-persistence-and-confirmation) tanpa peringatan, dan mengecualikan gauge scrape eksportir dari `getLatest()` / `getSnapshot()`. [`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx#buffered-collection-and-diagnostics) menambahkan `IMetricsStorage.archiveObservation?`, `MetricsStorageStatus.sampledOut?`, backoff percobaan ulang auto-flush terbatas hingga `flushInterval`, dan `SqlMetricsStorage.liveObservations()` / `acceptsSnapshotMetric()`. |
| Menyematkan tujuan S3 dan menegakkan tanda terima tulis/hapus yang tidak ambigu di `titan-storage` | [`@omnitron-dev/titan-storage`](../titan/modules/storage.md#pinning-an-s3-destination) menambahkan `S3Destination`, `S3Adapter.createVerified`, dan `assertDestination` untuk menyematkan bucket, origin HTTP/HTTPS eksplisit, region, dan mode pengalamatan sebelum setiap permintaan dan percobaan ulang; menambahkan [`PutOptions.singleAttempt`](../titan/modules/storage.md#single-attempt-s3-uploads) (`S3PutOutcomeUnknownError` pada kegagalan pasca-pengiriman yang ambigu, `S3PutAcknowledgementError` pada ETag yang hilang/kosong); serta menegakkan penghitungan key 1-ke-1 per batch secara ketat di [`S3Adapter.deleteMany`](../titan/modules/storage.md#bulk-deletion-receipts). |
| Memisahkan pembacaan awal, pembaruan, dan halaman kosong di `AdminDataTable` Prism | [`<AdminDataTable>`](../frontend/prism/components.md#admindatatable) menambahkan opsi opt-in `refreshing`, `loadingLabel`, `refreshingLabel`, `paginationLabels.emptyPage`, dan `paginationLabels.previousPage`: menjaga halaman tertunda tetap netral dengan menahan total prematur, menahan baris terkonfirmasi tetap baca-saja dengan `inert` ditambah pemblokiran portal fase-tangkapan selama pembaruan (mempertahankan `Tab`/`Escape`), mewajibkan pemanggil untuk mengosongkan baris dan beralih ke `loading` saat kueri atau cakupan berubah, serta mempertahankan navigasi mundur `Previous page` pada halaman berikutnya yang kosong. |
| Memverifikasi commit konsumen SHA-1/SHA-256 dan mempertahankan patch rollback Prism transisi pertama | [Transisi SDK dan `sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) memverifikasi ID objek Git konsumen lengkap dalam SHA-1 (40 heksadesimal) maupun SHA-256 (64 heksadesimal) sambil mempertahankan commit framework tetap SHA-1; transisi registri bercakupan pertama tanpa tanda terima SDK sebelumnya dapat mempertahankan satu patch `@omnitron-dev/prism` ter-commit yang persis untuk rollback (`plan.before.rollbackPatch` dan [`previousPrismLayout`](../omnitron/releases.md#validate-linked-source-checkouts) pada `@omnitron-dev/omnitron/source-layout`), dan entri paket lockfile khusus integritas dimodelkan secara eksplisit. |

## Apa saja yang dirilis di 0.4.45 {#release-0-4-45}

| Area | Hal yang perlu diperiksa |
| --- | --- |
| Memperkuat admisi penyimpanan lokal, probe native, dan pemulihan Docker | [`omnitron storage roots`](../omnitron/cli.md#omnitron-doctor) dan [`@omnitron-dev/omnitron/storage-batch`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) / [`/runtime-space`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) menggerbangi pertumbuhan disk dan MinIO bersamaan dengan reservasi pengontrol persisten; [`omnitron doctor --volumes-only` / `--compare-volumes`](../omnitron/cli.md#omnitron-doctor) memeriksa volume yang terpasang sesuai permintaan; probe Docker native (`probe-unverified`) serta **Check space** / **Not ready** Console memverifikasi pemeriksaan kesehatan kontainer baru; pemulihan exit-255 Docker lokal dan [`stack revalidate --checkout-restart`](../omnitron/cli.md#stack-management) memulihkan gateway checkout. |
| Menambahkan kebijakan kapasitas klaster, penahanan penempatan Fleet, dan peningkatan alur kerja Console | [`IStackConfig.capacity`](../omnitron/configuration.md#istackconfig) dan [`omnitron topology capacity`](../omnitron/topology.md#cli-parity) menghitung anggaran replika dan menjeda pembaruan bergulir sebelum melewati kapasitas cadangan. [`omnitron fleet list \| drain \| resume \| release-offline`](../omnitron/cluster.md#operations) mengelola penahanan penempatan endpoint persis (`OmnitronFleet`: 9 metode). [Console](../omnitron/console.md) menambahkan grup dasbor **By project** yang dapat diciutkan, tautan `?tab=` yang dapat di-bookmark di Settings dan Backups, pembaca riwayat metrik bersama, **Replica capacity**, **Remove registration**, **Releases → Prune** bercakupan dengan digest tinjauan, dan isolasi draf Studio per percakapan. |
| Menyatukan deployment tanpa pengawasan, pemutakhiran Linux langsung, dan reatestasi SDK | [`xec update deploy`](../community/contributing.md#managed-controller-updates) dan `xec update host-auto` mengoordinasikan penggantian sistem Linux A→C dingin secara langsung (termasuk systemd 249 serta pemulihan `observe-prepare`/`observe` melalui `service system-preview` dan `fleet rollout system-preview`). [`omnitron sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) dan `sdk status --explain` mengonfirmasi peluncuran yang dipertahankan serta pengeditan `staticCheckoutFiles` pada tanda terima APFS-UUID. [`omnitron infra migrate --release --ledger`](../omnitron/migrations.md#preview-and-diagnosis) memvalidasi migrasi rilis lokal yang telah disiapkan, dan `--add-application` / `--return-expansion` mengaktifkan ekspansi aplikasi tunggal yang dapat dibalikkan. |
| Memperketat failover, tenggat waktu, stream, metrik, penyimpanan, dan PM Titan | [`MultiBackendClient`](../titan/netron/multi-backend.md#failover) kini melakukan satu percobaan secara default dan memerlukan `hints.idempotent: true` per panggilan untuk failover; menambahkan `setBackendDraining`, `hints.signal`, dan `getBackendCallFailure`. Transport HTTP menegakkan tenggat waktu `min(requestTimeout, hints.timeout)` dengan `AbortSignal`, [`@omnitron-dev/titan-auth/preset/service-token`](../titan/modules/auth.mdx#server-to-server-http-reads) menambahkan token baca ES256 bercakupan metode, [`PreparedWork`](../titan/application/shutdown.md) menggerbangi `activation: 'after-ready'`, dan [`checkResponseCompatibility`](../titan/validation/contracts.md) memeriksa urutan rollout. [`titan-metrics`](../titan/modules/metrics.mdx) menambahkan `maxSeries` terbatas (`getSeriesStatus()`), `METRICS_POSTGRES_SCHEMA_V2`, anggaran label pra-buffer, dan grant `MetricsRpcService` yang diperkuat; [`titan-storage`](../titan/modules/storage.md) memperbaiki propagasi error `S3Adapter.exists()` serta menambahkan `AbortSignal` dan `getReadMetrics()`; [`titan-pm`](../titan/modules/pm.mdx) mengimplementasikan `heartbeat.maxMissed` dan serah terima spawn yang belum terkonfirmasi; [`titan-notifications`](../titan/modules/notifications.mdx) menambahkan `NotificationWorkerService.onDestroy()`; [`titan-discovery`](../titan/modules/discovery.mdx) menutup Redis mandiri milik modul saat dihancurkan. |
| Mengonfirmasi langganan Netron, revisi baca, dan memperkuat Prism/Lumen | [`netron-react`](../frontend/netron/react.md) menambahkan `QueryRead` (`lastReadRevision`, `isReadConfirmed`), observer `useQuery` pasif yang dinonaktifkan tanpa `queryFn`, dan `useSubscription` WebSocket native terkonfirmasi (`status`, `generation`, `gap`, `onGap`, `backend`). [`netron-browser`](../frontend/netron/transports.md) menambahkan pengosongan backend bernama, `HttpRefusalError`, pembingkaian `WebSocketPeer` posisional, dan pemilihan pemimpin multi-tab yang diperkuat (serah terima `pagehide`/`freeze`, heartbeat, `fallback: 'single-tab'`). [`prism`](../frontend/prism/index.md) membatasi percobaan ulang HTTP default hanya pada metode aman (`GET`/`HEAD`/`OPTIONS`) dan menolak respons JSON yang tidak terbaca, mengekspor ulang `EmptyConfig`/`DashboardBlockLabels` dari `/blocks`, menambahkan `/components/field/upload`, `/components/image` (`ImageAction`), `PrismProvider.muiLocale`, `createPrismThemeWithLocale`, `Table.rowGroup`, `Tabs.compactBelow` responsif, `ConfirmDialog.mobileSheet`, `Markdown.math`, `placeMapLabels`, dan `SettingsDrawer.labels`. [`lumen-ui`](../lumen/this-site.md) memvalidasi jangkar pencarian dan memunculkan terjemahan bab yang hilang (`resolveSearchSelection`). |

## Apa saja yang dirilis di 0.4.44 {#release-0-4-44}

- **0.4.44** memperkenalkan reservasi batch penyimpanan lokal terbatas (`storage-batch`, `runtime-space`), `omnitron storage roots`, `omnitron fleet list/drain/resume/release-offline`, `omnitron topology capacity`, `omnitron sdk reattest`, `xec update deploy` / `host-auto` / `local-cleanup --installed`, `activation: 'after-ready'` (`PreparedWork`), `checkResponseCompatibility`, `@omnitron-dev/titan-auth/preset/service-token`, percobaan ulang HTTP Prism khusus metode aman, langganan WebSocket native terkonfirmasi, dan revisi `QueryRead`. **0.4.45** menyelesaikan jalur deployment Linux A→C langsung, migrasi rilis lokal yang telah disiapkan (`infra migrate --release --ledger`), tanda terima SDK UUID volume APFS macOS, pengelompokan **By project** serta diagnostik **Check space** / **Not ready** Console, dan memutakhirkan pin workspace ke pnpm `12.31.0`, Xec `^0.13.11`, dan Kysera `0.10.8`.

## Yang dirilis di 0.4.43 {#release-0-4-43}

| Area | Yang perlu diperiksa |
| --- | --- |
| Memperkuat pemeriksaan kesehatan JSON-RPC Docker dan kredensial probe | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#health-checks-per-service) menambahkan opsi opt-in `boundedProbe`, `requireResult`, `probeNetrcFile`, dan `probeNetrcAuth` (`'basic' \| 'digest'`), yang dipasangkan dengan [`omnitron secret sync-probe-netrc`](../omnitron/cli.md#secrets-encrypted-at-rest). [`IStackInfraStatus`](../omnitron/infrastructure.md#container-state) melaporkan `startedAt` dan `healthCheck` (`{ completedAt, exitCode }`) yang difilter ke inkarnasi container saat ini. |
| Membatasi gerbang rilis, memparalelkan retensi SDK, dan melacak baseline registri | [`omnitron.release.gateTimeoutMinutes`](../omnitron/releases.md#qualify-a-separate-working-copy) menetapkan batas waktu per gerbang (`1..1440` menit, default `120` menit) yang disematkan ke Git dan diperiksa ulang sebelum setiap gerbang. Retensi SDK menyalin dan melakukan hashing secara paralel dengan output progres setiap 2 detik, [`sdk status --stack`](../omnitron/cli.md#development-sdk) memverifikasi rantai pembaruan `local-sync` yang diterima (`registrySdk`), dan [serah terima backend](../omnitron/backend-handoff.md#replace-the-backend) memverifikasi artefak kandidat maupun rollback serta checkpoint `prepareBinding` guardian. |
| Menyusun alat MCP Lumen dan membatalkan penyorotan/pemindaian yang usang | [`registerLumenMcp`](../lumen/overview.md#local-mcp-access) melampirkan alat dan sumber daya Lumen ke `McpServer` milik aplikasi dengan batas 128 elemen per alat dan rollback konflik secara atomik. [`highlightCode`](../lumen/authoring.md#programmatic-ast-and-ui) menerima `{ signal }`, `CodeBlock` membatalkan penyorotan yang tergantikan dan menciutkan bagian akhir tanpa gaya, `DocumentCode` menyegarkan secara inkremental, dan [`LiveEditService.getLiveReviewOverview`](../titan/modules/lumen.mdx#durable-live-editing) menghentikan pemindaian SQL yang dibatalkan pada batas halaman. |
| Memperketat jaminan cache, kesehatan, basis data, penjadwal, dan event Titan | [`HealthService`](../titan/modules/health.mdx#ttl-caching) menggabungkan pemeriksaan ber-cache secara bersamaan per generasi dan mengisolasi probe driver DB/Redis yang terbengkalai. [`withTransactionRetry`](../titan/modules/database.mdx#transaction-context) memagari transaksi bersarang/asing dan membatasi percobaan ulang finalisasi PostgreSQL hanya untuk kode langsung `40001`/`40P01`. [`titan-scheduler`](../titan/modules/scheduler.mdx#ischedulermoduleoptions) menambahkan `context.preventRetry()`, `observerTimeout`, dan `maxPendingObservers`. [`MultiTierCache`](../titan/modules/cache.mdx#multi-tier-api--imultitiercachet-extends-icachet) menambahkan `getL2TagStats()`, penulisan luapan khusus L1 pada 50.000 pasangan tag, `IL2CacheAdapter.expiresAt`, write-back berseri dengan batas waktu absolut, dan pemagaran dekorator. [`titan-events`](../titan/modules/events.mdx#acknowledged-delivery) mengambil snapshot listener yang diakui setelah interceptor `before` dan memverifikasi kecocokan versi `@omnitron-dev/eventemitter`. |
| Mengisolasi pembacaan sensitif di browser dan memperkuat transport Netron | [`useSensitiveQuery`](../frontend/netron/react.md#usesensitivequery) (dan `useNetronSensitiveQuery` di `@omnitron-dev/prism/netron`) menghapus data privat secara sinkron saat `pagehide`, tab tersembunyi, atau blur jendela opsional serta tidak ikut dalam dehidrasi SSR. [`RetryManager`](../frontend/netron/errors.md#retry-classification) default kini mewajibkan `idempotent: true` untuk HTTP `429`, percobaan ulang autentikasi HTTP mewajibkan `preRpc401` atau `idempotent: true`, [`parseRetryAfterMs` / `retryDelayFloorMs`](../reference/protocol.md#omnitron-devnetron-protocol) memberlakukan batas bawah `Retry-After`, dan [`@omnitron-dev/netron-browser/client/{backend,multi-backend}`](../frontend/netron/multi-backend.md#backend-pool-no-react) hanya memuat lambat (lazy-load) transport yang dikonfigurasi. |
| Merampingkan bundel rute Prism dan meningkatkan aksesibilitas | Prism menambahkan sembilan subjalur terarah termasuk [`@omnitron-dev/prism/core/ltr`](../frontend/prism/theme.md#fixed-ltr-provider) fixed-LTR, [`/update-monitor`](../frontend/prism/components.md#update-notices) dan [`/utils/format-crypto`](../frontend/prism/components.md#additional-exported-components) yang netral terhadap server, [`/components/markdown-view`](../frontend/prism/components.md#contentrenderer), [`/components/tiptap-renderer`](../frontend/prism/components.md#editor--tiptaprenderer), [`/components/editor/plain`](../frontend/prism/components.md#editor--tiptaprenderer), dan [`/components/emoji`](../frontend/prism/components.md#content); menambahkan [`ComparisonScale`](../frontend/prism/components.md#table) dan [`iconFocusRingProps`](../frontend/prism/theme.md#mixins); serta memuat lambat kolom MapLibre, PMTiles, dan `DateRangePicker` sesuai permintaan. |

## Yang dirilis di 0.4.42 {#release-0-4-42}

- Lumen menerapkan gaya hasil render server sebelum komponen bersama menginisialisasi cache-nya. Contoh interaktif tetap dimuat sesuai permintaan.
- Netron React dan Prism dapat berbagi pembacaan bersamaan dalam cakupan akses eksplisit. Titan melaporkan penghitung admisi dan mengamati jendela percobaan ulang.
- Administrator dapat mereset metrik dan log operasional secara terpisah di CLI atau Console. [`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- Tinjau perubahan gateway lokal setelah cold start tanpa meluncurkan aplikasi. [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## Yang dirilis di 0.4.41 {#release-0-4-41}

| Tugas | Yang perlu diperiksa |
| --- | --- |
| Melatih migrasi PostgreSQL aditif dengan pemilik data independen | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) dan `OmnitronProject` (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`) memverifikasi rilis petahana, kandidat, dan rilis kembali yang kompatibel terhadap pemilik data PostgreSQL khusus (`OmnitronPreservedDataOwner`) dengan pemagaran penulis, pemeriksaan partisi bulanan, dan tanda terima pemulihan yang tahan lama. [`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) menyiapkan pengembalian handler dengan SDK yang sama dan `reviewRegistryCliRelease` memverifikasi program migrasi registri historis. |
| Menjalankan pekerjaan PostgreSQL online di antara migrasi yang telah di-commit | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks) menambahkan callback `afterMigration` dan `afterMigrationPrefix` yang berbagi satu kunci penasihat sesi, `MigrationSqlClient` pinjaman, Kysely `db` pinjaman, dan `advisoryLockKey`; `HardenedMigrationRunner.upTo(target)` menerapkan prefiks inklusif. |
| Berkolaborasi pada dokumen langsung dan alur kerja peninjauan terstruktur | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) memperluas `LumenService` menjadi 38 metode RPC di 14 migrasi (`lumen_001`–`lumen_014`): pengeditan rentang dengan kursor yang dapat dilanjutkan, riwayat revisi dan pemulihan, diskusi berjangkar dan penyebutan, saran, rute/tahap/kuorum/pengingat/eskalasi/penyeimbangan ulang peninjauan bersyarat, aliran ikhtisar/analitik peninjauan, tanda terima baca kotak masuk pribadi, dan sinkronisasi pilihan Redis multi-instans (`createRedisLiveEditBus`). [Ruang kerja riset Prism](../frontend/prism/research.md) menambahkan `CollaborativeResearchEditor`, `ResearchArticle`, `ResearchComparison`, `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox`, persamaan/tabel TipTap visual, dan `useKnowledgeNavigation`. |
| Memetakan pilihan DOM ke sumber Markdown dan melacak alternatif pembuktian matematis | `@omnitron-dev/lumen-ast` menambahkan `projectTextRange` untuk proyeksi sumber-ke-teks UTF-16 yang presisi ([Penulisan](../lumen/authoring.md#programmatic-ast-and-ui)), dan `@omnitron-dev/lumen` menambahkan publikasi matematis `CorpusGraph` serta komputasi ulang dukungan multi-pembuktian ([Ikhtisar Lumen](../lumen/overview.md#mathematical-publications)). |
| Membersihkan cache usang saat pencabutan akses | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) menghapus entri kueri reguler maupun infinite serta `keepPreviousData` pada respons 401/403 final dan membatalkan pembacaan yang tertunda pada `setError`; `@omnitron-dev/netron-browser/middleware` (dan `@omnitron-dev/prism/netron`) mengekspor `errorStatus` bersama `isAuthError`. |
| Melakukan triase peringatan, alur, container, jejak, dan dasbor di [Console](../omnitron/console.md) | Kotak masuk notifikasi peringatan dan alur terpadu (`OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead`, `daemon.inbox_changed`, Prism `NotificationCenter`, dan `ReviewDialog`), penjaga revisi optimis pada aturan peringatan (`expectedRevision`), pengikatan `expectedContainerId` untuk tindakan container, navigasi Log-ke-Jejak, pencarian proyek dan pipeline, kedaluwarsa kesiapan usang, serta pengeditan dasbor dengan keyboard. |

## Yang dirilis di 0.4.40 {#release-0-4-40}

| Tugas | Yang perlu diperiksa |
| --- | --- |
| Meninjau cadangan dan cakupan ruang kerja di [Console](../omnitron/console.md#backups) | Bilah sisi dan palet perintah mengelompokkan tugas controller dan proyek ke dalam lima bagian. Halaman **Cadangan** (`/backups`) yang baru menampilkan cakupan, catatan arsip yang dapat dicari, dan tanda terima operasi. Mengedit tujuan SSH node akan menghapus kredensial sebelumnya dan memerlukan pemilihan eksplisit. |
| Memuat ulang modul Lua gateway lokal | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) meninjau satu perubahan `lua/*.lua` di antara dua commit Git terhadap file yang dipasang langsung dan memverifikasi worker OpenResty pengganti sambil mempertahankan container. |
| Memulihkan unggahan gateway langsung yang ditolak | Penerima menulis arsip masuk sebagai akun layanan terdaftar (`0600`) dan memvalidasi identitas file sebelum publikasi. [Penyiapan gateway](../omnitron/releases.md#prepare-gateway) mendukung satu kali percobaan ulang khusus statis yang ditinjau setelah penolakan. |
| Melanjutkan serah terima backend yang terganggu | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) memeriksa aktivasi yang terganggu dalam mode baca-saja. Instalasi pengguna macOS terkelola memverifikasi supervisi yang tidak dimuat dan mendukung [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement) setelah sumber yang dipulihkan keluar. |
| Membatasi penghentian bertahap di [Titan](../titan/application/shutdown.md#appstop-options) | Pemanggilan langsung `app.stop({ timeout })` berbagi satu batas waktu monotonik di seluruh pengurasan, hook, tugas penghentian, pembuangan, penghentian Netron, dan handler pembersihan. |
| Menjaga fokus dan pengguliran tetap terprediksi di UI | [`MobileSidenav` Prism](../frontend/prism/layouts.md#behaviour) menutup lacinya serta melepaskan perangkap fokus dan penguncian gulir saat tampilan desktop mengambil alih. [Grafik pengetahuan](../frontend/prism/components.md#knowledgegraph) melabeli dialog yang diperluas dari judulnya dan mengembalikan fokus ke Perluas. [Tab Lumen](../lumen/architecture.md#static-html-and-selective-react-activation) menjaga panel yang difokuskan tetap aktif selama hidrasi dan menunda penciutan panel saat penekanan pointer. |

## Yang dirilis di 0.4.39 {#release-0-4-39}

| Tugas | Yang perlu diperiksa |
| --- | --- |
| Melakukan commit pada [batch event Titan](../titan/modules/events.mdx#transactions) | Commit kini menunggu setiap pengakuan dan berhenti jika terjadi kegagalan. Gunakan setiap batch satu kali dan rekonsiliasikan efek sebelumnya. |
| Menjaga pekerjaan yang belum disimpan tetap terbuka | [Pemberitahuan pembaruan Prism](../frontend/prism/components.md#update-notices) memisahkan build baru dari pemuatan sumber daya yang gagal. [Console](../omnitron/console.md#publishing-console-updates) menawarkan muat ulang sambil mempertahankan editor. |
| Mendiagnosis mulai ulang (restart) | Gunakan [generasi peluncuran](../omnitron/console.md#which-launch) saat membaca kesiapan. Riwayat log dapat mencakup beberapa mulai ulang. Penolakan akses akan menghapus snapshot yang terpengaruh. |
| Meningkatkan first paint | [Tata letak Lumen](../lumen/this-site.md#client-asset-url) dapat melakukan pramuat font ber-fingerprint dan berbagi URL CSS yang identik. Prism memosisikan halaman aktif di bilah sisi sebelum aktivasi. |
| Meninjau branch yang lebih baru | [Sematkan kedua revisi sumber](../omnitron/releases.md#published-source) untuk satu pembaruan. Checkout yang terdaftar tetap di tempatnya. |
| Memverifikasi bukti infrastruktur sebelumnya | [Pemeriksaan mount](../omnitron/backend-handoff.md#historical-mounts) dapat memvalidasi tanda terima historis lengkap menggunakan observasi Docker yang sama. Pengiriman native mengalokasikan anggaran untuk validasi maupun ekstraksi arsip. |

## Apa yang dirilis di 0.4.38 {#release-0-4-38}

| Tugas | Perubahan |
| --- | --- |
| Memasang paket | Workstation dan CI dapat [mengunduh paket tanpa login](../getting-started/package-registry.md). Publikasi tetap memerlukan publisher terkelola. |
| Mengonfirmasi pengiriman event lokal | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) memungkinkan producer menunggu listener langsung sebelum menandai item outbox sebagai terkirim. Consumer tetap perlu menangani duplikat. |
| Memperbarui gateway | [Perubahan gateway](../omnitron/releases.md#prepare-gateway) yang telah ditinjau dapat menyiapkan satu modul Lua OpenResty yang sudah ada pada host yang kompatibel. Tinjauan tersebut mencakup worker yang berjalan, kedua tree, dan rilis pengembalian (return release). |
| Menilai peluncuran yang gagal | Jalur deployment yang dipertahankan memeriksa hasil probe HTTP terbaru. Melihat kegagalan cache yang sama beberapa kali tidak dapat mengotorisasi rollback. |
| Memulihkan publikasi | Jika hanya rilis GitHub yang hilang, [verifikasi workspace rilis asli](./contributing.md#browser-approval-for-a-package-batch) sebelum memperbaikinya. |

## Perubahan terbaru berdasarkan tugas {#recent-changes}

- **0.4.37** menjadikan pelestarian infrastruktur sebagai default untuk pembaruan
  stack Xec. Gateway langsung yang sudah ada dapat menyiapkan aset statis baru
  sebelum beralih. Periksa [admisi rilis](../omnitron/releases.md) terlebih dahulu.
- **0.4.35–0.4.36** menambahkan transisi SDK registri yang ditinjau serta persiapan
  snapshot rollback saat aplikasi terus berjalan.
- **0.4.32** menambahkan penyalinan sumber yang dapat diakses keyboard di Lumen. Netron
  React menambahkan penghapusan kueri dan pembersihan cache untuk tampilan yang terpasang.

## Apa yang dirilis di 0.4.17 {#release-0-4-17}

| Area | Apa yang berubah untuk Anda |
| --- | --- |
| Pemulihan akses | Pemilik instalasi dapat mendaftarkan passkey dan menyimpan kode sekali pakai secara offline. Aplikasi yang dipasangkan kemudian dapat mengganti kata sandi pemilik dan mencabut sesi sebelumnya. [Pemulihan pemilik](../omnitron/auth-rbac.md#installation-owner-recovery) |
| SDK proyek | Sebuah rilis dapat mewajibkan arsip SDK yang di-commit bersama aplikasi. Setelah pengembangan lokal, pulihkan distribusi tersebut dengan `omnitron sdk vendored` dan verifikasi file yang terpasang dengan `omnitron sdk status`. [Pemilihan SDK](../omnitron/releases.md) |
| Penyimpanan objek | Salinan S3 mempertahankan key yang berisi Unicode, spasi, dan escape persen literal. [Operasi penyimpanan](../titan/modules/storage.md#operations) |

## Apa yang dirilis di 0.4.16 {#release-0-4-16}

| Area | Apa yang berubah untuk Anda |
| --- | --- |
| Deployment jarak jauh | Ketika koneksi terputus, controller dapat menggunakan hasil startup node penerima dan file yang diperiksa untuk mencoba kembali. Startup parsial melaporkan aplikasi yang sudah online. [Pemulihan deployment](../omnitron/releases.md) |
| Dokumentasi | Lumen mempertahankan header tabel dan perataan kolom di seluruh HTML, Markdown, dan PDF. Komentar kode tetap terbaca di kedua tema. Breadcrumb mengikuti tema aktif sejak halaman pertama yang dirender. [Lumen](../lumen/architecture.md) |
| Aplikasi React | Prism mempertahankan state turunan ketika daftar provider dibangun ulang. Netron mengisolasi sesi memori default per klien dan menghormati penyimpanan browser eksplisit pada klien React dan provider autentikasinya. [Netron untuk React](../frontend/netron/multi-backend.md) |
| Notifikasi | Menutup Rotif selama startup akan melepaskan publisher yang menunggu. Langganan multi-proses mempertahankan pola channel yang lengkap. [Notifikasi Titan](../titan/modules/notifications.mdx) |

## Apa yang dirilis di 0.4.15 {#release-0-4-15}

| Jika Anda ingin… | Mulai di sini |
| --- | --- |
| Bekerja dengan beberapa agen dalam satu proyek | Buat ruang (room), pilih pemimpin, dan hubungkan adapter lokal. Anggota dapat berbagi catatan dan mengambil tugas. [Agent Studio](../omnitron/studio.md#team-room) |
| Mengotomatiskan operasi | Gambar alur (flow), pratinjau sampel event, dan tinjau revisi berikutnya sebelum aktivasi. Controller terdaftar lainnya dapat menerima draf tidak aktif untuk ditinjau sendiri. [Alur event](../omnitron/flows.md) |
| Mencari tahu mengapa sebuah node memunculkan peringatan penyimpanan | Periksa observasi RAID dan NVMe node Linux yang melapor di Console. [Kesehatan penyimpanan host](../omnitron/diagnostics.md#host-storage-health) |
| Membangun situs dokumentasi | Lumen melakukan yield di antara halaman selama rendering paralel dan dapat menyajikan generasi yang dipublikasikan tanpa memuat renderer-nya. [Merender korpus besar](../lumen/architecture.md#rendering-a-large-corpus) |

Rilis ini juga mencakup pembaruan controller, retensi rilis, Netron React, dan Prism. Untuk daftar lengkap dan rilis sebelumnya, baca [changelog repositori](https://github.com/omnitron-dev/omni/blob/v0.4.46/CHANGELOG.md).

## Mencocokkan instalasi dengan sumbernya {#versioning-policy}

1. Periksa paket yang terpasang dengan `npm ls @omnitron-dev/titan`, atau ganti dengan paket yang digunakan aplikasi Anda.
2. Buka tag Git yang cocok. Manifesnya mendeklarasikan runtime yang didukung dan rentang peer dependency.
3. Untuk perubahan yang dideskripsikan sebagai **main**, periksa commit yang disebutkan sebelum bergantung padanya. **Design proposal** mengidentifikasi spesifikasi dengan pekerjaan yang masih perlu diimplementasikan.

### Bagaimana versi paket diselaraskan {#per-package-versioning}

Alur kerja rilis Xec mempromosikan catatan **Unreleased** yang telah ditulis ke bagian berversi saat menyiapkan rilis. Repositori menggunakan satu versi rilis untuk seluruh rangkaian yang dipublikasikan. Proyek independen seperti Xec dan Kysera memiliki riwayat rilisnya masing-masing. [Proses rilis](./contributing.md#release-process)

### Kompatibilitas pra-1.0 {#pre-10-exception}

Rilis minor pra-1.0 dapat mengubah kontrak publik. Periksa klien dan server Anda secara bersamaan saat melakukan upgrade layanan yang di-deploy secara independen.

## Merencanakan upgrade {#upgrade-guides}

Baca entri changelog di antaranya, sematkan grafik dependensi Anda, dan uji jalur yang digunakan proyek Anda. Pembaruan runtime juga memerlukan build aplikasi yang kompatibel dan jalur pemulihan yang teruji. [Kompatibilitas](../reference/compatibility.md) · [Pembaruan runtime](../omnitron/cli.md#local-runtime-updates)

### Mengidentifikasi perubahan yang memutus kompatibilitas {#breaking-change-communication}

Bandingkan dua changelog yang diberi tag, deklarasi publik, dan catatan migrasi untuk jalur yang digunakan aplikasi Anda. [Panduan migrasi](../titan/migrations/index.md) menjelaskan transisi spesifik dan mengidentifikasi desain yang diusulkan.

### Memeriksa dukungan {#support-windows}

Untuk persyaratan runtime, lihat [Kompatibilitas](../reference/compatibility.md). [Kebijakan keamanan](./security.md#supported-versions) mengidentifikasi lini rilis yang didukung untuk laporan kerentanan.

## Mengikuti rilis {#subscribe-to-releases}

### Tanggal publikasi {#release-cadence}

Gunakan tag Git untuk menentukan tanggal rilis. [Registri paket](../getting-started/package-registry.md) mencatat waktu impor untuk arsip yang dimigrasikan. Periksa versi paket dan integritas yang tepat saat membandingkan rilis.

GitHub menyediakan [arsip rilis](https://github.com/omnitron-dev/omni/releases) dan [feed Atom](https://github.com/omnitron-dev/omni/releases.atom). Untuk memeriksa paket secara independen, jalankan `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`.

### Referensi terkait {#see-also}

Temukan paket berdasarkan perannya di [indeks paket](../reference/packages.md), atau periksa simbol publik di [indeks API](../reference/api-index.mdx).

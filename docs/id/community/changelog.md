---
sidebar_position: 3
id: "id/community/changelog"
slug: "/id/docs/community/changelog"
title: "Catatan rilis"
description: "Apa yang dirilis di Omnitron, di mana menemukan sumber yang sesuai, dan cara merencanakan pembaruan."
locale: "id"
canonicalId: "community/changelog"
canonicalSha256: "35f820b20447d842"
---

# Catatan rilis {#release-notes}

[Indeks API](../reference/api-index.mdx) mencakup 35 paket di
[Omnitron 0.4.47](https://github.com/omnitron-dev/omni/tree/v0.4.47).
Halaman ini menyoroti perubahan yang memengaruhi penyiapan, kode aplikasi, dan operasional.
Untuk setiap rilis, lihat [changelog lengkap](https://github.com/omnitron-dev/omni/blob/v0.4.47/CHANGELOG.md).

## Apa yang dirilis di 0.4.47 {#where-to-find-release-notes}

| Area | Hal yang perlu diperiksa |
| --- | --- |
| Tarik pekerjaan penyimpanan yang belum diklaim, pulihkan commit yang terbukti, dan pagari serah terima | [`TrustedJournal`](../omnitron/infrastructure.md#trusted-storage-jobs) pada `@omnitron-dev/omnitron/storage-batch` menambahkan `declineReady` (mentransisikan pekerjaan `'ready'` yang belum diklaim ke `'withdrawn'` secara atomik dan mengonfirmasi penyelesaian `declined-ready`) serta `recoverCommitted` (penyelesaian percobaan tunggal setelah kehilangan pemilik yang terpagar yang tidak terduga di bawah izin eksekusi yang lebih baru secara ketat). `runStorageBatch` / `bindStorageJob` memverifikasi `jobVersion`, `withdrawalDigest`, dan `outstandingTopology` yang dipersistensikan melalui `storageStatus` sebelum eksekusi, dan daemon mengosongkan penahanan penyimpanan yang belum diselesaikan (`StorageAdmission.assertDrained()`) sebelum serah terima atau restart. |
| Tambahkan pemindaian prefiks S3 terbatas, penghapusan versi percobaan tunggal, dan verifikasi rute | [`@omnitron-dev/titan-storage`](../titan/modules/storage.md) menambahkan [`S3Adapter#scanPrefix`](../titan/modules/storage.md#bounded-prefix-inventory) (inventaris `ListObjectsV2` terbatas tanpa cache yang gagal pada halaman tidak lengkap atau kesalahan pengurutan), [`S3Adapter#deleteVersionOnce`](../titan/modules/storage.md#single-attempt-version-deletion) (`S3DeleteVersionOutcomeUnknownError` pada penghapusan yang tidak terkonfirmasi; tidak pernah kembali ke penghapusan berbasis kunci saja), serta pemeriksaan kunci/metode/jalur/host tujuan tersemat yang diperketat pada `PUT`, `HEAD`, dan `GET` percobaan tunggal. |
| Siapkan dan alihkan layanan manajer pengguna Linux dalam satu tinjauan Fleet | [`omnitron service` / `omnitron fleet rollout`](../omnitron/cli.md#fleet-operations) menambahkan operasi `user-operator`, `user-pair-prepare`, `user-pair-import`, dan `user-pair` (didukung oleh RPC admin `OmnitronNodes` dan `stack maintenance --user-hold`), sementara [`xec host-operator --user-pair` dan `xec update deploy`](../omnitron/cluster.md) mengoordinasikan penyiapan backend `kind: 'user'` dan serah terima manajer pengguna residen dalam satu tinjauan deployment (`verifyManagedBoot`), ditambah `fleet rollout system-transition observe-external` dan `xec update supersede-deploy` untuk merekonsiliasi instalasi yang diterima secara independen. |
| Gunakan kembali runtime lokal terverifikasi, build inkremental, dan arsip SDK bersama | Perubahan khusus pengontrol mempertahankan kunci build Turbo yang tidak terkait tetap utuh (`OMNITRON_DEV_BUILD_ENV` memasukkan variabel env build tambahan ke daftar izin), `xec update local-auto` menggunakan kembali rencana `--dry-run` yang terverifikasi, `copyRuntimeTree` menjalankan penyalinan paket independen secara tumpang tindih dan mempertahankan biner Node 22, [image pemulihan SDK](../omnitron/releases.md#local-sdk-development-and-registry-deployments) melakukan streaming `>= 8 MiB` `node_modules` sebagai arsip format-1 terindeks dengan verifikasi arsip bersama di seluruh pembaca, dan build native GitHub diunduh dalam rentang terbatas (`xec update fetch --baseline-catalog`). |
| Perketat penjagaan fokus/paginasi/konfirmasi Prism dan rekonsiliasi rollout Console | [Prism](../frontend/prism/components.md) membungkus `Select`/`TextField` dan `Field.Select` untuk mereset fokus menu saat dibuka kembali dengan cepat tanpa memasang ulang, mempertahankan fokus baris berkunci di seluruh pembaruan `AdminDataTable`, menyembunyikan pemilih ukuran halaman saat bersifat tetap (`usePageSizeOptions`), dan menjaga `ConfirmDialog` secara sinkron terhadap pengiriman/penutupan duplikat. [Console](../omnitron/console.md) mencatat penanda pengiriman per tab untuk memblokir deploy/rollout duplikat, melakukan polling peluncuran yang belum terkonfirmasi tanpa mengirim ulang perintah mulai, melaporkan `preflightSelectionRevision`, dan menjaga halaman Pipelines sebelumnya tetap dapat diakses saat pemuatan gagal. |

## Apa yang dirilis di 0.4.46 {#release-0-4-46}

| Area | Hal yang perlu diperiksa |
| --- | --- |
| Persistensikan persetujuan penyimpanan terbatas dan rekonsiliasi pekerjaan yang terganggu | [`openStorageJournal` dan `bindStorageJob`](../omnitron/infrastructure.md#trusted-storage-jobs) pada `@omnitron-dev/omnitron/storage-batch` memungkinkan penjadwal tepercaya mempersistensikan persetujuan terbatas bersegel HMAC (default `1024` entri, kuota `25.75 MiB`, `StorageJournalFullError`), mencadangkan kapasitas bersama dengan `observedSettlement: true` dan penyelesaian pasca-tulis terbaru (`settleStorage({ ticket, outcome, snapshot })`), memverifikasi pemilik saat ini sebelum penyelesaian, mempertahankan kelayakan penyelesaian jika akses kedaluwarsa saat pembacaan tanda terima akhir, dan memulihkan pekerjaan yang terganggu berdasarkan ID bisnis (`reconcile`). Memerlukan direktori POSIX `0700` privat dan mode defensif `node:sqlite` (baseline teruji: Node.js `24.13.0`, [kompatibilitas](../reference/compatibility.md)). |
| Lindungi cadangan host virtual selama penyerapan metrik dan batasi scrape Prometheus | [`ControllerMetricsStorage`](../omnitron/observability.md#virtual-host-reserve-protection) memeriksa root penyimpanan `vm` dan `backing` serta mengurangi reservasi yang belum diselesaikan sebelum membuka transaksi tulis metrik PostgreSQL (mempertahankan cadangan ekstra `1/16` selama retensi tetap berjalan), mengadaptasi irama arsip dengan histeresis `3×`/`2×` (`60 s` di bawah tekanan, `5 s` untuk scrape `/metrics` konkuren dengan ruang longgar yang memadai), melaporkan `sampledOut` secara bersih di [`metricsStorageReading`](../omnitron/observability.md#metric-persistence-and-confirmation) tanpa peringatan, dan mengecualikan gauge scrape eksportir dari `getLatest()` / `getSnapshot()`. [`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx#buffered-collection-and-diagnostics) menambahkan `IMetricsStorage.archiveObservation?`, `MetricsStorageStatus.sampledOut?`, backoff percobaan ulang auto-flush terbatas hingga `flushInterval`, dan `SqlMetricsStorage.liveObservations()` / `acceptsSnapshotMetric()`. |
| Sematkan tujuan S3 dan terapkan tanda terima tulis/hapus yang tidak ambigu di `titan-storage` | [`@omnitron-dev/titan-storage`](../titan/modules/storage.md#pinning-an-s3-destination) menambahkan `S3Destination`, `S3Adapter.createVerified`, dan `assertDestination` untuk menyematkan bucket, asal HTTP/HTTPS eksplisit, wilayah, dan mode pengalamatan sebelum setiap permintaan dan percobaan ulang; menambahkan [`PutOptions.singleAttempt`](../titan/modules/storage.md#single-attempt-s3-uploads) (`S3PutOutcomeUnknownError` pada kegagalan pasca-pengiriman yang ambigu, `S3PutAcknowledgementError` pada ETag yang hilang/kosong); serta menerapkan penghitungan kunci per-batch 1-banding-1 yang ketat di [`S3Adapter.deleteMany`](../titan/modules/storage.md#bulk-deletion-receipts). |
| Pisahkan pembacaan awal, pembaruan, dan halaman kosong di Prism `AdminDataTable` | [`<AdminDataTable>`](../frontend/prism/components.md#admindatatable) menambahkan `refreshing`, `loadingLabel`, `refreshingLabel`, `paginationLabels.emptyPage`, dan `paginationLabels.previousPage` secara opt-in: menjaga halaman tertunda tetap netral dengan menahan total prematur, menjaga baris terkonfirmasi tetap baca-saja dengan `inert` ditambah pemblokiran portal fase-tangkapan selama pembaruan (mempertahankan `Tab`/`Escape`), mewajibkan pemanggil untuk membersihkan baris dan beralih ke `loading` saat kueri atau cakupan berubah, serta mempertahankan navigasi mundur `Previous page` pada halaman berikutnya yang kosong. |
| Verifikasi commit konsumen SHA-1/SHA-256 dan pertahankan patch rollback Prism transisi pertama | [Transisi SDK dan `sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) memverifikasi ID objek Git konsumen lengkap dalam SHA-1 (40 heksa) maupun SHA-256 (64 heksa) sambil mempertahankan commit kerangka kerja tetap SHA-1; transisi registri bercakupan pertama tanpa tanda terima SDK sebelumnya dapat mempertahankan satu patch `@omnitron-dev/prism` ter-commit yang persis untuk rollback (`plan.before.rollbackPatch` dan [`previousPrismLayout`](../omnitron/releases.md#validate-linked-source-checkouts) pada `@omnitron-dev/omnitron/source-layout`), dan entri paket lockfile khusus-integritas dimodelkan secara eksplisit. |

## Apa yang dirilis di 0.4.45 {#release-0-4-45}

| Area | Hal yang perlu diperiksa |
| --- | --- |
| Perketat admisi penyimpanan lokal, probe native, dan pemulihan Docker | [`omnitron storage roots`](../omnitron/cli.md#omnitron-doctor) dan [`@omnitron-dev/omnitron/storage-batch`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) / [`/runtime-space`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) membatasi pertumbuhan disk dan MinIO secara konkuren dengan reservasi controller persisten; [`omnitron doctor --volumes-only` / `--compare-volumes`](../omnitron/cli.md#omnitron-doctor) memeriksa volume yang ter-mount sesuai permintaan; probe Docker native (`probe-unverified`) serta **Check space** / **Not ready** di Console memverifikasi pemeriksaan kesehatan kontainer baru; pemulihan Docker lokal exit-255 dan [`stack revalidate --checkout-restart`](../omnitron/cli.md#stack-management) memulihkan gateway checkout. |
| Tambahkan kebijakan kapasitas kluster, penahanan penempatan Fleet, dan peningkatan alur kerja Console | [`IStackConfig.capacity`](../omnitron/configuration.md#istackconfig) dan [`omnitron topology capacity`](../omnitron/topology.md#cli-parity) menghitung anggaran replika dan menjeda pembaruan bergulir sebelum melewati kapasitas cadangan. [`omnitron fleet list \| drain \| resume \| release-offline`](../omnitron/cluster.md#operations) mengelola penahanan penempatan endpoint persis (`OmnitronFleet`: 9 metode). [Console](../omnitron/console.md) menambahkan grup dasbor **By project** yang dapat dilipat, tautan `?tab=` yang dapat di-bookmark di Settings dan Backups, pembaca riwayat metrik bersama, **Replica capacity**, **Remove registration**, **Releases → Prune** berlingkup dengan ringkasan tinjauan, serta isolasi draf Studio per percakapan. |
| Satukan deployment tanpa pengawasan, upgrade Linux langsung, dan reattestasi SDK | [`xec update deploy`](../community/contributing.md#managed-controller-updates) dan `xec update host-auto` mengoordinasikan penggantian sistem Linux cold A→C secara langsung (termasuk systemd 249 dan pemulihan `observe-prepare`/`observe` melalui `service system-preview` dan `fleet rollout system-preview`). [`omnitron sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) dan `sdk status --explain` mengonfirmasi peluncuran yang dipertahankan serta pengeditan `staticCheckoutFiles` pada tanda terima APFS-UUID. [`omnitron infra migrate --release --ledger`](../omnitron/migrations.md#preview-and-diagnosis) memvalidasi migrasi rilis lokal yang telah disiapkan, dan `--add-application` / `--return-expansion` memungkinkan ekspansi aplikasi tunggal yang dapat dibalik. |
| Perketat failover Titan, tenggat waktu, stream, metrik, penyimpanan, dan PM | [`MultiBackendClient`](../titan/netron/multi-backend.md#failover) kini melakukan satu kali percobaan secara default dan mewajibkan `hints.idempotent: true` per panggilan untuk failover; menambahkan `setBackendDraining`, `hints.signal`, dan `getBackendCallFailure`. Transpor HTTP memberlakukan tenggat `min(requestTimeout, hints.timeout)` dengan `AbortSignal`, [`@omnitron-dev/titan-auth/preset/service-token`](../titan/modules/auth.mdx#server-to-server-http-reads) menambahkan token baca ES256 berlingkup metode, [`PreparedWork`](../titan/application/shutdown.md) membatasi `activation: 'after-ready'`, dan [`checkResponseCompatibility`](../titan/validation/contracts.md) memeriksa urutan peluncuran. [`titan-metrics`](../titan/modules/metrics.mdx) menambahkan `maxSeries` terbatas (`getSeriesStatus()`), `METRICS_POSTGRES_SCHEMA_V2`, anggaran label pra-buffer, dan hak akses `MetricsRpcService` yang diperketat; [`titan-storage`](../titan/modules/storage.md) memperbaiki propagasi error `S3Adapter.exists()` serta menambahkan `AbortSignal` dan `getReadMetrics()`; [`titan-pm`](../titan/modules/pm.mdx) mengimplementasikan `heartbeat.maxMissed` dan serah terima spawn yang belum terkonfirmasi; [`titan-notifications`](../titan/modules/notifications.mdx) menambahkan `NotificationWorkerService.onDestroy()`; [`titan-discovery`](../titan/modules/discovery.mdx) menutup Redis mandiri milik modul saat destroy. |
| Konfirmasi langganan Netron, revisi pembacaan, dan perketat Prism/Lumen | [`netron-react`](../frontend/netron/react.md) menambahkan `QueryRead` (`lastReadRevision`, `isReadConfirmed`), observer `useQuery` nonaktif pasif tanpa `queryFn`, dan `useSubscription` WebSocket native terkonfirmasi (`status`, `generation`, `gap`, `onGap`, `backend`). [`netron-browser`](../frontend/netron/transports.md) menambahkan pengurasan backend bernama, `HttpRefusalError`, framing `WebSocketPeer` posisional, dan pemilihan leader multi-tab yang diperketat (serah terima `pagehide`/`freeze`, heartbeat, `fallback: 'single-tab'`). [`prism`](../frontend/prism/index.md) membatasi percobaan ulang HTTP default hanya pada metode aman (`GET`/`HEAD`/`OPTIONS`) dan menolak respons JSON yang tidak dapat dibaca, mengekspor ulang `EmptyConfig`/`DashboardBlockLabels` dari `/blocks`, menambahkan `/components/field/upload`, `/components/image` (`ImageAction`), `PrismProvider.muiLocale`, `createPrismThemeWithLocale`, `Table.rowGroup`, `Tabs.compactBelow` responsif, `ConfirmDialog.mobileSheet`, `Markdown.math`, `placeMapLabels`, dan `SettingsDrawer.labels`. [`lumen-ui`](../lumen/this-site.md) memvalidasi jangkar pencarian dan menampilkan terjemahan bab yang belum tersedia (`resolveSearchSelection`). |

## Apa yang dirilis di 0.4.44 {#release-0-4-44}

- **0.4.44** memperkenalkan reservasi batch penyimpanan lokal terbatas (`storage-batch`, `runtime-space`), `omnitron storage roots`, `omnitron fleet list/drain/resume/release-offline`, `omnitron topology capacity`, `omnitron sdk reattest`, `xec update deploy` / `host-auto` / `local-cleanup --installed`, `activation: 'after-ready'` (`PreparedWork`), `checkResponseCompatibility`, `@omnitron-dev/titan-auth/preset/service-token`, percobaan ulang HTTP Prism khusus metode aman, langganan WebSocket native terkonfirmasi, dan revisi `QueryRead`. **0.4.45** menyelesaikan jalur deployment Linux A→C langsung, migrasi rilis lokal yang disiapkan (`infra migrate --release --ledger`), tanda terima SDK UUID volume APFS macOS, pengelompokan **By project** serta diagnostik **Check space** / **Not ready** di Console, dan meningkatkan pin workspace ke pnpm `12.31.0`, Xec `^0.13.11`, serta Kysera `0.10.8`.

## Apa yang dirilis di 0.4.43 {#release-0-4-43}

| Area | Hal yang perlu diperiksa |
| --- | --- |
| Perketat pemeriksaan kesehatan JSON-RPC Docker dan kredensial probe | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#health-checks-per-service) menambahkan opsi `boundedProbe`, `requireResult`, `probeNetrcFile`, dan `probeNetrcAuth` (`'basic' \| 'digest'`) yang bersifat opt-in, dipasangkan dengan [`omnitron secret sync-probe-netrc`](../omnitron/cli.md#secrets-encrypted-at-rest). [`IStackInfraStatus`](../omnitron/infrastructure.md#container-state) melaporkan `startedAt` dan `healthCheck` (`{ completedAt, exitCode }`) yang difilter ke inkarnasi kontainer saat ini. |
| Batasi gerbang rilis, paralelkan retensi SDK, dan lacak baseline registri | [`omnitron.release.gateTimeoutMinutes`](../omnitron/releases.md#qualify-a-separate-working-copy) menetapkan tenggat waktu per gerbang (`1..1440` menit, default `120` menit) yang disematkan ke Git dan diperiksa ulang sebelum setiap gerbang. Retensi SDK menyalin dan melakukan hashing secara paralel dengan output progres setiap 2 detik, [`sdk status --stack`](../omnitron/cli.md#development-sdk) memverifikasi rantai pembaruan `local-sync` yang diterima (`registrySdk`), dan [serah terima backend](../omnitron/backend-handoff.md#replace-the-backend) memverifikasi artefak kandidat maupun rollback beserta checkpoint `prepareBinding` guardian. |
| Susun alat MCP Lumen dan batalkan penyorotan/pemindaian yang usang | [`registerLumenMcp`](../lumen/overview.md#local-mcp-access) melampirkan alat dan sumber daya Lumen ke `McpServer` milik aplikasi dengan batas 128 elemen per alat dan rollback konflik atomik. [`highlightCode`](../lumen/authoring.md#programmatic-ast-and-ui) menerima `{ signal }`, `CodeBlock` membatalkan penyorotan yang tergeser dan melipat bagian akhir tanpa gaya, `DocumentCode` menyegarkan secara inkremental, dan [`LiveEditService.getLiveReviewOverview`](../titan/modules/lumen.mdx#durable-live-editing) membatalkan pemindaian SQL yang dibatalkan pada batas halaman. |
| Perketat jaminan cache, kesehatan, basis data, penjadwal, dan event Titan | [`HealthService`](../titan/modules/health.mdx#ttl-caching) menggabungkan pemeriksaan cache konkuren per generasi dan mengisolasi probe driver DB/Redis yang terbengkalai. [`withTransactionRetry`](../titan/modules/database.mdx#transaction-context) memagari transaksi bersarang/asing dan membatasi percobaan ulang finalisasi PostgreSQL hanya pada `40001`/`40P01` langsung. [`titan-scheduler`](../titan/modules/scheduler.mdx#ischedulermoduleoptions) menambahkan `context.preventRetry()`, `observerTimeout`, dan `maxPendingObservers`. [`MultiTierCache`](../titan/modules/cache.mdx#multi-tier-api--imultitiercachet-extends-icachet) menambahkan `getL2TagStats()`, penulisan luapan khusus L1 pada 50.000 pasangan tag, `IL2CacheAdapter.expiresAt`, write-back berseri dengan tenggat absolut, dan pemagaran dekorator. [`titan-events`](../titan/modules/events.mdx#acknowledged-delivery) mengambil snapshot listener yang diakui setelah interceptor `before` dan memverifikasi kesesuaian versi `@omnitron-dev/eventemitter`. |
| Isolasi pembacaan browser sensitif dan perketat transpor Netron | [`useSensitiveQuery`](../frontend/netron/react.md#usesensitivequery) (dan `useNetronSensitiveQuery` di `@omnitron-dev/prism/netron`) menghapus data privat secara sinkron saat `pagehide`, tab tersembunyi, atau blur jendela opsional serta tidak masuk dalam dehidrasi SSR. [`RetryManager`](../frontend/netron/errors.md#retry-classification) default kini mewajibkan `idempotent: true` untuk HTTP `429`, percobaan ulang autentikasi HTTP mewajibkan `preRpc401` atau `idempotent: true`, [`parseRetryAfterMs` / `retryDelayFloorMs`](../reference/protocol.md#omnitron-devnetron-protocol) memberlakukan batas bawah `Retry-After`, dan [`@omnitron-dev/netron-browser/client/{backend,multi-backend}`](../frontend/netron/multi-backend.md#backend-pool-no-react) hanya memuat secara malas (lazy-load) transpor yang dikonfigurasi. |
| Rampingkan bundel rute Prism dan tingkatkan aksesibilitas | Prism menambahkan sembilan subjalur terarah termasuk [`@omnitron-dev/prism/core/ltr`](../frontend/prism/theme.md#fixed-ltr-provider) dengan LTR tetap, [`/update-monitor`](../frontend/prism/components.md#update-notices) dan [`/utils/format-crypto`](../frontend/prism/components.md#additional-exported-components) yang netral terhadap server, [`/components/markdown-view`](../frontend/prism/components.md#contentrenderer), [`/components/tiptap-renderer`](../frontend/prism/components.md#editor--tiptaprenderer), [`/components/editor/plain`](../frontend/prism/components.md#editor--tiptaprenderer), dan [`/components/emoji`](../frontend/prism/components.md#content); menambahkan [`ComparisonScale`](../frontend/prism/components.md#table) dan [`iconFocusRingProps`](../frontend/prism/theme.md#mixins); serta memuat secara malas (lazy-load) MapLibre, PMTiles, dan field `DateRangePicker` sesuai permintaan. |

## Apa yang dirilis di 0.4.42 {#release-0-4-42}

- Lumen menerapkan gaya yang dirender di server sebelum komponen bersama menginisialisasi cache mereka. Contoh interaktif tetap dimuat sesuai permintaan.
- Netron React dan Prism dapat berbagi pembacaan konkuren dalam lingkup akses eksplisit. Titan melaporkan penghitung admisi dan mengamati jendela percobaan ulang.
- Administrator dapat mereset metrik dan log operasional secara terpisah di CLI atau Console. [`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- Tinjau perubahan gateway lokal setelah cold start tanpa meluncurkan aplikasi. [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## Apa yang dirilis di 0.4.41 {#release-0-4-41}

| Tugas | Yang perlu diperiksa |
| --- | --- |
| Uji coba migrasi PostgreSQL aditif dengan pemilik data independen | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) dan `OmnitronProject` (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`) memverifikasi rilis petahana, kandidat, dan pengembalian yang kompatibel terhadap pemilik data PostgreSQL khusus (`OmnitronPreservedDataOwner`) dengan writer fencing, pemeriksaan partisi bulanan, serta tanda terima pemulihan yang tahan lama. [`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) menyiapkan pengembalian handler dengan SDK yang sama dan `reviewRegistryCliRelease` memverifikasi program migrasi registri historis. |
| Jalankan pekerjaan PostgreSQL online di antara migrasi yang telah di-commit | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks) menambahkan callback `afterMigration` dan `afterMigrationPrefix` yang berbagi satu session advisory lock, `MigrationSqlClient` pinjaman, Kysely `db` pinjaman, dan `advisoryLockKey`; `HardenedMigrationRunner.upTo(target)` menerapkan awalan inklusif. |
| Berkolaborasi pada dokumen langsung dan alur kerja peninjauan terstruktur | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) memperluas `LumenService` menjadi 38 metode RPC di 14 migrasi (`lumen_001`–`lumen_014`): pengeditan rentang dengan kursor yang dapat dilanjutkan, riwayat revisi dan pemulihan, diskusi berjangkar dan penyebutan, saran, rute/tahap/kuorum/pengingat/eskalasi/penyeimbangan ulang peninjauan bersyarat, aliran ringkasan/analitik peninjauan, tanda terima baca kotak masuk pribadi, serta sinkronisasi seleksi Redis multi-instans (`createRedisLiveEditBus`). [Ruang kerja riset Prism](../frontend/prism/research.md) menambahkan `CollaborativeResearchEditor`, `ResearchArticle`, `ResearchComparison`, `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox`, persamaan/tabel TipTap visual, dan `useKnowledgeNavigation`. |
| Petakan seleksi DOM ke sumber Markdown dan lacak alternatif pembuktian matematis | `@omnitron-dev/lumen-ast` menambahkan `projectTextRange` untuk proyeksi sumber-ke-teks UTF-16 yang presisi ([Penulisan](../lumen/authoring.md#programmatic-ast-and-ui)), dan `@omnitron-dev/lumen` menambahkan publikasi matematis `CorpusGraph` serta komputasi ulang dukungan multi-bukti ([Ringkasan Lumen](../lumen/overview.md#mathematical-publications)). |
| Bersihkan cache usang saat pencabutan akses | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) menghapus entri kueri reguler maupun tak terbatas serta `keepPreviousData` pada respons final 401/403 dan membatalkan pembacaan tertunda pada `setError`; `@omnitron-dev/netron-browser/middleware` (dan `@omnitron-dev/prism/netron`) mengekspor `errorStatus` bersama `isAuthError`. |
| Lakukan triase peringatan, alur, kontainer, jejak, dan dasbor di [Console](../omnitron/console.md) | Kotak masuk notifikasi peringatan dan alur terpadu (`OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead`, `daemon.inbox_changed`, `NotificationCenter` dan `ReviewDialog` milik Prism), penjaga revisi optimistik pada aturan peringatan (`expectedRevision`), pengikatan `expectedContainerId` untuk tindakan kontainer, navigasi Log-ke-Jejak, pencarian proyek dan pipeline, kedaluwarsa kesiapan usang, serta pengeditan dasbor dengan papan ketik. |

## Apa yang dirilis di 0.4.40 {#release-0-4-40}

| Tugas | Yang perlu diperiksa |
| --- | --- |
| Tinjau cadangan dan cakupan ruang kerja di [Console](../omnitron/console.md#backups) | Bilah sisi dan palet perintah mengelompokkan tugas pengontrol dan proyek ke dalam lima bagian. Halaman **Cadangan** (`/backups`) yang baru menampilkan cakupan, catatan arsip yang dapat dicari, dan tanda terima operasi. Mengedit tujuan SSH sebuah node akan menghapus kredensial sebelumnya dan memerlukan pemilihan eksplisit. |
| Muat ulang modul Lua gateway lokal | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) meninjau satu perubahan `lua/*.lua` di antara dua commit Git terhadap berkas langsung yang terpasang dan memverifikasi worker OpenResty pengganti sambil mempertahankan kontainer. |
| Pulihkan unggahan gateway langsung yang ditolak | Penerima menulis arsip masuk sebagai akun layanan yang terdaftar (`0600`) dan memvalidasi identitas berkas sebelum publikasi. [Penyiapan gateway](../omnitron/releases.md#prepare-gateway) mendukung satu kali percobaan ulang khusus statis yang ditinjau setelah penolakan. |
| Lanjutkan serah terima backend yang terganggu | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) memeriksa aktivasi yang terganggu dalam mode baca-saja. Instalasi pengguna macOS terkelola memverifikasi supervisi yang telah dibongkar dan mendukung [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement) setelah sumber yang dipulihkan keluar. |
| Batasi penutupan anggun di [Titan](../titan/application/shutdown.md#appstop-options) | `app.stop({ timeout })` langsung berbagi satu tenggat waktu monotonik di seluruh pengurasan, hook, tugas penutupan, pelepasan sumber daya, penghentian Netron, dan handler pembersihan. |
| Jaga fokus dan pengguliran tetap terprediksi di UI | [`MobileSidenav` Prism](../frontend/prism/layouts.md#behaviour) menutup laci dan melepaskan perangkap fokus serta kunci gulir saat tampilan desktop mengambil alih. [Grafik pengetahuan](../frontend/prism/components.md#knowledgegraph) melabeli dialog yang diperluas dari judulnya dan mengembalikan fokus ke Perluas. [Tab Lumen](../lumen/architecture.md#static-html-and-selective-react-activation) menjaga panel yang terfokus tetap aktif selama hidrasi dan menunda penutupan panel saat penekanan pointer. |

## Apa yang dirilis di 0.4.39 {#release-0-4-39}

| Tugas | Yang perlu diperiksa |
| --- | --- |
| Commit [batch peristiwa Titan](../titan/modules/events.mdx#transactions) | Commit kini menunggu setiap konfirmasi dan berhenti jika terjadi kegagalan. Gunakan setiap batch satu kali dan rekonsiliasi efek sebelumnya. |
| Pertahankan pekerjaan yang belum disimpan tetap terbuka | [Pemberitahuan pembaruan Prism](../frontend/prism/components.md#update-notices) memisahkan build baru dari pemuatan sumber daya yang gagal. [Console](../omnitron/console.md#publishing-console-updates) menawarkan pemuatan ulang sambil tetap mempertahankan editor. |
| Diagnosis mulai ulang | Gunakan [generasi peluncuran](../omnitron/console.md#which-launch) saat membaca kesiapan. Riwayat log dapat mencakup beberapa kali mulai ulang. Penolakan akses akan menghapus snapshot yang terdampak. |
| Tingkatkan first paint | [Tata letak Lumen](../lumen/this-site.md#client-asset-url) dapat mempramuat font yang diberi sidik jari dan berbagi URL CSS yang identik. Prism memosisikan halaman aktif di bilah sisi sebelum aktivasi. |
| Tinjau branch yang lebih baru | [Sematkan kedua revisi sumber](../omnitron/releases.md#published-source) untuk satu pembaruan. Checkout yang terdaftar tetap berada di tempatnya. |
| Verifikasi bukti infrastruktur sebelumnya | [Pemeriksaan mount](../omnitron/backend-handoff.md#historical-mounts) dapat memvalidasi tanda terima historis lengkap menggunakan observasi Docker yang sama. Pengiriman native menganggarkan validasi arsip sekaligus ekstraksi. |

## Apa yang dirilis di 0.4.38 {#release-0-4-38}

| Tugas | Perubahan |
| --- | --- |
| Instal paket | Workstation dan CI dapat [mengunduh paket tanpa login](../getting-started/package-registry.md). Publikasi tetap memerlukan penerbit terkelola. |
| Konfirmasi pengiriman peristiwa lokal | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) memungkinkan produsen menunggu pendengar langsung sebelum menandai item outbox sebagai terkirim. Konsumen tetap perlu menangani duplikat. |
| Perbarui gateway | [Perubahan gateway](../omnitron/releases.md#prepare-gateway) yang telah ditinjau dapat menyiapkan satu modul Lua OpenResty yang ada pada host yang kompatibel. Peninjauan mencakup worker yang berjalan, kedua pohon direktori, dan rilis pengembalian. |
| Evaluasi peluncuran yang gagal | Jalur penerapan yang dipertahankan memeriksa hasil probe HTTP terbaru. Melihat kegagalan yang sama dari cache beberapa kali tidak dapat mengotorisasi rollback. |
| Pulihkan publikasi | Jika hanya rilis GitHub yang hilang, [verifikasi ruang kerja rilis asli](./contributing.md#browser-approval-for-a-package-batch) sebelum memperbaikinya. |

## Perubahan terbaru menurut tugas {#recent-changes}

- **0.4.37** menjadikan pelestarian infrastruktur sebagai bawaan untuk pembaruan
  stack Xec. Gateway langsung yang ada dapat menyiapkan aset statis baru sebelum
  beralih. Periksa [penerimaan rilis](../omnitron/releases.md) terlebih dahulu.
- **0.4.35–0.4.36** menambahkan transisi SDK registri yang ditinjau serta penyiapan
  snapshot rollback sementara aplikasi terus berjalan.
- **0.4.32** menambahkan penyalinan sumber yang dapat diakses papan ketik di Lumen.
  Netron React menambahkan penghapusan kueri dan pembersihan cache untuk tampilan yang terpasang.

## Apa yang dirilis di 0.4.17 {#release-0-4-17}

| Area | Apa yang berubah untuk Anda |
| --- | --- |
| Pemulihan akses | Pemilik instalasi dapat mendaftarkan passkey dan menyimpan kode sekali pakai secara luring. Aplikasi yang dipasangkan kemudian dapat mengganti kata sandi pemilik dan mencabut sesi sebelumnya. [Pemulihan pemilik](../omnitron/auth-rbac.md#installation-owner-recovery) |
| SDK Proyek | Sebuah rilis dapat mensyaratkan arsip SDK yang di-commit bersama aplikasi. Setelah pengembangan lokal, pulihkan distribusi tersebut dengan `omnitron sdk vendored` dan verifikasi berkas yang terpasang dengan `omnitron sdk status`. [Pemilihan SDK](../omnitron/releases.md) |
| Penyimpanan objek | Salinan S3 mempertahankan kunci yang berisi Unicode, spasi, dan escape persen literal. [Operasi penyimpanan](../titan/modules/storage.md#operations) |

## Apa yang dirilis di 0.4.16 {#release-0-4-16}

| Area | Apa yang berubah untuk Anda |
| --- | --- |
| Penerapan jarak jauh | Saat koneksi terputus, pengontrol dapat menggunakan hasil startup node penerima dan berkas yang telah diperiksa untuk mencoba kembali. Startup parsial melaporkan aplikasi yang sudah online. [Pemulihan penerapan](../omnitron/releases.md) |
| Dokumentasi | Lumen mempertahankan header tabel dan perataan kolom di seluruh HTML, Markdown, dan PDF. Komentar kode tetap terbaca di kedua tema. Breadcrumb mengikuti tema aktif sejak halaman pertama yang dirender. [Lumen](../lumen/architecture.md) |
| Aplikasi React | Prism mempertahankan state turunan saat daftar penyedia dibangun ulang. Netron mengisolasi sesi memori bawaan per klien dan menghormati penyimpanan peramban eksplisit di klien React serta penyedia autentikasinya. [Netron untuk React](../frontend/netron/multi-backend.md) |
| Notifikasi | Menutup Rotif selama startup akan melepaskan penerbit yang menunggu. Langganan multiproses mempertahankan pola saluran secara lengkap. [Notifikasi Titan](../titan/modules/notifications.mdx) |

## Apa yang dirilis di 0.4.15 {#release-0-4-15}

| Jika Anda ingin… | Mulai di sini |
| --- | --- |
| Bekerja dengan beberapa agen dalam satu proyek | Buat ruang, pilih pemimpin, dan hubungkan adaptor lokal. Anggota dapat berbagi catatan dan mengambil tugas. [Agent Studio](../omnitron/studio.md#team-room) |
| Mengotomatiskan sebuah operasi | Gambar sebuah alur, pratinjau sampel peristiwa, dan tinjau revisi berikutnya sebelum aktivasi. Pengontrol terdaftar lainnya dapat menerima draf tidak aktif untuk peninjauannya sendiri. [Alur peristiwa](../omnitron/flows.md) |
| Mencari tahu mengapa sebuah node memicu peringatan penyimpanan | Periksa observasi RAID dan NVMe node Linux yang melapor di Console. [Kesehatan penyimpanan host](../omnitron/diagnostics.md#host-storage-health) |
| Membangun situs dokumentasi | Lumen memberi jeda antarhalaman selama rendering paralel dan dapat menyajikan generasi yang telah diterbitkan tanpa memuat perendernya. [Merender korpus besar](../lumen/architecture.md#rendering-a-large-corpus) |

Rilis ini juga mencakup pembaruan pengontrol, retensi rilis, Netron React, dan Prism. Untuk daftar lengkap dan rilis sebelumnya, baca [changelog repositori](https://github.com/omnitron-dev/omni/blob/v0.4.47/CHANGELOG.md).

## Cocokkan instalasi dengan sumbernya {#versioning-policy}

1. Periksa paket yang terpasang dengan `npm ls @omnitron-dev/titan`, atau ganti dengan paket yang digunakan aplikasi Anda.
2. Buka tag Git yang sesuai. Manifesnya mendeklarasikan runtime yang didukung dan rentang peer dependency.
3. Untuk perubahan yang dideskripsikan sebagai **main**, periksa commit yang disebutkan sebelum bergantung padanya. **Proposal desain** mengidentifikasi spesifikasi dengan pekerjaan yang masih perlu diimplementasikan.

### Bagaimana versi paket diselaraskan {#per-package-versioning}

Alur kerja rilis Xec mempromosikan catatan **Unreleased** yang telah ditulis ke bagian berversi saat menyiapkan rilis. Repositori ini menggunakan satu versi rilis untuk kumpulan yang dipublikasikan. Proyek independen seperti Xec dan Kysera memiliki riwayat rilisnya masing-masing. [Proses rilis](./contributing.md#release-process)

### Kompatibilitas pra-1.0 {#pre-10-exception}

Rilis minor pra-1.0 dapat mengubah kontrak publik. Periksa klien dan server Anda secara bersamaan saat meningkatkan layanan yang di-deploy secara terpisah.

## Rencanakan peningkatan {#upgrade-guides}

Baca entri changelog di antaranya, sematkan (pin) grafik dependensi Anda, dan uji jalur yang digunakan proyek Anda. Pembaruan runtime juga memerlukan build aplikasi yang kompatibel dan jalur pemulihan yang teruji. [Kompatibilitas](../reference/compatibility.md) · [Pembaruan runtime](../omnitron/cli.md#local-runtime-updates)

### Identifikasi perubahan yang merusak {#breaking-change-communication}

Bandingkan kedua changelog yang diberi tag, deklarasi publik, dan catatan migrasi untuk jalur yang digunakan aplikasi Anda. [Panduan migrasi](../titan/migrations/index.md) menjelaskan transisi spesifik dan mengidentifikasi desain yang diusulkan.

### Periksa dukungan {#support-windows}

Untuk persyaratan runtime, lihat [Kompatibilitas](../reference/compatibility.md). [Kebijakan keamanan](./security.md#supported-versions) mengidentifikasi lini rilis yang didukung untuk laporan kerentanan.

## Ikuti rilis {#subscribe-to-releases}

### Tanggal publikasi {#release-cadence}

Gunakan tag Git untuk menentukan tanggal rilis. [Registri paket](../getting-started/package-registry.md) mencatat waktu impor untuk arsip yang dimigrasikan. Periksa versi paket yang tepat dan integritasnya saat membandingkan rilis.

GitHub menyediakan [arsip rilis](https://github.com/omnitron-dev/omni/releases) dan [umpan Atom](https://github.com/omnitron-dev/omni/releases.atom). Untuk memeriksa paket secara mandiri, jalankan `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`.

### Referensi terkait {#see-also}

Temukan paket berdasarkan perannya di [indeks paket](../reference/packages.md), atau periksa simbol publik di [indeks API](../reference/api-index.mdx).

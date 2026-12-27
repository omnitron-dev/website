---
sidebar_position: 6
id: "id/omnitron/services-reference"
slug: "/id/docs/omnitron/services-reference"
title: "Referensi layanan"
description: "Setiap layanan RPC yang diekspos oleh daemon — nama, metode, dan peran."
locale: "id"
canonicalId: "omnitron/services-reference"
canonicalSha256: "26d180535d4e0957"
---

# Referensi layanan {#services-reference}

Lihat ID layanan dan jumlah metode publik untuk [sumber terindeks](../reference/api-index.mdx) di bawah ini. Peran, pembatasan transport, dan modul yang diaktifkan menentukan panggilan mana yang dapat dilakukan klien. Administrator lokal dan peer terdaftar menggunakan layanan yang berbeda untuk meninjau transfer alur. [Autentikasi daemon](./daemon.md#auth-flow)

Periksa ulang halaman ini dari root repositori situs web, dengan mengganti jalur contoh
menggunakan checkout sumber Omni yang Anda peroleh secara terpisah:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Pemeriksaan ini membaca setiap kelas layanan beserta metode `@Public` miliknya dari daemon dan layanan kesehatan Titan yang diimpor, lalu membandingkannya dengan tabel. Lihat
[instruksi checkout sumber](../community/contributing.md#work-on-the-documentation).

## Indeks cepat {#quick-index}

| Berkas | ID layanan (Netron) | Metode | Gerbang peran (umum) |
| ------ | ------------------- | ------ | -------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | pembacaan control-plane (status); admin Unix lokal (alamat kontrol dan publikasi Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (izin efektif) + admin (akun) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + sesi manusia aktif / CLI lokal tepercaya |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 8 | viewer (baca) + operator (ubah) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | campuran (5 allowAnonymous; 2 terautentikasi) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (baca) + admin (ubah) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (riwayat) + operator (deploy/rollback) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (subscribe, unsubscribe, stats) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | Pembacaan oleh viewer dan perubahan inventaris oleh operator |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 12 | Operator mempratinjau grafik dan mengajukan proposal room. Administrator mengelola aktivasi dan pengiriman. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Administrator menyiapkan, mengundang, mencabut, mengirimkan, dan memeriksa tanda terima pengontrol penerima. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Identitas layanan terdaftar dan admisi transfer untuk probe dan tanda terima peer. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | Inventaris viewer, kontrol kontainer operator, tindakan host dan gateway terbatas |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer untuk kueri log dan statistik, `service_role` untuk `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | Inventaris viewer, operasi bundel operator, perbaikan admin, latihan, dan transisi sistem |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Setiap operasi memeriksa identitas terdaftar, tanda tangan, atau bukti khusus seremoni. [Pemulihan pemilik](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + sesi manusia aktif / CLI lokal tepercaya |
| `project.rpc-service.ts` | `OmnitronProject` | 80 | Viewer membaca dan meninjau, operator memulai/menghentikan, administrator mengelola pendaftaran, kredensial mesin menjalankan protokol penerima |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Inventaris viewer, pratinjau uji operator, log, build, dan atestasi, pemangkasan serta penimpaan admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Administrator instans melalui soket Unix lokal privat. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Tindakan room operator, alat berbasis giliran, dan adaptor yang terhubung secara lokal. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Pembacaan control-plane, perbaikan terbatas, dan operasi latihan khusus mesin |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 1 | Statistik relay terautentikasi |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (baca); operator/admin (ingesti) |

Partisipasi kluster diekspos pada pengontrol, worker, dan daemon mandiri:

| Berkas | ID layanan (Netron) | Metode | Gerbang peran |
| ------ | ------------------- | ------ | ------------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | pembacaan terautentikasi dan pengunduran diri administrator |

Ditambah supervisor inti:

| Berkas | ID layanan | Metode | Gerbang peran |
| ------ | ---------- | ------ | ------------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | campuran — lihat [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Daemon mengekspos fasad metriknya yang dilindungi peran dan mengimpor layanan kesehatan Titan:

| Berkas | ID layanan | Metode | Gerbang peran |
| ------ | ---------- | ------ | ------------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Pembacaan viewer/control-plane (termasuk `getStorageStatus`); operator/control-plane `flush`; admin `cleanup` dan `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | publik `live` dan `ready`, 5 metode terperinci memerlukan akses baca control-plane |

`OmnitronMetrics` memerlukan otorisasi untuk setiap metode. Gunakan `omnitron doctor` untuk memeriksa metode diagnostik mana yang diekspos oleh daemon tertentu ke koneksi yang tidak terautentikasi. Perintah tersebut melaporkan paparan yang teramati sebagai `auth.anonymous-surface`.

## Konvensi penamaan {#naming-convention}

Sebagian besar ID layanan menggunakan bentuk PascalCase `Omnitron<Subsystem>` tanpa akhiran versi. `Health@1.0.0` adalah pengecualian, dan tidak akan diganti namanya: ID tersebut adalah bentuk berversi milik Netron sendiri, yang dideklarasikan oleh `@omnitron-dev/titan-health` untuk setiap aplikasi yang mengimpor modul tersebut, sehingga bukan milik omnitron untuk diubah. Lakukan kueri dengan menyertakan akhirannya.

## Apa yang tercantum di `availableServices` {#what-availableservices-lists}

Ketika `query_interface` gagal, daemon mencatat ID yang dimilikinya.
Daftar tersebut adalah **superset** dari halaman ini: aplikasi terkelola mendaftarkan
layanannya sendiri ke dalam registri Netron yang sama. Sebuah aplikasi dapat
mendaftarkan `TransformWorker` bersama layanan milik daemon sendiri.
Sebuah nama di daftar tersebut bukanlah bukti layanan daemon, dan ketiadaannya
dari halaman ini bukanlah bukti adanya celah.

Lakukan kueri layanan melalui mekanisme antarmuka standar Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI dan webapp melakukan hal yang persis sama di balik layar. Antarmuka klien
bertipe dipublikasikan dari subjalur `@omnitron-dev/omnitron/dto/services`
(`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`,
`IOmnitronLogsService`, `IInfraService`); layanan lain dapat dikueri
tanpa tipe melalui `queryInterface(serviceId)`.

## Ringkasan per layanan {#per-service-summary}

Setiap subbagian mencantumkan metode yang dapat Anda panggil secara langsung. Untuk tipe
parameter dan nilai kembali yang lengkap, rujuk ke `src/services/<name>.rpc-service.ts`
dan tipe `src/shared/dto/` yang diimpornya.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Aturan peringatan + pengiriman untuk ambang batas yang ditentukan operator (metrik
melebihi nilai, aplikasi mengalami crash N kali, dll.).

| Metode | Efek |
| ------ | ---- |
| `getRules()` | Semua aturan peringatan |
| `createRule(...)` | Menentukan aturan baru |
| `updateRule({id, updates})` | Memperbarui aturan |
| `deleteRule({id})` | Menghapus aturan |
| `getEvents({ruleId?, status?, limit?})` | Peristiwa peringatan yang terpicu |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Menandai sebagai telah diakui |
| `getActiveAlerts()` | Peringatan yang sedang aktif dan belum terselesaikan |
| `getSummary()` | Jumlah agregat (terbuka / diakui / terselesaikan) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Autentikasi pengguna, manajemen sesi, penerbitan JWT.

| Metode | Efek |
| ------ | ---- |
| `signIn(credentials)` | Memulai sesi; mengembalikan JWT + ID sesi |
| `validateToken({token})` | Memverifikasi JWT; mengembalikan klaim |
| `validateSession({sessionId})` | Memverifikasi ID sesi |
| `refreshSession({sessionId})` | Memperbarui kedaluwarsa sesi |
| `signOut({sessionId})` | Mengakhiri sesi |
| `getActiveSessions()` | Mencantumkan sesi aktif milik pemanggil sendiri |
| `changePassword({oldPassword, newPassword})` | Pengubahan kata sandi mandiri |

`signIn`, `validateToken`, `validateSession`, `refreshSession`, dan
`signOut` semuanya berstatus `allowAnonymous` (ID sesi / token adalah
kredensialnya). `getActiveSessions` dan `changePassword` adalah
`@Public({ auth: true })` — pemanggil terautentikasi mana pun, beroperasi pada
identitasnya sendiri (tidak dibatasi oleh gerbang admin).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Pencadangan basis data, pemulihan, penjadwalan.

| Metode | Efek |
| ------ | ---- |
| `createBackup({database, compress?, operationId?})` | Pencadangan satu kali untuk satu basis data |
| `createArtifactBackup({project, stack, kind, bucket?})` | Mengambil `storage-objects` (bucket eksplisit) atau `tor-keys` milik satu stack |
| `createAllBackups(...)` | Mencadangkan setiap basis data yang terdaftar |
| `createFullBackup(...)` | Pencadangan penuh termasuk status non-basis data |
| `listBackups({database?})` | Mencantumkan cadangan yang tersedia |
| `restoreBackup({backupId, operationId?})` | Memulihkan dari cadangan |
| `deleteBackup({backupId})` | Menghapus berkas cadangan |
| `setSchedule({database, cron})` | Mengonfigurasi pencadangan berulang |
| `getSchedule({database})` | Membaca jadwal saat ini |
| `listSchedules()` | Setiap jadwal yang dikonfigurasi |
| `getBackupStatus()` | Anggaran transfer basis data efektif, hasil jadwal, proses berikutnya, dan cakupan stack |
| `removeSchedule({database})` | Menghapus jadwal |
| `listOperations()` | Tanda terima pencadangan dan pemulihan yang tertunda, termasuk cadangan tidak diketahui yang telah ditinjau |
| `getOperation({id})` | Membaca tanda terima operasi yang tersimpan, atau `null` jika tidak ada |
| `cancelOperation({id, revision})` | Meminta pembatalan revisi operasi persis yang telah ditinjau |
| `reconcileOperation({id, revision})` | Memeriksa bukti eksekusi yang tersimpan setelah kepemilikan backend hilang; tidak pernah memutar ulang efeknya |
| `acknowledgeUnknownBackup({id, revision, reason})` | Mencatat keputusan administrator untuk mengizinkan cadangan baru sambil mempertahankan hasil tidak diketahui dan pembatasan pemulihan; tersedia mulai 0.4.13 |

Digerakkan oleh perintah `omnitron backup`. Pembacaan (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) dibatasi pada
`viewer`; setiap mutasi memerlukan `admin`.

ID operasi mengidentifikasi satu percobaan;
menggunakannya kembali tidak akan mengeksekusi pencadangan atau pemulihan lagi. Baca tanda terima terbaru
sebelum pembatalan atau rekonsiliasi: revisi yang berubah akan ditolak. Pembatalan
dapat mengembalikan `cancelling` atau `unknown` selama penyelesaian belum terkonfirmasi, dan tidak
membatalkan penulisan basis data yang sudah diterapkan oleh pemulihan. Rekonsiliasi mengamati
sumber daya eksekusi yang tercatat; rekonsiliasi tidak dapat menyimpulkan keberhasilan dari proses yang hilang atau
memutar ulang operasi yang belum terkonfirmasi. Tinjauan administratif mencatat aktor yang terautentikasi
dan revisi persisnya; tinjauan tersebut tidak mensertifikasi arsip atau menghentikan eksekutor. Lihat
[tinjauan cadangan tidak diketahui](./cli.md#backup-unknown-review) untuk admisi daring/luring
dan persyaratan runtime yang kompatibel.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Akses kompatibilitas ke catatan operasi per aplikasi warisan.

| Metode | Efek |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Menolak: gunakan alur kerja deployment rilis/stack |
| `rollback({app, deployedBy?})` | Menolak sebelum mutasi apa pun; pilih rilis sebelumnya melalui alur kerja stack |
| `getHistory({app?, limit?})` | Catatan operasi warisan yang disimpan; label bukan bukti artefak |
| `listDeployableApps()` | Daftar kosong: tidak ada eksekutor artefak per aplikasi yang terpasang |

Label strategi historis disimpan sebagai permintaan yang tercatat, bukan bukti dari rollout yang telah diimplementasikan.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Penemuan target yang dikelola Omnitron di seluruh Docker dan SSH.

| Metode | Efek |
| ------ | ------ |
| `discoverContainers()` | Pindai Docker lokal |
| `discoverNodes({hosts})` | Pindai host yang diberikan melalui SSH |
| `scanAll()` | Pemindaian gabungan |

Digunakan oleh `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Bus event lintas proses melalui Netron. Webapp berlangganan di sini untuk
pembaruan UI secara langsung.

| Metode | Efek |
| ------ | ------ |
| `subscribe({channels, ...})` | Daftarkan pelanggan; mengembalikan `subscriberId` |
| `unsubscribe()` | Hapus langganan yang dimiliki oleh koneksi pemanggil |
| `getStats()` | Jumlah pelanggan |

Ketiga metode tersebut mengizinkan viewer. Publikasi bersifat internal terhadap daemon.

### `OmnitronFleet` — `fleet.rpc-service.ts` {#omnitronfleet--fleetrpc-servicets}

Operasi armada lintas node: daftarkan node, drain, atur peran.

| Metode | Efek |
| ------ | ------ |
| `listNodes()` | Semua node yang terdaftar |
| `getNode({nodeId})` | Periksa satu node |
| `getSummary()` | Kesehatan / jumlah agregat |
| `registerNode(registration)` | Tambahkan node ke armada |
| `removeNode({nodeId})` | Hapus |
| `setRole({nodeId, role})` | Promosikan / turunkan peran node |
| `drainNode({nodeId})` | Kuras beban kerja dari sebuah node |

Pembacaan (`listNodes`, `getNode`, `getSummary`) dibatasi untuk `viewer`;
mutasi (`registerNode`, `removeNode`, `setRole`, `drainNode`)
untuk `operator`. Penjadwal mencatat keaktifan lokal terhadap pendaftarannya sendiri.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Pemeriksaan kesehatan aktif — menjalankan pengecekan HTTP / TCP / DB sesuai permintaan.

| Metode | Efek |
| ------ | ------ |
| `checkApp({appName, port?})` | Periksa satu aplikasi |
| `checkApps()` | Periksa setiap aplikasi |
| `checkInfrastructure()` | Periksa Postgres / Redis / dll. |
| `checkAll()` | Laporan kesehatan platform lengkap |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Inventaris infrastruktur yang disediakan, kontrol kontainer, dan ingress milik host.

| Metode | Efek |
| ------ | ------ |
| `getState()` | Status infrastruktur lengkap (kontainer, env, jaringan) |
| `listContainers()` | Semua kontainer yang dikelola |
| `getConnectionInfo({service})` | Host / port / kredensial yang teresolusi untuk layanan logis |
| `getContainerLogs({container, tail?})` | Ambil log terbaru dari satu kontainer |
| `startContainer({container})` | Mulai kontainer yang dikelola |
| `stopContainer({container})` | Hentikan kontainer yang dikelola |
| `removeContainer({container})` | Hapus kontainer yang dikelola |
| `reviewStack` | Periksa infrastruktur stack yang ada untuk dipertahankan tanpa merekosiliasinya |
| `provisionStack` / `inspectHostServices` | Rekonsiliasi atau periksa infrastruktur pada host yang menjalankan |
| `observeHostStartup` | Polling unit host terpilih tanpa membaca baris perintah, log, atau kredensial |
| `selectGatewayModule` | Verifikasi dan pilih modul Lua yang telah ditinjau pada gateway yang dipertahankan selama penghentian penerima |
| `configureHostIngress` / `getHostIngress` | Konfigurasikan kepemilikan ingress atau baca status yang dikonfigurasi/diamati |
| `checkHostIngress` / `validateHostIngress` | Periksa perubahan yang diusulkan dan validasi input publikasi |
| `applyHostIngress` / `removeHostIngress` | Publikasikan atau hapus ingress milik pemilik dengan pemeriksaan generasi |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Pulihkan pemilik atau balikkan pengambilalihan menggunakan generasi yang diharapkan |
| `recoverHostIngress` | Pulihkan publikasi ingress yang terganggu |

Viewer dapat membaca inventaris dan log. Memulai, menghentikan, dan menghapus kontainer
memerlukan operator atau administrator. Detail koneksi, provisi, inspeksi host,
dan pemilihan gateway mengizinkan operator, administrator, dan mesin
terautentikasi. Konfigurasi ingress, rollback pengambilalihan, dan pemulihan memerlukan `admin`
atau `service_role`. Kredensial layanan hanya memberikan akses ke metode yang mengizinkannya.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Integrasi Kubernetes.

| Metode | Efek |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Daftar pod |
| `getPod({name, namespace?})` | Satu pod |
| `deletePod({name, namespace?})` | Hapus pod |
| `getPodLogs({name, namespace?, tail?})` | Ambil log terbaru |
| `listDeployments({namespace?})` | Daftar deployment |
| `scaleDeployment({name, replicas, namespace?})` | Skalakan |
| `restartDeployment({name, namespace?})` | Rolling restart |
| `listServices({namespace?})` | Daftar layanan |
| `execInPod({pod, command, namespace?})` | Jalankan perintah di dalam pod |

Digerakkan oleh `omnitron k8s ...`. Setiap metode memerlukan `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Kueri + streaming log.

| Metode | Efek |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filter log |
| `getLogStats()` | Statistik ukuran + rotasi log per aplikasi |
| `getIngestionStats()` | Total yang diserap / dibuang dan kedalaman buffer |
| `streamLogs({app?, level?, search?, tail?, since?})` | Entri `tail` terakhir, dari yang terlama lebih dulu (default 100) |

`omnitron logs` memanggil `queryLogs` atau `streamLogs`. Perhatikan bahwa
filter teks lengkap adalah `search`, bukan `grep`, dan `streamLogs` bersifat
polling — metode ini mengembalikan halaman yang berakhir pada waktu sekarang, tidak menahan
langganan tetap terbuka.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Gunakan `OmnitronNodes` untuk memeriksa mesin yang terdaftar, meninjau riwayat kesehatannya, atau mengelola perangkat lunaknya. Lihat [Pengiriman dan pemulihan Linux](./cluster.md#linux-system-delivery) untuk urutan operasinya.

| Kategori metode | Metode |
| --------------- | ------- |
| Inventaris | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Pemeriksaan | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Riwayat | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Lain-lain | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Daemon jarak jauh | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh dan telemetri | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Perbaikan historis (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Operasi bundel | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Latihan pengiriman peringatan](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Pemulihan stage pasif | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Pengiriman dan aktivasi sistem | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| Pembaruan | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Rollout backend terkelola | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Mencakup mekanisme uptime-bar yang digunakan webapp untuk menggambar
bilah ketersediaan hijau/kuning/merah.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Otomatisasi Xec dan shell, digunakan bersama oleh Console, CLI, dan MCP lokal. Sejak Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun`, dan ID eksekusi stabil yang dibuat oleh pemanggil berbagi satu kontrak eksekusi yang tahan lama. Semua metode memerlukan `admin`; sesi manusia divalidasi ulang di batas layanan. Mutasi harus mencatat maksud audit sebelum berlaku.

| Metode | Efek |
| ------ | ------ |
| `createPipeline(definition)` | Definisikan sebuah pipeline |
| `updatePipeline({id, definition, expectedRevision})` | Ganti definisi yang telah ditinjau secara kondisional, sambil mempertahankan ID dan riwayat eksekusinya |
| `getPipeline({id})` | Baca satu pipeline, revisinya, dan kemampuan pembaruan kondisionalnya |
| `listPipelines()` | Daftar semua definisi yang terdaftar |
| `listWorkspace({project, stack?, limit?})` | Kembalikan definisi dan ringkasan eksekusi historis untuk workspace yang dipilih. Definisi menggunakan targetnya saat ini dan eksekusi menggunakan target yang tercatat saat penerimaan. |
| `deletePipeline({id})` | Hapus sebuah pipeline |
| `prepareRun({runId, id, expectedRevision, params?})` | Simpan permintaan yang stabil tanpa mengeksekusinya |
| `startRun({runId, expectedDigest, params?})` | Klaim permintaan yang telah ditinjau sekali, atau pulihkan tanda terima yang sudah ada |
| `resumeRun({runId, expectedDigest, params?})` | Lanjutkan checkpoint yang telah ditinjau, mempertahankan pekerjaan yang selesai dan memblokir efek yang tidak pasti |
| `reconcileRun({runId})` | Periksa tanda terima peluncuran jarak jauh tanpa pengiriman, mempertahankan konvergensi target atau hasil yang tidak diketahui |
| `executePipeline({runId, id, expectedRevision, params?})` | Siapkan dan mulai melalui kontrak ID eksekusi stabil yang sama |
| `cancelRun({runId})` | Minta pembatalan dan tunggu eksekusi yang dimiliki |
| `getRunStatus({runId})` | Satu eksekusi dengan keluaran per langkah dan diagnostik yang dibatasi |
| `listRuns({pipelineId?, limit?})` | Ringkasan riwayat yang dibatasi; tidak menyertakan keluaran langkah dan parameter |

Lihat [Otomatisasi Xec](./automation.md) untuk batas eksekusi, peninjauan revisi, pembatalan, dan pemulihan kegagalan. Langkah `kind: "release"` membawa `PipelineReleaseTarget`: proyek terdaftar, stack, aplikasi, identitas artefak produser, dan entri terkompilasi relatif terhadap paket. Pemilik residen yang terverifikasi menyediakan file yang dapat dieksekusi. Catatan `PipelineReleaseExecution` per percobaan menjaga bukti instalasi dan pemilik yang diamati tetap terpisah dari definisi yang tersimpan. Lihat [langkah rilis tersemat](./automation.md#execute-a-pinned-release). Proses anak bukanlah sandbox untuk kode agen yang tidak tepercaya.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` bersifat khusus admin: metode ini mengambil deklarasi bootstrap dalam child process terbatas dan menyimpan snapshot terakhir yang berhasil. Metode ini mengembalikan `refreshed` dan `failures` per aplikasi, serta mempertahankan metadata sebelumnya jika terjadi kegagalan. Operasi viewer `getTopology` dan `getTopologyWorkspace` melaporkan sumber deklarasi, waktu pengambilan, dan peringatan cakupan tanpa mengimpor kode bootstrap. Lihat [cakupan deklarasi](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` adalah operasi viewer eksplisit. Metode ini membandingkan hash arsip dan jumlah byte yang tersimpan dengan katalog rilis, melaporkan entry point terpasang yang dimodifikasi serta metadata build framework, dan tidak pernah membuat tanda terima peluncuran. Padanannya di node, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, menerima kunci inventaris pemilik kanonis dan mengizinkan pembaca manusia serta identitas layanan klaster terautentikasi. Keduanya bersifat baca-saja, terbatas, dan tidak disertakan dalam polling status. Lihat [bukti rilis](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` adalah operasi viewer. Metode ini mengembalikan pemeriksaan prasyarat berstempel waktu, perubahan yang direncanakan, dan cakupan yang belum terverifikasi secara eksplisit tanpa melakukan provisioning atau mengimpor bootstrap aplikasi. Nama konfigurasi yang diimpor di-resolve ke cakupan runtime yang sama seperti Start; laporan mempertahankan nama proyek dan stack publik. Pembaca bersamaan berbagi satu inspeksi yang sedang berjalan. Lihat [kesiapan sebelum memulai](./console.md#stacks).

Registri proyek dan stack mengekspos pemeriksaan rilis, operasi akun, kepemilikan infrastruktur, dan tanda terima siklus hidup per node.

| Kategori metode | Metode |
| --------------- | ------ |
| Proyek | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Aplikasi dan topologi proyek | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Ruang kerja target | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Inventaris stack | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Siklus hidup | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Kepemilikan infrastruktur | `refreshInfrastructureOwnership`, `revalidateStack`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Konfigurasi host | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Akun stack | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Penghentian dan kelanjutan penerima | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Perutean dan serah terima penerima | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Penempatan | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Persiapan rilis | `prepareRemoteReleaseSource`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migrasi dan pemulihan | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations` |
| Deployment | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`updateProject({ name, path })` mengubah lokasi terdaftar sambil mempertahankan nama proyek, riwayat pendaftaran, pengaturan stack yang diaktifkan, dan namespace ruang kerja. Nama dasar direktori bukanlah permintaan penggantian nama. Hentikan stack yang sedang berjalan atau dimulai sebelum memindahkan proyek ke direktori rilis lain. Konfigurasi dimuat ulang dari jalur baru pada permulaan berikutnya. Jalur yang ditolak membuat pendaftaran tidak berubah. Gunakan direktori rilis yang imutabel untuk pembaruan; symlink `current` yang dapat diubah dapat menyebabkan definisi proses dan identitas paket terpasang menjadi tidak selaras.

Peran: semua operasi baca (`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) dibatasi untuk `viewer`; `startStack`, `stopStack`, dan `resumeInstalledStack` untuk `operator`; CRUD proyek (`addProject`, `updateProject`, `removeProject`) dan CRUD stack (`createStack`, `deleteStack`) untuk `admin`. Mutasi target (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) juga memerlukan `admin`. Operasi tersebut menyimpan intent target, bukan konfigurasi deployment yang dapat dieksekusi. Lihat [kontrak ruang kerja](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` dan `stopStack({ project, stack, review?, keepInfrastructure? })` berbagi mode boolean ketat yang sama. Jika dihilangkan atau bernilai `false`, kontainer stack akan dihapus setelah aplikasi berhenti; jika `true`, kontainer beserta kepemilikannya tetap dipertahankan. String, angka, dan `null` tidak valid. Mode ini merupakan bagian dari digest tinjauan, rencana node, dan izin klaster bertanda tangan; mengubahnya akan membatalkan tinjauan. Tanda terima retensi yang terkonfirmasi mencatat `keepInfrastructure: true`, `keptContainers`, dan daftar `removedContainers` yang kosong. Nilai publik `stopOperation.keepInfrastructure` membawa mode yang dipilih di seluruh muat ulang halaman dan backend. Retensi mempertahankan pemilihan rilis tetapi menonaktifkan startup aplikasi otomatis, sama seperti penghentian penuh. Hal ini tidak menambahkan jalur eksekusi khusus administrator maupun memberikan izin mutasi kepada viewer.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD rahasia terenkripsi.

| Metode | Efek |
| ------ | ---- |
| `get({key})` | Dekripsi dan baca satu entri |
| `set({key, value})` | Enkripsi dan simpan |
| `delete({key})` | Hapus |
| `list()` | Daftar kunci (nilai disembunyikan) |

Selalu dibatasi oleh peran `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Sinkronisasi status lintas daemon (antarlayanan, digunakan dalam mode klaster).

| Metode | Efek |
| ------ | ---- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Tarik data sinkronisasi yang tertunda |
| `issueAlertDrill()` | Antrekan insiden uji bertanda di worker untuk controller yang terautentikasi |
| `inspectAlertDrill(ticket)` | Baca bukti worker untuk tiket asli. Kedua metode simulasi memerlukan `service_role`. |
| `ackDrained({ids})` | Akui data yang telah diambil secara persisten oleh pemanggil |
| `getSyncStatus()` | Status sinkronisasi saat ini |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Baca satu halaman terbatas dari metrik historis yang tersimpan; admin atau identitas layanan |
| `acknowledgeReconciliation({proofs})` | Selesaikan bukti yang tersimpan terhadap bukti basis data yang terikat payload (khusus identitas layanan) |

`drainBuffer` dan `readUnverifiedMetrics` menerima administrator dan mesin terautentikasi. Hanya `service_role` yang dapat mengakui batch yang telah dikuras atau menyelesaikan bukti historis. Administrator memeriksa dan memperbaiki rekaman melalui `OmnitronNodes.reconcileNodeMetrics` di controller. Pemeriksaan adalah perilaku default. Teruskan `restore: true` untuk perbaikan. Controller mengikat setiap batch ke koneksi node-nya yang terautentikasi. Semua peran baca Console dan mesin terautentikasi dapat memanggil `getSyncStatus`.

Replikasi produksi menggunakan koneksi mesh terautentikasi milik master untuk menarik batch `drainBuffer` dari setiap slave. Master menyerap batch sebelum memanggil `ackDrained`; entri yang tertunda tetap tersedia untuk percobaan ulang hingga diakui. Entri yang ditolak tetap tertunda. Entri yang dibuang permanen dicatat sebagai error dan diakui secara eksplisit.

Periksa entri yang tertunda, pengakuan terakhir, keterjangkauan node, dan log mesh saat mendiagnosis replikasi. Pembacaan yang tidak tersedia berarti tidak diketahui, bukan backlog yang kosong.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Inventaris host.

| Metode | Efek |
| ------ | ---- |
| `getSnapshot({ fresh? }?)` | CPU host, memori, mount, antarmuka eksternal, kontainer, dan daemon yang berjalan. Pembacaan baru menunggu satu pengumpulan bersama ketika snapshot yang di-cache sudah kedaluwarsa. |

Aplikasi web menggunakan metode ini untuk kartu info host.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

`getRelayStats()` mengembalikan statistik relay kepada pembaca yang berwenang dan peer mesin di master. Worker menggunakan protokol `OmnitronSync` yang terautentikasi untuk replikasi log dan metrik. Controller mengakui data yang telah di-commit. Lihat [bukti replikasi](./cluster.md).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Controller, worker, dan daemon mandiri melaporkan partisipasinya. Controller yang terdaftar juga melaporkan lease PostgreSQL-nya.

| Metode | Efek |
| --- | --- |
| `getClusterState()` | Otoritas, alasan, epoch persisten, kesegaran lease, leader yang teramati, dan jumlah peer |
| `stepDown()` | Turun jabatan secara lokal dan lepaskan epoch controller ini |
| `isLeader()` | Apakah node ini memegang lease segar yang terkonfirmasi |

Semua operasi baca memerlukan viewer/operator/admin atau identitas layanan control plane. Penurunan jabatan memerlukan administrator. Metode vote dan heartbeat anonim sebelumnya telah dihapus. Pengamatan lease bukanlah pembatas untuk efek jarak jauh; lihat [koordinasi klaster](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Penyerapan + kueri trace terdistribusi.

| Metode | Efek |
| ------ | ---- |
| `ingestSpan(span)` | Kirim satu span |
| `ingestBatch({spans})` | Kirim banyak span |
| `getTrace({traceId})` | Satu trace |
| `queryTraces(filter)` | Filter menurut layanan / durasi / status / rentang waktu |
| `getServiceMap()` | Topologi pemanggilan layanan turunan |

## Ringkasan peran autentikasi {#auth-role-recap}

| Peran       | Anggota                            | Kemampuan umum |
| ----------- | ---------------------------------- | -------------- |
| `viewer`    | `viewer`, `operator`, `admin`      | Inspeksi baca-saja |
| `operator`  | `operator`, `admin`                | Siklus hidup + penskalaan |
| `admin`     | khusus `admin`                     | Eksekusi sembarang, otomasi, SSH, shutdown, rahasia, perubahan peran |
| anonim      | siapa saja dengan akses soket      | `ping` dan endpoint sign-in/sesi publik |

Metode pada layanan yang sama dapat memiliki peran yang berbeda:
- `OmnitronAuth.signIn` bersifat anonim; `OmnitronAuth.getActiveSessions` memerlukan pemanggil terautentikasi mana pun (`@Public({ auth: true })`), beroperasi pada identitas pemanggil sendiri — tidak dibatasi untuk admin.
- `OmnitronProject.listProjects` untuk viewer; `OmnitronProject.startStack` untuk operator; `OmnitronProject.deleteStack` untuk admin.

## Melakukan kueri layanan dari kode Anda {#querying-a-service-from-your-code}

```typescript
import { Netron } from '@omnitron-dev/titan/netron';
import { createNullLogger } from '@omnitron-dev/titan/module/logger';
import type {
  IProjectRpcService,
  IDaemonService,
} from '@omnitron-dev/omnitron/dto/services';

// `Netron` takes a logger — pass your application's, or
// `createNullLogger()` to discard Netron's own output. `create` also
// starts it, which `connect` requires.
const netron = await Netron.create(createNullLogger());
const peer   = await netron.connect('unix://~/.omnitron/daemon.sock');

const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();

// Services without a published interface are queried untyped:
const deploy = await peer.queryInterface('OmnitronDeploy');
const legacyOperations = await deploy.getHistory({ app: 'sample/test/api', limit: 20 });
```

Kode yang sama berfungsi pada daemon jarak jauh dengan mengganti URL-nya (`tcp://server:9700`).

## Anti-pola {#anti-patterns}

- **Memanggil metode yang bermutasi melalui bidang TCP publik tanpa RBAC.** Metode tingkat operator mengubah status aplikasi — ekspos hanya di balik autentikasi yang tepat.
- **Panggilan berdurasi panjang pada RPC.** Beberapa metode (deploy, pemulihan cadangan) dapat berjalan selama beberapa menit — pilih pola fire-and-forget (mulai eksekusi; lakukan polling status) daripada RPC yang ditahan lama.
- **Mengirim telemetri tanpa autentikasi ke daemon.** Worker terkelola menyimpan entri replikasi di outbox mereka. Pantau pengiriman melalui node terdaftar dan tanda terima persistensinya.
- **Memperlakukan `OmnitronSync` sebagai API publik.** Itu adalah jalur internal antar-daemon. Bentuknya dapat berubah antar rilis tanpa pemberitahuan.

## Layanan rilis dan audit {#release-and-audit-services}

`OmnitronRelease` menyediakan `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode`, dan
`deployments`. Operator dapat menggunakan `previewTests` untuk memeriksa pilihan pengujian pada
revisi proyek yang diminta sebelum memulai build. Eksekusi build dan status artefak terpisah dari riwayat
deployment. Lihat [Rilis dan verifikasi](./releases.md) untuk alur kerjanya.

`OmnitronAudit` mengekspos `available` dan `list`, keduanya dibatasi hanya untuk administrator.
Periksa ketersediaan sebelum menafsirkan hasil kosong sebagai bukti bahwa tidak ada
operasi yang terjadi. Jejak audit mencatat siapa yang meminta perubahan control-plane
beserta hasilnya.

## Administrasi Console dan SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Lihat [Akses Console](./access.md) untuk transaksi, audit, dan pencabutan sesi.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Lihat [Workspace SSH](./terminal.md) untuk kepemilikan, verifikasi host, dan I/O biner berbatas. Kedua layanan tersebut didaftarkan di master; keduanya bukan API manajemen pengguna aplikasi.


## Layanan workspace file {#file-workspace-services}

| File | ID Layanan | Metode | Batasan Peran |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + sesi manusia aktif / CLI lokal tepercaya |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | identitas layanan mesh terautentikasi |

`OmnitronFiles` adalah API administrator khusus master: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Setiap pemanggilan memvalidasi ulang otoritas manusia; mutasi dan pembacaan konten memerlukan intent audit.

`OmnitronFileNode.invoke` berjalan di setiap node dan hanya menerima protokol file bertipe v1 untuk peer layanan control-plane yang terautentikasi. Layanan ini mengimplementasikan akses OS, staging privat, dan tanda terima penulisan tahan lama (*durable write receipts*). Ini bukan proksi RPC untuk browser atau aplikasi. Lihat [Workspace file](./files.md).


Operasi penghentian, pelanjutan, perutean, dan handoff penerima di `OmnitronProject` hanya menerima kredensial mesin yang terautentikasi.
`stopStack` dan `resumeInstalledStack` mengoordinasikan operasi tersebut atas nama operator.
Node memverifikasi kepemilikan dan admisi sebelum menerapkan efek. Tanda terima tahan lamanya (*durable receipts*) tersedia bagi controller setelah terjadi gangguan transpor.

## Lihat juga {#see-also}

- [Daemon](./daemon.md) — layanan `OmnitronDaemon` + model autentikasi
- [Arsitektur](./architecture.md) — tempat layanan-layanan ini berada
- [CLI](./cli.md) — sebagian besar perintah memetakan langsung ke satu metode di sini
- [Console](./console.md) — aplikasi web menggunakan layanan yang sama

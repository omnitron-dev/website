---
sidebar_position: 6
id: "id/omnitron/services-reference"
slug: "/id/docs/omnitron/services-reference"
title: "Referensi layanan"
description: "Setiap layanan RPC yang diekspos oleh daemon — nama, metode, peran."
locale: "id"
canonicalId: "omnitron/services-reference"
canonicalSha256: "352aa6f39b4a7e18"
---

# Referensi layanan {#services-reference}

Lihat ID layanan dan jumlah metode publik untuk [sumber terindeks](../reference/api-index.mdx) di bawah ini. Peran, pembatasan transport, dan modul yang diaktifkan menentukan panggilan apa saja yang dapat dilakukan oleh klien. Administrator lokal dan peer terdaftar menggunakan layanan yang berbeda untuk meninjau transfer alur. [Autentikasi daemon](./daemon.md#auth-flow)

Periksa ulang halaman ini dari root repositori situs web, dengan mengganti jalur sampel
menggunakan checkout sumber Omni yang Anda peroleh secara terpisah:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Pemeriksaan ini membaca setiap kelas layanan beserta metode `@Public` miliknya dari daemon dan layanan kesehatan Titan yang diimpor, lalu membandingkannya dengan tabel. Lihat
[petunjuk checkout sumber](../community/contributing.md#work-on-the-documentation).

## Indeks cepat {#quick-index}

| Berkas | ID layanan (Netron) | Metode | Gerbang peran (umum) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | pembacaan control-plane (status); admin Unix lokal (alamat kontrol dan publikasi Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (izin efektif) + admin (akun) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + sesi manusia langsung / CLI lokal tepercaya |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 8 | viewer (baca) + operator (ubah) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | campuran (5 allowAnonymous; 2 terautentikasi) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (baca) + admin (ubah) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (riwayat) + operator (deploy/rollback) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (subscribe, unsubscribe, statistik) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | Pembacaan oleh viewer dan perubahan inventaris oleh operator |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 12 | Operator mempratinjau graf dan mengajukan proposal ruang. Administrator mengelola aktivasi dan pengiriman. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Administrator menyiapkan, mengundang, mencabut, mengirim, dan memeriksa tanda terima pengontrol penerima. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Identitas layanan terdaftar dan admisi transfer untuk pemeriksaan peer dan tanda terima. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | Inventaris viewer, kontrol kontainer operator, tindakan host dan gateway terbatas |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer untuk kueri dan statistik log, `service_role` untuk `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | Inventaris viewer, operasi bundel operator, perbaikan admin, latihan, dan transisi sistem |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Setiap operasi memeriksa identitas terdaftarnya, tanda tangan, atau bukti khusus seremoni. [Pemulihan pemilik](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + sesi manusia langsung / CLI lokal tepercaya |
| `project.rpc-service.ts` | `OmnitronProject` | 82 | Pembacaan dan peninjauan oleh viewer, start/stop oleh operator, administrator mengelola pendaftaran, muat ulang gateway lokal, dan protokol penerima kredensial mesin |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Inventaris viewer, pratinjau pengujian operator, log, build dan atestasi, pemangkasan dan penimpaan oleh admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Administrator instans melalui soket Unix lokal privat. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Tindakan ruang operator, alat bersakupan giliran, dan adaptor yang terhubung secara lokal. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Pembacaan control-plane, perbaikan terbatas, dan operasi latihan khusus mesin |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 1 | Statistik relai terautentikasi |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (baca); operator/admin (ingesti) |

Partisipasi kluster diekspos pada pengontrol, worker, dan daemon mandiri:

| Berkas | ID layanan (Netron) | Metode | Gerbang peran |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | pembacaan terautentikasi dan step-down administrator |

Ditambah supervisor inti:

| Berkas | ID layanan | Metode | Gerbang peran |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | campuran — lihat [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Daemon mengekspos fasad metrik yang dilindungi peran dan mengimpor layanan kesehatan Titan:

| Berkas | ID layanan | Metode | Gerbang peran |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Pembacaan viewer/control-plane (termasuk `getStorageStatus`); `flush` operator/control-plane; `cleanup` dan `evictApp` oleh admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | `live` dan `ready` bersifat publik, 5 metode mendetail memerlukan akses baca control-plane |

`OmnitronMetrics` memerlukan otorisasi untuk setiap metode. Gunakan `omnitron doctor` untuk memeriksa metode diagnostik mana yang diekspos oleh daemon tertentu ke koneksi yang tidak terautentikasi. Perintah tersebut melaporkan eksposur yang diamati sebagai `auth.anonymous-surface`.

## Konvensi penamaan {#naming-convention}

Sebagian besar ID layanan menggunakan bentuk PascalCase `Omnitron<Subsystem>` tanpa
akhiran versi. `Health@1.0.0` merupakan pengecualian, dan tidak akan
diganti namanya: ID tersebut adalah bentuk berversi milik Netron sendiri, yang dideklarasikan oleh
`@omnitron-dev/titan-health` untuk setiap aplikasi yang mengimpor modul
tersebut, sehingga bukan wewenang omnitron untuk mengubahnya. Lakukan kueri dengan menyertakan
akhiran versinya.

## Apa yang dicantumkan `availableServices` {#what-availableservices-lists}

Ketika `query_interface` gagal, daemon mencatat ID yang dimilikinya.
Daftar tersebut adalah **superset** dari halaman ini: aplikasi yang dikelola mendaftarkan
layanannya sendiri ke dalam registri Netron yang sama. Sebuah aplikasi dapat
mendaftarkan `TransformWorker` bersama layanan milik daemon sendiri.
Keberadaan sebuah nama dalam daftar tersebut bukanlah bukti bahwa itu adalah layanan daemon, dan ketiadaannya
di halaman ini bukanlah bukti adanya celah.

Lakukan kueri layanan melalui mekanisme antarmuka standar Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI dan webapp melakukan hal yang persis sama di balik layar. Antarmuka klien
bertipe diterbitkan dari subjalur `@omnitron-dev/omnitron/dto/services`
(`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`,
`IOmnitronLogsService`, `IInfraService`); layanan lainnya dapat dikueri
tanpa tipe melalui `queryInterface(serviceId)`.

## Ringkasan per layanan {#per-service-summary}

Setiap subbagian mencantumkan metode yang dapat Anda panggil secara langsung. Untuk tipe
parameter dan nilai kembalian selengkapnya, lihat `src/services/<name>.rpc-service.ts`
dan tipe `src/shared/dto/` yang diimpornya.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Aturan peringatan + pengiriman untuk ambang batas yang ditentukan operator (metrik
melebihi nilai, aplikasi crash N kali, dll.).

| Metode | Efek |
| ------ | ------ |
| `getRules()` | Semua aturan peringatan |
| `createRule(...)` | Menentukan aturan baru |
| `updateRule({id, updates})` | Memperbarui sebagian aturan |
| `deleteRule({id})` | Menghapus aturan |
| `getEvents({ruleId?, status?, limit?})` | Peristiwa peringatan yang terpicu |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Menandai sebagai telah diakui |
| `getActiveAlerts()` | Peringatan yang sedang aktif dan belum terselesaikan |
| `getSummary()` | Jumlah agregat (terbuka / diakui / terselesaikan) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Autentikasi pengguna, manajemen sesi, penerbitan JWT.

| Metode | Efek |
| ------ | ------ |
| `signIn(credentials)` | Memulai sesi; mengembalikan JWT + ID sesi |
| `validateToken({token})` | Memverifikasi JWT; mengembalikan klaim |
| `validateSession({sessionId})` | Memverifikasi ID sesi |
| `refreshSession({sessionId})` | Memperpanjang masa berlaku sesi |
| `signOut({sessionId})` | Mengakhiri sesi |
| `getActiveSessions()` | Mencantumkan sesi aktif milik pemanggil sendiri |
| `changePassword({oldPassword, newPassword})` | Pengubahan kata sandi secara mandiri |

`signIn`, `validateToken`, `validateSession`, `refreshSession`, dan
`signOut` semuanya menggunakan `allowAnonymous` (ID sesi / token merupakan
kredensialnya). `getActiveSessions` dan `changePassword` menggunakan
`@Public({ auth: true })` — pemanggil mana pun yang terautentikasi, beroperasi pada
identitasnya sendiri (tidak dibatasi khusus admin).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Pencadangan basis data, pemulihan, penjadwalan.

| Metode | Efek |
| ------ | ------ |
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
| `getBackupStatus()` | Anggaran transfer basis data efektif, hasil jadwal, eksekusi berikutnya, dan cakupan stack |
| `removeSchedule({database})` | Menghapus jadwal |
| `listOperations()` | Tanda terima pencadangan dan pemulihan yang tertunda, termasuk cadangan tidak diketahui yang telah ditinjau |
| `getOperation({id})` | Membaca tanda terima operasi yang dipertahankan, atau `null` jika tidak ada |
| `cancelOperation({id, revision})` | Meminta pembatalan revisi operasi yang ditinjau secara tepat |
| `reconcileOperation({id, revision})` | Memeriksa bukti eksekusi yang dipertahankan setelah kepemilikan backend hilang; tidak pernah memutar ulang efeknya |
| `acknowledgeUnknownBackup({id, revision, reason})` | Mencatat keputusan administrator untuk mengizinkan cadangan baru sambil mempertahankan hasil tidak diketahui dan pembatasan pemulihan; tersedia mulai 0.4.13 |

Digerakkan oleh perintah `omnitron backup`. Pembacaan (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) mensyaratkan peran
`viewer`; setiap mutasi memerlukan `admin`.

Satu ID operasi mengidentifikasi satu percobaan;
menggunakannya kembali tidak akan menjalankan pencadangan atau pemulihan lagi. Baca tanda terima terbaru
sebelum pembatalan atau rekonsiliasi: revisi yang berubah akan ditolak. Pembatalan
dapat mengembalikan `cancelling` atau `unknown` selama penyelesaian belum terkonfirmasi, dan tidak
membatalkan penulisan basis data yang sudah diterapkan oleh pemulihan. Rekonsiliasi mengamati
sumber daya eksekusi yang tercatat; rekonsiliasi tidak dapat menyimpulkan keberhasilan dari proses yang hilang atau
memutar ulang operasi yang belum terkonfirmasi. Tinjauan administratif mencatat aktor yang terautentikasi
dan revisi yang tepat; tinjauan tersebut tidak mensertifikasi arsip atau menghentikan eksekutor. Lihat
[tinjauan cadangan tidak diketahui](./cli.md#backup-unknown-review) untuk admisi daring/luring
dan persyaratan runtime yang kompatibel.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Akses kompatibilitas ke rekaman operasi per-aplikasi lawas.

| Metode | Efek |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Menolak: gunakan alur kerja penerapan rilis/stack |
| `rollback({app, deployedBy?})` | Menolak sebelum mutasi apa pun terjadi; pilih rilis sebelumnya melalui alur kerja stack |
| `getHistory({app?, limit?})` | Rekaman operasi lawas yang dipertahankan; label bukan merupakan bukti artefak |
| `listDeployableApps()` | Daftar kosong: tidak ada eksekutor artefak per-aplikasi yang terpasang |

Label strategi historis dipertahankan sebagai permintaan yang terekam, bukan bukti dari peluncuran yang telah diimplementasikan.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Penemuan target yang dikelola Omnitron di seluruh Docker dan SSH.

| Metode | Efek |
| ------ | ------ |
| `discoverContainers()` | Pindai Docker lokal |
| `discoverNodes({hosts})` | Pindai host yang diberikan melalui SSH |
| `scanAll()` | Pemindaian gabungan |

Digunakan oleh `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Bus event lintas-proses melalui Netron. Aplikasi web berlangganan di sini untuk
pembaruan UI secara langsung.

| Metode | Efek |
| ------ | ------ |
| `subscribe({channels, ...})` | Daftarkan pelanggan; mengembalikan `subscriberId` |
| `unsubscribe()` | Hapus langganan yang dimiliki oleh koneksi pemanggil |
| `getStats()` | Jumlah pelanggan |

Ketiga metode mengizinkan viewer. Publikasi bersifat internal terhadap daemon.

### `OmnitronFleet` — `fleet.rpc-service.ts` {#omnitronfleet--fleetrpc-servicets}

Operasi armada lintas-node: mendaftarkan node, mengosongkan (drain), menetapkan peran.

| Metode | Efek |
| ------ | ------ |
| `listNodes()` | Semua node yang terdaftar |
| `getNode({nodeId})` | Periksa satu node |
| `getSummary()` | Agregat kesehatan / jumlah |
| `registerNode(registration)` | Tambahkan node ke armada |
| `removeNode({nodeId})` | Hapus |
| `setRole({nodeId, role})` | Promosikan / turunkan peran node |
| `drainNode({nodeId})` | Kosongkan beban kerja dari sebuah node |

Operasi baca (`listNodes`, `getNode`, `getSummary`) memerlukan izin `viewer`;
mutasi (`registerNode`, `removeNode`, `setRole`, `drainNode`) memerlukan
`operator`. Penjadwal mencatat keaktifan lokal terhadap pendaftarannya sendiri.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Pemeriksaan kesehatan aktif — menjalankan pemeriksaan HTTP / TCP / DB sesuai permintaan.

| Metode | Efek |
| ------ | ------ |
| `checkApp({appName, port?})` | Periksa satu aplikasi |
| `checkApps()` | Periksa setiap aplikasi |
| `checkInfrastructure()` | Periksa Postgres / Redis / dll. |
| `checkAll()` | Laporan kesehatan platform lengkap |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Inventaris infrastruktur yang telah diprovisikan, kontrol kontainer, dan ingress yang dimiliki host.

| Metode | Efek |
| ------ | ------ |
| `getState()` | Status infrastruktur lengkap (kontainer, env, jaringan) |
| `listContainers()` | Semua kontainer yang dikelola |
| `getConnectionInfo({service})` | Host / port / kredensial yang teresolusi untuk layanan logis |
| `getContainerLogs({container, tail?})` | Tampilkan log terakhir dari satu kontainer |
| `startContainer({container})` | Mulai kontainer yang dikelola |
| `stopContainer({container})` | Hentikan kontainer yang dikelola |
| `removeContainer({container})` | Hapus kontainer yang dikelola |
| `reviewStack` | Periksa infrastruktur stack yang ada untuk dipertahankan tanpa melakukan rekonsiliasi |
| `provisionStack` / `inspectHostServices` | Rekonsiliasi atau periksa infrastruktur pada host yang mengeksekusi |
| `observeHostStartup` | Lakukan polling pada unit host terpilih tanpa membaca baris perintah, log, atau kredensial |
| `selectGatewayModule` | Verifikasi dan pilih modul Lua yang telah ditinjau pada gateway yang dipertahankan di bawah penghentian penerima |
| `configureHostIngress` / `getHostIngress` | Konfigurasikan kepemilikan ingress atau baca status yang dikonfigurasi/teramati |
| `checkHostIngress` / `validateHostIngress` | Periksa perubahan yang diusulkan dan validasi input publikasi |
| `applyHostIngress` / `removeHostIngress` | Publikasikan atau hapus ingress milik sebuah owner dengan pemeriksaan generasi |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Pulihkan owner atau batalkan pengambilalihan menggunakan generasi yang diharapkan |
| `recoverHostIngress` | Pulihkan publikasi ingress yang terganggu |

Viewer dapat membaca inventaris dan log. Memulai, menghentikan, dan menghapus kontainer
memerlukan operator atau administrator. Detail koneksi, provisi, inspeksi host,
dan pemilihan gateway mengizinkan operator, administrator, dan mesin yang
terautentikasi. Konfigurasi ingress, pemulihan balik pengambilalihan, dan pemulihan
memerlukan `admin` atau `service_role`. Kredensial layanan hanya memberikan akses ke metode yang mengizinkannya.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Integrasi Kubernetes.

| Metode | Efek |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Daftar pod |
| `getPod({name, namespace?})` | Satu pod |
| `deletePod({name, namespace?})` | Hapus pod |
| `getPodLogs({name, namespace?, tail?})` | Tampilkan log terakhir |
| `listDeployments({namespace?})` | Daftar deployment |
| `scaleDeployment({name, replicas, namespace?})` | Skalakan |
| `restartDeployment({name, namespace?})` | Mulai ulang bertahap (rolling restart) |
| `listServices({namespace?})` | Daftar layanan |
| `execInPod({pod, command, namespace?})` | Jalankan perintah di dalam pod |

Dijalankan oleh `omnitron k8s ...`. Setiap metode memerlukan `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Kueri + streaming log.

| Metode | Efek |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filter log |
| `getLogStats()` | Statistik ukuran + rotasi log per-aplikasi |
| `getIngestionStats()` | Total log yang masuk / dibuang dan kedalaman buffer |
| `streamLogs({app?, level?, search?, tail?, since?})` | Entri `tail` terakhir, dari yang terlama ke terbaru (default 100) |

`omnitron logs` memanggil `queryLogs` atau `streamLogs`. Perhatikan bahwa
filter teks lengkapnya adalah `search`, bukan `grep`, dan `streamLogs` bekerja
secara polling — metode ini mengembalikan satu halaman yang berakhir pada waktu saat ini,
dan tidak menahan langganan tetap terbuka.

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
| Pemulihan tahap pasif | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Pengiriman dan aktivasi sistem | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| Pembaruan | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Peluncuran backend terkelola | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Mencakup mekanisme bilah waktu aktif (uptime-bar) yang digunakan aplikasi web untuk menggambar
bilah ketersediaan hijau/kuning/merah.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Otomatisasi Xec dan shell, digunakan bersama oleh Console, CLI, dan MCP lokal. Mulai Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun`, dan ID eksekusi stabil yang dibuat oleh pemanggil berbagi satu kontrak eksekusi yang persisten. Semua metode memerlukan `admin`; sesi manusia divalidasi ulang di batas layanan. Mutasi harus mencatat maksud audit sebelum berlaku.

| Metode | Efek |
| ------ | ------ |
| `createPipeline(definition)` | Definisikan sebuah pipeline |
| `updatePipeline({id, definition, expectedRevision})` | Ganti definisi yang telah ditinjau secara bersyarat, dengan mempertahankan ID dan riwayat eksekusinya |
| `getPipeline({id})` | Baca satu pipeline, revisinya, dan kapabilitas pembaruan bersyaratnya |
| `listPipelines()` | Daftar semua definisi yang terdaftar |
| `listWorkspace({project, stack?, limit?})` | Mengembalikan definisi dan ringkasan eksekusi historis untuk ruang kerja yang dipilih. Definisi menggunakan target saat ini dan eksekusi menggunakan target yang tercatat saat admisi. |
| `deletePipeline({id})` | Hapus sebuah pipeline |
| `prepareRun({runId, id, expectedRevision, params?})` | Simpan permintaan yang stabil tanpa mengeksekusinya |
| `startRun({runId, expectedDigest, params?})` | Klaim permintaan yang telah ditinjau sekali saja, atau pulihkan tanda terima yang sudah ada |
| `resumeRun({runId, expectedDigest, params?})` | Lanjutkan checkpoint yang telah ditinjau, pertahankan pekerjaan yang selesai dan blokir efek yang tidak pasti |
| `reconcileRun({runId})` | Periksa tanda terima peluncuran jarak jauh tanpa melakukan dispatch, mempertahankan konvergensi target atau hasil yang tidak diketahui |
| `executePipeline({runId, id, expectedRevision, params?})` | Persiapkan dan mulai melalui kontrak ID eksekusi stabil yang sama |
| `cancelRun({runId})` | Minta pembatalan dan tunggu eksekusi yang dimiliki |
| `getRunStatus({runId})` | Satu eksekusi dengan output per-langkah yang dibatasi dan diagnostik |
| `listRuns({pipelineId?, limit?})` | Ringkasan riwayat yang dibatasi; mengecualikan output langkah dan parameter |

Lihat [Otomatisasi Xec](./automation.md) untuk batas eksekusi, peninjauan revisi, pembatalan, dan pemulihan kegagalan. Langkah `kind: "release"` membawa `PipelineReleaseTarget`: proyek terdaftar, stack, aplikasi, identitas artefak produsen, dan entri terkompilasi relatif terhadap paket. Pemilik residen yang terverifikasi menyediakan file yang dapat dieksekusi. Rekaman `PipelineReleaseExecution` per-percobaan memisahkan bukti instalasi dan pemilik yang diamati dari definisi yang tersimpan. Lihat [langkah rilis yang disematkan](./automation.md#execute-a-pinned-release). Proses anak bukanlah sandbox untuk kode agen yang tidak tepercaya.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` khusus untuk admin: metode ini mengambil deklarasi bootstrap
dalam proses anak terbatas (bounded child processes) dan menyimpan snapshot terakhir yang berhasil.
Metode ini mengembalikan `refreshed` dan `failures` per aplikasi, serta mempertahankan metadata sebelumnya
jika terjadi kegagalan. Operasi viewer `getTopology` dan `getTopologyWorkspace` melaporkan sumber
deklarasi, waktu pengambilan, dan peringatan cakupan tanpa mengimpor kode bootstrap. Lihat
[cakupan deklarasi](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` adalah operasi viewer eksplisit. Metode ini membandingkan hash arsip yang disimpan dan jumlah byte dengan katalog rilis, melaporkan titik masuk terpasang yang dimodifikasi serta metadata build framework, dan tidak pernah membuat tanda terima peluncuran (launch receipts). Padanan node-nya, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, menerima kunci inventaris pemilik kanonis dan mengizinkan pembaca manusia serta identitas layanan klaster terautentikasi. Keduanya bersifat hanya-baca, terbatas, dan tidak disertakan dalam polling status. Lihat [bukti rilis](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` adalah operasi viewer. Metode ini mengembalikan pemeriksaan
prasyarat berstempel waktu, perubahan yang direncanakan, dan cakupan yang belum terverifikasi secara eksplisit tanpa
memprovisikan atau mengimpor bootstrap aplikasi. Nama konfigurasi yang diimpor
diselesaikan ke cakupan runtime yang sama dengan Start; laporan mempertahankan nama proyek
dan stack publik. Pembaca bersamaan berbagi inspeksi yang sedang berjalan. Lihat
[kesiapan sebelum memulai](./console.md#stacks).

Registri proyek dan stack mengekspos pemeriksaan rilis, operasi akun, kepemilikan infrastruktur, dan tanda terima siklus hidup per node.

| Kategori metode | Metode |
| --------------- | ------ |
| Proyek | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Aplikasi proyek dan topologi | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Ruang kerja target | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Inventaris stack | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Siklus hidup | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Kepemilikan infrastruktur | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Konfigurasi host | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Akun stack | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Penghentian dan kelanjutan penerima | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Perutean dan serah terima penerima | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Penempatan | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Persiapan rilis | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migrasi dan pemulihan | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations` |
| Deployment | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, review? })`
khusus untuk admin. Tanpa `review`, metode ini mempratinjau muat ulang gateway working-tree lokal
untuk satu perubahan `lua/*.lua` di antara dua commit Git 40-karakter yang berbeda
terhadap checkout yang terpasang dan kontainer yang dipertahankan (`operation: 'reload'` atau
`'adopt'`). Meneruskan digest `review` SHA-256 64-karakter yang dikembalikan akan menerapkan
transisi persis tersebut dan mengaudit `project.infrastructure.reload-gateway` tanpa
mencatat jalur lokal, konten file, atau observasi worker.

`reviewGatewayPreparation` dan `retryPublishedApplications` (keduanya khusus admin)
mengoordinasikan pemulihan yang ditinjau setelah unggahan gateway langsung yang ditolak.
`reviewGatewayPreparation` memverifikasi kedua pohon aplikasi yang terpasang, pemilih
langsung, generasi yang melayani, dan bukti penolakan di bawah lease host, lalu mengembalikan
`{ gatewayReview }`. Meneruskan `gatewayReview` ke `retryPublishedApplications`
melakukan satu kali percobaan ulang statis saja tanpa menginstal ulang aplikasi, mengubah
pemilih, atau memuat ulang gateway.

`updateProject({ name, path })` mengubah lokasi terdaftar sambil mempertahankan
nama proyek, riwayat pendaftaran, pengaturan stack yang diaktifkan, dan namespace ruang kerja.
Basename direktori bukanlah permintaan penggantian nama. Hentikan stack yang sedang berjalan/mulai berjalan sebelum
memindahkan proyek ke direktori rilis lain. Konfigurasi dimuat ulang dari
jalur baru pada pemulaian berikutnya. Jalur yang ditolak membiarkan pendaftaran tidak berubah.
Gunakan direktori rilis yang tidak dapat diubah (immutable) untuk pembaruan; symlink `current` yang dapat diubah
dapat menyebabkan definisi proses dan identitas paket terpasang menjadi tidak selaras.

Peran: semua operasi baca (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) dibatasi pada
`viewer`; `startStack`, `stopStack`, dan `resumeInstalledStack` pada `operator`; CRUD proyek
(`addProject`, `updateProject`, `removeProject`) dan CRUD stack
(`createStack`, `deleteStack`) pada `admin`. Mutasi target (`saveTopologyDraft`,
`planTopology`, `applyTopologyPlan`) juga memerlukan `admin`. Operasi tersebut menyimpan intensi target,
bukan konfigurasi deployment yang dapat dieksekusi. Lihat [kontrak ruang kerja](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` dan
`stopStack({ project, stack, review?, keepInfrastructure? })` berbagi mode boolean
ketat yang sama. Jika dihilangkan atau `false`, kontainer stack akan dihapus setelah aplikasi
berhenti; `true` mempertahankannya beserta kepemilikannya. String, angka, dan `null` tidak
valid. Mode tersebut merupakan bagian dari digest tinjauan, rencana node, dan izin klaster
yang ditandatangani; mengubahnya akan membatalkan tinjauan. Tanda terima retensi yang dikonfirmasi mencatat
`keepInfrastructure: true`, `keptContainers`, dan daftar `removedContainers` yang kosong.
`stopOperation.keepInfrastructure` publik membawa mode yang dipilih melintasi pemuatan ulang halaman
dan backend. Retensi mempertahankan pilihan rilis tetapi menonaktifkan pemulaian aplikasi
otomatis, sama seperti penghentian penuh. Hal ini tidak menambahkan jalur eksekusi khusus
administrator atau memberikan izin kepada viewer untuk melakukan mutasi.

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

Sinkronisasi status lintas-daemon (service-to-service, digunakan dalam
mode klaster).

| Metode | Efek |
| ------ | ---- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Tarik data sinkronisasi yang tertunda |
| `issueAlertDrill()` | Antrekan insiden uji bertanda pada worker untuk pengontrol terautentikasi |
| `inspectAlertDrill(ticket)` | Baca bukti worker untuk tiket asli. Kedua metode drill memerlukan `service_role`. |
| `ackDrained({ids})` | Akui apa yang telah diambil secara tahan lama oleh pemanggil |
| `getSyncStatus()` | Status sinkronisasi saat ini |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Baca halaman terbatas metrik historis yang disimpan; identitas admin atau layanan |
| `acknowledgeReconciliation({proofs})` | Selesaikan bukti yang disimpan terhadap bukti basis data yang terikat payload (khusus identitas layanan) |

`drainBuffer` dan `readUnverifiedMetrics` menerima administrator dan mesin terautentikasi. Hanya `service_role` yang dapat mengakui batch yang dikuras atau menyelesaikan bukti historis. Administrator memeriksa dan memperbaiki catatan melalui `OmnitronNodes.reconcileNodeMetrics` pada pengontrol. Pemeriksaan adalah perilaku default. Teruskan `restore: true` untuk perbaikan. Pengontrol mengikat setiap batch ke koneksi node terautentikasinya. Semua peran baca Console dan mesin terautentikasi dapat memanggil `getSyncStatus`.

Replikasi produksi menggunakan koneksi mesh terautentikasi master untuk menarik
batch `drainBuffer` dari setiap slave. Master menyerap batch sebelum memanggil
`ackDrained`; entri yang tertunda tetap tersedia untuk percobaan ulang hingga diakui.
Entri yang ditolak tetap tertunda. Entri yang dibuang secara permanen dicatat sebagai
kesalahan dan diakui secara eksplisit.

Periksa entri yang tertunda, pengakuan
terakhir, keterjangkauan node, dan log mesh saat mendiagnosis replikasi.
Pembacaan yang tidak tersedia berarti tidak diketahui, bukan backlog kosong.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Inventaris host.

| Metode | Efek |
| ------ | ---- |
| `getSnapshot({ fresh? }?)` | CPU host, memori, mount, antarmuka eksternal, kontainer, dan daemon yang berjalan. Pembacaan baru menunggu satu pengumpulan bersama saat snapshot yang di-cache telah menua. |

Aplikasi web menggunakan ini untuk kartu host-info.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

`getRelayStats()` mengembalikan statistik relay kepada pembaca yang berwenang dan peer mesin di master. Worker menggunakan protokol `OmnitronSync` terautentikasi untuk replikasi log dan metrik. Pengontrol mengakui data yang telah di-commit. Lihat [bukti replikasi](./cluster.md).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Pengontrol, worker, dan daemon mandiri melaporkan partisipasinya. Pengontrol yang terdaftar juga melaporkan lease PostgreSQL-nya.

| Metode | Efek |
| --- | --- |
| `getClusterState()` | Otoritas, alasan, epoch tahan lama, kesegaran lease, pemimpin yang diamati, dan jumlah peer |
| `stepDown()` | Turun pangkat secara lokal dan lepaskan epoch pengontrol ini |
| `isLeader()` | Apakah node ini memegang lease segar yang terkonfirmasi |

Semua operasi baca memerlukan viewer/operator/admin atau identitas layanan control-plane.
Step-down memerlukan administrator. Metode
pemungutan suara anonim dan heartbeat sebelumnya telah dihapus. Observasi lease bukan
merupakan pagar (fence) untuk efek jarak jauh; lihat [koordinasi klaster](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Penyerapan + kueri trace terdistribusi.

| Metode | Efek |
| ------ | ---- |
| `ingestSpan(span)` | Kirim satu span |
| `ingestBatch({spans})` | Kirim banyak |
| `getTrace({traceId})` | Satu trace |
| `queryTraces(filter)` | Filter berdasarkan layanan / durasi / status / rentang waktu |
| `getServiceMap()` | Topologi panggilan layanan turunan |

## Ringkasan peran otorisasi {#auth-role-recap}

| Peran       | Anggota                            | Kapabilitas umum |
| ----------- | ---------------------------------- | ---------------- |
| `viewer`    | `viewer`, `operator`, `admin`      | Inspeksi hanya-baca |
| `operator`  | `operator`, `admin`                | Siklus hidup + penskalaan |
| `admin`     | Hanya `admin`                      | Eksekusi arbitrer, otomatisasi, SSH, penonaktifan, rahasia, perubahan peran |
| anonim      | siapa pun dengan akses soket       | `ping` dan endpoint masuk/sesi publik |

Metode pada layanan yang sama dapat memiliki peran yang berbeda:
- `OmnitronAuth.signIn` bersifat anonim;
  `OmnitronAuth.getActiveSessions` memerlukan pemanggil terautentikasi mana pun
  (`@Public({ auth: true })`), beroperasi pada identitas pemanggil sendiri
  — tidak dibatasi pada admin.
- `OmnitronProject.listProjects` adalah viewer;
  `OmnitronProject.startStack` adalah operator; `OmnitronProject.deleteStack`
  adalah admin.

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

Kode yang sama dapat bekerja terhadap daemon jarak jauh dengan mengganti URL-nya
(`tcp://server:9700`).

## Anti-pattern {#anti-patterns}

- **Memanggil metode mutasi melalui bidang TCP publik tanpa
  RBAC.** Metode tingkat operator mengubah status aplikasi — ekspos hanya
  di balik autentikasi yang tepat.
- **Panggilan yang berjalan lama pada RPC.** Beberapa metode (deploy, pemulihan
  cadangan) dapat berjalan selama beberapa menit — pilih pola fire-and-forget
  (mulai proses; lakukan polling status) daripada RPC yang ditahan lama.
- **Mengirim telemetri yang tidak terautentikasi ke daemon.** Worker terkelola menyimpan entri replikasi di outbox-nya. Pantau pengiriman melalui node terdaftar dan tanda terima persistensinya.
- **Memperlakukan `OmnitronSync` sebagai API publik.** Layanan ini adalah mekanisme internal
  antar-daemon. Bentuknya dapat berubah antar-rilis tanpa
  pemberitahuan.

## Layanan rilis dan audit {#release-and-audit-services}

`OmnitronRelease` menyediakan `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode`, dan
`deployments`. Operator dapat menggunakan `previewTests` untuk memeriksa pilihan pengujian pada
revisi proyek yang diminta sebelum memulai build. Eksekusi build dan status artefak terpisah dari riwayat
deployment. Lihat [Rilis dan verifikasi](./releases.md) untuk alur kerjanya.

`OmnitronAudit` mengekspos `available` dan `list`, keduanya dibatasi untuk administrator.
Periksa ketersediaan sebelum menafsirkan hasil kosong sebagai bukti bahwa tidak ada
operasi yang terjadi. Jejak audit mencatat siapa yang meminta perubahan bidang
kontrol beserta hasilnya.

## Administrasi konsol dan SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Lihat [Akses konsol](./access.md) untuk transaksi, audit, dan pencabutan akses.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Lihat [Ruang kerja SSH](./terminal.md) untuk kepemilikan, verifikasi host, dan I/O biner terbatas. Kedua layanan ini terdaftar di master; keduanya bukan API manajemen pengguna aplikasi.


## Layanan ruang kerja berkas {#file-workspace-services}

| Berkas | ID layanan | Metode | Pembatasan peran |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + sesi manusia aktif / CLI lokal tepercaya |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | identitas layanan mesh terautentikasi |

`OmnitronFiles` adalah API administrator khusus master: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Setiap panggilan memvalidasi ulang otoritas manusia; mutasi dan pembacaan konten memerlukan maksud audit.

`OmnitronFileNode.invoke` berjalan di setiap node dan hanya menerima protokol berkas bertipe v1 untuk peer layanan bidang kontrol yang terautentikasi. Layanan ini mengimplementasikan akses OS, staging privat, dan tanda terima penulisan tahan lama. Layanan ini bukan proxy RPC peramban atau aplikasi. Lihat [Ruang kerja berkas](./files.md).


Operasi penghentian penerima, pelanjutan, perutean, dan serah terima di `OmnitronProject` hanya menerima kredensial mesin yang terautentikasi.
`stopStack` dan `resumeInstalledStack` mengoordinasikannya atas nama operator.
Node memverifikasi kepemilikan dan penerimaan sebelum menerapkan efek. Tanda terima
tahan lamanya tersedia bagi pengendali setelah gangguan transport.

## Lihat juga {#see-also}

- [Daemon](./daemon.md) — layanan `OmnitronDaemon` + model autentikasi
- [Arsitektur](./architecture.md) — tempat layanan-layanan ini berada
- [CLI](./cli.md) — sebagian besar perintah dipetakan langsung ke satu metode di sini
- [Konsol](./console.md) — aplikasi web menggunakan layanan yang sama

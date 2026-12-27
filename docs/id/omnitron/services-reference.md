---
sidebar_position: 6
id: "id/omnitron/services-reference"
slug: "/id/docs/omnitron/services-reference"
title: "Referensi layanan"
description: "Setiap layanan RPC yang diekspos oleh daemon — nama, metode, dan peran."
locale: "id"
canonicalId: "omnitron/services-reference"
canonicalSha256: "b36b1d8b8dd81c21"
---

# Referensi layanan {#services-reference}

Cari ID layanan dan jumlah metode publik untuk [sumber terindeks](../reference/api-index.mdx) di bawah ini. Peran, pembatasan transport, dan modul yang diaktifkan menentukan panggilan mana yang dapat dilakukan klien. Administrator lokal dan peer terdaftar menggunakan layanan yang berbeda untuk meninjau transfer alur. [Autentikasi daemon](./daemon.md#auth-flow)

Periksa ulang halaman ini dari root repositori situs web dengan mengganti jalur contoh
menggunakan salinan sumber Omni yang Anda peroleh secara terpisah:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Pemeriksaan ini membaca setiap kelas layanan beserta metode `@Public` miliknya dari daemon dan layanan kesehatan Titan yang diimpor, lalu membandingkannya dengan tabel. Lihat
[petunjuk checkout sumber](../community/contributing.md#work-on-the-documentation).

## Indeks cepat {#quick-index}

| Berkas | ID layanan (Netron) | Metode | Gerbang peran (umum) |
| ------ | ------------------- | ------ | -------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | pembacaan control-plane (status); admin Unix lokal (alamat kontrol dan publikasi Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (izin efektif) + admin (akun) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + sesi manusia aktif / CLI lokal tepercaya |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 8 | viewer (baca) + operator (mutasi) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | campuran (5 allowAnonymous; 2 terautentikasi) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (baca) + admin (mutasi) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (riwayat) + operator (deploy/rollback) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (subscribe, unsubscribe, stats) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | Pembacaan viewer dan perubahan inventaris operator |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 12 | Operator mempratinjau grafik dan mengajukan proposal room. Administrator mengelola aktivasi dan pengiriman. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Administrator menyiapkan, mengundang, mencabut, mengirimkan, dan memeriksa tanda terima controller penerima. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Identitas layanan terdaftar dan penerimaan transfer untuk pemeriksaan dan tanda terima peer. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | Inventaris viewer, kontrol kontainer operator, tindakan host dan gateway terbatas |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer untuk kueri log dan statistik, `service_role` untuk `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | Inventaris viewer, operasi bundel operator, perbaikan admin, latihan, dan transisi sistem |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Setiap operasi memeriksa identitas terdaftar, tanda tangan, atau bukti khusus seremoni. [Pemulihan pemilik](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + sesi manusia aktif / CLI lokal tepercaya |
| `project.rpc-service.ts` | `OmnitronProject` | 82 | Pembacaan dan peninjauan viewer, start/stop operator, administrator mengelola pendaftaran, pemuatan ulang gateway lokal, dan protokol penerima kredensial mesin |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Inventaris viewer, pratinjau uji operator, log, build dan atestasi, pemangkasan dan penimpaan admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Administrator instans melalui soket Unix lokal privat. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Tindakan room operator, alat berbasis giliran (turn-scoped), dan adaptor yang terhubung secara lokal. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Pembacaan control-plane, perbaikan terbatas, dan operasi latihan khusus mesin |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 1 | Statistik relai terautentikasi |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (baca); operator/admin (ingesti) |

Partisipasi kluster diekspos pada controller, worker, dan daemon mandiri:

| Berkas | ID layanan (Netron) | Metode | Gerbang peran |
| ------ | ------------------- | ------ | ------------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | pembacaan terautentikasi dan pengunduran diri (step-down) administrator |

Ditambah supervisor inti:

| Berkas | ID layanan | Metode | Gerbang peran |
| ------ | ---------- | ------ | ------------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | campuran — lihat [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Daemon mengekspos fasad metrik yang dilindungi peran dan mengimpor layanan kesehatan Titan:

| Berkas | ID layanan | Metode | Gerbang peran |
| ------ | ---------- | ------ | ------------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Pembacaan viewer/control-plane (termasuk `getStorageStatus`); `flush` operator/control-plane; `cleanup` dan `evictApp` admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | `live` dan `ready` publik, 5 metode terperinci memerlukan akses baca control-plane |

`OmnitronMetrics` memerlukan otorisasi untuk setiap metode. Gunakan `omnitron doctor` untuk memeriksa metode diagnostik mana yang diekspos oleh daemon tertentu ke koneksi yang tidak terautentikasi. Perintah ini melaporkan eksposur yang teramati sebagai `auth.anonymous-surface`.

## Konvensi penamaan {#naming-convention}

Sebagian besar ID layanan menggunakan bentuk PascalCase `Omnitron<Subsystem>` tanpa
akhiran versi. `Health@1.0.0` adalah pengecualian, dan tidak akan
diganti namanya: ID tersebut adalah bentuk berversi milik Netron sendiri, yang dideklarasikan oleh
`@omnitron-dev/titan-health` untuk setiap aplikasi yang mengimpor
modul tersebut, sehingga bukan wewenang omnitron untuk mengubahnya. Lakukan kueri dengan
menyertakan akhiran tersebut.

## Apa yang tercantum dalam `availableServices` {#what-availableservices-lists}

Ketika `query_interface` gagal, daemon mencatat ID yang dimilikinya.
Daftar tersebut adalah **superset** dari halaman ini: aplikasi terkelola mendaftarkan
layanannya sendiri ke dalam registri Netron yang sama. Suatu aplikasi dapat
mendaftarkan `TransformWorker` di samping layanan milik daemon itu sendiri.
Adanya nama dalam daftar tersebut bukanlah bukti bahwa itu adalah layanan daemon, dan ketiadaannya
dari halaman ini bukanlah bukti adanya celah.

Kueri layanan melalui mekanisme antarmuka standar Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI dan aplikasi web melakukan hal yang persis sama di balik layar. Antarmuka klien
bertipe dipublikasikan dari subpath `@omnitron-dev/omnitron/dto/services`
(`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`,
`IOmnitronLogsService`, `IInfraService`); layanan lain dapat dikueri
tanpa tipe melalui `queryInterface(serviceId)`.

## Ringkasan per layanan {#per-service-summary}

Setiap subbagian mencantumkan metode yang dapat Anda panggil secara langsung. Untuk tipe
parameter dan nilai kembalian secara lengkap, lihat `src/services/<name>.rpc-service.ts`
dan tipe `src/shared/dto/` yang diimpornya.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Aturan peringatan + pengiriman untuk ambang batas yang ditentukan operator (metrik
melebihi nilai, aplikasi mengalami crash N kali, dll.).

| Metode | Efek |
| ------ | ---- |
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
| ------ | ---- |
| `signIn(credentials)` | Memulai sesi; mengembalikan JWT + ID sesi |
| `validateToken({token})` | Memverifikasi JWT; mengembalikan klaim |
| `validateSession({sessionId})` | Memverifikasi ID sesi |
| `refreshSession({sessionId})` | Memperpanjang masa berlaku sesi |
| `signOut({sessionId})` | Menghapus sesi |
| `getActiveSessions()` | Menampilkan daftar sesi aktif milik pemanggil sendiri |
| `changePassword({oldPassword, newPassword})` | Pengubahan kata sandi layanan mandiri |

`signIn`, `validateToken`, `validateSession`, `refreshSession`, dan
`signOut` semuanya bersifat `allowAnonymous` (ID sesi / token adalah
kredensialnya). `getActiveSessions` dan `changePassword` bersifat
`@Public({ auth: true })` — pemanggil terautentikasi mana pun, yang beroperasi pada
identitasnya sendiri (tidak dibatasi untuk admin).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Pencadangan basis data, pemulihan, penjadwalan.

| Metode | Efek |
| ------ | ---- |
| `createBackup({database, compress?, operationId?})` | Pencadangan satu kali untuk satu basis data |
| `createArtifactBackup({project, stack, kind, bucket?})` | Mengambil `storage-objects` (bucket eksplisit) atau `tor-keys` milik satu stack |
| `createAllBackups(...)` | Mencadangkan setiap basis data yang terdaftar |
| `createFullBackup(...)` | Pencadangan penuh termasuk status non-basis data |
| `listBackups({database?})` | Menampilkan daftar cadangan yang tersedia |
| `restoreBackup({backupId, operationId?})` | Memulihkan dari cadangan |
| `deleteBackup({backupId})` | Menghapus berkas cadangan |
| `setSchedule({database, cron})` | Mengonfigurasi pencadangan berulang |
| `getSchedule({database})` | Membaca jadwal saat ini |
| `listSchedules()` | Setiap jadwal yang dikonfigurasi |
| `getBackupStatus()` | Anggaran transfer basis data efektif, hasil jadwal, eksekusi berikutnya, dan cakupan stack |
| `removeSchedule({database})` | Menghapus jadwal |
| `listOperations()` | Tanda terima pencadangan dan pemulihan yang tertunda, termasuk cadangan tidak dikenal yang telah ditinjau |
| `getOperation({id})` | Membaca tanda terima operasi yang dipertahankan, atau `null` jika tidak ada |
| `cancelOperation({id, revision})` | Meminta pembatalan revisi operasi tepat yang telah ditinjau |
| `reconcileOperation({id, revision})` | Memeriksa bukti eksekusi yang dipertahankan setelah kepemilikan backend hilang; tidak pernah memutar ulang efeknya |
| `acknowledgeUnknownBackup({id, revision, reason})` | Mencatat keputusan administrator untuk mengizinkan cadangan baru sambil mempertahankan hasil tidak dikenal dan pembatasan pemulihan; tersedia mulai 0.4.13 |

Dijalankan melalui perintah `omnitron backup`. Operasi baca (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) dibatasi pada
`viewer`; setiap mutasi memerlukan `admin`.

ID operasi mengidentifikasi satu percobaan;
menggunakannya kembali tidak akan mengeksekusi pencadangan atau pemulihan lagi. Baca tanda terima terbaru
sebelum pembatalan atau rekonsiliasi: revisi yang telah berubah akan ditolak. Pembatalan
dapat mengembalikan `cancelling` atau `unknown` selama penyelesaian belum dikonfirmasi, dan tidak
membatalkan penulisan basis data yang sudah diterapkan oleh pemulihan. Rekonsiliasi mengamati
sumber daya eksekusi yang tercatat; proses ini tidak dapat menyimpulkan keberhasilan dari proses yang hilang atau
memutar ulang operasi yang belum dikonfirmasi. Tinjauan administratif mencatat aktor yang terautentikasi
dan revisi tepatnya; tindakan ini tidak mensertifikasi arsip atau menghentikan eksekutor. Lihat
[tinjauan cadangan tidak dikenal](./cli.md#backup-unknown-review) untuk penerimaan online/offline
dan persyaratan runtime yang kompatibel.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Akses kompatibilitas ke rekaman operasi per aplikasi lama.

| Metode | Efek |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Menolak: gunakan alur kerja deployment rilis/stack |
| `rollback({app, deployedBy?})` | Menolak sebelum mutasi apa pun; pilih rilis sebelumnya melalui alur kerja stack |
| `getHistory({app?, limit?})` | Rekaman operasi lama yang dipertahankan; label bukan merupakan bukti artefak |
| `listDeployableApps()` | Daftar kosong: tidak ada eksekutor artefak per aplikasi yang terpasang |

Label strategi historis dipertahankan sebagai permintaan yang tercatat, bukan bukti dari peluncuran yang telah diimplementasikan.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Penemuan target yang dikelola Omnitron di Docker dan SSH.

| Metode | Efek |
| ------ | ------ |
| `discoverContainers()` | Pindai Docker lokal |
| `discoverNodes({hosts})` | Pindai host yang diberikan via SSH |
| `scanAll()` | Pemindaian gabungan |

Digunakan oleh `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Bus event lintas proses melalui Netron. Aplikasi web berlangganan di sini untuk
pembaruan UI secara langsung.

| Metode | Efek |
| ------ | ------ |
| `subscribe({channels, ...})` | Daftarkan pelanggan; mengembalikan `subscriberId` |
| `unsubscribe()` | Hentikan langganan yang dimiliki oleh koneksi pemanggil |
| `getStats()` | Jumlah pelanggan |

Ketiga metode mengizinkan viewer. Publikasi bersifat internal pada daemon.

Konstanta channel bertipe dan payload event diekspor dari
`@omnitron-dev/omnitron/dto/events` (`APP_EVENTS`, `INFRA_EVENTS`,
`ALERT_EVENTS`, `METRICS_EVENTS`, `PROJECT_EVENTS`, `STACK_EVENTS`,
`NODE_EVENTS`, `DAEMON_EVENTS`, `ALL_EVENT_CHANNELS`, `DAEMON_EVENT_TASK` =
`'omnitron:event'`, serta tipe `DaemonEvent<T>` dan `EventChannel`):

```typescript
import {
  APP_EVENTS,
  ALERT_EVENTS,
  DAEMON_EVENT_TASK,
  type DaemonEvent,
  type EventChannel,
} from '@omnitron-dev/omnitron/dto/events';

const channels: EventChannel[] = [
  APP_EVENTS.STARTED,
  APP_EVENTS.CRASHED,
  ALERT_EVENTS.FIRED,
];

function handleDaemonEvent(event: DaemonEvent) {
  if (event.channel === ALERT_EVENTS.FIRED) {
    console.warn(`[${DAEMON_EVENT_TASK}]`, event.data);
  }
}
```

### `OmnitronFleet` — `fleet.rpc-service.ts` {#omnitronfleet--fleetrpc-servicets}

Operasi armada lintas node: mendaftarkan node, mengosongkan beban (drain), dan menetapkan peran.

| Metode | Efek |
| ------ | ------ |
| `listNodes()` | Semua node terdaftar |
| `getNode({nodeId})` | Periksa satu node |
| `getSummary()` | Kesehatan / jumlah agregat |
| `registerNode(registration)` | Tambahkan node ke armada |
| `removeNode({nodeId})` | Hapus |
| `setRole({nodeId, role})` | Promosikan / turunkan peran node |
| `drainNode({nodeId})` | Kosongkan beban kerja dari sebuah node |

Operasi baca (`listNodes`, `getNode`, `getSummary`) memerlukan peran `viewer`;
mutasi (`registerNode`, `removeNode`, `setRole`, `drainNode`)
memerlukan `operator`. Scheduler mencatat keaktifan lokal terhadap pendaftarannya sendiri.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Probe kesehatan aktif — menjalankan pemeriksaan HTTP / TCP / DB sesuai permintaan.

| Metode | Efek |
| ------ | ------ |
| `checkApp({appName, port?})` | Probe satu aplikasi |
| `checkApps()` | Probe setiap aplikasi |
| `checkInfrastructure()` | Probe Postgres / Redis / dll. |
| `checkAll()` | Laporan kesehatan platform lengkap |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Inventaris infrastruktur yang disediakan, kontrol kontainer, dan ingress milik host.

| Metode | Efek |
| ------ | ------ |
| `getState()` | Status infrastruktur lengkap (kontainer, env, jaringan) |
| `listContainers()` | Semua kontainer terkelola |
| `getConnectionInfo({service})` | Host / port / kredensial yang terselesaikan untuk layanan logis |
| `getContainerLogs({container, tail?})` | Ambil bagian akhir log satu kontainer |
| `startContainer({container})` | Mulai kontainer terkelola |
| `stopContainer({container})` | Hentikan kontainer terkelola |
| `removeContainer({container})` | Hapus kontainer terkelola |
| `reviewStack` | Periksa infrastruktur stack yang ada untuk dipertahankan tanpa merekonsiliasinya |
| `provisionStack` / `inspectHostServices` | Rekonsiliasi atau periksa infrastruktur pada host yang mengeksekusi |
| `observeHostStartup` | Lakukan polling unit host terpilih tanpa membaca baris perintah, log, atau kredensial |
| `selectGatewayModule` | Verifikasi dan pilih modul Lua yang ditinjau pada gateway yang dipertahankan selama penghentian penerima |
| `configureHostIngress` / `getHostIngress` | Konfigurasikan kepemilikan ingress atau baca status yang dikonfigurasi/diamati |
| `checkHostIngress` / `validateHostIngress` | Periksa perubahan yang diusulkan dan validasi input publikasi |
| `applyHostIngress` / `removeHostIngress` | Publikasikan atau hapus ingress milik owner dengan pemeriksaan generasi |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Pulihkan owner atau batalkan pengambilalihan menggunakan generasi yang diharapkan |
| `recoverHostIngress` | Pulihkan publikasi ingress yang terganggu |

Viewer dapat membaca inventaris dan log. Memulai, menghentikan, dan menghapus kontainer
memerlukan operator atau administrator. Detail koneksi, penyediaan, pemeriksaan host,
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
| `getPodLogs({name, namespace?, tail?})` | Ambil bagian akhir log |
| `listDeployments({namespace?})` | Daftar deployment |
| `scaleDeployment({name, replicas, namespace?})` | Ubah skala |
| `restartDeployment({name, namespace?})` | Mulai ulang bergulir |
| `listServices({namespace?})` | Daftar layanan |
| `execInPod({pod, command, namespace?})` | Jalankan perintah di dalam pod |

Digerakkan oleh `omnitron k8s ...`. Setiap metode memerlukan `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Kueri log + streaming.

| Metode | Efek |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filter log |
| `getLogStats()` | Statistik ukuran log + rotasi per aplikasi |
| `getIngestionStats()` | Total yang diserap / dibuang dan kedalaman buffer |
| `streamLogs({app?, level?, search?, tail?, since?})` | Entri `tail` terakhir, dari yang terlama lebih dulu (default 100) |

`omnitron logs` memanggil `queryLogs` atau `streamLogs`. Perhatikan bahwa
filter teks lengkapnya adalah `search`, bukan `grep`, dan `streamLogs` bersifat
poll — metode ini mengembalikan satu halaman yang berakhir pada waktu sekarang, tidak mempertahankan
langganan tetap terbuka.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Gunakan `OmnitronNodes` untuk memeriksa mesin terdaftar, melihat riwayat kesehatannya, atau mengelola perangkat lunaknya. Lihat [Pengiriman dan pemulihan Linux](./cluster.md#linux-system-delivery) untuk urutan operasinya.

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
| Peluncuran backend terkelola | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Mencakup mekanisme uptime-bar yang digunakan aplikasi web untuk menggambar
bilah ketersediaan berwarna hijau/kuning/merah.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Otomatisasi Xec dan shell, digunakan bersama oleh Console, CLI, dan MCP lokal. Sejak Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun`, dan ID eksekusi stabil yang dibuat oleh pemanggil berbagi satu kontrak eksekusi yang tahan lama. Semua metode memerlukan `admin`; sesi manusia divalidasi ulang pada batas layanan. Mutasi harus mencatat maksud audit sebelum berlaku.

| Metode | Efek |
| ------ | ------ |
| `createPipeline(definition)` | Definisikan sebuah pipeline |
| `updatePipeline({id, definition, expectedRevision})` | Ganti definisi yang ditinjau secara bersyarat, dengan mempertahankan ID dan riwayat eksekusinya |
| `getPipeline({id})` | Baca satu pipeline, revisinya, dan kemampuan pembaruan bersyarat |
| `listPipelines()` | Daftar semua definisi terdaftar |
| `listWorkspace({project, stack?, limit?})` | Mengembalikan definisi dan ringkasan eksekusi historis untuk ruang kerja terpilih. Definisi menggunakan targetnya saat ini dan eksekusi menggunakan target yang dicatat saat penerimaan. |
| `deletePipeline({id})` | Hapus sebuah pipeline |
| `prepareRun({runId, id, expectedRevision, params?})` | Simpan permintaan yang stabil secara persisten tanpa mengeksekusinya |
| `startRun({runId, expectedDigest, params?})` | Klaim permintaan yang ditinjau satu kali, atau pulihkan tanda terima yang ada |
| `resumeRun({runId, expectedDigest, params?})` | Lanjutkan checkpoint yang ditinjau, pertahankan pekerjaan yang selesai, dan blokir efek yang tidak pasti |
| `reconcileRun({runId})` | Periksa tanda terima peluncuran jarak jauh tanpa pengiriman, pertahankan konvergensi target atau hasil yang tidak diketahui |
| `executePipeline({runId, id, expectedRevision, params?})` | Siapkan dan mulai melalui kontrak ID eksekusi stabil yang sama |
| `cancelRun({runId})` | Minta pembatalan dan tunggu eksekusi yang dimiliki |
| `getRunStatus({runId})` | Satu eksekusi dengan output per langkah yang dibatasi dan diagnostik |
| `listRuns({pipelineId?, limit?})` | Ringkasan riwayat yang dibatasi; tidak menyertakan output langkah dan parameter |

Lihat [Otomatisasi Xec](./automation.md) untuk batas eksekusi, peninjauan revisi, pembatalan, dan pemulihan kegagalan. Langkah `kind: "release"` membawa `PipelineReleaseTarget`: proyek terdaftar, stack, aplikasi, identitas artefak penghasil, dan entri terkompilasi relatif terhadap paket. Pemilik residen yang terverifikasi menyediakan file eksekusinya. Rekaman `PipelineReleaseExecution` per percobaan memisahkan bukti instalasi dan pemilik yang diamati dari definisi yang tersimpan. Lihat [langkah rilis yang disematkan](./automation.md#execute-a-pinned-release). Child process bukanlah sandbox untuk kode agen yang tidak tepercaya.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` bersifat khusus admin: metode ini
menangkap deklarasi bootstrap di dalam child process yang dibatasi dan menyimpan
snapshot terakhir yang berhasil. Metode ini mengembalikan `refreshed` dan `failures`
per aplikasi, serta mempertahankan metadata sebelumnya jika terjadi kegagalan.
Operasi viewer `getTopology` dan `getTopologyWorkspace` melaporkan sumber deklarasi,
waktu pengambilan, dan peringatan cakupan tanpa mengimpor kode bootstrap. Lihat
[cakupan deklarasi](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` adalah operasi viewer eksplisit. Metode ini membandingkan hash arsip yang dipertahankan dan jumlah byte dengan katalog rilis, melaporkan entry point terpasang yang dimodifikasi serta metadata build framework, dan tidak pernah membuat tanda terima peluncuran. Padanannya pada node, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, menerima kunci inventaris pemilik kanonis dan mengizinkan pembaca manusia serta identitas layanan klaster yang terautentikasi. Keduanya bersifat read-only, dibatasi, dan tidak disertakan dalam polling status. Lihat [bukti rilis](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` adalah operasi viewer. Metode ini mengembalikan
pemeriksaan prasyarat berstempel waktu, perubahan yang direncanakan, dan cakupan
eksplisit yang belum terverifikasi tanpa melakukan provisioning atau mengimpor
bootstrap aplikasi. Nama konfigurasi yang diimpor diselesaikan ke cakupan runtime
yang sama seperti Start; laporan mempertahankan nama proyek dan stack publik.
Pembaca konkuren berbagi satu inspeksi yang sedang berjalan. Lihat
[kesiapan sebelum memulai](./console.md#stacks).

Registri proyek dan stack mengekspos pemeriksaan rilis, operasi akun, kepemilikan infrastruktur, dan tanda terima siklus hidup per node.

| Kategori metode | Metode |
| --------------- | ------ |
| Proyek | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Aplikasi dan topologi proyek | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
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
bersifat khusus admin. Tanpa `review`, metode ini mempratinjau pemuatan ulang
gateway working-tree lokal untuk satu perubahan `lua/*.lua` di antara dua commit
Git 40 karakter yang berbeda terhadap checkout yang terpasang dan kontainer yang
dipertahankan (`operation: 'reload'` atau `'adopt'`). Meneruskan digest `review`
SHA-256 64 karakter yang dikembalikan akan menerapkan transisi yang tepat tersebut
dan mengaudit `project.infrastructure.reload-gateway` tanpa mencatat path lokal,
isi file, atau observasi worker.

`reviewGatewayPreparation` dan `retryPublishedApplications` (keduanya khusus admin)
mengoordinasikan pemulihan yang telah ditinjau setelah unggahan gateway langsung
yang ditolak. `reviewGatewayPreparation` memverifikasi kedua pohon aplikasi
terpasang, pemilih langsung, generasi yang melayani, dan bukti penolakan di bawah
lease host, lalu mengembalikan `{ gatewayReview }`. Meneruskan `gatewayReview` ke
`retryPublishedApplications` melakukan satu percobaan ulang khusus statis tanpa
menginstal ulang aplikasi, mengubah pemilih, atau memuat ulang gateway.

`updateProject({ name, path })` mengubah lokasi terdaftar sambil mempertahankan
nama proyek, riwayat pendaftaran, pengaturan stack yang diaktifkan, dan namespace
ruang kerja. Nama dasar direktori bukanlah permintaan penggantian nama. Hentikan
stack yang sedang berjalan/mulai berjalan sebelum memindahkan proyek ke direktori
rilis lain. Konfigurasi dimuat ulang dari path baru pada permulaan berikutnya.
Path yang ditolak membuat pendaftaran tidak berubah. Gunakan direktori rilis yang
imutabel untuk pembaruan; symlink `current` yang dapat diubah dapat menyebabkan
definisi proses dan identitas paket terpasang tidak cocok.

Peran: semua operasi baca (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) memerlukan peran
`viewer`; `startStack`, `stopStack`, dan `resumeInstalledStack` memerlukan `operator`; CRUD proyek
(`addProject`, `updateProject`, `removeProject`) dan CRUD stack
(`createStack`, `deleteStack`) memerlukan `admin`. Mutasi target (`saveTopologyDraft`,
`planTopology`, `applyTopologyPlan`) juga memerlukan `admin`. Operasi tersebut menyimpan intensi target,
bukan konfigurasi deployment yang dapat dieksekusi. Lihat [kontrak ruang kerja](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` dan
`stopStack({ project, stack, review?, keepInfrastructure? })` menggunakan mode
boolean ketat yang sama. Jika dihilangkan atau bernilai `false`, kontainer stack
akan dihapus setelah aplikasi berhenti; nilai `true` mempertahankan kontainer
beserta kepemilikannya. String, angka, dan `null` tidak valid. Mode ini merupakan
bagian dari digest tinjauan, rencana node, dan izin klaster bertanda tangan;
mengubahnya akan membatalkan keabsahan tinjauan. Tanda terima retensi yang
dikonfirmasi mencatat `keepInfrastructure: true`, `keptContainers`, dan daftar
`removedContainers` yang kosong. `stopOperation.keepInfrastructure` publik membawa
mode yang dipilih di seluruh pemuatan ulang halaman dan backend. Retensi
mempertahankan pemilihan rilis tetapi menonaktifkan startup aplikasi otomatis, sama
seperti penghentian penuh. Retensi tidak menambahkan jalur eksekusi khusus
administrator ataupun memberi izin kepada viewer untuk melakukan mutasi.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD rahasia terenkripsi.

| Metode | Efek |
| ------ | ---- |
| `get({key})` | Dekripsi dan baca satu rahasia |
| `set({key, value})` | Enkripsi dan simpan |
| `delete({key})` | Hapus |
| `list()` | Daftar kunci (nilai disembunyikan) |

Selalu dibatasi oleh peran `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Sinkronisasi status lintas-daemon (layanan-ke-layanan, digunakan dalam
mode klaster).

| Metode | Efek |
| ------ | ---- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Tarik data sinkronisasi yang tertunda |
| `issueAlertDrill()` | Antrekan insiden uji bertanda pada worker untuk controller yang terautentikasi |
| `inspectAlertDrill(ticket)` | Baca bukti worker untuk tiket asli. Kedua metode latihan ini memerlukan `service_role`. |
| `ackDrained({ids})` | Akui data yang telah diambil secara tahan lama oleh pemanggil |
| `getSyncStatus()` | Status sinkronisasi saat ini |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Baca halaman terbatas dari metrik historis yang dipertahankan; identitas admin atau layanan |
| `acknowledgeReconciliation({proofs})` | Selesaikan bukti yang dipertahankan terhadap bukti basis data yang terikat pada payload (khusus identitas layanan) |

`drainBuffer` dan `readUnverifiedMetrics` menerima administrator dan mesin terautentikasi. Hanya `service_role` yang dapat mengakui batch yang telah dikuras atau menyelesaikan bukti historis. Administrator memeriksa dan memperbaiki catatan melalui `OmnitronNodes.reconcileNodeMetrics` di controller. Pemeriksaan adalah perilaku default. Teruskan `restore: true` untuk perbaikan. Controller mengikat setiap batch ke koneksi node terautentikasinya. Semua peran baca Console dan mesin terautentikasi dapat memanggil `getSyncStatus`.

Replikasi produksi menggunakan koneksi mesh terautentikasi milik master untuk menarik
batch `drainBuffer` dari setiap slave. Master mengonsumsi batch sebelum memanggil
`ackDrained`; entri yang tertunda tetap tersedia untuk dicoba ulang hingga diakui.
Entri yang ditolak tetap tertunda. Entri yang dibuang secara permanen dicatat sebagai
error dan diakui secara eksplisit.

Periksa entri yang tertunda, pengakuan terakhir, keterjangkauan node, dan log mesh
saat mendiagnosis replikasi. Pembacaan yang tidak tersedia berarti tidak diketahui,
bukan backlog yang kosong.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Inventaris host.

| Metode | Efek |
| ------ | ---- |
| `getSnapshot({ fresh? }?)` | CPU host, memori, mount, antarmuka eksternal, kontainer, dan daemon yang berjalan. Pembacaan segar menunggu satu pengumpulan bersama ketika snapshot yang di-cache telah menua. |

Aplikasi web menggunakan metode ini untuk kartu info host.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

`getRelayStats()` mengembalikan statistik relay kepada pembaca yang berwenang dan rekan mesin di master. Worker menggunakan protokol `OmnitronSync` yang terautentikasi untuk replikasi log dan metrik. Controller mengakui data yang telah di-commit. Lihat [bukti replikasi](./cluster.md).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Controller, worker, dan daemon mandiri melaporkan partisipasinya. Controller yang terdaftar juga melaporkan lease PostgreSQL miliknya.

| Metode | Efek |
| --- | --- |
| `getClusterState()` | Otoritas, alasan, epoch tahan lama, kesegaran lease, leader yang teramati, dan jumlah rekan |
| `stepDown()` | Turunkan peringkat secara lokal dan lepaskan epoch controller ini |
| `isLeader()` | Apakah node ini memegang lease segar yang terkonfirmasi |

Semua pembacaan memerlukan viewer/operator/admin atau identitas layanan control-plane.
Penurunan peringkat (step-down) memerlukan administrator. Metode vote dan heartbeat
anonim sebelumnya telah dihapus. Observasi lease bukanlah pagar pengaman (fence)
untuk efek jarak jauh; lihat [koordinasi klaster](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Penyerapan + kueri trace terdistribusi.

| Metode | Efek |
| ------ | ---- |
| `ingestSpan(span)` | Kirim satu span |
| `ingestBatch({spans})` | Kirim banyak span |
| `getTrace({traceId})` | Satu trace |
| `queryTraces(filter)` | Filter berdasarkan layanan / durasi / status / rentang waktu |
| `getServiceMap()` | Topologi panggilan layanan turunan |

## Ringkasan peran autentikasi {#auth-role-recap}

| Peran       | Anggota                            | Kemampuan umum |
| ----------- | ---------------------------------- | -------------- |
| `viewer`    | `viewer`, `operator`, `admin`      | Inspeksi read-only |
| `operator`  | `operator`, `admin`                | Siklus hidup + penskalaan |
| `admin`     | Hanya `admin`                      | Eksekusi arbitrer, otomatisasi, SSH, shutdown, rahasia, perubahan peran |
| anonim      | siapa pun dengan akses soket       | `ping` dan endpoint sign-in/sesi publik |

Metode pada layanan yang sama dapat memiliki peran yang berbeda:
- `OmnitronAuth.signIn` bersifat anonim;
  `OmnitronAuth.getActiveSessions` memerlukan pemanggil terautentikasi mana pun
  (`@Public({ auth: true })`), beroperasi pada identitas pemanggil sendiri
  — tidak dibatasi untuk admin.
- `OmnitronProject.listProjects` memerlukan viewer;
  `OmnitronProject.startStack` memerlukan operator; `OmnitronProject.deleteStack`
  memerlukan admin.

## Melakukan query pada layanan dari kode Anda {#querying-a-service-from-your-code}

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

Kode yang sama dapat digunakan terhadap daemon jarak jauh dengan menukar URL
(`tcp://server:9700`).

### Deklarasi bootstrap khusus permintaan — `defineRequestOnly` {#define-request-only}

Ketika artefak bootstrap yang disegel harus menerima permintaan pada offset port yang digeser
sambil menunda tugas latar belakang yang menimbulkan efek samping hingga verifikasi eksplisit dilakukan,
ekspor definisinya menggunakan `defineRequestOnly(input, spec)` dari
`@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Fungsi ini
menyaring modul khusus latar belakang tanpa port listener atau topologi yang diekspos,
menerapkan `spec.portOffset`, dan menyegel lifecycle hook sehingga pembaca metadata dan
pemilik proses biasa tidak dapat secara tidak sengaja menjalankan worker yang ditunda.

## Anti-pola {#anti-patterns}

- **Memanggil metode mutasi melalui bidang TCP publik tanpa
  RBAC.** Metode tingkat operator mengubah status aplikasi — hanya ekspos
  di balik autentikasi yang tepat.
- **Panggilan berdurasi panjang pada RPC.** Beberapa metode (deploy, pemulihan
  cadangan) dapat berjalan selama beberapa menit — pilih pola fire-and-forget
  (mulai eksekusi; lakukan polling status) daripada mempertahankan RPC terbuka dalam waktu lama.
- **Mengirim telemetri tanpa autentikasi ke daemon.** Worker terkelola menyimpan entri replikasi di outbox mereka. Pantau pengiriman melalui node terdaftar dan tanda terima persistensinya.
- **Memperlakukan `OmnitronSync` sebagai API publik.** Ini adalah saluran komunikasi
  internal antar-daemon. Strukturnya dapat berubah di antara rilis tanpa
  pemberitahuan.

## Layanan rilis dan audit {#release-and-audit-services}

`OmnitronRelease` menyediakan `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode`, dan
`deployments`. Operator dapat menggunakan `previewTests` untuk memeriksa pilihan pengujian pada
revisi proyek yang diminta sebelum memulai build. Eksekusi build dan status artefak terpisah dari riwayat
deployment. Lihat [Rilis dan verifikasi](./releases.md) untuk alur kerjanya.

`OmnitronAudit` mengekspos `available` dan `list`, keduanya dibatasi hanya untuk administrator.
Periksa ketersediaan terlebih dahulu sebelum menafsirkan hasil kosong sebagai bukti bahwa tidak ada
operasi yang terjadi. Jejak audit mencatat siapa yang meminta perubahan control-plane
beserta hasilnya.

## Administrasi Console dan SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Lihat [Akses Console](./access.md) untuk transaksi, audit, dan pencabutan sesi.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Lihat [Ruang kerja SSH](./terminal.md) untuk kepemilikan, verifikasi host, dan I/O biner terbatas. Kedua layanan ini terdaftar pada master; keduanya bukan API manajemen pengguna aplikasi.


## Layanan ruang kerja berkas {#file-workspace-services}

| Berkas | ID layanan | Metode | Gerbang peran |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + sesi manusia aktif / CLI lokal tepercaya |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | identitas layanan mesh terautentikasi |

`OmnitronFiles` adalah API administrator khusus master: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Setiap panggilan memvalidasi ulang otoritas manusia; mutasi dan pembacaan konten memerlukan niat audit.

`OmnitronFileNode.invoke` berjalan di setiap node dan menerima protokol berkas bertipe v1 hanya untuk peer layanan control-plane yang terautentikasi. Layanan ini mengimplementasikan akses OS, staging privat, dan tanda terima penulisan tahan lama. Layanan ini bukan proxy RPC untuk browser maupun aplikasi. Lihat [Ruang kerja berkas](./files.md).


Operasi penghentian, pelanjutan, perutean, dan serah terima pada sisi penerima di `OmnitronProject` hanya menerima kredensial mesin yang terautentikasi.
`stopStack` dan `resumeInstalledStack` mengoordinasikannya atas nama operator.
Node memverifikasi kepemilikan dan penerimaan sebelum menerapkan efek. Tanda terima tahan
lamanya tersedia bagi controller setelah terjadi gangguan transport.

## Lihat juga {#see-also}

- [Daemon](./daemon.md) — layanan `OmnitronDaemon` + model autentikasi
- [Arsitektur](./architecture.md) — tempat layanan-layanan ini berada
- [CLI](./cli.md) — sebagian besar perintah dipetakan langsung ke satu metode di sini
- [Console](./console.md) — aplikasi web menggunakan layanan yang sama

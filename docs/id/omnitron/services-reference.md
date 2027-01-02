---
sidebar_position: 6
id: "id/omnitron/services-reference"
slug: "/id/docs/omnitron/services-reference"
title: "Referensi layanan"
description: "Setiap layanan RPC yang diekspos oleh daemon — nama, metode, dan peran."
locale: "id"
canonicalId: "omnitron/services-reference"
canonicalSha256: "fed6ccf779dcd643"
---

# Referensi layanan {#services-reference}

Cari ID layanan dan jumlah metode publik untuk [sumber terindeks](../reference/api-index.mdx) di bawah ini. Peran, pembatasan transport, dan modul yang diaktifkan menentukan panggilan apa saja yang dapat dilakukan klien. Administrator lokal dan peer yang terdaftar menggunakan layanan yang berbeda untuk meninjau transfer alur. [Autentikasi daemon](./daemon.md#auth-flow)

Periksa ulang halaman ini dari root repositori situs web, dengan mengganti jalur contoh
dengan checkout sumber Omni Anda yang diperoleh secara terpisah:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Pemeriksaan ini membaca setiap kelas layanan dan metode `@Public` miliknya dari daemon serta layanan kesehatan Titan yang diimpor, lalu membandingkannya dengan tabel. Lihat
[petunjuk checkout sumber](../community/contributing.md#work-on-the-documentation).

## Indeks cepat {#quick-index}

| Berkas | ID layanan (Netron) | Metode | Gerbang peran (umum) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | pembacaan control-plane (status); admin Unix lokal (alamat kontrol dan publikasi Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (izin efektif) + admin (akun) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + sesi manusia aktif / CLI lokal tepercaya |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (baca + tanda terima baca milik sendiri) + operator (mutasi) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | campuran (5 allowAnonymous; 2 terautentikasi) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (baca) + admin (mutasi) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (riwayat) + operator (deploy/rollback) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (berlangganan, berhenti berlangganan, statistik) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Pembacaan viewer, inventaris operator & penahanan penempatan (`drainNode`/`resumeNode`), rilis luring admin |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Operator mempratinjau grafik dan mengajukan proposal ruang. Administrator mengelola aktivasi, pengiriman, dan tanda terima baca. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Administrator menyiapkan, mengundang, mencabut, mengirimkan, dan memeriksa tanda terima pengontrol penerima. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Identitas layanan terdaftar dan admisi transfer untuk probe dan tanda terima peer. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 28 | Inventaris viewer & observasi penyimpanan, kontrol kontainer operator, admisi penyimpanan control-plane & penjaga penolakan, tindakan host dan gateway terbatas |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer untuk kueri log dan statistik, `service_role` untuk `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 57 | Inventaris viewer, operasi bundel operator, perbaikan admin, latihan, transisi sistem, validasi ulang persiapan, dan pembaruan pasangan user-manager Linux |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Setiap operasi memeriksa identitas terdaftar, tanda tangan, atau bukti khusus seremoni miliknya. [Pemulihan pemilik](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + sesi manusia aktif / CLI lokal tepercaya |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Pembacaan viewer dan tinjauan penghentian; siklus hidup operator, tinjauan mulai, dan pemeriksaan rilis; administrator mengelola pendaftaran, tinjauan host/migrasi/penempatan, muat ulang gateway lokal, migrasi rilis yang disiapkan, migrasi PostgreSQL aditif yang ditinjau, dan protokol penerima kredensial mesin |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Inventaris viewer, pratinjau pengujian operator, log, build dan atestasi, pemangkasan admin, dan penimpaan |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Administrator instans melalui soket Unix lokal privat. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Tindakan ruang operator, alat bersakupan giliran, dan adaptor yang terhubung secara lokal. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Pembacaan control-plane, perbaikan terbatas, dan operasi latihan khusus mesin |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (baca); operator/admin (ingesti) |

Partisipasi kluster diekspos pada pengontrol, worker, dan daemon mandiri:

| Berkas | ID layanan (Netron) | Metode | Gerbang peran |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | pembacaan terautentikasi dan pengunduran diri administrator |

Ditambah supervisor inti:

| Berkas | ID layanan | Metode | Gerbang peran |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | campuran — lihat [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Daemon mengekspos fasad metriknya yang dilindungi peran dan mengimpor layanan kesehatan Titan:

| Berkas | ID layanan | Metode | Gerbang peran |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Pembacaan viewer/control-plane (termasuk `getStorageStatus`); `flush` operator/control-plane; `cleanup` dan `evictApp` admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | `live` dan `ready` publik, 5 metode terperinci memerlukan akses baca control-plane |

`OmnitronMetrics` memerlukan otorisasi untuk setiap metode. Gunakan `omnitron doctor` untuk memeriksa metode diagnostik mana yang diekspos oleh daemon tertentu ke koneksi yang tidak terautentikasi. Perintah ini melaporkan eksposur yang teramati sebagai `auth.anonymous-surface`.

## Konvensi penamaan {#naming-convention}

Sebagian besar ID layanan menggunakan bentuk PascalCase `Omnitron<Subsystem>` tanpa
akhiran versi. `Health@1.0.0` adalah pengecualian, dan tidak akan
diganti namanya: ID tersebut adalah bentuk berversi milik Netron sendiri, yang dideklarasikan oleh
`@omnitron-dev/titan-health` untuk setiap aplikasi yang mengimpor
modul tersebut, sehingga bukan wewenang omnitron untuk mengubahnya. Lakukan kueri dengan menyertakan akhiran
tersebut.

## Daftar yang dimuat oleh `availableServices` {#what-availableservices-lists}

Ketika `query_interface` gagal, daemon mencatat ID layanan yang dimilikinya.
Daftar tersebut adalah **superset** dari halaman ini: aplikasi terkelola mendaftarkan
layanannya sendiri ke dalam registri Netron yang sama. Suatu aplikasi dapat
mendaftarkan `TransformWorker` bersama layanan milik daemon sendiri.
Sebuah nama dalam daftar tersebut bukanlah bukti adanya layanan daemon, dan ketiadaannya
dari halaman ini bukanlah bukti adanya celah.

Lakukan kueri layanan melalui mekanisme antarmuka standar Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI dan webapp melakukan hal yang persis sama di balik layar. Antarmuka klien
bertipe untuk layanan daemon dipublikasikan dari
`@omnitron-dev/omnitron/dto/services` (termasuk `IDaemonService`,
`IProjectRpcService`, `IOmnitronAuthService`, `IOmnitronLogsService`,
`IOmnitronInfraService`, `IOmnitronDeployService`, `IOmnitronNodesService`,
`IOmnitronReleaseService`, `IOmnitronPipelinesService`, `IOmnitronAlertsService`,
`IOmnitronFleetService`, `IOmnitronMetricsService`, `IOmnitronFlowsService`,
`IOmnitronStudioService`, `IOmnitronFilesService`, `ITelemetryResetService`,
dan lainnya); layanan IPC internal privat daemon/guardian pada soket Unix lokal
khusus (`OmnitronBackendControl`, `OmnitronExecution`, `OmnitronSupervisor`,
`OmnitronPreservedDataOwner`) tidak diekspos di bus daemon publik.

## Ringkasan per layanan {#per-service-summary}

Setiap subbagian mencantumkan metode yang dapat Anda panggil secara langsung. Untuk tipe parameter dan nilai kembali selengkapnya, lihat `src/services/<name>.rpc-service.ts` serta tipe `src/shared/dto/` yang diimpornya.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Aturan peringatan + pengiriman untuk ambang batas yang ditentukan operator (metrik melebihi nilai, aplikasi mengalami crash N kali, dll.).

| Metode | Efek |
| ------ | ------ |
| `getRules()` | Semua aturan peringatan |
| `createRule(...)` | Mendefinisikan aturan baru |
| `updateRule({id, expectedRevision?, ...})` | Menambal (patch) aturan (`expectedRevision` opsional menjaga dari penyuntingan bersamaan) |
| `deleteRule({id, expectedRevision?})` | Menghapus aturan (`AlertRuleTarget` dengan `expectedRevision` opsional) |
| `getEvents({ruleId?, status?, limit?})` | Event peringatan yang terpicu |
| `acknowledgeAlert({alertId})` | Menandai sebagai telah dikonfirmasi (pihak yang mengonfirmasi diambil dari sesi terautentikasi) |
| `getActiveAlerts({limit?, inboxFor?})` | Peringatan yang sedang aktif dan belum terselesaikan (berikan `inboxFor` untuk memproyeksikan status baca per pengguna) |
| `markNotificationsRead({inboxFor, ids})` | Menyimpan tanda terima baca kotak masuk peringatan per pengguna (`viewer`+) |
| `getSummary()` | Jumlah agregat (terbuka / dikonfirmasi / terselesaikan) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Autentikasi pengguna, manajemen sesi, penerbitan JWT.

| Metode | Efek |
| ------ | ------ |
| `signIn(credentials)` | Memulai sesi; mengembalikan JWT + id sesi |
| `validateToken({token})` | Memverifikasi JWT; mengembalikan klaim |
| `validateSession({sessionId})` | Memverifikasi id sesi |
| `refreshSession({sessionId})` | Memperbarui masa berlaku sesi |
| `signOut({sessionId})` | Menghapus sesi |
| `getActiveSessions()` | Mencantumkan sesi aktif milik pemanggil sendiri |
| `changePassword({oldPassword, newPassword})` | Pengubahan kata sandi mandiri |

`signIn`, `validateToken`, `validateSession`, `refreshSession`, dan
`signOut` semuanya bersifat `allowAnonymous` (id sesi / token adalah
kredensialnya). `getActiveSessions` dan `changePassword` bersifat
`@Public({ auth: true })` — pemanggil terautentikasi mana pun, beroperasi pada
identitasnya sendiri (tidak dibatasi khusus admin).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Pencadangan, pemulihan, dan penjadwalan basis data.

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
| `listOperations()` | Tanda terima pencadangan dan pemulihan yang tertunda, termasuk cadangan tidak dikenal yang ditinjau |
| `getOperation({id})` | Membaca tanda terima operasi yang tersimpan, atau `null` jika tidak ada |
| `cancelOperation({id, revision})` | Meminta pembatalan atas revisi operasi persis yang ditinjau |
| `reconcileOperation({id, revision})` | Memeriksa bukti eksekusi yang tersimpan setelah kepemilikan backend hilang; tidak pernah memutar ulang efeknya |
| `acknowledgeUnknownBackup({id, revision, reason})` | Mencatat keputusan administrator untuk mengizinkan cadangan baru sembari mempertahankan hasil tidak dikenal dan pembatasan pemulihan; tersedia mulai 0.4.13 |

Digerakkan oleh perintah `omnitron backup`. Operasi baca (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) memerlukan hak
`viewer`; setiap mutasi memerlukan `admin`.

Sebuah ID operasi mengidentifikasi satu percobaan;
menggunakannya kembali tidak akan menjalankan pencadangan atau pemulihan lagi. Baca tanda terima terbaru
sebelum pembatalan atau rekonsiliasi: revisi yang berubah akan ditolak. Pembatalan
dapat mengembalikan `cancelling` atau `unknown` selama penyelesaian belum terkonfirmasi, dan tidak
membatalkan penulisan basis data yang sudah diterapkan oleh pemulihan. Rekonsiliasi mengamati
sumber daya eksekusi yang tercatat; ia tidak dapat menyimpulkan keberhasilan dari proses yang hilang atau
memutar ulang operasi yang belum terkonfirmasi. Tinjauan administratif mencatat aktor terautentikasi
dan revisi yang tepat; tinjauan ini tidak mensertifikasi arsip atau menghentikan eksekutor. Lihat
[tinjauan cadangan tidak dikenal](./cli.md#backup-unknown-review) untuk admisi daring/luring
dan persyaratan runtime yang kompatibel.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Akses kompatibilitas ke catatan operasi per-aplikasi lawas.

| Metode | Efek |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Menolak: gunakan alur kerja deployment rilis/stack |
| `rollback({app, deployedBy?})` | Menolak sebelum mutasi apa pun; pilih rilis sebelumnya melalui alur kerja stack |
| `getHistory({app?, limit?})` | Catatan operasi lawas yang dipertahankan; label bukan merupakan bukti artefak |
| `listDeployableApps()` | Daftar kosong: tidak ada eksekutor artefak per-aplikasi yang terpasang |

Label strategi historis dipertahankan sebagai permintaan yang tercatat, bukan bukti dari peluncuran (rollout) yang telah diimplementasikan.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Penemuan target yang dikelola Omnitron di seluruh Docker dan SSH.

| Metode | Efek |
| ------ | ------ |
| `discoverContainers()` | Memindai Docker lokal |
| `discoverNodes({hosts})` | Memindai SSH pada host yang diberikan |
| `scanAll()` | Pemindaian gabungan |

Digunakan oleh `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Bus event lintas proses melalui Netron. Aplikasi web berlangganan di sini untuk
pembaruan UI secara langsung.

| Metode | Efek |
| ------ | ------ |
| `subscribe({channels, ...})` | Mendaftarkan pelanggan; mengembalikan `subscriberId` |
| `unsubscribe()` | Menghapus langganan yang dimiliki oleh koneksi pemanggil |
| `getStats()` | Jumlah pelanggan |

Ketiga metode mengizinkan viewer. Publikasi bersifat internal bagi daemon.

Konstanta kanal bertipe dan payload event diekspor dari
`@omnitron-dev/omnitron/dto/events` (`APP_EVENTS`, `INFRA_EVENTS`,
`ALERT_EVENTS`, `METRICS_EVENTS`, `PROJECT_EVENTS`, `STACK_EVENTS`,
`NODE_EVENTS`, `DAEMON_EVENTS` — termasuk `DAEMON_EVENTS.INBOX_CHANGED` =
`'daemon.inbox_changed'` — `ALL_EVENT_CHANNELS`, `DAEMON_EVENT_TASK` =
`'omnitron:event'`, ditambah tipe `DaemonEvent<T>` dan `EventChannel`):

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

Operasi armada lintas node: mendaftarkan node, menguras (drain), menetapkan peran.

| Metode | Efek |
| ------ | ------ |
| `listNodes()` | Semua node yang terdaftar |
| `getNode({nodeId})` | Memeriksa satu node |
| `getSummary()` | Kesehatan / jumlah agregat |
| `registerNode(registration)` | Menambahkan node ke armada |
| `removeNode({nodeId})` | Menghapus |
| `setRole({nodeId, role})` | Menaikkan / menurunkan peran node |
| `drainNode({nodeId})` | Menempatkan penahanan penempatan endpoint (`{ success, drainRevision }`); proses yang berjalan tetap hidup |
| `resumeNode({nodeId, drainRevision})` | Menghapus penahanan penempatan saat node memiliki heartbeat baru (`<= 30s`) dan `drainRevision` yang cocok (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Menghapus penahanan penempatan pada node luring dan menandainya sebagai luring (`admin`) |

Operasi baca (`listNodes`, `getNode`, `getSummary`) memerlukan `viewer`;
pembaruan inventaris dan penahanan penempatan (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`)
memerlukan `operator`; `releaseOfflineNode` memerlukan `admin`. Penjadwal mencatat keaktifan (liveness) lokal terhadap pendaftarannya sendiri.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Probe kesehatan aktif — menjalankan pemeriksaan HTTP / TCP / DB sesuai permintaan.

| Metode | Efek |
| ------ | ------ |
| `checkApp({appName, port?})` | Memeriksa satu aplikasi |
| `checkApps()` | Memeriksa setiap aplikasi |
| `checkInfrastructure()` | Memeriksa Postgres / Redis / dll. |
| `checkAll()` | Laporan kesehatan platform lengkap |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Inventaris infrastruktur yang diprovisikan, kontrol kontainer, dan ingress milik host.

| Metode | Efek |
| ------ | ------ |
| `getState()` | Status infrastruktur lengkap (kontainer, env, jaringan) |
| `listContainers({owner?}?)` | Semua kontainer terkelola (filter `owner` opsional) |
| `getConnectionInfo({service, project?, stack?})` | Host / port / kredensial yang terselesaikan untuk layanan logis |
| `getContainerLogs({container, expectedContainerId?, tail?})` | Mengikuti (tail) log satu kontainer |
| `startContainer({container, expectedContainerId?})` | Memulai kontainer terkelola (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?, timeout?})` | Menghentikan kontainer terkelola (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Menghapus kontainer terkelola (`ManagedContainerTarget`) |
| `reviewStack` | Memeriksa infrastruktur stack yang ada untuk pelestarian tanpa merekonsiliasinya |
| `provisionStack` / `inspectHostServices` | Merekonsiliasi atau memeriksa infrastruktur pada host yang mengeksekusi |
| `observeHostStartup` | Melakukan polling unit host terpilih tanpa membaca baris perintah, log, atau kredensial |
| `selectGatewayModule` | Memverifikasi dan memilih modul Lua yang ditinjau pada gateway yang dipertahankan di bawah penghentian penerima |
| `configureHostIngress` / `getHostIngress` | Mengonfigurasi kepemilikan ingress atau membaca status yang dikonfigurasi/diamati |
| `checkHostIngress` / `validateHostIngress` | Memeriksa perubahan yang diusulkan dan memvalidasi input publikasi |
| `applyHostIngress` / `removeHostIngress` | Menerbitkan atau menghapus ingress pemilik dengan pemeriksaan generasi |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Memulihkan pemilik atau membalikkan pengambilalihan menggunakan generasi yang diharapkan |
| `recoverHostIngress` | Memulihkan publikasi ingress yang terputus |
| `observeStorage` / `storageActivity` | Membaca margin penyimpanan lokal, batas mount (`readyDecline?`), serta reservasi batch penyimpanan yang aktif/dijeda (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `guardStorageDecline` / `reserveStorage` / `submitStorage` / `settleStorage` | Memeriksa, menjaga penolakan yang tidak disetujui, memesan, mengirimkan, dan menyelesaikan tiket batch penyimpanan pengendali yang dibatasi (`CONTROL_PLANE_ROLES`); `storageStatus(scope)` menerima ID snapshot `declineId` dan `headroom` opsional (`StorageStatusRequest`) dan melaporkan `headroom`, `declineCheck`, `declineGuard`, `lastDeclineGuard`, dan `declineAfterMs`; `guardStorageDecline` mencegah pengendali usang menerima penulisan kedua setelah penolakan yang tidak disetujui; mendukung `observedSettlement: true`, pengikatan `jobVersion` / `withdrawalDigest` (`outstandingVersionDigest`, `outstandingTopology`, `declined`, `recovered`), `settleStorage({ ticket, outcome, snapshot?, recovery? })` pasca-penulisan baru, serta penarikan yang belum diklaim melalui `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, release?, ticket? })` |

Viewer dapat membaca inventaris dan log. Memulai, menghentikan, dan menghapus kontainer
memerlukan operator atau administrator. Detail koneksi, provisi, inspeksi host,
dan pemilihan gateway mengizinkan operator, administrator, dan mesin
terautentikasi. Konfigurasi ingress, pembalikan pengambilalihan, dan pemulihan memerlukan `admin`
atau `service_role`. Kredensial layanan hanya memberikan akses ke metode yang mengizinkannya.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Integrasi Kubernetes.

| Metode | Efek |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Menampilkan daftar pod |
| `getPod({name, namespace?})` | Satu pod |
| `deletePod({name, namespace?})` | Menghapus pod |
| `getPodLogs({name, namespace?, tail?})` | Log tail |
| `listDeployments({namespace?})` | Menampilkan daftar deployment |
| `scaleDeployment({name, replicas, namespace?})` | Menskalakan |
| `restartDeployment({name, namespace?})` | Restart bergulir |
| `listServices({namespace?})` | Menampilkan daftar service |
| `execInPod({pod, command, namespace?})` | Menjalankan perintah di dalam pod |

Digerakkan oleh `omnitron k8s ...`. Setiap metode memerlukan `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Kueri + streaming log.

| Metode | Efek |
| ------ | ------ |
| `queryLogs({app?, appPrefixes?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Memfilter log |
| `getLogStats()` | Ukuran log per aplikasi + statistik rotasi |
| `getIngestionStats()` | Total log masuk / dibuang dan kedalaman buffer |
| `streamLogs({app?, appPrefixes?, nodeId?, labels?, level?, search?, tail?, since?})` | Entri `tail` terakhir, terlama lebih dulu (default 100) |
| `readLocalLaunchLogs({handles, ...})` | Menampilkan halaman baris database `logs` lokal penerima (`nodeId IS NULL`) untuk handle yang terkonfirmasi dan jendela peluncuran (`service_role`) |

`omnitron logs` memanggil `queryLogs` atau `streamLogs`. Perhatikan bahwa
filter teks lengkapnya adalah `search`, bukan `grep`, dan `streamLogs` bersifat
polling — metode ini mengembalikan satu halaman yang berakhir pada waktu sekarang, bukan menahan
langganan tetap terbuka.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Gunakan `OmnitronNodes` untuk memeriksa mesin yang terdaftar, menginspeksi riwayat kesehatannya, atau mengelola perangkat lunaknya. Lihat [Pengiriman dan pemulihan Linux](./cluster.md#linux-system-delivery) untuk urutan operasinya.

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
| Pengiriman dan aktivasi sistem | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `completeSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `sealSystemPreparation`, `revalidateSystemPreparation`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`/`observe-external`) |
| Pembaruan pasangan user-manager (admin) | `inspectUserEnrollment`, `prepareUserPair`, `placeUserOperator`, `importUserPair`, `transitionUserPair` |
| Peningkatan versi | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Rollout backend terkelola | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` (mengekspos `preflightSelectionRevision` pada `KernelRolloutTarget`) |

Mencakup mekanisme bilah waktu aktif yang digunakan aplikasi web untuk menggambar
bilah ketersediaan hijau/kuning/merah.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Otomasi Xec dan shell, digunakan bersama oleh Console, CLI, dan MCP lokal. Sejak Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun`, dan ID eksekusi stabil yang dibuat oleh pemanggil berbagi satu kontrak eksekusi yang tahan lama. Semua metode memerlukan `admin`; sesi manusia divalidasi ulang di batas layanan. Mutasi harus mencatat maksud audit sebelum berlaku.

| Metode | Efek |
| ------ | ------ |
| `createPipeline(definition)` | Mendefinisikan pipeline |
| `updatePipeline({id, definition, expectedRevision})` | Mengganti definisi yang ditinjau secara kondisional, dengan mempertahankan ID dan riwayat eksekusinya |
| `getPipeline({id, workspace?})` | Membaca satu pipeline, revisinya, dan kapabilitas pembaruan kondisionalnya |
| `listPipelines(query?)` | Menampilkan daftar definisi terdaftar (kueri paginasi/filter opsional) |
| `listWorkspace({project, stack?, limit?})` | Mengembalikan definisi dan ringkasan eksekusi historis untuk ruang kerja yang dipilih. Definisi menggunakan target saat ini dan eksekusi menggunakan target yang dicatat saat admisi. |
| `deletePipeline({id})` | Menghapus pipeline |
| `prepareRun({runId, id, expectedRevision, params?})` | Menyimpan permintaan stabil secara persisten tanpa mengeksekusinya |
| `startRun({runId, expectedDigest, params?})` | Mengklaim permintaan yang ditinjau satu kali, atau memulihkan tanda terima yang sudah ada |
| `resumeRun({runId, expectedDigest, params?})` | Melanjutkan titik pemeriksaan yang ditinjau, mempertahankan pekerjaan yang selesai, dan memblokir efek yang tidak pasti |
| `reconcileRun({runId})` | Menginspeksi tanda terima peluncuran jarak jauh tanpa pengiriman, mempertahankan konvergensi target atau hasil yang tidak diketahui |
| `executePipeline({runId, id, expectedRevision, params?})` | Menyiapkan dan memulai melalui kontrak ID eksekusi stabil yang sama |
| `cancelRun({runId})` | Meminta pembatalan dan menunggu eksekusi yang dimiliki, mengembalikan `{ success, status?, unconfirmed? }` |
| `getRunStatus({runId})` | Satu eksekusi dengan keluaran per langkah yang dibatasi, `remoteOutcome?: 'completed' \| 'unconfirmed'`, dan diagnostik |
| `listRuns({pipelineId?, limit?})` | Ringkasan riwayat yang dibatasi; tidak menyertakan keluaran langkah dan parameter |
| `inspectPhysicalRestore({project, stack, ...})` | Menginspeksi latihan pemulihan fisik PostgreSQL dan bukti yang tercatat |

Lihat [Otomasi Xec](./automation.md) untuk batas eksekusi, peninjauan revisi, pembatalan, dan pemulihan kegagalan. Langkah `kind: "release"` membawa `PipelineReleaseTarget`: proyek terdaftar, stack, aplikasi, identitas artefak produser, dan entri terkompilasi relatif terhadap paket. Pemilik residen yang terverifikasi menyediakan file yang dapat dieksekusi. Catatan `PipelineReleaseExecution` per percobaan menjaga bukti instalasi dan pemilik yang teramati tetap terpisah dari definisi yang disimpan. Lihat [langkah rilis tersemat](./automation.md#execute-a-pinned-release). Proses anak bukan merupakan sandbox untuk kode agen yang tidak tepercaya.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` bersifat khusus admin: metode ini
menangkap deklarasi bootstrap di dalam child process yang dibatasi dan menyimpan
snapshot terakhir yang berhasil. Metode ini mengembalikan `refreshed` dan `failures`
per aplikasi, serta mempertahankan metadata sebelumnya jika terjadi kegagalan.
Viewer `getTopology` dan `getTopologyWorkspace` melaporkan sumber deklarasi,
waktu pengambilan, dan peringatan cakupan tanpa mengimpor kode bootstrap. Lihat
[cakupan deklarasi](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` adalah operasi viewer eksplisit. Metode ini membandingkan hash arsip yang disimpan dan jumlah byte dengan katalog rilis, melaporkan entry point terpasang yang dimodifikasi serta metadata build framework, dan tidak pernah membuat tanda terima peluncuran. Padanan node-nya, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, menerima kunci inventaris owner kanonik dan mengizinkan pembaca manusia beserta identitas layanan klaster yang terautentikasi. Keduanya bersifat read-only, dibatasi, dan tidak disertakan dalam polling status. Lihat [bukti rilis](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` adalah operasi viewer. Metode ini mengembalikan
pemeriksaan prasyarat berstempel waktu, perubahan yang direncanakan, dan cakupan
tidak terverifikasi secara eksplisit tanpa melakukan provisioning atau mengimpor
bootstrap aplikasi. Nama konfigurasi yang diimpor diselesaikan ke cakupan runtime
yang sama dengan Start; laporan tersebut mempertahankan nama proyek dan stack
publik. Pembaca bersamaan berbagi inspeksi yang sedang berlangsung. Lihat
[kesiapan sebelum mulai](./console.md#stacks).

Registri proyek dan stack mengekspos pemeriksaan rilis, operasi akun, kepemilikan infrastruktur, dan tanda terima siklus hidup per node.

| Kategori metode | Metode |
| --------------- | ------- |
| Proyek | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Aplikasi proyek dan topologi | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Workspace target | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Inventaris stack | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Siklus hidup | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Kepemilikan infrastruktur | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Konfigurasi host | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Akun stack | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Penghentian dan pelanjutan penerima | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Perutean dan serah terima penerima | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Penempatan | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Persiapan rilis | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migrasi dan pemulihan | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Deployment | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` dan `migrateRelease` (khusus admin) meninjau dan menjalankan migrasi rilis lokal yang telah disiapkan terhadap binding PostgreSQL yang dipertahankan dengan ledger per program (ditolak oleh `reviewStackMigrations`/`migrateStack`/`getStackMigration`). `dispatchReviewedRelease` (khusus admin) mengikat penghitung percobaan controller sekali pakai untuk pengiriman rilis yang dapat dilanjutkan kembali, `checkRelease`/`deployReviewedRelease` menerima `applicationChange` (`{ add }` atau `{ returnOf }`) di bawah `infrastructure: 'preserve'`, dan `stackMaintenance` juga mendukung tindakan pemeliharaan pasangan pengguna yang telah ditinjau `'review' | 'hold' | 'verify' | 'release'` dengan `userHold` (mengembalikan `UserMaintenanceReceipt` dan `holdReview`).

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })`
bersifat khusus admin. Tanpa `review`, metode ini mempratinjau pemuatan ulang
gateway working-tree lokal untuk satu perubahan `lua/*.lua` antara dua commit Git
40-karakter yang berbeda terhadap checkout yang terpasang dan kontainer yang
dipertahankan (`operation: 'reload'` atau `'adopt'`). Menyertakan `retainedStop`
(UUID v4 huruf kecil dari penghentian `--keep-infrastructure` yang saat ini
selesai pada stack lokal yang dinonaktifkan) akan meninjau gateway checkout dingin
tanpa meluncurkan aplikasi (`savedStart: null`, `launch: 'separate-review-required'`).
Menyertakan digest `review` SHA-256 64-karakter yang dikembalikan akan menerapkan
transisi yang persis sama tersebut dan mengaudit `project.infrastructure.reload-gateway`
(termasuk `retainedStop` jika ada) tanpa mencatat jalur lokal, isi file, atau
observasi worker.

`reviewGatewayPreparation` dan `retryPublishedApplications` (keduanya khusus admin)
mengoordinasikan pemulihan yang telah ditinjau setelah unggahan gateway langsung yang
ditolak. `reviewGatewayPreparation` memverifikasi kedua pohon aplikasi yang terpasang,
selector langsung, generasi yang sedang melayani, dan bukti penolakan di bawah
lease host, lalu mengembalikan `{ gatewayReview }`. Menyertakan `gatewayReview` ke
`retryPublishedApplications` melakukan satu percobaan ulang khusus statis tanpa
menginstal ulang aplikasi, mengubah selector, atau memuat ulang gateway.

`updateProject({ name, path })` mengubah lokasi terdaftar sambil mempertahankan
nama proyek, riwayat pendaftaran, pengaturan stack yang diaktifkan, dan namespace
workspace. Basename direktori bukanlah permintaan penggantian nama. Hentikan stack
yang sedang berjalan/mulai berjalan sebelum memindahkan proyek ke direktori rilis
lain. Konfigurasi dimuat ulang dari jalur baru pada permulaan berikutnya. Jalur
yang ditolak membuat pendaftaran tetap tidak berubah. Gunakan direktori rilis yang
imutabel untuk pembaruan; symlink `current` yang dapat diubah dapat menyebabkan
definisi proses dan identitas paket terpasang menjadi tidak selaras.

Peran: semua operasi baca (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) dibatasi pada
`viewer`; `startStack`, `stopStack`, dan `resumeInstalledStack` pada `operator`; CRUD
proyek (`addProject`, `updateProject`, `removeProject`) dan CRUD stack
(`createStack`, `deleteStack`) pada `admin`. Mutasi target (`saveTopologyDraft`,
`planTopology`, `applyTopologyPlan`) juga memerlukan `admin`. Operasi tersebut
menyimpan maksud target, bukan konfigurasi deployment yang dapat dieksekusi. Lihat
[kontrak workspace](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` dan
`stopStack({ project, stack, review?, keepInfrastructure? })` berbagi mode boolean
ketat yang sama. Jika dihilangkan atau bernilai `false`, kontainer stack dihapus
setelah aplikasi berhenti; jika `true`, kontainer beserta kepemilikannya
dipertahankan. String, angka, dan `null` tidak valid. Mode ini merupakan bagian
dari digest tinjauan, rencana node, dan izin klaster yang ditandatangani;
menggantinya akan membatalkan tinjauan. Tanda terima retensi yang dikonfirmasi
mencatat `keepInfrastructure: true`, `keptContainers`, dan daftar
`removedContainers` yang kosong. `stopOperation.keepInfrastructure` publik membawa
mode yang dipilih di seluruh pemuatan ulang halaman dan backend. Retensi
mempertahankan pilihan rilis tetapi menonaktifkan peluncuran aplikasi otomatis,
sama seperti penghentian penuh. Hal ini tidak menambahkan jalur eksekusi khusus
administrator atau memberikan izin kepada viewer untuk melakukan mutasi.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD secret terenkripsi.

| Metode | Efek |
| ------ | ------ |
| `get({key})` | Dekripsi dan baca satu secret |
| `set({key, value})` | Enkripsi dan simpan |
| `delete({key})` | Hapus |
| `list()` | Daftar kunci (nilai disembunyikan) |
| `generate({key, bytes?, encoding?})` | Hasilkan dan simpan secret acak tanpa mengembalikan teks terbukanya |
| `copy({from, to})` | Salin secret antar kunci brankas tanpa mengekspos teks terbukanya |

Selalu dibatasi oleh peran `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Sinkronisasi state lintas daemon (layanan-ke-layanan, digunakan dalam
mode klaster).

| Metode | Efek |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Tarik data sinkronisasi yang tertunda |
| `issueAlertDrill()` | Antrekan insiden uji bertanda pada worker untuk controller yang terautentikasi |
| `inspectAlertDrill(ticket)` | Baca bukti worker untuk tiket asli. Kedua metode drill memerlukan `service_role`. |
| `ackDrained({ids, receipt?})` | Akui data yang telah diambil secara tahan lama oleh pemanggil |
| `getSyncStatus()` | Status sinkronisasi saat ini |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Baca satu halaman terbatas dari metrik historis yang dipertahankan; identitas admin atau layanan |
| `acknowledgeReconciliation({proofs})` | Selesaikan bukti yang dipertahankan terhadap bukti basis data yang terikat payload (hanya identitas layanan) |

`drainBuffer` dan `readUnverifiedMetrics` menerima administrator dan mesin yang terautentikasi. Hanya `service_role` yang dapat mengakui batch yang telah dikuras atau menyelesaikan bukti historis. Administrator memeriksa dan memperbaiki catatan melalui `OmnitronNodes.reconcileNodeMetrics` pada controller. Inspeksi adalah perilaku default. Berikan `restore: true` untuk perbaikan. Controller mengikat setiap batch ke koneksi node yang terautentikasi. Semua peran baca Console dan mesin yang terautentikasi dapat memanggil `getSyncStatus`.

Replikasi produksi menggunakan koneksi mesh terautentikasi milik master untuk
menarik batch `drainBuffer` dari setiap slave. Master menelan batch sebelum
memanggil `ackDrained`; entri yang tertunda tetap tersedia untuk dicoba ulang
hingga diakui. Entri yang ditolak tetap tertunda. Entri yang dibuang secara
permanen dicatat sebagai error dan diakui secara eksplisit.

Periksa entri yang tertunda, pengakuan terakhir, keterjangkauan node, dan log mesh
saat mendiagnosis replikasi. Pembacaan yang tidak tersedia berarti tidak diketahui,
bukan backlog yang kosong.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Inventaris host.

| Metode | Efek |
| ------ | ------ |
| `getSnapshot({ fresh?, section? }?)` | CPU host, memori, mount, antarmuka eksternal, kontainer, dan daemon yang sedang berjalan. Pembacaan segar menunggu satu pengumpulan bersama saat snapshot yang di-cache telah kedaluwarsa; berikan `{ fresh: true, section: 'disks' }` untuk `DiskSnapshot` yang ringan. |

Webapp menggunakan ini untuk kartu host-info.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Metode | Peran | Efek |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Statistik relay untuk pembaca yang berwenang dan rekan mesin pada master |
| `previewReset({ scope })` | `admin` | Pratinjau ukuran tabel yang terpengaruh (`TelemetryResetPreview`) dan terbitkan UUID tinjauan sekali pakai yang berlaku selama 2 menit |
| `resetHistory({ scope, review })` | `admin` | Verifikasi tinjauan yang terikat, kosongkan (*truncate*) tabel yang dipilih, dan lakukan *commit* tanda terima audit `telemetry.reset` dalam satu transaksi (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Cari `TelemetryResetResult` yang telah di-*commit* (atau `null`) setelah balasan konfirmasi yang hilang |

Worker menggunakan protokol `OmnitronSync` yang terautentikasi untuk replikasi log dan metrik; sebuah controller mengakui data yang telah di-*commit* (lihat [bukti replikasi](./cluster.md)).

Operasi reset memerlukan controller PostgreSQL dengan penyimpanan audit yang diaktifkan (worker/slave dan daemon khusus SQLite menolaknya). Setiap tinjauan terikat pada `userId`, `sessionId`, `scope` (`'metrics' | 'logs' | 'both'`), dan identitas basis data/tabel (`oid` dan `pg_relation_filenode`) pemanggil, kedaluwarsa setelah 120 detik, dan dikonsumsi sebelum eksekusi basis data dimulai.

DTO bersama dan *type guard* runtime diekspor dari `@omnitron-dev/omnitron/dto/services`: `ITelemetryResetService`, `TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`, `TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`, `isTelemetryReview`, `isTelemetryResetPreview`, dan `isTelemetryResetResult`. Lihat [`omnitron telemetry reset`](./cli.md#telemetry-reset) dan [Mereset riwayat telemetri](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Controller, worker, dan daemon mandiri melaporkan partisipasinya. Controller yang terdaftar juga melaporkan *lease* PostgreSQL miliknya.

| Metode | Efek |
| --- | --- |
| `getClusterState()` | Otoritas, alasan, *epoch* persisten, kesegaran *lease*, pemimpin yang diamati, dan jumlah rekan |
| `stepDown()` | Turun pangkat secara lokal dan lepaskan *epoch* controller ini |
| `isLeader()` | Apakah node ini memegang *lease* segar yang telah dikonfirmasi |

Semua operasi baca memerlukan viewer/operator/admin atau identitas layanan *control-plane*. *Step-down* memerlukan administrator. Metode *vote* dan *heartbeat* anonim sebelumnya telah dihapus. Pengamatan *lease* bukan merupakan *fence* untuk efek jarak jauh; lihat [koordinasi klaster](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Ingesti + kueri *trace* terdistribusi.

| Metode | Efek |
| ------ | ------ |
| `ingestSpan(span)` | Kirim satu *span* |
| `ingestBatch({spans})` | Kirim banyak *span* |
| `getTrace({traceId})` | Satu *trace* |
| `queryTraces(filter)` | Filter berdasarkan layanan / operasi / durasi / tag / rentang waktu |
| `getServiceMap()` | Topologi panggilan layanan turunan |

## Ringkasan peran autentikasi {#auth-role-recap}

| Peran       | Anggota                            | Kapabilitas umum |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Inspeksi baca-saja |
| `operator`  | `operator`, `admin`                | Siklus hidup + penskalaan |
| `admin`     | Hanya `admin`                      | Eksekusi arbitrer, otomasi, SSH, *shutdown*, rahasia, perubahan peran |
| anonim      | siapa pun dengan akses soket       | `ping` dan *endpoint* masuk/sesi publik |

Metode pada layanan yang sama dapat memiliki peran yang berbeda:
- `OmnitronAuth.signIn` bersifat anonim; `OmnitronAuth.getActiveSessions` memerlukan pemanggil yang terautentikasi (`@Public({ auth: true })`), beroperasi pada identitas pemanggil itu sendiri — tidak dibatasi untuk admin.
- `OmnitronProject.listProjects` adalah viewer; `OmnitronProject.startStack` adalah operator; `OmnitronProject.deleteStack` adalah admin.

## Melakukan kueri layanan dari kode Anda {#querying-a-service-from-your-code}

```typescript
import { Netron } from '@omnitron-dev/titan/netron';
import { createNullLogger } from '@omnitron-dev/titan/module/logger';
import type {
  IProjectRpcService,
  IOmnitronDeployService,
} from '@omnitron-dev/omnitron/dto/services';

// `Netron` takes a logger — pass your application's, or
// `createNullLogger()` to discard Netron's own output. `create` also
// starts it, which `connect` requires.
const netron = await Netron.create(createNullLogger());
const peer   = await netron.connect('unix://~/.omnitron/daemon.sock');

const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();

const deploy = await peer.queryInterface<IOmnitronDeployService>('OmnitronDeploy');
const legacyOperations = await deploy.getHistory({ app: 'sample/test/api', limit: 20 });
```

Kode yang sama berfungsi terhadap daemon jarak jauh dengan mengganti URL (`tcp://server:9700`). `@omnitron-dev/omnitron/dto/services` juga mengekspor *helper* *control-plane* bersama termasuk `isLostRpcAcknowledgement` (membedakan kehilangan transport yang ambigu dari penolakan RPC yang terkonfirmasi), `LONG_REQUEST_TIMEOUT`, `FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`, `defaultProjectStarterNeeds`, `isProjectStarterNeeds`, dan `projectStarterOptions`.

### Deklarasi bootstrap khusus permintaan — `defineRequestOnly` {#define-request-only}

Ketika artefak bootstrap tersegel harus menerima permintaan pada offset port yang digeser sambil menunda tugas latar belakang yang memiliki efek samping hingga verifikasi eksplisit dilakukan, ekspor definisinya dengan `defineRequestOnly(input, spec)` dari `@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Fungsi ini menyaring modul khusus latar belakang tanpa port *listener* atau topologi yang diekspos, menerapkan `spec.portOffset`, dan menyegel *hook* siklus hidup sehingga pembaca metadata dan pemilik proses biasa tidak dapat secara tidak sengaja menjalankan worker yang tertunda.

## Anti-pola {#anti-patterns}

- **Memanggil metode yang mengubah state melalui bidang TCP publik tanpa RBAC.** Metode tingkat operator mengubah status aplikasi — ekspos hanya di balik autentikasi yang tepat.
- **Panggilan berdurasi panjang pada RPC.** Beberapa metode (deploy, pemulihan cadangan) dapat berjalan selama beberapa menit — prioritaskan pola *fire-and-forget* (mulai eksekusi; lakukan polling status) daripada menahan koneksi RPC dalam waktu lama.
- **Mengirim telemetri yang tidak terautentikasi ke daemon.** Worker terkelola menyimpan entri replikasi di dalam *outbox*-nya. Pantau pengiriman melalui node terdaftar dan tanda terima persistensinya.
- **Memperlakukan `OmnitronSync` sebagai API publik.** Ini adalah jalur internal antar-daemon. Bentuknya dapat berubah antar rilis tanpa pemberitahuan.

## Layanan rilis dan audit {#release-and-audit-services}

`OmnitronRelease` menyediakan `preflight`, `list`, `get`, `getLog`, `builds`, `getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode`, dan `deployments`. Operator dapat menggunakan `previewTests` untuk memeriksa pilihan pengujian pada revisi proyek yang diminta sebelum memulai *build*; baik `projectCommit` maupun `testBase` menerima OID Git SHA-1 40 karakter atau SHA-256 64 karakter huruf kecil penuh dan harus menggunakan format objek yang sama. `prune` (khusus admin) menerima cakupan `project` opsional, melindungi pilihan *stack* yang aktif (`selectedRelease`, `launchConfirmation`, `deploymentOperation.release`/`rollbackRelease`, dan bukti worker atau konsumen) bersama riwayat audit, menolak `apply: true` versi lama, dan memerlukan *digest* `review` heksadesimal 64 karakter yang dikembalikan oleh pratinjaunya sebelum menghapus artefak. Di penyimpanan rilis privat default milik controller (ketika `OMNITRON_RELEASES_DIR` tidak disetel dan tidak ada *build* yang aktif atau dalam antrean), deployment aplikasi yang telah dikonfirmasi juga secara otomatis memensiunkan arsip aplikasi usang yang tidak direferensikan sambil tetap mempertahankan target *rollback*, jalur gateway `statics/`, identitas manifes, dan log persiapan (dengan mencatat entri audit `release.retention.archived` atau `release.retention.deferred`). Eksekusi *build* dan status artefak terpisah dari riwayat deployment. Lihat [Rilis dan verifikasi](./releases.md) untuk alur kerjanya.

`OmnitronAudit` mengekspos `available` dan `list`, keduanya dibatasi untuk administrator. Periksa ketersediaannya sebelum menafsirkan hasil kosong sebagai bukti bahwa tidak ada operasi yang terjadi. Jejak audit mencatat siapa yang meminta perubahan *control-plane* beserta hasilnya.

## Administrasi Console dan SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Lihat [Akses Console](./access.md) untuk transaksi, audit, dan pencabutan akses.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Lihat [Ruang kerja SSH](./terminal.md) untuk kepemilikan, verifikasi host, dan I/O biner berbatas. Kedua layanan tersebut didaftarkan pada master; keduanya bukan API manajemen pengguna aplikasi.

## Metode layanan daemon tambahan {#additional-daemon-service-methods}

| Layanan | Metode publik |
| --- | --- |
| `OmnitronBackend` (3) | `status`, `controlAddress`, `startConsole` |
| `OmnitronMetrics` (7) | `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus`, `flush`, `cleanup`, `evictApp` |
| `OmnitronOwnerRecovery` (9) | `enrollmentChallenge`, `enroll`, `begin`, `getChallenge`, `approve`, `claim`, `acknowledge`, `status`, `cancel` |
| `OmnitronRetainedBindings` (4) | `identity`, `approve`, `apply`, `revoke` |
| `OmnitronFlows` (13) | `catalog`, `preview`, `list`, `get`, `save`, `submitProposal`, `activate`, `deactivate`, `submit`, `history`, `retryDelivery`, `notifications`, `markNotificationsRead` |
| `OmnitronFlowReviews` (5) | `prepare`, `invite`, `revoke`, `incomingReceipt`, `deliver` |
| `OmnitronFlowReviewPeer` (2) | `probe`, `receive` |
| `OmnitronStudio` (18) | `workspace`, `thread`, `send`, `createTeam`, `configureTeam`, `addMember`, `retireMember`, `post`, `writeNote`, `flowProposal`, `teamTool`, `cancel`, `review`, `connectAdapter`, `nextTurn`, `heartbeat`, `finishTurn`, `disconnectAdapter` |


## Layanan ruang kerja file {#file-workspace-services}

| File | ID layanan | Metode | Gerbang peran |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + sesi manusia aktif / CLI lokal tepercaya |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 2 | identitas layanan *mesh* yang terautentikasi |

`OmnitronFiles` adalah API administrator khusus master: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Setiap panggilan memvalidasi ulang otoritas manusia; mutasi dan pembacaan konten memerlukan intensi audit.

`OmnitronFileNode` berjalan di setiap node dan mengekspos `invoke` (protokol file bertipe v1 untuk akses OS, *staging* privat, dan tanda terima penulisan persisten) dan `confirmArchiveRetirement` (pemberitahuan penerima khusus slave yang memverifikasi arsip transfer yang dipensiunkan setelah promosi rilis yang terkonfirmasi) secara eksklusif untuk rekan layanan *control-plane* yang terautentikasi (`service_role`). Layanan ini bukan proksi RPC browser atau aplikasi. Lihat [Ruang kerja file](./files.md).


Operasi penghentian (*stop*), pelanjutan (*resume*), perutean (*routing*), dan serah terima (*handoff*) penerima di `OmnitronProject` hanya menerima kredensial mesin yang terautentikasi. `stopStack` dan `resumeInstalledStack` mengoordinasikannya atas nama operator. Node memverifikasi kepemilikan dan admisi sebelum menerapkan suatu efek. Tanda terima persistennya tersedia bagi controller setelah gangguan transport.

`OmnitronProject` juga mengoordinasikan migrasi PostgreSQL aditif yang ditinjau melalui enam metode (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`), mendelegasikan *writer fencing* dan persistensi hasil yang tahan lama ke layanan soket Unix lokal independen milik penerima yaitu `OmnitronPreservedDataOwner` (`serveMigrationDataOwner` dari `@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` juga mengekspos `markNotificationsRead` (dan `inboxFor` pada `notifications`) bersama `OmnitronAlerts.markNotificationsRead` untuk menyinkronkan tanda terima baca kotak masuk privat melalui Netron (`daemon.inbox_changed`). Mutasi kontainer pada `OmnitronInfra` menerima `ManagedContainerTarget` (`expectedContainerId`) agar tindakan yang sudah usang tidak dapat memengaruhi kontainer yang telah dibuat ulang. Lihat [Migrasi PostgreSQL aditif yang ditinjau](./migrations.md#reviewed-additive-postgres-migrations).

## Lihat juga {#see-also}

- [Daemon](./daemon.md) — layanan `OmnitronDaemon` + model autentikasi
- [Arsitektur](./architecture.md) — tempat layanan-layanan ini berada
- [CLI](./cli.md) — sebagian besar perintah dipetakan langsung ke satu metode di sini
- [Console](./console.md) — aplikasi web menggunakan layanan yang sama

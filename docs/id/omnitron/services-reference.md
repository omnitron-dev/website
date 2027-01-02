---
sidebar_position: 6
id: "id/omnitron/services-reference"
slug: "/id/docs/omnitron/services-reference"
title: "Referensi layanan"
description: "Setiap layanan RPC yang diekspos oleh daemon — nama, metode, dan peran."
locale: "id"
canonicalId: "omnitron/services-reference"
canonicalSha256: "1d214e0941c95b19"
---

# Referensi layanan {#services-reference}

Cari ID layanan dan jumlah metode publik untuk [sumber terindeks](../reference/api-index.mdx) di bawah ini. Peran, pembatasan transport, dan modul yang diaktifkan menentukan panggilan mana yang dapat dilakukan klien. Administrator lokal dan peer yang terdaftar menggunakan layanan yang berbeda untuk meninjau transfer alur. [Autentikasi daemon](./daemon.md#auth-flow)

Periksa ulang halaman ini dari root repositori situs web, dengan mengganti jalur contoh
dengan checkout sumber Omni yang Anda peroleh secara terpisah:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Pemeriksaan ini membaca setiap kelas layanan dan metode `@Public` miliknya dari daemon serta layanan kesehatan Titan yang diimpor, lalu membandingkannya dengan tabel. Lihat
[petunjuk checkout sumber](../community/contributing.md#work-on-the-documentation).

## Indeks cepat {#quick-index}

| Berkas | ID layanan (Netron) | Metode | Gerbang peran (umum) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | baca control-plane (status); admin Unix lokal (alamat kontrol dan publikasi Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (izin efektif) + admin (akun) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + sesi manusia aktif / CLI lokal tepercaya |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (baca + tanda terima baca milik sendiri) + operator (mutasi) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | campuran (5 allowAnonymous; 2 terautentikasi) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (baca) + admin (mutasi) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (riwayat) + operator (deploy/rollback) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (langganan, berhenti berlangganan, statistik) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Baca viewer, inventaris operator & penahanan penempatan (`drainNode`/`resumeNode`), rilis luring admin |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Operator mempratinjau grafik dan mengirimkan proposal ruang. Administrator mengelola aktivasi, pengiriman, dan tanda terima baca. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Administrator menyiapkan, mengundang, mencabut, mengirimkan, dan memeriksa tanda terima controller penerima. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Identitas layanan terdaftar dan admisi transfer untuk probe dan tanda terima peer. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 31 | Inventaris viewer & observasi penyimpanan, kontrol kontainer operator, admisi penyimpanan control-plane, penjaga penolakan/pemulihan & konfirmasi commit, tindakan host dan gateway terbatas |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer untuk kueri log dan statistik, `service_role` untuk `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 59 | Inventaris viewer, operasi bundel operator, perbaikan admin, latihan, instalasi awal Linux bersih, transisi sistem, revalidasi persiapan, dan pembaruan pasangan user-manager Linux |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Setiap operasi memeriksa identitas terdaftar, tanda tangan, atau bukti khusus seremoninya. [Pemulihan pemilik](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + sesi manusia aktif / CLI lokal tepercaya |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Pembacaan viewer dan tinjauan penghentian; siklus hidup operator, tinjauan mulai, dan pemeriksaan rilis; administrator mengelola pendaftaran, tinjauan host/migrasi/penempatan, muat ulang gateway lokal, migrasi rilis yang disiapkan, migrasi PostgreSQL aditif yang ditinjau, dan protokol penerima kredensial mesin |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Inventaris viewer, pratinjau pengujian operator, log, build dan atestasi, pemangkasan admin dan penimpaan |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Administrator instans melalui soket Unix lokal privat. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Tindakan ruang operator, alat berskop giliran, dan adaptor yang terhubung secara lokal. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Pembacaan control-plane, perbaikan terbatas, dan operasi latihan khusus mesin |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (baca); operator/admin (penyerapan) |

Partisipasi kluster diekspos pada controller, worker, dan daemon mandiri:

| Berkas | ID layanan (Netron) | Metode | Gerbang peran |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | pembacaan terautentikasi dan penurunan peran administrator |

Ditambah supervisor inti:

| Berkas | ID layanan | Metode | Gerbang peran |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | campuran — lihat [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Daemon mengekspos fasad metrik yang dilindungi perannya dan mengimpor layanan kesehatan Titan:

| Berkas | ID layanan | Metode | Gerbang peran |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Pembacaan viewer/control-plane (termasuk `getStorageStatus`); `flush` operator/control-plane; `cleanup` dan `evictApp` admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | `live` dan `ready` publik, 5 metode terperinci memerlukan akses baca control-plane |

`OmnitronMetrics` memerlukan otorisasi untuk setiap metode. Gunakan `omnitron doctor` untuk memeriksa metode diagnostik mana yang diekspos oleh daemon tertentu ke koneksi yang tidak terautentikasi. Perintah ini melaporkan eksposur yang diamati sebagai `auth.anonymous-surface`.

## Konvensi penamaan {#naming-convention}

Sebagian besar ID layanan menggunakan bentuk PascalCase `Omnitron<Subsystem>` tanpa
akhiran versi. `Health@1.0.0` adalah pengecualiannya, dan tidak akan
diganti namanya: ID tersebut merupakan bentuk berversi milik Netron sendiri, yang dideklarasikan oleh
`@omnitron-dev/titan-health` untuk setiap aplikasi yang mengimpor
modul tersebut, sehingga bukan wewenang omnitron untuk mengubahnya. Lakukan kueri dengan menyertakan
akhiran tersebut.

## Apa yang tercantum dalam `availableServices` {#what-availableservices-lists}

Ketika `query_interface` gagal, daemon mencatat ID yang dimilikinya.
Daftar tersebut adalah **superset** dari halaman ini: aplikasi terkelola mendaftarkan
layanan mereka sendiri ke dalam registri Netron yang sama. Sebuah aplikasi dapat
mendaftarkan `TransformWorker` bersama layanan milik daemon sendiri.
Sebuah nama dalam daftar itu bukanlah bukti layanan daemon, dan ketiadaannya
dari halaman ini bukanlah bukti adanya celah.

Lakukan kueri layanan melalui mekanisme antarmuka standar Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI dan webapp melakukan hal ini secara persis di balik layar. Antarmuka klien
bertipe untuk layanan daemon diterbitkan dari
`@omnitron-dev/omnitron/dto/services` (termasuk `IDaemonService`,
`IProjectRpcService`, `IOmnitronAuthService`, `IOmnitronLogsService`,
`IOmnitronInfraService`, `IOmnitronDeployService`, `IOmnitronNodesService`,
`IOmnitronReleaseService`, `IOmnitronPipelinesService`, `IOmnitronAlertsService`,
`IOmnitronFleetService`, `IOmnitronMetricsService`, `IOmnitronFlowsService`,
`IOmnitronStudioService`, `IOmnitronFilesService`, `ITelemetryResetService`,
dan lainnya); layanan IPC internal privat daemon/guardian pada soket Unix lokal
khusus (`OmnitronBackendControl`, `OmnitronExecution`, `OmnitronSupervisor`,
`OmnitronPreservedDataOwner`) tidak diekspos pada bus daemon publik.

## Ringkasan per layanan {#per-service-summary}

Setiap subbagian mencantumkan metode yang dapat Anda panggil secara langsung. Untuk tipe parameter dan nilai kembalian lengkap, lihat `src/services/<name>.rpc-service.ts` dan tipe `src/shared/dto/` yang diimpornya.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Aturan peringatan + pengiriman untuk ambang batas yang ditentukan operator (metrik melebihi nilai, aplikasi mengalami crash N kali, dll.).

| Metode | Efek |
| ------ | ------ |
| `getRules()` | Semua aturan peringatan |
| `createRule(...)` | Menentukan aturan baru |
| `updateRule({id, expectedRevision?, ...})` | Memperbarui sebagian aturan (`expectedRevision` opsional melindungi dari suntingan bersamaan) |
| `deleteRule({id, expectedRevision?})` | Menghapus aturan (`AlertRuleTarget` dengan `expectedRevision` opsional) |
| `getEvents({ruleId?, status?, limit?})` | Event peringatan yang terpicu |
| `acknowledgeAlert({alertId})` | Menandai sebagai telah diakui (pihak yang mengakui diambil dari sesi yang terautentikasi) |
| `getActiveAlerts({limit?, inboxFor?})` | Peringatan yang sedang aktif dan belum terselesaikan (berikan `inboxFor` untuk memproyeksikan status baca per pengguna) |
| `markNotificationsRead({inboxFor, ids})` | Menyimpan tanda terima baca kotak masuk peringatan per pengguna (`viewer`+) |
| `getSummary()` | Jumlah agregat (terbuka / diakui / terselesaikan) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Autentikasi pengguna, manajemen sesi, dan penerbitan JWT.

| Metode | Efek |
| ------ | ------ |
| `signIn(credentials)` | Memulai sesi; mengembalikan JWT + id sesi |
| `validateToken({token})` | Memverifikasi JWT; mengembalikan klaim |
| `validateSession({sessionId})` | Memverifikasi id sesi |
| `refreshSession({sessionId})` | Memperpanjang masa berlaku sesi |
| `signOut({sessionId})` | Mengakhiri sesi |
| `getActiveSessions()` | Menampilkan daftar sesi aktif milik pemanggil sendiri |
| `changePassword({oldPassword, newPassword})` | Penggantian kata sandi mandiri |

`signIn`, `validateToken`, `validateSession`, `refreshSession`, dan
`signOut` semuanya bersifat `allowAnonymous` (id sesi / token menjadi
kredensialnya). `getActiveSessions` dan `changePassword` menggunakan
`@Public({ auth: true })` — setiap pemanggil yang terautentikasi, beroperasi pada
identitasnya sendiri (tidak dibatasi khusus admin).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Cadangan (backup), pemulihan (restore), dan penjadwalan basis data.

| Metode | Efek |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Pencadangan satu kali untuk satu basis data |
| `createArtifactBackup({project, stack, kind, bucket?})` | Mengambil `storage-objects` (bucket eksplisit) atau `tor-keys` milik satu stack |
| `createAllBackups(...)` | Mencadangkan setiap basis data yang terdaftar |
| `createFullBackup(...)` | Pencadangan penuh termasuk status non-basis data |
| `listBackups({database?})` | Menampilkan daftar cadangan yang tersedia |
| `restoreBackup({backupId, operationId?})` | Memulihkan dari sebuah cadangan |
| `deleteBackup({backupId})` | Menghapus berkas cadangan |
| `setSchedule({database, cron})` | Mengonfigurasi pencadangan berkala |
| `getSchedule({database})` | Membaca jadwal saat ini |
| `listSchedules()` | Semua jadwal yang dikonfigurasi |
| `getBackupStatus()` | Anggaran transfer basis data yang efektif, hasil jadwal, eksekusi berikutnya, dan cakupan stack |
| `removeSchedule({database})` | Menghapus jadwal |
| `listOperations()` | Tanda terima pencadangan dan pemulihan yang tertunda, termasuk cadangan tidak dikenal yang telah ditinjau |
| `getOperation({id})` | Membaca tanda terima operasi yang tersimpan, atau `null` jika tidak ada |
| `cancelOperation({id, revision})` | Meminta pembatalan atas revisi operasi yang ditinjau secara persis |
| `reconcileOperation({id, revision})` | Memeriksa bukti eksekusi yang tersimpan setelah kepemilikan backend hilang; tidak pernah memutar ulang efeknya |
| `acknowledgeUnknownBackup({id, revision, reason})` | Mencatat keputusan administrator untuk mengizinkan cadangan baru sambil mempertahankan hasil tidak dikenal dan pembatasan pemulihan; tersedia mulai 0.4.13 |

Digerakkan oleh perintah `omnitron backup`. Operasi baca (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) mensyaratkan
`viewer`; setiap mutasi memerlukan `admin`.

ID operasi mengidentifikasi satu percobaan;
menggunakannya kembali tidak akan mengeksekusi pencadangan atau pemulihan lagi. Baca tanda terima terbaru
sebelum pembatalan atau rekonsiliasi: revisi yang berubah akan ditolak. Pembatalan
dapat mengembalikan `cancelling` atau `unknown` selama penyelesaiannya belum terkonfirmasi, dan tidak
membatalkan penulisan basis data yang sudah diterapkan oleh pemulihan. Rekonsiliasi mengamati
sumber daya eksekusi yang tercatat; rekonsiliasi tidak dapat menyimpulkan keberhasilan dari proses yang hilang atau
memutar ulang operasi yang belum terkonfirmasi. Tinjauan administratif mencatat aktor yang terautentikasi
dan revisi yang tepat; tindakan ini tidak mensertifikasi arsip atau menghentikan eksekutor. Lihat
[tinjauan cadangan tidak dikenal](./cli.md#backup-unknown-review) untuk penerimaan online/offline
dan persyaratan runtime yang kompatibel.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Akses kompatibilitas ke catatan operasi per aplikasi warisan (legacy).

| Metode | Efek |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Menolak: gunakan alur kerja deployment rilis/stack |
| `rollback({app, deployedBy?})` | Menolak sebelum mutasi apa pun; pilih rilis sebelumnya melalui alur kerja stack |
| `getHistory({app?, limit?})` | Catatan operasi warisan yang tersimpan; label bukanlah bukti artefak |
| `listDeployableApps()` | Daftar kosong: tidak ada eksekutor artefak per aplikasi yang terpasang |

Label strategi historis dipertahankan sebagai permintaan yang tercatat, bukan bukti dari peluncuran (rollout) yang telah diimplementasikan.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Penemuan target yang dikelola Omnitron di seluruh Docker dan SSH.

| Metode | Efek |
| ------ | ------ |
| `discoverContainers()` | Memindai Docker lokal |
| `discoverNodes({hosts})` | Memindai host yang diberikan melalui SSH |
| `scanAll()` | Pemindaian gabungan |

Digunakan oleh `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Bus event lintas proses melalui Netron. Webapp berlangganan di sini untuk
pembaruan UI secara langsung.

| Metode | Efek |
| ------ | ------ |
| `subscribe({channels, ...})` | Mendaftarkan pelanggan (subscriber); mengembalikan `subscriberId` |
| `unsubscribe()` | Menghentikan langganan yang dimiliki oleh koneksi pemanggil |
| `getStats()` | Jumlah pelanggan |

Ketiga metode tersebut mengizinkan viewer. Publikasi bersifat internal bagi daemon.

Konstanta kanal bertipe dan payload event diekspor dari
`@omnitron-dev/omnitron/dto/events` (`APP_EVENTS`, `INFRA_EVENTS`,
`ALERT_EVENTS`, `METRICS_EVENTS`, `PROJECT_EVENTS`, `STACK_EVENTS`,
`NODE_EVENTS`, `DAEMON_EVENTS` — termasuk `DAEMON_EVENTS.INBOX_CHANGED` =
`'daemon.inbox_changed'` — `ALL_EVENT_CHANNELS`, `DAEMON_EVENT_TASK` =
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

Operasi armada (fleet) lintas node: mendaftarkan node, mengosongkan (drain), menetapkan peran.

| Metode | Efek |
| ------ | ------ |
| `listNodes()` | Semua node yang terdaftar |
| `getNode({nodeId})` | Memeriksa satu node |
| `getSummary()` | Agregat kesehatan / jumlah |
| `registerNode(registration)` | Menambahkan node ke armada |
| `removeNode({nodeId})` | Menghapus |
| `setRole({nodeId, role})` | Menaikkan / menurunkan peran node |
| `drainNode({nodeId})` | Menempatkan penahanan penempatan endpoint (`{ success, drainRevision }`); proses yang sedang berjalan tetap aktif |
| `resumeNode({nodeId, drainRevision})` | Menghapus penahanan penempatan ketika node memiliki heartbeat terbaru (`<= 30s`) dan `drainRevision` yang cocok (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Menghapus penahanan penempatan pada node yang offline dan menandainya sebagai offline (`admin`) |

Operasi baca (`listNodes`, `getNode`, `getSummary`) mensyaratkan `viewer`;
pembaruan inventaris dan penahanan penempatan (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`)
mensyaratkan `operator`; `releaseOfflineNode` memerlukan `admin`. Penjadwal (scheduler) mencatat keaktifan lokal terhadap registrasinya sendiri.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Pemeriksaan kesehatan aktif — menjalankan pemeriksaan HTTP / TCP / DB sesuai permintaan.

| Metode | Efek |
| ------ | ------ |
| `checkApp({appName, port?})` | Memeriksa satu aplikasi |
| `checkApps()` | Memeriksa setiap aplikasi |
| `checkInfrastructure()` | Memeriksa Postgres / Redis / dll. |
| `checkAll()` | Laporan kesehatan platform lengkap |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Inventaris infrastruktur yang telah diprovisikan, kontrol kontainer, dan ingress milik host.

| Metode | Efek |
| ------ | ------ |
| `getState()` | Status infrastruktur lengkap (kontainer, env, jaringan) |
| `listContainers({owner?}?)` | Semua kontainer yang dikelola (filter `owner` opsional) |
| `getConnectionInfo({service, project?, stack?})` | Host / port / kredensial yang telah diselesaikan untuk layanan logis |
| `getContainerLogs({container, expectedContainerId?, tail?})` | Mengikuti log dari satu kontainer |
| `startContainer({container, expectedContainerId?})` | Memulai kontainer yang dikelola (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?, timeout?})` | Menghentikan kontainer yang dikelola (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Menghapus kontainer yang dikelola (`ManagedContainerTarget`) |
| `reviewStack` | Memeriksa infrastruktur stack yang ada untuk pelestarian tanpa melakukan rekonsiliasi |
| `provisionStack` / `inspectHostServices` | Merekonsiliasi atau memeriksa infrastruktur pada host yang mengeksekusi |
| `observeHostStartup` | Melakukan polling pada unit host terpilih tanpa membaca baris perintah, log, atau kredensial |
| `selectGatewayModule` | Memverifikasi dan memilih modul Lua yang telah ditinjau pada gateway yang dipertahankan di bawah pemberhentian penerima |
| `configureHostIngress` / `getHostIngress` | Mengonfigurasi kepemilikan ingress atau membaca status yang dikonfigurasi/diamati |
| `checkHostIngress` / `validateHostIngress` | Memeriksa perubahan yang diusulkan dan memvalidasi input publikasi |
| `applyHostIngress` / `removeHostIngress` | Menerbitkan atau menghapus ingress milik suatu pemilik dengan pemeriksaan generasi |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Memulihkan pemilik atau membalikkan pengambilalihan menggunakan generasi yang diharapkan |
| `recoverHostIngress` | Memulihkan publikasi ingress yang terganggu |
| `observeStorage` / `storageActivity` | Membaca margin penyimpanan lokal, batas mount (`readyDecline?`, `commitReceipts?`), dan reservasi batch penyimpanan yang aktif/dijeda (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `guardStorageDecline` / `guardStorageRecovery` / `readStorageRecovery` / `reserveStorage` / `submitStorage` / `settleStorage` / `acknowledgeStorageCommit` | Memeriksa, menjaga penolakan yang tidak disetujui atau sesi pemulihan eksklusif, mencadangkan, mengirimkan, menyelesaikan (settle), dan mengakui tanda terima commit yang tersimpan untuk tiket batch penyimpanan pengontrol terbatas (`CONTROL_PLANE_ROLES`); `storageStatus(scope)` menerima `declineId`, `headroom`, `commitKey`, dan `commitSuccessor` opsional (`StorageStatusRequest`) dan melaporkan `headroom`, `declineCheck`, `declineGuard`, `lastDeclineGuard`, `declineAfterMs`, `recoveryPermitDigest`, `recoveryAcquiredMs`, `outstandingRetainCommit`, dan `commitReceipt`; `guardStorageDecline` mencegah pengontrol usang menerima penulisan kedua setelah penolakan yang tidak disetujui; `guardStorageRecovery` / `readStorageRecovery` menetapkan dan melepaskan satu sesi pemulihan penerus per cakupan; `acknowledgeStorageCommit` melepaskan slot penyelesaian `retainCommit: true` yang tersimpan setelah konfirmasi lokal; mendukung `observedSettlement: true`, pengikatan `jobVersion` / `withdrawalDigest` (`outstandingVersionDigest`, `outstandingTopology`, `declined`, `recovered`), `settleStorage({ ticket, outcome, snapshot?, recovery? })` pascapenulisan baru, dan penarikan yang belum diklaim melalui `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, release?, ticket? })` |

Viewer dapat membaca inventaris dan log. Memulai, menghentikan, dan menghapus kontainer
memerlukan operator atau administrator. Detail koneksi, provisi, pemeriksaan host,
dan pemilihan gateway mengizinkan operator, administrator, dan mesin yang
terautentikasi. Konfigurasi ingress, rollback pengambilalihan, dan pemulihan memerlukan `admin`
atau `service_role`. Kredensial layanan hanya memberikan akses ke metode yang mengizinkannya.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Integrasi Kubernetes.

| Metode | Efek |
| ------ | ---- |
| `listPods({namespace?, labelSelector?})` | Tampilkan daftar pod |
| `getPod({name, namespace?})` | Satu pod |
| `deletePod({name, namespace?})` | Hapus pod |
| `getPodLogs({name, namespace?, tail?})` | Ambil log tail |
| `listDeployments({namespace?})` | Tampilkan daftar deployment |
| `scaleDeployment({name, replicas, namespace?})` | Skalakan |
| `restartDeployment({name, namespace?})` | Restart bergulir |
| `listServices({namespace?})` | Tampilkan daftar service |
| `execInPod({pod, command, namespace?})` | Jalankan perintah di pod |

Dijalankan oleh `omnitron k8s ...`. Setiap metode memerlukan `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Kueri log + streaming.

| Metode | Efek |
| ------ | ---- |
| `queryLogs({app?, appPrefixes?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filter log |
| `getLogStats()` | Statistik ukuran + rotasi log per aplikasi |
| `getIngestionStats()` | Total yang diserap / dibuang dan kedalaman buffer |
| `streamLogs({app?, appPrefixes?, nodeId?, labels?, level?, search?, tail?, since?})` | Entri `tail` terakhir, dari yang terlama lebih dahulu (default 100) |
| `readLocalLaunchLogs({handles, ...})` | Ambil halaman baris basis data `logs` lokal penerima (`nodeId IS NULL`) untuk handle yang terkonfirmasi dan jendela peluncuran (`service_role`) |

`omnitron logs` memanggil `queryLogs` atau `streamLogs`. Perhatikan bahwa
filter teks lengkapnya adalah `search`, bukan `grep`, dan `streamLogs` adalah
poll — metode ini mengembalikan satu halaman yang berakhir pada saat ini, bukan menahan
langganan tetap terbuka.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Gunakan `OmnitronNodes` untuk memeriksa mesin yang terdaftar, meninjau riwayat kesehatannya, atau mengelola perangkat lunaknya. Lihat [Pengiriman dan pemulihan Linux](./cluster.md#linux-system-delivery) untuk urutan operasinya.

| Kategori metode | Metode |
| --------------- | ------ |
| Inventaris | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Pemeriksaan | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Riwayat | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Lain-lain | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Daemon jarak jauh | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh dan telemetri | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Perbaikan historis (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Operasi bundle | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Latihan pengiriman peringatan](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Pemulihan tahap pasif | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Instalasi awal Linux (admin) | `installInitialNode({nodeId, id})`, `getInitialNodeInstall({nodeId})` (`InitialNodeInstall`; memerlukan build controller yang bersih dan mengaudit `node.initial.<phase>`) |
| Pengiriman dan aktivasi sistem | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `completeSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `sealSystemPreparation`, `revalidateSystemPreparation`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`/`observe-external`) |
| Pembaruan pasangan user-manager (admin) | `inspectUserEnrollment`, `prepareUserPair`, `placeUserOperator`, `importUserPair`, `transitionUserPair` |
| Upgrade | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Peluncuran backend terkelola | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` (mengekspos `preflightSelectionRevision` pada `KernelRolloutTarget`) |

Mencakup mekanisme uptime-bar yang digunakan aplikasi web untuk menggambar
bilah ketersediaan hijau/kuning/merah.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Otomasi Xec dan shell, digunakan bersama oleh Console, CLI, dan MCP lokal. Sejak Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun`, dan ID eksekusi stabil yang dibuat oleh pemanggil berbagi satu kontrak eksekusi yang tahan lama. Semua metode memerlukan `admin`; sesi manusia divalidasi ulang di batas layanan. Mutasi harus mencatat maksud audit sebelum berlaku.

| Metode | Efek |
| ------ | ---- |
| `createPipeline(definition)` | Definisikan pipeline |
| `updatePipeline({id, definition, expectedRevision})` | Mengganti definisi yang ditinjau secara bersyarat, dengan tetap mempertahankan ID dan riwayat eksekusinya |
| `getPipeline({id, workspace?})` | Membaca satu pipeline, revisinya, dan kapabilitas pembaruan bersyarat |
| `listPipelines(query?)` | Mendaftar definisi yang terdaftar (kueri paginasi/filter opsional) |
| `listWorkspace({project, stack?, limit?})` | Mengembalikan definisi dan ringkasan riwayat eksekusi untuk workspace yang dipilih. Definisi menggunakan targetnya saat ini dan eksekusi menggunakan target yang dicatat saat admisi. |
| `deletePipeline({id})` | Menghapus pipeline |
| `prepareRun({runId, id, expectedRevision, params?})` | Menyimpan permintaan yang stabil tanpa mengeksekusinya |
| `startRun({runId, expectedDigest, params?})` | Mengklaim permintaan yang ditinjau satu kali, atau memulihkan tanda terima yang sudah ada |
| `resumeRun({runId, expectedDigest, params?})` | Melanjutkan checkpoint yang ditinjau, mempertahankan pekerjaan yang selesai dan memblokir efek yang tidak pasti |
| `reconcileRun({runId})` | Memeriksa tanda terima peluncuran jarak jauh tanpa pengiriman, mempertahankan konvergensi target atau hasil yang tidak diketahui |
| `executePipeline({runId, id, expectedRevision, params?})` | Menyiapkan dan memulai melalui kontrak run-ID stabil yang sama |
| `cancelRun({runId})` | Meminta pembatalan dan menunggu eksekusi yang dimiliki, mengembalikan `{ success, status?, unconfirmed? }` |
| `getRunStatus({runId})` | Satu eksekusi dengan output per langkah yang dibatasi, `remoteOutcome?: 'completed' \| 'unconfirmed'`, dan diagnostik |
| `listRuns({pipelineId?, limit?})` | Ringkasan riwayat yang dibatasi; mengecualikan output langkah dan parameter |
| `inspectPhysicalRestore({project, stack, ...})` | Memeriksa gladi bersih pemulihan fisik PostgreSQL dan bukti yang dicatat |

Lihat [Otomasi Xec](./automation.md) untuk batas eksekusi, peninjauan revisi, pembatalan, dan pemulihan kegagalan. Langkah `kind: "release"` membawa `PipelineReleaseTarget`: proyek terdaftar, stack, aplikasi, identitas artefak produser, dan entri terkompilasi relatif terhadap paket. Pemilik residen yang terverifikasi menyediakan file yang dapat dieksekusi. Catatan `PipelineReleaseExecution` per upaya menjaga bukti instalasi dan pemilik yang diamati tetap terpisah dari definisi yang disimpan. Lihat [langkah rilis yang disematkan](./automation.md#execute-a-pinned-release). Proses anak bukan merupakan sandbox untuk kode agen yang tidak tepercaya.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` hanya dapat diakses admin: operasi ini
menangkap deklarasi bootstrap dalam child process yang dibatasi dan menyimpan snapshot
terakhir yang berhasil. Operasi ini mengembalikan `refreshed` dan `failures` per
aplikasi, serta mempertahankan metadata sebelumnya jika gagal. `getTopology` dan
`getTopologyWorkspace` untuk viewer melaporkan sumber deklarasi, waktu penangkapan,
dan peringatan cakupan tanpa mengimpor kode bootstrap. Lihat
[cakupan deklarasi](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` adalah operasi eksplisit untuk viewer. Operasi ini membandingkan hash arsip dan jumlah byte yang tersimpan dengan katalog rilis, melaporkan entry point terpasang yang dimodifikasi serta metadata build framework, dan tidak pernah membuat tanda terima peluncuran. Padanannya pada node, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, menerima kunci inventaris pemilik kanonis dan mengizinkan pembaca manusia serta identitas layanan klaster terautentikasi. Keduanya bersifat read-only, dibatasi, dan tidak disertakan dalam polling status. Lihat [bukti rilis](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` adalah operasi untuk viewer. Operasi ini
mengembalikan pemeriksaan prasyarat berstempel waktu, perubahan yang direncanakan,
dan cakupan tidak terverifikasi secara eksplisit tanpa memprovisi atau mengimpor
bootstrap aplikasi. Nama konfigurasi yang diimpor diresolusi ke cakupan runtime
yang sama dengan Start; laporan tetap mempertahankan nama proyek dan stack publik.
Pembaca bersamaan berbagi inspeksi yang sedang berjalan. Lihat
[kesiapan sebelum mulai](./console.md#stacks).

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
| Migrasi dan pemulihan | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Deployment | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` dan `migrateRelease` (khusus admin) meninjau dan menjalankan migrasi rilis lokal yang telah disiapkan terhadap binding PostgreSQL yang dipertahankan dengan ledger per program (ditolak oleh `reviewStackMigrations`/`migrateStack`/`getStackMigration`). `dispatchReviewedRelease` (khusus admin) mengikat penghitung percobaan controller sekali pakai untuk pengiriman rilis yang dapat dilanjutkan, `checkRelease`/`deployReviewedRelease` menerima `applicationChange` (`{ add }` atau `{ returnOf }`) di bawah `infrastructure: 'preserve'`, dan `stackMaintenance` juga mendukung tindakan pemeliharaan pasangan pengguna yang ditinjau `'review' | 'hold' | 'verify' | 'release'` dengan `userHold` (mengembalikan `UserMaintenanceReceipt` dan `holdReview`).

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })`
hanya untuk admin. Tanpa `review`, operasi ini mempratinjau muat ulang gateway
working-tree lokal untuk satu perubahan `lua/*.lua` di antara dua commit Git 40
karakter yang berbeda terhadap checkout yang terpasang dan kontainer yang
dipertahankan (`operation: 'reload'` atau `'adopt'`). Meneruskan `retainedStop`
(UUID v4 huruf kecil dari penghentian `--keep-infrastructure` yang selesai saat ini
pada stack lokal yang dinonaktifkan) meninjau gateway checkout dingin tanpa
meluncurkan aplikasi (`savedStart: null`, `launch: 'separate-review-required'`).
Meneruskan digest `review` SHA-256 64 karakter yang dikembalikan akan menerapkan
transisi yang persis sama dan mengaudit `project.infrastructure.reload-gateway`
(termasuk `retainedStop` jika ada) tanpa mencatat jalur lokal, isi file, atau
observasi worker.

`reviewGatewayPreparation` dan `retryPublishedApplications` (keduanya khusus admin)
mengoordinasikan pemulihan yang ditinjau setelah unggahan gateway langsung ditolak.
`reviewGatewayPreparation` memverifikasi kedua pohon aplikasi yang terpasang,
selector langsung, generasi yang melayani, dan bukti penolakan di bawah lease host,
lalu mengembalikan `{ gatewayReview }`. Meneruskan `gatewayReview` ke
`retryPublishedApplications` melakukan satu kali percobaan ulang khusus statis tanpa
menginstal ulang aplikasi, mengubah selector, atau memuat ulang gateway.

`updateProject({ name, path })` mengubah lokasi terdaftar sambil mempertahankan
nama proyek, riwayat pendaftaran, pengaturan stack yang diaktifkan, dan namespace
ruang kerja. Basename direktori bukanlah permintaan penggantian nama. Hentikan
stack yang sedang berjalan/mulai berjalan sebelum memindahkan proyek ke direktori
rilis lain. Konfigurasi dimuat ulang dari jalur baru pada permulaan berikutnya.
Jalur yang ditolak tidak mengubah pendaftaran. Gunakan direktori rilis yang tidak
dapat diubah untuk pembaruan; symlink `current` yang dapat diubah dapat menyebabkan
definisi proses dan identitas paket yang terpasang tidak selaras.

Peran: semua operasi baca (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) memerlukan
peran `viewer`; `startStack`, `stopStack`, dan `resumeInstalledStack` memerlukan `operator`; CRUD proyek
(`addProject`, `updateProject`, `removeProject`) dan CRUD stack
(`createStack`, `deleteStack`) memerlukan `admin`. Mutasi target (`saveTopologyDraft`,
`planTopology`, `applyTopologyPlan`) juga memerlukan `admin`. Operasi tersebut menyimpan intensi target,
bukan konfigurasi deployment yang dapat dieksekusi. Lihat [kontrak ruang kerja](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` dan
`stopStack({ project, stack, review?, keepInfrastructure? })` berbagi mode boolean ketat
yang sama. Jika dihilangkan atau bernilai `false`, kontainer stack dihapus setelah
aplikasi berhenti; jika `true`, kontainer dan kepemilikannya dipertahankan. String,
angka, dan `null` tidak valid. Mode ini merupakan bagian dari digest tinjauan,
rencana node, dan izin klaster yang ditandatangani; mengubahnya akan membatalkan
tinjauan. Tanda terima retensi yang dikonfirmasi mencatat `keepInfrastructure: true`,
`keptContainers`, dan daftar `removedContainers` yang kosong.
`stopOperation.keepInfrastructure` publik membawa mode yang dipilih di seluruh muat
ulang halaman dan backend. Retensi mempertahankan pemilihan rilis tetapi menonaktifkan
startup aplikasi otomatis, sama seperti penghentian penuh. Hal ini tidak menambahkan
jalur eksekusi khusus administrator atau memberi viewer izin untuk melakukan mutasi.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD secret terenkripsi.

| Metode | Efek |
| ------ | ---- |
| `get({key})` | Mendekripsi dan membaca satu secret |
| `set({key, value})` | Mengenkripsi dan menyimpan |
| `delete({key})` | Menghapus |
| `list()` | Mendaftar kunci (nilai disembunyikan) |
| `generate({key, bytes?, encoding?})` | Membuat dan menyimpan secret acak tanpa mengembalikan plaintext-nya |
| `copy({from, to})` | Menyalin secret antar-kunci brankas tanpa mengekspos plaintext-nya |

Selalu dibatasi oleh peran `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Sinkronisasi status lintas-daemon (layanan-ke-layanan, digunakan dalam
mode klaster).

| Metode | Efek |
| ------ | ---- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Menarik data sinkronisasi yang tertunda |
| `issueAlertDrill()` | Mengantrekan insiden uji bertanda pada worker untuk controller terautentikasi |
| `inspectAlertDrill(ticket)` | Membaca bukti worker untuk tiket asli. Kedua metode drill memerlukan `service_role`. |
| `ackDrained({ids, receipt?})` | Mengakui data yang telah diambil secara tahan lama oleh pemanggil |
| `getSyncStatus()` | Status sinkronisasi saat ini |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Membaca halaman terbatas dari metrik historis yang dipertahankan; identitas admin atau layanan |
| `acknowledgeReconciliation({proofs})` | Menyelesaikan bukti yang dipertahankan terhadap bukti basis data yang terikat payload (hanya identitas layanan) |

`drainBuffer` dan `readUnverifiedMetrics` menerima administrator dan mesin terautentikasi. Hanya `service_role` yang dapat mengakui batch yang telah dikuras atau menyelesaikan bukti historis. Administrator memeriksa dan memperbaiki catatan melalui `OmnitronNodes.reconcileNodeMetrics` di controller. Pemeriksaan adalah perilaku default. Teruskan `restore: true` untuk perbaikan. Controller mengikat setiap batch ke koneksi node terautentikasinya. Semua peran baca Console dan mesin terautentikasi dapat memanggil `getSyncStatus`.

Replikasi produksi menggunakan koneksi mesh terautentikasi milik master untuk menarik
batch `drainBuffer` dari setiap slave. Master menelan batch sebelum memanggil
`ackDrained`; entri yang tertunda tetap tersedia untuk dicoba ulang hingga diakui.
Entri yang ditolak tetap tertunda. Entri yang dibuang secara permanen dicatat sebagai
galat dan diakui secara eksplisit.

Periksa entri yang tertunda, pengakuan terakhir, keterjangkauan node, dan log mesh
saat mendiagnosis replikasi. Pembacaan yang tidak tersedia berarti tidak diketahui,
bukan backlog kosong.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Inventaris host.

| Metode | Efek |
| ------ | ---- |
| `getSnapshot({ fresh?, section? }?)` | CPU host, memori, mount, antarmuka eksternal, kontainer, dan daemon yang berjalan. Pembacaan baru menunggu satu pengumpulan bersama ketika snapshot cache telah menua; teruskan `{ fresh: true, section: 'disks' }` untuk `DiskSnapshot` yang ringan. |

Aplikasi web menggunakan ini untuk kartu info host.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Metode | Peran | Efek |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Statistik relay untuk pembaca yang berwenang dan rekan mesin pada master |
| `previewReset({ scope })` | `admin` | Pratinjau ukuran tabel yang terdampak (`TelemetryResetPreview`) dan terbitkan UUID peninjauan sekali pakai yang berlaku selama 2 menit |
| `resetHistory({ scope, review })` | `admin` | Verifikasi peninjauan yang terikat, kosongkan (*truncate*) tabel yang dipilih, dan commit tanda terima audit `telemetry.reset` dalam satu transaksi (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Cari `TelemetryResetResult` yang telah di-commit (atau `null`) setelah balasan konfirmasi yang hilang |

Worker menggunakan protokol `OmnitronSync` yang terautentikasi untuk replikasi log dan
metrik; controller mengonfirmasi data yang telah di-commit (lihat
[bukti replikasi](./cluster.md)).

Operasi reset memerlukan controller PostgreSQL dengan penyimpanan audit yang diaktifkan
(worker/slave dan daemon khusus SQLite akan menolaknya). Setiap peninjauan terikat pada
`userId`, `sessionId`, `scope` (`'metrics' | 'logs' | 'both'`), dan identitas
database/tabel (`oid` dan `pg_relation_filenode`) milik pemanggil, kedaluwarsa setelah 120
detik, dan dikonsumsi sebelum eksekusi database dimulai.

DTO bersama dan type guard runtime diekspor dari
`@omnitron-dev/omnitron/dto/services`: `ITelemetryResetService`,
`TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`,
`TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`,
`isTelemetryReview`, `isTelemetryResetPreview`, dan `isTelemetryResetResult`.
Lihat [`omnitron telemetry reset`](./cli.md#telemetry-reset) dan
[Mereset riwayat telemetri](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Controller, worker, dan daemon mandiri melaporkan partisipasi mereka. Controller yang terdaftar juga melaporkan lease PostgreSQL miliknya.

| Metode | Efek |
| --- | --- |
| `getClusterState()` | Otoritas, alasan, epoch persisten, kesegaran lease, leader yang teramati, dan jumlah rekan |
| `stepDown()` | Turunkan status secara lokal dan lepaskan epoch controller ini |
| `isLeader()` | Apakah node ini memegang lease segar yang terkonfirmasi |

Semua pembacaan memerlukan viewer/operator/admin atau identitas layanan control plane.
Step-down memerlukan administrator. Metode pemungutan suara dan heartbeat anonim sebelumnya
telah dihapus. Pengamatan lease bukan merupakan pagar pembatas (*fence*) untuk efek
jarak jauh; lihat [koordinasi klaster](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Ingesti + kueri trace terdistribusi.

| Metode | Efek |
| ------ | ------ |
| `ingestSpan(span)` | Kirim satu span |
| `ingestBatch({spans})` | Kirim banyak |
| `getTrace({traceId})` | Satu trace |
| `queryTraces(filter)` | Filter menurut layanan / operasi / durasi / tag / rentang waktu |
| `getServiceMap()` | Topologi panggilan layanan turunan |

## Ringkasan peran autentikasi {#auth-role-recap}

| Peran       | Anggota                            | Kemampuan umum |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Inspeksi hanya-baca |
| `operator`  | `operator`, `admin`                | Siklus hidup + penskalaan |
| `admin`     | hanya `admin`                      | Eksekusi arbitrer, otomasi, SSH, shutdown, secret, perubahan peran |
| anonim      | siapa saja dengan akses soket      | `ping` dan endpoint masuk/sesi publik |

Metode pada layanan yang sama dapat memiliki peran yang berbeda:
- `OmnitronAuth.signIn` bersifat anonim;
  `OmnitronAuth.getActiveSessions` memerlukan pemanggil terautentikasi mana pun
  (`@Public({ auth: true })`), beroperasi pada identitas pemanggil sendiri
  — tidak dibatasi untuk admin.
- `OmnitronProject.listProjects` adalah viewer;
  `OmnitronProject.startStack` adalah operator; `OmnitronProject.deleteStack`
  adalah admin.

## Mengkueri layanan dari kode Anda {#querying-a-service-from-your-code}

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

Kode yang sama bekerja pada daemon jarak jauh dengan mengganti URL
(`tcp://server:9700`). `@omnitron-dev/omnitron/dto/services` juga mengekspor helper
control plane bersama termasuk `isLostRpcAcknowledgement` (membedakan
kehilangan transport yang ambigu dari penolakan RPC yang terkonfirmasi), `LONG_REQUEST_TIMEOUT`,
`FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`,
`defaultProjectStarterNeeds`, `isProjectStarterNeeds`, dan
`projectStarterOptions`.

### Deklarasi bootstrap khusus permintaan — `defineRequestOnly` {#define-request-only}

Ketika artefak bootstrap tersegel harus menerima permintaan pada offset port yang digeser
sambil menunda tugas latar belakang yang menimbulkan efek samping hingga verifikasi eksplisit,
ekspor definisinya dengan `defineRequestOnly(input, spec)` dari
`@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Ini
menyaring modul khusus latar belakang tanpa port listener atau topologi yang diekspos,
menerapkan `spec.portOffset`, dan menyegel hook siklus hidup sehingga pembaca metadata dan
pemilik proses biasa tidak dapat menjalankan worker yang ditunda secara tidak sengaja.

## Anti-pola {#anti-patterns}

- **Memanggil metode mutasi melalui bidang TCP publik tanpa
  RBAC.** Metode tingkat operator mengubah status aplikasi — hanya ekspos
  di balik autentikasi yang tepat.
- **Panggilan berdurasi lama pada RPC.** Beberapa metode (deploy, pemulihan
  cadangan) dapat berjalan selama beberapa menit — pilih pola fire-and-forget
  (mulai proses; lakukan polling status) alih-alih RPC yang ditahan lama.
- **Mengirim telemetri tidak terautentikasi ke daemon.** Worker terkelola menyimpan entri replikasi di outbox mereka. Pantau pengiriman melalui node terdaftar dan tanda terima persistensinya.
- **Memperlakukan `OmnitronSync` sebagai API publik.** Ini adalah jalur internal
  antar-daemon. Bentuknya dapat berubah di antara rilis tanpa
  pemberitahuan.

## Layanan rilis dan audit {#release-and-audit-services}

`OmnitronRelease` menyediakan `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode`, dan
`deployments`. Operator dapat menggunakan `previewTests` untuk memeriksa pilihan pengujian pada
revisi proyek yang diminta sebelum memulai build; baik `projectCommit` maupun
`testBase` menerima Git OID SHA-1 40 karakter atau SHA-256 64 karakter huruf kecil lengkap
dan harus menggunakan format objek yang sama. `prune` (khusus admin) menerima
cakupan `project` opsional, melindungi pilihan stack aktif (`selectedRelease`,
`launchConfirmation`, `deploymentOperation.release`/`rollbackRelease`, dan bukti worker atau
konsumen) bersama riwayat audit, menolak `apply: true` lawas, dan memerlukan
digest `review` hex 64 karakter yang dikembalikan oleh pratinjaunya sebelum menghapus artefak.
Di penyimpanan rilis privat default controller (ketika `OMNITRON_RELEASES_DIR` tidak
disetel dan tidak ada build yang aktif atau dalam antrean), deployment aplikasi yang terkonfirmasi juga
secara otomatis memensiunkan arsip aplikasi usang yang tidak direferensikan sambil mempertahankan
target rollback, jalur gateway `statics/`, identitas manifes, dan log persiapan
(mencatat entri audit `release.retention.archived` atau `release.retention.deferred`).
Eksekusi build dan status artefak terpisah dari riwayat deployment.
Lihat [Rilis dan verifikasi](./releases.md) untuk alur kerjanya.

`OmnitronAudit` mengekspos `available` dan `list`, keduanya dibatasi untuk administrator.
Periksa ketersediaan sebelum menafsirkan hasil kosong sebagai bukti bahwa tidak ada
operasi yang terjadi. Jejak audit mencatat siapa yang meminta perubahan control plane
beserta hasilnya.

## Administrasi Console dan SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Lihat [Akses Console](./access.md) untuk transaksi, audit, dan pencabutan.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Lihat [Ruang kerja SSH](./terminal.md) untuk kepemilikan, verifikasi host, dan I/O biner terbatas. Kedua layanan terdaftar pada master; keduanya bukan API manajemen pengguna aplikasi.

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
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 2 | identitas layanan mesh terautentikasi |

`OmnitronFiles` adalah API administrator khusus master: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Setiap panggilan memvalidasi ulang otoritas manusia; mutasi dan pembacaan konten memerlukan maksud audit.

`OmnitronFileNode` berjalan di setiap node dan mengekspos `invoke` (protokol file bertipe v1 untuk akses OS, staging privat, dan tanda terima penulisan persisten) serta `confirmArchiveRetirement` (pemberitahuan penerima khusus slave yang memverifikasi arsip transfer yang dipensiunkan setelah promosi rilis terkonfirmasi) secara eksklusif untuk rekan layanan control plane yang terautentikasi (`service_role`). Ini bukan proxy RPC browser atau aplikasi. Lihat [Ruang kerja file](./files.md).


Operasi stop, resume, perutean, dan serah terima penerima di `OmnitronProject` hanya menerima kredensial mesin yang terautentikasi.
`stopStack` dan `resumeInstalledStack` mengoordinasikannya atas nama operator.
Node memverifikasi kepemilikan dan admisi sebelum menerapkan efek. Tanda terima
persistennya tersedia bagi controller setelah gangguan transport.

`OmnitronProject` juga mengoordinasikan migrasi PostgreSQL aditif yang ditinjau
melalui enam metode (`planPreservedMigration`, `preservedMigrationEnrollment`,
`reviewPreservedMigration`, `applyPreservedMigration`,
`preservedMigrationStatus`, `receivePreservedMigration`), mendelegasikan pemagaran penulis
dan persistensi hasil yang tahan lama ke layanan soket Unix lokal independen
milik penerima `OmnitronPreservedDataOwner` (`serveMigrationDataOwner`
dari `@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` juga
mengekspos `markNotificationsRead` (dan `inboxFor` pada `notifications`) bersama
`OmnitronAlerts.markNotificationsRead` untuk menyinkronkan tanda terima baca
kotak masuk privat melalui Netron (`daemon.inbox_changed`). Mutasi kontainer pada
`OmnitronInfra` menerima `ManagedContainerTarget` (`expectedContainerId`) sehingga
tindakan yang usang tidak dapat bertindak pada kontainer yang dibuat ulang. Lihat
[Migrasi PostgreSQL aditif yang ditinjau](./migrations.md#reviewed-additive-postgres-migrations).

## Lihat juga {#see-also}

- [Daemon](./daemon.md) — layanan `OmnitronDaemon` + model autentikasi
- [Arsitektur](./architecture.md) — tempat layanan-layanan ini berada
- [CLI](./cli.md) — sebagian besar perintah dipetakan langsung ke satu metode di sini
- [Console](./console.md) — aplikasi web menggunakan layanan yang sama

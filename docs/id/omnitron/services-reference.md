---
sidebar_position: 6
id: "id/omnitron/services-reference"
slug: "/id/docs/omnitron/services-reference"
title: "Referensi layanan"
description: "Setiap layanan RPC yang diekspos oleh daemon — nama, metode, dan peran."
locale: "id"
canonicalId: "omnitron/services-reference"
canonicalSha256: "96e25077d64ae1e5"
---

# Referensi layanan {#services-reference}

Cari ID layanan dan jumlah metode publik untuk [sumber terindeks](../reference/api-index.mdx) di bawah ini. Peran, pembatasan transport, dan modul yang diaktifkan menentukan panggilan apa saja yang dapat dilakukan oleh klien. Administrator lokal dan peer terdaftar menggunakan layanan yang berbeda untuk meninjau transfer flow. [Autentikasi daemon](./daemon.md#auth-flow)

Periksa ulang halaman ini dari root repositori situs web, dengan mengganti jalur sampel
menggunakan checkout sumber Omni yang Anda peroleh secara terpisah:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Pemeriksaan ini membaca setiap kelas layanan dan metode `@Public` miliknya dari daemon serta layanan kesehatan Titan yang diimpor, lalu membandingkannya dengan tabel. Lihat
[instruksi checkout sumber](../community/contributing.md#work-on-the-documentation).

## Indeks cepat {#quick-index}

| Berkas | ID layanan (Netron) | Metode | Gerbang peran (umum) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | pembacaan control-plane (status); admin Unix lokal (alamat kontrol dan publikasi Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (izin efektif) + admin (akun) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + sesi manusia aktif / CLI lokal tepercaya |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (baca + tanda terima baca sendiri) + operator (mutasi) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | campuran (5 allowAnonymous; 2 terautentikasi) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (baca) + admin (mutasi) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (riwayat) + operator (deploy/rollback) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (subscribe, unsubscribe, stats) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Pembacaan viewer, inventaris & penahanan penempatan operator (`drainNode`/`resumeNode`), rilis offline admin |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Operator mempratinjau grafik dan mengirimkan proposal room. Administrator mengelola aktivasi, pengiriman, dan tanda terima baca. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Administrator menyiapkan, mengundang, mencabut, mengirim, dan memeriksa tanda terima controller penerima. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Identitas layanan terdaftar dan admisi transfer untuk probe dan tanda terima peer. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 27 | Inventaris viewer & observasi penyimpanan, kontrol kontainer operator, admisi penyimpanan control-plane, tindakan host dan gateway terbatas |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer untuk kueri log dan statistik, `service_role` untuk `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 56 | Inventaris viewer, operasi bundel operator, perbaikan admin, latihan, transisi sistem, dan pembaruan pasangan user-manager Linux |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Setiap operasi memeriksa identitas terdaftar, tanda tangan, atau bukti khusus seremoni. [Pemulihan pemilik](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + sesi manusia aktif / CLI lokal tepercaya |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Pembacaan viewer dan tinjauan penghentian; siklus hidup operator, tinjauan mulai, dan pemeriksaan rilis; administrator mengelola pendaftaran, tinjauan host/migrasi/penempatan, muat ulang gateway lokal, migrasi rilis yang disiapkan, migrasi PostgreSQL aditif yang ditinjau, dan protokol penerima kredensial mesin |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Inventaris viewer, pratinjau pengujian operator, log, build dan atestasi, pemangkasan dan penimpaan admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Administrator instans melalui soket Unix lokal privat. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Tindakan room operator, alat berlingkup giliran, dan adaptor yang terhubung secara lokal. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Pembacaan control-plane, perbaikan terbatas, dan operasi latihan khusus mesin |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (baca); operator/admin (ingesti) |

Partisipasi kluster diekspos pada controller, worker, dan daemon mandiri:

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
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | `live` dan `ready` publik, 5 metode mendetail memerlukan akses baca control-plane |

`OmnitronMetrics` memerlukan otorisasi untuk setiap metode. Gunakan `omnitron doctor` untuk memeriksa metode diagnostik mana yang diekspos oleh daemon tertentu ke koneksi yang tidak terautentikasi. Perintah ini melaporkan paparan yang teramati sebagai `auth.anonymous-surface`.

## Konvensi penamaan {#naming-convention}

Sebagian besar ID layanan menggunakan bentuk PascalCase `Omnitron<Subsystem>` tanpa
akhiran versi. `Health@1.0.0` adalah pengecualian, dan tidak akan
diganti namanya: ID tersebut adalah bentuk berversi milik Netron sendiri, yang dideklarasikan oleh
`@omnitron-dev/titan-health` untuk setiap aplikasi yang mengimpor
modul tersebut, sehingga bukan milik omnitron untuk diubah. Kuerilah dengan menyertakan akhiran
tersebut.

## Apa yang dicantumkan `availableServices` {#what-availableservices-lists}

Ketika `query_interface` gagal, daemon mencatat ID yang dimilikinya.
Daftar tersebut adalah **superset** dari halaman ini: aplikasi terkelola mendaftarkan
layanannya sendiri ke dalam registri Netron yang sama. Sebuah aplikasi dapat
mendaftarkan `TransformWorker` bersama layanan milik daemon sendiri.
Keberadaan nama dalam daftar itu bukanlah bukti bahwa ia adalah layanan daemon, dan ketidakhadirannya
dari halaman ini bukanlah bukti adanya celah.

Kueri layanan melalui mekanisme antarmuka standar Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI dan aplikasi web melakukan hal yang persis sama di balik layar. Antarmuka klien bertipe
untuk layanan daemon diterbitkan dari
`@omnitron-dev/omnitron/dto/services` (termasuk `IDaemonService`,
`IProjectRpcService`, `IOmnitronAuthService`, `IOmnitronLogsService`,
`IOmnitronInfraService`, `IOmnitronDeployService`, `IOmnitronNodesService`,
`IOmnitronReleaseService`, `IOmnitronPipelinesService`, `IOmnitronAlertsService`,
`IOmnitronFleetService`, `IOmnitronMetricsService`, `IOmnitronFlowsService`,
`IOmnitronStudioService`, `IOmnitronFilesService`, `ITelemetryResetService`,
dan lainnya); layanan IPC internal privat daemon/guardian pada soket
Unix lokal khusus (`OmnitronBackendControl`, `OmnitronExecution`, `OmnitronSupervisor`,
`OmnitronPreservedDataOwner`) tidak diekspos pada bus daemon publik.

## Ringkasan per layanan {#per-service-summary}

Setiap subbagian mencantumkan metode yang dapat Anda panggil secara langsung. Untuk tipe parameter dan nilai kembali yang lengkap, lihat `src/services/<name>.rpc-service.ts` serta tipe `src/shared/dto/` yang diimpornya.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Aturan peringatan + pengiriman untuk ambang batas yang ditentukan operator (metrik melebihi nilai, aplikasi mengalami crash N kali, dll.).

| Metode | Efek |
| ------ | ------ |
| `getRules()` | Semua aturan peringatan |
| `createRule(...)` | Menentukan aturan baru |
| `updateRule({id, expectedRevision?, ...})` | Memperbarui sebagian aturan (`expectedRevision` opsional mencegah penyuntingan bersamaan) |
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
| `getActiveSessions()` | Menampilkan daftar sesi aktif milik pemanggil sendiri |
| `changePassword({oldPassword, newPassword})` | Pengubahan kata sandi mandiri |

`signIn`, `validateToken`, `validateSession`, `refreshSession`, dan
`signOut` semuanya bersifat `allowAnonymous` (id sesi / token merupakan
kredensialnya). `getActiveSessions` dan `changePassword` bersifat
`@Public({ auth: true })` — pemanggil terautentikasi mana pun dapat menggunakannya untuk
beroperasi pada identitasnya sendiri (tidak dibatasi hanya untuk admin).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Pencadangan basis data, pemulihan, penjadwalan.

| Metode | Efek |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Pencadangan satu kali untuk satu basis data |
| `createArtifactBackup({project, stack, kind, bucket?})` | Mengambil `storage-objects` (bucket eksplisit) atau `tor-keys` milik satu stack |
| `createAllBackups(...)` | Mencadangkan setiap basis data yang terdaftar |
| `createFullBackup(...)` | Pencadangan penuh termasuk state non-basis data |
| `listBackups({database?})` | Menampilkan daftar cadangan yang tersedia |
| `restoreBackup({backupId, operationId?})` | Memulihkan dari sebuah cadangan |
| `deleteBackup({backupId})` | Menghapus berkas cadangan |
| `setSchedule({database, cron})` | Mengonfigurasi pencadangan berulang |
| `getSchedule({database})` | Membaca jadwal saat ini |
| `listSchedules()` | Setiap jadwal yang telah dikonfigurasi |
| `getBackupStatus()` | Anggaran transfer basis data efektif, hasil jadwal, eksekusi berikutnya, dan cakupan stack |
| `removeSchedule({database})` | Menghapus jadwal |
| `listOperations()` | Tanda terima pencadangan dan pemulihan yang tertunda, termasuk cadangan tidak dikenal yang telah ditinjau |
| `getOperation({id})` | Membaca tanda terima operasi yang tersimpan, atau `null` jika tidak ada |
| `cancelOperation({id, revision})` | Meminta pembatalan revisi operasi yang ditinjau secara persis |
| `reconcileOperation({id, revision})` | Memeriksa bukti eksekusi yang tersimpan setelah kepemilikan backend hilang; tidak pernah memutar ulang efeknya |
| `acknowledgeUnknownBackup({id, revision, reason})` | Mencatat keputusan administrator untuk mengizinkan pencadangan baru sambil mempertahankan hasil tidak dikenal dan pembatasan pemulihan; tersedia mulai 0.4.13 |

Digerakkan oleh perintah `omnitron backup`. Operasi baca (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) memerlukan izin
`viewer`; setiap mutasi memerlukan `admin`.

ID operasi mengidentifikasi satu percobaan;
menggunakannya kembali tidak akan mengeksekusi pencadangan atau pemulihan lagi. Baca tanda terima terbaru
sebelum pembatalan atau rekonsiliasi: revisi yang telah berubah akan ditolak. Pembatalan
dapat mengembalikan `cancelling` atau `unknown` selama penyelesaian belum terkonfirmasi, dan tidak
membatalkan penulisan basis data yang sudah diterapkan oleh pemulihan. Rekonsiliasi mengamati
sumber daya eksekusi yang tercatat; rekonsiliasi tidak dapat menyimpulkan keberhasilan dari proses yang tidak ada atau
memutar ulang operasi yang belum terkonfirmasi. Peninjauan administratif mencatat aktor terautentikasi
dan revisi persisnya; peninjauan tersebut tidak mensertifikasi arsip atau menghentikan eksekutor. Lihat
[peninjauan cadangan tidak dikenal](./cli.md#backup-unknown-review) untuk admisi daring/luring
dan persyaratan runtime yang kompatibel.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Akses kompatibilitas ke catatan operasi per aplikasi lawas.

| Metode | Efek |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Menolak: gunakan alur kerja deployment rilis/stack |
| `rollback({app, deployedBy?})` | Menolak sebelum mutasi apa pun terjadi; pilih rilis sebelumnya melalui alur kerja stack |
| `getHistory({app?, limit?})` | Catatan operasi lawas yang dipertahankan; label bukan merupakan bukti artefak |
| `listDeployableApps()` | Daftar kosong: tidak ada eksekutor artefak per aplikasi yang terpasang |

Label strategi historis dipertahankan sebagai permintaan yang tercatat, bukan bukti dari peluncuran yang telah diimplementasikan.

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
| `subscribe({channels, ...})` | Mendaftarkan pelanggan; mengembalikan `subscriberId` |
| `unsubscribe()` | Menghapus langganan yang dimiliki oleh koneksi pemanggil |
| `getStats()` | Jumlah pelanggan |

Ketiga metode mengizinkan viewer. Publikasi bersifat internal terhadap daemon.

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

Operasi fleet lintas node: mendaftarkan node, mengosongkan (drain), menetapkan peran.

| Metode | Efek |
| ------ | ------ |
| `listNodes()` | Semua node yang terdaftar |
| `getNode({nodeId})` | Memeriksa satu node |
| `getSummary()` | Kesehatan / jumlah agregat |
| `registerNode(registration)` | Menambahkan node ke fleet |
| `removeNode({nodeId})` | Menghapus |
| `setRole({nodeId, role})` | Mempromosikan / menurunkan peran node |
| `drainNode({nodeId})` | Menempatkan penahanan penempatan endpoint (`{ success, drainRevision }`); proses yang sedang berjalan tetap hidup |
| `resumeNode({nodeId, drainRevision})` | Menghapus penahanan penempatan saat node memiliki heartbeat terbaru (`<= 30s`) dan `drainRevision` yang cocok (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Menghapus penahanan penempatan pada node luring dan menandainya sebagai luring (`admin`) |

Operasi baca (`listNodes`, `getNode`, `getSummary`) memerlukan izin `viewer`;
pembaruan inventaris dan penahanan penempatan (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`)
memerlukan `operator`; `releaseOfflineNode` memerlukan `admin`. Scheduler mencatat keaktifan lokal terhadap pendaftarannya sendiri.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Pemeriksaan kesehatan aktif — menjalankan pemeriksaan HTTP / TCP / DB sesuai permintaan.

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
| `getState()` | State infrastruktur lengkap (kontainer, env, jaringan) |
| `listContainers({owner?}?)` | Semua kontainer terkelola (filter `owner` opsional) |
| `getConnectionInfo({service, project?, stack?})` | Host / port / kredensial yang terselesaikan untuk layanan logis |
| `getContainerLogs({container, expectedContainerId?, tail?})` | Mengambil baris log terbaru dari satu kontainer |
| `startContainer({container, expectedContainerId?})` | Memulai kontainer terkelola (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?, timeout?})` | Menghentikan kontainer terkelola (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Menghapus kontainer terkelola (`ManagedContainerTarget`) |
| `reviewStack` | Memeriksa infrastruktur stack yang ada untuk pelestarian tanpa merekonsiliasinya |
| `provisionStack` / `inspectHostServices` | Merekonsiliasi atau memeriksa infrastruktur pada host yang mengeksekusi |
| `observeHostStartup` | Melakukan polling unit host terpilih tanpa membaca baris perintah, log, atau kredensial |
| `selectGatewayModule` | Memverifikasi dan memilih modul Lua yang telah ditinjau pada gateway yang dipertahankan di bawah penghentian penerima |
| `configureHostIngress` / `getHostIngress` | Mengonfigurasi kepemilikan ingress atau membaca state yang dikonfigurasi/diamati |
| `checkHostIngress` / `validateHostIngress` | Memeriksa perubahan yang diusulkan dan memvalidasi input publikasi |
| `applyHostIngress` / `removeHostIngress` | Memublikasikan atau menghapus ingress milik suatu pemilik dengan pemeriksaan generasi |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Memulihkan pemilik atau membatalkan pengambilalihan menggunakan generasi yang diharapkan |
| `recoverHostIngress` | Memulihkan publikasi ingress yang terganggu |
| `observeStorage` / `storageActivity` | Membaca margin penyimpanan lokal, batas mount (`readyDecline?`), serta reservasi batch penyimpanan yang aktif/dijeda (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `reserveStorage` / `submitStorage` / `settleStorage` | Memeriksa, memesan, mengirimkan, dan menyelesaikan tiket batch penyimpanan pengontrol yang dibatasi (`CONTROL_PLANE_ROLES`); mendukung `observedSettlement: true`, pengikatan `jobVersion` / `withdrawalDigest` (`outstandingVersionDigest`, `outstandingTopology`, `declined`, `recovered`), `settleStorage({ ticket, outcome, snapshot?, recovery? })` baru pasca-penulisan, serta penarikan yang belum diklaim melalui `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, ticket? })` |

Viewer dapat membaca inventaris dan log. Memulai, menghentikan, dan menghapus kontainer
memerlukan operator atau administrator. Detail koneksi, provisi, inspeksi
host, dan pemilihan gateway mengizinkan operator, administrator, serta mesin
terautentikasi. Konfigurasi ingress, rollback pengambilalihan, dan pemulihan memerlukan `admin`
atau `service_role`. Kredensial layanan hanya memberikan akses ke metode yang mengizinkannya.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Integrasi Kubernetes.

| Metode | Efek |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Daftar pod |
| `getPod({name, namespace?})` | Satu pod |
| `deletePod({name, namespace?})` | Hapus pod |
| `getPodLogs({name, namespace?, tail?})` | Ambil tail log |
| `listDeployments({namespace?})` | Daftar deployment |
| `scaleDeployment({name, replicas, namespace?})` | Ubah skala |
| `restartDeployment({name, namespace?})` | Restart bergulir |
| `listServices({namespace?})` | Daftar service |
| `execInPod({pod, command, namespace?})` | Jalankan perintah di pod |

Digerakkan oleh `omnitron k8s ...`. Setiap metode memerlukan `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Kueri + streaming log.

| Metode | Efek |
| ------ | ------ |
| `queryLogs({app?, appPrefixes?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filter log |
| `getLogStats()` | Statistik ukuran log + rotasi per aplikasi |
| `getIngestionStats()` | Total yang masuk / dibuang dan kedalaman buffer |
| `streamLogs({app?, appPrefixes?, nodeId?, labels?, level?, search?, tail?, since?})` | `tail` entri terakhir, terlama lebih dulu (default 100) |
| `readLocalLaunchLogs({handles, ...})` | Ambil halaman baris basis data `logs` lokal penerima (`nodeId IS NULL`) untuk handle terkonfirmasi dan jendela peluncuran (`service_role`) |

`omnitron logs` memanggil `queryLogs` atau `streamLogs`. Perhatikan bahwa
filter teks penuh adalah `search`, bukan `grep`, dan `streamLogs` bersifat
polling — ia mengembalikan satu halaman yang berakhir pada saat ini, tidak
menahan langganan tetap terbuka.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Gunakan `OmnitronNodes` untuk memeriksa mesin terdaftar, menginspeksi riwayat kesehatannya, atau mengelola perangkat lunaknya. Lihat [Pengiriman dan pemulihan Linux](./cluster.md#linux-system-delivery) untuk urutan operasinya.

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
| Pengiriman dan aktivasi sistem | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `completeSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `sealSystemPreparation`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`/`observe-external`) |
| Pembaruan pasangan user-manager (admin) | `inspectUserEnrollment`, `prepareUserPair`, `placeUserOperator`, `importUserPair`, `transitionUserPair` |
| Pembaruan versi | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Peluncuran backend terkelola | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` (mengekspos `preflightSelectionRevision` pada `KernelRolloutTarget`) |

Mencakup mekanisme bilah uptime yang digunakan aplikasi web untuk menggambar
bilah ketersediaan hijau/kuning/merah.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Otomasi Xec dan shell, digunakan bersama oleh Console, CLI, dan MCP lokal. Mulai Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun`, dan ID eksekusi stabil yang dibuat pemanggil berbagi satu kontrak eksekusi tahan lama. Semua metode memerlukan `admin`; sesi manusia divalidasi ulang di batas layanan. Mutasi harus mencatat niat audit sebelum berlaku.

| Metode | Efek |
| ------ | ------ |
| `createPipeline(definition)` | Mendefinisikan pipeline |
| `updatePipeline({id, definition, expectedRevision})` | Mengganti definisi yang telah ditinjau secara kondisional, mempertahankan ID dan riwayat eksekusinya |
| `getPipeline({id, workspace?})` | Membaca satu pipeline, revisinya, dan kemampuan pembaruan kondisional |
| `listPipelines(query?)` | Menampilkan daftar definisi terdaftar (kueri paginasi/filter opsional) |
| `listWorkspace({project, stack?, limit?})` | Mengembalikan definisi dan ringkasan eksekusi historis untuk workspace yang dipilih. Definisi menggunakan targetnya saat ini dan eksekusi menggunakan target yang tercatat saat penerimaan. |
| `deletePipeline({id})` | Menghapus pipeline |
| `prepareRun({runId, id, expectedRevision, params?})` | Menyimpan permintaan stabil secara persisten tanpa mengeksekusinya |
| `startRun({runId, expectedDigest, params?})` | Mengklaim permintaan yang telah ditinjau satu kali, atau memulihkan tanda terima yang sudah ada |
| `resumeRun({runId, expectedDigest, params?})` | Melanjutkan checkpoint yang telah ditinjau, mempertahankan pekerjaan yang selesai dan memblokir efek yang tidak pasti |
| `reconcileRun({runId})` | Menginspeksi tanda terima peluncuran jarak jauh tanpa pengiriman, mempertahankan konvergensi target atau hasil yang tidak diketahui |
| `executePipeline({runId, id, expectedRevision, params?})` | Menyiapkan dan memulai melalui kontrak ID eksekusi stabil yang sama |
| `cancelRun({runId})` | Meminta pembatalan dan menunggu eksekusi yang dimiliki selesai |
| `getRunStatus({runId})` | Satu eksekusi dengan output per-langkah terbatas dan diagnostik |
| `listRuns({pipelineId?, limit?})` | Ringkasan riwayat terbatas; tidak menyertakan output langkah dan parameter |
| `inspectPhysicalRestore({project, stack, ...})` | Menginspeksi latihan pemulihan fisik PostgreSQL dan bukti yang tercatat |

Lihat [Otomasi Xec](./automation.md) untuk batas eksekusi, peninjauan revisi, pembatalan, dan pemulihan kegagalan. Langkah `kind: "release"` membawa `PipelineReleaseTarget`: proyek terdaftar, stack, aplikasi, identitas artefak produser, dan entri terkompilasi relatif terhadap paket. Pemilik residen terverifikasi menyediakan file eksekusinya. Catatan `PipelineReleaseExecution` per-percobaan memisahkan bukti instalasi dan pemilik yang diamati dari definisi tersimpan. Lihat [langkah rilis tersemat](./automation.md#execute-a-pinned-release). Proses anak bukanlah sandbox untuk kode agen yang tidak tepercaya.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` hanya untuk admin: metode ini mengambil deklarasi bootstrap dalam child process yang dibatasi dan menyimpan snapshot terakhir yang berhasil. Metode ini mengembalikan `refreshed` dan `failures` per aplikasi, serta mempertahankan metadata sebelumnya jika gagal. `getTopology` dan `getTopologyWorkspace` untuk viewer melaporkan sumber deklarasi, waktu pengambilan, dan peringatan cakupan tanpa mengimpor kode bootstrap. Lihat [cakupan deklarasi](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` adalah operasi viewer eksplisit. Operasi ini membandingkan hash arsip dan jumlah byte yang tersimpan dengan katalog rilis, melaporkan entry point terinstal yang dimodifikasi serta metadata build framework, dan tidak pernah membuat tanda terima peluncuran. Padanannya pada node, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, menerima kunci inventaris pemilik kanonis dan mengizinkan pembaca manusia serta identitas layanan klaster yang terautentikasi. Keduanya bersifat hanya-baca, dibatasi, dan tidak disertakan dalam polling status. Lihat [bukti rilis](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` adalah operasi viewer. Operasi ini mengembalikan pemeriksaan prasyarat berstempel waktu, perubahan yang direncanakan, dan cakupan tidak terverifikasi secara eksplisit tanpa melakukan provisi atau mengimpor bootstrap aplikasi. Nama konfigurasi yang diimpor diarahkan ke cakupan runtime yang sama dengan Start; laporan mempertahankan nama proyek dan stack publik. Pembaca konkuren berbagi inspeksi yang sedang berlangsung. Lihat [kesiapan sebelum mulai](./console.md#stacks).

Registri proyek dan stack mengekspos pemeriksaan rilis, operasi akun, kepemilikan infrastruktur, dan tanda terima siklus hidup per node.

| Kategori metode | Metode |
| --------------- | ------- |
| Proyek | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Aplikasi dan topologi proyek | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Workspace target | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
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

`reviewReleaseMigrations` dan `migrateRelease` (hanya admin) meninjau dan menjalankan migrasi rilis lokal yang telah disiapkan terhadap binding PostgreSQL yang dipertahankan dengan ledger per program (ditolak oleh `reviewStackMigrations`/`migrateStack`/`getStackMigration`). `dispatchReviewedRelease` (hanya admin) mengikat penghitung percobaan controller sekali pakai untuk pengiriman rilis yang dapat dilanjutkan, `checkRelease`/`deployReviewedRelease` menerima `applicationChange` (`{ add }` atau `{ returnOf }`) di bawah `infrastructure: 'preserve'`, dan `stackMaintenance` juga mendukung tindakan pemeliharaan pasangan pengguna yang ditinjau `'review' | 'hold' | 'verify' | 'release'` dengan `userHold` (mengembalikan `UserMaintenanceReceipt` dan `holdReview`).

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })`
hanya untuk admin. Tanpa `review`, metode ini mempratinjau pemuatan ulang gateway working-tree lokal
untuk satu perubahan `lua/*.lua` di antara dua commit Git 40 karakter yang berbeda
terhadap checkout yang di-mount dan kontainer yang dipertahankan (`operation: 'reload'` atau
`'adopt'`). Menyertakan `retainedStop` (UUID v4 huruf kecil dari penghentian
`--keep-infrastructure` yang selesai saat ini pada stack lokal yang dinonaktifkan) meninjau
gateway checkout dingin tanpa meluncurkan aplikasi (`savedStart: null`,
`launch: 'separate-review-required'`). Menyertakan digest `review` SHA-256 64 karakter yang dikembalikan akan menerapkan transisi tersebut secara persis dan mengaudit
`project.infrastructure.reload-gateway` (termasuk `retainedStop` jika ada)
tanpa mencatat path lokal, isi file, atau observasi worker.

`reviewGatewayPreparation` dan `retryPublishedApplications` (keduanya hanya untuk admin)
mengoordinasikan pemulihan yang ditinjau setelah unggahan gateway langsung ditolak.
`reviewGatewayPreparation` memverifikasi kedua pohon aplikasi terinstal, selektor langsung,
generasi yang sedang melayani, dan bukti penolakan di bawah lease host, lalu mengembalikan
`{ gatewayReview }`. Menyertakan `gatewayReview` ke `retryPublishedApplications`
melakukan satu kali percobaan ulang khusus statis tanpa menginstal ulang aplikasi, mengubah
selektor, atau memuat ulang gateway.

`updateProject({ name, path })` mengubah lokasi terdaftar sambil mempertahankan
nama proyek, riwayat pendaftaran, pengaturan stack yang diaktifkan, dan namespace workspace.
Basename direktori bukanlah permintaan penggantian nama. Hentikan stack yang sedang berjalan/mulai sebelum
memindahkan proyek ke direktori rilis lain. Konfigurasi dimuat ulang dari
path baru pada start berikutnya. Path yang ditolak membiarkan pendaftaran tidak berubah.
Gunakan direktori rilis yang imutabel untuk pembaruan; jika tidak, symlink `current` yang dapat berubah dapat
membuat definisi proses dan identitas paket terinstal tidak cocok.

Peran: semua pembacaan (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) dibatasi pada
`viewer`; `startStack`, `stopStack`, dan `resumeInstalledStack` pada `operator`; CRUD proyek
(`addProject`, `updateProject`, `removeProject`) dan CRUD stack
(`createStack`, `deleteStack`) pada `admin`. Mutasi target (`saveTopologyDraft`,
`planTopology`, `applyTopologyPlan`) juga memerlukan `admin`. Operasi tersebut menyimpan intensi target,
bukan konfigurasi deployment yang dapat dieksekusi. Lihat [kontrak workspace](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` dan
`stopStack({ project, stack, review?, keepInfrastructure? })` berbagi mode boolean ketat yang sama.
Jika dihilangkan atau bernilai `false`, kontainer stack dihapus setelah aplikasi
berhenti; jika `true`, kontainer beserta kepemilikannya dipertahankan. String, angka, dan `null`
tidak valid. Mode ini merupakan bagian dari digest tinjauan, rencana node, dan izin klaster
yang ditandatangani; menggantinya akan membatalkan tinjauan. Tanda terima retensi yang dikonfirmasi mencatat
`keepInfrastructure: true`, `keptContainers`, dan daftar `removedContainers` yang kosong.
`stopOperation.keepInfrastructure` publik membawa mode yang dipilih melintasi pemuatan ulang
halaman dan backend. Retensi mempertahankan pilihan rilis tetapi menonaktifkan startup
aplikasi otomatis, sama seperti penghentian penuh. Retensi tidak menambahkan jalur eksekusi
khusus administrator ataupun memberi izin mutasi kepada viewer.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD secret terenkripsi.

| Metode | Efek |
| ------ | ------ |
| `get({key})` | Dekripsi dan baca satu secret |
| `set({key, value})` | Enkripsi dan simpan |
| `delete({key})` | Hapus |
| `list()` | Daftar kunci (nilai disembunyikan) |
| `generate({key, bytes?, encoding?})` | Hasilkan dan simpan secret acak tanpa mengembalikan plaintext-nya |
| `copy({from, to})` | Salin secret di antara kunci vault tanpa mengekspos plaintext-nya |

Selalu dibatasi oleh peran `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Sinkronisasi state lintas daemon (layanan ke layanan, digunakan dalam
mode klaster).

| Metode | Efek |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Tarik data sinkronisasi yang tertunda |
| `issueAlertDrill()` | Antrekan insiden uji bertanda pada worker untuk controller yang terautentikasi |
| `inspectAlertDrill(ticket)` | Baca bukti worker untuk tiket asli. Kedua metode simulasi memerlukan `service_role`. |
| `ackDrained({ids, receipt?})` | Konfirmasi data yang telah diterima secara persisten oleh pemanggil |
| `getSyncStatus()` | Status sinkronisasi saat ini |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Baca halaman terbatas dari metrik historis yang dipertahankan; identitas admin atau layanan |
| `acknowledgeReconciliation({proofs})` | Selesaikan bukti yang dipertahankan terhadap bukti database yang terikat payload (hanya identitas layanan) |

`drainBuffer` dan `readUnverifiedMetrics` menerima administrator dan mesin yang terautentikasi. Hanya `service_role` yang dapat mengonfirmasi batch yang telah dikuras atau menyelesaikan bukti historis. Administrator memeriksa dan memperbaiki catatan melalui `OmnitronNodes.reconcileNodeMetrics` pada controller. Inspeksi adalah perilaku default. Teruskan `restore: true` untuk perbaikan. Controller mengikat setiap batch ke koneksi node-nya yang terautentikasi. Semua peran baca Console dan mesin yang terautentikasi dapat memanggil `getSyncStatus`.

Replikasi produksi menggunakan koneksi mesh master yang terautentikasi untuk menarik
batch `drainBuffer` dari setiap slave. Master menyerap batch sebelum memanggil
`ackDrained`; entri yang tertunda tetap tersedia untuk dicoba ulang hingga dikonfirmasi.
Entri yang ditolak tetap berstatus tertunda. Entri yang dibuang secara permanen dicatat sebagai
error dan dikonfirmasi secara eksplisit.

Periksa entri yang tertunda, konfirmasi
terakhir, keterjangkauan node, dan log mesh saat mendiagnosis replikasi.
Pembacaan yang tidak tersedia berarti tidak diketahui, bukan backlog kosong.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Inventaris host.

| Metode | Efek |
| ------ | ------ |
| `getSnapshot({ fresh?, section? }?)` | CPU host, memori, mount, antarmuka eksternal, kontainer, dan daemon yang sedang berjalan. Pembacaan baru menunggu satu pengumpulan bersama ketika snapshot dalam cache sudah kedaluwarsa; teruskan `{ fresh: true, section: 'disks' }` untuk `DiskSnapshot` yang ringan. |

Aplikasi web menggunakan ini untuk kartu info host.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Metode | Peran | Efek |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Statistik relay untuk pembaca yang berwenang dan peer mesin pada master |
| `previewReset({ scope })` | `admin` | Pratinjau ukuran tabel yang terdampak (`TelemetryResetPreview`) dan terbitkan UUID tinjauan sekali pakai yang berlaku selama 2 menit |
| `resetHistory({ scope, review })` | `admin` | Verifikasi tinjauan yang terikat, kosongkan (*truncate*) tabel yang dipilih, dan commit tanda terima audit `telemetry.reset` dalam satu transaksi (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Cari `TelemetryResetResult` yang sudah di-commit (atau `null`) setelah balasan konfirmasi yang hilang |

Worker menggunakan protokol `OmnitronSync` yang terautentikasi untuk replikasi
log dan metrik; sebuah controller mengakui data yang telah di-commit (lihat
[bukti replikasi](./cluster.md)).

Operasi reset memerlukan controller PostgreSQL dengan penyimpanan audit yang
diaktifkan (worker/slave dan daemon khusus SQLite menolaknya). Setiap tinjauan
terikat pada `userId`, `sessionId`, `scope` (`'metrics' | 'logs' | 'both'`),
serta identitas basis data/tabel (`oid` dan `pg_relation_filenode`) milik
pemanggil, kedaluwarsa setelah 120 detik, dan dikonsumsi sebelum eksekusi basis
data dimulai.

DTO bersama dan runtime type guard diekspor dari
`@omnitron-dev/omnitron/dto/services`: `ITelemetryResetService`,
`TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`,
`TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`,
`isTelemetryReview`, `isTelemetryResetPreview`, dan `isTelemetryResetResult`.
Lihat [`omnitron telemetry reset`](./cli.md#telemetry-reset) dan
[Mereset riwayat telemetri](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Controller, worker, dan daemon mandiri melaporkan partisipasi mereka. Controller yang terdaftar juga melaporkan lease PostgreSQL-nya.

| Metode | Efek |
| --- | --- |
| `getClusterState()` | Otoritas, alasan, epoch tahan lama (*durable epoch*), kesegaran lease, pemimpin yang diamati, dan jumlah peer |
| `stepDown()` | Turun pangkat secara lokal dan lepaskan epoch controller ini |
| `isLeader()` | Apakah node ini memegang lease segar yang terkonfirmasi |

Semua operasi baca memerlukan viewer/operator/admin atau identitas layanan
control-plane. Step-down memerlukan administrator. Metode pemungutan suara dan
heartbeat anonim sebelumnya telah dihapus. Observasi lease bukanlah pagar
pembatas (*fence*) untuk efek jarak jauh; lihat
[koordinasi klaster](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Ingesti + kueri trace terdistribusi.

| Metode | Efek |
| ------ | ------ |
| `ingestSpan(span)` | Kirim satu span |
| `ingestBatch({spans})` | Kirim banyak span sekaligus |
| `getTrace({traceId})` | Ambil satu trace |
| `queryTraces(filter)` | Filter berdasarkan layanan / operasi / durasi / tag / rentang waktu |
| `getServiceMap()` | Topologi panggilan layanan yang diturunkan |

## Ringkasan peran autentikasi {#auth-role-recap}

| Peran       | Anggota                            | Kapabilitas umum |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Inspeksi baca-saja (*read-only*) |
| `operator`  | `operator`, `admin`                | Siklus hidup + penskalaan |
| `admin`     | Hanya `admin`                      | Eksekusi arbitrer, otomasi, SSH, shutdown, rahasia (*secrets*), perubahan peran |
| anonim      | siapa saja yang memiliki akses soket | `ping` dan endpoint masuk/sesi publik |

Metode pada layanan yang sama dapat memiliki peran yang berbeda:
- `OmnitronAuth.signIn` bersifat anonim;
  `OmnitronAuth.getActiveSessions` memerlukan pemanggil yang terautentikasi
  (`@Public({ auth: true })`), beroperasi pada identitas pemanggil sendiri
  — tidak dibatasi untuk admin.
- `OmnitronProject.listProjects` untuk viewer;
  `OmnitronProject.startStack` untuk operator; `OmnitronProject.deleteStack`
  untuk admin.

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

Kode yang sama bekerja terhadap daemon jarak jauh dengan mengganti URL
(`tcp://server:9700`). `@omnitron-dev/omnitron/dto/services` juga mengekspor
helper control-plane bersama termasuk `isLostRpcAcknowledgement` (membedakan
kehilangan transport yang ambigu dari penolakan RPC yang terkonfirmasi),
`LONG_REQUEST_TIMEOUT`, `FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`,
`runtimeRoleVersions`, `defaultProjectStarterNeeds`, `isProjectStarterNeeds`, dan
`projectStarterOptions`.

### Deklarasi bootstrap khusus permintaan — `defineRequestOnly` {#define-request-only}

Ketika artefak bootstrap tersegel harus menerima permintaan pada offset port
yang digeser sambil menunda tugas latar belakang yang menimbulkan efek samping
hingga verifikasi eksplisit, ekspor definisinya dengan
`defineRequestOnly(input, spec)` dari `@omnitron-dev/omnitron`
(`RequestOnlyDefinition`, `RequestOnlySpec`). Fungsi ini menyaring modul khusus
latar belakang tanpa port pendengar (*listener*) atau topologi yang diekspos,
menerapkan `spec.portOffset`, dan menyegel hook siklus hidup sehingga pembaca
metadata dan pemilik proses biasa tidak dapat secara tidak sengaja menjalankan
worker yang ditunda.

## Anti-pola {#anti-patterns}

- **Memanggil metode mutasi melalui plane TCP publik tanpa RBAC.** Metode
  tingkat operator mengubah status aplikasi — ekspos hanya di balik autentikasi
  yang semestinya.
- **Panggilan berdurasi lama pada RPC.** Beberapa metode (deploy, pemulihan
  cadangan) dapat berjalan selama beberapa menit — pilih pola fire-and-forget
  (mulai proses; polling status) daripada RPC yang ditahan terlalu lama.
- **Mengirim telemetri yang tidak terautentikasi ke daemon.** Worker terkelola
  menyimpan entri replikasi di dalam outbox-nya. Pantau pengiriman melalui node
  terdaftar dan tanda terima persistensinya.
- **Memperlakukan `OmnitronSync` sebagai API publik.** Ini adalah saluran
  internal antar-daemon. Bentuknya dapat berubah antar-rilis tanpa
  pemberitahuan.

## Layanan rilis dan audit {#release-and-audit-services}

`OmnitronRelease` menyediakan `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode`, dan
`deployments`. Operator dapat menggunakan `previewTests` untuk memeriksa pilihan
pengujian pada revisi proyek yang diminta sebelum memulai build. `prune`
(khusus admin) menerima cakupan `project` opsional, melindungi pilihan stack aktif
(`selectedRelease`, `launchConfirmation`,
`deploymentOperation.release`/`rollbackRelease`, serta bukti worker atau
konsumen) bersama riwayat audit, menolak `apply: true` versi lama, dan
memerlukan digest `review` heksadesimal 64 karakter yang dikembalikan oleh
pratinjaunya sebelum menghapus artefak. Di penyimpanan rilis privat default
controller (ketika `OMNITRON_RELEASES_DIR` tidak disetel dan tidak ada build yang
aktif atau mengantre), deployment aplikasi yang terkonfirmasi juga secara
otomatis memensiunkan arsip aplikasi usang yang tidak direferensikan sambil
tetap mempertahankan target rollback, path gateway `statics/`, identitas manifes,
dan log persiapan (mencatat entri audit `release.retention.archived` atau
`release.retention.deferred`). Eksekusi build dan status artefak terpisah dari
riwayat deployment. Lihat [Rilis dan verifikasi](./releases.md) untuk alur
kerjanya.

`OmnitronAudit` mengekspos `available` dan `list`, keduanya dibatasi untuk
administrator. Periksa ketersediaan sebelum menafsirkan hasil kosong sebagai
bukti bahwa tidak ada operasi yang terjadi. Jejak audit mencatat siapa yang
meminta perubahan control-plane beserta hasilnya.

## Administrasi Console dan SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Lihat [Akses Console](./access.md) untuk transaksi, audit, dan pencabutan akses.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Lihat [Ruang kerja SSH](./terminal.md) untuk kepemilikan, verifikasi host, dan I/O biner terbatas. Kedua layanan ini terdaftar pada master; keduanya bukan API manajemen pengguna aplikasi.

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


## Layanan ruang kerja berkas {#file-workspace-services}

| Berkas | ID Layanan | Metode | Gerbang peran |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + sesi manusia aktif / CLI lokal tepercaya |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | identitas layanan mesh yang terautentikasi |

`OmnitronFiles` adalah API administrator khusus master: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Setiap panggilan memvalidasi ulang otoritas manusia; mutasi dan pembacaan konten memerlukan niat audit (*audit intent*).

`OmnitronFileNode.invoke` berjalan di setiap node dan menerima protokol berkas bertipe v1 hanya untuk peer layanan control-plane yang terautentikasi. Layanan ini mengimplementasikan akses OS, staging privat, dan tanda terima penulisan tahan lama (*durable write receipts*). Layanan ini bukan proxy RPC untuk browser atau aplikasi. Lihat [Ruang kerja berkas](./files.md).


Operasi penghentian, pelanjutan, perutean, dan serah terima (*handoff*) penerima di `OmnitronProject` hanya menerima kredensial mesin yang terautentikasi.
`stopStack` dan `resumeInstalledStack` mengoordinasikannya atas nama operator.
Node memverifikasi kepemilikan dan admisi sebelum menerapkan efek. Tanda terima
tahan lamanya tersedia bagi controller setelah terjadi gangguan transport.

`OmnitronProject` juga mengoordinasikan migrasi PostgreSQL aditif yang ditinjau
melalui enam metode (`planPreservedMigration`, `preservedMigrationEnrollment`,
`reviewPreservedMigration`, `applyPreservedMigration`,
`preservedMigrationStatus`, `receivePreservedMigration`), mendelegasikan pembatasan
penulis (*writer fencing*) dan persistensi hasil tahan lama ke layanan lokal
soket Unix independen milik penerima `OmnitronPreservedDataOwner`
(`serveMigrationDataOwner` dari `@omnitron-dev/omnitron/recovery-review`).
`OmnitronFlows` juga mengekspos `markNotificationsRead` (dan `inboxFor` pada
`notifications`) bersama `OmnitronAlerts.markNotificationsRead` untuk
menyelaraskan tanda terima baca kotak masuk privat melalui Netron
(`daemon.inbox_changed`). Mutasi kontainer pada `OmnitronInfra` menerima
`ManagedContainerTarget` (`expectedContainerId`) sehingga tindakan yang usang
tidak dapat memengaruhi kontainer yang telah dibuat ulang. Lihat
[Migrasi PostgreSQL aditif yang ditinjau](./migrations.md#reviewed-additive-postgres-migrations).

## Lihat juga {#see-also}

- [Daemon](./daemon.md) — layanan `OmnitronDaemon` + model autentikasi
- [Arsitektur](./architecture.md) — lokasi layanan-layanan ini berada
- [CLI](./cli.md) — sebagian besar perintah memetakan langsung ke satu metode di sini
- [Console](./console.md) — aplikasi web menggunakan layanan yang sama

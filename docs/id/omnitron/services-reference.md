---
sidebar_position: 6
id: "id/omnitron/services-reference"
slug: "/id/docs/omnitron/services-reference"
title: "Referensi layanan"
description: "Setiap layanan RPC yang diekspos oleh daemon — nama, metode, dan peran."
locale: "id"
canonicalId: "omnitron/services-reference"
canonicalSha256: "72e342486d11c7d8"
---

# Referensi layanan {#services-reference}

Lihat ID layanan dan jumlah metode publik untuk [sumber terindeks](../reference/api-index.mdx) di bawah ini. Peran, pembatasan transport, dan modul yang diaktifkan menentukan panggilan mana yang dapat dilakukan oleh klien. Administrator lokal dan peer yang terdaftar menggunakan layanan yang berbeda untuk meninjau transfer alur. [Autentikasi daemon](./daemon.md#auth-flow)

Periksa ulang halaman ini dari root repositori situs web, dengan mengganti jalur contoh menggunakan checkout sumber Omni yang Anda peroleh secara terpisah:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Pemeriksaan ini membaca setiap kelas layanan dan metode `@Public`-nya sendiri dari daemon serta layanan kesehatan Titan yang diimpor, lalu membandingkannya dengan tabel. Lihat [petunjuk checkout sumber](../community/contributing.md#work-on-the-documentation).

## Indeks cepat {#quick-index}

| File | ID layanan (Netron) | Metode | Gerbang peran (umum) |
| ---- | ------------------- | ------ | -------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | pembacaan control-plane (status); admin Unix lokal (alamat kontrol dan publikasi Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (izin efektif) + admin (akun) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + sesi manusia aktif / CLI lokal tepercaya |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (baca + tanda terima baca milik sendiri) + operator (mutasi) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | campuran (5 allowAnonymous; 2 terautentikasi) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (baca) + admin (mutasi) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (riwayat) + operator (deploy/rollback) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (subscribe, unsubscribe, stats) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Pembacaan viewer, inventaris operator & penahanan penempatan (`drainNode`/`resumeNode`), rilis luring admin |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Operator mempratinjau grafik dan mengirimkan proposal ruang. Administrator mengelola aktivasi, pengiriman, dan tanda terima baca. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Administrator menyiapkan, mengundang, mencabut, mengirimkan, dan memeriksa tanda terima pengontrol penerima. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Identitas layanan terdaftar dan admisi transfer untuk probe dan tanda terima peer. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 27 | Inventaris viewer & observasi penyimpanan, kontrol kontainer operator, admisi penyimpanan control-plane, tindakan host dan gateway terbatas |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer untuk kueri log dan statistik, `service_role` untuk `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 49 | Inventaris viewer, operasi bundel operator, perbaikan admin, latihan, dan transisi sistem |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Setiap operasi memeriksa identitas terdaftar, tanda tangan, atau bukti khusus seremoni. [Pemulihan pemilik](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + sesi manusia aktif / CLI lokal tepercaya |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Pembacaan viewer dan tinjauan penghentian; siklus hidup operator, tinjauan mulai, dan pemeriksaan rilis; administrator mengelola pendaftaran, tinjauan host/migrasi/penempatan, muat ulang gateway lokal, migrasi rilis yang disiapkan, migrasi PostgreSQL aditif yang ditinjau, dan protokol penerima kredensial mesin |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Inventaris viewer, pratinjau uji operator, log, build dan atestasi, pemangkasan admin dan penimpaan |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Administrator instans melalui soket Unix lokal privat. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Tindakan ruang operator, alat cakupan giliran, dan adaptor yang terhubung secara lokal. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Pembacaan control-plane, perbaikan terbatas, dan operasi latihan khusus mesin |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (baca); operator/admin (ingesti) |

Partisipasi kluster diekspos pada controller, worker, dan daemon mandiri:

| File | ID layanan (Netron) | Metode | Gerbang peran |
| ---- | ------------------- | ------ | ------------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | pembacaan terautentikasi dan pengunduran diri administrator |

Ditambah supervisor inti:

| File | ID layanan | Metode | Gerbang peran |
| ---- | ---------- | ------ | ------------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | campuran — lihat [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Daemon mengekspos fasad metrik yang dilindungi peran miliknya dan mengimpor layanan kesehatan Titan:

| File | ID layanan | Metode | Gerbang peran |
| ---- | ---------- | ------ | ------------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Pembacaan viewer/control-plane (termasuk `getStorageStatus`); operator/control-plane `flush`; admin `cleanup` dan `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | `live` dan `ready` publik, 5 metode mendetail memerlukan akses baca control-plane |

`OmnitronMetrics` memerlukan otorisasi untuk setiap metode. Gunakan `omnitron doctor` untuk memeriksa metode diagnostik mana yang diekspos oleh daemon tertentu ke koneksi yang tidak terautentikasi. Perintah ini melaporkan eksposur yang teramati sebagai `auth.anonymous-surface`.

## Konvensi penamaan {#naming-convention}

Sebagian besar ID layanan menggunakan bentuk PascalCase `Omnitron<Subsystem>` tanpa akhiran versi. `Health@1.0.0` adalah pengecualiannya, dan tidak akan diganti namanya: ID tersebut adalah bentuk berversi milik Netron sendiri, yang dideklarasikan oleh `@omnitron-dev/titan-health` untuk setiap aplikasi yang mengimpor modul tersebut, sehingga bukan wewenang omnitron untuk mengubahnya. Lakukan kueri dengan menyertakan akhirannya.

## Daftar yang ditampilkan `availableServices` {#what-availableservices-lists}

Ketika sebuah `query_interface` gagal, daemon mencatat ID yang memang dimilikinya. Daftar tersebut merupakan **superset** dari halaman ini: aplikasi terkelola mendaftarkan layanannya sendiri ke dalam registri Netron yang sama. Sebuah aplikasi dapat mendaftarkan `TransformWorker` di samping layanan milik daemon sendiri. Keberadaan suatu nama dalam daftar tersebut bukanlah bukti bahwa itu adalah layanan daemon, dan ketiadaannya dari halaman ini bukanlah bukti adanya kekurangan.

Lakukan kueri layanan melalui mekanisme antarmuka standar Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI dan aplikasi web melakukan hal ini secara persis di balik layar. Antarmuka klien bertipe untuk layanan daemon dipublikasikan dari `@omnitron-dev/omnitron/dto/services` (termasuk `IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`, `IOmnitronLogsService`, `IOmnitronInfraService`, `IOmnitronDeployService`, `IOmnitronNodesService`, `IOmnitronReleaseService`, `IOmnitronPipelinesService`, `IOmnitronAlertsService`, `IOmnitronFleetService`, `IOmnitronMetricsService`, `IOmnitronFlowsService`, `IOmnitronStudioService`, `IOmnitronFilesService`, `ITelemetryResetService`, dan lainnya); layanan IPC internal privat daemon/guardian pada soket Unix lokal khusus (`OmnitronBackendControl`, `OmnitronExecution`, `OmnitronSupervisor`, `OmnitronPreservedDataOwner`) tidak diekspos pada bus daemon publik.

## Ringkasan per layanan {#per-service-summary}

Setiap subbagian mencantumkan metode yang dapat Anda panggil secara langsung. Untuk tipe parameter dan nilai kembalian lengkapnya, lihat `src/services/<name>.rpc-service.ts` serta tipe `src/shared/dto/` yang diimpornya.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Aturan peringatan + pengiriman untuk ambang batas yang ditentukan operator (metrik melebihi nilai, aplikasi crash N kali, dll.).

| Metode | Efek |
| ------ | ------ |
| `getRules()` | Semua aturan peringatan |
| `createRule(...)` | Menentukan aturan baru |
| `updateRule({id, expectedRevision?, ...})` | Menambal (patch) aturan (`expectedRevision` opsional menjaga dari penyuntingan bersamaan) |
| `deleteRule({id, expectedRevision?})` | Menghapus aturan (`AlertRuleTarget` dengan `expectedRevision` opsional) |
| `getEvents({ruleId?, status?, limit?})` | Peristiwa peringatan yang terpicu |
| `acknowledgeAlert({alertId})` | Menandai sebagai telah diakui (pihak yang mengakui berasal dari sesi terautentikasi) |
| `getActiveAlerts({limit?, inboxFor?})` | Peringatan yang sedang aktif dan belum terselesaikan (berikan `inboxFor` untuk memproyeksikan status terbaca per pengguna) |
| `markNotificationsRead({inboxFor, ids})` | Menyimpan tanda terima baca kotak masuk peringatan per pengguna (`viewer`+) |
| `getSummary()` | Jumlah agregat (terbuka / diakui / terselesaikan) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Autentikasi pengguna, manajemen sesi, penerbitan JWT.

| Metode | Efek |
| ------ | ------ |
| `signIn(credentials)` | Memulai sesi; mengembalikan JWT + id sesi |
| `validateToken({token})` | Memverifikasi JWT; mengembalikan klaim |
| `validateSession({sessionId})` | Memverifikasi id sesi |
| `refreshSession({sessionId})` | Memperpanjang masa berlaku sesi |
| `signOut({sessionId})` | Menghapus sesi |
| `getActiveSessions()` | Mencantumkan sesi aktif milik pemanggil sendiri |
| `changePassword({oldPassword, newPassword})` | Pengubahan kata sandi mandiri |

`signIn`, `validateToken`, `validateSession`, `refreshSession`, dan `signOut` semuanya bersifat `allowAnonymous` (id sesi / token adalah kredensialnya). `getActiveSessions` dan `changePassword` bersifat `@Public({ auth: true })` — pemanggil terautentikasi mana pun, beroperasi pada identitasnya sendiri (tidak dibatasi untuk admin).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Pencadangan basis data, pemulihan, penjadwalan.

| Metode | Efek |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Pencadangan satu kali untuk satu basis data |
| `createArtifactBackup({project, stack, kind, bucket?})` | Mengambil `storage-objects` (bucket eksplisit) atau `tor-keys` milik satu stack |
| `createAllBackups(...)` | Mencadangkan setiap basis data yang terdaftar |
| `createFullBackup(...)` | Pencadangan penuh termasuk status non-basis data |
| `listBackups({database?})` | Mencantumkan cadangan yang tersedia |
| `restoreBackup({backupId, operationId?})` | Memulihkan dari sebuah cadangan |
| `deleteBackup({backupId})` | Menghapus berkas cadangan |
| `setSchedule({database, cron})` | Mengonfigurasi pencadangan berulang |
| `getSchedule({database})` | Membaca jadwal saat ini |
| `listSchedules()` | Setiap jadwal yang dikonfigurasi |
| `getBackupStatus()` | Anggaran transfer basis data efektif, hasil jadwal, eksekusi berikutnya, dan cakupan stack |
| `removeSchedule({database})` | Menghapus jadwal |
| `listOperations()` | Tanda terima pencadangan dan pemulihan yang tertunda, termasuk cadangan unknown yang telah ditinjau |
| `getOperation({id})` | Membaca tanda terima operasi yang dipertahankan, atau `null` jika tidak ada |
| `cancelOperation({id, revision})` | Meminta pembatalan atas revisi operasi yang ditinjau secara persis |
| `reconcileOperation({id, revision})` | Memeriksa bukti eksekusi yang dipertahankan setelah kepemilikan backend hilang; tidak pernah mengulang efeknya |
| `acknowledgeUnknownBackup({id, revision, reason})` | Mencatat keputusan administrator untuk mengizinkan cadangan baru sambil mempertahankan hasil unknown dan pembatasan pemulihan; tersedia mulai 0.4.13 |

Digerakkan oleh perintah `omnitron backup`. Operasi baca (`listBackups`, `getSchedule`, `listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) dibatasi pada `viewer`; setiap mutasi memerlukan `admin`.

Satu ID operasi mengidentifikasi satu percobaan; penggunaannya kembali tidak mengeksekusi pencadangan atau pemulihan lagi. Baca tanda terima terbaru sebelum pembatalan atau rekonsiliasi: revisi yang berubah akan ditolak. Pembatalan dapat mengembalikan `cancelling` atau `unknown` selama penyelesaian belum terkonfirmasi, dan tidak membatalkan penulisan basis data yang sudah diterapkan oleh pemulihan. Rekonsiliasi mengamati sumber daya eksekusi yang tercatat; ia tidak dapat menyimpulkan keberhasilan dari proses yang hilang atau mengulang operasi yang belum terkonfirmasi. Tinjauan administratif mencatat aktor terautentikasi dan revisi persis; tindakan ini tidak mensertifikasi arsip atau menghentikan eksekutor. Lihat [tinjauan cadangan unknown](./cli.md#backup-unknown-review) untuk admisi daring/luring dan persyaratan runtime yang kompatibel.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Akses kompatibilitas ke catatan operasi per aplikasi warisan (legacy).

| Metode | Efek |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Menolak: gunakan alur kerja deployment rilis/stack |
| `rollback({app, deployedBy?})` | Menolak sebelum mutasi apa pun; pilih rilis sebelumnya melalui alur kerja stack |
| `getHistory({app?, limit?})` | Catatan operasi warisan yang dipertahankan; label bukanlah bukti artefak |
| `listDeployableApps()` | Daftar kosong: tidak ada eksekutor artefak per aplikasi yang terpasang |

Label strategi historis dipertahankan sebagai permintaan yang tercatat, bukan bukti rollout yang terimplementasi.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Penemuan target yang dikelola Omnitron di seluruh Docker dan SSH.

| Metode | Efek |
| ------ | ------ |
| `discoverContainers()` | Memindai Docker lokal |
| `discoverNodes({hosts})` | Memindai host yang diberikan melalui SSH |
| `scanAll()` | Pemindaian gabungan |

Digunakan oleh `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Bus peristiwa lintas proses melalui Netron. Webapp berlangganan di sini untuk pembaruan UI secara langsung.

| Metode | Efek |
| ------ | ------ |
| `subscribe({channels, ...})` | Mendaftarkan pelanggan; mengembalikan `subscriberId` |
| `unsubscribe()` | Menghapus langganan yang dimiliki oleh koneksi pemanggil |
| `getStats()` | Jumlah pelanggan |

Ketiga metode mengizinkan viewer. Publikasi bersifat internal pada daemon.

Konstanta kanal bertipe dan payload peristiwa diekspor dari `@omnitron-dev/omnitron/dto/events` (`APP_EVENTS`, `INFRA_EVENTS`, `ALERT_EVENTS`, `METRICS_EVENTS`, `PROJECT_EVENTS`, `STACK_EVENTS`, `NODE_EVENTS`, `DAEMON_EVENTS` — termasuk `DAEMON_EVENTS.INBOX_CHANGED` = `'daemon.inbox_changed'` — `ALL_EVENT_CHANNELS`, `DAEMON_EVENT_TASK` = `'omnitron:event'`, serta tipe `DaemonEvent<T>` dan `EventChannel`):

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

Operasi fleet lintas node: mendaftarkan node, melakukan drain, menetapkan peran.

| Metode | Efek |
| ------ | ------ |
| `listNodes()` | Semua node yang terdaftar |
| `getNode({nodeId})` | Memeriksa satu node |
| `getSummary()` | Kesehatan / jumlah agregat |
| `registerNode(registration)` | Menambahkan node ke fleet |
| `removeNode({nodeId})` | Menghapus |
| `setRole({nodeId, role})` | Mempromosikan / menurunkan peran node |
| `drainNode({nodeId})` | Menempatkan penahanan penempatan endpoint (`{ success, drainRevision }`); proses yang berjalan tetap hidup |
| `resumeNode({nodeId, drainRevision})` | Menghapus penahanan penempatan ketika node memiliki heartbeat baru (`<= 30s`) dan `drainRevision` yang cocok (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Menghapus penahanan penempatan pada node luring dan menandainya sebagai luring (`admin`) |

Operasi baca (`listNodes`, `getNode`, `getSummary`) dibatasi pada `viewer`; pembaruan inventaris dan penahanan penempatan (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`) pada `operator`; `releaseOfflineNode` memerlukan `admin`. Penjadwal mencatat keaktifan lokal terhadap pendaftarannya sendiri.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Pemeriksaan kesehatan aktif — menjalankan pemeriksaan HTTP / TCP / DB sesuai permintaan.

| Metode | Efek |
| ------ | ------ |
| `checkApp({appName, port?})` | Memeriksa satu aplikasi |
| `checkApps()` | Memeriksa setiap aplikasi |
| `checkInfrastructure()` | Memeriksa Postgres / Redis / dll. |
| `checkAll()` | Laporan kesehatan platform lengkap |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Inventaris infrastruktur yang disediakan, kontrol kontainer, dan ingress milik host.

| Metode | Efek |
| ------ | ------ |
| `getState()` | Status infrastruktur lengkap (kontainer, env, jaringan) |
| `listContainers({owner?}?)` | Semua kontainer terkelola (filter `owner` opsional) |
| `getConnectionInfo({service, project?, stack?})` | Host / port / kredensial yang terselesaikan untuk layanan logis |
| `getContainerLogs({container, expectedContainerId?, tail?})` | Mengambil baris akhir log satu kontainer |
| `startContainer({container, expectedContainerId?})` | Memulai kontainer terkelola (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?, timeout?})` | Menghentikan kontainer terkelola (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Menghapus kontainer terkelola (`ManagedContainerTarget`) |
| `reviewStack` | Memeriksa infrastruktur stack yang ada untuk pelestarian tanpa merekonsiliasinya |
| `provisionStack` / `inspectHostServices` | Merekonsiliasi atau memeriksa infrastruktur pada host yang mengeksekusi |
| `observeHostStartup` | Melakukan polling pada unit host terpilih tanpa membaca baris perintah, log, atau kredensial |
| `selectGatewayModule` | Memverifikasi dan memilih modul Lua yang ditinjau pada gateway yang dipertahankan di bawah penghentian penerima |
| `configureHostIngress` / `getHostIngress` | Mengonfigurasi kepemilikan ingress atau membaca status yang dikonfigurasi/diamati |
| `checkHostIngress` / `validateHostIngress` | Memeriksa perubahan yang diusulkan dan memvalidasi input publikasi |
| `applyHostIngress` / `removeHostIngress` | Memublikasikan atau menghapus ingress pemilik dengan pemeriksaan generasi |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Memulihkan pemilik atau membalikkan pengambilalihan menggunakan generasi yang diharapkan |
| `recoverHostIngress` | Memulihkan publikasi ingress yang terganggu |
| `observeStorage` / `storageActivity` | Membaca margin penyimpanan lokal, batas mount, dan reservasi batch penyimpanan yang aktif/dijeda (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `reserveStorage` / `submitStorage` / `settleStorage` | Memeriksa, mereservasi, mengirimkan, dan menyelesaikan tiket batch penyimpanan pengendali yang dibatasi (`CONTROL_PLANE_ROLES`); mendukung `observedSettlement: true` pada `StorageBatch`/`StorageReservation` dan penyelesaian pasca-tulis terbaru melalui `settleStorage({ ticket, outcome, snapshot? })` |

Viewer dapat membaca inventaris dan log. Memulai, menghentikan, dan menghapus kontainer memerlukan operator atau administrator. Detail koneksi, penyediaan, inspeksi host, dan pemilihan gateway mengizinkan operator, administrator, dan mesin terautentikasi. Konfigurasi ingress, rollback pengambilalihan, dan pemulihan memerlukan `admin` atau `service_role`. Kredensial layanan hanya memberikan metode yang mengizinkannya.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Integrasi Kubernetes.

| Metode | Efek |
| ------ | ---- |
| `listPods({namespace?, labelSelector?})` | Daftar pod |
| `getPod({name, namespace?})` | Satu pod |
| `deletePod({name, namespace?})` | Hapus pod |
| `getPodLogs({name, namespace?, tail?})` | Tail log |
| `listDeployments({namespace?})` | Daftar deployment |
| `scaleDeployment({name, replicas, namespace?})` | Skalakan |
| `restartDeployment({name, namespace?})` | Restart bergulir |
| `listServices({namespace?})` | Daftar service |
| `execInPod({pod, command, namespace?})` | Jalankan perintah di dalam pod |

Digerakkan oleh `omnitron k8s ...`. Setiap metode memerlukan `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Kueri log + streaming.

| Metode | Efek |
| ------ | ---- |
| `queryLogs({app?, appPrefixes?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filter log |
| `getLogStats()` | Statistik ukuran + rotasi log per aplikasi |
| `getIngestionStats()` | Total yang diserap / dibuang dan kedalaman buffer |
| `streamLogs({app?, appPrefixes?, nodeId?, labels?, level?, search?, tail?, since?})` | `tail` entri terakhir, paling lama lebih dulu (default 100) |
| `readLocalLaunchLogs({app, ...})` | Baca file peluncuran stdout/stderr lokal (`service_role`) |

`omnitron logs` memanggil `queryLogs` atau `streamLogs`. Perhatikan bahwa
filter teks lengkap adalah `search`, bukan `grep`, dan `streamLogs` bersifat
polling — metode ini mengembalikan satu halaman yang berakhir pada waktu sekarang, tidak menahan
langganan tetap terbuka.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Gunakan `OmnitronNodes` untuk memeriksa mesin terdaftar, meninjau riwayat kesehatannya, atau mengelola perangkat lunaknya. Lihat [Pengiriman dan pemulihan Linux](./cluster.md#linux-system-delivery) untuk urutan operasi.

| Kategori metode | Metode |
| --------------- | ------ |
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
| Pengiriman dan aktivasi sistem | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`) |
| Peningkatan versi | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Peluncuran backend terkelola | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Mencakup mekanisme bilah uptime yang digunakan webapp untuk menggambar
bilah ketersediaan hijau/kuning/merah.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Otomasi Xec dan shell, digunakan bersama oleh Console, CLI, dan MCP lokal. Mulai Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun`, dan ID run stabil yang dibuat oleh pemanggil berbagi satu kontrak eksekusi yang tahan lama. Semua metode memerlukan `admin`; sesi manusia divalidasi ulang di batas layanan. Mutasi harus mencatat maksud audit sebelum berlaku.

| Metode | Efek |
| ------ | ---- |
| `createPipeline(definition)` | Mendefinisikan pipeline |
| `updatePipeline({id, definition, expectedRevision})` | Mengganti definisi yang telah ditinjau secara bersyarat, mempertahankan ID dan riwayat run-nya |
| `getPipeline({id, workspace?})` | Membaca satu pipeline, revisinya, dan kemampuan pembaruan bersyarat |
| `listPipelines(query?)` | Menampilkan daftar definisi terdaftar (kueri paginasi/filter opsional) |
| `listWorkspace({project, stack?, limit?})` | Mengembalikan definisi dan ringkasan run historis untuk ruang kerja yang dipilih. Definisi menggunakan targetnya saat ini dan run menggunakan target yang dicatat saat penerimaan. |
| `deletePipeline({id})` | Menghapus pipeline |
| `prepareRun({runId, id, expectedRevision, params?})` | Menyimpan permintaan yang stabil tanpa mengeksekusinya |
| `startRun({runId, expectedDigest, params?})` | Mengklaim permintaan yang telah ditinjau satu kali, atau memulihkan tanda terima yang sudah ada |
| `resumeRun({runId, expectedDigest, params?})` | Melanjutkan checkpoint yang telah ditinjau, mempertahankan pekerjaan yang selesai dan memblokir efek yang tidak pasti |
| `reconcileRun({runId})` | Memeriksa tanda terima peluncuran jarak jauh tanpa pengiriman, mempertahankan konvergensi target atau hasil yang tidak diketahui |
| `executePipeline({runId, id, expectedRevision, params?})` | Menyiapkan dan memulai melalui kontrak ID run stabil yang sama |
| `cancelRun({runId})` | Meminta pembatalan dan menunggu eksekusi yang dimiliki |
| `getRunStatus({runId})` | Satu run dengan output per langkah yang dibatasi dan diagnostik |
| `listRuns({pipelineId?, limit?})` | Ringkasan riwayat terbatas; tidak menyertakan output langkah dan parameter |
| `inspectPhysicalRestore({project, stack, ...})` | Memeriksa latihan pemulihan fisik PostgreSQL dan bukti yang tercatat |

Lihat [Otomasi Xec](./automation.md) untuk batas eksekusi, tinjauan revisi, pembatalan, dan pemulihan kegagalan. Langkah `kind: "release"` membawa `PipelineReleaseTarget`: proyek, stack, aplikasi, identitas artefak produsen yang terdaftar, dan entri terkompilasi relatif terhadap paket. Pemilik residen terverifikasi menyediakan file yang dapat dieksekusi. Catatan `PipelineReleaseExecution` per upaya memisahkan bukti instalasi dan pemilik yang diamati dari definisi yang disimpan. Lihat [langkah rilis yang disematkan](./automation.md#execute-a-pinned-release). Proses anak bukan merupakan sandbox untuk kode agen yang tidak tepercaya.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` khusus untuk admin: metode ini menangkap deklarasi bootstrap dalam child process yang dibatasi dan menyimpan snapshot terakhir yang berhasil. Metode ini mengembalikan `refreshed` serta `failures` per aplikasi, sambil mempertahankan metadata sebelumnya jika terjadi kegagalan. Operasi viewer `getTopology` dan `getTopologyWorkspace` melaporkan sumber deklarasi, waktu pengambilan, dan peringatan cakupan tanpa mengimpor kode bootstrap. Lihat [cakupan deklarasi](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` adalah operasi viewer eksplisit. Operasi ini membandingkan hash arsip dan jumlah byte yang disimpan dengan katalog rilis, melaporkan entry point terpasang yang dimodifikasi serta metadata build framework, dan tidak pernah membuat tanda terima peluncuran. Padanannya di node, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, menerima kunci inventaris pemilik kanonis dan mengizinkan pembaca manusia serta identitas layanan klaster yang terautentikasi. Keduanya bersifat read-only, dibatasi, dan tidak disertakan dalam polling status. Lihat [bukti rilis](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` adalah operasi viewer. Operasi ini mengembalikan pemeriksaan prasyarat berstempel waktu, perubahan yang direncanakan, dan cakupan yang belum terverifikasi secara eksplisit tanpa melakukan provisioning atau mengimpor bootstrap aplikasi. Nama konfigurasi yang diimpor di-resolve ke lingkup runtime yang sama seperti Start; laporan mempertahankan nama proyek dan stack publik. Pembaca konkuren berbagi satu inspeksi yang sedang berjalan. Lihat [kesiapan sebelum mulai](./console.md#stacks).

Registri proyek dan stack menyediakan pemeriksaan rilis, operasi akun, kepemilikan infrastruktur, dan tanda terima siklus hidup per node.

| Kategori metode | Metode |
| --------------- | ------- |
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

`reviewReleaseMigrations` dan `migrateRelease` (khusus admin) meninjau dan menjalankan migrasi rilis lokal yang telah disiapkan terhadap binding PostgreSQL yang dipertahankan dengan ledger per program (ditolak oleh `reviewStackMigrations`/`migrateStack`/`getStackMigration`). `dispatchReviewedRelease` (khusus admin) mengikat penghitung percobaan pengontrol sekali pakai untuk pengiriman rilis yang dapat dilanjutkan, dan `checkRelease`/`deployReviewedRelease` menerima `applicationChange` (`{ add }` atau `{ returnOf }`) di bawah `infrastructure: 'preserve'`.

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })`
khusus untuk admin. Tanpa `review`, metode ini mempratinjau pemuatan ulang gateway working-tree lokal
untuk satu perubahan `lua/*.lua` antara dua commit Git 40-karakter yang berbeda
terhadap checkout yang terpasang dan kontainer yang dipertahankan (`operation: 'reload'` atau
`'adopt'`). Melewatkan `retainedStop` (UUID v4 huruf kecil dari penghentian
`--keep-infrastructure` yang saat ini sudah selesai pada stack lokal yang dinonaktifkan) meninjau
gateway checkout dingin tanpa meluncurkan aplikasi (`savedStart: null`,
`launch: 'separate-review-required'`). Melewatkan digest `review` SHA-256 64-karakter
yang dikembalikan akan menerapkan transisi yang persis sama tersebut dan mengaudit
`project.infrastructure.reload-gateway` (termasuk `retainedStop` bila ada)
tanpa mencatat jalur lokal, isi file, atau pengamatan worker.

`reviewGatewayPreparation` dan `retryPublishedApplications` (keduanya khusus admin)
mengoordinasikan pemulihan yang ditinjau setelah unggahan gateway langsung yang ditolak.
`reviewGatewayPreparation` memverifikasi kedua pohon aplikasi terpasang, pemilih langsung,
generasi yang melayani, dan bukti penolakan di bawah lease host, lalu mengembalikan
`{ gatewayReview }`. Melewatkan `gatewayReview` ke `retryPublishedApplications`
melakukan satu percobaan ulang khusus statis tanpa menginstal ulang aplikasi, mengubah
pemilih, atau memuat ulang gateway.

`updateProject({ name, path })` mengubah lokasi terdaftar sambil mempertahankan
nama proyek, riwayat pendaftaran, pengaturan stack yang diaktifkan, dan namespace ruang kerja.
Nama dasar direktori bukan merupakan permintaan penggantian nama. Hentikan stack yang sedang berjalan/mulai sebelum
memindahkan proyek ke direktori rilis lain. Konfigurasi dimuat ulang dari
jalur baru pada permulaan berikutnya. Jalur yang ditolak tidak mengubah pendaftaran.
Gunakan direktori rilis yang tidak dapat diubah untuk pembaruan; jika tidak, symlink `current` yang dapat diubah
dapat membuat definisi proses dan identitas paket terpasang tidak cocok.

Peran: semua pembacaan (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) dibatasi pada
`viewer`; `startStack`, `stopStack`, dan `resumeInstalledStack` pada `operator`; CRUD proyek
(`addProject`, `updateProject`, `removeProject`) dan CRUD stack
(`createStack`, `deleteStack`) pada `admin`. Mutasi target (`saveTopologyDraft`,
`planTopology`, `applyTopologyPlan`) juga memerlukan `admin`. Mutasi tersebut menyimpan maksud target,
bukan konfigurasi deployment yang dapat dieksekusi. Lihat [kontrak ruang kerja](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` dan
`stopStack({ project, stack, review?, keepInfrastructure? })` berbagi mode boolean ketat
yang sama. Jika dihilangkan atau bernilai `false`, kontainer stack dihapus setelah aplikasi
berhenti; `true` mempertahankan kontainer tersebut beserta kepemilikannya. String, angka, dan `null`
tidak valid. Mode ini merupakan bagian dari digest tinjauan, rencana node, dan izin klaster
yang ditandatangani; mengubahnya akan membatalkan tinjauan. Tanda terima retensi yang terkonfirmasi mencatat
`keepInfrastructure: true`, `keptContainers`, dan daftar `removedContainers` yang kosong.
Nilai publik `stopOperation.keepInfrastructure` membawa mode yang dipilih di seluruh pemuatan ulang halaman
dan backend. Retensi mempertahankan pilihan rilis tetapi menonaktifkan startup aplikasi
otomatis, sama seperti penghentian penuh. Hal ini tidak menambahkan jalur eksekusi
khusus administrator maupun memberikan izin mutasi kepada viewer.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD rahasia terenkripsi.

| Metode | Efek |
| ------ | ------ |
| `get({key})` | Mendekripsi dan membaca satu rahasia |
| `set({key, value})` | Mengenkripsi dan menyimpan |
| `delete({key})` | Menghapus |
| `list()` | Mendaftar kunci (nilai disembunyikan) |
| `generate({key, bytes?, encoding?})` | Menghasilkan dan menyimpan rahasia acak tanpa mengembalikan plaintext-nya |
| `copy({from, to})` | Menyalin rahasia antar kunci vault tanpa mengekspos plaintext-nya |

Selalu dibatasi oleh peran `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Sinkronisasi status lintas daemon (antarkomponen layanan, digunakan dalam
mode klaster).

| Metode | Efek |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Menarik data sinkronisasi yang tertunda |
| `issueAlertDrill()` | Mengantrekan insiden uji bertanda pada worker untuk pengontrol yang terautentikasi |
| `inspectAlertDrill(ticket)` | Membaca bukti worker untuk tiket asli. Kedua metode latihan ini memerlukan `service_role`. |
| `ackDrained({ids, receipt?})` | Mengakui apa yang telah diambil pemanggil secara persisten |
| `getSyncStatus()` | Status sinkronisasi saat ini |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Membaca halaman terbatas dari metrik historis yang dipertahankan; identitas admin atau layanan |
| `acknowledgeReconciliation({proofs})` | Menyelesaikan bukti yang dipertahankan terhadap bukti basis data yang terikat payload (khusus identitas layanan) |

`drainBuffer` dan `readUnverifiedMetrics` menerima administrator dan mesin yang terautentikasi. Hanya `service_role` yang dapat mengakui batch yang telah dikuras atau menyelesaikan bukti historis. Administrator memeriksa dan memperbaiki catatan melalui `OmnitronNodes.reconcileNodeMetrics` pada pengontrol. Pemeriksaan adalah perilaku default. Berikan `restore: true` untuk perbaikan. Pengontrol mengikat setiap batch ke koneksi node-nya yang terautentikasi. Semua peran baca Console dan mesin yang terautentikasi dapat memanggil `getSyncStatus`.

Replikasi produksi menggunakan koneksi mesh terautentikasi milik master untuk menarik
batch `drainBuffer` dari setiap slave. Master menyerap batch sebelum memanggil
`ackDrained`; entri yang tertunda tetap tersedia untuk dicoba ulang hingga diakui.
Entri yang ditolak tetap tertunda. Entri yang dibuang secara permanen dicatat sebagai
galat dan diakui secara eksplisit.

Periksa entri yang tertunda, pengakuan terakhir, keterjangkauan node,
dan log mesh saat mendiagnosis replikasi.
Pembacaan yang tidak tersedia berarti tidak diketahui, bukan backlog yang kosong.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Inventaris host.

| Metode | Efek |
| ------ | ------ |
| `getSnapshot({ fresh?, section? }?)` | CPU host, memori, mount, antarmuka eksternal, kontainer, dan daemon yang sedang berjalan. Pembacaan baru menunggu satu pengumpulan bersama saat snapshot yang di-cache telah usang; berikan `{ fresh: true, section: 'disks' }` untuk `DiskSnapshot` yang ringan. |

Aplikasi web menggunakan ini untuk kartu info host.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Metode | Peran | Efek |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Statistik relay untuk pembaca yang berwenang dan machine peer pada master |
| `previewReset({ scope })` | `admin` | Pratinjau ukuran tabel yang terdampak (`TelemetryResetPreview`) dan terbitkan UUID tinjauan sekali pakai yang berlaku selama 2 menit |
| `resetHistory({ scope, review })` | `admin` | Verifikasi tinjauan yang terikat, kosongkan (*truncate*) tabel yang dipilih, dan commit bukti audit `telemetry.reset` dalam satu transaksi (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Cari `TelemetryResetResult` yang telah di-commit (atau `null`) setelah balasan konfirmasi hilang |

Worker menggunakan protokol `OmnitronSync` yang terautentikasi untuk replikasi log dan metrik; controller mengonfirmasi data yang telah di-commit (lihat [bukti replikasi](./cluster.md)).

Operasi reset memerlukan controller PostgreSQL dengan penyimpanan audit yang diaktifkan (worker/slave dan daemon khusus SQLite menolaknya). Setiap tinjauan terikat pada `userId`, `sessionId`, `scope` (`'metrics' | 'logs' | 'both'`), serta identitas basis data/tabel (`oid` dan `pg_relation_filenode`) milik pemanggil, kedaluwarsa setelah 120 detik, dan dikonsumsi sebelum eksekusi basis data dimulai.

DTO bersama dan runtime type guard diekspor dari `@omnitron-dev/omnitron/dto/services`: `ITelemetryResetService`, `TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`, `TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`, `isTelemetryReview`, `isTelemetryResetPreview`, dan `isTelemetryResetResult`. Lihat [`omnitron telemetry reset`](./cli.md#telemetry-reset) dan [Mereset riwayat telemetri](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Controller, worker, dan daemon mandiri melaporkan partisipasinya. Controller yang terdaftar juga melaporkan lease PostgreSQL miliknya.

| Metode | Efek |
| --- | --- |
| `getClusterState()` | Otoritas, alasan, epoch tahan lama (*durable epoch*), kesegaran lease, leader yang diamati, dan jumlah peer |
| `stepDown()` | Turunkan status secara lokal dan lepaskan epoch controller ini |
| `isLeader()` | Apakah node ini memegang lease baru yang telah dikonfirmasi |

Semua pembacaan memerlukan peran viewer/operator/admin atau identitas layanan control-plane. Step-down memerlukan administrator. Metode vote dan heartbeat anonim yang lama telah dihapus. Pengamatan lease bukanlah pagar (*fence*) untuk efek jarak jauh; lihat [koordinasi klaster](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Ingesti + kueri trace terdistribusi.

| Metode | Efek |
| ------ | ------ |
| `ingestSpan(span)` | Kirim satu span |
| `ingestBatch({spans})` | Kirim banyak span |
| `getTrace({traceId})` | Satu trace |
| `queryTraces(filter)` | Filter berdasarkan layanan / operasi / durasi / tag / rentang waktu |
| `getServiceMap()` | Topologi pemanggilan layanan turunan |

## Ringkasan peran otorisasi {#auth-role-recap}

| Peran       | Anggota                            | Kapabilitas umum |
| ----------- | ---------------------------------- | ---------------- |
| `viewer`    | `viewer`, `operator`, `admin`      | Inspeksi hanya-baca |
| `operator`  | `operator`, `admin`                | Siklus hidup + penskalaan |
| `admin`     | `admin` saja                       | Eksekusi arbitrer, otomatisasi, SSH, penonaktifan (*shutdown*), rahasia (*secrets*), perubahan peran |
| anonim      | siapa saja dengan akses soket      | `ping` dan endpoint masuk/sesi publik |

Metode pada layanan yang sama dapat memiliki peran yang berbeda:
- `OmnitronAuth.signIn` bersifat anonim;
  `OmnitronAuth.getActiveSessions` memerlukan pemanggil terautentikasi mana pun
  (`@Public({ auth: true })`), yang beroperasi pada identitas pemanggil sendiri
  — tidak dibatasi hanya untuk admin.
- `OmnitronProject.listProjects` bersifat viewer;
  `OmnitronProject.startStack` bersifat operator; `OmnitronProject.deleteStack`
  bersifat admin.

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

Kode yang sama dapat digunakan untuk daemon jarak jauh dengan mengganti URL (`tcp://server:9700`). `@omnitron-dev/omnitron/dto/services` juga mengekspor helper control-plane bersama termasuk `isLostRpcAcknowledgement` (membedakan kehilangan transport yang ambigu dari penolakan RPC yang terkonfirmasi), `LONG_REQUEST_TIMEOUT`, `FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`, `defaultProjectStarterNeeds`, `isProjectStarterNeeds`, dan `projectStarterOptions`.

### Deklarasi bootstrap khusus permintaan — `defineRequestOnly` {#define-request-only}

Ketika artefak bootstrap tersegel harus menerima permintaan pada offset port yang digeser sambil menunda tugas latar belakang yang menimbulkan efek samping hingga verifikasi eksplisit dilakukan, ekspor definisinya menggunakan `defineRequestOnly(input, spec)` dari `@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Fungsi ini menyaring modul khusus latar belakang tanpa port listener atau topologi yang diekspos, menerapkan `spec.portOffset`, serta menyegel hook siklus hidup agar pembaca metadata dan pemilik proses biasa tidak dapat menjalankan worker yang ditunda secara tidak sengaja.

## Anti-pola {#anti-patterns}

- **Memanggil metode mutasi melalui bidang TCP publik tanpa RBAC.** Metode tingkat operator mengubah status aplikasi — ekspos hanya di balik otorisasi yang tepat.
- **Pemanggilan berdurasi lama pada RPC.** Beberapa metode (deploy, pemulihan cadangan) dapat berjalan selama beberapa menit — prioritaskan pola *fire-and-forget* (mulai eksekusi; lakukan polling status) dibandingkan menahan koneksi RPC terlalu lama.
- **Mengirim telemetri tanpa autentikasi ke daemon.** Worker terkelola menyimpan entri replikasi di dalam outbox miliknya. Pantau pengiriman melalui node terdaftar dan bukti persistensinya.
- **Memperlakukan `OmnitronSync` sebagai API publik.** Protokol ini merupakan mekanisme internal antar-daemon. Bentuknya dapat berubah antar-rilis tanpa pemberitahuan.

## Layanan rilis dan audit {#release-and-audit-services}

`OmnitronRelease` menyediakan `preflight`, `list`, `get`, `getLog`, `builds`, `getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode`, dan `deployments`. Operator dapat menggunakan `previewTests` untuk memeriksa pilihan pengujian pada revisi proyek yang diminta sebelum memulai build. `prune` (khusus admin) menerima cakupan `project` opsional, melindungi pilihan stack aktif (`selectedRelease`, `launchConfirmation`, `deploymentOperation.release`/`rollbackRelease`, serta bukti worker atau consumer) bersama riwayat audit, menolak `apply: true` versi lama, dan mewajibkan digest `review` heksadesimal 64 karakter yang dikembalikan oleh pratinjaunya sebelum menghapus artefak. Eksekusi build dan status artefak terpisah dari riwayat deployment. Lihat [Rilis dan verifikasi](./releases.md) untuk alur kerjanya.

`OmnitronAudit` mengekspos `available` dan `list`, keduanya dibatasi hanya untuk administrator. Periksa ketersediaan sebelum menafsirkan hasil kosong sebagai bukti bahwa tidak ada operasi yang terjadi. Jejak audit mencatat siapa yang meminta perubahan control-plane beserta hasilnya.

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


## Layanan ruang kerja file {#file-workspace-services}

| File | ID layanan | Metode | Pembatasan peran |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + sesi manusia aktif / CLI lokal tepercaya |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | identitas layanan mesh terautentikasi |

`OmnitronFiles` adalah API administrator khusus master: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Setiap pemanggilan memvalidasi ulang otoritas manusia; mutasi dan pembacaan konten memerlukan maksud audit (*audit intent*).

`OmnitronFileNode.invoke` berjalan pada setiap node dan hanya menerima protokol file bertipe v1 untuk peer layanan control-plane yang terautentikasi. Metode ini mengimplementasikan akses OS, staging privat, dan bukti tulis tahan lama (*durable write receipts*). Ini bukan proxy RPC browser atau aplikasi. Lihat [Ruang kerja file](./files.md).


Operasi penghentian (*stop*), pelanjutan (*resume*), perutean (*routing*), dan serah terima (*handoff*) penerima di `OmnitronProject` hanya menerima kredensial mesin yang terautentikasi. `stopStack` dan `resumeInstalledStack` mengoordinasikannya atas nama operator. Node memverifikasi kepemilikan dan admisi sebelum menerapkan efek. Bukti tahan lama mereka tersedia bagi controller setelah gangguan transport.

`OmnitronProject` juga mengoordinasikan migrasi PostgreSQL aditif yang telah ditinjau melalui enam metode (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`), dengan mendelegasikan pembatasan penulis (*writer fencing*) dan persistensi hasil tahan lama ke layanan `OmnitronPreservedDataOwner` soket Unix lokal independen milik penerima (`serveMigrationDataOwner` dari `@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` juga mengekspos `markNotificationsRead` (dan `inboxFor` pada `notifications`) bersama `OmnitronAlerts.markNotificationsRead` untuk menyinkronkan tanda terima baca kotak masuk privat melalui Netron (`daemon.inbox_changed`). Mutasi kontainer pada `OmnitronInfra` menerima `ManagedContainerTarget` (`expectedContainerId`) agar tindakan yang usang tidak dapat beroperasi pada kontainer yang dibuat ulang. Lihat [Migrasi PostgreSQL aditif yang ditinjau](./migrations.md#reviewed-additive-postgres-migrations).

## Lihat juga {#see-also}

- [Daemon](./daemon.md) — layanan `OmnitronDaemon` + model otorisasi
- [Arsitektur](./architecture.md) — tempat layanan-layanan ini berada
- [CLI](./cli.md) — sebagian besar perintah dipetakan langsung ke satu metode di sini
- [Console](./console.md) — aplikasi web menggunakan layanan yang sama

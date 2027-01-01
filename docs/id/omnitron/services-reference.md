---
sidebar_position: 6
id: "id/omnitron/services-reference"
slug: "/id/docs/omnitron/services-reference"
title: "Referensi layanan"
description: "Setiap layanan RPC yang diekspos oleh daemon — nama, metode, dan peran."
locale: "id"
canonicalId: "omnitron/services-reference"
canonicalSha256: "bca68d059464b655"
---

# Referensi layanan {#services-reference}

Lihat ID layanan dan jumlah metode publik untuk [sumber terindeks](../reference/api-index.mdx) di bawah ini. Peran, pembatasan transport, dan modul yang diaktifkan menentukan panggilan apa saja yang dapat dilakukan oleh klien. Administrator lokal dan peer terdaftar menggunakan layanan yang berbeda untuk meninjau transfer alur. [Autentikasi daemon](./daemon.md#auth-flow)

Periksa ulang halaman ini dari root repositori situs web, dengan mengganti contoh path menggunakan checkout sumber Omni yang Anda peroleh secara terpisah:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Pemeriksaan tersebut membaca setiap kelas layanan dan metode `@Public` miliknya dari daemon serta layanan health Titan yang diimpor, lalu membandingkannya dengan tabel. Lihat [petunjuk checkout sumber](../community/contributing.md#work-on-the-documentation).

## Indeks cepat {#quick-index}

| File | ID layanan (Netron) | Metode | Gerbang peran (umum) |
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
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Pembacaan viewer, inventaris operator & penahanan penempatan (`drainNode`/`resumeNode`), rilis offline admin |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Operator mempratinjau graf dan mengirimkan proposal room. Administrator mengelola aktivasi, pengiriman, dan tanda terima baca. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Administrator menyiapkan, mengundang, mencabut, mengirimkan, dan memeriksa tanda terima controller penerima. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Identitas layanan terdaftar dan admisi transfer untuk probe peer serta tanda terima. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 27 | Observasi inventaris & penyimpanan viewer, kontrol kontainer operator, admisi penyimpanan control-plane, tindakan host dan gateway terbatas |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer untuk kueri log dan statistik, `service_role` untuk `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 49 | Inventaris viewer, operasi bundle operator, perbaikan admin, drill, dan transisi sistem |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Setiap operasi memeriksa identitas terdaftar, tanda tangan, atau bukti khusus seremoni. [Pemulihan pemilik](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + sesi manusia aktif / CLI lokal tepercaya |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Pembacaan dan peninjauan viewer, mulai/henti operator, administrator mengelola registrasi, muat ulang gateway lokal, migrasi rilis yang disiapkan, migrasi PostgreSQL aditif yang ditinjau, dan protokol penerima kredensial mesin |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Inventaris viewer, pratinjau uji operator, log, build dan atestasi, pemangkasan admin dan penimpaan (override) |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Administrator instans melalui soket Unix lokal privat. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Tindakan room operator, alat berbasis giliran (turn-scoped), dan adaptor yang terhubung secara lokal. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Pembacaan control-plane, perbaikan terbatas, dan operasi drill khusus mesin |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (baca); operator/admin (ingesti) |

Partisipasi kluster diekspos pada controller, worker, dan daemon mandiri:

| File | ID layanan (Netron) | Metode | Gerbang peran |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | pembacaan terautentikasi dan pelepasan peran (step-down) administrator |

Ditambah supervisor inti:

| File | ID layanan | Metode | Gerbang peran |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | campuran — lihat [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Daemon mengekspos fasad metrik yang dilindungi peran dan mengimpor layanan health Titan:

| File | ID layanan | Metode | Gerbang peran |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Pembacaan viewer/control-plane (termasuk `getStorageStatus`); `flush` operator/control-plane; `cleanup` dan `evictApp` admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | `live` dan `ready` publik, 5 metode terperinci memerlukan akses baca control-plane |

`OmnitronMetrics` memerlukan otorisasi untuk setiap metode. Gunakan `omnitron doctor` untuk memeriksa metode diagnostik mana yang diekspos oleh daemon tertentu ke koneksi yang tidak terautentikasi. Perintah ini melaporkan paparan yang teramati sebagai `auth.anonymous-surface`.

## Konvensi penamaan {#naming-convention}

Sebagian besar ID layanan menggunakan bentuk PascalCase `Omnitron<Subsystem>` tanpa akhiran versi. `Health@1.0.0` adalah pengecualian dan tidak akan diubah namanya: ID tersebut merupakan bentuk berversi milik Netron sendiri, yang dideklarasikan oleh `@omnitron-dev/titan-health` untuk setiap aplikasi yang mengimpor modul tersebut, sehingga bukan wewenang omnitron untuk mengubahnya. Lakukan kueri dengan menyertakan akhiran tersebut.

## Apa yang tercantum dalam `availableServices` {#what-availableservices-lists}

Ketika `query_interface` gagal, daemon mencatat ID layanan yang dimilikinya. Daftar tersebut adalah **superset** dari halaman ini: aplikasi terkelola mendaftarkan layanannya sendiri ke dalam registri Netron yang sama. Suatu aplikasi dapat mendaftarkan `TransformWorker` bersama layanan milik daemon. Adanya nama dalam daftar tersebut bukanlah bukti bahwa itu layanan daemon, dan ketiadaannya dari halaman ini bukanlah bukti adanya kekurangan.

Lakukan kueri layanan melalui mekanisme antarmuka standar Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI dan webapp melakukan hal yang persis sama di balik layar. Antarmuka klien bertipe (typed) dipublikasikan dari subpath `@omnitron-dev/omnitron/dto/services` (`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`, `IOmnitronLogsService`, `IInfraService`); layanan lain dapat dikueri tanpa tipe melalui `queryInterface(serviceId)`.

## Ringkasan per layanan {#per-service-summary}

Setiap subbagian mencantumkan metode yang dapat Anda panggil secara langsung. Untuk tipe parameter dan tipe kembalian yang lengkap, lihat `src/services/<name>.rpc-service.ts` dan tipe `src/shared/dto/` yang diimpornya.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Aturan peringatan (alert) + pengiriman untuk ambang batas yang ditentukan operator (metrik melebihi nilai, aplikasi mengalami crash sebanyak N kali, dll.).

| Metode | Efek |
| ------ | ---- |
| `getRules()` | Semua aturan peringatan |
| `createRule(...)` | Menentukan aturan baru |
| `updateRule({id, expectedRevision?, ...})` | Memperbarui sebagian aturan (`expectedRevision` opsional menjaga pengeditan serentak) |
| `deleteRule({id, expectedRevision?})` | Menghapus aturan (`AlertRuleTarget` dengan `expectedRevision` opsional) |
| `getEvents({ruleId?, status?, limit?})` | Event peringatan yang terpicu |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Menandai sebagai telah diakui (acknowledged) |
| `getActiveAlerts({limit?, inboxFor?})` | Peringatan yang sedang aktif dan belum terselesaikan (berikan `inboxFor` untuk memproyeksikan status baca per pengguna) |
| `markNotificationsRead({inboxFor, ids})` | Menyimpan tanda terima baca kotak masuk peringatan per pengguna (`viewer`+) |
| `getSummary()` | Jumlah agregat (terbuka / diakui / terselesaikan) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Autentikasi pengguna, manajemen sesi, dan penerbitan JWT.

| Metode | Efek |
| ------ | ---- |
| `signIn(credentials)` | Memulai sesi; mengembalikan JWT + ID sesi |
| `validateToken({token})` | Memverifikasi JWT; mengembalikan klaim |
| `validateSession({sessionId})` | Memverifikasi ID sesi |
| `refreshSession({sessionId})` | Memperpanjang masa berlaku sesi |
| `signOut({sessionId})` | Menghapus sesi |
| `getActiveSessions()` | Mencantumkan sesi aktif milik pemanggil sendiri |
| `changePassword({oldPassword, newPassword})` | Penggantian kata sandi mandiri |

`signIn`, `validateToken`, `validateSession`, `refreshSession`, dan `signOut` semuanya bersifat `allowAnonymous` (ID sesi / token adalah kredensialnya). `getActiveSessions` dan `changePassword` adalah `@Public({ auth: true })` — pemanggil terautentikasi mana pun, beroperasi pada identitasnya sendiri (tidak dibatasi gerbang admin).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Pencadangan basis data, pemulihan, dan penjadwalan.

| Metode | Efek |
| ------ | ---- |
| `createBackup({database, compress?, operationId?})` | Pencadangan satu kali untuk satu basis data |
| `createArtifactBackup({project, stack, kind, bucket?})` | Mengambil `storage-objects` (bucket eksplisit) atau `tor-keys` milik satu stack |
| `createAllBackups(...)` | Mencadangkan setiap basis data yang terdaftar |
| `createFullBackup(...)` | Pencadangan penuh termasuk status non-basis data |
| `listBackups({database?})` | Mencantumkan cadangan yang tersedia |
| `restoreBackup({backupId, operationId?})` | Memulihkan dari cadangan |
| `deleteBackup({backupId})` | Menghapus file cadangan |
| `setSchedule({database, cron})` | Mengonfigurasi pencadangan berulang |
| `getSchedule({database})` | Membaca jadwal saat ini |
| `listSchedules()` | Setiap jadwal yang dikonfigurasi |
| `getBackupStatus()` | Anggaran transfer basis data efektif, hasil jadwal, jadwal eksekusi berikutnya, dan cakupan stack |
| `removeSchedule({database})` | Menghapus jadwal |
| `listOperations()` | Tanda terima pencadangan dan pemulihan yang tertunda, termasuk pencadangan tidak dikenal yang telah ditinjau |
| `getOperation({id})` | Membaca tanda terima operasi yang dipertahankan, atau `null` jika tidak ada |
| `cancelOperation({id, revision})` | Meminta pembatalan revisi operasi persis yang telah ditinjau |
| `reconcileOperation({id, revision})` | Memeriksa bukti eksekusi yang dipertahankan setelah kepemilikan backend hilang; tidak pernah memutar ulang efeknya |
| `acknowledgeUnknownBackup({id, revision, reason})` | Mencatat keputusan administrator untuk mengizinkan pencadangan baru sambil mempertahankan hasil tidak dikenal dan pembatasan pemulihan; tersedia mulai 0.4.13 |

Digerakkan oleh perintah `omnitron backup`. Operasi baca (`listBackups`, `getSchedule`, `listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) dibatasi pada peran `viewer`; setiap mutasi memerlukan peran `admin`.

ID operasi mengidentifikasi satu kali percobaan; menggunakannya kembali tidak akan mengeksekusi pencadangan atau pemulihan lagi. Baca tanda terima terbaru sebelum melakukan pembatalan atau rekonsiliasi: revisi yang berubah akan ditolak. Pembatalan dapat mengembalikan `cancelling` atau `unknown` selama penyelesaiannya belum terkonfirmasi, dan tidak membatalkan penulisan basis data yang sudah diterapkan oleh pemulihan. Rekonsiliasi mengamati sumber daya eksekusi yang tercatat; proses ini tidak dapat menyimpulkan keberhasilan dari proses yang hilang atau memutar ulang operasi yang belum terkonfirmasi. Peninjauan administratif mencatat aktor yang terautentikasi dan revisi tepatnya; tindakan ini tidak mensertifikasi arsip atau menghentikan eksekutor. Lihat [tinjauan cadangan tidak dikenal](./cli.md#backup-unknown-review) untuk admisi online/offline dan persyaratan runtime yang kompatibel.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Akses kompatibilitas ke rekaman operasi per aplikasi lama.

| Metode | Efek |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Menolak: gunakan alur kerja deployment rilis/stack |
| `rollback({app, deployedBy?})` | Menolak sebelum mutasi apa pun; pilih rilis sebelumnya melalui alur kerja stack |
| `getHistory({app?, limit?})` | Rekaman operasi lama yang dipertahankan; label bukan merupakan bukti artefak |
| `listDeployableApps()` | Daftar kosong: tidak ada eksekutor artefak per aplikasi yang terpasang |

Label strategi historis dipertahankan sebagai permintaan yang tercatat, bukan bukti rollout yang diimplementasikan.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Penemuan target yang dikelola Omnitron di seluruh Docker dan SSH.

| Metode | Efek |
| ------ | ------ |
| `discoverContainers()` | Memindai Docker lokal |
| `discoverNodes({hosts})` | Memindai host yang diberikan melalui SSH |
| `scanAll()` | Pemindaian gabungan |

Digunakan oleh `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Bus event lintas proses melalui Netron. Aplikasi web berlangganan di sini untuk
pembaruan UI secara langsung.

| Metode | Efek |
| ------ | ------ |
| `subscribe({channels, ...})` | Mendaftarkan pelanggan; mengembalikan `subscriberId` |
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

Operasi armada lintas node: mendaftarkan node, melakukan drain, dan menetapkan peran.

| Metode | Efek |
| ------ | ------ |
| `listNodes()` | Semua node terdaftar |
| `getNode({nodeId})` | Memeriksa satu node |
| `getSummary()` | Kesehatan / jumlah agregat |
| `registerNode(registration)` | Menambahkan node ke armada |
| `removeNode({nodeId})` | Menghapus |
| `setRole({nodeId, role})` | Mempromosikan / menurunkan peran node |
| `drainNode({nodeId})` | Menempatkan penahanan penempatan endpoint (`{ success, drainRevision }`); proses yang berjalan tetap aktif |
| `resumeNode({nodeId, drainRevision})` | Menghapus penahanan penempatan ketika node memiliki heartbeat terbaru (`<= 30s`) dan `drainRevision` yang cocok (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Menghapus penahanan penempatan pada node offline dan menandainya sebagai offline (`admin`) |

Operasi baca (`listNodes`, `getNode`, `getSummary`) dibatasi pada `viewer`;
pembaruan inventaris dan penahanan penempatan (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`)
pada `operator`; `releaseOfflineNode` memerlukan `admin`. Penjadwal mencatat keaktifan lokal terhadap pendaftarannya sendiri.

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
| `getState()` | Status infrastruktur lengkap (kontainer, env, jaringan) |
| `listContainers()` | Semua kontainer terkelola |
| `getConnectionInfo({service})` | Host / port / kredensial yang teresolusi untuk layanan logis |
| `getContainerLogs({container, tail?})` | Menampilkan ekor log dari satu kontainer |
| `startContainer({container, expectedContainerId?})` | Memulai kontainer terkelola (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?})` | Menghentikan kontainer terkelola (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Menghapus kontainer terkelola (`ManagedContainerTarget`) |
| `reviewStack` | Memeriksa infrastruktur stack yang ada untuk dipertahankan tanpa merekonsiliasinya |
| `provisionStack` / `inspectHostServices` | Merekonsiliasi atau memeriksa infrastruktur pada host pelaksana |
| `observeHostStartup` | Melakukan polling pada unit host terpilih tanpa membaca baris perintah, log, atau kredensial |
| `selectGatewayModule` | Memverifikasi dan memilih modul Lua yang ditinjau pada gateway yang dipertahankan saat penerima dihentikan |
| `configureHostIngress` / `getHostIngress` | Mengonfigurasi kepemilikan ingress atau membaca status yang dikonfigurasi/diamati |
| `checkHostIngress` / `validateHostIngress` | Memeriksa perubahan yang diusulkan dan memvalidasi input publikasi |
| `applyHostIngress` / `removeHostIngress` | Memublikasikan atau menghapus ingress pemilik dengan pemeriksaan generasi |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Memulihkan pemilik atau membatalkan pengambilalihan menggunakan generasi yang diharapkan |
| `recoverHostIngress` | Memulihkan publikasi ingress yang terganggu |
| `observeStorage` / `storageActivity` | Membaca margin penyimpanan lokal, batas mount, serta reservasi batch penyimpanan aktif/dijeda (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `reserveStorage` / `submitStorage` / `settleStorage` | Memeriksa, mereservasi, mengirimkan, dan menyelesaikan tiket batch penyimpanan controller terbatas (`CONTROL_PLANE_ROLES`) |

Viewer dapat membaca inventaris dan log. Memulai, menghentikan, dan menghapus kontainer
memerlukan operator atau administrator. Detail koneksi, provisi, inspeksi host,
dan pemilihan gateway mengizinkan operator, administrator, dan mesin yang terautentikasi.
Konfigurasi ingress, rollback pengambilalihan, dan pemulihan memerlukan `admin`
atau `service_role`. Kredensial layanan hanya memberikan akses ke metode yang mengizinkannya.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Integrasi Kubernetes.

| Metode | Efek |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Mencantumkan pod |
| `getPod({name, namespace?})` | Satu pod |
| `deletePod({name, namespace?})` | Menghapus pod |
| `getPodLogs({name, namespace?, tail?})` | Menampilkan ekor log |
| `listDeployments({namespace?})` | Mencantumkan deployment |
| `scaleDeployment({name, replicas, namespace?})` | Menskalakan |
| `restartDeployment({name, namespace?})` | Mulai ulang bergulir |
| `listServices({namespace?})` | Mencantumkan layanan |
| `execInPod({pod, command, namespace?})` | Menjalankan perintah di dalam pod |

Dijalankan oleh `omnitron k8s ...`. Setiap metode memerlukan `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Kueri log + streaming.

| Metode | Efek |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Memfilter log |
| `getLogStats()` | Ukuran log per aplikasi + statistik rotasi |
| `getIngestionStats()` | Total yang diserap / dibuang dan kedalaman buffer |
| `streamLogs({app?, level?, search?, tail?, since?})` | `tail` entri terakhir, paling lama terlebih dahulu (default 100) |
| `readLocalLaunchLogs({app, ...})` | Membaca file peluncuran stdout/stderr lokal (`service_role`) |

`omnitron logs` memanggil `queryLogs` atau `streamLogs`. Perhatikan bahwa
filter teks lengkapnya adalah `search`, bukan `grep`, dan `streamLogs` adalah
polling — metode ini mengembalikan satu halaman yang berakhir pada waktu sekarang, bukan mempertahankan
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
| Pemulihan tahap pasif | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Pengiriman dan aktivasi sistem | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`) |
| Pembaruan versi | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Rollout backend terkelola | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Mencakup mekanisme uptime-bar yang digunakan aplikasi web untuk menggambar
bilah ketersediaan hijau/kuning/merah.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Otomatisasi Xec dan shell, digunakan bersama oleh Console, CLI, dan MCP lokal. Sejak Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun`, dan ID eksekusi stabil yang dibuat pemanggil berbagi satu kontrak eksekusi yang tahan lama. Semua metode memerlukan `admin`; sesi manusia divalidasi ulang di batas layanan. Mutasi harus mencatat maksud audit sebelum berlaku.

| Metode | Efek |
| ------ | ------ |
| `createPipeline(definition)` | Mendefinisikan pipeline |
| `updatePipeline({id, definition, expectedRevision})` | Mengganti definisi yang ditinjau secara kondisional, mempertahankan ID dan riwayat eksekusinya |
| `getPipeline({id})` | Membaca satu pipeline, revisinya, dan kapabilitas pembaruan kondisionalnya |
| `listPipelines()` | Mencantumkan semua definisi terdaftar |
| `listWorkspace({project, stack?, limit?})` | Mengembalikan definisi dan ringkasan eksekusi historis untuk workspace terpilih. Definisi menggunakan target saat ini dan eksekusi menggunakan target yang tercatat saat admisi. |
| `deletePipeline({id})` | Menghapus pipeline |
| `prepareRun({runId, id, expectedRevision, params?})` | Menyimpan permintaan yang stabil tanpa mengeksekusinya |
| `startRun({runId, expectedDigest, params?})` | Mengklaim permintaan yang ditinjau sekali, atau memulihkan tanda terimanya yang sudah ada |
| `resumeRun({runId, expectedDigest, params?})` | Melanjutkan checkpoint yang ditinjau, mempertahankan pekerjaan yang selesai dan memblokir efek yang tidak pasti |
| `reconcileRun({runId})` | Memeriksa tanda terima peluncuran jarak jauh tanpa pengiriman, mempertahankan konvergensi target atau hasil yang tidak diketahui |
| `executePipeline({runId, id, expectedRevision, params?})` | Mempersiapkan dan memulai melalui kontrak ID eksekusi stabil yang sama |
| `cancelRun({runId})` | Meminta pembatalan dan menunggu eksekusi yang dimiliki |
| `getRunStatus({runId})` | Satu eksekusi dengan keluaran per langkah dan diagnostik terbatas |
| `listRuns({pipelineId?, limit?})` | Ringkasan riwayat terbatas; tidak menyertakan keluaran langkah dan parameter |
| `inspectPhysicalRestore({project, stack, ...})` | Memeriksa gladi bersih pemulihan PostgreSQL fisik dan bukti yang tercatat |

Lihat [Otomatisasi Xec](./automation.md) untuk batas eksekusi, peninjauan revisi, pembatalan, dan pemulihan kegagalan. Langkah `kind: "release"` membawa `PipelineReleaseTarget`: proyek terdaftar, stack, aplikasi, identitas artefak produsen, dan entri terkompilasi relatif terhadap paket. Pemilik residen yang terverifikasi menyediakan file yang dapat dieksekusi. Rekaman `PipelineReleaseExecution` per percobaan menjaga bukti instalasi dan pemilik yang diamati tetap terpisah dari definisi yang tersimpan. Lihat [langkah rilis yang disematkan](./automation.md#execute-a-pinned-release). Proses anak bukan merupakan sandbox untuk kode agen yang tidak tepercaya.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` hanya untuk admin: metode ini menangkap deklarasi bootstrap dalam child process terbatas dan menyimpan snapshot terakhir yang berhasil. Metode ini mengembalikan `refreshed` dan `failures` per aplikasi, serta mempertahankan metadata sebelumnya jika gagal. Operasi viewer `getTopology` dan `getTopologyWorkspace` melaporkan sumber deklarasi, waktu pengambilan, dan peringatan cakupan tanpa mengimpor kode bootstrap. Lihat [cakupan deklarasi](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` adalah operasi viewer eksplisit. Operasi ini membandingkan hash arsip dan jumlah byte yang tersimpan dengan katalog rilis, melaporkan entry point terinstal yang dimodifikasi serta metadata build framework, dan tidak pernah membuat tanda terima peluncuran. Padanannya di node, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, menerima kunci inventaris pemilik kanonis serta mengizinkan pembaca manusia dan identitas layanan klaster yang terautentikasi. Keduanya bersifat baca-saja (read-only), terbatas, dan tidak disertakan dalam polling status. Lihat [bukti rilis](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` adalah operasi viewer. Operasi ini mengembalikan pemeriksaan prasyarat berstempel waktu, rencana perubahan, dan cakupan eksplisit yang belum terverifikasi tanpa melakukan provisi atau mengimpor bootstrap aplikasi. Nama konfigurasi yang diimpor diselesaikan ke cakupan runtime yang sama dengan Start; laporan mempertahankan nama proyek dan stack publik. Pembaca yang bersamaan berbagi satu inspeksi yang sedang berjalan. Lihat [kesiapan sebelum start](./console.md#stacks).

Registri proyek dan stack menyediakan pemeriksaan rilis, operasi akun, kepemilikan infrastruktur, dan tanda terima siklus hidup per node.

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
| Routing dan handoff penerima | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Penempatan | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Persiapan rilis | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migrasi dan pemulihan | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Deployment | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` dan `migrateRelease` (khusus admin) meninjau dan menjalankan migrasi rilis lokal yang telah disiapkan terhadap binding PostgreSQL yang dipertahankan dengan ledger per program (ditolak oleh `reviewStackMigrations`/`migrateStack`/`getStackMigration`). `dispatchReviewedRelease` (khusus admin) mengikat penghitung percobaan controller sekali pakai untuk pengiriman rilis yang dapat dilanjutkan kembali, sedangkan `checkRelease`/`deployReviewedRelease` menerima `applicationChange` (`{ add }` atau `{ returnOf }`) di bawah `infrastructure: 'preserve'`.

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })`
hanya untuk admin. Tanpa `review`, metode ini mempratinjau pemuatan ulang gateway working-tree lokal
untuk satu perubahan `lua/*.lua` di antara dua commit Git 40 karakter yang berbeda
terhadap checkout yang terpasang dan kontainer yang dipertahankan (`operation: 'reload'` atau
`'adopt'`). Meneruskan `retainedStop` (UUID v4 huruf kecil dari penghentian
`--keep-infrastructure` yang baru selesai pada stack lokal yang dinonaktifkan) akan meninjau
gateway checkout dingin tanpa meluncurkan aplikasi (`savedStart: null`,
`launch: 'separate-review-required'`). Meneruskan digest `review` SHA-256 64 karakter yang
dikembalikan akan menerapkan transisi persis tersebut dan mengaudit
`project.infrastructure.reload-gateway` (termasuk `retainedStop` bila ada)
tanpa mencatat jalur lokal, isi file, atau observasi worker.

`reviewGatewayPreparation` dan `retryPublishedApplications` (keduanya khusus admin)
mengoordinasikan pemulihan yang ditinjau setelah unggahan gateway langsung ditolak.
`reviewGatewayPreparation` memverifikasi kedua pohon aplikasi yang terinstal, pemilih
langsung, generasi yang melayani, dan bukti penolakan di bawah sewa host, lalu mengembalikan
`{ gatewayReview }`. Meneruskan `gatewayReview` ke `retryPublishedApplications`
melakukan satu kali percobaan ulang khusus statis tanpa menginstal ulang aplikasi, mengubah
pemilih, atau memuat ulang gateway.

`updateProject({ name, path })` mengubah lokasi terdaftar sambil mempertahankan
nama proyek, riwayat pendaftaran, pengaturan stack yang diaktifkan, dan namespace workspace.
Nama dasar direktori bukanlah permintaan ganti nama. Hentikan stack yang sedang berjalan/memulai sebelum
memindahkan proyek ke direktori rilis lain. Konfigurasi dimuat ulang dari
jalur baru pada start berikutnya. Jalur yang ditolak membiarkan pendaftaran tidak berubah.
Gunakan direktori rilis yang tidak dapat diubah untuk pembaruan; symlink `current` yang dapat diubah
dapat menyebabkan definisi proses dan identitas paket yang terinstal tidak selaras.

Peran: semua operasi baca (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) dibatasi pada
`viewer`; `startStack`, `stopStack`, dan `resumeInstalledStack` pada `operator`; CRUD proyek
(`addProject`, `updateProject`, `removeProject`) dan CRUD stack
(`createStack`, `deleteStack`) pada `admin`. Mutasi target (`saveTopologyDraft`,
`planTopology`, `applyTopologyPlan`) juga memerlukan `admin`. Operasi tersebut menyimpan intensi target,
bukan konfigurasi deployment yang dapat dieksekusi. Lihat [kontrak workspace](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` dan
`stopStack({ project, stack, review?, keepInfrastructure? })` berbagi mode
boolean ketat yang sama. Jika dihilangkan atau bernilai `false`, kontainer stack akan dihapus setelah aplikasi
berhenti; nilai `true` akan mempertahankan kontainer beserta kepemilikannya. String, angka, dan `null`
tidak valid. Mode ini merupakan bagian dari digest tinjauan, rencana node, dan izin klaster
yang ditandatangani; mengubahnya akan membatalkan keabsahan tinjauan. Tanda terima retensi yang terkonfirmasi mencatat
`keepInfrastructure: true`, `keptContainers`, dan daftar `removedContainers` yang kosong.
Nilai publik `stopOperation.keepInfrastructure` membawa mode yang dipilih melintasi pemuatan ulang halaman
dan backend. Retensi mempertahankan pilihan rilis tetapi menonaktifkan startup
aplikasi otomatis, sama seperti penghentian penuh. Retensi tidak menambahkan jalur
eksekusi khusus administrator ataupun memberi izin mutasi kepada viewer.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD rahasia terenkripsi.

| Metode | Efek |
| ------ | ------ |
| `get({key})` | Dekripsi dan baca satu entri |
| `set({key, value})` | Enkripsi dan simpan |
| `delete({key})` | Hapus |
| `list()` | Daftar kunci (nilai disembunyikan) |
| `generate({key, bytes?, encoding?})` | Buat dan simpan rahasia acak tanpa mengembalikan plaintext-nya |
| `copy({from, to})` | Salin rahasia antarkunci vault tanpa mengekspos plaintext-nya |

Selalu dibatasi pada peran `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Sinkronisasi state lintas daemon (antarlayanan, digunakan dalam
mode klaster).

| Metode | Efek |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Tarik data sinkronisasi yang tertunda |
| `issueAlertDrill()` | Antrekan insiden pengujian bertanda pada worker untuk controller yang terautentikasi |
| `inspectAlertDrill(ticket)` | Baca bukti worker untuk tiket asli. Kedua metode drill memerlukan `service_role`. |
| `ackDrained({ids})` | Konfirmasi data yang telah diterima secara persisten oleh pemanggil |
| `getSyncStatus()` | Status sinkronisasi saat ini |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Baca satu halaman terbatas dari metrik historis yang disimpan; identitas admin atau layanan |
| `acknowledgeReconciliation({proofs})` | Selesaikan bukti yang disimpan terhadap bukti basis data yang terikat payload (khusus identitas layanan) |

`drainBuffer` dan `readUnverifiedMetrics` menerima administrator dan mesin yang terautentikasi. Hanya `service_role` yang dapat mengonfirmasi batch yang telah dikuras atau menyelesaikan bukti historis. Administrator memeriksa dan memperbaiki catatan melalui `OmnitronNodes.reconcileNodeMetrics` pada controller. Inspeksi adalah perilaku default. Teruskan `restore: true` untuk perbaikan. Controller mengikat setiap batch ke koneksi node yang terautentikasi. Semua peran baca Console dan mesin yang terautentikasi dapat memanggil `getSyncStatus`.

Replikasi produksi menggunakan koneksi mesh terautentikasi milik master untuk menarik
batch `drainBuffer` dari setiap slave. Master menyerap batch sebelum memanggil
`ackDrained`; entri yang tertunda tetap tersedia untuk dicoba ulang hingga dikonfirmasi.
Entri yang ditolak tetap tertunda. Entri yang dibuang secara permanen dicatat sebagai
galat dan dikonfirmasi secara eksplisit.

Periksa entri yang tertunda, konfirmasi terakhir,
keterjangkauan node, dan log mesh saat mendiagnosis replikasi.
Pembacaan yang tidak tersedia berarti statusnya tidak diketahui, bukan backlog kosong.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Inventaris host.

| Metode | Efek |
| ------ | ------ |
| `getSnapshot({ fresh?, section? }?)` | CPU host, memori, mount, antarmuka eksternal, kontainer, dan daemon yang sedang berjalan. Pembacaan baru menunggu satu pengumpulan bersama ketika snapshot yang di-cache telah usang; teruskan `{ fresh: true, section: 'disks' }` untuk `DiskSnapshot` yang ringan. |

Aplikasi web menggunakan metode ini untuk kartu informasi host.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Metode | Peran | Efek |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Statistik relay untuk pembaca yang terotorisasi dan peer mesin pada master |
| `previewReset({ scope })` | `admin` | Pratinjau ukuran tabel yang terdampak (`TelemetryResetPreview`) dan terbitkan UUID tinjauan sekali pakai yang berlaku selama 2 menit |
| `resetHistory({ scope, review })` | `admin` | Verifikasi tinjauan yang terikat, kosongkan tabel yang dipilih, dan lakukan commit bukti audit `telemetry.reset` dalam satu transaksi (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Cari `TelemetryResetResult` yang sudah di-commit (atau `null`) setelah balasan konfirmasi hilang |

Worker menggunakan protokol `OmnitronSync` yang terautentikasi untuk replikasi
log dan metrik; controller mengonfirmasi data yang telah di-commit (lihat
[bukti replikasi](./cluster.md)).

Operasi reset memerlukan controller PostgreSQL dengan penyimpanan audit yang diaktifkan
(worker/slave dan daemon khusus SQLite menolaknya). Setiap tinjauan terikat pada
`userId`, `sessionId`, `scope` (`'metrics' | 'logs' | 'both'`), dan identitas
database/tabel (`oid` dan `pg_relation_filenode`) milik pemanggil, kedaluwarsa setelah 120
detik, serta dikonsumsi sebelum eksekusi database dimulai.

DTO bersama dan type guard runtime diekspor dari
`@omnitron-dev/omnitron/dto/services`: `ITelemetryResetService`,
`TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`,
`TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`,
`isTelemetryReview`, `isTelemetryResetPreview`, dan `isTelemetryResetResult`.
Lihat [`omnitron telemetry reset`](./cli.md#telemetry-reset) dan
[Mereset riwayat telemetri](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Controller, worker, dan daemon mandiri melaporkan partisipasinya. Controller yang terdaftar juga melaporkan lease PostgreSQL-nya.

| Metode | Efek |
| --- | --- |
| `getClusterState()` | Otoritas, alasan, epoch persisten, kesegaran lease, leader yang teramati, dan jumlah peer |
| `stepDown()` | Turunkan peran secara lokal dan lepaskan epoch controller ini |
| `isLeader()` | Apakah node ini memegang lease baru yang terkonfirmasi |

Semua pembacaan memerlukan peran viewer/operator/admin atau identitas layanan control-plane.
Step-down memerlukan administrator. Metode vote dan heartbeat anonim
sebelumnya telah dihapus. Pengamatan lease bukanlah
pagar pengaman (fence) untuk efek jarak jauh; lihat [koordinasi klaster](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Ingesti + kueri trace terdistribusi.

| Metode | Efek |
| ------ | ---- |
| `ingestSpan(span)` | Kirim satu span |
| `ingestBatch({spans})` | Kirim banyak span |
| `getTrace({traceId})` | Satu trace |
| `queryTraces(filter)` | Filter berdasarkan layanan / operasi / durasi / tag / rentang waktu |
| `getServiceMap()` | Topologi pemanggilan layanan turunan |

## Ringkasan peran autentikasi {#auth-role-recap}

| Peran       | Anggota                            | Kapabilitas umum |
| ----------- | ---------------------------------- | ---------------- |
| `viewer`    | `viewer`, `operator`, `admin`      | Inspeksi hanya-baca |
| `operator`  | `operator`, `admin`                | Siklus hidup + penskalaan |
| `admin`     | Hanya `admin`                      | Eksekusi arbitrer, otomatisasi, SSH, penghentian sistem, rahasia, perubahan peran |
| anonim      | siapa saja dengan akses soket      | `ping` dan endpoint masuk/sesi publik |

Metode pada layanan yang sama dapat memiliki peran yang berbeda:
- `OmnitronAuth.signIn` bersifat anonim;
  `OmnitronAuth.getActiveSessions` memerlukan pemanggil yang terautentikasi
  (`@Public({ auth: true })`), beroperasi pada identitas pemanggil sendiri
  — bukan dibatasi khusus admin.
- `OmnitronProject.listProjects` memerlukan viewer;
  `OmnitronProject.startStack` memerlukan operator; `OmnitronProject.deleteStack`
  memerlukan admin.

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

Kode yang sama bekerja terhadap daemon jarak jauh dengan menukar URL
(`tcp://server:9700`). `@omnitron-dev/omnitron/dto/services` juga mengekspor
helper control-plane bersama termasuk `isLostRpcAcknowledgement` (membedakan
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

- **Memanggil metode pemutasian melalui bidang TCP publik tanpa
  RBAC.** Metode tingkat operator mengubah status aplikasi — hanya ekspos
  di balik autentikasi yang tepat.
- **Panggilan berdurasi lama pada RPC.** Beberapa metode (deploy, pemulihan
  cadangan) dapat berjalan selama beberapa menit — utamakan pola fire-and-forget
  (mulai eksekusi; lakukan polling status) daripada RPC yang ditahan lama.
- **Mengirim telemetri tanpa autentikasi ke daemon.** Worker terkelola menyimpan entri replikasi di outbox-nya. Pantau pengiriman melalui node terdaftar dan bukti persistensinya.
- **Memperlakukan `OmnitronSync` sebagai API publik.** Ini adalah jalur internal
  antar-daemon. Bentuknya dapat berubah di antara rilis tanpa
  pemberitahuan.

## Layanan rilis dan audit {#release-and-audit-services}

`OmnitronRelease` menyediakan `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode`, dan
`deployments`. Operator dapat menggunakan `previewTests` untuk memeriksa pilihan pengujian pada
revisi proyek yang diminta sebelum memulai build. `prune` (khusus admin) menerima
cakupan `project` opsional, melindungi pilihan stack aktif (`selectedRelease`,
`launchConfirmation`, `deploymentOperation.release`/`rollbackRelease`, serta bukti worker atau
konsumen) bersama riwayat audit, menolak `apply: true` versi lama, dan memerlukan
ringkasan `review` heksadesimal 64 karakter yang dikembalikan oleh pratinjaunya sebelum menghapus artefak. Eksekusi build dan status artefak terpisah dari riwayat
deployment. Lihat [Rilis dan verifikasi](./releases.md) untuk alur kerjanya.

`OmnitronAudit` mengekspos `available` dan `list`, keduanya dibatasi untuk administrator.
Periksa ketersediaannya sebelum menafsirkan hasil kosong sebagai bukti bahwa tidak ada
operasi yang terjadi. Jejak audit mencatat siapa yang meminta perubahan control-plane
beserta hasilnya.

## Administrasi Console dan SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Lihat [Akses Console](./access.md) untuk transaksi, audit, dan pencabutan.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Lihat [Ruang kerja SSH](./terminal.md) untuk kepemilikan, verifikasi host, dan I/O biner berbatas. Kedua layanan terdaftar pada master; keduanya bukanlah API manajemen pengguna aplikasi.

## Metode layanan daemon tambahan {#additional-daemon-service-methods}

| Layanan | Metode publik |
| --- | --- |
| `OmnitronBackend` (3) | `status`, `controlAddress`, `startConsole` |
| `OmnitronMetrics` (7) | `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus`, `flush`, `cleanup`, `evictApp` |
| `OmnitronOwnerRecovery` (9) | `enrollmentChallenge`, `enroll`, `begin`, `getChallenge`, `approve`, `claim`, `acknowledge`, `status`, `cancel` |
| `OmnitronRetainedBindings` (4) | `identity`, `approve`, `apply`, `revoke` |
| `OmnitronFlows` (13) | `catalog`, `preview`, `list`, `get`, `save`, `submitProposal`, `activate`, `deactivate`, `submitEvent`, `history`, `retryDelivery`, `notifications`, `markNotificationsRead` |
| `OmnitronFlowReviews` (5) | `prepare`, `invite`, `revoke`, `incomingReceipt`, `deliver` |
| `OmnitronFlowReviewPeer` (2) | `probe`, `receive` |
| `OmnitronStudio` (18) | `list`, `thread`, `send`, `createTeam`, `configureTeam`, `addMember`, `retireMember`, `post`, `writeNote`, `flowProposal`, `teamTool`, `cancel`, `adapters`, `connectAdapter`, `nextTurn`, `heartbeat`, `finishTurn`, `disconnectAdapter` |


## Layanan ruang kerja berkas {#file-workspace-services}

| Berkas | ID layanan | Metode | Gerbang peran |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + sesi manusia aktif / CLI lokal tepercaya |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | identitas layanan mesh terautentikasi |

`OmnitronFiles` adalah API administrator khusus master: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Setiap panggilan memvalidasi ulang otoritas manusia; mutasi dan pembacaan konten memerlukan intensi audit.

`OmnitronFileNode.invoke` berjalan di setiap node dan menerima protokol berkas bertipe v1 hanya untuk peer layanan control-plane yang terautentikasi. Layanan ini mengimplementasikan akses OS, staging privat, dan bukti tulis persisten. Layanan ini bukan proxy RPC browser atau aplikasi. Lihat [Ruang kerja berkas](./files.md).


Operasi penghentian, pelanjutan, perutean, dan serah terima penerima di `OmnitronProject` hanya menerima kredensial mesin yang terautentikasi.
`stopStack` dan `resumeInstalledStack` mengoordinasikannya atas nama operator.
Node memverifikasi kepemilikan dan admisi sebelum menerapkan efek. Bukti
persistennya tersedia bagi controller setelah gangguan transport.

`OmnitronProject` juga mengoordinasikan migrasi PostgreSQL aditif yang ditinjau
melalui enam metode (`planPreservedMigration`, `preservedMigrationEnrollment`,
`reviewPreservedMigration`, `applyPreservedMigration`,
`preservedMigrationStatus`, `receivePreservedMigration`), mendelegasikan pembatasan
penulis (writer fencing) dan persistensi hasil persisten ke layanan soket Unix lokal
independen milik penerima `OmnitronPreservedDataOwner` (`serveMigrationDataOwner`
dari `@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` juga
mengekspos `markNotificationsRead` (dan `inboxFor` pada `notifications`) bersama
`OmnitronAlerts.markNotificationsRead` untuk menyinkronkan bukti baca kotak masuk
privat melalui Netron (`daemon.inbox_changed`). Mutasi kontainer pada
`OmnitronInfra` menerima `ManagedContainerTarget` (`expectedContainerId`) agar
tindakan usang tidak dapat memengaruhi kontainer yang dibuat ulang. Lihat
[Migrasi PostgreSQL aditif yang ditinjau](./migrations.md#reviewed-additive-postgres-migrations).

## Lihat juga {#see-also}

- [Daemon](./daemon.md) — layanan `OmnitronDaemon` + model autentikasi
- [Arsitektur](./architecture.md) — lokasi layanan-layanan ini berada
- [CLI](./cli.md) — sebagian besar perintah memetakan langsung ke satu metode di sini
- [Console](./console.md) — aplikasi web menggunakan layanan yang sama

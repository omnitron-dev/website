---
sidebar_position: 6
id: "id/omnitron/services-reference"
slug: "/id/docs/omnitron/services-reference"
title: "Referensi layanan"
description: "Setiap layanan RPC yang diekspos oleh daemon — nama, metode, peran."
locale: "id"
canonicalId: "omnitron/services-reference"
canonicalSha256: "ecea13d294b35ed3"
---

# Referensi layanan {#services-reference}

Cari id layanan dan jumlah metode publik untuk [sumber terindeks](../reference/api-index.mdx) di bawah ini. Peran, pembatasan transport, dan modul yang diaktifkan menentukan panggilan apa saja yang dapat dilakukan oleh klien. Administrator lokal dan peer terdaftar menggunakan layanan yang berbeda untuk meninjau transfer alur. [Autentikasi daemon](./daemon.md#auth-flow)

Periksa ulang halaman ini dari root repositori situs web, dengan mengganti jalur contoh
dengan checkout sumber Omni yang Anda peroleh secara terpisah:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Pemeriksaan ini membaca setiap kelas layanan dan metode `@Public` miliknya dari daemon serta layanan kesehatan Titan yang diimpor, lalu membandingkannya dengan tabel. Lihat
[petunjuk checkout sumber](../community/contributing.md#work-on-the-documentation).

## Indeks cepat {#quick-index}

| Berkas | Id layanan (Netron) | Metode | Gerbang peran (umum) |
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
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (subscribe, unsubscribe, statistik) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | Pembacaan viewer dan perubahan inventaris operator |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Operator mempratinjau graf dan mengajukan proposal ruang. Administrator mengelola aktivasi, pengiriman, dan tanda terima baca. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Administrator menyiapkan, mengundang, mencabut, mengirim, dan memeriksa tanda terima pengontrol penerima. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Identitas layanan terdaftar dan penerimaan transfer untuk probe peer dan tanda terima. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | Inventaris viewer, kontrol kontainer operator, tindakan host dan gateway terbatas |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer untuk kueri log dan statistik, `service_role` untuk `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | Inventaris viewer, operasi bundel operator, perbaikan admin, latihan, dan transisi sistem |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Setiap operasi memeriksa identitas terdaftar, tanda tangan, atau bukti khusus seremoninya. [Pemulihan pemilik](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + sesi manusia aktif / CLI lokal tepercaya |
| `project.rpc-service.ts` | `OmnitronProject` | 88 | Pembacaan dan peninjauan viewer, start/stop operator, administrator mengelola registrasi, muat ulang gateway lokal, migrasi PostgreSQL aditif yang ditinjau, dan protokol penerima kredensial mesin |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Inventaris viewer, pratinjau pengujian operator, log, build dan atestasi, pemangkasan admin dan penimpaan |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Administrator instans melalui soket Unix lokal privat. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Tindakan ruang operator, alat bersakupan giliran, dan adaptor yang terhubung secara lokal. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Pembacaan control-plane, perbaikan terbatas, dan operasi latihan khusus mesin |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (baca); operator/admin (ingesti) |

Partisipasi kluster diekspos pada pengontrol, worker, dan daemon mandiri:

| Berkas | Id layanan (Netron) | Metode | Gerbang peran |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | pembacaan terautentikasi dan pengunduran diri administrator |

Ditambah supervisor inti:

| Berkas | Id layanan | Metode | Gerbang peran |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | campuran — lihat [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Daemon mengekspos fasad metrik yang dilindungi peran dan mengimpor layanan kesehatan Titan:

| Berkas | Id layanan | Metode | Gerbang peran |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Pembacaan viewer/control-plane (termasuk `getStorageStatus`); `flush` operator/control-plane; `cleanup` dan `evictApp` admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | `live` dan `ready` publik, 5 metode terperinci memerlukan akses baca control-plane |

`OmnitronMetrics` memerlukan otorisasi untuk setiap metodenya. Gunakan `omnitron doctor` untuk memeriksa metode diagnostik mana yang diekspos oleh daemon tertentu ke koneksi yang tidak terautentikasi. Perintah ini melaporkan eksposur yang teramati sebagai `auth.anonymous-surface`.

## Konvensi penamaan {#naming-convention}

Sebagian besar id layanan menggunakan bentuk PascalCase `Omnitron<Subsystem>` tanpa
akhiran versi. `Health@1.0.0` adalah pengecualian, dan tidak akan
diganti namanya: id tersebut adalah bentuk berversi milik Netron sendiri, yang dideklarasikan oleh
`@omnitron-dev/titan-health` untuk setiap aplikasi yang mengimpor
modul tersebut, sehingga bukan wewenang omnitron untuk mengubahnya. Kueri layanan ini dengan menyertakan
akhirannya.

## Daftar yang dimuat `availableServices` {#what-availableservices-lists}

Ketika `query_interface` gagal, daemon mencatat id yang dimilikinya.
Daftar tersebut merupakan **superset** dari halaman ini: aplikasi terkelola mendaftarkan
layanannya sendiri ke registri Netron yang sama. Sebuah aplikasi dapat
mendaftarkan `TransformWorker` bersama layanan milik daemon sendiri.
Suatu nama dalam daftar tersebut bukanlah bukti bahwa itu layanan daemon, dan ketiadaannya
di halaman ini bukanlah bukti adanya celah.

Kueri layanan melalui mekanisme antarmuka standar Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI dan aplikasi web melakukan hal yang persis sama di balik layar. Antarmuka klien
bertipe dipublikasikan dari subjalur `@omnitron-dev/omnitron/dto/services`
(`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`,
`IOmnitronLogsService`, `IInfraService`); layanan lain dapat dikueri
tanpa tipe melalui `queryInterface(serviceId)`.

## Ringkasan per layanan {#per-service-summary}

Setiap subbagian mencantumkan metode yang dapat Anda panggil secara langsung. Untuk tipe
parameter dan nilai kembali yang lengkap, rujuk `src/services/<name>.rpc-service.ts`
serta tipe `src/shared/dto/` yang diimpornya.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Aturan peringatan + pengiriman untuk ambang batas yang ditentukan operator (metrik
melebihi nilai, aplikasi mengalami crash N kali, dll.).

| Metode | Efek |
| ------ | ------ |
| `getRules()` | Semua aturan peringatan |
| `createRule(...)` | Menentukan aturan baru |
| `updateRule({id, expectedRevision?, ...})` | Menambal aturan (`expectedRevision` opsional menjaga pengeditan serentak) |
| `deleteRule({id, expectedRevision?})` | Menghapus aturan (`AlertRuleTarget` dengan `expectedRevision` opsional) |
| `getEvents({ruleId?, status?, limit?})` | Kejadian peringatan yang terpicu |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Menandai telah diakui |
| `getActiveAlerts({limit?, inboxFor?})` | Peringatan yang sedang aktif dan belum terselesaikan (berikan `inboxFor` untuk memproyeksikan status baca per pengguna) |
| `markNotificationsRead({inboxFor, ids})` | Menyimpan tanda terima baca kotak masuk peringatan per pengguna (`viewer`+) |
| `getSummary()` | Jumlah agregat (open / acknowledged / resolved) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Autentikasi pengguna, manajemen sesi, penerbitan JWT.

| Metode | Efek |
| ------ | ------ |
| `signIn(credentials)` | Memulai sesi; mengembalikan JWT + id sesi |
| `validateToken({token})` | Memverifikasi JWT; mengembalikan klaim |
| `validateSession({sessionId})` | Memverifikasi id sesi |
| `refreshSession({sessionId})` | Memperpanjang masa berlaku sesi |
| `signOut({sessionId})` | Mengakhiri sesi |
| `getActiveSessions()` | Mencantumkan sesi aktif milik pemanggil sendiri |
| `changePassword({oldPassword, newPassword})` | Perubahan kata sandi mandiri |

`signIn`, `validateToken`, `validateSession`, `refreshSession`, dan
`signOut` semuanya bersifat `allowAnonymous` (id sesi / token adalah
kredensialnya). `getActiveSessions` dan `changePassword` adalah
`@Public({ auth: true })` — pemanggil terautentikasi mana pun, yang beroperasi pada
identitasnya sendiri (tidak dibatasi untuk admin).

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
| `getBackupStatus()` | Anggaran transfer basis data efektif, hasil jadwal, proses berikutnya, dan cakupan stack |
| `removeSchedule({database})` | Menghapus jadwal |
| `listOperations()` | Tanda terima pencadangan dan pemulihan yang tertunda, termasuk cadangan tidak dikenal yang telah ditinjau |
| `getOperation({id})` | Membaca tanda terima operasi yang tersimpan, atau `null` jika tidak ada |
| `cancelOperation({id, revision})` | Meminta pembatalan revisi operasi yang ditinjau secara persis |
| `reconcileOperation({id, revision})` | Memeriksa bukti eksekusi yang tersimpan setelah kepemilikan backend hilang; tidak pernah memutar ulang efeknya |
| `acknowledgeUnknownBackup({id, revision, reason})` | Mencatat keputusan administrator untuk mengizinkan pencadangan baru sambil mempertahankan hasil yang tidak diketahui dan pembatasan pemulihan; tersedia mulai 0.4.13 |

Digerakkan oleh perintah `omnitron backup`. Pembacaan (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) dibatasi pada
`viewer`; setiap mutasi memerlukan `admin`.

ID operasi mengidentifikasi satu percobaan;
menggunakannya kembali tidak akan mengeksekusi pencadangan atau pemulihan lagi. Baca tanda terima terbaru
sebelum pembatalan atau rekonsiliasi: revisi yang berubah akan ditolak. Pembatalan
dapat mengembalikan `cancelling` atau `unknown` saat penyelesaian belum terkonfirmasi, dan tidak
membatalkan penulisan basis data yang sudah diterapkan oleh pemulihan. Rekonsiliasi mengamati
sumber daya eksekusi yang tercatat; ia tidak dapat menyimpulkan keberhasilan dari proses yang hilang atau
memutar ulang operasi yang belum terkonfirmasi. Tinjauan administratif mencatat aktor yang terautentikasi
dan revisi yang tepat; ia tidak mensertifikasi arsip atau menghentikan eksekutor. Lihat
[tinjauan cadangan tidak dikenal](./cli.md#backup-unknown-review) untuk penerimaan online/offline
dan persyaratan runtime yang kompatibel.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Akses kompatibilitas ke catatan operasi per aplikasi warisan.

| Metode | Efek |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Menolak: gunakan alur kerja deployment rilis/stack |
| `rollback({app, deployedBy?})` | Menolak sebelum mutasi apa pun; pilih rilis sebelumnya melalui alur kerja stack |
| `getHistory({app?, limit?})` | Catatan operasi warisan yang dipertahankan; label bukan merupakan bukti artefak |
| `listDeployableApps()` | Daftar kosong: tidak ada eksekutor artefak per aplikasi yang terpasang |

Label strategi historis dipertahankan sebagai permintaan yang tercatat, bukan bukti rollout yang telah diimplementasikan.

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
| `unsubscribe()` | Menghentikan langganan yang dimiliki oleh koneksi pemanggil |
| `getStats()` | Jumlah pelanggan |

Ketiga metode tersebut mengizinkan viewer. Publikasi bersifat internal bagi daemon.

Konstanta channel bertipe dan payload event diekspor dari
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

Operasi armada lintas node: mendaftarkan node, melakukan drain, dan mengatur peran.

| Metode | Efek |
| ------ | ------ |
| `listNodes()` | Semua node terdaftar |
| `getNode({nodeId})` | Memeriksa satu node |
| `getSummary()` | Ringkasan kesehatan / jumlah agregat |
| `registerNode(registration)` | Menambahkan node ke armada |
| `removeNode({nodeId})` | Menghapus |
| `setRole({nodeId, role})` | Mempromosikan / menurunkan peran node |
| `drainNode({nodeId})` | Mengosongkan beban kerja dari node |

Operasi baca (`listNodes`, `getNode`, `getSummary`) dibatasi untuk `viewer`;
mutasi (`registerNode`, `removeNode`, `setRole`, `drainNode`)
untuk `operator`. Penjadwal mencatat liveness lokal terhadap pendaftarannya sendiri.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Probe kesehatan aktif — menjalankan pemeriksaan HTTP / TCP / DB sesuai permintaan.

| Metode | Efek |
| ------ | ------ |
| `checkApp({appName, port?})` | Memeriksa satu aplikasi |
| `checkApps()` | Memeriksa setiap aplikasi |
| `checkInfrastructure()` | Memeriksa Postgres / Redis / dll. |
| `checkAll()` | Laporan kesehatan platform lengkap |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Inventaris infrastruktur yang telah diprovisikan, kontrol container, dan ingress milik host.

| Metode | Efek |
| ------ | ------ |
| `getState()` | Status infrastruktur lengkap (container, env, jaringan) |
| `listContainers()` | Semua container yang dikelola |
| `getConnectionInfo({service})` | Host / port / kredensial yang teresolusi untuk layanan logis |
| `getContainerLogs({container, tail?})` | Mengambil bagian akhir log satu container |
| `startContainer({container, expectedContainerId?})` | Menjalankan container yang dikelola (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?})` | Menghentikan container yang dikelola (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Menghapus container yang dikelola (`ManagedContainerTarget`) |
| `reviewStack` | Memeriksa infrastruktur stack yang ada untuk dipertahankan tanpa melakukan rekonsiliasi |
| `provisionStack` / `inspectHostServices` | Merekonsiliasi atau memeriksa infrastruktur pada host eksekusi |
| `observeHostStartup` | Melakukan polling pada unit host terpilih tanpa membaca baris perintah, log, atau kredensial |
| `selectGatewayModule` | Memverifikasi dan memilih modul Lua yang telah ditinjau pada gateway yang dipertahankan di bawah penghentian penerima |
| `configureHostIngress` / `getHostIngress` | Mengonfigurasi kepemilikan ingress atau membaca status yang dikonfigurasi/diamati |
| `checkHostIngress` / `validateHostIngress` | Memeriksa perubahan yang diusulkan dan memvalidasi input publikasi |
| `applyHostIngress` / `removeHostIngress` | Memublikasikan atau menghapus ingress milik pemilik dengan pemeriksaan generasi |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Memulihkan pemilik atau membatalkan pengambilalihan menggunakan generasi yang diharapkan |
| `recoverHostIngress` | Memulihkan publikasi ingress yang terganggu |

Viewer dapat membaca inventaris dan log. Menjalankan, menghentikan, dan menghapus container
memerlukan operator atau administrator. Detail koneksi, provisi, inspeksi host,
dan pemilihan gateway mengizinkan operator, administrator, dan mesin yang
terautentikasi. Konfigurasi ingress, rollback pengambilalihan, dan pemulihan memerlukan `admin`
atau `service_role`. Kredensial layanan hanya memberikan akses ke metode yang mengizinkannya.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Integrasi Kubernetes.

| Metode | Efek |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Menampilkan daftar pod |
| `getPod({name, namespace?})` | Satu pod |
| `deletePod({name, namespace?})` | Menghapus pod |
| `getPodLogs({name, namespace?, tail?})` | Mengambil bagian akhir log |
| `listDeployments({namespace?})` | Menampilkan daftar deployment |
| `scaleDeployment({name, replicas, namespace?})` | Mengatur skala |
| `restartDeployment({name, namespace?})` | Rolling restart |
| `listServices({namespace?})` | Menampilkan daftar layanan |
| `execInPod({pod, command, namespace?})` | Menjalankan perintah di dalam pod |

Dijalankan oleh `omnitron k8s ...`. Setiap metode memerlukan `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Kueri + streaming log.

| Metode | Efek |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Memfilter log |
| `getLogStats()` | Statistik ukuran + rotasi log per aplikasi |
| `getIngestionStats()` | Total yang masuk / dibuang dan kedalaman buffer |
| `streamLogs({app?, level?, search?, tail?, since?})` | Entri `tail` terakhir, dari yang terlama lebih dulu (default 100) |
| `readLocalLaunchLogs({app, ...})` | Membaca file peluncuran stdout/stderr lokal (`service_role`) |

`omnitron logs` memanggil `queryLogs` atau `streamLogs`. Perhatikan bahwa
filter teks lengkapnya adalah `search`, bukan `grep`, dan `streamLogs` merupakan
polling — metode ini mengembalikan halaman yang berakhir pada waktu sekarang, bukan
mempertahankan langganan tetap terbuka.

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
| Operasi bundel | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Latihan pengiriman peringatan](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Pemulihan stage pasif | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Pengiriman dan aktivasi sistem | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| Peningkatan | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Rollout backend terkelola | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Mencakup mekanisme bilah uptime yang digunakan aplikasi web untuk menggambar
bilah ketersediaan hijau/kuning/merah.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Otomasi Xec dan shell, digunakan bersama oleh Console, CLI, dan MCP lokal. Mulai Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun`, dan ID run stabil yang dihasilkan pemanggil berbagi satu kontrak eksekusi yang tahan lama. Semua metode memerlukan `admin`; sesi manusia divalidasi ulang di batas layanan. Mutasi harus mencatat intensi audit sebelum berlaku.

| Metode | Efek |
| ------ | ------ |
| `createPipeline(definition)` | Mendefinisikan pipeline |
| `updatePipeline({id, definition, expectedRevision})` | Mengganti definisi yang telah ditinjau secara kondisional, dengan mempertahankan ID dan riwayat run-nya |
| `getPipeline({id})` | Membaca satu pipeline, revisinya, dan kemampuan pembaruan kondisionalnya |
| `listPipelines()` | Menampilkan semua definisi terdaftar |
| `listWorkspace({project, stack?, limit?})` | Mengembalikan definisi dan ringkasan run historis untuk workspace yang dipilih. Definisi menggunakan target saat ini dan run menggunakan target yang dicatat saat admisi. |
| `deletePipeline({id})` | Menghapus pipeline |
| `prepareRun({runId, id, expectedRevision, params?})` | Menyimpan permintaan yang stabil tanpa mengeksekusinya |
| `startRun({runId, expectedDigest, params?})` | Mengklaim permintaan yang telah ditinjau satu kali, atau memulihkan tanda terima yang ada |
| `resumeRun({runId, expectedDigest, params?})` | Melanjutkan checkpoint yang telah ditinjau, mempertahankan pekerjaan yang selesai dan memblokir efek yang tidak pasti |
| `reconcileRun({runId})` | Memeriksa tanda terima peluncuran jarak jauh tanpa pengiriman, mempertahankan konvergensi target atau hasil yang tidak diketahui |
| `executePipeline({runId, id, expectedRevision, params?})` | Menyiapkan dan memulai melalui kontrak ID run stabil yang sama |
| `cancelRun({runId})` | Meminta pembatalan dan menunggu eksekusi yang dimiliki |
| `getRunStatus({runId})` | Satu run dengan output per langkah yang dibatasi dan diagnostik |
| `listRuns({pipelineId?, limit?})` | Ringkasan riwayat terbatas; mengecualikan output langkah dan parameter |
| `inspectPhysicalRestore({project, stack, ...})` | Memeriksa latihan pemulihan PostgreSQL fisik dan bukti yang tercatat |

Lihat [Otomasi Xec](./automation.md) untuk batas eksekusi, peninjauan revisi, pembatalan, dan pemulihan kegagalan. Langkah `kind: "release"` membawa `PipelineReleaseTarget`: proyek terdaftar, stack, aplikasi, identitas artefak produser, dan entri terkompilasi relatif terhadap paket. Pemilik residen yang terverifikasi menyediakan file yang dapat dieksekusi. Catatan `PipelineReleaseExecution` per percobaan menjaga bukti instalasi dan pemilik yang diamati tetap terpisah dari definisi yang disimpan. Lihat [langkah rilis yang disematkan](./automation.md#execute-a-pinned-release). Child process bukanlah sandbox untuk kode agen yang tidak tepercaya.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` khusus untuk admin: metode ini menangkap deklarasi bootstrap di dalam child process yang dibatasi dan menyimpan snapshot terakhir yang berhasil. Metode ini mengembalikan `refreshed` dan `failures` per aplikasi, serta mempertahankan metadata sebelumnya jika terjadi kegagalan. Operasi viewer `getTopology` dan `getTopologyWorkspace` melaporkan sumber deklarasi, waktu pengambilan, dan peringatan cakupan tanpa mengimpor kode bootstrap. Lihat [cakupan deklarasi](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` adalah operasi viewer eksplisit. Metode ini membandingkan hash arsip dan jumlah byte yang tersimpan dengan katalog rilis, melaporkan entry point terinstal yang dimodifikasi serta metadata build framework, dan tidak pernah membuat tanda terima peluncuran (launch receipt). Padanan node-nya, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, menerima kunci inventaris pemilik kanonis dan mengizinkan pembaca manusia serta identitas layanan klaster yang terautentikasi. Keduanya bersifat read-only, dibatasi, dan tidak disertakan dalam polling status. Lihat [bukti rilis](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` adalah operasi viewer. Metode ini mengembalikan pemeriksaan prasyarat bertanda waktu, perubahan yang direncanakan, dan cakupan yang belum terverifikasi secara eksplisit tanpa melakukan provisioning atau mengimpor bootstrap aplikasi. Nama konfigurasi yang diimpor di-resolve ke cakupan runtime yang sama dengan Start; laporannya mempertahankan nama proyek dan stack publik. Pembaca yang berjalan bersamaan berbagi satu inspeksi yang sedang berlangsung. Lihat [kesiapan sebelum mulai](./console.md#stacks).

Registri proyek dan stack menyediakan pemeriksaan rilis, operasi akun, kepemilikan infrastruktur, dan tanda terima siklus hidup per node.

| Kategori metode | Metode |
| --------------- | ------ |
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
| Migrasi dan pemulihan | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Deployment | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })`
khusus untuk admin. Tanpa `review`, metode ini menampilkan pratinjau muat ulang gateway working-tree lokal
untuk satu perubahan `lua/*.lua` di antara dua commit Git 40-karakter yang berbeda
terhadap checkout yang terpasang dan kontainer yang dipertahankan (`operation: 'reload'` atau
`'adopt'`). Meneruskan `retainedStop` (UUID v4 huruf kecil dari penghentian
`--keep-infrastructure` yang sedang selesai pada stack lokal yang dinonaktifkan) akan meninjau
gateway checkout dingin tanpa meluncurkan aplikasi (`savedStart: null`,
`launch: 'separate-review-required'`). Meneruskan digest `review` SHA-256 64-karakter yang dikembalikan
akan menerapkan transisi yang tepat tersebut dan mengaudit
`project.infrastructure.reload-gateway` (termasuk `retainedStop` jika ada)
tanpa mencatat jalur lokal, isi file, atau observasi worker.

`reviewGatewayPreparation` dan `retryPublishedApplications` (keduanya khusus untuk admin)
mengoordinasikan pemulihan yang telah ditinjau setelah unggahan gateway langsung ditolak.
`reviewGatewayPreparation` memverifikasi kedua pohon aplikasi yang terinstal, selector
langsung, generasi yang melayani (serving generation), dan bukti penolakan di bawah host lease, lalu mengembalikan
`{ gatewayReview }`. Meneruskan `gatewayReview` ke `retryPublishedApplications`
melakukan satu kali percobaan ulang khusus statis (static-only retry) tanpa menginstal ulang aplikasi, mengubah
selector, atau memuat ulang gateway.

`updateProject({ name, path })` mengubah lokasi terdaftar sambil mempertahankan
nama proyek, riwayat pendaftaran, pengaturan stack yang diaktifkan, dan namespace workspace.
Nama dasar (basename) direktori bukanlah permintaan penggantian nama. Hentikan stack yang sedang berjalan/mulai berjalan sebelum
memindahkan proyek ke direktori rilis lain. Konfigurasi dimuat ulang dari
jalur baru pada start berikutnya. Jalur yang ditolak membuat pendaftaran tidak berubah.
Gunakan direktori rilis yang imutabel untuk pembaruan; jika tidak, symlink `current` yang dapat berubah dapat
membuat definisi proses dan identitas paket terinstal tidak cocok.

Peran: semua operasi baca (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) dibatasi pada
`viewer`; `startStack`, `stopStack`, dan `resumeInstalledStack` pada `operator`; CRUD proyek
(`addProject`, `updateProject`, `removeProject`) dan CRUD stack
(`createStack`, `deleteStack`) pada `admin`. Mutasi target (`saveTopologyDraft`,
`planTopology`, `applyTopologyPlan`) juga memerlukan `admin`. Operasi ini menyimpan maksud target,
bukan konfigurasi deployment yang dapat dieksekusi. Lihat [kontrak workspace](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` dan
`stopStack({ project, stack, review?, keepInfrastructure? })` berbagi mode boolean ketat
yang sama. Jika dihilangkan atau bernilai `false`, kontainer stack akan dihapus setelah aplikasi
berhenti; jika `true`, kontainer beserta kepemilikannya dipertahankan. String, angka, dan `null`
tidak valid. Mode ini merupakan bagian dari digest peninjauan, rencana node, dan izin klaster
yang ditandatangani; mengubahnya akan membatalkan peninjauan. Tanda terima retensi yang terkonfirmasi mencatat
`keepInfrastructure: true`, `keptContainers`, dan daftar `removedContainers` yang kosong.
Properti publik `stopOperation.keepInfrastructure` membawa mode yang dipilih di seluruh muat ulang
halaman dan backend. Retensi mempertahankan pilihan rilis tetapi menonaktifkan startup
aplikasi otomatis, sama seperti penghentian penuh. Retensi tidak menambahkan jalur eksekusi
khusus administrator ataupun memberi viewer izin untuk melakukan mutasi.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD secret terenkripsi.

| Metode | Efek |
| ------ | ---- |
| `get({key})` | Dekripsi dan baca satu entri |
| `set({key, value})` | Enkripsi dan simpan |
| `delete({key})` | Hapus |
| `list()` | Daftar kunci (nilai disembunyikan) |
| `generate({key, bytes?, encoding?})` | Buat dan simpan secret acak tanpa mengembalikan plaintext-nya |
| `copy({from, to})` | Salin secret antarkunci vault tanpa mengekspos plaintext-nya |

Selalu dibatasi oleh peran `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Sinkronisasi status lintas daemon (antarlayanan, digunakan dalam
mode klaster).

| Metode | Efek |
| ------ | ---- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Tarik data sinkronisasi yang tertunda |
| `issueAlertDrill()` | Antrekan insiden pengujian bertanda pada worker untuk controller yang terautentikasi |
| `inspectAlertDrill(ticket)` | Baca bukti worker untuk tiket asli. Kedua metode drill memerlukan `service_role`. |
| `ackDrained({ids})` | Konfirmasikan apa yang telah diterima secara tahan lama (durable) oleh pemanggil |
| `getSyncStatus()` | Status sinkronisasi saat ini |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Baca satu halaman terbatas metrik historis yang dipertahankan; identitas admin atau layanan |
| `acknowledgeReconciliation({proofs})` | Selesaikan bukti yang dipertahankan terhadap bukti basis data yang terikat payload (khusus identitas layanan) |

`drainBuffer` dan `readUnverifiedMetrics` menerima administrator dan mesin yang terautentikasi. Hanya `service_role` yang dapat mengonfirmasi batch yang telah dikuras (drained) atau menyelesaikan bukti historis. Administrator memeriksa dan memperbaiki catatan melalui `OmnitronNodes.reconcileNodeMetrics` pada controller. Inspeksi adalah perilaku default. Teruskan `restore: true` untuk perbaikan. Controller mengikat setiap batch ke koneksi node yang terautentikasi. Semua peran baca Console dan mesin yang terautentikasi dapat memanggil `getSyncStatus`.

Replikasi produksi menggunakan koneksi mesh terautentikasi milik master untuk menarik
batch `drainBuffer` dari setiap slave. Master menyerap batch sebelum memanggil
`ackDrained`; entri yang tertunda tetap tersedia untuk dicoba ulang hingga dikonfirmasi.
Entri yang ditolak tetap berstatus tertunda. Entri yang dibuang secara permanen dicatat sebagai
error dan dikonfirmasi secara eksplisit.

Periksa entri yang tertunda, konfirmasi terakhir, keterjangkauan node, dan log mesh saat mendiagnosis replikasi. Pembacaan yang tidak tersedia berarti tidak diketahui (unknown), bukan backlog yang kosong.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Inventaris host.

| Metode | Efek |
| ------ | ---- |
| `getSnapshot({ fresh? }?)` | CPU host, memori, mount, antarmuka eksternal, kontainer, dan daemon yang sedang berjalan. Pembacaan baru (fresh read) menunggu satu pengumpulan bersama ketika snapshot yang di-cache sudah menua. |

Aplikasi web menggunakan ini untuk kartu info host.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Metode | Peran | Efek |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Statistik relay untuk pembaca yang berwenang dan peer mesin di master |
| `previewReset({ scope })` | `admin` | Pratinjau ukuran tabel yang terdampak (`TelemetryResetPreview`) dan terbitkan UUID peninjauan sekali pakai yang berlaku selama 2 menit |
| `resetHistory({ scope, review })` | `admin` | Verifikasi peninjauan yang terikat, kosongkan (*truncate*) tabel yang dipilih, dan commit tanda terima audit `telemetry.reset` dalam satu transaksi (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Cari `TelemetryResetResult` yang telah di-commit (atau `null`) setelah balasan konfirmasi yang hilang |

Worker menggunakan protokol `OmnitronSync` yang terautentikasi untuk replikasi log dan metrik; controller mengakui data yang telah di-commit (lihat [bukti replikasi](./cluster.md)).

Operasi reset memerlukan controller PostgreSQL dengan penyimpanan audit yang diaktifkan (worker/slave dan daemon khusus SQLite menolaknya). Setiap peninjauan terikat pada `userId`, `sessionId`, `scope` (`'metrics' | 'logs' | 'both'`), serta identitas basis data/tabel (`oid` dan `pg_relation_filenode`) pemanggil, kedaluwarsa setelah 120 detik, dan dikonsumsi sebelum eksekusi basis data dimulai.

DTO bersama dan penjaga tipe runtime (*runtime type guards*) diekspor dari `@omnitron-dev/omnitron/dto/services`: `ITelemetryResetService`, `TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`, `TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`, `isTelemetryReview`, `isTelemetryResetPreview`, dan `isTelemetryResetResult`. Lihat [`omnitron telemetry reset`](./cli.md#telemetry-reset) dan [Mereset riwayat telemetri](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Controller, worker, dan daemon mandiri melaporkan partisipasi mereka. Controller yang terdaftar juga melaporkan lease PostgreSQL-nya.

| Metode | Efek |
| --- | --- |
| `getClusterState()` | Otoritas, alasan, epoch persisten, kesegaran lease, leader yang diamati, dan jumlah peer |
| `stepDown()` | Turunkan status secara lokal dan lepaskan epoch controller ini |
| `isLeader()` | Apakah node ini memegang lease segar yang terkonfirmasi |

Semua operasi baca memerlukan viewer/operator/admin atau identitas layanan control-plane. Step-down memerlukan seorang administrator. Metode vote dan heartbeat anonim sebelumnya telah dihapus. Pengamatan lease bukanlah pagar (*fence*) untuk efek jarak jauh; lihat [koordinasi klaster](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Penyerapan + kueri trace terdistribusi.

| Metode | Efek |
| ------ | ------ |
| `ingestSpan(span)` | Kirim satu span |
| `ingestBatch({spans})` | Kirim banyak span |
| `getTrace({traceId})` | Satu trace |
| `queryTraces(filter)` | Filter berdasarkan layanan / operasi / durasi / tag / rentang waktu |
| `getServiceMap()` | Topologi pemanggilan layanan turunan |

## Ringkasan peran autentikasi {#auth-role-recap}

| Peran | Anggota | Kapabilitas umum |
| ----------- | ---------------------------------- | ------------------ |
| `viewer` | `viewer`, `operator`, `admin` | Inspeksi baca-saja |
| `operator` | `operator`, `admin` | Siklus hidup + penskalaan |
| `admin` | hanya `admin` | Eksekusi arbitrer, otomasi, SSH, shutdown, rahasia (*secrets*), perubahan peran |
| anonim | siapa saja dengan akses soket | `ping` dan endpoint masuk/sesi publik |

Metode pada layanan yang sama dapat memiliki peran yang berbeda:
- `OmnitronAuth.signIn` bersifat anonim; `OmnitronAuth.getActiveSessions` memerlukan pemanggil yang terautentikasi (`@Public({ auth: true })`), beroperasi pada identitas pemanggil itu sendiri — tidak dibatasi untuk admin.
- `OmnitronProject.listProjects` adalah viewer; `OmnitronProject.startStack` adalah operator; `OmnitronProject.deleteStack` adalah admin.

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

Kode yang sama berfungsi terhadap daemon jarak jauh dengan menukar URL (`tcp://server:9700`). `@omnitron-dev/omnitron/dto/services` juga mengekspor helper control-plane bersama termasuk `isLostRpcAcknowledgement` (membedakan kehilangan transport yang ambigu dari penolakan RPC yang terkonfirmasi), `LONG_REQUEST_TIMEOUT`, `FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`, `defaultProjectStarterNeeds`, `isProjectStarterNeeds`, dan `projectStarterOptions`.

### Deklarasi bootstrap khusus permintaan — `defineRequestOnly` {#define-request-only}

Ketika artefak bootstrap tersegel harus menerima permintaan pada offset port yang digeser sambil menunda tugas latar belakang yang menimbulkan efek samping hingga verifikasi eksplisit dilakukan, ekspor definisinya dengan `defineRequestOnly(input, spec)` dari `@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Fungsi ini menyaring modul khusus latar belakang tanpa port pendengar atau topologi yang terekspos, menerapkan `spec.portOffset`, dan menyegel hook siklus hidup sehingga pembaca metadata dan pemilik proses biasa tidak dapat secara tidak sengaja menjalankan worker yang ditunda.

## Anti-pola {#anti-patterns}

- **Memanggil metode mutasi melalui bidang TCP publik tanpa RBAC.** Metode tingkat operator mengubah status aplikasi — ekspos hanya di balik autentikasi yang tepat.
- **Panggilan berdurasi panjang pada RPC.** Beberapa metode (deploy, pemulihan cadangan) dapat berjalan selama beberapa menit — pilih pola fire-and-forget (mulai prosesnya; lakukan polling status) daripada menahan koneksi RPC dalam waktu lama.
- **Mengirim telemetri yang tidak terautentikasi ke daemon.** Worker terkelola menyimpan entri replikasi di dalam outbox mereka. Pantau pengiriman melalui node terdaftar dan tanda terima persistensinya.
- **Memperlakukan `OmnitronSync` sebagai API publik.** Ini adalah saluran internal antar-daemon. Bentuknya dapat berubah antar rilis tanpa pemberitahuan.

## Layanan rilis dan audit {#release-and-audit-services}

`OmnitronRelease` menyediakan `preflight`, `list`, `get`, `getLog`, `builds`, `getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode`, dan `deployments`. Operator dapat menggunakan `previewTests` untuk memeriksa pilihan pengujian pada revisi proyek yang diminta sebelum memulai build. Eksekusi build dan status artefak terpisah dari riwayat deployment. Lihat [Rilis dan verifikasi](./releases.md) untuk alur kerjanya.

`OmnitronAudit` mengekspos `available` dan `list`, keduanya dibatasi untuk administrator. Periksa ketersediaan sebelum menafsirkan hasil kosong sebagai bukti bahwa tidak ada operasi yang terjadi. Jejak audit mencatat siapa yang meminta perubahan control-plane beserta hasilnya.

## Administrasi Console dan SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Lihat [Akses Console](./access.md) untuk transaksi, audit, dan pencabutan.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Lihat [Ruang kerja SSH](./terminal.md) untuk kepemilikan, verifikasi host, dan I/O biner terbatas. Kedua layanan ini terdaftar di master; keduanya bukan API manajemen pengguna aplikasi.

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

## Layanan ruang kerja file {#file-workspace-services}

| File | ID layanan | Metode | Gerbang peran |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + sesi manusia aktif / CLI lokal tepercaya |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | identitas layanan mesh terautentikasi |

`OmnitronFiles` adalah API administrator khusus master: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Setiap panggilan memvalidasi ulang otoritas manusia; mutasi dan pembacaan konten memerlukan niat audit (*audit intent*).

`OmnitronFileNode.invoke` berjalan di setiap node dan hanya menerima protokol file bertipe v1 untuk peer layanan control-plane yang terautentikasi. Layanan ini mengimplementasikan akses OS, staging privat, dan tanda terima penulisan persisten. Ini bukan proxy RPC browser atau aplikasi. Lihat [Ruang kerja file](./files.md).

Operasi penghentian, pelanjutan, perutean, dan serah terima (*handoff*) penerima di `OmnitronProject` hanya menerima kredensial mesin yang terautentikasi. `stopStack` dan `resumeInstalledStack` mengoordinasikannya atas nama operator. Node memverifikasi kepemilikan dan admisi sebelum menerapkan efek. Tanda terima persisten mereka tersedia bagi controller setelah gangguan transport.

`OmnitronProject` juga mengoordinasikan migrasi PostgreSQL aditif yang ditinjau melalui enam metode (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`), mendelegasikan pembatasan penulis (*writer fencing*) dan persistensi hasil persisten ke layanan soket Unix lokal independen milik penerima `OmnitronPreservedDataOwner` (`serveMigrationDataOwner` dari `@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` juga mengekspos `markNotificationsRead` (dan `inboxFor` pada `notifications`) bersama `OmnitronAlerts.markNotificationsRead` untuk menyinkronkan tanda terima baca kotak masuk privat melalui Netron (`daemon.inbox_changed`). Mutasi kontainer pada `OmnitronInfra` menerima `ManagedContainerTarget` (`expectedContainerId`) sehingga tindakan yang usang tidak dapat bertindak pada kontainer yang telah dibuat ulang. Lihat [Migrasi PostgreSQL aditif yang ditinjau](./migrations.md#reviewed-additive-postgres-migrations).

## Lihat juga {#see-also}

- [Daemon](./daemon.md) — layanan `OmnitronDaemon` + model autentikasi
- [Arsitektur](./architecture.md) — tempat layanan-layanan ini berada
- [CLI](./cli.md) — sebagian besar perintah memetakan langsung ke satu metode di sini
- [Console](./console.md) — webapp menggunakan layanan yang sama

---
sidebar_position: 6
id: "id/omnitron/services-reference"
slug: "/id/docs/omnitron/services-reference"
title: "Referensi layanan"
description: "Setiap layanan RPC yang diekspos oleh daemon — nama, metode, dan peran."
locale: "id"
canonicalId: "omnitron/services-reference"
canonicalSha256: "6779cee7f73337f9"
---

# Referensi layanan {#services-reference}

Lihat ID layanan dan jumlah metode publik untuk [sumber terindeks](../reference/api-index.mdx) di bawah ini. Peran, pembatasan transport, dan modul yang diaktifkan menentukan panggilan mana yang dapat dilakukan oleh klien. Administrator lokal dan peer yang terdaftar menggunakan layanan yang berbeda untuk meninjau transfer flow. [Autentikasi daemon](./daemon.md#auth-flow)

Periksa ulang halaman ini dari root repositori situs web, dengan mengganti jalur contoh
menggunakan checkout sumber Omni yang Anda peroleh secara terpisah:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Pemeriksaan ini membaca setiap kelas layanan beserta metode `@Public` miliknya sendiri dari daemon dan layanan kesehatan Titan yang diimpor, lalu membandingkannya dengan tabel. Lihat
[petunjuk checkout sumber](../community/contributing.md#work-on-the-documentation).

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
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (subscribe, unsubscribe, statistik) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | Pembacaan viewer dan perubahan inventaris operator |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Operator mempratinjau grafik dan mengajukan proposal ruang. Administrator mengelola aktivasi, pengiriman, dan tanda terima baca. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Administrator menyiapkan, mengundang, mencabut, mengirimkan, dan memeriksa tanda terima pengendali penerima. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Identitas layanan terdaftar dan admisi transfer untuk probe dan tanda terima peer. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | Inventaris viewer, kontrol kontainer operator, tindakan host dan gateway terbatas |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer untuk kueri log dan statistik, `service_role` untuk `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | Inventaris viewer, operasi bundel operator, perbaikan admin, latihan, dan transisi sistem |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Setiap operasi memeriksa identitas terdaftar, tanda tangan, atau bukti khusus seremoni miliknya. [Pemulihan pemilik](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + sesi manusia aktif / CLI lokal tepercaya |
| `project.rpc-service.ts` | `OmnitronProject` | 88 | Pembacaan dan peninjauan viewer, start/stop operator, administrator mengelola registrasi, muat ulang gateway lokal, migrasi PostgreSQL aditif yang ditinjau, dan protokol penerima kredensial mesin |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Inventaris viewer, pratinjau uji operator, log, build dan atestasi, pemangkasan dan penimpaan admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Administrator instans melalui soket Unix lokal privat. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Tindakan ruang operator, alat cakupan giliran (turn-scoped), dan adaptor yang terhubung secara lokal. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Pembacaan control-plane, perbaikan terbatas, dan operasi latihan khusus mesin |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (baca); operator/admin (ingesti) |

Partisipasi klaster diekspos pada pengendali, worker, dan daemon mandiri:

| File | ID layanan (Netron) | Metode | Gerbang peran |
| ---- | ------------------- | ------ | ------------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | pembacaan terautentikasi dan pengunduran diri (step-down) administrator |

Ditambah supervisor inti:

| File | ID layanan | Metode | Gerbang peran |
| ---- | ---------- | ------ | ------------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | campuran — lihat [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Daemon mengekspos fasad metrik yang dilindungi peran dan mengimpor layanan kesehatan Titan:

| File | ID layanan | Metode | Gerbang peran |
| ---- | ---------- | ------ | ------------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Pembacaan viewer/control-plane (termasuk `getStorageStatus`); `flush` operator/control-plane; `cleanup` dan `evictApp` admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | `live` dan `ready` publik, 5 metode terperinci memerlukan akses baca control-plane |

`OmnitronMetrics` memerlukan otorisasi untuk setiap metode. Gunakan `omnitron doctor` untuk memeriksa metode diagnostik mana yang diekspos oleh daemon tertentu ke koneksi yang tidak terautentikasi. Perintah tersebut melaporkan eksposur yang teramati sebagai `auth.anonymous-surface`.

## Konvensi penamaan {#naming-convention}

Sebagian besar ID layanan menggunakan bentuk PascalCase `Omnitron<Subsystem>` tanpa
akhiran versi. `Health@1.0.0` adalah pengecualiannya, dan tidak akan diganti
namanya: ID tersebut adalah bentuk berversi milik Netron sendiri, yang dideklarasikan oleh
`@omnitron-dev/titan-health` untuk setiap aplikasi yang mengimpor modul tersebut,
sehingga bukan wewenang omnitron untuk mengubahnya. Kueri layanan tersebut dengan
menyertakan akhirannya.

## Daftar yang dimuat `availableServices` {#what-availableservices-lists}

Ketika `query_interface` gagal, daemon mencatat ID yang memang dimilikinya.
Daftar tersebut merupakan **superset** dari halaman ini: aplikasi terkelola mendaftarkan
layanannya sendiri ke dalam registri Netron yang sama. Suatu aplikasi dapat
mendaftarkan `TransformWorker` bersama layanan milik daemon sendiri.
Sebuah nama dalam daftar tersebut bukanlah bukti adanya layanan daemon, dan ketiadaannya
dari halaman ini bukanlah bukti adanya celah.

Kueri layanan melalui mekanisme antarmuka standar Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI dan aplikasi web melakukan hal ini persis di balik layar. Antarmuka klien
bertipe (typed) dipublikasikan dari subjalur `@omnitron-dev/omnitron/dto/services`
(`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`,
`IOmnitronLogsService`, `IInfraService`); layanan lainnya dapat dikueri tanpa
tipe melalui `queryInterface(serviceId)`.

## Ringkasan per layanan {#per-service-summary}

Setiap subbagian mencantumkan metode yang dapat Anda panggil secara langsung. Untuk tipe
parameter dan nilai kembalian lengkapnya, lihat `src/services/<name>.rpc-service.ts`
dan tipe `src/shared/dto/` yang diimpornya.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Aturan peringatan + pengiriman untuk ambang batas yang ditentukan operator (metrik
melebihi nilai, aplikasi crash N kali, dll.).

| Metode | Efek |
| ------ | ---- |
| `getRules()` | Semua aturan peringatan |
| `createRule(...)` | Menentukan aturan baru |
| `updateRule({id, expectedRevision?, ...})` | Menambal (patch) aturan (`expectedRevision` opsional menjaga pengeditan bersamaan) |
| `deleteRule({id, expectedRevision?})` | Menghapus aturan (`AlertRuleTarget` dengan `expectedRevision` opsional) |
| `getEvents({ruleId?, status?, limit?})` | Peristiwa peringatan yang terpicu |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Menandai sebagai telah diakui |
| `getActiveAlerts({limit?, inboxFor?})` | Peringatan yang sedang aktif dan belum terselesaikan (berikan `inboxFor` untuk memproyeksikan status baca per pengguna) |
| `markNotificationsRead({inboxFor, ids})` | Menyimpan tanda terima baca kotak masuk peringatan per pengguna (`viewer`+) |
| `getSummary()` | Jumlah agregat (terbuka / diakui / terselesaikan) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Autentikasi pengguna, manajemen sesi, penerbitan JWT.

| Metode | Efek |
| ------ | ---- |
| `signIn(credentials)` | Memulai sesi; mengembalikan JWT + ID sesi |
| `validateToken({token})` | Memverifikasi JWT; mengembalikan klaim |
| `validateSession({sessionId})` | Memverifikasi ID sesi |
| `refreshSession({sessionId})` | Memperbarui masa berlaku sesi |
| `signOut({sessionId})` | Mengakhiri sesi |
| `getActiveSessions()` | Mencantumkan sesi aktif milik pemanggil sendiri |
| `changePassword({oldPassword, newPassword})` | Pengubahan kata sandi mandiri |

`signIn`, `validateToken`, `validateSession`, `refreshSession`, dan
`signOut` semuanya bersifat `allowAnonymous` (ID sesi / token adalah
kredensialnya). `getActiveSessions` dan `changePassword` adalah
`@Public({ auth: true })` — pemanggil terautentikasi mana pun, yang beroperasi pada
identitasnya sendiri (tidak dibatasi untuk admin).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Pencadangan, pemulihan, dan penjadwalan basis data.

| Metode | Efek |
| ------ | ---- |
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
| `listOperations()` | Tanda terima pencadangan dan pemulihan yang tertunda, termasuk cadangan tidak diketahui yang telah ditinjau |
| `getOperation({id})` | Membaca tanda terima operasi yang disimpan, atau `null` jika tidak ada |
| `cancelOperation({id, revision})` | Meminta pembatalan atas revisi operasi persis yang telah ditinjau |
| `reconcileOperation({id, revision})` | Memeriksa bukti eksekusi yang disimpan setelah kepemilikan backend hilang; tidak pernah memutar ulang efeknya |
| `acknowledgeUnknownBackup({id, revision, reason})` | Mencatat keputusan administrator untuk mengizinkan cadangan baru sambil mempertahankan hasil tidak diketahui dan pembatasan pemulihan; tersedia mulai 0.4.13 |

Digerakkan oleh perintah `omnitron backup`. Pembacaan (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) dibatasi pada
`viewer`; setiap mutasi memerlukan `admin`.

ID operasi mengidentifikasi satu percobaan;
menggunakannya kembali tidak akan mengeksekusi pencadangan atau pemulihan lagi. Baca tanda terima terbaru
sebelum pembatalan atau rekonsiliasi: revisi yang berubah akan ditolak. Pembatalan
dapat mengembalikan `cancelling` atau `unknown` selama penyelesaian belum dikonfirmasi, dan tidak
membatalkan penulisan basis data yang telah diterapkan oleh pemulihan. Rekonsiliasi mengamati
sumber daya eksekusi yang tercatat; ia tidak dapat menyimpulkan keberhasilan dari proses yang hilang atau
memutar ulang operasi yang belum dikonfirmasi. Peninjauan administratif mencatat aktor yang terautentikasi
dan revisi persisnya; ia tidak mensertifikasi arsip atau menghentikan eksekutor. Lihat
[peninjauan cadangan tidak diketahui](./cli.md#backup-unknown-review) untuk admisi daring/luring
dan persyaratan runtime yang kompatibel.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Akses kompatibilitas ke catatan operasi per-aplikasi warisan.

| Metode | Efek |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Menolak: gunakan alur kerja deployment rilis/stack |
| `rollback({app, deployedBy?})` | Menolak sebelum mutasi apa pun; pilih rilis sebelumnya melalui alur kerja stack |
| `getHistory({app?, limit?})` | Catatan operasi warisan yang dipertahankan; label bukan merupakan bukti artefak |
| `listDeployableApps()` | Daftar kosong: tidak ada eksekutor artefak per-aplikasi yang terpasang |

Label strategi historis dipertahankan sebagai permintaan yang tercatat, bukan bukti dari rollout yang diimplementasikan.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Penemuan target yang dikelola Omnitron di Docker dan SSH.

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
| `subscribe({channels, ...})` | Mendaftarkan subscriber; mengembalikan `subscriberId` |
| `unsubscribe()` | Menghapus langganan yang dimiliki oleh koneksi pemanggil |
| `getStats()` | Jumlah subscriber |

Ketiga metode menerima viewer. Publikasi bersifat internal pada daemon.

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

Operasi fleet lintas node: mendaftarkan node, drain, dan mengatur peran.

| Metode | Efek |
| ------ | ------ |
| `listNodes()` | Semua node terdaftar |
| `getNode({nodeId})` | Memeriksa satu node |
| `getSummary()` | Agregat kesehatan / jumlah |
| `registerNode(registration)` | Menambahkan node ke fleet |
| `removeNode({nodeId})` | Menghapus |
| `setRole({nodeId, role})` | Mempromosikan / menurunkan peran node |
| `drainNode({nodeId})` | Mengosongkan beban kerja dari sebuah node |

Operasi baca (`listNodes`, `getNode`, `getSummary`) dibatasi pada `viewer`;
mutasi (`registerNode`, `removeNode`, `setRole`, `drainNode`)
pada `operator`. Penjadwal mencatat keaktifan lokal terhadap pendaftarannya sendiri.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Pemeriksaan kesehatan aktif — menjalankan pemeriksaan HTTP / TCP / DB sesuai permintaan.

| Metode | Efek |
| ------ | ------ |
| `checkApp({appName, port?})` | Memeriksa satu aplikasi |
| `checkApps()` | Memeriksa setiap aplikasi |
| `checkInfrastructure()` | Memeriksa Postgres / Redis / dll. |
| `checkAll()` | Laporan kesehatan platform lengkap |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Inventaris infrastruktur yang telah disediakan, kontrol kontainer, dan ingress milik host.

| Metode | Efek |
| ------ | ------ |
| `getState()` | Status infrastruktur lengkap (kontainer, env, jaringan) |
| `listContainers()` | Semua kontainer yang dikelola |
| `getConnectionInfo({service})` | Host / port / kredensial yang teresolusi untuk layanan logis |
| `getContainerLogs({container, tail?})` | Mengambil bagian akhir log satu kontainer |
| `startContainer({container, expectedContainerId?})` | Memulai kontainer yang dikelola (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?})` | Menghentikan kontainer yang dikelola (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Menghapus kontainer yang dikelola (`ManagedContainerTarget`) |
| `reviewStack` | Memeriksa infrastruktur stack yang ada untuk dipertahankan tanpa melakukan rekonsiliasi |
| `provisionStack` / `inspectHostServices` | Merekonsiliasi atau memeriksa infrastruktur pada host eksekutor |
| `observeHostStartup` | Melakukan polling unit host terpilih tanpa membaca baris perintah, log, atau kredensial |
| `selectGatewayModule` | Memverifikasi dan memilih modul Lua yang telah ditinjau pada gateway yang dipertahankan di bawah penghentian penerima |
| `configureHostIngress` / `getHostIngress` | Mengonfigurasi kepemilikan ingress atau membaca status yang dikonfigurasi/diamati |
| `checkHostIngress` / `validateHostIngress` | Memeriksa perubahan yang diusulkan dan memvalidasi input publikasi |
| `applyHostIngress` / `removeHostIngress` | Memublikasikan atau menghapus ingress milik pemilik dengan pemeriksaan generasi |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Memulihkan pemilik atau membalikkan pengambilalihan menggunakan generasi yang diharapkan |
| `recoverHostIngress` | Memulihkan publikasi ingress yang terganggu |

Viewer dapat membaca inventaris dan log. Memulai, menghentikan, dan menghapus kontainer
memerlukan operator atau administrator. Detail koneksi, provisi, inspeksi host,
dan pemilihan gateway menerima operator, administrator, dan mesin yang terautentikasi.
Konfigurasi ingress, rollback pengambilalihan, dan pemulihan memerlukan `admin`
atau `service_role`. Kredensial layanan hanya memberikan akses ke metode yang menerimanya.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Integrasi Kubernetes.

| Metode | Efek |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Mencantumkan pod |
| `getPod({name, namespace?})` | Satu pod |
| `deletePod({name, namespace?})` | Menghapus pod |
| `getPodLogs({name, namespace?, tail?})` | Mengambil bagian akhir log |
| `listDeployments({namespace?})` | Mencantumkan deployment |
| `scaleDeployment({name, replicas, namespace?})` | Menskalakan |
| `restartDeployment({name, namespace?})` | Memulai ulang bergilir (rolling restart) |
| `listServices({namespace?})` | Mencantumkan layanan |
| `execInPod({pod, command, namespace?})` | Menjalankan perintah di dalam pod |

Digerakkan oleh `omnitron k8s ...`. Setiap metode memerlukan `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Kueri log + streaming.

| Metode | Efek |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Memfilter log |
| `getLogStats()` | Ukuran log per-aplikasi + statistik rotasi |
| `getIngestionStats()` | Total yang masuk / dibuang dan kedalaman buffer |
| `streamLogs({app?, level?, search?, tail?, since?})` | `tail` entri terakhir, dari yang terlama (default 100) |
| `readLocalLaunchLogs({app, ...})` | Membaca file peluncuran stdout/stderr lokal (`service_role`) |

`omnitron logs` memanggil `queryLogs` atau `streamLogs`. Perhatikan bahwa
filter teks lengkapnya adalah `search`, bukan `grep`, dan `streamLogs` merupakan
polling — ia mengembalikan satu halaman yang berakhir pada waktu sekarang, tidak mempertahankan
langganan terbuka.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Gunakan `OmnitronNodes` untuk memeriksa mesin terdaftar, meninjau riwayat kesehatannya, atau mengelola perangkat lunaknya. Lihat [Pengiriman dan pemulihan Linux](./cluster.md#linux-system-delivery) untuk urutan operasinya.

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
| Pemutakhiran | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Rollout backend terkelola | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Mencakup mekanisme uptime-bar yang digunakan webapp untuk menggambar
bilah ketersediaan hijau/kuning/merah.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Otomasi Xec dan shell, digunakan bersama oleh Console, CLI, dan MCP lokal. Sejak Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun`, dan ID eksekusi stabil yang dibuat pemanggil berbagi satu kontrak eksekusi yang tahan lama. Semua metode memerlukan `admin`; sesi manusia divalidasi ulang di batas layanan. Mutasi harus mencatat niat audit sebelum berlaku.

| Metode | Efek |
| ------ | ------ |
| `createPipeline(definition)` | Mendefinisikan pipeline |
| `updatePipeline({id, definition, expectedRevision})` | Mengganti definisi yang ditinjau secara kondisional, mempertahankan ID dan riwayat eksekusinya |
| `getPipeline({id})` | Membaca satu pipeline, revisinya, dan kapabilitas pembaruan kondisionalnya |
| `listPipelines()` | Mencantumkan semua definisi terdaftar |
| `listWorkspace({project, stack?, limit?})` | Mengembalikan definisi dan ringkasan eksekusi historis untuk workspace terpilih. Definisi menggunakan target saat ini dan eksekusi menggunakan target yang dicatat saat admisi. |
| `deletePipeline({id})` | Menghapus pipeline |
| `prepareRun({runId, id, expectedRevision, params?})` | Menyimpan permintaan stabil tanpa mengeksekusinya |
| `startRun({runId, expectedDigest, params?})` | Mengklaim permintaan yang ditinjau satu kali, atau memulihkan tanda terima yang sudah ada |
| `resumeRun({runId, expectedDigest, params?})` | Melanjutkan checkpoint yang ditinjau, mempertahankan pekerjaan yang selesai dan memblokir efek yang tidak pasti |
| `reconcileRun({runId})` | Memeriksa tanda terima peluncuran jarak jauh tanpa pengiriman, mempertahankan konvergensi target atau hasil yang tidak diketahui |
| `executePipeline({runId, id, expectedRevision, params?})` | Menyiapkan dan memulai melalui kontrak run-ID stabil yang sama |
| `cancelRun({runId})` | Meminta pembatalan dan menunggu eksekusi yang dimiliki |
| `getRunStatus({runId})` | Satu eksekusi dengan output per-langkah dan diagnostik yang dibatasi |
| `listRuns({pipelineId?, limit?})` | Ringkasan riwayat yang dibatasi; tidak menyertakan output langkah dan parameter |
| `inspectPhysicalRestore({project, stack, ...})` | Memeriksa latihan pemulihan PostgreSQL fisik dan bukti yang tercatat |

Lihat [Otomasi Xec](./automation.md) untuk batas eksekusi, peninjauan revisi, pembatalan, dan pemulihan kegagalan. Langkah `kind: "release"` membawa `PipelineReleaseTarget`: proyek terdaftar, stack, aplikasi, identitas artefak produser, dan entri terkompilasi relatif terhadap paket. Pemilik residen yang terverifikasi menyediakan file yang dapat dieksekusi. Catatan `PipelineReleaseExecution` per-upaya menjaga bukti instalasi dan pemilik yang diamati terpisah dari definisi yang tersimpan. Lihat [langkah rilis yang disematkan](./automation.md#execute-a-pinned-release). Proses anak bukan merupakan sandbox untuk kode agen yang tidak tepercaya.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` bersifat khusus admin: metode ini menangkap deklarasi *bootstrap* dalam *child process* yang dibatasi dan menyimpan *snapshot* terakhir yang berhasil. Metode ini mengembalikan `refreshed` dan `failures` per aplikasi, serta mempertahankan metadata sebelumnya jika terjadi kegagalan. Operasi pembaca (`viewer`) `getTopology` dan `getTopologyWorkspace` melaporkan sumber deklarasi, waktu pengambilan, dan peringatan cakupan tanpa mengimpor kode *bootstrap*. Lihat [cakupan deklarasi](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` adalah operasi `viewer` eksplisit. Metode ini membandingkan hash arsip yang dipertahankan dan jumlah byte dengan katalog rilis, melaporkan *entry point* terpasang yang dimodifikasi serta metadata build kerangka kerja, dan tidak pernah membuat tanda terima peluncuran. Padanannya di node, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, menerima kunci inventaris pemilik kanonik dan mengizinkan pembaca manusia serta identitas layanan klaster yang terautentikasi. Keduanya bersifat baca-saja, dibatasi, dan tidak disertakan dalam *polling* status. Lihat [bukti rilis](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` adalah operasi `viewer`. Metode ini mengembalikan pemeriksaan prasyarat berstempel waktu, perubahan yang direncanakan, dan cakupan yang belum terverifikasi secara eksplisit tanpa memprovisikan atau mengimpor *bootstrap* aplikasi. Nama konfigurasi yang diimpor diselesaikan ke cakupan *runtime* yang sama dengan Start; laporan mempertahankan nama proyek dan stack publik. Pembaca bersamaan berbagi satu inspeksi yang sedang berjalan. Lihat [kesiapan sebelum memulai](./console.md#stacks).

Registri proyek dan stack mengekspos pemeriksaan rilis, operasi akun, kepemilikan infrastruktur, dan tanda terima siklus hidup per node.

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
| Migrasi dan pemulihan | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Deployment | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, review? })`
bersifat khusus admin. Tanpa `review`, metode ini mempratinjau pemuatan ulang gateway pohon kerja lokal untuk satu perubahan `lua/*.lua` di antara dua commit Git 40 karakter yang berbeda terhadap checkout yang terpasang (*mounted*) dan kontainer yang dipertahankan (`operation: 'reload'` atau `'adopt'`). Meneruskan digest `review` SHA-256 64 karakter yang dikembalikan akan menerapkan transisi persis tersebut dan mengaudit `project.infrastructure.reload-gateway` tanpa mencatat path lokal, konten berkas, atau observasi worker.

`reviewGatewayPreparation` dan `retryPublishedApplications` (keduanya khusus admin)
mengoordinasikan pemulihan yang ditinjau setelah pengunggahan gateway langsung ditolak.
`reviewGatewayPreparation` memverifikasi kedua pohon aplikasi yang terpasang, selektor langsung, generasi yang melayani, dan bukti penolakan di bawah *host lease*, lalu mengembalikan `{ gatewayReview }`. Meneruskan `gatewayReview` ke `retryPublishedApplications` melakukan satu percobaan ulang khusus statis tanpa memasang ulang aplikasi, mengubah selektor, atau memuat ulang gateway.

`updateProject({ name, path })` mengubah lokasi terdaftar sambil mempertahankan nama proyek, riwayat pendaftaran, pengaturan stack yang diaktifkan, dan *namespace* ruang kerja. *Basename* direktori bukanlah permintaan penggantian nama. Hentikan stack yang sedang berjalan atau sedang dimulai sebelum memindahkan proyek ke direktori rilis lain. Konfigurasi dimuat ulang dari path baru pada saat mulai berikutnya. Path yang ditolak tidak mengubah pendaftaran. Gunakan direktori rilis yang bersifat *immutable* untuk pembaruan; symlink `current` yang dapat berubah (*mutable*) dapat menyebabkan definisi proses dan identitas paket terpasang menjadi tidak selaras.

Peran: semua operasi baca (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) memerlukan peran `viewer`; `startStack`, `stopStack`, dan `resumeInstalledStack` memerlukan `operator`; CRUD proyek (`addProject`, `updateProject`, `removeProject`) dan CRUD stack (`createStack`, `deleteStack`) memerlukan `admin`. Mutasi target (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) juga memerlukan `admin`. Operasi tersebut menyimpan intensi target, bukan konfigurasi deployment yang dapat dieksekusi. Lihat [kontrak ruang kerja](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` dan
`stopStack({ project, stack, review?, keepInfrastructure? })` berbagi mode boolean ketat yang sama. Jika dihilangkan atau bernilai `false`, kontainer stack dihapus setelah aplikasi berhenti; jika `true`, kontainer beserta kepemilikannya tetap dipertahankan. String, angka, dan `null` tidak valid. Mode ini merupakan bagian dari digest tinjauan, rencana node, dan izin klaster yang ditandatangani; mengubahnya akan membatalkan validitas tinjauan. Tanda terima retensi yang dikonfirmasi mencatat `keepInfrastructure: true`, `keptContainers`, dan daftar `removedContainers` yang kosong. Nilai publik `stopOperation.keepInfrastructure` membawa mode yang dipilih di seluruh pemuatan ulang halaman dan backend. Retensi mempertahankan pilihan rilis tetapi menonaktifkan startup aplikasi otomatis, sama seperti penghentian penuh. Opsi ini tidak menambahkan jalur eksekusi khusus administrator ataupun memberi izin mutasi kepada *viewer*.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD rahasia terenkripsi.

| Metode | Efek |
| ------ | ------ |
| `get({key})` | Mendekripsi dan membaca satu entri |
| `set({key, value})` | Mengenkripsi dan menyimpan |
| `delete({key})` | Menghapus |
| `list()` | Mencantumkan kunci (nilai disembunyikan) |
| `generate({key, bytes?, encoding?})` | Menghasilkan dan menyimpan rahasia acak tanpa mengembalikan *plaintext*-nya |
| `copy({from, to})` | Menyalin rahasia antar kunci vault tanpa mengekspos *plaintext*-nya |

Selalu dibatasi oleh peran `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Sinkronisasi status lintas daemon (*service-to-service*, digunakan dalam mode klaster).

| Metode | Efek |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Mengambil data sinkronisasi yang tertunda |
| `issueAlertDrill()` | Mengantrekan insiden uji bertanda di worker untuk controller yang terautentikasi |
| `inspectAlertDrill(ticket)` | Membaca bukti worker untuk tiket asli. Kedua metode latihan memerlukan `service_role`. |
| `ackDrained({ids})` | Mengakui data yang telah diambil secara persisten oleh pemanggil |
| `getSyncStatus()` | Status sinkronisasi saat ini |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Membaca halaman terbatas dari metrik historis yang dipertahankan; identitas admin atau layanan |
| `acknowledgeReconciliation({proofs})` | Menyelesaikan bukti yang dipertahankan terhadap bukti basis data yang terikat payload (khusus identitas layanan) |

`drainBuffer` dan `readUnverifiedMetrics` menerima administrator dan mesin yang terautentikasi. Hanya `service_role` yang dapat mengakui batch yang telah dikuras atau menyelesaikan bukti historis. Administrator memeriksa dan memperbaiki rekaman melalui `OmnitronNodes.reconcileNodeMetrics` di controller. Pemeriksaan adalah perilaku default. Teruskan `restore: true` untuk melakukan perbaikan. Controller mengikat setiap batch ke koneksi node yang terautentikasi. Semua peran baca Console dan mesin yang terautentikasi dapat memanggil `getSyncStatus`.

Replikasi produksi menggunakan koneksi mesh terautentikasi milik master untuk menarik batch `drainBuffer` dari setiap slave. Master menyerap batch sebelum memanggil `ackDrained`; entri yang tertunda tetap tersedia untuk dicoba ulang hingga diakui. Entri yang ditolak tetap tertunda. Entri yang dibuang secara permanen dicatat sebagai error dan diakui secara eksplisit.

Periksa entri yang tertunda, pengakuan terakhir, keterjangkauan node, dan log mesh saat mendiagnosis replikasi. Pembacaan yang tidak tersedia berarti tidak diketahui, bukan backlog kosong.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Inventaris host.

| Metode | Efek |
| ------ | ------ |
| `getSnapshot({ fresh? }?)` | CPU host, memori, mount, antarmuka eksternal, kontainer, dan daemon yang sedang berjalan. Pembacaan baru menunggu satu pengumpulan bersama ketika *snapshot* yang di-cache sudah usang. |

Aplikasi web menggunakan metode ini untuk kartu info host.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

`getRelayStats()` mengembalikan statistik relay kepada pembaca yang berwenang dan rekan mesin di master. Worker menggunakan protokol `OmnitronSync` yang terautentikasi untuk replikasi log dan metrik. Controller mengakui data yang telah di-commit. Lihat [bukti replikasi](./cluster.md).

Administrator memeriksa tabel yang terpengaruh dengan `previewReset({ scope })` dan mengonfirmasi dengan `resetHistory({ scope, review })`. Pengontrol menyimpan tanda terima dalam transaksi yang sama. Ambil tanda terima dengan `resetReceipt({ scope, review })`. [`omnitron telemetry reset`](./cli.md#telemetry-reset)

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Controller, worker, dan daemon mandiri melaporkan partisipasinya. Controller yang terdaftar juga melaporkan *lease* PostgreSQL-nya.

| Metode | Efek |
| --- | --- |
| `getClusterState()` | Otoritas, alasan, epoch persisten, kesegaran *lease*, pemimpin yang teramati, dan jumlah rekan |
| `stepDown()` | Menurunkan status secara lokal dan melepaskan epoch controller ini |
| `isLeader()` | Apakah node ini memegang *lease* segar yang terkonfirmasi |

Semua operasi baca memerlukan viewer/operator/admin atau identitas layanan bidang kontrol.
Penurunan status (*step-down*) memerlukan administrator. Metode pemungutan suara dan *heartbeat* anonim sebelumnya telah dihapus. Observasi *lease* bukanlah *fence* untuk efek jarak jauh; lihat [koordinasi klaster](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Penyerapan + kueri *trace* terdistribusi.

| Metode | Efek |
| ------ | ------ |
| `ingestSpan(span)` | Mengirim satu span |
| `ingestBatch({spans})` | Mengirim banyak span |
| `getTrace({traceId})` | Satu *trace* |
| `queryTraces(filter)` | Memfilter berdasarkan layanan / durasi / status / rentang waktu |
| `getServiceMap()` | Topologi panggilan layanan turunan |

## Ringkasan peran auth {#auth-role-recap}

| Peran       | Anggota                            | Kemampuan umum |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Inspeksi baca-saja |
| `operator`  | `operator`, `admin`                | Siklus hidup + penskalaan |
| `admin`     | `admin` saja                       | Eksekusi arbitrer, otomatisasi, SSH, pematian, rahasia, perubahan peran |
| anonymous   | siapa pun dengan akses soket       | `ping` dan endpoint masuk/sesi publik |

Metode pada layanan yang sama dapat memiliki peran yang berbeda:
- `OmnitronAuth.signIn` bersifat anonim;
  `OmnitronAuth.getActiveSessions` memerlukan pemanggil yang terautentikasi
  (`@Public({ auth: true })`), beroperasi pada identitas pemanggil sendiri
  — tidak dibatasi untuk admin.
- `OmnitronProject.listProjects` memerlukan peran viewer;
  `OmnitronProject.startStack` memerlukan peran operator; `OmnitronProject.deleteStack`
  memerlukan peran admin.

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

Kode yang sama berfungsi untuk daemon jarak jauh dengan mengganti URL-nya
(`tcp://server:9700`).

### Deklarasi bootstrap khusus permintaan — `defineRequestOnly` {#define-request-only}

Ketika artefak bootstrap tersegel harus menerima permintaan pada offset port yang digeser
sambil menunda tugas latar belakang yang memiliki efek samping hingga verifikasi eksplisit,
ekspor definisinya menggunakan `defineRequestOnly(input, spec)` dari
`@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Fungsi ini
menyaring modul khusus latar belakang tanpa port listener atau topologi yang terekspos,
menerapkan `spec.portOffset`, serta menyegel hook siklus hidup sehingga pembaca metadata dan
pemilik proses biasa tidak dapat secara tidak sengaja menjalankan worker yang ditunda.

## Anti-pola {#anti-patterns}

- **Memanggil metode mutasi melalui bidang TCP publik tanpa
  RBAC.** Metode tingkat operator mengubah status aplikasi — ekspos hanya
  di balik autentikasi yang tepat.
- **Panggilan berdurasi lama pada RPC.** Beberapa metode (deploy, pemulihan
  cadangan) dapat berjalan selama beberapa menit — pilih pola fire-and-forget
  (mulai eksekusi; lakukan polling status) daripada mempertahankan RPC dalam waktu lama.
- **Mengirim telemetri yang tidak terautentikasi ke daemon.** Worker terkelola menyimpan entri replikasi di outbox mereka. Pantau pengiriman melalui node terdaftar dan tanda terima persistensinya.
- **Memperlakukan `OmnitronSync` sebagai API publik.** Layanan ini adalah jalur internal
  antar-daemon. Bentuknya dapat berubah di antara rilis tanpa
  pemberitahuan.

## Layanan rilis dan audit {#release-and-audit-services}

`OmnitronRelease` menyediakan `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode`, dan
`deployments`. Operator dapat menggunakan `previewTests` untuk memeriksa pilihan pengujian pada
revisi proyek yang diminta sebelum memulai build. Eksekusi build dan status artefak terpisah dari riwayat
deployment. Lihat [Rilis dan verifikasi](./releases.md) untuk alur kerjanya.

`OmnitronAudit` mengekspos `available` dan `list`, keduanya dibatasi hanya untuk administrator.
Periksa ketersediaannya sebelum menafsirkan hasil kosong sebagai bukti bahwa tidak ada
operasi yang terjadi. Jejak audit mencatat siapa yang meminta perubahan control-plane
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
| `OmnitronFlows` (13) | `catalog`, `preview`, `list`, `get`, `save`, `submitProposal`, `activate`, `deactivate`, `submitEvent`, `history`, `retryDelivery`, `notifications`, `markNotificationsRead` |
| `OmnitronFlowReviews` (5) | `prepare`, `invite`, `revoke`, `incomingReceipt`, `deliver` |
| `OmnitronFlowReviewPeer` (2) | `probe`, `receive` |
| `OmnitronStudio` (18) | `list`, `thread`, `send`, `createTeam`, `configureTeam`, `addMember`, `retireMember`, `post`, `writeNote`, `flowProposal`, `teamTool`, `cancel`, `adapters`, `connectAdapter`, `nextTurn`, `heartbeat`, `finishTurn`, `disconnectAdapter` |


## Layanan ruang kerja berkas {#file-workspace-services}

| Berkas | ID Layanan | Metode | Gerbang peran |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + sesi manusia aktif / CLI lokal tepercaya |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | identitas layanan mesh terautentikasi |

`OmnitronFiles` adalah API administrator khusus master: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Setiap panggilan memvalidasi ulang otoritas manusia; mutasi dan pembacaan konten memerlukan tujuan audit.

`OmnitronFileNode.invoke` berjalan di setiap node dan hanya menerima protokol berkas bertipe v1 untuk peer layanan control-plane yang terautentikasi. Layanan ini mengimplementasikan akses OS, staging privat, dan tanda terima penulisan yang tahan lama. Layanan ini bukan proxy RPC browser atau aplikasi. Lihat [Ruang kerja berkas](./files.md).


Operasi penghentian penerima, pelanjutan, perutean, dan serah terima pada `OmnitronProject` hanya menerima kredensial mesin yang terautentikasi.
`stopStack` dan `resumeInstalledStack` mengoordinasikannya atas nama operator.
Node memverifikasi kepemilikan dan admisi sebelum menerapkan efek. Tanda terima tahan lamanya
tersedia bagi pengontrol setelah terjadinya gangguan transpor.

`OmnitronProject` juga mengoordinasikan migrasi PostgreSQL aditif yang ditinjau
melalui enam metode (`planPreservedMigration`, `preservedMigrationEnrollment`,
`reviewPreservedMigration`, `applyPreservedMigration`,
`preservedMigrationStatus`, `receivePreservedMigration`), mendelegasikan pembatasan penulis
dan persistensi hasil yang tahan lama ke layanan Unix-socket lokal independen milik penerima
`OmnitronPreservedDataOwner` (`serveMigrationDataOwner`
dari `@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` juga
mengekspos `markNotificationsRead` (dan `inboxFor` pada `notifications`) bersama
`OmnitronAlerts.markNotificationsRead` untuk menyinkronkan tanda terima baca kotak masuk privat
melalui Netron (`daemon.inbox_changed`). Mutasi kontainer pada
`OmnitronInfra` menerima `ManagedContainerTarget` (`expectedContainerId`) sehingga
tindakan usang tidak dapat beroperasi pada kontainer yang telah dibuat ulang. Lihat
[Migrasi PostgreSQL aditif yang ditinjau](./migrations.md#reviewed-additive-postgres-migrations).

## Lihat juga {#see-also}

- [Daemon](./daemon.md) — layanan `OmnitronDaemon` + model autentikasi
- [Arsitektur](./architecture.md) — tempat layanan-layanan ini berada
- [CLI](./cli.md) — sebagian besar perintah dipetakan langsung ke satu metode di sini
- [Console](./console.md) — aplikasi web menggunakan layanan yang sama

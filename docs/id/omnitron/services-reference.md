---
sidebar_position: 6
id: "id/omnitron/services-reference"
slug: "/id/docs/omnitron/services-reference"
title: "Referensi layanan"
description: "Setiap layanan RPC yang diekspos oleh daemon — nama, metode, dan peran."
locale: "id"
canonicalId: "omnitron/services-reference"
canonicalSha256: "a162dfba300fcc2b"
---

# Referensi layanan {#services-reference}

Periksa ID layanan dan jumlah metode publik untuk [sumber terindeks](../reference/api-index.mdx) di bawah ini. Peran, pembatasan transport, dan modul yang diaktifkan menentukan panggilan apa saja yang dapat dilakukan oleh klien. Administrator lokal dan peer yang terdaftar menggunakan layanan yang berbeda untuk meninjau transfer alur. [Autentikasi daemon](./daemon.md#auth-flow)

Periksa ulang halaman ini dari root repositori situs web, dengan mengganti jalur sampel
menggunakan checkout sumber Omni yang Anda peroleh secara terpisah:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Pemeriksaan ini membaca setiap kelas layanan beserta metode `@Public` miliknya sendiri dari daemon dan layanan kesehatan Titan yang diimpor, lalu membandingkannya dengan tabel. Lihat
[petunjuk checkout sumber](../community/contributing.md#work-on-the-documentation).

## Indeks cepat {#quick-index}

| Berkas | ID layanan (Netron) | Metode | Batasan peran (umum) |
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
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (subscribe, unsubscribe, stats) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | Pembacaan oleh viewer dan perubahan inventaris oleh operator |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Operator mempratinjau grafik dan mengajukan proposal ruang. Administrator mengelola aktivasi, pengiriman, dan tanda terima baca. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Administrator menyiapkan, mengundang, mencabut, mengirim, dan memeriksa tanda terima controller penerima. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Identitas layanan terdaftar dan admisi transfer untuk pemeriksaan peer dan tanda terima. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | Inventaris viewer, kontrol kontainer operator, tindakan host dan gateway terbatas |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer untuk kueri log dan statistik, `service_role` untuk `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | Inventaris viewer, operasi bundel operator, perbaikan admin, latihan, dan transisi sistem |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Setiap operasi memeriksa identitas terdaftar, tanda tangan, atau bukti khusus seremoni. [Pemulihan pemilik](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + sesi manusia aktif / CLI lokal tepercaya |
| `project.rpc-service.ts` | `OmnitronProject` | 88 | Viewer membaca dan meninjau, operator memulai/menghentikan, administrator mengelola pendaftaran, pemuatan ulang gateway lokal, migrasi PostgreSQL aditif yang telah ditinjau, dan protokol penerima kredensial mesin |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Inventaris viewer, pratinjau pengujian operator, log, build dan atestasi, pemangkasan admin dan penimpaan |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Administrator instans melalui soket Unix lokal privat. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Tindakan ruang operator, alat berskop giliran, dan adaptor yang terhubung secara lokal. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Pembacaan control-plane, perbaikan terbatas, dan operasi latihan khusus mesin |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (baca); operator/admin (ingesti) |

Partisipasi kluster diekspos pada controller, worker, dan daemon mandiri:

| Berkas | ID layanan (Netron) | Metode | Batasan peran |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | pembacaan terautentikasi dan pengunduran diri administrator |

Ditambah supervisor inti:

| Berkas | ID layanan | Metode | Batasan peran |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | campuran — lihat [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Daemon mengekspos fasad metriknya yang dilindungi peran dan mengimpor layanan kesehatan Titan:

| Berkas | ID layanan | Metode | Batasan peran |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Pembacaan viewer/control-plane (termasuk `getStorageStatus`); `flush` oleh operator/control-plane; `cleanup` dan `evictApp` oleh admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | `live` dan `ready` bersifat publik, 5 metode terperinci memerlukan akses baca control-plane |

`OmnitronMetrics` memerlukan otorisasi untuk setiap metode. Gunakan `omnitron doctor` untuk memeriksa metode diagnostik mana yang diekspos oleh daemon tertentu ke koneksi yang tidak terautentikasi. Perintah tersebut melaporkan eksposur yang teramati sebagai `auth.anonymous-surface`.

## Konvensi penamaan {#naming-convention}

Sebagian besar ID layanan menggunakan bentuk PascalCase `Omnitron<Subsystem>` tanpa
akhiran versi. `Health@1.0.0` merupakan pengecualian, dan tidak akan
diganti namanya: ID tersebut adalah bentuk berversi milik Netron sendiri, yang dideklarasikan oleh
`@omnitron-dev/titan-health` untuk setiap aplikasi yang mengimpor
modul tersebut, sehingga bukan wewenang omnitron untuk mengubahnya. Lakukan kueri dengan menyertakan akhiran tersebut.

## Daftar yang dimuat `availableServices` {#what-availableservices-lists}

Ketika `query_interface` gagal, daemon mencatat ID yang dimilikinya.
Daftar tersebut adalah **superset** dari halaman ini: aplikasi terkelola mendaftarkan
layanannya sendiri ke dalam registri Netron yang sama. Sebuah aplikasi dapat
mendaftarkan `TransformWorker` bersama layanan milik daemon sendiri.
Suatu nama dalam daftar itu bukanlah bukti bahwa ia layanan daemon, dan ketiadaannya
dari halaman ini bukanlah bukti adanya kekurangan.

Lakukan kueri layanan melalui mekanisme antarmuka standar Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI dan aplikasi web melakukan hal yang sama di balik layar. Antarmuka klien bertipe
dipublikasikan dari subjalur `@omnitron-dev/omnitron/dto/services`
(`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`,
`IOmnitronLogsService`, `IInfraService`); layanan lainnya dapat dikueri
tanpa tipe melalui `queryInterface(serviceId)`.

## Ringkasan per layanan {#per-service-summary}

Setiap subbagian mencantumkan metode yang dapat Anda panggil secara langsung. Untuk tipe parameter
dan nilai kembali yang lengkap, rujuk `src/services/<name>.rpc-service.ts`
dan tipe `src/shared/dto/` yang diimpornya.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Aturan peringatan + pengiriman untuk ambang batas yang ditentukan operator (metrik
melebihi nilai, aplikasi mengalami crash N kali, dll.).

| Metode | Efek |
| ------ | ------ |
| `getRules()` | Semua aturan peringatan |
| `createRule(...)` | Tentukan aturan baru |
| `updateRule({id, expectedRevision?, ...})` | Tambal aturan (`expectedRevision` opsional menjaga pengeditan bersamaan) |
| `deleteRule({id, expectedRevision?})` | Hapus aturan (`AlertRuleTarget` dengan `expectedRevision` opsional) |
| `getEvents({ruleId?, status?, limit?})` | Peristiwa peringatan yang terpicu |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Tandai sebagai telah diakui |
| `getActiveAlerts({limit?, inboxFor?})` | Peringatan yang sedang aktif dan belum terselesaikan (berikan `inboxFor` untuk memproyeksikan status baca per pengguna) |
| `markNotificationsRead({inboxFor, ids})` | Simpan tanda terima baca kotak masuk peringatan per pengguna (`viewer`+) |
| `getSummary()` | Jumlah agregat (open / acknowledged / resolved) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Autentikasi pengguna, manajemen sesi, penerbitan JWT.

| Metode | Efek |
| ------ | ------ |
| `signIn(credentials)` | Mulai sesi; mengembalikan JWT + ID sesi |
| `validateToken({token})` | Verifikasi JWT; mengembalikan klaim |
| `validateSession({sessionId})` | Verifikasi ID sesi |
| `refreshSession({sessionId})` | Perbarui kedaluwarsa sesi |
| `signOut({sessionId})` | Hapus sesi |
| `getActiveSessions()` | Daftarkan sesi aktif milik pemanggil sendiri |
| `changePassword({oldPassword, newPassword})` | Pengubahan kata sandi mandiri |

`signIn`, `validateToken`, `validateSession`, `refreshSession`, dan
`signOut` semuanya bersifat `allowAnonymous` (ID sesi / token merupakan
kredensialnya). `getActiveSessions` dan `changePassword` bersifat
`@Public({ auth: true })` — pemanggil terautentikasi mana pun, beroperasi pada
identitasnya sendiri (tidak dibatasi oleh peran admin).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Pencadangan basis data, pemulihan, penjadwalan.

| Metode | Efek |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Pencadangan sekali jalan untuk satu basis data |
| `createArtifactBackup({project, stack, kind, bucket?})` | Ambil `storage-objects` (bucket eksplisit) atau `tor-keys` milik satu stack |
| `createAllBackups(...)` | Cadangkan setiap basis data yang terdaftar |
| `createFullBackup(...)` | Pencadangan penuh termasuk status non-basis data |
| `listBackups({database?})` | Daftarkan cadangan yang tersedia |
| `restoreBackup({backupId, operationId?})` | Pulihkan dari cadangan |
| `deleteBackup({backupId})` | Hapus berkas cadangan |
| `setSchedule({database, cron})` | Konfigurasikan pencadangan berulang |
| `getSchedule({database})` | Baca jadwal saat ini |
| `listSchedules()` | Setiap jadwal yang dikonfigurasi |
| `getBackupStatus()` | Anggaran transfer basis data efektif, hasil jadwal, eksekusi berikutnya, dan cakupan stack |
| `removeSchedule({database})` | Hapus jadwal |
| `listOperations()` | Tanda terima pencadangan dan pemulihan yang tertunda, termasuk cadangan unknown yang telah ditinjau |
| `getOperation({id})` | Baca tanda terima operasi yang tersimpan, atau `null` jika tidak ada |
| `cancelOperation({id, revision})` | Minta pembatalan atas revisi operasi yang ditinjau secara persis |
| `reconcileOperation({id, revision})` | Periksa bukti eksekusi yang tersimpan setelah kepemilikan backend hilang; jangan pernah memutar ulang efeknya |
| `acknowledgeUnknownBackup({id, revision, reason})` | Catat keputusan administrator untuk mengizinkan cadangan baru sambil mempertahankan hasil unknown dan pembatasan pemulihan; tersedia mulai 0.4.13 |

Digerakkan oleh perintah `omnitron backup`. Pembacaan (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) dibatasi pada
`viewer`; setiap mutasi memerlukan `admin`.

Satu ID operasi mengidentifikasi satu kali percobaan;
menggunakannya kembali tidak akan mengeksekusi pencadangan atau pemulihan lagi. Baca tanda terima terbaru
sebelum pembatalan atau rekonsiliasi: revisi yang telah berubah akan ditolak. Pembatalan
dapat mengembalikan `cancelling` atau `unknown` selama penyelesaian belum terkonfirmasi, dan tidak
membatalkan penulisan basis data yang sudah diterapkan oleh pemulihan. Rekonsiliasi mengamati
sumber daya eksekusi yang tercatat; ia tidak dapat menyimpulkan keberhasilan dari proses yang hilang atau
memutar ulang operasi yang belum terkonfirmasi. Tinjauan administratif mencatat aktor yang terautentikasi
dan revisi persisnya; ia tidak mensertifikasi arsip atau menghentikan eksekutor. Lihat
[tinjauan cadangan unknown](./cli.md#backup-unknown-review) untuk admisi daring/luring
dan persyaratan runtime yang kompatibel.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Akses kompatibilitas ke rekaman operasi per aplikasi lama.

| Metode | Efek |
| ------ | ---- |
| `deployApp({app, version, strategy?, deployedBy?})` | Menolak: gunakan alur kerja deployment rilis/stack |
| `rollback({app, deployedBy?})` | Menolak sebelum terjadi mutasi apa pun; pilih rilis sebelumnya melalui alur kerja stack |
| `getHistory({app?, limit?})` | Rekaman operasi lama yang dipertahankan; label bukan merupakan bukti artifak |
| `listDeployableApps()` | Daftar kosong: tidak ada eksekutor artifak per aplikasi yang terpasang |

Label strategi historis dipertahankan sebagai permintaan yang tercatat, bukan bukti rollout yang diimplementasikan.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Penemuan target yang dikelola Omnitron di seluruh Docker dan SSH.

| Metode | Efek |
| ------ | ---- |
| `discoverContainers()` | Pindai Docker lokal |
| `discoverNodes({hosts})` | Pindai host yang diberikan melalui SSH |
| `scanAll()` | Pemindaian gabungan |

Digunakan oleh `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Bus event lintas proses melalui Netron. Aplikasi web berlangganan di sini untuk
pembaruan UI secara langsung.

| Metode | Efek |
| ------ | ---- |
| `subscribe({channels, ...})` | Daftarkan pelanggan; mengembalikan `subscriberId` |
| `unsubscribe()` | Hapus langganan yang dimiliki oleh koneksi pemanggil |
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

Operasi armada lintas node: mendaftarkan node, mengosongkan (drain), menetapkan peran.

| Metode | Efek |
| ------ | ---- |
| `listNodes()` | Semua node yang terdaftar |
| `getNode({nodeId})` | Periksa satu node |
| `getSummary()` | Kesehatan / jumlah agregat |
| `registerNode(registration)` | Tambahkan node ke armada |
| `removeNode({nodeId})` | Hapus |
| `setRole({nodeId, role})` | Promosikan / turunkan peran node |
| `drainNode({nodeId})` | Kosongkan beban kerja dari node |

Operasi baca (`listNodes`, `getNode`, `getSummary`) dibatasi untuk `viewer`;
mutasi (`registerNode`, `removeNode`, `setRole`, `drainNode`)
untuk `operator`. Penjadwal mencatat keaktifan (liveness) lokal terhadap pendaftarannya sendiri.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Pemeriksaan kesehatan aktif — menjalankan pemeriksaan HTTP / TCP / DB sesuai permintaan.

| Metode | Efek |
| ------ | ---- |
| `checkApp({appName, port?})` | Periksa satu aplikasi |
| `checkApps()` | Periksa setiap aplikasi |
| `checkInfrastructure()` | Periksa Postgres / Redis / dll. |
| `checkAll()` | Laporan kesehatan platform lengkap |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Inventaris infrastruktur yang telah diprovisikan, kontrol kontainer, dan ingress milik host.

| Metode | Efek |
| ------ | ---- |
| `getState()` | Status infrastruktur lengkap (kontainer, env, jaringan) |
| `listContainers()` | Semua kontainer yang dikelola |
| `getConnectionInfo({service})` | Host / port / kredensial yang terselesaikan untuk layanan logis |
| `getContainerLogs({container, tail?})` | Ambil bagian akhir log satu kontainer |
| `startContainer({container, expectedContainerId?})` | Jalankan kontainer yang dikelola (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?})` | Hentikan kontainer yang dikelola (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Hapus kontainer yang dikelola (`ManagedContainerTarget`) |
| `reviewStack` | Periksa infrastruktur stack yang ada untuk preservasi tanpa merekonsiliasinya |
| `provisionStack` / `inspectHostServices` | Rekonsiliasi atau periksa infrastruktur pada host yang mengeksekusi |
| `observeHostStartup` | Polling unit host terpilih tanpa membaca baris perintah, log, atau kredensial |
| `selectGatewayModule` | Verifikasi dan pilih modul Lua yang ditinjau pada gateway yang dipertahankan di bawah penghentian penerima |
| `configureHostIngress` / `getHostIngress` | Konfigurasikan kepemilikan ingress atau baca status yang dikonfigurasi/diamati |
| `checkHostIngress` / `validateHostIngress` | Periksa perubahan yang diusulkan dan validasi input publikasi |
| `applyHostIngress` / `removeHostIngress` | Publikasikan atau hapus ingress pemilik dengan pemeriksaan generasi |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Pulihkan pemilik atau batalkan pengambilalihan menggunakan generasi yang diharapkan |
| `recoverHostIngress` | Pulihkan publikasi ingress yang terganggu |

Viewer dapat membaca inventaris dan log. Menjalankan, menghentikan, dan menghapus kontainer
memerlukan operator atau administrator. Detail koneksi, provisi, inspeksi
host, dan pemilihan gateway mengizinkan operator, administrator, dan mesin
terautentikasi. Konfigurasi ingress, rollback pengambilalihan, dan pemulihan memerlukan `admin`
atau `service_role`. Kredensial layanan hanya memberikan akses ke metode yang mengizinkannya.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Integrasi Kubernetes.

| Metode | Efek |
| ------ | ---- |
| `listPods({namespace?, labelSelector?})` | Daftar pod |
| `getPod({name, namespace?})` | Satu pod |
| `deletePod({name, namespace?})` | Hapus pod |
| `getPodLogs({name, namespace?, tail?})` | Ambil bagian akhir log |
| `listDeployments({namespace?})` | Daftar deployment |
| `scaleDeployment({name, replicas, namespace?})` | Skalakan |
| `restartDeployment({name, namespace?})` | Mulai ulang bergulir (rolling restart) |
| `listServices({namespace?})` | Daftar layanan |
| `execInPod({pod, command, namespace?})` | Jalankan perintah di dalam pod |

Digerakkan oleh `omnitron k8s ...`. Setiap metode memerlukan `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Kueri log + streaming.

| Metode | Efek |
| ------ | ---- |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filter log |
| `getLogStats()` | Ukuran log per aplikasi + statistik rotasi |
| `getIngestionStats()` | Total yang diingesti / dibuang dan kedalaman buffer |
| `streamLogs({app?, level?, search?, tail?, since?})` | Entri `tail` terakhir, dari yang paling lama lebih dulu (default 100) |
| `readLocalLaunchLogs({app, ...})` | Baca file peluncuran stdout/stderr lokal (`service_role`) |

`omnitron logs` memanggil `queryLogs` atau `streamLogs`. Perhatikan bahwa
filter teks penuh adalah `search`, bukan `grep`, dan `streamLogs` adalah
mekanisme polling — metode ini mengembalikan halaman yang berakhir pada waktu sekarang, dan tidak mempertahankan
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
| Operasi bundel | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Simulasi pengiriman peringatan](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Pemulihan tahap pasif | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Pengiriman dan aktivasi sistem | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| Pembaruan (upgrade) | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Rollout backend terkelola | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Mencakup mekanisme bilah waktu aktif (uptime-bar) yang digunakan aplikasi web untuk menggambar
bilah ketersediaan hijau/kuning/merah.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Otomasi Xec dan shell, digunakan bersama oleh Console, CLI, dan MCP lokal. Mulai Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun`, dan ID eksekusi stabil yang dibuat oleh pemanggil berbagi satu kontrak eksekusi yang persisten. Semua metode memerlukan `admin`; sesi manusia divalidasi ulang di batas layanan. Mutasi harus mencatat intensi audit sebelum berlaku.

| Metode | Efek |
| ------ | ---- |
| `createPipeline(definition)` | Definisikan sebuah pipeline |
| `updatePipeline({id, definition, expectedRevision})` | Ganti definisi yang ditinjau secara kondisional, dengan mempertahankan ID dan riwayat eksekusinya |
| `getPipeline({id})` | Baca satu pipeline, revisinya, dan kapabilitas pembaruan kondisionalnya |
| `listPipelines()` | Daftar semua definisi yang terdaftar |
| `listWorkspace({project, stack?, limit?})` | Kembalikan definisi dan ringkasan eksekusi historis untuk ruang kerja yang dipilih. Definisi menggunakan targetnya saat ini dan eksekusi menggunakan target yang dicatat saat admisi. |
| `deletePipeline({id})` | Hapus sebuah pipeline |
| `prepareRun({runId, id, expectedRevision, params?})` | Simpan permintaan yang stabil tanpa mengeksekusinya |
| `startRun({runId, expectedDigest, params?})` | Klaim permintaan yang ditinjau sekali, atau pulihkan tanda terimanya yang ada |
| `resumeRun({runId, expectedDigest, params?})` | Lanjutkan titik pemeriksaan (checkpoint) yang ditinjau, pertahankan pekerjaan yang selesai dan blokir efek yang tidak pasti |
| `reconcileRun({runId})` | Periksa tanda terima peluncuran jarak jauh tanpa pengiriman (dispatch), pertahankan konvergensi target atau hasil yang tidak diketahui |
| `executePipeline({runId, id, expectedRevision, params?})` | Siapkan dan mulai melalui kontrak ID eksekusi stabil yang sama |
| `cancelRun({runId})` | Minta pembatalan dan tunggu eksekusi yang dimiliki |
| `getRunStatus({runId})` | Satu eksekusi dengan output per langkah dan diagnostik yang dibatasi |
| `listRuns({pipelineId?, limit?})` | Ringkasan riwayat yang dibatasi; tidak termasuk output langkah dan parameter |
| `inspectPhysicalRestore({project, stack, ...})` | Periksa gladi resik pemulihan PostgreSQL fisik dan bukti yang tercatat |

Lihat [Otomasi Xec](./automation.md) untuk batas eksekusi, peninjauan revisi, pembatalan, dan pemulihan kegagalan. Langkah `kind: "release"` membawa `PipelineReleaseTarget`: proyek terdaftar, stack, aplikasi, identitas artifak produsen, dan entri terkompilasi relatif terhadap paket. Pemilik residen yang terverifikasi menyediakan file yang dapat dieksekusi. Rekaman `PipelineReleaseExecution` per percobaan menjaga bukti instalasi dan pemilik yang diamati tetap terpisah dari definisi yang disimpan. Lihat [langkah rilis yang disematkan](./automation.md#execute-a-pinned-release). Proses turunan bukanlah sandbox untuk kode agen yang tidak tepercaya.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` hanya untuk admin: metode ini menangkap deklarasi
bootstrap dalam proses anak terbatas dan menyimpan snapshot terakhir yang berhasil.
Metode ini mengembalikan `refreshed` dan `failures` per aplikasi, serta mempertahankan metadata
sebelumnya jika terjadi kegagalan. Operasi viewer `getTopology` dan `getTopologyWorkspace` melaporkan
sumber deklarasi, waktu penangkapan, dan peringatan cakupan tanpa mengimpor kode bootstrap. Lihat
[cakupan deklarasi](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` adalah operasi viewer eksplisit. Metode ini membandingkan hash arsip dan jumlah byte yang tersimpan dengan katalog rilis, melaporkan entry point terinstal yang dimodifikasi serta metadata build framework, dan tidak pernah membuat tanda terima peluncuran. Padanan node-nya, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, menerima kunci inventaris pemilik kanonis serta mengizinkan pembaca manusia dan identitas layanan klaster yang terautentikasi. Keduanya bersifat baca-saja, terbatas, dan tidak disertakan dalam polling status. Lihat [bukti rilis](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` adalah operasi viewer. Metode ini mengembalikan pemeriksaan
prasyarat bertanda waktu, perubahan yang direncanakan, dan cakupan yang tidak terverifikasi secara eksplisit tanpa
melakukan provisioning atau mengimpor bootstrap aplikasi. Nama konfigurasi yang diimpor
diselesaikan ke cakupan runtime yang sama dengan Start; laporan mempertahankan nama proyek
dan stack publik. Pembaca yang berjalan bersamaan berbagi satu inspeksi yang sedang berlangsung. Lihat
[kesiapan sebelum start](./console.md#stacks).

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

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })`
hanya untuk admin. Tanpa `review`, metode ini mempratinjau muat ulang gateway working-tree lokal
untuk satu perubahan `lua/*.lua` di antara dua commit Git 40 karakter yang berbeda
terhadap checkout yang di-mount dan kontainer yang dipertahankan (`operation: 'reload'` atau
`'adopt'`). Meneruskan `retainedStop` (UUID v4 huruf kecil dari penghentian
`--keep-infrastructure` yang selesai saat ini pada stack lokal yang dinonaktifkan) meninjau
checkout gateway dingin tanpa meluncurkan aplikasi (`savedStart: null`,
`launch: 'separate-review-required'`). Meneruskan digest `review` SHA-256 64 karakter yang
dikembalikan akan menerapkan transisi yang persis sama dan mengaudit
`project.infrastructure.reload-gateway` (termasuk `retainedStop` jika ada)
tanpa mencatat path lokal, konten file, atau observasi worker.

`reviewGatewayPreparation` dan `retryPublishedApplications` (keduanya hanya untuk admin)
mengoordinasikan pemulihan yang ditinjau setelah unggahan gateway langsung yang ditolak.
`reviewGatewayPreparation` memverifikasi kedua pohon aplikasi yang terinstal, pemilih
langsung, generasi yang melayani, dan bukti penolakan di bawah lease host, lalu mengembalikan
`{ gatewayReview }`. Meneruskan `gatewayReview` ke `retryPublishedApplications`
melakukan satu percobaan ulang khusus statis tanpa menginstal ulang aplikasi, mengubah
pemilih, atau memuat ulang gateway.

`updateProject({ name, path })` mengubah lokasi terdaftar sambil mempertahankan
nama proyek, riwayat pendaftaran, pengaturan stack yang diaktifkan, dan namespace ruang kerja.
Nama dasar direktori bukanlah permintaan penggantian nama. Hentikan stack yang sedang berjalan/dimulai sebelum
memindahkan proyek ke direktori rilis lain. Konfigurasi dimuat ulang dari
path baru pada start berikutnya. Path yang ditolak membiarkan pendaftaran tidak berubah.
Gunakan direktori rilis yang tidak dapat diubah untuk pembaruan; symlink `current` yang dapat diubah
dapat menyebabkan definisi proses dan identitas paket terinstal tidak sesuai.

Peran: semua pembacaan (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) dibatasi pada
`viewer`; `startStack`, `stopStack`, dan `resumeInstalledStack` pada `operator`; CRUD proyek
(`addProject`, `updateProject`, `removeProject`) dan CRUD stack
(`createStack`, `deleteStack`) pada `admin`. Mutasi target (`saveTopologyDraft`,
`planTopology`, `applyTopologyPlan`) juga memerlukan `admin`. Operasi tersebut menyimpan intensi target,
bukan konfigurasi deployment yang dapat dieksekusi. Lihat [kontrak ruang kerja](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` dan
`stopStack({ project, stack, review?, keepInfrastructure? })` berbagi mode boolean ketat yang sama.
Jika dihilangkan atau bernilai `false`, kontainer stack akan dihapus setelah aplikasi
berhenti; `true` mempertahankan kontainer tersebut beserta kepemilikannya. String, angka, dan `null` tidak
valid. Mode tersebut adalah bagian dari digest tinjauan, rencana node, dan izin klaster
yang ditandatangani; mengubahnya akan membatalkan tinjauan. Tanda terima retensi yang dikonfirmasi mencatat
`keepInfrastructure: true`, `keptContainers`, dan daftar `removedContainers` yang kosong.
`stopOperation.keepInfrastructure` publik membawa mode yang dipilih melintasi pemuatan ulang halaman
dan backend. Retensi mempertahankan pilihan rilis tetapi menonaktifkan startup aplikasi otomatis,
sama seperti penghentian penuh. Hal ini tidak menambahkan jalur eksekusi khusus administrator
atau memberi viewer izin untuk bermutasi.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD secret terenkripsi.

| Metode | Efek |
| ------ | ------ |
| `get({key})` | Mendekripsi dan membaca satu secret |
| `set({key, value})` | Mengenkripsi dan menyimpan |
| `delete({key})` | Menghapus |
| `list()` | Menampilkan daftar kunci (nilai disembunyikan) |
| `generate({key, bytes?, encoding?})` | Menghasilkan dan menyimpan secret acak tanpa mengembalikan plaintext-nya |
| `copy({from, to})` | Menyalin secret antar kunci vault tanpa mengekspos plaintext-nya |

Selalu dibatasi oleh peran `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Sinkronisasi status lintas-daemon (layanan-ke-layanan, digunakan dalam
mode klaster).

| Metode | Efek |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Mengambil data sinkronisasi yang tertunda |
| `issueAlertDrill()` | Mengantrekan insiden uji bertanda pada worker untuk controller yang terautentikasi |
| `inspectAlertDrill(ticket)` | Membaca bukti worker untuk tiket asli. Kedua metode latihan memerlukan `service_role`. |
| `ackDrained({ids})` | Mengakui apa yang telah diambil pemanggil secara tahan lama |
| `getSyncStatus()` | Status sinkronisasi saat ini |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Membaca halaman terbatas dari metrik historis yang dipertahankan; identitas admin atau layanan |
| `acknowledgeReconciliation({proofs})` | Menyelesaikan bukti yang dipertahankan terhadap bukti basis data yang terikat payload (hanya identitas layanan) |

`drainBuffer` dan `readUnverifiedMetrics` menerima administrator dan mesin yang terautentikasi. Hanya `service_role` yang dapat mengakui batch yang telah dikuras atau menyelesaikan bukti historis. Administrator memeriksa dan memperbaiki rekaman melalui `OmnitronNodes.reconcileNodeMetrics` pada controller. Inspeksi adalah perilaku bawaan. Teruskan `restore: true` untuk perbaikan. Controller mengikat setiap batch ke koneksi node yang terautentikasi. Semua peran baca Console dan mesin yang terautentikasi dapat memanggil `getSyncStatus`.

Replikasi produksi menggunakan koneksi mesh terautentikasi milik master untuk menarik
batch `drainBuffer` dari setiap slave. Master menyerap batch sebelum memanggil
`ackDrained`; entri yang tertunda tetap tersedia untuk dicoba ulang hingga diakui.
Entri yang ditolak tetap tertunda. Entri yang dibuang secara permanen dicatat sebagai
galat dan diakui secara eksplisit.

Periksa entri yang tertunda, pengakuan
terakhir, keterjangkauan node, dan log mesh saat mendiagnosis replikasi.
Pembacaan yang tidak tersedia berarti tidak diketahui, bukan backlog yang kosong.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Inventaris host.

| Metode | Efek |
| ------ | ------ |
| `getSnapshot({ fresh? }?)` | CPU host, memori, mount, antarmuka eksternal, kontainer, dan daemon yang berjalan. Pembacaan segar menunggu satu pengumpulan bersama ketika snapshot yang di-cache sudah kedaluwarsa. |

Aplikasi web menggunakan ini untuk kartu info host.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Metode | Peran | Efek |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Statistik relay untuk pembaca yang terotorisasi dan peer mesin pada master |
| `previewReset({ scope })` | `admin` | Pratinjau ukuran tabel yang terdampak (`TelemetryResetPreview`) dan terbitkan UUID tinjauan sekali pakai yang berlaku selama 2 menit |
| `resetHistory({ scope, review })` | `admin` | Verifikasi tinjauan yang terikat, kosongkan tabel yang dipilih, dan commit tanda terima audit `telemetry.reset` dalam satu transaksi (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Cari `TelemetryResetResult` yang telah di-commit (atau `null`) setelah balasan konfirmasi hilang |

Worker menggunakan protokol `OmnitronSync` yang terautentikasi untuk replikasi
log dan metrik; sebuah controller mengakui data yang telah di-commit (lihat
[bukti replikasi](./cluster.md)).

Operasi reset memerlukan controller PostgreSQL dengan penyimpanan audit yang
diaktifkan (worker/slave dan daemon khusus SQLite akan menolaknya). Setiap
tinjauan terikat pada `userId`, `sessionId`, `scope` (`'metrics' | 'logs' | 'both'`),
serta identitas database/tabel (`oid` dan `pg_relation_filenode`) milik
pemanggil, kedaluwarsa setelah 120 detik, dan dikonsumsi sebelum eksekusi
database dimulai.

DTO bersama dan runtime type guard diekspor dari
`@omnitron-dev/omnitron/dto/services`: `ITelemetryResetService`,
`TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`,
`TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`,
`isTelemetryReview`, `isTelemetryResetPreview`, dan `isTelemetryResetResult`.
Lihat [`omnitron telemetry reset`](./cli.md#telemetry-reset) dan
[Mereset riwayat telemetri](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Controller, worker, dan daemon mandiri melaporkan partisipasinya. Controller yang terdaftar juga melaporkan lease PostgreSQL miliknya.

| Metode | Efek |
| --- | --- |
| `getClusterState()` | Otoritas, alasan, epoch tahan lama, kesegaran lease, pemimpin yang diamati, dan jumlah peer |
| `stepDown()` | Turunkan peringkat secara lokal dan lepaskan epoch controller ini |
| `isLeader()` | Apakah node ini memegang lease baru yang terkonfirmasi |

Semua pembacaan memerlukan viewer/operator/admin atau identitas layanan
control-plane. Penurunan peringkat memerlukan administrator. Metode pemungutan
suara dan heartbeat anonim yang lama telah dihapus. Pengamatan lease bukanlah
pagar pembatas (*fence*) untuk efek jarak jauh; lihat
[koordinasi klaster](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Ingesti + kueri trace terdistribusi.

| Metode | Efek |
| ------ | ------ |
| `ingestSpan(span)` | Dorong satu span |
| `ingestBatch({spans})` | Dorong banyak span |
| `getTrace({traceId})` | Satu trace |
| `queryTraces(filter)` | Filter berdasarkan layanan / durasi / status / rentang waktu |
| `getServiceMap()` | Topologi panggilan layanan turunan |

## Ringkasan peran autentikasi {#auth-role-recap}

| Peran       | Anggota                            | Kapabilitas umum |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Inspeksi baca-saja |
| `operator`  | `operator`, `admin`                | Siklus hidup + penskalaan |
| `admin`     | Hanya `admin`                      | Eksekusi arbitrer, otomasi, SSH, shutdown, secret, perubahan peran |
| anonim      | siapa saja dengan akses soket      | `ping` dan endpoint masuk/sesi publik |

Metode pada layanan yang sama dapat memiliki peran yang berbeda:
- `OmnitronAuth.signIn` bersifat anonim;
  `OmnitronAuth.getActiveSessions` memerlukan pemanggil yang terautentikasi
  (`@Public({ auth: true })`), beroperasi pada identitas pemanggil itu sendiri
  — bukan dibatasi untuk admin.
- `OmnitronProject.listProjects` adalah viewer;
  `OmnitronProject.startStack` adalah operator; `OmnitronProject.deleteStack`
  adalah admin.

## Mengueri layanan dari kode Anda {#querying-a-service-from-your-code}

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

Kode yang sama bekerja terhadap daemon jarak jauh dengan menukar URL-nya
(`tcp://server:9700`).

### Deklarasi bootstrap khusus permintaan — `defineRequestOnly` {#define-request-only}

Ketika artefak bootstrap tersegel harus menerima permintaan pada offset port yang
digeser sambil menunda tugas latar belakang yang menimbulkan efek samping hingga
verifikasi eksplisit dilakukan, ekspor definisinya dengan
`defineRequestOnly(input, spec)` dari `@omnitron-dev/omnitron`
(`RequestOnlyDefinition`, `RequestOnlySpec`). Fungsi ini menyaring modul khusus
latar belakang tanpa port listener atau topologi yang diekspos, menerapkan
`spec.portOffset`, dan menyegel hook siklus hidup sehingga pembaca metadata dan
pemilik proses biasa tidak dapat secara tidak sengaja menjalankan worker yang
ditunda.

## Anti-pola {#anti-patterns}

- **Memanggil metode mutasi melalui plane TCP publik tanpa RBAC.** Metode
  tingkat operator mengubah status aplikasi — ekspos hanya di balik
  autentikasi yang tepat.
- **Panggilan berdurasi lama pada RPC.** Beberapa metode (deploy, pemulihan
  cadangan) dapat berjalan selama beberapa menit — prioritaskan pola
  *fire-and-forget* (mulai proses; lakukan polling status) daripada RPC yang
  ditahan lama.
- **Mengirim telemetri tidak terautentikasi ke daemon.** Worker terkelola menyimpan entri replikasi di outbox-nya. Pantau pengiriman melalui node terdaftar dan tanda terima persistensinya.
- **Memperlakukan `OmnitronSync` sebagai API publik.** Ini adalah saluran
  internal daemon-ke-daemon. Bentuknya dapat berubah di antara rilis tanpa
  pemberitahuan.

## Layanan rilis dan audit {#release-and-audit-services}

`OmnitronRelease` menyediakan `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode`,
dan `deployments`. Operator dapat menggunakan `previewTests` untuk memeriksa
pilihan pengujian pada revisi proyek yang diminta sebelum memulai build.
Eksekusi build dan status artefak terpisah dari riwayat deployment. Lihat
[Rilis dan verifikasi](./releases.md) untuk alur kerjanya.

`OmnitronAudit` mengekspos `available` dan `list`, keduanya dibatasi hanya untuk
administrator. Periksa ketersediaan sebelum menafsirkan hasil kosong sebagai
bukti bahwa tidak ada operasi yang terjadi. Jejak audit mencatat siapa yang
meminta perubahan control-plane beserta hasilnya.

## Administrasi Console dan SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Lihat [Akses Console](./access.md) untuk transaksi, audit, dan pencabutan akses.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Lihat [Ruang kerja SSH](./terminal.md) untuk kepemilikan, verifikasi host, dan I/O biner terbatas. Kedua layanan terdaftar di master; keduanya bukanlah API manajemen pengguna aplikasi.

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

`OmnitronFiles` adalah API administrator khusus master: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Setiap panggilan memvalidasi ulang otoritas manusia; mutasi dan pembacaan konten memerlukan niat audit.

`OmnitronFileNode.invoke` berjalan di setiap node dan menerima protokol berkas bertipe v1 hanya untuk peer layanan control-plane yang terautentikasi. Layanan ini mengimplementasikan akses OS, staging privat, dan tanda terima penulisan tahan lama. Ini bukan proxy RPC browser atau aplikasi. Lihat [Ruang kerja berkas](./files.md).


Operasi penghentian, pelanjutan, perutean, dan serah terima penerima di
`OmnitronProject` hanya menerima kredensial mesin yang terautentikasi.
`stopStack` dan `resumeInstalledStack` mengoordinasikannya atas nama operator.
Node memverifikasi kepemilikan dan penerimaan sebelum menerapkan efek. Tanda
terima tahan lamanya tersedia bagi controller setelah gangguan transport.

`OmnitronProject` juga mengoordinasikan migrasi PostgreSQL aditif yang ditinjau
melalui enam metode (`planPreservedMigration`, `preservedMigrationEnrollment`,
`reviewPreservedMigration`, `applyPreservedMigration`,
`preservedMigrationStatus`, `receivePreservedMigration`), mendelegasikan
pembatasan penulis (*writer fencing*) dan persistensi hasil tahan lama ke
layanan `OmnitronPreservedDataOwner` soket Unix lokal independen milik penerima
(`serveMigrationDataOwner` dari `@omnitron-dev/omnitron/recovery-review`).
`OmnitronFlows` juga mengekspos `markNotificationsRead` (dan `inboxFor` pada
`notifications`) bersama `OmnitronAlerts.markNotificationsRead` untuk
menyinkronkan tanda terima baca kotak masuk privat melalui Netron
(`daemon.inbox_changed`). Mutasi kontainer pada `OmnitronInfra` menerima
`ManagedContainerTarget` (`expectedContainerId`) sehingga tindakan yang
kedaluwarsa tidak dapat bertindak pada kontainer yang dibuat ulang. Lihat
[Migrasi PostgreSQL aditif yang ditinjau](./migrations.md#reviewed-additive-postgres-migrations).

## Lihat juga {#see-also}

- [Daemon](./daemon.md) — layanan `OmnitronDaemon` + model autentikasi
- [Arsitektur](./architecture.md) — tempat layanan-layanan ini berada
- [CLI](./cli.md) — sebagian besar perintah dipetakan langsung ke satu metode di sini
- [Console](./console.md) — webapp menggunakan layanan yang sama

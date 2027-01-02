---
sidebar_position: 9
id: "id/omnitron/cluster"
slug: "/id/docs/omnitron/cluster"
title: "Kluster + Fleet"
description: "Omnitron multi-node — pemilihan leader, replikasi state, operasi fleet."
locale: "id"
canonicalId: "omnitron/cluster"
canonicalSha256: "75f3a77753550f1c"
---

# Kluster + fleet {#cluster-fleet}

Saat Anda menjalankan Omnitron pada lebih dari satu node, dua subsistem
mengoordinasikannya: **kluster** (pemilihan leader, konsistensi control-plane)
dan **fleet** (inventaris node, kueri lintas-node).

Halaman ini membahas keduanya. Operator node tunggal dapat melewatinya — tidak satu pun
dari fitur ini berjalan tanpa `cluster.enabled: true` atau node fleet yang
terdaftar.

Diverifikasi terhadap `apps/omnitron/src/cluster/` dan
`apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts`.

Untuk pengenalan visual mengenai owner, guardian, topologi node, dan terminologi
Console, mulailah dengan [panduan arsitektur](./architecture.md).

## Dua peran, dua lapisan {#two-roles-two-layers}

| Lapisan | Konsep | ID Layanan |
| ------- | ------ | ---------- |
| Kluster | Leader / follower di antara sekumpulan kecil daemon | `OmnitronCluster` |
| Fleet | Inventaris node, operasi fleet lintas-node | `OmnitronFleet`, `OmnitronNodes` |
| Sinkronisasi state | Replikasi batch daemon-ke-daemon | `OmnitronSync` |

Daemon dengan `role: master` berperan sebagai control plane. Daemon dengan
`role: slave` berjalan secara otonom dan melakukan sinkronisasi kembali ke master melalui
`OmnitronSync`. Koordinasi kluster opsional mengamati pemegang lease database saat ini melalui
`OmnitronCluster`; ini tidak secara otomatis memindahkan kepemilikan aplikasi.

## Kapan menggunakan apa {#when-to-use-what}

| Pengaturan | Gunakan |
| ---------- | ------- |
| Mesin tunggal, tanpa kebutuhan HA | Tidak keduanya — default `role: master`, tanpa kluster |
| Beberapa mesin, tanpa konsep leader (setiap daemon independen) | Fleet — daftarkan node, lakukan kueri lintas-node |
| Beberapa controller yang memerlukan observasi otoritas bersama | Koordinasi lease PostgreSQL opsional; efek eksternal tetap memerlukan fencing penerima |
| Multi-region dengan edge otonom yang bersinkronisasi ke master pusat | Pola peran fleet + master-slave (tanpa kluster) |

## Koordinasi otoritatif PostgreSQL {#postgresql-authoritative-coordination}

`LeaderElection` kini menggunakan penyedia opsional
`@omnitron-dev/titan-database/coordination`. Sebuah baris di
`titan_database_leases` mencatat identitas controller, inkarnasi baru untuk
setiap masa hidup proses, epoch desimal yang tahan lama, dan waktu kedaluwarsa yang diukur oleh PostgreSQL.
Migrasi `016_cluster_lease` membuat tabel ini melalui fasad migrasi Omnitron.
Penyedia tidak membuat tabel selama proses startup.

Ini menggantikan implementasi pemilihan peer sebelumnya. `requestVote` dan
`leaderHeartbeat` tidak lagi menjadi metode RPC. Pemanggil jarak jauh tidak dapat mengumumkan dirinya
sebagai leader, mengubah term, atau menekan pemilihan. Semua metode RPC kluster yang tersisa
memerlukan otoritas terautentikasi.

Akuisisi dan pembaruan berkomitmen secara sinkron. Para kandidat melakukan serialisasi melalui
baris database yang sama; melepaskan lease mempertahankan epoch alih-alih menghapusnya.
Pemilik baru menerima epoch yang lebih tinggi. Grant yang kedaluwarsa tidak dapat diperbarui, dan pemilik
lama tidak dapat melepaskan lease penerusnya. String desimal mempertahankan epoch di atas
rentang bilangan bulat aman JavaScript.

PostgreSQL menyediakan [penyisipan sadar-konflik](https://www.postgresql.org/docs/current/sql-insert.html),
[penguncian baris](https://www.postgresql.org/docs/current/explicit-locking.html), dan
[jam database](https://www.postgresql.org/docs/current/functions-datetime.html).
Semua kandidat harus menggunakan database yang sama yang dapat ditulis. Kebijakan pemulihan/failover-nya
harus mempertahankan epoch yang sudah di-commit. Ini adalah koordinasi berbasis database, bukan
kuorum Raft independen atau log perintah Omnitron yang direplikasi.

### Otoritas dan fencing efek {#authority-and-effect-fencing}

Sebuah worker mengizinkan penghentian stack terkelola hanya setelah memverifikasi tanda tangan Ed25519
controller dan membaca lease saat ini pada primary PostgreSQL yang dapat ditulis. Rencana
yang ditandatangani mengikat kluster dan node yang terdaftar, proyek dan stack sumber, revisi
owner, generasi aplikasi, ID kontainer yang tidak dapat diubah, dan waktu kedaluwarsa. Worker
mengingat epoch tertinggi yang diterima dalam state persistennya. Worker memeriksa otoritas
lagi di antara penghentian aplikasi, penonaktifan infrastruktur, dan penghapusan kontainer.
Lease yang hilang dapat menyisakan penghentian parsial. Periksa hasil per node dan dapatkan rencana
baru dari leader saat ini sebelum melanjutkan. Pekerjaan yang sudah diizinkan sebelum pemindahan dapat
diselesaikan. Node yang tidak terjangkau tetap berstatus belum terkonfirmasi.

Gunakan `PostgresLeaseStore.withLease` untuk efek di dalam transaksi PostgreSQL yang sama.
Protokol penerima mendukung `stack.stop` dan `stack.resume-installed`.
Pemulihan mengikat penghentian node terakhir, generasi aplikasi, rilis yang dipertahankan, konfigurasi
peluncuran, dan penempatan ke operasi bertanda tangan yang baru. Setiap node memeriksa lease
aktif sebelum membuka owner-nya dan sebelum mengirimkan setiap peluncuran. Peluncuran yang sudah
diizinkan dapat selesai meskipun terjadi pemindahan kepemimpinan. Peluncuran berikutnya memerlukan otoritas
saat ini. Rencana pemulihan memiliki jendela izin lima menit. Deployment baru dan penyediaan infrastruktur memerlukan adaptor penerima
terpisah. Lihat [Melanjutkan aplikasi yang terpasang](./projects.md#resume-installed-applications). Failover stateful juga
memerlukan fence yang diberlakukan oleh layanan data. Lihat [gerbang pengiriman](./release-readiness.md).

Controller membatasi kesegaran lokal **sebelum** permintaan database-nya, menggunakan
waktu monotonik dan penjaga kedaluwarsa jam dinding untuk penangguhan host (serta memeriksa
`NodeLease.authorizeRenewal` sebelum memperpanjang lease). Balasan yang tertunda
tidak dapat memulai masa hidup penuh yang baru. Kegagalan database, pembaruan yang hilang, atau konfirmasi
yang kedaluwarsa menjadikan controller sebagai follower. Permintaan yang tertunda tidak dapat menghidupkannya kembali
setelah shutdown atau penurunan peran yang diminta operator.

### Mendaftarkan controller atau worker {#enroll-a-controller-or-worker}

Terapkan migrasi Omnitron `016_cluster_lease` ke database otoritas bersama.
Konfigurasikan lingkungan layanan daemon dengan `OMNITRON_CLUSTER_DATABASE_URL`.
Berikan `SELECT`, `INSERT`, dan `UPDATE` kepada controller pada `titan_database_leases`.
Worker hanya memerlukan `SELECT`. Koneksi jarak jauh memerlukan `sslmode=verify-full`.
Gunakan kebijakan failover database yang mempertahankan penulisan lease yang sudah diakui.

Atur bidang berikut di `$OMNITRON_HOME/config.json` privat milik instans.
Gunakan ID kluster yang sama di seluruh peserta dan ID penerima yang unik serta stabil per
instalasi. Sematkan `nodeId` yang cocok untuk setiap target dalam topologi stack-nya. Alamat node
dapat berubah secara independen dari identitas yang menerima alokasi.

```json
{
  "cluster": {
    "enabled": true,
    "clusterId": "west",
    "recipientId": "edge-01",
    "discovery": "postgres",
    "leaseTtlMs": 15000,
    "heartbeatInterval": 2000
  }
}
```

Dua bidang pengaturan waktu bersifat opsional. Setiap lease harus mencakup setidaknya tiga interval
heartbeat. Controller juga memerlukan identitas fleet lokal untuk pemilihan. Pendaftaran
persisten worker menolak konfigurasi yang hilang atau identitas yang berbeda saat restart.
Fleet controller tunggal biasa dapat menggunakan mode nonaktif default.

## Layanan RPC `OmnitronCluster` {#omnitroncluster-rpc-service}

| Metode | Autentikasi | Efek |
| ------ | ----------- | ---- |
| `getClusterState()` | viewer/operator/admin atau layanan control-plane | Koordinasi, alasan otoritas, epoch, leader yang teramati, dan kesegaran lease |
| `stepDown()` | administrator | Turun pangkat secara lokal, melepaskan epoch ini, dan menunggu satu interval lease sebelum bersaing kembali |
| `isLeader()` | viewer/operator/admin atau layanan control-plane | Apakah controller ini saat ini memiliki grant segar yang terkonfirmasi |

```bash
omnitron cluster status
omnitron cluster step-down
```

Statusnya mencakup `coordination: 'postgres-lease'`, `authority`, `reason`,
`leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'`, dan
operasi penerima yang didukung oleh backend ini di `fencedOperations`.
Gunakan `omnitron --json cluster status` dalam otomasi. `participant` membedakan
controller, worker terdaftar, dan daemon mandiri. Worker melaporkan identitas
terdaftarnya. Peer legacy tanpa layanan diagnostik menghasilkan partisipasi tidak diketahui
dan status keluar CLI bukan nol. Preflight pemulihan memeriksa kapabilitas pemilik
proses dan bukti yang dipertahankan secara terpisah.
`term` adalah string epoch desimal, atau `null` jika belum ada otoritas yang diamati.
Observasi yang kedaluwarsa tidak memiliki `leaderId`. Bidang `votedFor` sebelumnya telah dihapus.
CLI melaporkan otoritas dan alasan yang sama seperti yang dikembalikan ke diagnostik node Console.

Jika pelepasan lease tidak dapat dikonfirmasi, step-down melaporkan kegagalan; controller
lokal tetap diturunkan dan lease database kedaluwarsa secara normal. Ini tidak pernah
mengklaim bahwa controller lain telah mengambil alih. Penghentian proses juga
membatalkan hasil akuisisi/pembaruan yang tertunda sebelum melepaskan otoritas.

### Batas pembaruan {#upgrade-boundary}

Siapkan ekspansi skema aditif dan simpan artefak rollback yang terverifikasi
sebelum mengganti backend. Proses master/slave yang ada tidak perlu mengaktifkan koordinasi
kluster. Jangan mencampur controller pemilihan peer legacy dan controller lease
dalam control plane yang aktif: nonaktifkan pemilihan legacy pada semua
pesertanya sebelum menerima mode koordinasi baru. Perubahan ini saja
tidak memindahkan beban kerja yang sedang berjalan maupun membuktikan failover stateful aman.

## Sinkronisasi konfigurasi — `ConfigSyncService` {#config-sync--configsyncservice}

Daemon membuat pelacak hash konfigurasi ketika startup kluster berhasil pada sebuah controller.
Pelacak tersebut menyediakan helper perbandingan dan sinkronisasi. Distribusi otomatis
berkas ekosistem antar controller tidak dihubungkan ke startup daemon. Sediakan
deklarasi yang telah ditinjau di setiap controller secara independen.

## Layanan RPC `OmnitronFleet` — inventaris node {#omnitronfleet-rpc-service--node-inventory}

Berbeda dengan kluster. Fleet adalah sekumpulan node terdaftar mana pun;
node tersebut tidak memerlukan pemilihan leader.

| Metode | Autentikasi | Efek |
| ------ | ----------- | ---- |
| `listNodes()` | viewer | Semua node fleet yang terdaftar |
| `getNode({nodeId})` | viewer | Satu node berdasarkan id |
| `getSummary()` | viewer | Agregat kesehatan, jumlah |
| `registerNode(registration)` | operator | Menambahkan node ke fleet |
| `removeNode({nodeId})` | operator | Menghapus |
| `setRole({nodeId, role})` | operator | Mempromosikan / menurunkan peran |
| `drainNode({nodeId})` | operator | Menetapkan penahanan penempatan endpoint (`{ success, drainRevision }`); proses yang berjalan tetap aktif |
| `resumeNode({nodeId, drainRevision})` | operator | Menghapus penahanan penempatan saat heartbeat node masih segar (`<= 30s`) dan `drainRevision` cocok |
| `releaseOfflineNode({nodeId, drainRevision})` | admin | Menghapus penahanan penempatan pada node offline dan menandainya sebagai offline |

### `FleetNode` {#fleetnode}

```typescript
interface FleetNode {
  id:             string;
  hostname:       string;
  address:        string;
  port:           number;
  role:           'leader' | 'follower' | 'candidate' | 'database' | 'cache' | 'gateway' | 'worker';
  status:         'online' | 'offline' | 'draining' | 'joining';
  lastHeartbeat:  string | null;
  heartbeatFresh: boolean;
  drainRevision:  string | null;
  metadata:       Record<string, unknown> | null;
  apps?:          string[];
  createdAt:      string;
}
```

`FleetSummary` juga melaporkan `drainingNodes` di samping jumlah online/offline. Draining menetapkan penahanan penerimaan pada endpoint persis tersebut (`host` tanpa memperhatikan huruf besar/kecil + `port`) sehingga penempatan baru melewatinya sementara beban kerja yang berjalan tetap online hingga dimigrasikan atau dihentikan secara eksplisit.

### Liveness fleet {#fleet-liveness}

Penjadwal master memperbarui baris terdaftarnya sendiri pada interval pemeriksaan kesehatan yang dikonfigurasi. Kesehatan dan konektivitas jarak jauh berasal dari pemeriksaan terhadap node terdaftar dan observasi mesh yang terautentikasi. Pemanggil tidak dapat memperbarui liveness node sembarang hanya dengan memberikan ID-nya.

Ambang batas deteksi offline fleet digerakkan oleh
`DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs`
(`90_000 ms` secara default).

## `OmnitronNodes` — manajemen node lanjutan {#omnitronnodes--extended-node-management}

Layanan fleet menyimpan registri langsung; `OmnitronNodes` menyimpan
**inventaris terdaftar** (node yang dideklarasikan, kredensial SSH,
riwayat kesehatan). Keduanya saling tumpang tindih tetapi melayani tujuan yang berbeda.

Kategori metode utama:

- **Inventaris**: `listNodes`, `getNode`, `addNode`,
  `updateNode`, `removeNode`.
- **Konektivitas**: `checkNodeStatus`, `checkAllNodes`,
  `triggerNodeCheck`.
- **Riwayat**: `getCheckHistory`, `getUptimeBar`,
  `getNodeHealthSummaries`.
- **SSH**: `listSshKeys`.
- **Konfigurasi pemeriksaan**: `getCheckConfig`, `setCheckConfig`
  (batas waktu ping/SSH/omnitron).
- **Peluncuran & pendaftaran Linux (admin)**: `inspectUserEnrollment`,
  `completeSystemReceiver`, `sealSystemPreparation` bersama operasi pengiriman,
  pratinjau, transisi, dan pasangan pengguna (total 56 metode publik).

### Bilah uptime {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` mengembalikan
riwayat kesehatan yang dikelompokkan ke dalam segmen waktu. Aplikasi web menggunakan
ini untuk bilah ketersediaan hijau/kuning/merah.

| Parameter | Default (metode RPC) |
| --------- | -------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (5 menit per bucket) |

Setiap bucket melaporkan uptime ping / omnitron sebagai persentase `0.0–1.0`.
(Worker monitor kesehatan daemon menyimpan jendela retensi yang lebih panjang
— `retentionDays: 90`, `uptimeIntervalMs: 86_400_000` — namun nilai tersebut
mengatur penyimpanan pemeriksaan, bukan penjendelaan default metode ini.)

## Sinkronisasi status — layanan `OmnitronSync` {#state-sync--omnitronsync-service}

Mekanisme replikasi master-slave. Slave mengumpulkan metrik, log, jejak, dan peristiwa peringatan secara lokal. Master menarik batch melalui koneksi Netron yang terautentikasi setiap 15 detik, menyerapnya, lalu mengonfirmasi ID yang diterima, duplikat, atau dibuang secara eksplisit. Entri yang gagal tetap tertunda.

| Metode | Efek |
| ------ | ------ |
| `drainBuffer({limit?})` | Sisi slave: menarik data yang tertunda tanpa menunggu sinkronisasi berkala |
| `ackDrained({ids, receipt?})` | Melepaskan ID secara atomik dan mencatat hasil committed, discarded, atau unverified |
| `getSyncStatus()` | Mengukur byte/usia antrean, riwayat tanda terima yang tahan lama, progres berurutan, dan kehilangan yang tercatat |

Untuk riwayat yang dipertahankan, gunakan `readUnverifiedMetrics` dan `acknowledgeReconciliation` melalui [rekonsiliasi pengontrol](#reconcile-historical-metric-receipts). Metode khusus mesin `issueAlertDrill` dan `inspectAlertDrill` menyediakan sisi worker dari [latihan pengiriman peringatan](./observability.md#alert-drill).

### Kredensial koneksi {#connection-credentials}

Untuk node yang terdaftar, pengontrol selalu membuka terowongan SSH Xec ke daemon dan hanya menunjukkan token pembawanya ke listener loopback numerik. Port TCP publik yang dapat dijangkau saja hanya mengizinkan pemeriksaan keaktifan (liveness probe). Dialer mesh bawaan mencetak kredensial `service_role` berdurasi lima menit untuk setiap node. Ia memperbarui kredensial tersebut pada peer Netron yang sama 30 detik sebelum kedaluwarsa, menggabungkan panggilan konkuren dan pembacaan heartbeat. Terowongan SSH dan operasi yang sedang berjalan tetap dipertahankan. Node secara independen memeriksa identitas yang ditandatangani dan masa berlakunya pada setiap pemanggilan.

Pembaruan kredensial memiliki batas waktu sepuluh detik. Kegagalan mencegah pengiriman operasi yang menunggu dan menghubungkan ulang dengan kredensial baru; kegagalan ini tidak memutar ulang mutasi aplikasi. Tanda tangan yang ditolak akan menghapus rahasia penandatanganan node yang di-cache, sedangkan timeout transport tidak mengklaim bahwa rahasia tersebut salah. Status mesh mengekspos `credentialExpiresAt`, `credentialRefreshedAt`, dan `lastCredentialError`, tanpa materi kredensial. CLI dan Console membedakan antara identitas yang kedaluwarsa dan koneksi terautentikasi yang sehat.

Perbarui master sebelum node saat memperkenalkan masa berlaku token per panggilan: master yang lebih lama tidak dapat memperbarui identitas peer yang sudah diterima. Dialer kustom dapat menyediakan `refreshCredential` dan `expiresAt`; kredensial yang tidak dapat diperbarui memerlukan koneksi baru setelah kedaluwarsa. Koneksi biasa yang tidak terautentikasi dapat memeriksa keaktifan, tetapi tidak dapat melakukan replikasi.

Autentikasi mesh mewajibkan daemon jarak jauh mengonfirmasi prinsipal `service_role` dengan masa berlaku terbatas. Ping membuktikan keterjangkauan. Membaca versi rilis untuk admisi, melakukan polling outbox, dan menerbitkan perintah semuanya memerlukan peer yang terautentikasi. Beberapa ID node terdaftar yang mengarah ke alamat daemon yang sama membuat alamat tersebut tidak tersedia untuk kontrol sampai pendaftarannya tidak ambigu.

Deployment stack menggunakan host daemon, port, dan ID node opsional terdaftar yang sama dengan mesh. Kegagalan registri atau penyimpanan kepercayaan menghentikan deployment sebelum pengiriman SSH.

Untuk bootstrap SSH, bandingkan sidik jari host yang diamati dengan salinan tepercaya secara independen sebelum menyetujuinya. Otomatisasi menggunakan pin terdaftar untuk host, port SSH, dan pengguna yang tepat. Tanpa pin, Xec memerlukan entri yang cocok yang sudah ada di `known_hosts` akun pengontrol. Mesin baru memerlukan keputusan kepercayaan eksplisit sebelum dapat menerima kredensial. [Periksa dan setujui kunci host.](./terminal.md#verify-the-host-before-connecting)

### Konfigurasi sinkronisasi — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:      number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?:     number;     // 1_000 entries when a drain request omits its limit
  categories?:    Array<'metrics' | 'logs' | 'events' | 'alerts' | 'traces' | 'state'>;
  maxBufferSize?: number;     // max local SQLite WAL buffer bytes (default 500 MB)
}
```

Dirancang untuk replikasi yang **eventually consistent**:
- Slave menyangga kategori data yang diaktifkan dalam SQLite WAL lokal dengan `synchronous=FULL`. Anggaran byte yang dikonfigurasi dapat mengeluarkan entri tertua yang belum terkirim; kehilangan ini dicatat.
- Penarikan master dilanjutkan setelah koneksi ulang yang terautentikasi; entri yang gagal tetap disangga.
- Percobaan ulang koneksi menggunakan exponential backoff; proses aplikasi terus berjalan secara independen.
- Batch idempoten — aman untuk dicoba ulang.
- Resolusi konflik: stempel waktu master menang untuk konfigurasi; data slave bersifat append-only.

### Alur sinkronisasi {#sync-flow}

```mermaid
sequenceDiagram
  participant Slave
  participant Buffer as Slave buffer
  participant Master

  loop continuously
    Slave->>Buffer: append metric/log/trace/alert
  end
  loop master heartbeat (15s default)
    Master->>Slave: drainBuffer({limit: 1000})
    Slave->>Buffer: read pending entries
    Slave-->>Master: batch (entries remain pending)
    Master->>Master: ingest with deduplication
    alt confirmed outcome
      Master->>Slave: ackDrained({ids, receipt})
      Slave->>Buffer: acknowledge confirmed IDs
    else failure
      Master->>Master: retain diagnostic cause<br/>retry later
    end
  end
```

Jika master sedang offline, aplikasi slave terus berjalan secara independen. Replikasi mempertahankan data hingga anggaran penyangga yang dikonfigurasi. Ketika master kembali, data yang tertunda dikuras pada sapuan berikutnya; status juga menyimpan bukti dari setiap kehilangan.

### Membaca koneksi, backlog, dan pengiriman secara terpisah {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` dan detail node Console menggunakan interpretasi yang sama melalui titik masuk `@omnitron-dev/omnitron/sync-reading` yang aman untuk peramban:

```typescript
import {
  PULL_OVERDUE_MS,
  syncFinding,
  inSync,
  syncSeverity,
  syncWords,
  syncProgressWords,
  historyWords,
  meshReading,
} from '@omnitron-dev/omnitron/sync-reading';
import type { IMeshNodeStatus } from '@omnitron-dev/omnitron/dto/services';

export function summarizeNodeSync(mesh: IMeshNodeStatus) {
  const reading = meshReading(mesh);
  const finding = mesh.syncStatus ? syncFinding(mesh.syncStatus) : null;
  return {
    overdueMs: PULL_OVERDUE_MS, // 60_000 ms (four missed default 15s sweeps)
    connection: reading.connection,
    replication: reading.replication,
    healthy: finding ? inSync(finding) : false,
    severity: finding ? syncSeverity(finding) : 'warning',
    summary: finding ? syncWords(finding) : reading.replication,
    frontier: finding?.evidence ? syncProgressWords(finding.evidence) : null,
    history: finding?.history?.map(historyWords) ?? [],
  };
}
```

Saluran RPC yang terhubung membuktikan keterjangkauan, bukan replikasi. Status terbaru diperlukan sebelum master melaporkan progres. Antrean kosong berarti telah terkuras; tanda terima terbaru dengan antrean yang masih muda berarti mengejar dengan baik (keeping up). Data tertunda yang lama berarti sedang menyusul (catching up), dan antrean tanpa tanda terima terbaru berarti tertinggal (behind). Durasi diukur pada node sumber sehingga perbedaan jam host tidak menciptakan keterlambatan palsu.

Node baru melaporkan byte payload UTF-8 yang tepat. `bufferSize` mencakup payload yang tertunda; `retainedBufferSize` juga mencakup entri yang sudah dilepaskan yang menunggu retensi. Keduanya bukan ukuran sistem berkas dari SQLite, indeksnya, atau WAL. Singleton yang dipelihara oleh pemicu transaksional ditambah pencarian terindeks menyediakan status tanpa memindai seluruh antrean pada setiap polling. Skema lama menggunakan fallback terukur.

Objek `evidence` opsional bertahan melewati penggantian daemon dan retensi normal:

| Bidang | Arti |
| ----- | ------- |
| `epoch`, `since`, `firstTrackedId` | Cakupan riwayat yang tercatat; tidak ada jaminan yang disimpulkan untuk data sebelumnya |
| `producedThrough` | Urutan lokal tertinggi yang dihasilkan dalam penyangga ini |
| `releasedThrough` | Urutan berurutan yang tidak lagi tertunda; dapat mencakup pembuangan atau pengusiran |
| `committedThrough` | Tanda terima payload berurutan yang tahan lama dari `firstTrackedId`; berhenti pada entri yang tertunda, belum terverifikasi, atau hilang |
| `committedRows` | Entri yang dikonfirmasi oleh commit basis data awal atau rekonsiliasi terikat payload berikutnya |
| `discardedRows` | Entri yang ditolak secara permanen dan dilepaskan setelah mencatat penolakan |
| `unverifiedRows` | Entri yang dilepaskan tanpa bukti payload yang tahan lama |
| `evictedRows` | Entri yang belum terkirim yang dihapus oleh batas penyangga lokal |
| `lastCommittedAt`, `lastLossAt` | Stempel waktu tersimpan untuk commit yang terkonfirmasi dan kehilangan yang diketahui |
| `reconciliation` | `verifiedRows`, `restoredRows`, `lastReconciledAt` berikutnya, dan cakupan bukti (`master` atau `source`) |

Jumlah `unverifiedRows` nol mencakup epoch yang tercatat ini sejak `firstTrackedId`. Baris tersangga yang lebih lama dapat memiliki `syncOutcome = NULL` karena penerimanya mendahului pencatatan tanda terima. Ketiadaan tersebut tidak menetapkan persistensi maupun kehilangan; baris tersebut berada di luar batas rekonsiliasi ini dan tidak disertifikasi secara diam-diam.

Bidang urutan ini berbentuk string untuk menjaga presisi bilangan bulat. Batas sebelum entri terlacak pertama berarti belum ada tanda terima berurutan yang terbukti. Penghitung berlaku untuk epoch pelacakan yang dinyatakan. Kehilangan tetap terlihat bahkan ketika antrean menjadi kosong; restart atau siklus retensi tidak boleh menghapusnya.

Master menyimpan hasil setiap tanda terima dalam transaksi yang sama dengan datanya. Balasan yang hilang dan batch yang diulang tetap mempertahankan hasil tersebut: pembuangan sebelumnya tidak pernah menjadi duplikat yang di-commit. Jika pencatatan pembuangan gagal, sumber menjaga entri tersebut tetap tertunda. Mulai migrasi `015_persistent_metrics`, metrik ditulis melalui adaptor PostgreSQL Titan dalam transaksi yang sama. Oleh karena itu, tanda terima yang berhasil membuktikan bahwa payload maupun entri buku besarnya telah di-commit. Stempel waktu pengukuran asli dan node sumber yang terautentikasi tetap dipertahankan.

Pada daemon slave yang diperbarui, adaptor SQLite Titan menulis riwayat grafik dan outbox replikasi dalam satu transaksi. Penulisan outbox yang gagal akan me-rollback keduanya; percobaan ulang dengan ID sampel yang sama tidak memasukkan duplikat ke antrean. Ini menggantikan watermark polling yang dapat melewatkan sampel yang tertunda. Retensi grafik tidak pernah menghapus entri outbox yang belum terkirim.

`unverifiedRows` historis tidak secara otomatis dipromosikan oleh pembaruan versi. Tujuan dalam memori yang lebih lama mungkin telah menerima nilai tanpa menyimpan sampel aslinya secara persisten. Node yang lebih lama dapat langsung menerima tanda terima tahan lama yang baru, tetapi memerlukan pembaruan backend-nya sendiri untuk mendapatkan outbox lokal atomik. Batas penyangga dan penghitung kehilangan yang diketahui tetap berlaku; lihat [diagnostik persistensi metrik](./observability.md#metric-persistence-and-confirmation).

### Rekonsiliasi tanda terima metrik historis {#reconcile-historical-metric-receipts}

Gunakan `omnitron --json node reconcile <node>` untuk memeriksa entri metrik yang dipertahankan dan dilepaskan. Tambahkan `--restore` jika Anda bermaksud memperbaiki riwayat yang teridentifikasi. Halaman dibatasi oleh jumlah entri dan byte, menetapkan epoch/batas sumber, dan mengembalikan kursor keyset. Pengumpulan dan replikasi normal terus berjalan secara independen.

Sampel hanya cocok jika nama metrik, aplikasi, node sumber, label, stempel waktu asli, dan nilainya cocok. Grafik yang di-resample bukan merupakan sampel sumber yang persis. Penggunaan ulang identitas dengan konten yang berbeda akan menggagalkan transaksi. Riwayat yang hilang dipulihkan menggunakan identitas sampel yang stabil dan adaptor PostgreSQL Titan yang sama seperti penyerapan normal. Memulihkan titik lama tidak menggantikan nilai gauge terbaru.

Jurnal `sync_reconciliations` milik master mencatat bukti `present` atau `restored` baru, hash payload, identitas sampel, epoch sumber, hasil buku besar asli, ID tanda terima, dan waktu verifikasi. Sampel yang dipulihkan, bukti, dan penghitung ringkasan di-commit bersama-sama. Klaim `sync_ingested` asli tetap dipertahankan: perbaikan hari ini tidak membuktikan bahwa penerima lama meng-commit data pada pengiriman aslinya.

Pada sumber, bukti harus cocok dengan payload imutabel yang masih dipertahankan dan epoch-nya. Jurnalnya, pengurangan `unverifiedRows`, dan penambahan `committedRows` di-commit dalam satu transaksi SQLite WAL/FULL. Konfirmasi tersebut memesan penulis SQLite sebelum membaca snapshot sumber, sehingga penyerapan langsung yang terjadi bersamaan tidak dapat membatalkan peningkatan baca-ke-tulis yang ditunda. `syncOutcome` dan `syncedAt` asli tidak berubah. Halaman yang diulang dan respons yang hilang tidak dapat menghitung atau memulihkan entri dua kali. Coba ulang kursor yang sama setelah kegagalan; tidak diperlukan reset antrean atau pemulihan basis data. Kategori lain, payload yang dipangkas, entri yang ditolak, konten yang bertentangan, dan epoch lain tidak dapat disertifikasi oleh jalur pemulihan metrik ini.

Jurnal opsional memiliki riwayat `sync_reconciliation_migrations` ber-checksum miliknya sendiri, menggunakan runner migrasi publik Omnitron melalui Titan/Kysera. Ini menambahkan dua tabel dan membiarkan registri inti tidak berubah. Worker yang telah ditinjau dan dibangun dengan kode yang sama dapat merekonsiliasi node yang lebih lama bersama daemon yang sedang berjalan, tanpa mengubah kepemilikan aplikasi atau unit layanan. Sematkan dan verifikasi worker, gunakan dependensi native node yang ada, dan uji pembukaan ulang basis datanya dengan runtime yang lebih lama terlebih dahulu. CLI normal menggunakan RPC dan tidak pernah memasang worker secara implisit.

Pemulihan menghormati `monitoring.metrics.historyMaxAge`; data yang sudah di-commit yang hilang setelah retensi tidak dihidupkan kembali secara diam-diam. Bukti mencatat commit masa lalu, bukan retensi payload tanpa batas atau ketersediaan replika/cadangan. Jurnal bukti mempertahankan hash dan identitas secara independen dari retensi grafik dan antrean, tanpa payload penuh. Selama masih ada celah historis yang belum terselesaikan atau kehilangan yang tercatat, batas berurutan bersifat konservatif dan dapat tetap berada pada batas sebelumnya. Batas tersebut hanya bergerak melampaui ketidakpastian tersebut ketika semua celah telah diselesaikan dan tidak ada lagi kehilangan yang diketahui. CLI dan Console membedakan jumlah yang terverifikasi/dipulihkan dari riwayat yang belum terselesaikan; jurnal bukti yang tidak dapat dibaca tetap menjadi kesalahan diagnostik eksplisit.

### Riwayat sebelum tanda terima pengiriman {#history-before-delivery-receipts}

Data sebelum `firstTrackedId` tidak memiliki bukti pengiriman permanen asli. Perintah `node reconcile` biasa sengaja tetap berada di dalam batas pelacakan tersebut. Audit riwayat yang tersimpan secara terpisah dapat memastikan apa yang ada saat ini tanpa menulis ulang klaim asli atau memundurkan batas tersebut.

Gunakan urutan ini saat memulihkan riwayat lama:

1. Simpan snapshot SQLite yang konsisten di node asalnya sebelum retensi antrean menghapus lebih banyak bukti. Inventarisasi snapshot yang lebih lama dan cadangan PostgreSQL; kecualikan database validasi dan rekaman smoke-test sintetis.
2. Verifikasi identitas sumber yang tumpang tindih terhadap konten lengkapnya. Gabungkan snapshot yang berulang berdasarkan urutan buffer asli atau UUID log. Catat hash file sumber, batas waktu persis, jumlah baris, dan rentang urutan yang hilang.
3. Periksa halaman terbatas terhadap tujuan. Metrik harus sesuai dengan nama asli, nilai, stempel waktu, dan label yang dinormalisasi. Gauge yang diambil sampel ulang bukan merupakan pengukuran asli. Log SQLite lama menyimpan milidetik alih-alih urutan mikrodetik yang dikirimkan: bandingkan pada presisi yang dipertahankan, termasuk semua bidang terstruktur dan jumlah rekaman yang sama.
4. Pulihkan hanya rekaman yang hilang dan memenuhi syarat. `reconcileHistoryPage` menggunakan adaptor transaksi PostgreSQL Titan; payload, bukti halaman, dan penghitung progres di-commit bersama dengan pengaturan PostgreSQL yang tahan lama. Jaga agar transport terautentikasi, runtime native, serta anggaran memori/halaman tetap eksplisit pada worker pemeliharaan yang ditinjau. Daemon tidak pernah menginstal atau mengeksekusinya secara implisit.
5. Ulangi perbandingan konten read-only setelah pemulihan. Simpan snapshot dan laporan audit, termasuk rentang yang belum terselesaikan atau keterbatasan presisi apa pun.

File mentah dapat menyediakan event tambahan yang tidak ada dalam snapshot database. Pertahankan file asli di host-nya, termasuk rentang byte tetap untuk file yang aktif. Impor hanya rekaman dengan stempel waktu absolut yang dapat dipercaya dan identitas event yang tidak ambigu. Periksa konten terstruktur lengkap serta waktu dan pesan event yang ada sebelum menyisipkan: ketidakcocokan metadata adalah kasus eksplisit yang belum terselesaikan, bukan izin untuk menambahkan duplikat atau menimpa baris lama. Tetap arsipkan baris tanpa tanggal dan rekaman multibaris yang tidak lengkap; jumlah baris fisik bukanlah jumlah event yang hilang.

Tabrakan waktu/pesan hanya dapat diselesaikan dengan bukti identitas tambahan. Misalnya, dua rekaman siklus hidup yang berdekatan dapat menyebutkan nilai `workerId` yang berbeda pada milidetik yang sama. Bandingkan baris asli, hash-nya, dan semua bidang yang tersimpan sebelum memperlakukannya sebagai dua event. Nilai metadata yang berbeda saja tidak membuktikan apakah event tersebut hilang atau merupakan event yang sama yang mengalami transformasi.

Catat pemulihan yang telah ditinjau sebagai `HistoryManifest` baru dengan `resolvesGap`: `sourceId`, `gapIndex`, `gapDigest` (dari `historyGapDigest`), `evidenceDigest`, dan `explanation` yang ringkas. Referensi tersebut harus cocok dengan sumber yang sudah terverifikasi pada node dan kategori yang sama, dengan jumlah celah positif yang diketahui dan sama dengan jumlah yang diharapkan oleh sumber baru. Manifes asli dan bukti halaman tetap tidak berubah. Jumlah yang tidak diketahui, sidik jari yang berubah, pemulihan yang saling bersaing, dan rekaman yang kedaluwarsa tidak dapat menutup celah. Hanya transaksi akhir dengan setiap baris yang diharapkan dan rantai hash yang benar yang memaparkan bukti pemulihan terpisah. Ini adalah operasi pemeliharaan yang ditinjau, bukan RPC baru yang menerima flag resolusi sembarang.

`sync_history_sources` menyimpan manifes yang tidak dapat diubah dan progresnya; `sync_history_pages` menyimpan hash halaman yang terurut dan hasil commit. Riwayat migrasi terpisah dengan checksum-nya menggunakan runner Omnitron/Titan/Kysera. Halaman membentuk rantai hash yang digest akhir dan jumlah total barisnya harus cocok dengan manifes sumber. Respons yang hilang dapat memutar ulang halaman yang sama; data yang berubah, rantai yang terputus, atau identitas yang berkonflik menggagalkan transaksi. Impor parsial tetap berstatus parsial secara eksplisit. Ingesti normal, live gauge, penghitung sumber, dan kepemilikan aplikasi tidak terpengaruh.

Periksa cakupan dengan `omnitron node check <node>` atau perluas **Riwayat sebelum tanda terima · cakupan dan celah** di diagnostik node Console. Keduanya membaca DTO `history` yang sama: batas waktu sumber, baris yang diperiksa/diharapkan, jumlah yang ada/dipulihkan, waktu verifikasi, presisi stempel waktu yang dipertahankan, dan celah eksplisit. Celah yang dipulihkan menampilkan penjelasan, waktu verifikasi, dan ID sumber terpisah di bawah `resolved`; celah yang belum terselesaikan tetap terlihat. Rentang sumber yang terverifikasi tidak mensertifikasi riwayat sebelumnya. Jumlah baris hilang yang tidak diketahui tetap tidak diketahui; antrean yang kosong tidak dapat mengubahnya menjadi nol.

Patuhi kebijakan retensi yang dikonfigurasi selama perbaikan. Pemulihan metrik menolak titik di luar batas waktu riwayatnya. Log yang hilang di luar batas waktu log yang dipilih dihitung sebagai `expiredRows` dan tetap berada di arsip sumber yang disimpan; log tersebut tidak disisipkan kembali hanya untuk dipangkas lagi. Bukti commit menjelaskan audit pada waktu tertentu, bukan retensi permanen untuk setiap payload. Cadangan database dapat secara independen membuktikan UUID log yang ada beserta konten lengkapnya tanpa membuat salinan kedua di tabel live.

### Bundel node native yang dapat direproduksi {#reproducible-native-node-bundles}

Siapkan pembaruan daemon native di samping versi yang sedang berjalan. Bundel yang menyertakan `package-lock.json` diinstal dengan `npm ci --omit=dev`; penginstal menolak perubahan apa pun pada lock tersebut sebelum menerbitkan direktori kandidat. Bundel lama tanpa lock mempertahankan jalur instalasinya, tetapi versi dependensi transitifnya tidak dibekukan. Sertakan dan validasi lock saat menyiapkan peluncuran fleet yang dapat diulang.

Instalasi dan aktivasi dilakukan secara terpisah. Instalasi memverifikasi hash arsip, menginstal ke direktori sejajar yang baru, mengeksekusi CLI-nya, dan mencatat pohon dependensi yang dihasilkan. Penggunaan ulang versi tersebut memverifikasi tanda terima instalasi lengkapnya. Proses ini tidak memperbaiki rilis yang sedang berjalan secara langsung di tempatnya. Dependensi native harus dibangun dan diuji terhadap OS, arsitektur, dan runtime Node target; runtime beku macOS bukanlah bundel Linux.

Daemon yang masih memiliki proses aplikasi memerlukan restart terkontrol untuk pembaruan node penuh. Ambil terlebih dahulu inventaris aplikasi yang sedang berjalan dan berhenti secara persis, kebijakan boot proyek, versi framework saat ini, unit layanan, state privat, dan antrean replikasi. Setiap aplikasi harus mendeklarasikan apakah dependensinya independen atau menyediakan kontrak pengikatan framework yang dapat dibalik. Verifikasi pengikatan kandidat maupun pemulihan pengikatan sebelumnya pada salinan terisolasi sebelum pemeliharaan. Pertahankan rilis aplikasi, kredensial, dan data selama rollback; jangan pernah memulihkan database replikasi lama menimpa entri yang dikumpulkan setelah pencadangan.

Sebelum aktivasi, Omnitron membaca deklarasi bootstrap di disk dari aplikasi yang sebelumnya online menggunakan pembaca terisolasi milik kandidat, executable Node yang melayani, argumen preload, direktori kerja, dan environment privat. Pembacaan yang gagal menolak transisi sebelum proses apa pun dihentikan atau dependensi diikat ulang; CLI dan Console menerima kegagalan pembaruan yang sama. Environment tersebut tetap berada di node dan tidak ditulis ke dalam inventaris atau tanda terima pemulihan. Jalur bootstrap yang identik diperiksa sekali, aplikasi offline tidak diimpor, dan aplikasi klasik tetap tercakup oleh kontrak pengikatan dan kesehatannya. Pembacaan ini memiliki batas waktu total dua menit. Hal ini memvalidasi loader terhadap pengikatan aplikasi saat ini; ini tidak menggantikan pengujian pengikatan kandidat pada salinan terisolasi.

Pembacaan deklarasi tidak mengimpor setiap modul worker. Sebelum mengganti runtime aplikasi yang terisolasi atau dipin, verifikasi graf dependensi npm fisiknya secara lengkap serta hash paket dan addon native-nya. Dependensi yang dideklarasikan sebagai `process`, `buffer`, atau `events` adalah paket npm meskipun Node memiliki modul bawaan dengan nama yang sama; manifes yang menggantinya dengan modul bawaan dapat lolos pemeriksaan hash namun gagal saat mengimpor seperti `process/`. Simpan verifikator dan snapshot dependensi setiap registrasi bersama artefaknya, dan tolak snapshot yang tidak lengkap sebelum menghentikan aplikasi.

Perbarui satu node dalam satu waktu. Verifikasi kesehatan, autentikasi RPC, dan progres replikasi setiap aplikasi yang sebelumnya berjalan sebelum berpindah ke node berikutnya. Daemon yang berjalan saja tidak memenuhi pemeriksaan ini. [Alur kerja serah terima backend](./backend-handoff.md) hanya tersedia setelah transisi pemilik residen yang disiapkan secara terpisah; pembaruan bundel normal tidak mengubah kepemilikan proses atau akun sistem secara diam-diam.

### Pembaruan bergulir dan penggantian database {#rolling-upgrades-and-database-replacement}

Perbarui master dan node secara independen. Master baru melampirkan tanda terima berversi dengan `committedIds` dan `discardedIds`; node lama mengabaikan bidang tambahan tersebut. Node baru tetap menerima pengakuan lama, dengan mencatatnya sebagai belum terverifikasi. Worker yang hanya melakukan push ke penerima kustom perlu mendukung pull terautentikasi sebelum memperbarui pengontrolnya. Periksa status mesh yang baru dan tanda terima baru sebelum melanjutkan peluncuran.

ID yang tertunda saat ini tetap tidak berubah selama migrasi SQLite. Entri yang baru ditambahkan menggunakan epoch buffer acak persisten dan urutan pada wire. Oleh karena itu, database lokal baru tidak dapat bertabrakan dengan ID database sebelumnya di buku besar master. Tanda terima dari epoch lain akan ditolak. Memulihkan snapshot database tidak sama dengan membuat database baru: pulihkan seluruh state-nya bersama-sama dan koordinasikan pemutaran ulang dengan master. Jangan menyalin tabel atau mengatur ulang urutan secara manual.

Bukti SQLite menggunakan runner migrasi publik Omnitron, yang didukung oleh Titan dan Kysera. Perubahan skema dan riwayat migrasi di-commit bersama-sama. Migrasi ini bersifat aditif dan tidak memiliki rollback otomatis yang destruktif. Master yang lebih lama dapat mengakui batch node baru, tetapi tanda terimanya tetap belum terverifikasi. Setelah sebuah node mulai memancarkan ID berkualifikasi epoch, penurunan versi binernya memerlukan rencana kompatibilitas eksplisit: produsen yang lebih lama akan kembali ke ID numerik dan dapat mengirim ulang entri yang tertunda di bawah kunci buku besar yang berbeda. Pemeriksaan kompatibilitas backend mencakup registri migrasi master dan node lokal. Migrasi master `014_replication_receipts` menandai hasil historis sebagai belum terverifikasi karena pembuangan sebelumnya tidak dapat disimpulkan secara andal. Buku besar deduplikasi memiliki jendela retensi; ia bukan arsip exactly-once yang tidak terbatas.

## Mengirimkan pembaruan sistem Linux {#linux-system-delivery}

Host Linux yang terdaftar dapat menerima operator yang terkualifikasi dan rencana host
sementara layanannya saat ini tetap berjalan. Perlakukan pengiriman dan aktivasi sebagai
persetujuan terpisah. Gunakan akun administrator dan simpan
ID inbox, digest manifes, dan tinjauan asli untuk setiap host.

| Tahap | Perintah | Bukti yang perlu disimpan |
| --- | --- | --- |
| Identifikasi host | `omnitron fleet rollout delivery-recipient <node>` | Registrasi administratif yang disematkan (pinned). Perintah ini membaca catatan controller tanpa menghubungi node. |
| Terima arsip receiver | `omnitron fleet rollout import-receiver-catalog <directory>` | Tinjauan katalog lokal atas arsip asli dan bukti kualifikasi independen. |
| Ikat receiver | `omnitron fleet rollout import-receiver <binding>` | ID inbox lokal dan manifes untuk penerima yang dipilih. |
| Instal receiver | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` mengembalikan sebuah digest. `install` dan `inspect` memerlukan digest tersebut beserta manifes aslinya. Anggaran volume pra-transfer dan pasca-ekstraksi mencadangkan `runtimeReserveBytes` (1/64 kapasitas, 1–8 GiB) ditambah arsip, verifier, sumber, salinan, dan pembulatan pada `/root` dan `/root/.omnitron-maintenance/runtime/releases` (ketika pembacaan volume lengkap tersedia, penolakan akibat defisit melampirkan kekurangan byte yang tepat per peran). Penolakan cadangan pra-salin yang terkonfirmasi mencatat `runtime-copy-refused` (`copy-refused.json`, audit `refused-before-copy`); slot kosong dengan hasil yang tidak diketahui mencatat `passive-receiver-vacancy` (`replayAuthorized: false`). Gunakan `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> ...` dengan inspektur terinstal independen untuk menyelesaikan passive receiver yang belum terselesaikan tanpa memutar ulang instalasi asli. Menonaktifkan unggahan passive receiver mencatat tanda terima `upload-retired.json` yang tahan lama sehingga penyiapan katalog berikutnya hanya menjalankan `verify-tree` pada slot yang dinonaktifkan sebelum beralih kembali ke transfer katalog biasa. Instalasi tidak mengubah pilihan runtime. |
| Impor operator atau rencana | `omnitron fleet rollout delivery-import <binding>` | Inbox lokal dan manifes terpisah untuk setiap pengiriman. |
| Kirimkan input | `omnitron fleet rollout delivery <operation> <inboxId>` | Simpan digest penerima dari `review`. Gunakan digest tersebut untuk `operator` atau `plan` serta untuk `inbox-status` atau `inspect` berikutnya. Penyiapan katalog kernel (`stageCatalogRuntime`) menggunakan kembali `runtime.tgz` yang disimpan oleh passive receiver terverifikasi melalui stdin tanpa mengunggah ulang byte yang identik. |
| Tinjau peralihan | `omnitron fleet rollout system-transition prepare <inboxId>` | Gunakan inbox **plan**, manifesnya, tinjauan penerima, dan revisi pemilihan native. Periksa stack yang dikembalikan serta jumlah aplikasi dan kontainer sebelum menyetujui. |
| Amati, segel, atau validasi ulang peralihan langsung | `omnitron fleet rollout system-preview <inboxId>` / `system-transition observe-prepare\|observe\|observe-external\|status` / `system-seal <review\|seal\|observe> <inboxId>` / `system-revalidate <review\|apply\|observe> <inboxId>` | `system-preview` memvalidasi pratinjau runtime yang tersimpan dan boot rollback tersimpan (`coldStackAdmissionProtocol: 1`, `runtimeRestartProtocol: 1`); `observe-prepare` menampilkan satu diagnostik `refusal-<hostReview>-<uuid>.json` yang dibatasi saat gagal tanpa mengulang prepare; `observe-external --review <sha256>` merekonsiliasi instalasi langsung yang diselesaikan secara independen pada rencana schema-5 yang belum dicoba menggunakan digest tanda terima `runtime update status --journal` yang diterima oleh host; `system-seal` (atau `xec update seal-deploy`) menyegel persiapan langsung yang belum terkonfirmasi melalui operator terverifikasi independen tanpa memulai penggantian; `system-revalidate` (atau `xec update revalidate-deploy`) memperbarui pilihan peluncuran preserved-stack yang disegel satu kali melalui operator pembaruan independen dengan entri percobaan/ack/verifikasi yang tahan lama (`node.system-transition.revalidate.<op>`). |
| Pasangan user-manager Linux | `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Pendaftaran baca-saja (`user-enrollment`, `schema: 1`, `activationAuthorized: false`), menempatkan arsip operator user-manager yang terkualifikasi (`xec host-operator --user-pair`), mengamati dan mengirimkan rencana `userDeploymentPolicy` schema-1, serta mengeksekusi atau mengamati perintah user-pair residen yang disetujui (`xec update deploy <policy>` dengan `kind: 'user'`). |

Ini adalah nama-nama perintah. Gunakan `--help` pada CLI yang disematkan untuk melihat input yang diperlukan.
Hanya `apply` milik transisi yang dapat meminta peralihan yang telah ditinjau. Baik `apply`
maupun `recover` memerlukan digest persiapan asli di `--review`, selain
digest penerima di `--recipient-review`.

#### Mengonfigurasi host Linux kosong sebagai resident slave {#commission-empty-linux-slave}

Untuk host Linux baru yang belum memiliki layanan systemd Omnitron yang terinstal (baik
manajer systemd sistem maupun pengguna melaporkan bahwa `omnitron-owner.service` dan
`omnitron-daemon.service` tidak ada), siapkan pasangan unit yang dihentikan dalam tiga
langkah terpisah:

1. Di bawah akun layanan non-root khusus (dengan `OMNITRON_HOME` sama dengan
   `~/.omnitron` miliknya), periksa dan tulis hanya kebijakan resident slave
   (`config.json` dengan `executionHost.enabled: true`, dilacak oleh
   `runtime/initial-slave.json`):
   `omnitron --json service initialize-system-slave --check` diikuti dengan
   `omnitron --json service initialize-system-slave <review>`.
2. Di bawah akun khusus yang sama, siapkan unit sistem dengan
   `omnitron service install --scope system --prepare`, lalu terbitkan catatan
   supervisi privat pertama (`supervision.json` dan `execution/`, dilacak oleh
   `runtime/initial-supervision.json`):
   `omnitron --json service publish-initial-system-plan --check` diikuti dengan
   `omnitron --json service publish-initial-system-plan <review>`.
3. Sebagai administrator host (`root`, menggunakan runtime terverifikasi independen dalam
   lingkungan bersih dengan `HOME=/root` dan tanpa `OMNITRON_HOME`, `NODE_OPTIONS`, atau
   `NODE_PATH`), tinjau, instal, atau amati pasangan unit `/etc/systemd/system`
   yang dihentikan (menulis penanda di bawah `/var/lib/omnitron-system-pair` dan keluar dengan
   `1` saat `partial`):
   `omnitron --json service system-pair-initial <review|install|observe> --publication <base64url> [--review <digest>]`.

Untuk penggantian cold A→C langsung tanpa pengawasan bagi ketiga peran pada systemd Linux
(termasuk systemd 249, menggunakan argumen literal `systemd-run`), gunakan
`xec update deploy <policy>` atau `xec update host-auto <policy>` saat kandidat C
mengiklankan `directPairRestartProtocol: 1` (terkualifikasi pada Node `22.23.4` atau `24.10.0`
dengan dua tanda terima build native berturut-turut `[A, C]`, melatih rollback otomatis
setelah 3 pemeriksaan tidak sehat selama minimal 30 detik). `xec update deploy` menyimpan
`acceptedUnits` (sidik jari SHA-256 unit owner/guardian) di `operation.json`
untuk pendaftaran kebijakan berikutnya, mendukung `releaseTrees` dalam kebijakan untuk memverifikasi
relokasi pohon aplikasi yang disetujui sebelum penyiapan (staging), saat penerimaan, dan saat
rollback, serta hanya membersihkan file `runtime.tgz` duplikat inbox yang terverifikasi setelah
penerimaan yang tahan lama (sementara instalasi receiver penerus biasa dengan `receiverRetentionProtocol: 1`
hanya menonaktifkan `source/` dan `runtime.tgz` duplikat dari unggahan sebelumnya di bawah
lease bila anggaran RPC masih mencukupi, tidak pernah pada `inspect`, dan setelah
pembaruan cold lingkup sistem atau pengguna Linux yang terkonfirmasi, controller secara otomatis
menurunkan tepi rollout yang diterima berturut-turut dan mengirimkan lease retensi terpisah
— `service system-transition retire --retention <hex>` atau
`service user-pair-retention --request <hex>` — dengan memverifikasi keempat penyimpanan SQLite
lokal, proses aktif, serta artefak current/rollback/bootstrap sebelum
melepaskan dan menghapus runtime yang digantikan serta mengaudit
`node.runtime.retention`). Sebelum mentransfer artefak berukuran besar, periksa penggunaan disk
host yang dialokasikan dengan `pnpm exec xec host-usage --node-id <uuid> --fingerprint <pin> [--tree root|outside-service|outside-workers|producer|service-data|runtime|capacity]`
(menghasilkan Pipeline baca-saja yang memeriksa pin SSH sebelum menjalankan GNU `du`
berprioritas idle yang dibatasi, atau kapasitas/inode `df` untuk `/` dan `/home` dengan
`--tree capacity`). Untuk host user-manager Linux (`kind: 'user'`), periksa
host yang terdaftar secara baca-saja dengan `omnitron --json fleet rollout user-enrollment <file>`,
daftarkan arsip operator terverifikasi di bawah
`$OMNITRON_HOME/user-pair-operators/<review>` dengan
`xec host-operator <commit> ... --user-pair [--native-archive <file>]`, lalu jalankan
`xec update deploy <policy>` untuk penyiapan backend tinjauan tunggal,
penahanan/verifikasi/pelepasan gateway yang disematkan ke rilis/penerima
(`omnitron stack maintenance --user-hold <hex>`), serah terima user-pair residen
(`verifyManagedBoot`), dan penonaktifan pasca-penerimaan terhadap paling banyak satu salinan
`.install-<token>` yang belum diterbitkan dari penginstal mati yang sebelumnya dinonaktifkan. Gunakan
`xec update fetch <commit> ... [--baseline-catalog <file>] [--native-archive <file>]`
untuk memisahkan pengunduhan arsip dari kunci pembaca terhadap `NATIVE.json` yang telah ditinjau
atau gunakan kembali ZIP GitHub Actions privat yang terverifikasi,
`xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run | --review <digest> [--observe]]`
untuk menyegel persiapan langsung yang belum terkonfirmasi tanpa memutarnya ulang,
`xec update revalidate-deploy <node-id> <request-id> --pins <file> --renewal <file> [--dry-run | --review <digest> [--observe]]`
untuk memperbarui pilihan peluncuran preserved-stack yang disegel satu kali melalui
operator pembaruan independen,
`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>]`
untuk menonaktifkan entri `pending: 'prepare'` yang usang di jurnal lokal setelah
instalasi langsung yang diterima atau relokasi historis yang terverifikasi (tidak pernah pada apply yang
tidak pasti), dan `xec host-client` untuk menghasilkan peluncur `0700` yang melepaskan hak root melalui
`runuser` untuk CLI yang dipilih oleh akun layanan.

**Jika balasan hilang**, pertahankan kotak masuk yang sama. Untuk instalasi receiver, gunakan
`receiver inspect`. Untuk pengiriman pasif, bandingkan `delivery inbox-status`
dengan `delivery inspect`. Untuk transisi, periksa `system-transition status` /
`observe` serta tanda terima instance dan
operator awal sebelum mempertimbangkan pemulihan. Mengirim permintaan apply lain
dapat mengganggu pergantian yang sudah berjalan.

### Di mana host mengambil alih {#linux-host-operations}

Pada penerima, `omnitron service system-delivery` memeriksa endpoint,
akun, dan instance fisik yang terdaftar sebelum menerima file;
`omnitron service receiver-completion` dan `omnitron service receiver-retention`
menangani penyelesaian receiver pasif serta pembersihan unggahan sebelumnya;
`omnitron service system-preview` membaca pratinjau runtime yang dipertahankan sekaligus
pemeriksaan boot rollback yang tersimpan di bawah akun layanan; dan
`omnitron service system-transition` (`prepare`, `apply`, `recover`,
`observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`,
`verify-forward`, `retire` dengan `--retention <hex>`) mengawasi transisi pasangan
systemd yang telah ditinjau (dengan `omnitron service system-seal` tersembunyi yang menyegel
persiapan langsung yang belum dikonfirmasi dan `omnitron service system-revalidate` tersembunyi
yang memperbarui pilihan peluncuran stack terpreservasi yang tersegel satu kali). Untuk commissioning
host kosong, akun khusus menjalankan `initialize-system-slave` dan
`publish-initial-system-plan`, sedangkan administrator root menjalankan
`system-pair-initial`. Untuk host user-manager Linux,
`omnitron service user-enrollment` (hanya-baca), `omnitron service user-operator`,
`user-pair-prepare`, `user-pair-import`, `user-pair` (`execute`, `observe`),
worker tersembunyi `omnitron service user-pair-maintenance`, dan worker tersembunyi
`omnitron service user-pair-retention` menangani pendaftaran hanya-baca,
penempatan operator ber-lease, pengikatan rencana, penahanan gateway, eksekusi sekali pakai, dan
penghentian runtime yang sudah tergantikan. Rekonsiliasi di sisi host dapat memeriksa operasi yang terinterupsi.
Boot maju setelah penggantian eksternal memerlukan digest `review-forward`
terpisah. `omnitron service system-transition-worker` adalah worker tersembunyi
yang diluncurkan oleh mekanisme transisi. Jangan memanggilnya secara manual.

Lihat [panduan peningkatan host 0.4.49](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/HOST-UPGRADES.md),
[panduan penyelesaian receiver](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/docs/receiver-completion.md),
[panduan deployment](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/DEPLOYMENT.md), dan
[panduan kapasitas cluster](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/CLUSTER-CAPACITY.md)
untuk input kualifikasi, kondisi penerimaan, kebijakan kapasitas replika, dan prosedur pemulihan.

### Kapasitas cluster dan penerimaan bergulir {#cluster-capacity-and-rolling-admission}

Deklarasikan `capacity` (`StackCapacity`) opsional pada sebuah stack di `omnitron.config.ts` untuk
menghitung replika yang dibutuhkan (`serving + reserveNodes` dari koneksi puncak, permintaan
puncak per detik, dan headroom) serta biaya host minimum opsional. Deployment cluster
bergulir akan terjeda secara otomatis jika host lain yang siap kurang dari `required - 1`
(dengan observasi berusia `<= 30s`), memprioritaskan pemilik migrasi diikuti oleh
slot yang terkonfirmasi kosong atau berhenti, serta mengunci alokasi database Redis tingkat stack sebelum
pemilihan per node. Periksa dan siapkan penambahan dengan
`omnitron topology capacity <project> <stack> [--draft]`.

## Pola multi-wilayah {#multi-region-patterns}

Gunakan ID cluster dan database otoritas yang berbeda untuk setiap wilayah independen. Satu
control plane lintas wilayah mengharuskan setiap peserta menjangkau primary
yang dapat ditulis yang sama dalam anggaran lease-nya. Node yang dikelola secara independen dapat
menggunakan inventaris fleet dan replikasi tanpa mendaftar ke dalam cluster.

## Kehilangan konektivitas dan failover database {#connectivity-loss-and-database-failover}

Controller yang terpartisi kehilangan otoritas yang dapat digunakannya ketika pembaruan gagal atau
tenggat waktu lokal terlewati. Worker yang tidak dapat membaca primary otoritatif
menolak efek penghentian baru. Standby yang dapat dibaca tidak dapat mengotorisasi penghentian.
Setelah pemulihan database, bandingkan riwayat lease yang dipulihkan dengan epoch
yang diterima oleh penerima. Epoch yang lebih lama atau inkarnasi yang berkonflik pada epoch
yang sama memerlukan rekonsiliasi. Pertahankan pemilik aplikasi yang ada dan periksa
tanda terima node sebelum mencoba ulang operasi parsial.

## Operasi {#operations}

| Tujuan | Perintah |
| ---- | ------- |
| Periksa status cluster | `omnitron cluster status` |
| Lepaskan kepemimpinan saat ini (administrator) | `omnitron cluster step-down` |
| Daftarkan node | `omnitron node add --name N --host H ...` |
| Periksa semua node | `omnitron node check` |
| Tampilkan anggota fleet & penahanan | `omnitron fleet list` |
| Terapkan penahanan penempatan (drain) | `omnitron fleet drain <member-id> [--apply]` |
| Lanjutkan anggota yang di-drain | `omnitron fleet resume <member-id> --revision <rev> [--apply]` |
| Lepaskan anggota ter-drain yang offline (admin) | `omnitron fleet release-offline <member-id> --revision <rev> [--apply]` |
| Konektivitas per node | `omnitron node check <id>` |
| Latihan pengiriman peringatan | `omnitron node alert-drill <node> [--reconnect]` |
| Rekonsiliasi metrik worker | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| Status fleet | `omnitron fleet status` |
| Kesehatan fleet | `omnitron fleet health` |
| Metrik fleet | `omnitron fleet metrics` |

## Anti-pola {#anti-patterns}

- **Memperlakukan leader yang teramati sebagai otorisasi untuk efek berikutnya.** Wajibkan
  epoch terkini pada transaksi database atau penerima jarak jauh.
- **Database independen untuk controller dalam satu namespace koordinasi.** Semua
  pesaing harus menggunakan satu otoritas yang dapat ditulis yang pemulihannya mempertahankan epoch.
- **Mencampur pemungutan suara peer lawas dengan lease PostgreSQL.** Transisikan semua peserta
  yang aktif melalui rencana yang telah ditinjau sebelum menerima pekerjaan terkoordinasi.
- **Menghapus baris lease yang kedaluwarsa.** Hal ini mereset fencing epoch; lepaskan kepemilikan
  tanpa menghapus riwayatnya.
- **Penantian pool/kunci tanpa batas.** Konfigurasikan tenggat waktu akuisisi pool yang terbatas;
  operasi lease sudah membatasi pernyataan SQL dan penantian kunci.
- **Memperlakukan `OmnitronSync` sebagai RPC latensi rendah.** Layanan ini adalah replikasi
  batch dengan irama penarikan master nominal 15 detik. Untuk koordinasi lintas-daemon
  waktu nyata, gunakan RPC langsung ke layanan terkait.
- **Mengedit `data/daemon-state.db` milik slave dan mengharapkannya terpropagasi.**
  Slave berada di hilir konfigurasi master. Perubahan akan ditimpa pada
  sinkronisasi berikutnya.

## Lihat juga {#see-also}

- [Arsitektur](./architecture.md#cluster-subsystem) — di mana
  cluster berada
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [Referensi layanan](./services-reference.md) — `OmnitronFleet`,
  `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [Daemon](./daemon.md#daemon-configuration) — kolom konfigurasi cluster

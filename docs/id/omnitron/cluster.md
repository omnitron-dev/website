---
sidebar_position: 9
id: "id/omnitron/cluster"
slug: "/id/docs/omnitron/cluster"
title: "Klaster + Fleet"
description: "Omnitron multi-node — pemilihan leader, replikasi status, operasi fleet."
locale: "id"
canonicalId: "omnitron/cluster"
canonicalSha256: "e1a5b329822f7466"
---

# Klaster + fleet {#cluster-fleet}

Ketika Anda menjalankan Omnitron di lebih dari satu node, dua subsistem
mengoordinasikannya: **cluster** (pemilihan leader, konsistensi
control-plane) dan **fleet** (inventaris node, kueri lintas node).

Halaman ini membahas keduanya. Operator node tunggal dapat melewati bagian ini — tidak ada
yang berjalan tanpa `cluster.enabled: true` atau node fleet yang
terdaftar.

Diverifikasi terhadap `apps/omnitron/src/cluster/` dan
`apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts`.

Untuk pengenalan visual mengenai terminologi owner, guardian, topologi node, dan Console,
mulailah dengan [panduan arsitektur](./architecture.md).

## Dua peran, dua lapisan {#two-roles-two-layers}

| Lapisan | Konsep | ID layanan |
| ----- | ------- | ---------- |
| Klaster | Leader / follower di antara sekumpulan kecil daemon | `OmnitronCluster` |
| Fleet | Inventaris node, operasi fleet lintas node | `OmnitronFleet`, `OmnitronNodes` |
| Sinkronisasi status | Replikasi batch daemon-ke-daemon | `OmnitronSync` |

Daemon dengan `role: master` berperan sebagai control plane. Daemon dengan
`role: slave` berjalan secara otonom dan melakukan sinkronisasi kembali ke master melalui
`OmnitronSync`. Koordinasi klaster opsional mengamati pemegang lease basis data saat ini melalui
`OmnitronCluster`; mekanisme ini tidak secara otomatis memindahkan kepemilikan aplikasi.

## Kapan menggunakan yang mana {#when-to-use-what}

| Pengaturan | Gunakan |
| ----- | --- |
| Mesin tunggal, tidak memerlukan HA | Tidak keduanya — default `role: master`, tanpa klaster |
| Banyak mesin, tanpa konsep leader (setiap daemon independen) | Fleet — daftarkan node, lakukan kueri di seluruh node |
| Banyak controller yang memerlukan observasi otoritas bersama | Koordinasi lease PostgreSQL opsional; efek eksternal tetap memerlukan fencing penerima |
| Multi-wilayah dengan edge otonom yang melakukan sinkronisasi ke master pusat | Pola peran Fleet + master-slave (tidak perlu klaster) |

## Koordinasi berotoritas PostgreSQL {#postgresql-authoritative-coordination}

`LeaderElection` kini menggunakan penyedia opsional
`@omnitron-dev/titan-database/coordination`. Sebuah baris pada
`titan_database_leases` mencatat identitas controller, incarnation baru untuk
setiap masa hidup proses, epoch desimal yang persisten, serta waktu kedaluwarsa yang diukur oleh PostgreSQL.
Migrasi `016_cluster_lease` membuat tabel ini melalui fasad migrasi Omnitron.
Penyedia tidak membuat tabel saat startup.

Ini menggantikan implementasi peer-election sebelumnya. `requestVote` dan
`leaderHeartbeat` tidak lagi menjadi metode RPC. Pemanggil jarak jauh tidak dapat mengumumkan dirinya
sebagai leader, mengubah term, atau menekan pemilihan. Semua metode RPC klaster yang tersisa
memerlukan otoritas terautentikasi.

Akuisisi dan pembaruan di-commit secara sinkron. Para kandidat diserialisasi melalui
baris basis data yang sama; pelepasan lease mempertahankan epoch alih-alih menghapusnya.
Pemilik baru menerima epoch yang lebih tinggi. Grant yang sudah kedaluwarsa tidak dapat diperbarui, dan pemilik lama
tidak dapat melepaskan lease milik penerusnya. String desimal mempertahankan epoch di atas
batas integer aman JavaScript.

PostgreSQL menyediakan [penyisipan sadar-konflik](https://www.postgresql.org/docs/current/sql-insert.html),
[penguncian baris](https://www.postgresql.org/docs/current/explicit-locking.html), dan
[jam basis data](https://www.postgresql.org/docs/current/functions-datetime.html).
Semua kandidat harus menggunakan basis data yang sama yang dapat ditulis. Kebijakan pemulihan/failover-nya
harus mempertahankan epoch yang sudah di-commit. Ini adalah koordinasi berbasis basis data, bukan
kuorum Raft independen atau log perintah Omnitron yang direplikasi.

### Otoritas dan fencing efek {#authority-and-effect-fencing}

Worker hanya menerima penghentian stack terkelola setelah memverifikasi tanda tangan Ed25519
controller dan membaca lease saat ini pada primary PostgreSQL yang dapat ditulis. Rencana yang
ditandatangani mengikat klaster dan node yang terdaftar, proyek dan stack sumber, revisi
owner, generasi aplikasi, ID kontainer imutabel, dan waktu kedaluwarsa. Worker
mengingat epoch tertinggi yang diterima dalam status persistennya. Worker memeriksa otoritas
lagi di antara penghentian aplikasi, penghentian infrastruktur, dan penghapusan kontainer.
Lease yang hilang dapat menyisakan penghentian parsial. Periksa hasil per-node dan dapatkan rencana
baru dari leader saat ini sebelum melanjutkan. Pekerjaan yang diterima sebelum perpindahan dapat
diselesaikan. Node yang tidak dapat dijangkau tetap berstatus belum terkonfirmasi.

Gunakan `PostgresLeaseStore.withLease` untuk efek di dalam transaksi PostgreSQL yang sama.
Protokol penerima mendukung `stack.stop` dan `stack.resume-installed`.
Pemulihan mengikat penghentian node terakhir, generasi aplikasi, rilis yang dipertahankan, konfigurasi
peluncuran, dan penempatan ke operasi baru yang ditandatangani. Setiap node memeriksa lease
aktif sebelum membuka owner-nya dan sebelum mengirimkan setiap peluncuran. Peluncuran yang sudah
diterima dapat selesai meskipun terjadi perpindahan kepemimpinan. Peluncuran berikutnya memerlukan otoritas
saat ini. Rencana pemulihan memiliki jendela penerimaan lima menit. Deployment baru dan provisi infrastruktur memerlukan adaptor penerima
terpisah. Lihat [Melanjutkan aplikasi yang terpasang](./projects.md#resume-installed-applications). Failover stateful juga
memerlukan fence yang diberlakukan oleh layanan data. Lihat [gerbang pengiriman](./release-readiness.md).

Controller membatasi kesegaran lokal sejak **sebelum** permintaan basis datanya, menggunakan
waktu monotonik dan penjaga kedaluwarsa wall-clock untuk suspensi host (serta memeriksa
`NodeLease.authorizeRenewal` sebelum memperpanjang lease). Balasan yang tertunda
tidak dapat memulai masa hidup penuh yang baru. Kegagalan basis data, kegagalan pembaruan, atau konfirmasi yang
kedaluwarsa menjadikan controller sebagai follower. Permintaan yang tertunda tidak dapat menghidupkannya kembali
setelah shutdown atau step-down yang diminta operator.

### Mendaftarkan controller atau worker {#enroll-a-controller-or-worker}

Terapkan migrasi Omnitron `016_cluster_lease` ke basis data otoritas bersama.
Konfigurasikan lingkungan layanan daemon dengan `OMNITRON_CLUSTER_DATABASE_URL`.
Berikan hak akses `SELECT`, `INSERT`, dan `UPDATE` kepada controller pada `titan_database_leases`.
Worker hanya memerlukan `SELECT`. Koneksi jarak jauh memerlukan `sslmode=verify-full`.
Gunakan kebijakan failover basis data yang mempertahankan penulisan lease yang telah diakui.

Tetapkan bidang-bidang berikut di `$OMNITRON_HOME/config.json` privat milik instans.
Gunakan ID klaster yang sama di seluruh peserta dan ID penerima yang unik serta stabil per
instalasi. Sematkan `nodeId` yang sesuai milik setiap target dalam topologi stack-nya. Alamat
node dapat berubah secara independen dari identitas yang menerima alokasi.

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

Kedua bidang pengaturan waktu tersebut bersifat opsional. Setiap lease harus mencakup setidaknya tiga interval
heartbeat. Controller juga memerlukan identitas fleet lokal untuk pemilihan. Pendaftaran
persisten worker menolak konfigurasi yang hilang atau identitas yang berbeda saat restart.
Fleet controller tunggal biasa dapat menggunakan mode nonaktif default.

## Layanan RPC `OmnitronCluster` {#omnitroncluster-rpc-service}

| Metode | Autentikasi | Efek |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin atau layanan control-plane | Koordinasi, alasan otoritas, epoch, leader yang diamati, dan kesegaran lease |
| `stepDown()` | administrator | Turun jabatan secara lokal, lepaskan epoch ini, dan tunggu satu interval lease sebelum bersaing lagi |
| `isLeader()` | viewer/operator/admin atau layanan control-plane | Apakah controller ini saat ini memiliki grant segar yang terkonfirmasi |

```bash
omnitron cluster status
omnitron cluster step-down
```

Status mencakup `coordination: 'postgres-lease'`, `authority`, `reason`,
`leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'`, dan
operasi penerima yang didukung oleh backend ini dalam `fencedOperations`.
Gunakan `omnitron --json cluster status` dalam otomatisasi. `participant` membedakan
controller, worker terdaftar, dan daemon mandiri. Worker melaporkan identitas
terdaftarnya. Peer lawas tanpa layanan diagnostik menghasilkan partisipasi tidak diketahui
dan status keluar CLI bukan nol. Preflight pemulihan memeriksa kapabilitas pemilik proses
dan bukti yang dipertahankan secara terpisah.
`term` adalah string epoch desimal, atau `null` ketika tidak ada otoritas yang diamati.
Observasi yang kedaluwarsa tidak memiliki `leaderId`. Bidang `votedFor` sebelumnya telah dihapus.
CLI melaporkan otoritas dan alasan yang sama dengan yang dikembalikan ke diagnostik node Console.

Jika pelepasan lease tidak dapat dikonfirmasi, step-down melaporkan kegagalan; controller
lokal tetap diturunkan jabatannya dan lease basis data kedaluwarsa secara normal. Proses ini tidak pernah
mengklaim bahwa controller lain telah mengambil alih. Penghentian proses juga
membatalkan hasil akuisisi/pembaruan yang tertunda sebelum melepaskan otoritas.

### Batas pembaruan {#upgrade-boundary}

Siapkan ekspansi skema aditif dan simpan artefak rollback yang terverifikasi
sebelum mengganti backend. Proses master/slave yang sudah ada tidak memerlukan koordinasi
klaster yang diaktifkan. Jangan mencampur controller peer-election lawas dan controller lease
dalam control plane yang aktif: nonaktifkan pemilihan lawas pada semua
pesertanya sebelum menerima mode koordinasi baru. Perubahan ini saja
tidak memindahkan beban kerja yang berjalan maupun membuktikan bahwa failover stateful aman.

## Sinkronisasi konfigurasi — `ConfigSyncService` {#config-sync--configsyncservice}

Daemon membuat pelacak hash konfigurasi ketika startup klaster berhasil pada controller.
Pelacak tersebut mengekspos pembantu perbandingan dan sinkronisasi. Distribusi otomatis
file ekosistem antar-controller tidak dihubungkan ke dalam startup daemon. Sediakan
deklarasi yang telah ditinjau pada setiap controller secara independen.

## Layanan RPC `OmnitronFleet` — inventaris node {#omnitronfleet-rpc-service--node-inventory}

Berbeda dari klaster. Fleet adalah sekumpulan node terdaftar apa pun;
node-node tersebut tidak memerlukan pemilihan leader.

| Metode | Autentikasi | Efek |
| ------ | ---- | ------ |
| `listNodes()` | viewer | Semua node fleet terdaftar |
| `getNode({nodeId})` | viewer | Satu node berdasarkan id |
| `getSummary()` | viewer | Kesehatan agregat, jumlah |
| `registerNode(registration)` | operator | Menambahkan node ke fleet |
| `removeNode({nodeId})` | operator | Menghapus |
| `setRole({nodeId, role})` | operator | Mempromosikan / menurunkan jabatan |
| `drainNode({nodeId})` | operator | Menetapkan penahanan penempatan endpoint (`{ success, drainRevision }`); proses yang berjalan tetap aktif |
| `resumeNode({nodeId, drainRevision})` | operator | Menghapus penahanan penempatan ketika heartbeat node masih segar (`<= 30s`) dan `drainRevision` cocok |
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

`FleetSummary` juga melaporkan `drainingNodes` bersama jumlah online/offline. Draining menempatkan penahanan penerimaan pada endpoint persis tersebut (`host` tanpa membedakan huruf besar/kecil + `port`) sehingga penempatan baru melewatinya sementara beban kerja yang berjalan tetap online hingga dimigrasikan atau dihentikan secara eksplisit.

### Keaktifan fleet {#fleet-liveness}

Penjadwal master memperbarui baris terdaftarnya sendiri pada interval pemeriksaan kesehatan yang dikonfigurasi. Kesehatan dan konektivitas jarak jauh berasal dari pemeriksaan terhadap node terdaftar dan observasi mesh yang terautentikasi. Pemanggil tidak dapat memperbarui keaktifan node sembarang dengan menyertakan ID-nya.

Ambang batas deteksi offline fleet dikendalikan oleh
`DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs`
(default `90_000 ms`).

## `OmnitronNodes` — manajemen node lanjutan {#omnitronnodes--extended-node-management}

Layanan fleet menyimpan registri aktif; `OmnitronNodes` menyimpan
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
| ----- | -------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (5 menit per bucket) |

Setiap bucket melaporkan uptime ping / omnitron sebagai persentase `0.0–1.0`.
(Worker health-monitor milik daemon menyimpan jendela retensi yang lebih panjang
— `retentionDays: 90`, `uptimeIntervalMs:
86_400_000` — namun nilai tersebut mengatur penyimpanan pemeriksaan, bukan
pengaturan jendela default metode ini.)

## Sinkronisasi status — layanan `OmnitronSync` {#state-sync--omnitronsync-service}

Mekanisme replikasi master-slave. Slave mengumpulkan metrik, log, trace, dan event peringatan secara lokal. Master menarik batch melalui koneksi Netron yang terautentikasi setiap 15 detik, memprosesnya, lalu memberikan konfirmasi (acknowledge) atas ID yang diterima, duplikat, atau dibuang secara eksplisit. Entri yang gagal tetap berstatus tertunda.

| Metode | Efek |
| ------ | ---- |
| `drainBuffer({limit?})` | Sisi slave: menarik data tertunda tanpa menunggu sinkronisasi berkala |
| `ackDrained({ids, receipt?})` | Melepaskan ID secara atomik dan mencatat hasil yang berhasil di-commit, dibuang, atau tidak terverifikasi |
| `getSyncStatus()` | Ukuran byte/usia antrean terukur, riwayat tanda terima tahan lama, progres berkesinambungan, dan kehilangan yang tercatat |

Untuk riwayat yang dipertahankan, gunakan `readUnverifiedMetrics` dan `acknowledgeReconciliation` melalui [rekonsiliasi pengontrol](#reconcile-historical-metric-receipts). Metode khusus mesin `issueAlertDrill` dan `inspectAlertDrill` menyediakan sisi worker dari [simulasi pengiriman peringatan](./observability.md#alert-drill).

### Kredensial koneksi {#connection-credentials}

Untuk node yang terdaftar, pengontrol selalu membuka terowongan SSH Xec ke daemon dan hanya menyerahkan token bearer-nya ke listener loopback numerik. Port TCP publik yang dapat dijangkau saja hanya mengizinkan pemeriksaan keaktifan (liveness probe). Dialer mesh bawaan mencetak kredensial `service_role` berdurasi lima menit untuk setiap node. Dialer tersebut memperbarui kredensial pada peer Netron yang sama 30 detik sebelum kedaluwarsa, menggabungkan panggilan konkuren dan pembacaan heartbeat. Terowongan SSH dan operasi yang sedang berjalan tetap dipertahankan. Node memeriksa identitas bertanda tangan beserta masa berlakunya secara independen pada setiap pemanggilan.

Pembaruan kredensial memiliki batas waktu sepuluh detik. Kegagalan akan mencegah pengiriman operasi yang menunggu dan melakukan koneksi ulang dengan kredensial baru; hal ini tidak memutar ulang mutasi aplikasi. Tanda tangan yang ditolak akan menghapus cache rahasia penandatanganan node, sedangkan timeout transport tidak menganggap rahasia tersebut salah. Status mesh mengekspos `credentialExpiresAt`, `credentialRefreshedAt`, dan `lastCredentialError`, tanpa materi kredensial. CLI dan Console membedakan identitas yang kedaluwarsa dari koneksi terautentikasi yang sehat.

Perbarui master sebelum node saat memperkenalkan masa berlaku token per panggilan: master versi lama tidak dapat memperbarui identitas peer yang sudah diterima. Dialer kustom dapat menyediakan `refreshCredential` dan `expiresAt`; kredensial yang tidak dapat diperbarui memerlukan koneksi baru setelah kedaluwarsa. Koneksi polos tanpa autentikasi dapat memeriksa keaktifan, tetapi tidak dapat melakukan replikasi.

Autentikasi mesh mengharuskan daemon jarak jauh mengonfirmasi principal `service_role` dengan masa berlaku terbatas. Ping membuktikan keterjangkauan. Membaca versi rilis untuk admisi, melakukan polling outbox, dan mengeluarkan perintah semuanya memerlukan peer yang terautentikasi. Beberapa ID node terdaftar yang menunjuk ke alamat daemon yang sama membuat alamat tersebut tidak tersedia untuk kontrol hingga pendaftaran menjadi tidak ambigu.

Deployment stack menggunakan host daemon terdaftar, port, dan ID node opsional yang sama dengan mesh. Kegagalan registri atau trust-store akan menghentikan deployment sebelum pengiriman SSH.

Untuk bootstrap SSH, bandingkan sidik jari host yang teramati dengan salinan tepercaya secara independen sebelum menyetujuinya. Otomasi menggunakan pin terdaftar untuk host, port SSH, dan pengguna yang tepat. Tanpa pin, Xec memerlukan entri yang cocok di `known_hosts` akun pengontrol. Mesin baru memerlukan keputusan kepercayaan eksplisit sebelum dapat menerima kredensial. [Periksa dan setujui kunci host.](./terminal.md#verify-the-host-before-connecting)

### Konfigurasi sinkronisasi — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:      number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?:     number;     // 1_000 entries when a drain request omits its limit
  categories?:    Array<'metrics' | 'logs' | 'events' | 'alerts' | 'traces' | 'state'>;
  maxBufferSize?: number;     // max local SQLite WAL buffer bytes (default 500 MB)
}
```

Dirancang untuk replikasi **eventually consistent**:
- Slave menyangga kategori data yang diaktifkan dalam SQLite WAL lokal dengan `synchronous=FULL`. Anggaran byte yang dikonfigurasi dapat mengeluarkan entri tertua yang belum terkirim; kehilangan ini dicatat.
- Penarikan oleh master dilanjutkan setelah koneksi ulang yang terautentikasi; entri yang gagal tetap berada di buffer.
- Percobaan ulang koneksi menggunakan exponential backoff; proses aplikasi tetap berjalan secara independen.
- Batch bersifat idempoten — aman untuk dicoba ulang.
- Resolusi konflik: timestamp master menang untuk konfigurasi; data slave bersifat hanya-tambah (append-only).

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

Jika master sedang offline, aplikasi slave tetap berjalan secara independen. Replikasi menyimpan data hingga batas anggaran buffer yang dikonfigurasi. Saat master kembali, data yang tertunda akan ditarik pada penyapuan berikutnya; status juga mempertahankan bukti atas setiap kehilangan.

### Membaca koneksi, backlog, dan pengiriman secara terpisah {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` dan detail node Console menggunakan interpretasi yang sama melalui titik masuk `@omnitron-dev/omnitron/sync-reading` yang aman untuk browser:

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

Saluran RPC yang terhubung membuktikan keterjangkauan, bukan replikasi. Status yang baru diperlukan sebelum master melaporkan progres. Antrean kosong berarti telah terkuras; konfirmasi terbaru dengan antrean baru berarti tetap seimbang (keeping up). Data tertunda yang lama berarti sedang mengejar ketertinggalan, dan antrean tanpa konfirmasi terbaru berarti tertinggal. Durasi diukur pada node sumber sehingga selisih jam host tidak memunculkan jeda palsu.

Node baru melaporkan ukuran byte payload UTF-8 yang tepat. `bufferSize` mencakup payload yang tertunda; `retainedBufferSize` juga mencakup entri yang sudah dilepas dan menunggu retensi. Keduanya bukanlah ukuran sistem berkas dari SQLite, indeksnya, maupun WAL. Singleton yang dikelola oleh trigger transaksional ditambah pencarian terindeks menyediakan status tanpa memindai seluruh antrean pada setiap polling. Skema lama menggunakan fallback terukur.

Objek `evidence` opsional tetap bertahan melewati penggantian daemon dan retensi normal:

| Bidang | Arti |
| ------ | ---- |
| `epoch`, `since`, `firstTrackedId` | Cakupan riwayat yang tercatat; tidak ada jaminan yang disimpulkan untuk data sebelumnya |
| `producedThrough` | Urutan lokal tertinggi yang dihasilkan dalam buffer ini |
| `releasedThrough` | Urutan berkesinambungan yang tidak lagi tertunda; dapat mencakup entri yang dibuang atau dikeluarkan |
| `committedThrough` | Tanda terima payload tahan lama yang berkesinambungan sejak `firstTrackedId`; berhenti pada entri yang tertunda, tidak terverifikasi, atau hilang |
| `committedRows` | Entri yang dikonfirmasi oleh commit basis data awal atau rekonsiliasi terikat payload berikutnya |
| `discardedRows` | Entri yang ditolak secara permanen dan dilepaskan setelah mencatat penolakan tersebut |
| `unverifiedRows` | Entri yang dilepaskan tanpa bukti payload yang tahan lama |
| `evictedRows` | Entri yang belum terkirim yang dihapus oleh batas buffer lokal |
| `lastCommittedAt`, `lastLossAt` | Timestamp persisten untuk commit yang terkonfirmasi dan kehilangan yang diketahui |
| `reconciliation` | Nilai `verifiedRows`, `restoredRows`, `lastReconciledAt` berikutnya, serta cakupan bukti (`master` atau `source`) |

Hitungan `unverifiedRows` sebesar nol mencakup epoch yang tercatat ini sejak `firstTrackedId`. Baris buffer yang lebih lama dapat memiliki `syncOutcome = NULL` karena penerimanya lebih lama daripada pencatatan tanda terima. Ketiadaan tersebut tidak menetapkan persistensi maupun kehilangan; baris-baris itu berada di luar batas rekonsiliasi ini dan tidak disertifikasi secara diam-diam.

Bidang urutan ini berupa string untuk menjaga presisi bilangan bulat. Batas sebelum entri terlacak pertama berarti belum ada tanda terima berkesinambungan yang terbukti. Penghitung berlaku untuk epoch pelacakan yang dinyatakan. Kehilangan tetap terlihat meskipun antrean menjadi kosong; restart atau proses retensi tidak boleh menghapusnya.

Master menyimpan hasil setiap tanda terima dalam transaksi yang sama dengan datanya. Balasan yang hilang dan batch yang diulang tetap mempertahankan hasil tersebut: entri yang sebelumnya dibuang tidak akan pernah menjadi duplikat yang di-commit. Jika pencatatan pembuangan gagal, sumber tetap mempertahankan entri tersebut sebagai tertunda. Mulai dari migrasi `015_persistent_metrics`, metrik ditulis melalui adaptor PostgreSQL Titan dalam transaksi yang sama. Oleh karena itu, tanda terima yang berhasil membuktikan bahwa payload maupun entri buku besarnya telah di-commit. Timestamp pengukuran asli dan node sumber yang terautentikasi tetap dipertahankan.

Pada daemon slave yang telah diperbarui, adaptor SQLite Titan menulis riwayat grafik dan outbox replikasi dalam satu transaksi. Penulisan outbox yang gagal akan melakukan rollback pada keduanya; percobaan ulang dengan ID sampel yang sama tidak memasukkan duplikat ke antrean. Ini menggantikan watermark polling yang dapat melewatkan sampel yang tertunda. Retensi grafik tidak pernah menghapus entri outbox yang belum terkirim.

`unverifiedRows` historis tidak otomatis dipromosikan oleh sebuah pembaruan. Tujuan in-memory versi lama mungkin telah menerima nilai tanpa menyimpan sampel aslinya. Node lama dapat langsung menerima tanda terima tahan lama yang baru, tetapi memerlukan pembaruan backend-nya sendiri untuk mendapatkan outbox lokal atomik. Batas buffer dan penghitung kehilangan yang diketahui tetap berlaku; lihat [diagnostik persistensi metrik](./observability.md#metric-persistence-and-confirmation).

### Rekonsiliasi tanda terima metrik historis {#reconcile-historical-metric-receipts}

Gunakan `omnitron --json node reconcile <node>` untuk memeriksa entri metrik yang dipertahankan dan sudah dilepas. Tambahkan `--restore` jika ingin memperbaiki riwayat yang teridentifikasi. Halaman dibatasi oleh jumlah entri dan byte, menetapkan epoch/batas sumber, dan mengembalikan kursor keyset. Pengumpulan dan replikasi normal tetap berjalan secara independen.

Suatu sampel hanya cocok jika nama metrik, aplikasi, node sumber, label, timestamp asli, dan nilainya cocok. Grafik yang di-resample bukanlah sampel sumber yang persis. Penggunaan ulang identitas dengan konten berbeda akan menggagalkan transaksi. Riwayat yang hilang dipulihkan menggunakan identitas sampel stabil dan adaptor PostgreSQL Titan yang sama seperti ingestion normal. Memulihkan titik lama tidak menggantikan nilai gauge terbaru.

Jurnal `sync_reconciliations` pada master mencatat bukti `present` atau `restored` yang baru, hash payload, identitas sampel, epoch sumber, hasil buku besar asli, ID tanda terima, dan waktu verifikasi. Sampel yang dipulihkan, bukti, dan penghitung ringkasan di-commit secara bersamaan. Klaim `sync_ingested` asli tetap dipertahankan: perbaikan hari ini tidak membuktikan bahwa penerima lama telah melakukan commit data pada pengiriman aslinya.

Pada sumber, bukti harus cocok dengan payload immutable yang masih dipertahankan dan epoch-nya. Jurnalnya, pengurangan `unverifiedRows`, dan penambahan `committedRows` di-commit dalam satu transaksi SQLite WAL/FULL. Konfirmasi mencadangkan penulis SQLite sebelum membaca snapshot sumber, sehingga ingestion langsung secara konkuren tidak dapat membatalkan peningkatan baca-ke-tulis yang tertunda. `syncOutcome` dan `syncedAt` asli tidak berubah. Halaman yang diulang dan respons yang hilang tidak dapat menghitung atau memulihkan suatu entri dua kali. Coba ulang kursor yang sama setelah kegagalan; tidak perlu mereset antrean atau memulihkan basis data. Kategori lain, payload yang telah dipangkas, entri yang ditolak, konten yang berkonflik, dan epoch lain tidak dapat disertifikasi oleh jalur pemulihan metrik ini.

Jurnal opsional memiliki riwayat `sync_reconciliation_migrations` ber-checksum sendiri, menggunakan runner migrasi publik Omnitron melalui Titan/Kysera. Hal ini menambahkan dua tabel dan membiarkan registri inti tidak berubah. Worker yang telah ditinjau dan dibangun dengan kode yang sama dapat merekonsiliasi node yang lebih lama di samping daemon yang sedang berjalan, tanpa mengubah kepemilikan aplikasi atau unit layanan. Sematkan dan verifikasi worker tersebut, gunakan dependensi native node yang ada, dan uji pembukaan kembali basis datanya dengan runtime yang lebih lama terlebih dahulu. CLI normal menggunakan RPC dan tidak pernah menginstal worker secara implisit.

Pemulihan menghormati `monitoring.metrics.historyMaxAge`; data yang sudah di-commit tetapi hilang setelah retensi tidak dihidupkan kembali secara diam-diam. Bukti mencatat commit di masa lalu, bukan retensi payload tanpa batas atau ketersediaan replika/cadangan. Jurnal bukti menyimpan hash dan identitas secara independen dari retensi grafik dan antrean, tanpa payload penuh. Selama celah historis yang belum terselesaikan atau kehilangan yang tercatat masih ada, batas berkesinambungan bersifat konservatif dan dapat tetap berada pada batas sebelumnya. Batas tersebut hanya maju melampaui ketidakpastian itu ketika semua celah telah diselesaikan dan tidak ada kehilangan yang diketahui tersisa. CLI dan Console membedakan hitungan terverifikasi/dipulihkan dari riwayat yang belum terselesaikan; jurnal bukti yang tidak dapat dibaca tetap menjadi kesalahan diagnostik eksplisit.

### Riwayat sebelum tanda terima pengiriman {#history-before-delivery-receipts}

Data sebelum `firstTrackedId` tidak memiliki bukti pengiriman tahan lama yang asli. Perintah `node reconcile` biasa sengaja tetap berada di dalam batas yang terlacak. Audit riwayat tersimpan yang terpisah dapat memastikan apa yang ada saat ini tanpa menulis ulang klaim asli atau memundurkan batas tersebut.

Gunakan urutan ini saat memulihkan riwayat lama:

1. Amankan snapshot SQLite yang konsisten di node asalnya sebelum retensi antrean menghapus lebih banyak bukti. Inventarisasi snapshot yang lebih lama dan cadangan PostgreSQL; kecualikan basis data validasi serta catatan smoke-test sintetis.
2. Verifikasi identitas sumber yang tumpang tindih terhadap seluruh kontennya. Gabungkan snapshot yang berulang berdasarkan urutan buffer asli atau UUID log. Catat hash berkas sumber, batas waktu persis, jumlah baris, dan rentang urutan yang hilang.
3. Periksa halaman berbatas terhadap tujuan. Metrik harus cocok dengan nama asli, nilai, stempel waktu, dan label yang dinormalisasi. Gauge yang diambil ulang sampelnya bukan merupakan pengukuran asli. Log SQLite lama mempertahankan milidetik alih-alih urutan mikrodetik yang ditransmisikan: bandingkan pada presisi yang dipertahankan, termasuk seluruh bidang terstruktur dan jumlah catatan yang sama.
4. Pulihkan hanya catatan yang memenuhi syarat dan hilang. `reconcileHistoryPage` menggunakan adaptor transaksi PostgreSQL Titan; payload, bukti halaman, dan penghitung progres di-commit bersamaan dengan pengaturan PostgreSQL yang tahan lama. Pertahankan transport terautentikasi, runtime native, dan anggaran memori/halaman secara eksplisit pada worker pemeliharaan yang ditinjau. Daemon tidak pernah menginstal atau mengeksekusinya secara implisit.
5. Ulangi perbandingan konten baca-saja setelah pemulihan. Simpan snapshot dan laporan audit, termasuk setiap rentang yang belum terselesaikan atau keterbatasan presisi.

Berkas mentah dapat menyediakan peristiwa tambahan yang tidak ada di dalam snapshot basis data. Pertahankan berkas asli pada host-nya, termasuk rentang byte tetap untuk berkas aktif. Impor hanya catatan dengan stempel waktu absolut yang tepercaya dan identitas peristiwa yang tidak ambigu. Periksa baik konten terstruktur lengkap maupun waktu serta pesan peristiwa yang ada sebelum menyisipkan: ketidakcocokan metadata merupakan kasus belum terselesaikan yang eksplisit, bukan izin untuk menambahkan duplikat atau menimpa baris lama. Simpan baris tanpa tanggal dan catatan multi-baris yang tidak lengkap dalam arsip; jumlah baris fisik bukanlah jumlah peristiwa yang hilang.

Tabrakan waktu/pesan hanya dapat diselesaikan dengan bukti identitas tambahan. Misalnya, dua catatan siklus hidup yang berdekatan dapat menyebutkan nilai `workerId` yang berbeda pada milidetik yang sama. Bandingkan baris asli, hash-nya, dan semua bidang tersimpan sebelum memperlakukannya sebagai dua peristiwa. Nilai metadata yang berbeda saja tidak memastikan apakah peristiwa tersebut hilang atau merupakan peristiwa yang sama yang ditransformasikan.

Catat pemulihan yang telah ditinjau sebagai `HistoryManifest` baru dengan `resolvesGap`: `sourceId`, `gapIndex`, `gapDigest` (dari `historyGapDigest`), `evidenceDigest`, dan `explanation` yang ringkas. Referensi tersebut harus cocok dengan sumber yang sudah terverifikasi pada node dan kategori yang sama, dengan jumlah celah positif yang diketahui dan sama dengan jumlah yang diharapkan dari sumber baru. Manifes asli dan bukti halaman tetap tidak berubah. Jumlah yang tidak diketahui, sidik jari yang berubah, pemulihan yang saling bersaing, dan catatan kedaluwarsa tidak dapat menutup celah. Hanya transaksi akhir dengan setiap baris yang diharapkan serta rantai hash yang benar yang memaparkan bukti pemulihan terpisah. Ini adalah operasi pemeliharaan yang ditinjau, bukan RPC baru yang menerima flag resolusi sembarang.

`sync_history_sources` menyimpan manifes dan progres yang tidak dapat diubah; `sync_history_pages` menyimpan hash halaman terurut dan hasil commit. Riwayat migrasi ber-checksum yang terpisah menggunakan runner Omnitron/Titan/Kysera. Halaman membentuk rantai hash yang digest akhir dan jumlah total barisnya harus cocok dengan manifes sumber. Respons yang hilang dapat memutar ulang halaman yang sama; data yang berubah, rantai yang terputus, atau identitas yang bertentangan akan menggagalkan transaksi. Impor parsial tetap bersifat parsial secara eksplisit. Ingesti normal, gauge langsung, penghitung sumber, dan kepemilikan aplikasi tidak terpengaruh.

Periksa cakupan dengan `omnitron node check <node>` atau perluas **Riwayat sebelum tanda terima · cakupan dan celah**. Keduanya membaca DTO `history` yang sama: batas waktu sumber, baris yang diperiksa/diharapkan, jumlah yang ada/dipulihkan, waktu verifikasi, presisi stempel waktu yang dipertahankan, dan celah eksplisit. Celah yang dipulihkan menampilkan penjelasan, waktu verifikasi, dan ID sumber terpisah di bawah `resolved`; celah yang belum terselesaikan tetap terlihat. Rentang sumber yang terverifikasi tidak mensertifikasi riwayat sebelumnya. Jumlah baris yang hilang dan tidak diketahui tetap tidak diketahui; antrean kosong tidak dapat mengubahnya menjadi nol.

Patuhi kebijakan retensi yang dikonfigurasi selama perbaikan. Pemulihan metrik menolak titik di luar horizon riwayatnya. Log yang hilang di luar horizon log yang dipilih dihitung sebagai `expiredRows` dan tetap berada di arsip sumber yang disimpan; log tersebut tidak disisipkan kembali hanya untuk dipangkas lagi. Bukti commit menjelaskan audit pada waktu tertentu, bukan retensi permanen untuk setiap payload. Cadangan basis data dapat secara independen membuktikan UUID log yang ada beserta seluruh kontennya tanpa membuat salinan kedua di tabel langsung.

### Bundel node native yang dapat direproduksi {#reproducible-native-node-bundles}

Siapkan pembaruan daemon native di samping versi yang sedang berjalan. Bundel yang menyertakan `package-lock.json` diinstal dengan `npm ci --omit=dev`; penginstal menolak setiap perubahan pada lock tersebut sebelum menerbitkan direktori kandidat. Bundel yang lebih lama tanpa lock mempertahankan jalur instalasinya, tetapi versi dependensi transitifnya tidak dibekukan. Sertakan dan validasi lock saat menyiapkan peluncuran fleet yang dapat diulang.

Instalasi dan aktivasi adalah proses terpisah. Instalasi memverifikasi hash arsip, menginstal ke sibling baru, mengeksekusi CLI-nya, dan mencatat pohon dependensi yang dihasilkan. Penggunaan ulang versi tersebut memverifikasi tanda terima instalasi lengkapnya. Proses ini tidak memperbaiki rilis yang sedang berjalan di tempat. Dependensi native harus dibangun dan diuji terhadap OS, arsitektur, dan runtime Node target; runtime beku macOS bukanlah bundel Linux.

Daemon yang masih memiliki proses aplikasi memerlukan restart terkontrol untuk pembaruan node penuh. Tangkap terlebih dahulu inventaris aplikasi yang sedang berjalan dan berhenti secara persis, kebijakan boot proyek, versi framework saat ini, unit layanan, state privat, dan antrean replikasi. Setiap aplikasi harus mendeklarasikan apakah dependensinya independen atau menyediakan kontrak pengikatan framework yang dapat dibalik. Verifikasi baik pengikatan kandidat maupun pemulihan pengikatan sebelumnya pada salinan terisolasi sebelum pemeliharaan. Pertahankan rilis aplikasi, kredensial, dan data selama rollback; jangan pernah memulihkan basis data replikasi lama di atas entri yang dikumpulkan setelah pencadangan.

Sebelum aktivasi, Omnitron membaca deklarasi bootstrap di disk dari aplikasi yang sebelumnya online menggunakan pembaca terisolasi milik kandidat, executable Node yang melayani, argumen preload, direktori kerja, dan environment privat. Pembacaan yang gagal menolak transisi sebelum proses apa pun dihentikan atau dependensi diikat ulang; CLI dan Console menerima kegagalan peningkatan yang sama. Environment tetap berada di node dan tidak ditulis ke dalam inventaris atau tanda terima pemulihan. Jalur bootstrap yang identik diperiksa sekali, aplikasi offline tidak diimpor, dan aplikasi klasik tetap tercakup oleh kontrak pengikatan dan kesehatannya. Pembacaan memiliki batas waktu total dua menit. Hal ini memvalidasi loader terhadap pengikatan aplikasi saat ini; ini tidak menggantikan pengujian pengikatan kandidat pada salinan terisolasi.

Pembacaan deklarasi tidak mengimpor setiap modul worker. Sebelum mengalihkan runtime aplikasi yang terisolasi atau tersemat, verifikasi grafik dependensi npm fisiknya secara lengkap serta hash paket dan addon native. Dependensi yang dideklarasikan sebagai `process`, `buffer`, atau `events` adalah paket npm meskipun Node memiliki modul bawaan dengan nama yang sama; manifes yang menggantinya dengan modul bawaan dapat lolos pemeriksaan hash sementara gagal pada impor seperti `process/`. Simpan verifier dan snapshot dependensi setiap pendaftaran bersama artefaknya, dan tolak snapshot yang tidak lengkap sebelum menghentikan aplikasi.

Perbarui satu node dalam satu waktu. Verifikasi kesehatan setiap aplikasi yang sebelumnya berjalan, autentikasi RPC, dan progres replikasi sebelum berpindah ke node berikutnya. Daemon yang berjalan saja tidak memenuhi pemeriksaan ini. [Alur kerja serah terima backend](./backend-handoff.md) hanya tersedia setelah transisi pemilik residen disiapkan secara terpisah; peningkatan bundel normal tidak secara diam-diam mengubah kepemilikan proses atau akun sistem.

### Peningkatan bergulir dan penggantian basis data {#rolling-upgrades-and-database-replacement}

Tingkatkan master dan node secara independen. Master baru melampirkan tanda terima berversi dengan `committedIds` dan `discardedIds`; node lama mengabaikan bidang tambahan tersebut. Node baru tetap menerima pengakuan lama, mencatatnya sebagai belum terverifikasi. Worker yang hanya melakukan push ke penerima kustom perlu mendukung pull terautentikasi sebelum meningkatkan kontrolernya. Periksa status mesh yang segar dan tanda terima baru sebelum melanjutkan peluncuran.

ID tertunda yang ada tetap tidak berubah selama migrasi SQLite. Entri yang baru ditambahkan menggunakan epoch buffer acak persisten dan urutan pada kawat jaringan. Oleh karena itu, basis data lokal baru tidak dapat bertabrakan dengan ID basis data sebelumnya di buku besar master. Tanda terima dari epoch lain akan ditolak. Memulihkan snapshot basis data tidak setara dengan membuat basis data baru: pulihkan seluruh state-nya bersama-sama dan koordinasikan pemutaran ulang dengan master. Jangan menyalin tabel atau mengatur ulang urutan secara manual.

Bukti SQLite menggunakan runner migrasi publik Omnitron, yang didukung oleh Titan dan Kysera. Perubahan skema dan riwayat migrasi di-commit bersamaan. Migrasi bersifat aditif dan tidak memiliki rollback otomatis yang destruktif. Master yang lebih lama dapat mengakui batch node baru, tetapi tanda terimanya tetap belum terverifikasi. Setelah node mulai memancarkan ID berkualifikasi epoch, penurunan versi binernya memerlukan rencana kompatibilitas eksplisit: produser yang lebih lama akan kembali ke ID numerik dan dapat mengirim ulang entri tertunda di bawah kunci buku besar yang berbeda. Pemeriksaan kompatibilitas backend mencakup registri migrasi master maupun node lokal. Migrasi master `014_replication_receipts` menandai hasil historis sebagai belum terverifikasi karena pembuangan sebelumnya tidak dapat disimpulkan secara andal. Buku besar deduplikasi memiliki jendela retensi; ia bukan arsip exactly-once yang tak terbatas.

## Mengirimkan pembaruan sistem Linux {#linux-system-delivery}

Host Linux yang terdaftar dapat menerima operator yang terkualifikasi dan rencana host
sementara layanannya saat ini tetap berjalan. Perlakukan pengiriman dan aktivasi sebagai
persetujuan yang terpisah. Gunakan akun administrator dan simpan ID kotak masuk asli,
ringkasan manifes, serta ulasan untuk setiap host.

| Tahap | Perintah | Bukti yang harus disimpan |
| --- | --- | --- |
| Identifikasi host | `omnitron fleet rollout delivery-recipient <node>` | Pendaftaran administratif yang disematkan. Perintah ini membaca catatan pengendali tanpa menghubungi simpul. |
| Terima arsip penerima | `omnitron fleet rollout import-receiver-catalog <directory>` | Ulasan katalog lokal dari arsip asli dan bukti kualifikasi independen. |
| Ikat penerima | `omnitron fleet rollout import-receiver <binding>` | ID kotak masuk lokal dan manifes untuk penerima yang dipilih. |
| Pasang penerima | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` mengembalikan ringkasan. `install` dan `inspect` memerlukan ringkasan tersebut dan manifes asli. Anggaran volume pra-transfer dan pasca-ekstraksi mencadangkan `runtimeReserveBytes` (kapasitas 1/64, 1–8 GiB) ditambah arsip, pemverifikasi, sumber, salinan, dan pembulatan pada `/root` dan `/root/.omnitron-maintenance/runtime/releases`. Penolakan cadangan pra-salin yang terkonfirmasi mencatat `runtime-copy-refused` (`copy-refused.json`, audit `refused-before-copy`); slot kosong dengan hasil yang tidak diketahui mencatat `passive-receiver-vacancy` (`replayAuthorized: false`). Gunakan `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> ...` dengan pemeriksa independen yang terpasang untuk menyelesaikan penerima pasif yang belum terselesaikan tanpa memutar ulang pemasangan asli. Pemasangan membiarkan pemilihan runtime tidak berubah. |
| Impor operator atau rencana | `omnitron fleet rollout delivery-import <binding>` | Kotak masuk lokal dan manifes terpisah untuk setiap pengiriman. |
| Kirimkan masukan | `omnitron fleet rollout delivery <operation> <inboxId>` | Simpan ringkasan penerima dari `review`. Gunakan untuk `operator` atau `plan` serta untuk `inbox-status` atau `inspect` di kemudian hari. Penyiapan katalog kernel (`stageCatalogRuntime`) menggunakan kembali `runtime.tgz` yang disimpan oleh penerima pasif terverifikasi melalui stdin tanpa mengunggah ulang byte yang identik. |
| Tinjau peralihan | `omnitron fleet rollout system-transition prepare <inboxId>` | Gunakan kotak masuk **plan**, manifesnya, ulasan penerima, dan revisi pemilihan native. Periksa stack yang dikembalikan serta jumlah aplikasi dan kontainer sebelum menyetujui. |
| Amati atau segel peralihan langsung | `omnitron fleet rollout system-preview <inboxId>` / `system-transition observe-prepare\|observe\|observe-external\|status` / `system-seal <review\|seal\|observe> <inboxId>` | `system-preview` memvalidasi pratinjau runtime yang disimpan dan boot rollback tersimpan (`coldStackAdmissionProtocol: 1`, `runtimeRestartProtocol: 1`); `observe-prepare` memunculkan satu diagnostik terbatas `refusal-<hostReview>-<uuid>.json` saat gagal tanpa mengulang prepare; `observe-external --review <sha256>` merekonsiliasi pemasangan langsung yang diselesaikan secara independen pada rencana schema-5 yang belum dicoba menggunakan ringkasan tanda terima `runtime update status --journal` yang diterima host; `system-seal` (atau `xec update seal-deploy`) menyegel persiapan langsung yang belum dikonfirmasi melalui operator terverifikasi independen tanpa memulai penggantian. |
| Pasangan user-manager Linux | `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Pendaftaran hanya-baca (`user-enrollment`, `schema: 1`, `activationAuthorized: false`), penempatan arsip operator user-manager yang terkualifikasi (`xec host-operator --user-pair`), pengamatan dan pengiriman rencana `userDeploymentPolicy` schema-1, serta eksekusi atau pengamatan perintah user-pair residen yang disetujui (`xec update deploy <policy>` dengan `kind: 'user'`). |

Ini adalah nama perintah. Gunakan `--help` dari CLI yang disematkan untuk masukan yang diperlukan.
Hanya `apply` milik transisi yang dapat meminta peralihan yang telah ditinjau. Baik `apply`
maupun `recover` memerlukan ringkasan persiapan asli di `--review`, selain
ringkasan penerima di `--recipient-review`.

Untuk penggantian dingin langsung A→C tanpa pengawasan bagi ketiga peran pada systemd Linux
(termasuk systemd 249, menggunakan argumen `systemd-run` literal), gunakan
`xec update deploy <policy>` atau `xec update host-auto <policy>` ketika kandidat C
mengumumkan `directPairRestartProtocol: 1` (terkualifikasi pada Node `22.23.4` atau `24.10.0`
dengan dua tanda terima build native berturut-turut `[A, C]`, melatih rollback otomatis
setelah 3 pemeriksaan tidak sehat selama minimal 30 detik). `xec update deploy` menyimpan
`acceptedUnits` (sidik jari SHA-256 unit pemilik/penjaga) di `operation.json`
untuk pendaftaran kebijakan berikutnya, mendukung `releaseTrees` dalam kebijakan untuk memverifikasi
relokasi pohon aplikasi yang disetujui sebelum penyiapan, saat penerimaan, dan saat
rollback, serta hanya membersihkan file `runtime.tgz` kotak masuk duplikat yang terverifikasi setelah
penerimaan yang tahan lama (sementara pemasangan penerima penerus biasa dengan
`receiverRetentionProtocol: 1` hanya memensiunkan duplikat `source/` dan `runtime.tgz`
dari unggahan sebelumnya di bawah sewa ketika anggaran RPC yang cukup masih tersisa,
tidak pernah pada `inspect`). Sebelum mentransfer artefak besar, periksa penggunaan disk
host yang dialokasikan dengan `pnpm exec xec host-usage --node-id <uuid> --fingerprint <pin> [--tree root|outside-service|outside-workers|producer|service-data|runtime]`
(menghasilkan Pipeline hanya-baca yang memeriksa pin SSH sebelum menjalankan GNU `du`
prioritas-diam yang dibatasi). Untuk host user-manager Linux (`kind: 'user'`), periksa
host yang terdaftar secara hanya-baca dengan `omnitron --json fleet rollout user-enrollment <file>`,
daftarkan arsip operator terverifikasi di bawah
`$OMNITRON_HOME/user-pair-operators/<review>` dengan
`xec host-operator <commit> ... --user-pair`, lalu jalankan
`xec update deploy <policy>` untuk penyiapan backend ulasan-tunggal,
penahanan/verifikasi/pelepasan gateway yang disematkan ke rilis/penerima
(`omnitron stack maintenance --user-hold <hex>`), serah terima user-pair residen
(`verifyManagedBoot`), serta pemensiunan pasca-penerimaan terhadap paling banyak satu salinan
`.install-<token>` yang tidak dipublikasikan milik pemasang mati yang telah dipensiunkan sebelumnya. Gunakan
`xec update fetch <commit> ... --baseline-catalog <file>` untuk memisahkan pengunduhan arsip
dari kunci pembaca terhadap `NATIVE.json` yang telah ditinjau,
`xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run | --review <digest> [--observe]]`
untuk menyegel persiapan langsung yang belum dikonfirmasi tanpa memutarnya ulang,
`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>]`
untuk memensiunkan entri `pending: 'prepare'` yang usang dalam jurnal lokal setelah pemasangan
langsung yang diterima atau relokasi historis yang terverifikasi (tidak pernah untuk apply yang
tidak pasti), dan `xec host-client` untuk menghasilkan peluncur `0700` yang melepas akses root melalui
`runuser` untuk CLI yang dipilih oleh akun layanan.

**Jika balasan hilang**, pertahankan kotak masuk yang sama. Untuk pemasangan penerima, gunakan
`receiver inspect`. Untuk pengiriman pasif, bandingkan `delivery inbox-status`
dengan `delivery inspect`. Untuk transisi, periksa `system-transition status` /
`observe` serta tanda terima instans dan operator asli
sebelum mempertimbangkan pemulihan. Mengirim permintaan apply lain
dapat mengganggu peralihan yang sedang berlangsung.

### Di mana host mengambil alih {#linux-host-operations}

Pada penerima, `omnitron service system-delivery` memeriksa titik akhir yang terdaftar,
akun, dan instans fisik sebelum menerima file;
`omnitron service receiver-completion` dan `omnitron service receiver-retention`
menangani penyelesaian penerima pasif dan pembersihan unggahan sebelumnya;
`omnitron service system-preview` membaca pratinjau runtime yang disimpan sekaligus pemeriksaan
boot rollback tersimpan di bawah akun layanan; dan
`omnitron service system-transition` (`prepare`, `apply`, `recover`,
`observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`,
`verify-forward`) mengawasi transisi pasangan systemd yang telah ditinjau (dengan
`omnitron service system-seal` tersembunyi yang menyegel persiapan langsung yang belum dikonfirmasi). Untuk
host user-manager Linux, `omnitron service user-enrollment` (hanya-baca),
`omnitron service user-operator`, `user-pair-prepare`, `user-pair-import`,
`user-pair` (`execute`, `observe`), serta worker tersembunyi
`omnitron service user-pair-maintenance` menangani pendaftaran hanya-baca,
penempatan operator bersewa, pengikatan rencana, penahanan gateway, dan eksekusi sekali pakai.
Rekonsiliasi di sisi host dapat memeriksa operasi yang terganggu.
Boot maju setelah penggantian eksternal memerlukan ringkasan `review-forward`
terpisah. `omnitron service system-transition-worker` adalah worker tersembunyi
yang diluncurkan oleh mekanisme transisi. Jangan memanggilnya secara manual.

Lihat [panduan peningkatan host 0.4.48](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/HOST-UPGRADES.md),
[panduan penyelesaian penerima](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/docs/receiver-completion.md),
[panduan penerapan](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/DEPLOYMENT.md), dan
[panduan kapasitas klaster](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/CLUSTER-CAPACITY.md)
untuk masukan kualifikasi, kondisi penerimaan, kebijakan kapasitas replika, dan prosedur pemulihan.

### Kapasitas klaster dan penerimaan bergulir {#cluster-capacity-and-rolling-admission}

Deklarasikan `capacity` opsional (`StackCapacity`) pada sebuah stack di `omnitron.config.ts` untuk
menghitung replika yang diperlukan (`serving + reserveNodes` dari koneksi puncak, permintaan
puncak per detik, dan ruang cadangan) serta biaya host minimum opsional. Penerapan klaster
bergulir berhenti sejenak secara otomatis jika tersisa kurang dari `required - 1` host siap lainnya
(dengan observasi berusia `<= 30s`), memprioritaskan pemilik migrasi diikuti oleh
slot kosong atau terhenti yang terkonfirmasi, dan menyematkan alokasi basis data Redis tingkat-stack sebelum
pemilihan per simpul. Periksa dan siapkan penambahan dengan
`omnitron topology capacity <project> <stack> [--draft]`.

## Pola multi-wilayah {#multi-region-patterns}

Gunakan ID klaster dan basis data otoritas yang berbeda untuk setiap wilayah independen. Satu
bidang kendali lintas-wilayah mengharuskan setiap peserta menjangkau primer yang dapat ditulis
yang sama dalam anggaran sewanya. Simpul yang dikelola secara independen dapat
menggunakan inventaris armada dan replikasi tanpa mendaftar ke dalam klaster.

## Hilangnya konektivitas dan failover basis data {#connectivity-loss-and-database-failover}

Pengendali yang terpartisi kehilangan otoritasnya yang dapat digunakan ketika pembaruan gagal atau
tenggat lokal terlewati. Worker yang tidak dapat membaca primer otoritatif
menolak efek penghentian baru. Siaga yang dapat dibaca tidak dapat mengotorisasi penghentian.
Setelah pemulihan basis data, bandingkan riwayat sewa yang dipulihkan dengan epoch
yang diterima oleh penerima. Epoch yang lebih lama atau inkarnasi yang bertentangan pada epoch yang sama
memerlukan rekonsiliasi. Pertahankan pemilik aplikasi yang ada dan periksa
tanda terima simpul sebelum mencoba kembali operasi parsial.

## Operasi {#operations}

| Tujuan | Perintah |
| ---- | ------- |
| Periksa status klaster | `omnitron cluster status` |
| Lepaskan kepemimpinan saat ini (administrator) | `omnitron cluster step-down` |
| Daftarkan simpul | `omnitron node add --name N --host H ...` |
| Periksa semua simpul | `omnitron node check` |
| Daftar anggota armada & penahanan | `omnitron fleet list` |
| Pasang penahanan penempatan (drain) | `omnitron fleet drain <member-id> [--apply]` |
| Lanjutkan anggota yang di-drain | `omnitron fleet resume <member-id> --revision <rev> [--apply]` |
| Lepaskan anggota yang di-drain saat luring (admin) | `omnitron fleet release-offline <member-id> --revision <rev> [--apply]` |
| Konektivitas per simpul | `omnitron node check <id>` |
| Latihan pengiriman peringatan | `omnitron node alert-drill <node> [--reconnect]` |
| Rekonsiliasi metrik worker | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| Status armada | `omnitron fleet status` |
| Kesehatan armada | `omnitron fleet health` |
| Metrik armada | `omnitron fleet metrics` |

## Anti-pattern {#anti-patterns}

- **Memperlakukan leader yang teramati sebagai otorisasi untuk efek di kemudian waktu.** Wajibkan
  epoch saat ini pada transaksi basis data atau penerima jarak jauh.
- **Basis data independen untuk pengontrol dalam satu namespace koordinasi.** Semua
  kandidat harus menggunakan satu otoritas yang dapat ditulis yang proses pemulihannya mempertahankan epoch.
- **Mencampur pemungutan suara peer lama dengan lease PostgreSQL.** Transisikan semua peserta
  yang diaktifkan melalui rencana yang telah ditinjau sebelum menerima pekerjaan terkoordinasi.
- **Menghapus baris lease yang kedaluwarsa.** Hal ini mereset fencing epoch; lepaskan kepemilikan
  tanpa menghapus riwayatnya.
- **Waktu tunggu pool/lock tanpa batas.** Konfigurasikan tenggat waktu akuisisi pool yang terbatas;
  operasi lease sudah membatasi pernyataan SQL dan waktu tunggu lock.
- **Memperlakukan `OmnitronSync` sebagai RPC latensi rendah.** Layanan ini adalah replikasi
  batch dengan irama penarikan master nominal 15 detik. Untuk koordinasi lintas-daemon
  secara real-time, gunakan RPC langsung ke layanan terkait.
- **Mengedit `data/daemon-state.db` milik slave dan mengharapkannya menyebar.**
  Slave berada di hilir konfigurasi master. Perubahan akan ditimpa pada
  sinkronisasi berikutnya.

## Lihat juga {#see-also}

- [Arsitektur](./architecture.md#cluster-subsystem) — di mana
  cluster berperan
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [Referensi layanan](./services-reference.md) — `OmnitronFleet`,
  `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [Daemon](./daemon.md#daemon-configuration) — field konfigurasi cluster

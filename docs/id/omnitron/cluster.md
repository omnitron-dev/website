---
sidebar_position: 9
id: "id/omnitron/cluster"
slug: "/id/docs/omnitron/cluster"
title: "Klaster + Armada"
description: "Omnitron multi-node — pemilihan leader, replikasi state, dan operasi armada."
locale: "id"
canonicalId: "omnitron/cluster"
canonicalSha256: "c206b30444f4423f"
---

# Klaster + armada {#cluster-fleet}

Saat Anda menjalankan Omnitron di lebih dari satu node, dua subsistem
mengoordinasikannya: **klaster** (pemilihan leader, konsistensi
control-plane) dan **armada** (inventaris node, kueri lintas-node).

Halaman ini membahas keduanya. Operator node tunggal dapat melewatinya — tidak ada
yang berjalan tanpa `cluster.enabled: true` atau node armada yang
terdaftar.

Diverifikasi terhadap `apps/omnitron/src/cluster/` dan
`apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts`.

Untuk pengantar visual mengenai owner, guardian, topologi node, dan terminologi
Console, mulailah dengan [panduan arsitektur](./architecture.md).

## Dua peran, dua lapisan {#two-roles-two-layers}

| Lapisan | Konsep | ID layanan |
| ----- | ------- | ---------- |
| Klaster | Leader / follower di antara sekumpulan kecil daemon | `OmnitronCluster` |
| Armada | Inventaris node, operasi armada lintas-node | `OmnitronFleet`, `OmnitronNodes` |
| Sinkronisasi state | Replikasi batch daemon-ke-daemon | `OmnitronSync` |

Daemon dalam `role: master` adalah control plane. Daemon dalam
`role: slave` berjalan secara otonom dan menyinkronkan kembali ke master melalui
`OmnitronSync`. Koordinasi klaster opsional mengamati pemegang lease basis data saat ini melalui
`OmnitronCluster`; ini tidak secara otomatis mentransfer kepemilikan aplikasi.

## Kapan menggunakan yang mana {#when-to-use-what}

| Pengaturan | Gunakan |
| ----- | --- |
| Mesin tunggal, tidak perlu HA | Keduanya tidak — bawaan `role: master`, tanpa klaster |
| Banyak mesin, tanpa konsep leader (setiap daemon independen) | Armada — daftarkan node, lakukan kueri di seluruh node |
| Banyak controller yang memerlukan pengamatan otoritas bersama | Koordinasi lease PostgreSQL opsional; efek eksternal tetap memerlukan fencing penerima |
| Multi-wilayah dengan edge otonom yang menyinkronkan ke master pusat | Pola peran armada + master-slave (tidak perlu klaster) |

## Koordinasi berotoritas PostgreSQL {#postgresql-authoritative-coordination}

`LeaderElection` kini menggunakan penyedia opsional
`@omnitron-dev/titan-database/coordination`. Sebuah baris di
`titan_database_leases` mencatat identitas controller, inkarnasi baru untuk
setiap masa hidup proses, epoch desimal yang tahan lama, dan kedaluwarsa yang diukur oleh PostgreSQL.
Migrasi `016_cluster_lease` membuat tabel ini melalui fasad migrasi Omnitron.
Penyedia tidak membuat tabel saat startup.

Ini menggantikan implementasi peer-election sebelumnya. `requestVote` dan
`leaderHeartbeat` tidak lagi menjadi metode RPC. Pemanggil jarak jauh tidak dapat mengumumkan dirinya sendiri
sebagai leader, mengubah term, atau menekan pemilihan. Semua metode RPC klaster yang tersisa
memerlukan otoritas terautentikasi.

Akuisisi dan pembaruan melakukan commit secara sinkron. Para pesaing melakukan serialisasi melalui
baris basis data yang sama; melepaskan lease mempertahankan epoch alih-alih menghapusnya.
Pemilik baru menerima epoch yang lebih tinggi. Grant yang sudah kedaluwarsa tidak dapat diperbarui, dan pemilik lama
tidak dapat melepaskan lease penerusnya. String desimal mempertahankan epoch di atas
rentang integer aman JavaScript.

PostgreSQL menyediakan [penyisipan sadar-konflik](https://www.postgresql.org/docs/current/sql-insert.html),
[penguncian baris](https://www.postgresql.org/docs/current/explicit-locking.html), dan
[jam basis data](https://www.postgresql.org/docs/current/functions-datetime.html).
Semua pesaing harus menggunakan basis data yang sama dan dapat ditulis. Kebijakan pemulihan/failover-nya
harus mempertahankan epoch yang sudah di-commit. Ini adalah koordinasi berbasis basis data, bukan
kuorum Raft independen atau log perintah Omnitron yang direplikasi.

### Otoritas dan pembatasan efek {#authority-and-effect-fencing}

Worker menerima penghentian stack terkelola hanya setelah memverifikasi tanda tangan Ed25519
controller dan membaca lease saat ini pada primary PostgreSQL yang dapat ditulis. Rencana
yang ditandatangani mengikat klaster dan node yang terdaftar, proyek dan stack sumber, revisi
owner, generasi aplikasi, ID container yang tidak dapat diubah, dan kedaluwarsa. Worker
mengingat epoch tertinggi yang diterima dalam state tahan lamanya. Ia memeriksa otoritas
lagi di antara penghentian aplikasi, penghentian infrastruktur, dan penghapusan container.
Lease yang hilang dapat meninggalkan penghentian parsial. Periksa hasil per-node dan dapatkan rencana
baru dari leader saat ini sebelum melanjutkan. Pekerjaan yang diterima sebelum transfer dapat
diselesaikan. Node yang tidak terjangkau tetap tidak terkonfirmasi.

Gunakan `PostgresLeaseStore.withLease` untuk efek di dalam transaksi PostgreSQL yang sama.
Protokol penerima mendukung `stack.stop` dan `stack.resume-installed`.
Pemulihan mengikat penghentian node terakhir, generasi aplikasi, rilis yang dipertahankan, konfigurasi
peluncuran, dan penempatan ke operasi bertanda tangan baru. Setiap node memeriksa lease
aktif sebelum membuka owner-nya dan sebelum mengirimkan setiap peluncuran. Peluncuran yang sudah
diterima dapat selesai melintasi transfer kepemimpinan. Peluncuran selanjutnya memerlukan otoritas
saat ini. Rencana pemulihan memiliki jendela penerimaan lima menit. Deployment baru dan penyediaan infrastruktur memerlukan adaptor penerima
terpisah. Lihat [Lanjutkan aplikasi yang terpasang](./projects.md#resume-installed-applications). Failover stateful juga
memerlukan pembatasan (fence) yang ditegakkan oleh layanan data. Lihat [gerbang pengiriman](./release-readiness.md).

Controller membatasi kesegaran lokal **sebelum** permintaan basis datanya, menggunakan
waktu monotonik dan penjaga kedaluwarsa jam dinding untuk penangguhan host (serta memeriksa
`NodeLease.authorizeRenewal` sebelum memperpanjang lease). Balasan yang tertunda
tidak dapat memulai masa hidup penuh yang baru. Kegagalan basis data, pembaruan yang hilang, atau konfirmasi yang kedaluwarsa
membuat controller menjadi follower. Permintaan yang tertunda tidak dapat menghidupkannya kembali
setelah shutdown atau penurunan peran (step-down) yang diminta operator.

### Daftarkan controller atau worker {#enroll-a-controller-or-worker}

Terapkan migrasi Omnitron `016_cluster_lease` ke basis data otoritas bersama.
Konfigurasikan lingkungan layanan daemon dengan `OMNITRON_CLUSTER_DATABASE_URL`.
Berikan controller izin `SELECT`, `INSERT`, dan `UPDATE` pada `titan_database_leases`.
Worker hanya memerlukan `SELECT`. Koneksi jarak jauh memerlukan `sslmode=verify-full`.
Gunakan kebijakan failover basis data yang mempertahankan penulisan lease yang telah diakui.

Atur bidang berikut di `$OMNITRON_HOME/config.json` privat milik instans.
Gunakan ID klaster yang sama di seluruh peserta dan ID penerima yang unik serta stabil per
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

Kedua bidang waktu bersifat opsional. Setiap lease harus mencakup setidaknya tiga interval
heartbeat. Controller juga memerlukan identitas armada lokal untuk pemilihan. Pendaftaran tahan lama
worker menolak konfigurasi yang hilang atau identitas yang berbeda saat restart.
Armada controller tunggal biasa dapat menggunakan mode nonaktif bawaan.

## Layanan RPC `OmnitronCluster` {#omnitroncluster-rpc-service}

| Metode | Autentikasi | Efek |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin atau layanan control-plane | Koordinasi, alasan otoritas, epoch, leader yang diamati, dan kesegaran lease |
| `stepDown()` | administrator | Turunkan peran secara lokal, lepaskan epoch ini, dan tunggu satu interval lease sebelum bersaing lagi |
| `isLeader()` | viewer/operator/admin atau layanan control-plane | Apakah controller ini saat ini memiliki grant segar yang terkonfirmasi |

```bash
omnitron cluster status
omnitron cluster step-down
```

Status tersebut mencakup `coordination: 'postgres-lease'`, `authority`, `reason`,
`leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'`, dan
operasi penerima yang didukung oleh backend ini di `fencedOperations`.
Gunakan `omnitron --json cluster status` dalam otomatisasi. `participant` membedakan antara
controller, worker terdaftar, dan daemon mandiri. Worker melaporkan identitas
terdaftarnya. Peer lawas tanpa layanan diagnostik menghasilkan partisipasi tidak diketahui
dan status keluar CLI bukan nol. Pemeriksaan awal pemulihan memeriksa kapabilitas owner proses
dan bukti yang dipertahankan secara terpisah.
`term` adalah string epoch desimal, atau `null` ketika tidak ada otoritas yang diamati.
Pengamatan yang kedaluwarsa tidak memiliki `leaderId`. Bidang `votedFor` sebelumnya telah dihapus.
CLI melaporkan otoritas dan alasan yang sama dengan yang dikembalikan ke diagnostik node Console.

Jika pelepasan lease tidak dapat dikonfirmasi, step-down melaporkan kegagalan; controller
lokal tetap diturunkan perannya dan lease basis data kedaluwarsa secara normal. Ia tidak pernah
mengklaim bahwa controller lain telah mengambil alih. Penghentian proses juga
membatalkan hasil akuisisi/pembaruan yang tertunda sebelum melepaskan otoritas.

### Batasan upgrade {#upgrade-boundary}

Siapkan ekspansi skema aditif dan simpan artefak rollback terverifikasi
sebelum mengganti backend. Proses master/slave yang sudah ada tidak memerlukan koordinasi klaster
untuk diaktifkan. Jangan mencampur controller peer-election lawas dan controller lease
dalam satu control plane yang aktif: nonaktifkan pemilihan lawas pada semua
pesertanya sebelum menerima mode koordinasi baru. Perubahan ini saja
tidak mentransfer beban kerja yang sedang berjalan maupun membuktikan failover stateful aman.

## Sinkronisasi konfigurasi — `ConfigSyncService` {#config-sync--configsyncservice}

Daemon membuat pelacak hash konfigurasi ketika startup klaster berhasil pada controller.
Pelacak tersebut menyediakan pembantu perbandingan dan sinkronisasi. Distribusi otomatis
berkas ekosistem antar-controller tidak terhubung ke dalam startup daemon. Sediakan
deklarasi yang telah ditinjau pada setiap controller secara independen.

## Layanan RPC `OmnitronFleet` — inventaris node {#omnitronfleet-rpc-service--node-inventory}

Berbeda dari klaster. Armada adalah sekumpulan node terdaftar apa pun;
node-node tersebut tidak memerlukan pemilihan leader.

| Metode | Autentikasi | Efek |
| ------ | ---- | ------ |
| `listNodes()` | viewer | Semua node armada yang terdaftar |
| `getNode({nodeId})` | viewer | Satu node berdasarkan id |
| `getSummary()` | viewer | Kesehatan agregat, jumlah |
| `registerNode(registration)` | operator | Tambahkan node ke armada |
| `removeNode({nodeId})` | operator | Hapus |
| `setRole({nodeId, role})` | operator | Promosikan / turunkan peran |
| `drainNode({nodeId})` | operator | Terapkan penahanan penempatan endpoint (`{ success, drainRevision }`); proses yang berjalan tetap aktif |
| `resumeNode({nodeId, drainRevision})` | operator | Hapus penahanan penempatan saat heartbeat node masih segar (`<= 30s`) dan `drainRevision` cocok |
| `releaseOfflineNode({nodeId, drainRevision})` | admin | Hapus penahanan penempatan pada node offline dan tandai sebagai offline |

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

`FleetSummary` juga melaporkan `drainingNodes` bersama jumlah online/offline. Draining menerapkan penahanan penerimaan pada endpoint persis tersebut (`host` tidak peka huruf besar/kecil + `port`) sehingga penempatan baru melewatinya sementara beban kerja yang berjalan tetap online hingga dimigrasikan atau dihentikan secara eksplisit.

### Keaktifan armada {#fleet-liveness}

Penjadwal master memperbarui barisnya sendiri yang terdaftar pada interval pemeriksaan kesehatan yang dikonfigurasi. Kesehatan dan konektivitas jarak jauh berasal dari pemeriksaan terhadap node yang terdaftar serta pengamatan mesh yang terautentikasi. Pemanggil tidak dapat memperbarui keaktifan node sembarang hanya dengan memberikan ID-nya.

Ambang batas deteksi offline armada digerakkan oleh
`DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs`
(`90_000 ms` bawaan).

## `OmnitronNodes` — manajemen node lanjutan {#omnitronnodes--extended-node-management}

Layanan armada menyimpan registri langsung; `OmnitronNodes` menyimpan
**inventaris terdaftar** (node yang dideklarasikan, kredensial SSH,
riwayat kesehatan). Keduanya tumpang tindih tetapi memiliki tujuan berbeda.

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

### Bilah uptime {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` mengembalikan
riwayat kesehatan yang dikelompokkan ke dalam segmen waktu. Webapp menggunakan
ini untuk bilah ketersediaan hijau/kuning/merah.

| Parameter | Bawaan (metode RPC) |
| ----- | -------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (5 menit per bucket) |

Setiap bucket melaporkan uptime ping / omnitron sebagai persentase
`0.0–1.0`. (Worker pemantau kesehatan daemon menyimpan jendela
retensi yang lebih panjang — `retentionDays: 90`, `uptimeIntervalMs:
86_400_000` — tetapi nilai tersebut mengatur penyimpanan pemeriksaan, bukan penjendelaan
bawaan metode ini.)

## Sinkronisasi status — layanan `OmnitronSync` {#state-sync--omnitronsync-service}

Mekanisme replikasi master-slave. Slave mengumpulkan metrik, log, trace, dan event peringatan secara lokal. Master menarik batch melalui koneksi Netron yang terautentikasi setiap 15 detik, memprosesnya (ingest), lalu mengonfirmasi ID yang diterima, duplikat, atau dibuang secara eksplisit. Entri yang gagal tetap berstatus tertunda.

| Metode | Efek |
| ------ | ------ |
| `drainBuffer({limit?})` | Sisi slave: menarik data yang tertunda tanpa menunggu sinkronisasi berkala |
| `ackDrained({ids, receipt?})` | Melepaskan ID secara atomik dan mencatat hasil committed, discarded, atau unverified |
| `getSyncStatus()` | Mengukur byte/usia antrean, riwayat tanda terima tahan lama (durable), progres berurutan (contiguous), dan kehilangan yang tercatat |

Untuk riwayat yang dipertahankan, gunakan `readUnverifiedMetrics` dan `acknowledgeReconciliation`
melalui [rekonsiliasi controller](#reconcile-historical-metric-receipts).
Metode khusus mesin `issueAlertDrill` dan `inspectAlertDrill` menyediakan
sisi worker dari [simulasi pengiriman peringatan](./observability.md#alert-drill).

### Kredensial koneksi {#connection-credentials}

Untuk node yang terdaftar, controller selalu membuka tunnel SSH Xec ke daemon dan menyajikan bearer token-nya hanya ke listener loopback numerik. Port TCP publik yang dapat dijangkau saja hanya mengizinkan liveness probe. Mesh dialer bawaan mencetak kredensial `service_role` berdurasi lima menit untuk setiap node. Kredensial tersebut diperbarui pada peer Netron yang sama 30 detik sebelum kedaluwarsa, menggabungkan panggilan konkuren dan pembacaan heartbeat. Tunnel SSH dan operasi yang sedang berjalan tetap dipertahankan. Node memeriksa identitas bertanda tangan dan masa berlakunya secara independen pada setiap pemanggilan.

Pembaruan kredensial memiliki tenggat waktu sepuluh detik. Kegagalan akan mencegah pengiriman operasi yang sedang menunggu dan menghubungkan ulang dengan kredensial baru; kegagalan ini tidak memutar ulang mutasi aplikasi. Tanda tangan yang ditolak akan menghapus secret penandatanganan node yang di-cache, sedangkan timeout transport tidak mengklaim bahwa secret tersebut salah. Status mesh mengekspos `credentialExpiresAt`, `credentialRefreshedAt`, dan `lastCredentialError`, tanpa menyertakan materi kredensial. CLI dan Console membedakan identitas yang kedaluwarsa dari koneksi terautentikasi yang sehat.

Perbarui master sebelum node saat memperkenalkan masa berlaku token per panggilan: master yang lebih lama tidak dapat memperbarui identitas peer yang sudah diterima. Dialer kustom dapat menyediakan `refreshCredential` dan `expiresAt`; kredensial yang tidak dapat diperbarui memerlukan koneksi baru setelah kedaluwarsa. Koneksi biasa tanpa autentikasi dapat memeriksa liveness tetapi tidak dapat melakukan replikasi.

Autentikasi mesh mengharuskan daemon jarak jauh mengonfirmasi principal `service_role` dengan masa berlaku terbatas. Ping membuktikan keterjangkauan. Membaca versi rilis untuk admission, melakukan polling outbox, dan mengeluarkan perintah semuanya memerlukan peer yang terautentikasi. Beberapa ID node terdaftar yang menunjuk ke alamat daemon yang sama membuat alamat tersebut tidak tersedia untuk kontrol hingga pendaftarannya tidak lagi ambigu.

Deployment stack menggunakan host daemon terdaftar, port, dan ID node opsional yang sama dengan mesh. Kegagalan registry atau trust-store menghentikan deployment sebelum pengiriman SSH.

Untuk bootstrap SSH, bandingkan sidik jari host yang teramati dengan salinan yang dipercaya secara independen sebelum menyetujuinya. Otomasi menggunakan pin terdaftar untuk host, port SSH, dan pengguna yang tepat. Tanpa pin, Xec memerlukan entri yang cocok yang sudah ada di `known_hosts` akun controller. Mesin baru memerlukan keputusan kepercayaan eksplisit sebelum dapat menerima kredensial. [Periksa dan setujui kunci host.](./terminal.md#verify-the-host-before-connecting)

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
- Slave melakukan buffer untuk kategori data yang diaktifkan di SQLite WAL lokal dengan `synchronous=FULL`. Anggaran byte yang dikonfigurasi dapat mengeluarkan (evict) entri tertua yang belum terkirim; kehilangan ini dicatat.
- Penarikan oleh master dilanjutkan setelah penyambungan ulang terautentikasi; entri yang gagal tetap berada di buffer.
- Percobaan ulang koneksi menggunakan exponential backoff; proses aplikasi terus berjalan secara independen.
- Batch bersifat idempoten — aman untuk dicoba ulang.
- Resolusi konflik: timestamp master menang untuk konfigurasi; data slave bersifat append-only.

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

Jika master sedang offline, aplikasi slave terus berjalan secara independen. Replikasi
mempertahankan data hingga batas anggaran buffer yang dikonfigurasi. Saat master kembali
online, data yang tertunda dikuras pada sapuan berikutnya; status juga menyimpan bukti atas setiap kehilangan.

### Membaca koneksi, backlog, dan pengiriman secara terpisah {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` dan detail node di Console menggunakan interpretasi yang sama
melalui titik masuk `@omnitron-dev/omnitron/sync-reading` yang aman untuk browser:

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

Saluran RPC yang terhubung membuktikan keterjangkauan, bukan replikasi. Status yang baru
diperlukan sebelum master melaporkan progres. Antrean yang kosong berarti telah dikuras; konfirmasi
terbaru dengan antrean yang masih muda berarti terus mengikuti (keeping up). Data tertunda yang sudah lama berarti sedang mengejar (catching up),
dan antrean tanpa konfirmasi terbaru berarti tertinggal (behind). Durasi diukur
pada node sumber sehingga perbedaan jam host (clock skew) tidak menciptakan lag palsu.

Node baru melaporkan byte payload UTF-8 yang tepat. `bufferSize` mencakup payload yang tertunda;
`retainedBufferSize` juga mencakup entri yang sudah dilepaskan yang menunggu retensi. Keduanya
bukanlah ukuran sistem berkas dari SQLite, indeksnya, maupun WAL. Singleton yang dikelola oleh
trigger transaksional ditambah pencarian terindeks menyediakan status tanpa memindai seluruh
antrean pada setiap polling. Skema lama menggunakan fallback terukur.

Objek `evidence` opsional tetap bertahan melewati penggantian daemon dan retensi normal:

| Field | Arti |
| ----- | ------- |
| `epoch`, `since`, `firstTrackedId` | Cakupan riwayat yang tercatat; tidak ada jaminan yang disimpulkan untuk data sebelumnya |
| `producedThrough` | Urutan lokal tertinggi yang dihasilkan di buffer ini |
| `releasedThrough` | Urutan berurutan yang tidak lagi tertunda; dapat mencakup pembuangan (discard) atau penggusuran (eviction) |
| `committedThrough` | Tanda terima payload tahan lama yang berurutan dari `firstTrackedId`; berhenti pada entri yang tertunda, tidak terverifikasi, atau hilang |
| `committedRows` | Entri yang dikonfirmasi oleh commit database awal atau rekonsiliasi terikat-payload berikutnya |
| `discardedRows` | Entri yang ditolak secara permanen dan dilepaskan setelah mencatat penolakan tersebut |
| `unverifiedRows` | Entri yang dilepaskan tanpa bukti payload yang tahan lama |
| `evictedRows` | Entri yang belum terkirim dan dihapus oleh batas buffer lokal |
| `lastCommittedAt`, `lastLossAt` | Timestamp tersimpan untuk commit yang terkonfirmasi dan kehilangan yang diketahui |
| `reconciliation` | Nilai `verifiedRows`, `restoredRows`, `lastReconciledAt` berikutnya dan cakupan bukti (`master` atau `source`) |

Jumlah `unverifiedRows` nol mencakup epoch yang tercatat ini sejak `firstTrackedId`.
Baris buffer yang lebih lama dapat memiliki `syncOutcome = NULL` karena penerimanya mendahului
pencatatan tanda terima. Ketiadaan tersebut tidak membuktikan persistensi maupun kehilangan;
baris tersebut berada di luar batas rekonsiliasi ini dan tidak disertifikasi secara diam-diam.

Field urutan ini bertipe string, menjaga presisi bilangan bulat. Batas
sebelum entri terlacak pertama berarti belum ada tanda terima berurutan yang terbukti.
Penghitung berlaku untuk epoch pelacakan yang dinyatakan. Kehilangan tetap terlihat bahkan ketika
antrean menjadi kosong; restart atau proses retensi tidak boleh menghapusnya.

Master menyimpan hasil setiap tanda terima dalam transaksi yang sama dengan datanya.
Balasan yang hilang dan batch yang diulang tetap mempertahankan hasil tersebut: pembuangan sebelumnya tidak akan pernah
menjadi duplikat yang di-commit. Jika pencatatan pembuangan gagal, sumber tetap menyimpan
entri tersebut sebagai tertunda. Dimulai dengan migrasi `015_persistent_metrics`, metrik
ditulis melalui adaptor PostgreSQL Titan dalam transaksi yang sama tersebut. Oleh karena itu, tanda terima yang berhasil
membuktikan bahwa payload maupun entri buku besarnya sama-sama telah di-commit.
Timestamp pengukuran asli dan node sumber yang terautentikasi tetap dipertahankan.

Pada daemon slave yang telah diperbarui, adaptor SQLite Titan menulis riwayat grafik dan
outbox replikasi dalam satu transaksi. Penulisan outbox yang gagal membatalkan keduanya (rollback);
percobaan ulang dengan ID sampel yang sama tidak mengantrekan duplikat. Ini menggantikan
watermark polling yang dapat melewatkan sampel yang tertunda. Retensi grafik tidak pernah menghapus
entri outbox yang belum terkirim.

`unverifiedRows` historis tidak secara otomatis dipromosikan oleh pembaruan (upgrade). Tujuan
dalam-memori yang lebih lama mungkin telah menerima nilai tanpa menyimpan sampel aslinya
secara persisten. Node yang lebih lama dapat segera menerima tanda terima tahan lama yang baru, tetapi memerlukan
pembaruan backend-nya sendiri untuk mendapatkan outbox lokal yang atomik. Batas buffer dan penghitung kehilangan yang diketahui
tetap berlaku; lihat [diagnostik persistensi metrik](./observability.md#metric-persistence-and-confirmation).

### Rekonsiliasi tanda terima metrik historis {#reconcile-historical-metric-receipts}

Gunakan `omnitron --json node reconcile <node>` untuk memeriksa entri metrik yang dipertahankan
dan dilepaskan. Tambahkan `--restore` bila Anda bermaksud memperbaiki riwayat yang teridentifikasi.
Halaman dibatasi oleh jumlah entri dan byte, menetapkan epoch/batas sumber, dan mengembalikan
kursor keyset. Pengumpulan dan replikasi normal tetap berjalan secara independen.

Sampel hanya cocok jika nama metrik, aplikasi, node sumber, label,
timestamp asli, dan nilainya cocok. Grafik yang di-resample bukanlah sampel sumber yang persis.
Menggunakan ulang identitas dengan konten yang berbeda akan menggagalkan transaksi. Riwayat yang hilang
dipulihkan menggunakan identitas sampel stabil yang sama dan adaptor PostgreSQL Titan seperti
penyerapan (ingestion) normal. Memulihkan titik lama tidak menggantikan nilai gauge terbaru.

Jurnal `sync_reconciliations` milik master mencatat bukti `present` atau `restored` baru,
hash payload, identitas sampel, epoch sumber, hasil buku besar asli,
ID tanda terima, dan waktu verifikasi. Sampel yang dipulihkan, bukti, dan penghitung ringkasan
di-commit bersama. Klaim `sync_ingested` asli tetap dipertahankan: perbaikan hari ini
tidak membuktikan bahwa penerima lama telah melakukan commit data pada pengiriman aslinya.

Pada sisi sumber, bukti harus cocok dengan payload imutabel dan epoch yang masih dipertahankan.
Jurnalnya, pengurangan `unverifiedRows`, dan penambahan `committedRows`
di-commit dalam satu transaksi SQLite WAL/FULL. Konfirmasi tersebut mereservasi
penulis SQLite sebelum membaca snapshot sumber, sehingga penyerapan langsung yang terjadi bersamaan
tidak dapat membatalkan peningkatan baca-ke-tulis yang tertunda. `syncOutcome` dan `syncedAt` asli
tidak berubah. Halaman yang diulang dan respons yang hilang tidak dapat menghitung atau memulihkan entri
dua kali. Coba ulang kursor yang sama setelah kegagalan; tidak diperlukan reset antrean atau pemulihan database.
Kategori lain, payload yang dipangkas, entri yang ditolak, konten yang berkonflik,
dan epoch lain tidak dapat disertifikasi melalui jalur pemulihan metrik ini.

Jurnal opsional memiliki riwayat `sync_reconciliation_migrations` ber-checksum miliknya sendiri,
menggunakan runner migrasi publik Omnitron melalui Titan/Kysera. Ini menambahkan
dua tabel dan membiarkan registry inti tidak berubah. Worker yang telah ditinjau dan dibangun dengan
kode yang sama dapat merekonsiliasi node yang lebih lama bersama daemon yang sedang berjalan, tanpa
mengubah kepemilikan aplikasi atau unit layanan. Sematkan (pin) dan verifikasi worker tersebut, gunakan
dependensi native node yang sudah ada, dan uji pembukaan ulang databasenya dengan
runtime yang lebih lama terlebih dahulu. CLI normal menggunakan RPC dan tidak pernah menginstal worker secara implisit.

Pemulihan menghormati `monitoring.metrics.historyMaxAge`; data yang sudah di-commit dan hilang
setelah retensi tidak dihidupkan kembali secara diam-diam. Bukti mencatat commit masa lalu, bukan
retensi payload tanpa batas atau ketersediaan replika/cadangan. Jurnal bukti mempertahankan
hash dan identitas secara independen dari retensi grafik dan antrean, tanpa payload penuh.
Selama masih ada celah historis yang belum terselesaikan atau kehilangan yang tercatat,
batas berurutan bersifat konservatif dan dapat tetap berada pada batas sebelumnya. Batas tersebut
hanya maju melampaui ketidakpastian tersebut ketika semua celah telah diselesaikan dan tidak ada kehilangan yang diketahui
tersisa. CLI dan Console membedakan jumlah yang terverifikasi/dipulihkan dari riwayat yang belum terselesaikan;
jurnal bukti yang tidak dapat dibaca tetap menjadi kesalahan diagnostik yang eksplisit.

### Riwayat sebelum tanda terima pengiriman {#history-before-delivery-receipts}

Data sebelum `firstTrackedId` tidak memiliki bukti pengiriman tahan lama yang asli. Perintah `node reconcile` biasa sengaja tetap berada di dalam batas yang terlacak. Audit riwayat tersimpan yang terpisah dapat memastikan apa yang ada saat ini tanpa menulis ulang klaim asli atau memundurkan batas tersebut.

Gunakan urutan ini saat memulihkan riwayat lama:

1. Simpan snapshot SQLite yang konsisten pada node asalnya sebelum retensi antrean menghapus lebih banyak bukti. Inventarisasi snapshot lama dan cadangan PostgreSQL; kecualikan basis data validasi dan catatan smoke-test sintetis.
2. Verifikasi identitas sumber yang tumpang tindih terhadap keseluruhan kontennya. Gabungkan snapshot yang berulang berdasarkan urutan buffer asli atau UUID log. Catat hash berkas sumber, batas waktu persis, jumlah baris, dan rentang urutan apa pun yang hilang.
3. Periksa halaman terbatas terhadap tujuan. Metrik harus cocok dengan nama, nilai, stempel waktu, dan label ternormalisasi aslinya. Gauge yang di-resample bukanlah pengukuran asli. Log SQLite lama menyimpan milidetik alih-alih urutan mikrodetik yang dikirimkan: bandingkan pada presisi yang tersimpan, termasuk semua bidang terstruktur dan jumlah catatan yang sama.
4. Pulihkan hanya catatan yang memenuhi syarat yang hilang. `reconcileHistoryPage` menggunakan adaptor transaksi PostgreSQL Titan; payload, bukti halaman, dan penghitung progres di-commit bersama pengaturan PostgreSQL yang tahan lama. Jaga agar transport terautentikasi, runtime native, dan anggaran memori/halaman tetap eksplisit di worker pemeliharaan yang ditinjau. Daemon tidak pernah menginstal atau mengeksekusinya secara implisit.
5. Ulangi perbandingan konten read-only setelah pemulihan. Simpan snapshot dan laporan audit, termasuk rentang yang belum terselesaikan atau keterbatasan presisi apa pun.

Berkas mentah dapat menyediakan peristiwa tambahan yang tidak ada dalam snapshot basis data. Simpan berkas asli pada host-nya, termasuk rentang byte tetap untuk berkas aktif. Impor hanya catatan dengan stempel waktu absolut yang dapat dipercaya dan identitas peristiwa yang tidak ambigu. Periksa konten terstruktur lengkap maupun waktu serta pesan peristiwa yang ada sebelum menyisipkan: ketidakcocokan metadata adalah kasus yang belum terselesaikan secara eksplisit, bukan izin untuk menambahkan duplikat atau menimpa baris lama. Biarkan baris tanpa tanggal dan catatan multi-baris yang tidak lengkap tetap diarsipkan; jumlah baris fisik bukanlah jumlah peristiwa yang hilang.

Tabrakan waktu/pesan hanya dapat diselesaikan dengan bukti identitas tambahan. Misalnya, dua catatan siklus hidup yang berdekatan mungkin menyebutkan nilai `workerId` yang berbeda pada milidetik yang sama. Bandingkan baris asli, hash-nya, dan semua bidang yang tersimpan sebelum memperlakukannya sebagai dua peristiwa. Nilai metadata yang berbeda saja tidak memastikan apakah peristiwa tersebut hilang atau peristiwa yang sama telah ditransformasikan.

Catat pemulihan yang telah ditinjau sebagai `HistoryManifest` baru dengan `resolvesGap`: `sourceId`, `gapIndex`, `gapDigest` (dari `historyGapDigest`), `evidenceDigest`, dan `explanation` yang ringkas. Referensi tersebut harus cocok dengan sumber yang sudah terverifikasi pada node dan kategori yang sama, dengan jumlah celah positif yang diketahui sama dengan jumlah yang diharapkan dari sumber baru. Manifes asli dan bukti halaman tetap tidak berubah. Jumlah yang tidak diketahui, sidik jari yang berubah, pemulihan yang saling bersaing, dan catatan yang kedaluwarsa tidak dapat menutup celah. Hanya transaksi akhir dengan setiap baris yang diharapkan dan rantai hash yang benar yang mengekspos bukti pemulihan terpisah. Ini adalah operasi pemeliharaan yang ditinjau, bukan RPC baru yang menerima flag resolusi sembarang.

`sync_history_sources` menyimpan manifes yang tidak dapat diubah dan progresnya; `sync_history_pages` menyimpan hash halaman berurutan dan hasil commit. Riwayat migrasi ber-checksum terpisah mereka menggunakan runner Omnitron/Titan/Kysera. Halaman membentuk rantai hash yang digest akhir dan jumlah total barisnya harus cocok dengan manifes sumber. Respons yang hilang dapat memutar ulang halaman yang sama; data yang berubah, rantai yang rusak, atau identitas yang berkonflik akan menggagalkan transaksi. Impor parsial tetap bersifat parsial secara eksplisit. Ingesti normal, gauge langsung, penghitung sumber, dan kepemilikan aplikasi tidak terpengaruh.

Periksa cakupan dengan `omnitron node check <node>` atau luaskan **History before receipts · coverage and gaps** di diagnostik node Console. Keduanya membaca DTO `history` yang sama: batas waktu sumber, baris yang diperiksa/diharapkan, jumlah yang ada/dipulihkan, waktu verifikasi, presisi stempel waktu yang disimpan, dan celah eksplisit. Celah yang dipulihkan menampilkan penjelasannya, waktu verifikasi, dan ID sumber terpisah di bawah `resolved`; celah yang belum terselesaikan tetap terlihat. Rentang sumber yang terverifikasi tidak mensertifikasi riwayat sebelumnya. Jumlah baris hilang yang tidak diketahui tetap tidak diketahui; antrean kosong tidak dapat mengubahnya menjadi nol.

Patuhi kebijakan retensi yang dikonfigurasi selama perbaikan. Pemulihan metrik menolak titik yang melampaui horizon riwayatnya. Log yang hilang di luar horizon log yang dipilih dihitung sebagai `expiredRows` dan tetap berada di arsip sumber yang disimpan; log tersebut tidak disisipkan kembali hanya untuk dipangkas lagi. Bukti commit menggambarkan audit pada waktu tertentu, bukan retensi permanen dari setiap payload. Cadangan basis data dapat secara independen membuktikan UUID log yang ada beserta konten lengkapnya tanpa membuat salinan kedua di tabel aktif.

### Bundel node native yang dapat direproduksi {#reproducible-native-node-bundles}

Siapkan pembaruan daemon native di samping versi yang sedang berjalan. Bundel yang menyertakan `package-lock.json` diinstal dengan `npm ci --omit=dev`; pemasang menolak perubahan apa pun pada lock tersebut sebelum menerbitkan direktori kandidat. Bundel lama tanpa lock mempertahankan jalur pemasangannya, tetapi versi dependensi transitifnya tidak dibekukan. Sertakan dan validasi lock saat menyiapkan peluncuran fleet yang dapat diulang.

Pemasangan dan aktivasi terpisah. Pemasangan memverifikasi hash arsip, menginstal ke direktori saudara yang baru, mengeksekusi CLI-nya, dan mencatat pohon dependensi yang dihasilkan. Penggunaan kembali versi tersebut memverifikasi tanda terima pemasangan lengkapnya. Ini tidak memperbaiki rilis yang sedang berjalan di tempat. Dependensi native harus dibangun dan diuji terhadap OS, arsitektur, dan runtime Node target; runtime macOS yang dibekukan bukanlah bundel Linux.

Daemon yang masih memiliki proses aplikasi memerlukan restart terkontrol untuk pembaruan node penuh. Tangkap inventaris aplikasi yang sedang berjalan dan yang berhenti secara persis, kebijakan boot proyek, versi framework saat ini, unit layanan, state privat, dan antrean replikasi terlebih dahulu. Setiap aplikasi harus mendeklarasikan apakah dependensinya independen atau menyediakan kontrak pengikatan framework yang dapat dibalik. Verifikasi pengikatan kandidat maupun pemulihan pengikatan sebelumnya pada salinan terisolasi sebelum pemeliharaan. Pertahankan rilis aplikasi, kredensial, dan data selama rollback; jangan pernah memulihkan basis data replikasi lama di atas entri yang dikumpulkan setelah pencadangan.

Sebelum aktivasi, Omnitron membaca deklarasi bootstrap di disk dari aplikasi yang sebelumnya online menggunakan pembaca terisolasi milik kandidat, executable Node yang melayani, argumen preload, direktori kerja, dan lingkungan privat. Pembacaan yang gagal menolak transisi sebelum proses apa pun dihentikan atau dependensi diikat ulang; CLI dan Console menerima kegagalan pembaruan yang sama. Lingkungan tetap berada di node dan tidak ditulis ke dalam inventaris atau tanda terima pemulihan. Jalur bootstrap yang identik diperiksa sekali, aplikasi offline tidak diimpor, dan aplikasi klasik tetap tercakup oleh kontrak pengikatan dan kesehatannya. Pembacaan ini memiliki batas waktu total dua menit. Hal ini memvalidasi loader terhadap pengikatan aplikasi saat ini; ini tidak menggantikan pengujian pengikatan kandidat pada salinan terisolasi.

Pembacaan deklarasi tidak mengimpor setiap modul worker. Sebelum beralih ke runtime aplikasi yang terisolasi atau disematkan, verifikasi graf dependensi npm fisik lengkapnya beserta hash paket dan addon native. Dependensi yang dideklarasikan sebagai `process`, `buffer`, atau `events` adalah paket npm meskipun Node memiliki bawaan dengan nama yang sama; manifes yang menggantinya dengan bawaan dapat lolos pemeriksaan hash namun gagal pada impor seperti `process/`. Simpan verifikator dan snapshot dependensi setiap registrasi bersama artefaknya, dan tolak snapshot yang tidak lengkap sebelum menghentikan aplikasi.

Perbarui satu node dalam satu waktu. Verifikasi kesehatan, autentikasi RPC, dan progres replikasi setiap aplikasi yang sebelumnya berjalan sebelum berpindah ke node berikutnya. Daemon yang berjalan saja tidak memenuhi pemeriksaan ini. [Alur kerja serah terima backend](./backend-handoff.md) baru tersedia setelah transisi pemilik residen yang disiapkan secara terpisah; pembaruan bundel normal tidak mengubah kepemilikan proses atau akun sistem secara diam-diam.

### Pembaruan bergulir dan penggantian basis data {#rolling-upgrades-and-database-replacement}

Tingkatkan master dan node secara independen. Master baru melampirkan tanda terima berversi dengan `committedIds` dan `discardedIds`; node lama mengabaikan bidang tambahan tersebut. Node baru tetap menerima pengakuan lama, mencatatnya sebagai belum terverifikasi. Worker yang hanya mendorong ke penerima kustom perlu mendukung pull terautentikasi sebelum meningkatkan kontrolernya. Periksa status mesh yang baru dan tanda terima baru sebelum melanjutkan peluncuran.

ID tertunda yang sudah ada tetap tidak berubah selama migrasi SQLite. Entri yang baru ditambahkan menggunakan epoch buffer acak yang persisten dan urutan pada jaringan. Oleh karena itu, basis data lokal baru tidak dapat bertabrakan dengan ID basis data sebelumnya di buku besar master. Tanda terima dari epoch lain ditolak. Memulihkan snapshot basis data tidak sama dengan membuat basis data baru: pulihkan seluruh state-nya secara bersamaan dan koordinasikan pemutaran ulang dengan master. Jangan menyalin tabel atau mereset urutan secara manual.

Bukti SQLite menggunakan runner migrasi Omnitron publik, yang didukung oleh Titan dan Kysera. Perubahan skema dan riwayat migrasi di-commit bersama. Migrasi bersifat aditif dan tidak memiliki rollback otomatis yang destruktif. Master lama dapat mengakui batch node baru, tetapi tanda terimanya tetap belum terverifikasi. Setelah node mulai memancarkan ID berkualifikasi epoch, penurunan versi binernya memerlukan rencana kompatibilitas eksplisit: produsen lama akan kembali ke ID numerik dan dapat mengirim ulang entri yang tertunda di bawah kunci buku besar yang berbeda. Pemeriksaan kompatibilitas backend mencakup registri migrasi master dan node lokal. Migrasi master `014_replication_receipts` menandai hasil historis sebagai belum terverifikasi karena pembuangan sebelumnya tidak dapat disimpulkan secara andal. Buku besar deduplikasi memiliki jendela retensi; ia bukan arsip exactly-once tanpa batas.

## Mengirimkan pembaruan sistem Linux {#linux-system-delivery}

Host Linux yang terdaftar dapat menerima operator yang terkualifikasi dan rencana
host sementara layanan yang sedang berjalan tetap beroperasi. Perlakukan pengiriman
dan aktivasi sebagai persetujuan yang terpisah. Gunakan akun administrator dan simpan
ID kotak masuk, digest manifes, dan tinjauan asli untuk setiap host.

| Tahap | Perintah | Bukti yang harus disimpan |
| --- | --- | --- |
| Identifikasi host | `omnitron fleet rollout delivery-recipient <node>` | Registrasi administratif yang disematkan. Perintah ini membaca catatan pengendali tanpa menghubungi node. |
| Terima arsip penerima | `omnitron fleet rollout import-receiver-catalog <directory>` | Tinjauan katalog lokal atas arsip asli dan bukti kualifikasi independen. |
| Ikat penerima | `omnitron fleet rollout import-receiver <binding>` | ID kotak masuk lokal dan manifes untuk penerima yang dipilih. |
| Instal penerima | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` mengembalikan sebuah digest. `install` dan `inspect` memerlukan digest tersebut dan manifes asli. Instalasi membiarkan pilihan runtime tetap tidak berubah. |
| Impor operator atau rencana | `omnitron fleet rollout delivery-import <binding>` | Kotak masuk lokal dan manifes terpisah untuk setiap pengiriman. |
| Kirimkan input | `omnitron fleet rollout delivery <operation> <inboxId>` | Simpan digest penerima dari `review`. Gunakan untuk `operator` atau `plan` serta untuk `inbox-status` atau `inspect` berikutnya. |
| Tinjau peralihan | `omnitron fleet rollout system-transition prepare <inboxId>` | Gunakan kotak masuk **plan**, manifesnya, tinjauan penerima, dan revisi pemilihan native. Periksa stack serta jumlah aplikasi dan kontainer yang dikembalikan sebelum menyetujui. |
| Amati peralihan langsung | `omnitron fleet rollout system-preview <inboxId>` / `system-transition observe-prepare\|observe\|observe-external\|status` | Periksa pratinjau runtime yang disimpan, lanjutkan pengamatan setelah koneksi SSH/pengendali terputus, atau rekonsiliasi instalasi langsung yang selesai secara independen pada rencana schema-5 yang belum dicoba (`observe-external --review <sha256>` menggunakan digest tanda terima `runtime update status --journal` yang diterima host) tanpa menghentikan beban kerja atau memutar ulang `apply`. |
| Pasangan user-manager Linux | `omnitron fleet rollout user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Tempatkan arsip operator user-manager yang terkualifikasi (`xec host-operator --user-pair`), amati dan kirimkan rencana `userDeploymentPolicy` schema-1, serta jalankan atau amati perintah user-pair residen yang disetujui (`xec update deploy <policy>` dengan `kind: 'user'`). |

Ini adalah nama-nama perintah. Gunakan `--help` pada CLI yang disematkan untuk
melihat input yang diperlukan. Hanya `apply` dari transisi yang dapat meminta
peralihan yang telah ditinjau. Baik `apply` maupun `recover` memerlukan digest
persiapan asli di `--review`, selain digest penerima di `--recipient-review`.

Untuk penggantian dingin langsung A→C tanpa pengawasan bagi ketiga peran pada
Linux systemd (termasuk systemd 249, menggunakan argumen `systemd-run` literal),
gunakan `xec update deploy <policy>` atau `xec update host-auto <policy>` saat
kandidat C mengumumkan `directPairRestartProtocol: 1` (terkualifikasi pada Node
`22.23.4` atau `24.10.0` dengan dua tanda terima build native berturut-turut
`[A, C]`, yang melatih rollback otomatis setelah 3 pemeriksaan tidak sehat
selama setidaknya 30 detik). Untuk host user-manager Linux (`kind: 'user'`),
`xec host-operator <commit> ... --user-pair` mendaftarkan arsip operator
user-manager terverifikasi di bawah `$OMNITRON_HOME/user-pair-operators/<review>`,
dan `xec update deploy <policy>` mengarahkan penyiapan backend tinjauan tunggal,
penahanan/verifikasi/pelepasan gateway (`omnitron stack maintenance --user-hold <hex>`),
serta serah terima user-pair residen (di mana `verifyManagedBoot` membuktikan ulang
tanda terima yang terinstal, file yang dapat dieksekusi, infrastruktur, dan pohon
rilis di seluruh restart residen). Gunakan
`xec update fetch <commit> ... --baseline-catalog <file>` untuk memisahkan
pengunduhan arsip dari kunci pembaca terhadap `NATIVE.json` yang telah ditinjau,
`xec update supersede-deploy <node-id> <request-id> --accepted <file>` untuk
menghentikan entri `pending: 'prepare'` yang usang di jurnal lokal setelah
instalasi langsung yang diterima (jangan pernah pada apply yang belum pasti),
dan `xec host-client` untuk menghasilkan peluncur `0700` yang menurunkan hak
root melalui `runuser` untuk CLI yang dipilih akun layanan.

**Jika balasan hilang**, pertahankan kotak masuk yang sama. Untuk instalasi
penerima, gunakan `receiver inspect`. Untuk pengiriman pasif, bandingkan
`delivery inbox-status` dengan `delivery inspect`. Untuk transisi, periksa
`system-transition status` / `observe` serta tanda terima instans dan operator
asli sebelum mempertimbangkan pemulihan. Mengirim permintaan apply lain dapat
mengganggu peralihan yang sedang berlangsung.

### Tempat host mengambil alih {#linux-host-operations}

Pada penerima, `omnitron service system-delivery` memeriksa endpoint terdaftar,
akun, dan instans fisik sebelum menerima file. `omnitron service system-preview`
membaca kedua pratinjau runtime yang disimpan di bawah akun layanan, dan
`omnitron service system-transition` (`prepare`, `apply`, `recover`,
`observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`,
`verify-forward`) mengawasi transisi pasangan systemd yang telah ditinjau. Untuk
host user-manager Linux, `omnitron service user-operator`, `user-pair-prepare`,
`user-pair-import`, `user-pair` (`execute`, `observe`), serta worker tersembunyi
`omnitron service user-pair-maintenance` menangani penempatan operator ber-lease,
pengikatan rencana, penahanan gateway, dan eksekusi sekali pakai. Rekonsiliasi
sisi host dapat memeriksa operasi yang terganggu. Boot penerusan setelah
penggantian eksternal memerlukan digest `review-forward` terpisah.
`omnitron service system-transition-worker` adalah worker tersembunyi yang
diluncurkan oleh mekanisme transisi. Jangan memanggilnya secara manual.

Lihat [panduan peningkatan host 0.4.47](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/HOST-UPGRADES.md),
[panduan deployment](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/DEPLOYMENT.md), dan
[panduan kapasitas klaster](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/CLUSTER-CAPACITY.md)
untuk input kualifikasi, ketentuan penerimaan, kebijakan kapasitas replika, dan prosedur pemulihan.

### Kapasitas klaster dan penerimaan bergulir {#cluster-capacity-and-rolling-admission}

Deklarasikan `capacity` (`StackCapacity`) opsional pada sebuah stack di
`omnitron.config.ts` untuk menghitung replika yang diperlukan (`serving + reserveNodes`
dari koneksi puncak, permintaan puncak per detik, dan ruang cadangan) serta
biaya host minimum opsional. Deployment klaster bergulir berhenti sejenak secara
otomatis jika kurang dari `required - 1` host siap lainnya (dengan observasi
berusia `<= 30s`) yang tersisa, memprioritaskan pemilik migrasi diikuti oleh
slot kosong atau berhenti yang telah dikonfirmasi, dan menyematkan alokasi basis
data Redis di seluruh stack sebelum pemilihan per node. Periksa dan siapkan
penambahan dengan `omnitron topology capacity <project> <stack> [--draft]`.

## Pola multi-wilayah {#multi-region-patterns}

Gunakan ID klaster dan basis data otoritas yang berbeda untuk setiap wilayah
independen. Satu bidang kendali lintas wilayah mengharuskan setiap peserta
menjangkau primary yang dapat ditulis yang sama dalam anggaran lease-nya. Node
yang dikelola secara independen dapat menggunakan inventaris armada dan
replikasi tanpa mendaftar dalam sebuah klaster.

## Kehilangan konektivitas dan failover basis data {#connectivity-loss-and-database-failover}

Pengendali yang terpartisi kehilangan otoritas yang dapat digunakan saat
pembaruan gagal atau tenggat waktu lokal terlewati. Worker yang tidak dapat
membaca primary otoritatif menolak efek penghentian baru. Standby yang dapat
dibaca tidak dapat mengotorisasi penghentian. Setelah pemulihan basis data,
bandingkan riwayat lease yang dipulihkan dengan epoch yang diterima oleh
penerima. Epoch yang lebih lama atau inkarnasi yang bertentangan pada epoch
yang sama memerlukan rekonsiliasi. Pertahankan pemilik aplikasi yang ada dan
periksa tanda terima node sebelum mencoba ulang operasi parsial.

## Operasi {#operations}

| Tujuan | Perintah |
| ---- | ------- |
| Periksa status klaster | `omnitron cluster status` |
| Lepaskan kepemimpinan saat ini (administrator) | `omnitron cluster step-down` |
| Daftarkan sebuah node | `omnitron node add --name N --host H ...` |
| Periksa semua node | `omnitron node check` |
| Daftar anggota armada & penahanan | `omnitron fleet list` |
| Terapkan penahanan penempatan (drain) | `omnitron fleet drain <member-id> [--apply]` |
| Lanjutkan anggota yang di-drain | `omnitron fleet resume <member-id> --revision <rev> [--apply]` |
| Lepaskan anggota yang di-drain secara offline (admin) | `omnitron fleet release-offline <member-id> --revision <rev> [--apply]` |
| Konektivitas per node | `omnitron node check <id>` |
| Latihan pengiriman peringatan | `omnitron node alert-drill <node> [--reconnect]` |
| Rekonsiliasi metrik worker | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| Status armada | `omnitron fleet status` |
| Kesehatan armada | `omnitron fleet health` |
| Metrik armada | `omnitron fleet metrics` |

## Anti-pola {#anti-patterns}

- **Memperlakukan leader yang diamati sebagai otorisasi untuk efek di kemudian hari.**
  Wajibkan epoch saat ini pada transaksi basis data atau penerima jarak jauh.
- **Basis data independen untuk pengendali dalam satu namespace koordinasi.**
  Semua kandidat harus menggunakan satu otoritas yang dapat ditulis yang
  pemulihannya mempertahankan epoch.
- **Mencampurkan pemungutan suara peer lama dengan lease PostgreSQL.**
  Transisikan semua peserta yang diaktifkan melalui rencana yang telah ditinjau
  sebelum menerima pekerjaan terkoordinasi.
- **Menghapus baris lease yang kedaluwarsa.** Hal ini mereset fencing epoch;
  lepaskan kepemilikan tanpa menghapus riwayatnya.
- **Penantian pool/kunci tanpa batas.** Konfigurasikan tenggat waktu akuisisi
  pool yang terbatas; operasi lease sudah membatasi pernyataan SQL dan penantian
  kunci.
- **Memperlakukan `OmnitronSync` sebagai RPC berlatensi rendah.** Ini adalah
  replikasi batch dengan irama penarikan master nominal 15 detik. Untuk
  koordinasi lintas daemon secara real-time, gunakan RPC langsung ke layanan
  terkait.
- **Mengedit `data/daemon-state.db` milik slave dan berharap perubahan tersebut menyebar.**
  Slave berada di hilir dari konfigurasi master. Suntingan akan ditimpa pada
  sinkronisasi berikutnya.

## Lihat juga {#see-also}

- [Arsitektur](./architecture.md#cluster-subsystem) — posisi klaster dalam
  sistem
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [Referensi layanan](./services-reference.md) — `OmnitronFleet`,
  `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [Daemon](./daemon.md#daemon-configuration) — bidang konfigurasi klaster

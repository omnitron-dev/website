---
sidebar_position: 9
id: "id/omnitron/cluster"
slug: "/id/docs/omnitron/cluster"
title: "Klaster + Armada"
description: "Omnitron multi-node — pemilihan leader, replikasi status, operasi armada."
locale: "id"
canonicalId: "omnitron/cluster"
canonicalSha256: "0362ccdfa3733a05"
---

# Klaster + armada {#cluster-fleet}

Saat Anda menjalankan Omnitron di lebih dari satu node, dua subsistem
mengoordinasikannya: **klaster** (pemilihan leader, konsistensi
control-plane) dan **armada** (inventaris node, kueri lintas-node).

Halaman ini membahas keduanya. Operator node tunggal dapat melewati bagian ini — tidak ada
dari fitur ini yang berjalan tanpa `cluster.enabled: true` atau node armada
yang terdaftar.

Diverifikasi terhadap `apps/omnitron/src/cluster/` dan
`apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts`.

Untuk pengenalan visual mengenai owner, guardian, topologi node, dan terminologi
Console, mulailah dengan [panduan arsitektur](./architecture.md).

## Dua peran, dua lapisan {#two-roles-two-layers}

| Lapisan | Konsep | ID layanan |
| ------- | ------ | ---------- |
| Klaster | Leader / follower di antara sekumpulan kecil daemon | `OmnitronCluster` |
| Armada | Inventaris node, operasi armada lintas-node | `OmnitronFleet`, `OmnitronNodes` |
| Sinkronisasi status | Replikasi batch daemon-ke-daemon | `OmnitronSync` |

Daemon dalam `role: master` adalah control plane. Daemon dalam
`role: slave` berjalan secara otonom dan menyinkronkan kembali ke master melalui
`OmnitronSync`. Koordinasi klaster opsional mengamati pemegang lease basis data saat ini melalui
`OmnitronCluster`; ini tidak secara otomatis memindahkan kepemilikan aplikasi.

## Kapan menggunakan apa {#when-to-use-what}

| Pengaturan | Gunakan |
| ---------- | ------- |
| Mesin tunggal, tidak perlu HA | Tidak keduanya — bawaan `role: master`, tanpa klaster |
| Banyak mesin, tanpa konsep leader (setiap daemon independen) | Armada — daftarkan node, kueri lintas node |
| Banyak pengendali yang membutuhkan observasi otoritas bersama | Koordinasi lease PostgreSQL opsional; efek eksternal tetap membutuhkan fencing penerima |
| Multi-region dengan edge otonom yang menyinkronkan ke master pusat | Armada + pola peran master-slave (tidak perlu klaster) |

## Koordinasi otoritatif PostgreSQL {#postgresql-authoritative-coordination}

`LeaderElection` kini menggunakan penyedia opsional
`@omnitron-dev/titan-database/coordination`. Sebuah baris di
`titan_database_leases` mencatat identitas pengendali, inkarnasi baru untuk
setiap masa hidup proses, epoch desimal yang persisten, dan masa berlaku yang diukur oleh PostgreSQL.
Migrasi `016_cluster_lease` membuat tabel ini melalui fasad migrasi Omnitron.
Penyedia ini tidak membuat tabel saat startup.

Ini menggantikan implementasi pemilihan peer sebelumnya. `requestVote` dan
`leaderHeartbeat` bukan lagi metode RPC. Pemanggil jarak jauh tidak dapat mengumumkan dirinya
sebagai leader, mengubah term, atau menekan pemilihan. Semua metode RPC klaster yang tersisa
memerlukan otoritas terautentikasi.

Akuisisi dan pembaruan dilakukan secara sinkron. Pesaing diserialisasi melalui
baris basis data yang sama; melepaskan lease mempertahankan epoch daripada menghapusnya.
Pemilik baru menerima epoch yang lebih tinggi. Pemberian lease yang kedaluwarsa tidak dapat diperbarui, dan pemilik
lama tidak dapat melepaskan lease penerusnya. String desimal mempertahankan epoch di atas
rentang bilangan bulat aman JavaScript.

PostgreSQL menyediakan [penyisipan sadar-konflik](https://www.postgresql.org/docs/current/sql-insert.html),
[penguncian baris](https://www.postgresql.org/docs/current/explicit-locking.html), dan
[jam basis data](https://www.postgresql.org/docs/current/functions-datetime.html).
Semua pesaing harus menggunakan basis data yang dapat ditulis yang sama. Kebijakan pemulihan/failover-nya
harus mempertahankan epoch yang telah di-commit. Ini adalah koordinasi berbasis basis data, bukan
kuorum Raft independen atau log perintah Omnitron yang direplikasi.

### Otoritas dan pembatasan efek {#authority-and-effect-fencing}

Worker mengizinkan penghentian stack terkelola hanya setelah memverifikasi tanda tangan Ed25519
pengendali dan membaca lease saat ini di primary PostgreSQL yang dapat ditulis. Rencana
yang ditandatangani mengikat klaster dan node yang terdaftar, proyek dan stack sumber, revisi
owner, generasi aplikasi, ID kontainer yang tidak dapat diubah, dan masa berlaku. Worker
menyimpan epoch tertinggi yang diterima dalam status persistennya. Worker memeriksa otoritas
lagi di antara penghentian aplikasi, penghentian infrastruktur, dan penghapusan kontainer.
Lease yang hilang dapat meninggalkan penghentian sebagian. Periksa hasil per node dan dapatkan rencana
baru dari leader saat ini sebelum melanjutkan. Pekerjaan yang diizinkan sebelum pemindahan dapat
selesai. Node yang tidak dapat dijangkau tetap tidak terkonfirmasi.

Gunakan `PostgresLeaseStore.withLease` untuk efek di dalam transaksi PostgreSQL yang sama.
Protokol penerima mendukung `stack.stop` dan `stack.resume-installed`.
Pemulihan mengikat penghentian node terakhir, generasi aplikasi, rilis yang dipertahankan, konfigurasi
peluncuran, dan penempatan ke operasi baru yang ditandatangani. Setiap node memeriksa lease
langsung sebelum membuka owner-nya dan sebelum mengirimkan setiap peluncuran. Peluncuran yang sudah
diizinkan dapat selesai meskipun terjadi pemindahan kepemimpinan. Peluncuran berikutnya memerlukan otoritas
saat ini. Rencana pemulihan memiliki jendela penerimaan lima menit. Deployment baru dan penyediaan infrastruktur memerlukan adaptor penerima
terpisah. Lihat [Melanjutkan aplikasi yang terpasang](./projects.md#resume-installed-applications). Failover berstatus (stateful) juga
memerlukan pembatas (fence) yang ditegakkan oleh layanan data. Lihat [gerbang pengiriman](./release-readiness.md).

Pengendali membatasi kesegaran lokal dari **sebelum** permintaan basis datanya, menggunakan
waktu monotonik dan penjaga kedaluwarsa jam dinding untuk penangguhan host (serta memeriksa
`NodeLease.authorizeRenewal` sebelum memperpanjang lease). Balasan yang tertunda
tidak dapat memulai masa hidup penuh yang baru. Kegagalan basis data, pembaruan yang hilang, atau konfirmasi yang kedaluwarsa
menjadikan pengendali sebagai follower. Permintaan yang tertunda tidak dapat menghidupkannya kembali
setelah shutdown atau pengunduran diri yang diminta oleh operator.

### Daftarkan pengendali atau worker {#enroll-a-controller-or-worker}

Terapkan migrasi Omnitron `016_cluster_lease` ke basis data otoritas bersama.
Konfigurasikan lingkungan layanan daemon dengan `OMNITRON_CLUSTER_DATABASE_URL`.
Berikan pengendali hak `SELECT`, `INSERT`, dan `UPDATE` pada `titan_database_leases`.
Worker hanya memerlukan `SELECT`. Koneksi jarak jauh memerlukan `sslmode=verify-full`.
Gunakan kebijakan failover basis data yang mempertahankan penulisan lease yang telah diakui.

Atur bidang berikut di `$OMNITRON_HOME/config.json` pribadi instans.
Gunakan ID klaster yang sama di seluruh peserta dan ID penerima yang unik serta stabil per
instalasi. Sematkan `nodeId` yang cocok untuk setiap target dalam topologi stack-nya. Alamat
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

Dua bidang pengaturan waktu bersifat opsional. Setiap lease harus mencakup setidaknya tiga interval
detak jantung (heartbeat). Pengendali juga memerlukan identitas armada lokal untuk pemilihan. Pendaftaran
persisten worker menolak konfigurasi yang hilang atau identitas yang berbeda saat restart.
Armada pengendali tunggal biasa dapat menggunakan mode nonaktif bawaan.

## Layanan RPC `OmnitronCluster` {#omnitroncluster-rpc-service}

| Metode | Autentikasi | Efek |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin atau layanan control-plane | Koordinasi, alasan otoritas, epoch, leader yang diamati, dan kesegaran lease |
| `stepDown()` | administrator | Turunkan jabatan secara lokal, lepaskan epoch ini, dan tunggu satu interval lease sebelum bersaing kembali |
| `isLeader()` | viewer/operator/admin atau layanan control-plane | Apakah pengendali ini saat ini memiliki pemberian lease segar yang terkonfirmasi |

```bash
omnitron cluster status
omnitron cluster step-down
```

Status mencakup `coordination: 'postgres-lease'`, `authority`, `reason`,
`leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'`, dan
operasi penerima yang didukung oleh backend ini di `fencedOperations`.
Gunakan `omnitron --json cluster status` dalam otomatisasi. `participant` membedakan antara
pengendali, worker terdaftar, dan daemon mandiri. Worker melaporkan identitas
terdaftarnya. Peer lama tanpa layanan diagnostik menghasilkan partisipasi yang tidak diketahui
dan status keluar CLI bukan nol. Pemeriksaan awal pemulihan memeriksa kapabilitas owner proses
dan bukti yang dipertahankan secara terpisah.
`term` adalah string epoch desimal, atau `null` ketika tidak ada otoritas yang diamati.
Observasi yang kedaluwarsa tidak memiliki `leaderId`. Bidang `votedFor` sebelumnya telah dihapus.
CLI melaporkan otoritas dan alasan yang sama seperti yang dikembalikan ke diagnostik node Console.

Jika pelepasan lease tidak dapat dikonfirmasi, step-down melaporkan kegagalan; pengendali
lokal tetap diturunkan jabatannya dan lease basis data kedaluwarsa secara normal. Ini tidak pernah
mengklaim bahwa pengendali lain sudah mengambil alih. Shutdown proses juga
membatalkan hasil akuisisi/pembaruan yang tertunda sebelum melepaskan otoritas.

### Batas pembaruan {#upgrade-boundary}

Siapkan perluasan skema aditif dan simpan artefak rollback yang terverifikasi
sebelum mengganti backend. Proses master/slave yang ada tidak memerlukan koordinasi
klaster yang diaktifkan. Jangan mencampur pengendali pemilihan peer lama dan pengendali
lease dalam control plane yang aktif: nonaktifkan pemilihan lama di semua
pesertanya sebelum mengizinkan mode koordinasi baru. Perubahan ini saja
tidak memindahkan beban kerja yang sedang berjalan maupun membuktikan failover berstatus (stateful) aman.

## Sinkronisasi konfigurasi — `ConfigSyncService` {#config-sync--configsyncservice}

Daemon membuat pelacak hash konfigurasi ketika startup klaster berhasil pada pengendali.
Pelacak ini menyediakan helper perbandingan dan sinkronisasi. Distribusi otomatis
berkas ekosistem antar pengendali tidak dihubungkan ke dalam startup daemon. Sediakan
deklarasi yang telah ditinjau di setiap pengendali secara independen.

## Layanan RPC `OmnitronFleet` — inventaris node {#omnitronfleet-rpc-service--node-inventory}

Berbeda dari klaster. Armada adalah sekumpulan node terdaftar apa pun;
node-node tersebut tidak memerlukan pemilihan leader.

| Metode | Autentikasi | Efek |
| ------ | ----------- | ---- |
| `listNodes()` | viewer | Semua node armada yang terdaftar |
| `getNode({nodeId})` | viewer | Satu node berdasarkan id |
| `getSummary()` | viewer | Kesehatan agregat, jumlah |
| `registerNode(registration)` | operator | Tambahkan node ke armada |
| `removeNode({nodeId})` | operator | Hapus |
| `setRole({nodeId, role})` | operator | Promosikan / turunkan peran |
| `drainNode({nodeId})` | operator | Pasang penahanan penempatan endpoint (`{ success, drainRevision }`); proses yang berjalan tetap aktif |
| `resumeNode({nodeId, drainRevision})` | operator | Hapus penahanan penempatan ketika detak jantung node masih segar (`<= 30s`) dan `drainRevision` cocok |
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

`FleetSummary` juga melaporkan `drainingNodes` bersama jumlah online/offline. Pengosongan (draining) memasang penahanan admisi pada endpoint persis tersebut (`host` tanpa peka huruf besar/kecil + `port`) sehingga penempatan baru melewatinya sementara beban kerja yang sedang berjalan tetap online hingga dimigrasikan atau dihentikan secara eksplisit.

### Keaktifan armada {#fleet-liveness}

Penjadwal master memperbarui baris terdaftarnya sendiri pada interval pemeriksaan kesehatan yang dikonfigurasi. Kesehatan dan konektivitas jarak jauh berasal dari pemeriksaan terhadap node terdaftar dan observasi mesh terautentikasi. Pemanggil tidak dapat memperbarui keaktifan node sembarang hanya dengan memberikan ID-nya.

Ambang deteksi offline armada ditentukan oleh
`DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs`
(bawaan `90_000 ms`).

## `OmnitronNodes` — manajemen node lanjutan {#omnitronnodes--extended-node-management}

Layanan armada menyimpan registri langsung; `OmnitronNodes` menyimpan
**inventaris terdaftar** (node yang dideklarasikan, kredensial SSH,
riwayat kesehatan). Keduanya tumpang tindih tetapi melayani tujuan yang berbeda.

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

| Parameter | Bawaan (metode RPC) |
| --------- | ------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (5 menit per bucket) |

Setiap bucket melaporkan uptime ping / omnitron sebagai persentase
`0.0–1.0`. (Worker pemantau kesehatan daemon menyimpan jendela
retensi yang lebih panjang — `retentionDays: 90`, `uptimeIntervalMs:
86_400_000` — tetapi nilai tersebut mengatur penyimpanan pemeriksaan, bukan jendela
bawaan metode ini.)

## Sinkronisasi status — layanan `OmnitronSync` {#state-sync--omnitronsync-service}

Mekanisme replikasi master-slave. Slave mengumpulkan metrik, log, trace, dan event peringatan secara lokal. Master menarik batch melalui koneksi Netron yang terautentikasi setiap 15 detik, meng-ingest-nya, lalu mengonfirmasi ID yang diterima, duplikat, atau dibuang secara eksplisit. Entri yang gagal tetap berstatus tertunda.

| Metode | Efek |
| ------ | ------ |
| `drainBuffer({limit?})` | Sisi slave: tarik data yang tertunda tanpa menunggu sinkronisasi berkala |
| `ackDrained({ids, receipt?})` | Melepaskan ID secara atomik dan mencatat hasil committed, discarded, atau unverified |
| `getSyncStatus()` | Ukuran byte/usia antrean terukur, riwayat tanda terima tahan lama, progres berurutan, dan kehilangan yang tercatat |

Untuk riwayat yang dipertahankan, gunakan `readUnverifiedMetrics` dan `acknowledgeReconciliation`
melalui [rekonsiliasi pengontrol](#reconcile-historical-metric-receipts).
Metode khusus mesin `issueAlertDrill` dan `inspectAlertDrill` menyediakan sisi
worker untuk [latihan pengiriman peringatan](./observability.md#alert-drill).

### Kredensial koneksi {#connection-credentials}

Untuk node yang terdaftar, pengontrol selalu membuka tunnel SSH Xec ke daemon dan hanya mengirimkan bearer token-nya ke listener loopback numerik. Port TCP publik yang dapat dijangkau saja hanya mengizinkan probe keaktifan. Mesh dialer bawaan menerbitkan kredensial `service_role` berdurasi lima menit untuk setiap node. Dialer ini memperbarui kredensial tersebut pada peer Netron yang sama 30 detik sebelum kedaluwarsa, dengan menggabungkan pemanggilan bersamaan dan pembacaan heartbeat. Tunnel SSH dan operasi yang sedang berjalan tetap dipertahankan. Node memeriksa identitas bertanda tangan dan masa berlakunya secara independen pada setiap pemanggilan.

Pembaruan kredensial memiliki batas waktu sepuluh detik. Kegagalan akan mencegah pengiriman operasi yang menunggu dan menyambung ulang dengan kredensial baru; kegagalan ini tidak mengulang mutasi aplikasi. Tanda tangan yang ditolak akan menghapus cache secret penandatanganan node, sedangkan timeout transport tidak menganggap secret tersebut salah. Status mesh mengekspos `credentialExpiresAt`, `credentialRefreshedAt`, dan `lastCredentialError`, tanpa menyertakan materi kredensial. CLI dan Console membedakan identitas yang kedaluwarsa dari koneksi terautentikasi yang sehat.

Perbarui master sebelum node saat memperkenalkan masa berlaku token per pemanggilan: master versi lama tidak dapat memperbarui identitas peer yang sudah diterima. Dialer kustom dapat menyediakan `refreshCredential` dan `expiresAt`; kredensial yang tidak dapat diperbarui memerlukan koneksi baru setelah kedaluwarsa. Koneksi polos tanpa autentikasi dapat melakukan probe keaktifan tetapi tidak dapat melakukan replikasi.

Autentikasi mesh mengharuskan daemon jarak jauh mengonfirmasi prinsipal `service_role` dengan masa berlaku terbatas. Ping membuktikan keterjangkauan. Membaca versi rilis untuk admisi, melakukan polling outbox, dan mengeluarkan perintah semuanya memerlukan peer yang terautentikasi. Beberapa ID node terdaftar yang mengarah ke alamat daemon yang sama membuat alamat tersebut tidak tersedia untuk dikontrol hingga pendaftarannya tidak ambigu.

Deployment stack menggunakan host daemon terdaftar, port, dan ID node opsional yang sama dengan mesh. Kegagalan registri atau trust-store menghentikan deployment sebelum pengiriman SSH.

Untuk bootstrap SSH, bandingkan sidik jari host yang teramati dengan salinan tepercaya secara independen sebelum menyetujuinya. Otomasi menggunakan pin terdaftar untuk host, port SSH, dan pengguna yang persis sama. Tanpa pin, Xec memerlukan entri yang cocok dan sudah ada di `known_hosts` milik akun pengontrol. Mesin baru memerlukan keputusan kepercayaan eksplisit sebelum dapat menerima kredensial. [Periksa dan setujui kunci host.](./terminal.md#verify-the-host-before-connecting)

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
- Slave menampung kategori data yang diaktifkan dalam SQLite WAL lokal dengan `synchronous=FULL`. Anggaran byte yang dikonfigurasi dapat mengeluarkan entri terlama yang belum terkirim; kehilangan ini dicatat.
- Penarikan oleh master dilanjutkan setelah penyambungan ulang yang terautentikasi; entri yang gagal tetap ditampung dalam buffer.
- Percobaan ulang koneksi menggunakan exponential backoff; proses aplikasi tetap berjalan secara independen.
- Batch idempoten — aman untuk dicoba ulang.
- Resolusi konflik: timestamp master menang untuk konfigurasi; data slave
  bersifat append-only.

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

Jika master sedang offline, aplikasi slave tetap berjalan secara independen. Replikasi
menyimpan data hingga batas anggaran buffer yang dikonfigurasi. Ketika master kembali online,
data yang tertunda dikuras pada sapuan berikutnya; status juga mempertahankan bukti atas setiap kehilangan.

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

Kanal RPC yang terhubung membuktikan keterjangkauan, bukan replikasi. Status yang baru
diperlukan sebelum master melaporkan progres. Antrean yang kosong berarti telah terkuras;
tanda terima terbaru dengan antrean yang masih muda berarti terus mengikuti. Data tertunda yang sudah lama berarti sedang mengejar ketertinggalan,
dan antrean tanpa tanda terima terbaru berarti tertinggal. Durasi diukur
pada node sumber sehingga selisih jam host tidak memunculkan jeda palsu.

Node baru melaporkan byte payload UTF-8 secara persis. `bufferSize` mencakup payload yang tertunda;
`retainedBufferSize` juga mencakup entri yang telah dilepaskan yang menunggu masa retensi. Keduanya
bukan merupakan ukuran sistem berkas dari SQLite, indeksnya, atau WAL. Singleton yang dipelihara oleh
trigger transaksional ditambah pencarian terindeks menyediakan status tanpa memindai
seluruh antrean pada setiap polling. Skema lama menggunakan fallback terukur.

Objek `evidence` opsional tetap bertahan melewati penggantian daemon dan retensi normal:

| Kolom | Arti |
| ----- | ------- |
| `epoch`, `since`, `firstTrackedId` | Cakupan riwayat yang tercatat; tidak ada jaminan yang disimpulkan untuk data sebelumnya |
| `producedThrough` | Urutan lokal tertinggi yang dihasilkan dalam buffer ini |
| `releasedThrough` | Urutan berurutan yang tidak lagi tertunda; dapat mencakup pembuangan atau pengusiran |
| `committedThrough` | Tanda terima payload tahan lama yang berurutan mulai dari `firstTrackedId`; berhenti pada entri yang tertunda, belum terverifikasi, atau hilang |
| `committedRows` | Entri yang dikonfirmasi oleh commit basis data awal atau rekonsiliasi terikat payload berikutnya |
| `discardedRows` | Entri yang ditolak secara permanen dan dilepaskan setelah penolakan dicatat |
| `unverifiedRows` | Entri yang dilepaskan tanpa bukti payload yang tahan lama |
| `evictedRows` | Entri yang belum terkirim yang dihapus oleh batas buffer lokal |
| `lastCommittedAt`, `lastLossAt` | Timestamp yang dipersistensikan untuk commit yang terkonfirmasi dan kehilangan yang diketahui |
| `reconciliation` | `verifiedRows`, `restoredRows`, `lastReconciledAt` berikutnya, serta cakupan bukti (`master` atau `source`) |

Hitungan `unverifiedRows` sebesar nol mencakup epoch yang tercatat ini mulai dari `firstTrackedId`.
Baris buffer yang lebih lama dapat memiliki `syncOutcome = NULL` karena penerimanya mendahului
pencatatan tanda terima. Ketiadaan tersebut tidak membuktikan persistensi maupun kehilangan;
baris tersebut berada di luar batas rekonsiliasi ini dan tidak disertifikasi secara diam-diam.

Kolom urutan ini bertipe string, untuk mempertahankan presisi bilangan bulat. Batas
sebelum entri pertama yang dilacak berarti belum ada tanda terima berurutan yang terbukti.
Penghitung berlaku untuk epoch pelacakan yang dinyatakan. Kehilangan tetap terlihat meskipun
antrean menjadi kosong; restart atau siklus retensi tidak boleh menghapusnya.

Master mempersistensikan hasil setiap tanda terima dalam transaksi yang sama dengan datanya.
Balasan yang hilang dan batch yang diulang tetap mempertahankan hasil tersebut: pembuangan sebelumnya tidak pernah
menjadi duplikat yang di-commit. Jika pencatatan pembuangan gagal, sumber tetap menyimpan
entri tersebut sebagai tertunda. Dimulai dari migrasi `015_persistent_metrics`, metrik
ditulis melalui adaptor PostgreSQL Titan dalam transaksi yang sama. Oleh karena itu, tanda terima
yang berhasil membuktikan bahwa payload maupun entri buku besarnya sama-sama telah di-commit.
Timestamp pengukuran asli dan node sumber yang terautentikasi tetap dipertahankan.

Pada daemon slave yang telah diperbarui, adaptor SQLite Titan menulis riwayat grafik dan
outbox replikasi dalam satu transaksi. Penulisan outbox yang gagal akan membatalkan keduanya;
percobaan ulang dengan ID sampel yang sama tidak akan mengantrekan duplikat. Ini menggantikan
watermark polling yang dapat melewatkan sampel yang tertunda. Retensi grafik tidak pernah menghapus
entri outbox yang belum terkirim.

`unverifiedRows` historis tidak otomatis dipromosikan oleh pembaruan versi. Tujuan dalam memori
versi lama mungkin telah menerima nilai tanpa mempersistensikan sampel
aslinya. Node lama dapat langsung menerima tanda terima tahan lama yang baru, tetapi memerlukan
pembaruan backend-nya sendiri untuk mendapatkan outbox lokal atomik. Batas buffer dan penghitung kehilangan yang diketahui
tetap berlaku; lihat [diagnostik persistensi metrik](./observability.md#metric-persistence-and-confirmation).

### Rekonsiliasi tanda terima metrik historis {#reconcile-historical-metric-receipts}

Gunakan `omnitron --json node reconcile <node>` untuk memeriksa entri metrik yang dipertahankan
dan telah dilepaskan. Tambahkan `--restore` bila perbaikan riwayat yang teridentifikasi memang dimaksudkan.
Halaman dibatasi oleh jumlah entri dan byte, menetapkan epoch/batas sumber, dan mengembalikan
kursor keyset. Pengumpulan dan replikasi normal tetap berjalan secara independen.

Sebuah sampel hanya cocok apabila nama metrik, aplikasi, node sumber, label,
timestamp asli, dan nilainya cocok. Grafik yang di-resample bukanlah sampel sumber yang persis sama.
Menggunakan kembali suatu identitas dengan konten yang berbeda akan menggagalkan transaksi. Riwayat yang hilang
dipulihkan menggunakan identitas sampel stabil yang sama dan adaptor PostgreSQL Titan seperti
ingestion normal. Memulihkan titik lama tidak menggantikan nilai gauge terbaru.

Jurnal `sync_reconciliations` milik master mencatat bukti `present` atau `restored` baru,
hash payload, identitas sampel, epoch sumber, hasil buku besar asli,
ID tanda terima, dan waktu verifikasi. Sampel yang dipulihkan, bukti, dan penghitung ringkasan
di-commit bersama-sama. Klaim `sync_ingested` asli tetap dipertahankan: perbaikan hari ini
tidak membuktikan bahwa penerima lama men-commit data pada pengiriman aslinya.

Di sisi sumber, bukti harus cocok dengan payload imutabel dan epoch yang masih dipertahankan.
Jurnalnya, pengurangan `unverifiedRows`, dan penambahan `committedRows`
di-commit dalam satu transaksi SQLite WAL/FULL. Konfirmasi tersebut mereservasi
penulis SQLite sebelum membaca snapshot sumber, sehingga ingestion langsung yang berjalan bersamaan
tidak dapat membatalkan peningkatan baca-ke-tulis yang tertunda. `syncOutcome` dan `syncedAt` asli
tidak berubah. Halaman yang diulang dan respons yang hilang tidak dapat menghitung atau memulihkan suatu entri
dua kali. Coba ulang kursor yang sama setelah kegagalan; tidak diperlukan reset antrean atau pemulihan basis data.
Kategori lain, payload yang dipangkas, entri yang ditolak, konten yang berkonflik,
dan epoch lain tidak dapat disertifikasi melalui jalur pemulihan metrik ini.

Jurnal opsional memiliki riwayat `sync_reconciliation_migrations` ber-checksum sendiri,
menggunakan runner migrasi publik Omnitron melalui Titan/Kysera. Jurnal ini menambahkan
dua tabel dan membiarkan registri inti tidak berubah. Worker yang telah ditinjau dan dibangun dengan
kode yang sama dapat merekonsiliasi node yang lebih lama secara berdampingan dengan daemon yang sedang berjalan, tanpa
mengubah kepemilikan aplikasi atau unit layanan. Sematkan dan verifikasi worker tersebut, gunakan
dependensi native yang sudah ada pada node, dan uji pembukaan kembali basis datanya dengan
runtime lama terlebih dahulu. CLI normal menggunakan RPC dan tidak pernah menginstal worker secara implisit.

Pemulihan mematuhi `monitoring.metrics.historyMaxAge`; data yang sudah di-commit dan hilang
setelah masa retensi tidak dihidupkan kembali secara diam-diam. Sebuah bukti mencatat commit di masa lalu, bukan
retensi payload tanpa batas waktu atau ketersediaan replika/cadangan. Jurnal bukti menyimpan
hash dan identitas secara independen dari retensi grafik dan antrean, tanpa payload
lengkap. Selama masih ada celah historis yang belum terselesaikan atau kehilangan yang tercatat,
batas berurutan bersikap konservatif dan dapat tetap berada di batas sebelumnya. Batas tersebut
hanya maju melampaui ketidakpastian itu apabila seluruh celah telah diselesaikan dan tidak ada kehilangan yang diketahui
yang tersisa. CLI dan Console membedakan jumlah yang terverifikasi/dipulihkan dari riwayat yang belum terselesaikan;
jurnal bukti yang tidak dapat dibaca tetap menjadi kesalahan diagnostik yang eksplisit.

### Riwayat sebelum tanda terima pengiriman {#history-before-delivery-receipts}

Data sebelum `firstTrackedId` tidak memiliki bukti pengiriman tahan lama asli. Perintah `node reconcile` biasa secara sengaja tetap berada di dalam batas yang terlacak. Audit riwayat tersimpan yang terpisah dapat menentukan apa yang ada saat ini tanpa menulis ulang klaim asli atau memundurkan batas tersebut.

Gunakan urutan berikut saat memulihkan riwayat lama:

1. Pertahankan snapshot SQLite yang konsisten pada node asalnya sebelum retensi antrean menghapus lebih banyak bukti. Inventarisasi snapshot yang lebih lama dan cadangan PostgreSQL; kecualikan basis data validasi dan rekaman smoke-test sintetis.
2. Verifikasi identitas sumber yang tumpang-tindih terhadap konten lengkapnya. Gabungkan snapshot berulang berdasarkan urutan buffer asli atau UUID log. Catat hash berkas sumber, batas waktu persis, jumlah baris, serta rentang urutan yang hilang.
3. Periksa halaman terbatas terhadap tujuan. Metrik harus cocok dengan nama, nilai, stempel waktu, dan label ternormalisasi aslinya. Gauge yang di-resample bukanlah pengukuran asli. Log SQLite lama menyimpan milidetik alih-alih urutan mikrodetik yang dikirimkan: bandingkan pada presisi yang tersimpan, termasuk seluruh bidang terstruktur dan jumlah rekaman yang sama.
4. Pulihkan hanya rekaman yang hilang dan memenuhi syarat. `reconcileHistoryPage` menggunakan adaptor transaksi PostgreSQL milik Titan; payload, bukti halaman, dan penghitung progres di-commit bersama pengaturan PostgreSQL yang tahan lama. Jaga agar transport terautentikasi, runtime native, dan anggaran memori/halaman tetap eksplisit di dalam worker pemeliharaan yang ditinjau. Daemon tidak pernah menginstal atau mengeksekusinya secara implisit.
5. Ulangi perbandingan konten read-only setelah pemulihan. Pertahankan snapshot dan laporan audit, termasuk rentang yang belum terselesaikan atau keterbatasan presisi.

Berkas mentah dapat menyediakan event tambahan yang tidak ada dalam snapshot basis data. Pertahankan berkas asli di host masing-masing, termasuk rentang byte tetap untuk berkas aktif. Impor hanya rekaman dengan stempel waktu absolut yang dapat dipercaya dan identitas event yang tidak ambigu. Periksa konten terstruktur lengkap serta waktu dan pesan event yang sudah ada sebelum menyisipkan: ketidakcocokan metadata adalah kasus belum terselesaikan yang eksplisit, bukan izin untuk menambahkan duplikat atau menimpa baris lama. Simpan baris tanpa tanggal dan rekaman multibaris yang tidak lengkap dalam arsip; jumlah baris fisik bukanlah jumlah event yang hilang.

Tabrakan waktu/pesan hanya dapat diselesaikan dengan bukti identitas tambahan. Misalnya, dua rekaman siklus hidup yang berdekatan dapat menyebutkan nilai `workerId` yang berbeda pada milidetik yang sama. Bandingkan baris asli, hash-nya, dan semua bidang yang tersimpan sebelum memperlakukannya sebagai dua event. Nilai metadata yang berbeda saja tidak membuktikan apakah event tersebut hilang atau merupakan event yang sama yang ditransformasikan.

Catat pemulihan yang telah ditinjau sebagai `HistoryManifest` baru dengan `resolvesGap`: `sourceId`, `gapIndex`, `gapDigest` (dari `historyGapDigest`), `evidenceDigest`, dan `explanation` yang ringkas. Referensi tersebut harus cocok dengan sumber yang sudah terverifikasi pada node dan kategori yang sama, dengan jumlah celah positif yang diketahui dan sama dengan jumlah yang diharapkan dari sumber baru. Manifes asli dan bukti halaman tetap tidak berubah. Jumlah yang tidak diketahui, sidik jari yang berubah, pemulihan yang saling bersaing, dan rekaman kedaluwarsa tidak dapat menutup celah. Hanya transaksi akhir dengan setiap baris yang diharapkan dan rantai hash yang benar yang membuka bukti pemulihan terpisah tersebut. Ini adalah operasi pemeliharaan yang ditinjau, bukan RPC baru yang menerima flag resolusi sembarang.

`sync_history_sources` menyimpan manifes yang tidak dapat diubah dan progres; `sync_history_pages` menyimpan hash halaman berurutan dan hasil commit. Riwayat migrasi ber-checksum terpisahnya menggunakan runner Omnitron/Titan/Kysera. Halaman-halaman membentuk rantai hash yang digest akhir dan jumlah total barisnya harus cocok dengan manifes sumber. Respons yang hilang dapat memutar ulang halaman yang sama; data yang berubah, rantai yang terputus, atau identitas yang berkonflik akan menggagalkan transaksi. Impor parsial tetap bersifat parsial secara eksplisit. Ingesti normal, gauge langsung, penghitung sumber, dan kepemilikan aplikasi tidak terpengaruh.

Periksa cakupan dengan `omnitron node check <node>` atau buka **History before receipts · coverage and gaps** pada diagnostik node di Console. Keduanya membaca DTO `history` yang sama: batas waktu sumber, baris yang diperiksa/diharapkan, jumlah yang ada/dipulihkan, waktu verifikasi, presisi stempel waktu yang disimpan, dan celah eksplisit. Celah yang dipulihkan menampilkan penjelasannya, waktu verifikasi, dan ID sumber terpisah di bawah `resolved`; celah yang belum terselesaikan tetap terlihat. Rentang sumber yang terverifikasi tidak mensertifikasi riwayat yang lebih awal. Jumlah baris hilang yang tidak diketahui tetap tidak diketahui; antrean yang kosong tidak dapat mengubahnya menjadi nol.

Patuhi kebijakan retensi yang dikonfigurasi selama perbaikan. Pemulihan metrik menolak titik di luar horizon riwayatnya. Log yang hilang di luar horizon log yang dipilih dihitung sebagai `expiredRows` dan tetap berada di arsip sumber yang dipertahankan; log tersebut tidak disisipkan kembali hanya untuk dipangkas lagi. Bukti commit mendeskripsikan audit pada waktu tertentu, bukan retensi permanen untuk setiap payload. Cadangan basis data dapat membuktikan UUID log yang ada dan konten lengkapnya secara independen tanpa membuat salinan kedua di tabel langsung.

### Bundel node native yang dapat direproduksi {#reproducible-native-node-bundles}

Siapkan pembaruan daemon native di samping versi yang sedang berjalan. Bundel yang menyertakan `package-lock.json` diinstal dengan `npm ci --omit=dev`; penginstal menolak setiap perubahan pada lock tersebut sebelum memublikasikan direktori kandidat. Bundel lama tanpa lock mempertahankan jalur instalasinya, tetapi versi dependensi transitifnya tidak dibekukan. Sertakan dan validasi lock saat menyiapkan peluncuran fleet yang dapat diulang.

Instalasi dan aktivasi terpisah. Instalasi memverifikasi hash arsip, menginstal ke direktori sejajar yang baru, mengeksekusi CLI-nya, dan mencatat pohon dependensi yang dihasilkan. Penggunaan ulang versi tersebut memverifikasi tanda terima instalasi lengkapnya. Proses ini tidak memperbaiki rilis yang sedang berjalan di tempat. Dependensi native harus dibangun dan diuji terhadap OS, arsitektur, dan runtime Node target; runtime beku macOS bukanlah bundel Linux.

Daemon yang masih memiliki proses aplikasi memerlukan mulai ulang terkendali untuk pembaruan node penuh. Tangkap terlebih dahulu inventaris aplikasi yang sedang berjalan dan yang berhenti secara persis, kebijakan boot proyek, versi framework saat ini, unit layanan, state privat, dan antrean replikasi. Setiap aplikasi harus mendeklarasikan apakah dependensinya independen atau menyediakan kontrak pengikatan framework yang dapat dibalik. Verifikasi pengikatan kandidat maupun pemulihan pengikatan sebelumnya pada salinan terisolasi sebelum pemeliharaan. Pertahankan rilis aplikasi, kredensial, dan data selama rollback; jangan pernah memulihkan basis data replikasi lama di atas entri yang dikumpulkan setelah pencadangan.

Sebelum aktivasi, Omnitron membaca deklarasi bootstrap di disk milik aplikasi yang sebelumnya daring menggunakan pembaca terisolasi milik kandidat, executable Node yang melayani, argumen preload, direktori kerja, dan environment privat. Pembacaan yang gagal akan menolak transisi sebelum proses apa pun dihentikan atau dependensi diikat ulang; CLI dan Console menerima kegagalan peningkatan yang sama. Environment tetap berada di node dan tidak ditulis ke dalam inventaris atau tanda terima pemulihan. Jalur bootstrap yang identik diperiksa sekali, aplikasi luring tidak diimpor, dan aplikasi klasik tetap tercakup oleh kontrak pengikatan dan kesehatannya. Pembacaan memiliki batas waktu total dua menit. Hal ini memvalidasi loader terhadap pengikatan aplikasi saat ini; ini tidak menggantikan pengujian pengikatan kandidat pada salinan terisolasi.

Pembacaan deklarasi tidak mengimpor setiap modul worker. Sebelum beralih ke runtime aplikasi terisolasi atau tersemat, verifikasi grafik dependensi npm fisik lengkapnya serta hash paket dan addon native. Dependensi yang dideklarasikan sebagai `process`, `buffer`, atau `events` adalah paket npm meskipun Node memiliki modul bawaan dengan nama yang sama; manifes yang menggantikan modul bawaan dapat lolos pemeriksaan hash namun gagal pada impor seperti `process/`. Simpan verifikator dan snapshot dependensi setiap pendaftaran bersama artifaknya, dan tolak snapshot yang tidak lengkap sebelum menghentikan aplikasi.

Perbarui satu node dalam satu waktu. Verifikasi kesehatan setiap aplikasi yang sebelumnya berjalan, autentikasi RPC, dan progres replikasi sebelum berpindah ke node berikutnya. Daemon yang berjalan saja tidak memenuhi pemeriksaan ini. [Alur kerja serah terima backend](./backend-handoff.md) hanya tersedia setelah transisi pemilik residen yang disiapkan secara terpisah; peningkatan bundel normal tidak mengubah kepemilikan proses atau akun sistem secara diam-diam.

### Peningkatan bergulir dan penggantian basis data {#rolling-upgrades-and-database-replacement}

Tingkatkan master dan node secara independen. Master baru melampirkan tanda terima berversi dengan `committedIds` dan `discardedIds`; node lama mengabaikan bidang tambahan tersebut. Node baru tetap menerima pengakuan lama, mencatatnya sebagai tidak terverifikasi. Worker yang hanya melakukan push ke penerima kustom perlu mendukung pull terautentikasi sebelum meningkatkan kontrolernya. Periksa status mesh terbaru dan tanda terima baru sebelum melanjutkan peluncuran.

ID tertunda yang ada tetap tidak berubah selama migrasi SQLite. Entri yang baru ditambahkan menggunakan epoch buffer acak persisten dan urutan pada wire. Oleh karena itu, basis data lokal baru tidak dapat bertabrakan dengan ID basis data sebelumnya di buku besar master. Tanda terima dari epoch lain ditolak. Memulihkan snapshot basis data tidak sama dengan membuat basis data baru: pulihkan seluruh statenya secara bersamaan dan koordinasikan pemutaran ulang dengan master. Jangan menyalin tabel atau mengatur ulang urutan secara manual.

Bukti SQLite menggunakan runner migrasi publik Omnitron, yang didukung oleh Titan dan Kysera. Perubahan skema dan riwayat migrasi di-commit secara bersamaan. Migrasi bersifat aditif dan tidak memiliki rollback otomatis yang destruktif. Master yang lebih lama dapat mengakui batch node baru, tetapi tanda terimanya tetap tidak terverifikasi. Setelah node mulai memancarkan ID berkualifikasi epoch, menurunkan versi binernya memerlukan rencana kompatibilitas eksplisit: produser yang lebih lama akan kembali ke ID numerik dan dapat mengirim ulang entri yang tertunda di bawah kunci buku besar yang berbeda. Pemeriksaan kompatibilitas backend mencakup registri migrasi master maupun node lokal. Migrasi master `014_replication_receipts` menandai hasil historis sebagai tidak terverifikasi karena pembuangan sebelumnya tidak dapat disimpulkan secara andal. Buku besar deduplikasi memiliki jendela retensi; buku besar tersebut bukanlah arsip exactly-once tanpa batas.

## Mengirimkan pembaruan sistem Linux {#linux-system-delivery}

Host Linux yang terdaftar dapat menerima operator yang terkualifikasi dan rencana host sementara layanannya saat ini tetap berjalan. Perlakukan pengiriman dan aktivasi sebagai persetujuan yang terpisah. Gunakan akun administrator serta simpan ID kotak masuk, digest manifes, dan tinjauan asli untuk setiap host.

| Tahap | Perintah | Bukti yang harus disimpan |
| --- | --- | --- |
| Identifikasi host | `omnitron fleet rollout delivery-recipient <node>` | Pendaftaran administratif yang disematkan. Perintah ini membaca catatan controller tanpa menghubungi node. |
| Terima arsip receiver | `omnitron fleet rollout import-receiver-catalog <directory>` | Tinjauan katalog lokal atas arsip asli dan bukti kualifikasi independen. |
| Ikat receiver | `omnitron fleet rollout import-receiver <binding>` | ID kotak masuk lokal dan manifes untuk penerima yang dipilih. |
| Pasang receiver | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` mengembalikan sebuah digest. `install` dan `inspect` memerlukan digest tersebut dan manifes asli. Anggaran volume pra-transfer dan pasca-ekstraksi mencadangkan `runtimeReserveBytes` (1/64 kapasitas, 1–8 GiB) ditambah arsip, pemverifikasi, sumber, salinan, dan pembulatan pada `/root` serta `/root/.omnitron-maintenance/runtime/releases` (ketika pembacaan volume yang lengkap tersedia, penolakan defisit melampirkan kekurangan byte persis per peran). Penolakan cadangan pra-salin yang terkonfirmasi mencatat `runtime-copy-refused` (`copy-refused.json`, audit `refused-before-copy`); slot kosong dengan hasil yang tidak diketahui mencatat `passive-receiver-vacancy` (`replayAuthorized: false`). Gunakan `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> ...` dengan inspektor terpasang yang independen untuk menyelesaikan passive receiver yang belum terselesaikan tanpa memutar ulang pemasangan asli. Menonaktifkan unggahan passive receiver mencatat tanda terima `upload-retired.json` yang tahan lama sehingga penyiapan katalog berikutnya hanya menjalankan `verify-tree` pada slot yang dinonaktifkan sebelum beralih kembali ke transfer katalog biasa. Pemasangan membiarkan pemilihan runtime tidak berubah. |
| Impor operator atau rencana | `omnitron fleet rollout delivery-import <binding>` | Kotak masuk lokal dan manifes terpisah untuk setiap pengiriman. |
| Kirimkan input | `omnitron fleet rollout delivery <operation> <inboxId>` | Simpan digest penerima dari `review`. Gunakan untuk `operator` atau `plan` serta untuk `inbox-status` atau `inspect` di kemudian hari. Penyiapan katalog kernel (`stageCatalogRuntime`) menggunakan kembali `runtime.tgz` yang dipertahankan milik passive receiver terverifikasi melalui stdin tanpa mengunggah ulang byte yang identik. |
| Tinjau peralihan | `omnitron fleet rollout system-transition prepare <inboxId>` | Gunakan kotak masuk **rencana**, manifesnya, tinjauan penerima, dan revisi pemilihan native. Periksa stack yang dikembalikan serta jumlah aplikasi dan kontainer sebelum menyetujui. |
| Amati, segel, atau validasi ulang peralihan langsung | `omnitron fleet rollout system-preview <inboxId>` / `system-transition observe-prepare\|observe\|observe-external\|status` / `system-seal <review\|seal\|observe> <inboxId>` / `system-revalidate <review\|apply\|observe> <inboxId>` | `system-preview` memvalidasi pratinjau runtime yang dipertahankan dan boot rollback tersimpan (`coldStackAdmissionProtocol: 1`, `runtimeRestartProtocol: 1`); `observe-prepare` memunculkan satu diagnostik `refusal-<hostReview>-<uuid>.json` terbatas saat gagal tanpa mengulang prepare; `observe-external --review <sha256>` merekonsiliasi pemasangan langsung yang diselesaikan secara independen pada rencana schema-5 yang belum dicoba menggunakan digest tanda terima `runtime update status --journal` yang diterima host; `system-seal` (atau `xec update seal-deploy`) menyegel persiapan langsung yang belum terkonfirmasi melalui operator terverifikasi independen tanpa memulai penggantian; `system-revalidate` (atau `xec update revalidate-deploy`) memperbarui pemilihan peluncuran stack yang dipertahankan dan tersegel satu kali melalui operator pembaruan independen dengan entri percobaan/pengakuan/verifikasi yang tahan lama (`node.system-transition.revalidate.<op>`). |
| Pasangan user-manager Linux | `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Pendaftaran hanya-baca (`user-enrollment`, `schema: 1`, `activationAuthorized: false`), penempatan arsip operator user-manager terkualifikasi (`xec host-operator --user-pair`), pengamatan dan pengiriman rencana `userDeploymentPolicy` schema-1, serta eksekusi atau pengamatan perintah resident user-pair yang disetujui (`xec update deploy <policy>` dengan `kind: 'user'`). |

Ini adalah nama perintah. Gunakan `--help` pada CLI yang disematkan untuk melihat input yang diperlukan. Hanya `apply` dari transisi yang dapat meminta peralihan yang telah ditinjau. Baik `apply` maupun `recover` memerlukan digest persiapan asli di `--review`, selain digest penerima di `--recipient-review`.

### Siapkan host Linux kosong sebagai slave residen {#commission-empty-linux-slave}

Untuk host systemd **Debian atau Ubuntu x86-64** yang bersih dengan endpoint SSH `root` terdaftar (kunci host yang disematkan dan alat lease dasar `flock`, `timeout`, `sync` — tanpa memerlukan Node, npm global, atau checkout proyek), Anda dapat memublikasikan distribusi Linux x64 `v24.10.0` terverifikasi satu kali di controller dan memasangnya dari [Console → Nodes](./console.md#nodes):

1. Pada controller (berjalan di bawah versi Node dari SDK native yang diverifikasi secara independen di `$OMNITRON_HOME/runtime/releases/<readerArtifact>`, dengan tarball `@xec-sh/linux-fs` `0.13.10` yang disematkan), kualifikasikan dan publikasikan rilis persis tersebut ke `$OMNITRON_HOME/initial-node-catalog/<artifact>` (`inventory.json` dan `verify-tree` dengan mode `0600` dalam direktori `0700`; mengembalikan `activationAuthorized: false` dan tidak pernah menghubungi target):

   ```sh
   # Qualify via CI, download (resumable with the same private 0700 --work dir), and publish:
   pnpm exec xec publish-initial-runtime "$COMMIT" \
     --previous "$PREVIOUS_COMMIT" --work "$PRIVATE_WORK_DIR" \
     --reader-artifact "$READER_SHA256" --linux-fs "$LINUX_FS_TGZ"

   # Or publish an already-qualified sealed Linux x64 runtime directory:
   pnpm exec xec publish-initial-runtime "$COMMIT" \
     --source "$SEALED_LINUX_DIR" --artifact "$LINUX_ARTIFACT_SHA256" \
     --reader-artifact "$READER_SHA256" --linux-fs "$LINUX_FS_TGZ"
   ```

2. Buka **Console → Nodes → Install Omnitron** pada node terdaftar lalu konfirmasikan. Di bawah satu lease deployment Xec yang dapat diperbarui, controller memverifikasi cadangan OS/arsitektur/systemd/disk dan ketiadaan unit Omnitron sebelumnya, memasang paket dasar yang kurang melalui `apt-get`, membuat akun `omnitron` terkunci dengan home `0700` `/var/lib/omnitron-node` dan systemd linger, mentransfer dan memverifikasi runtime melalui `bootstrapReceiver`, mengeksekusi urutan system-pair awal 3 langkah di bawah ini, mengonfirmasi ketiga PID peran (`ownerPid`, `guardianPid`, `backendPid`) dan kesehatan daemon, mendaftarkan `/root/.omnitron/bin/node` dan `config.json` untuk pembaruan terkelola, mengaktifkan `omnitron-owner.service` dan `omnitron-daemon.service` untuk reboot, serta membersihkan staging sementara sambil tetap menyimpan pemverifikasi.

Jika rootless Docker sudah berjalan untuk akun layanan (`/run/user/<uid>/docker.sock`), persiapan sistem pertama menyematkan `DOCKER_HOST` terverifikasinya di dalam catatan supervisi privat; jika Docker belum terpasang sama sekali pada slave awal yang belum tersentuh dan tanpa beban kerja, [`DockerHealthIndicator`](./observability.md#dockerhealthindicator) melaporkan `healthy` (`source: 'not-required'`) hingga Docker atau beban kerja ditambahkan.

Saat menyiapkan host Linux kosong secara manual (dengan manajer systemd sistem dan pengguna keduanya melaporkan ketiadaan `omnitron-owner.service` dan `omnitron-daemon.service`), jalankan ketiga langkah terpisah ini secara langsung:

1. Di bawah akun layanan non-root khusus (dengan `OMNITRON_HOME` sama dengan `~/.omnitron` miliknya), periksa dan tulis hanya kebijakan slave residen (`config.json` dengan `executionHost.enabled: true`, dilacak oleh `runtime/initial-slave.json`):
   `omnitron --json service initialize-system-slave --check` diikuti oleh
   `omnitron --json service initialize-system-slave <review>`.
2. Di bawah akun khusus yang sama, siapkan unit sistem dengan `omnitron service install --scope system --prepare`, lalu publikasikan catatan supervisi privat pertama (`supervision.json` dan `execution/`, dilacak oleh `runtime/initial-supervision.json`):
   `omnitron --json service publish-initial-system-plan --check` diikuti oleh
   `omnitron --json service publish-initial-system-plan <review>`.
3. Sebagai administrator host (`root`, menggunakan runtime terverifikasi independen dalam lingkungan bersih dengan `HOME=/root` dan tanpa `OMNITRON_HOME`, `NODE_OPTIONS`, atau `NODE_PATH`), tinjau, pasang, atau amati pasangan unit `/etc/systemd/system` yang dihentikan (menulis penanda di bawah `/var/lib/omnitron-system-pair` dan keluar dengan kode `1` saat `partial`):
   `omnitron --json service system-pair-initial <review|install|observe> --publication <base64url> [--review <digest>]`.

Untuk penggantian dingin langsung tanpa pengawasan A→C pada ketiga peran di Linux systemd (termasuk systemd 249, menggunakan argumen `systemd-run` literal), gunakan `xec update deploy <policy>` atau `xec update host-auto <policy>` saat kandidat C mengiklankan `directPairRestartProtocol: 1` (terkualifikasi pada Node `22.23.4` atau `24.10.0` dengan dua tanda terima build native berurutan `[A, C]`, melatih rollback otomatis setelah 3 pemeriksaan tidak sehat selama minimal 30 detik). `xec update deploy` menyimpan `acceptedUnits` (sidik jari SHA-256 unit owner/guardian) di `operation.json` untuk pendaftaran kebijakan berikutnya, mendukung `releaseTrees` dalam kebijakan untuk memverifikasi relokasi pohon aplikasi yang disetujui sebelum penyiapan, saat penerimaan, dan saat rollback, serta hanya membersihkan file duplikat `runtime.tgz` kotak masuk yang terverifikasi setelah penerimaan yang tahan lama (sementara pemasangan receiver penerus biasa dengan `receiverRetentionProtocol: 1` hanya menonaktifkan duplikat `source/` dan `runtime.tgz` unggahan sebelumnya di bawah lease ketika anggaran RPC masih mencukupi, tidak pernah pada `inspect`, dan setelah pembaruan dingin cakupan sistem atau pengguna Linux yang terkonfirmasi, controller secara otomatis menurunkan tepi rollout yang diterima secara berurutan dan mengirimkan lease retensi terpisah — `service system-transition retire --retention <hex>` atau `service user-pair-retention --request <hex>` — memverifikasi keempat penyimpanan SQLite lokal, proses aktif, serta artefak current/rollback/bootstrap sebelum melepaskan dan menghapus runtime yang digantikan serta mengaudit `node.runtime.retention`). Sebelum mentransfer artefak besar, periksa penggunaan disk host yang dialokasikan dengan `pnpm exec xec host-usage --node-id <uuid> --fingerprint <pin> [--tree root|outside-service|outside-workers|producer|service-data|runtime|capacity]` (menghasilkan Pipeline hanya-baca yang memeriksa pin SSH sebelum menjalankan GNU `du` prioritas-menganggur terbatas, atau kapasitas/inode `df` untuk `/` dan `/home` dengan `--tree capacity`). Untuk host user-manager Linux (`kind: 'user'`), periksa host terdaftar secara hanya-baca dengan `omnitron --json fleet rollout user-enrollment <file>`, daftarkan arsip operator terverifikasi di bawah `$OMNITRON_HOME/user-pair-operators/<review>` dengan `xec host-operator <commit> ... --user-pair [--native-archive <file>]`, lalu jalankan `xec update deploy <policy>` untuk penyiapan backend satu-tinjauan, penahanan/verifikasi/pelepasan gateway yang disematkan ke rilis/penerima (`omnitron stack maintenance --user-hold <hex>`), serah terima user-pair residen (`verifyManagedBoot`), serta penonaktifan pasca-penerimaan atas paling banyak satu salinan `.install-<token>` yang belum dipublikasikan milik pemasang mati yang sebelumnya telah dinonaktifkan. Gunakan `xec update fetch <commit> ... [--baseline-catalog <file>] [--native-archive <file>]` untuk memisahkan pengunduhan arsip dari kunci pembaca terhadap `NATIVE.json` yang telah ditinjau atau menggunakan kembali ZIP GitHub Actions privat yang terverifikasi, `xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run | --review <digest> [--observe]]` untuk menyegel persiapan langsung yang belum terkonfirmasi tanpa memutarnya ulang, `xec update revalidate-deploy <node-id> <request-id> --pins <file> --renewal <file> [--dry-run | --review <digest> [--observe]]` untuk memperbarui pemilihan peluncuran stack yang dipertahankan dan tersegel satu kali melalui operator pembaruan independen, `xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>]` untuk menonaktifkan entri `pending: 'prepare'` yang usang dalam jurnal lokal setelah pemasangan langsung yang diterima atau relokasi historis yang terverifikasi (tidak pernah untuk apply yang tidak pasti), serta `xec host-client` untuk menghasilkan peluncur `0700` yang menurunkan hak root melalui `runuser` untuk CLI pilihan akun layanan.

**Jika balasan hilang**, pertahankan kotak masuk yang sama. Untuk pemasangan receiver, gunakan `receiver inspect`. Untuk pengiriman pasif, bandingkan `delivery inbox-status` dengan `delivery inspect`. Untuk transisi, periksa `system-transition status` / `observe` serta tanda terima instans dan operator asli sebelum mempertimbangkan pemulihan. Mengirim permintaan apply lain dapat mengganggu peralihan yang sedang berlangsung.

### Di mana host mengambil alih {#linux-host-operations}

Di sisi penerima, `omnitron service system-delivery` memeriksa endpoint
terdaftar, akun, dan instans fisik sebelum menerima file;
`omnitron service receiver-completion` dan `omnitron service receiver-retention`
menangani penyelesaian penerima pasif serta pembersihan unggahan sebelumnya;
`omnitron service system-preview` membaca pratinjau runtime yang dipertahankan
maupun pemeriksaan boot rollback yang tersimpan di bawah akun layanan; dan
`omnitron service system-transition` (`prepare`, `apply`, `recover`,
`observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`,
`verify-forward`, `retire` dengan `--retention <hex>`) mengawasi transisi
pasangan systemd yang telah ditinjau (dengan `omnitron service system-seal`
tersembunyi yang menyegel persiapan langsung yang belum dikonfirmasi dan
`omnitron service system-revalidate` tersembunyi yang memperbarui pilihan
peluncuran stack terawat yang disegel sebanyak satu kali). Untuk commissioning
host kosong, akun khusus menjalankan `initialize-system-slave` dan
`publish-initial-system-plan`, sedangkan administrator root menjalankan
`system-pair-initial`. Untuk host user-manager Linux,
`omnitron service user-enrollment` (baca-saja), `omnitron service user-operator`,
`user-pair-prepare`, `user-pair-import`, `user-pair` (`execute`, `observe`),
worker `omnitron service user-pair-maintenance` tersembunyi, dan worker
`omnitron service user-pair-retention` tersembunyi menangani pendaftaran
baca-saja, penempatan operator bersewa, pengikatan rencana, penahanan gateway,
eksekusi sekali pakai, dan penghentian runtime yang tergantikan. Rekonsiliasi
sisi host dapat memeriksa operasi yang terganggu. Boot maju setelah
penggantian eksternal memerlukan digest `review-forward` terpisah.
`omnitron service system-transition-worker` adalah worker tersembunyi yang
diluncurkan oleh mekanisme transisi. Jangan memanggilnya secara manual.

Lihat [panduan peningkatan host 0.4.51](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/HOST-UPGRADES.md),
[panduan penyelesaian penerima](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/docs/receiver-completion.md),
[panduan deployment](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/DEPLOYMENT.md), dan
[panduan kapasitas cluster](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/CLUSTER-CAPACITY.md)
untuk input kualifikasi, kondisi admisi, kebijakan kapasitas replika, dan prosedur pemulihan.

### Kapasitas cluster dan admisi bergilir {#cluster-capacity-and-rolling-admission}

Deklarasikan `capacity` (`StackCapacity`) opsional pada sebuah stack di
`omnitron.config.ts` untuk menghitung replika yang dibutuhkan (`serving + reserveNodes`
dari puncak koneksi, puncak permintaan per detik, dan headroom) serta biaya
host minimum opsional. Deployment cluster bergilir akan dijeda secara otomatis
jika host siap lainnya yang tersisa (dengan observasi berumur `<= 30s`)
berjumlah kurang dari `required - 1`, memprioritaskan pemilik migrasi diikuti
oleh slot kosong atau terhenti yang telah dikonfirmasi, dan menyematkan alokasi
basis data Redis di seluruh stack sebelum pemilihan per-node. Periksa dan
siapkan penambahan dengan `omnitron topology capacity <project> <stack> [--draft]`.

## Pola multi-wilayah {#multi-region-patterns}

Gunakan ID cluster dan basis data otoritas yang berbeda untuk setiap wilayah
independen. Satu control plane lintas wilayah mengharuskan setiap peserta
menjangkau primary yang dapat ditulis yang sama dalam anggaran sewanya. Node
yang dikelola secara independen dapat menggunakan inventaris dan replikasi
fleet tanpa mendaftar ke dalam cluster.

## Kehilangan konektivitas dan failover basis data {#connectivity-loss-and-database-failover}

Controller yang terpartisi kehilangan otoritas yang dapat digunakannya ketika
pembaruan gagal atau tenggat waktu lokal terlewati. Worker yang tidak dapat
membaca primary otoritatif akan menolak efek penghentian baru. Standby yang
dapat dibaca tidak dapat mengotorisasi penghentian. Setelah pemulihan basis
data, bandingkan riwayat sewa yang dipulihkan dengan epoch yang diterima oleh
penerima. Epoch yang lebih lama atau inkarnasi yang bertentangan pada epoch
yang sama memerlukan rekonsiliasi. Pertahankan pemilik aplikasi yang ada dan
periksa tanda terima node sebelum mencoba ulang operasi parsial.

## Operasi {#operations}

| Tujuan | Perintah |
| ------ | -------- |
| Periksa status cluster | `omnitron cluster status` |
| Lepaskan kepemimpinan saat ini (administrator) | `omnitron cluster step-down` |
| Daftarkan sebuah node | `omnitron node add --name N --host H ...` |
| Periksa semua node | `omnitron node check` |
| Daftar anggota & penahanan fleet | `omnitron fleet list` |
| Tempatkan penahanan penempatan (drain) | `omnitron fleet drain <member-id> [--apply]` |
| Lanjutkan anggota yang di-drain | `omnitron fleet resume <member-id> --revision <rev> [--apply]` |
| Lepaskan anggota offline yang di-drain (admin) | `omnitron fleet release-offline <member-id> --revision <rev> [--apply]` |
| Konektivitas per-node | `omnitron node check <id>` |
| Latihan pengiriman peringatan | `omnitron node alert-drill <node> [--reconnect]` |
| Rekonsiliasi metrik worker | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| Status fleet | `omnitron fleet status` |
| Kesehatan fleet | `omnitron fleet health` |
| Metrik fleet | `omnitron fleet metrics` |

## Anti-pola {#anti-patterns}

- **Memperlakukan pemimpin yang teramati sebagai otorisasi untuk efek selanjutnya.** Wajibkan
  epoch saat ini pada transaksi basis data atau penerima jarak jauh.
- **Basis data independen untuk controller dalam satu namespace koordinasi.** Semua
  kontender harus menggunakan satu otoritas yang dapat ditulis yang pemulihannya mempertahankan epoch.
- **Mencampur pemungutan suara peer lawas dengan sewa PostgreSQL.** Transisikan semua peserta
  yang diaktifkan melalui rencana yang telah ditinjau sebelum menerima pekerjaan terkoordinasi.
- **Menghapus baris sewa yang kedaluwarsa.** Ini mereset epoch fencing; lepaskan kepemilikan
  tanpa menghapus riwayatnya.
- **Penantian pool/lock tanpa batas.** Konfigurasikan tenggat waktu perolehan pool yang terbatas;
  operasi sewa sudah membatasi pernyataan SQL dan penantian kunci.
- **Memperlakukan `OmnitronSync` sebagai RPC latensi rendah.** Ini adalah replikasi
  batch dengan irama penarikan master nominal 15 detik. Untuk koordinasi
  lintas-daemon waktu nyata, gunakan RPC langsung ke layanan yang
  relevan.
- **Mengedit `data/daemon-state.db` milik slave dan mengharapkannya menyebar.**
  Slave berada di hilir konfigurasi master. Pengeditan akan ditimpa pada
  sinkronisasi berikutnya.

## Lihat juga {#see-also}

- [Arsitektur](./architecture.md#cluster-subsystem) — di mana
  cluster berada
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [Referensi layanan](./services-reference.md) — `OmnitronFleet`,
  `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [Daemon](./daemon.md#daemon-configuration) — bidang konfigurasi cluster

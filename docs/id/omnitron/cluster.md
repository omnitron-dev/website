---
sidebar_position: 9
id: "id/omnitron/cluster"
slug: "/id/docs/omnitron/cluster"
title: "Klaster + Fleet"
description: "Omnitron multi-node — pemilihan leader, replikasi state, dan operasi fleet."
locale: "id"
canonicalId: "omnitron/cluster"
canonicalSha256: "fbf8aeac9871a062"
---

# Klaster + fleet {#cluster-fleet}

Saat Anda menjalankan Omnitron di lebih dari satu node, dua subsistem
mengoordinasikannya: **cluster** (pemilihan leader, konsistensi
control-plane) dan **fleet** (inventaris node, kueri lintas node).

Halaman ini membahas keduanya. Operator single-node dapat melewatkannya — tidak satu pun dari
bagian ini berjalan tanpa `cluster.enabled: true` atau node fleet
yang terdaftar.

Diverifikasi terhadap `apps/omnitron/src/cluster/` dan
`apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts`.

Untuk pengenalan visual mengenai owner, guardian, topologi node, dan terminologi Console,
mulai dengan [panduan arsitektur](./architecture.md).

## Dua peran, dua lapisan {#two-roles-two-layers}

| Lapisan | Konsep | ID layanan |
| ----- | ------- | ---------- |
| Cluster | Leader / follower di antara sekumpulan kecil daemon | `OmnitronCluster` |
| Fleet | Inventaris node, operasi fleet lintas node | `OmnitronFleet`, `OmnitronNodes` |
| Sinkronisasi state | Replikasi batch daemon-ke-daemon | `OmnitronSync` |

Daemon dalam `role: master` bertindak sebagai control plane. Daemon dalam
`role: slave` berjalan secara otonom dan melakukan sinkronisasi kembali ke master melalui
`OmnitronSync`. Koordinasi klaster opsional mengamati pemegang lease basis data saat ini melalui
`OmnitronCluster`; ini tidak secara otomatis memindahkan kepemilikan aplikasi.

## Kapan menggunakan apa {#when-to-use-what}

| Pengaturan | Gunakan |
| ----- | --- |
| Mesin tunggal, tidak perlu HA | Tidak keduanya — default `role: master`, tanpa klaster |
| Banyak mesin, tanpa konsep leader (setiap daemon independen) | Fleet — daftarkan node, lakukan kueri di antara mereka |
| Banyak controller yang membutuhkan observasi otoritas bersama | Koordinasi lease PostgreSQL opsional; efek eksternal tetap membutuhkan recipient fencing |
| Multi-region dengan edge otonom yang melakukan sinkronisasi ke master pusat | Pola peran Fleet + master-slave (tidak perlu klaster) |

## Koordinasi otoritatif PostgreSQL {#postgresql-authoritative-coordination}

`LeaderElection` kini menggunakan penyedia opsional
`@omnitron-dev/titan-database/coordination`. Sebuah baris di
`titan_database_leases` mencatat identitas controller, inkarnasi baru untuk
setiap masa hidup proses, epoch desimal yang persisten, dan waktu kedaluwarsa yang diukur oleh PostgreSQL.
Migrasi `016_cluster_lease` membuat tabel ini melalui fasad migrasi Omnitron.
Penyedia tidak membuat tabel selama startup.

Hal ini menggantikan implementasi peer-election sebelumnya. `requestVote` dan
`leaderHeartbeat` tidak lagi menjadi metode RPC. Pemanggil jarak jauh tidak dapat mengumumkan dirinya
sebagai leader, mengubah term, atau menekan pemilihan. Semua metode RPC klaster yang tersisa
memerlukan otoritas terautentikasi.

Akuisisi dan pembaruan di-commit secara sinkron. Para pesaing diserialisasikan melalui
baris basis data yang sama; melepaskan lease mempertahankan epoch alih-alih menghapusnya.
Pemilik baru menerima epoch yang lebih tinggi. Pemberian yang kedaluwarsa tidak dapat diperbarui, dan pemilik
lama tidak dapat melepaskan lease penerusnya. String desimal mempertahankan epoch di atas
rentang bilangan bulat aman JavaScript.

PostgreSQL menyediakan [penyisipan sadar-konflik](https://www.postgresql.org/docs/current/sql-insert.html),
[penguncian baris](https://www.postgresql.org/docs/current/explicit-locking.html), dan
[jam basis data](https://www.postgresql.org/docs/current/functions-datetime.html).
Semua pesaing harus menggunakan basis data writable yang sama. Kebijakan pemulihan/failover-nya
harus mempertahankan epoch yang telah di-commit. Ini adalah koordinasi yang didukung basis data, bukan
kuorum Raft independen atau log perintah Omnitron yang direplikasi.

### Otoritas dan effect fencing {#authority-and-effect-fencing}

Worker mengizinkan penghentian stack terkelola hanya setelah memverifikasi tanda tangan Ed25519
controller dan membaca lease saat ini di primary PostgreSQL yang writable. Rencana yang
ditandatangani mengikat klaster dan node yang terdaftar, proyek dan stack sumber, revisi
owner, generasi aplikasi, ID kontainer imutabel, dan waktu kedaluwarsa. Worker
menyimpan epoch tertinggi yang diterima dalam state persistennya. Ia memeriksa otoritas
lagi di antara penghentian aplikasi, penonaktifan infrastruktur, dan penghapusan kontainer.
Lease yang hilang dapat meninggalkan penghentian parsial. Periksa hasil per node dan dapatkan rencana
baru dari leader saat ini sebelum melanjutkan. Pekerjaan yang diizinkan sebelum transfer dapat
diselesaikan. Node yang tidak terjangkau tetap tidak terkonfirmasi.

Gunakan `PostgresLeaseStore.withLease` untuk efek di dalam transaksi PostgreSQL yang sama.
Protokol penerima mendukung `stack.stop` dan `stack.resume-installed`.
Pemulihan mengikat penghentian node terakhir, generasi aplikasi, rilis yang dipertahankan, konfigurasi
peluncuran, dan penempatan ke operasi bertanda tangan baru. Setiap node memeriksa lease
aktif sebelum membuka owner-nya dan sebelum mengirimkan setiap peluncuran. Peluncuran yang sudah
diizinkan dapat selesai melintasi transfer kepemimpinan. Peluncuran berikutnya memerlukan otoritas
saat ini. Rencana pemulihan memiliki jendela izin lima menit. Deployment baru dan penyediaan infrastruktur memerlukan adaptor penerima
terpisah. Lihat [Lanjutkan aplikasi terinstal](./projects.md#resume-installed-applications). Failover stateful juga
memerlukan pembatas (fence) yang diberlakukan oleh layanan data. Lihat [gerbang pengiriman](./release-readiness.md).

Controller membatasi kesegaran lokal dari **sebelum** permintaan basis datanya, menggunakan
waktu monotonik dan penjaga kedaluwarsa wall-clock untuk suspensi host. Balasan yang tertunda
tidak dapat memulai masa hidup penuh baru. Kegagalan basis data, pembaruan yang hilang, atau konfirmasi yang kedaluwarsa
menjadikan controller sebagai follower. Permintaan yang tertunda tidak dapat menghidupkannya kembali
setelah shutdown atau step-down yang diminta operator.

### Daftarkan controller atau worker {#enroll-a-controller-or-worker}

Terapkan migrasi Omnitron `016_cluster_lease` ke basis data otoritas bersama.
Konfigurasikan lingkungan layanan daemon dengan `OMNITRON_CLUSTER_DATABASE_URL`.
Berikan controller izin `SELECT`, `INSERT`, dan `UPDATE` pada `titan_database_leases`.
Worker hanya memerlukan `SELECT`. Koneksi jarak jauh memerlukan `sslmode=verify-full`.
Gunakan kebijakan failover basis data yang mempertahankan penulisan lease yang telah diakui.

Atur bidang-bidang berikut di `$OMNITRON_HOME/config.json` privat milik instans.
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

Kedua bidang pewaktuan bersifat opsional. Setiap lease harus mencakup setidaknya tiga interval
heartbeat. Controller juga memerlukan identitas fleet lokal untuk pemilihan. Pendaftaran
persisten worker menolak konfigurasi yang hilang atau identitas yang berbeda saat restart.
Fleet controller tunggal biasa dapat menggunakan mode nonaktif default.

## Layanan RPC `OmnitronCluster` {#omnitroncluster-rpc-service}

| Metode | Autentikasi | Efek |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin atau layanan control-plane | Koordinasi, alasan otoritas, epoch, leader yang diamati, dan kesegaran lease |
| `stepDown()` | administrator | Turun secara lokal, lepaskan epoch ini, dan tunggu satu interval lease sebelum bersaing lagi |
| `isLeader()` | viewer/operator/admin atau layanan control-plane | Apakah controller ini saat ini memiliki pemberian segar yang terkonfirmasi |

```bash
omnitron cluster status
omnitron cluster step-down
```

Status mencakup `coordination: 'postgres-lease'`, `authority`, `reason`,
`leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'`, dan
operasi penerima yang didukung oleh backend ini dalam `fencedOperations`.
Gunakan `omnitron --json cluster status` dalam otomasi. `participant` membedakan
controller, worker terdaftar, dan daemon mandiri. Worker melaporkan identitas
terdaftarnya. Peer lawas tanpa layanan diagnostik menghasilkan partisipasi tidak dikenal
dan status keluar CLI bukan nol. Preflight pemulihan memeriksa kapabilitas pemilik
proses dan bukti yang dipertahankan secara terpisah.
`term` adalah string epoch desimal, atau `null` saat tidak ada otoritas yang diamati.
Observasi yang kedaluwarsa tidak memiliki `leaderId`. Bidang `votedFor` sebelumnya telah dihapus.
CLI melaporkan otoritas dan alasan yang sama seperti yang dikembalikan ke diagnostik node Console.

Jika pelepasan lease tidak dapat dikonfirmasi, step-down melaporkan kegagalan; controller
lokal tetap turun dan lease basis data kedaluwarsa secara normal. Ia tidak pernah
mengklaim bahwa controller lain sudah mengambil alih. Shutdown proses juga
membatalkan hasil akuisisi/pembaruan yang tertunda sebelum melepaskan otoritas.

### Batas pembaruan {#upgrade-boundary}

Siapkan ekspansi skema aditif dan simpan artefak rollback terverifikasi
sebelum mengganti backend. Proses master/slave yang ada tidak perlu mengaktifkan
koordinasi klaster. Jangan campurkan controller peer-election lawas dan controller lease
dalam control plane yang diaktifkan: nonaktifkan pemilihan lawas pada semua
pesertanya sebelum mengizinkan mode koordinasi baru. Perubahan ini saja
tidak memindahkan beban kerja yang sedang berjalan maupun membuktikan failover stateful aman.

## Sinkronisasi konfigurasi — `ConfigSyncService` {#config-sync--configsyncservice}

Daemon membuat pelacak hash konfigurasi saat startup klaster berhasil pada controller.
Pelacak tersebut mengekspos pembantu perbandingan dan sinkronisasi. Distribusi otomatis
file ekosistem antar controller tidak dihubungkan ke startup daemon. Sediakan
deklarasi yang telah ditinjau pada setiap controller secara independen.

## Layanan RPC `OmnitronFleet` — inventaris node {#omnitronfleet-rpc-service--node-inventory}

Berbeda dengan klaster. Fleet adalah sekumpulan node terdaftar apa pun;
mereka tidak memerlukan pemilihan leader.

| Metode | Autentikasi | Efek |
| ------ | ---- | ------ |
| `listNodes()` | viewer | Semua node fleet terdaftar |
| `getNode({nodeId})` | viewer | Satu node berdasarkan ID |
| `getSummary()` | viewer | Kesehatan agregat, jumlah |
| `registerNode(registration)` | operator | Tambahkan node ke fleet |
| `removeNode({nodeId})` | operator | Hapus |
| `setRole({nodeId, role})` | operator | Promosikan / turunkan |
| `drainNode({nodeId})` | operator | Kuras beban kerja keluar dari node ini |

### `FleetNode` {#fleetnode}

```typescript
interface FleetNode {
  id:       string;
  hostname: string;
  address:  string;
  role:     'master' | 'slave';
  status:   'online' | 'offline' | 'draining';
  lastSeen: number;
  // ... metadata (CPU/RAM snapshots, app counts)
}
```

### Keaktifan fleet {#fleet-liveness}

Penjadwal master memperbarui baris terdaftarnya sendiri pada interval pemeriksaan kesehatan yang dikonfigurasi. Kesehatan dan konektivitas jarak jauh berasal dari pemeriksaan terhadap node terdaftar dan observasi mesh terautentikasi. Pemanggil tidak dapat memperbarui keaktifan node sembarang hanya dengan memasok ID-nya.

Ambang batas deteksi offline fleet didorong oleh
`DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs`
(`90_000 ms` default).

## `OmnitronNodes` — manajemen node yang diperluas {#omnitronnodes--extended-node-management}

Layanan fleet menyimpan registri langsung; `OmnitronNodes` menyimpan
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

### Bilah uptime {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` mengembalikan
kesehatan historis yang dikelompokkan ke dalam segmen waktu. Webapp menggunakan
ini untuk bilah ketersediaan hijau/kuning/merah.

| Parameter | Default (metode RPC) |
| ----- | -------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (5 mnt per bucket) |

Setiap bucket melaporkan uptime ping / omnitron sebagai persentase `0.0–1.0`.
(Worker pemantau kesehatan daemon menyimpan jendela retensi yang
lebih panjang — `retentionDays: 90`, `uptimeIntervalMs:
86_400_000` — namun nilai tersebut mengatur penyimpanan pemeriksaan, bukan
pengaturan jendela default metode ini.)

## Sinkronisasi status — layanan `OmnitronSync` {#state-sync--omnitronsync-service}

Mekanisme replikasi master-slave. Slave mengumpulkan metrik, log, trace, dan event peringatan secara lokal. Master menarik batch melalui koneksi Netron yang terautentikasi setiap 15 detik, memproses (ingest) data tersebut, lalu mengirimkan pengakuan (acknowledge) atas ID yang diterima, duplikat, atau dibuang secara eksplisit. Entri yang gagal tetap berstatus tertunda (pending).

| Metode | Efek |
| ------ | ------ |
| `drainBuffer({limit?})` | Sisi slave: menarik data tertunda tanpa menunggu sinkronisasi berkala |
| `ackDrained({ids, receipt?})` | Melepaskan ID secara atomik dan mencatat hasil *committed*, *discarded*, atau *unverified*-nya |
| `getSyncStatus()` | Ukuran byte/usia antrean terukur, riwayat tanda terima tahan lama (*durable receipt*), progres berurutan, dan kehilangan yang tercatat |

Untuk riwayat yang dipertahankan (*retained history*), gunakan `readUnverifiedMetrics` dan `acknowledgeReconciliation` melalui [rekonsiliasi pengontrol](#reconcile-historical-metric-receipts).
Metode khusus mesin `issueAlertDrill` dan `inspectAlertDrill` menyediakan sisi worker dari [latihan pengiriman peringatan](./observability.md#alert-drill).

### Kredensial koneksi {#connection-credentials}

Untuk node terdaftar, pengontrol selalu membuka tunnel SSH Xec ke daemon dan hanya mengirimkan bearer token miliknya ke listener loopback numerik. Port TCP publik yang dapat dijangkau saja hanya mengizinkan probe keaktifan (*liveness probe*). Dialer mesh bawaan mencetak kredensial `service_role` berdurasi lima menit untuk setiap node. Dialer ini memperbarui kredensial tersebut pada peer Netron yang sama 30 detik sebelum kedaluwarsa, menggabungkan panggilan konkuren dan pembacaan heartbeat. Tunnel SSH dan operasi yang sedang berjalan tetap dipertahankan. Node memeriksa identitas bertanda tangan beserta masa berlakunya secara independen pada setiap pemanggilan.

Pembaruan kredensial memiliki batas waktu sepuluh detik. Kegagalan akan mencegah pengiriman operasi yang menunggu dan melakukan koneksi ulang dengan kredensial baru; hal ini tidak memutar ulang mutasi aplikasi. Tanda tangan yang ditolak akan menghapus secret penandatanganan node yang di-cache, sedangkan timeout transport tidak menganggap secret tersebut salah. Status mesh mengekspos `credentialExpiresAt`, `credentialRefreshedAt`, dan `lastCredentialError`, tanpa menyertakan materi kredensial. CLI dan Console membedakan identitas yang kedaluwarsa dari koneksi terautentikasi yang sehat.

Perbarui master sebelum node saat memperkenalkan masa berlaku token per panggilan: master versi lama tidak dapat memperbarui identitas peer yang sudah diterima. Dialer kustom dapat menyediakan `refreshCredential` dan `expiresAt`; kredensial yang tidak dapat diperbarui memerlukan koneksi baru setelah kedaluwarsa. Koneksi polos tanpa autentikasi dapat melakukan probe keaktifan tetapi tidak dapat melakukan replikasi.

Autentikasi mesh mengharuskan daemon jarak jauh mengonfirmasi principal `service_role` dengan masa berlaku terbatas. Ping hanya membuktikan keterjangkauan. Membaca versi rilis untuk admisi, melakukan polling outbox, dan mengeluarkan perintah semuanya memerlukan peer yang terautentikasi. Beberapa ID node terdaftar yang mengarah ke alamat daemon yang sama membuat alamat tersebut tidak tersedia untuk dikontrol hingga pendaftarannya tidak lagi ambigu.

Deployment stack menggunakan host daemon terdaftar, port, dan ID node opsional yang sama dengan mesh. Kegagalan registri atau trust-store menghentikan deployment sebelum pengiriman SSH.

Untuk bootstrap SSH, bandingkan sidik jari (*fingerprint*) host yang teramati dengan salinan tepercaya secara independen sebelum menyetujuinya. Otomasi menggunakan pin terdaftar untuk host, port SSH, dan pengguna yang tepat. Tanpa pin, Xec memerlukan entri yang cocok yang sudah ada di `known_hosts` akun pengontrol. Mesin baru memerlukan keputusan kepercayaan eksplisit sebelum dapat menerima kredensial. [Periksa dan setujui kunci host.](./terminal.md#verify-the-host-before-connecting)

### Konfigurasi sinkronisasi — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:  number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?: number;     // 1_000 entries when a drain request omits its limit
}
```

Dirancang untuk replikasi **eventually consistent**:
- Slave menyangga (*buffer*) kategori data yang diaktifkan dalam SQLite WAL lokal dengan `synchronous=FULL`. Anggaran byte yang dikonfigurasi dapat mengeluarkan (*evict*) entri paling lama yang belum terkirim; kehilangan ini dicatat.
- Penarikan oleh master dilanjutkan setelah koneksi ulang terautentikasi; entri yang gagal tetap disangga.
- Percobaan ulang koneksi menggunakan *exponential backoff*; proses aplikasi tetap berjalan secara independen.
- Batch bersifat idempoten — aman untuk dicoba ulang.
- Resolusi konflik: timestamp master menang untuk konfigurasi; data slave bersifat *append-only*.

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

Jika master sedang offline, aplikasi slave tetap berjalan secara independen. Replikasi menahan data hingga batas anggaran buffer yang dikonfigurasi. Ketika master kembali online, data yang tertunda dikuras pada sapuan (*sweep*) berikutnya; status juga mempertahankan bukti atas setiap kehilangan.

### Membaca koneksi, backlog, dan pengiriman secara terpisah {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` dan detail node di Console menggunakan interpretasi yang sama.
Kanal RPC yang terhubung membuktikan keterjangkauan, bukan replikasi. Status terbaru diperlukan sebelum master melaporkan progres. Antrean yang kosong berarti telah terkuras (*drained*); pengakuan (*acknowledgement*) terbaru dengan antrean yang masih muda berarti mengimbangi (*keeping up*). Data tertunda yang sudah lama berarti sedang mengejar (*catching up*), dan antrean tanpa pengakuan terbaru berarti tertinggal (*behind*). Durasi diukur pada node sumber sehingga selisih jam (*clock skew*) host tidak memicu jeda semu.

Node baru melaporkan jumlah byte payload UTF-8 yang persis. `bufferSize` mencakup payload yang tertunda; `retainedBufferSize` juga mencakup entri yang sudah dilepaskan yang menunggu masa retensi. Keduanya bukan merupakan ukuran sistem berkas dari SQLite, indeksnya, maupun WAL. Sebuah singleton yang dipelihara oleh trigger transaksional ditambah pencarian terindeks menyuplai status tanpa memindai seluruh antrean pada setiap polling. Skema lama (*legacy*) menggunakan fallback terukur.

Objek opsional `evidence` tetap bertahan meskipun terjadi penggantian daemon dan retensi normal:

| Bidang | Arti |
| ------ | ---- |
| `epoch`, `since`, `firstTrackedId` | Cakupan riwayat yang tercatat; tidak ada jaminan yang disimpulkan untuk data sebelumnya |
| `producedThrough` | Urutan lokal tertinggi yang dihasilkan dalam buffer ini |
| `releasedThrough` | Urutan berkesinambungan yang tidak lagi tertunda; dapat mencakup pembuangan (*discard*) atau pengeluaran (*eviction*) |
| `committedThrough` | Tanda terima payload tahan lama yang berurutan sejak `firstTrackedId`; berhenti pada entri yang tertunda, belum terverifikasi, atau hilang |
| `committedRows` | Entri yang dikonfirmasi oleh commit basis data awal atau rekonsiliasi terikat payload di kemudian hari |
| `discardedRows` | Entri yang ditolak secara permanen dan dilepaskan setelah penolakan dicatat |
| `unverifiedRows` | Entri yang dilepaskan tanpa bukti payload yang tahan lama |
| `evictedRows` | Entri yang belum terkirim yang dihapus karena batas buffer lokal |
| `lastCommittedAt`, `lastLossAt` | Timestamp yang dipersistensikan untuk commit yang terkonfirmasi dan kehilangan yang diketahui |
| `reconciliation` | Nilai `verifiedRows`, `restoredRows`, `lastReconciledAt` selanjutnya serta cakupan bukti (`master` atau `source`) |

Jumlah `unverifiedRows` bernilai nol mencakup epoch yang tercatat ini sejak `firstTrackedId`. Baris buffer yang lebih lama dapat memiliki `syncOutcome = NULL` karena penerimanya mendahului pencatatan tanda terima. Ketiadaan tersebut tidak membuktikan persistensi maupun kehilangan; baris tersebut berada di luar batas rekonsiliasi (*reconciliation frontier*) ini dan tidak disertifikasi secara diam-diam.

Bidang urutan ini bertipe string, menjaga presisi bilangan bulat. Batas (*frontier*) sebelum entri terlacak pertama berarti belum ada tanda terima berurutan yang terbukti. Penghitung berlaku untuk epoch pelacakan yang disebutkan. Kehilangan tetap terlihat meskipun antrean menjadi kosong; restart atau proses retensi tidak boleh menghapusnya.

Master mempersistensikan hasil setiap tanda terima dalam transaksi yang sama dengan datanya. Balasan yang hilang dan batch yang diulang tetap mempertahankan hasil tersebut: pembuangan sebelumnya tidak pernah menjadi duplikat yang di-commit. Jika pencatatan pembuangan gagal, sumber tetap membiarkan entri tersebut tertunda. Dimulai dari migrasi `015_persistent_metrics`, metrik ditulis melalui adaptor PostgreSQL Titan dalam transaksi yang sama tersebut. Oleh karena itu, tanda terima yang berhasil membuktikan bahwa payload maupun entri buku besarnya (*ledger*) telah di-commit. Timestamp pengukuran asli dan node sumber yang terautentikasi tetap dipertahankan.

Pada daemon slave yang telah diperbarui, adaptor SQLite Titan menulis riwayat grafik dan outbox replikasi dalam satu transaksi. Penulisan outbox yang gagal akan me-rollback keduanya; percobaan ulang dengan ID sampel yang sama tidak akan mengantrekan duplikat. Ini menggantikan watermark polling yang sebelumnya dapat melewatkan sampel yang tertunda. Retensi grafik tidak pernah menghapus entri outbox yang belum terkirim.

`unverifiedRows` historis tidak dipromosikan secara otomatis oleh pembaruan versi (*upgrade*). Tujuan dalam memori versi lama mungkin telah menerima nilai tanpa mempersistensikan sampel aslinya. Node versi lama dapat langsung menerima tanda terima tahan lama yang baru, tetapi memerlukan pembaruan backend tersendiri untuk mendapatkan outbox lokal atomik. Batas buffer dan penghitung kehilangan yang diketahui tetap berlaku; lihat [diagnostik persistensi metrik](./observability.md#metric-persistence-and-confirmation).

### Rekonsiliasi tanda terima metrik historis {#reconcile-historical-metric-receipts}

Gunakan `omnitron --json node reconcile <node>` untuk memeriksa entri metrik yang dipertahankan dan sudah dilepaskan. Tambahkan `--restore` jika dimaksudkan untuk memperbaiki riwayat yang teridentifikasi. Halaman dibatasi oleh jumlah entri dan byte, mengunci epoch/batas sumber, serta mengembalikan kursor keyset. Pengumpulan dan replikasi normal tetap berjalan secara independen.

Sebuah sampel hanya cocok apabila nama metrik, aplikasi, node sumber, label, timestamp asli, dan nilainya cocok. Grafik yang di-resample bukanlah sampel sumber yang persis. Menggunakan kembali identitas dengan konten berbeda akan menggagalkan transaksi. Riwayat yang hilang dipulihkan menggunakan identitas sampel stabil dan adaptor PostgreSQL Titan yang sama seperti ingestion normal. Memulihkan titik lama tidak akan menggantikan nilai gauge terbaru.

Jurnal `sync_reconciliations` milik master mencatat bukti `present` atau `restored` yang baru, hash payload, identitas sampel, epoch sumber, hasil buku besar asli, ID tanda terima, dan waktu verifikasi. Sampel yang dipulihkan, bukti, dan penghitung ringkasan di-commit secara bersamaan. Klaim `sync_ingested` asli tetap dipertahankan: perbaikan hari ini tidak membuktikan bahwa penerima versi lama telah meng-commit data pada saat pengiriman aslinya.

Di sisi sumber, bukti harus cocok dengan payload imutabel dan epoch yang masih dipertahankan. Jurnalnya, pengurangan `unverifiedRows`, dan penambahan `committedRows` di-commit dalam satu transaksi SQLite WAL/FULL. Pengakuan tersebut mencadangkan penulis SQLite sebelum membaca snapshot sumber, sehingga ingestion langsung yang berjalan bersamaan tidak dapat membatalkan peningkatan baca-ke-tulis yang tertunda (*deferred read-to-write upgrade*). `syncOutcome` dan `syncedAt` asli tidak diubah. Halaman yang diulang dan respons yang hilang tidak dapat menghitung atau memulihkan entri dua kali. Coba ulang kursor yang sama setelah kegagalan; tidak diperlukan reset antrean maupun pemulihan basis data. Kategori lain, payload yang sudah dipangkas, entri yang ditolak, konten yang berkonflik, dan epoch lain tidak dapat disertifikasi melalui jalur pemulihan metrik ini.

Jurnal opsional ini memiliki riwayat `sync_reconciliation_migrations` ber-checksum tersendiri, menggunakan runner migrasi publik Omnitron melalui Titan/Kysera. Jurnal ini menambahkan dua tabel dan membiarkan registri inti tidak berubah. Worker yang telah ditinjau dan dibangun dengan kode yang sama dapat merekonsiliasi node yang lebih lama berdampingan dengan daemon yang sedang berjalan, tanpa mengubah kepemilikan aplikasi atau unit layanan. Sematkan (*pin*) dan verifikasi worker tersebut, gunakan dependensi native node yang sudah ada, dan uji pembukaan kembali basis datanya dengan runtime lama terlebih dahulu. CLI normal menggunakan RPC dan tidak pernah memasang worker secara implisit.

Pemulihan menghormati `monitoring.metrics.historyMaxAge`; data yang sudah di-commit lalu hilang setelah masa retensi tidak akan dibangkitkan kembali secara diam-diam. Sebuah bukti mencatat commit di masa lalu, bukan retensi payload tanpa batas waktu ataupun ketersediaan replika/cadangan. Jurnal bukti mempertahankan hash dan identitas secara terpisah dari retensi grafik dan antrean, tanpa menyimpan payload lengkap. Selama masih ada celah historis yang belum terselesaikan atau kehilangan yang tercatat, batas berurutan bersikap konservatif dan dapat tetap berada di batas sebelumnya. Batas tersebut hanya maju melampaui ketidakpastian tersebut ketika semua celah telah diselesaikan dan tidak ada kehilangan yang diketahui yang tersisa. CLI dan Console membedakan jumlah terverifikasi/dipulihkan dari riwayat yang belum terselesaikan; jurnal bukti yang tidak dapat dibaca tetap menjadi galat diagnostik eksplisit.

### Riwayat sebelum tanda terima pengiriman {#history-before-delivery-receipts}

Data sebelum `firstTrackedId` tidak memiliki bukti pengiriman tahan lama yang asli. Perintah `node reconcile` biasa secara sengaja tetap berada di dalam batas pelacakan tersebut. Audit riwayat tersimpan yang terpisah dapat memastikan apa yang ada saat ini tanpa menulis ulang klaim asli atau memundurkan batas tersebut.

Gunakan urutan berikut saat memulihkan riwayat lama:

1. Simpan snapshot SQLite yang konsisten di node asalnya sebelum retensi antrean menghapus lebih banyak bukti. Inventarisasi snapshot yang lebih lama dan cadangan PostgreSQL; kecualikan basis data validasi serta catatan uji asap (*smoke-test*) sintetis.
2. Verifikasi identitas sumber yang tumpang tindih terhadap seluruh kontennya. Gabungkan snapshot yang berulang berdasarkan urutan buffer asli atau UUID log. Catat hash berkas sumber, batas waktu persisnya, jumlah baris, dan setiap rentang urutan yang hilang.
3. Periksa halaman berbatas terhadap tujuan. Metrik harus cocok dengan nama asli, nilai, stempel waktu, dan label yang dinormalisasi. Gauge yang diambil sampelnya ulang (*resampled*) bukanlah pengukuran asli. Log SQLite lama menyimpan milidetik alih-alih urutan mikrodetik yang dikirimkan: bandingkan pada presisi yang tersimpan, termasuk semua bidang terstruktur dan jumlah catatan yang sama.
4. Pulihkan hanya catatan yang memenuhi syarat dan memang hilang. `reconcileHistoryPage` menggunakan adaptor transaksi PostgreSQL milik Titan; payload, bukti halaman, dan penghitung progres di-commit bersama-sama dengan pengaturan PostgreSQL yang tahan lama. Jaga agar transport terautentikasi, runtime native, dan anggaran memori/halaman tetap eksplisit pada worker pemeliharaan yang ditinjau. Daemon tidak pernah memasang atau mengeksekusinya secara implisit.
5. Ulangi perbandingan konten baca-saja (*read-only*) setelah pemulihan. Simpan snapshot dan laporan audit, termasuk setiap rentang yang belum terselesaikan atau keterbatasan presisi.

Berkas mentah dapat menyediakan event tambahan yang tidak ada dalam snapshot basis data. Simpan berkas asli di host masing-masing, termasuk rentang byte tetap untuk berkas aktif. Impor hanya catatan dengan stempel waktu absolut yang tepercaya dan identitas event yang tidak ambigu. Periksa baik konten terstruktur lengkap maupun waktu dan pesan event yang sudah ada sebelum menyisipkan: ketidakcocokan metadata adalah kasus eksplisit yang belum terselesaikan, bukan izin untuk menambahkan duplikat atau menimpa baris lama. Biarkan baris tanpa tanggal dan catatan multi-baris yang tidak lengkap tetap diarsipkan; jumlah baris fisik bukanlah jumlah event yang hilang.

Tabrakan waktu/pesan hanya dapat diselesaikan dengan bukti identitas tambahan. Misalnya, dua catatan siklus hidup yang berdekatan mungkin menyebutkan nilai `workerId` yang berbeda pada milidetik yang sama. Bandingkan baris asli, hash-nya, dan semua bidang yang tersimpan sebelum memperlakukannya sebagai dua event terpisah. Nilai metadata yang berbeda saja tidak menentukan apakah event tersebut hilang atau event yang sama telah ditransformasikan.

Catat pemulihan yang telah ditinjau sebagai `HistoryManifest` baru dengan `resolvesGap`: `sourceId`, `gapIndex`, `gapDigest` (dari `historyGapDigest`), `evidenceDigest`, dan `explanation` yang ringkas. Referensi tersebut harus cocok dengan sumber yang sudah terverifikasi pada node dan kategori yang sama, dengan jumlah celah (*gap*) positif yang diketahui sama dengan jumlah yang diharapkan dari sumber baru. Manifes asli dan bukti halaman tetap tidak berubah. Jumlah yang tidak diketahui, sidik jari yang berubah, pemulihan yang saling bersaing, dan catatan yang kedaluwarsa tidak dapat menutup celah. Hanya transaksi akhir dengan setiap baris yang diharapkan dan rantai hash yang benar yang memaparkan bukti pemulihan terpisah tersebut. Ini adalah operasi pemeliharaan yang ditinjau, bukan RPC baru yang menerima flag resolusi sembarangan.

`sync_history_sources` menyimpan manifes yang tidak dapat diubah (*immutable*) dan progres; `sync_history_pages` menyimpan hash halaman yang terurut dan hasil commit. Riwayat migrasi terpisah ber-checksum milik keduanya menggunakan runner Omnitron/Titan/Kysera. Halaman-halaman membentuk rantai hash yang digest akhir dan jumlah total barisnya harus cocok dengan manifes sumber. Respons yang hilang dapat memutar ulang halaman yang sama; data yang berubah, rantai yang terputus, atau identitas yang berkonflik akan menggagalkan transaksi. Impor parsial tetap berstatus parsial secara eksplisit. Ingesti normal, gauge langsung, penghitung sumber, dan kepemilikan aplikasi tidak terpengaruh.

Periksa cakupan dengan `omnitron node check <node>` atau luaskan **History before receipts · coverage and gaps** di diagnostik node Console. Keduanya membaca DTO `history` yang sama: batas waktu sumber, baris yang diperiksa/diharapkan, jumlah yang ada/dipulihkan, waktu verifikasi, presisi stempel waktu yang tersimpan, dan celah eksplisit. Celah yang telah dipulihkan menampilkan penjelasan, waktu verifikasi, dan ID sumber terpisah di bawah `resolved`; celah yang belum terselesaikan tetap terlihat. Rentang sumber yang terverifikasi tidak mengesahkan riwayat yang lebih awal. Jumlah baris hilang yang tidak diketahui tetap tidak diketahui; antrean yang kosong tidak dapat mengubahnya menjadi nol.

Patuhi kebijakan retensi yang dikonfigurasi selama perbaikan. Pemulihan metrik menolak titik data yang melampaui batas horizon riwayatnya. Log yang hilang di luar horizon log yang dipilih dihitung sebagai `expiredRows` dan tetap berada di arsip sumber yang disimpan; log tersebut tidak disisipkan kembali hanya untuk dipangkas lagi. Bukti commit menjelaskan audit pada waktu tertentu, bukan retensi permanen untuk setiap payload. Cadangan basis data dapat secara independen membuktikan UUID log yang ada beserta konten lengkapnya tanpa membuat salinan kedua di tabel aktif.

### Bundel node native yang dapat direproduksi {#reproducible-native-node-bundles}

Siapkan pembaruan daemon native di samping versi yang sedang berjalan. Bundel yang menyertakan `package-lock.json` dipasang dengan `npm ci --omit=dev`; pemasang menolak setiap perubahan pada lock tersebut sebelum menerbitkan direktori kandidat. Bundel lama tanpa lock mempertahankan jalur pemasangannya, tetapi versi dependensi transitifnya tidak dibekukan. Sertakan dan validasikan lock saat menyiapkan peluncuran armada yang dapat diulang.

Pemasangan dan aktivasi adalah hal yang terpisah. Pemasangan memverifikasi hash arsip, memasang ke direktori saudara (*sibling*) yang baru, mengeksekusi CLI-nya, dan mencatat pohon dependensi yang dihasilkan. Penggunaan kembali versi tersebut memverifikasi tanda terima pemasangan lengkapnya. Ini tidak memperbaiki rilis yang sedang berjalan di tempat (*in place*). Dependensi native harus dibangun dan diuji terhadap OS, arsitektur, dan runtime Node target; runtime beku macOS bukanlah bundel Linux.

Daemon yang masih memiliki proses aplikasi memerlukan restart terkontrol untuk pembaruan node penuh. Rekam terlebih dahulu inventaris pasti aplikasi yang sedang berjalan dan berhenti, kebijakan boot proyek, versi framework saat ini, unit layanan, state privat, dan antrean replikasi. Setiap aplikasi harus menyatakan apakah dependensinya independen atau menyediakan kontrak pengikatan framework yang dapat dibalik. Verifikasi baik pengikatan kandidat maupun pemulihan pengikatan sebelumnya pada salinan terisolasi sebelum pemeliharaan. Pertahankan rilis aplikasi, kredensial, dan data selama rollback; jangan pernah memulihkan basis data replikasi lama menimpa entri yang dikumpulkan setelah pencadangan.

Sebelum aktivasi, Omnitron membaca deklarasi bootstrap di disk dari aplikasi yang sebelumnya online menggunakan pembaca terisolasi milik kandidat, eksekusi Node yang melayani, argumen preload, direktori kerja, dan environment privat. Pembacaan yang gagal menolak transisi sebelum proses apa pun dihentikan atau dependensi diikat ulang; CLI dan Console menerima kegagalan pembaruan yang sama. Environment tetap berada di node dan tidak ditulis ke dalam inventaris atau tanda terima pemulihan. Jalur bootstrap yang identik diperiksa sekali, aplikasi offline tidak diimpor, dan aplikasi klasik tetap tercakup oleh kontrak pengikatan dan kesehatannya. Pembacaan ini memiliki batas waktu total dua menit. Hal ini memvalidasi loader terhadap pengikatan aplikasi saat ini; ini tidak menggantikan pengujian pengikatan kandidat pada salinan terisolasi.

Pembacaan deklarasi tidak mengimpor setiap modul worker. Sebelum mengalihkan runtime aplikasi yang terisolasi atau dipin, verifikasi graf dependensi npm fisiknya secara lengkap beserta hash paket dan addon native. Dependensi yang dideklarasikan sebagai `process`, `buffer`, atau `events` adalah paket npm meskipun Node memiliki modul bawaan (*builtin*) dengan nama yang sama; manifes yang menggantikan paket tersebut dengan modul bawaan dapat lolos pemeriksaan hash namun gagal saat mengimpor jalur seperti `process/`. Simpan verifikator dan snapshot dependensi setiap pendaftaran bersama artefaknya, dan tolak snapshot yang tidak lengkap sebelum menghentikan aplikasi.

Perbarui satu node dalam satu waktu. Verifikasi kesehatan setiap aplikasi yang sebelumnya berjalan, autentikasi RPC, dan progres replikasi sebelum berpindah ke node berikutnya. Daemon yang sekadar berjalan saja tidak memenuhi pemeriksaan ini. [Alur kerja serah terima backend](./backend-handoff.md) baru tersedia setelah transisi pemilik residen yang disiapkan secara terpisah; pembaruan bundel normal tidak mengubah kepemilikan proses atau akun sistem secara diam-diam.

### Pembaruan bergulir dan penggantian basis data {#rolling-upgrades-and-database-replacement}

Perbarui master dan node secara independen. Master baru melampirkan tanda terima berversi dengan `committedIds` dan `discardedIds`; node lama mengabaikan bidang tambahan tersebut. Node baru tetap menerima pengakuan (*acknowledgement*) lama dan mencatatnya sebagai tidak terverifikasi. Worker yang hanya melakukan push ke penerima kustom perlu mendukung pull terautentikasi sebelum memperbarui pengontrolnya. Periksa status mesh yang baru dan tanda terima baru sebelum melanjutkan peluncuran.

ID tertunda (*pending IDs*) yang sudah ada tetap tidak berubah selama migrasi SQLite. Entri yang baru ditambahkan menggunakan epoch buffer acak yang persisten dan urutan pada jaringan (*wire*). Oleh karena itu, basis data lokal yang baru tidak dapat bertabrakan dengan ID basis data sebelumnya di buku besar (*ledger*) master. Tanda terima dari epoch lain akan ditolak. Memulihkan snapshot basis data tidak setara dengan membuat basis data baru: pulihkan seluruh state-nya secara bersamaan dan koordinasikan pemutaran ulang (*replay*) dengan master. Jangan menyalin tabel atau mereset urutan secara manual.

Bukti SQLite menggunakan runner migrasi publik Omnitron, yang didukung oleh Titan dan Kysera. Perubahan skema dan riwayat migrasi di-commit bersama-sama. Migrasi ini bersifat aditif dan tidak memiliki rollback otomatis yang destruktif. Master yang lebih lama dapat mengakui batch node baru, tetapi tanda terimanya tetap tidak terverifikasi. Setelah sebuah node mulai memancarkan ID berkualifikasi epoch (*epoch-qualified IDs*), menurunkan versi binernya memerlukan rencana kompatibilitas yang eksplisit: produsen yang lebih lama akan kembali ke ID numerik dan dapat mengirim ulang entri yang tertunda di bawah kunci buku besar yang berbeda. Pemeriksaan kompatibilitas backend mencakup registri migrasi master maupun node lokal. Migrasi master `014_replication_receipts` menandai hasil historis sebagai tidak terverifikasi karena pembuangan (*discard*) sebelumnya tidak dapat disimpulkan secara andal. Buku besar deduplikasi memiliki jendela retensi; ia bukanlah arsip *exactly-once* tanpa batas.

## Mengirimkan pembaruan sistem Linux {#linux-system-delivery}

Host Linux yang terdaftar dapat menerima operator yang telah memenuhi kualifikasi
dan rencana host sementara layanannya yang sedang berjalan tetap aktif. Perlakukan
pengiriman dan aktivasi sebagai persetujuan yang terpisah. Gunakan akun administrator
serta simpan ID kotak masuk asli, digest manifes, dan tinjauan untuk setiap host.

| Tahap | Perintah | Bukti yang perlu disimpan |
| --- | --- | --- |
| Identifikasi host | `omnitron fleet rollout delivery-recipient <node>` | Pendaftaran administratif yang disematkan. Perintah ini membaca catatan pengontrol tanpa menghubungi node. |
| Terima arsip penerima | `omnitron fleet rollout import-receiver-catalog <directory>` | Tinjauan katalog lokal dari arsip asli dan bukti kualifikasi independen. |
| Ikat penerima | `omnitron fleet rollout import-receiver <binding>` | ID kotak masuk lokal dan manifes untuk penerima yang dipilih. |
| Pasang penerima | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` mengembalikan sebuah digest. `install` dan `inspect` memerlukan digest tersebut beserta manifes aslinya. Pemasangan tidak mengubah pilihan runtime yang sedang berlaku. |
| Impor operator atau rencana | `omnitron fleet rollout delivery-import <binding>` | Kotak masuk lokal dan manifes terpisah untuk setiap pengiriman. |
| Kirimkan input | `omnitron fleet rollout delivery <operation> <inboxId>` | Simpan digest penerima dari `review`. Gunakan digest tersebut untuk `operator` atau `plan`, serta untuk `inbox-status` atau `inspect` di kemudian hari. |
| Tinjau peralihan | `omnitron fleet rollout system-transition prepare <inboxId>` | Gunakan kotak masuk **plan**, manifesnya, tinjauan penerima, dan revisi pilihan bawaan (*native*). Periksa daftar stack serta jumlah aplikasi dan kontainer yang dikembalikan sebelum menyetujui. |

Daftar di atas merupakan nama perintah. Gunakan `--help` pada CLI yang disematkan
untuk melihat input yang diperlukan. Hanya perintah `apply` pada transisi yang dapat
meminta peralihan yang telah ditinjau. Baik `apply` maupun `recover` memerlukan
digest persiapan asli pada `--review`, selain digest penerima pada
`--recipient-review`.

**Jika balasan hilang**, pertahankan kotak masuk yang sama. Untuk pemasangan
penerima, gunakan `receiver inspect`. Untuk pengiriman pasif, bandingkan
`delivery inbox-status` dengan `delivery inspect`. Untuk transisi, periksa tanda
terima (*receipt*) instans asli dan operator sebelum mempertimbangkan pemulihan.
Mengirim permintaan apply lain dapat mengganggu peralihan yang sudah berlangsung.

### Saat host mengambil alih {#linux-host-operations}

Pada penerima, `omnitron service system-delivery` memeriksa endpoint yang
terdaftar, akun, dan instans fisik sebelum menerima berkas.
`omnitron service system-transition` mengawasi transisi pasangan systemd yang
telah ditinjau. Rekonsiliasi sisi host dapat memeriksa operasi yang terganggu.
Boot maju (*forward boot*) setelah penggantian eksternal memerlukan digest
`review-forward` yang terpisah. `omnitron service system-transition-worker`
adalah worker tersembunyi yang diluncurkan oleh mekanisme transisi. Jangan
memanggilnya secara manual.

Lihat [panduan peningkatan host 0.4.40](https://github.com/omnitron-dev/omni/blob/v0.4.40/apps/omnitron/HOST-UPGRADES.md)
untuk input kualifikasi, ketentuan penerimaan, dan prosedur pemulihan.

## Pola multi-wilayah {#multi-region-patterns}

Gunakan ID klaster dan basis data otoritas yang berbeda untuk setiap wilayah
independen. Satu bidang kontrol lintas wilayah mengharuskan setiap peserta
mencapai primary yang dapat ditulis (*writable primary*) dalam batas anggaran
lease-nya. Node yang dikelola secara independen dapat menggunakan inventaris
fleet dan replikasi tanpa mendaftar ke dalam klaster.

## Hilangnya konektivitas dan failover basis data {#connectivity-loss-and-database-failover}

Pengontrol yang terpartisi kehilangan otoritas yang dapat digunakan saat
perpanjangan gagal atau tenggat waktu lokal terlewati. Worker yang tidak dapat
membaca primary otoritatif akan menolak efek penghentian baru. Standby yang
hanya dapat dibaca tidak dapat mengotorisasi penghentian. Setelah pemulihan
basis data, bandingkan riwayat lease yang dipulihkan dengan epoch yang diterima
oleh penerima. Epoch yang lebih lama atau inkarnasi yang bertentangan pada
epoch yang sama memerlukan rekonsiliasi. Pertahankan pemilik aplikasi yang ada
dan periksa tanda terima node sebelum mencoba ulang operasi yang baru berjalan
sebagian.

## Operasi {#operations}

| Tujuan | Perintah |
| ---- | ------- |
| Periksa status klaster | `omnitron cluster status` |
| Lepaskan kepemimpinan saat ini (administrator) | `omnitron cluster step-down` |
| Daftarkan node | `omnitron node add --name N --host H ...` |
| Periksa semua node | `omnitron node check` |
| Kuras (*drain*) sebuah node | `omnitron --json` lalu `OmnitronFleet.drainNode` (belum ada pintasan CLI) |
| Konektivitas per node | `omnitron node check <id>` |
| Status fleet | `omnitron fleet status` |
| Kesehatan fleet | `omnitron fleet health` |
| Metrik fleet | `omnitron fleet metrics` |

## Anti-pola {#anti-patterns}

- **Memperlakukan leader yang teramati sebagai otorisasi untuk efek di kemudian waktu.**
  Wajibkan epoch terkini pada transaksi basis data atau penerima jarak jauh.
- **Basis data independen untuk pengontrol dalam satu namespace koordinasi.**
  Semua kandidat harus menggunakan satu otoritas yang dapat ditulis yang
  pemulihannya mempertahankan epoch.
- **Mencampur pemungutan suara peer lama dengan lease PostgreSQL.** Transisikan
  semua peserta yang aktif melalui rencana yang telah ditinjau sebelum menerima
  pekerjaan terkoordinasi.
- **Menghapus baris lease yang kedaluwarsa.** Tindakan ini mereset epoch fencing;
  lepaskan kepemilikan tanpa menghapus riwayatnya.
- **Waktu tunggu pool/lock tanpa batas.** Konfigurasikan tenggat waktu akuisisi
  pool yang terbatas; operasi lease sudah membatasi pernyataan SQL dan waktu
  tunggu lock.
- **Memperlakukan `OmnitronSync` sebagai RPC latensi rendah.** Layanan ini
  merupakan replikasi batch dengan irama penarikan master nominal 15 detik.
  Untuk koordinasi lintas daemon secara waktu nyata (*real-time*), gunakan RPC
  langsung ke layanan terkait.
- **Mengedit `state.json` milik slave dan mengharapkannya menyebar.** Slave
  berada di hilir konfigurasi master. Suntingan akan ditimpa pada sinkronisasi
  berikutnya.

## Lihat juga {#see-also}

- [Arsitektur](./architecture.md#cluster-subsystem) — tempat klaster
  berperan
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [Referensi layanan](./services-reference.md) — `OmnitronFleet`,
  `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [Daemon](./daemon.md#daemon-configuration) — kolom konfigurasi klaster

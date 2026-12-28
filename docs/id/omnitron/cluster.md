---
sidebar_position: 9
id: "id/omnitron/cluster"
slug: "/id/docs/omnitron/cluster"
title: "Klaster + Fleet"
description: "Omnitron multi-node — pemilihan leader, replikasi state, operasi fleet."
locale: "id"
canonicalId: "omnitron/cluster"
canonicalSha256: "77271699e9f22892"
---

# Klaster + fleet {#cluster-fleet}

Ketika Anda menjalankan Omnitron di lebih dari satu node, dua subsistem
mengoordinasikannya: **klaster** (pemilihan leader, konsistensi
control-plane) dan **fleet** (inventaris node, kueri lintas node).

Halaman ini membahas keduanya. Operator node tunggal dapat melewati bagian ini — tidak ada
satu pun dari fitur ini yang berjalan tanpa `cluster.enabled: true` atau node fleet
yang terdaftar.

Diverifikasi terhadap `apps/omnitron/src/cluster/` dan
`apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts`.

Untuk pengenalan visual mengenai owner, guardian, topologi node, dan terminologi Console,
mulailah dengan [panduan arsitektur](./architecture.md).

## Dua peran, dua lapisan {#two-roles-two-layers}

| Lapisan | Konsep | ID layanan |
| ------- | ------ | ---------- |
| Klaster | Leader / follower di antara sekumpulan kecil daemon | `OmnitronCluster` |
| Fleet | Inventaris node, operasi fleet lintas node | `OmnitronFleet`, `OmnitronNodes` |
| Sinkronisasi state | Replikasi batch daemon-ke-daemon | `OmnitronSync` |

Daemon dalam `role: master` adalah control plane. Daemon dalam
`role: slave` berjalan secara otonom dan melakukan sinkronisasi kembali ke master melalui
`OmnitronSync`. Koordinasi klaster opsional mengamati pemegang lease basis data saat ini melalui
`OmnitronCluster`; hal ini tidak secara otomatis mengalihkan kepemilikan aplikasi.

## Kapan menggunakan yang mana {#when-to-use-what}

| Pengaturan | Gunakan |
| ---------- | ------- |
| Mesin tunggal, tidak memerlukan HA | Tidak keduanya — default `role: master`, tanpa klaster |
| Banyak mesin, tanpa konsep leader (setiap daemon independen) | Fleet — daftarkan node, jalankan kueri lintas node |
| Beberapa pengontrol yang memerlukan pengamatan otoritas bersama | Koordinasi lease PostgreSQL opsional; efek eksternal tetap memerlukan fencing penerima |
| Multi-wilayah dengan edge otonom yang melakukan sinkronisasi ke master pusat | Pola peran Fleet + master-slave (tidak memerlukan klaster) |

## Koordinasi otoritatif PostgreSQL {#postgresql-authoritative-coordination}

`LeaderElection` kini menggunakan penyedia opsional
`@omnitron-dev/titan-database/coordination`. Sebuah baris di
`titan_database_leases` mencatat identitas pengontrol, inkarnasi baru untuk
setiap masa hidup proses, epoch desimal yang tahan lama, dan waktu kedaluwarsa yang diukur oleh PostgreSQL.
Migrasi `016_cluster_lease` membuat tabel ini melalui fasad migrasi Omnitron.
Penyedia tidak membuat tabel saat startup.

Hal ini menggantikan implementasi peer-election sebelumnya. `requestVote` dan
`leaderHeartbeat` tidak lagi menjadi metode RPC. Pemanggil jarak jauh tidak dapat mengumumkan dirinya sendiri
sebagai leader, mengubah term, atau menekan pemilihan. Semua metode RPC klaster yang tersisa
memerlukan otoritas terautentikasi.

Akuisisi dan pembaruan melakukan commit secara sinkron. Para pesaing melakukan serialisasi melalui
baris basis data yang sama; melepaskan lease tetap mempertahankan epoch alih-alih menghapusnya.
Pemilik baru menerima epoch yang lebih tinggi. Grant yang kedaluwarsa tidak dapat diperbarui, dan pemilik lama
tidak dapat melepaskan lease milik penerusnya. String desimal mempertahankan nilai epoch di atas
rentang integer aman JavaScript.

PostgreSQL menyediakan [penyisipan sadar-konflik](https://www.postgresql.org/docs/current/sql-insert.html),
[penguncian baris](https://www.postgresql.org/docs/current/explicit-locking.html), dan
[jam basis data](https://www.postgresql.org/docs/current/functions-datetime.html).
Semua pesaing harus menggunakan basis data writable yang sama. Kebijakan pemulihan/failover-nya
harus mempertahankan epoch yang telah di-commit. Ini adalah koordinasi berbasis basis data, bukan
kuorum Raft independen atau log perintah Omnitron yang direplikasi.

### Otoritas dan fencing efek {#authority-and-effect-fencing}

Sebuah worker hanya mengizinkan penghentian stack terkelola setelah memverifikasi tanda tangan Ed25519
pengontrol dan membaca lease saat ini pada primary PostgreSQL yang writable. Rencana yang
ditandatangani mengikat klaster dan node yang terdaftar, proyek dan stack sumber, revisi
pemilik, generasi aplikasi, ID kontainer yang imutabel, dan waktu kedaluwarsa. Worker
mengingat epoch tertinggi yang diterima dalam state tahan lamanya. Worker memeriksa otoritas
lagi di antara penghentian aplikasi, penghentian infrastruktur, dan penghapusan kontainer.
Lease yang hilang dapat menyisakan penghentian parsial. Periksa hasil per node dan dapatkan rencana
baru dari leader saat ini sebelum melanjutkan. Pekerjaan yang diizinkan sebelum pengalihan dapat
diselesaikan. Node yang tidak dapat dijangkau tetap berstatus belum terkonfirmasi.

Gunakan `PostgresLeaseStore.withLease` untuk efek di dalam transaksi PostgreSQL yang sama.
Protokol penerima mendukung `stack.stop` dan `stack.resume-installed`.
Pemulihan mengikat penghentian node terakhir, generasi aplikasi, rilis yang dipertahankan, konfigurasi
peluncuran, dan penempatan ke operasi baru yang ditandatangani. Setiap node memeriksa lease aktif
sebelum membuka pemiliknya dan sebelum mengirimkan setiap peluncuran. Peluncuran yang sudah
diizinkan dapat selesai melintasi pengalihan kepemimpinan. Peluncuran berikutnya memerlukan otoritas
saat ini. Rencana pemulihan memiliki jendela izin lima menit. Deployment baru dan penyediaan infrastruktur memerlukan adaptor penerima
terpisah. Lihat [Lanjutkan aplikasi terpasang](./projects.md#resume-installed-applications). Failover stateful juga
memerlukan fence yang ditegakkan oleh layanan data. Lihat [gerbang pengiriman](./release-readiness.md).

Pengontrol membatasi kesegaran lokal **sebelum** permintaan basis datanya, menggunakan
waktu monotonik dan penjaga kedaluwarsa wall-clock untuk penangguhan host. Balasan yang tertunda
tidak dapat memulai masa hidup penuh yang baru. Kegagalan basis data, pembaruan yang hilang, atau konfirmasi
yang kedaluwarsa menjadikan pengontrol sebagai follower. Permintaan yang tertunda tidak dapat menghidupkannya kembali
setelah shutdown atau step-down yang diminta operator.

### Mendaftarkan pengontrol atau worker {#enroll-a-controller-or-worker}

Terapkan migrasi Omnitron `016_cluster_lease` ke basis data otoritas bersama.
Konfigurasikan lingkungan layanan daemon dengan `OMNITRON_CLUSTER_DATABASE_URL`.
Berikan pengontrol izin `SELECT`, `INSERT`, dan `UPDATE` pada `titan_database_leases`.
Worker hanya memerlukan `SELECT`. Koneksi jarak jauh memerlukan `sslmode=verify-full`.
Gunakan kebijakan failover basis data yang mempertahankan penulisan lease yang telah diakui.

Atur bidang berikut di `$OMNITRON_HOME/config.json` pribadi milik instans.
Gunakan ID klaster yang sama di seluruh peserta dan ID penerima yang unik serta stabil per
instalasi. Sematkan `nodeId` yang cocok untuk setiap target di topologi stack-nya. Alamat node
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
heartbeat. Pengontrol juga memerlukan identitas fleet lokal untuk pemilihan. Pendaftaran
tahan lama milik worker akan menolak konfigurasi yang hilang atau identitas yang berbeda saat restart.
Fleet dengan pengontrol tunggal biasa dapat menggunakan mode nonaktif default.

## Layanan RPC `OmnitronCluster` {#omnitroncluster-rpc-service}

| Metode | Autentikasi | Efek |
| ------ | ----------- | ---- |
| `getClusterState()` | viewer/operator/admin atau layanan control-plane | Koordinasi, alasan otoritas, epoch, leader yang teramati, dan kesegaran lease |
| `stepDown()` | administrator | Turunkan peringkat secara lokal, lepaskan epoch ini, dan tunggu satu interval lease sebelum bersaing lagi |
| `isLeader()` | viewer/operator/admin atau layanan control-plane | Apakah pengontrol ini saat ini memiliki grant segar yang terkonfirmasi |

```bash
omnitron cluster status
omnitron cluster step-down
```

Status mencakup `coordination: 'postgres-lease'`, `authority`, `reason`,
`leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'`, dan
operasi penerima yang didukung oleh backend ini di `fencedOperations`.
Gunakan `omnitron --json cluster status` dalam otomatisasi. `participant` membedakan
pengontrol, worker terdaftar, dan daemon mandiri. Worker melaporkan identitas
terdaftarnya. Peer lama tanpa layanan diagnostik menghasilkan partisipasi tidak diketahui
dan status keluar CLI bukan nol. Preflight pemulihan memeriksa kapabilitas pemilik proses
dan bukti yang dipertahankan secara terpisah.
`term` adalah string epoch desimal, atau `null` ketika tidak ada otoritas yang teramati.
Pengamatan yang kedaluwarsa tidak memiliki `leaderId`. Bidang `votedFor` sebelumnya telah dihapus.
CLI melaporkan otoritas dan alasan yang sama seperti yang dikembalikan ke diagnostik node Console.

Jika pelepasan lease tidak dapat dikonfirmasi, step-down melaporkan kegagalan; pengontrol
lokal tetap diturunkan peringkatnya dan lease basis data kedaluwarsa secara normal. Ia tidak pernah
mengklaim bahwa pengontrol lain telah mengambil alih. Shutdown proses juga
membatalkan hasil akuisisi/pembaruan yang tertunda sebelum melepaskan otoritas.

### Batas pembaruan {#upgrade-boundary}

Siapkan ekspansi skema aditif dan pertahankan artefak rollback terverifikasi
sebelum mengganti backend. Proses master/slave yang ada tidak perlu mengaktifkan koordinasi
klaster. Jangan mencampur pengontrol peer-election lama dan pengontrol lease
dalam control plane yang diaktifkan: nonaktifkan pemilihan lama pada semua
pesertanya sebelum mengizinkan mode koordinasi baru. Perubahan ini saja
tidak mengalihkan beban kerja yang berjalan maupun membuktikan keamanan failover stateful.

## Sinkronisasi konfigurasi — `ConfigSyncService` {#config-sync--configsyncservice}

Daemon membuat pelacak hash konfigurasi ketika startup klaster berhasil pada pengontrol.
Pelacak mengekspos pembantu perbandingan dan sinkronisasi. Distribusi otomatis
file ekosistem antar pengontrol tidak dihubungkan ke startup daemon. Sediakan
deklarasi yang telah ditinjau di setiap pengontrol secara independen.

## Layanan RPC `OmnitronFleet` — inventaris node {#omnitronfleet-rpc-service--node-inventory}

Berbeda dengan klaster. Fleet adalah sekumpulan node terdaftar mana pun;
node-node tersebut tidak memerlukan pemilihan leader.

| Metode | Autentikasi | Efek |
| ------ | ----------- | ---- |
| `listNodes()` | viewer | Semua node fleet terdaftar |
| `getNode({nodeId})` | viewer | Satu node berdasarkan id |
| `getSummary()` | viewer | Kesehatan agregat, jumlah |
| `registerNode(registration)` | operator | Tambahkan node ke fleet |
| `removeNode({nodeId})` | operator | Hapus |
| `setRole({nodeId, role})` | operator | Promosikan / turunkan peringkat |
| `drainNode({nodeId})` | operator | Kuras beban kerja dari node ini |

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

Penjadwal master memperbarui baris terdaftarnya sendiri pada interval pemeriksaan kesehatan yang dikonfigurasi. Kesehatan dan konektivitas jarak jauh berasal dari pemeriksaan terhadap node terdaftar dan pengamatan mesh terautentikasi. Pemanggil tidak dapat memperbarui keaktifan node sembarang dengan memberikan ID-nya.

Ambang batas deteksi offline fleet didorong oleh
`DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs`
(default `90_000 ms`).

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
riwayat kesehatan yang dikelompokkan ke dalam segmen waktu. Webapp menggunakan
ini untuk bilah ketersediaan hijau/kuning/merah.

| Parameter | Default (metode RPC) |
| --------- | -------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (5 menit per bucket) |

Setiap bucket melaporkan uptime ping / omnitron sebagai persentase `0.0–1.0`.
(Worker health-monitor milik daemon menyimpan jendela retensi yang lebih panjang — `retentionDays: 90`, `uptimeIntervalMs:
86_400_000` — tetapi pengaturan tersebut mengatur penyimpanan pemeriksaan, bukan penjendelaan
default metode ini.)

## Sinkronisasi status — layanan `OmnitronSync` {#state-sync--omnitronsync-service}

Mekanisme replikasi master-slave. Slave mengumpulkan metrik, log, trace, dan event peringatan secara lokal. Master menarik batch melalui koneksi Netron yang terautentikasi setiap 15 detik, menginjeksikannya, lalu mengonfirmasi ID yang diterima, duplikat, atau dibuang secara eksplisit. Entri yang gagal tetap berstatus tertunda.

| Metode | Efek |
| ------ | ------ |
| `drainBuffer({limit?})` | Sisi slave: tarik data tertunda tanpa menunggu sinkronisasi berkala |
| `ackDrained({ids, receipt?})` | Lepaskan ID secara atomik dan catat hasil committed, discarded, atau unverified |
| `getSyncStatus()` | Byte/usia antrean terukur, riwayat tanda terima tahan lama, progres berkesinambungan, dan kehilangan yang tercatat |

Untuk riwayat yang dipertahankan, gunakan `readUnverifiedMetrics` dan `acknowledgeReconciliation`
melalui [rekonsiliasi controller](#reconcile-historical-metric-receipts).
Metode khusus mesin `issueAlertDrill` dan `inspectAlertDrill` menyediakan
sisi worker untuk [latihan pengiriman peringatan](./observability.md#alert-drill).

### Kredensial koneksi {#connection-credentials}

Untuk node terdaftar, controller selalu membuka tunnel SSH Xec ke daemon dan hanya mengirimkan bearer token-nya ke listener loopback numerik. Port TCP publik yang dapat dijangkau saja hanya mengizinkan probe keaktifan (liveness probe). Dialer mesh bawaan mencetak kredensial `service_role` berdurasi lima menit untuk setiap node. Dialer ini memperbarui kredensial tersebut pada peer Netron yang sama 30 detik sebelum kedaluwarsa, menggabungkan panggilan konkuren dan pembacaan heartbeat. Tunnel SSH dan operasi yang sedang berjalan tetap dipertahankan. Node memeriksa identitas bertanda tangan dan masa berlakunya secara independen pada setiap pemanggilan.

Pembaruan kredensial memiliki batas waktu sepuluh detik. Kegagalan akan mencegah pengiriman operasi yang menunggu dan menyambung ulang dengan kredensial baru; hal ini tidak memutar ulang mutasi aplikasi. Tanda tangan yang ditolak akan menghapus cache secret penandatanganan node, sedangkan timeout transport tidak menganggap secret tersebut salah. Status mesh mengekspos `credentialExpiresAt`, `credentialRefreshedAt`, dan `lastCredentialError`, tanpa materi kredensial. CLI dan Console membedakan identitas yang kedaluwarsa dari koneksi terautentikasi yang sehat.

Perbarui master sebelum node saat menerapkan kedaluwarsa token per panggilan: master versi lama tidak dapat memperbarui identitas peer yang sudah diterima. Dialer kustom dapat menyediakan `refreshCredential` dan `expiresAt`; kredensial yang tidak dapat diperbarui memerlukan koneksi baru setelah kedaluwarsa. Koneksi polos tanpa autentikasi dapat melakukan probe keaktifan tetapi tidak dapat melakukan replikasi.

Autentikasi mesh mengharuskan daemon jarak jauh mengonfirmasi principal `service_role` dengan masa berlaku terbatas. Ping membuktikan keterjangkauan. Membaca versi rilis untuk admisi, melakukan polling outbox, dan mengeluarkan perintah semuanya memerlukan peer yang terautentikasi. Beberapa ID node terdaftar yang mengarah ke alamat daemon yang sama membuat alamat tersebut tidak tersedia untuk kontrol hingga pendaftarannya tidak ambigu.

Deployment stack menggunakan host daemon terdaftar, port, dan ID node opsional yang sama dengan mesh. Kegagalan registri atau trust-store menghentikan deployment sebelum pengiriman SSH.

Untuk bootstrap SSH, bandingkan sidik jari host yang teramati dengan salinan yang dipercaya secara independen sebelum menyetujuinya. Otomatisasi menggunakan pin terdaftar untuk host, port SSH, dan pengguna yang persis sama. Tanpa pin, Xec memerlukan entri yang cocok dan sudah ada di `known_hosts` akun controller. Mesin baru memerlukan keputusan kepercayaan eksplisit sebelum dapat menerima kredensial. [Periksa dan setujui kunci host.](./terminal.md#verify-the-host-before-connecting)

### Konfigurasi sinkronisasi — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:  number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?: number;     // 1_000 entries when a drain request omits its limit
}
```

Dirancang untuk replikasi **eventually consistent**:
- Slave menyangga (buffer) kategori data yang diaktifkan dalam SQLite WAL lokal dengan `synchronous=FULL`. Anggaran byte yang dikonfigurasi dapat mengeluarkan entri tertua yang belum terkirim; kehilangan ini dicatat.
- Penarikan oleh master dilanjutkan setelah penyambungan ulang yang terautentikasi; entri yang gagal tetap berada di buffer.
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

Jika master offline, aplikasi slave tetap berjalan secara independen. Replikasi
menyimpan data hingga batas anggaran buffer yang dikonfigurasi. Saat master kembali online,
data yang tertunda dikuras pada sapuan berikutnya; statusnya juga menyimpan bukti atas kehilangan apa pun.

### Membaca koneksi, backlog, dan pengiriman secara terpisah {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` dan detail node Console menggunakan interpretasi yang sama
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

Saluran RPC yang terhubung membuktikan keterjangkauan, bukan replikasi. Status terbaru
diperlukan sebelum master melaporkan progres. Antrean yang kosong berarti sudah terkuras;
konfirmasi baru-baru ini dengan antrean yang masih muda berarti terus mengikuti. Data tertunda yang sudah lama berarti sedang mengejar,
dan antrean tanpa konfirmasi baru-baru ini berarti tertinggal. Durasi diukur
pada node sumber sehingga selisih jam host tidak memicu jeda palsu.

Node baru melaporkan jumlah byte payload UTF-8 yang persis. `bufferSize` mencakup payload yang tertunda;
`retainedBufferSize` juga menyertakan entri yang telah dilepaskan dan menunggu retensi. Keduanya
bukan ukuran sistem file SQLite, indeks, maupun WAL-nya. Sebuah singleton yang dipelihara oleh
trigger transaksional ditambah pencarian terindeks menyediakan status tanpa memindai
seluruh antrean pada setiap polling. Skema lama menggunakan fallback terukur.

Objek `evidence` opsional bertahan melewati penggantian daemon dan retensi normal:

| Kolom | Arti |
| ----- | ------- |
| `epoch`, `since`, `firstTrackedId` | Cakupan riwayat yang tercatat; tidak ada jaminan yang disimpulkan untuk data sebelumnya |
| `producedThrough` | Urutan lokal tertinggi yang dihasilkan dalam buffer ini |
| `releasedThrough` | Urutan berkesinambungan yang tidak lagi tertunda; dapat mencakup pembuangan atau penggusuran |
| `committedThrough` | Tanda terima payload tahan lama yang berkesinambungan dari `firstTrackedId`; berhenti pada entri yang tertunda, belum terverifikasi, atau hilang |
| `committedRows` | Entri yang dikonfirmasi oleh commit database awal atau rekonsiliasi terikat payload berikutnya |
| `discardedRows` | Entri yang ditolak secara permanen dan dilepaskan setelah penolakan dicatat |
| `unverifiedRows` | Entri yang dilepaskan tanpa bukti payload yang tahan lama |
| `evictedRows` | Entri yang belum terkirim yang dihapus oleh batas buffer lokal |
| `lastCommittedAt`, `lastLossAt` | Timestamp yang disimpan untuk commit yang terkonfirmasi dan kehilangan yang diketahui |
| `reconciliation` | `verifiedRows`, `restoredRows`, `lastReconciledAt` berikutnya dan cakupan bukti (`master` atau `source`) |

Hitungan `unverifiedRows` bernilai nol mencakup epoch yang tercatat ini sejak `firstTrackedId`.
Baris buffer yang lebih lama dapat memiliki `syncOutcome = NULL` karena penerimanya lebih dulu ada sebelum
pencatatan tanda terima. Ketiadaan tersebut tidak membuktikan persistensi maupun kehilangan;
baris-baris itu berada di luar batas rekonsiliasi ini dan tidak disertifikasi secara diam-diam.

Kolom urutan ini bertipe string untuk menjaga presisi bilangan bulat. Batas
sebelum entri terlacak pertama berarti belum ada tanda terima berkesinambungan yang terbukti.
Penghitung berlaku untuk epoch pelacakan yang dinyatakan. Kehilangan tetap terlihat meskipun
antrean menjadi kosong; restart atau siklus retensi tidak boleh menghapusnya.

Master menyimpan hasil setiap tanda terima dalam transaksi yang sama dengan datanya.
Balasan yang hilang dan batch yang diulang tetap mempertahankan hasil tersebut: pembuangan sebelumnya tidak pernah
menjadi duplikat yang di-commit. Jika pencatatan pembuangan gagal, sumber tetap membiarkan
entri tersebut tertunda. Mulai dari migrasi `015_persistent_metrics`, metrik
ditulis melalui adaptor PostgreSQL Titan dalam transaksi yang sama. Oleh karena itu,
tanda terima yang berhasil membuktikan bahwa payload maupun entri buku besarnya telah di-commit.
Timestamp pengukuran asli dan node sumber yang terautentikasi tetap dipertahankan.

Pada daemon slave yang telah diperbarui, adaptor SQLite Titan menulis riwayat grafik dan
outbox replikasi dalam satu transaksi. Penulisan outbox yang gagal akan membatalkan keduanya;
percobaan ulang dengan ID sampel yang sama tidak akan mengantrekan duplikat. Ini menggantikan
watermark polling yang dapat melewatkan sampel yang tertunda. Retensi grafik tidak pernah menghapus
entri outbox yang belum terkirim.

`unverifiedRows` historis tidak secara otomatis dipromosikan oleh pembaruan (upgrade). Tujuan
dalam memori versi lama mungkin telah menerima nilai tanpa menyimpan sampel aslinya
secara persisten. Node lama dapat langsung menerima tanda terima tahan lama yang baru, tetapi memerlukan
pembaruan backend tersendiri untuk mendapatkan outbox lokal atomik. Batas buffer dan penghitung kehilangan
yang diketahui tetap berlaku; lihat [diagnostik persistensi metrik](./observability.md#metric-persistence-and-confirmation).

### Rekonsiliasi tanda terima metrik historis {#reconcile-historical-metric-receipts}

Gunakan `omnitron --json node reconcile <node>` untuk memeriksa entri metrik yang dipertahankan
dan telah dilepaskan. Tambahkan `--restore` jika perbaikan riwayat yang teridentifikasi memang dimaksudkan.
Halaman dibatasi oleh jumlah entri dan byte, menetapkan epoch/batas sumber, serta mengembalikan
kursor keyset. Pengumpulan dan replikasi normal tetap berjalan secara independen.

Sampel hanya cocok jika nama metrik, aplikasi, node sumber, label,
timestamp asli, dan nilainya cocok. Grafik yang di-resample bukan sampel sumber yang persis.
Penggunaan ulang identitas dengan konten berbeda akan menggagalkan transaksi. Riwayat yang hilang
dipulihkan menggunakan identitas sampel stabil dan adaptor PostgreSQL Titan yang sama seperti
ingesti normal. Memulihkan titik lama tidak menggantikan nilai gauge terbaru.

Jurnal `sync_reconciliations` milik master mencatat bukti `present` atau `restored` baru,
hash payload, identitas sampel, epoch sumber, hasil buku besar asli,
ID tanda terima, dan waktu verifikasi. Sampel yang dipulihkan, bukti, dan penghitung ringkasan
di-commit bersama-sama. Klaim `sync_ingested` asli tetap dipertahankan: perbaikan saat ini
tidak membuktikan bahwa penerima lama telah melakukan commit data pada pengiriman aslinya.

Pada sumber, bukti harus cocok dengan payload imutabel dan epoch yang masih dipertahankan.
Jurnalnya, pengurangan `unverifiedRows`, dan penambahan `committedRows`
di-commit dalam satu transaksi SQLite WAL/FULL. Konfirmasi memesan
penulis (writer) SQLite sebelum membaca snapshot sumber, sehingga ingesti langsung yang konkuren
tidak dapat membatalkan peningkatan baca-ke-tulis yang ditangguhkan. `syncOutcome` dan `syncedAt` asli
tidak berubah. Halaman yang diulang dan respons yang hilang tidak dapat menghitung atau memulihkan entri
dua kali. Coba ulang kursor yang sama setelah kegagalan; tidak perlu reset antrean atau pemulihan database.
Kategori lain, payload yang dipangkas, entri yang ditolak, konten yang bertentangan,
dan epoch lain tidak dapat disertifikasi oleh jalur pemulihan metrik ini.

Jurnal opsional memiliki riwayat `sync_reconciliation_migrations` ber-checksum tersendiri,
menggunakan runner migrasi publik Omnitron melalui Titan/Kysera. Jurnal ini menambahkan
dua tabel dan membiarkan registri inti tidak berubah. Worker yang telah ditinjau dan dibangun dengan
kode yang sama dapat merekonsiliasi node yang lebih lama di samping daemon yang sedang berjalan, tanpa
mengubah kepemilikan aplikasi atau unit layanan. Sematkan dan verifikasi worker, gunakan
dependensi native node yang ada, dan uji pembukaan ulang databasenya dengan
runtime yang lebih lama terlebih dahulu. CLI normal menggunakan RPC dan tidak pernah memasang worker secara implisit.

Pemulihan mematuhi `monitoring.metrics.historyMaxAge`; data yang sudah di-commit dan hilang
setelah retensi tidak dihidupkan kembali secara diam-diam. Bukti mencatat commit masa lalu, bukan
retensi payload tanpa batas waktu maupun ketersediaan replika/cadangan. Jurnal bukti mempertahankan
hash dan identitas secara independen dari retensi grafik dan antrean, tanpa payload penuh.
Selama masih ada celah historis yang belum terselesaikan atau kehilangan yang tercatat,
batas berkesinambungan bersikap konservatif dan dapat tetap berada di batas sebelumnya. Batas tersebut
hanya maju melampaui ketidakpastian tersebut ketika semua celah telah diselesaikan dan tidak ada kehilangan yang diketahui
tersisa. CLI dan Console membedakan jumlah terverifikasi/terpulihkan dari riwayat yang belum terselesaikan;
jurnal bukti yang tidak dapat dibaca tetap menjadi kesalahan diagnostik eksplisit.

### Riwayat sebelum tanda terima pengiriman {#history-before-delivery-receipts}

Data sebelum `firstTrackedId` tidak memiliki bukti pengiriman tahan lama yang asli.
Perintah `node reconcile` biasa sengaja tetap berada di dalam batas yang
terlacak. Audit riwayat tersimpan yang terpisah dapat memastikan apa yang ada
sekarang tanpa menulis ulang klaim asli atau memundurkan batas tersebut.

Gunakan urutan ini saat memulihkan riwayat lama:

1. Pertahankan snapshot SQLite yang konsisten pada node asalnya sebelum retensi
   antrean menghapus lebih banyak bukti. Inventarisasi snapshot yang lebih lama
   dan cadangan PostgreSQL; kecualikan basis data validasi dan rekaman
   smoke-test sintetis.
2. Verifikasi identitas sumber yang tumpang tindih terhadap keseluruhan kontennya.
   Gabungkan snapshot berulang berdasarkan urutan buffer asli atau UUID log.
   Catat hash file sumber, batas waktu persis, jumlah baris, dan rentang urutan
   yang hilang.
3. Periksa halaman berbatas terhadap tujuan. Metrik harus cocok dengan nama asli,
   nilai, stempel waktu, dan label yang dinormalisasi. Gauge yang diambil sampel
   ulang bukan merupakan pengukuran asli. Log SQLite lama mempertahankan
   milidetik, bukan urutan mikrodetik yang dikirimkan: bandingkan pada presisi
   yang dipertahankan, termasuk semua field terstruktur dan jumlah rekaman yang
   sama.
4. Pulihkan hanya rekaman yang hilang dan memenuhi syarat. `reconcileHistoryPage`
   menggunakan adaptor transaksi PostgreSQL milik Titan; payload, bukti halaman,
   dan penghitung progres melakukan commit bersama dengan pengaturan PostgreSQL
   yang tahan lama. Pertahankan transport terautentikasi, runtime native, serta
   anggaran memori/halaman secara eksplisit pada worker pemeliharaan yang telah
   ditinjau. Daemon tidak pernah menginstal atau mengeksekusinya secara implisit.
5. Ulangi perbandingan konten read-only setelah pemulihan. Pertahankan snapshot
   dan laporan audit, termasuk rentang yang belum terselesaikan atau
   keterbatasan presisi.

File mentah dapat menyediakan event tambahan yang tidak ada dalam snapshot basis
data. Pertahankan file asli di host-nya, termasuk rentang byte tetap untuk file
aktif. Impor hanya rekaman dengan stempel waktu absolut yang dapat dipercaya dan
identitas event yang tidak ambigu. Periksa konten terstruktur lengkap maupun
waktu dan pesan event yang sudah ada sebelum menyisipkan: ketidakcocokan metadata
adalah kasus yang secara eksplisit belum terselesaikan, bukan izin untuk
menambahkan duplikat atau menimpa baris lama. Simpan baris tanpa tanggal dan
rekaman multi-baris yang tidak lengkap sebagai arsip; jumlah baris fisik bukanlah
jumlah event yang hilang.

Tabrakan waktu/pesan hanya dapat diselesaikan dengan bukti identitas tambahan.
Sebagai contoh, dua rekaman siklus hidup yang berdekatan dapat menyebutkan nilai
`workerId` yang berbeda pada milidetik yang sama. Bandingkan baris asli, hash-nya,
dan semua field yang tersimpan sebelum memperlakukannya sebagai dua event. Nilai
metadata yang berbeda saja tidak menentukan apakah event tersebut hilang atau
event yang sama telah ditransformasi.

Catat pemulihan yang telah ditinjau sebagai `HistoryManifest` baru dengan
`resolvesGap`: `sourceId`, `gapIndex`, `gapDigest` (dari `historyGapDigest`),
`evidenceDigest`, dan `explanation` yang ringkas. Referensi harus cocok dengan
sumber yang sudah terverifikasi pada node dan kategori yang sama, dengan jumlah
celah positif yang diketahui sama dengan jumlah yang diharapkan dari sumber baru.
Manifes asli dan bukti halaman tetap tidak berubah. Jumlah yang tidak diketahui,
sidik jari yang berubah, pemulihan yang saling bersaing, dan rekaman kedaluwarsa
tidak dapat menutup celah. Hanya transaksi akhir dengan setiap baris yang
diharapkan dan rantai hash yang benar yang mengekspos bukti pemulihan terpisah.
Ini adalah operasi pemeliharaan yang ditinjau, bukan RPC baru yang menerima flag
resolusi sembarang.

`sync_history_sources` menyimpan manifes yang tidak dapat diubah dan progres;
`sync_history_pages` menyimpan hash halaman berurutan dan hasil commit. Riwayat
migrasi ber-checksum yang terpisah menggunakan runner Omnitron/Titan/Kysera.
Halaman membentuk rantai hash yang digest akhir dan jumlah total barisnya harus
cocok dengan manifes sumber. Respons yang hilang dapat memutar ulang halaman yang
sama; data yang berubah, rantai yang terputus, atau identitas yang bertentangan
akan menggagalkan transaksi. Impor parsial tetap bersifat parsial secara
eksplisit. Ingesti normal, gauge langsung, penghitung sumber, dan kepemilikan
aplikasi tidak terpengaruh.

Periksa cakupan dengan `omnitron node check <node>` atau luaskan **History before
receipts · coverage and gaps** di diagnostik node Console. Keduanya membaca DTO
`history` yang sama: batas waktu sumber, baris yang diperiksa/diharapkan, jumlah
yang ada/dipulihkan, waktu verifikasi, presisi stempel waktu yang dipertahankan,
dan celah eksplisit. Celah yang dipulihkan menampilkan penjelasannya, waktu
verifikasi, dan ID sumber terpisah di bawah `resolved`; celah yang belum
terselesaikan tetap terlihat. Rentang sumber yang terverifikasi tidak
mensertifikasi riwayat sebelumnya. Jumlah baris hilang yang tidak diketahui tetap
tidak diketahui; antrean kosong tidak dapat mengubahnya menjadi nol.

Patuhi kebijakan retensi yang dikonfigurasi selama perbaikan. Pemulihan metrik
menolak titik di luar batas riwayatnya. Log yang hilang di luar batas log yang
dipilih dihitung sebagai `expiredRows` dan tetap berada di arsip sumber yang
dipertahankan; log tersebut tidak disisipkan kembali hanya untuk dipangkas lagi.
Bukti commit menjelaskan audit pada waktu tertentu, bukan retensi permanen untuk
setiap payload. Cadangan basis data dapat membuktikan UUID log yang ada dan konten
lengkapnya secara independen tanpa membuat salinan kedua di tabel langsung.

### Bundel node native yang dapat direproduksi {#reproducible-native-node-bundles}

Siapkan pembaruan daemon native di samping versi yang sedang berjalan. Bundel yang menyertakan `package-lock.json` diinstal dengan `npm ci --omit=dev`; penginstal menolak setiap perubahan pada lock tersebut sebelum menerbitkan direktori kandidat. Bundel lama tanpa lock mempertahankan jalur instalasinya, tetapi versi dependensi transitifnya tidak dibekukan. Sertakan dan validasi lock saat menyiapkan peluncuran armada yang dapat diulang.

Instalasi dan aktivasi bersifat terpisah. Instalasi memverifikasi hash arsip, menginstal ke direktori sejajar yang baru, mengeksekusi CLI-nya, dan mencatat pohon dependensi yang dihasilkan. Penggunaan ulang versi tersebut memverifikasi tanda terima instalasinya secara lengkap. Hal ini tidak memperbaiki rilis yang sedang berjalan di tempat. Dependensi native harus dibangun dan diuji terhadap OS, arsitektur, dan runtime Node target; runtime beku macOS bukanlah bundel Linux.

Daemon yang masih memiliki proses aplikasi memerlukan restart terkontrol untuk pembaruan node penuh. Catat terlebih dahulu inventaris aplikasi yang sedang berjalan dan berhenti secara tepat, kebijakan boot proyek, versi framework saat ini, unit layanan, state privat, dan antrean replikasi. Setiap aplikasi harus mendeklarasikan apakah dependensinya independen atau menyediakan kontrak pengikatan framework yang dapat dibalik. Verifikasi pengikatan kandidat maupun pemulihan pengikatan sebelumnya pada salinan terisolasi sebelum pemeliharaan. Pertahankan rilis aplikasi, kredensial, dan data selama rollback; jangan pernah memulihkan basis data replikasi lama menimpa entri yang dikumpulkan setelah pencadangan.

Sebelum aktivasi, Omnitron membaca deklarasi bootstrap di disk dari aplikasi yang sebelumnya online dengan pembaca terisolasi milik kandidat, executable Node yang melayani, argumen preload, direktori kerja, dan environment privat. Pembacaan yang gagal akan menolak transisi sebelum proses apa pun dihentikan atau dependensi diikat ulang; CLI dan Console menerima kegagalan pembaruan yang sama. Environment tersebut tetap berada di node dan tidak ditulis ke dalam inventaris atau tanda terima pemulihan. Jalur bootstrap yang identik diperiksa satu kali, aplikasi offline tidak diimpor, dan aplikasi klasik tetap tercakup oleh kontrak pengikatan dan kesehatannya. Pembacaan ini memiliki batas waktu total dua menit. Hal ini memvalidasi loader terhadap pengikatan aplikasi saat ini; ini tidak menggantikan pengujian pengikatan kandidat pada salinan terisolasi.

Pembacaan deklarasi tidak mengimpor setiap modul worker. Sebelum beralih ke runtime aplikasi yang terisolasi atau dipatok, verifikasi graf dependensi npm fisiknya secara lengkap beserta hash paket dan addon native. Dependensi yang dideklarasikan sebagai `process`, `buffer`, atau `events` adalah paket npm meskipun Node memiliki modul bawaan dengan nama yang sama; manifes yang menggantinya dengan modul bawaan dapat lolos pemeriksaan hash tetapi gagal pada impor seperti `process/`. Simpan verifikator dan snapshot dependensi setiap pendaftaran bersama artefaknya, dan tolak snapshot yang tidak lengkap sebelum menghentikan aplikasi.

Perbarui satu node dalam satu waktu. Verifikasi kesehatan, autentikasi RPC, dan progres replikasi setiap aplikasi yang sebelumnya berjalan sebelum berpindah ke node berikutnya. Daemon yang berjalan saja tidak memenuhi pemeriksaan ini. [Alur kerja serah terima backend](./backend-handoff.md) baru tersedia setelah transisi pemilik residen disiapkan secara terpisah; pembaruan bundel normal tidak mengubah kepemilikan proses atau akun sistem secara diam-diam.

### Pembaruan bergilir dan penggantian basis data {#rolling-upgrades-and-database-replacement}

Tingkatkan versi master dan node secara independen. Master baru melampirkan tanda
terima berversi dengan `committedIds` dan `discardedIds`; node lama mengabaikan
field tambahan tersebut. Node baru masih menerima pengakuan lama, dan mencatatnya
sebagai tidak terverifikasi. Worker yang hanya melakukan push ke penerima kustom
perlu mendukung pull terautentikasi sebelum meningkatkan versi controller-nya.
Periksa status mesh yang baru dan tanda terima baru sebelum melanjutkan peluncuran.

ID tertunda yang sudah ada tetap tidak berubah selama migrasi SQLite. Entri yang
baru ditambahkan menggunakan epoch buffer acak persisten dan urutan pada
transmisi. Oleh karena itu, basis data lokal yang baru tidak dapat bertabrakan
dengan ID basis data sebelumnya di buku besar master. Tanda terima dari epoch
lain akan ditolak. Memulihkan snapshot basis data tidak setara dengan membuat
basis data baru: pulihkan seluruh state-nya secara bersamaan dan koordinasikan
pemutaran ulang dengan master. Jangan menyalin tabel atau mengatur ulang urutan
secara manual.

Bukti SQLite menggunakan runner migrasi publik Omnitron, yang didukung oleh Titan
dan Kysera. Perubahan skema dan riwayat migrasi melakukan commit bersama.
Migrasi ini bersifat aditif dan tidak memiliki rollback otomatis yang merusak.
Master yang lebih lama dapat mengakui batch node baru, tetapi tanda terimanya
tetap tidak terverifikasi. Setelah sebuah node mulai memancarkan ID yang
dikualifikasikan epoch, menurunkan versi binernya memerlukan rencana
kompatibilitas eksplisit: produsen yang lebih lama akan kembali ke ID numerik
dan dapat mengirim ulang entri yang tertunda di bawah kunci buku besar yang
berbeda. Pemeriksaan kompatibilitas backend mencakup registri migrasi master
maupun node lokal. Migrasi master `014_replication_receipts` menandai hasil
historis sebagai tidak terverifikasi karena pembuangan sebelumnya tidak dapat
disimpulkan secara andal. Buku besar deduplikasi memiliki jendela retensi; ia
bukanlah arsip exactly-once tanpa batas.

## Mengirimkan pembaruan sistem Linux {#linux-system-delivery}

Host Linux yang terdaftar dapat menerima operator yang memenuhi syarat dan rencana host sementara layanan yang berjalan tetap aktif. Perlakukan pengiriman dan aktivasi sebagai persetujuan yang terpisah. Gunakan akun administrator dan simpan ID inbox asli, digest manifes, serta ulasan untuk setiap host.

| Tahap | Perintah | Bukti yang harus disimpan |
| --- | --- | --- |
| Mengidentifikasi host | `omnitron fleet rollout delivery-recipient <node>` | Pendaftaran administratif yang disematkan. Perintah ini membaca catatan controller tanpa menghubungi node. |
| Menerima arsip receiver | `omnitron fleet rollout import-receiver-catalog <directory>` | Tinjauan katalog lokal atas arsip asli dan bukti kualifikasi independen. |
| Mengikat receiver | `omnitron fleet rollout import-receiver <binding>` | ID inbox lokal dan manifes untuk penerima yang dipilih. |
| Menginstal receiver | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` mengembalikan sebuah digest. `install` dan `inspect` memerlukan digest tersebut dan manifes asli. Instalasi tidak mengubah pilihan runtime. |
| Mengimpor operator atau rencana | `omnitron fleet rollout delivery-import <binding>` | Inbox lokal dan manifes terpisah untuk setiap pengiriman. |
| Mengirimkan input | `omnitron fleet rollout delivery <operation> <inboxId>` | Simpan digest penerima dari `review`. Gunakan untuk `operator` atau `plan` serta untuk `inbox-status` atau `inspect` selanjutnya. |
| Meninjau pergantian | `omnitron fleet rollout system-transition prepare <inboxId>` | Gunakan inbox **plan**, manifesnya, tinjauan penerima, dan revisi seleksi native. Periksa daftar stack serta jumlah aplikasi dan kontainer yang dikembalikan sebelum menyetujui. |

Ini adalah nama-nama perintah. Gunakan `--help` pada CLI yang disematkan untuk melihat input yang diperlukan.
Hanya `apply` milik transisi yang dapat meminta pergantian yang telah ditinjau. Baik `apply`
maupun `recover` memerlukan digest persiapan asli di `--review`, selain
digest penerima di `--recipient-review`.

**Jika balasan hilang**, pertahankan inbox yang sama. Untuk instalasi receiver, gunakan
`receiver inspect`. Untuk pengiriman pasif, bandingkan `delivery inbox-status`
dengan `delivery inspect`. Untuk transisi, periksa tanda terima instance asli dan
operator sebelum mempertimbangkan pemulihan. Mengirim permintaan apply lain
dapat mengganggu pergantian yang sedang berlangsung.

### Saat host mengambil alih {#linux-host-operations}

Di sisi penerima, `omnitron service system-delivery` memeriksa endpoint terdaftar,
akun, dan instance fisik sebelum menerima file.
`omnitron service system-transition` mengawasi transisi pasangan systemd yang telah
ditinjau. Rekonsiliasi sisi host dapat memeriksa operasi yang terganggu.
Boot maju setelah penggantian eksternal memerlukan digest `review-forward`
terpisah. `omnitron service system-transition-worker` adalah worker tersembunyi
yang dijalankan oleh mekanisme transisi. Jangan memanggilnya secara manual.

Lihat [panduan peningkatan host 0.4.42](https://github.com/omnitron-dev/omni/blob/v0.4.42/apps/omnitron/HOST-UPGRADES.md)
untuk input kualifikasi, kondisi penerimaan, dan prosedur pemulihan.

## Pola multi-wilayah {#multi-region-patterns}

Gunakan ID klaster dan database otoritas yang berbeda untuk setiap wilayah independen. Satu
bidang kontrol lintas wilayah mengharuskan setiap peserta menjangkau primary yang
dapat ditulis yang sama dalam batas anggaran lease-nya. Node yang dikelola secara independen
dapat menggunakan inventaris armada dan replikasi tanpa mendaftar ke dalam klaster.

## Kehilangan konektivitas dan failover database {#connectivity-loss-and-database-failover}

Controller yang terpartisi kehilangan otoritasnya yang dapat digunakan ketika pembaruan gagal atau
batas waktu lokal terlewati. Worker yang tidak dapat membaca primary otoritatif
menolak efek penghentian baru. Standby yang hanya dapat dibaca tidak dapat mengotorisasi penghentian.
Setelah pemulihan database, bandingkan riwayat lease yang dipulihkan dengan epoch yang
diterima oleh para penerima. Epoch yang lebih lama atau inkarnasi yang bertentangan pada epoch
yang sama memerlukan rekonsiliasi. Pertahankan pemilik aplikasi yang ada dan periksa
tanda terima node sebelum mencoba ulang operasi yang baru berjalan sebagian.

## Operasi {#operations}

| Tujuan | Perintah |
| ---- | ------- |
| Memeriksa status klaster | `omnitron cluster status` |
| Melepaskan kepemimpinan saat ini (administrator) | `omnitron cluster step-down` |
| Mendaftarkan node | `omnitron node add --name N --host H ...` |
| Memeriksa semua node | `omnitron node check` |
| Mengosongkan (drain) node | `omnitron --json` lalu `OmnitronFleet.drainNode` (belum ada pintasan CLI) |
| Konektivitas per node | `omnitron node check <id>` |
| Status armada | `omnitron fleet status` |
| Kesehatan armada | `omnitron fleet health` |
| Metrik armada | `omnitron fleet metrics` |

## Anti-pola {#anti-patterns}

- **Memperlakukan leader yang teramati sebagai otorisasi untuk efek selanjutnya.** Wajibkan
  epoch terkini pada transaksi database atau penerima jarak jauh.
- **Database independen untuk controller dalam satu namespace koordinasi.** Semua
  kandidat harus menggunakan satu otoritas yang dapat ditulis yang pemulihannya mempertahankan epoch.
- **Mencampur pemungutan suara peer lama dengan lease PostgreSQL.** Transisikan semua peserta
  yang aktif melalui rencana yang ditinjau sebelum menerima pekerjaan terkoordinasi.
- **Menghapus baris lease yang kedaluwarsa.** Hal ini mereset epoch fencing; lepaskan kepemilikan
  tanpa menghapus riwayatnya.
- **Penantian pool/lock tanpa batas.** Konfigurasikan batas waktu perolehan pool yang terbatas;
  operasi lease sudah membatasi pernyataan SQL dan penantian lock.
- **Memperlakukan `OmnitronSync` sebagai RPC latensi rendah.** Ini adalah replikasi
  batch dengan irama penarikan master nominal 15 detik. Untuk koordinasi lintas daemon
  secara real-time, gunakan RPC langsung ke layanan yang relevan.
- **Mengedit `data/daemon-state.db` milik slave dan berharap perubahannya menyebar.**
  Slave berada di hilir konfigurasi master. Suntingan akan ditimpa pada
  sinkronisasi berikutnya.

## Lihat juga {#see-also}

- [Arsitektur](./architecture.md#cluster-subsystem) — tempat
  klaster berperan
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [Referensi layanan](./services-reference.md) — `OmnitronFleet`,
  `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [Daemon](./daemon.md#daemon-configuration) — bidang konfigurasi klaster

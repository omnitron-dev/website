---
sidebar_position: 9
id: "id/omnitron/cluster"
slug: "/id/docs/omnitron/cluster"
title: "Klaster + Armada"
description: "Omnitron multi-node — pemilihan leader, replikasi state, operasi armada."
locale: "id"
canonicalId: "omnitron/cluster"
canonicalSha256: "1fd88246587d1191"
---

# Klaster + armada {#cluster-fleet}

Saat Anda menjalankan Omnitron di lebih dari satu node, dua subsistem
mengoordinasikannya: **cluster** (pemilihan leader, konsistensi
control-plane) dan **fleet** (inventaris node, kueri lintas-node).

Halaman ini membahas keduanya. Operator single-node dapat melewatinya — tidak ada
satu pun dari fitur ini yang berjalan tanpa `cluster.enabled: true` atau node armada
yang terdaftar.

Diverifikasi terhadap `apps/omnitron/src/cluster/` dan
`apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts`.

Untuk pengenalan visual mengenai terminologi owner, guardian, topologi node, dan Console,
mulailah dengan [panduan arsitektur](./architecture.md).

## Dua peran, dua lapisan {#two-roles-two-layers}

| Lapisan | Konsep | ID Layanan |
| ------- | ------ | ---------- |
| Klaster | Leader / follower di antara sekumpulan kecil daemon | `OmnitronCluster` |
| Armada | Inventaris node, operasi armada lintas-node | `OmnitronFleet`, `OmnitronNodes` |
| Sinkronisasi state | Replikasi batch daemon-ke-daemon | `OmnitronSync` |

Daemon dalam `role: master` berperan sebagai control plane. Daemon dalam
`role: slave` berjalan secara otonom dan melakukan sinkronisasi kembali ke master melalui
`OmnitronSync`. Koordinasi klaster opsional mengamati pemegang lease basis data saat ini melalui
`OmnitronCluster`; hal ini tidak secara otomatis memindahkan kepemilikan aplikasi.

## Kapan menggunakan yang mana {#when-to-use-what}

| Pengaturan | Gunakan |
| ---------- | ------- |
| Mesin tunggal, tidak memerlukan HA | Tidak keduanya — default `role: master`, tanpa klaster |
| Banyak mesin, tanpa konsep leader (setiap daemon independen) | Armada — daftarkan node, lakukan kueri lintas node |
| Banyak controller yang memerlukan observasi otoritas bersama | Koordinasi lease PostgreSQL opsional; efek eksternal tetap memerlukan fencing penerima |
| Multi-wilayah dengan edge otonom yang menyinkronkan ke master pusat | Pola peran Armada + master-slave (tidak perlu klaster) |

## Koordinasi otoritatif PostgreSQL {#postgresql-authoritative-coordination}

`LeaderElection` kini menggunakan penyedia opsional
`@omnitron-dev/titan-database/coordination`. Sebuah baris di
`titan_database_leases` mencatat identitas controller, inkarnasi baru untuk
setiap masa hidup proses, epoch desimal yang tahan lama (durable), serta waktu kedaluwarsa yang diukur oleh PostgreSQL.
Migrasi `016_cluster_lease` membuat tabel ini melalui fasad migrasi Omnitron.
Penyedia tidak membuat tabel saat startup.

Ini menggantikan implementasi pemilihan peer sebelumnya. `requestVote` dan
`leaderHeartbeat` tidak lagi menjadi metode RPC. Pemanggil jarak jauh tidak dapat mengumumkan dirinya
sebagai leader, mengubah term, atau menekan pemilihan. Semua metode RPC klaster yang tersisa
memerlukan otoritas terautentikasi.

Akuisisi dan pembaruan melakukan commit secara sinkron. Para kandidat diserialisasi melalui
baris basis data yang sama; melepaskan lease mempertahankan epoch alih-alih menghapusnya.
Pemilik baru menerima epoch yang lebih tinggi. Grant yang sudah kedaluwarsa tidak dapat diperbarui, dan pemilik lama
tidak dapat melepaskan lease penerusnya. String desimal mempertahankan epoch di atas
rentang bilangan bulat aman JavaScript.

PostgreSQL menyediakan [penyisipan sadar-konflik](https://www.postgresql.org/docs/current/sql-insert.html),
[penguncian baris](https://www.postgresql.org/docs/current/explicit-locking.html), dan
[jam basis data](https://www.postgresql.org/docs/current/functions-datetime.html).
Semua kandidat harus menggunakan basis data yang sama dan dapat ditulis. Kebijakan pemulihan/failover-nya
harus mempertahankan epoch yang telah di-commit. Ini adalah koordinasi berbasis basis data, bukan
kuorum Raft independen atau log perintah Omnitron yang direplikasi.

### Otoritas dan fencing efek {#authority-and-effect-fencing}

Sebuah worker hanya menerima penghentian stack terkelola setelah memverifikasi tanda tangan Ed25519 milik
controller dan membaca lease saat ini di primary PostgreSQL yang dapat ditulis. Rencana yang
ditandatangani mengikat klaster dan node yang terdaftar, proyek dan stack sumber, revisi
owner, generasi aplikasi, ID kontainer yang tidak dapat diubah (immutable), serta waktu kedaluwarsa. Worker
mengingat epoch tertinggi yang diterima dalam state tahan lamanya. Worker memeriksa otoritas
lagi di antara penonaktifan aplikasi, penghentian infrastruktur, dan penghapusan kontainer.
Lease yang hilang dapat meninggalkan penghentian sebagian. Periksa hasil per-node dan dapatkan rencana
baru dari leader saat ini sebelum melanjutkan. Pekerjaan yang diterima sebelum perpindahan dapat
diselesaikan. Node yang tidak dapat dijangkau tetap tidak terkonfirmasi.

Gunakan `PostgresLeaseStore.withLease` untuk efek di dalam transaksi PostgreSQL yang sama.
Protokol penerima mendukung `stack.stop` dan `stack.resume-installed`.
Pemulihan mengikat penghentian node terakhir, generasi aplikasi, rilis yang dipertahankan, konfigurasi
peluncuran, dan penempatan ke operasi bertanda tangan yang baru. Setiap node memeriksa lease
aktif sebelum membuka owner-nya dan sebelum mengirimkan setiap peluncuran. Peluncuran yang sudah
diterima dapat selesai melintasi perpindahan kepemimpinan. Peluncuran berikutnya memerlukan otoritas
saat ini. Rencana pemulihan memiliki jendela penerimaan lima menit. Deployment baru dan penyediaan infrastruktur memerlukan adaptor penerima
terpisah. Lihat [Lanjutkan aplikasi terpasang](./projects.md#resume-installed-applications). Failover stateful juga
memerlukan fence yang ditegakkan oleh layanan data. Lihat [gerbang pengiriman](./release-readiness.md).

Controller membatasi kesegaran lokal dari **sebelum** permintaan basis datanya, menggunakan
waktu monotonik dan penjaga kedaluwarsa jam dinding untuk penangguhan host. Balasan yang tertunda
tidak dapat memulai masa hidup penuh yang baru. Kegagalan basis data, pembaruan yang hilang, atau konfirmasi yang
kedaluwarsa menjadikan controller sebagai follower. Permintaan yang tertunda tidak dapat menghidupkannya kembali
setelah shutdown atau step-down yang diminta operator.

### Daftarkan controller atau worker {#enroll-a-controller-or-worker}

Terapkan migrasi Omnitron `016_cluster_lease` ke basis data otoritas bersama.
Konfigurasikan lingkungan layanan daemon dengan `OMNITRON_CLUSTER_DATABASE_URL`.
Berikan controller hak `SELECT`, `INSERT`, dan `UPDATE` pada `titan_database_leases`.
Worker hanya memerlukan `SELECT`. Koneksi jarak jauh memerlukan `sslmode=verify-full`.
Gunakan kebijakan failover basis data yang mempertahankan penulisan lease yang telah diakui.

Atur kolom berikut di `$OMNITRON_HOME/config.json` privat milik instans.
Gunakan ID klaster yang sama di seluruh peserta dan ID penerima yang unik serta stabil per
instalasi. Sematkan `nodeId` yang cocok milik setiap target dalam topologi stack-nya. Alamat node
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

Kedua kolom waktu tersebut bersifat opsional. Setiap lease harus mencakup setidaknya tiga interval
heartbeat. Controller juga memerlukan identitas armada lokal untuk pemilihan. Pendaftaran tahan lama milik
worker menolak konfigurasi yang hilang atau identitas yang berbeda saat restart.
Armada single-controller biasa dapat menggunakan mode nonaktif default.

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
operasi penerima yang didukung oleh backend ini di `fencedOperations`.
Gunakan `omnitron --json cluster status` dalam otomatisasi. `participant` membedakan antara
controller, worker terdaftar, dan daemon mandiri. Worker melaporkan identitas
terdaftarnya. Peer lama tanpa layanan diagnostik menghasilkan partisipasi yang tidak diketahui
dan status keluar CLI bukan nol. Preflight pemulihan memeriksa kapabilitas owner proses
dan bukti yang dipertahankan secara terpisah.
`term` adalah string epoch desimal, atau `null` saat tidak ada otoritas yang diamati.
Observasi yang kedaluwarsa tidak memiliki `leaderId`. Kolom `votedFor` sebelumnya telah dihapus.
CLI melaporkan otoritas dan alasan yang sama dengan yang dikembalikan ke diagnostik node Console.

Jika pelepasan lease tidak dapat dikonfirmasi, step-down melaporkan kegagalan; controller
lokal tetap diturunkan jabatannya dan lease basis data kedaluwarsa secara normal. Proses ini tidak pernah
mengklaim bahwa controller lain telah mengambil alih. Penonaktifan proses juga
membatalkan hasil akuisisi/pembaruan yang tertunda sebelum melepaskan otoritas.

### Batas peningkatan versi {#upgrade-boundary}

Siapkan perluasan skema aditif dan simpan artefak rollback yang terverifikasi
sebelum mengganti backend. Proses master/slave yang sudah ada tidak perlu mengaktifkan koordinasi
klaster. Jangan mencampur controller pemilihan peer lama dan controller
lease dalam control plane yang aktif: nonaktifkan pemilihan lama pada semua
pesertanya sebelum menerima mode koordinasi baru. Perubahan ini saja
tidak memindahkan beban kerja yang sedang berjalan maupun membuktikan bahwa failover stateful aman.

## Sinkronisasi konfigurasi — `ConfigSyncService` {#config-sync--configsyncservice}

Daemon membuat pelacak hash konfigurasi saat startup klaster berhasil pada controller.
Pelacak tersebut mengekspos pembantu perbandingan dan sinkronisasi. Distribusi otomatis
file ekosistem antar-controller tidak terhubung ke startup daemon. Sediakan
deklarasi yang telah ditinjau pada setiap controller secara independen.

## Layanan RPC `OmnitronFleet` — inventaris node {#omnitronfleet-rpc-service--node-inventory}

Berbeda dari klaster. Armada adalah sekumpulan node terdaftar apa pun;
mereka tidak memerlukan pemilihan leader.

| Metode | Autentikasi | Efek |
| ------ | ----------- | ---- |
| `listNodes()` | viewer | Semua node armada yang terdaftar |
| `getNode({nodeId})` | viewer | Satu node berdasarkan id |
| `getSummary()` | viewer | Kesehatan agregat, jumlah |
| `registerNode(registration)` | operator | Tambahkan node ke armada |
| `removeNode({nodeId})` | operator | Hapus |
| `setRole({nodeId, role})` | operator | Promosikan / turunkan |
| `drainNode({nodeId})` | operator | Kuras beban kerja dari node ini |

### `FleetNode` {#fleetnode}

```typescript
interface FleetNode {
  id:            string;
  hostname:      string;
  address:       string;
  port:          number;
  role:          'leader' | 'follower' | 'candidate' | 'database' | 'cache' | 'gateway' | 'worker';
  status:        'online' | 'offline' | 'draining' | 'joining';
  lastHeartbeat: string | null;
  metadata:      Record<string, unknown> | null;
  apps?:         string[];
  createdAt:     string;
}
```

### Keaktifan armada {#fleet-liveness}

Penjadwal master memperbarui barisnya sendiri yang terdaftar pada interval pemeriksaan kesehatan yang dikonfigurasi. Kesehatan dan konektivitas jarak jauh berasal dari pemeriksaan terhadap node terdaftar serta observasi mesh yang terautentikasi. Pemanggil tidak dapat memperbarui status keaktifan node sembarang hanya dengan memasok ID-nya.

Ambang batas deteksi offline armada ditentukan oleh
`DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs`
(default `90_000 ms`).

## `OmnitronNodes` — manajemen node yang diperluas {#omnitronnodes--extended-node-management}

Layanan armada menyimpan registri aktif; `OmnitronNodes` menyimpan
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
kesehatan historis yang dikelompokkan ke dalam segmen waktu. Aplikasi web menggunakannya
untuk bilah ketersediaan hijau/kuning/merah.

| Param | Default (metode RPC) |
| ----- | -------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (5 menit per bucket) |

Setiap bucket melaporkan uptime ping / omnitron sebagai persentase
`0.0–1.0`. (Worker pemantau kesehatan daemon menyimpan jendela
retensi yang lebih panjang — `retentionDays: 90`, `uptimeIntervalMs:
86_400_000` — tetapi nilai tersebut mengatur penyimpanan pemeriksaan, bukan penjendelaan
default metode ini.)

## Sinkronisasi status — layanan `OmnitronSync` {#state-sync--omnitronsync-service}

Mekanisme replikasi master-slave. Slave mengumpulkan metrik, log, trace, dan event peringatan secara lokal. Master menarik batch melalui koneksi Netron yang terautentikasi setiap 15 detik, memprosesnya (ingest), lalu mengonfirmasi ID yang diterima, duplikat, atau dibuang secara eksplisit. Entri yang gagal tetap berstatus tertunda (pending).

| Metode | Efek |
| ------ | ------ |
| `drainBuffer({limit?})` | Sisi slave: menarik data tertunda tanpa menunggu sinkronisasi berkala |
| `ackDrained({ids, receipt?})` | Melepaskan ID secara atomik dan mencatat hasil committed, discarded, atau unverified |
| `getSyncStatus()` | Ukuran byte/usia antrean terukur, riwayat tanda terima tahan lama (durable), progres berurutan (contiguous), dan kehilangan yang tercatat |

Untuk riwayat yang dipertahankan, gunakan `readUnverifiedMetrics` dan `acknowledgeReconciliation`
melalui [rekonsiliasi controller](#reconcile-historical-metric-receipts).
Metode khusus mesin `issueAlertDrill` dan `inspectAlertDrill` menyediakan
sisi worker dari [latihan pengiriman peringatan](./observability.md#alert-drill).

### Kredensial koneksi {#connection-credentials}

Untuk node terdaftar, controller selalu membuka tunnel SSH Xec ke daemon dan hanya mengirimkan bearer token-nya ke listener loopback numerik. Port TCP publik yang dapat dijangkau saja hanya mengizinkan pemeriksaan liveness (liveness probe). Dialer mesh bawaan mencetak kredensial `service_role` berdurasi lima menit untuk setiap node. Ia memperbarui kredensial tersebut pada peer Netron yang sama 30 detik sebelum kedaluwarsa, menggabungkan panggilan bersamaan dan pembacaan heartbeat. Tunnel SSH dan operasi yang sedang berjalan tetap dipertahankan. Node secara independen memeriksa identitas yang ditandatangani dan masa kedaluwarsanya pada setiap pemanggilan.

Pembaruan kredensial memiliki batas waktu sepuluh detik. Kegagalan akan mencegah pengiriman operasi yang menunggu dan menyambung ulang dengan kredensial baru; ia tidak memutar ulang mutasi aplikasi. Tanda tangan yang ditolak menghapus rahasia penandatanganan node yang di-cache, sementara timeout transport tidak menganggap rahasia tersebut salah. Status mesh mengekspos `credentialExpiresAt`, `credentialRefreshedAt`, dan `lastCredentialError`, tanpa materi kredensial. CLI dan Console membedakan identitas yang kedaluwarsa dari koneksi terautentikasi yang sehat.

Perbarui master sebelum node saat memperkenalkan masa kedaluwarsa token per panggilan: master yang lebih lama tidak dapat memperbarui identitas peer yang sudah diterima. Dialer kustom dapat menyediakan `refreshCredential` dan `expiresAt`; kredensial yang tidak dapat diperbarui memerlukan koneksi baru setelah kedaluwarsa. Koneksi polos tanpa autentikasi dapat memeriksa liveness tetapi tidak dapat melakukan replikasi.

Autentikasi mesh mewajibkan daemon jarak jauh mengonfirmasi principal `service_role` dengan masa kedaluwarsa terbatas. Ping membuktikan keterjangkauan. Membaca versi rilis untuk penerimaan (admission), melakukan polling outbox, dan mengeluarkan perintah semuanya memerlukan peer yang terautentikasi. Beberapa ID node terdaftar yang menunjuk ke alamat daemon yang sama membuat alamat tersebut tidak tersedia untuk kontrol sampai registrasinya tidak ambigu.

Deployment stack menggunakan host daemon terdaftar, port, dan ID node opsional yang sama dengan mesh. Kegagalan registri atau trust-store menghentikan deployment sebelum pengiriman SSH.

Untuk bootstrap SSH, bandingkan fingerprint host yang diamati dengan salinan tepercaya secara independen sebelum menyetujuinya. Otomatisasi menggunakan pin terdaftar untuk host, port SSH, dan pengguna yang tepat. Tanpa pin, Xec memerlukan entri yang cocok yang sudah ada di `known_hosts` akun controller. Mesin baru memerlukan keputusan kepercayaan eksplisit sebelum dapat menerima kredensial. [Periksa dan setujui kunci host.](./terminal.md#verify-the-host-before-connecting)

### Konfigurasi sinkronisasi — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:      number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?:     number;     // 1_000 entries when a drain request omits its limit
  categories?:    Array<'metrics' | 'logs' | 'events' | 'alerts' | 'traces' | 'state'>;
  maxBufferSize?: number;     // max local SQLite WAL buffer bytes (default 500 MB)
}
```

Dirancang untuk replikasi yang **konsisten pada akhirnya (eventually consistent)**:
- Slave melakukan buffer kategori data yang diaktifkan dalam SQLite WAL lokal dengan `synchronous=FULL`. Anggaran byte yang dikonfigurasi dapat mengeluarkan entri tertua yang belum terkirim; kehilangan ini dicatat.
- Penarikan oleh master dilanjutkan setelah penyambungan ulang yang terautentikasi; entri yang gagal tetap berada di buffer.
- Percobaan ulang koneksi menggunakan exponential backoff; proses aplikasi tetap berjalan secara independen.
- Batch idempoten — aman untuk dicoba ulang.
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

Jika master offline, aplikasi slave tetap berjalan secara independen. Replikasi
mempertahankan data hingga anggaran buffer yang dikonfigurasi. Saat master kembali, data yang
tertunda akan dikosongkan pada sweep berikutnya; status juga menyimpan bukti dari setiap kehilangan.

### Membaca koneksi, backlog, dan pengiriman secara terpisah {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` dan detail node Console menggunakan interpretasi yang sama
melalui entry point `@omnitron-dev/omnitron/sync-reading` yang aman untuk browser:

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
diperlukan sebelum master melaporkan progres. Antrean yang kosong berarti sudah terkuras (drained);
konfirmasi (acknowledgement) terbaru dengan antrean yang masih muda berarti terus mengikuti (keeping up). Data tertunda yang sudah lama berarti sedang mengejar (catching up),
dan antrean tanpa konfirmasi terbaru berarti tertinggal (behind). Durasi diukur
pada node sumber sehingga penyimpangan jam host (clock skew) tidak menciptakan lag semu.

Node baru melaporkan byte payload UTF-8 yang tepat. `bufferSize` mencakup payload tertunda;
`retainedBufferSize` juga menyertakan entri yang telah dilepas sambil menunggu retensi. Keduanya
bukan merupakan ukuran sistem file dari SQLite, indeksnya, atau WAL. Singleton yang dikelola oleh
trigger transaksional ditambah pencarian berindeks memberikan status tanpa memindai
seluruh antrean pada setiap polling. Skema lama menggunakan fallback terukur.

Objek `evidence` opsional tetap bertahan melewati penggantian daemon dan retensi normal:

| Kolom | Arti |
| ----- | ------- |
| `epoch`, `since`, `firstTrackedId` | Cakupan riwayat yang tercatat; tidak ada jaminan yang disimpulkan untuk data sebelumnya |
| `producedThrough` | Urutan lokal tertinggi yang dihasilkan dalam buffer ini |
| `releasedThrough` | Urutan berurutan (contiguous) yang tidak lagi tertunda; dapat mencakup pembuangan (discards) atau pengusiran (evictions) |
| `committedThrough` | Tanda terima payload tahan lama (durable) yang berurutan dari `firstTrackedId`; berhenti pada entri yang tertunda, belum terverifikasi, atau hilang |
| `committedRows` | Entri yang dikonfirmasi oleh commit database awal atau rekonsiliasi terikat payload berikutnya |
| `discardedRows` | Entri yang ditolak secara permanen dan dilepaskan setelah mencatat penolakan tersebut |
| `unverifiedRows` | Entri yang dilepaskan tanpa bukti payload tahan lama |
| `evictedRows` | Entri yang belum terkirim dan dihapus oleh batas buffer lokal |
| `lastCommittedAt`, `lastLossAt` | Timestamp yang disimpan untuk commit terkonfirmasi dan kehilangan yang diketahui |
| `reconciliation` | `verifiedRows`, `restoredRows`, `lastReconciledAt`, dan cakupan bukti (`master` atau `source`) berikutnya |

Jumlah `unverifiedRows` nol mencakup epoch tercatat ini mulai dari `firstTrackedId`.
Baris buffer yang lebih lama dapat memiliki `syncOutcome = NULL` karena penerimanya mendahului
pencatatan tanda terima. Ketiadaan tersebut tidak membuktikan persistensi maupun kehilangan;
baris-baris tersebut berada di luar batas rekonsiliasi ini dan tidak disertifikasi secara diam-diam.

Kolom urutan ini berupa string, menjaga presisi bilangan bulat. Batas (frontier)
sebelum entri terlacak pertama berarti belum ada tanda terima berurutan yang terbukti.
Penghitung berlaku untuk epoch pelacakan yang dinyatakan. Kehilangan tetap terlihat bahkan ketika
antrean menjadi kosong; restart atau proses retensi tidak boleh menghapusnya.

Master menyimpan hasil setiap tanda terima dalam transaksi yang sama dengan datanya.
Balasan yang hilang dan batch yang diulang mempertahankan hasil tersebut: pembuangan sebelumnya tidak pernah
menjadi duplikat yang ter-commit. Jika pencatatan pembuangan gagal, sumber tetap mempertahankan
entri tersebut sebagai tertunda. Dimulai dengan migrasi `015_persistent_metrics`, metrik
ditulis melalui adaptor PostgreSQL Titan dalam transaksi yang sama tersebut. Oleh karena itu, tanda terima yang berhasil
membuktikan baik payload maupun entri ledger-nya telah ter-commit.
Timestamp pengukuran asli dan node sumber terautentikasi tetap dipertahankan.

Pada daemon slave yang diperbarui, adaptor SQLite Titan menulis riwayat grafik dan
outbox replikasi dalam satu transaksi. Penulisan outbox yang gagal membatalkan (roll back) keduanya;
percobaan ulang dengan ID sampel yang sama tidak memasukkan duplikat ke antrean. Ini menggantikan
watermark polling yang dapat melewatkan sampel yang tertunda. Retensi grafik tidak pernah menghapus
entri outbox yang belum terkirim.

`unverifiedRows` historis tidak secara otomatis dinaikkan statusnya oleh sebuah upgrade. Tujuan
in-memory yang lebih lama mungkin telah menerima nilai tanpa menyimpan sampel aslinya.
Node yang lebih lama dapat menerima tanda terima tahan lama yang baru secara langsung, tetapi memerlukan
pembaruan backend-nya sendiri untuk mendapatkan outbox lokal atomik. Batas buffer dan penghitung kehilangan yang diketahui
tetap berlaku; lihat [diagnostik persistensi metrik](./observability.md#metric-persistence-and-confirmation).

### Rekonsiliasi tanda terima metrik historis {#reconcile-historical-metric-receipts}

Gunakan `omnitron --json node reconcile <node>` untuk memeriksa entri metrik yang dipertahankan dan sudah dilepaskan.
Tambahkan `--restore` jika perbaikan riwayat yang teridentifikasi memang dimaksudkan.
Halaman dibatasi oleh jumlah entri dan byte, menetapkan epoch/frontier sumber, dan mengembalikan
kursor keyset. Pengumpulan dan replikasi normal tetap berlanjut secara independen.

Sampel hanya cocok jika nama metrik, aplikasi, node sumber, label,
timestamp asli, dan nilainya cocok. Grafik yang di-resample bukanlah sampel sumber yang persis sama.
Menggunakan kembali identitas dengan konten yang berbeda akan menggagalkan transaksi. Riwayat yang hilang
dipulihkan menggunakan identitas sampel stabil dan adaptor PostgreSQL Titan yang sama seperti
penyerapan (ingestion) normal. Memulihkan titik lama tidak menggantikan nilai gauge terbaru.

Jurnal `sync_reconciliations` master mencatat bukti `present` atau `restored` yang baru,
hash payload, identitas sampel, epoch sumber, hasil ledger asli,
ID tanda terima, dan waktu verifikasi. Sampel yang dipulihkan, bukti, dan penghitung ringkasan
di-commit bersama. Klaim `sync_ingested` asli tetap dipertahankan: perbaikan hari ini
tidak membuktikan bahwa penerima lama telah men-commit data pada pengiriman aslinya.

Di sumber, bukti harus cocok dengan payload imutabel dan epoch yang masih dipertahankan.
Jurnalnya, pengurangan `unverifiedRows`, dan penambahan `committedRows`
di-commit dalam satu transaksi SQLite WAL/FULL. Konfirmasi (acknowledgement) mencadangkan
penulis SQLite sebelum membaca snapshot sumber, sehingga penyerapan langsung yang bersamaan
tidak dapat membatalkan peningkatan read-to-write yang tertunda. `syncOutcome` dan `syncedAt` asli
tidak berubah. Halaman yang diulang dan respons yang hilang tidak dapat menghitung atau memulihkan entri
dua kali. Coba ulang kursor yang sama setelah kegagalan; tidak perlu reset antrean atau pemulihan database.
Kategori lain, payload yang dipangkas, entri yang ditolak, konten yang berkonflik,
dan epoch lain tidak dapat disertifikasi oleh jalur pemulihan metrik ini.

Jurnal opsional memiliki riwayat `sync_reconciliation_migrations` ber-checksum sendiri,
menggunakan runner migrasi publik Omnitron melalui Titan/Kysera. Ini menambahkan
dua tabel dan membiarkan registri inti tetap tidak berubah. Worker yang telah ditinjau dan dibangun dengan
kode yang sama dapat merekonsiliasi node lama bersama daemon yang sedang berjalan, tanpa
mengubah kepemilikan aplikasi atau unit layanan. Sematkan (pin) dan verifikasi worker, gunakan
dependensi native node yang ada, dan uji pembukaan ulang database-nya dengan
runtime yang lebih lama terlebih dahulu. CLI normal menggunakan RPC dan tidak pernah menginstal worker secara implisit.

Pemulihan menghormati `monitoring.metrics.historyMaxAge`; data yang sudah ter-commit dan hilang
setelah retensi tidak dihidupkan kembali secara diam-diam. Sebuah bukti mencatat commit di masa lalu, bukan
retensi payload tanpa batas atau ketersediaan replika/cadangan. Jurnal bukti menyimpan
hash dan identitas secara independen dari retensi grafik dan antrean, tanpa payload
lengkap. Selama celah historis yang belum terselesaikan atau kehilangan yang tercatat masih ada,
frontier berurutan bersifat konservatif dan dapat tetap berada di batas sebelumnya. Batas ini baru
maju melewati ketidakpastian tersebut hanya ketika semua celah telah diselesaikan dan tidak ada kehilangan yang diketahui
yang tersisa. CLI dan Console membedakan jumlah yang terverifikasi/terpulihkan dari riwayat yang belum
terselesaikan; jurnal bukti yang tidak terbaca tetap menjadi error diagnostik eksplisit.

### Riwayat sebelum tanda terima pengiriman {#history-before-delivery-receipts}

Data sebelum `firstTrackedId` tidak memiliki bukti pengiriman tahan lama yang asli. Perintah `node reconcile` biasa sengaja tetap berada di dalam batas yang terlacak. Audit riwayat tersimpan yang terpisah dapat menentukan apa yang ada sekarang tanpa menulis ulang klaim asli atau memundurkan batas tersebut.

Gunakan urutan ini saat memulihkan riwayat lama:

1. Pertahankan snapshot SQLite yang konsisten pada node asalnya sebelum retensi antrean menghapus lebih banyak bukti. Inventarisasi snapshot yang lebih lama dan cadangan PostgreSQL; kecualikan basis data validasi dan rekaman smoke-test sintetis.
2. Verifikasi identitas sumber yang tumpang tindih terhadap konten lengkapnya. Gabungkan snapshot yang berulang berdasarkan urutan buffer asli atau UUID log. Catat hash berkas sumber, batas waktu persis, jumlah baris, dan rentang urutan yang hilang.
3. Periksa halaman berbatas terhadap tujuan. Suatu metrik harus cocok dengan nama asli, nilai, stempel waktu, dan label yang dinormalisasi. Gauge yang di-resample bukanlah pengukuran asli. Log SQLite lama mempertahankan milidetik, bukan urutan mikrodetik yang dikirimkan: bandingkan pada presisi yang dipertahankan, termasuk semua bidang terstruktur dan jumlah rekaman yang sama.
4. Pulihkan hanya rekaman yang memenuhi syarat yang hilang. `reconcileHistoryPage` menggunakan adaptor transaksi PostgreSQL Titan; payload, bukti halaman, dan penghitung progres melakukan commit bersama dengan pengaturan PostgreSQL yang tahan lama. Pertahankan transport terautentikasi, runtime native, dan anggaran memori/halaman secara eksplisit pada worker pemeliharaan yang ditinjau. Daemon tidak pernah memasang atau mengeksekusinya secara implisit.
5. Ulangi perbandingan konten hanya-baca setelah pemulihan. Pertahankan snapshot dan laporan audit, termasuk rentang yang belum terselesaikan atau keterbatasan presisi apa pun.

Berkas mentah dapat menyediakan event tambahan yang tidak ada dalam snapshot basis data. Pertahankan berkas asli pada host-nya, termasuk rentang byte tetap untuk berkas aktif. Impor hanya rekaman dengan stempel waktu absolut yang dapat dipercaya dan identitas event yang tidak ambigu. Periksa konten terstruktur lengkap serta waktu dan pesan event yang sudah ada sebelum menyisipkan: ketidakcocokan metadata adalah kasus belum terselesaikan yang eksplisit, bukan izin untuk menambahkan duplikat atau menimpa baris lama. Simpan baris tanpa tanggal dan rekaman multibaris yang tidak lengkap sebagai arsip; jumlah baris fisik bukanlah jumlah event yang hilang.

Tabrakan waktu/pesan hanya dapat diselesaikan dengan bukti identitas tambahan. Misalnya, dua rekaman siklus hidup yang berdekatan dapat menyebutkan nilai `workerId` yang berbeda pada milidetik yang sama. Bandingkan baris asli, hash-nya, dan semua bidang yang tersimpan sebelum memperlakukannya sebagai dua event. Nilai metadata yang berbeda saja tidak menentukan apakah event tersebut hilang atau event yang sama telah ditransformasikan.

Catat pemulihan yang telah ditinjau sebagai `HistoryManifest` baru dengan `resolvesGap`: `sourceId`, `gapIndex`, `gapDigest` (dari `historyGapDigest`), `evidenceDigest`, dan `explanation` yang ringkas. Referensi tersebut harus cocok dengan sumber yang sudah terverifikasi pada node dan kategori yang sama, dengan jumlah celah positif yang diketahui sama dengan jumlah yang diharapkan dari sumber baru. Manifes asli dan bukti halaman tetap tidak berubah. Jumlah yang tidak diketahui, sidik jari yang berubah, pemulihan yang saling bersaing, dan rekaman kedaluwarsa tidak dapat menutup celah. Hanya transaksi akhir dengan setiap baris yang diharapkan dan rantai hash yang benar yang mengekspos bukti pemulihan terpisah. Ini adalah operasi pemeliharaan yang ditinjau, bukan RPC baru yang menerima flag resolusi sembarang.

`sync_history_sources` menyimpan manifes yang tidak dapat diubah dan progres; `sync_history_pages` menyimpan hash halaman berurutan dan hasil commit. Riwayat migrasi terpisah ber-checksum milik keduanya menggunakan runner Omnitron/Titan/Kysera. Halaman membentuk rantai hash yang digest akhir dan total jumlah barisnya harus cocok dengan manifes sumber. Respons yang hilang dapat memutar ulang halaman yang sama; data yang berubah, rantai yang terputus, atau identitas yang bertentangan menggagalkan transaksi. Impor parsial tetap berstatus parsial secara eksplisit. Ingesti normal, gauge langsung, penghitung sumber, dan kepemilikan aplikasi tidak terpengaruh.

Periksa cakupan dengan `omnitron node check <node>` atau perluas **Riwayat sebelum tanda terima · cakupan dan celah** di diagnostik node Console. Keduanya membaca DTO `history` yang sama: batas waktu sumber, baris yang diperiksa/diharapkan, jumlah yang ada/dipulihkan, waktu verifikasi, presisi stempel waktu yang dipertahankan, dan celah eksplisit. Celah yang dipulihkan menampilkan penjelasannya, waktu verifikasi, dan ID sumber terpisah di bawah `resolved`; celah yang belum terselesaikan tetap terlihat. Rentang sumber yang terverifikasi tidak mengesahkan riwayat yang lebih awal. Jumlah baris hilang yang tidak diketahui tetap tidak diketahui; antrean kosong tidak dapat mengubahnya menjadi nol.

Patuhi kebijakan retensi yang dikonfigurasi selama perbaikan. Pemulihan metrik menolak titik di luar horizon riwayatnya. Log yang hilang di luar horizon log yang dipilih dihitung sebagai `expiredRows` dan tetap berada di arsip sumber yang dipertahankan; log tersebut tidak disisipkan ulang hanya untuk dipangkas kembali. Bukti commit menjelaskan audit pada waktu tertentu, bukan retensi permanen untuk setiap payload. Cadangan basis data dapat secara independen membuktikan UUID log yang ada beserta konten lengkapnya tanpa membuat salinan kedua di tabel aktif.

### Bundel node native yang dapat direproduksi {#reproducible-native-node-bundles}

Siapkan pembaruan daemon native di samping versi yang sedang berjalan. Bundel yang menyertakan `package-lock.json` dipasang dengan `npm ci --omit=dev`; pemasang menolak perubahan apa pun pada lock tersebut sebelum menerbitkan direktori kandidat. Bundel lama tanpa lock tetap mempertahankan jalur pemasangannya, tetapi versi dependensi transitifnya tidak dibekukan. Sertakan dan validasikan lock saat menyiapkan peluncuran armada yang dapat diulang.

Pemasangan dan aktivasi terpisah. Pemasangan memverifikasi hash arsip, memasang ke direktori saudara baru, mengeksekusi CLI-nya, dan mencatat pohon dependensi yang dihasilkan. Penggunaan ulang versi tersebut memverifikasi tanda terima pemasangan lengkapnya. Ini tidak memperbaiki rilis yang sedang berjalan di tempat. Dependensi native harus dibangun dan diuji terhadap OS, arsitektur, dan runtime Node target; runtime beku macOS bukanlah bundel Linux.

Daemon yang masih memiliki proses aplikasi memerlukan restart terkendali untuk pembaruan node penuh. Ambil terlebih dahulu inventaris persis aplikasi yang berjalan dan berhenti, kebijakan boot proyek, versi framework saat ini, unit layanan, state privat, dan antrean replikasi. Setiap aplikasi harus mendeklarasikan apakah dependensinya independen atau menyediakan kontrak pengikatan framework yang dapat dibalik. Verifikasi pengikatan kandidat maupun pemulihan pengikatan sebelumnya pada salinan terisolasi sebelum pemeliharaan. Pertahankan rilis aplikasi, kredensial, dan data selama rollback; jangan pernah memulihkan basis data replikasi lama menimpa entri yang dikumpulkan setelah pencadangan.

Sebelum aktivasi, Omnitron membaca deklarasi bootstrap di disk dari aplikasi yang sebelumnya online menggunakan pembaca terisolasi milik kandidat, executable Node yang melayani, argumen preload, direktori kerja, dan environment privat. Pembacaan yang gagal menolak transisi sebelum proses apa pun dihentikan atau dependensi diikat ulang; CLI dan Console menerima kegagalan peningkatan yang sama. Environment tetap berada di node dan tidak ditulis ke dalam inventaris atau tanda terima pemulihan. Jalur bootstrap yang identik diperiksa sekali, aplikasi offline tidak diimpor, dan aplikasi klasik tetap tercakup oleh kontrak pengikatan dan kesehatannya. Pembacaan ini memiliki batas waktu total dua menit. Hal ini memvalidasi loader terhadap pengikatan aplikasi saat ini; ini tidak menggantikan pengujian pengikatan kandidat pada salinan terisolasi.

Pembacaan deklarasi tidak mengimpor setiap modul worker. Sebelum mengganti runtime aplikasi yang terisolasi atau dipasak (pinned), verifikasi graf dependensi npm fisiknya secara lengkap beserta hash paket dan addon native. Dependensi yang dideklarasikan sebagai `process`, `buffer`, atau `events` adalah paket npm meskipun Node memiliki modul bawaan dengan nama yang sama; manifes yang menggantikan dengan modul bawaan dapat lolos pemeriksaan hash tetapi gagal pada impor seperti `process/`. Simpan pemverifikasi dan snapshot dependensi setiap pendaftaran bersama artefaknya, dan tolak snapshot yang tidak lengkap sebelum menghentikan aplikasi.

Perbarui satu node dalam satu waktu. Verifikasi kesehatan, autentikasi RPC, dan progres replikasi setiap aplikasi yang sebelumnya berjalan sebelum berpindah ke node berikutnya. Daemon yang berjalan saja tidak memenuhi pemeriksaan ini. [Alur kerja serah terima backend](./backend-handoff.md) hanya tersedia setelah transisi resident-owner yang disiapkan secara terpisah; peningkatan bundel normal tidak mengubah kepemilikan proses atau akun sistem secara diam-diam.

### Peningkatan bergulir dan penggantian basis data {#rolling-upgrades-and-database-replacement}

Tingkatkan master dan node secara independen. Master baru melampirkan tanda terima berversi dengan `committedIds` dan `discardedIds`; node lama mengabaikan bidang tambahan tersebut. Node baru tetap menerima pengakuan lama dan mencatatnya sebagai tidak terverifikasi. Worker yang hanya melakukan push ke penerima kustom perlu mendukung pull terautentikasi sebelum meningkatkan pengontrolnya. Periksa status mesh yang baru dan tanda terima baru sebelum melanjutkan peluncuran.

ID tertunda yang sudah ada tetap tidak berubah selama migrasi SQLite. Entri yang baru ditambahkan menggunakan epoch buffer acak persisten dan urutan pada wire. Oleh karena itu, basis data lokal baru tidak dapat bertabrakan dengan ID basis data sebelumnya di buku besar master. Tanda terima dari epoch lain ditolak. Memulihkan snapshot basis data tidak setara dengan membuat basis data baru: pulihkan seluruh state-nya secara bersamaan dan koordinasikan pemutaran ulang dengan master. Jangan menyalin tabel atau mengatur ulang urutan secara manual.

Bukti SQLite menggunakan runner migrasi publik Omnitron, yang didukung oleh Titan dan Kysera. Perubahan skema dan riwayat migrasi melakukan commit bersama. Migrasi ini bersifat aditif dan tidak memiliki rollback otomatis yang destruktif. Master yang lebih lama dapat mengakui batch node baru, tetapi tanda terimanya tetap tidak terverifikasi. Setelah suatu node mulai memancarkan ID berkualifikasi epoch, menurunkan versi binernya memerlukan rencana kompatibilitas yang eksplisit: produsen yang lebih lama akan kembali ke ID numerik dan dapat mengirim ulang entri tertunda di bawah kunci buku besar yang berbeda. Pemeriksaan kompatibilitas backend mencakup registri migrasi master dan node lokal. Migrasi master `014_replication_receipts` menandai hasil historis sebagai tidak terverifikasi karena pembuangan sebelumnya tidak dapat disimpulkan secara andal. Buku besar deduplikasi memiliki jendela retensi; buku besar ini bukanlah arsip exactly-once tanpa batas.

## Kirim pembaruan sistem Linux {#linux-system-delivery}

Host Linux yang terdaftar dapat menerima operator yang telah dikualifikasi dan host plan
sementara layanannya saat ini tetap berjalan. Perlakukan pengiriman dan aktivasi sebagai
persetujuan yang terpisah. Gunakan akun administrator dan simpan ID kotak masuk asli,
digest manifes, dan tinjauan untuk setiap host.

| Tahap | Perintah | Bukti yang harus disimpan |
| --- | --- | --- |
| Identifikasi host | `omnitron fleet rollout delivery-recipient <node>` | Registrasi administratif yang disematkan. Ini membaca catatan controller tanpa menghubungi node. |
| Terima arsip receiver | `omnitron fleet rollout import-receiver-catalog <directory>` | Tinjauan katalog lokal atas arsip asli dan bukti kualifikasi independen. |
| Ikat receiver | `omnitron fleet rollout import-receiver <binding>` | ID kotak masuk lokal dan manifes untuk penerima yang dipilih. |
| Pasang receiver | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` mengembalikan sebuah digest. `install` dan `inspect` memerlukan digest tersebut dan manifes asli. Pemasangan tidak mengubah pilihan runtime. |
| Impor operator atau plan | `omnitron fleet rollout delivery-import <binding>` | Kotak masuk lokal dan manifes yang terpisah untuk setiap pengiriman. |
| Kirim input | `omnitron fleet rollout delivery <operation> <inboxId>` | Simpan digest penerima dari `review`. Gunakan untuk `operator` atau `plan` serta untuk `inbox-status` atau `inspect` selanjutnya. |
| Tinjau peralihan | `omnitron fleet rollout system-transition prepare <inboxId>` | Gunakan kotak masuk **plan**, manifesnya, tinjauan penerima, dan revisi pilihan native. Periksa stack serta jumlah aplikasi dan kontainer yang dikembalikan sebelum menyetujui. |

Ini adalah nama-nama perintah. Gunakan `--help` pada CLI yang disematkan untuk input yang diperlukan.
Hanya `apply` milik transisi yang dapat meminta peralihan yang telah ditinjau. Baik `apply`
maupun `recover` memerlukan digest persiapan asli di `--review`, selain
digest penerima di `--recipient-review`.

**Jika balasan hilang**, pertahankan kotak masuk yang sama. Untuk pemasangan receiver, gunakan
`receiver inspect`. Untuk pengiriman pasif, bandingkan `delivery inbox-status`
dengan `delivery inspect`. Untuk transisi, periksa tanda terima instans asli dan
operator sebelum mempertimbangkan pemulihan. Mengirim permintaan apply lain
dapat mengganggu peralihan yang sudah berlangsung.

### Saat host mengambil alih {#linux-host-operations}

Di sisi penerima, `omnitron service system-delivery` memeriksa endpoint yang terdaftar,
akun, dan instans fisik sebelum menerima file.
`omnitron service system-transition` mengawasi transisi pasangan systemd yang
telah ditinjau. Rekonsiliasi sisi host dapat memeriksa operasi yang terganggu.
Forward boot setelah penggantian eksternal memerlukan digest `review-forward`
terpisah. `omnitron service system-transition-worker` adalah worker tersembunyi
yang diluncurkan oleh mekanisme transisi. Jangan menjalankannya secara manual.

Lihat [panduan peningkatan host 0.4.43](https://github.com/omnitron-dev/omni/blob/v0.4.43/apps/omnitron/HOST-UPGRADES.md)
untuk input kualifikasi, kondisi penerimaan, dan prosedur pemulihan.

## Pola multi-wilayah {#multi-region-patterns}

Gunakan ID klaster dan basis data otoritas yang berbeda untuk setiap wilayah independen. Satu
control plane lintas wilayah mengharuskan setiap peserta menjangkau primary
yang dapat ditulis yang sama dalam anggaran lease-nya. Node yang dikelola secara independen dapat
menggunakan inventaris fleet dan replikasi tanpa mendaftar ke dalam klaster.

## Kehilangan konektivitas dan failover basis data {#connectivity-loss-and-database-failover}

Controller yang terpartisi kehilangan otoritas yang dapat digunakannya ketika pembaruan gagal atau
batas waktu lokal terlewati. Worker yang tidak dapat membaca primary otoritatif
menolak efek penghentian baru. Standby yang dapat dibaca tidak dapat mengotorisasi penghentian.
Setelah pemulihan basis data, bandingkan riwayat lease yang dipulihkan dengan epoch
yang diterima oleh penerima. Epoch yang lebih lama atau inkarnasi yang berkonflik pada epoch
yang sama memerlukan rekonsiliasi. Pertahankan pemilik aplikasi yang ada dan periksa
tanda terima node sebelum mencoba ulang operasi yang baru sebagian berjalan.

## Operasi {#operations}

| Tujuan | Perintah |
| ---- | ------- |
| Periksa status klaster | `omnitron cluster status` |
| Lepaskan kepemimpinan saat ini (administrator) | `omnitron cluster step-down` |
| Daftarkan node | `omnitron node add --name N --host H ...` |
| Periksa semua node | `omnitron node check` |
| Kuras node | `omnitron --json` lalu `OmnitronFleet.drainNode` (belum ada pintasan CLI) |
| Konektivitas per node | `omnitron node check <id>` |
| Simulasi pengiriman peringatan | `omnitron node alert-drill <node> [--reconnect]` |
| Rekonsiliasi metrik worker | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| Status fleet | `omnitron fleet status` |
| Kesehatan fleet | `omnitron fleet health` |
| Metrik fleet | `omnitron fleet metrics` |

## Anti-pola {#anti-patterns}

- **Memperlakukan leader yang teramati sebagai otorisasi untuk efek di kemudian hari.** Wajibkan
  epoch terkini pada transaksi basis data atau penerima jarak jauh.
- **Basis data independen untuk controller dalam satu namespace koordinasi.** Semua
  peserta persaingan harus menggunakan satu otoritas yang dapat ditulis yang pemulihannya mempertahankan epoch.
- **Mencampur pemungutan suara peer lama dengan lease PostgreSQL.** Transisikan semua peserta
  yang diaktifkan melalui rencana yang ditinjau sebelum menerima pekerjaan terkoordinasi.
- **Menghapus baris lease yang kedaluwarsa.** Ini mereset epoch fencing; lepaskan kepemilikan
  tanpa menghapus riwayatnya.
- **Penantian pool/lock tanpa batas.** Konfigurasikan batas waktu akuisisi pool yang terbatas;
  operasi lease sudah membatasi pernyataan SQL dan penantian lock.
- **Memperlakukan `OmnitronSync` sebagai RPC berlatensi rendah.** Ini adalah replikasi
  batch dengan irama penarikan master nominal 15 dtk. Untuk koordinasi lintas daemon
  waktu nyata, gunakan RPC langsung ke layanan yang
  relevan.
- **Mengedit `data/daemon-state.db` milik slave dan mengharapkannya menyebar.**
  Slave berada di hilir konfigurasi master. Suntingan akan ditimpa pada
  sinkronisasi berikutnya.

## Lihat juga {#see-also}

- [Arsitektur](./architecture.md#cluster-subsystem) — tempat
  klaster berada
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [Referensi layanan](./services-reference.md) — `OmnitronFleet`,
  `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [Daemon](./daemon.md#daemon-configuration) — bidang konfigurasi klaster

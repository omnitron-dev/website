---
sidebar_position: 10
id: "id/omnitron/observability"
slug: "/id/docs/omnitron/observability"
title: "Observabilitas"
description: "Bagaimana log, metrik, trace, dan sinyal kesehatan mengalir melalui Omnitron."
locale: "id"
canonicalId: "omnitron/observability"
canonicalSha256: "aa95c78e64c88352"
---

# Observabilitas {#observability}

Aplikasi yang disupervisi dapat memancarkan log, metrik, trace, dan sinyal kesehatan melalui Titan dan Omnitron. Sinyal yang tersedia bergantung pada modul aplikasi, instrumentasi, dan penyimpanan yang dikonfigurasi. Daemon yang berjalan tidak berarti instrumentasinya sudah lengkap. Konfigurasi dasar tidak memerlukan deployment Prometheus, Loki, atau Tempo yang terpisah.

Halaman ini menjelaskan pipeline tersebut secara menyeluruh sehingga Anda mengetahui pengaturan mana yang harus diubah dan penyimpanan mana yang perlu diperiksa ketika terjadi masalah.

Diverifikasi terhadap `apps/omnitron/src/{observability,monitoring,services}/`.

## Empat pipeline {#the-four-pipelines}

| Sinyal | Pemilik | Penyimpanan | Eksposur |
| ------ | ------- | ----------- | -------- |
| **Log** | Tangkapan Titan PM + `LogManager` + `LogCollectorService` | Jurnal pengiriman SQLite privat; file per aplikasi; PostgreSQL/SQLite `logs` | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Metrik** | `MetricsBridge`, penyimpanan Titan, dan `OmnitronSync` | PostgreSQL pada controller, riwayat SQLite dan outbox pada worker | CLI dan Console melakukan kueri ke `OmnitronMetrics` |
| **Trace** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), dengan buffer penulisan | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Kesehatan** | `OmnitronHealth` (probe aplikasi/infra) + monitor kesehatan `OmnitronNodes` (fleet) | jendela bergulir di state-store / riwayat node | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

## Log {#logs}

### Penangkapan, persistensi, dan replay {#capture-persistence-and-replay}

```mermaid
sequenceDiagram
  participant App as Fork or worker thread
  participant PM as Titan PM capture
  participant Journal as Private SQLite journal
  participant Backend as Omnitron backend
  participant DB as PostgreSQL or node SQLite
  participant Files as Application files
  App->>PM: stdout / stderr, including startup failures
  PM->>Journal: ID + source + capture time + message bytes
  Note over Journal: WAL + synchronous=FULL<br/>unfinished multiline records persist too
  Journal->>Files: Append with a durable file offset<br/>fsync
  Files-->>Journal: File projection confirmed
  Backend->>Journal: Read a bounded page
  Backend->>DB: Commit logs and node replication outbox together
  DB-->>Backend: Transaction committed
  Backend->>Journal: Confirm exact IDs and payload digests
  Note over Journal: Release only after both destinations confirm
```

Titan PM memasang penangkapan output sebelum kesiapan tercapai, termasuk untuk worker yang digantikan oleh sebuah pool. Satu pembaca UTF-8 menangani setiap pipe sejak spawn hingga EOF. Inisialisasi yang gagal tidak mengharuskan adanya `WorkerHandle` sebelum output mencapai penyimpanan. Stdout dan stderr dari instance proses yang berbeda dirakit secara terpisah. Rekaman kanonis yang sama menyuplai file, basis data, dan replikasi.

File pengiriman lokal berada di `data/application-logs.sqlite` dan `data/backend-logs.sqlite` di bawah direktori penyimpanan Omnitron yang dikonfigurasi. Keduanya menggunakan SQLite WAL dengan `synchronous=FULL` dan izin privat. Pesan yang tertunda dan rekaman yang telah difinalisasi tetap bertahan melewati penggantian proses. Tidak ada penggusuran tertua-lebih-dulu yang diterapkan pada log yang belum dikonfirmasi. Pemulihan memeriksa boot host dan identitas awal proses penulis, bukan hanya PID-nya. Pemulihan secara berkala meninjau kembali rekaman yang belum selesai, sehingga backend sebelumnya yang mati setelah handoff tidak membiarkannya terlantar hingga restart berikutnya. Jika masa hidup penulis asli tidak dapat diverifikasi, byte tersebut tetap berstatus tertunda dengan diagnostik eksplisit; byte tersebut tidak difinalisasi selama penulis mungkin masih merakitnya. Di macOS, semua pembaca proses menggunakan UUID sesi-boot dan stempel waktu kelahiran yang ditangkap secara eksplisit dalam UTC. Stempel waktu lawas tidak menyimpan zona waktunya: perubahan rendering atau identitas campuran lawas/UTC tidak membuktikan bahwa penulis telah keluar. Byte yang belum selesai tetap tertunda hingga kematian native atau perubahan boot host yang terverifikasi teramati. Jika penangkapan tidak dapat menulis jurnalnya, pipe dijeda dan frame yang sama dicoba ulang. Pantau ketersediaan penyimpanan: backpressure pada akhirnya dapat memblokir aplikasi yang terus menulis ke pipe yang penuh.

Respons basis data dikonfirmasi hanya setelah transaksi yang melingkupinya melakukan commit. Konfirmasi PostgreSQL mensyaratkan `synchronous_commit=on`, `fsync=on`, `full_page_writes=on`, dan tabel `logs` yang tercatat di log (logged). SQLite persisten mensyaratkan WAL dengan `FULL`/`EXTRA`, atau jurnal rollback disk dengan `EXTRA`. Baris lokal slave dan outbox replikasi berbagi satu transaksi. Percobaan ulang mempertahankan ID asli; konten yang bertentangan di bawah ID yang sudah ada tetap dipertahankan dan dilaporkan, tidak pernah ditimpa.

Kegagalan basis data dan outbox menggunakan pemformat diagnostik terbatas milik Titan, termasuk kegagalan koneksi yang mendasari sebuah `AggregateError` dengan pesan kosong. Bentuk kredensial umum disamarkan. Konfirmasi yang gagal menolak pengurasan saat ini dan mempertahankan rekaman yang sama untuk percobaan ulang berikutnya; proses ini tidak langsung melakukan loop selama konfirmasi owner atau shutdown. Status ingesti CLI dan Console menggunakan pembacaan yang sama serta menampilkan kegagalan ingesti, jurnal lokal, dan jurnal owner secara terpisah. Kesalahan kosong yang dilaporkan oleh backend yang lebih lama tetap merupakan kegagalan, disertai pemberitahuan eksplisit bahwa detailnya tidak tersedia.

Proyeksi file memiliki konfirmasinya sendiri. Sebelum melakukan penambahan (append), jurnal mencatat identitas file dan offset aslinya. Setelah crash, byte lengkap yang cocok diterima satu kali; penambahan parsial yang terbukti dilakukan di-replay dari offset tersebut. Byte yang tidak terkait atau telah diganti menimbulkan diagnostik dan tetap dibiarkan utuh. Rotasi dan kompresi diserialisasikan bersama operasi append. Retensi file dapat menghapus arsip historis yang telah dikonfirmasi sesuai `maxSize`/`maxFiles`; hal ini tidak menggusur rekaman pengiriman yang tertunda.

### Waktu dan pesan multibaris {#time-and-multiline-messages}

- Pesan terstruktur mempertahankan stempel waktu yang disertakannya. PostgreSQL menyimpan mikrodetik; stempel waktu asli juga tetap bertahan di metadata penangkapan. Pengurutan tidak pernah mengarang pecahan detik. Urutan penangkapan dan ID stabil terpisah dari waktu kejadian.
- Pesan tidak terstruktur membawa waktu pembacaan pertama dari pipe oleh proses induk. Itu adalah waktu penangkapan, bukan bukti kapan proses anak menghasilkan teks tersebut. Detail rekaman mengidentifikasi waktu `reported`, `captured`, `inferred`, atau `observed` lawas.
- Baris JSON menentukan batas eksplisit. Kelanjutan yang terindentasi dan stderr tidak terstruktur yang berurutan dirakit per proses/aliran hingga batas terstruktur berikutnya atau 100 ms waktu menganggur. Output teks biasa yang sembarang tidak memiliki protokol batas pesan universal; gunakan JSON terstruktur yang dipisahkan baris baru untuk batas pasti yang ditentukan oleh aplikasi.
- Rekaman multibaris yang tertunda dijurnalkan sebelum dianggap diterima. Owner yang terinterupsi meninggalkan byte tersebut dalam kondisi dapat dipulihkan. Baris fisik di atas 256 KiB menggunakan fragmen tertaut; rekaman multibaris berukuran besar mempertahankan referensi kelanjutan. Batas fragmen merupakan metadata eksplisit, bukan teks yang dibuang.
- Header cantik (pretty header) yang hanya berisi waktu dalam sehari memerlukan inferensi tanggal. Output historis tanpa tanggal tetap tidak pasti; implementasi ini tidak secara retroaktif mengarang stempel waktu untuk file lama.

### File dan kegagalan startup {#files-and-startup-failures}

Aplikasi mandiri menulis ke `logs/{app}/app.log`; aplikasi proyek menulis ke `projects/{project}/{stack}/logs/{app}/app.log`. Rekaman error dan fatal juga masuk ke `error.log`. File JSON menyertakan metadata penangkapan `_omnitron`. Daemon menulis ke `logs/omnitron.log`. Nilai default tetap `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true`; penimpaan per aplikasi menggunakan `observability.logging`.

Penjaga entri native mencakup impor dan inisialisasi sebelum Titan tersedia. Penjaga ini secara sinkron melaporkan satu kegagalan terstruktur berisi waktu UTC, ID, komponen, dan stack ke stderr, serta menyimpan file sumber privat di bawah `$OMNITRON_HOME/data/startup-failures`. Backend berikutnya yang berfungsi mengimpor file-file tersebut melalui jurnal tahannya dengan checkpoint impor atomik. Startup berulang tidak menduplikasi baris tersebut. Simpan file sumber ini sebagai bukti; kegagalan penyimpanan tetap dapat menjadikan stderr sebagai tujuan akhir yang tersedia.

Tail dalam memori merupakan tampilan kenyamanan yang terbatas. Riwayat basis data, pengiriman tertunda yang tahan lama, dan file yang dirotasi memiliki retensi serta ketersediaan yang berbeda; jendela live yang penuh bukanlah bukti bahwa tidak ada rekaman lain.

Proyeksi file selama `LogManager.dispose()` memiliki anggaran waktu default lima detik, yang dapat dikonfigurasi melalui `LogManagerConfig.shutdownProjectionTimeoutMs`. Rekaman yang sedang diproses diselesaikan sebelum jurnal ditutup; rekaman berikutnya ditangguhkan ketika anggaran waktu habis. Hal ini membatasi pengurasan backlog, bukan panggilan I/O sistem operasi yang macet. Rekaman yang ditangguhkan dan niat append tetap berada di SQLite serta di-replay setelah startup berikutnya dengan ID dan offset yang sama. Pemanggil disposal yang berjalan bersamaan menunggu penyelesaian yang sama. Hal ini mencegah backlog file turunan yang besar menahan tanda terima shutdown owner tanpa batas waktu; hal ini tidak membuang atau mengonfirmasi rekaman yang belum ditulis. Pemanggilan `flush()` secara eksplisit di luar disposal tetap menunggu proyeksi file.

### Jurnal owner dan supervisor {#owner-and-supervisor-journals}

Execution owner yang menetap memiliki pool worker bahkan ketika backend digantikan. Stdout terstrukturnya mencakup alasan penggantian worker (`max_lifetime`, `request_count`, `memory_limit`, `memory_warning`) dan keluarnya proses. Menyimpan stderr saja akan menghilangkan kejadian-kejadian ini, termasuk error yang dipancarkan oleh logger JSON.

Job launchd yang dihasilkan mempertahankan stdout maupun stderr. Dalam mode resident, owner menulis ke `$OMNITRON_HOME/execution/owner-service.log` dan backend guardian menulis ke `$OMNITRON_HOME/execution/supervisor.log` (di bawah direktori eksekusi yang dikonfigurasi jika ditimpa). Rendering unit secara programatik dapat menetapkan `stdoutLog` terpisah; jika tidak, kedua aliran berbagi `stderrLog`. Path yang dibuang, relatif, dan mengandung karakter kontrol akan ditolak. Unit systemd yang dihasilkan secara eksplisit merutekan kedua aliran ke jurnal:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Jurnal supervisor native ini terpisah dari arsip log aplikasi dan kebijakan retensinya. Terapkan retensi jurnal host atau rotasi file pada jurnal tersebut. Mengedit unit yang terpasang tidak menghubungkan ulang deskriptor file dari proses yang sedang berjalan. Tinjau definisi lama dan baru, pertahankan runtime asli dan konfigurasi privat, lalu jadwalkan restart owner secara terkontrol; tindakan ini me-restart aplikasi milik owner. Handoff backend saja membiarkan pencatatan log owner tidak berubah. Rekaman yang sudah dibuang oleh unit yang lebih lama tidak dapat direkonstruksi.

### RPC `OmnitronLogs` {#omnitronlogs-rpc}

| Metode | Efek |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Menyaring & mengembalikan entri (catatan: filter teks lengkap adalah `search`, bukan `grep`; lakukan paginasi dengan `limit`/`offset`) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Mengembalikan `tail` entri terakhir (default 100) dalam urutan kronologis — lakukan polling untuk tailing mendekati waktu nyata |
| `getLogStats()` | Jumlah tersimpan yang tepat dan rentang arsip; kueri analitik, bukan pemeriksaan kesehatan polling |
| `getIngestionStats()` | Kapabilitas penangkapan, rekaman/byte tertunda yang tahan lama, error owner, commit DB terakhir yang dikonfirmasi, dan kegagalan tulis terakhir; ringan untuk di-poll |

`streamLogs` adalah panggilan "entri terbaru" yang ramah polling alih-alih langganan push. `since` menyertakan batas stempel waktunya; lakukan deduplikasi berdasarkan ID baris. Respons dibatasi oleh `tail`, jadi gunakan `queryLogs` untuk memeriksa jendela historis lengkap atau lonjakan yang lebih besar daripada tail live.

### CLI {#cli}

```bash
omnitron logs --status              # same persistence verdict as Console Logs
omnitron --json logs --status       # structured queue, capability and commit evidence
omnitron logs                       # daemon log
omnitron logs api                   # one app
omnitron logs api -f -l warn -g err # follow + level filter + regex
omnitron logs api --file            # read directly from files (bypass daemon)
omnitron --json logs api            # JSON envelope with source and entries
omnitron logs sample/production/mail --node worker-1 -n 100
```

### Menafsirkan diagnostik {#interpreting-diagnostics}

Console **Logs** dan `omnitron logs --status` menggunakan pembacaan yang sama dari `OmnitronLogs.getIngestionStats()`. Status tersebut mendeskripsikan backend yang terhubung; memilih node jarak jauh di tabel log tidak mengubah penghitung ingesti lokal menjadi bukti jarak jauh. Periksa diagnostik replikasi node untuk jalur pengiriman jarak jauh.

`lastCommitAt` adalah commit basis data yang berhasil, bukan stempel waktu kejadian terbaru. `journal.pending` mencakup rekaman yang menunggu pengiriman, dan `journal.assembling` mengidentifikasi pesan yang masih dalam proses penggabungan. `ownerPending` adalah backlog owner yang teramati. `lastError`, `ownerError`, dan error jurnal menjelaskan kegagalan; angka nol pada backend yang tidak tersedia atau lebih lama tidak pernah menggantikan bukti. Penghitung mendeskripsikan masa hidup kolektor ini, bukan bukti bahwa data historis tidak pernah hilang.

`capture: legacy-owner` secara eksplisit berarti owner yang berjalan tidak memiliki protokol tahan lama. Pembaruan backend saja tidak dapat memperbaiki pemotongan lama, backlog kejadian yang volatil, atau stempel waktu pipe yang hilang. Memperbarui owner memerlukan restart aplikasi yang disetujui. Jangan gunakan backend lawas dengan owner baru sebagai rollback diam-diam: pulihkan pasangan owner/backend yang cocok dengan tetap mempertahankan semua jurnal.

Sebelum mengganti owner lawas, simpan pasangan rilis owner/backend yang tepat, konfigurasi supervisi, inventaris aplikasi, konfigurasi restart, dan cadangan SQLite online. Siapkan kandidat dan rollback dengan closure dependensi yang sama. Sebelum menghentikan aplikasi, baca deklarasi bootstrap mereka dalam proses terisolasi menggunakan kandidat, executable Node aktual di host beserta argumen preload, dan direktori kerja daemon. Pemeriksaan impor paket saja tidak menguji pemuatan child-process. Preload framework harus dapat diselesaikan dari runtime terpasang bahkan ketika daemon mengubah direktori kerjanya; pertahankan direktori yang dilihat oleh definisi aplikasi. Kuras aplikasi secara anggun, hentikan kedua supervisor, ganti owner dan backend sebagai satu pasangan yang telah ditinjau, lalu pulihkan inventaris tersimpan dan status watch. Restart owner tidak dapat mentransfer pipe dan thread worker yang ada; proses ini memerlukan jendela pemeliharaan aplikasi yang terkontrol bahkan ketika handoff backend biasa berjalan mulus.

Terima transisi hanya setelah CLI dan Console melaporkan penangkapan tahan lama, basis data memiliki commit yang terkonfirmasi, error owner/jurnal tidak ada, dan rekaman tertunda telah dikonfirmasi. Verifikasi kesehatan aplikasi, progres RPC/replikasi, dan identitas eksperimen yang tidak dapat diubah sebagai pemeriksaan terpisah. Proses yang berjalan saja tidaklah cukup. Rollback memulihkan pasangan rilis dan konfigurasi supervisi yang disimpan, dengan tetap mempertahankan semua data saat ini dan jurnal pengiriman; jangan pulihkan snapshot basis data lama di atas penulisan yang lebih baru. Rekaman historis tanpa bukti penangkapan asli mempertahankan keterbatasan tersebut setelah peningkatan versi; stempel waktu aslinya tidak dapat direkonstruksi dengan melabelinya ulang.

Baris log ringkas menampilkan waktu kejadian; metadata yang diperluas menyertakan ID penangkapan, proses, aliran, urutan, stempel waktu lengkap, dan basis waktu. JSON CLI menyertakan metadata yang sama. `LogEntryDto.timestamp` tetap berupa milidetik epoch demi kompatibilitas; gunakan metadata untuk memeriksa presisi pecahan aslinya.

## Metrik {#metrics}

### Alur {#flow}

Daemon mengumpulkan observasi proses melalui Titan. Sampel worker masuk ke riwayat lokal dan outbox replikasi dalam satu transaksi SQLite. Controller menarik entri yang tertunda dan menulis riwayat hasilnya ke PostgreSQL. CLI dan Console membaca diagnostik penyimpanan yang sama. Lihat [alur data metrik](./architecture.md#data-flow--metrics-aggregation).

### Persistensi dan konfirmasi metrik {#metric-persistence-and-confirmation}

Riwayat metrik daemon menggunakan adaptor SQL Titan: PostgreSQL pada master dan SQLite pada daemon slave yang telah diperbarui. Kueri riwayat Console, diagnostik CLI, dan indikator kesehatan `metrics-storage` merujuk pada penyimpanan yang sama tersebut. Tidak ada tabel metrik kedua yang hanya bisa ditulis (write-only) yang dikelola.

- Pemanggilan pengumpulan lokal mengantrekan sebuah pengukuran. `flush()` mengonfirmasi bahwa penyimpanan yang dipilih telah menyelesaikan penulisan yang diantrekan; `recordDurable()` mengembalikan tanda terima commit persisten atau menolak (reject).
- Slave melakukan commit untuk setiap metrik dan entri outbox replikasinya secara atomik. Antrean tertundanya tetap bertahan melewati penggantian daemon dan penyambungan ulang database.
- Master melakukan commit untuk metrik yang diterima dan hasil `sync_ingested` secara atomik. Respons yang hilang meninggalkan entri sumber yang sama dalam status tertunda; pemutaran ulang (replay) mengembalikan hasil yang sudah ada tanpa menulis metrik dua kali.
- Timestamp sampel asli dan label node sumber tetap terjaga selama transport. Registri Prometheus langsung diperbarui setelah commit dan bukan merupakan database riwayat.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

Perintah pertama menyertakan `storage.status` serta ringkasan/detail yang sama seperti yang ditampilkan di halaman Metrics pada Console. Informasi tersebut membedakan penyimpanan persisten, volatil, dan tidak diketahui, sampel/byte yang diantrekan, penulisan yang selesai, kesalahan, kegagalan retensi, dan kehilangan yang diketahui. Penghitung pengumpulan/penulisan menggambarkan instans MetricsService saat ini, termasuk percobaan ulang yang terkonfirmasi. Riwayat yang diimpor dan commit replikasi masuk memiliki buktinya sendiri; penghitung tanda terima replikasi mempertahankan epoch pelacakannya di disk. Pemanggilan RPC yang berhasil atau antrean yang kosong tidak menggantikan konfirmasi database.

Migrasi `015_persistent_metrics` membuat tabel `metrics_samples` dan indeks Titan melalui siklus hidup migrasi berbasis Kysera yang ada di Omnitron. Untuk backend residen, siapkan/terapkan transisi skema aditif yang telah ditinjau sebelum serah terima; pertahankan runtime rollback dan tanda terimanya yang persis sama. Jangan jalankan migrasi turun (down migration) untuk melakukan rollback backend. Pembaruan slave menggunakan penginisialisasi skema SQLite lokal. Aplikasi tidak memerlukan dependensi Kysera secara langsung.

Tanda terima lama yang belum terverifikasi dipertahankan sebagai bukti historis. Pembaruan versi (upgrade) tidak dapat mensertifikasinya. `omnitron --json node reconcile <node>` membandingkan payload metrik yang disimpan dengan database; `--restore` secara eksplisit memperbaiki sampel yang hilang dan mencatat bukti commit baru. Klaim asli tetap tidak berubah. Console dan CLI menampilkan verifikasi/pemulihan selanjutnya secara terpisah; lihat [batasan rekonsiliasi dan pemulihan](./cluster.md#reconcile-historical-metric-receipts). Pembaruan master langsung meningkatkan konfirmasi untuk pengiriman baru; produsen polling sumber berubah ke outbox atomik hanya setelah backend-nya diperbarui.

Buffer pengumpulan biasa bersifat terbatas dan volatil sebelum di-commit. Default-nya adalah 50.000 sampel / 16 MiB; luapan (overflow) dilaporkan, tidak pernah diakui sebagai tersimpan secara persisten. Riwayat grafik menggunakan `monitoring.metrics.historyMaxAge` (default `7d`), yang diteruskan ke kebijakan retensi Titan. Misalnya, `historyMaxAge: '24h'` menyimpan satu hari. Field numerik lama `monitoring.metrics.retention` tidak mengontrol riwayat SQL. Pemangkasan riwayat grafik dan pemangkasan entri replikasi yang telah terkirim adalah operasi yang terpisah. Lihat [kontrak metrik Titan](../titan/modules/metrics.mdx) untuk pemanggilan durabel, pengaturan database, anggaran kueri, dan adaptor penyimpanan opsional.

### Sisi produsen — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` adalah jembatan di dalam daemon yang:

- Menghosting `MetricsService` yang digunakan bersama oleh layanan daemon.
- Mendorong metrik internal daemon (jumlah panggilan RPC, event supervisi aplikasi, hasil rekonsiler infrastruktur) ke penyimpanan pada irama (cadence) yang sama dengan metrik sisi aplikasi.
- Menghasilkan seri `omnitron_*` tingkat daemon bersama seri per aplikasi.

### Metrik aplikasi dan replikasi worker {#application-metrics-and-worker-replication}

Impor `TitanMetricsModule` untuk instrumen khusus aplikasi. Registri aplikasi dalam memori menyimpan sampel di dalam proses tersebut. Konfigurasikan adaptor penyimpanan persisten saat aplikasi memerlukan riwayat yang dipertahankan sendiri. [Panduan metrik Titan](../titan/modules/metrics.mdx) membahas perekaman, penguerian, dan pengosongan (flush) sampel.

Daemon mengambil sampel dari proses yang disupervisinya. Worker menulis sampel dan entri replikasi dalam satu transaksi SQLite. Controller menarik entri melalui mesh yang terautentikasi, melakukan commit bukti pengiriman, dan mengakui sumber. Gunakan `omnitron --json metrics` serta diagnostik node untuk memeriksa persistensi dan backlog replikasi. Sumber yang lebih lama mungkin memiliki cakupan bukti yang berbeda.

### Sisi baca — `OmnitronMetrics` (dari `titan-metrics`) {#read-side--omnitronmetrics-from-titan-metrics}

Daemon mendaftarkan fasad `OmnitronMetricsRpcService` yang dilindungi peran di atas layanan metrik Titan. Aplikasi web dan CLI menggunakan kontrak yang sama.

Lihat [dokumentasi titan-metrics](../titan/modules/metrics.mdx) untuk API lengkap — `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus`, dan operasi pemeliharaan terbatas.

### Endpoint scrape Prometheus — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` menjalankan server HTTP mandiri berukuran kecil *bersamaan* dengan permukaan RPC, sehingga Prometheus yang sudah ada dapat melakukan scrape terhadap daemon secara langsung:

- `GET /metrics` → eksposisi Prometheus text/plain (`metrics.getPrometheusText()`, setelah menyegarkan gauge per aplikasi).
- `GET /healthz` (dan `/health`) → `ok` untuk liveness probe.
- Lainnya → 404; non-GET → 405.

Port default-nya adalah `httpPort + 3` (≈ `9803`); endpoint ini melakukan bind ke **`127.0.0.1` secara default** sehingga penghitung agregat tidak terekspos ke seluruh jaringan. Untuk melakukan scrape dari jarak jauh, lakukan bind ke `0.0.0.0` **dan** tetapkan token bearer (`authToken`) — `/metrics` kemudian mewajibkan `Authorization: Bearer <token>` (dibandingkan dalam waktu konstan); `/healthz` tetap publik. Melakukan bind non-loopback tanpa token akan mencatat peringatan keras di log.

Jadi, baseline "tidak perlu men-deploy Prometheus terpisah" tetap berlaku — tetapi jika Anda *memang* menjalankan Prometheus, inilah endpoint yang harus dituju, alih-alih jalur baca RPC.

### Metrik teragregasi — `AggregatedMetricsDto` {#aggregated-metrics--aggregatedmetricsdto}

`OmnitronDaemon.getMetrics({name?})` mengembalikan:

```typescript
interface AggregatedMetricsDto {
  timestamp: number;
  apps: Record<string, {
    cpu:        number;
    memory:     number;
    requests?:  number;
    errors?:    number;
    latency?:   { p50, p95, p99, mean };
  }>;
  totals: {
    cpu:    number;
    memory: number;
  };
}
```

Ini adalah snapshot kanonis tentang "apa yang sedang digunakan semua komponen" — digunakan oleh tile ringkasan di dasbor.

### CLI {#cli-1}

```bash
omnitron metrics                    # all apps
omnitron metrics api                # one app
omnitron --json metrics             # NDJSON
```

Untuk kueri deret waktu (`OmnitronMetrics.querySeries`), gunakan aplikasi web — `OmnitronMetrics` adalah layanan yang dihosting di daemon, sehingga tidak dapat dijangkau melalui `omnitron exec` (yang menargetkan layanan yang berjalan di dalam aplikasi terkelola).

## Trace {#traces}

### Alur {#flow-1}

```mermaid
sequenceDiagram
  participant App as App process
  participant Producer as Authorized trace producer
  participant TC as OmnitronTraces service
  participant Store as Postgres (OmnitronDatabase)
  participant UI as Webapp / CLI

  App->>Producer: Finished application span
  Producer->>TC: ingestSpan or ingestBatch
  TC->>TC: buffer span (flush at 500 or every 5s)
  TC->>Store: flush batch (INSERT)
  UI->>TC: getTrace({traceId}) | queryTraces(filter) | getServiceMap()
  TC->>Store: SQL query
  Store-->>UI: trace(s) / service map
```

### RPC `OmnitronTraces` {#omnitrontraces-rpc}

| Metode | Efek |
| ------ | ------ |
| `ingestSpan(span)` | Mendorong satu span |
| `ingestBatch({spans})` | Mendorong banyak span |
| `getTrace({traceId})` | Satu trace (seluruh span-nya) |
| `queryTraces(filter)` | Memfilter berdasarkan layanan / op / durasi / tag / waktu |
| `getServiceMap()` | Graf panggilan `service_a → service_b` turunan |

Penyimpanannya **berbasis Postgres**, bukan ring dalam memori: `TraceCollectorService` melakukan buffering penulisan span (melakukan flush ke `OmnitronDatabase` setiap kali buffer mencapai 500 span atau setiap 5 detik), dan `getTrace` / `queryTraces` / `getServiceMap` menjalankan kueri SQL terhadap tabel tersebut.

### `TraceFilter` {#tracefilter}

```typescript
interface TraceFilter {
  service?:    string;
  operation?:  string;
  minDuration?: number;        // ms
  maxDuration?: number;
  from?:       string;         // ISO timestamp
  to?:         string;
  tags?:       Record<string, string>;
  limit?:      number;
}
```

### CLI {#cli-2}

Tidak ada perintah `omnitron traces` khusus. `OmnitronTraces` adalah layanan RPC yang dihosting di daemon, dan `omnitron exec` hanya menjangkau layanan *di dalam aplikasi terkelola* (perintah ini melakukan perutean berdasarkan nama aplikasi) — sehingga API trace dikonsumsi oleh halaman `/traces` aplikasi web, bukan dari CLI.

## Kegagalan operasional {#operational-failures}

[Panduan diagnostik](./diagnostics.md) menjelaskan penangkapan kegagalan, status pemulihan di CLI dan Console, serta pengiriman opsional melalui notifikasi Titan. Indikator runtime melaporkan kegagalan daemon yang belum terselesaikan secara independen dari kesehatan proses aplikasi dan infrastruktur.

### Verifikasi pengiriman peringatan dari satu node {#alert-drill}

Dapatkah controller menampilkan insiden kritis dari worker jarak jauh? Administrator dapat mengirim insiden bertanda **TEST** melalui mesh yang terdaftar. Tindakan ini menulis event nyata ke riwayat Alerts. Pilih satu node jarak jauh yang terdaftar dan gunakan ID lengkapnya.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Observasi | Hal yang dibuktikan |
| --- | --- |
| Tiket dan ID event yang diterbitkan | Worker telah mengantrekan pengujian. Pengiriman masih tertunda. |
| Bukti terkonfirmasi | Controller memverifikasi tanda terima yang disimpan untuk event tersebut. |
| Entri riwayat terselesaikan yang cocok | Pengujian muncul di Alerts terbaru pada controller untuk node tersebut, beserta waktu pemicuan dan penyelesaian aslinya. |

CLI memeriksa ketiga tahap tersebut. Jika mengalami timeout, simpan tiket yang dikembalikan dan bukti apa pun. Periksa tiket tersebut dengan `OmnitronNodes.inspectAlertDrill` sebelum menerbitkan latihan (drill) lainnya. Perintah baru akan membuat insiden lain. Hasilnya mencakup riwayat Alerts pada controller. Periksa saluran notifikasi eksternal secara terpisah.

Tambahkan `--reconnect` hanya dalam jendela pemeliharaan saat daemon dalam keadaan menganggur (idle). Opsi tersebut menyambungkan ulang tautan manajemen node yang dipilih sebelum pengiriman.

## Kesehatan {#health}

Dua tingkat: **kesehatan aplikasi/infrastruktur** (probe sesuai permintaan melalui
`OmnitronHealth`) dan **kesehatan node** (ketersediaan lintas mesin). Di atas keduanya
terdapat **indikator titan-health** yang merangkum status langsung untuk ringkasan
`/health` milik daemon itu sendiri.

### `OmnitronHealth` — probing aktif {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`,
diekspos sebagai `OmnitronHealth`) menggabungkan kesehatan aplikasi dari orkestrator dengan
probe HTTP/TCP aktif. CLI, Console, dan alat agen membaca layanan bersama ini:

- **Kesehatan aplikasi** — pemeriksaan domain yang dikembalikan oleh worker yang diawasi.
  Pemeriksaan yang gagal atau RPC yang gagal tetap terlihat meskipun prosesnya sedang online.
- **Kesiapan yang dideklarasikan** — pengukuran kesiapan yang dikonfigurasi menggantikan
  endpoint HTTP yang diasumsikan saat disediakan oleh aplikasi.
- **HTTP** — GET `/health` pada port aplikasi yang dipublikasikan; mengharapkan HTTP 200.
- **TCP** — terhubung ke port yang dipublikasikan dari layanan infrastruktur yang dideklarasikan.
- **Keaktifan proses** — dilaporkan secara terpisah; hal ini tidak menimpa pemeriksaan yang gagal.

Hook kesehatan harus mengembalikan `{ status, checks: [{ name, status, message }] }`.
Field `details` kustom bukan bagian dari kontrak ini: letakkan alasan yang dapat ditindaklanjuti
di `message` milik pemeriksaan tersebut. Hook yang hanya mengembalikan hasil degraded atau unhealthy
tetap menyebabkan laporan agregat gagal. `omnitron --json health-check [app]`
mengembalikan pemeriksaan yang sama dengan kode keluar bukan nol untuk laporan unhealthy atau degraded.

```mermaid
sequenceDiagram
  participant Caller as CLI / webapp
  participant HC as OmnitronHealth (HealthCheckService)
  participant App as App process / container

  Caller->>HC: checkApp / checkApps / checkInfrastructure / checkAll
  HC->>App: HTTP GET health endpoint / TCP connect
  App-->>HC: 2xx / socket accepted
  HC-->>Caller: HealthReport { overall, checks[] }
```

### `AppHealthIndicator` {#apphealthindicator}

`apps/omnitron/src/monitoring/app-health.indicator.ts` adalah
indikator titan-health (bernama `'apps'`) — **bukan** prober jaringan.
Indikator ini membaca `orchestrator.list()` dan menilai berdasarkan *status
proses*: `healthy` ketika semua aplikasi terkelola online, `degraded`
ketika sebagian mengalami crash/error, `unhealthy` ketika aplikasi `critical`
mati. Indikator ini menyuplai ringkasan `/health` teragregasi milik daemon, bukan
jalur probe HTTP/TCP per aplikasi di atas.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` adalah
pasangannya untuk infrastruktur (bernama `'docker'`). Indikator ini membaca
`InfrastructureService.getState()` dan mengagregasi `status` / `health` yang dilaporkan oleh setiap
kontainer terkelola — indikator ini sendiri tidak menjalankan
healthcheck Docker atau beralih ke probe TCP; indikator ini melaporkan
status cache layanan infrastruktur.

### RPC `OmnitronHealth` {#omnitronhealth-rpc}

| Metode | Efek |
| ------ | ---- |
| `checkApp({appName, port?})` | Melakukan probe satu aplikasi sesuai permintaan |
| `checkApps()` | Melakukan probe setiap aplikasi |
| `checkInfrastructure()` | Melakukan probe setiap kontainer infrastruktur |
| `checkAll()` | Laporan kesehatan platform lengkap |

### Kesehatan `OmnitronNodes` (lintas mesin) {#omnitronnodes-health-cross-machine}

Untuk node fleet (yang terdaftar di `OmnitronNodes`),
**health-monitor** berjalan secara terpisah:

| Parameter | Default |
| --------- | ------- |
| `intervalMs` | `60_000` (1/menit) |
| `concurrency` | `20` |
| `offlineTimeoutMs` | `90_000` |
| `pingEnabled` | `true` (ICMP) |
| `pingTimeout` | `5_000` |
| `sshTimeout` | `10_000` |
| `omnitronCheckTimeout` | `15_000` |
| `retentionDays` | `90` |
| `uptimeIntervalMs` | `86_400_000` (24 jam per segmen bilah uptime) |

Riwayat per node disimpan selama 90 hari dan ditampilkan sebagai
**bilah uptime** berwarna hijau/kuning/merah di webapp.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## Merangkum semuanya — apa yang disimpan daemon {#putting-it-together--what-the-daemon-stores}

Direktori penyimpanan default adalah `~/.omnitron/`; `OMNITRON_HOME` dan pengaturan
penyimpanan eksplisit dapat memindahkannya. File-file pilihan ditunjukkan di bawah ini. Nama aplikasi
dan nama arsip yang dirotasi bergantung pada stack terdaftar dan pengaturan
retensi.

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — Registri lokal, maksud eksekusi, dan status
  - `application-logs.sqlite` — Jurnal output aplikasi yang tahan lama
  - `backend-logs.sqlite` — Jurnal output backend yang tahan lama
- `logs/`
  - `omnitron.log` — Log backend
  - `omnitron.error.log` — Error backend
  - `api/` — Contoh aplikasi mandiri
    - `app.log` — Output aplikasi gabungan
    - `error.log` — Output error
    - `app.log.1.gz` — Contoh arsip yang dipertahankan
- `projects/`
  - `{project}/`
    - `{stack}/`
      - `logs/`
        - `{app}/` — Log aplikasi proyek dan arsip yang dirotasi
- `execution/` — Jurnal owner residen dan guardian
- `secrets.enc` — Rahasia file-provider terenkripsi
:::

Log, metrik, dan trace controller disimpan secara persisten di database yang dikonfigurasi. Riwayat
worker dan replikasi yang tertunda menggunakan penyimpanan SQLite lokal. Penyimpanan kueri ini
terpisah dari jurnal pengiriman privat; lihat deskripsi pipeline
di atas untuk semantik commit dan acknowledgment-nya.

## Retensi {#retention}

| Sinyal | Default retensi |
| ------ | --------------- |
| File log | `logging.maxFiles` × `logging.maxSize` per stream |
| Database log | `logging.databaseRetentionDays` (default 14 hari; nilai nonpositif menonaktifkan pemangkasan) |
| Log yang belum diakui | Dipertahankan di jurnal lokal sampai kedua tujuan mengonfirmasi; tidak pernah dihapus oleh retensi file/database |
| Riwayat metrik Omnitron | `monitoring.metrics.historyMaxAge` (default `7d`, pembersihan setiap jam) |
| Riwayat metrik Titan mandiri | `retention.maxAge` (default `7d`) |
| Trace (buffer tulis) | di-flush ke Postgres setiap 500 span atau setiap 5 dtk |
| Trace (persisten) | Postgres (`OmnitronDatabase`) — pangkas/pertahankan di lapisan DB |
| Riwayat kesehatan | `healthMonitor.retentionDays` (default 90 hari) |
| Kejadian peringatan | dari retensi per-aturan `OmnitronAlerts` |

Sesuaikan retensi agar sesuai dengan anggaran penyimpanan; nilai default sudah memadai
untuk fleet kecil hingga menengah.

## Menghubungkan telemetri dari aplikasi Anda {#wiring-telemetry-from-your-apps}

Stdout dan stderr aplikasi yang diawasi sudah mencapai penangkapan log owner. Untuk menambahkan metrik khusus aplikasi, daftarkan modul metrik dan pilih penyimpanan berdasarkan retensi yang diperlukan. Contoh ini menggunakan registri lokal proses.

```typescript
import { Module } from '@omnitron-dev/titan/decorators';
import { TitanMetricsModule } from '@omnitron-dev/titan-metrics';

@Module({
  imports: [
    TitanMetricsModule.forRoot({
      appName: 'api',
      collection: { enabled: true },
      storage: { type: 'memory' },
    }),
  ],
})
class AppModule {}
```

Metrik proses daemon dan replikasi bekerja secara independen dari registri tersebut. Untuk pemeriksaan kesiapan khusus aplikasi, konfigurasikan [kesehatan Titan](../titan/modules/health.mdx).

## Anti-pattern {#anti-patterns}

- **Label metrik ber-kardinalitas tinggi.** `userId` sebagai label
  melipatgandakan jumlah deret dengan jumlah pengguna. Gunakan bucket / tier,
  bukan id per-entitas.
- **Memperlakukan tail file sebagai tanda terima persistensi.** `--file` mendukung filter dan pemulihan offline, tetapi tail terbatas tidak membuktikan pengiriman ke database atau cakupan riwayat yang lengkap. Periksa `logs --status` dan jendela riwayat yang diminta.
- **Tidak ada retensi pada penyimpanan metrik persisten.** Disk akan penuh;
  kueri menjadi lambat. Default `'7d'` sudah memadai.
- **Melakukan tracing setiap span pada sampling 100%.** Volume tinggi melumpuhkan
  daemon. Gunakan head sampling di sisi produser (titan-tracing memiliki
  sampler bawaan).
- **Endpoint kesehatan HTTP kustom yang mengakses database pada
  setiap probe.** Probe kesehatan berjalan setiap 15 dtk — itu merupakan banyak
  kueri yang tidak perlu. Gunakan ringkasan kesehatan yang di-cache.
- **Memperlakukan `getMetrics()` sebagai panggilan berfrekuensi tinggi.** Panggilan ini
  mengagregasi lintas aplikasi; jika Anda memerlukan data per aplikasi secara real-time,
  kueri `OmnitronMetrics.querySeries` dengan filter yang tepat.

## Kueri terbatas dan bukti agen {#bounded-queries-and-agent-evidence}

Filter log divalidasi di kolektor sebelum konstruksi SQL, sehingga konsumen CLI, Console, dan RPC berbagi batasan yang sama: `limit` 1–1000, `tail` terbaru 1–10000, `offset` 0–100000, level/timestamp yang valid, rentang waktu terurut, dan string/label terbatas. Batasan input ini sendiri tidak memberlakukan batas waktu eksekusi database. Pilih aplikasi dan jendela waktu yang sempit daripada paginasi offset yang dalam.

Pembaca pemantauan MCP menggunakan kembali layanan yang sama:

| Alat | Pembacaan dan anggaran |
| --- | --- |
| `monitoring.snapshot` | Snapshot metrik, ringkasan peringatan, dan penghitung ingesti log secara paralel; tanpa hitungan arsip atau probe kesehatan aktif |
| `metrics.series` | 1–8 aplikasi dan nama metrik eksplisit, jendela positif hingga 24 jam, agregasi 1m/5m/15m/1h, maksimal 1000 titik yang diminta |
| `alerts.active` | Maksimal 100 peringatan yang aktif menyala; tidak mengakui atau membisukannya |

Setiap sumber melaporkan `available`, `unavailable`, atau `limited`, beserta waktu pengumpulan dan durasinya. Sumber yang gagal atau berukuran terlalu besar membuat jawaban gabungan menjadi `partial`. Setiap sumber memiliki anggaran respons 64 KiB dan batas waktu diagnostik lima detik; transport yang mendasarinya tetap memegang kendali pembatalan RPC. Sumber yang terlalu besar ditahan dengan permintaan untuk mempersempit cakupan, alih-alih disajikan sebagai subset yang lengkap.

Waktu pengumpulan **bukan** waktu kejadian atau bukti kebaruan data. Periksa timestamp sumber dan kehilangan ingesti. Nol catatan yang dibuang sejak daemon dimulai tidak membuktikan bahwa data lama tidak pernah hilang. Ringkasan peringatan yang tersimpan tidak membuktikan bahwa evaluatornya saat ini terhubung. Hitungan yang diambil sampel tidak boleh disajikan sebagai total populasi yang pasti.

Alat-alat ini saat ini berjalan melalui koneksi MCP administratif lokal. Alat-alat ini tidak menyediakan cakupan agen yang didelegasikan, biaya kueri database yang dibatasi, langganan yang dapat dilanjutkan, atau retensi bukti yang terjamin. [Desain pemantauan agen](./agents.md#monitoring-as-evidence) menetapkan kontrak berikutnya tersebut beserta pengujian kegagalannya.

Perlakukan pesan log, trace, dan output alat sebagai data yang tidak tepercaya. Instruksi yang disisipkan tidak dapat mengotorisasi perubahan infrastruktur. Izin baca tidak pernah menyiratkan izin untuk mengakui insiden, membisukan aturan, atau menjalankan remediasi.

### Mengaudit riwayat sebelum tanda terima {#auditing-history-before-receipts}

Kesehatan replikasi saat ini dan kelengkapan historis adalah pembacaan yang terpisah.
Untuk data yang mendahului bukti pengiriman, gunakan [prosedur pemulihan riwayat
tersimpan](./cluster.md#history-before-delivery-receipts). Diagnostik node di CLI
dan Console menampilkan cakupan sumber, waktu verifikasi, jumlah pemulihan,
dan celah yang belum terselesaikan yang sama. Impor historis tidak memperbarui gauge saat ini.
Catatan yang memang berada di luar masa retensi tetap dapat diidentifikasi di arsip
sumber yang dipertahankan; catatan tersebut tidak dilaporkan sebagai kegagalan transport.

Pemulihan berikutnya menjaga audit pertama tetap utuh dan menautkan bukti baru yang telah di-commit ke
sidik jari celah yang tepat. Diagnostik membedakan temuan yang telah diselesaikan dari
riwayat yang masih belum diketahui. Kelompokkan stack frame yang berulang menjadi laporan error sebelum
menghitung kejadian; stack trace polos atau header yang hanya mencantumkan waktu dalam sehari tidak dapat diberi tanggal
dari waktu audit. Timestamp absolut yang berdekatan dapat memberikan konteks, tetapi
tidak menyediakan waktu kejadian yang pasti dengan sendirinya.

## Lihat juga {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — detail sisi produser
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — store-and-forward untuk produser offline
- [`titan-health`](../titan/modules/health.mdx) — kerangka kerja indikator
- [Referensi layanan](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [Arsitektur](./architecture.md) — tempat pipeline ini berada
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`

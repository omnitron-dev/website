---
sidebar_position: 10
id: "id/omnitron/observability"
slug: "/id/docs/omnitron/observability"
title: "Observabilitas"
description: "Bagaimana log, metrik, trace, dan status kesehatan mengalir melalui Omnitron."
locale: "id"
canonicalId: "omnitron/observability"
canonicalSha256: "a427b6977d7e6e9b"
---

# Observabilitas {#observability}

Aplikasi yang disupervisi dapat memancarkan sinyal log, metrik, trace, dan kesehatan melalui Titan dan Omnitron. Sinyal yang tersedia bergantung pada modul aplikasi, instrumentasi, dan penyimpanan yang dikonfigurasi. Daemon yang berjalan tidak berarti instrumentasinya lengkap. Konfigurasi dasar tidak memerlukan deployment Prometheus, Loki, atau Tempo secara terpisah.

Halaman ini menjelaskan pipeline tersebut secara menyeluruh sehingga Anda mengetahui
pengaturan mana yang perlu diubah dan penyimpanan mana yang perlu diperiksa ketika terjadi
masalah.

Diverifikasi terhadap `apps/omnitron/src/{observability,monitoring,services}/`.

## Empat pipeline {#the-four-pipelines}

| Sinyal | Pemilik | Penyimpanan | Eksposur |
| ------ | ------- | ----------- | -------- |
| **Log** | Penangkapan Titan PM + `LogManager` + `LogCollectorService` | Jurnal pengiriman SQLite privat; berkas per aplikasi; PostgreSQL/SQLite `logs` | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Metrik** | `MetricsBridge`, penyimpanan Titan, dan `OmnitronSync` | PostgreSQL pada controller, riwayat SQLite dan outbox pada worker | CLI dan Console melakukan kueri ke `OmnitronMetrics` |
| **Trace** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), disangga saat penulisan (write-buffered) | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Kesehatan** | `OmnitronHealth` (probe aplikasi/infra) + monitor kesehatan `OmnitronNodes` (armada) | jendela bergulir di state-store / riwayat node | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

## Log {#logs}

### Penangkapan, persistensi, dan pemutaran ulang {#capture-persistence-and-replay}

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

Titan PM memasang penangkap keluaran sebelum status kesiapan (readiness), termasuk untuk worker yang digantikan oleh sebuah pool. Satu pembaca UTF-8 menangani setiap pipe mulai dari spawn hingga EOF. Inisialisasi yang gagal tidak mensyaratkan keberadaan `WorkerHandle` sebelum keluaran mencapai penyimpanan. Stdout dan stderr dari instance proses yang berbeda dirangkai secara terpisah. Rekaman kanonis yang sama menyuplai berkas, basis data, dan replikasi.

Berkas pengiriman lokal adalah `data/application-logs.sqlite` dan `data/backend-logs.sqlite` di bawah direktori penyimpanan Omnitron yang dikonfigurasi. Keduanya menggunakan SQLite WAL dengan `synchronous=FULL` dan izin akses privat. Pesan yang tertunda dan rekaman yang telah difinalisasi tetap bertahan saat proses diganti. Tidak ada penggusuran berdasarkan urutan terlama (oldest-first eviction) yang diterapkan pada log yang belum diakui. Pemulihan memeriksa identitas boot host dan waktu mulai proses penulis, bukan sekadar PID-nya. Pemulihan ini secara berkala meninjau kembali rekaman yang belum selesai, sehingga backend sebelumnya yang mati setelah handoff tidak membuatnya telantar hingga restart berikutnya. Jika masa hidup penulis asli tidak dapat diverifikasi, byte tersebut tetap tertunda dengan diagnostik eksplisit; byte tersebut tidak difinalisasi selama penulisnya mungkin masih merangkainya. Di macOS, semua pembaca proses menggunakan UUID sesi boot dan stempel waktu kelahiran proses yang ditangkap secara eksplisit dalam UTC. Stempel waktu lama (legacy) tidak menyimpan zona waktunya: perubahan tampilan atau identitas campuran legacy/UTC tidak membuktikan bahwa penulis telah keluar. Byte yang belum selesai tetap tertunda hingga kematian proses terdeteksi secara native atau perubahan boot host yang terverifikasi teramati. Jika penangkap tidak dapat menulis jurnalnya, pipe dijeda dan frame yang sama dicoba ulang. Pantau ketersediaan penyimpanan: backpressure pada akhirnya dapat memblokir aplikasi yang terus menulis ke pipe yang penuh.

Respons basis data baru diakui setelah transaksi yang melingkupinya selesai di-commit. Konfirmasi PostgreSQL memerlukan `synchronous_commit=on`, `fsync=on`, `full_page_writes=on`, dan tabel `logs` yang tercatat (logged). SQLite persisten memerlukan WAL dengan `FULL`/`EXTRA`, atau jurnal rollback disk dengan `EXTRA`. Baris lokal milik slave dan outbox replikasi berbagi satu transaksi yang sama. Percobaan ulang mempertahankan ID asli; konten yang bertentangan di bawah ID yang sudah ada dipertahankan dan dilaporkan, tidak pernah ditimpa.

Kegagalan basis data dan outbox menggunakan pemformat diagnostik terbatas milik Titan, termasuk kegagalan koneksi yang mendasari suatu `AggregateError` dengan pesan kosong. Bentuk kredensial yang umum disensor (redacted). Konfirmasi yang gagal menolak pengosongan (drain) saat ini dan mempertahankan rekaman yang sama untuk dicoba ulang nanti; hal ini tidak langsung melakukan perulangan selama pengakuan pemilik atau saat shutdown. Status ingesti CLI dan Console menggunakan pembacaan yang sama dan menampilkan kegagalan ingesti, jurnal lokal, dan jurnal pemilik secara terpisah. Galat kosong yang dilaporkan oleh backend versi lama tetap dianggap sebagai kegagalan, disertai pemberitahuan eksplisit bahwa detailnya tidak tersedia.

Proyeksi berkas memiliki pengakuannya sendiri. Sebelum menambahkan data (append), jurnal mencatat identitas berkas dan offset aslinya. Setelah crash, byte lengkap yang cocok diterima satu kali; penambahan parsial yang terbukti diputar ulang dari offset tersebut. Byte yang tidak terkait atau telah diganti akan memicu diagnostik dan dibiarkan utuh. Rotasi dan kompresi diserialisasi bersama operasi penambahan. Retensi berkas dapat menghapus arsip historis yang telah diakui sesuai `maxSize`/`maxFiles`; hal ini tidak menggusur rekaman pengiriman yang masih tertunda.

### Waktu dan pesan multibaris {#time-and-multiline-messages}

- Pesan terstruktur mempertahankan stempel waktu yang disertakannya. PostgreSQL menyimpan hingga tingkat mikrodetik; stempel waktu asli juga tetap tersimpan dalam metadata penangkapan. Pengurutan tidak pernah mengarang pecahan detik. Urutan penangkapan dan ID stabil terpisah dari waktu kejadian.
- Pesan tidak terstruktur membawa waktu pembacaan pertama oleh induk dari pipe. Itu adalah waktu penangkapan, bukan bukti kapan proses anak menghasilkan teks tersebut. Detail rekaman mengidentifikasi waktu sebagai `reported`, `captured`, `inferred`, atau `observed` versi lama.
- Baris JSON menentukan batas pesan secara eksplisit. Lanjutan yang berindentasi dan stderr tidak terstruktur yang berurutan dirangkai per proses/aliran hingga batas terstruktur berikutnya atau waktu diam selama 100 ms. Keluaran teks biasa sembarang tidak memiliki protokol batas pesan yang universal; gunakan JSON terstruktur yang dipisahkan baris baru (newline-delimited) untuk batas yang ditentukan aplikasi secara tepat.
- Rekaman multibaris yang tertunda dicatat ke jurnal sebelum dianggap diterima. Pemilik yang terhenti mendadak membiarkan byte tersebut tetap dapat dipulihkan. Baris fisik di atas 256 KiB menggunakan fragmen tertaut; rekaman multibaris yang melebihi batas ukuran mempertahankan referensi lanjutan. Batas fragmen merupakan metadata eksplisit, bukan teks yang dibuang.
- Header ringkas yang hanya mencantumkan waktu harian (time-of-day) memerlukan inferensi tanggal. Keluaran historis tanpa tanggal tetap bersifat tidak pasti; implementasi ini tidak mengarang stempel waktu secara retroaktif untuk berkas lama.

### Berkas dan kegagalan startup {#files-and-startup-failures}

Aplikasi mandiri menulis ke `logs/{app}/app.log`; aplikasi proyek menulis ke `projects/{project}/{stack}/logs/{app}/app.log`. Rekaman error dan fatal juga masuk ke `error.log`. Berkas JSON menyertakan metadata penangkapan `_omnitron`. Daemon menulis ke `logs/omnitron.log`. Nilai default tetap `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true`; penimpaan per aplikasi menggunakan `observability.logging`.

Penjaga entri native (native entry guards) mencakup impor dan inisialisasi sebelum Titan tersedia. Mereka melaporkan secara sinkron satu kegagalan terstruktur berisi waktu UTC, ID, komponen, dan stack ke stderr, serta menyimpan berkas sumber privat di bawah `$OMNITRON_HOME/data/startup-failures`. Backend berikutnya yang berfungsi mengimpor berkas tersebut melalui jurnal tahan lamanya dengan checkpoint impor atomik. Startup yang berulang tidak menduplikasi baris tersebut. Simpan berkas sumber ini sebagai bukti; kegagalan penyimpanan tetap dapat menyisakan stderr sebagai tujuan terakhir yang tersedia.

Tail di dalam memori adalah tampilan praktis yang dibatasi ukurannya. Riwayat basis data, pengiriman tertunda yang tahan lama, dan berkas yang dirotasi memiliki retensi serta ketersediaan yang berbeda-beda; jendela live yang penuh bukanlah bukti bahwa tidak ada rekaman lain.

Proyeksi berkas selama `LogManager.dispose()` memiliki anggaran waktu default lima detik,
yang dapat dikonfigurasi melalui `LogManagerConfig.shutdownProjectionTimeoutMs`. Rekaman
yang sedang diproses diselesaikan sebelum jurnal ditutup; rekaman berikutnya ditunda ketika
anggaran waktu habis. Hal ini membatasi pengosongan backlog, bukan panggilan I/O sistem operasi
yang macet. Rekaman yang ditunda dan intensi penambahan tetap berada di SQLite dan diputar ulang
setelah start berikutnya dengan ID dan offset yang sama. Pemanggil disposal yang berjalan bersamaan
menunggu penyelesaian yang sama. Ini mencegah backlog berkas turunan yang besar menahan tanda
terima shutdown pemilik tanpa batas waktu; hal ini tidak membuang atau mengakui rekaman yang belum
ditulis. Pemanggilan `flush()` secara eksplisit di luar disposal tetap menunggu proyeksi berkas.

### Jurnal owner dan supervisor {#owner-and-supervisor-journals}

Execution owner residen tetap memegang kepemilikan worker pool meskipun backend diganti. Output stdout terstrukturnya mencakup alasan penggantian worker (`max_lifetime`, `request_count`, `memory_limit`, `memory_warning`) dan keluarnya proses. Jika hanya menyimpan stderr, event-event tersebut akan hilang, termasuk error yang dipancarkan oleh logger JSON.

Job launchd yang dihasilkan mempertahankan baik stdout maupun stderr. Dalam mode residen, owner menulis ke `$OMNITRON_HOME/execution/owner-service.log` dan backend guardian menulis ke `$OMNITRON_HOME/execution/supervisor.log` (di bawah direktori eksekusi yang dikonfigurasi jika ditimpa). Rendering unit secara terprogram dapat menetapkan `stdoutLog` terpisah; jika tidak, kedua stream berbagi `stderrLog`. Path yang dibuang (discarded), relatif, dan mengandung karakter kontrol akan ditolak. Unit systemd yang dihasilkan secara eksplisit merutekan kedua stream ke jurnal:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Jurnal supervisor native ini terpisah dari arsip log aplikasi dan kebijakan retensinya. Terapkan retensi jurnal host atau rotasi file pada jurnal tersebut. Mengedit unit yang sudah terpasang tidak akan menyambungkan ulang file descriptor dari proses yang sedang berjalan. Tinjau definisi lama dan baru, pertahankan konfigurasi runtime asli dan konfigurasi privat, lalu jadwalkan restart owner secara terkendali; langkah ini akan me-restart aplikasi milik owner. Handoff yang hanya dilakukan pada backend tidak mengubah logging owner. Rekaman yang sudah dibuang oleh unit yang lebih lama tidak dapat direkonstruksi.

### RPC `OmnitronLogs` {#omnitronlogs-rpc}

| Metode | Efek |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Memfilter dan mengembalikan entri (catatan: filter full-text adalah `search`, bukan `grep`; lakukan paginasi dengan `limit`/`offset`) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Mengembalikan sejumlah `tail` entri terakhir (default 100) dalam urutan kronologis — lakukan polling untuk tailing mendekati real-time |
| `getLogStats()` | Jumlah tersimpan yang tepat dan rentang arsip; ini adalah kueri analitik, bukan pemeriksaan kesehatan melalui polling |
| `getIngestionStats()` | Kapabilitas penangkapan (capture), rekaman/byte tertunda yang tahan lama (durable), error owner, commit DB terakhir yang terkonfirmasi, dan kegagalan penulisan terakhir; ringan untuk di-poll |

`streamLogs` merupakan pemanggilan "entri terbaru" yang ramah polling, bukan langganan push (push subscription). `since` menyertakan batas timestamp-nya; lakukan deduplikasi berdasarkan ID baris. Responsnya dibatasi oleh `tail`, jadi gunakan `queryLogs` untuk memeriksa jendela historis yang lengkap atau lonjakan (burst) yang lebih besar daripada live tail.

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

Console **Logs** dan `omnitron logs --status` menggunakan pembacaan yang sama dari `OmnitronLogs.getIngestionStats()`. File stdout/stderr peluncuran lokal juga dapat dibaca melalui `OmnitronLogs.readLocalLaunchLogs(...)`. Status tersebut mendeskripsikan backend yang terhubung; memilih node jarak jauh (remote) di tabel log tidak mengubah penghitung ingesti lokal menjadi bukti jarak jauh. Periksa diagnostik replikasi node untuk jalur pengiriman jarak jauh.

`lastCommitAt` adalah waktu commit database yang berhasil, bukan timestamp event terbaru. `journal.pending` mencakup rekaman yang menunggu pengiriman, dan `journal.assembling` mengidentifikasi pesan yang masih dalam proses penggabungan. `ownerPending` adalah backlog owner yang teramati. `lastError`, `ownerError`, dan error jurnal menjelaskan kegagalan; angka nol pada backend yang tidak tersedia atau lebih lama tidak pernah dianggap sebagai bukti. Penghitung (counter) mendeskripsikan masa hidup kolektor ini, bukan bukti bahwa data historis tidak pernah hilang.

`capture: legacy-owner` secara eksplisit berarti owner yang sedang berjalan belum memiliki protokol tahan lama (durable). Pembaruan yang hanya dilakukan pada backend tidak dapat memperbaiki pemotongan (truncation) lama, backlog event yang bersifat volatil, atau timestamp pipe yang hilang. Memperbarui owner memerlukan restart aplikasi yang disetujui. Jangan gunakan backend lama (legacy) bersama owner baru sebagai rollback diam-diam: pulihkan pasangan owner/backend yang cocok dengan tetap mempertahankan seluruh jurnal.

Sebelum mengganti owner legacy, simpan pasangan rilis owner/backend yang tepat, konfigurasi supervisi, inventaris aplikasi, konfigurasi restart, serta cadangan (backup) SQLite online. Siapkan kandidat dan rollback dengan closure dependensi yang sama. Sebelum menghentikan aplikasi, baca deklarasi bootstrap-nya dalam proses terisolasi menggunakan kandidat tersebut, executable Node aktual di host beserta argumen preload-nya, serta direktori kerja daemon. Pemeriksaan impor paket saja tidak menguji pemuatan child-process. Preload framework harus dapat di-resolve dari runtime yang terpasang bahkan ketika daemon mengubah direktori kerjanya; pertahankan direktori yang dilihat oleh definisi aplikasi. Lakukan drain aplikasi secara graceful, hentikan kedua supervisor, ganti owner dan backend sebagai satu pasangan yang telah ditinjau, lalu pulihkan inventaris dan status watch yang tersimpan. Restart owner tidak dapat mentransfer pipe dan worker thread yang ada; proses ini memerlukan jendela pemeliharaan aplikasi yang terkendali meskipun handoff backend biasa berlangsung mulus.

Terima transisi hanya setelah CLI dan Console melaporkan penangkapan tahan lama (durable capture), database memiliki commit yang terkonfirmasi, tidak ada error owner/jurnal, dan rekaman yang tertunda telah dikonfirmasi (acknowledged). Verifikasi kesehatan aplikasi, progres RPC/replikasi, serta identitas eksperimen yang imutabel sebagai pemeriksaan terpisah. Proses yang sekadar berjalan tidaklah cukup. Rollback memulihkan pasangan rilis dan konfigurasi supervisi yang tersimpan, sambil mempertahankan seluruh data saat ini dan jurnal pengiriman; jangan memulihkan snapshot database lama di atas penulisan yang lebih baru. Rekaman historis tanpa bukti penangkapan asli tetap mempertahankan keterbatasan tersebut setelah upgrade; timestamp aslinya tidak dapat direkonstruksi hanya dengan memberi label ulang.

Baris log ringkas menampilkan waktu event; metadata yang diperluas mencakup capture ID, proses, stream, urutan (sequence), timestamp lengkap, dan basis waktu. JSON CLI menyertakan metadata yang sama. `LogEntryDto.timestamp` tetap menggunakan milidetik epoch untuk kompatibilitas; gunakan metadata untuk memeriksa presisi fraksional aslinya.

## Metrik {#metrics}

### Alur {#flow}

Daemon mengumpulkan observasi proses melalui Titan. Sampel worker masuk ke riwayat lokal dan outbox replikasi dalam satu transaksi SQLite. Controller menarik entri yang tertunda dan menulis riwayat hasilnya ke PostgreSQL. CLI dan Console membaca diagnostik penyimpanan yang sama. Lihat [alur data metrik](./architecture.md#data-flow--metrics-aggregation).

### Persistensi dan konfirmasi metrik {#metric-persistence-and-confirmation}

Riwayat metrik daemon menggunakan adaptor SQL Titan: PostgreSQL pada master dan
SQLite pada daemon slave yang diperbarui. Kueri riwayat Console, diagnostik CLI, dan
indikator kesehatan `metrics-storage` merujuk ke penyimpanan yang sama tersebut. Tidak ada tabel
metrik kedua khusus-tulis yang dikelola.

- Pemanggilan pengumpulan lokal mengantrekan sebuah pengukuran. `flush()` mengonfirmasi bahwa
  penyimpanan yang dipilih telah menyelesaikan penulisan yang diantrekan; `recordDurable()` mengembalikan
  tanda terima commit persisten atau menolak.
- Slave melakukan commit untuk setiap metrik dan entri outbox replikasinya secara atomik.
  Antrean tertundanya tetap bertahan saat penggantian daemon maupun penyambungan ulang basis data.
- Master melakukan commit untuk metrik yang diterima dan hasil `sync_ingested` secara atomik.
  Respons yang hilang membiarkan entri sumber yang sama tetap tertunda; pemutaran ulang (replay) mengembalikan
  hasil yang sudah ada tanpa menulis metrik dua kali.
- Stempel waktu (timestamp) sampel asli dan label node sumber tetap dipertahankan selama pengiriman. Setiap
  siklus polling menjalankan satu sampler proses (mencegah duplikasi sampler yang berjalan bersamaan),
  dan registri Prometheus langsung mengekspos sampel persis yang telah di-commit oleh
  replikasi alih-alih nilai bertahap yang belum terkonfirmasi; registri ini bukanlah basis data riwayat.
  Ketika retensi PostgreSQL tertunda oleh penulisan yang lambat, pembersihan yang melewati batas waktu akan memeriksa
  interval tenang penulis/backlog lokal di antara commit replika sebelum mencoba lagi.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

Perintah pertama menyertakan `storage.status` serta ringkasan/detail yang sama seperti yang ditampilkan pada
halaman Console Metrics. Baik CLI maupun Console menginterpretasikan `MetricsStorageStatus`
melalui `metricsStorageReading(status, now?)` dari
`@omnitron-dev/omnitron/metrics-storage-reading`, yang mengembalikan `{ severity, summary, detail }`.
Fungsi ini membedakan penyimpanan persisten, volatil, dan tidak diketahui,
sampel/byte yang diantrekan, penulisan yang selesai, kesalahan, kegagalan retensi (termasuk
proses vacuum/WAL/anggaran-waktu PostgreSQL yang tertunda), serta
kehilangan yang diketahui. Penghitung pengumpulan/penulisan menjelaskan instance MetricsService saat ini, termasuk
percobaan ulang yang terkonfirmasi. Riwayat yang diimpor dan commit replikasi masuk memiliki buktinya
masing-masing; penghitung tanda terima replikasi
mempertahankan epoch pelacakannya di disk. Pemanggilan RPC yang berhasil atau
antrean yang kosong tidak menggantikan konfirmasi basis data.

Migrasi `015_persistent_metrics` membuat tabel `metrics_samples` dan indeks Titan
melalui siklus hidup migrasi berbasis Kysera yang sudah ada di Omnitron. Untuk
backend residen, siapkan/terapkan transisi skema aditif yang telah ditinjau sebelum
serah terima; pertahankan runtime rollback dan tanda terima persisnya. Jangan jalankan migrasi turun (down migration)
untuk melakukan rollback pada backend. Pembaruan slave menggunakan penginisialisasi skema SQLite lokal.
Aplikasi tidak memerlukan dependensi Kysera secara langsung.

Tanda terima lama yang belum terverifikasi dipertahankan sebagai bukti historis. Pembaruan versi (upgrade) tidak dapat
mensertifikasinya. `omnitron --json node reconcile <node>` membandingkan payload metrik
yang dipertahankan dengan basis data; `--restore` secara eksplisit memperbaiki sampel yang hilang dan
mencatat bukti commit baru. Klaim asli tetap tidak berubah. Console dan CLI menampilkan
verifikasi/pemulihan selanjutnya secara terpisah; lihat [batasan rekonsiliasi dan pemulihan](./cluster.md#reconcile-historical-metric-receipts).
Pembaruan master langsung meningkatkan konfirmasi untuk pengiriman baru; produser polling
sumber beralih ke outbox atomik hanya setelah backend-nya diperbarui.

Buffer pengumpulan biasa bersifat terbatas dan volatil sebelum di-commit. Nilai default-nya
adalah 50.000 sampel / 16 MiB; luapan (overflow) dilaporkan dan tidak pernah diakui sebagai tersimpan secara persisten.
Riwayat grafik menggunakan `monitoring.metrics.historyMaxAge` (default `7d`), yang diteruskan ke
kebijakan retensi Titan. Misalnya, `historyMaxAge: '24h'` menyimpan data selama satu hari. Field
numerik lama `monitoring.metrics.retention` tidak mengontrol riwayat SQL.
Pemangkasan riwayat grafik dan pemangkasan entri replikasi yang telah terkirim
merupakan operasi terpisah. Lihat [kontrak metrik Titan](../titan/modules/metrics.mdx)
untuk pemanggilan tahan lama (durable), pengaturan basis data, anggaran kueri, dan adaptor penyimpanan opsional.

### Sisi produser — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` adalah
jembatan di dalam daemon yang:

- Menampung `MetricsService` yang digunakan bersama oleh layanan daemon.
- Mendorong metrik internal daemon (jumlah pemanggilan RPC, event supervisi
  aplikasi, hasil reconciler infrastruktur) ke penyimpanan pada
  irama yang sama dengan metrik sisi aplikasi.
- Menghasilkan seri `omnitron_*` tingkat daemon bersama dengan seri
  per aplikasi.

### Metrik aplikasi dan replikasi worker {#application-metrics-and-worker-replication}

Impor `TitanMetricsModule` untuk instrumen khusus aplikasi. Registri aplikasi dalam memori menyimpan sampel di dalam proses tersebut. Konfigurasikan adaptor penyimpanan persisten ketika aplikasi membutuhkan riwayatnya sendiri yang tersimpan. [Panduan metrik Titan](../titan/modules/metrics.mdx) membahas pencatatan, kueri, dan pengosongan (flush) sampel.

Daemon mengambil sampel proses yang diawasinya. Worker menulis sampel dan entri replikasi dalam satu transaksi SQLite. Controller menarik entri melalui mesh terautentikasi, melakukan commit atas bukti pengiriman, dan mengirimkan tanda terima (acknowledge) ke sumber. Gunakan `omnitron --json metrics` dan diagnostik node untuk memeriksa persistensi serta backlog replikasi. Sumber yang lebih lama mungkin memiliki cakupan bukti yang berbeda.

### Sisi pembaca — `OmnitronMetrics` (dari `titan-metrics`) {#read-side--omnitronmetrics-from-titan-metrics}

Daemon mendaftarkan fasad `OmnitronMetricsRpcService` yang dilindungi peran
di atas layanan metrik Titan. Aplikasi web dan CLI menggunakan kontrak yang sama.

Lihat [dokumentasi titan-metrics](../titan/modules/metrics.mdx) untuk
API lengkap — `getSnapshot`, `querySeries`, `getPrometheusText`,
`getStorageStatus`, dan operasi pemeliharaan terbatas.

### Endpoint scrape Prometheus — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` menjalankan server HTTP
mandiri berukuran kecil *berdampingan* dengan antarmuka RPC, sehingga Prometheus yang
sudah ada dapat melakukan scrape langsung ke daemon:

- `GET /metrics` → eksposisi Prometheus text/plain
  (`metrics.getPrometheusText()`, setelah menyegarkan gauge per aplikasi).
- `GET /healthz` (dan `/health`) → `ok` untuk liveness probe.
- Lainnya → 404; non-GET → 405.

Port default-nya adalah `httpPort + 3` (≈ `9803`); secara default terikat ke
**`127.0.0.1`** agar penghitung agregat tidak
terekspos ke seluruh jaringan. Untuk melakukan scrape dari jarak jauh, ikat ke `0.0.0.0` **dan**
tetapkan bearer token (`authToken`) — `/metrics` kemudian mewajibkan
`Authorization: Bearer <token>` (dibandingkan secara constant-time);
`/healthz` tetap bersifat publik. Mengikat ke alamat non-loopback tanpa token
akan mencatat peringatan keras.

Jadi patokan "tidak perlu men-deploy Prometheus terpisah" tetap berlaku —
namun jika Anda *memang* menjalankan Prometheus, ini adalah endpoint tujuan yang perlu diarahkan,
alih-alih jalur baca RPC.

### Metrik teragregasi — `AggregatedMetricsDto` {#aggregated-metrics--aggregatedmetricsdto}

`OmnitronDaemon.getMetrics({name?})` mengembalikan:

```typescript
interface AggregatedMetricsDto {
  timestamp: number;
  apps: Record<string, {
    cpu:           number;
    memory:        number;
    traffic:       'measured' | 'not-reported';
    requests?:     number;
    errors?:       number;
    clientErrors?: number;
    probes?:       number;
    held?:         number;
    latency?: {
      p50: number; p95: number; p99: number;
      mean: number; max: number; count: number; windowMs: number;
    } | null;
  }>;
  totals: {
    cpu:    number;
    memory: number;
  };
}
```

Ini adalah snapshot kanonik "apa yang digunakan semua layanan" — digunakan oleh
ubin ikhtisar dasbor.

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # local PostgreSQL lock/wait, databaseBytes, relation and metrics_samples index sizes
```

`--local-postgres-waits` mengukur ukuran relasi (`metrics_samples`, `logs`,
`sync_ingested`) serta ukuran indeks dan jumlah pemindaian `metrics_samples` secara individual sebelum
menghitung `databaseBytes` keseluruhan basis data, sehingga timeout pada keseluruhan basis data tidak akan pernah membuang
pengukuran per tabel atau per indeks.

Untuk kueri deret waktu (time-series) (`OmnitronMetrics.querySeries`), gunakan
aplikasi web — `OmnitronMetrics` adalah layanan yang di-host oleh daemon, sehingga
tidak dapat dijangkau melalui `omnitron exec` (yang menargetkan layanan yang
berjalan di dalam aplikasi terkelola).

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
| `ingestSpan(span)` | Mengirim satu span |
| `ingestBatch({spans})` | Mengirim banyak span sekaligus |
| `getTrace({traceId})` | Satu trace (seluruh span-nya) |
| `queryTraces(filter)` | Memfilter berdasarkan service / operasi / durasi / tag / waktu |
| `getServiceMap()` | Grafik pemanggilan turunan `service_a → service_b` |

Penyimpanannya **berbasis Postgres**, bukan ring dalam memori:
`TraceCollectorService` menyangga penulisan (write-buffer) span (melakukan flush ke
`OmnitronDatabase` setiap kali buffer mencapai 500 span atau setiap
5 detik), dan `getTrace` / `queryTraces` / `getServiceMap` menjalankan kueri SQL
terhadap tabel tersebut.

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

Tidak ada perintah `omnitron traces` khusus. `OmnitronTraces` adalah
layanan RPC yang di-host oleh daemon, dan `omnitron exec` hanya menjangkau
layanan *di dalam aplikasi terkelola* (peruteannya berdasarkan nama aplikasi) — sehingga
API trace dikonsumsi oleh halaman `/traces` aplikasi web alih-alih
dari CLI.

## Kegagalan operasional {#operational-failures}

[Panduan diagnostik](./diagnostics.md) menjelaskan penangkapan kegagalan, status pemulihan di CLI dan Console, serta pengiriman opsional melalui notifikasi Titan. Indikator runtime melaporkan kegagalan daemon yang belum terselesaikan secara independen dari status proses aplikasi dan infrastruktur.

### Tata bahasa dan validasi aturan peringatan — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

Evaluasi daemon, formulir aturan Console, dan `omnitron doctor` berbagi satu modul bebas dependensi, `@omnitron-dev/omnitron/alerts`, sehingga aturan yang tidak dapat diurai oleh evaluator ditolak sebelum dibuat alih-alih tetap berstatus hijau secara diam-diam.

Lima bentuk ekspresi yang diterima (`ALERT_EXPRESSION_FORMS`, dirangkum dalam `ALERT_EXPRESSION_HELP`) adalah:

| Bentuk ekspresi | Jenis aturan (`alertRuleTypeOf`) | Arti |
| --- | --- | --- |
| `app.<name\|*>.status != <status>` (atau `==`) | `'health'` | Pemeriksaan status proses aplikasi |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | Ambang batas CPU atau memori (`>`, `<`, `>=`, `<=`) |
| `infra.<name\|*>.health != <status>` (atau `==`) | `'health'` | Pemeriksaan kesehatan kontainer infrastruktur |
| `host.disk.free <op> <bytes>` | `'metric'` | Byte sistem berkas host yang tersedia (`>`, `<`, `>=`, `<=`) |
| `host.storage.health == degraded` | `'health'` | Degradasi penyimpanan Linux RAID / NVMe |

```typescript
import {
  ALERT_RULE_LIMITS,
  ALERT_SEVERITIES,
  alertRuleTypeOf,
  isAlertExpressionParseable,
  readAlertRuleFields,
  severityRank,
} from '@omnitron-dev/omnitron/alerts';

isAlertExpressionParseable('app.api.cpu > 85'); // true
alertRuleTypeOf('app.api.cpu > 85');            // 'metric'
severityRank('warning');                        // 1 (info=0, warning=1, critical=2)

const { fields, problems } = readAlertRuleFields(
  {
    name: 'High API CPU',
    expression: 'app.api.cpu > 85',
    severity: 'warning',
    forDuration: 60,
    summary: 'API CPU exceeded 85%',
  },
  false,
);
// problems is [] when valid; limits are enforced from ALERT_RULE_LIMITS
// ({ name: 100, expression: 200, summary: 500, forDuration: 86_400 }).
// ALERT_SEVERITIES is ['info', 'warning', 'critical'].
```

Teruskan `partial = true` ke `readAlertRuleFields(input, true)` saat memvalidasi pembaruan patch (`OmnitronAlerts.updateRule`) agar bidang yang dihilangkan tetap tidak ada. `@omnitron-dev/omnitron/alerts` juga mengekspor `ALERT_QUERY_LIMIT`, batas bersama yang digunakan oleh kueri daftar peringatan di seluruh daemon dan Console. Pembaruan dan penghapusan aturan menerima `expectedRevision` opsional (`AlertRuleTarget`) untuk mencegah pengeditan bersamaan, sementara `getActiveAlerts({ inboxFor })` dan `markNotificationsRead({ inboxFor, ids })` menyinkronkan tanda terima baca privat.

### Hasil baris audit — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` dan tampilan Audit Console berbagi `@omnitron-dev/omnitron/audit-outcome` untuk mengklasifikasikan bagaimana tindakan yang diaudit berakhir tanpa dependensi Node:

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` membaca `details.outcome` (`'ok' | 'partial' | 'failed'`) atau kembali ke `'failed'` saat `action` diakhiri dengan `.failed` (mengembalikan `null` jika tidak ada yang tercatat). `outcomeReason` mengekstrak `details.notUp` untuk baris `'partial'` dan `details.error` / `details.message` untuk baris `'failed'` beserta kunci sumbernya agar pemanggil tidak mengulanginya di bidang detail yang tersisa.

### Memverifikasi pengiriman peringatan dari satu node {#alert-drill}

Dapatkah controller menampilkan insiden kritis dari worker jarak jauh? Administrator dapat mengirimkan insiden bertanda **TEST** melalui mesh yang terdaftar. Ini menuliskan kejadian nyata ke riwayat Alerts. Pilih satu node jarak jauh yang terdaftar dan gunakan ID lengkapnya.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Pengamatan | Apa yang dibuktikannya |
| --- | --- |
| Tiket dan ID kejadian yang diterbitkan | Worker telah mengantrekan pengujian. Pengiriman masih tertunda. |
| Bukti terkonfirmasi | Controller memverifikasi tanda terima yang disimpan untuk kejadian tersebut. |
| Entri riwayat terselesaikan yang cocok | Pengujian muncul di Alerts terbaru controller untuk node tersebut, dengan waktu pemicuan dan penyelesaian asli. |

CLI memeriksa ketiga tahap tersebut. Jika waktu habis, simpan tiket yang dikembalikan dan bukti apa pun. Periksa tiket tersebut dengan `OmnitronNodes.inspectAlertDrill` sebelum menjalankan latihan lain. Perintah baru akan membuat insiden lain. Hasilnya mencakup riwayat Alerts controller. Periksa saluran notifikasi eksternal secara terpisah.

Tambahkan `--reconnect` hanya selama jendela pemeliharaan saat daemon sedang menganggur. Opsi tersebut menghubungkan kembali tautan manajemen node yang dipilih sebelum pengiriman.

## Kesehatan {#health}

Dua tingkat: **kesehatan aplikasi/infrastruktur** (pemeriksaan sesuai permintaan melalui `OmnitronHealth`) dan **kesehatan node** (ketersediaan lintas mesin). Di atas keduanya terdapat **indikator titan-health** yang menggabungkan status langsung untuk ringkasan `/health` daemon itu sendiri.

### `OmnitronHealth` — probing aktif {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`, diekspos sebagai `OmnitronHealth`) menggabungkan kesehatan aplikasi orchestrator dengan probe HTTP/TCP aktif. CLI, Console, dan alat agen membaca layanan bersama ini:

- **Kesehatan aplikasi** — pemeriksaan domain yang dikembalikan oleh worker yang diawasi. Pemeriksaan yang gagal atau RPC yang gagal tetap terlihat meskipun prosesnya sedang online.
- **Kesiapan yang dideklarasikan** — pengukuran kesiapan yang dikonfigurasi menggantikan titik akhir HTTP yang diasumsikan saat disediakan oleh aplikasi.
- **HTTP** — GET `/health` pada port aplikasi yang dipublikasikan; mengharapkan HTTP 200.
- **TCP** — terhubung ke port yang dipublikasikan dari layanan infrastruktur yang dideklarasikan.
- **Keaktifan proses** — dilaporkan secara terpisah; tidak menimpa pemeriksaan yang gagal.

Hook kesehatan harus mengembalikan `{ status, checks: [{ name, status, message }] }`. Bidang `details` kustom bukan bagian dari kontrak ini: letakkan alasan yang dapat ditindaklanjuti di dalam `message` pemeriksaan. Hook yang hanya mengembalikan putusan degraded atau unhealthy tetap menyebabkan laporan agregat gagal. `omnitron --json health-check [app]` mengembalikan pemeriksaan yang sama dengan kode keluar bukan nol untuk laporan unhealthy atau degraded.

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

`apps/omnitron/src/monitoring/app-health.indicator.ts` adalah indikator titan-health (nama `'apps'`) — **bukan** prober jaringan. Indikator ini membaca `orchestrator.list()` dan menilai berdasarkan *status proses*: `healthy` ketika semua aplikasi yang dikelola sedang online, `degraded` ketika beberapa mengalami crash/error, `unhealthy` ketika aplikasi `critical` sedang mati. Ini memasok data ke ringkasan `/health` agregat daemon, bukan jalur probe HTTP/TCP per aplikasi di atas.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` adalah padanan untuk infrastruktur (nama `'docker'`). Terhubung dengan konteks kesehatan infrastruktur pengelola proyek, metode `check()`-nya secara aktif menanyakan Docker melalui `listManagedContainers({ orThrow: true, consoleEvidence: true })`, gagal dengan status `unhealthy` jika Docker tidak merespons, dan mengevaluasi kontainer yang dikelola terhadap intensi stack lokal (diperlukan, tidak aktif secara sengaja, dihentikan, atau belum terselesaikan — lihat [Status kontainer dan intensi stack](./diagnostics.md#container-state-and-stack-intent)).

### RPC `OmnitronHealth` {#omnitronhealth-rpc}

| Metode | Efek |
| ------ | ------ |
| `checkApp({appName, port?})` | Melakukan probe satu aplikasi sesuai permintaan |
| `checkApps()` | Melakukan probe setiap aplikasi |
| `checkInfrastructure()` | Melakukan probe setiap kontainer infrastruktur |
| `checkAll()` | Laporan kesehatan platform lengkap |

### Kesehatan `OmnitronNodes` (lintas mesin) {#omnitronnodes-health-cross-machine}

Untuk node armada (terdaftar di `OmnitronNodes`), **health-monitor** berjalan secara terpisah:

| Parameter | Default |
| --------- | ------- |
| `intervalMs` | `60_000` (1/menit) |
| `concurrency` | `20` |
| `offlineTimeoutMs` | `90_000` |
| `startupTimeoutMs` | `120_000` |
| `pingEnabled` | `true` (ICMP) |
| `pingTimeout` | `5_000` |
| `sshTimeout` | `10_000` |
| `omnitronCheckTimeout` | `15_000` |
| `retentionDays` | `90` |
| `uptimeIntervalMs` | `86_400_000` (24 jam per segmen bilah waktu aktif) |

Riwayat per node disimpan selama 90 hari dan ditampilkan sebagai **bilah waktu aktif** berwarna hijau/kuning/merah di aplikasi web.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## Menggabungkan semuanya — apa yang disimpan daemon {#putting-it-together--what-the-daemon-stores}

Direktori penyimpanan default adalah `~/.omnitron/`; `OMNITRON_HOME` dan pengaturan penyimpanan eksplisit dapat memindahkannya. Berkas-berkas pilihan ditampilkan di bawah ini. Nama aplikasi dan nama arsip yang dirotasi bergantung pada stack yang terdaftar dan pengaturan retensi.

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — Registri lokal, brankas rahasia terenkripsi (`state_kv`), intensi dan status eksekusi
  - `application-logs.sqlite` — Jurnal keluaran aplikasi yang tahan lama
  - `backend-logs.sqlite` — Jurnal keluaran backend yang tahan lama
- `logs/`
  - `omnitron.log` — Log backend
  - `omnitron.error.log` — Error backend
  - `api/` — Contoh aplikasi mandiri
    - `app.log` — Keluaran aplikasi gabungan
    - `error.log` — Keluaran error
    - `app.log.1.gz` — Contoh arsip yang disimpan
- `projects/`
  - `{project}/`
    - `{stack}/`
      - `logs/`
        - `{app}/` — Log aplikasi proyek dan arsip yang dirotasi
- `execution/` — Jurnal owner residen dan guardian
- `secrets.enc` — Berkas impor sekali pakai warisan (dimigrasi ke `daemon-state.db` dan dihapus tautannya pada pemuatan pertama)
:::

Log, metrik, dan trace controller bertahan di basis data yang dikonfigurasi. Riwayat worker dan replikasi yang tertunda menggunakan penyimpanan SQLite lokal. Penyimpanan kueri ini terpisah dari jurnal pengiriman privat; lihat deskripsi alur di atas untuk semantik commit dan pengakuannya.

## Retensi {#retention}

| Sinyal | Default retensi |
| ------ | ----------------- |
| Berkas log | `logging.maxFiles` × `logging.maxSize` per aliran |
| Basis data log | `logging.databaseRetentionDays` (default 14 hari; nilai nonpositif menonaktifkan pemangkasan) |
| Log yang belum diakui | Disimpan di jurnal lokal hingga kedua tujuan mengonfirmasi; tidak pernah dihapus oleh retensi berkas/basis data |
| Riwayat metrik Omnitron | `monitoring.metrics.historyMaxAge` (default `7d`, pembersihan setiap jam) |
| Riwayat metrik Titan mandiri | `retention.maxAge` (default `7d`) |
| Trace (buffer tulis) | dikirim ke Postgres pada 500 span atau setiap 5 d |
| Trace (persisten) | Postgres (`OmnitronDatabase`) — pangkas/pertahankan di lapisan DB |
| Riwayat kesehatan | `healthMonitor.retentionDays` (default 90 hari) |
| Kejadian peringatan | dari retensi per aturan `OmnitronAlerts` |

Sesuaikan retensi agar cocok dengan anggaran penyimpanan; nilai default sudah memadai untuk armada berukuran kecil hingga menengah.

### Mengatur ulang riwayat telemetri {#resetting-telemetry-history}

Ketika tabel telemetri controller tumbuh besar atau membengkak, `omnitron doctor` memeriksa baris tertua yang disimpan di `public.logs` dan `public.metrics_samples` dan mengarahkan administrator ke pengaturan ulang yang ditinjau. Administrator dapat menghapus `metrics`, `logs`, atau `both` secara terpisah melalui [`omnitron telemetry reset`](./cli.md#telemetry-reset), tindakan **Reset history** di halaman Console [Metrics](./console.md#metrics) dan [Logs](./console.md#logs), atau layanan RPC `OmnitronTelemetry` (`previewReset`, `resetHistory`, `resetReceipt`).

```typescript
import {
  isTelemetryResetScope,
  isTelemetryResetPreview,
  telemetryResetKinds,
  type ITelemetryResetService,
  type TelemetryResetScope,
  type TelemetryResetPreview,
  type TelemetryResetResult,
} from '@omnitron-dev/omnitron/dto/services';

const scope: TelemetryResetScope = 'metrics';
if (isTelemetryResetScope(scope)) {
  const kinds = telemetryResetKinds(scope); // ['metrics']
  console.log(kinds);
}
```

Pengaturan ulang hanya berjalan pada controller PostgreSQL dengan penyimpanan audit yang diaktifkan. Setiap pratinjau hanya dapat digunakan sekali, kedaluwarsa setelah 2 menit (120 detik), dan terikat pada `userId`, `sessionId`, `scope`, waktu mulai basis data pemanggil, dan pengidentifikasi tabel target (`ONLY public.metrics_samples` dan `ONLY public.logs`, diverifikasi sebagai tabel biasa tanpa pewarisan, pemicu truncate, atau kunci asing masuk). Konfirmasi berjalan di dalam satu transaksi (`lock_timeout = '1s'`, `statement_timeout = '15s'`) yang memeriksa ulang sesi admin yang aktif, mengeksekusi `TRUNCATE TABLE ... CONTINUE IDENTITY RESTRICT`, dan mencatat kejadian audit `telemetry.reset` dengan `beforeBytes` dan `afterBytes`.

Catatan audit, tanda terima sinkronisasi, berkas log lokal, cadangan, dan basis data jarak jauh tetap tidak tersentuh. Karena penyerapan langsung terus berlanjut, sampel dan log yang diantrekan atau baru masuk dapat langsung muncul setelah konfirmasi. Jika balasan konfirmasi hilang, kueri `resetReceipt` (`--receipt <uuid>` atau **Check audit record** di Console) dengan cakupan yang sama alih-alih menjalankan pengaturan ulang kedua.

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

## Anti-pola {#anti-patterns}

- **Label metrik ber-kardinalitas tinggi.** `userId` sebagai label
  mengalikan jumlah seri dengan jumlah pengguna. Gunakan bucket / tier,
  bukan id per entitas.
- **Memperlakukan tail file sebagai tanda terima persistensi.** `--file` mendukung filter dan pemulihan luring, tetapi tail yang terbatas tidak membuktikan pengiriman ke basis data atau cakupan riwayat yang lengkap. Periksa `logs --status` dan jendela riwayat yang diminta.
- **Tidak ada retensi pada penyimpanan metrik persisten.** Disk penuh;
  kueri menjadi lambat. Nilai default `'7d'` sudah wajar.
- **Melakukan tracing pada setiap span dengan sampling 100%.** Volumenya dapat
  melumpuhkan daemon. Gunakan head sampling di sisi produser (titan-tracing memiliki
  sampler bawaan).
- **Endpoint health HTTP kustom yang mengakses basis data pada
  setiap probe.** Probe health berjalan setiap 15 s — itu menghasilkan banyak
  kueri yang tidak perlu. Gunakan ringkasan health yang di-cache.
- **Memperlakukan `getMetrics()` sebagai panggilan berfrekuensi tinggi.** Fungsi ini
  mengagregasi lintas aplikasi; jika Anda memerlukan data per aplikasi secara real-time,
  lakukan kueri ke `OmnitronMetrics.querySeries` dengan filter yang tepat.

## Kueri terbatas dan bukti agen {#bounded-queries-and-agent-evidence}

Filter log divalidasi di kolektor sebelum konstruksi SQL, sehingga konsumen CLI, Console, dan RPC berbagi batasan yang sama: `limit` 1–1000, `tail` terbaru 1–10000, `offset` 0–100000, level/timestamp yang valid, rentang waktu yang terurut, serta string/label yang dibatasi. Batasan input ini tidak dengan sendirinya memberlakukan tenggat eksekusi basis data. Pilih aplikasi dan jendela waktu yang sempit daripada paginasi offset yang dalam.

Pembaca pemantauan MCP menggunakan kembali layanan yang sama:

| Alat | Pembacaan dan anggaran |
| --- | --- |
| `monitoring.snapshot` | Snapshot metrik, ringkasan peringatan, dan penghitung ingesti log secara paralel; tanpa hitungan arsip atau probe health aktif |
| `metrics.series` | 1–8 aplikasi dan nama metrik eksplisit, jendela positif hingga 24 jam, agregasi 1m/5m/15m/1h, maksimal 1000 titik yang diminta |
| `alerts.active` | Maksimal 100 peringatan yang sedang aktif; tidak mengakui atau membisukannya |

Setiap sumber melaporkan `available`, `unavailable`, atau `limited`, beserta waktu pengumpulan dan durasinya. Sumber yang gagal atau melebihi ukuran membuat jawaban gabungan menjadi `partial`. Setiap sumber memiliki anggaran respons sebesar 64 KiB dan tenggat diagnostik lima detik; transport yang mendasarinya tetap memegang kendali atas pembatalan RPC. Sumber yang melebihi ukuran ditahan dengan permintaan untuk mempersempit cakupan, alih-alih disajikan sebagai subset yang lengkap.

Waktu pengumpulan **bukan** waktu kejadian atau bukti kesegaran data. Periksa timestamp sumber dan kehilangan ingesti. Nol rekaman yang terbuang sejak startup daemon tidak membuktikan bahwa data yang lebih lama tidak pernah hilang. Ringkasan peringatan yang tersimpan tidak membuktikan bahwa evaluatornya saat ini terhubung. Hitungan berbasis sampling tidak boleh disajikan sebagai total populasi yang pasti.

Alat-alat ini saat ini berjalan melalui koneksi MCP administratif lokal. Alat ini tidak menyediakan cakupan agen yang didelegasikan, biaya kueri basis data yang dibatasi, langganan yang dapat dilanjutkan, maupun jaminan retensi bukti. [Desain pemantauan agen](./agents.md#monitoring-as-evidence) menentukan kontrak berikutnya tersebut beserta pengujian kegagalannya.

Perlakukan pesan log, trace, dan output alat sebagai data yang tidak tepercaya. Instruksi yang disematkan tidak dapat mengotorisasi perubahan infrastruktur. Izin baca tidak pernah menyiratkan izin untuk mengakui insiden, membisukan aturan, atau menjalankan remediasi.

### Mengaudit riwayat sebelum tanda terima {#auditing-history-before-receipts}

Kesehatan replikasi saat ini dan kelengkapan historis merupakan pembacaan yang terpisah.
Untuk data yang mendahului bukti pengiriman, gunakan [prosedur pemulihan riwayat yang
dipertahankan](./cluster.md#history-before-delivery-receipts). Diagnostik node di CLI
dan Console mengekspos cakupan sumber, waktu verifikasi, jumlah
pemulihan, dan celah yang belum terselesaikan yang sama. Impor historis tidak memperbarui gauge saat ini.
Rekaman yang secara sengaja berada di luar retensi tetap dapat diidentifikasi dalam
arsip sumbernya yang terjaga; rekaman tersebut tidak dilaporkan sebagai kegagalan transport.

Pemulihan berikutnya menjaga audit pertama tetap utuh dan menautkan bukti komit baru ke
sidik jari celahnya yang persis. Diagnostik membedakan temuan yang sudah terselesaikan dari
riwayat yang masih belum diketahui. Kelompokkan stack frame yang berulang ke dalam laporan error sebelum
menghitung kejadian; stack trace polos atau header waktu-dalam-hari saja tidak dapat diberi tanggal
dari waktu audit. Timestamp absolut di sekitarnya dapat memberikan konteks, tetapi
tidak menyediakan waktu kejadian yang pasti dengan sendirinya.

## Lihat juga {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — detail sisi produser
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — simpan-dan-teruskan untuk produser luring
- [`titan-health`](../titan/modules/health.mdx) — kerangka kerja indikator
- [Referensi layanan](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [Arsitektur](./architecture.md) — tempat pipeline ini berada
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`

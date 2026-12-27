---
sidebar_position: 10
id: "id/omnitron/observability"
slug: "/id/docs/omnitron/observability"
title: "Observabilitas"
description: "Bagaimana log, metrik, jejak, dan kesehatan mengalir melalui Omnitron."
locale: "id"
canonicalId: "omnitron/observability"
canonicalSha256: "ceb9b6c089655e9e"
---

# Observabilitas {#observability}

Aplikasi yang disupervisi dapat memancarkan sinyal log, metrik, jejak, dan kesehatan melalui Titan dan Omnitron. Sinyal yang tersedia bergantung pada modul aplikasi, instrumentasi, dan penyimpanan yang dikonfigurasi. Daemon yang sedang berjalan tidak berarti instrumentasinya sudah lengkap. Konfigurasi dasar tidak memerlukan deployment Prometheus, Loki, atau Tempo secara terpisah.

Halaman ini menjelaskan pipeline tersebut secara end-to-end sehingga Anda tahu
pengaturan mana yang perlu diubah dan penyimpanan mana yang harus diperiksa ketika terjadi
masalah.

Diverifikasi terhadap `apps/omnitron/src/{observability,monitoring,services}/`.

## Empat pipeline {#the-four-pipelines}

| Sinyal | Pemilik | Penyimpanan | Eksposur |
| ------ | ----- | ------- | -------- |
| **Log** | Penangkapan Titan PM + `LogManager` + `LogCollectorService` | Jurnal pengiriman SQLite privat; file per aplikasi; `logs` PostgreSQL/SQLite | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Metrik** | `MetricsBridge`, penyimpanan Titan, dan `OmnitronSync` | PostgreSQL pada controller, riwayat SQLite dan outbox pada worker | CLI dan Console melakukan kueri ke `OmnitronMetrics` |
| **Jejak** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), dengan write-buffer | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Kesehatan** | `OmnitronHealth` (probe aplikasi/infrastruktur) + monitor kesehatan `OmnitronNodes` (fleet) | rolling window di state-store / riwayat node | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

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

Titan PM memasang penangkapan keluaran sebelum kesiapan (*readiness*), termasuk untuk *worker* yang digantikan oleh *pool*. Satu pembaca UTF-8 menangani setiap *pipe* dari awal proses dijalankan (*spawn*) hingga EOF. Inisialisasi yang gagal tidak memerlukan keberadaan `WorkerHandle` sebelum keluaran mencapai penyimpanan. Stdout dan stderr dari instans proses yang berbeda dirangkai secara terpisah. Catatan kanonik yang sama memasok file, basis data, dan replikasi.

File pengiriman lokal adalah `data/application-logs.sqlite` dan `data/backend-logs.sqlite` di bawah direktori penyimpanan Omnitron yang dikonfigurasi. File-file ini menggunakan SQLite WAL dengan `synchronous=FULL` dan izin privat. Pesan yang tertunda dan catatan yang telah difinalisasi tetap bertahan saat terjadi penggantian proses. Tidak ada penggusuran berdasarkan urutan paling lama (*oldest-first eviction*) yang diterapkan pada log yang belum diakui (*unacknowledged*). Pemulihan memeriksa identitas *boot* host dan waktu mulai proses penulis, bukan sekadar PID-nya. Pemulihan secara berkala meninjau ulang catatan yang belum selesai, sehingga backend sebelumnya yang mati setelah serah terima tidak menelantarkan catatan tersebut hingga restart berikutnya. Jika masa hidup penulis asli tidak dapat diverifikasi, byte tersebut tetap berstatus tertunda dengan diagnostik eksplisit; byte tersebut tidak difinalisasi selama penulis masih mungkin merangkainya. Pada macOS, semua pembaca proses menggunakan UUID sesi *boot* dan stempel waktu kelahiran proses (*birth timestamp*) yang ditangkap secara eksplisit dalam UTC. Stempel waktu lawas tidak mempertahankan zona waktunya: perubahan tampilan atau identitas campuran lawas/UTC tidak membuktikan bahwa penulis telah keluar. Byte yang belum selesai tetap tertunda hingga kematian proses asli atau perubahan *boot* host yang terverifikasi teramati. Jika penangkapan tidak dapat menulis jurnalnya, *pipe* dijeda dan *frame* yang sama dicoba ulang. Pantau ketersediaan penyimpanan: tekanan balik (*backpressure*) pada akhirnya dapat memblokir aplikasi yang terus menulis ke *pipe* yang penuh.

Respons basis data diakui hanya setelah transaksi yang melingkupinya selesai di-*commit*. Konfirmasi PostgreSQL memerlukan `synchronous_commit=on`, `fsync=on`, `full_page_writes=on`, dan tabel `logs` yang dicatat dalam WAL (*logged*). SQLite persisten memerlukan WAL dengan `FULL`/`EXTRA`, atau jurnal *rollback* disk dengan `EXTRA`. Baris lokal dan *outbox* replikasi milik sebuah *slave* berbagi satu transaksi. Percobaan ulang mempertahankan ID asli; konten yang bertentangan di bawah ID yang sudah ada tetap dipertahankan dan dilaporkan, tidak pernah ditimpa.

Kegagalan basis data dan *outbox* menggunakan pemformat diagnostik terbatas milik Titan, termasuk kegagalan koneksi yang mendasari pada `AggregateError` dengan pesan kosong. Bentuk kredensial umum disensor (*redacted*). Konfirmasi yang gagal menolak pengurasan (*drain*) saat ini dan mempertahankan catatan yang sama untuk percobaan ulang berikutnya; proses tersebut tidak langsung melakukan perulangan selama pengakuan *owner* atau saat dimatikan (*shutdown*). Status ingesti CLI dan Console menggunakan pembacaan yang sama dan menampilkan kegagalan ingesti, jurnal lokal, dan jurnal *owner* secara terpisah. Kesalahan kosong yang dilaporkan oleh backend versi lebih lama tetap dianggap sebagai kegagalan, disertai pemberitahuan eksplisit bahwa detailnya tidak tersedia.

Proyeksi file memiliki pengakuannya sendiri. Sebelum menambahkan (*append*), jurnal mencatat identitas file dan *offset* asli. Setelah *crash*, byte lengkap yang cocok diterima satu kali; penambahan parsial yang terbukti akan di-*replay* dari *offset* tersebut. Byte yang tidak terkait atau telah diganti menyebabkan diagnostik dan dibiarkan utuh. Rotasi dan kompresi diserialisasi bersama penambahan. Retensi file dapat menghapus arsip historis yang telah diakui sesuai dengan `maxSize`/`maxFiles`; hal ini tidak menggusur catatan pengiriman yang masih tertunda.

### Waktu dan pesan multibaris {#time-and-multiline-messages}

- Pesan terstruktur mempertahankan stempel waktu yang disertakannya. PostgreSQL menyimpan mikrodetik; stempel waktu asli juga bertahan di dalam metadata penangkapan. Pengurutan tidak pernah mengada-adakan pecahan detik. Urutan penangkapan dan ID stabil terpisah dari waktu kejadian (*event time*).
- Pesan tidak terstruktur membawa waktu pembacaan pertama milik proses induk dari *pipe*. Itu adalah waktu penangkapan, bukan bukti kapan proses anak menghasilkan teks tersebut. Detail catatan mengidentifikasi waktu `reported`, `captured`, `inferred`, atau `observed` lawas.
- Baris JSON mendefinisikan batas yang eksplisit. Kelanjutan yang menjorok ke dalam (*indented*) dan stderr tidak terstruktur yang berurutan dirangkai per proses/aliran hingga batas terstruktur berikutnya atau 100 ms waktu diam (*idle*). Keluaran teks biasa sebarang tidak memiliki protokol batas pesan universal; gunakan JSON terstruktur yang dipisahkan baris baru untuk batas pasti yang ditentukan aplikasi.
- Catatan multibaris yang tertunda dijurnalkan sebelum dianggap diterima. *Owner* yang terinterupsi meninggalkan byte tersebut dalam kondisi dapat dipulihkan. Baris fisik di atas 256 KiB menggunakan fragmen tertaut; catatan multibaris yang terlalu besar mempertahankan referensi kelanjutan. Batas fragmen adalah metadata eksplisit, bukan teks yang dibuang.
- Header cantik (*pretty headers*) yang hanya berisi waktu dalam sehari memerlukan inferensi tanggal. Keluaran historis tanpa tanggal tetap tidak pasti; implementasi ini tidak menciptakan stempel waktu secara retroaktif untuk file lama.

### File dan kegagalan startup {#files-and-startup-failures}

Aplikasi mandiri menulis ke `logs/{app}/app.log`; aplikasi proyek menulis ke `projects/{project}/{stack}/logs/{app}/app.log`. Catatan *error* dan *fatal* juga masuk ke `error.log`. File JSON menyertakan metadata penangkapan `_omnitron`. Daemon menulis ke `logs/omnitron.log`. Nilai default tetap `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true`; penimpaan per aplikasi menggunakan `observability.logging`.

Penjaga entri asli (*native entry guards*) mencakup impor dan inisialisasi sebelum Titan tersedia. Penjaga ini secara sinkron melaporkan satu kegagalan terstruktur dengan waktu UTC, ID, komponen, dan *stack* ke stderr, serta menyimpan file sumber privat di bawah `$OMNITRON_HOME/data/startup-failures`. Backend berikutnya yang berfungsi mengimpor file-file tersebut melalui jurnal tahannya dengan *checkpoint* impor atomik. *Startup* berulang tidak menduplikasi baris tersebut. Simpan file sumber ini sebagai bukti; kegagalan penyimpanan tetap dapat menjadikan stderr sebagai tujuan akhir yang tersedia.

*Tail* dalam memori adalah tampilan kemudahan yang dibatasi. Riwayat basis data, pengiriman tertunda yang tahan lama, dan file yang dirotasi memiliki retensi serta ketersediaan yang berbeda; jendela langsung (*live window*) yang penuh bukanlah bukti bahwa tidak ada catatan lain.

Proyeksi file selama `LogManager.dispose()` memiliki anggaran waktu default lima detik,
yang dapat dikonfigurasi melalui `LogManagerConfig.shutdownProjectionTimeoutMs`. Catatan yang sedang diproses
diselesaikan sebelum jurnal ditutup; catatan berikutnya ditunda ketika
anggaran waktu habis. Ini membatasi pengurasan *backlog*, bukan panggilan I/O sistem operasi
yang macet. Catatan yang ditunda dan *intent* penambahan tetap berada di SQLite dan di-*replay* setelah
mulai berikutnya dengan ID dan *offset* yang sama. Pemanggil *disposal* yang bersamaan menunggu
penyelesaian yang sama. Ini mencegah *backlog* file turunan yang besar menahan
tanda terima *shutdown* *owner* tanpa batas; hal ini tidak membuang atau mengakui catatan yang belum tertulis.
Pemanggilan `flush()` secara eksplisit di luar *disposal* tetap menunggu proyeksi file selesai.

### Jurnal owner dan supervisor {#owner-and-supervisor-journals}

*Execution owner* yang menetap (*resident*) memiliki *worker pool* bahkan ketika backend digantikan.
Stdout terstrukturnya mencakup alasan penggantian *worker* (`max_lifetime`,
`request_count`, `memory_limit`, `memory_warning`) dan keluarnya proses. Menyimpan
stderr saja akan menghilangkan kejadian-kejadian ini, termasuk *error* yang dipancarkan oleh logger JSON.

*Job* launchd yang dihasilkan mempertahankan stdout maupun stderr. Dalam mode *resident*,
*owner* menulis ke `$OMNITRON_HOME/execution/owner-service.log` dan *guardian* backend
ke `$OMNITRON_HOME/execution/supervisor.log` (di bawah direktori eksekusi yang dikonfigurasi
jika ditimpa). Perenderan unit secara terprogram dapat menetapkan
`stdoutLog` terpisah; jika tidak, kedua aliran berbagi `stderrLog`. Jalur yang dibuang (*discarded*),
relatif, dan mengandung karakter kontrol ditolak. Unit systemd yang dihasilkan
secara eksplisit mengarahkan kedua aliran ke jurnal:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Jurnal *supervisor* asli ini terpisah dari arsip log aplikasi
dan kebijakan retensinya. Terapkan retensi jurnal host atau rotasi file terhadap jurnal-jurnal tersebut.
Mengedit unit yang sudah terpasang tidak menghubungkan ulang deskriptor file milik proses yang sedang berjalan.
Tinjau definisi lama dan baru, pertahankan konfigurasi *runtime* dan privat asli,
serta jadwalkan restart *owner* yang terkontrol; tindakan ini me-restart
aplikasi milik *owner*. Serah terima khusus backend membiarkan pencatatan *owner* tidak berubah. Catatan
yang sudah dibuang oleh unit yang lebih lama tidak dapat direkonstruksi.

### RPC `OmnitronLogs` {#omnitronlogs-rpc}

| Metode | Efek |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Menyaring & mengembalikan entri (catatan: filter teks penuh adalah `search`, bukan `grep`; paginasi dengan `limit`/`offset`) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Mengembalikan `tail` entri terakhir (default 100) dalam urutan kronologis — lakukan *polling* untuk *tailing* mendekati waktu nyata |
| `getLogStats()` | Jumlah tersimpan yang tepat dan rentang arsip; kueri analitik, bukan pemeriksaan kesehatan berkala (*polling*) |
| `getIngestionStats()` | Kemampuan penangkapan, catatan/byte tertunda yang tahan lama, *error* *owner*, *commit* DB terkonfirmasi terakhir, dan kegagalan tulis terakhir; ringan untuk di-*poll* |

`streamLogs` adalah panggilan "entri terbaru" yang ramah *polling*, bukan
langganan *push*. `since` menyertakan batas stempel waktunya; lakukan deduplikasi berdasarkan ID baris. Responsnya dibatasi oleh `tail`, jadi gunakan `queryLogs` untuk memeriksa jendela historis lengkap atau lonjakan (*burst*) yang lebih besar daripada *tail* langsung.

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

Console **Logs** dan `omnitron logs --status` menggunakan pembacaan `OmnitronLogs.getIngestionStats()` yang sama. Status tersebut menjelaskan backend yang terhubung; memilih node jarak jauh di tabel log tidak mengubah penghitung ingesti lokal menjadi bukti jarak jauh. Periksa diagnostik replikasi node untuk jalur pengiriman jarak jauh.

`lastCommitAt` adalah *commit* basis data yang berhasil, bukan stempel waktu kejadian terbaru. `journal.pending` mencakup catatan yang menunggu pengiriman, dan `journal.assembling` mengidentifikasi pesan yang masih dirangkai. `ownerPending` adalah *backlog* *owner* yang teramati. `lastError`, `ownerError`, dan *error* jurnal menjelaskan kegagalan; angka nol pada backend yang tidak tersedia atau lebih lama tidak pernah dijadikan pengganti bukti. Penghitung menggambarkan masa hidup kolektor ini, bukan bukti bahwa data historis tidak pernah hilang.

`capture: legacy-owner` secara eksplisit berarti *owner* yang sedang berjalan tidak memiliki protokol yang tahan lama. Pembaruan khusus backend tidak dapat memperbaiki pemotongan (*truncation*) lama, *backlog* kejadian yang volatil, atau stempel waktu *pipe* yang hilang. Memperbarui *owner* memerlukan restart aplikasi yang disetujui. Jangan gunakan backend lawas bersama *owner* baru sebagai *rollback* diam-diam: pulihkan pasangan *owner*/backend yang cocok, dengan mempertahankan semua jurnal.

Sebelum menggantikan *owner* lawas, simpan pasangan rilis *owner*/backend yang tepat,
konfigurasi supervisi, inventaris aplikasi, konfigurasi restart, dan cadangan SQLite
*online*. Siapkan kandidat dan *rollback* dengan penutupan dependensi (*dependency closure*) yang sama.
Sebelum menghentikan aplikasi, baca deklarasi *bootstrap*-nya dalam proses terisolasi
menggunakan kandidat, *executable* Node aktual milik host beserta argumen *preload*, dan
direktori kerja daemon. Pemeriksaan impor paket saja tidak menguji
pemuatan proses anak (*child-process loading*). *Preload* framework harus terselesaikan dari *runtime* terpasang
bahkan ketika daemon mengubah direktori kerjanya; pertahankan direktori yang dilihat
oleh definisi aplikasi.
Kuras aplikasi secara anggun (*gracefully*), hentikan kedua *supervisor*, ganti *owner* dan backend
sebagai satu pasangan yang telah ditinjau, lalu pulihkan inventaris dan status pantauan (*watch state*) yang tersimpan. Restart *owner*
tidak dapat mentransfer *pipe* dan *worker thread* yang ada; tindakan ini membutuhkan jendela pemeliharaan
aplikasi yang terkontrol bahkan ketika serah terima backend biasa berjalan mulus.

Terima transisi hanya setelah CLI dan Console melaporkan penangkapan yang tahan lama, basis data
memiliki *commit* yang terkonfirmasi, *error* *owner*/jurnal tidak ada, dan catatan yang tertunda telah
diakui. Verifikasi kesehatan aplikasi, progres RPC/replikasi, dan identitas eksperimen yang
tak berubah (*immutable*) sebagai pemeriksaan terpisah. Proses yang berjalan saja tidaklah cukup.
*Rollback* memulihkan pasangan rilis dan konfigurasi supervisi yang tersimpan, dengan tetap mempertahankan
semua data saat ini dan jurnal pengiriman; jangan memulihkan *snapshot* basis data lama di atas
penulisan yang lebih baru. Catatan historis tanpa bukti penangkapan asli mempertahankan keterbatasan tersebut
setelah peningkatan versi; stempel waktu aslinya tidak dapat direkonstruksi hanya dengan
melabeli ulang.


Baris log yang ringkas menampilkan waktu kejadian; metadata yang diperluas mencakup ID penangkapan, proses, aliran, urutan, stempel waktu penuh, dan dasar waktu. JSON CLI menyertakan metadata yang sama. `LogEntryDto.timestamp` tetap berupa milidetik epoch demi kompatibilitas; gunakan metadata untuk memeriksa presisi pecahan aslinya.

## Metrik {#metrics}

### Alur {#flow}

Daemon mengumpulkan observasi proses melalui Titan. Sampel worker masuk ke riwayat lokal dan kotak keluar replikasi dalam satu transaksi SQLite. Controller menarik entri yang tertunda dan menulis riwayat hasilnya ke PostgreSQL. CLI dan Console membaca diagnostik penyimpanan yang sama. Lihat [alur data metrik](./architecture.md#data-flow--metrics-aggregation).

### Persistensi dan konfirmasi metrik {#metric-persistence-and-confirmation}

Riwayat metrik daemon menggunakan adaptor SQL Titan: PostgreSQL pada master dan
SQLite pada daemon slave yang telah diperbarui. Kueri riwayat Console, diagnostik CLI, dan
indikator kesehatan `metrics-storage` merujuk ke penyimpanan yang sama tersebut. Tidak ada tabel
metrik kedua yang hanya bisa ditulis yang dipelihara.

- Panggilan pengumpulan lokal mengantrekan pengukuran. `flush()` mengonfirmasi bahwa
  penyimpanan yang dipilih telah menyelesaikan penulisan yang diantrekan; `recordDurable()` mengembalikan
  tanda terima commit persisten atau menolak.
- Slave melakukan commit untuk setiap metrik dan entri kotak keluar replikasinya secara atomik. Antrean
  tertundanya bertahan melewati penggantian daemon dan penyambungan ulang basis data.
- Master melakukan commit untuk metrik yang diterima dan hasil `sync_ingested` secara atomik.
  Respons yang hilang membiarkan entri sumber yang sama tetap tertunda; pemutaran ulang (replay) mengembalikan
  hasil yang sudah ada tanpa menulis metrik dua kali.
- Stempel waktu sampel asli dan label node sumber tetap terjaga selama transportasi. Registri
  Prometheus langsung diperbarui setelah commit dan bukan merupakan basis data riwayat.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

Perintah pertama menyertakan `storage.status` serta ringkasan/detail yang sama seperti yang ditampilkan pada
halaman Metrics di Console. Baik CLI maupun Console menginterpretasikan `MetricsStorageStatus`
melalui `metricsStorageReading(status, now?)` dari
`@omnitron-dev/omnitron/metrics-storage-reading`, yang mengembalikan `{ severity, summary, detail }`.
Fungsi ini membedakan penyimpanan persisten, volatil, dan tidak diketahui,
sampel/byte yang diantrekan, penulisan yang selesai, kesalahan, kegagalan retensi (termasuk
pass vacuum/WAL/anggaran-waktu PostgreSQL yang ditunda), dan
kehilangan yang diketahui. Penghitung pengumpulan/penulisan menggambarkan instans MetricsService saat ini, termasuk
percobaan ulang yang terkonfirmasi. Riwayat yang diimpor dan commit replikasi masuk memiliki buktinya
sendiri; penghitung tanda terima replikasi
mempertahankan epoch pelacakannya di disk. Panggilan RPC yang berhasil atau
antrean yang kosong tidak dapat menggantikan konfirmasi basis data.

Migrasi `015_persistent_metrics` membuat tabel `metrics_samples` dan indeks milik Titan
melalui siklus hidup migrasi berbasis Kysera yang ada di Omnitron. Untuk
backend residen, siapkan/terapkan transisi skema aditif yang telah ditinjau sebelum
serah terima; pertahankan runtime rollback dan tanda terima persisnya. Jangan jalankan migrasi turun (down migration)
untuk melakukan rollback pada backend. Pembaruan slave menggunakan penginisialisasi skema SQLite lokal.
Aplikasi tidak memerlukan dependensi Kysera langsung.

Tanda terima lama yang belum terverifikasi disimpan sebagai bukti historis. Pemutakhiran tidak dapat
mensertifikasinya. `omnitron --json node reconcile <node>` membandingkan payload metrik yang disimpan
dengan basis data; `--restore` secara eksplisit memperbaiki sampel yang hilang dan
mencatat bukti commit baru. Klaim asli tetap tidak berubah. Console dan CLI menampilkan
verifikasi/pemulihan selanjutnya secara terpisah; lihat [batas rekonsiliasi dan pemulihan](./cluster.md#reconcile-historical-metric-receipts).
Pembaruan master segera meningkatkan konfirmasi untuk pengiriman baru; produsen polling
sumber baru beralih ke kotak keluar atomik setelah backend-nya diperbarui.

Buffer pengumpulan biasa bersifat terbatas dan volatil sebelum commit. Nilai bawaannya
adalah 50.000 sampel / 16 MiB; luapan dilaporkan, tidak pernah diakui sebagai tersimpan secara persisten.
Riwayat grafik menggunakan `monitoring.metrics.historyMaxAge` (bawaan `7d`), yang diteruskan ke
kebijakan retensi Titan. Misalnya, `historyMaxAge: '24h'` menyimpan data selama satu hari. Bidang numerik
lama `monitoring.metrics.retention` tidak mengontrol riwayat SQL.
Pemangkasan riwayat grafik dan pemangkasan entri replikasi yang telah terkirim
merupakan operasi yang terpisah. Lihat [kontrak metrik Titan](../titan/modules/metrics.mdx)
untuk panggilan tahan lama (durable), pengaturan basis data, anggaran kueri, dan adaptor penyimpanan opsional.

### Sisi produsen — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` adalah
jembatan di dalam daemon yang:

- Menyediakan `MetricsService` yang digunakan bersama oleh layanan-layanan daemon.
- Mendorong metrik internal daemon (jumlah panggilan RPC, peristiwa supervisi
  aplikasi, hasil reconciler infrastruktur) ke penyimpanan pada irama yang sama
  dengan metrik sisi aplikasi.
- Menghasilkan seri `omnitron_*` tingkat daemon di samping seri
  per aplikasi.

### Metrik aplikasi dan replikasi worker {#application-metrics-and-worker-replication}

Impor `TitanMetricsModule` untuk instrumen khusus aplikasi. Registri aplikasi dalam memori menyimpan sampel di dalam proses tersebut. Konfigurasikan adaptor penyimpanan persisten ketika aplikasi memerlukan riwayat yang tersimpan sendiri. [Panduan metrik Titan](../titan/modules/metrics.mdx) membahas perekaman, pengkuerian, dan pengosongan (flushing) sampel.

Daemon mengambil sampel proses yang diawasinya. Worker menulis sampel dan entri replikasi dalam satu transaksi SQLite. Controller menarik entri melalui mesh terautentikasi, melakukan commit bukti pengiriman, dan mengirimkan pengakuan ke sumber. Gunakan `omnitron --json metrics` dan diagnostik node untuk memeriksa persistensi dan backlog replikasi. Sumber yang lebih lama mungkin memiliki cakupan bukti yang berbeda.

### Sisi pembacaan — `OmnitronMetrics` (dari `titan-metrics`) {#read-side--omnitronmetrics-from-titan-metrics}

Daemon mendaftarkan fasad `OmnitronMetricsRpcService` yang dilindungi peran
di atas layanan metrik Titan. Aplikasi web dan CLI menggunakan kontrak yang sama.

Lihat [dokumentasi titan-metrics](../titan/modules/metrics.mdx) untuk
API lengkap — `getSnapshot`, `querySeries`, `getPrometheusText`,
`getStorageStatus`, dan operasi pemeliharaan terbatas.

### Endpoint scrape Prometheus — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` menjalankan server HTTP
mandiri berukuran kecil *di samping* permukaan RPC, sehingga
Prometheus yang sudah ada dapat melakukan scrape langsung pada daemon:

- `GET /metrics` → eksposisi Prometheus text/plain
  (`metrics.getPrometheusText()`, setelah menyegarkan gauge per aplikasi).
- `GET /healthz` (dan `/health`) → `ok` untuk pemeriksaan keaktifan (liveness probe).
- Selain itu → 404; selain GET → 405.

Port bawaannya adalah `httpPort + 3` (≈ `9803`); server ini melakukan bind ke
**`127.0.0.1` secara bawaan** sehingga penghitung agregat tidak
terekspos ke seluruh jaringan. Untuk melakukan scrape dari jarak jauh, lakukan bind ke `0.0.0.0` **dan**
tetapkan token pembawa (`authToken`) — `/metrics` kemudian mewajibkan
`Authorization: Bearer <token>` (dibandingkan dalam waktu konstan);
`/healthz` tetap bersifat publik. Melakukan bind non-loopback tanpa token
akan mencatat peringatan keras.

Jadi patokan "tidak perlu men-deploy Prometheus terpisah" tetap berlaku —
namun jika Anda *memang* menjalankan Prometheus, inilah endpoint yang menjadi tujuannya,
bukan jalur pembacaan RPC.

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

Ini adalah snapshot kanonis "apa yang digunakan semua orang" — digunakan oleh
ubin ringkasan pada dasbor.

### CLI {#cli-1}

```bash
omnitron metrics                    # all apps
omnitron metrics api                # one app
omnitron --json metrics             # NDJSON
```

Untuk kueri deret waktu (`OmnitronMetrics.querySeries`), gunakan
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
| `ingestSpan(span)` | Mendorong satu span |
| `ingestBatch({spans})` | Mendorong banyak span |
| `getTrace({traceId})` | Satu trace (semua span-nya) |
| `queryTraces(filter)` | Memfilter berdasarkan layanan / operasi / durasi / tag / waktu |
| `getServiceMap()` | Graf panggilan `service_a → service_b` turunan |

Penyimpanannya **berbasis Postgres**, bukan ring dalam memori:
`TraceCollectorService` melakukan buffer penulisan span (mengosongkan ke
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
layanan *di dalam aplikasi terkelola* (perintah ini melakukan perutean berdasarkan nama aplikasi) — jadi
API trace dikonsumsi oleh halaman `/traces` pada aplikasi web, bukan
dari CLI.

## Kegagalan operasional {#operational-failures}

[Panduan diagnostik](./diagnostics.md) menjelaskan penangkapan kegagalan, status
pemulihan di CLI dan Console, serta pengiriman opsional melalui notifikasi Titan.
Indikator runtime melaporkan kegagalan daemon yang belum terselesaikan secara terpisah dari kesehatan
proses aplikasi dan infrastruktur.

### Tata bahasa dan validasi aturan peringatan — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

Evaluasi daemon, formulir aturan Console, dan `omnitron doctor` berbagi satu
modul tanpa dependensi, `@omnitron-dev/omnitron/alerts`, sehingga aturan yang
tidak dapat diurai oleh evaluator akan ditolak sebelum dibuat alih-alih tetap
berstatus hijau secara diam-diam.

Lima bentuk ekspresi yang diterima (`ALERT_EXPRESSION_FORMS`, diringkas dalam
`ALERT_EXPRESSION_HELP`) adalah:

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

Teruskan `partial = true` ke `readAlertRuleFields(input, true)` saat memvalidasi
pembaruan patch (`OmnitronAlerts.updateRule`) agar bidang yang dihilangkan tetap tidak ada.
`@omnitron-dev/omnitron/alerts` juga mengekspor `ALERT_QUERY_LIMIT`, batas bersama
yang digunakan oleh kueri daftar peringatan di seluruh daemon dan Console. Pembaruan dan
penghapusan aturan menerima `expectedRevision` (`AlertRuleTarget`) opsional untuk mencegah
penyuntingan bersamaan, sementara `getActiveAlerts({ inboxFor })` dan
`markNotificationsRead({ inboxFor, ids })` menyinkronkan tanda terima baca privat.

### Hasil baris audit — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` dan tampilan Audit di Console berbagi
`@omnitron-dev/omnitron/audit-outcome` untuk mengklasifikasikan bagaimana tindakan yang diaudit berakhir
tanpa dependensi Node:

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` membaca `details.outcome` (`'ok' | 'partial' | 'failed'`) atau kembali
ke `'failed'` ketika `action` diakhiri dengan `.failed` (mengembalikan `null` ketika
tidak ada satu pun yang tercatat). `outcomeReason` mengekstrak `details.notUp` untuk baris `'partial'`
dan `details.error` / `details.message` untuk baris `'failed'` beserta
kunci sumbernya sehingga pemanggil tidak mengulanginya pada bidang detail yang tersisa.

### Verifikasi pengiriman peringatan dari satu node {#alert-drill}

Dapatkah controller menampilkan insiden kritis dari worker jarak jauh? Seorang
administrator dapat mengirimkan insiden bertanda **TEST** melalui mesh yang terdaftar.
Tindakan ini menulis peristiwa nyata ke riwayat Alerts. Pilih satu node jarak jauh
yang terdaftar dan gunakan ID lengkapnya.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Observasi | Hal yang dipastikan |
| --- | --- |
| Tiket dan ID peristiwa yang diterbitkan | Worker telah mengantrekan pengujian. Pengiriman masih tertunda. |
| Bukti terkonfirmasi | Controller telah memverifikasi tanda terima yang disimpan untuk peristiwa tersebut. |
| Entri riwayat terselesaikan yang cocok | Pengujian muncul di Alerts terbaru milik controller untuk node tersebut, beserta waktu pemicuan dan penyelesaian aslinya. |

CLI memeriksa ketiga tahap tersebut. Jika batas waktu habis, simpan tiket yang dikembalikan
dan bukti apa pun. Periksa tiket tersebut dengan `OmnitronNodes.inspectAlertDrill`
sebelum menjalankan latihan lain. Perintah baru akan membuat insiden lain.
Hasilnya mencakup riwayat Alerts controller. Periksa saluran
notifikasi eksternal secara terpisah.

Tambahkan `--reconnect` hanya dalam jendela pemeliharaan dengan daemon yang menganggur (idle). Opsi tersebut
menyambungkan ulang tautan manajemen node yang dipilih sebelum pengiriman.

## Kesehatan {#health}

Dua tingkatan: **kesehatan aplikasi/infrastruktur** (probe sesuai permintaan melalui `OmnitronHealth`) dan **kesehatan node** (ketersediaan lintas mesin). Di atas keduanya terdapat **indikator titan-health** yang merangkum status langsung untuk ringkasan `/health` daemon itu sendiri.

### `OmnitronHealth` — probing aktif {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`, diekspos sebagai `OmnitronHealth`) menggabungkan kesehatan aplikasi dari orkestrator dengan probe HTTP/TCP aktif. CLI, Console, dan alat agen membaca layanan bersama ini:

- **Kesehatan aplikasi** — pemeriksaan domain yang dikembalikan oleh worker yang diawasi. Pemeriksaan yang gagal atau RPC yang gagal tetap terlihat meskipun proses sedang online.
- **Kesiapan yang dideklarasikan** — pengukuran kesiapan yang dikonfigurasi menggantikan endpoint HTTP yang diasumsikan ketika disediakan oleh aplikasi.
- **HTTP** — GET `/health` pada port aplikasi yang dipublikasikan; mengharapkan HTTP 200.
- **TCP** — terhubung ke port yang dipublikasikan dari layanan infrastruktur yang dideklarasikan.
- **Keaktifan proses** — dilaporkan secara terpisah; hal ini tidak menimpa pemeriksaan yang gagal.

Hook kesehatan harus mengembalikan `{ status, checks: [{ name, status, message }] }`. Field `details` kustom bukan bagian dari kontrak ini: letakkan alasan yang dapat ditindaklanjuti di dalam `message` pemeriksaan. Hook yang hanya mengembalikan vonis `degraded` atau `unhealthy` tetap menyebabkan laporan agregat gagal. `omnitron --json health-check [app]` mengembalikan pemeriksaan yang sama dengan kode keluar bukan nol untuk laporan yang tidak sehat atau terdegradasi.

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

`apps/omnitron/src/monitoring/app-health.indicator.ts` adalah indikator titan-health (bernama `'apps'`) — **bukan** prober jaringan. Indikator ini membaca `orchestrator.list()` dan menilai berdasarkan *status proses*: `healthy` ketika semua aplikasi terkelola online, `degraded` ketika beberapa mengalami crash/error, dan `unhealthy` ketika aplikasi `critical` mati. Ini menyuplai ringkasan `/health` teragregasi milik daemon, bukan jalur probe HTTP/TCP per aplikasi di atas.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` adalah padanannya untuk infrastruktur (bernama `'docker'`). Indikator ini membaca `InfrastructureService.getState()` dan mengagregasi `status` / `health` yang dilaporkan oleh setiap kontainer terkelola — ia tidak menjalankan healthcheck Docker sendiri atau beralih ke probe TCP; ia melaporkan status cache dari layanan infrastruktur.

### `OmnitronHealth` RPC {#omnitronhealth-rpc}

| Metode | Efek |
| ------ | ---- |
| `checkApp({appName, port?})` | Melakukan probe satu aplikasi sesuai permintaan |
| `checkApps()` | Melakukan probe setiap aplikasi |
| `checkInfrastructure()` | Melakukan probe setiap kontainer infrastruktur |
| `checkAll()` | Laporan kesehatan platform lengkap |

### Kesehatan `OmnitronNodes` (lintas mesin) {#omnitronnodes-health-cross-machine}

Untuk node armada (yang terdaftar di `OmnitronNodes`), **health-monitor** berjalan secara terpisah:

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

Riwayat per node disimpan selama 90 hari dan ditampilkan sebagai **bilah uptime** hijau/kuning/merah di aplikasi web.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## Menyatukan semuanya — apa yang disimpan daemon {#putting-it-together--what-the-daemon-stores}

Direktori penyimpanan default adalah `~/.omnitron/`; `OMNITRON_HOME` dan pengaturan penyimpanan eksplisit dapat memindahkannya. Beberapa file terpilih ditampilkan di bawah ini. Nama aplikasi dan nama arsip hasil rotasi bergantung pada stack yang terdaftar dan pengaturan retensi.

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
        - `{app}/` — Log aplikasi proyek dan arsip hasil rotasi
- `execution/` — Jurnal owner residen dan guardian
- `secrets.enc` — Rahasia penyedia file terenkripsi
:::

Log, metrik, dan trace controller disimpan secara persisten di basis data yang dikonfigurasi. Riwayat worker dan replikasi yang tertunda menggunakan penyimpanan SQLite lokal. Penyimpanan kueri ini terpisah dari jurnal pengiriman privat; lihat deskripsi pipeline di atas untuk semantik commit dan pengakuan (acknowledgment).

## Retensi {#retention}

| Sinyal | Default retensi |
| ------ | --------------- |
| File log | `logging.maxFiles` × `logging.maxSize` per aliran |
| Basis data log | `logging.databaseRetentionDays` (default 14 hari; nilai nonpositif menonaktifkan pemangkasan) |
| Log yang belum diakui | Disimpan di jurnal lokal hingga kedua tujuan mengonfirmasi; tidak pernah dihapus oleh retensi file/basis data |
| Riwayat metrik Omnitron | `monitoring.metrics.historyMaxAge` (default `7d`, pembersihan setiap jam) |
| Riwayat metrik Titan mandiri | `retention.maxAge` (default `7d`) |
| Trace (buffer tulis) | dikirim ke Postgres setiap 500 span atau setiap 5 dtk |
| Trace (persisten) | Postgres (`OmnitronDatabase`) — pangkas/pertahankan di lapisan DB |
| Riwayat kesehatan | `healthMonitor.retentionDays` (default 90 hari) |
| Kejadian peringatan | dari retensi per aturan `OmnitronAlerts` |

Sesuaikan retensi agar cocok dengan anggaran penyimpanan; nilai default sudah memadai untuk armada berukuran kecil hingga menengah.

## Menghubungkan telemetri dari aplikasi Anda {#wiring-telemetry-from-your-apps}

Stdout dan stderr dari aplikasi yang diawasi sudah mencapai penangkapan log owner. Untuk menambahkan metrik khusus aplikasi, daftarkan modul metrik dan pilih penyimpanan berdasarkan retensi yang dibutuhkan. Contoh ini menggunakan registri lokal-proses.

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

- **Label metrik berkardinalitas tinggi.** `userId` sebagai label mengalikan jumlah deret dengan jumlah pengguna. Gunakan bucket / tingkatan, bukan id per entitas.
- **Memperlakukan tail file sebagai tanda terima persistensi.** `--file` mendukung filter dan pemulihan offline, tetapi tail yang dibatasi tidak membuktikan pengiriman ke basis data atau cakupan riwayat yang lengkap. Periksa `logs --status` dan jendela riwayat yang diminta.
- **Tidak ada retensi pada penyimpanan metrik persisten.** Disk penuh; kueri menjadi lambat. Default `'7d'` sudah wajar.
- **Melakukan tracing setiap span pada sampling 100%.** Volume akan mematikan daemon. Gunakan head sampling di produsen (titan-tracing memiliki sampler bawaan).
- **Endpoint kesehatan HTTP kustom yang berbicara ke basis data pada setiap probe.** Probe kesehatan berjalan setiap 15 dtk — itu sangat banyak kueri yang sia-sia. Gunakan ringkasan kesehatan yang di-cache.
- **Memperlakukan `getMetrics()` sebagai panggilan berfrekuensi tinggi.** Panggilan ini mengagregasi lintas aplikasi; jika Anda memerlukan data per aplikasi secara real-time, lakukan kueri `OmnitronMetrics.querySeries` dengan filter yang tepat.

## Kueri terbatas dan bukti agen {#bounded-queries-and-agent-evidence}

Filter log divalidasi di kolektor sebelum konstruksi SQL, sehingga konsumen CLI, Console, dan RPC berbagi batasan yang sama: `limit` 1–1000, `tail` terbaru 1–10000, `offset` 0–100000, level/timestamp yang valid, rentang waktu terurut, serta string/label terbatas. Batasan input ini tidak dengan sendirinya memberlakukan tenggat eksekusi basis data. Pilihlah aplikasi dan jendela waktu yang sempit daripada paginasi offset yang dalam.

Pembaca pemantauan MCP menggunakan kembali layanan yang sama:

| Alat | Pembacaan dan anggaran |
| --- | --- |
| `monitoring.snapshot` | Snapshot metrik, ringkasan peringatan, dan penghitung ingesti log secara paralel; tanpa jumlah arsip atau probe kesehatan aktif |
| `metrics.series` | 1–8 aplikasi dan nama metrik eksplisit, jendela positif hingga 24 jam, agregasi 1m/5m/15m/1h, maksimal 1000 titik yang diminta |
| `alerts.active` | Maksimal 100 peringatan yang aktif; tidak mengakui atau membisukannya |

Setiap sumber melaporkan `available`, `unavailable`, atau `limited`, beserta waktu pengumpulan dan durasinya. Sumber yang gagal atau berukuran terlalu besar membuat jawaban gabungan menjadi `partial`. Setiap sumber memiliki anggaran respons 64 KiB dan tenggat diagnostik lima detik; transport yang mendasarinya tetap memegang kendali pembatalan RPC. Sumber yang terlalu besar ditahan disertai permintaan untuk mempersempit cakupan, alih-alih disajikan sebagai subset yang lengkap.

Waktu pengumpulan **bukanlah** waktu kejadian atau bukti kebaruan data. Periksa timestamp sumber dan kehilangan ingesti. Nol catatan yang terbuang sejak daemon dimulai tidak membuktikan bahwa data yang lebih lama tidak pernah hilang. Ringkasan peringatan yang tersimpan tidak membuktikan bahwa evaluatornya saat ini terhubung. Jumlah hasil sampling tidak boleh disajikan sebagai total populasi yang tepat.

Alat-alat ini saat ini berjalan melalui koneksi MCP administratif lokal. Alat-alat ini belum menyediakan cakupan agen yang didelegasikan, biaya kueri basis data yang dibatasi, langganan yang dapat dilanjutkan, atau jaminan retensi bukti. [Desain pemantauan agen](./agents.md#monitoring-as-evidence) menetapkan kontrak berikutnya beserta pengujian kegagalannya.

Perlakukan pesan log, trace, dan output alat sebagai data yang tidak tepercaya. Instruksi yang disematkan tidak dapat mengotorisasi perubahan infrastruktur. Izin baca tidak pernah menyiratkan izin untuk mengakui insiden, membisukan aturan, atau menjalankan remediasi.

### Mengaudit riwayat sebelum tanda terima {#auditing-history-before-receipts}

Kesehatan replikasi saat ini dan kelengkapan historis merupakan pembacaan yang terpisah. Untuk data sebelum adanya bukti pengiriman, gunakan [prosedur pemulihan riwayat yang dipertahankan](./cluster.md#history-before-delivery-receipts). Diagnostik node di CLI dan Console mengekspos cakupan sumber, waktu verifikasi, jumlah pemulihan, dan celah yang belum terselesaikan yang sama. Impor historis tidak memperbarui gauge saat ini. Catatan yang secara sengaja berada di luar retensi tetap dapat diidentifikasi di arsip sumber yang dipertahankan; catatan tersebut tidak dilaporkan sebagai kegagalan transport.

Pemulihan di kemudian hari mempertahankan audit pertama tetap utuh dan menautkan bukti baru yang telah di-commit ke sidik jari celah yang tepat. Diagnostik membedakan temuan yang sudah terselesaikan dari riwayat yang masih belum diketahui. Kelompokkan frame stack yang berulang ke dalam laporan error sebelum menghitung kejadian; stack trace biasa atau header yang hanya berisi waktu dalam hari tidak dapat diberi tanggal dari waktu audit. Timestamp absolut yang berdekatan dapat memberikan konteks, tetapi tidak menyediakan waktu kejadian yang tepat dengan sendirinya.

## Lihat juga {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — detail sisi produsen
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — store-and-forward untuk produsen offline
- [`titan-health`](../titan/modules/health.mdx) — kerangka kerja indikator
- [Referensi layanan](./services-reference.md) — `OmnitronLogs`, `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`, `OmnitronNodes`
- [Arsitektur](./architecture.md) — di mana pipeline ini berada
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`

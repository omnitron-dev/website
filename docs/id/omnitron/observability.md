---
sidebar_position: 10
id: "id/omnitron/observability"
slug: "/id/docs/omnitron/observability"
title: "Observabilitas"
description: "Bagaimana log, metrik, trace, dan status kesehatan mengalir melalui Omnitron."
locale: "id"
canonicalId: "omnitron/observability"
canonicalSha256: "6dfb73d10cad112c"
---

# Observabilitas {#observability}

Aplikasi yang disupervisi dapat memancarkan sinyal log, metrik, trace, dan kesehatan melalui Titan dan Omnitron. Sinyal yang tersedia bergantung pada modul aplikasi, instrumentasi, dan penyimpanan yang dikonfigurasi. Daemon yang berjalan tidak berarti instrumentasi sudah lengkap. Konfigurasi dasar tidak memerlukan deployment Prometheus, Loki, atau Tempo secara terpisah.

Halaman ini menjelaskan pipeline tersebut secara end-to-end sehingga Anda mengetahui pengaturan mana yang harus diubah dan penyimpanan mana yang perlu diperiksa ketika terjadi masalah.

Diverifikasi terhadap `apps/omnitron/src/{observability,monitoring,services}/`.

## Empat pipeline {#the-four-pipelines}

| Sinyal | Pemilik | Penyimpanan | Eksposur |
| ------ | ----- | ------- | -------- |
| **Log** | Penangkapan Titan PM + `LogManager` + `LogCollectorService` | Jurnal pengiriman SQLite privat; file per aplikasi; PostgreSQL/SQLite `logs` | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Metrik** | `MetricsBridge`, penyimpanan Titan, dan `OmnitronSync` | PostgreSQL pada controller, riwayat SQLite dan outbox pada worker | CLI dan Console melakukan kueri ke `OmnitronMetrics` |
| **Trace** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), menggunakan write-buffer | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Kesehatan** | `OmnitronHealth` (probe aplikasi/infrastruktur) + monitor kesehatan `OmnitronNodes` (armada) | rolling window pada state-store / riwayat node | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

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

Titan PM memasang penangkapan output sebelum readiness, termasuk untuk worker yang digantikan oleh sebuah pool. Satu pembaca UTF-8 menangani setiap pipe mulai dari spawn hingga EOF. Inisialisasi yang gagal tidak memerlukan keberadaan `WorkerHandle` sebelum output mencapai penyimpanan. Stdout dan stderr dari instans proses yang berbeda dirangkai secara terpisah. Rekaman kanonik yang sama menyuplai file, basis data, dan replikasi.

File pengiriman lokal adalah `data/application-logs.sqlite` dan `data/backend-logs.sqlite` di bawah direktori penyimpanan Omnitron yang dikonfigurasi. Keduanya menggunakan SQLite WAL dengan `synchronous=FULL` dan izin privat. Pesan yang tertunda dan rekaman yang telah difinalisasi tetap bertahan saat proses diganti. Tidak ada penggusuran oldest-first yang diterapkan pada log yang belum diakui. Pemulihan memeriksa identitas boot host dan waktu mulai proses penulis, bukan hanya PID-nya. Pemulihan secara berkala meninjau kembali rekaman yang belum selesai, sehingga backend sebelumnya yang mati setelah handoff tidak membuat rekaman tersebut telantar hingga restart berikutnya. Jika masa hidup penulis asli tidak dapat diverifikasi, byte tersebut tetap berstatus tertunda dengan diagnostik eksplisit; byte tersebut tidak difinalisasi selama penulisnya mungkin masih merangkainya. Di macOS, semua pembaca proses menggunakan UUID sesi boot dan timestamp kelahiran yang ditangkap secara eksplisit dalam UTC. Timestamp lawas tidak menyimpan zona waktunya: perubahan tampilan atau campuran identitas lawas/UTC tidak membuktikan bahwa penulis telah keluar. Byte yang belum selesai tetap tertunda hingga kematian proses secara native atau perubahan boot host yang terverifikasi teramati. Jika penangkapan tidak dapat menulis ke jurnalnya, pipe dijeda dan frame yang sama dicoba ulang. Pantau ketersediaan penyimpanan: backpressure pada akhirnya dapat memblokir aplikasi yang terus menulis ke pipe yang penuh.

Respons basis data diakui hanya setelah transaksi yang melingkupinya selesai di-commit. Konfirmasi PostgreSQL memerlukan `synchronous_commit=on`, `fsync=on`, `full_page_writes=on`, dan tabel `logs` yang tercatat di WAL. SQLite persisten memerlukan WAL dengan `FULL`/`EXTRA`, atau rollback journal di disk dengan `EXTRA`. Baris lokal slave dan outbox replikasi berbagi satu transaksi. Percobaan ulang tetap mempertahankan ID asli; konten yang berkonflik di bawah ID yang sudah ada tetap disimpan dan dilaporkan, tidak pernah ditimpa.

Kegagalan basis data dan outbox menggunakan pemformat diagnostik terbatas milik Titan, termasuk kegagalan koneksi yang mendasari suatu `AggregateError` dengan pesan kosong. Bentuk kredensial yang umum disensor. Konfirmasi yang gagal menolak drain saat ini dan menyimpan rekaman yang sama untuk dicoba ulang nanti; hal ini tidak langsung berulang dalam loop selama pengakuan pemilik atau shutdown. Status ingesti CLI dan Console menggunakan pembacaan yang sama serta menampilkan kegagalan ingesti, jurnal lokal, dan jurnal pemilik secara terpisah. Error kosong yang dilaporkan oleh backend yang lebih lama tetap dianggap sebagai kegagalan, dengan pemberitahuan eksplisit bahwa detailnya tidak tersedia.

Proyeksi file memiliki pengakuannya sendiri. Sebelum menambahkan data, jurnal mencatat identitas file dan offset aslinya. Setelah crash, byte lengkap yang cocok diterima satu kali; penambahan parsial yang terbukti akan di-replay dari offset tersebut. Byte yang tidak terkait atau telah diganti akan memicu diagnostik dan dibiarkan utuh. Rotasi dan kompresi diserialisasikan bersama penambahan data. Retensi file dapat menghapus arsip historis yang telah diakui sesuai dengan `maxSize`/`maxFiles`; hal ini tidak menggusur rekaman pengiriman yang tertunda.

### Waktu dan pesan multibaris {#time-and-multiline-messages}

- Rekaman terstruktur mempertahankan timestamp yang disertakannya. PostgreSQL menyimpan mikrodetik; timestamp asli juga tetap bertahan dalam metadata penangkapan. Pengurutan tidak pernah mengarang pecahan detik. Urutan penangkapan dan ID stabil terpisah dari waktu kejadian.
- Pesan tidak terstruktur membawa waktu pembacaan pertama oleh proses induk dari pipe. Itu adalah waktu penangkapan, bukan bukti kapan proses anak menghasilkan teks tersebut. Detail rekaman mengidentifikasi waktu `reported`, `captured`, `inferred`, atau `observed` lawas.
- Baris JSON mendefinisikan batas yang eksplisit. Kelanjutan yang diindentasi dan stderr tidak terstruktur yang berurutan dirangkai per proses/aliran hingga batas terstruktur berikutnya atau waktu idle selama 100 ms. Output teks biasa sembarang tidak memiliki protokol batas pesan universal; gunakan JSON terstruktur yang dipisahkan baris baru untuk batas yang ditentukan secara presisi oleh aplikasi.
- Rekaman multibaris yang tertunda dijurnalkan sebelum dianggap diterima. Pemilik yang terhenti di tengah proses meninggalkan byte tersebut dalam kondisi dapat dipulihkan. Baris fisik di atas 256 KiB menggunakan fragmen tertaut; rekaman multibaris yang melebihi ukuran tetap mempertahankan referensi kelanjutan. Batas fragmen merupakan metadata eksplisit, bukan teks yang dibuang.
- Header rapi yang hanya berisi waktu dalam sehari memerlukan inferensi tanggal. Output historis tanpa tanggal tetap tidak pasti; implementasi ini tidak secara retroaktif mengarang timestamp untuk file lama.

### File dan kegagalan startup {#files-and-startup-failures}

Aplikasi mandiri menulis ke `logs/{app}/app.log`; aplikasi proyek menulis ke `projects/{project}/{stack}/logs/{app}/app.log`. Rekaman error dan fatal juga masuk ke `error.log`. File JSON menyertakan metadata penangkapan `_omnitron`. Daemon menulis ke `logs/omnitron.log`. Nilai default tetap `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true`; penimpaan per aplikasi menggunakan `observability.logging`.

Penjaga entri native mencakup impor dan inisialisasi sebelum Titan tersedia. Penjaga ini secara sinkron melaporkan satu kegagalan terstruktur dengan waktu UTC, ID, komponen, dan stack ke stderr, serta menyimpan file sumber privat di bawah `$OMNITRON_HOME/data/startup-failures`. Backend berikutnya yang berfungsi mengimpor file-file tersebut melalui jurnal tahan lamanya dengan checkpoint impor atomik. Startup yang berulang tidak menduplikasi baris tersebut. Simpan file sumber ini sebagai bukti; kegagalan penyimpanan tetap dapat menjadikan stderr sebagai tujuan terakhir yang tersedia.

Tail dalam memori hanyalah tampilan praktis yang terbatas. Riwayat basis data, pengiriman tertunda yang tahan lama, dan file yang dirotasi memiliki retensi serta ketersediaan yang berbeda; jendela langsung yang penuh bukanlah bukti bahwa tidak ada rekaman lain.

Proyeksi file selama `LogManager.dispose()` memiliki anggaran waktu default lima detik, yang dapat dikonfigurasi melalui `LogManagerConfig.shutdownProjectionTimeoutMs`. Rekaman yang sedang diproses diselesaikan sebelum jurnal ditutup; rekaman berikutnya ditunda ketika anggaran waktu habis. Hal ini membatasi pengosongan backlog, bukan panggilan I/O sistem operasi yang macet. Rekaman yang ditunda dan intensi penambahan data tetap berada di SQLite dan di-replay setelah mulai berikutnya dengan ID dan offset yang sama. Pemanggil disposal secara bersamaan menunggu penyelesaian yang sama. Hal ini mencegah backlog file turunan yang besar menahan tanda terima penonaktifan pemilik tanpa batas waktu; hal ini tidak membuang atau mengakui rekaman yang belum ditulis. Pemanggilan `flush()` secara eksplisit di luar disposal tetap menunggu proyeksi file selesai.

### Jurnal owner dan supervisor {#owner-and-supervisor-journals}

Execution owner residen memiliki worker pool bahkan ketika backend diganti.
Stdout terstrukturnya mencakup alasan penggantian worker (`max_lifetime`,
`request_count`, `memory_limit`, `memory_warning`) dan keluarnya proses. Menyimpan
stderr saja akan menghilangkan peristiwa ini, termasuk galat yang dipancarkan oleh logger JSON.

Job launchd yang dihasilkan menyimpan baik stdout maupun stderr. Dalam mode residen,
owner menulis ke `$OMNITRON_HOME/execution/owner-service.log` dan backend
guardian menulis ke `$OMNITRON_HOME/execution/supervisor.log` (di bawah direktori
eksekusi yang dikonfigurasi jika ditimpa). Rendering unit secara programatik dapat menetapkan
`stdoutLog` terpisah; jika tidak, kedua stream berbagi `stderrLog`. Jalur yang dibuang,
relatif, dan mengandung karakter kontrol akan ditolak. Unit systemd yang dihasilkan
secara eksplisit merutekan kedua stream ke jurnal:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Jurnal supervisor bawaan ini terpisah dari arsip log aplikasi
beserta kebijakan retensinya. Terapkan retensi jurnal host atau rotasi berkas padanya.
Mengedit unit yang terpasang tidak akan menyambungkan kembali deskriptor berkas dari proses yang sedang berjalan.
Tinjau definisi lama dan baru, pertahankan konfigurasi runtime asli dan konfigurasi
privat, serta jadwalkan mulai ulang owner secara terkendali; langkah ini akan memulai ulang
aplikasi milik owner tersebut. Serah terima khusus backend tidak mengubah pencatatan log owner. Catatan
yang sudah dibuang oleh unit yang lebih lama tidak dapat direkonstruksi.

### RPC `OmnitronLogs` {#omnitronlogs-rpc}

| Metode | Efek |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Menyaring & mengembalikan entri (catatan: filter teks penuh adalah `search`, bukan `grep`; paginasi menggunakan `limit`/`offset`) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Mengembalikan `tail` entri terakhir (default 100) dalam urutan kronologis — lakukan polling untuk pemantauan mendekati waktu nyata |
| `getLogStats()` | Jumlah tersimpan yang tepat dan rentang arsip; kueri analitik, bukan pemeriksaan kesehatan melalui polling |
| `getIngestionStats()` | Kapabilitas penangkapan, catatan/byte tertunda yang tahan lama, galat owner, commit DB terakhir yang terkonfirmasi, dan kegagalan tulis terakhir; ringan untuk di-polling |

`streamLogs` adalah panggilan "entri terbaru" yang ramah polling alih-alih
langganan push. `since` menyertakan batas stempel waktunya; lakukan deduplikasi berdasarkan ID baris. Respons dibatasi oleh `tail`, jadi gunakan `queryLogs` untuk memeriksa jendela historis lengkap atau lonjakan yang lebih besar dari tail langsung.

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

Console **Logs** dan `omnitron logs --status` menggunakan pembacaan yang sama dari `OmnitronLogs.getIngestionStats()`. Untuk verifikasi peluncuran jarak jauh, RPC `OmnitronLogs.readLocalLaunchLogs(...)` yang khusus untuk `service_role` memaginasi baris basis data `logs` lokal penerima (`nodeId IS NULL`) yang dibatasi pada handle aplikasi yang terkonfirmasi dan jendela waktu peluncuran (ini tidak membaca berkas stdout/stderr lokal mentah). Status tersebut menjelaskan backend yang terhubung; memilih node jarak jauh di tabel log tidak mengubah penghitung ingesti lokal menjadi bukti jarak jauh. Periksa diagnostik replikasi node untuk jalur pengiriman jarak jauh.

`lastCommitAt` adalah commit basis data yang berhasil, bukan stempel waktu peristiwa terbaru. `journal.pending` mencakup catatan yang menunggu pengiriman, dan `journal.assembling` mengidentifikasi pesan yang masih digabungkan. `ownerPending` adalah backlog owner yang teramati. `lastError`, `ownerError`, dan galat jurnal menjelaskan kegagalan; nilai nol pada backend yang tidak tersedia atau lebih lama tidak pernah menggantikan bukti. Penghitung menggambarkan masa pakai kolektor ini, bukan bukti bahwa data historis tidak pernah hilang.

`capture: legacy-owner` secara eksplisit berarti owner yang sedang berjalan tidak memiliki protokol tahan lama. Pembaruan khusus backend tidak dapat memperbaiki pemotongan lama, backlog peristiwa yang mudah hilang, atau stempel waktu pipa yang hilang. Memperbarui owner memerlukan mulai ulang aplikasi yang disetujui. Jangan gunakan backend warisan bersama owner baru sebagai rollback diam-diam: pulihkan pasangan owner/backend yang cocok, dengan mempertahankan semua jurnal.

Sebelum mengganti owner warisan, simpan pasangan rilis owner/backend yang tepat,
konfigurasi supervisi, inventaris aplikasi, konfigurasi mulai ulang, dan cadangan
SQLite online. Siapkan kandidat dan rollback dengan penutupan dependensi yang sama.
Sebelum menghentikan aplikasi, baca deklarasi bootstrap-nya dalam proses terisolasi
menggunakan kandidat tersebut, executable Node dan argumen preload host yang sebenarnya, serta
direktori kerja daemon. Pemeriksaan impor paket saja tidak menguji
pemuatan proses anak. Preload framework harus terselesaikan dari runtime yang terpasang
bahkan ketika daemon mengubah direktori kerjanya; pertahankan direktori yang dilihat
oleh definisi aplikasi.
Kuras aplikasi secara anggun, hentikan kedua supervisor, ganti owner dan backend
sebagai satu pasangan yang ditinjau, lalu pulihkan inventaris yang disimpan dan status pemantauan. Mulai ulang
owner tidak dapat mentransfer pipa dan thread worker yang ada; hal ini memerlukan jendela
pemeliharaan aplikasi yang terkendali bahkan ketika serah terima backend biasa berjalan mulus.

Terima transisi hanya setelah CLI dan Console melaporkan penangkapan tahan lama, basis data
memiliki commit yang terkonfirmasi, galat owner/jurnal tidak ada, dan catatan yang tertunda telah
diakui. Verifikasi kesehatan aplikasi, progres RPC/replikasi, dan identitas eksperimen
yang tidak dapat diubah sebagai pemeriksaan terpisah. Proses yang berjalan saja tidaklah cukup.
Rollback memulihkan pasangan rilis dan konfigurasi supervisi yang disimpan, sambil mempertahankan
semua data saat ini dan jurnal pengiriman; jangan memulihkan snapshot basis data lama di atas
penulisan yang lebih baru. Catatan historis tanpa bukti penangkapan asli mempertahankan keterbatasan
tersebut setelah pemutakhiran; stempel waktu aslinya tidak dapat direkonstruksi dengan
melabeli ulang catatan tersebut.


Baris log ringkas menampilkan waktu peristiwa; metadata yang diperluas mencakup ID penangkapan, proses, stream, urutan, stempel waktu lengkap, dan basis waktu. JSON CLI menyertakan metadata yang sama. `LogEntryDto.timestamp` tetap berupa milidetik epoch untuk kompatibilitas; gunakan metadata untuk memeriksa presisi fraksional aslinya.

## Metrik {#metrics}

### Alur {#flow}

Daemon mengumpulkan observasi proses melalui Titan. Sampel worker masuk ke riwayat lokal dan outbox replikasi dalam satu transaksi SQLite. Controller menarik entri yang tertunda dan menulis riwayat yang dihasilkan ke PostgreSQL. CLI dan Console membaca diagnostik penyimpanan yang sama. Lihat [alur data metrik](./architecture.md#data-flow--metrics-aggregation).

### Persistensi dan konfirmasi metrik {#metric-persistence-and-confirmation}

Riwayat metrik daemon menggunakan adaptor SQL Titan: PostgreSQL pada master dan SQLite pada daemon slave yang telah diperbarui. Kueri riwayat Console, diagnostik CLI, dan indikator kesehatan `metrics-storage` merujuk pada penyimpanan yang sama tersebut. Tidak ada tabel metrik kedua yang hanya dapat ditulis (*write-only*) yang dikelola.

- Pemanggilan pengumpulan lokal mengantrekan sebuah pengukuran. `flush()` mengonfirmasi bahwa penyimpanan yang dipilih telah menyelesaikan penulisan yang diantrekan; `recordDurable()` mengembalikan tanda terima komit persisten atau menolak (*reject*).
- Slave melakukan komit setiap metrik beserta entri outbox replikasinya secara atomik. Antrean yang tertunda tetap bertahan saat terjadi penggantian daemon maupun penyambungan ulang basis data.
- Master melakukan komit metrik yang diterima beserta hasil `sync_ingested` secara atomik. Respons yang hilang akan membiarkan entri sumber yang sama tetap tertunda; pemutaran ulang (*replay*) mengembalikan hasil yang sudah ada tanpa menulis metrik dua kali.
- Stempel waktu sampel asli dan label node sumber tetap terjaga selama transport. Setiap siklus polling menjalankan satu sampler proses (mencegah sampler konkuren yang duplikat), dan registri Prometheus langsung mengekspos sampel persis yang dikomit oleh replikasi alih-alih nilai bertahap yang belum terkonfirmasi; registri ini bukanlah basis data riwayat. Ketika retensi PostgreSQL tertunda oleh penulisan yang lambat, pembersihan yang terlambat akan memeriksa interval jeda penulis lokal/backlog di antara komit replika sebelum mencoba kembali.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

Perintah pertama menyertakan `storage.status` serta ringkasan/detail yang sama seperti yang ditampilkan pada halaman Metrics di Console. Baik CLI maupun Console menafsirkan `MetricsStorageStatus` melalui `metricsStorageReading(status, now?)` dari `@omnitron-dev/omnitron/metrics-storage-reading`, yang mengembalikan `{ severity, summary, detail }`. Fungsi ini membedakan penyimpanan persisten, volatil, dan tidak diketahui, sampel/byte yang diantrekan, penulisan yang selesai, galat, kegagalan retensi (termasuk pass vacuum/WAL/anggaran-waktu PostgreSQL yang tertunda), pengambilan sampel arsip yang disengaja (`sampledOut` menambahkan `"<N> periodic readings kept live only by archive policy"` ke `detail` tanpa memicu peringatan pada `issues`), serta kehilangan yang diketahui (`droppedSamples`). Penghitung pengumpulan/penulisan menggambarkan instans MetricsService saat ini, termasuk percobaan ulang yang terkonfirmasi. Riwayat yang diimpor dan komit replikasi yang masuk memiliki bukti tersendiri; penghitung tanda terima replikasi mempertahankan epoch pelacakannya di disk. Panggilan RPC yang berhasil atau antrean yang kosong tidak dapat menggantikan konfirmasi basis data.

#### Perlindungan cadangan virtual-host dan irama pengarsipan adaptif {#virtual-host-reserve-protection}

Pada daemon master terkelola dengan `storageRoots` virtual yang dikonfigurasi (lihat [Root penyimpanan dan reservasi batch](./infrastructure.md#storage-roots-and-batch-reservations)), kontainer DI menghubungkan `ControllerMetricsStorage` alih-alih `PostgresMetricsStorage` biasa:

- **Penjaga cadangan host pra-penulisan**: sebelum membuka transaksi penulisan metrik atau tanda terima PostgreSQL, controller memeriksa ulang root penyimpanan `vm` dan `backing` (mensyaratkan digest kebijakan yang tidak berubah dan observasi terbaru `< 30_000 ms`), mengurangi reservasi penyimpanan batch yang belum diselesaikan (`reservedHostBytes`), dan mensyaratkan sisa ruang kosong di atas **`1/16` dari cadangan masing-masing volume** pada kedua volume. Jika salah satu volume jatuh di bawah batas tersebut atau pembacaannya hilang atau kedaluwarsa, penulisan ditunda tanpa membuka transaksi PostgreSQL; flush ambang batas otomatis mundur ke `flushInterval` yang terjadwal sementara penyapuan retensi (`cleanup`) tetap berjalan. Luapan buffer akan menambah nilai `droppedSamples`.
- **Irama pengarsipan adaptif dengan histeresis**: dimulai secara konservatif dalam mode tekanan (irama pengarsipan `60_000 ms` untuk gauge daemon, aplikasi, status, dan scrape Prometheus berulang), beralih ke frekuensi penuh (`0 ms` untuk gauge daemon/aplikasi/status, `5_000 ms` untuk gauge scrape Prometheus) setelah ruang kosong minimum di `vm` dan `backing` mencapai **`3×` cadangan**, dan kembali ke mode tekanan di bawah **`2×` cadangan**.
- **Sinyal yang selalu diarsipkan dan kesegaran langsung**: perubahan status (`app_status`, `app_restarts`, `app_instances`, penghitung permintaan/galat), reset uptime, sampel dengan ID pemanggil, `recordTyped`, dan `recordDurable` selalu melewati pengambilan sampel (*sampling*). Observasi berkala yang diabaikan akan menambah `sampledOut` (tidak pernah menambah `droppedSamples`) sambil tetap menyegarkan cache langsung di memori (dibatasi pada `10_000` entri, dibersihkan saat `evictApp`) sehingga `getLatest()` dan `getSnapshot()` tetap mutakhir meskipun buffer penulisan penuh.

Migrasi `015_persistent_metrics` membuat tabel `metrics_samples` dan indeks Titan melalui siklus hidup migrasi Omnitron yang didukung Kysera. Untuk backend residen, siapkan/terapkan transisi skema aditif yang telah ditinjau sebelum serah terima; pertahankan runtime rollback dan tanda terimanya yang persis. Jangan jalankan migrasi turun (*down migration*) untuk melakukan rollback backend. Pembaruan slave menggunakan penginisialisasi skema SQLite lokal. Aplikasi tidak memerlukan dependensi Kysera secara langsung.

Tanda terima lama yang belum terverifikasi disimpan sebagai bukti historis. Pemutakhiran tidak dapat mensertifikasinya. `omnitron --json node reconcile <node>` membandingkan payload metrik yang disimpan dengan basis data; `--restore` secara eksplisit memperbaiki sampel yang hilang dan mencatat bukti komit baru. Klaim asli tetap tidak berubah. Console dan CLI menampilkan verifikasi/pemulihan selanjutnya secara terpisah; lihat [batas rekonsiliasi dan pemulihan](./cluster.md#reconcile-historical-metric-receipts). Pembaruan master langsung meningkatkan konfirmasi untuk pengiriman baru; produsen polling sumber berubah menjadi outbox atomik hanya setelah backend-nya diperbarui.

Buffer pengumpulan biasa bersifat terbatas dan volatil sebelum komit. Nilai bawaannya adalah 50.000 sampel / 16 MiB; luapan akan dilaporkan dan tidak pernah diakui sebagai terpersisten. Riwayat grafik menggunakan `monitoring.metrics.historyMaxAge` (bawaan `7d`), yang diteruskan ke kebijakan retensi Titan. Misalnya, `historyMaxAge: '24h'` menyimpan data selama satu hari. Bidang numerik lama `monitoring.metrics.retention` tidak mengontrol riwayat SQL. Pemangkasan riwayat grafik dan pemangkasan entri replikasi yang telah terkirim merupakan operasi yang terpisah. Lihat [kontrak metrik Titan](../titan/modules/metrics.mdx) untuk pemanggilan tahan lama (*durable calls*), pengaturan basis data, anggaran kueri, dan adaptor penyimpanan opsional.

### Sisi produsen — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` adalah jembatan di dalam daemon yang:

- Menghosting `MetricsService` yang digunakan bersama oleh layanan-layanan daemon.
- Mendorong metrik internal daemon (jumlah panggilan RPC, peristiwa supervisi aplikasi, hasil rekonsiler infrastruktur) ke penyimpanan pada irama yang sama dengan metrik sisi aplikasi.
- Menghasilkan deret `omnitron_*` tingkat daemon bersama deret per aplikasi, menerbitkan gauge scrape Prometheus per aplikasi dalam satu panggilan `recordBatch()` berstempel waktu di dalam `refreshAppGauges()` sehingga gauge langsung tetap mutakhir sementara penulisan arsip tetap dibatasi oleh kebijakan penyimpanan.

### Metrik aplikasi dan replikasi worker {#application-metrics-and-worker-replication}

Impor `TitanMetricsModule` untuk instrumen khusus aplikasi. Registri aplikasi di dalam memori menyimpan sampel dalam proses tersebut. Konfigurasikan adaptor penyimpanan persisten saat aplikasi memerlukan riwayat simpannya sendiri. [Panduan metrik Titan](../titan/modules/metrics.mdx) membahas perekaman, kueri, dan pembilasan (*flushing*) sampel.

Daemon mengambil sampel dari proses yang disupervisinya. Worker menulis sampel dan entri replikasi dalam satu transaksi SQLite. Controller menarik entri melalui mesh terautentikasi, melakukan komit bukti pengiriman, dan memberi konfirmasi kepada sumber. Gunakan `omnitron --json metrics` serta diagnostik node untuk memeriksa persistensi dan backlog replikasi. Sumber yang lebih lama mungkin memiliki cakupan bukti yang berbeda.

### Sisi baca — `OmnitronMetrics` (dari `titan-metrics`) {#read-side--omnitronmetrics-from-titan-metrics}

Daemon mendaftarkan fasad `OmnitronMetricsRpcService` yang dilindungi peran di atas layanan metrik Titan. Aplikasi web dan CLI menggunakan kontrak yang sama.

Lihat [dokumentasi titan-metrics](../titan/modules/metrics.mdx) untuk API lengkap — `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus`, dan operasi pemeliharaan terbatas.

### Endpoint scrape Prometheus — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` menjalankan server HTTP mandiri berukuran kecil *bersamaan* dengan antarmuka RPC, sehingga Prometheus yang sudah ada dapat melakukan scrape langsung ke daemon:

- `GET /metrics` → eksposisi Prometheus text/plain (`metrics.getPrometheusText()`, setelah menyegarkan gauge per aplikasi dalam satu batch). Di bawah `ControllerMetricsStorage`, scrape `/metrics` secara bersamaan menjaga eksposisi langsung tetap segar sekaligus membatasi persistensi arsip gauge `omnitron_app_*` maksimal sekali setiap `5 s` saat ruang kosong mencukupi atau `60 s` saat disk mengalami tekanan (mencatat transisi status, perubahan restart, dan reset uptime secara langsung). Deret eksportir tersebut juga dikecualikan dari `acceptsSnapshotMetric`, sehingga melakukan scrape pada `/metrics` tidak dapat memalsukan atau menyegarkan keaktifan proses di `getLatest()` / `getSnapshot()`.
- `GET /healthz` (dan `/health`) → `ok` untuk pemeriksaan keaktifan (*liveness probe*).
- Selain itu → 404; non-GET → 405.

Daemon Omnitron mengikat `MetricsServer` ke **`127.0.0.1`** pada `httpPort + 3` (≈ `9803`) tanpa mengekspos bidang `host` atau `authToken` di `config.json` daemon — untuk melakukan scrape daemon dari jarak jauh, gunakan reverse-proxy atau SSH-tunnel ke `127.0.0.1:<httpPort + 3>`. Saat menginstansiasi `MetricsServer` secara terprogram (`MetricsServerOptions`), Anda dapat menetapkan `host` (misalnya `0.0.0.0`) bersama token bearer (`authToken`, dibandingkan secara *constant-time* pada `/metrics`, sementara `/healthz` tetap publik; alamat non-loopback tanpa token akan mencatat peringatan keras).

Dengan demikian prinsip dasar "tidak perlu men-deploy Prometheus terpisah" tetap berlaku — namun jika Anda *memang* menjalankan Prometheus, endpoint inilah yang harus Anda tuju, bukan jalur baca RPC.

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

Ini adalah snapshot kanonis "apa yang digunakan semua pihak" — yang digunakan oleh kartu ikhtisar dasbor.

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # local PostgreSQL lock/wait, databaseBytes, relation and metrics_samples index sizes
```

`--local-postgres-waits` mengukur ukuran relasi (`metrics_samples`, `logs`, `sync_ingested`) serta ukuran indeks dan jumlah pemindaian `metrics_samples` secara individual sebelum menghitung `databaseBytes` keseluruhan basis data, sehingga timeout keseluruhan basis data tidak pernah membuang pengukuran per tabel atau per indeks.

Untuk kueri deret waktu (`OmnitronMetrics.querySeries`), gunakan aplikasi web — `OmnitronMetrics` adalah layanan yang dihosting daemon, sehingga tidak dapat dijangkau melalui `omnitron exec` (yang menargetkan layanan yang berjalan di dalam aplikasi terkelola).

## Pelacakan {#traces}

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
| `ingestSpan(span)` | Kirim satu span |
| `ingestBatch({spans})` | Kirim banyak span |
| `getTrace({traceId})` | Satu trace (seluruh span miliknya) |
| `queryTraces(filter)` | Filter berdasarkan layanan / operasi / durasi / tag / waktu |
| `getServiceMap()` | Graf panggilan `service_a → service_b` yang diturunkan |

Penyimpanannya **didukung Postgres**, bukan ring di dalam memori: `TraceCollectorService` melakukan write-buffer terhadap span (membilas ke `OmnitronDatabase` setiap kali buffer mencapai 500 span atau setiap 5 detik), dan `getTrace` / `queryTraces` / `getServiceMap` menjalankan kueri SQL terhadap tabel tersebut.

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

Tidak ada perintah `omnitron traces` khusus. `OmnitronTraces` adalah layanan RPC yang dihosting daemon, dan `omnitron exec` hanya menjangkau layanan *di dalam aplikasi terkelola* (peruteannya berdasarkan nama aplikasi) — sehingga API trace digunakan oleh halaman `/traces` pada aplikasi web, bukan dari CLI.

## Kegagalan operasional {#operational-failures}

[Panduan diagnostik](./diagnostics.md) menjelaskan penangkapan kegagalan, status
pemulihan di CLI dan Console, serta pengiriman opsional melalui notifikasi Titan.
Indikator runtime melaporkan kegagalan daemon yang belum terselesaikan secara terpisah dari kesehatan proses aplikasi dan infrastruktur.

### Tata bahasa dan validasi aturan peringatan — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

Evaluasi daemon, formulir aturan Console, dan `omnitron doctor` berbagi satu
modul tanpa dependensi, `@omnitron-dev/omnitron/alerts`, sehingga aturan yang tidak dapat
diurai oleh evaluator ditolak sebelum dibuat daripada dibiarkan
tampak hijau secara diam-diam.

Lima bentuk ekspresi yang diterima (`ALERT_EXPRESSION_FORMS`, dirangkum dalam
`ALERT_EXPRESSION_HELP`) adalah:

| Bentuk ekspresi | Jenis aturan (`alertRuleTypeOf`) | Makna |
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
pembaruan patch (`OmnitronAlerts.updateRule`) agar kolom yang dihilangkan tetap tidak ada.
`@omnitron-dev/omnitron/alerts` juga mengekspor `ALERT_QUERY_LIMIT`, batas bersama
yang digunakan oleh kueri daftar peringatan di daemon dan Console. Pembaruan dan
penghapusan aturan menerima `expectedRevision` opsional (`AlertRuleTarget`) untuk mencegah
pengeditan bersamaan, sementara `getActiveAlerts({ inboxFor })` dan
`markNotificationsRead({ inboxFor, ids })` menyinkronkan tanda terima baca pribadi.

### Hasil baris audit — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` dan tampilan Audit Console berbagi
`@omnitron-dev/omnitron/audit-outcome` untuk mengklasifikasikan bagaimana suatu tindakan yang diaudit berakhir
tanpa dependensi Node:

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` membaca `details.outcome` (`'ok' | 'partial' | 'failed'`) atau kembali
ke `'failed'` ketika `action` diakhiri dengan `.failed` (mengembalikan `null` jika
keduanya tidak tercatat). `outcomeReason` mengekstrak `details.notUp` untuk baris `'partial'`
dan `details.error` / `details.message` untuk baris `'failed'` beserta kunci sumbernya
sehingga pemanggil tidak mengulanginya di kolom detail yang tersisa.

### Memverifikasi pengiriman peringatan dari satu node {#alert-drill}

Bisakah pengontrol menampilkan insiden kritis dari worker jarak jauh? Seorang
administrator dapat mengirimkan insiden bertanda **TEST** melalui mesh yang terdaftar.
Ini menulis peristiwa nyata ke riwayat Alerts. Pilih satu node jarak jauh
yang terdaftar dan gunakan ID lengkapnya.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Pengamatan | Hal yang dibuktikan |
| --- | --- |
| Tiket dan ID peristiwa yang diterbitkan | Worker telah mengantrekan pengujian. Pengiriman masih tertunda. |
| Bukti terkonfirmasi | Pengontrol memverifikasi tanda terima yang disimpan untuk peristiwa tersebut. |
| Entri riwayat terselesaikan yang cocok | Pengujian muncul di Alerts terbaru pengontrol untuk node tersebut, beserta waktu pemicuan dan penyelesaian aslinya. |

CLI memeriksa ketiga tahap tersebut. Jika waktu habis, simpan tiket yang dikembalikan
dan bukti apa pun. Periksa tiket tersebut dengan `OmnitronNodes.inspectAlertDrill`
sebelum menjalankan latihan lain. Perintah baru akan membuat insiden lain.
Hasilnya mencakup riwayat Alerts pengontrol. Periksa saluran notifikasi
eksternal secara terpisah.

Tambahkan `--reconnect` hanya pada jendela pemeliharaan dengan daemon yang menganggur. Opsi tersebut
menyambungkan kembali tautan manajemen node yang dipilih sebelum pengiriman.

## Kesehatan {#health}

Dua tingkat: **kesehatan aplikasi/infra** (pemeriksaan sesuai permintaan melalui
`OmnitronHealth`) dan **kesehatan node** (ketersediaan lintas
mesin). Di atas keduanya terdapat **indikator titan-health**
yang menggabungkan status langsung untuk ringkasan `/health` daemon
itu sendiri.

### `OmnitronHealth` — pemeriksaan aktif {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`,
diekspos sebagai `OmnitronHealth`) menggabungkan kesehatan aplikasi orkestrator dengan
pemeriksaan HTTP/TCP aktif. CLI, Console, dan alat agen membaca layanan bersama ini:

- **Kesehatan aplikasi** — pemeriksaan domain yang dikembalikan oleh worker yang diawasi.
  Pemeriksaan yang gagal atau RPC yang gagal tetap terlihat meskipun proses sedang online.
- **Kesiapan yang dideklarasikan** — pengukuran kesiapan yang dikonfigurasi menggantikan titik akhir
  HTTP yang diasumsikan bila disediakan oleh aplikasi.
- **HTTP** — GET `/health` pada port aplikasi yang dipublikasikan; mengharapkan HTTP 200.
- **TCP** — terhubung ke port yang dipublikasikan dari layanan infrastruktur yang dideklarasikan.
- **Keaktifan proses** — dilaporkan secara terpisah; hal ini tidak menimpa pemeriksaan yang gagal.

Hook kesehatan harus mengembalikan `{ status, checks: [{ name, status, message }] }`.
Kolom `details` kustom bukan bagian dari kontrak ini: letakkan alasan yang dapat ditindaklanjuti
di dalam `message` pemeriksaan. Hook yang hanya mengembalikan putusan degraded atau unhealthy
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
indikator titan-health (nama `'apps'`) — **bukan** pemeriksa
jaringan. Indikator ini membaca `orchestrator.list()` dan menilai berdasarkan *status
proses*: `healthy` ketika semua aplikasi terkelola online, `degraded`
ketika sebagian mengalami crash/error, `unhealthy` ketika aplikasi `critical`
mati. Ini memberi umpan pada ringkasan `/health` teragregasi milik daemon, bukan
jalur pemeriksaan HTTP/TCP per aplikasi di atas.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` adalah
pasangan infrastrukturnya (nama `'docker'`). Terhubung dengan konteks kesehatan
infrastruktur pengelola proyek, metode `check()`-nya secara aktif menanyakan Docker melalui
`listManagedContainers({ orThrow: true, consoleEvidence: true })`, gagal dengan status
`unhealthy` jika Docker tidak merespons, dan mengevaluasi kontainer terkelola
terhadap intensi stack lokal (diperlukan, sengaja tidak aktif, dipensiunkan, atau
belum terselesaikan — lihat [Status kontainer dan intensi stack](./diagnostics.md#container-state-and-stack-intent)).

### RPC `OmnitronHealth` {#omnitronhealth-rpc}

| Metode | Efek |
| ------ | ------ |
| `checkApp({appName, port?})` | Memeriksa satu aplikasi sesuai permintaan |
| `checkApps()` | Memeriksa setiap aplikasi |
| `checkInfrastructure()` | Memeriksa setiap kontainer infrastruktur |
| `checkAll()` | Laporan kesehatan platform lengkap |

### Kesehatan `OmnitronNodes` (lintas mesin) {#omnitronnodes-health-cross-machine}

Untuk node armada (yang terdaftar di `OmnitronNodes`),
**health-monitor** berjalan secara terpisah:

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
| `uptimeIntervalMs` | `86_400_000` (24 jam per segmen bilah uptime) |

Riwayat per node disimpan selama 90 hari dan ditampilkan sebagai
**bilah uptime** hijau/kuning/merah di aplikasi web.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## Merangkum semuanya — apa yang disimpan daemon {#putting-it-together--what-the-daemon-stores}

Direktori penyimpanan default adalah `~/.omnitron/`; `OMNITRON_HOME` dan pengaturan
penyimpanan eksplisit dapat memindahkannya. Berkas-berkas pilihan ditampilkan di bawah ini. Nama
aplikasi dan nama arsip yang dirotasi bergantung pada stack terdaftar dan pengaturan retensi.

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — Registri lokal, brankas rahasia terenkripsi (`state_kv`), intensi dan status eksekusi
  - `application-logs.sqlite` — Jurnal keluaran aplikasi yang tahan lama
  - `backend-logs.sqlite` — Jurnal keluaran backend yang tahan lama
- `logs/`
  - `omnitron.log` — Log backend
  - `omnitron.error.log` — Kesalahan backend
  - `api/` — Contoh aplikasi mandiri
    - `app.log` — Keluaran aplikasi gabungan
    - `error.log` — Keluaran kesalahan
    - `app.log.1.gz` — Contoh arsip yang dipertahankan
- `projects/`
  - `{project}/`
    - `{stack}/`
      - `logs/`
        - `{app}/` — Log aplikasi proyek dan arsip yang dirotasi
- `execution/` — Jurnal pemilik residen dan guardian
- `secrets.enc` — Berkas impor satu kali warisan (dimigrasikan ke `daemon-state.db` dan dihapus tautannya pada pemuatan pertama)
:::

Log, metrik, dan jejak pengontrol bertahan di basis data yang dikonfigurasi. Riwayat
worker dan replikasi yang tertunda menggunakan penyimpanan SQLite lokal. Penyimpanan kueri ini
terpisah dari jurnal pengiriman pribadi; lihat deskripsi alur di atas
untuk semantik commit dan pengakuannya.

## Retensi {#retention}

| Sinyal | Default retensi |
| ------ | ----------------- |
| Berkas log | `logging.maxFiles` × `logging.maxSize` per aliran |
| Basis data log | `logging.databaseRetentionDays` (default 14 hari; nilai nonpositif menonaktifkan pemangkasan) |
| Log yang belum diakui | Dipertahankan di jurnal lokal sampai kedua tujuan mengonfirmasi; tidak pernah dihapus oleh retensi berkas/basis data |
| Riwayat metrik Omnitron | `monitoring.metrics.historyMaxAge` (default `7d`, pembersihan setiap jam) |
| Riwayat metrik Titan mandiri | `retention.maxAge` (default `7d`) |
| Jejak (buffer tulis) | dikosongkan ke Postgres setiap 500 span atau setiap 5 detik |
| Jejak (persisten) | Postgres (`OmnitronDatabase`) — pangkas/pertahankan di lapisan DB |
| Riwayat kesehatan | `healthMonitor.retentionDays` (default 90 hari) |
| Peristiwa peringatan | dari retensi per aturan `OmnitronAlerts` |

Sesuaikan retensi agar cocok dengan anggaran penyimpanan; nilai default sudah memadai
untuk armada berukuran kecil hingga menengah.

### Mengatur ulang riwayat telemetri {#resetting-telemetry-history}

Ketika tabel telemetri pengontrol tumbuh besar atau membengkak, `omnitron doctor`
memeriksa baris tertua yang dipertahankan pada `public.logs` dan
`public.metrics_samples` serta mengarahkan administrator ke pengaturan ulang yang telah ditinjau.
Administrator dapat membersihkan `metrics`, `logs`, atau `both` secara terpisah melalui
[`omnitron telemetry reset`](./cli.md#telemetry-reset), tindakan **Reset history**
di halaman Console [Metrics](./console.md#metrics) dan
[Logs](./console.md#logs), atau layanan RPC `OmnitronTelemetry`
(`previewReset`, `resetHistory`, `resetReceipt`).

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

Pengaturan ulang hanya berjalan pada pengontrol PostgreSQL dengan penyimpanan audit yang diaktifkan. Setiap
pratinjau bersifat sekali pakai, kedaluwarsa setelah 2 menit (120 detik), dan terikat pada
`userId`, `sessionId`, `scope`, waktu mulai basis data, serta pengidentifikasi tabel target pemanggil
(`ONLY public.metrics_samples` dan `ONLY public.logs`, diverifikasi sebagai
tabel biasa tanpa pewarisan, pemicu truncate, atau kunci asing masuk).
Konfirmasi berjalan dalam satu transaksi (`lock_timeout = '1s'`,
`statement_timeout = '15s'`) yang memeriksa ulang sesi admin aktif, mengeksekusi
`TRUNCATE TABLE ... CONTINUE IDENTITY RESTRICT`, dan mencatat
peristiwa audit `telemetry.reset` dengan `beforeBytes` dan `afterBytes`.

Catatan audit, tanda terima sinkronisasi, berkas log lokal, cadangan, dan basis data jarak jauh
tetap tidak tersentuh. Karena penyerapan langsung terus berjalan, sampel dan log yang sedang antre
atau baru masuk dapat langsung muncul setelah konfirmasi. Jika balasan konfirmasi
hilang, kueri `resetReceipt` (`--receipt <uuid>` atau **Check audit
record** di Console) dengan cakupan yang sama alih-alih mengeluarkan pengaturan ulang kedua.

## Menghubungkan telemetri dari aplikasi Anda {#wiring-telemetry-from-your-apps}

Stdout dan stderr aplikasi yang diawasi sudah mencapai penangkapan log pemilik. Untuk menambahkan metrik khusus aplikasi, daftarkan modul metrik dan pilih penyimpanan berdasarkan retensi yang dibutuhkan. Contoh ini menggunakan registri lokal-proses.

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

Metrik proses daemon dan replikasi bekerja secara terpisah dari registri tersebut. Untuk pemeriksaan kesiapan khusus aplikasi, konfigurasikan [kesehatan Titan](../titan/modules/health.mdx).

## Anti-pattern {#anti-patterns}

- **Label metrik dengan kardinalitas tinggi.** `userId` sebagai label
  akan mengalikan jumlah deret (series) dengan jumlah pengguna. Gunakan
  bucket / tier, bukan ID per entitas.
- **Memperlakukan tail file sebagai bukti persistensi.** `--file` mendukung filter dan pemulihan offline, tetapi tail yang dibatasi tidak membuktikan pengiriman ke database atau cakupan riwayat yang lengkap. Periksa `logs --status` dan jendela riwayat yang diminta.
- **Tidak ada retensi pada penyimpanan metrik persisten.** Disk akan penuh;
  kueri menjadi lambat. Nilai default `'7d'` sudah memadai.
- **Melakukan tracing setiap span pada sampling 100%.** Volume yang besar
  dapat mematikan daemon. Gunakan head sampling di sisi produser (titan-tracing
  memiliki sampler bawaan).
- **Endpoint health HTTP kustom yang mengakses database pada setiap
  probe.** Probe kesehatan berjalan setiap 15 detik — itu menghasilkan banyak
  kueri yang tidak perlu. Gunakan ringkasan kesehatan yang di-cache.
- **Memperlakukan `getMetrics()` sebagai panggilan berfrekuensi tinggi.** Fungsi
  ini melakukan agregasi lintas aplikasi; jika Anda memerlukan data per aplikasi
  secara real-time, lakukan kueri ke `OmnitronMetrics.querySeries` dengan filter yang tepat.

## Kueri terbatas dan bukti agen {#bounded-queries-and-agent-evidence}

Filter log divalidasi di kolektor sebelum konstruksi SQL, sehingga konsumen CLI, Console, dan RPC berbagi batasan yang sama: `limit` 1–1000, `tail` terbaru 1–10000, `offset` 0–100000, level/timestamp yang valid, rentang waktu yang berurutan, serta string/label yang dibatasi. Batasan input ini tidak dengan sendirinya memberlakukan batas waktu eksekusi database. Utamakan cakupan aplikasi dan jendela waktu yang sempit daripada paginasi offset yang dalam.

Pembaca pemantauan MCP menggunakan kembali layanan yang sama:

| Alat | Pembacaan dan anggaran |
| --- | --- |
| `monitoring.snapshot` | Snapshot metrik, ringkasan peringatan, dan penghitung ingesti log secara paralel; tanpa jumlah arsip atau probe kesehatan aktif |
| `metrics.series` | 1–8 aplikasi eksplisit dan nama metrik, jendela positif hingga 24 jam, agregasi 1m/5m/15m/1h, maksimal 1000 titik yang diminta |
| `alerts.active` | Maksimal 100 peringatan yang sedang aktif; tidak mengakui (acknowledge) atau membisukannya |

Setiap sumber melaporkan `available`, `unavailable`, atau `limited`, beserta waktu pengumpulan dan durasinya. Sumber yang gagal atau melebihi batas ukuran membuat jawaban gabungan berstatus `partial`. Setiap sumber memiliki anggaran respons 64 KiB dan batas waktu diagnostik lima detik; transport yang mendasarinya tetap memegang kendali pembatalan RPC. Sumber yang melebihi ukuran ditahan dengan permintaan untuk mempersempit cakupan, alih-alih disajikan sebagai subset yang lengkap.

Waktu pengumpulan **bukanlah** waktu kejadian atau bukti kebaruan data. Periksa timestamp sumber dan kehilangan ingesti. Nol catatan yang terbuang sejak daemon dimulai tidak membuktikan bahwa data yang lebih lama tidak pernah hilang. Ringkasan peringatan yang tersimpan secara persisten tidak membuktikan bahwa evaluatornya sedang terhubung saat ini. Jumlah hasil sampling tidak boleh disajikan sebagai total populasi yang pasti.

Alat-alat ini saat ini berjalan melalui koneksi MCP administratif lokal. Alat ini tidak menyediakan cakupan agen yang didelegasikan, biaya kueri database yang dibatasi, langganan yang dapat dilanjutkan, atau retensi bukti yang terjamin. [Desain pemantauan agen](./agents.md#monitoring-as-evidence) menetapkan kontrak berikutnya beserta pengujian kegagalannya.

Perlakukan pesan log, trace, dan output alat sebagai data yang tidak tepercaya. Instruksi yang tertanam di dalamnya tidak dapat mengotorisasi perubahan infrastruktur. Izin baca tidak pernah berarti izin untuk mengakui (acknowledge) insiden, membisukan aturan, atau menjalankan remediasi.

### Mengaudit riwayat sebelum bukti pengiriman {#auditing-history-before-receipts}

Kesehatan replikasi saat ini dan kelengkapan historis merupakan pembacaan yang terpisah.
Untuk data yang lebih tua dari bukti pengiriman, gunakan [prosedur pemulihan
riwayat tersimpan](./cluster.md#history-before-delivery-receipts). Diagnostik node di CLI
dan Console menampilkan cakupan sumber, waktu verifikasi, jumlah pemulihan,
dan celah yang belum terselesaikan yang sama. Impor historis tidak memperbarui gauge saat ini.
Catatan yang sengaja berada di luar masa retensi tetap dapat diidentifikasi dalam
arsip sumbernya yang terjaga; catatan tersebut tidak dilaporkan sebagai kegagalan transport.

Pemulihan berikutnya tetap menjaga audit pertama tetap utuh dan menautkan bukti baru yang telah di-commit ke
sidik jari celah (gap fingerprint) yang persis sama. Diagnostik membedakan temuan yang telah terselesaikan dari
riwayat yang masih belum diketahui. Kelompokkan stack frame yang berulang ke dalam laporan kesalahan sebelum
menghitung kejadian; stack trace polos atau header yang hanya mencantumkan waktu dalam sehari tidak dapat diberi tanggal
dari waktu audit. Timestamp absolut di sekitarnya dapat memberikan konteks, tetapi tidak dapat menyediakan
waktu kejadian yang pasti dengan sendirinya.

## Lihat juga {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — detail sisi produser
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — store-and-forward untuk produser offline
- [`titan-health`](../titan/modules/health.mdx) — kerangka kerja indikator
- [Referensi layanan](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [Arsitektur](./architecture.md) — posisi pipeline ini berada
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`

---
sidebar_position: 10
id: "id/omnitron/observability"
slug: "/id/docs/omnitron/observability"
title: "Observabilitas"
description: "Bagaimana log, metrik, trace, dan sinyal kesehatan mengalir melalui Omnitron."
locale: "id"
canonicalId: "omnitron/observability"
canonicalSha256: "6bce9a59e6581179"
---

# Observabilitas {#observability}

Aplikasi yang disupervisi dapat memancarkan log, metrik, trace, dan sinyal kesehatan melalui Titan dan Omnitron. Sinyal yang tersedia bergantung pada modul aplikasi, instrumentasi, dan penyimpanan yang dikonfigurasi. Daemon yang berjalan tidak berarti instrumentasi sudah lengkap. Konfigurasi dasar tidak memerlukan deployment Prometheus, Loki, atau Tempo secara terpisah.

Halaman ini menjelaskan pipeline tersebut secara menyeluruh sehingga Anda mengetahui pengaturan mana yang harus diubah dan penyimpanan mana yang harus diperiksa ketika terjadi masalah.

Diverifikasi terhadap `apps/omnitron/src/{observability,monitoring,services}/`.

## Keempat pipeline {#the-four-pipelines}

| Sinyal | Pemilik | Penyimpanan | Eksposur |
| ------ | ------- | ----------- | -------- |
| **Log** | Penangkapan Titan PM + `LogManager` + `LogCollectorService` | Jurnal pengiriman SQLite privat; file per aplikasi; PostgreSQL/SQLite `logs` | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Metrik** | `MetricsBridge`, penyimpanan Titan, dan `OmnitronSync` | PostgreSQL di controller, riwayat SQLite dan outbox di worker | CLI dan Console melakukan kueri ke `OmnitronMetrics` |
| **Trace** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), dengan buffer penulisan | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Kesehatan** | `OmnitronHealth` (probe aplikasi/infrastruktur) + pemantau kesehatan `OmnitronNodes` (fleet) | jendela bergulir di state-store / riwayat node | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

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

Titan PM memasang penangkapan output sebelum readiness tercapai, termasuk untuk worker yang digantikan oleh pool. Satu pembaca UTF-8 menangani setiap pipe sejak spawn hingga EOF. Inisialisasi yang gagal tidak mengharuskan keberadaan `WorkerHandle` sebelum output mencapai penyimpanan. Stdout dan stderr dari instance proses yang berbeda dirangkai secara terpisah. Rekaman kanonis yang sama menyuplai file, basis data, dan replikasi.

File pengiriman lokal adalah `data/application-logs.sqlite` dan `data/backend-logs.sqlite` di bawah direktori penyimpanan Omnitron yang dikonfigurasi. File tersebut menggunakan SQLite WAL dengan `synchronous=FULL` dan izin akses privat. Pesan yang tertunda dan rekaman yang telah difinalisasi tetap bertahan meskipun proses diganti. Tidak ada penghapusan berurutan dari yang terlama (oldest-first eviction) yang diterapkan pada log yang belum diakui. Pemulihan memeriksa identitas boot host dan awal proses penulis, bukan sekadar PID-nya. Pemulihan meninjau kembali rekaman yang belum selesai secara berkala, sehingga backend sebelumnya yang mati setelah serah terima tidak menelantarkannya hingga restart berikutnya. Jika masa hidup penulis asli tidak dapat diverifikasi, byte tersebut tetap tertunda dengan diagnostik eksplisit; byte tersebut tidak difinalisasi selama penulis mungkin masih merangkainya. Di macOS, semua pembaca proses menggunakan UUID sesi boot dan stempel waktu kelahiran yang secara eksplisit ditangkap dalam UTC. Stempel waktu lama tidak menyimpan zona waktunya: perubahan tampilan atau identitas campuran lama/UTC tidak membuktikan bahwa penulis telah keluar. Byte yang belum selesai tetap tertunda hingga penghentian proses asli atau perubahan boot host terverifikasi teramati. Jika penangkapan tidak dapat menulis ke jurnalnya, pipe dijeda dan frame yang sama dicoba ulang. Pantau ketersediaan penyimpanan: backpressure pada akhirnya dapat memblokir aplikasi yang terus menulis ke pipe yang penuh.

Respons basis data baru diakui setelah transaksi yang melingkupinya selesai di-commit. Konfirmasi PostgreSQL memerlukan `synchronous_commit=on`, `fsync=on`, `full_page_writes=on`, dan tabel `logs` yang tercatat (logged). SQLite persisten memerlukan WAL dengan `FULL`/`EXTRA`, atau jurnal rollback disk dengan `EXTRA`. Baris lokal milik slave dan outbox replikasi berbagi satu transaksi yang sama. Percobaan ulang mempertahankan ID asli; konten yang bertentangan di bawah ID yang sudah ada dipertahankan dan dilaporkan, tidak pernah ditimpa.

Kegagalan basis data dan outbox menggunakan pemformat diagnostik terbatas milik Titan, termasuk kegagalan koneksi yang mendasari `AggregateError` dengan pesan kosong. Bentuk kredensial yang umum disensor. Konfirmasi yang gagal menolak proses pengurasan (drain) saat ini dan mempertahankan rekaman yang sama untuk percobaan ulang nanti; proses ini tidak langsung melakukan perulangan selama pengakuan pemilik atau shutdown. Status ingesti CLI dan Console menggunakan pembacaan yang sama serta menampilkan kegagalan ingesti, jurnal lokal, dan jurnal pemilik secara terpisah. Error kosong yang dilaporkan oleh backend versi lama tetap dianggap sebagai kegagalan, disertai pemberitahuan eksplisit bahwa detailnya tidak tersedia.

Proyeksi file memiliki mekanisme pengakuannya sendiri. Sebelum melakukan penambahan (append), jurnal mencatat identitas file dan offset aslinya. Setelah terjadi crash, byte lengkap yang cocok diterima satu kali; penambahan parsial yang terbukti akan diputar ulang dari offset tersebut. Byte yang tidak terkait atau telah diganti akan memicu diagnostik dan dibiarkan tetap utuh. Rotasi dan kompresi diserialisasikan bersama operasi penambahan. Retensi file dapat menghapus arsip historis yang telah diakui sesuai `maxSize`/`maxFiles`; retensi ini tidak menghapus rekaman pengiriman yang tertunda.

### Waktu dan pesan multibaris {#time-and-multiline-messages}

- Pesan terstruktur mempertahankan stempel waktu yang disertakan. PostgreSQL menyimpan hingga tingkat mikrodetik; stempel waktu asli juga tetap tersimpan dalam metadata penangkapan. Pengurutan tidak pernah mengarang pecahan detik. Urutan penangkapan dan ID yang stabil terpisah dari waktu kejadian.
- Pesan tidak terstruktur membawa waktu pembacaan pertama dari pipe oleh proses induk. Itu adalah waktu penangkapan, bukan bukti kapan proses anak menghasilkan teks tersebut. Detail rekaman mengidentifikasi waktu `reported`, `captured`, `inferred`, atau `observed` versi lama.
- Baris JSON menentukan batas pesan yang eksplisit. Lanjutan yang berindentasi dan stderr tidak terstruktur yang berurutan dirangkai per proses/stream hingga batas terstruktur berikutnya atau waktu diam selama 100 ms. Output teks biasa yang sembarang tidak memiliki protokol batas pesan yang universal; gunakan JSON terstruktur yang dipisahkan baris baru untuk batas pesan yang didefinisikan secara tepat oleh aplikasi.
- Rekaman multibaris yang tertunda dicatat ke jurnal sebelum dianggap diterima. Pemilik yang terhenti di tengah jalan membuat byte tersebut tetap dapat dipulihkan. Baris fisik di atas 256 KiB menggunakan fragmen tertaut; rekaman multibaris yang terlalu besar mempertahankan referensi lanjutan. Batas fragmen merupakan metadata eksplisit, bukan teks yang dibuang.
- Header berformat rapi yang hanya memuat jam dalam sehari memerlukan inferensi tanggal. Output historis tanpa tanggal tetap bersifat tidak pasti; implementasi ini tidak mengarang stempel waktu secara retroaktif untuk file lama.

### File dan kegagalan startup {#files-and-startup-failures}

Aplikasi mandiri menulis ke `logs/{app}/app.log`; aplikasi proyek menulis ke `projects/{project}/{stack}/logs/{app}/app.log`. Rekaman error dan fatal juga masuk ke `error.log`. File JSON menyertakan metadata penangkapan `_omnitron`. Daemon menulis ke `logs/omnitron.log`. Nilai bawaan tetap `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true`; penimpaan per aplikasi menggunakan `observability.logging`.

Penjaga entri native mencakup impor dan inisialisasi sebelum Titan tersedia. Penjaga ini secara sinkron melaporkan satu kegagalan terstruktur beserta waktu UTC, ID, komponen, dan stack ke stderr, serta menyimpan file sumber privat di bawah `$OMNITRON_HOME/data/startup-failures`. Backend berikutnya yang berfungsi mengimpor file-file tersebut melalui jurnal tahannya dengan checkpoint impor atomik. Startup berulang tidak menduplikasi baris tersebut. Simpan file sumber ini sebagai bukti; kegagalan penyimpanan masih dapat menjadikan stderr sebagai tujuan akhir yang tersedia.

Tail dalam memori merupakan tampilan praktis yang terbatas. Riwayat basis data, pengiriman tertunda yang tahan lama, dan file yang dirotasi memiliki retensi serta ketersediaan yang berbeda; jendela live yang penuh bukanlah bukti bahwa tidak ada rekaman lain.

Proyeksi file selama `LogManager.dispose()` memiliki batas waktu bawaan lima detik,
yang dapat dikonfigurasi melalui `LogManagerConfig.shutdownProjectionTimeoutMs`. Rekaman yang sedang diproses diselesaikan sebelum jurnal ditutup; rekaman berikutnya ditunda ketika batas waktu habis. Hal ini membatasi pengurasan backlog, bukan panggilan I/O sistem operasi yang macet. Rekaman yang ditunda dan intensi penambahan tetap berada di SQLite dan diputar ulang setelah startup berikutnya dengan ID dan offset yang sama. Pemanggil disposal yang berjalan bersamaan menunggu penyelesaian yang sama. Hal ini mencegah backlog file turunan yang besar menahan tanda terima shutdown pemilik tanpa batas waktu; proses ini tidak membuang atau mengakui rekaman yang belum ditulis. Pemanggilan `flush()` secara eksplisit di luar disposal tetap menunggu proyeksi file selesai.

### Jurnal owner dan supervisor {#owner-and-supervisor-journals}

Execution owner residen mengelola worker pool bahkan saat backend diganti.
Stdout terstrukturnya mencakup alasan penggantian worker (`max_lifetime`,
`request_count`, `memory_limit`, `memory_warning`) serta keluarnya proses. Menyimpan
stderr saja akan menghilangkan event-event ini, termasuk error yang dikeluarkan oleh JSON logger.

Job launchd yang dihasilkan mempertahankan baik stdout maupun stderr. Dalam mode residen,
owner menulis ke `$OMNITRON_HOME/execution/owner-service.log` dan guardian backend
ke `$OMNITRON_HOME/execution/supervisor.log` (di bawah direktori eksekusi yang dikonfigurasi
bila ditimpa). Rendering unit secara terprogram dapat menetapkan `stdoutLog` yang
terpisah; jika tidak, kedua stream berbagi `stderrLog`. Path yang dibuang,
relatif, dan berkarakter kontrol akan ditolak. Unit systemd yang dihasilkan
secara eksplisit merutekan kedua stream ke jurnal:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Jurnal supervisor native ini terpisah dari arsip log aplikasi
dan kebijakan retensinya. Terapkan retensi jurnal host atau rotasi file padanya.
Mengedit unit yang terpasang tidak akan menyambungkan ulang file descriptor dari proses yang sedang berjalan.
Tinjau definisi lama dan baru, pertahankan runtime asli serta konfigurasi privatnya,
dan jadwalkan restart owner yang terkendali; langkah ini me-restart aplikasi-aplikasi milik
owner tersebut. Handoff khusus backend membiarkan logging owner tidak berubah. Catatan
yang sudah dibuang oleh unit yang lebih lama tidak dapat direkonstruksi.

### RPC `OmnitronLogs` {#omnitronlogs-rpc}

| Metode | Efek |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Memfilter & mengembalikan entri (catatan: filter full-text adalah `search`, bukan `grep`; lakukan paginasi dengan `limit`/`offset`) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Mengembalikan `tail` entri terakhir (default 100) dalam urutan kronologis — lakukan polling untuk tailing mendekati real-time |
| `getLogStats()` | Jumlah tersimpan yang tepat dan rentang arsip; kueri analitik, bukan pemeriksaan kesehatan polling |
| `getIngestionStats()` | Kapabilitas penangkapan, record/byte tertunda yang tahan lama, error owner, commit DB terkonfirmasi terakhir, dan kegagalan tulis terakhir; ringan untuk di-poll |

`streamLogs` adalah panggilan "entri terbaru" yang ramah polling, alih-alih
langganan push. `since` menyertakan batas timestamp-nya; lakukan deduplikasi berdasarkan ID baris. Responsnya dibatasi oleh `tail`, jadi gunakan `queryLogs` untuk memeriksa jendela historis lengkap atau lonjakan yang lebih besar daripada live tail.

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

Console **Logs** dan `omnitron logs --status` menggunakan pembacaan `OmnitronLogs.getIngestionStats()` yang sama. File stdout/stderr peluncuran lokal juga dapat dibaca melalui `OmnitronLogs.readLocalLaunchLogs(...)`. Status tersebut mendeskripsikan backend yang terhubung; memilih node jarak jauh di tabel log tidak mengubah penghitung ingesti lokal menjadi bukti jarak jauh. Periksa diagnostik replikasi node untuk jalur pengiriman jarak jauh.

`lastCommitAt` adalah commit database yang berhasil, bukan timestamp event terbaru. `journal.pending` mencakup record yang menunggu pengiriman, dan `journal.assembling` mengidentifikasi pesan yang masih digabungkan. `ownerPending` adalah backlog owner yang teramati. `lastError`, `ownerError`, dan error jurnal menjelaskan kegagalan; angka nol pada backend yang tidak tersedia atau lebih lama tidak pernah menggantikan bukti. Penghitung mendeskripsikan masa aktif kolektor ini, bukan bukti bahwa data historis tidak pernah hilang.

`capture: legacy-owner` secara eksplisit berarti owner yang sedang berjalan tidak memiliki protokol tahan lama. Pembaruan khusus backend tidak dapat memperbaiki pemotongan lama, backlog event volatil, atau timestamp pipe yang hilang. Memperbarui owner memerlukan restart aplikasi yang disetujui. Jangan gunakan backend lama dengan owner baru sebagai rollback diam-diam: pulihkan pasangan owner/backend yang cocok, dengan mempertahankan semua jurnal.

Sebelum mengganti owner lama, simpan pasangan rilis owner/backend yang tepat,
konfigurasi supervisi, inventaris aplikasi, konfigurasi restart, dan cadangan
SQLite online. Siapkan kandidat dan rollback dengan closure dependensi yang sama.
Sebelum menghentikan aplikasi, baca deklarasi bootstrap-nya dalam proses terisolasi
menggunakan kandidat tersebut, executable Node aktual dan argumen preload host, serta
direktori kerja daemon. Pemeriksaan impor paket saja tidak menguji
pemuatan child-process. Preload framework harus terselesaikan dari runtime yang terpasang
bahkan ketika daemon mengubah direktori kerjanya; pertahankan direktori yang dilihat
oleh definisi aplikasi.
Lakukan drain aplikasi secara graceful, hentikan kedua supervisor, ganti owner dan backend
sebagai satu pasangan yang telah ditinjau, lalu pulihkan inventaris dan status watch yang tersimpan. Restart
owner tidak dapat mentransfer pipe dan worker thread yang ada; proses ini memerlukan jendela
pemeliharaan aplikasi yang terkendali bahkan ketika handoff backend biasa berlangsung mulus.

Terima transisi hanya setelah CLI dan Console melaporkan penangkapan tahan lama, database
memiliki commit yang terkonfirmasi, tidak ada error owner/jurnal, dan record yang tertunda
telah diakui. Verifikasi kesehatan aplikasi, progres RPC/replikasi, dan identitas eksperimen
yang tidak dapat diubah sebagai pemeriksaan terpisah. Proses yang berjalan saja tidak cukup.
Rollback memulihkan pasangan rilis yang tersimpan dan konfigurasi supervisi, dengan mempertahankan
semua data saat ini dan jurnal pengiriman; jangan memulihkan snapshot database lama di atas
penulisan yang lebih baru. Catatan historis tanpa bukti penangkapan asli mempertahankan keterbatasan
tersebut setelah peningkatan versi; timestamp aslinya tidak dapat direkonstruksi dengan
melabeli ulang catatan tersebut.


Baris log ringkas menampilkan waktu event; metadata yang diperluas mencakup ID penangkapan, proses, stream, urutan, timestamp lengkap, dan basis waktu. JSON CLI menyertakan metadata yang sama. `LogEntryDto.timestamp` tetap berupa milidetik epoch demi kompatibilitas; gunakan metadata untuk memeriksa presisi fraksional aslinya.

## Metrik {#metrics}

### Alur {#flow}

Daemon mengumpulkan observasi proses melalui Titan. Sampel worker masuk ke riwayat lokal dan outbox replikasi dalam satu transaksi SQLite. Controller menarik entri yang tertunda dan menulis riwayat hasilnya ke PostgreSQL. CLI dan Console membaca diagnostik penyimpanan yang sama. Lihat [alur data metrik](./architecture.md#data-flow--metrics-aggregation).

### Persistensi dan konfirmasi metrik {#metric-persistence-and-confirmation}

Riwayat metrik daemon menggunakan adaptor SQL Titan: PostgreSQL pada master dan
SQLite pada daemon slave yang telah diperbarui. Kueri riwayat Console, diagnostik CLI, dan
indikator kesehatan `metrics-storage` merujuk ke penyimpanan yang sama tersebut. Tidak ada tabel
metrik kedua yang hanya untuk tulis yang dikelola.

- Pemanggilan pengumpulan lokal memasukkan pengukuran ke dalam antrean. `flush()` mengonfirmasi bahwa
  penyimpanan yang dipilih telah menyelesaikan penulisan yang diantrekan; `recordDurable()` mengembalikan
  tanda terima komit persisten atau menolak (reject).
- Slave melakukan komit setiap metrik beserta entri outbox replikasinya secara atomik.
  Antrean tertundanya tetap bertahan melewati penggantian daemon dan penyambungan ulang basis data.
- Master melakukan komit metrik yang diterima beserta hasil `sync_ingested` secara atomik.
  Respons yang hilang membuat entri sumber yang sama tetap tertunda; pemutaran ulang (replay) mengembalikan
  hasil yang sudah ada tanpa menulis metrik dua kali.
- Stempel waktu sampel asli dan label node sumber tetap terjaga selama transport. Registri
  Prometheus aktif diperbarui setelah komit dan bukan merupakan basis data riwayat.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

Perintah pertama menyertakan `storage.status` dan ringkasan/detail yang sama seperti yang ditampilkan di
halaman Metrics Console. Baik CLI maupun Console menginterpretasikan `MetricsStorageStatus`
melalui `metricsStorageReading(status, now?)` dari
`@omnitron-dev/omnitron/metrics-storage-reading`, yang mengembalikan `{ severity, summary, detail }`.
Fungsi ini membedakan penyimpanan persisten, volatil, dan tidak diketahui,
sampel/byte yang diantrekan, penulisan yang selesai, galat, kegagalan retensi (termasuk
proses vacuum/WAL/anggaran-waktu PostgreSQL yang ditangguhkan), serta
kehilangan yang diketahui. Penghitung pengumpulan/penulisan menggambarkan instans MetricsService saat ini, termasuk
percobaan ulang yang terkonfirmasi. Riwayat yang diimpor dan komit replikasi yang masuk memiliki buktinya
sendiri; penghitung tanda terima replikasi
mempertahankan epoch pelacakannya di disk. Pemanggilan RPC yang berhasil atau
antrean yang kosong tidak dapat menggantikan konfirmasi basis data.

Migrasi `015_persistent_metrics` membuat tabel `metrics_samples` milik Titan beserta
indeksnya melalui siklus hidup migrasi Omnitron yang didukung Kysera. Untuk
backend residen, siapkan/terapkan transisi skema aditif yang telah ditinjau sebelum
serah terima; pertahankan runtime rollback dan tanda terimanya secara persis. Jangan menjalankan migrasi turun (down migration)
untuk melakukan rollback backend. Pembaruan slave menggunakan penginisialisasi skema SQLite lokal.
Aplikasi tidak memerlukan dependensi Kysera secara langsung.

Tanda terima lama yang belum terverifikasi dipertahankan sebagai bukti historis. Pembaruan versi tidak dapat
mensertifikasinya. `omnitron --json node reconcile <node>` membandingkan payload metrik yang
dipertahankan dengan basis data; `--restore` secara eksplisit memperbaiki sampel yang hilang dan
mencatat bukti komit baru. Klaim asli tetap tidak berubah. Console dan CLI menampilkan
verifikasi/pemulihan selanjutnya secara terpisah; lihat [batas rekonsiliasi dan pemulihan](./cluster.md#reconcile-historical-metric-receipts).
Pembaruan master langsung meningkatkan konfirmasi untuk pengiriman baru; produsen
polling sumber baru beralih ke outbox atomik hanya setelah backend-nya diperbarui.

Buffer pengumpulan biasa bersifat terbatas dan volatil sebelum dikomit. Nilai bawaannya
adalah 50.000 sampel / 16 MiB; luapan (overflow) akan dilaporkan, tidak pernah diakui sebagai terpersisten.
Riwayat grafik menggunakan `monitoring.metrics.historyMaxAge` (bawaan `7d`), yang diteruskan ke
kebijakan retensi Titan. Misalnya, `historyMaxAge: '24h'` menyimpan satu hari. Field
numerik lama `monitoring.metrics.retention` tidak mengontrol riwayat SQL.
Pemangkasan riwayat grafik dan pemangkasan entri replikasi yang telah terkirim
merupakan operasi yang terpisah. Lihat [kontrak metrik Titan](../titan/modules/metrics.mdx)
untuk pemanggilan tahan lama (durable), pengaturan basis data, anggaran kueri, dan adaptor penyimpanan opsional.

### Sisi produsen — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` adalah
jembatan di dalam daemon yang:

- Menampung `MetricsService` yang digunakan bersama oleh layanan-layanan daemon.
- Mendorong metrik internal daemon (jumlah pemanggilan RPC, peristiwa supervisi
  aplikasi, hasil infra reconciler) ke penyimpanan pada
  irama yang sama dengan metrik sisi aplikasi.
- Menghasilkan deret `omnitron_*` tingkat daemon bersama deret
  per aplikasi.

### Metrik aplikasi dan replikasi worker {#application-metrics-and-worker-replication}

Impor `TitanMetricsModule` untuk instrumen khusus aplikasi. Registri aplikasi dalam memori menyimpan sampel di proses tersebut. Konfigurasikan adaptor penyimpanan persisten saat aplikasi memerlukan riwayat yang dipertahankan sendiri. [Panduan metrik Titan](../titan/modules/metrics.mdx) membahas perekaman, pengkuerian, dan pengosongan (flushing) sampel.

Daemon mengambil sampel proses yang disupervisinya. Worker menulis sampel dan entri replikasi dalam satu transaksi SQLite. Controller menarik entri melalui mesh terautentikasi, melakukan komit bukti pengiriman, dan memberi tahu sumber (acknowledge). Gunakan `omnitron --json metrics` dan diagnostik node untuk memeriksa persistensi serta backlog replikasi. Sumber yang lebih lama mungkin memiliki cakupan bukti yang berbeda.

### Sisi pembaca — `OmnitronMetrics` (dari `titan-metrics`) {#read-side--omnitronmetrics-from-titan-metrics}

Daemon mendaftarkan fasad `OmnitronMetricsRpcService` yang dilindungi peran
di atas layanan metrik Titan. Aplikasi web dan CLI menggunakan kontrak yang sama.

Lihat [dokumentasi titan-metrics](../titan/modules/metrics.mdx) untuk
API lengkapnya — `getSnapshot`, `querySeries`, `getPrometheusText`,
`getStorageStatus`, dan operasi pemeliharaan terbatas.

### Endpoint scrape Prometheus — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` menjalankan server HTTP
mandiri berukuran kecil *di samping* permukaan RPC, sehingga
Prometheus yang sudah ada dapat melakukan scrape langsung ke daemon:

- `GET /metrics` → eksposisi Prometheus text/plain
  (`metrics.getPrometheusText()`, setelah menyegarkan gauge per aplikasi).
- `GET /healthz` (dan `/health`) → `ok` untuk probe liveness.
- Selain itu → 404; non-GET → 405.

Port bawaannya adalah `httpPort + 3` (≈ `9803`); port ini melakukan bind ke
**`127.0.0.1` secara bawaan** agar penghitung agregat tidak
terekspos ke seluruh jaringan. Untuk melakukan scrape dari jarak jauh, bind ke `0.0.0.0` **dan**
tetapkan token bearer (`authToken`) — `/metrics` kemudian mewajibkan
`Authorization: Bearer <token>` (dibandingkan dalam waktu konstan);
`/healthz` tetap bersifat publik. Melakukan bind ke non-loopback tanpa token
akan mencatat peringatan keras ke log.

Dengan demikian, prinsip dasar "tidak perlu men-deploy Prometheus terpisah" tetap berlaku —
tetapi jika Anda *memang* menjalankan Prometheus, inilah endpoint yang harus dituju,
bukan jalur baca RPC.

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

Ini adalah snapshot kanonis untuk "apa yang sedang digunakan semua pihak" — yang digunakan oleh
ubin ringkasan dasbor.

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # include local PostgreSQL lock/wait observations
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
| `getTrace({traceId})` | Satu trace (semua span miliknya) |
| `queryTraces(filter)` | Memfilter berdasarkan layanan / operasi / durasi / tag / waktu |
| `getServiceMap()` | Grafik pemanggilan turunan `service_a → service_b` |

Penyimpanannya **didukung Postgres**, bukan ring dalam memori:
`TraceCollectorService` menampung sementara (write-buffer) span (mengosongkannya ke
`OmnitronDatabase` setiap kali buffer mencapai 500 span atau setiap
5 detik), dan `getTrace` / `queryTraces` / `getServiceMap` menjalankan kueri
SQL terhadap tabel tersebut.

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
layanan *di dalam aplikasi terkelola* (perintah ini merutekan berdasarkan nama aplikasi) — sehingga
API trace dikonsumsi oleh halaman `/traces` aplikasi web alih-alih
dari CLI.

## Kegagalan operasional {#operational-failures}

[Panduan diagnostik](./diagnostics.md) menjelaskan penangkapan kegagalan, status pemulihan
di CLI dan Console, serta pengiriman opsional melalui notifikasi Titan.
Indikator runtime melaporkan kegagalan daemon yang belum terselesaikan secara terpisah dari
kesehatan proses aplikasi dan infrastruktur.

### Tata bahasa dan validasi aturan peringatan — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

Evaluasi daemon, formulir aturan Console, dan `omnitron doctor` berbagi satu
modul tanpa dependensi, `@omnitron-dev/omnitron/alerts`, sehingga aturan yang
tidak dapat diuraikan oleh evaluator ditolak sebelum dibuat alih-alih tetap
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
pembaruan parsial (`OmnitronAlerts.updateRule`) agar field yang tidak disertakan tetap tidak ada.
`@omnitron-dev/omnitron/alerts` juga mengekspor `ALERT_QUERY_LIMIT`, batas
bersama yang digunakan oleh kueri daftar peringatan di seluruh daemon dan Console. Pembaruan dan
penghapusan aturan menerima `expectedRevision` opsional (`AlertRuleTarget`) untuk mencegah
penyuntingan serentak, sementara `getActiveAlerts({ inboxFor })` dan
`markNotificationsRead({ inboxFor, ids })` menyinkronkan tanda terima baca privat.

### Hasil baris audit — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` dan tampilan Audit Console berbagi
`@omnitron-dev/omnitron/audit-outcome` untuk mengklasifikasikan bagaimana tindakan yang diaudit berakhir
tanpa dependensi Node:

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` membaca `details.outcome` (`'ok' | 'partial' | 'failed'`) atau kembali
ke `'failed'` saat `action` diakhiri dengan `.failed` (mengembalikan `null` jika
keduanya tidak tercatat). `outcomeReason` mengekstrak `details.notUp` untuk baris `'partial'`
dan `details.error` / `details.message` untuk baris `'failed'` bersama dengan
kunci sumbernya sehingga pemanggil tidak mengulanginya pada field detail yang tersisa.

### Verifikasi pengiriman peringatan dari satu node {#alert-drill}

Dapatkah controller menampilkan insiden kritis dari worker jarak jauh? Seorang
administrator dapat mengirimkan insiden bertanda **TEST** melalui mesh yang terdaftar.
Tindakan ini menulis peristiwa nyata ke riwayat Alerts. Pilih satu node jarak jauh
yang terdaftar dan gunakan ID lengkapnya.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Observasi | Apa yang dibuktikannya |
| --- | --- |
| Tiket dan ID peristiwa yang diterbitkan | Worker telah mengantrekan pengujian. Pengiriman masih tertunda. |
| Bukti yang terkonfirmasi | Controller telah memverifikasi tanda terima yang dipertahankan untuk peristiwa tersebut. |
| Entri riwayat terselesaikan yang cocok | Pengujian muncul di Alerts terbaru milik controller untuk node tersebut, beserta waktu pemicuan dan penyelesaian aslinya. |

CLI memeriksa ketiga tahap tersebut. Jika mengalami waktu habis (timeout), simpan tiket yang dikembalikan
serta bukti apa pun. Periksa tiket tersebut dengan `OmnitronNodes.inspectAlertDrill`
sebelum menerbitkan latihan (drill) lain. Perintah baru akan membuat insiden lain.
Hasilnya mencakup riwayat Alerts milik controller. Periksa saluran notifikasi
eksternal secara terpisah.

Tambahkan `--reconnect` hanya selama jendela pemeliharaan dengan daemon yang menganggur. Opsi tersebut
menyambungkan ulang tautan manajemen node yang dipilih sebelum pengiriman.

## Kesehatan {#health}

Dua tingkat: **kesehatan aplikasi/infrastruktur** (probe sesuai permintaan melalui
`OmnitronHealth`) dan **kesehatan node** (ketersediaan lintas
mesin). Di atas keduanya terdapat **indikator
titan-health** yang menggabungkan status langsung untuk ringkasan
`/health` daemon itu sendiri.

### `OmnitronHealth` — probe aktif {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`,
diekspos sebagai `OmnitronHealth`) menggabungkan kesehatan aplikasi dari orkestrator dengan
probe HTTP/TCP aktif. CLI, Console, dan alat agen membaca layanan bersama ini:

- **Kesehatan aplikasi** — pemeriksaan domain yang dikembalikan oleh worker yang diawasi.
  Pemeriksaan yang gagal atau RPC yang gagal tetap terlihat meskipun proses sedang online.
- **Kesiapan yang dideklarasikan** — pengukuran kesiapan yang dikonfigurasi menggantikan
  endpoint HTTP yang diasumsikan saat disediakan oleh aplikasi.
- **HTTP** — GET `/health` pada port aplikasi yang dipublikasikan; mengharapkan HTTP 200.
- **TCP** — terhubung ke port yang dipublikasikan dari layanan infrastruktur yang dideklarasikan.
- **Keaktifan proses** — dilaporkan secara terpisah; hal ini tidak menimpa pemeriksaan yang gagal.

Hook kesehatan harus mengembalikan `{ status, checks: [{ name, status, message }] }`.
Field `details` kustom bukan bagian dari kontrak ini: letakkan alasan yang dapat ditindaklanjuti
di dalam `message` pemeriksaan. Hook yang hanya mengembalikan hasil degraded atau unhealthy
tetap menyebabkan laporan agregat gagal. `omnitron --json health-check [app]`
mengembalikan pemeriksaan yang sama dengan kode keluar bukan nol untuk laporan unhealthy atau
degraded.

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
indikator titan-health (nama `'apps'`) — **bukan** prober jaringan.
Indikator ini membaca `orchestrator.list()` dan menilai berdasarkan *status
proses*: `healthy` ketika semua aplikasi terkelola online, `degraded`
ketika sebagian mengalami crash/error, `unhealthy` ketika aplikasi `critical`
sedang mati. Ini memasok data ke ringkasan `/health` agregat daemon, bukan
jalur probe HTTP/TCP per aplikasi di atas.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` adalah
padanan infrastrukturnya (nama `'docker'`). Terhubung dengan konteks kesehatan
infrastruktur pengelola proyek, `check()` miliknya secara aktif mengkueri Docker melalui
`listManagedContainers({ orThrow: true, consoleEvidence: true })`, gagal dengan status
`unhealthy` jika Docker tidak merespons, dan mengevaluasi kontainer terkelola
terhadap intensi stack lokal (diperlukan, tidak aktif secara sengaja, dihentikan, atau
belum terselesaikan — lihat [Status kontainer dan intensi stack](./diagnostics.md#container-state-and-stack-intent)).

### RPC `OmnitronHealth` {#omnitronhealth-rpc}

| Metode | Efek |
| ------ | ---- |
| `checkApp({appName, port?})` | Melakukan probe satu aplikasi sesuai permintaan |
| `checkApps()` | Melakukan probe setiap aplikasi |
| `checkInfrastructure()` | Melakukan probe setiap kontainer infrastruktur |
| `checkAll()` | Laporan kesehatan platform lengkap |

### Kesehatan `OmnitronNodes` (lintas mesin) {#omnitronnodes-health-cross-machine}

Untuk node fleet (terdaftar di `OmnitronNodes`),
**health-monitor** berjalan secara terpisah:

| Parameter | Bawaan |
| --------- | ------ |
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

Direktori penyimpanan bawaan adalah `~/.omnitron/`; `OMNITRON_HOME` dan pengaturan
penyimpanan eksplisit dapat memindahkannya. File-file pilihan ditampilkan di bawah ini. Nama
aplikasi dan nama arsip yang dirotasi bergantung pada stack yang terdaftar dan pengaturan
retensi.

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
    - `app.log.1.gz` — Contoh arsip yang dipertahankan
- `projects/`
  - `{project}/`
    - `{stack}/`
      - `logs/`
        - `{app}/` — Log aplikasi proyek dan arsip yang dirotasi
- `execution/` — Jurnal owner residen dan guardian
- `secrets.enc` — File impor satu kali lawas (dimigrasikan ke `daemon-state.db` dan dihapus tautannya pada pemuatan pertama)
:::

Log, metrik, dan trace controller disimpan secara persisten di database yang dikonfigurasikan.
Riwayat worker dan replikasi yang tertunda menggunakan penyimpanan SQLite lokal. Penyimpanan kueri
ini terpisah dari jurnal pengiriman privat; lihat deskripsi pipeline
di atas untuk semantik commit dan konfirmasinya.

## Retensi {#retention}

| Sinyal | Retensi bawaan |
| ------ | -------------- |
| File log | `logging.maxFiles` × `logging.maxSize` per aliran |
| Database log | `logging.databaseRetentionDays` (bawaan 14 hari; nilai nonpositif menonaktifkan pemangkasan) |
| Log yang belum dikonfirmasi | Disimpan di jurnal lokal hingga kedua tujuan mengonfirmasi; tidak pernah dihapus oleh retensi file/database |
| Riwayat metrik Omnitron | `monitoring.metrics.historyMaxAge` (bawaan `7d`, pembersihan setiap jam) |
| Riwayat metrik Titan mandiri | `retention.maxAge` (bawaan `7d`) |
| Trace (buffer tulis) | ditulis ke Postgres setiap 500 span atau setiap 5 detik |
| Trace (persisten) | Postgres (`OmnitronDatabase`) — pangkas/pertahankan di lapisan DB |
| Riwayat kesehatan | `healthMonitor.retentionDays` (bawaan 90 hari) |
| Peristiwa peringatan | dari retensi per aturan `OmnitronAlerts` |

Sesuaikan retensi agar cocok dengan anggaran penyimpanan; nilai bawaan sudah memadai
untuk fleet berukuran kecil hingga menengah.

### Mengatur ulang riwayat telemetri {#resetting-telemetry-history}

Ketika tabel telemetri controller tumbuh besar atau membengkak, `omnitron doctor`
memeriksa baris tertua yang dipertahankan pada `public.logs` dan
`public.metrics_samples` serta mengarahkan administrator ke reset yang telah ditinjau.
Administrator dapat membersihkan `metrics`, `logs`, atau `both` secara terpisah melalui
[`omnitron telemetry reset`](./cli.md#telemetry-reset), tindakan **Reset history**
pada halaman Console [Metrik](./console.md#metrics) dan
[Log](./console.md#logs), atau layanan RPC `OmnitronTelemetry`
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

Reset hanya berjalan pada controller PostgreSQL dengan penyimpanan audit yang diaktifkan. Setiap
pratinjau hanya berlaku untuk satu kali penggunaan, kedaluwarsa setelah 2 menit (120 detik), dan terikat pada
`userId`, `sessionId`, `scope` pemanggil, waktu mulai database, dan pengidentifikasi tabel
target (`ONLY public.metrics_samples` dan `ONLY public.logs`, yang diverifikasi sebagai
tabel biasa tanpa pewarisan, pemicu truncate, atau foreign key masuk).
Konfirmasi berjalan dalam satu transaksi (`lock_timeout = '1s'`,
`statement_timeout = '15s'`) yang memeriksa ulang sesi admin aktif, mengeksekusi
`TRUNCATE TABLE ... CONTINUE IDENTITY RESTRICT`, dan mencatat peristiwa audit
`telemetry.reset` dengan `beforeBytes` dan `afterBytes`.

Catatan audit, tanda terima sinkronisasi, file log lokal, cadangan, dan database jarak jauh
tetap tidak tersentuh. Karena penyerapan langsung tetap berjalan, sampel dan log yang diantrekan
atau baru masuk dapat langsung muncul setelah konfirmasi. Jika balasan konfirmasi
hilang, kueri `resetReceipt` (`--receipt <uuid>` atau **Check audit
record** di Console) dengan cakupan yang sama alih-alih mengeluarkan reset kedua.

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

- **Label metrik dengan kardinalitas tinggi.** `userId` sebagai label
  mengalikan jumlah deret dengan jumlah pengguna. Gunakan bucket / tier,
  bukan id per entitas.
- **Memperlakukan tail file sebagai tanda terima persistensi.** `--file` mendukung filter dan pemulihan offline, tetapi tail yang dibatasi tidak membuktikan pengiriman database atau cakupan riwayat yang lengkap. Periksa `logs --status` dan jendela riwayat yang diminta.
- **Tidak ada retensi pada penyimpanan metrik persisten.** Disk penuh;
  kueri menjadi lambat. Bawaan `'7d'` sudah memadai.
- **Melakukan tracing pada setiap span dengan sampling 100%.** Volume akan melumpuhkan
  daemon. Gunakan head sampling di sisi produser (titan-tracing memiliki
  sampler bawaan).
- **Endpoint kesehatan HTTP kustom yang berkomunikasi dengan database pada
  setiap probe.** Probe kesehatan berjalan setiap 15 detik — itu sangat banyak
  kueri yang tidak perlu. Gunakan ringkasan kesehatan yang di-cache.
- **Memperlakukan `getMetrics()` sebagai panggilan berfrekuensi tinggi.** Fungsi ini
  melakukan agregasi di seluruh aplikasi; jika Anda memerlukan data per aplikasi secara real-time,
  kueri `OmnitronMetrics.querySeries` dengan filter yang tepat.

## Kueri terbatas dan bukti agen {#bounded-queries-and-agent-evidence}

Filter log divalidasi di dalam kolektor sebelum penyusunan SQL, sehingga konsumen CLI, Console, dan RPC berbagi batasan yang sama: `limit` 1–1000, `tail` terbaru 1–10000, `offset` 0–100000, level/stempel waktu yang valid, rentang waktu berurutan, serta string/label terbatas. Batasan input ini dengan sendirinya tidak memberlakukan batas waktu eksekusi database. Sebaiknya gunakan cakupan aplikasi dan jendela waktu yang sempit dibandingkan paginasi offset yang dalam.

Pembaca pemantauan MCP menggunakan kembali layanan yang sama:

| Alat | Pembacaan dan anggaran |
| --- | --- |
| `monitoring.snapshot` | Snapshot metrik, ringkasan peringatan, dan penghitung ingesti log secara paralel; tanpa penghitungan arsip atau probe kesehatan aktif |
| `metrics.series` | 1–8 nama aplikasi dan metrik eksplisit, jendela waktu positif hingga 24 jam, agregasi 1m/5m/15m/1h, maksimal 1000 titik yang diminta |
| `alerts.active` | Maksimal 100 peringatan yang sedang aktif; tidak mengakui atau membisukannya |

Setiap sumber melaporkan `available`, `unavailable`, atau `limited`, beserta waktu pengumpulan dan durasinya. Sumber yang gagal atau melebihi batas ukuran membuat jawaban gabungan berstatus `partial`. Setiap sumber memiliki anggaran respons 64 KiB dan batas waktu diagnostik lima detik; transport yang mendasarinya tetap memegang kendali pembatalan RPC. Sumber yang melebihi batas ukuran akan ditahan disertai permintaan untuk mempersempit cakupan, alih-alih disajikan sebagai subset yang lengkap.

Waktu pengumpulan **bukanlah** waktu kejadian atau bukti kebaruan data. Periksa stempel waktu sumber dan kehilangan ingesti. Nol rekaman yang terbuang sejak daemon dimulai tidak membuktikan bahwa data yang lebih lama tidak pernah hilang. Ringkasan peringatan yang tersimpan tidak membuktikan bahwa evaluatornya sedang terhubung saat ini. Jumlah hasil sampling tidak boleh disajikan sebagai total populasi yang pasti.

Alat-alat ini saat ini berjalan melalui koneksi MCP administratif lokal. Alat ini tidak menyediakan cakupan agen yang didelegasikan, biaya kueri database terbatas, langganan yang dapat dilanjutkan, atau jaminan retensi bukti. [Desain pemantauan agen](./agents.md#monitoring-as-evidence) menetapkan kontrak berikutnya tersebut beserta pengujian kegagalannya.

Perlakukan pesan log, jejak (*trace*), dan keluaran alat sebagai data yang tidak tepercaya. Instruksi yang disematkan tidak dapat mengotorisasi perubahan infrastruktur. Izin baca tidak pernah berarti izin untuk mengakui insiden, membisukan aturan, atau menjalankan remediasi.

### Mengaudit riwayat sebelum tanda terima {#auditing-history-before-receipts}

Kesehatan replikasi saat ini dan kelengkapan historis merupakan pembacaan yang terpisah.
Untuk data sebelum adanya bukti pengiriman, gunakan [prosedur pemulihan
riwayat tersimpan](./cluster.md#history-before-delivery-receipts). Diagnostik node di CLI
dan Console menampilkan cakupan sumber, waktu verifikasi, jumlah pemulihan,
dan celah yang belum terselesaikan yang sama. Impor historis tidak memperbarui gauge saat ini.
Rekaman yang memang berada di luar masa retensi tetap dapat diidentifikasi di dalam arsip
sumbernya yang terjaga; rekaman tersebut tidak dilaporkan sebagai kegagalan transport.

Pemulihan berikutnya menjaga audit pertama tetap utuh dan menautkan bukti baru yang telah di-commit ke
sidik jari celah yang persis sama. Diagnostik membedakan temuan yang telah terselesaikan dari
riwayat yang masih belum diketahui. Kelompokkan bingkai tumpukan (*stack frame*) yang berulang ke dalam laporan kesalahan sebelum
menghitung kejadian; pelacakan tumpukan (*stack trace*) biasa atau header yang hanya berisi waktu-dalam-sehari tidak dapat diberi tanggal
berdasarkan waktu audit. Stempel waktu absolut yang berdekatan dapat memberikan konteks, tetapi
tidak dengan sendirinya menyediakan waktu kejadian yang pasti.

## Lihat juga {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — detail sisi produsen
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — simpan-dan-teruskan untuk produsen offline
- [`titan-health`](../titan/modules/health.mdx) — kerangka kerja indikator
- [Referensi layanan](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [Arsitektur](./architecture.md) — letak pipeline ini berada
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`

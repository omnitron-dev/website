---
sidebar_position: 10
id: "id/omnitron/observability"
slug: "/id/docs/omnitron/observability"
title: "Observabilitas"
description: "Bagaimana log, metrik, trace, dan sinyal kesehatan mengalir melalui Omnitron."
locale: "id"
canonicalId: "omnitron/observability"
canonicalSha256: "607bba01059dd0bb"
---

# Observabilitas {#observability}

Aplikasi yang disupervisi dapat memancarkan sinyal log, metrik, trace, dan kesehatan melalui Titan dan Omnitron. Sinyal yang tersedia bergantung pada modul aplikasi, instrumentasi, dan penyimpanan yang dikonfigurasi. Daemon yang berjalan tidak berarti instrumentasi sudah lengkap. Baseline tidak memerlukan deployment Prometheus, Loki, atau Tempo secara terpisah.

Halaman ini menjelaskan pipeline tersebut secara menyeluruh sehingga Anda mengetahui
pengaturan mana yang harus diubah dan penyimpanan mana yang harus diperiksa ketika terjadi
masalah.

Diverifikasi terhadap `apps/omnitron/src/{observability,monitoring,services}/`.

## Keempat pipeline {#the-four-pipelines}

| Sinyal | Pemilik | Penyimpanan | Eksposur |
| ------ | ------- | ----------- | -------- |
| **Log** | Penangkapan Titan PM + `LogManager` + `LogCollectorService` | Jurnal pengiriman SQLite privat; file per aplikasi; PostgreSQL/SQLite `logs` | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Metrik** | `MetricsBridge`, penyimpanan Titan, dan `OmnitronSync` | PostgreSQL pada controller, riwayat SQLite dan outbox pada worker | CLI dan Console melakukan query ke `OmnitronMetrics` |
| **Trace** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), dengan write-buffer | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Kesehatan** | `OmnitronHealth` (probe aplikasi/infrastruktur) + monitor kesehatan `OmnitronNodes` (fleet) | jendela bergulir di state-store / riwayat node | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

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

Titan PM memasang penangkapan output sebelum kesiapan (readiness), termasuk untuk worker yang digantikan oleh sebuah pool. Satu pembaca UTF-8 menangani setiap pipe mulai dari spawn hingga EOF. Inisialisasi yang gagal tidak memerlukan keberadaan `WorkerHandle` sebelum output mencapai penyimpanan. Stdout dan stderr dari instance proses yang berbeda dirakit secara terpisah. Rekaman kanonis yang sama menyuplai file, database, dan replikasi.

File pengiriman lokal adalah `data/application-logs.sqlite` dan `data/backend-logs.sqlite` di bawah direktori penyimpanan Omnitron yang dikonfigurasi. File-file tersebut menggunakan SQLite WAL dengan `synchronous=FULL` dan izin akses privat. Pesan yang tertunda (pending) dan rekaman yang telah difinalisasi tetap bertahan saat terjadi penggantian proses. Tidak ada penggusuran berbasis terlama-pertama (oldest-first eviction) yang diterapkan pada log yang belum diakui (unacknowledged). Pemulihan memeriksa identitas boot host dan awal proses penulis, bukan hanya PID-nya. Pemulihan juga secara berkala meninjau kembali rekaman yang belum selesai, sehingga backend sebelumnya yang mati setelah serah terima (handoff) tidak menelantarkan rekaman tersebut hingga restart berikutnya. Jika masa hidup penulis asli tidak dapat diverifikasi, byte tersebut tetap berstatus pending dengan diagnostik eksplisit; byte tersebut tidak difinalisasi selama penulis mungkin masih merakitnya. Di macOS, semua pembaca proses menggunakan UUID sesi boot dan stempel waktu kelahiran (birth timestamp) yang secara eksplisit ditangkap dalam UTC. Stempel waktu lawas tidak mempertahankan zona waktunya: perubahan rendering atau identitas gabungan lawas/UTC tidak membuktikan bahwa penulis telah keluar. Byte-nya yang belum selesai tetap berstatus pending hingga kematian native atau perubahan boot host yang terverifikasi teramati. Jika penangkapan tidak dapat menulis ke jurnalnya, pipe dijeda dan frame yang sama dicoba ulang. Pantau ketersediaan penyimpanan: backpressure pada akhirnya dapat memblokir aplikasi yang terus menulis ke pipe yang penuh.

Respons database diakui hanya setelah transaksi yang melingkupinya di-commit. Konfirmasi PostgreSQL memerlukan `synchronous_commit=on`, `fsync=on`, `full_page_writes=on`, dan tabel `logs` yang di-log. SQLite persisten memerlukan WAL dengan `FULL`/`EXTRA`, atau jurnal rollback disk dengan `EXTRA`. Baris lokal milik slave dan outbox replikasi berbagi satu transaksi. Percobaan ulang mempertahankan ID asli; konten yang berkonflik di bawah ID yang ada tetap dipertahankan dan dilaporkan, tidak pernah ditimpa.

Kegagalan database dan outbox menggunakan pemformat diagnostik terbatas milik Titan, termasuk kegagalan koneksi yang mendasari dari `AggregateError` dengan pesan kosong. Bentuk kredensial umum disunting (redacted). Konfirmasi yang gagal menolak pengurasan (drain) saat ini dan mempertahankan rekaman yang sama untuk dicoba ulang nanti; kegagalan ini tidak langsung berulang dalam loop selama pengakuan pemilik atau shutdown. Status ingesti CLI dan Console menggunakan pembacaan yang sama serta menampilkan kegagalan ingesti, jurnal lokal, dan jurnal pemilik secara terpisah. Error kosong yang dilaporkan oleh backend yang lebih lama tetap merupakan kegagalan, disertai pemberitahuan eksplisit bahwa detailnya tidak tersedia.

Proyeksi file memiliki pengakuannya sendiri. Sebelum melakukan append, jurnal mencatat identitas file dan offset aslinya. Setelah crash, byte lengkap yang cocok diterima satu kali; append parsial yang terbukti di-replay dari offset tersebut. Byte yang tidak terkait atau telah diganti menyebabkan diagnostik dan tetap dibiarkan utuh. Rotasi dan kompresi diserialisasikan bersama append. Retensi file dapat menghapus arsip historis yang telah diakui sesuai dengan `maxSize`/`maxFiles`; hal ini tidak menggusur rekaman pengiriman yang tertunda.

### Waktu dan pesan multibaris {#time-and-multiline-messages}

- Pesan terstruktur mempertahankan stempel waktu yang disertakannya. PostgreSQL menyimpan mikrodetik; stempel waktu asli juga bertahan di metadata penangkapan. Pengurutan tidak pernah mengarang detik pecahan. Urutan penangkapan dan ID stabil terpisah dari waktu kejadian.
- Pesan tidak terstruktur membawa waktu pembacaan pertama milik induk dari pipe. Itu adalah waktu penangkapan, bukan bukti kapan anak menghasilkan teks tersebut. Detail rekaman mengidentifikasi waktu `reported`, `captured`, `inferred`, atau `observed` lawas.
- Baris JSON menentukan batas yang eksplisit. Kelanjutan yang diindentasi dan stderr tidak terstruktur yang berurutan dirakit per proses/aliran hingga batas terstruktur berikutnya atau waktu idle selama 100 ms. Output teks biasa sembarangan tidak memiliki protokol batas pesan yang universal; gunakan JSON terstruktur yang dipisahkan baris baru untuk batas tepat yang ditentukan aplikasi.
- Rekaman multibaris yang tertunda dicatat ke jurnal sebelum dianggap diterima. Pemilik yang terinterupsi meninggalkan byte tersebut dalam kondisi dapat dipulihkan. Baris fisik di atas 256 KiB menggunakan fragmen tertaut; rekaman multibaris yang terlalu besar mempertahankan referensi kelanjutan. Batas fragmen merupakan metadata eksplisit, bukan teks yang dibuang.
- Header cantik yang hanya memuat waktu-dalam-hari (time-of-day-only) memerlukan inferensi tanggal. Output historis tanpa tanggal tetap tidak pasti; implementasi ini tidak menciptakan stempel waktu secara retroaktif untuk file lama.

### File dan kegagalan startup {#files-and-startup-failures}

Aplikasi mandiri menulis `logs/{app}/app.log`; aplikasi proyek menulis `projects/{project}/{stack}/logs/{app}/app.log`. Rekaman error dan fatal juga masuk ke `error.log`. File JSON menyertakan metadata penangkapan `_omnitron`. Daemon menulis `logs/omnitron.log`. Nilai default tetap `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true`; penimpaan per aplikasi menggunakan `observability.logging`.

Penjaga entri native mencakup impor dan inisialisasi sebelum Titan tersedia. Penjaga ini secara sinkron melaporkan satu kegagalan terstruktur dengan waktu UTC, ID, komponen, dan stack ke stderr, serta menyimpan file sumber privat di bawah `$OMNITRON_HOME/data/startup-failures`. Backend berikutnya yang berfungsi mengimpor file-file tersebut melalui jurnal tahan lama (durable journal) miliknya dengan checkpoint impor atomik. Startup berulang tidak menduplikasi baris tersebut. Simpan file sumber ini sebagai bukti; kegagalan penyimpanan tetap dapat menjadikan stderr sebagai tujuan terakhir yang tersedia.

Tail dalam memori (in-memory tail) adalah tampilan praktis yang terbatas. Riwayat database, pengiriman tertunda yang tahan lama, dan file yang dirotasi memiliki retensi serta ketersediaan yang berbeda; jendela live yang penuh bukanlah bukti bahwa tidak ada rekaman lain.

Proyeksi file selama `LogManager.dispose()` memiliki anggaran bawaan lima detik,
yang dapat dikonfigurasi melalui `LogManagerConfig.shutdownProjectionTimeoutMs`. Rekaman
yang sedang diproses selesai sebelum jurnal ditutup; rekaman berikutnya ditunda ketika
anggaran habis. Hal ini membatasi pengurasan backlog, bukan panggilan I/O sistem operasi
yang macet. Rekaman yang ditunda dan niat append tetap berada di SQLite dan di-replay
setelah startup berikutnya dengan ID dan offset yang sama. Pemanggil disposal yang
bersamaan menunggu penyelesaian yang sama. Hal ini mencegah backlog file turunan yang
besar menahan tanda terima shutdown pemilik tanpa batas waktu; hal ini tidak membuang
atau mengakui rekaman yang belum ditulis. Pemanggilan `flush()` eksplisit di luar disposal
tetap menunggu proyeksi file selesai.

### Jurnal owner dan supervisor {#owner-and-supervisor-journals}

Execution owner residen tetap memiliki pool worker meskipun backend diganti.
Stdout terstrukturnya mencakup alasan penggantian worker (`max_lifetime`,
`request_count`, `memory_limit`, `memory_warning`) dan keluarnya proses. Jika hanya
menyimpan stderr, peristiwa ini akan hilang, termasuk error yang dipancarkan oleh JSON logger.

Job launchd yang dihasilkan menyimpan stdout dan stderr. Dalam mode residen,
owner menulis ke `$OMNITRON_HOME/execution/owner-service.log` dan backend
guardian ke `$OMNITRON_HOME/execution/supervisor.log` (di bawah direktori
eksekusi yang dikonfigurasi jika ditimpa). Rendering unit secara programatik dapat menetapkan
`stdoutLog` terpisah; jika tidak, kedua stream berbagi `stderrLog`. Jalur yang dibuang,
relatif, dan mengandung karakter kontrol akan ditolak. Unit systemd yang dihasilkan
secara eksplisit mengarahkan kedua stream ke jurnal:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Jurnal supervisor native ini terpisah dari arsip log aplikasi
dan kebijakan retensinya. Terapkan retensi jurnal host atau rotasi file pada jurnal tersebut.
Mengedit unit yang terpasang tidak akan menyambungkan kembali deskriptor file dari proses yang sedang berjalan.
Tinjau definisi lama dan baru, pertahankan runtime asli dan konfigurasi
privat, serta jadwalkan restart owner yang terkontrol; langkah ini akan me-restart aplikasi
milik owner tersebut. Serah terima khusus backend membiarkan pencatatan log owner tidak berubah. Catatan
yang sudah dibuang oleh unit versi lama tidak dapat direkonstruksi.

### RPC `OmnitronLogs` {#omnitronlogs-rpc}

| Metode | Efek |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Menyaring & mengembalikan entri (catatan: filter teks lengkap adalah `search`, bukan `grep`; lakukan paginasi dengan `limit`/`offset`) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Mengembalikan sejumlah `tail` entri terakhir (default 100) dalam urutan kronologis — lakukan polling untuk pemantauan mendekati waktu nyata (*near-real-time tailing*) |
| `getLogStats()` | Jumlah tersimpan yang tepat dan rentang arsip; berupa kueri analitik, bukan pemeriksaan kesehatan melalui polling |
| `getIngestionStats()` | Kapabilitas penangkapan, catatan/byte tertunda yang tahan lama (*durable*), error owner, commit DB terakhir yang terkonfirmasi, dan kegagalan penulisan terakhir; ringan untuk di-poll |

`streamLogs` adalah panggilan "entri terbaru" yang ramah polling, bukan
langganan push. `since` menyertakan batas timestamp-nya; lakukan deduplikasi berdasarkan ID baris. Responsnya dibatasi oleh `tail`, jadi gunakan `queryLogs` untuk memeriksa jendela historis yang lengkap atau lonjakan (*burst*) yang lebih besar daripada *tail* langsung.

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

Console **Logs** dan `omnitron logs --status` menggunakan pembacaan yang sama dari `OmnitronLogs.getIngestionStats()`. File stdout/stderr peluncuran lokal juga dapat dibaca melalui `OmnitronLogs.readLocalLaunchLogs(...)`. Status ini menggambarkan backend yang terhubung; memilih node jarak jauh pada tabel log tidak mengubah penghitung ingesti lokal menjadi bukti jarak jauh. Periksa diagnostik replikasi node untuk jalur pengiriman jarak jauh.

`lastCommitAt` adalah commit database yang berhasil, bukan timestamp peristiwa terbaru. `journal.pending` mencakup catatan yang menunggu pengiriman, dan `journal.assembling` mengidentifikasi pesan yang masih dalam proses penggabungan. `ownerPending` adalah backlog owner yang teramati. `lastError`, `ownerError`, dan error jurnal menjelaskan kegagalan; nilai nol pada backend yang tidak tersedia atau lebih lama tidak pernah menggantikan bukti. Penghitung menggambarkan masa hidup kolektor ini, bukan bukti bahwa data historis tidak pernah hilang.

`capture: legacy-owner` secara eksplisit berarti owner yang sedang berjalan tidak memiliki protokol yang tahan lama (*durable*). Pembaruan khusus backend tidak dapat memperbaiki pemotongan lama, backlog peristiwa yang volatil, atau timestamp pipe yang hilang. Memperbarui owner memerlukan restart aplikasi yang telah disetujui. Jangan gunakan backend lawas dengan owner baru sebagai rollback diam-diam: pulihkan pasangan owner/backend yang cocok, sambil tetap mempertahankan semua jurnal.

Sebelum mengganti owner lawas, simpan pasangan rilis owner/backend yang tepat,
konfigurasi supervisi, inventaris aplikasi, konfigurasi restart, dan cadangan
SQLite online. Siapkan kandidat dan rollback dengan *dependency closure* yang sama.
Sebelum menghentikan aplikasi, baca deklarasi bootstrap-nya di proses terisolasi
menggunakan kandidat, executable Node aktual milik host dan argumen preload, serta
direktori kerja daemon. Pemeriksaan impor paket saja tidak menguji
pemuatan proses anak (*child-process*). Preload framework harus dapat di-resolve dari runtime yang terpasang
bahkan ketika daemon mengubah direktori kerjanya; pertahankan direktori yang dilihat
oleh definisi aplikasi.
Kuras (*drain*) aplikasi secara anggun, hentikan kedua supervisor, ganti owner dan backend
sebagai satu pasangan yang telah ditinjau, lalu pulihkan inventaris dan status pemantauan yang tersimpan. Restart
owner tidak dapat mentransfer pipe dan worker thread yang sudah ada; proses ini memerlukan jendela
pemeliharaan aplikasi yang terkontrol bahkan ketika serah terima backend biasa berjalan mulus.

Terima transisi hanya setelah CLI dan Console melaporkan penangkapan tahan lama (*durable capture*), database
memiliki commit yang terkonfirmasi, tidak ada error owner/jurnal, dan catatan yang tertunda telah
diakui (*acknowledged*). Verifikasi kesehatan aplikasi, progres RPC/replikasi, dan identitas
eksperimen yang imutabel sebagai pemeriksaan terpisah. Proses yang sedang berjalan saja tidak cukup.
Rollback memulihkan pasangan rilis dan konfigurasi supervisi yang tersimpan, sambil mempertahankan
semua data saat ini dan jurnal pengiriman; jangan memulihkan snapshot database lama menimpa
penulisan yang lebih baru. Catatan historis tanpa bukti penangkapan asli tetap mempertahankan
keterbatasan tersebut setelah pemutakhiran; timestamp aslinya tidak dapat direkonstruksi hanya dengan
melabeli ulang catatan tersebut.

Baris log ringkas menampilkan waktu peristiwa; metadata yang diperluas mencakup ID penangkapan, proses, stream, urutan (*sequence*), timestamp lengkap, dan basis waktu. JSON CLI menyertakan metadata yang sama. `LogEntryDto.timestamp` tetap dalam milidetik epoch untuk kompatibilitas; gunakan metadata untuk memeriksa presisi fraksional aslinya.

## Metrik {#metrics}

### Alur {#flow}

Daemon mengumpulkan observasi proses melalui Titan. Sampel worker masuk ke riwayat lokal dan outbox replikasi dalam satu transaksi SQLite. Controller menarik entri yang tertunda dan menulis riwayat hasilnya ke PostgreSQL. CLI dan Console membaca diagnostik penyimpanan yang sama. Lihat [alur data metrik](./architecture.md#data-flow--metrics-aggregation).

### Persistensi dan konfirmasi metrik {#metric-persistence-and-confirmation}

Riwayat metrik daemon menggunakan adaptor SQL Titan: PostgreSQL pada master dan
SQLite pada daemon slave yang telah diperbarui. Kueri riwayat Console, diagnostik CLI, dan
indikator kesehatan `metrics-storage` merujuk pada penyimpanan yang sama tersebut. Tidak ada tabel
metrik kedua yang hanya dapat ditulis (*write-only*).

- Panggilan pengumpulan lokal mengantrekan pengukuran. `flush()` mengonfirmasi bahwa
  penyimpanan yang dipilih telah menyelesaikan penulisan yang diantrekan; `recordDurable()` mengembalikan
  tanda terima komit persisten atau menolaknya (*reject*).
- Slave melakukan komit setiap metrik dan entri outbox replikasinya secara atomik.
  Antrean tertundanya tetap bertahan saat penggantian daemon maupun penyambungan ulang basis data.
- Master melakukan komit metrik yang diterima dan hasil `sync_ingested` secara atomik.
  Respons yang hilang membuat entri sumber yang sama tetap tertunda; pemutaran ulang (*replay*) mengembalikan
  hasil yang ada tanpa menulis metrik dua kali.
- Stempel waktu sampel asli dan label node sumber tetap terjaga selama transportasi. Registri
  Prometheus aktif diperbarui setelah komit dan bukan merupakan basis data riwayat.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

Perintah pertama menyertakan `storage.status` serta ringkasan/detail yang sama seperti yang ditampilkan di
halaman Metrics Console. Baik CLI maupun Console menginterpretasikan `MetricsStorageStatus`
melalui `metricsStorageReading(status, now?)` dari
`@omnitron-dev/omnitron/metrics-storage-reading`, yang mengembalikan `{ severity, summary, detail }`.
Fungsi ini membedakan penyimpanan persisten, volatil, dan tidak dikenal,
sampel/byte yang diantrekan, penulisan yang selesai, galat, kegagalan retensi (termasuk
proses vacuum/WAL/anggaran waktu PostgreSQL yang ditunda), serta
kehilangan yang diketahui. Penghitung pengumpulan/penulisan mendeskripsikan instans MetricsService saat ini, termasuk
percobaan ulang yang terkonfirmasi. Riwayat yang diimpor dan komit replikasi masuk memiliki buktinya
sendiri; penghitung tanda terima replikasi
mempertahankan epoch pelacakannya di disk. Panggilan RPC yang berhasil atau
antrean yang kosong tidak menggantikan konfirmasi basis data.

Migrasi `015_persistent_metrics` membuat tabel `metrics_samples` milik Titan beserta
indeksnya melalui siklus hidup migrasi berbasis Kysera yang ada di Omnitron. Untuk
backend residen, siapkan/terapkan transisi skema aditif yang telah ditinjau sebelum
serah terima; pertahankan runtime rollback dan tanda terima persisnya. Jangan jalankan migrasi turun (*down migration*)
untuk melakukan rollback backend. Pembaruan slave menggunakan penginisialisasi skema SQLite lokal.
Aplikasi tidak memerlukan dependensi Kysera secara langsung.

Tanda terima lama yang belum terverifikasi dipertahankan sebagai bukti historis. Pembaruan versi tidak dapat
mensertifikasinya. `omnitron --json node reconcile <node>` membandingkan payload metrik yang dipertahankan
dengan basis data; `--restore` secara eksplisit memperbaiki sampel yang hilang dan
mencatat bukti komit baru. Klaim asli tetap tidak berubah. Console dan CLI menampilkan
verifikasi/pemulihan selanjutnya secara terpisah; lihat [batasan rekonsiliasi dan pemulihan](./cluster.md#reconcile-historical-metric-receipts).
Pembaruan master langsung meningkatkan konfirmasi untuk pengiriman baru; produsen
polling sumber baru beralih ke outbox atomik setelah backend-nya diperbarui.

Buffer pengumpulan biasa bersifat terbatas dan volatil sebelum komit. Nilai bawaannya
adalah 50.000 sampel / 16 MiB; luapan (*overflow*) dilaporkan dan tidak pernah diakui sebagai tersimpan secara persisten.
Riwayat grafik menggunakan `monitoring.metrics.historyMaxAge` (bawaan `7d`), yang diteruskan ke
kebijakan retensi Titan. Misalnya, `historyMaxAge: '24h'` menyimpan data selama satu hari. Bidang
numerik lawas `monitoring.metrics.retention` tidak mengontrol riwayat SQL.
Pemangkasan riwayat grafik dan pemangkasan entri replikasi yang terkirim
merupakan operasi yang terpisah. Lihat [kontrak metrik Titan](../titan/modules/metrics.mdx)
untuk panggilan tahan lama (*durable*), pengaturan basis data, anggaran kueri, dan adaptor penyimpanan opsional.

### Sisi produsen — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` adalah
jembatan dalam daemon yang:

- Menampung `MetricsService` yang digunakan bersama oleh layanan daemon.
- Mengirim metrik internal daemon (jumlah panggilan RPC, kejadian
  supervisi aplikasi, hasil rekonsiler infrastruktur) ke penyimpanan pada
  irama yang sama dengan metrik sisi aplikasi.
- Menghasilkan seri `omnitron_*` tingkat daemon bersama seri
  per aplikasi.

### Metrik aplikasi dan replikasi worker {#application-metrics-and-worker-replication}

Impor `TitanMetricsModule` untuk instrumen khusus aplikasi. Registri aplikasi dalam memori menyimpan sampel di dalam proses tersebut. Konfigurasikan adaptor penyimpanan persisten saat aplikasi memerlukan riwayat yang dipertahankan sendiri. [Panduan metrik Titan](../titan/modules/metrics.mdx) membahas perekaman, pengkuerian, dan pengosongan (*flush*) sampel.

Daemon mengambil sampel proses yang diawasinya. Worker menulis sampel dan entri replikasi dalam satu transaksi SQLite. Controller menarik entri melalui mesh terautentikasi, melakukan komit bukti pengiriman, dan memberikan pengakuan ke sumber. Gunakan `omnitron --json metrics` dan diagnostik node untuk memeriksa persistensi serta backlog replikasi. Sumber yang lebih lama mungkin memiliki cakupan bukti yang berbeda.

### Sisi baca — `OmnitronMetrics` (dari `titan-metrics`) {#read-side--omnitronmetrics-from-titan-metrics}

Daemon mendaftarkan fasad `OmnitronMetricsRpcService` yang dilindungi peran
di atas layanan metrik Titan. Webapp dan CLI menggunakan kontrak yang sama.

Lihat [dokumentasi titan-metrics](../titan/modules/metrics.mdx) untuk
API lengkapnya — `getSnapshot`, `querySeries`, `getPrometheusText`,
`getStorageStatus`, dan operasi pemeliharaan terbatas.

### Endpoint scrape Prometheus — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` menjalankan server HTTP
mandiri kecil *di samping* permukaan RPC, sehingga
Prometheus yang ada dapat melakukan scrape langsung pada daemon:

- `GET /metrics` → eksposisi Prometheus text/plain
  (`metrics.getPrometheusText()`, setelah menyegarkan gauge per aplikasi).
- `GET /healthz` (dan `/health`) → `ok` untuk probe keaktifan (*liveness*).
- Selain itu → 404; selain GET → 405.

Port bawaannya adalah `httpPort + 3` (≈ `9803`); endpoint ini mengikat ke
**`127.0.0.1` secara bawaan** sehingga penghitung agregat tidak
terekspos ke seluruh jaringan. Untuk melakukan scrape dari jarak jauh, ikat ke `0.0.0.0` **dan**
tetapkan token bearer (`authToken`) — `/metrics` kemudian memerlukan
`Authorization: Bearer <token>` (dibandingkan dengan waktu konstan);
`/healthz` tetap publik. Mengikat ke alamat non-loopback tanpa token
akan mencatat peringatan keras di log.

Jadi, prinsip dasar "tidak perlu men-deploy Prometheus terpisah" tetap berlaku —
tetapi jika Anda *memang* menjalankan Prometheus, inilah endpoint yang harus dituju,
bukan jalur baca RPC.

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

Ini adalah snapshot kanonik "apa yang sedang digunakan semua komponen" — yang digunakan oleh
panel ringkasan dasbor.

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # include local PostgreSQL lock/wait observations
```

Untuk kueri deret waktu (*time-series*) (`OmnitronMetrics.querySeries`), gunakan
webapp — `OmnitronMetrics` adalah layanan yang di-host oleh daemon, sehingga
tidak dapat dijangkau melalui `omnitron exec` (yang menargetkan layanan
yang berjalan di dalam aplikasi terkelola).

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
| `ingestBatch({spans})` | Mengirim banyak span |
| `getTrace({traceId})` | Satu trace (semua span-nya) |
| `queryTraces(filter)` | Memfilter berdasarkan layanan / op / durasi / tag / waktu |
| `getServiceMap()` | Graf panggilan turunan `service_a → service_b` |

Penyimpanannya **berbasis Postgres**, bukan ring dalam memori:
`TraceCollectorService` melakukan buffer penulisan span (mengosongkan ke
`OmnitronDatabase` setiap kali buffer mencapai 500 span atau setiap
5 dtk), dan `getTrace` / `queryTraces` / `getServiceMap` menjalankan kueri SQL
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
layanan *di dalam aplikasi terkelola* (perintah ini merutekan berdasarkan nama aplikasi) — sehingga
API trace dikonsumsi oleh halaman `/traces` pada webapp, bukan
dari CLI.

## Kegagalan operasional {#operational-failures}

[Panduan diagnostik](./diagnostics.md) menjelaskan penangkapan kegagalan, status pemulihan
di CLI dan Console, serta pengiriman opsional melalui notifikasi Titan.
Indikator runtime melaporkan kegagalan daemon yang belum terselesaikan secara independen dari kesehatan
proses aplikasi dan infrastruktur.

### Tata bahasa dan validasi aturan peringatan — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

Evaluasi daemon, formulir aturan Console, dan `omnitron doctor` berbagi satu
modul tanpa dependensi, `@omnitron-dev/omnitron/alerts`, sehingga aturan yang tidak
dapat diurai oleh evaluator ditolak sebelum dibuat daripada tetap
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
penghapusan aturan menerima `expectedRevision` (`AlertRuleTarget`) opsional untuk melindungi
dari pengeditan bersamaan, sementara `getActiveAlerts({ inboxFor })` dan
`markNotificationsRead({ inboxFor, ids })` menyinkronkan tanda terima baca privat.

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
ke `'failed'` saat `action` berakhir dengan `.failed` (mengembalikan `null` jika
keduanya tidak tercatat). `outcomeReason` mengekstrak `details.notUp` untuk baris `'partial'`
dan `details.error` / `details.message` untuk baris `'failed'` bersama kunci sumbernya
sehingga pemanggil tidak mengulanginya pada bidang detail yang tersisa.

### Memverifikasi pengiriman peringatan dari satu node {#alert-drill}

Bisakah controller menampilkan insiden kritis dari worker jarak jauh? Seorang
administrator dapat mengirim insiden bertanda **TEST** melalui mesh yang terdaftar.
Tindakan ini menulis kejadian nyata ke riwayat Alerts. Pilih satu node jarak jauh
yang terdaftar dan gunakan ID lengkapnya.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Observasi | Apa yang dipastikannya |
| --- | --- |
| Tiket dan ID kejadian yang diterbitkan | Worker telah mengantrekan pengujian. Pengiriman masih tertunda. |
| Bukti terkonfirmasi | Controller telah memverifikasi tanda terima yang dipertahankan untuk kejadian tersebut. |
| Entri riwayat terselesaikan yang cocok | Pengujian muncul di Alerts terbaru milik controller untuk node tersebut, dengan waktu pemicuan dan penyelesaian asli. |

CLI memeriksa ketiga tahap tersebut. Jika waktu habis (*timeout*), simpan tiket yang dikembalikan
beserta bukti apa pun. Periksa tiket tersebut dengan `OmnitronNodes.inspectAlertDrill`
sebelum menjalankan latihan (*drill*) lagi. Perintah baru akan membuat insiden lain.
Hasilnya mencakup riwayat Alerts controller. Periksa saluran
notifikasi eksternal secara terpisah.

Tambahkan `--reconnect` hanya selama jendela pemeliharaan saat daemon sedang menganggur (*idle*). Opsi tersebut
menyambungkan ulang tautan manajemen node yang dipilih sebelum pengiriman.

## Kesehatan {#health}

Dua tingkat: **kesehatan aplikasi/infrastruktur** (probe sesuai permintaan melalui
`OmnitronHealth`) dan **kesehatan node** (ketersediaan lintas mesin). Di atas
keduanya terdapat **indikator titan-health** yang merangkum status langsung
untuk ringkasan `/health` daemon itu sendiri.

### `OmnitronHealth` — probing aktif {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`,
diekspos sebagai `OmnitronHealth`) menggabungkan kesehatan aplikasi orkestrator
dengan probe HTTP/TCP aktif. CLI, Console, dan alat agen membaca layanan
bersama ini:

- **Kesehatan aplikasi** — pemeriksaan domain yang dikembalikan oleh worker yang
  diawasi. Pemeriksaan yang gagal atau RPC yang gagal tetap terlihat meskipun
  proses sedang online.
- **Kesiapan yang dideklarasikan** — pengukuran kesiapan yang dikonfigurasi
  menggantikan endpoint HTTP yang diasumsikan saat disediakan oleh aplikasi.
- **HTTP** — GET `/health` pada port yang dipublikasikan aplikasi; mengharapkan
  HTTP 200.
- **TCP** — terhubung ke port yang dipublikasikan dari layanan infrastruktur
  yang dideklarasikan.
- **Keaktifan proses** — dilaporkan secara terpisah; hal ini tidak menimpa
  pemeriksaan yang gagal.

Hook kesehatan harus mengembalikan `{ status, checks: [{ name, status, message }] }`.
Field `details` kustom bukan bagian dari kontrak ini: letakkan alasan yang dapat
ditindaklanjuti dalam `message` pemeriksaan. Hook yang hanya mengembalikan vonis
terdegradasi atau tidak sehat tetap menyebabkan laporan agregat gagal.
`omnitron --json health-check [app]` mengembalikan pemeriksaan yang sama dengan
kode keluar bukan nol untuk laporan yang tidak sehat atau terdegradasi.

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

`apps/omnitron/src/monitoring/app-health.indicator.ts` adalah indikator
titan-health (nama `'apps'`) — **bukan** prober jaringan. Indikator ini membaca
`orchestrator.list()` dan menilai berdasarkan *status proses*: `healthy` ketika
semua aplikasi terkelola online, `degraded` ketika beberapa mengalami
crash/error, `unhealthy` ketika aplikasi `critical` mati. Ini memberi umpan ke
ringkasan `/health` agregat daemon, bukan jalur probe HTTP/TCP per aplikasi di
atas.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` adalah padanan
infrastrukturnya (nama `'docker'`). Indikator ini membaca
`InfrastructureService.getState()` dan mengagregasi `status` / `health` yang
dilaporkan masing-masing kontainer terkelola — ia tidak menjalankan healthcheck
Docker sendiri atau beralih ke probe TCP; ia melaporkan status cache layanan
infrastruktur.

### RPC `OmnitronHealth` {#omnitronhealth-rpc}

| Metode | Efek |
| ------ | ---- |
| `checkApp({appName, port?})` | Probe satu aplikasi sesuai permintaan |
| `checkApps()` | Probe setiap aplikasi |
| `checkInfrastructure()` | Probe setiap kontainer infrastruktur |
| `checkAll()` | Laporan kesehatan platform lengkap |

### Kesehatan `OmnitronNodes` (lintas mesin) {#omnitronnodes-health-cross-machine}

Untuk node armada (terdaftar di `OmnitronNodes`), **health-monitor** berjalan
secara terpisah:

| Parameter | Default |
| --------- | ------- |
| `intervalMs` | `60_000` (1/mnt) |
| `concurrency` | `20` |
| `offlineTimeoutMs` | `90_000` |
| `startupTimeoutMs` | `120_000` |
| `pingEnabled` | `true` (ICMP) |
| `pingTimeout` | `5_000` |
| `sshTimeout` | `10_000` |
| `omnitronCheckTimeout` | `15_000` |
| `retentionDays` | `90` |
| `uptimeIntervalMs` | `86_400_000` (24 jam per segmen bilah waktu aktif) |

Riwayat per node disimpan selama 90 hari dan ditampilkan sebagai **bilah waktu
aktif** hijau/kuning/merah di aplikasi web.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## Menggabungkan semuanya — apa yang disimpan daemon {#putting-it-together--what-the-daemon-stores}

Direktori penyimpanan default adalah `~/.omnitron/`; `OMNITRON_HOME` dan
pengaturan penyimpanan eksplisit dapat memindahkannya. File-file terpilih
ditampilkan di bawah ini. Nama aplikasi dan nama arsip yang dirotasi bergantung
pada stack yang terdaftar dan pengaturan retensi.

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
- `execution/` — Jurnal pemilik residen dan guardian
- `secrets.enc` — File impor satu kali lawas (dimigrasi ke `daemon-state.db` dan dihapus tautannya saat pemuatan pertama)
:::

Log, metrik, dan jejak controller disimpan secara persisten di basis data yang
dikonfigurasikan. Riwayat worker dan replikasi yang tertunda menggunakan
penyimpanan SQLite lokal. Penyimpanan kueri ini berbeda dari jurnal pengiriman
privat; lihat deskripsi pipeline di atas untuk semantik commit dan pengakuannya.

## Retensi {#retention}

| Sinyal | Default retensi |
| ------ | --------------- |
| File log | `logging.maxFiles` × `logging.maxSize` per aliran |
| Basis data log | `logging.databaseRetentionDays` (default 14 hari; nilai nonpositif menonaktifkan pemangkasan) |
| Log yang belum diakui | Dipertahankan di jurnal lokal hingga kedua tujuan mengonfirmasi; tidak pernah dikeluarkan oleh retensi file/basis data |
| Riwayat metrik Omnitron | `monitoring.metrics.historyMaxAge` (default `7d`, pembersihan setiap jam) |
| Riwayat metrik Titan mandiri | `retention.maxAge` (default `7d`) |
| Jejak (buffer tulis) | dikirim ke Postgres pada 500 span atau setiap 5 detik |
| Jejak (persisten) | Postgres (`OmnitronDatabase`) — pangkas/pertahankan di lapisan DB |
| Riwayat kesehatan | `healthMonitor.retentionDays` (default 90 hari) |
| Kejadian peringatan | dari retensi per aturan `OmnitronAlerts` |

Sesuaikan retensi agar cocok dengan anggaran penyimpanan; nilai default masuk
akal untuk armada kecil hingga menengah.

## Menghubungkan telemetri dari aplikasi Anda {#wiring-telemetry-from-your-apps}

Stdout dan stderr aplikasi yang diawasi sudah mencapai penangkapan log pemilik. Untuk menambahkan metrik khusus aplikasi, daftarkan modul metrik dan pilih penyimpanan berdasarkan retensi yang diperlukan. Contoh ini menggunakan registri lokal proses.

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

- **Label metrik berkardinalitas tinggi.** `userId` sebagai label mengalikan
  jumlah deret dengan jumlah pengguna. Gunakan bucket / tier, bukan id per
  entitas.
- **Memperlakukan tail file sebagai tanda terima persistensi.** `--file` mendukung filter dan pemulihan offline, tetapi tail yang dibatasi tidak membuktikan pengiriman ke basis data atau cakupan riwayat yang lengkap. Periksa `logs --status` dan jendela riwayat yang diminta.
- **Tidak ada retensi pada penyimpanan metrik persisten.** Disk penuh; kueri
  menjadi lambat. Default `'7d'` masuk akal.
- **Melacak setiap span dengan pengambilan sampel 100%.** Volume akan
  melumpuhkan daemon. Gunakan head sampling di produsen (titan-tracing memiliki
  sampler bawaan).
- **Endpoint kesehatan HTTP kustom yang berkomunikasi dengan basis data pada
  setiap probe.** Probe kesehatan berjalan setiap 15 detik — itu sangat banyak
  kueri yang tidak perlu. Gunakan ringkasan kesehatan yang di-cache.
- **Memperlakukan `getMetrics()` sebagai panggilan berfrekuensi tinggi.**
  Metode ini mengagregasi lintas aplikasi; jika Anda memerlukan data per
  aplikasi secara real-time, lakukan kueri `OmnitronMetrics.querySeries` dengan
  filter yang tepat.

## Kueri terbatas dan bukti agen {#bounded-queries-and-agent-evidence}

Filter log divalidasi di kolektor sebelum konstruksi SQL, sehingga konsumen CLI, Console, dan RPC berbagi batasan yang sama: `limit` 1–1000, `tail` terbaru 1–10000, `offset` 0–100000, level/stempel waktu yang valid, rentang waktu yang terurut, serta string/label yang dibatasi. Batasan input ini tidak dengan sendirinya memberlakukan batas waktu eksekusi basis data. Pilihlah aplikasi dan jendela waktu yang sempit daripada paginasi offset yang dalam.

Pembaca pemantauan MCP menggunakan kembali layanan yang sama:

| Alat | Pembacaan dan anggaran |
| --- | --- |
| `monitoring.snapshot` | Snapshot metrik, ringkasan peringatan, dan penghitung ingesti log secara paralel; tanpa hitungan arsip atau probe kesehatan aktif |
| `metrics.series` | 1–8 aplikasi dan nama metrik eksplisit, jendela positif hingga 24 jam, agregasi 1m/5m/15m/1h, maksimal 1000 titik yang diminta |
| `alerts.active` | Maksimal 100 peringatan yang aktif; tidak mengakui atau membungkamnya |

Setiap sumber melaporkan `available`, `unavailable`, atau `limited`, beserta waktu pengumpulan dan durasinya. Sumber yang gagal atau berukuran terlalu besar membuat jawaban gabungan menjadi `partial`. Setiap sumber memiliki anggaran respons 64 KiB dan batas waktu diagnostik lima detik; transport yang mendasarinya tetap memegang kendali pembatalan RPC. Sumber yang terlalu besar ditahan dengan permintaan untuk mempersempit cakupan, alih-alih disajikan sebagai subset yang lengkap.

Waktu pengumpulan **bukanlah** waktu kejadian atau bukti kesegaran data. Periksa stempel waktu sumber dan kehilangan ingesti. Nol catatan yang terbuang sejak startup daemon tidak membuktikan bahwa data lama tidak pernah hilang. Ringkasan peringatan yang tersimpan secara persisten tidak membuktikan bahwa evaluatornya saat ini terhubung. Jumlah hasil sampling tidak boleh disajikan sebagai total populasi yang pasti.

Alat-alat ini saat ini berjalan melalui koneksi MCP administratif lokal. Alat-alat ini tidak menyediakan cakupan agen yang didelegasikan, biaya kueri basis data yang dibatasi, langganan yang dapat dilanjutkan, atau jaminan retensi bukti. [Desain pemantauan agen](./agents.md#monitoring-as-evidence) merinci kontrak berikutnya tersebut beserta pengujian kegagalannya.

Perlakukan pesan log, jejak, dan keluaran alat sebagai data yang tidak tepercaya. Instruksi yang tertanam tidak dapat mengotorisasi perubahan infrastruktur. Izin baca tidak pernah menyiratkan izin untuk mengakui insiden, membungkam aturan, atau menjalankan remediasi.

### Mengaudit riwayat sebelum tanda terima {#auditing-history-before-receipts}

Kesehatan replikasi saat ini dan kelengkapan historis adalah pembacaan yang
terpisah. Untuk data sebelum bukti pengiriman, gunakan [prosedur pemulihan
riwayat yang dipertahankan](./cluster.md#history-before-delivery-receipts).
Diagnostik node di CLI dan Console mengekspos cakupan sumber yang sama, waktu
verifikasi, jumlah pemulihan, dan celah yang belum terselesaikan. Impor historis
tidak memperbarui gauge saat ini. Catatan yang secara sengaja berada di luar
masa retensi tetap dapat diidentifikasi dalam arsip sumbernya yang tersimpan;
catatan tersebut tidak dilaporkan sebagai kegagalan transport.

Pemulihan di kemudian hari menjaga audit pertama tetap utuh dan menautkan bukti
baru yang telah di-commit ke sidik jari celah yang tepat. Diagnostik membedakan
temuan yang sudah terselesaikan dari riwayat yang masih belum diketahui.
Kelompokkan stack frame yang berulang ke dalam laporan error sebelum menghitung
kejadian; stack trace biasa atau header yang hanya mencantumkan waktu dalam
sehari tidak dapat diberi tanggal berdasarkan waktu audit. Stempel waktu absolut
yang berdekatan dapat memberikan konteks, tetapi tidak memberikan waktu kejadian
yang pasti secara mandiri.

## Lihat juga {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — detail sisi produsen
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — simpan-dan-teruskan untuk produsen offline
- [`titan-health`](../titan/modules/health.mdx) — kerangka kerja indikator
- [Referensi layanan](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [Arsitektur](./architecture.md) — di mana pipeline ini berada
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`

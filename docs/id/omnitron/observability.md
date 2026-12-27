---
sidebar_position: 10
id: "id/omnitron/observability"
slug: "/id/docs/omnitron/observability"
title: "Observabilitas"
description: "Bagaimana log, metrik, jejak, dan sinyal kesehatan mengalir melalui Omnitron."
locale: "id"
canonicalId: "omnitron/observability"
canonicalSha256: "1ee6f375fafaf858"
---

# Observabilitas {#observability}

Aplikasi yang disupervisi dapat memancarkan sinyal log, metrik, jejak, dan kesehatan melalui Titan dan Omnitron. Sinyal yang tersedia bergantung pada modul aplikasi, instrumentasi, dan penyimpanan yang dikonfigurasi. Daemon yang berjalan tidak berarti instrumentasi sudah lengkap. Konfigurasi dasar tidak memerlukan deployment Prometheus, Loki, atau Tempo yang terpisah.

Halaman ini menjelaskan pipeline tersebut secara menyeluruh sehingga Anda mengetahui
pengaturan mana yang harus diubah dan penyimpanan mana yang perlu diperiksa ketika terjadi
masalah.

Diverifikasi terhadap `apps/omnitron/src/{observability,monitoring,services}/`.

## Empat pipeline {#the-four-pipelines}

| Sinyal | Pemilik | Penyimpanan | Eksposur |
| ------ | ------- | ----------- | -------- |
| **Log** | Tangkapan Titan PM + `LogManager` + `LogCollectorService` | Jurnal pengiriman SQLite privat; file per aplikasi; PostgreSQL/SQLite `logs` | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Metrik** | `MetricsBridge`, penyimpanan Titan, dan `OmnitronSync` | PostgreSQL pada controller, riwayat SQLite dan outbox pada worker | CLI dan Console melakukan kueri `OmnitronMetrics` |
| **Jejak** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), dengan penyangga tulis (write-buffered) | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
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

Titan PM memasang penangkapan output sebelum kesiapan, termasuk untuk worker yang digantikan oleh sebuah pool. Satu pembaca UTF-8 menangani setiap pipe dari saat spawn hingga EOF. Inisialisasi yang gagal tidak mengharuskan keberadaan `WorkerHandle` sebelum output mencapai penyimpanan. Stdout dan stderr dari instans proses yang berbeda dirangkai secara terpisah. Rekaman kanonis yang sama menyuplai file, basis data, dan replikasi.

File pengiriman lokal adalah `data/application-logs.sqlite` dan `data/backend-logs.sqlite` di bawah direktori penyimpanan Omnitron yang dikonfigurasi. Keduanya menggunakan SQLite WAL dengan `synchronous=FULL` dan izin privat. Pesan yang tertunda dan rekaman yang sudah difinalisasi tetap bertahan saat terjadi penggantian proses. Tidak ada penggusuran tertua-lebih-dulu yang diterapkan pada log yang belum dikonfirmasi. Pemulihan memeriksa identitas boot host dan awal proses penulis, bukan sekadar PID-nya. Pemulihan meninjau kembali rekaman yang belum selesai secara berkala, sehingga backend sebelumnya yang mati setelah handoff tidak menelantarkan rekaman tersebut hingga restart berikutnya. Jika masa hidup penulis asli tidak dapat diverifikasi, byte tersebut tetap tertunda dengan diagnostik eksplisit; byte tersebut tidak difinalisasi selama penulis mungkin masih merangkainya. Di macOS, semua pembaca proses menggunakan UUID sesi boot dan stempel waktu kelahiran yang ditangkap secara eksplisit dalam UTC. Stempel waktu warisan tidak mempertahankan zona waktunya: perenderan yang berubah atau identitas campuran warisan/UTC tidak membuktikan bahwa penulis telah keluar. Byte yang belum selesai tetap tertunda hingga penghentian asli atau perubahan boot host yang terverifikasi teramati. Jika penangkapan tidak dapat menulis jurnalnya, pipe dijeda dan frame yang sama dicoba ulang. Pantau ketersediaan penyimpanan: tekanan balik (backpressure) pada akhirnya dapat memblokir aplikasi yang terus menulis ke pipe yang penuh.

Respons basis data dikonfirmasi hanya setelah transaksi yang melingkupinya di-commit. Konfirmasi PostgreSQL memerlukan `synchronous_commit=on`, `fsync=on`, `full_page_writes=on`, dan tabel `logs` yang tercatat dalam log. SQLite persisten memerlukan WAL dengan `FULL`/`EXTRA`, atau jurnal rollback disk dengan `EXTRA`. Baris lokal slave dan outbox replikasi berbagi satu transaksi. Percobaan ulang mempertahankan ID asli; konten yang bertentangan di bawah ID yang sudah ada dipertahankan dan dilaporkan, tidak pernah ditimpa.

Kegagalan basis data dan outbox menggunakan pemformat diagnostik terbatas milik Titan, termasuk kegagalan koneksi yang mendasari suatu `AggregateError` dengan pesan kosong. Bentuk kredensial yang umum disunting (redacted). Konfirmasi yang gagal menolak pengurasan (drain) saat ini dan mempertahankan rekaman yang sama untuk dicoba ulang nanti; hal ini tidak langsung melakukan perulangan saat konfirmasi owner atau shutdown. Status ingesti CLI dan Console menggunakan pembacaan yang sama serta menampilkan kegagalan ingesti, jurnal lokal, dan jurnal owner secara terpisah. Error kosong yang dilaporkan oleh backend yang lebih lama tetap dianggap sebagai kegagalan, dengan pemberitahuan eksplisit bahwa detailnya tidak tersedia.

Proyeksi file memiliki konfirmasinya sendiri. Sebelum menambahkan di akhir file (append), jurnal mencatat identitas file dan offset aslinya. Setelah crash, byte lengkap yang cocok diterima satu kali; penambahan parsial yang terbukti diputar ulang dari offset tersebut. Byte yang tidak terkait atau telah diganti menyebabkan diagnostik dan tetap utuh. Rotasi dan kompresi diserialisasikan bersama operasi append. Retensi file dapat menghapus arsip historis yang telah dikonfirmasi sesuai dengan `maxSize`/`maxFiles`; hal ini tidak menggusur rekaman pengiriman yang tertunda.

### Waktu dan pesan multibaris {#time-and-multiline-messages}

- Pesan terstruktur mempertahankan stempel waktu yang disertakan. PostgreSQL menyimpan mikrodetik; stempel waktu asli juga bertahan dalam metadata penangkapan. Pengurutan tidak pernah mengarang detik pecahan. Urutan penangkapan dan ID stabil terpisah dari waktu kejadian.
- Pesan tidak terstruktur membawa waktu pembacaan pertama dari pipe milik proses induk. Itu adalah waktu penangkapan, bukan bukti kapan proses anak menghasilkan teks tersebut. Detail rekaman mengidentifikasi waktu `reported`, `captured`, `inferred`, atau `observed` warisan.
- Baris JSON mendefinisikan batas yang eksplisit. Lanjutan yang diindentasi dan stderr tidak terstruktur yang berurutan dirangkai per proses/aliran hingga batas terstruktur berikutnya atau 100 ms waktu diam. Output teks biasa sembarangan tidak memiliki protokol batas pesan universal; gunakan JSON terstruktur yang dipisahkan baris baru untuk batas yang didefinisikan secara tepat oleh aplikasi.
- Rekaman multibaris yang tertunda dicatat ke jurnal sebelum dianggap diterima. Owner yang terganggu meninggalkan byte tersebut dalam keadaan dapat dipulihkan. Baris fisik di atas 256 KiB menggunakan fragmen tertaut; rekaman multibaris berukuran besar mempertahankan referensi kelanjutan. Batas fragmen adalah metadata eksplisit, bukan teks yang dibuang.
- Header rapi yang hanya berisi waktu dalam sehari memerlukan inferensi tanggal. Output historis tanpa tanggal tetap tidak pasti; implementasi ini tidak menciptakan stempel waktu secara retroaktif untuk file lama.

### File dan kegagalan startup {#files-and-startup-failures}

Aplikasi mandiri menulis ke `logs/{app}/app.log`; aplikasi proyek menulis ke `projects/{project}/{stack}/logs/{app}/app.log`. Rekaman error dan fatal juga masuk ke `error.log`. File JSON menyertakan metadata penangkapan `_omnitron`. Daemon menulis ke `logs/omnitron.log`. Nilai bawaan tetap `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true`; penimpaan per aplikasi menggunakan `observability.logging`.

Penjaga entri asli (native entry guard) mencakup impor dan inisialisasi sebelum Titan tersedia. Mereka melaporkan satu kegagalan terstruktur secara sinkron dengan waktu UTC, ID, komponen, dan stack ke stderr, serta menyimpan file sumber privat di bawah `$OMNITRON_HOME/data/startup-failures`. Backend berikutnya yang berfungsi mengimpor file-file tersebut melalui jurnal tahannya dengan checkpoint impor atomik. Startup berulang tidak menduplikasi baris tersebut. Simpan file sumber ini sebagai bukti; kegagalan penyimpanan tetap dapat menjadikan stderr sebagai tujuan akhir yang tersedia.

Tail di dalam memori adalah tampilan praktis yang terbatas. Riwayat basis data, pengiriman tertunda yang tahan lama, dan file yang dirotasi memiliki retensi serta ketersediaan yang berbeda; jendela langsung yang penuh bukanlah bukti bahwa tidak ada rekaman lain.

Proyeksi file selama `LogManager.dispose()` memiliki batas waktu bawaan lima detik,
yang dapat dikonfigurasi melalui `LogManagerConfig.shutdownProjectionTimeoutMs`. Rekaman yang sedang berjalan
diselesaikan sebelum jurnal ditutup; rekaman berikutnya ditangguhkan ketika batas
waktu habis. Ini membatasi pengurasan backlog, bukan panggilan I/O sistem operasi yang
macet. Rekaman yang ditangguhkan dan niat append tetap berada di SQLite dan diputar
ulang setelah start berikutnya dengan ID dan offset yang sama. Pemanggil disposal yang berjalan bersamaan menunggu
penyelesaian yang sama. Hal ini mencegah backlog file turunan yang besar menahan
tanda terima shutdown owner tanpa batas waktu; hal ini tidak membuang atau mengonfirmasi rekaman yang belum
ditulis. Pemanggilan `flush()` eksplisit di luar disposal tetap menunggu proyeksi file.

### Jurnal owner dan supervisor {#owner-and-supervisor-journals}

Owner eksekusi residen memiliki pool worker bahkan ketika backend diganti.
Stdout terstrukturnya mencakup alasan penggantian worker (`max_lifetime`,
`request_count`, `memory_limit`, `memory_warning`) dan penghentian proses. Menyimpan
stderr saja akan menghilangkan event ini, termasuk error yang dipancarkan oleh logger JSON.

Job launchd yang dihasilkan mempertahankan baik stdout maupun stderr. Dalam mode residen,
owner menulis ke `$OMNITRON_HOME/execution/owner-service.log` dan guardian backend
ke `$OMNITRON_HOME/execution/supervisor.log` (di bawah direktori eksekusi yang
dikonfigurasi jika ditimpa). Perenderan unit secara terprogram dapat menetapkan
`stdoutLog` terpisah; jika tidak, kedua aliran berbagi `stderrLog`. Path yang dibuang,
relatif, dan mengandung karakter kontrol ditolak. Unit systemd yang dihasilkan secara
eksplisit merutekan kedua aliran ke jurnal:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Jurnal supervisor asli ini terpisah dari arsip log aplikasi
dan kebijakan retensinya. Terapkan retensi jurnal host atau rotasi file pada jurnal tersebut.
Mengedit unit yang sudah terpasang tidak menghubungkan ulang deskriptor file dari proses yang sedang berjalan.
Tinjau definisi lama dan baru, pertahankan runtime asli dan konfigurasi privat,
lalu jadwalkan restart owner yang terkendali; langkah ini me-restart aplikasi milik
owner. Handoff khusus backend membiarkan pencatatan log owner tidak berubah. Rekaman
yang sudah dibuang oleh unit yang lebih lama tidak dapat direkonstruksi.

### RPC `OmnitronLogs` {#omnitronlogs-rpc}

| Metode | Efek |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filter & kembalikan entri (catatan: filter teks lengkap adalah `search`, bukan `grep`; paginasi dengan `limit`/`offset`) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Kembalikan `tail` entri terakhir (bawaan 100) dalam urutan kronologis — lakukan polling untuk tailing mendekati waktu nyata |
| `getLogStats()` | Jumlah tersimpan yang tepat dan rentang arsip; kueri analitik, bukan pemeriksaan kesehatan berkala (polling) |
| `getIngestionStats()` | Kapabilitas penangkapan, rekaman/byte tertunda yang tahan lama, error owner, commit DB terakhir yang dikonfirmasi, dan kegagalan tulis terakhir; ringan untuk di-poll |

`streamLogs` adalah panggilan "entri terbaru" yang ramah polling alih-alih
langganan push. `since` menyertakan batas stempel waktunya; lakukan deduplikasi berdasarkan ID baris. Respons dibatasi oleh `tail`, jadi gunakan `queryLogs` untuk memeriksa jendela historis lengkap atau lonjakan yang lebih besar daripada tail langsung.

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

`lastCommitAt` adalah commit basis data yang berhasil, bukan stempel waktu event terbaru. `journal.pending` mencakup rekaman yang menunggu pengiriman, dan `journal.assembling` mengidentifikasi pesan yang masih digabungkan. `ownerPending` adalah backlog owner yang teramati. `lastError`, `ownerError`, dan error jurnal menjelaskan kegagalan; angka nol pada backend yang tidak tersedia atau lebih lama tidak pernah dijadikan pengganti bukti. Penghitung mendeskripsikan masa hidup kolektor ini, bukan bukti bahwa data historis tidak pernah hilang.

`capture: legacy-owner` secara eksplisit berarti owner yang sedang berjalan tidak memiliki protokol tahan lama. Pembaruan khusus backend tidak dapat memperbaiki pemotongan lama, backlog event yang volatil, atau stempel waktu pipe yang hilang. Memperbarui owner memerlukan restart aplikasi yang disetujui. Jangan gunakan backend warisan dengan owner baru sebagai rollback diam-diam: pulihkan pasangan owner/backend yang cocok, dengan mempertahankan semua jurnal.

Sebelum mengganti owner warisan, simpan pasangan rilis owner/backend yang tepat,
konfigurasi supervisi, inventaris aplikasi, konfigurasi restart, dan cadangan
SQLite online. Siapkan kandidat dan rollback dengan closure dependensi yang sama.
Sebelum menghentikan aplikasi, baca deklarasi bootstrap mereka dalam proses terisolasi
menggunakan kandidat, executable Node host yang sebenarnya serta argumen preload, dan
direktori kerja daemon. Pemeriksaan impor paket saja tidak menguji
pemuatan proses anak. Preload kerangka kerja harus dapat diselesaikan dari runtime yang terpasang
bahkan ketika daemon mengubah direktori kerjanya; pertahankan direktori yang dilihat
oleh definisi aplikasi.
Kuras aplikasi secara baik-baik, hentikan kedua supervisor, ganti owner dan backend
sebagai satu pasangan yang telah ditinjau, lalu pulihkan inventaris yang disimpan dan status pantauan. Restart owner
tidak dapat mentransfer pipe dan thread worker yang ada; langkah ini memerlukan jendela
pemeliharaan aplikasi yang terkendali bahkan ketika handoff backend biasa berlangsung mulus.

Terima transisi hanya setelah CLI dan Console melaporkan penangkapan yang tahan lama, basis data
memiliki commit yang terkonfirmasi, tidak ada error owner/jurnal, dan rekaman yang tertunda telah
dikonfirmasi. Verifikasi kesehatan aplikasi, progres RPC/replikasi, dan identitas
eksperimen yang tidak dapat diubah sebagai pemeriksaan terpisah. Proses yang berjalan saja tidak cukup.
Rollback memulihkan pasangan rilis dan konfigurasi supervisi yang disimpan, dengan mempertahankan
semua data saat ini dan jurnal pengiriman; jangan pulihkan snapshot basis data lama di atas
penulisan yang lebih baru. Rekaman historis tanpa bukti penangkapan asli mempertahankan keterbatasan
tersebut setelah peningkatan versi; stempel waktu aslinya tidak dapat direkonstruksi dengan
memberi label ulang.


Baris log ringkas menampilkan waktu event; metadata yang diperluas mencakup ID penangkapan, proses, aliran, urutan, stempel waktu lengkap, dan basis waktu. JSON CLI menyertakan metadata yang sama. `LogEntryDto.timestamp` tetap dalam milidetik epoch demi kompatibilitas; gunakan metadata untuk memeriksa presisi pecahan aslinya.

## Metrik {#metrics}

### Alur {#flow}

Daemon mengumpulkan observasi proses melalui Titan. Sampel worker masuk ke riwayat lokal dan outbox replikasi dalam satu transaksi SQLite. Controller menarik entri yang tertunda dan menulis riwayat hasilnya ke PostgreSQL. CLI dan Console membaca diagnostik penyimpanan yang sama. Lihat [alur data metrik](./architecture.md#data-flow--metrics-aggregation).

### Persistensi dan konfirmasi metrik {#metric-persistence-and-confirmation}

Riwayat metrik daemon menggunakan adaptor SQL Titan: PostgreSQL pada master dan SQLite pada daemon slave yang telah diperbarui. Kueri riwayat Console, diagnostik CLI, dan indikator kesehatan `metrics-storage` merujuk pada penyimpanan yang sama tersebut. Tidak ada tabel metrik kedua yang hanya dapat ditulis (write-only) yang dipelihara.

- Panggilan pengumpulan lokal mengantrekan pengukuran. `flush()` mengonfirmasi bahwa penyimpanan yang dipilih telah menyelesaikan penulisan yang diantrekan; `recordDurable()` mengembalikan tanda terima commit persisten atau menolak.
- Slave melakukan commit setiap metrik dan entri outbox replikasinya secara atomik. Antrean yang tertunda tetap bertahan melewati penggantian daemon dan penyambungan ulang basis data.
- Master melakukan commit metrik yang diterima dan hasil `sync_ingested` secara atomik. Respons yang hilang membiarkan entri sumber yang sama tetap tertunda; pemutaran ulang (replay) mengembalikan hasil yang sudah ada tanpa menulis metrik dua kali.
- Timestamp sampel asli dan label node sumber tetap bertahan selama transport. Registri Prometheus langsung diperbarui setelah commit dan bukan merupakan basis data riwayat.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

Perintah pertama menyertakan `storage.status` serta ringkasan/detail yang sama seperti yang ditampilkan di halaman Metrik Console. Baik CLI maupun Console menafsirkan `MetricsStorageStatus` melalui `metricsStorageReading(status, now?)` dari `@omnitron-dev/omnitron/metrics-storage-reading`, yang mengembalikan `{ severity, summary, detail }`. Fungsi ini membedakan penyimpanan persisten, volatil, dan tidak diketahui, sampel/byte yang diantrekan, penulisan yang selesai, galat, kegagalan retensi (termasuk pass vacuum/WAL/time-budget PostgreSQL yang ditunda), dan kehilangan yang diketahui. Penghitung pengumpulan/penulisan menggambarkan instans MetricsService saat ini, termasuk percobaan ulang yang telah dikonfirmasi. Riwayat yang diimpor dan commit replikasi masuk memiliki buktinya sendiri; penghitung tanda terima replikasi mempertahankan epoch pelacakannya di disk. Panggilan RPC yang berhasil atau antrean yang kosong tidak menggantikan konfirmasi basis data.

Migrasi `015_persistent_metrics` membuat tabel `metrics_samples` Titan dan indeksnya melalui siklus hidup migrasi berbasis Kysera yang ada di Omnitron. Untuk backend residen, siapkan/terapkan transisi skema aditif yang telah ditinjau sebelum serah terima; pertahankan runtime rollback dan tanda terimanya yang persis sama. Jangan menjalankan down migration untuk mengembalikan backend. Pembaruan slave menggunakan penginisialisasi skema SQLite lokal. Aplikasi tidak memerlukan dependensi Kysera secara langsung.

Tanda terima lama yang belum terverifikasi tetap disimpan sebagai bukti historis. Peningkatan versi (upgrade) tidak dapat mensertifikasinya. `omnitron --json node reconcile <node>` membandingkan payload metrik yang tersimpan dengan basis data; `--restore` secara eksplisit memperbaiki sampel yang hilang dan mencatat bukti commit baru. Klaim asli tetap tidak berubah. Console dan CLI menampilkan verifikasi/pemulihan selanjutnya secara terpisah; lihat [batas rekonsiliasi dan pemulihan](./cluster.md#reconcile-historical-metric-receipts). Pembaruan master langsung meningkatkan konfirmasi untuk pengiriman baru; produser polling sumber baru beralih ke outbox atomik setelah backend-nya diperbarui.

Buffer pengumpulan biasa memiliki batas dan bersifat volatil sebelum commit. Nilai default-nya adalah 50.000 sampel / 16 MiB; luapan (overflow) dilaporkan dan tidak pernah diakui sebagai tersimpan secara persisten. Riwayat grafik menggunakan `monitoring.metrics.historyMaxAge` (default `7d`), yang diteruskan ke kebijakan retensi Titan. Misalnya, `historyMaxAge: '24h'` menyimpan satu hari. Field numerik lawas `monitoring.metrics.retention` tidak mengontrol riwayat SQL. Pemangkasan riwayat grafik dan pemangkasan entri replikasi yang telah terkirim adalah operasi yang terpisah. Lihat [kontrak metrik Titan](../titan/modules/metrics.mdx) untuk panggilan tahan lama (durable), pengaturan basis data, anggaran kueri, dan adaptor penyimpanan opsional.

### Sisi produsen — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` adalah bridge di dalam daemon yang:

- Menampung `MetricsService` yang digunakan bersama oleh layanan daemon.
- Mendorong metrik internal daemon (jumlah panggilan RPC, peristiwa supervisi aplikasi, hasil infra reconciler) ke penyimpanan dengan irama yang sama seperti metrik sisi aplikasi.
- Menghasilkan seri `omnitron_*` tingkat daemon bersama seri per-aplikasi.

### Metrik aplikasi dan replikasi worker {#application-metrics-and-worker-replication}

Impor `TitanMetricsModule` untuk instrumen khusus aplikasi. Registri aplikasi dalam memori menyimpan sampel di dalam proses tersebut. Konfigurasikan adaptor penyimpanan persisten saat aplikasi memerlukan riwayat tersimpan miliknya sendiri. [Panduan metrik Titan](../titan/modules/metrics.mdx) membahas perekaman, kueri, dan pengosongan (flushing) sampel.

Daemon mengambil sampel proses yang disupervisinya. Worker menulis sampel dan entri replikasi dalam satu transaksi SQLite. Controller menarik entri melalui mesh terautentikasi, melakukan commit bukti pengiriman, dan memberi konfirmasi ke sumber. Gunakan `omnitron --json metrics` dan diagnostik node untuk memeriksa persistensi dan backlog replikasi. Sumber yang lebih lama mungkin memiliki cakupan bukti yang berbeda.

### Sisi baca — `OmnitronMetrics` (dari `titan-metrics`) {#read-side--omnitronmetrics-from-titan-metrics}

Daemon mendaftarkan fasad `OmnitronMetricsRpcService` yang dilindungi peran di atas layanan metrik Titan. Webapp dan CLI menggunakan kontrak yang sama.

Lihat [dokumentasi titan-metrics](../titan/modules/metrics.mdx) untuk API lengkap — `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus`, dan operasi pemeliharaan terbatas.

### Endpoint scrape Prometheus — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` menjalankan server HTTP mandiri berukuran kecil *di samping* permukaan RPC, sehingga Prometheus yang sudah ada dapat melakukan scrape langsung ke daemon:

- `GET /metrics` → eksposisi Prometheus text/plain (`metrics.getPrometheusText()`, setelah menyegarkan gauge per-aplikasi).
- `GET /healthz` (dan `/health`) → `ok` untuk liveness probe.
- Lainnya → 404; non-GET → 405.

Port default-nya adalah `httpPort + 3` (≈ `9803`); endpoint ini melakukan bind ke **`127.0.0.1` secara default** sehingga penghitung agregat tidak terekspos ke seluruh jaringan. Untuk melakukan scrape dari jarak jauh, bind ke `0.0.0.0` **dan** atur token bearer (`authToken`) — `/metrics` kemudian mewajibkan `Authorization: Bearer <token>` (dibandingkan dengan waktu konstan); `/healthz` tetap bersifat publik. Melakukan bind non-loopback tanpa token akan mencatat peringatan keras.

Jadi, standar dasar "tidak perlu men-deploy Prometheus terpisah" tetap berlaku — namun jika Anda *memang* menjalankan Prometheus, ini adalah endpoint yang perlu Anda tuju, alih-alih jalur baca RPC.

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

Ini adalah snapshot kanonik "apa yang sedang digunakan oleh semuanya" — digunakan oleh tile ringkasan dasbor.

### CLI {#cli-1}

```bash
omnitron metrics                    # all apps
omnitron metrics api                # one app
omnitron --json metrics             # NDJSON
```

Untuk kueri deret waktu (`OmnitronMetrics.querySeries`), gunakan webapp — `OmnitronMetrics` adalah layanan yang di-host oleh daemon, sehingga tidak dapat dijangkau melalui `omnitron exec` (yang menargetkan layanan yang berjalan di dalam aplikasi terkelola).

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
| ------ | ---- |
| `ingestSpan(span)` | Mendorong satu span |
| `ingestBatch({spans})` | Mendorong banyak span |
| `getTrace({traceId})` | Satu trace (semua span-nya) |
| `queryTraces(filter)` | Memfilter berdasarkan layanan / op / durasi / tag / waktu |
| `getServiceMap()` | Grafik panggilan turunan `service_a → service_b` |

Penyimpanannya **berbasis Postgres**, bukan ring dalam memori: `TraceCollectorService` melakukan buffering penulisan span (mengosongkan ke `OmnitronDatabase` setiap kali buffer mencapai 500 span atau setiap 5 detik), dan `getTrace` / `queryTraces` / `getServiceMap` menjalankan kueri SQL terhadap tabel tersebut.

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

Tidak ada perintah `omnitron traces` khusus. `OmnitronTraces` adalah layanan RPC yang di-host oleh daemon, dan `omnitron exec` hanya menjangkau layanan *di dalam aplikasi terkelola* (merutekan berdasarkan nama aplikasi) — sehingga API trace dikonsumsi oleh halaman `/traces` pada webapp, bukan dari CLI.

## Kegagalan operasional {#operational-failures}

[Panduan diagnostik](./diagnostics.md) menjelaskan penangkapan kegagalan, status pemulihan di CLI dan Console, serta pengiriman opsional melalui notifikasi Titan. Indikator runtime melaporkan kegagalan daemon yang belum terselesaikan secara independen dari kesehatan proses aplikasi dan infrastruktur.

### Tata bahasa dan validasi aturan peringatan — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

Evaluasi daemon, formulir aturan Console, dan `omnitron doctor` berbagi satu modul tanpa dependensi, `@omnitron-dev/omnitron/alerts`, sehingga aturan yang tidak dapat di-parse oleh evaluator ditolak sebelum dibuat, alih-alih tetap tampak hijau secara diam-diam.

Lima bentuk ekspresi yang diterima (`ALERT_EXPRESSION_FORMS`, diringkas dalam `ALERT_EXPRESSION_HELP`) adalah:

| Bentuk ekspresi | Tipe aturan (`alertRuleTypeOf`) | Makna |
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

Teruskan `partial = true` ke `readAlertRuleFields(input, true)` saat memvalidasi pembaruan patch (`OmnitronAlerts.updateRule`) agar field yang dihilangkan tetap tidak ada.

### Hasil baris audit — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` dan tampilan Audit Console berbagi `@omnitron-dev/omnitron/audit-outcome` untuk mengklasifikasikan bagaimana suatu tindakan yang diaudit berakhir tanpa dependensi Node:

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` membaca `details.outcome` (`'ok' | 'partial' | 'failed'`) atau kembali ke `'failed'` ketika `action` diakhiri dengan `.failed` (mengembalikan `null` jika tidak ada yang tercatat). `outcomeReason` mengekstrak `details.notUp` untuk baris `'partial'` dan `details.error` / `details.message` untuk baris `'failed'` bersama kunci sumbernya sehingga pemanggil tidak mengulanginya pada field detail yang tersisa.

### Verifikasi pengiriman peringatan dari satu node {#alert-drill}

Dapatkah controller menampilkan insiden kritis dari worker jarak jauh? Seorang administrator dapat mengirim insiden bertanda **TEST** melalui mesh yang terdaftar. Tindakan ini menulis peristiwa nyata ke riwayat Peringatan (Alerts). Pilih satu node jarak jauh yang terdaftar dan gunakan ID lengkapnya.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Observasi | Hal yang dibuktikan |
| --- | --- |
| Tiket yang diterbitkan dan ID peristiwa | Worker mengantrekan pengujian. Pengiriman masih tertunda. |
| Bukti yang dikonfirmasi | Controller memverifikasi tanda terima yang tersimpan untuk peristiwa tersebut. |
| Entri riwayat terselesaikan yang cocok | Pengujian muncul di Peringatan terbaru controller untuk node tersebut, dengan waktu pemicuan dan penyelesaian asli. |

CLI memeriksa ketiga tahap tersebut. Jika waktu habis (timeout), simpan tiket yang dikembalikan beserta bukti apa pun. Periksa tiket tersebut dengan `OmnitronNodes.inspectAlertDrill` sebelum menerbitkan latihan lain. Perintah baru akan membuat insiden baru. Hasilnya mencakup riwayat Peringatan controller. Periksa saluran notifikasi eksternal secara terpisah.

Tambahkan `--reconnect` hanya selama jendela pemeliharaan dengan daemon yang sedang menganggur (idle). Opsi tersebut menyambungkan ulang tautan manajemen node yang dipilih sebelum pengiriman.

## Kesehatan {#health}

Dua tingkatan: **kesehatan aplikasi/infrastruktur** (pemeriksaan sesuai permintaan melalui `OmnitronHealth`) dan **kesehatan node** (ketersediaan lintas mesin). Di atas keduanya terdapat **indikator titan-health** yang merangkum status langsung untuk ringkasan `/health` milik daemon itu sendiri.

### `OmnitronHealth` — pemeriksaan aktif {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`, diekspos sebagai `OmnitronHealth`) menggabungkan kesehatan aplikasi dari orkestrator dengan pemeriksaan aktif HTTP/TCP. CLI, Console, dan alat agen membaca layanan bersama ini:

- **Kesehatan aplikasi** — pemeriksaan domain yang dikembalikan oleh worker yang diawasi. Pemeriksaan yang gagal atau RPC yang gagal tetap terlihat meskipun prosesnya sedang online.
- **Kesiapan yang dideklarasikan** — pengukuran kesiapan yang dikonfigurasi menggantikan endpoint HTTP yang diasumsikan ketika disediakan oleh aplikasi.
- **HTTP** — GET `/health` pada port aplikasi yang dipublikasikan; mengharapkan HTTP 200.
- **TCP** — terhubung ke port yang dipublikasikan dari layanan infrastruktur yang dideklarasikan.
- **Keaktifan proses** — dilaporkan secara terpisah; tidak menimpa pemeriksaan yang gagal.

Hook kesehatan harus mengembalikan `{ status, checks: [{ name, status, message }] }`. Field `details` kustom bukan bagian dari kontrak ini: letakkan alasan yang dapat ditindaklanjuti di dalam `message` milik pemeriksaan. Hook yang hanya mengembalikan hasil degraded atau unhealthy tetap menyebabkan laporan agregat gagal. `omnitron --json health-check [app]` mengembalikan pemeriksaan yang sama dengan kode keluar bukan nol untuk laporan unhealthy atau degraded.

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

`apps/omnitron/src/monitoring/app-health.indicator.ts` adalah indikator titan-health (bernama `'apps'`) — **bukan** pemeriksa jaringan. Indikator ini membaca `orchestrator.list()` dan menilai berdasarkan *status proses*: `healthy` ketika semua aplikasi terkelola sedang online, `degraded` ketika sebagian mengalami crash/error, `unhealthy` ketika aplikasi `critical` sedang mati. Ini memasok ringkasan `/health` teragregasi milik daemon, bukan jalur pemeriksaan HTTP/TCP per aplikasi di atas.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` adalah padanan infrastrukturnya (bernama `'docker'`). Indikator ini membaca `InfrastructureService.getState()` dan mengagregasi `status` / `health` yang dilaporkan oleh setiap kontainer terkelola — indikator ini tidak menjalankan healthcheck Docker sendiri atau beralih ke pemeriksaan TCP; ia hanya melaporkan status yang di-cache oleh layanan infrastruktur.

### RPC `OmnitronHealth` {#omnitronhealth-rpc}

| Metode | Efek |
| ------ | ---- |
| `checkApp({appName, port?})` | Memeriksa satu aplikasi sesuai permintaan |
| `checkApps()` | Memeriksa setiap aplikasi |
| `checkInfrastructure()` | Memeriksa setiap kontainer infrastruktur |
| `checkAll()` | Laporan kesehatan platform lengkap |

### Kesehatan `OmnitronNodes` (lintas mesin) {#omnitronnodes-health-cross-machine}

Untuk node armada (yang terdaftar di `OmnitronNodes`), **health-monitor** berjalan secara terpisah:

| Parameter | Bawaan |
| --------- | ------ |
| `intervalMs` | `60_000` (1/menit) |
| `concurrency` | `20` |
| `offlineTimeoutMs` | `90_000` |
| `pingEnabled` | `true` (ICMP) |
| `pingTimeout` | `5_000` |
| `sshTimeout` | `10_000` |
| `omnitronCheckTimeout` | `15_000` |
| `retentionDays` | `90` |
| `uptimeIntervalMs` | `86_400_000` (24 jam per segmen bilah uptime) |

Riwayat per node disimpan selama 90 hari dan ditampilkan sebagai **bilah uptime** hijau/kuning/merah di webapp.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## Merangkum semuanya — apa yang disimpan oleh daemon {#putting-it-together--what-the-daemon-stores}

Direktori penyimpanan bawaan adalah `~/.omnitron/`; `OMNITRON_HOME` dan pengaturan penyimpanan eksplisit dapat memindahkannya. Berkas-berkas pilihan ditampilkan di bawah ini. Nama aplikasi dan nama arsip yang dirotasi bergantung pada stack yang terdaftar serta pengaturan retensi.

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — Registri lokal, maksud eksekusi, dan status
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
- `secrets.enc` — Rahasia penyedia berkas terenkripsi
:::

Log, metrik, dan trace controller disimpan di basis data yang dikonfigurasi. Riwayat worker dan replikasi tertunda menggunakan penyimpanan SQLite lokal. Penyimpanan kueri ini terpisah dari jurnal pengiriman privat; lihat deskripsi pipeline di atas untuk semantik commit dan pengakuannya.

## Retensi {#retention}

| Sinyal | Retensi bawaan |
| ------ | -------------- |
| Berkas log | `logging.maxFiles` × `logging.maxSize` per aliran |
| Basis data log | `logging.databaseRetentionDays` (bawaan 14 hari; nilai nonpositif menonaktifkan pemangkasan) |
| Log yang belum diakui | Disimpan di jurnal lokal hingga kedua tujuan mengonfirmasi; tidak pernah dihapus oleh retensi berkas/basis data |
| Riwayat metrik Omnitron | `monitoring.metrics.historyMaxAge` (bawaan `7d`, pembersihan setiap jam) |
| Riwayat metrik Titan mandiri | `retention.maxAge` (bawaan `7d`) |
| Trace (buffer tulis) | dikirim ke Postgres pada 500 span atau setiap 5 dtk |
| Trace (persisten) | Postgres (`OmnitronDatabase`) — pangkas/pertahankan di lapisan DB |
| Riwayat kesehatan | `healthMonitor.retentionDays` (bawaan 90 hari) |
| Kejadian peringatan | dari retensi per aturan `OmnitronAlerts` |

Sesuaikan retensi agar cocok dengan anggaran penyimpanan; nilai bawaan sudah memadai untuk armada kecil hingga menengah.

## Menghubungkan telemetri dari aplikasi Anda {#wiring-telemetry-from-your-apps}

Stdout dan stderr dari aplikasi yang diawasi sudah mencapai penangkapan log pemilik. Untuk menambahkan metrik khusus aplikasi, daftarkan modul metrik dan pilih penyimpanan berdasarkan retensi yang dibutuhkan. Contoh ini menggunakan registri lokal proses.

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

- **Label metrik berkardinalitas tinggi.** `userId` sebagai label mengalikan jumlah seri dengan jumlah pengguna. Gunakan bucket / tingkatan, bukan id per entitas.
- **Memperlakukan tail berkas sebagai tanda terima persistensi.** `--file` mendukung filter dan pemulihan offline, tetapi tail terbatas tidak membuktikan pengiriman ke basis data atau cakupan riwayat yang lengkap. Periksa `logs --status` dan jendela riwayat yang diminta.
- **Tidak ada retensi pada penyimpanan metrik persisten.** Disk penuh; kueri menjadi lambat. Nilai bawaan `'7d'` sudah memadai.
- **Melakukan tracing pada setiap span dengan sampling 100%.** Volume akan melumpuhkan daemon. Gunakan head sampling di sisi produser (titan-tracing memiliki sampler bawaan).
- **Endpoint kesehatan HTTP kustom yang mengakses basis data pada setiap pemeriksaan.** Pemeriksaan kesehatan berjalan setiap 15 dtk — itu menghasilkan banyak kueri yang tidak perlu. Gunakan ringkasan kesehatan yang di-cache.
- **Memperlakukan `getMetrics()` sebagai panggilan berfrekuensi tinggi.** Panggilan ini mengagregasi lintas aplikasi; jika Anda memerlukan data per aplikasi secara waktu nyata, lakukan kueri `OmnitronMetrics.querySeries` dengan filter yang tepat.

## Kueri terbatas dan bukti agen {#bounded-queries-and-agent-evidence}

Filter log divalidasi di kolektor sebelum konstruksi SQL, sehingga konsumen CLI, Console, dan RPC berbagi batasan yang sama: `limit` 1–1000, `tail` terbaru 1–10000, `offset` 0–100000, level/stempel waktu yang valid, rentang waktu berurutan, dan string/label yang dibatasi. Batasan input ini tidak dengan sendirinya memberlakukan tenggat eksekusi basis data. Lebih baik gunakan jendela aplikasi dan waktu yang sempit daripada paginasi offset yang dalam.

Pembaca pemantauan MCP menggunakan kembali layanan yang sama:

| Alat | Pembacaan dan anggaran |
| --- | --- |
| `monitoring.snapshot` | Snapshot metrik, ringkasan peringatan, dan penghitung ingesti log secara paralel; tanpa jumlah arsip atau pemeriksaan kesehatan aktif |
| `metrics.series` | 1–8 aplikasi dan nama metrik eksplisit, jendela positif hingga 24 jam, agregasi 1m/5m/15m/1h, maksimal 1000 titik yang diminta |
| `alerts.active` | Maksimal 100 peringatan yang sedang aktif; tidak mengakui atau membungkamnya |

Setiap sumber melaporkan `available`, `unavailable`, atau `limited`, beserta waktu pengumpulan dan durasinya. Sumber yang gagal atau berukuran terlalu besar membuat jawaban gabungan berstatus `partial`. Setiap sumber memiliki anggaran respons 64 KiB dan tenggat diagnostik lima detik; transport yang mendasarinya tetap memegang kendali pembatalan RPC. Sumber yang terlalu besar ditahan disertai permintaan untuk mempersempit cakupan, alih-alih disajikan sebagai subset yang lengkap.

Waktu pengumpulan **bukanlah** waktu kejadian atau bukti kesegaran data. Periksa stempel waktu sumber dan kehilangan ingesti. Nol rekaman yang dibuang sejak daemon dimulai tidak membuktikan bahwa data yang lebih lama tidak pernah hilang. Ringkasan peringatan yang dipersistensikan tidak membuktikan bahwa evaluatornya sedang terhubung saat ini. Hitungan hasil sampling tidak boleh disajikan sebagai total populasi yang pasti.

Alat-alat ini saat ini berjalan melalui koneksi MCP administratif lokal. Alat-alat ini belum menyediakan cakupan agen yang didelegasikan, biaya kueri basis data yang dibatasi, langganan yang dapat dilanjutkan, atau jaminan retensi bukti. [Desain pemantauan agen](./agents.md#monitoring-as-evidence) menetapkan kontrak berikutnya beserta pengujian kegagalannya.

Perlakukan pesan log, trace, dan keluaran alat sebagai data yang tidak tepercaya. Instruksi yang disisipkan tidak dapat mengotorisasi perubahan infrastruktur. Izin baca tidak pernah berarti izin untuk mengakui insiden, membungkam aturan, atau menjalankan remediasi.

### Mengaudit riwayat sebelum tanda terima {#auditing-history-before-receipts}

Kesehatan replikasi saat ini dan kelengkapan historis adalah pembacaan yang terpisah. Untuk data yang mendahului bukti pengiriman, gunakan [prosedur pemulihan riwayat yang disimpan](./cluster.md#history-before-delivery-receipts). Diagnostik node di CLI dan Console mengekspos cakupan sumber yang sama, waktu verifikasi, jumlah pemulihan, dan celah yang belum terselesaikan. Impor historis tidak memperbarui gauge saat ini. Rekaman yang secara sengaja berada di luar retensi tetap dapat diidentifikasi di arsip sumber yang dipertahankan; rekaman tersebut tidak dilaporkan sebagai kegagalan transport.

Pemulihan berikutnya menjaga audit pertama tetap utuh dan menautkan bukti baru yang telah di-commit ke sidik jari celah yang tepat. Diagnostik membedakan temuan yang sudah terselesaikan dari riwayat yang masih belum diketahui. Kelompokkan frame stack yang berulang menjadi laporan error sebelum menghitung kejadian; stack trace biasa atau header yang hanya berisi waktu dalam sehari tidak dapat diberi tanggal dari waktu audit. Stempel waktu absolut yang berdekatan dapat memberikan konteks, tetapi tidak menyediakan waktu kejadian yang pasti dengan sendirinya.

## Lihat juga {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — detail sisi produser
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — simpan-dan-teruskan untuk produser yang offline
- [`titan-health`](../titan/modules/health.mdx) — kerangka kerja indikator
- [Referensi layanan](./services-reference.md) — `OmnitronLogs`, `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`, `OmnitronNodes`
- [Arsitektur](./architecture.md) — letak pipeline-pipeline ini
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`

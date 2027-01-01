---
sidebar_position: 10
id: "id/omnitron/observability"
slug: "/id/docs/omnitron/observability"
title: "Observabilitas"
description: "Bagaimana log, metrik, jejak, dan kesehatan mengalir melalui Omnitron."
locale: "id"
canonicalId: "omnitron/observability"
canonicalSha256: "f2cdccdbfe8b4c4f"
---

# Observabilitas {#observability}

Aplikasi yang disupervisi dapat memancarkan log, metrik, jejak, dan sinyal kesehatan melalui Titan dan Omnitron. Sinyal yang tersedia bergantung pada modul aplikasi, instrumentasi, dan penyimpanan yang dikonfigurasi. Daemon yang berjalan tidak berarti instrumentasi sudah lengkap. Konfigurasi dasar tidak memerlukan deployment Prometheus, Loki, atau Tempo secara terpisah.

Halaman ini menjelaskan alur pipeline tersebut secara menyeluruh sehingga Anda mengetahui pengaturan mana yang harus diubah dan penyimpanan mana yang harus diperiksa ketika terjadi masalah.

Diverifikasi terhadap `apps/omnitron/src/{observability,monitoring,services}/`.

## Keempat pipeline {#the-four-pipelines}

| Sinyal | Pemilik | Penyimpanan | Eksposur |
| ------ | ----- | ------- | -------- |
| **Log** | Penangkapan Titan PM + `LogManager` + `LogCollectorService` | Jurnal pengiriman SQLite privat; file per aplikasi; `logs` PostgreSQL/SQLite | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Metrik** | `MetricsBridge`, penyimpanan Titan, dan `OmnitronSync` | PostgreSQL di controller, riwayat SQLite dan outbox di worker | CLI dan Console melakukan query ke `OmnitronMetrics` |
| **Jejak** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), dengan buffer penulisan | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Kesehatan** | `OmnitronHealth` (probe aplikasi/infra) + monitor kesehatan `OmnitronNodes` (fleet) | jendela bergulir di state-store / riwayat node | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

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

Titan PM memasang penangkapan output sebelum status kesiapan tercapai, termasuk untuk worker yang digantikan oleh sebuah pool. Satu pembaca UTF-8 menangani setiap pipe sejak proses dijalankan hingga EOF. Inisialisasi yang gagal tidak memerlukan keberadaan `WorkerHandle` sebelum output mencapai penyimpanan. Stdout dan stderr dari instance proses yang berbeda dirakit secara terpisah. Rekaman kanonis yang sama menyuplai file, basis data, dan replikasi.

File pengiriman lokal adalah `data/application-logs.sqlite` dan `data/backend-logs.sqlite` di bawah direktori penyimpanan Omnitron yang dikonfigurasi. Keduanya menggunakan SQLite WAL dengan `synchronous=FULL` dan izin akses privat. Pesan yang tertunda dan rekaman yang sudah difinalisasi tetap bertahan saat terjadi penggantian proses. Tidak ada penggusuran berbasis yang-paling-lama-terlebih-dahulu (oldest-first eviction) yang diterapkan pada log yang belum diakui. Pemulihan memeriksa identitas boot host dan waktu mulai proses penulisnya, bukan sekadar PID-nya. Pemulihan meninjau ulang rekaman yang belum selesai secara berkala, sehingga backend sebelumnya yang mati setelah serah terima tidak menelantarkan rekaman tersebut hingga restart berikutnya. Jika masa hidup penulis asli tidak dapat diverifikasi, byte tersebut tetap berstatus tertunda dengan diagnostik eksplisit; byte tersebut tidak difinalisasi selama penulis mungkin masih merakitnya. Di macOS, semua pembaca proses menggunakan UUID sesi boot dan stempel waktu kelahiran (birth timestamp) yang ditangkap secara eksplisit dalam UTC. Stempel waktu lawas tidak menyimpan zona waktunya: perubahan tampilan atau identitas campuran lawas/UTC tidak membuktikan bahwa penulis telah keluar. Byte yang belum selesai tetap tertunda hingga kematian proses teramati secara native atau terverifikasi adanya perubahan boot host. Jika penangkapan tidak dapat menulis jurnalnya, pipe dijeda dan frame yang sama dicoba ulang. Pantau ketersediaan penyimpanan: backpressure pada akhirnya dapat memblokir aplikasi yang terus menulis ke pipe yang penuh.

Respons basis data diakui hanya setelah transaksi yang melingkupinya di-commit. Konfirmasi PostgreSQL memerlukan `synchronous_commit=on`, `fsync=on`, `full_page_writes=on`, dan tabel `logs` yang tercatat (logged). SQLite persisten memerlukan WAL dengan `FULL`/`EXTRA`, atau jurnal rollback disk dengan `EXTRA`. Baris lokal slave dan outbox replikasi berbagi satu transaksi yang sama. Percobaan ulang mempertahankan ID asli; konten yang berkonflik di bawah ID yang sudah ada dipertahankan dan dilaporkan, tidak pernah ditimpa.

Kegagalan basis data dan outbox menggunakan pemformat diagnostik terbatas milik Titan, termasuk kegagalan koneksi yang mendasari suatu `AggregateError` dengan pesan kosong. Bentuk kredensial umum disamarkan. Konfirmasi yang gagal menolak pengurasan (drain) saat ini dan mempertahankan rekaman yang sama untuk percobaan ulang nanti; ia tidak langsung melakukan loop selama pengakuan pemilik atau shutdown. Status ingesti CLI dan Console menggunakan pembacaan yang sama dan menampilkan kegagalan ingesti, jurnal lokal, dan jurnal pemilik secara terpisah. Pesan error kosong yang dilaporkan oleh backend versi lebih lama tetap dianggap sebagai kegagalan, disertai pemberitahuan eksplisit bahwa detailnya tidak tersedia.

Proyeksi file memiliki pengakuannya sendiri. Sebelum melakukan append, jurnal mencatat identitas file dan offset aslinya. Setelah crash, byte lengkap yang cocok diterima satu kali; append parsial yang terbukti diputar ulang dari offset tersebut. Byte yang tidak terkait atau telah diganti menyebabkan diagnostik dan dibiarkan utuh. Rotasi dan kompresi diserialisasi bersama append. Retensi file dapat menghapus arsip historis yang sudah diakui sesuai `maxSize`/`maxFiles`; hal ini tidak menggusur rekaman pengiriman yang masih tertunda.

### Waktu dan pesan multibaris {#time-and-multiline-messages}

- Pesan terstruktur mempertahankan stempel waktu yang disertakannya. PostgreSQL menyimpan mikrodetik; stempel waktu asli juga tetap bertahan dalam metadata penangkapan. Pengurutan tidak pernah mengarang pecahan detik. Urutan penangkapan dan ID stabil terpisah dari waktu kejadian.
- Pesan tidak terstruktur membawa waktu pembacaan pertama induk dari pipe. Itu adalah waktu penangkapan, bukan bukti kapan child menghasilkan teks tersebut. Detail rekaman mengidentifikasi waktu `reported`, `captured`, `inferred`, atau `observed` lawas.
- Baris JSON menentukan batas yang eksplisit. Kelanjutan yang diindentasi dan stderr tidak terstruktur yang berurutan dirakit per proses/aliran hingga batas terstruktur berikutnya atau 100 ms waktu menganggur (idle). Output teks biasa sembarang tidak memiliki protokol batas pesan universal; gunakan JSON terstruktur berbatas baris baru (newline-delimited) untuk batas pasti yang ditentukan aplikasi.
- Rekaman multibaris yang tertunda dicatat ke jurnal sebelum dianggap diterima. Pemilik yang terinterupsi meninggalkan byte tersebut dalam kondisi dapat dipulihkan. Baris fisik di atas 256 KiB menggunakan fragmen tertaut; rekaman multibaris berukuran berlebih mempertahankan referensi kelanjutan. Batas fragmen adalah metadata eksplisit, bukan teks yang dibuang.
- Header cantik yang hanya memuat waktu dalam sehari memerlukan inferensi tanggal. Output historis tanpa tanggal tetap tidak pasti; implementasi ini tidak secara retroaktif mengarang stempel waktu untuk file lama.

### File dan kegagalan startup {#files-and-startup-failures}

Aplikasi mandiri menulis `logs/{app}/app.log`; aplikasi proyek menulis `projects/{project}/{stack}/logs/{app}/app.log`. Rekaman error dan fatal juga masuk ke `error.log`. File JSON menyertakan metadata penangkapan `_omnitron`. Daemon menulis `logs/omnitron.log`. Nilai default tetap `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true`; penimpaan per aplikasi menggunakan `observability.logging`.

Penjaga entri native (native entry guards) mencakup impor dan inisialisasi sebelum Titan tersedia. Penjaga ini secara sinkron melaporkan satu kegagalan terstruktur dengan waktu UTC, ID, komponen, dan stack ke stderr, serta mempertahankan file sumber privat di bawah `$OMNITRON_HOME/data/startup-failures`. Backend berikutnya yang berfungsi mengimpor file-file tersebut melalui jurnal tahannya dengan checkpoint impor atomik. Startup berulang tidak menduplikasi baris tersebut. Simpan file sumber ini sebagai bukti; kegagalan penyimpanan tetap dapat menjadikan stderr sebagai tujuan akhir yang tersedia.

Tail di dalam memori adalah tampilan kemudahan yang terbatas (bounded convenience view). Riwayat basis data, pengiriman tertunda yang tahan lama (durable), dan file yang dirotasi memiliki retensi serta ketersediaan yang berbeda; jendela langsung (live window) yang penuh bukan bukti bahwa tidak ada rekaman lain.

Proyeksi file selama `LogManager.dispose()` memiliki anggaran bawaan lima detik,
yang dapat dikonfigurasi melalui `LogManagerConfig.shutdownProjectionTimeoutMs`. Rekaman
yang sedang diproses diselesaikan sebelum jurnal ditutup; rekaman berikutnya
ditangguhkan ketika anggaran habis. Hal ini membatasi pengurasan backlog, bukan
panggilan I/O sistem operasi yang macet. Rekaman yang ditangguhkan dan niat append
tetap berada di SQLite dan diputar ulang setelah start berikutnya dengan ID dan
offset yang sama. Pemanggil disposal yang bersamaan menunggu penyelesaian yang sama.
Hal ini mencegah backlog file turunan yang besar menahan tanda terima shutdown pemilik
tanpa batas waktu; hal ini tidak membuang atau mengakui rekaman yang belum ditulis.
Pemanggilan `flush()` eksplisit di luar disposal tetap menunggu proyeksi file selesai.

### Jurnal owner dan supervisor {#owner-and-supervisor-journals}

Execution owner residen tetap memegang pool worker bahkan ketika backend diganti.
Stdout terstrukturnya mencakup alasan penggantian worker (`max_lifetime`,
`request_count`, `memory_limit`, `memory_warning`) dan keluarnya proses. Menyimpan
stderr saja akan menghilangkan event-event ini, termasuk error yang dikeluarkan oleh logger JSON.

Job launchd yang dihasilkan menyimpan baik stdout maupun stderr. Dalam mode residen,
owner menulis ke `$OMNITRON_HOME/execution/owner-service.log` dan guardian backend
ke `$OMNITRON_HOME/execution/supervisor.log` (di bawah direktori eksekusi yang dikonfigurasi
jika ditimpa). Rendering unit secara programatik dapat menetapkan
`stdoutLog` terpisah; jika tidak, kedua stream berbagi `stderrLog`. Path yang dibuang,
relatif, dan berkarakter kontrol ditolak. Unit systemd yang dihasilkan
secara eksplisit merutekan kedua stream ke jurnal:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Jurnal supervisor bawaan ini terpisah dari arsip log aplikasi
dan kebijakan retensinya. Terapkan retensi jurnal host atau rotasi file pada jurnal tersebut.
Mengedit unit yang sudah terpasang tidak menghubungkan ulang deskriptor file proses yang sedang berjalan.
Tinjau definisi lama dan baru, pertahankan konfigurasi runtime dan privat yang asli,
serta jadwalkan restart owner yang terkendali; langkah ini me-restart aplikasi milik owner tersebut.
Handoff khusus backend membiarkan logging owner tidak berubah. Rekaman
yang sudah dibuang oleh unit lama tidak dapat direkonstruksi.

### RPC `OmnitronLogs` {#omnitronlogs-rpc}

| Metode | Efek |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Memfilter & mengembalikan entri (catatan: filter teks lengkap adalah `search`, bukan `grep`; paginasi dengan `limit`/`offset`) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Mengembalikan `tail` entri terakhir (default 100) dalam urutan kronologis — lakukan polling untuk tailing mendekati real-time |
| `getLogStats()` | Jumlah tersimpan yang pasti dan rentang arsip; kueri analitik, bukan pemeriksaan kesehatan polling |
| `getIngestionStats()` | Kapabilitas penangkapan, rekaman/byte tertunda yang persisten, error owner, commit DB terakhir yang terkonfirmasi, dan kegagalan tulis terakhir; ringan untuk di-poll |

`streamLogs` adalah panggilan "entri terbaru" yang ramah polling alih-alih
langganan push. `since` menyertakan batas stempel waktunya; lakukan deduplikasi berdasarkan ID baris. Responsnya dibatasi oleh `tail`, jadi gunakan `queryLogs` untuk memeriksa jendela historis lengkap atau lonjakan yang lebih besar dari tail langsung.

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

### Menginterpretasikan diagnostik {#interpreting-diagnostics}

Console **Logs** dan `omnitron logs --status` menggunakan pembacaan yang sama dari `OmnitronLogs.getIngestionStats()`. File stdout/stderr peluncuran lokal juga dapat dibaca melalui `OmnitronLogs.readLocalLaunchLogs(...)`. Status tersebut mendeskripsikan backend yang terhubung; memilih node jarak jauh di tabel log tidak mengubah penghitung ingesti lokal menjadi bukti jarak jauh. Periksa diagnostik replikasi node untuk jalur pengiriman jarak jauh.

`lastCommitAt` adalah commit basis data yang berhasil, bukan stempel waktu event terbaru. `journal.pending` mencakup rekaman yang menunggu pengiriman, dan `journal.assembling` mengidentifikasi pesan yang masih digabungkan. `ownerPending` adalah backlog owner yang teramati. `lastError`, `ownerError`, dan error jurnal menjelaskan kegagalan; angka nol pada backend yang tidak tersedia atau versi lama tidak pernah dianggap sebagai bukti. Penghitung mendeskripsikan masa aktif kolektor ini, bukan bukti bahwa data historis tidak pernah hilang.

`capture: legacy-owner` secara eksplisit berarti owner yang berjalan tidak memiliki protokol persisten. Pembaruan khusus backend tidak dapat memperbaiki pemotongan lamanya, backlog event volatil, atau stempel waktu pipe yang hilang. Memperbarui owner memerlukan restart aplikasi yang disetujui. Jangan gunakan backend legacy dengan owner baru sebagai rollback diam-diam: pulihkan pasangan owner/backend yang cocok, dengan mempertahankan semua jurnal.

Sebelum mengganti owner legacy, simpan pasangan rilis owner/backend yang persis,
konfigurasi supervisi, inventaris aplikasi, konfigurasi restart, dan cadangan
SQLite online. Siapkan kandidat dan rollback dengan closure dependensi yang sama.
Sebelum menghentikan aplikasi, baca deklarasi bootstrap-nya di proses terisolasi
menggunakan kandidat, executable Node host yang sebenarnya serta argumen preload, dan
direktori kerja daemon. Pemeriksaan impor paket saja tidak menguji
pemuatan child-process. Preload framework harus terselesaikan dari runtime yang terpasang
bahkan ketika daemon mengubah direktori kerjanya; pertahankan direktori yang dilihat
oleh definisi aplikasi.
Lakukan drain aplikasi secara anggun (graceful), hentikan kedua supervisor, ganti owner dan backend
sebagai satu pasangan yang ditinjau, lalu pulihkan inventaris dan status watch yang tersimpan. Restart
owner tidak dapat mentransfer pipe dan worker thread yang ada; hal ini membutuhkan jendela pemeliharaan
aplikasi yang terkendali bahkan ketika handoff backend biasa berjalan mulus.

Terima transisi hanya setelah CLI dan Console melaporkan penangkapan persisten, basis data
memiliki commit yang terkonfirmasi, tidak ada error owner/jurnal, dan rekaman yang tertunda telah
diakui. Verifikasi kesehatan aplikasi, progres RPC/replikasi, dan identitas
eksperimen yang tidak dapat diubah sebagai pemeriksaan terpisah. Proses yang berjalan saja tidak cukup.
Rollback memulihkan pasangan rilis dan konfigurasi supervisi yang tersimpan, dengan mempertahankan
seluruh data saat ini dan jurnal pengiriman; jangan pulihkan snapshot basis data lama di atas
penulisan yang lebih baru. Rekaman historis tanpa bukti penangkapan asli tetap mempertahankan keterbatasan tersebut
setelah pemutakhiran; stempel waktu aslinya tidak dapat direkonstruksi dengan
melabeli ulang rekaman tersebut.


Baris log ringkas menampilkan waktu event; metadata yang diperluas mencakup ID penangkapan, proses, stream, urutan, stempel waktu lengkap, dan basis waktu. JSON CLI menyertakan metadata yang sama. `LogEntryDto.timestamp` tetap berupa milidetik epoch demi kompatibilitas; gunakan metadata untuk memeriksa presisi fraksional aslinya.

## Metrik {#metrics}

### Alur {#flow}

Daemon mengumpulkan observasi proses melalui Titan. Sampel worker masuk ke riwayat lokal dan outbox replikasi dalam satu transaksi SQLite. Controller menarik entri yang tertunda dan menulis riwayat yang dihasilkan ke PostgreSQL. CLI dan Console membaca diagnostik penyimpanan yang sama. Lihat [alur data metrik](./architecture.md#data-flow--metrics-aggregation).

### Persistensi dan konfirmasi metrik {#metric-persistence-and-confirmation}

Riwayat metrik daemon menggunakan adaptor SQL milik Titan: PostgreSQL pada master dan
SQLite pada daemon slave yang sudah diperbarui. Kueri riwayat Console, diagnostik CLI, dan
indikator kesehatan `metrics-storage` merujuk pada penyimpanan yang sama tersebut. Tidak ada tabel
metrik kedua yang bersifat write-only.

- Pemanggilan pengumpulan lokal memasukkan pengukuran ke antrean. `flush()` mengonfirmasi bahwa
  penyimpanan yang dipilih telah menyelesaikan penulisan yang diantrekan; `recordDurable()` mengembalikan
  tanda terima commit persisten atau menolak (reject).
- Slave melakukan commit untuk setiap metrik dan entri outbox replikasinya secara atomik.
  Antrean tertundanya tetap bertahan meskipun daemon diganti atau koneksi basis data tersambung ulang.
- Master melakukan commit untuk metrik yang diterima dan hasil `sync_ingested` secara atomik.
  Respons yang hilang membiarkan entri sumber yang sama tetap tertunda; pemutaran ulang (replay) mengembalikan
  hasil yang sudah ada tanpa menulis metrik dua kali.
- Timestamp sampel asli dan label source-node tetap terjaga selama transport. Setiap
  siklus polling menjalankan satu sampler proses (mencegah duplikasi sampler yang berjalan bersamaan),
  dan registri Prometheus live mengekspos sampel persis seperti yang di-commit oleh
  replikasi, bukan nilai staged yang belum dikonfirmasi; registri tersebut bukanlah basis data riwayat.
  Ketika retensi PostgreSQL tertunda akibat penulisan yang lambat, pembersihan yang melewati batas waktu akan memeriksa
  interval jeda writer/backlog lokal di antara commit replika sebelum mencoba kembali.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

Perintah pertama menyertakan `storage.status` serta ringkasan/detail yang sama seperti yang ditampilkan di
halaman Metrics Console. Baik CLI maupun Console menginterpretasikan `MetricsStorageStatus`
melalui `metricsStorageReading(status, now?)` dari
`@omnitron-dev/omnitron/metrics-storage-reading`, yang mengembalikan `{ severity, summary, detail }`.
Fungsi ini membedakan penyimpanan persisten, volatil, dan tidak diketahui (unknown),
sampel/byte yang diantrekan, penulisan yang selesai, galat, kegagalan retensi (termasuk
pass vacuum/WAL/time-budget PostgreSQL yang tertunda), pengambilan sampel arsip yang disengaja
(`sampledOut` menambahkan `"<N> periodic readings kept live only by archive policy"` ke `detail` tanpa memunculkan peringatan di `issues`), dan
kehilangan yang diketahui (`droppedSamples`). Penghitung pengumpulan/penulisan mendeskripsikan instans MetricsService saat ini, termasuk
percobaan ulang yang terkonfirmasi. Riwayat yang diimpor dan commit replikasi yang masuk memiliki buktinya
sendiri; penghitung tanda terima replikasi
mempertahankan epoch pelacakannya di disk. Pemanggilan RPC yang berhasil atau
antrean yang kosong tidak menggantikan konfirmasi basis data.

#### Perlindungan cadangan host virtual dan ritme arsip adaptif {#virtual-host-reserve-protection}

Pada daemon master terkelola dengan `storageRoots` virtual yang dikonfigurasi (lihat
[Root penyimpanan dan reservasi batch](./infrastructure.md#storage-roots-and-batch-reservations)),
kontainer DI menghubungkan `ControllerMetricsStorage` alih-alih
`PostgresMetricsStorage` biasa:

- **Penjaga cadangan host pra-penulisan**: sebelum membuka transaksi penulisan atau
  tanda terima metrik PostgreSQL, controller memeriksa ulang root penyimpanan `vm` dan `backing`
  (mensyaratkan digest kebijakan yang tidak berubah dan observasi baru `< 30_000 ms`),
  mengurangi reservasi penyimpanan batch yang belum selesai (`reservedHostBytes`), dan
  mensyaratkan ruang sisa (headroom) di atas **`1/16` dari cadangan masing-masing volume** pada kedua
  volume tersebut. Jika salah satu volume turun di bawah batas tersebut atau pembacaannya hilang
  atau kedaluwarsa, penulisan ditunda tanpa membuka transaksi PostgreSQL;
  flush ambang batas otomatis mundur ke `flushInterval` terjadwal sementara
  pembersihan retensi (`cleanup`) tetap berjalan. Luapan buffer (buffer overflow) menambah
  `droppedSamples`.
- **Ritme arsip adaptif dengan histeresis**: dimulai secara konservatif dalam
  mode tekanan (ritme arsip `60_000 ms` untuk gauge daemon, aplikasi, status, dan
  scrape Prometheus yang berulang), beralih ke frekuensi penuh (`0 ms` untuk
  gauge daemon/aplikasi/status, `5_000 ms` untuk gauge scrape Prometheus) setelah
  ruang sisa minimum di `vm` dan `backing` mencapai **`3×` cadangan**, dan
  kembali ke mode tekanan di bawah **`2×` cadangan**.
- **Sinyal yang selalu diarsipkan dan kesegaran live**: perubahan status (`app_status`,
  `app_restarts`, `app_instances`, penghitung permintaan/galat), reset uptime,
  sampel dengan caller ID, `recordTyped`, dan `recordDurable` selalu melewati
  sampling. Observasi periodik yang diabaikan menambah `sampledOut` (tidak pernah
  `droppedSamples`) sambil tetap menyegarkan cache live dalam memori (dibatasi pada
  `10_000` entri, dibersihkan pada `evictApp`) sehingga `getLatest()` dan `getSnapshot()`
  tetap mutakhir bahkan ketika buffer penulisan penuh.

Migrasi `015_persistent_metrics` membuat tabel `metrics_samples` milik Titan beserta
indeksnya melalui siklus hidup migrasi berbasis Kysera yang ada di Omnitron. Untuk
backend residen, siapkan/terapkan transisi skema aditif yang telah ditinjau sebelum
serah terima; simpan runtime rollback dan tanda terimanya yang persis sama. Jangan jalankan migrasi turun (down migration)
untuk melakukan rollback backend. Pembaruan slave menggunakan inisialisasi skema SQLite lokal.
Aplikasi tidak memerlukan dependensi Kysera secara langsung.

Tanda terima lama yang belum terverifikasi disimpan sebagai bukti historis. Pemutakhiran tidak dapat
mensertifikasinya. `omnitron --json node reconcile <node>` membandingkan payload metrik
yang tersimpan dengan basis data; `--restore` secara eksplisit memperbaiki sampel yang hilang dan
mencatat bukti commit baru. Klaim asli tetap tidak berubah. Console dan CLI menampilkan
verifikasi/pemulihan selanjutnya secara terpisah; lihat [batas rekonsiliasi dan pemulihan](./cluster.md#reconcile-historical-metric-receipts).
Pembaruan master langsung meningkatkan konfirmasi untuk pengiriman baru; produser
polling sumber baru beralih ke outbox atomik setelah backend-nya diperbarui.

Buffer pengumpulan biasa bersifat terbatas dan volatil sebelum di-commit. Nilai default-nya
adalah 50.000 sampel / 16 MiB; luapan akan dilaporkan, tidak pernah diakui sebagai tersimpan secara persisten.
Riwayat grafik menggunakan `monitoring.metrics.historyMaxAge` (default `7d`), yang diteruskan ke
kebijakan retensi Titan. Misalnya, `historyMaxAge: '24h'` menyimpan satu hari. Bidang
numerik lama `monitoring.metrics.retention` tidak mengontrol riwayat SQL.
Pemangkasan riwayat grafik dan pemangkasan entri replikasi yang sudah terkirim
adalah operasi yang terpisah. Lihat [kontrak metrik Titan](../titan/modules/metrics.mdx)
untuk pemanggilan durabel, pengaturan basis data, anggaran kueri, dan adaptor penyimpanan opsional.

### Sisi produsen — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` adalah
jembatan di dalam daemon yang:

- Menghosting `MetricsService` yang digunakan bersama oleh layanan-layanan daemon.
- Mendorong metrik internal daemon (jumlah panggilan RPC, peristiwa
  supervisi aplikasi, hasil rekonsiler infra) ke penyimpanan pada
  ritme yang sama dengan metrik sisi aplikasi.
- Menghasilkan deret `omnitron_*` tingkat daemon bersama deret
  per-aplikasi, menerbitkan gauge scrape Prometheus per-aplikasi dalam satu panggilan
  `recordBatch()` ber-timestamp di dalam `refreshAppGauges()` agar gauge live tetap mutakhir
  sementara penulisan arsip tetap dibatasi oleh kebijakan penyimpanan.

### Metrik aplikasi dan replikasi worker {#application-metrics-and-worker-replication}

Impor `TitanMetricsModule` untuk instrumen khusus aplikasi. Registri aplikasi dalam memori menyimpan sampel di proses tersebut. Konfigurasikan adaptor penyimpanan persisten saat aplikasi memerlukan riwayat tersimpan miliknya sendiri. [Panduan metrik Titan](../titan/modules/metrics.mdx) membahas pencatatan, penguerian, dan flushing sampel.

Daemon mengambil sampel proses yang disupervisinya. Worker menulis sampel dan entri replikasi dalam satu transaksi SQLite. Controller menarik entri melalui mesh terautentikasi, melakukan commit bukti pengiriman, dan mengakui (acknowledge) ke sumbernya. Gunakan `omnitron --json metrics` dan diagnostik node untuk memeriksa persistensi serta backlog replikasi. Sumber yang lebih lama mungkin memiliki cakupan bukti yang berbeda.

### Sisi pembacaan — `OmnitronMetrics` (dari `titan-metrics`) {#read-side--omnitronmetrics-from-titan-metrics}

Daemon mendaftarkan fasad `OmnitronMetricsRpcService` yang dilindungi peran
di atas layanan metrik Titan. Webapp dan CLI menggunakan kontrak yang sama.

Lihat [dokumentasi titan-metrics](../titan/modules/metrics.mdx) untuk
API lengkapnya — `getSnapshot`, `querySeries`, `getPrometheusText`,
`getStorageStatus`, dan operasi pemeliharaan terbatas.

### Endpoint scrape Prometheus — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` menjalankan server
HTTP mandiri berukuran kecil *berdampingan* dengan permukaan RPC, sehingga
Prometheus yang sudah ada dapat melakukan scrape langsung ke daemon:

- `GET /metrics` → eksposisi Prometheus text/plain
  (`metrics.getPrometheusText()`, setelah menyegarkan gauge per-aplikasi dalam satu
  batch). Di bawah `ControllerMetricsStorage`, scrape `/metrics` yang bersamaan menjaga
  eksposisi live tetap segar sambil membatasi persistensi arsip gauge `omnitron_app_*`
  paling banyak sekali setiap `5 s` saat ruang sisa mencukupi atau `60 s` saat tekanan
  disk (mencatat transisi status, perubahan restart, dan reset uptime
  segera). Deret eksportir tersebut juga dikecualikan dari
  `acceptsSnapshotMetric`, sehingga melakukan scrape `/metrics` tidak dapat memalsukan atau menyegarkan
  keaktifan proses di `getLatest()` / `getSnapshot()`.
- `GET /healthz` (dan `/health`) → `ok` untuk pemeriksaan keaktifan (liveness probe).
- Lainnya → 404; selain GET → 405.

Port default-nya adalah `httpPort + 3` (≈ `9803`); server ini melakukan bind ke
**`127.0.0.1` secara default** sehingga penghitung agregat tidak
terekspos ke seluruh jaringan. Untuk melakukan scrape dari jarak jauh, bind `0.0.0.0` **dan**
tetapkan token bearer (`authToken`) — `/metrics` kemudian mewajibkan
`Authorization: Bearer <token>` (dibandingkan dalam waktu konstan / constant-time);
`/healthz` tetap bersifat publik. Melakukan bind non-loopback tanpa token
akan mencatat peringatan keras.

Jadi, prinsip dasar "tidak perlu men-deploy Prometheus terpisah" tetap berlaku —
namun jika Anda *memang* menjalankan Prometheus, inilah endpoint yang perlu dituju,
bukan jalur pembacaan RPC.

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

Ini adalah snapshot kanonik "apa yang digunakan semua orang" — digunakan oleh
ubin ikhtisar dasbor.

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # local PostgreSQL lock/wait, databaseBytes, relation and metrics_samples index sizes
```

`--local-postgres-waits` mengukur ukuran relasi (`metrics_samples`, `logs`,
`sync_ingested`) serta ukuran indeks dan jumlah pemindaian individual `metrics_samples` sebelum
menghitung `databaseBytes` seluruh basis data, sehingga timeout seluruh basis data tidak pernah membuang
pengukuran per-tabel atau per-indeks.

Untuk kueri deret waktu (`OmnitronMetrics.querySeries`), gunakan
webapp — `OmnitronMetrics` adalah layanan yang dihosting daemon, sehingga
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
| `ingestSpan(span)` | Mendorong satu span |
| `ingestBatch({spans})` | Mendorong banyak span |
| `getTrace({traceId})` | Satu trace (semua span-nya) |
| `queryTraces(filter)` | Filter menurut layanan / operasi / durasi / tag / waktu |
| `getServiceMap()` | Graf panggilan `service_a → service_b` yang diturunkan |

Penyimpanannya **didukung oleh Postgres**, bukan ring dalam memori:
`TraceCollectorService` melakukan write-buffer pada span (melakukan flush ke
`OmnitronDatabase` setiap kali buffer mencapai 500 span atau setiap
5 dtk), dan `getTrace` / `queryTraces` / `getServiceMap` menjalankan kueri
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
layanan RPC yang dihosting daemon, dan `omnitron exec` hanya menjangkau
layanan *di dalam aplikasi terkelola* (merutekan berdasarkan nama aplikasi) — jadi
API trace dikonsumsi oleh halaman `/traces` pada webapp, bukan
dari CLI.

## Kegagalan operasional {#operational-failures}

[Panduan diagnostik](./diagnostics.md) menjelaskan penangkapan kegagalan, status pemulihan di CLI dan Console, serta pengiriman opsional melalui notifikasi Titan. Indikator runtime melaporkan kegagalan daemon yang belum terselesaikan secara independen dari kesehatan proses aplikasi dan infrastruktur.

### Tata bahasa dan validasi aturan peringatan — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

Evaluasi daemon, formulir aturan Console, dan `omnitron doctor` berbagi satu modul bebas dependensi, `@omnitron-dev/omnitron/alerts`, sehingga aturan yang tidak dapat diurai oleh evaluator akan ditolak sebelum pembuatan daripada tetap berstatus hijau secara diam-diam.

Lima bentuk ekspresi yang diterima (`ALERT_EXPRESSION_FORMS`, diringkas dalam `ALERT_EXPRESSION_HELP`) adalah:

| Bentuk ekspresi | Tipe aturan (`alertRuleTypeOf`) | Arti |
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

Teruskan `partial = true` ke `readAlertRuleFields(input, true)` saat memvalidasi pembaruan patch (`OmnitronAlerts.updateRule`) sehingga bidang yang dihilangkan tetap tidak ada. `@omnitron-dev/omnitron/alerts` juga mengekspor `ALERT_QUERY_LIMIT`, batas bersama yang digunakan oleh kueri daftar peringatan di daemon dan Console. Pembaruan dan penghapusan aturan menerima `expectedRevision` (`AlertRuleTarget`) opsional untuk mencegah penyuntingan bersamaan, sementara `getActiveAlerts({ inboxFor })` dan `markNotificationsRead({ inboxFor, ids })` menyinkronkan tanda terima baca pribadi.

### Hasil baris audit — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` dan tampilan Audit Console berbagi `@omnitron-dev/omnitron/audit-outcome` untuk mengklasifikasikan bagaimana tindakan yang diaudit berakhir tanpa dependensi Node:

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` membaca `details.outcome` (`'ok' | 'partial' | 'failed'`) atau kembali ke `'failed'` ketika `action` diakhiri dengan `.failed` (mengembalikan `null` jika tidak keduanya tercatat). `outcomeReason` mengekstrak `details.notUp` untuk baris `'partial'` dan `details.error` / `details.message` untuk baris `'failed'` beserta kunci sumbernya sehingga pemanggil tidak mengulanginya di bidang detail lainnya.

### Memverifikasi pengiriman peringatan dari satu node {#alert-drill}

Dapatkah controller menampilkan insiden kritis dari worker jarak jauh? Seorang administrator dapat mengirim insiden bertanda **TEST** melalui mesh yang terdaftar. Tindakan ini menulis peristiwa nyata ke riwayat Alerts. Pilih satu node jarak jauh yang terdaftar dan gunakan ID lengkapnya.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Pengamatan | Apa yang dibuktikannya |
| --- | --- |
| Tiket yang diterbitkan dan ID peristiwa | Worker mengantrekan pengujian. Pengiriman masih tertunda. |
| Bukti yang terkonfirmasi | Controller memverifikasi tanda terima yang disimpan untuk peristiwa tersebut. |
| Entri riwayat terselesaikan yang cocok | Pengujian muncul di Alerts terbaru controller untuk node tersebut, lengkap dengan waktu pemicuan dan penyelesaian aslinya. |

CLI memeriksa ketiga tahap tersebut. Jika waktunya habis, simpan tiket yang dikembalikan dan bukti apa pun. Periksa tiket tersebut dengan `OmnitronNodes.inspectAlertDrill` sebelum menerbitkan latihan lain. Perintah baru akan membuat insiden lain. Hasilnya mencakup riwayat Alerts controller. Periksa saluran notifikasi eksternal secara terpisah.

Tambahkan `--reconnect` hanya selama jendela pemeliharaan dengan daemon yang sedang menganggur. Opsi tersebut menyambungkan kembali tautan manajemen node yang dipilih sebelum pengiriman.

## Kesehatan {#health}

Dua tingkat: **kesehatan aplikasi/infra** (pemeriksaan sesuai permintaan melalui `OmnitronHealth`) dan **kesehatan node** (ketersediaan lintas mesin). Di atas keduanya terdapat **indikator titan-health** yang menggabungkan status langsung untuk ringkasan `/health` milik daemon sendiri.

### `OmnitronHealth` — pemeriksaan aktif {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`, diekspos sebagai `OmnitronHealth`) menggabungkan kesehatan aplikasi orchestrator dengan pemeriksaan aktif HTTP/TCP. CLI, Console, dan alat agen membaca layanan bersama ini:

- **Kesehatan aplikasi** — pemeriksaan domain yang dikembalikan oleh worker yang diawasi. Pemeriksaan yang gagal atau RPC yang gagal tetap terlihat meskipun prosesnya sedang online.
- **Kesiapan yang dideklarasikan** — pengukuran kesiapan yang dikonfigurasi menggantikan titik akhir HTTP yang diasumsikan saat disediakan oleh aplikasi.
- **HTTP** — GET `/health` pada port aplikasi yang dipublikasikan; mengharapkan HTTP 200.
- **TCP** — terhubung ke port yang dipublikasikan dari layanan infrastruktur yang dideklarasikan.
- **Keaktifan proses** — dilaporkan secara terpisah; hal ini tidak menimpa pemeriksaan yang gagal.

Hook kesehatan harus mengembalikan `{ status, checks: [{ name, status, message }] }`. Bidang `details` kustom bukan bagian dari kontrak ini: letakkan alasan yang dapat ditindaklanjuti dalam `message` milik pemeriksaan. Hook yang hanya mengembalikan putusan terdegradasi atau tidak sehat tetap menyebabkan laporan agregat gagal. `omnitron --json health-check [app]` mengembalikan pemeriksaan yang sama dengan kode keluar bukan nol untuk laporan yang tidak sehat atau terdegradasi.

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

`apps/omnitron/src/monitoring/app-health.indicator.ts` adalah indikator titan-health (nama `'apps'`) — **bukan** pemeriksa jaringan. Indikator ini membaca `orchestrator.list()` dan menilai berdasarkan *status proses*: `healthy` ketika semua aplikasi terkelola sedang online, `degraded` ketika beberapa mengalami crash/kesalahan, `unhealthy` ketika aplikasi `critical` sedang mati. Ini memasok ringkasan `/health` teragregasi milik daemon, bukan jalur pemeriksaan HTTP/TCP per aplikasi di atas.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` adalah padanan infrastrukturnya (nama `'docker'`). Dihubungkan dengan konteks kesehatan infrastruktur pengelola proyek, `check()` miliknya secara aktif melakukan kueri ke Docker melalui `listManagedContainers({ orThrow: true, consoleEvidence: true })`, gagal dengan status `unhealthy` jika Docker tidak merespons, dan mengevaluasi kontainer terkelola terhadap maksud stack lokal (wajib, sengaja tidak aktif, dipensiunkan, atau belum terselesaikan — lihat [Status kontainer dan maksud stack](./diagnostics.md#container-state-and-stack-intent)).

### RPC `OmnitronHealth` {#omnitronhealth-rpc}

| Metode | Efek |
| ------ | ---- |
| `checkApp({appName, port?})` | Memeriksa satu aplikasi sesuai permintaan |
| `checkApps()` | Memeriksa setiap aplikasi |
| `checkInfrastructure()` | Memeriksa setiap kontainer infrastruktur |
| `checkAll()` | Laporan kesehatan platform lengkap |

### Kesehatan `OmnitronNodes` (lintas mesin) {#omnitronnodes-health-cross-machine}

Untuk node armada (yang terdaftar di `OmnitronNodes`), **health-monitor** berjalan secara terpisah:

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

Riwayat per node disimpan selama 90 hari dan ditampilkan sebagai **bilah uptime** hijau/kuning/merah di aplikasi web.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## Menggabungkan semuanya — apa yang disimpan daemon {#putting-it-together--what-the-daemon-stores}

Direktori penyimpanan default adalah `~/.omnitron/`; `OMNITRON_HOME` dan pengaturan penyimpanan eksplisit dapat memindahkannya. Berkas pilihan ditunjukkan di bawah ini. Nama aplikasi dan nama arsip yang dirotasi bergantung pada stack yang terdaftar dan pengaturan retensi.

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — Registri lokal, brankas rahasia terenkripsi (`state_kv`), maksud dan status eksekusi
  - `application-logs.sqlite` — Jurnal keluaran aplikasi yang tahan lama
  - `backend-logs.sqlite` — Jurnal keluaran backend yang tahan lama
- `logs/`
  - `omnitron.log` — Log backend
  - `omnitron.error.log` — Kesalahan backend
  - `api/` — Contoh aplikasi mandiri
    - `app.log` — Keluaran aplikasi gabungan
    - `error.log` — Keluaran kesalahan
    - `app.log.1.gz` — Contoh arsip yang disimpan
- `projects/`
  - `{project}/`
    - `{stack}/`
      - `logs/`
        - `{app}/` — Log aplikasi proyek dan arsip yang dirotasi
- `execution/` — Jurnal owner residen dan guardian
- `secrets.enc` — Berkas impor satu kali lawas (dimigrasikan ke `daemon-state.db` dan dihapus tautannya saat pemuatan pertama)
:::

Log, metrik, dan jejak controller disimpan secara persisten di basis data yang dikonfigurasi. Riwayat worker dan replikasi yang tertunda menggunakan penyimpanan SQLite lokal. Penyimpanan kueri ini terpisah dari jurnal pengiriman pribadi; lihat deskripsi alur di atas untuk semantik commit dan pengakuannya.

## Retensi {#retention}

| Sinyal | Default retensi |
| ------ | --------------- |
| Berkas log | `logging.maxFiles` × `logging.maxSize` per aliran |
| Basis data log | `logging.databaseRetentionDays` (default 14 hari; nilai nonpositif menonaktifkan pemangkasan) |
| Log yang belum diakui | Disimpan di jurnal lokal hingga kedua tujuan mengonfirmasi; tidak pernah dikeluarkan oleh retensi berkas/basis data |
| Riwayat metrik Omnitron | `monitoring.metrics.historyMaxAge` (default `7d`, pembersihan setiap jam) |
| Riwayat metrik Titan mandiri | `retention.maxAge` (default `7d`) |
| Jejak (buffer penulisan) | dikirim ke Postgres pada 500 span atau setiap 5 detik |
| Jejak (persisten) | Postgres (`OmnitronDatabase`) — pangkas/simpan di lapisan DB |
| Riwayat kesehatan | `healthMonitor.retentionDays` (default 90 hari) |
| Peristiwa peringatan | dari retensi per aturan `OmnitronAlerts` |

Sesuaikan retensi agar cocok dengan anggaran penyimpanan; nilai default sudah memadai untuk armada berukuran kecil hingga menengah.

### Mengatur ulang riwayat telemetri {#resetting-telemetry-history}

Ketika tabel telemetri controller membesar atau membengkak, `omnitron doctor` memeriksa baris tertua yang dipertahankan pada `public.logs` maupun `public.metrics_samples` dan mengarahkan administrator ke pengaturan ulang yang ditinjau. Administrator dapat membersihkan `metrics`, `logs`, atau `both` secara terpisah melalui [`omnitron telemetry reset`](./cli.md#telemetry-reset), tindakan **Reset history** di halaman Console [Metrik](./console.md#metrics) dan [Log](./console.md#logs), atau layanan RPC `OmnitronTelemetry` (`previewReset`, `resetHistory`, `resetReceipt`).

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

Pengaturan ulang hanya berjalan pada controller PostgreSQL dengan penyimpanan audit yang diaktifkan. Setiap pratinjau bersifat sekali pakai, kedaluwarsa setelah 2 menit (120 detik), dan terikat pada `userId`, `sessionId`, `scope` pemanggil, waktu mulai basis data, dan pengidentifikasi tabel target (`ONLY public.metrics_samples` dan `ONLY public.logs`, yang diverifikasi sebagai tabel biasa tanpa pewarisan, pemicu truncate, atau kunci asing masuk). Konfirmasi berjalan dalam satu transaksi (`lock_timeout = '1s'`, `statement_timeout = '15s'`) yang memeriksa ulang sesi admin yang aktif, mengeksekusi `TRUNCATE TABLE ... CONTINUE IDENTITY RESTRICT`, dan mencatat peristiwa audit `telemetry.reset` dengan `beforeBytes` dan `afterBytes`.

Catatan audit, tanda terima sinkronisasi, berkas log lokal, cadangan, dan basis data jarak jauh tetap tidak tersentuh. Karena pengingesan langsung terus berjalan, sampel dan log yang sedang antre atau baru tiba dapat muncul segera setelah konfirmasi. Jika balasan konfirmasi hilang, kueri `resetReceipt` (`--receipt <uuid>` atau **Check audit record** di Console) dengan cakupan yang sama alih-alih menerbitkan pengaturan ulang kedua.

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

- **Label metrik berkardinalitas tinggi.** `userId` sebagai label
  mengalikan jumlah seri dengan jumlah pengguna. Gunakan bucket / tier,
  bukan id per entitas.
- **Memperlakukan tail file sebagai bukti persistensi.** `--file` mendukung filter dan pemulihan offline, tetapi tail yang terbatas tidak membuktikan pengiriman ke database atau cakupan historis yang lengkap. Periksa `logs --status` dan jendela riwayat yang diminta.
- **Tidak ada retensi pada penyimpanan metrik persisten.** Disk penuh;
  kueri menjadi lambat. Default `'7d'` sudah masuk akal.
- **Melacak setiap span pada sampling 100%.** Volume akan melumpuhkan
  daemon. Gunakan head sampling di sisi produser (titan-tracing memiliki
  sampler bawaan).
- **Endpoint health HTTP kustom yang berbicara ke database pada
  setiap probe.** Probe health berjalan setiap 15 detik — itu sangat banyak
  kueri yang tidak perlu. Gunakan ringkasan health yang di-cache.
- **Memperlakukan `getMetrics()` sebagai panggilan berfrekuensi tinggi.** Fungsi ini
  mengagregasi lintas aplikasi; jika Anda memerlukan data per aplikasi secara real-time,
  lakukan kueri ke `OmnitronMetrics.querySeries` dengan filter yang tepat.

## Kueri terbatas dan bukti agen {#bounded-queries-and-agent-evidence}

Filter log divalidasi di kolektor sebelum konstruksi SQL, sehingga konsumen CLI, Console, dan RPC berbagi batasan yang sama: `limit` 1–1000, `tail` terbaru 1–10000, `offset` 0–100000, level/stempel waktu yang valid, rentang waktu yang terurut, serta string/label yang terbatas. Batasan input ini tidak dengan sendirinya memberlakukan batas waktu eksekusi database. Lebih baik gunakan jendela aplikasi dan waktu yang sempit daripada paginasi offset yang dalam.

Pembaca pemantauan MCP menggunakan kembali layanan yang sama:

| Tool | Pembacaan dan anggaran |
| --- | --- |
| `monitoring.snapshot` | Snapshot metrik, ringkasan peringatan, dan penghitung ingesti log secara paralel; tanpa hitungan arsip atau probe health aktif |
| `metrics.series` | 1–8 aplikasi dan nama metrik eksplisit, jendela positif hingga 24 jam, agregasi 1m/5m/15m/1h, maksimal 1000 titik yang diminta |
| `alerts.active` | Maksimal 100 peringatan yang sedang aktif; tidak mengakui (acknowledge) atau membisukannya |

Setiap sumber melaporkan `available`, `unavailable`, atau `limited`, disertai waktu dan durasi pengumpulan. Sumber yang gagal atau berukuran melebihi batas membuat jawaban gabungan menjadi `partial`. Setiap sumber memiliki anggaran respons 64 KiB dan batas waktu diagnostik lima detik; transport yang mendasarinya tetap memegang kendali pembatalan RPC. Sumber yang melebihi batas ditahan dengan permintaan untuk mempersempit cakupan, alih-alih disajikan sebagai subset yang lengkap.

Waktu pengumpulan **bukan** waktu peristiwa atau bukti kesegaran data. Periksa stempel waktu sumber dan kehilangan ingesti. Nol rekaman yang terbuang sejak daemon dimulai tidak membuktikan bahwa data yang lebih lama tidak pernah hilang. Ringkasan peringatan yang tersimpan secara persisten tidak membuktikan bahwa evaluatornya saat ini terhubung. Hitungan berbasis sampling tidak boleh disajikan sebagai total populasi yang pasti.

Tool ini saat ini berjalan melalui koneksi MCP administratif lokal. Tool ini tidak menyediakan cakupan agen yang didelegasikan, biaya kueri database yang terbatas, langganan yang dapat dilanjutkan, atau retensi bukti yang dijamin. [Desain pemantauan agen](./agents.md#monitoring-as-evidence) merinci kontrak berikutnya tersebut beserta pengujian kegagalannya.

Perlakukan pesan log, trace, dan output tool sebagai data yang tidak tepercaya. Instruksi yang disematkan tidak dapat mengotorisasi perubahan infrastruktur. Izin baca tidak pernah menyiratkan izin untuk mengakui insiden, membisukan aturan, atau menjalankan remediasi.

### Mengaudit riwayat sebelum bukti pengiriman {#auditing-history-before-receipts}

Kesehatan replikasi saat ini dan kelengkapan historis adalah dua pembacaan yang terpisah.
Untuk data sebelum adanya bukti pengiriman, gunakan [prosedur pemulihan riwayat yang
dipertahankan](./cluster.md#history-before-delivery-receipts). Diagnostik node di CLI
dan Console menampilkan cakupan sumber, waktu verifikasi, jumlah pemulihan,
dan celah yang belum terselesaikan yang sama. Impor historis tidak memperbarui gauge saat ini.
Rekaman yang secara sengaja berada di luar retensi tetap dapat diidentifikasi di dalam arsip sumbernya yang
terpelihara; rekaman tersebut tidak dilaporkan sebagai kegagalan transport.

Pemulihan berikutnya menjaga audit pertama tetap utuh dan menautkan bukti komit baru ke
sidik jari celahnya yang tepat. Diagnostik membedakan temuan yang telah terselesaikan dari
riwayat yang masih belum diketahui. Kelompokkan stack frame yang berulang ke dalam laporan galat sebelum
menghitung peristiwa; stack trace biasa atau header yang hanya berisi waktu-dalam-hari tidak dapat ditentukan tanggalnya
dari waktu audit. Stempel waktu absolut yang berdekatan dapat memberikan konteks, tetapi
tidak menyediakan waktu peristiwa yang tepat dengan sendirinya.

## Lihat juga {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — detail sisi produser
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — store-and-forward untuk produser offline
- [`titan-health`](../titan/modules/health.mdx) — kerangka kerja indikator
- [Referensi layanan](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [Arsitektur](./architecture.md) — posisi pipeline ini berada
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`

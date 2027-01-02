---
sidebar_position: 10
id: "id/omnitron/observability"
slug: "/id/docs/omnitron/observability"
title: "Observabilitas"
description: "Bagaimana log, metrik, trace, dan kesehatan mengalir melalui Omnitron."
locale: "id"
canonicalId: "omnitron/observability"
canonicalSha256: "e94d594f06535bdf"
---

# Observabilitas {#observability}

Aplikasi yang disupervisi dapat memancarkan log, metrik, trace, dan sinyal kesehatan melalui Titan dan Omnitron. Sinyal yang tersedia bergantung pada modul aplikasi, instrumentasi, dan penyimpanan yang dikonfigurasi. Daemon yang berjalan tidak berarti instrumentasinya lengkap. Konfigurasi dasar tidak memerlukan deployment Prometheus, Loki, atau Tempo secara terpisah.

Halaman ini menjelaskan pipeline tersebut secara menyeluruh sehingga Anda mengetahui
pengaturan mana yang harus diubah dan penyimpanan mana yang harus diperiksa ketika terjadi
masalah.

Diverifikasi terhadap `apps/omnitron/src/{observability,monitoring,services}/`.

## Empat pipeline {#the-four-pipelines}

| Sinyal | Pemilik | Penyimpanan | Eksposur |
| ------ | ------- | ----------- | -------- |
| **Log** | Penangkapan Titan PM + `LogManager` + `LogCollectorService` | Jurnal pengiriman SQLite privat; file per aplikasi; PostgreSQL/SQLite `logs` | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Metrik** | `MetricsBridge`, penyimpanan Titan, dan `OmnitronSync` | PostgreSQL pada controller, riwayat SQLite dan outbox pada worker | CLI dan Console melakukan kueri `OmnitronMetrics` |
| **Trace** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), dengan buffer penulisan | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Kesehatan** | `OmnitronHealth` (probe aplikasi/infrastruktur) + monitor kesehatan `OmnitronNodes` (fleet) | jendela bergulir di state-store / riwayat node | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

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

Titan PM memasang penangkapan output sebelum kesiapan tercapai, termasuk untuk worker yang digantikan oleh pool. Satu pembaca UTF-8 menangani setiap pipe sejak proses dimulai hingga EOF. Inisialisasi yang gagal tidak memerlukan keberadaan `WorkerHandle` sebelum output mencapai penyimpanan. Stdout dan stderr dari instance proses yang berbeda dirakit secara terpisah. Rekaman kanonis yang sama dikirimkan ke file, basis data, dan replikasi.

File pengiriman lokal adalah `data/application-logs.sqlite` dan `data/backend-logs.sqlite` di bawah direktori penyimpanan Omnitron yang dikonfigurasi. File-file ini menggunakan SQLite WAL dengan `synchronous=FULL` dan izin akses privat. Pesan yang tertunda dan rekaman yang telah difinalisasi tetap bertahan saat proses digantikan. Tidak ada penggusuran berdasarkan urutan tertua (oldest-first eviction) yang diterapkan pada log yang belum diakui (unacknowledged). Pemulihan memeriksa identitas boot host dan waktu mulai proses penulis, bukan sekadar PID-nya. Pemulihan secara berkala memeriksa ulang rekaman yang belum selesai, sehingga backend sebelumnya yang mati setelah serah terima (handoff) tidak membiarkan rekaman tersebut telantar hingga restart berikutnya. Jika masa hidup penulis asli tidak dapat diverifikasi, byte tersebut tetap tertunda dengan diagnostik eksplisit; byte tersebut tidak difinalisasi selama penulis mungkin masih merakitnya. Di macOS, semua pembaca proses menggunakan UUID sesi boot dan timestamp kelahiran yang ditangkap secara eksplisit dalam UTC. Timestamp lawas tidak mempertahankan zona waktunya: perubahan tampilan atau identitas campuran lawas/UTC tidak membuktikan bahwa penulis telah keluar. Byte yang belum selesai tetap tertunda hingga penghentian proses asli atau perubahan boot host yang terverifikasi teramati. Jika penangkapan tidak dapat menulis ke jurnalnya, pipe dijeda dan frame yang sama dicoba ulang. Pantau ketersediaan penyimpanan: backpressure pada akhirnya dapat memblokir aplikasi yang terus menulis ke pipe yang penuh.

Respons basis data diakui hanya setelah transaksi yang melingkupinya selesai di-commit. Konfirmasi PostgreSQL memerlukan `synchronous_commit=on`, `fsync=on`, `full_page_writes=on`, dan tabel `logs` yang tercatat (logged). SQLite persisten memerlukan WAL dengan `FULL`/`EXTRA`, atau jurnal rollback disk dengan `EXTRA`. Baris lokal slave dan outbox replikasi berbagi satu transaksi. Percobaan ulang mempertahankan ID asli; konten yang berkonflik di bawah ID yang ada tetap dipertahankan dan dilaporkan, tidak pernah ditimpa.

Kegagalan basis data dan outbox menggunakan pemformat diagnostik terbatas milik Titan, termasuk kegagalan koneksi yang mendasari suatu `AggregateError` dengan pesan kosong. Bentuk kredensial umum disensor (redacted). Konfirmasi yang gagal menolak pengurasan (drain) saat ini dan mempertahankan rekaman yang sama untuk percobaan ulang nanti; mekanisme ini tidak langsung melakukan loop selama pengakuan pemilik (owner acknowledgment) atau penonaktifan (shutdown). Status ingesti CLI dan Console menggunakan pembacaan yang sama serta menampilkan kegagalan ingesti, jurnal lokal, dan jurnal pemilik secara terpisah. Error kosong yang dilaporkan oleh backend yang lebih lama tetap dianggap sebagai kegagalan, disertai pemberitahuan eksplisit bahwa detailnya tidak tersedia.

Proyeksi file memiliki pengakuannya sendiri. Sebelum menambahkan data (append), jurnal mencatat identitas file dan offset aslinya. Setelah crash, byte lengkap yang cocok diterima satu kali; penambahan parsial yang terbukti akan diputar ulang (replay) dari offset tersebut. Byte yang tidak terkait atau tergantikan menyebabkan diagnostik dan tetap dibiarkan utuh. Rotasi dan kompresi diserialisasi bersama operasi append. Retensi file dapat menghapus arsip historis yang telah diakui sesuai `maxSize`/`maxFiles`; retensi ini tidak menggusur rekaman pengiriman yang tertunda.

### Waktu dan pesan multibaris {#time-and-multiline-messages}

- Pesan terstruktur mempertahankan timestamp yang disertakannya. PostgreSQL menyimpan mikrodetik; timestamp asli juga tetap bertahan dalam metadata penangkapan. Pengurutan tidak pernah mengarang pecahan detik. Urutan penangkapan dan ID stabil terpisah dari waktu kejadian (event time).
- Pesan tidak terstruktur membawa waktu pembacaan pertama dari pipe oleh proses induk. Itu adalah waktu penangkapan, bukan bukti kapan proses anak menghasilkan teks tersebut. Detail rekaman mengidentifikasi waktu `reported`, `captured`, `inferred`, atau waktu lawas `observed`.
- Baris JSON mendefinisikan batas yang eksplisit. Kelanjutan yang terindentasi dan stderr tidak terstruktur yang berurutan dirakit per proses/aliran hingga batas terstruktur berikutnya atau waktu diam selama 100 ms. Output teks biasa yang sembarang tidak memiliki protokol batas pesan universal; gunakan JSON terstruktur berbatas baris baru (newline-delimited) untuk batas yang ditentukan aplikasi secara tepat.
- Rekaman multibaris yang tertunda dicatat ke jurnal sebelum dianggap diterima. Pemilik yang terinterupsi meninggalkan byte tersebut dalam kondisi dapat dipulihkan. Baris fisik di atas 256 KiB menggunakan fragmen tertaut; rekaman multibaris berukuran berlebih mempertahankan referensi kelanjutan. Batas fragmen merupakan metadata eksplisit, bukan teks yang dibuang.
- Header berformat rapi yang hanya mencantumkan waktu dalam sehari memerlukan inferensi tanggal. Output historis tanpa tanggal tetap bersifat tidak pasti; implementasi ini tidak secara retroaktif mengarang timestamp untuk file lama.

### File dan kegagalan startup {#files-and-startup-failures}

Aplikasi mandiri menulis `logs/{app}/app.log`; aplikasi proyek menulis `projects/{project}/{stack}/logs/{app}/app.log`. Rekaman error dan fatal juga masuk ke `error.log`. File JSON menyertakan metadata penangkapan `_omnitron`. Daemon menulis `logs/omnitron.log`. Nilai default tetap `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true`; penimpaan per aplikasi menggunakan `observability.logging`.

Penjaga entri asli (native entry guards) mencakup impor dan inisialisasi sebelum Titan tersedia. Penjaga ini secara sinkron melaporkan satu kegagalan terstruktur dengan waktu UTC, ID, komponen, dan stack ke stderr, serta mempertahankan file sumber privat di bawah `$OMNITRON_HOME/data/startup-failures`. Backend yang berfungsi berikutnya mengimpor file-file tersebut melalui jurnal tahan lamanya dengan checkpoint impor atomik. Startup berulang tidak menduplikasi baris tersebut. Simpan file sumber ini sebagai bukti; kegagalan penyimpanan tetap dapat menjadikan stderr sebagai tujuan akhir yang tersedia.

Tail dalam memori (in-memory tail) adalah tampilan praktis yang terbatas. Riwayat basis data, pengiriman tertunda yang tahan lama, dan file yang dirotasi memiliki retensi dan ketersediaan yang berbeda; jendela langsung (live window) yang penuh bukanlah bukti bahwa tidak ada rekaman lain.

Proyeksi file selama `LogManager.dispose()` memiliki anggaran waktu default lima detik,
yang dapat dikonfigurasi melalui `LogManagerConfig.shutdownProjectionTimeoutMs`. Rekaman yang sedang diproses (in-flight)
diselesaikan sebelum jurnal ditutup; rekaman berikutnya ditangguhkan saat
anggaran waktu habis. Hal ini membatasi pengurasan backlog, bukan panggilan I/O sistem operasi
yang macet. Rekaman yang ditangguhkan dan niat penambahan (append intents) tetap berada di SQLite dan diputar ulang setelah
startup berikutnya dengan ID dan offset yang sama. Pemanggil disposal yang berjalan bersamaan menunggu
penyelesaian yang sama. Hal ini mencegah backlog file turunan yang besar menahan tanda terima shutdown pemilik
tanpa batas waktu; mekanisme ini tidak membuang atau mengakui rekaman yang belum
tertulis. Pemanggilan `flush()` secara eksplisit di luar disposal tetap menunggu proyeksi file selesai.

### Jurnal owner dan supervisor {#owner-and-supervisor-journals}

Execution owner residen memiliki worker pool bahkan ketika backend diganti.
Stdout terstrukturnya mencakup alasan penggantian worker (`max_lifetime`,
`request_count`, `memory_limit`, `memory_warning`) dan penghentian proses. Menyimpan
stderr saja akan menghilangkan event ini, termasuk error yang dipancarkan oleh logger JSON.

Job launchd yang dihasilkan menyimpan baik stdout maupun stderr. Dalam mode residen,
owner menulis ke `$OMNITRON_HOME/execution/owner-service.log` dan guardian backend
ke `$OMNITRON_HOME/execution/supervisor.log` (di bawah direktori eksekusi yang
dikonfigurasi jika ditimpa). Rendering unit secara programatik dapat menetapkan
`stdoutLog` terpisah; jika tidak, kedua stream berbagi `stderrLog`. Path yang dibuang,
relatif, dan mengandung karakter kontrol ditolak. Unit systemd yang dihasilkan
secara eksplisit mengarahkan kedua stream ke jurnal:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Jurnal supervisor native ini terpisah dari arsip log aplikasi dan
kebijakan retensinya. Terapkan retensi jurnal host atau rotasi file pada jurnal tersebut.
Mengedit unit yang terpasang tidak akan menghubungkan ulang file descriptor dari proses yang sedang berjalan.
Tinjau definisi lama dan baru, pertahankan konfigurasi runtime dan privat asli,
serta jadwalkan restart owner yang terkontrol; tindakan ini me-restart aplikasi
milik owner tersebut. Serah terima backend saja membuat logging owner tetap tidak berubah. Record
yang sudah dibuang oleh unit lama tidak dapat direkonstruksi.

### RPC `OmnitronLogs` {#omnitronlogs-rpc}

| Metode | Efek |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filter & kembalikan entri (catatan: filter teks lengkap adalah `search`, bukan `grep`; paginasi dengan `limit`/`offset`) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Kembalikan `tail` entri terakhir (default 100) dalam urutan kronologis — lakukan polling untuk tailing mendekati real-time |
| `getLogStats()` | Jumlah tersimpan yang pasti dan rentang arsip; query analitik, bukan pemeriksaan kesehatan melalui polling |
| `getIngestionStats()` | Kapabilitas penangkapan, record/byte tertunda yang tahan lama, error owner, commit DB terakhir yang terkonfirmasi, dan kegagalan tulis terakhir; ringan untuk di-poll |

`streamLogs` adalah panggilan "entri terbaru" yang ramah polling, bukan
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

Console **Logs** dan `omnitron logs --status` menggunakan pembacaan `OmnitronLogs.getIngestionStats()` yang sama. Untuk verifikasi peluncuran jarak jauh, RPC `OmnitronLogs.readLocalLaunchLogs(...)` yang khusus untuk `service_role` memaginasi baris database `logs` lokal penerima (`nodeId IS NULL`) yang dibatasi pada handle aplikasi terkonfirmasi dan jendela waktu peluncuran (ini tidak membaca file stdout/stderr lokal mentah). Status tersebut menjelaskan backend yang terhubung; memilih node jarak jauh di tabel log tidak mengubah penghitung ingesti lokal menjadi bukti jarak jauh. Periksa diagnostik replikasi node untuk jalur pengiriman jarak jauh.

`lastCommitAt` adalah commit database yang berhasil, bukan timestamp event terbaru. `journal.pending` mencakup record yang menunggu pengiriman, dan `journal.assembling` mengidentifikasi pesan yang masih digabungkan. `ownerPending` adalah backlog owner yang diamati. `lastError`, `ownerError`, dan error jurnal menjelaskan kegagalan; angka nol pada backend yang tidak tersedia atau lebih lama tidak pernah menggantikan bukti. Penghitung menjelaskan masa hidup kolektor ini, bukan bukti bahwa data historis tidak pernah hilang.

`capture: legacy-owner` secara eksplisit berarti owner yang berjalan tidak memiliki protokol tahan lama. Pembaruan backend saja tidak dapat memperbaiki pemotongan lama, backlog event volatil, atau timestamp pipe yang hilang. Memperbarui owner memerlukan restart aplikasi yang disetujui. Jangan gunakan backend lama dengan owner baru sebagai rollback diam-diam: pulihkan pasangan owner/backend yang cocok, dengan mempertahankan semua jurnal.

Sebelum mengganti owner lama, simpan pasangan rilis owner/backend yang tepat,
konfigurasi supervisi, inventaris aplikasi, konfigurasi restart, dan cadangan
SQLite online. Siapkan kandidat dan rollback dengan dependency closure yang sama.
Sebelum menghentikan aplikasi, baca deklarasi bootstrap-nya dalam proses terisolasi
menggunakan kandidat, executable Node dan argumen preload aktual milik host, serta
direktori kerja daemon. Pemeriksaan impor paket saja tidak menguji
pemuatan proses anak. Preload framework harus di-resolve dari runtime yang terpasang
bahkan ketika daemon mengubah direktori kerjanya; pertahankan direktori yang dilihat
oleh definisi aplikasi.
Kuras aplikasi secara halus, hentikan kedua supervisor, ganti owner dan backend
sebagai satu pasangan yang telah ditinjau, lalu pulihkan inventaris dan status pantauan yang tersimpan. Restart owner
tidak dapat mentransfer pipe dan worker thread yang sudah ada; proses ini memerlukan jendela pemeliharaan aplikasi yang terkontrol bahkan ketika serah terima backend biasa berjalan mulus.

Terima transisi hanya setelah CLI dan Console melaporkan penangkapan tahan lama, database
memiliki commit terkonfirmasi, error owner/jurnal tidak ada, dan record yang tertunda telah
dikonfirmasi. Verifikasi kesehatan aplikasi, progres RPC/replikasi, dan identitas eksperimen
yang tidak dapat diubah sebagai pemeriksaan terpisah. Proses yang berjalan saja tidak cukup.
Rollback memulihkan pasangan rilis dan konfigurasi supervisi yang tersimpan, sambil mempertahankan
semua data dan jurnal pengiriman saat ini; jangan pulihkan snapshot database lama menimpa
penulisan yang lebih baru. Record historis tanpa bukti penangkapan asli mempertahankan keterbatasan
tersebut setelah upgrade; timestamp aslinya tidak dapat direkonstruksi dengan
melabeli ulang.


Baris log ringkas menampilkan waktu event; metadata yang diperluas mencakup ID penangkapan, proses, stream, urutan, timestamp lengkap, dan basis waktu. JSON CLI menyertakan metadata yang sama. `LogEntryDto.timestamp` tetap dalam milidetik epoch demi kompatibilitas; gunakan metadata untuk memeriksa presisi fraksional aslinya.

## Metrik {#metrics}

### Alur {#flow}

Daemon mengumpulkan observasi proses melalui Titan. Sampel worker masuk ke riwayat lokal dan outbox replikasi dalam satu transaksi SQLite. Controller menarik entri yang tertunda dan menulis riwayat yang dihasilkan ke PostgreSQL. CLI dan Console membaca diagnostik penyimpanan yang sama. Lihat [alur data metrik](./architecture.md#data-flow--metrics-aggregation).

### Persistensi dan konfirmasi metrik {#metric-persistence-and-confirmation}

Riwayat metrik daemon menggunakan adaptor SQL Titan: PostgreSQL pada master dan
SQLite pada daemon slave yang telah diperbarui. Kueri riwayat Console, diagnostik CLI, dan
indikator kesehatan `metrics-storage` merujuk ke penyimpanan yang sama tersebut. Tidak ada tabel metrik kedua yang
hanya dapat ditulis (*write-only*).

- Panggilan pengumpulan lokal mengantrekan pengukuran. `flush()` mengonfirmasi bahwa
  penyimpanan yang dipilih telah menyelesaikan penulisan yang diantrekan; `recordDurable()` mengembalikan
  tanda terima commit persisten atau menolak.
- Slave melakukan commit untuk setiap metrik dan entri outbox replikasinya secara atomik.
  Antrean yang tertunda tetap bertahan melewati penggantian daemon dan penyambungan ulang database.
- Master melakukan commit untuk metrik yang diterima dan hasil `sync_ingested` secara atomik.
  Respons yang hilang membiarkan entri sumber yang sama tetap tertunda; pemutaran ulang (*replay*) mengembalikan
  hasil yang sudah ada tanpa menulis metrik dua kali.
- Stempel waktu sampel asli dan label node sumber tetap terjaga selama pengiriman. Setiap
  siklus polling menjalankan satu sampler proses (mencegah sampler konkuren duplikat),
  dan registri Prometheus langsung mengekspos sampel persis yang di-commit oleh
  replikasi alih-alih nilai bertahap yang belum dikonfirmasi; registri tersebut bukan database riwayat.
  Ketika retensi PostgreSQL ditunda oleh penulisan yang lambat, pembersihan yang terlambat memeriksa
  interval tenang penulis lokal/backlog di antara commit replika sebelum mencoba ulang.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

Perintah pertama menyertakan `storage.status` serta ringkasan/detail yang sama seperti yang ditampilkan pada
halaman Metrik Console. Baik CLI maupun Console menginterpretasikan `MetricsStorageStatus`
melalui `metricsStorageReading(status, now?)` dari
`@omnitron-dev/omnitron/metrics-storage-reading`, yang mengembalikan `{ severity, summary, detail }`.
Fungsi ini membedakan penyimpanan persisten, volatil, dan tidak diketahui,
sampel/byte yang diantrekan, penulisan yang selesai, error, kegagalan retensi (termasuk
fase vacuum/WAL/batas waktu PostgreSQL yang ditunda), pengambilan sampel arsip yang disengaja
(`sampledOut` menambahkan `"<N> periodic readings kept live only by archive policy"` ke `detail` tanpa memunculkan peringatan di `issues`), dan
kehilangan yang diketahui (`droppedSamples`). Penghitung pengumpulan/penulisan mendeskripsikan instans MetricsService saat ini, termasuk
percobaan ulang yang terkonfirmasi. Riwayat yang diimpor dan commit replikasi masuk memiliki buktinya
sendiri; penghitung tanda terima replikasi mempertahankan epoch pelacakannya di disk. Panggilan RPC yang berhasil atau
antrean yang kosong tidak menggantikan konfirmasi database.

#### Perlindungan cadangan virtual-host dan irama arsip adaptif {#virtual-host-reserve-protection}

Pada daemon master terkelola dengan `storageRoots` virtual yang dikonfigurasi (lihat
[Root penyimpanan dan reservasi batch](./infrastructure.md#storage-roots-and-batch-reservations)),
kontainer DI menghubungkan `ControllerMetricsStorage` alih-alih
`PostgresMetricsStorage` biasa:

- **Penjaga cadangan host pra-penulisan**: sebelum membuka transaksi penulisan metrik atau
  tanda terima PostgreSQL, controller memeriksa ulang kedua root penyimpanan `vm` dan `backing`
  (mensyaratkan digest kebijakan yang tidak berubah dan observasi terbaru `< 30_000 ms`),
  mengurangi reservasi penyimpanan batch yang belum diselesaikan (`reservedHostBytes`), dan
  mensyaratkan sisa ruang kosong di atas **`1/16` cadangan setiap volume** pada kedua
  volume. Jika salah satu volume turun di bawah batas tersebut atau pembacaannya hilang
  maupun kedaluwarsa, penulisan ditunda tanpa membuka transaksi PostgreSQL;
  *flush* ambang batas otomatis mundur ke `flushInterval` terjadwal sementara
  penyapuan retensi (`cleanup`) tetap berjalan. Luapan buffer menambah
  `droppedSamples`.
- **Irama arsip adaptif dengan histeresis**: dimulai secara konservatif dalam
  mode tekanan (irama arsip `60_000 ms` untuk gauge daemon, aplikasi, status, dan
  scrape Prometheus yang berulang), beralih ke frekuensi penuh (`0 ms` untuk
  gauge daemon/aplikasi/status, `5_000 ms` untuk gauge scrape Prometheus) setelah
  ruang kosong minimum di seluruh `vm` dan `backing` mencapai **`3×` cadangan**, dan
  kembali ke mode tekanan di bawah **`2×` cadangan**.
- **Sinyal yang selalu diarsipkan dan kesegaran langsung**: perubahan status (`app_status`,
  `app_restarts`, `app_instances`, penghitung permintaan/error), reset waktu aktif (*uptime*),
  sampel dengan ID pemanggil, `recordTyped`, dan `recordDurable` selalu melewati
  pengambilan sampel. Observasi berkala yang dilewati menambah `sampledOut` (tidak pernah
  `droppedSamples`) sambil tetap menyegarkan cache langsung dalam memori (dibatasi pada
  `10_000` entri, dibersihkan pada `evictApp`) sehingga `getLatest()` dan `getSnapshot()`
  tetap mutakhir meskipun buffer penulisan penuh.

Migrasi `015_persistent_metrics` membuat tabel `metrics_samples` Titan beserta
indeksnya melalui siklus hidup migrasi berbasis Kysera yang sudah ada di Omnitron. Untuk
backend residen, siapkan/terapkan transisi skema aditif yang telah ditinjau sebelum
serah terima; pertahankan runtime rollback dan tanda terima persisnya. Jangan jalankan migrasi turun (*down migration*)
untuk melakukan rollback pada backend. Pembaruan slave menggunakan penginisialisasi skema SQLite lokal.
Aplikasi tidak memerlukan dependensi Kysera secara langsung.

Tanda terima lama yang belum terverifikasi disimpan sebagai bukti historis. Peningkatan versi (*upgrade*) tidak dapat
mensertifikasinya. `omnitron --json node reconcile <node>` membandingkan payload metrik
yang disimpan dengan database; `--restore` secara eksplisit memperbaiki sampel yang hilang dan
mencatat bukti commit baru. Klaim asli tetap tidak berubah. Console dan CLI menampilkan
verifikasi/pemulihan selanjutnya secara terpisah; lihat [batas rekonsiliasi dan pemulihan](./cluster.md#reconcile-historical-metric-receipts).
Pembaruan master langsung meningkatkan konfirmasi untuk pengiriman baru; produser polling
sumber baru beralih ke outbox atomik setelah backend-nya diperbarui.

Buffer pengumpulan biasa bersifat terbatas dan volatil sebelum commit. Nilai bawaannya
adalah 50.000 sampel / 16 MiB; luapan akan dilaporkan, tidak pernah diakui sebagai data persisten.
Riwayat grafik menggunakan `monitoring.metrics.historyMaxAge` (bawaan `7d`), yang diteruskan ke
kebijakan retensi Titan. Misalnya, `historyMaxAge: '24h'` menyimpan satu hari. Bidang
numerik lawas `monitoring.metrics.retention` tidak mengontrol riwayat SQL.
Pemangkasan riwayat grafik dan pemangkasan entri replikasi yang telah
terkirim adalah operasi terpisah. Lihat [kontrak metrik Titan](../titan/modules/metrics.mdx)
untuk panggilan tahan lama (*durable*), pengaturan database, batas anggaran kueri, dan adaptor penyimpanan opsional.

### Sisi produser — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` adalah
jembatan di dalam daemon yang:

- Menampung `MetricsService` yang digunakan bersama oleh layanan daemon.
- Mendorong metrik internal daemon (jumlah panggilan RPC, event pengawasan
  aplikasi, hasil rekonsiler infrastruktur) ke penyimpanan pada irama
  yang sama dengan metrik sisi aplikasi.
- Menghasilkan seri `omnitron_*` tingkat daemon bersama seri
  per aplikasi, menerbitkan gauge scrape Prometheus per aplikasi dalam satu panggilan
  `recordBatch()` berstempel waktu di dalam `refreshAppGauges()` sehingga gauge langsung tetap mutakhir
  sementara penulisan arsip tetap dibatasi oleh kebijakan penyimpanan.

### Metrik aplikasi dan replikasi worker {#application-metrics-and-worker-replication}

Impor `TitanMetricsModule` untuk instrumen khusus aplikasi. Registri aplikasi dalam memori mempertahankan sampel di dalam proses tersebut. Konfigurasikan adaptor penyimpanan persisten ketika aplikasi memerlukan riwayat tersimpannya sendiri. [Panduan metrik Titan](../titan/modules/metrics.mdx) membahas perekaman, kueri, dan *flush* sampel.

Daemon mengambil sampel proses yang diawasinya. Worker menulis sampel dan entri replikasi dalam satu transaksi SQLite. Controller menarik entri melalui mesh terautentikasi, melakukan commit bukti pengiriman, dan mengakui sumbernya. Gunakan `omnitron --json metrics` dan diagnostik node untuk memeriksa persistensi serta backlog replikasi. Sumber yang lebih lama mungkin memiliki cakupan bukti yang berbeda.

### Sisi pembacaan — `OmnitronMetrics` (dari `titan-metrics`) {#read-side--omnitronmetrics-from-titan-metrics}

Daemon mendaftarkan fasad `OmnitronMetricsRpcService` yang dilindungi peran
di atas layanan metrik Titan. Aplikasi web dan CLI menggunakan kontrak yang sama.

Lihat [dokumentasi titan-metrics](../titan/modules/metrics.mdx) untuk
API lengkapnya — `getSnapshot`, `querySeries`, `getPrometheusText`,
`getStorageStatus`, dan operasi pemeliharaan terbatas.

### Endpoint scrape Prometheus — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` menjalankan
server HTTP mandiri berukuran kecil *berdampingan* dengan antarmuka RPC, sehingga
Prometheus yang sudah ada dapat melakukan scrape pada daemon secara langsung:

- `GET /metrics` → eksposisi Prometheus text/plain
  (`metrics.getPrometheusText()`, setelah menyegarkan gauge per aplikasi dalam satu
  batch). Di bawah `ControllerMetricsStorage`, scrape `/metrics` konkuren menjaga
  eksposisi langsung tetap segar sambil membatasi persistensi arsip gauge `omnitron_app_*`
  paling banyak sekali setiap `5 s` saat ruang kosong mencukupi atau `60 s` saat disk
  mengalami tekanan (mencatat transisi status, perubahan restart, dan reset uptime
  secara langsung). Seri eksportir tersebut juga dikecualikan dari
  `acceptsSnapshotMetric`, sehingga melakukan scrape `/metrics` tidak dapat memalsukan atau menyegarkan
  keaktifan proses di `getLatest()` / `getSnapshot()`.
- `GET /healthz` (dan `/health`) → `ok` untuk pemeriksaan keaktifan (*liveness probe*).
- Lainnya → 404; selain GET → 405.

Daemon Omnitron mengikat `MetricsServer` ke **`127.0.0.1`** pada `httpPort + 3`
(≈ `9803`) tanpa mengekspos bidang `host` atau `authToken` dalam `config.json` daemon
— untuk melakukan scrape daemon dari jarak jauh, gunakan reverse-proxy atau tunnel SSH ke
`127.0.0.1:<httpPort + 3>`. Saat menginstansiasi `MetricsServer` secara terprogram
(`MetricsServerOptions`), Anda dapat menetapkan `host` (misalnya `0.0.0.0`) bersama
token bearer (`authToken`, dibandingkan dalam waktu konstan pada `/metrics`, sementara
`/healthz` tetap bersifat publik; alamat non-loopback tanpa token akan mencatat peringatan keras).

Jadi prinsip dasar "tidak ada Prometheus terpisah untuk di-deploy" tetap berlaku —
tetapi jika Anda *memang* menjalankan Prometheus, inilah endpoint yang menjadi
tujuannya, bukan jalur pembacaan RPC.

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

Ini adalah snapshot kanonik mengenai "apa yang digunakan oleh semua pihak" — digunakan oleh
ubin ringkasan dasbor.

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # local PostgreSQL lock/wait, databaseBytes, relation and metrics_samples index sizes
```

`--local-postgres-waits` mengukur ukuran relasi (`metrics_samples`, `logs`,
`sync_ingested`) serta ukuran indeks dan jumlah pemindaian `metrics_samples` secara individual sebelum
menghitung `databaseBytes` seluruh database, sehingga timeout seluruh database tidak pernah membuang
pengukuran per tabel atau per indeks.

Untuk kueri deret waktu (`OmnitronMetrics.querySeries`), gunakan
aplikasi web — `OmnitronMetrics` adalah layanan yang dihosting di daemon, sehingga
tidak dapat dijangkau melalui `omnitron exec` (yang menargetkan layanan
yang berjalan di dalam aplikasi terkelola).

## Jejak {#traces}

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
| `getTrace({traceId})` | Satu trace (seluruh span-nya) |
| `queryTraces(filter)` | Memfilter berdasarkan layanan / operasi / durasi / tag / waktu |
| `getServiceMap()` | Graf panggilan `service_a → service_b` turunan |

Penyimpanannya **berbasis Postgres**, bukan ring dalam memori:
`TraceCollectorService` melakukan buffer penulisan untuk span (melakukan *flush* ke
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
layanan RPC yang dihosting di daemon, dan `omnitron exec` hanya menjangkau
layanan *di dalam aplikasi terkelola* (merutekan berdasarkan nama aplikasi) — sehingga
API trace dikonsumsi oleh halaman `/traces` aplikasi web alih-alih
dari CLI.

## Kegagalan operasional {#operational-failures}

[Panduan diagnostik](./diagnostics.md) menjelaskan penangkapan kegagalan, status pemulihan di CLI dan Console, serta pengiriman opsional melalui notifikasi Titan. Indikator runtime melaporkan kegagalan daemon yang belum terselesaikan secara independen dari kesehatan proses aplikasi dan infrastruktur.

### Tata bahasa dan validasi aturan peringatan — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

Evaluasi daemon, formulir aturan Console, dan `omnitron doctor` berbagi satu modul tanpa dependensi, `@omnitron-dev/omnitron/alerts`, sehingga aturan yang tidak dapat diurai oleh evaluator ditolak sebelum dibuat alih-alih tetap terlihat hijau secara diam-diam.

Lima bentuk ekspresi yang diterima (`ALERT_EXPRESSION_FORMS`, dirangkum dalam `ALERT_EXPRESSION_HELP`) adalah:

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

Teruskan `partial = true` ke `readAlertRuleFields(input, true)` saat memvalidasi pembaruan patch (`OmnitronAlerts.updateRule`) agar bidang yang dihilangkan tetap tidak ada. `@omnitron-dev/omnitron/alerts` juga mengekspor `ALERT_QUERY_LIMIT`, batas bersama yang digunakan oleh kueri daftar peringatan di seluruh daemon dan Console. Pembaruan dan penghapusan aturan menerima `expectedRevision` opsional (`AlertRuleTarget`) untuk mencegah pengeditan bersamaan, sementara `getActiveAlerts({ inboxFor })` dan `markNotificationsRead({ inboxFor, ids })` menyinkronkan tanda terima baca privat.

### Hasil baris audit — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` dan tampilan Audit Console berbagi `@omnitron-dev/omnitron/audit-outcome` untuk mengklasifikasikan bagaimana tindakan yang diaudit berakhir tanpa dependensi Node:

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` membaca `details.outcome` (`'ok' | 'partial' | 'failed'`) atau beralih ke `'failed'` ketika `action` diakhiri dengan `.failed` (mengembalikan `null` jika tidak ada yang tercatat). `outcomeReason` mengekstrak `details.notUp` untuk baris `'partial'` dan `details.error` / `details.message` untuk baris `'failed'` bersama kunci sumber sehingga pemanggil tidak mengulanginya di bidang detail yang tersisa.

### Verifikasi pengiriman peringatan dari satu node {#alert-drill}

Dapatkah controller menampilkan insiden kritis dari worker jarak jauh? Seorang administrator dapat mengirim insiden bertanda **TEST** melalui mesh yang terdaftar. Tindakan ini menulis event nyata ke riwayat Alerts. Pilih satu node jarak jauh yang terdaftar dan gunakan ID lengkapnya.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Pengamatan | Apa yang dibuktikannya |
| --- | --- |
| Tiket yang diterbitkan dan ID event | Worker telah mengantrekan pengujian. Pengiriman masih tertunda. |
| Bukti yang terkonfirmasi | Controller telah memverifikasi tanda terima yang disimpan untuk event tersebut. |
| Entri riwayat terselesaikan yang cocok | Pengujian muncul di Alerts terbaru controller untuk node tersebut, lengkap dengan waktu pemicuan dan penyelesaian aslinya. |

CLI memeriksa ketiga tahap tersebut. Jika kehabisan waktu, simpan tiket yang dikembalikan beserta bukti apa pun. Periksa tiket tersebut dengan `OmnitronNodes.inspectAlertDrill` sebelum menerbitkan uji coba lain. Perintah baru akan membuat insiden lain. Hasilnya mencakup riwayat Alerts controller. Periksa saluran notifikasi eksternal secara terpisah.

Tambahkan `--reconnect` hanya selama jendela pemeliharaan ketika daemon sedang menganggur. Opsi tersebut menghubungkan ulang tautan manajemen node yang dipilih sebelum pengiriman.

## Kesehatan {#health}

Dua tingkatan: **kesehatan app/infra** (pemeriksaan sesuai permintaan melalui `OmnitronHealth`) dan **kesehatan node** (ketersediaan lintas mesin). Di atas keduanya terdapat **indikator titan-health** yang merangkum status langsung untuk ringkasan `/health` milik daemon itu sendiri.

### `OmnitronHealth` — pemeriksaan aktif {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`, diekspos sebagai `OmnitronHealth`) menggabungkan kesehatan aplikasi dari orchestrator dengan pemeriksaan HTTP/TCP aktif. CLI, Console, dan alat agen membaca layanan bersama ini:

- **Kesehatan aplikasi** — pemeriksaan domain yang dikembalikan oleh worker yang disupervisi. Pemeriksaan yang gagal atau RPC yang gagal tetap terlihat meskipun proses sedang online.
- **Kesiapan yang dideklarasikan** — pengukuran kesiapan yang dikonfigurasi menggantikan titik akhir HTTP yang diasumsikan saat disediakan oleh aplikasi.
- **HTTP** — GET `/health` pada port aplikasi yang dipublikasikan; mengharapkan HTTP 200.
- **TCP** — terhubung ke port yang dipublikasikan dari layanan infrastruktur yang dideklarasikan.
- **Keaktifan proses** — dilaporkan secara terpisah; hal ini tidak mengesampingkan pemeriksaan yang gagal.

Hook kesehatan harus mengembalikan `{ status, checks: [{ name, status, message }] }`. Bidang `details` kustom bukan bagian dari kontrak ini: letakkan alasan yang dapat ditindaklanjuti di `message` milik pemeriksaan tersebut. Hook yang hanya mengembalikan putusan degraded atau unhealthy tetap menyebabkan laporan agregat gagal. `omnitron --json health-check [app]` mengembalikan pemeriksaan yang sama dengan kode keluar bukan nol untuk laporan unhealthy atau degraded.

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

`apps/omnitron/src/monitoring/app-health.indicator.ts` adalah indikator titan-health (bernama `'apps'`) — **bukan** pemeriksa jaringan. Indikator ini membaca `orchestrator.list()` dan memberi peringkat berdasarkan *status proses*: `healthy` saat semua aplikasi terkelola online, `degraded` saat sebagian mengalami crash/error, dan `unhealthy` saat aplikasi `critical` mati. Indikator ini memasok data ke ringkasan `/health` teragregasi milik daemon, bukan jalur pemeriksaan HTTP/TCP per aplikasi di atas.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` adalah padanan untuk infrastruktur (bernama `'docker'`). Terhubung dengan konteks kesehatan infrastruktur milik manajer proyek, metode `check()`-nya secara aktif menanyakan Docker melalui `listManagedContainers({ orThrow: true, consoleEvidence: true })`, gagal sebagai `unhealthy` jika Docker tidak merespons, dan mengevaluasi kontainer terkelola terhadap intensi stack lokal (diperlukan, dinonaktifkan secara sengaja, dipensiunkan, atau belum terselesaikan — lihat [Status kontainer dan intensi stack](./diagnostics.md#container-state-and-stack-intent)). Pada slave sistem Linux awal yang belum tersentuh (`runtime/initial-slave.json` dan `runtime/initial-supervision.json` yang sesuai tanpa aplikasi, stack, proyek, infrastruktur, atau gateway yang dikonfigurasi, tanpa variabel `DOCKER_*`, tanpa soket rootless, dan tanpa instalasi Docker di host), `check()` melaporkan `unhealthy` (`'Waiting for the resident owner to confirm the workload inventory'`) hingga resident owner mengonfirmasi inventaris beban kerja kosong, lalu melaporkan `healthy` dengan `{ source: 'not-required', total: 0, running: 0, services: [] }`. Setelah Docker atau beban kerja apa pun pernah teramati, `dockerRequired` terkunci secara permanen sehingga gangguan Docker berikutnya selalu muncul sebagai `unhealthy`.

### RPC `OmnitronHealth` {#omnitronhealth-rpc}

| Metode | Efek |
| ------ | ---- |
| `checkApp({appName, port?})` | Periksa satu aplikasi sesuai permintaan |
| `checkApps()` | Periksa setiap aplikasi |
| `checkInfrastructure()` | Periksa setiap kontainer infrastruktur |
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

## Ringkasan — apa yang disimpan daemon {#putting-it-together--what-the-daemon-stores}

Direktori penyimpanan default adalah `~/.omnitron/`; `OMNITRON_HOME` dan pengaturan penyimpanan eksplisit dapat memindahkannya. Berkas-berkas pilihan ditampilkan di bawah ini. Nama aplikasi dan nama arsip yang dirotasi bergantung pada stack yang terdaftar dan pengaturan retensi.

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — Registri lokal, brankas rahasia terenkripsi (`state_kv`), intensi dan status eksekusi
  - `application-logs.sqlite` — Jurnal keluaran aplikasi yang persisten
  - `backend-logs.sqlite` — Jurnal keluaran backend yang persisten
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
- `execution/` — Jurnal resident owner dan guardian
- `secrets.enc` — Berkas impor sekali pakai lama (dimigrasikan ke `daemon-state.db` dan dihapus tautannya pada pemuatan pertama)
:::

Log, metrik, dan trace controller disimpan di basis data yang dikonfigurasi. Riwayat worker dan replikasi tertunda menggunakan penyimpanan SQLite lokal. Penyimpanan kueri ini terpisah dari jurnal pengiriman privat; lihat deskripsi pipeline di atas untuk semantik commit dan pengakuannya.

## Retensi {#retention}

| Sinyal | Default retensi |
| ------ | --------------- |
| Berkas log | `logging.maxFiles` × `logging.maxSize` per aliran |
| Basis data log | `logging.databaseRetentionDays` (default 14 hari; nilai nonpositif menonaktifkan pemangkasan) |
| Log yang belum diakui | Disimpan di jurnal lokal hingga kedua tujuan mengonfirmasi; tidak pernah dihapus oleh retensi berkas/basis data |
| Riwayat metrik Omnitron | `monitoring.metrics.historyMaxAge` (default `7d`, pembersihan setiap jam) |
| Riwayat metrik Titan mandiri | `retention.maxAge` (default `7d`) |
| Trace (buffer tulis) | ditulis ke Postgres pada 500 span atau setiap 5 detik |
| Trace (persisten) | Postgres (`OmnitronDatabase`) — pangkas/simpan pada lapisan DB |
| Riwayat kesehatan | `healthMonitor.retentionDays` (default 90 hari) |
| Event peringatan | dari retensi per aturan `OmnitronAlerts` |

Sesuaikan retensi agar cocok dengan anggaran penyimpanan; nilai default sudah memadai untuk armada berukuran kecil hingga menengah.

### Mengatur ulang riwayat telemetri {#resetting-telemetry-history}

Ketika tabel telemetri controller tumbuh besar atau membengkak, `omnitron doctor` memeriksa baris tertua yang disimpan di `public.logs` dan `public.metrics_samples` serta mengarahkan administrator ke pengaturan ulang yang ditinjau. Administrator dapat menghapus `metrics`, `logs`, atau `both` secara terpisah melalui [`omnitron telemetry reset`](./cli.md#telemetry-reset), tindakan **Reset history** pada halaman [Metrics](./console.md#metrics) dan [Logs](./console.md#logs) di Console, atau layanan RPC `OmnitronTelemetry` (`previewReset`, `resetHistory`, `resetReceipt`).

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

Pengaturan ulang hanya berjalan pada controller PostgreSQL dengan penyimpanan audit yang diaktifkan. Setiap pratinjau bersifat sekali pakai, kedaluwarsa setelah 2 menit (120 detik), dan terikat pada `userId`, `sessionId`, `scope`, waktu mulai basis data pemanggil, dan pengidentifikasi tabel target (`ONLY public.metrics_samples` dan `ONLY public.logs`, diverifikasi sebagai tabel biasa tanpa pewarisan, trigger truncate, atau kunci asing masuk). Konfirmasi berjalan dalam satu transaksi (`lock_timeout = '1s'`, `statement_timeout = '15s'`) yang memeriksa ulang sesi admin aktif, mengeksekusi `TRUNCATE TABLE ... CONTINUE IDENTITY RESTRICT`, dan mencatat event audit `telemetry.reset` dengan `beforeBytes` dan `afterBytes`.

Catatan audit, tanda terima sinkronisasi, berkas log lokal, cadangan, dan basis data jarak jauh tetap tidak tersentuh. Karena penyerapan langsung terus berjalan, sampel dan log yang diantrekan atau baru masuk dapat langsung muncul setelah konfirmasi. Jika balasan konfirmasi hilang, kueri `resetReceipt` (`--receipt <uuid>` atau **Check audit record** di Console) dengan cakupan yang sama alih-alih menerbitkan pengaturan ulang kedua.

## Menghubungkan telemetri dari aplikasi Anda {#wiring-telemetry-from-your-apps}

Stdout dan stderr dari aplikasi yang disupervisi sudah mencapai penangkapan log owner. Untuk menambahkan metrik khusus aplikasi, daftarkan modul metrik dan pilih penyimpanan berdasarkan retensi yang diperlukan. Contoh ini menggunakan registri lokal proses.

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

Metrik proses daemon dan replikasi bekerja secara independen dari registri tersebut. Untuk pemeriksaan kesiapan khusus aplikasi, konfigurasikan [Titan health](../titan/modules/health.mdx).

## Anti-pattern {#anti-patterns}

- **Label metrik ber-kardinalitas tinggi.** `userId` sebagai label
  mengalikan jumlah seri dengan jumlah pengguna. Gunakan bucket / tier,
  bukan ID per entitas.
- **Memperlakukan tail file sebagai bukti persistensi.** `--file` mendukung filter dan pemulihan luring, tetapi tail yang dibatasi tidak membuktikan pengiriman ke basis data atau cakupan riwayat yang lengkap. Periksa `logs --status` dan jendela riwayat yang diminta.
- **Tidak ada retensi pada penyimpanan metrik persisten.** Disk akan penuh;
  kueri menjadi lambat. Nilai default `'7d'` adalah pilihan yang masuk akal.
- **Melacak setiap span pada sampling 100%.** Volume yang tinggi akan melumpuhkan
  daemon. Gunakan head sampling di sisi produsen (titan-tracing memiliki
  sampler bawaan).
- **Endpoint health HTTP kustom yang berkomunikasi dengan basis data pada setiap probe.** Probe health berjalan setiap 15 detik — itu sangat banyak kueri yang sia-sia. Gunakan ringkasan health yang di-cache.
- **Memperlakukan `getMetrics()` sebagai panggilan berfrekuensi tinggi.** Metode ini melakukan agregasi lintas aplikasi; jika Anda memerlukan data per aplikasi secara real-time, lakukan kueri ke `OmnitronMetrics.querySeries` dengan filter yang tepat.

## Kueri terbatas dan bukti agen {#bounded-queries-and-agent-evidence}

Filter log divalidasi di kolektor sebelum konstruksi SQL, sehingga konsumen CLI, Console, dan RPC berbagi batasan yang sama: `limit` 1–1000, `tail` terbaru 1–10000, `offset` 0–100000, level/stempel waktu yang valid, rentang waktu yang terurut, serta string/label yang dibatasi. Batasan input ini dengan sendirinya tidak memberlakukan batas waktu eksekusi basis data. Lebih baik gunakan cakupan aplikasi dan jendela waktu yang sempit daripada paginasi offset yang dalam.

Pembaca pemantauan MCP menggunakan kembali layanan yang sama:

| Alat | Pembacaan dan anggaran |
| --- | --- |
| `monitoring.snapshot` | Snapshot metrik, ringkasan peringatan, dan penghitung ingesti log secara paralel; tanpa penghitungan arsip atau probe health aktif |
| `metrics.series` | 1–8 aplikasi dan nama metrik eksplisit, jendela positif hingga 24 jam, agregasi 1m/5m/15m/1h, maksimal 1000 titik yang diminta |
| `alerts.active` | Maksimal 100 peringatan yang sedang aktif; tidak mengakui (acknowledge) atau membisukannya |

Setiap sumber melaporkan status `available`, `unavailable`, atau `limited`, beserta waktu pengumpulan dan durasinya. Sumber yang gagal atau berukuran terlalu besar membuat jawaban gabungan berstatus `partial`. Setiap sumber memiliki anggaran respons 64 KiB dan batas waktu diagnostik lima detik; transport yang mendasarinya tetap memegang kendali pembatalan RPC. Sumber yang terlalu besar ditahan disertai permintaan untuk mempersempit cakupan, alih-alih disajikan sebagai subset yang lengkap.

Waktu pengumpulan **bukan** waktu kejadian maupun bukti kebaruan data. Periksa stempel waktu sumber dan kehilangan ingesti. Nol rekaman yang terbuang sejak daemon dimulai tidak membuktikan bahwa data yang lebih lama tidak pernah hilang. Ringkasan peringatan yang tersimpan tidak membuktikan bahwa evaluatornya saat ini sedang terhubung. Jumlah hasil sampling tidak boleh disajikan sebagai total populasi yang eksak.

Alat-alat ini saat ini berjalan melalui koneksi MCP administratif lokal. Alat-alat tersebut belum menyediakan cakupan agen terdelegasi, biaya kueri basis data yang dibatasi, langganan yang dapat dilanjutkan, ataupun jaminan retensi bukti. [Desain pemantauan agen](./agents.md#monitoring-as-evidence) menetapkan kontrak berikutnya tersebut beserta pengujian kegagalannya.

Perlakukan pesan log, trace, dan keluaran alat sebagai data yang tidak tepercaya. Instruksi yang tertanam di dalamnya tidak dapat mengotorisasi perubahan infrastruktur. Izin baca tidak pernah berarti izin untuk mengakui insiden, membisukan aturan, atau menjalankan remediasi.

### Mengaudit riwayat sebelum bukti pengiriman {#auditing-history-before-receipts}

Kesehatan replikasi saat ini dan kelengkapan historis merupakan pembacaan yang terpisah.
Untuk data sebelum adanya bukti pengiriman, gunakan [prosedur pemulihan riwayat
yang dipertahankan](./cluster.md#history-before-delivery-receipts). Diagnostik node di CLI
dan Console menampilkan cakupan sumber, waktu verifikasi, jumlah pemulihan,
dan celah yang belum terselesaikan yang sama. Impor historis tidak memperbarui gauge saat ini.
Rekaman yang memang sengaja berada di luar retensi tetap dapat diidentifikasi dalam arsip
sumbernya yang dipertahankan; rekaman tersebut tidak dilaporkan sebagai kegagalan transport.

Pemulihan selanjutnya menjaga audit pertama tetap utuh dan menautkan bukti baru yang sudah dikomit ke
sidik jari celah yang persis sama. Diagnostik membedakan temuan yang sudah terselesaikan dari
riwayat yang masih belum diketahui. Kelompokkan stack frame yang berulang ke dalam laporan galat sebelum
menghitung kejadian; stack trace polos atau header yang hanya berisi waktu dalam sehari tidak dapat diberi tanggal
berdasarkan waktu audit. Stempel waktu absolut di sekitarnya dapat memberikan konteks, tetapi
tidak menyediakan waktu kejadian yang eksak dengan sendirinya.

## Lihat juga {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — detail di sisi produsen
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — simpan-dan-teruskan (store-and-forward) untuk produsen luring
- [`titan-health`](../titan/modules/health.mdx) — kerangka kerja indikator
- [Referensi layanan](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [Arsitektur](./architecture.md) — letak pipeline ini berada
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`

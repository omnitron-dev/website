---
id: "id/omnitron/diagnostics"
slug: "/id/docs/omnitron/diagnostics"
title: "Diagnostik operasional"
description: "Tafsirkan temuan diagnostik, lacak buktinya, dan verifikasi pemulihan di CLI atau Console."
locale: "id"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "761f281fdd0d671c"
---

# Diagnostik operasional {#operational-diagnostics}

Diagnostik harus menyatakan apa yang gagal, apa yang teramati, dan apa yang dapat
memulihkan layanan. Omnitron menggunakan kontrak temuan yang sama pada perintah, kesehatan
runtime, dan adaptor notifikasi. Penangkapan tidak berarti pemulihan, dan penerimaan
broker tidak berarti seseorang telah menerima pesan.

`doctor` memeriksa skema basis data internal secara lengkap, termasuk tabel
`metrics_samples` milik Titan. Typecheck pengujian normal memverifikasi bahwa daftar
tabel yang diperlukan mencakup tabel modul bawaan serta tabel milik Omnitron sendiri.
Tabel metrik yang hilang adalah temuan basis data, bukan grafik kosong yang sehat.

## Menyelidiki kegagalan {#investigate-a-failure}

```bash
omnitron --json health
omnitron --json doctor
omnitron --json doctor --volumes-only
omnitron --json doctor --compare-volumes baseline-volumes.json
omnitron logs omnitron -n 100
omnitron inspect project/stack/application
omnitron migrate status --daemon
```

`doctor --volumes-only` memeriksa volume host yang terpasang sesuai permintaan (mengelompokkan berdasarkan sidik jari
soket, perangkat, dan ID sistem berkas, menandai `capacityVaries`, `infra.minio-capacity`,
`infra.storage-reserve`, `infra.volume-capacity`, dan `infra.health-probe`), sedangkan
`--compare-volumes <file>` membandingkan perbedaan snapshot volume yang tersimpan (`infra.volume-comparison`).

Diagnostik node di Console menampilkan indikator kesehatan yang sama dengan CLI. Indikator
`runtime-diagnostics` menyimpan kegagalan runtime yang belum terselesaikan. Perluas
**Evidence and recovery** untuk melihat penyebab, jumlah kemunculan, dan langkah selanjutnya; tautan
log mempertahankan node yang dipilih. Beralih node akan langsung menghapus pembacaan node
sebelumnya. Dialog menampilkan status memuat hingga node yang dipilih
menjawab, dan permintaan yang lebih lama tidak dapat menimpa pemeriksaan yang lebih baru.

| Batas kegagalan | Bukti dan respons |
| --- | --- |
| Proses aplikasi | Titan mengklasifikasikan kesalahan operasional dan mengontrol penghentian; Omnitron mengawasi status proses dan menangkap log |
| Proses daemon | Penolakan yang tidak tertangani, pengecualian yang tidak tertangkap, dan kegagalan startup menghasilkan diagnostik terstruktur yang disamarkan |
| Pekerjaan terjadwal | Pembersihan sesi, metrik, evaluasi peringatan, detak jantung armada, rotasi log, dan replikasi mempertahankan status kegagalan hingga eksekusi berhasil |
| Dependensi startup | Migrasi yang gagal, pendaftaran penjadwal yang hilang, telemetri, trace, dan pemilihan pemimpin tetap terlihat pada kesehatan |
| Basis data | Penolakan kueri, penyebab bersarang, kode driver, kegagalan transaksi/rollback, dan integritas migrasi tetap dapat dibedakan |
| Pengamat peristiwa | Kegagalan asinkron reguler dan wildcard mencapai pemanggil; kegagalan pengamat siklus hidup notifikasi menurunkan kesehatan tanpa mengirim ulang pesan yang sudah terkirim |
| Pengiriman peringatan | Outbox peringatan yang ada mempertahankan transisi yang tertunda dan mencatat kegagalan pengiriman, termasuk konsumen yang tidak ada |
| Transport notifikasi | Adaptor diagnostik membedakan publikasi yang diantrekan, duplikat, konsumen tidak tersedia, dan publikasi gagal |

Kesehatan runtime adalah proyeksi terbatas dari proses daemon ini, bukan penyimpanan peristiwa
persisten kedua. Proyeksi ini menyimpan paling banyak 100 kode diagnostik aktif dan menghitung
pengulangan. Log daemon adalah catatan persistennya. Catatan yang tergusur dilaporkan sebagai
hilangnya cakupan proyeksi; memulai ulang akan menghapus status lokal proses, bukan lognya.
Kegagalan yang tidak tertangani tidak otomatis dinyatakan pulih. Pekerjaan berkala menghapus
temuannya sendiri hanya setelah eksekusi berikutnya berhasil.

Batas stderr darurat menggunakan penulisan sinkron native. Disk yang penuh, pipe yang
tertutup, atau deskriptor yang tidak dapat ditulisi tidak dapat memicu kesalahan aliran yang tidak tertangani dan menghentikan
pemilik saat sedang melaporkan kegagalan lain. Penulisan yang gagal mempertahankan jumlahnya,
kesalahan terakhir, dan stempel waktu dalam kesehatan `runtime-diagnostics`, bahkan setelah temuan
awal terselesaikan. Catatan ini tetap berada dalam memori terbatas; penyimpanan yang tidak tersedia
berarti catatan tersebut tidak direkam secara persisten. Upaya keluaran berikutnya yang berhasil akan menghapus
kesalahan keluaran saat ini, sementara jumlah kegagalannya tetap ada. Kesehatan sink logger Titan
dan jurnal log persisten melaporkan kegagalan asinkron dan pengakuan commit mereka sendiri; menerima panggilan log tidak membuktikan persistensi.

Pemantau proses mengamati pengecualian tanpa menggantikan kebijakan penghentian Titan.
Pengecualian fatal tidak menjadi aman hanya dengan mencatatnya ke log. Status sehat juga
tidak membuktikan kebenaran aplikasi: daftarkan pemeriksaan kesehatan domain dan
pantau cakupannya. Daemon yang lebih lama tanpa indikator runtime muncul sebagai
cakupan yang belum diperiksa di `doctor`.

## Host yang berjalan dengan disk yang gagal {#host-storage-health}

*Tersedia mulai Omnitron 0.4.15.*

Server dapat terus menjawab permintaan setelah kehilangan satu sisi dari mirror dua disk. Disk yang tersisa melayani pembacaan dan penulisan, tetapi kegagalan lain dapat membuat array offline. Grafik ruang kosong atau pemeriksaan kesehatan aplikasi yang berhasil tidak dapat memberi tahu Anda berapa banyak salinan data yang tersisa.

Setiap daemon Linux membaca inventaris penyimpanan kernelnya sendiri pada interval pemantauan. Aturan bawaan **Linux storage degraded** membuka peringatan kritis pada kesalahan pertama yang dikonfirmasi. Untuk mirror RAID1, ketiga pengamatan berikut dapat muncul dalam insiden yang sama.

| Pengamatan kernel | Interpretasi operator |
| --- | --- |
| `md0` melaporkan `degraded=1` dan satu dari dua anggota sinkron | Mirror telah kehilangan redundansi. |
| `nvme1` melaporkan `state=dead` | Linux tidak dapat lagi menggunakan pengontrol tersebut. |
| `nvme1n1` melaporkan `sectors=0` | Namespace saat ini tidak mengekspos kapasitas yang dapat digunakan. |

Buka **Alerts** untuk mengidentifikasi node yang melaporkan. Dengan akses baca-sistem, **Inspect storage** membawa Anda langsung ke tab **Storage** pada host tersebut. Gunakan `omnitron --json system --node <node-id>` untuk mendapatkan data yang sama melalui mesh terautentikasi. Kesalahan kernel mengidentifikasi perangkat yang terdampak. Teknisi perangkat keras dapat menggunakan pengamatan tersebut untuk membedakan drive yang gagal dari masalah pada slot, pengontrol, atau catu daya.

Sampel berulang memperbarui insiden yang sama. Node yang terputus, perangkat yang tidak dapat dibaca, atau mirror yang masih membangun ulang tidak dapat mengonfirmasi pemulihan. Setelah daemon mengamati pemulihan perangkat yang terdampak atau mirror terkaitnya, daemon mencatat transisi terselesaikan. Daemon asal mengirimkan transisi kritis melalui sink peringatan yang dikonfigurasi. Pengontrol menampilkan insiden saat node menyinkronkan diri. Perbarui pengontrol terlebih dahulu, diikuti oleh node yang dipantau. Daemon yang lebih lama dapat melaporkan ruang kosong tanpa melaporkan kesehatan perangkat keras.

## Proses, kesehatan, dan prasyarat mulai {#process-health-and-start-prerequisites}

`stack list`, `stack status`, dan Console menampilkan siklus hidup proses secara terpisah dari
kesehatan aplikasi. **Running** berarti proses yang diharapkan teramati sedang online;
status ini tidak membuktikan bahwa pemeriksaan domainnya lolos. **Healthy**, **Health warning**,
**Unhealthy**, dan **Health unknown** menjelaskan pemeriksaan tersebut. Aplikasi yang sengaja
dihentikan memiliki kesehatan **Not running**, bukan kegagalan probe yang dibuat-buat.

Detail stack mempertahankan informasi aplikasi, node fisik, serta pemeriksaan yang gagal atau
berstatus peringatan. Replika yang sehat tidak dapat menyembunyikan replika yang tidak teramati pada node lain.
Pengukuran yang hilang dan pembacaan pemilik/node yang gagal tetap berstatus unknown. Pembaca stack lokal
secara bersamaan berbagi satu pengamatan pemilik, dan proses yang diganti selama pembacaan tersebut
tidak dapat mewarisi kesehatan proses sebelumnya. CLI dan Console menggunakan pembacaan yang sama
melalui `stackHealthReading` dan `healthLabel` dari `@omnitron-dev/omnitron/stack-reading`.

```typescript
import { stackHealthReading, healthLabel } from '@omnitron-dev/omnitron/stack-reading';

type StackHealthInput = Parameters<typeof stackHealthReading>[0];

export function formatStackHealth(observation?: StackHealthInput) {
  const reading = stackHealthReading(observation);
  return `${healthLabel(reading.status)}: ${reading.detail}`;
}
```

**Start prerequisites** (`stack diagnose`) adalah pemeriksaan awal terpisah yang bersifat hanya-baca:
pemeriksaan ini menjelaskan apa yang diperlukan atau akan diubah jika dijalankan. Pemeriksaan ini tidak memulai aplikasi
dan tidak dapat memastikan kesehatan peluncuran di masa mendatang.

## Kepemilikan infrastruktur stack {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` dan diagnosis stack di Console memeriksa
otoritas penyediaan sebelum memeriksa layanan yang disimpulkan. Untuk kepemilikan infrastruktur
`controller` dan `external`, **Infrastructure ownership** menjelaskan siapa yang
memiliki penyediaan/migrasi dan **Application connections** tetap berstatus **unknown**
hingga keterjangkauan endpoint, kredensial, dan skema benar-benar diperiksa.
Node tidak membuat basis data atau kontainer pengganti untuk membuat pembacaan tersebut
berwarna hijau. Deklarasi infrastruktur yang bertentangan atau pengikatan sumber pengontrol yang hilang
memblokir diagnosis dengan alasan konfigurasi. Lihat
[kepemilikan infrastruktur](./infrastructure.md#infrastructure-ownership).

## Koneksi RPC dan replikasi {#rpc-connection-and-replication}

Jalankan `omnitron node check <id>` atau buka **Nodes → Diagnostics**. Keduanya menggunakan
pembacaan koneksi yang sama. Aplikasi yang berjalan, mesin yang dapat dijangkau melalui SSH, dan
sesi RPC terautentikasi yang berfungsi merupakan observasi yang terpisah.

Tampilan stack dan rilis melaporkan **Inventory observed** atau **Inventory unavailable**.
Status yang kedua berarti controller tidak dapat membaca kepemilikan aplikasi; hal ini tidak
membuktikan bahwa host atau transport sedang offline. Topologi mempertahankan node tersebut sebagai
**unknown**, dan `stack status` melaporkan inventarisnya sebagai **unobserved**. Gunakan
diagnostik node untuk membedakan kegagalan koneksi dari pemilik proses yang tidak tersedia;
replikasi dapat tetap aktif meskipun inventaris aplikasi tidak tersedia.

| Observasi | Arti dan langkah selanjutnya |
| --- | --- |
| Terhubung langsung / melalui SSH | Heartbeat RPC terbaru dan kredensial layanan terverifikasi; periksa replikasi secara terpisah |
| Sedang membuka / mengautentikasi | Pembentukan koneksi sedang berlangsung |
| Terputus / mencoba ulang | Baca error transport, error pembersihan, waktu percobaan ulang berikutnya, dan nomor percobaan |
| Heartbeat kedaluwarsa | Keterjangkauan saat ini tidak diketahui; ping lama yang berhasil bukanlah kondisi sehat saat ini |
| Sedang mengejar | Pengiriman aktif, tetapi entri tertunda tertua berusia minimal 60 detik |
| Pengiriman aktif, usia tidak tersedia | Node versi lama melaporkan acknowledgment tetapi tidak dapat membuktikan usia antrean; tingkatkan versinya untuk memverifikasi ketertinggalan |
| Replikasi tertinggal | Entri sedang menunggu dan tidak ada acknowledgment yang masuk selama 60 detik |
| Replikasi gagal | Periksa error pembacaan, ingesti, atau acknowledgment yang dilaporkan; entri dalam antrean tetap tertunda |
| Replikasi tidak diketahui | Tidak ada koneksi terautentikasi terbaru atau pembacaan replikasi baru yang tersedia |

Master biasanya melakukan pull setiap 15 detik. **In sync** berarti antrean kosong.
**Keeping up** memerlukan acknowledgment terbaru sekaligus entri tertunda tertua
di bawah 60 detik. Acknowledgment yang baru saja diterima tidak cukup membuktikan hal ini: backlog lama yang besar
mungkin masih dalam proses mengejar. Node versi lama tanpa bukti usia antrean menampilkan
**delivery active, queue age unavailable**, alih-alih status sinkronisasi hijau.
Detail diagnostik mencakup `oldestPendingAgeMs`, `lastSyncAgeMs` lokal node
(untuk menghindari selisih waktu jam), dan `deliveryRatePerSecond` dalam jendela bergulir 60 detik,
termasuk waktu diam. Hanya baris yang baru diakui (acknowledged) yang berkontribusi; acknowledgment
duplikat tidak memperbarui progres. Kegagalan pembacaan database disebarkan sebagai
tidak tersedia, tidak pernah sebagai antrean kosong. Field lama `connected` pada slave
merepresentasikan kanal push opsionalnya dan bukan bukti mengenai replikasi yang digerakkan oleh
master. Permintaan status yang gagal ditampilkan sebagai **unavailable**, beserta alasannya.

Relay telemetri opsional memiliki observasi eksplisitnya sendiri, yang diinterpretasikan
secara identik oleh CLI dan Console melalui `relayReading(data)` dari
`@omnitron-dev/omnitron/relay-reading`. Controller yang menggunakan
agregator database lokal melaporkan **local database** tanpa memerlukan transport
jarak jauh. Relay yang berhenti, tujuan yang tidak ditemukan, kegagalan transport, atau entri
yang terbuang tetap terlihat. Worker melaporkan **not applicable** karena log dan
metriknya menggunakan outbox replikasi yang tahan lama (durable); periksa bukti acknowledgment-nya
di atas. Ini merupakan balasan node yang eksplisit, bukan kesimpulan dari tidak adanya error
layanan. Node versi lama tanpa kontrak ini, autentikasi yang gagal, dan pembacaan yang gagal
tetap berstatus **unavailable** beserta alasannya, tanpa penghitung nol-kehilangan (zero-loss) yang dibuat-buat.

```typescript
import { relayReading } from '@omnitron-dev/omnitron/relay-reading';

type NodeRelayStats = Parameters<typeof relayReading>[0];

export function summarizeRelay(stats: NodeRelayStats) {
  const view = relayReading(stats);
  return `[${view.state}] ${view.label} — ${view.detail}`;
}
```

Event pemutusan koneksi Netron dan kegagalan heartbeat memicu koneksi ulang dengan backoff
dari 5 detik hingga 2 menit. Pembersihan peer dan terowongan SSH berjalan secara independen dan
memiliki batas waktu gabungan lima detik, sehingga proses penutupan yang macet tidak dapat menonaktifkan percobaan ulang.
Koneksi pengganti akan melakukan autentikasi ulang. `authenticated` bernilai true hanya
setelah peer tersebut menerima kredensial layanan, dan direset saat koneksi terputus. Respons dari peer lama tidak dapat
menimpa statusnya atau mengakui pekerjaan baru. Operasi RPC tidak diputar ulang
secara implisit; hanya operasi idempoten yang secara eksplisit dapat dicoba ulang yang mengikuti mekanisme percobaan ulang.

`OmnitronNodes.getMeshStatus()` mencakup `lastHeartbeat`, `lastError`,
`reconnectAt`, `reconnectAttempt`, `cleanupError`, `syncStatus`, `syncStatusAt`,
`lastSyncStatusError`, `lastPullError`, dan `lastPullAt`. Timestamp ini menggambarkan
observasi, bukan jaminan di antara interval polling. Console menyegarkan dialog diagnostik
yang terbuka setiap lima detik dan menjeda permintaan saat dialog tersembunyi atau sedang sibuk.

## Layanan klasik dan pekerjaan yang selesai {#classic-services-and-completed-work}

Aplikasi yang dijalankan melalui `script` mendeklarasikan `readiness` pada entri ecosystem-nya.
Tanpanya, aplikasi tetap berstatus `degraded` dengan `readiness_not_configured`:
status `online` saja tidak membuktikan kesiapan. Aplikasi bootstrap native menggunakan
`hooks.onHealthCheck`; probe HTTP opsional dapat melengkapi penilaian tersebut.

```typescript
{
  name: 'service',
  script: './service.mjs',
  readiness: {
    intervalMs: 5_000,
    timeoutMs: 3_000,
    probes: [{
      name: 'service HTTP', type: 'http',
      url: 'http://127.0.0.1:4720/health',
      expect: { status: 'ok', revision: expectedRevision },
    }],
  },
}
```

Probe HTTP mensyaratkan status yang diharapkan (secara default 200), menolak pengalihan (redirect),
dan secara opsional mencocokkan field JSON tingkat atas secara persis. Ini memeriksa kontrak yang
dideklarasikan, bukan seluruh operasi bisnis. Gunakan `/` tanpa `expect` untuk frontend;
gunakan field domain untuk layanan. Respons dibatasi hingga 64 KiB; diagnostik
tidak pernah menyertakan body respons atau string kueri URL. Kredensial URL ditolak.

Untuk background worker klasik, deklarasikan satu probe `heartbeat`:

```typescript
readiness: {
  probes: [{ name: 'delivery', type: 'heartbeat',
    file: '.local/health/delivery.json', maxAgeMs: 60_000 }],
}
```

Laporkan **setelah pekerjaan nyata selesai**, bukan berdasarkan timer yang terlepas dari pekerjaan tersebut:

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

Kegagalan harus menerbitkan status `unhealthy` beserta nama pemeriksaan yang gagal dan petunjuk pemulihan.
Laporan awal `degraded` dapat menjelaskan bahwa siklus pertama masih tertunda.
Tunggu (`await`) setiap penulisan; helper akan mengganti file mode-0600 secara atomik. Operasi ini tidak melakukan apa pun (no-op)
di luar supervisor ketika tidak ada path laporan yang dikonfigurasi. Tidak ada heartbeat sehat
otomatis. Atur batas kesegaran agar mencakup pekerjaan aktual ditambah interval diam
normalnya; laporan yang hilang, kedaluwarsa, rusak formatnya, atau memiliki waktu di masa depan akan menggagalkan kesiapan.

Omnitron meneruskan `OMNITRON_HEALTH_FILE` (diselesaikan terhadap `cwd` aplikasi)
dan `OMNITRON_RUN_ID` baru ke setiap peluncuran klasik. Wrapper harus mewarisi variabel-variabel
ini. Laporan dari peluncuran sebelumnya ditolak. Bahasa pemrograman lain dapat
menerbitkan kontrak JSON UTF-8 yang sama secara atomik:

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` adalah waktu Unix dalam milidetik saat selesai; gunakan waktu aktual,
bukan contoh ini. Laporan menerima 1–32 pemeriksaan bernama dan maksimal 64 KiB. Symlink
dan file khusus ditolak. Kegagalan keseluruhan tidak dapat disembunyikan oleh pemeriksaan yang
lolos. Worker bootstrap menggunakan hook kesehatan Titan alih-alih file heartbeat.

Pengukuran dipicu sesuai permintaan oleh pembaca kesehatan. Pembacaan bersamaan berbagi satu
probe; hasilnya di-cache selama `intervalMs` (default 5 detik). Perubahan
konfigurasi atau peluncuran membatalkan validitas cache tersebut. Transisi status menghasilkan
event log daemon `application.readiness.changed`. CLI `health`, probe
`health-check` yang dideklarasikan, dan Console menggunakan pengukuran yang sama. Setelah menambahkan
deklarasi heartbeat, mulai ulang worker terkait untuk menerima variabel kanalnya.

### Rilis imutabel {#immutable-releases}

Operator dapat menambahkan kesiapan HTTP tanpa mengedit rilis yang sudah terpasang. Di
`~/.omnitron/config.json` milik node, `applicationReadiness` memetakan nama aplikasi
terkualifikasi yang persis sama ke kontrak probe yang sama. Sebagai contoh:

```json
{
  "applicationReadiness": {
    "project/production/service": {
      "probes": [{ "name": "service HTTP", "type": "http", "url": "http://127.0.0.1:4720/health", "expect": { "status": "ok" } }]
    }
  }
}
```

Gabungkan field ini ke dalam konfigurasi daemon yang sudah ada; jangan menimpa pengaturan
lain. Restart daemon yang terkontrol akan mengaktifkannya. Wildcard dan injeksi heartbeat
ditolak. Ini merupakan cadangan ketika aplikasi tidak memiliki deklarasi
kesiapan; deklarasi milik aplikasi tetap diutamakan. Kesehatan domain native
selalu dipertahankan. Rilis aplikasi baru sebaiknya mendeklarasikan kontraknya sendiri,
sehingga cadangan operator ini dapat dihapus selama rollout normal.

## Status kontainer dan intensi stack {#container-state-and-stack-intent}

Indikator Docker membaca Docker dan registri stack lokal. Kontainer dari
stack lokal yang diaktifkan atau sedang berjalan bersifat wajib: kontainer yang hilang atau berhenti akan menggagalkan
kesehatan. Healthcheck yang unhealthy/starting tetap terlihat. Kontainer yang berhenti secara bersih
dari stack lokal yang diketahui dinonaktifkan dilaporkan sebagai tidak aktif secara sengaja;
healthcheck lama yang gagal tidak diperlakukan sebagai kegagalan saat ini. Mekanisme ini tidak pernah
memulai, menghapus, atau membuat ulang kontainer. Kontainer yang berhenti dan tidak ada lagi dalam
**inventaris reconciler saat ini** milik stack aktifnya dilaporkan sebagai dihentikan (retired). Kecocokan
nama stack saja tidak dapat membuktikan status retired. Kontainer retired yang masih berjalan
tetap menjadi peringatan, dan kontainer wajib yang hilang tetap dianggap gagal.

Kepemilikan yang tidak diketahui adalah sebuah peringatan, bukan bukti bahwa kontainer tidak diperlukan.
Konfigurasi yang belum dimuat, stack yang tidak terdaftar, dan pembacaan desired-state yang gagal tetap
eksplisit. Periksa konfigurasi proyek, startup stack, dan log kontainer sebelum
mengubah intensi. Ketidaktersediaan Docker membuat indikator gagal meskipun status
reconciler yang di-cache mengklaim kesiapan. Semua alasan kegagalan yang terjadi bersamaan tetap dipertahankan.

## Kesiapan domain {#domain-readiness}

Status proses dan kesiapan menjawab pertanyaan yang berbeda. `online` berarti
proses yang diawasi sedang berjalan. Worker dengan event loop yang berfungsi tetap bisa
gagal melakukan commit data atau menyelesaikan operasi bisnisnya.

Implementasikan `hooks.onHealthCheck(app)` di dalam bootstrap dan kembalikan kontrak publik
`AppHealthAnswer`:

```typescript
import type { AppHealthAnswer } from '@omnitron-dev/omnitron';

const report: AppHealthAnswer = {
  status: 'unhealthy',
  checks: [{
    name: 'ingestion',
    status: 'fail',
    message: 'source_stale: no committed observations in the required window. Check collector errors and queue write capacity.',
  }],
};
```

Sebutkan dependensi atau stream yang gagal. Sertakan kode error yang stabil, kondisi
yang teramati, dampaknya terhadap layanan, dan pemeriksaan berguna berikutnya. Kembalikan informasi ini di
`checks[].message`; objek `details` privat tidak diteruskan sebagai pemeriksaan diagnostik.
Daemon menambahkan awalan nama aplikasi/proses dan membawa pesan yang sama
ke `omnitron health <app>` serta tampilan kesehatan aplikasi di Console.

- Uji pekerjaan yang berhasil dan kesegarannya, bukan konektivitas semata. Redis dapat menjawab
  `PING` sambil menolak penulisan karena OOM; collector dapat menerima event tanpa
  melakukan commit satu pun.
- Perhitungkan setiap stream yang diperlukan. Hasil yang hilang, siklus yang kedaluwarsa, dan jawaban
  yang tidak terbaca tidak boleh menjadi sehat melalui daftar kosong atau status default.
- Pertahankan penilaian kegagalan worker saat mengadaptasi bentuk kesehatan versi lama. Jangan
  menaikkannya menjadi sehat hanya karena adapter tidak dapat mengidentifikasi penyebabnya.
- Catat transisi kegagalan dan pemulihan menggunakan logger terstruktur Titan. Sertakan
  identitas dan bukti sumber daya, tahan logging untuk polling sehat yang tidak berubah, serta hindari
  rahasia dan payload permintaan mentah.
- Pulihkan status sehat hanya setelah pekerjaan yang diperlukan berhasil. Menghubungkan ulang sumber data
  dapat meninggalkan jendela data yang tidak lengkap selama beberapa menit; pertahankan penjelasan tersebut
  hingga jendela data dapat digunakan. Jangan menghapus bukti kegagalan atau mengarang data yang hilang.

Untuk menggabungkan pemeriksaan domain yang sudah selesai menjadi satu `AppHealthAnswer` tanpa
mengulang probe (sambil tetap mempertahankan kegagalan non-kritis yang ditoleransi), gunakan
`aggregateAppHealth(checks, { running, nonCritical })` yang diekspor dari
`@omnitron-dev/omnitron/health`.

Untuk memverifikasi tabel, kolom, dan foreign key PostgreSQL yang diperlukan saat startup
tanpa menyertakan runtime daemon Omnitron, impor pemeriksa skema mandiri
dari `@omnitron-dev/omnitron/readiness` (diekspor ulang dari
`@omnitron-dev/titan-database/readiness`):

```typescript
import {
  requirePostgresSchema,
  requiredColumn,
  nullableColumn,
  SchemaReadinessError,
  type PostgresSchemaRequirement,
} from '@omnitron-dev/omnitron/readiness';

type Pool = Parameters<typeof requirePostgresSchema>[0];

const schema: PostgresSchemaRequirement = {
  name: 'orders-service',
  tables: {
    orders: {
      columns: {
        id: requiredColumn('uuid'),
        settled_at: nullableColumn('timestamptz'),
      },
    },
  },
};

export async function assertSchema(pool: Pool) {
  try {
    await requirePostgresSchema(pool, schema);
  } catch (err) {
    if (err instanceof SchemaReadinessError) throw err;
    throw err;
  }
}
```

Untuk eksperimen yang terdaftar, tempatkan adapter diagnostik di luar artefak worker yang
imutabel. Verifikasi artefak yang disematkan (pinned) sebelum dan sesudah aktivasi, dan mulai ulang
hanya worker yang terdampak. Pemulihan operasional tidak boleh diam-diam membuat implementasi baru
di bawah identitas eksperimen yang sudah ada.

## Awasi pemeliharaan dengan kontrak kesehatan yang sama {#supervise-maintenance-with-the-same-health-contract}

Deklarasikan pemeliharaan infrastruktur sebagai aplikasi ekosistem saat memerlukan siklus hidup independen. Gunakan Titan Scheduler untuk interval, pencegahan tumpang tindih, dan penonaktifan. Kembalikan pemeriksaan bernama melalui `onHealthCheck`, sehingga CLI dan Console melaporkan kebijakan yang sama, upaya terakhir yang selesai, kapasitas dependensi, dan tindakan pemulihan. Detak penjadwal saja bukanlah bukti bahwa operasinya berhasil.

Untuk pipeline aliran tahan lama, kebijakan pembersihan yang aman memerlukan batas usia dan pengakuan oleh setiap grup konsumen. Periksa posisi grup dan entri tertunda secara atomik bersama penghapusan; batas yang dihitung oleh pengamatan sebelumnya bisa jadi sudah usang. Tolak pembersihan saat konsumen jurnal yang diperlukan tidak ada. Batasi pekerjaan per siklus dan coba lagi dengan menghitung ulang batas setelah balasan yang hilang. Tetapkan komponen pemeliharaan yang dapat digunakan kembali ke mode pengamatan secara bawaan; jadikan penghapusan aktif sebagai kebijakan penerapan eksplisit.

Pemulihan kapasitas harus tetap dimungkinkan saat penulisan normal ditolak. Misalnya, pemangkasan aliran sebaris yang dilampirkan ke `XADD` tidak dapat membebaskan memori saat Redis menolak seluruh penulisan dengan OOM. Uji pembersihan independen di bawah kegagalan aktual tersebut, serta entri tertunda, backlog yang belum dibaca, banyak konsumen, dan pembuatan konsumen antara pengamatan dan eksekusi. Indikator kapasitas harus membaca anggaran penulisan dan mempertahankan kegagalan hingga pekerjaan yang berguna dilanjutkan.

Catat transisi status dan ringkasan pekerjaan terbatas, bukan setiap polling yang berhasil. Tampilkan mode hanya-pengamatan dan pembersihan yang diblokir sebagai kesiapan yang terdegradasi, beserta alasan data dipertahankan. Pisahkan pemeliharaan dari artefak aplikasi yang tidak dapat diubah saat perubahan kebijakan operasional tidak boleh mengubah implementasi eksperimen yang terdaftar. Dokumentasikan juga batas retensi produsen itu sendiri; penjaga pemeliharaan tidak dapat menjanjikan jaminan yang lebih kuat daripada keseluruhan pipeline.

## Satu kontrak independen transportasi {#one-transport-independent-contract}

Impor dari `@omnitron-dev/omnitron/diagnostics`, atau dari `@omnitron-dev/titan/diagnostics` pada aplikasi Titan mandiri.

- `DiagnosticFinding`: `id` yang stabil, tingkat keparahan, judul, bukti, dan perbaikan opsional.
- `DiagnosticEvent`: temuan ditambah `eventId`, stempel waktu, sumber, status raised/resolved, dan pengenal korelasi/sumber daya opsional.
- `DiagnosticSink.deliver(event)`: mengembalikan tanda terima antrean/duplikat atau menolak.
- `describeError`: pemformatan penyebab bersarang yang terbatas dan aman terhadap siklus, termasuk `AggregateError` dan kode driver basis data. `describeError(error, 0, sensitiveValues)` juga menyunting nilai kredensial yang diberikan sebelum memotong pesan atau penyebab bersarang; gunakan ini saat kesalahan subproses dapat menyertakan kredensial sebagai argumen posisional.
- `sanitizeDiagnostic`: memvalidasi kontrak, memasukkan bidang ke daftar yang diizinkan, menyunting bentuk kredensial umum, dan membatasi teks/bukti sebelum pengiriman.

Hanya kirim fakta operasional. Penyuntingan kredensial adalah pertahanan, bukan izin untuk menyertakan isi permintaan, data pribadi, literal SQL, atau metadata sembarang. Stack mentah, header, dan objek payload tidak diteruskan oleh adaptor.

## Adaptor notifikasi Titan opsional {#optional-titan-notification-adapter}

Integrasi khusus messenger sengaja dipisahkan. Jembatan universal menggunakan transportasi `titan-notifications` yang terkonfigurasi, antreannya, kebijakan percobaan ulangnya, dan DLQ-nya. Ini tidak membuat mesin pengiriman yang bersaing dan tidak mengirim apa pun hingga dihubungkan dan dipanggil secara eksplisit.

```typescript
import { NotificationsModule } from '@omnitron-dev/titan-notifications';
import {
  DiagnosticNotificationsModule, DIAGNOSTIC_NOTIFICATION_SINK,
} from '@omnitron-dev/titan-notifications/diagnostics';

const diagnosticsModule = DiagnosticNotificationsModule.forRoot({
  notifications: NotificationsModule.forRoot({ redis: process.env.REDIS_URL! }),
  channel: 'diagnostics.operational',
});
// Import diagnosticsModule in your Titan module and inject
// DIAGNOSTIC_NOTIFICATION_SINK where diagnostics are published.
```

Daftarkan konsumen sebelum menerbitkan. Pesan menggunakan tipe `operational.diagnostic` dan metadata `schemaVersion: 1`. Saluran bawaannya adalah `diagnostics.operational`; peristiwa kritis/kesalahan meminta prioritas mendesak/tinggi. Deduplikasi menggunakan identitas peristiwa dan transisi dengan jendela transportasi 24 jam. Gunakan kembali identitas yang sama di seluruh percobaan ulang. Pengiriman di luar jendela tersebut dapat terduplikasi, dan penerima harus tetap idempoten. Tanda terima antrean hanya mengakui broker. Pengakuan konsumen, percobaan ulang, dan penanganan DLQ menentukan pengiriman berikutnya; tidak ada jaminan exactly-once ujung-ke-ujung yang diklaim.

`DiagnosticDeliveryError` berarti tidak ada konsumen atau publikasi yang belum dikonfirmasi. Aliran yang gagal menolak seluruh fan-out, meskipun aliran lain menerimanya. Coba lagi dengan identitas peristiwa yang sama: aliran yang terkonfirmasi melakukan deduplikasi pada percobaan ulang tersebut, sedangkan aliran yang gagal dapat menerimanya. Kegagalan Redis dan pengakuan yang tidak valid tidak pernah dihitung sebagai duplikat. Penyebab transportasi dipertahankan dengan penyuntingan kredensial, termasuk pengamat kesalahan yang gagal bersamaan dengan publikasi. Hal ini memungkinkan produsen tahan lama yang ada menyimpan catatan tertundanya hingga semua aliran yang cocok mengakui peristiwa tersebut.

Kunci deduplikasi eksplisit mempertahankan tanda baca melalui pengodean persen. Saat melakukan peningkatan, kunci yang sebelumnya diubah oleh substitusi garis bawah memulai jendela deduplikasi broker baru. Idempotensi konsumen harus mencakup percobaan ulang yang melintasi batas penerapan tersebut.

## Hubungkan outbox peringatan Omnitron yang ada {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` mengonversi payload `monitoring.alertSink` menjadi kontrak bersama. Panggil dari metode terekspos yang dikonfigurasi sebagai sink peringatan Anda. Metode ini mempertahankan identitas yang stabil di seluruh percobaan ulang dan menghasilkan identitas peristiwa firing/resolved yang terpisah.

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

Outbox peringatan saat ini mengirimkan transisi peringatan kritis ke sink yang terkonfigurasi. Adaptor ini tidak secara otomatis meneruskan semua baris log atau temuan runtime. Stempel waktunya mencatat penerimaan di adaptor; identitas peringatan asli tetap tersedia untuk korelasi. Perutean messenger, kredensial, kebijakan penerima, dan eskalasi adalah tanggung jawab konsumen untuk ditambahkan secara terpisah.

## Daftar periksa injeksi kegagalan {#failure-injection-checklist}

Uji akses yang ditolak, basis data yang tidak dapat dijangkau, kegagalan rollback, konsumen peringatan yang hilang, penangan peristiwa yang ditolak, dan pemulihan setelah setiap kegagalan sementara. Periksa penyebab asli, status kesehatan, dan kode keluar, lalu verifikasi bahwa percobaan ulang tidak mengulangi efek yang telah dikomit. [Jaminan migrasi](migrations.md) menjelaskan batas transaksi dan checksum yang digunakan oleh semua lapisan kerangka kerja.


## Kehabisan penyimpanan dan kepemilikan eksekusi {#storage-exhaustion-and-execution-ownership}

Penulisan status latar belakang yang gagal segera diamati dan dipertahankan oleh pemilik residen. Kegagalan tersebut tidak menjadi penolakan promise yang tidak tertangani. Snapshot pemilik melaporkan penulisan yang tertunda, jumlah penulisan yang gagal, dan kesalahan persistensi saat ini; `execution.state-persistence` membuat temuan yang sama tersedia dalam kesehatan CLI dan Console. Snapshot **penuh** atau pembersihan yang berhasil di kemudian hari dapat memulihkan durabilitas status saat ini. Hingga saat itu, pengosongan status pemilik akan menolak dan penonaktifan bersih tidak dapat disertifikasi.

Indikator kesehatan `log-sinks` melaporkan kegagalan tujuan backend dan celah byte. `execution.log-sinks` melaporkan bukti yang setara dari pemilik residen. Jurnal yang sehat terus menerima catatan saat tujuan lain penuh. Penulisan selanjutnya yang berhasil tidak menghapus byte sebelumnya yang belum dikonfirmasi atau terbuang, dan teks kesalahan transportasi kustom dikecualikan dari respons kesehatan. Periksa kapasitas sink dan jurnal yang dipertahankan sebelum membuat klaim kelengkapan historis.

Kode keluar backend nol saja tidak membuktikan penonaktifan platform yang disengaja. Saat pemilik sudah tidak ada, supervisor memerlukan tanda terima `clean:true` yang cocok dengan PID pemilik yang diamati dan boot host saat ini sebelum keluar sebagai berhenti. Tanda terima yang kotor, hilang, atau usang membuat guardian tetap terblokir dengan alasan rekonsiliasi; guardian tidak pernah meluncurkan pemilik lain di atas proses aplikasi yang masih bertahan. Jika file status supervisor sendiri tidak dapat ditulis, status pribadinya mempertahankan kegagalan persistensi tersebut di memori.

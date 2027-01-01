---
id: "id/omnitron/diagnostics"
slug: "/id/docs/omnitron/diagnostics"
title: "Diagnostik operasional"
description: "Tafsirkan temuan diagnostik, telusuri buktinya, dan verifikasi pemulihan di CLI atau Console."
locale: "id"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "2a04a832d9f9ddf6"
---

# Diagnostik operasional {#operational-diagnostics}

Sebuah diagnostik harus menjelaskan apa yang gagal, apa yang teramati, dan apa yang dapat memulihkan layanan. Omnitron menggunakan kontrak temuan yang sama pada perintah, kesehatan runtime, dan adaptor notifikasi. Penangkapan tidak berarti pemulihan, dan penerimaan broker tidak berarti seseorang telah menerima pesan.

`doctor` memeriksa skema basis data internal secara lengkap, termasuk tabel `metrics_samples` milik Titan. Pemeriksaan tipe pengujian normal memverifikasi bahwa daftar tabel yang diperlukan mencakup tabel modul yang diwarisi serta tabel milik Omnitron sendiri. Tabel metrik yang hilang merupakan temuan basis data, bukan grafik kosong yang sehat.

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

`doctor --volumes-only` memeriksa volume host yang terpasang sesuai permintaan (mengelompokkan berdasarkan sidik jari soket, perangkat, dan ID sistem berkas, serta menandai `capacityVaries`, `infra.minio-capacity`, `infra.storage-reserve`, `infra.volume-capacity`, dan `infra.health-probe`), sementara `--compare-volumes <file>` membandingkan perbedaan snapshot volume yang tersimpan (`infra.volume-comparison`).

Diagnostik simpul pada Console menampilkan indikator kesehatan yang sama dengan CLI. Indikator `runtime-diagnostics` mempertahankan kegagalan runtime yang belum terselesaikan. Perluas **Bukti dan pemulihan** untuk melihat penyebab, jumlah kemunculan, dan langkah berikutnya; tautan log mempertahankan simpul yang dipilih. Beralih simpul langsung menghapus pembacaan simpul sebelumnya. Dialog menampilkan status pemuatan hingga simpul yang dipilih menjawab, dan permintaan yang lebih lama tidak dapat menimpa pemeriksaan yang lebih baru.

| Batas kegagalan | Bukti dan respons |
| --- | --- |
| Proses aplikasi | Titan mengklasifikasikan kesalahan operasional dan mengontrol penghentian; Omnitron mengawasi status proses dan menangkap log |
| Proses daemon | Penolakan yang tidak tertangani, pengecualian yang tidak tertangkap, dan kegagalan startup menghasilkan diagnostik terstruktur yang telah disamarkan |
| Pekerjaan terjadwal | Pembersihan sesi, metrik, evaluasi peringatan, detak jantung armada, rotasi log, dan replikasi mempertahankan status kegagalan hingga eksekusi berhasil |
| Dependensi startup | Migrasi yang gagal, pendaftaran penjadwal yang hilang, telemetri, pelacakan, dan pemilihan pemimpin tetap terlihat pada kesehatan |
| Basis data | Penolakan kueri, penyebab bersarang, kode driver, kegagalan transaksi/rollback, dan integritas migrasi tetap dapat dibedakan |
| Pengamat peristiwa | Kegagalan asinkron reguler dan wildcard mencapai pemanggil; kegagalan pengamat siklus hidup notifikasi menurunkan kesehatan tanpa mengirim ulang pesan yang sudah terkirim |
| Pengiriman peringatan | Outbox peringatan yang ada mempertahankan transisi yang tertunda dan mencatat kegagalan pengiriman, termasuk konsumen yang tidak ada |
| Transportasi notifikasi | Adaptor diagnostik membedakan publikasi yang antre, duplikat, konsumen tidak tersedia, dan gagal |

Kesehatan runtime adalah proyeksi terbatas dari proses daemon ini, bukan penyimpanan peristiwa persisten kedua. Proyeksi ini menyimpan paling banyak 100 kode diagnostik aktif dan menghitung pengulangannya. Log daemon merupakan catatan persisten. Catatan yang tergusur dilaporkan sebagai hilangnya cakupan proyeksi; memulai ulang akan menghapus status lokal proses, bukan lognya. Kegagalan yang tidak tertangani tidak secara otomatis dinyatakan pulih. Pekerjaan periodik hanya menghapus temuannya sendiri setelah eksekusi berikutnya berhasil.

Batas stderr darurat menggunakan penulisan sinkron native. Disk yang penuh, pipe yang tertutup, atau deskriptor yang tidak dapat ditulis tidak dapat memancarkan kesalahan aliran yang tidak tertangani dan menghentikan pemiliknya saat sedang melaporkan kegagalan lain. Penulisan yang gagal mempertahankan jumlah, kesalahan terakhir, dan stempel waktunya dalam kesehatan `runtime-diagnostics`, bahkan setelah temuan awalnya terselesaikan. Catatan ini tetap berada dalam memori terbatas; penyimpanan yang tidak tersedia berarti catatan tersebut tidak disimpan secara tahan lama. Upaya keluaran berikutnya yang berhasil akan menghapus kesalahan keluaran saat ini, sementara jumlah kegagalannya tetap dipertahankan. Kesehatan sink logger Titan dan jurnal log tahan lama melaporkan kegagalan asinkron dan pengakuan komitnya masing-masing; menerima panggilan log tidak membuktikan persistensi.

Monitor proses mengamati pengecualian tanpa menggantikan kebijakan penghentian Titan. Pengecualian fatal tidak menjadi aman hanya dengan mencatatnya. Status sehat juga tidak membuktikan kebenaran aplikasi: daftarkan pemeriksaan kesehatan domain dan pantau cakupannya. Daemon lama tanpa indikator runtime muncul sebagai cakupan yang belum diperiksa di `doctor`.

## Host yang berjalan dengan disk yang gagal {#host-storage-health}

*Tersedia mulai Omnitron 0.4.15.*

Sebuah server dapat terus menjawab permintaan setelah kehilangan satu sisi dari cermin dua disk. Disk yang tersisa tetap melayani pembacaan dan penulisan, tetapi kegagalan lain dapat membuat array menjadi luring. Grafik ruang kosong atau pemeriksaan kesehatan aplikasi yang berhasil tidak dapat memberi tahu Anda berapa banyak salinan data yang tersisa.

Setiap daemon Linux membaca inventaris penyimpanan kernelnya sendiri pada interval pemantauan. Aturan bawaan **Penyimpanan Linux terdegradasi** membuka peringatan kritis pada kesalahan pertama yang terkonfirmasi. Untuk cermin RAID1, ketiga pengamatan berikut dapat muncul dalam insiden yang sama.

| Pengamatan kernel | Interpretasi operator |
| --- | --- |
| `md0` melaporkan `degraded=1` dan satu dari dua anggota dalam sinkronisasi | Cermin telah kehilangan redundansi. |
| `nvme1` melaporkan `state=dead` | Linux tidak lagi dapat menggunakan pengontrol tersebut. |
| `nvme1n1` melaporkan `sectors=0` | Namespace saat ini tidak mengekspos kapasitas yang dapat digunakan. |

Buka **Peringatan** untuk mengidentifikasi simpul pelapor. Dengan akses baca sistem, **Periksa penyimpanan** membawa Anda langsung ke tab **Penyimpanan** host tersebut. Gunakan `omnitron --json system --node <node-id>` untuk mendapatkan data yang sama melalui mesh terautentikasi. Kesalahan kernel mengidentifikasi perangkat yang terdampak. Teknisi perangkat keras dapat menggunakan pengamatan tersebut untuk membedakan drive yang rusak dari masalah pada slot, pengontrol, atau catu daya.

Sampel yang berulang memperbarui insiden yang sama. Simpul yang terputus, perangkat yang tidak dapat dibaca, atau cermin yang masih dibangun ulang tidak dapat mengonfirmasi pemulihan. Setelah daemon mengamati pemulihan perangkat yang terdampak atau cermin terkaitnya, daemon mencatat transisi terselesaikan. Daemon asal mengirimkan transisi kritis melalui sink peringatan yang dikonfigurasi. Pengontrol menampilkan insiden tersebut saat simpul melakukan sinkronisasi. Perbarui pengontrol terlebih dahulu, diikuti oleh simpul yang dipantau. Daemon lama dapat melaporkan ruang kosong tanpa melaporkan kesehatan perangkat keras.

## Proses, kesehatan, dan prasyarat mulai {#process-health-and-start-prerequisites}

`stack list`, `stack status`, dan Console menampilkan siklus hidup proses secara terpisah dari kesehatan aplikasi. **Berjalan** berarti proses yang diharapkan teramati daring; ini tidak membuktikan pemeriksaan domainnya lolos. **Sehat**, **Peringatan kesehatan**, **Tidak sehat**, dan **Kesehatan tidak diketahui** menjelaskan pemeriksaan tersebut. Aplikasi yang dihentikan secara sengaja memiliki status kesehatan **Tidak berjalan**, bukan kegagalan pemeriksaan yang dibuat-buat.

Detail stack mempertahankan informasi aplikasi, simpul fisik, serta pemeriksaan yang gagal atau berstatus peringatan. Replika yang sehat tidak dapat menyembunyikan replika yang tidak teramati pada simpul lain. Pengukuran yang hilang dan pembacaan pemilik/simpul yang gagal tetap tidak diketahui. Pembaca stack lokal yang berjalan bersamaan berbagi satu pengamatan pemilik, dan proses yang digantikan selama pembacaan tersebut tidak dapat mewarisi status kesehatan proses sebelumnya. CLI dan Console menggunakan pembacaan yang sama melalui `stackHealthReading` dan `healthLabel` dari `@omnitron-dev/omnitron/stack-reading`.

```typescript
import { stackHealthReading, healthLabel } from '@omnitron-dev/omnitron/stack-reading';

type StackHealthInput = Parameters<typeof stackHealthReading>[0];

export function formatStackHealth(observation?: StackHealthInput) {
  const reading = stackHealthReading(observation);
  return `${healthLabel(reading.status)}: ${reading.detail}`;
}
```

**Prasyarat mulai** (`stack diagnose`) adalah pemeriksaan awal baca-saja yang terpisah: perintah ini menjelaskan apa yang diperlukan atau akan diubah oleh proses mulai. Perintah ini tidak memulai aplikasi dan tidak dapat menentukan kesehatan peluncuran di masa mendatang.

## Kepemilikan infrastruktur stack {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` dan diagnosis stack pada Console memeriksa otoritas penyediaan sebelum memeriksa layanan yang disimpulkan. Untuk kepemilikan infrastruktur `controller` dan `external`, **Kepemilikan infrastruktur** menjelaskan siapa yang memiliki penyediaan/migrasi dan **Koneksi aplikasi** tetap **tidak diketahui** hingga keterjangkauan titik akhir, kredensial, dan skema benar-benar diperiksa. Simpul tidak membuat basis data atau kontainer pengganti untuk membuat pembacaan tersebut menjadi hijau. Deklarasi infrastruktur yang saling bertentangan atau pengikatan sumber pengontrol yang hilang akan memblokir diagnosis dengan alasan konfigurasi. Lihat [kepemilikan infrastruktur](./infrastructure.md#infrastructure-ownership).

## Koneksi RPC dan replikasi {#rpc-connection-and-replication}

Jalankan `omnitron node check <id>` atau buka **Nodes → Diagnostics**. Keduanya menggunakan pembacaan koneksi yang sama. Aplikasi yang berjalan, mesin yang dapat dijangkau melalui SSH, dan sesi RPC terautentikasi yang berfungsi merupakan pengamatan yang terpisah.

Tampilan stack dan rilis melaporkan **Inventaris teramati** atau **Inventaris tidak tersedia**. Status yang kedua berarti pengontrol tidak dapat membaca kepemilikan aplikasi; hal itu tidak membuktikan bahwa host atau transport sedang luring. Topologi mempertahankan node tersebut sebagai **unknown**, dan `stack status` melaporkan inventarisnya sebagai **unobserved**. Gunakan diagnostik node untuk membedakan kegagalan koneksi dari pemilik proses yang tidak tersedia; replikasi tetap dapat aktif meskipun inventaris aplikasi tidak tersedia.

| Pengamatan | Arti dan langkah selanjutnya |
| --- | --- |
| Terhubung langsung / melalui SSH | Heartbeat RPC terbaru dan kredensial layanan terverifikasi; periksa replikasi secara terpisah |
| Membuka / mengautentikasi | Pembentukan koneksi sedang berlangsung |
| Terputus / mencoba ulang | Baca kesalahan transport, kesalahan pembersihan, waktu percobaan ulang berikutnya, dan nomor percobaan |
| Heartbeat usang | Keterjangkauan saat ini tidak diketahui; ping lama yang berhasil bukanlah kondisi kesehatan saat ini |
| Mengejar ketertinggalan | Pengiriman aktif, tetapi entri tertunda paling lama setidaknya sudah berusia 60 detik |
| Pengiriman aktif, usia tidak tersedia | Node yang lebih lama melaporkan pengakuan (acknowledgement), tetapi tidak dapat membuktikan usia antrean; perbarui node tersebut untuk memverifikasi ketertinggalan |
| Replikasi tertinggal | Entri sedang menunggu dan tidak ada pengakuan yang tiba selama 60 detik |
| Replikasi gagal | Periksa kesalahan pembacaan, ingesti, atau pengakuan yang dilaporkan; entri yang diantrekan tetap tertunda |
| Replikasi tidak diketahui | Tidak ada koneksi terautentikasi terbaru atau pembacaan replikasi terkini yang tersedia |

Master biasanya melakukan pull setiap 15 detik. **Sinkron** berarti antrean kosong. **Mengimbangi** memerlukan pengakuan (acknowledgement) terbaru sekaligus entri tertunda paling lama yang berusia di bawah 60 detik. Pengakuan baru saja tidak dapat membuktikan hal ini: backlog lama yang besar mungkin masih dalam proses mengejar ketertinggalan. Node yang lebih lama tanpa bukti usia antrean akan menampilkan **pengiriman aktif, usia antrean tidak tersedia**, alih-alih status sinkronisasi hijau. Detail diagnostik mencakup `oldestPendingAgeMs`, `lastSyncAgeMs` lokal-node (untuk menghindari pergeseran jam/clock skew), dan `deliveryRatePerSecond` selama jendela bergulir 60 detik, termasuk waktu diam (idle). Hanya baris yang baru diakui yang berkontribusi; pengakuan duplikat tidak memperbarui progres. Kegagalan pembacaan basis data dipropagasikan sebagai tidak tersedia, tidak pernah sebagai antrean kosong. Field legacy `connected` milik slave merepresentasikan kanal push opsionalnya dan bukan bukti mengenai replikasi yang digerakkan oleh master. Permintaan status yang gagal ditampilkan sebagai **tidak tersedia**, beserta alasannya.

Relay telemetri opsional memiliki pengamatan eksplisitnya sendiri, yang ditafsirkan secara identik oleh CLI dan Console melalui `relayReading(data)` dari `@omnitron-dev/omnitron/relay-reading`. Pengontrol yang menggunakan agregator basis data lokal melaporkan **basis data lokal** tanpa memerlukan transport jarak jauh. Relay yang berhenti, tujuan yang hilang, kegagalan transport, atau entri yang dibuang tetap terlihat. Worker melaporkan **tidak berlaku** karena log dan metriknya menggunakan outbox replikasi yang tahan lama (durable); periksa bukti pengakuannya di atas. Ini adalah balasan node eksplisit, bukan inferensi dari kesalahan layanan yang tidak ada. Node yang lebih lama tanpa kontrak ini, autentikasi yang gagal, dan pembacaan yang gagal tetap **tidak tersedia** beserta alasannya, tanpa penghitung nol-kehilangan yang dibuat-buat.

```typescript
import { relayReading } from '@omnitron-dev/omnitron/relay-reading';

type NodeRelayStats = Parameters<typeof relayReading>[0];

export function summarizeRelay(stats: NodeRelayStats) {
  const view = relayReading(stats);
  return `[${view.state}] ${view.label} — ${view.detail}`;
}
```

Event pemutusan Netron dan kegagalan heartbeat memicu koneksi ulang dengan backoff dari 5 detik hingga 2 menit. Pembersihan peer dan terowongan SSH berjalan secara independen dan memiliki batas waktu gabungan lima detik, sehingga penutupan yang macet tidak dapat menonaktifkan percobaan ulang. Koneksi pengganti akan melakukan autentikasi lagi. `authenticated` bernilai true hanya setelah peer tersebut menerima kredensial layanan, dan direset saat terputus. Respons dari peer lama tidak dapat menimpa statusnya atau mengakui pekerjaan baru. Operasi RPC tidak diputar ulang secara implisit; hanya operasi idempoten yang secara eksplisit dapat dicoba ulang yang ikut serta dalam percobaan ulang.

`OmnitronNodes.getMeshStatus()` mencakup `lastHeartbeat`, `lastError`, `reconnectAt`, `reconnectAttempt`, `cleanupError`, `syncStatus`, `syncStatusAt`, `lastSyncStatusError`, `lastPullError`, dan `lastPullAt`. Stempel waktu ini mendeskripsikan pengamatan, bukan jaminan di antara polling. Console menyegarkan dialog diagnostik yang terbuka setiap lima detik dan menjeda permintaan saat dialog tersembunyi atau sibuk.

## Layanan klasik dan pekerjaan yang selesai {#classic-services-and-completed-work}

Aplikasi yang diluncurkan melalui `script` mendeklarasikan `readiness` di entri ekosistemnya. Tanpanya, aplikasi tetap berstatus `degraded` dengan `readiness_not_configured`: `online` saja tidak membuktikan kesiapan. Aplikasi bootstrap bawaan menggunakan `hooks.onHealthCheck`; probe HTTP opsional dapat melengkapi putusan tersebut.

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

Probe HTTP mensyaratkan status yang diharapkan (secara default 200), menolak pengalihan (redirect), dan secara opsional mencocokkan field JSON tingkat atas secara persis. Ini memeriksa kontrak yang dideklarasikan, bukan seluruh operasi bisnis. Gunakan `/` tanpa `expect` untuk frontend; gunakan field domain untuk layanan. Respons dibatasi hingga 64 KiB; diagnostik tidak pernah menyertakan isi respons atau string kueri URL. Kredensial URL ditolak.

Untuk worker latar belakang klasik, deklarasikan satu probe `heartbeat`:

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

Kegagalan harus menerbitkan `unhealthy` beserta pemeriksaan gagal yang diberi nama dan petunjuk pemulihan. Laporan awal `degraded` dapat menjelaskan bahwa siklus pertama masih tertunda. Tunggu (`await`) setiap penulisan; helper akan mengganti file mode-0600 secara atomik. Fungsi ini tidak melakukan apa-apa (no-op) di luar supervisor saat tidak ada jalur laporan yang dikonfigurasi. Tidak ada heartbeat sehat otomatis. Atur batas kesegaran agar mencakup pekerjaan aktual ditambah interval diam normalnya; laporan yang hilang, usang, rusak formatnya, atau bertanggal masa depan akan menggagalkan kesiapan.

Omnitron meneruskan `OMNITRON_HEALTH_FILE` (di-resolve relatif terhadap `cwd` aplikasi) dan `OMNITRON_RUN_ID` baru ke setiap peluncuran klasik. Wrapper harus mewarisi variabel-variabel ini. Laporan dari peluncuran sebelumnya akan ditolak. Bahasa lain dapat menerbitkan kontrak JSON UTF-8 yang sama secara atomik:

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` adalah waktu Unix dalam milidetik saat penyelesaian; gunakan waktu aktual, bukan contoh ini. Laporan menerima 1–32 pemeriksaan bernama dan maksimal 64 KiB. Symlink dan file khusus ditolak. Kegagalan keseluruhan tidak dapat disembunyikan oleh pemeriksaan yang lolos. Worker bootstrap menggunakan hook kesehatan Titan alih-alih file heartbeat.

Pengukuran dipicu sesuai permintaan oleh pembaca kesehatan. Pembacaan serentak berbagi satu probe; hasilnya di-cache selama `intervalMs` (default 5 detik). Konfigurasi atau peluncuran yang berubah akan menginvalidasi cache tersebut. Transisi status menghasilkan event log daemon `application.readiness.changed`. CLI `health`, probe `health-check` yang dideklarasikan, dan Console menggunakan pengukuran yang sama ini. Setelah menambahkan deklarasi heartbeat, mulai ulang worker-nya untuk menerima variabel kanal.

### Rilis imutabel {#immutable-releases}

Operator dapat menambahkan kesiapan HTTP tanpa mengedit rilis yang terpasang. Di `~/.omnitron/config.json` milik node, `applicationReadiness` memetakan nama aplikasi berkualifikasi penuh secara persis ke kontrak probe yang sama. Sebagai contoh:

```json
{
  "applicationReadiness": {
    "project/production/service": {
      "probes": [{ "name": "service HTTP", "type": "http", "url": "http://127.0.0.1:4720/health", "expect": { "status": "ok" } }]
    }
  }
}
```

Gabungkan field ini ke dalam konfigurasi daemon yang sudah ada; jangan menimpa pengaturan lain. Mulai ulang daemon yang terkendali akan mengaktifkannya. Wildcard dan injeksi heartbeat ditolak. Ini adalah cadangan (fallback) ketika aplikasi tidak memiliki deklarasi kesiapan; deklarasi milik aplikasi tetap diutamakan. Kesehatan domain bawaan selalu dipertahankan. Rilis aplikasi baru sebaiknya mendeklarasikan kontraknya sendiri, sehingga cadangan operator ini dapat dihapus selama peluncuran normal.

## Status kontainer dan niat stack {#container-state-and-stack-intent}

Indikator Docker membaca Docker dan registri stack lokal. Kontainer dari stack lokal yang diaktifkan atau sedang berjalan bersifat wajib: kontainer yang hilang atau berhenti akan menggagalkan pemeriksaan kesehatan. Pemeriksaan kesehatan yang tidak sehat (unhealthy) atau sedang memulai (starting) tetap terlihat. Kontainer yang dihentikan secara bersih dari stack lokal yang diketahui dinonaktifkan dilaporkan sebagai tidak aktif secara sengaja; pemeriksaan kesehatannya yang gagal sebelumnya tidak diperlakukan sebagai kegagalan saat ini. Mekanisme ini tidak pernah memulai, menghapus, atau membuat ulang kontainer. Kontainer yang berhenti dan tidak tercantum dalam **inventaris reconciler saat ini** milik stack aktifnya dilaporkan sebagai dipensiunkan (retired). Nama stack yang cocok saja tidak cukup membuktikan status pensiun. Kontainer yang dipensiunkan tetapi masih berjalan tetap menjadi peringatan, dan kontainer wajib yang hilang tetap dianggap gagal.

Kepemilikan yang tidak diketahui adalah sebuah peringatan, bukan bukti bahwa kontainer tidak diperlukan. Konfigurasi yang belum dimuat, stack yang belum terdaftar, dan pembacaan status yang diinginkan (desired-state) yang gagal tetap ditampilkan secara eksplisit. Periksa konfigurasi proyek, startup stack, dan log kontainer sebelum mengubah niat (intent). Ketidaktersediaan Docker menggagalkan indikator meskipun status reconciler yang di-cache mengklaim kesiapan. Semua alasan kegagalan yang terjadi bersamaan tetap dipertahankan.

## Kesiapan domain {#domain-readiness}

Status proses dan kesiapan menjawab pertanyaan yang berbeda. `online` berarti proses yang diawasi sedang berjalan. Worker dengan event loop yang berfungsi tetap bisa gagal melakukan commit data atau menyelesaikan operasi bisnisnya.

Implementasikan `hooks.onHealthCheck(app)` di dalam bootstrap dan kembalikan kontrak publik `AppHealthAnswer`:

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

Sebutkan nama dependensi atau aliran (stream) yang gagal. Sertakan kode kesalahan yang stabil, kondisi yang diamati, dampak pada layanan, dan pemeriksaan berikutnya yang berguna. Kembalikan informasi ini di `checks[].message`; objek `details` privat tidak diteruskan sebagai pemeriksaan diagnostik. Daemon memberi awalan nama aplikasi/proses dan membawa pesan yang sama ke `omnitron health <app>` serta tampilan kesehatan aplikasi di Console.

- Uji pekerjaan yang berhasil dan kesegarannya, bukan konektivitas saja. Redis dapat menjawab `PING` sambil menolak penulisan karena OOM; kolektor dapat menerima event tanpa melakukan commit satu pun di antaranya.
- Perhitungkan setiap aliran yang wajib ada. Hasil yang hilang, siklus yang usang, dan jawaban yang tidak dapat dibaca tidak boleh menjadi sehat melalui daftar kosong atau status default.
- Pertahankan putusan kegagalan worker saat mengadaptasi bentuk kesehatan yang lebih lama. Jangan menaikkannya menjadi sehat hanya karena adapter tidak dapat mengidentifikasi penyebabnya.
- Catat transisi kegagalan dan pemulihan dengan logger terstruktur Titan. Sertakan identitas sumber daya dan buktinya, tekan log polling sehat yang tidak berubah, serta hindari rahasia dan payload permintaan mentah.
- Pulihkan status kesehatan hanya setelah pekerjaan yang diperlukan berhasil. Menyambungkan ulang sumber data dapat meninggalkan jendela data tidak lengkap selama beberapa menit; pertahankan penjelasan tersebut sampai jendela data dapat digunakan. Jangan menghapus bukti kegagalan atau mengarang data yang hilang.

Untuk menggabungkan pemeriksaan domain yang sudah selesai menjadi satu `AppHealthAnswer` tanpa mengulang probe (sambil tetap mempertahankan kegagalan non-kritis yang ditoleransi), gunakan `aggregateAppHealth(checks, { running, nonCritical })` yang diekspor dari `@omnitron-dev/omnitron/health`.

Untuk memverifikasi tabel, kolom, dan foreign key PostgreSQL yang diperlukan saat startup tanpa menarik runtime daemon Omnitron, impor pemeriksa skema mandiri dari `@omnitron-dev/omnitron/readiness` (diekspor ulang dari `@omnitron-dev/titan-database/readiness`):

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

Untuk eksperimen yang terdaftar, tempatkan adapter diagnostik di luar artefak worker yang imutabel. Verifikasi artefak yang disematkan (pinned) sebelum dan sesudah aktivasi, dan mulai ulang hanya worker yang terdampak. Pemulihan operasional tidak boleh diam-diam membuat implementasi baru di bawah identitas eksperimen yang sudah ada.

## Awasi pemeliharaan dengan kontrak kesehatan yang sama {#supervise-maintenance-with-the-same-health-contract}

Deklarasikan pemeliharaan infrastruktur sebagai aplikasi ekosistem saat pemeliharaan tersebut memerlukan siklus hidup yang independen. Gunakan Titan Scheduler untuk interval, pencegahan tumpang tindih, dan penonaktifan. Kembalikan pemeriksaan bernama melalui `onHealthCheck`, sehingga CLI dan Console melaporkan kebijakan, upaya terakhir yang selesai, kapasitas dependensi, dan tindakan pemulihan yang sama. Satu tick penjadwal saja bukanlah bukti bahwa operasinya berhasil.

Untuk pipeline stream yang persisten (*durable*), kebijakan pembersihan yang aman memerlukan batas usia sekaligus konfirmasi (*acknowledgement*) dari setiap grup konsumen. Periksa posisi grup dan entri yang tertunda secara atomik bersama penghapusan; batas yang dihitung oleh observasi sebelumnya mungkin sudah kedaluwarsa. Tolak pembersihan saat konsumen jurnal yang diperlukan tidak ada. Batasi pekerjaan per siklus dan coba lagi dengan menghitung ulang batas setelah balasan yang hilang. Tetapkan komponen pemeliharaan yang dapat digunakan ulang ke mode observasi secara default; jadikan penghapusan aktif sebagai kebijakan deployment eksplisit.

Pemulihan kapasitas harus tetap dimungkinkan saat penulisan normal ditolak. Misalnya, pemangkasan stream inline yang terpasang pada `XADD` tidak dapat membebaskan memori saat Redis menolak seluruh penulisan dengan OOM. Uji pembersihan independen dalam kegagalan aktual tersebut, serta pada entri yang tertunda, backlog yang belum dibaca, banyak konsumen, dan pembuatan konsumen di antara observasi dan eksekusi. Indikator kapasitas harus membaca anggaran penulisan dan mempertahankan status kegagalan hingga pekerjaan yang berguna berjalan kembali.

Catat transisi status dan ringkasan pekerjaan yang dibatasi, bukan setiap polling yang berhasil. Tampilkan mode observasi-saja dan pembersihan yang terblokir sebagai kesiapan yang terdegradasi (*degraded readiness*), beserta alasan data dipertahankan. Pisahkan pemeliharaan dari artefak aplikasi yang tidak dapat diubah (*immutable*) saat perubahan kebijakan operasional tidak boleh mengubah implementasi eksperimen yang terdaftar. Dokumentasikan juga batas retensi milik produsen itu sendiri; penjaga pemeliharaan tidak dapat menjanjikan jaminan yang lebih kuat daripada keseluruhan pipeline.

## Satu kontrak yang independen dari transport {#one-transport-independent-contract}

Impor dari `@omnitron-dev/omnitron/diagnostics`, atau dari `@omnitron-dev/titan/diagnostics` pada aplikasi Titan mandiri.

- `DiagnosticFinding`: `id` stabil, tingkat keparahan, judul, bukti, dan pemulihan opsional.
- `DiagnosticEvent`: sebuah temuan ditambah `eventId`, stempel waktu, sumber, status `raised`/`resolved`, dan pengidentifikasi korelasi/sumber daya opsional.
- `DiagnosticSink.deliver(event)`: mengembalikan tanda terima antrean/duplikat atau menolak.
- `describeError`: pemformatan penyebab bersarang yang terbatas dan aman terhadap siklus, termasuk `AggregateError` dan kode driver basis data. `describeError(error, 0, sensitiveValues)` juga menyensor nilai kredensial yang diberikan sebelum memotong pesan atau penyebab bersarang; gunakan fungsi ini saat galat subproses dapat menyertakan kredensial sebagai argumen posisional.
- `sanitizeDiagnostic`: memvalidasi kontrak, memasukkan bidang ke daftar izin (*allowlist*), menyensor bentuk kredensial umum, dan membatasi teks/bukti sebelum pengiriman.

Kirimkan fakta operasional saja. Penyensoran kredensial merupakan lapisan pertahanan, bukan izin untuk menyertakan isi permintaan, data pribadi, literal SQL, atau metadata sembarang. Stack mentah, header, dan objek payload tidak diteruskan oleh adaptor.

## Adaptor notifikasi Titan opsional {#optional-titan-notification-adapter}

Integrasi khusus messenger sengaja dipisahkan. Jembatan universal menggunakan transport `titan-notifications` yang dikonfigurasi, antreannya, kebijakan percobaan ulangnya, dan DLQ-nya. Adaptor ini tidak membuat mesin pengiriman tandingan dan tidak mengirim apa pun hingga dihubungkan dan dipanggil secara eksplisit.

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

Daftarkan konsumen sebelum menerbitkan pesan. Pesan menggunakan tipe `operational.diagnostic` dan metadata `schemaVersion: 1`. Saluran defaultnya adalah `diagnostics.operational`; peristiwa kritis/galat meminta prioritas mendesak/tinggi. Deduplikasi menggunakan identitas dan transisi peristiwa dengan jendela transport 24 jam. Gunakan kembali identitas yang sama di seluruh percobaan ulang. Pengiriman di luar jendela tersebut dapat terduplikasi, dan penerima harus tetap idempoten. Tanda terima antrean hanya mengakui penerimaan di broker. Konfirmasi konsumen, percobaan ulang, dan penanganan DLQ menentukan pengiriman berikutnya; tidak ada jaminan *exactly-once* ujung-ke-ujung yang diklaim.

`DiagnosticDeliveryError` berarti tidak ada konsumen atau publikasi belum terkonfirmasi. Stream yang gagal menolak seluruh *fan-out*, meskipun stream lain menerimanya. Lakukan percobaan ulang dengan identitas peristiwa yang sama: stream yang telah terkonfirmasi akan melakukan deduplikasi terhadap percobaan ulang tersebut, sedangkan stream yang gagal dapat menerimanya. Kegagalan Redis dan konfirmasi yang tidak valid tidak pernah dihitung sebagai duplikat. Penyebab transport dipertahankan dengan penyensoran kredensial, termasuk pengamat galat yang gagal bersamaan dengan publikasi. Hal ini memungkinkan produsen persisten yang ada menyimpan catatan tertundanya hingga semua stream yang cocok mengakui peristiwa tersebut.

Kunci deduplikasi eksplisit mempertahankan tanda baca melalui pengodean persen (*percent encoding*). Saat melakukan peningkatan versi, kunci yang sebelumnya diubah dengan substitusi garis bawah akan memulai jendela deduplikasi broker yang baru. Idempotensi konsumen harus mencakup percobaan ulang yang melintasi batas deployment tersebut.

## Hubungkan alert outbox Omnitron yang sudah ada {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` mengonversi payload `monitoring.alertSink` ke dalam kontrak bersama. Panggil fungsi ini dari metode yang diekspos dan dikonfigurasi sebagai sink peringatan Anda. Fungsi ini mempertahankan identitas yang stabil di seluruh percobaan ulang dan menghasilkan identitas peristiwa terpisah untuk kondisi terpicu (*firing*) dan terselesaikan (*resolved*).

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

Alert outbox saat ini mengirimkan transisi peringatan kritis ke sink yang dikonfigurasi. Adaptor ini tidak meneruskan semua baris log atau temuan runtime secara otomatis. Stempel waktunya mencatat penerimaan di adaptor; identitas peringatan asli tetap tersedia untuk korelasi. Perutean messenger, kredensial, kebijakan penerima, dan eskalasi merupakan tanggung jawab konsumen untuk ditambahkan secara terpisah.

## Daftar periksa injeksi kegagalan {#failure-injection-checklist}

Uji akses yang ditolak, basis data yang tidak dapat dijangkau, kegagalan rollback, konsumen peringatan yang hilang, penangan peristiwa yang ditolak, serta pemulihan setelah setiap kegagalan sementara. Periksa penyebab asli, status kesehatan, dan kode keluar, lalu verifikasi bahwa percobaan ulang tidak mengulangi efek yang telah di-commit. [Jaminan migrasi](migrations.md) menjelaskan batas transaksi dan checksum yang digunakan oleh seluruh lapisan kerangka kerja.


## Kehabisan penyimpanan dan kepemilikan eksekusi {#storage-exhaustion-and-execution-ownership}

Penulisan status latar belakang yang gagal diamati segera dan dipertahankan oleh pemilik residen (*resident owner*). Kegagalan ini tidak berubah menjadi *unhandled promise rejection*. Snapshot pemilik melaporkan penulisan yang tertunda, jumlah penulisan yang gagal, dan galat persistensi saat ini; `execution.state-persistence` menyediakan temuan yang sama pada status kesehatan CLI dan Console. Snapshot **penuh** atau pembersihan yang berhasil di kemudian hari dapat memulihkan ketahanan status saat ini. Hingga saat itu terjadi, pembilasan (*flush*) status pemilik akan menolak dan penonaktifan yang bersih tidak dapat disertifikasi.

Indikator kesehatan `log-sinks` melaporkan kegagalan tujuan backend dan celah byte (*byte gaps*). `execution.log-sinks` melaporkan bukti yang setara dari pemilik residen. Jurnal yang sehat tetap menerima catatan saat tujuan lain penuh. Penulisan berikutnya yang berhasil tidak menghapus byte sebelumnya yang belum terkonfirmasi atau terbuang, dan teks galat transport kustom dikecualikan dari respons kesehatan. Periksa kapasitas sink dan jurnal yang dipertahankan sebelum membuat klaim kelengkapan historis.

Kode keluar backend nol saja tidak membuktikan penonaktifan platform yang disengaja. Saat pemilik sudah tidak ada, supervisor memerlukan tanda terima `clean:true` yang cocok dengan PID pemilik yang diamati dan boot host saat ini sebelum keluar sebagai dihentikan. Tanda terima yang kotor, hilang, atau kedaluwarsa membuat guardian tetap terblokir dengan alasan rekonsiliasi; guardian tidak pernah meluncurkan pemilik lain di atas proses aplikasi yang masih bertahan. Jika berkas status milik supervisor sendiri tidak dapat ditulis, status privatnya mempertahankan kegagalan persistensi tersebut di memori.

Pada master terkelola dengan `storageRoots` virtual, `ControllerMetricsStorage` melindungi cadangan host dengan menunda penulisan metrik PostgreSQL di bawah batas cadangan `1/16` (sambil tetap menjaga pembersihan retensi tetap aktif) dan membatasi pengukur berkala yang berulang (`sampledOut` vs `droppedSamples`; lihat [perlindungan cadangan host virtual](./observability.md#virtual-host-reserve-protection)). Penjadwal batch tepercaya yang didukung oleh [`openStorageJournal`](./infrastructure.md#trusted-storage-jobs) memicu `StorageJournalFullError` (`reason: 'limit' | 'storage'`) saat kuota jurnal atau batas slot tercapai dan merekonsiliasi pengiriman yang terputus melalui `reconcile(id)` tanpa menerbitkan reservasi baru.

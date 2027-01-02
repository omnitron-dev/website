---
id: "id/omnitron/diagnostics"
slug: "/id/docs/omnitron/diagnostics"
title: "Diagnostik operasional"
description: "Menafsirkan temuan diagnostik, melacak buktinya, dan memverifikasi pemulihan di CLI atau Console."
locale: "id"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "3512aef3388b9cb2"
---

# Diagnostik operasional {#operational-diagnostics}

Sebuah diagnostik harus menyatakan apa yang gagal, apa yang teramati, dan apa yang dapat memulihkan layanan. Omnitron menggunakan kontrak temuan yang sama di perintah, kesehatan runtime, dan adaptor notifikasi. Penangkapan peristiwa tidak berarti pemulihan, dan penerimaan oleh broker tidak berarti seseorang telah menerima pesan.

`doctor` memeriksa skema basis data internal secara lengkap, termasuk tabel `metrics_samples` milik Titan. Pemeriksaan tipe pengujian normal memastikan bahwa daftar tabel yang diperlukan mencakup tabel modul yang diwariskan serta tabel milik Omnitron sendiri. Tabel metrik yang hilang merupakan temuan basis data, bukan grafik kosong yang sehat.

## Menyelidiki kegagalan {#investigate-a-failure}

```bash
omnitron --json health
omnitron --json doctor
omnitron --json doctor --volumes-only
omnitron --json doctor --compare-volumes baseline-volumes.json
omnitron --json doctor --storage-job policy.json
omnitron logs omnitron -n 100
omnitron inspect project/stack/application
omnitron migrate status --daemon
```

`doctor --volumes-only` memeriksa volume host yang terpasang sesuai permintaan (mengelompokkan berdasarkan sidik jari soket, ID perangkat, dan ID sistem berkas, serta menandai `capacityVaries`, `infra.minio-capacity`, `infra.storage-reserve`, `infra.volume-capacity`, dan `infra.health-probe`), `--compare-volumes <file>` membandingkan snapshot volume yang tersimpan (`infra.volume-comparison`), dan `--storage-job <file>` (saling eksklusif dengan `--compare-volumes`) memeriksa JSON `StorageJobPolicy` lokal terhadap satu pembacaan `OmnitronInfra.observeStorage()` tanpa mencadangkan ruang atau memverifikasi penulisan (`data.jobCoverage`, `writeVerified: false`, temuan `infra.storage-job` jika cakupan tidak lengkap; `data.complete` tetap hanya mencerminkan pemeriksaan bawaan).

Diagnostik node di Console menampilkan indikator kesehatan yang sama dengan CLI. Indikator `runtime-diagnostics` menyimpan kegagalan runtime yang belum terselesaikan. Perluas **Evidence and recovery** untuk melihat penyebab, jumlah kemunculan, dan langkah berikutnya; tautan log mempertahankan node yang dipilih. Beralih node akan langsung menghapus pembacaan node sebelumnya. Dialog menampilkan status pemuatan hingga node yang dipilih merespons, dan permintaan yang lebih lama tidak dapat menimpa pemeriksaan yang lebih baru.

| Batas kegagalan | Bukti dan respons |
| --- | --- |
| Proses aplikasi | Titan mengklasifikasikan kesalahan operasional dan mengendalikan penghentian; Omnitron mengawasi status proses dan menangkap log |
| Proses daemon | Penolakan yang tidak tertangani, pengecualian yang tidak tertangkap, dan kegagalan saat memulai menghasilkan diagnostik terstruktur yang telah disunting |
| Pekerjaan terjadwal | Pembersihan sesi, metrik, evaluasi peringatan, heartbeat armada, rotasi log, dan replikasi mempertahankan status kegagalan hingga eksekusi berhasil |
| Dependensi startup | Migrasi yang gagal, pendaftaran penjadwal yang hilang, telemetri, trace, dan pemilihan pemimpin tetap terlihat pada status kesehatan |
| Basis data | Penolakan kueri, penyebab bersarang, kode driver, kegagalan transaksi/rollback, dan integritas migrasi tetap dapat dibedakan |
| Pengamat peristiwa | Kegagalan asinkron reguler dan wildcard mencapai pemanggil; kegagalan pengamat siklus hidup notifikasi menurunkan status kesehatan tanpa mengirim ulang pesan yang telah terkirim |
| Pengiriman peringatan | Outbox peringatan yang ada mempertahankan transisi yang tertunda dan mencatat kegagalan pengiriman, termasuk tidak adanya konsumen |
| Transpor notifikasi | Adaptor diagnostik membedakan pesan dalam antrean, duplikat, konsumen tidak tersedia, dan publikasi yang gagal |

Kesehatan runtime adalah proyeksi terbatas dari proses daemon ini, bukan penyimpanan peristiwa persisten kedua. Proyeksi ini menyimpan paling banyak 100 kode diagnostik aktif dan menghitung pengulangannya. Log daemon adalah catatan persistennya. Catatan yang dikeluarkan dilaporkan sebagai hilangnya cakupan proyeksi; memulai ulang akan menghapus status lokal proses, bukan lognya. Kegagalan yang tidak tertangani tidak secara otomatis dinyatakan pulih. Pekerjaan berkala hanya menghapus temuannya sendiri setelah eksekusi berikutnya berhasil.

Batas stderr darurat menggunakan penulisan sinkron native. Disk yang penuh, pipe yang tertutup, atau deskriptor yang tidak dapat ditulisi tidak dapat memicu kesalahan stream yang tidak tertangani dan menghentikan proses pemilik saat sedang melaporkan kegagalan lain. Penulisan yang gagal mempertahankan jumlahnya, kesalahan terakhir, dan stempel waktu di kesehatan `runtime-diagnostics`, bahkan setelah temuan awal terselesaikan. Catatan ini tetap berada dalam memori terbatas; penyimpanan yang tidak tersedia berarti catatan tersebut tidak disimpan secara tahan lama. Upaya keluaran berikutnya yang berhasil akan menghapus kesalahan keluaran saat ini, sementara jumlah kegagalannya tetap dipertahankan. Kesehatan sink logger Titan dan jurnal log persisten melaporkan kegagalan asinkron dan pengakuan commit mereka sendiri; menerima panggilan log tidak membuktikan persistensi.

Pemantau proses mengamati pengecualian tanpa menggantikan kebijakan penghentian Titan. Pengecualian fatal tidak menjadi aman hanya karena dicatat ke log. Status sehat juga tidak membuktikan kebenaran aplikasi: daftarkan pemeriksaan kesehatan domain dan pantau cakupannya. Daemon versi lama tanpa indikator runtime akan muncul sebagai cakupan yang belum diperiksa di `doctor`.

## Host yang berjalan dengan disk yang gagal {#host-storage-health}

*Tersedia mulai Omnitron 0.4.15.*

Sebuah server dapat terus melayani permintaan setelah kehilangan salah satu sisi dari cermin dua disk. Disk yang tersisa tetap melayani pembacaan dan penulisan, tetapi kegagalan lain dapat membuat array menjadi offline. Grafik ruang kosong atau pemeriksaan kesehatan aplikasi yang berhasil tidak dapat memberi tahu Anda berapa banyak salinan data yang masih tersisa.

Setiap daemon Linux membaca inventaris penyimpanan kernelnya sendiri pada interval pemantauan. Aturan bawaan **Linux storage degraded** membuka peringatan kritis pada gangguan pertama yang terkonfirmasi. Untuk cermin RAID1, ketiga pengamatan berikut dapat muncul dalam insiden yang sama.

| Pengamatan kernel | Interpretasi operator |
| --- | --- |
| `md0` melaporkan `degraded=1` dan satu dari dua anggota tersinkronisasi | Cermin telah kehilangan redundansi. |
| `nvme1` melaporkan `state=dead` | Linux tidak dapat lagi menggunakan pengontrol tersebut. |
| `nvme1n1` melaporkan `sectors=0` | Namespace saat ini tidak mengekspos kapasitas yang dapat digunakan. |

Buka **Alerts** untuk mengidentifikasi node yang melaporkan. Dengan akses baca sistem, **Inspect storage** membawa Anda langsung ke tab **Storage** milik host tersebut. Gunakan `omnitron --json system --node <node-id>` untuk mendapatkan data yang sama melalui mesh yang terautentikasi. Gangguan kernel mengidentifikasi perangkat yang terdampak. Teknisi perangkat keras dapat menggunakan pengamatan tersebut untuk membedakan drive yang gagal dari masalah pada slot, pengontrol, atau catu daya.

Sampel berulang memperbarui insiden yang sama. Node yang terputus, perangkat yang tidak dapat dibaca, atau cermin yang masih dibangun ulang tidak dapat mengonfirmasi pemulihan. Setelah daemon mengamati pemulihan perangkat yang terdampak atau cermin terkaitnya, daemon mencatat transisi terselesaikan. Daemon asal mengirimkan transisi kritis melalui sink peringatan yang dikonfigurasi. Pengontrol menampilkan insiden tersebut saat node melakukan sinkronisasi. Perbarui pengontrol terlebih dahulu, diikuti oleh node yang dipantau. Daemon versi lama dapat melaporkan ruang kosong tanpa melaporkan kesehatan perangkat keras.

## Proses, kesehatan, dan prasyarat memulai {#process-health-and-start-prerequisites}

`stack list`, `stack status`, dan Console menampilkan siklus hidup proses secara terpisah dari kesehatan aplikasi. **Running** berarti proses yang diharapkan teramati online; hal ini tidak membuktikan bahwa pemeriksaan domainnya lolos. **Healthy**, **Health warning**, **Unhealthy**, dan **Health unknown** menjelaskan pemeriksaan tersebut. Aplikasi yang sengaja dihentikan memiliki status kesehatan **Not running**, bukan kegagalan probe yang dibuat-buat.

Detail stack mempertahankan informasi aplikasi, node fisik, serta pemeriksaan yang gagal atau berstatus peringatan. Replika yang sehat tidak dapat menyembunyikan replika yang tidak teramati pada node lain. Pengukuran yang hilang dan pembacaan owner/node yang gagal tetap berstatus tidak diketahui. Pembaca stack lokal yang berjalan bersamaan berbagi satu pengamatan owner, dan proses yang diganti selama pembacaan tersebut tidak dapat mewarisi status kesehatan proses sebelumnya. CLI dan Console menggunakan pembacaan yang sama melalui `stackHealthReading` dan `healthLabel` dari `@omnitron-dev/omnitron/stack-reading`.

```typescript
import { stackHealthReading, healthLabel } from '@omnitron-dev/omnitron/stack-reading';

type StackHealthInput = Parameters<typeof stackHealthReading>[0];

export function formatStackHealth(observation?: StackHealthInput) {
  const reading = stackHealthReading(observation);
  return `${healthLabel(reading.status)}: ${reading.detail}`;
}
```

**Start prerequisites** (`stack diagnose`) adalah pemeriksaan awal terpisah yang bersifat baca-saja: fitur ini menjelaskan apa yang akan dibutuhkan atau diubah saat memulai. Fitur ini tidak memulai aplikasi dan tidak dapat memastikan kesehatan peluncuran di masa mendatang.

## Kepemilikan infrastruktur stack {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` dan diagnosis stack di Console memeriksa otoritas penyediaan sebelum memeriksa layanan yang disimpulkan. Untuk kepemilikan infrastruktur `controller` dan `external`, **Infrastructure ownership** menjelaskan siapa yang memiliki penyediaan/migrasi dan **Application connections** tetap **unknown** hingga keterjangkauan endpoint, kredensial, dan skema benar-benar telah diperiksa. Node tidak membuat basis data atau kontainer pengganti agar pembacaan tersebut menjadi hijau. Deklarasi infrastruktur yang saling bertentangan atau binding sumber pengontrol yang hilang akan memblokir diagnosis dengan alasan konfigurasi. Lihat [kepemilikan infrastruktur](./infrastructure.md#infrastructure-ownership).

## Koneksi dan replikasi RPC {#rpc-connection-and-replication}

Jalankan `omnitron node check <id>` atau buka **Nodes → Diagnostics**. Keduanya menggunakan pembacaan koneksi yang sama. Aplikasi yang berjalan, mesin yang dapat dijangkau melalui SSH, dan sesi RPC terautentikasi yang berfungsi merupakan pengamatan yang terpisah.

Tampilan stack dan rilis melaporkan **Inventory observed** atau **Inventory unavailable**. Status yang kedua berarti controller tidak dapat membaca kepemilikan aplikasi; hal ini tidak membuktikan bahwa host atau transport sedang offline. Topologi tetap mempertahankan node tersebut sebagai **unknown**, dan `stack status` melaporkan inventarisnya sebagai **unobserved**. Gunakan diagnostik node untuk membedakan kegagalan koneksi dari pemilik proses yang tidak tersedia; replikasi dapat tetap aktif meskipun inventaris aplikasi tidak tersedia.

| Pengamatan | Arti dan langkah berikutnya |
| --- | --- |
| Connected directly / through SSH | Heartbeat RPC terbaru dan kredensial layanan terverifikasi; periksa replikasi secara terpisah |
| Opening / authenticating | Pembentukan koneksi sedang berlangsung |
| Disconnected / retrying | Baca error transport, error pembersihan, waktu percobaan ulang berikutnya, dan nomor percobaan |
| Stale heartbeat | Keterjangkauan saat ini tidak diketahui; ping lama yang berhasil bukanlah kondisi kesehatan saat ini |
| Catching up | Pengiriman aktif, tetapi entri tertunda terlama berusia setidaknya 60 detik |
| Delivery active, age unavailable | Node yang lebih lama melaporkan acknowledgement tetapi tidak dapat membuktikan usia antrean; tingkatkan versinya untuk memverifikasi lag |
| Replication behind | Entri sedang menunggu dan tidak ada acknowledgement yang tiba selama 60 detik |
| Replication failing | Periksa error pembacaan, ingesti, atau acknowledgement yang dilaporkan; entri yang diantrekan tetap tertunda |
| Replication unknown | Tidak tersedia koneksi terautentikasi terbaru atau pembacaan replikasi terkini |

Master biasanya melakukan pull setiap 15 detik. **In sync** berarti antrean kosong. **Keeping up** memerlukan acknowledgement terbaru sekaligus entri tertunda terlama yang berusia di bawah 60 detik. Acknowledgement terbaru saja tidak dapat membuktikan hal ini: backlog lama yang besar mungkin masih mengejar ketertinggalan. Node yang lebih lama tanpa bukti usia antrean menampilkan **delivery active, queue age unavailable**, alih-alih status sinkronisasi hijau. Detail diagnostik mencakup `oldestPendingAgeMs`, `lastSyncAgeMs` lokal-node (untuk menghindari clock skew), dan `deliveryRatePerSecond` pada jendela bergulir 60 detik, termasuk waktu idle. Hanya baris yang baru di-acknowledge yang berkontribusi; acknowledgement duplikat tidak memperbarui progres. Kegagalan pembacaan database dipropagasikan sebagai unavailable, bukan sebagai antrean kosong. Field `connected` warisan pada slave merepresentasikan kanal push opsionalnya dan bukan bukti mengenai replikasi yang digerakkan oleh master. Permintaan status yang gagal ditampilkan sebagai **unavailable**, beserta alasannya.

Relay telemetri opsional memiliki pengamatan eksplisitnya sendiri, yang ditafsirkan secara identik oleh CLI dan Console melalui `relayReading(data)` dari `@omnitron-dev/omnitron/relay-reading`. Controller yang menggunakan agregator database lokal melaporkan **local database** tanpa memerlukan transport jarak jauh. Relay yang berhenti, tujuan yang tidak ada, kegagalan transport, atau entri yang terbuang tetap terlihat. Worker melaporkan **not applicable** karena log dan metriknya menggunakan outbox replikasi yang persisten; periksa bukti acknowledgement-nya di atas. Ini adalah balasan node eksplisit, bukan inferensi dari error layanan yang hilang. Node yang lebih lama tanpa kontrak ini, autentikasi yang gagal, dan pembacaan yang gagal tetap berstatus **unavailable** dengan alasan, tanpa penghitung zero-loss yang dibuat-buat.

```typescript
import { relayReading } from '@omnitron-dev/omnitron/relay-reading';

type NodeRelayStats = Parameters<typeof relayReading>[0];

export function summarizeRelay(stats: NodeRelayStats) {
  const view = relayReading(stats);
  return `[${view.state}] ${view.label} — ${view.detail}`;
}
```

Event diskoneksi Netron dan kegagalan heartbeat memicu koneksi ulang dengan backoff dari 5 detik hingga 2 menit. Pembersihan peer dan tunnel SSH berjalan secara independen dan memiliki batas waktu gabungan lima detik, sehingga proses penutupan yang macet tidak dapat menonaktifkan percobaan ulang. Koneksi pengganti melakukan autentikasi lagi. `authenticated` menjadi true hanya setelah peer tersebut menerima kredensial layanan, dan direset saat terputus. Respons dari peer lama tidak dapat menimpa statusnya atau meng-acknowledge pekerjaan baru. Operasi RPC tidak diputar ulang secara implisit; hanya operasi idempoten yang secara eksplisit dapat dicoba ulang yang mengaktifkan percobaan ulang.

`OmnitronNodes.getMeshStatus()` menyertakan `lastHeartbeat`, `lastError`, `reconnectAt`, `reconnectAttempt`, `cleanupError`, `syncStatus`, `syncStatusAt`, `lastSyncStatusError`, `lastPullError`, dan `lastPullAt`. Timestamp ini menjelaskan pengamatan, bukan jaminan di antara polling. Console me-refresh dialog diagnostik yang terbuka setiap lima detik dan menjeda permintaan saat dialog tersembunyi atau sibuk.

## Layanan klasik dan pekerjaan yang selesai {#classic-services-and-completed-work}

Aplikasi yang diluncurkan melalui `script` mendeklarasikan `readiness` di entri ekosistemnya. Tanpa itu, aplikasi tetap berstatus `degraded` dengan `readiness_not_configured`: `online` saja tidak memastikan kesiapan. Aplikasi bootstrap native menggunakan `hooks.onHealthCheck`; probe HTTP opsional dapat melengkapi penilaian tersebut.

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

Probe HTTP memerlukan status yang diharapkan (secara default 200), menolak redirect, dan secara opsional mencocokkan field JSON tingkat atas secara persis. Ini memeriksa kontrak yang dideklarasikan, bukan seluruh operasi bisnis. Gunakan `/` tanpa `expect` untuk frontend; gunakan field domain untuk layanan. Respons dibatasi hingga 64 KiB; diagnostik tidak pernah menyertakan isi respons atau string kueri URL. Kredensial URL ditolak.

Untuk worker latar belakang klasik, deklarasikan satu probe `heartbeat`:

```typescript
readiness: {
  probes: [{ name: 'delivery', type: 'heartbeat',
    file: '.local/health/delivery.json', maxAgeMs: 60_000 }],
}
```

Laporkan **setelah pekerjaan nyata selesai**, bukan berdasarkan timer yang independen dari pekerjaan tersebut:

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

Kegagalan harus mempublikasikan `unhealthy` dengan pemeriksaan gagal yang bernama jelas dan petunjuk pemulihan. Laporan `degraded` awal dapat menjelaskan bahwa siklus pertama masih tertunda. Tunggu (await) setiap penulisan; helper tersebut secara atomik menggantikan file mode-0600. Helper ini bersifat no-op di luar supervisor ketika tidak ada jalur laporan yang dikonfigurasi. Tidak ada heartbeat sehat otomatis. Atur batas kesegaran untuk mencakup pekerjaan aktual ditambah interval idle normalnya; laporan yang hilang, kedaluwarsa, formatnya salah, atau bertanggal masa depan akan menggagalkan kesiapan.

Omnitron meneruskan `OMNITRON_HEALTH_FILE` (di-resolve terhadap `cwd` aplikasi) dan `OMNITRON_RUN_ID` baru ke setiap peluncuran klasik. Wrapper harus mewarisi variabel-variabel ini. Laporan dari peluncuran sebelumnya akan ditolak. Bahasa pemrograman lain dapat mempublikasikan kontrak JSON UTF-8 yang sama secara atomik:

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` adalah waktu Unix dalam milidetik saat selesai; gunakan waktu aktual, bukan contoh ini. Laporan menerima 1–32 pemeriksaan bernama dan maksimal 64 KiB. Symlink dan file khusus ditolak. Kegagalan keseluruhan tidak dapat disembunyikan oleh pemeriksaan yang lolos. Worker bootstrap menggunakan health hook Titan alih-alih file heartbeat.

Pengukuran digerakkan oleh permintaan dari pembaca kesehatan. Pembacaan bersamaan berbagi satu probe; hasilnya di-cache selama `intervalMs` (default 5 detik). Konfigurasi atau peluncuran yang berubah akan membatalkan cache tersebut. Transisi status menghasilkan event log daemon `application.readiness.changed`. CLI `health`, probe `health-check` yang dideklarasikan, dan Console menggunakan pengukuran yang sama ini. Setelah menambahkan deklarasi heartbeat, mulai ulang worker-nya untuk menerima variabel kanal tersebut.

### Rilis imutabel {#immutable-releases}

Operator dapat menambahkan kesiapan HTTP tanpa mengedit rilis yang terinstal. Di `~/.omnitron/config.json` milik node, `applicationReadiness` memetakan nama aplikasi terkualifikasi yang persis ke kontrak probe yang sama. Sebagai contoh:

```json
{
  "applicationReadiness": {
    "project/production/service": {
      "probes": [{ "name": "service HTTP", "type": "http", "url": "http://127.0.0.1:4720/health", "expect": { "status": "ok" } }]
    }
  }
}
```

Gabungkan field ini ke konfigurasi daemon yang ada; jangan menimpa pengaturan lain. Mulai ulang daemon yang terkontrol akan mengaktifkannya. Wildcard dan injeksi heartbeat ditolak. Ini adalah fallback ketika aplikasi tidak memiliki deklarasi kesiapan; deklarasi yang dimiliki aplikasi tetap diprioritaskan. Kesehatan domain native selalu dipertahankan. Rilis aplikasi baru sebaiknya mendeklarasikan kontraknya sendiri, sehingga fallback operator ini dapat dihapus selama rollout normal.

## Status kontainer dan intent stack {#container-state-and-stack-intent}

Indikator Docker membaca Docker dan registri stack lokal. Kontainer dari stack lokal yang diaktifkan atau sedang berjalan bersifat wajib: kontainer yang hilang atau berhenti akan menggagalkan kesehatan. Healthcheck dengan status unhealthy/starting tetap terlihat. Kontainer yang berhenti dengan bersih dari stack lokal nonaktif yang diketahui dilaporkan sebagai nonaktif secara sengaja; healthcheck-nya yang sebelumnya gagal tidak diperlakukan sebagai kegagalan saat ini. Mekanisme ini tidak pernah memulai, menghapus, atau membuat ulang kontainer. Kontainer yang berhenti dan tidak tercantum dalam **inventaris rekonsiler saat ini** milik stack aktifnya dilaporkan sebagai retired. Nama stack yang cocok saja tidak dapat membuktikan status retired. Kontainer retired yang masih berjalan tetap menjadi peringatan, dan kontainer wajib yang hilang tetap gagal.

Kepemilikan yang tidak diketahui merupakan peringatan, bukan bukti bahwa suatu kontainer tidak diperlukan. Konfigurasi yang belum dimuat, stack yang tidak terdaftar, dan pembacaan status yang diinginkan yang gagal tetap eksplisit. Periksa konfigurasi proyek, startup stack, dan log kontainer sebelum mengubah intent. Ketidaktersediaan Docker menggagalkan indikator meskipun status rekonsiler yang di-cache mengklaim kesiapan. Semua alasan kegagalan yang terjadi bersamaan tetap dipertahankan.

## Kesiapan domain {#domain-readiness}

Status proses dan kesiapan menjawab pertanyaan yang berbeda. `online` berarti proses yang diawasi sedang berjalan. Worker dengan event loop yang berfungsi masih bisa gagal melakukan commit data atau menyelesaikan operasi bisnisnya.

Implementasikan `hooks.onHealthCheck(app)` di bootstrap dan kembalikan kontrak publik `AppHealthAnswer`:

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

Sebutkan nama dependensi atau stream yang gagal. Sertakan kode error yang stabil, kondisi yang diamati, dampak pada layanan, dan pemeriksaan berguna berikutnya. Kembalikan informasi ini di `checks[].message`; objek `details` privat tidak diteruskan sebagai pemeriksaan diagnostik. Daemon memberi awalan nama aplikasi/proses dan meneruskan pesan yang sama ke `omnitron health <app>` serta tampilan kesehatan aplikasi di Console.

- Uji pekerjaan yang berhasil dan kesegarannya, bukan konektivitas saja. Redis dapat menjawab `PING` sambil menolak penulisan karena OOM; collector dapat menerima event tanpa melakukan commit satu pun.
- Perhitungkan setiap stream yang diperlukan. Hasil yang hilang, siklus yang kedaluwarsa, dan jawaban yang tidak dapat dibaca tidak boleh menjadi sehat melalui daftar kosong atau status default.
- Pertahankan penilaian kegagalan worker saat mengadaptasi bentuk kesehatan yang lebih lama. Jangan mempromosikannya hanya karena adapter tidak dapat mengidentifikasi penyebabnya.
- Catat transisi kegagalan dan pemulihan dengan logger terstruktur Titan. Sertakan identitas sumber daya dan bukti, tekan log polling sehat yang tidak berubah, serta hindari rahasia dan payload permintaan mentah.
- Pulihkan status sehat hanya setelah pekerjaan yang diperlukan berhasil. Menyambungkan kembali sumber data mungkin membuat jendela data tidak lengkap selama beberapa menit; pertahankan penjelasan tersebut hingga jendela data dapat digunakan. Jangan menghapus bukti kegagalan atau mengarang data yang hilang.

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

Untuk eksperimen terdaftar, tempatkan adapter diagnostik di luar artefak worker yang imutabel. Verifikasi artefak yang disematkan sebelum dan sesudah aktivasi, dan mulai ulang hanya worker yang terdampak. Pemulihan operasional tidak boleh diam-diam membuat implementasi baru di bawah identitas eksperimen yang sudah ada.

## Awasi pemeliharaan dengan kontrak kesehatan yang sama {#supervise-maintenance-with-the-same-health-contract}

Deklarasikan pemeliharaan infrastruktur sebagai aplikasi ekosistem ketika pemeliharaan tersebut memerlukan siklus hidup yang independen. Gunakan Titan Scheduler untuk interval, pencegahan tumpang tindih, dan shutdown. Kembalikan pemeriksaan bernama melalui `onHealthCheck`, sehingga CLI dan Console melaporkan kebijakan yang sama, upaya terakhir yang selesai, kapasitas dependensi, dan tindakan pemulihan. Tick scheduler saja bukan merupakan bukti bahwa operasinya berhasil.

Untuk pipeline stream yang tahan lama, kebijakan pembersihan yang aman memerlukan batas usia sekaligus pengakuan oleh setiap grup konsumen. Periksa posisi grup dan entri yang tertunda secara atomik bersama penghapusan; batas yang dihitung oleh observasi sebelumnya mungkin sudah usang. Tolak pembersihan ketika konsumen jurnal yang diperlukan tidak ada. Batasi pekerjaan per siklus dan coba ulang dengan menghitung ulang batas setelah balasan yang hilang. Tetapkan komponen pemeliharaan yang dapat digunakan ulang ke mode observasi secara default; jadikan penghapusan aktif sebagai kebijakan deployment eksplisit.

Pemulihan kapasitas harus tetap dapat dilakukan saat penulisan normal ditolak. Misalnya, pemangkasan stream inline yang disertakan pada `XADD` tidak dapat membebaskan memori ketika Redis menolak seluruh penulisan dengan OOM. Uji pembersihan independen di bawah kegagalan aktual tersebut, serta entri yang tertunda, backlog yang belum terbaca, banyak konsumen, dan pembuatan konsumen antara observasi dan eksekusi. Indikator kapasitas harus membaca anggaran penulisan dan mempertahankan status kegagalan hingga pekerjaan yang berguna kembali berjalan.

Catat transisi status dan ringkasan pekerjaan yang dibatasi, bukan setiap polling yang berhasil. Tampilkan mode hanya-observasi dan pembersihan yang diblokir sebagai kesiapan yang terdegradasi, beserta alasan data dipertahankan. Pisahkan pemeliharaan dari artefak aplikasi yang tidak dapat diubah ketika perubahan kebijakan operasional tidak boleh mengubah implementasi eksperimen yang terdaftar. Dokumentasikan juga batas retensi produsen itu sendiri; penjaga pemeliharaan tidak dapat menjanjikan jaminan yang lebih kuat daripada keseluruhan pipeline.

## Satu kontrak yang independen dari transpor {#one-transport-independent-contract}

Impor dari `@omnitron-dev/omnitron/diagnostics`, atau dari `@omnitron-dev/titan/diagnostics` di dalam aplikasi Titan mandiri.

- `DiagnosticFinding`: `id` yang stabil, tingkat keparahan, judul, bukti, dan perbaikan opsional.
- `DiagnosticEvent`: sebuah temuan ditambah `eventId`, stempel waktu, sumber, status raised/resolved, serta pengidentifikasi korelasi/sumber daya opsional.
- `DiagnosticSink.deliver(event)`: mengembalikan tanda terima antrean/duplikat atau menolak.
- `describeError`: pemformatan penyebab bersarang yang dibatasi dan aman terhadap siklus, termasuk `AggregateError` dan kode driver basis data. `describeError(error, 0, sensitiveValues)` juga menyensor nilai kredensial yang diberikan sebelum memotong pesan atau penyebab bersarang; gunakan ini ketika kesalahan subproses dapat menyertakan kredensial sebagai argumen posisional.
- `sanitizeDiagnostic`: memvalidasi kontrak, memasukkan bidang ke daftar izin, menyensor bentuk kredensial umum, dan membatasi teks/bukti sebelum pengiriman.

Hanya kirimkan fakta operasional. Penyensoran kredensial adalah lapisan pertahanan, bukan izin untuk menyertakan isi permintaan, data pribadi, literal SQL, atau metadata sembarang. Stack mentah, header, dan objek payload tidak diteruskan oleh adaptor.

## Adaptor notifikasi Titan opsional {#optional-titan-notification-adapter}

Integrasi khusus messenger sengaja dipisahkan. Jembatan universal menggunakan transpor `titan-notifications` yang telah dikonfigurasi, antrean, kebijakan percobaan ulang, dan DLQ-nya. Jembatan ini tidak membuat mesin pengiriman tandingan dan tidak mengirim apa pun sampai dihubungkan dan dipanggil secara eksplisit.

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

Daftarkan konsumen sebelum menerbitkan. Pesan menggunakan tipe `operational.diagnostic` dan metadata `schemaVersion: 1`. Kanal default-nya adalah `diagnostics.operational`; peristiwa kritis/kesalahan meminta prioritas mendesak/tinggi. Deduplikasi menggunakan identitas peristiwa dan transisi dengan jendela transpor 24 jam. Gunakan kembali identitas yang sama di seluruh percobaan ulang. Pengiriman di luar jendela tersebut dapat terduplikasi, dan penerima harus tetap idempoten. Tanda terima antrean hanya mengakui broker. Pengakuan konsumen, percobaan ulang, dan penanganan DLQ menentukan pengiriman berikutnya; tidak ada jaminan exactly-once ujung-ke-ujung yang diklaim.

`DiagnosticDeliveryError` berarti tidak ada konsumen atau publikasi belum dikonfirmasi. Stream yang gagal akan menolak seluruh fan-out, meskipun stream lain menerimanya. Coba ulang dengan identitas peristiwa yang sama: stream yang telah terkonfirmasi akan mendeduplikasi percobaan ulang tersebut, sementara stream yang gagal dapat menerimanya. Kegagalan Redis dan pengakuan yang tidak valid tidak pernah dihitung sebagai duplikat. Penyebab transpor dipertahankan dengan penyensoran kredensial, termasuk error observer yang gagal bersamaan dengan publikasi. Hal ini memungkinkan produsen tahan lama yang ada mempertahankan catatan tertundanya sampai semua stream yang cocok mengakui peristiwa tersebut.

Kunci deduplikasi eksplisit mempertahankan tanda baca melalui percent encoding. Saat melakukan peningkatan versi, kunci yang sebelumnya diubah oleh substitusi garis bawah akan memulai jendela deduplikasi broker baru. Idempotensi konsumen harus mencakup percobaan ulang yang melintasi batas deployment tersebut.

## Hubungkan outbox peringatan Omnitron yang ada {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` mengonversi payload `monitoring.alertSink` ke dalam kontrak bersama. Panggil fungsi ini dari metode terekspos yang dikonfigurasi sebagai sink peringatan Anda. Fungsi ini mempertahankan identitas yang stabil di seluruh percobaan ulang dan menghasilkan identitas peristiwa firing/resolved yang terpisah.

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

Outbox peringatan saat ini mengirimkan transisi peringatan kritis ke sink yang dikonfigurasi. Adaptor ini tidak secara otomatis meneruskan semua baris log atau temuan runtime. Stempel waktunya mencatat penerimaan di adaptor; identitas peringatan asli tetap tersedia untuk korelasi. Perutean messenger, kredensial, kebijakan penerima, dan eskalasi merupakan tanggung jawab konsumen untuk ditambahkan secara terpisah.

## Daftar periksa injeksi kegagalan {#failure-injection-checklist}

Uji akses yang ditolak, basis data yang tidak dapat dijangkau, kegagalan rollback, konsumen peringatan yang hilang, pengendali peristiwa yang ditolak, dan pemulihan setelah setiap kegagalan sementara. Periksa penyebab asli, status kesehatan, dan kode keluar, lalu verifikasi bahwa percobaan ulang tidak mengulang efek yang telah di-commit. [Jaminan migrasi](migrations.md) menjelaskan batas transaksi dan checksum yang digunakan oleh semua lapisan kerangka kerja.


## Kehabisan penyimpanan dan kepemilikan eksekusi {#storage-exhaustion-and-execution-ownership}

Penulisan status latar belakang yang gagal langsung teramati dan disimpan oleh pemilik residen. Kegagalan ini tidak menjadi unhandled promise rejection. Snapshot pemilik melaporkan penulisan yang tertunda, jumlah penulisan yang gagal, dan kesalahan persistensi saat ini; `execution.state-persistence` menyediakan temuan yang sama di kesehatan CLI dan Console. Snapshot **penuh** atau pembersihan yang berhasil di kemudian hari dapat memulihkan durabilitas status saat ini. Hingga saat itu, pengosongan status pemilik akan ditolak dan shutdown bersih tidak dapat disertifikasi.

Indikator kesehatan `log-sinks` melaporkan kegagalan tujuan backend dan celah byte. `execution.log-sinks` melaporkan bukti yang setara dari pemilik residen. Jurnal yang sehat terus menerima catatan ketika tujuan lain penuh. Penulisan yang berhasil di kemudian hari tidak menghapus byte sebelumnya yang belum terkonfirmasi atau terbuang, dan teks kesalahan transpor kustom dikecualikan dari respons kesehatan. Periksa kapasitas sink dan jurnal yang dipertahankan sebelum membuat klaim kelengkapan historis.

Kode keluar backend nol saja tidak membuktikan shutdown platform yang disengaja. Ketika pemilik sudah tidak ada, supervisor memerlukan tanda terima `clean:true` yang cocok dengan PID pemilik yang diamati dan boot host saat ini sebelum keluar sebagai berhenti. Tanda terima yang kotor, hilang, atau usang membuat guardian tetap terblokir dengan alasan rekonsiliasi; guardian tidak pernah meluncurkan pemilik lain di atas proses aplikasi yang masih bertahan. Jika berkas status supervisor sendiri tidak dapat ditulis, status privatnya menyimpan kegagalan persistensi tersebut di memori.

Pada master terkelola dengan `storageRoots` virtual, `ControllerMetricsStorage` melindungi cadangan host dengan menunda penulisan metrik PostgreSQL di bawah batas cadangan `1/16` (sambil menjaga sapuan retensi tetap aktif) dan membatasi gauge periodik yang berulang (`sampledOut` vs `droppedSamples`; lihat [perlindungan cadangan host virtual](./observability.md#virtual-host-reserve-protection)). Penjadwal batch tepercaya yang didukung oleh [`openStorageJournal`](./infrastructure.md#trusted-storage-jobs) memunculkan `StorageJournalFullError` (`reason: 'limit' | 'storage'`) saat kuota jurnal atau batas slot tercapai, mempertahankan reservasi berversi yang siap di seluruh penolakan kapasitas hingga penarikan terverifikasi melalui `declineReady`, mengekspos `recoverCommitted` (dengan penugasan sesi penerima eksklusif opsional melalui `guardStorageRecovery` / `readStorageRecovery` dan `storageRecoveryDigest`), tanda terima commit opt-in `retainCommit: true` (`readCommitted` dan `acknowledgeStorageCommit` berbagi 256 slot pengendali), ditambah `readObligation` dan `readClaim` baca-saja (untuk persetujuan `storage-job/2` yang terbukti) pada `TrustedJournal`, merekonsiliasi pengiriman yang terhenti melalui `reconcile(id)` pada handle `bindStorageJob(...)` tanpa menerbitkan reservasi baru, serta melampirkan worker tepercaya khusus melalui `@omnitron-dev/omnitron/storage-bootstrap`.

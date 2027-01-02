---
id: "id/omnitron/diagnostics"
slug: "/id/docs/omnitron/diagnostics"
title: "Diagnostik operasional"
description: "Menafsirkan temuan diagnostik, melacak buktinya, dan memverifikasi pemulihan melalui CLI atau Console."
locale: "id"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "59724bdd14c9901b"
---

# Diagnostik operasional {#operational-diagnostics}

Diagnostik harus menyatakan apa yang gagal, apa yang diamati, dan apa yang dapat
memulihkan layanan. Omnitron menggunakan kontrak temuan yang sama pada perintah,
kesehatan runtime, dan adaptor notifikasi. Penangkapan (capture) tidak berarti
pemulihan, dan penerimaan oleh broker tidak berarti seseorang telah menerima
pesan tersebut.

`doctor` memeriksa seluruh skema basis data internal, termasuk tabel
`metrics_samples` milik Titan. Typecheck pengujian normal memverifikasi bahwa
daftar tabel yang wajib ada mencakup tabel modul bawaan maupun tabel milik
Omnitron sendiri. Tabel metrik yang hilang merupakan temuan basis data, bukan
grafik kosong yang sehat.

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

`doctor --volumes-only` memeriksa volume host yang terpasang sesuai permintaan
(mengelompokkan berdasarkan sidik jari soket, perangkat, dan ID sistem berkas,
serta menandai `capacityVaries`, `infra.minio-capacity`, `infra.storage-reserve`,
`infra.volume-capacity`, dan `infra.health-probe`), sedangkan
`--compare-volumes <file>` membandingkan snapshot volume yang tersimpan
(`infra.volume-comparison`).

Diagnostik node di Console menampilkan indikator kesehatan yang sama seperti
CLI. Indikator `runtime-diagnostics` menyimpan kegagalan runtime yang belum
terselesaikan. Luaskan **Evidence and recovery** untuk melihat penyebab, jumlah
kejadian, dan langkah selanjutnya; tautan log mempertahankan node yang dipilih.
Mengganti node akan langsung menghapus pembacaan node sebelumnya. Dialog
menampilkan status memuat hingga node yang dipilih menjawab, dan permintaan yang
lebih lama tidak dapat menimpa pemeriksaan yang lebih baru.

| Batas kegagalan | Bukti dan respons |
| --- | --- |
| Proses aplikasi | Titan mengklasifikasikan kesalahan operasional dan mengontrol shutdown; Omnitron mengawasi status proses dan menangkap log |
| Proses daemon | Penolakan tak tertangani (unhandled rejections), pengecualian tak tertangkap (uncaught exceptions), dan kegagalan startup menghasilkan diagnostik terstruktur yang telah disunting |
| Pekerjaan terjadwal | Pembersihan sesi, metrik, evaluasi peringatan, detak jantung armada (fleet heartbeat), rotasi log, dan replikasi mempertahankan status kegagalan hingga eksekusi berhasil |
| Dependensi startup | Migrasi yang gagal, pendaftaran penjadwal yang hilang, telemetri, trace, dan pemilihan pemimpin tetap terlihat pada status kesehatan |
| Basis data | Penolakan kueri, penyebab bersarang (nested causes), kode driver, kegagalan transaksi/rollback, dan integritas migrasi tetap dapat dibedakan |
| Pengamat peristiwa | Kegagalan asinkron reguler dan wildcard mencapai pemanggil; kegagalan pengamat siklus hidup notifikasi menurunkan kesehatan tanpa mengirim ulang pesan yang sudah terkirim |
| Pengiriman peringatan | Outbox peringatan yang ada mempertahankan transisi tertunda dan mencatat kegagalan pengiriman, termasuk tidak adanya konsumen |
| Transportasi notifikasi | Adaptor diagnostik membedakan pesan yang diantrekan, duplikat, konsumen tidak tersedia, dan publikasi yang gagal |

Kesehatan runtime adalah proyeksi terbatas dari proses daemon ini, bukan
penyimpanan peristiwa persisten kedua. Proyeksi ini menyimpan paling banyak 100
kode diagnostik aktif dan menghitung pengulangannya. Log daemon adalah catatan
persistennya. Catatan yang tergusur (evicted) dilaporkan sebagai cakupan proyeksi
yang hilang; memulai ulang akan menghapus status lokal proses, bukan lognya.
Kegagalan yang tidak tertangani tidak secara otomatis dinyatakan pulih.
Pekerjaan berkala hanya membersihkan temuannya sendiri setelah eksekusi berhasil
berikutnya.

Batas stderr darurat menggunakan penulisan sinkron native. Disk yang penuh,
pipa yang tertutup, atau deskriptor yang tidak dapat ditulis tidak dapat
memicu kesalahan stream yang tak tertangani dan menghentikan owner saat sedang
melaporkan kegagalan lain. Penulisan yang gagal tetap menyimpan jumlah,
kesalahan terakhir, dan stempel waktunya dalam kesehatan `runtime-diagnostics`,
bahkan setelah temuan aslinya terselesaikan. Catatan ini tetap berada dalam
memori terbatas; penyimpanan yang tidak tersedia berarti catatan tidak direkam
secara tahan lama (durable). Upaya keluaran berhasil berikutnya akan menghapus
kesalahan keluaran saat ini, sementara jumlah kegagalannya tetap dipertahankan.
Kesehatan sink logger Titan dan jurnal log tahan lama melaporkan kegagalan
asinkron serta pengakuan commit-nya masing-masing; menerima panggilan log tidak
membuktikan persistensi.

Monitor proses mengamati pengecualian tanpa menggantikan kebijakan shutdown
Titan. Pengecualian fatal tidak menjadi aman hanya dengan mencatatnya ke log.
Status sehat juga tidak membuktikan kebenaran aplikasi: daftarkan pemeriksaan
kesehatan domain dan pantau cakupannya. Daemon yang lebih lama tanpa indikator
runtime muncul sebagai cakupan yang belum diperiksa di `doctor`.

## Host yang berjalan dengan disk yang gagal {#host-storage-health}

*Tersedia mulai Omnitron 0.4.15.*

Sebuah server dapat terus menjawab permintaan setelah kehilangan satu sisi dari
mirror dua disk. Disk yang tersisa tetap melayani operasi baca dan tulis, tetapi
kegagalan berikutnya dapat membuat array luring (offline). Grafik ruang kosong
atau pemeriksaan kesehatan aplikasi yang berhasil tidak dapat memberi tahu Anda
berapa banyak salinan data yang tersisa.

Setiap daemon Linux membaca inventaris penyimpanan kernelnya sendiri pada
interval pemantauan. Aturan bawaan **Linux storage degraded** membuka peringatan
kritis pada gangguan pertama yang terkonfirmasi. Untuk mirror RAID1, ketiga
pengamatan berikut dapat muncul dalam insiden yang sama.

| Pengamatan kernel | Interpretasi operator |
| --- | --- |
| `md0` melaporkan `degraded=1` dan satu dari dua anggota dalam kondisi sinkron | Mirror telah kehilangan redundansi. |
| `nvme1` melaporkan `state=dead` | Linux tidak dapat lagi menggunakan pengontrol tersebut. |
| `nvme1n1` melaporkan `sectors=0` | Namespace saat ini tidak mengekspos kapasitas yang dapat digunakan. |

Buka **Alerts** untuk mengidentifikasi node yang melaporkan. Dengan akses baca
sistem, **Inspect storage** membawa Anda langsung ke tab **Storage** milik host
tersebut. Gunakan `omnitron --json system --node <node-id>` untuk mendapatkan
data yang sama melalui mesh terautentikasi. Gangguan kernel mengidentifikasi
perangkat yang terdampak. Teknisi perangkat keras dapat menggunakan pengamatan
tersebut untuk membedakan drive yang gagal dari masalah pada slot, pengontrol,
atau catu daya.

Sampel yang berulang memperbarui insiden yang sama. Node yang terputus,
perangkat yang tidak terbaca, atau mirror yang masih membangun ulang tidak
dapat mengonfirmasi pemulihan. Setelah daemon mengamati pemulihan perangkat
yang terdampak atau mirror terkaitnya, ia mencatat transisi terselesaikan.
Daemon asal mengirimkan transisi kritis melalui sink peringatan yang
dikonfigurasi. Pengontrol menampilkan insiden saat node melakukan sinkronisasi.
Perbarui pengontrol terlebih dahulu, diikuti oleh node yang dipantau. Daemon
yang lebih lama dapat melaporkan ruang kosong tanpa melaporkan kesehatan
perangkat keras.

## Proses, kesehatan, dan prasyarat mulai {#process-health-and-start-prerequisites}

`stack list`, `stack status`, dan Console menampilkan siklus hidup proses secara
terpisah dari kesehatan aplikasi. **Running** berarti proses yang diharapkan
teramati daring; hal ini tidak membuktikan bahwa pemeriksaan domainnya lolos.
**Healthy**, **Health warning**, **Unhealthy**, dan **Health unknown**
menjelaskan pemeriksaan tersebut. Aplikasi yang dihentikan secara sengaja
memiliki status kesehatan **Not running**, bukan kegagalan probe yang dibuat-buat.

Detail stack mempertahankan aplikasi, node fisik, serta pemeriksaan yang gagal
atau memberi peringatan. Replika yang sehat tidak dapat menyembunyikan replika
yang tidak teramati di node lain. Pengukuran yang hilang dan pembacaan
owner/node yang gagal tetap berstatus tidak diketahui. Pembaca stack lokal yang
bersamaan berbagi satu pengamatan owner, dan proses yang diganti selama
pembacaan tersebut tidak dapat mewarisi kesehatan proses sebelumnya. CLI dan
Console menggunakan pembacaan yang sama melalui `stackHealthReading` dan
`healthLabel` dari `@omnitron-dev/omnitron/stack-reading`.

```typescript
import { stackHealthReading, healthLabel } from '@omnitron-dev/omnitron/stack-reading';

type StackHealthInput = Parameters<typeof stackHealthReading>[0];

export function formatStackHealth(observation?: StackHealthInput) {
  const reading = stackHealthReading(observation);
  return `${healthLabel(reading.status)}: ${reading.detail}`;
}
```

**Start prerequisites** (`stack diagnose`) adalah preflight baca-saja yang
terpisah: ia menjelaskan apa yang diperlukan atau diubah saat memulai. Fitur ini
tidak menjalankan aplikasi dan tidak dapat memastikan kesehatan peluncuran di
masa mendatang.

## Kepemilikan infrastruktur stack {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` dan diagnosis stack di Console
memeriksa otoritas penyediaan (provisioning) sebelum memeriksa layanan yang
disimpulkan. Untuk kepemilikan infrastruktur `controller` dan `external`,
**Infrastructure ownership** menjelaskan siapa yang memiliki penyediaan/migrasi
dan **Application connections** tetap **unknown** hingga keterjangkauan
endpoint, kredensial, dan skema benar-benar telah diperiksa. Node tidak membuat
basis data atau kontainer pengganti hanya untuk membuat pembacaan tersebut
hijau. Deklarasi infrastruktur yang saling bertentangan atau binding sumber
pengontrol yang hilang akan memblokir diagnosis dengan alasan konfigurasi.
Lihat [kepemilikan infrastruktur](./infrastructure.md#infrastructure-ownership).

## Koneksi RPC dan replikasi {#rpc-connection-and-replication}

Jalankan `omnitron node check <id>` atau buka **Nodes → Diagnostics**. Keduanya menggunakan pembacaan koneksi yang sama. Aplikasi yang berjalan, mesin yang dapat dijangkau melalui SSH, dan sesi RPC terautentikasi yang berfungsi merupakan observasi yang terpisah.

Tampilan stack dan rilis melaporkan **Inventory observed** atau **Inventory unavailable**. Status yang terakhir berarti controller tidak dapat membaca kepemilikan aplikasi; hal ini tidak membuktikan bahwa host atau transport sedang offline. Topologi tetap mempertahankan node tersebut sebagai **unknown**, dan `stack status` melaporkan inventarisnya sebagai **unobserved**. Gunakan diagnostik node untuk membedakan kegagalan koneksi dari pemilik proses yang tidak tersedia; replikasi dapat tetap aktif sementara inventaris aplikasi tidak tersedia.

| Observasi | Arti dan langkah berikutnya |
| --- | --- |
| Connected directly / through SSH | Heartbeat RPC terbaru dan kredensial layanan terverifikasi; periksa replikasi secara terpisah |
| Opening / authenticating | Pembentukan koneksi sedang berlangsung |
| Disconnected / retrying | Baca error transport, error pembersihan, waktu percobaan ulang berikutnya, dan nomor percobaan |
| Stale heartbeat | Keterjangkauan saat ini tidak diketahui; ping lama yang berhasil bukan merupakan kondisi kesehatan saat ini |
| Catching up | Pengiriman aktif, tetapi entri tertunda tertua berusia setidaknya 60 detik |
| Delivery active, age unavailable | Node yang lebih lama melaporkan acknowledgement tetapi tidak dapat membuktikan usia antrean; tingkatkan versinya untuk memverifikasi lag |
| Replication behind | Ada entri yang menunggu dan tidak ada acknowledgement yang tiba selama 60 detik |
| Replication failing | Periksa error pembacaan, ingesti, atau acknowledgement yang dilaporkan; entri dalam antrean tetap tertunda |
| Replication unknown | Tidak ada koneksi terautentikasi terbaru atau pembacaan replikasi terkini yang tersedia |

Master biasanya melakukan pull setiap 15 detik. **In sync** berarti antrean kosong. **Keeping up** memerlukan baik acknowledgement terbaru maupun entri tertunda tertua di bawah 60 detik. Acknowledgement terbaru saja tidak dapat membuktikan hal ini: backlog lama yang besar masih mungkin sedang mengejar ketertinggalan (*catching up*). Node lama tanpa bukti usia antrean menampilkan **delivery active, queue age unavailable**, alih-alih status sinkronisasi hijau. Detail diagnostik mencakup `oldestPendingAgeMs`, `lastSyncAgeMs` lokal node (untuk menghindari penyimpangan jam / *clock skew*), dan `deliveryRatePerSecond` selama jendela bergulir 60 detik, termasuk waktu diam (*idle time*). Hanya baris yang baru di-acknowledge yang berkontribusi; acknowledgement duplikat tidak memperbarui progres. Kegagalan pembacaan database dipropagasikan sebagai unavailable, tidak pernah sebagai antrean kosong. Field lama `connected` milik slave merepresentasikan saluran push opsionalnya dan bukan bukti mengenai replikasi yang digerakkan oleh master. Permintaan status yang gagal ditampilkan sebagai **unavailable**, beserta alasannya.

Relay telemetri opsional memiliki observasi eksplisitnya sendiri, yang ditafsirkan secara identik oleh CLI dan Console melalui `relayReading(data)` dari `@omnitron-dev/omnitron/relay-reading`. Controller yang menggunakan agregator database lokal melaporkan **local database** tanpa memerlukan transport jarak jauh. Relay yang berhenti, tujuan yang hilang, kegagalan transport, atau entri yang terbuang tetap terlihat. Worker melaporkan **not applicable** karena log dan metriknya menggunakan outbox replikasi yang tahan lama (*durable*); periksa bukti acknowledgement-nya di atas. Ini adalah balasan node eksplisit, bukan inferensi dari error layanan yang hilang. Node lama tanpa kontrak ini, autentikasi yang gagal, dan pembacaan yang gagal tetap berstatus **unavailable** beserta alasannya, tanpa penghitung nol-kehilangan (*zero-loss*) yang dibuat-buat.

```typescript
import { relayReading } from '@omnitron-dev/omnitron/relay-reading';

type NodeRelayStats = Parameters<typeof relayReading>[0];

export function summarizeRelay(stats: NodeRelayStats) {
  const view = relayReading(stats);
  return `[${view.state}] ${view.label} — ${view.detail}`;
}
```

Event pemutusan koneksi Netron dan kegagalan heartbeat memicu koneksi ulang (*reconnect*) dengan backoff dari 5 detik hingga 2 menit. Pembersihan peer dan terowongan SSH berjalan secara independen dan memiliki batas waktu gabungan lima detik, sehingga penutupan yang macet tidak dapat menonaktifkan percobaan ulang. Koneksi pengganti melakukan autentikasi ulang. `authenticated` menjadi true hanya setelah peer tersebut menerima kredensial layanan, dan direset saat koneksi terputus. Respons dari peer lama tidak dapat menimpa statusnya atau meng-acknowledge pekerjaan baru. Operasi RPC tidak diputar ulang secara implisit; hanya operasi idempoten yang secara eksplisit dapat dicoba ulang yang ikut serta dalam percobaan ulang.

`OmnitronNodes.getMeshStatus()` menyertakan `lastHeartbeat`, `lastError`, `reconnectAt`, `reconnectAttempt`, `cleanupError`, `syncStatus`, `syncStatusAt`, `lastSyncStatusError`, `lastPullError`, dan `lastPullAt`. Timestamp ini menggambarkan observasi, bukan jaminan di antara polling. Console me-refresh dialog diagnostik yang terbuka setiap lima detik dan menjeda permintaan saat dialog tersembunyi atau sibuk.

## Layanan klasik dan pekerjaan yang selesai {#classic-services-and-completed-work}

Aplikasi yang dijalankan melalui `script` mendeklarasikan `readiness` dalam entri ekosistemnya. Tanpanya, aplikasi tetap `degraded` dengan `readiness_not_configured`: status `online` saja tidak memastikan kesiapan (*readiness*). Aplikasi bootstrap native menggunakan `hooks.onHealthCheck`; probe HTTP opsional dapat melengkapi penilaian tersebut.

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

Probe HTTP memerlukan status yang diharapkan (200 secara default), menolak pengalihan (*redirect*), dan secara opsional mencocokkan field JSON tingkat atas secara persis. Hal ini memeriksa kontrak yang dideklarasikan, bukan seluruh operasi bisnis. Gunakan `/` tanpa `expect` untuk frontend; gunakan field domain untuk layanan. Respons dibatasi hingga 64 KiB; diagnostik tidak pernah menyertakan body respons atau string kueri URL. Kredensial URL ditolak.

Untuk worker latar belakang klasik, deklarasikan satu probe `heartbeat`:

```typescript
readiness: {
  probes: [{ name: 'delivery', type: 'heartbeat',
    file: '.local/health/delivery.json', maxAgeMs: 60_000 }],
}
```

Laporkan **setelah pekerjaan nyata selesai**, bukan pada timer yang terpisah dari pekerjaan tersebut:

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

Kegagalan harus memublikasikan `unhealthy` beserta pemeriksaan gagal yang diberi nama dan petunjuk pemulihan. Laporan awal `degraded` dapat menjelaskan bahwa siklus pertama masih tertunda. Gunakan await untuk setiap penulisan; helper tersebut secara atomik mengganti file dengan mode-0600. Ini tidak melakukan apa pun (*no-op*) di luar supervisor saat tidak ada jalur laporan yang dikonfigurasi. Tidak ada heartbeat sehat otomatis. Tetapkan batas kesegaran (*freshness limit*) untuk mencakup pekerjaan aktual ditambah interval idle normalnya; laporan yang hilang, kedaluwarsa, rusak (*malformed*), atau bertanggal masa depan akan menggagalkan kesiapan.

Omnitron meneruskan `OMNITRON_HEALTH_FILE` (yang di-resolve terhadap `cwd` aplikasi) dan `OMNITRON_RUN_ID` baru ke setiap peluncuran klasik. Wrapper harus mewarisi variabel-variabel ini. Laporan dari peluncuran sebelumnya akan ditolak. Bahasa lain dapat memublikasikan kontrak JSON UTF-8 yang sama secara atomik:

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` adalah waktu Unix dalam milidetik saat penyelesaian; gunakan waktu aktual, bukan contoh ini. Laporan menerima 1–32 pemeriksaan bernama dan maksimal 64 KiB. Symlink dan file khusus ditolak. Kegagalan keseluruhan tidak dapat disembunyikan oleh pemeriksaan yang lolos. Worker bootstrap menggunakan hook kesehatan Titan alih-alih file heartbeat.

Pengukuran digerakkan oleh permintaan dari pembaca kesehatan (*health readers*). Pembacaan bersamaan berbagi satu probe; hasilnya di-cache selama `intervalMs` (default 5 detik). Konfigurasi atau peluncuran yang berubah akan membatalkan cache tersebut. Transisi status menghasilkan event log daemon `application.readiness.changed`. CLI `health`, probe `health-check` yang dideklarasikan, dan Console menggunakan pengukuran yang sama ini. Setelah menambahkan deklarasi heartbeat, restart worker-nya untuk menerima variabel saluran tersebut.

### Rilis yang tidak dapat diubah {#immutable-releases}

Operator dapat menambahkan kesiapan HTTP tanpa mengedit rilis yang terpasang. Pada `~/.omnitron/config.json` milik node, `applicationReadiness` memetakan nama aplikasi terkualifikasi persis ke kontrak probe yang sama. Sebagai contoh:

```json
{
  "applicationReadiness": {
    "project/production/service": {
      "probes": [{ "name": "service HTTP", "type": "http", "url": "http://127.0.0.1:4720/health", "expect": { "status": "ok" } }]
    }
  }
}
```

Gabungkan field ini ke dalam konfigurasi daemon yang ada; jangan ganti pengaturan lainnya. Restart daemon yang terkendali akan mengaktifkannya. Wildcard dan injeksi heartbeat ditolak. Ini merupakan cadangan (*fallback*) saat aplikasi tidak memiliki deklarasi kesiapan; deklarasi yang dimiliki aplikasi tetap diutamakan. Kesehatan domain native selalu dipertahankan. Rilis aplikasi baru harus mendeklarasikan kontraknya sendiri, sehingga cadangan operator ini dapat dihapus saat peluncuran normal.

## Status kontainer dan intensi stack {#container-state-and-stack-intent}

Indikator Docker membaca Docker dan registri stack lokal. Kontainer dari stack lokal yang diaktifkan atau sedang berjalan bersifat wajib: kontainer yang hilang atau berhenti akan menggagalkan kesehatan. Healthcheck dengan status unhealthy/starting tetap terlihat. Kontainer yang berhenti dengan bersih dari stack lokal yang diketahui nonaktif dilaporkan sebagai tidak aktif secara sengaja; healthcheck lama yang gagal tidak diperlakukan sebagai kegagalan saat ini. Ini tidak pernah memulai, menghapus, atau membuat ulang kontainer. Kontainer yang berhenti dan tidak tercantum dalam **inventaris reconciler saat ini** milik stack aktifnya dilaporkan sebagai *retired* (pensiun). Nama stack yang cocok saja tidak dapat membuktikan status *retired*. Kontainer *retired* yang masih berjalan tetap menjadi peringatan, dan kontainer wajib yang hilang tetap gagal.

Kepemilikan yang tidak diketahui adalah peringatan, bukan bukti bahwa kontainer tidak diperlukan. Konfigurasi yang belum dimuat, stack yang tidak terdaftar, dan pembacaan status yang diinginkan (*desired-state*) yang gagal tetap bersifat eksplisit. Periksa konfigurasi proyek, startup stack, dan log kontainer sebelum mengubah intensi. Ketidaktersediaan Docker menggagalkan indikator meskipun status reconciler yang di-cache mengklaim kesiapan. Semua alasan kegagalan yang terjadi bersamaan tetap dipertahankan.

## Kesiapan domain {#domain-readiness}

Status proses dan kesiapan menjawab pertanyaan yang berbeda. `online` berarti proses yang disupervisi sedang berjalan. Worker dengan event loop yang berfungsi masih bisa gagal menyimpan data atau menyelesaikan operasi bisnisnya.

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

Sebutkan dependensi atau stream yang gagal. Sertakan kode error yang stabil, kondisi yang teramati, dampak pada layanan, dan pemeriksaan berguna berikutnya. Kembalikan informasi ini di `checks[].message`; objek `details` privat tidak diteruskan sebagai pemeriksaan diagnostik. Daemon memberi awalan nama aplikasi/proses dan meneruskan pesan yang sama ke `omnitron health <app>` serta tampilan kesehatan aplikasi di Console.

- Uji keberhasilan pekerjaan dan kesegaran data (*freshness*), bukan konektivitas saja. Redis dapat menjawab `PING` sambil menolak penulisan karena OOM; kolektor dapat menerima event tanpa menyimpan satu pun di antaranya.
- Perhitungkan setiap stream yang diperlukan. Hasil yang hilang, siklus yang kedaluwarsa, dan jawaban yang tidak dapat dibaca tidak boleh menjadi sehat hanya karena daftar kosong atau status default.
- Pertahankan penilaian kegagalan worker saat mengadaptasi bentuk kesehatan yang lebih lama. Jangan mempromosikannya menjadi sehat hanya karena adaptor tidak dapat mengidentifikasi penyebabnya.
- Catat transisi kegagalan dan pemulihan dengan logger terstruktur Titan. Sertakan identitas sumber daya dan bukti, tekan polling sehat yang tidak berubah, serta hindari rahasia (*secrets*) dan payload permintaan mentah.
- Pulihkan status kesehatan hanya setelah pekerjaan yang diperlukan berhasil. Menghubungkan ulang suatu sumber dapat menyisakan jendela data yang tidak lengkap selama beberapa menit; pertahankan penjelasan tersebut hingga jendela data layak digunakan. Jangan menghapus bukti kegagalan atau mengarang data yang hilang.

Untuk menggabungkan pemeriksaan domain yang telah selesai ke dalam satu `AppHealthAnswer` tanpa mengulang probe (sambil tetap mempertahankan kegagalan non-kritis yang ditoleransi), gunakan `aggregateAppHealth(checks, { running, nonCritical })` yang diekspor dari `@omnitron-dev/omnitron/health`.

Untuk memverifikasi tabel, kolom, dan foreign key PostgreSQL yang diperlukan selama startup tanpa menarik runtime daemon Omnitron, impor pemeriksa skema mandiri dari `@omnitron-dev/omnitron/readiness` (diekspor ulang dari `@omnitron-dev/titan-database/readiness`):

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

Untuk eksperimen terdaftar, tempatkan adaptor diagnostik di luar artifak worker yang tidak dapat diubah. Verifikasi artifak yang disematkan (*pinned*) sebelum dan sesudah aktivasi, lalu restart hanya worker yang terdampak. Pemulihan operasional tidak boleh diam-diam membuat implementasi baru di bawah identitas eksperimen yang sudah ada.

## Awasi pemeliharaan dengan kontrak kesehatan yang sama {#supervise-maintenance-with-the-same-health-contract}

Deklarasikan pemeliharaan infrastruktur sebagai aplikasi ekosistem ketika pemeliharaan tersebut memerlukan siklus hidup yang independen. Gunakan Titan Scheduler untuk interval, pencegahan tumpang tindih, dan shutdown. Kembalikan pemeriksaan bernama melalui `onHealthCheck`, sehingga CLI dan Console melaporkan kebijakan yang sama, upaya terakhir yang selesai, kapasitas dependensi, dan tindakan pemulihan. Detak scheduler saja bukan bukti bahwa operasinya berhasil.

Untuk pipeline stream yang tahan lama (*durable*), kebijakan pembersihan yang aman memerlukan batas usia sekaligus pengakuan (*acknowledgement*) oleh setiap grup konsumen. Periksa posisi grup dan entri tertunda secara atomik bersamaan dengan penghapusan; batas yang dihitung oleh pengamatan sebelumnya bisa jadi sudah usang. Tolak pembersihan ketika konsumen jurnal yang diperlukan tidak ada. Batasi pekerjaan per siklus dan coba ulang dengan menghitung ulang batas setelah balasan yang hilang. Jadikan mode pengamatan sebagai default untuk komponen pemeliharaan yang dapat digunakan ulang; jadikan penghapusan aktif sebagai kebijakan deployment eksplisit.

Pemulihan kapasitas harus tetap dimungkinkan ketika penulisan normal ditolak. Misalnya, pemangkasan stream sebaris (*inline*) yang dilampirkan ke `XADD` tidak dapat membebaskan memori ketika Redis menolak seluruh penulisan dengan OOM. Uji pembersihan independen di bawah kegagalan aktual tersebut, serta entri tertunda, backlog yang belum dibaca, banyak konsumen, dan pembuatan konsumen di antara pengamatan dan eksekusi. Indikator kapasitas harus membaca anggaran penulisan dan mempertahankan kegagalan hingga pekerjaan yang berguna berlanjut kembali.

Catat transisi status dan ringkasan pekerjaan yang dibatasi, bukan setiap polling yang berhasil. Tampilkan mode hanya-pengamatan dan pembersihan yang terblokir sebagai kesiapan yang terdegradasi, beserta alasan data dipertahankan. Pisahkan pemeliharaan dari artefak aplikasi yang tidak dapat diubah (*immutable*) ketika perubahan kebijakan operasional tidak boleh mengubah implementasi eksperimen yang terdaftar. Dokumentasikan juga batas retensi produser itu sendiri; penjaga pemeliharaan tidak dapat menjanjikan jaminan yang lebih kuat daripada keseluruhan pipeline.

## Satu kontrak independen transport {#one-transport-independent-contract}

Impor dari `@omnitron-dev/omnitron/diagnostics`, atau dari `@omnitron-dev/titan/diagnostics` dalam aplikasi Titan mandiri.

- `DiagnosticFinding`: `id` yang stabil, tingkat keparahan (*severity*), judul, bukti, dan perbaikan opsional.
- `DiagnosticEvent`: sebuah temuan ditambah `eventId`, stempel waktu, sumber, status raised/resolved, serta pengidentifikasi korelasi/sumber daya opsional.
- `DiagnosticSink.deliver(event)`: mengembalikan tanda terima antrean/duplikat atau menolak.
- `describeError`: pemformatan penyebab bersarang yang dibatasi dan aman terhadap siklus (*cycle-safe*), termasuk `AggregateError` dan kode driver basis data. `describeError(error, 0, sensitiveValues)` juga menyensor nilai kredensial yang diberikan sebelum memotong pesan atau penyebab bersarang; gunakan ini ketika error subproses dapat menyertakan kredensial sebagai argumen posisional.
- `sanitizeDiagnostic`: memvalidasi kontrak, mengizinkan field (*allowlist*), menyensor bentuk kredensial umum, dan membatasi teks/bukti sebelum pengiriman.

Kirimkan hanya fakta operasional. Penyensoran kredensial adalah lapisan pertahanan, bukan izin untuk menyertakan body permintaan, data pribadi, literal SQL, atau metadata sembarangan. Stack mentah, header, dan objek payload tidak diteruskan oleh adaptor.

## Adaptor notifikasi Titan opsional {#optional-titan-notification-adapter}

Integrasi khusus messenger sengaja dipisahkan. Bridge universal menggunakan transport `titan-notifications` yang telah dikonfigurasi, antreannya, kebijakan coba ulang (*retry*), dan DLQ-nya. Ini tidak membuat mesin pengiriman yang bersaing dan tidak mengirim apa pun sampai dihubungkan dan dipanggil secara eksplisit.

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

Daftarkan konsumen sebelum memublikasikan. Pesan menggunakan tipe `operational.diagnostic` dan metadata `schemaVersion: 1`. Kanal default adalah `diagnostics.operational`; event critical/error meminta prioritas urgent/high. Deduplikasi menggunakan identitas event dan transisi dengan jendela transport 24 jam. Gunakan kembali identitas yang sama di seluruh percobaan ulang. Pengiriman di luar jendela tersebut dapat terduplikasi, dan penerima harus tetap idempoten. Tanda terima antrean hanya mengakui broker. Pengakuan konsumen, percobaan ulang, dan penanganan DLQ menentukan pengiriman berikutnya; tidak ada jaminan *exactly-once* ujung-ke-ujung yang diklaim.

`DiagnosticDeliveryError` berarti tidak ada konsumen atau publikasi belum dikonfirmasi. Satu stream yang gagal menolak seluruh *fan-out*, meskipun stream lain menerimanya. Coba ulang dengan identitas event yang sama: stream yang terkonfirmasi mendeduplikasi percobaan ulang tersebut, sementara stream yang gagal dapat menerimanya. Kegagalan Redis dan pengakuan yang tidak valid tidak pernah dihitung sebagai duplikat. Penyebab transport dipertahankan dengan penyensoran kredensial, termasuk observer error yang gagal bersamaan dengan publikasi. Hal ini memungkinkan produser tahan lama (*durable*) yang ada menyimpan catatan tertundanya hingga semua stream yang cocok mengakui event tersebut.

Kunci deduplikasi eksplisit mempertahankan tanda baca melalui pengodean persen (*percent encoding*). Saat melakukan peningkatan (*upgrade*), kunci yang sebelumnya diubah dengan substitusi garis bawah akan memulai jendela deduplikasi broker baru. Idempotensi konsumen harus mencakup percobaan ulang yang melintasi batas deployment tersebut.

## Hubungkan alert outbox Omnitron yang ada {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` mengonversi payload dari `monitoring.alertSink` ke dalam kontrak bersama. Panggil fungsi ini dari metode terekspos yang dikonfigurasi sebagai alert sink Anda. Fungsi ini mempertahankan identitas yang stabil di seluruh percobaan ulang dan menghasilkan identitas event firing/resolved yang terpisah.

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

Alert outbox saat ini mengirimkan transisi peringatan kritis ke sink yang dikonfigurasi. Adaptor ini tidak secara otomatis meneruskan semua baris log atau temuan runtime. Stempel waktunya mencatat penerimaan di adaptor; identitas peringatan asli tetap tersedia untuk korelasi. Perutean messenger, kredensial, kebijakan penerima, dan eskalasi adalah tanggung jawab konsumen untuk ditambahkan secara terpisah.

## Daftar periksa injeksi kegagalan {#failure-injection-checklist}

Uji akses yang ditolak, basis data yang tidak dapat dijangkau, kegagalan rollback, konsumen peringatan yang hilang, handler event yang ditolak, dan pemulihan setelah setiap kegagalan sementara. Periksa penyebab asli, status kesehatan, dan kode keluar, lalu verifikasi bahwa percobaan ulang tidak mengulangi efek yang sudah di-commit. [Jaminan migrasi](migrations.md) menjelaskan batas transaksi dan checksum yang digunakan oleh semua lapisan framework.


## Kehabisan penyimpanan dan kepemilikan eksekusi {#storage-exhaustion-and-execution-ownership}

Penulisan status latar belakang yang gagal langsung diamati dan dipertahankan oleh pemilik residen (*resident owner*). Hal itu tidak menjadi *unhandled promise rejection*. Snapshot pemilik melaporkan penulisan yang tertunda, jumlah penulisan yang gagal, dan error persistensi saat ini; `execution.state-persistence` menyediakan temuan yang sama di kesehatan CLI dan Console. Snapshot **penuh** atau pembersihan yang berhasil berikutnya dapat memulihkan ketahanan status saat ini. Hingga saat itu, pengosongan (*flush*) status pemilik akan menolak dan shutdown yang bersih tidak dapat disertifikasi.

Indikator kesehatan `log-sinks` melaporkan kegagalan tujuan backend dan celah byte. `execution.log-sinks` melaporkan bukti setara dari pemilik residen. Jurnal yang sehat terus menerima catatan ketika tujuan lain penuh. Penulisan berikutnya yang berhasil tidak menghapus byte sebelumnya yang belum dikonfirmasi atau terbuang, dan teks error transport kustom dikecualikan dari respons kesehatan. Periksa kapasitas sink dan jurnal yang dipertahankan sebelum membuat klaim kelengkapan historis.

Kode keluar backend nol saja tidak membuktikan shutdown platform yang disengaja. Ketika pemilik sudah tidak ada, supervisor memerlukan tanda terima `clean:true` yang cocok dengan PID pemilik yang diamati dan boot host saat ini sebelum keluar dengan status berhenti. Tanda terima yang kotor, hilang, atau usang membuat guardian tetap terblokir dengan alasan rekonsiliasi; guardian tidak pernah meluncurkan pemilik lain di atas proses aplikasi yang masih bertahan. Jika file status supervisor sendiri tidak dapat ditulis, status privatnya menyimpan kegagalan persistensi tersebut di memori.

Pada master terkelola dengan `storageRoots` virtual, `ControllerMetricsStorage` melindungi cadangan host dengan menunda penulisan metrik PostgreSQL di bawah batas cadangan `1/16` (sambil tetap menjaga pembersihan retensi tetap aktif) dan membatasi (*throttling*) pengukur periodik yang berulang (`sampledOut` vs `droppedSamples`; lihat [perlindungan cadangan virtual-host](./observability.md#virtual-host-reserve-protection)). Penjadwal batch tepercaya yang didukung oleh [`openStorageJournal`](./infrastructure.md#trusted-storage-jobs) memunculkan `StorageJournalFullError` (`reason: 'limit' | 'storage'`) ketika kuota jurnal atau batas slot tercapai, mengekspos `declineReady` dan `recoverCommitted` pada `TrustedJournal`, serta merekonsiliasi pengajuan yang terganggu melalui `reconcile(id)` pada handle `bindStorageJob(...)` tanpa menerbitkan reservasi baru.

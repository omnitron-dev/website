---
id: "id/omnitron/diagnostics"
slug: "/id/docs/omnitron/diagnostics"
title: "Diagnostik operasional"
description: "Menafsirkan temuan diagnostik, menelusuri buktinya, dan memverifikasi pemulihan di CLI atau Console."
locale: "id"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "c04f0109ec46f076"
---

# Diagnostik operasional {#operational-diagnostics}

Suatu diagnostik harus menyatakan apa yang gagal, apa yang diamati, dan apa yang dapat
memulihkan layanan. Omnitron menggunakan kontrak temuan yang sama di perintah,
kesehatan runtime, dan adaptor notifikasi. Penangkapan peristiwa tidak berarti
pemulihan, dan penerimaan oleh broker tidak berarti seseorang telah menerima pesan.

`doctor` memeriksa skema basis data internal secara lengkap, termasuk tabel
`metrics_samples` milik Titan. Pemeriksaan tipe pengujian normal memverifikasi bahwa
daftar tabel yang diperlukan mencakup tabel modul bawaan serta tabel milik Omnitron
sendiri. Tabel metrik yang hilang merupakan temuan basis data, bukan grafik kosong
yang sehat.

## Menyelidiki kegagalan {#investigate-a-failure}

```bash
omnitron --json health
omnitron --json doctor
omnitron logs omnitron -n 100
omnitron inspect project/stack/application
omnitron migrate status --daemon
```

Diagnostik node di Console menampilkan indikator kesehatan yang sama dengan CLI.
Indikator `runtime-diagnostics` mempertahankan kegagalan runtime yang belum terselesaikan.
Luaskan **Bukti dan pemulihan** untuk melihat penyebab, jumlah kemunculan, dan langkah
selanjutnya; tautan log tetap mempertahankan node yang dipilih. Beralih node akan
langsung menghapus pembacaan node sebelumnya. Dialog menampilkan status pemuatan
hingga node yang dipilih merespons, dan permintaan yang lebih lama tidak dapat
menimpa pemeriksaan yang lebih baru.

| Batas kegagalan | Bukti dan respons |
| --- | --- |
| Proses aplikasi | Titan mengklasifikasikan kesalahan operasional dan mengontrol penghentian; Omnitron mengawasi status proses dan menangkap log |
| Proses daemon | Penolakan yang tidak tertangani, pengecualian yang tidak tertangkap, dan kegagalan startup menghasilkan diagnostik terstruktur yang disamarkan |
| Pekerjaan terjadwal | Pembersihan sesi, metrik, evaluasi peringatan, heartbeat armada, rotasi log, dan replikasi mempertahankan status kegagalan hingga eksekusi berikutnya berhasil |
| Dependensi startup | Migrasi yang gagal, pendaftaran penjadwal yang hilang, telemetri, jejak, dan pemilihan pemimpin tetap terlihat pada status kesehatan |
| Basis data | Penolakan kueri, penyebab bersarang, kode driver, kegagalan transaksi/rollback, dan integritas migrasi tetap dapat dibedakan |
| Pengamat peristiwa | Kegagalan asinkron reguler dan wildcard sampai ke pemanggil; kegagalan pengamat siklus hidup notifikasi menurunkan status kesehatan tanpa mengirim ulang pesan yang sudah terkirim |
| Pengiriman peringatan | Outbox peringatan yang ada mempertahankan transisi yang tertunda dan mencatat kegagalan pengiriman, termasuk saat konsumen tidak tersedia |
| Transportasi notifikasi | Adaptor diagnostik membedakan antara antrean, duplikat, konsumen tidak tersedia, dan publikasi yang gagal |

Kesehatan runtime adalah proyeksi terbatas dari proses daemon ini, bukan penyimpanan
peristiwa persisten kedua. Proyeksi ini menyimpan paling banyak 100 kode diagnostik
aktif dan menghitung pengulangannya. Log daemon merupakan catatan persistennya.
Catatan yang tergusur dilaporkan sebagai cakupan proyeksi yang hilang; memulai ulang
akan menghapus status lokal proses, bukan lognya. Kegagalan yang tidak tertangani tidak
secara otomatis dinyatakan pulih. Tugas berkala hanya menghapus temuannya sendiri
setelah eksekusi berikutnya berhasil.

Batas stderr darurat menggunakan penulisan sinkron asli. Disk yang penuh, pipa
yang tertutup, atau deskriptor yang tidak dapat ditulisi tidak dapat memancarkan
kesalahan aliran yang tidak tertangani dan menghentikan pemiliknya saat sedang
melaporkan kegagalan lain. Penulisan yang gagal tetap mempertahankan jumlah,
kesalahan terakhir, dan stempel waktunya di kesehatan `runtime-diagnostics`, bahkan
setelah temuan aslinya terselesaikan. Catatan ini tetap berada dalam memori terbatas;
penyimpanan yang tidak tersedia berarti catatan tersebut tidak disimpan secara tahan
lama. Upaya keluaran berikutnya yang berhasil akan menghapus kesalahan keluaran saat
ini, sedangkan jumlah kegagalannya tetap dipertahankan. Kesehatan sink pencatat Titan
dan jurnal log persisten melaporkan kegagalan asinkron dan pengakuan commit mereka
sendiri; menerima panggilan log tidak membuktikan persistensi.

Pemantau proses mengamati pengecualian tanpa menggantikan kebijakan penghentian Titan.
Pengecualian fatal tidak menjadi aman hanya dengan mencatatnya ke log. Status sehat
juga tidak membuktikan kebenaran aplikasi: daftarkan pemeriksaan kesehatan domain dan
pantau cakupannya. Daemon lama tanpa indikator runtime akan muncul sebagai cakupan
yang belum diperiksa di `doctor`.

## Host yang berjalan dengan disk yang gagal {#host-storage-health}

*Tersedia mulai Omnitron 0.4.15.*

Server dapat tetap menjawab permintaan setelah kehilangan satu sisi dari cermin dua disk. Disk yang tersisa melayani pembacaan dan penulisan, tetapi kegagalan lain dapat membuat array menjadi offline. Grafik ruang kosong atau pemeriksaan kesehatan aplikasi yang berhasil tidak dapat memberi tahu Anda berapa banyak salinan data yang tersisa.

Setiap daemon Linux membaca inventaris penyimpanan kernelnya sendiri pada interval pemantauan. Aturan bawaan **Penyimpanan Linux terdegradasi** membuka peringatan kritis pada gangguan pertama yang terkonfirmasi. Untuk cermin RAID1, ketiga pengamatan ini dapat muncul dalam insiden yang sama.

| Pengamatan kernel | Interpretasi operator |
| --- | --- |
| `md0` melaporkan `degraded=1` dan satu dari dua anggota tersinkronisasi | Cermin telah kehilangan redundansi. |
| `nvme1` melaporkan `state=dead` | Linux tidak dapat lagi menggunakan pengontrol tersebut. |
| `nvme1n1` melaporkan `sectors=0` | Namespace saat ini tidak mengekspos kapasitas yang dapat digunakan. |

Buka **Peringatan** untuk mengidentifikasi node yang melapor. Dengan akses baca sistem, **Periksa penyimpanan** membawa Anda langsung ke tab **Penyimpanan** host tersebut. Gunakan `omnitron --json system --node <node-id>` untuk mendapatkan data yang sama melalui mesh terautentikasi. Gangguan kernel mengidentifikasi perangkat yang terdampak. Teknisi perangkat keras dapat menggunakan pengamatan tersebut untuk membedakan drive yang rusak dari masalah pada slot, pengontrol, atau catu daya.

Sampel yang berulang memperbarui insiden yang sama. Node yang terputus, perangkat yang tidak dapat dibaca, atau cermin yang masih dibangun ulang tidak dapat mengonfirmasi pemulihan. Setelah daemon mengamati pemulihan perangkat yang terdampak atau cermin terkaitnya, daemon mencatat transisi terselesaikan. Daemon asal mengirimkan transisi kritis melalui sink peringatan yang dikonfigurasi. Pengontrol menampilkan insiden tersebut saat node melakukan sinkronisasi. Perbarui pengontrol terlebih dahulu, diikuti oleh node yang dipantau. Daemon yang lebih lama dapat melaporkan ruang kosong tanpa melaporkan kesehatan perangkat keras.

## Proses, kesehatan, dan prasyarat mulai {#process-health-and-start-prerequisites}

`stack list`, `stack status`, dan Console menampilkan siklus hidup proses secara
terpisah dari kesehatan aplikasi. **Berjalan** berarti proses yang diharapkan teramati
online; ini tidak membuktikan pemeriksaan domainnya lolos. **Sehat**, **Peringatan
kesehatan**, **Tidak sehat**, dan **Kesehatan tidak diketahui** menjelaskan pemeriksaan
tersebut. Aplikasi yang dihentikan dengan sengaja memiliki status kesehatan **Tidak
berjalan**, bukan kegagalan probe yang dibuat-buat.

Detail stack mempertahankan aplikasi, node fisik, dan pemeriksaan yang gagal atau
berstatus peringatan. Replika yang sehat tidak dapat menyembunyikan replika yang tidak
teramati pada node lain. Pengukuran yang hilang dan pembacaan pemilik/node yang gagal
tetap berstatus tidak diketahui. Pembaca stack lokal yang bersamaan berbagi satu
pengamatan pemilik, dan proses yang digantikan selama pembacaan tersebut tidak dapat
mewarisi kesehatan proses sebelumnya. CLI dan Console menggunakan pembacaan yang sama
melalui `stackHealthReading` dan `healthLabel` dari `@omnitron-dev/omnitron/stack-reading`.

```typescript
import { stackHealthReading, healthLabel } from '@omnitron-dev/omnitron/stack-reading';

type StackHealthInput = Parameters<typeof stackHealthReading>[0];

export function formatStackHealth(observation?: StackHealthInput) {
  const reading = stackHealthReading(observation);
  return `${healthLabel(reading.status)}: ${reading.detail}`;
}
```

**Prasyarat mulai** (`stack diagnose`) adalah pemeriksaan awal hanya-baca yang terpisah:
ini menjelaskan apa yang akan dibutuhkan atau diubah saat memulai. Perintah ini tidak
memulai aplikasi dan tidak dapat memastikan kesehatan peluncuran di masa mendatang.

## Kepemilikan infrastruktur stack {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` dan diagnosis stack Console memeriksa
otoritas provisi sebelum memeriksa layanan yang disimpulkan. Untuk kepemilikan
infrastruktur `controller` dan `external`, **Kepemilikan infrastruktur** menjelaskan
siapa pemilik provisi/migrasi dan **Koneksi aplikasi** tetap berstatus **tidak diketahui**
hingga keterjangkauan endpoint, kredensial, dan skema benar-benar diperiksa.
Node tidak membuat basis data atau kontainer pengganti agar pembacaan tersebut menjadi
hijau. Deklarasi infrastruktur yang saling bertentangan atau pengikatan sumber
pengontrol yang hilang memblokir diagnosis dengan alasan konfigurasi. Lihat
[kepemilikan infrastruktur](./infrastructure.md#infrastructure-ownership).

## Koneksi RPC dan replikasi {#rpc-connection-and-replication}

Jalankan `omnitron node check <id>` atau buka **Node → Diagnostik**. Keduanya
menggunakan pembacaan koneksi yang sama. Aplikasi yang berjalan, mesin yang dapat
dijangkau melalui SSH, dan sesi RPC terautentikasi yang berfungsi merupakan pengamatan
yang terpisah.

Tampilan stack dan rilis melaporkan **Inventaris diamati** atau **Inventaris tidak
tersedia**. Kondisi kedua berarti pengontrol tidak dapat membaca kepemilikan aplikasi;
hal itu tidak membuktikan host atau transportasi sedang offline. Topologi mempertahankan
node tersebut sebagai **tidak diketahui**, dan `stack status` melaporkan inventarisnya
sebagai **tidak teramati**. Gunakan diagnostik node untuk membedakan kegagalan koneksi
dari pemilik proses yang tidak tersedia; replikasi dapat tetap aktif saat inventaris
aplikasi tidak tersedia.

| Pengamatan | Arti dan langkah selanjutnya |
| --- | --- |
| Terhubung langsung / melalui SSH | Heartbeat RPC terbaru dan kredensial layanan terverifikasi; periksa replikasi secara terpisah |
| Membuka / mengautentikasi | Pembentukan koneksi sedang berlangsung |
| Terputus / mencoba ulang | Baca kesalahan transportasi, kesalahan pembersihan, waktu percobaan ulang berikutnya, dan nomor percobaan |
| Heartbeat usang | Keterjangkauan saat ini tidak diketahui; ping lama yang berhasil bukanlah kesehatan saat ini |
| Mengejar ketertinggalan | Pengiriman aktif, tetapi entri tertunda terlama berusia setidaknya 60 detik |
| Pengiriman aktif, usia tidak tersedia | Node yang lebih lama melaporkan pengakuan tetapi tidak dapat membuktikan usia antrean; tingkatkan versinya untuk memverifikasi kelambatan |
| Replikasi tertinggal | Entri sedang menunggu dan tidak ada pengakuan yang tiba selama 60 detik |
| Replikasi gagal | Periksa kesalahan pembacaan, ingesti, atau pengakuan yang dilaporkan; entri dalam antrean tetap tertunda |
| Replikasi tidak diketahui | Tidak ada koneksi terautentikasi terbaru atau pembacaan replikasi baru yang tersedia |

Master biasanya melakukan pull setiap 15 detik. **Sinkron** berarti antrean kosong.
**Tetap mengikuti** memerlukan pengakuan terbaru sekaligus entri tertunda terlama
di bawah 60 detik. Pengakuan baru saja tidak dapat membuktikan hal ini: backlog lama
yang besar masih bisa dalam proses mengejar ketertinggalan. Node yang lebih lama tanpa
bukti usia antrean menampilkan **pengiriman aktif, usia antrean tidak tersedia**, bukan
status sinkronisasi hijau. Detail diagnostik mencakup `oldestPendingAgeMs`,
`lastSyncAgeMs` lokal node (untuk menghindari penyimpangan jam), dan
`deliveryRatePerSecond` selama jendela bergulir 60 detik, termasuk waktu diam. Hanya
baris yang baru diakui yang berkontribusi; pengakuan duplikat tidak menyegarkan
progres. Kegagalan pembacaan basis data merambat sebagai tidak tersedia, tidak pernah
sebagai antrean kosong. Bidang `connected` warisan milik slave merepresentasikan saluran
push opsionalnya dan bukan bukti tentang replikasi yang digerakkan oleh master.
Permintaan status yang gagal ditampilkan sebagai **tidak tersedia**, beserta alasannya.

Relai telemetri opsional memiliki pengamatan eksplisitnya sendiri, yang ditafsirkan
secara identik oleh CLI dan Console melalui `relayReading(data)` dari
`@omnitron-dev/omnitron/relay-reading`. Pengontrol yang menggunakan agregator basis
data lokal melaporkan **basis data lokal** tanpa memerlukan transportasi jarak jauh.
Relai yang berhenti, tujuan yang hilang, kegagalan transportasi, atau entri yang
dibuang tetap terlihat. Worker melaporkan **tidak berlaku** karena log dan metriknya
menggunakan outbox replikasi yang tahan lama; periksa bukti pengakuannya di atas. Ini
adalah balasan node yang eksplisit, bukan kesimpulan dari kesalahan layanan yang hilang.
Node yang lebih lama tanpa kontrak ini, autentikasi yang gagal, dan pembacaan yang
gagal tetap berstatus **tidak tersedia** beserta alasannya, tanpa penghitung
kehilangan-nol yang dibuat-buat.

```typescript
import { relayReading } from '@omnitron-dev/omnitron/relay-reading';

type NodeRelayStats = Parameters<typeof relayReading>[0];

export function summarizeRelay(stats: NodeRelayStats) {
  const view = relayReading(stats);
  return `[${view.state}] ${view.label} — ${view.detail}`;
}
```

Peristiwa pemutusan Netron dan kegagalan heartbeat memicu penyambungan ulang dengan
backoff dari 5 detik hingga 2 menit. Pembersihan peer dan terowongan SSH berjalan secara
independen dan memiliki batas waktu gabungan lima detik, sehingga penutupan yang macet
tidak dapat menonaktifkan percobaan ulang. Koneksi pengganti melakukan autentikasi
ulang. `authenticated` menjadi bernilai true hanya setelah peer tersebut menerima
kredensial layanan, dan diatur ulang saat terputus. Respons dari peer lama tidak dapat
menimpa statusnya atau mengakui pekerjaan baru. Operasi RPC tidak diputar ulang secara
implisit; hanya operasi idempoten yang secara eksplisit dapat dicoba ulang yang
memilih untuk dicoba ulang.

`OmnitronNodes.getMeshStatus()` mencakup `lastHeartbeat`, `lastError`,
`reconnectAt`, `reconnectAttempt`, `cleanupError`, `syncStatus`, `syncStatusAt`,
`lastSyncStatusError`, `lastPullError`, dan `lastPullAt`. Stempel waktu ini
menggambarkan pengamatan, bukan jaminan di antara polling. Console menyegarkan dialog
diagnostik yang terbuka setiap lima detik dan menjeda permintaan saat sedang
tersembunyi atau sibuk.

## Layanan klasik dan pekerjaan yang selesai {#classic-services-and-completed-work}

Aplikasi yang dijalankan melalui `script` mendeklarasikan `readiness` pada entri
ekosistemnya. Tanpanya, aplikasi tetap berstatus `degraded` dengan `readiness_not_configured`:
`online` saja tidak menetapkan kesiapan. Aplikasi bootstrap native menggunakan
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

Probe HTTP mensyaratkan status yang diharapkan (200 secara default), menolak pengalihan,
dan secara opsional mencocokkan field JSON tingkat atas secara persis. Ini memeriksa kontrak
yang dideklarasikan, bukan seluruh operasi bisnis. Gunakan `/` tanpa `expect` untuk frontend;
gunakan field domain untuk layanan. Respons dibatasi hingga 64 KiB; diagnostik
tidak pernah menyertakan isi respons atau string kueri URL. Kredensial URL ditolak.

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

Kegagalan harus mempublikasikan `unhealthy` beserta nama pemeriksaan yang gagal dan petunjuk pemulihan.
Laporan awal `degraded` dapat menjelaskan bahwa siklus pertama masih tertunda.
Tunggu setiap penulisan; helper mengganti file mode-0600 secara atomik. Ini merupakan no-op
di luar supervisor ketika tidak ada jalur laporan yang dikonfigurasi. Tidak ada heartbeat
sehat otomatis. Tetapkan batas kesegaran untuk mencakup pekerjaan aktual ditambah interval
diam normalnya; laporan yang hilang, kedaluwarsa, tidak valid, atau bertanda waktu masa depan akan menggagalkan kesiapan.

Omnitron meneruskan `OMNITRON_HEALTH_FILE` (diselesaikan terhadap `cwd` aplikasi)
dan `OMNITRON_RUN_ID` baru ke setiap peluncuran klasik. Wrapper harus mewarisi variabel
ini. Laporan dari peluncuran sebelumnya akan ditolak. Bahasa pemrograman lain dapat
mempublikasikan kontrak JSON UTF-8 yang sama secara atomik:

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` adalah waktu Unix dalam milidetik saat selesai; gunakan waktu aktual,
bukan contoh ini. Laporan menerima 1–32 pemeriksaan bernama dan maksimal 64 KiB. Symlink
dan file khusus ditolak. Kegagalan keseluruhan tidak dapat disembunyikan oleh pemeriksaan
yang lolos. Worker bootstrap menggunakan hook kesehatan Titan sebagai pengganti file heartbeat.

Pengukuran dipicu sesuai permintaan oleh pembaca kesehatan. Pembacaan bersamaan berbagi satu
probe; hasilnya di-cache selama `intervalMs` (default 5 detik). Perubahan
konfigurasi atau peluncuran akan membatalkan validitas cache tersebut. Transisi status menghasilkan
event log daemon `application.readiness.changed`. CLI `health`, probe `health-check` yang
dideklarasikan, dan Console menggunakan pengukuran yang sama ini. Setelah menambahkan deklarasi
heartbeat, mulai ulang worker-nya untuk menerima variabel saluran tersebut.

### Rilis imutabel {#immutable-releases}

Operator dapat menambahkan kesiapan HTTP tanpa mengedit rilis yang terpasang. Pada
`~/.omnitron/config.json` node, `applicationReadiness` memetakan nama aplikasi terkualifikasi persis
ke kontrak probe yang sama. Sebagai contoh:

```json
{
  "applicationReadiness": {
    "project/production/service": {
      "probes": [{ "name": "service HTTP", "type": "http", "url": "http://127.0.0.1:4720/health", "expect": { "status": "ok" } }]
    }
  }
}
```

Gabungkan field ini ke dalam konfigurasi daemon yang sudah ada; jangan mengganti pengaturan
lainnya. Mulai ulang daemon secara terkendali akan mengaktifkannya. Wildcard dan injeksi heartbeat
ditolak. Ini adalah fallback ketika aplikasi tidak memiliki deklarasi kesiapan;
deklarasi milik aplikasi lebih diutamakan. Kesehatan domain native
selalu dipertahankan. Rilis aplikasi baru harus mendeklarasikan kontraknya sendiri,
sehingga fallback operator ini dapat dihapus selama peluncuran normal.

## Status kontainer dan intensi stack {#container-state-and-stack-intent}

Indikator Docker membaca Docker dan registri stack lokal. Kontainer dari stack lokal
yang diaktifkan atau sedang berjalan bersifat wajib: kontainer yang hilang atau berhenti akan
menggagalkan pemeriksaan kesehatan. Pemeriksaan kesehatan yang tidak sehat/sedang memulai tetap terlihat. Kontainer
yang berhenti dengan bersih dari stack lokal yang diketahui nonaktif dilaporkan sebagai tidak aktif secara sengaja;
pemeriksaan kesehatan lamanya yang gagal tidak dianggap sebagai kegagalan saat ini. Ini tidak pernah
menjalankan, menghapus, atau membuat ulang kontainer. Kontainer berhenti yang tidak ada dalam
**inventaris reconciler saat ini** milik stack aktifnya dilaporkan sebagai dihentikan permanen. Kecocokan
nama stack saja tidak dapat membuktikan status dihentikan permanen tersebut. Kontainer yang sudah dihentikan permanen tetapi masih berjalan
tetap menjadi peringatan, dan kontainer wajib yang hilang tetap gagal.

Kepemilikan yang tidak diketahui adalah peringatan, bukan bukti bahwa kontainer tidak diperlukan.
Konfigurasi yang belum dimuat, stack yang tidak terdaftar, dan kegagalan pembacaan status yang diinginkan tetap
eksplisit. Periksa konfigurasi proyek, startup stack, dan log kontainer sebelum
mengubah intensi. Ketidaktersediaan Docker menggagalkan indikator meskipun status reconciler
yang di-cache mengklaim kesiapan. Semua alasan kegagalan yang terjadi bersamaan tetap dipertahankan.

## Kesiapan domain {#domain-readiness}

Status proses dan kesiapan menjawab pertanyaan yang berbeda. `online` berarti
proses yang diawasi sedang berjalan. Worker dengan event loop yang berfungsi masih bisa
tidak mampu melakukan commit data atau menyelesaikan operasi bisnisnya.

Implementasikan `hooks.onHealthCheck(app)` di dalam bootstrap dan kembalikan kontrak
publik `AppHealthAnswer`:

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

Sebutkan nama dependensi atau stream yang gagal. Sertakan kode kesalahan yang stabil, kondisi
yang teramati, dampak terhadap layanan, dan pemeriksaan berikutnya yang berguna. Kembalikan ini di
`checks[].message`; objek `details` privat tidak diteruskan sebagai pemeriksaan diagnostik.
Daemon menambahkan prefiks nama aplikasi/proses dan membawa pesan yang sama
ke `omnitron health <app>` serta tampilan kesehatan aplikasi di Console.

- Uji pekerjaan yang berhasil dan kesegarannya, bukan konektivitas saja. Redis dapat menjawab
  `PING` sambil menolak penulisan karena OOM; sebuah collector dapat menerima event tanpa
  melakukan commit satu pun di antaranya.
- Perhitungkan setiap stream yang diperlukan. Hasil yang hilang, siklus yang kedaluwarsa, dan jawaban
  yang tidak terbaca tidak boleh menjadi sehat melalui daftar kosong atau status default.
- Pertahankan penilaian kegagalan worker saat mengadaptasi bentuk kesehatan yang lebih lama. Jangan
  menaikkan statusnya hanya karena adapter tidak dapat mengidentifikasi penyebabnya.
- Catat transisi kegagalan dan pemulihan dengan logger terstruktur Titan. Sertakan
  identitas sumber daya dan bukti, tekan polling sehat yang tidak berubah, serta hindari
  rahasia dan payload permintaan mentah.
- Pulihkan status kesehatan hanya setelah pekerjaan yang diperlukan berhasil. Menghubungkan kembali sumber
  dapat meninggalkan jendela data yang tidak lengkap selama beberapa menit; pertahankan penjelasan tersebut
  hingga jendela tersebut dapat digunakan. Jangan menghapus bukti kegagalan atau mengarang data yang hilang.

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

Untuk eksperimen yang terdaftar, tempatkan adapter diagnostik di luar artefak worker
yang imutabel. Verifikasi artefak yang disematkan sebelum dan sesudah aktivasi, dan mulai ulang
hanya worker yang terdampak. Pemulihan operasional tidak boleh secara diam-diam membuat implementasi
baru di bawah identitas eksperimen yang sudah ada.

## Awasi pemeliharaan dengan kontrak kesehatan yang sama {#supervise-maintenance-with-the-same-health-contract}

Deklarasikan pemeliharaan infrastruktur sebagai aplikasi ekosistem ketika memerlukan
siklus hidup independen. Gunakan Titan Scheduler untuk interval, pencegahan tumpang tindih, dan
shutdown. Kembalikan pemeriksaan bernama melalui `onHealthCheck`, sehingga CLI dan Console
melaporkan kebijakan yang sama, upaya selesai terakhir, kapasitas dependensi, dan tindakan
pemulihan. Tick scheduler saja bukan bukti bahwa operasinya berhasil.

Untuk pipeline stream yang tahan lama, kebijakan pembersihan yang aman memerlukan batas usia
dan pengakuan oleh setiap grup konsumen. Periksa posisi grup dan entri tertunda
secara atomik bersama penghapusan; batas yang dihitung oleh pengamatan sebelumnya
bisa saja sudah usang. Tolak pembersihan ketika konsumen jurnal yang diperlukan
tidak ada. Batasi pekerjaan per siklus dan coba ulang dengan menghitung ulang batas setelah balasan
yang hilang. Atur komponen pemeliharaan yang dapat digunakan ulang ke mode observasi secara default; jadikan penghapusan
aktif sebagai kebijakan deployment eksplisit.

Pemulihan kapasitas harus tetap dimungkinkan ketika penulisan normal ditolak. Sebagai
contoh, pemangkasan stream inline yang terpasang pada `XADD` tidak dapat membebaskan memori ketika Redis
menolak seluruh penulisan dengan OOM. Uji pembersihan independen di bawah kegagalan aktual
tersebut, serta entri tertunda, backlog yang belum dibaca, banyak konsumen, dan
pembuatan konsumen di antara pengamatan dan eksekusi. Indikator kapasitas harus
membaca anggaran penulisan dan mempertahankan kegagalan hingga pekerjaan yang berguna berlanjut.

Catat transisi status dan ringkasan pekerjaan yang dibatasi, bukan setiap polling yang berhasil.
Tampilkan mode observasi saja dan pembersihan yang terblokir sebagai kesiapan yang menurun (`degraded`), beserta
alasan data dipertahankan. Pisahkan pemeliharaan dari artefak aplikasi imutabel
ketika perubahan kebijakan operasional tidak boleh mengubah implementasi terdaftar suatu
eksperimen. Dokumentasikan juga batas retensi milik produser itu sendiri;
penjaga pemeliharaan tidak dapat menjanjikan jaminan yang lebih kuat daripada keseluruhan pipeline.

## Satu kontrak independen transport {#one-transport-independent-contract}

Impor dari `@omnitron-dev/omnitron/diagnostics`, atau dari
`@omnitron-dev/titan/diagnostics` dalam aplikasi Titan mandiri.

- `DiagnosticFinding`: `id` yang stabil, tingkat keparahan, judul, bukti, dan perbaikan opsional.
- `DiagnosticEvent`: sebuah temuan ditambah `eventId`, stempel waktu, sumber, status
  muncul/terselesaikan, serta pengidentifikasi korelasi/sumber daya opsional.
- `DiagnosticSink.deliver(event)`: mengembalikan tanda terima antrean/duplikat atau menolak.
- `describeError`: pemformatan penyebab bersarang yang terbatas dan aman terhadap siklus, termasuk
  `AggregateError` dan kode driver basis data. `describeError(error, 0, sensitiveValues)`
  juga menyensor nilai kredensial yang diberikan sebelum memotong pesan atau penyebab bersarang;
  gunakan ini ketika kesalahan subproses dapat menyertakan kredensial sebagai argumen posisional.
- `sanitizeDiagnostic`: memvalidasi kontrak, memasukkan field ke daftar izin, menyensor bentuk
  kredensial umum, dan membatasi teks/bukti sebelum pengiriman.

Hanya kirimkan fakta operasional. Penyensoran kredensial adalah sebuah pertahanan, bukan izin
untuk menyertakan isi permintaan, data pribadi, literal SQL, atau metadata sembarang.
Stack mentah, header, dan objek payload tidak diteruskan oleh adapter.

## Adapter notifikasi Titan opsional {#optional-titan-notification-adapter}

Integrasi khusus messenger sengaja dipisahkan. Jembatan universal
menggunakan transport `titan-notifications` yang telah dikonfigurasi, antreannya, kebijakan coba ulang, dan
DLQ. Ini tidak membuat mesin pengiriman yang bersaing dan tidak mengirim apa pun hingga dihubungkan
dan dipanggil secara eksplisit.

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

Daftarkan konsumen sebelum mempublikasikan. Pesan menggunakan tipe
`operational.diagnostic` dan metadata `schemaVersion: 1`. Saluran default-nya adalah
`diagnostics.operational`; event kritis/kesalahan meminta prioritas mendesak/tinggi.
Deduplikasi menggunakan identitas event dan transisi dengan jendela transport 24 jam.
Gunakan kembali identitas yang sama di seluruh percobaan ulang. Pengiriman di luar jendela tersebut dapat
terduplikasi, dan penerima harus tetap idempoten. Tanda terima antrean hanya mengakui
broker. Pengakuan konsumen, percobaan ulang, dan penanganan DLQ menentukan
pengiriman berikutnya; tidak ada jaminan exactly-once ujung-ke-ujung yang diklaim.

`DiagnosticDeliveryError` berarti tidak ada konsumen atau publikasi yang belum dikonfirmasi.
Stream yang gagal menolak seluruh fan-out, meskipun stream lain menerimanya.
Coba ulang dengan identitas event yang sama: stream yang telah terkonfirmasi melakukan deduplikasi atas percobaan ulang tersebut,
sedangkan stream yang gagal dapat menerimanya. Kegagalan Redis dan pengakuan yang tidak valid
tidak pernah dihitung sebagai duplikat. Penyebab transport dipertahankan dengan penyensoran
kredensial, termasuk pengamat kesalahan yang gagal bersamaan dengan publikasi. Ini memungkinkan
produser tahan lama yang ada menyimpan catatan tertundanya hingga semua stream yang cocok
mengakui event tersebut.

Kunci deduplikasi eksplisit mempertahankan tanda baca melalui percent encoding.
Saat melakukan peningkatan versi, kunci yang sebelumnya diubah melalui substitusi garis bawah akan memulai
jendela deduplikasi broker baru. Idempotensi konsumen harus mencakup percobaan ulang yang melintasi
batas deployment tersebut.

## Hubungkan outbox peringatan Omnitron yang sudah ada {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` mengonversi payload
`monitoring.alertSink` ke dalam kontrak bersama. Panggil fungsi ini dari metode yang diekspos
dan dikonfigurasi sebagai alert sink Anda. Ini mempertahankan identitas yang stabil di seluruh percobaan ulang dan
menghasilkan identitas event pemicu/terselesaikan yang terpisah.

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

Outbox peringatan saat ini mengirimkan transisi peringatan kritis ke sink yang
dikonfigurasi. Adapter ini tidak secara otomatis meneruskan semua baris log atau temuan
runtime. Stempel waktunya mencatat penerimaan di adapter; identitas peringatan asli
tetap tersedia untuk korelasi. Perutean messenger, kredensial,
kebijakan penerima, dan eskalasi adalah tanggung jawab konsumen untuk ditambahkan secara terpisah.

## Daftar periksa injeksi kegagalan {#failure-injection-checklist}

Uji akses yang ditolak, basis data yang tidak dapat dijangkau, kegagalan rollback,
konsumen peringatan yang tidak ada, event handler yang ditolak, serta pemulihan
setelah setiap kegagalan sementara. Periksa penyebab awal, status kesehatan, dan
kode keluar, lalu verifikasi bahwa percobaan ulang tidak mengulangi efek yang
sudah di-commit. [Jaminan migrasi](migrations.md) menjelaskan batas transaksi
dan checksum yang digunakan oleh semua lapisan framework.


## Kehabisan penyimpanan dan kepemilikan eksekusi {#storage-exhaustion-and-execution-ownership}

Penulisan state di latar belakang yang gagal langsung teramati dan disimpan oleh
resident owner. Kegagalan tersebut tidak menjadi unhandled promise rejection.
Snapshot owner melaporkan penulisan yang tertunda, jumlah penulisan yang gagal,
serta error persistensi saat ini; `execution.state-persistence` menyediakan
temuan yang sama pada status kesehatan CLI dan Console. Snapshot **penuh** atau
pembersihan yang berhasil di kemudian hari dapat memulihkan durabilitas state
saat ini. Sebelum hal itu terjadi, flush state milik owner akan ditolak dan
shutdown bersih tidak dapat disertifikasi.

Indikator kesehatan `log-sinks` melaporkan kegagalan tujuan backend dan celah
byte. `execution.log-sinks` melaporkan bukti yang setara dari resident owner.
Jurnal yang sehat tetap menerima rekaman ketika tujuan lain penuh. Penulisan
berikutnya yang berhasil tidak menghapus byte yang sebelumnya belum terkonfirmasi
atau terbuang, dan teks error transport kustom tidak disertakan dalam respons
kesehatan. Periksa kapasitas sink dan jurnal yang tersimpan sebelum membuat
klaim kelengkapan historis.

Kode keluar backend bernilai nol saja tidak membuktikan bahwa platform dimatikan
secara sengaja. Ketika owner sudah tidak ada, supervisor memerlukan tanda terima
`clean:true` yang cocok dengan PID owner yang teramati dan boot host saat ini
sebelum keluar dengan status berhenti. Tanda terima yang kotor, hilang, atau
usang membuat guardian tetap tertahan dengan alasan rekonsiliasi; guardian tidak
pernah meluncurkan owner lain di atas proses aplikasi yang masih berjalan. Jika
berkas state milik supervisor sendiri tidak dapat ditulis, status privatnya
menyimpan kegagalan persistensi tersebut di memori.

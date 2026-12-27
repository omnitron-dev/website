---
id: "id/omnitron/diagnostics"
slug: "/id/docs/omnitron/diagnostics"
title: "Diagnostik operasional"
description: "Menafsirkan temuan diagnostik, menelusuri buktinya, serta memverifikasi pemulihan di CLI atau Console."
locale: "id"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "3325f5d51a32fb31"
---

# Diagnostik operasional {#operational-diagnostics}

Diagnostik harus menjelaskan apa yang gagal, apa yang diamati, dan apa yang dapat memulihkan layanan. Omnitron menggunakan kontrak temuan yang sama pada perintah, kesehatan runtime, dan adaptor notifikasi. Penangkapan peristiwa tidak berarti pemulihan, dan penerimaan oleh broker tidak berarti seseorang telah menerima pesan.

`doctor` memeriksa skema basis data internal secara lengkap, termasuk tabel `metrics_samples` milik Titan. Typecheck pengujian normal memverifikasi bahwa daftar tabel yang wajib ada mencakup tabel modul turunan sekaligus tabel milik Omnitron sendiri. Tabel metrik yang hilang merupakan temuan basis data, bukan grafik kosong yang sehat.

## Menyelidiki kegagalan {#investigate-a-failure}

```bash
omnitron --json health
omnitron --json doctor
omnitron logs omnitron -n 100
omnitron inspect project/stack/application
omnitron migrate status --daemon
```

Diagnostik node di Console menampilkan indikator kesehatan yang sama dengan CLI. Indikator `runtime-diagnostics` mempertahankan kegagalan runtime yang belum terselesaikan. Perluas **Bukti dan pemulihan** untuk melihat penyebab, jumlah kemunculan, dan langkah berikutnya; tautan log tetap mempertahankan node yang dipilih. Berpindah node langsung menghapus pembacaan node sebelumnya. Dialog menampilkan status memuat hingga node yang dipilih merespons, dan permintaan yang lebih lama tidak dapat menimpa pemeriksaan yang lebih baru.

| Batas kegagalan | Bukti dan respons |
| --- | --- |
| Proses aplikasi | Titan mengklasifikasikan kesalahan operasional dan mengendalikan penghentian; Omnitron mengawasi status proses dan menangkap log |
| Proses daemon | Penolakan yang tidak tertangani, pengecualian yang tidak tertangkap, dan kegagalan pengaktifan menghasilkan diagnostik terstruktur yang disunting |
| Pekerjaan terjadwal | Pembersihan sesi, metrik, evaluasi peringatan, detak jantung armada, rotasi log, dan replikasi mempertahankan status kegagalan hingga eksekusi berikutnya berhasil |
| Dependensi pengaktifan | Migrasi yang gagal, pendaftaran penjadwal yang hilang, telemetri, jejak, dan pemilihan pemimpin tetap terlihat pada status kesehatan |
| Basis data | Penolakan kueri, penyebab bersarang, kode driver, kegagalan transaksi/rollback, dan integritas migrasi tetap dapat dibedakan |
| Pengamat peristiwa | Kegagalan asinkron reguler dan wildcard mencapai pemanggil; kegagalan pengamat siklus hidup notifikasi menurunkan status kesehatan tanpa mengirim ulang pesan yang telah terkirim |
| Pengiriman peringatan | Outbox peringatan yang ada mempertahankan transisi tertunda dan mencatat kegagalan pengiriman, termasuk tidak adanya konsumen |
| Transport notifikasi | Adaptor diagnostik membedakan pesan dalam antrean, duplikat, konsumen tidak tersedia, dan publikasi yang gagal |

Kesehatan runtime merupakan proyeksi terbatas dari proses daemon ini, bukan penyimpanan peristiwa persisten kedua. Proyeksi ini menyimpan maksimal 100 kode diagnostik aktif dan menghitung pengulangannya. Log daemon adalah catatan persisten yang sesungguhnya. Catatan yang tergusur dilaporkan sebagai cakupan proyeksi yang hilang; memulai ulang proses akan menghapus status lokal proses, bukan log. Kegagalan yang tidak tertangani tidak secara otomatis dinyatakan pulih. Pekerjaan berkala hanya menghapus temuannya sendiri setelah eksekusi berikutnya berhasil.

Batas stderr darurat menggunakan penulisan sinkron native. Disk yang penuh, pipe yang tertutup, atau deskriptor yang tidak dapat ditulisi tidak dapat memicu kesalahan stream yang tidak tertangani dan menghentikan owner saat sedang melaporkan kegagalan lain. Penulisan yang gagal mempertahankan jumlah kegagalan, kesalahan terakhir, dan stempel waktu di kesehatan `runtime-diagnostics`, bahkan setelah temuan awal terselesaikan. Catatan ini tetap berada dalam memori terbatas; penyimpanan yang tidak tersedia berarti catatan tersebut tidak tersimpan secara tahan lama. Upaya keluaran berikutnya yang berhasil akan menghapus kesalahan keluaran saat ini, sementara jumlah kegagalan tetap dipertahankan. Kesehatan sink logger Titan dan jurnal log tahan lama melaporkan kegagalan asinkron dan pengakuan commit masing-masing; menerima panggilan log tidak membuktikan persistensi.

Pemantau proses mengamati pengecualian tanpa menggantikan kebijakan penghentian Titan. Pengecualian fatal tidak menjadi aman hanya dengan mencatatnya ke log. Status sehat juga tidak membuktikan kebenaran aplikasi: daftarkan pemeriksaan kesehatan domain dan pantau cakupannya. Daemon versi lama tanpa indikator runtime akan muncul sebagai cakupan yang belum diperiksa di `doctor`.

## Host yang berjalan dengan disk gagal {#host-storage-health}

*Tersedia mulai Omnitron 0.4.15.*

Sebuah server dapat terus menjawab permintaan setelah kehilangan satu sisi dari mirror dua disk. Disk yang tersisa melayani operasi baca dan tulis, tetapi kegagalan berikutnya dapat membuat array luring. Grafik ruang kosong atau pemeriksaan kesehatan aplikasi yang berhasil tidak dapat memberi tahu Anda berapa banyak salinan data yang masih tersisa.

Setiap daemon Linux membaca inventaris penyimpanan kernel miliknya sendiri pada setiap interval pemantauan. Aturan bawaan **Penyimpanan Linux terdegradasi** membuka peringatan kritis pada gangguan pertama yang terkonfirmasi. Untuk mirror RAID1, ketiga pengamatan berikut dapat muncul dalam insiden yang sama.

| Pengamatan kernel | Interpretasi operator |
| --- | --- |
| `md0` melaporkan `degraded=1` dan satu dari dua anggota sinkron | Mirror telah kehilangan redundansi. |
| `nvme1` melaporkan `state=dead` | Linux tidak dapat lagi menggunakan controller tersebut. |
| `nvme1n1` melaporkan `sectors=0` | Namespace saat ini tidak mengekspos kapasitas yang dapat digunakan. |

Buka **Peringatan** untuk mengidentifikasi node pelapor. Dengan akses baca sistem, **Periksa penyimpanan** membawa Anda langsung ke tab **Penyimpanan** host tersebut. Gunakan `omnitron --json system --node <node-id>` untuk mendapatkan data yang sama melalui mesh terautentikasi. Gangguan kernel mengidentifikasi perangkat yang terdampak. Teknisi perangkat keras dapat menggunakan pengamatan tersebut untuk membedakan drive yang gagal dari masalah pada slot, controller, atau catu daya.

Sampel berulang memperbarui insiden yang sama. Node yang terputus, perangkat yang tidak dapat dibaca, atau mirror yang masih membangun ulang tidak dapat mengonfirmasi pemulihan. Begitu daemon mengamati pemulihan perangkat yang terdampak atau mirror terkaitnya, daemon mencatat transisi terselesaikan. Daemon asal mengirimkan transisi kritis melalui sink peringatan yang dikonfigurasi. Controller menampilkan insiden tersebut saat node melakukan sinkronisasi. Perbarui controller terlebih dahulu, diikuti oleh node yang dipantau. Daemon versi lama dapat melaporkan ruang kosong tanpa melaporkan kesehatan perangkat keras.

## Proses, kesehatan, dan prasyarat mulai {#process-health-and-start-prerequisites}

`stack list`, `stack status`, dan Console menampilkan siklus hidup proses secara terpisah dari kesehatan aplikasi. **Berjalan** berarti proses yang diharapkan teramati daring; hal ini tidak membuktikan pemeriksaan domainnya lolos. **Sehat**, **Peringatan kesehatan**, **Tidak sehat**, dan **Kesehatan tidak diketahui** mendeskripsikan pemeriksaan tersebut. Aplikasi yang sengaja dihentikan memiliki status kesehatan **Tidak berjalan**, bukan kegagalan probe yang dibuat-buat.

Detail stack mempertahankan informasi aplikasi, node fisik, serta pemeriksaan yang gagal atau berstatus peringatan. Replika yang sehat tidak dapat menyembunyikan replika yang tidak teramati pada node lain. Pengukuran yang hilang dan pembacaan owner/node yang gagal tetap berstatus tidak diketahui. Pembaca stack lokal yang berjalan bersamaan berbagi satu pengamatan owner, dan proses yang digantikan selama pembacaan tersebut tidak dapat mewarisi status kesehatan proses sebelumnya. CLI dan Console menggunakan pembacaan yang sama.

**Prasyarat mulai** (`stack diagnose`) adalah pemeriksaan awal baca-saja yang terpisah: ia menjelaskan apa yang dibutuhkan atau diubah oleh proses memulai. Fitur ini tidak menjalankan aplikasi dan tidak dapat memastikan kesehatan peluncuran di masa mendatang.

## Kepemilikan infrastruktur stack {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` dan diagnosis stack Console memeriksa otoritas penyediaan sebelum memeriksa layanan yang disimpulkan. Untuk kepemilikan infrastruktur `controller` dan `external`, **Kepemilikan infrastruktur** menjelaskan siapa yang memiliki penyediaan/migrasi dan **Koneksi aplikasi** tetap **tidak diketahui** hingga keterjangkauan endpoint, kredensial, dan skema benar-benar diperiksa. Node tidak membuat basis data atau kontainer pengganti agar pembacaan tersebut menjadi hijau. Deklarasi infrastruktur yang bertentangan atau binding sumber controller yang hilang memblokir diagnosis dengan alasan konfigurasi. Lihat [kepemilikan infrastruktur](./infrastructure.md#infrastructure-ownership).

## Koneksi RPC dan replikasi {#rpc-connection-and-replication}

Jalankan `omnitron node check <id>` atau buka **Node → Diagnostik**. Keduanya menggunakan pembacaan koneksi yang sama. Aplikasi yang berjalan, mesin yang dapat dijangkau melalui SSH, dan sesi RPC terautentikasi yang berfungsi adalah pengamatan yang terpisah.

Tampilan stack dan rilis melaporkan **Inventaris teramati** atau **Inventaris tidak tersedia**. Status kedua berarti controller tidak dapat membaca kepemilikan aplikasi; hal itu tidak membuktikan host atau transport sedang luring. Topologi mempertahankan node tersebut sebagai **tidak diketahui**, dan `stack status` melaporkan inventarisnya sebagai **tidak teramati**. Gunakan diagnostik node untuk membedakan kegagalan koneksi dari owner proses yang tidak tersedia; replikasi dapat tetap aktif saat inventaris aplikasi tidak tersedia.

| Pengamatan | Arti dan langkah berikutnya |
| --- | --- |
| Terhubung langsung / melalui SSH | Detak jantung RPC terbaru dan kredensial layanan terverifikasi; periksa replikasi secara terpisah |
| Membuka / mengautentikasi | Pembentukan koneksi sedang berlangsung |
| Terputus / mencoba ulang | Baca kesalahan transport, kesalahan pembersihan, waktu coba ulang berikutnya, dan nomor percobaan |
| Detak jantung kedaluwarsa | Keterjangkauan saat ini tidak diketahui; ping lama yang berhasil bukanlah kesehatan saat ini |
| Mengejar ketertinggalan | Pengiriman aktif, tetapi entri tertunda terlama berusia setidaknya 60 detik |
| Pengiriman aktif, usia tidak tersedia | Node versi lama melaporkan pengakuan tetapi tidak dapat membuktikan usia antrean; tingkatkan versinya untuk memverifikasi kelambatan |
| Replikasi tertinggal | Entri sedang menunggu dan belum ada pengakuan yang tiba selama 60 detik |
| Replikasi gagal | Periksa kesalahan pembacaan, ingesti, atau pengakuan yang dilaporkan; entri dalam antrean tetap tertunda |
| Replikasi tidak diketahui | Tidak tersedia koneksi terautentikasi terbaru atau pembacaan replikasi yang segar |

Master biasanya melakukan pull setiap 15 detik. **Sinkron** berarti antrean kosong. **Tetap mengikuti** mensyaratkan baik pengakuan terbaru maupun entri tertunda terlama di bawah 60 detik. Pengakuan baru saja tidak cukup membuktikan hal ini: tumpukan lama yang besar masih bisa berada dalam status mengejar ketertinggalan. Node versi lama tanpa bukti usia antrean menampilkan **pengiriman aktif, usia antrean tidak tersedia**, alih-alih status sinkron berwarna hijau. Detail diagnostik mencakup `oldestPendingAgeMs`, `lastSyncAgeMs` lokal node (untuk menghindari pergeseran jam), dan `deliveryRatePerSecond` selama jendela bergulir 60 detik, termasuk waktu diam. Hanya baris yang baru diakui yang berkontribusi; pengakuan duplikat tidak memperbarui kemajuan. Kegagalan pembacaan basis data merambat sebagai tidak tersedia, tidak pernah sebagai antrean kosong. Kolom `connected` lawas milik slave mewakili saluran push opsionalnya dan bukan bukti tentang replikasi yang digerakkan master. Permintaan status yang gagal ditampilkan sebagai **tidak tersedia**, beserta alasannya.

Relai telemetri opsional memiliki pengamatan eksplisitnya sendiri. Controller yang menggunakan agregator basis data lokal melaporkan **basis data lokal** tanpa memerlukan transport jarak jauh. Relai yang berhenti, tujuan yang hilang, kegagalan transport, atau entri yang terbuang tetap terlihat. Worker melaporkan **tidak berlaku** karena log dan metriknya menggunakan outbox replikasi tahan lama; periksa bukti pengakuannya di atas. Ini adalah balasan eksplisit dari node, bukan kesimpulan dari kesalahan layanan yang hilang. Node versi lama tanpa kontrak ini, autentikasi yang gagal, dan pembacaan yang gagal tetap berstatus **tidak tersedia** beserta alasannya, tanpa penghitung tanpa-kehilangan yang dibuat-buat.

Peristiwa pemutusan Netron dan kegagalan detak jantung memicu koneksi ulang dengan backoff dari 5 detik hingga 2 menit. Pembersihan peer dan terowongan SSH berjalan secara independen dan memiliki batas waktu gabungan lima detik, sehingga penutupan yang macet tidak dapat menonaktifkan percobaan ulang. Koneksi pengganti melakukan autentikasi ulang. `authenticated` menjadi bernilai true hanya setelah peer tersebut menerima kredensial layanan, dan direset saat terputus. Respons dari peer lama tidak dapat menimpa statusnya atau mengakui pekerjaan baru. Operasi RPC tidak diputar ulang secara implisit; hanya operasi idempoten yang secara eksplisit dapat dicoba ulang yang mengikuti mekanisme coba ulang.

`OmnitronNodes.getMeshStatus()` menyertakan `lastHeartbeat`, `lastError`, `reconnectAt`, `reconnectAttempt`, `cleanupError`, `syncStatus`, `syncStatusAt`, `lastSyncStatusError`, `lastPullError`, dan `lastPullAt`. Stempel waktu ini mendeskripsikan pengamatan, bukan jaminan di antara polling. Console menyegarkan dialog diagnostik yang terbuka setiap lima detik dan menjeda permintaan saat dialog tersembunyi atau sibuk.

## Layanan klasik dan pekerjaan yang selesai {#classic-services-and-completed-work}

Aplikasi yang dijalankan melalui `script` mendeklarasikan `readiness` pada entri ekosistemnya. Tanpa deklarasi tersebut, statusnya tetap `degraded` dengan `readiness_not_configured`: status `online` saja tidak membuktikan kesiapan (*readiness*). Aplikasi bootstrap native menggunakan `hooks.onHealthCheck`; probe HTTP opsional dapat melengkapi penilaian tersebut.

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

Probe HTTP mengharuskan status yang diharapkan (secara default 200), menolak pengalihan (*redirect*), dan secara opsional mencocokkan field JSON tingkat atas secara persis. Ini memeriksa kontrak yang dideklarasikan, bukan seluruh operasi bisnis. Gunakan `/` tanpa `expect` untuk frontend; gunakan field domain untuk layanan. Respons dibatasi hingga 64 KiB; diagnostik tidak pernah menyertakan isi respons maupun string kueri URL. Kredensial URL ditolak.

Untuk worker latar belakang klasik, deklarasikan satu probe `heartbeat`:

```typescript
readiness: {
  probes: [{ name: 'delivery', type: 'heartbeat',
    file: '.local/health/delivery.json', maxAgeMs: 60_000 }],
}
```

Laporkan **setelah pekerjaan nyata selesai**, bukan berdasarkan timer yang terpisah dari pekerjaan tersebut:

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

Kegagalan harus memublikasikan `unhealthy` beserta pemeriksaan bernama yang gagal dan petunjuk pemulihan. Laporan awal `degraded` dapat menjelaskan bahwa siklus pertama masih tertunda. Lakukan `await` pada setiap penulisan; helper tersebut secara atomik mengganti file mode-0600. Ini bersifat no-op di luar supervisor saat tidak ada jalur laporan yang dikonfigurasi. Tidak ada heartbeat sehat otomatis. Atur batas kesegaran untuk mencakup pekerjaan aktual ditambah interval idle normalnya; laporan yang hilang, kedaluwarsa, rusak, atau bertanda waktu masa depan akan menggagalkan readiness.

Omnitron meneruskan `OMNITRON_HEALTH_FILE` (di-resolve terhadap `cwd` aplikasi) dan `OMNITRON_RUN_ID` baru ke setiap peluncuran klasik. Wrapper harus mewarisi variabel-variabel ini. Laporan dari peluncuran sebelumnya ditolak. Bahasa lain dapat secara atomik memublikasikan kontrak JSON UTF-8 yang sama:

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` adalah waktu Unix dalam milidetik saat penyelesaian; gunakan waktu sebenarnya, bukan contoh ini. Laporan menerima 1–32 pemeriksaan bernama dan paling banyak 64 KiB. Symlink dan file khusus ditolak. Kegagalan keseluruhan tidak dapat disembunyikan oleh pemeriksaan yang lolos. Worker bootstrap menggunakan hook kesehatan Titan alih-alih file heartbeat.

Pengukuran digerakkan oleh permintaan dari pembaca kesehatan. Pembacaan bersamaan berbagi satu probe; hasil di-cache selama `intervalMs` (default 5 detik). Perubahan konfigurasi atau peluncuran membatalkan cache tersebut. Transisi status menghasilkan event log daemon `application.readiness.changed`. CLI `health`, probe `health-check` yang dideklarasikan, dan Console menggunakan pengukuran yang sama. Setelah menambahkan deklarasi heartbeat, mulai ulang worker-nya agar menerima variabel channel tersebut.

### Rilis yang tidak dapat diubah {#immutable-releases}

Operator dapat menambahkan readiness HTTP tanpa mengedit rilis yang sudah terpasang. Di `~/.omnitron/config.json` milik node, `applicationReadiness` memetakan nama aplikasi terkualifikasi persis ke kontrak probe yang sama. Sebagai contoh:

```json
{
  "applicationReadiness": {
    "project/production/service": {
      "probes": [{ "name": "service HTTP", "type": "http", "url": "http://127.0.0.1:4720/health", "expect": { "status": "ok" } }]
    }
  }
}
```

Gabungkan field ini ke dalam konfigurasi daemon yang ada; jangan mengganti pengaturan lain. Restart daemon yang terkontrol akan mengaktifkannya. Wildcard dan injeksi heartbeat ditolak. Ini adalah fallback ketika aplikasi tidak memiliki deklarasi readiness; deklarasi milik aplikasi tetap diutamakan. Kesehatan domain native selalu dipertahankan. Rilis aplikasi baru sebaiknya mendeklarasikan kontraknya sendiri, sehingga fallback operator ini dapat dihapus saat rollout normal.

## Status kontainer dan maksud stack {#container-state-and-stack-intent}

Indikator Docker membaca Docker dan registri stack lokal. Kontainer dari stack lokal yang diaktifkan atau sedang berjalan bersifat wajib: kontainer yang hilang atau berhenti akan menggagalkan kesehatan. Pemeriksaan kesehatan yang `unhealthy`/`starting` tetap terlihat. Kontainer yang berhenti secara bersih dari stack lokal yang diketahui dinonaktifkan dilaporkan sebagai tidak aktif secara sengaja; pemeriksaan kesehatannya yang gagal sebelumnya tidak dianggap sebagai kegagalan saat ini. Ini tidak pernah memulai, menghapus, atau membuat ulang kontainer. Kontainer yang berhenti dan tidak tercantum dalam **inventaris reconciler saat ini** milik stack aktifnya dilaporkan sebagai *retired* (dipensiunkan). Kecocokan nama stack saja tidak dapat membuktikan status *retired*. Kontainer *retired* yang masih berjalan tetap menjadi peringatan, dan kontainer wajib yang hilang tetap gagal.

Kepemilikan yang tidak diketahui adalah peringatan, bukan bukti bahwa kontainer tidak diperlukan. Konfigurasi yang belum dimuat, stack yang tidak terdaftar, dan pembacaan *desired-state* yang gagal tetap ditampilkan secara eksplisit. Periksa konfigurasi proyek, startup stack, dan log kontainer sebelum mengubah maksud (*intent*). Ketidaktersediaan Docker menggagalkan indikator meskipun state reconciler yang di-cache mengklaim kesiapan. Semua alasan kegagalan yang terjadi bersamaan tetap dipertahankan.

## Kesiapan domain {#domain-readiness}

Status proses dan kesiapan menjawab pertanyaan yang berbeda. `online` berarti proses yang diawasi sedang berjalan. Worker dengan event loop yang berfungsi masih bisa gagal melakukan commit data atau menyelesaikan operasi bisnisnya.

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

Sebutkan dependensi atau stream yang gagal. Sertakan kode error yang stabil, kondisi yang teramati, dampak pada layanan, dan pemeriksaan berguna berikutnya. Kembalikan informasi ini dalam `checks[].message`; objek `details` privat tidak diteruskan sebagai pemeriksaan diagnostik. Daemon memberi awalan nama aplikasi/proses dan meneruskan pesan yang sama ke `omnitron health <app>` serta tampilan kesehatan aplikasi di Console.

- Uji pekerjaan yang berhasil dan kesegarannya, bukan sekadar konektivitas. Redis dapat menjawab `PING` sementara menolak penulisan dengan OOM; sebuah collector dapat menerima event tanpa melakukan commit terhadap satu pun event tersebut.
- Perhitungkan setiap stream yang diperlukan. Hasil yang hilang, siklus yang kedaluwarsa, dan jawaban yang tidak terbaca tidak boleh menjadi sehat melalui daftar kosong atau status default.
- Pertahankan vonis kegagalan worker saat mengadaptasi bentuk kesehatan yang lebih lama. Jangan mempromosikannya menjadi sehat hanya karena adapter tidak dapat mengidentifikasi penyebabnya.
- Catat transisi kegagalan dan pemulihan dengan logger terstruktur Titan. Sertakan identitas sumber daya dan bukti, tekan polling sehat yang tidak berubah, serta hindari rahasia dan payload permintaan mentah.
- Pulihkan status kesehatan hanya setelah pekerjaan yang diperlukan berhasil. Menyambungkan ulang sumber data dapat meninggalkan jendela data tidak lengkap selama beberapa menit; pertahankan penjelasan tersebut hingga jendela data dapat digunakan. Jangan menghapus bukti kegagalan atau mengarang data yang hilang.

Untuk eksperimen terdaftar, tempatkan adapter diagnostik di luar artefak worker yang tidak dapat diubah. Verifikasi artefak yang disematkan (*pinned*) sebelum dan sesudah aktivasi, dan mulai ulang hanya worker yang terdampak. Pemulihan operasional tidak boleh diam-diam membuat implementasi baru di bawah identitas eksperimen yang ada.

## Awasi pemeliharaan dengan kontrak kesehatan yang sama {#supervise-maintenance-with-the-same-health-contract}

Deklarasikan pemeliharaan infrastruktur sebagai aplikasi ekosistem ketika membutuhkan siklus hidup independen. Gunakan Titan Scheduler untuk interval, pencegahan tumpang tindih, dan shutdown. Kembalikan pemeriksaan bernama melalui `onHealthCheck`, sehingga CLI dan Console melaporkan kebijakan yang sama, percobaan selesai terakhir, kapasitas dependensi, dan tindakan pemulihan. Detak scheduler saja bukan bukti bahwa operasinya berhasil.

Untuk pipeline stream yang tahan lama (*durable*), kebijakan pembersihan yang aman memerlukan batas usia sekaligus pengakuan (*acknowledgement*) dari setiap grup konsumen. Periksa posisi grup dan entri tertunda secara atomik bersama penghapusan; batas yang dihitung oleh pengamatan sebelumnya bisa jadi sudah kedaluwarsa. Tolak pembersihan ketika konsumen jurnal yang diperlukan tidak ada. Batasi pekerjaan per siklus dan coba lagi dengan menghitung ulang batas setelah balasan yang hilang. Tetapkan mode pengamatan sebagai default untuk komponen pemeliharaan yang dapat digunakan ulang; jadikan penghapusan aktif sebagai kebijakan deployment eksplisit.

Pemulihan kapasitas harus tetap dimungkinkan saat penulisan normal ditolak. Sebagai contoh, pemangkasan stream inline yang melekat pada `XADD` tidak dapat membebaskan memori saat Redis menolak seluruh penulisan dengan OOM. Uji pembersihan independen di bawah kegagalan aktual tersebut, serta pada entri tertunda, backlog yang belum terbaca, banyak konsumen, dan pembuatan konsumen di antara pengamatan dan eksekusi. Indikator kapasitas harus membaca anggaran penulisan dan mempertahankan kegagalan hingga pekerjaan yang berguna kembali berjalan.

Catat transisi status dan ringkasan pekerjaan yang dibatasi, bukan setiap polling yang berhasil. Tampilkan mode khusus pengamatan dan pembersihan yang terblokir sebagai kesiapan `degraded`, beserta alasan data dipertahankan. Pisahkan pemeliharaan dari artefak aplikasi yang tidak dapat diubah ketika mengubah kebijakan operasional tidak boleh mengubah implementasi terdaftar suatu eksperimen. Dokumentasikan juga batas retensi milik produser; penjaga pemeliharaan tidak dapat menjanjikan jaminan yang lebih kuat daripada keseluruhan pipeline.

## Satu kontrak independen-transpor {#one-transport-independent-contract}

Impor dari `@omnitron-dev/omnitron/diagnostics`, atau dari `@omnitron-dev/titan/diagnostics` pada aplikasi Titan mandiri.

- `DiagnosticFinding`: `id` yang stabil, tingkat keparahan, judul, bukti, dan pemulihan opsional.
- `DiagnosticEvent`: temuan ditambah `eventId`, timestamp, sumber, status raised/resolved, serta pengenal korelasi/sumber daya opsional.
- `DiagnosticSink.deliver(event)`: mengembalikan tanda terima antrean/duplikat atau menolak.
- `describeError`: pemformatan penyebab bersarang yang dibatasi dan aman terhadap siklus, termasuk `AggregateError` dan kode driver basis data. `describeError(error, 0, sensitiveValues)` juga menyensor nilai kredensial yang diberikan sebelum memotong pesan atau penyebab bersarang; gunakan ini ketika error subproses dapat menyertakan kredensial sebagai argumen posisional.
- `sanitizeDiagnostic`: memvalidasi kontrak, melakukan allowlist pada field, menyensor bentuk kredensial umum, dan membatasi teks/bukti sebelum pengiriman.

Kirimkan hanya fakta operasional. Penyensoran kredensial adalah lapisan pertahanan, bukan izin untuk menyertakan isi permintaan, data pribadi, literal SQL, atau metadata sembarang. Stack mentah, header, dan objek payload tidak diteruskan oleh adapter.

## Adapter notifikasi Titan opsional {#optional-titan-notification-adapter}

Integrasi khusus messenger sengaja dipisahkan. Jembatan universal ini menggunakan transpor `titan-notifications` yang telah dikonfigurasi, antreannya, kebijakan coba ulang (*retry*), dan DLQ-nya. Adapter ini tidak membuat mesin pengiriman yang bersaing dan tidak mengirim apa pun hingga dihubungkan dan dipanggil secara eksplisit.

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

Daftarkan konsumen sebelum memublikasikan. Pesan menggunakan tipe `operational.diagnostic` dan metadata `schemaVersion: 1`. Channel default-nya adalah `diagnostics.operational`; event kritis/error meminta prioritas urgent/high. Deduplikasi menggunakan identitas event dan transisi dengan jendela transpor 24 jam. Gunakan kembali identitas yang sama di seluruh percobaan ulang. Pengiriman di luar jendela tersebut dapat terduplikasi, dan penerima harus tetap idempoten. Tanda terima antrean hanya mengakui broker. Pengakuan konsumen, percobaan ulang, dan penanganan DLQ menentukan pengiriman berikutnya; tidak ada jaminan *exactly-once* end-to-end yang diklaim.

`DiagnosticDeliveryError` berarti tidak ada konsumen atau publikasi tidak terkonfirmasi. Stream yang gagal akan menolak seluruh *fan-out*, meskipun stream lain menerimanya. Coba lagi dengan identitas event yang sama: stream yang sudah terkonfirmasi akan mendeduplikasi percobaan ulang, sementara stream yang gagal dapat menerimanya. Kegagalan Redis dan pengakuan yang tidak valid tidak pernah dihitung sebagai duplikat. Penyebab transpor dipertahankan dengan penyensoran kredensial, termasuk saat error observer gagal bersamaan dengan publikasi. Hal ini memungkinkan produser *durable* yang ada mempertahankan catatan tertundanya hingga semua stream yang cocok mengakui event tersebut.

Kunci deduplikasi eksplisit mempertahankan tanda baca melalui *percent encoding*. Saat melakukan upgrade, kunci yang sebelumnya diubah oleh substitusi garis bawah akan memulai jendela deduplikasi broker baru. Idempotensi konsumen harus mencakup percobaan ulang yang melintasi batas deployment tersebut.

## Hubungkan outbox peringatan Omnitron yang ada {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` mengonversi payload dari `monitoring.alertSink` menjadi kontrak bersama. Panggil fungsi ini dari metode terekspos yang dikonfigurasi sebagai alert sink Anda. Fungsi ini mempertahankan identitas yang stabil di seluruh percobaan ulang dan menghasilkan identitas event firing/resolved yang terpisah.

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

Outbox peringatan saat ini mengirimkan transisi peringatan kritis ke sink yang dikonfigurasi. Adapter ini tidak secara otomatis meneruskan semua baris log atau temuan runtime. Timestamp-nya mencatat penerimaan pada adapter; identitas peringatan asli tetap tersedia untuk korelasi. Perutean messenger, kredensial, kebijakan penerima, dan eskalasi adalah tanggung jawab konsumen untuk ditambahkan secara terpisah.

## Daftar periksa injeksi kegagalan {#failure-injection-checklist}

Uji akses yang ditolak, basis data yang tidak dapat dijangkau, kegagalan rollback,
konsumen peringatan yang tidak ada, event handler yang ditolak, dan pemulihan
setelah setiap kegagalan sementara. Periksa penyebab asli, status kesehatan, dan
kode keluar, lalu verifikasi bahwa percobaan ulang tidak mengulangi efek yang
sudah di-commit. [Jaminan migrasi](migrations.md) menjelaskan batas transaksi
dan checksum yang digunakan oleh semua lapisan framework.


## Kehabisan penyimpanan dan kepemilikan eksekusi {#storage-exhaustion-and-execution-ownership}

Penulisan state latar belakang yang gagal langsung teramati dan dipertahankan
oleh pemilik residen. Kegagalan tersebut tidak menjadi unhandled promise
rejection. Snapshot pemilik melaporkan penulisan yang tertunda, jumlah
penulisan yang gagal, dan error persistensi saat ini;
`execution.state-persistence` menyediakan temuan yang sama pada status
kesehatan di CLI dan Console. Snapshot **penuh** atau pembersihan yang berhasil
setelahnya dapat memulihkan durabilitas state saat ini. Sebelum itu terjadi,
flush state pemilik akan ditolak dan shutdown bersih tidak dapat disertifikasi.

Indikator kesehatan `log-sinks` melaporkan kegagalan tujuan backend dan celah
byte. `execution.log-sinks` melaporkan bukti setara dari pemilik residen.
Jurnal yang sehat tetap menerima rekaman ketika tujuan lain penuh. Penulisan
berikutnya yang berhasil tidak menghapus byte sebelumnya yang belum
terkonfirmasi atau terbuang, dan teks error transport kustom dikecualikan dari
respons kesehatan. Periksa kapasitas sink dan jurnal yang dipertahankan sebelum
membuat klaim kelengkapan historis.

Kode keluar backend nol saja tidak membuktikan shutdown platform yang disengaja.
Saat pemilik sudah tidak ada, supervisor memerlukan tanda terima `clean:true`
yang cocok dengan PID pemilik yang diamati dan boot host saat ini sebelum keluar
sebagai terhenti. Tanda terima yang kotor, hilang, atau usang membuat guardian
tetap terblokir dengan alasan rekonsiliasi; guardian tidak pernah meluncurkan
pemilik lain di atas proses aplikasi yang masih berjalan. Jika file state milik
supervisor sendiri tidak dapat ditulis, status privatnya tetap menyimpan
kegagalan persistensi tersebut di memori.

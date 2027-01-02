---
id: "id/omnitron/automation"
slug: "/id/docs/omnitron/automation"
title: "Otomasi Xec"
description: "Buat, tinjau, jalankan, dan periksa pipeline Xec berbatas melalui Console dan CLI."
locale: "id"
canonicalId: "omnitron/automation"
canonicalSha256: "680332c5fa682141"
---

# Otomasi Xec {#xec-automation}

Gunakan **Pipelines** di Console untuk membuat otomasi, meninjau sumber dan targetnya, menjalankannya dengan parameter, serta memeriksa setiap langkah. Definisi dimiliki oleh daemon. Sejak versi 0.4.13, memilih proyek atau stack akan menampilkan definisi yang langkah rilis atau deployment-nya menargetkan proyek atau stack tersebut. Eksekusi menggunakan target yang ditangkap saat admisi. Workspace Omnitron mencakup definisi khusus shell dan eksekusi lama tanpa target yang tercatat. Backend memeriksa otorisasi operator pada setiap operasi. CLI memanggil layanan `OmnitronPipelines` yang sama. Omnitron memegang otoritas, status eksekusi persisten, dan presentasi; `@xec-sh/ops` mengelola graf eksekusi, percobaan ulang, dan pembatalan; `@xec-sh/core` mengelola eksekusi proses lokal dan SSH.

Eksekutor ini ditujukan bagi administrator tepercaya. Proses anak yang terpisah mencegah skrip memblokir event loop JavaScript daemon, tetapi **tidak** mengisolasi hak akses sistem berkas, jaringan, atau sistem operasinya. Jangan berikan soket daemon lokal atau eksekutor ini kepada agen yang tidak tepercaya. Lihat [desain integrasi agen](./agents.md).

Di Omnitron 0.4.15, editor dependensi Console memungkinkan Anda menghubungkan langkah-langkah pipeline dan meninjau pendahulunya menggunakan papan ketik. Editor ini menyimpan tepi `dependsOn` yang sama dengan yang dibaca CLI, dan server memeriksa graf tersebut sebelum disimpan. Kriteria penerimaan untuk operasi alur kerja tambahan dan penantian tahan lama terdapat pada [kontrak runtime alur kerja](./workflow-runtime.md).

Untuk event ruang disk, ambang batas, notifikasi lokal, dan penyerahan tugas ke anggota Studio, buka **Flows**. Sebuah flow dapat meminta peninjauan atau memulai pipeline khusus rilis yang sudah disetujui. [Alur event](./flows.md)

## Otomasi pertama {#first-automation}

Simpan ini sebagai `inspect.json`, lalu ganti direktori kerja dengan direktori proyek yang sudah ada:

```json
{
  "name": "inspect-runtime",
  "description": "Inspect a runtime before planning a change",
  "steps": [
    {
      "name": "runtime",
      "kind": "xec",
      "cwd": "/srv/projects/example",
      "timeout": 30000,
      "run": "const label: string = String(params.label ?? 'runtime'); console.log(label); await $target`node --version`;"
    }
  ]
}
```

```bash
omnitron pipeline check inspect.json
omnitron pipeline save inspect.json
omnitron pipeline list
omnitron pipeline show <pipeline-id>
omnitron pipeline run <pipeline-id> --params-file parameters.json
omnitron pipeline status <run-id> --output
omnitron pipeline status <run-id> --json [--shell-receipt [sha256]]
omnitron pipeline cancel <run-id>
```

Perintah pipeline khusus tambahan mencakup
`omnitron pipeline physical-restore <verifyRunId> <project> <stack>` dan
`omnitron pipeline qualify-recovery <verifier> <input>` untuk verifikasi cadangan
dan kualifikasi pemulihan migrasi.

`parameters.json` berisi objek JSON, misalnya `{"label":"candidate"}`. Simpan file parameter privat di luar kontrol versi. Nilai parameter dikirim sebagai data dan ditampilkan sebagai `[provided]` dalam riwayat eksekusi. Hal ini tidak membuat pencetakan atau penyalinan rahasia secara sengaja menjadi aman.

Setiap perintah pipeline mendukung flag global `--json` atau `OMNITRON_OUTPUT=json`. Permintaan yang berhasil mengeluarkan satu objek `{ok: true, data: ...}` ke stdout; kegagalan permintaan mengeluarkan `{ok: false, error: ...}` ke stderr. Permintaan status untuk eksekusi yang gagal, dibatalkan, atau terputus tetap mengembalikan catatannya, dengan kode keluar 1.

Untuk memperbarui otomasi yang sudah ada tanpa mengganti identitas atau riwayat eksekusinya, tinjau terlebih dahulu definisi dan `revision`-nya di `omnitron --json pipeline list`, lalu jalankan:

```bash
omnitron pipeline save inspect.json --id <pipeline-id> --expected-revision <reviewed-sha256>
```

Pembaruan membandingkan revisi tersebut di dalam transaksi basis data. Jika editor lain mengubah definisi tersebut, penyimpanan gagal tanpa menimpa pekerjaan mereka. Console mengirimkan revisi yang dimuat saat editor dibuka dan mempertahankan draf Anda ketika terjadi konflik. Buka kembali definisi saat ini dan rekonsiliasikan kedua suntingan sebelum menyimpan lagi. Utamakan penggunaan ID ketika nama bersifat ambigu.

## Permintaan tahan lama {#durable-requests}

**Tersedia mulai Omnitron 0.4.13.**
Perbarui controller beserta kliennya secara bersamaan sebelum menggunakan perintah ini.
Klien baru memerlukan `prepareRun` dan `startRun`; klien tidak akan secara diam-diam
beralih ke endpoint eksekusi non-idempoten milik daemon yang lebih lama.

```bash
omnitron pipeline run <pipeline-id> --prepare --run-id <uuid-v4> --params-file parameters.json --json
omnitron pipeline start <run-id> --expected-digest <review-digest> --params-file parameters.json
omnitron pipeline status <run-id> --json
```

Gunakan `omnitron pipeline start` untuk mengadmisikan permintaan yang tersimpan. Buat dan simpan
UUID sebelum pengiriman. Persiapan menyimpan satu permintaan dalam status
`awaiting-review`, yang terikat pada revisi definisi dan komitmen berkunci privat
terhadap parameternya. Tahap ini tidak menjalankan perintah apa pun dan tidak memakai worker. Baca
`review.digest` dari catatan tersebut, tinjau definisinya, lalu mulai ID yang sama
dengan digest tersebut dan parameter yang sama. Nilai parameter diberikan ulang;
nilai tersebut tidak disalin ke dalam catatan admisi. Administrator lain dapat menyetujuinya;
tanda terima membedakan `triggeredBy` dari `startedBy`.

Console menggunakan urutan yang sama: **Run → Prepare request → Run automation**.
Menutup dialog akan tetap menyimpan permintaan yang tertunda di riwayat. Buka kembali dengan
**Review request**, atau batalkan tanpa memulai pekerjaan. MCP mengekspos operasi
`pipeline.prepare`, `pipeline.start`, dan `pipeline.status` yang sama. Semua ini
tetap merupakan alat administratif, bukan sandbox untuk agen yang tidak tepercaya.

Pembaruan basis data bersyarat mengklaim permintaan satu kali saja. Jika balasan hilang, kueri
ID-nya atau ulangi `start` dengan digest dan parameter yang sama. Tanda terima yang
selesai tetap dapat dipulihkan setelah daemon dimulai ulang. Mengulangi permintaan dengan
pipeline, revisi, atau set parameter lain akan ditolak. Definisi yang disunting
membatalkan tinjauan yang belum dimulai; siapkan permintaan baru untuk definisi yang baru.

Proyek rilis terdaftar memiliki batas dua eksekusi di dalam batas delapan eksekusi milik
daemon. Pipeline shell dan TypeScript tanpa cakupan proyek berbagi kuota dua eksekusi yang terpisah.
Tinjauan yang menunggu tidak menahan slot, sehingga proyek lain dapat selesai secara independen.
Penolakan kapasitas membiarkan permintaan asli tetap menunggu tinjauan; hal ini tidak
membuat perintah pengganti atau mengantrekan tugas tanpa batas secara diam-diam.

## Melanjutkan graf yang terputus {#continue-an-interrupted-graph}

Omnitron menyimpan secara privat definisi persis yang diadmisikan. Mengubah
otomasi yang dapat disunting tidak mengubah eksekusi yang sudah ada. Setelah terjadi interupsi:

```bash
omnitron pipeline status <run-id> --json
omnitron pipeline reconcile <run-id> --json
omnitron pipeline resume <run-id> --expected-digest <recovery-digest> --params-file parameters.json
```

`omnitron pipeline reconcile` memeriksa bukti pada penerima; `omnitron pipeline resume` melanjutkan checkpoint yang telah ditinjau.
`recovery` mencantumkan langkah `completed`, `pending`, dan `blocked`. Baca `digest`
terkininya sebelum melanjutkan. Langkah yang telah dikonfirmasi tidak pernah dijalankan lagi. Langkah tanpa
catatan pengiriman yang tersimpan akan berlanjut di graf Xec yang ada. Operasi shell,
TypeScript, dan entri terkompilasi yang sudah dimulai dengan efek yang tidak diketahui akan memblokir kelanjutan;
tidak ada operasi “force success” yang tidak aman. Rekonsiliasi bersifat baca-saja di sisi
penerima dan hanya memperbarui bukti lokal. Berikan parameter asli;
komitmen privat yang tersimpan menolak nilai yang berbeda. Mengulangi kelanjutan yang sama
akan mengembalikan tanda terima yang sudah ada. Checkpoint yang kedaluwarsa akan ditolak.

Console menyediakan **Inspect remote receipts** dan **Continue remaining steps** di
detail eksekusi. MCP menggunakan `pipeline.reconcile` dan `pipeline.resume` dengan pemeriksaan
tinjauan dan otoritas yang sama. Ini adalah pemulihan batas langkah, bukan kelanjutan
stack JavaScript atau skrip sembarang di tengah jalan. Riwayat definisi tidak membekukan
direktori kerja sembarang. Langkah rilis tersegel mempertahankan verifikasi payload-nya secara
terpisah. Deduplikasi berakhir ketika riwayat terminal dihapus.

## Merekonsiliasi deployment jarak jauh {#reconcile-a-remote-deployment}

Langkah deployment memanggil siklus hidup stack ProjectService biasa, termasuk
pemeriksaan rilis, kunci, dan transport node-nya. Dapatkan digest manifes rilis
dan tinjauan preservasi dari alur kerja stack normal sebelum menyimpan langkah ini:

```json
{
  "name": "deploy-test",
  "kind": "deploy",
  "target": {
    "project": "sample",
    "stack": "test",
    "releaseId": "candidate",
    "manifestSha256": "<64-character-manifest-sha256>",
    "review": "<64-character-stack-preservation-review>"
  }
}
```

Ganti kedua placeholder digest dengan nilai yang telah ditinjau. Target harus berupa stack jarak jauh
atau klaster. Penimpaan shell, environment, direktori kerja, dan percobaan ulang
dilarang: deployment bawaan memegang kendali atas mekanisme tersebut. Gunakan editor JSON Lanjutan
atau `pipeline save`; editor visual mempertahankan target tersebut.

Sebelum pengiriman, eksekusi menyimpan set node/aplikasi/artefak yang diharapkan.
Setelah respons hilang, rekonsiliasi membaca tanda terima **verified-launch** terbaru
dari setiap replika yang diharapkan. Proses ini memeriksa rilis produsen dan konsumen, manifes,
artefak, bukti pohon instalasi, dan status aplikasi langsung. Replika yang hilang,
penempatan yang berubah, payload yang dimodifikasi, dan node yang tidak dapat dijangkau tetap tidak terkonfirmasi.
Rilis yang dipilih dan file di disk saja tidak dapat mengonfirmasi deployment yang sedang berjalan.

Pengamatan yang cocok memiliki basis `observed-target`: rilis yang diinginkan kini
berjalan, tetapi hal ini tidak membuktikan permintaan mana yang memicu peluncurannya atau bahwa efek
bisnis sembarang telah berhasil. Rekonsiliasi tidak pernah melakukan deploy ulang. Setelah setiap tanda terima
cocok, tinjau digest pemulihan yang baru dan lanjutkan langkah-langkah dependen. Pembatalan
menghentikan langkah berikutnya dan menunggu operasi bawaan yang sudah dikirim untuk selesai;
pembatalan tidak membalikkan deployment. Pengiriman outbox lintas-controller, rekonsiliasi
konektor sembarang, dan efek bisnis tepat-sekali tetap berada di luar cakupan.

## Langkah dan target {#steps-and-targets}

| Bidang | Arti |
| --- | --- |
| `name` | Kunci graf unik, 1–80 huruf, angka, `_`, `.` atau `-` |
| `kind` | `shell` secara default; `xec` untuk TypeScript; `release` untuk entri terkompilasi yang disematkan; `deploy` untuk stack jarak jauh yang telah ditinjau; `build-issuer` sebagai langkah 0 dari alur kerja build yang disematkan (diikuti oleh langkah `xec` lokal dependen tanpa percobaan ulang) |
| `run` | Sumber shell atau skrip TypeScript; tidak ada untuk langkah release/deploy |
| `target` | Rilis: proyek, stack, aplikasi, artefak, dan entri; deploy: proyek, stack, ID rilis, manifes, dan tinjauan preservasi |
| `args` | Khusus langkah release: string argumen literal |
| `cwd` | Direktori kerja yang sudah ada; impor modul diselesaikan relatif terhadapnya |
| `nodeId` | ID node terdaftar; pengabaian atau `local` memilih mesin lokal |
| `dependsOn` | Nama langkah yang harus selesai terlebih dahulu |
| `timeout` | Batas waktu langkah dalam milidetik; default lima menit, maksimum 24 jam |
| `retries` | Percobaan tambahan, 0–5; hanya gunakan dengan operasi yang dapat diulang |
| `env` | Entri environment eksplisit |
| `condition` | Ekspresi parameter kecil, seperti `params.enabled` atau `params.stage == 'test'` |

Skrip Xec menerima `params`, `$` untuk perintah lokal, dan `$target` untuk target yang dipilih. TypeScript berjalan di proses anak lokal; memilih node jarak jauh tidak memindahkan interpreter tersebut ke node tersebut. Gunakan `$target` untuk perintah jarak jauh. Server menyelesaikan kredensial SSH dari registri node dan vault serta memerlukan kunci host tepercaya. Browser tidak pernah menerima kredensial.

Langkah shell menerima parameter sebagai JSON `OMNITRON_PARAMS`. Substitusi sumber `{{parameter}}` ditolak. Kondisi yang tidak didukung serta pemicu cron/webhook ditolak alih-alih diabaikan secara diam-diam; rilis ini mendukung pemicu manual. Xec memvalidasi graf dependensi lengkap sebelum langkah apa pun dieksekusi.

Mulai Omnitron 0.3.5 dengan Xec Ops 0.11.4, langkah shell SSH menerima environment yang dideklarasikan dan `OMNITRON_PARAMS`. Callback lokal masih dapat membaca environment controller. Konfigurasikan kredensial dan path pada node yang memilikinya.

## Menjalankan rilis yang dipin {#execute-a-pinned-release}

Gunakan `kind: 'release'` ketika suatu operasi harus menjalankan anggota terkompilasi dari rilis aplikasi yang terpasang. Definisi tersebut mem-pin artefak produsen dan entri relatif-paket. Omnitron memverifikasi instalasi yang dipilih dan menggunakan Node milik pemilik eksekusi residen melalui eksekutor Xec yang ada. Definisi tidak memuat jalur instalasi fisik maupun jalur interpreter.

Pemanggil yang berjalan pada entri peluncuran terkompilasinya yang terdaftar dapat memperoleh identitas produsen melalui API runtime publik:

```ts
import { verifyInstalledRuntime } from '@omnitron-dev/omnitron/runtime';
import type { PipelineDef } from '@omnitron-dev/omnitron/dto/services';

const runtime = await verifyInstalledRuntime(new URL(import.meta.url));
if (runtime.state !== 'verified') throw Error(runtime.reason);
const definition: PipelineDef = {
  name: 'publish-results',
  steps: [{
    name: 'publish',
    kind: 'release',
    target: {
      project: 'sample', stack: 'tools', app: 'publisher',
      artifact: runtime.producer,
      entry: 'dist/publish.js',
    },
    cwd: '/srv/sample-output',
    args: ['--checked'],
    timeout: 180000,
    retries: 0,
  }],
};
```

`artifact` mencatat `releaseId`, `manifestSha256`, `artifactSha256`, `producerApp`, `projectCommit`, dan `frameworkCommit`. Artefak yang diimpor tetap mempertahankan produsennya; eksekusi mencatat rilis konsumen yang dipilih secara terpisah. Entri harus berupa anggota JavaScript terkompilasi fisik dari closure terverifikasi yang sama. Argumen berupa elemen array literal; parameter tetap berbentuk JSON di `OMNITRON_PARAMS`.

Siapkan dan pilih rilis melalui siklus hidup stack biasa sebelum menerima pipeline. Proses penerimaan memeriksa ulang instalasi, identitas sumber, rilis yang dipilih, deklarasi, lingkungan, dan binding pemilik native sebelum setiap percobaan. Proses ini tidak memasang atau menyiapkan artefak yang hilang, menyediakan infrastruktur, mengubah pemilihan rilis, maupun memulai aplikasi. Kontrak ini mendukung stack lokal yang dimiliki secara independen; target rilis jarak jauh ditolak. Pemilik yang diterima dipertahankan selama eksekusi berlangsung. Verifikasi penuh yang berulang dapat memakan biaya tinggi untuk closure berukuran besar.

Gunakan perintah simpan/jalankan pipeline biasa atau editor Advanced JSON di Console. Penyimpanan mempertahankan target dan argumen. Mengubah pemilik dapat mengubah instalasi fisik terverifikasi tanpa mengubah definisi logis, ID, atau riwayat; memilih produsen yang berbeda memerlukan pembaruan eksplisit yang ditinjau. Detail eksekusi menampilkan artefak per percobaan, pohon instalasi, executable, target, masa hidup pemilik native, ID proses, dan sidik jari lingkungan. Nilai lingkungan tidak disalin ke dalam bukti tersebut.

Langkah rilis tidak dapat menyetel `PATH`, `NODE_OPTIONS`, atau `NODE_PATH`. Aplikasi yang terverifikasi menyediakan opsi Node khusus sumber dayanya sendiri. Kontrol loader `LD_*` dan `DYLD_*` yang diwarisi atau dideklarasikan ditolak; jalur pustaka Linux hanya diturunkan dari closure yang terverifikasi. `cwd` harus berupa direktori fisik absolut, dan keluaran aplikasi ditempatkan di luar instalasi yang tidak dapat diubah.

## Peninjauan dan otoritas {#review-and-authority}

Setiap metode pipeline publik memerlukan peran `admin`. Pemanggilan memvalidasi ulang sesi manusia, termasuk peran akunnya saat ini. Mutasi sensitif harus menulis intensi audit sebelum berlaku; penulisan audit yang gagal akan menolak operasi tersebut. Soket Unix khusus-pemilik tetap menjadi antarmuka administratif yang diotorisasi OS.

Tinjauan eksekusi menampilkan sumber, nama dan ID target, direktori kerja, dependensi, percobaan ulang, kondisi, dan lingkungan. Buka setiap langkah sebelum menerimanya.

Definisi membawa `revision` SHA-256. Console mengirimkan revisi yang ditampilkan untuk ditinjau; CLI mengambil definisi yang dipilih sesaat sebelum penerimaan. Pemanggil RPC langsung dan MCP harus menyertakan `expectedRevision` baik untuk eksekusi maupun pembaruan. Jika sumber, target, lingkungan, atau bidang definisi tersimpan lainnya berubah, penerimaan gagal sebelum menyisipkan eksekusi. Ini merupakan kontrol konkurensi optimistis, bukan alur kerja persetujuan multi-orang yang terpisah.

Riwayat per langkah mencatat digest dari definisi yang diterima, ID target, aktor, percobaan, pengaturan waktu, hasil, serta stdout/stderr yang dibatasi. Penerimaan baru menyimpan definisi berseri secara privat untuk pemulihan batas-langkah. Penerimaan tidak mengarsipkan direktori kerja sembarangan atau menyelesaikan efek eksternal yang tidak diketahui.

## Memutakhirkan integrasi yang sudah ada {#upgrading-existing-integrations}

Tinjau definisi tersimpan beserta pemanggilnya saat memutakhirkan kontrak pipeline:

- Nama langkah adalah pengidentifikasi stabil sepanjang 1–80 huruf, angka, garis bawah, titik, atau tanda hubung. Perbarui referensi dependensi saat mengganti nama langkah.
- Pemanggil RPC langsung mengambil definisi dan mengirimkan `revision`-nya sebagai `expectedRevision`. Sebelum memperbarui, wajibkan `conditionalUpdates: true` dalam respons tersebut; daemon versi lama mengabaikan bidang permintaan tambahan dan tidak dapat memberlakukan prakondisi pembaruan. Operator berulang harus mem-pin revisi yang telah ditinjau dan berhenti mengirim eksekusi setelah terjadi konflik hingga operator meninjau perubahan tersebut; operator tidak boleh otomatis menerima definisi yang lebih baru.
- Ganti interpolasi sumber dengan parameter data dan hapus deskriptor pemicu yang tidak didukung. Penjadwal eksternal yang ada dapat terus mengirim eksekusi manual.
- Integrasi terikat-rilis yang baru menggunakan `kind: 'release'` dan identitas artefak produsen. Pemilik menyelesaikan executable fisiknya. Definisi shell yang sudah ada yang membandingkan jalur absolut atau nilai `PATH` yang dihasilkan memerlukan pemanggil yang ditinjau secara terpisah dan pembaruan definisi kondisional eksplisit; kontrak framework ini tidak menulis ulang definisi tersebut secara otomatis.

Validasi definisi yang telah diperbarui sebelum mengaktifkan pengiriman berulang. Mendaftarkan ulang definisi terpisah dari menjalankan langkah penerapan atau publikasinya.

Aplikasi berulang yang dipin tidak otomatis mem-pin program yang diluncurkan oleh langkah shell. Paketkan titik masuk sekali-jalan bersama aplikasi dan gunakan target rilis untuk anggota terkompilasi tersebut. Pisahkan direktori data yang dapat diubah. Pengirim harus mewajibkan target, argumen, lingkungan, dan revisi yang telah ditinjau. Berpindah ke produsen lain memerlukan pembaruan definisi kondisional eksplisit; pengirim tidak boleh diam-diam menerima pipeline yang berubah atau mengompilasi helper dari checkout pengembangan saat eksekusi produksi.

## Progres dan kegagalan {#progress-and-failure}

Console menampilkan status masing-masing langkah, waktu berlalu, jumlah percobaan, kode keluar, dan keluaran. Buka sebuah eksekusi untuk melihat detail; tabel riwayat mengambil ringkasan tanpa mengunduh keluaran setiap eksekusi. Penyegaran yang gagal ditampilkan sebagai data usang. Pada jendela sempit, detail menggunakan seluruh viewport dan kode/keluaran yang panjang tetap berada di dalam area gulirnya.

`omnitron pipeline cancel <run-id>` mula-mula mencatat `cancelling`, memberi sinyal ke pekerjaan aktif, dan menunggu penghentian eksekutor sebelum mengembalikan `{ success, status?, unconfirmed? }`. Pembatalan tidak membatalkan penulisan jarak jauh atau membuktikan bahwa proses jarak jauh yang dilepas telah berhenti; langkah dependen tidak dimulai setelah pembatalan. Jika balasan RPC pembatalan hilang atau gagal, CLI dan Console melakukan rekonsiliasi dengan membaca eksekusi asli melalui `getRunStatus` tanpa mencoba ulang secara otomatis (`pipeline cancel` mengeluarkan `{ runId, outcome: 'unconfirmed', observedStatus }` dan keluar dengan kode `1`). `pipeline status` serta riwayat/detail eksekusi Console memperingatkan operator untuk memverifikasi pekerjaan jarak jauh pada eksekusi berstatus `cancelling`, `cancelled`, dan `interrupted`. Restart daemon menandai eksekusi yang belum selesai sebagai `interrupted`; daemon tidak pernah memutar ulang operasi secara otomatis. Periksa efek eksternal sebelum mencoba ulang eksekusi yang berstatus interrupted.

Setiap langkah jarak jauh mencatat `remoteOutcome: 'unconfirmed'` secara tahan lama sebelum pengiriman, menghentikan percobaan ulang saat terjadi ketidakpastian atau kegagalan, dan bertransisi ke `remoteOutcome: 'completed'` hanya pada penghentian yang terkonfirmasi (`exitCode >= 0`, `exitCode === 0` untuk `xec`, tidak dibatalkan, dan tidak disinyali). `pipeline status` mencetak `· remote command <unconfirmed|completed>` per langkah. Eksekusi yang mengandung langkah `remoteOutcome === 'unconfirmed'` mana pun memaksakan status `interrupted` pada build penerbit, memblokir kelanjutan langkah serta pemulihan (`completedStep`/`recoverableStep`), dan menahan `releaseBuild` serta tanda terima konfirmasi penerapan di seluruh CLI, Console (`Unconfirmed` pada aktivitas penerapan), `preparationFromRun`, dan `deploymentConfirmed`.

Percobaan rilis menyimpan bukti eksekusi `prepared`, `started`, `completed`, atau `unconfirmed`. Jika eksekusi telah dimulai tetapi binding atau penyelesaian tahan lamanya tidak dapat dikonfirmasi, percobaan tersebut berstatus `unconfirmed` dan percobaan ulang otomatis ditolak. Pemulihan menandai percobaan prepared/started yang belum selesai sebagai unconfirmed sambil mempertahankan percobaan yang telah selesai. Tidak adanya pengakuan spawn tidak membuktikan bahwa tidak ada efek yang terjadi. Periksa efeknya sebelum menjalankan ulang secara eksplisit. Bukti pemilik merupakan sebuah observasi, bukan lease proses sistem operasi ataupun janji eksekusi tepat-sekali.

Grup proses lokal dan kanal SSH Xec ikut serta dalam pembatalan. Perintah yang sengaja melepaskan proses jarak jauh dapat tetap berjalan melampaui masa hidup kanal SSH-nya; penutupan kanal bukanlah bukti bahwa setiap efek samping jarak jauh telah berhenti. Gunakan job Omnitron terkelola atau playbook yang secara eksplisit dapat dibalikkan untuk layanan berumur panjang.

## Kepemilikan SSH dan efek yang tidak pasti {#ssh-ownership-and-uncertain-effects}

Omnitron memiliki otorisasi, identitas node tepercaya, status operasi tahan lama, audit, dan presentasi. Xec memiliki autentikasi SSH, verifikasi host, penggunaan ulang koneksi, kanal, SFTP, penerusan, dan pembatalan. Aplikasi harus menggunakan API Xec dan tipe publiknya alih-alih mengimpor pustaka transportnya atau menambahkan pool koneksi paralel.

Xec 0.12 membedakan `outcome-unknown` dari kegagalan perintah yang diketahui: kehilangan balasan setelah pengiriman tidak membuktikan apakah suatu operasi berjalan. Batas eksekusi menolak pemutaran ulang otomatis dan mengekspos `recoverable: false`. Periksa efek jarak jauh atau rekonsiliasikan tanda terima operasi sebelum mencoba ulang secara eksplisit. Gangguan SFTP dapat meninggalkan tujuan dalam keadaan parsial; helper unggah/unduh bukan merupakan transaksi penerapan yang atomik. Model operasi tahan lama Omnitron harus mempertahankan pembedaan tersebut baik melalui CLI maupun Console.

[Daftar periksa rilis](./release-readiness.md) membedakan kandidat sumber terverifikasi ini dari perilaku armada yang terpasang. Publikasi dependensi dan aktivasi terkoordinasi tetap menjadi langkah terpisah. Aplikasi yang ada tidak memerlukan dependensi transport SSH langsung.

## Batas sumber daya {#resource-bounds}

| Sumber Daya | Batas |
| --- | --- |
| Langkah per definisi | 32 |
| Eksekusi aktif per daemon | 8 |
| Langkah konkuren per eksekusi | 4 |
| Sumber per langkah | 128 KiB |
| Parameter | 64 nilai JSON skalar, total 16 KiB |
| stdout/stderr yang disimpan | 32 KiB per aliran dan langkah |
| Permintaan riwayat | Maksimal 200 ringkasan |

Persistensi keluaran dibatasi kecepatannya (throttled) dan ditunggu (awaited), menerapkan backpressure alih-alih memulai penulisan basis data tanpa batas. Aliran SSH Xec mematuhi backpressure penulisan dan menghindari penangkapan tanpa batas kedua. Riwayat melaporkan pemotongan secara eksplisit. Nilai parameter/kredensial yang diketahui dan blok kunci privat disunting; penyuntingan bersifat best effort dan tidak menggantikan isolasi rahasia.

Daemon mengekspos penghitung eksekusi berlabel terbatas dan histogram durasi melalui jalur metrik Titan yang ada. Kode, parameter pengguna, dan ID eksekusi bukan merupakan label metrik. Lihat [Observabilitas](./observability.md) untuk menanyakan sinyal dan [Akses Console](./access.md) untuk hak akses efektif.

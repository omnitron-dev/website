---
id: "id/omnitron/automation"
slug: "/id/docs/omnitron/automation"
title: "Otomasi Xec"
description: "Buat, tinjau, jalankan, dan periksa pipeline Xec terbatas melalui Console dan CLI."
locale: "id"
canonicalId: "omnitron/automation"
canonicalSha256: "78ded28e7c82ea8e"
---

# Otomasi Xec {#xec-automation}

Gunakan **Pipelines** di Console untuk membuat otomasi, meninjau sumber dan targetnya, menjalankannya dengan parameter, serta memeriksa setiap langkah. Definisi dimiliki oleh daemon. Sejak 0.4.13, memilih proyek atau stack akan menampilkan definisi yang langkah rilis atau deployment-nya menargetkan proyek atau stack tersebut. Eksekusi menggunakan target yang ditangkap saat admisi. Workspace Omnitron mencakup definisi khusus shell dan eksekusi lama tanpa target yang tercatat. Backend memeriksa otorisasi operator pada setiap operasi. CLI memanggil layanan `OmnitronPipelines` yang sama. Omnitron memegang otoritas, status eksekusi persisten, dan presentasi; `@xec-sh/ops` menangani graf eksekusi, percobaan ulang, dan pembatalan; `@xec-sh/core` menangani eksekusi proses lokal dan SSH.

Eksekutor ini ditujukan untuk administrator tepercaya. Child process terpisah mencegah skrip memblokir event loop JavaScript milik daemon, tetapi **tidak** mengisolasi sistem berkas, jaringan, atau hak akses sistem operasinya dalam sandbox. Jangan berikan soket daemon lokal atau eksekutor ini kepada agen yang tidak tepercaya. Lihat [desain integrasi agen](./agents.md).

Di Omnitron 0.4.15, editor dependensi Console memungkinkan Anda menghubungkan langkah pipeline dan meninjau pendahulunya dengan keyboard. Editor ini menyimpan tepi `dependsOn` yang sama dengan yang dibaca CLI, dan server memeriksa graf tersebut sebelum disimpan. Kriteria penerimaan untuk operasi alur kerja tambahan dan penantian tahan lama terdapat pada [kontrak runtime alur kerja](./workflow-runtime.md).

Untuk peristiwa ruang disk, ambang batas, notifikasi lokal, dan menyerahkan tugas ke anggota Studio, buka **Flows**. Sebuah flow dapat meminta peninjauan atau memulai pipeline khusus rilis yang sudah disetujui. [Alur peristiwa](./flows.md)

## Otomasi pertama {#first-automation}

Simpan ini sebagai `inspect.json`, dengan mengganti direktori kerja menjadi direktori proyek yang ada:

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

Perintah pipeline khusus tambahan meliputi
`omnitron pipeline physical-restore <verifyRunId> <project> <stack>` dan
`omnitron pipeline qualify-recovery <verifier> <input>` untuk verifikasi cadangan
dan kualifikasi pemulihan migrasi.

`parameters.json` berisi objek JSON, misalnya `{"label":"candidate"}`. Simpan berkas parameter pribadi di luar kontrol versi. Nilai parameter dikirim sebagai data dan direpresentasikan sebagai `[provided]` di riwayat eksekusi. Hal ini tidak membuat pencetakan atau penyalinan rahasia secara sengaja menjadi aman.

Setiap perintah pipeline mendukung flag global `--json` atau `OMNITRON_OUTPUT=json`. Permintaan yang berhasil menghasilkan satu objek `{ok: true, data: ...}` pada stdout; kegagalan permintaan menghasilkan `{ok: false, error: ...}` pada stderr. Permintaan status untuk eksekusi yang gagal, dibatalkan, atau terputus tetap mengembalikan catatannya, dengan kode keluar 1.

Untuk memperbarui otomasi yang ada tanpa mengganti identitas atau riwayat eksekusinya, tinjau terlebih dahulu definisi dan `revision`-nya di `omnitron --json pipeline list`, lalu jalankan:

```bash
omnitron pipeline save inspect.json --id <pipeline-id> --expected-revision <reviewed-sha256>
```

Pembaruan membandingkan revisi tersebut di dalam transaksi basis data. Jika editor lain mengubah definisi tersebut, penyimpanan gagal tanpa menimpa pekerjaan mereka. Console mengirimkan revisi yang dimuat saat editornya dibuka dan mempertahankan draf Anda jika terjadi konflik. Buka kembali definisi saat ini dan rekonsiliasikan kedua suntingan sebelum menyimpan lagi. Utamakan penggunaan ID ketika nama bersifat ambigu.

## Permintaan tahan lama {#durable-requests}

**Tersedia mulai Omnitron 0.4.13.**
Perbarui controller dan kliennya bersama-sama sebelum menggunakan perintah-perintah ini.
Klien baru memerlukan `prepareRun` dan `startRun`; mereka tidak melakukan fallback secara diam-diam
ke endpoint eksekusi non-idempoten milik daemon yang lebih lama.

```bash
omnitron pipeline run <pipeline-id> --prepare --run-id <uuid-v4> --params-file parameters.json --json
omnitron pipeline start <run-id> --expected-digest <review-digest> --params-file parameters.json
omnitron pipeline status <run-id> --json
```

Gunakan `omnitron pipeline start` untuk mengadmisikan permintaan yang tersimpan. Buat dan simpan
UUID sebelum pengiriman. Persiapan menyimpan satu permintaan dalam status
`awaiting-review`, yang terikat pada revisi definisi dan komitmen kunci pribadi
terhadap parameternya. Tahap ini tidak menjalankan perintah apa pun dan tidak menempati worker. Baca
`review.digest` dari catatan tersebut, tinjau definisinya, lalu mulai ID yang sama
dengan digest tersebut dan parameter yang sama. Nilai parameter diberikan kembali;
nilai tersebut tidak disalin ke dalam catatan admisi. Administrator lain dapat
menyetujuinya; tanda terima membedakan `triggeredBy` dari `startedBy`.

Console menggunakan urutan yang sama: **Run → Prepare request → Run automation**.
Menutup dialog akan tetap menyimpan permintaan yang tertunda di riwayat. Buka kembali dengan
**Review request**, atau batalkan tanpa memulai pekerjaan. MCP mengekspos operasi
`pipeline.prepare`, `pipeline.start`, dan `pipeline.status` yang sama. Semua ini
tetap merupakan alat administratif, bukan sandbox untuk agen yang tidak tepercaya.

Pembaruan basis data bersyarat mengklaim permintaan satu kali. Jika balasan hilang, kueri
ID-nya atau ulangi `start` dengan digest dan parameter yang sama. Tanda terima yang selesai
tetap dapat dipulihkan setelah daemon dimulai ulang. Mengulangi permintaan dengan
pipeline, revisi, atau set parameter lain akan ditolak. Definisi yang disunting
membatalkan validitas tinjauan yang belum dimulai; siapkan permintaan baru untuk definisi baru.

Proyek rilis terdaftar memiliki batas dua eksekusi dalam batas delapan eksekusi
daemon. Pipeline shell dan TypeScript tanpa cakupan berbagi anggaran dua eksekusi terpisah.
Tinjauan yang menunggu tidak menahan slot apa pun, sehingga proyek lain dapat selesai secara independen.
Penolakan kapasitas membiarkan permintaan awal tetap menunggu tinjauan; hal ini tidak
membuat perintah pengganti atau mengantrekan tugas tak terbatas secara diam-diam.

## Melanjutkan graf yang terputus {#continue-an-interrupted-graph}

Omnitron menyimpan definisi persis yang diadmisikan secara privat. Mengubah
otomasi yang dapat disunting tidak mengubah eksekusi yang sedang berjalan. Setelah gangguan terjadi:

```bash
omnitron pipeline status <run-id> --json
omnitron pipeline reconcile <run-id> --json
omnitron pipeline resume <run-id> --expected-digest <recovery-digest> --params-file parameters.json
```

`omnitron pipeline reconcile` memeriksa bukti penerima; `omnitron pipeline resume` melanjutkan checkpoint yang telah ditinjau.
`recovery` mencantumkan langkah-langkah `completed`, `pending`, dan `blocked`. Baca
`digest` terbarunya sebelum melanjutkan. Langkah yang terkonfirmasi tidak pernah dijalankan lagi. Langkah tanpa
catatan pengiriman yang tersimpan berlanjut di dalam graf Xec yang ada. Operasi shell,
TypeScript, dan entri terkompilasi yang telah dimulai dengan efek yang tidak diketahui akan memblokir kelanjutan;
tidak ada operasi "paksa berhasil" yang tidak aman. Rekonsiliasi bersifat hanya-baca di sisi
penerima dan hanya memperbarui bukti lokal. Berikan parameter asli;
komitmen pribadi yang tersimpan menolak nilai yang berbeda. Mengulangi resume yang sama
mengembalikan tanda terima yang sudah ada. Checkpoint yang kedaluwarsa akan ditolak.

Console menyediakan **Inspect remote receipts** dan **Continue remaining steps** di
detail eksekusi. MCP menggunakan `pipeline.reconcile` dan `pipeline.resume` dengan pemeriksaan
tinjauan dan otoritas yang sama. Ini adalah pemulihan batas langkah, bukan kelanjutan
stack JavaScript atau skrip arbitrer di tengah jalan. Riwayat definisi tidak membekukan
direktori kerja arbitrer. Langkah rilis tersegel mempertahankan verifikasi payload-nya
secara terpisah. Deduplikasi berakhir ketika riwayat terminal dihapus.

## Rekonsiliasi deployment jarak jauh {#reconcile-a-remote-deployment}

Langkah deployment memanggil siklus hidup stack ProjectService biasa, termasuk
pemeriksaan rilis, penguncian, dan transport node-nya. Dapatkan digest manifes rilis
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

Ganti kedua placeholder digest dengan nilai yang telah ditinjau. Target harus berupa
stack jarak jauh atau klaster. Penimpaan shell, environment, direktori kerja, dan percobaan ulang
dilarang: deployment native menangani mekanisme tersebut. Gunakan editor JSON Lanjutan
atau `pipeline save`; editor visual mempertahankan target tersebut.

Sebelum pengiriman, eksekusi menyimpan set node/aplikasi/artefak yang diharapkan.
Setelah respons hilang, rekonsiliasi membaca tanda terima **verified-launch** terbaru
dari setiap replika yang diharapkan. Proses ini memeriksa rilis produsen dan konsumen, manifes,
artefak, bukti pohon terpasang, dan status aplikasi aktif. Replika yang hilang,
penempatan yang berubah, payload yang dimodifikasi, dan node yang tidak dapat dijangkau tetap tidak terkonfirmasi.
Rilis yang dipilih dan berkas di disk saja tidak dapat mengonfirmasi deployment yang berjalan.

Pengamatan yang cocok memiliki basis `observed-target`: rilis yang diinginkan kini
berjalan, tetapi ini tidak membuktikan permintaan mana yang menyebabkan peluncurannya atau bahwa efek bisnis
arbitrer telah berhasil. Rekonsiliasi tidak pernah melakukan deployment ulang. Setelah setiap tanda terima
cocok, tinjau digest pemulihan baru dan lanjutkan langkah-langkah yang bergantung. Pembatalan
menghentikan langkah berikutnya dan menunggu operasi native yang sudah dikirim selesai;
pembatalan tidak membalikkan deployment. Pengiriman outbox lintas controller, rekonsiliasi
konektor arbitrer, dan efek bisnis tepat satu kali tetap berada di luar cakupan.

## Langkah dan target {#steps-and-targets}

| Bidang | Arti |
| --- | --- |
| `name` | Kunci graf unik, 1–80 huruf, angka, `_`, `.`, atau `-` |
| `kind` | `shell` secara default; `xec` untuk TypeScript; `release` untuk entri terkompilasi yang disematkan; `deploy` untuk stack jarak jauh yang telah ditinjau; `build-issuer` sebagai langkah 0 dari alur kerja build yang disematkan (diikuti oleh langkah `xec` lokal yang bergantung tanpa percobaan ulang) |
| `run` | Sumber shell atau skrip TypeScript; tidak ada untuk langkah release/deploy |
| `target` | Release: proyek, stack, aplikasi, artefak, dan entri; deploy: proyek, stack, ID rilis, manifes, dan tinjauan preservasi |
| `args` | Khusus langkah release: string argumen literal |
| `cwd` | Direktori kerja yang ada; impor modul diselesaikan relatif terhadapnya |
| `nodeId` | ID node terdaftar; jika dihilangkan atau bernilai `local`, memilih mesin lokal |
| `dependsOn` | Nama langkah-langkah yang harus selesai terlebih dahulu |
| `timeout` | Batas waktu langkah dalam milidetik; default lima menit, maksimum 24 jam |
| `retries` | Percobaan tambahan, 0–5; hanya gunakan untuk operasi yang dapat diulang |
| `env` | Entri environment eksplisit |
| `condition` | Ekspresi parameter kecil, seperti `params.enabled` atau `params.stage == 'test'` |

Skrip Xec menerima `params`, `$` untuk perintah lokal, dan `$target` untuk target yang dipilih. TypeScript berjalan di child process lokal; memilih node jarak jauh tidak memindahkan interpreter tersebut ke node. Gunakan `$target` untuk perintah jarak jauh. Server menyelesaikan kredensial SSH dari registri node dan vault serta memerlukan kunci host tepercaya. Browser tidak pernah menerima kredensial.

Langkah shell menerima parameter sebagai JSON `OMNITRON_PARAMS`. Substitusi sumber `{{parameter}}` ditolak. Kondisi serta pemicu cron/webhook yang tidak didukung ditolak alih-alih diabaikan secara diam-diam; rilis ini mendukung pemicu manual. Xec memvalidasi graf dependensi lengkap sebelum langkah apa pun dijalankan.

Mulai Omnitron 0.3.5 dengan Xec Ops 0.11.4, langkah shell SSH menerima environment yang dideklarasikan dan `OMNITRON_PARAMS`. Callback lokal masih dapat membaca environment controller. Konfigurasikan kredensial dan path pada node yang memilikinya.

## Menjalankan rilis yang disematkan {#execute-a-pinned-release}

Gunakan `kind: 'release'` ketika suatu operasi harus menjalankan anggota terkompilasi dari rilis aplikasi yang terpasang. Definisi tersebut menyematkan artifak produsen dan entri yang relatif terhadap paket. Omnitron memverifikasi instalasi yang dipilih dan menggunakan Node milik pemilik eksekusi residen melalui eksekutor Xec yang ada. Definisi tersebut tidak memuat jalur instalasi fisik maupun jalur interpreter.

Pemanggil yang berjalan pada entri peluncuran terkompilasi yang terdaftar dapat memperoleh identitas produsen melalui API runtime publik:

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

`artifact` mencatat `releaseId`, `manifestSha256`, `artifactSha256`, `producerApp`, `projectCommit`, dan `frameworkCommit`. Artifak yang diimpor mempertahankan produsennya; eksekusi mencatat rilis konsumen yang dipilih secara terpisah. Entri tersebut harus berupa anggota JavaScript terkompilasi fisik dari closure terverifikasi yang sama. Argumen berupa elemen larik literal; parameter tetap berupa JSON di dalam `OMNITRON_PARAMS`.

Siapkan dan pilih rilis melalui siklus hidup stack biasa sebelum menerima pipeline. Proses penerimaan (admission) memeriksa instalasi, identitas sumber, rilis yang dipilih, deklarasi, environment, dan pengikatan pemilik native kembali sebelum setiap percobaan. Proses ini tidak memasang atau menyiapkan artifak yang hilang, menyediakan infrastruktur, mengubah pilihan rilis, atau memulai aplikasi. Kontrak ini mendukung stack lokal yang dimiliki secara independen; target rilis jarak jauh ditolak. Kontrak ini mempertahankan pemilik yang diterima selama eksekusi berlangsung. Verifikasi penuh yang berulang dapat memakan biaya komputasi tinggi untuk closure berukuran besar.

Gunakan perintah save/run pipeline biasa atau editor Advanced JSON di Console. Penyimpanan akan mempertahankan target dan argumen. Mengubah pemilik dapat mengubah instalasi fisik yang terverifikasi tanpa mengubah definisi logis, ID, atau riwayat; memilih produsen yang berbeda memerlukan pembaruan eksplisit yang ditinjau. Detail eksekusi menampilkan artifak per percobaan, pohon instalasi, executable, target, masa aktif pemilik native, ID proses, dan sidik jari environment. Nilai environment tidak disalin ke dalam bukti tersebut.

Langkah rilis tidak dapat mengatur `PATH`, `NODE_OPTIONS`, atau `NODE_PATH`. Aplikasi yang terverifikasi menyediakan opsi Node khusus sumber dayanya sendiri. Kontrol pemuat `LD_*` dan `DYLD_*` yang diwariskan atau dideklarasikan akan ditolak; jalur pustaka Linux hanya diturunkan dari closure yang terverifikasi. `cwd` harus berupa direktori fisik absolut, dan keluaran aplikasi harus ditempatkan di luar instalasi yang tidak dapat diubah (immutable).

## Peninjauan dan otoritas {#review-and-authority}

Setiap metode pipeline publik memerlukan peran `admin`. Pemanggilan akan memvalidasi ulang sesi manusia, termasuk peran akunnya saat ini. Mutasi sensitif harus menulis intensi audit sebelum berlaku; penulisan audit yang gagal akan menolak operasi tersebut. Soket Unix khusus pemilik tetap menjadi antarmuka administratif yang diotorisasi oleh OS.

Tinjauan eksekusi menampilkan sumber, nama dan ID target, direktori kerja, dependensi, percobaan ulang, kondisi, dan environment. Bentangkan setiap langkah sebelum menerimanya.

Definisi membawa `revision` SHA-256. Console mengirimkan revisi yang ditampilkan untuk ditinjau; CLI mengambil definisi yang dipilih sesaat sebelum penerimaan. Pemanggil RPC dan MCP langsung harus menyertakan `expectedRevision` baik untuk eksekusi maupun pembaruan. Jika sumber, target, environment, atau bidang definisi tersimpan lainnya berubah, penerimaan gagal sebelum memasukkan eksekusi. Ini adalah kontrol konkurensi optimistik, bukan alur kerja persetujuan multipihak yang terpisah.

Riwayat per langkah mencatat digest dari definisi yang diterima, ID target, aktor, jumlah percobaan, waktu, hasil, dan stdout/stderr yang dibatasi. Penerimaan baru secara privat menyimpan definisi yang diserialisasi untuk pemulihan batas langkah. Penerimaan tersebut tidak mengarsipkan direktori kerja sembarang atau menyelesaikan efek eksternal yang tidak diketahui.

## Meningkatkan integrasi yang ada {#upgrading-existing-integrations}

Tinjau definisi yang tersimpan beserta pemanggilnya saat meningkatkan kontrak pipeline:

- Nama langkah adalah pengidentifikasi stabil yang terdiri dari 1–80 huruf, angka, garis bawah, titik, atau tanda hubung. Perbarui referensi dependensi saat mengganti nama langkah.
- Pemanggil RPC langsung mengambil definisi dan mengirimkan `revision`-nya sebagai `expectedRevision`. Sebelum memperbarui, wajibkan `conditionalUpdates: true` dalam respons tersebut; daemon versi lama mengabaikan bidang permintaan tambahan dan tidak dapat menegakkan prasyarat pembaruan. Operator berulang harus menyematkan revisi yang telah ditinjau dan berhenti mengirim tugas setelah terjadi konflik hingga operator meninjau perubahan tersebut; operator tidak boleh secara otomatis menerima definisi yang lebih baru.
- Ganti interpolasi sumber dengan parameter data dan hapus deskriptor pemicu yang tidak didukung. Penjadwal eksternal yang ada dapat terus mengirim eksekusi manual.
- Integrasi baru yang terikat rilis menggunakan `kind: 'release'` dan identitas artifak produsen. Pemilik menentukan lokasi executable fisik. Definisi shell yang ada yang membandingkan jalur absolut atau nilai `PATH` yang dihasilkan memerlukan pemanggil yang ditinjau secara terpisah dan pembaruan definisi kondisional eksplisit; kontrak kerangka kerja ini tidak menulis ulang definisi tersebut secara otomatis.

Validasi definisi yang diperbarui sebelum mengaktifkan pengiriman berulang. Mendaftarkan ulang definisi terpisah dari menjalankan langkah penerapan atau publikasinya.

Aplikasi berulang yang disematkan tidak secara otomatis menyematkan program yang diluncurkan oleh langkah shell. Kemas titik entri sekali jalan bersama aplikasi dan gunakan target rilis untuk anggota terkompilasi tersebut. Pisahkan direktori data yang dapat diubah. Pengirim tugas (dispatcher) harus mewajibkan target, argumen, environment, dan revisi yang telah ditinjau. Berpindah ke produsen lain memerlukan pembaruan definisi kondisional eksplisit; pengirim tidak boleh diam-diam menerima pipeline yang berubah atau mengompilasi helper dari checkout pengembangan selama eksekusi produksi.

## Progres dan kegagalan {#progress-and-failure}

Console menampilkan status setiap langkah, waktu berlalu, jumlah percobaan, kode keluar, dan keluaran. Buka eksekusi untuk melihat detail; tabel riwayat mengambil ringkasan tanpa mengunduh keluaran setiap eksekusi. Penyegaran yang gagal ditampilkan sebagai data kedaluwarsa (stale). Pada jendela sempit, detail menggunakan seluruh area pandang (viewport) dan kode/keluaran yang panjang tetap berada di dalam area gulirnya.

`omnitron pipeline cancel <run-id>` pertama-tama mencatat `cancelling`, memberi sinyal ke pekerjaan yang aktif, dan menunggu penghentian eksekutor sebelum mengembalikan status terminal. Langkah dependen tidak akan dimulai setelah pembatalan. Mulai ulang daemon menandai eksekusi yang belum selesai sebagai `interrupted`; proses ini tidak pernah memutar ulang operasi secara otomatis. Periksa efek eksternal sebelum mencoba ulang eksekusi yang terganggu.

Percobaan rilis menyimpan bukti eksekusi `prepared`, `started`, `completed`, atau `unconfirmed`. Jika eksekusi telah dimulai tetapi pengikatan atau penyelesaian tahan lamanya tidak dapat dikonfirmasi, percobaan berstatus `unconfirmed` dan percobaan ulang otomatis ditolak. Pemulihan menandai percobaan `prepared`/`started` yang belum selesai sebagai `unconfirmed` sambil mempertahankan percobaan yang sudah selesai. Tidak adanya pengakuan peluncuran (spawn acknowledgement) tidak membuktikan bahwa tidak ada efek yang terjadi. Periksa efeknya sebelum menjalankan ulang secara eksplisit. Bukti pemilik hanyalah sebuah observasi, bukan sewa proses sistem operasi atau jaminan eksekusi tepat sekali (exactly-once).

Grup proses lokal dan kanal SSH Xec berpartisipasi dalam pembatalan. Perintah yang secara sengaja melepaskan proses jarak jauh dapat bertahan lebih lama daripada kanal SSH-nya; penutupan kanal bukanlah bukti bahwa setiap efek samping jarak jauh telah berhenti. Gunakan pekerjaan Omnitron terkelola atau playbook yang dapat dibalikkan secara eksplisit untuk layanan berumur panjang.

## Kepemilikan SSH dan efek yang tidak pasti {#ssh-ownership-and-uncertain-effects}

Omnitron memiliki otorisasi, identitas node tepercaya, status operasi tahan lama, audit, dan penyajian. Xec memiliki autentikasi SSH, verifikasi host, penggunaan ulang koneksi, kanal, SFTP, penerusan (forwarding), dan pembatalan. Aplikasi harus menggunakan API Xec dan tipe publiknya alih-alih mengimpor pustaka transport-nya atau menambahkan pool koneksi paralel.

Xec 0.12 membedakan `outcome-unknown` dari kegagalan perintah yang diketahui: kehilangan balasan setelah pengiriman tidak membuktikan apakah suatu operasi telah berjalan. Batas eksekusi menolak pemutaran ulang otomatis dan mengekspos `recoverable: false`. Periksa efek jarak jauh atau rekonsiliasi tanda terima operasi sebelum mencoba ulang secara eksplisit. Gangguan SFTP dapat menyisakan tujuan yang tidak lengkap; helper unggah/unduh bukanlah transaksi penerapan atomik. Model operasi tahan lama Omnitron harus mempertahankan pembedaan tersebut melalui CLI maupun Console.

[Daftar periksa rilis](./release-readiness.md) membedakan kandidat sumber terverifikasi ini dari perilaku armada yang terpasang. Publikasi dependensi dan aktivasi terkoordinasi tetap menjadi langkah yang terpisah. Aplikasi yang ada tidak memerlukan dependensi transport SSH secara langsung.

## Batas sumber daya {#resource-bounds}

| Sumber Daya | Batas |
| --- | --- |
| Langkah per definisi | 32 |
| Eksekusi aktif per daemon | 8 |
| Langkah bersamaan per eksekusi | 4 |
| Sumber per langkah | 128 KiB |
| Parameter | 64 nilai JSON skalar, total 16 KiB |
| stdout/stderr yang disimpan | 32 KiB per aliran dan langkah |
| Permintaan riwayat | Maksimal 200 ringkasan |

Persistensi keluaran dibatasi kecepatannya (throttled) dan ditunggu (awaited), menerapkan tekanan balik (backpressure) alih-alih memulai penulisan basis data tanpa batas. Aliran SSH Xec menghormati tekanan balik penulisan dan menghindari penangkapan tak terbatas kedua. Riwayat melaporkan pemotongan secara eksplisit. Nilai parameter/kredensial yang diketahui dan blok kunci privat disensor (redacted); penyensoran ini bersifat upaya terbaik dan tidak menggantikan isolasi rahasia.

Daemon mengekspos penghitung eksekusi berlabel terbatas dan histogram durasi melalui jalur metrik Titan yang ada. Kode, parameter pengguna, dan ID eksekusi bukan merupakan label metrik. Lihat [Observabilitas](./observability.md) untuk mengkueri sinyal dan [Akses Console](./access.md) untuk izin efektif.

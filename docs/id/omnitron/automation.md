---
id: "id/omnitron/automation"
slug: "/id/docs/omnitron/automation"
title: "Otomatisasi Xec"
description: "Buat, tinjau, jalankan, dan periksa pipeline Xec terbatas melalui Console dan CLI."
locale: "id"
canonicalId: "omnitron/automation"
canonicalSha256: "441c5a8af56832b5"
---

# Otomatisasi Xec {#xec-automation}

Gunakan **Pipelines** di Console untuk membuat otomatisasi, meninjau sumber dan targetnya, menjalankannya dengan parameter, dan memeriksa setiap langkah. Definisi dimiliki oleh daemon. Sejak 0.4.13, memilih proyek atau stack akan menampilkan definisi yang langkah rilis atau deployment-nya menargetkan proyek atau stack tersebut. Eksekusi menggunakan target yang ditangkap saat admisi. Workspace Omnitron mencakup definisi khusus shell dan eksekusi lama tanpa target yang tercatat. Backend memeriksa otorisasi operator pada setiap operasi. CLI memanggil layanan `OmnitronPipelines` yang sama. Omnitron memegang otoritas, status eksekusi persisten, dan presentasi; `@xec-sh/ops` memegang graf eksekusi, percobaan ulang, dan pembatalan; `@xec-sh/core` memegang eksekusi proses lokal dan SSH.

Eksekutor ini ditujukan bagi administrator tepercaya. Proses anak yang terpisah mencegah skrip memblokir event loop JavaScript daemon, tetapi **tidak** mengisolasi (sandbox) sistem berkas, jaringan, atau hak akses sistem operasinya. Jangan berikan soket daemon lokal atau eksekutor ini kepada agen yang tidak tepercaya. Lihat [desain integrasi agen](./agents.md).

Pada Omnitron 0.4.15, editor dependensi Console memungkinkan Anda menghubungkan langkah-langkah pipeline dan meninjau pendahulunya menggunakan papan ketik. Editor ini menyimpan tepi `dependsOn` yang sama dengan yang dibaca CLI, dan server memeriksa graf tersebut sebelum disimpan. Kriteria penerimaan untuk operasi workflow tambahan dan penantian persisten terdapat pada [kontrak runtime workflow](./workflow-runtime.md).

Untuk peristiwa ruang disk, ambang batas, notifikasi lokal, dan penyerahan tugas ke anggota Studio, buka **Flows**. Sebuah alur dapat meminta peninjauan atau memulai pipeline khusus rilis yang sudah disetujui. [Alur peristiwa](./flows.md)

## Otomatisasi pertama {#first-automation}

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
omnitron pipeline save inspect.json
omnitron pipeline list
omnitron pipeline run <pipeline-id> --params-file parameters.json
omnitron pipeline status <run-id> --output
omnitron pipeline status <run-id> --json
omnitron pipeline cancel <run-id>
```

`parameters.json` berisi objek JSON, misalnya `{"label":"candidate"}`. Simpan berkas parameter privat di luar kontrol versi. Nilai parameter dikirim sebagai data dan direpresentasikan sebagai `[provided]` dalam riwayat eksekusi. Hal ini tidak membuat pencetakan atau penyalinan rahasia secara sengaja menjadi aman.

Setiap perintah pipeline mendukung flag global `--json` atau `OMNITRON_OUTPUT=json`. Permintaan yang berhasil mengeluarkan satu objek `{ok: true, data: ...}` ke stdout; kegagalan permintaan mengeluarkan `{ok: false, error: ...}` ke stderr. Permintaan status untuk eksekusi yang gagal, dibatalkan, atau terinterupsi tetap mengembalikan catatannya, dengan kode keluar 1.

Untuk memperbarui otomatisasi yang sudah ada tanpa mengganti identitas atau riwayat eksekusinya, tinjau terlebih dahulu definisi dan `revision`-nya di `omnitron --json pipeline list`, lalu jalankan:

```bash
omnitron pipeline save inspect.json --id <pipeline-id> --expected-revision <reviewed-sha256>
```

Pembaruan tersebut membandingkan revisi itu di dalam transaksi basis data. Jika editor lain mengubah definisi tersebut, penyimpanan gagal tanpa menimpa pekerjaan mereka. Console mengirimkan revisi yang dimuat saat editornya dibuka dan mempertahankan draf Anda jika terjadi konflik. Buka kembali definisi saat ini dan rekonsiliasi kedua suntingan sebelum menyimpan lagi. Utamakan penggunaan ID ketika nama bersifat ambigu.

## Permintaan persisten {#durable-requests}

**Tersedia mulai Omnitron 0.4.13.**
Perbarui pengontrol dan kliennya secara bersamaan sebelum menggunakan perintah-perintah ini.
Klien baru memerlukan `prepareRun` dan `startRun`; klien tidak secara diam-diam kembali menggunakan titik akhir eksekusi non-idempoten milik daemon yang lebih lama.

```bash
omnitron pipeline run <pipeline-id> --prepare --run-id <uuid-v4> --params-file parameters.json --json
omnitron pipeline start <run-id> --expected-digest <review-digest> --params-file parameters.json
omnitron pipeline status <run-id> --json
```

Gunakan `omnitron pipeline start` untuk mengadmisikan permintaan yang tersimpan. Buat dan simpan UUID sebelum pengiriman. Persiapan menyimpan satu permintaan dalam status `awaiting-review`, yang terikat pada revisi definisi dan komitmen berkunci privat terhadap parameternya. Persiapan tidak menjalankan perintah apa pun dan tidak menempati worker mana pun. Baca `review.digest` dari catatan tersebut, tinjau definisinya, lalu mulai ID yang sama dengan digest tersebut dan parameter yang sama. Nilai parameter diberikan kembali; nilai tersebut tidak disalin ke dalam catatan admisi. Administrator lain dapat menyetujuinya; tanda terima membedakan `triggeredBy` dari `startedBy`.

Console menggunakan urutan yang sama: **Run → Prepare request → Run automation**.
Menutup dialog akan mempertahankan permintaan yang tertunda di dalam riwayat. Buka kembali dengan **Review request**, atau batalkan tanpa memulai pekerjaan. MCP mengekspos operasi `pipeline.prepare`, `pipeline.start`, dan `pipeline.status` yang sama. Semua ini tetap merupakan alat administratif, bukan sandbox untuk agen yang tidak tepercaya.

Pembaruan basis data bersyarat mengklaim permintaan satu kali. Jika balasan hilang, kueri ID-nya atau ulangi `start` dengan digest dan parameter yang sama. Tanda terima yang selesai tetap dapat dipulihkan setelah daemon dimulai ulang. Mengulangi permintaan dengan pipeline, revisi, atau set parameter lain akan ditolak. Definisi yang disunting membatalkan peninjauan yang belum dimulai; siapkan permintaan baru untuk definisi yang baru.

Proyek rilis terdaftar memiliki batas dua eksekusi di dalam batas delapan eksekusi milik daemon. Pipeline shell dan TypeScript tanpa cakupan berbagi anggaran dua eksekusi yang terpisah. Peninjauan yang menunggu tidak menahan slot, sehingga proyek lain dapat selesai secara independen. Penolakan kapasitas membiarkan permintaan asli tetap menunggu peninjauan; hal ini tidak membuat perintah pengganti atau mengantrekan tugas tanpa batas secara diam-diam.

## Melanjutkan graf yang terinterupsi {#continue-an-interrupted-graph}

`main` pengembangan menyimpan definisi tepat yang diadmisikan secara privat. Mengubah otomatisasi yang dapat disunting tidak mengubah eksekusi yang sudah ada. Setelah terjadi interupsi:

```bash
omnitron pipeline status <run-id> --json
omnitron pipeline reconcile <run-id> --json
omnitron pipeline resume <run-id> --expected-digest <recovery-digest> --params-file parameters.json
```

`omnitron pipeline reconcile` memeriksa bukti penerima; `omnitron pipeline resume` melanjutkan titik pemeriksaan yang telah ditinjau.
`recovery` mencantumkan langkah `completed`, `pending`, dan `blocked`. Baca `digest`-nya saat ini sebelum melanjutkan. Langkah yang terkonfirmasi tidak pernah dijalankan lagi. Langkah tanpa catatan pengiriman yang persisten berlanjut di graf Xec yang sudah ada. Operasi shell, TypeScript, dan entri terkompilasi yang sudah dimulai dengan efek yang tidak diketahui memblokir kelanjutan; tidak ada operasi "paksa berhasil" yang tidak aman. Rekonsiliasi bersifat baca-saja di sisi penerima dan hanya memperbarui bukti lokal. Berikan parameter asli; komitmen privat yang tersimpan menolak nilai yang berbeda. Mengulangi kelanjutan yang sama akan mengembalikan tanda terima yang sudah ada. Titik pemeriksaan yang usang akan ditolak.

Console mengekspos **Inspect remote receipts** dan **Continue remaining steps** di detail eksekusi. MCP menggunakan `pipeline.reconcile` dan `pipeline.resume` dengan pemeriksaan peninjauan dan otoritas yang sama. Ini adalah pemulihan batas langkah, bukan pelanjutan tumpukan JavaScript atau skrip sembarang di tengah jalan. Riwayat definisi tidak membekukan direktori kerja sembarang. Langkah rilis tersegel mempertahankan verifikasi muatannya yang terpisah. Deduplikasi berakhir ketika riwayat terminal dihapus.

## Merekonsiliasi deployment jarak jauh {#reconcile-a-remote-deployment}

Langkah deployment memanggil siklus hidup stack ProjectService biasa, termasuk pemeriksaan rilis, kunci, dan transport node-nya. Dapatkan digest manifes rilis dan tinjauan preservasi dari alur kerja stack normal sebelum menyimpan langkah ini:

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

Ganti kedua placeholder digest dengan nilai yang telah ditinjau. Target harus berupa stack jarak jauh atau klaster. Penimpaan shell, lingkungan, direktori kerja, dan percobaan ulang dilarang: deployment bawaan memiliki mekanisme tersebut. Gunakan editor JSON Lanjutan atau `pipeline save`; editor visual mempertahankan target.

Sebelum pengiriman, eksekusi menyimpan set node/aplikasi/artefak yang diharapkannya secara persisten. Setelah respons yang hilang, rekonsiliasi membaca tanda terima **verified-launch** terbaru dari setiap replika yang diharapkan. Proses ini memeriksa rilis produsen dan konsumen, manifes, artefak, bukti pohon terinstal, dan status aplikasi langsung. Replika yang hilang, penempatan yang berubah, muatan yang dimodifikasi, dan node yang tidak dapat dijangkau tetap tidak terkonfirmasi. Rilis yang dipilih dan berkas di disk saja tidak dapat mengonfirmasi deployment yang sedang berjalan.

Pengamatan yang cocok memiliki basis `observed-target`: rilis yang diinginkan kini berjalan, tetapi ini tidak membuktikan permintaan mana yang menyebabkan peluncurannya atau bahwa efek bisnis sembarang telah berhasil. Rekonsiliasi tidak pernah men-deploy ulang. Setelah setiap tanda terima cocok, tinjau digest pemulihan baru dan lanjutkan langkah-langkah dependen. Pembatalan menghentikan langkah-langkah berikutnya dan menunggu operasi bawaan yang sudah dikirimkan selesai; pembatalan tidak membalikkan deployment. Pengiriman outbox lintas-pengontrol, rekonsiliasi konektor sembarang, dan efek bisnis tepat-sekali tetap berada di luar cakupan.

## Langkah dan target {#steps-and-targets}

| Bidang | Arti |
| --- | --- |
| `name` | Kunci graf unik, 1–80 huruf, angka, `_`, `.`, atau `-` |
| `kind` | `shell` secara default; `xec` untuk TypeScript; `release` untuk entri terkompilasi yang disematkan; `deploy` untuk stack jarak jauh yang telah ditinjau |
| `run` | Sumber shell atau skrip TypeScript; tidak ada untuk langkah rilis/deploy |
| `target` | Rilis: proyek, stack, aplikasi, artefak, dan entri; deploy: proyek, stack, ID rilis, manifes, dan tinjauan preservasi |
| `args` | Hanya langkah rilis: string argumen literal |
| `cwd` | Direktori kerja yang ada; impor modul diselesaikan relatif terhadapnya |
| `nodeId` | ID node terdaftar; pengabaian atau `local` memilih mesin lokal |
| `dependsOn` | Nama langkah yang harus selesai terlebih dahulu |
| `timeout` | Batas waktu langkah dalam milidetik; default lima menit, maksimum 24 jam |
| `retries` | Percobaan tambahan, 0–5; hanya gunakan dengan operasi yang dapat diulang |
| `env` | Entri lingkungan eksplisit |
| `condition` | Ekspresi parameter kecil, seperti `params.enabled` atau `params.stage == 'test'` |

Skrip Xec menerima `params`, `$` untuk perintah lokal, dan `$target` untuk target yang dipilih. TypeScript berjalan di proses anak lokal; memilih node jarak jauh tidak memindahkan interpreter tersebut ke node. Gunakan `$target` untuk perintah jarak jauh. Server menyelesaikan kredensial SSH dari registri node dan brankas serta memerlukan kunci host yang tepercaya. Browser tidak pernah menerima kredensial.

Langkah shell menerima parameter sebagai JSON `OMNITRON_PARAMS`. Substitusi sumber `{{parameter}}` ditolak. Kondisi yang tidak didukung dan pemicu cron/webhook ditolak alih-alih diabaikan secara diam-diam; rilis ini mendukung pemicu manual. Xec memvalidasi graf dependensi lengkap sebelum langkah apa pun dijalankan.

Mulai Omnitron 0.3.5 dengan Xec Ops 0.11.4, langkah shell SSH menerima lingkungan yang dideklarasikan dan `OMNITRON_PARAMS`. Callback lokal masih dapat membaca lingkungan pengontrol. Konfigurasikan kredensial dan jalur pada node yang memilikinya.

## Menjalankan rilis yang disematkan {#execute-a-pinned-release}

Gunakan `kind: 'release'` ketika suatu operasi harus menjalankan anggota terkompilasi dari rilis aplikasi yang terpasang. Definisi menyematkan artefak produsen dan entri yang relatif terhadap paket. Omnitron memverifikasi instalasi yang dipilih dan menggunakan Node milik pemilik eksekusi residen melalui eksekutor Xec yang ada. Definisi tersebut tidak memuat jalur instalasi fisik maupun jalur interpreter.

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

`artifact` mencatat `releaseId`, `manifestSha256`, `artifactSha256`, `producerApp`, `projectCommit`, dan `frameworkCommit`. Artefak yang diimpor tetap mempertahankan produsennya; eksekusi mencatat rilis konsumen yang dipilih secara terpisah. Entri harus berupa anggota JavaScript terkompilasi fisik dari closure terverifikasi yang sama. Argumen berupa elemen array literal; parameter tetap berupa JSON di `OMNITRON_PARAMS`.

Siapkan dan pilih rilis melalui siklus hidup stack biasa sebelum menerima pipeline. Proses penerimaan memeriksa kembali instalasi, identitas sumber, rilis yang dipilih, deklarasi, lingkungan, dan pengikatan pemilik native sebelum setiap percobaan. Proses ini tidak memasang atau menyiapkan artefak yang hilang, menyediakan infrastruktur, mengubah pilihan rilis, atau memulai aplikasi. Kontrak ini mendukung stack lokal yang dimiliki secara independen; target rilis jarak jauh ditolak. Kontrak ini mempertahankan pemilik yang diterima selama eksekusi berlangsung. Verifikasi penuh yang berulang dapat memakan biaya tinggi untuk closure berukuran besar.

Gunakan perintah simpan/jalankan pipeline biasa atau editor Advanced JSON pada Console. Penyimpanan akan mempertahankan target dan argumen. Mengubah pemilik dapat mengubah instalasi fisik terverifikasi tanpa mengubah definisi logis, ID, atau riwayat; memilih produsen yang berbeda memerlukan pembaruan eksplisit yang ditinjau. Detail eksekusi menampilkan artefak, pohon instalasi, eksekutabel, target, masa hidup pemilik native, ID proses, dan sidik jari lingkungan per percobaan. Nilai-nilai lingkungan tidak disalin ke dalam bukti tersebut.

Langkah rilis tidak dapat menetapkan `PATH`, `NODE_OPTIONS`, atau `NODE_PATH`. Aplikasi terverifikasi menyediakan opsi Node khusus sumber dayanya sendiri. Kontrol loader `LD_*` dan `DYLD_*` yang diwarisi atau dideklarasikan ditolak; jalur pustaka Linux hanya diturunkan dari closure terverifikasi. `cwd` harus berupa direktori fisik absolut, dan keluaran aplikasi harus berada di luar instalasi yang bersifat immutable.

## Peninjauan dan otoritas {#review-and-authority}

Setiap metode pipeline publik memerlukan `admin`. Pemanggilan akan memvalidasi ulang sesi manusia, termasuk peran akunnya saat ini. Mutasi sensitif harus menulis intensi audit sebelum berlaku; penulisan audit yang gagal akan menolak operasi. Soket Unix khusus pemilik tetap menjadi antarmuka administratif yang diotorisasi oleh OS.

Tinjauan eksekusi menampilkan sumber, nama dan ID target, direktori kerja, dependensi, percobaan ulang, kondisi, dan lingkungan. Buka setiap langkah sebelum menerimanya.

Definisi membawa `revision` SHA-256. Console mengirimkan revisi yang ditampilkan untuk ditinjau; CLI mengambil definisi yang dipilih sesaat sebelum penerimaan. Pemanggil RPC langsung dan MCP harus menyertakan `expectedRevision` baik untuk eksekusi maupun pembaruan. Jika sumber, target, lingkungan, atau bidang definisi tersimpan lainnya berubah, penerimaan gagal sebelum memasukkan eksekusi. Ini merupakan kontrol konkurensi optimistik, bukan alur kerja persetujuan multi-orang yang terpisah.

Riwayat per langkah mencatat digest dari definisi yang diterima, ID target, aktor, percobaan, waktu, hasil, dan stdout/stderr yang dibatasi. Penerimaan baru secara privat menyimpan definisi yang diserialisasi untuk pemulihan batas langkah. Penerimaan tersebut tidak mengarsipkan direktori kerja sembarang atau menyelesaikan efek eksternal yang tidak diketahui.

## Meningkatkan integrasi yang ada {#upgrading-existing-integrations}

Tinjau definisi tersimpan dan pemanggilnya saat meningkatkan kontrak pipeline:

- Nama langkah adalah pengidentifikasi stabil yang terdiri dari 1–80 huruf, angka, garis bawah, titik, atau tanda hubung. Perbarui referensi dependensi saat mengganti nama langkah.
- Pemanggil RPC langsung mengambil definisi dan mengirimkan nilai `revision`-nya sebagai `expectedRevision`. Sebelum memperbarui, pastikan `conditionalUpdates: true` ada dalam respons tersebut; daemon yang lebih lama mengabaikan bidang permintaan tambahan dan tidak dapat menegakkan prasyarat pembaruan. Operator berulang harus menyematkan revisi yang telah ditinjau dan menghentikan pengiriman setelah terjadi konflik hingga operator meninjau perubahan; operator tidak boleh secara otomatis menerima definisi yang lebih baru.
- Ganti interpolasi sumber dengan parameter data dan hapus deskriptor pemicu yang tidak didukung. Penjadwal eksternal yang ada dapat terus mengirimkan eksekusi manual.
- Integrasi baru yang terikat rilis menggunakan `kind: 'release'` dan identitas artefak produsen. Pemilik menyelesaikan jalur eksekutabel fisik. Definisi shell yang ada yang membandingkan jalur absolut atau nilai `PATH` yang dihasilkan memerlukan pemanggil yang ditinjau secara terpisah dan pembaruan definisi kondisional eksplisit; kontrak framework ini tidak menulis ulang definisi tersebut secara otomatis.

Validasi definisi yang diperbarui sebelum mengaktifkan pengiriman berulang. Mendaftarkan ulang definisi terpisah dari menjalankan langkah penerapan atau publikasinya.

Aplikasi berulang yang disematkan tidak secara otomatis menyematkan program yang diluncurkan oleh langkah shell. Kemas titik entri sekali jalan bersama aplikasi dan gunakan target rilis untuk anggota terkompilasi tersebut. Pisahkan direktori data yang dapat diubah. Pengirim harus mewajibkan target, argumen, lingkungan, dan revisi yang telah ditinjau. Berpindah ke produsen lain memerlukan pembaruan definisi kondisional eksplisit; pengirim tidak boleh diam-diam menerima pipeline yang berubah atau mengompilasi pembantu dari checkout pengembangan selama eksekusi produksi.

## Progres dan kegagalan {#progress-and-failure}

Console menampilkan status setiap langkah, waktu yang berlalu, jumlah percobaan, kode keluar, dan keluaran. Buka sebuah eksekusi untuk melihat detail; tabel riwayat mengambil ringkasan tanpa mengunduh keluaran setiap eksekusi. Penyegaran yang gagal ditampilkan sebagai data usang. Pada jendela sempit, detail menggunakan seluruh viewport dan kode/keluaran yang panjang tetap berada di dalam area gulirnya.

`omnitron pipeline cancel <run-id>` pertama-tama mencatat `cancelling`, mengirim sinyal ke pekerjaan aktif, dan menunggu penghentian eksekutor sebelum mengembalikan status terminal. Langkah dependen tidak dimulai setelah pembatalan. Mulai ulang daemon menandai eksekusi yang belum selesai sebagai `interrupted`; daemon tidak pernah memutar ulang operasi secara otomatis. Periksa efek eksternal sebelum mencoba ulang eksekusi yang terganggu.

Percobaan rilis menyimpan bukti eksekusi `prepared`, `started`, `completed`, atau `unconfirmed`. Jika eksekusi dimulai tetapi pengikatan atau penyelesaian tahan lamanya tidak dapat dikonfirmasi, percobaan berstatus `unconfirmed` dan percobaan ulang otomatis ditolak. Pemulihan menandai percobaan prepared/started yang belum selesai sebagai unconfirmed sambil mempertahankan percobaan yang selesai. Tidak adanya pengakuan pemunculan proses tidak membuktikan bahwa tidak ada efek yang terjadi. Periksa efek sebelum menjalankan lagi secara eksplisit. Bukti pemilik adalah sebuah observasi, bukan lease proses sistem operasi atau jaminan eksekusi tepat satu kali.

Grup proses lokal dan kanal SSH Xec berpartisipasi dalam pembatalan. Perintah yang sengaja melepaskan proses jarak jauh dapat bertahan melampaui kanal SSH-nya; penutupan kanal bukanlah bukti bahwa setiap efek samping jarak jauh telah berhenti. Gunakan pekerjaan Omnitron terkelola atau playbook yang dapat dibalikkan secara eksplisit untuk layanan berumur panjang.

## Kepemilikan SSH dan efek yang tidak pasti {#ssh-ownership-and-uncertain-effects}

Omnitron mengelola otorisasi, identitas node tepercaya, status operasi tahan lama, audit, dan presentasi. Xec mengelola autentikasi SSH, verifikasi host, penggunaan ulang koneksi, kanal, SFTP, penerusan, dan pembatalan. Aplikasi harus menggunakan API Xec dan tipe publiknya alih-alih mengimpor pustaka transportasinya atau menambahkan connection pool paralel.

Xec 0.12 membedakan `outcome-unknown` dari kegagalan perintah yang diketahui: kehilangan balasan setelah pengiriman tidak membuktikan apakah suatu operasi telah berjalan. Batas eksekusi menolak pemutaran ulang otomatis dan mengekspos `recoverable: false`. Periksa efek jarak jauh atau rekonsiliasi tanda terima operasi sebelum mencoba ulang secara eksplisit. Gangguan SFTP dapat meninggalkan tujuan yang tidak lengkap; pembantu unggah/unduh bukanlah transaksi penerapan atomik. Model operasi tahan lama Omnitron harus mempertahankan pembedaan tersebut baik melalui CLI maupun Console.

[Daftar periksa rilis](./release-readiness.md) membedakan kandidat sumber terverifikasi ini dari perilaku armada yang terpasang. Publikasi dependensi dan aktivasi terkoordinasi tetap menjadi langkah terpisah. Aplikasi yang ada tidak memerlukan dependensi transportasi SSH langsung.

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

Persistensi keluaran dibatasi dan ditunggu, menerapkan backpressure alih-alih memulai penulisan basis data tanpa batas. Aliran SSH Xec mematuhi backpressure penulisan dan menghindari penangkapan kedua yang tidak terbatas. Riwayat melaporkan pemotongan secara eksplisit. Nilai parameter/kredensial yang diketahui dan blok kunci privat disensor; penyensoran dilakukan dengan upaya terbaik dan tidak menggantikan isolasi rahasia.

Daemon mengekspos penghitung eksekusi dan histogram durasi dengan label terbatas melalui jalur metrik Titan yang ada. Kode, parameter pengguna, dan ID eksekusi bukan merupakan label metrik. Lihat [Observabilitas](./observability.md) untuk menanyakan sinyal dan [Akses Console](./access.md) untuk hak akses efektif.

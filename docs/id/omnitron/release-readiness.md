---
id: "id/omnitron/release-readiness"
slug: "/id/docs/omnitron/release-readiness"
title: "Kesiapan rilis"
description: "Rencana implementasi dan penerimaan berurutan untuk control plane, eksekusi, keamanan, Console, dan integrasi paket."
locale: "id"
canonicalId: "omnitron/release-readiness"
canonicalSha256: "05c065ab86797f86"
---

# Kesiapan rilis {#release-readiness}

Halaman ini mendefinisikan gerbang implementasi dan penerimaan. Halaman ini bukan laporan status rilis langsung. Setiap gerbang memerlukan kode, pengujian adversarial, dokumentasi, dan verifikasi paket. Aktivasi suatu instalasi memerlukan catatan yang ditinjau tersendiri. Lacak status **diimplementasikan**, **diverifikasi**, dan **diaktifkan** secara terpisah: pengujian sumber yang lolos tidak membuktikan bahwa armada yang sedang berjalan telah menerima perbaikan. Gunakan tanda terima kualifikasi kandidat dan status masing-masing instalasi untuk keputusan tersebut.

Cakupannya meliputi pemblokir rilis yang telah diketahui dan keterbatasan produk yang teridentifikasi sebelumnya. Jangan menunda suatu item secara diam-diam dengan mengganti namanya menjadi fitur peta jalan. Jika dependensi eksternal menghambat penyelesaian, catat dependensi pastinya dan pertahankan kapabilitas tersebut tetap tidak tersedia atau dibatasi secara eksplisit hingga kriteria penerimaannya terpenuhi.

## Kualifikasi npm akhir {#final-npm-qualification}

Bekukan satu commit sumber dan siapkan batch arsipnya secara persis. Periksa tanda terima dengan `--status`. Khususkan `--finish` untuk [penerbit resmi](../community/contributing.md#release-process) di registri Omnitron.

```sh
pnpm exec xec release <version> --prepare
pnpm exec xec release <version> --status
pnpm exec xec release <version> --finish
```

Persiapan membangun dan mengemas sekali, lalu menyimpan arsip sebelum memeriksa tiga konsumen npm independen: runtime minimal, seluruh paket publik secara bersamaan, dan Lumen secara mandiri. Masing-masing memverifikasi identitas arsip yang terpasang dan menjalankan audit; konsumen Lumen juga memeriksa perilaku SSR, MCP, dan browser. `release.json` ditulis hanya setelah penerimaan dan pembersihan berhasil. Konsumen yang ditolak dapat mencoba ulang penerimaan terhadap produsen dan byte arsip yang sama; input yang berubah atau arsip yang rusak menolak penggunaan ulang.

`--status` dan publikasi memverifikasi inventaris arsip yang diterima, tanda terima produsen dan penerimaan kanonis, commit sumber, resep, kebijakan, dan lockfile dependensi. Publikasi tidak mengulang build, pemeriksaan konsumen, atau hashing pohon runtime. Proses publikasi dapat menggunakan versi Node atau lingkungan yang berbeda dari produsen yang tercatat. Penerimaan yang hilang, pembersihan yang tidak lengkap, atau bukti yang berubah akan memblokir publikasi.

Kualifikasi runtime merupakan operasi terpisah:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

Operasi ini memverifikasi persiapan yang diterima sebagai build bersih pertama, melakukan build independen kedua, serta mewajibkan CI ditambah transisi/rollback native pada versi Node yang dikonfigurasi. Perbandingan, CI, dan kualifikasi native berjalan secara bersamaan dan menyimpan bukti tahapannya masing-masing. Tahap yang gagal atau tidak tersedia tetap berstatus gagal atau tidak tersedia; penerimaan npm tidak menggantikannya. Pembaruan runtime terkelola memerlukan kualifikasi ini. Kualifikasi runtime yang lengkap bukan merupakan prasyarat untuk publikasi npm.

Penerimaan runtime juga mencakup kontrak admisi instalasi target:

1. Admisi rilis jarak jauh menggunakan protokol resident owner yang terverifikasi dan target Node persis yang akan digunakan instalasi tersebut. Aplikasi yang dibekukan memiliki SDK-nya sendiri; kesamaan dengan commit Git milik owner bukanlah kontrak kompatibilitas. Identitas yang hilang, protokol owner yang tidak didukung, closure yang tidak lengkap, atau target yang berbeda harus menolak pengiriman. Lihat [admisi rilis](./releases.md).
2. Pemeriksaan compiler dan linter mencakup kode produksi dan semua fixture pengujian. Pengujian server Omnitron mewarisi opsi backend yang ketat; pengujian Console menggunakan konfigurasi browser-nya. Keduanya termasuk dalam typecheck workspace normal.
3. Kualifikasi native mengirimkan aplikasi yang dibangun dengan SDK kandidat melalui execution owner sebelumnya, memverifikasi graf dependensi privatnya, menggunakan kembali instalasi yang terverifikasi, dan memulihkan aplikasi yang dipertahankan. Versi controller yang cocok saja bukan bukti kompatibilitas aplikasi. Catat penerimaan CLI dan Console secara terpisah dari fixture terisolasi.

Jangan menggunakan ulang hasil yang lolos dari commit sebelumnya sebagai bukti untuk commit yang dipilih. Persiapan dan publikasi tidak mengaktifkan armada. Setiap jeda langsung yang diperlukan membutuhkan rencana transisi, verifikasi, dan rollback yang eksplisit terlebih dahulu.

Untuk ekspor SDK pengelola, jalankan gerbang reproduksibilitas dari repositori sumber:

```sh
pnpm check:reproducibility --revision <full-commit> --out /absolute/new/qualification
```

Perintah mandiri ini menjalankan instalasi beku biasa dan build lengkap di dua checkout independen, lalu membandingkan runtime yang disegel maupun setiap arsip paket yang dinormalisasi. Output yang berhasil berisi `runtime/`, `sdk/framework-manifest.json`, arsip SDK, dan `QUALIFICATION.json`. Perlakukan tanda terima kualifikasi sebagai penanda penyelesaian; direktori parsial bukan merupakan ekspor yang diterima. Tanpa `--revision`, commit yang dipilih adalah `HEAD`.

[Alur kerja rilis pengelola](../community/contributing.md#release-process) menggunakan kembali persiapan yang diterima sebagai build reproduksibilitas pertama, sedangkan perintah mandiri membuat keduanya dari awal. Lakukan ekspor dari arsip yang terverifikasi. Status Git yang bersih tidak menjadikan direktori build yang sudah ada bersifat kanonis: publikasi Console mempertahankan aset ber-hash yang lebih lama agar tab yang terbuka dapat terus memuat chunk-nya. Generasi yang dilayani tersebut tidak termasuk dalam arsip SDK baru. Jangan mengganti arsip persiapan yang disegel dengan pengemasan ulang checkout kerja di kemudian hari.

## Invarian {#invariants}

- Satu proyek memiliki beberapa lingkungan/stack; suatu alokasi mengidentifikasi proyek, stack, workload, revisi, dan inkarnasi node-nya. Nama tampilan dan alamat jaringan tidak menetapkan kepemilikan.
- Kysera memiliki primitif basis data dan mekanisme migrasi; Titan menyediakan siklus hidup, kebijakan, kontrak, dan integrasi yang dapat digunakan kembali; Omnitron memiliki intensi dan operasi infrastruktur. Xec memiliki eksekusi dan SSH; Prism memiliki interaksi yang dapat digunakan kembali.
- CLI, Console, dan agen menggunakan kontrak server, izin, jurnal operasi, dan alasan diagnostik yang sama. Klien tidak pernah menentukan apakah suatu operasi aman.
- Setiap mutasi diadmisikan terhadap otoritas saat ini dan sumber daya yang tepat. Timeout berarti hasil yang tidak diketahui hingga direkonsiliasi, bukan keberhasilan dan bukan izin untuk memutar ulang.
- Aplikasi yang berjalan, eksperimen yang disematkan, data, dan bukti historis tetap bertahan melewati pembaruan pengembangan dan backend. Penggantian process-owner memerlukan rencana jeda dan rollback yang ditinjau. Build sumber menggunakan output terisolasi.
- Fitur opsional tetap dapat diimpor secara independen. Daemon dasar tidak memerlukan SDK agen, editor browser, akun cloud, atau layanan konsensus.

## Gerbang pengiriman terurut {#ordered-delivery-gates}

| Gerbang | Batas implementasi dan arsitektur | Bukti penerimaan | Bergantung pada |
| --- | --- | --- | --- |
| G00 — Baseline | Menginventarisasi revisi sumber, artefak aktif, pemilik, PID/waktu mulai aplikasi, skema basis data, tanda terima replikasi, dan lingkungan eksperimen yang dipatok. Menetapkan lingkungan pengujian terisolasi yang dapat diulang serta fixture kegagalan. | Inventaris sebelum/sesudah, artefak rollback yang imutabel, tidak ada penggantian dependensi langsung selama pengembangan. | — |
| G01 — Otoritas klaster | Menghapus otoritas pemilihan anonim; mengikat identitas mesin ke operasi yang diizinkan. Mengganti asumsi kepemimpinan yang volatil dengan koordinasi yang tahan lama, semantik kegagalan eksplisit, dan fencing. Menolak publikasi jaringan yang tidak aman dengan kredensial administrator bawaan (seeded). Menyatakan secara tepat ketersediaan basis data/koordinasi yang dibutuhkan klaster. | Pengujian identitas palsu, replay, epoch kedaluwarsa, restart, pengontrol konkuren, partisi, basis data hilang, dan respons tertunda. Tidak ada kepemimpinan atau efek yang diterima pada otoritas yang tidak pasti. | G00 |
| G02 — Siklus hidup stack | Penghentian yang dikonfirmasi node dengan kepemilikan proyek/stack/alokasi yang tepat, serialisasi, dan identitas operasi yang tahan lama. Mempertahankan observasi jarak jauh dan infrastruktur pada kegagalan parsial. Menangani percobaan ulang, balasan hilang, node tidak terjangkau, dan identitas deployment lama tanpa menghentikan stack lain. | Pengujian multi-node dengan satu node tidak terjangkau, kegagalan penghentian, inkarnasi kedaluwarsa, restart pengontrol, dan permintaan berulang. CLI/Console sepakat mengenai hasil stopped, partial, dan unknown. | G01 |
| G03 — Xec SSH | `@xec-sh/ssh` memiliki implementasi protokol yang telah ditinjau yang diturunkan dari `ssh2`, atribusi MIT-nya, kontrak klien, SFTP, dan lease koneksi. Xec Core mengadaptasi paket tersebut untuk eksekusi perintah; aplikasi tidak menambahkan klien SSH atau kebijakan protokol lain. Mengaudit cacat upstream dan fork yang dimiliki; memverifikasi trust, streaming, PTY/resize, forwarding, pembatalan, dan tenggat waktu. Tipe publik dan protokol harus dapat diinstal dan bekerja dari arsip yang sama. | Fixture interoperabilitas OpenSSH independen; autentikasi kata sandi/kunci/agen; ketidakcocokan host-key; transfer Unicode/biner; kanal paralel; backpressure; transfer terinterupsi; pembersihan tunnel; tidak ada proses, deskriptor, atau rahasia yang bocor. Pemeriksaan batas dependensi membedakan impor langsung dari entri lock transitif. Mereproduksi laporan upstream yang relevan dan mencatat mitigasinya. | G00; G02 sebelum aktivasi fleet |
| G04 — Kebijakan akses bersama | Melengkapi grant berbasis sumber daya, peran kustom, penolakan eksplisit, batas delegasi, pencabutan sesi, dan penangguhan akun di lapisan kebijakan bersama. Memisahkan identitas manusia, layanan, dan agen; kredensial mesin berhak istimewa tidak dapat menjadi delegasi pengguna. Merancang MFA/SSO sebagai adaptor identitas opsional dengan pendaftaran dan pemulihan yang teruji. | Matriks izin/tolak yang sama melalui HTTP, Netron, CLI, dan Console; isolasi lintas proyek; pencabutan langsung; pengujian eskalasi hak istimewa dan sesi kedaluwarsa; pengujian integrasi aplikasi. | G01 |
| G05 — Transaksi rilis | Menemukan semua workspace yang dapat dipublikasikan; memvalidasi ekspor dan urutan dependensi. Membuat dry-run bersifat baca-saja, tag prarilis benar, perubahan git terlingkup, push tag tepat, dan publikasi parsial dapat dilanjutkan tanpa menimpa versi yang sudah dipublikasikan. Memperbaiki entry point publikasi yang hilang. | Registri sandbox dan remote git yang mencakup publikasi terinterupsi, versi yang sudah ada, tag divergen, tree kotor, eksekusi ulang, dan prarilis; inventaris paket tidak memiliki kelalaian. Publikasi tetap menjadi tindakan operator yang terpisah. | G00 |
| G06 — Integrasi registri | Merilis artefak Xec/Kysera yang terverifikasi, menggunakan versi registri di Omnitron dan manifes aplikasi, serta menghapus jalur sibling/override vendor saat rilis. Mempertahankan workspace pengembangan yang disengaja sebagai mode eksplisit. Menjaga migrasi tetap dapat diakses melalui fasad Omnitron. | Instalasi/build/pengujian bersih dari tarball saat repositori sibling tidak tersedia; manifes dan lock cocok; pemeriksaan penutupan runtime dan migrasi untuk setiap aplikasi. | G03, G04, G05 |
| G07 — Gerbang kualitas wajib | Memperbaiki kesalahan lint/tipe, fixture usang, dan perintah pengujian yang menutupi kegagalan. Mewajibkan lint, kompilator, pengujian unit/integrasi/keamanan yang bermakna, ekspor paket, dokumentasi, dan pemeriksaan instalasi bersih di CI. Mengisolasi fixture layanan dan mempertahankan kegagalan asli saat pembersihan. | Pengujian merah menggagalkan CI; fixture wajib yang tidak tersedia gagal secara jelas; matriks Node/platform yang didukung lolos; situs web dibangun dengan pemeriksaan tautan/konten. | G01–G06; perluas untuk setiap gerbang berikutnya |
| G08 — Diagnostik tahan lama | Melengkapi pengakuan log/metrik/audit, antrean terbatas, pensinyalan kegagalan, dan anggaran kueri. Mempertahankan stempel waktu yang tepat/batas multibaris, identitas deduplikasi, dan celah historis eksplisit. Menambahkan kursor yang dapat dilanjutkan dan adaptor notifikasi Titan dengan pengiriman tahan lama, percobaan ulang, dan visibilitas dead-letter. | Pengujian crash/timeout/replay/beban, rekonsiliasi sumber-ke-basis-data, perilaku memori/penyimpanan terbatas, kode diagnostik identik di CLI/Console. Efek sensitif memiliki bukti audit yang tahan lama atau ditolak. | G01, G02, G04 |
| G09 — Topologi kanonis | Melengkapi model lingkungan, alokasi, pengikatan sumber daya, dan rute, termasuk kontrak layanan lintas proyek yang terisolasi serta Docker/bare-metal/multi-node. Memperluas editor topologi dan model baca yang ada; tidak memperkenalkan registri proyek paralel. | Konfigurasi portabel round-trip; kepemilikan tidak ambigu; sisi dependensi dari bukti yang dideklarasikan dan diamati; bukti kedaluwarsa/hilang dibedakan; editor dapat diakses pada ukuran sempit dan lebar. | G02, G04, G08 |
| G10 — Operasi tahan lama dan pemulihan | Menggunakan kembali satu siklus hidup rencana/admisi/eksekusi/verifikasi yang dipersistensikan untuk deployment, migrasi, penggantian, dan penskalaan. Menambahkan fencing inkarnasi node, reservasi kapasitas, domain kegagalan, pool cadangan, anggaran kesiapan, dan kompensasi. Pemulihan stateful memerlukan kontrak data dan fencing khusus penyedia. | Crash pengontrol di setiap transisi; pengiriman duplikat; kehilangan node; kapasitas habis; pemilik kedaluwarsa; penggantian stateless yang aman; latihan pemulihan dan rollback stateful khusus penyedia. Tidak ada replay buta atau failover data otomatis. | G01, G02, G08, G09 |
| G11 — Otomasi Xec | Menyimpan revisi eksekusi dan input yang imutabel, menampilkan validasi/kemajuan/output, serta menambahkan penjadwalan/admisi webhook yang tahan lama. Memisahkan pekerjaan yang dapat di-restart dari efek yang memerlukan rekonsiliasi. Eksekusi tidak tepercaya menggunakan batas isolasi aktual dengan anggaran sumber daya dan rahasia. | Kesetaraan CLI/Console; penolakan perusakan artefak; perilaku batal/restart; deduplikasi pemicu; batas pelarian sandbox; konsumsi output dan sumber daya terbatas. | G03, G04, G08, G10 |
| G12 — Adaptor agen | Adaptor SDK penyedia opsional menggunakan identitas terdelegasi dan kontrak operasi yang ditinjau yang sama. Mendukung analisis log, metrik, topologi, dan peringatan sebelum eksekusi berhak istimewa. Menyelesaikan autentikasi langganan/API dari kontrak penyedia yang didukung, tanpa mewarisi token administrator. | Penegakan per-alat, sumber daya, waktu, dan anggaran di server; grant yang dicabut menghentikan efek berikutnya; persetujuan rencana persis; audit yang dapat direproduksi; tidak ada bypass terminal sembarangan. | G04, G08, G10, G11 |
| G13 — Berkas dan terminal | Mempertahankan model panel ganda/multi-panel sambil menambahkan aliran transfer Netron yang efisien, salinan node-ke-node yang dapat dilanjutkan, pemeriksaan konflik/versi, pratinjau terbatas, dan penyuntingan aman. Melengkapi umpan balik siklus hidup SSH serta pemulihan/penyambungan ulang sesi yang diotorisasi secara eksplisit. | Salin/sunting node nyata dengan perubahan izin, pembatalan, koneksi ulang, transfer parsial, dan penyuntingan konkuren; pengujian pelarian jalur/symlink; kepemilikan dan kedaluwarsa sesi; verifikasi papan ketik dan ukuran seluler. | G03, G04, G08 |
| G14 — Konsistensi produk Console | Menerapkan satu model interaksi Prism pada navigasi, tabel, filter, menu, dialog, log, topologi, metrik, berkas, dan SSH. Pengakuan segera, kemajuan operasi, coba ulang/batal, dan kesalahan yang dapat ditindaklanjuti berbagi status backend. Membatasi cakupan perintah papan ketik tanpa menjebak fokus; mengekspos pintasan yang mudah ditemukan. Mengurangi bundel awal berdasarkan batas kapabilitas. | Alur peramban untuk cakupan administrator/operator/viewer/kustom, penggunaan khusus papan ketik, pemulihan fokus, label pembaca layar, viewport sempit/lebar, koneksi ulang, dan operasi lambat/gagal; anggaran bundel dan rendering terukur. | G02, G04, G08–G13 |
| G15 — Penerimaan terkoordinasi | Membangun kandidat tersegel, memverifikasi ekspansi migrasi dan rollback, mengaktifkan backend tanpa mengubah pemilik aplikasi jika memungkinkan, lalu memvalidasi aplikasi dan antarmuka publik. Memublikasikan dokumentasi paket/API/operasi lengkap dan catatan rilis dengan batasan tersisa yang dinyatakan secara tepat. | Rangkaian instalasi bersih penuh, build situs web, pemeriksaan peran/SSH/berkas/deploy melalui CLI dan Console nyata, identitas aplikasi stabil, rekonsiliasi replikasi dan tanda terima, artefak eksperimen terlindungi tidak berubah. | G00–G14 |

G05 dapat disiapkan sementara tidak ada perubahan runtime aktif yang tertunda. G07 berkembang bersama setiap gerbang yang diimplementasikan; gerbang ini tidak ditunda hingga akhir. Kemajuan berlangsung melalui komit kecil yang dapat ditinjau. Versi paket menjadi kandidat rilis hanya setelah runtime, tipe publik, dan artefak terkemasnya lolos kontrak yang sama. Kompatibilitas SDK juga memerlukan peningkatan versi dan rollback aplikasi melalui pemilik residen yang sama, termasuk instalasi pengembangan yang jalur bootstrap-nya tetap tidak berubah. Catat kapabilitas pemilik `applicationRuntimeResolution: 1` secara terpisah dari versi backend. Pengaktifan pemilik baru dan impor shell baru tidak memenuhi syarat transisi tersebut.

## Kontrak aktivasi dan rollback {#activation-and-rollback-contract}

Setiap catatan aktivasi menyebutkan digest saat ini dan kandidat, proses yang terdampak, perubahan konfigurasi/skema, perintah persis, tenggat kesiapan, probe penerimaan, pemicu rollback, dan perintah rollback. Buat cadangan sebelum pengalihan dan verifikasi artefak rollback sebelum meminta jeda. Jangan perlakukan pengalihan khusus backend sebagai izin untuk mengganti pemilik eksekusi atau me-restart aplikasi.

Perubahan skema aditif yang kompatibel tetap berlaku selama rollback biner; rollback skema destruktif memerlukan keputusan pemulihan data yang terpisah. Verifikasi biner lama dan baru yang didukung terhadap skema yang diperluas. Untuk perubahan siklus hidup jarak jauh, pertahankan observasi dan pemulihan tetap tersedia meskipun sebuah node tidak dapat mengonfirmasi efek.

Catatan rilis harus membedakan kegagalan, penantian kesiapan domain, dan bukti yang tidak tersedia. Catatan rilis tidak boleh menyatakan keberhasilan dari indikator proses yang hijau, menyembunyikan peringatan dengan melonggarkan ambang batasnya, atau menyimpulkan bahwa proses yang tidak terjangkau telah berhenti. Identitas eksperimen yang ada dan celah historis tetap utuh.

### Meluncurkan sekelompok perubahan {#roll-out-a-group-of-changes}

Pilih satu komit sumber bersih untuk batch tersebut dan tunggu eksekusi CI-nya. Bangun untuk setiap OS target, arsitektur, dan runtime Node. Catat revisi backend, pemilik proses, dan Console saat ini secara terpisah, bersama identitas dan kesehatan aplikasi. Pengalihan backend dapat memajukan pengontrol sementara pemilik yang ada terus menjalankan aplikasi.

Perbarui satu node pengujian terlebih dahulu. Sebelum berpindah ke node berikutnya, periksa RPC terautentikasi, pengakuan replikasi yang maju, pengiriman catatan log baru, dan kesehatan aplikasi terhadap baseline. Pada pengontrol yang melayani Console, verifikasi juga versi aset yang dipublikasikan dan uji UI yang terdampak. Jika fitur baru memerlukan pemilik yang berbeda atau restart Console, dokumentasikan proses yang terdampak, kriteria penghentian, artefak rollback, dan anggaran pemulihan sebelum membuka jendela tersebut. Catat revisi terakhir yang diterima untuk setiap komponen dan node.

## Kontrak dokumentasi {#documentation-contract}

Perbarui dokumentasi lapisan pemilik bersamaan dengan kode: Xec untuk eksekusi,
Kysera untuk primitif basis data, Titan untuk integrasi yang dapat digunakan ulang, Omnitron untuk
operasi dan Console, serta repositori aplikasi untuk perilaku spesifik domain.
Sediakan jalur kerja singkat terlebih dahulu, diikuti konfigurasi, semantik kegagalan/pemulihan,
izin, dan contoh. Dokumentasi kerangka kerja publik menggunakan proyek sampel
generik; detail penerapan privat disimpan dalam bukti operator di luar paket.

Arsitektur terperinci tetap berada di [Control plane tangguh](./resilient-control-plane.md).
Rencana ini menyediakan urutan pengiriman dan gerbang penerimaan, bukan arsitektur tandingan.


## Bukti implementasi saat ini {#current-implementation-evidence}

CI membandingkan artefak rilis dari dua checkout independen. Omnitron 0.4.47
menggunakan kontrak Xec `^0.13.11` yang telah diterbitkan untuk inspeksi dan penghentian
sumber daya eksekusi yang tahan lama, produksi rilis yang dipertahankan, serta API `@xec-sh/ssh` yang terpisah
(dengan `scripts/ci/workspace-build.mjs` memverifikasi graf tugas Turbo dan hash masukan,
serta Xec memvalidasi source map mandiri di dalam arsip rilis yang dikemas).
Lockfile yang di-commit mencatat versi yang terselesaikan beserta integritasnya. Persiapan
rilis memeriksa deklarasi maupun versi terpasang sebelum mengubah
versi atau melakukan build. Kualifikasi memeriksa arsip aktual dan graf dependensi yang
terpasang; tanda terima rilis sebelumnya tidak mengkualifikasikan kandidat yang berubah.
Jalur pengiriman npm adalah:

1. Terbitkan dan verifikasi paket-paket Xec yang menyediakan kontrak tersebut.
2. Hasilkan lockfile registri yang sebenarnya dan verifikasi instalasi Omnitron yang dibekukan.
   Alias sumber yang digunakan dalam pengujian terisolasi tidak memenuhi gerbang ini.
3. Siapkan batch arsip tersegel Omnitron dan verifikasi konsumen npm-nya secara persis.
   Terbitkan hanya setelah penerimaan, pembersihan, dan tanda terima kanonis dikonfirmasi.
4. Kualifikasikan konsumen dokumentasi terhadap versi Lumen dan Prism yang telah diterbitkan.

Sebelum memperbarui runtime terkelola, selesaikan secara terpisah perbandingan build
independen, CI, dan transisi/rollback native pada versi Node yang dipilih.
Gunakan kembali bukti hanya melalui kontrak identitas masukan yang terverifikasi dari resep, lalu
terapkan rencana transisi dan rollback instalasi yang telah ditinjau. Kualifikasi
dapat berjalan paralel dengan pengiriman npm; penerbitan tidak mensertifikasi bahwa kualifikasi tersebut lulus.

Ini adalah persyaratan dependensi dan penerimaan, bukan klaim langsung bahwa kandidat yang dipilih
sudah diterbitkan, memenuhi syarat untuk perubahan runtime, atau aktif.

Jalankan `pnpm audit --audit-level low` untuk memeriksa dependensi runtime dan pengembangan,
serta `pnpm check:packages` untuk memverifikasi setiap ekspor publik di dalam arsip yang dikemas.
CI dan persiapan rilis juga menginstal arsip aktual ke dalam konsumen npm independen
dan mengaudit dependensi produksinya: override workspace tidak melindungi
konsumen yang diterbitkan. KB menerbitkan pohon dependensi ekstraksinya yang telah diuji menggunakan
bundled dependencies npm standar. Admisi kerangka kerja memeriksa identitas, berkas, dan
sisi dependensi yang dideklarasikan dari setiap paket yang disertakan, baik dalam instalasi npm maupun setelah
graf aplikasi portabel diwujudkan. Bundel yang tidak dideklarasikan, berkas yang diubah, dependensi yang hilang,
dan tautan arsip tetap ditolak.
Setiap target tetap membutuhkan identitas runtime, bukti peluncuran, dan catatan peluncurannya sendiri.

G09 dan G14 mencakup pemeriksaan Chromium terhadap komponen topologi produksi dan
routing worker-nya. Jalankan `pnpm --filter @omnitron/console test:browser` setelah menginstal
Playwright Chromium. Fixture menguji layanan bersama pada 320, 768, dan 1440 piksel
CSS. Semua tautan yang dideklarasikan harus terender, batas panel dan inspektor harus muat, dan
posisi yang diubah dengan pointer atau papan ketik harus tetap bertahan setelah muat ulang. Pada instalasi yang berjalan,
bandingkan juga jumlah tautan yang terender dengan inventaris dan buka sebuah
koneksi untuk memeriksa buktinya. Lihat [kontrol topologi](./console.md#topology).

Untuk [Tampilan sistem](./console.md#system), baca snapshot baru pada setiap simpul
pelapor, lalu bandingkan nama host dan PID daemon-nya dengan target yang sama yang dipilih melalui
pengontrol di CLI dan Console. CI memeriksa bahwa identitas mesin dapat melaporkan
host-nya sendiri dan tidak dapat menggunakan metode yang menghadap pengguna untuk meneruskan permintaan ke simpul ketiga.

Pengujian penerimaan HTTP daemon menguji liveness dan readiness publik, galat autentikasi untuk lima RPC Health terperinci, serta akses baca manusia dan mesin. Pengujian replikasi menggunakan peer TCP nyata yang mengekspos outbox tanpa perlindungan dan memverifikasi bahwa pengontrol menolaknya. Pengakuan khusus mesin dan rekonsiliasi administratif memiliki pengujian terpisah. Pengujian pemulihan WAL mencakup pengakuan yang hilang, balasan parsial, galat disk, dan penggusuran kapasitas.

G05 menggunakan operasi rilis Xec untuk penemuan workspace, persiapan arsip
imutabel, verifikasi tag, dan rekonsiliasi registri. CI mensimulasikan
penerbitan yang terputus, kelanjutan (resume), digest yang bertentangan, saluran RC, dan
tag yang tidak terkait terhadap endpoint Git dan npm yang terisolasi. Lihat
[prosedur rilis pengelola](../community/contributing.md#release-process).

G01 dan G02 mengimplementasikan admisi penerima bertanda tangan untuk penghentian stack terkelola dan pemulihan rilis aplikasi yang dipertahankan. PostgreSQL
mengidentifikasi pemimpin saat ini dan SQLite mempertahankan epoch tertinggi masing-masing penerima.
Pengujian pengambilalihan memindahkan kepemimpinan setelah langkah aplikasi dan memverifikasi bahwa
pengontrol sebelumnya tidak dapat memensiunkan infrastruktur, bahkan setelah membuat ulang
penerima. Metode protokol simpul memerlukan identitas mesin. Pemindahan kepemimpinan
memerlukan administrator. CLI dan Console menampilkan simpul, epoch, dan hasil tanda terima.
Penerimaan pemulihan memindahkan lease PostgreSQL nyata di antara peluncuran aplikasi berturut-turut dan memeriksa bahwa pengontrol lama tidak dapat mengirimkan peluncuran berikutnya. Pengujian pemilik menguji proses nyata dan bukti rilis. Aktivasi armada dan penerimaan ujung-ke-ujung langsung merupakan gerbang terpisah. Alokasi sebelumnya
memerlukan bukti kepemilikan eksplisit. Provisi, perutean, dan pemulihan stateful
tetap memerlukan fencing khusus operasi.

Kandidat Xec 0.13 pada G03 memindahkan implementasi protokol ke dalam `@xec-sh/ssh`.
Paket ini merupakan fork milik sendiri yang diturunkan dari `ssh2`, dengan atribusi MIT asli;
ini bukan protokol SSH yang baru diciptakan. Paket tersebut menangani autentikasi,
verifikasi host, kanal, SFTP, penerusan (forwarding), dan lease koneksi. Core menangani
adaptasi eksekusi dan memetakan kegagalan jarak jauh ke dalam kontrak hasil umumnya.
Aplikasi SSH langsung mengimpor paket bersama tersebut; otomasi Omnitron menggunakan
adaptor Core dan driver terminalnya menggunakan `SSHClient`.

Kebijakan kepercayaan dan autentikasi merupakan bagian dari identitas koneksi. Koneksi dalam
pool memvalidasi ulang kepercayaan sebelum peminjaman baru; penolakan kepercayaan mencegah
pekerjaan baru tanpa menghentikan lease aktif lainnya secara diam-diam. Pemeriksaan host yang ketat
adalah bawaan. Perintah, listener yang diteruskan, dan transfer mempertahankan batas
permintaan dan pembatalannya masing-masing. Setelah perintah dikirimkan, hilangnya transport
dapat membuat hasilnya tidak diketahui; pembatalan bukanlah bukti bahwa proses jarak jauh
telah berhenti dan tidak pernah mengizinkan pemutaran ulang otomatis. Terowongan aktif mempertahankan lease-nya
melewati batas waktu diam (idle) dan masa hidup. Pembersihan normal berlanjut setelah pelepasan, dan
galat pembersihan tetap dapat diamati oleh pemilik.

Pengujian peer independen dan artefak terpasang dari paket tersebut mencakup paket
rusak, luapan jendela penerimaan (receive-window overflow), penulisan ter-buffer selama penutupan kanal, penulisan
ChaCha bersarang, penanganan respons dan penutupan SFTP, autentikasi, kepercayaan kunci host,
dan pembersihan terbatas. Keberhasilan pengujian sumber adalah bukti untuk masukan sumber tersebut;
hal itu tidak menetapkan penerimaan arsip npm di masa mendatang. G03 dan G06 mewajibkan
pengujian dan impor konsumen publik yang sama terhadap penutupan paket Core/SSH yang dipilih,
tanpa alias sumber saudara yang memasok kontrak yang hilang. Setelah
aktivasi, catat versi yang berjalan dan ulangi pemeriksaan peran, kunci host, dan sesi
melalui CLI dan Console pada simpul target.

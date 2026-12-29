---
id: "id/omnitron/release-readiness"
slug: "/id/docs/omnitron/release-readiness"
title: "Kesiapan rilis"
description: "Rencana implementasi dan penerimaan yang terurut untuk control plane, eksekusi, keamanan, Console, dan integrasi paket."
locale: "id"
canonicalId: "omnitron/release-readiness"
canonicalSha256: "0842e5c70084eb66"
---

# Kesiapan rilis {#release-readiness}

Halaman ini mendefinisikan gerbang implementasi dan penerimaan. Ini bukan laporan
status rilis langsung. Setiap gerbang memerlukan kode, pengujian adversarial,
dokumentasi, dan verifikasi dalam bentuk paket. Aktivasi instalasi memerlukan
catatan tinjauannya sendiri. Lacak status **diimplementasikan**, **diverifikasi**,
dan **diaktifkan** secara terpisah: pengujian sumber yang lolos tidak membuktikan
bahwa armada yang sedang berjalan telah menerima perbaikan. Gunakan tanda terima
kualifikasi kandidat dan status setiap instalasi untuk pengambilan keputusan tersebut.

Cakupannya meliputi pemblokir rilis yang telah diketahui dan keterbatasan produk
yang teridentifikasi sebelumnya. Jangan menunda suatu item secara diam-diam dengan
mengganti namanya menjadi fitur peta jalan. Jika dependensi eksternal menghalangi
penyelesaian, catat dependensi pastinya dan pertahankan kapabilitas tersebut tetap
tidak tersedia atau dibatasi secara eksplisit hingga kriteria penerimaannya lolos.

## Kualifikasi npm final {#final-npm-qualification}

Bekukan satu commit sumber dan siapkan batch arsip pastinya. Periksa tanda terima dengan `--status`. Khususkan `--finish` untuk [penerbit berwenang](../community/contributing.md#release-process) pada registri Omnitron.

```sh
pnpm exec xec release <version> --prepare
pnpm exec xec release <version> --status
pnpm exec xec release <version> --finish
```

Persiapan melakukan build dan pengemasan satu kali, lalu menyimpan arsip tersebut
sebelum memeriksa tiga konsumen npm independen: runtime minimal, semua paket
publik secara bersamaan, dan Lumen secara mandiri. Masing-masing memverifikasi
identitas arsip yang terpasang dan menjalankan audit; konsumen Lumen juga
memeriksa perilaku SSR, MCP, dan peramban. `release.json` hanya ditulis setelah
penerimaan dan pembersihan berhasil. Konsumen yang ditolak dapat mencoba ulang
penerimaan terhadap produsen dan byte arsip yang sama; input yang berubah atau
arsip yang rusak akan menolak penggunaan ulang.

`--status` dan publikasi memverifikasi inventaris arsip yang diterima, tanda terima
produsen dan penerimaan kanonis, commit sumber, resep, kebijakan, dan lockfile
dependensi. Publikasi tidak mengulang build, pemeriksaan konsumen, atau hashing
pohon runtime. Proses penerbitan dapat menggunakan versi Node atau lingkungan yang
berbeda dari produsen yang tercatat. Penerimaan yang tidak ada, pembersihan yang
tidak lengkap, atau bukti yang berubah akan memblokir publikasi.

Kualifikasi runtime adalah operasi terpisah:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

Operasi ini memverifikasi persiapan yang diterima sebagai build bersih pertama,
melakukan build independen kedua, serta mensyaratkan CI ditambah transisi/rollback
native pada versi Node yang dikonfigurasi. Perbandingan, CI, dan kualifikasi native
berjalan secara bersamaan dan menyimpan bukti tahapannya masing-masing. Tahap yang
gagal atau tidak tersedia tetap berstatus gagal atau tidak tersedia; penerimaan npm
tidak menggantikannya. Pembaruan runtime terkelola memerlukan kualifikasi ini.
Kualifikasi runtime yang lengkap bukanlah prasyarat untuk publikasi npm.

Penerimaan runtime juga mencakup kontrak admisi instalasi target:

1. Admisi rilis jarak jauh menggunakan protokol pemilik residen yang terverifikasi
   dan target Node persis yang akan digunakan instalasi tersebut. Aplikasi yang
   dibekukan memiliki SDK-nya sendiri; kesamaan dengan commit Git pemilik bukanlah
   kontrak kompatibilitas. Identitas yang hilang, protokol pemilik yang tidak
   didukung, closure yang tidak lengkap, atau target yang berbeda harus menolak
   pengiriman. Lihat [admisi rilis](./releases.md).
2. Pemeriksaan compiler dan linter mencakup kode produksi dan semua fixture pengujian.
   Pengujian server Omnitron mewarisi opsi backend yang ketat; pengujian Console
   menggunakan konfigurasi perambannya. Keduanya termasuk dalam typecheck ruang
   kerja normal.
3. Kualifikasi native mengirimkan aplikasi yang dibangun dengan SDK kandidat
   melalui pemilik eksekusi sebelumnya, memverifikasi graf dependensi privatnya,
   menggunakan kembali instalasi yang terverifikasi, dan memulihkan aplikasi yang
   dipertahankan. Versi controller yang cocok saja bukan bukti kompatibilitas
   aplikasi. Catat penerimaan CLI dan Console secara terpisah dari fixture yang
   terisolasi.

Jangan gunakan kembali hasil yang lolos dari commit sebelumnya sebagai bukti untuk
commit yang dipilih. Persiapan dan publikasi tidak mengaktifkan armada. Jeda
langsung apa pun yang diperlukan harus memiliki rencana transisi, verifikasi, dan
rollback yang eksplisit terlebih dahulu.

Untuk ekspor SDK pengelola, jalankan gerbang reproduktibilitas dari repositori sumber:

```sh
pnpm check:reproducibility --revision <full-commit> --out /absolute/new/qualification
```

Perintah mandiri ini menjalankan instalasi beku biasa dan build lengkap di dua
checkout independen, lalu membandingkan runtime tersegel serta setiap arsip paket
yang dinormalisasi. Output yang berhasil berisi `runtime/`,
`sdk/framework-manifest.json`, arsip SDK, dan `QUALIFICATION.json`. Perlakukan tanda
terima kualifikasi sebagai penanda penyelesaian; direktori parsial bukanlah ekspor
yang diterima. Tanpa `--revision`, commit yang dipilih adalah `HEAD`.

[Alur kerja rilis pengelola](../community/contributing.md#release-process)
menggunakan kembali persiapan yang diterima sebagai build reproduktibilitas pertama,
sedangkan perintah mandiri membuat keduanya dari awal. Ekspor dari arsip yang
terverifikasi. Status Git yang bersih tidak menjadikan direktori build yang ada
bersifat kanonis: publikasi Console mempertahankan aset ber-hash yang lebih lama
agar tab yang terbuka dapat terus memuat chunk-nya. Generasi yang disajikan
tersebut tidak termasuk dalam arsip SDK baru. Jangan mengganti arsip persiapan
tersegel dengan pengemasan berikutnya dari checkout kerja.

## Invarian {#invariants}

- Satu proyek memiliki beberapa lingkungan/stack; suatu alokasi mengidentifikasi
  proyek, stack, beban kerja, revisi, dan inkarnasi node-nya. Nama tampilan dan
  alamat jaringan tidak menentukan kepemilikan.
- Kysera memiliki primitif basis data dan mekanisme migrasi; Titan menyediakan
  siklus hidup, kebijakan, kontrak, dan integrasi yang dapat digunakan kembali;
  Omnitron memiliki intensi dan operasi infrastruktur. Xec memiliki eksekusi dan
  SSH; Prism memiliki interaksi yang dapat digunakan kembali.
- CLI, Console, dan agen menggunakan kontrak server, izin, jurnal operasi, dan
  alasan diagnostik yang sama. Klien tidak pernah menentukan apakah suatu operasi
  aman.
- Setiap mutasi diizinkan berdasarkan otoritas saat ini dan sumber daya yang tepat.
  Timeout berarti hasil yang tidak diketahui hingga direkonsiliasi, bukan keberhasilan
  dan bukan izin untuk memutar ulang.
- Aplikasi yang berjalan, eksperimen yang disematkan, data, dan bukti historis
  tetap bertahan melewati pembaruan pengembangan dan backend. Penggantian pemilik
  proses memerlukan rencana jeda dan rollback yang ditinjau. Build sumber
  menggunakan output yang terisolasi.
- Fitur opsional tetap dapat diimpor secara independen. Daemon dasar tidak
  memerlukan SDK agen, editor peramban, akun cloud, atau layanan konsensus.

## Gerbang pengiriman terurut {#ordered-delivery-gates}

| Gerbang | Batas implementasi dan arsitektur | Bukti penerimaan | Bergantung pada |
| --- | --- | --- | --- |
| G00 — Garis dasar | Inventarisasi revisi sumber, artefak aktif, pemilik, PID/waktu mulai aplikasi, skema basis data, tanda terima replikasi, dan lingkungan eksperimen yang disematkan. Tetapkan lingkungan pengujian terisolasi yang dapat diulang dan fikstur gangguan. | Inventarisasi sebelum/sesudah, artefak rollback yang tidak dapat diubah, tidak ada penggantian dependensi langsung selama pengembangan. | — |
| G01 — Otoritas klaster | Hapus otoritas pemilihan anonim; ikat identitas mesin ke operasi yang diizinkan. Ganti asumsi kepemimpinan yang volatil dengan koordinasi yang tahan lama, semantik kegagalan yang eksplisit, dan fencing. Tolak publikasi jaringan yang tidak aman dengan kredensial administrator bawaan (seeded). Nyatakan secara tepat ketersediaan basis data/koordinasi apa yang dibutuhkan klaster. | Pengujian identitas palsu, replay, epoch kedaluwarsa, mulai ulang, pengontrol bersamaan, partisi, kehilangan basis data, dan respons tertunda. Tidak ada kepemimpinan atau efek yang diterima pada otoritas yang tidak pasti. | G00 |
| G02 — Siklus hidup stack | Penghentian terkonfirmasi node dengan kepemilikan proyek/stack/alokasi yang tepat, serialisasi, dan identitas operasi yang tahan lama. Pertahankan observasi jarak jauh dan infrastruktur pada kegagalan sebagian. Tangani percobaan ulang, balasan yang hilang, node yang tidak dapat dijangkau, dan identitas penerapan lama tanpa menghentikan stack lain. | Pengujian multi-node dengan satu node tidak terjangkau, kegagalan penghentian, inkarnasi kedaluwarsa, mulai ulang pengontrol, dan permintaan berulang. CLI/Console sepakat mengenai hasil yang dihentikan, sebagian, dan tidak diketahui. | G01 |
| G03 — Xec SSH | `@xec-sh/ssh` memiliki implementasi protokol yang telah ditinjau yang diturunkan dari `ssh2`, atribusi MIT-nya, kontrak klien, SFTP, dan lease koneksi. Xec Core mengadaptasi paket tersebut ke eksekusi perintah; aplikasi tidak menambahkan klien SSH atau kebijakan protokol lain. Audit cacat upstream dan fork yang dimiliki; verifikasi kepercayaan, streaming, PTY/resize, penerusan, pembatalan, dan tenggat waktu. Tipe publik dan protokol harus dapat diinstal dan bekerja dari arsip yang sama. | Fikstur interoperabilitas OpenSSH independen; autentikasi kata sandi/kunci/agen; ketidakcocokan host-key; transfer Unicode/biner; saluran paralel; tekanan balik (backpressure); transfer terganggu; pembuangan terowongan (tunnel disposal); tidak ada proses, deskriptor, atau rahasia yang bocor. Pemeriksaan batas dependensi membedakan impor langsung dari entri lock transitif. Reproduksi laporan upstream yang relevan dan catat mitigasinya. | G00; G02 sebelum aktivasi fleet |
| G04 — Kebijakan akses bersama | Lengkapi pemberian izin tercakup sumber daya, peran kustom, penolakan eksplisit, batas atas delegasi, pencabutan sesi, dan penangguhan akun di lapisan kebijakan bersama. Pisahkan identitas manusia, layanan, dan agen; kredensial mesin berhak istimewa tidak dapat menjadi delegasi pengguna. Rancang MFA/SSO sebagai adaptor identitas opsional dengan pendaftaran dan pemulihan yang teruji. | Matriks izinkan/tolak yang sama melalui HTTP, Netron, CLI, dan Console; isolasi lintas proyek; pencabutan langsung; pengujian eskalasi hak istimewa dan sesi kedaluwarsa; pengujian integrasi aplikasi. | G01 |
| G05 — Transaksi rilis | Temukan semua workspace yang dapat dipublikasikan; validasi ekspor dan urutan dependensi. Buat dry-run hanya-baca, tag prarilis benar, perubahan git tercakup dengan tepat, push tag persis, dan publikasi parsial dapat dilanjutkan tanpa menimpa versi yang sudah dipublikasikan. Perbaiki titik masuk publikasi yang hilang. | Registri sandbox dan remote git yang mencakup publikasi terganggu, versi yang sudah ada, tag yang menyimpang, pohon kerja kotor, pengulangan, dan prarilis; inventaris paket tidak memiliki bagian yang terlewat. Publikasi tetap menjadi tindakan operator yang terpisah. | G00 |
| G06 — Integrasi registri | Rilis artefak Xec/Kysera yang terverifikasi, konsumsi versi registri di manifes Omnitron dan aplikasi, serta hapus jalur sibling/override vendor saat rilis. Pertahankan workspace pengembangan yang disengaja sebagai mode eksplisit. Pastikan migrasi tetap dapat diakses melalui fasad Omnitron. | Instalasi/build/pengujian bersih dari tarball tanpa repositori sibling yang tersedia; manifes dan file lock selaras; penutupan runtime dan pemeriksaan migrasi untuk setiap aplikasi. | G03, G04, G05 |
| G07 — Gerbang kualitas wajib | Perbaiki kesalahan lint/tipe, fikstur usang, dan perintah pengujian yang menyembunyikan kegagalan. Wajibkan lint, kompiler, pengujian unit/integrasi/keamanan yang bermakna, ekspor paket, dokumentasi, dan pemeriksaan instalasi bersih di CI. Isolasi fikstur layanan dan pertahankan kegagalan asli saat pembersihan. | Pengujian merah menggagalkan CI; fikstur wajib yang tidak tersedia gagal secara jelas; matriks Node/platform yang didukung lulus; situs web dibangun dengan pemeriksaan tautan/konten. | G01–G06; perluas untuk setiap gerbang berikutnya |
| G08 — Diagnostik tahan lama | Lengkapi pengakuan log/metrik/audit, antrean terbatas, pensinyalan kegagalan, dan anggaran kueri. Pertahankan stempel waktu persis/batas multibaris, identitas deduplikasi, dan kesenjangan historis eksplisit. Tambahkan kursor yang dapat dilanjutkan dan adaptor notifikasi Titan dengan pengiriman tahan lama, percobaan ulang, dan visibilitas dead-letter. | Pengujian crash/timeout/replay/beban, rekonsiliasi sumber-ke-basis-data, perilaku memori/penyimpanan terbatas, kode diagnostik identik di CLI/Console. Efek sensitif memiliki bukti audit yang tahan lama atau ditolak. | G01, G02, G04 |
| G09 — Topologi kanonis | Lengkapi model lingkungan, alokasi, pengikatan sumber daya, dan rute, termasuk kontrak layanan Docker/bare-metal/multi-node dan lintas proyek yang terisolasi. Perluas editor topologi dan model baca yang sudah ada; jangan perkenalkan registri proyek paralel. | Konfigurasi portabel bolak-balik (round-trip); kepemilikan yang tidak ambigu; tepi dependensi dari bukti yang dideklarasikan dan diamati; bukti kedaluwarsa/hilang dibedakan; editor dapat diakses pada ukuran sempit dan lebar. | G02, G04, G08 |
| G10 — Operasi tahan lama dan pemulihan | Gunakan kembali satu siklus hidup rencana/penerimaan/eksekusi/verifikasi yang dipersistensikan untuk penerapan, migrasi, penggantian, dan penskalaan. Tambahkan fencing inkarnasi node, reservasi kapasitas, domain kegagalan, pool cadangan, anggaran kesiapan, dan kompensasi. Pemulihan stateful memerlukan kontrak data dan fencing khusus penyedia. | Crash pengontrol pada setiap transisi; pengiriman duplikat; kehilangan node; kapasitas habis; pemilik kedaluwarsa; penggantian stateless yang aman; latihan pemulihan stateful dan rollback khusus penyedia. Tidak ada replay membabi buta atau failover data otomatis. | G01, G02, G08, G09 |
| G11 — Otomasi Xec | Simpan revisi dan input yang dapat dieksekusi secara tidak dapat diubah, tampilkan validasi/progres/output, dan tambahkan penjadwalan tahan lama/penerimaan webhook. Pisahkan pekerjaan yang dapat dimulai ulang dari efek yang memerlukan rekonsiliasi. Eksekusi tidak tepercaya menggunakan batas isolasi aktual dengan anggaran sumber daya dan rahasia. | Kesetaraan CLI/Console; penolakan perusakan artefak; perilaku batal/mulai ulang; deduplikasi pemicu; batas pelarian sandbox; output dan konsumsi sumber daya terbatas. | G03, G04, G08, G10 |
| G12 — Adaptor agen | Adaptor SDK penyedia opsional menggunakan identitas terdelegasi dan kontrak operasi yang telah ditinjau yang sama. Dukung analisis log, metrik, topologi, dan peringatan sebelum eksekusi berhak istimewa. Selesaikan autentikasi langganan/API dari kontrak penyedia yang didukung, tanpa mewarisi token administrator. | Penegakan per alat, sumber daya, waktu, dan anggaran di server; pemberian izin yang dicabut menghentikan efek berikutnya; persetujuan rencana persis; audit yang dapat direproduksi; tidak ada pintasan terminal arbitrer. | G04, G08, G10, G11 |
| G13 — File dan terminal | Pertahankan model panel ganda/multipanel sambil menambahkan aliran transfer Netron yang efisien, penyalinan node-ke-node yang dapat dilanjutkan, pemeriksaan konflik/versi, pratinjau terbatas, dan pengeditan yang aman. Lengkapi umpan balik siklus hidup SSH serta pemulihan/penyambungan ulang sesi yang diotorisasi secara eksplisit. | Penyalinan/pengeditan node nyata dengan perubahan izin, pembatalan, sambung ulang, transfer parsial, dan pengeditan bersamaan; pengujian pelarian jalur/symlink; kepemilikan dan kedaluwarsa sesi; verifikasi papan ketik dan ukuran seluler. | G03, G04, G08 |
| G14 — Konsistensi produk Console | Terapkan satu model interaksi Prism ke navigasi, tabel, filter, menu, dialog, log, topologi, metrik, file, dan SSH. Pengakuan langsung, progres operasi, coba lagi/batalkan, dan kesalahan yang dapat ditindaklanjuti berbagi status backend. Batasi cakupan perintah papan ketik tanpa menjebak fokus; ekspos pintasan yang mudah ditemukan. Kurangi bundel awal berdasarkan batas kapabilitas. | Alur peramban untuk cakupan administrator/operator/viewer/kustom, penggunaan hanya dengan papan ketik, pemulihan fokus, label pembaca layar, viewport sempit/lebar, sambung ulang, dan operasi lambat/gagal; anggaran bundel dan rendering terukur. | G02, G04, G08–G13 |
| G15 — Penerimaan terkoordinasi | Bangun kandidat tersegel, verifikasi ekspansi migrasi dan rollback, aktifkan backend tanpa mengubah pemilik aplikasi sebisa mungkin, lalu validasi aplikasi dan antarmuka publik. Publikasikan dokumentasi paket/API/operasi lengkap dan catatan rilis dengan batasan yang tersisa dinyatakan secara tepat. | Rangkaian instalasi bersih lengkap, build situs web, pemeriksaan peran/SSH/file/penerapan melalui CLI dan Console nyata, identitas aplikasi stabil, rekonsiliasi replikasi dan tanda terima, artefak eksperimen yang dilindungi tidak berubah. | G00–G14 |

G05 dapat disiapkan selagi tidak ada perubahan runtime aktif yang tertunda. G07 berkembang
bersama setiap gerbang yang diimplementasikan; ini tidak ditunda hingga akhir. Progres
berjalan melalui komit kecil yang dapat ditinjau. Versi paket menjadi kandidat rilis hanya
setelah runtime, tipe publik, dan artefak terkemasnya lulus kontrak yang sama. Kompatibilitas
SDK juga mensyaratkan pemutakhiran dan rollback aplikasi melalui pemilik residen yang sama,
termasuk instalasi pengembangan yang jalur bootstrap-nya tetap tidak berubah. Catat kapabilitas
pemilik `applicationRuntimeResolution: 1` secara terpisah dari versi backend. Permulaan
pemilik baru dan impor shell baru tidak memenuhi syarat transisi tersebut.

## Kontrak aktivasi dan rollback {#activation-and-rollback-contract}

Setiap catatan aktivasi menyebutkan digest saat ini dan kandidat, proses yang terpengaruh,
perubahan konfigurasi/skema, perintah persis, tenggat kesiapan, probe penerimaan, pemicu
rollback, dan perintah rollback. Ambil cadangan sebelum pergantian dan verifikasi artefak
rollback sebelum meminta jeda. Jangan perlakukan serah terima khusus backend sebagai izin
untuk mengganti pemilik eksekusi atau memulai ulang aplikasi.

Perubahan skema aditif yang kompatibel tetap berlaku selama rollback biner; rollback skema
yang destruktif memerlukan keputusan pemulihan data yang terpisah. Verifikasi biner lama dan
baru yang didukung terhadap skema yang diperluas. Untuk perubahan siklus hidup jarak jauh,
pastikan observasi dan pemulihan tetap tersedia meskipun node tidak dapat mengonfirmasi suatu efek.

Catatan rilis harus membedakan kegagalan, penantian kesiapan domain, dan bukti yang tidak
tersedia. Catatan rilis tidak boleh menyatakan keberhasilan dari indikator proses yang hijau,
menyembunyikan peringatan dengan melonggarkan ambang batasnya, atau menyimpulkan bahwa proses
yang tidak dapat dijangkau telah berhenti. Identitas eksperimen yang ada dan kesenjangan
historis tetap utuh.

### Meluncurkan sekelompok perubahan {#roll-out-a-group-of-changes}

Pilih satu komit sumber yang bersih untuk batch tersebut dan tunggu eksekusi CI-nya. Bangun
untuk setiap target OS, arsitektur, dan runtime Node. Catat revisi backend, pemilik proses,
dan Console saat ini secara terpisah, bersama identitas dan kesehatan aplikasi. Serah terima
backend dapat memajukan pengontrol sementara pemilik yang ada terus menjalankan aplikasi.

Perbarui satu node pengujian terlebih dahulu. Sebelum berpindah ke node berikutnya, periksa
RPC terautentikasi, pengakuan replikasi yang bergerak maju, pengiriman catatan log baru, dan
kesehatan aplikasi dibandingkan dengan garis dasar. Pada pengontrol yang melayani Console,
verifikasi juga versi aset yang dipublikasikan dan uji coba UI yang terpengaruh. Jika fitur
baru memerlukan pemilik yang berbeda atau mulai ulang Console, dokumentasikan proses yang
terpengaruh, kriteria penghentian, artefak rollback, dan anggaran pemulihan sebelum membuka
jendela tersebut. Catat revisi terakhir yang diterima untuk setiap komponen dan node.

## Kontrak dokumentasi {#documentation-contract}

Perbarui dokumentasi lapisan pemilik bersamaan dengan kode: Xec untuk eksekusi,
Kysera untuk primitif basis data, Titan untuk integrasi yang dapat digunakan ulang, Omnitron untuk
operasi dan Console, serta repositori aplikasi untuk perilaku khusus domain.
Sediakan jalur kerja singkat terlebih dahulu, kemudian konfigurasi, semantik kegagalan/pemulihan,
izin, dan contoh. Dokumentasi kerangka kerja publik menggunakan proyek sampel
generik; detail deployment privat termasuk dalam bukti operator di luar paket.

Arsitektur terperinci tetap berada di [Bidang kontrol tangguh](./resilient-control-plane.md).
Rencana ini menyediakan urutan pengiriman dan gerbang penerimaan, bukan arsitektur pesaing.


## Bukti implementasi saat ini {#current-implementation-evidence}

CI membandingkan artefak rilis dari dua checkout independen. Omnitron 0.4.43
menggunakan kontrak Xec `^0.13.10` yang telah dipublikasikan untuk inspeksi dan penghentian
sumber daya eksekusi yang tahan lama, produksi rilis yang dipertahankan, dan API `@xec-sh/ssh` yang terpisah.
Lockfile yang di-commit mencatat versi yang terselesaikan dan integritasnya. Persiapan
rilis memeriksa baik deklarasi maupun versi terpasang sebelum mengubah
versi atau melakukan build. Kualifikasi memeriksa arsip aktual dan graf
dependensi terpasang; tanda terima rilis sebelumnya tidak mengkualifikasi kandidat
yang berubah. Jalur pengiriman npm adalah:

1. Publikasikan dan verifikasi paket-paket Xec yang menyediakan kontrak tersebut.
2. Hasilkan lockfile registri yang sebenarnya dan verifikasi instalasi Omnitron yang dibekukan (frozen).
   Alias sumber yang digunakan dalam pengujian terisolasi tidak memenuhi gerbang ini.
3. Siapkan batch arsip tersegel Omnitron dan verifikasi konsumen npm-nya yang tepat.
   Publikasikan hanya setelah penerimaan, pembersihan, dan tanda terima kanonis dikonfirmasi.
4. Kualifikasikan konsumen dokumentasi terhadap versi Lumen dan Prism yang dipublikasikan.

Sebelum memperbarui runtime terkelola, selesaikan secara terpisah perbandingan build
independen, CI, dan transisi/rollback asli pada versi Node yang dipilih.
Gunakan ulang bukti hanya melalui kontrak identitas input resep yang terverifikasi, lalu
terapkan rencana transisi dan rollback instalasi yang telah ditinjau. Kualifikasi
dapat berjalan paralel dengan pengiriman npm; publikasi tidak mensertifikasi bahwa kualifikasi tersebut lulus.

Ini adalah persyaratan dependensi dan penerimaan, bukan klaim langsung bahwa kandidat
yang dipilih telah dipublikasikan, terkualifikasi untuk perubahan runtime, atau aktif.

Jalankan `pnpm audit --audit-level low` untuk memeriksa dependensi runtime dan pengembangan,
serta `pnpm check:packages` untuk memverifikasi setiap ekspor publik di dalam arsip yang dikemas.
CI dan persiapan rilis juga menginstal arsip aktual ke dalam konsumen npm
independen dan mengaudit dependensi produksinya: workspace override tidak melindungi
konsumen yang dipublikasikan. KB mempublikasikan pohon dependensi ekstraksi yang telah diuji menggunakan
dependensi paket (bundled dependencies) npm standar. Admisi kerangka kerja memeriksa identitas, berkas,
dan tepi dependensi yang dideklarasikan dari setiap paket yang disertakan, baik di instalasi npm maupun setelah
graf aplikasi portabel diwujudkan. Bundel yang tidak dideklarasikan, berkas yang diubah, dependensi yang hilang,
dan tautan arsip tetap ditolak.
Setiap target tetap membutuhkan identitas runtime, bukti peluncuran, dan catatan peluncurannya sendiri.

G09 dan G14 mencakup pemeriksaan Chromium terhadap komponen topologi produksi dan
worker peruteannya. Jalankan `pnpm --filter @omnitron/console test:browser` setelah menginstal
Playwright Chromium. Fikstur tersebut menguji layanan bersama pada 320, 768, dan 1440 piksel
CSS. Semua tautan yang dideklarasikan harus dirender, batas panel dan inspektor harus pas, serta
posisi yang diubah dengan pointer atau keyboard harus bertahan setelah muat ulang. Pada instalasi
yang berjalan, bandingkan juga jumlah tautan yang dirender dengan inventaris dan buka
koneksi untuk memeriksa buktinya. Lihat [kontrol topologi](./console.md#topology).

Untuk [tampilan System](./console.md#system), baca snapshot baru pada setiap node
pelapor, lalu bandingkan nama host dan PID daemon-nya dengan target yang sama yang dipilih melalui
pengontrol di CLI dan Console. CI memeriksa bahwa identitas mesin dapat melaporkan
host-nya sendiri dan tidak dapat menggunakan metode yang menghadap pengguna untuk meneruskan permintaan ke node ketiga.

Pengujian penerimaan HTTP daemon menguji liveness dan readiness publik, galat autentikasi untuk lima RPC Health terperinci, serta akses baca manusia dan mesin. Pengujian replikasi menggunakan peer TCP nyata yang mengekspos outbox tanpa perlindungan dan memverifikasi bahwa pengontrol menolaknya. Pengakuan khusus mesin dan rekonsiliasi administratif memiliki pengujian terpisah. Pengujian pemulihan WAL mencakup pengakuan yang hilang, balasan parsial, galat disk, dan pengusiran kapasitas.

G05 menggunakan operasi rilis Xec untuk penemuan workspace, persiapan arsip
immutabel, verifikasi tag, dan rekonsiliasi registri. CI melatih skenario
publikasi yang terputus, kelanjutan, digest yang berkonflik, saluran RC, dan
tag yang tidak terkait terhadap titik akhir Git dan npm yang terisolasi. Lihat
[prosedur rilis maintainer](../community/contributing.md#release-process).

G01 dan G02 mengimplementasikan admisi penerima bertanda tangan untuk penghentian stack terkelola dan pemulihan rilis aplikasi yang dipertahankan. PostgreSQL
mengidentifikasi pemimpin saat ini dan SQLite mempertahankan epoch tertinggi setiap penerima.
Pengujian pengambilalihan mentransfer kepemimpinan setelah langkah aplikasi dan memverifikasi bahwa
pengontrol sebelumnya tidak dapat mempensiunkan infrastruktur, bahkan setelah membuat ulang
penerima. Metode protokol node memerlukan identitas mesin. Transfer kepemimpinan
memerlukan administrator. CLI dan Console menampilkan node, epoch, dan hasil tanda terima.
Penerimaan pemulihan mentransfer lease PostgreSQL nyata di antara peluncuran aplikasi berturut-turut dan memeriksa bahwa pengontrol lama tidak dapat mengirimkan peluncuran berikutnya. Pengujian pemilik menguji proses nyata dan bukti rilis. Aktivasi armada dan penerimaan ujung-ke-ujung langsung merupakan gerbang terpisah. Alokasi sebelumnya
memerlukan bukti kepemilikan eksplisit. Penyediaan (provisioning), perutean, dan pemulihan stateful
masih membutuhkan fencing khusus operasi.

Kandidat Xec 0.13 untuk G03 memindahkan implementasi protokol ke dalam `@xec-sh/ssh`.
Paket ini merupakan fork milik sendiri yang diturunkan dari `ssh2`, dengan atribusi MIT asli;
bukan protokol SSH yang baru diciptakan. Paket tersebut mengelola autentikasi,
verifikasi host, saluran, SFTP, penerusan (forwarding), dan lease koneksi. Core mengelola
adaptasi eksekusi dan memetakan kegagalan jarak jauh ke dalam kontrak hasil umumnya.
Aplikasi SSH langsung mengimpor paket bersama tersebut; otomatisasi Omnitron menggunakan
adaptor Core dan driver terminalnya menggunakan `SSHClient`.

Kebijakan kepercayaan dan autentikasi merupakan bagian dari identitas koneksi. Koneksi dalam
pool memvalidasi ulang kepercayaan sebelum peminjaman baru; penolakan kepercayaan mencegah pekerjaan
baru tanpa menghentikan lease aktif lain secara diam-diam. Pemeriksaan host yang ketat (strict host checking)
adalah bawaan. Perintah, listener yang diteruskan, dan transfer mempertahankan batas
permintaan dan pembatalannya masing-masing. Setelah perintah dikirim, hilangnya transport
dapat membuat hasilnya tidak diketahui; pembatalan bukanlah bukti bahwa proses jarak jauh
berhenti dan tidak pernah mengizinkan pemutaran ulang otomatis. Terowongan aktif mempertahankan lease-nya
melalui batas waktu diam (idle) dan masa hidup. Pembersihan normal berlanjut setelah pelepasan, dan
galat pembersihan tetap dapat diamati oleh pemilik.

Pengujian peer independen dan artefak terpasang dari paket tersebut mencakup paket
cacat, luapan jendela penerimaan (receive-window overflow), penulisan yang di-buffer selama penutupan saluran, penulisan
ChaCha bersarang, penanganan respons dan penutupan SFTP, autentikasi, kepercayaan kunci host,
dan pembersihan terbatas. Keberhasilan pengujian sumber adalah bukti untuk input sumber tersebut;
hal ini tidak menetapkan penerimaan terhadap arsip npm di masa mendatang. G03 dan G06 mensyaratkan
pengujian yang sama dan impor konsumen publik terhadap penutupan paket Core/SSH yang dipilih,
tanpa alias sumber saudara yang memasok kontrak yang hilang. Setelah
aktivasi, catat versi yang berjalan dan ulangi pemeriksaan peran, kunci host, dan sesi
melalui CLI dan Console pada node target.

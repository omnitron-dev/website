---
id: "id/omnitron/release-readiness"
slug: "/id/docs/omnitron/release-readiness"
title: "Kesiapan rilis"
description: "Rencana implementasi dan penerimaan terurut untuk control plane, eksekusi, keamanan, Console, dan integrasi paket."
locale: "id"
canonicalId: "omnitron/release-readiness"
canonicalSha256: "cf9ba43e530767b6"
---

# Kesiapan rilis {#release-readiness}

Halaman ini mendefinisikan gerbang implementasi dan penerimaan. Ini bukan laporan status rilis
langsung. Setiap gerbang memerlukan kode, pengujian adversarial, dokumentasi, dan verifikasi
paket. Aktivasi suatu instalasi memerlukan catatannya sendiri yang telah ditinjau. Lacak
**diimplementasikan**, **diverifikasi**, dan **diaktifkan** secara terpisah: pengujian sumber yang lolos tidak membuktikan bahwa armada yang
sedang berjalan telah menerima perbaikan. Gunakan bukti kualifikasi kandidat dan status setiap
instalasi untuk keputusan tersebut.

Cakupannya mencakup pemblokir rilis yang diketahui dan keterbatasan produk yang sebelumnya telah
diidentifikasi. Jangan menunda suatu item secara diam-diam dengan mengganti namanya menjadi fitur peta jalan. Jika
dependensi eksternal menghalangi penyelesaian, catat dependensi pastinya dan pertahankan
kapabilitas tersebut tidak tersedia atau dibatasi secara eksplisit hingga kriteria penerimaannya lolos.

## Kualifikasi npm final {#final-npm-qualification}

Bekukan satu commit sumber dan siapkan batch arsip pastinya. Periksa bukti dengan `--status`. Khususkan `--finish` bagi [penerbit berwenang](../community/contributing.md#release-process) pada registri Omnitron.

```sh
pnpm exec xec release <version> --prepare
pnpm exec xec release <version> --status
pnpm exec xec release <version> --finish
```

Persiapan membangun dan mengemas satu kali, lalu menyimpan arsip-arsip tersebut sebelum memeriksa
tiga konsumen npm independen: runtime minimal, semua paket publik secara bersamaan,
dan Lumen secara mandiri. Masing-masing memverifikasi identitas arsip yang terpasang dan
menjalankan audit; konsumen Lumen juga memeriksa perilaku SSR, MCP, dan peramban.
`release.json` ditulis hanya setelah penerimaan dan pembersihan berhasil. Konsumen yang
ditolak dapat mencoba ulang penerimaan terhadap producer dan byte arsip yang sama;
input yang berubah atau arsip yang rusak menolak penggunaan ulang.

`--status` dan publikasi memverifikasi inventaris arsip yang diterima, producer
kanonik dan bukti penerimaan, commit sumber, resep, kebijakan, dan lockfile
dependensi. Publikasi tidak mengulang build, pemeriksaan konsumen, atau hashing
pohon runtime. Proses publikasi dapat menggunakan versi Node atau lingkungan yang berbeda
dari producer yang tercatat. Penerimaan yang hilang, pembersihan yang tidak lengkap, atau bukti yang berubah akan memblokir publikasi.

Kualifikasi runtime adalah operasi terpisah:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

Operasi ini memverifikasi persiapan yang diterima sebagai build bersih pertama, melakukan build
independen kedua, serta mewajibkan CI ditambah transisi/rollback native pada versi Node
yang dikonfigurasi. Perbandingan, CI, dan kualifikasi native berjalan secara konkuren dan menyimpan
bukti tahapannya masing-masing. Tahap yang gagal atau tidak tersedia tetap dianggap gagal atau
tidak tersedia; penerimaan npm tidak menggantikannya. Pembaruan runtime terkelola memerlukan
kualifikasi ini. Kualifikasi runtime yang lengkap bukanlah prasyarat untuk publikasi npm.

Penerimaan runtime juga mencakup kontrak penerimaan instalasi target:

1. Penerimaan rilis jarak jauh menggunakan protokol resident owner yang terverifikasi dan
   target Node persis yang akan digunakan instalasi tersebut. Aplikasi yang dibekukan memiliki
   SDK-nya sendiri; kesamaan dengan commit Git milik owner bukanlah kontrak kompatibilitas.
   Identitas yang hilang, protokol owner yang tidak didukung, closure yang tidak lengkap, atau
   target yang berbeda harus menolak pengiriman. Lihat [penerimaan rilis](./releases.md).
2. Pemeriksaan kompiler dan linter mencakup kode produksi dan semua fixture pengujian.
   Pengujian server Omnitron mewarisi opsi backend ketatnya; pengujian Console menggunakan
   konfigurasi perambannya. Keduanya termasuk dalam typecheck workspace normal.
3. Kualifikasi native mengirimkan aplikasi yang dibangun dengan SDK kandidat
   melalui execution owner sebelumnya, memverifikasi graf dependensi privatnya,
   menggunakan kembali instalasi yang terverifikasi, dan memulihkan aplikasi yang dipertahankan.
   Versi pengontrol yang cocok saja bukanlah bukti kompatibilitas aplikasi.
   Catat penerimaan CLI dan Console secara terpisah dari fixture yang terisolasi.

Jangan menggunakan ulang hasil yang lolos dari commit sebelumnya sebagai bukti untuk commit yang
dipilih. Persiapan dan publikasi tidak mengaktifkan armada. Setiap jeda langsung yang
diperlukan membutuhkan rencana transisi, verifikasi, dan rollback yang eksplisit terlebih dahulu.

Untuk ekspor SDK pengelola, jalankan gerbang reproduksibilitas dari repositori sumber:

```sh
pnpm check:reproducibility --revision <full-commit> --out /absolute/new/qualification
```

Perintah mandiri ini menjalankan instalasi beku biasa dan build lengkap di
dua checkout independen, lalu membandingkan runtime tersegel dan setiap
arsip paket yang dinormalisasi. Output yang berhasil berisi `runtime/`,
`sdk/framework-manifest.json`, arsip SDK, dan `QUALIFICATION.json`. Perlakukan
bukti kualifikasi sebagai penanda penyelesaian; direktori parsial bukanlah
ekspor yang diterima. Tanpa `--revision`, commit yang dipilih adalah `HEAD`.

[Alur kerja rilis pengelola](../community/contributing.md#release-process)
menggunakan kembali persiapan yang diterima sebagai build reproduksibilitas pertama, sedangkan
perintah mandiri membuat keduanya dari awal. Lakukan ekspor dari arsip yang terverifikasi.
Status Git yang bersih tidak membuat direktori build yang sudah ada menjadi kanonik: publikasi Console
mempertahankan aset ber-hash yang lebih lama agar tab yang terbuka dapat terus memuat
chunk-nya. Generasi yang disajikan tersebut tidak termasuk dalam arsip SDK baru. Jangan
mengganti arsip persiapan tersegel dengan kemasan ulang yang dibuat belakangan dari checkout kerja.

## Invarian {#invariants}

- Satu proyek memiliki beberapa lingkungan/stack; suatu alokasi mengidentifikasi
  proyek, stack, workload, revisi, dan inkarnasi node-nya. Nama tampilan dan alamat jaringan
  tidak menetapkan kepemilikan.
- Kysera menangani primitif basis data dan mekanisme migrasi; Titan menyediakan siklus hidup,
  kebijakan, kontrak, dan integrasi yang dapat digunakan ulang; Omnitron menangani intensi
  dan operasi infrastruktur. Xec menangani eksekusi dan SSH; Prism menangani interaksi yang dapat digunakan ulang.
- CLI, Console, dan agen menggunakan kontrak server, izin, jurnal operasi,
  dan alasan diagnostik yang sama. Klien tidak pernah memutuskan apakah suatu operasi aman.
- Setiap mutasi diterima berdasarkan otoritas saat ini dan sumber daya yang pasti. Batas waktu habis
  berarti hasil yang tidak diketahui hingga direkonsiliasi, bukan keberhasilan dan bukan izin untuk memutar ulang.
- Aplikasi yang berjalan, eksperimen yang disematkan, data, dan bukti historis tetap bertahan selama
  peningkatan pengembangan dan backend. Penggantian process-owner memerlukan rencana
  jeda dan rollback yang telah ditinjau. Build sumber menggunakan output yang terisolasi.
- Fitur opsional tetap dapat diimpor secara independen. Daemon dasar tidak memerlukan
  agent SDK, editor peramban, akun cloud, atau layanan konsensus.

## Gerbang pengiriman berurutan {#ordered-delivery-gates}

| Gerbang | Batasan implementasi dan arsitektur | Bukti penerimaan | Bergantung pada |
| --- | --- | --- | --- |
| G00 — Garis dasar | Inventarisasi revisi sumber, artefak aktif, pemilik, PID/waktu mulai aplikasi, skema basis data, tanda terima replikasi, dan lingkungan eksperimen yang disematkan. Tetapkan lingkungan pengujian terisolasi yang dapat diulang serta fixture kegagalan. | Inventarisasi sebelum/sesudah, artefak rollback yang tidak dapat diubah, tidak ada penggantian dependensi langsung selama pengembangan. | — |
| G01 — Otoritas klaster | Hapus otoritas pemilihan anonim; ikat identitas mesin ke operasi yang diizinkan. Ganti asumsi kepemimpinan yang volatil dengan koordinasi yang tahan lama, semantik kegagalan eksplisit, dan fencing. Tolak publikasi jaringan yang tidak aman dengan kredensial administrator bawaan. Nyatakan secara tepat ketersediaan basis data/koordinasi apa yang dibutuhkan klaster. | Pengujian identitas palsu, replay, epoch kedaluwarsa, restart, pengontrol bersamaan, partisi, hilangnya basis data, dan respons tertunda. Tidak ada kepemimpinan atau efek yang diterima pada otoritas yang tidak pasti. | G00 |
| G02 — Siklus hidup stack | Penghentian yang dikonfirmasi node dengan kepemilikan proyek/stack/alokasi yang tepat, serialisasi, dan identitas operasi yang tahan lama. Pertahankan observasi jarak jauh dan infrastruktur saat terjadi kegagalan parsial. Tangani percobaan ulang, balasan yang hilang, node yang tidak dapat dijangkau, dan identitas deployment lama tanpa menghentikan stack lain. | Pengujian multi-node dengan satu node yang tidak dapat dijangkau, kegagalan penghentian, inkarnasi kedaluwarsa, restart pengontrol, dan permintaan berulang. CLI/Console sepakat pada hasil yang dihentikan, parsial, dan tidak diketahui. | G01 |
| G03 — Xec SSH | `@xec-sh/ssh` memiliki implementasi protokol yang telah ditinjau yang berasal dari `ssh2`, atribusi MIT-nya, kontrak klien, SFTP, dan lease koneksi. Xec Core mengadaptasi paket tersebut untuk eksekusi perintah; aplikasi tidak menambahkan klien SSH atau kebijakan protokol lain. Audit cacat upstream dan fork yang dimiliki; verifikasi kepercayaan, streaming, PTY/resize, penerusan, pembatalan, dan tenggat waktu. Tipe publik dan protokol harus terpasang dan berfungsi dari arsip yang sama. | Fixture interoperabilitas OpenSSH independen; autentikasi kata sandi/kunci/agen; ketidakcocokan kunci host; transfer Unicode/biner; kanal paralel; backpressure; transfer terputus; pembersihan tunnel; tidak ada proses, deskriptor, atau rahasia yang bocor. Pemeriksaan batas dependensi membedakan impor langsung dari entri lock transitif. Reproduksi laporan upstream yang relevan dan catat mitigasinya. | G00; G02 sebelum aktivasi armada |
| G04 — Kebijakan akses bersama | Lengkapi pemberian izin cakupan sumber daya, peran kustom, penolakan eksplisit, batas atas delegasi, pencabutan sesi, dan penangguhan akun di lapisan kebijakan bersama. Pisahkan identitas manusia, layanan, dan agen; kredensial mesin istimewa tidak dapat menjadi delegasi pengguna. Rancang MFA/SSO sebagai adaptor identitas opsional dengan pendaftaran dan pemulihan yang teruji. | Matriks izinkan/tolak yang sama melalui HTTP, Netron, CLI, dan Console; isolasi lintas proyek; pencabutan langsung; pengujian eskalasi hak istimewa dan sesi kedaluwarsa; pengujian integrasi aplikasi. | G01 |
| G05 — Transaksi rilis | Temukan semua workspace yang dapat dipublikasikan; validasi ekspor dan urutan dependensi. Pastikan dry-run bersifat baca-saja, tag prarilis benar, perubahan git tercakup dengan tepat, push tag akurat, dan publikasi parsial dapat dilanjutkan tanpa menimpa versi yang sudah dipublikasikan. Perbaiki titik masuk publikasi yang hilang. | Registri sandbox dan remote git yang mencakup publikasi terputus, versi yang sudah ada, tag yang berbeda, tree yang kotor, eksekusi ulang, dan prarilis; inventaris paket tidak memiliki bagian yang terlewat. Publikasi tetap menjadi tindakan operator yang terpisah. | G00 |
| G06 — Integrasi registri | Rilis artefak Xec/Kysera yang terverifikasi, konsumsi versi registri di Omnitron dan manifes aplikasi, serta hapus jalur sibling/override vendor saat rilis. Pertahankan workspace pengembangan yang disengaja sebagai mode eksplisit. Pastikan migrasi tetap dapat diakses melalui fasad Omnitron. | Pemasangan/build/pengujian bersih dari tarball saat repositori sibling tidak tersedia; manifes dan lock selaras; pemeriksaan runtime closure dan migrasi untuk setiap aplikasi. | G03, G04, G05 |
| G07 — Gerbang kualitas wajib | Perbaiki kesalahan lint/tipe, fixture usang, dan perintah pengujian yang menyembunyikan kegagalan. Wajibkan pemeriksaan lint, kompiler, pengujian unit/integrasi/keamanan yang bermakna, ekspor paket, dokumentasi, dan pemasangan bersih di CI. Isolasi fixture layanan dan pertahankan kegagalan asli saat pembersihan. | Pengujian merah menggagalkan CI; fixture wajib yang tidak tersedia gagal secara jelas; matriks Node/platform yang didukung lulus; situs web berhasil dibangun dengan pemeriksaan tautan/konten. | G01–G06; diperluas untuk setiap gerbang berikutnya |
| G08 — Diagnostik tahan lama | Lengkapi pengakuan log/metrik/audit, antrean terbatas, pensinyalan kegagalan, dan anggaran kueri. Pertahankan stempel waktu/batas multibaris yang tepat, identitas deduplikasi, dan celah historis eksplisit. Tambahkan kursor yang dapat dilanjutkan dan adaptor notifikasi Titan dengan pengiriman tahan lama, percobaan ulang, dan visibilitas dead-letter. | Pengujian crash/timeout/replay/beban, rekonsiliasi sumber ke basis data, perilaku memori/penyimpanan terbatas, kode diagnostik yang identik di CLI/Console. Efek sensitif memiliki bukti audit yang tahan lama atau ditolak. | G01, G02, G04 |
| G09 — Topologi kanonis | Lengkapi model lingkungan, alokasi, pengikatan sumber daya, dan rute, termasuk kontrak layanan Docker/bare-metal/multi-node serta lintas proyek yang terisolasi. Perluas editor topologi dan model baca yang ada; jangan memperkenalkan registri proyek paralel. | Konfigurasi portabel bolak-balik (round-trip); kepemilikan yang tidak ambigu; sisi dependensi dari bukti yang dideklarasikan dan diamati; bukti kedaluwarsa/hilang dibedakan; editor yang mudah diakses pada ukuran sempit dan lebar. | G02, G04, G08 |
| G10 — Operasi tahan lama dan pemulihan | Gunakan kembali satu siklus hidup rencana/admisi/eksekusi/verifikasi yang dipersistensikan untuk deployment, migrasi, penggantian, dan penskalaan. Tambahkan fencing inkarnasi node, reservasi kapasitas, domain kegagalan, pool cadangan, anggaran kesiapan, dan kompensasi. Pemulihan stateful memerlukan kontrak data dan fencing khusus penyedia. | Crash pengontrol pada setiap transisi; pengiriman duplikat; kehilangan node; kapasitas habis; pemilik kedaluwarsa; penggantian stateless yang aman; latihan pemulihan stateful dan rollback khusus penyedia. Tidak ada replay buta atau failover data otomatis. | G01, G02, G08, G09 |
| G11 — Otomasi Xec | Simpan revisi dan input yang dapat dieksekusi secara tidak dapat diubah, tampilkan validasi/progres/keluaran, dan tambahkan penjadwalan tahan lama/admisi webhook. Pisahkan pekerjaan yang dapat dimulai ulang dari efek yang memerlukan rekonsiliasi. Eksekusi tidak tepercaya menggunakan batas isolasi aktual dengan anggaran sumber daya dan rahasia. | Paritas CLI/Console; penolakan manipulasi artefak; perilaku batal/restart; deduplikasi pemicu; batas pelarian sandbox; keluaran dan konsumsi sumber daya yang terbatas. | G03, G04, G08, G10 |
| G12 — Adaptor agen | Adaptor SDK penyedia opsional menggunakan identitas terdelegasi yang sama dan kontrak operasi yang telah ditinjau. Dukung analisis log, metrik, topologi, dan peringatan sebelum eksekusi istimewa. Selesaikan autentikasi langganan/API dari kontrak penyedia yang didukung, tanpa mewarisi token administrator. | Penegakan per alat, sumber daya, waktu, dan anggaran di server; izin yang dicabut menghentikan efek berikutnya; persetujuan rencana yang tepat; audit yang dapat direproduksi; tidak ada bypass terminal sembarangan. | G04, G08, G10, G11 |
| G13 — Berkas dan terminal | Pertahankan model panel ganda/multi-panel sambil menambahkan aliran transfer Netron yang efisien, penyalinan node-ke-node yang dapat dilanjutkan, pemeriksaan konflik/versi, pratinjau terbatas, dan penyuntingan aman. Lengkapi umpan balik siklus hidup SSH serta pemulihan/penyambungan kembali sesi yang diotorisasi secara eksplisit. | Penyalinan/penyuntingan node nyata dengan perubahan izin, pembatalan, penyambungan ulang, transfer parsial, dan penyuntingan bersamaan; pengujian pelarian jalur/symlink; kepemilikan dan kedaluwarsa sesi; verifikasi papan ketik dan ukuran seluler. | G03, G04, G08 |
| G14 — Konsistensi produk Console | Terapkan satu model interaksi Prism untuk navigasi, tabel, filter, menu, dialog, log, topologi, metrik, berkas, dan SSH. Pengakuan langsung, progres operasi, coba lagi/batalkan, dan kesalahan yang dapat ditindaklanjuti berbagi status backend. Batasi cakupan perintah papan ketik tanpa menjebak fokus; ekspos pintasan yang mudah ditemukan. Kurangi bundel awal berdasarkan batas kapabilitas. | Alur peramban untuk cakupan administrator/operator/viewer/kustom, penggunaan khusus papan ketik, pemulihan fokus, label pembaca layar, viewport sempit/lebar, penyambungan ulang, dan operasi lambat/gagal; anggaran bundel dan perenderan yang terukur. | G02, G04, G08–G13 |
| G15 — Penerimaan terkoordinasi | Bangun kandidat tersegel, verifikasi ekspansi migrasi dan rollback, aktifkan backend tanpa mengubah pemilik aplikasi bila memungkinkan, lalu validasi aplikasi dan antarmuka publik. Publikasikan dokumentasi paket/API/operasi yang lengkap dan catatan rilis dengan batasan yang tersisa dinyatakan secara tepat. | Rangkaian pemasangan bersih lengkap, build situs web, pemeriksaan peran/SSH/berkas/deploy melalui CLI dan Console nyata, identitas aplikasi yang stabil, rekonsiliasi replikasi dan tanda terima, artefak eksperimen yang dilindungi tidak berubah. | G00–G14 |

G05 dapat disiapkan selagi tidak ada perubahan runtime aktif yang tertunda. G07 berkembang
seiring setiap gerbang yang diimplementasikan; gerbang ini tidak ditunda hingga akhir. Kemajuan
berjalan melalui commit kecil yang dapat ditinjau. Versi paket menjadi kandidat rilis hanya
setelah runtime, tipe publik, dan artefak terkemasnya lulus kontrak yang sama. Kompatibilitas SDK
juga mensyaratkan peningkatan versi dan rollback aplikasi melalui pemilik residen yang sama,
termasuk instalasi pengembangan yang jalur bootstrap-nya tetap tidak berubah. Catat kapabilitas
pemilik `applicationRuntimeResolution: 1` secara terpisah dari versi backend. Memulai pemilik
baru dan impor shell baru tidak memenuhi syarat transisi tersebut.

## Kontrak aktivasi dan rollback {#activation-and-rollback-contract}

Setiap catatan aktivasi menyebutkan digest saat ini dan kandidat, proses yang terdampak,
perubahan konfigurasi/skema, perintah yang tepat, tenggat kesiapan, probe penerimaan,
pemicu rollback, dan perintah rollback. Buat cadangan sebelum peralihan dan verifikasi
artefak rollback sebelum meminta jeda. Jangan perlakukan serah terima khusus backend sebagai
izin untuk mengganti pemilik eksekusi atau memulai ulang aplikasi.

Perubahan skema aditif yang kompatibel tetap dipertahankan selama rollback biner; rollback
skema yang destruktif memerlukan keputusan pemulihan data yang terpisah. Verifikasi biner lama
dan baru yang didukung terhadap skema yang diperluas. Untuk perubahan siklus hidup jarak jauh,
pastikan observasi dan pemulihan tetap tersedia meskipun node tidak dapat mengonfirmasi suatu efek.

Catatan rilis harus membedakan kegagalan, menunggu kesiapan domain, dan bukti yang tidak
tersedia. Catatan rilis tidak boleh menyatakan keberhasilan hanya dari indikator proses yang hijau,
menyembunyikan peringatan dengan melonggarkan ambang batasnya, atau menyimpulkan bahwa proses yang
tidak dapat dijangkau telah berhenti. Identitas eksperimen yang ada dan celah historis tetap utuh.

### Meluncurkan sekelompok perubahan {#roll-out-a-group-of-changes}

Pilih satu commit sumber yang bersih untuk batch tersebut dan tunggu eksekusi CI-nya selesai.
Bangun untuk setiap target OS, arsitektur, dan runtime Node. Catat revisi backend, pemilik
proses, dan Console saat ini secara terpisah, bersama dengan identitas dan kesehatan aplikasi.
Serah terima backend dapat memajukan pengontrol sementara pemilik yang ada terus menjalankan aplikasi.

Perbarui satu node pengujian terlebih dahulu. Sebelum berpindah ke node berikutnya, periksa RPC
terautentikasi, kemajuan pengakuan replikasi, pengiriman catatan log baru, dan kesehatan aplikasi
terhadap garis dasar. Pada pengontrol yang melayani Console, verifikasi juga versi aset yang
dipublikasikan dan uji coba UI yang terdampak. Jika fitur baru memerlukan pemilik yang berbeda
atau restart Console, dokumentasikan proses yang terdampak, kriteria penghentian, artefak rollback,
dan anggaran pemulihan sebelum membuka jendela tersebut. Catat revisi terakhir yang diterima
untuk setiap komponen dan node.

## Kontrak dokumentasi {#documentation-contract}

Perbarui dokumentasi lapisan pemilik bersamaan dengan kode: Xec untuk eksekusi,
Kysera untuk primitif basis data, Titan untuk integrasi yang dapat digunakan ulang, Omnitron untuk
operasi dan Console, serta repositori aplikasi untuk perilaku spesifik domain.
Sediakan jalur kerja singkat terlebih dahulu, diikuti oleh konfigurasi, semantik kegagalan/pemulihan,
izin, dan contoh. Dokumentasi kerangka kerja publik menggunakan proyek contoh
generik; detail penerapan privat termasuk dalam bukti operator di luar paket.

Arsitektur terperinci tetap berada di [Bidang kontrol tangguh](./resilient-control-plane.md).
Rencana ini menyediakan urutan pengiriman dan gerbang penerimaan, bukan arsitektur tandingan.


## Bukti implementasi saat ini {#current-implementation-evidence}

CI membandingkan artefak rilis dari dua checkout independen. Omnitron 0.4.13
menggunakan kontrak Xec 0.13.2 yang telah dipublikasikan untuk inspeksi dan penghentian
sumber daya eksekusi yang tahan lama, produksi rilis yang dipertahankan, serta API `@xec-sh/ssh` yang terpisah.
Lockfile yang di-commit mencatat versi yang terselesaikan dan integritasnya. Persiapan
rilis memeriksa deklarasi maupun versi terpasang sebelum mengubah
versi atau membangun. Kualifikasi memeriksa arsip aktual dan grafik
dependensi terpasang; tanda terima dari rilis sebelumnya tidak mengkualifikasi kandidat
yang telah berubah. Jalur pengiriman npm adalah:

1. Publikasikan dan verifikasi paket-paket Xec yang menyediakan kontrak tersebut.
2. Hasilkan lockfile registri yang sebenarnya dan verifikasi instalasi Omnitron yang dibekukan.
   Alias sumber yang digunakan dalam pengujian terisolasi tidak memenuhi gerbang ini.
3. Siapkan batch arsip tersegel Omnitron dan verifikasi konsumen npm-nya secara persis.
   Publikasikan hanya setelah penerimaan, pembersihan, dan tanda terima kanonis dikonfirmasi.
4. Kualifikasikan konsumen dokumentasi terhadap versi Lumen dan Prism yang telah dipublikasikan.

Sebelum memperbarui runtime terkelola, selesaikan secara terpisah perbandingan build
independen, CI, dan transisi/rollback native pada versi Node yang dipilih.
Gunakan kembali bukti hanya melalui kontrak identitas input yang terverifikasi dari resep, lalu
terapkan rencana transisi dan rollback instalasi yang telah ditinjau. Kualifikasi
dapat berjalan paralel dengan pengiriman npm; publikasi tidak mensertifikasi bahwa kualifikasi telah lolos.

Ini adalah persyaratan dependensi dan penerimaan, bukan klaim langsung bahwa kandidat
yang dipilih telah dipublikasikan, terkualifikasi untuk perubahan runtime, atau aktif.

Jalankan `pnpm audit --audit-level low` untuk memeriksa dependensi runtime dan pengembangan,
serta `pnpm check:packages` untuk memverifikasi setiap ekspor publik di dalam arsip yang dikemas.
CI dan persiapan rilis juga menginstal arsip aktual ke dalam konsumen npm independen
dan mengaudit dependensi produksinya: override workspace tidak melindungi
konsumen yang dipublikasikan. KB memublikasikan pohon dependensi ekstraksinya yang teruji menggunakan
bundled dependencies npm standar. Admisi kerangka kerja memeriksa identitas setiap paket yang disertakan,
berkas, dan sisi dependensi yang dideklarasikan, baik dalam instalasi npm maupun setelah grafik
aplikasi portabel diwujudkan. Bundel yang tidak dideklarasikan, berkas yang diubah, dependensi yang hilang,
dan tautan arsip tetap ditolak.
Setiap target tetap memerlukan identitas runtime, bukti peluncuran, dan catatan peluncurannya sendiri.

G09 dan G14 mencakup pemeriksaan Chromium terhadap komponen topologi produksi dan
routing worker-nya. Jalankan `pnpm --filter @omnitron/console test:browser` setelah menginstal
Playwright Chromium. Fixture menguji layanan bersama pada ukuran 320, 768, dan 1440 piksel
CSS. Semua tautan yang dideklarasikan harus dirender, batas panel dan inspektor harus pas, dan
posisi yang diubah dengan pointer atau papan ketik harus tetap bertahan setelah dimuat ulang. Pada instalasi
yang sedang berjalan, bandingkan juga jumlah tautan yang dirender dengan inventaris dan buka
sebuah koneksi untuk memeriksa buktinya. Lihat [kontrol topologi](./console.md#topology).

Untuk [Tampilan sistem](./console.md#system), baca snapshot baru pada setiap node
pelapor, lalu bandingkan hostname dan PID daemon-nya dengan target yang sama yang dipilih melalui
pengontrol di CLI dan Console. CI memeriksa bahwa identitas mesin dapat melaporkan host-nya
sendiri dan tidak dapat menggunakan metode yang menghadap pengguna untuk meneruskan permintaan ke node ketiga.

Pengujian penerimaan HTTP daemon menguji liveness dan readiness publik, kesalahan autentikasi untuk lima Health RPC terperinci, serta akses baca manusia dan mesin. Pengujian replikasi menggunakan peer TCP nyata yang mengekspos outbox yang tidak terlindungi dan memverifikasi bahwa pengontrol menolaknya. Pengakuan khusus mesin dan rekonsiliasi administratif memiliki pengujian terpisah. Pengujian pemulihan WAL mencakup pengakuan yang hilang, balasan parsial, kesalahan disk, dan pengusiran kapasitas.

G05 menggunakan operasi rilis Xec untuk penemuan workspace, persiapan arsip
yang tidak dapat diubah, verifikasi tag, dan rekonsiliasi registri. CI melatihkan
publikasi yang terinterupsi, kelanjutan, digest yang berkonflik, saluran RC, dan
tag yang tidak terkait terhadap titik akhir Git dan npm yang terisolasi. Lihat
[prosedur rilis pengelola](../community/contributing.md#release-process).

G01 dan G02 mengimplementasikan admisi penerima bertanda tangan untuk penghentian stack terkelola dan pemulihan rilis aplikasi yang dipertahankan. PostgreSQL
mengidentifikasi pemimpin saat ini dan SQLite menyimpan epoch tertinggi setiap penerima.
Pengujian pengambilalihan memindahkan kepemimpinan setelah langkah aplikasi dan memverifikasi bahwa
pengontrol sebelumnya tidak dapat menonaktifkan infrastruktur, bahkan setelah membuat ulang
penerima. Metode protokol node memerlukan identitas mesin. Pemindahan kepemimpinan
memerlukan administrator. CLI dan Console menampilkan node, epoch, dan hasil tanda terima.
Penerimaan pemulihan memindahkan sewa PostgreSQL nyata di antara peluncuran aplikasi yang berurutan dan memeriksa bahwa pengontrol lama tidak dapat mengirimkan peluncuran berikutnya. Pengujian pemilik menguji proses nyata dan bukti rilis. Aktivasi armada dan penerimaan ujung-ke-ujung langsung adalah gerbang terpisah. Alokasi sebelumnya
memerlukan bukti kepemilikan eksplisit. Penyediaan, perutean, dan pemulihan stateful
tetap memerlukan fencing spesifik operasi.

Kandidat Xec 0.13 dari G03 memindahkan implementasi protokol ke dalam `@xec-sh/ssh`.
Ini adalah fork milik sendiri yang diturunkan dari `ssh2`, dengan atribusi MIT asli;
ini bukanlah protokol SSH yang baru diciptakan. Paket tersebut memiliki tanggung jawab atas autentikasi,
verifikasi host, kanal, SFTP, penerusan, dan sewa koneksi. Core memiliki
adaptasi eksekusi dan memetakan kegagalan jarak jauh ke dalam kontrak hasil umumnya.
Aplikasi SSH langsung mengimpor paket bersama tersebut; otomatisasi Omnitron menggunakan
adaptor Core dan driver terminalnya menggunakan `SSHClient`.

Kebijakan kepercayaan dan autentikasi merupakan bagian dari identitas koneksi. Koneksi dalam
pool memvalidasi ulang kepercayaan sebelum peminjaman baru; penolakan kepercayaan mencegah pekerjaan
baru tanpa menghentikan sewa aktif lain secara diam-diam. Pemeriksaan host yang ketat
adalah bawaan. Perintah, listener yang diteruskan, dan transfer mempertahankan
batas permintaan dan pembatalannya masing-masing. Setelah perintah dikirimkan, hilangnya transport
dapat membuat hasilnya tidak diketahui; pembatalan bukanlah bukti bahwa proses jarak jauh
telah berhenti dan tidak pernah mengotorisasi pemutaran ulang otomatis. Tunnel aktif mempertahankan sewanya
melewati tenggat waktu idle dan masa pakai. Pembersihan normal berlanjut setelah pelepasan, dan
kesalahan pembersihan tetap dapat diamati oleh pemiliknya.

Pengujian peer independen dan artefak terpasang dari paket tersebut mencakup paket yang salah
format, luapan jendela penerimaan, penulisan ter-buffer selama penutupan kanal, penulisan
ChaCha bersarang, penanganan respons dan penutupan SFTP, autentikasi, kepercayaan kunci host,
dan pembersihan terbatas. Keberhasilan pengujian sumber adalah bukti untuk input sumber tersebut;
hal itu tidak menetapkan penerimaan terhadap arsip npm di masa mendatang. G03 dan G06 mensyaratkan
pengujian yang sama dan impor konsumen publik terhadap penutupan paket Core/SSH yang dipilih,
tanpa ada alias sumber sejenis yang memasok kontrak yang hilang. Setelah
aktivasi, catat versi yang berjalan dan ulangi pemeriksaan peran, kunci host, dan sesi
melalui CLI dan Console pada node target.

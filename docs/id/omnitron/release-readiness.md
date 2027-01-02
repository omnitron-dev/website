---
id: "id/omnitron/release-readiness"
slug: "/id/docs/omnitron/release-readiness"
title: "Kesiapan rilis"
description: "Rencana implementasi dan penerimaan terurut untuk control plane, eksekusi, keamanan, Console, dan integrasi paket."
locale: "id"
canonicalId: "omnitron/release-readiness"
canonicalSha256: "f773a777ed84bbf8"
---

# Kesiapan rilis {#release-readiness}

Halaman ini mendefinisikan gerbang implementasi dan penerimaan. Halaman ini bukan laporan status rilis langsung. Setiap gerbang memerlukan kode, pengujian adversarial, dokumentasi, dan verifikasi paket. Aktivasi suatu instalasi memerlukan catatan tinjauan tersendiri. Lacak status **diimplementasikan**, **diverifikasi**, dan **diaktifkan** secara terpisah: pengujian sumber yang lolos tidak membuktikan bahwa armada yang berjalan telah menerima perbaikan. Gunakan tanda terima kualifikasi kandidat dan status masing-masing instalasi untuk pengambilan keputusan tersebut.

Cakupannya mencakup pemblokir rilis yang diketahui dan keterbatasan produk yang telah diidentifikasi sebelumnya. Jangan menunda suatu item secara diam-diam dengan mengganti namanya menjadi fitur peta jalan. Jika dependensi eksternal menghalangi penyelesaian, catat dependensi pastinya dan biarkan kapabilitas tersebut tidak tersedia atau dibatasi secara eksplisit hingga kriteria penerimaannya terpenuhi.

## Kualifikasi npm akhir {#final-npm-qualification}

Bekukan satu commit sumber dan siapkan batch arsipnya secara persis. Periksa tanda terimanya dengan `--status`. Khususkan `--finish` untuk [penerbit berwenang](../community/contributing.md#release-process) di registri Omnitron.

```sh
pnpm exec xec release <version> --prepare
pnpm exec xec release <version> --status
pnpm exec xec release <version> --finish
# Recover an interrupted GitHub preparation into a clean checkout (creates only the local tag):
pnpm exec xec release <version> --receive <run-id> --workspace /absolute/checkout --prepared-commit <sha>
```

Artefak rilis GitHub Actions berukuran besar (`8–160 MiB` di `github.com`) diunduh dalam rentang byte `1 MiB` melalui hingga `6` worker konkuren (batas waktu per permintaan `300 s`), menyimpan rentang yang terverifikasi di memori dan menurunkan konkurensi menjadi setengahnya hingga `2` dalam maksimal `2` kali percobaan ulang saat terjadi galat `GET failed` sementara; penerima memverifikasi SHA-256 ZIP penuh dan daftar izin berkas terencana secara persis sebelum menulis berkas `0600` di staging `0700`.

Tahap persiapan membangun dan mengemas satu kali, lalu menyimpan arsip-arsip tersebut sebelum memeriksa tiga konsumen npm independen: runtime minimal, seluruh paket publik secara bersamaan, dan Lumen secara mandiri. Masing-masing memverifikasi identitas arsip yang terpasang dan menjalankan audit; konsumen Lumen juga memeriksa perilaku SSR, MCP, dan peramban. `release.json` hanya ditulis setelah penerimaan dan pembersihan berhasil. Konsumen yang ditolak dapat mencoba ulang penerimaan terhadap produsen dan byte arsip yang sama; masukan yang berubah atau arsip yang rusak menolak penggunaan ulang.

`--status` dan publikasi memverifikasi inventaris arsip yang diterima, tanda terima produsen kanonis dan penerimaan, commit sumber, resep, kebijakan, dan lockfile dependensi. Publikasi tidak mengulang proses build, pemeriksaan konsumen, atau hashing pohon runtime. Proses penerbitan dapat menggunakan versi Node atau lingkungan yang berbeda dari produsen yang tercatat. Penerimaan yang hilang, pembersihan yang tidak lengkap, atau bukti yang berubah akan memblokir publikasi.

Kualifikasi runtime merupakan operasi terpisah:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

Operasi ini memverifikasi persiapan yang diterima sebagai build bersih pertama, melakukan build independen kedua, dan mewajibkan CI beserta transisi/rollback native pada versi Node yang dikonfigurasi. Perbandingan, CI, dan kualifikasi native berjalan secara konkuren dan menyimpan bukti tahapannya masing-masing. Tahap yang gagal atau tidak tersedia tetap berstatus gagal atau tidak tersedia; penerimaan npm tidak menggantikannya. Pembaruan runtime terkelola memerlukan kualifikasi ini. Kualifikasi runtime yang lengkap bukanlah prasyarat untuk publikasi npm.

Penerimaan runtime juga mencakup kontrak admisi instalasi target:

1. Admisi rilis jarak jauh menggunakan protokol pemilik residen yang terverifikasi dan
   target Node persis yang akan digunakan instalasi tersebut. Aplikasi yang dibekukan
   memiliki SDK-nya sendiri; kesamaan dengan commit Git milik pemilik bukanlah kontrak
   kompatibilitas. Identitas yang hilang, protokol pemilik yang tidak didukung, closure
   yang tidak lengkap, atau target yang berbeda harus menolak pengiriman. Lihat [admisi rilis](./releases.md).
2. Pemeriksaan kompiler dan linter mencakup kode produksi dan seluruh fixture pengujian.
   Pengujian server Omnitron mewarisi opsi backend ketatnya; pengujian Console
   menggunakan konfigurasi perambannya. Keduanya termasuk dalam pemeriksaan tipe workspace normal.
3. Kualifikasi native mengirimkan aplikasi yang dibangun dengan SDK kandidat melalui
   pemilik eksekusi sebelumnya, memverifikasi graf dependensi privatnya, menggunakan
   kembali instalasi yang terverifikasi, dan memulihkan aplikasi yang dipertahankan.
   Versi pengontrol yang cocok saja bukanlah bukti kompatibilitas aplikasi. Catat
   penerimaan CLI dan Console secara terpisah dari fixture yang terisolasi.

Jangan gunakan kembali hasil yang lolos dari commit sebelumnya sebagai bukti untuk
commit yang dipilih. Persiapan dan publikasi tidak mengaktifkan armada. Setiap jeda
langsung yang diperlukan membutuhkan rencana transisi, verifikasi, dan rollback yang
eksplisit terlebih dahulu.

Untuk ekspor SDK oleh pengelola, jalankan gerbang reproduksibilitas dari repositori sumber:

```sh
pnpm check:reproducibility --revision <full-commit> --out /absolute/new/qualification
```

Perintah mandiri ini menjalankan instalasi beku standar dan build lengkap di dua
checkout independen, lalu membandingkan runtime tersegel dan setiap arsip paket yang
dinormalisasi. Keluaran yang berhasil berisi `runtime/`, `sdk/framework-manifest.json`,
arsip SDK, dan `QUALIFICATION.json`. Perlakukan tanda terima kualifikasi sebagai penanda
penyelesaian; direktori yang tidak lengkap bukanlah ekspor yang diterima. Tanpa
`--revision`, commit yang dipilih adalah `HEAD`.

[Alur kerja rilis pengelola](../community/contributing.md#release-process) menggunakan
kembali persiapan yang diterima sebagai build reproduksibilitas pertama, sedangkan
perintah mandiri membuat keduanya dari awal. Ekspor dari arsip yang terverifikasi.
Status Git yang bersih tidak menjadikan direktori build yang sudah ada sebagai kanonis:
publikasi Console mempertahankan aset ber-hash lama agar tab yang terbuka dapat terus
memuat chunk-nya. Generasi yang disajikan tersebut tidak boleh masuk ke arsip SDK baru.
Jangan mengganti arsip persiapan tersegel dengan pengemasan ulang checkout kerja di
kemudian hari.

## Invarian {#invariants}

- Satu proyek memiliki beberapa lingkungan/stack; sebuah alokasi mengidentifikasi
  proyek, stack, beban kerja, revisi, dan inkarnasi nodenya. Nama tampilan dan alamat
  jaringan tidak menetapkan kepemilikan.
- Kysera memiliki primitif basis data dan mekanisme migrasi; Titan menyediakan siklus
  hidup, kebijakan, kontrak, dan integrasi yang dapat digunakan ulang; Omnitron memiliki
  intensi dan operasi infrastruktur. Xec memiliki eksekusi dan SSH; Prism memiliki
  interaksi yang dapat digunakan ulang.
- CLI, Console, dan agen menggunakan kontrak server, izin, jurnal operasi, dan alasan
  diagnostik yang sama. Klien tidak pernah menentukan apakah suatu operasi aman.
- Setiap mutasi diadmisikan terhadap otoritas saat ini dan sumber daya yang persis.
  Batas waktu habis berarti hasil yang tidak diketahui hingga direkonsiliasi, bukan
  keberhasilan dan bukan izin untuk memutar ulang.
- Aplikasi yang berjalan, eksperimen yang disematkan, data, dan bukti historis tetap
  bertahan melewati pembaruan pengembangan dan backend. Penggantian pemilik proses
  memerlukan rencana jeda dan rollback yang ditinjau. Build sumber menggunakan keluaran
  yang terisolasi.
- Fitur opsional tetap dapat diimpor secara independen. Daemon dasar tidak memerlukan
  SDK agen, editor peramban, akun cloud, atau layanan konsensus.

## Gerbang pengiriman berurutan {#ordered-delivery-gates}

| Gerbang | Implementasi dan batas arsitektur | Bukti penerimaan | Bergantung pada |
| --- | --- | --- | --- |
| G00 — Garis dasar | Menginventarisasi revisi sumber, artefak aktif, pemilik, PID/waktu mulai aplikasi, skema basis data, tanda terima replikasi, dan lingkungan eksperimen yang disematkan. Menyiapkan lingkungan pengujian terisolasi yang dapat diulang serta fixture kegagalan. | Inventaris sebelum/sesudah, artefak rollback yang tidak dapat diubah, tidak ada penggantian dependensi langsung selama pengembangan. | — |
| G01 — Otoritas klaster | Menghapus otoritas pemilihan anonim; mengikat identitas mesin ke operasi yang diizinkan. Mengganti asumsi kepemimpinan yang volatil dengan koordinasi yang tahan lama, semantik kegagalan yang eksplisit, dan fencing. Menolak publikasi jaringan yang tidak aman dengan kredensial administrator bawaan. Menyatakan secara tepat ketersediaan basis data/koordinasi apa yang dibutuhkan klaster. | Pengujian identitas palsu, replay, epoch usang, restart, pengontrol bersamaan, partisi, kehilangan basis data, dan respons tertunda. Tidak ada kepemimpinan atau efek yang diizinkan saat otoritas tidak pasti. | G00 |
| G02 — Siklus hidup stack | Penghentian yang dikonfirmasi oleh node dengan kepemilikan proyek/stack/alokasi yang tepat, serialisasi, dan identitas operasi yang tahan lama. Mempertahankan observasi jarak jauh dan infrastruktur saat terjadi kegagalan parsial. Menangani percobaan ulang, balasan yang hilang, node yang tidak dapat dijangkau, serta identitas deployment lama tanpa menghentikan stack lain. | Pengujian multi-node dengan satu node tidak dapat dijangkau, kegagalan penghentian, inkarnasi usang, restart pengontrol, dan permintaan berulang. CLI/Console sepakat mengenai hasil yang berhenti, parsial, dan tidak diketahui. | G01 |
| G03 — Xec SSH | `@xec-sh/ssh` memiliki implementasi protokol yang telah ditinjau yang diturunkan dari `ssh2`, atribusi MIT-nya, kontrak klien, SFTP, dan sewa koneksi. Xec Core mengadaptasi paket tersebut untuk eksekusi perintah; aplikasi tidak menambahkan klien SSH atau kebijakan protokol lain. Mengaudit cacat upstream dan fork yang dimiliki; memverifikasi kepercayaan, streaming, PTY/resize, penerusan, pembatalan, dan tenggat waktu. Tipe publik dan protokol harus dapat diinstal dan berfungsi dari arsip yang sama. | Fixture interoperabilitas OpenSSH independen; autentikasi kata sandi/kunci/agen; ketidakcocokan kunci host; transfer Unicode/biner; kanal paralel; backpressure; transfer terinterupsi; pembersihan tunnel; tidak ada kebocoran proses, deskriptor, atau rahasia. Pemeriksaan batas dependensi membedakan impor langsung dari entri lock transitif. Mereproduksi laporan upstream yang relevan dan mencatat mitigasinya. | G00; G02 sebelum aktivasi armada |
| G04 — Kebijakan akses bersama | Melengkapi izin berbasis cakupan sumber daya, peran kustom, penolakan eksplisit, batas atas delegasi, pencabutan sesi, dan penangguhan akun di lapisan kebijakan bersama. Memisahkan identitas manusia, layanan, dan agen; kredensial mesin berhak istimewa tidak dapat menjadi delegasi pengguna. Merancang MFA/SSO sebagai adaptor identitas opsional dengan pendaftaran dan pemulihan yang teruji. | Matriks izin/tolak yang sama melalui HTTP, Netron, CLI, dan Console; isolasi lintas proyek; pencabutan langsung; pengujian eskalasi hak istimewa dan sesi usang; pengujian integrasi aplikasi. | G01 |
| G05 — Transaksi rilis | Menemukan semua workspace yang dapat dipublikasikan; memvalidasi ekspor dan urutan dependensi. Memastikan dry-run bersifat baca-saja, tag prarilis benar, perubahan git tercakup dengan tepat, push tag akurat, dan publikasi parsial dapat dilanjutkan tanpa menimpa versi yang sudah dipublikasikan. Memperbaiki entry point publikasi yang hilang. | Registri sandbox dan remote git yang mencakup publikasi terinterupsi, versi yang sudah ada, tag yang berbeda, dirty tree, eksekusi ulang, dan prarilis; inventaris paket tidak memiliki kelalaian. Publikasi tetap menjadi tindakan operator yang terpisah. | G00 |
| G06 — Integrasi registri | Merilis artefak Xec/Kysera yang terverifikasi, menggunakan versi registri di manifes Omnitron dan aplikasi, serta menghapus path saudara/override vendor saat rilis. Mempertahankan workspace pengembangan yang disengaja sebagai mode eksplisit. Menjaga agar migrasi tetap dapat diakses melalui fasad Omnitron. | Instalasi/build/pengujian bersih dari tarball dengan repositori saudara tidak tersedia; manifes dan lock selaras; pemeriksaan penutupan runtime dan migrasi untuk setiap aplikasi. | G03, G04, G05 |
| G07 — Gerbang kualitas wajib | Memperbaiki kesalahan lint/tipe, fixture usang, dan perintah pengujian yang menutupi kegagalan. Mewajibkan pemeriksaan lint, kompiler, pengujian unit/integrasi/keamanan yang bermakna, ekspor paket, dokumentasi, dan instalasi bersih di CI. Mengisolasi fixture layanan dan mempertahankan kegagalan asli saat pembersihan. | Pengujian yang gagal menggagalkan CI; fixture wajib yang tidak tersedia gagal secara jelas; matriks Node/platform yang didukung lulus; situs web dibangun dengan pemeriksaan tautan/konten. | G01–G06; diperluas untuk setiap gerbang berikutnya |
| G08 — Diagnostik tahan lama | Melengkapi konfirmasi log/metrik/audit, antrean terbatas, pensinyalan kegagalan, dan anggaran kueri. Mempertahankan stempel waktu/batas multibaris yang tepat, identitas deduplikasi, dan celah historis yang eksplisit. Menambahkan kursor yang dapat dilanjutkan dan adaptor notifikasi Titan dengan pengiriman yang tahan lama, percobaan ulang, dan visibilitas dead-letter. | Pengujian crash/timeout/replay/beban, rekonsiliasi sumber-ke-basis-data, perilaku memori/penyimpanan terbatas, kode diagnostik yang identik di CLI/Console. Efek sensitif memiliki bukti audit yang tahan lama atau ditolak. | G01, G02, G04 |
| G09 — Topologi kanonis | Melengkapi model lingkungan, alokasi, pengikatan sumber daya, dan rute, termasuk Docker/bare-metal/multi-node serta kontrak layanan lintas proyek yang terisolasi. Memperluas editor topologi dan model baca yang ada; tidak memperkenalkan registri proyek paralel. | Konfigurasi portabel bolak-balik; kepemilikan yang tidak ambigu; sisi dependensi dari bukti yang dideklarasikan dan diamati; bukti usang/hilang dibedakan; editor dapat diakses pada ukuran sempit maupun lebar. | G02, G04, G08 |
| G10 — Operasi tahan lama dan pemulihan | Menggunakan kembali satu siklus hidup rencana/admisi/eksekusi/verifikasi yang dipersistensikan untuk deployment, migrasi, penggantian, dan penskalaan. Menambahkan fencing inkarnasi node, reservasi kapasitas, domain kegagalan, pool cadangan, anggaran kesiapan, dan kompensasi. Pemulihan stateful memerlukan kontrak data dan fencing khusus penyedia. | Crash pengontrol pada setiap transisi; pengiriman duplikat; kehilangan node; kapasitas habis; pemilik usang; penggantian stateless yang aman; latihan pemulihan stateful dan rollback khusus penyedia. Tidak ada replay membabi buta atau failover data otomatis. | G01, G02, G08, G09 |
| G11 — Otomatisasi Xec | Menyimpan revisi eksekutabel dan input yang tidak dapat diubah, menampilkan validasi/kemajuan/output, dan menambahkan penjadwalan tahan lama/admisi webhook. Memisahkan pekerjaan yang dapat dimulai ulang dari efek yang memerlukan rekonsiliasi. Eksekusi tidak tepercaya menggunakan batas isolasi aktual dengan anggaran sumber daya dan rahasia. | Paritas CLI/Console; penolakan manipulasi artefak; perilaku pembatalan/restart; deduplikasi pemicu; batas pelarian sandbox; konsumsi output dan sumber daya yang terbatas. | G03, G04, G08, G10 |
| G12 — Adaptor agen | Adaptor SDK penyedia opsional menggunakan identitas terdelegasi dan kontrak operasi yang telah ditinjau yang sama. Mendukung analisis log, metrik, topologi, dan peringatan sebelum eksekusi berhak istimewa. Menyelesaikan autentikasi langganan/API dari kontrak penyedia yang didukung, tanpa mewarisi token administrator. | Penegakan per-alat, sumber daya, waktu, dan anggaran di server; izin yang dicabut menghentikan efek berikutnya; persetujuan rencana persis; audit yang dapat direproduksi; tidak ada bypass terminal sembarangan. | G04, G08, G10, G11 |
| G13 — Berkas dan terminal | Mempertahankan model panel ganda/multi-panel sambil menambahkan aliran transfer Netron yang efisien, penyalinan antar-node yang dapat dilanjutkan, pemeriksaan konflik/versi, pratinjau terbatas, dan pengeditan yang aman. Melengkapi umpan balik siklus hidup SSH serta pemulihan/penyambungan ulang sesi yang diotorisasi secara eksplisit. | Penyalinan/pengeditan node nyata dengan perubahan izin, pembatalan, sambung ulang, transfer parsial, dan pengeditan bersamaan; pengujian pelarian path/symlink; kepemilikan dan kedaluwarsa sesi; verifikasi papan ketik dan ukuran seluler. | G03, G04, G08 |
| G14 — Konsistensi produk Console | Menerapkan satu model interaksi Prism untuk navigasi, tabel, filter, menu, dialog, log, topologi, metrik, berkas, dan SSH. Konfirmasi langsung, kemajuan operasi, coba lagi/batal, dan kesalahan yang dapat ditindaklanjuti berbagi status backend. Membatasi cakupan perintah papan ketik tanpa menjebak fokus; menampilkan pintasan yang mudah ditemukan. Mengurangi bundel awal berdasarkan batas kapabilitas. | Alur peramban untuk administrator/operator/viewer/cakupan kustom, penggunaan hanya dengan papan ketik, pemulihan fokus, label pembaca layar, viewport sempit/lebar, sambung ulang, dan operasi lambat/gagal; anggaran bundel dan rendering yang terukur. | G02, G04, G08–G13 |
| G15 — Penerimaan terkoordinasi | Membangun kandidat tersegel, memverifikasi ekspansi migrasi dan rollback, mengaktifkan backend tanpa mengubah pemilik aplikasi jika memungkinkan, lalu memvalidasi aplikasi dan antarmuka publik. Memublikasikan dokumentasi paket/API/operasi yang lengkap dan catatan rilis dengan batasan yang tersisa dinyatakan secara tepat. | Rangkaian pengujian instalasi bersih lengkap, build situs web, pemeriksaan peran/SSH/berkas/deploy melalui CLI dan Console nyata, identitas aplikasi yang stabil, rekonsiliasi replikasi dan tanda terima, artefak eksperimen yang dilindungi tidak berubah. | G00–G14 |

G05 dapat disiapkan saat tidak ada perubahan runtime aktif yang tertunda. G07 berkembang
seiring setiap gerbang yang diimplementasikan; ini tidak ditunda hingga akhir. Kemajuan
berjalan melalui commit kecil yang dapat ditinjau. Versi paket menjadi kandidat rilis
hanya setelah runtime, tipe publik, dan artefak yang dikemas lulus kontrak yang sama.
Kompatibilitas SDK juga mensyaratkan peningkatan versi dan rollback aplikasi melalui
pemilik residen yang sama, termasuk instalasi pengembangan yang jalur bootstrap-nya tetap
tidak berubah. Catat kapabilitas pemilik `applicationRuntimeResolution: 1` secara terpisah
dari versi backend. Pengaktifan pemilik baru dan impor shell baru tidak memenuhi syarat
transisi tersebut.

## Kontrak aktivasi dan rollback {#activation-and-rollback-contract}

Setiap catatan aktivasi mencantumkan digest saat ini dan kandidat, proses yang terdampak,
perubahan konfigurasi/skema, perintah yang tepat, tenggat kesiapan, probe penerimaan,
pemicu rollback, dan perintah rollback. Buat cadangan sebelum peralihan dan verifikasi
artefak rollback sebelum meminta jeda. Jangan perlakukan serah terima khusus backend
sebagai izin untuk mengganti pemilik eksekusi atau memulai ulang aplikasi.

Perubahan skema aditif yang kompatibel tetap dipertahankan selama rollback biner; rollback
skema yang destruktif memerlukan keputusan pemulihan data yang terpisah. Verifikasi biner
lama dan baru yang didukung terhadap skema yang diperluas. Untuk perubahan siklus hidup
jarak jauh, pastikan observasi dan pemulihan tetap tersedia meskipun sebuah node tidak dapat
mengonfirmasi suatu efek.

Catatan rilis harus membedakan kegagalan, penantian kesiapan domain, dan bukti yang tidak
tersedia. Catatan tersebut tidak boleh menyatakan keberhasilan hanya dari indikator proses
yang hijau, menyembunyikan peringatan dengan melonggarkan ambang batasnya, atau menyimpulkan
bahwa proses yang tidak dapat dijangkau telah berhenti. Identitas eksperimen yang ada dan
celah historis tetap utuh.

### Meluncurkan sekelompok perubahan {#roll-out-a-group-of-changes}

Pilih satu commit sumber yang bersih untuk batch tersebut dan tunggu eksekusi CI-nya
selesai. Lakukan build untuk setiap OS target, arsitektur, dan runtime Node. Catat revisi
backend, pemilik proses, dan Console saat ini secara terpisah, beserta identitas dan
kesehatan aplikasi. Serah terima backend dapat memajukan pengontrol sementara pemilik yang
ada terus menjalankan aplikasi.

Perbarui satu node pengujian terlebih dahulu. Sebelum beralih ke node berikutnya, periksa
RPC terautentikasi, konfirmasi replikasi yang maju, pengiriman catatan log baru, dan
kesehatan aplikasi terhadap garis dasar. Pada pengontrol yang menyajikan Console, verifikasi
juga versi aset yang dipublikasikan dan uji UI yang terdampak. Jika fitur baru memerlukan
pemilik yang berbeda atau restart Console, dokumentasikan proses yang terdampak, kriteria
penghentian, artefak rollback, dan anggaran pemulihannya sebelum membuka jendela tersebut.
Catat revisi terakhir yang diterima untuk setiap komponen dan node.

## Kontrak dokumentasi {#documentation-contract}

Perbarui dokumentasi lapisan pemiliknya bersamaan dengan kode: Xec untuk eksekusi,
Kysera untuk primitif basis data, Titan untuk integrasi yang dapat digunakan ulang,
Omnitron untuk operasi dan Console, serta repositori aplikasi untuk perilaku khusus domain.
Berikan jalur kerja singkat terlebih dahulu, kemudian konfigurasi, semantik kegagalan/pemulihan,
izin, dan contoh. Dokumentasi kerangka kerja publik menggunakan proyek contoh generik;
detail penerapan privat disimpan di bukti operator di luar paket.

Arsitektur terperinci tetap berada di [Bidang kendali yang tangguh](./resilient-control-plane.md).
Rencana ini menyediakan urutan pengiriman dan gerbang penerimaan, bukan arsitektur tandingan.


## Bukti implementasi saat ini {#current-implementation-evidence}

CI membandingkan artefak rilis dari dua checkout independen. Omnitron 0.4.48
menggunakan kontrak Xec `^0.13.11` yang telah dipublikasikan untuk inspeksi dan
penghentian sumber daya eksekusi yang tahan lama, produksi rilis yang dipertahankan, dan API `@xec-sh/ssh` yang terpisah
(dengan `scripts/ci/workspace-build.mjs` memverifikasi graf tugas Turbo dan hash input,
Xec memvalidasi source map mandiri di dalam arsip rilis yang dipaketkan,
cakupan CI instalasi tersegel untuk `@omnitron-dev/omnitron/storage-bootstrap`
dan pemasangan saat kehilangan lease melalui `node test/runtime/storage-bootstrap.js dist`, serta
pemeriksaan paginasi S3 `titan-storage` yang menolak daftar parsial non-200 atau berbatas bawah
`StartAfter`/`Delimiter` sebelum penyelesaian kuota).
Lockfile yang di-commit mencatat versi yang terselesaikan dan integritasnya. Persiapan
rilis memeriksa baik deklarasi maupun versi terpasang sebelum mengubah
versi atau melakukan build. Kualifikasi memeriksa arsip aktual dan graf
dependensi terpasang; tanda terima dari rilis sebelumnya tidak mengkualifikasi kandidat
yang telah diubah. Jalur pengiriman npm adalah:

1. Publikasikan dan verifikasi paket-paket Xec yang menyediakan kontrak tersebut.
2. Hasilkan lockfile registri yang sebenarnya dan verifikasi instalasi Omnitron yang dibekukan.
   Alias sumber yang digunakan dalam pengujian terisolasi tidak memenuhi gerbang ini.
3. Siapkan batch arsip tersegel Omnitron dan verifikasi konsumen npm-nya secara tepat.
   Publikasikan hanya setelah penerimaan, pembersihan, dan tanda terima kanonis dikonfirmasi.
4. Kualifikasi konsumen dokumentasi terhadap versi Lumen dan Prism yang telah dipublikasikan.

Sebelum memperbarui runtime terkelola, selesaikan secara terpisah perbandingan build
independen, CI, dan transisi/rollback asli pada versi Node yang dipilih.
Gunakan kembali bukti hanya melalui kontrak identitas input yang terverifikasi pada resep, lalu
terapkan rencana transisi dan rollback instalasi yang telah ditinjau. Kualifikasi
dapat berjalan paralel dengan pengiriman npm; publikasi tidak mensertifikasi bahwa kualifikasi telah lulus.

Ini adalah persyaratan dependensi dan penerimaan, bukan klaim langsung bahwa kandidat yang dipilih
telah dipublikasikan, terkualifikasi untuk perubahan runtime, atau aktif.

Jalankan `pnpm audit --audit-level low` untuk memeriksa dependensi runtime dan pengembangan,
serta `pnpm check:packages` untuk memverifikasi setiap ekspor publik di dalam arsip yang dipaketkan.
CI dan persiapan rilis juga memasang arsip aktual ke konsumen npm
independen dan mengaudit dependensi produksinya: override workspace tidak melindungi
konsumen yang dipublikasikan. KB memublikasikan pohon dependensi ekstraksi yang telah diuji menggunakan
bundled dependencies npm standar. Admisi kerangka kerja memeriksa identitas,
berkas, dan sisi dependensi yang dideklarasikan untuk setiap paket yang disertakan, baik di instalasi npm maupun setelah graf
aplikasi portabel diwujudkan. Bundel yang tidak dideklarasikan, berkas yang diubah, dependensi yang hilang,
dan tautan arsip tetap ditolak.
Setiap target tetap memerlukan identitas runtime, bukti peluncuran, dan catatan peluncurannya sendiri.

G09 dan G14 mencakup pemeriksaan Chromium terhadap komponen topologi produksi dan
worker peruteannya. Jalankan `pnpm --filter @omnitron/console test:browser` setelah memasang
Playwright Chromium. Fikstur tersebut menguji layanan bersama pada lebar 320, 768, dan 1440 piksel
CSS. Semua tautan yang dideklarasikan harus dirender, batas panel dan inspektor harus muat, dan
posisi yang diubah dengan pointer atau papan ketik harus bertahan setelah pemuatan ulang. Pada instalasi yang
berjalan, bandingkan juga jumlah tautan yang dirender dengan inventaris dan buka
satu koneksi untuk memeriksa buktinya. Lihat [kontrol topologi](./console.md#topology).

Untuk [Tampilan sistem](./console.md#system), baca snapshot baru pada setiap simpul
pelapor, lalu bandingkan nama host dan PID daemon-nya dengan target yang sama yang dipilih melalui
pengontrol di CLI dan Console. CI memeriksa bahwa identitas mesin dapat melaporkan
host-nya sendiri dan tidak dapat menggunakan metode yang menghadap pengguna untuk meneruskan permintaan ke simpul ketiga.

Pengujian penerimaan HTTP daemon menguji liveness dan readiness publik, kesalahan autentikasi untuk lima Health RPC terperinci, serta akses baca manusia dan mesin. Pengujian replikasi menggunakan peer TCP nyata yang mengekspos outbox tanpa perlindungan dan memverifikasi bahwa pengontrol menolaknya. Pengakuan khusus mesin dan rekonsiliasi administratif memiliki pengujian terpisah. Pengujian pemulihan WAL mencakup pengakuan yang hilang, balasan parsial, kesalahan disk, dan pengusiran kapasitas.

G05 menggunakan operasi rilis Xec untuk penemuan workspace, persiapan arsip
imutabel, verifikasi tag, dan rekonsiliasi registri. CI melatih skenario
publikasi yang terputus, kelanjutan (resume), digest yang berkonflik, saluran RC, dan
tag yang tidak terkait terhadap titik akhir Git dan npm yang terisolasi. Lihat
[prosedur rilis maintainer](../community/contributing.md#release-process).

G01 dan G02 mengimplementasikan admisi penerima bertanda tangan untuk penghentian stack terkelola dan pemulihan rilis aplikasi yang dipertahankan. PostgreSQL
mengidentifikasi pemimpin saat ini dan SQLite menyimpan epoch tertinggi setiap penerima.
Pengujian pengambilalihan memindahkan kepemimpinan setelah langkah aplikasi dan memverifikasi bahwa
pengontrol sebelumnya tidak dapat memensiunkan infrastruktur, bahkan setelah membuat ulang
penerima. Metode protokol simpul memerlukan identitas mesin. Pemindahan kepemimpinan
memerlukan administrator. CLI dan Console menampilkan simpul, epoch, dan hasil tanda terima.
Penerimaan pemulihan memindahkan lease PostgreSQL nyata di antara peluncuran aplikasi yang berurutan dan memeriksa bahwa pengontrol lama tidak dapat mengirimkan peluncuran berikutnya. Pengujian pemilik menguji proses nyata dan bukti rilis. Aktivasi armada dan penerimaan ujung-ke-ujung langsung merupakan gerbang terpisah. Alokasi sebelumnya
memerlukan bukti kepemilikan eksplisit. Provisi, perutean, dan pemulihan stateful
tetap memerlukan fencing khusus operasi.

Kandidat Xec 0.13 milik G03 memindahkan implementasi protokol ke `@xec-sh/ssh`.
Ini adalah fork milik sendiri yang diturunkan dari `ssh2`, dengan atribusi MIT asli;
ini bukan protokol SSH yang baru diciptakan. Paket tersebut memiliki tanggung jawab atas autentikasi,
verifikasi host, saluran, SFTP, penerusan (forwarding), dan lease koneksi. Core memiliki
adaptasi eksekusi dan memetakan kegagalan jarak jauh ke dalam kontrak hasil umumnya.
Aplikasi SSH langsung mengimpor paket bersama tersebut; otomatisasi Omnitron menggunakan
adaptor Core dan driver terminalnya menggunakan `SSHClient`.

Kebijakan kepercayaan dan autentikasi merupakan bagian dari identitas koneksi. Koneksi dalam
pool memvalidasi ulang kepercayaan sebelum peminjaman baru; penolakan kepercayaan mencegah pekerjaan
baru tanpa menghentikan lease aktif lainnya secara diam-diam. Pemeriksaan host yang ketat
merupakan bawaan. Perintah, listener yang diteruskan, dan transfer mempertahankan
batas permintaan dan pembatalannya masing-masing. Setelah perintah dikirimkan, hilangnya transpor
dapat membuat hasilnya tidak diketahui; pembatalan bukanlah bukti bahwa proses jarak jauh
berhenti dan tidak pernah mengizinkan pemutaran ulang otomatis. Terowongan aktif mempertahankan lease-nya
melewati tenggat waktu idle dan masa pakai. Pembersihan normal dilanjutkan setelah pelepasan, dan
kesalahan pembersihan tetap dapat diamati oleh pemiliknya.

Pengujian peer independen dan artefak terpasang pada paket mencakup paket
cacat, luapan jendela terima, penulisan ter-buffer selama penutupan saluran, penulisan
ChaCha bersarang, penanganan respons dan penutupan SFTP, autentikasi, kepercayaan kunci host,
dan pembersihan terbatas. Keberhasilan pengujian sumber adalah bukti untuk input sumber tersebut;
hal itu tidak menetapkan penerimaan terhadap arsip npm di masa mendatang. G03 dan G06 mensyaratkan
pengujian yang sama dan impor konsumen publik terhadap penutupan paket Core/SSH
yang dipilih, tanpa alias sumber saudara yang memasok kontrak yang hilang. Setelah
aktivasi, catat versi yang berjalan dan ulangi pemeriksaan peran, kunci host, dan sesi
melalui CLI dan Console pada simpul target.

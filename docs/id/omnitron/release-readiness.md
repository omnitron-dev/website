---
id: "id/omnitron/release-readiness"
slug: "/id/docs/omnitron/release-readiness"
title: "Kesiapan rilis"
description: "Rencana implementasi dan penerimaan yang terurut untuk bidang kontrol, eksekusi, keamanan, Console, dan integrasi paket."
locale: "id"
canonicalId: "omnitron/release-readiness"
canonicalSha256: "22e9a2bc4f33007d"
---

# Kesiapan rilis {#release-readiness}

Halaman ini mendefinisikan gerbang implementasi dan penerimaan. Halaman ini bukan laporan status rilis langsung. Setiap gerbang memerlukan kode, pengujian adversarial, dokumentasi, dan verifikasi paket. Aktivasi suatu instalasi memerlukan catatannya sendiri yang telah ditinjau. Lacak status **diimplementasikan**, **diverifikasi**, dan **diaktifkan** secara terpisah: pengujian sumber yang lolos tidak membuktikan bahwa armada yang sedang berjalan telah menerima perbaikan. Gunakan tanda terima kualifikasi kandidat dan status masing-masing instalasi untuk keputusan tersebut.

Cakupannya mencakup pemblokir rilis yang diketahui dan keterbatasan produk yang telah diidentifikasi sebelumnya. Jangan menunda suatu item secara diam-diam dengan mengganti namanya menjadi fitur peta jalan. Jika dependensi eksternal menghalangi penyelesaian, catat dependensi pastinya dan pertahankan kapabilitas tersebut agar tetap tidak tersedia atau dibatasi secara eksplisit hingga kriteria penerimaannya terpenuhi.

## Kualifikasi npm akhir {#final-npm-qualification}

Bekukan satu commit sumber dan siapkan batch arsipnya secara tepat. Periksa tanda terima dengan `--status`. Khususkan `--finish` untuk [penerbit resmi](../community/contributing.md#release-process) di registri Omnitron.

```sh
pnpm exec xec release <version> --prepare
pnpm exec xec release <version> --status
pnpm exec xec release <version> --finish
# Recover an interrupted GitHub preparation into a clean checkout (creates only the local tag):
pnpm exec xec release <version> --receive <run-id> --workspace /absolute/checkout --prepared-commit <sha>
```

Transfer GitHub Actions publik memberlakukan batas arsip native `160 MiB` secara seragam baik pada tahap preflight maupun pemilihan unduhan. Untuk kualifikasi rilis, `xec update qualify`, `xec update fetch`, dan `xec host-operator`, arsip berukuran `>= 8 MiB` diunduh dalam rentang byte `1 MiB` secara paralel di hingga `6` worker konkuren (batas waktu per permintaan `300 s`). Pada lintasan pertama, setelah `5` (`width - 1`) rentang macet dan ditunda, dispatcher mencoba ulang rentang yang macet tersebut sebelum transfer menurun menjadi satu worker yang menserialisasi bagian akhir; rentang yang telah terverifikasi tetap berada di memori, konkurensi berkurang setengahnya hingga minimal `2` di seluruh percobaan ulang pada galat sementara `GET failed`, dan satu rentang yang tertinggal dipecah menjadi dua sub-rentang tanpa mengulang unduhan yang sudah terverifikasi. Arsip kecil (`< 8 MiB`) dan pemulihan CI menggunakan satu permintaan GET ZIP native berbatas yang diatur oleh tenggat waktu transfer keseluruhan ditambah pengawas ketidakaktifan 5 menit (`300 s`) (melaporkan progres setiap `16 MiB`, menolak isi parsial, dan mencoba ulang melalui rentang dalam tenggat waktu yang sama hanya jika kegagalan terjadi sebelum byte apa pun diterima setelah memverifikasi ulang pemilihan artefak). `xec host-operator` menulis progres transfer ke `stderr` dan menyimpan tanda terima JSON-nya di `stdout`. Teruskan `--native-archive <file>` pada `xec update fetch` atau `xec host-operator` untuk menggunakan kembali ZIP privat terverifikasi setelah transfer gagal (memeriksa ulang ID eksekusi dan SHA-256 secara independen). Pekerjaan CI yang gagal dilaporkan secara eksplisit selama persiapan arsip, dan penerima memverifikasi SHA-256 ZIP penuh serta daftar izin berkas terencana secara persis sebelum menulis berkas `0600` di staging `0700`.

Tahap persiapan membangun dan mengemas satu kali, lalu menyimpan arsip sebelum memeriksa tiga konsumen npm independen: runtime minimal, seluruh paket publik secara bersamaan, dan Lumen secara mandiri. Masing-masing memverifikasi identitas arsip yang terpasang dan menjalankan audit; konsumen Lumen juga memeriksa perilaku SSR, MCP, dan peramban. `release.json` ditulis hanya setelah penerimaan dan pembersihan berhasil. Konsumen yang ditolak dapat mencoba ulang penerimaan terhadap produsen dan byte arsip yang sama; input yang berubah atau arsip yang rusak akan menolak penggunaan ulang.

`--status` dan publikasi memverifikasi inventaris arsip yang diterima, tanda terima produsen dan penerimaan kanonis, commit sumber, resep, kebijakan, dan berkas kunci dependensi. Publikasi tidak mengulang build, pemeriksaan konsumen, atau hashing pohon runtime. Proses publikasi dapat menggunakan versi Node atau lingkungan yang berbeda dari produsen yang tercatat. Penerimaan yang hilang, pembersihan yang tidak lengkap, atau bukti yang berubah akan memblokir publikasi.

Kualifikasi runtime adalah operasi terpisah:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

Operasi ini memverifikasi persiapan yang diterima sebagai build bersih pertama, melakukan build independen kedua, serta mensyaratkan CI ditambah transisi/pemulihan native pada versi Node yang dikonfigurasi. Perbandingan, CI, dan kualifikasi native berjalan secara bersamaan dan menyimpan bukti tahapannya masing-masing. Tahap yang gagal atau tidak tersedia tetap berstatus gagal atau tidak tersedia; penerimaan npm tidak menggantikannya. Pembaruan runtime terkelola memerlukan kualifikasi ini. Kualifikasi runtime yang lengkap bukanlah prasyarat untuk publikasi npm.

Penerimaan runtime juga mencakup kontrak admisi instalasi target:

1. Admisi rilis jarak jauh menggunakan protokol pemilik residen yang terverifikasi dan
   target Node persis yang akan digunakan instalasi tersebut. Aplikasi yang dibekukan memiliki
   SDK-nya sendiri; kesamaan dengan commit Git pemilik bukanlah kontrak kompatibilitas.
   Identitas yang hilang, protokol pemilik yang tidak didukung, closure yang tidak lengkap, atau
   target yang berbeda harus menolak pengiriman. Lihat [admisi rilis](./releases.md).
2. Pemeriksaan kompiler dan linter mencakup kode produksi serta seluruh fixture pengujian.
   Pengujian server Omnitron mewarisi opsi backend ketatnya; pengujian Console menggunakan
   konfigurasi perambannya. Keduanya termasuk dalam pemeriksaan tipe workspace normal.
3. Kualifikasi native mengirimkan aplikasi yang dibangun dengan SDK kandidat
   melalui pemilik eksekusi sebelumnya, memverifikasi graf dependensi privatnya,
   menggunakan kembali instalasi yang terverifikasi, dan memulihkan aplikasi yang dipertahankan.
   Versi pengontrol yang cocok saja bukan bukti kompatibilitas aplikasi.
   Catat penerimaan CLI dan Console secara terpisah dari fixture terisolasi.

Jangan gunakan kembali hasil yang lolos dari commit sebelumnya sebagai bukti untuk commit yang dipilih. Persiapan dan publikasi tidak mengaktifkan armada. Setiap jeda langsung yang diperlukan membutuhkan rencana transisi, verifikasi, dan pemulihan eksplisit terlebih dahulu.

Untuk ekspor SDK pengelola, jalankan gerbang reproduksibilitas dari repositori sumber:

```sh
pnpm check:reproducibility --revision <full-commit> --out /absolute/new/qualification
```

Perintah mandiri ini menjalankan instalasi beku biasa dan build lengkap di dua checkout independen, lalu membandingkan baik runtime tersegel maupun setiap arsip paket yang dinormalisasi. Output yang berhasil berisi `runtime/`, `sdk/framework-manifest.json`, arsip SDK, dan `QUALIFICATION.json`. Perlakukan tanda terima kualifikasi sebagai penanda penyelesaian; direktori parsial bukan merupakan ekspor yang diterima. Tanpa `--revision`, commit yang dipilih adalah `HEAD`.

[Alur kerja rilis pengelola](../community/contributing.md#release-process) menggunakan kembali persiapan yang diterima sebagai build reproduksibilitas pertama, sedangkan perintah mandiri membuat keduanya dari awal. Ekspor dari arsip yang terverifikasi. Status Git yang bersih tidak menjadikan direktori build yang ada bersifat kanonis: publikasi Console mempertahankan aset ber-hash yang lebih lama agar tab yang terbuka dapat terus memuat chunk-nya. Generasi yang disajikan tersebut tidak boleh masuk ke dalam arsip SDK baru. Jangan ganti arsip persiapan yang tersegel dengan pengemasan ulang dari checkout kerja berikutnya.

## Invarian {#invariants}

- Satu proyek memiliki beberapa lingkungan/stack; alokasi mengidentifikasi proyek,
  stack, beban kerja, revisi, dan inkarnasi node-nya. Nama tampilan dan alamat
  jaringan tidak menetapkan kepemilikan.
- Kysera memiliki primitif basis data dan mekanisme migrasi; Titan menyediakan
  siklus hidup, kebijakan, kontrak, dan integrasi yang dapat digunakan ulang; Omnitron memiliki intensi
  dan operasi infrastruktur. Xec memiliki eksekusi dan SSH; Prism memiliki interaksi yang dapat digunakan ulang.
- CLI, Console, dan agen menggunakan kontrak server, izin, jurnal operasi,
  dan alasan diagnostik yang sama. Klien tidak pernah memutuskan apakah suatu operasi aman.
- Setiap mutasi diadmisi berdasarkan otoritas saat ini dan sumber daya yang tepat. Batas waktu habis
  berarti hasil tidak diketahui hingga direkonsiliasi, bukan keberhasilan dan bukan izin untuk memutar ulang.
- Aplikasi yang berjalan, eksperimen yang disematkan, data, dan bukti historis bertahan melewati
  pembaruan pengembangan dan backend. Penggantian pemilik proses memerlukan rencana
  jeda dan pemulihan yang telah ditinjau. Build sumber menggunakan output yang terisolasi.
- Fitur opsional tetap dapat diimpor secara independen. Daemon dasar tidak memerlukan
  SDK agen, editor peramban, akun cloud, atau layanan konsensus.

## Gerbang pengiriman berurutan {#ordered-delivery-gates}

| Gerbang | Batasan implementasi dan arsitektur | Bukti penerimaan | Bergantung pada |
| --- | --- | --- | --- |
| G00 — Baseline | Inventarisasi revisi sumber, artefak aktif, pemilik, PID/waktu mulai aplikasi, skema basis data, tanda terima replikasi, dan lingkungan eksperimen yang dipin. Bangun lingkungan pengujian terisolasi yang dapat diulang serta fixture kesalahan. | Inventaris sebelum/sesudah, artefak rollback yang tidak dapat diubah, tidak ada penggantian dependensi langsung selama pengembangan. | — |
| G01 — Otoritas klaster | Hapus otoritas pemilihan anonim; ikat identitas mesin ke operasi yang diizinkan. Ganti asumsi kepemimpinan yang volatil dengan koordinasi yang tahan lama, semantik kegagalan yang eksplisit, dan fencing. Tolak publikasi jaringan yang tidak aman dengan kredensial administrator bawaan. Nyatakan secara persis ketersediaan basis data/koordinasi yang dibutuhkan klaster. | Pengujian identitas palsu, replay, epoch kedaluwarsa, mulai ulang, pengontrol bersamaan, partisi, kehilangan basis data, dan respons tertunda. Tidak ada kepemimpinan atau efek yang diterima saat otoritas tidak pasti. | G00 |
| G02 — Siklus hidup stack | Penghentian yang dikonfirmasi node dengan kepemilikan proyek/stack/alokasi yang tepat, serialisasi, dan identitas operasi yang tahan lama. Pertahankan observasi jarak jauh dan infrastruktur saat terjadi kegagalan parsial. Tangani percobaan ulang, balasan yang hilang, node yang tidak dapat dijangkau, dan identitas deployment lama tanpa menghentikan stack lain. | Pengujian multi-node dengan satu node yang tidak dapat dijangkau, kegagalan penghentian, inkarnasi kedaluwarsa, mulai ulang pengontrol, dan permintaan berulang. CLI/Console sepakat mengenai hasil yang dihentikan, parsial, dan tidak diketahui. | G01 |
| G03 — Xec SSH | `@xec-sh/ssh` memiliki implementasi protokol yang telah ditinjau yang diturunkan dari `ssh2`, atribusi MIT-nya, kontrak klien, SFTP, dan sewa koneksi. Xec Core mengadaptasi paket tersebut untuk eksekusi perintah; aplikasi tidak menambahkan klien SSH atau kebijakan protokol lain. Audit cacat upstream dan fork yang dimiliki; verifikasi kepercayaan, streaming, PTY/resize, penerusan, pembatalan, dan tenggat waktu. Tipe publik dan protokol harus dapat dipasang dan bekerja dari arsip yang sama. | Fixture interoperabilitas OpenSSH independen; autentikasi kata sandi/kunci/agen; ketidakcocokan host-key; transfer Unicode/biner; kanal paralel; backpressure; transfer yang terganggu; pembuangan tunnel; tidak ada proses, deskriptor, atau rahasia yang bocor. Pemeriksaan batas dependensi membedakan impor langsung dari entri lock transitif. Reproduksi laporan upstream yang relevan dan catat mitigasinya. | G00; G02 sebelum aktivasi armada |
| G04 — Kebijakan akses bersama | Lengkapi pemberian izin cakupan sumber daya, peran kustom, penolakan eksplisit, batas atas delegasi, pencabutan sesi, dan penangguhan akun di lapisan kebijakan bersama. Pisahkan identitas manusia, layanan, dan agen; kredensial mesin berhak istimewa tidak dapat menjadi delegasi pengguna. Rancang MFA/SSO sebagai adaptor identitas opsional dengan pendaftaran dan pemulihan yang teruji. | Matriks izinkan/tolak yang sama melalui HTTP, Netron, CLI, dan Console; isolasi lintas proyek; pencabutan langsung; pengujian eskalasi hak istimewa dan sesi kedaluwarsa; pengujian integrasi aplikasi. | G01 |
| G05 — Transaksi rilis | Temukan semua workspace yang dapat dipublikasikan; validasi ekspor dan urutan dependensi. Pastikan dry-run bersifat baca-saja, tag prarilis benar, perubahan git tercakup dengan tepat, push tag persis, dan publikasi parsial dapat dilanjutkan tanpa menimpa versi yang sudah dipublikasikan. Perbaiki titik masuk publikasi yang hilang. | Registri sandbox dan remote git yang mencakup publikasi terputus, versi yang sudah ada, tag yang berbeda, working tree kotor, pengulangan, dan prarilis; inventaris paket tidak memiliki kelalaian. Publikasi tetap menjadi tindakan operator yang terpisah. | G00 |
| G06 — Integrasi registri | Rilis artefak Xec/Kysera yang terverifikasi, konsumsi versi registri di Omnitron dan manifes aplikasi, serta hapus path sibling/penimpaan vendor pada waktu rilis. Pertahankan workspace pengembangan yang disengaja sebagai mode eksplisit. Pastikan migrasi tetap dapat diakses melalui fasad Omnitron. | Pemasangan/build/pengujian bersih dari tarball saat repositori sibling tidak tersedia; manifes dan lock file selaras; pemeriksaan penutupan runtime dan migrasi untuk setiap aplikasi. | G03, G04, G05 |
| G07 — Gerbang kualitas wajib | Perbaiki galat lint/tipe, fixture usang, dan perintah pengujian yang menutupi kegagalan. Wajibkan lint, kompiler, pengujian unit/integrasi/keamanan yang bermakna, ekspor paket, dokumentasi, dan pemeriksaan pemasangan bersih di CI. Isolasi fixture layanan dan pertahankan kegagalan asli saat pembersihan. | Pengujian yang gagal menggagalkan CI; fixture wajib yang tidak tersedia gagal secara jelas; matriks Node/platform yang didukung lulus; situs web berhasil dibangun dengan pemeriksaan tautan/konten. | G01–G06; diperluas untuk setiap gerbang berikutnya |
| G08 — Diagnostik tahan lama | Lengkapi tanda terima log/metrik/audit, antrean terbatas, pensinyalan kegagalan, dan anggaran kueri. Pertahankan stempel waktu yang persis/batas multibaris, identitas deduplikasi, dan celah historis yang eksplisit. Tambahkan kursor yang dapat dilanjutkan dan adaptor notifikasi Titan dengan pengiriman tahan lama, percobaan ulang, dan visibilitas dead-letter. | Pengujian crash/timeout/replay/beban, rekonsiliasi sumber-ke-basis data, perilaku memori/penyimpanan terbatas, kode diagnostik yang identik di CLI/Console. Efek sensitif memiliki bukti audit yang tahan lama atau ditolak. | G01, G02, G04 |
| G09 — Topologi kanonis | Lengkapi model lingkungan, alokasi, pengikatan sumber daya, dan rute, termasuk Docker/bare-metal/multi-node serta kontrak layanan lintas proyek yang terisolasi. Perluas editor topologi dan model baca yang sudah ada; jangan perkenalkan registri proyek paralel. | Konfigurasi portabel round-trip; kepemilikan yang tidak ambigu; sisi dependensi dari bukti yang dideklarasikan dan diamati; bukti kedaluwarsa/hilang dibedakan; editor dapat diakses pada ukuran sempit dan lebar. | G02, G04, G08 |
| G10 — Operasi tahan lama dan pemulihan | Gunakan kembali satu siklus hidup rencana/penerimaan/eksekusi/verifikasi yang dipersistensikan untuk deployment, migrasi, penggantian, dan penskalaan. Tambahkan fencing inkarnasi node, reservasi kapasitas, domain kegagalan, pool cadangan, anggaran kesiapan, dan kompensasi. Pemulihan stateful memerlukan kontrak data dan fencing khusus penyedia. | Pengontrol crash pada setiap transisi; pengiriman duplikat; kehilangan node; kapasitas habis; pemilik kedaluwarsa; penggantian stateless yang aman; latihan pemulihan dan rollback stateful khusus penyedia. Tidak ada replay membabi buta atau failover data otomatis. | G01, G02, G08, G09 |
| G11 — Otomatisasi Xec | Simpan revisi dan input eksekusi yang tidak dapat diubah, tampilkan validasi/progres/keluaran, dan tambahkan penjadwalan tahan lama/penerimaan webhook. Pisahkan pekerjaan yang dapat dimulai ulang dari efek yang memerlukan rekonsiliasi. Eksekusi tidak tepercaya menggunakan batas isolasi aktual dengan anggaran sumber daya dan rahasia. | Paritas CLI/Console; penolakan perusakan artefak; perilaku pembatalan/mulai ulang; deduplikasi pemicu; batas pelarian sandbox; keluaran dan konsumsi sumber daya terbatas. | G03, G04, G08, G10 |
| G12 — Adaptor agen | Adaptor SDK penyedia opsional menggunakan identitas terdelegasi dan kontrak operasi yang telah ditinjau yang sama. Dukung analisis log, metrik, topologi, dan peringatan sebelum eksekusi berhak istimewa. Selesaikan autentikasi langganan/API dari kontrak penyedia yang didukung, tanpa mewarisi token administrator. | Penegakan per alat, sumber daya, waktu, dan anggaran di server; izin yang dicabut menghentikan efek berikutnya; persetujuan rencana persis; audit yang dapat direproduksi; tidak ada pintasan terminal arbitrer. | G04, G08, G10, G11 |
| G13 — Berkas dan terminal | Pertahankan model panel ganda/multi-panel sembari menambahkan aliran transfer Netron yang efisien, penyalinan node-ke-node yang dapat dilanjutkan, pemeriksaan konflik/versi, pratinjau terbatas, dan penyuntingan aman. Lengkapi umpan balik siklus hidup SSH serta pemulihan/penyambungan ulang sesi yang diotorisasi secara eksplisit. | Penyalinan/penyuntingan node nyata dengan perubahan izin, pembatalan, penyambungan ulang, transfer parsial, dan penyuntingan bersamaan; pengujian pelarian path/symlink; kepemilikan dan kedaluwarsa sesi; verifikasi papan ketik dan ukuran seluler. | G03, G04, G08 |
| G14 — Konsistensi produk Console | Terapkan satu model interaksi Prism pada navigasi, tabel, filter, menu, dialog, log, topologi, metrik, berkas, dan SSH. Tanda terima langsung, progres operasi, coba lagi/batalkan, dan galat yang dapat ditindaklanjuti berbagi status backend. Batasi cakupan perintah papan ketik tanpa menjebak fokus; ekspos pintasan yang mudah ditemukan. Kurangi bundel awal berdasarkan batas kapabilitas. | Alur peramban untuk cakupan administrator/operator/penonton/kustom, penggunaan papan ketik saja, pemulihan fokus, label pembaca layar, viewport sempit/lebar, penyambungan ulang, dan operasi lambat/gagal; anggaran bundel dan rendering terukur. | G02, G04, G08–G13 |
| G15 — Penerimaan terkoordinasi | Bangun kandidat tersegel, verifikasi perluasan dan rollback migrasi, aktifkan backend tanpa mengubah pemilik aplikasi bila memungkinkan, lalu validasi aplikasi dan antarmuka publik. Publikasikan dokumentasi paket/API/operasi yang lengkap dan catatan rilis dengan batasan yang tersisa dinyatakan secara persis. | Rangkaian pemasangan bersih penuh, build situs web, pemeriksaan peran/SSH/berkas/deploy melalui CLI dan Console nyata, identitas aplikasi yang stabil, rekonsiliasi replikasi dan tanda terima, artefak eksperimen yang dilindungi tidak berubah. | G00–G14 |

G05 dapat disiapkan selagi tidak ada perubahan runtime aktif yang tertunda. G07 berkembang
seiring setiap gerbang yang diimplementasikan; gerbang ini tidak ditunda hingga akhir.
Kemajuan berjalan melalui commit kecil yang dapat ditinjau. Versi paket menjadi kandidat
rilis hanya setelah runtime, tipe publik, dan artefak terkemasnya lolos kontrak yang sama.
Kompatibilitas SDK juga mensyaratkan pemutakhiran dan rollback aplikasi melalui pemilik
residen yang sama, termasuk instalasi pengembangan yang jalur bootstrap-nya tetap tidak berubah.
Catat kapabilitas pemilik `applicationRuntimeResolution: 1` secara terpisah dari versi
backend. Pengaktifan pemilik baru dan impor shell baru tidak memenuhi syarat untuk transisi tersebut.

## Kontrak aktivasi dan rollback {#activation-and-rollback-contract}

Setiap catatan aktivasi mencantumkan digest saat ini dan kandidat, proses yang terdampak,
perubahan konfigurasi/skema, perintah persis, tenggat kesiapan, probe penerimaan,
pemicu rollback, dan perintah rollback. Buat cadangan sebelum peralihan dan verifikasi
artefak rollback sebelum meminta jeda. Jangan perlakukan serah terima khusus backend sebagai
izin untuk mengganti pemilik eksekusi atau memulai ulang aplikasi.

Perubahan skema aditif yang kompatibel tetap dipertahankan selama rollback biner; rollback
skema destruktif memerlukan keputusan pemulihan data yang terpisah. Verifikasi biner lama
dan baru yang didukung terhadap skema yang diperluas. Untuk perubahan siklus hidup jarak jauh,
pastikan observasi dan pemulihan tetap tersedia meskipun sebuah node tidak dapat mengonfirmasi efeknya.

Catatan rilis harus membedakan kegagalan, penantian kesiapan domain, dan bukti yang
tidak tersedia. Catatan tersebut tidak boleh menyatakan keberhasilan hanya dari indikator
proses berwarna hijau, menyembunyikan peringatan dengan melonggarkan ambang batasnya, atau
menyimpulkan bahwa proses yang tidak dapat dijangkau telah berhenti. Identitas eksperimen
yang ada dan celah historis tetap utuh.

### Meluncurkan sekelompok perubahan {#roll-out-a-group-of-changes}

Pilih satu commit sumber yang bersih untuk batch tersebut dan tunggu eksekusi CI-nya
selesai. Bangun untuk setiap target OS, arsitektur, dan runtime Node. Catat revisi
backend, pemilik proses, dan Console saat ini secara terpisah, bersama identitas dan
kesehatan aplikasi. Serah terima backend dapat memajukan pengontrol sementara pemilik
yang ada tetap menjalankan aplikasi.

Perbarui satu node pengujian terlebih dahulu. Sebelum berpindah ke node berikutnya, periksa
RPC terautentikasi, kemajuan tanda terima replikasi, pengiriman catatan log baru, dan
kesehatan aplikasi terhadap baseline. Pada pengontrol yang menyajikan Console, verifikasi
juga versi aset yang dipublikasikan dan uji coba UI yang terdampak. Jika fitur baru
memerlukan pemilik yang berbeda atau mulai ulang Console, dokumentasikan proses yang
terdampak, kriteria penghentian, artefak rollback, dan anggaran pemulihan sebelum membuka
jendela tersebut. Catat revisi terakhir yang diterima untuk setiap komponen dan node.

## Kontrak dokumentasi {#documentation-contract}

Perbarui dokumentasi lapisan pemilik bersamaan dengan kode: Xec untuk eksekusi,
Kysera untuk primitif basis data, Titan untuk integrasi yang dapat digunakan ulang,
Omnitron untuk operasi dan Console, serta repositori aplikasi untuk perilaku khusus
domain. Sediakan jalur kerja singkat terlebih dahulu, diikuti konfigurasi, semantik
kegagalan/pemulihan, izin, dan contoh. Dokumentasi kerangka kerja publik menggunakan
proyek sampel generik; detail penerapan privat termasuk ke dalam bukti operator di
luar paket.

Arsitektur terperinci tetap berada di [Control plane yang tangguh](./resilient-control-plane.md).
Rencana ini menyediakan urutan pengiriman dan gerbang penerimaan, bukan arsitektur
tandingan.


## Bukti implementasi saat ini {#current-implementation-evidence}

CI membandingkan artefak rilis dari dua checkout independen. Omnitron 0.4.51
menggunakan kontrak Xec `^0.13.11` yang telah dipublikasikan untuk inspeksi dan
penghentian sumber daya eksekusi yang tahan lama, produksi rilis yang dipertahankan,
serta API `@xec-sh/ssh` yang terpisah (dengan `scripts/ci/workspace-build.mjs` yang
memverifikasi graf tugas Turbo dan hash input, `Workspace tests (application-1..3)`
yang membagi rangkaian pengujian Omnitron ke dalam tiga shard CI dengan verifikasi
cakupan daftar berkas Vitest 100% serta latihan `application-closure.mjs` pada
`application-2`, Xec yang memvalidasi source map mandiri di dalam arsip rilis yang
telah dikemas, cakupan CI instalasi tersegel untuk
`@omnitron-dev/omnitron/storage-bootstrap` dan pemulihan jurnal tahan lama eksklusif
pada Node 24 melalui `node test/runtime/storage-bootstrap.js dist "$GITHUB_SHA" --require-journal`,
serta pemeriksaan paginasi S3 `titan-storage` yang menolak daftar parsial non-200
atau `StartAfter`/`Delimiter` dengan batas bawah sebelum penyelesaian kuota).
Lockfile yang di-commit mencatat versi yang telah diselesaikan dan integritasnya.
Persiapan rilis memeriksa baik deklarasi maupun versi yang terpasang sebelum mengubah
versi atau melakukan build. Kualifikasi memeriksa arsip aktual dan graf dependensi
yang terpasang; tanda terima rilis sebelumnya tidak mengkualifikasikan kandidat yang
telah berubah. Jalur pengiriman npm adalah:

1. Publikasikan dan verifikasi paket-paket Xec yang menyediakan kontrak tersebut.
2. Hasilkan lockfile registri yang sebenarnya dan verifikasi instalasi Omnitron yang
   dibekukan. Alias sumber yang digunakan dalam pengujian terisolasi tidak memenuhi
   gerbang ini.
3. Siapkan batch arsip tersegel Omnitron dan verifikasi konsumen npm-nya secara tepat.
   Publikasikan hanya setelah penerimaan, pembersihan, dan tanda terima kanonis
   dikonfirmasi.
4. Kualifikasikan konsumen dokumentasi terhadap versi Lumen dan Prism yang telah
   dipublikasikan.

Sebelum memperbarui runtime terkelola, selesaikan secara terpisah perbandingan build
independen, CI, dan transisi/rollback native pada versi Node yang dipilih.
Gunakan kembali bukti hanya melalui kontrak identitas input resep yang terverifikasi,
lalu terapkan rencana transisi dan rollback instalasi yang telah ditinjau. Kualifikasi
dapat berjalan paralel dengan pengiriman npm; publikasi tidak mensertifikasi bahwa
kualifikasi telah lolos.

Ini adalah persyaratan dependensi dan penerimaan, bukan klaim langsung bahwa kandidat
yang dipilih telah dipublikasikan, terkualifikasi untuk perubahan runtime, atau aktif.

Jalankan `pnpm audit --audit-level low` untuk memeriksa dependensi runtime dan
pengembangan, serta `pnpm check:packages` untuk memverifikasi setiap ekspor publik di
dalam arsip yang telah dikemas. CI dan persiapan rilis juga memasang arsip aktual ke
dalam konsumen npm independen dan mengaudit dependensi produksinya: override
workspace tidak melindungi konsumen yang dipublikasikan. KB memublikasikan pohon
dependensi ekstraksinya yang telah teruji menggunakan dependensi terbundel npm standar.
Penerimaan kerangka kerja memeriksa identitas setiap paket yang disertakan, berkas, dan
sisi dependensi yang dideklarasikan, baik dalam instalasi npm maupun setelah graf
aplikasi portabel diwujudkan. Bundel yang tidak dideklarasikan, berkas yang diubah,
dependensi yang hilang, dan tautan arsip tetap ditolak.
Setiap target tetap memerlukan identitas runtime, bukti peluncuran, dan catatan
peluncurannya sendiri.

G09 dan G14 mencakup pemeriksaan Chromium terhadap komponen topologi produksi dan
routing worker-nya. Jalankan `pnpm --filter @omnitron/console test:browser` setelah
memasang Playwright Chromium. Fikstur tersebut menguji layanan bersama pada 320, 768,
dan 1440 piksel CSS. Semua tautan yang dideklarasikan harus dirender, batas panel dan
inspektor harus pas, dan posisi yang diubah dengan pointer atau kibor harus bertahan
saat dimuat ulang. Pada instalasi yang sedang berjalan, bandingkan juga jumlah tautan
yang dirender dengan inventaris dan buka sebuah koneksi untuk memeriksa buktinya.
Lihat [kontrol topologi](./console.md#topology).

Untuk [tampilan Sistem](./console.md#system), baca snapshot baru pada setiap simpul
pelapor, lalu bandingkan nama host dan PID daemon-nya dengan target yang sama yang
dipilih melalui pengontrol di CLI dan Console. CI memeriksa bahwa identitas mesin
dapat melaporkan host-nya sendiri dan tidak dapat menggunakan metode yang menghadap
pengguna untuk meneruskan permintaan ke simpul ketiga.

Pengujian penerimaan HTTP daemon menguji liveness dan readiness publik, galat autentikasi untuk lima RPC Health terperinci, serta akses baca manusia dan mesin. Pengujian replikasi menggunakan peer TCP nyata yang mengekspos outbox tanpa perlindungan dan memverifikasi bahwa pengontrol menolaknya. Pengakuan khusus mesin dan rekonsiliasi administratif memiliki pengujian terpisah. Pengujian pemulihan WAL mencakup pengakuan yang hilang, balasan parsial, galat disk, dan pengusiran kapasitas.

G05 menggunakan operasi rilis Xec untuk penemuan workspace, persiapan arsip tak
terubah, verifikasi tag, dan rekonsiliasi registri. CI melatihkan publikasi yang
terinterupsi, pelanjutan kembali, digest yang berkonflik, kanal RC, dan tag yang tidak
terkait terhadap endpoint Git dan npm yang terisolasi. Lihat
[prosedur rilis pengelola](../community/contributing.md#release-process).

G01 dan G02 mengimplementasikan penerimaan penerima bertanda tangan untuk penghentian
stack terkelola dan pemulihan rilis aplikasi yang dipertahankan. PostgreSQL
mengidentifikasi pemimpin saat ini dan SQLite mempertahankan epoch tertinggi setiap
penerima. Pengujian pengambilalihan memindahkan kepemimpinan setelah langkah aplikasi
dan memverifikasi bahwa pengontrol sebelumnya tidak dapat menonaktifkan infrastruktur,
bahkan setelah membuat ulang penerima. Metode protokol simpul memerlukan identitas
mesin. Pemindahan kepemimpinan memerlukan administrator. CLI dan Console menampilkan
simpul, epoch, dan hasil tanda terima. Penerimaan pemulihan memindahkan sewa PostgreSQL
nyata di antara peluncuran aplikasi yang berurutan dan memeriksa bahwa pengontrol lama
tidak dapat mengirimkan peluncuran berikutnya. Pengujian pemilik menjalankan proses
nyata dan bukti rilis. Aktivasi armada dan penerimaan ujung-ke-ujung langsung adalah
gerbang terpisah. Alokasi sebelumnya memerlukan bukti kepemilikan eksplisit. Provisi,
perutean, dan pemulihan stateful masih memerlukan fencing khusus operasi.

Kandidat Xec 0.13 milik G03 memindahkan implementasi protokol ke dalam `@xec-sh/ssh`.
Ini adalah fork milik sendiri yang diturunkan dari `ssh2`, dengan atribusi MIT asli;
ini bukan protokol SSH yang baru diciptakan. Paket ini mengelola autentikasi,
verifikasi host, kanal, SFTP, penerusan, dan sewa koneksi. Core mengelola adaptasi
eksekusi dan memetakan kegagalan jarak jauh ke dalam kontrak hasil umumnya. Aplikasi
SSH langsung mengimpor paket bersama tersebut; otomatisasi Omnitron menggunakan adaptor
Core dan driver terminalnya menggunakan `SSHClient`.

Kebijakan kepercayaan dan autentikasi membentuk bagian dari identitas koneksi. Koneksi
dalam pool memvalidasi ulang kepercayaan sebelum peminjaman baru; penolakan kepercayaan
mencegah pekerjaan baru tanpa menghentikan sewa aktif lain secara diam-diam.
Pemeriksaan host yang ketat adalah bawaan. Perintah, pendengar yang diteruskan, dan
transfer mempertahankan batas permintaan serta pembatalannya masing-masing. Setelah
perintah dikirimkan, hilangnya transpor dapat membuat hasilnya tidak diketahui;
pembatalan bukanlah bukti bahwa proses jarak jauh berhenti dan tidak pernah
mengizinkan pemutaran ulang otomatis. Terowongan aktif mempertahankan sewanya
melewati batas waktu diam dan masa hidupnya. Pembersihan normal dilanjutkan setelah
pelepasan, dan galat pembersihan tetap dapat diamati oleh pemilik.

Pengujian peer independen dan artefak terpasang dari paket ini mencakup paket yang
rusak formatnya, luapan jendela penerimaan, penulisan terbufer selama penutupan kanal,
penulisan ChaCha bersarang, penanganan respons dan penutupan SFTP, autentikasi,
kepercayaan kunci host, serta pembersihan terbatas. Keberhasilan pengujian sumber
adalah bukti bagi input sumber tersebut; hal itu tidak menetapkan penerimaan terhadap
arsip npm di masa mendatang. G03 dan G06 mensyaratkan pengujian dan impor konsumen
publik yang sama terhadap penutupan paket Core/SSH yang dipilih, tanpa alias sumber
saudara yang memasok kontrak yang hilang. Setelah aktivasi, catat versi yang berjalan
dan ulangi pemeriksaan peran, kunci host, dan sesi melalui CLI dan Console pada simpul
target.

---
id: "id/omnitron/files"
slug: "/id/docs/omnitron/files"
title: "Ruang kerja file"
description: "Navigasikan, edit, dan transfer file di seluruh node Omnitron melalui kontrak Console dan CLI yang teraudit yang sama."
locale: "id"
canonicalId: "omnitron/files"
canonicalSha256: "6e49e64f20ff2a74"
---

# Ruang kerja file {#file-workspace}

Buka **Files** di Console. Panel **A** dan **B** keduanya terbuka pada daemon lokal. Setiap panel dapat menampung tab untuk lokasi lokal dan jarak jauh. Membuka Files tidak menghubungi sistem file jarak jauh. Sebuah node harus menjalankan daemon Omnitron yang kompatibel. Setelah peningkatan versi node atau perubahan kebijakan, gunakan tombol **Refresh** pada panel untuk memuat ulang root dan daftar direktori yang tersedia. Kegagalan koneksi dan izin tetap ditampilkan hingga percobaan ulang berhasil; node yang tidak tersedia tidak diperlakukan sebagai sistem file kosong. Operasi file menggunakan mesh Netron yang terautentikasi; tidak diperlukan server SFTP maupun kredensial SSH yang disimpan di browser.

**Lokal berarti host daemon.** Upload dan Download merujuk pada komputer yang menjalankan browser Anda. Memilih proyek tidak membatasi otoritas sistem file: ini adalah ruang kerja administrator.

## Mulai dengan sebuah lokasi {#start-with-a-location}

1. Untuk bekerja secara lokal, langsung bernavigasi di salah satu panel. Untuk membuka lokasi lain, tekan **+** di panel tersebut dan pilih sebuah node. Untuk membandingkan dua direktori pada node yang sama, pilih node tersebut lagi. Escape membatalkan tanpa membuka tab atau membaca sistem file jarak jauh.
2. Node yang mengekspor satu area file akan langsung membukanya. **Filesystem** bawaan adalah `/` pada host daemon, sesuai dengan izin sistem operasinya. Jika suatu node mengekspor beberapa area, pilih salah satunya; area baca-saja ditandai. Tab menyimpan riwayat node, area, dan direktorinya. Untuk mengubah node atau area, buka tab lain. Jika akses ke suatu area dicabut, tab akan melaporkannya dan tidak beralih ke area yang berbeda.
3. Buka direktori dengan namanya, Enter, atau Right. Setiap daftar non-root menyertakan **..**; menekan Enter pada entri tersebut atau Left akan kembali ke direktori induk. Baris induk tetap tersedia di direktori yang kosong atau terfilter dan tidak pernah menjadi target pemilihan maupun mutasi. Gunakan breadcrumb jalur, Back/Forward, Parent, atau editor jalur untuk bernavigasi. Setiap panel mendukung delapan tab yang dapat dinavigasikan secara independen.
4. Pilih entri dengan kotak centang atau Space; Shift+klik memilih suatu rentang. Toolbar navigasi ringkas menjaga arah penyalinan tetap terlihat sebagai **A → B** atau **B → A**, dengan tindakan ikon bernama untuk New folder, Upload, dan fokus panel. Copy meninjau sumber dan tujuan secara tepat sebelum memulai pekerjaan daemon.
5. Buka **Transfers** untuk melihat fase, progres file/byte, jalur saat ini, kegagalan, serta Pause/Resume/Cancel. Untuk direktori yang dipilih, dialog penyalinan juga menawarkan Archive dan Pack & restore. Antrean membedakan snapshot sumber, pengodean, transfer byte terkode, pemulihan, dan publikasi; byte yang telah ditransfer saja tidak berarti tujuan sudah siap.

Pada jendela sempit, sakelar A/B menampilkan satu panel pada satu waktu tanpa membuang panel lainnya. Pada jendela yang lebih lebar, seret pemisah, atau fokuskan lalu tekan Left/Right, untuk menyesuaikan lebar. Daftar digulir di dalam panel. Halaman direktori berisi hingga 200 entri; **Load next 200 entries** memperpanjang daftar saat ini. Pemfilteran dan pengurutan berlaku pada entri yang telah dimuat; direktori diurutkan terlebih dahulu. Entri tersembunyi tersedia dari menu panel.

| Pintasan, saat fokus berada di dalam panel | Tindakan |
| --- | --- |
| Tab / Shift+Tab | Beralih antar panel file, setelah masuk dari keyboard maupun pointer |
| Escape | Beralih antara daftar dan alat panel; Tab di dalam alat mengikuti kontrol normal |
| F6 / Shift+F6 | Meninggalkan panel menuju wilayah Console berikutnya/sebelumnya |
| Enter / Space | Membuka / memilih entri yang sedang difokuskan |
| Left / Right | Direktori induk / membuka direktori yang sedang difokuskan |
| Up / Down | Memindahkan fokus baris |
| Alt+Left / Alt+Right / Alt+Up | Mundur / maju / induk |
| Ctrl/Command+L | Mengedit jalur relatif terhadap root |
| F2 / F4 / F5 | Mengubah nama / mengedit / meninjau penyalinan ke panel lain |
| Delete | Meninjau pemindahan entri terpilih ke tempat sampah |

Masuk melalui keyboard dari bilah sisi mendarat pada target fokus daftar yang sama seperti masuk melalui pointer. Mengklik kolom input atau pemilih tetap mempertahankan perilaku input bawaan; dialog dan editor memegang kendali atas tombolnya masing-masing. Kursor aktif hanya ditampilkan di panel pemiliknya, terlepas dari file yang dipilih. Menahan tombol navigasi akan mengulang pergerakan baris.

Menu panel juga menyediakan New file, New folder, Upload, Download, dan Restore from trash. Symlink ditampilkan tetapi tidak diikuti; navigasikan ke jalur target aslinya. File khusus, soket, dan perangkat tidak dibuka sebagai konten reguler.

## Mengedit tanpa kehilangan perubahan penulis lain {#edit-without-losing-another-writers-change}

Editor dimuat sesuai permintaan dan mendukung file UTF-8 hingga 1 MiB, delapan buffer, cari/ganti, urungkan (undo), nomor baris, serta penyorotan sintaks JSON/JavaScript/TypeScript. Ctrl/Command+S menyimpan buffer yang dapat ditulis yang telah berubah. Perubahan tema, pelipatan baris, label bahasa, dan mode baca-saja tetap mempertahankan instans CodeMirror, kursor, dan riwayat undo. Editor memfokuskan dokumen aktif, menampilkan baris/kolom dan panjang seleksi, serta menawarkan kontrol Wrap untuk baris yang panjang. F6 memutar fokus antara tab, alat, dan dokumen di dalam dialog; Escape dapat meminimalkan editor tanpa membuang buffer. Buffer tetap berada di memori saat editor diminimalkan atau Anda berpindah ke bagian Console lainnya; saat halaman dimuat ulang atau ditutup, peringatan akan muncul jika ada buffer yang belum disimpan. Buffer dibersihkan saat keluar (sign-out) dan tidak disimpan di penyimpanan browser.

Penyimpanan memerlukan versi yang dikembalikan saat pembacaan. Versi yang usang akan ditolak, sehingga buffer tetap utuh. **Save copy** membuat nama file yang berbeda tanpa menimpa file asli. **Reload** memerlukan konfirmasi sebelum mengganti buffer saat ini. Menutup buffer yang belum disimpan memerlukan konfirmasi. Mengubah nama file atau direktori induknya di dalam ruang kerja akan memperbarui lokasi buffer yang terbuka tanpa kehilangan teks yang belum disimpan; versi yang sudah usang tetap usang. UTF-8 BOM dan akhiran baris LF/CRLF/CR yang seragam tetap dipertahankan. Akhiran baris campuran dipratinjau dalam mode baca-saja. Data biner dan file yang lebih besar menggunakan transfer/unduhan sebagai gantinya.

File reguler yang di-stage disinkronkan sebelum publikasi atomik. File teks yang sudah ada mempertahankan pemilik/grup dan bit izin dasar. ACL, atribut tambahan, tata letak sparse, dan hubungan hard-link tidak dipertahankan oleh penggantian teks maupun penyalinan. Pemeriksaan versi menserialisasi penulisan Omnitron; pemeriksaan ini bukan compare-and-swap sistem operasi terhadap proses lain yang tidak terkait. Hindari mengedit file secara bersamaan melalui program berhak istimewa lainnya.

## Mengonfigurasi akses per node {#configure-access-per-node}

Ekspor `/` bawaan tidak menaikkan hak daemon menjadi root. Direktori dan file yang tidak dapat dibaca akan mengembalikan kesalahan izin. Konfigurasikan setiap node secara independen di `~/.omnitron/config.json`, mulai ulang melalui peluncuran terkontrol normal Anda, lalu periksa **Files → Node → Root**. Gabungkan kolom `files` ke dalam objek JSON yang ada; pertahankan pengaturan peran, autentikasi, dan transportasinya. Ini adalah konfigurasi daemon, bukan blok `daemon` di dalam `omnitron.config.ts` milik suatu proyek.

```json
{
  "files": {
    "enabled": true,
    "roots": [
      { "id": "projects", "label": "Projects", "path": "/srv/projects", "protectedPaths": ["production/shared-data"] },
      { "id": "logs", "label": "Logs", "path": "/var/log", "readOnly": true }
    ]
  }
}
```

| Konfigurasi | Efek |
| --- | --- |
| `files` dihilangkan, atau `files: { enabled: true }` | Akses administrator ke root sistem file `/` |
| `files.roots: [...]` | Mengganti bawaan dengan ekspor eksplisit, hingga 32 root |
| `readOnly: true` pada sebuah root | Menolak pengeditan, unggahan, tujuan penyalinan, pengubahan nama, pembuangan ke tempat sampah, dan pemulihan |
| `files.roots: []` atau `files.enabled: false` | Tidak mengekspor direktori apa pun |

ID root adalah pengidentifikasi API yang stabil; label hanya untuk presentasi. Jalur harus bersifat absolut. Jalur permintaan yang relatif terhadap root menolak traversal, nama staging yang dicadangkan, karakter kontrol, dan komponen symlink. Root disematkan ke jalur kanonis dan identitas sistem filenya selama masa hidup daemon. Mengubah direktori yang disematkan memerlukan peninjauan konfigurasi dan mulai ulang. Pemeriksaan ini membatasi klien API; pemeriksaan ini tidak membentuk sandbox OS terhadap proses lokal berhak istimewa yang melakukan race condition penggantian direktori. Gunakan identitas OS atau isolasi mount untuk beban kerja lokal yang tidak tepercaya.

Keamanan struktural ditegakkan pada setiap node, secara independen dari Console. Root yang diekspor dan direktori host kritis tetap (termasuk `/etc`, `/usr`, `/var`, `/System` dan `/Users` di macOS, beserta alias/subdirektori strukturalnya) tidak dapat diubah namanya atau dipindahkan ke tempat sampah. Tambahkan `protectedPaths` ke sebuah root untuk entri khusus aplikasi, menggunakan jalur yang relatif terhadap root. Entri yang dilindungi dan leluhurnya tidak dapat direlokasi; entri anak biasa tetap dapat dijelajahi, diedit, dan diubah namanya sesuai izin root yang ada. Ini adalah perlindungan struktural, bukan kunci tulis sistem file menyeluruh atau sandbox OS. Jalur kustom ditambahkan ke pengaman tetap tersebut.

Pengubahan nama mengubah satu nama di dalam direktori induk yang sama. Baik UI maupun node menolak nama kosong/yang dicadangkan, garis miring, karakter kontrol, dan nama yang melebihi 255 byte UTF-8. Formulir memvalidasi sebelum pengiriman; permintaan API/CLI langsung menerima pemeriksaan node yang sama. `protectedPaths` yang dikembalikan bersama root merupakan proyeksi UI yang bersifat advisori, bukan otorisasi. Node yang lebih lama memerlukan pembaruan backend untuk menegakkan kebijakan baru.

Penulisan sementara dan tempat sampah yang dapat dipulihkan berada di direktori privat `.omnitron-files` di dalam direktori induk item tersebut, pada sistem file tujuan. Direktori tersebut harus dimiliki oleh pengguna daemon dan memiliki mode 0700. Direktori ini disembunyikan dari daftar dan tidak dapat diakses melalui API. Hal ini memungkinkan ekspor `/` tanpa memerlukan izin tulis di `/`, dan menghindari masalah pengubahan nama atomik lintas sistem file.

## Protokol transfer dan pemulihan {#transfer-protocol-and-recovery}

`OmnitronFiles` adalah layanan yang menghadap pengguna yang digunakan bersama oleh Console dan CLI. Setiap metode publik memerlukan peran `admin`; panggilan sensitif memvalidasi ulang sesi pengguna saat ini secara independen dari otorisasi transpor yang di-cache. Pembacaan konten dan intensi penulisan diaudit. Persistensi intensi yang diwajibkan menerapkan fail-closed. Isi berkas dan payload chunk tidak ditulis ke detail audit.

`OmnitronFileNode` adalah endpoint mesh yang terautentikasi. Endpoint ini memerlukan identitas `service_role` bertanda tangan dengan subjek `mesh:` serta mengekspos `invoke` (union permintaan berkas v1 bertipe statis, tidak pernah berupa nama RPC atau perintah shell sembarang) dan `confirmArchiveRetirement` (pemberitahuan penerima khusus slave yang memverifikasi arsip transfer yang dipensiunkan setelah promosi rilis controller terkonfirmasi). Peer control-plane memberi namespace pada identitas aktor; tanda terima unggahan dan tempat sampah dimiliki oleh aktor tersebut. Master me-resolve ID node yang terdaftar melalui `SlaveConnector` yang sudah ada. Kredensial browser pengguna tidak dapat memanggil endpoint mesh ini. Transpor TCP fleet membawa identitas peer yang telah diverifikasi ke dalam konteks pemanggilan yang sama yang digunakan oleh penjaga layanan dan audit; identitas yang hilang akan gagal secara tertutup.

Admisi unggahan memiliki kunci idempotensi yang dibuat oleh pemanggil, dipersistensikan sebelum permintaan mulai jarak jauh sehingga respons yang hilang tidak mengalokasikan sesi lain. Penyalinan terlebih dahulu membuat manifes terbatas, lalu mentransfer satu blok terverifikasi pada satu waktu. Node penerima menyinkronkan byte sebelum memajukan konfirmasi tahan lama. Frame duplikat hanya diterima jika isinya cocok dengan yang sudah dikonfirmasi sebelumnya. SHA-256 melindungi setiap blok; proses commit mencatat hash tujuan secara lengkap. Publikasi berkas reguler menggunakan tautan tanpa-timpa dari staging privat, sehingga berkas parsial tidak terlihat dengan nama akhirnya. Respons commit yang hilang direkonsiliasi terhadap inode tujuan dan tanda terima yang tercatat, bukan diulang secara membabi buta sebagai salinan baru.

Transfer berkas biasa menggunakan frame base64 serial sebesar 256 KiB melalui Netron RPC yang ada (`capacity = 1`), memberikan penggunaan memori yang terikat dan backpressure eksplisit dengan overhead pengkodean sekitar sepertiga. Transfer arsip lokal yang tidak dapat diubah yang telah diterima bernegosiasi hingga frame base64 2 MiB (di-pipeline hingga `min(6, floor(4 MiB / limit))` RPC dalam penerbangan dengan penghentian tahan lama secara berurutan) dan penggunaan ulang anggota TAR sisi penerima hanya-digest hingga 8 MiB (`reuseArchiveChunk`). Byte lintas-node saat ini melewati daemon koordinator, bukan browser. Aliran biner peer langsung tetap menjadi optimasi protokol masa depan, bukan jaminan saat ini.

Koordinator mempersistensikan manifes dan progres dalam penyimpanan state daemon yang ada. Pekerjaan yang dimulai ulang menjadi **terinterupsi** dan memerlukan tindakan Lanjutkan (Resume) secara eksplisit. Pekerjaan baru mempersistensikan permintaan aslinya, sehingga tindakan Lanjutkan eksplisit dapat mencoba ulang perencanaan yang terinterupsi. Pekerjaan lama tanpa permintaan tersebut memerlukan penyalinan baru. Rencana arsip yang sudah tersimpan selalu menggunakan ulang snapshot immutable yang telah diterima, alih-alih diam-diam mengambil ulang berkas sumber yang berubah. Jeda (Pause) berlaku pada checkpoint berikutnya; blok yang sedang dikirim dapat diselesaikan. Otoritas saat ini diperiksa ulang selama perencanaan dan di antara blok transfer. Batal (Cancel) menghapus staging yang belum selesai ketika hasilnya diketahui; tindakan ini tidak pernah mengembalikan berkas yang sudah dipublikasikan. Commit yang ambigu harus direkonsiliasi sebelum pembatalan.

Dalam mode **Berkas** biasa, berkas tujuan yang sudah ada tidak pernah ditimpa dan direktori yang ada dapat menerima entri salinan tambahan. Penyalinan adalah operasi per berkas, bukan snapshot pohon transaksional: perubahan pada sumber menggagalkan pemeriksaan versi berkas tersebut, dan berkas yang telah selesai sebelumnya tetap dipertahankan. Direktori sumber yang berubah setelah pembuatan manifes tidak mengubah manifes tersebut menjadi cermin langsung.

| Batas | Nilai saat ini |
| --- | --- |
| Editor teks | 1 MiB UTF-8, 8 buffer browser |
| Direktori | 10.000 entri; 200 per halaman |
| Manifes salinan | 200 sumber terpilih, 10.000 entri, 32 komponen path |
| Payload berkas / salinan | 100 GiB |
| Pekerjaan koordinator bersamaan | 4 |
| Persiapan / pemulihan arsip per node | 2 / 2 |
| Permintaan node bersamaan / penulisan belum selesai | 32 / 32 |
| Pekerjaan yang dipertahankan | 100; pekerjaan yang selesai/dibatalkan dengan pembersihan terkonfirmasi memberi ruang (tanda terima transfer direktori yang tertunda dipertahankan saat penggusuran) |
| Tanda terima unggahan/sampah node | Masing-masing 1.000; penulisan yang belum selesai dan sampah yang belum dipulihkan tidak pernah kedaluwarsa secara otomatis |
| Unduhan browser portabel | 32 MiB; gunakan CLI untuk berkas yang lebih besar |

Koordinator mengonfirmasi tanda terima akhir hanya setelah mempersistensikan kursor berikutnya; ini membebaskan kapasitas tanda terima tanpa menghapus berkas yang dipublikasikan. Unggahan browser dan CLI mengonfirmasi setelah menerima commit yang berhasil. Tanda terima yang telah selesai/dibatalkan tetapi belum dikonfirmasi dapat diklaim ulang setelah 30 hari saat jurnal penuh. Tanda terima sampah yang telah dipulihkan dapat diklaim ulang saat penuh. Mencapai batas tanpa catatan yang dapat diklaim ulang akan gagal secara eksplisit; berkas tidak dihapus diam-diam. Pemulihan merekonsiliasi pemindahan yang berhasil sebelum konfirmasi jurnalnya gagal, menggunakan identitas sistem berkas asli; tujuan yang tidak terkait tetap menjadi konflik. Sampah menggunakan ruang disk hingga dipulihkan atau ditangani oleh administrator di luar ruang kerja. Penghapusan permanen dan kuota disk yang dapat dikonfigurasi belum diimplementasikan. Jangan gunakan ruang kerja ini sebagai sistem cadangan.

Progres unggahan/unduhan browser terikat pada halaman tersebut; meninggalkan atau menutup halaman dapat mengganggu operasi ini, dan melakukan unmount pada ruang kerja (termasuk setelah pencabutan akses) menutup admisi transfer secara sinkron sehingga promise yang tertunda tidak mengeluarkan panggilan lanjutan. Pemindahan banyak item ke sampah melaporkan progres parsial yang tepat (`Moved to trash: X of Y confirmed... Z not attempted`) jika ada entri yang gagal di tengah batch. Unduhan browser membaca dan memverifikasi chunk awal bahkan untuk berkas kosong (0-byte) dengan batas EOF dan ukuran yang ketat. Transfer node-ke-node dimiliki oleh daemon. Setelah unggahan browser kehilangan respons publikasinya, periksa tanda terima yang ditampilkan sebelum mencoba ulang. Jangan menganggap kesalahan jaringan berarti tidak ada berkas yang dipublikasikan.

## Menyalin direktori melalui arsip {#copy-a-directory-through-an-archive}

Pilih tepat satu direktori, pilih tujuan di panel lainnya, lalu buka Salin.
Mode output bersifat eksplisit:

| Mode | Hasil |
| --- | --- |
| **Berkas** | Penyalinan rekursif biasa; setiap berkas dipublikasikan secara terpisah |
| **Arsip** | Berkas arsip baru di tujuan, tanpa ekstraksi |
| **Kemas & pulihkan** | Arsip sumber yang ditransfer dan diverifikasi, lalu dipulihkan ke dalam folder tujuan baru |

Pemilih format muncul setelah pemeriksaan kapabilitas pada node yang dipilih. Adapter yang didukung mencakup TAR, gzip/bzip2/xz/Zstandard TAR, ZIP, dan 7-Zip ketika codec yang diperlukan lolos pemeriksaan. Ketersediaan arsip diperiksa di sumber; pemulihan juga memerlukan dekoder di tujuan. Pemeriksaan tujuan saat ini mengharuskan pasangan enkoder/dekoder lokal yang berfungsi; instalasi khusus dekoder tidak diiklankan. 7-Zip saat ini hanya menghasilkan berkas arsip. Format tidak pernah disimpulkan dari ekstensi berkas atau ditampilkan sebagai tersedia hanya karena berkas eksekusinya ada. Nama berkas arsip yang dipilih harus diakhiri dengan ekstensi formatnya; folder yang dipulihkan menggunakan nama biasa yang tervalidasi. Kapabilitas menampilkan waktu pengamatannya dan dapat dicoba ulang setelah node tidak tersedia; penyalinan biasa tetap tersedia.

Sumber membuat snapshot privat dengan manifes terbatas, memverifikasi setiap berkas, dan memeriksa ulang pohon direktori sebelum pengkodean. Hanya berkas reguler dan direktori yang diterima: tidak ada symlink, perangkat, root yang diekspor, atau pohon struktural yang dilindungi. Batasnya adalah 10.000 entri, 32 komponen path, dan masing-masing 100 GiB untuk byte sumber maupun byte hasil pengkodean. Penyimpanan snapshot sumber dan data terkode menggunakan ruang disk hingga selesai atau dibatalkan. Jeda menghentikan pekerjaan koordinator pada checkpoint; pekerjaan snapshot/pemulihan yang sudah diterima pada sebuah node dapat diselesaikan. Tugas arsip native yang aktif juga memblokir serah terima backend; proses shutdown membatalkan dan mengurasnya sebelum melepaskan jurnalnya. Pembatalan meminta pembersihan dan mempertahankan publikasi yang belum terselesaikan untuk pemulihan eksplisit.

Berkas arsip menggunakan tanda terima publikasi berkas atomik reguler. Direktori yang dipulihkan menggunakan reservasi tujuan eksklusif dan identitas sistem berkas yang tercatat: entri yang sudah ada tidak pernah diganti, dan folder dapat terlihat sementara kontennya yang terverifikasi sedang dipublikasikan. Ini **bukan** penggantian nama pohon secara atomik. Unggahan direktori mesh yang dikonfirmasi ke `~/.omnitron/releases/<release>` (ketika `OMNITRON_RELEASES_DIR` tidak disetel) juga mencatat tanda terima publikasi fisik privat (`files:release-ack:<uploadId>`) sehingga controller nantinya dapat memberi tahu slave yang menganggur melalui `OmnitronFileNode.confirmArchiveRetirement` untuk mengklaim ulang arsip rilis yang telah digantikan secara aman setelah promosi terkonfirmasi. Antrean menandai publikasi yang tidak lengkap; Lanjutkan merekonsiliasi tanda terima yang sama alih-alih memulai penyalinan lain. Konsumen harus menunggu hingga status **selesai** sebelum menggunakan folder tersebut. Utilitas arsip hanya mengeluarkan byte; utilitas tersebut tidak memilih path sistem berkas atau mengekstrak entri arsip ke direktori publik. Manifes yang diterima menentukan path, panjang, dan hash. Berkas yang dipulihkan mempertahankan bit izin dasar dari manifes. Pengkodean arsip portabel mempertahankan bit executable/group/world sambil memastikan izin baca pemilik untuk berkas dan izin baca/tulis/cari pemilik untuk direktori; kepemilikan, ACL, dan atribut tambahan tidak ditransfer.

Jika penyalinan atau pembatalan telah selesai tetapi penghapusan snapshot sumber atau pembersihan tanda terima tujuan tidak dapat dikonfirmasi, hasilnya tetap selesai/dibatalkan dengan status **pembersihan tertunda**. **Ulangi pembersihan** (CLI `files resume`) hanya mencoba ulang pembersihan tersebut. Tindakan ini tidak mengulang transfer atau menimpa tujuan. Pekerjaan semacam itu dipertahankan hingga pembersihan dikonfirmasi.

## CLI {#cli}

`omnitron files` menggunakan layanan yang sama. Semua perintah mendukung mode global `--json`. CLI lokal memiliki identitas soket lokal tepercaya; CLI tidak mewarisi akun browser, sehingga kepemilikan transfer/sampahnya terpisah.

```bash
omnitron --json files roots --node local
omnitron --json files list srv --node local --root system
omnitron --json files stat srv/project/config.json --root system
omnitron --json files read srv/project/config.json --root system
omnitron --json files copy srv/project --root system \
  --to-node <registered-node-id> --to-root system --to-path srv/staging
omnitron --json files archive-formats --node <source-node> --to-node <destination-node>
omnitron --json files copy srv/project --node <source-node> --root system \
  --to-node <destination-node> --to-root system --to-path srv/staging \
  --archive-format tar.gz --archive-output archive --archive-name project.tar.gz
omnitron --json files copy srv/project --node <source-node> --root system \
  --to-node <destination-node> --to-root system --to-path srv/staging \
  --archive-format tar.gz --archive-output directory --archive-name restored-project
omnitron --json files transfers
omnitron --json files pause <transfer-id>
omnitron --json files resume <transfer-id>
omnitron --json files cancel <transfer-id>
```

`files list --after <name> --revision <version>` meminta halaman direktori berikutnya. `files save <path> --from <local-file> --version <version>` melakukan penyimpanan terperiksa; `--version new` membuat berkas baru tanpa penggantian. Perintah `omnitron --json files save` yang berhasil mengembalikan metadata berkas beserta revisi barunya. Gunakan revisi tersebut untuk penyuntingan terperiksa berikutnya. `files rename <path> --to <root-relative-path> --version <version>` dan `files trash <path> --version <version>` memerlukan versi teramati secara eksplisit; tujuan pengubahan nama harus mempertahankan direktori induk yang sama. Gunakan `files trash-list --root <id>` dan `files restore <trash-id> --node <id>` untuk pemulihan. `files mkdir <path> --root <id>` membuat direktori.

`files upload <path> --from <local-file> --root <id>` mengalirkan chunk yang terverifikasi. `files download <path> --to <new-local-file> --root <id>` melakukan staging secara lokal dan menolak penimpaan. Setelah unggahan yang ambigu, `files upload-status <id>`, `files upload-finish <id>`, dan `files upload-abort <id>` memeriksa/merekonsiliasi tanda terimanya pada `--node` yang dipilih. Finish tidak dapat memublikasikan data yang tidak lengkap; abort tidak dapat membuang tanda terima yang sedang melakukan commit dan belum terselesaikan.

## Klien API bertipe {#typed-api-clients}

Layanan terautentikasi yang sama tersedia melalui `IOmnitronFilesService` dari
`@omnitron-dev/omnitron/dto/services`. Dapatkan proxy `OmnitronFiles` melalui
koneksi Netron terautentikasi Anda yang sudah ada; panggilan manusia memerlukan sesi admin
aktif yang sama seperti Console. Jangan memanggil endpoint mesh internal secara langsung.

```typescript
import type {
  IOmnitronFilesService,
  FileLocation,
  FileArchiveFormat,
  FileArchiveOptions,
  FileTransfer,
} from '@omnitron-dev/omnitron/dto/services';

async function copyFolder(
  files: IOmnitronFilesService,
  source: FileLocation,
  destination: FileLocation,
  format: FileArchiveFormat,
  name: string,
  output: FileArchiveOptions['output'],
): Promise<FileTransfer> {
  const entry = await files.stat(source);
  if (entry.kind !== 'directory') throw new Error('Select one directory');
  const capabilities = await files.archiveFormats({
    nodeId: source.nodeId, destinationNodeId: destination.nodeId,
  });
  if (!capabilities.formats.some(item => item.format === format && item.outputs.includes(output))) {
    throw new Error('The selected node pair does not support this format and output');
  }
  return files.copy({
    sources: [{ ...source, version: entry.version }],
    destination,
    archive: { format, name, output },
  });
}
```

Job yang dikembalikan adalah hasil admisi, bukan tanda terima penyelesaian. Baca `transfers`
dan gunakan `controlTransfer` untuk menjeda, melanjutkan, atau membatalkan. Tunggu hingga **completed** dan
periksa `cleanupPending` secara terpisah; `bytes === totalBytes` tidak mengonfirmasi
pemulihan atau publikasi. Kapabilitas dapat berubah setelah observasi, sehingga admisi
dan eksekusi memvalidasi ulang format yang dipilih.

| Kontrak | Makna |
| --- | --- |
| `FileLocation` | Node terdaftar, root yang diekspor, dan path relatif terhadap root |
| `FileRoot`, `FileEntry` | Kebijakan root dan metadata/versi yang diamati; metadata tidak memberikan otoritas |
| `FileDocument` | Konten UTF-8 terbatas, BOM, dan versi yang digunakan untuk penyimpanan terperiksa |
| `FileArchiveCapabilities` | Format node yang diamati, mode output yang didukung, dan batasannya |
| `FileTransfer` | Fase persisten, progres, bukti publikasi, error, dan status pembersihan |

`FILE_ARCHIVE_FORMATS` mencantumkan format protokol; ini tidak menyatakan bahwa format tersebut terpasang
di suatu node. `fileNameError` dan `fileStructureError` mendukung validasi UI yang bersifat saran;
node menegakkan pemeriksaan nama, struktur, dan otorisasi secara independen.

## Referensi desain dan titik ekstensi {#design-references-and-extension-points}

Model interaksi membandingkan pengelola berkas representatif di seluruh lingkungan desktop, terminal, dan browser; ini bukan klaim untuk menginventarisasi setiap pengelola berkas.

| Referensi | Prinsip yang diterapkan |
| --- | --- |
| [WinSCP Commander](https://winscp.net/eng/docs/ui_commander) dan [antrean transfer](https://winscp.net/eng/docs/ui_queue) | Panel independen, sumber/tujuan yang eksplisit, progres latar belakang |
| [Total Commander](https://www.ghisler.com/featurel.htm) | Operasi dua panel dan pekerjaan server-ke-server |
| [Midnight Commander](https://source.midnight-commander.org/man/mc.html) | Navigasi keyboard yang produktif dan penyuntingan terintegrasi |
| [Yazi](https://yazi-rs.github.io/docs/quick-start/) | Tab, navigasi cepat, dan detail progresif |
| [Directory Opus](https://docs.dopus.com/doku.php?id=basic_concepts:the_lister) | Kejelasan sumber/tujuan dan tampilan independen |
| [File Browser](https://github.com/filebrowser/filebrowser) dan [Filestash](https://www.filestash.app/sftp-client.html) | Ruang kerja browser yang menggabungkan navigasi, transfer, dan penyuntingan |
| [VS Code Remote SSH](https://code.visualstudio.com/docs/remote/ssh) | Identitas remote yang terlihat saat menyunting |

Prism menyediakan tab dengan kontrol tutup individual, viewport tabel, dialog konfirmasi, tema, dan tata letak aplikasi. MUI menyediakan tabel, menu, breadcrumb, dialog responsif, dan kontrol yang aksesibel. CodeMirror menyediakan mesin penyuntingan kode yang dimuat secara lazy alih-alih editor rich-text kedua. Tidak ada paket Titan/Prism bersama yang dibangun ulang untuk menambahkan ruang kerja ini.

Pekerjaan mendatang sengaja dipisahkan dari kontrak v1: transfer biner terautentikasi langsung, rekonsiliasi unggah-browser persisten, perbandingan/sinkronisasi direktori, pencarian terindeks rekursif, retensi/kuota sampah yang dapat dikonfigurasi, codec pratinjau yang lebih kaya, dan pemberian akses agen terdelegasi opsional per root. Akses agen harus merupakan atenuasi eksplisit dari otoritas manusia, bukan token admin yang diserahkan ke SDK penyedia. Lihat [arsitektur agen](./agents.md) dan [akses](./access.md).

Snapshot arsip dan tugas pemulihan yang aktif memblokir serah terima backend hingga selesai. Penghentian daemon membatalkan dan mengosongkan subprosesnya sebelum menutup penyimpanan staging privat.

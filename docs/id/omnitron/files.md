---
id: "id/omnitron/files"
slug: "/id/docs/omnitron/files"
title: "Ruang kerja file"
description: "Navigasi, edit, dan transfer file di seluruh node Omnitron melalui kontrak Console dan CLI yang sama dan teraudit."
locale: "id"
canonicalId: "omnitron/files"
canonicalSha256: "22694c56932a3b14"
---

# Ruang kerja file {#file-workspace}

Buka **Files** di Console. Panel **A** dan **B** keduanya terbuka pada daemon lokal. Setiap panel dapat menampung tab untuk lokasi lokal dan remote. Membuka Files tidak menghubungi sistem file remote. Sebuah node harus menjalankan daemon Omnitron yang kompatibel. Setelah upgrade node atau perubahan kebijakan, gunakan tombol **Refresh** pada panel untuk memuat ulang daftar root dan direktori yang tersedia. Kegagalan koneksi dan izin tetap terlihat hingga percobaan ulang berhasil; node yang tidak tersedia tidak diperlakukan sebagai sistem file kosong. Operasi file menggunakan mesh Netron yang terautentikasi; tidak diperlukan server SFTP maupun kredensial SSH yang disimpan di browser.

**Lokal berarti host daemon.** Upload dan Download mengacu pada komputer yang menjalankan browser Anda. Memilih proyek tidak membatasi otoritas sistem file: ini adalah ruang kerja administrator.

## Mulai dengan sebuah lokasi {#start-with-a-location}

1. Untuk bekerja secara lokal, langsung bernavigasi di salah satu panel. Untuk membuka lokasi lain, tekan **+** di panel tersebut dan pilih sebuah node. Untuk membandingkan dua direktori pada node yang sama, pilih node tersebut lagi. Escape membatalkan tanpa membuka tab atau membaca sistem file remote.
2. Node yang mengekspor satu area file akan membukanya secara langsung. **Filesystem** default adalah `/` pada host daemon, sesuai izin sistem operasinya. Jika sebuah node mengekspor beberapa area, pilih salah satunya; area baca-saja (read-only) ditandai. Tab menyimpan riwayat node, area, dan direktorinya. Untuk mengubah node atau area, buka tab lain. Jika akses ke suatu area dicabut, tab akan melaporkannya dan tidak berpindah ke area lain.
3. Buka direktori melalui namanya, Enter, atau tombol Right. Setiap daftar non-root menyertakan **..**; menekan Enter pada entri ini atau tombol Left akan kembali ke direktori induk. Baris induk tetap tersedia di direktori kosong/terfilter dan tidak pernah menjadi target seleksi atau mutasi. Gunakan breadcrumb jalur, Back/Forward, Parent, atau editor jalur untuk navigasi. Setiap panel mendukung delapan tab yang dapat dinavigasi secara independen.
4. Pilih entri dengan kotak centang atau Space; Shift+klik memilih rentang. Toolbar navigasi yang ringkas menjaga arah penyalinan tetap terlihat sebagai **A → B** atau **B → A**, dengan tindakan ikon bernama untuk New folder, Upload, dan fokus panel. Copy meninjau sumber dan tujuan secara persis sebelum memulai job daemon.
5. Buka **Transfers** untuk melihat fase, progres file/byte, jalur saat ini, kegagalan, serta Pause/Resume/Cancel. Untuk direktori yang dipilih, dialog salin juga menawarkan Archive dan Pack & restore. Antrean membedakan snapshot sumber, pengodean (encoding), transfer byte terkode, pemulihan (restoration), dan publikasi; byte yang ditransfer saja tidak berarti tujuan sudah siap.

Pada jendela yang sempit, tombol pengalih A/B menampilkan satu panel pada satu waktu tanpa membuang panel lainnya. Pada jendela yang lebih lebar, seret pemisah (separator), atau fokuskan dan tekan Left/Right, untuk menyesuaikan lebar. Daftar digulir di dalam panel. Halaman direktori berisi hingga 200 entri; **Load next 200 entries** memperpanjang daftar saat ini. Pemfilteran dan pengurutan berlaku untuk entri yang sudah dimuat; direktori diurutkan terlebih dahulu. Entri tersembunyi tersedia dari menu panel.

| Pintasan, saat fokus berada di dalam panel | Tindakan |
| --- | --- |
| Tab / Shift+Tab | Beralih antarpanel file, setelah masuk dari keyboard maupun pointer |
| Escape | Beralih antara daftar dan alat panel; Tab di alat mengikuti kontrol normal |
| F6 / Shift+F6 | Keluar dari panel menuju area Console berikutnya/sebelumnya |
| Enter / Space | Buka / pilih entri yang sedang difokuskan |
| Left / Right | Direktori induk / buka direktori yang sedang difokuskan |
| Up / Down | Pindahkan fokus baris |
| Alt+Left / Alt+Right / Alt+Up | Mundur / maju / induk |
| Ctrl/Command+L | Edit jalur relatif terhadap root |
| F2 / F4 / F5 | Ubah nama / edit / tinjau salinan ke panel lain |
| Delete | Tinjau pemindahan entri yang dipilih ke tempat sampah (trash) |

Masuk melalui keyboard dari bilah sisi (sidebar) mendarat pada target fokus daftar yang sama dengan masuk melalui pointer. Mengklik kolom atau pemilih tetap mempertahankan perilaku input bawaan; dialog dan editor menangani tombolnya sendiri. Kursor aktif hanya ditampilkan pada panel pemiliknya, terlepas dari file yang dipilih. Menahan tombol navigasi akan mengulang pergerakan baris.

Menu panel juga menyediakan New file, New folder, Upload, Download, dan Restore from trash. Symlink ditampilkan tetapi tidak diikuti; navigasilah ke jalur target yang sebenarnya. File khusus, soket, dan perangkat tidak dibuka sebagai konten biasa.

## Edit tanpa kehilangan perubahan penulis lain {#edit-without-losing-another-writers-change}

Editor dimuat sesuai permintaan dan mendukung file UTF-8 hingga 1 MiB, delapan buffer, cari/ganti, urungkan (undo), nomor baris, serta penyorotan sintaks JSON/JavaScript/TypeScript. Ctrl/Command+S menyimpan buffer yang dapat ditulis dan telah diubah. Perubahan tema, pelipatan baris (wrapping), label bahasa, dan mode baca-saja tetap mempertahankan instans CodeMirror, kursor, dan riwayat undo. Editor memfokuskan dokumen aktif, menampilkan baris/kolom serta panjang seleksi, dan menawarkan kontrol Wrap untuk baris yang panjang. F6 berpindah siklus antar-tab, alat, dan dokumen di dalam dialog; Escape dapat meminimalkan editor tanpa membuang buffer. Buffer tetap berada di memori saat editor diminimalkan atau saat Anda bernavigasi ke bagian Console lain; penutupan halaman (page unload) akan memperingatkan tentang buffer yang belum disimpan. Buffer dihapus saat keluar (sign-out) dan tidak disimpan di penyimpanan browser.

Penyimpanan memerlukan versi yang dikembalikan saat pembacaan. Versi yang sudah usang (stale) akan ditolak, dengan membiarkan buffer tetap utuh. **Save copy** membuat nama file yang berbeda tanpa menimpa. **Reload** memerlukan konfirmasi sebelum mengganti buffer saat ini. Menutup buffer yang belum disimpan (dirty) memerlukan konfirmasi. Mengubah nama file atau induknya di dalam ruang kerja akan memperbarui lokasi buffer yang terbuka tanpa menghilangkan teks yang belum disimpan; versi yang sudah usang tetap berstatus usang. UTF-8 BOM dan akhiran baris LF/CRLF/CR yang seragam dipertahankan. Akhiran baris campuran dipratinjau secara baca-saja. Data biner dan file yang lebih besar menggunakan transfer/download sebagai gantinya.

File reguler yang di-stage disinkronkan sebelum publikasi atomik. File teks yang ada mempertahankan pemilik/grup dan bit izin dasar. ACL, atribut tambahan (extended attributes), tata letak sparse, dan relasi hard-link tidak dipertahankan oleh penggantian teks atau penyalinan. Pemeriksaan versi mengurutkan penulisan Omnitron secara serial; pemeriksaan ini bukan operasi compare-and-swap tingkat sistem operasi terhadap proses lain yang tidak terkait. Hindari mengedit file secara bersamaan melalui program berhak istimewa lainnya.

## Konfigurasi akses per node {#configure-access-per-node}

Ekspor default `/` tidak menaikkan hak akses daemon menjadi root. Direktori dan file yang tidak dapat dibaca akan mengembalikan galat izin. Konfigurasikan setiap node secara independen di `~/.omnitron/config.json`, mulai ulang melalui rollout terkontrol seperti biasa, lalu periksa **Files → Node → Root**. Gabungkan kolom `files` ke dalam objek JSON yang sudah ada; pertahankan pengaturan peran, autentikasi, dan transport-nya. Ini adalah konfigurasi daemon, bukan blok `daemon` di dalam `omnitron.config.ts` proyek.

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
| `files.roots: [...]` | Mengganti default dengan ekspor eksplisit, hingga 32 root |
| `readOnly: true` pada sebuah root | Menolak pengeditan, unggahan, tujuan salinan, ubah nama, pembuangan ke trash, dan pemulihan |
| `files.roots: []` atau `files.enabled: false` | Tidak mengekspor direktori apa pun |

ID root adalah pengenal API yang stabil; label hanya untuk tampilan. Jalur harus absolut. Jalur permintaan yang relatif terhadap root menolak traversal, nama staging yang dicadangkan, karakter kontrol, dan komponen symlink. Root dikunci (pinned) ke jalur kanonik dan identitas sistem filenya selama masa hidup daemon. Mengubah direktori yang dikunci memerlukan peninjauan konfigurasi dan restart. Pemeriksaan ini membatasi klien API; pemeriksaan ini bukan merupakan sandbox OS terhadap proses lokal berhak istimewa yang melakukan race penggantian direktori. Gunakan identitas OS/isolasi mount untuk beban kerja lokal yang tidak tepercaya.

Keamanan struktural diterapkan pada setiap node, secara independen dari Console. Root yang diekspor dan direktori host kritis yang tetap (termasuk `/etc`, `/usr`, `/var`, `/System` dan `/Users` di macOS, serta alias struktural/subdirektorinya) tidak dapat diubah namanya atau dipindahkan ke trash. Tambahkan `protectedPaths` ke sebuah root untuk entri spesifik aplikasi, menggunakan jalur relatif terhadap root. Entri yang dilindungi beserta leluhurnya (ancestors) tidak dapat dipindahkan; entri turunan biasa tetap dapat dijelajahi, diedit, dan diubah namanya sesuai izin root yang ada. Ini adalah perlindungan struktural, bukan penguncian tulis sistem file menyeluruh atau sandbox OS. Jalur kustom ditambahkan ke pengaman tetap tersebut.

Ubah nama (rename) mengganti satu nama di dalam direktori induk yang sama. Baik UI maupun node menolak nama kosong/dicadangkan, garis miring, karakter kontrol, dan nama yang melebihi 255 byte UTF-8. Formulir melakukan validasi sebelum pengiriman; permintaan API/CLI langsung menerima pemeriksaan node yang sama. `protectedPaths` yang dikembalikan bersama root merupakan proyeksi UI yang bersifat penasihat, bukan otorisasi. Node yang lebih lama memerlukan pembaruan backend untuk menerapkan kebijakan baru.

Penulisan sementara dan trash yang dapat dipulihkan berada di direktori privat `.omnitron-files` di dalam direktori induk item, pada sistem file tujuan. Direktori tersebut harus dimiliki oleh pengguna daemon dan memiliki mode 0700. Direktori ini disembunyikan dari daftar dan tidak dapat diakses melalui API. Hal ini memungkinkan ekspor `/` tanpa memerlukan izin tulis pada `/`, serta menghindari masalah penggantian nama atomik lintas sistem file.

## Protokol transfer dan pemulihan {#transfer-protocol-and-recovery}

`OmnitronFiles` adalah layanan yang berhadapan langsung dengan pengguna dan digunakan bersama oleh Console serta CLI. Setiap metode publik memerlukan `admin`; pemanggilan sensitif memvalidasi ulang sesi pengguna saat ini secara independen dari otorisasi transpor yang di-cache. Pembacaan konten dan intensi penulisan diaudit. Kegagalan persistensi intensi yang diwajibkan akan berhenti secara aman (fail closed). Konten berkas dan payload chunk tidak ditulis ke dalam detail audit.

`OmnitronFileNode` adalah endpoint mesh yang terautentikasi. Endpoint ini memerlukan identitas `service_role` bertanda tangan dengan subjek `mesh:` dan hanya menerima union permintaan berkas v1 bertipe, tidak pernah menerima nama RPC arbitrer atau perintah shell. Peer control-plane memberi namespace pada identitas aktor; tanda terima unggahan dan tempat sampah dimiliki oleh aktor tersebut. Master menyelesaikan ID node terdaftar melalui `SlaveConnector` yang ada. Kredensial browser pengguna tidak dapat memanggil endpoint internal ini. Transpor TCP fleet membawa identitas peer yang terverifikasi ke dalam konteks pemanggilan yang sama yang digunakan oleh guard layanan dan audit; identitas yang hilang akan gagal secara aman (fail closed).

Admisi unggahan memiliki kunci idempotensi yang dibuat oleh pemanggil dan disimpan secara persisten sebelum permintaan mulai jarak jauh dikirim, sehingga respons yang hilang tidak mengalokasikan sesi lain. Penyalinan terlebih dahulu membuat manifes berbatas, lalu mentransfer satu blok terverifikasi pada satu waktu. Node penerima menyinkronkan byte sebelum memajukan konfirmasi persistennya. Frame duplikat hanya diterima jika kontennya yang sudah dikonfirmasi cocok. SHA-256 melindungi setiap blok; commit mencatat hash tujuan secara lengkap. Publikasi berkas reguler menggunakan tautan tanpa penimpaan dari staging privat, sehingga berkas parsial tidak terlihat dengan nama akhirnya. Respons commit yang hilang direkonsiliasi terhadap inode tujuan dan tanda terima yang tercatat, bukan diulang begitu saja sebagai salinan baru.

Transpor saat ini menggunakan frame base64 berukuran 256 KiB melalui RPC Netron yang ada. Mekanisme ini menyediakan penggunaan memori yang berbatas dan backpressure eksplisit dengan overhead pengodean sekitar sepertiga. Byte lintas node saat ini melewati daemon koordinator, bukan browser. Aliran biner peer langsung dan jalur transfer adaptif paralel merupakan optimasi protokol di masa depan, bukan jaminan saat ini.

Koordinator menyimpan manifes dan progres secara persisten di state store daemon yang ada. Tugas yang dimulai ulang akan berstatus **interrupted** dan memerlukan Resume eksplisit. Tugas baru menyimpan permintaan aslinya secara persisten, sehingga Resume eksplisit dapat mencoba ulang perencanaan yang terganggu. Tugas lama tanpa permintaan tersebut memerlukan penyalinan baru. Rencana arsip yang sudah tersimpan selalu menggunakan kembali snapshot imutabel yang telah diadmisi, alih-alih mengambil ulang berkas sumber yang berubah secara diam-diam. Jeda berlaku pada checkpoint berikutnya; blok yang sedang berjalan dapat diselesaikan. Otoritas saat ini diperiksa ulang selama perencanaan dan di antara blok transfer. Pembatalan menghapus staging yang belum selesai ketika hasilnya diketahui; pembatalan tidak pernah mengembalikan berkas yang sudah dipublikasikan. Commit yang ambigu harus direkonsiliasi sebelum pembatalan.

Pada mode **Files** biasa, berkas tujuan yang sudah ada tidak pernah ditimpa dan direktori yang sudah ada dapat menerima entri salinan tambahan. Penyalinan adalah operasi per berkas, bukan snapshot pohon transaksional: perubahan pada sumber menggagalkan pemeriksaan versi berkasnya, dan berkas yang sudah selesai sebelumnya tetap ada. Perubahan pada direktori sumber setelah pembuatan manifes tidak menjadikan manifes tersebut sebagai cermin langsung.

| Batas | Nilai saat ini |
| --- | --- |
| Editor teks | 1 MiB UTF-8, 8 buffer browser |
| Direktori | 10.000 entri; 200 per halaman |
| Manifes salinan | 200 sumber terpilih, 10.000 entri, 32 komponen jalur |
| Payload berkas / salinan | 100 GiB |
| Tugas koordinator bersamaan | 4 |
| Persiapan / pemulihan arsip per node | 2 / 2 |
| Permintaan node bersamaan / penulisan belum selesai | 32 / 32 |
| Tugas yang dipertahankan | 100; tugas selesai/dibatalkan dengan pembersihan terkonfirmasi memberi ruang |
| Tanda terima unggahan/tempat sampah node | 1.000 masing-masing; penulisan belum selesai dan tempat sampah belum dipulihkan tidak pernah kedaluwarsa otomatis |
| Unduhan browser portabel | 32 MiB; gunakan CLI untuk berkas yang lebih besar |

Koordinator mengonfirmasi tanda terima akhir hanya setelah menyimpan kursor berikutnya secara persisten; hal ini membebaskan kapasitas tanda terima tanpa menghapus berkas yang dipublikasikan. Unggahan browser dan CLI mengonfirmasi setelah menerima commit yang berhasil. Tanda terima selesai/dibatalkan yang belum dikonfirmasi dapat diklaim ulang setelah 30 hari saat jurnal penuh. Tanda terima tempat sampah yang sudah dipulihkan dapat diklaim ulang saat penuh. Mencapai batas tanpa catatan yang dapat diklaim ulang akan gagal secara eksplisit; berkas tidak dihapus permanen secara diam-diam. Pemulihan merekonsiliasi pemindahan yang berhasil sebelum konfirmasi jurnalnya gagal, menggunakan identitas sistem berkas asli; tujuan yang tidak terkait tetap menjadi konflik. Tempat sampah memakan ruang disk sampai dipulihkan atau ditangani oleh administrator di luar workspace. Penghapusan permanen dan kuota disk yang dapat dikonfigurasi belum diimplementasikan. Jangan gunakan workspace sebagai sistem pencadangan.

Progres unggahan/unduhan browser terikat pada halaman tersebut; meninggalkan atau menutup halaman dapat mengganggu operasi ini. Transfer antar-node dimiliki oleh daemon. Setelah unggahan browser kehilangan respons publikasinya, periksa tanda terima yang ditampilkan sebelum mencoba ulang. Jangan berasumsi bahwa kesalahan jaringan berarti tidak ada berkas yang dipublikasikan.

## Menyalin direktori melalui arsip {#copy-a-directory-through-an-archive}

Pilih tepat satu direktori, pilih tujuan di panel lainnya, lalu buka Salin.
Mode keluarannya bersifat eksplisit:

| Mode | Hasil |
| --- | --- |
| **Files** | Salinan rekursif biasa; setiap berkas dipublikasikan secara terpisah |
| **Archive** | Berkas arsip baru di tujuan, tanpa ekstraksi |
| **Pack & restore** | Arsip sumber ditransfer dan diverifikasi, lalu dipulihkan ke dalam folder tujuan baru |

Pemilih format muncul setelah pemeriksaan kapabilitas pada node yang dipilih. Adapter yang didukung mencakup TAR, TAR gzip/bzip2/xz/Zstandard, ZIP, dan 7-Zip apabila codec yang diperlukan lolos pemeriksaan. Ketersediaan arsip diperiksa pada sumber; pemulihan juga memerlukan dekoder tujuan. Pemeriksaan tujuan saat ini memerlukan pasangan enkoder/dekoder lokal yang berfungsi; instalasi khusus dekoder saja tidak ditampilkan. 7-Zip saat ini hanya menghasilkan berkas arsip. Format tidak pernah disimpulkan dari ekstensi berkas atau ditampilkan sebagai tersedia hanya karena file eksekutabelnya ada. Nama berkas arsip yang dipilih harus diakhiri dengan ekstensi format tersebut; folder yang dipulihkan menggunakan nama biasa yang tervalidasi. Kapabilitas menampilkan waktu observasinya dan dapat dicoba ulang setelah node tidak tersedia; penyalinan biasa tetap tersedia.

Sumber membuat snapshot privat dengan manifes berbatas, memverifikasi setiap berkas, dan memeriksa ulang pohon direktori sebelum pengodean. Hanya berkas reguler dan direktori yang diterima: tidak ada symlink, perangkat, root yang diekspor, atau pohon struktural yang dilindungi. Batasannya adalah 10.000 entri, 32 komponen jalur, serta masing-masing 100 GiB untuk byte sumber dan byte hasil pengodean. Penyimpanan snapshot sumber dan data hasil pengodean memakan ruang disk hingga selesai atau dibatalkan. Jeda menghentikan pekerjaan koordinator di checkpoint; pekerjaan snapshot/pemulihan yang sudah diadmisi pada suatu node dapat selesai. Tugas arsip native yang aktif juga memblokir serah terima backend; proses shutdown membatalkan dan mengurasnya sebelum melepaskan jurnalnya. Pembatalan meminta pembersihan dan mempertahankan publikasi yang belum terselesaikan untuk pemulihan eksplisit.

Berkas arsip menggunakan tanda terima publikasi berkas atomik reguler. Direktori yang dipulihkan menggunakan reservasi tujuan eksklusif dan identitas sistem berkas yang tercatat: entri yang ada tidak pernah diganti, dan folder dapat terlihat saat kontennya yang terverifikasi sedang dipublikasikan. Ini **bukan** penggantian nama pohon secara atomik. Antrean menandai publikasi yang belum lengkap; Resume merekonsiliasi tanda terima yang sama alih-alih memulai salinan lain. Konsumen harus menunggu status **completed** sebelum menggunakan folder tersebut. Utilitas arsip hanya menghasilkan byte; utilitas tersebut tidak memilih jalur sistem berkas atau mengekstrak entri arsip ke direktori publik. Manifes yang diadmisi menentukan jalur, panjang, dan hash. Berkas yang dipulihkan mempertahankan bit izin dasar dari manifes. Pengodean arsip portabel mempertahankan bit executable/group/world sambil memastikan izin baca pemilik untuk berkas dan izin baca/tulis/cari pemilik untuk direktori; kepemilikan, ACL, dan atribut tambahan tidak ditransportasikan.

Jika penyalinan atau pembatalan telah selesai tetapi penghapusan snapshot sumber atau pembersihan tanda terima tujuan tidak dapat dikonfirmasi, hasilnya tetap selesai/dibatalkan dengan status **cleanup pending**. **Retry cleanup** (CLI `files resume`) hanya mencoba ulang pembersihan tersebut. Operasi ini tidak mengulang transfer atau menimpa tujuan. Tugas semacam itu dipertahankan hingga pembersihan dikonfirmasi.

## CLI {#cli}

`omnitron files` menggunakan layanan yang sama. Semua perintah mendukung mode `--json` global. CLI lokal memiliki identitas soket lokal tepercaya; CLI tidak mewarisi akun browser, sehingga kepemilikan transfer/tempat sampahnya terpisah.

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

`files list --after <name> --revision <version>` meminta halaman direktori berikutnya. `files save <path> --from <local-file> --version <version>` melakukan penyimpanan terperiksa; `--version new` membuat berkas baru tanpa mengganti yang ada. Perintah `omnitron --json files save` yang berhasil mengembalikan metadata berkas beserta revisi barunya. Gunakan revisi tersebut untuk pengeditan terperiksa berikutnya. `files rename <path> --to <root-relative-path> --version <version>` dan `files trash <path> --version <version>` memerlukan versi teramati secara eksplisit; tujuan penggantian nama harus mempertahankan direktori induk yang sama. Gunakan `files trash-list --root <id>` dan `files restore <trash-id> --node <id>` untuk pemulihan. `files mkdir <path> --root <id>` membuat direktori.

`files upload <path> --from <local-file> --root <id>` mengalirkan chunk yang terverifikasi. `files download <path> --to <new-local-file> --root <id>` melakukan staging secara lokal dan menolak penimpaan. Setelah unggahan yang ambigu, `files upload-status <id>`, `files upload-finish <id>`, dan `files upload-abort <id>` memeriksa/merekonsiliasi tanda terimanya pada `--node` yang dipilih. Finish tidak dapat memublikasikan data yang belum lengkap; abort tidak dapat membuang tanda terima commit yang belum terselesaikan.

## Klien API bertipe {#typed-api-clients}

Layanan terautentikasi yang sama tersedia melalui `IOmnitronFilesService` dari
`@omnitron-dev/omnitron/dto/services`. Dapatkan proksi `OmnitronFiles`-nya melalui koneksi
Netron terautentikasi Anda yang sudah ada; pemanggilan oleh pengguna memerlukan sesi admin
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

Tugas yang dikembalikan merupakan hasil admisi, bukan tanda terima penyelesaian. Baca `transfers`
dan gunakan `controlTransfer` untuk menjeda, melanjutkan, atau membatalkan. Tunggu hingga berstatus **completed** dan
periksa `cleanupPending` secara terpisah; `bytes === totalBytes` tidak mengonfirmasi
pemulihan atau publikasi. Kapabilitas dapat berubah setelah observasi, sehingga admisi
dan eksekusi memvalidasi ulang format yang dipilih.

| Kontrak | Arti |
| --- | --- |
| `FileLocation` | Node terdaftar, root yang diekspor, dan jalur relatif terhadap root |
| `FileRoot`, `FileEntry` | Kebijakan root dan metadata/versi yang diamati; metadata tidak memberikan otoritas |
| `FileDocument` | Konten UTF-8 berbatas, BOM, dan versi yang digunakan untuk penyimpanan terperiksa |
| `FileArchiveCapabilities` | Format node yang diamati, mode keluaran yang didukung, dan batasan |
| `FileTransfer` | Fase persisten, progres, bukti publikasi, kesalahan, dan status pembersihan |

`FILE_ARCHIVE_FORMATS` mencantumkan format protokol; konstanta ini tidak mengklaim bahwa format tersebut terpasang
di node. `fileNameError` dan `fileStructureError` mendukung validasi UI bersifat saran;
node secara independen menerapkan pemeriksaan nama, struktural, dan otorisasi.

## Referensi desain dan titik ekstensi {#design-references-and-extension-points}

Model interaksi ini membandingkan pengelola berkas representatif di lingkungan desktop, terminal, dan browser; ini bukan klaim untuk menginventarisasi setiap pengelola berkas.

| Referensi | Prinsip yang diterapkan |
| --- | --- |
| [WinSCP Commander](https://winscp.net/eng/docs/ui_commander) dan [antrean transfer](https://winscp.net/eng/docs/ui_queue) | Panel independen, sumber/tujuan eksplisit, progres latar belakang |
| [Total Commander](https://www.ghisler.com/featurel.htm) | Operasi dua panel dan kerja antar-server |
| [Midnight Commander](https://source.midnight-commander.org/man/mc.html) | Navigasi keyboard yang produktif dan penyuntingan terintegrasi |
| [Yazi](https://yazi-rs.github.io/docs/quick-start/) | Tab, navigasi cepat, dan detail progresif |
| [Directory Opus](https://docs.dopus.com/doku.php?id=basic_concepts:the_lister) | Kejelasan sumber/tujuan dan tampilan independen |
| [File Browser](https://github.com/filebrowser/filebrowser) dan [Filestash](https://www.filestash.app/sftp-client.html) | Ruang kerja browser yang menggabungkan navigasi, transfer, dan penyuntingan |
| [VS Code Remote SSH](https://code.visualstudio.com/docs/remote/ssh) | Identitas jarak jauh yang terlihat saat menyunting |

Prism menyediakan tab dengan kontrol tutup individual, viewport tabel, dialog konfirmasi, tema, dan tata letak aplikasi. MUI menyediakan tabel, menu, breadcrumb, dialog responsif, dan kontrol yang aksesibel. CodeMirror menyediakan mesin penyunting kode yang dimuat secara malas (lazy-loaded) alih-alih editor teks kaya (rich-text) kedua. Tidak ada paket Titan/Prism bersama yang dibangun ulang untuk menambahkan ruang kerja ini.

Pengembangan mendatang sengaja dipisahkan dari kontrak v1: transfer biner terautentikasi langsung, rekonsiliasi unggahan browser yang persisten, perbandingan/sinkronisasi direktori, pencarian terindeks rekursif, retensi/kuota tempat sampah yang dapat dikonfigurasi, codec pratinjau yang lebih kaya, dan pemberian izin agen yang didelegasikan per root secara opsional. Akses agen harus berupa pembatasan eksplisit atas otoritas manusia, bukan token admin yang diserahkan ke SDK penyedia. Lihat [arsitektur agen](./agents.md) dan [akses](./access.md).

Snapshot arsip dan tugas pemulihan yang aktif memblokir serah terima backend hingga selesai. Penutupan daemon membatalkan dan menguras subprosesnya sebelum menutup penyimpanan staging privat.

---
id: "id/omnitron/files"
slug: "/id/docs/omnitron/files"
title: "Ruang kerja file"
description: "Navigasi, edit, dan transfer file antar node Omnitron melalui kontrak Console dan CLI teraudit yang sama."
locale: "id"
canonicalId: "omnitron/files"
canonicalSha256: "6c07a0cf0c1b5f45"
---

# Ruang kerja file {#file-workspace}

Buka **Files** di Console. Panel **A** dan **B** keduanya terbuka pada daemon lokal. Setiap panel dapat menampung tab untuk lokasi lokal dan jarak jauh. Membuka Files tidak menghubungi filesystem jarak jauh. Sebuah node harus menjalankan daemon Omnitron yang kompatibel. Setelah peningkatan node atau perubahan kebijakan, gunakan tombol **Refresh** pada panel untuk memuat ulang root yang tersedia dan daftar direktori. Kegagalan koneksi dan izin tetap terlihat hingga percobaan ulang berhasil; node yang tidak tersedia tidak diperlakukan sebagai filesystem kosong. Operasi file menggunakan mesh Netron yang terautentikasi; tidak diperlukan server SFTP maupun kredensial SSH yang disimpan di browser.

**Lokal berarti host daemon.** Upload dan Download merujuk pada komputer yang menjalankan browser Anda. Memilih proyek tidak membatasi otoritas filesystem: ini adalah ruang kerja administrator.

## Mulai dengan lokasi {#start-with-a-location}

1. Untuk bekerja secara lokal, langsung navigasikan di salah satu panel. Untuk membuka lokasi lain, tekan **+** di panel tersebut dan pilih sebuah node. Untuk membandingkan dua direktori pada node yang sama, pilih node tersebut lagi. Escape membatalkan tanpa membuka tab atau membaca filesystem jarak jauh.
2. Node yang mengekspor satu area file akan langsung membukanya. **Filesystem** default adalah `/` pada host daemon, sesuai dengan izin sistem operasinya. Jika sebuah node mengekspor beberapa area, pilih salah satu; area hanya-baca akan ditandai. Tab menyimpan riwayat node, area, dan direktorinya. Untuk mengubah node atau area, buka tab lain. Jika akses ke suatu area dicabut, tab akan melaporkan hal tersebut dan tidak beralih ke area lain.
3. Buka direktori dengan namanya, Enter, atau Right. Setiap daftar non-root menyertakan **..**; menekan Enter pada entri tersebut atau Left akan kembali ke direktori induk. Baris induk tetap tersedia di direktori kosong/terfilter dan tidak pernah menjadi target pemilihan atau mutasi. Gunakan breadcrumb jalur, Back/Forward, Parent, atau editor jalur untuk navigasi. Setiap panel mendukung delapan tab yang dapat dinavigasi secara independen.
4. Pilih entri dengan kotak centang atau Space; Shift+klik memilih suatu rentang. Toolbar navigasi ringkas menjaga arah penyalinan tetap terlihat sebagai **A → B** atau **B → A**, dengan tindakan ikon bernama untuk New folder, Upload, dan fokus panel. Copy meninjau sumber dan tujuan yang tepat sebelum memulai job daemon.
5. Buka **Transfers** untuk melihat fase, progres file/byte, jalur saat ini, kegagalan, serta Pause/Resume/Cancel. Untuk direktori yang dipilih, dialog salin juga menawarkan Archive serta Pack & restore. Antrean membedakan snapshot sumber, pengkodean, transfer byte terkode, pemulihan, dan publikasi; byte yang sudah ditransfer saja tidak berarti tujuan telah siap.

Pada jendela sempit, sakelar A/B menampilkan satu panel pada satu waktu tanpa membuang panel lainnya. Pada jendela yang lebih lebar, seret pemisah, atau fokuskan lalu tekan Left/Right, untuk menyesuaikan lebar. Daftar digulir di dalam panel. Halaman direktori berisi hingga 200 entri; **Load next 200 entries** memperpanjang daftar saat ini. Pemfilteran dan pengurutan berlaku pada entri yang telah dimuat; direktori diurutkan terlebih dahulu. Entri tersembunyi tersedia dari menu panel.

| Pintasan, saat fokus berada di dalam panel | Tindakan |
| --- | --- |
| Tab / Shift+Tab | Beralih antar panel file, setelah masuk dari keyboard maupun pointer |
| Escape | Beralih antara daftar dan alat panel; Tab di dalam alat mengikuti kontrol normal |
| F6 / Shift+F6 | Meninggalkan panel menuju wilayah Console berikutnya/sebelumnya |
| Enter / Space | Membuka / memilih entri yang difokuskan |
| Left / Right | Direktori induk / membuka direktori yang difokuskan |
| Up / Down | Memindahkan fokus baris |
| Alt+Left / Alt+Right / Alt+Up | Kembali / maju / induk |
| Ctrl/Command+L | Mengedit jalur relatif terhadap root |
| F2 / F4 / F5 | Mengubah nama / mengedit / meninjau salinan ke panel lain |
| Delete | Meninjau pemindahan entri terpilih ke tempat sampah |

Masukan keyboard dari bilah sisi mendarat pada target fokus daftar yang sama dengan masukan pointer. Mengklik bidang atau pemilih tetap mempertahankan perilaku input bawaan; dialog dan editor memegang kendali tombolnya sendiri. Kursor aktif hanya ditampilkan di panel pemiliknya, terlepas dari file yang dipilih. Menahan tombol navigasi mengulang pergerakan baris.

Menu panel juga menyediakan New file, New folder, Upload, Download, dan Restore from trash. Symlink ditampilkan tetapi tidak diikuti; navigasikan ke jalur target sebenarnya. File khusus, soket, dan perangkat tidak dibuka sebagai konten biasa.

## Edit tanpa kehilangan perubahan penulis lain {#edit-without-losing-another-writers-change}

Editor dimuat sesuai permintaan dan mendukung file UTF-8 hingga 1 MiB, delapan buffer, cari/ganti, urungkan (undo), nomor baris, serta penyorotan sintaks JSON/JavaScript/TypeScript. Ctrl/Command+S menyimpan buffer yang dapat ditulis dan telah diubah. Perubahan tema, pembungkusan baris, label bahasa, dan status hanya-baca tetap mempertahankan instans CodeMirror, kursor, dan riwayat urungkan. Editor memfokuskan dokumen aktif, menampilkan baris/kolom serta panjang seleksi, dan menyediakan kontrol Wrap untuk baris panjang. F6 berpindah siklus antara tab, alat, dan dokumen di dalam dialog; Escape dapat meminimalkan editor tanpa membuang buffer. Buffer tetap berada di memori saat editor diminimalkan atau saat Anda bernavigasi ke bagian Console lain; penutupan atau pemuatan ulang halaman akan memberi peringatan tentang buffer yang belum disimpan. Buffer dibersihkan saat keluar (sign-out) dan tidak disimpan di penyimpanan browser.

Penyimpanan memerlukan versi yang dikembalikan saat pembacaan. Versi yang usang akan ditolak, membiarkan buffer tetap utuh. **Save copy** membuat nama file berbeda tanpa menimpa file asli. **Reload** memerlukan konfirmasi sebelum mengganti buffer saat ini. Menutup buffer yang memiliki perubahan belum tersimpan memerlukan konfirmasi. Mengubah nama file atau induknya di dalam ruang kerja akan memperbarui lokasi buffer yang terbuka tanpa menghilangkan teks yang belum disimpan; versi yang sudah usang tetap usang. UTF-8 BOM dan akhiran baris LF/CRLF/CR yang seragam dipertahankan. Akhiran baris campuran dipratinjau dalam mode hanya-baca. Data biner dan file yang lebih besar menggunakan transfer/unduhan.

File reguler yang di-stage disinkronkan sebelum publikasi atomik. File teks yang sudah ada mempertahankan pemilik/grup dan bit izin dasar. ACL, atribut tambahan, tata letak sparse, dan relasi hard-link tidak dipertahankan oleh penggantian atau penyalinan teks. Pemeriksaan versi menserialisasi penulisan Omnitron; mekanisme ini bukan compare-and-swap tingkat sistem operasi terhadap proses yang tidak terkait. Hindari mengedit file secara bersamaan melalui program berhak istimewa lainnya.

## Konfigurasi akses per node {#configure-access-per-node}

Ekspor default `/` tidak menaikkan hak akses daemon menjadi root. Direktori dan file yang tidak dapat dibaca akan mengembalikan kesalahan izin. Konfigurasikan setiap node secara independen di `~/.omnitron/config.json`, mulai ulang melalui rollout terkendali normal Anda, lalu periksa **Files → Node → Root**. Gabungkan field `files` ke dalam objek JSON yang sudah ada; pertahankan pengaturan peran, autentikasi, dan transportnya. Ini adalah konfigurasi daemon, bukan blok `daemon` di dalam `omnitron.config.ts` proyek.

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
| `files` dihilangkan, atau `files: { enabled: true }` | Akses administrator ke root filesystem `/` |
| `files.roots: [...]` | Mengganti default dengan ekspor eksplisit, hingga 32 root |
| `readOnly: true` pada suatu root | Menolak pengeditan, unggahan, tujuan penyalinan, pengubahan nama, tempat sampah, dan pemulihan |
| `files.roots: []` atau `files.enabled: false` | Tidak mengekspor direktori apa pun |

ID root adalah pengenal API yang stabil; label bersifat presentasional. Jalur harus absolut. Jalur permintaan yang relatif terhadap root menolak traversal, nama staging yang dicadangkan, karakter kontrol, dan komponen symlink. Root disematkan ke jalur kanonik dan identitas filesystem-nya selama masa hidup daemon. Mengubah direktori yang disematkan memerlukan peninjauan konfigurasi dan mulai ulang. Pemeriksaan ini membatasi klien API; pemeriksaan ini bukan merupakan sandbox sistem operasi terhadap proses lokal berhak istimewa yang melakukan race condition penggantian direktori. Gunakan identitas sistem operasi/isolasi mount untuk beban kerja lokal yang tidak tepercaya.

Keamanan struktural ditegakkan pada setiap node, secara independen dari Console. Root yang diekspor dan direktori host kritis tetap (termasuk `/etc`, `/usr`, `/var`, `/System` dan `/Users` di macOS, serta alias/subdirektori strukturalnya) tidak dapat diubah namanya atau dipindahkan ke tempat sampah. Tambahkan `protectedPaths` ke suatu root untuk entri khusus aplikasi, menggunakan jalur relatif terhadap root. Entri yang dilindungi dan leluhurnya tidak dapat direlokasi; anak direktori biasa tetap dapat dijelajahi, diedit, dan diubah namanya sesuai dengan izin root yang ada. Ini adalah perlindungan struktural, bukan penguncian tulis filesystem menyeluruh atau sandbox sistem operasi. Jalur kustom ditambahkan ke pengamanan tetap tersebut.

Pengubahan nama mengubah satu nama di dalam direktori induk yang sama. Baik UI maupun node menolak nama kosong/dicadangkan, garis miring, karakter kontrol, dan nama yang melebihi 255 byte UTF-8. Formulir memvalidasi sebelum pengiriman; permintaan API/CLI langsung menerima pemeriksaan node yang sama. `protectedPaths` yang dikembalikan bersama root adalah proyeksi UI yang bersifat advisori, bukan otorisasi. Node yang lebih lama memerlukan pembaruan backend untuk menegakkan kebijakan baru.

Penulisan sementara dan tempat sampah yang dapat dipulihkan berada di direktori privat `.omnitron-files` di dalam direktori induk item, pada filesystem tujuan. Direktori tersebut harus dimiliki oleh pengguna daemon dan memiliki mode 0700. Direktori ini disembunyikan dari daftar dan tidak dapat diakses melalui API. Hal ini memungkinkan ekspor `/` tanpa memerlukan izin tulis di `/`, dan menghindari masalah pengubahan nama atomik lintas-filesystem.

## Protokol transfer dan pemulihan {#transfer-protocol-and-recovery}

`OmnitronFiles` adalah layanan yang berhadapan langsung dengan pengguna yang digunakan bersama oleh Console dan CLI. Setiap metode publik memerlukan `admin`; panggilan yang sensitif memvalidasi ulang sesi pengguna saat ini secara independen dari otorisasi transport yang di-cache. Pembacaan konten dan niat penulisan diaudit. Persistensi niat yang diwajibkan bersifat fail closed. Konten berkas dan payload chunk tidak ditulis ke detail audit.

`OmnitronFileNode` adalah endpoint mesh yang terautentikasi. Endpoint ini memerlukan identitas `service_role` yang ditandatangani dengan subjek `mesh:` dan hanya menerima union permintaan berkas v1 yang bertipe, tidak pernah nama RPC sembarangan atau perintah shell. Peer control-plane memberi namespace pada identitas aktor; tanda terima unggahan dan tempat sampah dimiliki oleh aktor tersebut. Master me-resolve ID node terdaftar melalui `SlaveConnector` yang ada. Kredensial browser pengguna tidak dapat memanggil endpoint internal ini. Transport TCP fleet membawa identitas peer yang terverifikasi ke dalam konteks pemanggilan yang sama dengan yang digunakan oleh guard layanan dan audit; identitas yang hilang akan gagal secara tertutup (fail closed).

Penerimaan unggahan memiliki kunci idempotensi yang dibuat oleh pemanggil, yang dipersistensikan sebelum permintaan begin jarak jauh sehingga respons yang hilang tidak mengalokasikan sesi lain. Penyalinan terlebih dahulu membuat manifes yang dibatasi, lalu mentransfer satu blok terverifikasi pada satu waktu. Node penerima menyinkronkan byte sebelum memajukan acknowledgment tahan lama-nya. Frame duplikat hanya diterima jika kontennya yang sudah di-acknowledge cocok. SHA-256 melindungi setiap blok; commit mencatat hash tujuan yang lengkap. Publikasi berkas reguler menggunakan tautan tanpa penimpaan dari staging privat, sehingga berkas parsial tidak terlihat di bawah nama akhirnya. Respons commit yang hilang direkonsiliasi terhadap inode tujuan dan tanda terima yang tercatat, bukan diulang secara membabi buta sebagai salinan baru.

Transfer berkas biasa menggunakan frame base64 serial 256 KiB melalui RPC Netron yang ada (`capacity = 1`), menyediakan memori yang dibatasi dan backpressure eksplisit dengan overhead pengkodean sekitar sepertiga. Transfer arsip lokal yang tidak dapat diubah (immutable) yang telah diterima melakukan negosiasi hingga frame base64 2 MiB (dipipakan hingga `min(6, floor(4 MiB / limit))` RPC in-flight dengan penghentian tahan lama yang terurut) dan hingga 8 MiB penggunaan ulang anggota TAR di sisi penerima berbasis digest saja (`reuseArchiveChunk`). Byte lintas node saat ini melewati daemon koordinator, bukan browser. Aliran biner peer langsung tetap menjadi optimasi protokol di masa depan, bukan jaminan saat ini.

Koordinator mempersistensikan manifes dan progres di penyimpanan status daemon yang ada. Tugas yang dimulai ulang menjadi **terinterupsi** (**interrupted**) dan memerlukan Resume secara eksplisit. Tugas baru mempersistensikan permintaan aslinya, sehingga Resume eksplisit dapat mencoba kembali perencanaan yang terinterupsi. Tugas lama tanpa permintaan tersebut memerlukan penyalinan baru. Rencana arsip yang sudah disimpan selalu menggunakan ulang snapshot immutable-nya yang telah diterima, alih-alih menangkap ulang berkas sumber yang berubah secara diam-diam. Jeda (Pause) berlaku pada checkpoint berikutnya; blok yang sedang berjalan dapat diselesaikan. Otoritas saat ini diperiksa ulang selama perencanaan dan di antara blok transfer. Pembatalan (Cancel) menghapus staging yang belum selesai jika hasilnya diketahui; pembatalan tidak pernah me-rollback berkas yang sudah dipublikasikan. Commit yang ambigu harus direkonsiliasi sebelum pembatalan.

Dalam mode **Files** biasa, berkas tujuan yang ada tidak pernah ditimpa dan direktori yang ada dapat menerima entri salinan tambahan. Penyalinan adalah operasi per berkas, bukan snapshot pohon transaksional: perubahan sumber menggagalkan pemeriksaan versi berkasnya, dan berkas yang selesai lebih awal tetap ada. Direktori sumber yang berubah setelah pembuatan manifes tidak mengubah manifes tersebut menjadi cermin langsung (live mirror).

| Batas | Nilai saat ini |
| --- | --- |
| Editor teks | 1 MiB UTF-8, 8 buffer browser |
| Direktori | 10.000 entri; 200 per halaman |
| Manifes penyalinan | 200 sumber terpilih, 10.000 entri, 32 komponen jalur |
| Payload berkas / penyalinan | 100 GiB |
| Tugas koordinator bersamaan | 4 |
| Persiapan / pemulihan arsip per node | 2 / 2 |
| Permintaan node bersamaan / penulisan belum selesai | 32 / 32 |
| Tugas yang disimpan | 100; tugas yang selesai/dibatalkan dengan pembersihan terkonfirmasi memberi ruang |
| Tanda terima unggahan/tempat sampah node | Masing-masing 1.000; penulisan yang belum selesai dan tempat sampah yang belum dipulihkan tidak pernah kedaluwarsa secara otomatis |
| Unduhan browser portabel | 32 MiB; gunakan CLI untuk berkas yang lebih besar |

Koordinator melakukan acknowledge tanda terima akhir hanya setelah mempersistensikan kursor berikutnya; hal ini membebaskan kapasitas tanda terima tanpa menghapus berkas yang dipublikasikan. Unggahan browser dan CLI melakukan acknowledge setelah menerima commit yang berhasil. Tanda terima yang selesai/dibatalkan tetapi belum di-acknowledge dapat direklamasi setelah 30 hari ketika jurnal penuh. Tanda terima tempat sampah yang telah dipulihkan dapat direklamasi saat penuh. Mencapai batas tanpa rekaman yang dapat direklamasi akan gagal secara eksplisit; berkas tidak dibersihkan secara diam-diam. Pemulihan merekonsiliasi pemindahan yang berhasil sebelum acknowledgment jurnalnya gagal, menggunakan identitas sistem berkas asli; tujuan yang tidak terkait tetap menjadi konflik. Tempat sampah memakan disk hingga dipulihkan atau ditangani oleh administrator di luar ruang kerja. Pembersihan permanen dan kuota disk yang dapat dikonfigurasi belum diimplementasikan. Jangan gunakan ruang kerja sebagai sistem pencadangan.

Progres unggahan/unduhan browser milik halaman tersebut; meninggalkan atau menutupnya dapat menginterupsi operasi ini, dan meng-unmount ruang kerja (termasuk setelah pencabutan akses) menutup penerimaan transfer secara sinkron sehingga promise yang tertunda tidak mengeluarkan panggilan lanjutan. Pembuangan ke tempat sampah multi-item melaporkan progres parsial yang tepat (`Moved to trash: X of Y confirmed... Z not attempted`) jika sebuah entri gagal di tengah batch. Unduhan browser membaca dan memverifikasi chunk awal bahkan untuk berkas kosong (0-byte) dengan batas EOF dan ukuran yang ketat. Transfer node-ke-node dimiliki oleh daemon. Setelah unggahan browser kehilangan respons publikasinya, periksa tanda terima yang ditampilkan sebelum mencoba kembali. Jangan berasumsi kesalahan jaringan berarti tidak ada berkas yang dipublikasikan.

## Menyalin direktori melalui arsip {#copy-a-directory-through-an-archive}

Pilih tepat satu direktori, pilih tujuan di panel lain, lalu buka Copy.
Mode keluarannya bersifat eksplisit:

| Mode | Hasil |
| --- | --- |
| **Files** | Penyalinan rekursif biasa; setiap berkas dipublikasikan secara terpisah |
| **Archive** | Berkas arsip baru di tujuan, tanpa ekstraksi |
| **Pack & restore** | Arsip sumber ditransfer dan diverifikasi, lalu dipulihkan ke dalam folder tujuan baru |

Pemilih format muncul setelah pemeriksaan kapabilitas pada node yang dipilih. Adapter yang didukung mencakup TAR, TAR gzip/bzip2/xz/Zstandard, ZIP, dan 7-Zip saat codec yang diperlukan lolos pemeriksaan. Ketersediaan arsip diperiksa pada sumber; pemulihan memerlukan dekoder pada tujuan juga. Pemeriksaan tujuan saat ini memerlukan pasangan enkoder/dekoder lokal yang berfungsi; instalasi khusus dekoder tidak diiklankan. 7-Zip saat ini hanya menghasilkan berkas arsip. Format tidak pernah disimpulkan dari ekstensi berkas atau ditampilkan sebagai tersedia hanya karena file executable-nya ada. Nama berkas arsip yang dipilih harus diakhiri dengan ekstensi formatnya; folder yang dipulihkan menggunakan nama tervalidasi biasa. Kapabilitas menampilkan waktu pengamatannya dan dapat dicoba kembali setelah node tidak tersedia; penyalinan biasa tetap tersedia.

Sumber membuat snapshot privat dengan manifes yang dibatasi, memverifikasi setiap berkas, dan memeriksa ulang pohon direktori sebelum pengkodean. Hanya berkas reguler dan direktori yang diterima: tidak ada symlink, perangkat, root yang diekspor, atau pohon struktural yang dilindungi. Batasannya adalah 10.000 entri, 32 komponen jalur, serta masing-masing 100 GiB untuk byte sumber dan byte terkode. Penyimpanan snapshot sumber dan data terkode memakan disk hingga selesai atau dibatalkan. Jeda menghentikan kerja koordinator pada checkpoint; pekerjaan snapshot/pemulihan yang sudah diterima pada node dapat diselesaikan. Tugas arsip native yang aktif juga memblokir serah terima (handoff) backend; shutdown membatalkan dan mengurasnya sebelum melepaskan jurnalnya. Pembatalan meminta pembersihan dan mempertahankan publikasi yang belum terselesaikan untuk pemulihan eksplisit.

Berkas arsip menggunakan tanda terima publikasi berkas atomik reguler. Direktori yang dipulihkan menggunakan reservasi tujuan eksklusif dan identitas sistem berkas yang tercatat: entri yang ada tidak pernah diganti, dan folder dapat terlihat saat kontennya yang terverifikasi sedang dipublikasikan. Ini **bukan** penggantian nama pohon secara atomik. Antrean menandai publikasi yang tidak lengkap; Resume merekonsiliasi tanda terima yang sama alih-alih memulai salinan lain. Konsumen harus menunggu hingga **completed** sebelum menggunakan folder tersebut. Utilitas arsip hanya mengeluarkan byte; utilitas tersebut tidak memilih jalur sistem berkas atau mengekstrak entri arsip ke direktori publik. Manifes yang diterima menentukan jalur, panjang, dan hash. Berkas yang dipulihkan mempertahankan bit izin dasar dari manifes. Pengkodean arsip portabel mempertahankan bit executable/group/world sambil memastikan izin baca pemilik untuk berkas dan izin baca/tulis/cari pemilik untuk direktori; kepemilikan, ACL, dan atribut tambahan tidak ditransportasikan.

Jika penyalinan atau pembatalan telah selesai tetapi penghapusan snapshot sumber atau pembersihan tanda terima tujuan tidak dapat dikonfirmasi, hasilnya tetap selesai/dibatalkan dengan **cleanup pending**. **Retry cleanup** (CLI `files resume`) hanya mencoba kembali pembersihan tersebut. Operasi ini tidak mengulang transfer atau menimpa tujuan. Tugas semacam itu dipertahankan hingga pembersihan dikonfirmasi.

## CLI {#cli}

`omnitron files` menggunakan layanan yang sama. Semua perintah mendukung mode global `--json`. CLI lokal memiliki identitas soket lokal tepercaya; CLI ini tidak mewarisi akun browser, sehingga kepemilikan transfer/tempat sampahnya terpisah.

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

`files list --after <name> --revision <version>` meminta halaman direktori berikutnya. `files save <path> --from <local-file> --version <version>` melakukan penyimpanan terperiksa; `--version new` membuat berkas tanpa penggantian. `omnitron --json files save` yang berhasil mengembalikan metadata berkas beserta revisi barunya. Gunakan revisi tersebut untuk penyuntingan terperiksa berikutnya. `files rename <path> --to <root-relative-path> --version <version>` dan `files trash <path> --version <version>` memerlukan versi teramati yang eksplisit; tujuan penggantian nama harus mempertahankan direktori induk yang sama. Gunakan `files trash-list --root <id>` dan `files restore <trash-id> --node <id>` untuk pemulihan. `files mkdir <path> --root <id>` membuat direktori.

`files upload <path> --from <local-file> --root <id>` mengalirkan chunk yang terverifikasi. `files download <path> --to <new-local-file> --root <id>` melakukan staging secara lokal dan menolak penimpaan. Setelah unggahan yang ambigu, `files upload-status <id>`, `files upload-finish <id>`, dan `files upload-abort <id>` memeriksa/merekonsiliasi tanda terimanya pada `--node` yang dipilih. Finish tidak dapat memublikasikan data yang tidak lengkap; abort tidak dapat membuang tanda terima committing yang belum terselesaikan.

## Klien API bertipe {#typed-api-clients}

Layanan terautentikasi yang sama tersedia melalui `IOmnitronFilesService` dari
`@omnitron-dev/omnitron/dto/services`. Dapatkan proxy `OmnitronFiles`-nya melalui
koneksi Netron terautentikasi yang ada; panggilan pengguna memerlukan sesi admin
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

Tugas yang dikembalikan adalah hasil penerimaan, bukan tanda terima penyelesaian. Baca `transfers`
dan gunakan `controlTransfer` untuk menjeda, melanjutkan, atau membatalkan. Tunggu hingga **completed** dan
periksa `cleanupPending` secara terpisah; `bytes === totalBytes` tidak mengonfirmasi
pemulihan atau publikasi. Kapabilitas dapat berubah setelah pengamatan, sehingga penerimaan
dan eksekusi memvalidasi ulang format yang dipilih.

| Kontrak | Arti |
| --- | --- |
| `FileLocation` | Node terdaftar, root yang diekspor, dan jalur relatif terhadap root |
| `FileRoot`, `FileEntry` | Kebijakan root dan metadata/versi yang teramati; metadata tidak memberikan otoritas |
| `FileDocument` | Konten UTF-8 terbatas, BOM, dan versi yang digunakan untuk penyimpanan terperiksa |
| `FileArchiveCapabilities` | Format node yang teramati, mode keluaran yang didukung, dan keterbatasan |
| `FileTransfer` | Fase tahan lama, progres, bukti publikasi, kesalahan, dan status pembersihan |

`FILE_ARCHIVE_FORMATS` mencantumkan format protokol; daftar ini tidak mengklaim format tersebut terpasang
pada node. `fileNameError` dan `fileStructureError` mendukung validasi UI yang bersifat saran;
node secara independen menegakkan pemeriksaan nama, struktur, dan otorisasi.

## Referensi desain dan titik ekstensi {#design-references-and-extension-points}

Model interaksi ini membandingkan berbagai pengelola file representatif di lingkungan desktop, terminal, dan peramban; ini bukan klaim untuk menginventarisasi seluruh pengelola file yang ada.

| Referensi | Prinsip yang diterapkan |
| --- | --- |
| [WinSCP Commander](https://winscp.net/eng/docs/ui_commander) dan [antrean transfer](https://winscp.net/eng/docs/ui_queue) | Panel independen, sumber/tujuan yang eksplisit, progres di latar belakang |
| [Total Commander](https://www.ghisler.com/featurel.htm) | Operasi dua panel dan pekerjaan antar-server |
| [Midnight Commander](https://source.midnight-commander.org/man/mc.html) | Navigasi keyboard yang produktif dan penyuntingan terintegrasi |
| [Yazi](https://yazi-rs.github.io/docs/quick-start/) | Tab, navigasi cepat, dan detail progresif |
| [Directory Opus](https://docs.dopus.com/doku.php?id=basic_concepts:the_lister) | Kejelasan sumber/tujuan dan tampilan independen |
| [File Browser](https://github.com/filebrowser/filebrowser) dan [Filestash](https://www.filestash.app/sftp-client.html) | Ruang kerja peramban yang menggabungkan navigasi, transfer, dan penyuntingan |
| [VS Code Remote SSH](https://code.visualstudio.com/docs/remote/ssh) | Identitas jarak jauh yang terlihat saat menyunting |

Prism menyediakan tab dengan kontrol penutup individual, viewport tabel, dialog konfirmasi, tema, dan tata letak aplikasi. MUI menyediakan tabel, menu, breadcrumb, dialog responsif, dan kontrol yang aksesibel. CodeMirror menyediakan mesin penyuntingan kode yang dimuat secara *lazy* alih-alih editor *rich-text* kedua. Tidak ada paket Titan/Prism bersama yang perlu dibangun ulang untuk menambahkan ruang kerja ini.

Pekerjaan mendatang sengaja dipisahkan dari kontrak v1: transfer biner terautentikasi langsung, rekonsiliasi unggahan peramban yang persisten, perbandingan/sinkronisasi direktori, pencarian terindeks rekursif, retensi/kuota tempat sampah (*trash*) yang dapat dikonfigurasi, codec pratinjau yang lebih kaya, dan pemberian izin agen terdelegasi per-root yang bersifat opsional. Akses agen harus berupa atenuasi eksplisit dari otoritas manusia, bukan token admin yang diserahkan ke SDK penyedia. Lihat [arsitektur agen](./agents.md) dan [akses](./access.md).

Snapshot arsip yang aktif dan tugas pemulihan akan memblokir *handoff* backend hingga selesai. Penonaktifan daemon membatalkan dan menguras (*drain*) subprosesnya sebelum menutup penyimpanan *staging* privat.

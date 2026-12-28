---
sidebar_position: 11
id: "id/omnitron/console"
slug: "/id/docs/omnitron/console"
title: "Konsol web"
description: "Temukan aplikasi yang tepat, baca status kesiapan dan metrik secara bersamaan, serta bandingkan tampilan Console dengan pemeriksaan CLI baca-saja."
locale: "id"
canonicalId: "omnitron/console"
canonicalSha256: "1f83bd3986707b61"
---

# Konsol web {#web-console}

Console membantu Anda menjawab dua pertanyaan yang berbeda. **Apakah proses sedang online?**
Periksa instans dan generasinya. **Apakah proses dapat melayani lalu lintas?** Tinjau
pemeriksaan kesiapan aplikasi beserta observasi terbarunya.

Pada instalasi yang Anda operasikan, jalankan `omnitron webapp status` terlebih dahulu. Ketika
Console sedang berjalan, buka URL pada laporan tersebut lalu masuk. Pintasan
`omnitron webapp open` juga dapat memulai Console sementara jika sedang berhenti.
Gunakan perintah status untuk pemeriksaan baca-saja.

Panduan ini mengacu pada [Console 0.4.42](https://github.com/omnitron-dev/omni/tree/v0.4.42/apps/omnitron/webapp).
Console menggunakan layanan RPC Netron yang sama dengan CLI. Ruang kerja yang dipilih
dan izin Anda menentukan data serta aksi apa saja yang tersedia.

## Membaca peringatan {#read-a-warning}

Tangkapan layar menggunakan data contoh dari build pratinjau Console.
Bandingkan stack, kesiapan, dan metrik. Pilih gambar untuk membukanya dalam ukuran penuh.

<ConsoleGuide hydrate="visible" locale="id" />

1. Di **Sample → staging → Overview**, bandingkan **Process** dan **Health**
   untuk `search`. Ketujuh aplikasi berada dalam status online. Satu aplikasi melaporkan peringatan.
2. Buka **search → Overview**. Empat dari lima pemeriksaan lolos. Antrean indeks
   melaporkan 42 dokumen menunggu, dengan dokumen terlama mengantre 35 detik yang lalu.
3. Buka **Metrics**. Tiga permintaan telah mengembalikan 5xx sejak proses
   dimulai. Ubin latensi mencakup 60 detik dan grafik menampilkan lima
   menit. Anda tidak dapat menentukan waktu terjadinya galat hanya dari total tersebut.
4. Gunakan **View logs** pada ikhtisar aplikasi untuk memeriksa interval
   di sekitar peringatan. Periksa apakah antrean sedang
   mengosongkan diri sebelum Anda mempertimbangkan mulai ulang. Jumlah tersebut saja tidak dapat memberi tahu Anda
   apakah pengindeksan telah terhenti.

Untuk tampilan kedua dari stack yang sama, gunakan
[pembuat perintah baca-saja](./cli.md#inspect-one-stack) dengan proyek
`sample` dan stack `staging`. Jika salah satu nama berbeda dari target Anda
saat ini, beralihlah ruang kerja terlebih dahulu.

### Peluncuran mana yang sedang saya baca? {#which-launch}

Pada kartu aplikasi lokal, baca **Runtime → Generation** bersama
handle pengontrol dan ID proses. Sebuah aplikasi dapat mempertahankan namanya setelah
mulai ulang. Periksa ketiga panel berikut sebelum menarik kesimpulan.

| Panel | Cakupan pembacaan | Langkah selanjutnya |
| --- | --- | --- |
| **Overview** | Status proses dan kesiapan bersifat terpisah. Laporan dari generasi yang berbeda tidak dapat memverifikasi peluncuran ini. | Baca peringatan dan kegagalan terlebih dahulu. Jika laporan kedaluwarsa atau penyegaran gagal, periksa stempel waktu sebelum mengandalkan hasil sebelumnya. |
| **Logs** | Tail mengikuti handle aplikasi lokal. Pembacaan ini dapat mencakup beberapa peluncuran. | Bandingkan waktu dengan peluncuran. Gunakan **Pause** untuk membaca jendela yang stabil dan **Refresh logs** untuk mengambil sekali. |
| **Metrics** | Agregat berlaku untuk handle lokal. Riwayat CPU dan memori memerlukan izin terpisah. | Pilih **History**, lalu **Data** untuk nilai terbaru, rata-rata, dan puncak. Tanda hubung berarti tidak ada sampel saat ini. Angka nol berarti nol yang terukur. |

**View logs** memindahkan fokus ke tab Logs. Tandai URL aplikasi
dengan `?tab=logs` atau `?tab=metrics`. Teks pencarian tidak dimasukkan ke dalam URL.
Mengubah panel akan menghentikan pembacaan latar belakang dari panel sebelumnya.

## Cakupan ruang kerja dan stack {#workspace-and-stack-scope}

**Omnitron** menampilkan pengontrol dan proses lokalnya. **Projects** membuka registri. Pilih sebuah proyek untuk bekerja dengan stack, aplikasi, dan deployment miliknya. Halaman seperti **Logs** dan **Topology** tersedia di kedua ruang kerja dan menampilkan inventaris yang sesuai.

Sebagai contoh, misalkan proyek `reports` dan `billing` sama-sama menjalankan aplikasi bernama `api` di dalam stack `dev`. Dari **Overview** sistem, buka baris `reports/dev/api`. Tujuannya adalah `/projects/reports/apps/dev/api`. Header mengidentifikasi proyek tersebut dan **Applications** aktif di bilah samping. Dengan akses inventaris, breadcrumb induk membuka daftar aplikasi. Tautan yang dibagikan, tab baru, dan muat ulang semuanya mengidentifikasi aplikasi yang sama. Tombol Back peramban kembali ke ruang kerja asal Anda.

Pilih **All stacks** untuk inventaris lengkap suatu proyek. Pilih sebuah stack untuk mempersempit daftar, misalnya `/projects/reports/apps?stack=dev`. Detail stack memiliki alamatnya sendiri, seperti `/projects/reports/stacks/dev`. Sebuah rilis termasuk dalam proyek build-nya dan dapat memiliki observasi dari beberapa stack. Memilih sebuah stack mempersempit observasi tersebut dan menetapkan target deployment awal.

Lencana ruang kerja menghitung jumlah stack proyek. Footer merangkum cakupan saat ini. Pada layar sempit, header hanya menampilkan nama stack. Buka pemilih untuk membaca nama yang panjang secara lengkap.

## Penempatan aksi yang konsisten {#consistent-action-placement}

Kontrol kartu dan baris horizontal menempatkan penghapusan di tepi awal, dengan jarak
ekstra sebelum perintah biasa. Footer kartu menjaga perintah biasa tersebut tetap
berdekatan di tepi akhir, dan grup akan membungkus baris pada layar sempit. Kontrol yang hanya
berupa ikon mengidentifikasi aksi dan sumber dayanya untuk teknologi bantu.

Menu luapan menggunakan komponen bersama `RowActions`: perintah biasa di awal,
perintah destruktif di akhir setelah pemisah. Navigasi papan ketik mengikuti urutan
tersebut dan Escape kembali ke pemicunya. Dialog konfirmasi menempatkan Batal
sebelum konfirmasi destruktif eksplisit. Pengurutan ulang kontrol tidak pernah menghilangkan
pemeriksaan peran, pembatasan kepemilikan, status nonaktif, atau langkah konfirmasi.

## Satu model papan ketik {#one-keyboard-model}

Console menggunakan tiga tingkat fokus: **Console → wilayah ruang kerja → kontrol**.
Cincin fokus yang terlihat menandai kontrol aktif; pemilihan berkas tidak bergantung pada
kursor. Palet perintah menggunakan navigasi terotorisasi yang sama dengan bilah samping.
Perintah papan ketik memanggil aksi yang sudah ada serta mempertahankan pemeriksaan izin,
dialog konfirmasi, dan status nonaktif.

| Cakupan | Tombol | Aksi |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Mencari halaman atau perintah yang tersedia |
| Console | Ctrl/Cmd+/ | Membuka panduan papan ketik |
| Wilayah | F6 / Shift+F6 | Berpindah maju / mundur di antara navigasi, alat, tabel, dan ruang kerja |
| Tampilan saat ini | `/`, R | Memfokuskan pencarian yang tersedia; menyegarkan tampilan saat ini |
| Kontrol | Tab / Shift+Tab | Berpindah antar kontrol; tombol panah mengoperasikan tab dan menu |
| Tabel | Up/Down, Home/End, Page Up/Down | Menelusuri baris; Enter membuka, Space memilih, Escape kembali ke viewport |
| Daftar berkas | Tab / Shift+Tab | Masuk ke panel pada daftar berkasnya; beralih A/B, termasuk pada layar sempit |
| Berkas | Escape | Beralih antara daftar berkas dan kontrolnya |
| Daftar berkas | Shift+Up/Down, Space, Ctrl/Cmd+A | Memperluas pilihan, mengalihkan pilihan berkas, memilih entri yang dimuat |
| Berkas | Enter, Left/Right, Alt+Left/Right | Membuka, direktori induk/terpilih, riwayat direktori |
| Berkas | Ctrl/Cmd+L | Mengedit jalur saat ini |
| Berkas | F2, F4, F5, Delete | Mengubah nama, membuka/mengedit, menyalin ke panel lain, memindahkan ke tempat sampah |
| Logs | Home | Melompat ke log terbaru yang ditampilkan |
| Topologi | 0, 1 | Menyesuaikan ukuran grafik, mengembalikan skala yang mudah dibaca |

Memasuki panel berkas menggunakan Tab dari bilah samping, F6, atau fokus terprogram akan mendarat pada
daftar berkasnya, sama seperti memilih baris dengan penunjuk. Tab kemudian beralih A/B.
Escape masuk ke alat panel, tempat navigasi Tab biasa tersedia; Escape
kembali ke daftar. Mengklik input atau pemilih secara sengaja mempertahankan perilaku
aslinya. F6 berpindah antar wilayah ruang kerja, tidak termasuk breadcrumb bersarang.
Tombol ini juga keluar dari input SSH; dalam dialog editor, tombol ini memutar tab, alat,
dan dokumen dialog tersebut, tidak pernah kontrol latar belakang. Pintasan lain dan input teksnya tetap berada pada permukaan tersebut;
Console tidak mencegat perintah yang diketik, teks yang sedang disusun, atau kejadian tombol yang sudah ditangani.
Dialog menangguhkan perintah latar belakang. Ruang kerja Files atau SSH yang dipertahankan tetapi tersembunyi
tidak dapat mengeksekusi pintasan untuk halaman lain.

Palet perintah menggunakan `CommandPalette` dari Prism; perilaku tabel dan pencarian bersama
berasal dari `TableViewport` dan `SearchInput` milik Prism. Bagian Console baru sebaiknya menggunakan
primitif ini serta `data-keyboard-region` untuk wilayah yang bermakna. Tombol pencarian/penyegaran
yang sudah ada dapat mengekspos `data-console-command`; ruang kerja khusus
mendaftarkan aksi konteks dengan `useConsoleActions`, yang hanya aktif saat terlihat.
Hindari memasang listener keydown global tambahan. Pertahankan callback setiap perintah
agar berbagi dengan kontrol penunjuknya, dan periksa ulang izin pada batas RPC.

## Bukti dependensi dalam topologi {#dependency-evidence-in-topology}

Topologi menggabungkan status proses/kontainer yang terukur dengan hubungan yang dikonfigurasi.
`OmnitronProject.getTopology` menggunakan definisi aplikasi, resolver infrastruktur,
presedensi environment, dan referensi vault stack yang sama dengan pembuat peluncuran.
Diagnostik baca-saja menggunakan metadata bootstrap dan berkas konfigurasi yang tertangkap;
diagnostik tersebut tidak pernah mengimpor bootstrap aplikasi atau mengompilasi sumber aplikasi. Metadata
dipertahankan di seluruh penyerahan backend. Ketika deklarasi yang tertangkap tidak tersedia,
dependensi berkas/environment tetap ditampilkan dan cakupan ditandai tidak lengkap.
Fungsi ini mengekstrak endpoint basis data, Redis, S3, dan layanan yang dideklarasikan beserta `dependsOn`.
Tidak diperlukan konfigurasi grafik terpisah. Layanan bersama menerima tautan dari
setiap konsumen; endpoint eksternal menjadi simpul terpisah dengan status **configured / unknown**
sampai ada bukti runtime yang independen.
Endpoint loopback lokal dapat cocok dengan kontainer bersama di proyek lain pada
daemon yang sama ketika layanan dan port terpublikasinya mengidentifikasi tepat satu penyedia.
Alamat loopback jarak jauh tetap berada pada simpul fisiknya; kecocokan yang ambigu tetap menjadi
endpoint terkonfigurasi. Tampilan sistem membatasi peringatan cakupan khusus aplikasi hanya pada
aplikasi yang ditampilkannya, sedangkan tampilan proyek mempertahankan cakupan stack-nya.

Pilih sebuah simpul lalu buka **Connections** untuk memeriksa penyedia, konsumen, dan
kunci konfigurasi yang membentuk setiap hubungan. Panah menunjuk dari konsumen ke
penyedia; tautan kepemilikan bertuliskan **Provisioned for**. Tautan dependensi putus-putus menggambarkan
konfigurasi, bukan lalu lintas yang terukur. Userinfo, jalur URL, parameter kueri, hash,
dan kredensial tidak pernah masuk ke respons topologi ini. Definisi yang hilang atau
dukungan backend yang tidak tersedia menghasilkan pesan data tidak lengkap alih-alih
grafik kosong yang tampak lengkap.

Ruang kerja sistem menggabungkan aplikasi dan kontainer daemon ini dengan observasi stack
jarak jauh lintas proyek; ruang kerja proyek mempersempit inventaris tersebut. Ini bukan pelacakan paket: koneksi
sembarang yang dibuat hanya di dalam kode aplikasi tidak disimpulkan, dan konfigurasi
saat ini dapat berbeda dari proses yang belum dimulai ulang. Kontainer berwarna hijau
mengonfirmasi kesehatan yang dilaporkannya, bukan koneksi setiap konsumen kepadanya.

CLI mengembalikan bukti yang sama:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Jalur konsumen/penyedia menyediakan ruang untuk tautan dan menyesuaikan tata letak menjadi satu kolom pada layar
sempit. Memilih sebuah simpul akan menyorot koneksinya; inspektur juga menyediakan
representasi tekstual. Bidang kontrol muncul sekali sebagai ruang kerja sistem,
bukan sebagai proyek aplikasi kosong. Identitas paket membedakannya dari aplikasi
pengguna yang kebetulan bernama `omnitron`.

## Tumpukan teknologi {#tech-stack}

| Lapisan | Pilihan |
| ----- | ------ |
| Kerangka kerja | React 19 |
| Build | Vite 8 dengan `@vitejs/plugin-react-swc` |
| Perutean | `react-router-dom` 7 |
| Komponen UI | `@mui/material` (Emotion), dengan komponen pilihan dari `@omnitron-dev/prism` |
| Klien RPC | `@omnitron-dev/prism/netron` (`createMultiBackendClient`) melalui HTTP + WebSocket |
| Grafik | Prism `Chart` / `useChart` (ApexCharts yang dimuat lambat) |
| Graf | `@xyflow/react` (topologi, graf dependensi) |
| State | Store `zustand` di `src/stores/` |
| Pemecahan kode | `React.lazy()` per halaman; xterm dimuat bersama SSH; komponen Prism menggunakan subjalur eksplisit |

## Tata letak sistem berkas {#filesystem-layout}

:::filetree{title="webapp/"}
- `index.html`
- `vite.config.ts`
- `package.json`
- `public/` — aset statis yang dikirim apa adanya
- `src/`
  - `main.tsx` — titik masuk
  - `app.tsx` — akar <App/>
  - `routes/` — definisi router
  - `layouts/` — ConsoleLayout, AuthLayout
  - `pages/` — Bagian Console yang dimuat lambat
  - `components/` — blok penyusun UI bersama
  - `hooks/` — hook React kustom
  - `netron/` — klien Netron dan binding layanan daemon bertipe
  - `auth/` — sesi, izin efektif, dan akses halaman
  - `stores/` — store state zustand
  - `assets/` — ikon
  - `utils/`
  - `stubs/` — stub fs/path untuk builtin Node yang ditarik oleh Prism
:::

## Peta rute {#route-map}

Bilah sisi dan palet perintah menggunakan tujuan, izin, serta lima kelompok tugas yang sama (**Workspace**, **Delivery**, **Observability**, **Infrastructure**, dan **Administration**). Header menyediakan pemicu berlabel **Commands** (`Ctrl/Cmd+K`) dan menu **Account** yang menampilkan nama pengguna dan peran Anda, pilihan tema eksplisit (**Light**, **Dark**, **Use system theme**), **Keyboard shortcuts**, dan **Sign out**. Daemon memeriksa setiap pembacaan atau tindakan saat Console memanggilnya. Setelah masuk, buka sumber daya berdasarkan ruang kerja dan nama publiknya. Alamat yang tidak valid atau tidak sah menampilkan pemberitahuan tidak tersedia dengan tautan langsung ke halaman arahan pertama yang dapat diakses tanpa memutar ulang kueri yang ditolak; marka buku yang disimpan memvalidasi izin dan stack yang ada sebelum menavigasi.

| Lokasi | Bagian | Contoh URL |
| --- | --- | --- |
| Sistem | Projects, Nodes, Backups, SSH workspace, Files, Traces, Alerts, Access, Audit, System, Settings, dan Owner recovery | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Proyek | Applications dan Stacks | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Keduanya | Overview, Agent Studio, Flows, Releases, Deployments, Pipelines, Logs, Metrics, Topology, Containers, dan Dashboard Builder | `/` dan `/projects/reports`, `/flows` dan `/projects/reports/flows`, `/metrics` dan `/projects/reports/metrics?stack=dev` |

Aplikasi proyek lokal terbuka di bagian **Applications** pada proyeknya. Deployment jarak jauh membuka stack yang melaporkannya. Proses mandiri dimiliki oleh controller dan dapat diperiksa dari **Overview** sistem. Izin akun untuk memeriksa proses dan izin untuk memulai atau menghentikannya diperiksa secara terpisah.

## Halaman demi halaman {#page-by-page}

### Ikhtisar {#dashboard}

Pilih proyek dan stack untuk melihat aplikasinya, termasuk yang diamati pada node jarak jauh. Di ruang kerja sistem, inventaris mencakup proses daemon ini. Ringkasan menghitung aplikasi yang online dan stack yang berjalan, serta menjumlahkan CPU dan memori residen yang dilaporkan untuk pilihan tersebut.

Baca **Process** dan **Health** secara bersamaan. Sebuah aplikasi dapat berstatus online sementara probe kesehatannya gagal. **Health unknown** berarti controller belum memiliki pengamatan. Kegagalan yang terkonfirmasi dan aplikasi yang terdegradasi muncul terlebih dahulu. Gunakan kolom pencarian aplikasi (**Filter applications**, Escape menghapus isi sambil mempertahankan fokus) bersama **Needs attention** untuk mempersempit tabel. Aplikasi yang dihentikan menyembunyikan angka nol placeholder untuk CPU, memori, waktu aktif, dan mulai ulang; **Resource distribution** hanya mencakup aplikasi yang online. Jika URL memilih stack yang tidak lagi ada di proyek, Overview menampilkan peringatan dengan **View all stacks**. **Metrics** juga ditautkan langsung dari ruang kerja sistem. Dengan akses yang sesuai, nama lokal membuka aplikasi tersebut dan nama jarak jauh membuka stack yang melaporkannya.

Luaskan **Resource distribution** untuk membandingkan enam pembacaan CPU atau memori terbesar dalam pilihan. Mulai Console 0.4.13, judul dan ikon panah berbagi satu tombol alih. Pengguna keyboard dapat memfokuskannya dengan Tab dan mengalihkannya dengan Enter atau Spasi. Skalanya mengikuti pembacaan terbesar. CPU dapat melebihi 100% saat beberapa core digunakan. Pembaruan yang gagal mengidentifikasi sumbernya dan mempertahankan pembacaan terakhir yang tersedia. Sebelum pembacaan inventaris pertama berhasil, Console menampilkan galat dan menawarkan **Retry**. Polling berkala dijeda di tab yang tersembunyi.

### Daftar & detail aplikasi {#apps-list--detail}

Buka **Applications** di dalam proyek. Setiap baris mengidentifikasi satu deployment beserta stack, status proses, kesehatan yang diamati, instans, PID, waktu aktif, CPU, dan memorinya. Cari berdasarkan nama aplikasi atau stack, atau saring berdasarkan status proses. Menghapus filter tersebut akan memulihkan inventaris di dalam stack yang dipilih.

Untuk aplikasi lokal, **Overview** menampilkan pengukuran proses, pool proses yang dideklarasikan, dan pemeriksaan kesehatannya. **Logs** menampilkan entri log dan filter levelnya, terbuka langsung untuk runtime yang dipilih dan mempertahankan filter daftar Anda sebelumnya saat Anda kembali. **Metrics** memuat riwayatnya saat dibuka. Operator dengan izin terkait dapat memulai aplikasi yang dihentikan, memulai ulang atau menghentikan aplikasi yang sedang berjalan, atau menyegarkan pengamatan. Setiap baris memvalidasi handle aplikasi berkualifikasi miliknya dan memegang kunci sinkron per-handle selama permintaan berjalan sehingga klik bersamaan pada satu proses tidak dapat menggandakan perintah sementara baris lainnya tetap responsif; galat tetap terbatas pada proyek, stack, dan handle tersebut. Jika perintah mengalami timeout atau kehilangan pengakuan RPC-nya, Console menyarankan untuk memeriksa proses sebelum mencoba lagi dan menyegarkan inventaris alih-alih melaporkan kegagalan sebagai kepastian. Tindakan siklus hidup jarak jauh dimiliki oleh stack target.

### Stack {#stacks}

**Stacks** menampilkan kartu untuk cakupan saat ini, termasuk status runtime, aplikasi yang online dan dikonfigurasi, serta jumlah node.

Buka stack untuk memeriksa runtime-nya. Ringkasan menampilkan kesiapan, cakupan (termasuk `X/Y nodes observed` saat inventaris aplikasi parsial), kesehatan replikasi (menandai `Check replication on N node(s)` saat sebuah node melaporkan tingkat keparahan atau galat terakhir meskipun dengan antrean saat ini), serta kegagalan atau masalah preservasi yang diamati (`Not ready`). **Runtime** mencantumkan aplikasi dan infrastruktur bersama tombol alih **Process details** yang menjaga kolom PID, waktu aktif, dan instans tunggal tetap diciutkan hingga diminta. **Releases & history** memuat bukti peluncuran dan hasil yang tercatat secara malas saat dibuka dan hanya melakukan polling status rilis saat aktif. **Configuration** menampilkan deklarasi dan kebijakan infrastruktur. Untuk operator dengan perubahan yang diizinkan, tab ini menjadi **Configuration & actions**. Mulai, deploy, dan hentikan menggunakan jalur peninjauan dan otorisasi normal.

Stack dengan penghentian bertanda tangan yang terkonfirmasi menawarkan **Resume installed apps** kepada operator. Halaman detail menampilkan tanda terima tiap target, aplikasi yang terkonfirmasi, dan alasan kegagalan. Setelah pemulihan parsial atau tanda terima lama, **Review new stop…** membuka inventaris untuk peninjauan baru. Lihat [Lanjutkan aplikasi terpasang](./projects.md#resume-installed-applications).

**Diagnose**, pada kartu stack atau halaman detailnya, membuka laporan kesiapan sesuai permintaan. Ini terpisah dari Start: ia tidak pernah menyediakan layanan, memulai aplikasi, menjalankan perintah kesehatan kontainer, atau menerapkan migrasi. Indikator progres langsung muncul; hasilnya membawa waktu pengamatan, alasan individual, dan tindakan berikutnya. **Needs attention** menyembunyikan pemeriksaan yang terverifikasi. Pembaruan yang gagal mempertahankan laporan sebelumnya dan menandainya sebagai usang.

Laporan ini membedakan **Verified**, **Planned change**, **Blocked**, dan **Not verified**. Kontainer PostgreSQL yang tidak ada dapat menjadi pembuatan yang direncanakan; nama yang dimiliki oleh stack lain atau port yang terpakai adalah pemblokir. Image yang hilang memerlukan pull; named volume yang hilang akan dimulai dalam keadaan kosong. Bind mount yang hilang memblokir proses mulai alih-alih diperlakukan sebagai direktori konfigurasi kosong yang dapat digunakan.

Diagnosis hanya-baca menggunakan deklarasi bootstrap yang disimpan dan konfigurasi aplikasi statis saat ini. Deklarasi yang hilang atau berubah tetap belum terverifikasi. Administrator dapat menggunakan **Refresh declarations…**, yang secara eksplisit mengimpor kode proyek tepercaya dalam proses terisolasi, lalu mengulangi diagnosis. Ini adalah izin yang terpisah dari melihat laporan.

Implementasi pertama memeriksa prasyarat Docker lokal. Untuk stack jarak jauh, ia memvalidasi konfigurasi dan penempatan tetapi secara eksplisit membiarkan prasyarat host target tidak terverifikasi; ia tidak pernah menggunakan Docker di stasiun kerja ini sebagai bukti untuk node jarak jauh. Gunakan diagnostik Nodes dan `omnitron infra inspect project/stack` untuk bukti RPC dan layanan host pelengkapnya. Kredensial basis data, skema, migrasi, dan keberhasilan startup aplikasi tetap berada di luar pemeriksaan ini.

Rasio stack dan aplikasi masing-masing berarti **berjalan / dikonfigurasi** dan **deployment online / dikonfigurasi**. Proyek dengan satu stack jarak jauh yang berjalan dan satu stack lokal yang dihentikan menampilkan `1/2 stacks`, dan enam aplikasi yang dideklarasikan di kedua stack menampilkan `6/12 apps`. Memilih stack lokal saja menghasilkan `0/1` dan `0/6`. Footer dan dasbor membaca stack dan aplikasi dari respons inventaris yang sama; jawaban yang terlambat tidak dapat menggantikan penghitung ruang kerja lain. Pengamatan yang gagal mempertahankan jumlahnya dengan penanda usang. Menu ruang kerja menampilkan total stack yang dikonfigurasi untuk proyek yang tidak aktif alih-alih menyajikan status yang tidak diamati sebagai aktif.

Kartu rilis stack lokal melabeli pilihan tahan lamanya sebagai **Release for next start**. Buka **Deploy release…** untuk memeriksa rilis. **Prepare release** memverifikasi berkasnya sebelum jendela pemeliharaan. Jika deklarasi kandidat hilang atau usang, administrator dapat memilih **Update declarations…** untuk rilis dan stack tersebut. Dialog memeriksa admisi lagi setelah pengambilan. **Inspect stack** membuka target ketika prosesnya saat ini harus dihentikan.
Setelah penghentian yang terkonfirmasi, **Deploy** memulai kode yang dipilih. **Use working tree…** muncul pada stack lokal yang dihentikan yang mengizinkan peluncuran dari sumber. Ini memulai stack dari direktori terdaftarnya dan mengubah pilihan untuk mulai ulang di masa mendatang.

Di **Review stop…**, aktifkan **Keep infrastructure** untuk hanya menghentikan aplikasi. Konfirmasinya menjadi **Stop applications**, dan inventaris melabeli sumber daya yang dipertahankan sebagai **Containers kept**. Dengan opsi ini nonaktif, **Stop stack** menghapus **Containers to remove** yang terdaftar setelah aplikasi keluar. Mengganti mode akan membuang peninjauan sebelumnya dan mengambil digest baru; konfirmasi tetap dinonaktifkan saat peninjauan pengganti sedang dimuat, tidak lengkap, atau tidak didukung oleh controller. Peninjau dapat memeriksa inventaris yang sama tetapi tidak dapat mengeksekusi penghentian mana pun. Kontainer yang dipertahankan tetap terlihat di diagnostik runtime meskipun status aplikasi adalah **Stopped**. Kedua mode tidak menghapus rilis yang dipilih, dan keduanya menonaktifkan pelanjutan aplikasi otomatis hingga dimulai secara eksplisit.

ID yang dipilih adalah niat peluncuran. Kesehatan aplikasi saat ini dan bukti rilis apa pun dari pemilik menggambarkan eksekusi yang sebenarnya. Catatan transfer atau ID yang dipilih saja tidak dapat memastikan bahwa setiap proses yang berjalan memuat rilis tersebut. Lihat [Sematkan stack lokal](./releases.md#pin-a-local-stack) untuk batas CLI dan pemulihan data.

### Log {#logs}

Penampil global mencakup log aplikasi lokal maupun yang direplikasi. Pilih satu handle aplikasi secara spesifik dan, secara opsional, sebuah node remote yang terdaftar. Nilai bawaannya tetap berupa log daemon; memilih **All Apps** akan menghapus filter aplikasi tersebut.

**Nodes → Diagnostics → Running on this node → Logs** meneruskan informasi aplikasi dan node registri ke `/logs?app=…&node=…`. Fitur ini berfungsi untuk aplikasi yang proyek produksinya tidak terdaftar di mesin lokal. Diagnostik yang sama menampilkan status kesehatan (*health verdict*) serta pemeriksaan individual setiap aplikasi secara terpisah dari status prosesnya: proses yang sedang online tetap dapat memiliki antrean email yang tidak sehat.

Diagnostik melaporkan transpor RPC, autentikasi, kesegaran heartbeat, dan waktu percobaan ulang secara terpisah dari backlog replikasi dan acknowledgment. Kegagalan pembacaan tetap mempertahankan penyebabnya, alih-alih tampil sebagai antrean kosong atau node yang tidak diperiksa. Perbaikan historis menampilkan jumlah terverifikasi/dipulihkan secara terpisah; jurnal rekonsiliasi yang tidak dapat dibaca tetap muncul sebagai peringatan. Interpretasi yang sama tersedia melalui `omnitron node check <id>`; lihat [diagnostik operasional](./diagnostics.md#rpc-connection-and-replication).

Diagnostik memisahkan kanal replikasi dari relay telemetri opsional. Setiap node yang telah diperbarui mengekspos observasi relay-nya: controller dapat melaporkan agregator basis data lokal; worker secara eksplisit melaporkan **not applicable** dan mengarahkan ke replikasi yang tahan lama (*durable replication*). Endpoint yang tidak ada pada backend versi lebih lama tetap berstatus **unavailable**, begitu pula galat autentikasi dan konektivitas. CLI dan Console menginterpretasikan kontrak yang sama; ketiadaan data tidak pernah direkayasa menjadi pembacaan yang sehat atau tanpa kehilangan data (*zero-loss*).

Mode Live melakukan polling terhadap `OmnitronLogs.streamLogs`; rentang waktu dan halaman yang lebih lama menggunakan `queryLogs`. Keduanya menerapkan filter node, aplikasi, level, dan label yang sama. Paginasi riwayat membekukan batas `from` dan `to`, lalu membaca ulang baris batas pada setiap halaman; jika riwayat bergeser di bawah kursor, Console meminta Anda menyegarkan halaman daripada melewatkan atau menduplikasi entri. Menghapus filter tetap mempertahankan parameter URL proyek dan stack yang dipilih. Pencarian aplikasi, node, dan pesan tetap terlihat. **Filters** membentangkan label, level, rentang waktu, dan perintah CLI yang dapat disalin; angkanya menampilkan jumlah grup filter lanjutan yang aktif meskipun panel sedang diciutkan. Menciutkan panel ini tidak mereset kueri. Pesan menempati baris terpisah pada layar sempit dan dapat diperluas dengan Enter, Space, atau penunjuk (*pointer*), termasuk entri tanpa metadata terstruktur. Warna teks dan tingkat keparahan mengikuti tema terang atau gelap yang aktif.

Pencarian mencocokkan teks pesan secara harfiah pada rekaman yang tersimpan. Filter level mencocokkan setiap level yang dipilih secara persis pada tampilan live maupun historis. Pilih `unknown` untuk menemukan pesan yang sumbernya tidak menyertakan tingkat keparahan yang dapat dikenali. Untuk pemilihan yang sama pada node remote, gunakan `omnitron logs <app> --node <node> --level unknown`. Filter CLI berperingkat seperti `--level warn` juga menyertakan tingkat keparahan yang lebih tinggi. Perluas sebuah baris untuk memeriksa node sumbernya, metadata terstruktur, dan—jika `traceId` tersedia—langsung melompat ke trace terdistribusi tersebut di **Traces** tanpa kehilangan filter log Anda.

Kontrol salin menyediakan `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` untuk cakupan aplikasi/node yang dipilih. Filter pencarian, level, dan waktu tidak disertakan dalam perintah dasar tersebut; `--grep` pada CLI merupakan ekspresi reguler.

### Metrik {#metrics}

**Metrics** menggunakan grafik Prism untuk CPU dan memori residen, dengan jendela waktu 5 menit, 15 menit, dan 1 jam. Bucket masing-masing berupa rata-rata 10 detik, 30 detik, dan 1 menit. Label waktu menggunakan zona waktu lokal browser; nilai byte menggunakan satuan biner (KiB, MiB, GiB). CPU tidak dibatasi pada 100%.

Di workspace sistem, kartu-kartu merangkum proses milik controller. Di dalam proyek, kartu menghitung aplikasi pada stack yang dipilih menggunakan inventaris yang sama dengan **Applications**. Riwayat mempertahankan identitas metrik, aplikasi, dan node pelapor. Alias stack remote diselesaikan dari deployment stack dan registri node; nama aplikasi yang cocok di mesin lain tidak disertakan. Total aplikasi menjadi nilai bawaan; baris child-process bersifat opt-in dan tidak boleh ditambahkan ke total induk.

- Pilih chip seri dengan penunjuk atau keyboard untuk menyembunyikan/menampilkannya, dan bandingkan sumber CPU serta memori berlabel secara langsung (termasuk pembacaan ringkas yang aksesibel pada viewport seluler).
- **Data** membuka tabel yang dapat digulir dengan keyboard berisi nilai terbaru, rata-rata, puncak, jumlah sampel, dan waktu sampel terakhir. Rata-rata dan puncak menggambarkan bucket yang dikembalikan, bukan nilai ekstrem tingkat event mentah.
- Bucket yang hilang akan memutus garis grafik. Jendela waktu yang kosong dan kueri yang gagal memiliki status yang berbeda; penyegaran yang gagal mempertahankan grafik sebelumnya disertai peringatan yang terlihat.
- **Live** mengontrol polling 10 detik. Penyegaran manual tetap tersedia. Mengubah cakupan atau jendela waktu akan memuat pilihan tersebut satu kali meskipun Live sedang dijeda.
- Ingesti log secara eksplisit berlaku di seluruh daemon. Panel opsional **Log store** menampilkan jumlah kumulatif untuk semua proyek, terlepas dari jendela waktu yang dipilih. Pemindaian penyimpanannya hanya berjalan saat panel dibentangkan, maksimal sekali per menit secara otomatis.

Gunakan [Dashboard Builder](#dashboard-builder) di salah satu workspace untuk menyusun panel. Grafik CPU dan memorinya menggunakan observasi tersimpan yang sama dengan halaman **Metrics** proyek.

### Topologi {#topology}

Tindakan **Workspace** membuka [editor target](./topology.md): draf berversi, validasi penempatan, bukti koneksi, dan penerimaan yang ditinjau. Target yang diterima terpisah dari konfigurasi deployment dan restart; migrasi runtime tidak dijalankan oleh editor.

`/topology` adalah diagram deployment yang dibangun dari `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status`, dan `OmnitronInfra.listContainers`. Halaman ini menampilkan mesin, aplikasi, layanan yang diprovisikan, serta gateway dari stack yang dipilih. Garis penghubung (*edge*) merepresentasikan kepemilikan/dependensi layanan yang dideklarasikan, bukan lalu lintas jaringan yang diamati. Pembacaan yang tidak lengkap diberi label secara eksplisit.

Grafik terbuka pada skala yang mudah dibaca (100% saat satu kartu muat), alih-alih mengecilkan seluruh deployment ke dalam jendela. Kartu Prism yang ringkas menampilkan nama, status, dan pembacaan utama; daftar proses, pengidentifikasi image, dan konfigurasi lengkap tetap berada di inspektor. Grafik dependensi menggunakan jalur konsumen/penyedia dengan celah perutean (*routing gutter*) yang jelas; pada layar sempit tampilannya menjadi satu kolom. Grafik tanpa bukti dependensi menggunakan grid yang ringkas. Inspektor Connections menjelaskan bukti untuk setiap tautan.

Bilah alat menyediakan pencarian node, tampilan grafik dan daftar, zoom, kunci penempatan, layar penuh, dan penyegaran. **Fit graph** menampilkan setiap node. Klik persentase untuk kembali ke skala yang mudah dibaca. Seret kanvas untuk menggeser (*pan*), cubit untuk melakukan zoom, atau tahan Ctrl/Command sambil menggulir untuk melakukan zoom. Saat kanvas memiliki fokus, tombol panah menggeser tampilan, `+` dan `-` melakukan zoom, `0` menyesuaikan seluruh grafik, dan `1` memulihkan tampilan yang mudah dibaca. Minimap memiliki inset di sekitar viewport-nya dan muncul saat kanvas memiliki ruang yang cukup, termasuk saat inspektor terbuka.

Seret kartu untuk mengubah posisinya. Kartu yang sedang fokus dapat digerakkan dengan tombol panah. Tahan Shift untuk menggerakkannya lebih jauh. **Lock node positions** mencegah pergeseran yang tidak disengaja. Posisi penempatan tetap bertahan melewati polling dan pemuatan ulang di browser ini untuk proyek dan stack yang dipilih. **Arrange nodes** menghapus penempatan tersebut dan memulihkan tata letak responsif. Mencari atau memilih sebuah node akan membawanya ke area pandang pada skala yang mudah dibaca. Memindahkan kartu hanya mengubah posisinya di peta.

Tautan yang dideklarasikan menggunakan port yang berbeda dan berbelok menghindari kartu yang menghalangi. Dependensi bersama menggunakan jalur terpisah. Koneksi antar-kartu pada kolom yang sama memanfaatkan ruang kosong di sampingnya. Kanvas yang lebar menempatkan grup deployment secara berdampingan. Layar sempit menampilkan satu kolom. Pilih sebuah node untuk menyorot tautan langsungnya atau pilih **Focus links** untuk mengisolasinya. Buka **Connections** untuk melihat bukti yang tercatat. Jika sebuah kartu menghalangi rute, relasinya tetap tersedia di daftar ini.

Memilih sebuah node akan membuka inspektor di samping grafik pada jendela lebar dan modal sheet pada jendela sempit. Tab Prism menyediakan ringkasan, koneksi, konfigurasi, metrik, dan log yang tersedia. Riwayat CPU/memori untuk aplikasi lokal berasal dari layanan metrik, bukan dari sampel buatan saat panel dibuka. Pembacaan diperbarui mengikuti polling; mengubah cakupan akan menghapus pilihan lama. Kapasitas host yang tidak diketahui tidak dirender sebagai gauge. Kontrol siklus hidup lokal mengikuti izin Console; aplikasi remote tetap dikelola melalui stack pemiliknya.

### Kontainer {#containers}

`/containers` di workspace Omnitron menampilkan inventaris Docker milik controller ini, termasuk kontainer control-plane dan kontainer yang belum ditetapkan. Di dalam proyek, **All stacks** menampilkan kontainer lokal yang dimiliki proyek tersebut serta tautan ke stack remote-nya. Pemilihan stack lokal mempersempit tabel ke label kepemilikan yang terdaftar. **Local total** menghitung jumlah baris dalam cakupan tersebut.

Memilih stack remote atau klaster menampilkan infrastruktur baca-saja (*read-only*) yang dikelompokkan berdasarkan node, dengan observasi yang sama seperti halaman detail stack. Setiap baris yang tersedia menampilkan layanan dan kontainer, beserta port yang dilaporkan, siklus hidup, kesehatan, dan pengaturannya. Sebuah node dapat melaporkan inventaris kosong. Inventaris yang tidak tersedia menampilkan cakupannya dan alasan apa pun yang dilaporkan. Bentangkan **Configured services** untuk memeriksa deklarasi yang status runtime-nya belum diamati.

Akses langsung memuat lokasi stack yang belum ada melalui penyimpanan proyek bersama. Lokasi yang tidak diketahui menampilkan status memuat; pembacaan yang gagal menjelaskan kegagalannya dan menawarkan coba lagi (*Retry*). Halaman ini tidak pernah menganggap metadata stack yang tidak tersedia sebagai bukti bahwa tidak ada stack remote. Bilah status mengelola penyegaran berkelanjutan, dan pembacaan bersamaan berbagi satu permintaan yang sama.

Inventaris menampilkan status yang diamati, image, kesehatan, port yang dipublikasikan, dan cakupan. Status **Not reported** tidak menandakan kondisi sehat. Periksa log langsung dari sebuah baris. Aksi mulai, hentikan, hapus, dan pemuatan log mengikat setiap mutasi ke Docker ID persis milik kontainer yang ditinjau (`expectedContainerId`), menampilkan progres pada kontainer yang terdampak, dan mencegah tindakan duplikat bersamaan sehingga klik yang usang tidak dapat memengaruhi kontainer yang telah dibuat ulang. Setelah permintaan siklus hidup dijalankan, Console menyegarkan inventaris yang diamati sebelum mengaktifkan tindakan lainnya. Timeout atau RPC yang terputus berarti acknowledgment tidak tersedia: operasi mungkin saja sudah selesai. Console menampilkan ketidakpastian tersebut dan tidak pernah mengulang mutasi secara otomatis. Jika penyegaran juga gagal, tabel mempertahankan inventaris terakhir beserta galat pembacaan terpisah; periksa status saat ini sebelum mencoba lagi. Kegagalan lainnya tetap mempertahankan alasan yang dilaporkan. Tindakan siklus hidup tetap mematuhi peran dan kepemilikan. Indikator **Read only** menjelaskan pembatasan klaster atau platform; arahkan fokus ke indikator tersebut untuk melihat alasannya.

### Deployment {#deployments}

Buka **Deployments** di workspace sistem untuk melihat transfer dan start yang tercatat di seluruh proyek. Pilih proyek atau stack untuk mempersempit tabel. Stack yang tercatat dengan pemilik yang diketahui akan tertaut ke stack proyek tersebut. Buka **Stacks** untuk memeriksa statusnya saat ini, **Releases** untuk memilih build, atau **Audit** untuk melihat riwayat event lengkap.

Tabel bawaan menampilkan start terbaru yang tercatat per stack, termasuk sumber, aktor, dan rilisnya jika tercatat. Data tersebut tidak membuktikan apa yang sedang berjalan saat ini. Tabel aplikasi legacy yang terpisah menyimpan rekaman yang lebih lama, yang label versi yang diminta serta status suksesnya tidak membuktikan adanya deployment artifak. Jalur mutasi lamanya dinonaktifkan di RPC maupun Console; gunakan alur kerja rilis/stack untuk melakukan deployment atau kembali ke rilis sebelumnya.

Observasi transfer mengikuti proyek dan stack yang dipilih, termasuk konfigurasi yang diimpor. Setiap baris menampilkan node, aplikasi, fase terakhir, dan pesan diagnostik. **Transfer details** menampilkan ID operasi, waktu observasi, dan ID rilis jika ada. Observasi yang usang atau terputus menunjukkan bahwa status penyelesaiannya tidak diketahui. Controller versi lebih lama dapat mengembalikan observasi tanpa atribusi, yang memiliki daftar terpisah yang dapat dibentangkan. Halaman ini hanya meminta tampilan yang diizinkan untuk pengguna saat ini. CLI mengekspos observasi yang sama melalui `omnitron stack progress`.

### Peringatan {#alerts}

Buka **Peringatan** di navigasi global untuk melihat peringatan di seluruh ruang kerja. Saat bilah status menampilkan jumlah aktif (*firing*), pilih jumlah tersebut untuk langsung menuju ke **Peringatan Aktif** di `/alerts#firing`. Ini juga berfungsi dari ruang kerja proyek. Tautan bilah status memerlukan izin untuk membaca ringkasan peringatan, peringatan aktif, dan aturan.

Notifikasi desktop dan suara menggunakan izin baca peringatan aktif. Pembacaan pertama yang berhasil akan mencatat peringatan apa saja yang sudah aktif. Peringatan berikutnya pada atau di atas tingkat keparahan yang dipilih di **Pengaturan** dapat memberi tahu Anda dari halaman mana pun, termasuk tab di latar belakang. Mencabut akses atau keluar dari akun akan membuang pembacaan yang tertunda. Sesi yang baru diotorisasi dimulai dengan daftar peringatan aktifnya sendiri.

Daftar aktif menampilkan hingga 100 peringatan terbaru yang sedang aktif, beserta tingkat keparahan, pesan, dan waktu pemicuannya. Peringatan yang sudah diakui (*acknowledged*) tetap berada dalam daftar hingga terselesaikan. Jika peringatan sudah beres sebelum Anda membuka tautannya, bagian ini akan menampilkan bahwa tidak ada peringatan aktif. Mengakui peringatan dan menyunting aturannya masing-masing memerlukan izin yang sesuai; pembaruan dan penghapusan aturan mengirimkan `expectedRevision` yang bersifat optimistik sehingga penyuntingan bersamaan gagal secara bersih alih-alih saling menimpa secara diam-diam.

Laci **Notifikasi** terpadu (dibangun dengan `NotificationCenter` milik Prism) menggabungkan notifikasi peringatan dan alur (*flow*) dalam satu umpan serta menyinkronkan tanda terima baca pribadi per akun di seluruh tab melalui `OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead`, dan peristiwa dorong (*push event*) `daemon.inbox_changed`. Dialog peninjauan menggunakan `ReviewDialog` milik Prism agar judul dan tindakan konfirmasi tetap terlihat saat menggulir inventaris yang panjang.

### Pipeline {#pipelines}

Buka **Pipeline** untuk menyunting definisi dan **Eksekusi** untuk memeriksa langkah-langkah dari eksekusi yang tercatat. Ruang kerja yang dipilih memfilter definisi berdasarkan targetnya saat ini dan memfilter eksekusi berdasarkan target yang disimpan saat penerimaan; Anda dapat mencari eksekusi secara langsung dan memeriksa nama otomasi asli setiap eksekusi beserta cakupan targetnya. Definisi dengan target di beberapa stack muncul di setiap ruang kerja yang cocok. Tanda terima lama yang hanya memiliki proyek muncul di bawah **Semua stack** untuk proyek tersebut. Dari eksekusi yang terhenti, gunakan **Periksa tanda terima jarak jauh** untuk memeriksa target atau **Lanjutkan langkah yang tersisa** untuk melanjutkan pekerjaan yang telah ditinjau.

### Pelacakan {#traces}

`/traces` adalah penampil pelacakan terdistribusi bercakupan sistem yang didukung oleh `OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace`, dan `OmnitronTraces.getServiceMap`. Bernavigasi dari `traceId` entri log akan membuka dan memuat pelacakan yang cocok secara langsung dalam satu kueri sambil mempertahankan konteks navigasi. Baik RPC daftar maupun peta layanan berjalan secara paralel melalui `Promise.allSettled` pada polling 15 detik (dengan muat ulang manual melalui tombol bilah alat atau `R`), sehingga kegagalan pada satu endpoint memunculkan peringatan tanpa mengosongkan tampilan lainnya.

Filter daftar pelacakan terbaru (hingga 50 pelacakan yang cocok, dipaginasi melalui `AdminDataTable`) berdasarkan **Layanan**, **Operasi**, dan **Durasi min (ms)**, atau atur ulang semua filter dengan satu klik. Membentangkan baris pelacakan akan membuka hierarki **SpanWaterfall** yang menampilkan layanan setiap span, operasi, bilah linimasa relatif, durasi, dan chip status `ok` / `error`. Di samping daftar, **Peta Layanan** menyajikan tabel jumlah panggilan sumber-ke-target, latensi rata-rata, dan persentase kesalahan (disorot ketika tingkat kesalahan melebihi 5%).

### Node {#nodes}

`/nodes` — inventaris node armada (*fleet*). Per node:
- Status, nama host (*hostname*), stempel waktu terakhir terlihat (*last-seen*).
- Bilah waktu aktif (90 hari dengan segmen hijau/kuning/merah — didukung oleh `getUptimeBar`).
- Waktu pemeriksaan kesehatan terbaru yang tercatat diperbarui bersama status node, secara independen dari agregasi historis yang lebih lambat. Pembacaan riwayat yang tidak tersedia tetap mempertahankan bukti terakhir dan menampilkan peringatan.
- Pengujian konektivitas SSH.
- Tindakan per node: *drain*, hapus, sunting.
- Menyunting host, port SSH, pengguna, atau metode autentikasi node akan menghapus draf kredensial SSH yang telah dimasukkan dan memblokir **Simpan** hingga kunci atau kata sandi yang terdaftar dipilih secara eksplisit untuk tujuan baru; kunci yang ditemukan tidak pernah dipilih secara otomatis. Mengganti nama node akan mempertahankan kredensial yang tersimpan. Mengganti kunci terenkripsi memerlukan frasa sandi baru atau mencentang opsi untuk menghapus frasa sandi yang tersimpan secara eksplisit. Kehilangan akses penemuan kunci hanya akan menghapus bidang kunci dan frasa sandi.
- **Diagnosis** melaporkan partisipasi klaster, aplikasi node yang tidak sehat (kedaluwarsa pada pemeriksaan kesiapan yang usang alih-alih menyajikan hasil lulus lama sebagai kondisi saat ini), dan operasi penerima yang diiklankan oleh backend tersebut; filter node yang tidak sehat tetap menjaga fokus saat menyelidiki diagnostik tercakup. Bukti partisipasi yang hilang dari daemon yang lebih lama ditampilkan sebagai tidak diketahui.

Di **Node → Pembaruan backend terkelola**, seorang administrator memilih build dan urutan server. **Siapkan dari katalog pengontrol** mendistribusikan runtime tersegel yang cocok ke setiap server. Persiapan mengembalikan tautan secara langsung dan menampilkan progres kualifikasi. Tinjau kandidat, pemilik, dan target *rollback* setiap server sebelum memilih **Terapkan rencana yang ditinjau**. Penonton dapat membuka kembali tanda terima untuk melihat apa yang telah selesai dan di mana eksekusi berhenti. Lihat [serah terima armada](./backend-handoff.md#upgrade-a-fleet-of-managed-backends) untuk penyiapan artefak, perintah CLI, dan pemulihan.

### Pencadangan {#backups}

Buka **Infrastruktur → Pencadangan** (`/backups`, cakupan sistem) untuk memeriksa cakupan pencadangan, catatan arsip, dan tanda terima operasi tanpa menjalankan mutasi. Halaman ini memerlukan setidaknya salah satu dari `OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups`, atau `OmnitronBackups.listOperations`. Setiap tab dimuat secara independen saat dibuka dengan tombol **Muat ulang** manual dan menyembunyikan baris sebelumnya jika pembacaan gagal:

- **Cakupan** (`getBackupStatus`): peringatan jeda penerimaan atau operasi yang belum dikonfirmasi, jadwal yang dikonfigurasi (eksekusi berikutnya, hasil lulus terakhir, kegagalan, jumlah yang dilewati dan dikecualikan), pengecualian terjadwal, dan cakupan per stack.
- **Arsip** (`listBackups`): tabel yang dapat dicari berdasarkan asal, basis data, bucket, atau ID arsip dengan tanggal UTC dan ukuran, yang secara eksplisit mencatat asal lama yang tidak tercatat dan cakupan isi objek.
- **Operasi** (`listOperations`): tanda terima pencadangan/pemulihan yang tertunda dan yang telah ditinjau, termasuk ID operasi dan status `Reviewed · outcome still unknown`.

Catatan arsip dan nama jadwal yang ditampilkan berasal dari indeks pengontrol; informasi tersebut tidak memverifikasi keterjangkauan tujuan ataupun membuktikan kesiapan pemulihan. Gunakan [`omnitron backup`](./cli.md#backups) untuk mutasi dan pemulihan operasional.

### Proyek {#projects}

`/projects` adalah registri proyek bercakupan sistem, diperbarui setiap 15 detik selama tab terlihat dan dicerminkan oleh pengalih ruang kerja di tajuk. Cari proyek terdaftar berdasarkan nama atau jalur; setiap kartu menampilkan nama tampilan dan pengenal registri proyek, jumlah stack aktif dibandingkan total stack terdaftar (memisahkan sumber konfigurasi utama dan yang diimpor), jalur direktori absolut, stack yang diaktifkan, dan usia pendaftaran; memilih kartu akan membuka ruang kerja proyek tersebut. Penyuntingan pendaftaran menjaga terhadap tinjauan yang usang ketika metadata proyek berubah secara bersamaan.

Tindakan yang tersedia mengikuti izin `OmnitronProject`:

- **Buat proyek** (`reviewProjectCreation` dan `createProject`) — menyiapkan kerangka proyek pemula yang telah ditinjau.
- **Tambahkan proyek yang ada** (`addProject`) — mendaftarkan direktori repositori yang sudah ada yang berisi konfigurasi Omnitron (setelah pratinjau dengan `omnitron init --existing --check`).
- **Impor stack** (`importConfiguration`) — melampirkan konfigurasi stack subdirektori ke dalam proyek yang dipilih.
- **Pengaturan proyek** (`updateProject`) — memperbarui jalur repositori terdaftar dan mencantumkan konfigurasi stack yang terlampir.
- **Hapus proyek** (`removeProject`) — membatalkan pendaftaran proyek tanpa menghapus berkas apa pun di disk. Penghapusan tetap dinonaktifkan selama `runningStacks > 0` hingga semua stack yang berjalan di proyek tersebut dihentikan.

### Sistem {#system}

Buka `/system` untuk memeriksa host yang menjalankan daemon. **Host** memilih daemon yang terhubung atau node mesh terdaftar jika peran Anda mengizinkan pembacaan jarak jauh. Node dan tab detail yang dipilih terdapat di URL. Setiap pembacaan mengidentifikasi host pelapor, waktu pengumpulan, dan durasi. **Langsung** melakukan polling setiap lima detik selama tab terlihat. Jeda untuk membandingkan angka atau gunakan **Muat ulang cuplikan sistem** untuk satu observasi.

Di Omnitron 0.4.15, **Periksa penyimpanan** membuka pembacaan perangkat keras saat host yang dipilih melaporkan kesalahan. Di tab **Penyimpanan**, status perangkat keras dan kapasitas sistem berkas tetap terlihat secara independen. Anda dapat melihat berapa banyak anggota mirror yang sinkron bahkan ketika sistem berkas memiliki ruang kosong yang cukup. Lihat [Mendiagnosis mirror yang terdegradasi](diagnostics.md#host-storage-health).

Pengontrol meminta cuplikan miliknya sendiri kepada node yang dipilih melalui mesh terautentikasi. Kedua sisi harus mendukung pembacaan ini. Jika node yang lebih lama menolak kredensial mesh, halaman ini menyebutkan nama node dan izin yang perlu diperiksa. Penonton dapat memilih node. Kredensial node hanya dapat menjawab untuk host-nya sendiri.

Beban CPU, memori yang dialokasikan (*committed memory*), mount yang paling penuh, dan throughput jaringan berbagi ringkasan yang padat. **Ikhtisar** mencakup waktu aktif host dan daemon, memori proses, build yang dilaporkan, dan beban per inti yang dapat dibentangkan. **Penyimpanan** mencantumkan semua mount yang dilaporkan berdasarkan utilisasi beserta byte yang tersedia. **Jaringan** mencantumkan antarmuka eksternal yang dilaporkan beserta kedua keluarga IP dan kecepatan tautan. Pada peer yang telah diperbarui, laju (*rate*) menggabungkan antarmuka eksternal aktif setelah sampel tersedia. Peer yang lebih lama melaporkan cakupan pengambilan sampel jaringan aslinya.

Cuplikan parsial menyebutkan setiap pengumpul yang hilang dan alasannya. Peer yang tidak tersedia menyimpan observasi terakhirnya sendiri dengan peringatan. Mengganti host akan menghapus pembacaan sebelumnya. Cuplikan yang berusia lebih dari 15 detik ditandai usang. Jam jarak jauh yang maju lebih dari 15 detik dilaporkan secara terpisah. CLI dan agen dapat memperoleh cuplikan yang sama dengan `omnitron --json system --node <id>`.

### Pembuat Dasbor {#dashboard-builder}

Buka `/dashboard-builder`, pilih dasbor, lalu pilih **Edit layout**. **Add panel** memungkinkan Anda memilih jumlah aplikasi dan total sumber daya, riwayat CPU atau memori yang tersimpan, kegagalan dan restart, runtime controller, atau alert yang sedang aktif. Atur judul, lebar, dan nama aplikasi persis yang bersifat opsional. Panel aplikasi mengikuti proyek dan stack yang dipilih. Panel controller mengidentifikasi cakupannya secara eksplisit.

Gunakan opsi panel untuk mengeditnya, memindahkannya ke posisi lebih awal atau lebih akhir (termasuk pemindahan langsung lewat keyboard dengan perlindungan konflik terhadap pengeditan tata letak secara bersamaan), atau menghapusnya. Tindakan ini dapat dilakukan dari keyboard. Kartu akan disusun ulang menjadi satu kolom pada layar sempit. Tindakan **Data** pada grafik membuka observasi persis di baliknya. Grafik historis menggunakan sampel yang tersimpan beserta timestamp aslinya. Sampel yang hilang akan menyisakan celah. Sumber yang tidak tersedia atau izin yang tidak dimiliki akan ditampilkan pada panel yang terdampak. Permintaan alert yang gagal tidak dapat berubah menjadi hitungan nol.

Saat **Live** dijeda, memilih sumber data atau rentang riwayat lain akan membacanya satu kali. **Refresh** meminta observasi lain.

**Dashboard options → Settings** mengubah nama, interval refresh, dan rentang riwayat. **New dashboard** memulai papan kosong. **Duplicate** membuat tata letak independen. **Export layout** dan **Import layout** mentransfer JSON berversi antar browser. Impor memvalidasi tata letak dan membuat dasbor terpisah. Pengeditan tata letak disimpan di browser ini. Jika penyimpanan menolak penulisan, ekspor tata letak sesi sebelum menutup. Dokumen tersebut berisi definisi panel dan filter. Pengukuran dan izin berasal dari Console penerima.

### Pengaturan {#settings}

`/settings` menggunakan empat tab Prism untuk akun yang masuk dan preferensi
alert lokal browser:

- **General** — menampilkan profil akun saat ini (nama pengguna, nama tampilan,
  peran, ID pengguna) bersama kartu **Backend runtime** (`BackendRuntimeCard`).
- **Security** — perubahan kata sandi mandiri yang divalidasi di sisi klien dengan
  `consolePasswordError` sebelum memanggil `OmnitronAuth.changePassword`.
- **Sessions** — mencantumkan sesi aktif dari `OmnitronAuth.getActiveSessions`,
  menandai sesi `current`, mencabut masing-masing sesi selain sesi saat ini melalui
  `OmnitronAuth.signOut`, dan menyediakan **Revoke All Others** bila ada lebih dari satu
  sesi lain yang aktif.
- **Notifications** — tombol aktif/nonaktif lokal browser (`localStorage`) untuk notifikasi
  desktop (meminta izin `Notification` browser saat diaktifkan), alert suara,
  dan ambang batas tingkat keparahan minimum (`ALERT_SEVERITIES`: `info`,
  `warning`, `critical`).

Pemilihan tema (**Light**, **Dark**, **Use system theme**) berada di menu
**Account** pada header, bukan di tab Settings terpisah.

## Alur autentikasi {#auth-flow}

```mermaid
sequenceDiagram
  participant U as User
  participant W as Webapp
  participant D as Daemon
  participant A as OmnitronAuth

  U->>W: visit /
  W->>W: AuthGuard checks token
  alt no token
    W->>U: redirect to /auth/sign-in
    U->>W: enter credentials
    W->>D: HTTP POST /netron/...
    D->>A: signIn(credentials)
    A-->>D: { token, sessionId, roles }
    D-->>W: response
    W->>W: store token<br/>redirect to /
  end
  W->>D: every subsequent call carries Authorization: Bearer ...
  D->>A: validateToken(token)
  A-->>D: claims | reject
```

Token akses disimpan di `sessionStorage` di bawah kunci
`omnitron_token` (melalui `SessionTokenStorage` milik Prism). Keluar (logout)
akan menghapusnya dan memanggil `OmnitronAuth.signOut({ sessionId })`. Metode
`signIn`, `validateToken`, `validateSession`, `refreshSession`, dan `signOut` mendeklarasikan akses transport anonim. ID sesi tetap menjadi kredensial bearer; sign-out yang terautentikasi juga memeriksa kepemilikan.

## RBAC di UI {#rbac-in-the-ui}

Webapp menggunakan tiga peran manusia daemon (`viewer`, `operator`, `admin`) melalui `OmnitronAccess.describe()`. Responsnya dibangun dari dekorator RPC dan aturan otorisasi yang aktif. Tidak ada matriks peran yang dikelola secara terpisah di browser.

| Area | Perilaku |
| --- | --- |
| Navigasi dan halaman terproteksi | Hanya tampil jika metode baca pendukungnya diberikan izin (`/audit` memerlukan `OmnitronAudit.available` dan `OmnitronAudit.list`; `/pipelines` proyek memerlukan `OmnitronPipelines.listWorkspace`; `/backups` memerlukan salah satu izin baca `OmnitronBackups`) |
| Kontrol mutasi dan dialog | Disembunyikan jika kapabilitas RPC terkait tidak ada |
| Access | Menampilkan izin metode akun saat ini; kontrol akun administrator memerlukan izinnya sendiri |
| Workspace SSH | Khusus administrator, dengan pemeriksaan sesi aktif dan kepemilikan pada setiap operasi |
| Settings | Preferensi akun/sesi saat ini dan perubahan kata sandi |

`useAccess()` dan `Can` mengonsumsi kapabilitas `service.method` bertipe; `AccessBoundary` menggunakan entri autentikasi khusus guard milik Prism. Verifikasi yang hilang atau gagal tidak memberikan izin apa pun. Daemon menegakkan setiap permintaan secara independen. Lihat [Akses Console](./access.md) untuk batasan dan titik ekstensi.

## Alur event real-time {#real-time-event-flow}

Webapp menggunakan `OmnitronEvents` untuk pembaruan langsung:

```mermaid
sequenceDiagram
  participant W as Webapp
  participant E as OmnitronEvents
  participant D as Daemon internals

  W->>E: subscribe({ channels: ['app.status', 'metric.tick', 'alert.fired'] })
  E-->>W: subscriberId
  loop while connected
    D->>E: pushEvent('app.status', { name: 'api', status: 'online' })
    E-->>W: push to socket
    W->>W: update the zustand realtime store
  end
  Note over W: last consumer unmounts or sign-out
  W->>E: unsubscribe(subscriberId)
```

Console menggunakan dua transport untuk satu Netron API. Pemanggilan bertipe seperti `OmnitronLogs.queryLogs` dan `OmnitronNodes.getKernelRollout` menggunakan transport HTTP di bawah `/netron/`. Push event menggunakan transport WebSocket di `/ws`. Browser mengautentikasi peer Netron miliknya dan berlangganan melalui `OmnitronEvents`.

Webapp berlangganan melalui satu `DaemonWsClient`
(`src/netron/ws-client.ts`) yang memasok data ke store real-time bersama.
Bilah status mempertahankan langganan selama berada di Console yang terautentikasi,
termasuk saat masuk langsung ke Access, Files, atau Terminal. Langganan halaman berbagi
koneksi yang sama; meninggalkan suatu halaman tidak memutus koneksi bilah status.

**Live** berarti autentikasi dan langganan event keduanya telah berhasil.
**Polling** berarti push tidak tersedia dan polling terbatas menyediakan pembaruan.
Melepas konsumen terakhir akan langsung mereset status koneksi; halaman yang
sebelumnya terhubung tidak dapat meninggalkan indikator Live yang basi. Sign-out dan sesi
yang dicabut akan menutup langganannya. Aturan ini berlaku untuk setiap peran yang memiliki otorisasi.

## Mode build / jalankan {#build--run-modes}

### Mode dev {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

Klien RPC menggunakan `baseUrl` relatif, sehingga server dev Vite
melakukan proxy ke daemon untuknya (lihat `vite.config.ts`): `/netron/*` →
`http://localhost:9801` (HTTP daemon) dan `/ws` → transport WebSocket Netron
milik daemon pada `:9802`. Daemon harus sudah
berjalan (`omnitron up`).

Server dev sengaja ditempatkan di `9810`, di luar rentang `9800`–`9803`.
Sebelumnya server ini meminta `9802` — port WebSocket daemon — sehingga tidak
dapat dimulai saat daemon yang menjadi tujuannya sedang berjalan,
dan proxy `/ws` miliknya sendiri mengarah kembali ke dirinya sendiri. Masuklah dengan akun yang sama dengan yang Anda gunakan pada
build produksi — migrasi `001_initial_schema` membuat satu pengguna awal (seed)
`admin` dengan kata sandi `admin` saat daemon pertama kali dijalankan, dan
kata sandi tersebut harus diubah melalui Settings → Security sebelum paparan eksternal. Startup Console kembali ke loopback selama kredensial awal ini masih digunakan. Master menolak pendaftaran TCP/HTTP/WebSocket publik hingga pemeriksaan kredensial memastikan kredensial awal tersebut tidak lagi diterima; pemeriksaan yang tidak tersedia juga menolak publikasi.

### Build produksi {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Bundel hasil kompilasi ditempatkan di `webapp/dist/`. Bundel ini **tidak** disajikan
secara langsung oleh daemon — `omnitron webapp start` meluncurkan kontainer
`omnitron-nginx` yang me-mount `dist/`, menyajikannya di
`:9800`, serta melakukan reverse-proxy `/netron/*` ke listener HTTP daemon
(`:9801`) dan `/ws` ke transport WebSocket miliknya (`:9802`).

Kontainer nginx yang sedang berjalan dapat membaca direktori ini secara langsung. Untuk validasi
saat Console sedang melayani trafik, gunakan [build terisolasi](#publishing-console-updates)
dari root repositori Omni. Direktori output harus baru.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Aktifkan backend dan frontend bersama-sama saat suatu perubahan menambahkan layanan RPC.
`OmnitronAccess` dan `OmnitronTerminal` didaftarkan saat startup master;
menyalin aset browser saja tidak dapat mengaktifkannya. Rencanakan restart daemon di sekitar
beban kerja yang diawasi, verifikasi layanan baru melalui CLI, lalu alihkan
aset yang disajikan. Simpan frontend sebelumnya agar tersedia untuk rollback.

Sebelum restart, catat status setiap aplikasi dan status child-process,
bukan hanya total jumlah online agregat. Periksa bahwa executable native masih ada,
bahwa grafik dependensi terinstal me-resolve instance Titan yang dimaksud, dan
bahwa pemeriksaan runtime immutable lolos. Proses yang berjalan lama dapat tetap sehat
meskipun dependensinya di disk telah menjadi tidak kompatibel dengan startup baru.

Pertahankan backend, frontend, konfigurasi, snapshot basis data yang konsisten,
lockfile, dan artefak dependensi aktual sebelumnya. Revisi sumber atau
manifes hash saja tidak dapat merekonstruksi runtime yang tertaut pengembangan dan tidak diarsipkan.
Jangan mengganti hash integritas lama milik eksperimen untuk menerima dependensi baru;
daftarkan kelanjutan yang terpisah dan pertahankan hasil sebelumnya.

Setelah aktivasi, verifikasi izin efektif dengan `omnitron access show`,
bandingkan setiap proses yang sebelumnya berjalan dengan baseline, dan periksa kesehatan
aplikasi selain status proses. Uji tampilan admin, operator, dan viewer,
pencabutan sesi, serta koneksi SSH yang diverifikasi secara independen. Verifikasi bahwa
perubahan trust dan event siklus hidup terminal muncul di Audit. Hapus akun uji
sementara dan tutup shell uji setelah verifikasi.

### Buka webapp {#open-the-webapp}

| Perintah | Efek |
| -------- | ---- |
| `omnitron webapp build` | Mengompilasi bundel (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Memulai kontainer `omnitron-nginx` yang menyajikan statis + gateway (`-f`/`--force` membuatnya ulang) |
| `omnitron webapp stop` | Menghentikan dan menghapus kontainer nginx |
| `omnitron webapp status` | Melaporkan apakah kontainer console sedang berjalan / sehat |
| `omnitron webapp open` | Membuka webapp yang sedang berjalan di browser sistem (memulainya terlebih dahulu jika berhenti) |

Semua perintah siklus hidup Console mendukung `--json` dengan satu hasil terstruktur dan
tanpa prosa progres. Tindak lanjut yang gagal setelah startup berhasil dilaporkan sebagai
`outcome: "applied"`, alih-alih menyiratkan bahwa Console dihentikan lagi.
Gunakan `omnitron --json webapp status` untuk memeriksa status kontainer yang teramati;
lihat [Output CLI dan hasil siklus hidup](./cli.md#webapp-console-ui).


## Pengalih proyek {#project-switcher}

Header menampilkan workspace yang dinamai oleh URL saat ini. Gunakan menu workspace untuk mengunjungi kembali suatu proyek. Membuka tautan ke proyek lain akan membawa Anda ke pemilik sumber daya tersebut, bahkan di tab baru. Tombol Back pada browser mengembalikan ke alamat sebelumnya beserta filter stack-nya.

## Data kosong dan tidak tersedia {#empty--error-states}

Inventaris yang selesai dengan nol entri menampilkan status kosong. Kegagalan baca
awal menampilkan error-nya dan tindakan coba lagi. Ketika refresh gagal setelah
keberhasilan sebelumnya, halaman yang mempertahankan observasi terakhir menandainya sebagai basi (stale).
Penolakan akses menghapus pembacaan terproteksi pada tampilan yang terdampak. Respons terlambat
dari tampilan sebelumnya tidak dapat mengisinya kembali. Periksa workspace
dan izin saat ini sebelum mencoba lagi.

## Karakteristik performa {#performance-characteristics}

- **Code-splitting** — setiap halaman menggunakan `React.lazy`.
- **HMR** — Vite + SWC; instan di dev.
- **Polling + push** — halaman melakukan polling ke daemon pada suatu interval dan
  store real-time `zustand` bersama menerapkan event yang di-push; tanpa
  lapisan cache TanStack/React Query.
- **WebSocket** untuk pelanggan `OmnitronEvents` — satu
  soket `DaemonWsClient` per tab.

## Menambahkan halaman baru {#adding-a-new-page}

1. Letakkan halaman di bawah `src/pages/` dan daftarkan rute lazy-nya di `src/routes/index.tsx`.
2. Deklarasikan cakupan sistem atau proyek halaman tersebut, izin RPC yang diperlukan, serta dukungan filter stack di `src/routes/navigation.tsx`. Sidebar, command palette, dan route guard membaca definisi yang sama. Gunakan pembuat URL workspace bersama untuk tautan ke sumber daya.
3. Baca melalui layanan Netron bertipe di `src/netron/client.ts`. Gunakan kembali inventaris bersama untuk data proyek dan `usePolledResource` untuk pembacaan yang di-refresh secara independen.
4. Uji masuk langsung, perubahan workspace, dan peran dengan hak akses paling minimal yang dapat menggunakan halaman tersebut.

## Anti-pola {#anti-patterns}

- **Menyimpan rahasia di `localStorage`.** Gunakan hanya untuk token autentikasi;
  untuk rahasia yang sebenarnya, `OmnitronSecrets` milik daemon adalah tempat yang
  tepat.
- **Melakukan polling alih-alih berlangganan.** Ketika `OmnitronEvents`
  sudah memancarkan perubahannya, gunakan itu — menghemat banyak
  roundtrip RPC ke daemon.
- **Melewati `AuthGuard`.** Setiap rute terproteksi harus berada
  di bawah pembungkus `<AuthGuard>`; pemeriksaan autentikasi ad-hoc per halaman
  mudah menyimpang.
- **Memanggil daemon secara langsung dengan `fetch`.** Gunakan proxy layanan
  bertipe dari `src/netron/client.ts` — proxy tersebut membawa
  token bearer dan memberi Anda tipe end-to-end dari DTO daemon.

## Administrasi SSH dan peran {#ssh-and-role-administration}

[Ruang kerja SSH](./terminal.md) menyediakan tab terminal independen, tampilan terbagi, pencarian, tinjauan tempel, serta siklus hidup CLI/backend bersama melalui Xec. Ruang kerja ini dimuat secara malas (*lazy-loaded*) dan tetap terpasang di seluruh navigasi setelah penggunaan pertama.

[Akses](./access.md) menampilkan kebijakan daemon yang sedang berjalan kepada setiap peran manusia. Administrator dapat membuat akun, mengubah peran, dan mencabut sesi. Perubahan akun beserta baris auditnya dilakukan commit secara bersamaan; kueri direktori akun tidak pernah mengembalikan hash kata sandi maupun rahasia faktor kedua.

## Navigasi ringkas dan pengguliran {#compact-navigation-and-scrolling}

Halaman Console menggunakan satu jalur breadcrumb untuk lokasi dan navigasi. Heading level satu tersembunyi dan judul tab peramban mempertahankan nama halaman demi aksesibilitas. Crumb induk menggunakan perutean sisi klien, sehingga navigasi antarbagian tetap mempertahankan ruang kerja yang terpasang beserta sesi SSH-nya. Aksi halaman tetap berada di samping jalur tersebut; heading konten tetap mengidentifikasi kartu dan subbagian.

Item bilah sisi yang aktif mengidentifikasi bagian yang memiliki sumber daya yang sedang dibuka. Breadcrumb induk menautkan ke inventaris yang dapat dibaca oleh operator. Tombol Kembali (*Back*) peramban memulihkan halaman perujuk dengan ruang kerja dan filter asalnya.

Shell aplikasi menempati viewport yang tersedia. Header, navigasi, dan bilah statusnya tetap berada di dalam jendela, sementara halaman biasa menggulir di area utama. Panel SSH dan kanvas topologi memiliki pengguliran internalnya sendiri. Bilah status secara bertahap menyembunyikan detail sekunder pada layar sempit sambil tetap mempertahankan status koneksi dan kesehatan aplikasi. Token tema Prism menyediakan warna latar belakang terminal, teks, kursor, dan seleksi.


### Umpan balik untuk operasi {#feedback-for-operations}

Pekerjaan yang dipicu pengguna merespons segera di titik aksinya. `OperationStatus` bersama milik Console menampilkan nama operasi, konteks yang relevan, dan waktu tunggu yang telah berlalu; tombol pemuatan MUI mencegah pengiriman berulang. Setelah sepuluh detik, status secara eksplisit menyatakan bahwa ia masih menunggu konfirmasi. Ini adalah indikator tunggu, bukan estimasi progres. Pembaca layar menerima status operasi tanpa pembaruan suara setiap detik; preferensi pengurangan gerakan (*reduced-motion*) juga dihormati.

Koneksi/penutupan SSH, pembukaan dan penyimpanan berkas, kontrol transfer, perubahan akun dan peran, impor stack, pembacaan/perencanaan/perubahan topologi, penyimpanan definisi otomatisasi, pembersihan rilis, dan penyegaran node manual menggunakan umpan balik ini. Kesalahan tetap berada di dialog atau ruang kerja tempat operasi diminta. Mutasi tidak dicoba ulang secara otomatis. Batas waktu permintaan (*timeout*) tidak boleh digambarkan sebagai bukti bahwa operasi jarak jauh gagal atau dibatalkan.

Selama penyegaran latar belakang, tampilan terotorisasi saat ini dapat mempertahankan pembacaan terakhir yang berhasil. Penyegaran eksplisit menampilkan status tunggunya sendiri. Transfer menyimpan progres byte/berkas dari daemon; unggahan yang menunggu publikasi tidak berarti selesai hanya karena seluruh byte telah dikirimkan.

Kontrak desain untuk setiap aksi baru tetap sama: pengakuan langsung, status tunggu yang jujur, hasil yang terkonfirmasi atau kegagalan yang dapat ditindaklanjuti, serta detail sesuai permintaan. Pertahankan umpan balik utama di samping kontrol pemicu; hindari banner dan dialog duplikat. Penyelesaian yang tidak diketahui merupakan status tersendiri, bukan keberhasilan atau persentase yang dibuat-buat. Fokus papan ketik dan pengumuman status yang aksesibel merupakan bagian dari aksi, bukan mode interaksi tambahan.

CLI dan agen harus menerima kategori hasil dan ID diagnostik yang sama seperti Console. Dalam HTTP RPC, kode kesalahan numerik yang stabil membedakan akses ditolak (403), identitas hilang (401), konflik (409), dan otoritas tidak tersedia (503). Baik spinner maupun string kesalahan berbahasa Inggris bukanlah kontrak otomatisasi.

### Membaca peristiwa log yang diperluas {#reading-an-expanded-log-event}

Peristiwa yang diperluas melanjutkan baris yang dipilih pada satu permukaan, dengan aksen level yang sempit dan konteks yang sejajar yang dipisahkan oleh pembatas tipis. Pesan multibaris mempertahankan pemisah baris dan token panjang membungkus di dalam viewport. Pada jendela sempit, pesan berpindah ke bawah waktu, aplikasi, dan levelnya, serta bidang metadata tersusun bertumpuk.

Menekan **Enter** atau **Space** pada baris akan memperluasnya. **Escape** menciutkan peristiwa dan mengembalikan fokus ke tombol pembuka (*disclosure*). Bidang aplikasi, waktu peristiwa dan penangkapan, aliran sumber, trace, dan label tetap terbaca tanpa perlu membuka kartu JSON. **Raw event** menampilkan catatan asli secara lengkap, termasuk urutan penangkapan dan metadata penerimaan. **Copy JSON** menyalin catatan tersebut dan melaporkan kegagalan papan klip dengan alternatif teks yang dapat dipilih.

### Tabel, filter, dan overlay {#tables-filters-and-overlays}

`Table` dan `AdminDataTable` bersama milik Prism menampung pengguliran horizontal di dalam `TableViewport`. Fokuskan wilayah tabel bernama untuk menggulir dengan papan ketik; baris dengan `onRowClick` juga menerima Enter dan Space tanpa mencegat tautan atau tombol bersarang. Paginasi tetap berada di luar baris yang menggulir dan menyesuaikan susunannya saat kontainernya sempit. `maxHeight` membatasi baris, bukan paginasi. Console memberi tabel operasional yang lebar ukuran lebar minimum yang terbaca alih-alih memadatkan kolomnya ke dalam jendela.

Audit adalah riwayat aksi bidang kontrol (*control-plane*) khusus administrator di seluruh proyek; pemilih ruang kerja tidak mempersempit cakupannya. Filter sumber daya, aksi, dan aktor bersifat eksplisit. Setiap baris menampilkan stempel waktu ringkas, aksi, hasil, dan aktor. Perluas baris dengan klik, Enter, atau Space untuk membaca waktu persis, sumber daya, asal, dan detail terstruktur melalui perender bidang yang sama seperti log aplikasi. Escape menciutkan detail. Pengenal yang panjang membungkus di dalam baris.

Lencana aktor mempertahankan perbedaan antara **Local client** (`omnitron-local`, CLI, atau MCP yang diterima melalui soket Unix privat), **System** (aksi daemon itu sendiri), **Service** (prinsipal bidang kontrol lain), dan **User** (akun Console). Identitas lengkap yang tersimpan tetap tersedia di detail; lencana tidak mengarang nama pengguna atau menggabungkan prinsipal yang berbeda.

**Load older** membekukan halaman yang terlihat dan mengikuti ID entri terakhir. Server mengurutkan stempel waktu yang sama berdasarkan ID dan membandingkan stempel waktu di dalam PostgreSQL, sehingga presisi stempel waktu JavaScript yang lebih rendah tidak dapat melewatkan catatan. **Resume** atau **Refresh** kembali ke halaman terbaru. Kursor yang terhapus memerlukan penyegaran; riwayat yang tidak tersedia tidak ditampilkan sebagai jejak kosong yang sehat. Detail terstruktur dibatasi ukurannya dan kredensial disunting baik saat penulisan maupun pembacaan, termasuk larik bersarang dari catatan yang lebih lama. Penanda `[object]` historis tidak dapat memulihkan informasi yang tidak pernah disimpan.

Akses menggunakan menu aksi akun yang ringkas, referensi peran yang dapat diciutkan, serta pencarian izin yang dapat dibersihkan dengan status tanpa kecocokan yang eksplisit. Izin tetap berasal dari daemon; penataan ulang visual tidak mengubah kebijakan.

Formulir dan menu mewarisi penimpaan MUI milik Prism. Dialog mengisi viewport kecil menggunakan `100dvh`; kontennya dapat digulir sementara tombol aksi tetap terjangkau. Label menu yang panjang membungkus, pasangan formulir bertumpuk pada jendela kecil, dan aksi akun sekunder mengembalikan fokus papan ketik ke pemicunya saat ditutup. Buka dialog konfirmasi untuk meninjau operasi; sekadar membuka menu atau formulir tidak akan menjalankannya.

Pemilihan ruang kerja menggunakan menu MUI dan jarak Prism yang sama seperti aksi baris, kontrol Select, dan menu konteks. Grup menu memiliki jarak pembatas yang simetris, dan menu menggulir di dalam viewport sebagai satu wilayah papan ketik tunggal. Tombol panah berpindah antar-item; Home/End mencapai ujung-ujungnya. **Add project** membuka formulir pendaftaran yang sudah ada dan hanya ditawarkan dengan `OmnitronProject.addProject`; membuka formulir tidak mendaftarkan apa pun.

Jalankan seluruh pengujian Console dengan `pnpm --dir apps/omnitron/webapp test`. Perintah ini mencakup pengujian `test/webapp` maupun pengujian `webapp/src` yang terkolokasi menggunakan alias yang sama dengan rangkaian paket, termasuk titik koneksi node topologi yang sebenarnya.

Console meneruskan `omnitronTheme` bersama dari Prism ke `PrismProvider`. Tema ini menyediakan permukaan terang dan gelap, geometri komponen, serta status interaksi.

## Ruang kerja otomatisasi {#automation-workspace}

Administrator menggunakan **Pipelines** untuk menyunting dependensi tugas, memilih target eksekusi, dan meninjau definisi persis sebelum memulai eksekusi. Buka eksekusi yang tercatat untuk memeriksa langkah-langkah dan keluarannya. [Eksekusi dan pemulihan pipeline](./automation.md)

**Flows** menghubungkan sumber, keputusan, dan keluaran. Seorang administrator dapat menguji contoh peristiwa dan memeriksa efek yang diusulkan sebelum mengaktifkan graf di ruang kerja yang dipilih. [Membangun alur peristiwa](./flows.md)

**Agent Studio** menghubungkan operator dengan tim melalui konektor langganan lokal. Di ruang kerja sistem, sesi wawancara dapat merekomendasikan pemula proyek (*project starter*). Di ruang kerja proyek, percakapan merupakan milik proyek tersebut dan dapat dibatasi pada satu stack. Operator meninjau proposal yang diajukan. Pembuatan berkas dan penerapan (*deployment*) menggunakan izin serta proses peninjauan dari masing-masing layanannya. [Coba Agent Studio](./studio.md#try-agent-studio)

## Konfigurasi pantauan {#watch-configuration}

Mengaktifkan kembali pemantauan (*watch*) menggunakan konfigurasi boot atau muat ulang terakhir yang diterima daemon, termasuk konfigurasi yang dipilih dari proyek terdaftar. Fitur ini tidak menemukan ulang konfigurasi yang tidak terkait dari direktori kerja pemanggil. Pemantau build untuk aplikasi terdaftar muncul dalam status pemantauan yang sama dengan pemantau berkas klasik.

Pembacaan definisi, build awal, dan build ulang pemantauan menyelesaikan label sumber kompilator dan diagnostik secara relatif terhadap entri sumber. Proses ini tidak bergantung pada direktori kerja proses pengendali. Sumber paket ruang kerja dikompilasi di bawah kebijakan resolusi yang sama; paket yang terpasang mempertahankan identitas dependensi runtime-nya.


## Ruang kerja berkas {#file-workspace}

[Berkas](./files.md) menyediakan dua lokasi node bertab yang independen, penyuntingan teks dengan pemeriksaan versi, dan penyalinan lintas-node yang tahan lama. Tab Prism dan viewport tabel berbagi shell Console; CodeMirror hanya dimuat saat dokumen dibuka. Jendela sempit mempertahankan kedua panel di balik sakelar A/B. Ekspor bawaannya adalah `/`, yang dibatasi oleh otorisasi administrator dan akun OS daemon; konfigurasi node dapat membatasi root, menjadikannya hanya-baca, atau menonaktifkan akses. Memilih satu direktori menampilkan mode arsip berkas (*archive-file*) dan kemas-dan-pulihkan (*pack-and-restore*) secara eksplisit, dengan format yang diperiksa pada node yang dipilih. Progres transfer membedakan snapshot, pengodean, byte jaringan, pemulihan, dan publikasi yang belum lengkap; kegagalan pembersihan mempertahankan aksi coba ulang khusus.


## Kontrak API bersama {#shared-api-contracts}

Console dan CLI berbagi kontrak komunikasi (*wire contracts*) yang diekspor oleh `@omnitron-dev/omnitron/dto/services`. Cakupan cadangan, kueri audit, kesehatan node, progres rollout, dan progres build rilis dideklarasikan dalam lapisan DTO bersama; implementasi daemon menggunakan definisi yang sama. Ekspor tipe layanan yang ada tetap tersedia demi kompatibilitas. Pemeriksaan tipe Console tidak memuat implementasi daemon, basis data, maupun layanan, dan sebuah pengujian regresi graf kompilator menegakkan batas tersebut.

## Memublikasikan pembaruan Console {#publishing-console-updates}

Dari checkout sumber, `pnpm --filter @omnitron/console build` melakukan pemeriksaan tipe dan
membangun ke dalam direktori sementara sebelum memublikasikan. `omnitron webapp build`
menggunakan jalur yang sama. Perintah ini tidak pernah membiarkan Vite mengosongkan direktori yang sedang disajikan oleh nginx.

Aset yang di-hash dimasukkan sebelum HTML baru digantikan secara atomik, sementara
direktori yang terpasang tetap berada di tempatnya. URL yang sudah ada tidak dapat mengubah byte-nya.
Publisher menyimpan setidaknya tiga generasi dan masa tenggang tujuh hari;
pembersihan hanya menghapus file yang tercatat di buku besar publikasinya yang byte-nya
tidak berubah. Pembersihan tidak pernah memangkas file yang tidak terkait. Buku besar dan kunci penulis
eksklusif berada di samping `dist`, di luar root web. Publisher yang dimatikan secara paksa meninggalkan kunci
dengan PID-nya untuk inspeksi; pastikan proses tersebut telah berhenti sebelum menghapusnya.

Runtime freezer menolak paket yang berisi direktori `webapp` tanpa
`webapp/dist/index.html`. Sertakan Console hasil pra-build yang lengkap sebelum melakukan pembekuan;
paket yang memang sengaja bersifat *headless* menghilangkan `webapp` sepenuhnya. Jangan pernah mengubah
runtime yang telah disegel untuk menambahkan aset yang hilang: siapkan artefak yang lengkap, verifikasi, lalu
aktifkan melalui alur kerja [serah terima backend](./backend-handoff.md) dan
rekonsiliasi kontainer Console dengan `omnitron webapp start`.

Hanya respons aset yang berhasil yang di-cache: URL yang di-hash berdasarkan konten bersifat *immutable*;
aset yang tidak di-hash memerlukan revalidasi setelah satu jam. Respons yang gagal, termasuk
chunk yang hilang (404), menggunakan `Cache-Control: no-store`. Hal ini mencegah file yang hilang
sementara membuat browser tetap berada pada rute yang gagal setelah pemulihan. Browser
yang meng-cache kegagalan semacam itu dari versi lama mungkin memerlukan *hard reload*.

Tab yang terbuka tetap mempertahankan build yang sudah dimuat. Console membandingkan ID build-nya dengan
versi di `/console-version.json` menggunakan
[pemantau pembaruan Prism](../frontend/prism/components.md#update-notices).
Dua pemberitahuan menawarkan **Reload** karena alasan yang berbeda.

- **Console update available.** Server melaporkan ID build yang berbeda.
- **This page could not load.** Sebuah sumber daya gagal dimuat. Periksa
  koneksi sebelum berasumsi bahwa build baru tersedia.

Rute yang gagal tetap mempertahankan editor dan terminal yang terbuka dalam kondisi terpasang. Simpan draf Anda
dan periksa operasi yang tertunda sebelum memilih **Reload**. Penjaga perubahan yang belum disimpan pada
editor file juga berlaku untuk muat ulang eksplisit. Console
tidak me-refresh halaman atau mengulangi perintah secara otomatis.

Dari root sumber Omni, gunakan `pnpm exec xec build-console --out-dir`
dengan tujuan baru untuk memeriksa, mem-bundle, dan memberi stempel pada kandidat. Untuk memublikasikan
dari checkout yang telah ditinjau, jalankan perintah berikut. Perintah ini melakukan build ulang
dan memperbarui `webapp/dist` pada checkout tersebut.

```bash
pnpm exec xec build-console
```

Simpan checkout yang telah ditinjau sebelumnya, kunci, dan aset untuk pemulihan. Pembaruan khusus Console tidak me-restart
daemon, aplikasi, atau worker eksperimen. Memperbarui kode backend tetap menjadi
[operasi pemeliharaan daemon](./daemon.md#updating-a-source-runtime) yang terpisah.

Console mengonfigurasi mesin bagan yang digunakan oleh Prism dengan renderer garis/area dan batang,
legenda, interaksi keyboard, toolbar, ekspor, dan anotasi.
Konsumen Prism lainnya tetap menggunakan mesin bawaannya. Tambahkan impor bagan lebih lanjut di
`src/charts.ts` milik Console saat memperkenalkan jenis bagan lain. Chunk MUI/Emotion
mempertahankan urutan inisialisasi sumber; uji aplikasi hasil build di browser setelah
mengubah aturan *chunking*, jangan hanya mengandalkan kode keluar bundler yang berhasil.

Rangkaian uji regresi publisher mencakup penggantian HTML yang terinterupsi, aset
tab terbuka yang ada, konflik URL immutable, dan retensi terbatas. Jalankan dengan
`pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Cakupan historis dalam diagnostik node {#historical-coverage-in-node-diagnostics}

Pembacaan replikasi memisahkan antrean saat ini yang sehat dari cakupan sebelum
adanya tanda terima tahan lama (*durable receipts*). Perluas **History before receipts · coverage and gaps**
untuk setiap rentang sumber yang diaudit, baris yang diperiksa/diharapkan, catatan yang ada dan yang dipulihkan,
waktu verifikasi, presisi yang dipertahankan, dan riwayat sebelumnya yang tidak tersedia.
Bagian ini menggunakan bukti yang sama dengan `omnitron node check`; lihat
[prosedur pemulihan](./cluster.md#history-before-delivery-receipts).

Ketika pemulihan yang telah ditinjau menutup celah yang diketahui, pengungkapan tersebut menampilkan penjelasannya,
waktu verifikasi, dan sumber bukti terpisah. Audit asli tetap tersedia;
tidak ada peringatan yang belum terselesaikan yang dihapus hanya karena pembacaan antrean saat ini berhasil.


### Tail log langsung dan riwayat lengkap {#live-log-tail-and-complete-history}

Kartu aplikasi dimulai dengan hingga 200 entri log. Dengan kursor,
tail langsung (*live tail*) melakukan polling pada interval dua detik dengan jendela terbatas hingga 50
peristiwa yang cocok per polling dan menyimpan hingga 2.000 baris di browser. Jendela yang penuh
ditandai secara eksplisit: lonjakan lalu lintas dapat melebihi apa yang ditampilkan oleh tail. Gunakan
rentang waktu historis dan paginasi untuk catatan basis data lengkap yang disimpan,
termasuk peristiwa yang datang terlambat dengan stempel waktu sumber yang lebih awal. Indikator penangkapan/jurnal
dan pengakuan basis data menggambarkan penyimpanan tahan lama secara independen dari
tampilan terbatas ini. Indikator ingesti yang sehat bukan berarti setiap
baris yang tersimpan sedang ditampilkan di layar saat ini.


### Rilis dan deployment saat ini {#releases-and-current-deployments}

Tampilan **Deployment state** pada Rilis dan detail stack menggabungkan inventaris
proyek yang ada dengan riwayat deployment. Tampilan ini menunjukkan jumlah aplikasi yang benar-benar
berjalan/terkonfigurasi pada setiap stack dan keterjangkauan node. Deployment terakhir yang tercatat
diberi tanggal dan ditautkan secara terpisah. Jumlah artefak yang tersimpan pada controller
menggunakan filter proyek yang dipilih. Membangun artefak tidak memulai sebuah stack.

**History: test** adalah label historis yang netral. **Git: no remote branch** menggambarkan
observasi kontrol sumber pada waktu build, bukan deployment lokal. Proses yang
tidak menyatakan rilisnya saat ini menampilkan **Current release not reported**. Pembacaan yang gagal
dan node yang tidak dapat dijangkau tetap berstatus tidak diketahui. Penyegaran inventaris menggunakan kembali penyimpanan
workspace bersama; mengubah proyek akan membuang jawaban yang terlambat datang dari workspace lama.

Tanda terima peluncuran yang terverifikasi muncul terpisah dari riwayat deployment, dengan cakupan per node
dan alasan konkret untuk bukti yang hilang atau bertentangan. **Inspect
installed files** memulai perbandingan baca-saja (*read-only*) secara eksplisit dengan arsip yang tersimpan.
Tindakan ini menampilkan progres dan memisahkan hasilnya yang berstempel waktu dari identitas peluncuran:
file terinstal yang dimodifikasi, rilis dasar yang ambigu, dan backend node yang tidak didukung
tidak menjadi rilis berjalan yang terverifikasi. Titik masuk yang cocok diberi label
sebagai pemeriksaan parsial, bukan integritas instalasi penuh.

`omnitron release status <project>` menggunakan model baca yang sama; tambahkan
`--inspect-installed` untuk perbandingan disk sesuai permintaan yang sama. Lihat
[Rilis dan verifikasi](./releases.md#understand-what-is-built-and-what-is-running)
untuk batasan bukti, JSON, dan kode keluar.

## Lihat juga {#see-also}

- [CLI](./cli.md) — permukaan operator yang sama dari terminal
- [Referensi layanan](./services-reference.md) — setiap RPC yang
  digunakan oleh webapp
- [Arsitektur](./architecture.md) — posisi webapp dalam sistem
- [Prism](../frontend/prism/index.md) — menyediakan
  klien RPC `@omnitron-dev/prism/netron` yang digunakan webapp, serta
  komponen UI pilihan (sebagian besar UI menggunakan MUI)
- [netron-browser](../frontend/netron/browser.md) — transport RPC
  browser yang mendasari klien netron milik Prism

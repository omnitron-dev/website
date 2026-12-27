---
sidebar_position: 11
id: "id/omnitron/console"
slug: "/id/docs/omnitron/console"
title: "Konsol web"
description: "Temukan aplikasi yang tepat, baca kesiapan dan metrik secara bersamaan, lalu bandingkan tampilan Console dengan pemeriksaan CLI baca-saja."
locale: "id"
canonicalId: "omnitron/console"
canonicalSha256: "8266a06527f4155c"
---

# Konsol web {#web-console}

Console membantu Anda menjawab dua pertanyaan berbeda. **Apakah proses sedang online?**
Periksa instance dan generasinya. **Apakah proses dapat melayani lalu lintas?** Periksa
pengecekan kesiapan aplikasi serta observasi terbarunya.

Pada instalasi yang Anda operasikan, jalankan `omnitron webapp status` terlebih dahulu. Saat
Console berjalan, buka URL pada laporan tersebut dan masuk. Pintasan
`omnitron webapp open` juga dapat memulai Console sementara jika sedang berhenti.
Gunakan perintah status untuk pemeriksaan baca-saja.

Panduan ini mengikuti [Console 0.4.40](https://github.com/omnitron-dev/omni/tree/v0.4.40/apps/omnitron/webapp).
Panduan ini menggunakan layanan Netron RPC yang sama seperti CLI. Workspace yang dipilih
dan izin Anda menentukan data serta tindakan yang tersedia.

## Membaca peringatan {#read-a-warning}

Tangkapan layar menggunakan data sampel dari build pratinjau Console.
Bandingkan stack, kesiapan, dan metrik. Pilih gambar untuk membukanya dalam ukuran penuh.

<ConsoleGuide hydrate="visible" locale="id" />

1. Di **Sample → staging → Overview**, bandingkan **Process** dan **Health**
   untuk `search`. Ketujuh aplikasi sedang online. Satu di antaranya melaporkan peringatan.
2. Buka **search → Overview**. Empat dari lima pengecekan lolos. Antrean indeks
   melaporkan 42 dokumen sedang menunggu, dengan yang paling lama masuk antrean 35 detik lalu.
3. Buka **Metrics**. Tiga permintaan mengembalikan 5xx sejak proses
   dimulai. Kartu latensi mencakup 60 detik dan grafik menampilkan lima
   menit. Anda tidak dapat menentukan waktu terjadinya galat hanya dari total tersebut.
4. Gunakan **View logs** pada ikhtisar aplikasi untuk memeriksa interval
   di sekitar peringatan. Periksa apakah antrean sedang
   berkurang sebelum Anda mempertimbangkan mulai ulang. Jumlahnya saja tidak dapat memberi tahu Anda
   apakah pengindeksan terhenti.

Untuk tampilan kedua dari stack yang sama, gunakan
[pembuat perintah baca-saja](./cli.md#inspect-one-stack) dengan proyek
`sample` dan stack `staging`. Jika salah satu nama berbeda dari target Anda
saat ini, beralihlah ke workspace yang sesuai terlebih dahulu.

### Peluncuran mana yang sedang saya baca? {#which-launch}

Di kartu aplikasi lokal, baca **Runtime → Generation** bersama
handle controller dan ID proses. Sebuah aplikasi dapat mempertahankan namanya di seluruh
mulai ulang. Periksa ketiga panel ini sebelum menarik kesimpulan.

| Panel | Cakupan pembacaan | Langkah selanjutnya |
| --- | --- | --- |
| **Overview** | Status proses dan kesiapan terpisah. Laporan dari generasi berbeda tidak dapat memverifikasi peluncuran ini. | Baca peringatan dan kegagalan terlebih dahulu. Jika laporan kedaluwarsa atau penyegaran gagal, periksa stempel waktu sebelum mengandalkan hasil sebelumnya. |
| **Logs** | Tail mengikuti handle aplikasi lokal. Ini dapat mencakup beberapa peluncuran. | Bandingkan waktu dengan peluncuran. Gunakan **Pause** untuk membaca jendela yang stabil dan **Refresh logs** untuk mengambil sekali. |
| **Metrics** | Agregat berlaku untuk handle lokal. Riwayat CPU dan memori memerlukan izin terpisah. | Pilih **History**, lalu **Data** untuk nilai terbaru, rata-rata, dan puncak. Tanda hubung berarti belum ada sampel saat ini. Angka nol berarti nol yang terukur. |

**View logs** memindahkan fokus ke tab Logs. Tandai URL aplikasi
dengan `?tab=logs` atau `?tab=metrics`. Teks pencarian tidak dimasukkan ke dalam URL.
Mengubah panel akan menghentikan pembacaan latar belakang panel sebelumnya.

## Cakupan workspace dan stack {#workspace-and-stack-scope}

**Omnitron** menampilkan controller dan proses lokalnya. **Projects** membuka registri. Pilih sebuah proyek untuk bekerja dengan stack, aplikasi, dan deployment-nya. Halaman seperti **Logs** dan **Topology** tersedia di kedua workspace dan menampilkan inventaris yang sesuai.

Sebagai contoh, misalkan proyek `reports` dan `billing` sama-sama menjalankan aplikasi bernama `api` di stack `dev`. Dari **Overview** sistem, buka baris `reports/dev/api`. Tujuannya adalah `/projects/reports/apps/dev/api`. Header mengidentifikasi proyek dan **Applications** aktif di bilah sisi. Dengan akses inventaris, breadcrumb induk membuka daftar aplikasi. Tautan yang dibagikan, tab baru, dan muat ulang semuanya mengidentifikasi aplikasi yang sama. Tombol Back pada browser mengembalikan Anda ke workspace asal.

Pilih **All stacks** untuk inventaris lengkap suatu proyek. Pilih sebuah stack untuk mempersempit daftar, misalnya `/projects/reports/apps?stack=dev`. Detail stack memiliki alamatnya sendiri, seperti `/projects/reports/stacks/dev`. Sebuah rilis termasuk dalam proyek build-nya dan dapat memiliki observasi dari beberapa stack. Memilih stack akan mempersempit observasi tersebut dan menetapkan target deployment awal.

Lencana workspace menghitung jumlah stack proyek tersebut. Footer merangkum cakupan saat ini. Di layar sempit, header hanya menampilkan nama stack saja. Buka pemilih untuk membaca nama yang panjang secara lengkap.

## Penempatan tindakan yang konsisten {#consistent-action-placement}

Kontrol kartu dan baris horizontal menempatkan penghapusan di tepi awal, dengan jarak
ekstra sebelum perintah biasa. Footer kartu mengelompokkan perintah biasa tersebut
bersama-sama di tepi akhir, dan grup akan turun baris pada layar sempit. Kontrol khusus ikon
mengidentifikasi tindakan dan sumber dayanya untuk teknologi asistif.

Menu luapan menggunakan komponen `RowActions` bersama: perintah biasa terlebih dahulu,
perintah destruktif terakhir di belakang pemisah. Navigasi keyboard mengikuti urutan
tersebut dan Escape kembali ke pemicunya. Dialog konfirmasi menempatkan Cancel
sebelum konfirmasi destruktif eksplisit. Pengurutan ulang kontrol tidak pernah menghapus
pemeriksaan peran, pembatasan kepemilikan, status nonaktif, atau langkah konfirmasi.

## Satu model keyboard {#one-keyboard-model}

Console menggunakan tiga tingkat fokus: **Console → wilayah workspace → kontrol**.
Cincin fokus yang terlihat menandai kontrol aktif; pemilihan file tidak bergantung pada
kursor. Palet perintah menggunakan navigasi terotorisasi yang sama seperti bilah sisi.
Perintah keyboard memanggil tindakan yang ada serta mempertahankan pemeriksaan izin,
dialog konfirmasi, dan status nonaktif.

| Cakupan | Tombol | Tindakan |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Temukan halaman atau perintah yang tersedia |
| Console | Ctrl/Cmd+/ | Buka panduan keyboard |
| Wilayah | F6 / Shift+F6 | Berpindah maju / mundur antara navigasi, alat, tabel, dan workspace |
| Tampilan saat ini | `/`, R | Fokuskan pencarian yang tersedia; segarkan tampilan saat ini |
| Kontrol | Tab / Shift+Tab | Berpindah antar kontrol; tombol panah mengoperasikan tab dan menu |
| Tabel | Up/Down, Home/End, Page Up/Down | Telusuri baris; Enter membuka, Space memilih, Escape kembali ke viewport |
| Daftar file | Tab / Shift+Tab | Masuk ke panel di daftar file-nya; beralih A/B, termasuk pada layar sempit |
| File | Escape | Beralih antara daftar file dan kontrolnya |
| Daftar file | Shift+Up/Down, Space, Ctrl/Cmd+A | Perluas pilihan, alihkan status pilih file, pilih entri yang dimuat |
| File | Enter, Left/Right, Alt+Left/Right | Buka, direktori induk/terpilih, riwayat direktori |
| File | Ctrl/Cmd+L | Sunting path saat ini |
| File | F2, F4, F5, Delete | Ganti nama, buka/sunting, salin ke panel lain, pindahkan ke tempat sampah |
| Log | Home | Lompat ke log terbaru yang ditampilkan |
| Topologi | 0, 1 | Sesuaikan grafik ke layar, pulihkan skala yang dapat dibaca |

Memasuki panel file dengan Tab dari bilah sisi, F6, atau fokus terprogram akan mendarat pada
daftar file-nya, sama seperti memilih baris dengan pointer. Tab kemudian beralih antara A/B.
Escape masuk ke alat panel, tempat navigasi Tab biasa tersedia; Escape
kembali ke daftar. Mengklik input atau pemilih secara sengaja mempertahankan perilaku
bawaannya. F6 berpindah antar wilayah workspace, tidak termasuk breadcrumb bersarang.
Tombol ini juga keluar dari input SSH; di dalam dialog editor, tombol ini memutar tab, alat,
dan dokumen dialog tersebut, tidak pernah ke kontrol latar belakang. Pintasan lain dan input teksnya tetap berada pada permukaan tersebut;
Console tidak mencegat perintah yang diketik, teks komposisi, atau event tombol yang sudah ditangani.
Dialog menangguhkan perintah latar belakang. Workspace Files atau SSH yang dipertahankan dan tersembunyi
tidak dapat menjalankan pintasan untuk halaman lain.

Palet perintah menggunakan `CommandPalette` dari Prism; perilaku tabel dan pencarian bersama
berasal dari `TableViewport` dan `SearchInput` milik Prism. Bagian Console baru harus menggunakan
primitif ini dan `data-keyboard-region` untuk wilayah yang bermakna. Tombol pencarian/penyegaran
yang ada dapat mengekspos `data-console-command`; workspace khusus
mendaftarkan tindakan konteks dengan `useConsoleActions`, yang hanya aktif saat terlihat.
Hindari memasang pendengar keydown global lain. Pertahankan callback setiap perintah
agar berbagi dengan kontrol pointer-nya, dan periksa ulang izin di batas RPC.

## Bukti dependensi dalam topologi {#dependency-evidence-in-topology}

Topologi menggabungkan status proses/kontainer yang terukur dengan hubungan yang dikonfigurasi.
`OmnitronProject.getTopology` menggunakan definisi aplikasi, resolver infrastruktur,
presedensi environment, dan referensi vault stack yang sama seperti pembuat peluncuran.
Diagnostik baca-saja menggunakan metadata bootstrap dan file konfigurasi yang ditangkap;
diagnostik ini tidak pernah mengimpor bootstrap aplikasi atau mengompilasi sumber aplikasi. Metadata
dipertahankan di seluruh serah terima backend. Jika tidak ada deklarasi yang ditangkap,
dependensi file/environment tetap ditampilkan dan cakupan ditandai tidak lengkap.
Ini mengekstrak endpoint database, Redis, S3, dan layanan yang dideklarasikan ditambah `dependsOn`.
Tidak diperlukan konfigurasi grafik terpisah. Layanan bersama menerima tautan dari
setiap konsumen; endpoint eksternal menjadi node terpisah dengan status **configured / unknown**
sampai ada bukti runtime yang independen.
Endpoint loopback lokal dapat cocok dengan kontainer bersama di proyek lain pada
daemon yang sama ketika layanan dan port yang dipublikasikannya mengidentifikasi tepat satu penyedia.
Alamat loopback jarak jauh tetap berada pada node fisiknya; kecocokan yang ambigu tetap menjadi
endpoint yang dikonfigurasi. Tampilan sistem membatasi peringatan cakupan khusus aplikasi pada
aplikasi yang ditampilkannya, sedangkan tampilan proyek mempertahankan cakupan stack-nya.

Pilih sebuah node lalu buka **Connections** untuk memeriksa penyedia, konsumen, dan kunci
konfigurasi yang membangun setiap hubungan. Panah menunjuk dari konsumen ke
penyedia; tautan kepemilikan bertuliskan **Provisioned for**. Tautan dependensi putus-putus menjelaskan
konfigurasi, bukan lalu lintas terukur. Userinfo, path URL, parameter kueri, hash,
dan kredensial tidak pernah masuk ke respons topologi ini. Definisi yang hilang atau
dukungan backend yang tidak tersedia menghasilkan pesan data tidak lengkap, alih-alih grafik
kosong yang tampak lengkap.

Workspace sistem menggabungkan aplikasi dan kontainer daemon ini dengan observasi stack
jarak jauh lintas proyek; workspace proyek mempersempit inventaris tersebut. Ini bukan pelacakan paket: koneksi
arbitrer yang dibuat hanya di dalam kode aplikasi tidak disimpulkan, dan konfigurasi saat ini
mungkin berbeda dari proses yang belum dimulai ulang. Kontainer hijau
mengonfirmasi kesehatan yang dilaporkannya, bukan koneksi setiap konsumen ke kontainer tersebut.

CLI mengembalikan bukti yang sama:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Jalur konsumen/penyedia menyisakan ruang untuk tautan dan menyusun ulang menjadi satu kolom pada layar
sempit. Memilih sebuah node akan menonjolkan koneksinya; inspektor juga menyediakan
representasi tekstual. Control plane muncul sekali sebagai workspace sistem,
bukan sebagai proyek aplikasi yang kosong. Identitas paket membedakannya dari aplikasi
pengguna yang kebetulan bernama `omnitron`.

## Tumpukan teknologi {#tech-stack}

| Lapisan | Pilihan |
| --- | --- |
| Framework | React 19 |
| Build | Vite 8 dengan `@vitejs/plugin-react-swc` |
| Routing | `react-router-dom` 7 |
| Komponen UI | `@mui/material` (Emotion), dengan komponen pilihan dari `@omnitron-dev/prism` |
| Klien RPC | `@omnitron-dev/prism/netron` (`createMultiBackendClient`) melalui HTTP + WebSocket |
| Grafik | Prism `Chart` / `useChart` (ApexCharts dimuat malas) |
| Grafik relasi | `@xyflow/react` (topologi, grafik dependensi) |
| State | Store `zustand` di `src/stores/` |
| Pemecahan kode | `React.lazy()` per halaman; xterm dimuat bersama SSH; komponen Prism menggunakan subpath eksplisit |

## Tata letak sistem berkas {#filesystem-layout}

:::filetree{title="webapp/"}
- `index.html`
- `vite.config.ts`
- `package.json`
- `public/` — aset statis yang dikirim apa adanya
- `src/`
  - `main.tsx` — titik masuk
  - `app.tsx` — root <App/>
  - `routes/` — definisi router
  - `layouts/` — ConsoleLayout, AuthLayout
  - `pages/` — Bagian Console yang dimuat malas (lazy-loaded)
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

Bilah samping dan palet perintah menggunakan tujuan, izin, dan lima kelompok tugas yang sama (**Workspace**, **Delivery**, **Observability**, **Infrastructure**, dan **Administration**). Header menyediakan pemicu berlabel **Commands** (`Ctrl/Cmd+K`) dan menu **Account** yang menampilkan nama pengguna dan peran Anda, pilihan tema eksplisit (**Light**, **Dark**, **Use system theme**), **Keyboard shortcuts**, dan **Sign out**. Daemon memeriksa setiap pembacaan atau tindakan saat Console memanggilnya. Setelah masuk, buka sumber daya berdasarkan workspace dan nama publiknya. Alamat yang tidak valid atau tidak memiliki otorisasi menampilkan pemberitahuan tidak tersedia dengan tautan langsung ke halaman arahan pertama yang dapat diakses tanpa memutar ulang kueri yang ditolak; marka buku yang tersimpan memvalidasi izin dan stack yang ada sebelum menavigasi.

| Lokasi | Bagian | Contoh URL |
| --- | --- | --- |
| Sistem | Projects, Nodes, Backups, SSH workspace, Files, Traces, Alerts, Access, Audit, System, dan Settings | `/projects`, `/nodes`, `/backups`, `/audit` |
| Proyek | Applications dan Stacks | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Keduanya | Overview, Agent Studio, Releases, Deployments, Pipelines, Logs, Metrics, Topology, Containers, dan Dashboard Builder | `/` dan `/projects/reports`, `/metrics` dan `/projects/reports/metrics?stack=dev` |

Aplikasi proyek lokal terbuka di bagian **Applications** proyeknya. Deployment jarak jauh membuka stack yang melaporkannya. Proses mandiri dimiliki oleh controller dan dapat diperiksa dari **Overview** sistem. Izin akun untuk memeriksa proses dan izinnya untuk memulai atau menghentikannya diperiksa secara terpisah.

## Halaman demi halaman {#page-by-page}

### Ikhtisar {#dashboard}

Pilih proyek dan stack untuk melihat aplikasinya, termasuk yang diamati pada node jarak jauh. Di workspace sistem, inventaris mencakup proses daemon ini. Ringkasan menghitung aplikasi yang online dan stack yang berjalan serta menjumlahkan CPU dan memori residen yang dilaporkan untuk pilihan tersebut.

Baca **Process** dan **Health** secara bersamaan. Sebuah aplikasi dapat berstatus online sementara probe kesehatannya gagal. **Health unknown** berarti controller tidak memiliki pengamatan. Kegagalan yang terkonfirmasi dan aplikasi yang mengalami degradasi muncul terlebih dahulu. Gunakan kolom pencarian aplikasi (**Filter applications**, tombol Escape menghapus teks sambil mempertahankan fokus) bersama dengan **Needs attention** untuk mempersempit tabel. Aplikasi yang dihentikan menyembunyikan angka placeholder nol untuk CPU, memori, waktu aktif, dan restart; **Resource distribution** hanya mencakup aplikasi yang online. Jika URL memilih stack yang tidak lagi ada di proyek, Ikhtisar (Overview) menampilkan peringatan dengan **View all stacks**. **Metrics** juga ditautkan langsung dari workspace sistem. Dengan akses yang sesuai, nama lokal membuka aplikasi tersebut dan nama jarak jauh membuka stack yang melaporkannya.

Perluas **Resource distribution** untuk membandingkan enam pembacaan CPU atau memori terbesar dalam pilihan. Mulai Console 0.4.13, judul dan ikon chevron berbagi satu tombol alih. Pengguna papan ketik dapat memfokuskannya dengan Tab dan mengalihkannya dengan Enter atau Space. Skala mengikuti pembacaan terbesar. CPU dapat melebihi 100% saat beberapa core digunakan. Pembaruan yang gagal mengidentifikasi sumbernya dan mempertahankan pembacaan terakhir yang tersedia. Sebelum pembacaan inventaris pertama yang berhasil, Console menampilkan kesalahan dan menawarkan **Retry**. Polling berkala dijeda di tab yang tersembunyi.

### Daftar & detail aplikasi {#apps-list--detail}

Buka **Applications** di dalam sebuah proyek. Setiap baris mengidentifikasi satu deployment beserta stack, status proses, kesehatan yang diamati, instans, PID, waktu aktif, CPU, dan memorinya. Cari berdasarkan nama aplikasi atau stack, atau saring berdasarkan status proses. Menghapus filter tersebut akan memulihkan inventaris dalam stack yang dipilih.

Untuk aplikasi lokal, **Overview** menampilkan pengukuran proses dan pemeriksaan kesehatannya. **Logs** menampilkan entri log dan filter levelnya. **Metrics** memuat riwayatnya saat dibuka. Operator dengan izin yang sesuai dapat memulai aplikasi yang berhenti, memulai ulang atau menghentikan aplikasi yang sedang berjalan, atau menyegarkan pengamatan. Setiap baris memvalidasi handle aplikasi yang memenuhi syarat dan memegang kunci in-flight sinkron per handle sehingga klik bersamaan pada satu proses tidak dapat menggandakan perintah sementara baris lainnya tetap responsif; kesalahan tetap berada dalam cakupan proyek, stack, dan handle tersebut. Jika suatu perintah mengalami waktu habis (timeout) atau kehilangan pengakuan RPC-nya, Console menyarankan untuk memeriksa proses sebelum mencoba lagi dan menyegarkan inventaris alih-alih melaporkan kegagalan sebagai suatu kepastian. Tindakan siklus hidup jarak jauh merupakan milik stack target.

### Stack {#stacks}

**Stacks** menampilkan kartu untuk cakupan saat ini, termasuk status runtime, aplikasi yang online dan terkonfigurasi, serta jumlah node.

Buka stack untuk memeriksa runtime-nya. Ringkasan menampilkan kesiapan, cakupan (termasuk `X/Y nodes observed` saat inventaris aplikasi bersifat parsial), kesehatan replikasi (menandai `Check replication on N node(s)` saat node melaporkan tingkat keparahan atau kesalahan terakhir meskipun antrean saat ini berjalan), serta setiap kegagalan yang diamati atau masalah preservasi (`Not ready`). **Runtime** mencantumkan aplikasi dan infrastruktur bersama tombol alih **Process details** yang menjaga kolom PID, waktu aktif, dan instans tunggal tetap diciutkan hingga diminta. **Releases & history** memuat bukti peluncuran dan hasil yang tercatat secara malas (lazy) saat dibuka dan melakukan polling status rilis hanya saat aktif. **Configuration** menampilkan deklarasi dan kebijakan infrastruktur. Bagi operator dengan izin perubahan, tab ini menjadi **Configuration & actions**. Tindakan mulai, deploy, dan henti menggunakan jalur peninjauan dan otorisasi normal.

Stack dengan penghentian bertanda tangan yang terkonfirmasi menawarkan **Resume installed apps** kepada operator. Halaman detail menampilkan tanda terima setiap target, aplikasi yang terkonfirmasi, dan alasan kegagalan. Setelah pemulihan parsial atau tanda terima lama, **Review new stop…** membuka inventaris untuk peninjauan baru. Lihat [Lanjutkan aplikasi terpasang](./projects.md#resume-installed-applications).

**Diagnose**, pada kartu stack atau halaman detailnya, membuka laporan kesiapan sesuai permintaan. Fitur ini terpisah dari Start: ia tidak pernah menyediakan layanan, memulai aplikasi, mengeksekusi perintah kesehatan kontainer, atau menerapkan migrasi. Indikator progres langsung muncul; hasilnya memuat waktu pengamatan, alasan individual, dan tindakan selanjutnya. **Needs attention** menyembunyikan pemeriksaan yang sudah terverifikasi. Pembaruan yang gagal mempertahankan laporan sebelumnya dan menandainya sebagai usang (stale).

Laporan ini membedakan **Verified**, **Planned change**, **Blocked**, dan **Not verified**. Kontainer PostgreSQL yang belum ada dapat berupa pembuatan yang direncanakan; nama yang dimiliki oleh stack lain atau port yang sudah terpakai merupakan pemblokir. Image yang hilang memerlukan pull; volume bernama yang hilang akan dimulai dalam keadaan kosong. Bind mount yang hilang memblokir proses startup alih-alih diperlakukan sebagai direktori konfigurasi kosong yang dapat digunakan.

Diagnosis baca-saja menggunakan deklarasi bootstrap yang tersimpan dan konfigurasi aplikasi statis saat ini. Deklarasi yang hilang atau berubah tetap tidak terverifikasi. Administrator dapat menggunakan **Refresh declarations…**, yang secara eksplisit mengimpor kode proyek tepercaya dalam proses terisolasi, lalu mengulangi diagnosis. Ini merupakan izin yang terpisah dari izin untuk melihat laporan.

Implementasi pertama memeriksa prasyarat Docker lokal. Untuk stack jarak jauh, ia memvalidasi konfigurasi dan penempatan tetapi secara eksplisit membiarkan prasyarat host target tidak terverifikasi; ia tidak pernah menggunakan Docker workstation ini sebagai bukti untuk node jarak jauh. Gunakan diagnostik Nodes dan `omnitron infra inspect project/stack` untuk bukti RPC dan layanan host pelengkap. Kredensial basis data, skema, migrasi, dan keberhasilan startup aplikasi tetap berada di luar pemeriksaan ini.

Rasio stack dan aplikasi masing-masing berarti **berjalan / terkonfigurasi** dan **online / deployment terkonfigurasi**. Proyek dengan satu stack jarak jauh yang berjalan dan satu stack lokal yang berhenti menampilkan `1/2 stacks`, dan enam aplikasi yang dideklarasikan di kedua stack menampilkan `6/12 apps`. Memilih stack lokal saja menghasilkan `0/1` dan `0/6`. Footer dan dasbor membaca stack dan aplikasi dari respons inventaris yang sama; jawaban yang terlambat tidak dapat menggantikan penghitung workspace lain. Pengamatan yang gagal mempertahankan hitungannya dengan penanda usang. Menu workspace menampilkan total stack yang terkonfigurasi untuk proyek yang tidak aktif daripada menyajikan status yang tidak teramati seolah-olah sedang aktif.

Kartu rilis stack lokal memberi label pilihan persistennya **Release for next start**. Buka **Deploy release…** untuk memeriksa rilis. **Prepare release** memverifikasi berkas-berkasnya sebelum jendela pemeliharaan. Jika deklarasi kandidat hilang atau usang, administrator dapat memilih **Update declarations…** untuk rilis dan stack tersebut. Dialog akan memeriksa admisi lagi setelah pengambilan data. **Inspect stack** membuka target saat prosesnya yang sedang berjalan harus dihentikan.
Setelah penghentian yang terkonfirmasi, **Deploy** memulai kode yang dipilih. **Use working tree…** muncul pada stack lokal yang berhenti yang mengizinkan peluncuran dari kode sumber. Ini memulai stack dari direktori terdaftarnya dan mengubah pilihan untuk restart di masa mendatang.

Di **Review stop…**, aktifkan **Keep infrastructure** untuk hanya menghentikan aplikasi. Konfirmasi berubah menjadi **Stop applications**, dan inventaris memberi label **Containers kept** pada sumber daya yang dipertahankan. Jika opsi ini mati, **Stop stack** menghapus **Containers to remove** yang tercantum setelah aplikasi keluar. Mengganti mode akan membuang tinjauan sebelumnya dan memperoleh digest baru; konfirmasi tetap dinonaktifkan saat tinjauan pengganti sedang dimuat, belum lengkap, atau tidak didukung oleh controller. Seorang viewer dapat memeriksa inventaris yang sama tetapi tidak dapat mengeksekusi penghentian mana pun. Kontainer yang dipertahankan tetap terlihat di diagnostik runtime meskipun status aplikasi adalah **Stopped**. Kedua mode tidak menghapus rilis yang dipilih, dan keduanya menonaktifkan kelanjutan aplikasi otomatis hingga ada perintah mulai secara eksplisit.

ID yang dipilih adalah niat peluncuran (launch intent). Kesehatan aplikasi saat ini dan bukti rilis apa pun dari pemilik (owner) menggambarkan eksekusi yang sebenarnya. Catatan transfer atau ID yang dipilih saja tidak dapat memastikan bahwa setiap proses yang berjalan telah memuat rilis tersebut. Lihat [Sematkan stack lokal](./releases.md#pin-a-local-stack) untuk CLI dan batasan pemulihan data.

### Log {#logs}

Penampil global mencakup log aplikasi lokal maupun yang direplikasi. Pilih satu handle aplikasi secara spesifik dan, secara opsional, node jarak jauh yang terdaftar. Nilai bawaannya tetap log daemon; memilih **All Apps** akan menghapus filter aplikasi tersebut.

**Nodes → Diagnostics → Running on this node → Logs** meneruskan aplikasi maupun node registri ke `/logs?app=…&node=…`. Ini berfungsi untuk aplikasi yang proyek produksinya tidak terdaftar di mesin lokal. Diagnostik yang sama menampilkan status kesehatan setiap aplikasi dan pemeriksaan individualnya, terpisah dari status prosesnya: proses yang online masih dapat memiliki antrean mail yang tidak sehat.

Diagnostik melaporkan transport RPC, autentikasi, kesegaran heartbeat, dan waktu percobaan ulang secara terpisah dari backlog replikasi dan konfirmasi penerimaan (acknowledgement). Kegagalan baca mempertahankan penyebabnya alih-alih muncul sebagai antrean kosong atau node yang belum diperiksa. Perbaikan historis menampilkan jumlah terverifikasi/dipulihkan secara terpisah; jurnal rekonsiliasi yang tidak dapat dibaca tetap menjadi peringatan. Interpretasi yang sama tersedia melalui `omnitron node check <id>`; lihat [diagnostik operasional](./diagnostics.md#rpc-connection-and-replication).

Diagnostik memisahkan saluran replikasi dari relai telemetri opsional. Setiap node yang diperbarui mengekspos observasi relainya: controller dapat melaporkan agregator basis data lokal; worker secara eksplisit melaporkan **not applicable** dan mengarah ke replikasi persisten (durable replication). Endpoint yang tidak ada pada backend versi lebih lama tetap berstatus **unavailable**, begitu juga kesalahan autentikasi dan konektivitas. CLI dan Console menginterpretasikan kontrak yang sama; ketiadaan data tidak pernah diubah menjadi pembacaan yang sehat atau tanpa kehilangan data (zero-loss).

Mode langsung (Live) melakukan polling ke `OmnitronLogs.streamLogs`; rentang waktu dan halaman yang lebih lama menggunakan `queryLogs`. Keduanya menerapkan filter node, aplikasi, level, dan label yang sama. Paginasi riwayat mengunci batas `from` dan `to` serta membaca ulang baris batas pada setiap halaman; jika riwayat bergeser di bawah kursor, Console akan meminta Anda untuk menyegarkan (refresh) daripada melewati atau menduplikasi entri. Menghapus filter tetap mempertahankan parameter URL proyek dan stack yang dipilih. Pencarian aplikasi, node, dan pesan tetap terlihat. **Filters** memperluas label, level, rentang waktu, dan perintah CLI yang dapat disalin; jumlahnya menampilkan grup filter lanjutan yang aktif meskipun sedang diciutkan. Menciutkan panel ini tidak mengatur ulang kueri. Pesan menempati baris terpisah pada layar sempit dan dapat diperluas dengan Enter, Space, atau penunjuk (pointer), termasuk entri tanpa metadata terstruktur. Warna teks dan tingkat keparahan (severity) mengikuti tema terang atau gelap yang aktif.
Pencarian mencocokkan teks pesan literal dalam rekaman yang tersimpan. Filter level mencocokkan setiap level yang dipilih secara persis pada tampilan langsung maupun historis. Pilih `unknown` untuk menemukan pesan yang sumbernya tidak menyertakan tingkat keparahan yang dapat dikenali. Untuk pilihan yang sama pada node jarak jauh, gunakan `omnitron logs <app> --node <node> --level unknown`. Filter CLI berjenjang seperti `--level warn` juga menyertakan tingkat keparahan yang lebih tinggi. Perluas baris untuk memeriksa node sumber dan metadata terstrukturnya.

Kontrol salin menyediakan `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` untuk cakupan aplikasi/node yang dipilih. Filter pencarian, level, dan waktu tidak disertakan dalam perintah dasar tersebut; `--grep` pada CLI merupakan ekspresi reguler.

### Metrik {#metrics}

**Metrics** menggunakan grafik Prism untuk CPU dan memori residen, dengan jendela waktu 5 menit, 15 menit, dan 1 jam. Bucket masing-masing adalah rata-rata 10 detik, 30 detik, dan 1 menit. Label waktu menggunakan zona waktu lokal browser; nilai byte menggunakan unit biner (KiB, MiB, GiB). CPU tidak dibatasi pada 100%.

Di ruang kerja sistem, kartu-kartu merangkum proses controller. Di dalam sebuah proyek, kartu-kartu tersebut menghitung aplikasi dalam stack yang dipilih, menggunakan inventaris yang sama dengan **Applications**. Riwayat mempertahankan identitas metrik, aplikasi, dan node pelapor. Alias stack jarak jauh diselesaikan dari deployment stack dan registri node; nama aplikasi yang cocok di mesin lain tidak disertakan. Total aplikasi adalah nilai bawaan; baris proses anak (child-process) bersifat opsional (opt-in) dan tidak boleh ditambahkan ke total induknya.

- Pilih chip seri dengan penunjuk atau keyboard untuk menyembunyikan/menampilkannya.
- **Data** membuka tabel yang dapat digulir dengan keyboard berisi nilai terbaru, rata-rata, puncak, jumlah sampel, dan waktu sampel terakhir. Rata-rata dan puncak menggambarkan bucket yang dikembalikan, bukan nilai ekstrem mentah di tingkat event.
- Bucket yang hilang akan memutus garis grafik. Jendela kosong dan kueri yang gagal memiliki status yang berbeda; penyegaran yang gagal tetap mempertahankan grafik sebelumnya beserta peringatan yang terlihat.
- **Live** mengontrol polling 10 detik. Penyegaran manual tetap tersedia. Mengubah cakupan atau jendela waktu akan memuat pilihan tersebut satu kali meskipun Live sedang dijeda.
- Ingesti log secara eksplisit berlaku untuk seluruh daemon. Panel opsional **Log store** menampilkan jumlah kumulatif untuk semua proyek, terlepas dari jendela waktu yang dipilih. Pemindaian penyimpanannya hanya berjalan saat panel diperluas, paling banyak satu kali per menit secara otomatis.

Gunakan [Dashboard Builder](#dashboard-builder) di salah satu ruang kerja untuk menyusun panel. Grafik CPU dan memorinya menggunakan observasi tersimpan yang sama dengan halaman **Metrics** proyek.

### Topologi {#topology}

Aksi **Workspace** membuka [editor target](./topology.md): draf berversi, validasi penempatan, bukti koneksi, dan penerimaan yang ditinjau. Target yang diterima terpisah dari konfigurasi deployment dan restart; migrasi runtime tidak dijalankan oleh editor.

`/topology` adalah diagram deployment yang dibangun dari `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status`, dan `OmnitronInfra.listContainers`. Halaman ini menampilkan mesin, aplikasi, layanan yang diprovisikan, dan gateway dari stack yang dipilih. Garis penghubung (edge) merepresentasikan kepemilikan/dependensi layanan yang dideklarasikan, bukan lalu lintas jaringan yang teramati. Pembacaan yang tidak lengkap diberi label secara eksplisit.

Grafik terbuka pada skala yang mudah dibaca (100% jika satu kartu muat), alih-alih mengecilkan seluruh deployment ke dalam jendela. Kartu Prism yang ringkas menampilkan nama, status, dan pembacaan utama; daftar proses, pengidentifikasi image, dan konfigurasi lengkap tetap berada di inspektor. Grafik dependensi menggunakan jalur konsumen/penyedia (consumer/provider) dengan celah perutean yang jelas; pada layar sempit tampilannya menjadi satu kolom. Grafik tanpa bukti dependensi menggunakan kisi (grid) yang ringkas. Inspektor Connections menjelaskan bukti untuk setiap tautan.

Bilah alat menyediakan pencarian node, tampilan grafik dan daftar, zoom, kunci penempatan, layar penuh, dan penyegaran. **Fit graph** menampilkan setiap node. Klik persentase untuk kembali ke skala yang mudah dibaca. Seret kanvas untuk menggeser (pan), cubit (pinch) untuk zoom, atau tahan Ctrl/Command sambil menggulir untuk zoom. Saat kanvas fokus, tombol panah menggeser, `+` dan `-` melakukan zoom, `0` menyesuaikan grafik ke layar, dan `1` mengembalikan tampilan yang mudah dibaca. Minimap memiliki inset di sekitar viewport-nya dan muncul ketika kanvas memiliki cukup ruang, termasuk saat inspektor terbuka.

Seret kartu untuk memindahkannya. Kartu yang fokus dapat digerakkan dengan tombol panah. Tahan Shift untuk menggerakkannya lebih jauh. **Lock node positions** mencegah pergeseran yang tidak disengaja. Penempatan bertahan di seluruh polling dan pemuatan ulang di browser ini untuk proyek dan stack yang dipilih. **Arrange nodes** menghapus penempatan tersebut dan mengembalikan tata letak responsif. Mencari atau memilih node akan membawanya ke dalam tampilan pada skala yang mudah dibaca. Memindahkan kartu hanya mengubah posisinya pada peta.

Tautan yang dideklarasikan menggunakan port yang berbeda dan membelok di sekitar kartu yang menghalangi. Dependensi bersama menggunakan jalur terpisah. Koneksi antar-kartu dalam kolom yang sama menggunakan ruang kosong di sampingnya. Kanvas yang lebar menempatkan grup deployment berdampingan. Layar sempit menampilkan satu kolom. Pilih node untuk menyorot tautan langsungnya atau pilih **Focus links** untuk mengisolasinya. Buka **Connections** untuk melihat bukti yang tercatat. Jika sebuah kartu menghalangi rute, relasinya tetap tersedia di daftar ini.

Memilih node akan membuka inspektor di samping grafik pada jendela lebar dan lembar modal pada jendela sempit. Tab Prism menawarkan ikhtisar (overview), koneksi, konfigurasi, metrik, dan log yang tersedia. Riwayat CPU/memori untuk aplikasi lokal berasal dari layanan metrik, bukan dari sampel yang dibuat saat drawer dibuka. Pembacaan diperbarui bersama polling; mengubah cakupan akan menghapus pilihan lama. Kapasitas host yang tidak diketahui tidak ditampilkan sebagai gauge. Kontrol siklus hidup lokal mengikuti izin Console; aplikasi jarak jauh tetap dikelola melalui stack pemiliknya.

### Kontainer {#containers}

`/containers` di ruang kerja Omnitron menampilkan inventaris Docker controller ini, termasuk kontainer control-plane dan yang belum ditetapkan. Di dalam sebuah proyek, **All stacks** menampilkan kontainer lokal milik proyek tersebut dan tautan ke stack jarak jauhnya. Pemilihan stack lokal menyaring tabel ke label kepemilikan yang terdaftar. **Local total** menghitung jumlah baris dalam cakupan tersebut.

Memilih stack jarak jauh atau klaster menampilkan infrastruktur baca-saja yang dikelompokkan berdasarkan node, dengan observasi yang sama seperti halaman detail stack. Setiap baris yang tersedia menampilkan layanan dan kontainer, beserta port, siklus hidup, kesehatan, dan pengaturannya yang dilaporkan. Sebuah node dapat melaporkan inventaris kosong. Inventaris yang tidak tersedia menampilkan cakupannya dan alasan apa pun yang dilaporkan. Perluas **Configured services** untuk memeriksa deklarasi yang status runtime-nya belum teramati.

Akses langsung memuat lokasi stack yang belum ada melalui penyimpanan proyek bersama. Lokasi yang tidak diketahui menampilkan status memuat (loading); pembacaan yang gagal menjelaskan kegagalannya dan menawarkan Retry. Halaman ini tidak pernah menganggap metadata stack yang tidak tersedia sebagai bukti bahwa tidak ada stack jarak jauh. Bilah status menangani penyegaran berkelanjutan, dan pembaca bersamaan berbagi satu permintaan.

Inventaris menampilkan status yang teramati, image, kesehatan, port yang dipublikasikan, dan cakupan. **Not reported** tidak membuktikan kondisi sehat. Periksa log dari sebuah baris. Mulai, hentikan, hapus, dan pemuatan log menampilkan progres pada kontainer yang terdampak serta mencegah aksi duplikat bersamaan. Setelah permintaan siklus hidup, Console menyegarkan inventaris yang teramati sebelum mengaktifkan aksi lain. Timeout atau RPC yang terputus berarti konfirmasi penerimaan tidak tersedia: operasi tersebut mungkin sudah selesai. Console menampilkan ketidakpastian tersebut dan tidak pernah mengulang mutasi secara otomatis. Jika penyegaran juga gagal, tabel mempertahankan inventaris terakhir dengan kesalahan baca terpisah; periksa status saat ini sebelum mencoba ulang. Kegagalan lain mempertahankan alasan yang dilaporkan. Aksi siklus hidup tetap mematuhi peran (role) dan kepemilikan. Indikator **Read only** menjelaskan batasan klaster atau platform; fokuskan untuk memeriksa alasannya.

### Deployment {#deployments}

Buka **Deployments** di ruang kerja sistem untuk melihat transfer dan start yang tercatat di seluruh proyek. Pilih proyek atau stack untuk menyaring tabel. Stack yang tercatat dengan pemilik yang diketahui akan tertaut ke stack proyek tersebut. Buka **Stacks** untuk memeriksa statusnya saat ini, **Releases** untuk memilih build, atau **Audit** untuk riwayat event lengkap.

Tabel bawaan menampilkan start terbaru yang tercatat per stack, termasuk sumber, aktor, dan rilisnya jika tercatat. Hal ini tidak membuktikan apa yang sedang berjalan saat ini. Tabel aplikasi lama (legacy) yang terpisah menyimpan catatan lama, di mana label versi yang diminta dan status suksesnya tidak membuktikan deployment artefak. Jalur mutasi lamanya dinonaktifkan di RPC maupun Console; gunakan alur kerja rilis/stack untuk deployment atau kembali ke rilis sebelumnya.

Observasi transfer mengikuti proyek dan stack yang dipilih, termasuk konfigurasi yang diimpor. Setiap baris menampilkan node, aplikasi, fase terakhir, dan pesan diagnostik. **Transfer details** menampilkan ID operasi, waktu observasi, dan ID rilis apa pun. Observasi yang usang atau terputus menunjukkan bahwa penyelesaiannya tidak diketahui. Controller versi lebih lama dapat mengembalikan observasi yang tidak terhubung ke pemilik (unattributed), yang memiliki daftar terpisah yang dapat diperluas. Halaman ini hanya meminta tampilan yang diizinkan untuk pengguna saat ini. CLI mengekspos observasi yang sama melalui `omnitron stack progress`.

### Peringatan {#alerts}

Buka **Alerts** di navigasi global untuk melihat peringatan di seluruh workspace.
Saat bilah status menampilkan jumlah yang sedang aktif (*firing*), pilih angka
tersebut untuk langsung menuju **Active Alerts** di `/alerts#firing`. Cara ini
juga berfungsi dari workspace proyek. Tautan bilah status memerlukan izin untuk
membaca ringkasan peringatan, peringatan aktif, dan aturan.

Notifikasi desktop dan suara menggunakan izin baca peringatan aktif. Pembacaan
pertama yang berhasil akan mencatat peringatan yang sudah aktif. Peringatan
berikutnya pada atau di atas tingkat keparahan yang dipilih di **Settings**
dapat memberi tahu Anda dari halaman mana pun, termasuk tab latar belakang.
Mencabut akses atau keluar (*sign out*) akan membuang pembacaan yang tertunda.
Sesi yang baru diotorisasi dimulai dengan daftar peringatan aktifnya sendiri.

Daftar aktif menampilkan hingga 100 peringatan aktif terbaru, beserta tingkat
keparahan, pesan, dan waktu pemicuannya. Peringatan yang telah diakui
(*acknowledged*) tetap berada di daftar hingga terselesaikan. Jika peringatan
sudah selesai sebelum Anda membuka tautan, bagian tersebut menampilkan bahwa
tidak ada peringatan aktif. Mengakui peringatan dan menyunting aturannya
masing-masing memerlukan izin yang sesuai.

### Pipeline {#pipelines}

Buka **Pipelines** untuk menyunting definisi dan **Runs** untuk memeriksa langkah-langkah dari eksekusi yang tercatat. Sejak 0.4.13, workspace yang dipilih memfilter definisi berdasarkan target saat ini dan eksekusi berdasarkan target yang disimpan saat admisi. Definisi dengan target di beberapa stack muncul di setiap workspace yang cocok. Tanda terima (*receipt*) lama yang hanya memiliki proyek muncul di bawah **All stacks** untuk proyek tersebut. Dari eksekusi yang terhenti, gunakan **Inspect remote receipts** untuk memeriksa target atau **Continue remaining steps** untuk melanjutkan pekerjaan yang telah ditinjau.

### Pelacakan {#traces}

`/traces` adalah penampil pelacakan terdistribusi (*distributed trace*) cakupan
sistem yang didukung oleh `OmnitronTraces.queryTraces` dan
`OmnitronTraces.getServiceMap`. Kedua RPC dijalankan secara paralel melalui
`Promise.allSettled` dengan polling setiap 15 detik (disertai penyegaran manual
melalui tombol toolbar atau `R`), sehingga kegagalan pada satu endpoint akan
memunculkan peringatan tanpa mengosongkan tampilan lainnya.

Filter daftar trace terbaru (hingga 50 trace yang cocok, dipaginasi melalui
`AdminDataTable`) berdasarkan **Service**, **Operation**, dan **Min duration (ms)**,
atau atur ulang semua filter dengan satu klik. Membuka baris trace akan
menampilkan hierarki **SpanWaterfall** yang memperlihatkan layanan setiap span,
operasi, bilah linimasa relatif, durasi, serta lencana status `ok` / `error`. Di
samping daftar, **Service Map** mentabulasikan jumlah panggilan sumber-ke-target,
latensi rata-rata, dan persentase error (disorot jika tingkat error melebihi 5%).

### Node {#nodes}

`/nodes` — inventaris node armada. Per node:
- Status, hostname, dan stempel waktu terakhir terlihat (*last-seen*).
- Bilah uptime (segmen hijau/kuning/merah selama 90 hari — didukung oleh
  `getUptimeBar`).
- Waktu pemeriksaan kesehatan terbaru yang tercatat diperbarui bersamaan dengan status node, terlepas dari agregasi historis yang lebih lambat. Pembacaan riwayat yang tidak tersedia akan mempertahankan bukti terakhir dan menampilkan peringatan.
- Uji konektivitas SSH.
- Tindakan per node: drain, hapus, sunting.
- Menyunting host, port SSH, pengguna, atau metode autentikasi node akan menghapus draf kredensial SSH yang dimasukkan dan memblokir tombol **Save** hingga kunci yang terdaftar atau kata sandi dipilih secara eksplisit untuk tujuan baru; kunci yang ditemukan tidak pernah dipilih secara otomatis. Mengubah nama node akan mempertahankan kredensial tersimpannya. Mengganti kunci terenkripsi memerlukan frasa sandi (*passphrase*) baru atau mencentang opsi secara eksplisit untuk menghapus frasa sandi tersimpan. Kehilangan akses penemuan kunci hanya akan menghapus kolom kunci dan frasa sandi.
- **Diagnose** melaporkan partisipasi klaster dan operasi penerima yang diiklankan oleh backend tersebut. Bukti partisipasi yang hilang dari daemon versi lebih lama ditampilkan sebagai tidak diketahui (*unknown*).

Di **Nodes → Managed backend updates**, administrator memilih build dan urutan
server. **Stage from controller catalog** mendistribusikan runtime tersegel yang
cocok ke setiap server. Persiapan langsung mengembalikan tautan dan menampilkan
progres kualifikasi. Tinjau kandidat, pemilik, dan target rollback setiap server
sebelum memilih **Apply reviewed plan**. Viewer dapat membuka kembali tanda
terima untuk melihat apa yang telah selesai dan di mana eksekusi berhenti. Lihat
[serah terima armada](./backend-handoff.md#upgrade-a-fleet-of-managed-backends)
untuk penyiapan artifak, perintah CLI, dan pemulihan.

### Pencadangan {#backups}

Buka **Infrastructure → Backups** (`/backups`, cakupan sistem) untuk memeriksa
cakupan pencadangan, catatan arsip, dan tanda terima operasi tanpa menjalankan
mutasi. Halaman ini memerlukan setidaknya salah satu dari
`OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups`, atau
`OmnitronBackups.listOperations`. Setiap tab dimuat secara independen saat
dibuka dengan tombol **Refresh** manual dan menyembunyikan baris sebelumnya jika
pembacaan gagal:

- **Coverage** (`getBackupStatus`): peringatan jeda admisi atau operasi yang belum
  dikonfirmasi, jadwal yang dikonfigurasi (eksekusi berikutnya, hasil lolos
  terakhir, kegagalan, jumlah yang dilewati dan dikecualikan), pengecualian
  terjadwal, dan cakupan per stack.
- **Archives** (`listBackups`): tabel yang dapat dicari berdasarkan origin,
  database, bucket, atau ID arsip dengan tanggal UTC dan ukuran, serta mencatat
  secara eksplisit origin lama yang tidak tercatat dan cakupan isi objek.
- **Operations** (`listOperations`): tanda terima pencadangan/pemulihan yang
  tertunda dan telah ditinjau, termasuk ID operasi dan status
  `Reviewed · outcome still unknown`.

Catatan arsip dan nama jadwal yang ditampilkan berasal dari indeks pengendali
(*controller*); keduanya tidak memverifikasi keterjangkauan tujuan atau
membuktikan kesiapan pemulihan. Gunakan [`omnitron backup`](./cli.md#backups)
untuk mutasi dan pemulihan operasional.

### Proyek {#projects}

`/projects` adalah registri proyek cakupan sistem, yang diperbarui setiap 15 detik
saat tab terlihat dan dicerminkan oleh pengalih workspace di header. Setiap kartu
menampilkan nama tampilan dan pengenal registri proyek, jumlah stack aktif
dibandingkan total stack terdaftar (memisahkan sumber konfigurasi utama dan
impor), jalur direktori absolut, stack yang diaktifkan, dan usia pendaftaran;
memilih kartu akan membuka workspace proyek tersebut.

Tindakan yang tersedia mengikuti izin `OmnitronProject`:

- **Create project** (`reviewProjectCreation` dan `createProject`) — membuat
  kerangka proyek awal yang telah ditinjau.
- **Add existing project** (`addProject`) — mendaftarkan direktori repositori
  yang sudah ada yang berisi konfigurasi Omnitron (setelah pratinjau dengan
  `omnitron init --existing --check`).
- **Import stacks** (`importConfiguration`) — melampirkan konfigurasi stack
  subdirektori ke proyek yang dipilih.
- **Project settings** (`updateProject`) — memperbarui jalur repositori terdaftar
  dan menampilkan daftar konfigurasi stack yang terlampir.
- **Remove project** (`removeProject`) — membatalkan pendaftaran proyek tanpa
  menghapus file apa pun di disk. Penghapusan tetap dinonaktifkan selama
  `runningStacks > 0` hingga semua stack yang berjalan di proyek tersebut
  dihentikan.

### Sistem {#system}

Buka `/system` untuk memeriksa host yang menjalankan daemon. **Host** memilih daemon yang terhubung atau node mesh terdaftar jika peran Anda mengizinkan pembacaan jarak jauh. Node dan tab detail yang dipilih ada di URL. Setiap pembacaan mengidentifikasi host pelapor, waktu pengumpulan, dan durasi. **Live** melakukan polling setiap lima detik saat tab terlihat. Jeda fitur ini untuk membandingkan angka atau gunakan **Refresh system snapshot** untuk satu kali observasi.

Di Omnitron 0.4.15, **Inspect storage** membuka pembacaan perangkat keras saat host yang dipilih melaporkan kerusakan. Pada tab **Storage**, status perangkat keras dan kapasitas sistem file tetap terlihat secara independen. Anda dapat melihat berapa banyak anggota mirror yang sinkron meskipun sistem file memiliki banyak ruang kosong. Lihat [Mendiagnosis mirror yang terdegradasi](diagnostics.md#host-storage-health).

Pengendali (*controller*) meminta snapshot milik node yang dipilih melalui mesh terautentikasi. Kedua ujung harus mendukung pembacaan ini. Jika node lama menolak kredensial mesh, halaman akan menyebutkan nama node dan izin yang harus diperiksa. Viewer dapat memilih node. Kredensial node hanya dapat menjawab untuk host-nya sendiri.

Beban CPU, memori yang dialokasikan (*committed*), mount yang paling penuh, dan throughput jaringan berbagi ringkasan yang ringkas. **Overview** mencakup uptime host dan daemon, memori proses, build yang dilaporkan, dan beban per inti yang dapat diperluas. **Storage** mencantumkan semua mount yang dilaporkan berdasarkan utilisasi beserta byte yang tersedia. **Network** mencantumkan antarmuka eksternal yang dilaporkan dengan kedua keluarga IP dan kecepatan tautan. Pada peer yang diperbarui, laju mengagregasi antarmuka eksternal yang aktif setelah sampel tersedia. Peer yang lebih lama melaporkan cakupan pengambilan sampel jaringan aslinya.

Snapshot parsial menyebutkan setiap kolektor yang hilang beserta alasannya. Peer yang tidak tersedia tetap mempertahankan observasi terakhirnya dengan peringatan. Mengganti host akan menghapus pembacaan sebelumnya. Snapshot yang berusia lebih dari 15 detik ditandai usang (*stale*). Jam jarak jauh yang lebih maju lebih dari 15 detik dilaporkan secara terpisah. CLI dan agen dapat memperoleh snapshot yang sama dengan `omnitron --json system --node <id>`.

### Pembuat Dasbor {#dashboard-builder}

Buka `/dashboard-builder`, pilih dasbor, lalu pilih **Edit layout**. **Add panel** memungkinkan Anda memilih jumlah aplikasi dan total sumber daya, riwayat CPU atau memori yang disimpan, kegagalan dan restart, runtime pengendali, atau peringatan aktif. Atur judul, lebar, dan nama aplikasi persis opsional. Panel aplikasi mengikuti proyek dan stack yang dipilih. Panel pengendali mengidentifikasi cakupannya secara eksplisit.

Gunakan opsi panel untuk menyuntingnya, memindahkannya ke posisi lebih awal atau lebih akhir, atau menghapusnya. Tindakan ini dapat dijalankan melalui papan ketik (*keyboard*). Kartu akan tersusun ulang menjadi satu kolom di layar sempit. Tindakan **Data** pada grafik membuka observasi persis di baliknya. Grafik historis menggunakan sampel yang tersimpan dengan stempel waktu aslinya. Sampel yang hilang akan menyisakan celah. Sumber yang tidak tersedia atau izin yang hilang akan muncul di panel terkait. Permintaan peringatan yang gagal tidak dapat berubah menjadi jumlah nol.

Saat **Live** dijeda, memilih sumber data lain atau rentang riwayat akan membacanya satu kali. **Refresh** meminta observasi lainnya.

**Dashboard options → Settings** mengubah nama, interval penyegaran, dan rentang riwayat. **New dashboard** memulai papan kosong. **Duplicate** membuat tata letak independen. **Export layout** dan **Import layout** mentransfer JSON berversi antar browser. Impor memvalidasi tata letak dan membuat dasbor terpisah. Suntingan tata letak disimpan di browser ini. Jika penyimpanan menolak penulisan, ekspor tata letak sesi sebelum menutup. Dokumen berisi definisi panel dan filter. Pengukuran dan izin berasal dari Console penerima.

### Pengaturan {#settings}

`/settings` menggunakan empat tab Prism untuk akun yang masuk dan preferensi
peringatan lokal browser:

- **General** — menampilkan profil akun saat ini (nama pengguna, nama tampilan,
  peran, ID pengguna) di samping kartu **Backend runtime** (`BackendRuntimeCard`).
- **Security** — perubahan kata sandi mandiri yang divalidasi di sisi klien
  dengan `consolePasswordError` sebelum memanggil `OmnitronAuth.changePassword`.
- **Sessions** — mencantumkan sesi aktif dari `OmnitronAuth.getActiveSessions`,
  menandai sesi `current`, mencabut masing-masing sesi non-saat ini melalui
  `OmnitronAuth.signOut`, dan menyediakan **Revoke All Others** jika lebih dari
  satu sesi lain sedang aktif.
- **Notifications** — tombol pengalih lokal browser (`localStorage`) untuk
  notifikasi desktop (meminta izin `Notification` browser saat diaktifkan),
  peringatan suara, dan ambang tingkat keparahan minimum (`ALERT_SEVERITIES`:
  `info`, `warning`, `critical`).

Pemilihan tema (**Light**, **Dark**, **Use system theme**) berada di menu
**Account** pada header, bukan di tab Settings terpisah.

## Alur Autentikasi {#auth-flow}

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

Token akses disimpan di `sessionStorage` di bawah kunci `omnitron_token`
(melalui `SessionTokenStorage` milik Prism). Logout akan menghapusnya dan
memanggil `OmnitronAuth.signOut({ sessionId })`. Metode `signIn`, `validateToken`,
`validateSession`, `refreshSession`, dan `signOut` mendeklarasikan akses
transpor anonim. ID sesi tetap merupakan kredensial pembawa (*bearer*);
proses keluar terautentikasi juga memeriksa kepemilikan.

## RBAC di UI {#rbac-in-the-ui}

Webapp menggunakan tiga peran manusia dari daemon (`viewer`, `operator`, `admin`) melalui `OmnitronAccess.describe()`. Responsnya dibangun dari dekorator RPC dan aturan otorisasi yang aktif. Tidak ada matriks peran yang dikelola secara terpisah di browser.

| Permukaan | Perilaku |
| --- | --- |
| Navigasi dan halaman terproteksi | Hanya tampil ketika metode baca pendukungnya diizinkan (`/audit` memerlukan `OmnitronAudit.available` sekaligus `OmnitronAudit.list`; `/pipelines` proyek memerlukan `OmnitronPipelines.listWorkspace`; `/backups` memerlukan izin baca `OmnitronBackups` apa pun) |
| Kontrol mutasi dan dialog | Disembunyikan ketika kapabilitas RPC yang sesuai tidak tersedia |
| Access | Menampilkan izin metode untuk akun saat ini; kontrol akun administrator memerlukan izinnya sendiri |
| Ruang kerja SSH | Khusus administrator, dengan pemeriksaan sesi aktif dan kepemilikan pada setiap operasi |
| Settings | Preferensi akun/sesi saat ini dan perubahan kata sandi |

`useAccess()` dan `Can` mengonsumsi kapabilitas `service.method` yang bertipe; `AccessBoundary` menggunakan entri autentikasi khusus guard milik Prism. Verifikasi yang tidak ada atau gagal tidak memberikan izin apa pun. Daemon menegakkan setiap permintaan secara independen. Lihat [Akses Console](./access.md) untuk batasan dan titik ekstensi.

## Alur peristiwa real-time {#real-time-event-flow}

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

Console menggunakan dua transport untuk satu API Netron. Pemanggilan bertipe seperti `OmnitronLogs.queryLogs` dan `OmnitronNodes.getKernelRollout` menggunakan transport HTTP di bawah `/netron/`. Peristiwa push menggunakan transport WebSocket di `/ws`. Browser mengautentikasi peer Netron miliknya dan berlangganan melalui `OmnitronEvents`.

Webapp berlangganan melalui satu `DaemonWsClient`
(`src/netron/ws-client.ts`) yang memasok data ke store realtime bersama.
Bilah status mempertahankan langganan di seluruh Console yang terautentikasi,
termasuk saat masuk langsung ke Access, Files, atau Terminal. Langganan halaman berbagi
koneksi yang sama; meninggalkan suatu halaman tidak memutus koneksi bilah status.

**Live** berarti autentikasi dan langganan peristiwa keduanya telah berhasil.
**Polling** berarti push tidak tersedia dan polling berbatas memasok pembaruan.
Melepaskan konsumen terakhir akan langsung mereset status koneksi; halaman yang sebelumnya
terhubung tidak dapat meninggalkan indikator Live yang basi. Keluar akun dan sesi yang dicabut
akan menutup langganannya. Aturan ini berlaku untuk setiap peran yang berwenang.

## Mode build / jalankan {#build--run-modes}

### Mode dev {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

Klien RPC menggunakan `baseUrl` relatif, sehingga server dev Vite
melakukan proxy ke daemon untuk klien tersebut (lihat `vite.config.ts`): `/netron/*` →
`http://localhost:9801` (HTTP daemon) dan `/ws` → transport WebSocket
Netron milik daemon pada `:9802`. Daemon harus sudah
berjalan (`omnitron up`).

Server dev sengaja berada di `9810`, di luar `9800`–`9803`.
Dulunya server ini meminta `9802` — port WebSocket milik daemon — sehingga tidak
dapat dijalankan ketika daemon yang menjadi tujuannya sedang berjalan,
dan proxy `/ws` miliknya sendiri mengarah kembali ke dirinya sendiri. Masuklah dengan akun yang sama dengan yang Anda gunakan pada
build produksi — migrasi `001_initial_schema` menyemai satu
pengguna `admin` dengan kata sandi `admin` saat daemon pertama kali dijalankan, dan
kata sandi tersebut harus diubah melalui Settings → Security sebelum paparan eksternal. Startup Console kembali ke loopback selama seed ini masih digunakan. Master menolak pendaftaran TCP/HTTP/WebSocket publik sampai pemeriksaan kredensial memastikan seed tersebut tidak lagi diterima; pemeriksaan yang tidak tersedia juga menolak publikasi.

### Build produksi {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Bundel hasil kompilasi ditempatkan di `webapp/dist/`. Bundel ini **tidak** disajikan
oleh daemon secara langsung — `omnitron webapp start` meluncurkan kontainer
`omnitron-nginx` yang me-mount `dist/`, menyajikannya pada
`:9800`, dan melakukan reverse-proxy `/netron/*` ke listener HTTP
daemon (`:9801`) serta `/ws` ke transport WebSocket miliknya (`:9802`).

Kontainer nginx yang sedang berjalan dapat membaca direktori ini secara langsung. Untuk validasi
saat Console melayani lalu lintas, gunakan [build terisolasi](#publishing-console-updates)
dari root repositori Omni. Direktori output harus baru.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Aktifkan backend dan frontend secara bersamaan ketika sebuah perubahan menambahkan layanan RPC.
`OmnitronAccess` dan `OmnitronTerminal` didaftarkan selama startup master;
menyalin aset browser saja tidak dapat mengaktifkannya. Rencanakan restart daemon di sekitar
beban kerja yang diawasi, verifikasi layanan baru melalui CLI, lalu alihkan
aset yang disajikan. Simpan frontend sebelumnya agar tersedia untuk rollback.

Sebelum restart, catat status setiap aplikasi dan status proses anaknya,
bukan hanya jumlah total yang online. Periksa bahwa executable native masih ada,
bahwa graf dependensi terpasang me-resolve instance Titan yang dimaksud, dan
bahwa pemeriksaan runtime yang imutabel lulus. Proses yang berjalan lama dapat tetap sehat
setelah dependensinya di disk menjadi tidak kompatibel dengan startup baru.

Pertahankan backend, frontend, konfigurasi, snapshot basis data yang konsisten,
lockfile, dan artefak dependensi aktual sebelumnya. Revisi sumber atau
manifes hash saja tidak dapat merekonstruksi runtime tertaut-pengembangan yang tidak diarsipkan.
Jangan mengganti hash integritas lama suatu eksperimen untuk menerima dependensi baru;
daftarkan kelanjutan yang terpisah dan pertahankan hasil sebelumnya.

Setelah aktivasi, verifikasi izin efektif dengan `omnitron access show`,
bandingkan setiap proses yang sebelumnya berjalan dengan baseline, dan periksa kesehatan aplikasi
selain status proses. Uji tampilan admin, operator, dan viewer,
pencabutan sesi, serta koneksi SSH yang diverifikasi secara independen. Verifikasi bahwa
perubahan kepercayaan dan peristiwa siklus hidup terminal muncul di Audit. Hapus akun pengujian sementara
dan tutup shell pengujian setelah verifikasi.

### Membuka webapp {#open-the-webapp}

| Perintah | Efek |
| ------- | ------ |
| `omnitron webapp build` | Mengompilasi bundel (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Memulai kontainer `omnitron-nginx` yang menyajikan aset statis + gateway (`-f`/`--force` membuatnya ulang) |
| `omnitron webapp stop` | Menghentikan dan menghapus kontainer nginx |
| `omnitron webapp status` | Melaporkan apakah kontainer console sedang berjalan / sehat |
| `omnitron webapp open` | Membuka webapp yang sedang berjalan di browser sistem (memulainya terlebih dahulu jika berhenti) |

Semua perintah siklus hidup Console mendukung `--json` dengan satu hasil terstruktur dan
tanpa prosa progres. Tindak lanjut yang gagal setelah startup berhasil dilaporkan sebagai
`outcome: "applied"`, alih-alih menyiratkan bahwa Console dihentikan lagi.
Gunakan `omnitron --json webapp status` untuk memeriksa status kontainer yang teramati;
lihat [Output CLI dan hasil siklus hidup](./cli.md#webapp-console-ui).


## Pengalih proyek {#project-switcher}

Header menampilkan ruang kerja yang disebutkan oleh URL saat ini. Gunakan menu ruang kerja untuk mengunjungi kembali sebuah proyek. Membuka tautan ke proyek lain membawa Anda ke pemilik sumber daya tersebut, bahkan di tab baru. Tombol Back browser kembali ke alamat sebelumnya beserta filter stack-nya.

## Data kosong dan tidak tersedia {#empty--error-states}

Inventaris yang selesai dengan nol entri menampilkan status kosong. Kegagalan baca awal
menampilkan kesalahannya dan tindakan coba lagi. Ketika penyegaran gagal setelah
keberhasilan sebelumnya, halaman yang mempertahankan observasi terakhir menandainya sebagai basi.
Penolakan akses membersihkan pembacaan terproteksi di tampilan yang terdampak. Respons terlambat
dari tampilan sebelumnya tidak dapat mengisinya kembali. Periksa ruang kerja saat ini
dan izin sebelum mencoba lagi.

## Karakteristik performa {#performance-characteristics}

- **Code-splitting** — setiap halaman menggunakan `React.lazy`.
- **HMR** — Vite + SWC; instan saat dev.
- **Polling + push** — halaman melakukan polling ke daemon pada suatu interval dan
  store realtime `zustand` bersama menerapkan peristiwa yang di-push; tanpa
  lapisan cache TanStack/React Query.
- **WebSocket** untuk pelanggan `OmnitronEvents` — satu
  soket `DaemonWsClient` per tab.

## Menambahkan halaman baru {#adding-a-new-page}

1. Tempatkan halaman di bawah `src/pages/` dan daftarkan rute lazy-nya di `src/routes/index.tsx`.
2. Deklarasikan cakupan sistem atau proyek halaman tersebut, izin RPC yang diperlukan, dan dukungan filter stack di `src/routes/navigation.tsx`. Sidebar, palet perintah, dan guard rute membaca definisi yang sama. Gunakan pembangun URL ruang kerja bersama untuk tautan ke sumber daya.
3. Lakukan pembacaan melalui layanan Netron bertipe di `src/netron/client.ts`. Gunakan kembali inventaris bersama untuk data proyek dan `usePolledResource` untuk pembacaan yang disegarkan secara independen.
4. Uji entri langsung, perubahan ruang kerja, dan peran dengan hak istimewa paling rendah yang dapat menggunakan halaman tersebut.

## Anti-pattern {#anti-patterns}

- **Menyimpan rahasia di `localStorage`.** Gunakan hanya untuk token autentikasi;
  untuk rahasia yang sebenarnya, `OmnitronSecrets` milik daemon adalah tempat yang
  tepat.
- **Melakukan polling alih-alih berlangganan.** Ketika `OmnitronEvents`
  sudah memancarkan perubahannya, gunakan itu — menghemat banyak
  roundtrip RPC ke daemon.
- **Melewati `AuthGuard`.** Setiap rute terproteksi harus berada
  di bawah pembungkus `<AuthGuard>`; pemeriksaan autentikasi ad-hoc per halaman
  cenderung menyimpang.
- **Memanggil daemon secara langsung dengan `fetch`.** Gunakan proxy layanan
  bertipe dari `src/netron/client.ts` — proxy tersebut membawa
  token bearer dan memberi Anda tipe end-to-end dari DTO daemon.

## Administrasi SSH dan peran {#ssh-and-role-administration}

[Ruang kerja SSH](./terminal.md) menyediakan tab terminal independen, tampilan terpisah, pencarian, tinjauan tempel, dan siklus hidup CLI/backend bersama melalui Xec. Halaman ini dimuat secara lazy dan tetap ter-mount di seluruh navigasi setelah penggunaan pertama.

[Akses](./access.md) menampilkan kebijakan daemon yang sedang berjalan kepada setiap peran manusia. Administrator dapat membuat akun, mengubah peran, dan mencabut sesi. Perubahan akun dan baris auditnya di-commit secara bersamaan; kueri direktori akun tidak pernah mengembalikan hash kata sandi atau rahasia faktor kedua.

## Navigasi ringkas dan pengguliran {#compact-navigation-and-scrolling}

Halaman Console menggunakan satu jalur breadcrumb untuk lokasi dan navigasi. Judul tingkat satu yang tersembunyi dan judul tab peramban mempertahankan nama halaman demi aksesibilitas. Crumb induk menggunakan perutean sisi klien, sehingga berpindah antarbagian tetap mempertahankan ruang kerja yang terpasang beserta sesi SSH-nya. Aksi halaman tetap berada di samping jalur tersebut; judul konten tetap mengidentifikasi kartu dan subbagian.

Item bilah samping yang aktif mengidentifikasi bagian yang memiliki sumber daya yang sedang dibuka. Breadcrumb induk menaut ke inventaris yang dapat dibaca oleh operator. Tombol Back pada peramban memulihkan halaman perujuk beserta ruang kerja dan filter aslinya.

Shell aplikasi mengisi viewport yang tersedia. Header, navigasi, dan bilah statusnya tetap berada di dalam jendela, sementara halaman biasa menggulir di area utama. Panel SSH dan kanvas topologi mengelola pengguliran internalnya sendiri. Bilah status secara progresif menyembunyikan detail sekunder pada layar sempit sambil tetap mempertahankan informasi koneksi dan kesehatan aplikasi. Token tema Prism menyediakan warna latar belakang terminal, teks, kursor, dan seleksi.


### Umpan balik untuk operasi {#feedback-for-operations}

Pekerjaan yang dipicu pengguna merespons secara langsung di titik aksinya. `OperationStatus` bersama milik Console menampilkan nama operasi, konteks yang relevan, dan waktu tunggu yang telah berlalu; tombol pemuatan MUI mencegah pengiriman berulang. Setelah sepuluh detik, status secara eksplisit menyatakan bahwa operasi masih menunggu konfirmasi. Ini adalah indikator menunggu, bukan perkiraan progres. Pembaca layar menerima status operasi tanpa pembaruan suara setiap detik; preferensi reduced-motion tetap dihormati.

Koneksi/penutupan SSH, pembukaan dan penyimpanan berkas, kontrol transfer, perubahan akun dan peran, impor stack, pembacaan/perencanaan/perubahan topologi, penyimpanan definisi otomasi, pembersihan rilis, dan penyegaran node manual menggunakan umpan balik ini. Galat tetap berada di dialog atau ruang kerja tempat operasi diminta. Mutasi tidak dicoba ulang secara otomatis. Batas waktu permintaan yang habis tidak boleh digambarkan sebagai bukti bahwa operasi jarak jauh gagal atau dibatalkan.

Selama penyegaran latar belakang, tampilan terotorisasi saat ini dapat mempertahankan hasil pembacaan terakhir yang berhasil. Penyegaran eksplisit menampilkan status tunggunya sendiri. Transfer menyimpan progres byte/berkas dari daemon; unggahan yang menunggu publikasi tidak berarti selesai hanya karena semua byte telah dikirimkan.

Kontrak desain untuk setiap aksi baru adalah sama: pengakuan langsung, status tunggu yang jujur, hasil yang terkonfirmasi atau kegagalan yang dapat ditindaklanjuti, dan detail sesuai permintaan. Simpan umpan balik utama di samping kontrol pemula; hindari banner dan dialog duplikat. Penyelesaian yang tidak diketahui merupakan status tersendiri, bukan keberhasilan atau persentase yang dibuat-buat. Fokus papan ketik dan pengumuman status yang aksesibel merupakan bagian dari aksi tersebut, bukan mode interaksi tambahan.

CLI dan agen harus menerima kategori hasil dan ID diagnostik yang sama dengan Console. Dalam HTTP RPC, galat numerik yang stabil membedakan akses ditolak (403), identitas hilang (401), konflik (409), dan otoritas tidak tersedia (503). Baik spinner maupun string galat berbahasa Inggris bukanlah kontrak otomasi.

### Membaca event log yang diperluas {#reading-an-expanded-log-event}

Event yang diperluas melanjutkan baris yang dipilih pada satu permukaan, dengan aksen level yang sempit dan konteks yang sejajar yang dipisahkan oleh pembatas tipis. Pesan multibaris mempertahankan pemisah baris dan token panjang membungkus di dalam viewport. Pada jendela sempit, pesan berpindah ke bawah waktu, aplikasi, dan levelnya, serta bidang metadata ditumpuk.

**Enter** atau **Space** pada baris akan memperluasnya. **Escape** menciutkan event dan mengembalikan fokus ke tombol pembuka. Bidang aplikasi, waktu event dan penangkapan, stream sumber, trace, dan label tetap dapat dibaca tanpa membuka kartu JSON. **Raw event** menampilkan rekaman asli secara lengkap, termasuk urutan penangkapan dan metadata penerimaan. **Copy JSON** menyalin rekaman tersebut dan melaporkan kegagalan papan klip dengan fallback teks yang dapat dipilih.

### Tabel, filter, dan overlay {#tables-filters-and-overlays}

`Table` dan `AdminDataTable` bersama milik Prism membatasi pengguliran horizontal di dalam `TableViewport`. Fokuskan area tabel bernama untuk menggulir dengan papan ketik; baris dengan `onRowClick` juga menerima Enter dan Space tanpa mencegat tautan atau tombol bersarang. Paginasi tetap berada di luar baris yang digulir dan menyesuaikan tata letak saat kontainernya sempit. `maxHeight` membatasi baris, bukan paginasi. Console memberi tabel operasional yang lebar lebar minimum yang terbaca alih-alih memadatkan kolom-kolomnya ke dalam jendela.

Audit adalah riwayat aksi control-plane khusus administrator di seluruh proyek; pemilih ruang kerja tidak mempersempit cakupannya. Filter sumber daya, aksi, dan aktor bersifat eksplisit. Setiap baris menampilkan stempel waktu ringkas, aksi, hasil, dan aktor. Perluas baris dengan klik, Enter, atau Space untuk membaca waktu persis, sumber daya, asal, dan detail terstruktur melalui perender bidang yang sama seperti log aplikasi. Escape menciutkan detailnya. Pengenal yang panjang membungkus di dalam baris.

Lencana aktor mempertahankan perbedaan antara **Local client** (`omnitron-local`, CLI, atau MCP yang diterima melalui soket Unix privat), **System** (aksi daemon itu sendiri), **Service** (prinsipal control-plane lain), dan **User** (akun Console). Identitas lengkap yang tersimpan tetap tersedia di detail; lencana tidak mengarang nama pengguna atau menggabungkan prinsipal yang berbeda.

**Load older** membekukan halaman yang terlihat dan mengikuti ID entri terakhir. Server mengurutkan stempel waktu yang sama berdasarkan ID dan membandingkan stempel waktu di dalam PostgreSQL, sehingga presisi stempel waktu JavaScript yang lebih rendah tidak dapat melewatkan rekaman. **Resume** atau **Refresh** kembali ke halaman terbaru. Kursor yang terhapus memerlukan penyegaran; riwayat yang tidak tersedia tidak direpresentasikan sebagai jejak kosong yang sehat. Detail terstruktur dibatasi dan kredensial disunting baik saat penulisan maupun pembacaan, termasuk larik bersarang dari rekaman lama. Placeholder `[object]` historis tidak dapat memulihkan informasi yang tidak pernah disimpan.

Akses menggunakan menu aksi akun yang ringkas, referensi peran yang dapat diciutkan, dan pencarian izin yang dapat dibersihkan dengan status tanpa kecocokan yang eksplisit. Izin tetap berasal dari daemon; penataan ulang visual tidak mengubah kebijakan.

Formulir dan menu mewarisi penimpaan MUI dari Prism. Dialog mengisi viewport kecil menggunakan `100dvh`; kontennya menggulir sementara tombol aksi tetap terjangkau. Label menu yang panjang membungkus, pasangan formulir bertumpuk pada jendela kecil, dan aksi akun sekunder mengembalikan fokus papan ketik ke pemicunya saat ditutup. Buka dialog konfirmasi untuk meninjau suatu operasi; sekadar membuka menu atau formulir tidak mengeksekusinya.

Pemilihan ruang kerja menggunakan menu MUI dan spasi Prism yang sama dengan aksi baris, kontrol Select, dan menu konteks. Grup menu memiliki jarak pembatas yang simetris, dan menu menggulir di dalam viewport sebagai satu area papan ketik. Tombol panah berpindah antar-item; Home/End mencapai ujung-ujungnya. **Add project** membuka formulir pendaftaran yang ada dan hanya ditawarkan dengan `OmnitronProject.addProject`; membuka formulir tidak mendaftarkan apa pun.

Jalankan semua pengujian Console dengan `pnpm --dir apps/omnitron/webapp test`. Perintah ini mencakup pengujian `test/webapp` dan `webapp/src` yang ditempatkan bersama menggunakan alias yang sama dengan rangkaian paket, termasuk titik koneksi node topologi yang sebenarnya.

Console meneruskan `omnitronTheme` bersama dari Prism ke `PrismProvider`. Tema ini menyediakan permukaan terang dan gelap, geometri komponen, dan status interaksi.

## Ruang kerja otomasi {#automation-workspace}

Administrator menggunakan **Pipelines** untuk menyunting dependensi tugas, memilih target eksekusi, dan meninjau definisi persisnya sebelum memulai eksekusi. Buka eksekusi yang tercatat untuk memeriksa langkah dan keluarannya. [Eksekusi dan pemulihan pipeline](./automation.md)

**Flows** menghubungkan sumber, keputusan, dan keluaran. Administrator dapat menguji contoh event dan memeriksa efek yang diusulkan sebelum mengaktifkan grafik di ruang kerja yang dipilih. [Membangun alur event](./flows.md)

**Agent Studio** menghubungkan operator ke tim melalui konektor langganan lokal. Di ruang kerja sistem, sebuah wawancara dapat merekomendasikan pemula proyek. Di ruang kerja proyek, percakapan dimiliki oleh proyek tersebut dan dapat dibatasi ke satu stack. Operator meninjau proposal tersebut. Pembuatan berkas dan penerapan menggunakan izin serta proses peninjauan dari layanan masing-masing. [Coba Agent Studio](./studio.md#try-agent-studio)

## Konfigurasi watch {#watch-configuration}

Mengaktifkan kembali watch menggunakan konfigurasi boot atau muat ulang terakhir yang diterima daemon, termasuk konfigurasi yang dipilih dari proyek terdaftar. Ini tidak menemukan ulang konfigurasi yang tidak terkait dari direktori kerja pemanggil. Pemantau build untuk aplikasi terdaftar muncul di status watch yang sama dengan pemantau berkas klasik.

Pembacaan definisi, build awal, dan pembangunan ulang watch menyelesaikan label sumber kompilator dan diagnostik relatif terhadap entri sumber. Hal tersebut tidak bergantung pada direktori kerja proses pengendali. Sumber paket ruang kerja dikompilasi di bawah kebijakan resolusi yang sama; paket yang terpasang mempertahankan identitas dependensi runtime-nya.


## Ruang kerja berkas {#file-workspace}

[Files](./files.md) menyediakan dua lokasi node bertab yang independen, penyuntingan teks dengan pemeriksaan versi, dan penyalinan lintas node yang tahan lama. Tab Prism dan viewport tabel berbagi shell Console; CodeMirror hanya dimuat saat dokumen dibuka. Jendela sempit mempertahankan kedua panel di balik sakelar A/B. Ekspor bawaannya adalah `/`, yang dibatasi oleh otorisasi administrator dan akun OS daemon; konfigurasi node dapat membatasi root, menjadikannya hanya baca, atau menonaktifkan akses. Memilih satu direktori menampilkan mode berkas arsip dan kemas-dan-pulihkan secara eksplisit, dengan format yang diperiksa pada node yang dipilih. Progres transfer membedakan snapshot, pengodean, byte jaringan, pemulihan, dan publikasi yang tidak lengkap; kegagalan pembersihan mempertahankan aksi coba ulang khusus.


## Kontrak API bersama {#shared-api-contracts}

Console dan CLI berbagi kontrak wire yang diekspor oleh `@omnitron-dev/omnitron/dto/services`. Cakupan pencadangan, kueri audit, kesehatan node, progres peluncuran, dan progres build rilis dideklarasikan di lapisan DTO umum; implementasi daemon menggunakan definisi yang sama. Ekspor tipe layanan yang ada tetap tersedia demi kompatibilitas. Pemeriksaan tipe Console tidak memuat implementasi daemon, basis data, atau layanan, dan pengujian regresi grafik kompilator menegakkan batas tersebut.

## Menerbitkan pembaruan Console {#publishing-console-updates}

Dari checkout sumber, `pnpm --filter @omnitron/console build` melakukan pemeriksaan tipe dan membangun ke direktori sementara sebelum menerbitkan. `omnitron webapp build` menggunakan jalur yang sama. Perintah ini tidak pernah membiarkan Vite mengosongkan direktori yang sedang dilayani oleh nginx.

Aset ber-hash diterima sebelum HTML baru diganti secara atomik, sementara direktori yang terpasang tetap di tempatnya. URL yang sudah ada tidak dapat mengubah byte-nya. Penerbit mempertahankan setidaknya tiga generasi dan masa tenggang tujuh hari; pembersihan hanya menghapus berkas yang tercatat dalam buku besar publikasinya yang byte-nya tidak berubah. Pembersihan ini tidak pernah memangkas berkas yang tidak terkait. Buku besar dan kunci penulis eksklusif berada di samping `dist`, di luar root web. Penerbit yang dihentikan paksa meninggalkan kunci beserta PID-nya untuk diperiksa; pastikan proses tersebut sudah berhenti sebelum menghapusnya.

Pembeku runtime (*runtime freezer*) menolak paket yang berisi direktori `webapp` tanpa `webapp/dist/index.html`. Sertakan Console bawaan yang lengkap sebelum membekukan; paket yang sengaja bersifat headless menghilangkan `webapp` sepenuhnya. Jangan pernah mengubah runtime yang telah disegel untuk menambahkan aset yang hilang: siapkan artefak yang lengkap, verifikasi, lalu aktifkan melalui alur kerja [serah terima backend](./backend-handoff.md) dan rekonsiliasi kontainer Console dengan `omnitron webapp start`.

Hanya respons aset yang berhasil yang di-cache: URL dengan hash konten bersifat imutabel; aset tanpa hash memerlukan validasi ulang setelah satu jam. Respons yang gagal, termasuk chunk yang hilang (404), menggunakan `Cache-Control: no-store`. Hal ini mencegah berkas yang hilang sementara membuat peramban tetap berada pada rute yang gagal setelah pemulihan. Peramban yang menyimpan kegagalan tersebut dalam cache dari versi lama mungkin memerlukan muat ulang paksa (*hard reload*).

Tab yang terbuka tetap mempertahankan build yang sudah dimuat. Console membandingkan ID build-nya dengan versi di `/console-version.json` menggunakan [pemantau pembaruan Prism](../frontend/prism/components.md#update-notices). Dua pemberitahuan menawarkan **Muat ulang** (*Reload*) untuk alasan yang berbeda.

- **Pembaruan Console tersedia.** Server melaporkan ID build yang berbeda.
- **Halaman ini tidak dapat dimuat.** Sebuah sumber daya gagal dimuat. Periksa koneksi sebelum menganggap bahwa build baru tersedia.

Rute yang gagal membiarkan editor dan terminal yang terbuka tetap terpasang. Simpan draf Anda dan periksa operasi yang tertunda sebelum memilih **Muat ulang**. Penjaga perubahan yang belum disimpan pada editor berkas juga berlaku untuk muat ulang eksplisit. Console tidak menyegarkan halaman atau mengulang perintah secara otomatis.

Dari root sumber Omni, gunakan `pnpm exec xec build-console --out-dir` dengan tujuan baru untuk memeriksa, memaketkan (*bundle*), dan memberi cap pada kandidat. Untuk menerbitkan dari checkout yang telah ditinjau, jalankan perintah berikut. Perintah ini membangun kembali dan memperbarui `webapp/dist` milik checkout tersebut.

```bash
pnpm exec xec build-console
```

Simpan checkout yang telah ditinjau sebelumnya, kunci, dan aset untuk pemulihan. Pembaruan khusus Console tidak memulai ulang daemon, aplikasi, atau worker eksperimen. Memperbarui kode backend tetap menjadi [operasi pemeliharaan daemon](./daemon.md#updating-a-source-runtime) yang terpisah.

Console mengonfigurasi mesin bagan yang digunakan oleh Prism dengan perender garis/area dan batang, legenda, interaksi papan ketik, bilah alat, ekspor, dan anotasi. Konsumen Prism lainnya tetap menggunakan mesin bawaannya. Tambahkan impor bagan lebih lanjut di `src/charts.ts` milik Console saat memperkenalkan jenis bagan lain. Chunk MUI/Emotion mempertahankan urutan inisialisasi sumber; uji aplikasi hasil build di peramban setelah mengubah aturan pemecahan chunk (*chunking*), bukan hanya mengandalkan kode keluar bundler yang berhasil.

Rangkaian regresi penerbit mencakup penggantian HTML yang terinterupsi, aset tab terbuka yang ada, konflik URL imutabel, dan retensi terbatas. Jalankan dengan `pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Cakupan historis dalam diagnostik node {#historical-coverage-in-node-diagnostics}

Pembacaan replikasi memisahkan antrean saat ini yang sehat dari cakupan sebelum tanda terima tahan lama (*durable receipts*) ada. Luaskan **History before receipts · coverage and gaps** untuk setiap rentang sumber yang diaudit, baris yang diperiksa/diharapkan, catatan yang ada dan yang dipulihkan, waktu verifikasi, presisi yang dipertahankan, dan riwayat sebelumnya yang tidak tersedia. Bagian ini menggunakan bukti yang sama dengan `omnitron node check`; lihat [prosedur pemulihan](./cluster.md#history-before-delivery-receipts).

Ketika pemulihan yang telah ditinjau menutup celah yang diketahui, bagian pengungkapan menampilkan penjelasan, waktu verifikasi, dan sumber bukti terpisahnya. Audit asli tetap tersedia; tidak ada peringatan yang belum terselesaikan yang dihapus oleh pembacaan antrean saat ini yang berhasil.


### Ekor log langsung dan riwayat lengkap {#live-log-tail-and-complete-history}

Kartu aplikasi dimulai dengan hingga 200 entri log. Dengan kursor, ekor log langsung (*live tail*) melakukan polling pada interval dua detik dengan jendela terbatas hingga 50 peristiwa yang cocok per polling dan mempertahankan hingga 2.000 baris di peramban. Jendela yang penuh ditandai secara eksplisit: lonjakan peristiwa dapat melebihi apa yang ditampilkan oleh ekor log. Gunakan rentang waktu historis dan paginasi untuk catatan basis data lengkap yang tersimpan, termasuk peristiwa yang datang terlambat dengan stempel waktu sumber yang lebih awal. Indikator penangkapan/jurnal dan pengakuan basis data menggambarkan penyimpanan tahan lama secara independen dari tampilan terbatas ini. Indikator ingesti yang sehat bukan merupakan klaim bahwa setiap baris yang tersimpan saat ini sedang tampil di layar.


### Rilis dan deployment saat ini {#releases-and-current-deployments}

Tampilan **Status deployment** (*Deployment state*) pada Rilis dan detail stack menggabungkan inventaris proyek yang ada dengan riwayat deployment. Tampilan ini menunjukkan jumlah aplikasi yang berjalan/terkonfigurasi secara aktual pada setiap stack serta keterjangkauan node. Deployment terakhir yang tercatat diberi tanggal dan ditautkan secara terpisah. Jumlah artefak tersimpan milik pengendali menggunakan filter proyek yang dipilih. Membangun artefak tidak memulai stack.

**History: test** adalah label historis yang netral. **Git: no remote branch** menggambarkan pengamatan kontrol sumber pada waktu build, bukan deployment lokal. Proses yang tidak membuktikan rilisnya saat ini menampilkan **Current release not reported**. Pembacaan yang gagal dan node yang tidak dapat dijangkau tetap berstatus tidak diketahui. Penyegaran inventaris menggunakan kembali penyimpanan ruang kerja bersama; mengganti proyek akan membuang jawaban yang terlambat dari ruang kerja lama.

Tanda terima peluncuran terverifikasi muncul terpisah dari riwayat deployment, dengan cakupan per node dan alasan konkret untuk bukti yang hilang atau bertentangan. **Periksa berkas terpasang** (*Inspect installed files*) memulai perbandingan baca-saja eksplisit dengan arsip yang tersimpan. Tindakan ini menampilkan progres dan memisahkan hasilnya yang berstempel waktu dari identitas peluncuran: berkas terpasang yang dimodifikasi, rilis dasar yang ambigu, dan backend node yang tidak didukung tidak menjadi rilis berjalan yang terverifikasi. Titik masuk yang cocok dilabeli sebagai pemeriksaan parsial, bukan integritas instalasi penuh.

`omnitron release status <project>` menggunakan model baca yang sama; tambahkan `--inspect-installed` untuk perbandingan disk sesuai permintaan yang sama. Lihat [Rilis dan verifikasi](./releases.md#understand-what-is-built-and-what-is-running) untuk batasan bukti, JSON, dan kode keluar.

## Lihat juga {#see-also}

- [CLI](./cli.md) — permukaan operator yang sama dari terminal
- [Referensi layanan](./services-reference.md) — setiap RPC yang dikonsumsi oleh webapp
- [Arsitektur](./architecture.md) — posisi webapp dalam sistem
- [Prism](../frontend/prism/index.md) — menyediakan klien RPC `@omnitron-dev/prism/netron` yang digunakan webapp, ditambah komponen UI pilihan (sebagian besar UI menggunakan MUI)
- [netron-browser](../frontend/netron/browser.md) — transport RPC peramban mendasar yang menjadi landasan klien netron milik Prism

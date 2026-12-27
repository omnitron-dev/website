---
sidebar_position: 11
id: "id/omnitron/console"
slug: "/id/docs/omnitron/console"
title: "Konsol web"
description: "Temukan aplikasi yang tepat, baca kesiapan dan metrik secara bersamaan, dan bandingkan tampilan Console dengan pemeriksaan CLI baca-saja."
locale: "id"
canonicalId: "omnitron/console"
canonicalSha256: "4e9cc27616ecb443"
---

# Konsol web {#web-console}

Console membantu Anda menjawab dua pertanyaan berbeda. **Apakah prosesnya online?**
Periksa instans dan generasinya. **Apakah prosesnya dapat melayani lalu lintas?** Periksa
pemeriksaan kesiapan aplikasi dan observasi terbarunya.

Pada instalasi yang Anda operasikan, jalankan `omnitron webapp status` terlebih dahulu. Saat
Console berjalan, buka URL pada laporan tersebut dan masuk. Pintasan
`omnitron webapp open` juga dapat memulai Console sementara jika sedang berhenti.
Gunakan perintah status untuk pemeriksaan baca-saja.

Panduan ini mengikuti [Console 0.4.40](https://github.com/omnitron-dev/omni/tree/v0.4.40/apps/omnitron/webapp).
Panduan ini menggunakan layanan Netron RPC yang sama seperti CLI. Ruang kerja yang dipilih
dan izin Anda menentukan data serta tindakan apa saja yang tersedia.

## Membaca peringatan {#read-a-warning}

Tangkapan layar menggunakan data sampel dari build pratinjau Console.
Bandingkan stack, kesiapan, dan metrik. Pilih gambar untuk membukanya dalam ukuran penuh.

<ConsoleGuide hydrate="visible" locale="id" />

1. Pada **Sample → staging → Overview**, bandingkan **Process** dan **Health**
   untuk `search`. Ketujuh aplikasi berstatus online. Satu melaporkan peringatan.
2. Buka **search → Overview**. Empat dari lima pemeriksaan lolos. Antrean indeks
   melaporkan 42 dokumen menunggu, dengan dokumen terlama mengantre 35 detik yang lalu.
3. Buka **Metrics**. Tiga permintaan mengembalikan 5xx sejak proses
   dimulai. Ubin latensi mencakup 60 detik dan grafik menampilkan lima
   menit. Anda tidak dapat menentukan waktu terjadinya galat hanya dari total tersebut.
4. Gunakan **View logs** pada ikhtisar aplikasi untuk memeriksa interval
   di sekitar peringatan. Periksa apakah antrean sedang
   terkuras sebelum Anda mempertimbangkan mulai ulang. Jumlahnya saja tidak dapat memberi tahu Anda
   apakah pengindeksan telah macet.

Untuk tampilan kedua dari stack yang sama, gunakan
[pembuat perintah baca-saja](./cli.md#inspect-one-stack) dengan proyek
`sample` dan stack `staging`. Jika salah satu nama berbeda dari target Anda saat ini,
beralihlah ke ruang kerja yang sesuai terlebih dahulu.

### Peluncuran mana yang sedang saya baca? {#which-launch}

Pada kartu aplikasi lokal, baca **Runtime → Generation** bersama
handle pengontrol dan ID proses. Sebuah aplikasi dapat mempertahankan namanya saat
dimulai ulang. Periksa ketiga panel ini sebelum menarik kesimpulan.

| Panel | Apa yang dicakup pembacaan | Apa yang perlu dilakukan selanjutnya |
| --- | --- | --- |
| **Overview** | Status proses dan kesiapan terpisah. Laporan dari generasi yang berbeda tidak dapat memverifikasi peluncuran ini. | Baca peringatan dan kegagalan terlebih dahulu. Jika laporan kedaluwarsa atau pembaruan gagal, periksa stempel waktu sebelum mengandalkan hasil sebelumnya. |
| **Logs** | Tail mengikuti handle aplikasi lokal. Ini dapat mencakup beberapa peluncuran. | Bandingkan waktu dengan peluncuran. Gunakan **Pause** untuk membaca jendela yang stabil dan **Refresh logs** untuk mengambil sekali. |
| **Metrics** | Agregat berlaku untuk handle lokal. Riwayat CPU dan memori memerlukan izin terpisah. | Pilih **History**, lalu **Data** untuk nilai terbaru, rata-rata, dan puncak. Tanda hubung berarti tidak ada sampel saat ini. Angka nol berarti nol yang terukur. |

**View logs** memindahkan fokus ke tab Logs. Tandai URL aplikasi
dengan `?tab=logs` atau `?tab=metrics`. Teks pencarian tidak dimasukkan ke dalam URL.
Mengganti panel menghentikan pembacaan latar belakang panel sebelumnya.

## Cakupan ruang kerja dan stack {#workspace-and-stack-scope}

**Omnitron** menampilkan pengontrol dan proses lokalnya. **Projects** membuka registri. Pilih sebuah proyek untuk bekerja dengan stack, aplikasi, dan deployment miliknya. Halaman seperti **Logs** dan **Topology** tersedia di kedua ruang kerja dan menampilkan inventaris yang sesuai.

Sebagai contoh, misalkan proyek `reports` dan `billing` sama-sama menjalankan aplikasi bernama `api` pada stack `dev`. Dari **Overview** sistem, buka baris `reports/dev/api`. Tujuannya adalah `/projects/reports/apps/dev/api`. Header mengidentifikasi proyek dan **Applications** aktif di bilah samping. Dengan akses inventaris, breadcrumb induk membuka daftar aplikasi. Tautan yang dibagikan, tab baru, dan muat ulang semuanya mengidentifikasi aplikasi yang sama. Tombol Kembali peramban mengembalikan Anda ke ruang kerja asal.

Pilih **All stacks** untuk inventaris lengkap proyek. Pilih sebuah stack untuk mempersempit daftar, misalnya `/projects/reports/apps?stack=dev`. Detail stack memiliki alamatnya sendiri, seperti `/projects/reports/stacks/dev`. Sebuah rilis termasuk dalam proyek build-nya dan dapat memiliki observasi dari beberapa stack. Memilih sebuah stack akan mempersempit observasi tersebut dan menetapkan target deployment awal.

Lencana ruang kerja menghitung jumlah stack proyek. Footer merangkum cakupan saat ini. Pada layar sempit, header hanya menampilkan nama stack. Buka pemilih untuk membaca nama yang panjang secara lengkap.

## Penempatan tindakan yang konsisten {#consistent-action-placement}

Kontrol kartu dan baris horizontal menempatkan penghapusan di tepi awal, dengan jarak
tambahan sebelum perintah biasa. Footer kartu menyatukan perintah biasa tersebut
di tepi akhir, dan grup membungkus ke baris baru pada layar sempit. Kontrol yang hanya berupa ikon
mengidentifikasi tindakan dan sumber dayanya untuk teknologi bantu.

Menu luapan menggunakan komponen bersama `RowActions`: perintah biasa di awal,
perintah destruktif di akhir di balik pemisah. Navigasi papan ketik mengikuti urutan
tersebut dan Escape kembali ke pemicunya. Dialog konfirmasi menempatkan Batal
sebelum konfirmasi destruktif eksplisit. Pengurutan ulang kontrol tidak pernah menghapus
pemeriksaan peran, pembatasan kepemilikan, status nonaktif, atau langkah konfirmasi.

## Satu model papan ketik {#one-keyboard-model}

Console menggunakan tiga tingkat fokus: **Console → wilayah ruang kerja → kontrol**.
Cincin fokus yang terlihat menandai kontrol yang aktif; pemilihan berkas tidak bergantung pada
kursor. Palet perintah menggunakan navigasi terotorisasi yang sama seperti bilah samping.
Perintah papan ketik memanggil tindakan yang sudah ada serta mempertahankan pemeriksaan izin,
dialog konfirmasi, dan status nonaktif.

| Cakupan | Tombol | Tindakan |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Cari halaman atau perintah yang tersedia |
| Console | Ctrl/Cmd+/ | Buka panduan papan ketik |
| Wilayah | F6 / Shift+F6 | Berpindah maju / mundur antara navigasi, alat, tabel, dan ruang kerja |
| Tampilan saat ini | `/`, R | Fokuskan pencarian yang tersedia; segarkan tampilan saat ini |
| Kontrol | Tab / Shift+Tab | Berpindah antar-kontrol; tombol panah mengoperasikan tab dan menu |
| Tabel | Up/Down, Home/End, Page Up/Down | Telusuri baris; Enter membuka, Space memilih, Escape kembali ke viewport |
| Daftar berkas | Tab / Shift+Tab | Masuk ke panel pada daftar berkasnya; beralih A/B, termasuk pada layar sempit |
| Berkas | Escape | Beralih antara daftar berkas dan kontrolnya |
| Daftar berkas | Shift+Up/Down, Space, Ctrl/Cmd+A | Perluas pilihan, alihkan status berkas, pilih entri yang dimuat |
| Berkas | Enter, Left/Right, Alt+Left/Right | Buka, direktori induk/terpilih, riwayat direktori |
| Berkas | Ctrl/Cmd+L | Sunting jalur saat ini |
| Berkas | F2, F4, F5, Delete | Ubah nama, buka/sunting, salin ke panel lain, pindahkan ke tempat sampah |
| Log | Home | Lompat ke log terbaru yang ditampilkan |
| Topologi | 0, 1 | Sesuaikan grafik ke layar, pulihkan skala yang mudah dibaca |

Memasuki panel berkas menggunakan Tab dari bilah samping, F6, atau fokus terprogram akan mendarat di
daftar berkasnya, sama seperti memilih baris dengan penunjuk. Tab kemudian beralih A/B.
Escape masuk ke alat panel, tempat navigasi Tab biasa tersedia; Escape
kembali ke daftar. Mengklik input atau pemilih secara sengaja mempertahankan perilaku
aslinya. F6 berpindah antar-wilayah ruang kerja, kecuali breadcrumb bersarang.
Tombol ini juga keluar dari input SSH; dalam dialog editor, tombol ini memutar tab, alat,
dan dokumen dialog tersebut, tidak pernah ke kontrol latar belakang. Pintasan lain dan input teksnya tetap berada di permukaan tersebut;
Console tidak mencegat perintah yang diketik, teks yang sedang disusun, atau peristiwa tombol yang sudah ditangani.
Dialog menangguhkan perintah latar belakang. Ruang kerja Files atau SSH yang dipertahankan dan tersembunyi
tidak dapat mengeksekusi pintasan untuk halaman lain.

Palet perintah menggunakan `CommandPalette` Prism; perilaku tabel dan pencarian bersama
berasal dari `TableViewport` dan `SearchInput` Prism. Bagian Console baru harus menggunakan
primitif ini dan `data-keyboard-region` untuk wilayah yang bermakna. Tombol
pencarian/penyegaran yang ada dapat mengekspos `data-console-command`; ruang kerja khusus
mendaftarkan tindakan konteks dengan `useConsoleActions`, yang hanya diaktifkan saat terlihat.
Hindari memasang listener keydown global lainnya. Pertahankan callback setiap perintah
agar dibagikan dengan kontrol penunjuknya, dan periksa ulang izin di batas RPC.

## Bukti dependensi dalam topologi {#dependency-evidence-in-topology}

Topologi menggabungkan status proses/kontainer yang terukur dengan hubungan yang dikonfigurasi.
`OmnitronProject.getTopology` menggunakan definisi aplikasi, resolver infrastruktur,
presedensi lingkungan, dan referensi brankas stack yang sama seperti pembuat peluncuran.
Diagnostik baca-saja menggunakan metadata bootstrap dan berkas konfigurasi yang tertangkap;
diagnostik ini tidak pernah mengimpor bootstrap aplikasi atau mengompilasi sumber aplikasi. Metadata
dipertahankan di seluruh serah terima backend. Ketika tidak ada deklarasi yang tertangkap yang tersedia,
dependensi berkas/lingkungan tetap ditampilkan dan cakupannya ditandai tidak lengkap.
Proses ini mengekstrak basis data, Redis, S3, dan endpoint layanan yang dideklarasikan ditambah `dependsOn`.
Tidak diperlukan konfigurasi grafik terpisah. Layanan bersama menerima tautan dari
setiap konsumen; endpoint eksternal adalah simpul terpisah dengan status **configured / unknown**
hingga ada bukti runtime yang independen.
Endpoint loopback lokal dapat cocok dengan kontainer bersama di proyek lain pada
daemon yang sama ketika layanan dan port terpublikasinya mengidentifikasi tepat satu penyedia.
Alamat loopback jarak jauh tetap berada pada simpul fisiknya; kecocokan yang ambigu tetap menjadi
endpoint yang dikonfigurasi. Tampilan sistem membatasi peringatan cakupan khusus aplikasi pada
aplikasi yang ditampilkannya, sedangkan tampilan proyek mempertahankan cakupan stack-nya.

Pilih sebuah simpul dan buka **Connections** untuk memeriksa penyedia, konsumen, dan
kunci konfigurasi yang membentuk setiap hubungan. Panah menunjuk dari konsumen ke
penyedia; tautan kepemilikan bertuliskan **Provisioned for**. Tautan dependensi putus-putus menggambarkan
konfigurasi, bukan lalu lintas yang terukur. Userinfo, jalur URL, parameter kueri, hash,
dan kredensial tidak pernah masuk ke respons topologi ini. Definisi yang hilang atau
dukungan backend yang tidak tersedia menghasilkan pesan data tidak lengkap, bukan
grafik kosong yang tampak lengkap.

Ruang kerja sistem menggabungkan aplikasi dan kontainer daemon ini dengan observasi stack
jarak jauh di seluruh proyek; ruang kerja proyek mempersempit inventaris tersebut. Ini bukan pelacakan paket: koneksi
arbitrer yang hanya dibuat di dalam kode aplikasi tidak disimpulkan, dan konfigurasi saat ini
mungkin berbeda dari proses yang belum dimulai ulang. Kontainer berwarna hijau
mengonfirmasi kesehatannya yang dilaporkan, bukan koneksi setiap konsumen kepadanya.

CLI mengembalikan bukti yang sama:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Jalur konsumen/penyedia menyisakan ruang untuk tautan dan menyusun ulang menjadi satu kolom pada layar
sempit. Memilih sebuah simpul akan menonjolkan koneksinya; inspektur juga menyediakan
representasi tekstual. Bidang kontrol muncul sekali sebagai ruang kerja sistem,
bukan sebagai proyek aplikasi kosong. Identitas paket membedakannya dari aplikasi
pengguna yang kebetulan bernama `omnitron`.

## Tumpukan teknologi {#tech-stack}

| Lapisan | Pilihan |
| ----- | ------ |
| Kerangka kerja | React 19 |
| Build | Vite 8 dengan `@vitejs/plugin-react-swc` |
| Perutean | `react-router-dom` 7 |
| Komponen UI | `@mui/material` (Emotion), dengan komponen tertentu dari `@omnitron-dev/prism` |
| Klien RPC | `@omnitron-dev/prism/netron` (`createMultiBackendClient`) melalui HTTP + WebSocket |
| Grafik | Prism `Chart` / `useChart` (ApexCharts yang dimuat secara malas) |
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
  - `app.tsx` — root <App/>
  - `routes/` — definisi router
  - `layouts/` — ConsoleLayout, AuthLayout
  - `pages/` — bagian Console yang dimuat secara malas
  - `components/` — blok penyusun UI bersama
  - `hooks/` — hook React kustom
  - `netron/` — klien Netron dan binding layanan daemon bertipe
  - `auth/` — sesi, izin efektif, dan akses halaman
  - `stores/` — store state zustand
  - `assets/` — ikon
  - `utils/`
  - `stubs/` — stub fs/path untuk modul bawaan Node yang ditarik oleh Prism
:::

## Peta rute {#route-map}

Sidebar dan command palette menggunakan tujuan, izin, serta lima kelompok tugas yang sama (**Workspace**, **Delivery**, **Observability**, **Infrastructure**, dan **Administration**). Header menyediakan pemicu berlabel **Commands** (`Ctrl/Cmd+K`) dan menu **Account** yang menampilkan nama pengguna dan peran Anda, pilihan tema eksplisit (**Light**, **Dark**, **Use system theme**), **Keyboard shortcuts**, serta **Sign out**. Daemon memeriksa setiap pembacaan atau tindakan saat Console memanggilnya. Setelah masuk, buka sumber daya berdasarkan workspace dan nama publiknya. Alamat yang tidak valid atau tidak berwenang akan menampilkan pemberitahuan tidak tersedia dengan tautan langsung ke halaman awal pertama yang dapat diakses tanpa memutar ulang kueri yang ditolak; bookmark yang disimpan memvalidasi izin dan stack yang ada sebelum menavigasi.

| Lokasi | Bagian | Contoh URL |
| --- | --- | --- |
| Sistem | Proyek, Node, Cadangan, Ruang kerja SSH, Berkas, Trace, Peringatan, Akses, Audit, Sistem, dan Pengaturan | `/projects`, `/nodes`, `/backups`, `/audit` |
| Proyek | Aplikasi dan Stack | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Keduanya | Ringkasan, Agent Studio, Rilis, Deployment, Pipeline, Log, Metrik, Topologi, Kontainer, dan Dashboard Builder | `/` dan `/projects/reports`, `/metrics` dan `/projects/reports/metrics?stack=dev` |

Aplikasi proyek lokal terbuka di bagian **Applications** pada proyeknya. Deployment jarak jauh membuka stack yang melaporkannya. Proses mandiri dimiliki oleh controller dan dapat diinspeksi dari **Overview** sistem. Izin akun untuk menginspeksi proses serta izinnya untuk memulai atau menghentikannya diperiksa secara terpisah.

## Halaman demi halaman {#page-by-page}

### Ringkasan {#dashboard}

Pilih proyek dan stack untuk melihat aplikasi di dalamnya, termasuk aplikasi yang teramati pada node jarak jauh. Di workspace sistem, inventaris mencakup proses daemon ini. Ringkasan menghitung aplikasi yang online dan stack yang berjalan, serta menjumlahkan CPU dan memori residen yang dilaporkan untuk pilihan tersebut.

Baca **Process** dan **Health** secara bersamaan. Sebuah aplikasi dapat berstatus online sementara health probe-nya gagal. **Health unknown** berarti controller tidak memiliki hasil pengamatan. Kegagalan yang terkonfirmasi dan aplikasi yang mengalami degradasi muncul terlebih dahulu. Gunakan kolom pencarian aplikasi (**Filter applications**, tombol Escape akan menghapus teks sambil mempertahankan fokus) bersama dengan **Needs attention** untuk mempersempit tabel. Aplikasi yang dihentikan menyembunyikan angka placeholder nol untuk CPU, memori, uptime, dan restart; **Resource distribution** hanya mencakup aplikasi yang online. Jika URL memilih stack yang tidak lagi ada di dalam proyek, Ringkasan akan menampilkan peringatan beserta **View all stacks**. **Metrics** juga ditautkan langsung dari workspace sistem. Dengan akses yang sesuai, nama lokal akan membuka aplikasi tersebut dan nama jarak jauh akan membuka stack yang melaporkannya.

Perluas **Resource distribution** untuk membandingkan enam pembacaan CPU atau memori terbesar dalam pilihan tersebut. Mulai Console 0.4.13, judul dan ikon chevron berbagi satu tombol toggle yang sama. Pengguna papan ketik dapat memfokuskannya dengan Tab dan mengaktifkannya dengan Enter atau Space. Skala mengikuti pembacaan terbesar. Penggunaan CPU dapat melebihi 100% saat beberapa core digunakan. Penyegaran yang gagal akan mengidentifikasi sumbernya dan mempertahankan pembacaan terakhir yang tersedia. Sebelum pembacaan inventaris pertama berhasil, Console menampilkan galat dan menawarkan **Retry**. Polling berkala dijeda saat tab disembunyikan.

### Daftar & detail aplikasi {#apps-list--detail}

Buka **Applications** di dalam suatu proyek. Setiap baris mengidentifikasi satu deployment beserta stack, status proses, kesehatan yang teramati, instance, PID, uptime, CPU, dan memorinya. Cari berdasarkan nama aplikasi atau stack, atau saring berdasarkan status proses. Menghapus filter tersebut akan memulihkan inventaris di dalam stack yang dipilih.

Untuk aplikasi lokal, **Overview** menampilkan pengukuran proses dan pemeriksaan kesehatannya. **Logs** menampilkan entri log dan filter levelnya. **Metrics** memuat riwayatnya saat dibuka. Operator dengan izin yang sesuai dapat memulai aplikasi yang dihentikan, me-restart atau menghentikan aplikasi yang sedang berjalan, atau menyegarkan pengamatan. Setiap baris memvalidasi handle aplikasi berkualifikasinya dan menahan kunci in-flight sinkron per handle sehingga klik bersamaan pada satu proses tidak dapat menggandakan perintah sementara baris lainnya tetap responsif; galat tetap terbatas pada proyek, stack, dan handle tersebut. Jika sebuah perintah melewati batas waktu atau kehilangan konfirmasi RPC-nya, Console menyarankan untuk memeriksa proses sebelum mencoba lagi dan menyegarkan inventaris alih-alih melaporkan kegagalan sebagai kepastian. Tindakan siklus hidup jarak jauh berada di bawah stack target.

### Stack {#stacks}

**Stacks** menampilkan kartu untuk cakupan saat ini, termasuk status runtime, aplikasi yang online dan yang terkonfigurasi, serta jumlah node.

Buka sebuah stack untuk menginspeksi runtime-nya. Ringkasan menampilkan kesiapan, cakupan (termasuk `X/Y nodes observed` saat inventaris aplikasi bersifat parsial), kesehatan replikasi (menandai `Check replication on N node(s)` saat sebuah node melaporkan tingkat keparahan atau galat terakhir meskipun antrean saat ini berjalan), serta setiap kegagalan atau masalah preservasi yang teramati (`Not ready`). **Runtime** mencantumkan aplikasi dan infrastruktur bersama tombol toggle **Process details** yang menjaga kolom PID, uptime, dan single-instance tetap diciutkan hingga diminta. **Releases & history** memuat bukti peluncuran dan hasil yang tercatat secara lazy saat dibuka dan melakukan polling status rilis hanya saat aktif. **Configuration** menampilkan deklarasi dan kebijakan infrastruktur. Bagi operator dengan izin perubahan, tab ini menjadi **Configuration & actions**. Operasi start, deploy, dan stop menggunakan jalur peninjauan dan otorisasi normal.

Stack dengan penghentian bertanda tangan yang terkonfirmasi menawarkan **Resume installed apps** kepada operator. Halaman detail menampilkan tanda terima setiap target, aplikasi yang terkonfirmasi, dan alasan kegagalannya. Setelah pemulihan parsial atau tanda terima lama, **Review new stop…** membuka inventaris untuk peninjauan baru. Lihat [Lanjutkan aplikasi terpasang](./projects.md#resume-installed-applications).

**Diagnose**, pada kartu stack atau halaman detailnya, membuka laporan kesiapan sesuai permintaan. Fitur ini terpisah dari Start: ia tidak pernah melakukan provisi layanan, memulai aplikasi, menjalankan perintah kesehatan kontainer, atau menerapkan migrasi. Indikator progres langsung muncul; hasilnya menyertakan waktu pengamatan, alasan individual, dan tindakan selanjutnya. **Needs attention** menyembunyikan pemeriksaan yang telah terverifikasi. Penyegaran yang gagal mempertahankan laporan sebelumnya dan menandainya sebagai usang.

Laporan membedakan **Verified**, **Planned change**, **Blocked**, dan **Not verified**. Kontainer PostgreSQL yang belum ada dapat menjadi pembuatan yang direncanakan; nama yang dimiliki oleh stack lain atau port yang sudah terpakai merupakan pemblokir. Image yang hilang memerlukan pull; named volume yang hilang akan dimulai dalam keadaan kosong. Bind mount yang hilang akan memblokir startup alih-alih diperlakukan sebagai direktori konfigurasi kosong yang dapat digunakan.

Diagnosis baca-saja menggunakan deklarasi bootstrap yang tersimpan dan konfigurasi aplikasi statis saat ini. Deklarasi yang hilang atau berubah tetap tidak terverifikasi. Administrator dapat menggunakan **Refresh declarations…**, yang secara eksplisit mengimpor kode proyek tepercaya dalam proses terisolasi, lalu mengulang diagnosis. Izin ini terpisah dari izin untuk melihat laporan.

Implementasi pertama memeriksa prasyarat Docker lokal. Untuk stack jarak jauh, fitur ini memvalidasi konfigurasi dan penempatan, tetapi secara eksplisit membiarkan prasyarat host target tidak terverifikasi; ia tidak pernah menggunakan Docker milik workstation ini sebagai bukti untuk node jarak jauh. Gunakan diagnostik Nodes dan `omnitron infra inspect project/stack` untuk bukti pelengkap RPC dan layanan host. Kredensial basis data, skema, migrasi, dan keberhasilan startup aplikasi tetap berada di luar pemeriksaan ini.

Rasio stack dan aplikasi masing-masing berarti **berjalan / terkonfigurasi** dan **deployment online / terkonfigurasi**. Proyek dengan satu stack jarak jauh yang berjalan dan satu stack lokal yang berhenti menampilkan `1/2 stacks`, dan enam aplikasi yang dideklarasikan di kedua stack menampilkan `6/12 apps`. Memilih stack lokal saja memberikan `0/1` dan `0/6`. Footer dan dasbor membaca stack dan aplikasi dari respons inventaris yang sama; jawaban yang terlambat tidak dapat menggantikan penghitung workspace lain. Pengamatan yang gagal mempertahankan jumlahnya dengan penanda usang. Menu workspace menampilkan total stack terkonfigurasi untuk proyek yang tidak aktif alih-alih menampilkan status yang tidak teramati seolah-olah aktif.

Kartu rilis stack lokal melabeli pilihan permanennya sebagai **Release for next start**. Buka **Deploy release…** untuk memeriksa sebuah rilis. **Prepare release** memverifikasi berkasnya sebelum jendela pemeliharaan. Jika deklarasi kandidat hilang atau usang, administrator dapat memilih **Update declarations…** untuk rilis dan stack tersebut. Dialog memeriksa admisi kembali setelah pengambilan data. **Inspect stack** membuka target saat prosesnya yang berjalan saat ini harus dihentikan.
Setelah penghentian yang terkonfirmasi, **Deploy** memulai kode yang dipilih. **Use working tree…** muncul pada stack lokal yang berhenti yang mengizinkan peluncuran dari sumber. Fitur ini memulai stack dari direktori terdaftarnya dan mengubah pilihan untuk restart di masa mendatang.

Di **Review stop…**, aktifkan **Keep infrastructure** untuk hanya menghentikan aplikasinya. Konfirmasi berubah menjadi **Stop applications**, dan inventaris melabeli sumber daya yang dipertahankan sebagai **Containers kept**. Jika opsi dimatikan, **Stop stack** menghapus daftar **Containers to remove** setelah aplikasi keluar. Mengganti mode akan membuang peninjauan sebelumnya dan mengambil digest baru; konfirmasi tetap dinonaktifkan saat peninjauan pengganti sedang dimuat, belum lengkap, atau tidak didukung oleh controller. Seorang viewer dapat menginspeksi inventaris yang sama, tetapi tidak dapat mengeksekusi salah satu dari kedua penghentian tersebut. Kontainer yang dipertahankan tetap terlihat di diagnostik runtime meskipun status aplikasi adalah **Stopped**. Kedua mode tidak menghapus rilis yang dipilih, dan keduanya menonaktifkan pemulihan otomatis aplikasi hingga ada perintah start eksplisit.

ID yang dipilih merupakan maksud peluncuran. Kesehatan aplikasi saat ini dan setiap bukti rilis dari pemiliknya menggambarkan eksekusi aktual. Catatan transfer atau ID yang dipilih saja tidak dapat memastikan bahwa setiap proses yang berjalan telah memuat rilis tersebut. Lihat [Sematkan stack lokal](./releases.md#pin-a-local-stack) untuk batasan CLI dan pemulihan data.

### Log {#logs}

Penampil global mencakup log aplikasi lokal maupun yang direplikasi. Pilih satu handle aplikasi secara spesifik dan, secara opsional, node jarak jauh yang terdaftar. Nilai defaultnya tetap log daemon; memilih **All Apps** akan menghapus filter aplikasi tersebut.

**Nodes → Diagnostics → Running on this node → Logs** membawa aplikasi sekaligus node registri ke `/logs?app=…&node=…`. Cara ini berfungsi untuk aplikasi yang proyek produksinya tidak terdaftar di mesin lokal. Diagnostik yang sama menampilkan penilaian kesehatan setiap aplikasi beserta pemeriksaan individualnya secara terpisah dari status prosesnya: proses yang sedang online tetap dapat memiliki antrean email yang tidak sehat.

Diagnostik melaporkan transport RPC, autentikasi, kesegaran heartbeat, dan waktu percobaan ulang secara terpisah dari backlog replikasi dan acknowledgement. Kegagalan pembacaan mempertahankan penyebabnya alih-alih tampil sebagai antrean kosong atau node yang belum diperiksa. Perbaikan historis menampilkan jumlah terverifikasi dan dipulihkan secara terpisah; jurnal rekonsiliasi yang tidak dapat dibaca tetap ditampilkan sebagai peringatan. Interpretasi yang sama tersedia melalui `omnitron node check <id>`; lihat [diagnostik operasional](./diagnostics.md#rpc-connection-and-replication).

Diagnostik memisahkan saluran replikasi dari relay telemetri opsional. Setiap node yang telah diperbarui memaparkan observasi relay-nya: controller dapat melaporkan agregator basis data lokal; worker secara eksplisit melaporkan **not applicable** dan mengarahkan ke replikasi yang tahan lama (durable replication). Endpoint yang tidak ada pada backend versi lebih lama tetap berstatus **unavailable**, begitu pula kesalahan autentikasi dan konektivitas. CLI dan Console menafsirkan kontrak yang sama; ketiadaan data tidak pernah diubah menjadi pembacaan sehat atau tanpa kehilangan data yang dibuat-buat.

Mode langsung melakukan polling terhadap `OmnitronLogs.streamLogs`; rentang waktu dan halaman yang lebih lama menggunakan `queryLogs`. Keduanya menerapkan filter node, aplikasi, level, dan label yang sama. Paginasi riwayat membekukan batas `from` maupun `to` dan membaca ulang baris batas pada setiap halaman; jika riwayat bergeser di bawah kursor, Console akan meminta Anda untuk memuat ulang daripada melewatkan atau menggandakan entri. Menghapus filter tetap mempertahankan parameter URL proyek dan stack yang dipilih. Pencarian aplikasi, node, dan pesan tetap terlihat. **Filters** memperluas tampilan label, level, rentang waktu, dan perintah CLI yang dapat disalin; jumlahnya menampilkan grup filter lanjutan yang aktif meskipun panel sedang diciutkan. Menciutkan panel ini tidak mereset kueri. Pesan menempati baris terpisah pada layar sempit dan dapat diperluas dengan Enter, Spasi, atau pointer, termasuk entri tanpa metadata terstruktur. Warna teks dan tingkat keparahan mengikuti tema terang atau gelap yang aktif.
Pencarian mencocokkan teks pesan secara harfiah pada rekaman yang tersimpan. Filter level mencocokkan setiap level yang dipilih secara tepat pada tampilan langsung maupun historis. Pilih `unknown` untuk menemukan pesan yang sumbernya tidak menyertakan tingkat keparahan yang dapat dikenali. Untuk pilihan yang sama pada node jarak jauh, gunakan `omnitron logs <app> --node <node> --level unknown`. Filter CLI berperingkat seperti `--level warn` juga menyertakan tingkat keparahan yang lebih tinggi. Perluas baris untuk memeriksa node sumber dan metadata terstrukturnya.

Kontrol salin menyediakan `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` untuk cakupan aplikasi/node yang dipilih. Filter pencarian, level, dan waktu tidak disertakan dalam perintah dasar tersebut; `--grep` pada CLI merupakan ekspresi reguler.

### Metrik {#metrics}

**Metrics** menggunakan grafik Prism untuk CPU dan memori residen, dengan jendela waktu 5 menit, 15 menit, dan 1 jam. Bucket-nya masing-masing merupakan rata-rata 10 detik, 30 detik, dan 1 menit. Label waktu menggunakan zona waktu lokal peramban; nilai byte menggunakan satuan biner (KiB, MiB, GiB). CPU tidak dibatasi pada 100%.

Di ruang kerja sistem, kartu-kartu merangkum proses milik controller. Di dalam proyek, kartu tersebut menghitung aplikasi pada stack yang dipilih, menggunakan inventaris yang sama dengan **Applications**. Riwayat mempertahankan identitas metrik, aplikasi, dan node pelapor. Alias stack jarak jauh diselesaikan dari deployment stack dan registri node; nama aplikasi yang cocok di mesin lain tidak disertakan. Total aplikasi adalah pengaturan default; garis proses anak bersifat opsional (opt-in) dan tidak boleh ditambahkan ke total induk.

- Pilih chip seri dengan pointer atau papan ketik untuk menyembunyikan/menampilkannya.
- **Data** membuka tabel yang dapat digulir dengan papan ketik berisi nilai terbaru, rata-rata, puncak, jumlah sampel, dan waktu sampel terakhir. Rata-rata dan puncak menggambarkan bucket yang dikembalikan, bukan nilai ekstrem mentah di tingkat peristiwa.
- Bucket yang hilang memutus garis grafik. Jendela kosong dan kueri yang gagal memiliki status yang berbeda; pemuatan ulang yang gagal mempertahankan grafik sebelumnya beserta peringatan yang terlihat.
- **Live** mengontrol polling 10 detik. Pemuatan ulang manual tetap tersedia. Mengubah cakupan atau jendela waktu akan memuat pilihan tersebut satu kali meskipun Live sedang dijeda.
- Ingesti log secara eksplisit berlaku di seluruh daemon. Panel opsional **Log store** menampilkan jumlah kumulatif untuk semua proyek, terlepas dari jendela waktu yang dipilih. Pemindaian penyimpanannya hanya berjalan saat panel diperluas, paling banyak satu kali per menit secara otomatis.

Gunakan [Dashboard Builder](#dashboard-builder) di salah satu ruang kerja untuk menyusun panel. Grafik CPU dan memorinya menggunakan observasi tersimpan yang sama dengan halaman **Metrics** proyek.

### Topologi {#topology}

Tindakan **Workspace** membuka [editor target](./topology.md): draf berversi, validasi penempatan, bukti koneksi, dan penerimaan yang ditinjau. Target yang diterima terpisah dari konfigurasi deployment dan restart; migrasi runtime tidak dijalankan oleh editor.

`/topology` adalah diagram deployment yang dibangun dari `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status`, dan `OmnitronInfra.listContainers`. Diagram ini menampilkan mesin, aplikasi, layanan yang diprovisikan, dan gateway dari stack yang dipilih. Garis penghubung (edge) merepresentasikan kepemilikan/ketergantungan layanan yang dideklarasikan, bukan lalu lintas jaringan yang diamati. Pembacaan yang tidak lengkap diberi label secara eksplisit.

Grafik dibuka pada skala yang mudah dibaca (100% bila satu kartu muat), alih-alih mengecilkan setiap deployment agar masuk ke jendela. Kartu Prism yang ringkas menampilkan nama, status, dan pembacaan utama; daftar proses, pengidentifikasi image, dan konfigurasi lengkap tetap berada di inspektur. Grafik ketergantungan menggunakan jalur konsumen/penyedia dengan celah perutean yang jelas; pada layar sempit tampilannya menjadi satu kolom. Grafik tanpa bukti ketergantungan menggunakan kisi yang ringkas. Inspektur Connections menjelaskan bukti untuk setiap tautan.

Bilah alat menyediakan pencarian node, tampilan grafik dan daftar, pembesaran (zoom), penguncian penempatan, layar penuh, dan muat ulang. **Fit graph** menampilkan setiap node. Klik persentase untuk kembali ke skala yang mudah dibaca. Seret kanvas untuk menggeser (pan), cubit untuk memperbesar/memperkecil, atau tahan Ctrl/Command sambil menggulir untuk melakukan zoom. Saat kanvas memiliki fokus, tombol panah menggeser tampilan, `+` dan `-` melakukan zoom, `0` menyesuaikan grafik ke layar, dan `1` mengembalikan tampilan yang mudah dibaca. Peta mini memiliki inset di sekitar viewport-nya dan muncul ketika kanvas memiliki cukup ruang, termasuk saat inspektur sedang terbuka.

Seret kartu untuk mengubah posisinya. Kartu yang sedang fokus bergerak dengan tombol panah. Tahan Shift untuk memindahkannya lebih jauh. **Lock node positions** mencegah perpindahan yang tidak disengaja. Penempatan bertahan di seluruh polling dan pemuatan ulang di peramban ini untuk proyek dan stack yang dipilih. **Arrange nodes** menghapus penempatan tersebut dan memulihkan tata letak responsif. Mencari atau memilih node membawanya ke dalam tampilan pada skala yang mudah dibaca. Memindahkan kartu hanya mengubah posisinya di peta.

Tautan yang dideklarasikan menggunakan port yang berbeda dan membelok di sekitar kartu yang menghalangi. Ketergantungan bersama menggunakan jalur terpisah. Koneksi antarkartu di kolom yang sama memanfaatkan ruang kosong di sampingnya. Kanvas lebar menempatkan grup deployment secara berdampingan. Layar sempit menampilkan satu kolom. Pilih node untuk menyorot tautan langsungnya atau pilih **Focus links** untuk mengisolasinya. Buka **Connections** untuk melihat bukti yang tercatat. Jika sebuah kartu menghalangi rute, relasinya tetap tersedia di daftar ini.

Memilih node akan membuka inspektur di samping grafik pada jendela lebar dan lembar modal pada jendela sempit. Tab Prism menyediakan ringkasan, koneksi, konfigurasi, metrik, dan log yang tersedia. Riwayat CPU/memori untuk aplikasi lokal berasal dari layanan metrik, bukan dari sampel yang dibuat saat panel dibuka. Pembacaan diperbarui melalui polling; mengubah cakupan akan menghapus pilihan sebelumnya. Kapasitas host yang tidak diketahui tidak dirender sebagai pengukur (gauge). Kontrol siklus hidup lokal mengikuti izin Console; aplikasi jarak jauh tetap dikelola melalui stack pemiliknya.

### Kontainer {#containers}

`/containers` di ruang kerja Omnitron menampilkan inventaris Docker milik controller ini, termasuk kontainer control-plane dan kontainer yang belum ditetapkan. Di dalam proyek, **All stacks** menampilkan kontainer lokal yang dimiliki proyek tersebut serta tautan ke stack jarak jauhnya. Pemilihan stack lokal mempersempit tabel ke label kepemilikan yang terdaftar. **Local total** menghitung jumlah baris dalam cakupan tersebut.

Memilih stack jarak jauh atau klaster menampilkan infrastruktur baca-saja yang dikelompokkan berdasarkan node, dengan observasi yang sama seperti halaman detail stack. Setiap baris yang tersedia menampilkan layanan dan kontainer, beserta port yang dilaporkan, siklus hidup, kesehatan, dan pengaturannya. Sebuah node dapat melaporkan inventaris kosong. Inventaris yang tidak tersedia menampilkan cakupannya dan alasan yang dilaporkan. Perluas **Configured services** untuk memeriksa deklarasi yang status runtime-nya belum diamati.

Akses langsung memuat lokasi stack yang belum tersedia melalui store proyek bersama. Lokasi yang tidak diketahui menampilkan status memuat; pembacaan yang gagal menjelaskan kegagalannya dan menawarkan opsi Coba Lagi (Retry). Halaman ini tidak pernah memperlakukan metadata stack yang tidak tersedia sebagai bukti bahwa tidak ada stack jarak jauh. Bilah status menangani pembaruan berkelanjutan, dan pembaca bersamaan berbagi satu permintaan.

Inventaris menampilkan status yang diamati, image, kesehatan, port yang dipublikasikan, dan cakupan. **Not reported** tidak menandakan kondisi sehat. Periksa log langsung dari baris. Tindakan mulai, hentikan, hapus, dan pemuatan log menampilkan progres pada kontainer yang terpengaruh dan mencegah tindakan duplikat secara bersamaan. Setelah permintaan siklus hidup, Console memuat ulang inventaris yang diamati sebelum mengaktifkan tindakan lain. Timeout atau RPC yang terputus berarti acknowledgement tidak tersedia: operasi mungkin sudah selesai. Console menampilkan ketidakpastian tersebut dan tidak pernah mengulang mutasi secara otomatis. Jika pemuatan ulang juga gagal, tabel mempertahankan inventaris terakhir beserta kesalahan pembacaan terpisah; periksa kondisi saat ini sebelum mencoba lagi. Kegagalan lainnya mempertahankan alasan yang dilaporkan. Tindakan siklus hidup tetap mematuhi peran dan kepemilikan. Indikator **Read only** menjelaskan pembatasan klaster atau platform; arahkan fokus ke indikator tersebut untuk memeriksa alasannya.

### Deployment {#deployments}

Buka **Deployments** di ruang kerja sistem untuk melihat transfer dan start yang tercatat di seluruh proyek. Pilih proyek atau stack untuk mempersempit tabel. Stack tercatat dengan pemilik yang diketahui akan tertaut ke stack proyek tersebut. Buka **Stacks** untuk memeriksa kondisinya saat ini, **Releases** untuk memilih build, atau **Audit** untuk riwayat peristiwa lengkap.

Tabel default menampilkan start tercatat terbaru per stack, termasuk sumber, aktor, dan rilisnya jika tercatat. Hal ini tidak membuktikan apa yang sedang berjalan saat ini. Tabel aplikasi lama (legacy) yang terpisah menyimpan rekaman terdahulu, yang label versi yang diminta serta status berhasilnya tidak memastikan terjadinya deployment artefak. Jalur mutasi lamanya dinonaktifkan baik di RPC maupun di Console; gunakan alur kerja rilis/stack untuk melakukan deployment atau kembali ke rilis sebelumnya.

Observasi transfer mengikuti proyek dan stack yang dipilih, termasuk konfigurasi yang diimpor. Setiap baris menampilkan node, aplikasi, fase terakhir, dan pesan diagnostik. **Transfer details** memaparkan ID operasi, waktu observasi, dan ID rilis jika ada. Observasi yang usang atau terputus menunjukkan bahwa penyelesaiannya tidak diketahui. Controller versi lebih lama dapat mengembalikan observasi tanpa atribusi, yang memiliki daftar terpisah yang dapat diperluas. Halaman ini hanya meminta tampilan yang diizinkan bagi pengguna saat ini. CLI memaparkan observasi yang sama melalui `omnitron stack progress`.

### Peringatan {#alerts}

Buka **Alerts** di navigasi global untuk melihat peringatan di semua workspace.
Ketika bilah status menampilkan jumlah yang sedang aktif, pilih angka tersebut untuk
langsung menuju **Active Alerts** di `/alerts#firing`. Cara ini juga berfungsi dari
workspace proyek. Tautan bilah status memerlukan izin untuk membaca ringkasan
peringatan, peringatan aktif, dan aturan.

Notifikasi desktop dan suara menggunakan izin baca peringatan aktif. Pembacaan
pertama yang berhasil akan mencatat apa saja yang sudah aktif. Peringatan
berikutnya pada tingkat keparahan yang dipilih di **Settings** atau di atasnya
dapat memberi tahu Anda dari halaman mana pun, termasuk tab di latar belakang.
Mencabut akses atau keluar akan membuang pembacaan yang tertunda. Sesi yang baru
diberi otorisasi akan dimulai dengan daftar peringatan aktifnya sendiri.

Daftar aktif menampilkan hingga 100 peringatan aktif terbaru beserta tingkat
keparahan, pesan, dan waktu aktifnya. Peringatan yang telah diakui tetap berada
di daftar hingga terselesaikan. Jika peringatan selesai sebelum Anda membuka
tautannya, bagian ini menunjukkan bahwa tidak ada peringatan aktif. Mengakui
peringatan dan menyunting aturannya masing-masing memerlukan izin yang sesuai.

### Pipeline {#pipelines}

Buka **Pipelines** untuk menyunting definisi dan **Runs** untuk memeriksa langkah-langkah dari eksekusi yang tercatat. Sejak 0.4.13, workspace yang dipilih memfilter definisi berdasarkan targetnya saat ini dan eksekusi berdasarkan target yang disimpan saat admisi. Definisi dengan target di beberapa stack akan muncul di setiap workspace yang cocok. Tanda terima lama yang hanya memiliki proyek akan muncul di bawah **All stacks** untuk proyek tersebut. Dari eksekusi yang terhenti, gunakan **Inspect remote receipts** untuk memeriksa target atau **Continue remaining steps** untuk melanjutkan pekerjaan yang telah ditinjau.

### Trace {#traces}

`/traces` — penampil trace terdistribusi. Daftar trace dengan filter,
waterfall trace tunggal, dan tampilan peta layanan. Didukung oleh
`OmnitronTraces`.

### Node {#nodes}

`/nodes` — inventaris node armada. Per node:
- Status, hostname, timestamp terakhir terlihat.
- Bilah uptime (segmen hijau/kuning/merah selama 90 hari — didukung oleh
  `getUptimeBar`).
- Waktu pemeriksaan kesehatan terbaru yang tercatat diperbarui bersama status node, secara independen dari agregasi historis yang lebih lambat. Pembacaan riwayat yang tidak tersedia akan mempertahankan bukti terakhir dan menampilkan peringatan.
- Pengujian konektivitas SSH.
- Tindakan per node: drain, hapus, sunting.
- Menyunting host, port SSH, pengguna, atau metode autentikasi sebuah node akan menghapus draf kredensial SSH yang dimasukkan dan memblokir **Save** hingga kunci atau kata sandi yang terdaftar dipilih secara eksplisit untuk tujuan baru tersebut; kunci yang ditemukan tidak pernah dipilih secara otomatis. Mengganti nama node tetap mempertahankan kredensial tersimpannya. Mengganti kunci terenkripsi memerlukan frasa sandi baru atau mencentang opsi secara eksplisit untuk menghapus frasa sandi tersimpan. Kehilangan akses penemuan kunci hanya akan menghapus kolom kunci dan frasa sandi.
- **Diagnose** melaporkan partisipasi klaster dan operasi penerima yang diumumkan oleh backend tersebut. Bukti partisipasi yang hilang dari daemon yang lebih lama ditampilkan sebagai tidak diketahui.

Di **Nodes → Managed backend updates**, administrator memilih build dan
urutan server. **Stage from controller catalog** mendistribusikan runtime tersegel
yang cocok ke setiap server. Persiapan langsung mengembalikan tautan dan menampilkan
progres kualifikasi. Tinjau kandidat, pemilik, dan target rollback setiap server
sebelum memilih **Apply reviewed plan**. Viewer dapat membuka kembali tanda terima
untuk melihat apa yang telah selesai dan di mana eksekusi berhenti. Lihat [serah terima armada](./backend-handoff.md#upgrade-a-fleet-of-managed-backends)
untuk penyiapan artifak, perintah CLI, dan pemulihan.

### Pencadangan {#backups}

Buka **Infrastructure → Backups** (`/backups`, cakupan sistem) untuk memeriksa
cakupan cadangan, catatan arsip, dan tanda terima operasi tanpa menjalankan mutasi.
Halaman ini memerlukan setidaknya salah satu dari `OmnitronBackups.getBackupStatus`,
`OmnitronBackups.listBackups` atau `OmnitronBackups.listOperations`. Setiap tab dimuat
secara independen saat dibuka dengan tombol **Refresh** manual dan menyembunyikan baris
sebelumnya jika pembacaan gagal:

- **Coverage** (`getBackupStatus`): peringatan jeda admisi atau operasi yang
  belum terkonfirmasi, jadwal yang dikonfigurasi (eksekusi berikutnya, hasil lolos
  terakhir, kegagalan, jumlah yang dilewati dan dikecualikan), pengecualian
  terjadwal, dan cakupan per stack.
- **Archives** (`listBackups`): tabel yang dapat dicari berdasarkan origin, database,
  bucket, atau ID arsip dengan tanggal UTC dan ukuran, serta mencatat secara eksplisit
  origin lama yang tidak tercatat dan cakupan isi objek.
- **Operations** (`listOperations`): tanda terima pencadangan/pemulihan yang tertunda
  dan telah ditinjau, termasuk ID operasi dan status `Reviewed · outcome still unknown`.

Catatan arsip dan nama jadwal yang ditampilkan berasal dari indeks controller;
keduanya tidak memverifikasi keterjangkauan tujuan ataupun membuktikan kesiapan
pemulihan. Gunakan [`omnitron backup`](./cli.md#backups) untuk mutasi dan pemulihan
operasional.

### Proyek {#projects}

`/projects` — daftar proyek terdaftar. Tambah / pindai / hapus
proyek. Pengalih header mencantumkan proyek-proyek ini.

### Sistem {#system}

Buka `/system` untuk memeriksa host yang menjalankan daemon. **Host** memilih daemon yang terhubung atau node mesh terdaftar apabila peran Anda mengizinkan pembacaan jarak jauh. Node yang dipilih dan tab detail berada di dalam URL. Setiap pembacaan mengidentifikasi host pelapor, waktu pengumpulan, dan durasinya. **Live** melakukan polling setiap lima detik selama tab terlihat. Jeda fitur ini untuk membandingkan angka atau gunakan **Refresh system snapshot** untuk satu kali observasi.

Di Omnitron 0.4.15, **Inspect storage** membuka pembacaan perangkat keras ketika host yang dipilih melaporkan gangguan. Di tab **Storage**, kondisi perangkat keras dan kapasitas sistem berkas tetap terlihat secara independen. Anda dapat melihat berapa banyak anggota mirror yang sinkron meskipun sistem berkas masih memiliki ruang kosong yang cukup. Lihat [Mendiagnosis mirror yang terdegradasi](diagnostics.md#host-storage-health).

Controller meminta snapshot milik node yang dipilih melalui mesh terautentikasi. Kedua ujung harus mendukung pembacaan ini. Jika node yang lebih lama menolak kredensial mesh, halaman akan menyebutkan nama node dan izin yang harus diperiksa. Viewer dapat memilih node. Kredensial node hanya dapat menjawab untuk host-nya sendiri.

Beban CPU, memori yang dialokasikan, mount yang paling penuh, dan throughput jaringan berbagi ringkasan yang ringkas. **Overview** mencakup uptime host dan daemon, memori proses, build yang dilaporkan, dan beban per-core yang dapat diperluas. **Storage** mencantumkan semua mount yang dilaporkan berdasarkan utilisasi beserta byte yang tersedia. **Network** mencantumkan antarmuka eksternal yang dilaporkan dengan kedua keluarga IP dan kecepatan tautan. Pada peer yang sudah diperbarui, laju menggabungkan antarmuka eksternal yang aktif setelah sampel tersedia. Peer yang lebih lama melaporkan cakupan pengambilan sampel jaringan aslinya.

Snapshot parsial menyebutkan setiap kolektor yang hilang beserta alasannya. Peer yang tidak tersedia mempertahankan observasi terakhirnya sendiri dengan peringatan. Beralih host akan menghapus pembacaan sebelumnya. Snapshot yang berusia lebih dari 15 detik ditandai kedaluwarsa. Jam jarak jauh yang lebih cepat dari 15 detik dilaporkan secara terpisah. CLI dan agen dapat memperoleh snapshot yang sama dengan `omnitron --json system --node <id>`.

### Pembuat Dasbor {#dashboard-builder}

Buka `/dashboard-builder`, pilih dasbor, lalu pilih **Edit layout**. **Add panel** memungkinkan Anda memilih jumlah aplikasi dan total sumber daya, riwayat CPU atau memori yang tersimpan, kegagalan dan restart, runtime controller, atau peringatan yang aktif. Atur judul, lebar, dan nama aplikasi persis yang bersifat opsional. Panel aplikasi mengikuti proyek dan stack yang dipilih. Panel controller mengidentifikasi cakupannya secara eksplisit.

Gunakan opsi panel untuk menyuntingnya, memindahkannya lebih awal atau lebih akhir, atau menghapusnya. Tindakan ini berfungsi dari keyboard. Kartu akan menyusun ulang menjadi satu kolom pada layar sempit. Tindakan **Data** pada grafik membuka observasi persis di baliknya. Grafik historis menggunakan sampel yang tersimpan dengan timestamp aslinya. Sampel yang hilang meninggalkan celah. Sumber yang tidak tersedia atau izin yang hilang muncul pada panel yang terdampak. Permintaan peringatan yang gagal tidak dapat berubah menjadi hitungan nol.

Saat **Live** dijeda, memilih sumber data atau jendela riwayat lain akan membacanya sekali. **Refresh** meminta observasi lainnya.

**Dashboard options → Settings** mengubah nama, interval refresh, dan jendela riwayat. **New dashboard** memulai papan kosong. **Duplicate** membuat tata letak independen. **Export layout** dan **Import layout** mentransfer JSON berversi antarbrowser. Impor memvalidasi tata letak dan membuat dasbor terpisah. Suntingan tata letak disimpan di browser ini. Jika penyimpanan menolak penulisan, ekspor tata letak sesi sebelum menutup. Dokumen berisi definisi panel dan filter. Pengukuran dan izin berasal dari Console penerima.

### Pengaturan {#settings}

`/settings` — akun saat ini, ubah kata sandi, preferensi sistem.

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

Token akses disimpan di `sessionStorage` dengan kunci
`omnitron_token` (melalui `SessionTokenStorage` milik Prism). Logout
menghapusnya dan memanggil `OmnitronAuth.signOut({ sessionId })`. Metode
`signIn`, `validateToken`, `validateSession`, `refreshSession`, dan `signOut` mendeklarasikan akses transport anonim. ID sesi tetap menjadi kredensial pembawa; sign-out terautentikasi juga memeriksa kepemilikan.

## RBAC di UI {#rbac-in-the-ui}

Aplikasi web menggunakan tiga peran manusia daemon (`viewer`, `operator`, `admin`) melalui `OmnitronAccess.describe()`. Responsnya dibangun dari dekorator RPC aktif dan aturan otorisasi. Tidak ada matriks peran yang dikelola secara independen di browser.

| Permukaan | Perilaku |
| --- | --- |
| Navigasi dan halaman terproteksi | Hanya tampil jika metode baca pendukungnya diberikan (`/audit` memerlukan `OmnitronAudit.available` dan `OmnitronAudit.list`; `/pipelines` proyek memerlukan `OmnitronPipelines.listWorkspace`; `/backups` memerlukan izin baca `OmnitronBackups` apa pun) |
| Kontrol mutasi dan dialog | Disembunyikan jika kapabilitas RPC yang sesuai tidak ada |
| Access | Menampilkan izin metode akun saat ini; kontrol akun administrator memerlukan izinnya sendiri |
| Workspace SSH | Khusus administrator, dengan pemeriksaan sesi aktif dan kepemilikan pada setiap operasi |
| Settings | Preferensi akun/sesi saat ini dan perubahan kata sandi |

`useAccess()` dan `Can` mengonsumsi kapabilitas `service.method` bertipe; `AccessBoundary` menggunakan entri autentikasi khusus guard milik Prism. Verifikasi yang hilang atau gagal tidak memberikan izin apa pun. Daemon menegakkan setiap permintaan secara independen. Lihat [akses Console](./access.md) untuk batasan dan titik ekstensi.

## Alur event real-time {#real-time-event-flow}

Aplikasi web menggunakan `OmnitronEvents` untuk pembaruan langsung:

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

Console menggunakan dua transport untuk satu API Netron. Panggilan bertipe seperti `OmnitronLogs.queryLogs` dan `OmnitronNodes.getKernelRollout` menggunakan transport HTTP di bawah `/netron/`. Event dorong menggunakan transport WebSocket di `/ws`. Browser mengautentikasi peer Netron miliknya dan berlangganan melalui `OmnitronEvents`.

Aplikasi web berlangganan melalui satu `DaemonWsClient`
(`src/netron/ws-client.ts`) yang memasok data ke penyimpanan real-time bersama.
Bilah status mempertahankan langganan di seluruh Console yang terautentikasi,
termasuk akses langsung ke Access, Files, atau Terminal. Langganan halaman berbagi
koneksi yang sama; meninggalkan suatu halaman tidak memutus bilah status.

**Live** berarti autentikasi dan langganan event sama-sama berhasil.
**Polling** berarti push tidak tersedia dan polling terbatas menyediakan pembaruan.
Melepaskan konsumen terakhir akan langsung mereset status koneksi; halaman yang
terhubung sebelumnya tidak dapat meninggalkan indikator Live yang usang. Sign-out dan
sesi yang dicabut akan menutup langganannya. Aturan ini berlaku untuk setiap peran yang berwenang.

## Mode build / jalankan {#build--run-modes}

### Mode dev {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

Klien RPC menggunakan `baseUrl` relatif, sehingga server dev Vite mem-proxy daemon untuknya (lihat `vite.config.ts`): `/netron/*` → `http://localhost:9801` (HTTP daemon) dan `/ws` → transport WebSocket Netron milik daemon di `:9802`. Daemon harus sudah berjalan (`omnitron up`).

Server dev sengaja berada di `9810`, di luar rentang `9800`–`9803`. Sebelumnya server ini meminta `9802` — port WebSocket milik daemon — sehingga tidak dapat dijalankan saat daemon yang menjadi tujuannya sedang aktif, dan proxy `/ws`-nya sendiri mengarah kembali ke dirinya sendiri. Masuk dengan akun yang sama seperti yang Anda gunakan pada build produksi — migrasi `001_initial_schema` membuat satu pengguna awal (seed) `admin` dengan kata sandi `admin` saat daemon pertama kali dijalankan, dan kata sandi tersebut harus diubah melalui Settings → Security sebelum diekspos ke luar. Startup Console akan kembali ke loopback selama akun seed ini masih digunakan. Sebuah master menolak registrasi TCP/HTTP/WebSocket publik hingga pemeriksaan kredensial mengonfirmasi bahwa kredensial seed tidak lagi diterima; pemeriksaan yang tidak tersedia juga akan menolak publikasi.

### Build produksi {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Bundel hasil kompilasi ditempatkan di `webapp/dist/`. Bundel ini **tidak** disajikan oleh daemon secara langsung — `omnitron webapp start` meluncurkan kontainer `omnitron-nginx` yang me-mount `dist/`, menyajikannya di `:9800`, dan melakukan reverse-proxy `/netron/*` ke listener HTTP daemon (`:9801`) serta `/ws` ke transport WebSocket-nya (`:9802`).

Kontainer nginx yang sedang berjalan dapat membaca direktori ini secara langsung. Untuk validasi saat Console sedang melayani trafik, gunakan [build terisolasi](#publishing-console-updates) dari root repositori Omni. Direktori output harus baru.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Aktifkan backend dan frontend secara bersamaan ketika sebuah perubahan menambahkan layanan RPC. `OmnitronAccess` dan `OmnitronTerminal` didaftarkan saat startup master; menyalin aset browser saja tidak dapat mengaktifkannya. Rencanakan restart daemon di sekitar beban kerja yang diawasi, verifikasi layanan baru melalui CLI, lalu alihkan aset yang disajikan. Pertahankan frontend sebelumnya agar tetap tersedia untuk rollback.

Sebelum restart, catat status setiap aplikasi dan kondisi child-process-nya, bukan hanya jumlah total yang online. Periksa bahwa executable native masih ada, bahwa graf dependensi yang terinstal me-resolve instance Titan yang dimaksud, dan bahwa pemeriksaan runtime immutable lolos. Proses yang berjalan lama dapat tetap tampak sehat meskipun dependensi di disk-nya sudah tidak kompatibel dengan startup baru.

Pertahankan backend, frontend, konfigurasi, snapshot basis data yang konsisten, lockfile, serta artefak dependensi aktual sebelumnya. Revisi sumber atau manifes hash saja tidak dapat merekonstruksi runtime tertaut pengembangan yang tidak diarsipkan. Jangan mengganti hash integritas lama milik suatu eksperimen untuk memasukkan dependensi baru; daftarkan kelanjutan terpisah dan pertahankan hasil sebelumnya.

Setelah aktivasi, verifikasi izin efektif dengan `omnitron access show`, bandingkan setiap proses yang sebelumnya berjalan dengan baseline, dan periksa kesehatan aplikasi selain status prosesnya. Uji tampilan admin, operator, dan viewer, pencabutan sesi, serta koneksi SSH yang diverifikasi secara independen. Pastikan perubahan trust dan peristiwa siklus hidup terminal muncul di Audit. Hapus akun pengujian sementara dan tutup shell pengujian setelah verifikasi.

### Membuka webapp {#open-the-webapp}

| Perintah | Efek |
| ------- | ------ |
| `omnitron webapp build` | Mengompilasi bundel (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Menjalankan kontainer `omnitron-nginx` yang menyajikan statis + gateway (`-f`/`--force` membuat ulang kontainer) |
| `omnitron webapp stop` | Menghentikan dan menghapus kontainer nginx |
| `omnitron webapp status` | Melaporkan apakah kontainer konsol sedang berjalan / sehat |
| `omnitron webapp open` | Membuka webapp yang berjalan di browser sistem (menjalankannya terlebih dahulu jika sedang berhenti) |

Semua perintah siklus hidup Console mendukung `--json` dengan satu hasil terstruktur dan tanpa teks progres. Kegagalan tindak lanjut setelah startup yang berhasil dilaporkan sebagai `outcome: "applied"`, alih-alih menyiratkan bahwa Console dihentikan kembali. Gunakan `omnitron --json webapp status` untuk memeriksa status kontainer yang teramati; lihat [output CLI dan hasil siklus hidup](./cli.md#webapp-console-ui).


## Pengalih proyek {#project-switcher}

Header menampilkan workspace yang dinamai oleh URL saat ini. Gunakan menu workspace untuk mengunjungi kembali suatu proyek. Membuka tautan ke proyek lain akan membawa Anda ke pemilik resource tersebut, bahkan di tab baru. Tombol Back pada browser akan mengembalikan Anda ke alamat sebelumnya beserta filter stack-nya.

## Data kosong dan tidak tersedia {#empty--error-states}

Inventaris yang selesai dengan nol entri menampilkan status kosong. Kegagalan pembacaan awal menampilkan pesan kesalahannya beserta tindakan coba lagi. Ketika pembaruan gagal setelah keberhasilan sebelumnya, halaman yang mempertahankan observasi terakhir akan menandainya sebagai usang (stale). Penolakan akses menghapus pembacaan yang dilindungi pada tampilan yang terdampak. Respons terlambat dari tampilan sebelumnya tidak dapat mengisinya kembali. Periksa workspace dan izin saat ini sebelum mencoba lagi.

## Karakteristik performa {#performance-characteristics}

- **Code-splitting** — setiap halaman dimuat dengan `React.lazy`.
- **HMR** — Vite + SWC; instan di mode dev.
- **Polling + push** — halaman melakukan polling ke daemon pada interval tertentu dan store realtime `zustand` bersama menerapkan peristiwa yang didorong (push); tanpa lapisan cache TanStack/React Query.
- **WebSocket** untuk pelanggan `OmnitronEvents` — satu soket `DaemonWsClient` per tab.

## Menambahkan halaman baru {#adding-a-new-page}

1. Tempatkan halaman di bawah `src/pages/` dan daftarkan rute lazy-nya di `src/routes/index.tsx`.
2. Deklarasikan cakupan sistem atau proyek halaman tersebut, izin RPC yang diperlukan, serta dukungan filter stack di `src/routes/navigation.tsx`. Sidebar, command palette, dan route guard membaca definisi yang sama. Gunakan pembangun URL workspace bersama untuk tautan ke resource.
3. Baca melalui layanan Netron bertipe di `src/netron/client.ts`. Gunakan kembali inventaris bersama untuk data proyek dan `usePolledResource` untuk pembacaan yang diperbarui secara independen.
4. Uji akses langsung, perubahan workspace, dan peran dengan hak akses paling minimal yang dapat menggunakan halaman tersebut.

## Anti-pola {#anti-patterns}

- **Menyimpan rahasia di `localStorage`.** Gunakan hanya untuk token autentikasi; untuk rahasia yang sebenarnya, `OmnitronSecrets` milik daemon adalah tempat yang tepat.
- **Melakukan polling alih-alih berlangganan.** Ketika `OmnitronEvents` sudah memancarkan perubahan tersebut, gunakanlah — ini menghemat banyak roundtrip RPC pada daemon.
- **Melewati `AuthGuard`.** Setiap rute yang dilindungi harus berada di bawah pembungkus `<AuthGuard>`; pemeriksaan autentikasi ad-hoc per halaman dapat menyimpang.
- **Memanggil daemon secara langsung dengan `fetch`.** Gunakan proxy layanan bertipe dari `src/netron/client.ts` — proxy tersebut membawa bearer token dan memberi Anda tipe end-to-end dari DTO daemon.

## Administrasi SSH dan peran {#ssh-and-role-administration}

[Workspace SSH](./terminal.md) menyediakan tab terminal independen, tampilan terpisah (split view), pencarian, peninjauan tempelan (paste review), serta siklus hidup CLI/backend bersama melalui Xec. Komponen ini dimuat secara lazy dan tetap ter-mount di seluruh navigasi setelah penggunaan pertama.

[Akses](./access.md) menampilkan kebijakan daemon yang sedang berjalan kepada setiap peran manusia. Administrator dapat membuat akun, mengubah peran, dan mencabut sesi. Perubahan akun dan baris audit-nya di-commit secara bersamaan; kueri direktori akun tidak pernah mengembalikan hash kata sandi atau rahasia faktor kedua.

## Navigasi dan pengguliran ringkas {#compact-navigation-and-scrolling}

Halaman Console menggunakan satu jejak breadcrumb untuk menunjukkan lokasi dan navigasi. Judul level satu yang tersembunyi serta judul tab peramban mempertahankan nama halaman demi aksesibilitas. Crumb induk menggunakan perutean sisi klien, sehingga berpindah antarbagian tetap mempertahankan ruang kerja yang terpasang beserta sesi SSH-nya. Aksi halaman tetap berada di samping jejak tersebut; judul konten tetap mengidentifikasi kartu dan subbagian.

Item bilah samping yang aktif mengidentifikasi bagian yang memiliki sumber daya yang sedang dibuka. Breadcrumb induk menautkan ke inventaris yang dapat dibaca oleh operator. Tombol Kembali pada peramban memulihkan halaman perujuk beserta ruang kerja dan filter aslinya.

Shell aplikasi menempati area pandang (viewport) yang tersedia. Header, navigasi, dan bilah statusnya tetap berada di dalam jendela, sementara halaman biasa digulir di wilayah utama. Panel SSH dan kanvas topologi memiliki pengguliran internalnya sendiri. Bilah status secara bertahap menyembunyikan detail sekunder pada layar sempit sambil tetap mempertahankan informasi kesehatan koneksi dan aplikasi. Token tema Prism menyediakan warna latar belakang terminal, teks, kursor, dan seleksi.


### Umpan balik untuk operasi {#feedback-for-operations}

Pekerjaan yang dipicu pengguna merespons secara langsung di titik aksinya. Komponen bersama `OperationStatus` milik Console menampilkan nama operasi, konteks yang relevan, dan waktu tunggu yang telah berlalu; tombol pemuatan MUI mencegah pengiriman berulang. Setelah sepuluh detik, status secara eksplisit menyatakan masih menunggu konfirmasi. Indikator ini adalah penanda waktu tunggu, bukan estimasi progres. Pembaca layar menerima status operasi tanpa pembaruan suara setiap detik; preferensi gerakan minimal (reduced-motion) juga dihormati.

Koneksi/penutupan SSH, pembukaan dan penyimpanan berkas, kontrol transfer, perubahan akun dan peran, impor stack, pembacaan/perencanaan/perubahan topologi, penyimpanan definisi otomasi, pembersihan rilis, dan penyegaran node manual semuanya menggunakan umpan balik ini. Kesalahan tetap berada di dialog atau ruang kerja tempat operasi diminta. Mutasi tidak dicoba ulang secara otomatis. Batas waktu permintaan (timeout) tidak boleh digambarkan sebagai bukti bahwa operasi jarak jauh gagal atau dibatalkan.

Selama penyegaran di latar belakang, tampilan terotorisasi saat ini dapat mempertahankan hasil pembacaan terakhir yang berhasil. Penyegaran eksplisit menampilkan status tunggunya sendiri. Transfer menyimpan progres byte/berkas dari daemon; unggahan yang sedang menunggu publikasi tidak berarti selesai hanya karena seluruh byte telah terkirim.

Kontrak desain untuk setiap aksi baru tetap sama: pengakuan langsung, status tunggu yang jujur, hasil yang terkonfirmasi atau kegagalan yang dapat ditindaklanjuti, serta detail sesuai permintaan. Pertahankan umpan balik utama di samping kontrol pemula; hindari spanduk dan dialog ganda. Penyelesaian yang tidak diketahui merupakan status tersendiri, bukan keberhasilan atau persentase yang dibuat-buat. Fokus papan ketik dan pengumuman status yang aksesibel merupakan bagian dari aksi itu sendiri, bukan mode interaksi tambahan.

CLI dan agen harus menerima kategori hasil serta ID diagnostik yang sama dengan Console. Dalam HTTP RPC, kode kesalahan numerik yang stabil membedakan akses ditolak (403), identitas hilang (401), konflik (409), dan otoritas tidak tersedia (503). Baik spinner maupun string kesalahan berbahasa Inggris bukanlah kontrak otomasi.

### Membaca event log yang diperluas {#reading-an-expanded-log-event}

Event yang diperluas melanjutkan baris yang dipilih pada satu permukaan, dengan aksen level yang sempit dan konteks yang sejajar yang dipisahkan oleh pemisah tipis. Pesan multibaris mempertahankan pemisah baris dan token panjang membungkus (wrap) di dalam area pandang. Pada jendela sempit, pesan berpindah ke bawah waktu, aplikasi, dan levelnya, sementara bidang metadata ditumpuk.

Menekan **Enter** atau **Space** pada baris akan memperluasnya. **Escape** menciutkan event dan mengembalikan fokus ke tombol pengungkap. Bidang aplikasi, waktu event dan penangkapan, aliran sumber, trace, dan label tetap dapat dibaca tanpa membuka kartu JSON. **Raw event** menampilkan rekaman asli yang lengkap, termasuk urutan penangkapan dan metadata penerimaan. **Copy JSON** menyalin rekaman tersebut dan melaporkan kegagalan papan klip dengan fallback teks yang dapat dipilih.

### Tabel, filter, dan overlay {#tables-filters-and-overlays}

Komponen bersama Prism `Table` dan `AdminDataTable` membatasi pengguliran horizontal di dalam `TableViewport`. Fokuskan wilayah tabel bernama untuk menggulir menggunakan papan ketik; baris dengan `onRowClick` juga menerima Enter dan Space tanpa mencegat tautan atau tombol bersarang. Paginasi tetap berada di luar baris yang digulir dan menata ulang dirinya saat kontainernya sempit. `maxHeight` membatasi baris, bukan paginasi. Console memberi tabel operasional yang lebar suatu lebar minimum yang mudah dibaca alih-alih memadatkan kolom-kolomnya ke dalam jendela.

Audit adalah riwayat khusus administrator untuk aksi control-plane di seluruh proyek; pemilih ruang kerja tidak mempersempit cakupannya. Filter sumber daya, aksi, dan aktor bersifat eksplisit. Setiap baris menampilkan stempel waktu ringkas, aksi, hasil, dan aktor. Perluas baris dengan klik, Enter, atau Space untuk membaca waktu pasti, sumber daya, asal, dan detail terstruktur melalui perender bidang yang sama dengan log aplikasi. Escape menciutkan detail tersebut. Pengenal yang panjang membungkus di dalam baris.

Lencana aktor mempertahankan pembedaan antara **Local client** (`omnitron-local`, CLI, atau MCP yang diterima melalui soket Unix privat), **System** (aksi daemon itu sendiri), **Service** (prinsipal control-plane lain), dan **User** (akun Console). Identitas lengkap yang tersimpan tetap tersedia di bagian detail; lencana tidak mengarang nama pengguna atau menggabungkan prinsipal yang berbeda.

**Load older** membekukan halaman yang terlihat dan mengikuti ID entri terakhir. Server mengurutkan stempel waktu yang sama berdasarkan ID dan membandingkan stempel waktu di dalam PostgreSQL, sehingga presisi stempel waktu JavaScript yang lebih rendah tidak dapat melewatkan rekaman. **Resume** atau **Refresh** kembali ke halaman terbaru. Kursor yang terhapus memerlukan penyegaran; riwayat yang tidak tersedia tidak direpresentasikan sebagai jejak kosong yang sehat. Detail terstruktur dibatasi dan kredensial disunting (redacted) baik saat penulisan maupun pembacaan, termasuk larik bersarang dari rekaman lama. Placeholder `[object]` historis tidak dapat memulihkan informasi yang tidak pernah disimpan.

Access menggunakan menu aksi akun yang ringkas, referensi peran yang dapat diciutkan, dan pencarian izin yang dapat dibersihkan dengan status tidak ada kecocokan yang eksplisit. Izin tetap berasal dari daemon; penataan ulang visual tidak mengubah kebijakan.

Formulir dan menu mewarisi penimpaan MUI milik Prism. Dialog mengisi area pandang kecil menggunakan `100dvh`; kontennya dapat digulir sementara tombol aksi tetap terjangkau. Label menu yang panjang membungkus, pasangan formulir bertumpuk pada jendela kecil, dan aksi akun sekunder mengembalikan fokus papan ketik ke pemicunya saat ditutup. Buka dialog konfirmasi untuk meninjau operasi; sekadar membuka menu atau formulir tidak akan mengeksekusinya.

Pemilihan ruang kerja menggunakan menu MUI dan jarak Prism yang sama seperti aksi baris, kontrol Select, dan menu konteks. Grup menu memiliki jarak pemisah yang simetris, dan menu digulir di dalam area pandang sebagai satu wilayah papan ketik tunggal. Tombol panah berpindah antar-item; Home/End menjangkau ujung-ujungnya. **Add project** membuka formulir pendaftaran yang ada dan hanya ditawarkan jika memiliki `OmnitronProject.addProject`; membuka formulir tersebut tidak mendaftarkan apa pun.

Jalankan semua pengujian Console dengan `pnpm --dir apps/omnitron/webapp test`. Perintah ini mencakup pengujian `test/webapp` maupun pengujian kolokasi `webapp/src` menggunakan alias yang sama dengan rangkaian paket, termasuk titik koneksi node topologi yang sebenarnya.

Console meneruskan `omnitronTheme` bersama dari Prism ke `PrismProvider`. Tema ini menyediakan permukaan terang dan gelap, geometri komponen, serta status interaksi.

## Ruang kerja otomasi {#automation-workspace}

Administrator menggunakan **Pipelines** untuk menyunting dependensi tugas, memilih target eksekusi, dan meninjau definisi secara tepat sebelum memulai eksekusi. Buka eksekusi yang tercatat untuk memeriksa langkah dan keluarannya. [Eksekusi dan pemulihan pipeline](./automation.md)

**Flows** menghubungkan sumber, keputusan, dan keluaran. Administrator dapat menguji contoh event dan memeriksa efek yang diusulkan sebelum mengaktifkan grafik di ruang kerja yang dipilih. [Membangun alur event](./flows.md)

**Agent Studio** menghubungkan operator ke tim melalui konektor langganan lokal. Di ruang kerja sistem, sesi wawancara dapat merekomendasikan starter proyek. Di ruang kerja proyek, percakapan dimiliki oleh proyek tersebut dan dapat dibatasi pada satu stack. Operator meninjau proposal tersebut. Pembuatan berkas dan deployment menggunakan izin serta proses peninjauan dari layanan masing-masing. [Coba Agent Studio](./studio.md#try-agent-studio)

## Konfigurasi watch {#watch-configuration}

Mengaktifkan kembali watch menggunakan konfigurasi boot atau muat ulang terakhir yang diterima oleh daemon, termasuk konfigurasi yang dipilih dari proyek terdaftar. Fitur ini tidak menemukan ulang konfigurasi yang tidak terkait dari direktori kerja pemanggil. Pemantau build (build watcher) untuk aplikasi terdaftar muncul di status watch yang sama dengan pemantau berkas klasik.

Pembacaan definisi, build awal, dan pembangunan ulang watch menyelesaikan label sumber kompiler serta diagnostik relatif terhadap entri sumber. Hal ini tidak bergantung pada direktori kerja proses pengendali. Sumber paket ruang kerja dikompilasi di bawah kebijakan resolusi yang sama; paket yang terpasang mempertahankan identitas dependensi runtime-nya.


## Ruang kerja berkas {#file-workspace}

[Berkas](./files.md) menyediakan dua lokasi node bertab yang independen, penyuntingan teks dengan pemeriksaan versi, dan penyalinan lintas node yang tahan lama. Tab Prism dan area pandang tabel berbagi shell Console; CodeMirror hanya dimuat saat dokumen dibuka. Jendela sempit mempertahankan kedua panel di balik sakelar A/B. Ekspor bawaannya adalah `/`, yang dibatasi oleh otorisasi administrator dan akun OS daemon; konfigurasi node dapat membatasi root, menjadikannya baca-saja, atau menonaktifkan akses. Memilih satu direktori menampilkan mode arsip-berkas serta kemas-dan-pulihkan secara eksplisit, dengan format yang diperiksa pada node yang dipilih. Progres transfer membedakan snapshot, pengkodean, byte jaringan, pemulihan, dan publikasi yang belum selesai; kegagalan pembersihan mempertahankan aksi coba ulang khusus.


## Kontrak API bersama {#shared-api-contracts}

Console dan CLI berbagi kontrak wire yang diekspor oleh `@omnitron-dev/omnitron/dto/services`. Cakupan cadangan (backup), kueri audit, kesehatan node, progres rollout, dan progres build rilis dideklarasikan di lapisan DTO umum; implementasi daemon menggunakan definisi yang sama. Ekspor tipe layanan yang sudah ada tetap tersedia demi kompatibilitas. Pemeriksaan tipe (typechecking) Console tidak memuat implementasi daemon, basis data, maupun layanan, dan pengujian regresi grafik kompiler menegakkan batas tersebut.

## Menerbitkan pembaruan Console {#publishing-console-updates}

Dari checkout sumber, `pnpm --filter @omnitron/console build` melakukan pemeriksaan
tipe dan build ke dalam direktori sementara sebelum menerbitkan. `omnitron webapp build`
menggunakan jalur yang sama. Perintah ini tidak pernah membiarkan Vite mengosongkan direktori yang sedang dilayani oleh nginx.

Aset ber-hash diterima sebelum HTML baru diganti secara atomik, sementara
direktori yang terpasang tetap berada di tempatnya. URL yang sudah ada tidak dapat mengubah byte-nya.
Penerbit mempertahankan setidaknya tiga generasi dan masa tenggang tujuh hari;
pembersihan hanya menghapus file yang tercatat dalam buku besar penerbitannya yang byte-nya
tidak berubah. Pembersihan tidak pernah memangkas file yang tidak terkait. Buku besar dan kunci penulis
eksklusif berada di samping `dist`, di luar root web. Penerbit yang dihentikan paksa meninggalkan kunci
dengan PID-nya untuk diperiksa; pastikan proses telah berhenti sebelum menghapusnya.

Pembeku runtime menolak paket yang berisi direktori `webapp` tanpa
`webapp/dist/index.html`. Sertakan Console hasil pra-build yang lengkap sebelum membekukan;
paket yang sengaja bersifat headless menghapus `webapp` sepenuhnya. Jangan pernah mengubah runtime
yang sudah disegel untuk menambahkan aset yang hilang: siapkan artifak yang lengkap, verifikasi, lalu
aktifkan melalui alur kerja [serah terima backend](./backend-handoff.md) dan
rekonsiliasi kontainer Console dengan `omnitron webapp start`.

Hanya respons aset yang berhasil yang di-cache: URL ber-hash konten bersifat imutabel;
aset tanpa hash memerlukan validasi ulang setelah satu jam. Respons yang gagal, termasuk
chunk yang hilang (404), menggunakan `Cache-Control: no-store`. Hal ini mencegah file
yang hilang sementara membuat browser tetap berada pada rute yang gagal setelah pemulihan. Browser
yang meng-cache kegagalan semacam itu dari versi lama mungkin memerlukan muat ulang paksa.

Tab yang terbuka mempertahankan build yang telah dimuat. Console membandingkan ID build-nya dengan
versi di `/console-version.json` menggunakan
[pemantau pembaruan Prism](../frontend/prism/components.md#update-notices).
Dua pemberitahuan menawarkan **Muat ulang** (*Reload*) karena alasan yang berbeda.

- **Pembaruan Console tersedia.** Server melaporkan ID build yang berbeda.
- **Halaman ini tidak dapat dimuat.** Sebuah sumber daya gagal dimuat. Periksa
  koneksi Anda sebelum berasumsi bahwa build baru tersedia.

Rute yang gagal membiarkan editor dan terminal yang terbuka tetap terpasang. Simpan draf
Anda dan periksa operasi yang tertunda sebelum memilih **Muat ulang** (*Reload*). Pelindung
perubahan yang belum disimpan pada editor file juga berlaku untuk muat ulang eksplisit. Console
tidak me-refresh halaman secara otomatis atau mengulangi perintah.

Dari root sumber Omni, gunakan `pnpm exec xec build-console --out-dir`
dengan tujuan baru untuk memeriksa, mem-bundle, dan memberi stempel pada kandidat. Untuk menerbitkan
dari checkout yang telah ditinjau, jalankan perintah berikut. Perintah ini membangun ulang
dan memperbarui `webapp/dist` pada checkout tersebut.

```bash
pnpm exec xec build-console
```

Simpan checkout, kunci, dan aset sebelumnya yang telah ditinjau untuk pemulihan. Pembaruan khusus Console tidak me-restart
daemon, aplikasi, atau worker eksperimen. Memperbarui kode backend tetap menjadi
[operasi pemeliharaan daemon](./daemon.md#updating-a-source-runtime) yang terpisah.

Console mengonfigurasi mesin grafik yang digunakan oleh Prism dengan perender garis/area dan
batang, legenda, interaksi keyboard, bilah alat, ekspor, dan anotasi.
Konsumen Prism lainnya mempertahankan mesin bawaannya. Tambahkan impor grafik lebih lanjut di
`src/charts.ts` milik Console saat memperkenalkan jenis grafik lain. Chunk MUI/Emotion
mempertahankan urutan inisialisasi sumber; uji aplikasi hasil build di browser setelah
mengubah aturan chunking, bukan hanya dengan kode keluar bundler yang berhasil.

Rangkaian regresi penerbit mencakup penggantian HTML yang terputus, aset
tab terbuka yang ada, konflik URL imutabel, dan retensi terbatas. Jalankan dengan
`pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Cakupan historis dalam diagnostik node {#historical-coverage-in-node-diagnostics}

Pembacaan replikasi memisahkan antrean saat ini yang sehat dari cakupan sebelum
tanda terima tahan lama ada. Perluas **Riwayat sebelum tanda terima · cakupan dan celah** (*History before receipts · coverage and gaps*)
untuk setiap rentang sumber yang diaudit, baris yang diperiksa/diharapkan, rekaman yang ada dan
yang dipulihkan, waktu verifikasi, presisi yang dipertahankan, dan riwayat sebelumnya yang tidak tersedia.
Ini menggunakan bukti yang sama dengan `omnitron node check`; lihat
[prosedur pemulihan](./cluster.md#history-before-delivery-receipts).

Ketika pemulihan yang telah ditinjau menutup celah yang diketahui, pengungkapan tersebut menampilkan penjelasannya,
waktu verifikasi, dan sumber bukti terpisah. Audit asli tetap tersedia;
tidak ada peringatan yang belum terselesaikan yang dihapus oleh pembacaan antrean saat ini yang berhasil.


### Ekor log langsung dan riwayat lengkap {#live-log-tail-and-complete-history}

Kartu aplikasi dimulai dengan hingga 200 entri log. Dengan kursor,
ekor log langsung melakukan polling pada interval dua detik dengan jendela terbatas hingga 50
peristiwa yang cocok per polling dan mempertahankan hingga 2.000 baris di browser. Jendela
yang penuh ditandai secara eksplisit: lonjakan mendadak dapat melebihi apa yang ditampilkan oleh ekor log. Gunakan
rentang waktu historis dan paginasi untuk rekaman basis data tersimpan yang lengkap,
termasuk peristiwa yang datang terlambat dengan stempel waktu sumber yang lebih awal. Indikator penangkapan/jurnal
dan pengakuan basis data menggambarkan penyimpanan tahan lama secara independen dari
tampilan terbatas ini. Indikator ingesti yang sehat bukanlah klaim bahwa setiap
baris yang tersimpan sedang ditampilkan di layar saat ini.


### Rilis dan deployment saat ini {#releases-and-current-deployments}

Tampilan **Status deployment** (*Deployment state*) pada Rilis dan detail stack menggabungkan inventaris
proyek yang ada dengan riwayat deployment. Tampilan ini menunjukkan jumlah aplikasi aktual yang
berjalan/terkonfigurasi di setiap stack serta keterjangkauan node. Deployment terakhir yang tercatat
diberi tanggal dan ditautkan secara terpisah. Jumlah artifak yang tersimpan di pengendali
menggunakan filter proyek yang dipilih. Membangun artifak tidak memulai stack.

**Riwayat: pengujian** (*History: test*) adalah label historis yang netral. **Git: tidak ada cabang jarak jauh** (*Git: no remote branch*) menggambarkan
pengamatan kontrol sumber pada waktu build, bukan deployment lokal. Proses yang
tidak membuktikan rilisnya saat ini menampilkan **Rilis saat ini tidak dilaporkan** (*Current release not reported*). Pembacaan
yang gagal dan node yang tidak dapat dijangkau tetap tidak diketahui. Penyegaran inventaris menggunakan kembali
penyimpanan ruang kerja bersama; mengganti proyek akan membuang jawaban terlambat dari ruang kerja lama.

Tanda terima peluncuran yang terverifikasi muncul secara terpisah dari riwayat deployment, dengan cakupan
per node dan alasan konkret untuk bukti yang hilang atau bertentangan. **Periksa
file terpasang** (*Inspect installed files*) memulai perbandingan baca-saja secara eksplisit dengan arsip yang dipertahankan.
Tindakan ini menunjukkan progres dan memisahkan hasilnya yang berstempel waktu dari identitas
peluncuran: file terpasang yang dimodifikasi, rilis dasar yang ambigu, dan backend node yang
tidak didukung tidak menjadi rilis berjalan yang terverifikasi. Titik masuk yang cocok diberi
label sebagai pemeriksaan parsial, bukan integritas instalasi penuh.

`omnitron release status <project>` menggunakan model baca yang sama; tambahkan
`--inspect-installed` untuk perbandingan disk sesuai permintaan yang sama. Lihat
[Rilis dan verifikasi](./releases.md#understand-what-is-built-and-what-is-running)
untuk batasan bukti, JSON, dan kode keluar.

## Lihat juga {#see-also}

- [CLI](./cli.md) — permukaan operator yang sama dari terminal
- [Referensi layanan](./services-reference.md) — setiap RPC yang
  dikonsumsi oleh webapp
- [Arsitektur](./architecture.md) — posisi webapp dalam arsitektur
- [Prism](../frontend/prism/index.md) — menyediakan klien RPC
  `@omnitron-dev/prism/netron` yang digunakan oleh webapp, ditambah
  komponen UI pilihan (sebagian besar UI menggunakan MUI)
- [netron-browser](../frontend/netron/browser.md) — transport RPC
  browser dasar yang menjadi fondasi klien netron milik Prism

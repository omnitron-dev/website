---
sidebar_position: 11
id: "id/omnitron/console"
slug: "/id/docs/omnitron/console"
title: "Konsol web"
description: "Temukan aplikasi yang tepat, baca kesiapan dan metrik secara bersamaan, serta bandingkan tampilan Console dengan pemeriksaan CLI baca-saja."
locale: "id"
canonicalId: "omnitron/console"
canonicalSha256: "30df480cb253939a"
---

# Konsol web {#web-console}

Console membantu Anda menjawab dua pertanyaan yang berbeda. **Apakah proses sedang online?**
Periksa instance dan generasinya. **Apakah proses dapat melayani lalu lintas?** Periksa
pemeriksaan kesiapan aplikasi dan observasi terbarunya.

Pada instalasi yang Anda kelola, jalankan `omnitron webapp status` terlebih dahulu. Saat
Console sedang berjalan, buka URL dalam laporan tersebut dan masuk. Pintasan
`omnitron webapp open` juga dapat memulai Console sementara jika sedang dihentikan.
Gunakan perintah status untuk pemeriksaan baca-saja.

Panduan ini mengikuti [Console 0.4.43](https://github.com/omnitron-dev/omni/tree/v0.4.43/apps/omnitron/webapp).
Panduan ini menggunakan layanan RPC Netron yang sama dengan CLI. Workspace yang dipilih
dan izin Anda menentukan data serta tindakan apa saja yang tersedia.

## Membaca peringatan {#read-a-warning}

Tangkapan layar menggunakan data sampel dari build pratinjau Console.
Bandingkan stack, kesiapan, dan metrik. Pilih gambar untuk membukanya dalam ukuran penuh.

<ConsoleGuide hydrate="visible" locale="id" />

1. Di **Sample → staging → Overview**, bandingkan **Process** dan **Health**
   untuk `search`. Ketujuh aplikasi sedang online. Satu aplikasi melaporkan peringatan.
2. Buka **search → Overview**. Empat dari lima pemeriksaan lolos. Antrean indeks
   melaporkan 42 dokumen menunggu, dengan yang terlama masuk antrean 35 detik lalu.
3. Buka **Metrics**. Tiga permintaan mengembalikan 5xx sejak proses
   dimulai. Ubin latensi mencakup 60 detik dan grafik menampilkan lima
   menit. Anda tidak dapat menentukan waktu terjadinya error hanya dari total tersebut.
4. Gunakan **View logs** pada ikhtisar aplikasi untuk memeriksa interval
   di sekitar peringatan. Periksa apakah antrean sedang
   berkurang sebelum Anda mempertimbangkan untuk memulai ulang. Jumlahnya saja tidak dapat memberi tahu Anda
   apakah pengindeksan terhenti.

Untuk tampilan kedua dari stack yang sama, gunakan
[pembuat perintah baca-saja](./cli.md#inspect-one-stack) dengan proyek
`sample` dan stack `staging`. Jika salah satu nama berbeda dari target Anda
saat ini, beralihlah workspace terlebih dahulu.

### Peluncuran mana yang sedang saya baca? {#which-launch}

Di kartu aplikasi lokal, baca **Runtime → Generation** bersama dengan
handle pengontrol dan ID proses. Sebuah aplikasi dapat mempertahankan namanya saat
dimulai ulang. Periksa ketiga panel ini sebelum menarik kesimpulan.

| Panel | Cakupan pembacaan | Tindakan selanjutnya |
| --- | --- | --- |
| **Overview** | Status proses dan kesiapan terpisah. Laporan dari generasi yang berbeda tidak dapat memverifikasi peluncuran ini. | Baca peringatan dan kegagalan terlebih dahulu. Jika laporan kedaluwarsa atau pembaruan gagal, periksa stempel waktu sebelum mengandalkan hasil sebelumnya. |
| **Logs** | Tail mengikuti handle aplikasi lokal. Pembacaan ini dapat mencakup beberapa peluncuran. | Bandingkan waktu dengan peluncuran. Gunakan **Pause** untuk membaca jendela yang stabil dan **Refresh logs** untuk mengambil sekali. |
| **Metrics** | Agregat berlaku untuk handle lokal. Riwayat CPU dan memori memerlukan izin terpisah. | Pilih **History**, lalu **Data** untuk nilai terbaru, rata-rata, dan puncak. Tanda hubung berarti tidak ada sampel saat ini. Angka nol berarti nilai nol yang terukur. |

**View logs** memindahkan fokus ke tab Logs. Tandai (bookmark) URL aplikasi
dengan `?tab=logs` atau `?tab=metrics`. Teks pencarian tidak disimpan di URL.
Mengubah panel akan menghentikan pembacaan latar belakang dari panel sebelumnya.

## Cakupan workspace dan stack {#workspace-and-stack-scope}

**Omnitron** menampilkan pengontrol dan proses lokalnya. **Projects** membuka registri. Pilih proyek untuk bekerja dengan stack, aplikasi, dan deployment-nya. Halaman seperti **Logs** dan **Topology** tersedia di kedua workspace dan menampilkan inventaris yang sesuai.

Sebagai contoh, misalkan proyek `reports` dan `billing` sama-sama menjalankan aplikasi bernama `api` di stack `dev`. Dari **Overview** sistem, buka baris `reports/dev/api`. Tujuannya adalah `/projects/reports/apps/dev/api`. Header mengidentifikasi proyek tersebut dan **Applications** aktif di bilah samping. Dengan akses inventaris, breadcrumb induk membuka daftar aplikasi. Tautan yang dibagikan, tab baru, dan muat ulang semuanya mengidentifikasi aplikasi yang sama. Tombol Back pada peramban akan kembali ke workspace asal Anda.

Pilih **All stacks** untuk melihat inventaris penuh proyek. Pilih satu stack untuk mempersempit daftar, misalnya `/projects/reports/apps?stack=dev`. Detail stack memiliki alamatnya sendiri, seperti `/projects/reports/stacks/dev`. Sebuah rilis termasuk dalam proyek build-nya dan dapat memiliki observasi dari beberapa stack. Memilih stack akan mempersempit observasi tersebut dan menetapkan target deployment awal.

Lencana workspace menghitung jumlah stack proyek. Footer merangkum cakupan saat ini. Pada layar sempit, header hanya menampilkan nama stack saja. Buka pemilih untuk membaca nama lengkapnya secara utuh.

## Penempatan tindakan yang konsisten {#consistent-action-placement}

Kontrol kartu dan baris horizontal menempatkan penghapusan di tepi awal, dengan spasi
ekstra sebelum perintah biasa. Footer kartu mengelompokkan perintah biasa
tersebut bersama di tepi akhir, dan grup akan membungkus baris pada layar sempit. Kontrol khusus ikon
mengidentifikasi tindakan dan sumber dayanya untuk teknologi bantu.

Menu luapan menggunakan komponen bersama `RowActions`: perintah biasa terlebih dahulu,
perintah destruktif terakhir di belakang pemisah. Navigasi papan ketik mengikuti urutan
tersebut dan Escape kembali ke pemicunya. Dialog konfirmasi menempatkan Cancel
sebelum konfirmasi destruktif eksplisit. Mengubah urutan kontrol tidak pernah menghapus
pemeriksaan peran, batasan kepemilikan, status nonaktif, atau langkah konfirmasi.

## Satu model papan ketik {#one-keyboard-model}

Console menggunakan tiga tingkat fokus: **Console → wilayah workspace → kontrol**.
Cincin fokus yang terlihat menandai kontrol yang aktif; pemilihan file terpisah dari
kursor. Palet perintah menggunakan navigasi resmi yang sama dengan bilah samping.
Perintah papan ketik memanggil tindakan yang ada serta mempertahankan pemeriksaan izin,
dialog konfirmasi, dan status nonaktif.

| Cakupan | Tombol | Tindakan |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Temukan halaman atau perintah yang tersedia |
| Console | Ctrl/Cmd+/ | Buka panduan papan ketik |
| Wilayah | F6 / Shift+F6 | Berpindah maju / mundur antara navigasi, alat, tabel, dan workspace |
| Tampilan saat ini | `/`, R | Fokuskan pencarian yang tersedia; segarkan tampilan saat ini |
| Kontrol | Tab / Shift+Tab | Berpindah antar kontrol; tombol panah mengoperasikan tab dan menu |
| Tabel | Up/Down, Home/End, Page Up/Down | Telusuri baris; Enter membuka, Space memilih, Escape kembali ke viewport |
| Daftar file | Tab / Shift+Tab | Masuk ke panel di daftar file-nya; beralih A/B, termasuk pada layar sempit |
| File | Escape | Beralih antara daftar file dan kontrolnya |
| Daftar file | Shift+Up/Down, Space, Ctrl/Cmd+A | Perluas pemilihan, alihkan pilihan satu file, pilih entri yang dimuat |
| File | Enter, Left/Right, Alt+Left/Right | Buka, direktori induk/terpilih, riwayat direktori |
| File | Ctrl/Cmd+L | Edit jalur saat ini |
| File | F2, F4, F5, Delete | Ubah nama, buka/edit, salin ke panel lain, pindahkan ke sampah |
| Logs | Home | Lompat ke log terbaru yang ditampilkan |
| Topology | 0, 1 | Paskan grafik, pulihkan skala yang dapat dibaca |

Memasuki panel file dengan menekan Tab dari bilah samping, F6, atau fokus terprogram akan mendarat di
daftar file-nya, sama seperti memilih baris dengan penunjuk. Tab lalu beralih antara A/B.
Escape masuk ke alat panel, tempat navigasi Tab biasa tersedia; Escape
kembali ke daftar. Mengklik input atau pemilih secara sengaja mempertahankan
perilaku aslinya. F6 berpindah antar wilayah workspace, tidak termasuk breadcrumb bersarang.
F6 juga keluar dari input SSH; di dalam dialog editor, tombol ini berputar melalui tab, alat,
dan dokumen dialog tersebut, tidak pernah ke kontrol latar belakang. Pintasan dan input teks lainnya tetap berada pada permukaan tersebut;
Console tidak mencegat perintah yang diketik, teks yang sedang disusun, atau kejadian tombol yang sudah ditangani.
Dialog menangguhkan perintah latar belakang. Workspace Files atau SSH yang dipertahankan dan tersembunyi
tidak dapat menjalankan pintasan untuk halaman lain.

Palet perintah menggunakan Prism `CommandPalette`; perilaku tabel dan pencarian bersama
berasal dari Prism `TableViewport` dan `SearchInput`. Bagian Console baru harus menggunakan
primitif ini dan `data-keyboard-region` untuk wilayah yang bermakna. Tombol
pencarian/penyegaran yang ada dapat mengekspos `data-console-command`; workspace khusus
mendaftarkan tindakan konteks dengan `useConsoleActions`, yang diaktifkan hanya saat terlihat.
Hindari memasang pendengar keydown global lain. Pastikan callback setiap perintah
digunakan bersama dengan kontrol penunjuknya, dan periksa ulang izin di batas RPC.

## Bukti dependensi dalam topologi {#dependency-evidence-in-topology}

Topology menggabungkan status proses/kontainer yang terukur dengan hubungan yang dikonfigurasi.
`OmnitronProject.getTopology` menggunakan definisi aplikasi, resolver
infrastruktur, prioritas lingkungan, dan referensi vault stack yang sama dengan pembuat peluncuran.
Diagnostik baca-saja menggunakan metadata bootstrap dan file konfigurasi yang ditangkap;
diagnostik ini tidak pernah mengimpor bootstrap aplikasi atau mengompilasi sumber aplikasi. Metadata
dipertahankan di seluruh serah terima backend. Saat tidak ada deklarasi yang ditangkap yang tersedia,
dependensi file/lingkungan tetap ditampilkan dan cakupan ditandai tidak lengkap.
Fungsi ini mengekstrak titik akhir basis data, Redis, S3, dan layanan yang dideklarasikan ditambah `dependsOn`.
Tidak diperlukan konfigurasi grafik terpisah. Layanan bersama menerima tautan dari
setiap konsumen; titik akhir eksternal adalah node terpisah dengan status **configured / unknown**
hingga ada bukti runtime yang independen.
Titik akhir loopback lokal dapat mencocokkan kontainer bersama di proyek lain pada
daemon yang sama saat layanan dan port yang dipublikasikannya mengidentifikasi tepat satu penyedia.
Alamat loopback jarak jauh tetap berada pada node fisiknya; kecocokan yang ambigu tetap menjadi
titik akhir yang dikonfigurasi. Tampilan sistem membatasi peringatan cakupan khusus aplikasi pada
aplikasi yang ditampilkannya, sedangkan tampilan proyek mempertahankan cakupan stack-nya.

Pilih node dan buka **Connections** untuk memeriksa penyedia, konsumen, dan
kunci konfigurasi yang membangun setiap hubungan. Panah menunjuk dari konsumen ke
penyedia; tautan kepemilikan bertuliskan **Provisioned for**. Tautan dependensi putus-putus menggambarkan
konfigurasi, bukan lalu lintas yang terukur. Informasi pengguna, jalur URL, parameter kueri, hash,
dan kredensial tidak pernah masuk ke respons topologi ini. Definisi yang hilang atau
dukungan backend yang tidak tersedia menghasilkan pesan data tidak lengkap alih-alih
grafik kosong yang tampak lengkap.

Workspace sistem menggabungkan aplikasi dan kontainer daemon ini dengan observasi
stack jarak jauh di seluruh proyek; workspace proyek mempersempit inventaris tersebut. Ini bukan pelacakan paket: koneksi
arbitrer yang hanya dibuat di dalam kode aplikasi tidak disimpulkan, dan konfigurasi
saat ini mungkin berbeda dari proses yang belum dimulai ulang. Kontainer
hijau mengonfirmasi kesehatan yang dilaporkannya, bukan koneksi setiap konsumen ke kontainer tersebut.

CLI mengembalikan bukti yang sama:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Jalur konsumen/penyedia menyisakan ruang untuk tautan dan menyusun ulang menjadi satu kolom pada layar
sempit. Memilih node akan menonjolkan koneksinya; inspektur juga menyediakan
representasi tekstual. Bidang kontrol muncul sekali sebagai workspace sistem,
bukan sebagai proyek aplikasi yang kosong. Identitas paket membedakannya dari aplikasi
pengguna yang kebetulan bernama `omnitron`.

## Tumpukan teknologi {#tech-stack}

| Lapisan | Pilihan |
| ----- | ------ |
| Kerangka kerja | React 19 |
| Build | Vite 8 dengan `@vitejs/plugin-react-swc` |
| Perutean | `react-router-dom` 7 |
| Komponen UI | `@mui/material` (Emotion), dengan komponen pilihan dari `@omnitron-dev/prism` |
| Klien RPC | `@omnitron-dev/prism/netron` (`createMultiBackendClient`) melalui HTTP + WebSocket |
| Grafik | Prism `Chart` / `useChart` (ApexCharts yang dimuat secara malas) |
| Graf | `@xyflow/react` (topologi, grafik dependensi) |
| State | Store `zustand` di `src/stores/` |
| Pemisahan kode | `React.lazy()` per halaman; xterm dimuat bersama SSH; komponen Prism menggunakan subjalur eksplisit |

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
  - `pages/` — Bagian Console yang dimuat secara malas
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

Bilah sisi dan palet perintah menggunakan tujuan, izin, dan lima grup tugas yang sama (**Workspace**, **Delivery**, **Observability**, **Infrastructure**, dan **Administration**). Header menyediakan pemicu berlabel **Commands** (`Ctrl/Cmd+K`) dan menu **Account** yang menampilkan nama pengguna dan peran Anda, pilihan tema eksplisit (**Light**, **Dark**, **Use system theme**), **Keyboard shortcuts**, dan **Sign out**. Daemon memeriksa setiap pembacaan atau tindakan saat Console memanggilnya. Setelah masuk, buka resource berdasarkan workspace dan nama publiknya. Alamat yang tidak valid atau tidak berwenang menampilkan pemberitahuan tidak tersedia beserta tautan langsung ke halaman arahan pertama yang dapat diakses tanpa memutar ulang kueri yang ditolak; bookmark yang disimpan memvalidasi izin dan stack yang ada sebelum bernavigasi.

| Lokasi | Bagian | Contoh URL |
| --- | --- | --- |
| Sistem | Projects, Nodes, Backups, SSH workspace, Files, Traces, Alerts, Access, Audit, System, Settings, dan Owner recovery | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Proyek | Applications dan Stacks | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Keduanya | Overview, Agent Studio, Flows, Releases, Deployments, Pipelines, Logs, Metrics, Topology, Containers, dan Dashboard Builder | `/` dan `/projects/reports`, `/flows` dan `/projects/reports/flows`, `/metrics` dan `/projects/reports/metrics?stack=dev` |

Aplikasi proyek lokal dibuka di bagian **Applications** proyeknya. Deployment jarak jauh membuka stack yang melaporkannya. Proses mandiri dimiliki oleh controller dan dapat diinspeksi dari **Overview** sistem. Izin akun untuk menginspeksi proses dan izinnya untuk memulai atau menghentikannya diperiksa secara terpisah.

## Halaman demi halaman {#page-by-page}

### Ikhtisar {#dashboard}

Pilih proyek dan stack untuk melihat aplikasinya, termasuk yang teramati pada node jarak jauh. Di workspace sistem, inventaris mencakup proses daemon ini. Ringkasan menghitung aplikasi yang online dan stack yang berjalan serta menjumlahkan total CPU dan memori residen yang dilaporkan untuk pilihan tersebut.

Baca **Process** dan **Health** secara bersamaan. Sebuah aplikasi dapat berstatus online sementara probe kesehatannya gagal. **Health unknown** berarti controller tidak memiliki pengamatan. Kegagalan yang terkonfirmasi dan aplikasi yang terdegradasi muncul terlebih dahulu. Gunakan kolom pencarian aplikasi (**Filter applications**, tombol Escape mengosongkan input sambil mempertahankan fokus) bersama dengan **Needs attention** untuk mempersempit tabel. Aplikasi yang dihentikan menyembunyikan angka placeholder nol untuk CPU, memori, waktu aktif, dan jumlah restart; **Resource distribution** hanya mencakup aplikasi yang online. Jika URL memilih stack yang tidak lagi ada di proyek, Overview menampilkan peringatan dengan **View all stacks**. **Metrics** juga ditautkan langsung dari workspace sistem. Dengan akses yang sesuai, nama lokal akan membuka aplikasi tersebut dan nama jarak jauh akan membuka stack yang melaporkannya.

Luaskan **Resource distribution** untuk membandingkan enam pembacaan CPU atau memori terbesar dalam pilihan tersebut. Mulai Console 0.4.13, judul dan ikon chevron berbagi satu tombol toggle. Pengguna keyboard dapat memfokuskannya dengan Tab dan mengalihkannya dengan Enter atau Space. Skala mengikuti pembacaan terbesar. CPU dapat melebihi 100% ketika beberapa core sedang digunakan. Refresh yang gagal mengidentifikasi sumbernya dan mempertahankan pembacaan terakhir yang tersedia. Sebelum pembacaan inventaris pertama berhasil, Console menampilkan galat dan menawarkan **Retry**. Polling berkala dijeda saat tab tersembunyi.

### Daftar & detail aplikasi {#apps-list--detail}

Buka **Applications** di dalam sebuah proyek. Setiap baris mengidentifikasi satu deployment beserta stack, status proses, kesehatan yang teramati, jumlah instance, PID, waktu aktif, CPU, dan memorinya. Cari berdasarkan nama aplikasi atau stack, atau saring berdasarkan status proses. Menghapus filter tersebut akan memulihkan inventaris dalam stack yang dipilih.

Untuk aplikasi lokal, **Overview** menampilkan pengukuran prosesnya, pool proses yang dideklarasikan, dan pemeriksaan kesehatan. **Logs** menampilkan entri log dan filter levelnya, terbuka langsung untuk runtime yang dipilih serta mempertahankan filter daftar Anda sebelumnya saat Anda kembali. **Metrics** memuat riwayatnya saat dibuka. Operator dengan izin yang sesuai dapat memulai aplikasi yang berhenti, memulai ulang atau menghentikan aplikasi yang berjalan, atau me-refresh pengamatan. Setiap baris memvalidasi handle aplikasi yang terkualifikasi dan menahan kunci in-flight sinkron per handle sehingga klik bersamaan pada satu proses tidak dapat menggandakan perintah sementara baris lain tetap responsif; galat tetap terbatas pada proyek, stack, dan handle tersebut. Jika sebuah perintah melewati batas waktu (*timeout*) atau kehilangan acknowledgement RPC-nya, Console menyarankan untuk memeriksa proses terlebih dahulu sebelum mencoba ulang dan me-refresh inventaris alih-alih melaporkan kegagalan sebagai sesuatu yang pasti. Tindakan siklus hidup jarak jauh merupakan bagian dari stack target.

### Stack {#stacks}

**Stacks** menampilkan kartu untuk cakupan saat ini, termasuk status runtime, aplikasi yang online dan terkonfigurasi, serta jumlah node.

Buka sebuah stack untuk menginspeksi runtime-nya. Ringkasan menampilkan kesiapan, cakupan (termasuk `X/Y nodes observed` ketika inventaris aplikasi bersifat parsial), kesehatan replikasi (menandai `Check replication on N node(s)` ketika sebuah node melaporkan tingkat keparahan atau galat terakhir meskipun antreannya terkini), serta setiap kegagalan yang teramati atau masalah preservasi (`Not ready`). **Runtime** mencantumkan aplikasi dan infrastruktur bersama tombol toggle **Process details** yang menjaga kolom PID, waktu aktif, dan single-instance tetap terlipat hingga diminta. **Releases & history** memuat bukti peluncuran dan hasil yang tercatat secara *lazy* saat dibuka dan hanya melakukan polling status rilis selama aktif. **Configuration** menampilkan deklarasi dan kebijakan infrastruktur. Bagi operator dengan perubahan yang diizinkan, tab ini bernama **Configuration & actions**. Memulai, men-deploy, dan menghentikan menggunakan jalur peninjauan dan otorisasi normal.

Stack dengan penghentian bertanda tangan yang terkonfirmasi menawarkan **Resume installed apps** kepada operator. Halaman detail menampilkan tanda terima setiap target, aplikasi yang terkonfirmasi, dan alasan kegagalan. Setelah pemulihan parsial atau tanda terima lama (*legacy*), **Review new stop…** membuka inventaris untuk peninjauan baru. Lihat [Lanjutkan aplikasi terpasang](./projects.md#resume-installed-applications).

**Diagnose**, pada kartu stack atau halaman detailnya, membuka laporan kesiapan sesuai permintaan (*on-demand*). Fitur ini terpisah dari Start: ia tidak pernah melakukan provisi layanan, memulai aplikasi, mengeksekusi perintah kesehatan kontainer, atau menerapkan migrasi. Indikator progres langsung muncul; hasilnya memuat waktu pengamatan, alasan masing-masing, dan tindakan selanjutnya. **Needs attention** menyembunyikan pemeriksaan yang sudah terverifikasi. Refresh yang gagal mempertahankan laporan sebelumnya dan menandainya sebagai usang.

Laporan ini membedakan **Verified**, **Planned change**, **Blocked**, dan **Not verified**. Kontainer PostgreSQL yang belum ada dapat menjadi pembuatan yang direncanakan; nama yang dimiliki oleh stack lain atau port yang sudah terpakai merupakan penghambat (*blocker*). Image yang hilang memerlukan pull; volume bernama yang hilang akan dimulai dalam keadaan kosong. Bind mount yang hilang menghambat proses startup alih-alih diperlakukan sebagai direktori konfigurasi kosong yang dapat digunakan.

Diagnosis baca-saja menggunakan deklarasi bootstrap yang tersimpan dan konfigurasi aplikasi statis saat ini. Deklarasi yang hilang atau berubah tetap tidak terverifikasi. Administrator dapat menggunakan **Refresh declarations…**, yang secara eksplisit mengimpor kode proyek tepercaya dalam proses terisolasi, lalu mengulangi diagnosis. Ini merupakan izin yang terpisah dari izin melihat laporan.

Implementasi awal memeriksa prasyarat Docker lokal. Untuk stack jarak jauh, pemeriksaan ini memvalidasi konfigurasi dan penempatan tetapi secara eksplisit membiarkan prasyarat host target tidak terverifikasi; ia tidak pernah menggunakan Docker di workstation ini sebagai bukti untuk node jarak jauh. Gunakan diagnostik Nodes dan `omnitron infra inspect project/stack` untuk bukti RPC dan layanan host pelengkap. Kredensial basis data, skema, migrasi, dan keberhasilan startup aplikasi tetap berada di luar pemeriksaan ini.

Rasio stack dan aplikasi masing-masing berarti **berjalan / terkonfigurasi** dan **deployment online / terkonfigurasi**. Proyek dengan satu stack jarak jauh yang berjalan dan satu stack lokal yang berhenti menampilkan `1/2 stacks`, dan enam aplikasi yang dideklarasikan di kedua stack menampilkan `6/12 apps`. Memilih stack lokal saja menghasilkan `0/1` dan `0/6`. Footer dan dasbor membaca stack dan aplikasi dari respons inventaris yang sama; jawaban yang terlambat tidak dapat menggantikan penghitung workspace lain. Pengamatan yang gagal mempertahankan jumlahnya dengan penanda usang. Menu workspace menampilkan total stack terkonfigurasi untuk proyek yang tidak aktif alih-alih menyajikan status yang tidak teramati seolah-olah aktif.

Kartu rilis stack lokal melabeli pilihan tahan lamanya sebagai **Release for next start**. Buka **Deploy release…** untuk memeriksa sebuah rilis. **Prepare release** memverifikasi berkasnya sebelum jendela pemeliharaan. Jika deklarasi kandidat hilang atau usang, administrator dapat memilih **Update declarations…** untuk rilis dan stack tersebut. Dialog memeriksa admisi lagi setelah pengambilan (*capture*). **Inspect stack** membuka target ketika prosesnya saat ini harus berhenti. Setelah penghentian yang terkonfirmasi, **Deploy** memulai kode yang dipilih. **Use working tree…** muncul pada stack lokal yang berhenti yang mengizinkan peluncuran dari sumber. Tombol ini memulai stack dari direktori terdaftarnya dan mengubah pilihan untuk mulai ulang di masa mendatang.

Di **Review stop…**, aktifkan **Keep infrastructure** untuk menghentikan aplikasi saja. Konfirmasi berubah menjadi **Stop applications**, dan inventaris melabeli resource yang dipertahankan sebagai **Containers kept**. Dengan opsi tersebut nonaktif, **Stop stack** menghapus daftar **Containers to remove** setelah aplikasi keluar. Mengganti mode akan membuang peninjauan sebelumnya dan mengambil digest baru; konfirmasi tetap dinonaktifkan saat peninjauan pengganti sedang dimuat, belum lengkap, atau tidak didukung oleh controller. Pemirsa (*viewer*) dapat menginspeksi inventaris yang sama tetapi tidak dapat mengeksekusi salah satu penghentian tersebut. Kontainer yang dipertahankan tetap terlihat di diagnostik runtime meskipun status aplikasi adalah **Stopped**. Tidak ada mode yang menghapus rilis yang dipilih, dan keduanya menonaktifkan pelanjutan aplikasi otomatis hingga ada start eksplisit.

ID yang dipilih adalah niat peluncuran (*launch intent*). Kesehatan aplikasi saat ini dan bukti rilis apa pun dari pemilik mendeskripsikan eksekusi aktual. Catatan transfer atau ID yang dipilih saja tidak dapat memastikan bahwa setiap proses yang berjalan telah memuat rilis tersebut. Lihat [Sematkan stack lokal](./releases.md#pin-a-local-stack) untuk batasan CLI dan pemulihan data.

### Log {#logs}

Penampil global mencakup log aplikasi lokal dan tereplikasi. Pilih satu handle aplikasi yang spesifik dan, secara opsional, node jarak jauh yang terdaftar. Nilai bawaannya tetap log daemon; memilih **All Apps** akan menghapus filter aplikasi tersebut.

**Nodes → Diagnostics → Running on this node → Logs** membawa aplikasi maupun node registri ke dalam `/logs?app=…&node=…`. Fitur ini berfungsi untuk aplikasi yang proyek produksinya tidak terdaftar di mesin lokal. Diagnostik yang sama menampilkan status kesehatan setiap aplikasi beserta pemeriksaan individualnya, terpisah dari status prosesnya: proses yang online masih dapat memiliki antrean email yang tidak sehat.

Diagnostik melaporkan transport RPC, autentikasi, kebaruan heartbeat, dan waktu percobaan ulang secara terpisah dari backlog replikasi dan acknowledgment. Kegagalan pembacaan tetap mempertahankan penyebabnya alih-alih tampil sebagai antrean kosong atau node yang belum diperiksa. Perbaikan historis menampilkan hitungan terverifikasi/dipulihkan secara terpisah; jurnal rekonsiliasi yang tidak dapat dibaca tetap menjadi peringatan. Interpretasi yang sama tersedia melalui `omnitron node check <id>`; lihat [diagnostik operasional](./diagnostics.md#rpc-connection-and-replication).

Diagnostik memisahkan kanal replikasi dari relai telemetri opsional. Setiap node yang telah diperbarui mengekspos observasi relainya: controller dapat melaporkan agregator basis data lokal; worker secara eksplisit melaporkan **not applicable** dan mengarah ke replikasi persisten. Endpoint yang tidak ada pada backend versi lama tetap berstatus **unavailable**, demikian pula error autentikasi dan konektivitas. CLI dan Console menginterpretasikan kontrak yang sama; ketiadaan data tidak pernah diubah menjadi pembacaan sehat atau zero-loss yang dibuat-buat.

Mode langsung melakukan polling terhadap `OmnitronLogs.streamLogs`; rentang waktu dan halaman yang lebih lama menggunakan `queryLogs`. Keduanya menerapkan filter node, aplikasi, level, dan label yang sama. Paginasi riwayat membekukan batas `from` maupun `to` serta membaca ulang baris batas pada setiap halaman; jika riwayat bergeser di bawah kursor, Console akan meminta Anda untuk menyegarkan daripada melewatkan atau menduplikasi entri. Menghapus filter tetap mempertahankan parameter URL proyek dan stack yang dipilih. Pencarian aplikasi, node, dan pesan tetap terlihat. **Filters** memperluas label, level, rentang waktu, dan perintah CLI yang dapat disalin; jumlahnya menampilkan grup filter lanjutan yang aktif meskipun sedang diciutkan. Menciutkan panel ini tidak mereset kueri. Pesan menempati baris terpisah pada layar sempit dan dapat diperluas dengan Enter, Spasi, atau pointer, termasuk entri tanpa metadata terstruktur. Warna teks dan tingkat keparahan mengikuti tema terang atau gelap yang aktif.
Pencarian mencocokkan teks pesan literal dalam catatan yang tersimpan. Filter level mencocokkan setiap level yang dipilih secara persis pada tampilan langsung maupun historis. Pilih `unknown` untuk menemukan pesan yang sumbernya tidak menyertakan tingkat keparahan yang dapat dikenali. Untuk pilihan yang sama pada node jarak jauh, gunakan `omnitron logs <app> --node <node> --level unknown`. Filter CLI berperingkat seperti `--level warn` juga menyertakan tingkat keparahan yang lebih tinggi. Perluas sebuah baris untuk memeriksa node sumbernya, metadata terstruktur, dan—jika `traceId` tersedia—melompat langsung ke trace terdistribusi tersebut di **Traces** tanpa kehilangan filter log Anda.

Kontrol salin menyediakan `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` untuk cakupan aplikasi/node yang dipilih. Filter pencarian, level, dan waktu tidak disertakan dalam perintah dasar tersebut; `--grep` pada CLI berupa ekspresi reguler. Gunakan **Clear filters** untuk menghapus filter log aktif tanpa kehilangan workspace yang dipilih.

Administrator yang perannya mencakup `OmnitronTelemetry.previewReset` dan `OmnitronTelemetry.resetHistory` juga melihat **Reset history** pada **Logs**. Konfirmasinya menggunakan `ReviewDialog` milik Prism dengan frasa konfirmasi yang diketik (`RESET LOGS` atau `RESET BOTH`) serta menawarkan **Check audit record** jika balasan konfirmasi hilang, sesuai dengan [`omnitron telemetry reset`](./cli.md#telemetry-reset).

### Metrik {#metrics}

**Metrics** menggunakan grafik Prism untuk CPU dan memori residen, dengan jendela waktu 5 menit, 15 menit, dan 1 jam. Bucket masing-masing berupa rata-rata 10 detik, 30 detik, dan 1 menit. Label waktu menggunakan zona waktu lokal peramban; nilai byte menggunakan unit biner (KiB, MiB, GiB). CPU tidak dibatasi hingga 100%.

Di workspace sistem, kartu-kartu merangkum proses milik controller. Di dalam proyek, kartu tersebut menghitung aplikasi dalam stack yang dipilih, menggunakan inventaris yang sama dengan **Applications**. Riwayat mempertahankan identitas metrik, aplikasi, dan node pelapor. Alias stack jarak jauh diselesaikan dari deployment stack dan registri node; nama aplikasi yang cocok di mesin lain tidak disertakan. Total aplikasi menjadi nilai bawaan; baris child-process bersifat opsional (opt-in) dan tidak boleh ditambahkan ke total induk.

- Pilih chip seri dengan pointer atau papan ketik untuk menyembunyikan/menampilkannya, serta bandingkan sumber CPU dan memori berlabel secara langsung (termasuk pembacaan ringkas yang aksesibel pada viewport seluler).
- **Data** membuka tabel yang dapat digulir dengan papan ketik berisi nilai terbaru, rata-rata, puncak, jumlah sampel, dan waktu sampel terakhir. Rata-rata dan puncak menggambarkan bucket yang dikembalikan, bukan nilai ekstrem mentah di tingkat event.
- Bucket yang hilang akan memutus garis grafik. Jendela kosong dan kueri yang gagal memiliki status berbeda; penyegaran yang gagal mempertahankan grafik sebelumnya disertai peringatan yang terlihat.
- **Live** mengontrol polling 10 detik. Penyegaran manual tetap tersedia. Mengubah cakupan atau jendela waktu akan memuat pilihan tersebut satu kali meskipun Live dijeda.
- Ingesti log secara eksplisit berlaku di seluruh daemon. Panel opsional **Log store** menampilkan hitungan kumulatif untuk semua proyek, terlepas dari jendela waktu yang dipilih. Pemindaian penyimpanannya hanya berjalan saat panel diperluas, paling banyak sekali per menit secara otomatis.
- Administrator dengan `OmnitronTelemetry.previewReset` dan `OmnitronTelemetry.resetHistory` dapat membuka **Reset history** dari **Metrics** untuk mempratinjau dan memotong riwayat metrik controller (`RESET METRICS` atau `RESET BOTH` di `ReviewDialog`), dengan **Check audit record** tersedia jika responsnya tidak diketahui.

Gunakan [Dashboard Builder](#dashboard-builder) di salah satu workspace untuk menyusun panel. Grafik CPU dan memorinya menggunakan observasi tersimpan yang sama dengan halaman **Metrics** milik proyek.

### Topologi {#topology}

Tindakan **Workspace** membuka [editor target](./topology.md): draf berversi, validasi penempatan, bukti koneksi, dan penerimaan yang ditinjau. Target yang diterima terpisah dari konfigurasi deployment dan restart; migrasi runtime tidak dijalankan oleh editor.

`/topology` adalah diagram deployment yang dibangun dari `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status`, dan `OmnitronInfra.listContainers`. Diagram ini menampilkan mesin, aplikasi, layanan yang diprovisikan, dan gateway dari stack yang dipilih. Garis penghubung (edge) merepresentasikan kepemilikan/ketergantungan layanan yang dideklarasikan, bukan lalu lintas jaringan yang teramati. Pembacaan yang tidak lengkap diberi label secara eksplisit.

Grafik terbuka pada skala yang mudah dibaca (100% jika satu kartu muat), alih-alih mengecilkan setiap deployment ke dalam jendela. Kartu Prism ringkas menampilkan nama, status, dan pembacaan utama; daftar proses, pengidentifikasi image, dan konfigurasi lengkap tetap berada di inspektor. Grafik ketergantungan menggunakan jalur konsumen/penyedia dengan celah perutean yang jelas; pada layar sempit tampilannya menjadi satu kolom. Grafik tanpa bukti ketergantungan menggunakan kisi ringkas. Inspektor Connections menjelaskan bukti untuk setiap tautan.

Bilah alat menyediakan pencarian node, tampilan grafik dan daftar, pembesaran (zoom), kunci penempatan, layar penuh, dan penyegaran. **Fit graph** menampilkan setiap node. Klik persentase untuk kembali ke skala yang mudah dibaca. Seret kanvas untuk menggeser (pan), cubit untuk memperbesar/memperkecil, atau tahan Ctrl/Command sambil menggulir untuk memperbesar/memperkecil. Saat kanvas memiliki fokus, tombol panah menggeser, `+` dan `-` memperbesar/memperkecil, `0` menyesuaikan grafik ke layar, dan `1` memulihkan tampilan yang mudah dibaca. Minimap memiliki inset di sekitar viewport-nya dan muncul ketika kanvas memiliki ruang yang cukup, termasuk saat inspektor terbuka.

Seret kartu untuk memindahkannya. Kartu yang difokuskan bergerak dengan tombol panah. Tahan Shift untuk menggesernya lebih jauh. **Lock node positions** mencegah pergerakan yang tidak disengaja. Penempatan bertahan di seluruh polling dan pemuatan ulang di peramban ini untuk proyek dan stack yang dipilih. **Arrange nodes** menghapus penempatan tersebut dan memulihkan tata letak responsif. Mencari atau memilih node akan membawanya ke tampilan pada skala yang mudah dibaca. Memindahkan kartu hanya mengubah posisinya di peta.

Tautan yang dideklarasikan menggunakan port terpisah dan berbelok mengitari kartu yang menghalangi. Ketergantungan bersama menggunakan jalur terpisah. Koneksi antar-kartu pada kolom yang sama memanfaatkan ruang kosong di sampingnya. Kanvas lebar menempatkan grup deployment berdampingan. Layar sempit menampilkan satu kolom. Pilih node untuk menyorot tautan langsungnya atau pilih **Focus links** untuk mengisolasinya. Buka **Connections** untuk melihat bukti yang tercatat. Jika sebuah kartu menghalangi rute, relasinya tetap tersedia di daftar ini.

Memilih node akan membuka inspektor di samping grafik pada jendela lebar dan lembar modal pada jendela sempit. Tab Prism menawarkan ikhtisar, koneksi, konfigurasi, metrik, dan log yang tersedia. Riwayat CPU/memori untuk aplikasi lokal berasal dari layanan metrik, bukan dari sampel yang dibuat-buat saat panel laci dibuka. Pembacaan diperbarui seiring polling; mengubah cakupan akan menghapus pilihan lama. Kapasitas host yang tidak diketahui tidak dirender sebagai pengukur (gauge). Kontrol siklus hidup lokal mengikuti izin Console; aplikasi jarak jauh tetap dikelola melalui stack pemiliknya.

### Kontainer {#containers}

`/containers` di ruang kerja Omnitron menampilkan inventaris Docker controller ini, termasuk kontainer control-plane dan yang belum ditetapkan. Di dalam sebuah proyek, **All stacks** menampilkan kontainer lokal yang dimiliki proyek tersebut serta tautan ke stack remote-nya. Memilih stack lokal akan mempersempit tabel ke label kepemilikan yang terdaftar pada stack tersebut. **Local total** menghitung jumlah baris dalam cakupan tersebut.

Memilih stack remote atau klaster akan menampilkan infrastruktur baca-saja yang dikelompokkan berdasarkan node, dengan observasi yang sama seperti halaman detail stack. Setiap baris yang tersedia menampilkan layanan dan kontainer beserta port, siklus hidup, kesehatan, dan pengaturannya yang dilaporkan. Sebuah node dapat melaporkan inventaris yang kosong. Inventaris yang tidak tersedia menampilkan cakupannya beserta alasan yang dilaporkan. Perluas **Configured services** untuk memeriksa deklarasi yang status runtime-nya belum teramati.

Akses langsung memuat lokasi stack yang belum ada melalui store proyek bersama. Lokasi yang tidak diketahui menampilkan status memuat; pembacaan yang gagal menjelaskan kegagalannya dan menawarkan Retry. Halaman ini tidak pernah memperlakukan metadata stack yang tidak tersedia sebagai bukti bahwa tidak ada stack remote. Bilah status menangani pembaruan berkelanjutan, dan pembacaan bersamaan berbagi satu permintaan.

Inventaris menampilkan status yang teramati, image, kesehatan, port yang dipublikasikan, dan cakupan. **Not reported** tidak membuktikan kondisi sehat. Periksa log langsung dari sebuah baris. Tindakan mulai, hentikan, hapus, dan pemuatan log mengikat setiap mutasi ke ID Docker yang tepat dari kontainer yang ditinjau (`expectedContainerId`), menampilkan progres pada kontainer yang terdampak, dan mencegah tindakan duplikat bersamaan sehingga klik yang kedaluwarsa tidak dapat bertindak pada kontainer yang telah dibuat ulang. Setelah permintaan siklus hidup, Console menyegarkan inventaris yang teramati sebelum mengaktifkan tindakan lain. Timeout atau RPC yang terputus berarti konfirmasi tidak tersedia: operasi tersebut mungkin sudah selesai. Console menampilkan ketidakpastian itu dan tidak pernah memutar ulang mutasi secara otomatis. Jika penyegaran juga gagal, tabel tetap mempertahankan inventaris terakhir dengan pesan galat pembacaan terpisah; periksa status saat ini sebelum mencoba lagi. Kegagalan lain tetap menampilkan alasan yang dilaporkan. Tindakan siklus hidup tetap mematuhi peran dan kepemilikan. Indikator **Read only** menjelaskan pembatasan klaster atau platform; arahkan fokus ke indikator tersebut untuk memeriksa alasannya.

### Deployment {#deployments}

Buka **Deployments** di ruang kerja sistem untuk melihat transfer dan permulaan yang tercatat di seluruh proyek. Pilih proyek atau stack untuk mempersempit tabel. Stack yang tercatat dengan pemilik yang diketahui akan tertaut ke stack proyek tersebut. Buka **Stacks** untuk memeriksa statusnya saat ini, **Releases** untuk memilih build, atau **Audit** untuk melihat riwayat kejadian lengkap.

Tabel default menampilkan permulaan terbaru yang tercatat per stack, termasuk sumber, aktor, dan rilisnya jika tercatat. Hal ini tidak membuktikan apa yang sedang berjalan saat ini. Tabel aplikasi lama yang terpisah menyimpan catatan lama, yang label versi yang diminta serta status keberhasilannya tidak membuktikan adanya deployment artefak. Jalur mutasi lamanya dinonaktifkan baik di RPC maupun di Console; gunakan alur kerja rilis/stack untuk melakukan deployment atau kembali ke rilis sebelumnya.

Observasi transfer mengikuti proyek dan stack yang dipilih, termasuk konfigurasi yang diimpor. Setiap baris menampilkan node, aplikasi, fase terakhir, dan pesan diagnostik. **Transfer details** menampilkan ID operasi, waktu observasi, dan ID rilis apa pun yang ada. Observasi yang kedaluwarsa atau terhenti menunjukkan bahwa penyelesaiannya tidak diketahui. Controller versi lebih awal dapat mengembalikan observasi tanpa atribusi, yang memiliki daftar terpisah yang dapat diperluas. Halaman ini hanya meminta tampilan yang diizinkan untuk pengguna saat ini. CLI mengekspos observasi yang sama melalui `omnitron stack progress`.

### Peringatan {#alerts}

Buka **Alerts** di navigasi global untuk melihat peringatan di semua ruang kerja. Ketika bilah status menampilkan jumlah peringatan yang aktif, pilih angka tersebut untuk langsung menuju **Active Alerts** di `/alerts#firing`. Ini juga berfungsi dari ruang kerja proyek. Tautan bilah status memerlukan izin untuk membaca ringkasan peringatan, peringatan aktif, dan aturan.

Notifikasi desktop dan suara menggunakan izin baca peringatan aktif. Pembacaan pertama yang berhasil akan mencatat apa yang sudah berstatus aktif. Peringatan berikutnya pada tingkat keparahan yang dipilih di **Settings** atau di atasnya dapat memberi tahu Anda dari halaman mana pun, termasuk tab latar belakang. Mencabut akses atau keluar akan membuang pembacaan yang tertunda. Sesi yang baru diberi otorisasi dimulai dengan daftar peringatan aktifnya sendiri.

Daftar aktif menampilkan hingga 100 peringatan aktif terbaru, beserta tingkat keparahan, pesan, dan waktu pemicuannya. Peringatan yang sudah diakui tetap berada dalam daftar hingga teratasi. Jika peringatan sudah bersih sebelum Anda membuka tautan, bagian tersebut menunjukkan bahwa tidak ada peringatan aktif. Mengakui peringatan dan menyunting aturannya masing-masing memerlukan izin yang sesuai; pembaruan dan penghapusan aturan mengirimkan `expectedRevision` optimistik agar penyuntingan bersamaan gagal secara bersih alih-alih saling menimpa secara diam-diam.

Laci **Notifications** terpadu (dibangun dengan `NotificationCenter` milik Prism) menggabungkan notifikasi peringatan dan alur dalam satu umpan serta menyinkronkan tanda terima baca pribadi per akun di seluruh tab melalui `OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead`, dan event push `daemon.inbox_changed`. Dialog tinjauan menggunakan `ReviewDialog` milik Prism sehingga judul dan tindakan konfirmasi tetap terlihat saat menggulir inventaris yang panjang.

### Pipeline {#pipelines}

Buka **Pipelines** untuk menyunting definisi dan **Runs** untuk memeriksa langkah-langkah dari eksekusi yang tercatat. Ruang kerja yang dipilih memfilter definisi berdasarkan target saat ini dan eksekusi berdasarkan target yang disimpan saat admisi; Anda dapat mencari eksekusi secara langsung dan memeriksa nama otomatisasi asli setiap eksekusi beserta cakupan targetnya. Definisi dengan target di beberapa stack akan muncul di setiap ruang kerja yang cocok. Tanda terima lama yang hanya memiliki proyek akan muncul di bawah **All stacks** untuk proyek tersebut. Dari eksekusi yang terhenti, gunakan **Inspect remote receipts** untuk memeriksa target atau **Continue remaining steps** untuk melanjutkan pekerjaan yang telah ditinjau.

### Trace {#traces}

`/traces` adalah penampil trace terdistribusi bercakupan sistem yang didukung oleh `OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace`, dan `OmnitronTraces.getServiceMap`. Bernavigasi dari `traceId` pada entri log akan langsung membuka dan memuat trace yang cocok dalam satu kueri sambil mempertahankan konteks navigasi. Kedua RPC daftar dan peta layanan berjalan secara paralel melalui `Promise.allSettled` dengan polling setiap 15 detik (disertai penyegaran manual melalui tombol bilah alat atau `R`), sehingga kegagalan pada satu endpoint memunculkan peringatan tanpa mengosongkan tampilan lainnya.

Filter daftar trace terbaru (hingga 50 trace yang cocok, dipaginasi melalui `AdminDataTable`) berdasarkan **Service**, **Operation**, dan **Min duration (ms)**, atau atur ulang semua filter dalam satu klik. Memperluas baris trace akan membuka hierarki **SpanWaterfall** yang menampilkan layanan setiap span, operasi, bilah linimasa relatif, durasi, serta chip status `ok` / `error`. Di sebelah daftar, **Service Map** mentabulasikan jumlah panggilan sumber-ke-target, latensi rata-rata, dan persentase galat (disorot jika tingkat galat melebihi 5%).

### Node {#nodes}

`/nodes` — inventaris node armada. Per node:
- Status, hostname, stempel waktu terakhir terlihat.
- Bilah uptime (segmen hijau/kuning/merah selama 90 hari — didukung oleh `getUptimeBar`).
- Waktu pemeriksaan kesehatan terbaru yang tercatat diperbarui bersama status node, secara independen dari agregasi historis yang lebih lambat. Pembacaan riwayat yang tidak tersedia tetap mempertahankan bukti terakhir dan menampilkan peringatan.
- Pengujian konektivitas SSH.
- Tindakan per node: drain, hapus, sunting.
- Menyunting host, port SSH, pengguna, atau metode autentikasi node akan menghapus draf kredensial SSH yang telah dimasukkan dan memblokir **Save** hingga kunci yang terdaftar atau kata sandi dipilih secara eksplisit untuk tujuan baru; kunci yang ditemukan tidak pernah dipilih secara otomatis. Mengubah nama node tetap mempertahankan kredensial tersimpannya. Mengganti kunci terenkripsi memerlukan frasa sandi baru atau mencentang opsi secara eksplisit untuk menghapus frasa sandi tersimpan. Kehilangan akses penemuan kunci hanya menghapus kolom kunci dan frasa sandi.
- **Diagnose** melaporkan partisipasi klaster, aplikasi node yang tidak sehat (menganggap kedaluwarsa pemeriksaan kesiapan yang usang alih-alih menampilkan hasil lulus lama sebagai status saat ini), dan operasi penerima yang diumumkan oleh backend tersebut; filter node yang tidak sehat mempertahankan fokus saat menyelidiki diagnostik bercakupan. Bukti partisipasi yang tidak ada dari daemon versi lama ditampilkan sebagai tidak diketahui.

Di **Nodes → Managed backend updates**, seorang administrator memilih build dan urutan server. **Stage from controller catalog** mendistribusikan runtime tersegel yang cocok ke setiap server. Persiapan langsung mengembalikan tautan dan menampilkan progres kualifikasi. Tinjau kandidat, pemilik, dan target rollback setiap server sebelum memilih **Apply reviewed plan**. Peninjau dapat membuka kembali tanda terima untuk melihat apa yang telah selesai dan di mana eksekusi berhenti. Lihat [serah terima armada](./backend-handoff.md#upgrade-a-fleet-of-managed-backends) untuk staging artefak, perintah CLI, dan pemulihan.

### Pencadangan {#backups}

Buka **Infrastructure → Backups** (`/backups`, cakupan sistem) untuk memeriksa cakupan pencadangan, catatan arsip, dan tanda terima operasi tanpa menjalankan mutasi. Halaman ini memerlukan setidaknya salah satu dari `OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups`, atau `OmnitronBackups.listOperations`. Setiap tab dimuat secara independen saat dibuka dengan tombol **Refresh** manual dan menyembunyikan baris sebelumnya jika pembacaan gagal:

- **Coverage** (`getBackupStatus`): jeda admisi atau peringatan operasi yang belum terkonfirmasi, jadwal yang dikonfigurasi (eksekusi berikutnya, hasil lulus terakhir, jumlah kegagalan, yang dilewati, dan yang dikecualikan), pengecualian terjadwal, serta cakupan per stack.
- **Archives** (`listBackups`): tabel yang dapat dicari berdasarkan asal, basis data, bucket, atau ID arsip beserta tanggal UTC dan ukurannya, dengan catatan eksplisit mengenai asal lama yang tidak tercatat dan cakupan isi objek.
- **Operations** (`listOperations`): tanda terima pencadangan/pemulihan yang tertunda dan telah ditinjau, termasuk ID operasi dan status `Reviewed · outcome still unknown`.

Catatan arsip dan nama jadwal yang ditampilkan berasal dari indeks controller; keduanya tidak memverifikasi keterjangkauan tujuan maupun membuktikan kesiapan pemulihan. Gunakan [`omnitron backup`](./cli.md#backups) untuk mutasi dan pemulihan operasional.

### Proyek {#projects}

`/projects` adalah registri proyek berskala sistem yang disegarkan setiap 15 detik
selama tab terlihat dan dicerminkan oleh pengalih workspace di header. Cari
proyek terdaftar berdasarkan nama atau jalur; setiap kartu menampilkan nama
tampilan dan pengenal registri proyek, jumlah stack aktif dibandingkan total
stack terdaftar (memisahkan sumber konfigurasi utama dan yang diimpor), jalur
direktori absolut, stack yang diaktifkan, dan usia pendaftaran; memilih kartu
tersebut akan membuka workspace proyek yang bersangkutan. Pengeditan pendaftaran
melindungi dari peninjauan usang ketika metadata proyek berubah secara bersamaan.

Tindakan yang tersedia mengikuti izin `OmnitronProject`:

- **Buat proyek** (`reviewProjectCreation` dan `createProject`) — menyiapkan
  kerangka proyek pemula yang telah ditinjau.
- **Tambahkan proyek yang ada** (`addProject`) — mendaftarkan direktori
  repositori yang sudah ada yang berisi konfigurasi Omnitron (setelah
  pratinjau dengan `omnitron init --existing --check`).
- **Impor stack** (`importConfiguration`) — melampirkan konfigurasi stack
  subdirektori ke dalam proyek yang dipilih.
- **Pengaturan proyek** (`updateProject`) — memperbarui jalur repositori
  terdaftar dan mencantumkan konfigurasi stack yang terlampir.
- **Hapus proyek** (`removeProject`) — membatalkan pendaftaran proyek tanpa
  menghapus file apa pun di disk. Penghapusan tetap dinonaktifkan selama
  `runningStacks > 0` hingga semua stack yang berjalan di proyek tersebut dihentikan.

### Sistem {#system}

Buka `/system` untuk memeriksa host yang menjalankan daemon. **Host** memilih daemon yang terhubung atau node mesh terdaftar apabila peran Anda mengizinkan pembacaan jarak jauh. Node dan tab detail yang dipilih tercantum di URL. Setiap pembacaan mengidentifikasi host pelapor, waktu pengumpulan, dan durasinya. **Live** melakukan polling setiap lima detik selama tab terlihat. Jeda fitur ini untuk membandingkan angka atau gunakan **Segarkan snapshot sistem** untuk satu kali observasi.

Di Omnitron 0.4.15, **Periksa penyimpanan** membuka pembacaan perangkat keras ketika host yang dipilih melaporkan gangguan. Pada tab **Penyimpanan**, status perangkat keras dan kapasitas sistem file tetap terlihat secara independen. Anda dapat melihat berapa banyak anggota mirror yang tersinkronisasi meskipun sistem file memiliki banyak ruang kosong. Lihat [Mendiagnosis mirror yang terdegradasi](diagnostics.md#host-storage-health).

Controller meminta node yang dipilih untuk mengirimkan snapshot miliknya sendiri melalui mesh terautentikasi. Kedua sisi harus mendukung pembacaan ini. Jika node yang lebih lama menolak kredensial mesh, halaman akan menyebutkan nama node dan izin yang harus diperiksa. Seorang viewer dapat memilih node. Kredensial node hanya dapat menjawab untuk host miliknya sendiri.

Beban CPU, memori yang dialokasikan, mount yang paling penuh, dan throughput jaringan berbagi ringkasan yang ringkas. **Ikhtisar** mencakup waktu aktif host dan daemon, memori proses, build yang dilaporkan, dan beban per-core yang dapat diperluas. **Penyimpanan** mencantumkan semua mount yang dilaporkan berdasarkan utilisasi beserta byte yang tersedia. **Jaringan** mencantumkan antarmuka eksternal yang dilaporkan dengan kedua keluarga IP dan kecepatan tautan. Pada peer yang telah diperbarui, laju menggabungkan antarmuka eksternal yang aktif setelah sampel tersedia. Peer yang lebih lama melaporkan cakupan pengambilan sampel jaringan aslinya.

Snapshot parsial menyebutkan setiap kolektor yang hilang beserta alasannya. Peer yang tidak tersedia mempertahankan observasi terakhirnya dengan peringatan. Mengganti host akan menghapus pembacaan sebelumnya. Snapshot yang berumur lebih dari 15 detik ditandai usang. Jam jarak jauh yang lebih cepat dari 15 detik dilaporkan secara terpisah. CLI dan agen dapat memperoleh snapshot yang sama dengan `omnitron --json system --node <id>`.

### Pembuat Dasbor {#dashboard-builder}

Buka `/dashboard-builder`, pilih dasbor, lalu pilih **Edit tata letak**. **Tambah panel** memungkinkan Anda memilih jumlah aplikasi dan total sumber daya, riwayat CPU atau memori yang tersimpan, kegagalan dan restart, runtime controller, atau peringatan yang sedang aktif. Atur judul, lebar, dan nama aplikasi persis yang bersifat opsional. Panel aplikasi mengikuti proyek dan stack yang dipilih. Panel controller mengidentifikasi cakupannya secara eksplisit.

Gunakan opsi panel untuk mengeditnya, memindahkannya lebih awal atau lebih akhir (termasuk pemindahan langsung lewat keyboard dengan perlindungan konflik terhadap pengeditan tata letak secara bersamaan), atau menghapusnya. Tindakan-tindakan ini berfungsi dari keyboard. Kartu mengalir ulang menjadi satu kolom pada layar sempit. Tindakan **Data** pada grafik membuka observasi persis di baliknya. Grafik historis menggunakan sampel yang disimpan beserta cap waktu aslinya. Sampel yang hilang menyisakan celah. Sumber yang tidak tersedia atau izin yang hilang akan muncul pada panel yang terdampak. Permintaan peringatan yang gagal tidak dapat berubah menjadi hitungan nol.

Dengan **Live** dijeda, memilih sumber data atau jendela riwayat lain akan membacanya satu kali. **Segarkan** meminta observasi lainnya.

**Opsi dasbor → Pengaturan** mengubah nama, interval penyegaran, dan jendela riwayat. **Dasbor baru** memulai papan kosong. **Duplikat** membuat tata letak independen. **Ekspor tata letak** dan **Impor tata letak** mentransfer JSON berversi antarbrowser. Impor memvalidasi tata letak dan membuat dasbor terpisah. Pengeditan tata letak disimpan di browser ini. Jika penyimpanan menolak penulisan, ekspor tata letak sesi sebelum menutupnya. Dokumen berisi definisi panel dan filter. Pengukuran dan izin berasal dari Console penerima.

### Pengaturan {#settings}

`/settings` menggunakan empat tab Prism untuk akun yang sedang masuk dan
preferensi peringatan lokal browser:

- **Umum** — menampilkan profil akun saat ini (nama pengguna, nama tampilan,
  peran, ID pengguna) di samping kartu **Runtime backend** (`BackendRuntimeCard`).
- **Keamanan** — pengubahan kata sandi mandiri yang divalidasi di sisi klien
  dengan `consolePasswordError` sebelum memanggil `OmnitronAuth.changePassword`.
- **Sesi** — mencantumkan sesi aktif dari `OmnitronAuth.getActiveSessions`,
  menandai sesi `current`, mencabut sesi individual yang bukan sesi saat ini
  melalui `OmnitronAuth.signOut`, dan menyediakan **Cabut Semua Lainnya**
  ketika lebih dari satu sesi lain aktif.
- **Notifikasi** — tombol lokal browser (`localStorage`) untuk notifikasi
  desktop (meminta izin `Notification` browser saat diaktifkan), peringatan
  suara, dan ambang batas keparahan minimum (`ALERT_SEVERITIES`: `info`,
  `warning`, `critical`).

Pemilihan tema (**Terang**, **Gelap**, **Gunakan tema sistem**) berada di menu
**Akun** pada header, bukan di tab Pengaturan yang terpisah.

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

Token akses disimpan di `sessionStorage` dengan kunci `omnitron_token`
(melalui `SessionTokenStorage` milik Prism). Keluar akan menghapusnya dan
memanggil `OmnitronAuth.signOut({ sessionId })`. Metode `signIn`,
`validateToken`, `validateSession`, `refreshSession`, dan `signOut`
mendeklarasikan akses transport anonim. ID sesi tetap merupakan kredensial
pembawa; keluar yang terautentikasi juga memeriksa kepemilikan.

## RBAC di UI {#rbac-in-the-ui}

Aplikasi web menggunakan tiga peran manusia milik daemon (`viewer`, `operator`, `admin`) melalui `OmnitronAccess.describe()`. Responsnya dibangun dari dekorator RPC aktif dan aturan otorisasi. Tidak ada matriks peran yang dikelola secara independen di browser.

| Permukaan | Perilaku |
| --- | --- |
| Navigasi dan halaman terproteksi | Hanya tampil ketika metode baca pendukungnya diberikan izin (`/audit` memerlukan `OmnitronAudit.available` dan `OmnitronAudit.list`; `/pipelines` proyek memerlukan `OmnitronPipelines.listWorkspace`; `/backups` memerlukan izin baca `OmnitronBackups` apa pun) |
| Kontrol mutasi dan dialog | Sembunyikan ketika kapabilitas RPC yang sesuai tidak ada |
| Akses | Menampilkan izin metode akun saat ini; kontrol akun administrator memerlukan izinnya sendiri |
| Workspace SSH | Khusus administrator, dengan pemeriksaan sesi aktif dan kepemilikan pada setiap operasi |
| Pengaturan | Preferensi akun/sesi saat ini dan perubahan kata sandi |

`useAccess()` dan `Can` menggunakan kapabilitas `service.method` bertipe; `AccessBoundary` menggunakan entri autentikasi khusus guard milik Prism. Verifikasi yang hilang atau gagal tidak memberikan izin apa pun. Daemon menegakkan setiap permintaan secara independen. Lihat [Akses Console](./access.md) untuk batasan dan titik ekstensi.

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

Console menggunakan dua transport untuk satu API Netron. Pemanggilan bertipe seperti `OmnitronLogs.queryLogs` dan `OmnitronNodes.getKernelRollout` menggunakan transport HTTP di bawah `/netron/`. Event dorong menggunakan transport WebSocket di `/ws`. Browser mengautentikasi peer Netron-nya dan berlangganan melalui `OmnitronEvents`.

Aplikasi web berlangganan melalui satu `DaemonWsClient`
(`src/netron/ws-client.ts`) yang memasok penyimpanan real-time bersama.
Bilah status mempertahankan langganan di seluruh Console yang terautentikasi,
termasuk entri langsung ke Access, Files, atau Terminal. Langganan halaman
berbagi koneksi yang sama; meninggalkan suatu halaman tidak memutus koneksi
bilah status.

**Live** berarti autentikasi dan langganan event keduanya telah berhasil.
**Polling** berarti push tidak tersedia dan polling berbatas memasok pembaruan.
Melepaskan konsumen terakhir akan segera mereset status koneksi; halaman yang
sebelumnya terhubung tidak dapat meninggalkan indikator Live yang usang. Keluar
dan sesi yang dicabut akan menutup langganannya. Aturan ini berlaku untuk setiap
peran yang berwenang.

## Mode build / run {#build--run-modes}

### Mode dev {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

Klien RPC menggunakan `baseUrl` relatif, sehingga server dev Vite memproksi daemon untuknya (lihat `vite.config.ts`): `/netron/*` → `http://localhost:9801` (HTTP daemon) dan `/ws` → transpor WebSocket Netron daemon di `:9802`. Daemon harus sudah berjalan (`omnitron up`).

Server dev sengaja ditempatkan di `9810`, di luar rentang `9800`–`9803`. Sebelumnya server ini meminta `9802` — port WebSocket daemon — sehingga tidak dapat dimulai ketika daemon yang menjadi tujuannya sedang berjalan, dan proksi `/ws` miliknya sendiri mengarah balik ke dirinya sendiri. Masuklah menggunakan akun yang sama seperti yang Anda gunakan pada build produksi — migrasi `001_initial_schema` melakukan seeding satu pengguna `admin` dengan kata sandi `admin` saat daemon pertama kali dijalankan, dan kata sandi tersebut harus diubah melalui Settings → Security sebelum diekspos ke luar. Startup Console akan kembali ke loopback selama seed ini masih digunakan. Master menolak pendaftaran TCP/HTTP/WebSocket publik sampai pemeriksaan kredensial memastikan seed tersebut tidak lagi diterima; pemeriksaan yang tidak tersedia juga menolak publikasi.

### Build produksi {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Bundel hasil kompilasi ditempatkan di `webapp/dist/`. Bundel ini **tidak** disajikan langsung oleh daemon — `omnitron webapp start` menjalankan kontainer `omnitron-nginx` yang memasang `dist/`, menyajikannya di `:9800`, dan melakukan reverse-proxy `/netron/*` ke listener HTTP daemon (`:9801`) serta `/ws` ke transpor WebSocket-nya (`:9802`).

Kontainer nginx yang sedang berjalan dapat membaca direktori ini secara langsung. Untuk validasi saat Console sedang melayani trafik, gunakan [build terisolasi](#publishing-console-updates) dari root repositori Omni. Direktori keluaran harus baru.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Aktifkan backend dan frontend secara bersamaan ketika suatu perubahan menambahkan layanan RPC. `OmnitronAccess` dan `OmnitronTerminal` didaftarkan selama startup master; menyalin aset peramban saja tidak dapat mengaktifkannya. Rencanakan restart daemon dengan mempertimbangkan beban kerja yang diawasi, verifikasi layanan baru melalui CLI, lalu alihkan aset yang disajikan. Pertahankan frontend sebelumnya agar tersedia untuk rollback.

Sebelum restart, catat status setiap aplikasi dan status proses turunannya, bukan hanya jumlah agregat yang online. Periksa bahwa berkas eksekusi native masih ada, grafik dependensi yang terpasang mengarah ke instance Titan yang dimaksud, dan pemeriksaan runtime imutabel berhasil lolos. Proses yang berjalan lama dapat tetap tampak sehat setelah dependensi di disk tidak lagi kompatibel untuk start baru.

Simpan backend sebelumnya, frontend, konfigurasi, snapshot basis data yang konsisten, lockfile, dan artefak dependensi yang sebenarnya. Revisi sumber atau manifes hash saja tidak dapat merekonstruksi runtime yang tertaut pengembangan dan tidak diarsipkan. Jangan mengganti hash integritas lama milik suatu eksperimen untuk menerima dependensi baru; daftarkan kelanjutan yang terpisah dan pertahankan hasil sebelumnya.

Setelah aktivasi, verifikasi izin efektif dengan `omnitron access show`, bandingkan setiap proses yang sebelumnya berjalan dengan baseline, dan periksa kesehatan aplikasi selain status proses. Uji tampilan admin, operator, dan viewer, pencabutan sesi, serta koneksi SSH yang diverifikasi secara independen. Pastikan perubahan trust dan event siklus hidup terminal muncul di Audit. Hapus akun uji sementara dan tutup shell pengujian setelah verifikasi selesai.

### Membuka webapp {#open-the-webapp}

| Perintah | Efek |
| ------- | ------ |
| `omnitron webapp build` | Mengompilasi bundel (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Memulai kontainer `omnitron-nginx` yang menyajikan aset statis + gateway (`-f`/`--force` membuatnya ulang) |
| `omnitron webapp stop` | Menghentikan dan menghapus kontainer nginx |
| `omnitron webapp status` | Melaporkan apakah kontainer console berjalan / sehat |
| `omnitron webapp open` | Membuka webapp yang berjalan di peramban sistem (memulainya terlebih dahulu jika berhenti) |

Semua perintah siklus hidup Console mendukung `--json` dengan satu hasil terstruktur dan tanpa teks progres. Tindak lanjut yang gagal setelah startup berhasil dilaporkan sebagai `outcome: "applied"`, alih-alih menyiratkan bahwa Console dihentikan kembali. Gunakan `omnitron --json webapp status` untuk memeriksa status kontainer yang teramati; lihat [Keluaran CLI dan hasil siklus hidup](./cli.md#webapp-console-ui).


## Pengalih proyek {#project-switcher}

Header menampilkan workspace yang disebutkan oleh URL saat ini. Gunakan menu workspace untuk mengunjungi kembali suatu proyek. Membuka tautan ke proyek lain akan membawa Anda ke pemilik sumber daya tersebut, termasuk di tab baru. Tombol Kembali pada peramban mengembalikan Anda ke alamat sebelumnya beserta filter stack-nya.

## Data kosong dan tidak tersedia {#empty--error-states}

Inventaris yang selesai dengan nol entri menampilkan status kosong. Kegagalan pembacaan awal menampilkan galat beserta tindakan coba lagi. Ketika penyegaran gagal setelah keberhasilan sebelumnya, halaman yang mempertahankan pengamatan terakhir melabelinya sebagai usang. Penolakan akses menghapus pembacaan yang dilindungi pada tampilan yang terdampak. Respons yang terlambat dari tampilan sebelumnya tidak dapat mengisinya kembali. Periksa workspace dan izin saat ini sebelum mencoba lagi.

## Karakteristik performa {#performance-characteristics}

- **Code-splitting** — setiap halaman dimuat dengan `React.lazy`.
- **HMR** — Vite + SWC; instan dalam mode dev.
- **Polling + push** — halaman melakukan polling ke daemon secara berkala dan store realtime `zustand` bersama menerapkan event yang didorong; tanpa lapisan cache TanStack/React Query. `usePolledResource` dan `usePollingEffect` mengikat polling di `useLayoutEffect` (memperbarui ref callback hanya setelah render yang ter-commit) sehingga React `<Suspense>` memutus timer dan menjeda pembacaan latar belakang saat tampilan ditangguhkan atau disembunyikan, dan pembaca inventaris yang terpasang tetap tersedia selama polling fase layout.
- **WebSocket** untuk pelanggan `OmnitronEvents` — satu soket `DaemonWsClient` per tab.

## Menambahkan halaman baru {#adding-a-new-page}

1. Tempatkan halaman di bawah `src/pages/` dan daftarkan rute lazy-nya di `src/routes/index.tsx`.
2. Deklarasikan cakupan sistem atau proyek halaman, izin RPC yang diperlukan, dan dukungan filter stack di `src/routes/navigation.tsx`. Sidebar, command palette, dan route guard membaca definisi yang sama. Gunakan pembangun URL workspace bersama untuk tautan ke sumber daya.
3. Baca melalui layanan Netron bertipe di `src/netron/client.ts`. Gunakan kembali inventaris bersama untuk data proyek dan `usePolledResource` untuk pembacaan yang disegarkan secara independen.
4. Uji akses langsung, perubahan workspace, dan peran dengan hak akses paling rendah yang dapat menggunakan halaman tersebut.

## Anti-pola {#anti-patterns}

- **Menyimpan rahasia di `localStorage`.** Gunakan hanya untuk token autentikasi; untuk rahasia yang sebenarnya, `OmnitronSecrets` milik daemon adalah tempat yang tepat.
- **Melakukan polling alih-alih berlangganan.** Ketika `OmnitronEvents` sudah memancarkan perubahannya, gunakanlah — ini menghemat banyak roundtrip RPC ke daemon.
- **Melewati `AuthGuard`.** Setiap rute yang dilindungi harus berada di bawah pembungkus `<AuthGuard>`; pemeriksaan autentikasi ad-hoc per halaman mudah menyimpang.
- **Memanggil daemon langsung dengan `fetch`.** Gunakan proksi layanan bertipe dari `src/netron/client.ts` — proksi tersebut membawa bearer token dan memberi Anda tipe end-to-end dari DTO daemon.

## Administrasi SSH dan peran {#ssh-and-role-administration}

[Workspace SSH](./terminal.md) menyediakan tab terminal independen, tampilan terpisah, pencarian, peninjauan tempel, dan siklus hidup CLI/backend bersama melalui Xec. Halaman ini dimuat secara lazy dan tetap terpasang di seluruh navigasi setelah penggunaan pertama.

[Access](./access.md) menampilkan kebijakan daemon yang sedang berjalan kepada setiap peran manusia. Administrator dapat membuat akun, mengubah peran, dan mencabut sesi. Perubahan akun dan baris auditnya di-commit secara bersamaan; kueri direktori akun tidak pernah mengembalikan hash kata sandi atau rahasia faktor kedua.

## Navigasi ringkas dan pengguliran {#compact-navigation-and-scrolling}

Halaman Console menggunakan satu jalur breadcrumb untuk lokasi dan navigasi. Judul tingkat satu yang tersembunyi dan judul tab browser tetap menyimpan nama halaman demi aksesibilitas. Crumb induk menggunakan perutean sisi klien, sehingga berpindah antarbagian tetap mempertahankan workspace yang sudah dimuat beserta sesi SSH-nya. Aksi halaman tetap berada di samping jalur breadcrumb; judul konten tetap mengidentifikasi kartu dan subbagian.

Item sidebar yang aktif mengidentifikasi bagian yang memiliki resource yang sedang terbuka. Breadcrumb induk menautkan ke inventaris yang dapat dibaca oleh operator. Tombol Back pada browser memulihkan halaman perujuk beserta workspace dan filter aslinya.

Shell aplikasi menempati seluruh viewport yang tersedia. Header, navigasi, dan bilah statusnya tetap berada di dalam jendela, sementara halaman biasa digulir di area utama. Panel SSH dan kanvas topologi memiliki pengguliran internalnya sendiri. Bilah status secara bertahap menyembunyikan detail sekunder pada layar sempit sambil tetap mempertahankan informasi koneksi dan kesehatan aplikasi. Token tema Prism menyediakan warna latar belakang terminal, teks, kursor, dan seleksi.


### Umpan balik untuk operasi {#feedback-for-operations}

Pekerjaan yang dipicu pengguna merespons secara langsung di titik aksinya. `OperationStatus` bersama milik Console menampilkan nama operasi, konteks yang relevan, dan waktu tunggu yang telah berlalu; tombol pemuatan MUI mencegah pengiriman berulang. Setelah sepuluh detik, status secara eksplisit menyatakan bahwa operasi masih menunggu konfirmasi. Ini adalah indikator menunggu, bukan perkiraan progres. Pembaca layar menerima status operasi tanpa pembaruan suara setiap detik; preferensi pengurangan gerakan (reduced-motion) dihormati.

Koneksi/penutupan SSH, pembukaan dan penyimpanan file, kontrol transfer, perubahan akun dan peran, impor stack, pembacaan/perencanaan/perubahan topologi, penyimpanan definisi otomatisasi, pembersihan rilis, dan penyegaran node manual menggunakan umpan balik ini. Kesalahan tetap berada di dialog atau workspace tempat operasi diminta. Mutasi tidak dicoba ulang secara otomatis. Batas waktu permintaan (timeout) tidak boleh digambarkan sebagai bukti bahwa operasi jarak jauh gagal atau dibatalkan.

Selama penyegaran latar belakang, tampilan terotorisasi saat ini dapat mempertahankan pembacaan terakhir yang berhasil. Penyegaran eksplisit menampilkan status menunggunya sendiri. Transfer menyimpan progres byte/file dari daemon; unggahan yang menunggu publikasi tidak berarti selesai hanya karena seluruh byte telah dikirimkan.

Kontrak desain untuk setiap aksi baru tetap sama: pengakuan langsung, status menunggu yang jujur, hasil yang terkonfirmasi atau kegagalan yang dapat ditindaklanjuti, serta detail sesuai permintaan. Pertahankan umpan balik utama di samping kontrol pemicunya; hindari banner dan dialog ganda. Penyelesaian yang tidak diketahui merupakan status tersendiri, tidak pernah dianggap berhasil atau diberi persentase buatan. Fokus keyboard dan pengumuman status yang aksesibel merupakan bagian dari aksi itu sendiri, bukan mode interaksi tambahan.

CLI dan agen harus menerima kategori hasil dan ID diagnostik yang sama dengan Console. Dalam HTTP RPC, kode kesalahan numerik yang stabil membedakan akses ditolak (403), identitas hilang (401), konflik (409), dan otoritas tidak tersedia (503). Baik spinner maupun string kesalahan berbahasa Inggris bukanlah kontrak otomatisasi.

### Membaca event log yang diperluas {#reading-an-expanded-log-event}

Event yang diperluas melanjutkan baris yang dipilih pada satu permukaan, dengan aksen level yang sempit dan konteks yang sejajar yang dipisahkan oleh pembatas tipis. Pesan multibaris mempertahankan pemisah baris dan token panjang membungkus (wrap) di dalam viewport. Pada jendela sempit, pesan berpindah ke bawah waktu, aplikasi, dan levelnya, sementara kolom metadata tersusun ke bawah.

**Enter** atau **Space** pada baris akan memperluasnya. **Escape** menciutkan event dan mengembalikan fokus ke tombol pembuka. Kolom aplikasi, waktu event dan waktu tangkap, stream sumber, trace, dan label tetap dapat dibaca tanpa membuka kartu JSON. **Raw event** menampilkan catatan asli yang lengkap, termasuk urutan penangkapan dan metadata penerimaan. **Copy JSON** menyalin catatan tersebut dan melaporkan kegagalan clipboard disertai opsi teks yang dapat dipilih sebagai cadangan.

### Tabel, filter, dan overlay {#tables-filters-and-overlays}

`Table` dan `AdminDataTable` bersama dari Prism menahan pengguliran horizontal di dalam `TableViewport`. Fokuskan area tabel bernama untuk menggulir dengan keyboard; baris dengan `onRowClick` juga menerima Enter dan Space tanpa mencegat tautan atau tombol bersarang. Paginasi tetap berada di luar baris yang digulir dan menata ulang tata letaknya saat kontainernya sempit. `maxHeight` membatasi baris, bukan paginasi. Console memberi tabel operasional yang lebar sebuah lebar minimum yang dapat dibaca alih-alih memadatkan kolomnya ke dalam jendela.

Audit adalah riwayat khusus administrator untuk aksi control-plane lintas proyek; pemilih workspace tidak mempersempit cakupannya. Filter resource, aksi, dan aktor bersifat eksplisit. Setiap baris menampilkan stempel waktu ringkas, aksi, hasil, dan aktor. Perluas baris dengan klik, Enter, atau Space untuk membaca waktu persis, resource, asal, dan detail terstruktur melalui perender kolom yang sama dengan log aplikasi. Escape menciutkan detailnya. Pengidentifikasi yang panjang akan membungkus di dalam baris.

Lencana aktor mempertahankan perbedaan antara **Local client** (`omnitron-local`, CLI atau MCP yang diterima melalui soket Unix privat), **System** (aksi milik daemon sendiri), **Service** (principal control-plane lain), dan **User** (akun Console). Identitas tersimpan yang lengkap tetap tersedia di bagian detail; lencana tidak mengarang nama pengguna atau menggabungkan principal yang berbeda.

**Load older** membekukan halaman yang terlihat dan mengikuti ID entri terakhir. Server mengurutkan stempel waktu yang sama berdasarkan ID dan membandingkan stempel waktu di dalam PostgreSQL, sehingga presisi stempel waktu JavaScript yang lebih rendah tidak dapat melewatkan catatan. **Resume** atau **Refresh** kembali ke halaman terbaru. Kursor yang terhapus memerlukan penyegaran; riwayat yang tidak tersedia tidak direpresentasikan sebagai jejak kosong yang sehat. Detail terstruktur dibatasi ukurannya dan kredensial disunting (redacted) baik saat penulisan maupun pembacaan, termasuk array bersarang dari catatan lama. Placeholder historis `[object]` tidak dapat memulihkan informasi yang memang tidak pernah disimpan.

Access menggunakan menu aksi akun yang ringkas, referensi peran yang dapat diciutkan, dan pencarian izin yang dapat dikosongkan dengan status tidak ada kecocokan yang eksplisit. Izin tetap berasal dari daemon; penataan ulang visual tidak mengubah kebijakan.

Formulir dan menu mewarisi penimpaan MUI milik Prism. Dialog mengisi viewport kecil menggunakan `100dvh`; kontennya digulir sementara tombol aksi tetap mudah dijangkau. Label menu yang panjang membungkus, pasangan formulir tersusun vertikal pada jendela kecil, dan aksi akun sekunder mengembalikan fokus keyboard ke pemicunya saat ditutup. Buka dialog konfirmasi untuk meninjau operasi; sekadar membuka menu atau formulir tidak akan mengeksekusinya.

Pemilihan workspace menggunakan menu MUI dan jarak Prism yang sama seperti aksi baris, kontrol Select, dan menu konteks. Grup menu memiliki jarak pembatas yang simetris, dan menu digulir di dalam viewport sebagai satu area keyboard tunggal. Tombol panah berpindah antaritem; Home/End menuju awal atau akhir daftar. **Add project** membuka formulir pendaftaran yang ada dan hanya ditawarkan jika memiliki izin `OmnitronProject.addProject`; membuka formulir tidak mendaftarkan apa pun.

Jalankan seluruh pengujian Console dengan `pnpm --dir apps/omnitron/webapp test`. Perintah ini mencakup pengujian di `test/webapp` maupun pengujian kolokasi di `webapp/src` menggunakan alias yang sama dengan rangkaian pengujian paket, termasuk titik koneksi node topologi yang sebenarnya.

Console meneruskan `omnitronTheme` bersama dari Prism ke `PrismProvider`. Tema ini menyediakan permukaan terang dan gelap, geometri komponen, serta status interaksi.

## Workspace otomatisasi {#automation-workspace}

Administrator menggunakan **Pipelines** untuk menyunting dependensi tugas, memilih target eksekusi, dan meninjau definisi persisnya sebelum memulai eksekusi. Buka eksekusi yang tercatat untuk memeriksa langkah-langkah dan keluarannya. [Eksekusi dan pemulihan pipeline](./automation.md)

**Flows** menghubungkan sumber, keputusan, dan keluaran. Administrator dapat menguji contoh event dan memeriksa efek yang diusulkan sebelum mengaktifkan graf di workspace yang dipilih. [Membangun alur event](./flows.md)

**Agent Studio** menghubungkan operator ke tim melalui konektor langganan lokal. Di workspace sistem, sesi tanya jawab dapat merekomendasikan starter proyek. Di workspace proyek, percakapan dimiliki oleh proyek tersebut dan dapat dibatasi pada satu stack. Operator meninjau proposalnya. Pembuatan file dan deployment menggunakan izin serta proses peninjauan dari layanannya masing-masing. [Coba Agent Studio](./studio.md#try-agent-studio)

## Konfigurasi watch {#watch-configuration}

Mengaktifkan kembali watch menggunakan konfigurasi boot atau muat ulang terakhir yang diterima oleh daemon, termasuk konfigurasi yang dipilih dari proyek terdaftar. Fitur ini tidak menemukan kembali konfigurasi yang tidak terkait dari direktori kerja pemanggil. Watcher build untuk aplikasi terdaftar muncul dalam status watch yang sama dengan watcher file klasik.

Pembacaan definisi, build awal, dan pembangunan ulang watch menyelesaikan label sumber compiler serta diagnostik secara relatif terhadap entri sumber. Semua itu tidak bergantung pada direktori kerja proses controller. Sumber paket workspace dikompilasi di bawah kebijakan resolusi yang sama; paket yang terpasang tetap mempertahankan identitas dependensi runtime-nya.


## Workspace file {#file-workspace}

[Files](./files.md) menyediakan dua lokasi node bertab yang independen, penyuntingan teks dengan pemeriksaan versi, dan penyalinan lintas node yang tahan lama. Tab Prism dan viewport tabel berbagi shell Console; CodeMirror hanya dimuat saat dokumen dibuka. Jendela sempit tetap mempertahankan kedua panel di balik sakelar A/B. Ekspor bawaannya adalah `/`, yang dibatasi oleh otorisasi administrator dan akun OS daemon; konfigurasi node dapat membatasi root, menjadikannya hanya-baca, atau menonaktifkan akses. Memilih satu direktori menampilkan mode file arsip dan kemas-lalu-pulihkan (pack-and-restore) secara eksplisit, dengan format yang diperiksa pada node yang dipilih. Progres transfer membedakan snapshot, encoding, byte jaringan, pemulihan, dan publikasi yang belum selesai; kegagalan pembersihan mempertahankan aksi coba ulang khusus.


## Kontrak API bersama {#shared-api-contracts}

Console dan CLI berbagi kontrak wire yang diekspor oleh `@omnitron-dev/omnitron/dto/services`. Cakupan cadangan, kueri audit, kesehatan node, progres rollout, dan progres build rilis dideklarasikan di lapisan DTO umum; implementasi daemon menggunakan definisi yang sama. Ekspor tipe layanan yang ada tetap tersedia demi kompatibilitas. Pemeriksaan tipe Console tidak memuat implementasi daemon, basis data, ataupun layanan, dan sebuah pengujian regresi graf compiler menegakkan batasan tersebut.

## Menerbitkan pembaruan Console {#publishing-console-updates}

Dari checkout sumber, `pnpm --filter @omnitron/console build` melakukan pemeriksaan tipe dan
membangun ke direktori sementara sebelum menerbitkan. `omnitron webapp build`
menggunakan jalur yang sama. Perintah ini tidak pernah membiarkan Vite mengosongkan direktori yang sedang disajikan oleh nginx.

Aset yang di-hash dimasukkan sebelum HTML baru diganti secara atomik, sementara
direktori yang di-mount tetap di tempatnya. URL yang sudah ada tidak dapat mengubah byte-nya.
Penerbit mempertahankan setidaknya tiga generasi dan masa tenggang tujuh hari;
pembersihan hanya menghapus file yang tercatat dalam buku besar publikasinya (*publication ledger*) yang byte-nya
tidak berubah. Pembersihan tidak pernah memangkas file yang tidak terkait. Buku besar tersebut dan kunci penulis
eksklusif berada di samping `dist`, di luar root web. Penerbit yang dihentikan paksa meninggalkan kunci
dengan PID-nya untuk diperiksa; pastikan proses tersebut telah berhenti sebelum menghapusnya.

Pembeku runtime menolak paket yang berisi direktori `webapp` tanpa
`webapp/dist/index.html`. Sertakan Console bawaan yang sudah dibangun lengkap sebelum pembekuan;
paket yang sengaja bersifat *headless* menghilangkan `webapp` sepenuhnya. Jangan pernah mengubah runtime
yang sudah disegel untuk menambahkan aset yang hilang: siapkan artefak yang lengkap, verifikasi, lalu
aktifkan melalui alur kerja [serah terima backend](./backend-handoff.md) dan
rekonsiliasi kontainer Console dengan `omnitron webapp start`.

Hanya respons aset yang berhasil yang di-cache: URL dengan hash konten bersifat imutabel;
aset tanpa hash memerlukan validasi ulang setelah satu jam. Respons yang gagal, termasuk
chunk yang hilang (404), menggunakan `Cache-Control: no-store`. Hal ini mencegah file yang hilang
sementara membuat browser tetap berada di rute yang gagal setelah pemulihan. Browser
yang meng-cache kegagalan semacam itu dari versi lama mungkin memerlukan *hard reload*.

Tab yang terbuka mempertahankan build yang telah dimuatnya. Console membandingkan ID build-nya dengan
versi di `/console-version.json` menggunakan
[pemantau pembaruan Prism](../frontend/prism/components.md#update-notices).
Dua pemberitahuan menawarkan **Reload** karena alasan yang berbeda.

- **Console update available.** Server melaporkan ID build yang berbeda.
- **This page could not load.** Suatu sumber daya gagal dimuat. Periksa
  koneksi Anda sebelum menganggap bahwa build baru tersedia.

Rute yang gagal membiarkan editor dan terminal yang terbuka tetap ter-mount. Simpan draf Anda
dan periksa operasi yang tertunda sebelum memilih **Reload**. Penjaga perubahan yang
belum disimpan pada editor file juga berlaku untuk muat ulang eksplisit. Console
tidak me-refresh halaman secara otomatis atau mengulangi perintah.

Dari root sumber Omni, gunakan `pnpm exec xec build-console --out-dir`
dengan tujuan baru untuk memeriksa, memaketkan (*bundle*), dan memberi cap pada kandidat. Untuk menerbitkan
dari checkout yang telah ditinjau, jalankan perintah berikut. Perintah ini membangun ulang
dan memperbarui `webapp/dist` milik checkout tersebut.

```bash
pnpm exec xec build-console
```

Simpan checkout yang telah ditinjau sebelumnya, kunci, dan aset untuk pemulihan. Pembaruan khusus Console tidak me-restart
daemon, aplikasi, atau worker eksperimen. Memperbarui kode backend tetap menjadi
[operasi pemeliharaan daemon](./daemon.md#updating-a-source-runtime) yang terpisah.

Console mengonfigurasi mesin grafik yang digunakan oleh Prism dengan renderer garis/area dan batang,
legenda, interaksi keyboard, toolbar, ekspor, dan anotasi.
Konsumen Prism lainnya tetap menggunakan mesin default mereka. Tambahkan impor grafik lebih lanjut di
`src/charts.ts` milik Console saat memperkenalkan jenis grafik lain. Chunk MUI/Emotion
mempertahankan urutan inisialisasi sumber; uji aplikasi yang sudah dibangun di browser setelah
mengubah aturan pemecahan chunk (*chunking*), tidak hanya mengandalkan kode keluar bundler yang berhasil.

Rangkaian uji regresi penerbit mencakup penggantian HTML yang terganggu, aset
tab terbuka yang ada, konflik URL imutabel, dan retensi terbatas. Jalankan dengan
`pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Cakupan historis dalam diagnostik node {#historical-coverage-in-node-diagnostics}

Pembacaan replikasi memisahkan antrean saat ini yang sehat dari cakupan sebelum
tanda terima tahan lama (*durable receipts*) ada. Luaskan **History before receipts · coverage and gaps**
untuk setiap rentang sumber yang diaudit, baris yang diperiksa/diharapkan, rekaman yang ada dan
yang dipulihkan, waktu verifikasi, presisi yang dipertahankan, dan riwayat sebelumnya yang tidak tersedia.
Bagian ini menggunakan bukti yang sama dengan `omnitron node check`; lihat
[prosedur pemulihan](./cluster.md#history-before-delivery-receipts).

Ketika pemulihan yang telah ditinjau menutup celah yang diketahui, bagian yang diperluas tersebut menampilkan penjelasannya,
waktu verifikasi, dan sumber bukti terpisah. Audit asli tetap tersedia;
tidak ada peringatan yang belum terselesaikan yang dihapus hanya oleh pembacaan antrean saat ini yang berhasil.


### Tail log langsung dan riwayat lengkap {#live-log-tail-and-complete-history}

Kartu aplikasi dimulai dengan hingga 200 entri log. Dengan kursor,
*live tail* melakukan polling setiap interval dua detik dengan jendela terbatas hingga 50
kejadian yang cocok per polling dan menyimpan hingga 2.000 baris di browser. Jendela
yang penuh ditandai secara eksplisit: lonjakan (*burst*) dapat melebihi apa yang ditampilkan oleh tail. Gunakan
rentang waktu historis dan paginasi untuk melihat catatan database lengkap yang tersimpan,
termasuk kejadian yang datang terlambat dengan stempel waktu sumber yang lebih awal. Indikator penangkapan/jurnal
dan pengakuan database menggambarkan penyimpanan tahan lama secara terpisah dari
tampilan terbatas ini. Indikator ingesti yang sehat bukanlah klaim bahwa setiap
baris yang tersimpan sedang tampil di layar saat ini.


### Rilis dan deployment saat ini {#releases-and-current-deployments}

Tampilan **Deployment state** pada Rilis dan detail stack menggabungkan
inventaris proyek yang ada dengan riwayat deployment. Tampilan ini menunjukkan jumlah aplikasi yang benar-benar
berjalan/dikonfigurasi pada setiap stack serta keterjangkauan node. Deployment terakhir
yang tercatat diberi tanggal dan ditautkan secara terpisah. Jumlah artefak yang tersimpan di pengendali
menggunakan filter proyek yang dipilih. Membangun sebuah artefak tidak menjalankan stack.

**History: test** adalah label historis yang netral. **Git: no remote branch** menggambarkan
pengamatan kontrol sumber pada waktu build, bukan deployment lokal. Proses yang
tidak menyatakan rilisnya saat ini menampilkan **Current release not reported**. Pembacaan
yang gagal dan node yang tidak dapat dijangkau tetap berstatus tidak diketahui. Penyegaran inventaris menggunakan kembali
*workspace store* bersama; mengganti proyek akan membuang respons terlambat dari workspace lama.

Tanda terima peluncuran yang terverifikasi muncul terpisah dari riwayat deployment, dengan cakupan per
node dan alasan konkret untuk bukti yang hilang atau bertentangan. **Inspect
installed files** memulai perbandingan baca-saja (*read-only*) eksplisit terhadap arsip yang disimpan.
Tindakan ini menampilkan progres dan memisahkan hasilnya yang berstempel waktu dari identitas
peluncuran: file terinstal yang dimodifikasi, rilis dasar yang ambigu, dan backend node
yang tidak didukung tidak menjadi rilis berjalan yang terverifikasi. Titik masuk (*entry point*) yang cocok
diberi label sebagai pemeriksaan parsial, bukan integritas instalasi penuh.

`omnitron release status <project>` menggunakan model baca yang sama; tambahkan
`--inspect-installed` untuk melakukan perbandingan disk sesuai permintaan yang sama. Lihat
[Rilis dan verifikasi](./releases.md#understand-what-is-built-and-what-is-running)
untuk batasan bukti, JSON, dan kode keluar.

## Lihat juga {#see-also}

- [CLI](./cli.md) — antarmuka operator yang sama dari terminal
- [Referensi layanan](./services-reference.md) — setiap RPC yang
  dikonsumsi oleh webapp
- [Arsitektur](./architecture.md) — tempat webapp berada
- [Prism](../frontend/prism/index.md) — menyediakan klien RPC
  `@omnitron-dev/prism/netron` yang digunakan webapp, ditambah
  komponen UI pilihan (sebagian besar UI menggunakan MUI)
- [netron-browser](../frontend/netron/browser.md) — transport RPC
  browser dasar yang menjadi fondasi klien netron milik Prism

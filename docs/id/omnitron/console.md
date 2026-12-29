---
sidebar_position: 11
id: "id/omnitron/console"
slug: "/id/docs/omnitron/console"
title: "Konsol web"
description: "Temukan aplikasi yang tepat, baca kesiapan dan metrik secara bersamaan, dan bandingkan tampilan Konsol dengan pemeriksaan CLI baca-saja."
locale: "id"
canonicalId: "omnitron/console"
canonicalSha256: "b5590473f3db9f96"
---

# Konsol web {#web-console}

Konsol membantu Anda menjawab dua pertanyaan berbeda. **Apakah proses sedang online?**
Periksa instans dan generasinya. **Apakah proses dapat melayani lalu lintas?** Tinjau
pemeriksaan kesiapan aplikasi beserta observasi terbarunya.

Pada instalasi yang Anda operasikan, jalankan `omnitron webapp status` terlebih dahulu. Saat
Konsol berjalan, buka URL dalam laporan tersebut lalu masuk. Pintasan
`omnitron webapp open` juga dapat memulai Konsol sementara jika sedang berhenti.
Gunakan perintah status untuk pemeriksaan baca-saja.

Panduan ini mengikuti [Konsol 0.4.43](https://github.com/omnitron-dev/omni/tree/v0.4.43/apps/omnitron/webapp).
Konsol menggunakan layanan RPC Netron yang sama dengan CLI. Ruang kerja yang dipilih
dan izin Anda menentukan data serta tindakan apa saja yang tersedia.

## Membaca peringatan {#read-a-warning}

Tangkapan layar menggunakan data contoh dari build pratinjau Konsol.
Bandingkan tumpukan, kesiapan, dan metrik. Pilih gambar untuk membukanya dalam ukuran penuh.

<ConsoleGuide hydrate="visible" locale="id" />

1. Di **Sample → staging → Overview**, bandingkan **Process** dan **Health**
   untuk `search`. Ketujuh aplikasi sedang online. Satu aplikasi melaporkan peringatan.
2. Buka **search → Overview**. Empat dari lima pemeriksaan lolos. Antrean indeks
   melaporkan 42 dokumen menunggu, dengan antrean tertua masuk 35 detik yang lalu.
3. Buka **Metrics**. Tiga permintaan telah mengembalikan 5xx sejak proses
   dimulai. Kartu latensi mencakup 60 detik dan grafik menampilkan lima
   menit. Anda tidak dapat menentukan waktu terjadinya galat dari total tersebut saja.
4. Gunakan **View logs** pada ringkasan aplikasi untuk memeriksa interval
   di sekitar peringatan. Periksa apakah antrean sedang
   berkurang sebelum Anda mempertimbangkan untuk memulai ulang. Jumlahnya saja tidak dapat memberi tahu
   apakah pengindeksan telah macet.

Untuk tampilan kedua dari tumpukan yang sama, gunakan
[pembuat perintah baca-saja](./cli.md#inspect-one-stack) dengan proyek
`sample` dan tumpukan `staging`. Jika salah satu nama berbeda dari target Anda saat ini,
alihkan ruang kerja terlebih dahulu.

### Peluncuran mana yang sedang saya baca? {#which-launch}

Pada kartu aplikasi lokal, baca **Runtime → Generation** bersama
handle pengontrol dan ID proses. Suatu aplikasi dapat mempertahankan namanya saat
dimulai ulang. Periksa ketiga panel ini sebelum menarik kesimpulan.

| Panel | Apa yang dicakup pembacaan | Langkah selanjutnya |
| --- | --- | --- |
| **Overview** | Status proses dan kesiapan adalah dua hal terpisah. Laporan dari generasi yang berbeda tidak dapat memverifikasi peluncuran ini. | Baca peringatan dan kegagalan terlebih dahulu. Jika laporan kedaluwarsa atau pembaruan gagal, periksa stempel waktu sebelum mengandalkan hasil sebelumnya. |
| **Logs** | Ekor log mengikuti handle aplikasi lokal dan dapat mencakup beberapa peluncuran. | Bandingkan waktu dengan waktu peluncuran. Gunakan **Pause** untuk membaca jendela yang stabil dan **Refresh logs** untuk mengambil satu kali. |
| **Metrics** | Agregat berlaku untuk handle lokal. Riwayat CPU dan memori memerlukan izin terpisah. | Pilih **History**, lalu **Data** untuk nilai terbaru, rata-rata, dan puncak. Tanda hubung berarti belum ada sampel saat ini. Angka nol berarti nilai nol yang terukur. |

**View logs** memindahkan fokus ke tab Logs. Tandai URL aplikasi
dengan `?tab=logs` atau `?tab=metrics`. Teks pencarian tidak dimasukkan ke dalam URL.
Mengganti panel akan menghentikan pembacaan latar belakang dari panel sebelumnya.

## Cakupan ruang kerja dan tumpukan {#workspace-and-stack-scope}

**Omnitron** menampilkan pengontrol beserta proses lokalnya. **Projects** membuka registri. Pilih suatu proyek untuk bekerja dengan tumpukan, aplikasi, dan deployment-nya. Halaman seperti **Logs** dan **Topology** tersedia di kedua ruang kerja dan menampilkan inventaris yang sesuai.

Sebagai contoh, misalkan proyek `reports` dan `billing` sama-sama menjalankan aplikasi bernama `api` di tumpukan `dev`. Dari **Overview** sistem, buka baris `reports/dev/api`. Tujuannya adalah `/projects/reports/apps/dev/api`. Tajuk mengidentifikasi proyek tersebut dan **Applications** aktif di bilah samping. Dengan akses inventaris, breadcrumb induk membuka daftar aplikasi. Tautan yang dibagikan, tab baru, dan muat ulang semuanya mengarah ke aplikasi yang sama. Tombol Kembali pada peramban mengembalikan Anda ke ruang kerja asal.

Pilih **All stacks** untuk inventaris lengkap suatu proyek. Pilih satu tumpukan untuk mempersempit daftar, misalnya `/projects/reports/apps?stack=dev`. Detail tumpukan memiliki alamatnya sendiri, seperti `/projects/reports/stacks/dev`. Suatu rilis dimiliki oleh proyek build-nya dan dapat memiliki observasi dari beberapa tumpukan. Memilih tumpukan mempersempit observasi tersebut dan menetapkan target deployment awal.

Lencana ruang kerja menghitung jumlah tumpukan dalam proyek. Catatan kaki merangkum cakupan saat ini. Pada layar sempit, tajuk hanya menampilkan nama tumpukan. Buka pemilih untuk membaca nama yang panjang secara lengkap.

## Penempatan tindakan yang konsisten {#consistent-action-placement}

Kontrol kartu dan baris horizontal menempatkan tindakan penghapusan di tepi awal, dengan spasi tambahan
sebelum perintah biasa. Bagian bawah kartu mengelompokkan perintah biasa tersebut
bersama-sama di tepi akhir, dan kelompok akan turun baris pada layar sempit. Kontrol yang hanya berupa ikon
mengidentifikasi tindakan dan sumber dayanya bagi teknologi bantu.

Menu luapan menggunakan komponen `RowActions` bersama: perintah biasa di awal,
perintah destruktif di akhir setelah pemisah. Navigasi papan ketik mengikuti urutan tersebut
dan Escape kembali ke pemicunya. Dialog konfirmasi menempatkan Batal
sebelum konfirmasi destruktif eksplisit. Pengurutan ulang kontrol tidak pernah menghapus
pemeriksaan peran, batasan kepemilikan, status nonaktif, maupun langkah konfirmasi.

## Satu model papan ketik {#one-keyboard-model}

Konsol menggunakan tiga tingkat fokus: **Console → wilayah ruang kerja → kontrol**.
Cincin fokus yang terlihat menandai kontrol aktif; pemilihan berkas terlepas dari
kursor. Palet perintah menggunakan navigasi terotorisasi yang sama dengan bilah samping.
Perintah papan ketik memanggil tindakan yang ada serta tetap mempertahankan pemeriksaan izin,
dialog konfirmasi, dan status nonaktif.

| Cakupan | Tombol | Tindakan |
| --- | --- | --- |
| Konsol | Ctrl/Cmd+K | Cari halaman atau perintah yang tersedia |
| Konsol | Ctrl/Cmd+/ | Buka panduan papan ketik |
| Wilayah | F6 / Shift+F6 | Berpindah maju / mundur antara navigasi, alat, tabel, dan ruang kerja |
| Tampilan saat ini | `/`, R | Fokus ke pencarian yang tersedia; segarkan tampilan saat ini |
| Kontrol | Tab / Shift+Tab | Berpindah antar kontrol; tombol panah mengoperasikan tab dan menu |
| Tabel | Up/Down, Home/End, Page Up/Down | Telusuri baris; Enter membuka, Space memilih, Escape kembali ke viewport |
| Daftar berkas | Tab / Shift+Tab | Masuk ke panel pada daftar berkasnya; beralih A/B, termasuk pada layar sempit |
| Berkas | Escape | Beralih antara daftar berkas dan kontrolnya |
| Daftar berkas | Shift+Up/Down, Space, Ctrl/Cmd+A | Perluas pilihan, alihkan pilihan berkas, pilih entri yang dimuat |
| Berkas | Enter, Left/Right, Alt+Left/Right | Buka, direktori induk/terpilih, riwayat direktori |
| Berkas | Ctrl/Cmd+L | Sunting jalur saat ini |
| Berkas | F2, F4, F5, Delete | Ganti nama, buka/sunting, salin ke panel lain, pindahkan ke tempat sampah |
| Log | Home | Lompat ke log terbaru yang ditampilkan |
| Topologi | 0, 1 | Sesuaikan grafik ke layar, pulihkan skala yang mudah dibaca |

Memasuki panel berkas menggunakan Tab dari bilah samping, F6, atau fokus terprogram akan mendarat pada
daftar berkasnya, sama seperti memilih baris dengan penunjuk. Tab kemudian beralih antara A/B.
Escape masuk ke alat panel, tempat navigasi Tab biasa tersedia; Escape
kembali ke daftar. Mengklik input atau pemilih secara sengaja mempertahankan perilaku
bawaannya. F6 berpindah antar wilayah ruang kerja, tidak termasuk breadcrumb bersarang.
Tombol ini juga keluar dari input SSH; di dalam dialog penyunting, F6 memutar fokus antar tab, alat,
dan dokumen dialog tersebut, tidak pernah ke kontrol latar belakang. Pintasan dan input teks lainnya tetap berada pada permukaan tersebut;
Konsol tidak mencegat perintah yang diketik, teks yang sedang dikomposisi, atau peristiwa tombol yang sudah ditangani.
Dialog menangguhkan perintah latar belakang. Ruang kerja Files atau SSH yang dipertahankan dalam kondisi tersembunyi
tidak dapat menjalankan pintasan untuk halaman lain.

Palet perintah menggunakan `CommandPalette` dari Prism; perilaku tabel dan pencarian bersama
berasal dari `TableViewport` dan `SearchInput` milik Prism. Bagian Konsol baru sebaiknya menggunakan
primitif ini dan `data-keyboard-region` untuk wilayah yang bermakna. Tombol pencarian/penyegaran
yang ada dapat mengekspos `data-console-command`; ruang kerja khusus
mendaftarkan tindakan konteks dengan `useConsoleActions`, yang hanya diaktifkan saat terlihat.
Hindari memasang listener keydown global lain. Pertahankan agar callback setiap perintah
dibagikan dengan kontrol penunjuknya, dan periksa ulang izin di batas RPC.

## Bukti dependensi dalam topologi {#dependency-evidence-in-topology}

Topologi menggabungkan status proses/kontainer yang terukur dengan hubungan yang dikonfigurasi.
`OmnitronProject.getTopology` menggunakan definisi aplikasi, penyelesai infrastruktur,
urutan prioritas lingkungan, dan referensi brankas tumpukan yang sama dengan pembuat peluncuran.
Diagnostik baca-saja menggunakan metadata bootstrap dan berkas konfigurasi yang tertangkap;
diagnostik ini tidak pernah mengimpor bootstrap aplikasi atau mengompilasi sumber aplikasi. Metadata
dipertahankan di seluruh serah terima backend. Ketika tidak ada deklarasi yang tertangkap,
dependensi berkas/lingkungan tetap ditampilkan dan cakupannya ditandai tidak lengkap.
Mekanisme ini mengekstrak basis data, Redis, S3, dan titik akhir layanan yang dideklarasikan beserta `dependsOn`.
Tidak diperlukan konfigurasi grafik terpisah. Layanan bersama menerima tautan dari
setiap konsumen; titik akhir eksternal menjadi simpul terpisah dengan status **configured / unknown**
hingga terdapat bukti runtime independen.
Titik akhir loopback lokal dapat mencocokkan kontainer bersama di proyek lain pada
daemon yang sama ketika layanan dan port terpublikasinya mengidentifikasi tepat satu penyedia.
Alamat loopback jarak jauh tetap berada pada simpul fisiknya; kecocokan yang ambigu tetap menjadi
titik akhir terkonfigurasi. Tampilan sistem membatasi peringatan cakupan khusus aplikasi hanya pada
aplikasi yang ditampilkannya, sedangkan tampilan proyek mempertahankan cakupan tumpukannya.

Pilih satu simpul dan buka **Connections** untuk memeriksa penyedia, konsumen, serta
kunci konfigurasi yang membentuk setiap hubungan. Panah mengarah dari konsumen ke
penyedia; tautan kepemilikan bertuliskan **Provisioned for**. Tautan dependensi putus-putus menggambarkan
konfigurasi, bukan lalu lintas yang terukur. Informasi pengguna, jalur URL, parameter kueri, hash,
dan kredensial tidak pernah masuk ke respons topologi ini. Definisi yang hilang atau
dukungan backend yang tidak tersedia menghasilkan pesan data tidak lengkap, alih-alih
grafik kosong yang tampak lengkap.

Ruang kerja sistem menggabungkan aplikasi dan kontainer daemon ini dengan observasi tumpukan
jarak jauh di seluruh proyek; ruang kerja proyek mempersempit inventaris tersebut. Ini bukan pelacakan paket: koneksi arbitrer
yang hanya dibuat di dalam kode aplikasi tidak disimpulkan, dan konfigurasi saat ini
mungkin berbeda dari proses yang belum dimulai ulang. Kontainer berwarna hijau
mengonfirmasi kesehatan yang dilaporkannya, bukan koneksi setiap konsumen kepadanya.

CLI mengembalikan bukti yang sama:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Jalur konsumen/penyedia menyisakan ruang untuk tautan dan menyusun ulang menjadi satu kolom pada layar
sempit. Memilih simpul akan menonjolkan koneksinya; inspektur juga menyediakan
representasi tekstual. Bidang kontrol muncul sekali sebagai ruang kerja sistem,
bukan sebagai proyek aplikasi kosong. Identitas paket membedakannya dari aplikasi pengguna
yang kebetulan bernama `omnitron`.

## Tumpukan teknologi {#tech-stack}

| Lapisan | Pilihan |
| ----- | ------ |
| Kerangka kerja | React 19 |
| Build | Vite 8 dengan `@vitejs/plugin-react-swc` |
| Perutean | `react-router-dom` 7 |
| Komponen UI | `@mui/material` (Emotion), dengan komponen tertentu dari `@omnitron-dev/prism` |
| Klien RPC | `@omnitron-dev/prism/netron` (`createMultiBackendClient`) melalui HTTP + WebSocket |
| Grafik | Prism `Chart` / `useChart` (ApexCharts dimuat malas) |
| Graf | `@xyflow/react` (topologi, graf dependensi) |
| State | Store `zustand` di `src/stores/` |
| Pemisahan kode | `React.lazy()` per halaman; xterm dimuat bersama SSH; komponen Prism menggunakan subjalur eksplisit |

## Tata letak sistem berkas {#filesystem-layout}

:::filetree{title="webapp/"}
- `index.html`
- `vite.config.ts`
- `package.json`
- `public/` — aset statis yang dikirimkan apa adanya
- `src/`
  - `main.tsx` — titik masuk
  - `app.tsx` — root <App/>
  - `routes/` — definisi router
  - `layouts/` — ConsoleLayout, AuthLayout
  - `pages/` — Bagian Konsol yang dimuat malas
  - `components/` — blok penyusun UI bersama
  - `hooks/` — hook React kustom
  - `netron/` — klien Netron dan pengikatan layanan daemon bertipe
  - `auth/` — sesi, izin efektif, dan akses halaman
  - `stores/` — store state zustand
  - `assets/` — ikon
  - `utils/`
  - `stubs/` — stub fs/path untuk modul bawaan Node yang ditarik oleh Prism
:::

## Peta rute {#route-map}

Bilah sisi dan palet perintah menggunakan tujuan, izin, dan lima grup tugas yang sama (**Workspace**, **Delivery**, **Observability**, **Infrastructure**, dan **Administration**). Header menyediakan pemicu berlabel **Commands** (`Ctrl/Cmd+K`) serta menu **Account** yang menampilkan nama pengguna dan peran Anda, pilihan tema eksplisit (**Light**, **Dark**, **Use system theme**), **Keyboard shortcuts**, dan **Sign out**. Daemon memeriksa setiap operasi baca atau tindakan saat Console memanggilnya. Setelah masuk, buka sumber daya berdasarkan workspace dan nama publiknya. Alamat yang tidak valid atau tidak diotorisasi menampilkan pemberitahuan tidak tersedia dengan tautan langsung ke halaman arahan pertama yang dapat diakses tanpa memutar ulang kueri yang ditolak; bookmark yang disimpan memvalidasi izin dan stack yang ada sebelum menavigasi.

| Lokasi | Bagian | Contoh URL |
| --- | --- | --- |
| Sistem | Projects, Nodes, Backups, SSH workspace, Files, Traces, Alerts, Access, Audit, System, Settings, dan Owner recovery | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Proyek | Applications dan Stacks | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Keduanya | Overview, Agent Studio, Flows, Releases, Deployments, Pipelines, Logs, Metrics, Topology, Containers, dan Dashboard Builder | `/` dan `/projects/reports`, `/flows` dan `/projects/reports/flows`, `/metrics` dan `/projects/reports/metrics?stack=dev` |

Aplikasi proyek lokal terbuka di bagian **Applications** milik proyeknya. Deployment jarak jauh membuka stack yang melaporkannya. Proses mandiri dimiliki oleh controller dan dapat diinspeksi dari **Overview** sistem. Izin sebuah akun untuk menginspeksi proses dan izinnya untuk memulai atau menghentikan proses tersebut diperiksa secara terpisah.

## Halaman demi halaman {#page-by-page}

### Ringkasan {#dashboard}

Pilih proyek dan stack untuk melihat aplikasi-aplikasinya, termasuk yang teramati pada node jarak jauh. Di workspace sistem, inventaris mencakup proses-proses daemon ini. Ringkasan menghitung aplikasi yang online dan stack yang berjalan, serta menjumlahkan CPU dan memori residen yang dilaporkan untuk pilihan tersebut.

Baca **Process** dan **Health** secara bersamaan. Sebuah aplikasi bisa berada dalam status online sementara probe kesehatannya gagal. **Health unknown** berarti controller belum memiliki pengamatan. Kegagalan yang terkonfirmasi dan aplikasi yang terdegradasi muncul terlebih dahulu. Gunakan kolom pencarian aplikasi (**Filter applications**, tekan Escape untuk menghapus sambil mempertahankan fokus) bersama dengan **Needs attention** untuk mempersempit tabel. Aplikasi yang dihentikan menyembunyikan angka placeholder nol untuk CPU, memori, uptime, dan jumlah restart; **Resource distribution** hanya mencakup aplikasi yang online. Jika URL memilih stack yang sudah tidak ada di proyek, Overview menampilkan peringatan dengan tombol **View all stacks**. **Metrics** juga ditautkan langsung dari workspace sistem. Dengan akses yang sesuai, nama lokal akan membuka aplikasi tersebut dan nama jarak jauh akan membuka stack yang melaporkannya.

Perluas **Resource distribution** untuk membandingkan enam pembacaan CPU atau memori terbesar dalam pilihan. Mulai Console 0.4.13, judul dan ikon chevron berbagi satu tombol pengalih (toggle). Pengguna keyboard dapat memfokuskannya dengan Tab dan mengalihkannya dengan Enter atau Space. Skala mengikuti pembacaan terbesar. Penggunaan CPU dapat melebihi 100% ketika beberapa core sedang digunakan. Penyegaran yang gagal mengidentifikasi sumbernya dan mempertahankan pembacaan terakhir yang tersedia. Sebelum pembacaan inventaris pertama berhasil, Console menampilkan kesalahan dan menawarkan **Retry**. Polling berkala dijeda saat tab tersembunyi.

### Daftar & detail aplikasi {#apps-list--detail}

Buka **Applications** di dalam sebuah proyek. Setiap baris mengidentifikasi satu deployment beserta stack, status proses, kesehatan yang teramati, jumlah instance, PID, uptime, CPU, dan memorinya. Cari berdasarkan nama aplikasi atau stack, atau saring berdasarkan status proses. Menghapus filter tersebut akan memulihkan inventaris di dalam stack yang dipilih.

Untuk aplikasi lokal, **Overview** menampilkan pengukuran prosesnya, process pool yang dideklarasikan, dan pemeriksaan kesehatan. **Logs** menampilkan entri log dan filter levelnya, terbuka langsung untuk runtime yang dipilih serta mempertahankan filter daftar Anda sebelumnya saat Anda kembali. **Metrics** memuat riwayatnya saat dibuka. Operator dengan izin yang sesuai dapat memulai aplikasi yang berhenti, memulai ulang atau menghentikan aplikasi yang sedang berjalan, atau menyegarkan pengamatan. Setiap baris memvalidasi handle aplikasi yang terkualifikasi dan menahan kunci sinkron per-handle selama permintaan berlangsung sehingga klik bersamaan pada satu proses tidak dapat menggandakan perintah sementara baris lainnya tetap responsif; kesalahan tetap dibatasi pada proyek, stack, dan handle tersebut. Jika sebuah perintah melewati batas waktu atau kehilangan konfirmasi RPC-nya, Console menyarankan untuk memeriksa proses sebelum mencoba lagi dan menyegarkan inventaris alih-alih melaporkan kegagalan sebagai kepastian. Tindakan siklus hidup jarak jauh berada di stack target.

### Stack {#stacks}

**Stacks** menampilkan kartu untuk cakupan saat ini, termasuk status runtime, aplikasi yang online dan terkonfigurasi, serta jumlah node.

Buka sebuah stack untuk menginspeksi runtime-nya. Ringkasan menampilkan kesiapan, cakupan (termasuk `X/Y nodes observed` ketika inventaris aplikasi bersifat parsial), kesehatan replikasi (menandai `Check replication on N node(s)` ketika sebuah node melaporkan tingkat keparahan atau kesalahan terakhir meskipun antrean saat ini berjalan), dan setiap kegagalan yang teramati atau masalah preservasi (`Not ready`). **Runtime** mencantumkan aplikasi dan infrastruktur bersama dengan pengalih **Process details** yang menjaga kolom PID, uptime, dan single-instance tetap diciutkan hingga diminta. **Releases & history** memuat bukti peluncuran dan hasil yang tercatat secara lazy saat dibuka dan melakukan polling status rilis hanya saat aktif. **Configuration** menampilkan deklarasi dan kebijakan infrastruktur. Bagi operator dengan izin perubahan, tab ini menjadi **Configuration & actions**. Mulai, deploy, dan hentikan menggunakan jalur peninjauan dan otorisasi normal.

Stack dengan penghentian bertanda tangan yang terkonfirmasi menawarkan **Resume installed apps** kepada operator. Halaman detail menampilkan tanda terima setiap target, aplikasi yang terkonfirmasi, dan alasan kegagalan. Setelah pemulihan parsial atau tanda terima lama, **Review new stop…** membuka inventaris untuk peninjauan baru. Lihat [Lanjutkan aplikasi yang terpasang](./projects.md#resume-installed-applications).

**Diagnose**, pada kartu stack atau halaman detailnya, membuka laporan kesiapan sesuai permintaan. Fitur ini terpisah dari Start: ia tidak pernah melakukan provisi layanan, memulai aplikasi, mengeksekusi perintah kesehatan kontainer, atau menerapkan migrasi. Indikator progres muncul segera; hasilnya memuat waktu pengamatan, alasan masing-masing, dan tindakan selanjutnya. **Needs attention** menyembunyikan pemeriksaan yang sudah terverifikasi. Penyegaran yang gagal mempertahankan laporan sebelumnya dan menandainya sebagai kedaluwarsa.

Laporan ini membedakan **Verified**, **Planned change**, **Blocked**, dan **Not verified**. Kontainer PostgreSQL yang belum ada dapat berupa pembuatan yang direncanakan; nama yang dimiliki oleh stack lain atau port yang sudah terpakai merupakan penghalang. Image yang hilang memerlukan pull; volume bernama yang hilang akan dimulai dalam keadaan kosong. Bind mount yang hilang memblokir startup alih-alih diperlakukan sebagai direktori konfigurasi kosong yang dapat digunakan.

Diagnosis baca-saja menggunakan deklarasi bootstrap yang tersimpan dan konfigurasi aplikasi statis saat ini. Deklarasi yang hilang atau berubah tetap berstatus tidak terverifikasi. Administrator dapat menggunakan **Refresh declarations…**, yang secara eksplisit mengimpor kode proyek tepercaya dalam proses terisolasi, lalu mengulangi diagnosis. Ini adalah izin yang terpisah dari izin untuk melihat laporan.

Implementasi pertama memeriksa prasyarat Docker lokal. Untuk stack jarak jauh, ia memvalidasi konfigurasi dan penempatan tetapi secara eksplisit membiarkan prasyarat host target tidak terverifikasi; ia tidak pernah menggunakan Docker milik workstation ini sebagai bukti untuk node jarak jauh. Gunakan diagnostik Nodes dan `omnitron infra inspect project/stack` untuk bukti RPC dan layanan host pelengkap. Kredensial basis data, skema, migrasi, dan keberhasilan startup aplikasi tetap berada di luar pemeriksaan ini.

Rasio stack dan aplikasi masing-masing berarti **berjalan / terkonfigurasi** dan **deployment online / terkonfigurasi**. Proyek dengan satu stack jarak jauh yang berjalan dan satu stack lokal yang berhenti menampilkan `1/2 stacks`, dan enam aplikasi yang dideklarasikan di kedua stack menampilkan `6/12 apps`. Memilih hanya stack lokal menghasilkan `0/1` dan `0/6`. Footer dan dasbor membaca stack dan aplikasi dari respons inventaris yang sama; jawaban yang terlambat tidak dapat menggantikan penghitung workspace lain. Pengamatan yang gagal mempertahankan jumlahnya dengan penanda kedaluwarsa. Menu workspace menampilkan total stack yang terkonfigurasi untuk proyek yang tidak aktif alih-alih menyajikan status yang belum teramati sebagai aktif.

Kartu rilis stack lokal melabeli pilihan permanennya sebagai **Release for next start**. Buka **Deploy release…** untuk memeriksa sebuah rilis. **Prepare release** memverifikasi berkasnya sebelum jendela pemeliharaan. Jika deklarasi kandidat hilang atau kedaluwarsa, administrator dapat memilih **Update declarations…** untuk rilis dan stack tersebut. Dialog memeriksa admisi lagi setelah pengambilan data. **Inspect stack** membuka target ketika prosesnya saat ini harus berhenti. Setelah penghentian terkonfirmasi, **Deploy** memulai kode yang dipilih. **Use working tree…** muncul pada stack lokal yang berhenti yang mengizinkan peluncuran dari sumber. Tindakan ini memulai stack dari direktorinya yang terdaftar dan mengubah pilihan untuk restart di masa mendatang.

Di dalam **Review stop…**, aktifkan **Keep infrastructure** untuk hanya menghentikan aplikasi. Konfirmasinya berubah menjadi **Stop applications**, dan inventaris melabeli sumber daya yang dipertahankan sebagai **Containers kept**. Dengan opsi ini dimatikan, **Stop stack** menghapus daftar **Containers to remove** setelah aplikasi keluar. Mengganti mode akan membuang tinjauan sebelumnya dan memperoleh digest baru; konfirmasi tetap dinonaktifkan saat tinjauan pengganti sedang dimuat, tidak lengkap, atau tidak didukung oleh controller. Pemirsa (viewer) dapat menginspeksi inventaris yang sama tetapi tidak dapat mengeksekusi penghentian mana pun. Kontainer yang dipertahankan tetap terlihat dalam diagnostik runtime meskipun status aplikasi adalah **Stopped**. Kedua mode tidak menghapus rilis yang dipilih, dan keduanya menonaktifkan pelanjutan aplikasi otomatis hingga ada perintah start yang eksplisit.

ID yang dipilih adalah maksud peluncuran. Kesehatan aplikasi saat ini dan setiap bukti rilis dari pemiliknya menggambarkan eksekusi aktual. Catatan transfer atau ID yang dipilih saja tidak dapat memastikan bahwa setiap proses yang berjalan telah memuat rilis tersebut. Lihat [Sematkan stack lokal](./releases.md#pin-a-local-stack) untuk CLI dan batasan pemulihan data.

### Log {#logs}

Penampil global mencakup log aplikasi lokal maupun yang direplikasi. Pilih satu
handle aplikasi secara tepat dan, secara opsional, node jarak jauh yang terdaftar.
Default-nya tetap log daemon; memilih **All Apps** akan menghapus filter aplikasi tersebut.

**Nodes → Diagnostics → Running on this node → Logs** meneruskan aplikasi
sekaligus node registri ke `/logs?app=…&node=…`. Ini berfungsi untuk aplikasi
yang proyek produksinya tidak terdaftar di mesin lokal. Diagnostik yang sama
menampilkan vonis kesehatan setiap aplikasi dan pemeriksaan individual secara
terpisah dari status prosesnya: proses yang online tetap dapat memiliki antrean
email yang tidak sehat.

Diagnostik melaporkan transport RPC, autentikasi, kebaruan heartbeat, dan waktu percobaan ulang secara terpisah dari backlog replikasi dan acknowledgment. Kegagalan pembacaan mempertahankan penyebabnya alih-alih tampil sebagai antrean kosong atau node yang belum diperiksa. Perbaikan historis menampilkan jumlah terverifikasi/dipulihkan secara terpisah; jurnal rekonsiliasi yang tidak dapat dibaca tetap menjadi peringatan. Interpretasi yang sama tersedia melalui `omnitron node check <id>`; lihat [diagnostik operasional](./diagnostics.md#rpc-connection-and-replication).

Diagnostik memisahkan kanal replikasi dari relay telemetri opsional.
Setiap node yang diperbarui mengekspos observasi relay-nya: controller dapat melaporkan
agregator basis data lokal; worker secara eksplisit melaporkan **not applicable** dan mengarah ke
replikasi tahan lama. Endpoint yang tidak ada pada backend versi lama tetap berstatus **unavailable**,
begitu pula galat autentikasi dan konektivitas. CLI dan Console menginterpretasikan kontrak yang
sama; ketiadaan data tidak pernah diubah menjadi pembacaan sehat atau tanpa kehilangan yang dibuat-buat.

Mode Live melakukan polling terhadap `OmnitronLogs.streamLogs`; rentang waktu dan halaman yang lebih lama menggunakan
`queryLogs`. Keduanya menerapkan filter node, aplikasi, level, dan label yang sama.
Paginasi riwayat membekukan batas `from` dan `to` serta membaca ulang baris batas
di setiap halaman; jika riwayat bergeser di bawah kursor, Console akan meminta
Anda menyegarkan alih-alih melewati atau menggandakan entri. Menghapus filter
tetap mempertahankan parameter URL proyek dan stack yang dipilih. Pencarian aplikasi, node, dan pesan tetap terlihat. **Filters** memperluas label,
level, rentang waktu, dan perintah CLI yang dapat disalin; jumlahnya menampilkan grup filter
lanjutan yang aktif bahkan saat panel diciutkan. Menciutkan panel ini tidak mereset kueri.
Pesan menempati baris terpisah pada layar sempit dan diperluas dengan Enter, Space, atau
pointer, termasuk entri tanpa metadata terstruktur. Warna teks dan tingkat keparahan
mengikuti tema terang atau gelap yang aktif.
Pencarian mencocokkan teks pesan secara harfiah pada rekaman yang tersimpan. Filter level mencocokkan setiap level yang dipilih secara persis pada tampilan live maupun historis. Pilih `unknown` untuk menemukan pesan yang sumbernya tidak menyertakan tingkat keparahan yang dapat dikenali. Untuk pilihan yang sama pada node jarak jauh, gunakan `omnitron logs <app> --node <node> --level unknown`. Filter CLI berperingkat seperti `--level warn` juga menyertakan tingkat keparahan yang lebih tinggi. Perluas baris untuk memeriksa node sumbernya, metadata terstruktur, dan—jika `traceId` tersedia—langsung melompat ke trace terdistribusi tersebut di **Traces** tanpa kehilangan filter log Anda.

Kontrol salin menyediakan `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100`
untuk cakupan aplikasi/node yang dipilih. Filter pencarian, level, dan waktu tidak
disertakan dalam perintah dasar tersebut; `--grep` pada CLI merupakan ekspresi reguler. Gunakan
**Clear filters** untuk menghapus filter log yang aktif tanpa kehilangan
workspace yang dipilih.

Administrator yang perannya mencakup `OmnitronTelemetry.previewReset` dan
`OmnitronTelemetry.resetHistory` juga melihat **Reset history** pada **Logs**.
Konfirmasinya menggunakan `ReviewDialog` milik Prism dengan frasa konfirmasi yang diketik
(`RESET LOGS` atau `RESET BOTH`) dan menawarkan **Check audit record** jika balasan
konfirmasi hilang, selaras dengan [`omnitron telemetry reset`](./cli.md#telemetry-reset).

### Metrik {#metrics}

**Metrics** menggunakan grafik Prism untuk CPU dan memori residen, dengan jendela waktu 5 menit,
15 menit, dan 1 jam. Bucket masing-masing berupa rata-rata 10 detik, 30 detik, dan 1 menit.
Label waktu menggunakan zona waktu lokal browser; nilai byte
menggunakan satuan biner (KiB, MiB, GiB). CPU tidak dibatasi pada 100%.

Di workspace sistem, kartu-kartu merangkum proses controller. Di dalam proyek, kartu menghitung aplikasi pada stack yang dipilih menggunakan inventaris yang sama dengan **Applications**. Riwayat mempertahankan identitas metrik, aplikasi, dan
node pelapor. Alias stack jarak jauh dipecahkan dari deployment stack
dan registri node; nama aplikasi yang cocok di mesin lain tidak
disertakan. Total aplikasi menjadi default; garis proses anak bersifat opt-in dan
tidak boleh ditambahkan ke total induk.

- Pilih chip seri dengan pointer atau keyboard untuk menyembunyikan/menampilkannya, dan bandingkan sumber CPU serta memori berlabel secara langsung (termasuk pembacaan ringkas yang aksesibel pada viewport seluler).
- **Data** membuka tabel yang dapat digulir dengan keyboard berisi nilai terbaru, rata-rata, puncak, jumlah
  sampel, dan waktu sampel terakhir. Rata-rata dan puncak menggambarkan bucket yang dikembalikan, bukan
  ekstrem tingkat peristiwa mentah.
- Bucket yang hilang akan memutus garis. Jendela yang kosong dan kueri yang gagal memiliki status
  yang berbeda; penyegaran yang gagal mempertahankan grafik sebelumnya dengan peringatan yang terlihat.
- **Live** mengontrol polling 10 detik. Penyegaran manual tetap tersedia. Mengubah
  cakupan atau jendela waktu memuat pilihan tersebut sekali meskipun Live dijeda.
- Ingesti log secara eksplisit berlaku di seluruh daemon. Panel opsional **Log store** menampilkan
  jumlah kumulatif untuk semua proyek, terlepas dari jendela waktu yang dipilih.
  Pemindaian penyimpanannya hanya berjalan saat diperluas, paling banyak satu kali per menit secara otomatis.
- Administrator dengan `OmnitronTelemetry.previewReset` dan
  `OmnitronTelemetry.resetHistory` dapat membuka **Reset history** dari **Metrics**
  untuk mempratinjau dan memotong riwayat metrik controller (`RESET METRICS` atau
  `RESET BOTH` di `ReviewDialog`), dengan **Check audit record** tersedia jika
  responsnya tidak diketahui.

Gunakan [Dashboard Builder](#dashboard-builder) di salah satu workspace untuk menyusun panel.
Grafik CPU dan memorinya menggunakan observasi tersimpan yang sama dengan halaman **Metrics** proyek.

### Topologi {#topology}

Tindakan **Workspace** membuka [editor target](./topology.md): draf berversi,
validasi penempatan, bukti koneksi, dan penerimaan yang ditinjau. Target yang diterima
terpisah dari konfigurasi deployment dan restart; migrasi runtime tidak
dijalankan oleh editor.

`/topology` adalah diagram deployment yang dibangun dari `OmnitronProject.listStacks`,
`OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`,
`OmnitronDaemon.list` / `status`, dan `OmnitronInfra.listContainers`. Diagram ini menampilkan
mesin, aplikasi, layanan yang diprovisikan, dan gateway dari stack yang dipilih.
Garis penghubung merepresentasikan kepemilikan/dependensi layanan yang dideklarasikan, bukan lalu lintas jaringan
yang diamati. Pembacaan yang tidak lengkap diberi label secara eksplisit.

Graf dibuka pada skala yang mudah dibaca (100% saat satu kartu muat), alih-alih
mengecilkan setiap deployment ke dalam jendela. Kartu Prism ringkas menampilkan nama,
status, dan pembacaan utama; daftar proses, pengidentifikasi image, dan konfigurasi lengkap
tetap berada di inspector. Graf dependensi menggunakan jalur consumer/provider dengan celah perutean yang jelas;
pada layar sempit jalur tersebut menjadi satu kolom. Graf tanpa bukti dependensi
menggunakan kisi ringkas. Inspector Connections menjelaskan bukti untuk setiap tautan.

Bilah alat menyediakan pencarian node, tampilan graf dan daftar, zoom, kunci penempatan,
layar penuh, dan penyegaran. **Fit graph** menampilkan setiap node. Klik persentase untuk
kembali ke skala yang mudah dibaca. Seret kanvas untuk menggeser, cubit untuk memperbesar/memperkecil, atau tahan
Ctrl/Command sambil menggulir untuk melakukan zoom. Saat kanvas memiliki fokus, tombol panah menggeser tampilan,
`+` dan `-` melakukan zoom, `0` menyesuaikan seluruh graf ke layar, dan `1` memulihkan tampilan yang mudah dibaca.
Minimap memiliki inset di sekeliling viewport-nya dan muncul saat kanvas memiliki
ruang yang cukup, termasuk ketika inspector terbuka.

Seret kartu untuk mengubah posisinya. Kartu yang terfokus bergerak dengan tombol panah. Tahan
Shift untuk menggesernya lebih jauh. **Lock node positions** mencegah pergerakan yang tidak disengaja.
Penempatan tetap bertahan di seluruh polling dan pemuatan ulang di browser ini untuk proyek
dan stack yang dipilih. **Arrange nodes** menghapus penempatan tersebut dan memulihkan
tata letak responsif. Mencari atau memilih node akan membawanya ke dalam tampilan pada
skala yang mudah dibaca. Memindahkan kartu hanya mengubah posisinya pada peta.

Tautan yang dideklarasikan menggunakan port yang berbeda dan berbelok mengitari kartu yang menghalangi. Dependensi
bersama menggunakan jalur terpisah. Koneksi antarkartu di kolom yang sama
memanfaatkan ruang kosong di sampingnya. Kanvas lebar menempatkan grup deployment
berdampingan. Layar sempit menampilkan satu kolom. Pilih sebuah node untuk menyoroti tautan langsungnya atau pilih **Focus links**
untuk mengisolasinya. Buka **Connections** untuk melihat bukti yang tercatat. Jika sebuah kartu
menghalangi rute, relasinya tetap tersedia dalam daftar ini.

Memilih sebuah node akan membuka inspector di samping graf pada jendela lebar dan modal
sheet pada jendela sempit. Tab Prism menawarkan ringkasan, koneksi, konfigurasi, metrik,
dan log yang tersedia. Riwayat CPU/memori untuk aplikasi lokal berasal dari layanan metrik, bukan
dari sampel yang dibuat-buat saat laci dibuka. Pembacaan diperbarui mengikuti polling; mengubah
cakupan akan menghapus pilihan lama. Kapasitas host yang tidak diketahui tidak dirender sebagai pengukur.
Kontrol siklus hidup lokal mengikuti izin Console; aplikasi jarak jauh tetap
dikelola melalui stack pemiliknya.

### Kontainer {#containers}

`/containers` di ruang kerja Omnitron menampilkan inventaris Docker milik pengendali ini, termasuk kontainer *control-plane* dan kontainer yang belum ditetapkan. Di dalam sebuah proyek, **All stacks** menampilkan kontainer lokal yang dimiliki proyek tersebut beserta tautan ke stack jarak jauhnya. Memilih stack lokal akan mempersempit tabel ke label kepemilikan yang terdaftar untuk stack tersebut. **Local total** menghitung jumlah baris dalam cakupan tersebut.

Memilih stack jarak jauh atau klaster akan menampilkan infrastruktur *read-only* yang dikelompokkan berdasarkan node, dengan hasil observasi yang sama seperti halaman detail stack. Setiap baris yang tersedia menampilkan layanan dan kontainer, beserta port, siklus hidup, kesehatan, dan penyiapan yang dilaporkan. Sebuah node dapat melaporkan inventaris yang kosong. Inventaris yang tidak tersedia menampilkan cakupannya dan alasan apa pun yang dilaporkan. Perluas **Configured services** untuk memeriksa deklarasi yang status *runtime*-nya belum teramati.

Akses langsung memuat lokasi stack yang belum tersedia melalui *project store* bersama. Lokasi yang tidak diketahui menampilkan status memuat (*loading*); pembacaan yang gagal menjelaskan kegagalannya dan menawarkan opsi **Retry**. Halaman ini tidak pernah menganggap metadata stack yang tidak tersedia sebagai bukti bahwa tidak ada stack jarak jauh. Bilah status menangani pembaruan berkelanjutan, dan pembacaan bersamaan berbagi satu permintaan yang sama.

Inventaris menampilkan status yang teramati, *image*, kesehatan, port yang dipublikasikan, dan cakupan. **Not reported** tidak membuktikan kondisi sehat. Anda dapat memeriksa log langsung dari sebuah baris. Aksi mulai (*start*), hentikan (*stop*), hapus (*remove*), dan pemuatan log mengikat setiap mutasi ke ID Docker persis milik kontainer yang ditinjau (`expectedContainerId`), menampilkan progres pada kontainer terkait, dan mencegah aksi duplikat bersamaan sehingga klik yang usang tidak dapat memengaruhi kontainer yang sudah dibuat ulang. Setelah permintaan siklus hidup dijalankan, Console menyegarkan inventaris yang teramati sebelum mengaktifkan aksi lain. *Timeout* atau RPC yang terputus berarti konfirmasi (*acknowledgement*) tidak tersedia: operasi tersebut mungkin sudah selesai dijalankan. Console menampilkan ketidakpastian tersebut dan tidak pernah memutar ulang mutasi secara otomatis. Jika penyegaran juga gagal, tabel tetap mempertahankan inventaris terakhir disertai galat pembacaan terpisah; periksa status saat ini sebelum mencoba lagi. Kegagalan lainnya tetap menampilkan alasan yang dilaporkan. Aksi siklus hidup tetap mematuhi peran dan kepemilikan. Indikator **Read only** menjelaskan pembatasan klaster atau platform; arahkan fokus ke indikator tersebut untuk melihat alasannya.

### Deployment {#deployments}

Buka **Deployments** di ruang kerja sistem untuk melihat transfer dan aktivitas mulai (*start*) yang tercatat di seluruh proyek. Pilih proyek atau stack untuk mempersempit tabel. Stack yang tercatat dengan pemilik yang diketahui akan tertaut ke stack milik proyek tersebut. Buka **Stacks** untuk memeriksa statusnya saat ini, **Releases** untuk memilih *build*, atau **Audit** untuk riwayat peristiwa lengkap.

Tabel bawaan menampilkan aktivitas mulai terbaru yang tercatat per stack, termasuk sumber, aktor, dan rilisnya jika tercatat. Hal ini tidak membuktikan apa yang sedang berjalan saat ini. Tabel aplikasi lama (*legacy*) yang terpisah menyimpan catatan lama, yang label versi yang diminta maupun status berhasilnya tidak membuktikan adanya *deployment* artefak. Jalur mutasi lamanya dinonaktifkan baik di RPC maupun di Console; gunakan alur kerja rilis/stack untuk melakukan *deployment* atau kembali ke rilis sebelumnya.

Observasi transfer mengikuti proyek dan stack yang dipilih, termasuk konfigurasi yang diimpor. Setiap baris menampilkan node, aplikasi, fase terakhir, dan pesan diagnostik. **Transfer details** menampilkan ID operasi, waktu observasi, dan ID rilis jika ada. Observasi yang usang atau terhenti menunjukkan bahwa status penyelesaiannya tidak diketahui. Pengendali versi lebih lama dapat mengembalikan observasi tanpa atribusi, yang memiliki daftar terpisah yang dapat diperluas. Halaman ini hanya meminta tampilan yang diizinkan untuk pengguna saat ini. CLI mengekspos observasi yang sama melalui `omnitron stack progress`.

### Peringatan {#alerts}

Buka **Alerts** di navigasi global untuk melihat peringatan di seluruh ruang kerja. Saat bilah status menampilkan jumlah peringatan yang aktif (*firing*), pilih angka tersebut untuk langsung menuju ke **Active Alerts** di `/alerts#firing`. Ini juga berfungsi dari ruang kerja proyek. Tautan bilah status memerlukan izin untuk membaca ringkasan peringatan, peringatan aktif, dan aturan.

Notifikasi desktop dan suara menggunakan izin baca peringatan aktif. Pembacaan berhasil pertama kali mencatat peringatan apa saja yang sudah aktif. Peringatan berikutnya dengan tingkat keparahan yang sama atau lebih tinggi dari yang dipilih di **Settings** dapat memberi tahu Anda dari halaman mana pun, termasuk tab latar belakang. Mencabut akses atau keluar (*sign out*) akan membuang pembacaan yang tertunda. Sesi yang baru diberi otorisasi dimulai dengan daftar peringatan aktifnya sendiri.

Daftar aktif menampilkan hingga 100 peringatan aktif terbaru, beserta tingkat keparahan, pesan, dan waktu aktifnya. Peringatan yang telah diakui (*acknowledged*) tetap berada dalam daftar hingga terselesaikan. Jika peringatan sudah mereda sebelum Anda membuka tautan, bagian tersebut menampilkan bahwa tidak ada peringatan aktif. Mengakui peringatan dan menyunting aturannya masing-masing memerlukan izin yang sesuai; pembaruan dan penghapusan aturan mengirimkan `expectedRevision` secara optimistis sehingga penyuntingan bersamaan gagal dengan bersih alih-alih saling menimpa secara diam-diam.

Panel geser **Notifications** terpadu (dibangun dengan `NotificationCenter` milik Prism) menggabungkan notifikasi peringatan dan alur (*flow*) dalam satu umpan serta menyinkronkan tanda terima baca pribadi per akun di seluruh tab melalui `OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead`, dan *push event* `daemon.inbox_changed`. Dialog peninjauan menggunakan `ReviewDialog` milik Prism agar judul dan aksi konfirmasi tetap terlihat saat menggulir inventaris yang panjang.

### Pipeline {#pipelines}

Buka **Pipelines** untuk menyunting definisi dan **Runs** untuk memeriksa langkah-langkah dari eksekusi (*run*) yang tercatat. Ruang kerja yang dipilih memfilter definisi berdasarkan targetnya saat ini dan eksekusi berdasarkan target yang disimpan saat admisi; Anda dapat mencari eksekusi secara langsung dan memeriksa nama otomatisasi asli setiap eksekusi beserta cakupan targetnya. Definisi dengan target di beberapa stack muncul di setiap ruang kerja yang cocok. Tanda terima lama (*legacy*) yang hanya memiliki proyek muncul di bawah **All stacks** untuk proyek tersebut. Dari eksekusi yang terhenti, gunakan **Inspect remote receipts** untuk memeriksa target atau **Continue remaining steps** untuk melanjutkan pekerjaan yang telah ditinjau.

### Trace {#traces}

`/traces` adalah penampil *trace* terdistribusi bercakupan sistem yang didukung oleh `OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace`, dan `OmnitronTraces.getServiceMap`. Menavigasi dari `traceId` entri log akan langsung membuka dan memuat *trace* yang cocok dalam satu kueri sambil mempertahankan konteks navigasi. Kedua RPC daftar dan peta layanan berjalan secara paralel melalui `Promise.allSettled` dengan *polling* setiap 15 detik (disertai penyegaran manual melalui tombol bilah alat atau `R`), sehingga kegagalan pada satu *endpoint* memunculkan peringatan tanpa mengosongkan tampilan lainnya.

Filter daftar *trace* terbaru (hingga 50 *trace* yang cocok, dipaginasi melalui `AdminDataTable`) berdasarkan **Service**, **Operation**, dan **Min duration (ms)**, atau atur ulang semua filter dalam satu klik. Memperluas baris *trace* akan membuka hierarki **SpanWaterfall**-nya yang menampilkan layanan setiap *span*, operasi, bilah linimasa relatif, durasi, dan cip status `ok` / `error`. Di samping daftar, **Service Map** menyusun tabel jumlah panggilan sumber-ke-target, latensi rata-rata, dan persentase galat (disorot jika tingkat galat melebihi 5%).

### Node {#nodes}

`/nodes` — inventaris node armada (*fleet*). Per node:
- Status, *hostname*, stempel waktu terakhir terlihat (*last-seen*).
- Bilah *uptime* (segmen hijau/kuning/merah selama 90 hari — didukung oleh
  `getUptimeBar`).
- Waktu pemeriksaan kesehatan terbaru yang tercatat diperbarui bersamaan dengan status node, terlepas dari agregasi historis yang lebih lambat. Pembacaan riwayat yang tidak tersedia tetap mempertahankan bukti terakhir dan menampilkan peringatan.
- Uji konektivitas SSH.
- Aksi per node: *drain*, hapus, sunting.
- Menyunting host, port SSH, pengguna, atau metode autentikasi sebuah node akan menghapus draf kredensial SSH yang telah dimasukkan dan memblokir **Save** hingga kunci atau kata sandi yang terdaftar dipilih secara eksplisit untuk tujuan baru; kunci yang ditemukan tidak pernah dipilih secara otomatis. Mengganti nama node mempertahankan kredensialnya yang tersimpan. Mengganti kunci terenkripsi memerlukan frasa sandi (*passphrase*) baru atau mencentang opsi secara eksplisit untuk menghapus frasa sandi yang tersimpan. Kehilangan akses penemuan kunci hanya mengosongkan kolom kunci dan frasa sandi.
- **Diagnose** melaporkan partisipasi klaster, aplikasi node yang tidak sehat (menganggap kedaluwarsa pemeriksaan kesiapan yang usang alih-alih menampilkan hasil lulus lama sebagai kondisi saat ini), dan operasi penerima yang diiklankan oleh backend tersebut; filter node yang tidak sehat tetap menjaga fokus saat menyelidiki diagnostik bercakupan tertentu. Bukti partisipasi yang hilang dari daemon versi lebih lama ditampilkan sebagai tidak diketahui.

Di **Nodes → Managed backend updates**, administrator memilih *build* dan urutan server. **Stage from controller catalog** mendistribusikan *runtime* tersegel yang sesuai ke setiap server. Persiapan langsung mengembalikan tautan dan menampilkan progres kualifikasi. Tinjau kandidat, pemilik, dan target *rollback* setiap server sebelum memilih **Apply reviewed plan**. Pemirsa (*viewer*) dapat membuka kembali tanda terima untuk melihat apa yang telah selesai dan di mana eksekusi berhenti. Lihat [serah terima armada (*fleet handoff*)](./backend-handoff.md#upgrade-a-fleet-of-managed-backends) untuk *staging* artefak, perintah CLI, dan pemulihan.

### Pencadangan {#backups}

Buka **Infrastructure → Backups** (`/backups`, cakupan sistem) untuk memeriksa cakupan pencadangan (*backup*), catatan arsip, dan tanda terima operasi tanpa menjalankan mutasi. Halaman ini memerlukan setidaknya salah satu dari `OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups`, atau `OmnitronBackups.listOperations`. Setiap tab dimuat secara independen saat dibuka dengan tombol **Refresh** manual dan menyembunyikan baris sebelumnya jika pembacaan gagal:

- **Coverage** (`getBackupStatus`): peringatan jeda admisi atau operasi yang belum terkonfirmasi, jadwal yang dikonfigurasi (eksekusi berikutnya, hasil lolos terakhir, kegagalan, jumlah yang dilewati dan dikecualikan), pengecualian terjadwal, dan cakupan per stack.
- **Archives** (`listBackups`): tabel yang dapat dicari berdasarkan asal, basis data, *bucket*, atau ID arsip dengan tanggal UTC dan ukuran, yang secara eksplisit mencatat asal lama (*legacy*) yang tidak tercatat dan cakupan *object-body*.
- **Operations** (`listOperations`): tanda terima pencadangan/pemulihan yang tertunda dan telah ditinjau, termasuk ID operasi dan status `Reviewed · outcome still unknown`.

Catatan arsip dan nama jadwal yang ditampilkan berasal dari indeks pengendali; keduanya tidak memverifikasi keterjangkauan tujuan ataupun membuktikan kesiapan pemulihan. Gunakan [`omnitron backup`](./cli.md#backups) untuk mutasi dan pemulihan operasional.

### Proyek {#projects}

`/projects` adalah registri proyek berskala sistem yang diperbarui setiap 15 detik
selama tab terlihat dan dicerminkan oleh pengalih ruang kerja di header. Cari
proyek terdaftar berdasarkan nama atau jalur; setiap kartu menampilkan nama
tampilan proyek dan pengidentifikasi registri, jumlah stack aktif dibandingkan
total stack terdaftar (memisahkan sumber konfigurasi utama dan yang diimpor),
jalur direktori absolut, stack yang diaktifkan, dan usia pendaftaran; memilih
kartu tersebut akan membuka ruang kerja proyek itu. Penyuntingan pendaftaran
melindungi dari peninjauan usang ketika metadata proyek berubah secara bersamaan.

Tindakan yang tersedia mengikuti izin `OmnitronProject`:

- **Create project** (`reviewProjectCreation` dan `createProject`) — membuat kerangka
  proyek awal yang telah ditinjau.
- **Add existing project** (`addProject`) — mendaftarkan direktori repositori
  yang sudah ada yang berisi konfigurasi Omnitron (setelah pratinjau dengan
  `omnitron init --existing --check`).
- **Import stacks** (`importConfiguration`) — melampirkan konfigurasi stack
  subdirektori ke dalam proyek yang dipilih.
- **Project settings** (`updateProject`) — memperbarui jalur repositori
  terdaftar dan mencantumkan konfigurasi stack yang terlampir.
- **Remove project** (`removeProject`) — menghapus pendaftaran proyek tanpa
  menghapus file apa pun di disk. Penghapusan tetap dinonaktifkan selama
  `runningStacks > 0` hingga semua stack yang berjalan di proyek tersebut dihentikan.

### Sistem {#system}

Buka `/system` untuk memeriksa host yang menjalankan daemon. **Host** memilih daemon yang terhubung atau node mesh terdaftar ketika peran Anda mengizinkan pembacaan jarak jauh. Node dan tab detail yang dipilih tercantum di URL. Setiap pembacaan mengidentifikasi host pelapor, waktu pengumpulan, dan durasinya. **Live** melakukan polling setiap lima detik selama tab terlihat. Jeda untuk membandingkan angka atau gunakan **Refresh system snapshot** untuk satu kali observasi.

Di Omnitron 0.4.15, **Inspect storage** membuka pembacaan perangkat keras ketika host yang dipilih melaporkan gangguan. Pada tab **Storage**, status perangkat keras dan kapasitas sistem file tetap terlihat secara independen. Anda dapat melihat berapa banyak anggota mirror yang tersinkronisasi meskipun sistem file memiliki ruang kosong yang cukup. Lihat [Mendiagnosis mirror yang terdegradasi](diagnostics.md#host-storage-health).

Controller meminta node yang dipilih untuk mengirimkan snapshot-nya sendiri melalui mesh terautentikasi. Kedua sisi harus mendukung pembacaan ini. Jika node yang lebih lama menolak kredensial mesh, halaman akan menyebutkan nama node dan izin yang perlu diperiksa. Viewer dapat memilih node. Kredensial node hanya dapat menjawab untuk host-nya sendiri.

Beban CPU, memori terkomitmen, mount yang paling penuh, dan throughput jaringan berbagi ringkasan yang ringkas. **Overview** mencakup uptime host dan daemon, memori proses, build yang dilaporkan, dan beban per-core yang dapat diperluas. **Storage** mencantumkan semua mount yang dilaporkan berdasarkan utilisasi beserta byte yang tersedia. **Network** mencantumkan antarmuka eksternal yang dilaporkan dengan kedua keluarga IP dan kecepatan tautan. Pada peer yang telah diperbarui, laju tersebut menggabungkan antarmuka eksternal aktif setelah sampel tersedia. Peer yang lebih lama melaporkan cakupan pengambilan sampel jaringan aslinya.

Snapshot parsial menyebutkan setiap kolektor yang hilang beserta alasannya. Peer yang tidak tersedia menyimpan observasi terakhirnya sendiri dengan peringatan. Mengganti host akan menghapus pembacaan sebelumnya. Snapshot yang berumur lebih dari 15 detik ditandai kedaluwarsa. Jam jarak jauh yang lebih cepat lebih dari 15 detik dilaporkan secara terpisah. CLI dan agen dapat memperoleh snapshot yang sama dengan `omnitron --json system --node <id>`.

### Pembuat Dasbor {#dashboard-builder}

Buka `/dashboard-builder`, pilih dasbor, lalu pilih **Edit layout**. **Add panel** memungkinkan Anda memilih jumlah aplikasi dan total sumber daya, riwayat CPU atau memori yang disimpan, kegagalan dan restart, runtime controller, atau peringatan yang aktif. Atur judul, lebar, dan nama aplikasi persis yang opsional. Panel aplikasi mengikuti proyek dan stack yang dipilih. Panel controller mengidentifikasi cakupannya secara eksplisit.

Gunakan opsi panel untuk mengeditnya, memindahkannya lebih awal atau lebih akhir (termasuk
pemindahan langsung dengan keyboard dengan perlindungan konflik terhadap pengeditan tata letak bersamaan), atau
menghapusnya. Tindakan ini berfungsi melalui keyboard. Kartu mengalir ulang menjadi satu kolom pada layar sempit. Tindakan **Data** pada grafik membuka observasi persis di baliknya. Grafik historis menggunakan sampel yang disimpan beserta stempel waktu aslinya. Sampel yang hilang menyisakan celah. Sumber yang tidak tersedia atau izin yang hilang muncul pada panel yang terdampak. Permintaan peringatan yang gagal tidak dapat berubah menjadi jumlah nol.

Dengan **Live** dijeda, memilih sumber data atau jendela riwayat lain akan membacanya sekali. **Refresh** meminta observasi lain.

**Dashboard options → Settings** mengubah nama, interval pembaruan, dan jendela riwayat. **New dashboard** memulai papan kosong. **Duplicate** membuat tata letak independen. **Export layout** dan **Import layout** mentransfer JSON berversi antarbrowser. Impor memvalidasi tata letak dan membuat dasbor terpisah. Pengeditan tata letak disimpan di browser ini. Jika penyimpanan menolak penulisan, ekspor tata letak sesi sebelum menutup. Dokumen tersebut berisi definisi panel dan filter. Pengukuran dan izin berasal dari Console penerima.

### Pengaturan {#settings}

`/settings` menggunakan empat tab Prism untuk akun yang masuk dan preferensi
peringatan lokal browser:

- **General** — menampilkan profil akun saat ini (nama pengguna, nama tampilan,
  peran, ID pengguna) bersama kartu **Backend runtime** (`BackendRuntimeCard`).
- **Security** — perubahan kata sandi mandiri yang divalidasi di sisi klien dengan
  `consolePasswordError` sebelum memanggil `OmnitronAuth.changePassword`.
- **Sessions** — mencantumkan sesi aktif dari `OmnitronAuth.getActiveSessions`,
  menandai sesi `current`, mencabut masing-masing sesi non-saat-ini melalui
  `OmnitronAuth.signOut`, dan menyediakan **Revoke All Others** ketika lebih dari satu
  sesi lain sedang aktif.
- **Notifications** — tombol lokal browser (`localStorage`) untuk notifikasi
  desktop (meminta izin `Notification` browser saat diaktifkan), peringatan
  suara, dan ambang tingkat keparahan minimum (`ALERT_SEVERITIES`: `info`,
  `warning`, `critical`).

Pemilihan tema (**Light**, **Dark**, **Use system theme**) berada di menu
**Account** di header, bukan di tab Pengaturan terpisah.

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
`omnitron_token` (melalui `SessionTokenStorage` milik Prism). Keluar
akan menghapusnya dan memanggil `OmnitronAuth.signOut({ sessionId })`. Metode
`signIn`, `validateToken`, `validateSession`, `refreshSession`, dan `signOut` mendeklarasikan akses transport anonim. ID sesi tetap menjadi kredensial pembawa; keluar yang terautentikasi juga memeriksa kepemilikan.

## RBAC di UI {#rbac-in-the-ui}

Aplikasi web menggunakan tiga peran manusia milik daemon (`viewer`, `operator`, `admin`) melalui `OmnitronAccess.describe()`. Responsnya dibangun dari dekorator RPC aktif dan aturan otorisasi. Tidak ada matriks peran yang dikelola secara independen di browser.

| Permukaan | Perilaku |
| --- | --- |
| Navigasi dan halaman terproteksi | Ditampilkan hanya ketika metode baca pendukungnya diberikan (`/audit` memerlukan `OmnitronAudit.available` dan `OmnitronAudit.list`; `/pipelines` proyek memerlukan `OmnitronPipelines.listWorkspace`; `/backups` memerlukan izin baca `OmnitronBackups` apa pun) |
| Kontrol mutasi dan dialog | Disembunyikan ketika kapabilitas RPC yang sesuai tidak ada |
| Access | Menampilkan izin metode akun saat ini; kontrol akun administrator memerlukan izinnya sendiri |
| Ruang kerja SSH | Khusus administrator, dengan pemeriksaan sesi aktif dan kepemilikan pada setiap operasi |
| Pengaturan | Preferensi akun/sesi saat ini dan perubahan kata sandi |

`useAccess()` dan `Can` mengonsumsi kapabilitas `service.method` bertipe; `AccessBoundary` menggunakan entri autentikasi khusus-guard milik Prism. Verifikasi yang hilang atau gagal tidak memberikan izin apa pun. Daemon menegakkan setiap permintaan secara independen. Lihat [Akses Console](./access.md) untuk batasan dan titik ekstensi.

## Alur event real-time {#real-time-event-flow}

Aplikasi web menggunakan `OmnitronEvents` untuk pembaruan langsung:

```mermaid
sequenceDiagram
  participant W as Webapp
  participant E as OmnitronEvents
  participant D as Daemon internals

  W->>E: subscribe({ channels: ['app.started', 'app.health_changed', 'metrics.collected', 'alert.fired'] })
  E-->>W: subscriberId
  loop while connected
    D->>E: pushEvent('app.health_changed', { name: 'api', status: 'online' })
    E-->>W: push to socket
    W->>W: update the zustand realtime store
  end
  Note over W: last consumer unmounts or sign-out
  W->>E: unsubscribe()
```

Channel divalidasi terhadap `ALL_EVENT_CHANNELS` (`'app.*'`, `'metrics.*'`, `'alert.*'`, `'*'`, dll. — nama yang tidak dikenal mengembalikan `400 Bad Request`), dan `unsubscribe()` tidak menerima argumen karena melepaskan langganan peer pemanggil. Console menggunakan dua transport untuk satu API Netron. Panggilan bertipe seperti `OmnitronLogs.queryLogs` dan `OmnitronNodes.getKernelRollout` menggunakan transport HTTP di bawah `/netron/` (membedakan pemutusan transport yang ambigu dari kegagalan terkonfirmasi dengan `isLostRpcAcknowledgement` dari `@omnitron-dev/omnitron/dto/services`). Event push menggunakan transport WebSocket di `/ws`. Browser mengautentikasi peer Netron-nya dan berlangganan melalui `OmnitronEvents`.

Aplikasi web berlangganan melalui satu `DaemonWsClient`
(`src/netron/ws-client.ts`) yang memasok penyimpanan real-time bersama.
Bilah status mempertahankan langganan selama Console terautentikasi,
termasuk entri langsung ke Access, Files, atau Terminal. Langganan halaman berbagi
koneksi yang sama; meninggalkan suatu halaman tidak memutus bilah status.

**Live** berarti autentikasi dan langganan event keduanya telah berhasil.
**Polling** berarti push tidak tersedia dan polling terbatas memasok pembaruan.
Melepaskan konsumen terakhir akan langsung mereset status koneksi; halaman yang
terhubung sebelumnya tidak dapat meninggalkan indikator Live yang usang. Keluar dan sesi yang
dicabut menutup langganannya. Aturan ini berlaku untuk setiap peran yang berwenang.

## Mode build / run {#build--run-modes}

### Mode dev {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

Klien RPC menggunakan `baseUrl` relatif, sehingga server dev Vite memproksikan daemon untuknya (lihat `vite.config.ts`): `/netron/*` → `http://localhost:9801` (HTTP daemon) dan `/ws` → transport WebSocket Netron daemon pada `:9802`. Daemon harus sudah berjalan (`omnitron up`).

Server dev sengaja berada di `9810`, di luar rentang `9800`–`9803`. Sebelumnya, server ini meminta port `9802` — port WebSocket daemon — sehingga tidak dapat dijalankan saat daemon yang menjadi tujuannya sedang berjalan, dan proksi `/ws` miliknya sendiri mengarah balik ke dirinya sendiri. Masuk menggunakan akun yang sama seperti yang Anda gunakan pada build produksi — migrasi `001_initial_schema` menyemai satu pengguna `admin` dengan kata sandi `admin` saat daemon pertama kali dijalankan, dan kata sandi tersebut harus diubah melalui Settings → Security sebelum diekspos ke jaringan eksternal. Startup Console akan fallback ke loopback selama kredensial bawaan ini masih digunakan. Master menolak pendaftaran TCP/HTTP/WebSocket publik sampai pemeriksaan kredensial memastikan kredensial bawaan tidak lagi diterima; pemeriksaan yang tidak tersedia juga akan menolak publikasi.

### Build produksi {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Bundel hasil kompilasi ditempatkan di `webapp/dist/`. Bundel ini **tidak** disajikan secara langsung oleh daemon — `omnitron webapp start` menjalankan kontainer `omnitron-nginx` yang me-mount `dist/`, menyajikannya di `:9800`, serta melakukan reverse proxy `/netron/*` ke listener HTTP daemon (`:9801`) dan `/ws` ke transport WebSocket-nya (`:9802`).

Kontainer nginx yang sedang berjalan dapat membaca direktori ini secara langsung. Untuk validasi saat Console sedang melayani trafik, gunakan [build terisolasi](#publishing-console-updates) dari root repositori Omni. Direktori output harus baru.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Aktifkan backend dan frontend secara bersamaan ketika suatu perubahan menambahkan layanan RPC. `OmnitronAccess` dan `OmnitronTerminal` didaftarkan saat startup master; sekadar menyalin aset browser tidak dapat mengaktifkannya. Rencanakan restart daemon dengan mempertimbangkan workload yang diawasi, verifikasi layanan baru melalui CLI, lalu alihkan aset yang disajikan. Pertahankan frontend sebelumnya agar tetap tersedia untuk rollback.

Sebelum melakukan restart, catat status setiap aplikasi dan state proses anak (child process), bukan hanya jumlah total yang online. Periksa bahwa executable native masih ada, graf dependensi yang terpasang mengarah ke instance Titan yang dimaksud, dan pemeriksaan runtime imutabel berhasil dilewati. Proses yang berjalan lama dapat tetap terlihat sehat meskipun dependensinya di disk sudah tidak kompatibel untuk startup baru.

Pertahankan backend, frontend, konfigurasi sebelumnya, snapshot basis data yang konsisten, lockfile, serta artefak dependensi aktual. Revisi kode sumber atau manifes hash saja tidak dapat merekonstruksi runtime yang tertaut secara pengembangan dan belum diarsipkan. Jangan mengganti hash integritas lama milik sebuah eksperimen demi menerima dependensi baru; daftarkan kelanjutan yang terpisah dan pertahankan hasil sebelumnya.

Setelah aktivasi, verifikasi izin efektif dengan `omnitron access show`, bandingkan setiap proses yang berjalan sebelumnya dengan baseline, dan periksa kesehatan aplikasi selain status proses. Uji tampilan admin, operator, dan viewer, pencabutan sesi, serta koneksi SSH yang diverifikasi secara independen. Pastikan perubahan trust dan event siklus hidup terminal muncul di Audit. Hapus akun uji sementara dan tutup shell pengujian setelah verifikasi selesai.

### Membuka webapp {#open-the-webapp}

| Perintah | Efek |
| ------- | ------ |
| `omnitron webapp build` | Mengompilasi bundel (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Menjalankan kontainer `omnitron-nginx` yang menyajikan aset statis + gateway (`-f`/`--force` membuatnya ulang) |
| `omnitron webapp stop` | Menghentikan dan menghapus kontainer nginx |
| `omnitron webapp status` | Melaporkan apakah kontainer console sedang berjalan / sehat |
| `omnitron webapp open` | Membuka webapp yang berjalan di browser sistem (menjalankannya terlebih dahulu jika dalam keadaan berhenti) |

Semua perintah siklus hidup Console mendukung `--json` dengan satu hasil terstruktur tanpa narasi progres. Tindak lanjut yang gagal setelah startup berhasil akan dilaporkan sebagai `outcome: "applied"`, alih-alih menyiratkan bahwa Console dihentikan kembali. Gunakan `omnitron --json webapp status` untuk memeriksa state kontainer yang teramati; lihat [Output CLI dan hasil siklus hidup](./cli.md#webapp-console-ui).


## Pengalih proyek {#project-switcher}

Header menampilkan workspace yang disebutkan oleh URL saat ini. Gunakan menu workspace untuk mengunjungi kembali suatu proyek. Membuka tautan ke proyek lain akan membawa Anda ke pemilik resource tersebut, bahkan di tab baru. Tombol Kembali (Back) pada browser mengembalikan Anda ke alamat sebelumnya beserta filter stack-nya.

## Data kosong dan tidak tersedia {#empty--error-states}

Inventaris yang selesai dengan nol entri akan menampilkan state kosong. Kegagalan pembacaan awal menampilkan pesan galat beserta aksi coba lagi. Ketika penyegaran gagal setelah keberhasilan sebelumnya, halaman yang mempertahankan observasi terakhir akan menandainya sebagai kedaluwarsa (stale). Penolakan akses menghapus pembacaan terlindungi pada tampilan yang terdampak. Respons terlambat dari tampilan sebelumnya tidak dapat mengisinya kembali. Periksa workspace dan izin saat ini sebelum mencoba lagi.

## Karakteristik performa {#performance-characteristics}

- **Code-splitting** — setiap halaman dimuat dengan `React.lazy`.
- **HMR** — Vite + SWC; instan saat pengembangan.
- **Polling + push** — halaman melakukan polling ke daemon pada interval tertentu dan store realtime `zustand` bersama menerapkan event yang didorong; tanpa lapisan cache TanStack/React Query. `usePolledResource` dan `usePollingEffect` mengikat polling di dalam `useLayoutEffect` (memperbarui ref callback hanya setelah render yang sudah di-commit) sehingga React `<Suspense>` memutus timer dan menjeda pembacaan latar belakang saat tampilan sedang ditangguhkan atau tersembunyi, serta pembaca inventaris yang terpasang tetap tersedia selama polling fase layout.
- **WebSocket** untuk pelanggan `OmnitronEvents` — satu soket `DaemonWsClient` per tab.

## Menambahkan halaman baru {#adding-a-new-page}

1. Tempatkan halaman di bawah `src/pages/` dan daftarkan rute lazy-nya di `src/routes/index.tsx`.
2. Deklarasikan cakupan sistem atau proyek halaman, izin RPC yang diperlukan, serta dukungan filter stack di `src/routes/navigation.tsx`. Sidebar, command palette, dan route guard membaca definisi yang sama. Gunakan pembangun URL workspace bersama untuk tautan ke resource.
3. Baca melalui layanan Netron bertipe di `src/netron/client.ts`. Gunakan kembali inventaris bersama untuk data proyek dan `usePolledResource` untuk pembacaan yang disegarkan secara independen.
4. Uji akses langsung, pergantian workspace, dan peran dengan hak akses paling minimal yang dapat menggunakan halaman tersebut.

## Anti-pola {#anti-patterns}

- **Menyimpan rahasia di `localStorage`.** Gunakan hanya untuk token autentikasi; untuk rahasia yang sebenarnya, `OmnitronSecrets` milik daemon adalah tempat yang tepat.
- **Melakukan polling alih-alih berlangganan.** Ketika `OmnitronEvents` sudah memancarkan perubahan tersebut, gunakanlah — ini menghemat banyak roundtrip RPC ke daemon.
- **Melewati `AuthGuard`.** Setiap rute yang dilindungi harus berada di bawah pembungkus `<AuthGuard>`; pemeriksaan autentikasi ad-hoc per halaman rentan menyimpang.
- **Memanggil daemon secara langsung dengan `fetch`.** Gunakan proxy layanan bertipe dari `src/netron/client.ts` — proxy ini membawa bearer token dan memberi Anda tipe end-to-end dari DTO daemon.

## Administrasi SSH dan peran {#ssh-and-role-administration}

[Workspace SSH](./terminal.md) menyediakan tab terminal independen, tampilan terpisah (split view), pencarian, peninjauan tempel (paste review), serta siklus hidup CLI/backend bersama melalui Xec. Komponen ini dimuat secara lazy dan tetap terpasang di seluruh navigasi setelah penggunaan pertama.

[Akses](./access.md) menampilkan kebijakan daemon yang sedang berjalan kepada setiap peran manusia. Administrator dapat membuat akun, mengubah peran, dan mencabut sesi. Perubahan akun beserta baris auditnya di-commit secara bersamaan; kueri direktori akun tidak pernah mengembalikan hash kata sandi atau rahasia faktor kedua.

## Navigasi ringkas dan pengguliran {#compact-navigation-and-scrolling}

Halaman Console menggunakan satu jejak breadcrumb untuk lokasi dan navigasi. Judul tingkat satu yang tersembunyi dan judul tab browser tetap mempertahankan nama halaman demi aksesibilitas. Crumb induk menggunakan perutean sisi klien, sehingga menavigasi antarbagian tetap mempertahankan ruang kerja yang terpasang beserta sesi SSH-nya. Aksi halaman tetap berada di samping jejak tersebut; judul konten tetap mengidentifikasi kartu dan subbagian.

Item bilah samping yang aktif mengidentifikasi bagian yang memiliki sumber daya yang sedang dibuka. Breadcrumb induk menautkan ke inventaris yang dapat dibaca oleh operator. Tombol Kembali pada browser memulihkan halaman perujuk beserta ruang kerja dan filter aslinya.

Shell aplikasi menempati viewport yang tersedia. Header, navigasi, dan bilah statusnya tetap berada di dalam jendela, sementara halaman biasa menggulir di wilayah utama. Panel SSH dan kanvas topologi mengelola pengguliran internalnya sendiri. Bilah status secara bertahap menyembunyikan detail sekunder pada layar sempit sambil tetap mempertahankan status koneksi dan kesehatan aplikasi. Token tema Prism menyediakan warna latar belakang, teks, kursor, dan seleksi terminal.


### Umpan balik untuk operasi {#feedback-for-operations}

Pekerjaan yang dipicu pengguna merespons secara langsung di titik aksinya. Komponen bersama `OperationStatus` milik Console menampilkan nama operasi, konteks yang relevan, serta waktu tunggu yang telah berlalu; tombol pemuatan MUI mencegah pengiriman berulang. Setelah sepuluh detik, status secara eksplisit menyatakan bahwa operasi masih menunggu konfirmasi. Ini adalah indikator penungguan, bukan estimasi progres. Pembaca layar menerima status operasi tanpa pembaruan suara setiap detik; preferensi pengurangan gerak (*reduced-motion*) dihormati.

Koneksi/penutupan SSH, pembukaan dan penyimpanan file, kontrol transfer, perubahan akun dan peran, impor stack, pembacaan/perencanaan/perubahan topologi, penyimpanan definisi otomatisasi, pembersihan rilis, dan penyegaran node manual menggunakan umpan balik ini. Error tetap berada di dialog atau ruang kerja tempat operasi diminta. Mutasi tidak dicoba ulang secara otomatis. Batas waktu permintaan (*request timeout*) tidak boleh digambarkan sebagai bukti bahwa operasi jarak jauh gagal atau dibatalkan.

Selama penyegaran latar belakang, tampilan terotorisasi saat ini dapat mempertahankan pembacaan terakhir yang berhasil. Penyegaran eksplisit menampilkan status menunggunya sendiri. Transfer mempertahankan progres byte/file dari daemon; unggahan yang menunggu publikasi tidak berarti selesai hanya karena seluruh byte telah ditransmisikan.

Kontrak desain untuk setiap aksi baru tetap sama: pengakuan langsung, status menunggu yang jujur, hasil yang terkonfirmasi atau kegagalan yang dapat ditindaklanjuti, serta detail sesuai permintaan. Pertahankan umpan balik utama di samping kontrol pemula; hindari banner dan dialog duplikat. Penyelesaian yang tidak diketahui merupakan status tersendiri, bukan keberhasilan atau persentase yang dibuat-buat. Fokus keyboard dan pengumuman status yang aksesibel merupakan bagian dari aksi tersebut, bukan mode interaksi tambahan.

CLI dan agen harus menerima kategori hasil dan ID diagnostik yang sama dengan Console. Dalam HTTP RPC, error numerik yang stabil membedakan akses ditolak (403), identitas hilang (401), konflik (409), dan otoritas tidak tersedia (503). Baik spinner maupun string error berbahasa Inggris bukanlah kontrak otomatisasi.

### Membaca event log yang diperluas {#reading-an-expanded-log-event}

Event yang diperluas melanjutkan baris yang dipilih pada satu permukaan, dengan aksen level yang sempit dan konteks yang sejajar serta dipisahkan oleh pembatas tipis. Pesan multibaris mempertahankan jeda baris dan token panjang membungkus (*wrap*) di dalam viewport. Pada jendela yang sempit, pesan berpindah ke bawah waktu, aplikasi, dan levelnya, sementara bidang metadata ditumpuk.

**Enter** atau **Space** pada baris akan memperluasnya. **Escape** menciutkan event dan mengembalikan fokus ke tombol pengungkapan. Bidang aplikasi, waktu event dan penangkapan, aliran sumber, trace, dan label tetap terbaca tanpa perlu membuka kartu JSON. **Raw event** menampilkan rekaman asli secara lengkap, termasuk urutan penangkapan dan metadata penerimaan. **Copy JSON** menyalin rekaman tersebut dan melaporkan kegagalan papan klip dengan fallback teks yang dapat dipilih.

### Tabel, filter, dan overlay {#tables-filters-and-overlays}

Komponen bersama Prism `Table` dan `AdminDataTable` membatasi pengguliran horizontal di dalam `TableViewport`. Fokuskan wilayah tabel bernama untuk menggulir dengan keyboard; baris dengan `onRowClick` juga menerima Enter dan Space tanpa mencegat tautan atau tombol bersarang. Paginasi tetap berada di luar baris yang digulir dan mengatur ulang tata letaknya saat kontainernya sempit. `maxHeight` membatasi baris, bukan paginasi. Console memberi tabel operasional yang lebar ukuran lebar minimum yang dapat dibaca alih-alih memadatkan kolomnya ke dalam jendela.

Audit adalah riwayat aksi control-plane khusus administrator di seluruh proyek; pemilih ruang kerja tidak mempersempit cakupannya. Filter sumber daya, aksi, dan aktor bersifat eksplisit. Setiap baris menampilkan stempel waktu ringkas, aksi, hasil, dan aktor. Perluas baris dengan klik, Enter, atau Space untuk membaca waktu persis, sumber daya, asal, dan detail terstruktur melalui perender bidang yang sama dengan log aplikasi. Escape menciutkan detail tersebut. Pengidentifikasi yang panjang membungkus di dalam baris.

Lencana aktor mempertahankan pembedaan antara **Local client** (`omnitron-local`, CLI, atau MCP yang diterima melalui soket Unix privat), **System** (aksi daemon itu sendiri), **Service** (prinsipal control-plane lain), dan **User** (akun Console). Identitas lengkap yang tersimpan tetap tersedia di detail; lencana tidak mengarang nama pengguna atau menggabungkan prinsipal yang berbeda.

**Load older** membekukan halaman yang terlihat dan mengikuti ID entri terakhir. Server mengurutkan kesamaan stempel waktu berdasarkan ID dan membandingkan stempel waktu di dalam PostgreSQL, sehingga presisi stempel waktu JavaScript yang lebih rendah tidak dapat melewatkan rekaman. **Resume** atau **Refresh** kembali ke halaman terbaru. Kursor yang terhapus mengharuskan penyegaran ulang; riwayat yang tidak tersedia tidak ditampilkan sebagai jejak kosong yang sehat. Detail terstruktur dibatasi ukurannya dan kredensial disunting baik saat penulisan maupun pembacaan, termasuk array bersarang dari rekaman lama. Placeholder historis `[object]` tidak dapat memulihkan informasi yang tidak pernah disimpan.

Akses menggunakan menu aksi akun yang ringkas, referensi peran yang dapat diciutkan, dan pencarian izin yang dapat dibersihkan dengan status tidak ada kecocokan yang eksplisit. Izin tetap berasal dari daemon; penataan ulang visual tidak mengubah kebijakan.

Formulir dan menu mewarisi penimpaan MUI milik Prism. Dialog mengisi viewport kecil menggunakan `100dvh`; kontennya menggulir sementara tombol aksi tetap dapat dijangkau. Label menu yang panjang membungkus, pasangan formulir menumpuk pada jendela kecil, dan aksi akun sekunder mengembalikan fokus keyboard ke pemicunya saat ditutup. Buka dialog konfirmasi untuk meninjau operasi; sekadar membuka menu atau formulir tidak mengeksekusi apa pun.

Pemilihan ruang kerja menggunakan menu MUI dan jarak Prism yang sama seperti aksi baris, kontrol Select, dan menu konteks. Grup menu memiliki jarak pembatas yang simetris, dan menu menggulir di dalam viewport sebagai satu wilayah keyboard. Tombol panah berpindah antar-item; Home/End menjangkau ujung-ujungnya. **Add project** membuka formulir pendaftaran yang ada dan hanya ditawarkan dengan `OmnitronProject.addProject`; membuka formulir tidak mendaftarkan apa pun.

Jalankan semua pengujian Console dengan `pnpm --dir apps/omnitron/webapp test`. Perintah ini mencakup pengujian `test/webapp` dan pengujian `webapp/src` yang berlokasi berdampingan menggunakan alias yang sama dengan rangkaian paket, termasuk titik koneksi node topologi yang sesungguhnya.

Console meneruskan `omnitronTheme` bersama dari Prism ke `PrismProvider`. Tema ini menyediakan permukaan terang dan gelap, geometri komponen, dan status interaksi.

## Ruang kerja otomatisasi {#automation-workspace}

Administrator menggunakan **Pipelines** untuk menyunting dependensi tugas, memilih target eksekusi, dan meninjau definisi persisnya sebelum memulai eksekusi (*run*). Buka eksekusi yang tercatat untuk memeriksa langkah-langkah dan keluarannya. [Eksekusi dan pemulihan pipeline](./automation.md)

**Flows** menghubungkan sumber, keputusan, dan keluaran. Administrator dapat menguji contoh event dan memeriksa efek yang diusulkan sebelum mengaktifkan grafik di ruang kerja yang dipilih. [Bangun alur event](./flows.md)

**Agent Studio** menghubungkan operator ke sebuah tim melalui konektor langganan lokal. Di ruang kerja sistem, sesi wawancara dapat merekomendasikan starter proyek. Di ruang kerja proyek, percakapan dimiliki oleh proyek tersebut dan dapat dibatasi pada satu stack. Operator meninjau proposal yang dihasilkan. Pembuatan dan deployment file menggunakan izin serta proses peninjauan dari layanan masing-masing. [Coba Agent Studio](./studio.md#try-agent-studio)

## Konfigurasi watch {#watch-configuration}

Mengaktifkan kembali watch menggunakan konfigurasi boot atau muat ulang terakhir yang diterima daemon, termasuk konfigurasi yang dipilih dari proyek terdaftar. Fitur ini tidak menemukan ulang konfigurasi yang tidak terkait dari direktori kerja pemanggil. Watcher build untuk aplikasi terdaftar muncul di status watch yang sama dengan watcher file klasik.

Pembacaan definisi, build awal, dan pembangunan ulang watch menyelesaikan label sumber kompiler serta diagnostik secara relatif terhadap entri sumber. Proses ini tidak bergantung pada direktori kerja proses pengontrol. Sumber paket ruang kerja dikompilasi di bawah kebijakan resolusi yang sama; paket terinstal tetap mempertahankan identitas dependensi runtime-nya.


## Ruang kerja file {#file-workspace}

[Files](./files.md) menyediakan dua lokasi node bertab yang independen, penyuntingan teks dengan pemeriksaan versi, dan penyalinan lintas node yang tahan lama. Tab Prism dan viewport tabel berbagi shell Console; CodeMirror hanya dimuat saat dokumen dibuka. Jendela sempit mempertahankan kedua panel di balik sakelar A/B. Ekspor bawaannya adalah `/`, yang dibatasi oleh otorisasi administrator dan akun OS daemon; konfigurasi node dapat membatasi root, menjadikannya hanya-baca, atau menonaktifkan akses. Memilih satu direktori mengekspos mode archive-file dan pack-and-restore yang eksplisit, dengan format yang diperiksa pada node terpilih. Progres transfer membedakan snapshot, pengodean, byte jaringan, pemulihan, dan publikasi yang tidak lengkap; kegagalan pembersihan mempertahankan aksi coba ulang khusus.


## Kontrak API bersama {#shared-api-contracts}

Console dan CLI berbagi kontrak wire yang diekspor oleh `@omnitron-dev/omnitron/dto/services`. Cakupan cadangan, kueri audit, kesehatan node, progres rollout, dan progres build rilis dideklarasikan di lapisan DTO umum; implementasi daemon mengonsumsi definisi yang sama. Ekspor tipe layanan yang ada tetap tersedia demi kompatibilitas. Pemeriksaan tipe Console tidak memuat implementasi daemon, basis data, atau layanan, dan pengujian regresi grafik kompiler menegakkan batasan tersebut.

## Menerbitkan pembaruan Console {#publishing-console-updates}

Dari checkout sumber, `pnpm --filter @omnitron/console build` melakukan pemeriksaan tipe dan
membangun ke direktori sementara sebelum menerbitkan. `omnitron webapp build`
menggunakan jalur yang sama. Perintah ini tidak pernah membiarkan Vite mengosongkan direktori yang sedang dilayani oleh nginx.

Aset yang di-hash dimasukkan sebelum HTML baru diganti secara atomik, sementara
direktori yang di-mount tetap di tempatnya. URL yang sudah ada tidak dapat mengubah byte-nya.
Penerbit mempertahankan setidaknya tiga generasi dan masa tenggang tujuh hari;
pembersihan hanya menghapus file yang tercatat dalam buku besar penerbitannya yang byte-nya
tidak berubah. Pembersihan tidak pernah memangkas file yang tidak terkait. Buku besar dan kunci penulis eksklusif
berada di samping `dist`, di luar root web. Penerbit yang dimatikan secara paksa meninggalkan kunci
beserta PID-nya untuk diperiksa; pastikan proses tersebut telah berhenti sebelum menghapusnya.

Pembeku runtime menolak paket yang berisi direktori `webapp` tanpa
`webapp/dist/index.html`. Sertakan Console yang telah dibangun lengkap sebelum membekukan;
paket yang sengaja dibuat headless menghilangkan `webapp` sepenuhnya. Jangan pernah mengubah runtime yang sudah disegel
untuk menambahkan aset yang hilang: siapkan artefak yang lengkap, verifikasi, lalu
aktifkan melalui alur kerja [handoff backend](./backend-handoff.md) dan
rekonsiliasi kontainer Console dengan `omnitron webapp start`.

Hanya respons aset yang berhasil yang di-cache: URL dengan hash konten bersifat immutable;
aset tanpa hash memerlukan validasi ulang setelah satu jam. Respons yang gagal, termasuk
chunk yang hilang (404), menggunakan `Cache-Control: no-store`. Hal ini mencegah file yang hilang sementara
membuat browser tetap berada di rute yang gagal setelah pemulihan. Browser
yang meng-cache kegagalan semacam itu dari versi lama mungkin memerlukan hard reload.

Tab yang terbuka mempertahankan build yang telah dimuatnya. Console membandingkan ID build miliknya dengan
versi di `/console-version.json` menggunakan
[pemantau pembaruan Prism](../frontend/prism/components.md#update-notices).
Dua pemberitahuan menawarkan **Muat ulang** untuk alasan yang berbeda.

- **Pembaruan Console tersedia.** Server melaporkan ID build yang berbeda.
- **Halaman ini tidak dapat dimuat.** Sebuah sumber daya gagal dimuat. Periksa
  koneksi Anda sebelum berasumsi bahwa build baru tersedia.

Rute yang gagal tetap mempertahankan editor dan terminal yang terbuka dalam keadaan terpasang. Simpan draf Anda
dan periksa operasi yang tertunda sebelum memilih **Muat ulang**. Pengaman
perubahan yang belum disimpan pada editor file juga berlaku untuk pemuatan ulang eksplisit. Console
tidak me-refresh halaman atau mengulangi perintah secara otomatis.

Dari root sumber Omni, gunakan `pnpm exec xec build-console --out-dir`
dengan tujuan baru untuk memeriksa, mem-bundle, dan memberi stempel pada kandidat. Untuk menerbitkan
dari checkout yang telah ditinjau, jalankan perintah berikut. Perintah ini membangun kembali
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
mempertahankan urutan inisialisasi sumber; uji aplikasi yang dibangun di browser setelah
mengubah aturan chunking, bukan hanya mengandalkan kode keluar bundler yang berhasil.

Suite regresi penerbit mencakup penggantian HTML yang terputus, aset
tab terbuka yang ada, konflik URL immutable, dan retensi terbatas. Jalankan dengan
`pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Cakupan historis dalam diagnostik node {#historical-coverage-in-node-diagnostics}

Pembacaan replikasi memisahkan antrean saat ini yang sehat dari cakupan sebelum
tanda terima tahan lama ada. Perluas **Riwayat sebelum tanda terima · cakupan dan celah**
untuk setiap rentang sumber yang diaudit, baris yang diperiksa/diharapkan, rekaman yang ada dan dipulihkan,
waktu verifikasi, presisi yang dipertahankan, dan riwayat sebelumnya yang tidak tersedia.
Bagian ini menggunakan bukti yang sama dengan `omnitron node check`; lihat
[prosedur pemulihan](./cluster.md#history-before-delivery-receipts).

Ketika pemulihan yang ditinjau menutup celah yang diketahui, bagian pengungkapan menampilkan penjelasannya,
waktu verifikasi, dan sumber bukti terpisah. Audit asli tetap tersedia;
tidak ada peringatan yang belum terselesaikan yang dihapus oleh pembacaan antrean saat ini yang berhasil.


### Tail log langsung dan riwayat lengkap {#live-log-tail-and-complete-history}

Kartu aplikasi dimulai dengan hingga 200 entri log. Dengan kursor,
tail langsung melakukan polling pada interval dua detik dengan jendela terbatas hingga 50
peristiwa yang cocok per polling dan menyimpan hingga 2.000 baris di browser. Jendela yang penuh
ditandai secara eksplisit: lonjakan dapat melebihi apa yang ditampilkan tail. Gunakan
rentang waktu historis dan paginasi untuk rekaman basis data yang dipertahankan secara lengkap,
termasuk peristiwa yang datang terlambat dengan stempel waktu sumber yang lebih awal. Indikator penangkapan/jurnal
dan pengakuan basis data menggambarkan penyimpanan tahan lama secara independen dari
tampilan terbatas ini. Indikator ingesti yang sehat bukan merupakan klaim bahwa setiap
baris yang tersimpan sedang ditampilkan di layar.


### Rilis dan deployment saat ini {#releases-and-current-deployments}

Tampilan **Status deployment** pada Rilis dan detail stack menggabungkan inventaris
proyek yang ada dengan riwayat deployment. Tampilan ini menunjukkan jumlah aplikasi yang berjalan/terkonfigurasi
aktual pada setiap stack dan keterjangkauan node. Deployment terakhir yang tercatat
diberi tanggal dan ditautkan secara terpisah. Jumlah artefak tersimpan controller
menggunakan filter proyek yang dipilih. Membangun artefak tidak memulai stack.

**Riwayat: test** adalah label historis yang netral. **Git: tidak ada branch remote** menggambarkan
observasi kontrol sumber saat waktu build, bukan deployment lokal. Proses yang
tidak membuktikan rilisnya saat ini menampilkan **Rilis saat ini tidak dilaporkan**. Pembacaan yang gagal
dan node yang tidak dapat dijangkau tetap berstatus tidak diketahui. Penyegaran inventaris menggunakan kembali penyimpanan
workspace bersama; mengganti proyek akan membuang jawaban terlambat dari workspace lama.

Tanda terima peluncuran terverifikasi muncul secara terpisah dari riwayat deployment, dengan cakupan per node
dan alasan konkret untuk bukti yang hilang atau bertentangan. **Periksa
file terinstal** memulai perbandingan baca-saja eksplisit dengan arsip yang dipertahankan.
Tindakan ini menunjukkan progres dan memisahkan hasil berstempel waktunya dari identitas peluncuran:
file terinstal yang dimodifikasi, rilis dasar yang ambigu, dan backend node yang tidak didukung
tidak menjadi rilis berjalan yang terverifikasi. Titik masuk yang cocok diberi label sebagai
pemeriksaan parsial, bukan integritas instalasi penuh.

`omnitron release status <project>` menggunakan model baca yang sama; tambahkan
`--inspect-installed` untuk perbandingan disk sesuai permintaan yang sama. Lihat
[Rilis dan verifikasi](./releases.md#understand-what-is-built-and-what-is-running)
untuk batasan bukti, JSON, dan kode keluar.

## Lihat juga {#see-also}

- [CLI](./cli.md) — antarmuka operator yang sama dari terminal
- [Referensi layanan](./services-reference.md) — setiap RPC yang
  dikonsumsi webapp
- [Arsitektur](./architecture.md) — di mana posisi webapp berada
- [Prism](../frontend/prism/index.md) — menyediakan
  klien RPC `@omnitron-dev/prism/netron` yang digunakan webapp, ditambah
  komponen UI pilihan (sebagian besar UI menggunakan MUI)
- [netron-browser](../frontend/netron/browser.md) — transport RPC
  browser yang mendasari tempat klien netron Prism dibangun

---
sidebar_position: 11
id: "id/omnitron/console"
slug: "/id/docs/omnitron/console"
title: "Konsol web"
description: "Temukan aplikasi yang tepat, baca kesiapan dan metrik secara bersamaan, dan bandingkan tampilan Konsol dengan pemeriksaan CLI baca-saja."
locale: "id"
canonicalId: "omnitron/console"
canonicalSha256: "8047ff9893b906ea"
---

# Konsol web {#web-console}

Konsol membantu Anda menjawab dua pertanyaan yang berbeda. **Apakah proses sedang aktif?**
Periksa instans dan generasinya. **Apakah proses dapat melayani lalu lintas?** Tinjau
pemeriksaan kesiapan (*readiness check*) aplikasi dan observasi terbarunya.

Pada instalasi yang Anda operasikan, jalankan `omnitron webapp status` terlebih dahulu. Saat
Konsol berjalan, buka URL pada laporan tersebut dan masuk. Pintasan
`omnitron webapp open` juga dapat menjalankan Konsol sementara jika sedang berhenti.
Gunakan perintah status untuk pemeriksaan baca-saja (*read-only*).

Panduan ini mengacu pada [Console 0.4.48](https://github.com/omnitron-dev/omni/tree/v0.4.48/apps/omnitron/webapp).
Konsol menggunakan layanan RPC Netron yang sama dengan CLI. Ruang kerja (*workspace*) yang dipilih
dan izin Anda menentukan data serta tindakan apa saja yang tersedia.

## Membaca peringatan {#read-a-warning}

Tangkapan layar menggunakan data sampel dari build pratinjau Konsol.
Bandingkan stack, kesiapan, dan metrik. Pilih gambar untuk membukanya dalam ukuran penuh.

<ConsoleGuide hydrate="visible" locale="id" />

1. Di **Sample → staging → Overview**, bandingkan **Process** dan **Health**
   untuk `search`. Ketujuh aplikasi sedang aktif. Satu aplikasi melaporkan peringatan.
2. Buka **search → Overview**. Empat dari lima pemeriksaan lolos. Antrean indeks
   melaporkan 42 dokumen menunggu, dengan dokumen terlama mengantre 35 detik yang lalu.
3. Buka **Metrics**. Tiga permintaan telah mengembalikan 5xx sejak proses
   dimulai. Petak latensi mencakup 60 detik dan grafik menampilkan lima
   menit. Anda tidak dapat menentukan waktu terjadinya kesalahan dari total tersebut saja.
4. Gunakan **View logs** pada ikhtisar aplikasi untuk memeriksa interval
   di sekitar peringatan. Periksa apakah antrean sedang
   berkurang sebelum Anda mempertimbangkan mulai ulang (*restart*). Jumlahnya saja tidak dapat memberi tahu Anda
   apakah pengindeksan telah terhenti.

Untuk tampilan kedua dari stack yang sama, gunakan
[pembuat perintah baca-saja](./cli.md#inspect-one-stack) dengan proyek
`sample` dan stack `staging`. Jika salah satu nama berbeda dari target Anda saat ini,
alihkan ruang kerja terlebih dahulu.

### Peluncuran mana yang sedang saya baca? {#which-launch}

Pada kartu aplikasi lokal, baca **Runtime → Generation** bersama
handle pengontrol dan ID proses. Sebuah aplikasi dapat mempertahankan namanya di seluruh
mulai ulang. Periksa ketiga panel ini sebelum menarik kesimpulan.

| Panel | Cakupan pembacaan | Langkah selanjutnya |
| --- | --- | --- |
| **Overview** | Status proses dan kesiapan bersifat terpisah. Laporan dari generasi yang berbeda tidak dapat memverifikasi peluncuran ini. | Baca peringatan dan kegagalan terlebih dahulu. Jika laporan kedaluwarsa atau pembaruan gagal, periksa stempel waktu sebelum mengandalkan hasil sebelumnya. |
| **Logs** | Tail mengikuti handle aplikasi lokal. Pembacaan dapat mencakup lintas peluncuran. | Bandingkan waktu dengan peluncuran. Gunakan **Pause** untuk membaca jendela yang stabil dan **Refresh logs** untuk mengambil satu kali. |
| **Metrics** | Agregat berlaku untuk handle lokal. Riwayat CPU dan memori memerlukan izin terpisah. | Pilih **History**, lalu **Data** untuk nilai terbaru, rata-rata, dan puncak. Tanda hubung berarti tidak ada sampel saat ini. Angka nol berarti nol yang terukur. |

**View logs** memindahkan fokus ke tab Logs. Tandai URL aplikasi
dengan `?tab=logs` atau `?tab=metrics`. Teks pencarian tidak disimpan di URL.
Berpindah panel menghentikan pembacaan latar belakang dari panel sebelumnya.

## Cakupan ruang kerja dan stack {#workspace-and-stack-scope}

**Omnitron** menampilkan pengontrol beserta proses lokalnya. **Projects** membuka registri. Pilih proyek untuk bekerja dengan stack, aplikasi, dan deployment miliknya. Halaman seperti **Logs** dan **Topology** tersedia di kedua ruang kerja dan menampilkan inventaris yang sesuai.

Sebagai contoh, misalkan proyek `reports` dan `billing` sama-sama menjalankan aplikasi bernama `api` di stack `dev`. Dari **Overview** sistem, buka baris `reports/dev/api`. Tujuannya adalah `/projects/reports/apps/dev/api`. Header mengidentifikasi proyek dan **Applications** aktif di bilah sisi. Dengan akses inventaris, breadcrumb induk membuka daftar aplikasi. Tautan yang dibagikan, tab baru, dan muat ulang semuanya mengidentifikasi aplikasi yang sama. Tombol Kembali (*Back*) peramban mengembalikan Anda ke ruang kerja asal.

Pilih **All stacks** untuk inventaris lengkap suatu proyek. Pilih sebuah stack untuk mempersempit daftar, misalnya `/projects/reports/apps?stack=dev`. Detail stack memiliki alamatnya sendiri, seperti `/projects/reports/stacks/dev`. Sebuah rilis termasuk dalam proyek build-nya dan dapat memiliki observasi dari beberapa stack. Memilih sebuah stack akan mempersempit observasi tersebut dan menetapkan target deployment awal.

Lencana ruang kerja menghitung jumlah stack proyek. Footer merangkum cakupan saat ini. Pada layar sempit, header hanya menampilkan nama stack. Buka pemilih untuk membaca nama yang panjang secara lengkap.

## Penempatan tindakan yang konsisten {#consistent-action-placement}

Kontrol kartu dan baris horizontal menempatkan tindakan penghapusan di tepi awal (*leading edge*), dengan jarak
ekstra sebelum perintah biasa. Footer kartu mengelompokkan perintah biasa tersebut
bersama-sama di tepi akhir (*trailing edge*), dan grup akan turun baris (*wrap*) pada layar sempit. Kontrol khusus ikon
mengidentifikasi tindakan dan sumber dayanya untuk teknologi bantu.

Menu luapan (*overflow menu*) menggunakan komponen bersama `RowActions`: perintah biasa terlebih dahulu,
perintah destruktif di bagian akhir di belakang pemisah. Navigasi papan ketik mengikuti urutan
tersebut dan Escape kembali ke pemicunya. Dialog konfirmasi menempatkan Batal (*Cancel*)
sebelum konfirmasi destruktif eksplisit. Pengurutan ulang kontrol tidak pernah menghapus
pemeriksaan peran, pembatasan kepemilikan, status nonaktif, atau langkah konfirmasi.

## Satu model papan ketik {#one-keyboard-model}

Konsol menggunakan tiga tingkat fokus: **Console → wilayah ruang kerja → kontrol**.
Cincin fokus yang terlihat menandai kontrol yang aktif; pemilihan berkas terlepas dari
kursor. Palet perintah menggunakan navigasi resmi yang sama dengan bilah sisi.
Perintah papan ketik memanggil tindakan yang sudah ada dan mempertahankan pemeriksaan izin,
dialog konfirmasi, serta status nonaktif.

| Cakupan | Tombol | Tindakan |
| --- | --- | --- |
| Konsol | Ctrl/Cmd+K | Cari halaman atau perintah yang tersedia |
| Konsol | Ctrl/Cmd+/ | Buka panduan papan ketik |
| Wilayah | F6 / Shift+F6 | Berpindah maju / mundur antar navigasi, alat, tabel, dan ruang kerja |
| Tampilan saat ini | `/`, R | Fokuskan pencarian yang tersedia; muat ulang tampilan saat ini |
| Kontrol | Tab / Shift+Tab | Berpindah antar kontrol; tombol panah mengoperasikan tab dan menu |
| Tabel | Up/Down, Home/End, Page Up/Down | Telusuri baris; Enter membuka, Space memilih, Escape kembali ke viewport |
| Daftar berkas | Tab / Shift+Tab | Masuk ke panel pada daftar berkasnya; beralih A/B, termasuk pada layar sempit |
| Berkas | Escape | Beralih antara daftar berkas dan kontrolnya |
| Daftar berkas | Shift+Up/Down, Space, Ctrl/Cmd+A | Perluas pilihan, aktifkan/nonaktifkan pilihan berkas, pilih entri yang dimuat |
| Berkas | Enter, Left/Right, Alt+Left/Right | Buka, direktori induk/terpilih, riwayat direktori |
| Berkas | Ctrl/Cmd+L | Sunting jalur saat ini |
| Berkas | F2, F4, F5, Delete | Ubah nama, buka/sunting, salin ke panel lain, pindahkan ke sampah |
| Log | Home | Lompat ke log terbaru yang ditampilkan |
| Topologi | 0, 1 | Sesuaikan grafik, pulihkan skala yang terbaca |

Memasuki panel berkas menggunakan Tab dari bilah sisi, F6, atau fokus terprogram akan mendarat pada
daftar berkasnya, sama seperti memilih baris dengan penunjuk (*pointer*). Tab kemudian beralih antara A/B.
Escape masuk ke alat panel, tempat navigasi Tab biasa tersedia; Escape
kembali ke daftar. Mengeklik input atau pemilih secara sengaja mempertahankan perilaku
aslinya. F6 berpindah antar wilayah ruang kerja, tidak termasuk breadcrumb bersarang.
F6 juga keluar dari input SSH; dalam dialog editor, tombol ini berputar melalui tab, alat,
dan dokumen dialog tersebut, tidak pernah ke kontrol latar belakang. Pintasan lain dan input teksnya tetap berada di permukaan tersebut;
Konsol tidak mencegat perintah yang diketik, teks yang sedang disusun (*composing text*), atau kejadian tombol yang sudah ditangani.
Dialog menangguhkan perintah latar belakang. Ruang kerja Files atau SSH yang dipertahankan dan tersembunyi
tidak dapat mengeksekusi pintasan untuk halaman lain.

Palet perintah menggunakan Prism `CommandPalette`; perilaku tabel dan pencarian bersama
berasal dari Prism `TableViewport` dan `SearchInput`. Bagian Konsol baru harus menggunakan
primitif ini dan `data-keyboard-region` untuk wilayah yang bermakna. Tombol pencarian/muat ulang yang ada
dapat mengekspos `data-console-command`; ruang kerja khusus
mendaftarkan tindakan konteks dengan `useConsoleActions`, yang hanya aktif saat terlihat.
Hindari memasang pendengar keydown global lainnya. Pertahankan callback setiap perintah
agar berbagi dengan kontrol penunjuknya, dan periksa ulang izin di batas RPC.

## Bukti dependensi dalam topologi {#dependency-evidence-in-topology}

Topologi menggabungkan status proses/kontainer yang terukur dengan hubungan yang dikonfigurasi.
`OmnitronProject.getTopology` menggunakan definisi aplikasi, resolver infrastruktur,
presedensi lingkungan, dan referensi brankas stack (*stack vault*) yang sama dengan pembuat peluncuran (*launch builder*).
Diagnostik baca-saja menggunakan metadata bootstrap dan berkas konfigurasi yang tertangkap;
diagnostik tidak pernah mengimpor bootstrap aplikasi atau mengompilasi sumber aplikasi. Metadata
dipertahankan di seluruh serah terima backend. Ketika tidak ada deklarasi yang tertangkap,
dependensi berkas/lingkungan tetap ditampilkan dan cakupan ditandai tidak lengkap.
Fungsi ini mengekstrak titik akhir basis data, Redis, S3, dan layanan yang dideklarasikan serta `dependsOn`.
Tidak diperlukan konfigurasi grafik terpisah. Layanan bersama menerima tautan dari
setiap konsumen; titik akhir eksternal adalah simpul terpisah dengan status **configured / unknown**
sampai terdapat bukti runtime independen.
Titik akhir loopback lokal dapat cocok dengan kontainer bersama di proyek lain pada
daemon yang sama ketika layanan dan port yang dipublikasikannya mengidentifikasi tepat satu penyedia.
Alamat loopback jarak jauh tetap berada pada simpul fisiknya; kecocokan yang ambigu tetap menjadi
titik akhir yang dikonfigurasi. Tampilan sistem membatasi peringatan cakupan khusus aplikasi pada
aplikasi yang ditampilkannya, sedangkan tampilan proyek mempertahankan cakupan stack-nya.

Pilih simpul dan buka **Connections** untuk memeriksa penyedia, konsumen, dan
kunci konfigurasi yang menetapkan setiap hubungan. Panah mengarah dari konsumen ke
penyedia; tautan kepemilikan bertuliskan **Provisioned for**. Tautan dependensi putus-putus menggambarkan
konfigurasi, bukan lalu lintas yang terukur. Info pengguna (*userinfo*), jalur URL, parameter kueri, hash,
dan kredensial tidak pernah masuk ke respons topologi ini. Definisi yang hilang atau
dukungan backend yang tidak tersedia menghasilkan pesan data tidak lengkap, bukan
grafik kosong yang tampak lengkap.

Ruang kerja sistem menggabungkan aplikasi dan kontainer daemon ini dengan observasi stack jarak jauh
di berbagai proyek; ruang kerja proyek mempersempit inventaris tersebut. Ini bukan pelacakan paket (*packet trace*): koneksi arbitrer
yang dibuat hanya di dalam kode aplikasi tidak disimpulkan, dan konfigurasi saat ini
dapat berbeda dari proses yang belum dimulai ulang. Kontainer berwarna hijau
mengonfirmasi kesehatan yang dilaporkannya, bukan koneksi setiap konsumen ke kontainer tersebut.

CLI mengembalikan bukti yang sama:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Jalur konsumen/penyedia menyisakan ruang untuk tautan dan menyusun ulang menjadi satu kolom pada layar
sempit. Memilih simpul akan menyorot koneksinya; inspektor juga menyediakan
representasi tekstual. Bidang kontrol (*control plane*) muncul satu kali sebagai ruang kerja sistem,
bukan sebagai proyek aplikasi yang kosong. Identitas paket membedakannya dari aplikasi
pengguna yang kebetulan bernama `omnitron`.

## Tumpukan teknologi {#tech-stack}

| Lapisan | Pilihan |
| ----- | ------ |
| Framework | React 19 |
| Build | Vite 8 dengan `@vitejs/plugin-react-swc` |
| Routing | `react-router-dom` 7 |
| Komponen UI | `@mui/material` (Emotion), dengan komponen pilihan dari `@omnitron-dev/prism` |
| Klien RPC | `@omnitron-dev/prism/netron` (`createMultiBackendClient`) melalui HTTP + WebSocket |
| Grafik | Prism `Chart` / `useChart` (ApexCharts yang dimuat secara lambat / *lazy-loaded*) |
| Graf | `@xyflow/react` v13 (topologi, graf dependensi) |
| State | Store `zustand` di `src/stores/` |
| Pemecahan kode | `React.lazy()` per halaman; xterm dimuat bersama SSH; komponen Prism menggunakan subjalur eksplisit |

## Tata letak sistem berkas {#filesystem-layout}

:::filetree{title="webapp/"}
- `index.html`
- `vite.config.ts`
- `package.json`
- `public/` — aset statis yang dikirimkan apa adanya
- `src/`
  - `main.tsx` — titik masuk
  - `app.tsx` — akar <App/>
  - `routes/` — definisi router
  - `layouts/` — ConsoleLayout, AuthLayout
  - `pages/` — Bagian Konsol yang dimuat secara lambat (*lazy-loaded*)
  - `components/` — blok penyusun UI bersama
  - `hooks/` — custom React hooks
  - `netron/` — klien Netron dan binding layanan daemon bertipe
  - `auth/` — sesi, izin efektif, dan akses halaman
  - `stores/` — store state zustand
  - `assets/` — ikon
  - `utils/`
  - `stubs/` — stub fs/path untuk builtin Node yang ditarik oleh Prism
:::

## Peta rute {#route-map}

Bilah sisi dan palet perintah menggunakan tujuan, izin, serta lima grup tugas yang sama (**Workspace**, **Delivery**, **Observability**, **Infrastructure**, dan **Administration**). Header menyediakan pemicu berlabel **Commands** (`Ctrl/Cmd+K`) dan menu **Account** yang menampilkan nama pengguna dan peran Anda, pilihan tema eksplisit (**Light**, **Dark**, **Use system theme**), **Keyboard shortcuts**, serta **Sign out**. Daemon memeriksa setiap pembacaan atau tindakan saat Console memanggilnya. Setelah masuk, buka resource berdasarkan workspace dan nama publiknya. Alamat yang tidak valid atau tidak berwenang menampilkan pemberitahuan tidak tersedia beserta tautan langsung ke halaman landing pertama yang dapat diakses tanpa memutar ulang kueri yang ditolak; marka buku yang tersimpan memvalidasi izin dan stack yang ada sebelum bernavigasi.

| Lokasi | Bagian | Contoh URL |
| --- | --- | --- |
| Sistem | Projects, Nodes, Backups, SSH workspace, Files, Traces, Alerts, Access, Audit, System, Settings, dan Owner recovery | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Proyek | Applications dan Stacks | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Keduanya | Overview, Agent Studio, Flows, Releases, Deployments, Pipelines, Logs, Metrics, Topology, Containers, dan Dashboard Builder | `/` dan `/projects/reports`, `/flows` dan `/projects/reports/flows`, `/metrics` dan `/projects/reports/metrics?stack=dev` |

Aplikasi proyek lokal terbuka di bagian **Applications** milik proyeknya. Deployment jarak jauh membuka stack yang melaporkannya. Proses mandiri dimiliki oleh controller dan dapat diperiksa dari **Overview** sistem. Izin akun untuk memeriksa proses dan izinnya untuk memulai atau menghentikan proses tersebut diperiksa secara terpisah.

## Halaman demi halaman {#page-by-page}

### Ikhtisar {#dashboard}

Pilih proyek dan stack untuk melihat aplikasi-aplikasinya, termasuk yang teramati pada node jarak jauh. Di workspace sistem, inventaris mencakup proses daemon ini, dikelompokkan berdasarkan proyek terdaftar dalam baris **By project** yang dapat diciutkan (menampilkan jumlah masalah per proyek dan total yang online, dengan grup **Unassigned processes** terpisah) serta tombol alih **List** untuk membandingkan setiap aplikasi secara berdampingan berdasarkan penggunaan resource. Kembali dari halaman detail aplikasi akan memulihkan workspace, baris, pencarian/filter, mode tampilan, dan grup yang diciutkan. Ringkasan menghitung aplikasi yang online dan stack yang berjalan, serta menjumlahkan CPU dan memori residen yang dilaporkan untuk pilihan tersebut.

Baca **Process** dan **Health** secara bersamaan. Sebuah aplikasi dapat berada dalam status online sementara probe kesehatannya gagal. **Health unknown** berarti controller tidak memiliki hasil pengamatan. Kegagalan yang terkonfirmasi dan aplikasi yang terdegradasi muncul terlebih dahulu. Gunakan kolom pencarian aplikasi (**Filter applications**, tombol Escape membersihkan teks sambil mempertahankan fokus) bersama dengan **Needs attention** untuk mempersempit tabel. Aplikasi yang dihentikan menyembunyikan angka placeholder nol untuk CPU, memori, uptime, dan restart; **Resource distribution** hanya mencakup aplikasi yang online. Jika URL memilih stack yang tidak lagi ada di proyek, Overview menampilkan peringatan dengan **View all stacks**. **Metrics** juga ditautkan langsung dari workspace sistem. Dengan akses yang sesuai, nama lokal akan membuka aplikasi tersebut dan nama jarak jauh akan membuka stack yang melaporkannya.

Luaskan **Resource distribution** untuk membandingkan enam pembacaan CPU atau memori terbesar dalam pilihan. Mulai Console 0.4.13, judul dan ikon chevron berbagi satu tombol alih. Pengguna keyboard dapat memfokuskannya dengan Tab dan mengalihkannya dengan Enter atau Space. Skala mengikuti pembacaan terbesar. CPU dapat melebihi 100% ketika beberapa core digunakan. Penyegaran yang gagal mengidentifikasi sumbernya dan mempertahankan pembacaan terakhir yang tersedia. Sebelum pembacaan inventaris pertama berhasil, Console menampilkan galat dan menawarkan **Retry**. Polling berkala dijeda saat tab tersembunyi.

### Daftar & detail aplikasi {#apps-list--detail}

Buka **Applications** di dalam proyek. Setiap baris mengidentifikasi satu deployment beserta stack, status proses, kesehatan yang teramati, instans, PID, uptime, CPU, dan memorinya. Cari berdasarkan nama aplikasi atau stack, atau filter menurut status proses. Menghapus filter tersebut akan memulihkan inventaris di dalam stack yang dipilih.

Untuk aplikasi lokal, **Overview** menampilkan pengukuran prosesnya, pool proses yang dideklarasikan, status build watch (**Watch off**, **Watch unconfirmed**, percobaan build dibandingkan generasi yang diterima, dan **Last failed update seen here** setelah pemulihan), serta pemeriksaan kesehatan. **Logs** menampilkan entri log dan filter levelnya, terbuka langsung untuk runtime yang dipilih dan mempertahankan filter daftar Anda sebelumnya saat Anda kembali. **Metrics** memuat riwayatnya saat dibuka. Operator dengan izin yang sesuai dapat memulai aplikasi yang berhenti, me-restart atau menghentikan aplikasi yang berjalan, atau menyegarkan pengamatan. Penjaga perintah tertunda bersama dalam satu tab mencakup **Applications**, detail aplikasi, dan **Topology** (menahan kunci in-flight per handle sehingga klik bersamaan pada satu proses tidak dapat menggandakan perintah, dan mensyaratkan generasi peluncuran baru — bukan hanya perubahan PID — untuk mengonfirmasi **Restart**); galat tetap tercakup pada proyek, stack, dan handle tersebut. Jika perintah mengalami timeout atau kehilangan konfirmasi RPC-nya, Console menyarankan untuk memeriksa proses sebelum mencoba kembali dan menyegarkan inventaris alih-alih melaporkan kegagalan sebagai kepastian. Tindakan siklus hidup jarak jauh menjadi milik stack target.

### Stack {#stacks}

**Stacks** menampilkan kartu untuk cakupan saat ini, termasuk status runtime, aplikasi yang online dan terkonfigurasi, serta jumlah node.

Buka sebuah stack untuk memeriksa runtime-nya. Ringkasan menampilkan kesiapan, cakupan (termasuk `X/Y nodes observed` saat inventaris aplikasi bersifat parsial), kesehatan replikasi (menandai `Check replication on N node(s)` saat node melaporkan tingkat keparahan atau galat terakhir meskipun dengan antrean saat ini), serta setiap kegagalan yang teramati atau masalah pelestarian (`Not ready`). **Runtime** mencantumkan aplikasi dan infrastruktur bersama tombol alih **Process details** yang menjaga kolom PID, uptime, dan single-instance tetap diciutkan hingga diminta. **Releases & history** memuat bukti peluncuran dan hasil yang tercatat secara lazy saat dibuka serta melakukan polling status rilis hanya saat aktif. **Configuration** menampilkan deklarasi dan kebijakan infrastruktur. Bagi operator yang memiliki izin perubahan, tab ini menjadi **Configuration & actions**. Start, deploy, dan stop menggunakan jalur peninjauan dan otorisasi normal.

Stack dengan penghentian bertanda tangan yang terkonfirmasi menawarkan **Resume installed apps** kepada operator. Halaman detail menampilkan tanda terima setiap target, aplikasi yang terkonfirmasi, dan alasan kegagalan. Setelah pemulihan parsial atau tanda terima lama, **Review new stop…** membuka inventaris untuk peninjauan baru. Lihat [Lanjutkan aplikasi terpasang](./projects.md#resume-installed-applications).

**Diagnose**, pada kartu stack atau halaman detailnya, membuka laporan kesiapan sesuai permintaan. Fitur ini terpisah dari Start: ia tidak pernah melakukan provisi layanan, memulai aplikasi, menjalankan perintah kesehatan kontainer, atau menerapkan migrasi. Indikator progres langsung muncul; hasil memuat waktu pengamatan, alasan masing-masing, dan tindakan selanjutnya. **Needs attention** menyembunyikan pemeriksaan yang terverifikasi. Penyegaran yang gagal mempertahankan laporan sebelumnya dan menandainya sebagai usang.

Laporan ini membedakan **Verified**, **Planned change**, **Blocked**, dan **Not verified**. Kontainer PostgreSQL yang belum ada dapat berupa pembuatan yang direncanakan; nama yang dimiliki stack lain atau port yang sudah ditempati merupakan penghalang. Image yang hilang memerlukan pull; named volume yang hilang akan dimulai dalam keadaan kosong. Bind mount yang hilang menghalangi startup alih-alih diperlakukan sebagai direktori konfigurasi kosong yang dapat digunakan.

Diagnosis baca-saja menggunakan deklarasi bootstrap yang tersimpan dan konfigurasi aplikasi statis saat ini. Deklarasi yang hilang atau berubah tetap tidak terverifikasi. Administrator dapat menggunakan **Refresh declarations…**, yang secara eksplisit mengimpor kode proyek tepercaya dalam proses terisolasi, lalu mengulangi diagnosis. Ini adalah izin yang terpisah dari melihat laporan.

Implementasi pertama memeriksa prasyarat Docker lokal. Untuk stack jarak jauh, fitur ini memvalidasi konfigurasi dan penempatan tetapi secara eksplisit membiarkan prasyarat host target tidak terverifikasi; ia tidak pernah menggunakan Docker milik workstation ini sebagai bukti untuk node jarak jauh. Gunakan diagnostik Nodes dan `omnitron infra inspect project/stack` untuk bukti RPC dan layanan host pelengkap. Kredensial basis data, skema, migrasi, dan keberhasilan startup aplikasi tetap berada di luar pemeriksaan ini.

Rasio stack dan aplikasi masing-masing berarti **berjalan / terkonfigurasi** dan **deployment online / terkonfigurasi**. Proyek dengan satu stack jarak jauh yang berjalan dan satu stack lokal yang berhenti menampilkan `1/2 stacks`, dan enam aplikasi yang dideklarasikan di kedua stack menampilkan `6/12 apps`. Memilih stack lokal saja menghasilkan `0/1` dan `0/6`. Footer dan dasbor membaca stack dan aplikasi dari respons inventaris yang sama; jawaban yang terlambat tidak dapat menggantikan penghitung workspace lain. Pengamatan yang gagal mempertahankan jumlahnya dengan penanda usang. Menu workspace menampilkan total stack terkonfigurasi untuk proyek yang tidak aktif alih-alih menyajikan status yang tidak teramati sebagai status aktif.

Kartu rilis stack lokal melabeli pilihan tahan lamanya sebagai **Release for next start**. Buka **Deploy release…** untuk memeriksa sebuah rilis. **Prepare release** memverifikasi berkas-berkasnya sebelum jendela pemeliharaan. Jika deklarasi kandidat hilang atau usang, administrator dapat memilih **Update declarations…** untuk rilis dan stack tersebut. Dialog memeriksa admisi kembali setelah penangkapan. **Inspect stack** membuka target ketika prosesnya saat ini harus berhenti. Setelah penghentian terkonfirmasi, **Deploy** memulai kode yang dipilih. Untuk mencegah start ganda atau percobaan ulang yang tidak disengaja saat start sedang berlangsung, dialog deployment rilis menggabungkan synchronous dispatch ref dengan penanda `sessionStorage` per-tab dan per-operator (`omnitron.submitted.*`) serta menampilkan pewaktu berlalu langsung (`role="timer"` dengan `aria-live="off"`, mengumumkan tahap yang belum pasti melalui `aria-valuetext`). Ketika start mengembalikan `outcome.state === 'unconfirmed'`, dialog mencatat `DeploymentObservation` yang terikat pada `review.digest` 64-heksadesimal, `nodeId`, `releaseId`, `rollbackRelease`, `recoveryRunId`, dan `manifestSha256`, melakukan polling status stack setiap 5 detik, dan menawarkan **Check launch status** untuk memverifikasi stack yang berjalan tanpa mengirim ulang perintah start. **Use working tree…** muncul pada stack lokal yang berhenti dan mengizinkan peluncuran dari sumber. Ini memulai stack dari direktori terdaftarnya dan mengubah pilihan untuk restart di masa mendatang.

Di **Review stop…**, aktifkan **Keep infrastructure** untuk hanya menghentikan aplikasi. Konfirmasinya menjadi **Stop applications**, dan inventaris melabeli resource yang dipertahankan sebagai **Containers kept**. Jika opsi dimatikan, **Stop stack** menghapus daftar **Containers to remove** setelah aplikasi keluar. Mengganti mode akan membuang peninjauan sebelumnya dan mengambil digest baru; konfirmasi tetap dinonaktifkan selama peninjauan pengganti sedang dimuat, belum lengkap, atau tidak didukung oleh controller. Viewer dapat memeriksa inventaris yang sama tetapi tidak dapat mengeksekusi kedua jenis penghentian tersebut. Kontainer yang dipertahankan tetap terlihat di diagnostik runtime meskipun status aplikasi adalah **Stopped**. Kedua mode tersebut tidak menghapus rilis yang dipilih, dan keduanya menonaktifkan kelanjutan aplikasi otomatis hingga ada perintah start eksplisit.

ID yang dipilih merupakan niat peluncuran. Kesehatan aplikasi saat ini dan setiap bukti rilis dari owner menggambarkan eksekusi aktual. Catatan transfer atau ID yang dipilih saja tidak dapat memastikan bahwa setiap proses yang berjalan telah memuat rilis tersebut. Lihat [Sematkan stack lokal](./releases.md#pin-a-local-stack) untuk CLI dan batasan pemulihan data.

### Log {#logs}

Penampil global mencakup log aplikasi lokal dan tereplikasi. Pilih satu handle aplikasi yang tepat dan, secara opsional, node jarak jauh yang terdaftar. Default-nya tetap log daemon; memilih **All Apps** akan menghapus filter aplikasi tersebut.

**Nodes → Diagnostics → Running on this node → Logs** meneruskan aplikasi dan node registri ke `/logs?app=…&node=…`. Ini berfungsi untuk aplikasi yang proyek produksinya tidak terdaftar di mesin lokal. Diagnostik yang sama menampilkan vonis kesehatan setiap aplikasi dan pemeriksaan individualnya, secara terpisah dari status prosesnya: proses yang online tetap dapat memiliki antrean mail yang tidak sehat.

Diagnostik melaporkan transport RPC, autentikasi, kesegaran heartbeat, dan waktu percobaan ulang secara terpisah dari backlog replikasi dan acknowledgement. Kegagalan pembacaan mempertahankan penyebabnya alih-alih tampil sebagai antrean kosong atau node yang tidak diperiksa. Perbaikan historis menampilkan jumlah terverifikasi/dipulihkan secara terpisah; jurnal rekonsiliasi yang tidak dapat dibaca tetap menjadi peringatan. Interpretasi yang sama tersedia melalui `omnitron node check <id>`; lihat [diagnostik operasional](./diagnostics.md#rpc-connection-and-replication).

Diagnostik memisahkan kanal replikasi dari relay telemetri opsional. Setiap node yang diperbarui mengekspos observasi relay-nya: controller dapat melaporkan agregator basis data lokal; worker secara eksplisit melaporkan **not applicable** dan mengarah ke replikasi tahan lama. Endpoint yang hilang pada backend lama tetap **unavailable**, begitu pula kesalahan autentikasi dan konektivitas. CLI dan Console menginterpretasikan kontrak yang sama; ketiadaan tidak pernah berubah menjadi pembacaan sehat atau zero-loss yang dibuat-buat.

Mode live melakukan polling terhadap `OmnitronLogs.streamLogs`; rentang waktu dan halaman yang lebih lama menggunakan `queryLogs`. Keduanya menerapkan filter node, aplikasi, level, dan label yang sama. Paginasi riwayat membekukan batas `from` dan `to` serta membaca ulang baris batas pada setiap halaman; jika riwayat bergeser di bawah kursor, Console meminta Anda untuk me-refresh alih-alih melewatkan atau menduplikasi entri. Menghapus filter mempertahankan parameter URL proyek dan stack yang dipilih. Pencarian aplikasi, node, dan pesan tetap terlihat. **Filters** memperluas label, level, rentang waktu, dan perintah CLI yang dapat disalin; jumlahnya menampilkan grup filter lanjutan yang aktif bahkan saat diciutkan. Menciutkan panel ini tidak mengatur ulang kueri. Pesan menempati baris terpisah pada layar sempit dan diperluas dengan Enter, Space, atau pointer, termasuk entri tanpa metadata terstruktur. Warna teks dan tingkat keparahan mengikuti tema terang atau gelap yang aktif.
Pencarian mencocokkan teks pesan literal dalam rekaman yang tersimpan. Filter level mencocokkan setiap level yang dipilih secara persis pada tampilan live maupun historis. Pilih `unknown` untuk menemukan pesan yang sumbernya tidak menyertakan tingkat keparahan yang dapat dikenali. Untuk pilihan yang sama pada node jarak jauh, gunakan `omnitron logs <app> --node <node> --level unknown`. Filter CLI berperingkat seperti `--level warn` juga menyertakan tingkat keparahan yang lebih tinggi. Perluas baris untuk memeriksa node sumbernya, metadata terstruktur, dan—saat `traceId` tersedia—langsung melompat ke trace terdistribusi tersebut di **Traces** tanpa kehilangan filter log Anda.

Kontrol salin menyediakan `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` untuk cakupan aplikasi/node yang dipilih. Filter pencarian, level, dan waktu tidak disertakan dalam perintah dasar tersebut; `--grep` CLI adalah ekspresi reguler. Gunakan **Clear filters** untuk menghapus filter log yang aktif tanpa kehilangan workspace yang dipilih.

Administrator yang perannya mencakup `OmnitronTelemetry.previewReset` dan `OmnitronTelemetry.resetHistory` juga melihat **Reset history** pada **Logs**. Konfirmasinya menggunakan `ReviewDialog` milik Prism dengan frasa konfirmasi yang diketik (`RESET LOGS` atau `RESET BOTH`) dan menawarkan **Check audit record** jika balasan konfirmasi hilang, sesuai dengan [`omnitron telemetry reset`](./cli.md#telemetry-reset).

### Metrik {#metrics}

**Metrics** menggunakan grafik Prism untuk CPU dan memori residen, dengan jendela waktu 5 menit, 15 menit, dan 1 jam. Bucket masing-masing adalah rata-rata 10 detik, 30 detik, dan 1 menit. Label waktu menggunakan zona waktu lokal browser; nilai byte menggunakan unit biner (KiB, MiB, GiB). CPU tidak dibatasi pada 100%.

Di workspace sistem, kartu-kartu merangkum proses controller. Di dalam proyek, kartu menghitung aplikasi pada stack yang dipilih, menggunakan inventaris yang sama dengan **Applications**. Riwayat mempertahankan identitas metrik, aplikasi, dan node pelapor. Alias stack jarak jauh di-resolve dari deployment stack dan registri node; nama aplikasi yang cocok di mesin lain tidak disertakan. Total aplikasi adalah default-nya; baris proses anak bersifat opt-in dan tidak boleh ditambahkan ke total induk.

- Pilih chip seri dengan pointer atau keyboard untuk menyembunyikan/menampilkannya, dan bandingkan sumber CPU serta memori berlabel secara langsung (termasuk pembacaan ringkas yang mudah diakses pada viewport seluler).
- **Data** membuka tabel yang dapat digulir dengan keyboard berisi nilai terbaru, rata-rata, puncak, jumlah sampel, dan waktu sampel terakhir. Rata-rata dan puncak menjelaskan bucket yang dikembalikan, bukan nilai ekstrem mentah tingkat peristiwa.
- Bucket yang hilang memutus garis grafik. Jendela kosong dan kueri yang gagal memiliki status berbeda; refresh yang gagal mempertahankan grafik sebelumnya dengan peringatan yang terlihat. Diagnostik penyimpanan juga memisahkan pembatasan arsip yang disengaja di bawah tekanan disk (`sampledOut`, ditampilkan pada detail status tanpa peringatan) dari kehilangan akibat luapan buffer (`droppedSamples`).
- **Live** mengontrol polling 10 detik. Refresh manual tetap tersedia. Mengubah cakupan atau jendela waktu memuat pilihan tersebut satu kali bahkan saat Live dijeda.
- Ingesti log secara eksplisit berlaku di seluruh daemon. Panel **Log store** opsional menampilkan jumlah kumulatif untuk semua proyek, secara independen dari jendela waktu yang dipilih. Pemindaian penyimpanannya hanya berjalan saat diperluas, paling banyak sekali per menit secara otomatis.
- Administrator dengan `OmnitronTelemetry.previewReset` dan `OmnitronTelemetry.resetHistory` dapat membuka **Reset history** dari **Metrics** untuk mempratinjau dan memotong riwayat metrik controller (`RESET METRICS` atau `RESET BOTH` di `ReviewDialog`), dengan **Check audit record** tersedia jika responsnya tidak diketahui.

Gunakan [Dashboard Builder](#dashboard-builder) di salah satu workspace untuk menyusun panel. **Metrics** dan **Dashboard Builder** berbagi satu pembaca riwayat yang sama, sehingga mengubah rentang waktu tidak mengambil ulang inventaris proses, jumlah log, atau status penyimpanan.

### Topologi {#topology}

Tindakan **Workspace** membuka [editor target](./topology.md): draf berversi, validasi penempatan, panel **Replica capacity** (dengan **Add replicas to draft** saat `capacity` stack dideklarasikan), bukti koneksi, dan penerimaan yang ditinjau. Target yang diterima terpisah dari konfigurasi deployment dan restart; migrasi runtime tidak dijalankan oleh editor.

`/topology` adalah diagram deployment yang dibangun dari `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status`, dan `OmnitronInfra.listContainers`. Diagram ini menampilkan mesin, aplikasi, layanan yang diprovisikan, dan gateway dari stack yang dipilih. Garis penghubung merepresentasikan kepemilikan/ketergantungan layanan yang dideklarasikan, bukan lalu lintas jaringan yang diamati. Pembacaan yang tidak lengkap diberi label secara eksplisit.

Grafik terbuka pada skala yang mudah dibaca (100% saat satu kartu muat), alih-alih mengecilkan setiap deployment ke dalam jendela. Kartu Prism yang ringkas menampilkan nama, status, dan pembacaan utama; daftar proses, pengidentifikasi image, dan konfigurasi lengkap tetap berada di inspektor. Grafik ketergantungan menggunakan jalur consumer/provider dengan celah perutean yang jelas; pada layar sempit jalur tersebut menjadi satu kolom. Grafik tanpa bukti ketergantungan menggunakan kisi yang ringkas. Inspektor Connections menjelaskan bukti untuk setiap tautan.

Toolbar menyediakan pencarian node, tampilan grafik dan daftar, zoom, kunci penempatan, layar penuh, dan refresh. **Fit graph** menampilkan setiap node. Klik persentase untuk kembali ke skala yang mudah dibaca. Seret kanvas untuk menggeser (pan), cubit untuk zoom, atau tahan Ctrl/Command sambil menggulir untuk zoom. Saat kanvas memiliki fokus, tombol panah menggeser, `+` dan `-` memperbesar/memperkecil, `0` menyesuaikan grafik, dan `1` mengembalikan tampilan yang mudah dibaca. Minimap memiliki inset di sekitar viewport-nya dan muncul saat kanvas memiliki ruang yang cukup, termasuk saat inspektor terbuka.

Seret kartu untuk mengubah posisinya. Kartu yang difokuskan bergerak dengan tombol panah. Tahan Shift untuk menggerakkannya lebih jauh. **Lock node positions** mencegah pergerakan yang tidak disengaja. Penempatan bertahan di seluruh polling dan pemuatan ulang di browser ini untuk proyek dan stack yang dipilih. **Arrange nodes** menghapus penempatan tersebut dan memulihkan tata letak responsif. Mencari atau memilih node membawanya ke tampilan pada skala yang mudah dibaca. Memindahkan kartu hanya mengubah posisinya di peta.

Tautan yang dideklarasikan menggunakan port yang berbeda dan membelok di sekitar kartu yang menghalangi. Ketergantungan bersama menggunakan jalur terpisah. Koneksi antar kartu di kolom yang sama menggunakan ruang kosong di sampingnya. Kanvas lebar menempatkan grup deployment berdampingan. Layar sempit menampilkan satu kolom. Pilih node untuk menyorot tautan langsungnya atau pilih **Focus links** untuk mengisolasinya. Buka **Connections** untuk bukti yang tercatat. Jika sebuah kartu memblokir rute, hubungannya tetap tersedia di daftar ini.

Memilih node akan membuka inspektor di samping grafik pada jendela lebar dan sheet modal pada jendela sempit. Tab Prism menawarkan ringkasan, koneksi, konfigurasi, metrik, dan log yang tersedia. Riwayat CPU/memori untuk aplikasi lokal berasal dari layanan metrik, bukan dari sampel yang dibuat-buat saat drawer dibuka. Pembacaan diperbarui seiring polling; mengubah cakupan menghapus pilihan lama. Kapasitas host yang tidak diketahui tidak dirender sebagai gauge. Kontrol siklus hidup lokal mengikuti izin Console; aplikasi jarak jauh tetap dikelola melalui stack pemiliknya.

### Kontainer {#containers}

`/containers` di workspace Omnitron menampilkan inventaris Docker milik controller ini, termasuk kontainer control-plane dan kontainer yang tidak ditetapkan. Di dalam proyek, **All stacks** menampilkan kontainer lokal yang dimiliki oleh proyek tersebut dan tautan ke stack jarak jauhnya. Pemilihan stack lokal mempersempit tabel ke label kepemilikan yang terdaftar. **Local total** menghitung baris dalam cakupan tersebut.

Memilih stack jarak jauh atau klaster menampilkan infrastruktur baca-saja yang dikelompokkan berdasarkan node, dengan observasi yang sama seperti halaman detail stack. Setiap baris yang tersedia menampilkan layanan dan kontainer, beserta port yang dilaporkan, siklus hidup, kesehatan, dan pengaturannya. Sebuah node dapat melaporkan inventaris kosong. Inventaris yang tidak tersedia menampilkan cakupannya dan alasan apa pun yang dilaporkan. Perluas **Configured services** untuk memeriksa deklarasi yang status runtime-nya belum diamati.

Akses langsung memuat lokasi stack yang hilang melalui store proyek bersama. Lokasi yang tidak diketahui menampilkan status memuat; pembacaan yang gagal menjelaskan kegagalannya dan menawarkan Retry. Halaman ini tidak pernah memperlakukan metadata stack yang tidak tersedia sebagai bukti bahwa tidak ada stack jarak jauh. Bilah status menangani refresh berkelanjutan, dan pembaca bersamaan berbagi satu permintaan.

Inventaris menampilkan status yang diamati, image, kesehatan, port yang dipublikasikan, dan cakupan. **Not reported** tidak menetapkan kesehatan, dan **Not ready** memeriksa probe kontainer native terbaru (`probeIssue`) secara independen dari kesehatan agregat Docker. Buka **Check space** untuk memeriksa margin volume host, batas penulisan MinIO (dengan penjaga snapshot kedaluwarsa sehingga estimasi usang tidak dapat digunakan ulang), serta reservasi batch penyimpanan yang aktif atau dijeda. Periksa log dari sebuah baris. Start, stop, remove, dan pemuatan log mengikat setiap mutasi ke ID Docker yang tepat dari kontainer yang ditinjau (`expectedContainerId`), menampilkan progres pada kontainer yang terdampak, merekonsiliasi balasan yang belum terkonfirmasi di seluruh refresh, dan mencegah tindakan duplikat bersamaan sehingga klik yang usang tidak dapat bertindak pada kontainer yang dibuat ulang. Setelah permintaan siklus hidup, Console me-refresh inventaris yang diamati sebelum mengaktifkan tindakan lain. Timeout atau RPC yang terputus berarti acknowledgement tidak tersedia: operasi mungkin sudah selesai. Console menampilkan ketidakpastian tersebut dan tidak pernah memutar ulang mutasi secara otomatis. Jika refresh juga gagal, tabel mempertahankan inventaris terakhir dengan kesalahan baca terpisah; periksa status saat ini sebelum mencoba lagi. Kegagalan lain mempertahankan alasan yang dilaporkannya. Tindakan siklus hidup tetap mematuhi peran dan kepemilikan. Indikator **Read only** menjelaskan pembatasan klaster atau platform; fokuskan untuk memeriksa alasannya.

### Deployment {#deployments}

Buka **Deployments** di ruang kerja sistem untuk melihat transfer dan waktu mulai yang tercatat di seluruh proyek. Pilih proyek atau stack untuk mempersempit tabel. Stack yang tercatat dengan pemilik yang diketahui akan tertaut ke stack proyek tersebut. Buka **Stacks** untuk memeriksa statusnya saat ini, **Releases** untuk memilih build, atau **Audit** untuk riwayat peristiwa lengkap.

Tabel bawaan menampilkan waktu mulai terbaru yang tercatat per stack, termasuk
sumber, aktor, dan rilisnya saat tercatat. Hal ini tidak membuktikan apa yang sedang
berjalan sekarang. Tabel aplikasi lama yang terpisah menyimpan catatan lama, yang label
versi yang diminta dan status keberhasilannya tidak menetapkan deployment artefak.
Jalur mutasi lamanya dinonaktifkan di RPC maupun Console; gunakan alur kerja
release/stack untuk deployment atau kembali ke rilis sebelumnya.

Observasi transfer mengikuti proyek dan stack yang dipilih, termasuk konfigurasi
yang diimpor. Setiap baris menampilkan node, aplikasi, fase terakhir, dan pesan diagnostik.
**Transfer details** menampilkan ID operasi, waktu observasi, dan ID rilis apa pun.
Observasi yang kedaluwarsa atau terganggu menunjukkan bahwa penyelesaiannya tidak diketahui.
Controller versi lebih lama dapat mengembalikan observasi tanpa atribusi, yang memiliki
daftar terpisah yang dapat diperluas. Halaman ini hanya meminta tampilan yang diizinkan
untuk pengguna saat ini. CLI mengekspos observasi yang sama melalui `omnitron stack progress`.

### Peringatan {#alerts}

Buka **Alerts** di navigasi global untuk melihat peringatan di seluruh ruang kerja.
Ketika bilah status menampilkan jumlah peringatan yang aktif (firing), pilih untuk langsung menuju **Active
Alerts** di `/alerts#firing`. Ini juga berfungsi dari ruang kerja proyek. Tautan
bilah status memerlukan izin untuk membaca ringkasan peringatan, peringatan aktif,
dan aturan.

Notifikasi desktop dan suara menggunakan izin baca peringatan aktif. Pembacaan pertama
yang berhasil mencatat apa yang sudah aktif (firing). Peringatan berikutnya pada atau di atas
tingkat keparahan yang dipilih di **Settings** dapat memberi tahu Anda dari halaman mana pun, termasuk
tab latar belakang. Mencabut akses atau keluar (sign out) akan membuang pembacaan yang tertunda. Sesi
yang baru diotorisasi dimulai dengan daftar peringatan aktifnya sendiri.

Daftar aktif menampilkan hingga 100 peringatan aktif terbaru, beserta tingkat
keparahan, pesan, dan waktu aktifnya. Peringatan yang telah diakui (acknowledged) tetap berada dalam daftar
hingga terselesaikan. Jika peringatan menghilang sebelum Anda membuka tautan, bagian
tersebut menunjukkan bahwa tidak ada peringatan aktif. Mengakui peringatan dan menyunting
aturannya masing-masing memerlukan izin yang sesuai; pembaruan dan penghapusan aturan meneruskan
`expectedRevision` optimistik sehingga penyuntingan bersamaan gagal secara bersih alih-alih
saling menimpa secara diam-diam.

Panel **Notifications** terpadu (dibangun dengan `NotificationCenter` milik Prism)
menggabungkan notifikasi peringatan dan alur dalam satu feed serta menyinkronkan tanda terima
baca privat per akun di seluruh tab melalui `OmnitronAlerts.markNotificationsRead`,
`OmnitronFlows.markNotificationsRead`, dan event push `daemon.inbox_changed`.
Dialog peninjauan menggunakan `ReviewDialog` milik Prism sehingga judul dan tindakan konfirmasi
tetap terlihat saat menggulir inventaris yang panjang.

### Pipeline {#pipelines}

Buka **Pipelines** untuk menyunting definisi dan **Runs** untuk memeriksa langkah-langkah dari eksekusi yang tercatat. Ruang kerja yang dipilih menyaring definisi berdasarkan targetnya saat ini dan eksekusi berdasarkan target yang disimpan saat penerimaan (admission); Anda dapat mencari eksekusi secara langsung dan memeriksa nama otomasi asli setiap eksekusi beserta cakupan targetnya. Definisi dengan target di beberapa stack muncul di setiap ruang kerja yang cocok. Tanda terima lama yang hanya memiliki proyek muncul di bawah **All stacks** untuk proyek tersebut. Pembacaan yang gagal di halaman berikutnya mempertahankan `page` saat ini di `AdminDataTable` sehingga **Previous page** tetap dapat dijangkau. Dari eksekusi yang terganggu, gunakan **Inspect remote receipts** untuk memeriksa target atau **Continue remaining steps** untuk melanjutkan pekerjaan yang telah ditinjau.

### Trace {#traces}

`/traces` adalah penampil trace terdistribusi bercakupan sistem yang didukung oleh
`OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace`, dan
`OmnitronTraces.getServiceMap`. Bernavigasi dari `traceId` entri log akan membuka
dan memuat trace yang cocok secara langsung dalam satu kueri sambil mempertahankan konteks
navigasi. Daftar trace melakukan polling `queryTraces` setiap 15 detik (dijeda saat
dialog detail trace terbuka, dengan penyegaran manual melalui tombol bilah alat atau `R`).

Saring daftar trace terbaru (hingga 50 trace yang cocok, dipaginasi 10 baris per
halaman melalui `AdminDataTable`) berdasarkan **Service**, **Operation**, dan
**Min duration (ms)**, atau setel ulang semua filter dalam satu klik. Memilih baris trace
membuka dialog modal **Trace details** yang merender **`TraceTimeline`**, menampilkan
layanan, operasi, bilah linimasa relatif, durasi, dan chip status `ok` / `error`
untuk setiap span. Di atas daftar, **Service map** diciutkan secara
bawaan di balik tombol alihnya; saat diperluas, bagian ini menjalankan polling
`getServiceMap` 15 detik miliknya sendiri dan mentabulasikan jumlah panggilan sumber-ke-target,
latensi rata-rata, dan persentase kesalahan (disorot setiap kali `row.errorRate > 0`).

### Node {#nodes}

`/nodes` — inventaris node armada. Per node:
- Status, nama host, stempel waktu terakhir terlihat.
- Bilah uptime (segmen hijau/kuning/merah 90 hari — didukung oleh
  `getUptimeBar`).
- Waktu pemeriksaan kesehatan terbaru yang tercatat disegarkan bersama status node, secara independen dari agregasi historis yang lebih lambat. Pembacaan riwayat yang tidak tersedia mempertahankan bukti terakhir dan menampilkan peringatan.
- Uji konektivitas SSH.
- Tindakan per node: drain, hapus, sunting.
- Menyunting host, port SSH, pengguna, atau metode autentikasi node akan menghapus draf kredensial SSH yang telah dimasukkan dan memblokir **Save** hingga kunci atau kata sandi yang terdaftar dipilih secara eksplisit untuk tujuan baru; kunci yang ditemukan tidak pernah dipilih secara otomatis. Mengubah nama node tetap mempertahankan kredensial tersimpannya. Mengganti kunci terenkripsi memerlukan frasa sandi baru atau mencentang opsi untuk menghapus frasa sandi tersimpan secara eksplisit. Kehilangan akses penemuan kunci hanya membersihkan bidang kunci dan frasa sandi.
- **Diagnose** melaporkan partisipasi klaster, aplikasi node yang tidak sehat (menganggap kedaluwarsa pemeriksaan kesiapan yang usang alih-alih menyajikan kelulusan lama sebagai kondisi saat ini), dan operasi penerima yang diiklankan oleh backend tersebut; filter node tidak sehat mempertahankan fokus saat menyelidiki diagnostik bercakupan. Bukti partisipasi yang hilang dari daemon versi lama ditampilkan sebagai tidak diketahui.

Di **Nodes → Managed backend updates**, administrator memilih build dan
urutan server. **Stage from controller catalog** mendistribusikan runtime tersegel yang cocok
ke setiap server. Persiapan langsung mengembalikan tautan dan menampilkan progres
kualifikasi, pengatur waktu berlalu langsung, chip **Current at preflight**, dan
`preflightSelectionRevision` di bawah **Owner and rollback details**. Tinjau kandidat,
pemilik, dan target rollback setiap server sebelum memilih
**Apply reviewed plan**. Parameter URL `?rollout=` yang berulang atau kosong akan
ditolak dengan reset **Latest rollout**; penjaga `sessionStorage` per tab +
in-flight memblokir klik plan/apply duplikat saat melakukan rekonsiliasi, membuang
tanda terima yang usang atau regresif (`discardSuperseded`), menawarkan kontrol **Check status** dan
**Follow request**, serta menyegarkan tabel node secara otomatis setelah
peluncuran mencapai status terminal. Pemirsa (viewer) dapat membuka kembali tanda terima untuk melihat apa
yang selesai dan di mana eksekusi berhenti. Lihat
[serah terima armada](./backend-handoff.md#upgrade-a-fleet-of-managed-backends)
untuk penyiapan artefak, perintah CLI, dan pemulihan.

### Pencadangan {#backups}

Buka **Infrastructure → Backups** (`/backups`, cakupan sistem) untuk memeriksa cakupan
pencadangan, catatan arsip, dan tanda terima operasi tanpa menjalankan mutasi. Halaman
ini memerlukan setidaknya salah satu dari `OmnitronBackups.getBackupStatus`,
`OmnitronBackups.listBackups`, atau `OmnitronBackups.listOperations`. Baik **Backups**
(`/backups?tab=archives|operations`) maupun **Settings**
(`/settings?tab=sessions|security|notifications`) mendukung URL `?tab=` yang dapat di-bookmark,
riwayat Mundur/Maju peramban, dan fallback yang sadar izin; **Settings** memuat sesi aktif
sesuai permintaan. Setiap tab dimuat secara independen saat dibuka dengan tombol **Refresh** manual
dan menyembunyikan baris sebelumnya jika pembacaan gagal:

- **Coverage** (`getBackupStatus`): peringatan jeda penerimaan (admission pause) atau operasi
  belum terkonfirmasi, jadwal yang dikonfigurasi (eksekusi berikutnya, hasil kelulusan terakhir,
  kegagalan, jumlah yang dilewati dan dikecualikan), pengecualian terjadwal, dan cakupan per stack.
- **Archives** (`listBackups`): tabel yang dapat dicari berdasarkan asal, basis data, bucket, atau
  ID arsip dengan tanggal UTC dan ukuran, yang secara eksplisit mencatat asal lama yang tidak tercatat
  dan cakupan isi objek.
- **Operations** (`listOperations`): tanda terima pencadangan/pemulihan yang tertunda dan telah ditinjau,
  termasuk ID operasi dan status `Reviewed · outcome still unknown`.

Catatan arsip dan nama jadwal yang ditampilkan berasal dari indeks controller; keduanya
tidak memverifikasi keterjangkauan tujuan atau membuktikan kesiapan pemulihan. Gunakan
[`omnitron backup`](./cli.md#backups) untuk mutasi dan pemulihan operasional.

### Proyek {#projects}

`/projects` adalah registri proyek bercakupan sistem, yang disegarkan setiap 15 detik
selama tab terlihat dan dicerminkan oleh pengalih ruang kerja di header. Cari
proyek terdaftar berdasarkan nama atau jalur; setiap kartu menampilkan nama tampilan
proyek dan pengidentifikasi registri, jumlah stack aktif versus total stack terdaftar
(memisahkan sumber konfigurasi utama dan yang diimpor), jalur direktori absolut,
stack yang diaktifkan, dan usia pendaftaran; memilih kartu akan membuka ruang kerja
proyek tersebut. Penyuntingan pendaftaran melindungi dari peninjauan yang usang ketika
metadata proyek berubah secara bersamaan.

Tindakan yang tersedia mengikuti izin `OmnitronProject`:

- **Create project** (`reviewProjectCreation` dan `createProject`) — membuat kerangka
  proyek pemula yang telah ditinjau.
- **Add existing project** (`addProject`) — mendaftarkan direktori repositori yang sudah ada
  yang berisi konfigurasi Omnitron (setelah melihat pratinjau dengan
  `omnitron init --existing --check`).
- **Import stacks** (`importConfiguration`) — melampirkan konfigurasi stack subdirektori
  ke dalam proyek yang dipilih.
- **Project settings** (`updateProject`) — memperbarui jalur repositori yang terdaftar
  dan mencantumkan konfigurasi stack yang dilampirkan.
- **Remove registration** (`removeProject`) — membatalkan pendaftaran proyek tanpa
  menghapus file atau sumber daya tersimpan apa pun di disk, serta menampilkan alasan pemblokiran
  (termasuk `runningStacks > 0`) saat penghapusan diblokir.

### Sistem {#system}

Buka `/system` untuk memeriksa host yang menjalankan daemon. **Host** memilih daemon yang terhubung atau node mesh terdaftar apabila peran Anda mengizinkan pembacaan jarak jauh. Node yang dipilih dan tab detail tersimpan di dalam URL. Setiap pembacaan mengidentifikasi host pelapor, waktu pengumpulan, dan durasinya. **Live** melakukan polling setiap lima detik selama tab terlihat. Jeda mode ini untuk membandingkan angka atau gunakan **Refresh system snapshot** untuk satu kali observasi.

Pada Omnitron 0.4.15, **Inspect storage** membuka pembacaan perangkat keras ketika host yang dipilih melaporkan gangguan. Di tab **Storage**, status perangkat keras dan kapasitas sistem berkas tetap terlihat secara terpisah. Anda dapat melihat berapa banyak anggota mirror yang berada dalam kondisi sinkron meskipun sistem berkas masih memiliki ruang kosong yang cukup. Lihat [Mendiagnosis mirror yang terdegradasi](diagnostics.md#host-storage-health).

Controller meminta snapshot milik node yang dipilih melalui mesh yang terautentikasi. Kedua sisi harus mendukung pembacaan ini. Jika node versi lama menolak kredensial mesh, halaman akan menyebutkan nama node dan izin yang perlu diperiksa. Seorang viewer dapat memilih node. Kredensial node hanya dapat menjawab untuk host-nya sendiri.

Beban CPU, memori yang dialokasikan (committed memory), mount yang paling penuh, dan throughput jaringan ditampilkan bersama dalam ringkasan yang ringkas. **Overview** mencakup uptime host dan daemon, memori proses, build yang dilaporkan, serta beban per core yang dapat diperluas. **Storage** mencantumkan seluruh mount yang dilaporkan berdasarkan tingkat utilisasi beserta byte yang tersedia. **Network** mencantumkan antarmuka eksternal yang dilaporkan beserta kedua famili IP dan kecepatan tautannya. Pada peer yang telah diperbarui, laju tersebut mengagregasikan antarmuka eksternal yang aktif setelah sampel tersedia. Peer versi lama melaporkan cakupan sampling jaringan aslinya.

Snapshot parsial menyebutkan setiap collector yang hilang beserta alasannya. Peer yang tidak tersedia tetap menampilkan observasi terakhirnya disertai peringatan. Mengganti host akan menghapus pembacaan sebelumnya. Snapshot yang berusia lebih dari 15 detik ditandai sebagai kedaluwarsa (stale). Jam jarak jauh yang lebih cepat lebih dari 15 detik dilaporkan secara terpisah. CLI dan agen dapat memperoleh snapshot yang sama melalui `omnitron --json system --node <id>`.

### Pembuat Dasbor {#dashboard-builder}

Buka `/dashboard-builder`, pilih dasbor, lalu pilih **Edit layout**. **Add panel** memungkinkan Anda memilih jumlah aplikasi dan total sumber daya, riwayat CPU atau memori yang tersimpan, kegagalan dan restart, runtime controller, atau peringatan yang sedang aktif (firing alerts). Atur judul, lebar, dan nama aplikasi persis yang bersifat opsional. Panel aplikasi mengikuti proyek dan stack yang dipilih. Panel controller mengidentifikasi cakupannya secara eksplisit.

Gunakan opsi panel untuk mengeditnya, memindahkannya ke posisi lebih awal atau lebih akhir (termasuk pemindahan langsung lewat keyboard dengan perlindungan konflik terhadap pengeditan tata letak secara bersamaan), atau menghapusnya. Tindakan ini dapat dijalankan melalui keyboard. Kartu akan menyusun ulang menjadi satu kolom pada layar sempit. Tindakan **Data** pada grafik membuka observasi persis yang mendasarinya. Grafik historis menggunakan sampel yang disimpan beserta stempel waktu aslinya. Sampel yang hilang akan meninggalkan celah. Sumber yang tidak tersedia atau izin yang tidak ada akan ditampilkan pada panel yang terdampak. Permintaan peringatan yang gagal tidak dapat berubah menjadi hitungan nol.

Saat **Live** dijeda, memilih sumber data atau jendela riwayat lain akan membacanya satu kali. **Refresh** meminta observasi baru.

**Dashboard options → Settings** mengubah nama, interval refresh, dan jendela riwayat. **New dashboard** memulai papan kosong. **Duplicate** membuat tata letak independen. **Export layout** dan **Import layout** mentransfer JSON berversi antar browser. Impor memvalidasi tata letak dan membuat dasbor terpisah. Perubahan tata letak disimpan di browser ini. Jika penyimpanan menolak penulisan, ekspor tata letak sesi sebelum menutup halaman. Dokumen tersebut berisi definisi panel dan filter. Pengukuran dan izin berasal dari Console penerima.

### Pengaturan {#settings}

`/settings` menggunakan empat tab Prism untuk akun yang sedang masuk dan preferensi peringatan lokal di browser:

- **General** — menampilkan profil akun saat ini (username, nama tampilan, peran, ID pengguna) di samping kartu **Backend runtime** (`BackendRuntimeCard`).
- **Security** — perubahan kata sandi mandiri yang divalidasi di sisi klien dengan `consolePasswordError` sebelum memanggil `OmnitronAuth.changePassword`.
- **Sessions** — mencantumkan sesi aktif dari `OmnitronAuth.getActiveSessions`, menandai sesi `current`, mencabut sesi non-`current` satu per satu melalui `OmnitronAuth.signOut`, dan menyediakan **Revoke All Others** ketika lebih dari satu sesi lain sedang aktif.
- **Notifications** — tombol lokal browser (`localStorage`) untuk notifikasi desktop (meminta izin `Notification` browser saat diaktifkan), peringatan suara, dan ambang batas keparahan minimum (`ALERT_SEVERITIES`: `info`, `warning`, `critical`).

Pilihan tema (**Light**, **Dark**, **Use system theme**) berada di menu **Account** pada header, bukan di tab Settings terpisah.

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

Token akses disimpan di `sessionStorage` dengan kunci `omnitron_token` (melalui `SessionTokenStorage` milik Prism). Logout menghapusnya dan memanggil `OmnitronAuth.signOut({ sessionId })`. Metode `signIn`, `validateToken`, `validateSession`, `refreshSession`, dan `signOut` mendeklarasikan akses transport anonim. ID sesi tetap merupakan kredensial bearer; sign-out terautentikasi juga memeriksa kepemilikan.

## RBAC di UI {#rbac-in-the-ui}

Webapp menggunakan tiga peran manusia milik daemon (`viewer`, `operator`, `admin`) melalui `OmnitronAccess.describe()`. Responsnya dibangun dari dekorator RPC dan aturan otorisasi yang aktif. Tidak ada matriks peran yang dikelola secara terpisah di browser.

| Area | Perilaku |
| --- | --- |
| Navigasi dan halaman terproteksi | Hanya tampil jika metode baca pendukungnya diberikan (`/audit` memerlukan `OmnitronAudit.available` dan `OmnitronAudit.list`; `/pipelines` proyek memerlukan `OmnitronPipelines.listWorkspace`; `/backups` memerlukan izin baca `OmnitronBackups` apa pun) |
| Kontrol mutasi dan dialog | Disembunyikan jika kapabilitas RPC yang sesuai tidak tersedia |
| Access | Menampilkan izin metode untuk akun saat ini; kontrol akun administrator memerlukan izinnya sendiri |
| Workspace SSH | Khusus administrator, dengan pemeriksaan sesi aktif dan kepemilikan pada setiap operasi |
| Settings | Preferensi akun/sesi saat ini dan perubahan kata sandi |

`useAccess()` dan `Can` mengonsumsi kapabilitas `service.method` yang bertipe; `AccessBoundary` menggunakan entri autentikasi khusus guard milik Prism. Verifikasi yang hilang atau gagal tidak memberikan izin apa pun. Daemon menegakkan setiap permintaan secara independen. Lihat [Akses Console](./access.md) untuk batasan dan titik ekstensi.

## Alur event real-time {#real-time-event-flow}

Webapp menggunakan `OmnitronEvents` untuk pembaruan langsung:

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

Channel divalidasi terhadap `ALL_EVENT_CHANNELS` (`'app.*'`, `'metrics.*'`, `'alert.*'`, `'*'`, dll. — nama yang tidak dikenal mengembalikan `400 Bad Request`), dan `unsubscribe()` tidak menerima argumen karena melepaskan langganan peer pemanggil. Console menggunakan dua transport untuk satu API Netron. Pemanggilan bertipe seperti `OmnitronLogs.queryLogs` dan `OmnitronNodes.getKernelRollout` menggunakan transport HTTP di bawah `/netron/` (membedakan putusnya transport yang ambigu dari kegagalan terkonfirmasi dengan `isLostRpcAcknowledgement` dari `@omnitron-dev/omnitron/dto/services`). Event push menggunakan transport WebSocket di `/ws`. Browser mengautentikasi peer Netron-nya dan berlangganan melalui `OmnitronEvents`.

Webapp berlangganan melalui satu `DaemonWsClient` (`src/netron/ws-client.ts`) yang mengisi penyimpanan realtime bersama. Bilah status mempertahankan langganan selama Console terautentikasi, termasuk akses langsung ke Access, Files, atau Terminal. Langganan halaman berbagi koneksi yang sama; meninggalkan suatu halaman tidak memutus koneksi bilah status.

**Live** berarti autentikasi dan langganan event keduanya telah berhasil. **Polling** berarti mekanisme push tidak tersedia dan polling terbatas menyediakan pembaruan. Melepaskan konsumen terakhir langsung mereset status koneksi; halaman yang terhubung sebelumnya tidak dapat meninggalkan indikator Live yang kedaluwarsa. Sign-out dan sesi yang dicabut menutup langganan masing-masing. Aturan ini berlaku untuk setiap peran yang diotorisasi.

## Mode build / run {#build--run-modes}

### Mode dev {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

Klien RPC menggunakan `baseUrl` relatif, sehingga server dev Vite mem-proxy daemon untuknya (lihat `vite.config.ts`): `/netron/*` → `http://localhost:9801` (HTTP daemon) dan `/ws` → transport WebSocket Netron milik daemon pada `:9802`. Daemon harus sudah berjalan (`omnitron up`).

Server dev sengaja ditempatkan di `9810`, di luar rentang `9800`–`9803`. Sebelumnya server ini meminta `9802` — port WebSocket daemon — sehingga tidak dapat dijalankan saat daemon yang ingin dihubunginya sedang berjalan, dan proxy `/ws`-nya sendiri mengarah kembali ke dirinya sendiri. Masuk menggunakan akun yang sama seperti yang Anda gunakan pada build produksi — migrasi `001_initial_schema` melakukan seeding satu pengguna `admin` dengan kata sandi `admin` saat daemon pertama kali dijalankan, dan kata sandi tersebut harus diubah melalui Settings → Security sebelum diekspos ke luar. Startup Console melakukan fallback ke loopback selama kredensial seed ini masih digunakan. Master menolak pendaftaran TCP/HTTP/WebSocket publik hingga pemeriksaan kredensial memastikan seed tidak lagi diterima; pemeriksaan yang tidak tersedia juga menolak publikasi.

### Build produksi {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Bundel hasil kompilasi ditempatkan di `webapp/dist/`. Bundel ini **tidak** disajikan langsung oleh daemon — `omnitron webapp start` menjalankan kontainer `omnitron-nginx` yang melakukan mount terhadap `dist/`, menyajikannya di `:9800`, serta melakukan reverse-proxy `/netron/*` ke listener HTTP daemon (`:9801`) dan `/ws` ke transport WebSocket-nya (`:9802`).

Kontainer nginx yang sedang berjalan dapat membaca direktori ini secara langsung. Untuk validasi saat Console sedang melayani trafik, gunakan [build terisolasi](#publishing-console-updates) dari root repositori Omni. Direktori output harus baru.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Aktifkan backend dan frontend secara bersamaan ketika perubahan menambahkan layanan RPC. `OmnitronAccess` dan `OmnitronTerminal` didaftarkan selama startup master; menyalin aset browser saja tidak dapat mengaktifkannya. Rencanakan restart daemon dengan mempertimbangkan workload yang diawasi, verifikasi layanan baru melalui CLI, lalu alihkan aset yang disajikan. Pertahankan frontend sebelumnya untuk keperluan rollback.

Sebelum melakukan restart, catat status setiap aplikasi dan kondisi proses anaknya, bukan hanya jumlah total yang online. Periksa bahwa executable native masih ada, grafik dependensi yang terpasang mengarah ke instans Titan yang dimaksud, dan pemeriksaan runtime imutabel berhasil dilewati. Proses yang berjalan lama dapat tetap tampak sehat meskipun dependensi di disk-nya sudah tidak kompatibel dengan start baru.

Pertahankan backend, frontend, konfigurasi, snapshot basis data yang konsisten, lockfile, dan artefak dependensi aktual sebelumnya. Revisi sumber atau manifes hash saja tidak dapat merekonstruksi runtime yang ditautkan secara pengembangan (development-linked) dan tidak diarsipkan. Jangan mengganti hash integritas lama milik suatu eksperimen untuk memasukkan dependensi baru; daftarkan kelanjutan yang terpisah dan pertahankan hasil sebelumnya.

Setelah aktivasi, verifikasi izin efektif dengan `omnitron access show`, bandingkan setiap proses yang berjalan sebelumnya dengan baseline, dan periksa kesehatan aplikasi selain status proses. Uji tampilan admin, operator, dan viewer, pencabutan sesi, serta koneksi SSH yang diverifikasi secara independen. Pastikan perubahan trust dan event siklus hidup terminal muncul di Audit. Hapus akun uji sementara dan tutup shell uji setelah verifikasi selesai.

### Membuka webapp {#open-the-webapp}

| Perintah | Efek |
| ------- | ------ |
| `omnitron webapp build` | Mengompilasi bundel (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Menjalankan kontainer `omnitron-nginx` yang menyajikan aset statis + gateway (`-f`/`--force` membuatnya ulang) |
| `omnitron webapp stop` | Menghentikan dan menghapus kontainer nginx |
| `omnitron webapp status` | Melaporkan apakah kontainer console sedang berjalan / sehat |
| `omnitron webapp open` | Membuka webapp yang sedang berjalan di browser sistem (menjalankannya terlebih dahulu jika sedang berhenti) |

Semua perintah siklus hidup Console mendukung `--json` dengan satu hasil terstruktur tanpa teks progres. Tindak lanjut yang gagal setelah startup berhasil dilaporkan sebagai `outcome: "applied"`, alih-alih menyiratkan bahwa Console dihentikan kembali. Gunakan `omnitron --json webapp status` untuk memeriksa status kontainer yang teramati; lihat [Output CLI dan hasil siklus hidup](./cli.md#webapp-console-ui).

## Pengalih proyek {#project-switcher}

Header menampilkan workspace yang dinamai oleh URL saat ini. Gunakan menu workspace untuk mengunjungi kembali proyek. Membuka tautan ke proyek lain akan membawa Anda ke pemilik resource tersebut, bahkan di tab baru. Tombol Back pada browser akan kembali ke alamat sebelumnya beserta filter stack-nya.

## Data kosong dan tidak tersedia {#empty--error-states}

Inventaris yang selesai dengan nol entri menampilkan status kosong. Kegagalan pembacaan awal menampilkan error beserta aksi coba lagi. Saat penyegaran gagal setelah sebelumnya berhasil, halaman yang mempertahankan observasi terakhir akan menandainya sebagai basi. Penolakan akses menghapus pembacaan yang dilindungi pada tampilan yang terdampak. Respons terlambat dari tampilan sebelumnya tidak dapat mengisinya kembali. Periksa workspace dan izin saat ini sebelum mencoba lagi.

## Karakteristik performa {#performance-characteristics}

- **Code-splitting** — setiap halaman dimuat dengan `React.lazy`.
- **HMR** — Vite + SWC; instan di lingkungan dev.
- **Polling + push** — halaman melakukan polling ke daemon pada interval tertentu dan store realtime `zustand` bersama menerapkan event yang di-push; tanpa lapisan cache TanStack/React Query. `usePolledResource` dan `usePollingEffect` mengikat polling di `useLayoutEffect` (memperbarui ref callback hanya setelah render yang sudah di-commit) sehingga React `<Suspense>` memutus timer dan menjeda pembacaan latar belakang saat tampilan sedang ditangguhkan atau disembunyikan, dan pembaca inventaris yang terpasang tetap tersedia selama polling fase layout.
- **WebSocket** untuk subscriber `OmnitronEvents` — satu soket `DaemonWsClient` per tab.

## Menambahkan halaman baru {#adding-a-new-page}

1. Letakkan halaman di bawah `src/pages/` dan daftarkan rute lazy-nya di `src/routes/index.tsx`.
2. Deklarasikan cakupan sistem atau proyek halaman, izin RPC yang diperlukan, dan dukungan filter stack di `src/routes/navigation.tsx`. Sidebar, command palette, dan route guard membaca definisi yang sama. Gunakan pembangun URL workspace bersama untuk tautan ke resource.
3. Baca melalui layanan Netron bertipe di `src/netron/client.ts`. Gunakan kembali inventaris bersama untuk data proyek dan `usePolledResource` untuk pembacaan yang disegarkan secara independen.
4. Uji masuk langsung, perubahan workspace, dan peran dengan hak akses paling minimal yang dapat menggunakan halaman tersebut.

## Anti-pattern {#anti-patterns}

- **Menyimpan rahasia di `localStorage`.** Gunakan hanya untuk token autentikasi; untuk rahasia yang sebenarnya, `OmnitronSecrets` milik daemon adalah tempat yang tepat.
- **Melakukan polling alih-alih berlangganan.** Saat `OmnitronEvents` sudah memancarkan perubahan, gunakanlah — ini menghemat banyak roundtrip RPC pada daemon.
- **Melewati `AuthGuard`.** Setiap rute yang dilindungi harus berada di bawah pembungkus `<AuthGuard>`; pemeriksaan autentikasi ad-hoc per halaman dapat menyimpang.
- **Memanggil daemon langsung dengan `fetch`.** Gunakan proxy layanan bertipe dari `src/netron/client.ts` — proxy tersebut membawa bearer token dan memberi Anda tipe end-to-end dari DTO daemon.

## Administrasi SSH dan peran {#ssh-and-role-administration}

[Workspace SSH](./terminal.md) menyediakan tab terminal independen, tampilan terpisah, pencarian, tinjauan tempel, dan siklus hidup CLI/backend bersama melalui Xec. Fitur ini dimuat secara lazy dan tetap terpasang di seluruh navigasi setelah penggunaan pertama.

[Akses](./access.md) menampilkan kebijakan daemon yang sedang berjalan untuk setiap peran manusia. Administrator dapat membuat akun, mengubah peran, dan mencabut sesi. Perubahan akun dan baris auditnya di-commit secara bersamaan; kueri direktori akun tidak pernah mengembalikan hash kata sandi atau rahasia faktor kedua.

## Navigasi ringkas dan pengguliran {#compact-navigation-and-scrolling}

Halaman Console menggunakan satu jejak breadcrumb untuk lokasi dan navigasi. Judul level-satu tersembunyi dan judul tab browser tetap mempertahankan nama halaman demi aksesibilitas. Breadcrumb induk menggunakan perutean sisi klien, sehingga navigasi antarbagian tetap mempertahankan workspace yang terpasang beserta sesi SSH-nya. Aksi halaman tetap berada di samping jejak breadcrumb; judul konten tetap mengidentifikasi kartu dan subbagian.

Item sidebar yang aktif mengidentifikasi bagian yang memiliki resource yang sedang terbuka. Breadcrumb induk menautkan ke inventaris yang dapat dibaca operator. Tombol Back pada browser mengembalikan halaman perujuk beserta workspace dan filter aslinya.

Shell aplikasi mengisi viewport yang tersedia. Header, navigasi, dan bilah statusnya tetap berada di dalam jendela, sementara halaman biasa menggulir di area utama. Panel SSH dan kanvas topologi memiliki pengguliran internalnya sendiri. Bilah status secara bertahap menyembunyikan detail sekunder pada layar sempit sambil tetap mempertahankan koneksi dan kesehatan aplikasi. Token tema Prism menyediakan warna latar belakang terminal, teks, kursor, dan seleksi.


### Umpan balik untuk operasi {#feedback-for-operations}

Pekerjaan yang dipicu pengguna merespons segera pada titik aksinya. `OperationStatus` bersama milik Console menampilkan nama operasi, konteks yang relevan, dan waktu tunggu yang telah berlalu; tombol pemuatan MUI mencegah pengiriman berulang. Setelah sepuluh detik, status secara eksplisit menyatakan bahwa ia masih menunggu konfirmasi. Ini adalah indikator tunggu, bukan perkiraan progres. Pembaca layar menerima status operasi tanpa pembaruan lisan setiap detik; preferensi reduced-motion dihormati.

Koneksi/penutupan SSH, pembukaan dan penyimpanan file, kontrol transfer, perubahan akun dan peran, impor stack, pembacaan/rencana/perubahan topologi, penyimpanan definisi otomatisasi, pembersihan rilis, dan penyegaran node manual menggunakan umpan balik ini. Error tetap berada di dialog atau workspace tempat operasi diminta. Mutasi tidak dicoba ulang secara otomatis. Timeout permintaan tidak boleh dijelaskan sebagai bukti bahwa operasi jarak jauh gagal atau dibatalkan.

Selama penyegaran latar belakang, tampilan terotorisasi saat ini dapat mempertahankan pembacaan terakhir yang berhasil. Penyegaran eksplisit menampilkan status tunggunya sendiri. Transfer menyimpan progres byte/file dari daemon; unggahan yang menunggu publikasi tidak berarti selesai hanya karena seluruh byte telah dikirimkan.

Kontrak desain untuk setiap aksi baru tetap sama: pengakuan segera, status tunggu yang jujur, hasil yang terkonfirmasi atau kegagalan yang dapat ditindaklanjuti, serta detail sesuai permintaan. Pertahankan umpan balik utama di samping kontrol pemulai; hindari banner dan dialog duplikat. Penyelesaian yang tidak diketahui adalah status tersendiri, bukan keberhasilan atau persentase yang dibuat-buat. Fokus papan ketik dan pengumuman status yang aksesibel merupakan bagian dari aksi, bukan mode interaksi tambahan.

CLI dan agen harus menerima kategori hasil dan ID diagnostik yang sama dengan Console. Dalam HTTP RPC, error numerik yang stabil membedakan akses ditolak (403), identitas hilang (401), konflik (409), dan otoritas tidak tersedia (503). Baik spinner maupun string error berbahasa Inggris bukanlah kontrak otomatisasi.

### Membaca event log yang diperluas {#reading-an-expanded-log-event}

Event yang diperluas melanjutkan baris yang dipilih pada satu permukaan, dengan aksen level yang sempit dan konteks yang sejajar yang dipisahkan oleh pembatas tipis. Pesan multibaris mempertahankan pemisah baris dan token panjang terbungkus di dalam viewport. Pada jendela sempit, pesan berpindah ke bawah waktu, aplikasi, dan levelnya, serta bidang metadata tersusun bertumpuk.

**Enter** atau **Space** pada baris akan memperluasnya. **Escape** menciutkan event dan mengembalikan fokus ke tombol pembuka. Bidang aplikasi, waktu event dan penangkapan, stream sumber, trace, dan label tetap terbaca tanpa perlu membuka kartu JSON. **Raw event** menampilkan catatan asli lengkap, termasuk urutan penangkapan dan metadata penerimaan. **Copy JSON** menyalin catatan tersebut dan melaporkan kegagalan clipboard dengan fallback teks yang dapat dipilih.

### Tabel, filter, dan overlay {#tables-filters-and-overlays}

`Table` dan `AdminDataTable` bersama dari Prism membatasi pengguliran horizontal di dalam `TableViewport`. Fokuskan area tabel bernama untuk menggulir dengan papan ketik; baris dengan `onRowClick` juga menerima Enter dan Space tanpa mencegat tautan atau tombol bersarang. Paginasi tetap berada di luar baris yang digulir dan menata ulang dirinya saat kontainernya sempit. `maxHeight` membatasi baris, bukan paginasi. Console memberi tabel operasional yang lebar ukuran lebar minimum yang terbaca alih-alih memadatkan kolom-kolomnya ke dalam jendela.

Audit adalah riwayat khusus administrator atas aksi control-plane lintas proyek; pemilih workspace tidak mempersempitnya. Filter resource, aksi, dan aktor bersifat eksplisit. Setiap baris menampilkan stempel waktu ringkas, aksi, hasil, dan aktor. Perluas dengan klik, Enter, atau Space untuk membaca waktu persis, resource, asal, dan detail terstruktur melalui perender bidang yang sama seperti log aplikasi. Escape menciutkan detailnya. Pengidentifikasi yang panjang terbungkus di dalam baris.

Lencana aktor mempertahankan perbedaan antara **Local client** (`omnitron-local`, CLI, atau MCP yang diterima melalui soket Unix privat), **System** (aksi daemon sendiri), **Service** (principal control-plane lain), dan **User** (akun Console). Identitas lengkap yang tersimpan tetap tersedia di detail; lencana tidak mengarang nama pengguna atau menggabungkan principal yang berbeda.

**Load older** membekukan halaman yang terlihat dan mengikuti ID entri terakhir. Server mengurutkan stempel waktu yang sama berdasarkan ID dan membandingkan stempel waktu di dalam PostgreSQL, sehingga presisi stempel waktu JavaScript yang lebih rendah tidak dapat melewatkan catatan. **Resume** atau **Refresh** kembali ke halaman terbaru. Kursor yang terhapus memerlukan penyegaran; riwayat yang tidak tersedia tidak direpresentasikan sebagai jejak yang sehat dan kosong. Detail terstruktur dibatasi ukurannya dan kredensial disunting baik saat penulisan maupun pembacaan, termasuk array bersarang dari catatan lama. Placeholder historis `[object]` tidak dapat memulihkan informasi yang tidak pernah disimpan.

Akses menggunakan menu aksi akun yang ringkas, referensi peran yang dapat diciutkan, dan pencarian izin yang dapat dibersihkan dengan status tidak cocok yang eksplisit. Izin tetap berasal dari daemon; penataan ulang visual tidak mengubah kebijakan.

Formulir dan menu mewarisi override MUI milik Prism. Dialog mengisi viewport kecil menggunakan `100dvh`; kontennya dapat digulir sementara tombol aksi tetap terjangkau. Label menu yang panjang terbungkus, pasangan formulir tersusun bertumpuk pada jendela kecil, dan aksi akun sekunder mengembalikan fokus papan ketik ke pemicunya saat ditutup. Buka dialog konfirmasi untuk meninjau operasi; sekadar membuka menu atau formulir tidak mengeksekusinya.

Pemilihan workspace menggunakan menu MUI dan jarak Prism yang sama seperti aksi baris, kontrol Select, dan menu konteks. Grup menu memiliki jarak pembatas yang simetris, dan menu menggulir di dalam viewport sebagai satu wilayah papan ketik tunggal. Tombol panah berpindah antar-item; Home/End menjangkau ujungnya. **Add project** membuka formulir pendaftaran yang ada dan hanya ditawarkan dengan `OmnitronProject.addProject`; membuka formulir tidak mendaftarkan apa pun.

Jalankan semua pengujian Console dengan `pnpm --dir apps/omnitron/webapp test`. Perintah ini mencakup pengujian `test/webapp` dan pengujian `webapp/src` yang berlokasi berdampingan menggunakan alias yang sama dengan rangkaian paket, termasuk titik koneksi node topologi yang sebenarnya.

Console meneruskan `omnitronTheme` bersama dari Prism ke `PrismProvider`. Tema ini menyediakan permukaan terang dan gelap, geometri komponen, dan status interaksi.

## Workspace otomatisasi {#automation-workspace}

Administrator menggunakan **Pipelines** untuk mengedit dependensi tugas, memilih target eksekusi, dan meninjau definisi yang tepat sebelum memulai eksekusi. Buka eksekusi yang tercatat untuk memeriksa langkah dan output-nya. [Eksekusi dan pemulihan pipeline](./automation.md)

**Flows** menghubungkan sumber, keputusan, dan output. Administrator dapat menguji contoh event dan memeriksa efek yang diusulkan sebelum mengaktifkan grafik di workspace yang dipilih. [Bangun flow event](./flows.md)

**Agent Studio** menghubungkan operator ke tim melalui konektor langganan lokal. Di workspace sistem, wawancara dapat merekomendasikan pemula proyek. Di workspace proyek, percakapan tersebut milik proyek tersebut dan dapat dibatasi ke satu stack. Draf, lampiran, dan pengiriman tertunda tetap terisolasi pada percakapan aslinya, dan ID target kueri duplikat ditolak. Operator meninjau proposalnya. Pembuatan dan deployment file menggunakan izin serta proses peninjauan dari layanannya masing-masing. [Coba Agent Studio](./studio.md#try-agent-studio)

## Konfigurasi watch {#watch-configuration}

Mengaktifkan kembali watch menggunakan konfigurasi boot atau reload terakhir yang diterima daemon, termasuk konfigurasi yang dipilih dari proyek terdaftar. Operasi ini tidak menemukan ulang konfigurasi yang tidak terkait dari direktori kerja pemanggil. Build watcher untuk aplikasi terdaftar muncul dalam status watch yang sama seperti file watcher klasik.

Pembacaan definisi, build awal, dan rebuild watch me-resolve label sumber compiler
serta diagnostik secara relatif terhadap entri sumber. Proses ini tidak bergantung pada
direktori kerja proses controller. Sumber paket workspace dikompilasi
di bawah kebijakan resolusi yang sama; paket terinstal tetap mempertahankan identitas
dependensi runtime-nya.


## Ruang kerja file {#file-workspace}

[Files](./files.md) menyediakan dua lokasi node independen berbasis tab, pengeditan teks dengan pemeriksaan versi, dan penyalinan lintas node yang persisten. Tab Prism dan viewport tabel berbagi shell Console; CodeMirror hanya dimuat saat dokumen dibuka. Jendela sempit mempertahankan kedua panel di balik sakelar A/B. Ekspor default adalah `/`, dibatasi oleh otorisasi administrator dan akun OS daemon; konfigurasi node dapat membatasi root, menjadikannya read-only, atau menonaktifkan akses. Memilih satu direktori akan menampilkan mode archive-file dan pack-and-restore secara eksplisit, dengan format yang diperiksa pada node terpilih. Progres transfer membedakan snapshot, encoding, byte jaringan, pemulihan, dan publikasi yang belum selesai; kegagalan pembersihan mempertahankan aksi coba ulang khusus.


## Kontrak API bersama {#shared-api-contracts}

Console dan CLI berbagi wire contract yang diekspor oleh `@omnitron-dev/omnitron/dto/services`. Cakupan cadangan, kueri audit, kesehatan node, progres rollout, dan progres build rilis dideklarasikan pada lapisan DTO bersama; implementasi daemon menggunakan definisi yang sama. Ekspor tipe layanan yang sudah ada tetap tersedia untuk kompatibilitas. Typechecking Console tidak memuat implementasi daemon, basis data, maupun layanan, dan sebuah pengujian regresi graf compiler menegakkan batasan tersebut.

## Memublikasikan pembaruan Console {#publishing-console-updates}

Dari checkout sumber, `pnpm --filter @omnitron/console build` melakukan typecheck dan
build ke direktori sementara sebelum publikasi. `omnitron webapp build`
menggunakan jalur yang sama. Perintah ini tidak pernah membiarkan Vite mengosongkan direktori yang sedang disajikan oleh nginx.

Aset ber-hash dimasukkan sebelum HTML baru digantikan secara atomik, sementara
direktori yang di-mount tetap berada di tempatnya. URL yang sudah ada tidak dapat mengubah byte-nya.
Publisher mempertahankan setidaknya tiga generasi dan masa tenggang tujuh hari;
pembersihan hanya menghapus file yang tercatat dalam ledger publikasinya yang byte-nya
tidak berubah. Pembersihan tidak pernah memangkas file yang tidak terkait. Ledger dan exclusive writer
lock berada di samping `dist`, di luar web root. Publisher yang dihentikan paksa meninggalkan lock
beserta PID-nya untuk inspeksi; pastikan proses telah berhenti sebelum menghapusnya.

Runtime freezer menolak paket yang berisi direktori `webapp` tanpa
`webapp/dist/index.html`. Sertakan Console prebuilt yang lengkap sebelum proses freezing;
paket yang sengaja dibuat headless menghilangkan `webapp` sepenuhnya. Jangan pernah mengubah runtime
yang sudah disegel untuk menambahkan aset yang hilang: siapkan artefak yang lengkap, verifikasi, lalu
aktifkan melalui alur kerja [backend handoff](./backend-handoff.md) dan
rekonsiliasi kontainer Console dengan `omnitron webapp start`.

Hanya respons aset yang berhasil yang di-cache: URL ber-hash konten bersifat immutable;
aset tanpa hash memerlukan revalidasi setelah satu jam. Respons yang gagal, termasuk
chunk yang hilang (404), menggunakan `Cache-Control: no-store`. Hal ini mencegah file yang
hilang sementara menahan browser pada rute yang gagal setelah pemulihan. Browser
yang meng-cache kegagalan semacam itu dari versi lama mungkin memerlukan hard reload.

Tab yang terbuka mempertahankan build yang telah dimuat. Console membandingkan build ID-nya dengan
versi di `/console-version.json` menggunakan
[monitor pembaruan Prism](../frontend/prism/components.md#update-notices).
Dua pemberitahuan menawarkan **Reload** untuk alasan yang berbeda.

- **Console update available.** Server melaporkan build ID yang berbeda.
- **This page could not load.** Resource gagal dimuat. Periksa
  koneksi sebelum berasumsi bahwa build baru tersedia.

Rute yang gagal tetap mempertahankan editor dan terminal yang terbuka dalam keadaan ter-mount. Simpan draf Anda
dan periksa operasi yang tertunda sebelum memilih **Reload**. Pengaman perubahan yang belum disimpan
pada editor file juga berlaku untuk reload eksplisit. Console
tidak me-refresh halaman atau mengulang perintah secara otomatis.

Dari direktori root sumber Omni, gunakan `pnpm exec xec build-console --out-dir`
dengan tujuan baru untuk memeriksa, mem-bundle, dan memberi stempel pada kandidat. Untuk memublikasikan
dari checkout yang telah ditinjau, jalankan perintah berikut. Perintah ini membangun kembali
dan memperbarui `webapp/dist` milik checkout tersebut.

```bash
pnpm exec xec build-console
```

Simpan checkout yang telah ditinjau sebelumnya, lock, dan aset untuk pemulihan. Pembaruan khusus Console tidak me-restart
daemon, aplikasi, atau worker eksperimen. Memperbarui kode backend tetap menjadi
[operasi pemeliharaan daemon](./daemon.md#updating-a-source-runtime) yang terpisah.

Console mengonfigurasi mesin bagan yang digunakan oleh Prism dengan perender garis/area dan
batang, legenda, interaksi keyboard, toolbar, ekspor, serta anotasi.
Konsumen Prism lainnya mempertahankan mesin default mereka. Tambahkan impor bagan lebih lanjut di
`src/charts.ts` milik Console saat memperkenalkan jenis bagan lain. Chunk MUI/Emotion
mempertahankan urutan inisialisasi sumber; uji aplikasi hasil build di browser setelah
mengubah aturan chunking, bukan hanya mengandalkan kode keluar bundler yang berhasil.

Rangkaian pengujian regresi publisher mencakup penggantian HTML yang terinterupsi, aset
tab terbuka yang ada, konflik URL immutable, dan retensi terbatas. Jalankan dengan
`pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Cakupan historis dalam diagnostik node {#historical-coverage-in-node-diagnostics}

Pembacaan replikasi memisahkan antrean saat ini yang sehat dari cakupan sebelum
tanda terima persisten tersedia. Luaskan **History before receipts · coverage and gaps**
untuk setiap rentang sumber yang diaudit, baris yang diperiksa/diharapkan, rekaman yang ada dan yang dipulihkan,
waktu verifikasi, presisi yang dipertahankan, dan riwayat awal yang tidak tersedia.
Bagian ini menggunakan bukti yang sama seperti `omnitron node check`; lihat
[prosedur pemulihan](./cluster.md#history-before-delivery-receipts).

Ketika pemulihan yang telah ditinjau menutup celah yang diketahui, bagian yang diperluas tersebut menampilkan penjelasannya,
waktu verifikasi, dan sumber bukti terpisah. Audit asli tetap tersedia;
tidak ada peringatan yang belum terselesaikan yang dihapus oleh keberhasilan pembacaan antrean saat ini.


### Tail log langsung dan riwayat lengkap {#live-log-tail-and-complete-history}

Kartu aplikasi dimulai dengan hingga 200 entri log. Dengan kursor,
live tail melakukan polling pada interval dua detik dengan jendela terbatas hingga 50
event yang cocok per polling dan mempertahankan hingga 2.000 baris di browser. Jendela yang penuh
ditandai secara eksplisit: lonjakan dapat melebihi apa yang ditampilkan tail. Gunakan
rentang waktu historis dan paginasi untuk catatan basis data lengkap yang disimpan,
termasuk event yang datang terlambat dengan stempel waktu sumber yang lebih awal. Indikator penangkapan/jurnal
dan konfirmasi basis data menjelaskan penyimpanan persisten secara terpisah dari
tampilan terbatas ini. Indikator ingesti yang sehat bukan merupakan klaim bahwa setiap
baris yang tersimpan sedang ditampilkan di layar.


### Rilis dan deployment saat ini {#releases-and-current-deployments}

Tampilan **Deployment state** pada Rilis dan detail stack menggabungkan inventaris
proyek yang ada dengan riwayat deployment. Tampilan ini menunjukkan jumlah aplikasi
berjalan/terkonfigurasi aktual dari setiap stack serta keterjangkauan node. Deployment terakhir
yang tercatat diberi tanggal dan ditautkan secara terpisah. Jumlah artefak yang tersimpan di controller
menggunakan filter proyek yang dipilih. Membangun artefak tidak memulai stack.
Administrator dapat membuka **Releases → Prune** untuk meninjau pemangkasan lingkup proyek atau
seluruh sistem (melindungi pilihan stack yang aktif) dan mengonfirmasi penghapusan
menggunakan digest `review` SHA-256 yang telah ditinjau dari pratinjau tersebut.

**History: test** adalah label historis netral. **Git: no remote branch** menjelaskan
observasi kontrol sumber pada waktu build, bukan deployment lokal. Proses yang
tidak menyatakan rilisnya saat ini menampilkan **Current release not reported**. Pembacaan yang gagal
dan node yang tidak terjangkau tetap berstatus tidak diketahui. Penyegaran inventaris menggunakan kembali store
ruang kerja bersama; mengganti proyek akan membuang respons terlambat dari ruang kerja lama.

Tanda terima peluncuran yang terverifikasi muncul terpisah dari riwayat deployment, dengan cakupan
per node dan alasan konkret untuk bukti yang hilang atau bertentangan. **Inspect
installed files** memulai perbandingan read-only eksplisit terhadap arsip yang disimpan.
Aksi ini menampilkan progres dan menyimpan hasilnya yang berstempel waktu terpisah dari identitas
peluncuran: file terinstal yang dimodifikasi, rilis dasar yang ambigu, dan backend node yang tidak didukung
tidak akan menjadi rilis berjalan yang terverifikasi. Entry point yang cocok
dilabeli sebagai pemeriksaan parsial, bukan integritas instalasi penuh.

`omnitron release status <project>` menggunakan model baca yang sama; tambahkan
`--inspect-installed` untuk perbandingan disk sesuai permintaan yang sama. Lihat
[Rilis dan verifikasi](./releases.md#understand-what-is-built-and-what-is-running)
untuk batasan bukti, JSON, dan kode keluar.

## Lihat juga {#see-also}

- [CLI](./cli.md) — antarmuka operator yang sama dari terminal
- [Referensi layanan](./services-reference.md) — setiap RPC yang
  dikonsumsi oleh webapp
- [Arsitektur](./architecture.md) — posisi webapp dalam sistem
- [Prism](../frontend/prism/index.md) — menyediakan
  klien RPC `@omnitron-dev/prism/netron` yang digunakan oleh webapp, beserta
  komponen UI pilihan (sebagian besar UI menggunakan MUI)
- [netron-browser](../frontend/netron/browser.md) — transport RPC browser
  mendasar yang menjadi fondasi klien netron milik Prism

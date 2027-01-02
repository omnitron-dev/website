---
sidebar_position: 11
id: "id/omnitron/console"
slug: "/id/docs/omnitron/console"
title: "Konsol web"
description: "Temukan aplikasi yang tepat, baca kesiapan dan metrik secara bersamaan, lalu bandingkan tampilan Console dengan pemeriksaan CLI baca-saja."
locale: "id"
canonicalId: "omnitron/console"
canonicalSha256: "2c4ba039f41c1cdb"
---

# Konsol web {#web-console}

Console membantu Anda menjawab dua pertanyaan berbeda. **Apakah prosesnya online?**
Periksa instance dan generasinya. **Apakah prosesnya dapat melayani lalu lintas?** Tinjau
pemeriksaan kesiapan aplikasi dan observasi terbarunya.

Pada instalasi yang Anda operasikan, jalankan `omnitron webapp status` terlebih dahulu. Saat
Console berjalan, buka URL dalam laporan tersebut dan masuk. Pintasan
`omnitron webapp open` juga dapat memulai Console sementara jika sedang berhenti.
Gunakan perintah status untuk pemeriksaan baca-saja.

Panduan ini mengikuti [Console 0.4.51](https://github.com/omnitron-dev/omni/tree/v0.4.51/apps/omnitron/webapp).
Console menggunakan layanan Netron RPC yang sama seperti CLI. Workspace yang dipilih
dan izin Anda menentukan data dan aksi apa saja yang tersedia.

## Membaca peringatan {#read-a-warning}

Tangkapan layar menggunakan data sampel dari build pratinjau Console.
Bandingkan stack, kesiapan, dan metrik. Pilih gambar untuk membukanya dalam ukuran penuh.

<ConsoleGuide hydrate="visible" locale="id" />

1. Di **Sample → staging → Overview**, bandingkan **Process** dan **Health**
   untuk `search`. Ketujuh aplikasi berada dalam status online. Satu aplikasi melaporkan peringatan.
2. Buka **search → Overview**. Empat dari lima pemeriksaan lolos. Antrean indeks
   melaporkan 42 dokumen menunggu, dengan dokumen terlama masuk antrean 35 detik yang lalu.
3. Buka **Metrics**. Tiga permintaan telah mengembalikan 5xx sejak proses
   dimulai. Ubin latensi mencakup 60 detik dan grafik menampilkan lima
   menit. Anda tidak dapat menentukan waktu terjadinya galat dari total tersebut saja.
4. Gunakan **View logs** pada ikhtisar aplikasi untuk memeriksa interval
   di sekitar peringatan. Periksa apakah antrean sedang
   berkurang sebelum Anda mempertimbangkan untuk memulai ulang. Jumlahnya saja tidak dapat memberi tahu Anda
   apakah pengindeksan telah terhenti.

Untuk tampilan kedua dari stack yang sama, gunakan
[pembuat perintah baca-saja](./cli.md#inspect-one-stack) dengan proyek
`sample` dan stack `staging`. Jika salah satu nama berbeda dari target Anda
saat ini, beralihlah ke workspace yang sesuai terlebih dahulu.

### Peluncuran mana yang sedang saya baca? {#which-launch}

Di kartu aplikasi lokal, baca **Runtime → Generation** bersamaan dengan
handle controller dan ID proses. Sebuah aplikasi dapat mempertahankan namanya meskipun
dimulai ulang. Periksa ketiga panel ini sebelum menarik kesimpulan.

| Panel | Apa yang dicakup pembacaan | Apa yang harus dilakukan selanjutnya |
| --- | --- | --- |
| **Overview** | Status proses dan kesiapan bersifat terpisah. Laporan dari generasi yang berbeda tidak dapat memverifikasi peluncuran ini. | Baca peringatan dan kegagalan terlebih dahulu. Jika laporan kedaluwarsa atau pembaruan gagal, periksa stempel waktu sebelum mengandalkan hasil sebelumnya. |
| **Logs** | Tail mengikuti handle aplikasi lokal. Ini dapat mencakup beberapa peluncuran. | Bandingkan waktu dengan peluncuran. Gunakan **Pause** untuk membaca jendela yang stabil dan **Refresh logs** untuk mengambil satu kali. |
| **Metrics** | Agregat berlaku untuk handle lokal. Riwayat CPU dan memori memerlukan izin terpisah. | Pilih **History**, lalu **Data** untuk nilai terbaru, rata-rata, dan puncak. Tanda hubung berarti tidak ada sampel saat ini. Angka nol berarti nilai nol yang terukur. |

**View logs** memindahkan fokus ke tab Logs. Tandai URL aplikasi
dengan `?tab=logs` atau `?tab=metrics`. Teks pencarian tidak disertakan dalam URL.
Berpindah panel menghentikan pembacaan latar belakang dari panel sebelumnya.

## Cakupan workspace dan stack {#workspace-and-stack-scope}

**Omnitron** menampilkan controller dan proses lokalnya. **Projects** membuka registri. Pilih sebuah proyek untuk bekerja dengan stack, aplikasi, dan deployment-nya. Halaman seperti **Logs** dan **Topology** tersedia di kedua workspace dan menampilkan inventaris yang sesuai.

Sebagai contoh, misalkan proyek `reports` dan `billing` sama-sama menjalankan aplikasi bernama `api` di stack `dev`. Dari **Overview** sistem, buka baris `reports/dev/api`. Tujuannya adalah `/projects/reports/apps/dev/api`. Header mengidentifikasi proyek tersebut dan **Applications** aktif di bilah sisi. Dengan akses inventaris, breadcrumb induk membuka daftar aplikasi. Tautan yang dibagikan, tab baru, dan pemuatan ulang semuanya mengidentifikasi aplikasi yang sama. Tombol Kembali peramban mengembalikan Anda ke workspace asal.

Pilih **All stacks** untuk inventaris lengkap proyek. Pilih sebuah stack untuk mempersempit daftar, misalnya `/projects/reports/apps?stack=dev`. Detail stack memiliki alamatnya sendiri, seperti `/projects/reports/stacks/dev`. Sebuah rilis milik proyek build-nya dan dapat memiliki observasi dari beberapa stack. Memilih sebuah stack akan mempersempit observasi tersebut dan menetapkan target deployment awal.

Lencana workspace menghitung jumlah stack proyek. Footer merangkum cakupan saat ini. Pada layar sempit, header hanya menampilkan nama stack. Buka pemilih untuk membaca nama yang panjang secara lengkap.

## Penempatan aksi yang konsisten {#consistent-action-placement}

Kontrol kartu dan baris horizontal menempatkan penghapusan di tepi awal, dengan jarak
ekstra sebelum perintah biasa. Footer kartu mengelompokkan perintah biasa tersebut
bersama-sama di tepi akhir, dan grup membungkus ke baris baru pada layar sempit. Kontrol khusus ikon
mengidentifikasi aksi dan sumber dayanya untuk teknologi bantu.

Menu luapan menggunakan komponen bersama `RowActions`: perintah biasa di awal,
perintah destruktif di akhir di balik pemisah. Navigasi keyboard mengikuti
urutan tersebut dan Escape kembali ke pemicunya. Dialog konfirmasi menempatkan Batal
sebelum konfirmasi destruktif eksplisit. Penyusunan ulang kontrol tidak pernah menghapus
pemeriksaan peran, pembatasan kepemilikan, status nonaktif, atau langkah konfirmasi.

## Satu model keyboard {#one-keyboard-model}

Console menggunakan tiga tingkat fokus: **Console → wilayah workspace → kontrol**.
Cincin fokus yang terlihat menandai kontrol aktif; pemilihan berkas terpisah dari
kursor. Palet perintah menggunakan navigasi terotorisasi yang sama seperti bilah sisi.
Perintah keyboard memanggil aksi yang ada dan tetap mempertahankan pemeriksaan izin,
dialog konfirmasi, serta status nonaktif.

| Cakupan | Tombol | Aksi |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Temukan halaman atau perintah yang tersedia |
| Console | Ctrl/Cmd+/ | Buka panduan keyboard |
| Wilayah | F6 / Shift+F6 | Berpindah maju / mundur antara navigasi, alat, tabel, dan workspace |
| Tampilan saat ini | `/`, R | Fokuskan pencarian yang tersedia; muat ulang tampilan saat ini |
| Kontrol | Tab / Shift+Tab | Berpindah antar kontrol; panah mengoperasikan tab dan menu |
| Tabel | Up/Down, Home/End, Page Up/Down | Jelajahi baris; Enter membuka, Space memilih, Escape kembali ke viewport |
| Daftar berkas | Tab / Shift+Tab | Masuk ke panel pada daftar berkasnya; beralih A/B, termasuk pada layar sempit |
| Berkas | Escape | Beralih antara daftar berkas dan kontrolnya |
| Daftar berkas | Shift+Up/Down, Space, Ctrl/Cmd+A | Perluas pilihan, aktifkan/nonaktifkan pilihan berkas, pilih entri yang dimuat |
| Berkas | Enter, Left/Right, Alt+Left/Right | Buka, direktori induk/terpilih, riwayat direktori |
| Berkas | Ctrl/Cmd+L | Sunting jalur saat ini |
| Berkas | F2, F4, F5, Delete | Ubah nama, buka/sunting, salin ke panel lain, pindahkan ke tempat sampah |
| Log | Home | Lompat ke log terbaru yang ditampilkan |
| Topologi | 0, 1 | Sesuaikan grafik ke layar, pulihkan skala yang dapat dibaca |

Memasuki panel berkas menggunakan Tab dari bilah sisi, F6, atau fokus terprogram akan mendarat di
daftar berkasnya, sama seperti memilih baris dengan penunjuk. Tab kemudian beralih antara A/B.
Escape masuk ke alat panel, di mana navigasi Tab biasa tersedia; Escape
kembali ke daftar. Mengklik input atau pemilih secara sengaja mempertahankan perilaku
bawaannya. F6 berpindah antar wilayah workspace, tidak termasuk breadcrumb bersarang.
Tombol ini juga keluar dari input SSH; di dalam dialog penyunting, tombol ini berputar melalui tab, alat,
dan dokumen dialog tersebut, tidak pernah menyentuh kontrol latar belakang. Pintasan lain dan input teksnya tetap berada di permukaan tersebut;
Console tidak mencegat perintah yang diketik, teks yang sedang disusun, atau event tombol yang sudah ditangani.
Dialog menangguhkan perintah latar belakang. Workspace Files atau SSH yang dipertahankan tetapi tersembunyi
tidak dapat mengeksekusi pintasan untuk halaman lain.

Palet perintah menggunakan Prism `CommandPalette`; perilaku tabel dan pencarian bersama
berasal dari Prism `TableViewport` dan `SearchInput`. Bagian Console yang baru harus menggunakan
primitif ini dan `data-keyboard-region` untuk wilayah yang bermakna. Tombol pencarian/muat ulang
yang ada dapat mengekspos `data-console-command`; workspace khusus
mendaftarkan aksi konteks dengan `useConsoleActions`, yang hanya aktif saat terlihat.
Hindari memasang listener keydown global lainnya. Pastikan callback setiap perintah tetap
dibagikan dengan kontrol penunjuknya, dan periksa ulang izin di batas RPC.

## Bukti dependensi dalam topologi {#dependency-evidence-in-topology}

Topologi menggabungkan status proses/kontainer yang terukur dengan hubungan yang dikonfigurasi.
`OmnitronProject.getTopology` menggunakan definisi aplikasi, resolver infrastruktur,
presedensi environment, dan referensi vault stack yang sama seperti pembuat peluncuran.
Diagnostik baca-saja menggunakan metadata bootstrap yang tertangkap dan berkas konfigurasi;
diagnostik tidak pernah mengimpor bootstrap aplikasi atau mengompilasi sumber aplikasi. Metadata
dipertahankan di seluruh handoff backend. Ketika deklarasi yang tertangkap tidak tersedia,
dependensi berkas/environment tetap ditampilkan dan cakupannya ditandai tidak lengkap.
Proses ini mengekstrak basis data, Redis, S3, serta endpoint layanan yang dideklarasikan ditambah `dependsOn`.
Tidak diperlukan konfigurasi grafik terpisah. Layanan bersama menerima tautan dari
setiap konsumen; endpoint eksternal menjadi simpul terpisah dengan status **configured / unknown**
hingga ada bukti runtime yang independen.
Endpoint loopback lokal dapat cocok dengan kontainer bersama di proyek lain pada
daemon yang sama ketika layanan dan port yang dipublikasikan mengidentifikasi tepat satu penyedia.
Alamat loopback jarak jauh tetap berada pada simpul fisiknya; kecocokan yang ambigu tetap menjadi
endpoint terkonfigurasi. Tampilan sistem membatasi peringatan cakupan khusus aplikasi hanya pada
aplikasi yang ditampilkannya, sedangkan tampilan proyek mempertahankan cakupan stack-nya.

Pilih sebuah simpul dan buka **Connections** untuk memeriksa penyedia, konsumen, dan
kunci konfigurasi yang membentuk setiap hubungan. Panah menunjuk dari konsumen ke
penyedia; tautan kepemilikan bertuliskan **Provisioned for**. Tautan dependensi putus-putus menggambarkan
konfigurasi, bukan lalu lintas yang terukur. Userinfo, jalur URL, parameter kueri, hash,
dan kredensial tidak pernah masuk ke respons topologi ini. Definisi yang hilang atau
dukungan backend yang tidak tersedia akan menghasilkan pesan data tidak lengkap, alih-alih
grafik kosong yang tampak lengkap.

Workspace sistem menggabungkan aplikasi dan kontainer daemon ini dengan observasi
stack jarak jauh di seluruh proyek; workspace proyek mempersempit inventaris tersebut. Ini bukan pelacakan paket: koneksi
arbitrer yang hanya dibuat di dalam kode aplikasi tidak disimpulkan, dan konfigurasi
saat ini mungkin berbeda dari proses yang belum dimulai ulang. Kontainer berwarna hijau
mengonfirmasi kesehatan yang dilaporkannya, bukan koneksi setiap konsumen kepadanya.

CLI mengembalikan bukti yang sama:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Jalur konsumen/penyedia menyisakan ruang untuk tautan dan menyusun ulang menjadi satu kolom pada layar
sempit. Memilih sebuah simpul akan menyorot koneksinya; inspektor juga menyediakan
representasi tekstual. Control plane muncul satu kali sebagai workspace sistem,
bukan sebagai proyek aplikasi kosong. Identitas paket membedakannya dari aplikasi
pengguna yang kebetulan bernama `omnitron`.

## Tumpukan teknologi {#tech-stack}

| Lapisan | Pilihan |
| ----- | ------ |
| Framework | React 19 |
| Build | Vite 8 dengan `@vitejs/plugin-react-swc` |
| Routing | `react-router-dom` 7 |
| Komponen UI | `@mui/material` (Emotion), dengan komponen pilihan dari `@omnitron-dev/prism` |
| Klien RPC | `@omnitron-dev/prism/netron` (`createMultiBackendClient`) melalui HTTP + WebSocket |
| Grafik | Prism `Chart` / `useChart` (ApexCharts yang dimuat secara lazy) |
| Graf | `@xyflow/react` v13 (topologi, graf dependensi) |
| State | Store `zustand` di `src/stores/` |
| Pemisahan kode | `React.lazy()` per halaman; xterm dimuat bersama SSH; komponen Prism menggunakan subpath eksplisit |

## Tata letak sistem berkas {#filesystem-layout}

:::filetree{title="webapp/"}
- `index.html`
- `vite.config.ts`
- `package.json`
- `public/` — aset statis yang dikirim apa adanya
- `src/`
  - `main.tsx` — entrypoint
  - `app.tsx` — root <App/>
  - `routes/` — definisi router
  - `layouts/` — ConsoleLayout, AuthLayout
  - `pages/` — bagian Console yang dimuat secara lazy
  - `components/` — blok penyusun UI bersama
  - `hooks/` — React hook kustom
  - `netron/` — klien Netron dan binding layanan daemon bertipe
  - `auth/` — sesi, izin efektif, dan akses halaman
  - `stores/` — store state zustand
  - `assets/` — ikon
  - `utils/`
  - `stubs/` — stub fs/path untuk builtin Node yang ditarik oleh Prism
:::

## Peta rute {#route-map}

Bilah sisi dan palet perintah menggunakan tujuan, izin, dan lima grup tugas yang
sama (**Ruang kerja**, **Pengiriman**, **Observabilitas**, **Infrastruktur**, dan
**Administrasi**). Header menyediakan pemicu berlabel **Perintah** (`Ctrl/Cmd+K`)
dan menu **Akun** yang menampilkan nama pengguna dan peran Anda, pilihan tema
eksplisit (**Terang**, **Gelap**, **Gunakan tema sistem**), **Pintasan keyboard**,
dan **Keluar**. Daemon memeriksa setiap pembacaan atau tindakan saat Console
memanggilnya. Setelah masuk, buka sumber daya berdasarkan ruang kerja dan nama
publiknya. Alamat yang tidak valid atau tidak berizin menampilkan pemberitahuan
tidak tersedia dengan tautan langsung ke halaman arahan pertama yang dapat diakses
tanpa memutar ulang kueri yang ditolak; penanda yang tersimpan memvalidasi izin
dan stack yang ada sebelum bernavigasi.

| Lokasi | Bagian | Contoh URL |
| --- | --- | --- |
| Sistem | Proyek, Node, Pencadangan, Ruang kerja SSH, Berkas, Jejak, Peringatan, Akses, Audit, Sistem, Pengaturan, dan Pemulihan pemilik | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Proyek | Aplikasi dan Stack | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Keduanya | Ikhtisar, Agent Studio, Alur, Rilis, Deployment, Pipeline, Log, Metrik, Topologi, Kontainer, dan Pembuat Dasbor | `/` dan `/projects/reports`, `/flows` dan `/projects/reports/flows`, `/metrics` dan `/projects/reports/metrics?stack=dev` |

Aplikasi proyek lokal terbuka di bagian **Aplikasi** pada proyeknya. Deployment jarak jauh membuka stack yang melaporkannya. Proses mandiri dimiliki oleh pengendali dan dapat diperiksa dari **Ikhtisar** sistem. Izin akun untuk memeriksa proses dan izinnya untuk memulai atau menghentikannya diperiksa secara terpisah.

## Halaman demi halaman {#page-by-page}

### Ikhtisar {#dashboard}

Pilih proyek dan stack untuk melihat aplikasinya, termasuk yang teramati pada node
jarak jauh. Di ruang kerja sistem, inventaris mencakup proses daemon ini, yang
dikelompokkan berdasarkan proyek terdaftar dalam baris **Berdasarkan proyek** yang
dapat diciutkan (menampilkan jumlah masalah per proyek dan total daring, dengan grup
**Proses belum ditetapkan** terpisah) serta tombol alih **Daftar** untuk
membandingkan setiap aplikasi secara berdampingan berdasarkan penggunaan sumber
daya. Kembali dari halaman detail aplikasi memulihkan ruang kerja, baris,
pencarian/filter, mode tampilan, dan grup yang diciutkan.
Ringkasan menghitung aplikasi yang daring dan stack yang berjalan serta
menjumlahkan CPU dan memori residen yang dilaporkan untuk pilihan tersebut.

Baca **Proses** dan **Kesehatan** secara bersamaan. Sebuah aplikasi dapat berstatus
daring sementara pemeriksaan kesehatannya gagal. **Kesehatan tidak diketahui**
berarti pengendali tidak memiliki pengamatan. Kegagalan yang terkonfirmasi dan
aplikasi yang mengalami penurunan performa muncul terlebih dahulu. Gunakan kolom
pencarian aplikasi (**Filter aplikasi**, Escape menghapus isi sambil
mempertahankan fokus) bersama dengan **Perlu perhatian** untuk mempersempit tabel.
Aplikasi yang dihentikan menyembunyikan angka placeholder nol untuk CPU, memori,
waktu aktif, dan mulai ulang; **Distribusi sumber daya** hanya mencakup aplikasi
yang daring. Jika URL memilih stack yang tidak lagi ada di proyek, Ikhtisar
menampilkan peringatan dengan **Lihat semua stack**. **Metrik** juga ditautkan
langsung dari ruang kerja sistem. Dengan akses yang sesuai, nama lokal membuka
aplikasi tersebut dan nama jarak jauh membuka stack yang melaporkannya.

Luaskan **Distribusi sumber daya** untuk membandingkan enam pembacaan CPU atau
memori terbesar dalam pilihan. Mulai Console 0.4.13, judul dan chevron berbagi
satu tombol alih. Pengguna keyboard dapat memfokuskannya dengan Tab dan
mengalihkannya dengan Enter atau Space. Skala mengikuti pembacaan terbesar. CPU
dapat melebihi 100% saat beberapa core sedang digunakan. Pembaruan ulang yang gagal
mengidentifikasi sumbernya dan mempertahankan pembacaan terakhir yang tersedia.
Sebelum pembacaan inventaris pertama berhasil, Console menampilkan galat dan
menawarkan **Coba lagi**. Polling berkala dijeda saat tab tersembunyi.

### Daftar & detail aplikasi {#apps-list--detail}

Buka **Aplikasi** di dalam suatu proyek. Setiap baris mengidentifikasi satu deployment beserta stack, status proses, kesehatan yang teramati, instans, PID, waktu aktif, CPU, dan memorinya. Cari berdasarkan nama aplikasi atau stack, atau saring berdasarkan status proses. Menghapus filter tersebut akan memulihkan inventaris dalam stack yang dipilih.

Untuk aplikasi lokal, **Ikhtisar** menampilkan pengukuran prosesnya, pool proses yang dideklarasikan, status build watch (**Watch nonaktif**, **Watch belum terkonfirmasi**, percobaan build dibandingkan generasi yang diterima, serta **Pembaruan gagal terakhir yang terlihat di sini** setelah pemulihan), dan pemeriksaan kesehatan. **Log** menampilkan entri log dan filter levelnya, terbuka langsung untuk runtime yang dipilih serta mempertahankan filter daftar Anda sebelumnya saat Anda kembali. **Metrik** memuat riwayatnya saat dibuka. Operator dengan izin yang sesuai dapat memulai aplikasi yang dihentikan, memulai ulang atau menghentikan aplikasi yang sedang berjalan, atau menyegarkan pengamatan. Penjaga perintah tertunda bersama dalam satu tab mencakup **Aplikasi**, detail aplikasi, dan **Topologi** (memegang kunci in-flight per handle sehingga klik bersamaan pada satu proses tidak dapat menggandakan perintah, dan mensyaratkan generasi peluncuran baru — bukan hanya perubahan PID — untuk mengonfirmasi **Mulai ulang**); galat tetap terlingkup pada proyek, stack, dan handle tersebut. Jika perintah mengalami batas waktu atau kehilangan pengakuan RPC-nya, Console menyarankan untuk memeriksa proses sebelum mencoba kembali dan menyegarkan inventaris alih-alih melaporkan kegagalan sebagai kepastian. Tindakan siklus hidup jarak jauh merupakan bagian dari stack target.

### Stack {#stacks}

**Stack** menampilkan kartu untuk cakupan saat ini, termasuk status runtime,
aplikasi yang daring dan yang dikonfigurasi, serta jumlah node.

Buka sebuah stack untuk memeriksa runtime-nya. Ringkasan menampilkan kesiapan,
cakupan (termasuk `X/Y nodes observed` saat inventaris aplikasi bersifat parsial),
kesehatan replikasi (menandai `Check replication on N node(s)` saat sebuah node
melaporkan tingkat keparahan atau galat terakhir meskipun dengan antrean saat ini),
serta setiap kegagalan atau masalah pelestarian yang teramati (`Not ready`).
**Runtime** mencantumkan aplikasi dan infrastruktur bersama tombol alih **Detail
proses** yang menjaga kolom PID, waktu aktif, dan instans tunggal tetap diciutkan
hingga diminta. **Rilis & riwayat** memuat bukti peluncuran dan hasil yang
tercatat secara malas (lazy) saat dibuka dan hanya melakukan polling status rilis
saat aktif. **Konfigurasi** menampilkan deklarasi dan kebijakan infrastruktur.
Bagi operator dengan perubahan yang diizinkan, tab ini adalah **Konfigurasi &
tindakan**. Mulai, deploy, dan hentikan menggunakan jalur peninjauan dan otorisasi
normal.

Stack dengan penghentian bertanda tangan yang terkonfirmasi menawarkan **Lanjutkan aplikasi terinstal** kepada operator. Halaman detail menampilkan tanda terima setiap target, aplikasi yang terkonfirmasi, dan alasan kegagalan. Setelah pemulihan parsial atau tanda terima lama, **Tinjau penghentian baru…** membuka inventaris untuk tinjauan baru. Lihat [Lanjutkan aplikasi terinstal](./projects.md#resume-installed-applications).

**Diagnosis**, pada kartu stack atau halaman detailnya, membuka laporan kesiapan
sesuai permintaan. Fitur ini terpisah dari Mulai: fitur ini tidak pernah
menyediakan layanan, memulai aplikasi, menjalankan perintah kesehatan kontainer,
atau menerapkan migrasi. Indikator progres langsung muncul; hasilnya memuat waktu
pengamatan, masing-masing alasan, dan tindakan selanjutnya. **Perlu perhatian**
menyembunyikan pemeriksaan yang terverifikasi. Penyegaran yang gagal mempertahankan
laporan sebelumnya dan menandainya sebagai usang.

Laporan tersebut membedakan antara **Terverifikasi**, **Perubahan terencana**,
**Diblokir**, dan **Belum terverifikasi**. Kontainer PostgreSQL yang belum ada
dapat menjadi pembuatan yang direncanakan; nama yang dimiliki stack lain atau port
yang sudah terpakai merupakan penghalang. Image yang hilang memerlukan pull;
volume bernama yang hilang akan dimulai dalam keadaan kosong. Bind mount yang hilang
memblokir proses mulai alih-alih diperlakukan sebagai direktori konfigurasi kosong
yang dapat digunakan.

Diagnosis baca-saja menggunakan deklarasi bootstrap tersimpan dan konfigurasi
aplikasi statis saat ini. Deklarasi yang hilang atau berubah tetap belum
terverifikasi. Administrator dapat menggunakan **Segarkan deklarasi…**, yang secara
eksplisit mengimpor kode proyek tepercaya dalam proses terisolasi, lalu mengulangi
diagnosis. Ini adalah izin yang terpisah dari izin untuk melihat laporan.

Implementasi pertama memeriksa prasyarat Docker lokal. Untuk stack jarak jauh,
pemeriksaan memvalidasi konfigurasi dan penempatan tetapi secara eksplisit
membiarkan prasyarat host target tetap belum terverifikasi; pemeriksaan ini tidak
pernah menggunakan Docker workstation ini sebagai bukti untuk node jarak jauh.
Gunakan diagnostik Node dan `omnitron infra inspect project/stack` untuk bukti
pelengkap RPC dan layanan host. Kredensial basis data, skema, migrasi, dan
keberhasilan startup aplikasi tetap berada di luar pemeriksaan ini.

Rasio stack dan aplikasi masing-masing berarti **berjalan / terkonfigurasi** dan
**deployment daring / terkonfigurasi**. Proyek dengan satu stack jarak jauh yang
berjalan dan satu stack lokal yang dihentikan menampilkan `1/2 stacks`, dan enam
aplikasi yang dideklarasikan di kedua stack menampilkan `6/12 apps`. Memilih
hanya stack lokal menghasilkan `0/1` dan `0/6`. Footer dan dasbor membaca stack
dan aplikasi dari respons inventaris yang sama; jawaban yang terlambat tidak dapat
menggantikan penghitung ruang kerja lain. Pengamatan yang gagal mempertahankan
jumlahnya dengan penanda usang. Menu ruang kerja menampilkan total stack
terkonfigurasi untuk proyek yang tidak aktif alih-alih menyajikan status yang tidak
teramati seolah-olah aktif secara langsung.

Kartu rilis stack lokal melabeli pilihan persistennya sebagai **Rilis untuk mulai
berikutnya**. Buka **Deploy rilis…** untuk memeriksa sebuah rilis. **Siapkan rilis**
memverifikasi berkasnya sebelum jendela pemeliharaan. Jika deklarasi kandidat hilang
atau usang, administrator dapat memilih **Perbarui deklarasi…** untuk rilis dan
stack tersebut. Dialog memeriksa penerimaan kembali setelah pengambilan. **Periksa
stack** membuka target saat prosesnya yang berjalan saat ini harus dihentikan.
Setelah penghentian terkonfirmasi, **Deploy** menjalankan kode yang dipilih. Untuk
mencegah mulai ganda atau percobaan ulang yang tidak disengaja saat proses mulai
sedang berlangsung, dialog deployment rilis menggabungkan ref pengiriman sinkron
dengan penanda `sessionStorage` per tab dan per operator (`omnitron.submitted.*`)
serta menampilkan penghitung waktu berjalan langsung (`role="timer"` dengan
`aria-live="off"`, mengumumkan tahap yang belum pasti melalui `aria-valuetext`).
Saat proses mulai mengembalikan `outcome.state === 'unconfirmed'`, dialog mencatat
`DeploymentObservation` yang terikat pada `review.digest` 64-heksa, `nodeId`,
`releaseId`, `rollbackRelease`, `recoveryRunId`, dan `manifestSha256`, melakukan
polling status stack setiap 5 detik, dan menawarkan **Periksa status peluncuran**
untuk memverifikasi stack yang berjalan tanpa mengirim ulang perintah mulai. Commit
probe pemulihan pasca-tulis menerima Git OID huruf kecil lengkap (SHA-1 40
karakter atau SHA-256 64 karakter), dan baik **Filter stack** di header maupun
input pemulihan menggunakan tinggi dan jarak berskala `rem` sehingga label tetap
tidak terpotong pada ukuran teks peramban 200%. **Gunakan pohon kerja…** muncul
pada stack lokal yang dihentikan yang mengizinkan peluncuran dari sumber. Tindakan
ini memulai stack dari direktori terdaftarnya dan mengubah pilihan untuk mulai
ulang di masa mendatang.

Di **Tinjau penghentian…**, aktifkan **Pertahankan infrastruktur** untuk hanya
menghentikan aplikasi. Konfirmasinya berubah menjadi **Hentikan aplikasi**, dan
inventaris melabeli sumber daya yang dipertahankan sebagai **Kontainer
dipertahankan**. Saat opsi tersebut nonaktif, **Hentikan stack** menghapus
**Kontainer yang akan dihapus** yang tercantum setelah aplikasi keluar. Mengganti
mode akan membuang tinjauan sebelumnya dan memperoleh digest baru; konfirmasi tetap
dinonaktifkan selama tinjauan pengganti sedang dimuat, tidak lengkap, atau tidak
didukung oleh pengendali. Pemirsa dapat memeriksa inventaris yang sama tetapi tidak
dapat menjalankan kedua jenis penghentian tersebut. Kontainer yang dipertahankan
tetap terlihat dalam diagnostik runtime meskipun status aplikasi adalah
**Dihentikan**. Tidak ada mode yang menghapus rilis yang dipilih, dan keduanya
menonaktifkan kelanjutan aplikasi otomatis hingga ada perintah mulai yang eksplisit.

ID yang dipilih adalah niat peluncuran. Kesehatan aplikasi saat ini dan setiap
bukti rilis dari pemilik menggambarkan eksekusi aktual. Catatan transfer atau ID
yang dipilih saja tidak dapat memastikan bahwa setiap proses yang berjalan memuat
rilis tersebut. Lihat [Sematkan stack lokal](./releases.md#pin-a-local-stack) untuk
batas CLI dan pemulihan data.

### Log {#logs}

Penampil global mencakup log aplikasi lokal maupun yang direplikasi. Pilih satu handle aplikasi yang tepat dan, secara opsional, node jarak jauh yang terdaftar. Default-nya tetap log daemon; memilih **All Apps** akan menghapus filter aplikasi tersebut.

**Nodes → Diagnostics → Running on this node → Logs** membawa baik aplikasi maupun node registri ke `/logs?app=…&node=…`. Ini berfungsi untuk aplikasi yang proyek produksinya tidak terdaftar di mesin lokal. Diagnostik yang sama menampilkan status kesehatan (health verdict) serta pemeriksaan individual masing-masing aplikasi secara terpisah dari status prosesnya: proses yang online tetap dapat memiliki antrean email yang tidak sehat.

Diagnostik melaporkan transpor RPC, autentikasi, kesegaran heartbeat, dan waktu percobaan ulang secara terpisah dari backlog replikasi dan konfirmasi (acknowledgement). Kegagalan baca mempertahankan penyebabnya alih-alih tampil sebagai antrean kosong atau node yang belum diperiksa. Perbaikan historis menampilkan jumlah terverifikasi/dipulihkan secara terpisah; jurnal rekonsiliasi yang tidak dapat dibaca tetap menjadi peringatan. Interpretasi yang sama tersedia melalui `omnitron node check <id>`; lihat [diagnostik operasional](./diagnostics.md#rpc-connection-and-replication).

Diagnostik memisahkan saluran replikasi dari relay telemetri opsional. Setiap node yang diperbarui mengekspos observasi relay-nya: controller dapat melaporkan agregator basis data lokal; worker secara eksplisit melaporkan **not applicable** dan mengarah ke replikasi tahan lama (durable replication). Endpoint yang hilang pada backend lama tetap berstatus **unavailable**, begitu juga kesalahan autentikasi dan konektivitas. CLI dan Console menginterpretasikan kontrak yang sama; ketiadaan data tidak pernah dianggap sebagai pembacaan sehat atau tanpa kehilangan data yang dibuat-buat.

Mode langsung (Live) melakukan polling terhadap `OmnitronLogs.streamLogs`; rentang waktu dan halaman yang lebih lama menggunakan `queryLogs`. Keduanya menerapkan filter node, aplikasi, level, dan label yang sama. Paginasi riwayat membekukan batas `from` dan `to` sekaligus membaca ulang baris batas di setiap halaman; jika riwayat bergeser di bawah kursor, Console akan meminta Anda menyegarkan halaman alih-alih melewatkan atau menggandakan entri. Menghapus filter tetap mempertahankan parameter URL proyek dan stack yang dipilih. Pencarian aplikasi, node, dan pesan tetap terlihat. **Filters** membuka label, level, rentang waktu, dan perintah CLI yang dapat disalin; angkanya menampilkan jumlah grup filter lanjutan yang aktif meskipun panel sedang diciutkan. Menciutkan panel ini tidak mereset kueri. Pesan menempati baris terpisah di layar sempit dan dapat diperluas dengan Enter, Space, atau penunjuk, termasuk entri tanpa metadata terstruktur. Warna teks dan tingkat keparahan mengikuti tema terang atau gelap yang aktif.
Pencarian mencocokkan teks pesan secara literal dalam rekaman yang tersimpan. Filter level mencocokkan setiap level yang dipilih secara persis pada tampilan langsung maupun historis. Pilih `unknown` untuk menemukan pesan yang sumbernya tidak menyertakan tingkat keparahan yang dikenali. Untuk pilihan yang sama pada node jarak jauh, gunakan `omnitron logs <app> --node <node> --level unknown`. Filter CLI berperingkat seperti `--level warn` juga menyertakan tingkat keparahan yang lebih tinggi. Perluas baris untuk memeriksa node sumbernya, metadata terstruktur, dan—bila `traceId` tersedia—langsung melompat ke trace terdistribusi tersebut di **Traces** tanpa kehilangan filter log Anda.

Kontrol salin menyediakan `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` untuk cakupan aplikasi/node yang dipilih. Filter pencarian, level, dan waktu tidak disertakan dalam perintah dasar tersebut; opsi CLI `--grep` adalah ekspresi reguler. Gunakan **Clear filters** untuk menghapus filter log yang aktif tanpa kehilangan workspace yang dipilih.

Administrator yang perannya mencakup `OmnitronTelemetry.previewReset` dan `OmnitronTelemetry.resetHistory` juga akan melihat **Reset history** di **Logs**. Konfirmasinya menggunakan `ReviewDialog` milik Prism dengan frasa konfirmasi yang diketik (`RESET LOGS` atau `RESET BOTH`) dan menawarkan **Check audit record** jika balasan konfirmasi hilang, sesuai dengan [`omnitron telemetry reset`](./cli.md#telemetry-reset).

### Metrik {#metrics}

**Metrics** menggunakan grafik Prism untuk CPU dan memori residen, dengan jendela waktu 5 menit, 15 menit, dan 1 jam. Bucket masing-masing berupa rata-rata 10 detik, 30 detik, dan 1 menit. Label waktu menggunakan zona waktu lokal browser; nilai byte menggunakan unit biner (KiB, MiB, GiB). CPU tidak dibatasi pada 100%.

Di workspace sistem, kartu-kartu merangkum proses milik controller. Di dalam proyek, kartu-kartu tersebut menghitung aplikasi pada stack yang dipilih, menggunakan inventaris yang sama dengan **Applications**. Riwayat mempertahankan identitas metrik, aplikasi, dan node pelapor. Alias stack jarak jauh diselesaikan dari deployment stack dan registri node; nama aplikasi yang cocok pada mesin lain tidak disertakan. Total aplikasi adalah default; baris proses anak bersifat opsional (opt-in) dan tidak boleh ditambahkan ke total induk.

- Pilih chip seri dengan penunjuk atau papan ketik untuk menyembunyikan/menampilkannya, lalu bandingkan sumber CPU dan memori berlabel secara langsung (termasuk pembacaan ringkas yang aksesibel pada viewport seluler).
- **Data** membuka tabel yang dapat digulir dengan papan ketik berisi nilai terbaru, rata-rata, puncak, jumlah sampel, dan waktu sampel terakhir. Rata-rata dan puncak menggambarkan bucket yang dikembalikan, bukan nilai ekstrem tingkat peristiwa mentah.
- Bucket yang hilang akan memutus garis grafik. Jendela kosong dan kueri yang gagal memiliki status yang berbeda; penyegaran yang gagal mempertahankan grafik sebelumnya beserta peringatan yang terlihat. Diagnostik penyimpanan juga memisahkan pembatasan arsip yang disengaja saat disk mengalami tekanan (`sampledOut`, ditampilkan dalam detail status tanpa peringatan) dari kehilangan akibat luapan buffer (`droppedSamples`).
- **Live** mengontrol polling 10 detik. Penyegaran manual tetap tersedia. Mengubah cakupan atau jendela waktu akan memuat pilihan tersebut satu kali meskipun Live sedang dijeda.
- Ingesti log secara eksplisit berlaku di seluruh daemon. Panel **Log store** opsional menampilkan jumlah kumulatif untuk semua proyek, terlepas dari jendela waktu yang dipilih. Pemindaian penyimpanannya hanya berjalan saat panel diperluas, paling banyak satu kali per menit secara otomatis.
- Administrator dengan `OmnitronTelemetry.previewReset` dan `OmnitronTelemetry.resetHistory` dapat membuka **Reset history** dari **Metrics** untuk meninjau pratinjau dan memotong riwayat metrik controller (`RESET METRICS` atau `RESET BOTH` di `ReviewDialog`), dengan **Check audit record** tersedia jika responsnya tidak diketahui.

Gunakan [Dashboard Builder](#dashboard-builder) di salah satu workspace untuk menyusun panel. **Metrics** dan **Dashboard Builder** berbagi satu pembaca riwayat yang sama, sehingga mengubah rentang waktu tidak mengambil ulang inventaris proses, jumlah log, atau status penyimpanan.

### Topologi {#topology}

Tindakan **Workspace** membuka [editor target](./topology.md): draf berversi, validasi penempatan, panel **Replica capacity** (dengan **Add replicas to draft** saat `capacity` stack dideklarasikan), bukti koneksi, dan penerimaan yang ditinjau. Target yang diterima terpisah dari konfigurasi deployment dan restart; migrasi runtime tidak dijalankan oleh editor.

`/topology` adalah diagram deployment yang dibangun dari `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status`, dan `OmnitronInfra.listContainers`. Diagram ini menampilkan mesin, aplikasi, layanan yang disediakan, serta gateway dari stack yang dipilih. Garis penghubung (edge) merepresentasikan kepemilikan/ketergantungan layanan yang dideklarasikan, bukan lalu lintas jaringan yang diamati. Pembacaan yang tidak lengkap diberi label secara eksplisit.

Grafik terbuka pada skala yang mudah dibaca (100% jika satu kartu muat), alih-alih mengecilkan seluruh deployment ke dalam jendela. Kartu Prism yang ringkas menampilkan nama, status, dan pembacaan utama; daftar proses, pengidentifikasi image, dan konfigurasi lengkap tetap berada di inspektor. Grafik ketergantungan menggunakan jalur konsumen/penyedia dengan jalur perutean yang jelas; pada layar sempit tampilannya menjadi satu kolom. Grafik tanpa bukti ketergantungan menggunakan kisi ringkas. Inspektor Connections menjelaskan bukti untuk setiap tautan.

Bilah alat menyediakan pencarian node, tampilan grafik dan daftar, zoom, kunci penempatan, layar penuh, dan penyegaran. **Fit graph** menampilkan setiap node. Klik persentase untuk kembali ke skala yang mudah dibaca. Seret kanvas untuk menggeser, cubit untuk memperbesar/memperkecil, atau tahan Ctrl/Command sambil menggulir untuk zoom. Saat kanvas memiliki fokus, tombol panah menggeser tampilan, `+` dan `-` mengatur zoom, `0` menyesuaikan seluruh grafik, dan `1` memulihkan tampilan yang mudah dibaca. Minimap memiliki ruang inset di sekitar viewport-nya dan muncul saat kanvas memiliki ruang yang cukup, termasuk saat inspektor terbuka.

Seret kartu untuk memindahkannya. Kartu yang sedang fokus dapat digerakkan dengan tombol panah. Tahan Shift untuk menggerakkannya lebih jauh. **Lock node positions** mencegah pergeseran yang tidak disengaja. Penempatan bertahan melewati polling dan muat ulang di browser ini untuk proyek dan stack yang dipilih. **Arrange nodes** menghapus penempatan tersebut dan memulihkan tata letak responsif. Mencari atau memilih node akan membawanya ke tampilan pada skala yang mudah dibaca. Memindahkan kartu hanya mengubah posisinya di peta.

Tautan yang dideklarasikan menggunakan port yang berbeda dan berbelok mengelilingi kartu yang menghalangi. Ketergantungan bersama menggunakan jalur terpisah. Koneksi antar kartu dalam kolom yang sama memanfaatkan ruang kosong di sampingnya. Kanvas lebar menempatkan grup deployment berdampingan. Layar sempit menampilkan satu kolom. Pilih sebuah node untuk menyorot tautan langsungnya atau pilih **Focus links** untuk mengisolasinya. Buka **Connections** untuk melihat bukti yang tercatat. Jika sebuah kartu menghalangi rute, hubungannya tetap tersedia di daftar ini.

Memilih sebuah node membuka inspektor di samping grafik pada jendela lebar dan modal sheet pada jendela sempit. Tab Prism menyediakan ringkasan, koneksi, konfigurasi, metrik, dan log yang tersedia. Riwayat CPU/memori untuk aplikasi lokal berasal dari layanan metrik, bukan dari sampel yang dibuat-buat saat laci terbuka. Pembacaan diperbarui bersama polling; mengubah cakupan akan menghapus pilihan lama. Kapasitas host yang tidak diketahui tidak dirender sebagai gauge. Kontrol siklus hidup lokal mengikuti izin Console; aplikasi jarak jauh tetap dikelola melalui stack pemiliknya.

### Kontainer {#containers}

`/containers` di workspace Omnitron menampilkan inventaris Docker milik controller ini, termasuk kontainer control-plane dan kontainer yang belum ditetapkan. Di dalam proyek, **All stacks** menampilkan kontainer lokal milik proyek tersebut dan tautan ke stack jarak jauhnya. Memilih stack lokal mempersempit tabel ke label kepemilikannya yang terdaftar. **Local total** menghitung jumlah baris dalam cakupan tersebut.

Memilih stack jarak jauh atau klaster menampilkan infrastruktur hanya-baca yang dikelompokkan berdasarkan node, dengan observasi yang sama seperti halaman detail stack. Setiap baris yang tersedia menampilkan layanan dan kontainer, beserta port, siklus hidup, kesehatan, dan penyiapan yang dilaporkan. Sebuah node dapat melaporkan inventaris kosong. Inventaris yang tidak tersedia menampilkan cakupannya dan alasan apa pun yang dilaporkan. Perluas **Configured services** untuk memeriksa deklarasi yang status runtime-nya belum teramati.

Akses langsung memuat lokasi stack yang belum ada melalui store proyek bersama. Lokasi yang tidak diketahui menampilkan status memuat; pembacaan yang gagal menjelaskan kegagalannya dan menawarkan Retry. Halaman ini tidak pernah memperlakukan metadata stack yang tidak tersedia sebagai bukti bahwa tidak ada stack jarak jauh. Bilah status menangani penyegaran berkelanjutan, dan pembaca bersamaan berbagi satu permintaan yang sama.

Inventaris menampilkan status yang teramati, image, kesehatan, port yang dipublikasikan, dan cakupan. **Not reported** tidak menandakan status sehat, dan **Not ready** memeriksa probe kontainer native terbaru (`probeIssue`) secara terpisah dari status kesehatan Docker agregat. Buka **Check space** untuk memeriksa margin volume host, batas tulis MinIO (dengan penjaga snapshot kedaluwarsa agar estimasi usang tidak dapat digunakan kembali), serta reservasi batch penyimpanan yang aktif atau dijeda. Periksa log dari sebuah baris. Memulai, menghentikan, menghapus, dan memuat log mengikat setiap mutasi ke ID Docker yang tepat dari kontainer yang ditinjau (`expectedContainerId`), menampilkan progres pada kontainer yang terdampak, merekonsiliasi balasan yang belum terkonfirmasi di antara penyegaran, serta mencegah tindakan duplikat bersamaan sehingga klik yang usang tidak dapat memengaruhi kontainer yang baru dibuat ulang. Setelah permintaan siklus hidup, Console menyegarkan inventaris yang teramati sebelum mengaktifkan tindakan lain. Timeout atau RPC yang terputus berarti konfirmasi (acknowledgement) tidak tersedia: operasi mungkin sudah selesai. Console menampilkan ketidakpastian tersebut dan tidak pernah mengulang mutasi secara otomatis. Jika penyegaran juga gagal, tabel mempertahankan inventaris terakhir dengan kesalahan baca terpisah; periksa status saat ini sebelum mencoba lagi. Kegagalan lain mempertahankan alasan yang dilaporkan. Tindakan siklus hidup tetap mematuhi peran dan kepemilikan. Indikator **Read only** menjelaskan pembatasan klaster atau platform; arahkan fokus ke indikator tersebut untuk memeriksa alasannya.

### Deployment {#deployments}

Buka **Deployments** di workspace sistem untuk melihat transfer dan start yang tercatat di seluruh proyek. Pilih proyek atau stack untuk mempersempit tabel. Stack yang tercatat dengan pemilik yang diketahui akan tertaut ke stack proyek tersebut. Buka **Stacks** untuk memeriksa keadaannya saat ini, **Releases** untuk memilih build, atau **Audit** untuk riwayat peristiwa lengkap.

Tabel default menampilkan start terbaru yang tercatat per stack, termasuk sumber, aktor, dan rilisnya jika tercatat. Hal ini tidak membuktikan apa yang sedang berjalan saat ini. Tabel aplikasi legacy yang terpisah menyimpan catatan lama, yang label versi yang diminta serta status keberhasilannya tidak menetapkan sebuah deployment artefak. Jalur mutasi lamanya dinonaktifkan baik di RPC maupun Console; gunakan alur kerja rilis/stack untuk melakukan deployment atau kembali ke rilis sebelumnya.

Observasi transfer mengikuti proyek dan stack yang dipilih, termasuk konfigurasi yang diimpor. Setiap baris menampilkan node, aplikasi, fase terakhir, dan pesan diagnostik. **Transfer details** menampilkan ID operasi, waktu observasi, dan ID rilis apa pun yang ada. Observasi yang usang atau terhenti menunjukkan bahwa penyelesaiannya tidak diketahui. Controller versi lebih lama dapat mengembalikan observasi tanpa atribusi, yang memiliki daftar terpisah yang dapat diperluas. Halaman ini hanya meminta tampilan yang diizinkan untuk pengguna saat ini. CLI mengekspos observasi yang sama melalui `omnitron stack progress`.

### Peringatan {#alerts}

Buka **Alerts** di navigasi global untuk melihat peringatan di seluruh workspace. Saat bilah status menampilkan jumlah peringatan yang terpicu, pilih bagian tersebut untuk langsung menuju ke **Active Alerts** di `/alerts#firing`. Ini juga berfungsi dari workspace proyek. Tautan bilah status memerlukan izin untuk membaca ringkasan peringatan, peringatan aktif, dan aturan.

Notifikasi desktop dan suara menggunakan izin baca peringatan aktif. Pembacaan pertama yang berhasil mencatat peringatan apa saja yang sudah terpicu. Peringatan berikutnya pada atau di atas tingkat keparahan yang dipilih di **Settings** dapat memberi tahu Anda dari halaman mana pun, termasuk tab latar belakang. Mencabut akses atau keluar akan membuang pembacaan yang tertunda. Sesi yang baru diberi otorisasi dimulai dengan daftar peringatan aktifnya sendiri.

Daftar aktif menampilkan hingga 100 peringatan terbaru yang terpicu, beserta tingkat keparahan, pesan, dan waktu terpicunya. Peringatan yang telah dikonfirmasi (*acknowledged*) tetap berada di daftar hingga terselesaikan. Jika peringatan selesai sebelum Anda membuka tautan, bagian tersebut menunjukkan bahwa tidak ada peringatan aktif. Mengonfirmasi peringatan dan mengedit aturannya masing-masing memerlukan izin yang sesuai; pembaruan dan penghapusan aturan mengirimkan `expectedRevision` optimistik sehingga pengeditan bersamaan gagal dengan bersih alih-alih saling menimpa secara diam-diam.

Drawer **Notifications** terpadu (dibangun dengan `NotificationCenter` milik Prism) menggabungkan notifikasi peringatan dan alur dalam satu umpan serta menyinkronkan tanda terima baca (*read receipts*) privat per akun di seluruh tab melalui `OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead`, dan event push `daemon.inbox_changed`. Dialog tinjauan menggunakan `ReviewDialog` milik Prism sehingga judul dan tindakan konfirmasi tetap terlihat saat menggulir inventaris yang panjang.

### Pipeline {#pipelines}

Buka **Pipelines** untuk mengedit definisi dan **Runs** untuk memeriksa langkah-langkah dari eksekusi (*run*) yang tercatat. Workspace yang dipilih memfilter definisi berdasarkan targetnya saat ini dan eksekusi berdasarkan target yang disimpan saat admisi; Anda dapat mencari eksekusi secara langsung serta memeriksa nama otomasi asli setiap eksekusi bersama cakupan targetnya. Definisi dengan target di beberapa stack akan muncul di setiap workspace yang cocok. Tanda terima legacy yang hanya memiliki proyek muncul di bawah **All stacks** untuk proyek tersebut. Pembacaan yang gagal pada halaman berikutnya mempertahankan `page` saat ini di `AdminDataTable` sehingga **Previous page** tetap dapat dijangkau.

**Cancel run** menampilkan pemberitahuan pra-pembatalan yang mengingatkan operator bahwa proses jarak jauh dapat terus berjalan setelah pembatalan dan pembatalan tidak membatalkan perubahan jarak jauh. Jika balasan RPC pembatalan hilang atau gagal, Console menyegarkan ID eksekusi dan pipeline asli (tanpa pernah mencoba ulang pembatalan secara otomatis) dan menampilkan status yang teramati atau ketidaktersediaan bersama peringatan untuk memeriksa pekerjaan jarak jauh di node. Baik baris riwayat eksekusi (bahkan tanpa akses detail) maupun detail eksekusi menampilkan peringatan pemeriksaan pekerjaan jarak jauh untuk eksekusi berstatus `cancelling`, `cancelled`, dan `interrupted`. Eksekusi dengan langkah mana pun yang melaporkan `remoteOutcome === 'unconfirmed'` turun ke status peringatan, menahan tanda terima konfirmasi build dan deployment (menampilkan **Unconfirmed** di aktivitas deployment), mengecualikan langkah build yang belum terkonfirmasi dari langkah build terakhir yang selesai, dan memberi label hasil langkah (`· Script exited`, `· Remote command exited`, atau `· Remote command unconfirmed`). Dari eksekusi yang terhenti, gunakan **Inspect remote receipts** untuk memeriksa target atau **Continue remaining steps** untuk melanjutkan pekerjaan yang telah ditinjau. Menutup drawer detail eksekusi akan mengembalikan fokus keyboard ke viewport tabel riwayat eksekusi (atau kolom pencarian) saat polling latar belakang menghapus eksekusi dari filter aktif, dan melewati animasi geser di bawah `prefers-reduced-motion: reduce`.

### Trace {#traces}

`/traces` adalah penampil trace terdistribusi cakupan sistem yang didukung oleh `OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace`, dan `OmnitronTraces.getServiceMap`. Bernavigasi dari `traceId` entri log akan membuka dan memuat trace yang cocok secara langsung dalam satu kueri sambil mempertahankan konteks navigasi. Daftar trace melakukan polling `queryTraces` setiap 15 detik (berhenti sementara saat dialog detail trace terbuka, dengan penyegaran manual melalui tombol toolbar atau `R`).

Filter daftar trace terbaru (hingga 50 trace yang cocok, dipaginasi 10 baris per halaman melalui `AdminDataTable`) berdasarkan **Service**, **Operation**, dan **Min duration (ms)**, atau reset semua filter dalam satu klik. Memilih baris trace akan membuka dialog modal **Trace details** yang merender **`TraceTimeline`**, menampilkan layanan setiap span, operasi, bilah linimasa relatif, durasi, serta chip status `ok` / `error`. Di atas daftar, **Service map** secara default diciutkan di balik tombol toggle-nya; saat diperluas, bagian ini menjalankan polling `getServiceMap` sendiri setiap 15 detik dan mentabulasikan jumlah panggilan sumber-ke-target, latensi rata-rata, dan persentase error (disorot setiap kali `row.errorRate > 0`).

### Node {#nodes}

`/nodes` — inventaris node fleet. Per node:
- Status, hostname, timestamp terakhir terlihat.
- Bilah uptime (90 hari segmen hijau/kuning/merah — didukung oleh `getUptimeBar`).
- Waktu pemeriksaan kesehatan (*health-check*) terbaru yang tercatat diperbarui bersama status node, secara independen dari agregasi historis yang lebih lambat. Pembacaan riwayat yang tidak tersedia mempertahankan bukti terakhir dan menampilkan peringatan.
- Uji konektivitas SSH.
- Tindakan per node: drain, hapus, edit.
- Mengedit host, port SSH, pengguna, atau metode autentikasi node akan menghapus draf kredensial SSH yang telah dimasukkan dan memblokir **Save** hingga kunci yang terdaftar atau kata sandi dipilih secara eksplisit untuk tujuan baru; kunci yang ditemukan tidak pernah dipilih secara otomatis. Mengubah nama node tetap mempertahankan kredensial tersimpannya. Mengganti kunci terenkripsi memerlukan passphrase baru atau mencentang opsi secara eksplisit untuk menghapus passphrase tersimpan. Kehilangan akses penemuan kunci hanya menghapus kolom kunci dan passphrase.
- **Diagnose** melaporkan partisipasi klaster, aplikasi node yang tidak sehat (menganggap kedaluwarsa pemeriksaan kesiapan yang usang alih-alih menyajikan hasil lolos lama sebagai kondisi saat ini), dan operasi penerima yang diiklankan oleh backend tersebut; filter node yang tidak sehat tetap mempertahankan fokus saat menyelidiki diagnostik terlingkup. Bukti partisipasi yang hilang dari daemon versi lebih lama ditampilkan sebagai tidak diketahui.

- **Install Omnitron** (`InitialInstallDialog`, `OmnitronNodes.installInitialNode` / `getInitialNodeInstall`): ditampilkan kepada pengguna `admin` pada node Linux x86-64 non-lokal yang terputus tanpa Omnitron aktif (beralih ke **Installation status** saat permintaan sedang berjalan). Membuka dialog akan membaca catatan `InitialNodeInstall` yang ada di controller secara pasif tanpa memutasi apa pun; mengonfirmasi **Install** hanya mengirimkan `nodeId` terdaftar dan ID permintaan UUIDv4 yang dibuat klien (tidak pernah mengirim path, perintah, akun, atau URL) dan tidak menginstal aplikasi apa pun. Controller memilih distribusi Linux x64 `v24.10.0` terpublikasi dari commit bersihnya sendiri (`xec publish-initial-runtime`), memeriksa paket/akun/disk/systemd, menginstal serta memverifikasi `Owner PID`, `Guardian PID`, dan `Backend PID` beserta pembaruan terkelola, serta mengaktifkan startup saat boot. Dialog melacak permintaan aktif di `sessionStorage` per tab (memerlukan konteks aman), melakukan polling setiap 2 detik di seluruh fase (`inspecting` → `preparing` → `transferring` → `installing` → `registering` → `starting` → `verifying` → `ready` / `blocked`), hanya menawarkan **Retry** pada penolakan pra-persiapan dengan `retryable: true`, menyimpan bagian **Installation details** yang dapat diciutkan (`Node`, `Request`, `Commit`, `Artifact SHA-256`, `Updated`), mempertahankan instalasi aktif saat ditutup (membuka ulang akan membaca catatan controller asli), menyediakan **Check status** saat ada peringatan/pemblokiran, dan menyegarkan direktori node secara otomatis setelah selesai.

Di **Nodes → Managed backend updates**, seorang administrator memilih build dan urutan server. **Stage from controller catalog** mendistribusikan runtime tersegel yang cocok ke setiap server. Persiapan langsung mengembalikan tautan dan menampilkan progres kualifikasi, pengatur waktu berjalan (*live elapsed timer*), chip **Current at preflight**, dan `preflightSelectionRevision` di bawah **Owner and rollback details**. Tinjau kandidat, pemilik, dan target rollback setiap server sebelum memilih **Apply reviewed plan**. Tata letak sempit membungkus chip status rollout dan target yang panjang (`multilineChipSx`), menempatkan **Check status** sebelum **Latest rollout**, dan memarkir fokus keyboard pada judul **Managed backend updates** sebelum **Apply reviewed plan** atau **Reconcile node status** dinonaktifkan atau menghilang saat dikirim (mencegah tombol Enter yang ditahan mengaktifkan kontrol di sebelahnya). Parameter URL `?rollout=` yang berulang atau kosong ditolak dengan reset **Latest rollout**; penjaga `sessionStorage` per tab + *in-flight* memblokir klik plan/apply duplikat saat melakukan rekonsiliasi, membuang tanda terima yang usang atau regresif (`discardSuperseded`), menawarkan kontrol **Check status** dan **Follow request**, serta menyegarkan tabel node secara otomatis setelah rollout mencapai status terminal. Viewer dapat membuka ulang tanda terima untuk melihat apa yang telah selesai dan di mana eksekusi berhenti. Lihat [handoff fleet](./backend-handoff.md#upgrade-a-fleet-of-managed-backends) untuk staging artefak, perintah CLI, dan pemulihan.

### Pencadangan {#backups}

Buka **Infrastructure → Backups** (`/backups`, cakupan sistem) untuk memeriksa cakupan pencadangan, catatan arsip, dan tanda terima operasi tanpa menjalankan mutasi. Halaman ini memerlukan setidaknya salah satu dari `OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups`, atau `OmnitronBackups.listOperations`. Baik **Backups** (`/backups?tab=archives|operations`) maupun **Settings** (`/settings?tab=sessions|security|notifications`) mendukung URL `?tab=` yang dapat di-bookmark, riwayat Back/Forward browser, serta fallback yang memperhatikan izin; **Settings** memuat sesi aktif sesuai permintaan. Setiap tab dimuat secara independen saat dibuka dengan tombol **Refresh** manual dan menyembunyikan baris sebelumnya jika pembacaan gagal:

- **Coverage** (`getBackupStatus`): peringatan jeda admisi atau operasi yang belum terkonfirmasi, jadwal yang dikonfigurasi (eksekusi berikutnya, hasil pass terakhir, kegagalan, jumlah yang dilewati dan dikecualikan), pengecualian terjadwal, serta cakupan per stack.
- **Archives** (`listBackups`): tabel yang dapat dicari berdasarkan origin, database, bucket, atau ID arsip dengan tanggal UTC dan ukuran, yang secara eksplisit mencatat origin lama yang tidak tercatat dan cakupan isi objek.
- **Operations** (`listOperations`): tanda terima pencadangan/pemulihan yang tertunda dan telah ditinjau, termasuk ID operasi dan status `Reviewed · outcome still unknown`.

Catatan arsip dan nama jadwal yang ditampilkan berasal dari indeks pengontrol; keduanya tidak memverifikasi keterjangkauan tujuan maupun membuktikan kesiapan pemulihan. Gunakan [`omnitron backup`](./cli.md#backups) untuk mutasi dan pemulihan operasional.

### Proyek {#projects}

`/projects` adalah registri proyek bercakupan sistem yang diperbarui setiap 15 detik selama tab terlihat dan dicerminkan oleh pengalih ruang kerja di header. Cari proyek terdaftar berdasarkan nama atau jalur; setiap kartu menampilkan nama tampilan proyek dan pengidentifikasi registri, jumlah stack aktif dibandingkan total stack terdaftar (memisahkan sumber konfigurasi utama dan yang diimpor), jalur direktori absolut, stack yang diaktifkan, dan usia pendaftaran; memilih kartu tersebut akan membuka ruang kerja proyek bersangkutan. Pengeditan pendaftaran melindungi dari peninjauan usang ketika metadata proyek berubah secara bersamaan.

Tindakan yang tersedia mengikuti izin `OmnitronProject`:

- **Create project** (`reviewProjectCreation` dan `createProject`) — membuat kerangka proyek awal yang telah ditinjau.
- **Add existing project** (`addProject`) — mendaftarkan direktori repositori yang sudah ada yang berisi konfigurasi Omnitron (setelah melihat pratinjaunya dengan `omnitron init --existing --check`).
- **Import stacks** (`importConfiguration`) — melampirkan konfigurasi stack subdirektori ke dalam proyek yang dipilih.
- **Project settings** (`updateProject`) — memperbarui jalur repositori terdaftar dan mencantumkan konfigurasi stack yang terlampir.
- **Remove registration** (`removeProject`) — menghapus pendaftaran proyek tanpa menghapus file atau resource yang dipertahankan di disk, serta menampilkan alasan pemblokiran (termasuk `runningStacks > 0`) ketika penghapusan diblokir.

### Sistem {#system}

Buka `/system` untuk memeriksa host yang menjalankan daemon. **Host** memilih daemon yang terhubung atau node mesh terdaftar apabila peran Anda mengizinkan pembacaan jarak jauh. Node yang dipilih dan tab detail tercantum di URL. Setiap pembacaan mengidentifikasi host pelapor, waktu pengumpulan, dan durasi. **Live** melakukan polling setiap lima detik selama tab terlihat. Jeda fitur ini untuk membandingkan angka atau gunakan **Refresh system snapshot** untuk satu kali observasi.

Di Omnitron 0.4.15, **Inspect storage** membuka pembacaan perangkat keras saat host yang dipilih melaporkan gangguan. Pada tab **Storage**, status perangkat keras dan kapasitas sistem file tetap terlihat secara independen. Anda dapat melihat berapa banyak anggota mirror yang sinkron meskipun sistem file memiliki banyak ruang kosong. Lihat [Diagnosis mirror yang terdegradasi](diagnostics.md#host-storage-health).

Pengontrol meminta snapshot milik node yang dipilih melalui mesh terautentikasi. Kedua sisi harus mendukung pembacaan ini. Jika node yang lebih lama menolak kredensial mesh, halaman akan menyebutkan nama node dan izin yang perlu diperiksa. Seorang viewer dapat memilih node. Kredensial node hanya dapat merespons untuk host-nya sendiri.

Beban CPU, memori yang dialokasikan, mount yang paling penuh, dan throughput jaringan berbagi ringkasan yang ringkas. **Overview** mencakup uptime host dan daemon, memori proses, build yang dilaporkan, serta beban per-core yang dapat diperluas. **Storage** mencantumkan semua mount yang dilaporkan berdasarkan tingkat penggunaan beserta byte yang tersedia. **Network** mencantumkan antarmuka eksternal yang dilaporkan dengan kedua keluarga IP dan kecepatan tautan. Pada peer yang telah diperbarui, laju tersebut menggabungkan antarmuka eksternal yang aktif setelah sampel tersedia. Peer yang lebih lama melaporkan cakupan pengambilan sampel jaringan aslinya.

Snapshot parsial menyebutkan setiap kolektor yang hilang beserta alasannya. Peer yang tidak tersedia mempertahankan observasi terakhirnya sendiri dengan peringatan. Mengganti host akan menghapus pembacaan sebelumnya. Snapshot yang berusia lebih dari 15 detik ditandai usang. Jam jarak jauh yang lebih cepat lebih dari 15 detik dilaporkan secara terpisah. CLI dan agen dapat memperoleh snapshot yang sama dengan `omnitron --json system --node <id>`.

### Pembuat Dasbor {#dashboard-builder}

Buka `/dashboard-builder`, pilih dasbor, lalu pilih **Edit layout**. **Add panel** memungkinkan Anda memilih jumlah aplikasi dan total resource, riwayat CPU atau memori yang dipertahankan, kegagalan dan restart, runtime pengontrol, atau peringatan yang sedang aktif. Atur judul, lebar, dan nama aplikasi persis yang bersifat opsional. Panel aplikasi mengikuti proyek dan stack yang dipilih. Panel pengontrol mengidentifikasi cakupannya secara eksplisit.

Gunakan opsi panel untuk mengeditnya, memindahkannya ke posisi lebih awal atau lebih akhir (termasuk pemindahan langsung lewat keyboard dengan perlindungan konflik terhadap pengeditan tata letak secara bersamaan), atau menghapusnya. Tindakan ini dapat dilakukan melalui keyboard. Kartu akan menyesuaikan tata letak menjadi satu kolom pada layar sempit. Tindakan **Data** pada grafik membuka observasi persis di baliknya. Grafik historis menggunakan sampel yang dipertahankan dengan stempel waktu aslinya. Sampel yang hilang meninggalkan celah. Sumber yang tidak tersedia atau izin yang hilang akan muncul pada panel yang terdampak. Permintaan peringatan yang gagal tidak dapat berubah menjadi hitungan nol.

Saat **Live** dijeda, memilih sumber data atau jendela riwayat lain akan membacanya sekali. **Refresh** meminta observasi lain.

**Dashboard options → Settings** mengubah nama, interval penyegaran, dan jendela riwayat. **New dashboard** memulai papan kosong. **Duplicate** membuat tata letak independen. **Export layout** dan **Import layout** mentransfer JSON berversi antar-browser. Impor memvalidasi tata letak dan membuat dasbor terpisah. Pengeditan tata letak disimpan di browser ini. Jika penyimpanan menolak penulisan, ekspor tata letak sesi sebelum menutup. Dokumen tersebut berisi definisi panel dan filter. Pengukuran dan izin berasal dari Console penerima.

### Pengaturan {#settings}

`/settings` menggunakan empat tab Prism untuk akun yang sedang masuk dan preferensi peringatan lokal browser:

- **General** — menampilkan profil akun saat ini (nama pengguna, nama tampilan, peran, ID pengguna) di samping kartu **Backend runtime** (`BackendRuntimeCard`).
- **Security** — perubahan kata sandi mandiri yang divalidasi di sisi klien dengan `consolePasswordError` sebelum memanggil `OmnitronAuth.changePassword`.
- **Sessions** — mencantumkan sesi aktif dari `OmnitronAuth.getActiveSessions`, menandai sesi `current`, mencabut satu per satu sesi selain sesi saat ini melalui `OmnitronAuth.signOut`, dan menyediakan **Revoke All Others** ketika lebih dari satu sesi lain aktif.
- **Notifications** — tombol pengalih lokal browser (`localStorage`) untuk notifikasi desktop (meminta izin `Notification` browser saat diaktifkan), peringatan suara, dan ambang tingkat keparahan minimum (`ALERT_SEVERITIES`: `info`, `warning`, `critical`).

Pemilihan tema (**Light**, **Dark**, **Use system theme**) berada di menu **Account** pada header, bukan di tab Settings terpisah.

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

Token akses disimpan di `sessionStorage` dengan kunci `omnitron_token` (melalui `SessionTokenStorage` milik Prism). Keluar akan menghapusnya dan memanggil `OmnitronAuth.signOut({ sessionId })`. Metode `signIn`, `validateToken`, `validateSession`, `refreshSession`, dan `signOut` mendeklarasikan akses transport anonim. ID sesi tetap menjadi kredensial pembawa; keluar yang terautentikasi juga memeriksa kepemilikan.

## RBAC di UI {#rbac-in-the-ui}

Aplikasi web menggunakan tiga peran manusia milik daemon (`viewer`, `operator`, `admin`) melalui `OmnitronAccess.describe()`. Responsnya dibangun dari dekorator RPC aktif dan aturan otorisasi. Tidak ada matriks peran yang dikelola secara independen di browser.

| Permukaan | Perilaku |
| --- | --- |
| Navigasi dan halaman terproteksi | Hanya tampil ketika metode pembacaan pendukung diberikan (`/audit` memerlukan `OmnitronAudit.available` dan `OmnitronAudit.list`; `/pipelines` proyek memerlukan `OmnitronPipelines.listWorkspace`; `/backups` memerlukan izin baca `OmnitronBackups` mana pun) |
| Kontrol mutasi dan dialog | Disembunyikan ketika kapabilitas RPC yang sesuai tidak ada |
| Access | Menampilkan izin metode akun saat ini; kontrol akun administrator memerlukan izinnya sendiri |
| Ruang kerja SSH | Khusus administrator, dengan pemeriksaan sesi aktif dan kepemilikan pada setiap operasi |
| Settings | Preferensi akun/sesi saat ini dan perubahan kata sandi |

`useAccess()` dan `Can` mengonsumsi kapabilitas `service.method` yang bertipe; `AccessBoundary` menggunakan entri autentikasi khusus guard milik Prism. Verifikasi yang hilang atau gagal tidak memberikan izin apa pun. Daemon menegakkan setiap permintaan secara independen. Lihat [Akses Console](./access.md) untuk batasan dan titik ekstensi.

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

Channel divalidasi terhadap `ALL_EVENT_CHANNELS` (`'app.*'`, `'metrics.*'`, `'alert.*'`, `'*'`, dll. — nama yang tidak dikenal mengembalikan `400 Bad Request`), dan `unsubscribe()` tidak menerima argumen karena melepaskan langganan peer pemanggil. Console menggunakan dua transport untuk satu API Netron. Pemanggilan bertipe seperti `OmnitronLogs.queryLogs` dan `OmnitronNodes.getKernelRollout` menggunakan transport HTTP di bawah `/netron/` (membedakan pemutusan transport yang ambigu dari kegagalan yang terkonfirmasi dengan `isLostRpcAcknowledgement` dari `@omnitron-dev/omnitron/dto/services`). Push event menggunakan transport WebSocket di `/ws`. Browser mengautentikasi peer Netron-nya dan berlangganan melalui `OmnitronEvents`.

Aplikasi web berlangganan melalui satu `DaemonWsClient` (`src/netron/ws-client.ts`) yang memasok data ke store real-time bersama. Bilah status mempertahankan langganan di seluruh Console yang terautentikasi, termasuk akses langsung ke Access, Files, atau Terminal. Langganan halaman berbagi koneksi yang sama; meninggalkan halaman tidak memutuskan koneksi bilah status.

**Live** berarti autentikasi dan langganan event keduanya telah berhasil. **Polling** berarti push tidak tersedia dan polling terbatas memasok pembaruan. Melepaskan konsumen terakhir langsung mereset status koneksi; halaman yang terhubung sebelumnya tidak dapat meninggalkan indikator Live yang usang. Keluar dan sesi yang dicabut akan menutup langganannya. Aturan ini berlaku untuk setiap peran yang berwenang.

## Mode build / jalankan {#build--run-modes}

### Mode pengembangan {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

Klien RPC menggunakan `baseUrl` relatif, sehingga server pengembangan Vite melakukan proxy ke daemon untuknya (lihat `vite.config.ts`): `/netron/*` → `http://localhost:9801` (HTTP daemon) dan `/ws` → transport WebSocket Netron milik daemon pada `:9802`. Daemon harus sudah berjalan (`omnitron up`).

Server pengembangan sengaja berjalan di `9810`, di luar rentang `9800`–`9803`. Sebelumnya server ini meminta port `9802` — port WebSocket daemon — sehingga tidak dapat dijalankan saat daemon yang menjadi tujuannya sedang berjalan, dan proxy `/ws` miliknya sendiri mengarah kembali ke dirinya sendiri. Masuklah menggunakan akun yang sama dengan yang Anda gunakan pada build produksi — migrasi `001_initial_schema` membuat satu pengguna awal (`seed`) bernama `admin` dengan kata sandi `admin` saat daemon pertama kali dijalankan, dan kata sandi tersebut harus diubah melalui Settings → Security sebelum diekspos ke luar. Startup Console akan fallback ke loopback selama kredensial awal ini masih digunakan. Master menolak pendaftaran TCP/HTTP/WebSocket publik hingga pemeriksaan kredensial memastikan kredensial awal tersebut tidak lagi diterima; pemeriksaan yang tidak tersedia juga menolak publikasi.

### Build produksi {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Bundel hasil kompilasi disimpan di `webapp/dist/`. Bundel ini **tidak** disajikan langsung oleh daemon — `omnitron webapp start` meluncurkan kontainer `omnitron-nginx` yang me-mount `dist/`, menyajikannya pada `:9800`, serta melakukan reverse-proxy `/netron/*` ke listener HTTP daemon (`:9801`) dan `/ws` ke transport WebSocket-nya (`:9802`).

Kontainer nginx yang sedang berjalan dapat membaca direktori ini secara langsung. Untuk validasi saat Console sedang melayani trafik, gunakan [build terisolasi](#publishing-console-updates) dari root repositori Omni. Direktori output harus baru.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Aktifkan backend dan frontend secara bersamaan ketika suatu perubahan menambahkan layanan RPC. `OmnitronAccess` dan `OmnitronTerminal` didaftarkan saat startup master; menyalin aset browser saja tidak dapat mengaktifkannya. Rencanakan restart daemon dengan mempertimbangkan workload yang diawasi, verifikasi layanan baru melalui CLI, lalu alihkan aset yang disajikan. Simpan frontend sebelumnya agar tetap tersedia untuk rollback.

Sebelum melakukan restart, catat status setiap aplikasi dan kondisi child-process-nya, bukan hanya jumlah total yang online. Periksa apakah executable native masih ada, apakah graf dependensi yang terpasang me-resolve instance Titan yang dimaksud, dan apakah pemeriksaan runtime immutable lolos. Proses yang berjalan lama dapat tetap tampak sehat meskipun dependensinya di disk sudah tidak lagi kompatibel dengan startup baru.

Pertahankan backend, frontend, konfigurasi, snapshot basis data yang konsisten, lockfile, dan artefak dependensi aktual dari versi sebelumnya. Revisi sumber atau manifes hash saja tidak dapat merekonstruksi runtime tertaut-pengembangan yang tidak diarsipkan. Jangan mengganti hash integritas lama suatu eksperimen untuk menerima dependensi baru; daftarkan kelanjutan yang berbeda dan pertahankan hasil sebelumnya.

Setelah aktivasi, verifikasi izin efektif dengan `omnitron access show`, bandingkan setiap proses yang sebelumnya berjalan terhadap baseline, dan periksa kesehatan aplikasi selain status prosesnya. Uji tampilan admin, operator, dan viewer, pencabutan sesi, serta koneksi SSH yang diverifikasi secara independen. Pastikan perubahan trust dan event siklus hidup terminal muncul di Audit. Hapus akun pengujian sementara dan tutup shell pengujian setelah verifikasi selesai.

### Membuka aplikasi web {#open-the-webapp}

| Perintah | Efek |
| -------- | ---- |
| `omnitron webapp build` | Mengompilasi bundel (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Menjalankan kontainer `omnitron-nginx` yang menyajikan aset statis + gateway (`-f`/`--force` membuat ulang kontainer) |
| `omnitron webapp stop` | Menghentikan dan menghapus kontainer nginx |
| `omnitron webapp status` | Melaporkan apakah kontainer console sedang berjalan / sehat |
| `omnitron webapp open` | Membuka aplikasi web yang sedang berjalan di browser sistem (menjalankannya terlebih dahulu jika sedang berhenti) |

Semua perintah siklus hidup Console mendukung `--json` dengan satu hasil terstruktur tanpa teks progres. Tindak lanjut yang gagal setelah startup berhasil dilaporkan sebagai `outcome: "applied"`, bukan menyiratkan bahwa Console dihentikan kembali. Gunakan `omnitron --json webapp status` untuk memeriksa status kontainer yang teramati; lihat [Output CLI dan hasil siklus hidup](./cli.md#webapp-console-ui).


## Pengalih proyek {#project-switcher}

Header menampilkan workspace yang disebutkan oleh URL saat ini. Gunakan menu workspace untuk mengunjungi kembali suatu proyek. Membuka tautan ke proyek lain akan mengarahkan Anda ke pemilik resource tersebut, meskipun di tab baru. Tombol Back browser akan mengembalikan ke alamat sebelumnya beserta filter stack-nya.

## Data kosong dan tidak tersedia {#empty--error-states}

Inventaris yang selesai dengan nol entri akan menampilkan status kosong (*empty state*). Kegagalan pembacaan awal menampilkan pesan galat dan tindakan coba lagi. Ketika pembaruan gagal setelah sebelumnya berhasil, halaman yang mempertahankan pengamatan terakhir akan menandainya sebagai usang (*stale*). Penolakan akses menghapus pembacaan yang dilindungi pada tampilan yang terdampak. Respons yang datang terlambat dari tampilan sebelumnya tidak dapat mengisinya kembali. Periksa workspace dan izin saat ini sebelum mencoba lagi.

## Karakteristik performa {#performance-characteristics}

- **Code-splitting** — setiap halaman dimuat secara malas menggunakan `React.lazy`.
- **HMR** — Vite + SWC; instan di mode pengembangan.
- **Polling + push** — halaman melakukan polling ke daemon secara berkala dan store realtime `zustand` bersama menerapkan event yang di-push; tanpa lapisan cache TanStack/React Query. `usePolledResource` dan `usePollingEffect` mengikat polling di dalam `useLayoutEffect` (memperbarui ref callback hanya setelah render yang sudah di-commit) sehingga React `<Suspense>` memutus timer dan menjeda pembacaan latar belakang saat suatu tampilan ditangguhkan atau disembunyikan, dan pembaca inventaris yang terpasang tetap tersedia selama polling fase layout.
- **WebSocket** untuk subscriber `OmnitronEvents` — satu soket `DaemonWsClient` per tab.

## Menambahkan halaman baru {#adding-a-new-page}

1. Letakkan halaman di bawah `src/pages/` dan daftarkan rute lazy-nya di `src/routes/index.tsx`.
2. Deklarasikan cakupan sistem atau proyek halaman tersebut, izin RPC yang diperlukan, serta dukungan filter stack di `src/routes/navigation.tsx`. Sidebar, command palette, dan route guard membaca definisi yang sama. Gunakan pembangun URL workspace bersama untuk tautan ke resource.
3. Lakukan pembacaan melalui layanan Netron bertipe di `src/netron/client.ts`. Gunakan kembali inventaris bersama untuk data proyek dan `usePolledResource` untuk pembacaan yang diperbarui secara independen.
4. Uji akses langsung ke URL, perpindahan workspace, dan peran dengan hak akses paling rendah yang dapat menggunakan halaman tersebut.

## Anti-pola {#anti-patterns}

- **Menyimpan secret di `localStorage`.** Gunakan hanya untuk token autentikasi; untuk secret yang sebenarnya, `OmnitronSecrets` milik daemon adalah tempat yang tepat.
- **Melakukan polling alih-alih berlangganan.** Ketika `OmnitronEvents` sudah memancarkan perubahan tersebut, gunakanlah — ini menghemat banyak roundtrip RPC ke daemon.
- **Melewati `AuthGuard`.** Setiap rute yang dilindungi harus berada di dalam pembungkus `<AuthGuard>`; pemeriksaan autentikasi ad-hoc per halaman cenderung menyimpang.
- **Memanggil daemon secara langsung dengan `fetch`.** Gunakan proxy layanan bertipe dari `src/netron/client.ts` — proxy tersebut membawa bearer token dan memberi Anda tipe end-to-end dari DTO daemon.

## Administrasi SSH dan peran {#ssh-and-role-administration}

[Workspace SSH](./terminal.md) menyediakan tab terminal independen, tampilan terpisah (*split view*), pencarian, peninjauan tempel (*paste review*), serta siklus hidup CLI/backend bersama melalui Xec. Fitur ini dimuat secara malas dan tetap terpasang di seluruh navigasi setelah penggunaan pertama.

[Access](./access.md) menampilkan kebijakan daemon yang sedang berjalan kepada setiap peran manusia. Administrator dapat membuat akun, mengubah peran, dan mencabut sesi. Perubahan akun dan baris auditnya di-commit secara bersamaan; kueri direktori akun tidak pernah mengembalikan hash kata sandi atau secret faktor kedua.

## Navigasi ringkas dan pengguliran {#compact-navigation-and-scrolling}

Halaman Console menggunakan satu jejak breadcrumb untuk lokasi dan navigasi. Heading level satu tersembunyi dan judul tab browser tetap menyimpan nama halaman demi aksesibilitas. Crumb induk menggunakan perutean sisi klien, sehingga bernavigasi antarbagian tetap mempertahankan workspace yang terpasang beserta sesi SSH-nya. Aksi halaman tetap berada di samping jejak tersebut; heading konten tetap mengidentifikasi kartu dan subbagian.

Item sidebar yang aktif mengidentifikasi bagian yang memiliki resource yang sedang dibuka. Breadcrumb induk menautkan ke inventaris yang dapat dibaca oleh operator. Tombol Kembali pada browser memulihkan halaman perujuk beserta workspace dan filter aslinya.

Shell aplikasi menempati viewport yang tersedia. Header, navigasi, dan bilah statusnya tetap berada di dalam jendela, sementara halaman biasa menggulir di wilayah utama. Panel SSH dan kanvas topologi mengelola pengguliran internalnya sendiri. Bilah status secara bertahap menyembunyikan detail sekunder pada layar sempit sambil tetap mempertahankan informasi kesehatan koneksi dan aplikasi. Token tema Prism menyediakan warna latar belakang terminal, teks, kursor, dan seleksi.


### Umpan balik untuk operasi {#feedback-for-operations}

Pekerjaan yang dipicu pengguna langsung merespons pada titik aksinya. Komponen bersama
`OperationStatus` di Console menampilkan nama operasi, konteks yang relevan, dan waktu
tunggu yang telah berlalu; tombol pemuatan MUI mencegah pengiriman berulang. Setelah
sepuluh detik, status secara eksplisit menyatakan bahwa sistem masih menunggu konfirmasi.
Indikator ini adalah penanda waktu tunggu, bukan estimasi progres. Pembaca layar menerima
status operasi tanpa pembaruan suara setiap detik; preferensi pengurangan gerakan (reduced-motion) dihormati.

Koneksi/penutupan SSH, pembukaan dan penyimpanan file, kontrol transfer, perubahan akun
dan peran, impor stack, pembacaan/perencanaan/perubahan topologi, penyimpanan definisi
otomasi, pembersihan rilis, dan penyegaran node manual menggunakan umpan balik ini.
Kesalahan tetap berada di dialog atau workspace tempat operasi diminta. Mutasi tidak
dicoba ulang secara otomatis. Batas waktu permintaan (timeout) tidak boleh digambarkan
sebagai bukti bahwa operasi jarak jauh gagal atau dibatalkan.

Selama penyegaran latar belakang, tampilan terotorisasi saat ini dapat mempertahankan hasil
pembacaan terakhir yang berhasil. Penyegaran eksplisit menampilkan status tunggunya sendiri.
Transfer mempertahankan progres byte/file dari daemon; unggahan yang sedang menunggu publikasi
tidak berarti selesai hanya karena seluruh byte telah dikirimkan.

Kontrak desain untuk setiap aksi baru selalu sama: pengakuan langsung, status tunggu yang
jujur, hasil yang terkonfirmasi atau kegagalan yang dapat ditindaklanjuti, serta detail sesuai
permintaan. Simpan umpan balik utama di samping kontrol pemula; hindari banner dan dialog
ganda. Penyelesaian yang tidak diketahui merupakan status tersendiri, bukan keberhasilan
ataupun persentase yang dibuat-buat. Fokus keyboard dan pengumuman status yang mudah diakses
merupakan bagian dari aksi tersebut, bukan mode interaksi tambahan.

CLI dan agen harus menerima kategori hasil dan ID diagnostik yang sama seperti Console.
Dalam HTTP RPC, kode kesalahan numerik yang stabil membedakan akses ditolak (403),
identitas hilang (401), konflik (409), dan otoritas tidak tersedia (503). Baik spinner
maupun string kesalahan berbahasa Inggris bukanlah kontrak otomasi.

### Membaca event log yang diperluas {#reading-an-expanded-log-event}

Event yang diperluas melanjutkan baris yang dipilih pada satu permukaan, dengan aksen level
yang ramping dan konteks yang sejajar serta dipisahkan oleh pembatas tipis. Pesan multibaris
mempertahankan pemisah baris dan token panjang membungkus di dalam viewport. Pada jendela
sempit, pesan berpindah ke bawah waktu, aplikasi, dan levelnya, sementara field metadata menumpuk.

Menekan **Enter** atau **Space** pada baris akan memperluasnya. **Escape** menciutkan event
dan mengembalikan fokus ke tombol pengungkap. Field aplikasi, waktu event dan penangkapan,
aliran sumber, trace, dan label tetap dapat dibaca tanpa membuka kartu JSON. **Raw event**
menampilkan catatan asli lengkap, termasuk urutan penangkapan dan metadata penerimaan.
**Copy JSON** menyalin catatan tersebut dan melaporkan kegagalan papan klip dengan fallback
teks yang dapat dipilih.

### Tabel, filter, dan overlay {#tables-filters-and-overlays}

Komponen bersama Prism `Table` dan `AdminDataTable` membatasi pengguliran horizontal di
dalam `TableViewport`. Fokuskan wilayah tabel bernama untuk menggulir dengan keyboard;
baris dengan `onRowClick` juga menerima Enter dan Space tanpa mencegat tautan atau tombol
bersarang. Paginasi tetap berada di luar baris yang menggulir dan menata ulang dirinya saat
wadahnya sempit. `maxHeight` membatasi baris, bukan paginasi. Console memberi tabel
operasional yang lebar sebuah lebar minimum yang dapat dibaca alih-alih memadatkan kolomnya
ke dalam jendela.

Audit adalah riwayat khusus administrator untuk aksi control-plane lintas proyek; pemilih
workspace tidak mempersempit cakupannya. Filter resource, aksi, dan aktor bersifat eksplisit.
Setiap baris menampilkan stempel waktu ringkas, aksi, hasil, dan aktor. Perluas baris dengan
klik, Enter, atau Space untuk membaca waktu tepatnya, resource, asal, dan detail terstruktur
melalui perender field yang sama seperti log aplikasi. Escape menciutkan detail tersebut.
Pengidentifikasi panjang membungkus di dalam baris.

Lencana aktor mempertahankan perbedaan antara **Local client** (`omnitron-local`, CLI, atau
MCP yang diterima melalui soket Unix privat), **System** (aksi daemon itu sendiri),
**Service** (principal control-plane lain), dan **User** (akun Console). Identitas tersimpan
lengkap tetap tersedia di detail; lencana tidak mengarang nama pengguna atau menggabungkan
principal yang berbeda.

**Load older** membekukan halaman yang terlihat dan mengikuti ID entri terakhir. Server
mengurutkan stempel waktu yang sama berdasarkan ID dan membandingkan stempel waktu di dalam
PostgreSQL, sehingga presisi stempel waktu JavaScript yang lebih rendah tidak dapat melewatkan
catatan. **Resume** atau **Refresh** kembali ke halaman terbaru. Kursor yang terhapus
memerlukan penyegaran; riwayat yang tidak tersedia tidak direpresentasikan sebagai jejak
sehat yang kosong. Detail terstruktur dibatasi dan kredensial disunting (redacted) baik saat
penulisan maupun pembacaan, termasuk array bersarang dari catatan lama. Placeholder historis
`[object]` tidak dapat memulihkan informasi yang tidak pernah disimpan.

Akses menggunakan menu aksi-akun yang ringkas, referensi peran yang dapat diciutkan, dan
pencarian izin yang dapat dihapus dengan status tanpa kecocokan yang eksplisit. Izin tetap
berasal dari daemon; penataan ulang visual tidak mengubah kebijakan.

Formulir dan menu mewarisi override MUI milik Prism. Dialog mengisi viewport kecil
menggunakan `100dvh`; kontennya menggulir sementara tombol aksi tetap mudah dijangkau. Label
menu yang panjang membungkus, pasangan formulir menumpuk pada jendela kecil, dan aksi akun
sekunder mengembalikan fokus keyboard ke pemicunya saat ditutup. Buka dialog konfirmasi
untuk meninjau suatu operasi; sekadar membuka menu atau formulir tidak menjalankannya.

Pemilihan workspace menggunakan menu MUI dan jarak Prism yang sama seperti aksi baris,
kontrol Select, dan menu konteks. Grup menu memiliki jarak pembatas yang simetris, dan
menu menggulir di dalam viewport sebagai satu wilayah keyboard tunggal. Tombol panah
berpindah antaritem; Home/End menjangkau ujung-ujungnya. **Add project** membuka formulir
pendaftaran yang ada dan hanya ditawarkan dengan `OmnitronProject.addProject`; membuka
formulir tidak mendaftarkan apa pun.

Jalankan semua pengujian Console dengan `pnpm --dir apps/omnitron/webapp test`. Perintah ini
mencakup pengujian `test/webapp` dan `webapp/src` yang diletakkan berdampingan menggunakan
alias yang sama dengan rangkaian paket, termasuk titik koneksi node topologi yang sebenarnya.

Console meneruskan `omnitronTheme` bersama dari Prism ke `PrismProvider`. Tema ini menyediakan permukaan terang dan gelap, geometri komponen, serta status interaksi.

## Workspace otomasi {#automation-workspace}

Administrator menggunakan **Pipelines** untuk mengedit dependensi tugas, memilih target eksekusi, dan meninjau definisi persisnya sebelum memulai eksekusi. Buka eksekusi yang tercatat untuk memeriksa langkah dan outputnya. [Eksekusi dan pemulihan pipeline](./automation.md)

**Flows** menghubungkan sumber, keputusan, dan output. Administrator dapat menguji contoh event dan memeriksa efek yang diusulkan sebelum mengaktifkan grafik di workspace yang dipilih. [Membangun alur event](./flows.md)

**Agent Studio** menghubungkan operator dengan tim melalui konektor langganan lokal. Di workspace sistem, sebuah wawancara dapat merekomendasikan starter proyek. Di workspace proyek, percakapan dimiliki oleh proyek tersebut dan dapat dibatasi pada satu stack. Draf, lampiran, dan pengiriman tertunda tetap terisolasi pada percakapan aslinya, serta ID target kueri duplikat ditolak. Operator meninjau proposal tersebut. Pembuatan file dan deployment menggunakan izin serta proses peninjauan dari layanannya masing-masing. [Coba Agent Studio](./studio.md#try-agent-studio)

## Konfigurasi watch {#watch-configuration}

Mengaktifkan ulang watch menggunakan konfigurasi boot atau muat ulang terakhir yang diterima daemon, termasuk konfigurasi yang dipilih dari proyek terdaftar. Fitur ini tidak menemukan ulang konfigurasi yang tidak terkait dari direktori kerja pemanggil. Watcher build untuk aplikasi terdaftar muncul di status watch yang sama seperti watcher file klasik.

Pembacaan definisi, build awal, dan pembangunan ulang watch me-resolve label sumber
kompiler serta diagnostik relatif terhadap entri sumber. Proses ini tidak bergantung pada
direktori kerja proses controller. Sumber paket workspace dikompilasi di bawah kebijakan
resolusi yang sama; paket yang terpasang mempertahankan identitas dependensi runtime-nya.


## Workspace file {#file-workspace}

[Files](./files.md) menyediakan dua lokasi node bertab yang independen, pengeditan teks dengan pemeriksaan versi, dan penyalinan lintas-node yang tahan lama. Tab Prism dan viewport tabel berbagi shell Console; CodeMirror hanya dimuat saat dokumen dibuka. Jendela sempit mempertahankan kedua panel di balik sakelar A/B. Ekspor default adalah `/`, dibatasi oleh otorisasi administrator dan akun OS daemon; konfigurasi node dapat membatasi root, menjadikannya hanya-baca, atau menonaktifkan akses. Memilih satu direktori menampilkan mode archive-file dan pack-and-restore secara eksplisit, dengan format yang diperiksa pada node yang dipilih. Progres transfer membedakan snapshot, pengodean, byte jaringan, pemulihan, dan publikasi yang tidak lengkap; kegagalan pembersihan mempertahankan aksi coba ulang khusus.


## Kontrak API bersama {#shared-api-contracts}

Console dan CLI berbagi kontrak wire yang diekspor oleh `@omnitron-dev/omnitron/dto/services`, bersama kontrak peluncuran layanan internal yang terisolasi (`InternalServicePlan`, `InternalGroupPin`, `InternalProcessPin` di `shared/dto/internal-service.ts`). Cakupan cadangan, kueri audit, kesehatan node, progres rollout, dan progres build rilis dideklarasikan pada lapisan DTO bersama; implementasi daemon menggunakan definisi yang sama. Ekspor tipe layanan yang ada tetap tersedia untuk kompatibilitas. Pemeriksaan tipe Console tidak memuat modul daemon, database, perintah, layanan, maupun implementasi runtime, dan pengujian regresi compiler-graph memverifikasi grafik file Console yang ter-resolve sepenuhnya menggunakan kompiler `@typescript/native` yang sama seperti yang dipanggil oleh `build-console`.

## Memublikasikan pembaruan Console {#publishing-console-updates}

Dari salinan checkout sumber, `pnpm --filter @omnitron/console build` melakukan pemeriksaan tipe dan
membangun ke direktori sementara sebelum memublikasikan. `omnitron webapp build`
menggunakan jalur yang sama. Perintah ini tidak pernah membiarkan Vite mengosongkan direktori yang sedang disajikan oleh nginx.

Aset yang di-hash dimasukkan sebelum HTML baru diganti secara atomik, sementara
direktori yang di-mount tetap di tempatnya. URL yang sudah ada tidak dapat mengubah byte-nya.
Publisher mempertahankan setidaknya tiga generasi dan masa tenggang tujuh hari;
pembersihan hanya menghapus file yang tercatat dalam buku besar (ledger) publikasinya yang byte-nya
tidak berubah. Pembersihan ini tidak pernah memangkas file yang tidak terkait. Buku besar dan kunci penulis
eksklusif berada di sebelah `dist`, di luar root web. Publisher yang dimatikan paksa meninggalkan kunci
beserta PID-nya untuk inspeksi; pastikan proses tersebut telah berhenti sebelum menghapusnya.

Runtime freezer menolak paket yang berisi direktori `webapp` tanpa
`webapp/dist/index.html`. Sertakan Console bawaan (prebuilt) yang lengkap sebelum membekukan (freezing);
paket yang sengaja dibuat headless menghilangkan `webapp` sepenuhnya. Jangan pernah mengubah runtime yang sudah disegel
untuk menambahkan aset yang hilang: siapkan artifak yang lengkap, verifikasi, lalu
aktifkan melalui alur kerja [serah terima backend](./backend-handoff.md) dan
rekonsiliasi kontainer Console dengan `omnitron webapp start`.

Hanya respons aset yang berhasil yang di-cache: URL dengan hash konten bersifat imutabel;
aset tanpa hash memerlukan revalidasi setelah satu jam. Respons yang gagal, termasuk
chunk yang hilang (404), menggunakan `Cache-Control: no-store`. Ini mencegah file yang hilang
sementara membuat browser tetap berada pada rute yang gagal setelah pemulihan. Browser
yang menyimpan kegagalan tersebut dalam cache dari versi lama mungkin memerlukan hard reload.

Tab yang terbuka mempertahankan build yang telah dimuatnya. Console membandingkan ID build-nya dengan
versi di `/console-version.json` menggunakan
[pemantau pembaruan Prism](../frontend/prism/components.md#update-notices).
Dua pemberitahuan menawarkan **Reload** karena alasan yang berbeda.

- **Console update available.** Server melaporkan ID build yang berbeda.
- **This page could not load.** Sebuah sumber daya gagal dimuat. Periksa
  koneksi sebelum mengasumsikan bahwa build baru tersedia.

Rute yang gagal membiarkan editor dan terminal yang terbuka tetap terpasang (mounted). Simpan draf Anda
dan periksa operasi yang tertunda sebelum memilih **Reload**. Penjaga perubahan yang belum disimpan pada editor
file juga berlaku untuk reload eksplisit. Console
tidak secara otomatis menyegarkan halaman atau mengulangi perintah.

Dari root sumber Omni, gunakan `pnpm exec xec build-console --out-dir`
dengan tujuan baru untuk memeriksa, mem-bundle, dan memberi stempel pada kandidat. Untuk memublikasikan
dari salinan checkout yang telah ditinjau, jalankan perintah berikut. Perintah ini membangun ulang
dan memperbarui `webapp/dist` milik checkout tersebut.

```bash
pnpm exec xec build-console
```

Simpan salinan checkout yang telah ditinjau sebelumnya, kunci, dan aset untuk pemulihan. Pembaruan khusus Console tidak memulai ulang
daemon, aplikasi, atau worker eksperimen. Memperbarui kode backend tetap menjadi
[operasi pemeliharaan daemon](./daemon.md#updating-a-source-runtime) yang terpisah.

Console mengonfigurasi mesin grafik yang digunakan oleh Prism dengan renderer garis/area dan batang,
legenda, interaksi keyboard, toolbar, ekspor, dan anotasi.
Konsumen Prism lainnya mempertahankan mesin bawaannya. Tambahkan impor grafik lebih lanjut di
`src/charts.ts` milik Console saat memperkenalkan jenis grafik lain. Chunk MUI/Emotion
mempertahankan urutan inisialisasi sumber; uji aplikasi yang sudah dibangun di browser setelah
mengubah aturan chunking, tidak cukup hanya dengan kode keluar bundler yang berhasil.

Rangkaian uji regresi publisher mencakup penggantian HTML yang terganggu, aset tab
terbuka yang sudah ada, konflik URL imutabel, dan retensi terbatas. Jalankan dengan
`pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Cakupan historis dalam diagnostik node {#historical-coverage-in-node-diagnostics}

Pembacaan replikasi memisahkan antrean saat ini yang sehat dari cakupan sebelum
tanda terima tahan lama (durable receipts) ada. Perluas **History before receipts · coverage and gaps**
untuk melihat setiap rentang sumber yang diaudit, baris yang diperiksa/diharapkan, catatan yang ada dan yang dipulihkan,
waktu verifikasi, presisi yang dipertahankan, dan riwayat sebelumnya yang tidak tersedia.
Bagian ini menggunakan bukti yang sama seperti `omnitron node check`; lihat
[prosedur pemulihan](./cluster.md#history-before-delivery-receipts).

Ketika pemulihan yang telah ditinjau menutup celah yang diketahui, bagian yang diperluas menampilkan penjelasannya,
waktu verifikasi, dan sumber bukti terpisah. Audit asli tetap tersedia;
tidak ada peringatan yang belum terselesaikan yang dihapus hanya karena pembacaan antrean saat ini berhasil.


### Tail log langsung dan riwayat lengkap {#live-log-tail-and-complete-history}

Kartu aplikasi dimulai dengan hingga 200 entri log. Dengan kursor,
tail langsung melakukan polling pada interval dua detik dengan jendela terbatas hingga 50
event yang cocok per polling dan menyimpan hingga 2.000 baris di browser. Jendela yang
penuh ditandai secara eksplisit: lonjakan (burst) dapat melebihi apa yang ditampilkan oleh tail. Gunakan
rentang waktu historis dan paginasi untuk mendapatkan catatan database tersimpan yang lengkap,
termasuk event yang datang terlambat dengan stempel waktu sumber yang lebih awal. Indikator capture/journal
dan konfirmasi (acknowledgement) database mendeskripsikan penyimpanan tahan lama secara terpisah dari
tampilan terbatas ini. Indikator ingesti yang sehat bukan merupakan klaim bahwa setiap
baris yang tersimpan sedang ditampilkan di layar.


### Rilis dan deployment saat ini {#releases-and-current-deployments}

Tampilan **Deployment state** pada Rilis dan detail stack menggabungkan inventaris
proyek yang ada dengan riwayat deployment. Tampilan ini menunjukkan jumlah aplikasi
yang benar-benar berjalan/terkonfigurasi di setiap stack serta keterjangkauan node. Deployment terakhir
yang tercatat diberi tanggal dan ditautkan secara terpisah. Jumlah artifak yang tersimpan di controller
menggunakan filter proyek yang dipilih. Membangun artifak tidak menjalankan stack.
Administrator dapat membuka **Releases → Prune** untuk meninjau pemangkasan dalam lingkup proyek atau
seluruh sistem (melindungi pilihan stack yang aktif) dan mengonfirmasi penghapusan
dengan digest SHA-256 `review` dari pratinjau yang telah ditinjau. **Releases → Build**
(`Project commit` dan `Compare with`) serta persiapan rilis penerbit (issuer) memvalidasi
Git OID huruf kecil lengkap (SHA-1 40 karakter atau SHA-256 64 karakter), mewajibkan
format objek Git yang cocok antara commit proyek dan basis perbandingan, serta
menahan tanda terima build atau deployment yang langkah-langkahnya melaporkan
`remoteOutcome === 'unconfirmed'`.

**History: test** adalah label historis yang netral. **Git: no remote branch** mendeskripsikan
observasi kontrol sumber pada waktu build, bukan deployment lokal. Proses yang
tidak menyatakan (attest) rilisnya saat ini menampilkan **Current release not reported**. Pembacaan
yang gagal dan node yang tidak dapat dijangkau tetap tidak diketahui. Penyegaran inventaris menggunakan kembali penyimpanan
workspace bersama; mengganti proyek akan membuang respons terlambat dari workspace lama.

Tanda terima peluncuran (launch receipts) yang terverifikasi muncul terpisah dari riwayat deployment, dengan cakupan
per node dan alasan konkret untuk bukti yang hilang atau bertentangan. **Inspect
installed files** memulai perbandingan baca-saja (read-only) secara eksplisit dengan arsip yang disimpan.
Tindakan ini menampilkan progres dan menyimpan hasilnya yang berstempel waktu secara terpisah dari identitas
peluncuran: file terinstal yang dimodifikasi, rilis dasar yang ambigu, dan backend node yang tidak didukung
tidak akan menjadi rilis berjalan yang terverifikasi. Titik masuk (entry points) yang cocok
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
  klien RPC `@omnitron-dev/prism/netron` yang digunakan webapp, ditambah
  komponen UI pilihan (sebagian besar UI menggunakan MUI)
- [netron-browser](../frontend/netron/browser.md) — transpor RPC
  browser yang mendasari klien netron milik Prism

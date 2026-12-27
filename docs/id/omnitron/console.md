---
sidebar_position: 11
id: "id/omnitron/console"
slug: "/id/docs/omnitron/console"
title: "Konsol web"
description: "Temukan aplikasi yang tepat, baca kesiapan dan metrik secara bersamaan, lalu bandingkan tampilan Console dengan pemeriksaan CLI baca-saja."
locale: "id"
canonicalId: "omnitron/console"
canonicalSha256: "72416ecc39e01b49"
---

# Konsol web {#web-console}

Console membantu Anda menjawab dua pertanyaan yang berbeda. **Apakah prosesnya sedang online?**
Periksa instans dan generasinya. **Dapatkah proses melayani lalu lintas?** Periksa
pemeriksaan kesiapan aplikasi dan observasi terbarunya.

Pada instalasi yang Anda operasikan, jalankan `omnitron webapp status` terlebih dahulu. Saat
Console berjalan, buka URL dalam laporan tersebut dan masuk. Pintasan
`omnitron webapp open` juga dapat memulai Console sementara jika sedang berhenti.
Gunakan perintah status untuk pemeriksaan baca-saja.

Panduan ini mengikuti [Console 0.4.41](https://github.com/omnitron-dev/omni/tree/v0.4.41/apps/omnitron/webapp).
Panduan ini menggunakan layanan RPC Netron yang sama dengan CLI. Ruang kerja yang dipilih
dan izin Anda menentukan data dan aksi mana yang tersedia.

## Membaca peringatan {#read-a-warning}

Tangkapan layar menggunakan data sampel dari build pratinjau Console.
Bandingkan stack, kesiapan, dan metrik. Pilih gambar untuk membukanya dalam ukuran penuh.

<ConsoleGuide hydrate="visible" locale="id" />

1. Di **Sample → staging → Overview**, bandingkan **Process** dan **Health**
   untuk `search`. Ketujuh aplikasi sedang online. Satu melaporkan peringatan.
2. Buka **search → Overview**. Empat dari lima pemeriksaan lolos. Antrean indeks
   melaporkan 42 dokumen menunggu, dengan yang paling lama masuk antrean 35 detik lalu.
3. Buka **Metrics**. Tiga permintaan telah mengembalikan 5xx sejak proses
   dimulai. Ubin latensi mencakup 60 detik dan grafik menampilkan lima
   menit. Anda tidak dapat menentukan waktu terjadinya galat dari total tersebut saja.
4. Gunakan **View logs** pada ikhtisar aplikasi untuk memeriksa interval
   di sekitar peringatan. Periksa apakah antrean sedang
   berkurang sebelum Anda mempertimbangkan mulai ulang. Jumlahnya saja tidak dapat memberi tahu Anda
   apakah pengindeksan terhenti.

Untuk tampilan kedua dari stack yang sama, gunakan
[pembuat perintah baca-saja](./cli.md#inspect-one-stack) dengan proyek
`sample` dan stack `staging`. Jika salah satu nama berbeda dari target Anda
saat ini, ganti ruang kerja terlebih dahulu.

### Peluncuran mana yang sedang saya baca? {#which-launch}

Di kartu aplikasi lokal, baca **Runtime → Generation** bersama dengan
handle pengontrol dan ID proses. Sebuah aplikasi dapat mempertahankan namanya di seluruh
mulai ulang. Periksa ketiga panel ini sebelum menarik kesimpulan.

| Panel | Apa yang dicakup pembacaan | Apa yang harus dilakukan selanjutnya |
| --- | --- | --- |
| **Overview** | Status proses dan kesiapan terpisah. Laporan dari generasi berbeda tidak dapat memverifikasi peluncuran ini. | Baca peringatan dan kegagalan terlebih dahulu. Jika laporan kedaluwarsa atau penyegaran gagal, periksa stempel waktu sebelum mengandalkan hasil sebelumnya. |
| **Logs** | Tail mengikuti handle aplikasi lokal. Ini dapat mencakup beberapa peluncuran. | Bandingkan waktu dengan peluncuran. Gunakan **Pause** untuk membaca jendela yang stabil dan **Refresh logs** untuk mengambil sekali. |
| **Metrics** | Agregat berlaku untuk handle lokal. Riwayat CPU dan memori memerlukan izin terpisah. | Pilih **History**, lalu **Data** untuk nilai terbaru, rata-rata, dan puncak. Tanda hubung berarti tidak ada sampel saat ini. Angka nol berarti nilai nol yang terukur. |

**View logs** memindahkan fokus ke tab Logs. Tandai URL aplikasi
dengan `?tab=logs` atau `?tab=metrics`. Teks pencarian tidak dimasukkan ke dalam URL.
Mengganti panel akan menghentikan pembacaan latar belakang panel sebelumnya.

## Cakupan ruang kerja dan stack {#workspace-and-stack-scope}

**Omnitron** menampilkan pengontrol dan proses lokalnya. **Projects** membuka registri. Pilih proyek untuk bekerja dengan stack, aplikasi, dan deployment-nya. Halaman seperti **Logs** dan **Topology** tersedia di kedua ruang kerja dan menampilkan inventaris yang sesuai.

Sebagai contoh, misalkan proyek `reports` dan `billing` sama-sama menjalankan aplikasi bernama `api` di stack `dev`. Dari **Overview** sistem, buka baris `reports/dev/api`. Tujuannya adalah `/projects/reports/apps/dev/api`. Header mengidentifikasi proyek dan **Applications** aktif di bilah samping. Dengan akses inventaris, breadcrumb induk membuka daftar aplikasi. Tautan bersama, tab baru, dan muat ulang semuanya mengidentifikasi aplikasi yang sama. Tombol Back browser kembali ke ruang kerja asal Anda.

Pilih **All stacks** untuk inventaris penuh proyek. Pilih stack untuk mempersempit daftar, misalnya `/projects/reports/apps?stack=dev`. Detail stack memiliki alamatnya sendiri, seperti `/projects/reports/stacks/dev`. Sebuah rilis milik proyek build-nya dan dapat memiliki observasi dari beberapa stack. Memilih stack mempersempit observasi tersebut dan menetapkan target deployment awal.

Lencana ruang kerja menghitung jumlah stack proyek. Footer meringkas cakupan saat ini. Pada layar sempit, header hanya menampilkan nama stack. Buka pemilih untuk membaca nama panjang secara lengkap.

## Penempatan aksi yang konsisten {#consistent-action-placement}

Kontrol kartu dan baris horizontal menempatkan penghapusan di tepi awal, dengan spasi
ekstra sebelum perintah biasa. Footer kartu menyatukan perintah biasa tersebut
di tepi akhir, dan grup akan membungkus ke baris baru pada layar sempit. Kontrol khusus ikon
mengidentifikasi aksi dan sumber dayanya untuk teknologi bantu.

Menu luapan menggunakan komponen `RowActions` bersama: perintah biasa di awal,
perintah destruktif di akhir di balik pemisah. Navigasi keyboard mengikuti urutan
tersebut dan Escape kembali ke pemicunya. Dialog konfirmasi menempatkan Cancel
sebelum konfirmasi destruktif eksplisit. Pengurutan ulang kontrol tidak pernah menghapus
pemeriksaan peran, pembatasan kepemilikan, status nonaktif, atau langkah konfirmasi.

## Satu model keyboard {#one-keyboard-model}

Console menggunakan tiga tingkat fokus: **Console → wilayah ruang kerja → kontrol**.
Cincin fokus yang terlihat menandai kontrol aktif; pemilihan file tidak bergantung pada
kursor. Palet perintah menggunakan navigasi terotorisasi yang sama dengan bilah samping.
Perintah keyboard memanggil aksi yang ada dan mempertahankan pemeriksaan izin,
dialog konfirmasi, dan status nonaktif.

| Cakupan | Tombol | Aksi |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Cari halaman atau perintah yang tersedia |
| Console | Ctrl/Cmd+/ | Buka panduan keyboard |
| Wilayah | F6 / Shift+F6 | Berpindah maju / mundur antara navigasi, alat, tabel, dan ruang kerja |
| Tampilan saat ini | `/`, R | Fokus ke pencarian yang tersedia; segarkan tampilan saat ini |
| Kontrol | Tab / Shift+Tab | Berpindah antar kontrol; panah mengoperasikan tab dan menu |
| Tabel | Up/Down, Home/End, Page Up/Down | Jelajahi baris; Enter membuka, Space memilih, Escape kembali ke viewport |
| Daftar file | Tab / Shift+Tab | Masuk ke panel pada daftar file-nya; beralih A/B, termasuk di layar sempit |
| File | Escape | Beralih antara daftar file dan kontrolnya |
| Daftar file | Shift+Up/Down, Space, Ctrl/Cmd+A | Perluas pilihan, alihkan status pilih file, pilih entri yang dimuat |
| File | Enter, Left/Right, Alt+Left/Right | Buka, direktori induk/terpilih, riwayat direktori |
| File | Ctrl/Cmd+L | Sunting jalur saat ini |
| File | F2, F4, F5, Delete | Ubah nama, buka/sunting, salin ke panel lain, pindahkan ke sampah |
| Log | Home | Lompat ke log terbaru yang ditampilkan |
| Topologi | 0, 1 | Sesuaikan grafik, pulihkan skala yang dapat dibaca |

Memasuki panel file dengan Tab dari bilah samping, F6, atau fokus terprogram mendarat di
daftar file-nya, sama seperti memilih baris dengan penunjuk. Tab kemudian beralih A/B.
Escape masuk ke alat panel, tempat navigasi Tab biasa tersedia; Escape
kembali ke daftar. Mengklik input atau pemilih sengaja mempertahankan perilaku
aslinya. F6 berpindah antar wilayah ruang kerja, tidak termasuk breadcrumb bersarang.
Ini juga keluar dari input SSH; di dialog editor, tombol ini memutar tab, alat,
dan dokumen dialog tersebut, tidak pernah kontrol latar belakang. Pintasan dan input teks lainnya tetap berada pada permukaan tersebut;
Console tidak mencegat perintah yang diketik, teks komposisi, atau event tombol yang sudah ditangani.
Dialog menangguhkan perintah latar belakang. Ruang kerja Files atau SSH yang dipertahankan dan tersembunyi
tidak dapat menjalankan pintasan untuk halaman lain.

Palet perintah menggunakan Prism `CommandPalette`; perilaku tabel dan pencarian bersama
berasal dari Prism `TableViewport` dan `SearchInput`. Bagian Console baru harus menggunakan
primitif ini dan `data-keyboard-region` untuk wilayah yang bermakna. Tombol pencarian/segarkan yang ada
dapat mengekspos `data-console-command`; ruang kerja khusus
mendaftarkan aksi konteks dengan `useConsoleActions`, yang hanya aktif saat terlihat.
Hindari memasang pendengar keydown global lain. Pertahankan callback setiap perintah
berbagi dengan kontrol penunjuknya, dan periksa ulang izin di batas RPC.

## Bukti dependensi dalam topologi {#dependency-evidence-in-topology}

Topologi menggabungkan status proses/kontainer yang terukur dengan hubungan yang dikonfigurasi.
`OmnitronProject.getTopology` menggunakan definisi aplikasi, resolver infrastruktur,
presedensi lingkungan, dan referensi vault stack yang sama dengan pembuat peluncuran.
Diagnostik baca-saja menggunakan metadata bootstrap dan file konfigurasi yang ditangkap;
diagnostik ini tidak pernah mengimpor bootstrap aplikasi atau mengompilasi sumber aplikasi. Metadata
dipertahankan di seluruh serah terima backend. Ketika tidak ada deklarasi yang ditangkap yang tersedia,
dependensi file/lingkungan tetap ditampilkan dan cakupan ditandai tidak lengkap.
Ini mengekstrak endpoint database, Redis, S3, dan layanan yang dideklarasikan serta `dependsOn`.
Tidak ada konfigurasi grafik terpisah yang diperlukan. Layanan bersama menerima tautan dari
setiap konsumen; endpoint eksternal adalah node terpisah dengan status **configured / unknown**
hingga ada bukti runtime independen.
Endpoint loopback lokal dapat cocok dengan kontainer bersama di proyek lain pada
daemon yang sama ketika layanan dan port terpublikasinya mengidentifikasi tepat satu penyedia.
Alamat loopback jarak jauh tetap berada di node fisiknya; kecocokan yang ambigu tetap menjadi
endpoint yang dikonfigurasi. Tampilan sistem membatasi peringatan cakupan khusus aplikasi pada
aplikasi yang ditampilkannya, sementara tampilan proyek mempertahankan cakupan stack mereka.

Pilih node dan buka **Connections** untuk memeriksa penyedia, konsumen, dan
kunci konfigurasi yang membangun setiap hubungan. Panah menunjuk dari konsumen ke
penyedia; tautan kepemilikan bertuliskan **Provisioned for**. Tautan dependensi putus-putus menjelaskan
konfigurasi, bukan lalu lintas terukur. Userinfo, jalur URL, parameter kueri, hash,
dan kredensial tidak pernah masuk ke respons topologi ini. Definisi yang hilang atau
dukungan backend yang tidak tersedia menghasilkan pesan data tidak lengkap alih-alih
grafik kosong yang tampak lengkap.

Ruang kerja sistem menggabungkan aplikasi dan kontainer daemon ini dengan observasi stack
jarak jauh di seluruh proyek; ruang kerja proyek mempersempit inventaris tersebut. Ini bukan pelacakan paket: koneksi
sembarang yang hanya dibuat di dalam kode aplikasi tidak disimpulkan, dan konfigurasi saat ini
dapat berbeda dari proses yang belum dimulai ulang. Kontainer berwarna hijau
mengonfirmasi kesehatannya yang dilaporkan, bukan koneksi setiap konsumen ke kontainer tersebut.

CLI mengembalikan bukti yang sama:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Jalur konsumen/penyedia menyediakan ruang untuk tautan dan menyusun ulang menjadi satu kolom pada layar
sempit. Memilih node menekankan koneksinya; inspektor juga menyediakan
representasi tekstual. Bidang kontrol muncul sekali sebagai ruang kerja sistem,
bukan sebagai proyek aplikasi kosong. Identitas paket membedakannya dari aplikasi pengguna
yang kebetulan bernama `omnitron`.

## Stack teknologi {#tech-stack}

| Lapisan | Pilihan |
| ----- | ------ |
| Framework | React 19 |
| Build | Vite 8 dengan `@vitejs/plugin-react-swc` |
| Routing | `react-router-dom` 7 |
| Komponen UI | `@mui/material` (Emotion), dengan komponen pilihan dari `@omnitron-dev/prism` |
| Klien RPC | `@omnitron-dev/prism/netron` (`createMultiBackendClient`) melalui HTTP + WebSocket |
| Grafik | Prism `Chart` / `useChart` (ApexCharts dimuat malas) |
| Graf | `@xyflow/react` (topologi, grafik dependensi) |
| State | Store `zustand` di `src/stores/` |
| Pemisahan kode | `React.lazy()` per halaman; xterm dimuat bersama SSH; komponen Prism menggunakan subjalur eksplisit |

## Tata letak sistem file {#filesystem-layout}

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
  - `hooks/` — custom React hooks
  - `netron/` — klien Netron dan binding layanan daemon bertipe
  - `auth/` — sesi, izin efektif, dan akses halaman
  - `stores/` — store state zustand
  - `assets/` — ikon
  - `utils/`
  - `stubs/` — stub fs/path untuk modul bawaan Node yang ditarik oleh Prism
:::

## Peta rute {#route-map}

Bilah sisi dan palet perintah menggunakan tujuan, izin, dan lima grup tugas yang sama (**Workspace**, **Delivery**, **Observability**, **Infrastructure**, dan **Administration**). Header menyediakan pemicu berlabel **Commands** (`Ctrl/Cmd+K`) serta menu **Account** yang menampilkan nama pengguna dan peran Anda, pilihan tema eksplisit (**Light**, **Dark**, **Use system theme**), **Keyboard shortcuts**, dan **Sign out**. Daemon memeriksa setiap pembacaan atau tindakan saat Console memanggilnya. Setelah masuk, buka sumber daya berdasarkan ruang kerja dan nama publiknya. Alamat yang tidak valid atau tidak sah menampilkan pemberitahuan tidak tersedia dengan tautan langsung ke halaman arahan pertama yang dapat diakses tanpa memutar ulang kueri yang ditolak; marka buku yang tersimpan memvalidasi izin dan stack yang ada sebelum menavigasi.

| Lokasi | Bagian | Contoh URL |
| --- | --- | --- |
| Sistem | Projects, Nodes, Backups, SSH workspace, Files, Traces, Alerts, Access, Audit, System, dan Settings | `/projects`, `/nodes`, `/backups`, `/audit` |
| Proyek | Applications dan Stacks | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Keduanya | Overview, Agent Studio, Releases, Deployments, Pipelines, Logs, Metrics, Topology, Containers, dan Dashboard Builder | `/` dan `/projects/reports`, `/metrics` dan `/projects/reports/metrics?stack=dev` |

Aplikasi proyek lokal terbuka di bagian **Applications** proyeknya. Deployment jarak jauh membuka stack yang melaporkannya. Proses mandiri milik pengontrol dan dapat diperiksa dari **Overview** sistem. Izin suatu akun untuk memeriksa proses dan izinnya untuk memulai atau menghentikan proses tersebut diperiksa secara terpisah.

## Halaman demi halaman {#page-by-page}

### Ikhtisar {#dashboard}

Pilih proyek dan stack untuk melihat aplikasi-aplikasinya, termasuk yang teramati pada node jarak jauh. Di ruang kerja sistem, inventaris mencakup proses daemon ini. Ringkasan menghitung aplikasi yang online dan stack yang berjalan, serta menjumlahkan CPU dan memori residen yang dilaporkan untuk pilihan tersebut.

Baca **Process** dan **Health** secara bersamaan. Suatu aplikasi dapat berstatus online sementara probe kesehatannya gagal. **Health unknown** berarti pengontrol tidak memiliki pengamatan. Kegagalan yang terkonfirmasi dan aplikasi yang terdegradasi muncul terlebih dahulu. Gunakan kolom pencarian aplikasi (**Filter applications**, tombol Escape membersihkan pencarian sambil mempertahankan fokus) bersama dengan **Needs attention** untuk mempersempit tabel. Aplikasi yang dihentikan menyembunyikan angka placeholder nol untuk CPU, memori, uptime, dan restart; **Resource distribution** hanya mencakup aplikasi yang online. Jika URL memilih stack yang tidak lagi ada di proyek, Overview menampilkan peringatan dengan **View all stacks**. **Metrics** juga ditautkan langsung dari ruang kerja sistem. Dengan akses yang sesuai, nama lokal membuka aplikasi tersebut dan nama jarak jauh membuka stack yang melaporkannya.

Bentangkan **Resource distribution** untuk membandingkan enam pembacaan CPU atau memori terbesar dalam pilihan tersebut. Mulai Console 0.4.13, judul dan ikon chevron berbagi satu tombol alih. Pengguna papan ketik dapat memfokuskannya dengan Tab dan mengalihkannya dengan Enter atau Space. Skalanya mengikuti pembacaan terbesar. CPU dapat melebihi 100% saat beberapa core digunakan. Penyegaran yang gagal mengidentifikasi sumbernya dan mempertahankan pembacaan terakhir yang tersedia. Sebelum pembacaan inventaris pertama berhasil, Console menampilkan galat dan menawarkan **Retry**. Polling berkala dijeda saat tab tersembunyi.

### Daftar & detail aplikasi {#apps-list--detail}

Buka **Applications** di dalam suatu proyek. Setiap baris mengidentifikasi satu deployment beserta stack, status proses, kesehatan yang teramati, instans, PID, uptime, CPU, dan memorinya. Cari berdasarkan nama aplikasi atau stack, atau saring berdasarkan status proses. Menghapus penyaring tersebut akan memulihkan inventaris di dalam stack yang dipilih.

Untuk aplikasi lokal, **Overview** menampilkan pengukuran proses, pool proses yang dideklarasikan, dan pemeriksaan kesehatannya. **Logs** menampilkan entri log dan penyaring levelnya, terbuka langsung untuk runtime yang dipilih serta mempertahankan penyaring daftar Anda sebelumnya saat Anda kembali. **Metrics** memuat riwayatnya saat dibuka. Operator dengan izin yang sesuai dapat memulai aplikasi yang dihentikan, memulai ulang atau menghentikan aplikasi yang sedang berjalan, atau menyegarkan pengamatan. Setiap baris memvalidasi handle aplikasi terkualifikasinya dan menahan kunci sinkron per-handle selama proses berlangsung sehingga klik bersamaan pada satu proses tidak dapat menggandakan perintah sementara baris lainnya tetap responsif; galat tetap terbatas pada proyek, stack, dan handle tersebut. Jika perintah mengalami batas waktu habis atau kehilangan pengakuan RPC-nya, Console menyarankan untuk memeriksa proses sebelum mencoba lagi dan menyegarkan inventaris alih-alih melaporkan kegagalan sebagai kepastian. Tindakan siklus hidup jarak jauh merupakan milik stack target.

### Stack {#stacks}

**Stacks** menampilkan kartu untuk cakupan saat ini, termasuk status runtime, aplikasi yang online dan terkonfigurasi, serta jumlah node.

Buka sebuah stack untuk memeriksa runtime-nya. Ringkasan menampilkan kesiapan, cakupan (termasuk `X/Y nodes observed` saat inventaris aplikasi bersifat parsial), kesehatan replikasi (menandai `Check replication on N node(s)` saat sebuah node melaporkan tingkat keparahan atau galat terakhir meskipun dengan antrean saat ini), serta setiap kegagalan yang teramati atau masalah pelestarian (`Not ready`). **Runtime** mencantumkan aplikasi dan infrastruktur bersama tombol alih **Process details** yang menjaga kolom PID, uptime, dan single-instance tetap diciutkan hingga diminta. **Releases & history** memuat bukti peluncuran dan hasil yang tercatat secara lazy saat dibuka serta hanya melakukan polling status rilis selama aktif. **Configuration** menampilkan deklarasi dan kebijakan infrastruktur. Bagi operator dengan izin perubahan, tab ini menjadi **Configuration & actions**. Mulai, deploy, dan hentikan menggunakan jalur peninjauan dan otorisasi normal.

Stack dengan penghentian bertanda tangan yang terkonfirmasi menawarkan **Resume installed apps** kepada operator. Halaman detail menampilkan tanda terima setiap target, aplikasi yang terkonfirmasi, dan alasan kegagalan. Setelah pemulihan parsial atau tanda terima lama, **Review new stop…** membuka inventaris untuk peninjauan baru. Lihat [Lanjutkan aplikasi yang terpasang](./projects.md#resume-installed-applications).

**Diagnose**, pada kartu stack atau halaman detailnya, membuka laporan kesiapan sesuai permintaan. Fitur ini terpisah dari Start: ia tidak pernah memprovisikan layanan, memulai aplikasi, mengeksekusi perintah kesehatan kontainer, atau menerapkan migrasi. Indikator progres langsung muncul; hasilnya menyertakan waktu pengamatan, alasan masing-masing, dan tindakan berikutnya. **Needs attention** menyembunyikan pemeriksaan yang terverifikasi. Penyegaran yang gagal mempertahankan laporan sebelumnya dan menandainya sebagai kedaluwarsa.

Laporan tersebut membedakan **Verified**, **Planned change**, **Blocked**, dan **Not verified**. Kontainer PostgreSQL yang belum ada dapat menjadi pembuatan yang direncanakan; nama yang dimiliki oleh stack lain atau port yang sudah terpakai merupakan penghambat. Image yang hilang memerlukan pull; volume bernama yang hilang akan dimulai dalam keadaan kosong. Bind mount yang hilang menghambat startup alih-alih diperlakukan sebagai direktori konfigurasi kosong yang dapat digunakan.

Diagnosis baca-saja menggunakan deklarasi bootstrap yang tersimpan dan konfigurasi aplikasi statis saat ini. Deklarasi yang hilang atau berubah tetap tidak terverifikasi. Administrator dapat menggunakan **Refresh declarations…**, yang secara eksplisit mengimpor kode proyek tepercaya dalam proses terisolasi, lalu mengulangi diagnosis. Ini adalah izin yang terpisah dari melihat laporan.

Implementasi pertama memeriksa prasyarat Docker lokal. Untuk stack jarak jauh, pemeriksaan ini memvalidasi konfigurasi dan penempatan tetapi secara eksplisit membiarkan prasyarat host target tidak terverifikasi; pemeriksaan ini tidak pernah menggunakan Docker workstation ini sebagai bukti untuk node jarak jauh. Gunakan diagnostik Nodes dan `omnitron infra inspect project/stack` untuk bukti RPC dan layanan host pelengkap. Kredensial basis data, skema, migrasi, dan keberhasilan startup aplikasi tetap berada di luar pemeriksaan ini.

Rasio stack dan aplikasi masing-masing berarti **berjalan / terkonfigurasi** dan **deployment online / terkonfigurasi**. Proyek dengan satu stack jarak jauh yang berjalan dan satu stack lokal yang dihentikan menampilkan `1/2 stacks`, dan enam aplikasi yang dideklarasikan di kedua stack menampilkan `6/12 apps`. Memilih hanya stack lokal memberikan `0/1` dan `0/6`. Footer dan dasbor membaca stack dan aplikasi dari respons inventaris yang sama; jawaban yang terlambat tidak dapat menggantikan penghitung ruang kerja lain. Pengamatan yang gagal mempertahankan hitungannya dengan penanda kedaluwarsa. Menu ruang kerja menampilkan total stack yang terkonfigurasi untuk proyek tidak aktif alih-alih menyajikan status yang tidak teramati sebagai status aktif.

Kartu rilis stack lokal melabeli pilihan tahan lamanya sebagai **Release for next start**. Buka **Deploy release…** untuk memeriksa sebuah rilis. **Prepare release** memverifikasi berkas-berkasnya sebelum jendela pemeliharaan. Jika deklarasi kandidat hilang atau kedaluwarsa, administrator dapat memilih **Update declarations…** untuk rilis dan stack tersebut. Dialog memeriksa penerimaan kembali setelah pengambilan. **Inspect stack** membuka target saat prosesnya yang berjalan saat ini harus dihentikan. Setelah penghentian terkonfirmasi, **Deploy** memulai kode yang dipilih. **Use working tree…** muncul pada stack lokal yang dihentikan yang mengizinkan peluncuran dari sumber. Tindakan ini memulai stack dari direktori terdaftarnya dan mengubah pilihan untuk mulai ulang di masa mendatang.

Pada **Review stop…**, aktifkan **Keep infrastructure** untuk hanya menghentikan aplikasi. Konfirmasinya berubah menjadi **Stop applications**, dan inventaris melabeli sumber daya yang dipertahankan sebagai **Containers kept**. Jika opsi ini dimatikan, **Stop stack** menghapus daftar **Containers to remove** setelah aplikasi keluar. Mengganti mode akan membuang tinjauan sebelumnya dan memperoleh digest baru; konfirmasi tetap dinonaktifkan saat tinjauan pengganti sedang dimuat, belum lengkap, atau tidak didukung oleh pengontrol. Pemirsa dapat memeriksa inventaris yang sama tetapi tidak dapat mengeksekusi penghentian mana pun. Kontainer yang dipertahankan tetap terlihat dalam diagnostik runtime meskipun status aplikasi adalah **Stopped**. Tidak satu pun mode menghapus rilis yang dipilih, dan keduanya menonaktifkan pelanjutan aplikasi otomatis hingga ada perintah mulai yang eksplisit.

ID yang dipilih adalah maksud peluncuran. Kesehatan aplikasi saat ini dan bukti rilis apa pun dari pemilik menggambarkan eksekusi aktual. Catatan transfer atau ID yang dipilih saja tidak dapat memastikan bahwa setiap proses yang berjalan memuat rilis tersebut. Lihat [Sematkan stack lokal](./releases.md#pin-a-local-stack) untuk CLI dan batasan pemulihan data.

### Log {#logs}

Penampil global mencakup log aplikasi lokal dan yang direplikasi. Pilih satu handle aplikasi secara spesifik dan, secara opsional, node remote yang terdaftar. Bawaannya tetap berupa log daemon; memilih **All Apps** akan menghapus filter aplikasi tersebut.

**Nodes → Diagnostics → Running on this node → Logs** meneruskan informasi aplikasi dan node registri ke `/logs?app=…&node=…`. Ini berfungsi untuk aplikasi yang proyek produksinya tidak terdaftar di mesin lokal. Diagnostik yang sama menampilkan keputusan kesehatan setiap aplikasi dan pemeriksaan individualnya secara terpisah dari status prosesnya: proses yang online masih dapat memiliki antrean email yang tidak sehat.

Diagnostik melaporkan transport RPC, autentikasi, kesegaran heartbeat, dan waktu percobaan ulang secara terpisah dari backlog replikasi dan acknowledgment. Kegagalan pembacaan tetap mempertahankan penyebabnya alih-alih tampil sebagai antrean kosong atau node yang belum diperiksa. Perbaikan historis menampilkan jumlah terverifikasi dan dipulihkan secara terpisah; jurnal rekonsiliasi yang tidak dapat dibaca tetap ditampilkan sebagai peringatan. Interpretasi yang sama tersedia melalui `omnitron node check <id>`; lihat [diagnostik operasional](./diagnostics.md#rpc-connection-and-replication).

Diagnostik memisahkan kanal replikasi dari relay telemetri opsional. Setiap node yang telah diperbarui mengekspos observasi relay-nya: controller dapat melaporkan agregator basis data lokal; worker secara eksplisit melaporkan **not applicable** dan mengarah ke replikasi yang persisten (durable). Endpoint yang tidak ada pada backend versi lama tetap berstatus **unavailable**, begitu pula dengan kesalahan autentikasi dan konektivitas. CLI dan Console menafsirkan kontrak yang sama; ketiadaan data tidak pernah diubah menjadi pembacaan sehat atau tanpa kehilangan data yang dibuat-buat.

Mode live melakukan polling ke `OmnitronLogs.streamLogs`; rentang waktu dan halaman yang lebih lama menggunakan `queryLogs`. Keduanya menerapkan filter node, aplikasi, level, dan label yang sama. Paginasi riwayat membekukan batas `from` dan `to` serta membaca ulang baris batas di setiap halaman; jika riwayat bergeser di bawah kursor, Console akan meminta Anda menyegarkan tampilan alih-alih melewati atau menduplikasi entri. Menghapus filter tetap mempertahankan parameter URL proyek dan stack yang dipilih. Pencarian aplikasi, node, dan pesan tetap terlihat. **Filters** membuka label, level, rentang waktu, dan perintah CLI yang dapat disalin; angkanya menunjukkan grup filter lanjutan yang aktif meskipun panel dalam keadaan diciutkan. Menciutkan panel ini tidak mengatur ulang kueri. Pesan menempati baris terpisah pada layar sempit dan dapat diperluas dengan Enter, Space, atau penunjuk (pointer), termasuk entri tanpa metadata terstruktur. Warna teks dan tingkat keparahan mengikuti tema terang atau gelap yang aktif.
Pencarian mencocokkan teks pesan literal dalam rekaman yang tersimpan. Filter level mencocokkan setiap level yang dipilih secara persis pada tampilan live maupun historis. Pilih `unknown` untuk menemukan pesan yang sumbernya tidak menyertakan tingkat keparahan yang dapat dikenali. Untuk pilihan yang sama pada node remote, gunakan `omnitron logs <app> --node <node> --level unknown`. Filter CLI berperingkat seperti `--level warn` juga menyertakan tingkat keparahan yang lebih tinggi. Perluas sebuah baris untuk memeriksa node sumbernya, metadata terstruktur, dan—jika `traceId` tersedia—langsung melompat ke trace terdistribusi tersebut di **Traces** tanpa kehilangan filter log Anda.

Kontrol salin menyediakan perintah `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` untuk cakupan aplikasi/node yang dipilih. Filter pencarian, level, dan waktu tidak disertakan dalam perintah dasar tersebut; opsi CLI `--grep` adalah ekspresi reguler.

### Metrik {#metrics}

**Metrics** menggunakan grafik Prism untuk CPU dan memori residen, dengan jendela waktu 5 menit, 15 menit, dan 1 jam. Bucket masing-masing merupakan rata-rata 10 detik, 30 detik, dan 1 menit. Label waktu menggunakan zona waktu lokal peramban; nilai byte menggunakan unit biner (KiB, MiB, GiB). CPU tidak dibatasi hingga 100%.

Di ruang kerja sistem, kartu-kartu meringkas proses controller. Di dalam sebuah proyek, kartu menghitung aplikasi pada stack yang dipilih, menggunakan inventaris yang sama dengan **Applications**. Riwayat mempertahankan identitas metrik, aplikasi, dan node pelapor. Alias stack remote diresolusi dari deployment stack dan registri node; nama aplikasi yang cocok di mesin lain tidak disertakan. Total aplikasi adalah bawaan; baris proses turunan (child-process) bersifat opsional (opt-in) dan tidak boleh ditambahkan ke total induk.

- Pilih chip seri dengan penunjuk atau papan ketik untuk menyembunyikan/menampilkannya, dan bandingkan sumber CPU serta memori berlabel secara langsung (termasuk pembacaan ringkas yang aksesibel pada viewport seluler).
- **Data** membuka tabel yang dapat digulir dengan papan ketik berisi nilai terbaru, rata-rata (mean), puncak (peak), jumlah sampel, dan waktu sampel terakhir. Rata-rata dan puncak menggambarkan bucket yang dikembalikan, bukan nilai ekstrem tingkat peristiwa mentah.
- Bucket yang hilang akan memutus garis grafik. Jendela yang kosong dan kueri yang gagal memiliki status berbeda; penyegaran yang gagal mempertahankan grafik sebelumnya disertai peringatan yang terlihat.
- **Live** mengontrol polling 10 detik. Penyegaran manual tetap tersedia. Mengubah cakupan atau jendela waktu akan memuat pilihan tersebut satu kali meskipun Live sedang dijeda.
- Ingesti log secara eksplisit berlaku untuk seluruh daemon. Panel opsional **Log store** menampilkan jumlah kumulatif untuk semua proyek, terlepas dari jendela waktu yang dipilih. Pemindaian penyimpanannya hanya berjalan saat panel dibuka, maksimal sekali per menit secara otomatis.

Gunakan [Dashboard Builder](#dashboard-builder) di kedua ruang kerja untuk menyusun panel. Grafik CPU dan memorinya menggunakan observasi tersimpan yang sama seperti halaman **Metrics** proyek.

### Topologi {#topology}

Aksi **Workspace** membuka [editor target](./topology.md): draf berversi, validasi penempatan, bukti koneksi, dan penerimaan yang ditinjau. Target yang diterima terpisah dari konfigurasi deployment dan restart; migrasi runtime tidak dijalankan oleh editor.

`/topology` adalah diagram deployment yang dibangun dari `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status`, dan `OmnitronInfra.listContainers`. Halaman ini menampilkan mesin, aplikasi, layanan yang telah diprovisikan, dan gateway dari stack yang dipilih. Garis penghubung (edge) merepresentasikan kepemilikan/ketergantungan layanan yang dideklarasikan, bukan lalu lintas jaringan yang teramati. Pembacaan yang tidak lengkap diberi label secara eksplisit.

Grafik dibuka pada skala yang mudah dibaca (100% ketika satu kartu muat), alih-alih mengecilkan seluruh deployment ke dalam jendela. Kartu Prism yang ringkas menampilkan nama, status, dan pembacaan utama; daftar proses, pengidentifikasi image, dan konfigurasi lengkap tetap berada di inspektor. Grafik ketergantungan menggunakan jalur konsumen/penyedia dengan ruang perutean yang jelas; pada layar sempit tampilannya menjadi satu kolom. Grafik tanpa bukti ketergantungan menggunakan kisi yang ringkas. Inspektor Connections menjelaskan bukti untuk setiap tautan.

Bilah alat menyediakan pencarian node, tampilan grafik dan daftar, perbesaran (zoom), kunci penempatan, layar penuh, dan penyegaran. **Fit graph** menampilkan setiap node. Klik persentase untuk kembali ke skala yang mudah dibaca. Seret kanvas untuk menggeser (pan), cubit untuk memperbesar/memperkecil, atau tahan Ctrl/Command sambil menggulir untuk melakukan zoom. Saat kanvas memiliki fokus, tombol panah menggeser tampilan, `+` dan `-` melakukan zoom, `0` menyesuaikan grafik agar pas, dan `1` mengembalikan tampilan yang mudah dibaca. Minimap memiliki inset di sekitar viewport-nya dan muncul ketika kanvas memiliki ruang yang cukup, termasuk saat inspektor sedang terbuka.

Seret kartu untuk memosisikannya ulang. Kartu yang sedang fokus bergerak dengan tombol panah. Tahan Shift untuk memindahkannya lebih jauh. **Lock node positions** mencegah pergerakan yang tidak disengaja. Penempatan bertahan melewati polling dan muat ulang di peramban ini untuk proyek dan stack yang dipilih. **Arrange nodes** menghapus penempatan tersebut dan memulihkan tata letak responsif. Mencari atau memilih node membawanya ke dalam tampilan pada skala yang mudah dibaca. Memindahkan kartu hanya mengubah posisinya di peta.

Tautan yang dideklarasikan menggunakan port yang berbeda dan berbelok menghindari kartu yang menghalangi. Ketergantungan bersama menggunakan jalur terpisah. Koneksi antar kartu di kolom yang sama menggunakan ruang kosong di sampingnya. Kanvas lebar menempatkan grup deployment secara berdampingan. Layar sempit menampilkan satu kolom. Pilih sebuah node untuk menyorot tautan langsungnya atau pilih **Focus links** untuk mengisolasinya. Buka **Connections** untuk melihat bukti yang tercatat. Jika sebuah kartu menghalangi rute, relasinya tetap tersedia dalam daftar ini.

Memilih sebuah node akan membuka inspektor di samping grafik pada jendela lebar dan modal sheet pada jendela sempit. Tab Prism menyediakan ringkasan, koneksi, konfigurasi, metrik, dan log yang tersedia. Riwayat CPU/memori untuk aplikasi lokal berasal dari layanan metrik, bukan dari sampel yang dibuat saat laci dibuka. Pembacaan diperbarui seiring polling; mengubah cakupan akan menghapus pilihan lama. Kapasitas host yang tidak diketahui tidak dirender sebagai pengukur (gauge). Kontrol siklus hidup lokal mengikuti izin Console; aplikasi remote tetap dikelola melalui stack pemiliknya.

### Kontainer {#containers}

`/containers` di ruang kerja Omnitron menampilkan inventaris Docker controller ini, termasuk kontainer control-plane dan kontainer yang belum ditetapkan. Di dalam proyek, **All stacks** menampilkan kontainer lokal yang dimiliki proyek tersebut serta tautan ke stack remote-nya. Pemilihan stack lokal mempersempit tabel ke label kepemilikan yang terdaftar. **Local total** menghitung jumlah baris dalam cakupan tersebut.

Memilih stack remote atau klaster menampilkan infrastruktur baca-saja yang dikelompokkan berdasarkan node, dengan observasi yang sama seperti halaman detail stack. Setiap baris yang tersedia menampilkan layanan dan kontainer, beserta port yang dilaporkan, siklus hidup, kesehatan, dan pengaturannya. Sebuah node dapat melaporkan inventaris kosong. Inventaris yang tidak tersedia menampilkan cakupannya dan alasan apa pun yang dilaporkan. Perluas **Configured services** untuk memeriksa deklarasi yang status runtime-nya belum teramati.

Akses langsung memuat lokasi stack yang hilang melalui penyimpanan proyek bersama. Lokasi yang tidak diketahui menampilkan status memuat; pembacaan yang gagal menjelaskan kegagalannya dan menawarkan opsi Coba Lagi (Retry). Halaman ini tidak pernah memperlakukan metadata stack yang tidak tersedia sebagai bukti bahwa tidak ada stack remote. Bilah status menangani penyegaran berkelanjutan, dan pembaca bersamaan berbagi satu permintaan yang sama.

Inventaris menampilkan status yang teramati, image, kesehatan, port yang dipublikasikan, dan cakupan. **Not reported** tidak menandakan kondisi sehat. Periksa log langsung dari baris. Memulai, menghentikan, menghapus, dan memuat log mengikat setiap mutasi ke ID Docker persis dari kontainer yang ditinjau (`expectedContainerId`), menampilkan progres pada kontainer yang terdampak, dan mencegah aksi duplikat bersamaan sehingga klik yang sudah usang tidak dapat bekerja pada kontainer yang dibuat ulang. Setelah permintaan siklus hidup, Console menyegarkan inventaris yang teramati sebelum mengaktifkan aksi lain. Batas waktu habis (timeout) atau RPC yang terputus berarti acknowledgment tidak tersedia: operasi mungkin sudah selesai dijalankan. Console menampilkan ketidakpastian tersebut dan tidak pernah mengulang mutasi secara otomatis. Jika penyegaran juga gagal, tabel mempertahankan inventaris terakhir dengan kesalahan baca terpisah; periksa kondisi saat ini sebelum mencoba lagi. Kegagalan lainnya tetap mempertahankan alasan yang dilaporkan. Aksi siklus hidup tetap mematuhi peran dan kepemilikan. Indikator **Read only** menjelaskan pembatasan klaster atau platform; arahkan fokus ke sana untuk memeriksa alasannya.

### Deployment {#deployments}

Buka **Deployments** di ruang kerja sistem untuk melihat transfer dan start yang tercatat di seluruh proyek. Pilih proyek atau stack untuk mempersempit tabel. Stack yang tercatat dengan pemilik yang diketahui akan tertaut ke stack proyek tersebut. Buka **Stacks** untuk memeriksa kondisinya saat ini, **Releases** untuk memilih build, atau **Audit** untuk riwayat peristiwa lengkap.

Tabel bawaan menampilkan start terbaru yang tercatat per stack, termasuk sumber, aktor, dan rilisnya jika tercatat. Hal ini tidak membuktikan apa yang sedang berjalan saat ini. Tabel aplikasi lama (legacy) yang terpisah mempertahankan rekaman terdahulu, di mana label versi yang diminta dan status keberhasilannya tidak membuktikan adanya deployment artefak. Jalur mutasi lamanya dinonaktifkan baik di RPC maupun di Console; gunakan alur kerja rilis/stack untuk melakukan deployment atau kembali ke rilis sebelumnya.

Observasi transfer mengikuti proyek dan stack yang dipilih, termasuk konfigurasi yang diimpor. Setiap baris menampilkan node, aplikasi, fase terakhir, dan pesan diagnostik. **Transfer details** menampilkan ID operasi, waktu observasi, dan ID rilis jika ada. Observasi yang usang atau terputus menunjukkan bahwa penyelesaiannya tidak diketahui. Controller versi lebih lama dapat mengembalikan observasi tanpa atribusi, yang memiliki daftar terpisah yang dapat diperluas. Halaman ini hanya meminta tampilan yang diizinkan untuk pengguna saat ini. CLI mengekspos observasi yang sama melalui `omnitron stack progress`.

### Peringatan {#alerts}

Buka **Peringatan** di navigasi global untuk melihat peringatan di semua ruang kerja. Saat bilah status menampilkan jumlah peringatan yang aktif (*firing*), pilih angka tersebut untuk langsung membuka **Peringatan Aktif** di `/alerts#firing`. Hal ini juga berlaku dari ruang kerja proyek. Tautan bilah status memerlukan izin untuk membaca ringkasan peringatan, peringatan aktif, dan aturan.

Notifikasi desktop dan suara menggunakan izin baca peringatan aktif. Pembacaan pertama yang berhasil akan mencatat peringatan apa saja yang sudah aktif. Peringatan berikutnya pada atau di atas tingkat keparahan yang dipilih di **Pengaturan** dapat memberi tahu Anda dari halaman mana pun, termasuk tab latar belakang. Mencabut akses atau keluar akan membuang pembacaan yang tertunda. Sesi yang baru diberi otorisasi dimulai dengan daftar peringatan aktifnya sendiri.

Daftar aktif menampilkan hingga 100 peringatan aktif terbaru, beserta tingkat keparahan, pesan, dan waktu pemicuannya. Peringatan yang telah diakui (*acknowledged*) tetap berada di daftar hingga terselesaikan. Jika peringatan selesai sebelum Anda membuka tautan, bagian tersebut menampilkan bahwa tidak ada peringatan aktif. Mengakui peringatan dan menyunting aturannya masing-masing memerlukan izin yang sesuai; pembaruan dan penghapusan aturan mengirimkan `expectedRevision` optimistik sehingga penyuntingan bersamaan gagal secara bersih alih-alih saling menimpa secara diam-diam.

Panel geser **Notifikasi** terpadu (dibangun dengan `NotificationCenter` dari Prism) menggabungkan notifikasi peringatan dan alur dalam satu umpan serta menyinkronkan tanda terima baca pribadi per akun di seluruh tab melalui `OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead`, dan peristiwa dorong `daemon.inbox_changed`. Dialog tinjauan menggunakan `ReviewDialog` dari Prism sehingga judul dan tindakan konfirmasi tetap terlihat saat menggulir inventaris yang panjang.

### Pipeline {#pipelines}

Buka **Pipeline** untuk menyunting definisi dan **Eksekusi** untuk memeriksa langkah-langkah dari eksekusi yang tercatat. Ruang kerja yang dipilih memfilter definisi berdasarkan targetnya saat ini dan memfilter eksekusi berdasarkan target yang disimpan saat admisi; Anda dapat mencari eksekusi secara langsung dan memeriksa nama otomasi asli setiap eksekusi beserta cakupan targetnya. Definisi dengan target di beberapa tumpukan muncul di setiap ruang kerja yang cocok. Tanda terima lama yang hanya memiliki proyek muncul di bawah **Semua tumpukan** untuk proyek tersebut. Dari eksekusi yang terhenti, gunakan **Periksa tanda terima jarak jauh** untuk memeriksa target atau **Lanjutkan langkah yang tersisa** untuk melanjutkan pekerjaan yang telah ditinjau.

### Trace {#traces}

`/traces` adalah penampil trace terdistribusi bercakupan sistem yang didukung oleh `OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace`, dan `OmnitronTraces.getServiceMap`. Menavigasi dari `traceId` entri log akan langsung membuka dan memuat trace yang cocok dalam satu kueri sambil mempertahankan konteks navigasi. Kedua RPC daftar dan peta layanan berjalan secara paralel melalui `Promise.allSettled` pada polling 15 detik (dengan penyegaran manual melalui tombol bilah alat atau `R`), sehingga kegagalan pada satu endpoint memunculkan peringatan tanpa mengosongkan tampilan lainnya.

Filter daftar trace terbaru (hingga 50 trace yang cocok, dipaginasi melalui `AdminDataTable`) berdasarkan **Layanan**, **Operasi**, dan **Durasi min (ms)**, atau atur ulang semua filter dalam satu klik. Membuka baris trace menampilkan hierarki **SpanWaterfall** yang menunjukkan layanan, operasi, bilah linimasa relatif, durasi, serta chip status `ok` / `error` untuk setiap span. Di samping daftar, **Peta Layanan** menabulasikan jumlah panggilan sumber-ke-target, latensi rata-rata, dan persentase galat (disorot ketika tingkat galat melebihi 5%).

### Node {#nodes}

`/nodes` — inventaris node armada. Per node:
- Status, nama host, stempel waktu terakhir terlihat.
- Bilah waktu aktif (90 hari segmen hijau/kuning/merah — didukung oleh `getUptimeBar`).
- Waktu pemeriksaan kesehatan terbaru yang tercatat diperbarui bersama status node, secara independen dari agregasi historis yang lebih lambat. Pembacaan riwayat yang tidak tersedia tetap mempertahankan bukti terakhir dan menampilkan peringatan.
- Uji konektivitas SSH.
- Tindakan per node: kuras (*drain*), hapus, sunting.
- Menyunting host, port SSH, pengguna, atau metode autentikasi node akan menghapus draf kredensial SSH yang telah dimasukkan dan memblokir **Simpan** hingga kunci yang terdaftar atau kata sandi dipilih secara eksplisit untuk tujuan baru tersebut; kunci yang ditemukan tidak pernah dipilih secara otomatis. Mengganti nama node tetap mempertahankan kredensial tersimpannya. Mengganti kunci terenkripsi memerlukan frasa sandi baru atau mencentang opsi untuk menghapus frasa sandi tersimpan secara eksplisit. Kehilangan akses penemuan kunci hanya menghapus kolom kunci dan frasa sandi.
- **Diagnostik** melaporkan partisipasi kluster, aplikasi node yang tidak sehat (menganggap kedaluwarsa pemeriksaan kesiapan yang sudah usang alih-alih menampilkan kelulusan lama sebagai kondisi terkini), serta operasi penerima yang diiklankan oleh backend tersebut; filter node yang tidak sehat tetap menjaga fokus saat menyelidiki diagnostik bercakupan. Bukti partisipasi yang hilang dari daemon yang lebih lama ditampilkan sebagai tidak diketahui.

Di **Node → Pembaruan backend terkelola**, administrator memilih build dan urutan server. **Siapkan dari katalog pengendali** mendistribusikan runtime tersegel yang cocok ke setiap server. Persiapan langsung mengembalikan tautan dan menampilkan progres kualifikasi. Tinjau kandidat, pemilik, dan target rollback setiap server sebelum memilih **Terapkan rencana yang ditinjau**. Peninjau dapat membuka kembali tanda terima untuk melihat apa yang telah selesai dan di mana eksekusi berhenti. Lihat [serah terima armada](./backend-handoff.md#upgrade-a-fleet-of-managed-backends) untuk penyiapan artefak, perintah CLI, dan pemulihan.

### Pencadangan {#backups}

Buka **Infrastruktur → Pencadangan** (`/backups`, cakupan sistem) untuk memeriksa cakupan pencadangan, catatan arsip, dan tanda terima operasi tanpa menjalankan mutasi. Halaman ini memerlukan setidaknya salah satu dari `OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups`, atau `OmnitronBackups.listOperations`. Setiap tab dimuat secara independen saat dibuka dengan tombol **Segarkan** manual dan menyembunyikan baris sebelumnya jika pembacaan gagal:

- **Cakupan** (`getBackupStatus`): peringatan jeda admisi atau operasi yang belum dikonfirmasi, jadwal yang dikonfigurasi (eksekusi berikutnya, hasil kelulusan terakhir, kegagalan, jumlah yang dilewati dan dikecualikan), pengecualian terjadwal, dan cakupan per tumpukan.
- **Arsip** (`listBackups`): tabel yang dapat dicari berdasarkan asal, basis data, bucket, atau ID arsip dengan tanggal UTC dan ukuran, yang secara eksplisit mencatat asal lama yang tidak tercatat dan cakupan isi objek.
- **Operasi** (`listOperations`): tanda terima pencadangan/pemulihan yang tertunda dan telah ditinjau, termasuk ID operasi dan status `Reviewed · outcome still unknown`.

Catatan arsip dan nama jadwal yang ditampilkan berasal dari indeks pengendali; keduanya tidak memverifikasi keterjangkauan tujuan maupun membuktikan kesiapan pemulihan. Gunakan [`omnitron backup`](./cli.md#backups) untuk mutasi dan pemulihan operasional.

### Proyek {#projects}

`/projects` adalah registri proyek bercakupan sistem, yang disegarkan setiap 15 detik saat tab terlihat dan dicerminkan oleh pengalih ruang kerja di header. Cari proyek terdaftar berdasarkan nama atau jalur; setiap kartu menampilkan nama tampilan dan pengidentifikasi registri proyek, jumlah tumpukan aktif versus total tumpukan terdaftar (memisahkan sumber konfigurasi utama dan yang diimpor), jalur direktori absolut, tumpukan yang diaktifkan, dan usia pendaftaran; memilih kartu akan membuka ruang kerja proyek tersebut. Penyuntingan pendaftaran melindungi dari tinjauan usang ketika metadata proyek berubah secara bersamaan.

Tindakan yang tersedia mengikuti izin `OmnitronProject`:

- **Buat proyek** (`reviewProjectCreation` dan `createProject`) — membuat kerangka proyek awal yang telah ditinjau.
- **Tambahkan proyek yang ada** (`addProject`) — mendaftarkan direktori repositori yang sudah ada yang berisi konfigurasi Omnitron (setelah pratinjau dengan `omnitron init --existing --check`).
- **Impor tumpukan** (`importConfiguration`) — melampirkan konfigurasi tumpukan subdirektori ke dalam proyek yang dipilih.
- **Pengaturan proyek** (`updateProject`) — memperbarui jalur repositori terdaftar dan mencantumkan konfigurasi tumpukan yang terlampir.
- **Hapus proyek** (`removeProject`) — membatalkan pendaftaran proyek tanpa menghapus berkas apa pun di disk. Penghapusan tetap dinonaktifkan selama `runningStacks > 0` hingga semua tumpukan yang berjalan di proyek tersebut dihentikan.

### Sistem {#system}

Buka `/system` untuk memeriksa host yang menjalankan daemon. **Host** memilih daemon yang terhubung atau node mesh terdaftar ketika peran Anda mengizinkan pembacaan jarak jauh. Node dan tab detail yang dipilih tercantum di URL. Setiap pembacaan mengidentifikasi host pelapor, waktu pengumpulan, dan durasi. **Langsung** melakukan polling setiap lima detik saat tab terlihat. Jeda fitur ini untuk membandingkan angka atau gunakan **Segarkan cuplikan sistem** untuk satu kali observasi.

Di Omnitron 0.4.15, **Periksa penyimpanan** membuka pembacaan perangkat keras saat host yang dipilih melaporkan gangguan. Pada tab **Penyimpanan**, status perangkat keras dan kapasitas sistem berkas tetap terlihat secara independen. Anda dapat melihat berapa banyak anggota cermin (*mirror*) yang tersinkronisasi meskipun sistem berkas memiliki banyak ruang kosong. Lihat [Mendiagnosis cermin yang terdegradasi](diagnostics.md#host-storage-health).

Pengendali meminta cuplikan milik node yang dipilih melalui mesh terautentikasi. Kedua ujung harus mendukung pembacaan ini. Jika node yang lebih lama menolak kredensial mesh, halaman ini akan menyebutkan nama node dan izin yang perlu diperiksa. Peninjau (*viewer*) dapat memilih node. Kredensial node hanya dapat menjawab untuk host-nya sendiri.

Beban CPU, memori yang dikomit, mount yang paling penuh, dan throughput jaringan berbagi ringkasan yang ringkas. **Ikhtisar** mencakup waktu aktif host dan daemon, memori proses, build yang dilaporkan, dan beban per inti yang dapat diperluas. **Penyimpanan** mencantumkan semua mount yang dilaporkan berdasarkan utilisasi beserta byte yang tersedia. **Jaringan** mencantumkan antarmuka eksternal yang dilaporkan beserta kedua keluarga IP dan kecepatan tautan. Pada peer yang telah diperbarui, laju mengagregasi antarmuka eksternal aktif setelah sampel tersedia. Peer yang lebih lama melaporkan cakupan pengambilan sampel jaringan aslinya.

Cuplikan parsial menyebutkan setiap pengumpul yang hilang beserta alasannya. Peer yang tidak tersedia tetap mempertahankan observasi terakhirnya dengan peringatan. Mengganti host akan menghapus pembacaan sebelumnya. Cuplikan yang berusia lebih dari 15 detik ditandai usang. Jam jarak jauh yang maju lebih dari 15 detik dilaporkan secara terpisah. CLI dan agen dapat memperoleh cuplikan yang sama dengan `omnitron --json system --node <id>`.

### Pembuat Dasbor {#dashboard-builder}

Buka `/dashboard-builder`, pilih dasbor, lalu pilih **Edit layout**. **Add panel** memungkinkan Anda memilih jumlah aplikasi dan total sumber daya, riwayat CPU atau memori yang disimpan, kegagalan dan restart, runtime controller, atau peringatan yang sedang aktif. Atur judul, lebar, dan nama aplikasi persis yang bersifat opsional. Panel aplikasi mengikuti proyek dan stack yang dipilih. Panel controller mengidentifikasi cakupannya secara eksplisit.

Gunakan opsi panel untuk mengeditnya, memindahkannya ke posisi lebih awal atau lebih akhir (termasuk pemindahan langsung lewat keyboard dengan perlindungan konflik terhadap pengeditan tata letak secara bersamaan), atau menghapusnya. Tindakan ini dapat dijalankan melalui keyboard. Kartu akan menyusun ulang menjadi satu kolom pada layar sempit. Tindakan **Data** pada grafik membuka observasi persis di baliknya. Grafik historis menggunakan sampel yang disimpan beserta stempel waktu aslinya. Sampel yang hilang akan menyisakan celah. Sumber yang tidak tersedia atau izin yang tidak ada akan ditampilkan pada panel yang terdampak. Permintaan peringatan yang gagal tidak akan berubah menjadi hitungan nol.

Saat **Live** dijeda, memilih sumber data atau jendela riwayat lain akan membacanya satu kali. **Refresh** meminta observasi baru.

**Dashboard options → Settings** mengubah nama, interval refresh, dan jendela riwayat. **New dashboard** memulai papan kosong. **Duplicate** membuat tata letak independen. **Export layout** dan **Import layout** memindahkan JSON berversi antar-browser. Impor memvalidasi tata letak dan membuat dasbor terpisah. Edit tata letak disimpan di browser ini. Jika penyimpanan menolak penulisan, ekspor tata letak sesi sebelum menutup halaman. Dokumen tersebut berisi definisi panel dan filter. Pengukuran dan izin berasal dari Console penerima.

### Pengaturan {#settings}

`/settings` menggunakan empat tab Prism untuk akun yang sedang masuk dan preferensi peringatan lokal browser:

- **General** — menampilkan profil akun saat ini (nama pengguna, nama tampilan, peran, ID pengguna) bersama kartu **Backend runtime** (`BackendRuntimeCard`).
- **Security** — penggantian kata sandi mandiri yang divalidasi di sisi klien dengan `consolePasswordError` sebelum memanggil `OmnitronAuth.changePassword`.
- **Sessions** — mencantumkan sesi aktif dari `OmnitronAuth.getActiveSessions`, menandai sesi `current`, mencabut sesi non-current secara individual melalui `OmnitronAuth.signOut`, dan menyediakan **Revoke All Others** ketika lebih dari satu sesi lain sedang aktif.
- **Notifications** — pengalih lokal browser (`localStorage`) untuk notifikasi desktop (meminta izin `Notification` browser saat diaktifkan), peringatan suara, dan ambang batas tingkat keparahan minimum (`ALERT_SEVERITIES`: `info`, `warning`, `critical`).

Pemilihan tema (**Light**, **Dark**, **Use system theme**) berada di menu **Account** pada header, bukan di tab Settings yang terpisah.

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

Token akses disimpan di `sessionStorage` di bawah kunci `omnitron_token` (melalui `SessionTokenStorage` milik Prism). Keluar (logout) menghapusnya dan memanggil `OmnitronAuth.signOut({ sessionId })`. Metode `signIn`, `validateToken`, `validateSession`, `refreshSession`, dan `signOut` mendeklarasikan akses transport anonim. ID sesi tetap merupakan kredensial bearer; sign-out terautentikasi juga memeriksa kepemilikan.

## RBAC di UI {#rbac-in-the-ui}

Webapp menggunakan tiga peran manusia dari daemon (`viewer`, `operator`, `admin`) melalui `OmnitronAccess.describe()`. Responsnya dibangun dari dekorator RPC aktif dan aturan otorisasi. Tidak ada matriks peran yang dikelola secara independen di browser.

| Permukaan | Perilaku |
| --- | --- |
| Navigasi dan halaman terlindungi | Hanya ditampilkan ketika metode baca pendukungnya diberikan (`/audit` memerlukan baik `OmnitronAudit.available` maupun `OmnitronAudit.list`; `/pipelines` proyek memerlukan `OmnitronPipelines.listWorkspace`; `/backups` memerlukan izin baca `OmnitronBackups` apa pun) |
| Kontrol mutasi dan dialog | Disembunyikan ketika kapabilitas RPC yang sesuai tidak ada |
| Access | Menampilkan izin metode akun saat ini; kontrol akun administrator memerlukan izinnya sendiri |
| Ruang kerja SSH | Khusus administrator, dengan pemeriksaan sesi aktif dan kepemilikan pada setiap operasi |
| Settings | Preferensi akun/sesi saat ini dan penggantian kata sandi |

`useAccess()` dan `Can` mengonsumsi kapabilitas `service.method` bertipe; `AccessBoundary` menggunakan entri autentikasi khusus guard milik Prism. Verifikasi yang hilang atau gagal tidak memberikan izin apa pun. Daemon secara independen menegakkan setiap permintaan. Lihat [Akses Console](./access.md) untuk batasan dan titik ekstensi.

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

Console menggunakan dua transport untuk satu Netron API. Panggilan bertipe seperti `OmnitronLogs.queryLogs` dan `OmnitronNodes.getKernelRollout` menggunakan transport HTTP di bawah `/netron/`. Event push menggunakan transport WebSocket di `/ws`. Browser mengautentikasi peer Netron-nya dan berlangganan melalui `OmnitronEvents`.

Webapp berlangganan melalui satu `DaemonWsClient` (`src/netron/ws-client.ts`) yang menyuplai shared realtime store. Bilah status mempertahankan langganan di seluruh Console yang terautentikasi, termasuk akses langsung ke Access, Files, atau Terminal. Langganan halaman berbagi koneksi yang sama; meninggalkan suatu halaman tidak memutus koneksi bilah status.

**Live** berarti autentikasi dan langganan event keduanya telah berhasil. **Polling** berarti push tidak tersedia dan polling terbatas menyuplai pembaruan. Melepaskan konsumen terakhir akan langsung mereset status koneksi; halaman yang sebelumnya terhubung tidak dapat meninggalkan indikator Live yang usang. Sign-out dan sesi yang dicabut akan menutup langganannya. Aturan ini berlaku untuk setiap peran yang berwenang.

## Mode build / run {#build--run-modes}

### Mode dev {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

Klien RPC menggunakan `baseUrl` relatif, sehingga server dev Vite mem-proxy daemon untuknya (lihat `vite.config.ts`): `/netron/*` → `http://localhost:9801` (HTTP daemon) dan `/ws` → transport WebSocket Netron milik daemon pada `:9802`. Daemon harus sudah berjalan (`omnitron up`).

Server dev sengaja berada di `9810`, di luar rentang `9800`–`9803`. Sebelumnya server ini meminta `9802` — port WebSocket daemon — sehingga tidak dapat dijalankan saat daemon yang menjadi tujuannya sedang aktif, dan proxy `/ws` miliknya sendiri menunjuk kembali ke dirinya sendiri. Masuk dengan akun yang sama seperti yang Anda gunakan pada build produksi — migrasi `001_initial_schema` menyemai satu pengguna `admin` dengan kata sandi `admin` saat daemon pertama kali dijalankan, dan kata sandi tersebut harus diubah melalui Settings → Security sebelum diekspos ke luar. Startup Console akan fallback ke loopback selama seed ini masih digunakan. Master menolak pendaftaran TCP/HTTP/WebSocket publik sampai pemeriksaan kredensial mengonfirmasi bahwa seed tidak lagi diterima; pemeriksaan yang tidak tersedia juga menolak publikasi.

### Build produksi {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Bundel yang dikompilasi masuk ke `webapp/dist/`. Bundel ini **tidak** disajikan oleh daemon secara langsung — `omnitron webapp start` meluncurkan kontainer `omnitron-nginx` yang me-mount `dist/`, menyajikannya di `:9800`, dan melakukan reverse-proxy `/netron/*` ke listener HTTP daemon (`:9801`) serta `/ws` ke transport WebSocket-nya (`:9802`).

Kontainer nginx yang sedang berjalan dapat membaca direktori ini secara langsung. Untuk validasi saat Console sedang melayani lalu lintas, gunakan [build terisolasi](#publishing-console-updates) dari root repositori Omni. Direktori keluaran harus baru.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Aktifkan backend dan frontend secara bersamaan ketika suatu perubahan menambahkan layanan RPC. `OmnitronAccess` dan `OmnitronTerminal` didaftarkan saat startup master; menyalin aset browser saja tidak dapat mengaktifkannya. Rencanakan restart daemon di sekitar beban kerja yang disupervisi, verifikasi layanan baru melalui CLI, lalu alihkan aset yang disajikan. Pertahankan frontend sebelumnya agar tetap tersedia untuk rollback.

Sebelum restart, catat status setiap aplikasi dan kondisi child-process-nya, bukan hanya jumlah online agregat. Periksa apakah executable native masih ada, apakah grafik dependensi yang terinstal me-resolve instance Titan yang dimaksud, dan apakah pemeriksaan runtime immutable lulus. Proses yang berjalan lama dapat tetap sehat meskipun dependensinya di disk telah menjadi tidak kompatibel dengan start baru.

Pertahankan backend sebelumnya, frontend, konfigurasi, snapshot basis data yang konsisten, lockfile, dan artefak dependensi aktual. Revisi sumber atau manifes hash saja tidak dapat merekonstruksi runtime yang ditautkan ke pengembangan (development-linked) yang tidak diarsipkan. Jangan mengganti hash integritas lama milik suatu eksperimen untuk memasukkan dependensi baru; daftarkan kelanjutan yang terpisah dan pertahankan hasil sebelumnya.

Setelah aktivasi, verifikasi izin efektif dengan `omnitron access show`, bandingkan setiap proses yang sebelumnya berjalan dengan baseline, dan periksa kesehatan aplikasi selain status proses. Uji tampilan admin, operator, dan viewer, pencabutan sesi, serta koneksi SSH yang diverifikasi secara independen. Verifikasi bahwa perubahan trust dan event siklus hidup terminal muncul di Audit. Hapus akun uji sementara dan tutup shell uji setelah verifikasi.

### Membuka webapp {#open-the-webapp}

| Perintah | Efek |
| ------- | ------ |
| `omnitron webapp build` | Mengompilasi bundel (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Menjalankan kontainer `omnitron-nginx` yang menyajikan aset statis + gateway (`-f`/`--force` membuatnya ulang) |
| `omnitron webapp stop` | Menghentikan dan menghapus kontainer nginx |
| `omnitron webapp status` | Melaporkan apakah kontainer console sedang berjalan / sehat |
| `omnitron webapp open` | Membuka webapp yang berjalan di browser sistem (menjalankannya terlebih dahulu jika berhenti) |

Semua perintah siklus hidup Console mendukung `--json` dengan satu hasil terstruktur tanpa prosa progres. Tindak lanjut yang gagal setelah startup berhasil dilaporkan sebagai `outcome: "applied"`, alih-alih menyiratkan bahwa Console dihentikan kembali. Gunakan `omnitron --json webapp status` untuk memeriksa kondisi kontainer yang teramati; lihat [Keluaran CLI dan hasil siklus hidup](./cli.md#webapp-console-ui).

## Pengalih proyek {#project-switcher}

Header menampilkan ruang kerja sesuai nama pada URL saat ini. Gunakan menu ruang kerja untuk mengunjungi kembali suatu proyek. Membuka tautan ke proyek lain akan membawa Anda ke pemilik sumber daya tersebut, termasuk di tab baru. Tombol Kembali (Back) pada browser akan mengembalikan Anda ke alamat sebelumnya beserta filter stack-nya.

## Data kosong dan tidak tersedia {#empty--error-states}

Inventaris yang selesai dengan nol entri menampilkan status kosong. Kegagalan pembacaan awal menampilkan error-nya beserta tindakan coba lagi. Ketika refresh gagal setelah keberhasilan sebelumnya, halaman yang mempertahankan observasi terakhir akan melabelinya sebagai usang (stale). Penolakan akses menghapus pembacaan terlindungi pada tampilan yang terdampak. Respons yang terlambat dari tampilan sebelumnya tidak dapat mengisinya kembali. Periksa ruang kerja dan izin saat ini sebelum mencoba lagi.

## Karakteristik performa {#performance-characteristics}

- **Code-splitting** — setiap halaman di-`React.lazy`.
- **HMR** — Vite + SWC; instan di mode dev.
- **Polling + push** — halaman melakukan polling ke daemon pada interval tertentu dan shared realtime store `zustand` menerapkan event yang di-push; tanpa lapisan cache TanStack/React Query.
- **WebSocket** untuk subscriber `OmnitronEvents` — satu soket `DaemonWsClient` per tab.

## Menambahkan halaman baru {#adding-a-new-page}

1. Tempatkan halaman di bawah `src/pages/` dan daftarkan rute lazy-nya di `src/routes/index.tsx`.
2. Deklarasikan cakupan sistem atau proyek halaman tersebut, izin RPC yang diperlukan, serta dukungan filter stack di `src/routes/navigation.tsx`. Sidebar, command palette, dan route guard membaca definisi yang sama. Gunakan builder URL ruang kerja bersama untuk tautan ke sumber daya.
3. Lakukan pembacaan melalui layanan Netron bertipe di `src/netron/client.ts`. Gunakan kembali inventaris bersama untuk data proyek dan `usePolledResource` untuk pembacaan yang diperbarui secara independen.
4. Uji akses langsung, perubahan ruang kerja, dan peran dengan hak istimewa paling rendah yang dapat menggunakan halaman tersebut.

## Anti-pattern {#anti-patterns}

- **Menyimpan rahasia di `localStorage`.** Gunakan hanya untuk token autentikasi; untuk rahasia yang sebenarnya, `OmnitronSecrets` milik daemon adalah tempat yang tepat.
- **Melakukan polling alih-alih berlangganan.** Ketika `OmnitronEvents` sudah memancarkan perubahan tersebut, gunakanlah — hal ini menghemat banyak roundtrip RPC ke daemon.
- **Melewati `AuthGuard`.** Setiap rute terlindungi harus berada di bawah pembungkus `<AuthGuard>`; pemeriksaan autentikasi ad-hoc per halaman mudah menyimpang.
- **Memanggil daemon secara langsung dengan `fetch`.** Gunakan proxy layanan bertipe dari `src/netron/client.ts` — proxy tersebut membawa token bearer dan memberi Anda tipe end-to-end dari DTO daemon.

## Administrasi SSH dan peran {#ssh-and-role-administration}

[Ruang kerja SSH](./terminal.md) menyediakan tab terminal independen, tampilan terpisah, pencarian, tinjauan tempel, serta siklus hidup CLI/backend bersama melalui Xec. Ruang kerja ini dimuat secara malas (lazy-loaded) dan tetap terpasang di seluruh navigasi setelah penggunaan pertama.

[Akses](./access.md) menampilkan kebijakan daemon yang sedang berjalan untuk setiap peran manusia. Administrator dapat membuat akun, mengubah peran, dan mencabut sesi. Perubahan akun dan baris auditnya dilakukan (commit) secara bersamaan; kueri direktori akun tidak pernah mengembalikan hash kata sandi atau rahasia faktor kedua.

## Navigasi ringkas dan pengguliran {#compact-navigation-and-scrolling}

Halaman Console menggunakan satu jalur breadcrumb untuk lokasi dan navigasi. Judul tingkat satu yang tersembunyi dan judul tab peramban mempertahankan nama halaman demi aksesibilitas. Breadcrumb induk menggunakan perutean sisi klien, sehingga bernavigasi antarbagian tetap mempertahankan ruang kerja yang terpasang beserta sesi SSH-nya. Aksi halaman tetap berada di samping jalur tersebut; judul konten tetap mengidentifikasi kartu dan subbagian.

Item bilah sisi yang aktif mengidentifikasi bagian yang memiliki sumber daya yang terbuka. Breadcrumb induk menautkan ke inventaris yang dapat dibaca operator. Tombol Kembali peramban memulihkan halaman perujuk beserta ruang kerja dan filter aslinya.

Shell aplikasi menempati viewport yang tersedia. Header, navigasi, dan bilah statusnya tetap berada di dalam jendela, sedangkan halaman biasa menggulir di wilayah utama. Panel SSH dan kanvas topologi memiliki pengguliran internalnya sendiri. Bilah status secara bertahap menyembunyikan detail sekunder pada layar sempit sambil tetap mempertahankan status koneksi dan kesehatan aplikasi. Token tema Prism menyediakan warna latar belakang terminal, teks, kursor, dan seleksi.


### Umpan balik untuk operasi {#feedback-for-operations}

Pekerjaan yang dipicu pengguna merespons secara langsung pada titik aksinya.
`OperationStatus` bersama milik Console menampilkan nama operasi, konteks yang relevan, dan waktu
tunggu yang telah berlalu; tombol pemuatan MUI mencegah pengiriman berulang. Setelah sepuluh detik,
status secara eksplisit menyatakan bahwa operasi masih menunggu konfirmasi. Ini adalah indikator
menunggu, bukan estimasi progres. Pembaca layar menerima status operasi
tanpa pembaruan suara setiap detik; preferensi pengurangan gerakan (reduced-motion) dihormati.

Koneksi/penutupan SSH, pembukaan dan penyimpanan berkas, kontrol transfer, perubahan akun dan
peran, impor stack, pembacaan/rencana/perubahan topologi, penyimpanan definisi otomatisasi,
pembersihan rilis, serta penyegaran node manual menggunakan umpan balik ini. Kesalahan tetap
berada di dalam dialog atau ruang kerja tempat operasi diminta. Mutasi tidak
dicoba ulang secara otomatis. Batas waktu permintaan (timeout) tidak boleh digambarkan sebagai bukti bahwa
operasi jarak jauh gagal atau dibatalkan.

Selama penyegaran latar belakang, tampilan terotorisasi saat ini dapat mempertahankan pembacaan
terakhir yang berhasil. Penyegaran eksplisit menampilkan status menunggunya sendiri. Transfer
mempertahankan progres byte/berkas dari daemon; unggahan yang menunggu publikasi tidak
berarti selesai hanya karena seluruh byte telah terkirim.

Kontrak desain untuk setiap aksi baru adalah sama: pengakuan langsung,
status menunggu yang jujur, hasil yang terkonfirmasi atau kegagalan yang dapat ditindaklanjuti, serta detail
sesuai permintaan. Pertahankan umpan balik utama di samping kontrol pemulai; hindari banner
dan dialog duplikat. Penyelesaian yang tidak diketahui adalah status tersendiri, bukan keberhasilan atau
persentase yang dibuat-buat. Fokus papan ketik dan pengumuman status yang aksesibel merupakan
bagian dari aksi, bukan mode interaksi tambahan.

CLI dan agen harus menerima kategori hasil dan ID diagnostik yang sama seperti
Console. Di HTTP RPC, kesalahan numerik yang stabil membedakan akses ditolak (403), identitas
hilang (401), konflik (409), dan otoritas tidak tersedia (503). Baik spinner
maupun string kesalahan berbahasa Inggris bukanlah kontrak otomatisasi.

### Membaca peristiwa log yang diperluas {#reading-an-expanded-log-event}

Peristiwa yang diperluas melanjutkan baris yang dipilih pada satu permukaan, dengan aksen tingkat
yang sempit dan konteks yang sejajar serta dipisahkan oleh pembatas tipis. Pesan multibaris mempertahankan
pemisah baris dan token panjang membungkus di dalam viewport. Pada jendela yang sempit,
pesan berpindah ke bawah waktu, aplikasi, dan tingkatnya, sedangkan bidang metadata bertumpuk.

**Enter** atau **Space** pada baris akan memperluasnya. **Escape** menciutkan peristiwa dan
mengembalikan fokus ke pengungkapnya. Bidang aplikasi, waktu peristiwa dan penangkapan,
aliran sumber, jejak, serta label tetap dapat dibaca tanpa membuka kartu JSON.
**Raw event** menampilkan catatan asli yang lengkap, termasuk urutan penangkapan
dan metadata penerimaan. **Copy JSON** menyalin catatan tersebut dan melaporkan kegagalan
papan klip dengan fallback teks yang dapat dipilih.

### Tabel, filter, dan overlay {#tables-filters-and-overlays}

`Table` dan `AdminDataTable` bersama dari Prism membatasi pengguliran horizontal di dalam
`TableViewport`. Fokuskan wilayah tabel bernama untuk menggulir dengan papan ketik; baris dengan
`onRowClick` juga menerima Enter dan Space tanpa mencegat tautan atau tombol
bersarang. Paginasi tetap berada di luar baris yang menggulir dan menata ulang dirinya saat
wadahnya sempit. `maxHeight` membatasi baris, bukan paginasi. Console memberikan
lebar minimum yang dapat dibaca pada tabel operasional yang lebar alih-alih memadatkan
kolom-kolomnya ke dalam jendela.

Audit adalah riwayat khusus administrator untuk aksi bidang kontrol di seluruh proyek;
pemilih ruang kerja tidak mempersempitnya. Filter sumber daya, aksi, dan aktor
bersifat eksplisit. Setiap baris menampilkan stempel waktu ringkas, aksi, hasil, dan aktor.
Perluas baris dengan klik, Enter, atau Space untuk membaca waktu persis, sumber daya, asal, dan
detail terstruktur melalui perender bidang yang sama seperti log aplikasi. Escape
menciutkan detailnya. Pengidentifikasi yang panjang membungkus di dalam baris.

Lencana aktor mempertahankan perbedaan antara **Local client** (`omnitron-local`,
CLI, atau MCP yang diterima melalui soket Unix privat), **System** (aksi daemon
itu sendiri), **Service** (prinsipal bidang kontrol lainnya), dan **User** (akun Console).
Identitas tersimpan yang lengkap tetap tersedia di detail; lencana tidak
mengarang nama pengguna atau menggabungkan prinsipal yang berbeda.

**Load older** membekukan halaman yang terlihat dan mengikuti ID entri terakhir.
Server mengurutkan stempel waktu yang sama berdasarkan ID dan membandingkan stempel waktu di dalam PostgreSQL,
sehingga presisi stempel waktu JavaScript yang lebih rendah tidak dapat melewatkan catatan. **Resume** atau
**Refresh** kembali ke halaman terbaru. Kursor yang terhapus memerlukan penyegaran;
riwayat yang tidak tersedia tidak direpresentasikan sebagai jejak sehat yang kosong. Detail
terstruktur dibatasi dan kredensial disunting (redact) baik saat penulisan maupun pembacaan,
termasuk larik bersarang dari catatan yang lebih lama. Placeholder `[object]` historis
tidak dapat memulihkan informasi yang tidak pernah disimpan.

Akses menggunakan menu aksi akun yang ringkas, referensi peran yang dapat diciutkan, dan
pencarian izin yang dapat dibersihkan dengan status tidak ada kecocokan yang eksplisit. Izin tetap
berasal dari daemon; penataan ulang visual tidak mengubah kebijakan.

Formulir dan menu mewarisi penimpaan (override) MUI milik Prism. Dialog mengisi viewport kecil menggunakan
`100dvh`; kontennya menggulir sementara tombol aksi tetap dapat dijangkau. Label menu yang panjang
membungkus, pasangan formulir bertumpuk pada jendela kecil, dan aksi akun sekunder
mengembalikan fokus papan ketik ke pemicunya saat ditutup. Buka dialog konfirmasi
untuk meninjau suatu operasi; sekadar membuka menu atau formulir tidak mengeksekusinya.

Pemilihan ruang kerja menggunakan menu MUI dan jarak Prism yang sama seperti aksi baris,
kontrol Select, dan menu konteks. Grup menu memiliki jarak pembatas yang simetris,
dan menu menggulir di dalam viewport sebagai satu wilayah papan ketik. Tombol panah
berpindah antaritem; Home/End mencapai ujung-ujungnya. **Add project** membuka formulir
pendaftaran yang ada dan hanya ditawarkan dengan `OmnitronProject.addProject`; membuka
formulir tidak mendaftarkan apa pun.

Jalankan seluruh pengujian Console dengan `pnpm --dir apps/omnitron/webapp test`. Perintah ini
mencakup pengujian `test/webapp` maupun `webapp/src` yang ditempatkan bersama menggunakan alias yang sama
dengan rangkaian paketnya, termasuk titik koneksi node topologi yang sebenarnya.

Console meneruskan `omnitronTheme` bersama dari Prism ke `PrismProvider`. Tema tersebut menyediakan permukaan terang dan gelap, geometri komponen, serta status interaksi.

## Ruang kerja otomatisasi {#automation-workspace}

Administrator menggunakan **Pipelines** untuk menyunting dependensi tugas, memilih target eksekusi, dan meninjau definisi persis sebelum memulai eksekusi. Buka eksekusi yang tercatat untuk memeriksa langkah-langkah dan keluarannya. [Eksekusi dan pemulihan pipeline](./automation.md)

**Flows** menghubungkan sumber, keputusan, dan keluaran. Administrator dapat menguji contoh peristiwa dan memeriksa efek yang diusulkan sebelum mengaktifkan grafik di ruang kerja yang dipilih. [Membangun aliran peristiwa](./flows.md)

**Agent Studio** menghubungkan operator dengan tim melalui konektor langganan lokal. Di ruang kerja sistem, sebuah wawancara dapat merekomendasikan pemula proyek (project starter). Di ruang kerja proyek, percakapan dimiliki oleh proyek tersebut dan dapat dibatasi pada satu stack. Operator meninjau proposal tersebut. Pembuatan berkas dan deployment menggunakan izin dan proses tinjauan dari layanannya masing-masing. [Coba Agent Studio](./studio.md#try-agent-studio)

## Konfigurasi pantauan {#watch-configuration}

Mengaktifkan kembali pantauan (watch) menggunakan konfigurasi boot atau muat ulang terakhir yang diterima daemon, termasuk konfigurasi yang dipilih dari proyek terdaftar. Hal ini tidak menemukan ulang konfigurasi yang tidak terkait dari direktori kerja pemanggil. Pemantau build untuk aplikasi terdaftar muncul dalam status pantauan yang sama seperti pemantau berkas klasik.

Pembacaan definisi, build awal, dan pembangunan ulang pantauan menyelesaikan label sumber kompilator
dan diagnostik secara relatif terhadap entri sumber. Semuanya tidak bergantung pada
direktori kerja proses pengendali. Sumber paket ruang kerja dikompilasi
di bawah kebijakan resolusi yang sama; paket terpasang mempertahankan identitas
dependensi runtime-nya.


## Ruang kerja berkas {#file-workspace}

[Berkas](./files.md) menyediakan dua lokasi node bertab yang independen, penyuntingan teks dengan pemeriksaan versi, dan penyalinan lintas node yang tahan lama. Tab Prism dan viewport tabel berbagi shell Console; CodeMirror hanya dimuat saat dokumen dibuka. Jendela sempit mempertahankan kedua panel di balik sakelar A/B. Ekspor bawaannya adalah `/`, yang dibatasi oleh otorisasi administrator dan akun OS daemon; konfigurasi node dapat membatasi root, menjadikannya hanya-baca, atau menonaktifkan akses. Memilih satu direktori akan menampilkan mode archive-file dan pack-and-restore secara eksplisit, dengan format yang diselidiki pada node yang dipilih. Progres transfer membedakan snapshot, pengodean, byte jaringan, pemulihan, dan publikasi yang belum lengkap; kegagalan pembersihan mempertahankan aksi coba ulang khusus.


## Kontrak API bersama {#shared-api-contracts}

Console dan CLI berbagi kontrak wire yang diekspor oleh `@omnitron-dev/omnitron/dto/services`. Cakupan pencadangan, kueri audit, kesehatan node, progres peluncuran (rollout), dan progres build rilis dideklarasikan di lapisan DTO umum; implementasi daemon mengonsumsi definisi yang sama. Ekspor tipe layanan yang ada tetap tersedia untuk kompatibilitas. Pemeriksaan tipe Console tidak memuat implementasi daemon, basis data, atau layanan, dan pengujian regresi grafik kompilator menegakkan batas tersebut.

## Menerbitkan pembaruan Console {#publishing-console-updates}

Dari checkout sumber, `pnpm --filter @omnitron/console build` melakukan pemeriksaan tipe dan
build ke dalam direktori sementara sebelum menerbitkan. `omnitron webapp build`
menggunakan alur yang sama. Proses ini tidak pernah membiarkan Vite mengosongkan direktori yang sedang dilayani nginx.

Aset ber-hash dimasukkan terlebih dahulu sebelum HTML baru diganti secara atomik, sementara
direktori yang di-mount tetap berada di tempatnya. URL yang sudah ada tidak dapat mengubah byte-nya.
Penerbit menyimpan setidaknya tiga generasi dan masa tenggang tujuh hari;
pembersihan hanya menghapus file yang tercatat di ledger publikasinya yang byte-nya tidak
berubah. Proses ini tidak pernah memangkas file yang tidak terkait. Ledger dan kunci penulis
eksklusif berada di samping `dist`, di luar root web. Penerbit yang dihentikan paksa meninggalkan kunci
dengan PID-nya untuk inspeksi; pastikan proses tersebut telah berhenti sebelum menghapusnya.

Runtime freezer menolak paket yang berisi direktori `webapp` tanpa
`webapp/dist/index.html`. Sertakan Console prabangun yang lengkap sebelum melakukan freezing;
paket yang memang dirancang headless sepenuhnya menghilangkan `webapp`. Jangan pernah mengubah runtime yang sudah disegel
untuk menambahkan aset yang hilang: siapkan artefak yang lengkap, verifikasi, lalu
aktifkan melalui alur kerja [serah terima backend](./backend-handoff.md) dan
rekonsiliasi kontainer Console dengan `omnitron webapp start`.

Hanya respons aset yang berhasil yang di-cache: URL ber-hash konten bersifat imutabel;
aset tanpa hash memerlukan validasi ulang setelah satu jam. Respons yang gagal, termasuk
chunk yang hilang (404), menggunakan `Cache-Control: no-store`. Hal ini mencegah file yang hilang
sementara membuat browser tetap terjebak pada rute yang gagal setelah pemulihan. Browser
yang meng-cache kegagalan semacam itu dari versi lama mungkin memerlukan hard reload.

Tab yang terbuka tetap mempertahankan build yang telah dimuatnya. Console membandingkan ID build-nya dengan
versi di `/console-version.json` menggunakan
[pemantau pembaruan Prism](../frontend/prism/components.md#update-notices).
Dua pemberitahuan menawarkan **Muat Ulang** untuk alasan yang berbeda.

- **Pembaruan Console tersedia.** Server melaporkan ID build yang berbeda.
- **Halaman ini tidak dapat dimuat.** Sebuah sumber daya gagal dimuat. Periksa
  koneksi Anda sebelum berasumsi bahwa build baru tersedia.

Rute yang gagal tetap membiarkan editor dan terminal yang terbuka terpasang. Simpan draf Anda
dan periksa operasi yang tertunda sebelum memilih **Muat Ulang**. Penjaga perubahan yang belum disimpan
pada editor file juga berlaku untuk pemuatan ulang eksplisit. Console
tidak me-refresh halaman atau mengulang perintah secara otomatis.

Dari root sumber Omni, gunakan `pnpm exec xec build-console --out-dir`
dengan tujuan baru untuk memeriksa, melakukan bundling, dan menandai kandidat. Untuk menerbitkan
dari checkout yang telah ditinjau, jalankan perintah berikut. Perintah ini melakukan build ulang
dan memperbarui `webapp/dist` milik checkout tersebut.

```bash
pnpm exec xec build-console
```

Simpan checkout yang telah ditinjau sebelumnya, kunci, dan aset untuk pemulihan. Pembaruan khusus Console tidak me-restart
daemon, aplikasi, maupun worker eksperimen. Memperbarui kode backend tetap menjadi
[operasi pemeliharaan daemon](./daemon.md#updating-a-source-runtime) yang terpisah.

Console mengonfigurasi mesin bagan yang digunakan oleh Prism dengan perender garis/area dan batang,
legenda, interaksi keyboard, bilah alat, ekspor, dan anotasi.
Konsumen Prism lainnya tetap menggunakan mesin bawaannya. Tambahkan impor bagan lebih lanjut di
`src/charts.ts` milik Console saat memperkenalkan jenis bagan lain. Chunk MUI/Emotion
mempertahankan urutan inisialisasi sumber; uji aplikasi hasil build di browser setelah
mengubah aturan chunking, bukan hanya dengan kode keluar bundler yang berhasil.

Rangkaian uji regresi penerbit mencakup penggantian HTML yang terganggu, aset tab terbuka yang
sudah ada, konflik URL imutabel, dan retensi terbatas. Jalankan dengan
`pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Cakupan historis dalam diagnostik node {#historical-coverage-in-node-diagnostics}

Pembacaan replikasi memisahkan antrean saat ini yang sehat dari cakupan sebelum
adanya tanda terima tahan lama. Perluas **Riwayat sebelum tanda terima · cakupan dan celah**
untuk setiap rentang sumber yang diaudit, baris yang diperiksa/diharapkan, rekaman yang ada dan
dipulihkan, waktu verifikasi, presisi yang dipertahankan, dan riwayat sebelumnya yang tidak tersedia.
Bagian ini menggunakan bukti yang sama dengan `omnitron node check`; lihat
[prosedur pemulihan](./cluster.md#history-before-delivery-receipts).

Ketika pemulihan yang telah ditinjau menutup celah yang diketahui, bagian yang diperluas menampilkan penjelasannya,
waktu verifikasi, dan sumber bukti terpisah. Audit asli tetap tersedia;
tidak ada peringatan yang belum terselesaikan yang dihapus oleh pembacaan antrean saat ini yang berhasil.


### Tail log langsung dan riwayat lengkap {#live-log-tail-and-complete-history}

Kartu aplikasi dimulai dengan hingga 200 entri log. Dengan kursor,
tail langsung melakukan polling pada interval dua detik dengan jendela terbatas hingga 50
peristiwa yang cocok per polling dan menyimpan hingga 2.000 baris di browser. Jendela yang penuh
ditandai secara eksplisit: lonjakan trafik dapat melebihi apa yang ditampilkan tail. Gunakan
rentang waktu historis dan paginasi untuk rekaman database lengkap yang tersimpan,
termasuk peristiwa yang datang terlambat dengan stempel waktu sumber yang lebih awal. Indikator penangkapan/jurnal
dan pengakuan database menggambarkan penyimpanan tahan lama secara independen dari
tampilan terbatas ini. Indikator ingesti yang sehat bukanlah klaim bahwa setiap
baris yang tersimpan sedang berada di layar saat ini.


### Rilis dan deployment saat ini {#releases-and-current-deployments}

Tampilan **Status deployment** pada Rilis dan detail stack menggabungkan inventaris
proyek yang ada dengan riwayat deployment. Tampilan ini menunjukkan jumlah aplikasi aktual
yang berjalan/terkonfigurasi pada setiap stack serta keterjangkauan node. Deployment terakhir yang tercatat
diberi tanggal dan ditautkan secara terpisah. Jumlah artefak tersimpan milik pengendali
menggunakan filter proyek yang dipilih. Membangun artefak tidak memulai stack.

**Riwayat: test** adalah label historis yang netral. **Git: tidak ada branch remote** menjelaskan
pengamatan kontrol sumber saat build, bukan deployment lokal. Proses yang
tidak mengesahkan rilisnya saat ini menampilkan **Rilis saat ini tidak dilaporkan**. Pembacaan yang gagal
dan node yang tidak dapat dijangkau tetap tidak diketahui. Penyegaran inventaris menggunakan kembali penyimpanan
ruang kerja bersama; mengganti proyek akan membuang jawaban terlambat dari ruang kerja lama.

Tanda terima peluncuran terverifikasi muncul terpisah dari riwayat deployment, dengan cakupan
per node dan alasan konkret untuk bukti yang hilang atau bertentangan. **Periksa
file terpasang** memulai perbandingan hanya-baca eksplisit dengan arsip yang tersimpan.
Tindakan ini menampilkan progres dan menjaga hasil berstempel waktunya terpisah dari identitas peluncuran:
file terpasang yang dimodifikasi, rilis dasar yang ambigu, dan backend node yang tidak didukung
tidak menjadi rilis berjalan yang terverifikasi. Titik masuk yang cocok
diberi label sebagai pemeriksaan parsial, bukan integritas instalasi penuh.

`omnitron release status <project>` menggunakan model baca yang sama; tambahkan
`--inspect-installed` untuk perbandingan disk sesuai permintaan yang sama. Lihat
[Rilis dan verifikasi](./releases.md#understand-what-is-built-and-what-is-running)
untuk batasan bukti, JSON, dan kode keluar.

## Lihat juga {#see-also}

- [CLI](./cli.md) — antarmuka operator yang sama dari terminal
- [Referensi layanan](./services-reference.md) — setiap RPC yang
  dikonsumsi webapp
- [Arsitektur](./architecture.md) — posisi webapp
- [Prism](../frontend/prism/index.md) — menyediakan
  klien RPC `@omnitron-dev/prism/netron` yang digunakan webapp, beserta
  komponen UI pilihan (sebagian besar UI menggunakan MUI)
- [netron-browser](../frontend/netron/browser.md) — transport RPC browser yang mendasari
  klien netron milik Prism

---
sidebar_position: 11
id: "id/omnitron/console"
slug: "/id/docs/omnitron/console"
title: "Konsol web"
description: "Temukan aplikasi yang tepat, baca kesiapan dan metrik secara bersamaan, lalu bandingkan tampilan Console dengan pemeriksaan CLI baca-saja."
locale: "id"
canonicalId: "omnitron/console"
canonicalSha256: "a8c1f10d2ba67e43"
---

# Konsol web {#web-console}

Console membantu Anda menjawab dua pertanyaan yang berbeda. **Apakah prosesnya sedang online?**
Periksa instans dan generasinya. **Apakah proses tersebut dapat melayani trafik?** Periksa
pemeriksaan kesiapan aplikasi dan pengamatan terbarunya.

Pada instalasi yang Anda operasikan, jalankan `omnitron webapp status` terlebih dahulu. Saat
Console berjalan, buka URL pada laporan tersebut lalu masuk. Pintasan
`omnitron webapp open` juga dapat memulai Console sementara jika sedang berhenti.
Gunakan perintah status untuk pemeriksaan baca-saja.

Panduan ini mengikuti [Console 0.4.49](https://github.com/omnitron-dev/omni/tree/v0.4.49/apps/omnitron/webapp).
Panduan ini menggunakan layanan RPC Netron yang sama dengan CLI. Workspace yang dipilih
dan izin Anda menentukan data serta tindakan apa saja yang tersedia.

## Membaca peringatan {#read-a-warning}

Tangkapan layar menggunakan data sampel dari build pratinjau Console.
Bandingkan stack, kesiapan, dan metrik. Pilih gambar untuk membukanya dalam ukuran penuh.

<ConsoleGuide hydrate="visible" locale="id" />

1. Pada **Sample → staging → Overview**, bandingkan **Process** dan **Health**
   untuk `search`. Ketujuh aplikasi dalam keadaan online. Satu aplikasi melaporkan peringatan.
2. Buka **search → Overview**. Empat dari lima pemeriksaan lolos. Antrean indeks
   melaporkan 42 dokumen menunggu, dengan dokumen terlama masuk antrean 35 detik yang lalu.
3. Buka **Metrics**. Tiga permintaan telah mengembalikan 5xx sejak proses
   dimulai. Tile latensi mencakup 60 detik dan grafik menampilkan lima
   menit. Anda tidak dapat menentukan waktu terjadinya galat hanya dari total tersebut.
4. Gunakan **View logs** pada ikhtisar aplikasi untuk memeriksa interval
   di sekitar peringatan. Periksa apakah antrean sedang
   terkuras sebelum Anda mempertimbangkan restart. Jumlahnya saja tidak dapat memberi tahu Anda
   apakah pengindeksan terhenti.

Untuk tampilan kedua dari stack yang sama, gunakan
[pembuat perintah baca-saja](./cli.md#inspect-one-stack) dengan proyek
`sample` dan stack `staging`. Jika salah satu nama berbeda dari target Anda
saat ini, ganti workspace terlebih dahulu.

### Peluncuran mana yang sedang saya baca? {#which-launch}

Pada kartu aplikasi lokal, baca **Runtime → Generation** bersama
handle pengontrol dan ID proses. Sebuah aplikasi dapat mempertahankan namanya meskipun mengalami
restart. Periksa ketiga panel ini sebelum mengambil kesimpulan.

| Panel | Cakupan pembacaan | Langkah selanjutnya |
| --- | --- | --- |
| **Overview** | Status proses dan kesiapan bersifat terpisah. Laporan dari generasi yang berbeda tidak dapat memverifikasi peluncuran ini. | Baca peringatan dan kegagalan terlebih dahulu. Jika laporan kedaluwarsa atau pembaruan gagal, periksa stempel waktu sebelum mengandalkan hasil sebelumnya. |
| **Logs** | Tail mengikuti handle aplikasi lokal. Ini dapat mencakup beberapa peluncuran. | Bandingkan waktu dengan waktu peluncuran. Gunakan **Pause** untuk membaca jendela yang stabil dan **Refresh logs** untuk mengambil satu kali. |
| **Metrics** | Agregat berlaku untuk handle lokal. Riwayat CPU dan memori memerlukan izin terpisah. | Pilih **History**, lalu **Data** untuk nilai terbaru, rata-rata, dan puncak. Tanda hubung berarti tidak ada sampel saat ini. Angka nol berarti nilai nol yang terukur. |

**View logs** memindahkan fokus ke tab Logs. Tandai URL aplikasi
dengan `?tab=logs` atau `?tab=metrics`. Teks pencarian tidak disertakan dalam URL.
Berpindah panel akan menghentikan pembacaan latar belakang dari panel sebelumnya.

## Cakupan workspace dan stack {#workspace-and-stack-scope}

**Omnitron** menampilkan pengontrol dan proses lokalnya. **Projects** membuka registri. Pilih proyek untuk bekerja dengan stack, aplikasi, dan deployment-nya. Halaman seperti **Logs** dan **Topology** tersedia di kedua workspace dan menampilkan inventaris yang sesuai.

Sebagai contoh, misalkan proyek `reports` dan `billing` sama-sama menjalankan aplikasi bernama `api` di stack `dev`. Dari sistem **Overview**, buka baris `reports/dev/api`. Tujuannya adalah `/projects/reports/apps/dev/api`. Header mengidentifikasi proyek dan **Applications** aktif di bilah sisi. Dengan akses inventaris, breadcrumb induk membuka daftar aplikasi. Tautan yang dibagikan, tab baru, dan muat ulang semuanya merujuk ke aplikasi yang sama. Tombol Kembali peramban kembali ke workspace asal Anda.

Pilih **All stacks** untuk melihat inventaris lengkap proyek. Pilih sebuah stack untuk mempersempit daftar, misalnya `/projects/reports/apps?stack=dev`. Detail stack memiliki alamatnya sendiri, seperti `/projects/reports/stacks/dev`. Sebuah rilis dimiliki oleh proyek build-nya dan dapat memiliki pengamatan dari beberapa stack. Memilih sebuah stack akan mempersempit pengamatan tersebut dan menetapkan target deployment awal.

Lencana workspace menghitung jumlah stack proyek. Footer merangkum cakupan saat ini. Pada layar sempit, header hanya menampilkan nama stack. Buka pemilih untuk membaca nama yang panjang secara lengkap.

## Penempatan tindakan yang konsisten {#consistent-action-placement}

Kontrol kartu horizontal dan baris menempatkan penghapusan di tepi awal, dengan jarak
tambahan sebelum perintah biasa. Footer kartu mengelompokkan perintah biasa
di tepi akhir, dan grup akan turun ke baris berikutnya pada layar sempit. Kontrol khusus ikon
mengidentifikasi tindakan dan sumber dayanya untuk teknologi bantu.

Menu luapan menggunakan komponen bersama `RowActions`: perintah biasa di awal,
perintah destruktif di akhir di balik pemisah. Navigasi papan ketik mengikuti urutan
tersebut dan Escape kembali ke pemicunya. Dialog konfirmasi menempatkan Cancel
sebelum konfirmasi destruktif eksplisit. Pengurutan ulang kontrol tidak pernah menghapus
pemeriksaan peran, pembatasan kepemilikan, status nonaktif, atau langkah konfirmasi.

## Satu model papan ketik {#one-keyboard-model}

Console menggunakan tiga tingkat fokus: **Console → wilayah workspace → kontrol**.
Cincin fokus yang terlihat menandai kontrol yang aktif; pemilihan berkas tidak bergantung pada
kursor. Palet perintah menggunakan navigasi terotorisasi yang sama dengan bilah sisi.
Perintah papan ketik memanggil tindakan yang ada serta mempertahankan pemeriksaan izin,
dialog konfirmasi, dan status nonaktif.

| Cakupan | Tombol | Tindakan |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Cari halaman atau perintah yang tersedia |
| Console | Ctrl/Cmd+/ | Buka panduan papan ketik |
| Wilayah | F6 / Shift+F6 | Pindah maju / mundur antara navigasi, alat, tabel, dan workspace |
| Tampilan saat ini | `/`, R | Fokus ke pencarian yang tersedia; segarkan tampilan saat ini |
| Kontrol | Tab / Shift+Tab | Berpindah antar kontrol; tombol panah mengoperasikan tab dan menu |
| Tabel | Up/Down, Home/End, Page Up/Down | Telusuri baris; Enter membuka, Space memilih, Escape kembali ke viewport |
| Daftar berkas | Tab / Shift+Tab | Masuk ke panel pada daftar berkasnya; beralih A/B, termasuk pada layar sempit |
| Berkas | Escape | Beralih antara daftar berkas dan kontrolnya |
| Daftar berkas | Shift+Up/Down, Space, Ctrl/Cmd+A | Perluas pilihan, aktifkan/nonaktifkan berkas, pilih entri yang dimuat |
| Berkas | Enter, Left/Right, Alt+Left/Right | Buka, direktori induk/terpilih, riwayat direktori |
| Berkas | Ctrl/Cmd+L | Sunting jalur saat ini |
| Berkas | F2, F4, F5, Delete | Ubah nama, buka/sunting, salin ke panel lain, pindahkan ke sampah |
| Log | Home | Lompat ke log terbaru yang ditampilkan |
| Topologi | 0, 1 | Paskan grafik, pulihkan skala yang terbaca |

Memasuki panel berkas melalui Tab dari bilah sisi, F6, atau fokus terprogram akan mendarat pada
daftar berkasnya, sama seperti memilih baris dengan penunjuk. Tab kemudian beralih A/B.
Escape masuk ke alat panel, tempat navigasi Tab biasa tersedia; Escape
kembali ke daftar. Mengklik input atau pemilih secara sengaja mempertahankan perilaku
aslinya. F6 berpindah antar wilayah workspace, tidak termasuk breadcrumb bersarang.
Tombol ini juga keluar dari input SSH; di dalam dialog editor, tombol ini memutar di antara tab, alat,
dan dokumen dialog tersebut, tidak pernah kontrol latar belakang. Pintasan lain dan input teksnya tetap berada di permukaan tersebut;
Console tidak mencegat perintah yang diketik, teks yang sedang disusun, atau kejadian tombol yang sudah ditangani.
Dialog menangguhkan perintah latar belakang. Workspace Files atau SSH yang dipertahankan dalam keadaan tersembunyi
tidak dapat menjalankan pintasan untuk halaman lain.

Palet perintah menggunakan Prism `CommandPalette`; perilaku tabel dan pencarian bersama
berasal dari Prism `TableViewport` dan `SearchInput`. Bagian Console yang baru sebaiknya menggunakan
primitif ini dan `data-keyboard-region` untuk wilayah yang bermakna. Tombol
pencarian/penyegaran yang ada dapat mengekspos `data-console-command`; workspace khusus
mendaftarkan tindakan konteks dengan `useConsoleActions`, yang hanya aktif saat terlihat.
Hindari memasang listener keydown global lainnya. Jaga agar callback setiap perintah
tetap dibagikan dengan kontrol penunjuknya, dan periksa ulang izin pada batas RPC.

## Bukti dependensi dalam topologi {#dependency-evidence-in-topology}

Topologi menggabungkan status proses/kontainer yang terukur dengan hubungan yang dikonfigurasi.
`OmnitronProject.getTopology` menggunakan definisi aplikasi, resolver infrastruktur,
urutan prioritas lingkungan, dan referensi vault stack yang sama dengan pembuat peluncuran.
Diagnostik baca-saja menggunakan metadata bootstrap yang ditangkap dan berkas konfigurasi;
diagnostik tidak pernah mengimpor bootstrap aplikasi atau mengompilasi sumber aplikasi. Metadata
dipertahankan di seluruh serah terima backend. Ketika tidak ada deklarasi yang ditangkap yang tersedia,
dependensi berkas/lingkungan tetap ditampilkan dan cakupannya ditandai tidak lengkap.
Metode ini mengekstrak titik akhir basis data, Redis, S3, dan layanan yang dideklarasikan beserta `dependsOn`.
Tidak diperlukan konfigurasi grafik terpisah. Layanan bersama menerima tautan dari
setiap konsumen; titik akhir eksternal menjadi node terpisah dengan status **configured / unknown**
hingga terdapat bukti runtime yang independen.
Titik akhir loopback lokal dapat cocok dengan kontainer bersama di proyek lain pada
daemon yang sama ketika layanan dan port terpublikasinya mengidentifikasi tepat satu penyedia.
Alamat loopback jarak jauh tetap berada pada node fisiknya; kecocokan yang ambigu tetap menjadi
titik akhir yang dikonfigurasi. Tampilan sistem membatasi peringatan cakupan khusus aplikasi hanya pada
aplikasi yang ditampilkannya, sedangkan tampilan proyek mempertahankan cakupan stack-nya.

Pilih sebuah node dan buka **Connections** untuk memeriksa penyedia, konsumen, dan
kunci konfigurasi yang membentuk setiap hubungan. Panah menunjuk dari konsumen ke
penyedia; tautan kepemilikan bertuliskan **Provisioned for**. Tautan dependensi putus-putus menggambarkan
konfigurasi, bukan trafik terukur. Userinfo, jalur URL, parameter kueri, hash,
dan kredensial tidak pernah masuk ke respons topologi ini. Definisi yang hilang atau
dukungan backend yang tidak tersedia menghasilkan pesan data tidak lengkap, bukan
grafik kosong yang tampak lengkap.

Workspace sistem menggabungkan aplikasi dan kontainer daemon ini dengan
pengamatan stack jarak jauh lintas proyek; workspace proyek mempersempit inventaris tersebut. Ini bukan pelacakan paket: koneksi sembarang
yang dibuat hanya di dalam kode aplikasi tidak disimpulkan, dan konfigurasi saat ini
mungkin berbeda dari proses yang belum dimulai ulang. Kontainer berwarna hijau
mengonfirmasi kesehatan yang dilaporkannya, bukan koneksi setiap konsumen ke kontainer tersebut.

CLI mengembalikan bukti yang sama:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Jalur konsumen/penyedia menyisakan ruang untuk tautan dan menyusun ulang menjadi satu kolom pada layar
sempit. Memilih sebuah node akan menonjolkan koneksinya; inspektur juga menyediakan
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
| Grafik | Prism `Chart` / `useChart` (ApexCharts dimuat secara malas) |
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
  - `main.tsx` — titik masuk
  - `app.tsx` — akar <App/>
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
  - `stubs/` — stub fs/path untuk builtin Node yang ditarik oleh Prism
:::

## Peta rute {#route-map}

Bilah sisi (sidebar) dan palet perintah (command palette) menggunakan tujuan, izin, dan lima grup tugas yang sama (**Workspace**, **Delivery**, **Observability**, **Infrastructure**, dan **Administration**). Header menyediakan pemicu berlabel **Commands** (`Ctrl/Cmd+K`) dan menu **Account** yang menampilkan nama pengguna dan peran Anda, pilihan tema eksplisit (**Light**, **Dark**, **Use system theme**), **Keyboard shortcuts**, dan **Sign out**. Daemon memeriksa setiap pembacaan atau tindakan saat Console memanggilnya. Setelah masuk, buka sumber daya berdasarkan ruang kerja dan nama publiknya. Alamat yang tidak valid atau tidak diotorisasi akan menampilkan pemberitahuan tidak tersedia dengan tautan langsung ke halaman awal pertama yang dapat diakses tanpa memutar ulang kueri yang ditolak; marka buku (bookmark) yang tersimpan memvalidasi izin dan stack yang ada sebelum bernavigasi.

| Lokasi | Bagian | Contoh URL |
| --- | --- | --- |
| Sistem | Projects, Nodes, Backups, SSH workspace, Files, Traces, Alerts, Access, Audit, System, Settings, dan Owner recovery | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Proyek | Applications dan Stacks | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Keduanya | Overview, Agent Studio, Flows, Releases, Deployments, Pipelines, Logs, Metrics, Topology, Containers, dan Dashboard Builder | `/` dan `/projects/reports`, `/flows` dan `/projects/reports/flows`, `/metrics` dan `/projects/reports/metrics?stack=dev` |

Aplikasi proyek lokal terbuka di bagian **Applications** milik proyeknya. Deployment jarak jauh membuka stack yang melaporkannya. Proses mandiri (standalone) adalah milik controller dan dapat diperiksa dari **Overview** sistem. Izin akun untuk memeriksa proses dan izinnya untuk memulai atau menghentikannya diperiksa secara terpisah.

## Halaman demi halaman {#page-by-page}

### Ikhtisar {#dashboard}

Pilih proyek dan stack untuk melihat aplikasinya, termasuk yang teramati pada node jarak jauh. Di ruang kerja sistem, inventaris mencakup proses daemon ini, yang dikelompokkan berdasarkan proyek terdaftar dalam baris **By project** yang dapat diciutkan (menampilkan jumlah masalah per proyek dan total yang online, dengan grup **Unassigned processes** terpisah) serta tombol alih **List** untuk membandingkan setiap aplikasi secara berdampingan berdasarkan penggunaan sumber daya. Kembali dari halaman detail aplikasi akan memulihkan ruang kerja, baris, pencarian/filter, mode tampilan, dan grup yang diciutkan.
Ringkasan menghitung aplikasi yang online dan stack yang berjalan, serta menjumlahkan CPU dan memori residen yang dilaporkan untuk pilihan tersebut.

Baca **Process** dan **Health** secara bersamaan. Sebuah aplikasi dapat berstatus online sementara probe kesehatannya gagal. **Health unknown** berarti controller belum memiliki pengamatan. Kegagalan yang terkonfirmasi dan aplikasi yang terdegradasi muncul terlebih dahulu. Gunakan kolom pencarian aplikasi (**Filter applications**, tombol Escape menghapus teks sambil mempertahankan fokus) bersama dengan **Needs attention** untuk mempersempit tabel. Aplikasi yang dihentikan menyembunyikan angka placeholder nol untuk CPU, memori, waktu aktif (uptime), dan jumlah restart; **Resource distribution** hanya mencakup aplikasi yang online. Jika URL memilih stack yang sudah tidak ada di dalam proyek, Overview menampilkan peringatan dengan **View all stacks**. **Metrics** juga ditautkan langsung dari ruang kerja sistem. Dengan akses yang sesuai, nama lokal membuka aplikasi tersebut dan nama jarak jauh membuka stack yang melaporkannya.

Bentangkan **Resource distribution** untuk membandingkan enam pembacaan CPU atau memori terbesar dalam pilihan. Mulai Console 0.4.13, judul dan ikon chevron berbagi satu tombol alih. Pengguna keyboard dapat memfokuskannya dengan Tab dan mengalihkannya dengan Enter atau Space. Skala mengikuti pembacaan terbesar. CPU dapat melebihi 100% ketika beberapa core sedang digunakan. Penyegaran yang gagal mengidentifikasi sumbernya dan mempertahankan pembacaan terakhir yang tersedia. Sebelum pembacaan inventaris pertama berhasil, Console menampilkan kesalahan dan menawarkan **Retry**. Polling berkala dijeda saat tab tersembunyi.

### Daftar & detail aplikasi {#apps-list--detail}

Buka **Applications** di dalam suatu proyek. Setiap baris mengidentifikasi satu deployment beserta stack, status proses, kesehatan yang teramati, instans, PID, waktu aktif, CPU, dan memorinya. Cari berdasarkan nama aplikasi atau stack, atau filter berdasarkan status proses. Menghapus filter tersebut akan memulihkan inventaris di dalam stack yang dipilih.

Untuk aplikasi lokal, **Overview** menampilkan pengukuran proses, pool proses yang dideklarasikan, status build watch (**Watch off**, **Watch unconfirmed**, upaya build versus generasi yang diterima, dan **Last failed update seen here** setelah pemulihan), serta pemeriksaan kesehatan. **Logs** menampilkan entri log dan filter levelnya, terbuka langsung untuk runtime yang dipilih, dan mempertahankan filter daftar Anda sebelumnya saat Anda kembali. **Metrics** memuat riwayatnya saat dibuka. Operator dengan izin yang sesuai dapat memulai aplikasi yang berhenti, me-restart atau menghentikan aplikasi yang sedang berjalan, atau menyegarkan pengamatan. Pelindung perintah tertunda (pending command guard) bersama di dalam tab mencakup **Applications**, detail aplikasi, dan **Topology** (menahan kunci in-flight per-handle sehingga klik bersamaan pada satu proses tidak dapat menggandakan perintah, dan mensyaratkan generasi peluncuran baru — bukan hanya perubahan PID saja — untuk mengonfirmasi **Restart**); kesalahan tetap dibatasi pada proyek, stack, dan handle tersebut. Jika perintah mengalami batas waktu (timeout) atau kehilangan pengakuan (acknowledgement) RPC-nya, Console menyarankan untuk memeriksa proses sebelum mencoba lagi dan menyegarkan inventaris alih-alih melaporkan kegagalan sebagai sesuatu yang pasti. Tindakan siklus hidup jarak jauh berada pada stack target.

### Stack {#stacks}

**Stacks** menampilkan kartu untuk cakupan saat ini, termasuk status runtime, aplikasi yang online dan terkonfigurasi, serta jumlah node.

Buka sebuah stack untuk memeriksa runtime-nya. Ringkasan menampilkan kesiapan, cakupan (termasuk `X/Y nodes observed` saat inventaris aplikasi bersifat parsial), kesehatan replikasi (menandai `Check replication on N node(s)` saat suatu node melaporkan tingkat keparahan atau kesalahan terakhir meskipun dengan antrean saat ini), dan setiap kegagalan atau masalah preservasi yang teramati (`Not ready`). **Runtime** mencantumkan aplikasi dan infrastruktur bersama dengan tombol alih **Process details** yang menjaga kolom PID, waktu aktif, dan instans tunggal tetap diciutkan hingga diminta. **Releases & history** memuat bukti peluncuran dan hasil yang tercatat secara lazy saat dibuka dan hanya melakukan polling status rilis saat aktif. **Configuration** menampilkan deklarasi dan kebijakan infrastruktur. Bagi operator dengan perubahan yang diizinkan, tab ini adalah **Configuration & actions**. Start, deploy, dan stop menggunakan jalur peninjauan dan otorisasi normal.

Stack dengan penghentian bertanda tangan yang terkonfirmasi menawarkan **Resume installed apps** kepada operator. Halaman detail menampilkan tanda terima (receipt) setiap target, aplikasi yang terkonfirmasi, dan alasan kegagalan. Setelah pemulihan parsial atau tanda terima lama (legacy), **Review new stop…** membuka inventaris untuk peninjauan baru. Lihat [Lanjutkan aplikasi terinstal](./projects.md#resume-installed-applications).

**Diagnose**, pada kartu stack atau halaman detailnya, membuka laporan kesiapan sesuai permintaan. Fitur ini terpisah dari Start: fitur ini tidak pernah memprovisikan layanan, memulai aplikasi, menjalankan perintah kesehatan kontainer, atau menerapkan migrasi. Indikator progres muncul segera; hasilnya membawa waktu pengamatan, alasan masing-masing, dan tindakan selanjutnya. **Needs attention** menyembunyikan pemeriksaan yang telah terverifikasi. Penyegaran yang gagal mempertahankan laporan sebelumnya dan menandainya sebagai usang (stale).

Laporan membedakan antara **Verified**, **Planned change**, **Blocked**, dan **Not verified**. Kontainer PostgreSQL yang belum ada dapat berupa pembuatan yang direncanakan; nama yang dimiliki oleh stack lain atau port yang sudah terpakai merupakan pemblokir. Image yang hilang memerlukan pull; volume bernama yang hilang akan dimulai dalam keadaan kosong. Bind mount yang hilang memblokir proses startup alih-alih diperlakukan sebagai direktori konfigurasi kosong yang dapat digunakan.

Diagnosis baca-saja menggunakan deklarasi bootstrap yang tersimpan dan konfigurasi aplikasi statis saat ini. Deklarasi yang hilang atau berubah tetap belum terverifikasi. Administrator dapat menggunakan **Refresh declarations…**, yang secara eksplisit mengimpor kode proyek tepercaya dalam proses terisolasi, lalu mengulangi diagnosis. Ini adalah izin yang terpisah dari izin melihat laporan.

Implementasi pertama memeriksa prasyarat Docker lokal. Untuk stack jarak jauh, diagnosis memvalidasi konfigurasi dan penempatan tetapi secara eksplisit membiarkan prasyarat host target tidak terverifikasi; diagnosis tidak pernah menggunakan Docker workstation ini sebagai bukti untuk node jarak jauh. Gunakan diagnostik Nodes dan `omnitron infra inspect project/stack` untuk bukti RPC dan layanan host pelengkap. Kredensial basis data, skema, migrasi, dan keberhasilan startup aplikasi tetap berada di luar pemeriksaan ini.

Rasio stack dan aplikasi masing-masing berarti **berjalan / terkonfigurasi** dan **deployment online / terkonfigurasi**. Proyek dengan satu stack jarak jauh yang berjalan dan satu stack lokal yang berhenti menampilkan `1/2 stacks`, dan enam aplikasi yang dideklarasikan di kedua stack menampilkan `6/12 apps`. Memilih stack lokal saja menghasilkan `0/1` dan `0/6`. Footer dan dasbor membaca stack dan aplikasi dari respons inventaris yang sama; jawaban yang terlambat tidak dapat menggantikan penghitung ruang kerja lain. Pengamatan yang gagal mempertahankan jumlahnya dengan penanda usang (stale). Menu ruang kerja menampilkan total stack yang terkonfigurasi untuk proyek yang tidak aktif alih-alih menyajikan status yang tidak teramati seolah-olah sedang aktif.

Kartu rilis stack lokal melabeli pilihan tahan lamanya (durable) sebagai **Release for next start**. Buka **Deploy release…** untuk memeriksa sebuah rilis. **Prepare release** memverifikasi berkasnya sebelum jendela pemeliharaan. Jika deklarasi kandidat hilang atau usang, administrator dapat memilih **Update declarations…** untuk rilis dan stack tersebut. Dialog memeriksa admisi lagi setelah pengambilan. **Inspect stack** membuka target ketika prosesnya saat ini harus berhenti.
Setelah penghentian yang terkonfirmasi, **Deploy** memulai kode yang dipilih. Untuk mencegah start ganda atau percobaan ulang yang tidak disengaja saat start sedang berlangsung (in flight), dialog deployment rilis menggabungkan referensi dispatch sinkron dengan penanda `sessionStorage` per-tab, per-operator (`omnitron.submitted.*`) dan menampilkan pewaktu berjalan langsung (`role="timer"` dengan `aria-live="off"`, mengumumkan tahap yang belum pasti melalui `aria-valuetext`). Saat start mengembalikan `outcome.state === 'unconfirmed'`, dialog mencatat `DeploymentObservation` yang terikat ke `review.digest` 64-heksadesimal, `nodeId`, `releaseId`, `rollbackRelease`, `recoveryRunId`, dan `manifestSha256`, melakukan polling status stack setiap 5 detik, serta menawarkan **Check launch status** untuk memverifikasi stack yang berjalan tanpa mengirim ulang start. Commit probe pemulihan pasca-penulisan (post-write) menerima OID Git huruf kecil penuh (SHA-1 40 karakter atau SHA-256 64 karakter), dan baik **Stack filter** di header maupun input pemulihan menggunakan tinggi dan jarak berskala `rem` sehingga label tetap tidak terpotong pada ukuran teks browser 200%. **Use working tree…** muncul pada stack lokal yang dihentikan yang mengizinkan peluncuran dari sumber. Opsi ini memulai stack dari direktori terdaftarnya dan mengubah pilihan untuk restart di masa mendatang.

Di **Review stop…**, aktifkan **Keep infrastructure** untuk menghentikan aplikasi saja. Konfirmasinya menjadi **Stop applications**, dan inventaris melabeli sumber daya yang dipertahankan sebagai **Containers kept**. Dengan opsi ini nonaktif, **Stop stack** menghapus daftar **Containers to remove** setelah aplikasi keluar. Mengganti mode akan membuang peninjauan sebelumnya dan mengambil digest baru; konfirmasi tetap dinonaktifkan selama peninjauan pengganti sedang dimuat, tidak lengkap, atau tidak didukung oleh controller. Pemirsa (viewer) dapat memeriksa inventaris yang sama tetapi tidak dapat mengeksekusi salah satu penghentian tersebut. Kontainer yang dipertahankan tetap terlihat di diagnostik runtime meskipun status aplikasi adalah **Stopped**. Tidak ada mode yang menghapus rilis yang dipilih, dan keduanya menonaktifkan pelanjutan aplikasi otomatis hingga ada start eksplisit.

ID yang dipilih adalah maksud peluncuran (launch intent). Kesehatan aplikasi saat ini dan setiap bukti rilis dari pemilik menggambarkan eksekusi aktual. Catatan transfer atau ID yang dipilih saja tidak dapat memastikan bahwa setiap proses yang berjalan telah memuat rilis tersebut. Lihat [Sematkan stack lokal](./releases.md#pin-a-local-stack) untuk batasan CLI dan pemulihan data.

### Log {#logs}

Penampil global mencakup log aplikasi lokal dan yang direplikasi. Pilih satu
handle aplikasi secara spesifik dan, secara opsional, satu node jarak jauh yang
terdaftar. Nilai defaultnya tetap log daemon; memilih **Semua Aplikasi** akan
menghapus filter aplikasi tersebut.

**Node → Diagnostik → Berjalan di node ini → Log** membawa aplikasi sekaligus
node registri ke `/logs?app=…&node=…`. Ini berfungsi untuk aplikasi yang proyek
produksinya tidak terdaftar di mesin lokal. Diagnostik yang sama menampilkan
status kesehatan setiap aplikasi dan pemeriksaan individualnya secara terpisah
dari status prosesnya: proses yang online tetap dapat memiliki antrean email
yang tidak sehat.

Diagnostik melaporkan transport RPC, autentikasi, kesegaran heartbeat, dan waktu percobaan ulang secara terpisah dari backlog replikasi dan pengakuan (acknowledgement). Kegagalan pembacaan tetap mempertahankan penyebabnya alih-alih tampil sebagai antrean kosong atau node yang belum diperiksa. Perbaikan historis menampilkan jumlah terverifikasi/dipulihkan secara terpisah; jurnal rekonsiliasi yang tidak dapat dibaca tetap menjadi peringatan. Interpretasi yang sama tersedia melalui `omnitron node check <id>`; lihat [diagnostik operasional](./diagnostics.md#rpc-connection-and-replication).

Diagnostik memisahkan saluran replikasi dari relai telemetri opsional.
Setiap node yang diperbarui mengekspos observasi relainya: controller dapat
melaporkan agregator basis data lokal; worker secara eksplisit melaporkan **tidak
berlaku** dan mengarahkan ke replikasi yang tahan lama (durable). Endpoint yang
tidak ada pada backend yang lebih lama tetap **tidak tersedia**, begitu pula
kesalahan autentikasi dan konektivitas. CLI dan Console menginterpretasikan
kontrak yang sama; ketiadaan data tidak pernah diubah menjadi pembacaan sehat
atau tanpa kehilangan (zero-loss) yang dibuat-buat.

Mode langsung (live) melakukan polling pada `OmnitronLogs.streamLogs`; rentang
waktu dan halaman yang lebih lama menggunakan `queryLogs`. Keduanya menerapkan
filter node, aplikasi, level, dan label yang sama. Paginasi riwayat membekukan
batas `from` dan `to` serta membaca ulang baris batas di setiap halaman; jika
riwayat bergeser di bawah kursor, Console akan meminta Anda menyegarkan halaman
alih-alih melewatkan atau menduplikasi entri. Menghapus filter tetap
mempertahankan parameter URL proyek dan stack yang dipilih. Pencarian aplikasi,
node, dan pesan tetap terlihat. **Filter** memperluas label, level, rentang
waktu, dan perintah CLI yang dapat disalin; penghitungnya menampilkan grup filter
lanjutan yang aktif meskipun dalam kondisi diciutkan. Menciutkan panel ini tidak
mereset kueri. Pesan menempati baris terpisah di layar sempit dan dapat diperluas
dengan Enter, Spasi, atau pointer, termasuk entri tanpa metadata terstruktur.
Warna teks dan tingkat keparahan mengikuti tema terang atau gelap yang aktif.
Pencarian mencocokkan teks pesan literal dalam rekaman yang tersimpan. Filter level mencocokkan setiap level yang dipilih secara tepat dalam tampilan langsung maupun historis. Pilih `unknown` untuk menemukan pesan yang sumbernya tidak menyertakan tingkat keparahan yang dapat dikenali. Untuk pilihan yang sama pada node jarak jauh, gunakan `omnitron logs <app> --node <node> --level unknown`. Filter CLI berperingkat seperti `--level warn` juga menyertakan tingkat keparahan yang lebih tinggi. Perluas baris untuk memeriksa node sumbernya, metadata terstruktur, dan—ketika `traceId` tersedia—langsung melompat ke jejak terdistribusi tersebut di **Jejak** tanpa kehilangan filter log Anda.

Kontrol salin menyediakan `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100`
untuk cakupan aplikasi/node yang dipilih. Filter pencarian, level, dan waktu
tidak disertakan dalam perintah dasar tersebut; `--grep` pada CLI merupakan
ekspresi reguler. Gunakan **Hapus filter** untuk menghapus filter log yang aktif
tanpa kehilangan ruang kerja yang dipilih.

Administrator yang perannya mencakup `OmnitronTelemetry.previewReset` dan
`OmnitronTelemetry.resetHistory` juga melihat **Reset riwayat** di **Log**.
Konfirmasi menggunakan `ReviewDialog` milik Prism dengan frasa konfirmasi yang
diketik (`RESET LOGS` atau `RESET BOTH`) dan menawarkan **Periksa catatan audit**
jika balasan konfirmasi hilang, sesuai dengan [`omnitron telemetry reset`](./cli.md#telemetry-reset).

### Metrik {#metrics}

**Metrik** menggunakan grafik Prism untuk CPU dan memori residen, dengan
jendela waktu 5 menit, 15 menit, dan 1 jam. Bucket masing-masing berupa rata-rata
10 detik, 30 detik, dan 1 menit. Label waktu menggunakan zona waktu lokal browser;
nilai byte menggunakan unit biner (KiB, MiB, GiB). CPU tidak dibatasi hingga 100%.

Di ruang kerja sistem, kartu-kartu merangkum proses milik controller. Di dalam
proyek, kartu tersebut menghitung aplikasi dalam stack yang dipilih,
menggunakan inventaris yang sama dengan **Aplikasi**. Riwayat mempertahankan
identitas metrik, aplikasi, dan node pelapor. Alias stack jarak jauh diselesaikan
dari deployment stack dan registri node; nama aplikasi yang cocok di mesin lain
tidak disertakan. Total aplikasi adalah pengaturan default; baris proses anak
bersifat opsional (opt-in) dan tidak boleh ditambahkan ke total induk.

- Pilih chip seri dengan pointer atau keyboard untuk menyembunyikan/menampilkannya, serta bandingkan sumber CPU dan memori berlabel secara langsung (termasuk pembacaan ringkas yang mudah diakses pada viewport seluler).
- **Data** membuka tabel yang dapat digulir dengan keyboard berisi nilai terbaru,
  rata-rata, puncak, jumlah sampel, dan waktu sampel terakhir. Rata-rata dan
  puncak menggambarkan bucket yang dikembalikan, bukan nilai ekstrem tingkat
  peristiwa mentah.
- Bucket yang hilang memutus garis grafik. Jendela kosong dan kueri yang gagal
  memiliki status berbeda; penyegaran yang gagal mempertahankan grafik
  sebelumnya dengan peringatan yang terlihat. Diagnostik penyimpanan juga
  memisahkan pembatasan arsip yang disengaja saat tekanan disk (`sampledOut`,
  ditampilkan dalam detail status tanpa peringatan) dari kehilangan akibat luapan
  buffer (`droppedSamples`).
- **Live** mengontrol polling 10 detik. Penyegaran manual tetap tersedia.
  Mengubah cakupan atau jendela waktu memuat pilihan tersebut satu kali meskipun
  Live dijeda.
- Penyerapan log secara eksplisit berlaku di seluruh daemon. Panel opsional
  **Penyimpanan log** menampilkan jumlah kumulatif untuk semua proyek, terlepas
  dari jendela waktu yang dipilih. Pemindaian penyimpanannya hanya berjalan saat
  diperluas, paling banyak satu kali per menit secara otomatis.
- Administrator dengan `OmnitronTelemetry.previewReset` dan
  `OmnitronTelemetry.resetHistory` dapat membuka **Reset riwayat** dari
  **Metrik** untuk melihat pratinjau dan memotong riwayat metrik controller
  (`RESET METRICS` atau `RESET BOTH` di `ReviewDialog`), dengan **Periksa
  catatan audit** tersedia jika responsnya tidak diketahui.

Gunakan [Pembuat Dasbor](#dashboard-builder) di kedua ruang kerja untuk menyusun
panel. **Metrik** dan **Pembuat Dasbor** berbagi satu pembaca riwayat yang
sama, sehingga mengubah rentang waktu tidak mengambil ulang inventaris proses,
jumlah log, atau status penyimpanan.

### Topologi {#topology}

Tindakan **Ruang kerja** membuka [editor target](./topology.md): draf berversi,
validasi penempatan, panel **Kapasitas replika** (dengan **Tambahkan replika ke
draf** ketika `capacity` stack dideklarasikan), bukti koneksi, dan penerimaan
yang ditinjau. Target yang diterima terpisah dari konfigurasi deployment dan
restart; migrasi runtime tidak dijalankan oleh editor.

`/topology` adalah diagram deployment yang dibangun dari `OmnitronProject.listStacks`,
`OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`,
`OmnitronDaemon.list` / `status`, dan `OmnitronInfra.listContainers`. Diagram
ini menampilkan mesin, aplikasi, layanan yang disediakan, dan gateway dari
stack yang dipilih. Garis penghubung (edge) merepresentasikan
kepemilikan/dependensi layanan yang dideklarasikan, bukan lalu lintas jaringan
yang teramati. Pembacaan yang tidak lengkap diberi label secara eksplisit.

Grafik terbuka pada skala yang mudah dibaca (100% jika satu kartu muat),
alih-alih mengecilkan seluruh deployment ke dalam jendela. Kartu Prism yang
ringkas menampilkan nama, status, dan pembacaan utama; daftar proses,
pengidentifikasi image, dan konfigurasi lengkap tetap berada di inspektur.
Grafik dependensi menggunakan jalur konsumen/penyedia dengan celah perutean yang
jelas; di layar sempit, jalur tersebut menjadi satu kolom. Grafik tanpa bukti
dependensi menggunakan kisi ringkas. Inspektur Koneksi menjelaskan bukti untuk
setiap tautan.

Bilah alat menyediakan pencarian node, tampilan grafik dan daftar, zoom, kunci
penempatan, layar penuh, dan penyegaran. **Sesuaikan grafik** menampilkan setiap
node. Klik persentase untuk kembali ke skala yang mudah dibaca. Seret kanvas
untuk menggeser, cubit untuk memperbesar/memperkecil, atau tahan Ctrl/Command
sambil menggulir untuk melakukan zoom. Saat kanvas memiliki fokus, tombol panah
menggeser tampilan, `+` dan `-` melakukan zoom, `0` menyesuaikan grafik, dan `1`
memulihkan tampilan yang mudah dibaca. Peta mini memiliki inset di sekitar
viewport-nya dan muncul ketika kanvas memiliki cukup ruang, termasuk saat
inspektur terbuka.

Seret kartu untuk mengubah posisinya. Kartu yang difokuskan bergerak dengan
tombol panah. Tahan Shift untuk menggesernya lebih jauh. **Kunci posisi node**
mencegah pergerakan yang tidak disengaja. Penempatan bertahan di seluruh polling
dan pemuatan ulang di browser ini untuk proyek dan stack yang dipilih. **Atur
node** menghapus penempatan tersebut dan memulihkan tata letak responsif.
Mencari atau memilih node membawanya ke dalam tampilan pada skala yang mudah
dibaca. Memindahkan kartu hanya mengubah posisinya di peta.

Tautan yang dideklarasikan menggunakan port yang berbeda dan membelok
menghindari kartu yang menghalangi. Dependensi bersama menggunakan jalur
terpisah. Koneksi antar kartu di kolom yang sama memanfaatkan ruang kosong di
sampingnya. Kanvas lebar menempatkan grup deployment berdampingan. Layar sempit
menampilkan satu kolom. Pilih node untuk menyoroti tautan langsungnya atau
pilih **Fokuskan tautan** untuk mengisolasinya. Buka **Koneksi** untuk melihat
bukti yang tercatat. Jika sebuah kartu menghalangi rute, hubungannya tetap
tersedia di daftar ini.

Memilih node akan membuka inspektur di samping grafik pada jendela lebar dan
lembar modal pada jendela sempit. Tab Prism menawarkan ikhtisar, koneksi,
konfigurasi, metrik, dan log yang tersedia. Riwayat CPU/memori untuk aplikasi
lokal berasal dari layanan metrik, bukan dari sampel yang dibuat-buat saat laci
(drawer) dibuka. Pembacaan diperbarui seiring polling; mengubah cakupan akan
menghapus pilihan lama. Kapasitas host yang tidak diketahui tidak dirender
sebagai pengukur (gauge). Kontrol siklus hidup lokal mengikuti izin Console;
aplikasi jarak jauh tetap dikelola melalui stack pemiliknya.

### Kontainer {#containers}

`/containers` di ruang kerja Omnitron menampilkan inventaris Docker milik
controller ini, termasuk kontainer control-plane dan kontainer yang belum
ditetapkan. Di dalam proyek, **Semua stack** menampilkan kontainer lokal yang
dimiliki oleh proyek tersebut dan tautan ke stack jarak jauhnya. Pemilihan stack
lokal mempersempit tabel ke label kepemilikannya yang terdaftar. **Total lokal**
menghitung baris dalam cakupan tersebut.

Memilih stack jarak jauh atau klaster menampilkan infrastruktur hanya-baca yang
dikelompokkan berdasarkan node, dengan observasi yang sama seperti halaman
detail stack. Setiap baris yang tersedia menampilkan layanan dan kontainer,
beserta port, siklus hidup, kesehatan, dan pengaturannya yang dilaporkan. Sebuah
node dapat melaporkan inventaris kosong. Inventaris yang tidak tersedia
menampilkan cakupannya dan alasan apa pun yang dilaporkan. Perluas **Layanan
terkonfigurasi** untuk memeriksa deklarasi yang status runtime-nya belum
teramati.

Akses langsung memuat lokasi stack yang hilang melalui penyimpanan proyek
bersama. Lokasi yang tidak diketahui menampilkan status memuat; pembacaan yang
gagal menjelaskan kegagalannya dan menawarkan Coba lagi. Halaman ini tidak pernah
memperlakukan metadata stack yang tidak tersedia sebagai bukti bahwa tidak ada
stack jarak jauh. Bilah status mengelola penyegaran berkelanjutan, dan pembaca
yang bersamaan berbagi satu permintaan.

Inventaris menampilkan status yang teramati, image, kesehatan, port yang
dipublikasikan, dan cakupan. **Tidak dilaporkan** tidak menunjukkan status
sehat, dan **Belum siap** memeriksa probe kontainer native terbaru (`probeIssue`)
secara independen dari kesehatan Docker agregat. Buka **Periksa ruang** untuk
memeriksa margin volume host, batas penulisan MinIO (dengan penjaga snapshot
kedaluwarsa agar estimasi usang tidak dapat digunakan ulang), serta reservasi
batch penyimpanan yang aktif atau dijeda. Periksa log dari sebuah baris.
Memulai, menghentikan, menghapus, dan memuat log mengikat setiap mutasi ke ID
Docker persis dari kontainer yang ditinjau (`expectedContainerId`), menampilkan
progres pada kontainer yang terpengaruh, merekonsiliasi balasan yang belum
terkonfirmasi di seluruh penyegaran, dan mencegah tindakan duplikat bersamaan
sehingga klik yang usang tidak dapat bertindak pada kontainer yang dibuat ulang.
Setelah permintaan siklus hidup, Console menyegarkan inventaris yang teramati
sebelum mengaktifkan tindakan lain. Batas waktu habis (timeout) atau RPC yang
terputus berarti pengakuan (acknowledgement) tidak tersedia: operasi mungkin
sudah selesai. Console menampilkan ketidakpastian tersebut dan tidak pernah
memutar ulang mutasi secara otomatis. Jika penyegaran juga gagal, tabel
mempertahankan inventaris terakhir dengan kesalahan baca terpisah; periksa
status saat ini sebelum mencoba lagi. Kegagalan lainnya tetap mempertahankan
alasan yang dilaporkannya. Tindakan siklus hidup tetap mematuhi peran dan
kepemilikan. Indikator **Hanya baca** menjelaskan batasan klaster atau platform;
fokuskan indikator tersebut untuk memeriksa alasannya.

### Deployment {#deployments}

Buka **Deployments** di workspace sistem untuk melihat transfer dan start yang tercatat di seluruh proyek. Pilih proyek atau stack untuk mempersempit tabel. Stack yang tercatat dengan pemilik yang diketahui akan tertaut ke stack milik proyek tersebut. Buka **Stacks** untuk memeriksa statusnya saat ini, **Releases** untuk memilih build, atau **Audit** untuk riwayat kejadian lengkap.

Tabel bawaan menampilkan start tercatat terbaru per stack, termasuk
sumber, aktor, dan rilisnya bila tercatat. Hal ini tidak membuktikan apa yang sedang berjalan saat ini.
Tabel aplikasi lama yang terpisah mempertahankan catatan yang lebih tua, yang label versi
dimintanya dan status keberhasilannya tidak menetapkan deployment artefak. Jalur mutasi
lamanya dinonaktifkan di RPC maupun Console; gunakan alur kerja rilis/stack
untuk deployment atau kembali ke rilis sebelumnya.

Observasi transfer mengikuti proyek dan stack yang dipilih, termasuk konfigurasi
yang diimpor. Setiap baris menampilkan node, aplikasi, fase terakhir, dan pesan diagnostik.
**Transfer details** menampilkan ID operasi, waktu observasi, dan ID rilis
apa pun. Observasi yang kedaluwarsa atau terinterupsi menunjukkan bahwa penyelesaiannya tidak diketahui.
Controller versi sebelumnya dapat mengembalikan observasi tanpa atribusi, yang memiliki daftar
terpisah yang dapat diperluas. Halaman ini hanya meminta tampilan yang diizinkan bagi pengguna saat ini.
CLI mengekspos observasi yang sama melalui `omnitron stack progress`.

### Peringatan {#alerts}

Buka **Alerts** di navigasi global untuk melihat peringatan di seluruh workspace.
Saat bilah status menampilkan jumlah yang sedang aktif, pilih angka tersebut untuk langsung menuju **Active
Alerts** di `/alerts#firing`. Ini juga berfungsi dari workspace proyek. Tautan
bilah status memerlukan izin untuk membaca ringkasan peringatan, peringatan aktif,
dan aturan.

Notifikasi desktop dan suara menggunakan izin baca peringatan aktif. Pembacaan pertama
yang berhasil mencatat apa yang sudah aktif. Peringatan berikutnya pada atau di atas
tingkat keparahan yang dipilih di **Settings** dapat memberi tahu Anda dari halaman mana pun, termasuk
tab latar belakang. Mencabut akses atau keluar (*sign out*) akan membuang pembacaan yang tertunda. Sesi yang baru
diotorisasi dimulai dengan daftar peringatan aktifnya sendiri.

Daftar aktif menampilkan hingga 100 peringatan aktif terbaru, beserta tingkat
keparahan, pesan, dan waktu pemicuannya. Peringatan yang sudah diakui tetap berada di daftar
hingga terselesaikan. Jika peringatan selesai sebelum Anda membuka tautan, bagian tersebut
menampilkan bahwa tidak ada peringatan aktif. Mengakui peringatan dan mengedit
aturannya masing-masing memerlukan izin yang sesuai; pembaruan dan penghapusan aturan meneruskan
`expectedRevision` yang optimistis sehingga pengeditan bersamaan gagal dengan bersih alih-alih
saling menimpa secara diam-diam.

Panel **Notifications** terpadu (dibangun dengan `NotificationCenter` milik Prism)
menggabungkan notifikasi peringatan dan flow dalam satu umpan dan menyinkronkan tanda terima
baca privat per akun di seluruh tab melalui `OmnitronAlerts.markNotificationsRead`,
`OmnitronFlows.markNotificationsRead`, dan event push `daemon.inbox_changed`.
Dialog peninjauan menggunakan `ReviewDialog` milik Prism sehingga judul dan tindakan konfirmasi
tetap terlihat saat menggulir inventaris yang panjang.

### Pipeline {#pipelines}

Buka **Pipelines** untuk mengedit definisi dan **Runs** untuk memeriksa langkah-langkah dari eksekusi (*run*) yang tercatat. Workspace yang dipilih memfilter definisi berdasarkan targetnya saat ini dan eksekusi berdasarkan target yang disimpan saat admisi; Anda dapat mencari eksekusi secara langsung dan memeriksa nama otomatisasi asli dari setiap eksekusi beserta cakupan targetnya. Definisi dengan target di beberapa stack muncul di setiap workspace yang cocok. Tanda terima lama yang hanya memiliki proyek muncul di bawah **All stacks** untuk proyek tersebut. Pembacaan yang gagal pada halaman berikutnya mempertahankan `page` saat ini di `AdminDataTable` sehingga **Previous page** tetap dapat diakses.

**Cancel run** menampilkan pemberitahuan pra-pembatalan yang mengingatkan operator bahwa proses jarak jauh dapat berlanjut setelah pembatalan dan bahwa pembatalan tidak mengurungkan perubahan jarak jauh. Jika balasan RPC pembatalan hilang atau gagal, Console menyegarkan ID eksekusi asli dan pipeline (tidak pernah mencoba ulang pembatalan secara otomatis) dan menampilkan status yang diamati atau ketidaktersediaannya beserta peringatan untuk memeriksa pekerjaan jarak jauh di node. Baik baris riwayat eksekusi (bahkan tanpa akses detail) maupun detail eksekusi memunculkan peringatan pemeriksaan pekerjaan jarak jauh untuk eksekusi berstatus `cancelling`, `cancelled`, dan `interrupted`. Eksekusi dengan langkah mana pun yang melaporkan `remoteOutcome === 'unconfirmed'` turun ke status peringatan, menahan tanda terima konfirmasi build dan deployment (menampilkan **Unconfirmed** di aktivitas deployment), mengecualikan langkah build yang tidak terkonfirmasi dari langkah build terakhir yang selesai, dan melabeli hasil langkah (`· Script exited`, `· Remote command exited`, atau `· Remote command unconfirmed`). Dari eksekusi yang terinterupsi, gunakan **Inspect remote receipts** untuk memeriksa target atau **Continue remaining steps** untuk melanjutkan pekerjaan yang telah ditinjau. Menutup panel detail eksekusi akan mengembalikan fokus keyboard ke viewport tabel riwayat eksekusi (atau kolom pencarian) saat polling latar belakang menghapus eksekusi dari filter yang aktif, dan melewati animasi geser di bawah `prefers-reduced-motion: reduce`.

### Trace {#traces}

`/traces` adalah penampil trace terdistribusi cakupan sistem yang didukung oleh
`OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace`, dan
`OmnitronTraces.getServiceMap`. Menavigasi dari `traceId` entri log akan membuka
dan memuat trace yang cocok secara langsung dalam satu kueri sambil mempertahankan konteks
navigasi. Daftar trace melakukan polling `queryTraces` setiap 15 detik (dijeda saat
dialog detail trace terbuka, dengan penyegaran manual melalui tombol bilah alat atau `R`).

Filter daftar trace terbaru (hingga 50 trace yang cocok, dipaginasi 10 baris per
halaman melalui `AdminDataTable`) berdasarkan **Service**, **Operation**, dan
**Min duration (ms)**, atau setel ulang semua filter dalam satu klik. Memilih baris trace
membuka dialog modal **Trace details** yang merender **`TraceTimeline`**, menampilkan
layanan, operasi, bilah linimasa relatif, durasi, dan chip status `ok` / `error`
untuk setiap span. Di atas daftar, **Service map** diciutkan secara bawaan
di balik tombol pengalihnya; saat diperluas, ia menjalankan polling `getServiceMap`
15 detiknya sendiri dan membuat tabulasi jumlah panggilan sumber-ke-tujuan, latensi rata-rata,
dan persentase kesalahan (disorot setiap kali `row.errorRate > 0`).

### Node {#nodes}

`/nodes` — inventaris node armada. Per node:
- Status, nama host, stempel waktu terakhir terlihat.
- Bilah uptime (90 hari segmen hijau/kuning/merah — didukung oleh
  `getUptimeBar`).
- Waktu pemeriksaan kesehatan tercatat terbaru menyegarkan bersama status node, secara independen dari agregasi historis yang lebih lambat. Pembacaan riwayat yang tidak tersedia tetap mempertahankan bukti terakhir dan menampilkan peringatan.
- Uji konektivitas SSH.
- Tindakan per node: drain, hapus, edit.
- Mengedit host, port SSH, pengguna, atau metode autentikasi node akan menghapus draf kredensial SSH yang telah dimasukkan dan memblokir **Save** hingga kunci atau kata sandi yang terdaftar dipilih secara eksplisit untuk tujuan baru; kunci yang ditemukan tidak pernah dipilih secara otomatis. Mengubah nama node akan mempertahankan kredensial yang tersimpan. Mengganti kunci terenkripsi memerlukan frasa sandi baru atau mencentang secara eksplisit opsi untuk menghapus frasa sandi yang tersimpan. Kehilangan akses penemuan kunci hanya menghapus kolom kunci dan frasa sandi.
- **Diagnose** melaporkan partisipasi klaster, aplikasi node yang tidak sehat (menganggap kedaluwarsa pemeriksaan kesiapan yang sudah usang alih-alih menyajikan hasil lulus lama sebagai status terkini) dan operasi penerima yang diiklankan oleh backend tersebut; filter node yang tidak sehat mempertahankan fokus saat menyelidiki diagnostik tercakup. Bukti partisipasi yang hilang dari daemon versi lebih lama ditampilkan sebagai tidak diketahui.

Di **Nodes → Managed backend updates**, seorang administrator memilih build dan
urutan server. **Stage from controller catalog** mendistribusikan runtime tersegel yang cocok
ke setiap server. Persiapan segera mengembalikan tautan dan menampilkan progres
kualifikasi, pengatur waktu berlalu langsung, chip **Current at preflight**, dan
`preflightSelectionRevision` di bawah **Owner and rollback details**. Tinjau kandidat,
pemilik, dan target rollback setiap server sebelum memilih
**Apply reviewed plan**. Parameter URL `?rollout=` yang berulang atau kosong akan
ditolak dengan reset **Latest rollout**; penjaga `sessionStorage` per tab +
in-flight memblokir klik rencana/terapkan duplikat saat merekonsiliasi, membuang
tanda terima yang usang atau regresif (`discardSuperseded`), menawarkan kontrol **Check status** dan
**Follow request**, dan menyegarkan tabel node secara otomatis setelah rollout
mencapai status terminal. Pengguna dengan peran Viewer dapat membuka kembali tanda terima untuk melihat apa yang
telah selesai dan di mana eksekusi berhenti. Lihat
[handoff armada](./backend-handoff.md#upgrade-a-fleet-of-managed-backends)
untuk penyiapan artefak, perintah CLI, dan pemulihan.

### Pencadangan {#backups}

Buka **Infrastructure → Backups** (`/backups`, cakupan sistem) untuk memeriksa cakupan
pencadangan, catatan arsip, dan tanda terima operasi tanpa menjalankan mutasi. Halaman
ini memerlukan setidaknya salah satu dari `OmnitronBackups.getBackupStatus`,
`OmnitronBackups.listBackups`, atau `OmnitronBackups.listOperations`. Baik **Backups**
(`/backups?tab=archives|operations`) maupun **Settings**
(`/settings?tab=sessions|security|notifications`) mendukung URL `?tab=` yang dapat di-bookmark,
riwayat Mundur/Maju browser, dan fallback sadar-izin; **Settings** memuat sesi aktif
sesuai permintaan. Setiap tab dimuat secara independen saat dibuka dengan tombol **Refresh** manual
dan menyembunyikan baris sebelumnya jika pembacaan gagal:

- **Coverage** (`getBackupStatus`): peringatan jeda admisi atau operasi yang tidak terkonfirmasi,
  jadwal yang dikonfigurasi (eksekusi berikutnya, hasil keberhasilan terakhir, kegagalan, jumlah yang dilewati
  dan dikecualikan), pengecualian terjadwal, dan cakupan per stack.
- **Archives** (`listBackups`): tabel yang dapat dicari berdasarkan asal, database, bucket, atau
  ID arsip dengan tanggal UTC dan ukuran, yang secara eksplisit mencatat asal lama yang tidak tercatat
  dan cakupan isi objek.
- **Operations** (`listOperations`): tanda terima pencadangan/pemulihan yang tertunda dan telah ditinjau,
  termasuk ID operasi dan status `Reviewed · outcome still unknown`.

Catatan arsip dan nama jadwal yang ditampilkan berasal dari indeks controller; keduanya
tidak memverifikasi keterjangkauan tujuan atau membuktikan kesiapan pemulihan. Gunakan
[`omnitron backup`](./cli.md#backups) untuk mutasi dan pemulihan operasional.

### Proyek {#projects}

`/projects` adalah registri proyek cakupan sistem, yang disegarkan setiap 15 detik selama tab terlihat dan dicerminkan oleh pengalih ruang kerja di header. Cari proyek terdaftar berdasarkan nama atau jalur; setiap kartu menampilkan nama tampilan proyek dan pengenal registri, jumlah stack aktif dibandingkan total stack terdaftar (memisahkan sumber konfigurasi utama dan yang diimpor), jalur direktori absolut, stack yang diaktifkan, dan usia pendaftaran; memilih kartu akan membuka ruang kerja proyek tersebut. Pengeditan pendaftaran melindungi dari peninjauan usang ketika metadata proyek berubah secara bersamaan.

Tindakan yang tersedia mengikuti izin `OmnitronProject`:

- **Buat proyek** (`reviewProjectCreation` dan `createProject`) — membuat kerangka proyek awal yang telah ditinjau.
- **Tambahkan proyek yang ada** (`addProject`) — mendaftarkan direktori repositori yang sudah ada yang berisi konfigurasi Omnitron (setelah pratinjau dengan `omnitron init --existing --check`).
- **Impor stack** (`importConfiguration`) — melampirkan konfigurasi stack subdirektori ke dalam proyek yang dipilih.
- **Pengaturan proyek** (`updateProject`) — memperbarui jalur repositori terdaftar dan mencantumkan konfigurasi stack yang terlampir.
- **Hapus pendaftaran** (`removeProject`) — membatalkan pendaftaran proyek tanpa menghapus berkas atau sumber daya yang dipertahankan di disk, serta menampilkan alasan pemblokiran (termasuk `runningStacks > 0`) ketika penghapusan diblokir.

### Sistem {#system}

Buka `/system` untuk memeriksa host yang menjalankan daemon. **Host** memilih daemon yang terhubung atau node mesh terdaftar ketika peran Anda mengizinkan pembacaan jarak jauh. Node dan tab detail yang dipilih ada di URL. Setiap pembacaan mengidentifikasi host pelapor, waktu pengumpulan, dan durasinya. **Live** melakukan polling setiap lima detik selama tab terlihat. Jeda fitur ini untuk membandingkan angka atau gunakan **Segarkan snapshot sistem** untuk satu observasi.

Di Omnitron 0.4.15, **Periksa penyimpanan** membuka pembacaan perangkat keras saat host yang dipilih melaporkan kesalahan. Pada tab **Penyimpanan**, status perangkat keras dan kapasitas sistem berkas tetap terlihat secara independen. Anda dapat melihat berapa banyak anggota mirror yang sinkron meskipun sistem berkas memiliki ruang kosong yang cukup. Lihat [Diagnosis mirror yang terdegradasi](diagnostics.md#host-storage-health).

Controller meminta snapshot miliknya sendiri dari node yang dipilih melalui mesh terautentikasi. Kedua ujung harus mendukung pembacaan ini. Jika node yang lebih lama menolak kredensial mesh, halaman akan menyebutkan nama node dan izin yang harus diperiksa. Viewer dapat memilih node. Kredensial node hanya dapat menjawab untuk host-nya sendiri.

Beban CPU, memori yang dialokasikan (committed memory), mount yang paling penuh, dan throughput jaringan berbagi ringkasan yang ringkas. **Ringkasan** mencakup waktu aktif host dan daemon, memori proses, build yang dilaporkan, dan beban per inti yang dapat diperluas. **Penyimpanan** mencantumkan semua mount yang dilaporkan berdasarkan utilisasi beserta byte yang tersedia. **Jaringan** mencantumkan antarmuka eksternal yang dilaporkan dengan kedua keluarga IP dan kecepatan tautan. Pada peer yang telah diperbarui, laju mengagregasi antarmuka eksternal yang aktif setelah sampel tersedia. Peer yang lebih lama melaporkan cakupan pengambilan sampel jaringan aslinya.

Snapshot parsial menyebutkan setiap kolektor yang hilang beserta alasannya. Peer yang tidak tersedia menyimpan observasi terakhirnya sendiri disertai peringatan. Mengganti host akan menghapus pembacaan sebelumnya. Snapshot yang berusia lebih dari 15 detik ditandai kedaluwarsa (stale). Jam jarak jauh yang lebih cepat dari 15 detik dilaporkan secara terpisah. CLI dan agen dapat memperoleh snapshot yang sama dengan `omnitron --json system --node <id>`.

### Pembuat Dasbor {#dashboard-builder}

Buka `/dashboard-builder`, pilih dasbor, lalu pilih **Edit tata letak**. **Tambah panel** memungkinkan Anda memilih jumlah aplikasi dan total sumber daya, riwayat CPU atau memori yang dipertahankan, kegagalan dan mulai ulang, runtime controller, atau peringatan yang sedang aktif. Atur judul, lebar, dan nama aplikasi persis yang bersifat opsional. Panel aplikasi mengikuti proyek dan stack yang dipilih. Panel controller mengidentifikasi cakupannya secara eksplisit.

Gunakan opsi panel untuk mengeditnya, memindahkannya lebih awal atau lebih akhir (termasuk pemindahan langsung lewat keyboard dengan perlindungan konflik terhadap pengeditan tata letak secara bersamaan), atau menghapusnya. Tindakan ini berfungsi dari keyboard. Kartu akan menyusun ulang menjadi satu kolom pada layar sempit. Tindakan **Data** pada bagan membuka observasi persis di baliknya. Bagan historis menggunakan sampel yang dipertahankan dengan stempel waktu aslinya. Sampel yang hilang meninggalkan celah. Sumber yang tidak tersedia atau izin yang tidak ada akan muncul pada panel yang terdampak. Permintaan peringatan yang gagal tidak dapat berubah menjadi hitungan nol.

Dengan **Live** dijeda, memilih sumber data atau jendela riwayat lain akan membacanya satu kali. **Segarkan** meminta observasi lain.

**Opsi dasbor → Pengaturan** mengubah nama, interval penyegaran, dan jendela riwayat. **Dasbor baru** memulai papan kosong. **Duplikat** membuat tata letak independen. **Ekspor tata letak** dan **Impor tata letak** mentransfer JSON berversi antar browser. Impor memvalidasi tata letak dan membuat dasbor terpisah. Pengeditan tata letak disimpan di browser ini. Jika penyimpanan menolak penulisan, ekspor tata letak sesi sebelum menutup. Dokumen tersebut berisi definisi panel dan filter. Pengukuran dan izin berasal dari Console penerima.

### Pengaturan {#settings}

`/settings` menggunakan empat tab Prism untuk akun yang masuk dan preferensi peringatan lokal browser:

- **Umum** — menampilkan profil akun saat ini (nama pengguna, nama tampilan, peran, ID pengguna) di samping kartu **Runtime backend** (`BackendRuntimeCard`).
- **Keamanan** — pengubahan kata sandi mandiri yang divalidasi di sisi klien dengan `consolePasswordError` sebelum memanggil `OmnitronAuth.changePassword`.
- **Sesi** — mencantumkan sesi aktif dari `OmnitronAuth.getActiveSessions`, menandai sesi `current`, mencabut sesi individual selain sesi saat ini melalui `OmnitronAuth.signOut`, dan menyediakan **Cabut Semua Lainnya** ketika lebih dari satu sesi lain aktif.
- **Notifikasi** — tombol pengalih lokal browser (`localStorage`) untuk notifikasi desktop (meminta izin `Notification` browser saat diaktifkan), peringatan suara, dan ambang tingkat keparahan minimum (`ALERT_SEVERITIES`: `info`, `warning`, `critical`).

Pemilihan tema (**Terang**, **Gelap**, **Gunakan tema sistem**) berada di menu **Akun** pada header, bukan di tab Pengaturan terpisah.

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

Token akses disimpan di `sessionStorage` dengan kunci `omnitron_token` (melalui `SessionTokenStorage` milik Prism). Keluar akan menghapusnya dan memanggil `OmnitronAuth.signOut({ sessionId })`. Metode `signIn`, `validateToken`, `validateSession`, `refreshSession`, dan `signOut` mendeklarasikan akses transport anonim. ID sesi tetap menjadi kredensial bearer; keluar yang terautentikasi juga memeriksa kepemilikan.

## RBAC di UI {#rbac-in-the-ui}

Aplikasi web menggunakan tiga peran manusia milik daemon (`viewer`, `operator`, `admin`) melalui `OmnitronAccess.describe()`. Responsnya dibangun dari dekorator RPC aktif dan aturan otorisasi. Tidak ada matriks peran yang dikelola secara independen di browser.

| Permukaan | Perilaku |
| --- | --- |
| Navigasi dan halaman terlindungi | Ditampilkan hanya ketika metode baca pendukungnya diberikan (`/audit` memerlukan `OmnitronAudit.available` dan `OmnitronAudit.list`; `/pipelines` proyek memerlukan `OmnitronPipelines.listWorkspace`; `/backups` memerlukan izin baca `OmnitronBackups` apa pun) |
| Kontrol dan dialog mutasi | Disembunyikan ketika kapabilitas RPC yang sesuai tidak ada |
| Akses | Menampilkan izin metode akun saat ini; kontrol akun administrator memerlukan izinnya sendiri |
| Ruang kerja SSH | Khusus administrator, dengan pemeriksaan sesi aktif dan kepemilikan pada setiap operasi |
| Pengaturan | Preferensi akun/sesi saat ini dan perubahan kata sandi |

`useAccess()` dan `Can` menggunakan kapabilitas `service.method` yang bertipe; `AccessBoundary` menggunakan entri autentikasi khusus penjaga (guard-only) milik Prism. Verifikasi yang hilang atau gagal tidak memberikan izin apa pun. Daemon menegakkan setiap permintaan secara independen. Lihat [Akses Console](./access.md) untuk batasan dan titik ekstensi.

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

Saluran divalidasi terhadap `ALL_EVENT_CHANNELS` (`'app.*'`, `'metrics.*'`, `'alert.*'`, `'*'`, dll. — nama yang tidak dikenal mengembalikan `400 Bad Request`), dan `unsubscribe()` tidak menerima argumen karena ia melepaskan langganan peer pemanggil. Console menggunakan dua transport untuk satu API Netron. Pemanggilan bertipe seperti `OmnitronLogs.queryLogs` dan `OmnitronNodes.getKernelRollout` menggunakan transport HTTP di bawah `/netron/` (membedakan putusnya transport yang ambigu dari kegagalan yang terkonfirmasi dengan `isLostRpcAcknowledgement` dari `@omnitron-dev/omnitron/dto/services`). Event push menggunakan transport WebSocket di `/ws`. Browser mengautentikasi peer Netron miliknya dan berlangganan melalui `OmnitronEvents`.

Aplikasi web berlangganan melalui satu `DaemonWsClient` (`src/netron/ws-client.ts`) yang memasok penyimpanan real-time bersama. Bilah status mempertahankan langganan di seluruh Console yang terautentikasi, termasuk akses langsung ke Akses, Berkas, atau Terminal. Langganan halaman berbagi koneksi yang sama; meninggalkan halaman tidak memutus bilah status.

**Live** berarti autentikasi dan langganan event keduanya telah berhasil. **Polling** berarti push tidak tersedia dan polling terbatas menyediakan pembaruan. Melepaskan konsumen terakhir akan segera mereset status koneksi; halaman yang terhubung sebelumnya tidak dapat meninggalkan indikator Live yang usang. Keluar dan sesi yang dicabut akan menutup langganannya. Aturan ini berlaku untuk setiap peran yang berwenang.

## Mode build / jalankan {#build--run-modes}

### Mode dev {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

Klien RPC menggunakan `baseUrl` relatif, sehingga dev server Vite
mem-proxy daemon untuk klien tersebut (lihat `vite.config.ts`): `/netron/*` →
`http://localhost:9801` (HTTP daemon) dan `/ws` → transport WebSocket Netron
milik daemon pada `:9802`. Daemon harus sudah
berjalan (`omnitron up`).

Dev server sengaja berada di `9810`, di luar rentang `9800`–`9803`.
Sebelumnya server ini meminta port `9802` — port WebSocket milik daemon — sehingga
tidak dapat dimulai saat daemon yang menjadi tujuannya sedang berjalan,
dan proxy `/ws` miliknya sendiri mengarah kembali ke dirinya sendiri. Masuk menggunakan akun yang sama seperti yang Anda gunakan pada
build produksi — migrasi `001_initial_schema` membuat satu pengguna
`admin` dengan kata sandi `admin` saat daemon pertama kali dijalankan, dan
kata sandi tersebut harus diubah melalui Settings → Security sebelum diekspos ke luar. Startup Console akan kembali ke loopback selama kredensial bawaan ini masih digunakan. Master menolak pendaftaran TCP/HTTP/WebSocket publik hingga pemeriksaan kredensial memastikan kredensial bawaan tersebut tidak lagi diterima; pemeriksaan yang tidak tersedia juga menolak publikasi.

### Build produksi {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Bundel hasil kompilasi ditempatkan di `webapp/dist/`. Bundel ini **tidak** disajikan
secara langsung oleh daemon — `omnitron webapp start` menjalankan
kontainer `omnitron-nginx` yang melakukan mount terhadap `dist/`, menyajikannya pada
`:9800`, serta melakukan reverse-proxy `/netron/*` ke listener HTTP daemon
(`:9801`) dan `/ws` ke transport WebSocket miliknya (`:9802`).

Kontainer nginx yang sedang berjalan dapat membaca direktori ini secara langsung. Untuk validasi
saat Console sedang melayani trafik, gunakan [build terisolasi](#publishing-console-updates)
dari root repositori Omni. Direktori output harus baru.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Aktifkan backend dan frontend secara bersamaan ketika suatu perubahan menambahkan layanan RPC.
`OmnitronAccess` dan `OmnitronTerminal` didaftarkan saat startup master;
menyalin aset browser saja tidak dapat mengaktifkannya. Rencanakan restart daemon dengan mempertimbangkan
workload yang diawasi, verifikasi layanan baru melalui CLI, lalu alihkan
aset yang disajikan. Pertahankan frontend sebelumnya tetap tersedia untuk rollback.

Sebelum melakukan restart, catat status setiap aplikasi dan kondisi child-process,
bukan hanya jumlah total yang online. Periksa apakah executable native masih ada,
apakah graf dependensi yang terpasang me-resolve instance Titan yang dimaksud, serta
apakah pemeriksaan runtime imutabel lolos. Proses yang berjalan lama dapat tetap sehat
meskipun dependensinya di disk sudah menjadi tidak kompatibel dengan start baru.

Pertahankan backend, frontend, konfigurasi, snapshot basis data yang konsisten,
lockfile, dan artefak dependensi aktual sebelumnya. Revisi sumber atau
manifes hash saja tidak dapat merekonstruksi runtime tertaut-pengembangan yang tidak diarsipkan.
Jangan mengganti hash integritas lama milik suatu eksperimen untuk menerima dependensi baru;
daftarkan kelanjutan yang terpisah dan pertahankan hasil sebelumnya.

Setelah aktivasi, verifikasi izin efektif dengan `omnitron access show`,
bandingkan setiap proses yang sebelumnya berjalan dengan baseline, dan periksa kesehatan
aplikasi selain status proses. Uji tampilan admin, operator, dan viewer,
pencabutan sesi, serta koneksi SSH yang diverifikasi secara independen. Pastikan
perubahan trust dan event siklus hidup terminal muncul di Audit. Hapus akun
pengujian sementara dan tutup shell pengujian setelah verifikasi selesai.

### Membuka webapp {#open-the-webapp}

| Perintah | Efek |
| -------- | ---- |
| `omnitron webapp build` | Mengompilasi bundel (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Menjalankan kontainer `omnitron-nginx` yang menyajikan aset statis + gateway (`-f`/`--force` membuatnya ulang) |
| `omnitron webapp stop` | Menghentikan dan menghapus kontainer nginx |
| `omnitron webapp status` | Melaporkan apakah kontainer console sedang berjalan / sehat |
| `omnitron webapp open` | Membuka webapp yang sedang berjalan di browser sistem (menjalankannya terlebih dahulu jika berhenti) |

Semua perintah siklus hidup Console mendukung `--json` dengan satu hasil terstruktur dan
tanpa teks progres. Tindak lanjut yang gagal setelah startup berhasil dilaporkan sebagai
`outcome: "applied"`, alih-alih menyiratkan Console dihentikan kembali.
Gunakan `omnitron --json webapp status` untuk memeriksa status kontainer yang teramati;
lihat [Output CLI dan hasil siklus hidup](./cli.md#webapp-console-ui).


## Pengalih proyek {#project-switcher}

Header menampilkan workspace sesuai nama pada URL saat ini. Gunakan menu workspace untuk mengunjungi kembali suatu proyek. Membuka tautan ke proyek lain akan membawa Anda ke pemilik resource tersebut, termasuk di tab baru. Tombol Kembali pada browser mengembalikan Anda ke alamat sebelumnya beserta filter stack-nya.

## Data kosong dan tidak tersedia {#empty--error-states}

Inventaris yang selesai dengan nol entri menampilkan status kosong. Kegagalan pembacaan
awal menampilkan galatnya beserta aksi coba lagi. Ketika pembaruan gagal setelah
keberhasilan sebelumnya, halaman yang mempertahankan pengamatan terakhir melabelinya sebagai usang.
Penolakan akses menghapus pembacaan terproteksi pada tampilan yang terdampak. Respons yang terlambat
dari tampilan sebelumnya tidak dapat mengisinya kembali. Periksa workspace saat ini
dan izin Anda sebelum mencoba lagi.

## Karakteristik performa {#performance-characteristics}

- **Code-splitting** — setiap halaman dimuat dengan `React.lazy`.
- **HMR** — Vite + SWC; instan dalam mode dev.
- **Polling + push** — halaman melakukan polling ke daemon secara berkala dan
  store realtime `zustand` bersama menerapkan event yang di-push; tanpa
  lapisan cache TanStack/React Query. `usePolledResource` dan
  `usePollingEffect` mengikat polling di dalam `useLayoutEffect` (memperbarui callback ref
  hanya setelah render yang ter-commit) sehingga React `<Suspense>` memutus timer dan
  menjeda pembacaan latar belakang saat tampilan sedang ditangguhkan atau tersembunyi, dan pembaca
  inventaris yang terpasang tetap tersedia selama polling fase layout.
- **WebSocket** untuk subscriber `OmnitronEvents` — satu
  soket `DaemonWsClient` per tab.

## Menambahkan halaman baru {#adding-a-new-page}

1. Tempatkan halaman di bawah `src/pages/` dan daftarkan rute lazy-nya di `src/routes/index.tsx`.
2. Deklarasikan cakupan sistem atau proyek halaman tersebut, izin RPC yang diperlukan, serta dukungan filter stack di `src/routes/navigation.tsx`. Sidebar, command palette, dan route guard membaca definisi yang sama. Gunakan pembuat URL workspace bersama untuk tautan ke resource.
3. Lakukan pembacaan melalui layanan Netron bertipe di `src/netron/client.ts`. Gunakan kembali inventaris bersama untuk data proyek dan `usePolledResource` untuk pembacaan yang diperbarui secara independen.
4. Uji akses langsung, perubahan workspace, serta peran dengan hak akses paling minimal yang dapat menggunakan halaman tersebut.

## Anti-pattern {#anti-patterns}

- **Menyimpan rahasia di `localStorage`.** Gunakan hanya untuk token autentikasi;
  untuk rahasia sebenarnya, `OmnitronSecrets` milik daemon adalah tempat
  yang tepat.
- **Melakukan polling alih-alih subscribe.** Ketika `OmnitronEvents`
  sudah memancarkan perubahan, gunakan event tersebut — ini menghemat banyak
  roundtrip RPC pada daemon.
- **Melewati `AuthGuard`.** Setiap rute terproteksi harus berada
  di bawah wrapper `<AuthGuard>`; pemeriksaan autentikasi ad-hoc per halaman
  cenderung menyimpang.
- **Memanggil daemon secara langsung dengan `fetch`.** Gunakan proxy
  layanan bertipe dari `src/netron/client.ts` — proxy ini membawa
  bearer token dan memberi Anda tipe end-to-end dari DTO daemon.

## Administrasi SSH dan peran {#ssh-and-role-administration}

[Workspace SSH](./terminal.md) menyediakan tab terminal independen, tampilan terpisah, pencarian, tinjauan tempel, dan siklus hidup CLI/backend bersama melalui Xec. Halaman ini dimuat secara lazy dan tetap terpasang selama navigasi setelah penggunaan pertama.

[Akses](./access.md) menampilkan kebijakan daemon yang sedang berjalan kepada setiap peran manusia. Administrator dapat membuat akun, mengubah peran, dan mencabut sesi. Perubahan akun dan baris auditnya di-commit secara bersamaan; kueri direktori akun tidak pernah mengembalikan hash kata sandi maupun rahasia faktor kedua.

## Navigasi ringkas dan pengguliran {#compact-navigation-and-scrolling}

Halaman Console menggunakan satu jalur breadcrumb untuk lokasi dan navigasi. Heading tingkat satu yang tersembunyi serta judul tab peramban tetap mempertahankan nama halaman demi aksesibilitas. Crumb induk menggunakan perutean sisi klien, sehingga navigasi antarbagian tetap mempertahankan ruang kerja yang terpasang beserta sesi SSH-nya. Aksi halaman tetap berada di samping jalur tersebut; heading konten tetap mengidentifikasi kartu dan subbagian.

Item bilah sisi yang aktif mengidentifikasi bagian yang memiliki sumber daya yang sedang dibuka. Breadcrumb induk tertaut ke inventaris yang dapat dibaca oleh operator. Tombol Kembali peramban memulihkan halaman perujuk beserta ruang kerja dan filter aslinya.

Shell aplikasi menempati viewport yang tersedia. Header, navigasi, dan bilah statusnya tetap berada di dalam jendela, sementara halaman biasa menggulir di wilayah utama. Panel SSH dan kanvas topologi mengelola pengguliran internalnya masing-masing. Bilah status menyembunyikan detail sekunder secara progresif pada layar sempit sembari tetap mempertahankan status koneksi dan kesehatan aplikasi. Token tema Prism menyediakan warna latar belakang terminal, teks, kursor, dan seleksi.


### Umpan balik untuk operasi {#feedback-for-operations}

Pekerjaan yang dipicu pengguna merespons secara langsung pada titik aksinya. Komponen bersama `OperationStatus` milik Console menampilkan nama operasi, konteks yang relevan, dan waktu tunggu yang telah berlalu; tombol pemuatan MUI mencegah pengiriman berulang. Setelah sepuluh detik, status secara eksplisit menyatakan bahwa sistem masih menunggu konfirmasi. Ini adalah indikator menunggu, bukan estimasi progres. Pembaca layar menerima status operasi tanpa pembaruan suara setiap detik; preferensi pengurangan gerak (reduced-motion) dihormati.

Koneksi/penutupan SSH, pembukaan dan penyimpanan file, kontrol transfer, perubahan akun dan peran, impor stack, pembacaan/perencanaan/perubahan topologi, penyimpanan definisi otomatisasi, pembersihan rilis, dan penyegaran node manual menggunakan umpan balik ini. Kesalahan tetap berada di dalam dialog atau ruang kerja tempat operasi diminta. Mutasi tidak dicoba ulang secara otomatis. Batas waktu permintaan (timeout) tidak boleh digambarkan sebagai bukti bahwa operasi jarak jauh gagal atau dibatalkan.

Selama penyegaran latar belakang, tampilan terotorisasi saat ini dapat mempertahankan pembacaan terakhir yang berhasil. Penyegaran eksplisit menampilkan status menunggunya sendiri. Transfer menyimpan progres byte/file dari daemon; unggahan yang menunggu publikasi tidak berarti selesai hanya karena seluruh byte telah terkirim.

Kontrak desain untuk setiap aksi baru tetap sama: pengakuan langsung, status menunggu yang jujur, hasil yang terkonfirmasi atau kegagalan yang dapat ditindaklanjuti, serta detail sesuai permintaan. Pertahankan umpan balik utama di samping kontrol pemulai; hindari banner dan dialog ganda. Penyelesaian yang tidak diketahui merupakan status tersendiri, bukan keberhasilan ataupun persentase rekayasa. Fokus papan ketik dan pengumuman status yang mudah diakses merupakan bagian dari aksi tersebut, bukan mode interaksi tambahan.

CLI dan agen harus menerima kategori hasil dan ID diagnostik yang sama dengan Console. Dalam HTTP RPC, kode kesalahan numerik yang stabil membedakan akses ditolak (403), identitas hilang (401), konflik (409), dan otoritas tidak tersedia (503). Baik spinner maupun string kesalahan berbahasa Inggris bukanlah kontrak otomatisasi.

### Membaca peristiwa log yang diperluas {#reading-an-expanded-log-event}

Peristiwa yang diperluas melanjutkan baris yang dipilih pada satu permukaan, dengan aksen tingkat keparahan yang ramping dan konteks sejajar yang dipisahkan oleh pembatas tipis. Pesan multibaris mempertahankan pemisah baris dan token panjang membungkus di dalam viewport. Pada jendela sempit, pesan berpindah ke bawah waktu, aplikasi, dan tingkatnya, serta bidang metadata tersusun bertumpuk.

Menekan **Enter** atau **Space** pada baris akan memperluasnya. **Escape** menciutkan peristiwa dan mengembalikan fokus ke tombol pengungkapnya. Bidang aplikasi, waktu peristiwa dan penangkapan, aliran sumber, trace, serta label tetap dapat dibaca tanpa membuka kartu JSON. **Raw event** menampilkan catatan asli secara lengkap, termasuk urutan penangkapan dan metadata penerimaan. **Copy JSON** menyalin catatan tersebut dan melaporkan kegagalan papan klip dengan fallback teks yang dapat dipilih.

### Tabel, filter, dan overlay {#tables-filters-and-overlays}

Komponen bersama Prism `Table` dan `AdminDataTable` membatasi pengguliran horizontal di dalam `TableViewport`. Fokuskan wilayah tabel bernama untuk menggulir dengan papan ketik; baris dengan `onRowClick` juga menerima Enter dan Space tanpa mencegat tautan atau tombol bersarang. Paginasi tetap berada di luar baris yang digulir dan menata ulang tata letaknya saat kontainernya sempit. `maxHeight` membatasi baris, bukan paginasi. Console memberikan lebar minimum yang dapat dibaca pada tabel operasional yang lebar alih-alih memadatkan kolomnya ke dalam jendela.

Audit adalah riwayat aksi control-plane lintas proyek khusus administrator; pemilih ruang kerja tidak mempersempitnya. Filter sumber daya, aksi, dan aktor bersifat eksplisit. Setiap baris menampilkan stempel waktu ringkas, aksi, hasil, dan aktor. Perluas baris dengan klik, Enter, atau Space untuk membaca waktu persis, sumber daya, asal, dan detail terstruktur melalui perender bidang yang sama seperti log aplikasi. Escape menciutkan detailnya. Pengidentifikasi panjang membungkus di dalam baris.

Lencana aktor mempertahankan perbedaan antara **Local client** (`omnitron-local`, CLI, atau MCP yang diterima melalui soket Unix privat), **System** (aksi daemon itu sendiri), **Service** (principal control-plane lainnya), dan **User** (akun Console). Identitas lengkap yang tersimpan tetap tersedia di bagian detail; lencana tidak mengarang nama pengguna atau menggabungkan principal yang berbeda.

**Load older** membekukan halaman yang terlihat dan mengikuti ID entri terakhir. Server mengurutkan stempel waktu yang sama berdasarkan ID dan membandingkan stempel waktu di dalam PostgreSQL, sehingga presisi stempel waktu JavaScript yang lebih rendah tidak dapat melewatkan catatan. **Resume** atau **Refresh** kembali ke halaman terbaru. Kursor yang terhapus memerlukan penyegaran; riwayat yang tidak tersedia tidak direpresentasikan sebagai jejak sehat yang kosong. Detail terstruktur dibatasi dan kredensial disensor baik saat penulisan maupun pembacaan, termasuk larik bersarang dari catatan lama. Placeholder historis `[object]` tidak dapat memulihkan informasi yang tidak pernah disimpan.

Akses menggunakan menu aksi akun yang ringkas, referensi peran yang dapat diciutkan, serta pencarian izin yang dapat dibersihkan dengan status tanpa kecocokan yang eksplisit. Izin tetap berasal dari daemon; penataan ulang visual tidak mengubah kebijakan.

Formulir dan menu mewarisi penimpaan MUI milik Prism. Dialog mengisi viewport kecil menggunakan `100dvh`; kontennya dapat digulir sementara tombol aksi tetap terjangkau. Label menu yang panjang membungkus, pasangan formulir bertumpuk pada jendela kecil, dan aksi akun sekunder mengembalikan fokus papan ketik ke pemicunya saat ditutup. Buka dialog konfirmasi untuk meninjau operasi; sekadar membuka menu atau formulir tidak menjalankannya.

Pemilihan ruang kerja menggunakan menu MUI dan jarak Prism yang sama seperti aksi baris, kontrol Select, dan menu konteks. Grup menu memiliki jarak pembatas yang simetris, dan menu menggulir di dalam viewport sebagai satu wilayah papan ketik tunggal. Tombol panah berpindah antaritem; Home/End mencapai ujungnya. **Add project** membuka formulir pendaftaran yang ada dan hanya ditawarkan dengan `OmnitronProject.addProject`; membuka formulir tidak mendaftarkan apa pun.

Jalankan semua pengujian Console dengan `pnpm --dir apps/omnitron/webapp test`. Perintah ini mencakup pengujian `test/webapp` dan `webapp/src` yang terletak berdampingan menggunakan alias yang sama dengan rangkaian paket, termasuk titik koneksi node topologi yang sebenarnya.

Console meneruskan `omnitronTheme` bersama dari Prism ke `PrismProvider`. Tema tersebut menyediakan permukaan terang dan gelap, geometri komponen, serta status interaksi.

## Ruang kerja otomatisasi {#automation-workspace}

Administrator menggunakan **Pipelines** untuk mengedit dependensi tugas, memilih target eksekusi, dan meninjau definisi persis sebelum memulai eksekusi. Buka eksekusi yang tercatat untuk memeriksa langkah-langkah dan keluarannya. [Eksekusi dan pemulihan pipeline](./automation.md)

**Flows** menghubungkan sumber, keputusan, dan keluaran. Administrator dapat menguji contoh peristiwa dan memeriksa efek yang diusulkan sebelum mengaktifkan grafik di ruang kerja yang dipilih. [Membangun alur peristiwa](./flows.md)

**Agent Studio** menghubungkan operator ke tim melalui konektor langganan lokal. Di ruang kerja sistem, sebuah wawancara dapat merekomendasikan pemula proyek (project starter). Di ruang kerja proyek, percakapan dimiliki oleh proyek tersebut dan dapat dibatasi pada satu stack. Draf, lampiran, dan pengiriman yang tertunda tetap terisolasi pada percakapan asalnya, dan ID target kueri duplikat ditolak. Operator meninjau proposal tersebut. Pembuatan file dan deployment menggunakan izin serta proses peninjauan dari layanannya masing-masing. [Coba Agent Studio](./studio.md#try-agent-studio)

## Konfigurasi watch {#watch-configuration}

Mengaktifkan ulang watch menggunakan konfigurasi boot atau pemuatan ulang terakhir yang diterima oleh daemon, termasuk konfigurasi yang dipilih dari proyek terdaftar. Fitur ini tidak menemukan kembali konfigurasi yang tidak terkait dari direktori kerja pemanggil. Pemantau build untuk aplikasi terdaftar muncul di status watch yang sama dengan pemantau file klasik.

Pembacaan definisi, build awal, dan pembangunan ulang watch menyelesaikan label sumber kompilator serta diagnostik secara relatif terhadap entri sumber. Proses ini tidak bergantung pada direktori kerja proses pengontrol. Sumber paket ruang kerja dikompilasi dengan kebijakan resolusi yang sama; paket yang terpasang mempertahankan identitas dependensi runtime-nya.


## Ruang kerja file {#file-workspace}

[Files](./files.md) menyediakan dua lokasi node bertab yang independen, pengeditan teks yang diperiksa versinya, dan penyalinan lintas node yang tahan lama. Tab Prism dan viewport tabel berbagi shell Console; CodeMirror hanya dimuat saat dokumen dibuka. Jendela sempit mempertahankan kedua panel di balik sakelar A/B. Ekspor bawaannya adalah `/`, dibatasi oleh otorisasi administrator dan akun OS daemon; konfigurasi node dapat membatasi root, menjadikannya hanya-baca, atau menonaktifkan akses. Memilih satu direktori akan menampilkan mode archive-file dan pack-and-restore secara eksplisit, dengan format yang diperiksa pada node yang dipilih. Progres transfer membedakan snapshot, pengkodean, byte jaringan, pemulihan, dan publikasi yang tidak lengkap; kegagalan pembersihan mempertahankan aksi coba ulang khusus.


## Kontrak API bersama {#shared-api-contracts}

Console dan CLI berbagi kontrak wire yang diekspor oleh `@omnitron-dev/omnitron/dto/services`, di samping kontrak peluncuran layanan internal yang terisolasi (`InternalServicePlan`, `InternalGroupPin`, `InternalProcessPin` di `shared/dto/internal-service.ts`). Cakupan cadangan, kueri audit, kesehatan node, progres rollout, dan progres build rilis dideklarasikan di lapisan DTO umum; implementasi daemon menggunakan definisi yang sama. Ekspor tipe layanan yang ada tetap tersedia demi kompatibilitas. Pemeriksaan tipe Console tidak memuat modul daemon, basis data, perintah, layanan, atau implementasi runtime, dan pengujian regresi grafik kompilator memverifikasi grafik file terselesaikan lengkap milik Console menggunakan kompilator `@typescript/native` yang sama dengan yang dipanggil oleh `build-console`.

## Menerbitkan pembaruan Console {#publishing-console-updates}

Dari checkout sumber, `pnpm --filter @omnitron/console build` melakukan pemeriksaan tipe dan
membangun ke dalam direktori sementara sebelum menerbitkan. `omnitron webapp build`
menggunakan jalur yang sama. Perintah ini tidak pernah membiarkan Vite mengosongkan direktori yang sedang disajikan oleh nginx.

Aset ber-hash dimasukkan sebelum HTML baru diganti secara atomik, sementara
direktori yang di-mount tetap di tempatnya. URL yang sudah ada tidak dapat mengubah byte-nya.
Penerbit mempertahankan setidaknya tiga generasi dan masa tenggang tujuh hari;
pembersihan hanya menghapus file yang tercatat dalam buku besar publikasinya yang byte-nya
tidak berubah. Pembersihan tidak pernah memangkas file yang tidak terkait. Buku besar dan kunci penulis
eksklusif berada di sebelah `dist`, di luar root web. Penerbit yang dihentikan paksa meninggalkan kunci
beserta PID-nya untuk diperiksa; pastikan proses telah berhenti sebelum menghapusnya.

Pembeku runtime menolak paket yang berisi direktori `webapp` tanpa
`webapp/dist/index.html`. Sertakan Console bawaan yang lengkap sebelum membekukan;
paket yang sengaja bersifat headless tidak menyertakan `webapp` sama sekali. Jangan pernah mengubah runtime
yang sudah disegel untuk menambahkan aset yang hilang: siapkan artefak yang lengkap, verifikasi, lalu
aktifkan melalui alur kerja [serah terima backend](./backend-handoff.md) dan
rekonsiliasi kontainer Console dengan `omnitron webapp start`.

Hanya respons aset yang berhasil yang di-cache: URL dengan hash konten bersifat immutable;
aset tanpa hash memerlukan revalidasi setelah satu jam. Respons yang gagal, termasuk
chunk yang hilang (404), menggunakan `Cache-Control: no-store`. Ini mencegah file yang hilang
sementara membuat browser tetap berada di rute yang gagal setelah pemulihan. Browser
yang meng-cache kegagalan semacam itu dari versi lama mungkin memerlukan hard reload.

Tab yang terbuka mempertahankan build yang telah dimuat. Console membandingkan ID build-nya dengan
versi di `/console-version.json` menggunakan
[monitor pembaruan Prism](../frontend/prism/components.md#update-notices).
Dua pemberitahuan menawarkan **Reload** karena alasan yang berbeda.

- **Console update available.** Server melaporkan ID build yang berbeda.
- **This page could not load.** Sebuah sumber daya gagal dimuat. Periksa
  koneksi sebelum mengasumsikan bahwa build baru telah tersedia.

Rute yang gagal membiarkan editor dan terminal yang terbuka tetap terpasang. Simpan draf Anda
dan periksa operasi yang tertunda sebelum memilih **Reload**. Penjaga perubahan yang belum disimpan
pada editor file juga berlaku untuk muat ulang eksplisit. Console
tidak menyegarkan halaman atau mengulang perintah secara otomatis.

Dari root sumber Omni, gunakan `pnpm exec xec build-console --out-dir`
dengan tujuan baru untuk memeriksa, membundel, dan menandai kandidat. Untuk menerbitkan
dari checkout yang telah ditinjau, jalankan perintah berikut. Perintah ini membangun kembali
dan memperbarui `webapp/dist` milik checkout tersebut.

```bash
pnpm exec xec build-console
```

Simpan checkout yang telah ditinjau sebelumnya, kunci, dan aset untuk pemulihan. Pembaruan khusus Console tidak memulai ulang
daemon, aplikasi, atau worker eksperimen. Memperbarui kode backend tetap menjadi
[operasi pemeliharaan daemon](./daemon.md#updating-a-source-runtime) yang terpisah.

Console mengonfigurasi mesin grafik yang digunakan oleh Prism dengan perender garis/area dan batang,
legenda, interaksi keyboard, bilah alat, ekspor, dan anotasi.
Konsumen Prism lainnya mempertahankan mesin default mereka. Tambahkan impor grafik lebih lanjut di
`src/charts.ts` milik Console saat memperkenalkan jenis grafik lain. Chunk MUI/Emotion
mempertahankan urutan inisialisasi sumber; uji aplikasi yang dibangun di browser setelah
mengubah aturan chunking, bukan hanya mengandalkan kode keluar bundler yang berhasil.

Rangkaian regresi penerbit mencakup penggantian HTML yang terinterupsi, aset tab terbuka
yang sudah ada, konflik URL immutable, dan retensi terbatas. Jalankan dengan
`pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Cakupan historis dalam diagnostik node {#historical-coverage-in-node-diagnostics}

Pembacaan replikasi memisahkan antrean saat ini yang sehat dari cakupan sebelum
tanda terima tahan lama tersedia. Luaskan **History before receipts · coverage and gaps**
untuk setiap rentang sumber yang diaudit, baris yang diperiksa/diharapkan, catatan yang ada dan dipulihkan,
waktu verifikasi, presisi yang dipertahankan, dan riwayat sebelumnya yang tidak tersedia.
Ini menggunakan bukti yang sama seperti `omnitron node check`; lihat
[prosedur pemulihan](./cluster.md#history-before-delivery-receipts).

Ketika pemulihan yang telah ditinjau menutup celah yang diketahui, pengungkapan menampilkan penjelasannya,
waktu verifikasi, dan sumber bukti terpisah. Audit asli tetap tersedia;
tidak ada peringatan yang belum terselesaikan yang dihapus oleh pembacaan antrean saat ini yang berhasil.


### Tail log langsung dan riwayat lengkap {#live-log-tail-and-complete-history}

Kartu aplikasi dimulai dengan hingga 200 entri log. Dengan kursor,
tail langsung melakukan polling setiap dua detik dengan jendela terbatas hingga 50
peristiwa yang cocok per polling dan menyimpan hingga 2.000 baris di browser. Jendela yang penuh
ditandai secara eksplisit: lonjakan dapat melebihi apa yang ditampilkan oleh tail. Gunakan
rentang waktu historis dan paginasi untuk catatan database lengkap yang disimpan,
termasuk peristiwa yang datang terlambat dengan stempel waktu sumber yang lebih awal. Indikator penangkapan/jurnal
dan pengakuan database menjelaskan penyimpanan tahan lama secara independen dari
tampilan terbatas ini. Indikator ingesti yang sehat bukanlah klaim bahwa setiap
baris yang tersimpan sedang tampil di layar saat ini.


### Rilis dan deployment saat ini {#releases-and-current-deployments}

Tampilan **Deployment state** pada Rilis dan detail stack menggabungkan inventaris
proyek yang ada dengan riwayat deployment. Tampilan ini menunjukkan jumlah aktual aplikasi
yang berjalan/dikonfigurasi serta keterjangkauan node untuk setiap stack. Deployment terakhir yang tercatat
diberi tanggal dan ditautkan secara terpisah. Jumlah artefak tersimpan milik controller
menggunakan filter proyek yang dipilih. Membangun artefak tidak memulai stack.
Administrator dapat membuka **Releases → Prune** untuk melihat pratinjau pemangkasan lingkup proyek atau
seluruh sistem (melindungi pilihan stack yang aktif) dan mengonfirmasi penghapusan
dengan digest `review` SHA-256 yang telah ditinjau dari pratinjau tersebut. **Releases → Build**
(`Project commit` dan `Compare with`) serta persiapan rilis penerbit memvalidasi
OID Git huruf kecil lengkap (SHA-1 40 karakter atau SHA-256 64 karakter), mensyaratkan
format objek Git yang cocok antara komit proyek dan basis perbandingan, serta
menahan tanda terima build atau deployment yang langkah-langkahnya melaporkan
`remoteOutcome === 'unconfirmed'`.

**History: test** adalah label historis netral. **Git: no remote branch** menjelaskan
observasi kontrol sumber pada waktu build, bukan deployment lokal. Proses yang
tidak membuktikan rilisnya saat ini menampilkan **Current release not reported**. Pembacaan yang gagal
dan node yang tidak dapat dijangkau tetap tidak diketahui. Penyegaran inventaris menggunakan kembali penyimpanan
workspace bersama; mengganti proyek membuang jawaban terlambat dari workspace lama.

Tanda terima peluncuran terverifikasi muncul secara terpisah dari riwayat deployment, dengan cakupan
per node dan alasan konkret untuk bukti yang hilang atau bertentangan. **Inspect
installed files** memulai perbandingan baca-saja secara eksplisit dengan arsip yang disimpan.
Tindakan ini menampilkan progres dan memisahkan hasilnya yang berstempel waktu dari identitas
peluncuran: file terinstal yang dimodifikasi, rilis dasar yang ambigu, dan backend node
yang tidak didukung tidak menjadi rilis berjalan yang terverifikasi. Titik masuk yang cocok
diberi label sebagai pemeriksaan parsial, bukan integritas instalasi penuh.

`omnitron release status <project>` menggunakan model baca yang sama; tambahkan
`--inspect-installed` untuk perbandingan disk sesuai permintaan yang sama. Lihat
[Rilis dan verifikasi](./releases.md#understand-what-is-built-and-what-is-running)
untuk batasan bukti, JSON, dan kode keluar.

## Lihat juga {#see-also}

- [CLI](./cli.md) — permukaan operator yang sama dari terminal
- [Referensi layanan](./services-reference.md) — setiap RPC yang
  dikonsumsi oleh webapp
- [Arsitektur](./architecture.md) — letak webapp dalam sistem
- [Prism](../frontend/prism/index.md) — menyediakan
  klien RPC `@omnitron-dev/prism/netron` yang digunakan oleh webapp, beserta
  komponen UI pilihan (sebagian besar UI menggunakan MUI)
- [netron-browser](../frontend/netron/browser.md) — transpor RPC browser
  yang mendasari yang menjadi landasan klien netron Prism

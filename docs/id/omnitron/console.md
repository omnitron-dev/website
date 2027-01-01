---
sidebar_position: 11
id: "id/omnitron/console"
slug: "/id/docs/omnitron/console"
title: "Konsol web"
description: "Temukan aplikasi yang tepat, baca kesiapan dan metrik secara bersamaan, lalu bandingkan tampilan Console dengan pemeriksaan CLI baca-saja."
locale: "id"
canonicalId: "omnitron/console"
canonicalSha256: "8f85991071dfe884"
---

# Konsol web {#web-console}

Console membantu Anda menjawab dua pertanyaan berbeda. **Apakah prosesnya sedang online?**
Periksa instance dan generasinya. **Apakah aplikasi dapat melayani trafik?** Periksa
pemeriksaan kesiapan aplikasi beserta observasi terbarunya.

Pada instalasi yang Anda operasikan, jalankan `omnitron webapp status` terlebih dahulu. Saat
Console berjalan, buka URL pada laporan tersebut lalu masuk. Pintasan
`omnitron webapp open` juga dapat memulai Console sementara jika sedang berhenti.
Gunakan perintah status untuk pemeriksaan baca-saja.

Panduan ini mengikuti [Console 0.4.46](https://github.com/omnitron-dev/omni/tree/v0.4.46/apps/omnitron/webapp).
Panduan ini menggunakan layanan RPC Netron yang sama dengan CLI. Ruang kerja yang dipilih
dan izin Anda menentukan data serta aksi apa saja yang tersedia.

## Membaca peringatan {#read-a-warning}

Tangkapan layar berikut menggunakan data contoh dari build pratinjau Console.
Bandingkan stack, kesiapan, dan metriknya. Pilih gambar untuk membukanya dalam ukuran penuh.

<ConsoleGuide hydrate="visible" locale="id" />

1. Di **Sample → staging → Overview**, bandingkan **Process** dan **Health**
   untuk `search`. Ketujuh aplikasi dalam keadaan online. Satu di antaranya melaporkan peringatan.
2. Buka **search → Overview**. Empat dari lima pemeriksaan berhasil. Antrean indeks
   melaporkan 42 dokumen menunggu, dengan dokumen terlama masuk antrean 35 detik lalu.
3. Buka **Metrics**. Tiga permintaan mengembalikan 5xx sejak proses
   dimulai. Kartu latensi mencakup rentang 60 detik dan grafik menampilkan lima
   menit. Anda tidak dapat menentukan waktu terjadinya galat dari total tersebut saja.
4. Gunakan **View logs** pada ringkasan aplikasi untuk memeriksa interval
   di sekitar peringatan. Periksa apakah antrean sedang
   mengalir keluar sebelum Anda mempertimbangkan mulai ulang. Jumlah antrean saja tidak dapat memberi tahu Anda
   apakah pengindeksan terhenti.

Untuk tampilan kedua dari stack yang sama, gunakan
[pembuat perintah baca-saja](./cli.md#inspect-one-stack) dengan proyek
`sample` dan stack `staging`. Jika salah satu nama berbeda dari target Anda saat ini,
alihkan ruang kerja terlebih dahulu.

### Peluncuran mana yang sedang saya baca? {#which-launch}

Pada kartu aplikasi lokal, baca **Runtime → Generation** bersama dengan
handle pengontrol dan ID proses. Sebuah aplikasi dapat mempertahankan namanya saat
dimulai ulang. Periksa ketiga panel berikut sebelum menarik kesimpulan.

| Panel | Cakupan pembacaan | Langkah selanjutnya |
| --- | --- | --- |
| **Overview** | Status proses dan kesiapan terpisah. Laporan dari generasi yang berbeda tidak dapat memverifikasi peluncuran ini. | Baca peringatan dan kegagalan terlebih dahulu. Jika laporan kedaluwarsa atau penyegaran gagal, periksa stempel waktu sebelum mengandalkan hasil sebelumnya. |
| **Logs** | Tail mengikuti handle aplikasi lokal. Pembacaannya dapat mencakup beberapa peluncuran. | Bandingkan waktu dengan waktu peluncuran. Gunakan **Pause** untuk membaca jendela yang stabil dan **Refresh logs** untuk mengambil satu kali. |
| **Metrics** | Agregat berlaku untuk handle lokal. Riwayat CPU dan memori memerlukan izin terpisah. | Pilih **History**, lalu **Data** untuk nilai terbaru, rata-rata, dan puncak. Tanda hubung berarti tidak ada sampel saat ini. Angka nol berarti nilai nol yang terukur. |

**View logs** memindahkan fokus ke tab Logs. Tandai URL aplikasi
dengan `?tab=logs` atau `?tab=metrics`. Teks pencarian tidak disimpan di URL.
Mengubah panel akan menghentikan pembacaan latar belakang dari panel sebelumnya.

## Cakupan ruang kerja dan stack {#workspace-and-stack-scope}

**Omnitron** menampilkan pengontrol beserta proses lokalnya. **Projects** membuka registri. Pilih suatu proyek untuk bekerja dengan stack, aplikasi, dan deployment miliknya. Halaman seperti **Logs** dan **Topology** tersedia di kedua ruang kerja dan menampilkan inventaris yang sesuai.

Sebagai contoh, misalkan proyek `reports` dan `billing` sama-sama menjalankan aplikasi bernama `api` di stack `dev`. Dari **Overview** sistem, buka baris `reports/dev/api`. Tujuannya adalah `/projects/reports/apps/dev/api`. Header mengidentifikasi proyek dan **Applications** aktif di bilah sisi. Dengan akses inventaris, breadcrumb induk membuka daftar aplikasi. Tautan yang dibagikan, tab baru, dan muat ulang semuanya merujuk pada aplikasi yang sama. Tombol Back browser kembali ke ruang kerja asal Anda.

Pilih **All stacks** untuk melihat inventaris lengkap proyek. Pilih sebuah stack untuk mempersempit daftar, misalnya `/projects/reports/apps?stack=dev`. Detail stack memiliki alamatnya sendiri, seperti `/projects/reports/stacks/dev`. Sebuah rilis termasuk dalam proyek build-nya dan dapat memiliki observasi dari beberapa stack. Memilih stack mempersempit observasi tersebut dan menetapkan target deployment awal.

Lencana ruang kerja menghitung jumlah stack proyek. Footer merangkum cakupan saat ini. Pada layar sempit, header hanya menampilkan nama stack. Buka pemilih untuk membaca nama yang panjang secara lengkap.

## Penempatan aksi yang konsisten {#consistent-action-placement}

Kontrol kartu dan baris horizontal menempatkan penghapusan di sisi awal, dengan spasi
ekstra sebelum perintah biasa. Footer kartu menjaga perintah biasa tersebut
tetap bersama di sisi akhir, dan grup kontrol akan turun baris pada layar sempit. Kontrol khusus ikon
mengidentifikasi aksi dan sumber dayanya untuk teknologi bantu.

Menu luapan menggunakan komponen bersama `RowActions`: perintah biasa di awal,
perintah destruktif di akhir setelah pemisah. Navigasi keyboard mengikuti urutan
tersebut dan Escape kembali ke pemicunya. Dialog konfirmasi menempatkan Cancel
sebelum konfirmasi destruktif eksplisit. Pengurutan ulang kontrol tidak pernah menghapus
pemeriksaan peran, pembatasan kepemilikan, status nonaktif, atau langkah konfirmasi.

## Satu model keyboard {#one-keyboard-model}

Console menggunakan tiga tingkat fokus: **Console → wilayah ruang kerja → kontrol**.
Cincin fokus yang terlihat menandai kontrol yang aktif; pemilihan file tidak bergantung pada
kursor. Palet perintah menggunakan navigasi terotorisasi yang sama dengan bilah sisi.
Perintah keyboard memanggil aksi yang ada dan tetap menjaga pemeriksaan izin,
dialog konfirmasi, serta status nonaktif.

| Cakupan | Tombol | Aksi |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Cari halaman atau perintah yang tersedia |
| Console | Ctrl/Cmd+/ | Buka panduan keyboard |
| Wilayah | F6 / Shift+F6 | Berpindah maju / mundur antara navigasi, alat, tabel, dan ruang kerja |
| Tampilan saat ini | `/`, R | Fokuskan pencarian yang tersedia; segarkan tampilan saat ini |
| Kontrol | Tab / Shift+Tab | Berpindah antar kontrol; tombol panah mengoperasikan tab dan menu |
| Tabel | Up/Down, Home/End, Page Up/Down | Jelajahi baris; Enter membuka, Space memilih, Escape kembali ke viewport |
| Daftar file | Tab / Shift+Tab | Masuk ke panel pada daftar file-nya; beralih A/B, termasuk pada layar sempit |
| File | Escape | Beralih antara daftar file dan kontrolnya |
| Daftar file | Shift+Up/Down, Space, Ctrl/Cmd+A | Perluas pilihan, alihkan status pilih file, pilih entri yang dimuat |
| File | Enter, Left/Right, Alt+Left/Right | Buka, direktori induk/terpilih, riwayat direktori |
| File | Ctrl/Cmd+L | Edit jalur saat ini |
| File | F2, F4, F5, Delete | Ubah nama, buka/edit, salin ke panel lain, pindahkan ke sampah |
| Log | Home | Lompat ke log terbaru yang ditampilkan |
| Topologi | 0, 1 | Paskan grafik, pulihkan skala yang terbaca |

Memasuki panel file melalui Tab dari bilah sisi, F6, atau fokus terprogram akan mendarat pada
daftar file-nya, sama seperti memilih baris dengan penunjuk. Tab kemudian beralih antar A/B.
Escape masuk ke alat panel, tempat navigasi Tab biasa tersedia; Escape
kembali ke daftar. Mengklik input atau pemilih secara sengaja mempertahankan
perilaku bawaannya. F6 berpindah antar wilayah ruang kerja, kecuali breadcrumb bersarang.
Tombol ini juga keluar dari input SSH; di dalam dialog editor, tombol ini berpindah antar tab, alat,
dan dokumen dialog tersebut, tidak pernah ke kontrol latar belakang. Pintasan lain dan input teksnya tetap berada pada permukaan tersebut;
Console tidak mencegat perintah yang diketik, teks yang sedang disusun, atau event tombol yang sudah ditangani.
Dialog menangguhkan perintah latar belakang. Ruang kerja Files atau SSH yang dipertahankan dalam keadaan tersembunyi
tidak dapat menjalankan pintasan untuk halaman lain.

Palet perintah menggunakan Prism `CommandPalette`; perilaku tabel dan pencarian bersama
berasal dari Prism `TableViewport` dan `SearchInput`. Bagian Console baru harus menggunakan
primitif ini dan `data-keyboard-region` untuk wilayah yang bermakna. Tombol
cari/segarkan yang ada dapat mengekspos `data-console-command`; ruang kerja khusus
mendaftarkan aksi konteks dengan `useConsoleActions`, yang hanya aktif saat terlihat.
Hindari memasang listener keydown global lainnya. Pastikan callback setiap perintah
digunakan bersama dengan kontrol penunjuknya, dan periksa ulang izin pada batas RPC.

## Bukti dependensi dalam topologi {#dependency-evidence-in-topology}

Topologi menggabungkan status proses/kontainer yang terukur dengan hubungan yang dikonfigurasi.
`OmnitronProject.getTopology` menggunakan definisi aplikasi, resolver
infrastruktur, presedensi lingkungan, dan referensi vault stack yang sama dengan pembuat peluncuran.
Diagnostik baca-saja menggunakan metadata bootstrap dan file konfigurasi yang ditangkap;
diagnostik ini tidak pernah mengimpor bootstrap aplikasi atau mengompilasi sumber aplikasi. Metadata
dipertahankan di seluruh serah terima backend. Saat tidak ada deklarasi yang ditangkap,
dependensi file/lingkungan tetap ditampilkan dan cakupan ditandai tidak lengkap.
Fungsi ini mengekstrak endpoint basis data, Redis, S3, dan layanan yang dideklarasikan beserta `dependsOn`.
Tidak diperlukan konfigurasi grafik terpisah. Layanan bersama menerima tautan dari
setiap konsumen; endpoint eksternal menjadi node terpisah dengan status **configured / unknown**
hingga terdapat bukti runtime yang independen.
Endpoint loopback lokal dapat mencocokkan kontainer bersama di proyek lain pada
daemon yang sama apabila layanan dan port yang diterbitkannya mengidentifikasi tepat satu penyedia.
Alamat loopback jarak jauh tetap berada pada node fisiknya; kecocokan yang ambigu tetap menjadi
endpoint yang dikonfigurasi. Tampilan sistem membatasi peringatan cakupan khusus aplikasi pada
aplikasi yang ditampilkannya, sedangkan tampilan proyek mempertahankan cakupan stack-nya.

Pilih sebuah node dan buka **Connections** untuk memeriksa penyedia, konsumen, serta
kunci konfigurasi yang membentuk setiap hubungan. Panah menunjuk dari konsumen ke
penyedia; tautan kepemilikan bertuliskan **Provisioned for**. Tautan dependensi putus-putus menjelaskan
konfigurasi, bukan trafik terukur. Userinfo, jalur URL, parameter kueri, hash,
dan kredensial tidak pernah masuk ke respons topologi ini. Definisi yang hilang atau
dukungan backend yang tidak tersedia menghasilkan pesan data tidak lengkap, bukan grafik
kosong yang tampak lengkap.

Ruang kerja sistem menggabungkan aplikasi dan kontainer daemon ini dengan observasi
stack jarak jauh di seluruh proyek; ruang kerja proyek mempersempit inventaris tersebut. Ini bukan pelacakan paket: koneksi
sembarang yang dibuat hanya di dalam kode aplikasi tidak disimpulkan, dan konfigurasi
saat ini dapat berbeda dari proses yang belum dimulai ulang. Kontainer berwarna
hijau mengonfirmasi kesehatannya yang dilaporkan, bukan koneksi setiap konsumen ke kontainer tersebut.

CLI mengembalikan bukti yang sama:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Jalur konsumen/penyedia menyisakan ruang untuk tautan dan menyusun ulang menjadi satu kolom pada layar
sempit. Memilih node akan menyorot koneksinya; inspektor juga menyediakan
representasi tekstual. Bidang kontrol muncul satu kali sebagai ruang kerja sistem,
bukan sebagai proyek aplikasi yang kosong. Identitas paket membedakannya dari aplikasi
pengguna yang kebetulan bernama `omnitron`.

## Stack teknologi {#tech-stack}

| Lapisan | Pilihan |
| ----- | ------ |
| Framework | React 19 |
| Build | Vite 8 dengan `@vitejs/plugin-react-swc` |
| Perutean | `react-router-dom` 7 |
| Komponen UI | `@mui/material` (Emotion), dengan komponen pilihan dari `@omnitron-dev/prism` |
| Klien RPC | `@omnitron-dev/prism/netron` (`createMultiBackendClient`) melalui HTTP + WebSocket |
| Grafik | Prism `Chart` / `useChart` (ApexCharts yang dimuat secara malas) |
| Graf | `@xyflow/react` v13 (topologi, graf dependensi) |
| State | store `zustand` di `src/stores/` |
| Pemisahan kode | `React.lazy()` per halaman; xterm dimuat bersama SSH; komponen Prism menggunakan subpath eksplisit |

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

Bilah sisi (*sidebar*) dan palet perintah menggunakan tujuan, izin, dan lima grup tugas yang sama (**Workspace**, **Delivery**, **Observability**, **Infrastructure**, dan **Administration**). Bagian header menyediakan pemicu berlabel **Commands** (`Ctrl/Cmd+K`) serta menu **Account** yang menampilkan nama pengguna dan peran Anda, pilihan tema eksplisit (**Light**, **Dark**, **Use system theme**), **Keyboard shortcuts**, dan **Sign out**. Daemon memeriksa setiap pembacaan atau tindakan saat Console memanggilnya. Setelah masuk, buka sumber daya berdasarkan ruang kerja (*workspace*) dan nama publiknya. Alamat yang tidak valid atau tidak berizin akan menampilkan pemberitahuan tidak tersedia beserta tautan langsung ke halaman arahan pertama yang dapat diakses tanpa memutar ulang kueri yang ditolak; penanda (*bookmark*) yang tersimpan akan memvalidasi izin dan stack yang ada sebelum bernavigasi.

| Lokasi | Bagian | Contoh URL |
| --- | --- | --- |
| Sistem | Projects, Nodes, Backups, SSH workspace, Files, Traces, Alerts, Access, Audit, System, Settings, dan Owner recovery | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Proyek | Applications dan Stacks | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Keduanya | Overview, Agent Studio, Flows, Releases, Deployments, Pipelines, Logs, Metrics, Topology, Containers, dan Dashboard Builder | `/` dan `/projects/reports`, `/flows` dan `/projects/reports/flows`, `/metrics` dan `/projects/reports/metrics?stack=dev` |

Aplikasi proyek lokal terbuka di bagian **Applications** milik proyeknya. Deployment jarak jauh membuka stack yang melaporkannya. Proses mandiri (*standalone process*) dimiliki oleh controller dan dapat diperiksa dari **Overview** sistem. Izin akun untuk memeriksa proses dan izinnya untuk memulai atau menghentikan proses tersebut diperiksa secara terpisah.

## Halaman demi halaman {#page-by-page}

### Ikhtisar {#dashboard}

Pilih proyek dan stack untuk melihat aplikasi-aplikasinya, termasuk yang teramati pada node jarak jauh. Di ruang kerja sistem, inventaris mencakup proses-proses daemon ini, yang dikelompokkan berdasarkan proyek terdaftar dalam baris **By project** yang dapat diciutkan (menampilkan jumlah masalah per proyek dan total yang online, dengan grup **Unassigned processes** terpisah) serta tombol alih **List** untuk membandingkan setiap aplikasi secara berdampingan berdasarkan penggunaan sumber daya. Kembali dari halaman detail aplikasi akan memulihkan ruang kerja, baris, pencarian/filter, mode tampilan, dan grup yang diciutkan.
Ringkasan menghitung aplikasi yang online dan stack yang berjalan, serta menjumlahkan CPU dan memori residen yang dilaporkan untuk pilihan tersebut.

Baca **Process** dan **Health** secara bersamaan. Sebuah aplikasi dapat berstatus online sementara probe kesehatannya (*health probe*) mengalami kegagalan. **Health unknown** berarti controller tidak memiliki pengamatan. Kegagalan yang terkonfirmasi dan aplikasi yang terdegradasi muncul terlebih dahulu. Gunakan kolom pencarian aplikasi (**Filter applications**, tombol Escape akan menghapus isi kolom sambil mempertahankan fokus) bersama **Needs attention** untuk mempersempit tabel. Aplikasi yang dihentikan menyembunyikan angka placeholder nol untuk CPU, memori, waktu aktif (*uptime*), dan jumlah restart; **Resource distribution** hanya mencakup aplikasi yang online. Jika URL memilih stack yang tidak lagi ada di proyek, Overview menampilkan peringatan beserta **View all stacks**. **Metrics** juga ditautkan langsung dari ruang kerja sistem. Dengan akses yang sesuai, nama lokal akan membuka aplikasi tersebut dan nama jarak jauh akan membuka stack yang melaporkannya.

Perluas **Resource distribution** untuk membandingkan enam pembacaan CPU atau memori terbesar dalam pilihan tersebut. Mulai Console 0.4.13, judul dan ikon chevron berbagi satu tombol alih. Pengguna keyboard dapat memfokuskannya dengan Tab dan mengalihkannya dengan Enter atau Space. Skala mengikuti pembacaan terbesar. CPU dapat melebihi 100% ketika beberapa core sedang digunakan. Penyegaran yang gagal akan mengidentifikasi sumbernya dan mempertahankan pembacaan terakhir yang tersedia. Sebelum pembacaan inventaris pertama berhasil, Console menampilkan galat dan menawarkan **Retry**. Polling berkala dijeda saat tab tersembunyi.

### Daftar & detail aplikasi {#apps-list--detail}

Buka **Applications** dalam sebuah proyek. Setiap baris mengidentifikasi satu deployment beserta stack, status proses, kesehatan yang teramati, jumlah instance, PID, waktu aktif, CPU, dan memorinya. Cari berdasarkan nama aplikasi atau stack, atau filter menurut status proses. Menghapus filter tersebut akan memulihkan inventaris di dalam stack yang dipilih.

Untuk aplikasi lokal, **Overview** menampilkan pengukuran prosesnya, pool proses yang dideklarasikan, status build pengawasan (**Watch off**, **Watch unconfirmed**, percobaan build dibandingkan generasi yang diterima, dan **Last failed update seen here** setelah pemulihan), serta pemeriksaan kesehatan. **Logs** menampilkan entri log dan filter levelnya, terbuka langsung untuk runtime yang dipilih serta mempertahankan filter daftar Anda sebelumnya saat Anda kembali. **Metrics** memuat riwayatnya saat dibuka. Operator dengan izin yang sesuai dapat memulai aplikasi yang dihentikan, memulai ulang atau menghentikan aplikasi yang sedang berjalan, atau menyegarkan pengamatan. Penjaga perintah tertunda (*pending command guard*) bersama di dalam tab mencakup **Applications**, detail aplikasi, dan **Topology** (menahan kunci *in-flight* per handle sehingga klik bersamaan pada satu proses tidak dapat menggandakan perintah, dan mewajibkan generasi peluncuran baru — bukan perubahan PID saja — untuk mengonfirmasi **Restart**); galat tetap tercakup pada proyek, stack, dan handle tersebut. Jika sebuah perintah melewati batas waktu (*time out*) atau kehilangan konfirmasi RPC-nya, Console menyarankan untuk memeriksa proses terlebih dahulu sebelum mencoba ulang dan menyegarkan inventaris alih-alih melaporkan kegagalan sebagai kepastian. Tindakan siklus hidup jarak jauh dimiliki oleh stack target.

### Stack {#stacks}

**Stacks** menampilkan kartu untuk cakupan saat ini, termasuk status runtime, aplikasi yang online dan terkonfigurasi, serta jumlah node.

Buka sebuah stack untuk memeriksa runtime-nya. Ringkasan menampilkan kesiapan, cakupan (termasuk `X/Y nodes observed` ketika inventaris aplikasi bersifat parsial), kesehatan replikasi (menandai `Check replication on N node(s)` ketika sebuah node melaporkan tingkat keparahan atau galat terakhir meskipun antrean saat ini berjalan lancar), dan setiap kegagalan yang teramati atau masalah preservasi (`Not ready`). **Runtime** mencantumkan aplikasi dan infrastruktur beserta tombol alih **Process details** yang menjaga kolom PID, waktu aktif, dan single-instance tetap tersembunyi hingga diminta. **Releases & history** memuat bukti peluncuran dan hasil yang tercatat secara *lazy* saat dibuka dan hanya melakukan polling status rilis selama aktif. **Configuration** menampilkan deklarasi dan kebijakan infrastruktur. Bagi operator dengan perubahan yang diizinkan, tab ini adalah **Configuration & actions**. Mulai, deploy, dan hentikan menggunakan jalur peninjauan dan otorisasi normal.

Stack dengan penghentian bertanda tangan yang terkonfirmasi menawarkan **Resume installed apps** kepada operator. Halaman detail menampilkan tanda terima setiap target, aplikasi yang terkonfirmasi, dan alasan kegagalan. Setelah pemulihan parsial atau tanda terima lama (*legacy receipt*), **Review new stop…** membuka inventaris untuk peninjauan ulang. Lihat [Lanjutkan aplikasi terpasang](./projects.md#resume-installed-applications).

**Diagnose**, pada kartu stack atau halaman detailnya, membuka laporan kesiapan sesuai permintaan (*on-demand*). Fitur ini terpisah dari Start: tidak pernah memprovisikan layanan, memulai aplikasi, mengeksekusi perintah kesehatan kontainer, atau menerapkan migrasi. Indikator progres langsung muncul; hasilnya memuat waktu pengamatan, alasan masing-masing, dan tindakan selanjutnya. **Needs attention** menyembunyikan pemeriksaan yang telah terverifikasi. Penyegaran yang gagal akan mempertahankan laporan sebelumnya dan menandainya sebagai usang (*stale*).

Laporan ini membedakan **Verified**, **Planned change**, **Blocked**, dan **Not verified**. Kontainer PostgreSQL yang belum ada dapat menjadi pembuatan yang direncanakan; nama yang dimiliki oleh stack lain atau port yang sudah terpakai merupakan penghambat (*blocker*). Image yang hilang memerlukan pull; volume bernama yang hilang akan dimulai dalam keadaan kosong. Bind mount yang hilang akan menghambat startup alih-alih diperlakukan sebagai direktori konfigurasi kosong yang dapat digunakan.

Diagnosis baca-saja menggunakan deklarasi bootstrap yang tersimpan dan konfigurasi aplikasi statis saat ini. Deklarasi yang hilang atau berubah tetap tidak terverifikasi. Administrator dapat menggunakan **Refresh declarations…**, yang secara eksplisit mengimpor kode proyek tepercaya dalam proses terisolasi, lalu mengulangi diagnosis. Ini merupakan izin yang terpisah dari izin melihat laporan.

Implementasi pertama memeriksa prasyarat Docker lokal. Untuk stack jarak jauh, fitur ini memvalidasi konfigurasi dan penempatan namun secara eksplisit membiarkan prasyarat host target tidak terverifikasi; fitur ini tidak pernah menggunakan Docker workstation ini sebagai bukti untuk node jarak jauh. Gunakan diagnostik Nodes dan `omnitron infra inspect project/stack` untuk bukti pelengkap RPC dan layanan host. Kredensial basis data, skema, migrasi, dan keberhasilan startup aplikasi tetap berada di luar pemeriksaan ini.

Rasio stack dan aplikasi masing-masing berarti **berjalan / terkonfigurasi** dan **deployment online / terkonfigurasi**. Sebuah proyek dengan satu stack jarak jauh yang berjalan dan satu stack lokal yang berhenti menampilkan `1/2 stacks`, dan enam aplikasi yang dideklarasikan di kedua stack menampilkan `6/12 apps`. Memilih hanya stack lokal menghasilkan `0/1` dan `0/6`. Footer dan dasbor membaca stack dan aplikasi dari respons inventaris yang sama; jawaban yang terlambat tidak dapat menggantikan penghitung ruang kerja lain. Pengamatan yang gagal mempertahankan jumlahnya dengan penanda usang (*stale*). Menu ruang kerja menampilkan total stack terkonfigurasi untuk proyek tidak aktif alih-alih menyajikan status yang tidak teramati sebagai status aktif (*live*).

Kartu rilis stack lokal melabeli pilihan permanennya sebagai **Release for next start**. Buka **Deploy release…** untuk memeriksa sebuah rilis. **Prepare release** memverifikasi berkas-berkasnya sebelum jendela pemeliharaan (*maintenance window*). Jika deklarasi kandidat hilang atau usang, administrator dapat memilih **Update declarations…** untuk rilis dan stack tersebut. Dialog akan memeriksa admisi lagi setelah pengambilan (*capture*). **Inspect stack** membuka target ketika proses yang sedang berjalan harus dihentikan. Setelah penghentian terkonfirmasi, **Deploy** memulai kode yang dipilih. **Use working tree…** muncul pada stack lokal yang dihentikan yang mengizinkan peluncuran dari sumber. Fitur ini memulai stack dari direktori terdaftarnya dan mengubah pilihan untuk restart di masa mendatang.

Di **Review stop…**, aktifkan **Keep infrastructure** untuk hanya menghentikan aplikasi. Konfirmasinya menjadi **Stop applications**, dan inventaris melabeli sumber daya yang dipertahankan sebagai **Containers kept**. Jika opsi ini nonaktif, **Stop stack** menghapus **Containers to remove** yang tercantum setelah aplikasi keluar. Mengganti mode akan membuang peninjauan sebelumnya dan memperoleh digest baru; konfirmasi tetap dinonaktifkan saat peninjauan pengganti sedang dimuat, belum lengkap, atau tidak didukung oleh controller. Pemantau (*viewer*) dapat memeriksa inventaris yang sama namun tidak dapat mengeksekusi kedua jenis penghentian tersebut. Kontainer yang dipertahankan tetap terlihat dalam diagnostik runtime meskipun status aplikasi adalah **Stopped**. Tidak ada mode yang menghapus rilis yang dipilih, dan keduanya menonaktifkan kelanjutan aplikasi otomatis hingga dimulai secara eksplisit.

ID yang dipilih adalah niat peluncuran (*launch intent*). Kesehatan aplikasi saat ini dan setiap bukti rilis dari pemilik menggambarkan eksekusi aktual. Catatan transfer atau ID yang dipilih saja tidak dapat memastikan bahwa setiap proses yang berjalan telah memuat rilis tersebut. Lihat [Sematkan stack lokal](./releases.md#pin-a-local-stack) untuk batasan CLI dan pemulihan data.

### Log {#logs}

Penampil global mencakup log aplikasi lokal dan tereplikasi. Pilih satu handle aplikasi secara spesifik dan, secara opsional, node remote yang terdaftar. Nilai bawaannya tetap berupa log daemon; memilih **All Apps** akan menghapus filter aplikasi tersebut.

**Nodes → Diagnostics → Running on this node → Logs** membawa baik aplikasi maupun node registri ke dalam `/logs?app=…&node=…`. Ini berfungsi untuk aplikasi yang proyek produksinya tidak terdaftar di mesin lokal. Diagnostik yang sama menampilkan putusan kesehatan (*health verdict*) dan pemeriksaan individual setiap aplikasi secara terpisah dari status prosesnya: proses yang online masih dapat memiliki antrean email yang tidak sehat.

Diagnostik melaporkan transport RPC, autentikasi, kesegaran heartbeat, dan waktu percobaan ulang secara terpisah dari backlog replikasi dan acknowledgment. Kegagalan pembacaan mempertahankan penyebabnya alih-alih tampil sebagai antrean kosong atau node yang belum diperiksa. Perbaikan historis menampilkan hitungan terverifikasi/dipulihkan secara terpisah; jurnal rekonsiliasi yang tidak dapat dibaca tetap menjadi peringatan. Interpretasi yang sama tersedia melalui `omnitron node check <id>`; lihat [diagnostik operasional](./diagnostics.md#rpc-connection-and-replication).

Diagnostik memisahkan saluran replikasi dari relay telemetri opsional. Setiap node yang diperbarui mengekspos observasi relay-nya: controller dapat melaporkan agregator basis data lokal; worker secara eksplisit melaporkan **not applicable** dan mengarah ke replikasi persisten (*durable replication*). Endpoint yang tidak ada pada backend versi lebih lama tetap berstatus **unavailable**, begitu pula kesalahan autentikasi dan konektivitas. CLI dan Console menafsirkan kontrak yang sama; ketiadaan data tidak pernah diubah menjadi pembacaan sehat atau bebas kehilangan data yang dibuat-buat.

Mode langsung (*live mode*) melakukan polling pada `OmnitronLogs.streamLogs`; rentang waktu dan halaman yang lebih lama menggunakan `queryLogs`. Keduanya menerapkan filter node, aplikasi, level, dan label yang sama. Paginasi riwayat membekukan batas `from` maupun `to` serta membaca ulang baris batas pada setiap halaman; jika riwayat bergeser di bawah kursor, Console akan meminta Anda menyegarkan halaman alih-alih melewatkan atau menggandakan entri. Menghapus filter mempertahankan parameter URL proyek dan stack yang dipilih. Pencarian aplikasi, node, dan pesan tetap terlihat. **Filters** memperluas label, level, rentang waktu, dan perintah CLI yang dapat disalin; angka penghitungnya menunjukkan grup filter lanjutan yang aktif meskipun panel sedang diciutkan. Menciutkan panel ini tidak mereset kueri. Pesan menempati baris terpisah di layar sempit dan dapat diperluas dengan Enter, Space, atau penunjuk (*pointer*), termasuk entri tanpa metadata terstruktur. Warna teks dan tingkat keparahan mengikuti tema terang atau gelap yang aktif.

Pencarian mencocokkan teks pesan literal dalam catatan yang tersimpan. Filter level mencocokkan setiap level yang dipilih secara persis di tampilan langsung maupun historis. Pilih `unknown` untuk menemukan pesan yang sumbernya tidak menyertakan tingkat keparahan yang dapat dikenali. Untuk pilihan yang sama pada node remote, gunakan `omnitron logs <app> --node <node> --level unknown`. Filter CLI berperingkat seperti `--level warn` juga menyertakan tingkat keparahan yang lebih tinggi. Perluas sebuah baris untuk memeriksa node sumbernya, metadata terstruktur, dan—jika `traceId` tersedia—langsung melompat ke trace terdistribusi tersebut di **Traces** tanpa kehilangan filter log Anda.

Kontrol salin menyediakan `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` untuk cakupan aplikasi/node yang dipilih. Filter pencarian, level, dan waktu tidak disertakan dalam perintah dasar tersebut; opsi CLI `--grep` menggunakan ekspresi reguler. Gunakan **Clear filters** untuk menghapus filter log yang aktif tanpa kehilangan workspace yang dipilih.

Administrator yang perannya mencakup `OmnitronTelemetry.previewReset` dan `OmnitronTelemetry.resetHistory` juga akan melihat **Reset history** pada **Logs**. Konfirmasi menggunakan `ReviewDialog` milik Prism dengan frasa konfirmasi yang diketik (`RESET LOGS` atau `RESET BOTH`) dan menawarkan **Check audit record** jika balasan konfirmasi hilang, sesuai dengan [`omnitron telemetry reset`](./cli.md#telemetry-reset).

### Metrik {#metrics}

**Metrics** menggunakan grafik Prism untuk CPU dan memori residen, dengan jendela waktu 5 menit, 15 menit, dan 1 jam. Bucket masing-masing berupa rata-rata 10 detik, 30 detik, dan 1 menit. Label waktu menggunakan zona waktu lokal browser; nilai byte menggunakan satuan biner (KiB, MiB, GiB). CPU tidak dibatasi pada 100%.

Di workspace sistem, kartu-kartu merangkum proses controller. Di dalam sebuah proyek, kartu menghitung aplikasi pada stack yang dipilih, menggunakan inventaris yang sama dengan **Applications**. Riwayat mempertahankan identitas metrik, aplikasi, dan node pelapor. Alias stack remote diselesaikan dari deployment stack dan registri node; nama aplikasi yang cocok di mesin lain tidak disertakan. Total aplikasi adalah pengaturan bawaan; baris proses anak bersifat opt-in dan tidak boleh ditambahkan ke total induk.

- Pilih chip seri menggunakan penunjuk atau keyboard untuk menyembunyikan/menampilkannya, lalu bandingkan sumber CPU dan memori berlabel secara langsung (termasuk pembacaan ringkas yang aksesibel pada viewport seluler).
- **Data** membuka tabel yang dapat digulir dengan keyboard berisi nilai terbaru, rata-rata, puncak, jumlah sampel, dan waktu sampel terakhir. Rata-rata dan puncak menggambarkan bucket yang dikembalikan, bukan nilai ekstrem tingkat event mentah.
- Bucket yang hilang akan memutus garis grafik. Jendela kosong dan kueri yang gagal memiliki status yang berbeda; penyegaran yang gagal mempertahankan grafik sebelumnya dengan peringatan yang terlihat. Diagnostik penyimpanan juga memisahkan pembatasan arsip yang disengaja saat disk tertekan (`sampledOut`, ditampilkan di detail status tanpa peringatan) dari kehilangan akibat luapan buffer (`droppedSamples`).
- **Live** mengontrol polling 10 detik. Penyegaran manual tetap tersedia. Mengubah cakupan atau jendela waktu akan memuat pilihan tersebut satu kali meskipun Live sedang dijeda.
- Penyerapan log secara eksplisit berlaku di seluruh daemon. Panel opsional **Log store** menampilkan hitungan kumulatif untuk semua proyek, terlepas dari jendela waktu yang dipilih. Pemindaian penyimpanannya hanya berjalan saat panel diperluas, paling banyak sekali per menit secara otomatis.
- Administrator dengan `OmnitronTelemetry.previewReset` dan `OmnitronTelemetry.resetHistory` dapat membuka **Reset history** dari **Metrics** untuk melihat pratinjau dan memotong riwayat metrik controller (`RESET METRICS` atau `RESET BOTH` di `ReviewDialog`), dengan **Check audit record** tersedia jika respons tidak diketahui.

Gunakan [Dashboard Builder](#dashboard-builder) di salah satu workspace untuk menyusun panel. **Metrics** dan **Dashboard Builder** berbagi satu pembaca riwayat yang sama, sehingga mengubah rentang waktu tidak mengambil ulang inventaris proses, jumlah log, atau status penyimpanan.

### Topologi {#topology}

Tindakan **Workspace** membuka [editor target](./topology.md): draf berversi, validasi penempatan, panel **Replica capacity** (dengan **Add replicas to draft** saat `capacity` stack dideklarasikan), bukti koneksi, dan penerimaan yang ditinjau. Target yang diterima terpisah dari konfigurasi deployment dan restart; migrasi runtime tidak dijalankan oleh editor.

`/topology` adalah diagram deployment yang dibangun dari `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status`, dan `OmnitronInfra.listContainers`. Diagram ini menampilkan mesin, aplikasi, layanan yang diprovisikan, dan gateway dari stack yang dipilih. Garis penghubung (*edge*) merepresentasikan kepemilikan/dependensi layanan yang dideklarasikan, bukan lalu lintas jaringan yang teramati. Pembacaan yang tidak lengkap diberi label secara eksplisit.

Grafik terbuka pada skala yang mudah dibaca (100% jika satu kartu muat), alih-alih mengecilkan seluruh deployment agar muat ke dalam jendela. Kartu Prism yang ringkas menampilkan nama, status, dan pembacaan utama; daftar proses, pengidentifikasi image, dan konfigurasi lengkap tetap berada di inspektor. Grafik dependensi menggunakan jalur konsumen/penyedia dengan saluran perutean (*routing gutter*) yang jelas; di layar sempit tampilannya menjadi satu kolom. Grafik tanpa bukti dependensi menggunakan kisi (*grid*) ringkas. Inspektor Connections menjelaskan bukti untuk setiap tautan.

Bilah alat (*toolbar*) menyediakan pencarian node, tampilan grafik dan daftar, zoom, kunci penempatan, layar penuh, dan penyegaran. **Fit graph** menampilkan seluruh node. Klik angka persentase untuk kembali ke skala yang mudah dibaca. Seret kanvas untuk menggeser (*pan*), cubit untuk memperbesar/memperkecil, atau tahan Ctrl/Command sambil menggulir untuk melakukan zoom. Saat kanvas memiliki fokus, tombol panah menggeser tampilan, `+` dan `-` melakukan zoom, `0` menyesuaikan seluruh grafik ke layar, dan `1` memulihkan tampilan yang mudah dibaca. Peta mini (*minimap*) memiliki jarak tepi di sekitar viewport-nya dan muncul saat kanvas memiliki cukup ruang, termasuk ketika inspektor terbuka.

Seret kartu untuk mengubah posisinya. Kartu yang sedang fokus dapat digerakkan dengan tombol panah. Tahan Shift untuk menggesernya lebih jauh. **Lock node positions** mencegah pergeseran yang tidak disengaja. Penempatan bertahan melewati polling dan pemuatan ulang di browser ini untuk proyek dan stack yang dipilih. **Arrange nodes** menghapus penempatan tersebut dan memulihkan tata letak responsif. Mencari atau memilih node akan membawanya ke tampilan pada skala yang mudah dibaca. Memindahkan kartu hanya mengubah posisinya di peta.

Tautan yang dideklarasikan menggunakan port yang berbeda dan membelok menghindari kartu yang menghalangi. Dependensi bersama menggunakan jalur terpisah. Koneksi antarkartu dalam kolom yang sama memanfaatkan ruang kosong di sampingnya. Kanvas lebar menempatkan grup deployment secara berdampingan. Layar sempit menampilkan satu kolom. Pilih node untuk menyorot tautan langsungnya atau pilih **Focus links** untuk mengisolasinya. Buka **Connections** untuk melihat bukti yang tercatat. Jika sebuah kartu menghalangi rute, relasinya tetap tersedia di daftar ini.

Memilih node akan membuka inspektor di samping grafik pada jendela lebar dan lembar modal (*modal sheet*) pada jendela sempit. Tab Prism menawarkan ringkasan (*overview*), koneksi, konfigurasi, metrik, dan log yang tersedia. Riwayat CPU/memori untuk aplikasi lokal berasal dari layanan metrik, bukan dari sampel yang dibuat-buat saat panel samping dibuka. Pembacaan diperbarui bersama polling; mengubah cakupan akan menghapus pilihan sebelumnya. Kapasitas host yang tidak diketahui tidak dirender sebagai pengukur (*gauge*). Kontrol siklus hidup lokal mengikuti izin Console; aplikasi remote tetap dikelola melalui stack pemiliknya.

### Kontainer {#containers}

`/containers` di workspace Omnitron menampilkan inventaris Docker milik controller ini, termasuk kontainer control-plane dan kontainer yang belum ditetapkan. Di dalam sebuah proyek, **All stacks** menampilkan kontainer lokal milik proyek tersebut beserta tautan ke stack remote-nya. Memilih stack lokal akan menyaring tabel ke label kepemilikan yang terdaftar pada stack tersebut. **Local total** menghitung jumlah baris dalam cakupan tersebut.

Memilih stack remote atau cluster menampilkan infrastruktur baca-saja (*read-only*) yang dikelompokkan berdasarkan node, dengan observasi yang sama seperti halaman detail stack. Setiap baris yang tersedia menampilkan layanan dan kontainer beserta port, siklus hidup, kesehatan, dan penyiapan yang dilaporkan. Sebuah node dapat melaporkan inventaris kosong. Inventaris yang tidak tersedia menampilkan cakupannya dan alasan apa pun yang dilaporkan. Perluas **Configured services** untuk memeriksa deklarasi yang status runtime-nya belum teramati.

Akses langsung memuat lokasi stack yang belum ada melalui penyimpanan proyek bersama. Lokasi yang tidak diketahui menampilkan status memuat; pembacaan yang gagal menjelaskan kegagalannya dan menawarkan tombol Retry. Halaman ini tidak pernah menganggap metadata stack yang tidak tersedia sebagai bukti bahwa tidak ada stack remote. Bilah status memegang kendali penyegaran berkelanjutan, dan pembaca bersamaan berbagi satu permintaan.

Inventaris menampilkan status yang teramati, image, kesehatan, port yang dipublikasikan, dan cakupan. **Not reported** tidak menandakan status sehat, dan **Not ready** memeriksa probe kontainer native terbaru (`probeIssue`) secara terpisah dari kesehatan Docker agregat. Buka **Check space** untuk memeriksa margin volume host, batas penulisan MinIO (dengan penjaga snapshot kedaluwarsa agar estimasi usang tidak dapat digunakan kembali), serta reservasi batch penyimpanan yang aktif atau dijeda. Periksa log langsung dari baris kontainer. Memulai, menghentikan, menghapus, dan memuat log mengikat setiap mutasi ke ID Docker persis dari kontainer yang ditinjau (`expectedContainerId`), menampilkan progres pada kontainer terkait, merekonsiliasi balasan yang belum terkonfirmasi di antara penyegaran, dan mencegah tindakan duplikat bersamaan sehingga klik yang usang tidak dapat bertindak pada kontainer yang telah dibuat ulang. Setelah permintaan siklus hidup, Console menyegarkan inventaris yang teramati sebelum mengaktifkan tindakan lain. Timeout atau RPC yang terputus berarti acknowledgment tidak tersedia: operasi tersebut mungkin sudah selesai. Console menampilkan ketidakpastian tersebut dan tidak pernah memutar ulang mutasi secara otomatis. Jika penyegaran juga gagal, tabel mempertahankan inventaris terakhir dengan kesalahan pembacaan terpisah; periksa status saat ini sebelum mencoba ulang. Kegagalan lainnya mempertahankan alasan yang dilaporkan. Tindakan siklus hidup tetap mematuhi peran dan kepemilikan. Indikator **Read only** menjelaskan batasan cluster atau platform; fokuskan indikator tersebut untuk memeriksa alasannya.

### Deployment {#deployments}

Buka **Deployments** di workspace sistem untuk melihat transfer dan start yang tercatat di seluruh proyek. Pilih proyek atau stack untuk mempersempit tabel. Stack yang tercatat dengan pemilik yang diketahui akan tertaut ke stack milik proyek tersebut. Buka **Stacks** untuk memeriksa statusnya saat ini, **Releases** untuk memilih build, atau **Audit** untuk melihat riwayat peristiwa selengkapnya.

Tabel bawaan menampilkan start terbaru yang tercatat per stack, termasuk sumber, aktor, dan rilisnya jika tercatat. Tabel ini tidak membuktikan apa yang sedang berjalan saat ini. Tabel aplikasi lama yang terpisah menyimpan rekaman lama, yang label versi yang diminta serta status keberhasilannya tidak menetapkan deployment artefak. Jalur mutasi lamanya dinonaktifkan di RPC maupun di Console; gunakan alur kerja rilis/stack untuk melakukan deployment atau kembali ke rilis sebelumnya.

Observasi transfer mengikuti proyek dan stack yang dipilih, termasuk konfigurasi yang diimpor. Setiap baris menampilkan node, aplikasi, fase terakhir, dan pesan diagnostik. **Transfer details** menampilkan ID operasi, waktu observasi, dan ID rilis jika ada. Observasi yang usang atau terhenti menunjukkan bahwa penyelesaiannya tidak diketahui. Controller versi sebelumnya dapat mengembalikan observasi tanpa atribusi, yang memiliki daftar terpisah yang dapat diperluas. Halaman ini hanya meminta tampilan yang diizinkan bagi pengguna saat ini. CLI mengekspos observasi yang sama melalui `omnitron stack progress`.

### Peringatan {#alerts}

Buka **Alerts** di navigasi global untuk melihat peringatan di seluruh workspace. Ketika bilah status menampilkan jumlah yang sedang aktif (*firing*), pilih angka tersebut untuk langsung menuju ke **Active Alerts** di `/alerts#firing`. Cara ini juga berfungsi dari workspace proyek. Tautan bilah status memerlukan izin untuk membaca ringkasan peringatan, peringatan aktif, dan aturan.

Notifikasi desktop dan suara menggunakan izin baca peringatan aktif. Pembacaan pertama yang berhasil mencatat peringatan apa saja yang sudah aktif. Peringatan berikutnya pada tingkat keparahan yang dipilih di **Settings** atau di atasnya dapat memberi tahu Anda dari halaman mana saja, termasuk tab di latar belakang. Mencabut akses atau keluar (*sign out*) akan membuang pembacaan yang tertunda. Sesi yang baru diberi otorisasi dimulai dengan daftar peringatan aktifnya sendiri.

Daftar aktif menampilkan hingga 100 peringatan aktif terbaru, beserta tingkat keparahan, pesan, dan waktu aktifnya. Peringatan yang telah dikonfirmasi (*acknowledged*) tetap berada di daftar hingga terselesaikan. Jika peringatan menghilang sebelum Anda membuka tautan, bagian tersebut menunjukkan bahwa tidak ada peringatan aktif. Mengonfirmasi peringatan dan mengedit aturannya masing-masing memerlukan izin yang sesuai; pembaruan dan penghapusan aturan meneruskan `expectedRevision` yang optimis sehingga pengeditan bersamaan gagal dengan bersih alih-alih saling menimpa secara diam-diam.

Panel **Notifications** terpadu (dibangun dengan `NotificationCenter` milik Prism) menggabungkan notifikasi peringatan dan flow dalam satu feed serta menyinkronkan tanda terima baca pribadi per akun di seluruh tab melalui `OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead`, dan peristiwa push `daemon.inbox_changed`. Dialog tinjauan menggunakan `ReviewDialog` milik Prism agar judul dan tindakan konfirmasi tetap terlihat saat menggulir inventaris yang panjang.

### Pipeline {#pipelines}

Buka **Pipelines** untuk mengedit definisi dan **Runs** untuk memeriksa langkah-langkah dari eksekusi yang tercatat. Workspace yang dipilih memfilter definisi berdasarkan targetnya saat ini dan eksekusi berdasarkan target yang disimpan saat admisi; Anda dapat mencari eksekusi secara langsung dan memeriksa nama otomasi asli setiap eksekusi bersama cakupan targetnya. Definisi dengan target di beberapa stack akan muncul di setiap workspace yang cocok. Tanda terima lama yang hanya memiliki proyek muncul di bawah **All stacks** untuk proyek tersebut. Dari eksekusi yang terhenti, gunakan **Inspect remote receipts** untuk memeriksa target atau **Continue remaining steps** untuk melanjutkan pekerjaan yang telah ditinjau.

### Pelacakan {#traces}

`/traces` adalah penampil trace terdistribusi berskala sistem yang didukung oleh `OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace`, dan `OmnitronTraces.getServiceMap`. Bernavigasi dari `traceId` milik entri log akan membuka dan memuat trace yang cocok secara langsung dalam satu kueri sambil mempertahankan konteks navigasi. Kedua RPC daftar dan peta layanan berjalan secara paralel melalui `Promise.allSettled` dengan polling 15 detik (dengan refresh manual melalui tombol toolbar atau `R`), sehingga kegagalan pada satu endpoint memunculkan peringatan tanpa mengosongkan tampilan lainnya.

Filter daftar trace terbaru (hingga 50 trace yang cocok, dipaginasi melalui `AdminDataTable`) berdasarkan **Service**, **Operation**, dan **Min duration (ms)**, atau atur ulang semua filter dalam satu klik. Membuka baris trace akan menampilkan hierarki **SpanWaterfall** yang memperlihatkan layanan setiap span, operasi, bilah linimasa relatif, durasi, serta chip status `ok` / `error`. Di samping daftar tersebut, **Service Map** mentabulasikan jumlah panggilan sumber-ke-target, latensi rata-rata, dan persentase error (disorot ketika tingkat error melebihi 5%).

### Node {#nodes}

`/nodes` — inventaris node armada. Per node:
- Status, hostname, stempel waktu terakhir terlihat (*last-seen*).
- Bilah uptime (90 hari segmen hijau/kuning/merah — didukung oleh `getUptimeBar`).
- Waktu pemeriksaan kesehatan terbaru yang tercatat diperbarui bersama status node, terlepas dari agregasi historis yang lebih lambat. Pembacaan riwayat yang tidak tersedia tetap mempertahankan bukti terakhir dan menampilkan peringatan.
- Uji konektivitas SSH.
- Tindakan per node: drain, hapus, edit.
- Mengedit host, port SSH, pengguna, atau metode autentikasi sebuah node akan menghapus draf kredensial SSH yang telah dimasukkan dan memblokir tombol **Save** hingga kunci atau kata sandi yang terdaftar dipilih secara eksplisit untuk tujuan baru; kunci yang ditemukan tidak pernah dipilih secara otomatis. Mengganti nama node tetap mempertahankan kredensial yang tersimpan. Mengganti kunci terenkripsi memerlukan frasa sandi baru atau mencentang opsi untuk menghapus frasa sandi yang tersimpan secara eksplisit. Kehilangan akses penemuan kunci hanya akan menghapus kolom kunci dan frasa sandi.
- **Diagnose** melaporkan partisipasi klaster, aplikasi node yang tidak sehat (menganggap pemeriksaan kesiapan yang usang telah kedaluwarsa alih-alih menampilkan hasil lulus lama sebagai kondisi terkini), serta operasi penerima yang diiklankan oleh backend tersebut; filter node yang tidak sehat tetap mempertahankan fokus saat menyelidiki diagnostik tercakup. Bukti partisipasi yang hilang dari daemon versi lama ditampilkan sebagai tidak diketahui.

Di **Nodes → Managed backend updates**, administrator memilih build dan urutan server. **Stage from controller catalog** mendistribusikan runtime tersegel yang cocok ke setiap server. Persiapan mengembalikan tautan secara langsung dan menampilkan progres kualifikasi. Tinjau kandidat, pemilik, dan target rollback setiap server sebelum memilih **Apply reviewed plan**. Peninjau (*viewer*) dapat membuka kembali tanda terima untuk melihat apa yang selesai dan di mana eksekusi berhenti. Lihat [serah terima armada](./backend-handoff.md#upgrade-a-fleet-of-managed-backends) untuk penyiapan artefak (*staging*), perintah CLI, dan pemulihan.

### Pencadangan {#backups}

Buka **Infrastructure → Backups** (`/backups`, cakupan sistem) untuk memeriksa cakupan pencadangan, rekaman arsip, dan tanda terima operasi tanpa menjalankan mutasi. Halaman ini memerlukan setidaknya salah satu dari `OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups`, atau `OmnitronBackups.listOperations`. Baik **Backups** (`/backups?tab=archives|operations`) maupun **Settings** (`/settings?tab=sessions|security|notifications`) mendukung URL `?tab=` yang dapat di-bookmark, riwayat Back/Forward browser, dan fallback yang sadar izin; **Settings** memuat sesi aktif sesuai permintaan. Setiap tab dimuat secara independen saat dibuka dengan tombol **Refresh** manual dan menyembunyikan baris sebelumnya jika pembacaan gagal:

- **Coverage** (`getBackupStatus`): jeda admisi atau peringatan operasi yang belum dikonfirmasi, jadwal yang dikonfigurasi (eksekusi berikutnya, hasil lulus terakhir, kegagalan, jumlah yang dilewati dan dikecualikan), pengecualian terjadwal, dan cakupan per stack.
- **Archives** (`listBackups`): tabel yang dapat dicari berdasarkan asal, basis data, bucket, atau ID arsip dengan tanggal UTC dan ukuran, yang secara eksplisit mencatat asal lama yang tidak tercatat dan cakupan isi objek.
- **Operations** (`listOperations`): tanda terima pencadangan/pemulihan yang tertunda dan telah ditinjau, termasuk ID operasi dan status `Reviewed · outcome still unknown`.

Rekaman arsip dan nama jadwal yang ditampilkan berasal dari indeks controller; keduanya tidak memverifikasi keterjangkauan tujuan atau membuktikan kesiapan pemulihan. Gunakan [`omnitron backup`](./cli.md#backups) untuk mutasi dan pemulihan operasional.

### Proyek {#projects}

`/projects` adalah registri proyek berskala sistem, yang diperbarui setiap 15 detik selama tab terlihat dan dicerminkan oleh pengalih workspace di header. Cari proyek terdaftar berdasarkan nama atau jalur; setiap kartu menampilkan nama tampilan proyek dan pengidentifikasi registri, jumlah stack aktif dibandingkan total stack terdaftar (memisahkan sumber konfigurasi utama dan yang diimpor), jalur direktori absolut, stack yang diaktifkan, dan usia pendaftaran; memilih kartu akan membuka workspace proyek tersebut. Pengeditan pendaftaran melindungi dari tinjauan yang usang ketika metadata proyek berubah secara bersamaan.

Tindakan yang tersedia mengikuti izin `OmnitronProject`:

- **Create project** (`reviewProjectCreation` dan `createProject`) — membuat kerangka (*scaffold*) proyek awal yang telah ditinjau.
- **Add existing project** (`addProject`) — mendaftarkan direktori repositori yang sudah ada yang berisi konfigurasi Omnitron (setelah pratinjau dengan `omnitron init --existing --check`).
- **Import stacks** (`importConfiguration`) — melampirkan konfigurasi stack subdirektori ke dalam proyek yang dipilih.
- **Project settings** (`updateProject`) — memperbarui jalur repositori terdaftar dan mencantumkan konfigurasi stack yang dilampirkan.
- **Remove registration** (`removeProject`) — membatalkan pendaftaran proyek tanpa menghapus file atau sumber daya yang dipertahankan di disk, serta menampilkan alasan pemblokiran (termasuk `runningStacks > 0`) ketika penghapusan diblokir.

### Sistem {#system}

Buka `/system` untuk memeriksa host yang menjalankan daemon. **Host** memilih daemon yang terhubung atau node mesh terdaftar ketika peran Anda mengizinkan pembacaan jarak jauh. Node dan tab detail yang dipilih tercantum dalam URL. Setiap pembacaan mengidentifikasi host pelapor, waktu pengumpulan, dan durasinya. **Live** melakukan polling setiap lima detik selama tab terlihat. Jeda fitur ini untuk membandingkan angka atau gunakan **Refresh system snapshot** untuk satu kali observasi.

Di Omnitron 0.4.15, **Inspect storage** membuka pembacaan perangkat keras saat host yang dipilih melaporkan gangguan. Pada tab **Storage**, status perangkat keras dan kapasitas sistem berkas tetap terlihat secara terpisah. Anda dapat melihat berapa banyak anggota mirror yang berada dalam kondisi sinkron meskipun sistem berkas masih memiliki banyak ruang kosong. Lihat [Mendiagnosis mirror yang terdegradasi](diagnostics.md#host-storage-health).

Controller meminta snapshot milik node yang dipilih melalui mesh terautentikasi. Kedua sisi harus mendukung pembacaan ini. Jika node versi lama menolak kredensial mesh, halaman akan menyebutkan nama node dan izin yang perlu diperiksa. Seorang viewer dapat memilih node. Kredensial node hanya dapat menjawab untuk host miliknya sendiri.

Beban CPU, memori yang dialokasikan, mount yang paling penuh, dan throughput jaringan ditampilkan dalam satu ringkasan ringkas. **Overview** mencakup uptime host dan daemon, memori proses, build yang dilaporkan, serta beban per core yang dapat diperluas. **Storage** mencantumkan semua mount yang dilaporkan berdasarkan utilisasinya beserta byte yang tersedia. **Network** mencantumkan antarmuka eksternal yang dilaporkan beserta kedua keluarga IP dan kecepatan tautannya. Pada peer yang telah diperbarui, laju tersebut mengagregasikan antarmuka eksternal yang aktif setelah sampel tersedia. Peer versi lama melaporkan cakupan sampling jaringan aslinya.

Snapshot parsial menyebutkan setiap kolektor yang hilang beserta alasannya. Peer yang tidak tersedia mempertahankan observasi terakhirnya sendiri dengan sebuah peringatan. Mengganti host akan menghapus pembacaan sebelumnya. Snapshot yang berusia lebih dari 15 detik ditandai sebagai usang. Jam jarak jauh yang lebih cepat lebih dari 15 detik dilaporkan secara terpisah. CLI dan agen dapat memperoleh snapshot yang sama dengan `omnitron --json system --node <id>`.

### Pembuat Dasbor {#dashboard-builder}

Buka `/dashboard-builder`, pilih dasbor, lalu pilih **Edit layout**. **Add panel** memungkinkan Anda memilih jumlah aplikasi dan total sumber daya, riwayat CPU atau memori yang disimpan, kegagalan dan restart, runtime controller, atau peringatan yang sedang aktif. Tetapkan judul, lebar, dan nama aplikasi persis yang bersifat opsional. Panel aplikasi mengikuti proyek dan stack yang dipilih. Panel controller mengidentifikasi cakupannya secara eksplisit.

Gunakan opsi panel untuk mengeditnya, memindahkannya lebih awal atau lebih akhir (termasuk pemindahan langsung lewat papan ketik dengan perlindungan konflik terhadap pengeditan tata letak secara bersamaan), atau menghapusnya. Tindakan ini dapat dijalankan melalui papan ketik. Kartu akan menyusun ulang menjadi satu kolom pada layar sempit. Tindakan **Data** pada grafik membuka observasi persis di balik grafik tersebut. Grafik historis menggunakan sampel yang disimpan beserta stempel waktu aslinya. Sampel yang hilang akan menyisakan celah. Sumber yang tidak tersedia atau izin yang kurang akan muncul pada panel yang terdampak. Permintaan peringatan yang gagal tidak dapat berubah menjadi hitungan nol.

Saat **Live** dijeda, memilih sumber data atau jendela riwayat lain akan membacanya satu kali. **Refresh** meminta observasi baru.

**Dashboard options → Settings** mengubah nama, interval refresh, dan jendela riwayat. **New dashboard** memulai papan kosong. **Duplicate** membuat tata letak yang independen. **Export layout** dan **Import layout** mentransfer JSON berversi antar peramban. Proses impor memvalidasi tata letak dan membuat dasbor terpisah. Editan tata letak disimpan di peramban ini. Jika penyimpanan menolak penulisan, ekspor tata letak sesi sebelum menutupnya. Dokumen tersebut berisi definisi panel dan filter. Pengukuran dan izin berasal dari Console penerima.

### Pengaturan {#settings}

`/settings` menggunakan empat tab Prism untuk akun yang sedang masuk dan preferensi peringatan lokal peramban:

- **General** — menampilkan profil akun saat ini (nama pengguna, nama tampilan, peran, ID pengguna) bersama kartu **Backend runtime** (`BackendRuntimeCard`).
- **Security** — pengubahan kata sandi mandiri yang divalidasi di sisi klien dengan `consolePasswordError` sebelum memanggil `OmnitronAuth.changePassword`.
- **Sessions** — mencantumkan sesi aktif dari `OmnitronAuth.getActiveSessions`, menandai sesi `current`, mencabut masing-masing sesi selain sesi saat ini melalui `OmnitronAuth.signOut`, dan menyediakan **Revoke All Others** ketika lebih dari satu sesi lain aktif.
- **Notifications** — sakelar lokal peramban (`localStorage`) untuk notifikasi desktop (meminta izin `Notification` peramban saat diaktifkan), peringatan suara, dan ambang batas tingkat keparahan minimum (`ALERT_SEVERITIES`: `info`, `warning`, `critical`).

Pilihan tema (**Light**, **Dark**, **Use system theme**) berada di menu **Account** pada header, bukan sebagai tab Pengaturan terpisah.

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

Token akses disimpan di `sessionStorage` di bawah kunci `omnitron_token` (melalui `SessionTokenStorage` milik Prism). Proses keluar menghapusnya dan memanggil `OmnitronAuth.signOut({ sessionId })`. Metode `signIn`, `validateToken`, `validateSession`, `refreshSession`, dan `signOut` mendeklarasikan akses transport anonim. ID sesi tetap merupakan kredensial bearer; proses keluar terautentikasi juga memeriksa kepemilikan.

## RBAC di UI {#rbac-in-the-ui}

Aplikasi web menggunakan tiga peran manusia dari daemon (`viewer`, `operator`, `admin`) melalui `OmnitronAccess.describe()`. Responsnya dibangun dari dekorator RPC aktif dan aturan otorisasi. Tidak ada matriks peran yang dikelola secara independen di peramban.

| Permukaan | Perilaku |
| --- | --- |
| Navigasi dan halaman terproteksi | Hanya ditampilkan jika metode baca pendukungnya diberikan (`/audit` memerlukan `OmnitronAudit.available` dan `OmnitronAudit.list`; `/pipelines` proyek memerlukan `OmnitronPipelines.listWorkspace`; `/backups` memerlukan salah satu izin baca `OmnitronBackups`) |
| Kontrol mutasi dan dialog | Disembunyikan jika kapabilitas RPC terkait tidak ada |
| Access | Menampilkan pemberian metode akun saat ini; kontrol akun administrator memerlukan izinnya sendiri |
| Ruang kerja SSH | Khusus administrator, dengan pemeriksaan sesi langsung dan kepemilikan pada setiap operasi |
| Pengaturan | Preferensi akun/sesi saat ini dan perubahan kata sandi |

`useAccess()` dan `Can` mengonsumsi kapabilitas `service.method` bertipe; `AccessBoundary` menggunakan entri autentikasi khusus penjaga milik Prism. Verifikasi yang hilang atau gagal tidak memberikan izin apa pun. Daemon memberlakukan setiap permintaan secara independen. Lihat [Akses Console](./access.md) untuk batasan dan titik ekstensi.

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

Saluran divalidasi terhadap `ALL_EVENT_CHANNELS` (`'app.*'`, `'metrics.*'`, `'alert.*'`, `'*'`, dll. — nama yang tidak dikenal mengembalikan `400 Bad Request`), dan `unsubscribe()` tidak menerima argumen karena ia melepaskan langganan peer pemanggil. Console menggunakan dua transport untuk satu API Netron. Panggilan bertipe seperti `OmnitronLogs.queryLogs` dan `OmnitronNodes.getKernelRollout` menggunakan transport HTTP di bawah `/netron/` (membedakan pemutusan transport yang ambigu dari kegagalan yang terkonfirmasi dengan `isLostRpcAcknowledgement` dari `@omnitron-dev/omnitron/dto/services`). Event push menggunakan transport WebSocket di `/ws`. Peramban mengautentikasi peer Netron miliknya dan berlangganan melalui `OmnitronEvents`.

Aplikasi web berlangganan melalui satu `DaemonWsClient` (`src/netron/ws-client.ts`) yang memasok penyimpanan real-time bersama. Bilah status memegang langganan di seluruh Console yang terautentikasi, termasuk akses langsung ke Access, Files, atau Terminal. Langganan halaman berbagi koneksi yang sama; meninggalkan suatu halaman tidak memutus koneksi bilah status.

**Live** berarti autentikasi dan langganan event keduanya telah berhasil. **Polling** berarti push tidak tersedia dan polling terbatas memasok pembaruan. Melepaskan konsumen terakhir langsung mereset status koneksi; halaman yang sebelumnya terhubung tidak dapat meninggalkan indikator Live yang usang. Keluar dari sesi dan sesi yang dicabut akan menutup langganannya. Aturan ini berlaku untuk setiap peran yang berwenang.

## Mode build / jalankan {#build--run-modes}

### Mode pengembangan {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

Klien RPC menggunakan `baseUrl` relatif, sehingga server pengembangan Vite memproksikan daemon untuk klien tersebut (lihat `vite.config.ts`): `/netron/*` → `http://localhost:9801` (HTTP daemon) dan `/ws` → transport WebSocket Netron milik daemon di `:9802`. Daemon harus sudah berjalan (`omnitron up`).

Server pengembangan sengaja berada di `9810`, di luar rentang `9800`–`9803`. Sebelumnya server ini meminta `9802` — port WebSocket daemon — sehingga tidak dapat dimulai saat daemon yang menjadi tujuannya sedang berjalan, dan proksi `/ws` miliknya sendiri mengarah balik ke dirinya sendiri. Masuklah dengan akun yang sama yang Anda gunakan pada build produksi — migrasi `001_initial_schema` melakukan seeding satu pengguna `admin` dengan kata sandi `admin` saat daemon pertama kali dijalankan, dan kata sandi tersebut harus diubah melalui Settings → Security sebelum diekspos ke luar. Startup Console akan kembali ke loopback selama kredensial bawaan ini masih digunakan. Sebuah master menolak pendaftaran TCP/HTTP/WebSocket publik sampai pemeriksaan kredensial mengonfirmasi bahwa seed tersebut tidak lagi diterima; pemeriksaan yang tidak tersedia juga menolak publikasi.

### Build produksi {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Bundel yang telah dikompilasi ditempatkan di `webapp/dist/`. Bundel ini **tidak** disajikan langsung oleh daemon — `omnitron webapp start` menjalankan kontainer `omnitron-nginx` yang me-mount `dist/`, menyajikannya pada `:9800`, dan melakukan reverse-proxy `/netron/*` ke listener HTTP daemon (`:9801`) serta `/ws` ke transport WebSocket-nya (`:9802`).

Kontainer nginx yang berjalan dapat membaca direktori ini secara langsung. Untuk validasi saat Console sedang melayani lalu lintas, gunakan [build terisolasi](#publishing-console-updates) dari root repositori Omni. Direktori output harus baru.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Aktifkan backend dan frontend secara bersamaan ketika suatu perubahan menambahkan layanan RPC. `OmnitronAccess` dan `OmnitronTerminal` didaftarkan selama startup master; menyalin aset peramban tidak dapat mengaktifkannya. Rencanakan restart daemon di sekitar beban kerja yang diawasi, verifikasi layanan baru melalui CLI, lalu alihkan aset yang disajikan. Pertahankan frontend sebelumnya agar tetap tersedia untuk rollback.

Sebelum melakukan restart, catat status setiap aplikasi dan status proses anaknya, bukan hanya jumlah total yang online. Periksa bahwa executable native masih ada, grafik dependensi yang terpasang mengarah ke instans Titan yang dimaksud, dan pemeriksaan runtime imutabel lolos. Proses yang berjalan lama dapat tetap terlihat sehat meskipun dependensinya di disk sudah tidak kompatibel dengan startup baru.

Pertahankan backend, frontend, konfigurasi, snapshot basis data yang konsisten, lockfile, dan artefak dependensi aktual sebelumnya. Revisi sumber atau manifes hash saja tidak dapat merekonstruksi runtime tertaut pengembangan yang tidak diarsipkan. Jangan mengganti hash integritas lama milik suatu eksperimen untuk memasukkan dependensi baru; daftarkan kelanjutan yang terpisah dan pertahankan hasil sebelumnya.

Setelah aktivasi, verifikasi izin efektif dengan `omnitron access show`, bandingkan setiap proses yang sebelumnya berjalan dengan baseline, dan periksa kesehatan aplikasi selain status prosesnya. Uji tampilan admin, operator, dan viewer, pencabutan sesi, serta koneksi SSH yang diverifikasi secara independen. Pastikan perubahan kepercayaan dan event siklus hidup terminal muncul di Audit. Hapus akun uji sementara dan tutup shell pengujian setelah verifikasi selesai.

### Buka aplikasi web {#open-the-webapp}

| Perintah | Efek |
| ------- | ------ |
| `omnitron webapp build` | Mengompilasi bundel (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Memulai kontainer `omnitron-nginx` yang menyajikan aset statis + gateway (`-f`/`--force` membuatnya ulang) |
| `omnitron webapp stop` | Menghentikan dan menghapus kontainer nginx |
| `omnitron webapp status` | Melaporkan apakah kontainer console berjalan / sehat |
| `omnitron webapp open` | Membuka aplikasi web yang sedang berjalan di peramban sistem (memulainya terlebih dahulu jika berhenti) |

Semua perintah siklus hidup Console mendukung `--json` dengan satu hasil terstruktur tanpa prosa progres. Tindak lanjut yang gagal setelah startup berhasil dilaporkan sebagai `outcome: "applied"`, alih-alih menyiratkan bahwa Console telah dihentikan kembali. Gunakan `omnitron --json webapp status` untuk memeriksa status kontainer yang teramati; lihat [Output CLI dan hasil siklus hidup](./cli.md#webapp-console-ui).

## Pengalih proyek {#project-switcher}

Header menampilkan ruang kerja yang ditunjukkan oleh URL saat ini. Gunakan menu ruang kerja untuk mengunjungi kembali sebuah proyek. Membuka tautan ke proyek lain akan mengarahkan Anda ke pemilik sumber daya tersebut, meskipun di tab baru. Tombol Kembali (Back) pada browser mengembalikan Anda ke alamat sebelumnya beserta filter stack-nya.

## Data kosong dan tidak tersedia {#empty--error-states}

Inventaris yang selesai dengan nol entri akan menampilkan status kosong (empty state). Kegagalan pembacaan awal menampilkan pesan galatnya beserta tindakan coba lagi. Ketika pembaruan gagal setelah sebelumnya berhasil, halaman yang mempertahankan observasi terakhir akan menandainya sebagai kedaluwarsa (stale). Penolakan akses menghapus pembacaan yang dilindungi di tampilan yang terdampak. Respons yang datang terlambat dari tampilan sebelumnya tidak dapat mengisinya kembali. Periksa ruang kerja saat ini dan izin yang dimiliki sebelum mencoba lagi.

## Karakteristik performa {#performance-characteristics}

- **Pemisahan kode (code-splitting)** — setiap halaman dimuat dengan `React.lazy`.
- **HMR** — Vite + SWC; instan di mode pengembangan.
- **Polling + push** — halaman melakukan polling ke daemon pada interval tertentu dan store realtime `zustand` bersama menerapkan peristiwa yang didorong (pushed events); tanpa lapisan cache TanStack/React Query. `usePolledResource` dan `usePollingEffect` mengikat polling di `useLayoutEffect` (memperbarui ref callback hanya setelah render yang sudah di-commit) sehingga React `<Suspense>` memutus timer dan menjeda pembacaan latar belakang saat tampilan sedang ditangguhkan atau disembunyikan, dan pembaca inventaris yang terpasang tetap tersedia selama polling fase tata letak.
- **WebSocket** untuk subscriber `OmnitronEvents` — satu soket `DaemonWsClient` per tab.

## Menambahkan halaman baru {#adding-a-new-page}

1. Tempatkan halaman di bawah `src/pages/` dan daftarkan rute lazy-nya di `src/routes/index.tsx`.
2. Deklarasikan cakupan sistem atau proyek halaman tersebut, izin RPC yang diperlukan, serta dukungan filter stack di `src/routes/navigation.tsx`. Bilah sisi (sidebar), palet perintah (command palette), dan pelindung rute membaca definisi yang sama. Gunakan pembangun URL ruang kerja bersama untuk tautan ke sumber daya.
3. Lakukan pembacaan melalui layanan Netron bertipe di `src/netron/client.ts`. Gunakan kembali inventaris bersama untuk data proyek dan `usePolledResource` untuk pembacaan yang diperbarui secara independen.
4. Uji akses masuk langsung, perubahan ruang kerja, serta peran dengan hak paling minimal yang dapat menggunakan halaman tersebut.

## Anti-pola {#anti-patterns}

- **Menyimpan rahasia di `localStorage`.** Gunakan hanya untuk token autentikasi; untuk rahasia yang sebenarnya, `OmnitronSecrets` milik daemon adalah tempat yang tepat.
- **Melakukan polling alih-alih berlangganan (subscribing).** Ketika `OmnitronEvents` sudah memancarkan perubahan tersebut, gunakanlah — ini menghemat banyak roundtrip RPC pada daemon.
- **Melewati `AuthGuard`.** Setiap rute yang dilindungi harus berada di bawah pembungkus `<AuthGuard>`; pemeriksaan autentikasi ad-hoc per halaman cenderung menyimpang.
- **Memanggil daemon secara langsung dengan `fetch`.** Gunakan proxy layanan bertipe dari `src/netron/client.ts` — proxy tersebut membawa bearer token dan memberi Anda tipe end-to-end dari DTO daemon.

## Administrasi SSH dan peran {#ssh-and-role-administration}

[Ruang kerja SSH](./terminal.md) menyediakan tab terminal independen, tampilan terpisah (split view), pencarian, peninjauan tempel (paste review), dan siklus hidup CLI/backend bersama melalui Xec. Ruang kerja ini dimuat secara lazy dan tetap terpasang di seluruh navigasi setelah penggunaan pertama.

[Akses](./access.md) menampilkan kebijakan daemon yang sedang berjalan kepada setiap peran manusia. Administrator dapat membuat akun, mengubah peran, dan mencabut sesi. Perubahan akun dan baris auditnya di-commit secara bersamaan; kueri direktori akun tidak pernah mengembalikan hash kata sandi atau rahasia faktor kedua.

## Navigasi ringkas dan pengguliran {#compact-navigation-and-scrolling}

Halaman Console menggunakan satu jejak breadcrumb tunggal untuk lokasi dan navigasi. Heading level satu tersembunyi dan judul tab browser mempertahankan nama halaman untuk aksesibilitas. Breadcrumb induk menggunakan perutean sisi klien, sehingga menavigasi antarbagian akan mempertahankan ruang kerja yang terpasang beserta sesi SSH-nya. Tindakan halaman tetap berada di samping jejak breadcrumb; heading konten tetap mengidentifikasi kartu dan subbagian.

Item bilah sisi yang aktif mengidentifikasi bagian yang memiliki sumber daya yang sedang dibuka. Breadcrumb induk menautkan ke inventaris yang dapat dibaca oleh operator. Tombol Kembali pada browser memulihkan halaman perujuk beserta ruang kerja dan filter aslinya.

Shell aplikasi menempati viewport yang tersedia. Header, navigasi, dan bilah statusnya tetap berada di dalam jendela, sementara halaman biasa menggulir di wilayah utama. Panel SSH dan kanvas topologi mengelola pengguliran internalnya sendiri. Bilah status secara bertahap menyembunyikan detail sekunder pada layar sempit sambil tetap mempertahankan informasi koneksi dan kesehatan aplikasi. Token tema Prism menyediakan warna latar belakang terminal, teks, kursor, dan seleksi.


### Umpan balik untuk operasi {#feedback-for-operations}

Pekerjaan yang dipicu oleh pengguna langsung merespons di titik tindakannya. `OperationStatus` bersama milik Console menampilkan nama operasi, konteks yang relevan, dan waktu tunggu yang telah berlalu; tombol pemuatan MUI mencegah pengiriman berulang. Setelah sepuluh detik, status secara eksplisit menyatakan bahwa sistem masih menunggu konfirmasi. Ini adalah indikator menunggu, bukan estimasi progres. Pembaca layar menerima status operasi tanpa pembaruan lisan setiap detik; preferensi pengurangan gerakan (reduced-motion) dihormati.

Koneksi/penutupan SSH, pembukaan dan penyimpanan berkas, kontrol transfer, perubahan akun dan peran, impor stack, pembacaan/rencana/perubahan topologi, penyimpanan definisi otomatisasi, pembersihan rilis, dan penyegaran node manual menggunakan umpan balik ini. Galat tetap berada di dialog atau ruang kerja tempat operasi tersebut diminta. Mutasi tidak dicoba ulang secara otomatis. Batas waktu permintaan (request timeout) tidak boleh digambarkan sebagai bukti bahwa operasi jarak jauh gagal atau dibatalkan.

Selama penyegaran latar belakang, tampilan berotorisasi saat ini dapat mempertahankan pembacaan terakhir yang berhasil. Penyegaran eksplisit menampilkan status menunggunya sendiri. Transfer menyimpan progres byte/berkas dari daemon; unggahan yang menunggu publikasi tidak berarti telah selesai hanya karena seluruh byte telah dikirimkan.

Kontrak desain untuk setiap tindakan baru adalah sama: pengakuan langsung, status menunggu yang jujur, hasil yang terkonfirmasi atau kegagalan yang dapat ditindaklanjuti, serta detail sesuai permintaan. Pertahankan umpan balik utama di samping kontrol pemicu; hindari banner dan dialog ganda. Penyelesaian yang tidak diketahui merupakan status tersendiri, bukan keberhasilan atau persentase yang dibuat-buat. Fokus papan ketik dan pengumuman status yang aksesibel merupakan bagian dari tindakan, bukan mode interaksi tambahan.

CLI dan agen harus menerima kategori hasil dan ID diagnostik yang sama dengan Console. Dalam HTTP RPC, kode galat numerik yang stabil membedakan akses ditolak (403), kehilangan identitas (401), konflik (409), dan otoritas tidak tersedia (503). Baik spinner maupun string galat berbahasa Inggris bukanlah kontrak otomatisasi.

### Membaca peristiwa log yang diperluas {#reading-an-expanded-log-event}

Peristiwa yang diperluas melanjutkan baris yang dipilih pada satu permukaan, dengan aksen level yang sempit dan konteks yang sejajar serta dipisahkan oleh pembatas tipis. Pesan multibaris mempertahankan pemisah baris dan token yang panjang akan dibungkus di dalam viewport. Pada jendela yang sempit, pesan berpindah ke bawah waktu, aplikasi, dan levelnya, serta bidang metadata ditumpuk.

**Enter** atau **Space** pada baris akan memperluasnya. **Escape** menciutkan peristiwa dan mengembalikan fokus ke tombol pembuka. Bidang aplikasi, waktu peristiwa dan penangkapan, aliran sumber, trace, serta label tetap dapat dibaca tanpa membuka kartu JSON. **Raw event** menampilkan rekaman asli yang lengkap, termasuk urutan penangkapan dan metadata penerimaan. **Copy JSON** menyalin rekaman tersebut dan melaporkan kegagalan papan klip dengan fallback teks yang dapat dipilih.

### Tabel, filter, dan hamparan {#tables-filters-and-overlays}

`Table` dan `AdminDataTable` bersama dari Prism membatasi pengguliran horizontal di dalam `TableViewport`. Fokuskan wilayah tabel bernama untuk menggulir dengan papan ketik; baris dengan `onRowClick` juga menerima Enter dan Space tanpa mencegat tautan atau tombol bersarang. Paginasi tetap berada di luar baris yang digulir dan menata ulang dirinya saat wadahnya sempit. `maxHeight` membatasi baris, bukan paginasi. Console memberi tabel operasional yang lebar lebar minimum yang dapat dibaca alih-alih memadatkan kolomnya ke dalam jendela.

Audit adalah riwayat tindakan control-plane khusus administrator di seluruh proyek; pemilih ruang kerja tidak mempersempitnya. Filter sumber daya, tindakan, dan aktor bersifat eksplisit. Setiap baris menampilkan stempel waktu ringkas, tindakan, hasil, dan aktor. Perluas dengan klik, Enter, atau Space untuk membaca waktu persis, sumber daya, asal, dan detail terstruktur melalui perender bidang yang sama dengan log aplikasi. Escape menciutkan detail tersebut. Pengidentifikasi yang panjang dibungkus di dalam baris.

Lencana aktor mempertahankan pembedaan antara **Local client** (`omnitron-local`, CLI atau MCP yang diterima melalui soket Unix privat), **System** (tindakan daemon itu sendiri), **Service** (principal control-plane lain), dan **User** (akun Console). Identitas lengkap yang tersimpan tetap tersedia di bagian detail; lencana tidak mengarang nama pengguna atau menggabungkan principal yang berbeda.

**Load older** membekukan halaman yang terlihat dan mengikuti ID entri terakhir. Server mengurutkan kesamaan stempel waktu berdasarkan ID dan membandingkan stempel waktu di dalam PostgreSQL, sehingga presisi stempel waktu JavaScript yang lebih rendah tidak dapat melewatkan rekaman. **Resume** atau **Refresh** kembali ke halaman terbaru. Kursor yang dihapus memerlukan penyegaran; riwayat yang tidak tersedia tidak direpresentasikan sebagai jejak yang kosong namun sehat. Detail terstruktur dibatasi ukurannya dan kredensial disunting (redacted) baik saat penulisan maupun pembacaan, termasuk array bersarang dari rekaman lama. Placeholder `[object]` historis tidak dapat memulihkan informasi yang tidak pernah disimpan.

Akses menggunakan menu tindakan akun yang ringkas, referensi peran yang dapat diciutkan, dan pencarian izin yang dapat dikosongkan dengan status tidak cocok yang eksplisit. Izin terus berasal dari daemon; penataan ulang visual tidak mengubah kebijakan.

Formulir dan menu mewarisi override MUI milik Prism. Dialog mengisi viewport kecil menggunakan `100dvh`; kontennya menggulir sementara tombol tindakan tetap dapat dijangkau. Label menu yang panjang dibungkus, pasangan formulir ditumpuk pada jendela kecil, dan tindakan akun sekunder mengembalikan fokus papan ketik ke pemicunya saat ditutup. Buka dialog konfirmasi untuk meninjau operasi; sekadar membuka menu atau formulir tidak mengeksekusinya.

Pemilihan ruang kerja menggunakan menu MUI dan jarak Prism yang sama seperti tindakan baris, kontrol Select, dan menu konteks. Grup menu memiliki jarak pembatas yang simetris, dan menu menggulir di dalam viewport sebagai satu wilayah papan ketik tunggal. Tombol panah berpindah antar-item; Home/End menjangkau ujung-ujungnya. **Add project** membuka formulir pendaftaran yang ada dan hanya ditawarkan dengan `OmnitronProject.addProject`; membuka formulir tidak mendaftarkan apa pun.

Jalankan seluruh pengujian Console dengan `pnpm --dir apps/omnitron/webapp test`. Perintah ini mencakup pengujian `test/webapp` maupun `webapp/src` yang ditempatkan bersama menggunakan alias yang sama dengan suite paket, termasuk titik koneksi node topologi yang sebenarnya.

Console meneruskan `omnitronTheme` bersama dari Prism ke `PrismProvider`. Tema tersebut menyediakan permukaan terang dan gelap, geometri komponen, serta status interaksi.

## Ruang kerja otomatisasi {#automation-workspace}

Administrator menggunakan **Pipelines** untuk menyunting dependensi tugas, memilih target eksekusi, dan meninjau definisi yang tepat sebelum memulai eksekusi. Buka eksekusi yang tercatat untuk memeriksa langkah-langkah dan keluarannya. [Eksekusi dan pemulihan pipeline](./automation.md)

**Flows** menghubungkan sumber, keputusan, dan keluaran. Administrator dapat menguji sampel peristiwa dan memeriksa efek yang diusulkan sebelum mengaktifkan graf di ruang kerja yang dipilih. [Membangun alur peristiwa](./flows.md)

**Agent Studio** menghubungkan operator ke sebuah tim melalui konektor langganan lokal. Di ruang kerja sistem, sebuah wawancara dapat merekomendasikan pemula proyek (project starter). Di ruang kerja proyek, percakapan dimiliki oleh proyek tersebut dan dapat dibatasi pada satu stack. Draf, lampiran, dan pengiriman tertunda tetap terisolasi pada percakapan aslinya, serta ID target kueri duplikat ditolak. Operator meninjau proposal tersebut. Pembuatan berkas dan deployment menggunakan izin serta proses peninjauan dari masing-masing layanannya. [Coba Agent Studio](./studio.md#try-agent-studio)

## Konfigurasi watch {#watch-configuration}

Mengaktifkan kembali watch akan menggunakan konfigurasi boot atau muat ulang terakhir yang diterima daemon, termasuk konfigurasi yang dipilih dari proyek terdaftar. Proses ini tidak mencari ulang konfigurasi yang tidak terkait dari direktori kerja pemanggil. Build watcher untuk aplikasi terdaftar muncul dalam status watch yang sama dengan file watcher klasik.

Pembacaan definisi, build awal, dan pembangunan ulang watch menyelesaikan label sumber compiler serta diagnostik secara relatif terhadap entri sumber. Proses tersebut tidak bergantung pada direktori kerja proses pengontrol. Sumber paket workspace dikompilasi dengan kebijakan resolusi yang sama; paket terinstal tetap mempertahankan identitas dependensi runtime-nya.


## Workspace berkas {#file-workspace}

[Berkas](./files.md) menyediakan dua lokasi node bertab yang independen, penyuntingan teks dengan pemeriksaan versi, dan penyalinan lintas node yang tahan lama. Tab Prism dan viewport tabel berbagi shell Console; CodeMirror hanya dimuat saat dokumen dibuka. Jendela sempit mempertahankan kedua panel di balik sakelar A/B. Ekspor bawaan adalah `/`, dibatasi oleh otorisasi administrator dan akun OS daemon; konfigurasi node dapat membatasi root, menjadikannya hanya-baca, atau menonaktifkan akses. Memilih satu direktori akan menampilkan mode berkas arsip dan kemas-dan-pulihkan (pack-and-restore) secara eksplisit, dengan format yang diperiksa pada node yang dipilih. Progres transfer membedakan antara snapshot, pengodean, byte jaringan, pemulihan, dan publikasi yang tidak lengkap; kegagalan pembersihan tetap menyediakan tindakan coba ulang khusus.


## Kontrak API bersama {#shared-api-contracts}

Console dan CLI berbagi kontrak wire yang diekspor oleh `@omnitron-dev/omnitron/dto/services`. Cakupan cadangan, kueri audit, kesehatan node, progres rollout, dan progres build rilis dideklarasikan di lapisan DTO bersama; implementasi daemon menggunakan definisi yang sama. Ekspor tipe layanan yang ada tetap tersedia untuk kompatibilitas. Pemeriksaan tipe Console tidak memuat implementasi daemon, basis data, atau layanan, dan uji regresi grafik compiler menegakkan batasan tersebut.

## Memublikasikan pembaruan Console {#publishing-console-updates}

Dari checkout sumber, `pnpm --filter @omnitron/console build` melakukan pemeriksaan tipe dan build ke dalam direktori sementara sebelum memublikasikan. `omnitron webapp build` menggunakan jalur yang sama. Perintah ini tidak pernah membiarkan Vite mengosongkan direktori yang sedang disajikan oleh nginx.

Aset yang telah di-hash dimasukkan sebelum HTML baru digantikan secara atomik, sementara direktori yang di-mount tetap di tempatnya. URL yang sudah ada tidak dapat mengubah byte-nya. Publisher menyimpan setidaknya tiga generasi dan masa tenggang tujuh hari; pembersihan hanya menghapus berkas yang tercatat di buku besar publikasinya yang byte-nya tidak berubah. Proses ini tidak pernah memangkas berkas yang tidak terkait. Buku besar dan kunci penulis eksklusif berada di samping `dist`, di luar root web. Publisher yang dimatikan paksa akan meninggalkan kunci beserta PID-nya untuk diperiksa; pastikan proses tersebut sudah berhenti sebelum menghapusnya.

Runtime freezer menolak paket yang berisi direktori `webapp` tanpa `webapp/dist/index.html`. Sertakan Console prabangun yang lengkap sebelum melakukan pembekuan; paket yang memang dirancang headless sepenuhnya menghilangkan `webapp`. Jangan pernah mengubah runtime yang telah disegel untuk menambahkan aset yang hilang: siapkan artefak lengkap, verifikasi, lalu aktifkan melalui alur kerja [serah terima backend](./backend-handoff.md) dan rekonsiliasikan kontainer Console dengan `omnitron webapp start`.

Hanya respons aset yang berhasil yang di-cache: URL dengan hash konten bersifat imutabel; aset tanpa hash memerlukan validasi ulang setelah satu jam. Respons yang gagal, termasuk chunk yang hilang (404), menggunakan `Cache-Control: no-store`. Hal ini mencegah berkas yang hilang sementara membuat browser tetap berada di rute yang gagal setelah pemulihan. Browser yang menyimpan cache kegagalan tersebut dari versi lama mungkin memerlukan muat ulang paksa (hard reload).

Tab yang terbuka mempertahankan build yang telah dimuatnya. Console membandingkan ID build-nya dengan versi di `/console-version.json` menggunakan [pemantau pembaruan Prism](../frontend/prism/components.md#update-notices). Dua pemberitahuan menawarkan **Muat ulang** karena alasan yang berbeda.

- **Pembaruan Console tersedia.** Server melaporkan ID build yang berbeda.
- **Halaman ini tidak dapat dimuat.** Sumber daya gagal dimuat. Periksa koneksi sebelum mengasumsikan bahwa build baru telah tersedia.

Rute yang gagal membiarkan editor dan terminal yang terbuka tetap terpasang. Simpan draf Anda dan periksa operasi yang tertunda sebelum memilih **Muat ulang**. Penjaga perubahan yang belum disimpan pada editor berkas juga berlaku untuk muat ulang eksplisit. Console tidak secara otomatis menyegarkan halaman atau mengulang perintah.

Dari root sumber Omni, gunakan `pnpm exec xec build-console --out-dir` dengan tujuan baru untuk memeriksa, mem-bundle, dan memberi stempel pada kandidat. Untuk memublikasikan dari checkout yang telah ditinjau, jalankan perintah berikut. Perintah ini akan membangun kembali dan memperbarui `webapp/dist` milik checkout tersebut.

```bash
pnpm exec xec build-console
```

Simpan checkout yang telah ditinjau sebelumnya, kunci, dan aset untuk pemulihan. Pembaruan khusus Console tidak memulai ulang daemon, aplikasi, atau worker eksperimen. Memperbarui kode backend tetap menjadi [operasi pemeliharaan daemon](./daemon.md#updating-a-source-runtime) yang terpisah.

Console mengonfigurasi mesin bagan (chart engine) yang digunakan oleh Prism dengan renderer garis/area dan batang, legenda, interaksi papan ketik, bilah alat, ekspor, dan anotasi. Konsumen Prism lainnya tetap menggunakan mesin bawaannya. Tambahkan impor bagan lebih lanjut di `src/charts.ts` milik Console saat memperkenalkan jenis bagan lain. Chunk MUI/Emotion mempertahankan urutan inisialisasi sumber; uji aplikasi hasil build di browser setelah mengubah aturan chunking, bukan hanya mengandalkan kode keluar bundler yang berhasil.

Rangkaian uji regresi publisher mencakup penggantian HTML yang terinterupsi, aset tab terbuka yang sudah ada, konflik URL imutabel, dan retensi terbatas. Jalankan rangkaian uji tersebut dengan `pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Cakupan historis dalam diagnostik node {#historical-coverage-in-node-diagnostics}

Pembacaan replikasi memisahkan antrean saat ini yang sehat dari cakupan sebelum adanya tanda terima tahan lama (durable receipts). Perluas **Riwayat sebelum tanda terima · cakupan dan celah** untuk setiap rentang sumber yang diaudit, baris yang diperiksa/diharapkan, rekaman yang ada dan yang dipulihkan, waktu verifikasi, presisi yang dipertahankan, serta riwayat sebelumnya yang tidak tersedia. Informasi ini menggunakan bukti yang sama seperti `omnitron node check`; lihat [prosedur pemulihan](./cluster.md#history-before-delivery-receipts).

Saat pemulihan yang telah ditinjau menutup celah yang diketahui, bagian rincian tersebut menampilkan penjelasannya, waktu verifikasi, dan sumber bukti terpisah. Audit asli tetap tersedia; tidak ada peringatan yang belum terselesaikan yang dihapus hanya karena pembacaan antrean saat ini berhasil.


### Tail log langsung dan riwayat lengkap {#live-log-tail-and-complete-history}

Kartu aplikasi dimulai dengan hingga 200 entri log. Dengan kursor, live tail melakukan polling pada interval dua detik dengan jendela terbatas hingga 50 peristiwa yang cocok per polling dan menyimpan hingga 2.000 baris di browser. Jendela yang penuh ditandai secara eksplisit: lonjakan peristiwa (burst) dapat melebihi apa yang ditampilkan oleh tail. Gunakan rentang waktu historis dan paginasi untuk melihat rekaman basis data tersimpan secara lengkap, termasuk peristiwa yang datang terlambat dengan stempel waktu sumber yang lebih awal. Indikator pengakuan capture/journal dan basis data menggambarkan penyimpanan tahan lama secara terpisah dari tampilan terbatas ini. Indikator ingesti yang sehat bukanlah klaim bahwa setiap baris yang tersimpan sedang tampil di layar.


### Rilis dan deployment saat ini {#releases-and-current-deployments}

Tampilan **Status deployment** pada Rilis dan detail stack menggabungkan inventaris proyek yang ada dengan riwayat deployment. Tampilan ini menunjukkan jumlah aktual aplikasi yang berjalan/terkonfigurasi serta keterjangkauan node untuk setiap stack. Deployment terakhir yang tercatat diberi tanggal dan ditautkan secara terpisah. Jumlah artefak yang tersimpan pada pengontrol menggunakan filter proyek yang dipilih. Membangun artefak tidak memulai stack. Administrator dapat membuka **Rilis → Pangkas** untuk meninjau pemangkasan cakupan proyek atau seluruh sistem (dengan melindungi pilihan stack yang aktif) dan mengonfirmasi penghapusan menggunakan digest `review` SHA-256 yang telah ditinjau dari pratinjau tersebut.

**Riwayat: uji** adalah label historis yang netral. **Git: tidak ada branch remote** menggambarkan observasi kontrol sumber pada waktu build, bukan deployment lokal. Proses yang tidak membuktikan rilisnya saat ini akan menampilkan **Rilis saat ini tidak dilaporkan**. Pembacaan yang gagal dan node yang tidak dapat dijangkau tetap berstatus tidak diketahui. Penyegaran inventaris menggunakan kembali store workspace bersama; mengganti proyek akan membuang respons yang terlambat dari workspace lama.

Tanda terima peluncuran terverifikasi muncul secara terpisah dari riwayat deployment, disertai cakupan per node dan alasan konkret untuk bukti yang hilang atau bertentangan. **Periksa berkas terinstal** memulai perbandingan hanya-baca secara eksplisit terhadap arsip yang disimpan. Tindakan ini menampilkan progres dan menyimpan hasilnya yang berstempel waktu secara terpisah dari identitas peluncuran: berkas terinstal yang dimodifikasi, rilis dasar yang ambigu, dan backend node yang tidak didukung tidak menjadi rilis berjalan yang terverifikasi. Titik masuk yang cocok diberi label sebagai pemeriksaan parsial, bukan integritas instalasi penuh.

`omnitron release status <project>` menggunakan model pembacaan yang sama; tambahkan `--inspect-installed` untuk perbandingan disk sesuai permintaan yang sama. Lihat [Rilis dan verifikasi](./releases.md#understand-what-is-built-and-what-is-running) untuk batasan bukti, JSON, dan kode keluar.

## Lihat juga {#see-also}

- [CLI](./cli.md) — permukaan operator yang sama dari terminal
- [Referensi layanan](./services-reference.md) — setiap RPC yang digunakan oleh webapp
- [Arsitektur](./architecture.md) — letak webapp dalam sistem
- [Prism](../frontend/prism/index.md) — menyediakan klien RPC `@omnitron-dev/prism/netron` yang digunakan webapp, serta komponen UI pilihan (sebagian besar UI menggunakan MUI)
- [netron-browser](../frontend/netron/browser.md) — transport RPC browser yang mendasari klien netron milik Prism

---
sidebar_position: 11
id: "id/omnitron/console"
slug: "/id/docs/omnitron/console"
title: "Konsol web"
description: "Temukan aplikasi yang tepat, baca status kesiapan dan metrik secara bersamaan, serta bandingkan tampilan Console dengan pemeriksaan CLI baca-saja."
locale: "id"
canonicalId: "omnitron/console"
canonicalSha256: "a61177c13680448f"
---

# Konsol web {#web-console}

Console membantu Anda menjawab dua pertanyaan yang berbeda. **Apakah proses sedang aktif?**
Periksa instans dan generasinya. **Apakah proses dapat melayani lalu lintas?** Periksa
pemeriksaan kesiapan aplikasi dan observasi terbarunya.

Pada instalasi yang Anda operasikan, jalankan `omnitron webapp status` terlebih dahulu. Saat
Console berjalan, buka URL dalam laporan tersebut lalu masuk. Pintasan
`omnitron webapp open` juga dapat memulai Console sementara jika sedang berhenti.
Gunakan perintah status untuk pemeriksaan baca-saja.

Panduan ini mengikuti [Console 0.4.39](https://github.com/omnitron-dev/omni/tree/v0.4.39/apps/omnitron/webapp).
Panduan ini menggunakan layanan Netron RPC yang sama seperti CLI. Ruang kerja yang dipilih
dan izin Anda menentukan data dan tindakan apa saja yang tersedia.

## Membaca peringatan {#read-a-warning}

Tangkapan layar menggunakan data sampel dari build pratinjau Console.
Bandingkan stack, kesiapan, dan metrik. Pilih gambar untuk membukanya dalam ukuran penuh.

<ConsoleGuide hydrate="visible" locale="id" />

1. Di **Sample → staging → Overview**, bandingkan **Process** dan **Health**
   untuk `search`. Ketujuh aplikasi aktif. Satu di antaranya melaporkan peringatan.
2. Buka **search → Overview**. Empat dari lima pemeriksaan lolos. Antrean indeks
   melaporkan 42 dokumen menunggu, dengan dokumen terlama masuk antrean 35 detik yang lalu.
3. Buka **Metrics**. Tiga permintaan mengembalikan 5xx sejak proses
   dimulai. Kartu latensi mencakup 60 detik dan grafik menampilkan lima
   menit. Anda tidak dapat menentukan waktu terjadinya galat dari total tersebut saja.
4. Gunakan **View logs** pada ikhtisar aplikasi untuk memeriksa interval
   di sekitar peringatan tersebut. Periksa apakah antrean
   berkurang sebelum mempertimbangkan restart. Jumlahnya saja tidak dapat memberi tahu
   apakah pengindeksan terhenti.

Untuk tampilan kedua dari stack yang sama, gunakan
[pembuat perintah baca-saja](./cli.md#inspect-one-stack) dengan proyek
`sample` dan stack `staging`. Jika salah satu nama berbeda dari target Anda
saat ini, alihkan ruang kerja terlebih dahulu.

### Peluncuran mana yang sedang saya baca? {#which-launch}

Pada kartu aplikasi lokal, baca **Runtime → Generation** bersama
handle pengontrol dan ID proses. Sebuah aplikasi dapat mempertahankan namanya setelah
restart. Periksa ketiga panel berikut sebelum menarik kesimpulan.

| Panel | Cakupan pembacaan | Langkah selanjutnya |
| --- | --- | --- |
| **Overview** | Status proses dan kesiapan terpisah. Laporan dari generasi yang berbeda tidak dapat memverifikasi peluncuran ini. | Baca peringatan dan kegagalan terlebih dahulu. Jika laporan kedaluwarsa atau penyegaran gagal, periksa stempel waktu sebelum mengandalkan hasil sebelumnya. |
| **Logs** | Tail mengikuti handle aplikasi lokal. Ini dapat melintasi beberapa peluncuran. | Bandingkan waktu dengan waktu peluncuran. Gunakan **Pause** untuk membaca jendela yang stabil dan **Refresh logs** untuk mengambil satu kali. |
| **Metrics** | Agregat berlaku untuk handle lokal. Riwayat CPU dan memori memerlukan izin terpisah. | Pilih **History**, lalu **Data** untuk nilai terbaru, rata-rata, dan puncak. Tanda hubung berarti tidak ada sampel saat ini. Angka nol berarti nol yang terukur. |

**View logs** memindahkan fokus ke tab Logs. Tandai URL aplikasi
dengan `?tab=logs` atau `?tab=metrics`. Teks pencarian tidak dimasukkan ke dalam URL.
Mengganti panel menghentikan pembacaan latar belakang dari panel sebelumnya.

## Cakupan ruang kerja dan stack {#workspace-and-stack-scope}

**Omnitron** menampilkan pengontrol dan proses lokalnya. **Projects** membuka registri. Pilih sebuah proyek untuk bekerja dengan stack, aplikasi, dan deployment-nya. Halaman seperti **Logs** dan **Topology** tersedia di kedua ruang kerja dan menampilkan inventaris yang sesuai.

Sebagai contoh, misalkan proyek `reports` dan `billing` sama-sama menjalankan aplikasi bernama `api` di stack `dev`. Dari **Overview** sistem, buka baris `reports/dev/api`. Tujuannya adalah `/projects/reports/apps/dev/api`. Header mengidentifikasi proyek dan **Applications** aktif di bilah sisi. Dengan akses inventaris, breadcrumb induk membuka daftar aplikasi. Tautan yang dibagikan, tab baru, dan muat ulang halaman semuanya mengidentifikasi aplikasi yang sama. Tombol Kembali peramban kembali ke ruang kerja tempat Anda berasal.

Pilih **All stacks** untuk inventaris penuh sebuah proyek. Pilih sebuah stack untuk mempersempit daftar, misalnya `/projects/reports/apps?stack=dev`. Detail stack memiliki alamatnya sendiri, seperti `/projects/reports/stacks/dev`. Sebuah rilis termasuk dalam proyek build-nya dan dapat memiliki observasi dari beberapa stack. Memilih sebuah stack mempersempit observasi tersebut dan menetapkan target deployment awal.

Lencana ruang kerja menghitung jumlah stack proyek. Footer merangkum cakupan saat ini. Pada layar sempit, header hanya menampilkan nama stack. Buka pemilih untuk membaca nama yang panjang secara lengkap.

## Penempatan tindakan yang konsisten {#consistent-action-placement}

Kontrol kartu dan baris horizontal menempatkan penghapusan di tepi awal, dengan spasi
tambahan sebelum perintah biasa. Footer kartu mengelompokkan perintah biasa tersebut
di tepi akhir, dan grup akan turun baris pada layar sempit. Kontrol yang hanya
berupa ikon mengidentifikasi tindakan dan sumber dayanya untuk teknologi bantu.

Menu luapan menggunakan komponen bersama `RowActions`: perintah biasa terlebih dahulu,
perintah destruktif di bagian akhir di balik pemisah. Navigasi papan ketik mengikuti
urutan tersebut dan Escape kembali ke pemicunya. Dialog konfirmasi menempatkan Batal
sebelum konfirmasi destruktif eksplisit. Pengurutan ulang kontrol tidak pernah menghapus
pemeriksaan peran, pembatasan kepemilikan, status nonaktif, atau langkah konfirmasi.

## Satu model papan ketik {#one-keyboard-model}

Console menggunakan tiga tingkat fokus: **Console → wilayah ruang kerja → kontrol**.
Cincin fokus yang terlihat menandai kontrol yang aktif; pemilihan berkas terpisah dari
kursor. Palet perintah menggunakan navigasi terotorisasi yang sama seperti bilah sisi.
Perintah papan ketik memanggil tindakan yang ada dan tetap mempertahankan pemeriksaan izin,
dialog konfirmasi, serta status nonaktif.

| Cakupan | Tombol | Tindakan |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Temukan halaman atau perintah yang tersedia |
| Console | Ctrl/Cmd+/ | Buka panduan papan ketik |
| Wilayah | F6 / Shift+F6 | Berpindah maju / mundur antara navigasi, alat, tabel, dan ruang kerja |
| Tampilan saat ini | `/`, R | Fokuskan pencarian yang tersedia; segarkan tampilan saat ini |
| Kontrol | Tab / Shift+Tab | Berpindah antar kontrol; panah mengoperasikan tab dan menu |
| Tabel | Up/Down, Home/End, Page Up/Down | Jelajahi baris; Enter membuka, Space memilih, Escape kembali ke viewport |
| Daftar berkas | Tab / Shift+Tab | Masuk ke panel pada daftar berkasnya; beralih A/B, termasuk pada layar sempit |
| Berkas | Escape | Beralih antara daftar berkas dan kontrolnya |
| Daftar berkas | Shift+Up/Down, Space, Ctrl/Cmd+A | Perluas pilihan, alihkan pilihan berkas, pilih entri yang dimuat |
| Berkas | Enter, Left/Right, Alt+Left/Right | Buka, direktori induk/terpilih, riwayat direktori |
| Berkas | Ctrl/Cmd+L | Sunting jalur saat ini |
| Berkas | F2, F4, F5, Delete | Ubah nama, buka/sunting, salin ke panel lain, pindahkan ke sampah |
| Log | Home | Lompat ke log terbaru yang ditampilkan |
| Topologi | 0, 1 | Sesuaikan grafik, pulihkan skala yang terbaca |

Memasuki panel berkas dengan Tab dari bilah sisi, F6, atau fokus terprogram akan mendarat pada
daftar berkasnya, sama seperti memilih baris dengan penunjuk. Tab kemudian beralih A/B.
Escape masuk ke alat panel, tempat navigasi Tab biasa tersedia; Escape
kembali ke daftar. Mengklik input atau pemilih secara sengaja mempertahankan perilaku
aslinya. F6 berpindah antar wilayah ruang kerja, tidak termasuk breadcrumb bersarang.
Tombol ini juga keluar dari input SSH; di dalam dialog editor, tombol ini memutar tab, alat,
dan dokumen dialog tersebut, bukan kontrol latar belakang. Pintasan lain dan input teks mereka tetap berada di permukaan tersebut;
Console tidak mencegat perintah yang diketik, teks komposisi, atau peristiwa tombol yang sudah ditangani.
Dialog menangguhkan perintah latar belakang. Ruang kerja Berkas atau SSH yang dipertahankan dan tersembunyi
tidak dapat menjalankan pintasan untuk halaman lain.

Palet perintah menggunakan Prism `CommandPalette`; perilaku tabel dan pencarian bersama
berasal dari Prism `TableViewport` dan `SearchInput`. Bagian Console yang baru sebaiknya menggunakan
primitif ini dan `data-keyboard-region` untuk wilayah yang bermakna. Tombol pencarian/penyegaran
yang ada dapat mengekspos `data-console-command`; ruang kerja khusus
mendaftarkan tindakan konteks dengan `useConsoleActions`, yang hanya diaktifkan saat terlihat.
Hindari memasang pendengar keydown global lainnya. Pastikan callback setiap perintah
dibagikan dengan kontrol penunjuknya, dan periksa ulang izin pada batas RPC.

## Bukti dependensi dalam topologi {#dependency-evidence-in-topology}

Topologi menggabungkan status proses/kontainer yang terukur dengan relasi yang dikonfigurasi.
`OmnitronProject.getTopology` menggunakan definisi aplikasi, resolver infrastruktur,
presedensi lingkungan, dan referensi brankas stack yang sama seperti pembuat peluncuran.
Diagnostik baca-saja menggunakan metadata bootstrap yang tertangkap dan berkas konfigurasi;
diagnostik ini tidak pernah mengimpor bootstrap aplikasi atau mengompilasi sumber aplikasi. Metadata
dipertahankan di seluruh serah terima backend. Jika tidak ada deklarasi yang tertangkap,
dependensi berkas/lingkungan tetap ditampilkan dan cakupannya ditandai tidak lengkap.
Ini mengekstrak titik akhir basis data, Redis, S3, dan layanan yang dideklarasikan beserta `dependsOn`.
Tidak diperlukan konfigurasi grafik terpisah. Layanan bersama menerima tautan dari
setiap konsumen; titik akhir eksternal adalah simpul terpisah dengan status **configured / unknown**
hingga terdapat bukti runtime yang independen.
Titik akhir loopback lokal dapat cocok dengan kontainer bersama di proyek lain pada
daemon yang sama ketika layanan dan port yang dipublikasikan mengidentifikasi tepat satu penyedia.
Alamat loopback jarak jauh tetap berada pada simpul fisiknya; kecocokan yang ambigu tetap menjadi
titik akhir yang dikonfigurasi. Tampilan sistem membatasi peringatan cakupan khusus aplikasi pada
aplikasi yang ditampilkannya, sedangkan tampilan proyek mempertahankan cakupan stack-nya.

Pilih sebuah simpul dan buka **Connections** untuk memeriksa penyedia, konsumen, dan
kunci konfigurasi yang membentuk setiap relasi. Panah menunjuk dari konsumen ke
penyedia; tautan kepemilikan bertuliskan **Provisioned for**. Tautan dependensi putus-putus menggambarkan
konfigurasi, bukan lalu lintas yang terukur. Info pengguna, jalur URL, parameter kueri, hash,
dan kredensial tidak pernah masuk ke respons topologi ini. Definisi yang hilang atau
dukungan backend yang tidak tersedia menghasilkan pesan data tidak lengkap, bukan
grafik kosong yang tampak lengkap.

Ruang kerja sistem menggabungkan aplikasi dan kontainer daemon ini dengan observasi stack
jarak jauh lintas proyek; ruang kerja proyek mempersempit inventaris tersebut. Ini bukan pelacakan paket: koneksi arbitrer
yang dibuat hanya di dalam kode aplikasi tidak disimpulkan, dan konfigurasi saat ini
mungkin berbeda dari proses yang belum dimulai ulang. Kontainer berwarna hijau
mengonfirmasi kesehatan yang dilaporkannya, bukan koneksi setiap konsumen kepadanya.

CLI mengembalikan bukti yang sama:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Jalur konsumen/penyedia menyisakan ruang untuk tautan dan menyusun ulang menjadi satu kolom pada layar
sempit. Memilih sebuah simpul menonjolkan koneksinya; inspektur juga menyediakan
representasi tekstual. Bidang kontrol muncul sekali sebagai ruang kerja sistem,
bukan sebagai proyek aplikasi kosong. Identitas paket membedakannya dari aplikasi pengguna
yang kebetulan bernama `omnitron`.

## Tumpukan teknologi {#tech-stack}

| Lapisan | Pilihan |
| ----- | ------ |
| Kerangka kerja | React 19 |
| Build | Vite 8 dengan `@vitejs/plugin-react-swc` |
| Perutean | `react-router-dom` 7 |
| Komponen UI | `@mui/material` (Emotion), dengan komponen pilihan dari `@omnitron-dev/prism` |
| Klien RPC | `@omnitron-dev/prism/netron` (`createMultiBackendClient`) melalui HTTP + WebSocket |
| Grafik | Prism `Chart` / `useChart` (ApexCharts dimuat lambat) |
| Graf | `@xyflow/react` (topologi, grafik dependensi) |
| State | Penyimpanan `zustand` di `src/stores/` |
| Pemisahan kode | `React.lazy()` per halaman; xterm dimuat bersama SSH; komponen Prism menggunakan subjalur eksplisit |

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
  - `stores/` — penyimpanan state zustand
  - `assets/` — ikon
  - `utils/`
  - `stubs/` — stub fs/path untuk modul bawaan Node yang ditarik oleh Prism
:::

## Peta rute {#route-map}

Sidebar dan palet perintah menggunakan tujuan dan izin yang sama. Daemon memeriksa setiap pembacaan atau tindakan saat Console memanggilnya. Setelah masuk, buka sumber daya berdasarkan workspace dan nama publiknya.

| Lokasi | Bagian | Contoh URL |
| --- | --- | --- |
| Sistem | Projects, Nodes, SSH workspace, Files, Traces, Alerts, Access, Audit, System, dan Settings | `/projects`, `/nodes`, `/audit` |
| Proyek | Applications dan Stacks | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Keduanya | Overview, Agent Studio, Releases, Deployments, Pipelines, Logs, Metrics, Topology, Containers, dan Dashboard Builder | `/` dan `/projects/reports`, `/metrics` dan `/projects/reports/metrics?stack=dev` |

Aplikasi proyek lokal terbuka di bagian **Applications** proyeknya. Deployment jarak jauh membuka stack yang melaporkannya. Proses mandiri adalah milik controller dan dapat diperiksa dari **Overview** sistem. Izin akun untuk memeriksa proses dan izinnya untuk memulai atau menghentikannya diperiksa secara terpisah.

## Halaman demi halaman {#page-by-page}

### Ringkasan {#dashboard}

Pilih proyek dan stack untuk melihat aplikasinya, termasuk yang diamati pada node jarak jauh. Di workspace sistem, inventaris mencakup proses daemon ini. Ringkasan menghitung aplikasi yang online dan stack yang berjalan, serta menjumlahkan CPU dan memori residen yang dilaporkan untuk pilihan tersebut.

Baca **Process** dan **Health** secara bersamaan. Sebuah aplikasi dapat berstatus online sementara probe kesehatannya gagal. **Health unknown** berarti controller tidak memiliki pengamatan. Kegagalan yang terkonfirmasi dan aplikasi yang terdegradasi muncul lebih dulu. **Needs attention** memfilter ke baris-baris tersebut. Tabel lengkap juga menyertakan waktu aktif (uptime) dan jumlah restart. Dengan akses yang sesuai, nama lokal akan membuka aplikasi tersebut dan nama jarak jauh akan membuka stack yang melaporkannya.

Perluas **Resource distribution** untuk membandingkan enam pembacaan CPU atau memori terbesar dalam pilihan. Mulai Console 0.4.13, judul dan ikon chevron berbagi satu tombol alih. Pengguna keyboard dapat memfokuskannya dengan Tab dan mengalihkannya dengan Enter atau Space. Skala mengikuti pembacaan terbesar. CPU dapat melebihi 100% saat beberapa core digunakan. Pembaruan yang gagal mengidentifikasi sumbernya dan mempertahankan pembacaan terakhir yang tersedia. Sebelum pembacaan inventaris pertama berhasil, Console menampilkan kesalahan dan menawarkan **Retry**. Polling berkala dijeda saat tab tersembunyi.

### Daftar & detail aplikasi {#apps-list--detail}

Buka **Applications** di dalam sebuah proyek. Setiap baris mengidentifikasi satu deployment beserta stack, status proses, kesehatan yang diamati, jumlah instance, PID, waktu aktif, CPU, dan memorinya. Cari berdasarkan nama aplikasi atau stack, atau filter berdasarkan status proses. Menghapus filter tersebut akan memulihkan inventaris dalam stack yang dipilih.

Untuk aplikasi lokal, **Overview** menampilkan pengukuran proses dan pemeriksaan kesehatannya. **Logs** menampilkan entri log dan filter levelnya. **Metrics** memuat riwayatnya saat dibuka. Operator dengan izin yang sesuai dapat memulai aplikasi yang dihentikan, me-restart atau menghentikan aplikasi yang sedang berjalan, atau menyegarkan pengamatan. Tindakan siklus hidup jarak jauh merupakan milik stack target.

### Stack {#stacks}

**Stacks** menampilkan kartu untuk cakupan saat ini, termasuk status runtime, aplikasi yang online dan terkonfigurasi, serta jumlah node.

Buka sebuah stack untuk memeriksa runtime-nya. Ringkasan menampilkan kesiapan, cakupan, dan alasan kegagalan yang teramati. **Runtime** mencantumkan aplikasi dan infrastruktur secara bersamaan. **Releases & history** memuat bukti peluncuran dan hasil yang tercatat saat dibuka. **Configuration** menampilkan deklarasi dan kebijakan infrastruktur. Bagi operator dengan izin perubahan, tab ini adalah **Configuration & actions**. Operasi mulai, deploy, dan hentikan menggunakan jalur peninjauan dan otorisasi normal.

Stack dengan penghentian bertanda tangan yang terkonfirmasi menawarkan **Resume installed apps** kepada operator. Halaman detail menampilkan tanda terima setiap target, aplikasi yang terkonfirmasi, dan alasan kegagalan. Setelah pemulihan parsial atau tanda terima lama, **Review new stop…** membuka inventaris untuk peninjauan baru. Lihat [Lanjutkan aplikasi terpasang](./projects.md#resume-installed-applications).

**Diagnose**, pada kartu stack atau halaman detailnya, membuka laporan kesiapan sesuai permintaan. Fitur ini terpisah dari Start: fitur ini tidak pernah memprovisikan layanan, memulai aplikasi, mengeksekusi perintah kesehatan kontainer, atau menerapkan migrasi. Indikator progres langsung muncul; hasilnya menyertakan waktu pengamatan, alasan masing-masing, dan tindakan berikutnya. **Needs attention** menyembunyikan pemeriksaan yang terverifikasi. Pembaruan yang gagal mempertahankan laporan sebelumnya dan menandainya sebagai usang (stale).

Laporan ini membedakan **Verified**, **Planned change**, **Blocked**, dan **Not verified**. Kontainer PostgreSQL yang tidak ada dapat menjadi pembuatan yang direncanakan; nama yang dimiliki oleh stack lain atau port yang terpakai merupakan pemblokir. Image yang hilang memerlukan pull; named volume yang hilang akan dimulai dalam keadaan kosong. Bind mount yang hilang memblokir startup alih-alih diperlakukan sebagai direktori konfigurasi kosong yang dapat digunakan.

Diagnosis hanya-baca menggunakan deklarasi bootstrap yang tersimpan dan konfigurasi aplikasi statis saat ini. Deklarasi yang hilang atau berubah tetap tidak terverifikasi. Administrator dapat menggunakan **Refresh declarations…**, yang secara eksplisit mengimpor kode proyek tepercaya dalam proses terisolasi, lalu mengulangi diagnosis. Ini merupakan izin yang terpisah dari izin untuk melihat laporan.

Implementasi pertama memeriksa prasyarat Docker lokal. Untuk stack jarak jauh, fitur ini memvalidasi konfigurasi dan penempatan tetapi secara eksplisit membiarkan prasyarat host target tidak terverifikasi; fitur ini tidak pernah menggunakan Docker di workstation ini sebagai bukti untuk node jarak jauh. Gunakan diagnostik Nodes dan `omnitron infra inspect project/stack` untuk bukti RPC dan layanan host pelengkap. Kredensial basis data, skema, migrasi, dan keberhasilan startup aplikasi tetap berada di luar pemeriksaan ini.

Rasio stack dan aplikasi masing-masing berarti **berjalan / terkonfigurasi** dan **deployment online / terkonfigurasi**. Proyek dengan satu stack jarak jauh yang berjalan dan satu stack lokal yang berhenti menampilkan `1/2 stacks`, dan enam aplikasi yang dideklarasikan di kedua stack menampilkan `6/12 apps`. Memilih hanya stack lokal menghasilkan `0/1` dan `0/6`. Footer dan dasbor membaca stack dan aplikasi dari respons inventaris yang sama; jawaban yang datang terlambat tidak dapat menggantikan penghitung workspace lain. Pengamatan yang gagal mempertahankan jumlahnya dengan penanda usang. Menu workspace menampilkan total stack terkonfigurasi untuk proyek tidak aktif alih-alih menyajikan status yang tidak diamati sebagai aktif.

Kartu rilis stack lokal melabeli pilihan tahan lamanya sebagai **Selected**. Buka **Deploy release…** untuk memeriksa rilis. **Prepare release** memverifikasi berkasnya sebelum jendela pemeliharaan. Jika deklarasi kandidat hilang atau usang, administrator dapat memilih **Update declarations…** untuk rilis dan stack tersebut. Dialog akan memeriksa penerimaan (admission) lagi setelah pengambilan. **Inspect stack** membuka target ketika prosesnya saat ini harus berhenti.
Setelah penghentian terkonfirmasi, **Deploy** memulai kode yang dipilih. **Use working tree…** muncul pada stack lokal yang dihentikan yang mengizinkan peluncuran dari sumber. Tindakan ini memulai stack dari direktori terdaftarnya dan mengubah pilihan untuk restart berikutnya.

Di **Review stop…**, aktifkan **Keep infrastructure** untuk hanya menghentikan aplikasi. Konfirmasi berubah menjadi **Stop applications**, dan inventaris melabeli sumber daya yang dipertahankan sebagai **Containers kept**. Dengan opsi ini dimatikan, **Stop stack** menghapus **Containers to remove** yang tercantum setelah aplikasi keluar. Mengganti mode akan membuang tinjauan sebelumnya dan memperoleh digest baru; konfirmasi tetap dinonaktifkan selama tinjauan pengganti sedang dimuat, tidak lengkap, atau tidak didukung oleh controller. Peninjau dapat memeriksa inventaris yang sama tetapi tidak dapat mengeksekusi penghentian mana pun. Kontainer yang dipertahankan tetap terlihat di diagnostik runtime meskipun status aplikasi adalah **Stopped**. Kedua mode tidak menghapus rilis yang dipilih, dan keduanya menonaktifkan kelanjutan aplikasi otomatis hingga ada perintah mulai eksplisit.

ID yang dipilih adalah niat peluncuran. Kesehatan aplikasi saat ini dan bukti rilis apa pun dari pemilik menggambarkan eksekusi aktual. Catatan transfer atau ID yang dipilih saja tidak dapat memastikan bahwa setiap proses yang berjalan memuat rilis tersebut. Lihat [Sematkan stack lokal](./releases.md#pin-a-local-stack) untuk batasan CLI dan pemulihan data.

### Log {#logs}

Penampil global mencakup log aplikasi lokal dan tereplikasi. Pilih satu handle aplikasi yang tepat dan, secara opsional, node jarak jauh terdaftar. Bawaannya tetap log daemon; memilih **All Apps** menghapus filter aplikasi tersebut.

**Nodes → Diagnostics → Running on this node → Logs** membawa baik aplikasi maupun node registri ke `/logs?app=…&node=…`. Ini berfungsi untuk aplikasi yang proyek produksinya tidak terdaftar di mesin lokal. Diagnostik yang sama menampilkan vonis kesehatan dan pemeriksaan individual setiap aplikasi, secara terpisah dari status prosesnya: proses yang online masih dapat memiliki antrean email yang tidak sehat.

Diagnostik melaporkan transpor RPC, autentikasi, kesegaran heartbeat, dan waktu percobaan ulang secara terpisah dari backlog replikasi dan konfirmasi. Kegagalan pembacaan mempertahankan penyebabnya alih-alih tampil sebagai antrean kosong atau node yang tidak diperiksa. Perbaikan historis menampilkan jumlah terverifikasi/dipulihkan secara terpisah; jurnal rekonsiliasi yang tidak dapat dibaca tetap menjadi peringatan. Interpretasi yang sama tersedia melalui `omnitron node check <id>`; lihat [diagnostik operasional](./diagnostics.md#rpc-connection-and-replication).

Diagnostik memisahkan saluran replikasi dari relai telemetri opsional. Setiap node yang diperbarui mengekspos pengamatan relainya: controller dapat melaporkan agregator basis data lokal; worker secara eksplisit melaporkan **not applicable** dan mengarah ke replikasi tahan lama. Endpoint yang hilang pada backend lama tetap berstatus **unavailable**, begitu juga kesalahan autentikasi dan konektivitas. CLI dan Console menafsirkan kontrak yang sama; ketiadaan data tidak pernah menjadi pembacaan sehat atau tanpa kehilangan yang dibuat-buat.

Mode langsung melakukan polling `OmnitronLogs.streamLogs`; rentang waktu dan halaman yang lebih lama menggunakan `queryLogs`. Keduanya menerapkan filter node, aplikasi, level, dan label yang sama. Pencarian aplikasi, node, dan pesan tetap terlihat. **Filters** memperluas label, level, rentang waktu, dan perintah CLI yang dapat disalin; hitungannya menampilkan grup filter lanjutan yang aktif bahkan saat diciutkan. Menciutkan panel ini tidak mengatur ulang kueri. Pesan menempati baris terpisah pada layar sempit dan meluas dengan Enter, Space, atau penunjuk, termasuk entri tanpa metadata terstruktur. Warna teks dan tingkat keparahan mengikuti tema terang atau gelap yang aktif.
Pencarian cocok dengan teks pesan literal dalam rekaman yang tersimpan. Filter level mencocokkan setiap level yang dipilih secara persis di tampilan langsung maupun historis. Pilih `unknown` untuk menemukan pesan yang sumbernya tidak memberikan tingkat keparahan yang dapat dikenali. Untuk pilihan yang sama pada node jarak jauh, gunakan `omnitron logs <app> --node <node> --level unknown`. Filter CLI berperingkat seperti `--level warn` juga menyertakan tingkat keparahan yang lebih tinggi. Perluas baris untuk memeriksa node sumber dan metadata terstrukturnya.

Kontrol salin menyediakan `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` untuk cakupan aplikasi/node yang dipilih. Filter pencarian, level, dan waktu tidak disertakan dalam perintah dasar tersebut; `--grep` CLI adalah ekspresi reguler.

### Metrik {#metrics}

**Metrics** menggunakan grafik Prism untuk CPU dan memori residen, dengan jendela waktu 5 menit, 15 menit, dan 1 jam. Bucket masing-masing berupa rata-rata 10 detik, 30 detik, dan 1 menit. Label waktu menggunakan zona waktu lokal browser; nilai byte menggunakan unit biner (KiB, MiB, GiB). CPU tidak dibatasi pada 100%.

Di ruang kerja sistem, kartu-kartu tersebut merangkum proses controller. Di dalam proyek, kartu menghitung aplikasi pada stack yang dipilih, menggunakan inventaris yang sama dengan **Applications**. Riwayat mempertahankan identitas metrik, aplikasi, dan node pelapor. Alias stack jarak jauh di-resolve dari deployment stack dan registri node; nama aplikasi yang cocok di mesin lain tidak disertakan. Total aplikasi adalah default; baris child-process bersifat opt-in dan tidak boleh ditambahkan ke total induk.

- Pilih chip seri menggunakan pointer atau keyboard untuk menyembunyikan/menampilkannya.
- **Data** membuka tabel yang dapat digulir dengan keyboard berisi nilai terbaru, rata-rata, puncak, jumlah sampel, dan waktu sampel terakhir. Rata-rata dan puncak menjelaskan bucket yang dikembalikan, bukan nilai ekstrem tingkat event mentah.
- Bucket yang hilang memutus garis. Jendela kosong dan kueri yang gagal memiliki status berbeda; penyegaran yang gagal mempertahankan grafik sebelumnya dengan peringatan yang terlihat.
- **Live** mengontrol polling 10 detik. Penyegaran manual tetap tersedia. Mengubah cakupan atau jendela akan memuat pilihan tersebut satu kali meskipun Live dijeda.
- Ingesti log secara eksplisit berlaku di seluruh daemon. Panel opsional **Log store** menampilkan jumlah kumulatif untuk semua proyek, terlepas dari jendela waktu yang dipilih. Pemindaian store hanya berjalan saat panel diperluas, paling banyak sekali per menit secara otomatis.

Gunakan [Dashboard Builder](#dashboard-builder) di salah satu ruang kerja untuk menyusun panel. Grafik CPU dan memorinya menggunakan observasi tersimpan yang sama dengan halaman **Metrics** proyek.

### Topologi {#topology}

Tindakan **Workspace** membuka [editor target](./topology.md): draf berversi, validasi penempatan, bukti koneksi, dan penerimaan yang telah ditinjau. Target yang diterima terpisah dari konfigurasi deployment dan restart; migrasi runtime tidak dijalankan oleh editor.

`/topology` adalah diagram deployment yang dibangun dari `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status`, dan `OmnitronInfra.listContainers`. Diagram ini menampilkan mesin, aplikasi, layanan yang diprovisikan, serta gateway dari stack yang dipilih. Edge merepresentasikan kepemilikan/dependensi layanan yang dideklarasikan, bukan lalu lintas jaringan yang diamati. Pembacaan yang tidak lengkap diberi label secara eksplisit.

Grafik dibuka pada skala yang mudah dibaca (100% jika satu kartu muat), alih-alih mengecilkan setiap deployment ke dalam jendela. Kartu Prism yang ringkas menampilkan nama, status, dan pembacaan utama; daftar proses, pengidentifikasi image, dan konfigurasi lengkap tetap berada di inspector. Grafik dependensi menggunakan jalur consumer/provider dengan celah perutean yang jelas; di layar sempit, jalur tersebut menjadi satu kolom. Grafik tanpa bukti dependensi menggunakan kisi ringkas. Inspector Connections menjelaskan bukti untuk setiap tautan.

Bilah alat menyediakan pencarian node, tampilan grafik dan daftar, zoom, penguncian penempatan, layar penuh, dan penyegaran. **Fit graph** menampilkan setiap node. Klik persentase untuk kembali ke skala yang mudah dibaca. Seret kanvas untuk menggeser, cubit untuk memperbesar/memperkecil, atau tahan Ctrl/Command sambil menggulir untuk zoom. Saat kanvas memiliki fokus, tombol panah menggeser tampilan, `+` dan `-` mengatur zoom, `0` menyesuaikan seluruh grafik, dan `1` memulihkan tampilan yang mudah dibaca. Minimap memiliki inset di sekitar viewport-nya dan muncul saat kanvas memiliki ruang yang cukup, termasuk saat inspector terbuka.

Seret kartu untuk memindahkannya. Kartu yang sedang fokus dapat digerakkan dengan tombol panah. Tahan Shift untuk menggesernya lebih jauh. **Lock node positions** mencegah pergeseran yang tidak disengaja. Penempatan bertahan di seluruh polling dan muat ulang di browser ini untuk proyek dan stack yang dipilih. **Arrange nodes** menghapus penempatan tersebut dan memulihkan tata letak responsif. Mencari atau memilih node akan membawanya ke tampilan pada skala yang mudah dibaca. Memindahkan kartu hanya mengubah posisinya di peta.

Tautan yang dideklarasikan menggunakan port yang berbeda dan membelok di sekitar kartu yang menghalangi. Dependensi bersama menggunakan jalur terpisah. Koneksi antar kartu di kolom yang sama memanfaatkan ruang kosong di sampingnya. Kanvas lebar menempatkan grup deployment berdampingan. Layar sempit menampilkan satu kolom. Pilih node untuk menyorot tautan langsungnya atau pilih **Focus links** untuk mengisolasinya. Buka **Connections** untuk melihat bukti yang tercatat. Jika sebuah kartu menghalangi rute, relasinya tetap tersedia di daftar ini.

Memilih node akan membuka inspector di samping grafik pada jendela lebar dan modal sheet pada jendela sempit. Tab Prism menyediakan ringkasan, koneksi, konfigurasi, metrik, dan log yang tersedia. Riwayat CPU/memori untuk aplikasi lokal berasal dari layanan metrik, bukan dari sampel yang dibuat saat drawer dibuka. Pembacaan diperbarui mengikuti polling; mengubah cakupan akan menghapus pilihan sebelumnya. Kapasitas host yang tidak diketahui tidak ditampilkan sebagai gauge. Kontrol siklus hidup lokal mengikuti izin Console; aplikasi jarak jauh tetap dikelola melalui stack pemiliknya.

### Kontainer {#containers}

`/containers` di ruang kerja Omnitron menampilkan inventaris Docker controller ini, termasuk kontainer control-plane dan yang belum ditetapkan. Di dalam proyek, **All stacks** menampilkan kontainer lokal milik proyek tersebut serta tautan ke stack jarak jauhnya. Memilih stack lokal akan mempersempit tabel ke label kepemilikan yang terdaftar. **Local total** menghitung baris dalam cakupan tersebut.

Memilih stack jarak jauh atau klaster menampilkan infrastruktur baca-saja yang dikelompokkan berdasarkan node, dengan observasi yang sama seperti halaman detail stack. Setiap baris yang tersedia menampilkan layanan dan kontainer, beserta port, siklus hidup, kesehatan, dan pengaturannya yang dilaporkan. Sebuah node dapat melaporkan inventaris kosong. Inventaris yang tidak tersedia menampilkan cakupannya dan alasan apa pun yang dilaporkan. Perluas **Configured services** untuk memeriksa deklarasi yang status runtime-nya belum diamati.

Akses langsung memuat lokasi stack yang belum ada melalui store proyek bersama. Lokasi yang tidak diketahui menampilkan status memuat; pembacaan yang gagal menjelaskan kegagalannya dan menawarkan Retry. Halaman ini tidak pernah memperlakukan metadata stack yang tidak tersedia sebagai bukti bahwa tidak ada stack jarak jauh. Bilah status mengelola penyegaran berkelanjutan, dan pembacaan bersamaan berbagi satu permintaan.

Inventaris menampilkan status yang diamati, image, kesehatan, port yang dipublikasikan, dan cakupan. **Not reported** tidak menyatakan kesehatan. Periksa log langsung dari baris. Memulai, menghentikan, menghapus, dan memuat log menampilkan progres pada kontainer terkait serta mencegah tindakan duplikat secara bersamaan. Setelah permintaan siklus hidup, Console menyegarkan inventaris yang diamati sebelum mengaktifkan tindakan lain. Timeout atau RPC yang terputus berarti konfirmasi tidak tersedia: operasi mungkin sudah selesai. Console menampilkan ketidakpastian tersebut dan tidak pernah mengulang mutasi secara otomatis. Jika penyegaran juga gagal, tabel mempertahankan inventaris terakhir dengan kesalahan baca terpisah; periksa status saat ini sebelum mencoba lagi. Kegagalan lain mempertahankan alasan yang dilaporkan. Tindakan siklus hidup tetap mematuhi peran dan kepemilikan. Indikator **Read only** menjelaskan batasan klaster atau platform; arahkan fokus ke indikator tersebut untuk melihat alasannya.

### Deployment {#deployments}

Buka **Deployments** di ruang kerja sistem untuk melihat transfer dan start yang tercatat di seluruh proyek. Pilih proyek atau stack untuk mempersempit tabel. Stack yang tercatat dengan pemilik yang diketahui akan tertaut ke stack proyek tersebut. Buka **Stacks** untuk memeriksa statusnya saat ini, **Releases** untuk memilih build, atau **Audit** untuk riwayat event lengkap.

Tabel default menampilkan start terbaru yang tercatat per stack, termasuk sumber, aktor, dan rilisnya jika tercatat. Data ini tidak membuktikan apa yang sedang berjalan saat ini. Tabel aplikasi lama yang terpisah mempertahankan catatan lama, yang label versi yang diminta serta status suksesnya tidak membuktikan adanya deployment artefak. Jalur mutasi lamanya dinonaktifkan baik di RPC maupun di Console; gunakan alur kerja rilis/stack untuk deployment atau kembali ke rilis sebelumnya.

Observasi transfer mengikuti proyek dan stack yang dipilih, termasuk konfigurasi yang diimpor. Setiap baris menampilkan node, aplikasi, fase terakhir, dan pesan diagnostik. **Transfer details** menampilkan ID operasi, waktu observasi, dan ID rilis apa pun. Observasi yang kedaluwarsa atau terputus menunjukkan bahwa penyelesaian tidak diketahui. Controller versi lebih lama dapat mengembalikan observasi tanpa atribusi, yang memiliki daftar terpisah yang dapat diperluas. Halaman hanya meminta tampilan yang diizinkan untuk pengguna saat ini. CLI mengekspos observasi yang sama melalui `omnitron stack progress`.

### Peringatan {#alerts}

Buka **Alerts** di navigasi global untuk melihat peringatan di semua ruang kerja. Saat bilah status menampilkan jumlah peringatan yang aktif (firing), pilih indikator tersebut untuk langsung membuka **Active Alerts** di `/alerts#firing`. Cara ini juga berfungsi dari ruang kerja proyek. Tautan bilah status memerlukan izin untuk membaca ringkasan peringatan, peringatan aktif, dan aturan.

Notifikasi desktop dan suara menggunakan izin baca peringatan aktif. Pembacaan pertama yang berhasil mencatat peringatan apa saja yang sudah aktif. Peringatan berikutnya pada tingkat keparahan yang dipilih di **Settings** atau di atasnya dapat memberi tahu Anda dari halaman mana saja, termasuk tab latar belakang. Mencabut akses atau keluar akan membuang pembacaan yang tertunda. Sesi yang baru diberi otorisasi dimulai dengan daftar peringatan aktifnya sendiri.

Daftar aktif menampilkan hingga 100 peringatan aktif terbaru, beserta tingkat keparahan, pesan, dan waktu pemicuannya. Peringatan yang sudah di-acknowledge tetap berada dalam daftar hingga terselesaikan. Jika peringatan sudah selesai sebelum Anda membuka tautan, bagian tersebut menunjukkan bahwa tidak ada peringatan aktif. Melakukan acknowledge pada peringatan dan mengedit aturannya masing-masing memerlukan izin yang sesuai.

### Pipeline {#pipelines}

Buka **Pipelines** untuk mengedit definisi dan **Runs** untuk memeriksa langkah-langkah dari eksekusi yang tercatat. Sejak 0.4.13, ruang kerja yang dipilih memfilter definisi berdasarkan targetnya saat ini dan memfilter eksekusi berdasarkan target yang disimpan saat admisi. Definisi dengan target di beberapa stack muncul di setiap ruang kerja yang cocok. Tanda terima lama yang hanya memiliki proyek muncul di bawah **All stacks** untuk proyek tersebut. Dari eksekusi yang terputus, gunakan **Inspect remote receipts** untuk memeriksa target atau **Continue remaining steps** untuk melanjutkan pekerjaan yang telah ditinjau.

### Trace {#traces}

`/traces` — penampil trace terdistribusi. Daftar trace dengan filter, waterfall satu trace, dan tampilan peta layanan. Didukung oleh `OmnitronTraces`.

### Node {#nodes}

`/nodes` — inventaris node armada. Per node:
- Status, hostname, dan stempel waktu terakhir terlihat.
- Bilah uptime (90 hari segmen hijau/kuning/merah — didukung oleh `getUptimeBar`).
- Waktu pemeriksaan kesehatan terbaru yang tercatat diperbarui bersama status node, terlepas dari agregasi historis yang lebih lambat. Pembacaan riwayat yang tidak tersedia mempertahankan bukti terakhir dan menampilkan peringatan.
- Uji konektivitas SSH.
- Tindakan per node: drain, hapus, edit.
- **Diagnose** melaporkan partisipasi klaster dan operasi penerima yang diiklankan oleh backend tersebut. Bukti partisipasi yang hilang dari daemon versi lebih lama ditampilkan sebagai tidak diketahui.

Di **Nodes → Managed backend updates**, administrator memilih build dan urutan server. **Stage from controller catalog** mendistribusikan runtime tersegel yang cocok ke setiap server. Persiapan segera mengembalikan tautan dan menampilkan progres kualifikasi. Tinjau kandidat, pemilik, dan target rollback setiap server sebelum memilih **Apply reviewed plan**. Pengguna dengan akses lihat dapat membuka kembali tanda terima untuk melihat apa yang telah selesai dan di mana eksekusi berhenti. Lihat [serah terima armada](./backend-handoff.md#upgrade-a-fleet-of-managed-backends) untuk staging artefak, perintah CLI, dan pemulihan.

### Proyek {#projects}

`/projects` — daftar proyek terdaftar. Tambah / pindai / hapus
proyek. Pengalih di header menampilkan proyek-proyek ini.

### Sistem {#system}

Buka `/system` untuk memeriksa host yang menjalankan daemon. **Host** memilih daemon yang terhubung atau node mesh yang terdaftar apabila peran Anda mengizinkan pembacaan jarak jauh. Node yang dipilih dan tab detail tercantum di URL. Setiap pembacaan mengidentifikasi host pelapor, waktu pengumpulan, dan durasinya. **Live** melakukan polling setiap lima detik selama tab terlihat. Jeda fitur ini untuk membandingkan angka atau gunakan **Refresh system snapshot** untuk satu kali observasi.

Pada Omnitron 0.4.15, **Inspect storage** membuka pembacaan perangkat keras saat host yang dipilih melaporkan gangguan. Pada tab **Storage**, status perangkat keras dan kapasitas sistem berkas tetap terlihat secara independen. Anda dapat melihat berapa banyak anggota mirror yang tersinkronisasi bahkan ketika sistem berkas memiliki ruang kosong yang cukup. Lihat [Mendiagnosis mirror yang terdegradasi](diagnostics.md#host-storage-health).

Controller meminta snapshot milik node yang dipilih melalui mesh terautentikasi. Kedua sisi harus mendukung pembacaan ini. Jika node versi lama menolak kredensial mesh, halaman akan menyebutkan nama node dan izin yang perlu diperiksa. Peran viewer dapat memilih node. Kredensial node hanya dapat menjawab untuk host miliknya sendiri.

Beban CPU, memori yang dialokasikan (*committed memory*), mount paling penuh, dan throughput jaringan ditampilkan dalam satu ringkasan ringkas. **Overview** mencakup uptime host dan daemon, memori proses, build yang dilaporkan, dan beban per-core yang dapat diperluas. **Storage** mencantumkan semua mount yang dilaporkan berdasarkan tingkat penggunaan beserta byte yang tersedia. **Network** mencantumkan antarmuka eksternal yang dilaporkan dengan kedua keluarga IP dan kecepatan tautan. Pada peer yang telah diperbarui, laju tersebut mengagregasikan antarmuka eksternal yang aktif setelah sampel tersedia. Peer versi lama melaporkan cakupan pengambilan sampel jaringan aslinya.

Snapshot parsial menyebutkan setiap kolektor yang tidak ada beserta alasannya. Peer yang tidak tersedia mempertahankan observasi terakhirnya dengan peringatan. Mengganti host akan menghapus pembacaan sebelumnya. Snapshot yang berumur lebih dari 15 detik ditandai kedaluwarsa (*stale*). Jam jarak jauh yang lebih cepat lebih dari 15 detik dilaporkan secara terpisah. CLI dan agen dapat memperoleh snapshot yang sama dengan `omnitron --json system --node <id>`.

### Pembuat Dasbor {#dashboard-builder}

Buka `/dashboard-builder`, pilih dasbor, lalu pilih **Edit layout**. **Add panel** memungkinkan Anda memilih jumlah aplikasi dan total sumber daya, riwayat CPU atau memori yang tersimpan, kegagalan dan restart, runtime controller, atau peringatan yang aktif (*firing alerts*). Atur judul, lebar, dan nama aplikasi persis yang bersifat opsional. Panel aplikasi mengikuti proyek dan stack yang dipilih. Panel controller mengidentifikasi cakupannya secara eksplisit.

Gunakan opsi panel untuk mengeditnya, memindahkannya ke posisi lebih awal atau lebih akhir, atau menghapusnya. Tindakan ini dapat dijalankan melalui papan ketik. Kartu akan disusun ulang menjadi satu kolom pada layar sempit. Tindakan **Data** pada grafik membuka observasi persis di balik grafik tersebut. Grafik historis menggunakan sampel yang tersimpan dengan stempel waktu aslinya. Sampel yang hilang meninggalkan celah. Sumber yang tidak tersedia atau izin yang tidak ada ditampilkan pada panel yang terdampak. Permintaan peringatan yang gagal tidak akan diubah menjadi jumlah nol.

Saat **Live** dijeda, memilih sumber data atau jendela riwayat lain akan membacanya satu kali. **Refresh** meminta observasi baru.

**Dashboard options → Settings** mengubah nama, interval refresh, dan jendela riwayat. **New dashboard** memulai papan kosong. **Duplicate** membuat tata letak independen. **Export layout** dan **Import layout** mentransfer JSON berversi antarperamban. Proses impor memvalidasi tata letak dan membuat dasbor terpisah. Pengeditan tata letak disimpan di peramban ini. Jika penyimpanan menolak penulisan, ekspor tata letak sesi sebelum menutupnya. Dokumen tersebut berisi definisi panel dan filter. Pengukuran dan izin berasal dari Console penerima.

### Pengaturan {#settings}

`/settings` — akun saat ini, ubah kata sandi, preferensi
sistem.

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
`omnitron_token` (melalui `SessionTokenStorage` milik Prism). Keluar (logout)
akan menghapusnya dan memanggil `OmnitronAuth.signOut({ sessionId })`. Metode
`signIn`, `validateToken`, `validateSession`, `refreshSession`, dan `signOut` mendeklarasikan akses transport anonim. ID sesi tetap merupakan kredensial bearer; sign-out terautentikasi juga memeriksa kepemilikan.

## RBAC di UI {#rbac-in-the-ui}

Webapp menggunakan tiga peran manusia milik daemon (`viewer`, `operator`, `admin`) melalui `OmnitronAccess.describe()`. Responsnya dibangun dari dekorator RPC yang aktif dan aturan otorisasi. Tidak ada matriks peran yang dikelola secara terpisah di peramban.

| Permukaan | Perilaku |
| --- | --- |
| Navigasi dan halaman terproteksi | Hanya tampil ketika metode baca pendukungnya diizinkan |
| Kontrol mutasi dan dialog | Disembunyikan ketika kapabilitas RPC yang sesuai tidak tersedia |
| Access | Menampilkan izin metode akun saat ini; kontrol akun administrator memerlukan izinnya sendiri |
| Ruang kerja SSH | Khusus administrator, dengan pemeriksaan sesi aktif dan kepemilikan pada setiap operasi |
| Settings | Preferensi akun/sesi saat ini dan perubahan kata sandi |

`useAccess()` dan `Can` mengonsumsi kapabilitas `service.method` yang bertipe; `AccessBoundary` menggunakan entri autentikasi khusus penjaga (*guard-only*) dari Prism. Verifikasi yang tidak ada atau gagal tidak memberikan izin apa pun. Daemon menegakkan setiap permintaan secara independen. Lihat [Akses Console](./access.md) untuk batasan dan titik ekstensi.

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

Console menggunakan dua transport untuk satu API Netron. Pemanggilan bertipe seperti `OmnitronLogs.queryLogs` dan `OmnitronNodes.getKernelRollout` menggunakan transport HTTP di bawah `/netron/`. Event push menggunakan transport WebSocket di `/ws`. Peramban mengautentikasi peer Netron-nya dan berlangganan melalui `OmnitronEvents`.

Webapp berlangganan melalui satu `DaemonWsClient`
(`src/netron/ws-client.ts`) yang memasok data ke store real-time bersama.
Bilah status mempertahankan langganan di seluruh Console yang terautentikasi,
termasuk akses langsung ke Access, Files, atau Terminal. Langganan halaman berbagi
koneksi yang sama; meninggalkan suatu halaman tidak memutus koneksi bilah status.

**Live** berarti autentikasi dan langganan event sama-sama berhasil.
**Polling** berarti push tidak tersedia dan polling terbatas menyuplai pembaruan.
Melepas konsumen terakhir akan mereset status koneksi seketika; halaman yang terhubung
sebelumnya tidak dapat meninggalkan indikator Live yang kedaluwarsa. Sign-out dan sesi
yang dicabut akan menutup langganannya. Aturan ini berlaku untuk setiap peran yang diizinkan.

## Mode build / eksekusi {#build--run-modes}

### Mode dev {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

Klien RPC menggunakan `baseUrl` relatif, sehingga server dev Vite
memproksi daemon untuk klien tersebut (lihat `vite.config.ts`): `/netron/*` →
`http://localhost:9801` (HTTP daemon) dan `/ws` → transport WebSocket
Netron milik daemon pada `:9802`. Daemon harus sudah
berjalan (`omnitron up`).

Server dev sengaja ditempatkan di `9810`, di luar rentang `9800`–`9803`.
Sebelumnya ia meminta `9802` — port WebSocket daemon — sehingga tidak
dapat berjalan ketika daemon yang hendak diajak berkomunikasi sedang aktif,
dan proksi `/ws` miliknya sendiri mengarah balik ke dirinya sendiri. Masuklah dengan akun yang sama dengan yang Anda gunakan pada
build produksi — migrasi `001_initial_schema` melakukan seeding satu pengguna
`admin` dengan kata sandi `admin` saat daemon pertama kali dimulai, dan kata
sandi tersebut harus diubah melalui Settings → Security sebelum diekspos ke eksternal. Startup Console akan fallback ke loopback selama kredensial bawaan (*seed*) ini masih digunakan. Master menolak pendaftaran TCP/HTTP/WebSocket publik sampai pemeriksaan kredensial memastikan kredensial bawaan tersebut tidak lagi diterima; pemeriksaan yang tidak tersedia juga akan menolak publikasi.

### Build produksi {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Bundel hasil kompilasi ditempatkan di `webapp/dist/`. Bundel ini **tidak** disajikan
langsung oleh daemon — `omnitron webapp start` meluncurkan kontainer
`omnitron-nginx` yang me-mount `dist/`, menyajikannya pada
`:9800`, dan melakukan reverse-proxy `/netron/*` ke listener HTTP
daemon (`:9801`) serta `/ws` ke transport WebSocket-nya (`:9802`).

Kontainer nginx yang sedang berjalan dapat membaca direktori ini secara langsung. Untuk validasi
saat Console sedang melayani trafik, gunakan [build terisolasi](#publishing-console-updates)
dari root repositori Omni. Direktori output harus baru.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Aktifkan backend dan frontend secara bersamaan ketika suatu perubahan menambahkan layanan RPC.
`OmnitronAccess` dan `OmnitronTerminal` didaftarkan selama startup master;
sekadar menyalin aset peramban tidak dapat mengaktifkannya. Rencanakan restart daemon di sekitar
beban kerja yang diawasi, verifikasi layanan baru melalui CLI, lalu alihkan
aset yang disajikan. Pertahankan frontend sebelumnya agar tersedia untuk rollback.

Sebelum melakukan restart, catat status setiap aplikasi dan keadaan proses anaknya (*child-process*),
bukan hanya jumlah agregat yang online. Periksa bahwa executable native masih ada,
bahwa graf dependensi yang terpasang me-resolve instance Titan yang dimaksud, dan
bahwa pemeriksaan runtime imutabel berhasil. Proses yang berjalan lama dapat tetap sehat
setelah dependensinya di disk menjadi tidak kompatibel dengan startup baru.

Pertahankan backend sebelumnya, frontend, konfigurasi, snapshot basis data yang
konsisten, lockfile, dan artefak dependensi yang sebenarnya. Revisi sumber atau
manifes hash saja tidak dapat merekonstruksi runtime yang tertaut ke pengembangan yang tidak diarsipkan.
Jangan mengganti hash integritas lama milik suatu eksperimen untuk menerima dependensi baru;
daftarkan kelanjutan yang terpisah dan pertahankan hasil sebelumnya.

Setelah aktivasi, verifikasi izin efektif dengan `omnitron access show`,
bandingkan setiap proses yang sebelumnya berjalan dengan baseline, dan periksa kesehatan
aplikasi selain status proses. Uji tampilan admin, operator, dan viewer,
pencabutan sesi, serta koneksi SSH yang diverifikasi secara independen. Pastikan
perubahan trust dan event siklus hidup terminal muncul di Audit. Hapus akun uji
sementara dan tutup shell pengujian setelah verifikasi.

### Membuka webapp {#open-the-webapp}

| Perintah | Efek |
| ------- | ------ |
| `omnitron webapp build` | Mengompilasi bundel (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Memulai kontainer `omnitron-nginx` yang menyajikan aset statis + gateway (`-f`/`--force` membuatnya ulang) |
| `omnitron webapp stop` | Menghentikan dan menghapus kontainer nginx |
| `omnitron webapp status` | Melaporkan apakah kontainer console sedang berjalan / sehat |
| `omnitron webapp open` | Membuka webapp yang berjalan di peramban sistem (memulainya terlebih dahulu jika berhenti) |

Semua perintah siklus hidup Console mendukung `--json` dengan satu hasil terstruktur dan
tanpa prosa progres. Tindak lanjut yang gagal setelah startup berhasil dilaporkan sebagai
`outcome: "applied"`, alih-alih menyiratkan bahwa Console dihentikan lagi.
Gunakan `omnitron --json webapp status` untuk memeriksa status kontainer yang teramati;
lihat [Output CLI dan hasil siklus hidup](./cli.md#webapp-console-ui).


## Pengalih proyek {#project-switcher}

Header menampilkan workspace yang disebutkan oleh URL saat ini. Gunakan menu workspace untuk mengunjungi kembali suatu proyek. Membuka tautan ke proyek lain akan mengarahkan Anda ke pemilik sumber daya tersebut, bahkan di tab baru. Tombol Back peramban mengembalikan ke alamat sebelumnya beserta filter stack-nya.

## Data kosong dan tidak tersedia {#empty--error-states}

Inventaris yang selesai dengan nol entri menampilkan status kosong. Kegagalan pembacaan
awal menampilkan error-nya dan tindakan coba lagi. Ketika refresh gagal setelah
keberhasilan sebelumnya, halaman yang mempertahankan observasi terakhir menandainya sebagai kedaluwarsa (*stale*).
Penolakan akses menghapus pembacaan terproteksi pada tampilan yang terdampak. Respons yang terlambat
dari tampilan sebelumnya tidak dapat mengisinya kembali. Periksa workspace
dan izin saat ini sebelum mencoba lagi.

## Karakteristik performa {#performance-characteristics}

- **Code-splitting** — setiap halaman menggunakan `React.lazy`.
- **HMR** — Vite + SWC; instan saat mode dev.
- **Polling + push** — halaman melakukan polling ke daemon secara berkala dan
  store real-time `zustand` bersama menerapkan event yang didorong; tanpa
  lapisan cache TanStack/React Query.
- **WebSocket** untuk pelanggan `OmnitronEvents` — satu
  soket `DaemonWsClient` per tab.

## Menambahkan halaman baru {#adding-a-new-page}

1. Letakkan halaman di bawah `src/pages/` dan daftarkan rute lazy-nya di `src/routes/index.tsx`.
2. Deklarasikan cakupan sistem atau proyek halaman, izin RPC yang diperlukan, dan dukungan filter stack di `src/routes/navigation.tsx`. Sidebar, palet perintah, dan route guard membaca definisi yang sama. Gunakan pembangun URL workspace bersama untuk tautan ke sumber daya.
3. Baca data melalui layanan Netron bertipe di `src/netron/client.ts`. Gunakan kembali inventaris bersama untuk data proyek dan `usePolledResource` untuk pembacaan yang disegarkan secara independen.
4. Uji akses langsung, perubahan workspace, dan peran dengan hak istimewa paling rendah yang dapat menggunakan halaman tersebut.

## Anti-pattern {#anti-patterns}

- **Menyimpan rahasia di `localStorage`.** Gunakan token autentikasi saja;
  untuk rahasia yang sebenarnya, `OmnitronSecrets` milik daemon adalah tempat
  yang tepat.
- **Melakukan polling alih-alih berlangganan.** Ketika `OmnitronEvents`
  sudah memancarkan perubahan tersebut, gunakanlah — ini menghemat banyak
  roundtrip RPC pada daemon.
- **Melewati `AuthGuard`.** Setiap rute yang dilindungi harus berada
  di bawah pembungkus `<AuthGuard>`; pemeriksaan autentikasi ad-hoc per halaman
  cenderung menyimpang seiring waktu.
- **Memanggil daemon secara langsung dengan `fetch`.** Gunakan proksi
  layanan bertipe dari `src/netron/client.ts` — proksi tersebut membawa
  token bearer dan memberi Anda tipe ujung-ke-ujung dari DTO daemon.

## Administrasi SSH dan peran {#ssh-and-role-administration}

[Workspace SSH](./terminal.md) menyediakan tab terminal independen, tampilan terpisah (split view), pencarian, peninjauan tempelan (paste review), dan siklus hidup CLI/backend bersama melalui Xec. Halaman ini dimuat secara lazy dan tetap ter-mount di seluruh navigasi setelah penggunaan pertama.

[Akses](./access.md) menampilkan kebijakan daemon yang sedang berjalan kepada setiap peran manusia. Administrator dapat membuat akun, mengubah peran, dan mencabut sesi. Perubahan akun dan baris auditnya di-commit secara bersamaan; kueri direktori akun tidak pernah mengembalikan hash kata sandi atau rahasia faktor kedua.

## Navigasi dan pengguliran ringkas {#compact-navigation-and-scrolling}

Halaman Console menggunakan satu jalur breadcrumb untuk lokasi dan navigasi. Judul tingkat satu yang tersembunyi dan judul tab browser tetap mempertahankan nama halaman demi aksesibilitas. Breadcrumb induk menggunakan perutean sisi klien, sehingga navigasi antarbagian mempertahankan workspace yang sudah ter-mount beserta sesi SSH-nya. Aksi halaman tetap berada di samping jalur tersebut; judul konten tetap mengidentifikasi kartu dan subbagian.

Item sidebar yang aktif mengidentifikasi bagian yang memiliki sumber daya yang sedang dibuka. Breadcrumb induk menautkan ke inventaris yang dapat dibaca oleh operator. Tombol Back pada browser memulihkan halaman perujuk beserta workspace dan filter aslinya.

Shell aplikasi menempati seluruh viewport yang tersedia. Header, navigasi, dan bilah statusnya tetap berada di dalam jendela, sementara halaman biasa menggulir di area utama. Panel SSH dan kanvas topologi memiliki pengguliran internalnya sendiri. Bilah status secara bertahap menyembunyikan detail sekunder pada layar sempit sambil tetap mempertahankan status koneksi dan kesehatan aplikasi. Token tema Prism menyediakan warna latar belakang terminal, teks, kursor, dan seleksi.


### Umpan balik untuk operasi {#feedback-for-operations}

Pekerjaan yang dipicu pengguna merespons secara langsung di titik aksinya. Komponen
bersama `OperationStatus` milik Console menampilkan nama operasi, konteks yang relevan,
dan waktu tunggu yang telah berlalu; tombol pemuatan MUI mencegah pengiriman berulang.
Setelah sepuluh detik, status tersebut secara eksplisit menyatakan bahwa operasi masih
menunggu konfirmasi. Ini adalah indikator tunggu, bukan estimasi progres. Pembaca layar
menerima status operasi tanpa pembaruan suara setiap detik; preferensi reduced-motion
tetap dihormati.

Koneksi/penutupan SSH, pembukaan dan penyimpanan file, kontrol transfer, perubahan
akun dan peran, impor stack, pembacaan/perencanaan/perubahan topologi, penyimpanan
definisi otomasi, pembersihan rilis, dan penyegaran node manual menggunakan umpan balik
ini. Kesalahan tetap berada di dialog atau workspace tempat operasi diminta. Mutasi
tidak dicoba ulang secara otomatis. Batas waktu permintaan (timeout) tidak boleh
digambarkan sebagai bukti bahwa operasi jarak jauh gagal atau dibatalkan.

Selama penyegaran latar belakang, tampilan terotorisasi saat ini dapat mempertahankan
pembacaan terakhir yang berhasil. Penyegaran eksplisit menampilkan status tunggunya
sendiri. Transfer menyimpan progres byte/file dari daemon; unggahan yang menunggu
publikasi tidak berarti selesai hanya karena seluruh byte telah dikirimkan.

Kontrak desain untuk setiap aksi baru selalu sama: pengakuan langsung, status tunggu
yang jujur, hasil yang terkonfirmasi atau kegagalan yang dapat ditindaklanjuti, serta
detail sesuai permintaan. Tempatkan umpan balik utama di samping kontrol pemicu;
hindari banner dan dialog duplikat. Penyelesaian yang tidak diketahui adalah status
tersendiri, tidak pernah dianggap berhasil atau diberi persentase rekayasa. Fokus
keyboard dan pengumuman status yang aksesibel merupakan bagian dari aksi tersebut,
bukan mode interaksi tambahan.

CLI dan agen harus menerima kategori hasil dan ID diagnostik yang sama dengan
Console. Dalam HTTP RPC, kode kesalahan numerik yang stabil membedakan akses ditolak
(403), identitas hilang (401), konflik (409), dan otoritas tidak tersedia (503). Baik
spinner maupun string kesalahan berbahasa Inggris bukanlah kontrak otomasi.

### Membaca event log yang diperluas {#reading-an-expanded-log-event}

Event yang diperluas melanjutkan baris yang dipilih pada satu permukaan, dengan aksen
level yang sempit dan konteks yang sejajar dipisahkan oleh pembatas tipis. Pesan
multibaris mempertahankan pemisahan baris dan token panjang membungkus di dalam
viewport. Pada jendela sempit, pesan berpindah ke bawah waktu, aplikasi, dan levelnya,
serta bidang metadata tersusun secara bertumpuk.

Menekan **Enter** atau **Space** pada baris akan memperluasnya. **Escape** menciutkan
event dan mengembalikan fokus ke tombol pengungkapnya. Bidang aplikasi, waktu event
dan waktu tangkap, stream sumber, trace, dan label tetap dapat dibaca tanpa membuka
kartu JSON. **Raw event** menampilkan catatan asli secara lengkap, termasuk urutan
penangkapan dan metadata penerimaan. **Copy JSON** menyalin catatan tersebut dan
melaporkan kegagalan papan klip dengan fallback teks yang dapat dipilih.

### Tabel, filter, dan overlay {#tables-filters-and-overlays}

Komponen bersama Prism `Table` dan `AdminDataTable` menampung pengguliran horizontal di
dalam `TableViewport`. Fokuskan wilayah tabel bernama untuk menggulir dengan keyboard;
baris dengan `onRowClick` juga menerima Enter dan Space tanpa mencegat tautan atau
tombol bersarang. Paginasi tetap berada di luar baris yang digulir dan menata ulang
tata letaknya saat wadahnya sempit. `maxHeight` membatasi baris, bukan paginasi.
Console memberi tabel operasional yang lebar sebuah lebar minimum yang dapat dibaca
alih-alih memadatkan kolomnya ke dalam jendela.

Audit adalah riwayat khusus administrator atas aksi control-plane di seluruh proyek;
pemilih workspace tidak mempersempit cakupannya. Filter sumber daya, aksi, dan aktor
bersifat eksplisit. Setiap baris menampilkan stempel waktu ringkas, aksi, hasil, dan
aktor. Perluas baris dengan klik, Enter, atau Space untuk membaca waktu persis, sumber
daya, asal, dan detail terstruktur melalui perender bidang yang sama dengan log
aplikasi. Escape menciutkan detail tersebut. Pengidentifikasi yang panjang akan
membungkus di dalam baris.

Lencana aktor mempertahankan perbedaan antara **Local client** (`omnitron-local`,
CLI, atau MCP yang diterima melalui soket Unix privat), **System** (aksi daemon itu
sendiri), **Service** (prinsipal control-plane lain), dan **User** (akun Console).
Identitas lengkap yang tersimpan tetap tersedia di bagian detail; lencana tidak
mengarang nama pengguna atau menggabungkan prinsipal yang berbeda.

**Load older** membekukan halaman yang terlihat dan mengikuti ID entri terakhir. Server
mengurutkan stempel waktu yang sama berdasarkan ID dan membandingkan stempel waktu di
dalam PostgreSQL, sehingga presisi stempel waktu JavaScript yang lebih rendah tidak
dapat melewatkan catatan. **Resume** atau **Refresh** kembali ke halaman terbaru.
Kursor yang terhapus memerlukan penyegaran; riwayat yang tidak tersedia tidak
direpresentasikan sebagai jejak kosong yang sehat. Detail terstruktur dibatasi dan
kredensial disunting baik saat penulisan maupun pembacaan, termasuk array bersarang
dari catatan yang lebih lama. Placeholder historis `[object]` tidak dapat memulihkan
informasi yang tidak pernah disimpan.

Akses menggunakan menu aksi akun yang ringkas, referensi peran yang dapat diciutkan,
dan pencarian izin yang dapat dibersihkan dengan status tidak ada kecocokan yang
eksplisit. Izin tetap berasal dari daemon; penataan ulang visual tidak mengubah
kebijakan.

Formulir dan menu mewarisi override MUI milik Prism. Dialog mengisi viewport kecil
menggunakan `100dvh`; kontennya menggulir sementara tombol aksi tetap dapat dijangkau.
Label menu yang panjang membungkus ke baris baru, pasangan formulir bertumpuk pada
jendela kecil, dan aksi akun sekunder mengembalikan fokus keyboard ke pemicunya saat
ditutup. Buka dialog konfirmasi untuk meninjau suatu operasi; sekadar membuka menu atau
formulir tidak mengeksekusinya.

Pemilihan workspace menggunakan menu MUI dan jarak Prism yang sama seperti aksi baris,
kontrol Select, dan menu konteks. Grup menu memiliki jarak pembatas yang simetris, dan
menu menggulir di dalam viewport sebagai satu wilayah keyboard tunggal. Tombol panah
berpindah antar-item; Home/End menjangkau ujungnya. **Add project** membuka formulir
pendaftaran yang ada dan hanya ditawarkan dengan `OmnitronProject.addProject`; membuka
formulir tidak mendaftarkan apa pun.

Jalankan seluruh pengujian Console dengan `pnpm --dir apps/omnitron/webapp test`.
Perintah ini mencakup pengujian `test/webapp` maupun pengujian `webapp/src` yang
ditempatkan berdampingan menggunakan alias yang sama dengan rangkaian paket, termasuk
titik koneksi node topologi yang sebenarnya.

Console meneruskan `omnitronTheme` bersama dari Prism ke `PrismProvider`. Tema ini menyediakan permukaan terang dan gelap, geometri komponen, serta status interaksi.

## Workspace otomasi {#automation-workspace}

Administrator menggunakan **Pipelines** untuk menyunting dependensi tugas, memilih target eksekusi, dan meninjau definisi persisnya sebelum memulai eksekusi. Buka eksekusi yang tercatat untuk memeriksa langkah-langkah dan keluarannya. [Eksekusi dan pemulihan pipeline](./automation.md)

**Flows** menghubungkan sumber, keputusan, dan keluaran. Administrator dapat menguji contoh event dan memeriksa efek yang diusulkan sebelum mengaktifkan grafik di workspace yang dipilih. [Membangun alur event](./flows.md)

**Agent Studio** menghubungkan operator ke tim melalui konektor langganan lokal. Di workspace sistem, sebuah wawancara dapat merekomendasikan pemula proyek (project starter). Di workspace proyek, percakapan dimiliki oleh proyek tersebut dan dapat dibatasi ke satu stack. Operator meninjau proposal tersebut. Pembuatan dan deployment file menggunakan izin serta proses peninjauan dari layanannya masing-masing. [Coba Agent Studio](./studio.md#try-agent-studio)

## Konfigurasi watch {#watch-configuration}

Mengaktifkan kembali watch menggunakan konfigurasi boot atau muat ulang terakhir yang diterima oleh daemon, termasuk konfigurasi yang dipilih dari proyek terdaftar. Fitur ini tidak menemukan kembali konfigurasi yang tidak terkait dari direktori kerja pemanggil. Watcher build untuk aplikasi terdaftar muncul dalam status watch yang sama dengan watcher file klasik.

Pembacaan definisi, build awal, dan pembangunan ulang watch menyelesaikan label
sumber kompiler dan diagnostik secara relatif terhadap entri sumber. Proses ini tidak
bergantung pada direktori kerja proses pengendali. Sumber paket workspace
dikompilasi di bawah kebijakan resolusi yang sama; paket yang terpasang tetap
mempertahankan identitas dependensi runtime-nya.


## Workspace file {#file-workspace}

[File](./files.md) menyediakan dua lokasi node bertab yang independen, penyuntingan teks yang diperiksa versinya, dan penyalinan lintas node yang tahan lama. Tab Prism dan viewport tabel berbagi shell Console; CodeMirror hanya dimuat saat dokumen dibuka. Jendela yang sempit mempertahankan kedua panel di balik sakelar A/B. Ekspor bawaannya adalah `/`, dibatasi oleh otorisasi administrator dan akun OS daemon; konfigurasi node dapat membatasi root, menjadikannya hanya-baca, atau menonaktifkan akses. Memilih satu direktori menampilkan mode file-arsip dan kemas-dan-pulihkan secara eksplisit, dengan format yang diperiksa pada node yang dipilih. Progres transfer membedakan snapshot, pengodean, byte jaringan, pemulihan, dan publikasi yang belum selesai; kegagalan pembersihan mempertahankan aksi coba ulang khusus.


## Kontrak API bersama {#shared-api-contracts}

Console dan CLI berbagi kontrak wire yang diekspor oleh `@omnitron-dev/omnitron/dto/services`. Cakupan cadangan, kueri audit, kesehatan node, progres rollout, dan progres build rilis dideklarasikan di lapisan DTO umum; implementasi daemon mengonsumsi definisi yang sama. Ekspor tipe layanan yang sudah ada tetap tersedia demi kompatibilitas. Pemeriksaan tipe Console tidak memuat implementasi daemon, basis data, atau layanan, dan pengujian regresi grafik kompiler menegakkan batasan tersebut.

## Memublikasikan pembaruan Console {#publishing-console-updates}

Dari checkout sumber, `pnpm --filter @omnitron/console build` melakukan pemeriksaan tipe dan membangun ke direktori sementara sebelum memublikasikan. `omnitron webapp build` menggunakan jalur yang sama. Ini tidak pernah membiarkan Vite mengosongkan direktori yang sedang dilayani oleh nginx.

Aset ber-hash dimasukkan sebelum HTML baru digantikan secara atomik, sementara direktori yang di-mount tetap di tempatnya. URL yang sudah ada tidak dapat mengubah byte-nya. Publisher mempertahankan setidaknya tiga generasi dan masa tenggang tujuh hari; pembersihan hanya menghapus file yang tercatat dalam ledger publikasinya yang byte-nya tidak berubah. Ini tidak pernah memangkas file yang tidak terkait. Ledger dan exclusive writer lock berada di samping `dist`, di luar web root. Publisher yang dihentikan paksa meninggalkan lock beserta PID-nya untuk diperiksa; pastikan proses tersebut telah berhenti sebelum menghapusnya.

Runtime freezer menolak paket yang berisi direktori `webapp` tanpa `webapp/dist/index.html`. Sertakan Console prebuilt yang lengkap sebelum membekukan; paket yang sengaja dibuat headless menghilangkan `webapp` sepenuhnya. Jangan pernah mengubah runtime yang sudah disegel untuk menambahkan aset yang hilang: siapkan artefak yang lengkap, verifikasi, lalu aktifkan melalui alur kerja [serah terima backend](./backend-handoff.md) dan rekonsiliasi kontainer Console dengan `omnitron webapp start`.

Hanya respons aset yang berhasil yang di-cache: URL ber-hash konten bersifat immutable; aset tanpa hash memerlukan revalidasi setelah satu jam. Respons yang gagal, termasuk chunk yang hilang (404), menggunakan `Cache-Control: no-store`. Hal ini mencegah file yang hilang sementara membuat browser tetap berada pada rute yang gagal setelah pemulihan. Browser yang meng-cache kegagalan semacam itu dari versi lama mungkin memerlukan hard reload.

Tab yang terbuka mempertahankan build yang telah dimuatnya. Console membandingkan ID build-nya dengan versi di `/console-version.json` menggunakan [monitor pembaruan Prism](../frontend/prism/components.md#update-notices). Dua pemberitahuan menawarkan **Reload** karena alasan yang berbeda.

- **Console update available.** Server melaporkan ID build yang berbeda.
- **This page could not load.** Sebuah sumber daya gagal dimuat. Periksa koneksi sebelum berasumsi bahwa build baru tersedia.

Rute yang gagal tetap membiarkan editor dan terminal yang terbuka ter-mount. Simpan draf Anda dan periksa operasi yang tertunda sebelum memilih **Reload**. Penjaga perubahan yang belum disimpan milik editor file juga berlaku untuk reload eksplisit. Console tidak me-refresh halaman atau mengulang perintah secara otomatis.

Dari root sumber Omni, gunakan `pnpm exec xec build-console --out-dir` dengan tujuan baru untuk memeriksa, mem-bundle, dan memberi stempel pada kandidat. Untuk memublikasikan dari checkout yang telah ditinjau, jalankan perintah berikut. Perintah ini membangun ulang dan memperbarui `webapp/dist` milik checkout tersebut.

```bash
pnpm exec xec build-console
```

Simpan checkout yang telah ditinjau sebelumnya, lock, dan aset untuk pemulihan. Pembaruan khusus Console tidak me-restart daemon, aplikasi, atau worker eksperimen. Memperbarui kode backend tetap merupakan [operasi pemeliharaan daemon](./daemon.md#updating-a-source-runtime) yang terpisah.

Console mengonfigurasi mesin grafik yang digunakan oleh Prism dengan perender garis/area dan batang, legenda, interaksi papan ketik, bilah alat, ekspor, dan anotasi. Konsumen Prism lainnya tetap menggunakan mesin bawaannya. Tambahkan impor grafik lebih lanjut di `src/charts.ts` milik Console saat memperkenalkan jenis grafik lain. Chunk MUI/Emotion mempertahankan urutan inisialisasi sumber; uji aplikasi hasil build di browser setelah mengubah aturan chunking, bukan hanya dengan kode keluar bundler yang berhasil.

Rangkaian regresi publisher mencakup penggantian HTML yang terinterupsi, aset tab terbuka yang ada, konflik URL immutable, dan retensi terbatas. Jalankan dengan `pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Cakupan historis dalam diagnostik node {#historical-coverage-in-node-diagnostics}

Pembacaan replikasi memisahkan antrean saat ini yang sehat dari cakupan sebelum tanda terima tahan lama (durable receipt) ada. Perluas **History before receipts · coverage and gaps** untuk melihat setiap rentang sumber yang diaudit, baris yang diperiksa/diharapkan, catatan yang ada dan yang dipulihkan, waktu verifikasi, presisi yang dipertahankan, serta riwayat sebelumnya yang tidak tersedia. Ini menggunakan bukti yang sama dengan `omnitron node check`; lihat [prosedur pemulihan](./cluster.md#history-before-delivery-receipts).

Ketika pemulihan yang telah ditinjau menutup celah yang diketahui, pengungkapan (disclosure) menampilkan penjelasannya, waktu verifikasi, dan sumber bukti yang terpisah. Audit asli tetap tersedia; tidak ada peringatan yang belum terselesaikan yang dihapus oleh pembacaan antrean saat ini yang berhasil.


### Tail log langsung dan riwayat lengkap {#live-log-tail-and-complete-history}

Kartu aplikasi dimulai dengan hingga 200 entri log. Dengan kursor, live tail melakukan polling setiap interval dua detik dengan jendela terbatas hingga 50 kejadian yang cocok per polling dan mempertahankan hingga 2.000 baris di browser. Jendela yang penuh ditandai secara eksplisit: lonjakan (burst) dapat melebihi apa yang ditampilkan oleh tail. Gunakan rentang waktu historis dan paginasi untuk catatan basis data lengkap yang disimpan, termasuk kejadian yang datang terlambat dengan stempel waktu sumber lebih awal. Indikator penangkapan/jurnal dan pengakuan basis data menggambarkan penyimpanan tahan lama secara independen dari tampilan terbatas ini. Indikator ingesti yang sehat bukanlah klaim bahwa setiap baris yang tersimpan saat ini tampil di layar.


### Rilis dan deployment saat ini {#releases-and-current-deployments}

Tampilan **Deployment state** pada Releases dan detail stack menggabungkan inventaris proyek yang ada dengan riwayat deployment. Tampilan ini menunjukkan jumlah aplikasi aktual yang sedang berjalan/terkonfigurasi dan keterjangkauan node untuk setiap stack. Deployment terakhir yang tercatat diberi tanggal dan ditautkan secara terpisah. Jumlah artefak yang disimpan oleh controller menggunakan filter proyek yang dipilih. Membangun artefak tidak memulai stack.

**History: test** adalah label historis yang netral. **Git: no remote branch** menggambarkan pengamatan kontrol sumber pada waktu build, bukan deployment lokal. Proses yang tidak membuktikan rilisnya saat ini menampilkan **Current release not reported**. Pembacaan yang gagal dan node yang tidak dapat dijangkau tetap berstatus tidak diketahui. Penyegaran inventaris menggunakan kembali penyimpanan ruang kerja bersama; mengganti proyek membuang jawaban yang datang terlambat dari ruang kerja lama.

Tanda terima peluncuran terverifikasi muncul secara terpisah dari riwayat deployment, dengan cakupan per node dan alasan konkret untuk bukti yang hilang atau bertentangan. **Inspect installed files** memulai perbandingan baca-saja secara eksplisit terhadap arsip yang disimpan. Tindakan ini menunjukkan progres dan menjaga hasil berstempel waktunya tetap terpisah dari identitas peluncuran: file terinstal yang dimodifikasi, rilis dasar yang ambigu, dan backend node yang tidak didukung tidak menjadi rilis berjalan yang terverifikasi. Entry point yang cocok diberi label sebagai pemeriksaan parsial, bukan integritas instalasi penuh.

`omnitron release status <project>` menggunakan model baca yang sama; tambahkan `--inspect-installed` untuk perbandingan disk sesuai permintaan yang sama. Lihat [Rilis dan verifikasi](./releases.md#understand-what-is-built-and-what-is-running) untuk batasan bukti, JSON, dan kode keluar.

## Lihat juga {#see-also}

- [CLI](./cli.md) — permukaan operator yang sama dari terminal
- [Referensi layanan](./services-reference.md) — setiap RPC yang dikonsumsi oleh webapp
- [Arsitektur](./architecture.md) — posisi webapp dalam arsitektur
- [Prism](../frontend/prism/index.md) — menyediakan klien RPC `@omnitron-dev/prism/netron` yang digunakan webapp, beserta komponen UI pilihan (sebagian besar UI menggunakan MUI)
- [netron-browser](../frontend/netron/browser.md) — transport RPC browser dasar yang menjadi fondasi klien netron milik Prism

---
sidebar_position: 11
id: "id/omnitron/console"
slug: "/id/docs/omnitron/console"
title: "Konsol web"
description: "Temukan aplikasi yang tepat, baca kesiapan dan metrik secara bersamaan, lalu bandingkan tampilan Konsol dengan pemeriksaan CLI baca-saja."
locale: "id"
canonicalId: "omnitron/console"
canonicalSha256: "cac1d7ae68945a92"
---

# Konsol web {#web-console}

Console membantu Anda menjawab dua pertanyaan yang berbeda. **Apakah prosesnya sedang online?**
Periksa instance dan generasinya. **Apakah proses tersebut dapat melayani trafik?** Periksa
pemeriksaan kesiapan aplikasi dan observasi terbarunya.

Pada instalasi yang Anda operasikan, jalankan `omnitron webapp status` terlebih dahulu. Saat
Console sedang berjalan, buka URL dalam laporan tersebut lalu masuk. Pintasan
`omnitron webapp open` juga dapat memulai Console sementara jika sedang berhenti.
Gunakan perintah status untuk pemeriksaan baca-saja.

Panduan ini mengikuti [Console 0.4.45](https://github.com/omnitron-dev/omni/tree/v0.4.45/apps/omnitron/webapp).
Console menggunakan layanan RPC Netron yang sama dengan CLI. Workspace yang dipilih
dan izin Anda menentukan data serta tindakan apa saja yang tersedia.

## Membaca peringatan {#read-a-warning}

Tangkapan layar berikut menggunakan data sampel dari build pratinjau Console.
Bandingkan stack, kesiapan, dan metriknya. Pilih gambar untuk membukanya dalam ukuran penuh.

<ConsoleGuide hydrate="visible" locale="id" />

1. Di **Sample → staging → Overview**, bandingkan **Process** dan **Health**
   untuk `search`. Ketujuh aplikasi sedang online. Satu di antaranya melaporkan peringatan.
2. Buka **search → Overview**. Empat dari lima pemeriksaan lolos. Antrean indeks
   melaporkan 42 dokumen menunggu, dengan yang paling lama berada di antrean sejak 35 detik lalu.
3. Buka **Metrics**. Tiga permintaan telah mengembalikan 5xx sejak proses
   dimulai. Tile latensi mencakup 60 detik dan grafik menampilkan lima
   menit. Anda tidak dapat menentukan waktu terjadinya galat hanya dari total tersebut.
4. Gunakan **View logs** pada ikhtisar aplikasi untuk memeriksa interval
   di sekitar peringatan. Periksa apakah antrean mulai
   berkurang sebelum Anda mempertimbangkan restart. Jumlahnya saja tidak dapat memberi tahu Anda
   apakah pengindeksan telah terhenti.

Untuk tampilan kedua dari stack yang sama, gunakan
[pembuat perintah baca-saja](./cli.md#inspect-one-stack) dengan proyek
`sample` dan stack `staging`. Jika salah satu nama berbeda dari target Anda saat ini,
beralihlah ke workspace yang sesuai terlebih dahulu.

### Peluncuran mana yang sedang saya baca? {#which-launch}

Pada kartu aplikasi lokal, baca **Runtime → Generation** bersama
handle controller dan ID proses. Sebuah aplikasi dapat mempertahankan namanya di seluruh
restart. Periksa ketiga panel berikut sebelum menarik kesimpulan.

| Panel | Cakupan pembacaan | Langkah selanjutnya |
| --- | --- | --- |
| **Overview** | Status proses dan kesiapan bersifat terpisah. Laporan dari generasi yang berbeda tidak dapat memverifikasi peluncuran ini. | Baca peringatan dan kegagalan terlebih dahulu. Jika laporan kedaluwarsa atau penyegaran gagal, periksa stempel waktunya sebelum mengandalkan hasil sebelumnya. |
| **Logs** | Tail mengikuti handle aplikasi lokal. Ini dapat mencakup beberapa peluncuran. | Bandingkan waktu dengan waktu peluncuran. Gunakan **Pause** untuk membaca jendela yang stabil dan **Refresh logs** untuk mengambil sekali. |
| **Metrics** | Agregat berlaku untuk handle lokal. Riwayat CPU dan memori memerlukan izin terpisah. | Pilih **History**, lalu **Data** untuk nilai terbaru, rata-rata, dan puncak. Tanda hubung berarti tidak ada sampel saat ini. Angka nol berarti nol yang terukur. |

**View logs** memindahkan fokus ke tab Logs. Tandai URL aplikasi
dengan `?tab=logs` atau `?tab=metrics`. Teks pencarian tidak dimasukkan ke dalam URL.
Mengganti panel akan menghentikan pembacaan latar belakang panel sebelumnya.

## Cakupan workspace dan stack {#workspace-and-stack-scope}

**Omnitron** menampilkan controller dan proses lokalnya. **Projects** membuka registri. Pilih proyek untuk bekerja dengan stack, aplikasi, dan deployment-nya. Halaman seperti **Logs** dan **Topology** tersedia di kedua workspace dan menampilkan inventaris yang sesuai.

Sebagai contoh, misalkan proyek `reports` dan `billing` sama-sama menjalankan aplikasi bernama `api` di stack `dev`. Dari **Overview** sistem, buka baris `reports/dev/api`. Tujuannya adalah `/projects/reports/apps/dev/api`. Header mengidentifikasi proyek dan **Applications** aktif di bilah sisi. Dengan akses inventaris, breadcrumb induk membuka daftar aplikasi. Tautan yang dibagikan, tab baru, dan muat ulang semuanya mengidentifikasi aplikasi yang sama. Tombol Back pada browser mengembalikan Anda ke workspace asal.

Pilih **All stacks** untuk inventaris lengkap suatu proyek. Pilih stack untuk mempersempit daftar, misalnya `/projects/reports/apps?stack=dev`. Detail stack memiliki alamatnya sendiri, seperti `/projects/reports/stacks/dev`. Sebuah rilis termasuk dalam proyek build-nya dan dapat memiliki observasi dari beberapa stack. Memilih stack mempersempit observasi tersebut dan menetapkan target deployment awal.

Lencana workspace menghitung jumlah stack proyek. Footer meringkas cakupan saat ini. Pada layar sempit, header hanya menampilkan nama stack saja. Buka pemilih untuk membaca nama yang panjang secara lengkap.

## Penempatan tindakan yang konsisten {#consistent-action-placement}

Kontrol kartu dan baris horizontal menempatkan penghapusan di tepi awal, dengan jarak
ekstra sebelum perintah biasa. Footer kartu menjaga perintah biasa tersebut
tetap bersama di tepi akhir, dan grup akan terlipat ke baris baru pada layar sempit. Kontrol khusus ikon
mengidentifikasi tindakan dan sumber dayanya untuk teknologi bantu.

Menu luapan menggunakan komponen bersama `RowActions`: perintah biasa terlebih dahulu,
perintah destruktif terakhir di balik pemisah. Navigasi papan ketik mengikuti urutan tersebut
dan Escape kembali ke pemicunya. Dialog konfirmasi menempatkan Cancel
sebelum konfirmasi destruktif yang eksplisit. Penyusunan ulang kontrol tidak pernah menghapus
pemeriksaan peran, pembatasan kepemilikan, status nonaktif, atau langkah konfirmasi.

## Satu model papan ketik {#one-keyboard-model}

Console menggunakan tiga tingkat fokus: **Console → wilayah workspace → kontrol**.
Cincin fokus yang terlihat menandai kontrol aktif; pemilihan file tidak bergantung pada
kursor. Palet perintah menggunakan navigasi resmi yang sama dengan bilah sisi.
Perintah papan ketik memanggil tindakan yang ada serta mempertahankan pemeriksaan izin,
dialog konfirmasi, dan status nonaktif.

| Cakupan | Tombol | Tindakan |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Cari halaman atau perintah yang tersedia |
| Console | Ctrl/Cmd+/ | Buka panduan papan ketik |
| Wilayah | F6 / Shift+F6 | Berpindah maju / mundur antar navigasi, alat, tabel, dan workspace |
| Tampilan saat ini | `/`, R | Fokus ke pencarian yang tersedia; segarkan tampilan saat ini |
| Kontrol | Tab / Shift+Tab | Berpindah antar kontrol; tombol panah mengoperasikan tab dan menu |
| Tabel | Up/Down, Home/End, Page Up/Down | Telusuri baris; Enter membuka, Space memilih, Escape kembali ke viewport |
| Daftar file | Tab / Shift+Tab | Masuk ke panel pada daftar file-nya; beralih A/B, termasuk pada layar sempit |
| File | Escape | Beralih antara daftar file dan kontrolnya |
| Daftar file | Shift+Up/Down, Space, Ctrl/Cmd+A | Perluas pilihan, alihkan status pilih file, pilih entri yang dimuat |
| File | Enter, Left/Right, Alt+Left/Right | Buka, direktori induk/terpilih, riwayat direktori |
| File | Ctrl/Cmd+L | Sunting jalur saat ini |
| File | F2, F4, F5, Delete | Ganti nama, buka/sunting, salin ke panel lain, pindahkan ke sampah |
| Logs | Home | Lompat ke log terbaru yang ditampilkan |
| Topology | 0, 1 | Paskan grafik, pulihkan skala yang mudah dibaca |

Memasuki panel file dengan Tab dari bilah sisi, F6, atau fokus terprogram akan mendarat pada
daftar file-nya, sama seperti memilih baris dengan pointer. Tab kemudian beralih antara A/B.
Escape masuk ke alat panel, tempat navigasi Tab biasa tersedia; Escape
kembali ke daftar. Mengeklik input atau pemilih secara sengaja mempertahankan perilaku
aslinya. F6 berpindah antar wilayah workspace, tidak termasuk breadcrumb bersarang.
F6 juga keluar dari input SSH; dalam dialog editor, F6 berputar di antara tab, alat,
dan dokumen dialog tersebut, bukan kontrol latar belakang. Pintasan lain dan input teksnya tetap berada di permukaan tersebut;
Console tidak mencegat perintah yang diketik, teks yang sedang disusun, atau event tombol yang sudah ditangani.
Dialog menangguhkan perintah latar belakang. Workspace Files atau SSH yang dipertahankan dan tersembunyi
tidak dapat menjalankan pintasan untuk halaman lain.

Palet perintah menggunakan `CommandPalette` dari Prism; perilaku tabel dan pencarian bersama
berasal dari `TableViewport` dan `SearchInput` milik Prism. Bagian Console baru harus menggunakan
primitif ini dan `data-keyboard-region` untuk wilayah yang bermakna. Tombol pencarian/penyegaran yang ada
dapat mengekspos `data-console-command`; workspace khusus
mendaftarkan tindakan konteks dengan `useConsoleActions`, yang hanya diaktifkan saat terlihat.
Hindari memasang pendengar keydown global lainnya. Jaga agar callback setiap perintah
digunakan bersama dengan kontrol pointer-nya, dan periksa ulang izin di batas RPC.

## Bukti dependensi dalam topologi {#dependency-evidence-in-topology}

Topologi menggabungkan status proses/kontainer yang terukur dengan hubungan yang dikonfigurasi.
`OmnitronProject.getTopology` menggunakan definisi aplikasi, resolver infrastruktur,
prioritas environment, dan referensi vault stack yang sama dengan pembuat peluncuran.
Diagnostik baca-saja menggunakan metadata bootstrap dan file konfigurasi yang ditangkap;
diagnostik tersebut tidak pernah mengimpor bootstrap aplikasi atau mengompilasi sumber aplikasi. Metadata
dipertahankan di seluruh serah terima backend. Saat tidak ada deklarasi yang ditangkap yang tersedia,
dependensi file/environment tetap ditampilkan dan cakupannya ditandai tidak lengkap.
Fungsi ini mengekstrak endpoint database, Redis, S3, dan layanan yang dideklarasikan serta `dependsOn`.
Tidak diperlukan konfigurasi grafik terpisah. Layanan bersama menerima tautan dari
setiap konsumen; endpoint eksternal menjadi simpul terpisah dengan status **configured / unknown**
hingga terdapat bukti runtime yang independen.
Endpoint loopback lokal dapat dicocokkan dengan kontainer bersama di proyek lain pada
daemon yang sama ketika layanan dan port terpublikasinya mengidentifikasi tepat satu penyedia.
Alamat loopback jarak jauh tetap berada pada simpul fisiknya; kecocokan yang ambigu tetap menjadi
endpoint terkonfigurasi. Tampilan sistem membatasi peringatan cakupan khusus aplikasi pada
aplikasi yang ditampilkannya, sedangkan tampilan proyek mempertahankan cakupan stack-nya.

Pilih sebuah simpul dan buka **Connections** untuk memeriksa penyedia, konsumen, serta
kunci konfigurasi yang membentuk setiap hubungan. Panah menunjuk dari konsumen ke
penyedia; tautan kepemilikan bertuliskan **Provisioned for**. Tautan dependensi putus-putus menggambarkan
konfigurasi, bukan trafik terukur. Userinfo, jalur URL, parameter kueri, hash,
dan kredensial tidak pernah masuk ke respons topologi ini. Definisi yang hilang atau
dukungan backend yang tidak tersedia menghasilkan pesan data tidak lengkap alih-alih
grafik kosong yang tampak lengkap.

Workspace sistem menggabungkan aplikasi dan kontainer daemon ini dengan observasi
stack jarak jauh di seluruh proyek; workspace proyek mempersempit inventaris tersebut. Ini bukan pelacakan paket: koneksi
sembarang yang dibuat hanya di dalam kode aplikasi tidak disimpulkan, dan konfigurasi
saat ini dapat berbeda dari proses yang belum di-restart. Kontainer berwarna hijau
mengonfirmasi kesehatan yang dilaporkannya, bukan koneksi setiap konsumen ke kontainer tersebut.

CLI mengembalikan bukti yang sama:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Jalur konsumen/penyedia menyisakan ruang untuk tautan dan menyusun ulang menjadi satu kolom pada layar
sempit. Memilih sebuah simpul akan menonjolkan koneksinya; inspektor juga menyediakan
representasi tekstual. Control plane muncul sekali sebagai workspace sistem,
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
| Grafik | `Chart` / `useChart` Prism (ApexCharts yang dimuat secara malas) |
| Graf | `@xyflow/react` v13 (topologi, graf dependensi) |
| State | Store `zustand` di `src/stores/` |
| Pemecahan kode | `React.lazy()` per halaman; xterm dimuat bersama SSH; komponen Prism menggunakan subpath eksplisit |

## Tata letak sistem file {#filesystem-layout}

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
  - `pages/` — Bagian Console yang dimuat secara malas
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

Bilah sisi dan palet perintah menggunakan tujuan, izin, serta lima kelompok tugas yang sama (**Workspace**, **Delivery**, **Observability**, **Infrastructure**, dan **Administration**). Header menyediakan pemicu berlabel **Commands** (`Ctrl/Cmd+K`) dan menu **Account** yang menampilkan nama pengguna dan peran Anda, pilihan tema eksplisit (**Light**, **Dark**, **Use system theme**), **Keyboard shortcuts**, serta **Sign out**. Daemon memeriksa setiap pembacaan atau tindakan saat Console memanggilnya. Setelah masuk, buka sumber daya berdasarkan workspace dan nama publiknya. Alamat yang tidak valid atau tidak berwenang menampilkan pemberitahuan tidak tersedia dengan tautan langsung ke halaman arahan pertama yang dapat diakses tanpa memutar ulang kueri yang ditolak; bookmark yang disimpan memvalidasi izin dan stack yang ada sebelum menavigasi.

| Lokasi | Bagian | Contoh URL |
| --- | --- | --- |
| Sistem | Projects, Nodes, Backups, SSH workspace, Files, Traces, Alerts, Access, Audit, System, Settings, dan Owner recovery | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Proyek | Applications dan Stacks | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Keduanya | Overview, Agent Studio, Flows, Releases, Deployments, Pipelines, Logs, Metrics, Topology, Containers, dan Dashboard Builder | `/` dan `/projects/reports`, `/flows` dan `/projects/reports/flows`, `/metrics` dan `/projects/reports/metrics?stack=dev` |

Aplikasi proyek lokal terbuka di bagian **Applications** proyeknya. Deployment jarak jauh membuka stack yang melaporkannya. Proses mandiri dimiliki oleh controller dan dapat diperiksa dari **Overview** sistem. Izin akun untuk memeriksa proses dan izinnya untuk memulai atau menghentikannya diperiksa secara terpisah.

## Halaman demi halaman {#page-by-page}

### Ikhtisar {#dashboard}

Pilih proyek dan stack untuk melihat aplikasinya, termasuk yang teramati pada node jarak jauh. Di workspace sistem, inventaris mencakup proses daemon ini, dikelompokkan berdasarkan proyek terdaftar dalam baris **By project** yang dapat diciutkan (menampilkan jumlah masalah per proyek dan total yang online, dengan grup **Unassigned processes** terpisah) serta tombol alih **List** untuk membandingkan setiap aplikasi secara berdampingan berdasarkan penggunaan sumber daya. Kembali dari halaman detail aplikasi akan memulihkan workspace, baris, pencarian/filter, mode tampilan, dan grup yang diciutkan. Ringkasan menghitung aplikasi online serta stack yang berjalan, dan menjumlahkan CPU serta memori residen yang dilaporkan untuk pilihan tersebut.

Baca **Process** dan **Health** secara bersamaan. Sebuah aplikasi dapat berstatus online sementara probe kesehatannya gagal. **Health unknown** berarti controller tidak memiliki pengamatan. Kegagalan yang terkonfirmasi dan aplikasi yang mengalami degradasi muncul terlebih dahulu. Gunakan kolom pencarian aplikasi (**Filter applications**, Escape menghapus isi sambil mempertahankan fokus) bersama **Needs attention** untuk mempersempit tabel. Aplikasi yang dihentikan menyembunyikan angka placeholder nol untuk CPU, memori, waktu aktif, dan mulai ulang; **Resource distribution** hanya mencakup aplikasi yang online. Jika URL memilih stack yang tidak lagi ada di proyek, Overview menampilkan peringatan dengan **View all stacks**. **Metrics** juga ditautkan langsung dari workspace sistem. Dengan akses yang sesuai, nama lokal membuka aplikasi tersebut dan nama jarak jauh membuka stack yang melaporkannya.

Luaskan **Resource distribution** untuk membandingkan enam pembacaan CPU atau memori terbesar dalam pilihan. Mulai Console 0.4.13, judul dan ikon chevron berbagi satu tombol alih. Pengguna papan ketik dapat memfokuskannya dengan Tab dan mengalihkannya dengan Enter atau Space. Skala mengikuti pembacaan terbesar. CPU dapat melebihi 100% saat beberapa core digunakan. Pembaruan yang gagal mengidentifikasi sumbernya dan mempertahankan pembacaan terakhir yang tersedia. Sebelum pembacaan inventaris pertama berhasil, Console menampilkan kesalahan dan menawarkan **Retry**. Polling berkala dijeda saat tab tersembunyi.

### Daftar & detail aplikasi {#apps-list--detail}

Buka **Applications** di dalam sebuah proyek. Setiap baris mengidentifikasi satu deployment beserta stack, status proses, kesehatan yang teramati, instance, PID, waktu aktif, CPU, dan memorinya. Cari berdasarkan nama aplikasi atau stack, atau filter berdasarkan status proses. Menghapus filter tersebut akan memulihkan inventaris di dalam stack yang dipilih.

Untuk aplikasi lokal, **Overview** menampilkan pengukuran prosesnya, pool proses yang dideklarasikan, status build watch (**Watch off**, **Watch unconfirmed**, percobaan build dibandingkan generasi yang diterima, serta **Last failed update seen here** setelah pemulihan), dan pemeriksaan kesehatan. **Logs** menampilkan entri log dan filter levelnya, terbuka langsung untuk runtime yang dipilih serta mempertahankan filter daftar Anda sebelumnya saat kembali. **Metrics** memuat riwayatnya saat dibuka. Operator dengan izin yang sesuai dapat memulai aplikasi yang berhenti, memulai ulang atau menghentikan aplikasi yang berjalan, atau menyegarkan pengamatan. Penjaga perintah tertunda bersama dalam satu tab mencakup **Applications**, detail aplikasi, dan **Topology** (menahan kunci in-flight per handle sehingga klik bersamaan pada satu proses tidak dapat menggandakan perintah, dan memerlukan generasi peluncuran baru — bukan hanya perubahan PID saja — untuk mengonfirmasi **Restart**); kesalahan tetap terlingkup pada proyek, stack, dan handle tersebut. Jika sebuah perintah habis waktu atau kehilangan konfirmasi RPC-nya, Console menyarankan untuk memeriksa proses sebelum mencoba lagi dan menyegarkan inventaris alih-alih melaporkan kegagalan sebagai kepastian. Tindakan siklus hidup jarak jauh berada pada stack target.

### Stack {#stacks}

**Stacks** menampilkan kartu untuk cakupan saat ini, termasuk status runtime, aplikasi yang online dan terkonfigurasi, serta jumlah node.

Buka sebuah stack untuk memeriksa runtime-nya. Ringkasan menampilkan kesiapan, cakupan (termasuk `X/Y nodes observed` ketika inventaris aplikasi bersifat parsial), kesehatan replikasi (menandai `Check replication on N node(s)` saat node melaporkan tingkat keparahan atau kesalahan terakhir bahkan dengan antrean saat ini), dan setiap kegagalan atau masalah preservasi yang teramati (`Not ready`). **Runtime** mencantumkan aplikasi dan infrastruktur bersama tombol alih **Process details** yang menjaga kolom PID, waktu aktif, dan instance tunggal tetap diciutkan hingga diminta. **Releases & history** memuat bukti peluncuran dan hasil yang tercatat secara lazy saat dibuka serta melakukan polling status rilis hanya selama aktif. **Configuration** menampilkan deklarasi dan kebijakan infrastruktur. Untuk operator dengan izin perubahan, tab ini menjadi **Configuration & actions**. Memulai, men-deploy, dan menghentikan menggunakan jalur peninjauan dan otorisasi normal.

Stack dengan penghentian bertanda tangan yang terkonfirmasi menawarkan **Resume installed apps** kepada operator. Halaman detail menampilkan tanda terima setiap target, aplikasi yang terkonfirmasi, dan alasan kegagalan. Setelah pemulihan parsial atau tanda terima lawas, **Review new stop…** membuka inventaris untuk peninjauan baru. Lihat [Lanjutkan aplikasi terinstal](./projects.md#resume-installed-applications).

**Diagnose**, pada kartu stack atau halaman detailnya, membuka laporan kesiapan sesuai permintaan. Fitur ini terpisah dari Start: ia tidak pernah menyediakan layanan, memulai aplikasi, mengeksekusi perintah kesehatan kontainer, atau menerapkan migrasi. Indikator kemajuan muncul segera; hasilnya membawa waktu pengamatan, alasan masing-masing, dan tindakan selanjutnya. **Needs attention** menyembunyikan pemeriksaan yang telah terverifikasi. Pembaruan yang gagal mempertahankan laporan sebelumnya dan menandainya sebagai kedaluwarsa.

Laporan ini membedakan antara **Verified**, **Planned change**, **Blocked**, dan **Not verified**. Kontainer PostgreSQL yang belum ada dapat menjadi pembuatan yang direncanakan; nama yang dimiliki oleh stack lain atau port yang terpakai merupakan pemblokir. Image yang hilang memerlukan pull; volume bernama yang hilang akan dimulai dalam keadaan kosong. Bind mount yang hilang memblokir startup alih-alih diperlakukan sebagai direktori konfigurasi kosong yang dapat digunakan.

Diagnosis baca-saja menggunakan deklarasi bootstrap yang tersimpan dan konfigurasi aplikasi statis saat ini. Deklarasi yang hilang atau berubah tetap belum terverifikasi. Administrator dapat menggunakan **Refresh declarations…**, yang secara eksplisit mengimpor kode proyek tepercaya dalam proses terisolasi, lalu mengulangi diagnosis. Ini merupakan izin yang terpisah dari izin melihat laporan.

Implementasi pertama memeriksa prasyarat Docker lokal. Untuk stack jarak jauh, fitur ini memvalidasi konfigurasi dan penempatan tetapi secara eksplisit membiarkan prasyarat host target tidak terverifikasi; ia tidak pernah menggunakan Docker workstation ini sebagai bukti untuk node jarak jauh. Gunakan diagnostik Nodes dan `omnitron infra inspect project/stack` untuk bukti RPC dan layanan host pelengkap. Kredensial basis data, skema, migrasi, dan keberhasilan startup aplikasi tetap berada di luar pemeriksaan ini.

Rasio stack dan aplikasi masing-masing berarti **berjalan / terkonfigurasi** dan **deployment online / terkonfigurasi**. Proyek dengan satu stack jarak jauh yang berjalan dan satu stack lokal yang berhenti menampilkan `1/2 stacks`, dan enam aplikasi yang dideklarasikan di kedua stack menampilkan `6/12 apps`. Memilih stack lokal saja menghasilkan `0/1` dan `0/6`. Footer dan dasbor membaca stack dan aplikasi dari respons inventaris yang sama; jawaban yang terlambat tidak dapat menggantikan penghitung workspace lain. Pengamatan yang gagal mempertahankan jumlahnya dengan penanda kedaluwarsa. Menu workspace menampilkan total stack yang terkonfigurasi untuk proyek yang tidak aktif daripada menyajikan status yang tidak teramati sebagai status langsung.

Kartu rilis stack lokal melabeli pilihannya yang persisten sebagai **Release for next start**. Buka **Deploy release…** untuk memeriksa sebuah rilis. **Prepare release** memverifikasi berkas-berkasnya sebelum jendela pemeliharaan. Jika deklarasi kandidat hilang atau kedaluwarsa, administrator dapat memilih **Update declarations…** untuk rilis dan stack tersebut. Dialog memeriksa admisi lagi setelah pengambilan. **Inspect stack** membuka target ketika prosesnya saat ini harus dihentikan. Setelah penghentian yang terkonfirmasi, **Deploy** memulai kode yang dipilih. **Use working tree…** muncul pada stack lokal yang berhenti yang mengizinkan peluncuran dari sumber. Ini memulai stack dari direktori terdaftarnya dan mengubah pilihan untuk mulai ulang di masa mendatang.

Di **Review stop…**, aktifkan **Keep infrastructure** untuk hanya menghentikan aplikasi. Konfirmasinya berubah menjadi **Stop applications**, dan inventaris melabeli sumber daya yang dipertahankan sebagai **Containers kept**. Jika opsi dimatikan, **Stop stack** menghapus daftar **Containers to remove** setelah aplikasi keluar. Mengganti mode akan membuang peninjauan sebelumnya dan memperoleh digest baru; konfirmasi tetap dinonaktifkan saat peninjauan pengganti sedang dimuat, tidak lengkap, atau tidak didukung oleh controller. Seorang viewer dapat memeriksa inventaris yang sama tetapi tidak dapat mengeksekusi penghentian mana pun. Kontainer yang dipertahankan tetap terlihat di diagnostik runtime bahkan ketika status aplikasi adalah **Stopped**. Tidak satu pun mode yang menghapus rilis yang dipilih, dan keduanya menonaktifkan pelanjutan aplikasi otomatis hingga ada perintah start yang eksplisit.

ID yang dipilih adalah maksud peluncuran. Kesehatan aplikasi saat ini dan bukti rilis apa pun dari pemilik menjelaskan eksekusi yang sebenarnya. Catatan transfer atau ID yang dipilih saja tidak dapat memastikan bahwa setiap proses yang berjalan memuat rilis tersebut. Lihat [Sematkan stack lokal](./releases.md#pin-a-local-stack) untuk batasan CLI dan pemulihan data.

### Log {#logs}

Penampil global mencakup log aplikasi lokal maupun yang direplikasi. Pilih satu handle aplikasi secara spesifik dan, secara opsional, node jarak jauh yang terdaftar. Default-nya tetap log daemon; memilih **All Apps** akan menghapus filter aplikasi tersebut.

**Nodes → Diagnostics → Running on this node → Logs** membawa baik aplikasi maupun node registri ke `/logs?app=…&node=…`. Hal ini berfungsi untuk aplikasi yang proyek produksinya tidak terdaftar pada mesin lokal. Diagnostik yang sama menampilkan status kesehatan setiap aplikasi dan pemeriksaan individualnya secara terpisah dari status prosesnya: proses yang online tetap dapat memiliki antrean email yang tidak sehat.

Diagnostik melaporkan transport RPC, autentikasi, kesegaran heartbeat, dan waktu percobaan ulang secara terpisah dari backlog replikasi serta konfirmasi (acknowledgement). Kegagalan pembacaan tetap mempertahankan penyebabnya alih-alih tampil sebagai antrean kosong atau node yang belum diperiksa. Perbaikan historis menampilkan jumlah terverifikasi dan dipulihkan secara terpisah; jurnal rekonsiliasi yang tidak dapat dibaca tetap menjadi peringatan. Interpretasi yang sama tersedia melalui `omnitron node check <id>`; lihat [diagnostik operasional](./diagnostics.md#rpc-connection-and-replication).

Diagnostik memisahkan saluran replikasi dari relai telemetri opsional. Setiap node yang diperbarui mengekspos observasi relainya: controller dapat melaporkan agregator basis data lokal; worker secara eksplisit melaporkan **not applicable** dan mengarah ke replikasi persisten (durable replication). Endpoint yang tidak ada pada backend versi lama tetap berstatus **unavailable**, begitu pula kesalahan autentikasi dan konektivitas. CLI dan Console menafsirkan kontrak yang sama; ketiadaan data tidak pernah diubah menjadi pembacaan sehat atau tanpa kehilangan (zero-loss) yang dibuat-buat.

Mode langsung (live) melakukan polling pada `OmnitronLogs.streamLogs`; rentang waktu dan halaman yang lebih lama menggunakan `queryLogs`. Keduanya menerapkan filter node, aplikasi, level, dan label yang sama. Paginasi riwayat membekukan batas `from` dan `to` serta membaca ulang baris batas pada setiap halaman; jika riwayat bergeser di bawah kursor, Console akan meminta Anda menyegarkan tampilan daripada melewati atau menduplikasi entri. Menghapus filter tetap mempertahankan parameter URL proyek dan stack yang dipilih. Pencarian aplikasi, node, dan pesan tetap terlihat. **Filters** membentangkan label, level, rentang waktu, dan perintah CLI yang dapat disalin; angkanya menunjukkan grup filter lanjutan yang aktif meskipun panel sedang diciutkan. Menciutkan panel ini tidak mereset kueri. Pesan menempati baris terpisah pada layar sempit dan dapat dibentangkan dengan Enter, Space, atau pointer, termasuk entri tanpa metadata terstruktur. Warna teks dan tingkat keparahan mengikuti tema terang atau gelap yang aktif.
Pencarian mencocokkan teks pesan secara harfiah pada rekaman yang tersimpan. Filter level mencocokkan setiap level yang dipilih secara persis pada tampilan langsung maupun historis. Pilih `unknown` untuk menemukan pesan yang sumbernya tidak menyertakan tingkat keparahan yang dapat dikenali. Untuk pilihan yang sama pada node jarak jauh, gunakan `omnitron logs <app> --node <node> --level unknown`. Filter CLI berperingkat seperti `--level warn` juga menyertakan tingkat keparahan yang lebih tinggi. Bentangkan sebuah baris untuk memeriksa node sumbernya, metadata terstruktur, dan—ketika `traceId` tersedia—langsung melompat ke trace terdistribusi tersebut di **Traces** tanpa kehilangan filter log Anda.

Kontrol salin menyediakan `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` untuk cakupan aplikasi/node yang dipilih. Filter pencarian, level, dan waktu tidak disertakan dalam perintah dasar tersebut; `--grep` pada CLI adalah ekspresi reguler. Gunakan **Clear filters** untuk menghapus filter log yang aktif tanpa kehilangan workspace yang dipilih.

Administrator yang perannya mencakup `OmnitronTelemetry.previewReset` dan `OmnitronTelemetry.resetHistory` juga melihat **Reset history** pada **Logs**. Konfirmasi tersebut menggunakan `ReviewDialog` milik Prism dengan frasa konfirmasi yang diketik (`RESET LOGS` atau `RESET BOTH`) dan menawarkan **Check audit record** jika balasan konfirmasi hilang, sesuai dengan [`omnitron telemetry reset`](./cli.md#telemetry-reset).

### Metrik {#metrics}

**Metrics** menggunakan grafik Prism untuk CPU dan memori residen, dengan jendela waktu 5 menit, 15 menit, dan 1 jam. Bucket masing-masing berupa rata-rata 10 detik, 30 detik, dan 1 menit. Label waktu menggunakan zona waktu lokal browser; nilai byte menggunakan unit biner (KiB, MiB, GiB). CPU tidak dibatasi pada 100%.

Di workspace sistem, kartu-kartu merangkum proses milik controller. Di dalam proyek, kartu tersebut menghitung aplikasi dalam stack yang dipilih, menggunakan inventaris yang sama dengan **Applications**. Riwayat mempertahankan identitas metrik, aplikasi, dan node pelapor. Alias stack jarak jauh diselesaikan dari deployment stack dan registri node; nama aplikasi yang cocok pada mesin lain tidak disertakan. Total aplikasi merupakan default; garis child-process bersifat opt-in dan tidak boleh ditambahkan ke total induk.

- Pilih chip seri dengan pointer atau keyboard untuk menyembunyikan/menampilkannya, dan bandingkan sumber CPU serta memori berlabel secara langsung (termasuk pembacaan ringkas yang aksesibel pada viewport seluler).
- **Data** membuka tabel yang dapat digulir dengan keyboard berisi nilai terbaru, rata-rata, puncak, jumlah sampel, dan waktu sampel terakhir. Rata-rata dan puncak menggambarkan bucket yang dikembalikan, bukan nilai ekstrem tingkat kejadian mentah.
- Bucket yang hilang memutus garis grafik. Jendela waktu yang kosong dan kueri yang gagal memiliki status berbeda; penyegaran yang gagal mempertahankan grafik sebelumnya dengan peringatan yang terlihat.
- **Live** mengontrol polling 10 detik. Penyegaran manual tetap tersedia. Mengubah cakupan atau jendela waktu akan memuat pilihan tersebut satu kali meskipun Live dijeda.
- Ingesti log secara eksplisit berlaku di seluruh daemon. Panel **Log store** opsional menampilkan jumlah kumulatif untuk semua proyek, terlepas dari jendela waktu yang dipilih. Pemindaian penyimpanannya hanya berjalan saat panel dibentangkan, paling banyak satu kali per menit secara otomatis.
- Administrator dengan `OmnitronTelemetry.previewReset` dan `OmnitronTelemetry.resetHistory` dapat membuka **Reset history** dari **Metrics** untuk melihat pratinjau dan memotong riwayat metrik controller (`RESET METRICS` atau `RESET BOTH` di `ReviewDialog`), dengan **Check audit record** tersedia jika respons tidak diketahui.

Gunakan [Dashboard Builder](#dashboard-builder) di salah satu workspace untuk menyusun panel. **Metrics** dan **Dashboard Builder** berbagi satu pembaca riwayat yang sama, sehingga mengubah rentang waktu tidak mengambil ulang inventaris proses, jumlah log, atau status penyimpanan.

### Topologi {#topology}

Tindakan **Workspace** membuka [editor target](./topology.md): draf berversi, validasi penempatan, panel **Replica capacity** (dengan **Add replicas to draft** ketika `capacity` stack dideklarasikan), bukti koneksi, dan penerimaan yang ditinjau. Target yang diterima terpisah dari konfigurasi deployment dan restart; migrasi runtime tidak dijalankan oleh editor.

`/topology` adalah diagram deployment yang dibangun dari `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status`, dan `OmnitronInfra.listContainers`. Halaman ini menampilkan mesin, aplikasi, layanan yang diprovisikan, dan gateway dari stack yang dipilih. Garis penghubung (edge) merepresentasikan kepemilikan/ketergantungan layanan yang dideklarasikan, bukan lalu lintas jaringan yang diamati. Pembacaan yang tidak lengkap diberi label secara eksplisit.

Grafik terbuka pada skala yang mudah dibaca (100% saat satu kartu muat), alih-alih mengecilkan setiap deployment ke dalam jendela. Kartu Prism yang ringkas menampilkan nama, status, dan pembacaan utama; daftar proses, pengidentifikasi image, dan konfigurasi lengkap tetap berada di inspektor. Grafik ketergantungan menggunakan jalur konsumen/penyedia dengan celah perutean yang jelas; pada layar sempit jalur tersebut menjadi satu kolom. Grafik tanpa bukti ketergantungan menggunakan grid yang ringkas. Inspektor Connections menjelaskan bukti untuk setiap tautan.

Toolbar menyediakan pencarian node, tampilan grafik dan daftar, zoom, kunci penempatan, layar penuh, dan penyegaran. **Fit graph** menampilkan setiap node. Klik persentase untuk kembali ke skala yang mudah dibaca. Seret kanvas untuk menggeser, cubit untuk memperbesar/memperkecil, atau tahan Ctrl/Command sambil menggulir untuk zoom. Saat kanvas memiliki fokus, tombol panah menggeser, `+` dan `-` melakukan zoom, `0` menyesuaikan grafik ke layar, dan `1` memulihkan tampilan yang mudah dibaca. Minimap memiliki inset di sekitar viewport-nya dan muncul ketika kanvas memiliki ruang yang cukup, termasuk saat inspektor terbuka.

Seret kartu untuk mengubah posisinya. Kartu yang terfokus bergerak dengan tombol panah. Tahan Shift untuk menggesernya lebih jauh. **Lock node positions** mencegah perpindahan yang tidak disengaja. Penempatan bertahan melewati polling dan muat ulang di browser ini untuk proyek dan stack yang dipilih. **Arrange nodes** menghapus penempatan tersebut dan memulihkan tata letak responsif. Mencari atau memilih node membawanya ke dalam tampilan pada skala yang mudah dibaca. Memindahkan kartu hanya mengubah posisinya di peta.

Tautan yang dideklarasikan menggunakan port yang berbeda dan membelok di sekitar kartu yang menghalangi. Ketergantungan bersama menggunakan jalur terpisah. Koneksi antar kartu di kolom yang sama menggunakan ruang kosong di sampingnya. Kanvas lebar menempatkan grup deployment berdampingan. Layar sempit menampilkan satu kolom. Pilih node untuk menyorot tautan langsungnya atau pilih **Focus links** untuk mengisolasinya. Buka **Connections** untuk melihat bukti yang tercatat. Jika sebuah kartu menghalangi rute, relasinya tetap tersedia dalam daftar ini.

Memilih node akan membuka inspektor di samping grafik pada jendela lebar dan modal sheet pada jendela sempit. Tab Prism menawarkan ringkasan, koneksi, konfigurasi, metrik, dan log yang tersedia. Riwayat CPU/memori untuk aplikasi lokal berasal dari layanan metrik, bukan dari sampel yang dibuat-buat saat laci (drawer) dibuka. Pembacaan diperbarui melalui polling; mengubah cakupan akan menghapus pilihan lama. Kapasitas host yang tidak diketahui tidak dirender sebagai gauge. Kontrol siklus hidup lokal mengikuti izin Console; aplikasi jarak jauh tetap dikelola melalui stack pemiliknya.

### Kontainer {#containers}

`/containers` di workspace Omnitron menampilkan inventaris Docker controller ini, termasuk kontainer control-plane dan yang belum ditetapkan. Di dalam proyek, **All stacks** menampilkan kontainer lokal yang dimiliki proyek tersebut serta tautan ke stack jarak jauhnya. Pemilihan stack lokal mempersempit tabel ke label kepemilikan yang terdaftar. **Local total** menghitung baris dalam cakupan tersebut.

Memilih stack jarak jauh atau klaster menampilkan infrastruktur baca-saja yang dikelompokkan berdasarkan node, dengan observasi yang sama seperti halaman detail stack. Setiap baris yang tersedia menampilkan layanan dan kontainer, beserta port, siklus hidup, kesehatan, dan pengaturannya yang dilaporkan. Sebuah node dapat melaporkan inventaris kosong. Inventaris yang tidak tersedia menampilkan cakupannya dan alasan apa pun yang dilaporkan. Bentangkan **Configured services** untuk memeriksa deklarasi yang status runtime-nya belum diamati.

Akses langsung memuat lokasi stack yang hilang melalui store proyek bersama. Lokasi yang tidak diketahui menampilkan status memuat; pembacaan yang gagal menjelaskan kegagalannya dan menawarkan opsi Coba Lagi (Retry). Halaman ini tidak pernah memperlakukan metadata stack yang tidak tersedia sebagai bukti bahwa tidak ada stack jarak jauh. Bilah status mengelola penyegaran berkelanjutan, dan pembaca konkuren berbagi satu permintaan.

Inventaris menampilkan status yang diamati, image, kesehatan, port yang dipublikasikan, dan cakupan. **Not reported** tidak menetapkan status kesehatan, dan **Not ready** memeriksa probe kontainer native terbaru (`probeIssue`) secara independen dari kesehatan Docker agregat. Buka **Check space** untuk memeriksa margin volume host, batas penulisan MinIO (dengan penjaga snapshot kedaluwarsa agar estimasi usang tidak dapat digunakan kembali), serta reservasi batch penyimpanan yang aktif atau dijeda. Periksa log dari sebuah baris. Memulai, menghentikan, menghapus, dan memuat log mengikat setiap mutasi ke ID Docker persis milik kontainer yang ditinjau (`expectedContainerId`), menampilkan progres pada kontainer yang terdampak, merekonsiliasi balasan yang belum terkonfirmasi di seluruh penyegaran, dan mencegah tindakan duplikat secara bersamaan sehingga klik yang usang tidak dapat bekerja pada kontainer yang dibuat ulang. Setelah permintaan siklus hidup, Console menyegarkan inventaris yang diamati sebelum mengaktifkan tindakan lain. Timeout atau RPC yang terputus berarti konfirmasi (acknowledgement) tidak tersedia: operasi mungkin sudah selesai. Console menampilkan ketidakpastian tersebut dan tidak pernah mengulang mutasi secara otomatis. Jika penyegaran juga gagal, tabel mempertahankan inventaris terakhir dengan kesalahan baca terpisah; periksa status saat ini sebelum mencoba lagi. Kegagalan lainnya tetap mempertahankan alasan yang dilaporkan. Tindakan siklus hidup tetap mematuhi peran dan kepemilikan. Indikator **Read only** menjelaskan pembatasan klaster atau platform; arahkan fokus ke indikator tersebut untuk memeriksa alasannya.

### Penerapan {#deployments}

Buka **Deployments** di ruang kerja sistem untuk melihat transfer dan start yang tercatat di seluruh proyek. Pilih proyek atau stack untuk mempersempit tabel. Stack yang tercatat dengan pemilik yang diketahui akan tertaut ke stack proyek tersebut. Buka **Stacks** untuk memeriksa statusnya saat ini, **Releases** untuk memilih build, atau **Audit** untuk melihat riwayat peristiwa lengkapnya.

Tabel default menampilkan start terbaru yang tercatat per stack, termasuk sumber, aktor, dan rilisnya apabila tercatat. Hal ini tidak membuktikan apa yang sedang berjalan saat ini. Tabel aplikasi lama (legacy) yang terpisah menyimpan catatan yang lebih lama, yang label versi yang diminta serta status keberhasilannya tidak menetapkan penerapan artefak. Jalur mutasi lamanya dinonaktifkan baik di RPC maupun di Console; gunakan alur kerja rilis/stack untuk melakukan penerapan atau kembali ke rilis sebelumnya.

Observasi transfer mengikuti proyek dan stack yang dipilih, termasuk konfigurasi yang diimpor. Setiap baris menampilkan node, aplikasi, fase terakhir, dan pesan diagnostik. **Transfer details** menampilkan ID operasi, waktu observasi, dan ID rilis apa pun. Observasi yang usang atau terinterupsi menunjukkan bahwa penyelesaiannya tidak diketahui. Controller versi lebih lama dapat mengembalikan observasi tanpa atribusi, yang memiliki daftar terpisah yang dapat diperluas. Halaman ini hanya meminta tampilan yang diizinkan bagi pengguna saat ini. CLI mengekspos observasi yang sama melalui `omnitron stack progress`.

### Peringatan {#alerts}

Buka **Alerts** di navigasi global untuk melihat peringatan di semua ruang kerja. Saat bilah status menampilkan jumlah peringatan yang sedang aktif (*firing*), pilih angka tersebut untuk langsung membuka **Active Alerts** di `/alerts#firing`. Hal ini juga berfungsi dari ruang kerja proyek. Tautan bilah status memerlukan izin untuk membaca ringkasan peringatan, peringatan aktif, dan aturan.

Notifikasi desktop dan suara menggunakan izin baca peringatan aktif. Pembacaan pertama yang berhasil akan mencatat peringatan apa saja yang sudah aktif. Peringatan berikutnya pada atau di atas tingkat keparahan yang dipilih di **Settings** dapat memberi tahu Anda dari halaman mana pun, termasuk tab latar belakang. Mencabut akses atau keluar (*sign out*) akan membuang pembacaan yang tertunda. Sesi yang baru diberi otorisasi dimulai dengan daftar peringatan aktifnya sendiri.

Daftar aktif menampilkan hingga 100 peringatan aktif terbaru, beserta tingkat keparahan, pesan, dan waktu aktifnya. Peringatan yang telah diakui (*acknowledged*) tetap berada di dalam daftar hingga teratasi. Jika peringatan sudah bersih sebelum Anda membuka tautan, bagian tersebut menunjukkan bahwa tidak ada peringatan aktif. Mengakui peringatan dan mengedit aturannya masing-masing memerlukan izin yang sesuai; pembaruan dan penghapusan aturan mengirimkan `expectedRevision` optimistik sehingga pengeditan bersamaan gagal secara bersih alih-alih saling menimpa secara diam-diam.

Laci **Notifications** terpadu (dibangun dengan `NotificationCenter` milik Prism) menggabungkan notifikasi peringatan dan alur (*flow*) dalam satu umpan serta menyinkronkan tanda terima baca pribadi per akun di seluruh tab melalui `OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead`, dan peristiwa dorong `daemon.inbox_changed`. Dialog peninjauan menggunakan `ReviewDialog` milik Prism sehingga judul dan tindakan konfirmasi tetap terlihat saat menggulir inventaris yang panjang.

### Pipeline {#pipelines}

Buka **Pipelines** untuk mengedit definisi dan **Runs** untuk memeriksa langkah-langkah dari eksekusi yang tercatat. Ruang kerja yang dipilih memfilter definisi berdasarkan targetnya saat ini dan eksekusi berdasarkan target yang disimpan saat admisi; Anda dapat mencari eksekusi secara langsung dan memeriksa nama otomatisasi asli setiap eksekusi di samping cakupan targetnya. Definisi dengan target di beberapa stack muncul di setiap ruang kerja yang cocok. Tanda terima lama yang hanya memiliki proyek akan muncul di bawah **All stacks** untuk proyek tersebut. Dari eksekusi yang terinterupsi, gunakan **Inspect remote receipts** untuk memeriksa target atau **Continue remaining steps** untuk melanjutkan pekerjaan yang telah ditinjau.

### Pelacakan {#traces}

`/traces` adalah penampil jejak terdistribusi bercakupan sistem yang didukung oleh `OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace`, dan `OmnitronTraces.getServiceMap`. Bernavigasi dari `traceId` entri log akan langsung membuka dan memuat jejak yang cocok dalam satu kueri sambil mempertahankan konteks navigasi. Kedua RPC daftar dan peta layanan berjalan secara paralel melalui `Promise.allSettled` pada polling 15 detik (dengan penyegaran manual melalui tombol bilah alat atau `R`), sehingga kegagalan di salah satu endpoint akan memunculkan peringatan tanpa mengosongkan tampilan lainnya.

Filter daftar jejak terbaru (hingga 50 jejak yang cocok, dipaginasi melalui `AdminDataTable`) berdasarkan **Service**, **Operation**, dan **Min duration (ms)**, atau atur ulang semua filter dalam satu klik. Memperluas baris jejak akan membuka hierarki **SpanWaterfall**-nya yang menampilkan layanan setiap span, operasi, bilah lini masa relatif, durasi, serta chip status `ok` / `error`. Di samping daftar, **Service Map** menabulasikan jumlah panggilan sumber-ke-target, latensi rata-rata, dan persentase kesalahan (disorot ketika tingkat kesalahan melebihi 5%).

### Node {#nodes}

`/nodes` — inventaris node armada. Per node:
- Status, nama host, stempel waktu terakhir terlihat.
- Bilah waktu aktif (90 hari segmen hijau/kuning/merah — didukung oleh `getUptimeBar`).
- Waktu pemeriksaan kesehatan terbaru yang tercatat disegarkan bersama status node, secara independen dari agregasi historis yang lebih lambat. Pembacaan riwayat yang tidak tersedia tetap mempertahankan bukti terakhir dan menampilkan peringatan.
- Uji konektivitas SSH.
- Tindakan per node: drain, hapus, edit.
- Mengedit host, port SSH, pengguna, atau metode autentikasi node akan menghapus draf kredensial SSH apa pun yang dimasukkan dan memblokir **Save** hingga kunci atau kata sandi yang terdaftar dipilih secara eksplisit untuk tujuan baru; kunci yang ditemukan tidak pernah dipilih secara otomatis. Mengganti nama node tetap menyimpan kredensialnya yang tersimpan. Mengganti kunci terenkripsi memerlukan frasa sandi baru atau mencentang opsi secara eksplisit untuk menghapus frasa sandi yang tersimpan. Kehilangan akses penemuan kunci hanya membersihkan bidang kunci dan frasa sandi.
- **Diagnose** melaporkan partisipasi kluster, aplikasi node yang tidak sehat (menganggap kedaluwarsa pemeriksaan kesiapan yang usang alih-alih menampilkan kelulusan lama sebagai kondisi saat ini), dan operasi penerima yang diiklankan oleh backend tersebut; filter node yang tidak sehat mempertahankan fokus saat menyelidiki diagnostik bercakupan. Bukti partisipasi yang hilang dari daemon versi lebih lama ditampilkan sebagai tidak diketahui.

Di **Nodes → Managed backend updates**, administrator memilih build dan urutan server. **Stage from controller catalog** mendistribusikan runtime tersegel yang cocok ke setiap server. Persiapan segera mengembalikan tautan dan menampilkan progres kualifikasi. Tinjau kandidat, pemilik, dan target rollback setiap server sebelum memilih **Apply reviewed plan**. Peninjau (*viewer*) dapat membuka kembali tanda terima untuk melihat apa yang telah selesai dan di mana eksekusi berhenti. Lihat [serah terima armada](./backend-handoff.md#upgrade-a-fleet-of-managed-backends) untuk penahapan artefak, perintah CLI, dan pemulihan.

### Pencadangan {#backups}

Buka **Infrastructure → Backups** (`/backups`, cakupan sistem) untuk memeriksa cakupan pencadangan, catatan arsip, dan tanda terima operasi tanpa menjalankan mutasi. Halaman ini memerlukan setidaknya salah satu dari `OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups`, atau `OmnitronBackups.listOperations`. Baik **Backups** (`/backups?tab=archives|operations`) maupun **Settings** (`/settings?tab=sessions|security|notifications`) mendukung URL `?tab=` yang dapat di-bookmark, riwayat Kembali/Maju browser, dan fallback yang sadar izin; **Settings** memuat sesi aktif sesuai permintaan. Setiap tab dimuat secara independen saat dibuka dengan tombol **Refresh** manual dan menyembunyikan baris sebelumnya jika pembacaan gagal:

- **Coverage** (`getBackupStatus`): peringatan jeda admisi atau operasi yang belum terkonfirmasi, jadwal yang dikonfigurasi (eksekusi berikutnya, hasil kelulusan terakhir, kegagalan, jumlah yang dilewati dan dikecualikan), pengecualian terjadwal, dan cakupan per stack.
- **Archives** (`listBackups`): tabel yang dapat dicari berdasarkan asal (*origin*), basis data, bucket, atau ID arsip dengan tanggal UTC dan ukuran, yang secara eksplisit mencatat asal lama yang tidak tercatat dan cakupan isi objek.
- **Operations** (`listOperations`): tanda terima pencadangan/pemulihan yang tertunda dan telah ditinjau, termasuk ID operasi dan status `Reviewed · outcome still unknown`.

Catatan arsip dan nama jadwal yang ditampilkan berasal dari indeks controller; keduanya tidak memverifikasi keterjangkauan tujuan atau membuktikan kesiapan pemulihan. Gunakan [`omnitron backup`](./cli.md#backups) untuk mutasi dan pemulihan operasional.

### Proyek {#projects}

`/projects` adalah registri proyek bercakupan sistem, yang disegarkan setiap 15 detik saat tab terlihat dan dicerminkan oleh pengalih ruang kerja di header. Cari proyek terdaftar berdasarkan nama atau jalur; setiap kartu menampilkan nama tampilan proyek dan pengidentifikasi registri, jumlah stack aktif dibandingkan total stack terdaftar (memisahkan sumber konfigurasi utama dan yang diimpor), jalur direktori absolut, stack yang diaktifkan, dan usia pendaftaran; memilih kartu akan membuka ruang kerja proyek tersebut. Pengeditan pendaftaran melindungi dari peninjauan yang usang ketika metadata proyek berubah secara bersamaan.

Tindakan yang tersedia mengikuti izin `OmnitronProject`:

- **Create project** (`reviewProjectCreation` dan `createProject`) — membuat kerangka proyek awal yang telah ditinjau.
- **Add existing project** (`addProject`) — mendaftarkan direktori repositori yang sudah ada yang berisi konfigurasi Omnitron (setelah melihat pratinjau dengan `omnitron init --existing --check`).
- **Import stacks** (`importConfiguration`) — melampirkan konfigurasi stack subdirektori ke dalam proyek yang dipilih.
- **Project settings** (`updateProject`) — memperbarui jalur repositori yang terdaftar dan mencantumkan konfigurasi stack yang terlampir.
- **Remove registration** (`removeProject`) — membatalkan pendaftaran proyek tanpa menghapus file atau sumber daya yang disimpan di disk, serta menampilkan alasan pemblokiran (termasuk `runningStacks > 0`) saat penghapusan diblokir.

### Sistem {#system}

Buka `/system` untuk memeriksa host yang menjalankan daemon. **Host** memilih daemon yang terhubung atau node mesh terdaftar apabila peran Anda mengizinkan pembacaan jarak jauh. Node yang dipilih dan tab detail tercantum di dalam URL. Setiap pembacaan mengidentifikasi host pelapor, waktu pengumpulan, dan durasinya. **Live** melakukan polling setiap lima detik selama tab terlihat. Jeda fitur ini untuk membandingkan angka atau gunakan **Refresh system snapshot** untuk satu kali observasi.

Di Omnitron 0.4.15, **Inspect storage** membuka pembacaan perangkat keras saat host yang dipilih melaporkan gangguan. Pada tab **Storage**, status perangkat keras dan kapasitas sistem berkas tetap terlihat secara independen. Anda dapat melihat berapa banyak anggota mirror yang tersinkronisasi meskipun sistem berkas masih memiliki ruang kosong yang cukup. Lihat [Mendiagnosis mirror yang terdegradasi](diagnostics.md#host-storage-health).

Controller meminta snapshot milik node yang dipilih melalui mesh yang terautentikasi. Kedua sisi harus mendukung pembacaan ini. Jika node yang lebih lama menolak kredensial mesh, halaman ini menampilkan nama node dan izin yang perlu diperiksa. Seorang viewer dapat memilih node. Kredensial node hanya dapat menjawab untuk host-nya sendiri.

Beban CPU, memori yang dialokasikan (committed memory), mount yang paling penuh, dan throughput jaringan ditampilkan bersama dalam ringkasan yang ringkas. **Overview** mencakup uptime host dan daemon, memori proses, build yang dilaporkan, serta beban per core yang dapat diperluas. **Storage** mencantumkan semua mount yang dilaporkan berdasarkan utilisasi beserta jumlah byte yang tersedia. **Network** mencantumkan antarmuka eksternal yang dilaporkan dengan kedua keluarga IP dan kecepatan tautan. Pada peer yang sudah diperbarui, laju tersebut mengagregasikan antarmuka eksternal yang aktif setelah sampel tersedia. Peer yang lebih lama melaporkan cakupan sampling jaringan aslinya.

Snapshot parsial menyebutkan setiap kolektor yang hilang beserta alasannya. Peer yang tidak tersedia tetap mempertahankan observasi terakhirnya dengan sebuah peringatan. Mengganti host akan menghapus pembacaan sebelumnya. Snapshot yang berusia lebih dari 15 detik ditandai kedaluwarsa (stale). Jam jarak jauh yang lebih cepat lebih dari 15 detik dilaporkan secara terpisah. CLI dan agen dapat memperoleh snapshot yang sama dengan `omnitron --json system --node <id>`.

### Pembuat Dasbor {#dashboard-builder}

Buka `/dashboard-builder`, pilih dasbor, lalu pilih **Edit layout**. **Add panel** memungkinkan Anda memilih jumlah aplikasi dan total sumber daya, riwayat CPU atau memori yang tersimpan, kegagalan dan restart, runtime controller, atau peringatan yang sedang aktif (firing alerts). Atur judul, lebar, dan nama aplikasi persis yang bersifat opsional. Panel aplikasi mengikuti proyek dan stack yang dipilih. Panel controller mengidentifikasi cakupannya secara eksplisit.

Gunakan opsi panel untuk mengeditnya, memindahkannya ke posisi lebih awal atau lebih akhir (termasuk pemindahan langsung lewat keyboard dengan perlindungan konflik terhadap pengeditan tata letak secara bersamaan), atau menghapusnya. Tindakan ini dapat dijalankan melalui keyboard. Kartu akan tersusun ulang menjadi satu kolom pada layar sempit. Tindakan **Data** pada grafik membuka observasi persis di balik grafik tersebut. Grafik historis menggunakan sampel yang disimpan beserta stempel waktu aslinya. Sampel yang hilang akan meninggalkan celah. Sumber yang tidak tersedia atau izin yang hilang akan ditampilkan pada panel yang terdampak. Permintaan peringatan yang gagal tidak akan berubah menjadi hitungan nol.

Saat **Live** dijeda, memilih sumber data atau jendela riwayat lain akan membacanya satu kali. **Refresh** meminta observasi baru.

**Dashboard options → Settings** mengubah nama, interval refresh, dan jendela riwayat. **New dashboard** memulai papan kosong. **Duplicate** membuat tata letak independen. **Export layout** dan **Import layout** mentransfer JSON berversi antar-browser. Impor memvalidasi tata letak dan membuat dasbor terpisah. Editan tata letak disimpan di browser ini. Jika penyimpanan menolak penulisan, ekspor tata letak sesi sebelum menutupnya. Dokumen tersebut berisi definisi panel dan filter. Pengukuran dan izin berasal dari Console penerima.

### Pengaturan {#settings}

`/settings` menggunakan empat tab Prism untuk akun yang sedang masuk dan preferensi peringatan lokal di browser:

- **General** — menampilkan profil akun saat ini (nama pengguna, nama tampilan, peran, ID pengguna) di samping kartu **Backend runtime** (`BackendRuntimeCard`).
- **Security** — penggantian kata sandi mandiri yang divalidasi di sisi klien menggunakan `consolePasswordError` sebelum memanggil `OmnitronAuth.changePassword`.
- **Sessions** — mencantumkan sesi aktif dari `OmnitronAuth.getActiveSessions`, menandai sesi `current`, mencabut sesi non-saat-ini satu per satu melalui `OmnitronAuth.signOut`, dan menyediakan **Revoke All Others** ketika lebih dari satu sesi lain aktif.
- **Notifications** — pengalih lokal browser (`localStorage`) untuk notifikasi desktop (meminta izin `Notification` browser saat diaktifkan), peringatan suara, dan ambang tingkat keparahan minimum (`ALERT_SEVERITIES`: `info`, `warning`, `critical`).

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

Token akses disimpan di `sessionStorage` dengan kunci `omnitron_token` (melalui `SessionTokenStorage` milik Prism). Keluar (logout) akan menghapusnya dan memanggil `OmnitronAuth.signOut({ sessionId })`. Metode `signIn`, `validateToken`, `validateSession`, `refreshSession`, dan `signOut` mendeklarasikan akses transport anonim. ID sesi tetap merupakan kredensial bearer; keluar yang terautentikasi juga memeriksa kepemilikan.

## RBAC di UI {#rbac-in-the-ui}

Aplikasi web menggunakan tiga peran manusia milik daemon (`viewer`, `operator`, `admin`) melalui `OmnitronAccess.describe()`. Responsnya dibangun dari dekorator RPC dan aturan otorisasi yang aktif. Tidak ada matriks peran yang dikelola secara terpisah di browser.

| Area Antarmuka | Perilaku |
| --- | --- |
| Navigasi dan halaman terproteksi | Hanya tampil jika metode pembacaan pendukungnya diberikan (`/audit` memerlukan `OmnitronAudit.available` dan `OmnitronAudit.list`; `/pipelines` proyek memerlukan `OmnitronPipelines.listWorkspace`; `/backups` memerlukan salah satu izin baca `OmnitronBackups`) |
| Kontrol mutasi dan dialog | Disembunyikan apabila kapabilitas RPC terkait tidak tersedia |
| Access | Menampilkan izin metode untuk akun saat ini; kontrol akun administrator memerlukan izinnya sendiri |
| Ruang kerja SSH | Khusus administrator, dengan pemeriksaan sesi aktif dan kepemilikan pada setiap operasi |
| Settings | Preferensi akun/sesi saat ini dan penggantian kata sandi |

`useAccess()` dan `Can` mengonsumsi kapabilitas `service.method` yang bertipe; `AccessBoundary` menggunakan entri autentikasi khusus guard dari Prism. Verifikasi yang hilang atau gagal tidak memberikan izin apa pun. Daemon menegakkan setiap permintaan secara independen. Lihat [Akses Console](./access.md) untuk batasan dan titik ekstensi.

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

Saluran (channel) divalidasi terhadap `ALL_EVENT_CHANNELS` (`'app.*'`, `'metrics.*'`, `'alert.*'`, `'*'`, dll. — nama yang tidak dikenal mengembalikan `400 Bad Request`), dan `unsubscribe()` tidak menerima argumen karena melepaskan langganan peer pemanggil. Console menggunakan dua transport untuk satu API Netron. Pemanggilan bertipe seperti `OmnitronLogs.queryLogs` dan `OmnitronNodes.getKernelRollout` menggunakan transport HTTP di bawah `/netron/` (membedakan putusnya transport yang ambigu dari kegagalan terkonfirmasi dengan `isLostRpcAcknowledgement` dari `@omnitron-dev/omnitron/dto/services`). Event push menggunakan transport WebSocket di `/ws`. Browser mengautentikasi peer Netron-nya dan berlangganan melalui `OmnitronEvents`.

Aplikasi web berlangganan melalui satu `DaemonWsClient` (`src/netron/ws-client.ts`) yang menyuplai shared realtime store. Bilah status mempertahankan langganan di seluruh Console yang terautentikasi, termasuk akses langsung ke Access, Files, atau Terminal. Langganan halaman berbagi koneksi yang sama; meninggalkan suatu halaman tidak memutus koneksi bilah status.

**Live** berarti autentikasi dan langganan event keduanya berhasil. **Polling** berarti push tidak tersedia dan polling terbatas menyuplai pembaruan. Melepaskan konsumen terakhir akan segera mereset status koneksi; halaman yang sebelumnya terhubung tidak dapat meninggalkan indikator Live yang kedaluwarsa. Keluar (sign-out) dan sesi yang dicabut akan menutup langganannya. Aturan ini berlaku untuk setiap peran yang berwenang.

## Mode build / jalankan {#build--run-modes}

### Mode pengembangan {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

Klien RPC menggunakan `baseUrl` relatif, sehingga server pengembangan Vite melakukan proxy ke daemon untuknya (lihat `vite.config.ts`): `/netron/*` → `http://localhost:9801` (HTTP daemon) dan `/ws` → transport WebSocket Netron milik daemon pada `:9802`. Daemon harus sudah berjalan (`omnitron up`).

Server pengembangan sengaja berjalan di `9810`, di luar rentang `9800`–`9803`. Sebelumnya server ini meminta port `9802` — port WebSocket daemon — sehingga tidak dapat dijalankan saat daemon yang menjadi tujuannya sedang aktif, dan proxy `/ws` miliknya menunjuk kembali ke dirinya sendiri. Masuklah menggunakan akun yang sama seperti yang Anda gunakan pada build produksi — migrasi `001_initial_schema` menyemai (seed) satu pengguna `admin` dengan kata sandi `admin` saat daemon pertama kali dijalankan, dan kata sandi tersebut harus diubah melalui Settings → Security sebelum diekspos ke luar. Startup Console akan kembali ke loopback selama kredensial bawaan ini masih digunakan. Master menolak pendaftaran TCP/HTTP/WebSocket publik sampai pemeriksaan kredensial memastikan kredensial bawaan tidak lagi diterima; pemeriksaan yang tidak tersedia juga menolak publikasi.

### Build produksi {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Bundel yang dikompilasi ditempatkan di `webapp/dist/`. Bundel ini **tidak** disajikan oleh daemon secara langsung — `omnitron webapp start` menjalankan kontainer `omnitron-nginx` yang melakukan mount `dist/`, menyajikannya pada `:9800`, dan melakukan reverse-proxy `/netron/*` ke listener HTTP daemon (`:9801`) serta `/ws` ke transport WebSocket-nya (`:9802`).

Kontainer nginx yang sedang berjalan dapat membaca direktori ini secara langsung. Untuk validasi saat Console sedang melayani lalu lintas, gunakan [build terisolasi](#publishing-console-updates) dari root repositori Omni. Direktori keluaran harus baru.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Aktifkan backend dan frontend secara bersamaan ketika suatu perubahan menambahkan layanan RPC. `OmnitronAccess` dan `OmnitronTerminal` didaftarkan selama startup master; sekadar menyalin aset browser tidak dapat mengaktifkannya. Rencanakan restart daemon di sekitar beban kerja yang disupervisi, verifikasi layanan baru melalui CLI, lalu alihkan aset yang disajikan. Tetap sediakan frontend sebelumnya untuk rollback.

Sebelum restart, catat status setiap aplikasi dan keadaan child-process-nya, bukan hanya jumlah agregat yang online. Periksa bahwa executable native masih ada, bahwa graf dependensi yang terpasang me-resolve instance Titan yang dimaksud, dan bahwa pemeriksaan runtime imutabel berhasil lolos. Proses yang berjalan lama dapat tetap sehat meskipun dependensinya di disk sudah menjadi tidak kompatibel untuk start baru.

Pertahankan backend, frontend, konfigurasi sebelumnya, snapshot basis data yang konsisten, lockfile, dan artefak dependensi aktual. Revisi sumber atau manifes hash saja tidak dapat merekonstruksi runtime tertaut-pengembangan (development-linked) yang tidak diarsipkan. Jangan mengganti hash integritas lama milik suatu eksperimen untuk menerima dependensi baru; daftarkan kelanjutan (continuation) yang berbeda dan pertahankan hasil sebelumnya.

Setelah aktivasi, verifikasi izin efektif dengan `omnitron access show`, bandingkan setiap proses yang sebelumnya berjalan dengan baseline, dan periksa kesehatan aplikasi selain status proses. Uji tampilan admin, operator, dan viewer, pencabutan sesi, serta koneksi SSH yang diverifikasi secara independen. Pastikan perubahan kepercayaan (trust changes) dan event siklus hidup terminal muncul di Audit. Hapus akun uji sementara dan tutup shell uji setelah verifikasi.

### Membuka aplikasi web {#open-the-webapp}

| Perintah | Efek |
| -------- | ---- |
| `omnitron webapp build` | Mengompilasi bundel (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Menjalankan kontainer `omnitron-nginx` yang menyajikan statis + gateway (`-f`/`--force` membuatnya ulang) |
| `omnitron webapp stop` | Menghentikan dan menghapus kontainer nginx |
| `omnitron webapp status` | Melaporkan apakah kontainer console sedang berjalan / sehat |
| `omnitron webapp open` | Membuka aplikasi web yang sedang berjalan di browser sistem (menjalankannya terlebih dahulu jika terhenti) |

Semua perintah siklus hidup Console mendukung `--json` dengan satu hasil terstruktur tanpa prosa progres. Tindak lanjut yang gagal setelah startup berhasil dilaporkan sebagai `outcome: "applied"`, alih-alih menyiratkan bahwa Console dihentikan lagi. Gunakan `omnitron --json webapp status` untuk memeriksa status kontainer yang teramati; lihat [Keluaran CLI dan hasil siklus hidup](./cli.md#webapp-console-ui).

## Pengalih proyek {#project-switcher}

Header menampilkan ruang kerja sesuai nama pada URL saat ini. Gunakan menu ruang kerja untuk mengunjungi kembali sebuah proyek. Membuka tautan ke proyek lain akan membawa Anda ke pemilik resource tersebut, bahkan di tab baru. Tombol Back pada browser akan kembali ke alamat sebelumnya beserta filter stack-nya.

## Data kosong dan tidak tersedia {#empty--error-states}

Inventaris yang telah selesai dengan nol entri akan menampilkan status kosong. Kegagalan pembacaan awal akan menampilkan error beserta tindakan coba lagi. Ketika penyegaran gagal setelah sebelumnya berhasil, halaman yang mempertahankan pengamatan terakhir akan menandainya sebagai usang (stale). Penolakan akses akan menghapus hasil pembacaan yang dilindungi pada tampilan terkait. Respons yang terlambat dari tampilan sebelumnya tidak dapat mengisinya kembali. Periksa ruang kerja dan izin saat ini sebelum mencoba lagi.

## Karakteristik performa {#performance-characteristics}

- **Code-splitting** — setiap halaman dimuat menggunakan `React.lazy`.
- **HMR** — Vite + SWC; instan di lingkungan dev.
- **Polling + push** — halaman melakukan polling ke daemon secara berkala dan store realtime `zustand` bersama menerapkan event yang di-push; tanpa lapisan cache TanStack/React Query. `usePolledResource` dan `usePollingEffect` mengikat polling di dalam `useLayoutEffect` (memperbarui ref callback hanya setelah render di-commit) sehingga React `<Suspense>` memutuskan timer dan menjeda pembacaan latar belakang saat tampilan ditangguhkan atau disembunyikan, dan pembaca inventaris yang terpasang tetap tersedia selama poll fase layout.
- **WebSocket** untuk subscriber `OmnitronEvents` — satu soket `DaemonWsClient` per tab.

## Menambahkan halaman baru {#adding-a-new-page}

1. Letakkan halaman di bawah `src/pages/` dan daftarkan rute lazy-nya di `src/routes/index.tsx`.
2. Deklarasikan cakupan sistem atau proyek halaman tersebut, izin RPC yang diperlukan, serta dukungan filter stack di `src/routes/navigation.tsx`. Sidebar, command palette, dan route guard membaca definisi yang sama. Gunakan pembangun URL ruang kerja bersama untuk tautan ke resource.
3. Lakukan pembacaan melalui layanan Netron bertipe di `src/netron/client.ts`. Gunakan kembali inventaris bersama untuk data proyek dan `usePolledResource` untuk pembacaan yang disegarkan secara independen.
4. Uji akses langsung, pergantian ruang kerja, dan peran dengan hak istimewa paling minimal yang dapat menggunakan halaman tersebut.

## Anti-pola {#anti-patterns}

- **Menyimpan rahasia di `localStorage`.** Gunakan hanya token autentikasi; untuk rahasia yang sebenarnya, `OmnitronSecrets` milik daemon adalah tempat yang tepat.
- **Melakukan polling alih-alih berlangganan (subscribe).** Ketika `OmnitronEvents` sudah memancarkan perubahan tersebut, gunakanlah — ini menghemat banyak roundtrip RPC pada daemon.
- **Melewati `AuthGuard`.** Setiap rute yang dilindungi harus berada di bawah wrapper `<AuthGuard>`; pemeriksaan autentikasi ad-hoc per halaman rentan menyimpang.
- **Memanggil daemon secara langsung dengan `fetch`.** Gunakan proxy layanan bertipe dari `src/netron/client.ts` — proxy tersebut membawa bearer token dan memberi Anda tipe end-to-end dari DTO daemon.

## Administrasi SSH dan peran {#ssh-and-role-administration}

[Ruang kerja SSH](./terminal.md) menyediakan tab terminal independen, tampilan terpisah (split view), pencarian, peninjauan tempel (paste review), serta siklus hidup CLI/backend bersama melalui Xec. Fitur ini dimuat secara lazy dan tetap terpasang di seluruh navigasi setelah penggunaan pertama.

[Akses](./access.md) menampilkan kebijakan daemon yang sedang berjalan kepada setiap peran manusia. Administrator dapat membuat akun, mengubah peran, dan mencabut sesi. Perubahan akun dan baris auditnya di-commit secara bersamaan; kueri direktori akun tidak pernah mengembalikan hash kata sandi atau rahasia faktor kedua.

## Navigasi ringkas dan pengguliran {#compact-navigation-and-scrolling}

Halaman Console menggunakan satu jejak breadcrumb tunggal untuk lokasi dan navigasi. Heading level satu tersembunyi dan judul tab browser tetap mempertahankan nama halaman untuk aksesibilitas. Crumb induk menggunakan routing sisi klien, sehingga navigasi antar bagian mempertahankan ruang kerja yang terpasang beserta sesi SSH-nya. Tindakan halaman tetap berada di samping jejak breadcrumb; heading konten tetap mengidentifikasi kartu dan subbagian.

Item sidebar yang aktif mengidentifikasi bagian yang memiliki resource yang sedang terbuka. Breadcrumb induk menautkan ke inventaris yang dapat dibaca oleh operator. Tombol Back pada browser memulihkan halaman perujuk beserta ruang kerja dan filter aslinya.

Shell aplikasi menempati viewport yang tersedia. Header, navigasi, dan bilah statusnya tetap berada di dalam jendela, sementara halaman biasa menggulir di area utama. Panel SSH dan kanvas topologi mengelola pengguliran internalnya sendiri. Bilah status secara bertahap menyembunyikan detail sekunder pada layar sempit sambil tetap mempertahankan status koneksi dan kesehatan aplikasi. Token tema Prism menyediakan warna latar belakang terminal, teks, kursor, dan seleksi.


### Umpan balik untuk operasi {#feedback-for-operations}

Pekerjaan yang dipicu oleh pengguna langsung merespons pada titik tindakannya. `OperationStatus` bersama milik Console menampilkan nama operasi, konteks yang relevan, dan waktu tunggu yang telah berlalu; tombol pemuatan MUI mencegah pengiriman berulang. Setelah sepuluh detik, status secara eksplisit menyatakan bahwa sistem masih menunggu konfirmasi. Ini adalah indikator menunggu, bukan perkiraan progres. Pembaca layar menerima status operasi tanpa pembaruan suara setiap detik; preferensi pengurangan gerak (reduced-motion) dihormati.

Koneksi/penutupan SSH, pembukaan dan penyimpanan file, kontrol transfer, perubahan akun dan peran, impor stack, pembacaan/perencanaan/perubahan topologi, penyimpanan definisi otomatisasi, pembersihan rilis, dan penyegaran node manual menggunakan umpan balik ini. Error tetap berada di dalam dialog atau ruang kerja tempat operasi diminta. Mutasi tidak dicoba ulang secara otomatis. Timeout permintaan tidak boleh digambarkan sebagai bukti bahwa operasi jarak jauh gagal atau dibatalkan.

Selama penyegaran latar belakang, tampilan terotorisasi saat ini dapat mempertahankan hasil pembacaan terakhir yang berhasil. Penyegaran eksplisit menampilkan status menunggunya sendiri. Transfer menyimpan progres byte/file dari daemon; unggahan yang menunggu publikasi tidak berarti selesai hanya karena seluruh byte telah dikirimkan.

Kontrak desain untuk setiap tindakan baru adalah sama: pengakuan langsung, status menunggu yang jujur, hasil yang terkonfirmasi atau kegagalan yang dapat ditindaklanjuti, serta detail sesuai permintaan. Pertahankan umpan balik utama di samping kontrol pemicu; hindari banner dan dialog duplikat. Penyelesaian yang tidak diketahui adalah status tersendiri, bukan keberhasilan atau persentase buatan. Fokus keyboard dan pengumuman status yang aksesibel merupakan bagian dari tindakan, bukan mode interaksi tambahan.

CLI dan agen harus menerima kategori hasil dan ID diagnostik yang sama seperti Console. Dalam HTTP RPC, error numerik yang stabil membedakan akses ditolak (403), identitas hilang (401), konflik (409), dan otoritas tidak tersedia (503). Baik spinner maupun string error berbahasa Inggris bukanlah kontrak otomatisasi.

### Membaca event log yang diperluas {#reading-an-expanded-log-event}

Event yang diperluas melanjutkan baris yang dipilih pada satu permukaan, dengan aksen level yang sempit dan konteks yang disejajarkan serta dipisahkan oleh pembatas tipis. Pesan multibaris mempertahankan jeda baris dan token panjang membungkus di dalam viewport. Pada jendela sempit, pesan berpindah ke bawah waktu, aplikasi, dan levelnya, serta bidang metadata tersusun bertumpuk.

Menekan **Enter** atau **Space** pada baris akan memperluasnya. **Escape** menciutkan event dan mengembalikan fokus ke tombol pembuka. Bidang aplikasi, waktu event dan penangkapan, aliran sumber, trace, dan label tetap dapat dibaca tanpa membuka kartu JSON. **Raw event** menampilkan catatan asli secara lengkap, termasuk urutan penangkapan dan metadata penerimaan. **Copy JSON** menyalin catatan tersebut dan melaporkan kegagalan clipboard dengan fallback teks yang dapat dipilih.

### Tabel, filter, dan overlay {#tables-filters-and-overlays}

Prism `Table` dan `AdminDataTable` bersama membatasi pengguliran horizontal di dalam `TableViewport`. Fokuskan area tabel bernama untuk menggulir dengan keyboard; baris dengan `onRowClick` juga menerima Enter dan Space tanpa mencegat tautan atau tombol bersarang. Paginasi tetap berada di luar baris yang digulir dan menyusun ulang tata letaknya saat kontainernya sempit. `maxHeight` membatasi baris, bukan paginasi. Console memberikan lebar minimum yang dapat dibaca pada tabel operasional yang lebar alih-alih memadatkan kolom-kolomnya ke dalam jendela.

Audit adalah riwayat khusus administrator atas tindakan control-plane di seluruh proyek; pemilih ruang kerja tidak mempersempitnya. Filter resource, tindakan, dan aktor bersifat eksplisit. Setiap baris menampilkan stempel waktu ringkas, tindakan, hasil, dan aktor. Perluas dengan klik, Enter, atau Space untuk membaca waktu persis, resource, asal, dan detail terstruktur melalui perender bidang yang sama dengan log aplikasi. Escape menciutkan detail tersebut. Pengenal yang panjang membungkus di dalam baris.

Lencana aktor mempertahankan pembedaan antara **Local client** (`omnitron-local`, CLI atau MCP yang diizinkan melalui soket Unix privat), **System** (tindakan daemon itu sendiri), **Service** (principal control-plane lain), dan **User** (akun Console). Identitas lengkap yang tersimpan tetap tersedia di detail; lencana tidak mengarang nama pengguna atau menggabungkan principal yang berbeda.

**Load older** membekukan halaman yang terlihat dan mengikuti ID entri terakhir. Server mengurutkan stempel waktu yang sama berdasarkan ID dan membandingkan stempel waktu di dalam PostgreSQL, sehingga presisi stempel waktu JavaScript yang lebih rendah tidak dapat melewatkan catatan. **Resume** atau **Refresh** kembali ke halaman terbaru. Kursor yang terhapus memerlukan penyegaran; riwayat yang tidak tersedia tidak direpresentasikan sebagai jejak yang sehat dan kosong. Detail terstruktur dibatasi ukurannya dan kredensial disunting baik saat penulisan maupun pembacaan, termasuk array bersarang dari catatan lama. Placeholder `[object]` historis tidak dapat memulihkan informasi yang tidak pernah disimpan.

Akses menggunakan menu tindakan akun yang ringkas, referensi peran yang dapat diciutkan, dan pencarian izin yang dapat dihapus dengan status tidak ada kecocokan yang eksplisit. Izin tetap berasal dari daemon; penataan ulang visual tidak mengubah kebijakan.

Formulir dan menu mewarisi override MUI milik Prism. Dialog mengisi viewport kecil menggunakan `100dvh`; kontennya menggulir sementara tombol tindakan tetap dapat dijangkau. Label menu yang panjang membungkus, pasangan formulir bertumpuk pada jendela kecil, dan tindakan akun sekunder mengembalikan fokus keyboard ke pemicunya saat ditutup. Buka dialog konfirmasi untuk meninjau operasi; sekadar membuka menu atau formulir tidak mengeksekusinya.

Pemilihan ruang kerja menggunakan menu MUI dan jarak Prism yang sama seperti tindakan baris, kontrol Select, dan menu konteks. Grup menu memiliki jarak pembatas yang simetris, dan menu menggulir di dalam viewport sebagai satu wilayah keyboard tunggal. Tombol panah berpindah antar-item; Home/End menjangkau ujungnya. **Add project** membuka formulir pendaftaran yang ada dan hanya ditawarkan dengan `OmnitronProject.addProject`; membuka formulir tersebut tidak mendaftarkan apa pun.

Jalankan semua pengujian Console dengan `pnpm --dir apps/omnitron/webapp test`. Perintah ini mencakup pengujian `test/webapp` dan pengujian `webapp/src` yang berlokasi berdampingan menggunakan alias yang sama dengan rangkaian paket, termasuk titik koneksi node topologi yang sebenarnya.

Console meneruskan `omnitronTheme` bersama dari Prism ke `PrismProvider`. Tema ini menyediakan permukaan terang dan gelap, geometri komponen, serta status interaksi.

## Ruang kerja otomatisasi {#automation-workspace}

Administrator menggunakan **Pipelines** untuk mengedit dependensi tugas, memilih target eksekusi, dan meninjau definisi persis sebelum memulai eksekusi (run). Buka run yang tercatat untuk memeriksa langkah dan output-nya. [Eksekusi dan pemulihan pipeline](./automation.md)

**Flows** menghubungkan sumber, keputusan, dan output. Administrator dapat menguji contoh event dan memeriksa efek yang diusulkan sebelum mengaktifkan grafik di ruang kerja yang dipilih. [Membangun alur event](./flows.md)

**Agent Studio** menghubungkan operator ke tim melalui konektor langganan lokal. Di ruang kerja sistem, sebuah wawancara dapat merekomendasikan pemula proyek (project starter). Di ruang kerja proyek, percakapan dimiliki oleh proyek tersebut dan dapat dibatasi pada satu stack. Draf, lampiran, dan pengiriman tertunda tetap terisolasi pada percakapan aslinya, dan ID target kueri duplikat akan ditolak. Operator meninjau proposal tersebut. Pembuatan file dan deployment menggunakan izin serta proses peninjauan dari layanan masing-masing. [Coba Agent Studio](./studio.md#try-agent-studio)

## Konfigurasi watch {#watch-configuration}

Mengaktifkan ulang watch menggunakan konfigurasi boot atau reload terakhir yang diterima daemon, termasuk konfigurasi yang dipilih dari proyek terdaftar. Proses ini tidak menemukan ulang konfigurasi yang tidak terkait dari direktori kerja pemanggil. Build watcher untuk aplikasi terdaftar muncul dalam status watch yang sama dengan file watcher klasik.

Pembacaan definisi, build awal, dan rebuild watch me-resolve label sumber compiler serta diagnostik secara relatif terhadap entri sumber. Proses ini tidak bergantung pada direktori kerja proses controller. Sumber paket workspace dikompilasi dengan kebijakan resolusi yang sama; paket yang terpasang mempertahankan identitas dependensi runtime-nya.


## Workspace file {#file-workspace}

[Files](./files.md) menyediakan dua lokasi node independen berbasis tab, penyuntingan teks dengan pemeriksaan versi, dan penyalinan lintas node yang tahan lama. Tab Prism dan viewport tabel berbagi shell Console; CodeMirror hanya dimuat saat dokumen dibuka. Jendela sempit mempertahankan kedua panel di balik sakelar A/B. Ekspor default adalah `/`, dibatasi oleh otorisasi administrator dan akun OS daemon; konfigurasi node dapat membatasi root, menjadikannya read-only, atau menonaktifkan akses. Memilih satu direktori menampilkan mode file arsip serta mode pack-and-restore secara eksplisit, dengan format yang diperiksa pada node yang dipilih. Progres transfer membedakan snapshot, encoding, byte jaringan, pemulihan, dan publikasi yang belum selesai; kegagalan pembersihan tetap menyediakan tindakan coba ulang khusus.


## Kontrak API bersama {#shared-api-contracts}

Console dan CLI berbagi wire contract yang diekspor oleh `@omnitron-dev/omnitron/dto/services`. Cakupan cadangan, kueri audit, kesehatan node, progres rollout, dan progres build rilis dideklarasikan di lapisan DTO umum; implementasi daemon menggunakan definisi yang sama. Ekspor tipe layanan yang sudah ada tetap tersedia untuk kompatibilitas. Typechecking Console tidak memuat implementasi daemon, basis data, maupun layanan, dan uji regresi grafik compiler menegakkan batasan tersebut.

## Memublikasikan pembaruan Console {#publishing-console-updates}

Dari checkout sumber, `pnpm --filter @omnitron/console build` melakukan typecheck dan build ke direktori sementara sebelum memublikasikan. `omnitron webapp build` menggunakan jalur yang sama. Perintah ini tidak pernah membiarkan Vite mengosongkan direktori yang sedang dilayani nginx.

Aset ber-hash dimasukkan sebelum HTML baru diganti secara atomik, sementara direktori yang terpasang tetap berada di tempatnya. URL yang sudah ada tidak dapat mengubah byte-nya. Publisher mempertahankan setidaknya tiga generasi dan masa tenggang tujuh hari; pembersihan hanya menghapus file yang tercatat dalam ledger publikasinya yang byte-nya tidak berubah. Pembersihan ini tidak pernah memangkas file yang tidak terkait. Ledger dan exclusive writer lock berada di samping `dist`, di luar root web. Publisher yang dihentikan paksa meninggalkan lock beserta PID-nya untuk inspeksi; pastikan proses telah berhenti sebelum menghapusnya.

Runtime freezer menolak paket yang berisi direktori `webapp` tanpa `webapp/dist/index.html`. Sertakan Console prebuilt yang lengkap sebelum membekukan; paket yang sengaja bersifat headless menghilangkan `webapp` sepenuhnya. Jangan pernah mengubah runtime yang sudah disegel untuk menambahkan aset yang hilang: siapkan artifak yang lengkap, verifikasi, lalu aktifkan melalui alur kerja [serah terima backend](./backend-handoff.md) dan rekonsiliasi kontainer Console dengan `omnitron webapp start`.

Hanya respons aset yang berhasil yang di-cache: URL ber-hash konten bersifat imutabel; aset tanpa hash memerlukan revalidasi setelah satu jam. Respons yang gagal, termasuk chunk yang hilang (404), menggunakan `Cache-Control: no-store`. Ini mencegah file yang hilang sementara membuat browser tetap berada pada rute yang gagal setelah pemulihan. Browser yang meng-cache kegagalan tersebut dari versi lama mungkin memerlukan muat ulang paksa (hard reload).

Tab yang terbuka mempertahankan build yang sudah dimuatnya. Console membandingkan ID build-nya dengan versi di `/console-version.json` menggunakan [pemantau pembaruan Prism](../frontend/prism/components.md#update-notices). Dua pemberitahuan menawarkan **Muat ulang** untuk alasan yang berbeda.

- **Pembaruan Console tersedia.** Server melaporkan ID build yang berbeda.
- **Halaman ini tidak dapat dimuat.** Sebuah sumber daya gagal dimuat. Periksa koneksi sebelum mengasumsikan bahwa build baru tersedia.

Rute yang gagal membiarkan editor dan terminal yang terbuka tetap terpasang. Simpan draf Anda dan periksa operasi yang tertunda sebelum memilih **Muat ulang**. Penjaga perubahan yang belum disimpan pada editor file juga berlaku untuk muat ulang eksplisit. Console tidak me-refresh halaman secara otomatis atau mengulang perintah.

Dari root sumber Omni, gunakan `pnpm exec xec build-console --out-dir` dengan tujuan baru untuk memeriksa, mem-bundle, dan menandai kandidat. Untuk memublikasikan dari checkout yang telah ditinjau, jalankan perintah berikut. Perintah ini melakukan build ulang dan memperbarui `webapp/dist` pada checkout tersebut.

```bash
pnpm exec xec build-console
```

Simpan checkout yang telah ditinjau, lock, dan aset sebelumnya untuk pemulihan. Pembaruan khusus Console tidak me-restart daemon, aplikasi, atau worker eksperimen. Memperbarui kode backend tetap menjadi [operasi pemeliharaan daemon](./daemon.md#updating-a-source-runtime) yang terpisah.

Console mengonfigurasi mesin grafik yang digunakan oleh Prism dengan renderer garis/area dan batang, legenda, interaksi keyboard, toolbar, ekspor, dan anotasi. Konsumen Prism lainnya tetap menggunakan mesin default mereka. Tambahkan impor grafik lebih lanjut di `src/charts.ts` milik Console saat memperkenalkan jenis grafik lain. Chunk MUI/Emotion mempertahankan urutan inisialisasi sumber; uji aplikasi hasil build di browser setelah mengubah aturan chunking, bukan hanya mengandalkan kode keluar bundler yang berhasil.

Rangkaian uji regresi publisher mencakup penggantian HTML yang terinterupsi, aset tab terbuka yang sudah ada, konflik URL imutabel, dan retensi terbatas. Jalankan dengan `pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Cakupan historis dalam diagnostik node {#historical-coverage-in-node-diagnostics}

Pembacaan replikasi memisahkan antrean saat ini yang sehat dari cakupan sebelum tanda terima tahan lama tersedia. Perluas **Riwayat sebelum tanda terima · cakupan dan celah** untuk setiap rentang sumber yang diaudit, baris yang diperiksa/diharapkan, catatan yang ada dan yang dipulihkan, waktu verifikasi, presisi yang dipertahankan, dan riwayat sebelumnya yang tidak tersedia. Ini menggunakan bukti yang sama seperti `omnitron node check`; lihat [prosedur pemulihan](./cluster.md#history-before-delivery-receipts).

Saat pemulihan yang telah ditinjau menutup celah yang diketahui, bagian pengungkapan menampilkan penjelasannya, waktu verifikasi, dan sumber bukti yang terpisah. Audit asli tetap tersedia; tidak ada peringatan yang belum terselesaikan yang dihapus oleh pembacaan antrean saat ini yang berhasil.


### Ekor log langsung dan riwayat lengkap {#live-log-tail-and-complete-history}

Kartu aplikasi dimulai dengan hingga 200 entri log. Dengan kursor, live tail melakukan polling setiap dua detik dengan jendela terbatas hingga 50 event yang cocok per polling dan menyimpan hingga 2.000 baris di browser. Jendela yang penuh ditandai secara eksplisit: lonjakan dapat melebihi apa yang ditampilkan tail. Gunakan rentang waktu historis dan paginasi untuk catatan basis data yang tersimpan lengkap, termasuk event yang datang terlambat dengan stempel waktu sumber yang lebih awal. Indikator penangkapan/jurnal dan pengakuan basis data menggambarkan penyimpanan tahan lama secara terpisah dari tampilan terbatas ini. Indikator ingesti yang sehat bukanlah klaim bahwa setiap baris yang tersimpan saat ini ditampilkan di layar.


### Rilis dan deployment saat ini {#releases-and-current-deployments}

Tampilan **Status deployment** pada detail Rilis dan stack menggabungkan inventaris proyek yang ada dengan riwayat deployment. Tampilan ini menunjukkan jumlah aplikasi aktual yang berjalan/dikonfigurasi serta keterjangkauan node untuk setiap stack. Deployment terakhir yang tercatat diberi tanggal dan ditautkan secara terpisah. Jumlah artifak tersimpan milik controller menggunakan filter proyek yang dipilih. Membangun artifak tidak memulai stack. Administrator dapat membuka **Rilis → Pangkas** untuk meninjau pemangkasan lingkup proyek atau seluruh sistem (melindungi pilihan stack yang aktif) dan mengonfirmasi penghapusan dengan digest `review` SHA-256 yang telah ditinjau dari pratinjau.

**Riwayat: test** adalah label historis yang netral. **Git: tidak ada branch remote** menggambarkan observasi kontrol sumber pada waktu build, bukan deployment lokal. Proses yang tidak menyatakan rilisnya saat ini menampilkan **Rilis saat ini tidak dilaporkan**. Pembacaan yang gagal dan node yang tidak terjangkau tetap berstatus tidak diketahui. Penyegaran inventaris menggunakan ulang penyimpanan workspace bersama; mengganti proyek akan membuang respons terlambat dari workspace lama.

Tanda terima peluncuran terverifikasi muncul terpisah dari riwayat deployment, lengkap dengan cakupan per node dan alasan konkret untuk bukti yang hilang atau bertentangan. **Periksa file terpasang** memulai perbandingan read-only eksplisit terhadap arsip yang tersimpan. Tindakan ini menampilkan progres dan menjaga hasilnya yang berstempel waktu tetap terpisah dari identitas peluncuran: file terpasang yang dimodifikasi, rilis dasar yang ambigu, dan backend node yang tidak didukung tidak menjadi rilis berjalan yang terverifikasi. Titik masuk yang cocok diberi label sebagai pemeriksaan parsial, bukan integritas instalasi penuh.

`omnitron release status <project>` menggunakan model baca yang sama; tambahkan `--inspect-installed` untuk perbandingan disk sesuai permintaan yang sama. Lihat [Rilis dan verifikasi](./releases.md#understand-what-is-built-and-what-is-running) untuk batasan bukti, JSON, dan kode keluar.

## Lihat juga {#see-also}

- [CLI](./cli.md) — antarmuka operator yang sama dari terminal
- [Referensi layanan](./services-reference.md) — setiap RPC yang digunakan oleh webapp
- [Arsitektur](./architecture.md) — posisi webapp dalam sistem
- [Prism](../frontend/prism/index.md) — menyediakan klien RPC `@omnitron-dev/prism/netron` yang digunakan webapp, serta komponen UI pilihan (sebagian besar UI menggunakan MUI)
- [netron-browser](../frontend/netron/browser.md) — transport RPC browser dasar yang menjadi fondasi klien netron milik Prism

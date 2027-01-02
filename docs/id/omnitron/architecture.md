---
sidebar_position: 2
id: "id/omnitron/architecture"
slug: "/id/docs/omnitron/architecture"
title: "Arsitektur"
description: "Panduan bergambar mengenai node Omnitron, owner dan guardian-nya, manajemen armada privat, alur data, serta batas pembaruan."
locale: "id"
canonicalId: "omnitron/architecture"
canonicalSha256: "66d8a820409a23ab"
---

# Di dalam sebuah node. Di seluruh armada Anda. {#inside-a-node-across-your-fleet}

Sebuah **node** adalah mesin yang menjalankan instans Omnitron. Sebuah **stack** adalah
sekumpulan aplikasi dan infrastruktur terpilih untuk suatu proyek. Workstation Anda dapat
mengelola stack miliknya sendiri maupun node jarak jauh; server manajemen khusus dapat
melakukan hal yang sama tanpa bergantung pada laptop yang terbuka.

Control plane adalah milik instalasi Anda. Tidak diperlukan cloud yang dioperasikan
oleh Omnitron di antara Anda dan mesin-mesin tersebut. Lihat [privasi dan kepemilikan](../foundations/privacy.md)
untuk mengetahui ke mana data operasional dikirimkan, serta [peta full-stack](../foundations/architecture.md)
untuk memahami bagaimana Titan, Netron, Prism, dan Lumen bekerja di sekitar supervisor.

## Satu node, tiga tugas berbeda {#component-map}

Dalam **resident mode**, backend menerima permintaan manajemen, owner mengawasi
aplikasi, dan guardian mengawasi backend. Pemisahan tugas-tugas ini memungkinkan
pembaruan backend yang kompatibel tetap mempertahankan proses aplikasi yang sedang berjalan.

```mermaid
flowchart TB
  Human["CLI / Console / agent"]
  subgraph Node["One machine under your control"]
    OS["OS service manager"]
    Guardian["Guardian"]
    Backend["Management backend"]
    Owner["Execution owner"]
    Apps["Services and workers"]
    State[("Control state and journals")]
    Infra[("Databases and storage")]
    OS -->|Independent service| Guardian
    OS -->|Independent service| Owner
    Guardian -->|Start and recover| Backend
    Backend -->|Fenced Netron RPC| Owner
    Owner -->|Start, observe and stop| Apps
    Backend --> State
    Owner --> State
    Backend -.->|Provision| Infra
    Apps -->|Application data| Infra
  end
  Human -->|Management API| Backend
```

Silinder state mengelompokkan beberapa penyimpanan; ini bukan satu transaksi bersama.
Setiap komponen memiliki catatan persistennya masing-masing. Docker, PostgreSQL, dan data
aplikasi memiliki siklus hidupnya masing-masing.

| Komponen | Tugas secara sederhana | Bukan berarti |
| --- | --- | --- |
| **Backend** | Menerima perintah, memeriksa otoritas, mengelola proyek, rilis, dan diagnostik | Proses yang harus menjadi induk dari setiap aplikasi |
| **Owner** | Memegang proses aplikasi, worker, pool, dan watch pengembangan | Akun administrator atau pemilik proyek |
| **Guardian** | Menjaga generasi backend terpilih tetap diawasi dan mengoordinasikan penggantiannya | Mesin kedua atau klaster high-availability |
| **Manajer layanan OS** | Mengawasi owner dan guardian secara independen di host | Perlindungan terhadap hilangnya host atau disk-nya |
| **Console** | Menampilkan observasi backend dan mengirim permintaan yang terotorisasi | Sumber state aplikasi yang independen |

**Coupled mode** bawaan mempertahankan eksekusi di dalam proses backend. Mode ini tidak
memiliki penggantian backend yang mempertahankan aplikasi seperti pada resident mode.
Mengaktifkan resident mode pada awalnya memerlukan restart aplikasi. Pengawasan residen
terkelola saat ini menargetkan macOS dan Linux. Baca
[kontrak serah terima](./backend-handoff.md) sebelum memilih jalur pembaruan.

## Jelajahi batas kegagalan {#failure-boundaries}

<RuntimeArchitecture hydrate="visible" locale="id" />

Ini adalah skenario penjelasan, bukan koneksi langsung ke mesin Anda.
Koneksi kontrol yang terputus berarti **tidak diketahui** (unknown), bukan berhenti. Mengganti owner
adalah operasi yang terpisah dari mengganti backend saja dan memerlukan
jendela pemeliharaan aplikasi.

## Membaca kartu eksekusi di Console {#console-execution-card}

Untuk kartu seperti `Owner PID 12871 · epoch 134 · active`:

| Bidang | Arti | Cara menggunakannya |
| --- | --- | --- |
| **Owner PID** | ID proses owner pada mesin tersebut | Diagnosis proses tersebut; PID saja bukanlah identitas yang persisten |
| **Epoch** | Generasi pemberian otoritas owner/controller lokal | Membedakan otoritas lama dari pemberian yang saat ini diterima; ini bukan versi paket atau penghitung restart aplikasi |
| **Active** | Fase dari pemberian kontrol eksekusi tersebut | Ini tidak membuktikan bahwa setiap aplikasi dalam keadaan sehat |
| **Pengawasan OS independen** | Owner dan guardian memiliki pengawasan layanan host yang terpisah | Restart backend tidak perlu meruntuhkan pohon proses aplikasi |
| **Guardian PID** | Proses lokal yang mengawasi generasi backend | Diagnosis pengawasan backend secara terpisah dari pengawasan aplikasi |
| **Observasi owner terakhir** | Kapan backend terakhir kali memperoleh observasi owner | Menilai kesegaran data; observasi yang usang bukanlah bukti bahwa proses telah berhenti |

Nama aplikasi dan stack dipilih oleh proyeknya masing-masing. Keduanya bukan peran
tambahan dalam diagram ini. Kesehatan aplikasi, konfirmasi rilis, dan konektivitas
controller adalah observasi yang terpisah.

## Dari workstation ke armada privat {#cluster-subsystem}

```mermaid
flowchart TB
  Engineer["Engineer: browser, CLI or mobile browser"]
  subgraph Control["Choose where management runs"]
    Workstation["Workstation controller"]
    Server["Always-on controller in management network"]
  end
  subgraph Fleet["Your enrolled nodes"]
    A["Node A: backend, owner, applications"]
    B["Node B: backend, owner, applications"]
    C["Node C: backend, owner, applications"]
  end
  Engineer -->|Option A| Workstation
  Engineer -->|Option B| Server
  Workstation -->|Configured authenticated connections| A
  Server -->|Configured authenticated connections| B
  Server -->|Configured authenticated connections| C
  A -.->|Configured operational data path| Storage
  B -.->|Configured operational data path| Storage
  C -.->|Configured operational data path| Storage
  Storage[("Your controller database and release storage")]
```

Ini adalah opsi penempatan, bukan instruksi untuk membuat dua controller yang saling
bersaing. Pilih topologi controller dan kebijakan otoritas. Controller di dalam DMZ
memerlukan rute firewall eksplisit ke node-node yang terdaftar; menempatkan host
di dalam DMZ saja tidak dengan sendirinya menciptakan batas keamanan.

**Fleet** menyediakan inventaris dan operasi jarak jauh. **Koordinasi klaster**
secara opsional menyediakan lease otoritas yang didukung PostgreSQL. Keduanya tidak
secara otomatis memindahkan basis data, memigrasi proses yang berjalan ke host lain, atau
membuat semua operasi aman saat terjadi partisi jaringan. Setiap operasi memerlukan pemeriksaan
otoritas di sisi penerima dan hasil yang terobservasi. [Panduan klaster](./cluster.md)
menjelaskan kontrak yang diimplementasikan.

Menutup peramban atau kehilangan koneksi workstation tidak dengan sendirinya menghentikan
aplikasi residen pada node jarak jauh. Manajemen langsung dan observasi memerlukan
kembalinya koneksi tersebut. Aplikasi juga tetap tunduk pada dependensi data dan
jaringannya sendiri.

## Mengikuti permintaan peluncuran {#orchestrator-subsystem}

```mermaid
sequenceDiagram
  participant User as CLI / Console / agent
  participant Backend as Backend
  participant Owner as Resident owner
  participant App as Application
  User->>Backend: Start the selected project and stack
  Backend->>Backend: Check authority, configuration and release selection
  Backend->>Owner: Scoped launch request with current authority
  Owner->>Owner: Validate intent and launch generation
  Owner->>App: Start the selected runtime
  App-->>Owner: Process and declared readiness observations
  Owner-->>Backend: Observed execution result
  Backend-->>User: Result and release evidence
```

Orchestrator menyelesaikan graf aplikasi yang dipilih dan meluncurkan proses-prosesnya.
Mode pengembangan dapat membangun sumber dan memantau perubahan; rilis yang dipilih
menjalankan artefak yang tersimpan. Fork yang berhasil, pemeriksaan kesehatan yang lolos,
dan rilis yang terkonfirmasi adalah klaim yang berbeda. Gunakan observasi yang dihasilkan
daripada memperlakukan perintah yang dikirimkan sebagai keberhasilan.

## Koneksi ke node {#the-three-planes}

Netron menyediakan kontrak RPC. Transport dan identitas pemanggil menentukan
bagaimana klien mencapainya; layanan RPC aplikasi dan API manajemen
memiliki batas otoritas yang terpisah.

### Soket manajemen lokal {#1-management-plane--unixomnitrondaemonsock}

Jalur manajemen lokal biasanya `~/.omnitron/daemon.sock`. Izin sistem berkasnya
membatasi akses hanya ke akun instans tersebut. Akses soket lokal memiliki hak istimewa;
jangan membagikannya dengan proses yang tidak tepercaya hanya karena proses tersebut bersifat lokal.

### RPC jarak jauh {#2-public-tcp-plane--tcp00009700}

Listener TCP yang dikonfigurasi melayani klien jarak jauh yang terautentikasi. Ketika `host`
dihilangkan, `effectiveBindHost()` secara bawaan menggunakan `127.0.0.1` untuk `master` (peran
bawaan) dan `0.0.0.0` untuk `slave`; deployment jarak jauh yang dapat digunakan memerlukan listener
dan kebijakan jaringan yang disengaja. Autentikasi RPC bukanlah enkripsi transport:
konfigurasikan jaringan atau transport aman yang sesuai dengan deployment tersebut.

### RPC peramban {#3-http--ws-plane--http00009800}

Pada pengaturan Console terhosting standar, nginx menyajikan bundel web dan memproksikan
permintaan HTTP dan WebSocket Netron ke backend. Dengan `httpPort: 9800`,
Console publik berada di `9800` dan port bridge backend berada di `9801` dan `9802`.
Gunakan [panduan konfigurasi](./configuration.md) untuk host dan port yang dipilih;
angka-angka ini tidak mengharuskan eksposur ke Internet publik.

### Autentikasi dan peran {#auth-model--three-roles}

Peran daemon `viewer`, `operator`, dan `admin` mengontrol metode manajemen.
Endpoint autentikasi memiliki kebijakannya sendiri. Pemeriksaan backend yang sama berlaku
baik ketika permintaan berasal dari CLI, Console, maupun adaptor agen. Lihat
[autentikasi dan RBAC](./auth-rbac.md).

## Memulai, mengganti, dan memulihkan {#daemon-lifecycle}

Startup residen menyiapkan owner, guardian, dan backend yang dipilih,
merekonsiliasi intensi proyek yang persisten, serta mengobservasi aplikasi. Serah terima
backend yang kompatibel memeriksa kandidat, mencatat checkpoint, mentransfer kontrol,
dan memverifikasi pemulihan sementara owner tetap hidup.

**Pembaruan owner** menghentikan dan membuat ulang host eksekusi aplikasi. Rencananya
harus menyebutkan stack yang akan di-restart, stack yang dibiarkan berhenti, infrastruktur
yang dipertahankan, dan artefak sebelumnya yang diperlukan untuk pemulihan. Rollback backend
tidak dapat membatalkan migrasi basis data aplikasi. Kegagalan host total memerlukan
pemulihan host beserta data persistennya, bukan sekadar menghubungkan ulang Console.

### Identitas proses {#pid-manager}

Berkas PID dan catatan runtime privat mengidentifikasi proses lokal. Operasi
juga terikat pada identitas owner, generasi otoritas, dan bukti runtime.
PID yang digunakan ulang tidak boleh diperlakukan sebagai bukti bahwa proses sebelumnya selamat.

### State persisten {#state-store--statejson}

State kontrol didukung oleh SQLite. `data/daemon-state.db` milik backend menyimpan
registri dan intensi; eksekusi residen memiliki `execution/state.db` sendiri.
Pemilih runtime memiliki `runtime/state.db` terpisah. Pengiriman log menggunakan
jurnal terpisah. Pengaturan `state.json` yang lama adalah jalur impor untuk state
warisan, bukan model penyimpanan otoritatif saat ini.

Intensi yang tersimpan menyatakan apa yang seharusnya berjalan. Observasi proses menyatakan apa yang
benar-benar terlihat. Observasi yang tersimpan tidak dapat membuktikan bahwa suatu proses masih hidup saat ini.
Jangan hapus state kontrol untuk menyelesaikan hasil yang tidak diketahui.

### Pekerjaan terjadwal {#daemon-scheduler}

Diagnostik terjadwal, cadangan (backup), dan rekonsiliasi memiliki biaya eksekusi
dan sumber dayanya masing-masing. Admisi pembaruan memeriksa operasi yang masih berjalan sebelum
menghentikan controller-nya. Pekerjaan berdurasi panjang memerlukan eksekusi yang terikat dan hasil
yang tercatat; timer periodik saja bukanlah penjadwalan yang persisten.

## Infrastruktur tetap memiliki siklus hidup terpisah {#infrastructure-subsystem}

Backend menyelesaikan sumber daya yang dideklarasikan dan memanggil penyedia infrastrukturnya.
Docker mengelola kontainer dan volume; basis data mengelola catatan persistennya
sendiri. Owner aplikasi mengelola eksekusi aplikasi.

Restart aplikasi yang telah ditinjau dapat mempertahankan kontainer dan data yang ada.
Perubahan deklarasi infrastruktur mungkin memerlukan pembaruan kontainer yang terpisah.
Periksa identitas sumber daya asli, retensi volume, dan pemulihan cadangan dalam
rencana daripada menganggap semua restart memiliki efek yang sama. Lihat
[infrastruktur](./infrastructure.md) dan [kesiapan rilis](./release-readiness.md).

## Layanan operator dan Console {#built-in-rpc-services}

Layanan proyek, rilis, cadangan, berkas, terminal, dan pemantauan mengekspos operasi
backend yang tercakup dalam ruang lingkupnya. [Referensi layanan](./services-reference.md) mencantumkan
kontrak metodenya; ketersediaan bergantung pada peran daemon dan konfigurasi.

### Hosting Console {#webapp-host}

Console adalah klien Prism/React. Frontend-nya dapat diganti secara independen
dari rilis aplikasi, tetapi kontrak frontend/backend harus tetap kompatibel.
Tabel dan kartu kesehatannya menampilkan observasi backend, termasuk
apakah observasi tersebut masih segar.

## Mengikuti data operasional {#data-flow--log-shipping}

```mermaid
flowchart LR
  App["Application output"] --> Journal[("Local delivery journal")]
  Journal --> Files["Rotated log files"]
  Journal --> Backend["Backend collector"]
  Backend --> Store[("Configured log storage")]
  Store -.->|Optional fleet replication| Controller[("Your controller database")]
```

Konsumen pengiriman mengakui kemajuannya masing-masing. Catatan harus tetap disimpan hingga
konsumen yang diperlukan mengonfirmasi pengiriman. Oleh karena itu, collector yang terputus dapat
meninggalkan antrean tertunda (backlog) dan menghabiskan ruang disk. Ini adalah data operasional di bawah
kebijakan penyimpanan Anda, bukan umpan analitik vendor yang wajib.

### Metrik {#data-flow--metrics-aggregation}

Observasi proses masuk ke riwayat lokal dan outbox replikasi. Controller
menarik catatan yang tertunda dan menyimpan riwayat yang dihasilkan. Sebuah grafik
harus membedakan sampel yang hilang dari angka nol yang sehat.
[Panduan observabilitas](./observability.md) membahas pengumpulan, retensi, dan diagnostik penyimpanan.

### Otoritas klaster {#data-flow--leader-election-cluster-mode}

Saat diaktifkan, PostgreSQL melakukan serialisasi perolehan dan pembaruan lease
controller. Epoch-nya merupakan milik otoritas klaster dan berbeda dari epoch owner
lokal yang ditampilkan di Console. Penerima yang didukung memvalidasi otoritas sebelum
menjalankan efek yang dilindungi. Ini bukanlah kuorum konsensus independen atau
jaminan umum untuk failover otomatis. Lihat
[otoritas dan pembatasan efek](./cluster.md#authority-and-effect-fencing).

### Penyimpanan kontrol dan penyimpanan aplikasi {#database-and-diagnostics-boundaries}

Basis data control-plane menyimpan operasi dan observasi. Basis data aplikasi
menyimpan catatan aplikasi tersebut. Pilih proyek dan stack saat mendiagnosis
basis data; basis data controller yang hijau tidak membuktikan bahwa basis data
proyek dapat dijangkau, sehat, atau telah dicadangkan.

## Menyatukan semuanya {#putting-it-together}

Mulailah dengan [konfigurasi](./configuration.md) dan
[model proyek/stack](./projects.md), lalu pilih
[alur kerja rilis](./releases.md). Gunakan [penggantian backend](./backend-handoff.md)
untuk pembaruan controller dan prosedur transisi owner yang terpisah ketika
host eksekusi harus berubah. [Desain control-plane yang tangguh](./resilient-control-plane.md)
menandai proposal dan celah kapabilitas secara eksplisit; dokumen tersebut bukanlah daftar jaminan
yang sudah disediakan oleh setiap instalasi.

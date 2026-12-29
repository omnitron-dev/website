---
id: "id/omnitron/topology"
slug: "/id/docs/omnitron/topology"
title: "Ruang kerja topologi"
description: "Periksa penempatan fisik dan koneksi yang dikonfigurasi, tinjau perubahan target, dan pisahkan intensi target dari eksekusi runtime."
locale: "id"
canonicalId: "omnitron/topology"
canonicalSha256: "6fdd89895a8a28f2"
---

# Ruang kerja topologi {#topology-workspace}

Gunakan **Topology** untuk menjawab tiga pertanyaan: apa yang dideklarasikan, di mana ia berjalan,
dan bukti apa yang mendukung setiap koneksi. Gunakan **Workspace** untuk merancang dan meninjau
penempatan target bagi sebuah proyek dan stack.

:::note{title="Batas eksekusi"}
Ruang kerja menyimpan intensi target. **Accept target** dan `omnitron topology apply`
tidak mengubah konfigurasi proyek yang dapat dieksekusi, tidak memulai atau menghentikan aplikasi, tidak memigrasikan
data, dan tidak memengaruhi auto-resume. Deployment stack biasa tetap menggunakan stack
yang dikonfigurasi pada proyek. Target bukanlah migrasi runtime yang telah disetujui.

Penggantian node otomatis, penjadwalan armada yang sadar sumber daya, dan failover basis data
dijelaskan dalam [desain control-plane yang tangguh](./resilient-control-plane.md).
Fitur-fitur tersebut tidak diaktifkan hanya dengan menyimpan target.
:::

## Membaca peta infrastruktur {#read-the-infrastructure-map}

Peta global menggabungkan inventaris proses/kontainer aktual milik daemon ini dengan
observasi stack jarak jauh di seluruh proyek yang terdaftar. Memilih proyek atau stack
akan mempersempit tampilan tersebut. Kartu replika memiliki identitas node fisik: dua node yang menjalankan
aplikasi yang sama tetap menjadi penempatan yang terpisah.

| Bukti | Arti |
| --- | --- |
| Observasi proses | Daemon pemilik menjawab dengan proses ini beserta statusnya |
| Observasi kontainer | Runtime pemilik mengembalikan status dan kesehatan kontainer ini |
| Endpoint terkonfigurasi | Konfigurasi peluncuran aplikasi mencantumkan tujuan ini |
| Dependensi terdeklarasi | Aplikasi mendeklarasikan dependensi startup |
| Observasi tidak diketahui | Sumber ini tidak dapat dibaca; ketiadaan atau kegagalan belum terbukti |

Koneksi yang diturunkan dari konfigurasi tidak menandakan adanya lalu lintas aktif. Endpoint
loopback hanya terhubung ke layanan pada node fisik yang sama. Endpoint yang ambigu
tidak akan ditempelkan secara sembarangan ke basis data pertama yang cocok. Kontainer yang telah
berhenti tidak dianggap sehat hanya karena pemeriksaan kesehatan terakhirnya berhasil.

Observasi jarak jauh mempertahankan galat per node dan waktu observasi. Replika yang tidak dapat
dijangkau tidak menghapus replika yang sehat, tidak berubah menjadi inventaris kosong, dan tidak dihitung sebagai
aplikasi yang dipastikan berhenti. Ringkasan aplikasi logis dapat berstatus terdegradasi sementara
inspektur node menjelaskan penempatan mana yang tidak dapat dibaca.

Menggeser grafik hanya mengubah tata letak tampilan. Pencarian, tampilan grafik/daftar, inspektur
koneksi, dan [navigasi keyboard](./console.md#topology) tetap tersedia tanpa
mengubah intensi deployment.

## Isolasi layanan aplikasi {#application-service-isolation}

Topologi proses adalah grafik RPC lokal di dalam satu peluncuran aplikasi. Setiap
aplikasi yang mendeklarasikan `topology.expose` atau `topology.access` menerima konteks
Netron native miliknya sendiri dan listener Unix privat, yang dimiliki oleh pemilik proses
residen. Namespace manajemen backend tetap terpisah.

Dua proyek, stack, atau instans dapat mengekspos nama dan versi layanan yang sama
tanpa berbagi penyedia. Sebagai contoh, `sample/dev/quotes` dan
`sample/test/quotes` keduanya dapat mengekspos `CollectorWorker`; setiap konsumen me-resolve
worker milik aplikasinya sendiri melalui `createToken('topology:CollectorWorker')`.
Tidak diperlukan penggantian nama layanan atau konfigurasi namespace tambahan.

Di dalam satu aplikasi, setiap nama/versi layanan memiliki satu penyedia yang dideklarasikan.
Penyedia kedua akan menyebabkan galat startup; Omnitron tidak pernah menggantikan penyedia lain
secara diam-diam. Proksi pool mempertahankan penyeimbangan beban PM, dan proksi singleton me-resolve
child saat ini setelah restart tanpa mengganti definisi layanan milik konsumen.

Pemeriksaan penemuan berbatas yang sama berlaku untuk pool maupun proses tunggal. Sebuah aplikasi
tetap berstatus `starting` hingga seluruh child yang dideklarasikan telah dimulai dan publikasi penyedia
selesai; satu child yang siap saja tidak dapat mengumumkan aplikasi yang belum selesai sebagai online. Layanan
yang dapat dipanggil yang hilang, metadata yang tidak valid, dan kegagalan RPC mempertahankan nama aplikasi dan
penyedia dalam galat startup. Inspeksi CLI dan detail aplikasi di Console
membaca kegagalan tercatat yang sama. Startup yang gagal akan melepaskan sumber daya peluncuran tersebut;
pembersihan yang tidak lengkap tetap dimiliki dan dapat dicoba ulang alih-alih
dilaporkan sebagai penghentian yang berhasil.

Menghentikan atau membangun ulang satu aplikasi hanya menutup listener dan penyedianya.
Handoff backend mempertahankan konteks yang dipegang oleh pemilik ini. SDK aplikasi yang sudah tersegel
tetap menggunakan kontrak bootstrap dan API `topology.access` mereka. Pemilik versi lama
harus ditingkatkan untuk mendapatkan isolasi ini; kapabilitas tersebut dilaporkan sebagai
`applicationTopology@1`, dan peningkatan pemilik memerlukan restart aplikasi yang terencana.

Koneksi yang disengaja ke layanan publik aplikasi lain menggunakan endpoint
Netron eksplisit. Pencarian sibling polos tidak pernah melakukan fallback ke aplikasi lain atau
ke soket manajemen. Direktori Unix menggunakan `0700` dan soket menggunakan `0600`;
hal ini memisahkan namespace perutean, sementara akun OS dan kontainer menyediakan
isolasi antara beban kerja yang tidak saling memercayai.

## Cakupan deklarasi {#declaration-coverage}

Buka **Declarations** untuk proyek yang dipilih guna menyegarkan metadata bootstrap
yang digunakan oleh peta. Tindakan administratif ini membaca setiap bootstrap unik di dalam
proses terpisah dan meng-commit deklarasi `requires` serta `omnitronConfig`-nya ke
penyimpanan SQLite daemon. Tindakan ini tidak memanggil hook siklus hidup aplikasi maupun memulai
stack. Proses impor dapat mengeksekusi kode proyek tepercaya: penyegaran adalah operasi admin
eksplisit, sedangkan pembacaan oleh viewer biasa tidak pernah mengimpor kode bootstrap.

```bash
# All registered configurations and stacks of one project
omnitron topology refresh sample
# One stack, using the same authorization and result as Console
omnitron --json topology refresh sample prod
# Or capture declarations from a prepared local release without switching the live stack
omnitron --json topology refresh sample prod --release <release-id>
omnitron --json project topology sample --stack prod
```

Jendela pembacaan dibatasi hingga 30 detik per bootstrap dan 90 detik di seluruh
proyek. Deklarasi yang gagal atau tidak terbaca akan mempertahankan snapshot sebelumnya serta menampilkan
peringatan cakupan; CLI keluar dengan kode bukan nol untuk hasil parsial. Lakukan penyegaran setelah membangun ulang
aplikasi atau mengubah dependensinya. Timeout HTTP bukanlah pembatalan:
muat ulang peta untuk memeriksa cakupan yang telah di-commit sebelum mencoba kembali.

Bentangkan **declarations available** di bawah bilah alat untuk memeriksa sumber dan
waktu pengambilan setiap aplikasi. Grafik JSON dan `topology show` mengekspos cakupan yang sama:

| Sumber | Arti |
| --- | --- |
| `entry` | Tidak ada bootstrap; dependensi berasal dari entri aplikasi yang dikonfigurasi |
| `launch` | Deklarasi diambil oleh pemilik eksekusi saat memuat aplikasi ini |
| `snapshot` | Deklarasi tersimpan dari penyegaran eksplisit atau persiapan stack |
| `memory` | Metadata kompatibilitas yang hanya tersedia di cache/checkpoint proses sebelumnya |
| `missing` | Deklarasi bootstrap tidak tersedia; konfigurasi eksplisit saja tidak cukup untuk cakupan penuh |

Pemilik baru membawa deklarasi peluncuran melintasi handoff backend. Snapshot yang tersimpan
juga bertahan melewati cold restart backend. Grafik melaporkan berkas bootstrap tangkapan yang berubah atau hilang
tanpa mengeksekusinya. Hash-nya hanya mencakup berkas bootstrap sumber/terkompilasi yang dipilih,
**bukan seluruh pohon dependensi yang diimpor**. Snapshot bukanlah
pemantau kode berkelanjutan maupun bukti koneksi aktif. Kegagalan, sumber, dan waktu
pengambilan tetap terlihat alih-alih mengubah dependensi yang tidak diketahui menjadi tidak ada.
Catatan deklarasi privat tetap berada di penyimpanan daemon; respons viewer berisi
identitas endpoint yang telah disanitasi, bukti dependensi, dan cakupan, tanpa pernah menyertakan nilai
environment maupun kredensial.

## Merancang target {#design-a-target}

1. Pilih proyek dan stack, lalu buka **Workspace**.
2. Di **Placement**, pilih aplikasi proyek yang diaktifkan dan tugaskan ke
   node armada yang terdaftar. Target lokal tidak memiliki node jarak jauh; target jarak jauh memiliki
   satu; target klaster memiliki satu atau lebih.
3. Periksa **Connections**. Runtime layanan berasal dari aturan normalisasi
   dan binding infrastruktur yang sama seperti saat provisi. Sifat stateful yang tidak diketahui tetap
   tidak terverifikasi; diagram tidak memberikan izin untuk memindahkan lokasi basis data.
4. Klik **Save draft** atau tekan Ctrl/Command+S. Penyimpanan dilindungi dari penyuntingan
   bersamaan dari sesi Console atau CLI lain.
5. Klik **Review plan** untuk memeriksa penambahan, penghapusan, metadata node sebelum/sesudah, dan masalah pemblokir. Sebuah rencana
   terikat pada konfigurasi serta revisi draf saat ini dan kedaluwarsa setelah sepuluh menit.
6. **Accept target** menyimpan ID rencana tersebut secara persis. Tindakan ini membiarkan konfigurasi deployment dan restart
   tetap tidak berubah. Ekspor target portabel dengan **Export JSON**.

Viewer dan operator dapat memeriksa ruang kerja. Mutasinya saat ini memerlukan
peran administrator. Server memberlakukan gerbang yang sama untuk Console dan CLI.
Definisi aplikasi, nilai environment, dan kredensial SSH tidak ikut berpindah di dalam
dokumen portabel maupun konfigurasi stack viewer.

Jika terjadi penyuntingan bersamaan atau perubahan konfigurasi proyek, muat ulang target yang tersimpan atau
pilih **Rebase edits**. Rebase memuat basis terbaru sambil mempertahankan suntingan Anda
secara lokal; simpan dan tinjau kembali. Fitur ini tidak menggabungkan atau menerapkan rencana yang berkonflik secara diam-diam.
Menutup editor yang memiliki perubahan belum tersimpan akan meminta konfirmasi sebelum membuang suntingan lokal. Jendela sempit menggunakan
dialog setinggi penuh dengan konten yang berada di dalam area gulirnya.

## Paritas CLI {#cli-parity}

| Perintah | Hasil |
| --- | --- |
| `omnitron topology refresh` | Pengambilan deklarasi admin eksplisit tanpa restart beban kerja (berikan `--release <id>` dengan stack yang tepat untuk memeriksa rilis lokal yang telah disiapkan) |
| `omnitron topology show` | Target terkonfigurasi, target diterima, dan celah observasi |
| `omnitron topology export` | Dokumen JSON portabel |
| `omnitron topology draft` | Penyimpanan draf yang dilindungi revisi |
| `omnitron topology plan` | Validasi dan rencana tinjauan yang dapat kedaluwarsa |
| `omnitron topology apply` | Menerima ID rencana target eksplisit; tanpa eksekusi runtime |

```bash
omnitron topology show sample prod
omnitron --json topology show sample prod
omnitron topology export sample prod > prod.topology.json

# Edit the exported target, then save and review it.
omnitron topology draft sample prod prod.topology.json
omnitron topology plan sample prod

# Use the explicit ID returned by plan. This accepts target intent only.
omnitron topology apply sample prod <plan-id>
```

Perintah `topology export` biasa menuliskan dokumen portabel secara langsung. Dengan `--json`,
amplop CLI standar memuat dokumen tersebut di dalam `data`; ekstrak terlebih dahulu sebelum mengimpor.

Ruang kerja JSON memuat `configured`, `desired`, `draft`, `plans`, `observed`,
bukti layanan/dependensi, dan pilihan node terdaftar. `configured` adalah konfigurasi
proyek yang dapat dieksekusi saat ini. `desired` adalah target yang telah diterima, atau penempatan terkonfigurasi
apabila belum ada yang diterima. Gunakan pembedaan ini dalam otomasi.

Dokumen portabel v1 dibuat ringkas secara sengaja:

```json
{
  "version": 1,
  "type": "cluster",
  "apps": ["api", "worker"],
  "nodes": [
    { "host": "app-a.example", "port": 9700, "role": "app", "apps": ["api"] },
    { "host": "app-b.example", "port": 9700, "role": "worker", "apps": ["worker"] }
  ]
}
```

Nama harus mengidentifikasi aplikasi yang diaktifkan. Field yang tidak dikenal, kredensial yang disematkan dalam
dokumen, node/aplikasi duplikat, aplikasi yang belum ditugaskan, dan dependensi yang tidak valid
akan ditolak. `dependsOn` saat startup tetap bersifat lokal: ia tidak dapat berubah menjadi kesiapan
lintas host hanya dengan menempatkan targetnya di tempat lain. `port` node adalah port RPC
daemon, bukan port basis data, Redis, atau gateway.

## Ketahanan dan batasan {#durability-and-limits}

Draf, target yang diterima, dan catatan penerimaan terkait menggunakan penyimpanan
SQLite daemon lokal. Perbandingan revisi dan penerimaan berbagi transaksi immediate
dengan ketahanan FULL WAL. Ini merupakan ketahanan lokal, bukan konsensus multi-controller
ataupun jaminan terhadap kehilangan mesin dan disknya. Cadangkan state daemon
sebagai bagian dari pemulihan control-plane.

Jendela rencana terbaru menampung dua puluh rencana. Mengulangi rencana yang diterima dan masih tersimpan
akan mengembalikan hasil sebelumnya; ID rencana yang telah terhapus akan ditolak dan tidak pernah dieksekusi ulang. Rencana belum diterima yang usang,
kedaluwarsa, atau tidak valid tidak dapat mengubah target. Audit PostgreSQL adalah
catatan tambahan yang dapat dicari; ia bukan otoritas penentu apakah penerimaan lokal telah
di-commit.

Eksekutor saat ini mendukung subset aplikasi per node melalui konfigurasi
stack yang ada. Daftar `nodes[].apps` eksplisit lebih diprioritaskan daripada label
peran; daftar kosong tidak menugaskan proses aplikasi apa pun. Bila dihilangkan, node klaster
dengan peran `database` atau `cache` mempertahankan nilai bawaan khusus infrastruktur mereka; penempatan
lainnya mempertahankan nilai bawaan semua aplikasi. Planner, observer, dan eksekutor
berbagi aturan ini. Deklarasi infrastruktur
tetap diprovisi per node yang dideklarasikan. Ini **bukan** penempatan layanan selektif,
replikasi basis data yang sudah ada, ataupun pemindahan otomatis volumenya.

Mengubah label peran sebuah node tidak menciptakan klaster basis data. Mengganti host di dalam
sebuah target tidak memberikan otorisasi untuk mengambil alih identitas writer. Operasi tersebut memerlukan
kontrak sumber daya, eksekusi, fencing, dan pemulihan data dalam desain
control-plane.

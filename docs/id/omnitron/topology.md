---
id: "id/omnitron/topology"
slug: "/id/docs/omnitron/topology"
title: "Ruang kerja topologi"
description: "Periksa penempatan fisik dan koneksi yang dikonfigurasi, tinjau perubahan target, serta pisahkan maksud target dari eksekusi runtime."
locale: "id"
canonicalId: "omnitron/topology"
canonicalSha256: "fcadca3a64a353dd"
---

# Ruang kerja topologi {#topology-workspace}

Gunakan **Topology** untuk menjawab tiga pertanyaan: apa yang dideklarasikan, di mana
ia berjalan, dan bukti apa yang mendukung setiap koneksi. Gunakan **Workspace** untuk
merancang dan meninjau penempatan target bagi suatu proyek dan stack.

:::note{title="Batasan eksekusi"}
Ruang kerja menyimpan maksud target. **Accept target** dan `omnitron topology apply`
tidak mengubah konfigurasi proyek yang dapat dieksekusi, tidak memulai atau menghentikan
aplikasi, tidak memigrasikan data, dan tidak memengaruhi auto-resume. Deployment stack
biasa tetap menggunakan stack proyek yang dikonfigurasi. Sebuah target bukanlah migrasi
runtime yang telah diterima (admitted).

Penggantian node otomatis, penjadwalan armada berbasis sumber daya, dan failover
basis data dispesifikasikan dalam [desain control-plane yang tangguh](./resilient-control-plane.md).
Fitur-fitur tersebut tidak diaktifkan hanya dengan menyimpan target.
:::

## Membaca peta infrastruktur {#read-the-infrastructure-map}

Peta global menggabungkan inventaris proses/kontainer aktual milik daemon ini dengan
observasi stack jarak jauh di seluruh proyek yang terdaftar. Pemilihan proyek atau
stack akan mempersempit tampilan tersebut. Kartu replika memiliki identitas node fisik:
dua node yang menjalankan aplikasi yang sama tetap menjadi penempatan yang terpisah.

| Bukti | Arti |
| --- | --- |
| Observasi proses | Daemon pemilik merespons dengan proses ini beserta statusnya |
| Observasi kontainer | Runtime pemilik mengembalikan status dan kondisi kesehatan kontainer ini |
| Endpoint terkonfigurasi | Konfigurasi peluncuran aplikasi menyebutkan tujuan ini |
| Dependensi terdeklarasi | Aplikasi mendeklarasikan dependensi startup |
| Observasi tidak diketahui | Sumber ini tidak dapat dibaca; ketiadaan atau kegagalan belum terbukti |

Koneksi yang diturunkan dari konfigurasi tidak mengklaim adanya lalu lintas langsung.
Endpoint loopback hanya terhubung ke layanan pada node fisik yang sama. Endpoint yang
ambigu tidak ditempelkan secara sembarang ke basis data pertama yang cocok. Kontainer
yang telah berhenti tidak dianggap sehat hanya karena pemeriksaan kesehatan terakhirnya
berhasil.

Observasi jarak jauh mempertahankan error per-node dan waktu observasi. Replika yang
tidak dapat dijangkau tidak menghapus replika yang sehat, tidak menjadi inventaris
kosong, dan tidak dihitung sebagai aplikasi yang terkonfirmasi berhenti. Ringkasan
aplikasi logis dapat berstatus degraded sementara inspektur node menjelaskan penempatan
mana yang tidak dapat dibaca.

Menggeser grafik hanya mengubah tata letak tampilan. Pencarian, tampilan grafik/daftar,
inspektur koneksi, dan [navigasi keyboard](./console.md#topology) tetap tersedia
tanpa mengubah maksud deployment.

## Isolasi layanan aplikasi {#application-service-isolation}

Topologi proses adalah grafik RPC lokal di dalam satu peluncuran aplikasi. Setiap
aplikasi yang mendeklarasikan `topology.expose` atau `topology.access` menerima
konteks Netron native miliknya sendiri dan listener Unix privat, yang dimiliki oleh
pemilik proses residen. Namespace manajemen backend tetap terpisah.

Dua proyek, stack, atau instance dapat mengekspos nama dan versi layanan yang sama
tanpa berbagi penyedia. Misalnya, `sample/dev/quotes` dan `sample/test/quotes`
keduanya dapat mengekspos `CollectorWorker`; setiap konsumen menyelesaikan worker
aplikasinya sendiri melalui `createToken('topology:CollectorWorker')`. Tidak diperlukan
penggantian nama layanan atau konfigurasi namespace tambahan.

Di dalam satu aplikasi, setiap nama/versi layanan memiliki satu penyedia yang
dideklarasikan. Penyedia kedua merupakan error startup; Omnitron tidak pernah
mengganti penyedia lain secara diam-diam. Proxy pool mempertahankan penyeimbangan beban
PM, dan proxy singleton menyelesaikan child saat ini setelah restart tanpa mengganti
definisi layanan milik konsumen.

Pemeriksaan penemuan berbatas yang sama berlaku untuk pool maupun proses tunggal.
Sebuah aplikasi tetap berada dalam status `starting` hingga child yang dideklarasikan
telah berjalan dan publikasi penyedia selesai; satu child yang siap saja tidak dapat
mengumumkan aplikasi yang belum selesai sebagai online. Layanan callable yang hilang,
metadata yang tidak valid, dan kegagalan RPC mempertahankan nama aplikasi serta nama
penyedia dalam error startup. Inspeksi CLI dan detail aplikasi di Console membaca
kegagalan tercatat yang sama. Startup yang gagal melepaskan sumber daya peluncuran
tersebut; pembersihan yang tidak lengkap tetap dimiliki dan dapat dicoba ulang alih-alih
dilaporkan sebagai penghentian yang berhasil.

Menghentikan atau membangun ulang satu aplikasi hanya menutup listener dan penyedianya.
Handoff backend mempertahankan konteks yang dipegang oleh pemilik ini. SDK aplikasi
tersegel yang ada tetap menggunakan kontrak bootstrap dan API `topology.access` mereka.
Pemilik yang lebih lama harus ditingkatkan untuk memperoleh isolasi ini; kapabilitas
tersebut dilaporkan sebagai `applicationTopology@1`, dan peningkatan pemilik
memerlukan restart aplikasi yang terencana.

Koneksi yang disengaja ke layanan publik milik aplikasi lain menggunakan endpoint
Netron eksplisit. Pencarian sibling polos tidak pernah beralih (fallback) ke aplikasi
lain atau ke soket manajemen. Direktori Unix menggunakan `0700` dan soket menggunakan
`0600`; hal ini memisahkan namespace perutean, sementara akun OS dan kontainer
menyediakan isolasi di antara beban kerja yang tidak saling memercayai.

## Cakupan deklarasi {#declaration-coverage}

Buka **Declarations** untuk proyek yang dipilih guna menyegarkan metadata bootstrap
yang digunakan oleh peta. Tindakan administratif ini membaca setiap bootstrap unik di
dalam proses terpisah dan melakukan commit atas deklarasi `requires` dan
`omnitronConfig`-nya ke penyimpanan SQLite daemon. Tindakan ini tidak memanggil hook
siklus hidup aplikasi atau memulai stack. Proses impor dapat mengeksekusi kode proyek
yang tepercaya: penyegaran adalah operasi admin eksplisit, sedangkan pembacaan oleh
viewer biasa tidak pernah mengimpor kode bootstrap.

```bash
# All registered configurations and stacks of one project
omnitron topology refresh sample
# One stack, using the same authorization and result as Console
omnitron --json topology refresh sample prod
omnitron --json project topology sample --stack prod
```

Jendela pembacaan dibatasi hingga 30 detik per bootstrap dan 90 detik di seluruh proyek.
Deklarasi yang gagal atau tidak terbaca mempertahankan snapshot sebelumnya dan
peringatan cakupan yang terlihat; CLI keluar dengan kode bukan nol untuk hasil parsial.
Segarkan setelah membangun ulang aplikasi atau mengubah dependensinya. Timeout HTTP
bukanlah pembatalan: muat ulang peta untuk memeriksa cakupan yang telah di-commit
sebelum mencoba lagi.

Perluas **declarations available** di bawah toolbar untuk memeriksa sumber dan waktu
penangkapan masing-masing aplikasi. Grafik JSON dan `topology show` menampilkan
cakupan yang sama:

| Sumber | Arti |
| --- | --- |
| `entry` | Tidak ada bootstrap; dependensi berasal dari entri aplikasi yang dikonfigurasi |
| `launch` | Deklarasi yang ditangkap oleh execution owner saat memuat aplikasi ini |
| `snapshot` | Deklarasi persisten dari penyegaran eksplisit atau persiapan stack |
| `memory` | Metadata kompatibilitas yang hanya tersedia di cache/checkpoint proses sebelumnya |
| `missing` | Deklarasi bootstrap tidak tersedia; konfigurasi eksplisit saja tidak memadai untuk cakupan penuh |

Pemilik baru membawa deklarasi peluncuran melintasi handoff backend. Snapshot persisten
juga bertahan melewati cold restart backend. Grafik melaporkan file bootstrap yang
ditangkap apabila berubah atau hilang tanpa mengeksekusinya. Hash-nya mencakup file
bootstrap sumber/terkompilasi yang dipilih, **bukan seluruh pohon dependensi yang
diimpor**. Snapshot bukanlah pemantau kode berkelanjutan maupun bukti koneksi
langsung. Kegagalan, sumber, dan waktu penangkapan tetap terlihat alih-alih mengubah
dependensi yang tidak diketahui menjadi dependensi yang tidak ada. Catatan deklarasi
privat tetap berada di penyimpanan daemon; respons viewer hanya berisi identitas
endpoint yang telah disanitasi, bukti dependensi, dan cakupan, tidak pernah berisi
nilai environment atau kredensial.

## Merancang target {#design-a-target}

1. Pilih proyek dan stack, lalu buka **Workspace**.
2. Di **Placement**, pilih aplikasi proyek yang diaktifkan dan tetapkan ke node armada
   yang terdaftar. Target lokal tidak memiliki node jarak jauh; target jarak jauh
   memiliki satu node; target klaster memiliki satu atau lebih node.
3. Periksa **Connections**. Runtime layanan berasal dari aturan normalisasi dan
   pengikatan infrastruktur yang sama dengan provisioning. Sifat stateful yang tidak
   diketahui tetap berstatus belum terverifikasi; diagram tidak memberikan izin untuk
   memindahkan basis data.
4. Klik **Save draft** atau tekan Ctrl/Command+S. Penyimpanan dilindungi dari
   penyuntingan bersamaan dari sesi Console atau CLI lain.
5. Klik **Review plan** untuk memeriksa penambahan, penghapusan, metadata node
   sebelum/sesudah, dan masalah pemblokir. Suatu rencana terikat pada konfigurasi saat
   ini dan revisi draf, serta kedaluwarsa setelah sepuluh menit.
6. **Accept target** menyimpan ID rencana yang persis tersebut. Tindakan ini membiarkan
   konfigurasi deployment dan restart tidak berubah. Ekspor target portabel dengan
   **Export JSON**.

Viewer dan operator dapat memeriksa ruang kerja. Mutasinya saat ini memerlukan peran
administrator. Server memberlakukan gerbang yang sama untuk Console dan CLI. Definisi
aplikasi, nilai environment, dan kredensial SSH tidak ikut disertakan dalam dokumen
portabel maupun konfigurasi stack viewer.

Saat terjadi penyuntingan bersamaan atau perubahan konfigurasi proyek, muat ulang target
yang tersimpan atau pilih **Rebase edits**. Rebase memuat basis terbaru sambil tetap
mempertahankan suntingan Anda secara lokal; simpan dan tinjau kembali. Fitur ini tidak
menggabungkan atau menerapkan rencana yang berkonflik secara diam-diam. Menutup editor
yang memiliki perubahan belum tersimpan akan meminta konfirmasi sebelum membuang
suntingan lokal. Jendela sempit menggunakan dialog tinggi penuh dengan konten yang
tertampung di dalam area gulirnya.

## Kesetaraan CLI {#cli-parity}

| Perintah | Hasil |
| --- | --- |
| `omnitron topology refresh` | Penangkapan deklarasi admin secara eksplisit tanpa memulai ulang beban kerja |
| `omnitron topology show` | Target yang dikonfigurasi, target yang diterima, dan celah observasi |
| `omnitron topology export` | Dokumen JSON portabel |
| `omnitron topology draft` | Penyimpanan draf yang dilindungi revisi |
| `omnitron topology plan` | Validasi dan rencana tinjauan yang memiliki masa kedaluwarsa |
| `omnitron topology apply` | Menerima ID rencana target secara eksplisit; tanpa eksekusi runtime |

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

Perintah `topology export` normal menulis dokumen portabel secara langsung. Dengan
`--json`, amplop CLI standar memuat dokumen tersebut di dalam `data`; ekstrak terlebih
dahulu sebelum mengimpor.

Ruang kerja JSON berisi `configured`, `desired`, `draft`, `plans`, `observed`, bukti
layanan/dependensi, dan pilihan node terdaftar. `configured` adalah konfigurasi proyek
yang saat ini dapat dieksekusi. `desired` adalah target yang diterima, atau penempatan
yang dikonfigurasi ketika belum ada yang diterima. Gunakan pembedaan ini dalam otomasi.

Dokumen v1 portabel sengaja dibuat ringkas:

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

Nama harus mengidentifikasi aplikasi yang diaktifkan. Field yang tidak diketahui,
kredensial yang tertanam di dalam dokumen, node/aplikasi duplikat, aplikasi yang belum
ditetapkan, dan dependensi yang tidak valid akan ditolak. `dependsOn` saat startup
tetap bersifat lokal: ia tidak dapat berubah menjadi kesiapan lintas-host hanya dengan
menempatkan targetnya di tempat lain. `port` node adalah port RPC daemon, bukan port
basis data, Redis, atau gateway.

## Durabilitas dan batasan {#durability-and-limits}

Draf, target yang diterima, dan catatan penerimaan yang terkait menggunakan penyimpanan
SQLite daemon lokal. Perbandingan revisi dan penerimaan berbagi transaksi langsung
dengan durabilitas FULL WAL. Ini adalah durabilitas lokal, bukan konsensus
multi-controller atau jaminan terhadap hilangnya mesin beserta disknya. Cadangkan
status daemon sebagai bagian dari pemulihan control-plane.

Jendela rencana terbaru memuat dua puluh rencana. Mengulang rencana yang diterima dan
masih tersimpan akan mengembalikan hasil sebelumnya; ID rencana yang telah tergeser
keluar akan ditolak dan tidak pernah dieksekusi ulang. Rencana yang usang, kedaluwarsa,
atau tidak valid dan belum diterima tidak dapat mengubah target. Audit PostgreSQL
merupakan catatan tambahan yang dapat dicari; ia bukan otoritas untuk menentukan apakah
penerimaan lokal telah di-commit.

Eksekutor saat ini mendukung subset aplikasi per-node melalui konfigurasi stack yang
ada. Daftar `nodes[].apps` eksplisit diprioritaskan di atas label peran; daftar kosong
tidak menetapkan proses aplikasi apa pun. Jika dihilangkan, node klaster dengan peran
`database` atau `cache` mempertahankan default khusus infrastrukturnya; penempatan
lainnya mempertahankan default semua-aplikasi. Perencana, pengamat, dan eksekutor
berbagi aturan ini. Deklarasi infrastruktur tetap di-provision per node yang
dideklarasikan. Ini **bukan** penempatan layanan selektif, replikasi basis data yang
ada, ataupun pemindahan volume secara otomatis.

Mengubah label peran suatu node tidak menciptakan klaster basis data. Mengganti host
dalam suatu target tidak memberikan otorisasi untuk mengambil alih identitas writer.
Operasi tersebut memerlukan kontrak sumber daya, eksekusi, fencing, dan pemulihan data
dalam desain control-plane.

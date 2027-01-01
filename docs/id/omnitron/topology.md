---
id: "id/omnitron/topology"
slug: "/id/docs/omnitron/topology"
title: "Ruang kerja topologi"
description: "Periksa penempatan fisik dan koneksi yang dikonfigurasi, tinjau perubahan target, dan pisahkan intensi target dari eksekusi runtime."
locale: "id"
canonicalId: "omnitron/topology"
canonicalSha256: "bb33c4d31ead08ba"
---

# Ruang kerja topologi {#topology-workspace}

Gunakan **Topology** untuk menjawab tiga pertanyaan: apa yang dideklarasikan, di mana ia berjalan,
dan bukti apa yang mendukung setiap koneksi. Gunakan **Workspace** untuk merancang dan meninjau
penempatan target untuk sebuah proyek dan stack.

:::note{title="Batas eksekusi"}
Ruang kerja menyimpan intensi target. **Accept target** dan `omnitron topology apply`
tidak mengubah konfigurasi proyek yang dapat dieksekusi, memulai atau menghentikan aplikasi, memigrasikan
data, atau memengaruhi auto-resume. Deployment stack biasa tetap menggunakan
stack proyek yang dikonfigurasi. Sebuah target bukanlah migrasi runtime yang telah diterima.

Penggantian node otomatis, penjadwalan fleet berbasis sumber daya, dan failover basis data
dijelaskan dalam [desain control-plane yang tangguh](./resilient-control-plane.md).
Fitur-fitur tersebut tidak diaktifkan hanya dengan menyimpan sebuah target.
:::

## Membaca peta infrastruktur {#read-the-infrastructure-map}

Peta global menggabungkan inventaris proses/kontainer aktual dari daemon ini dengan
observasi stack jarak jauh di seluruh proyek yang terdaftar. Pemilihan proyek atau stack
mempersempit tampilan tersebut. Kartu replika memiliki identitas node fisik: dua node yang menjalankan
aplikasi yang sama tetap menjadi penempatan yang terpisah.

| Bukti | Arti |
| --- | --- |
| Observasi proses | Daemon pemilik menjawab dengan proses ini beserta statusnya |
| Observasi kontainer | Runtime pemilik mengembalikan status dan kesehatan kontainer ini |
| Endpoint terkonfigurasi | Konfigurasi peluncuran aplikasi mencantumkan destinasi ini |
| Dependensi terdeklarasi | Aplikasi mendeklarasikan dependensi startup |
| Observasi tidak diketahui | Sumber ini tidak dapat dibaca; ketiadaan atau kegagalan belum terbukti |

Koneksi yang diturunkan dari konfigurasi tidak mengklaim adanya lalu lintas langsung. Endpoint
loopback hanya terhubung ke layanan pada node fisik yang sama. Endpoint yang ambigu
tidak serta-merta dihubungkan ke basis data pertama yang cocok. Kontainer yang telah
berhenti tidak dianggap sehat hanya karena pemeriksaan kesehatan terakhirnya berhasil.

Observasi jarak jauh mempertahankan galat per node dan waktu observasi. Replika yang
tidak dapat dijangkau tidak menghapus replika yang sehat, tidak menjadi inventaris kosong, dan tidak dihitung sebagai
aplikasi yang dikonfirmasi berhenti. Ringkasan aplikasi logis dapat berstatus terdegradasi sementara
inspektur node menjelaskan penempatan mana yang tidak dapat dibaca.

Menggeser graf hanya mengubah tata letak tampilan. Pencarian, tampilan graf/daftar, inspektur
koneksi, dan [navigasi keyboard](./console.md#topology) tetap tersedia tanpa
mengubah intensi deployment.

## Isolasi layanan aplikasi {#application-service-isolation}

Topologi proses adalah graf RPC lokal di dalam satu peluncuran aplikasi. Setiap
aplikasi yang mendeklarasikan `topology.expose` atau `topology.access` menerima konteks
Netron native miliknya sendiri dan listener Unix privat, yang dimiliki oleh
process owner residen. Namespace manajemen backend bersifat terpisah.

Dua proyek, stack, atau instans dapat mengekspos nama dan versi layanan yang sama
tanpa berbagi penyedia. Sebagai contoh, `sample/dev/quotes` dan
`sample/test/quotes` sama-sama dapat mengekspos `CollectorWorker`; setiap konsumen me-resolve
worker aplikasinya sendiri melalui `createToken('topology:CollectorWorker')`.
Tidak diperlukan penggantian nama layanan atau konfigurasi namespace tambahan.

Di dalam satu aplikasi, setiap nama/versi layanan memiliki satu penyedia yang dideklarasikan.
Penyedia kedua merupakan galat startup; Omnitron tidak pernah menggantikan penyedia lain
secara diam-diam. Proxy pool mempertahankan load balancing PM, dan proxy singleton me-resolve
child saat ini setelah restart tanpa mengganti definisi layanan konsumen.

Pemeriksaan penemuan terbatas yang sama berlaku untuk pool maupun proses tunggal. Sebuah aplikasi
tetap berstatus `starting` hingga child yang dideklarasikannya telah berjalan dan publikasi penyedia
telah selesai; satu child yang siap saja tidak dapat mengumumkan aplikasi yang belum selesai sebagai online. Layanan callable
yang hilang, metadata tidak valid, dan kegagalan RPC mempertahankan nama aplikasi dan
penyedia di dalam galat startup. Inspeksi CLI dan detail aplikasi di Console
membaca kegagalan terekam yang sama. Startup yang gagal melepaskan sumber daya peluncuran
tersebut; pembersihan yang belum tuntas tetap dimiliki dan dapat dicoba ulang alih-alih
dilaporkan sebagai penghentian yang berhasil.

Menghentikan atau membangun ulang satu aplikasi hanya menutup listener dan penyedianya.
Handoff backend mempertahankan konteks yang dipegang oleh owner ini. SDK aplikasi tersegel yang sudah ada
tetap menggunakan kontrak bootstrap dan API `topology.access` mereka. Owner yang lebih lama
harus ditingkatkan versinya untuk mendapatkan isolasi ini; kapabilitas tersebut dilaporkan sebagai
`applicationTopology@1`, dan peningkatan owner memerlukan restart aplikasi yang terencana.

Koneksi yang disengaja ke layanan publik aplikasi lain menggunakan endpoint Netron
eksplisit. Pencarian sibling polos tidak pernah melakukan fallback ke aplikasi lain atau
ke soket manajemen. Direktori Unix menggunakan `0700` dan soket menggunakan `0600`;
hal ini memisahkan namespace perutean, sementara akun OS dan kontainer menyediakan
isolasi antar beban kerja yang tidak saling memercayai.

## Cakupan deklarasi {#declaration-coverage}

Buka **Declarations** untuk proyek yang dipilih guna menyegarkan metadata bootstrap
yang digunakan oleh peta. Tindakan administratif ini membaca setiap bootstrap unik di
proses terpisah dan menyimpan deklarasi `requires` serta `omnitronConfig`-nya ke
penyimpanan SQLite milik daemon. Tindakan ini tidak memanggil hook siklus hidup aplikasi atau memulai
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
proyek. Deklarasi yang gagal atau tidak terbaca mempertahankan snapshot sebelumnya beserta peringatan
cakupan yang terlihat; CLI keluar dengan kode bukan nol untuk hasil parsial. Lakukan penyegaran setelah membangun ulang
aplikasi atau mengubah dependensinya. Timeout HTTP bukanlah pembatalan:
muat ulang peta untuk memeriksa cakupan yang telah tersimpan sebelum mencoba lagi.

Bentangkan **declarations available** di bawah bilah alat untuk memeriksa sumber dan waktu
pengambilan setiap aplikasi. Graf JSON dan `topology show` mengekspos cakupan yang sama:

| Sumber | Arti |
| --- | --- |
| `entry` | Tidak ada bootstrap; dependensi berasal dari entri aplikasi yang dikonfigurasi |
| `launch` | Deklarasi ditangkap oleh execution owner saat memuat aplikasi ini |
| `snapshot` | Deklarasi tersimpan dari penyegaran eksplisit atau persiapan stack |
| `memory` | Metadata kompatibilitas hanya tersedia di cache/checkpoint proses sebelumnya |
| `missing` | Deklarasi bootstrap tidak tersedia; konfigurasi eksplisit saja tidak memadai untuk cakupan penuh |

Owner baru membawa deklarasi peluncuran melintasi handoff backend. Snapshot yang tersimpan
juga bertahan melewati restart backend dingin. Graf melaporkan berkas bootstrap tangkapan yang berubah atau hilang
tanpa mengeksekusinya. Hash-nya mencakup berkas bootstrap sumber/terkompilasi yang dipilih,
**bukan seluruh pohon dependensi yang diimpor**. Snapshot bukanlah
pemantau kode berkelanjutan atau bukti koneksi langsung. Kegagalan, sumber, dan waktu
pengambilan tetap terlihat alih-alih mengubah dependensi yang tidak diketahui menjadi tidak ada.
Rekaman deklarasi privat tetap berada di penyimpanan daemon; respons viewer berisi
identitas endpoint yang telah disanitasi, bukti dependensi, dan cakupan, tidak pernah berisi nilai
lingkungan atau kredensial.

## Merancang target {#design-a-target}

1. Pilih proyek dan stack, lalu buka **Workspace**.
2. Di **Placement**, pilih aplikasi proyek yang diaktifkan dan tetapkan ke
   node fleet yang terdaftar (`availableNodes[].draining` menandai node yang berada di bawah penahanan
   penempatan Fleet). Ketika stack mendeklarasikan `capacity`, panel **Replica capacity**
   membandingkan replika yang dikonfigurasi, siap, dan direncanakan terhadap anggaran lalu lintas
   serta menawarkan **Add replicas to draft** untuk node yang memenuhi syarat. Target lokal tidak memiliki
   node jarak jauh; target jarak jauh memiliki satu; target klaster memiliki satu atau lebih.
3. Periksa **Connections**. Runtime layanan berasal dari aturan normalisasi
   dan pengikatan infrastruktur yang sama seperti saat provisioning. Status stateful yang tidak diketahui tetap
   belum terverifikasi; diagram ini tidak memberikan izin untuk memindahkan basis data.
4. **Save draft** atau tekan Ctrl/Command+S. Penyimpanan dilindungi terhadap penyuntingan
   bersamaan dari sesi Console atau CLI lain.
5. **Review plan** untuk memeriksa penambahan, penghapusan, metadata node sebelum/sesudah, dan masalah pemblokir. Sebuah rencana
   terikat pada konfigurasi saat ini serta revisi draf dan kedaluwarsa setelah sepuluh menit.
6. **Accept target** menyimpan ID rencana tersebut secara persis. Tindakan ini membiarkan konfigurasi deployment dan
   restart tidak berubah. Ekspor target portabel dengan **Export JSON**.

Viewer dan operator dapat memeriksa ruang kerja. Mutasinya saat ini memerlukan
peran administrator. Server memberlakukan batasan yang sama untuk Console dan CLI.
Definisi aplikasi, nilai lingkungan, dan kredensial SSH tidak ikut terbawa dalam
dokumen portabel maupun konfigurasi stack viewer.

Saat terjadi penyuntingan bersamaan atau perubahan konfigurasi proyek, muat ulang target yang tersimpan atau
pilih **Rebase edits**. Rebase memuat basis terbaru sambil mempertahankan suntingan Anda
secara lokal; simpan dan tinjau kembali. Tindakan ini tidak menggabungkan atau menerapkan rencana yang berkonflik secara diam-diam.
Menutup editor yang memiliki perubahan belum tersimpan akan meminta konfirmasi sebelum membuang suntingan lokal. Jendela sempit menggunakan
dialog setinggi penuh dengan konten yang termuat di dalam area gulirnya.

## Kesetaraan CLI {#cli-parity}

| Perintah | Hasil |
| --- | --- |
| `omnitron topology refresh` | Pengambilan deklarasi admin eksplisit tanpa restart beban kerja (berikan `--release <id>` dengan stack persis untuk memeriksa rilis lokal yang telah disiapkan) |
| `omnitron topology capacity` | Membandingkan kebijakan `capacity` stack yang dideklarasikan terhadap replika terkonfigurasi/siap/terencana (berikan `--draft` untuk menyiapkan penambahan yang memenuhi syarat) |
| `omnitron topology show` | Target terkonfigurasi, target yang diterima, dan celah observasi |
| `omnitron topology export` | Dokumen JSON portabel |
| `omnitron topology draft` | Penyimpanan draf yang dilindungi revisi |
| `omnitron topology plan` | Validasi dan rencana tinjauan yang memiliki masa berlaku |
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

Perintah `topology export` normal menulis dokumen portabel secara langsung. Dengan `--json`,
amplop CLI standar memuat dokumen tersebut di dalam `data`; ekstrak terlebih dahulu sebelum mengimpor.

Ruang kerja JSON berisi `configured`, `desired`, `draft`, `plans`, `observed`,
`capacity` opsional (`CapacityReport`), bukti layanan/dependensi, dan pilihan node terdaftar
(`availableNodes[]`, termasuk `draining`). `configured` adalah konfigurasi proyek yang dapat
dieksekusi saat ini. `desired` adalah target yang diterima, atau penempatan terkonfigurasi
bila belum ada yang diterima. Gunakan pembedaan ini dalam otomatisasi.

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

Nama harus mengidentifikasi aplikasi yang diaktifkan. Kolom yang tidak dikenal, kredensial yang tertanam di dalam
dokumen, node/aplikasi duplikat, aplikasi yang belum ditetapkan, dan dependensi yang tidak valid
akan ditolak. `dependsOn` saat startup tetap bersifat lokal: ia tidak dapat menjadi kesiapan
lintas host hanya dengan menempatkan targetnya di tempat lain. `port` node adalah port RPC
daemon, bukan port basis data, Redis, atau gateway.

## Durabilitas dan batasan {#durability-and-limits}

Draf, target yang diterima, dan catatan penerimaan terkait menggunakan penyimpanan
SQLite daemon lokal. Perbandingan revisi dan penerimaan berbagi satu transaksi
langsung dengan durabilitas WAL FULL. Ini adalah durabilitas lokal, bukan konsensus
multi-controller maupun jaminan terhadap hilangnya mesin dan disknya. Cadangkan state
daemon sebagai bagian dari pemulihan control-plane.

Jendela rencana terbaru menampung dua puluh rencana. Mengulang rencana yang diterima
dan masih tersimpan akan mengembalikan hasil sebelumnya; ID rencana yang sudah
tergusur akan ditolak dan tidak pernah dieksekusi ulang. Rencana yang belum diterima
namun sudah usang, kedaluwarsa, atau tidak valid tidak dapat mengubah target. Audit
PostgreSQL merupakan catatan tambahan yang dapat dicari; audit tersebut bukan otoritas
penentu apakah penerimaan lokal telah di-commit.

Eksekutor saat ini mendukung subset aplikasi per node melalui konfigurasi stack yang
ada. Daftar `nodes[].apps` yang eksplisit diprioritaskan di atas label peran; daftar
kosong tidak menetapkan proses aplikasi apa pun. Jika dihilangkan, node klaster dengan
peran `database` atau `cache` mempertahankan default khusus infrastruktur; penempatan
lainnya mempertahankan default semua aplikasi. Perencana, pengamat, dan eksekutor
menerapkan aturan yang sama ini. Deklarasi infrastruktur tetap diprovisikan untuk
setiap node yang dideklarasikan. Ini **bukan** penempatan layanan selektif, replikasi
basis data yang ada, maupun pemindahan volume secara otomatis.

Mengubah label peran suatu node tidak menciptakan klaster basis data. Mengganti host
dalam suatu target tidak mengotorisasi pengambilalihan identitas writer. Operasi-operasi
tersebut memerlukan kontrak sumber daya, eksekusi, fencing, dan pemulihan data dalam
desain control-plane.

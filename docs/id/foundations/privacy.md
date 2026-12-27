---
id: "id/foundations/privacy"
slug: "/id/docs/foundations/privacy"
title: "Privasi dan kepemilikan"
description: "Platform full-stack yang dihosting sendiri: tempat kode, data operasional, kredensial, dan control plane Anda berada, serta koneksi mana yang Anda pilih."
locale: "id"
canonicalId: "foundations/privacy"
canonicalSha256: "6e225549c3965cca"
---

# Sistem Anda. Batasan Anda. {#your-system-your-boundary}

Omnitron hadir bagi mereka yang ingin membangun dan mengoperasikan sistem yang
lengkap tanpa menyerahkan control plane maupun data operasionalnya kepada
vendor perangkat lunak. Anda memilih sendiri mesin, penyimpanan, jaringan, dan
orang-orang yang dapat mengelolanya. Control plane berjalan di infrastruktur
Anda. Saat menginstal SDK, manajer paket Anda mengirimkan permintaan paket ke
[registri Omnitron](../getting-started/package-registry.md). Unduhan bersifat
publik. Pisahkan kredensial publikasi dari lingkungan instalasi dan runtime.

Inilah alasan di balik arsitektur full-stack ini. **Titan** menjalankan logika
aplikasi, **Netron** menghubungkannya, **Prism** membangun antarmukanya,
**Lumen** memublikasikan dokumentasi pengetahuannya, dan **supervisor Omnitron**
mengoperasikan proses serta infrastrukturnya. Sistem yang sama dapat berjalan di
mesin pengembangan, server pribadi, atau mesin cloud yang Anda kelola. Pilihan
hosting sepenuhnya tetap berada di tangan Anda.

## Privasi adalah batasan arsitektural {#privacy-is-an-architectural-boundary}

```mermaid
flowchart TB
  Engineer["Engineer or authorised agent"]
  Visitor["Application user"]
  subgraph Boundary["Infrastructure and access policies you control"]
    Control["Omnitron CLI, Console and backend"]
    Runtime["Titan applications and Netron services"]
    Data[("Application data")]
    Operations[("Operational logs, metrics and history")]
    Artifacts[("Releases and backups")]
    Docs["Lumen documentation and local search"]
    Control -->|Manage| Runtime
    Runtime -->|Read and write| Data
    Runtime -->|Operational signals| Operations
    Control --> Artifacts
  end
  Engineer -->|Authenticated management| Control
  Visitor -->|Your application interface| Runtime
  Visitor -->|Read and search| Docs
```

Telemetri operasional bawaan ditujukan bagi **operator Anda**: log aplikasi,
pengukuran proses, dan riwayat deployment. Relay lokal menulis ke pengumpul log
Omnitron yang telah dikonfigurasi. Replikasi fleet mengirimkan rekaman ke
controller yang Anda konfigurasi. Jalur-jalur ini tidak memerlukan akun
analitik produk maupun endpoint pengumpulan yang dioperasikan oleh Omnitron.

Hosting mandiri membuat batasan ini dapat diperiksa; hal itu tidak secara
otomatis menjaga setiap aplikasi tetap privat. Kode aplikasi, integrasi,
penyedia hosting, dan kebijakan jaringan Anda menentukan alur data selebihnya.

## Ketahui ke mana setiap jenis data mengalir {#know-where-each-kind-of-data-goes}

| Data | Pemilik dan tujuan | Apa yang Anda tentukan |
| --- | --- | --- |
| Rekaman dan media aplikasi | Basis data dan penyimpanan objek aplikasi Anda | Akses, retensi, enkripsi, dan pencadangan |
| stdout, stderr, dan event siklus hidup aplikasi | Jurnal pengiriman lokal, penyimpanan log yang dikonfigurasi, dan replikasi fleet opsional | Apa yang dihasilkan aplikasi, siapa yang dapat membacanya, dan berapa lama disimpan |
| Metrik proses dan riwayat kontrol | Penyimpanan node dan basis data controller yang dikonfigurasi | Keanggotaan fleet, akses, dan retensi |
| Kode sumber dan artifak rilis | Working tree, direktori runtime terinstal, dan penyimpanan rilis yang dikonfigurasi | Registri, mesin build, akses artifak, dan pemilihan rilis |
| Pencadangan | Tujuan yang dipilih dalam konfigurasi pencadangan Anda | Jadwal, retensi, akses pemulihan, dan penghapusan |
| Kredensial | Penyedia secret yang dikonfigurasi dan kredensial yang dibutuhkan oleh proses berwenang | Penyedia, kunci, rotasi, dan akses proses |
| Pencarian dokumentasi | Indeks pencarian statis di peramban pembaca | Konten mana yang dipublikasikan; konten privat harus dikecualikan sebelum publikasi |

Rekaman operasional dapat berisi data sensitif. Tujuan penyimpanan yang privat
tidak membuat kata sandi aman untuk dicatat ke log. Batasi pengambilan data
sejak dari sumbernya dan berikan akses diagnostik secara terencana. Lihat
[observabilitas](../omnitron/observability.md),
[secret](../omnitron/cli.md#secrets-encrypted-at-rest), dan
[pencadangan](../omnitron/cli.md#backups).

## Koneksi adalah bagian dari desain {#connections-are-part-of-the-design}

Menjalankan control plane tidak memerlukan koneksi ke cloud Omnitron. Koneksi
lain memiliki tujuan khusus:

- **Instalasi dan provisi** dapat mengunduh paket, Node.js, kode sumber, atau
  image kontainer dari registri yang dikonfigurasi serta layanan distribusi
  upstream. Runtime yang dihosting sendiri tidak sama dengan penginstal luring.
- **Administrasi jarak jauh** terhubung ke node yang Anda daftarkan. Identitas
  host SSH dan otoritas RPC merupakan pemeriksaan yang terpisah. Keberhasilan
  login SSH saja tidak mengizinkan setiap operasi di Console.
- **Observabilitas fleet** menghubungkan node ke controller dan penyimpanan
  yang Anda konfigurasi. Controller dapat berupa workstation atau server di
  dalam jaringan manajemen; lokasinya tidak ditentukan oleh vendor perangkat
  lunak.
- **Integrasi opsional** dapat menghubungi layanan email, penyimpanan,
  pemantauan, atau aplikasi eksternal apabila dikonfigurasi. Tinjau tujuan
  koneksinya sebagai bagian dari deployment Anda sendiri.

Manual ini menyajikan font dan indeks pencariannya bersama situs. Pencarian
berjalan secara lokal. Mengikuti tautan sumber eksternal akan membawa Anda
keluar dari situs, dan membuka contoh peta dapat menghubungi penyedia tile yang
dipilih oleh contoh tersebut. Hosting statis juga memiliki kebijakan log
aksesnya sendiri.

## Kontrol harus tetap dapat dipertanggungjawabkan {#control-must-remain-accountable}

Privasi, keamanan, dan keandalan menjawab pertanyaan yang berbeda:

| Pertanyaan | Mekanisme |
| --- | --- |
| Siapa yang menerima data? | Tujuan penyimpanan dan jaringan yang eksplisit di bawah kendali Anda |
| Siapa yang boleh mengubah sistem? | RPC terautentikasi, peran operator, soket lokal privat, dan identitas node tepercaya |
| Apa yang sebenarnya diubah oleh suatu operasi? | Rencana bercakupan terbatas, revisi tercatat, identitas rilis, dan tanda terima operasi |
| Apa yang tetap bertahan saat control plane terganggu? | Dalam mode residen, kepemilikan aplikasi yang independen, jurnal persisten, dan pemulihan backend tersupervisi |
| Bagaimana cara memulihkan sistem dari suatu pembaruan? | Artifak yang dipertahankan, rollback yang ditinjau, dan kesiapan yang teramati; migrasi data aplikasi memerlukan rencana pemulihannya sendiri |

CLI, Console, dan integrasi agen menggunakan layanan backend yang sama. Suatu
agen harus menerima wewenang yang sesuai dengan tugasnya. Menghubungkan agen
atau menggunakan RPC bertipe tidak membuat instruksinya otomatis dapat
dipercaya atau tindakannya bebas dari kesalahan.
[Model akses](../omnitron/auth-rbac.md) dan
[cakupan operasi](../omnitron/projects.md) menetapkan batasan yang konkret.

## Full stack, tanpa kewajiban mengadopsi setiap lapisan {#full-stack-without-mandatory-adoption-of-every-layer}

Gunakan platform secara lengkap apabila Anda menginginkan satu jalur yang
koheren dari kode aplikasi hingga pengoperasian. Gunakan paket secara terpisah
ketika paket tersebut menyelesaikan masalah yang lebih spesifik: layanan Titan
dapat berjalan langsung di bawah Node.js, dan manual Lumen dapat disajikan
sebagai berkas statis. Supervisor bersifat opsional untuk penggunaan tersebut.

Platform ini menggunakan dependensi sumber terbuka dan fasilitas sistem;
platform ini tidak mengklaim dapat menghilangkan rantai pasok perangkat lunak
maupun kebutuhan untuk mengamankan host. Tanggung jawabnya adalah membuat
batasannya sendiri eksplisit dan dapat ditinjau.
[Peta full-stack](./architecture.md) menunjukkan bagaimana paket-paket saling
terhubung; [di dalam sebuah node](../omnitron/architecture.md) menunjukkan di
mana kontrol dan eksekusi berada.

---
sidebar_position: 2
id: "id/comparison"
slug: "/id/docs/comparison"
title: "Perbandingan dengan alternatif"
description: "Evaluasi arsitektur Omnitron terhadap kebutuhan aplikasi yang sudah ada."
locale: "id"
canonicalId: "comparison"
canonicalSha256: "10ab680a08779cda"
---

# Perbandingan dengan alternatif {#vs-alternatives}

Gunakan kebutuhan aplikasi Anda untuk membandingkan stack. Kontrak di bawah ini
menjelaskan Omnitron itu sendiri; kontrak tersebut tidak menetapkan asal-usul
desainnya ataupun hubungan historis dengan proyek lain. API yang serupa bukan
merupakan bukti turunan.

Jika Anda bermigrasi dari salah satu stack berikut,
[panduan migrasi](./titan/migrations) membahas bagian teknisnya. Halaman ini
membahas **kesesuaian**.

## Gambaran umum {#the-big-picture}

Omnitron diorganisasi berdasarkan tanggung jawab yang terpisah:

```mermaid
flowchart TB
  Nexus["Nexus: dependency injection"] --> Titan["Titan: modules and lifecycle"]
  Titan --> Services["Application services"]
  Netron["Netron: typed RPC and transports"] --> Services
  Omnitron["Omnitron: supervision and control plane"] --> Titan
  Client["Application clients"] --> Netron
```

Titan menyusun provider dan hook siklus hidup aplikasi. Netron mengekspos
metode layanan melalui transport yang dikonfigurasi. Omnitron mengelola proses
aplikasi dan menyediakan API operasional. Aplikasi Titan dapat berjalan tanpa
daemon Omnitron. Lihat [arsitektur](./foundations/architecture.md) untuk
batasan antar paket.

## Dibandingkan NestJS {#vs-nestjs}

Saat mengevaluasi aplikasi yang menggunakan NestJS, petakan kontraknya ke
Titan secara eksplisit alih-alih mengasumsikan bahwa decorator dengan nama
serupa bersifat kompatibel.

| Aspek | Kontrak Omnitron | Pemeriksaan migrasi |
| --- | --- | --- |
| Injeksi | Token Nexus, provider, dan scope | Visibilitas provider dan konteks permintaan |
| Komposisi aplikasi | Modul Titan dan factory dinamis | Urutan inisialisasi dan shutdown |
| Eksposur layanan | Layanan Netron dan metode publik | Kontrak klien, transport, dan autentikasi |
| Validasi | Decorator dan skema validasi Titan | Validasi input/output dan translasi error |
| Infrastruktur | [Modul Titan](./titan/modules) opt-in | Opsi aktual, adapter, dan kepemilikan koneksi |
| Operasi | Daemon Omnitron opsional | Konfigurasi proses dan kebutuhan deployment |

Tidak ada peringkat footprint atau throughput yang tersirat. Ukur beban kerja
yang sama dengan dependensi, transport, dan pengaturan produksi yang akan
digunakan aplikasi.

### Pilih NestJS jika… {#pick-nestjs-when}

Mempertahankan aplikasi NestJS yang sudah ada dapat menghindari migrasi apabila
perilakunya saat ini sudah memenuhi kebutuhan. Inventarisasi integrasi serta
prosedur operasionalnya sebelum mengestimasi penggantian.

### Pilih Omnitron jika… {#pick-omnitron-when}

Evaluasi Titan ketika aplikasi membutuhkan kontrak modul/DI miliknya, model
layanan Netron, atau kontrol proses Omnitron. Uji endpoint yang representatif
beserta jalur startup/shutdown-nya sebelum memigrasikan sisanya.

→ Migrasi: [dari NestJS](./titan/migrations/from-nestjs.md)

## Dibandingkan tRPC {#vs-trpc}

Untuk proyek yang menggunakan tRPC, bandingkan kontrak layanan dan kebutuhan
kliennya. Klien Netron menggunakan antarmuka layanan TypeScript bersama;
konfigurasi transport, autentikasi, dan serialisasi tetap menjadi bagian
eksplisit dari aplikasi.

| Aspek | Jalur Netron/Titan untuk dievaluasi |
| --- | --- |
| Kontrak | Antarmuka layanan bersama dan metode publik |
| Transport | Implementasi HTTP, WebSocket, TCP, dan Unix; periksa fitur yang dibutuhkan pada transport yang dipilih |
| Streaming | Panggilan streaming yang didukung dan perilaku pembatalan |
| Autentikasi | Autentikasi Netron yang dikonfigurasi ditambah otorisasi aplikasi |
| Klien React | Provider, hook, dan cache kueri `netron-react` |
| Komposisi server | Layanan Netron mandiri atau yang dikelola Titan |

Lihat [Netron](./titan/netron.md) dan [Integrasi React](./frontend/netron/react.md).
Ini adalah pilihan arsitektural, bukan klaim kompatibilitas dengan API tRPC.

### Pilih tRPC jika… {#pick-trpc-when}

Untuk aplikasi tRPC yang sudah ada, nilai apakah mengubah batas RPC
menyelesaikan kebutuhan yang konkret. Sertakan hook klien, middleware, kontrak
error, dan subscription ke dalam biaya migrasi.

### Pilih Omnitron jika… {#pick-omnitron-when-1}

Evaluasi Netron ketika model layanan atau transport yang dibutuhkannya sesuai
dengan aplikasi. Tambahkan Titan untuk manajemen DI dan siklus hidup, lalu pilih
modul infrastruktur berdasarkan perilaku yang diimplementasikannya. Daemon
Omnitron merupakan pilihan operasional terpisah.

## Dibandingkan Fastify / Express / Hono {#vs-fastify--express--hono}

Bandingkan kontrak HTTP yang dibutuhkan aplikasi dengan kontrak metode layanan
Netron. API berorientasi path dan antarmuka metode RPC memiliki kebutuhan klien,
autentikasi, dan penanganan error yang berbeda.

Omnitron tidak menetapkan keunggulan throughput atau ukuran bundle atas
proyek-proyek tersebut. Gunakan benchmark yang dapat direproduksi dengan
pengaturan routing, validasi, serialisasi, dan koneksi yang sama sebelum
membuat klaim performa.

### Pilih server HTTP jika… {#pick-the-http-server-when}

Pertahankan batas HTTP saat ini ketika rute dan middleware-nya sudah
mengimplementasikan kontrak yang dibutuhkan. Pertimbangkan klien eksternal yang
bergantung pada path, kode status, header, dan format body.

### Pilih Omnitron jika… {#pick-omnitron-when-2}

Evaluasi batas layanan Netron ketika klien dapat mengonsumsi metode RPC bertipe.
Titan dapat mengelola provider dan siklus hidup layanan tersebut. Uji perilaku
HTTP kustom secara terpisah di bagian aplikasi yang masih memerlukannya.

## Dibandingkan PM2 / systemd / Docker Compose {#vs-pm2--systemd--docker-compose}

Omnitron menyediakan supervisi proses dan API RPC operasional. Konfigurasi,
siklus hidup aplikasi, dan kontrol aksesnya harus dievaluasi terhadap pengelola
deployment yang ada; tanggung jawab pengelolaan proses yang serupa tidak
menyiratkan asal desain yang sama.

Periksa kebijakan restart, tenggat shutdown, pengiriman environment, penanganan
log, batas sumber daya, persistensi, dan pemulihan kegagalan pada jalur
deployment aktual. Kehadiran sebuah opsi di dalam tipe tidak membuktikan
penegakannya saat runtime.

### Pilih PM2 jika… {#pick-pm2-when}

Jika deployment saat ini menggunakan PM2, inventarisasi definisi proses dan
perilaku restart-nya sebelum menggantinya. Pastikan deployment Omnitron tetap
menjaga jaminan operasional spesifik yang diandalkan aplikasi.

### Pilih systemd jika… {#pick-systemd-when}

Untuk deployment yang dikelola systemd, perhitungkan urutan layanan, kredensial,
izin, dan kebijakan tingkat host. Supervisi aplikasi dan manajemen layanan OS
adalah tanggung jawab terpisah yang dapat berjalan berdampingan.

### Pilih Docker Compose / k8s jika… {#pick-docker-compose--k8s-when}

Untuk deployment berbasis kontainer, jaga agar kebutuhan jaringan kontainer,
volume, dan orkestrasi tetap eksplisit. Verifikasi bagaimana pemilik proses
Omnitron dan orkestrator kontainer berinteraksi saat startup, restart, dan
shutdown.

### Pilih Omnitron jika… {#pick-omnitron-when-3}

Evaluasi Omnitron ketika aplikasi membutuhkan registrasi, kontrol proses,
inspeksi, dan API operasionalnya. Jalankan jalur deployment dan pemulihan
normal; panggilan RPC langsung yang berhasil saja tidak memvalidasi supervisi.

## Dibandingkan "stack TypeScript modern" pada umumnya {#vs-the-typical-modern-typescript-stack}

Petakan setiap tanggung jawab aplikasi secara independen:

| Tanggung jawab | Paket atau integrasi milik aplikasi |
| --- | --- |
| DI dan siklus hidup | Nexus dan Titan |
| RPC layanan | Netron |
| State klien React | `netron-react` |
| Komponen UI | Prism |
| Integrasi basis data | `titan-database`, Kysely, dan Kysera |
| Verifikasi JWT/token sumber daya | `titan-auth`; alur login/sesi/OAuth memerlukan kode aplikasi |
| Infrastruktur | Modul Titan terpilih dan adapter yang dikonfigurasi |
| Operasi proses | Daemon Omnitron dan kliennya |

Komposisi paket tidak secara otomatis menghubungkan autentikasi, invalidasi
cache, endpoint kesehatan, atau backend telemetri eksternal. Tinjau setiap
batas integrasi di [peta modul](./titan/modules/module-map.mdx).

## Kompromi yang jujur {#honest-tradeoffs}

Penggunaan paket-paket ini memperkenalkan kontrak yang harus dimiliki oleh
aplikasi: antarmuka layanan, visibilitas DI, perilaku transport, dan pembersihan
siklus hidup. Adapter mungkin diperlukan untuk basis data, penyedia notifikasi,
atau sink telemetri yang sudah ada.

Periksa halaman modul untuk melihat perilaku yang telah diimplementasikan dan
kesenjangan yang diketahui. Tidak ada jaminan menyeluruh bahwa setiap opsi yang
dideklarasikan aktif, setiap backend bersifat tahan lama, atau setiap decorator
terhubung secara otomatis. Performa, footprint, dan kelayakan deployment
memerlukan bukti dari aplikasi yang dituju.

## Lihat juga {#see-also}

- [Migrasi / dari NestJS](./titan/migrations/from-nestjs.md)
- [Migrasi / dari Express](./titan/migrations/from-express.md)
- [Migrasi / dari prom-client](./titan/migrations/from-prom-client.md)
- [Prinsip](./foundations/principles.md) — mengapa stack ini terlihat seperti ini
- [Arsitektur](./foundations/architecture.md) — komposisi lapisan

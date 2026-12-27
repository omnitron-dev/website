---
sidebar_position: 2
id: "id/foundations/architecture"
slug: "/id/docs/foundations/architecture"
title: "Arsitektur full-stack"
description: "Bagaimana Omnitron menggabungkan backend, komunikasi, antarmuka, dokumentasi, dan operasi dalam infrastruktur yang Anda kendalikan."
locale: "id"
canonicalId: "foundations/architecture"
canonicalSha256: "431b7ae774e42bad"
---

# Satu platform, dari aplikasi hingga operasi {#one-platform-from-application-to-operation}

Omnitron adalah sebuah full stack dengan batasan yang eksplisit. Anda dapat mengembangkan
aplikasi, menghubungkan kliennya, mendokumentasikan kontraknya, dan mengoperasikan
prosesnya menggunakan platform yang sama. Anda menentukan di mana aplikasi dijalankan dan di mana data
disimpan. [Privasi dan kepemilikan](./privacy.md) menjelaskan mengapa hal tersebut menjadi
titik awal perancangannya.

## Lapisan arsitektur {#the-layers}

```mermaid
flowchart TB
  subgraph Product["The application you create"]
    UI["Prism: React interface"]
    Client["Netron browser client and React bindings"]
    Service["Titan: application lifecycle, modules and services"]
    Data[("Your database and storage")]
    UI --> Client
    Client -->|Typed RPC over HTTP or WebSocket| Service
    Service --> Data
  end
  subgraph Knowledge["The knowledge you publish"]
    Source["Documentation, examples and API references"]
    Lumen["Lumen: static pages, local search and tool-readable sources"]
    Source --> Lumen
  end
  subgraph Operations["The infrastructure you operate"]
    Operator["CLI, Console or authorised agent"]
    Backend["Omnitron backend"]
    Owner["Application owner"]
    Operator --> Backend
    Backend --> Owner
  end
  Owner -->|Supervise execution| Service
  Backend -.->|Provision declared resources| Data
```

**Titan berjalan di dalam aplikasi. Omnitron mengawasi aplikasi.** Netron
adalah inti komunikasi yang digunakan di kedua tingkat, dengan layanan dan
izin yang berbeda. Sesi aplikasi pengguna tidak memberikan akses ke
API manajemen. Lumen menerbitkan pengetahuan secara independen; membaca manual
statis tidak memerlukan supervisor yang sedang berjalan.

Diagram operasi menunjukkan eksekusi residen. [Arsitektur node dan fleet](../omnitron/architecture.md)
secara terperinci menjelaskan backend, owner, guardian, supervisi OS, dan batasan pembaruan.

## Alur permintaan, dari ujung ke ujung {#a-request-end-to-end}

1. Antarmuka Prism menggunakan klien browser Netron, secara langsung atau melalui binding React.
2. Klien mengirimkan panggilan layanan ke endpoint HTTP atau WebSocket aplikasi yang telah dikonfigurasi.
3. Batas layanan mengautentikasi pemanggil, mengotorisasi operasi, dan memvalidasi input sesuai kontrak aplikasi yang terdaftar.
4. Titan me-resolve layanan beserta dependensinya; kode aplikasi menjalankan pekerjaan tersebut.
5. Netron mengembalikan hasil atau error terstruktur. Binding React memperbarui antarmuka.

Antarmuka layanan TypeScript bersama memberikan tipe waktu kompilasi kepada pemanggil.
Validasi dan otorisasi saat runtime tetap memerlukan skema dan kebijakan yang dikonfigurasi.
Tipe saja tidak memvalidasi pesan jaringan yang arbitrer.
[Panduan cepat](../getting-started/quickstart.md) menyediakan contoh registrasi
dan pengaturan transport yang dapat langsung dijalankan.

Permintaan manajemen mengikuti jalur terpisah: operator → backend → owner atau
penyedia infrastruktur. Memisahkan jalur-jalur ini memungkinkan izin aplikasi
dan izin infrastruktur berkembang secara independen.

## Tanggung jawab paket {#where-each-package-lives-in-this-picture}

| Lapisan | Paket | Tanggung jawab |
| --- | --- | --- |
| Runtime aplikasi | `@omnitron-dev/titan` | Modul, injeksi dependensi, siklus hidup, dan Netron sisi server |
| Komunikasi browser | `@omnitron-dev/netron-browser` | Transport RPC browser dan kontrak klien |
| Integrasi React | `@omnitron-dev/netron-react` | Binding query, mutasi, dan langganan |
| Antarmuka | `@omnitron-dev/prism` | Komponen bersama, tema, tata letak, dan pola interaksi |
| Pengetahuan | `@omnitron-dev/lumen` dan paket pendamping | Kompilasi dokumen, navigasi, pencarian lokal, island interaktif, dan ekspor |
| Operasi | `@omnitron-dev/omnitron` | Proyek, stack, proses, rilis, infrastruktur, CLI, Console, dan MCP |
| Kapabilitas | `@omnitron-dev/titan-*` | Modul opsional basis data, autentikasi, penjadwalan, metrik, dan lainnya |
| Primitif bersama | Paket Common, CUID, event, MessagePack, dan pengujian | Blok penyusun yang dapat digunakan kembali di seluruh platform |

[Xec](https://xec.sh/) menyediakan fondasi eksekusi dan otomasi yang digunakan
oleh alur kerja Omnitron. Integrasi basis data Titan menggunakan
[Kysera](https://kysera.dev/) untuk abstraksi basis datanya. Proyek terkait ini
memiliki API dan batasan rilisnya sendiri; keduanya tidak memerlukan
control plane Omnitron yang di-host.

## Kontrak lintas aspek {#cross-cutting-concerns}

- **Privasi:** tujuan yang dikonfigurasi menentukan ke mana data dikirim; menjalankan
  control plane tidak memerlukan analitik vendor atau akun cloud.
- **Keamanan:** API bertipe, validasi input, autentikasi, dan otoritas operasi
  bekerja bersama. Jaringan privat saja bukan merupakan otorisasi.
- **Keandalan:** kepemilikan siklus hidup, kesiapan, state persisten, dan hasil
  pemulihan yang teramati memiliki kontrak terpisah. Menjalankan sebuah proses tidak sama
  dengan menerima deployment yang sehat.
- **Penggunaan ulang:** antarmuka klien, modul server, antarmuka operator, dan
  dokumentasi berbagi komponen platform yang sama alih-alih memelihara
  implementasi kontraknya secara terpisah.

Gunakan [peta monorepo](./monorepo.md) untuk menemukan implementasi dan
[Titan vs Omnitron](./titan-vs-omnitron.md) untuk memilih batasan supervisi.

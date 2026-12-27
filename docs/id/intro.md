---
sidebar_position: 1
id: "id/intro"
slug: "/id/docs/intro"
title: "Pengantar"
description: "Pilih tutorial, periksa node yang sedang berjalan, ikuti deployment, atau temukan API publik."
locale: "id"
canonicalId: "intro"
canonicalSha256: "d2e2f69bd6d8d16b"
---

# Mulai dengan Omnitron {#get-started-with-omnitron}

Bangun layanan TypeScript, hubungkan klien, atau jalankan layanan di mesin Anda sendiri.
Mulai dengan [panduan cepat](./getting-started/quickstart.md) untuk melihat klien memanggil
`signals.read()` melalui HTTP. Jalankan contohnya di mesin Anda sendiri dengan Node.js
dan npm. Tidak memerlukan akun, basis data, Docker, ataupun daemon.

## Pilih titik awal {#choose-a-starting-point}

| Saya ingin… | Mulai di sini | Periksa hasilnya |
| --- | --- | --- |
| Memasang paket | [Registri paket](./getting-started/package-registry.md) | Membaca versi Titan tertentu tanpa masuk terlebih dahulu |
| Belajar dengan membangun | [Tutorial aplikasi](./tutorial/index.md) | Memanggil layanan dari klien React |
| Memeriksa node yang sedang berjalan | [Status CLI](./omnitron/cli.md#check-a-running-node) | Mencocokkan owner, build, dan proses anak |
| Menyelidiki satu stack | [Membuat perintah baca-saja](./omnitron/cli.md#inspect-one-stack) | Membandingkan kesehatan aplikasi dengan kesiapan infrastruktur |
| Memantau rilis | [Pemeriksaan deployment](./omnitron/cli.md#trace-a-deployment) | Memverifikasi rilis yang dipilih dan setiap generasi yang sedang berjalan |
| Menemukan paket atau simbol | [Indeks API](./reference/api-index.mdx) | Membandingkan jalur impor dan sumber dengan build Anda |
| Menentukan lokasi menjalankan sistem | [Privasi dan kepemilikan](./foundations/privacy.md) | Mengidentifikasi setiap penyimpanan data dan koneksi eksternal |

## Stack {#the-stack}

[Titan](./titan/overview.md) menjalankan layanan Anda. [Netron](./titan/netron.md) menghubungkannya ke
klien browser melalui HTTP atau WebSocket.
[Prism](./frontend/prism/index.md) menyediakan komponen React.
[Lumen](./lumen/overview.md) menerbitkan dokumentasi.

[Supervisor Omnitron](./omnitron/overview.md) bersifat opsional. Supervisor ini mengelola
proses dan infrastruktur melalui CLI dan Console.
[Jelajahi sebuah node](./omnitron/architecture.md) untuk melacak perintah melalui backend,
owner, dan guardian.

## Kontrak melalui jaringan {#contracts-across-the-wire}

Berbagi tipe TypeScript menangkap kesalahan saat kedua sisi dikompilasi terhadap kontrak
yang sama. Pada waktu runtime, [validasi input](./titan/validation/overview.md),
[autentikasi pemanggil](./titan/netron/authentication.md), dan
[berikan versi pada layanan](./titan/netron/services.md) yang di-deploy secara independen.

## Tambahkan kapabilitas secara terencana {#add-capabilities-deliberately}

Pilih tugas berikutnya dari [peta pengembang](./getting-started/developer-map.md).
Peta ini memasangkan setiap panduan dengan pemeriksaan konkret. Untuk persyaratan siklus hidup dan konfigurasi
masing-masing paket, gunakan [peta modul Titan](./titan/modules/module-map.mdx).

## Baca status implementasi sebelum mengadopsi desain {#read-implementation-status-before-adopting-a-design}

Sebuah **Design RFC** menjelaskan suatu proposal. Sebagai contoh,
[desain otorisasi](./auth/index.md) mencakup lebih dari sekadar
[peran operator](./omnitron/auth-rbac.md) milik supervisor. Periksa [kompatibilitas](./reference/compatibility.md)
dan [catatan rilis](./community/changelog.md) untuk versi yang Anda jalankan.

## Bekerja dari kode sumber {#work-from-source}

[Platform](https://github.com/omnitron-dev/omni) dan
[dokumentasi](https://github.com/omnitron-dev/website) memiliki repositori terpisah.
[Panduan kontribusi](./community/contributing.md) menjelaskan cara memverifikasi keduanya.

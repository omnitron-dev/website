---
sidebar_position: 1
id: "id/foundations/principles"
slug: "/id/docs/foundations/principles"
title: "Prinsip"
description: "Privasi, kepemilikan, kontrak bersama, dan operasi yang akuntabel di seluruh stack."
locale: "id"
canonicalId: "foundations/principles"
canonicalSha256: "c70e19e0e5eac7e5"
---

# Prinsip {#principles}

Omnitron menyatukan kode aplikasi dan operasi ke dalam satu sistem yang dapat Anda
hosting dan inspeksi. Privasi, keamanan, dan operasi yang andal membentuk batas-batasnya.

## Jaga kepemilikan tetap eksplisit {#keep-ownership-explicit}

Operator memilih di mana sistem berjalan, di mana datanya disimpan, dan siapa yang
dapat mengendalikannya. Tidak ada bidang kontrol vendor yang diwajibkan. Telemetri operasional
melayani operator melalui penyimpanan yang dikonfigurasi dan koneksi armada (*fleet connections*).

Dokumentasikan koneksi eksternal, bedakan otoritas aplikasi dari otoritas
operator, dan jaga agar hasil rilis serta pemulihan tetap terlihat. Ini adalah kontrak
rekayasa, bukan janji bahwa *self-hosting* saja sudah mengamankan sistem.
[Panduan privasi dan kepemilikan](./privacy.md) menjelaskan batas-batas ini secara rinci.

## Bagikan kontrak {#share-contracts}

Klien Netron dapat dikompilasi terhadap antarmuka layanan tanpa menghasilkan
SDK klien. Simpan tipe-tipe tersebut dalam paket bersama atau gunakan impor khusus tipe (*type-only imports*).
Versikan kontrak ketika pemanggil yang di-deploy secara independen membutuhkan perilaku
yang berbeda.

Signature TypeScript adalah batasan pada waktu kompilasi. Pada waktu runtime, validasikan
input, autentikasikan pemanggil, dan otorisasikan setiap operasi yang dilindungi.
Serialisasi tidak menggantikan pemeriksaan tersebut.

## Susun secara eksplisit {#compose-explicitly}

Deklarasikan provider, impor, dan ekspor dalam modul. Gunakan token injeksi
di mana implementasinya bervariasi. Konfigurasi dan logging didaftarkan sebagai
modul inti secara bawaan; kapabilitas tambahan bersifat opsional (*opt-in*).

Dependensi modul tetap penting. Kunci terdistribusi membutuhkan Redis;
modul database membutuhkan driver dan koneksi aktif. Baca
[peta modul](../titan/modules/module-map.mdx) sebelum menyusun sistem.

Titan mendukung penemuan sistem file opsional, tetapi pendaftaran modul secara eksplisit
membuat dependensi startup lebih mudah ditinjau.

## Buat siklus hidup dapat diamati {#make-lifecycle-observable}

Layanan memperoleh sumber daya selama inisialisasi dan startup, lalu melepaskannya
selama shutdown. Tetapkan batas waktu (*timeout*) dan buat shutdown aman untuk pekerjaan yang sedang berjalan (*in-flight work*).
Uji kegagalan startup dan shutdown yang terganggu serta jalur normal (*happy path*).

[Referensi siklus hidup](../titan/application/lifecycle.md) menjelaskan
urutannya. Hindari bergantung pada urutan persis antar-provider yang tidak saling terkait.

## Pisahkan runtime dari supervisi {#separate-runtime-from-supervision}

Aplikasi Titan adalah proses biasa. Gunakan supervisor proses yang sesuai
dengan deployment Anda. Tambahkan Omnitron saat Anda membutuhkan model proyeknya,
manajemen infrastruktur, alur kerja rilis, atau operasi jarak jauh.

CLI dan konsol web menggunakan layanan RPC daemon. Akses operasional
memiliki identitas dan izinnya sendiri; berbagi transport tidak memberikan
otoritas yang sama kepada setiap pemanggil.

## Laporkan apa yang terjadi {#report-what-happened}

Kembalikan error bertipe, catat konteks yang cukup untuk mendiagnosis kegagalan, dan jauhkan
detail sensitif dari respons publik. Kesiapan (*readiness*), keberhasilan startup proses,
dan keberhasilan deployment adalah klaim yang berbeda. Verifikasikan masing-masing pada
lapisan yang memilikinya.

Untuk praktik deployment, lanjutkan ke
[Kesiapan produksi](../deployment/production-readiness.md).

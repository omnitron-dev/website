---
id: "id/getting-started/developer-map"
slug: "/id/docs/getting-started/developer-map"
title: "Peta pengembang"
description: "Rute langsung dari tugas pengembangan ke panduan, referensi API, dan langkah verifikasi."
locale: "id"
canonicalId: "getting-started/developer-map"
canonicalSha256: "b5c4ca9468950e56"
---

# Peta pengembang {#developer-map}

Pilih tugas yang sedang Anda kerjakan saat ini. Setiap rute menghubungkan panduan kerja
dengan referensi yang dibutuhkan saat aplikasi menjadi lebih kompleks.

## Membangun backend {#build-a-backend}

| Tugas | Panduan | Verifikasi |
| --- | --- | --- |
| Mengonfigurasi akses paket | [Pengaturan registri](./package-registry.md) | Baca metadata paket dan periksa host arsip |
| Memulai layanan | [Panduan kilat](./quickstart.md) · [Siklus hidup](../titan/application/lifecycle.md) | Kompilasi, lakukan satu panggilan RPC, hentikan dengan bersih |
| Mengatur dependensi | [Sistem modul](../titan/modules-system/defining-modules.md) · [DI](../titan/di/overview.md) | Selesaikan graf dependensi dan uji penimpaan (override) |
| Menyimpan data | [Basis data](../titan/modules/database.mdx) | Jalankan migrasi dan uji rollback transaksi |
| Mengautentikasi panggilan | [Penerbitan token](../auth/token-issuance.md) · [Autentikasi RPC](../titan/netron/authentication.md) | Uji kredensial yang hilang, kedaluwarsa, dan tidak mencukupi |
| Mengisolasi tenant | [Penjaga konteks](../titan/modules/rls.md) · [Basis data](../titan/modules/database.mdx) | Coba operasi baca dan tulis lintas tenant |
| Mengoordinasikan pekerjaan | [Kunci](../titan/modules/lock.mdx) · [Penjadwal](../titan/modules/scheduler.mdx) | Uji hilangnya kunci, pekerjaan yang tumpang tindih, dan shutdown |
| Memulihkan dari kegagalan dependensi | [Ketahanan](../titan/resilience/overview.md) | Uji timeout, kelelahan sumber daya, dan pemulihan |

## Membangun antarmuka {#build-an-interface}

| Tugas | Panduan | Verifikasi |
| --- | --- | --- |
| Memanggil RPC dari UI mana pun | [Klien browser](../frontend/netron/browser.md) | Hubungkan, panggil, tangani galat bertipe, putuskan sambungan |
| Melakukan kueri dari React | [Binding React](../frontend/netron/react.md) · [Caching](../frontend/netron/caching.md) | Kondisi memuat, kosong, galat, mutasi, dan invalidasi |
| Menyusun layar | [Komponen Prism](../frontend/prism/components.md) · [Tata letak](../frontend/prism/layouts.md) | Navigasi papan ketik dan viewport sempit |
| Menangkap input | [Formulir](../frontend/prism/forms.md) | Validasi klien dan penolakan server |
| Menyimpan preferensi secara persisten | [State](../frontend/prism/state.md) · [Tema](../frontend/prism/theme.md) | Hidrasi dan migrasi state persisten |
| Memanggil endpoint REST | [Klien HTTP](../frontend/prism/http.md) | Pembatalan dan kebijakan percobaan ulang eksplisit |
| Mengadaptasi sumber komponen | [Prism CLI](../frontend/prism/cli.md) | Tinjau kode yang disalin dan diff registri |
| Memvalidasi aksesibilitas | [Aksesibilitas](../frontend/prism/accessibility.md) | Fokus, label, kedua tema, dan pembesaran (zoom) |

## Menguji dan mengoperasikan {#test-and-operate}

| Tugas | Panduan | Verifikasi |
| --- | --- | --- |
| Menguji modul | [Pengujian](../testing/index.md) · [Helper pengujian](../testing/testing-package.md) | Tunggu pembersihan selesai; isolasi state dan penyimpanan |
| Mengawasi aplikasi | [Operasi](../omnitron/overview.md) · [Konfigurasi](../omnitron/configuration.md) | Pemeriksaan kesehatan, mulai ulang, dan perilaku shutdown |
| Merilis aplikasi | [Siklus hidup rilis](../omnitron/releases.md) | Build, gerbang validasi, deploy, atestasi, dan uji coba rollback |
| Mendiagnosis deployment | [CLI](../omnitron/cli.md) · [Observabilitas](../omnitron/observability.md) | Periksa runtime aktual dan temuan diagnostiknya |
| Mempersiapkan produksi | [Kesiapan produksi](../deployment/production-readiness.md) | Latih prosedur kegagalan dan pemulihan |

## Membuat proyek dan mengotomatiskan pekerjaan {#projects-and-automation}

| Tugas | Panduan | Verifikasi |
| --- | --- | --- |
| Memilih templat awal | [Proyek dan stack](../omnitron/projects.md#choose-a-project) | Jalankan layanan yang dihasilkan, operasi basis data, atau tugas Xec |
| Menghubungkan tim agen | [Agent Studio](../omnitron/studio.md#team-room) | Tetapkan tugas terbatas dan periksa hasilnya di ruang proyek |
| Merespons peristiwa host | [Alur peristiwa](../omnitron/flows.md#disk-space) | Pratinjau pembacaan normal, ruang penyimpanan rendah, dan pemulihan sebelum aktivasi |
| Memeriksa eksekusi yang terhenti | [Pipeline](../omnitron/automation.md) | Bandingkan hasil langkah dengan tanda terima jarak jauh sebelum melanjutkan |

## Menemukan API yang tepat {#find-the-exact-api}

Gunakan [indeks paket](../reference/packages.md) untuk memilih dependensi
dan [indeks API](../reference/api-index.mdx) untuk menemukan ekspor atau jalur impor.
[Peta modul](../titan/modules/module-map.mdx) menjelaskan komposisi modul.
[Glosarium](../reference/glossary.md) menjelaskan terminologi.

Halaman yang ditandai **Design RFC** menjelaskan arsitektur aplikasi yang memerlukan
implementasi tambahan. Baca referensi modul yang sudah dirilis sebelum
mengadopsi bentuk kode dari suatu RFC.

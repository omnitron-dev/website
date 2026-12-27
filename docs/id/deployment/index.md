---
sidebar_position: 1
id: "id/deployment/index"
slug: "/id/docs/deployment"
title: "Penerapan"
description: "Pratinjau perubahan stack, verifikasi rilis pada setiap proses, dan rencanakan pemulihan kembali yang mempertahankan penulisan data baru."
locale: "id"
canonicalId: "deployment/index"
canonicalSha256: "04c0e47799acb818"
---

# Menerapkan rilis {#deploy-a-release}

Untuk stack Omnitron yang sudah ada, identifikasi rilis yang terpasang dan pratinjau rilis
berikutnya sebelum menghentikan apa pun. Untuk pemasangan pertama kali, [pilih target](#choose-your-path)
dan [daftarkan proyek serta stack](../omnitron/projects.md).

## Memeriksa stack yang ada {#inspect-a-stack}

Dalam contoh ini, `example` adalah nama proyek dan `test` adalah nama stack. Ganti
dengan nama yang terdaftar di controller Anda. Perintah-perintah ini hanya membaca status.

```bash
omnitron stack status example test
omnitron release status example
omnitron release list
```

| Bukti | Informasi yang diberikan | Pemeriksaan berikutnya |
| --- | --- | --- |
| Katalog rilis | Build mana yang tersedia | Buka manifes dengan `omnitron release show` dan ID rilis |
| Rilis terpilih | Build mana yang ingin dijalankan controller | Bandingkan generasi node, manifes, dan aplikasi aktual |
| Kesehatan proses | Dependensi mana yang merespons saat ini | Uji rute yang menghadap pengguna melalui gateway normal |

Perintah `release status` yang tidak lengkap akan keluar dengan kode `2`. Selesaikan bukti yang hilang sebelum
menggunakan hasilnya dalam otomatisasi. [Referensi CLI](../omnitron/cli.md#releases)
juga membahas pemeriksaan arsip yang terpasang.

## Mempratinjau perubahan {#preview-the-change}

Pilih [rilis yang terkualifikasi](../omnitron/releases.md#deploy-a-qualified-release).
Atur `RELEASE_ID` di shell Anda ke ID katalog persisnya. Commit Git saja tidak dapat mengidentifikasi
runtime target, manifes, atau pemeriksaan build yang berhasil.

```bash
omnitron release show "$RELEASE_ID"
omnitron stack check-release example test "$RELEASE_ID"
omnitron stack start example test --release "$RELEASE_ID" --dry-run
```

Jika controller perlu mengambil arsip, gunakan **Fetch and verify** di Console atau
`omnitron stack prepare-release` dengan proyek, stack, dan ID rilis yang sama.
Persiapan dapat menulis ke katalog. Ulangi pemeriksaan setelah selesai.

Tinjau penerima, rilis, infrastruktur, riwayat migrasi, dan jalur pemulihan kembali.
Jika peninjauan deployment diperlukan, gunakan tindakan persis yang dikembalikan oleh
controller. Periksa ulang pilihan yang berubah atau peninjauan yang kedaluwarsa sebelum menerapkannya.
Lihat [aturan mulai dan henti](../omnitron/cli.md#stack-management).

## Mengikuti peluncuran {#follow-the-launch}

Buka tampilan **Deployments** proyek di Console dan pilih stack target.
Biarkan aktivitas yang sama tetap terbuka di antara percobaan ulang. Dari terminal, periksa transfer
dan aplikasi yang berjalan secara terpisah.

```bash
omnitron stack progress example test
omnitron stack status example test
omnitron release status example
```

Jika koneksi terputus, [periksa bukti penerima](../omnitron/releases.md#remote-start-evidence)
sebelum mencoba lagi. Saat setiap generasi yang dimaksudkan sudah berjalan, verifikasi ID rilis,
manifes, dan kesiapan pada penerima. Kemudian uji permintaan nyata melalui gateway.
Transfer yang selesai saja hanya membuktikan pengiriman telah terjadi.

## Pilih jalur Anda {#choose-your-path}

| Target | Mulai di sini |
| --- | --- |
| Host Linux atau VM | [Jalankan dengan systemd](./bare-metal.md) |
| Kontainer pada satu host | [Docker Compose](./docker.md) |
| Kluster yang menggunakan penjadwal eksternal | [Kubernetes](./kubernetes.md) |
| Platform aplikasi terkelola | [PaaS](./paas.md) |

Pilih satu pemilik untuk setiap proses. Jika platform eksternal mengawasi layanan
secara langsung, gunakan kontrol rollout dan rollback platform tersebut untuk layanan itu.

## Daftar periksa operasional {#cross-cutting-concerns}

### Apa yang Anda kirimkan {#what-you-ship}

Simpan arsip yang terkualifikasi, manifes, deklarasi proyek, dan aset statis
secara bersamaan. Catat commit sumber, platform, dan runtime. [Verifikasi target
build](../omnitron/releases.md#match-the-execution-target) sebelum memindahkan rilis.

### Apa yang disediakan target {#what-you-provide-at-the-target}

Periksa [versi Node.js](../getting-started/installation.md#prerequisites),
ruang disk, dan akses ke setiap database, cache, serta penyimpanan objek yang dideklarasikan.
Catat identitas volume persisten sebelum mengganti kontainer apa pun.

### Variabel lingkungan {#environment-variables--the-canonical-set}

| Pengaturan | Cakupan |
| --- | --- |
| `OMNITRON_HOME` | Status instans. Gunakan direktori yang sama untuk layanan dan CLI-nya. |
| `OMNITRON_RELEASES_DIR` | [Direktori penyimpanan rilis](../omnitron/releases.md#choose-build-storage) absolut yang sudah ada |
| Variabel aplikasi | Ditentukan oleh sumber konfigurasi dan prefiks lingkungan masing-masing layanan |

### Log dan metrik {#logs-and-metrics}

Gunakan [status node](../omnitron/cli.md#check-a-running-node) untuk mencocokkan build peran,
proses, dan usia observasi. Bandingkan log aplikasi dengan tahap yang gagal
dan generasi yang sama. Endpoint manajemen yang sehat saja tidak dapat memastikan
kesiapan aplikasi.

### Rahasia {#secrets}

Jauhkan kredensial dari sumber rilis, log, dan contoh deployment.
Konfigurasikan penyedia rahasia target dan verifikasi akses menggunakan akun layanan.

### Migrasi {#migrations}

Bandingkan [riwayat migrasi](../omnitron/releases.md#inspect-migration-provenance)
dengan skema aktif. Latih skenario interupsi dan pemulihan kembali setelah adanya penulisan data baru.
Memulai dengan `--infrastructure preserve` akan melewati penyiapan dan migrasi. Gunakan rencana
rekonsiliasi yang telah ditinjau ketika rilis memerlukan salah satunya.

### Pencadangan {#backups}

Periksa `omnitron backup list` dan `omnitron backup schedules`. Catat database,
pemilik, stempel waktu, dan tujuan pemulihan yang telah diuji. Tanpa argumen database,
`omnitron backup create` menargetkan semua database stack yang disediakan secara lokal.
Lihat [cakupan pencadangan dan pemeriksaan pemulihan](../omnitron/cli.md#backups).

### Ketersediaan selama rilis {#zero-downtime-deploys}

Muat ulang worker dan deployment stack memiliki efek yang berbeda. Pratinjau penghentian
dengan `omnitron stack stop example test --dry-run` saat penghentian diperlukan.
Tinjau semua aplikasi dan kontainer yang terdampak. Berikan waktu untuk pemulihan database,
pemuatan cache, dan pemeriksaan dependensi sebelum menetapkan jendela pemeliharaan.

### Multi-wilayah {#multi-region}

Mulailah dengan satu target. Verifikasi rilisnya dan jalur permintaan normal sebelum mengubah
wilayah lain. Dokumentasikan bagaimana wilayah-wilayah tersebut berbagi data dan salinan mana yang menerima penulisan.

### Daftar periksa observabilitas {#observability-checklist}

- Bandingkan rilis yang dipilih dan yang sedang berjalan untuk setiap aplikasi.
- Pastikan generasi proses yang stabil dan jumlah restart di beberapa pemeriksaan.
- Verifikasi dependensi dan permintaan pengguna melalui ingress normal.

### Daftar periksa keamanan {#security-checklist-deploy-time}

- Pastikan identitas penerima dan cakupan akses untuk operasi tersebut.
- Pertahankan antarmuka administratif pada jaringan manajemen yang semestinya.
- Periksa digest rilis dan sumber artefak pemulihan.

### Rollback {#rollback}

Pilih rilis terkualifikasi terakhir yang dapat membaca skema **saat ini** dan rekaman
baru. Ulangi [pratinjau](#preview-the-change) dengan ID rilis tersebut dan penerima
saat ini. Jika tindakan itu akan membuang penulisan data, gunakan rilis pemulihan yang kompatibel
dan telah diuji, atau hentikan dan tinjau rencana pemulihan data.

Terapkan tindakan yang telah ditinjau dan ulangi [verifikasi peluncuran](#follow-the-launch).
Perintah per-aplikasi lama menolak deployment dan rollback.
[Lihat perilaku CLI](../omnitron/cli.md#stack-deployment-and-rollback).

## Simpan panduan berikut di dekat Anda {#read-the-per-target-guides}

[Linux](./bare-metal.md#updating) membahas pembaruan layanan.
[Kubernetes](./kubernetes.md#topology) menunjukkan controller mana yang memiliki setiap proses.

## Lihat juga {#see-also}

- [Membangun dan memeriksa rilis](../omnitron/releases.md#build-and-inspect)
- [Arsitektur node dan armada](../omnitron/architecture.md)
- [Operasi proyek dan stack](../omnitron/projects.md)

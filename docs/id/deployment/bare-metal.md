---
sidebar_position: 5
id: "id/deployment/bare-metal"
slug: "/id/docs/deployment/bare-metal"
title: "Linux dengan systemd"
description: "Identifikasi cakupan layanan, siapkan supervisi, dan verifikasi rilis pada host Linux atau VM."
locale: "id"
canonicalId: "deployment/bare-metal"
canonicalSha256: "688a81389c9b9332"
---

# Menjalankan Omnitron di Linux dengan systemd {#run-omnitron-on-linux-with-systemd}

Mulailah dengan akun layanan dan direktori instansinya. Pada host yang sudah ada,
periksa instalasi saat ini sebelum mengubah unit, runtime, atau pilihan aplikasi.
Simpan build peran saat ini dan ID rilis aplikasi untuk keperluan pemulihan.

## Topologi {#topology}

Dalam [mode residen](../omnitron/architecture.md#component-map), systemd mengawasi
owner dan guardian. Guardian mengawasi backend. Owner menjalankan proses aplikasi,
yang dapat bertahan melewati serah terima backend yang kompatibel.

```mermaid
flowchart TB
  OS[systemd] --> Owner
  OS --> Guardian
  Guardian --> Backend
  Backend -->|management requests| Owner
  Owner --> Applications
```

Periksa mode aktual dengan `omnitron status`. Daemon mandiri dapat memiliki satu
layanan tunggal. Gunakan informasi peran yang dilaporkan oleh instalasi Anda.

## Prasyarat {#prerequisites}

- Periksa [persyaratan runtime](../getting-started/installation.md#prerequisites)
  untuk CLI dan aplikasi.
- Pilih akun dan direktori instansi yang persisten. Gunakan `OMNITRON_HOME` yang sama
  saat Anda memeriksa instansi tersebut.
- Periksa ruang disk untuk runtime baru, rilis yang dipertahankan, dan data pemulihan.
  Pastikan akun layanan dapat membaca konfigurasi aplikasi.

```bash
node --version
omnitron --version
omnitron service status
```

## Mengirimkan build {#ship-the-build}

Build dan kualifikasikan aplikasi pada target yang kompatibel.
[Siapkan rilis](../omnitron/releases.md#deploy-a-qualified-release)
pada controller dan verifikasi penerimanya. Rilis aplikasi dan runtime
Omnitron memiliki identitas serta prosedur pembaruan yang terpisah.

## Memilih cakupan layanan {#systemd-unit}

| Cakupan | Direktori unit | Batas operasional |
| --- | --- | --- |
| `user` | `~/.config/systemd/user/` | Dikelola oleh user manager akun layanan |
| `system` | `/etc/systemd/system/` | Instalasi tingkat host dengan peninjauan administratif |

Untuk instalasi residen yang sudah ada dengan runtime tersegel yang dipilih, siapkan
definisi layanan yang diusulkan di bawah cakupan yang dituju. Contoh ini menggunakan
user manager. Tahap persiapan akan menulis sebuah rencana dan membiarkan proses yang
sedang berjalan tetap utuh.

```bash
omnitron service install --scope user --prepare
```

Periksa hash runtime, cakupan, dan identitas instansi. Owner yang dipilih secara
independen harus memenuhi persyaratan backend. Lihat [persiapan layanan dan pasangan
sistem](../omnitron/cli.md#omnitron-service-installuninstallstatus) untuk akun Linux
khusus dan langkah-langkah administrator.

## Aktifkan dan verifikasi {#enable--start}

Untuk cakupan user di atas, instalasi menggunakan `omnitron service install --scope user`.
Lakukan instalasi hanya setelah meninjau rencana dan menyelesaikan penghentian yang
diperlukan. Jika Anda memberikan hash owner saat persiapan, berikan hash yang sama
saat instalasi. Simpan rencana dan runtime sebelumnya hingga tahap penerimaan selesai.

Baca kembali hasilnya di bawah akun yang sama.

```bash
omnitron service status
omnitron status
systemctl --user status omnitron-owner.service omnitron-daemon.service
```

Untuk cakupan sistem, periksa manajer sistem tanpa `--user`. Cocokkan commit owner,
guardian, dan backend dengan rencana. Selidiki setiap observasi owner yang hilang
atau usang sebelum mengubah aplikasi.

## Pengaturan database {#database-setup}

Identifikasi database dan volume yang digunakan oleh setiap layanan. Bandingkan skema
aktif dengan [riwayat migrasi](../omnitron/releases.md#inspect-migration-provenance).
Uji pemulihan pada salinan terisolasi sebelum menerima perubahan skema.

## Reverse proxy {#reverse-proxy-nginx}

Rutekan hostname publik ke gateway aplikasi yang dituju. Jaga agar listener
manajemen tetap privat. Verifikasi permintaan pengguna normal melalui rute publik
serta pemeriksaan kesiapan terpisah untuk setiap dependensi.

## Sertifikat TLS {#tls-via-lets-encrypt}

Gunakan penyedia sertifikat yang dikonfigurasi untuk ingress Anda. Konfirmasikan
hostname, rantai sertifikat, dan jalur pembaruan dari luar host setelah perubahan proxy.

## Pembaruan {#updating}

| Perubahan | Prosedur |
| --- | --- |
| Kode aplikasi | [Tinjau dan luncurkan rilis](./index.md#preview-the-change) |
| Hanya backend | Periksa [identitas peran dan serah terima](../omnitron/architecture.md#component-map) dan verifikasi bahwa generasi aplikasi tetap bertahan |
| Owner atau guardian | Tinjau definisi layanan, waktu henti, data yang dipertahankan, dan rencana pengembalian sebelum mengganti peran |

Jika koneksi manajemen terputus, [periksa percobaan yang ada](../omnitron/releases.md#remote-start-evidence)
sebelum mengirimkan perubahan kedua. Owner baru mungkin perlu memverifikasi atau
menginstal ulang artefak aplikasi yang dipilih. Konfirmasikan deployment pada penerima.

## Pencadangan {#backups}

Periksa [jadwal dan hasil pencadangan aktual](../omnitron/cli.md#backups)
pada daemon yang bertanggung jawab atas setiap database. Sertakan volume eksternal
dalam rencana pemulihan. Pengalihan rilis saja tidak dapat memulihkan isi database.

## Armada multi-server {#multi-server-fleet}

Untuk setiap host, jalankan [pemeriksaan status jarak jauh](../omnitron/cli.md#check-a-running-node)
dan catat peran saat ini. Gunakan [alur kerja Fleet](../omnitron/cli.md#fleet-operations)
untuk perubahan runtime di seluruh node terdaftar.

## Pemantauan {#monitoring}

Bandingkan status layanan dengan `omnitron stack status example test` untuk
proyek dan stack yang terdaftar. Periksa rentang waktu yang sama di log aplikasi
dan di journal. Untuk layanan user, jalankan perintah berikut.

```bash
journalctl --user -u omnitron-owner.service -u omnitron-daemon.service --since "15 minutes ago"
```

## Firewall {#firewall}

Inventariskan listener aktual dan klien yang diizinkan pada host ini. Pastikan hanya
ingress yang dituju yang dapat dijangkau secara publik dan rute manajemen berfungsi
dari controller.

## Daftar periksa penguatan keamanan {#hardening-checklist}

- Periksa identitas layanan dan izin pada file state serta file kredensialnya.
- Jauhkan secret dari arsip aplikasi dan log.
- Pastikan runtime yang dipertahankan dan rilis sebelumnya masih tersedia.
- Uji pemulihan menggunakan data yang kemungkinan telah ditulis pengguna setelah deployment.

## Kapan memilih host Linux {#when-bare-metal-beats-dockerk8s}

Pilih model ini ketika tim Anda mengelola host, penyimpanan, ingress, dan
pemulihan. Jika sebuah scheduler sudah mengelola replika aplikasi, gunakan kontrol
siklus hidup dan kesehatan milik scheduler tersebut untuk beban kerja tersebut.

## Lihat juga {#see-also}

- [Daftar periksa deployment](./index.md)
- [Operasi proyek dan stack](../omnitron/projects.md)
- [Pencadangan dan pemulihan data](../omnitron/cli.md#backups)

---
sidebar_position: 5
id: "id/deployment/bare-metal"
slug: "/id/docs/deployment/bare-metal"
title: "Linux dengan systemd"
description: "Identifikasi cakupan layanan, siapkan supervisi, dan verifikasi rilis pada host atau VM Linux."
locale: "id"
canonicalId: "deployment/bare-metal"
canonicalSha256: "125650e0c4ff128a"
---

# Jalankan Omnitron di Linux dengan systemd {#run-omnitron-on-linux-with-systemd}

Mulai dengan akun layanan dan direktori instansnya. Pada host yang sudah ada,
periksa instalasi saat ini sebelum mengubah unit, runtime, atau pemilihan
aplikasi. Simpan build peran saat ini dan ID rilis aplikasi untuk pemulihan.

## Topologi {#topology}

Dalam [mode residen](../omnitron/architecture.md#component-map), systemd mengawasi
owner dan guardian. Guardian mengawasi backend. Owner menjalankan
proses aplikasi, yang dapat bertahan melewati serah terima backend yang kompatibel.

```mermaid
flowchart TB
  OS[systemd] --> Owner
  OS --> Guardian
  Guardian --> Backend
  Backend -->|management requests| Owner
  Owner --> Applications
```

Periksa mode aktual dengan `omnitron status`. Daemon mandiri dapat memiliki satu
layanan saja. Gunakan informasi peran yang dilaporkan oleh instalasi Anda.

## Prasyarat {#prerequisites}

- Periksa [persyaratan runtime](../getting-started/installation.md#prerequisites)
  untuk CLI dan aplikasi.
- Pilih akun dan direktori instans persisten. Gunakan `OMNITRON_HOME` yang sama
  saat Anda memeriksa instans tersebut.
- Periksa ruang disk untuk runtime baru, rilis yang dipertahankan, dan data pemulihan.
  Pastikan akun layanan dapat membaca konfigurasi aplikasi.

```bash
node --version
omnitron --version
omnitron service status
```

## Kirimkan build {#ship-the-build}

Bangun dan kualifikasi aplikasi pada target yang kompatibel.
[Siapkan rilis](../omnitron/releases.md#deploy-a-qualified-release)
pada pengendali (controller) dan verifikasi penerimanya. Rilis aplikasi dan
runtime Omnitron memiliki identitas serta prosedur pembaruan yang terpisah.

## Pilih cakupan layanan {#systemd-unit}

| Cakupan | Direktori unit | Batas operasional |
| --- | --- | --- |
| `user` | `~/.config/systemd/user/` | Dikelola oleh manajer pengguna milik akun layanan |
| `system` | `/etc/systemd/system/` | Instalasi tingkat host dengan peninjauan administratif |

Untuk instalasi residen yang sudah ada dengan runtime tersegel yang dipilih, siapkan
definisi layanan yang diusulkan di bawah cakupan yang diinginkan. Contoh ini menggunakan
manajer pengguna. Persiapan akan menulis rencana dan membiarkan proses yang sedang berjalan tetap berjalan.

```bash
omnitron service install --scope user --prepare
```

Periksa hash runtime, cakupan, dan identitas instans. Owner yang dipilih secara
independen harus memenuhi persyaratan backend. Untuk host Linux kosong yang sedang
disiapkan sebagai slave sistem residen berakun khusus, inisialisasi hanya kebijakan
slave residen (`omnitron service initialize-system-slave --check` lalu
`<review>`), jalankan `omnitron service install --scope system --prepare`, publikasikan
catatan supervisi privat pertama (`omnitron service publish-initial-system-plan
--check` lalu `<review>`), dan minta administrator root untuk meninjau serta menginstal
pasangan unit `/etc/systemd/system` yang berhenti dengan `omnitron service
system-pair-initial review|install|observe --publication <base64url>` di lingkungan yang
bersih. Lihat [persiapan layanan dan pasangan
sistem](../omnitron/cli.md#omnitron-service-installuninstallstatus) serta
[pengiriman sistem Linux](../omnitron/cluster.md#linux-system-delivery) untuk
langkah-langkah akun Linux khusus dan administrator.

## Aktifkan dan verifikasi {#enable--start}

Untuk cakupan user di atas, instalasi menggunakan `omnitron service install --scope user`.
Lakukan instalasi hanya setelah meninjau rencana dan menyelesaikan penghentian yang diperlukan.
Jika Anda memberikan hash owner selama persiapan, berikan hash yang sama saat instalasi.
Pertahankan rencana dan runtime sebelumnya tetap tersedia hingga diterima.

Baca kembali hasilnya di bawah akun yang sama.

```bash
omnitron service status
omnitron status
systemctl --user status omnitron-owner.service omnitron-daemon.service
```

Untuk cakupan sistem, periksa manajer sistem tanpa `--user`. Cocokkan commit owner,
guardian, dan backend dengan rencana. Selidiki setiap observasi owner yang hilang
atau usang sebelum mengubah aplikasi.

## Penyiapan basis data {#database-setup}

Identifikasi basis data dan volume yang digunakan oleh setiap layanan. Bandingkan skema
aktif dengan [riwayat migrasi](../omnitron/releases.md#inspect-migration-provenance).
Uji pemulihan pada salinan terisolasi sebelum menerima perubahan skema.

## Reverse proxy {#reverse-proxy-nginx}

Rutekan nama host publik ke gateway aplikasi yang dimaksud. Jaga agar
listener manajemen tetap privat. Verifikasi permintaan pengguna normal melalui rute
publik dan pemeriksaan kesiapan terpisah untuk setiap dependensi.

## Sertifikat TLS {#tls-via-lets-encrypt}

Gunakan penyedia sertifikat yang dikonfigurasi untuk ingress Anda. Konfirmasikan nama host,
rantai sertifikat, dan jalur pembaruan dari luar host setelah perubahan proxy.

## Memperbarui {#updating}

| Perubahan | Prosedur |
| --- | --- |
| Kode aplikasi | [Tinjau dan luncurkan rilis](./index.md#preview-the-change) |
| Backend saja | Periksa [identitas peran dan serah terima](../omnitron/architecture.md#component-map) dan pastikan generasi aplikasi tetap bertahan |
| Owner atau guardian | Tinjau definisi layanan, waktu henti, data yang dipertahankan, dan rencana pengembalian sebelum mengganti peran |

Jika manajemen terputus, [periksa upaya yang sedang berjalan](../omnitron/releases.md#remote-start-evidence)
sebelum mengeluarkan perubahan kedua. Owner baru mungkin perlu memverifikasi atau menginstal ulang
artefak aplikasi yang dipilih. Konfirmasikan deployment pada penerima.

## Pencadangan {#backups}

Periksa [jadwal dan hasil pencadangan aktual](../omnitron/cli.md#backups)
pada daemon yang bertanggung jawab atas setiap basis data. Sertakan volume eksternal dalam
rencana pemulihan. Pergantian rilis saja tidak dapat memulihkan isi basis data.

## Armada multi-server {#multi-server-fleet}

Untuk setiap host, jalankan [pemeriksaan status jarak jauh](../omnitron/cli.md#check-a-running-node)
dan catat peran saat ini. Gunakan [alur kerja Fleet](../omnitron/cli.md#fleet-operations)
untuk perubahan runtime di seluruh node yang terdaftar.

## Pemantauan {#monitoring}

Bandingkan status layanan dengan `omnitron stack status example test` untuk
proyek dan stack yang terdaftar. Periksa rentang waktu yang sama di log aplikasi
dan di jurnal. Untuk layanan pengguna, jalankan perintah berikut.

```bash
journalctl --user -u omnitron-owner.service -u omnitron-daemon.service --since "15 minutes ago"
```

## Firewall {#firewall}

Inventarisasi listener aktual dan klien yang diizinkan pada host ini. Pastikan bahwa
hanya ingress yang dimaksud yang dapat dijangkau secara publik dan bahwa rute manajemen
berfungsi dari pengendali (controller).

## Daftar periksa pengerasan keamanan {#hardening-checklist}

- Periksa identitas layanan dan izin pada file status serta file kredensialnya.
- Jauhkan rahasia dari arsip aplikasi dan log.
- Pastikan runtime yang dipertahankan dan rilis sebelumnya masih tersedia.
- Uji pemulihan menggunakan data yang akan ditulis pengguna setelah deployment.

## Kapan memilih host Linux {#when-bare-metal-beats-dockerk8s}

Pilih model ini ketika tim Anda mengelola host, penyimpanan, ingress, dan
pemulihan. Jika penjadwal sudah memiliki replika aplikasi, gunakan kontrol siklus hidup
dan kesehatannya untuk beban kerja tersebut.

## Lihat juga {#see-also}

- [Daftar periksa deployment](./index.md)
- [Operasi proyek dan stack](../omnitron/projects.md)
- [Pencadangan dan pemulihan data](../omnitron/cli.md#backups)

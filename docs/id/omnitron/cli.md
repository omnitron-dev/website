---
sidebar_position: 3
id: "id/omnitron/cli"
slug: "/id/docs/omnitron/cli"
title: "Referensi CLI"
description: "Cari perintah berdasarkan tugas, periksa apa yang diotorisasi oleh tinjauan, dan temukan panduan operator yang sesuai."
locale: "id"
canonicalId: "omnitron/cli"
canonicalSha256: "3e88acbe54d411c7"
---

# Referensi CLI {#cli-reference}

`omnitron <command>` adalah biner tunggal. Perintah manajemen menggunakan Netron RPC
melalui `~/.omnitron/daemon.sock`. Perintah build lokal, konfigurasi, dan migrasi
dieksekusi di dalam proses CLI; migrasi aplikasi dapat berjalan tanpa
daemon yang sedang aktif.

Gunakan `omnitron <group> <command> --help` untuk memeriksa opsi pada instalasi Anda. Halaman ini mengikuti [revisi sumber di indeks API](../reference/api-index.mdx). Beberapa perintah memerlukan pengontrol yang lebih baru daripada yang ada di paket yang dipublikasikan.

## Memeriksa node yang berjalan {#check-a-running-node}

Mulailah dengan pemeriksaan baca-saja (*read-only*). Ganti `edge` dengan nama dari daftar.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Apa yang ingin Anda ketahui | Tempat untuk memeriksa |
| --- | --- |
| Kode mana yang mengirimkan permintaan? | Versi CLI adalah milik mesin yang menjalankan perintah, bahkan untuk permintaan jarak jauh. |
| Apakah seluruh node sudah diperbarui? | Bandingkan paket dan komit Git di setiap baris backend, owner, dan guardian. Serah terima (*handoff*) backend dapat membiarkan peran lain tetap berada pada build sebelumnya. |
| Apakah observasi ini masih baru? | Periksa **Owner RPC**, usia observasi, dan epoch owner sebelum menafsirkan status proses. |
| Mengapa aplikasi yang berjalan tidak memiliki PID? | Sebuah grup dapat memiliki beberapa proses. Lebarkan terminal Anda dan baca baris proses yang menjorok ke dalam untuk melihat nama, status, dan PID-nya. Tanda hubung berarti tidak ada PID yang diberikan untuk baris tersebut. |
| Apakah aplikasi siap melayani permintaan? | Gunakan `omnitron stack status <project> <stack>` untuk konfirmasi kesehatan dan rilis. Proses yang online masih bisa saja sedang menunggu dependensi. |

Peer yang lebih lama mungkin tidak menyertakan versi atau proses anak. Perlakukan `not reported` sebagai bukti yang hilang. Untuk otomatisasi, jalankan `omnitron --json remote status edge` dan periksa peran serta generasi aplikasi yang dikembalikan.

## Memeriksa satu stack {#inspect-one-stack}

Pilih pertanyaan dan masukkan nama dari `omnitron stack list`. Pembuat perintah ini
hanya memformat perintah baca-saja (*read-only*). Nama tetap berada di browser Anda.
Jalankan sendiri perintah yang dihasilkan terhadap pengontrol yang dituju.

<StackInspection hydrate="visible" locale="id" />

Sebagai contoh, mulailah dengan snapshot, lalu tunggu dua observasi sehat
untuk proses yang sama. Ubah `reports` dan `dev` sesuai proyek dan stack Anda.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Mengapa menunggu dua kali?** Pengganti dapat aktif (*online*) di antara dua observasi.
CLI memeriksa generasi, PID, dan jumlah restart dari setiap proses, bersama
dengan bukti rilis, peluncuran, dan infrastruktur. Perubahan identitas
akan memulai pasangan observasi baru. Waktu habis (*timeout*) akan membiarkan stack tidak tersentuh.

Jika prasyarat tidak terpenuhi, [periksa perubahan yang direncanakan](#stack-management)
sebelum memutuskan untuk memulai. Untuk transfer jarak jauh, bandingkan operasi
dengan [catatan deployment](#trace-a-deployment). Anda juga dapat
[memeriksa cakupan yang sama di Console](./console.md#workspace-and-stack-scope).

## Opsi global {#global-options}

| Opsi / Env                                | Efek                                                   |
| ----------------------------------------- | ------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json`         | JSON yang dapat dibaca mesin; menonaktifkan spinner dan styling |
| `--version`                               | Mencetak versi CLI                                     |
| `--help`                                  | Bantuan per perintah                                   |

Perintah yang mendukung `--json` mengembalikan satu hasil `{ "ok": true, "data": ... }`
pada stdout; error menggunakan `{ "ok": false, "error": ... }` pada stderr. Output mesin
adalah kontrak aksi yang eksplisit. Perintah yang tidak didukung menolak flag tersebut **sebelum
memuat atau mengeksekusi aksinya**, dengan kode keluar `2`, kode
`JSON_OUTPUT_UNSUPPORTED` dan `outcome: "not-started"`; perintah tersebut tidak menjalankan
operasi lalu mengeluhkan output-nya. Hal ini juga berlaku untuk
`OMNITRON_OUTPUT=json`, perintah bersarang (*nested*), dan alias.

Perintah JSON yang dideklarasikan tetapi kembali tanpa hasil melaporkan
`JSON_OUTPUT_CONTRACT_VIOLATION` dan `outcome: "unknown"`. Operasinya mungkin sudah
selesai: periksa status sebelum mencoba lagi. Perintah terbatas memvalidasi output-nya
dan menguras stdout serta stderr sebelum keluar, sehingga ekspor log berukuran besar tetap utuh
ketika disalurkan (*pipe*) ke proses lain. Periksa hasil JSON maupun status keluarnya.

## Indeks perintah {#command-index}

| Grup | Perintah |
| ----- | -------- |
| **Siklus hidup daemon** | `up`, `down`, `ping`, `kill` |
| **Instalasi dan penggantian backend** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Build pengontrol** | `release build --publish --detach`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>` |
| **Penerimaan rilis** | `stack check-release <project> <stack> <id>` |
| **SDK pengembangan** | `sdk init`, `sdk dev`, `sdk status`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Proyek** | `project add`, `project list`, `project remove`, `project scan`, `project topology` |
| **Topologi** | `topology refresh`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stack** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime` |
| **Siklus hidup aplikasi** | `start`, `stop`, `restart`, `reload` |
| **Informasi** | `list` (alias `ls`), `status`, `config`, `init` |
| **Pemantauan** | `logs`, `monit`, `health`, `metrics`, `health-check`, `discover` |
| **Penskalaan** | `scale` |
| **Diagnostik** | `doctor`, `inspect`, `exec`, `env` |
| **Skema basis data** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Remote** | `remote add`, `remote remove`, `remote list`, `remote status` |
| **Fleet** | `fleet status`, `fleet health`, `fleet metrics`, [Pengiriman sistem Linux](./cluster.md#linux-system-delivery), [penyiapan gateway](./releases.md#prepare-gateway) |
| **Klaster** | `cluster status`, `cluster step-down` |
| **Rahasia** | `secret set`, `secret get`, `secret list`, `secret delete` |
| **Deployment** | `deploy app`, `deploy build`, `rollback` |
| **Infrastruktur** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset` |
| **Pipeline** | `pipeline list`, `pipeline save`, `pipeline run`, `pipeline status`, `pipeline cancel` |
| **Cadangan** | `backup create`, `backup list`, `backup restore` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **Node** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **Akses** | `access show`, `access users`, `access create`, `access role`, `access revoke` |
| **SSH** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close` |
| **Webapp** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **Basis pengetahuan** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## Ruang kerja topologi {#topology-workspace}

`omnitron topology refresh <project> [stack]` secara eksplisit menangkap deklarasi
dependensi bootstrap ke dalam SQLite privat tanpa menjalankan aplikasi. Perintah ini memerlukan admin,
menggunakan proses pembaca terpisah yang terbatas, dan mengembalikan kegagalan per aplikasi sambil
mempertahankan metadata terakhir yang berhasil. Pembacaan graf tetap tersedia bagi viewer.
Segarkan setelah build ulang aplikasi atau dependensi; periksa waktu sumber/pengambilan serta
peringatan cakupan dengan `project topology` atau `topology show`.

Gunakan `omnitron topology refresh <project> <stack> --release <id>` untuk membaca
deklarasi kandidat yang disiapkan untuk stack lokal yang dimiliki secara independen.
Administrator dapat menangkapnya saat rilis sebelumnya sedang berjalan. Lihat
[persiapan rilis lokal](./releases.md#pin-a-local-stack).

`omnitron topology show <project> <stack>` membaca penempatan yang dikonfigurasi, diinginkan, dan teramati.
`export` menulis JSON portabel; `draft <project> <stack> <file>` menyimpan draf
yang dilindungi revisi; `plan` memvalidasinya; `apply <project> <stack> <plan-id>`
menerima target tersebut. Penerimaan tidak mengubah konfigurasi yang dapat dieksekusi atau menjalankan
migrasi. Lihat [tinjauan topologi, izin, dan batas](./topology.md).

## Migrasi basis data {#database-migrations}

`omnitron migrate [status|verify|up|down]` menggunakan `omnitron.migrations.ts` secara
default. `--config` memilih konfigurasi; `--daemon` secara eksplisit memilih basis data
daemon. `up --dry-run` menampilkan pratinjau, `up --to NAME` memilih awalan, dan
`down --steps N` menggulirkan kembali (*rollback*) akhiran. `verify` keluar dengan kode 2 saat integritas
tidak diketahui atau tidak cocok. `up` dan `down` langsung memerlukan instalasi mandiri (*standalone*). Untuk perubahan skema pengontrol berklaster, gunakan alur kerja skema backend yang ditinjau. Lihat [konfigurasi dan pemulihan migrasi](./migrations.md).

## Penggantian backend {#backend-replacement}

`backend status --json` melaporkan apakah daemon yang sedang berjalan mendukung eksekusi residen. `backend upgrade <sealed-dist> --check` memvalidasi kandidat dan artifak rollback. Tanpa `--check`, perintah ini hanya mengganti backend dalam mode residen. `backend abort <checkpoint>` membatalkan persiapan sebelum penghentian; `backend recover <checkpoint>` menolak untuk mengambil alih backend aktif yang tidak terkait; perintah ini dapat merekonsiliasi penerus terverifikasi ketika publikasi pemilihan startup terhenti. Teruskan `--check` (`omnitron --json backend recover <checkpoint> --check`) untuk inspeksi hanya-baca atas aktivasi yang terhenti saat API backend publik tidak tersedia; `--check` tidak pernah memberikan kendali, menulis tanda terima, atau memulai backend. Untuk instalasi pengguna macOS terkelola yang sumber persiapannya yang dipulihkan menerbitkan sertifikat siap lalu keluar dalam status penahanan `unconfirmed`, jalankan `omnitron --json backend recover --certified-source --check` untuk memeriksa rekaman bersertifikat dan `omnitron --json backend recover --certified-source --review <sha256>` untuk mengotorisasi kelanjutan rilis yang sama tanpa menggabungkannya dengan argumen checkpoint atau flag pemulihan lainnya. Meneruskan `--review` bersama checkpoint posisional akan ditolak agar inspeksi tidak mengeksekusi pemulihan secara tidak sengaja.

`omnitron backend install <sealed-runtime>` menyalin rilis terverifikasi ke penyimpanan permanen tanpa aktivasi. `omnitron backend installation --json` melaporkan pemilihan startup dan aktivasi yang belum selesai. `omnitron backend select <sha256>` memilih rilis terpasang hanya saat backend dan execution owner dalam keadaan berhenti. Instalasi yang sedang berjalan menggunakan `backend upgrade`; perintah ini menetapkan pemilihan setelah kesiapan tercapai dan mempertahankan rollback. Launcher stabil berada di `$OMNITRON_HOME/runtime/bin/omnitron`.

Launcher mengikuti CLI yang dipilih sambil tetap mempertahankan bootstrap manajemen terpisah untuk pemulihan. Jika pembaruan sebelumnya meninggalkan launcher pada rilis yang lebih lama, jalankan `omnitron backend launcher --json` dengan CLI saat ini. Perintah ini memverifikasi runtime terpasang yang dipilih dan menyegarkan launcher secara atomik di bawah kunci instalasi. Perintah ini tidak memilih backend lain atau memulai ulang layanan maupun aplikasi, serta menolak aktivasi yang belum selesai. Pemanggilan bantuan dan versi rutin membaca pemilihan privat tanpa mengulangi admisi artifak backend penuh; proses mulai dan transisi backend tetap memverifikasi runtime tersegel secara lengkap.

Sebelum menjadwalkan mulai ulang owner, pasang kandidat, lalu jalankan CLI-nya terhadap instans tersebut.

```sh
omnitron --json backend select <installed-sha256> --check
```

Hasilnya mengidentifikasi rilis saat ini dan yang diusulkan beserta cakupan migrasinya. Anda dapat menjalankan pemeriksaan ini saat aplikasi sedang online. Pemilihan mengulangi pemeriksaan tersebut di bawah kunci instalasi setelah backend dan owner berhenti. Worker yang disupervisi secara independen dengan koordinasi klaster dinonaktifkan membandingkan seluruh registri migrasi SQLite miliknya di kedua rilis. Controller, worker yang terdaftar, dan instalasi tanpa peran terkelola yang terbukti membandingkan kedua registri. Migrasi worker yang berubah memerlukan transisi data terpisah. Pemeriksaan pemilihan dingin yang berhasil tidak menetapkan kompatibilitas owner aktif. Gunakan `backend upgrade --check` untuk keputusan tersebut.

Peninjauan backend hangat memerlukan `backendHandoffReviewProtocol: 1` pada controller dan guardian. `backend upgrade <sealed-dist> --check --json` melaporkan controller yang ditinjau, digest konfigurasi, dan percobaan pencadangan yang tepat. Penerapan hanya dapat membatalkan percobaan yang dimiliki tersebut melalui revisi jurnalnya. Kandidat tetap memvalidasi checkpoint yang dibekukan sebelum penghentian; peninjauan tidak menerbitkan sertifikat pemulihan. Hasil yang tidak diketahui dan percobaan pencadangan baru akan memblokir transisi. Upgrade mandiri mengambil admisi baru dalam perintah tersebut; `--check` terpisah hanyalah inspeksi, bukan persetujuan persisten. Rencana fleet dan local-sync mempertahankan otoritas yang telah ditinjau di seluruh pemanggilan.

Untuk layanan independen yang didukung, `omnitron backend guardian prepare <sealed-runtime>` mencatat rencana transisi privat. `omnitron backend guardian apply <plan>` menerapkannya atau melanjutkannya sambil mempertahankan execution owner dan proses aplikasi. Rilis backend yang ada dipulihkan di bawah guardian yang telah diperbarui.

`omnitron backend schema prepare <sealed-runtime>` membaca basis data master dan menyimpan rencana untuk penambahan kompatibel yang telah ditinjau secara eksplisit. `omnitron backend schema apply <plan>` menerapkannya atau melanjutkannya di bawah kunci migrasi bersama. Setelah rollback, `prepare <sealed-runtime> --from-plan <applied-plan>` mengikat ekspansi yang sama yang sudah diterapkan ke kandidat yang dikoreksi, dengan memeriksa runtime asli dan riwayat basis data secara tepat. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` mensyaratkan rencana yang diterapkan tersebut secara persis untuk upgrade atau rollback di antara kedua rilis tersegelnya. Jembatan lama, definisi yang berubah, basis data asing, dan transisi skema node lokal akan ditolak.

**Mulai Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` mengizinkan pemilihan dingin setelah ekspansi master yang sudah diterapkan. Perintah ini memeriksa tanda terima privat yang diterbitkan, rilis tersegel asli, basis data aktual, dan riwayat migrasi lengkap. Kandidat yang lebih baru harus memiliki pohon migrasi master dan node yang persis sama dengan target rencana tersebut. Perintah ini hanya memeriksa basis data; ia tidak menerapkan migrasi maupun menyetujui ekspansi baru. Pemilihan aktual tetap mensyaratkan backend dan owner yang berhenti. `--check` juga melakukan peninjauan infrastruktur biasa dan dapat menolak selama operasi lain masih belum terselesaikan.

Gunakan CLI kandidat untuk `backend upgrade --check`. Perintah ini memeriksa kontrak siklus hidup yang dideklarasikan oleh owner sebelum menguras atau mendelegasikan; owner yang tidak kompatibel memerlukan transisi owner yang terencana. `backend status --json` menyertakan `execution.ownerCapabilities` saat backend melaporkannya.

### Pemulihan setelah execution-owner mengalami crash {#recover-after-an-execution-owner-crash}

Keluarnya owner secara tidak bersih dapat meninggalkan proses aplikasi tetap hidup. Owner baru tidak dapat mengadopsi handle proses nativenya, dan startup biasa menolak tanda terima tidak bersih dari boot yang sama. Simpan bukti crash dan siapkan pengurasan serta rollback khusus node sebelum menghentikan aplikasi yang masih bertahan.

Pada macOS dengan launchd, atau Linux dengan layanan sistem systemd, `omnitron backend owner-reconcile prepare <worker-pids>` menyegel rencana pemulihan privat. Berikan setiap PID aplikasi, worker, dan proses turunan pra-crash yang tercatat sebagai daftar yang dipisahkan koma, termasuk proses non-Node. Rencana ini mengikat masa hidup proses, boot host, layanan yang dikonfigurasi, jurnal controller, dan tanda terima owner yang tidak bersih. Linux juga mencatat cgroup yang dikonfigurasi; macOS mencatat domain launchd, sesi boot native, turunan yang teramati, dan grup proses yang dipertahankannya. Perintah ini hanya menulis rekaman rencana/segel privat; ia tidak membuka SQLite, menghentikan layanan, atau mengirim sinyal ke aplikasi. Rencana yang berubah atau rencana lama yang tidak tersegel memerlukan persiapan baru.

Setelah pengurasan yang disetujui secara terpisah, `omnitron backend owner-reconcile acknowledge <absolute-plan>` mensyaratkan identitas owner lama sudah mati, kedua layanan yang dikonfigurasi berhenti, grup kepemilikan yang teramati kosong, setiap masa hidup proses yang tercatat sudah berakhir, dan soket eksekusi tidak ada di kernel. Pengamatan yang tidak diketahui atau tidak lengkap, serta perubahan konfigurasi, jurnal, sesi boot, atau rencana akan menolak pemulihan. Hanya soket owner lama yang terbukti kedaluwarsa yang boleh dihapus. Tanda terima tidak bersih yang asli diarsipkan; tanda terima itu tidak pernah diubah untuk mengklaim shutdown yang bersih.

Pada macOS, pembuktian ini mencakup identitas yang diberikan, turunan yang teramati, dan grup proses yang dipertahankan. Pengguna launchd biasa tidak memiliki isolasi yang setara dengan cgroup: proses yang sudah terlepas dan berganti induk yang tidak pernah tercatat dalam kohort tersebut tidak dapat ditemukan secara andal. Sertakan turunan yang tercatat secara independen dan audit proses pengurasan; jangan perlakukan pencarian nama proses yang kosong sebagai bukti. Pengamatan native `ps`, `launchctl`, `sysctl`, dan `lsof` semuanya harus berhasil.

Pembatas boot macOS menggunakan `kern.bootsessionuuid`, yang dibagikan dengan inspeksi masa hidup proses. Teks historis `kern.boottime` dapat bergeser sementara kernel yang sama terus berjalan; stempel waktu yang berubah tidak pernah membuktikan terjadinya reboot. Tanda terima lama yang kotor memerlukan rekonsiliasi eksplisit meskipun teksnya berbeda. Rencana baru mengikat UUID saat ini sambil mempertahankan tanda terima asli yang lengkap beserta hash-nya. Rencana lama yang didasarkan pada teks waktu boot harus disiapkan ulang. Tanda terima lama yang benar-benar bersih tetap memenuhi syarat untuk startup normal. Identitas penulis log yang lama atau cacat format tetap berstatus belum terkonfirmasi selama PID-nya masih hidup; diagnostik menjelaskan ketidakpastian tersebut dan pemulihan hanya berlanjut setelah kematian proses secara native dipastikan.

Owner pengganti yang kompatibel mengonsumsi pengakuan tersebut satu kali di bawah kunci kernel sebelum memulai aplikasi. Linux menggunakan `flock`; macOS menggunakan `lockf` native-nya. Node mempertahankan deskriptor berkas yang terkunci setelah helper keluar; kematian proses akan melepaskannya tanpa menghapus berkas kunci atau mempercayai PID yang kedaluwarsa. Rekaman konsumsi yang persisten juga mencegah pemutaran ulang saat publikasi pengakuan akhir gagal. Rekaman privat ini melindungi dari kondisi balapan yang tidak disengaja dan pemulihan yang terhenti; rekaman tersebut bukan atestasi terhadap proses lain dengan UID sistem berkas yang sama.

Startup yang gagal memerlukan rencana baru dan bukti native baru. Runtime yang lebih lama tanpa kontrak pemulihan ini hanya dapat dipulihkan setelah penggantinya menyelesaikan shutdown yang benar-benar bersih. Jangan menjanjikan rollback biner lama tanpa syarat setelah crash owner lainnya. Adopsi otomatis atas proses yatim piatu tidak diimplementasikan.

Lihat [persyaratan, transisi pertama, dan pemulihan](./backend-handoff.md).

## Pembaruan runtime lokal {#local-runtime-updates}

`omnitron runtime` menangani verifikasi artefak native. `omnitron runtime update`
menangani transisi yang telah ditinjau untuk supervisi lokal, Console, dan stack yang tercatat.

| Perintah | Hasil |
| --- | --- |
| `omnitron runtime verify <directory>` | Memverifikasi file yang disegel, tautan, bit eksekusi, dan kompatibilitas host tanpa mengeksekusi kandidat |
| `omnitron runtime update prepare <runtime>` | Menginstal kandidat yang telah diverifikasi dan mencatat instalasi saat ini, pilihan stack, infrastruktur, serta rencana pemulihan |
| `omnitron runtime update apply <digest>` | Memeriksa ulang dan menerapkan rencana SHA-256 tersebut tepat satu kali |
| `omnitron runtime update status [digest]` | Membaca tanda terima yang tahan lama secara offline. Menyertakan digest juga akan memeriksa kandidat yang terinstal. |
| `omnitron runtime update reconcile <digest>` | Menerima kandidat yang melayani dan telah diamati sepenuhnya tanpa menghentikan, memulai, atau memutar ulang operasi |
| `omnitron runtime update recover <digest>` | Melepaskan admisi yang terputus sebelum shutdown, atau memulihkan dan memeriksa instalasi sebelumnya setelah transisi proses |

Untuk memantau progres selama pembaruan lokal, jalankan `omnitron runtime update status`.
Agen dapat menggunakan `omnitron --json runtime update status --journal`
untuk membaca tanda terima bahkan saat daemon sedang mati atau kandidat tidak tersedia.
`receipt.phaseEnteredAt` mencatat waktu pertama kali pembaru memasuki setiap fase.
Untuk jalur eksekusi yang terverifikasi, minta melalui `omnitron --json runtime update status <digest>`.

Jalankan Xec dari checkout Omnitron yang bersih untuk menyiapkan pembaruan.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Tinjau cakupan, kondisi kesiapan, dan batasan pemulihan yang dikembalikan sebelum
menerapkannya. `pnpm exec xec update local-sync --review <digest>` melakukan
transisi dan dapat memulai ulang aplikasi yang tercantum. Periksa
`pnpm exec xec update local-sync --status` setelah respons yang terputus; jangan
mengulangi operasi yang tidak pasti. Jika kandidat sudah melayani status yang
telah ditinjau, gunakan `pnpm exec xec update local-sync --review <digest> --reconcile`.
Pemulihan menggunakan `pnpm exec xec update local-sync --review <digest> --rollback`.
Direktori cache harus bersifat privat untuk pengguna saat ini. Xec menggunakan kembali
runtime yang telah diverifikasi untuk commit dan produser Node native yang sama;
checkout yang berubah memerlukan persiapan baru. Di dalam checkout pengembangan,
perintah ini juga menemukan build rilis lokal yang telah selesai untuk commit,
platform, arsitektur, dan versi Node yang persis sama.
Byte diverifikasi secara lokal sebelum digunakan, tanpa build lain, salinan arsip,
atau permintaan CI. Artefak terpilih yang tidak valid akan gagal verifikasi alih-alih
beralih secara diam-diam ke build yang berbeda. Persiapan tidak mengaktifkan runtime.

**Mulai Omnitron 0.4.13:** persiapan host mempertahankan bukti sistem berkas
lokal-proses milik target yang telah diverifikasi. Penggunaan kembali memeriksa
identitas, izin, kepemilikan, dan waktu perubahan setiap entri tanpa membaca ulang
isi yang sama. File, tautan, atau manifes yang berubah akan membatalkan bukti
tersebut; memulihkan byte lama tidak dapat menghidupkannya kembali.
Proses baru atau salinan terpisah memverifikasi secara independen. Jalur yang
diserialkan dan SHA-256 tidak pernah mengizinkan pelewatan verifikasi.

Pengemasan menyalin hingga empat paket independen secara bersamaan. Instalasi
melakukan flush hingga 16 file reguler secara bersamaan, lalu direktori setelah
turunannya. Setiap fase menunggu I/O yang diterima sebelum mengembalikan
kegagalan, dan instalasi hanya dipublikasikan setelah verifikasi serta durabilitas
berhasil. Batasan ini mengurangi pekerjaan serial tanpa mengubah admisi cadangan,
status aktif, atau rollback.

Pada build repositori Omnitron yang mengandung `1ffcb13c`, `local-stage`
mengembalikan tanda terima instalasi segera setelah runtime yang disegel terinstal.
`local-sync` mengembalikan rencana yang disiapkan untuk ditinjau. Proses terpisah
mengambil kembali direktori build sementara. Pertahankan `OMNITRON_DEV_CACHE` yang
sama saat memeriksa pembersihan.

Jalankan `pnpm exec xec update local-cleanup --status` untuk melihat setiap
workspace yang terdaftar, upaya penghapusan terakhirnya, dan error apa pun. Setelah
terjadi interupsi, jalankan `pnpm exec xec update local-cleanup` untuk melanjutkan.
Worker memeriksa identitas direktori dan kunci build sebelum penghapusan.
Runtime yang terinstal dan tanda terima pembaruan tetap tersedia selama pembersihan
berlangsung.

Persiapan bersifat baca-saja terhadap pekerjaan yang sedang berjalan. Rencananya
menyebutkan secara tepat upaya pencadangan milik lokal yang dapat dibatalkan oleh
penerapan pembaruan. Pemulihan, hasil yang tidak diketahui, dan operasi tanpa
kepemilikan lokal yang terkonfirmasi tetap memblokir admisi; hal-hal tersebut
tidak pernah dianggap sebagai pembatalan yang berhasil.

Kesehatan aplikasi yang disiapkan tetap menjadi batas bawah penerimaan hingga
verifikasi akhir. Pada `apply`, kesehatan yang lebih buruk ditolak sebelum admisi
atau perubahan proses; rencana yang telah ditinjau tidak digantikan dengan garis
dasar yang lebih lemah. Peningkatan saja mempertahankan digest. Perubahan lain,
termasuk generasi aplikasi, konfigurasi, peran, dan infrastruktur, tetap
memerlukan pemeriksaan yang ada. Hal ini tidak membuat rotasi worker menjadi
kompatibel dengan rencana sebelumnya. Lihat
[batasan implementasi dan aktivasi](./backend-handoff.md#choose-the-update-mechanism).

Snapshot restart privat mempertahankan digest integritas penuhnya. Membandingkan
niat restart-nya hanya mengecualikan stempel waktu `loadedAt` proyek, sehingga
memuat ulang definisi yang identik tidak membatalkan rencana. Konfigurasi, urutan
peluncuran, environment, pilihan rilis, serta identitas pemilik/inventaris tetap
terikat.

Penerimaan akhir mengamati peran, aplikasi, kesehatan, pemantauan sumber, definisi
peluncuran yang dipertahankan, Console, dan kontainer native di bawah satu batas
waktu 15 menit. Pengamatan startup atau kesiapan yang secara eksplisit tertunda
dapat diselesaikan dalam anggaran waktu tersebut. Niat yang berubah atau
kepemilikan asing langsung ditolak. Pembacaan yang hilang atau pengamatan yang
kedaluwarsa mencatat `recovery-required` tanpa secara otomatis menghentikan
kandidat yang mungkin sehat. Periksa tanda terima dan rekonsiliasi status layanan
yang lengkap, atau minta pemulihan; tidak satu pun operasi tersebut yang
mengulang startup yang tidak pasti.

CLI yang dibangun dengan `af43c7e3` melaporkan anggaran waktu yang kedaluwarsa di
`details.timeoutMs`. Ketika sebuah subsistem memberikan pengamatan yang tertunda,
`details.lastObservation` mengidentifikasi tahapan, alasan, dan PID apa pun yang
dilaporkan. Alasan yang sama muncul di `receipt.error` saat Anda memeriksa
pembaruan secara offline. Pengamatan `console` dapat mengidentifikasi publikasi
Console yang tertunda. Pengamatan `applications` dapat menyebutkan nama aplikasi
yang menunggu generasi proses baru.

Menerapkan digest yang telah ditinjau pertama-tama mencatat `draining`. Pada build
yang mengandung `d52ccdde`, rencana dengan `consolePublication` mengalokasikan
kontainer nginx baru saat Console dan aplikasi saat ini sedang melayani. ID
native, port, konfigurasi, dan build yang dipasang harus sesuai dengan rencana.
Tanda terima mencatat kapan alokasi dimulai dan selesai di `consoleAllocation.target`.
Begitu Console lama melepaskan alamatnya, pengontrol memulai kontainer yang sama
tersebut dan membaca stempel build-nya melalui HTTP. Balasan Docker yang hilang
direkonsiliasi terhadap ID yang tercatat.

Pada instans macOS yang menjalankan `d52ccdde`, launchd dapat selesai
menghentikan layanan sementara kontainer nginx aslinya masih memiliki nama dan
port Console. Dalam kasus tersebut, pembaruan melaporkan
`The canonical Console belongs to another allocation` dan menahan startup aplikasi.
Error yang sama dapat memblokir pemulihan pada build ini. Periksa ID asli di
`plan.consolePublication.containerId`, tanda terima alokasi, dan build yang
dilayani melalui HTTP sebelum menjadwalkan pemulihan yang dibantu operator.
Pertahankan kontainer yang ada dan konfigurasinya sampai identitas yang melayani
telah dipastikan.

Koordinator yang dibangun dengan `d1068168` memverifikasi kontainer mana yang
memegang nama publik setelah shutdown yang disupervisi. Koordinator melepaskan
pendahulu yang telah ditinjau berdasarkan ID Docker lengkapnya sebelum memulai
pengontrol terpilih. Jika Docker kehilangan balasan, pemulihan mengamati ID
tersebut menggunakan tanda terima penghentian yang sama. Kontainer berbeda pada
nama publik akan memblokir operasi. Memeriksa ulang alokasi yang siap akan
mempertahankan waktu pertama kali alokasi tersebut menjadi siap.

Saat admisi, pengontrol menjeda pencadangan baru dan dapat membatalkan upaya yang
belum selesai yang tercantum dalam rencana. Upaya yang sudah selesai diamati tanpa
memutarnya ulang. Pengontrol kemudian memerlukan sertifikat pemulihan yang baru
dan niat restart yang tidak berubah sebelum menghentikan proses apa pun. Upaya
pencadangan baru atau revisi aktif yang berubah memerlukan tinjauan baru. Pengontrol
yang melayani mengiklankan `runtimeRestartAdmissionProtocol: 1` untuk kontrak admisi ini.

Jeda ini tetap bertahan melewati penggantian backend: pengontrol baru membaca tanda
terima pembaruan native yang sama sebelum memulihkan jadwal dan menerima efek
pencadangan. Jadwal yang tersimpan dilanjutkan setelah `accepted`, `rolled-back`,
atau `aborted` disimpan secara persisten, meskipun respons CLI hilang. Selama
ditahan, satu pengamat terlingkup memeriksa ulang tanda terima setelah satu detik.
Pengamat tersebut tidak pernah menghapus klaim pencadangan yang tidak diketahui
atau menulis ulang jadwal operator. `omnitron backup schedules` melaporkan jeda
tersebut; bidang JSON `admission`-nya menyertakan digest/fase pembaruan atau
alasan `unconfirmed` jika buktinya hilang atau tidak valid.

Jika admisi gagal sebelum shutdown, pembaruan melepaskan jedanya sendiri dan
mencatat `aborted`; aplikasi terus berjalan tanpa restart rollback. Konfirmasi
pelepasan yang hilang meninggalkan `draining` dalam tanda terima. Memulihkan fase
tersebut hanya melepaskan admisi rencana yang sama, tanpa menghentikan atau
memulihkan aplikasi. `omnitron backend status` terus melaporkan semua aktivitas
dan pemblokir pemulihan.

Backend rollback juga harus mendukung boot stack yang ditinjau, kecuali setiap
stack sudah memiliki tinjauan pelestarian infrastruktur tersimpan yang persis sama.
Menginstal kandidat baru tidak menambahkan kemampuan ini ke runtime sebelumnya.
Untuk instalasi yang lebih lama, periksa terlebih dahulu transisi khusus backend
dengan `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Setelah transisi tersebut ditinjau dan diaktifkan, siapkan `local-sync` kembali.
Langkah khusus backend mempertahankan pemilik dan aplikasi; rencana lokal
berikutnya mencakup restart mereka dan mempertahankan backend yang telah
diperbarui untuk rollback pemilik.
Lihat [serah terima backend](./backend-handoff.md) untuk cakupan dan kontrak pemulihannya.

Pemverifikasi terprogram mengimpor `verifyRuntimeArtifact`, `inspectRuntimeArtifact`,
`sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest`, atau
`runtimeDigestRecord` dari `@omnitron-dev/omnitron/runtime-artifact`.
`inspectRuntimeArtifact` mengembalikan pemeriksaan `assertUnchanged()` untuk
snapshot sistem berkas yang terverifikasi (`RuntimeArtifact`). Snapshot yang
berubah akan membatalkan bukti; hal ini bukanlah otorisasi tahan lama untuk
mengeksekusi atau mengaktifkan.

## Lacak deployment {#trace-a-deployment}

Buka **Projects → Deployments** lalu pilih stack target. Cocokkan ID rilis dan penerima dengan operasi yang sedang Anda ikuti. Transfer yang selesai hanya mengonfirmasi pengiriman. Periksa peluncuran dan kesehatan setiap generasi sebelum menutup jendela.

| Tahap | Perintah dan bukti |
| --- | --- |
| Build | `omnitron release plan-build <project> <stack>` menulis definisi Pipeline untuk penerbit yang dipilih serta commit proyek dan framework yang disematkan. Tinjau file keluarannya sebelum menyimpan. |
| Inspeksi | `omnitron pipeline show <id>` membaca definisi yang tersimpan, termasuk nilai environment. Jaga kerahasiaan keluarannya. Gunakan `omnitron pipeline status <runId>` untuk suatu eksekusi. |
| Verifikasi salinan pemulihan | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` memverifikasi salinan PostgreSQL dan MinIO yang dihentikan pada node yang terdaftar. |
| Simulasikan migrasi | `omnitron stack prepare-rehearsal <project> <stack> <release>` menggunakan eksekusi verifikasi fisik. Lalu `omnitron stack rehearse-migrations <project> <stack> <release>` menjalankan registri aplikasi yang telah ditinjau pada salinan privat tersebut. |
| Uji pengembalian setelah penulisan | `omnitron stack plan-recovery <project> <stack> <release>` menghasilkan definisi yang terikat pada rilis pengembalian, commit probe, dan node QA. Langkah QA-nya menjalankan `omnitron pipeline qualify-recovery` dengan pemverifikasi dan input yang disematkan. |
| Periksa admisi | `omnitron stack check-release <project> <stack> <release>` melaporkan apakah target menerima rilis ini. Tinjau pemblokirnya sebelum menghentikan apa pun. |

### Pulihkan balasan yang hilang {#recover-a-lost-reply}

Pertama-tama, periksa eksekusi awal dengan `omnitron pipeline reconcile <runId>`. Rekonsiliasi membaca tanda terima. Balasan yang hilang saja tidak dapat memberi tahu Anda apakah penerima sudah bertindak.

- Untuk rilis yang dipilih, **konfirmasikan generasi yang berjalan** dengan `omnitron stack confirm-start <project> <stack>`. Sertakan `--release` awal, digest `--manifest`, dan `--node-id`. Ini memeriksa aplikasi yang sedang berjalan tanpa meluncurkan salinan lain.
- Untuk penghentian penuh, **konfirmasikan operasi awal** dengan `omnitron stack confirm-stop <project> <stack>`. Cocokkan `--operation`, `--source-node`, dan `--source-host` dengan penghentian yang telah ditinjau.
- Untuk pembaruan lokal yang terputus, `omnitron runtime update resume-apps <digest> <project> <stack>` menampilkan pratinjau aplikasi yang dilewati setelah prasyarat gagal. Verifikasi daftar yang diusulkan sebelum menyertakan `--review`.

### Periksa instalasi yang terputus {#inspect-an-interrupted-installation}

Untuk tahap pasif yang terputus, gunakan `omnitron fleet rollout inspect-stage-fence <node>` dengan inspektur yang berkualifikasi. Perintah administrator Linux yang sesuai adalah `omnitron service inspect-stage-fence`. Simpan hasil observasi dan verifikasi bukti host serta reboot sebelum menggunakan `omnitron fleet rollout recover-stage-fence` atau padanan lokalnya `omnitron service recover-stage-fence`.

`omnitron service recover-installation` meninjau installer yang mati beserta lease-nya. Pensiunkan hanya lease yang telah ditinjau pada instans yang terdaftar. Langkah internal `omnitron fleet retain-bundles` merupakan bagian dari alur kerja terkelola. Simpan tanda terimanya bersama eksekusi tersebut.

## Siklus hidup daemon {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Memulai daemon di latar belakang. Secara otomatis mendeteksi
`omnitron.config.ts` di direktori kerja saat ini atau direktori
induk mana pun.

| Opsi                         | Efek                                                              |
| ---------------------------- | ----------------------------------------------------------------- |
| `-c, --config <path>`        | Path eksplisit ke `omnitron.config.ts`                            |
| `-p, --project <name>`       | Nama proyek awal (default: deteksi otomatis dari CWD)             |
| `-f, --foreground`           | Jalankan daemon terpasang ke terminal atau supervisor             |
| `--no-infra`                 | Lewati penyediaan infrastruktur Docker                            |
| `--no-watch`                 | Nonaktifkan pemantauan file di seluruh daemon                     |
| `--master`                   | Pengoperasian pertama: konfigurasikan sebagai master dalam klaster |
| `--slave [host:port]`        | Pengoperasian pertama: konfigurasikan sebagai slave; alamat master opsional |
| `--webapp` / `--no-webapp`   | Alihkan pengaktifan otomatis UI console                           |

Pengaktifan foreground mengembalikan kendali ke siklus hidup daemon, bukan ke handler keluar CLI. Proses terus melayani RPC setelah inisialisasi; Titan menangani penghentiannya. Jika daemon sudah berjalan, pemanggilan `up --foreground` lainnya melaporkan status tersebut dan langsung kembali tanpa memulai pengontrol kedua.

### `omnitron down` {#omnitron-down}

Menghentikan daemon — menghentikan secara halus setiap proyek terkelola, stack, dan
kontainer infrastruktur yang dimiliki oleh instalasi mandiri ini. Mendukung flag global
`--json` dan keluar dengan kode bukan nol jika penghentian gagal atau daemon tidak dapat dijangkau.

### `omnitron release preflight` {#omnitron-release-preflight}

Memeriksa ketersediaan build-tool, kapasitas builder yang terkonfigurasi, pekerjaan yang aktif
dan yang antre, serta dukungan untuk publikasi shared-store. Mendukung `--json` untuk gerbang CI atau
pipeline.

### `omnitron release builds [project]` {#omnitron-release-builds}

Mencantumkan pekerjaan build pengontrol, secara opsional dibatasi pada satu `[project]` terdaftar.
Mendukung `--json` untuk klien agen atau CI.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Membaca satu pekerjaan build berdasarkan ID, termasuk gerbang, progres, dan kesalahan terakhirnya.
Berikan `--follow` untuk mengamati transisi fase hingga pekerjaan selesai; mendukung
`--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Membatalkan satu pekerjaan build yang antre atau sedang berjalan berdasarkan ID tanpa mengganggu slot yang dipegang oleh
proyek lain. Mendukung `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Membaca keputusan admisi deployment untuk stack lokal atau jarak jauh menggunakan
metode read-only yang sama seperti dialog deployment Console. Mendukung `--json` dan
keluar dengan kode bukan nol jika ditolak.

| Opsi | Efek |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: tinjau mulai ulang aplikasi pada pemilik yang sama dan kontainer yang dipertahankan |
| `--prepared <digest>` | Periksa ulang sumber pengganti yang disiapkan secara persis |
| `--recovery-release <id>` | Tinjau rilis pengembalian yang berkualifikasi untuk penulisan pada skema yang telah dimigrasi |
| `--recovery-run <uuid>` | ID eksekusi kualifikasi native untuk rilis pengembalian |
| `--recovery-probe <commit>` | Commit Git lengkap dari probe pemulihan aplikasi yang berkualifikasi |
| `--first-write` | Periksa aplikasi yang disupervisi dan admisi penulisan pertama untuk migrasi aditif |
| `--verify-run <uuid>` | Baca ulang salinan fisik tertutup native selama inspeksi penulisan pertama |

### `omnitron ping` {#omnitron-ping}

Memeriksa apakah daemon merespons pada soketnya. Kode keluar `0` berarti dapat dijangkau;
bukan nol berarti daemon mati atau tidak dapat dijangkau. Mendukung `--json`.

### `omnitron kill` {#omnitron-kill}

Menghentikan paksa proses daemon lokal ketika `omnitron down` tidak merespons. Tidak
melakukan pengurasan aplikasi secara halus; periksa proses yang berjalan dan tanda terima
pemilik setelahnya.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Mendaftarkan proses platform ke sistem operasi. Dalam mode residen,
pemilik menjaga aplikasi tetap berjalan sementara guardian independen mensupervisi
backend. Dalam mode terkopel, daemon juga memiliki proses aplikasi, sehingga
kegagalannya dapat mengganggu aplikasi tersebut. Supervisi OS dan supervisi aplikasi memiliki
tanggung jawab yang terpisah.

| Perintah | Efek |
| ------- | ------ |
| `omnitron service install` | Daftarkan supervisi OS; mode residen memerlukan backend dan pemilik yang dihentikan |
| `omnitron service install --prepare` | Siapkan definisi layanan pemilik/backend independen tanpa menghentikan proses |
| `omnitron service install --prepare --owner-runtime <sha256>` | Siapkan versi pemilik yang terinstal secara terpisah dari guardian/backend yang dipilih |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Akun layanan Linux khusus menerbitkan catatan supervisi yang telah diperiksa dan mempertahankan pendahulunya. |
| `omnitron service system-pair <action>` | Administrator host meninjau, menginstal, atau memulai pasangan systemd khusus. Penginstalan dan pengaktifan memerlukan tinjauan yang persis sama. |
| `omnitron service uninstall` | Hentikan daemon yang disupervisi dan hapus layanannya |
| `omnitron service status` | Apakah OS sedang mensupervisi, dan apa yang dilaporkannya |

Persiapan secara default mengarahkan kedua peran ke runtime tersegel yang dipilih. `--owner-runtime`
memilih pemilik lain yang sudah terinstal dan terverifikasi berdasarkan SHA-256 lengkapnya. Executable native
dan kapabilitas yang dideklarasikannya harus memenuhi persyaratan backend yang dipilih. Lakukan instalasi
dengan hash pemilik, hash backend yang dipilih, dan cakupan layanan yang sama setelah penghentian
yang telah ditinjau. Ulangi `service install --prepare` saat dihentikan untuk meninjau peran terinstal
yang berbeda. Rencana yang disimpan harus tetap milik instans, direktori eksekusi, cakupan, dan layanan native
yang sama; environment privatnya yang telah divalidasi dipertahankan secara persis, termasuk rahasia yang tidak
ada di shell saat ini. Catatan tersimpan yang tidak valid akan menolak persiapan. Instalasi mempertahankan pencocokan
peran yang ketat di bawah kunci operasi runtime dan memerlukan proses yang dihentikan serta layanan native yang tenang;
PID yang hilang saja tidak cukup. Instalasi tidak menghentikan layanan, memilih cadangan, atau memutakhirkan
kapabilitas pemilik lama secara otomatis. Pembaruan khusus backend menggunakan `backend upgrade` dan mempertahankan
pemilik saat ini.

| Platform | Yang ditulis |
| -------- | ------------ |
| macOS | LaunchAgent di `~/Library/LaunchAgents/dev.omnitron.daemon.plist` |
| Linux | unit pengguna systemd di `~/.config/systemd/user/omnitron-daemon.service` |

**Mulai ulang hanya terjadi saat crash**, sehingga `up` dan `down` tetap memiliki arti yang
sama seperti sebelumnya. Perintah `omnitron down` yang halus keluar dengan kode 0 dan tetap berhenti;
crash atau `SIGKILL` keluar secara tidak normal dan dijalankan ulang secara otomatis
(`KeepAlive={SuccessfulExit:false}` pada launchd, `Restart=on-failure`
pada systemd). Menginstal layanan tidak menghilangkan fungsi `down` dari
Anda.

Dalam mode terkopel, supervisor menjalankan `daemon-entry.js` yang sama dengan yang di-fork oleh `omnitron up`
— satu jalur kode daemon dengan dua peluncur — dan entry point tersebut
memegang penjaga PID instans tunggal, sehingga keduanya tidak akan pernah bisa melakukan bind
secara bersamaan.

## SDK Pengembangan {#development-sdk}

Mulai Omnitron 0.4.9, memulai atau memulai ulang aplikasi sumber akan menyegarkan konteks esbuild yang ada sebelum peluncuran. Instalasi paket yang telah diperbaiki akan di-resolve ulang meskipun file sumber aplikasi tidak berubah. CLI dan RPC hanya melaporkan keberhasilan untuk aplikasi yang terkonfirmasi online; periksa peluncuran yang gagal atau sedang berlangsung sebelum mencoba lagi.

| Perintah | Hasil |
| --- | --- |
| `omnitron sdk init` | Menyiapkan hook pnpm ruang kerja konsumen dan lockfile distribusi |
| `omnitron sdk dev [checkout]` | Memilih SDK lokal dan memantaunya; `--stack <name>` mengaktifkan penyegaran aplikasi lokal yang dipantau |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Membangun SDK, menjalankan pohon kerja lokal yang terhenti pada infrastruktur yang telah ditinjau, dan terus memantaunya. Tambahkan `--no-watch` untuk satu kali eksekusi. |
| `omnitron sdk status [--stack <name>]` | Memverifikasi impor dan menampilkan sumber aktif. Untuk sebuah stack, membandingkan output SDK serta generasi owner saat ini dengan tanda terima penyegaran yang tercatat. Mendukung `--json` global. |
| `omnitron sdk prepare [checkout] --check` | Mengetahui apakah pilihan pengembangan berikutnya memerlukan snapshot pemulihan. Hilangkan `--check` untuk mempertahankannya saat konsumen sedang melayani. |
| `omnitron sdk reconcile --stack <name> --check` | Memeriksa peluncuran SDK yang tercatat terhadap owner. Hilangkan `--check` untuk mengonfirmasi peluncuran yang telah diakui. |
| `omnitron sdk adopt --stack <name> --check` | Dengan konsumen dalam kondisi berhenti, meninjau file saat ini. `--review <digest>` menerima status yang telah ditinjau dan menyimpan percobaan sebelumnya yang tidak pasti dalam riwayat. |
| `omnitron sdk registry` | Memulihkan instalasi registri yang dibekukan |
| `omnitron sdk vendored` | Memulihkan arsip SDK yang di-commit dan memverifikasi integritas lockfile, file terinstal, serta paket transitifnya |
| `omnitron sdk recover [--stack <name>]` | Memulihkan byte SDK dan binding dependensi yang dipertahankan tanpa membangun ulang atau menginstal |

Setiap perintah menerima `--project-dir <path>`. Pilihan pengembang bersifat lokal pada mesin. Watcher berjalan di latar depan `sdk dev`; menyimpan pilihan tidak membuat watcher latar belakang. Biarkan perintah tersebut tetap berjalan atau lanjutkan kembali setelah keluar.

`recover` memerlukan transisi yang dipertahankan dengan kepemilikan file yang terverifikasi dan aplikasi sumber yang dihentikan. Dengan `--stack`, perintah ini juga memeriksa stack lokal yang disebutkan. Perintah ini menolak menimpa suntingan yang tidak terkait atau output yang kepemilikannya tidak tercatat sebelum build atau instalasi yang terinterupsi. Pemulihan mengembalikan byte dan binding; proses ini tidak memulai ulang aplikasi atau mensertifikasi kesiapannya. Periksa `sdk status` dan status stack yang telah ditinjau sebelum melanjutkan pekerjaan.

Mulai Omnitron 0.4.9, `sdk status` juga memverifikasi input build Turbo saat ini, produsen Node native, dan digest output. Perintah ini hanya melaporkan build terkini jika semuanya cocok dengan checkpoint build yang tersimpan. Sumber atau dependensi yang berubah, build yang tidak lengkap, atau checkpoint yang lebih lama mengharuskan `sdk dev` untuk membangun ulang; inspeksi tidak pernah menginstal, membangun, atau memulai ulang aplikasi.

Pemantauan SDK menggunakan Xec Loader untuk observasi sistem file. Mulai Omnitron 0.4.9, direktori yang dipantau dan file bersama mengikuti grafik tugas Turbo; input Turbo menentukan apakah suatu perubahan memerlukan build. Deklarasikan input build di Turbo, termasuk generator dan konfigurasi bersama. Root pemantauan yang tidak didukung atau tidak terbatas akan menghasilkan error eksplisit. Penyimpanan atomik dideteksi, perubahan digabungkan, dan suntingan yang dilakukan selama build diproses setelahnya. Output yang dihasilkan dan dependensi yang terinstal tidak memicu loop build ulang. Pembatalan menutup watcher dan menunggu build yang aktif selesai.
Lihat [pengembangan SDK lokal dan deployment registri](./releases.md#local-sdk-development-and-registry-deployments).

## Manajemen proyek {#project-management}

Sebuah *proyek* adalah satu repositori dengan banyak stack bernama. Daftarkan repositori sekali saja; konfigurasi subdirektori menyumbangkan stack ke owner tersebut. Lihat [proyek dan stack](./projects.md) untuk komposisi dan konsolidasi yang aman.

| Perintah | Efek |
| ------- | ------ |
| `omnitron project add <name> <path>` | Mendaftarkan repositori sekali |
| `omnitron project configuration list <project>` | Menampilkan daftar sumber konfigurasi yang dimiliki |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Mengimpor setiap stack sumber; `--registration` opsional mempertahankan namespace yang lebih lama |
| `omnitron project configuration detach <project> <name>` | Memulihkan sumber yang diimpor sebagai registrasi mandiri tanpa memulai ulang aplikasi |
| `omnitron project topology` (proyek opsional, `--stack <name>`) | Dependensi yang dikonfigurasi dan peringatan cakupan; mendukung `--json` global |
| `omnitron project list` (alias `proj list`) | Menampilkan daftar proyek yang terdaftar |
| `omnitron project remove <name>` | Membatalkan pendaftaran (tidak menghapus file) |
| `omnitron project scan` | Memindai bootstrap aplikasi dan melaporkan kebutuhan infrastrukturnya |

Alias: `omnitron proj` bekerja sama seperti `omnitron project`.

## Manajemen stack {#stack-management}

*Stack* adalah lingkungan bernama dalam sebuah proyek (nilai umum: `dev`, `staging`, `prod`). Stack membatasi cakupan deployment dan infrastruktur ke sebagian aplikasi proyek.

| Perintah | Efek |
| ------- | ------ |
| `omnitron stack list [-p project]` (alias `stacks list`) | Semua stack di seluruh proyek (filter dengan `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Buat stack baru (`-t, --type local\|remote\|cluster`, default `local`; `-a, --apps` nama dipisahkan koma atau `all`, default `all`) |
| `omnitron stack delete <project> <stack>` | Hapus stack |
| `omnitron stack status <project> <stack>` | Status per aplikasi di dalam stack |
| `omnitron stack progress <project> [stack]` | Observasi transfer jarak jauh terbaru per stack, node, dan aplikasi, termasuk ID operasi dan ID rilisnya jika ada |
| `omnitron stack diagnose <project> <stack>` | Pemeriksaan prasyarat baca-saja dan perubahan terencana sebelum dijalankan |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | Pratinjau atau konfirmasi administrator atas [observasi kontainer yang dipertahankan](#revalidate-local). Membiarkan aplikasi tetap berhenti atau berjalan seperti kondisi semula. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--review <digest>]` | Pratinjau atau konfirmasi administrator atas [muat ulang modul Lua gateway lokal](#reload-local-gateway) pada stack working-tree lokal yang sedang berjalan dengan kontainer yang dipertahankan. |
| `omnitron stack prepare-release <project> <stack> <release>` | Ambil rilis yang belum ada dari penyimpanan terkonfigurasi, periksa penerimaan target, dan siapkan arsip pada stack lokal |
| `omnitron stack start <project> <stack> [--release <id>]` | Jalankan stack. Rilis yang ditentukan secara eksplisit menjadi pilihan lokal yang persisten. Proses start berikutnya menggunakannya kembali. |
| `omnitron stack start <project> <stack> --working-tree` | Jalankan stack lokal yang berhenti dari sumber terdaftarnya dan hapus pilihan rilisnya. Stack khusus rilis menolak opsi ini. |
| `omnitron stack resume <project> <stack>` | Lanjutkan rilis yang dipertahankan pada node dalam penghentian cluster yang terkonfirmasi. Hasil parsial dan belum terkonfirmasi keluar dengan kode bukan nol. Periksa setiap node pada output `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--dry-run] [--review <digest>]` | Periksa setiap target dengan `--dry-run`. Perilaku default menghentikan aplikasi dan kontainer, sambil mempertahankan volume. Tambahkan `--keep-infrastructure` untuk menghentikan aplikasi sambil mempertahankan kontainer dan kepemilikan. Gunakan mode dan digest yang sama untuk eksekusi. |
| `omnitron stack runtime <project> <stack>` | Tampilkan detail runtime (kontainer, port) |

Penghentian pemeliharaan khusus aplikasi juga menonaktifkan pemulihan otomatis aplikasi dan mempertahankan rilis yang dipilih. Mulai ulang backend atau owner tidak akan menjalankannya kembali; gunakan `stack start` secara eksplisit. Kedua mode penghentian berbagi izin, peninjauan, pagar eksekusi, dan tanda terima per node yang sama. Node jarak jauh lama yang tidak dapat mengonfirmasi retensi akan memblokir persiapan alih-alih menerima fallback yang destruktif. Lihat [penghentian stack terkonfirmasi](./projects.md#confirmed-stack-stops).

### Setelah mulai ulang Docker lokal {#revalidate-local}

Jika kontainer yang sama kembali sehat tetapi generasi yang diamatinya berubah, administrator dapat meninjau bukti pada backend yang sedang berjalan. Hal ini memerlukan stack lokal terdaftar yang memiliki infrastrukturnya sendiri, alokasi yang dipertahankan, dan persetujuan start preservasi yang sudah ada.

```bash
omnitron --json stack revalidate sample dev
```

Bandingkan proyek, stack, ID kontainer, dan perubahan pada pratinjau. Periksa `data.launch` sebelum memutuskan untuk mengonfirmasi.

| Apa yang berubah? | `data.launch` | Efek konfirmasi |
| --- | --- | --- |
| Persetujuan masih cocok | `unchanged` | Persetujuan peluncuran yang tersimpan tetap berlaku. |
| Hanya observasi native yang berbeda | `renew` | Omnitron memperbarui persetujuan menggunakan observasi tersebut. |
| Peluncuran sebelumnya tidak dapat direproduksi dari bukti baru | `separate-review-required` | Pemantauan menerima observasi baru. Peluncuran tersimpan tetap tidak berubah. |

Jika proses start memerlukan peninjauan tersendiri, periksa dengan `omnitron stack start sample dev --infrastructure preserve --dry-run`.

Untuk mengonfirmasi, berikan nilai `data.digest` yang persis sama ke `omnitron stack revalidate sample dev --review <digest>`. Perintah ini memeriksa kontainer sekali lagi. Kontainer pengganti atau perubahan owner, konfigurasi, maupun binding ingress akan memblokir konfirmasi. Tidak satu pun dari kedua langkah ini yang menjalankan aplikasi, menyediakan kontainer, memilih rilis, atau menjalankan migrasi.

### Muat ulang modul Lua gateway lokal {#reload-local-gateway}

Pada stack working-tree lokal yang sedang berjalan dan dimiliki secara independen dengan kontainer gateway yang dipertahankan, administrator dapat meninjau dan memuat ulang satu file `lua/*.lua` yang sudah ada (mode `0644`) yang berubah di antara dua commit Git 40-karakter yang berbeda tanpa menghentikan aplikasi atau mengganti kontainer.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

Pratinjau membaca kedua commit dari objek Git lokal, memverifikasi bahwa HEAD, indeks Git, dan file terpasang yang aktif cocok dengan `--to`, memvalidasi empat mount gateway baca-saja (`nginx.conf`, `docker-entrypoint.sh`, `maintenance.html`, `lua`), dan mengembalikan `operation: "reload"` (atau `"adopt"` ketika muat ulang yang sebelumnya terkonfirmasi hanya menunggu rekonsiliasi monitor) bersama dengan `digest` SHA-256 64-karakter. Konfirmasi dengan `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Muat ulang menguji konfigurasi OpenResty, mencatat tanda terima niat privat di bawah `~/.omnitron/gateway-reloads/<container-id>/checkout.json`, mengirimkan satu sinyal `HUP`, menunggu worker pengganti di bawah master yang sama, dan memperbarui persetujuan start yang tersimpan hanya ketika `launch` bernilai `renew`. Jika konfirmasi penerimaan RPC hilang selama proses konfirmasi, CLI keluar dengan kode bukan nol dan `outcome: "unknown"` serta tidak mencoba ulang secara otomatis; periksa stack dan jalankan pratinjau lagi sebelum mengambil tindakan lain.

### Mulai ulang dengan infrastruktur yang dipertahankan {#restart-with-preserved-infrastructure}

Untuk rilis yang dipertahankan, periksa start preservasi sebelum eksekusi:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Setelah penghentian yang telah ditinjau, gunakan digest yang dikembalikan untuk start tersebut secara persis:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Start preservasi memeriksa ulang penerimaan rilis dan bukti infrastruktur native. Proses ini melewati provisioning, penyiapan, migrasi, unggahan statis, dan provisioning lingkungan; ketidakcocokan akan menolak proses start. Perubahan runtime atau jalur terpasang dapat membatalkan validitas digest sebelumnya, sehingga memerlukan peninjauan ulang.

`stack stop --keep-infrastructure` memilih kebijakan preservasi secara persisten. Start biasa atau autostart tidak dapat menggantikannya secara diam-diam dengan rekonsiliasi. Penggunaan `--infrastructure reconcile` secara eksplisit merupakan operasi provisioning, penyiapan, dan migrasi yang ditinjau secara terpisah. Lihat [kepemilikan infrastruktur](./infrastructure.md#infrastructure-ownership) untuk batas tanggung jawabnya.

Sebelum start pertama atau setelah mengubah lingkungan:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Laporan yang sama muncul di bawah **Stacks → Diagnose** di Console. JSON menyertakan `checkedAt`, `durationMs`, `status`, `checks` terstruktur, dan cakupan `deferred` eksplisit. Kode keluar `0` berarti pemeriksaan prasyarat berhasil, kemungkinan dengan rencana pembuatan/pengunduhan; `1` berarti ditemukan pemblokir; `2` berarti bukti tidak lengkap atau permintaan gagal. Pemeriksaan prasyarat yang berhasil tidak menjamin migrasi basis data atau keberhasilan startup aplikasi. Tidak ada provisioning atau migrasi yang dilakukan.

Pemeriksaan Docker lokal mencakup kepemilikan kontainer yang dideklarasikan, perubahan spesifikasi, kesehatan, ketersediaan image dan named-volume, bind mount, serta konflik port host. Pemeriksaan host target jarak jauh tetap dinyatakan belum lengkap secara eksplisit; `infra inspect` dan `node check` menyediakan bukti pelengkap. Konfigurasi proyek adalah konfigurasi yang dimuat oleh daemon; muat ulang setelah mengedit file konfigurasi proyek.

### Pindahkan stack yang berhenti ke node yang ditinjau {#move-a-stopped-stack}

| Perintah | Apa yang ditetapkannya |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Tangkap deklarasi deployment portabel pada mesin build yang memenuhi syarat. |
| `omnitron stack review-host-bindings <project> <stack>` | Baca konfigurasi host publik dan digest unit untuk rilis dan penerima. |
| `omnitron host-config attest <profile>` dan `omnitron host-config receive <ticket>` | Attestasi konfigurasi privat yang terpasang dan otorisasikan instalasi pasif berumur pendek pada penerima Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Pasang konfigurasi host yang telah ditinjau menggunakan tiket penerima. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Periksa subalamat mainnet Monero yang diterbitkan terhadap dompet menggunakan sidik jari bergaram yang dibaca dari input standar. |
| `omnitron stack select-placement <project> <stack>` | Tinjau rilis dan penerima dari stack yang berhenti. Memberikan digest yang dikembalikan ke `--review` akan mencatat penempatan tersebut. |

Keputusan penempatan mengidentifikasi tujuan. Verifikasi kesehatan runtime dan data aplikasi setelah peluncuran. [Siklus hidup rilis](./releases.md)

## Siklus hidup aplikasi {#app-lifecycle}

`omnitron watch` mengontrol observasi sumber untuk satu aplikasi. Gunakan `omnitron watch status <app>` untuk memeriksa pendaftarannya, `omnitron watch suspend <app>` untuk menahannya saat proses berjalan, dan `omnitron watch resume <app> <receipt>` untuk memulihkan pendaftaran tersebut guna menangkap perubahan di masa mendatang.

Perintah-perintah ini menerima argumen `[app]`. Tanpa app, perintah tersebut beroperasi pada **semua** aplikasi terkelola.

`start`, `stop`, dan `restart` menggunakan output teks di versi 0.4.9. Perintah-perintah tersebut menolak `--json` dan `OMNITRON_OUTPUT=json` sebelum memulai tindakan. Gunakan `omnitron list --json` untuk observasi terstruktur atas status aplikasi yang dihasilkan.

| Perintah | Efek |
| ------- | ------ |
| `omnitron start [app]` | Jalankan aplikasi bernama melalui daemon yang sedang berjalan. Start di seluruh armada juga dapat menjalankan daemon yang berhenti. |
| `omnitron stop [app] [-f]` | Hentikan aplikasi yang dipilih. Berikan `--force` untuk meminta penghentian paksa. |
| `omnitron restart [app]` | Hentikan + jalankan |
| `omnitron reload [app]` | Muat ulang aplikasi bersupervisi bernama satu proses anak dalam satu waktu. Aplikasi klasik akan dimulai ulang. Perintah massal saat ini memicu mulai ulang penuh. |

Gunakan nama aplikasi lengkap seperti `omnitron start project/test/api` atau `omnitron stop project/test/api` untuk membatasi permintaan ke satu grup proses. Aplikasi yang sudah ada menggunakan definisi peluncuran terdaftarnya, termasuk setelah pemuatan ulang proyek. Nama pendek yang dipakai bersama oleh dua stack mengharuskan operator memilih nama lengkapnya. Ketika handle terdaftar tidak ada, start dan restart menerima deklarasi dari proyek dan stack yang cocok. Jika start bernama tidak dapat menjangkau daemon, perintah keluar dengan error. Menjalankan daemon dengan `omnitron up` juga dapat menjalankan stack yang terkonfigurasi. Gunakan `omnitron stop all` untuk menjangkau setiap aplikasi terkelola. Operasi ini memerlukan daemon yang responsif. Start dan stop melaporkan kegagalan koneksi dengan kode keluar bukan nol. Di versi 0.4.9, restart dapat mengembalikan kode keluar 0 setelah melaporkan daemon tidak tersedia; konfirmasikan status aplikasi yang diamati alih-alih hanya bergantung pada kode keluar tersebut. Jika koneksi terputus setelah mengirim permintaan, periksa `omnitron list` sebelum mencoba lagi. Gunakan `omnitron down` untuk mematikan daemon secara eksplisit.

`stop` bernama mengontrol grup proses saat ini; perintah ini **tidak** menyimpan pengecualian aplikasi secara persisten dalam stack yang aktif. Start stack atau pemulihan saat boot berikutnya dapat menjalankan aplikasi tersebut kembali. Jangan gunakan tanda terima stop yang berhasil sebagai jaminan bahwa port atau identitas beban kerja tetap tersedia untuk penggantinya. `stack stop` mencatat niat persisten untuk **seluruh stack**; perintah ini bukan pengganti untuk mengecualikan satu aplikasi sementara aplikasi saudaranya tetap aktif. [Kontrak owner bercakupan](./backend-handoff.md#owner-compatibility) menyediakan pagar tingkat rendah, tetapi siklus hidup per aplikasi publik belum mengekspos jaminan tersebut.

## Informasi {#information}

| Perintah | Efek |
| ------- | ------ |
| `omnitron list` (alias `ls`) | Satu baris per aplikasi, lalu satu baris per proses topologi |
| `omnitron status` | Ringkasan seluruh daemon (aplikasi, waktu aktif, pemimpin, infrastruktur) |
| `omnitron config [--json]` | Mencetak konfigurasi ekosistem yang telah diselesaikan |
| `omnitron init [--force]` | Menulis starter di direktori saat ini. Menimpa konfigurasi yang sudah ada memerlukan konfirmasi atau `--force` secara eksplisit. |
| `omnitron init --existing --check` | Pratinjau deklarasi kerangka kerja dan konfigurasi untuk paket atau ruang kerja yang sudah ada. |
| `omnitron init --existing` | Menulis konfigurasi aplikasi dan stack kosong untuk pendaftaran. |

Membatalkan prompt penimpaan dengan Ctrl+C mempertahankan konfigurasi yang ada dan keluar dengan status `130`. Penggantian noninteraktif memerlukan `--force`. Mulai Omnitron 0.4.15, `--automation`, `--database` dan `--service` memilih kapabilitas independen untuk [starter proyek](./projects.md#choose-a-project) baru. Untuk ruang kerja yang sudah ada, ikuti [panduan pendaftaran](./projects.md#bring-an-existing-project).

**Membaca baris anak dari `omnitron list`.** Setiap baris yang menjorok ke dalam adalah
satu entri dari topologi proses aplikasi, dan dua kolomnya menyampaikan
sesuatu yang tidak dapat dinyatakan oleh satu angka saja.

Entri pool — yang mendeklarasikan `instances > 1` — menjalankan beberapa
proses dan baris tersebut mencetak salah satu pid-nya, sehingga baris itu juga mencetak
jumlah worker aktifnya: `transform (worker) ×2`. Ketika jumlah tersebut telah
menyimpang dari apa yang dideklarasikan oleh topologi, baris akan ditampilkan sebagai `×1/2` dengan warna
kuning; `doctor` melaporkan penyimpangan yang sama sebagai temuan.

`RST` menampilkan `-`, bukan `0`, ketika tidak ada yang menghitung ulang start baris tersebut.
Supervisor menyimpan jumlah restart per anak, dan pool bukanlah
anak supervisor, sehingga untuk baris pool jawaban yang jujur adalah bahwa hal itu tidak
dilacak. `0` akan membuat "tidak pernah di-restart" dan "tidak dihitung"
terlihat identik.

`UPTIME` adalah waktu aktif dari proses yang pid-nya dicetak oleh baris tersebut —
bukan milik aplikasinya. Anak yang di-restart satu jam lalu di bawah aplikasi yang
sudah aktif selama seminggu akan terbaca satu jam.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Perintah ini menggunakan kolektor terbatas yang sama seperti Console **System**. Node bernama dikueri melalui mesh terautentikasi. JSON menyertakan target, waktu pengumpulan, kelengkapan, dan snapshot lengkap. Periksa `snapshot.unanswered` untuk kegagalan per kolektor. Kode keluar 1 menunjukkan pembacaan yang tidak tersedia, basi, atau parsial, atau jam host yang terlalu jauh ke depan. JSON tetap memuat setiap pengukuran yang berhasil.

Permulaan stack juga mengekspos hasilnya dalam JSON. `outcome: "confirmed"` mensyaratkan stack berjalan, setiap aplikasi yang dilaporkan online, dan tidak ada infrastruktur atau node yang hilang. Balasan parsial menyertakan resource yang terdampak dan menetapkan kode keluar 1. Batas waktu transport membiarkan hasilnya tidak terkonfirmasi. Periksa stack dan riwayat deployment sebelum mengulangi permintaan.

## Pemantauan {#monitoring}

Mode residen menggunakan layanan pemilik dan guardian backend yang independen. Lihat [penggantian backend](./backend-handoff.md#independent-os-supervision) untuk persiapan, pemulihan crash, cakupan sistem, dan batasan kegagalan pemilik.

### `omnitron logs [app]` {#omnitron-logs-app}

Mengikuti log secara langsung. Kosongkan `[app]` untuk membaca log daemon itu sendiri.

| Opsi | Efek |
| ------ | ------ |
| `-f, --follow` | Mengalirkan entri baru |
| `-n, --lines <N>` | Menampilkan N entri terakhir (default `50`) |
| `-l, --level <lvl>` | Tingkat keparahan minimum untuk `trace`, `debug`, `info`, `warn`, `error` atau `fatal`. Gunakan `unknown` atau level yang ditentukan aplikasi untuk kecocokan persis. |
| `-g, --grep <pattern>` | Menyaring berdasarkan regex pesan |
| `--file` | Membaca dari file log (fallback otomatis saat daemon offline) |
| `--node <name-or-id>` | Membaca catatan yang direplikasi dari satu node jarak jauh terdaftar; tidak pernah fallback ke file lokal |

Gunakan handle aplikasi lengkap untuk diagnostik produksi:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` menyelesaikan nama node atau awalan ID unik melalui registri dan menggunakan
kontrak `OmnitronLogs.streamLogs` yang sama seperti Console. `--node` dan `--file`
bersifat saling eksklusif. Kosongkan `--node` untuk mesin lokal. Output JSON mencatat
sumber dan node; hasil kosong tidak membuktikan bahwa tidak ada permintaan yang terjadi.

### `omnitron monit` {#omnitron-monit}

Dasbor terminal interaktif yang menampilkan status per proses secara langsung, CPU, memori RSS,
dan jumlah restart. Tekan `q` untuk keluar; menolak `--json`.

### `omnitron health [app]` {#omnitron-health-app}

Laporan kesehatan komposit daemon dan aplikasi dari indikator `titan-health`.
Kosongkan `[app]` untuk ringkasan daemon lengkap; mendukung `--json` dan keluar dengan nilai bukan nol
ketika status keseluruhan menurun atau tidak sehat.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Snapshot CPU, memori, latensi, penghitung RPC saat ini, dan konfirmasi penyimpanan metrik
(`storage.status`). Mendukung `--json`.

| Opsi | Efek |
| --- | --- |
| `--local-postgres-waits` | Memeriksa wait agregat dan penghitung tabel menggunakan profil PostgreSQL control-plane lokal |

### `omnitron health-check [app]` {#omnitron-health-check-app}

Memeriksa kesehatan yang dilaporkan aplikasi, kesiapan yang dideklarasikan, dan ketersediaan HTTP/TCP.
Proses yang hidup atau HTTP 200 tidak dapat mengesampingkan pemeriksaan aplikasi yang gagal. Tanpa
nama aplikasi, menyertakan setiap aplikasi lokal dan infrastruktur stack yang dideklarasikan.

Gunakan `omnitron --json health-check [app]` untuk laporan terstruktur yang sama. Baik
mode manusia maupun JSON keluar dengan status 1 ketika ada pemeriksaan yang menurun atau tidak sehat;
output JSON mempertahankan masing-masing pemeriksaan beserta alasannya.

### `omnitron discover` {#omnitron-discover}

Memindai kontainer Docker lokal dan host SSH terdaftar melalui
`OmnitronDiscovery.scanAll` untuk memunculkan proses dan kontainer yang dikelola Omnitron
yang belum dilacak di registri. Berguna saat mengadopsi armada yang sudah ada.

## Penskalaan {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Mengubah ukuran satu pool proses yang dideklarasikan dalam aplikasi bootstrap yang sedang berjalan. Nama
proses wajib diisi; aplikasi klasik dan proses singleton tidak dapat diubah ukurannya.
Jumlahnya harus berupa bilangan bulat aman positif. Pool tetap menerima 1 hingga
`maxInstances` yang dikonfigurasi (ukuran yang dideklarasikan ketika tidak ada maksimum yang dikonfigurasi).
Pool otomatis mempertahankan ukuran awal yang dideklarasikan sebagai minimum dan menggunakan
maksimum yang dikonfigurasi, atau empat kali ukuran awalnya jika dihilangkan.

Ini mengubah keanggotaan runtime hingga restart. Ini tidak menulis ulang konfigurasi
aplikasi; restart memulihkan ukuran yang dideklarasikan, dan penskalaan otomatis tetap
aktif. Hasilnya melaporkan jumlah yang diamati dari pool yang dipilih. Untuk agen,
`omnitron --json scale <app> <count> --process <name>` mengembalikan permintaan,
pengamatan, dan `lifetime: "until-restart"`. Jika permintaan yang dikirimkan mengalami batas waktu atau
hasilnya tidak diketahui, periksa pool tersebut sebelum mencoba ulang.

Pemilik harus mengiklankan `processPoolResize@1`. Pemilik yang lebih lama menolak permintaan
tanpa mengubah aplikasi. Memperbarui hanya backend tidak menambahkan
kapabilitas ini ke pemilik yang sedang berjalan.

## Diagnostik {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Satu lintasan menyeluruh pada seluruh instalasi, melaporkan masalah beserta
bukti yang mengidentifikasinya dan perintah yang memperbaikinya.

Perintah ini membaca basis data secara langsung alih-alih melalui daemon,
karena daemon yang skemanya hilang tetap menjawab RPC
dengan sangat baik.

**Apa yang diperiksa.** Setiap `id` temuan dimulai dengan area
asalnya, sehingga tabel ini adalah daftar yang sama dengan yang digunakan output:

| Area | Apa yang diperiksa |
| ---- | ---------------- |
| `daemon` | Apakah ia menjawab, seberapa cepat, apakah ia baru saja di-restart, apakah ia mengagregasi metrik |
| `app` | Aplikasi terkelola beserta sub-prosesnya, dan port yang mereka klaim dibandingkan dengan port tempat mereka menjawab |
| `disk` | Ruang kosong pada sistem file instans dan kesehatan Linux RAID atau NVMe. [Periksa peringatan penyimpanan](./diagnostics.md#host-storage-health). |
| `infra` | Kontainer infrastruktur, kesehatannya, port yang dipublikasikan, dan kontainer yang terlepas dari stack |
| `db` | Keterjangkauan, tabel yang dibutuhkan daemon, migrasi tertunda, dan tabel yang membengkak alih-alih sekadar besar |
| `build` | Sumber yang lebih baru daripada output build-nya, sumber yang tidak pernah di-build, dan daemon yang lebih lama daripada build yang dijalankannya |
| `webapp` | Apakah console sedang disajikan dan apakah proxy-nya mencapai daemon |
| `logs` | Satu pesan mendominasi error hari itu; pengulangan mendominasi sementara tidak ada satu pesan pun yang mendominasi; baris disimpan dua kali; operasi dicoba ulang tanpa batas |
| `alerts` | Aturan peringatan yang diaktifkan yang ekspresinya tidak akan pernah terpicu |
| `metrics` | Apakah ada pembacaan CPU atau memori yang masuk sama sekali |
| `project` | Konfigurasi setiap proyek terdaftar, dibaca dari file alih-alih dari daemon |
| `auth` | Metode RPC mana yang menjawab tanpa kredensial, dan apakah daemon dapat dijangkau dari luar host ini |
| `doctor` | Pemeriksaan yang gagal karena masalahnya sendiri, sehingga celah tidak pernah sunyi |

| Opsi | Efek |
| ------ | ------ |
| `--json` | Output yang dapat dibaca mesin (lihat di bawah) |

Kode keluar adalah `1` ketika ada temuan yang memiliki tingkat keparahan `error`, sehingga
berfungsi sebagai gerbang CI.

**Apa arti "tidak ada masalah ditemukan".** Pemeriksaan yang tidak dapat berjalan
dilaporkan secara terpisah dari pemeriksaan yang berjalan dan tidak menemukan apa pun:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Basis data yang tidak dapat dijangkau menjatuhkan lima pemeriksaan bersamanya dan
daemon yang tidak menjawab menjatuhkan tujuh pemeriksaan. Tanpa bagian tersebut,
celah yang sunyi dan hasil yang bersih tercetak secara identik, padahal keduanya mengarahkan
operator ke arah yang berlawanan.

Dalam `--json`, pembedaan yang sama berupa dua bidang:

```json
{
  "ok": false,
  "complete": false,
  "worst": "error",
  "findings": [ { "id": "db.unreachable", "severity": "error", "title": "…",
                  "evidence": ["…"], "remedy": "…" } ],
  "skipped":  [ { "id": "logs.*", "reason": "not checked: … — the database stopped answering" } ]
}
```

`ok` berarti "tidak ada yang ditemukan"; `complete` berarti "semuanya sudah
diperiksa". Gerbang yang hanya membaca `ok` tidak dapat membedakan instalasi yang sehat
dari instalasi yang belum diperiksa.

Temuan membawa `id` yang stabil — `db.unreachable`,
`app.port-unreachable`, `infra.detached`, `build.stale-sources`,
`auth.anonymous-surface`, `logs.retry-loop`,
`project.config-unloadable` dan sebagainya. Entri `skipped` menyebutkan
id tempat pemeriksaannya akan dilaporkan, atau `prefix.*` di mana satu pemeriksaan
melaporkan beberapa temuan.

`project.config-unloadable` perlu diketahui sebelum Anda
membutuhkannya: daemon menolak untuk memulai terhadap konfigurasi yang tidak dapat dimuatnya,
alih-alih memulai tanpa aplikasi, sehingga temuan ini adalah apa yang akan disampaikan oleh
`omnitron up` yang gagal di direktori proyek tersebut. Pemeriksaan
ini membaca file alih-alih bertanya kepada daemon, karena
daemon yang memegang konfigurasi yang dimuatnya berjam-jam lalu tidak dapat memberi tahu Anda bahwa
file tersebut telah diedit sejak saat itu.

### `omnitron inspect <app>` {#omnitron-inspect-app}

Diagnostik mendalam untuk sebuah aplikasi — layanan yang diekspos, rincian
memori, permintaan tertunda.

| Opsi | Efek |
| ------ | ------ |
| `--graph` | Merender grafik dependensi DI langsung alih-alih memori/layanan |
| `--format <mermaid|dot|json>` | Format grafik (default `mermaid`) |
| `--focus <token>` | Membatasi grafik ke satu token + penutupannya |
| `--direction <ancestors|descendants|both>` | Arah penutupan (default `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Memanggil metode RPC pada aplikasi terkelola:

```bash
omnitron exec api users findById u_42
```

Argumen diurai sebagai JSON jika terlihat seperti JSON, jika tidak maka sebagai
string.

### `omnitron env <app>` {#omnitron-env-app}

Menampilkan variabel lingkungan yang telah diselesaikan untuk sebuah aplikasi (setelah menggabungkan
penimpaan proyek, stack, dan per-aplikasi) dengan nilai rahasia disamarkan secara default. Mendukung
`--json`.

| Opsi | Efek |
| --- | --- |
| `--reveal` | Menampilkan nilai rahasia dalam teks jelas (khusus `admin`; memanggil `OmnitronDaemon.revealEnv` dan mencatat entri di jejak audit) |

## Daemon jarak jauh {#remote-daemons}

Gunakan [pemeriksaan peran dan proses](#check-a-running-node) yang sama untuk node lokal dan jarak jauh.

| Perintah | Efek |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Mendaftarkan remote (port default `9700`) |
| `omnitron remote remove <alias>` | Membatalkan pendaftaran |
| `omnitron remote list` | Mencantumkan remote yang terdaftar |
| `omnitron remote status <alias>` | Memeriksa peran yang berjalan, pengamatan pemilik, dan proses aplikasi |

## Operasi armada {#fleet-operations}

Agregasi di seluruh semua remote (dan daemon lokal).

| Perintah | Efek |
| ------- | ------ |
| `omnitron fleet status` | Status di seluruh armada |
| `omnitron fleet health` | Kesehatan di seluruh armada |
| `omnitron fleet metrics` | Metrik teragregasi di seluruh armada |

Untuk sistem Linux terdaftar, ikuti [pengiriman dan transisi](./cluster.md#linux-system-delivery).
Untuk aset aplikasi, lihat [staging dan publikasi gateway](./releases.md#prepare-gateway).

## Klaster (pemilihan pemimpin) {#cluster-leader-election}

| Perintah | Efek |
| ------- | ------ |
| `omnitron cluster status` | Otoritas yang terkonfirmasi, alasan, kesegaran lease, epoch, dan operasi yang dibatasi oleh penerima. Mendukung `--json` |
| `omnitron cluster step-down` | Melepaskan lease saat ini sebagai administrator |

Operasi klaster memerlukan `cluster.enabled: true` pada
konfigurasi daemon.

## Rahasia (terenkripsi saat tersimpan) {#secrets-encrypted-at-rest}

| Perintah | Efek |
| ------- | ------ |
| `omnitron secret set <key>` | Menyimpan rahasia menggunakan input terminal tersembunyi atau stdin |
| `omnitron secret set <key> --stdin` | Input stdin eksplisit untuk otomatisasi |
| `omnitron secret get <key>` | Membaca rahasia yang didekripsi |
| `omnitron secret list` | Menampilkan daftar semua kunci (nilai disembunyikan) |
| `omnitron secret delete <key>` | Menghapus rahasia |

Daemon menyimpan amplop terenkripsi di dalam penyimpanan status SQLite miliknya;
`~/.omnitron/secrets.enc` sebelumnya merupakan sumber migrasi lama. Daemon yang sedang berjalan
memegang kendali penulisan ke brankas. Penulisan RPC yang ditolak tidak pernah beralih menjadi pengubahan berkasnya.

Jangan sertakan nilai untuk memasukkannya tanpa gema di terminal, atau berikan dari sumber
yang aman melalui stdin. Input dibatasi hingga 64 KiB; satu LF atau CRLF terakhir akan dihapus.
Input kosong dan sumber posisional/`--stdin` yang berkonflik akan ditolak. Nilai posisional
tetap kompatibel, tetapi mengeluarkan peringatan karena riwayat shell dan argumen
proses dapat mengeksposnya. `secret get` sengaja mencetak nilainya; gunakan
hanya ketika keluaran tersebut memang diinginkan.

Simpan referensi di dalam konfigurasi proyek, misalnya
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Referensi membatasi
aplikasi mana yang menerima nilai tersebut. Jangan menaruh kredensial di berkas sumber,
bundel frontend, atau argumen perintah. Enkripsi saat tersimpan tidak menghilangkan
kebutuhan untuk melindungi kata sandi brankas, cadangan status, dan akun host.

Deployment jarak jauh mengirimkan konfigurasi yang telah diselesaikan dan lingkungan migrasi melalui
saluran stdin SSH milik Xec, alih-alih menyematkan kredensial dalam argumen perintah.
Lease deployment yang ada tetap memagari operasi tersebut. Konfigurasi node
diwujudkan dalam berkas privat (0600) sehingga aplikasi dapat dimulai ulang secara independen
dari pengendali; administrator host tersebut dapat membacanya. Keluaran migrasi
menggunakan redaktor diagnostik umum, tetapi aplikasi tetap harus menghindari mencetak
nilai rahasia itu sendiri. Migrasi yang gagal atau terputus tidak dicoba ulang secara otomatis:
periksa ledger-nya sebelum memutuskan apakah akan menjalankannya lagi.

## Deployment {#deployment}

### Deployment dan rollback stack {#stack-deployment-and-rollback}

Deploy rilis yang telah dibangun dengan `omnitron stack start <project> <stack> --release <id>`.
Kembali ke rilis sebelumnya menggunakan alur kerja yang sama dengan ID sebelumnya yang telah ditinjau.
Admisi, pemeriksaan transfer yang berlaku, dan kesiapan tetap diterapkan. Untuk stack lokal, lihat [Sematkan stack lokal](./releases.md#pin-a-local-stack) untuk persiapan, peralihan terkontrol, dan rollback.

`omnitron deploy app` dan `omnitron rollback` dipertahankan sebagai penolakan: keduanya keluar
dengan status bukan nol tanpa mengubah aplikasi. Jalur per-aplikasi sebelumnya dapat memulai ulang
kode saat ini tetapi tidak dapat memasang versi yang diminta atau memulihkan artefak
sebelumnya. Mutasi RPC yang sesuai juga menolak sebelum perubahan basis data atau proses
dilakukan. Tidak ada rollout bertahap, blue-green, maupun canary yang diimplikasikan oleh penerimaan
label strategi dalam catatan historis.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Membangun artefak aplikasi tanpa mengirim atau memulainya. Untuk membangun rilis
dengan commit sumber, manifes, dan gerbang, gunakan `omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Menampilkan alamat onion layanan tersembunyi Tor untuk setiap kontainer Tor di mesin ini,
atau persempit ke satu `[project]` dan `[stack]`. Mendukung `--json` global.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Infrastruktur {#infrastructure}

Mengelola kontainer infrastruktur (Postgres / Redis / MinIO /
kustom) yang disediakan per `omnitronConfig.infrastructure` aplikasi.

| Perintah | Efek |
| ------- | ------ |
| `omnitron infra up` | Menyediakan dan memulai semua layanan infra |
| `omnitron infra down` | Menghapus kontainer yang dimiliki oleh konfigurasi mandiri saat ini dan mempertahankan volumenya. Opsi `--volumes` lama ditolak. |
| `omnitron infra status [--stack <project>/<stack>]` (alias `infra ps`) | Memeriksa host ini, atau menyelesaikan stack terdaftar dan menampilkan kontainer lokalnya atau observasi per-node jarak jauh. [Membaca inventaris](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Melihat log untuk satu atau semua layanan infra |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Membuka shell PostgreSQL stack lokal atau menjalankan SQL satu kali. Perintah mengembalikan status keluar klien. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Membuka shell Redis stack lokal atau mengeksekusi perintah Redis pada basis data yang dipilih. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Dengan `--stack`, meninjau (`--dry-run`), mengeksekusi (`--review` + `--request-id` setelah menghentikan aplikasi dengan `--keep-infrastructure`), atau memeriksa (`--status`) migrasi melalui pemilik stack terdaftar (`OmnitronProject`). Tanpa `--stack` pada ekosistem mandiri, jalankan skrip `pnpm run migrate` ruang kerja sesuai urutan dependensi. Lihat [Migrasi basis data](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Membuat ulang kontainer yang dimiliki menggunakan volume yang sudah ada. |

Mutasi infrastruktur langsung memerlukan instalasi mandiri. Untuk proyek yang mendeklarasikan stack bernama, gunakan siklus hidup proyek dan stack untuk menyediakan atau menghapus kontainer. Node yang terdaftar memerlukan admisi melalui protokol siklus hidup klaster. Operasi kontainer langsung memverifikasi kepemilikan dan menggunakan ID Docker yang teramati sebelum penghapusan.

## Pipeline (otomatisasi Xec) {#pipelines-xec-automation}

| Perintah | Efek |
| ------- | ------ |
| `omnitron pipeline check <file>` | Memvalidasi definisi JSON dan graf dependensinya secara luring. |
| `omnitron pipeline list` | Menampilkan daftar semua pipeline |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Membuat definisi JSON, atau mengganti revisinya yang telah ditinjau tanpa menimpa suntingan bersamaan |
| `omnitron pipeline run <id> [--params-file <file>]` | Membaca revisi saat ini dan mengirimkannya untuk dieksekusi |
| `omnitron pipeline status <runId> [--json] [--output]` | Memeriksa langkah, percobaan, status, dan secara opsional keluaran yang disimpan |
| `omnitron pipeline cancel <runId>` | Meminta pembatalan dan menunggu eksekusi yang dimiliki |

Semua metode RPC pipeline memerlukan `admin`. Parameter adalah data, bukan substitusi sumber. Eksekusi yang gagal, dibatalkan, dan terputus menghasilkan kode keluar perintah status bukan nol. Lihat [Otomatisasi Xec](./automation.md) untuk definisi, batas, dan perilaku pemulihan.

## Cadangan {#backups}

| Perintah | Efek |
| ------- | ------ |
| `omnitron backup create [database]` | Mencadangkan satu database, atau setiap database stack yang diprovisikan secara lokal jika tanpa argumen |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Mengambil konten objek saat ini dari satu bucket |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Mengambil identitas onion dari satu stack |
| `omnitron backup full` | Mengunjungi database stack, bucket MinIO yang dideklarasikan, kunci Tor, dan state daemon pada host ini |
| `omnitron backup list` | Menampilkan daftar cadangan beserta ID, stack, target, dan bucket-nya |
| `omnitron backup restore <id>` | Memulihkan ke asal yang tercatat |
| `omnitron backup schedule <target> <cron>` | Menjadwalkan satu database, `all` database, atau eksekusi `full` |
| `omnitron backup schedules` | Menampilkan jadwal yang dikonfigurasi, hasil terbarunya, dan eksekusi berikutnya |
| `omnitron backup unschedule <target>` | Menghapus jadwal |

Untuk mengecualikan satu database lokal dari eksekusi `all` atau `full` yang berulang, konfigurasikan
[pengecualian database terjadwal](./configuration.md#scheduled-database-exclusions)
pada daemon yang memiliki jadwalnya. `omnitron backup schedules` mengidentifikasi
database yang hanya tersedia untuk pencadangan manual. Output JSON-nya menyertakan
`scheduledDatabaseExclusions` yang dimuat dan `excludedDatabases` untuk setiap eksekusi. Perintah manual
`omnitron backup create catalog/dev/cache` tetap akan mengambil database yang dipilih.

Gunakan project dan stack secara eksplisit untuk pencadangan sumber daya. Infrastruktur yang dipertahankan
saat writer aplikasi dihentikan tetap dapat dialamatkan. Daemon memverifikasi
kepemilikan kontainer dan menggunakan ID-nya yang tidak dapat diubah. Indeks arsip mencatat
project, stack, dan bucket; pemulihan menolak asal yang tidak tersedia alih-alih
memilih stack lain. Arsip lama tanpa metadata asal memerlukan tepat
satu target lokal yang memenuhi syarat. Arsip objek lama merujuk ke bucket `storage`.

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

Pembuatan dan pemulihan memerlukan administrator. Klien CLI dan Console berbagi
kontrak Netron `OmnitronBackups`; `createArtifactBackup` menerima
`{ project, stack, kind: 'storage-objects', bucket }` atau
`{ project, stack, kind: 'tor-keys' }`.

Eksekusi `full` melaporkan setiap target secara independen, termasuk inventaris bucket yang tidak dideklarasikan
dan kegagalan. Eksekusi ini mencakup sumber daya yang diprovisikan pada daemon penerima;
ia tidak secara otomatis menghubungi daemon jarak jauh. Inventaris bucket MinIO berasal
dari `buckets` yang dideklarasikan stack. Pengambilan artifak eksplisit dapat menyebutkan bucket lain
pada layanan terprovisi yang sama tersebut.

Konten objek mengalir melalui pipeline pencadangan bersama dengan konkurensi terbatas.
Setiap operasi memiliki direktori kredensial privatnya sendiri; kredensial tidak muncul dalam
argumen perintah host. Snapshot diterbitkan hanya setelah transfer dan validasi
arsip selesai. Perubahan inventaris selama penyalinan, nama objek yang tidak didukung, dan nama
yang bertabrakan pada sistem berkas portabel menyebabkan kegagalan eksplisit.

Arsip objek ini mempertahankan byte saat ini, bukan riwayat versi S3, kebijakan,
metadata objek, atau tag. Eksekusi penuh bukan merupakan snapshot atomik lintas layanan.
Hentikan sementara (quiesce) writer ketika konsistensi aplikasi diperlukan. Pemulihan menimpa
kunci yang diarsipkan, membiarkan kunci lain tetap utuh, dan memerlukan bucket yang sudah ada. Jika pemulihan
terinterupsi, rekonsiliasi tujuan terlebih dahulu sebelum menjalankan kembali writer.

Dump database menggunakan berkas staging privat dan satu batas waktu untuk proses lokal,
kompresi, penulisan berkas, dan publikasi. Anggaran transfer database default adalah
30 menit per dump atau pemulihan. Konfigurasikan pada setiap daemon, seperti yang dijelaskan dalam
[kebijakan pencadangan database](./configuration.md#database-backup-policy). Tujuan
dibuat secara eksklusif; berkas yang sudah ada tidak pernah ditimpa. Konten berkas dan
direktori penampungnya disinkronkan sebelum publikasi yang berhasil diakui. Jika publikasi
atau pengindeksan tidak dapat dikonfirmasi, tujuan yang sudah lengkap tetap dipertahankan dan pesan kesalahan
menyebutkan berkas serta ketidakpastian tersebut. Periksa jalur tersebut dan indeks cadangan sebelum
mengulangi operasi.

Catatan `.meta.json` historis dihapus hanya setelah indeks SQLite secara tahan lama (durable)
mengonfirmasi identitas dan metadata yang sama. Kesalahan database, catatan yang berkonflik, atau
penghapusan berkas yang gagal mempertahankan sumbernya untuk percobaan ulang nanti. Ini melindungi indeks;
ini tidak memverifikasi bahwa arsip dapat memulihkan data aplikasinya.

Permintaan yang gagal, pengambilan parsial, dan eksekusi pengambilan kosong mengembalikan status keluar CLI
bukan nol. Pemulihan dan mutasi jadwal memerlukan pengakuan positif.
Perintah baca membedakan data diagnostik yang hilang dari indeks kosong dan tetap
menampilkan stack yang tidak tercakup ketika tidak ada cadangan atau jadwal. Eksekusi terjadwal yang
sebelumnya gagal tetap menjadi peringatan dalam kueri status yang sebenarnya berhasil.

`omnitron backup schedules` melaporkan anggaran transfer database yang efektif di samping
jadwal dan hasil terakhirnya; `--json` mengembalikan data diagnostik yang sama.
Anggaran yang habis adalah operasi yang gagal, bukan cadangan parsial yang berhasil.
Pemulihan PostgreSQL mengabaikan berkas startup `psql` pribadi dan berhenti pada kesalahan SQL
pertama. Baik kesalahan SQL maupun batas waktu (timeout) tidak mengembalikan (roll back) pernyataan yang sudah diterapkan ke
target: pemulihan bukan merupakan satu transaksi tunggal. Biarkan writer tetap berhenti dan
periksa tujuan sebelum memutuskan apakah akan memulihkan lagi atau memulihkan dengan
cara lain.

Klien Docker lokal yang keluar tidak membuktikan bahwa perintah di dalam kontainernya telah
berhenti. Pipeline melaporkan pembersihan yang belum terselesaikan alih-alih mengklaim penghentian.
Anggaran database berlaku untuk setiap dump atau pemulihan PostgreSQL pada daemon ini;
transfer S3 dan arsip Tor memiliki batas terpisah. Penimpaan per-database dan
penghentian exec di dalam kontainer yang terverifikasi belum diimplementasikan.

### Periksa dan rekonsiliasi satu operasi {#backup-operation-recovery}

**Tersedia mulai Omnitron 0.4.13.** Perintah-perintah ini mengekspos kontrak operasi
`OmnitronBackups` yang sudah ada. Perintah ini menggunakan tanda terima (receipt) yang sama dengan pengontrol;
tidak ada registri pekerjaan CLI yang terpisah.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` mencantumkan upaya pencadangan dan pemulihan yang belum selesai. Dengan UUID lengkap, perintah ini
membaca upaya tersebut, termasuk riwayat terminalnya. Pemeriksaan bersifat hanya-baca.
Pembatalan dan rekonsiliasi memerlukan administrator dan revisi persis
yang diperiksa. Revisi yang usang gagal tanpa mengambil revisi yang lebih baru dan
mengulangi tindakan.

`reconcile` mengamati eksekusi yang sama; ia tidak pernah mengulangi dump atau pemulihan.
`cancel` meminta pemilik untuk menghentikan upaya tersebut dan menunggu konfirmasinya yang berbatas waktu.
Rekonsiliasi yang berhasil dapat mengembalikan pencadangan yang **gagal**: itu berarti eksekusinya yang berhenti
telah dikonfirmasi, bukan berarti arsip telah dibuat. Hasil yang belum selesai atau tidak diketahui
mengembalikan kode keluar bukan nol dan `BACKUP_OUTCOME_UNCONFIRMED`, dengan tanda terima lengkap
di dalam error JSON. Upaya yang belum ditinjau mempertahankan klaim sumber dayanya. Kedua perintah tidak mempromosikan
arsip yang tidak lengkap ataupun membuat ID kontainer fiktif ketika pembuatannya tidak diakui.

Pada backend yang dibangun dengan `982499fb`, transfer database yang habis waktunya membawa
kode `BACKUP_DEADLINE_EXCEEDED`. Baca `state`-nya sebelum bertindak. Tanda terima `failed`
mengonfirmasi bahwa eksekusi telah berakhir. Tanda terima `unknown` berarti batas waktu
telah terlewati dan eksekusi masih memerlukan rekonsiliasi. UUID operasi menautkan
tanda terima ke diagnostik daemon dengan fase transfer dan jumlah byte
arsip. Pada build sebelumnya, periksa eksekusi terjadwal yang sesuai atau error daemon
ketika tanda terima hanya melaporkan `BACKUP_FAILED`.

### Tinjau cadangan yang tidak diketahui {#backup-unknown-review}

**Tersedia mulai Omnitron 0.4.13.** Ketika rekonsiliasi eksekutor tidak dapat memastikan
hasil dari pencadangan database, administrator dapat menggunakan `omnitron backup acknowledge`
untuk mengizinkan pencadangan baru tanpa mengklaim bahwa pencadangan lama berhasil, gagal, atau berhenti:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Perintah ini mencatat aktor terautentikasi, alasan, stempel waktu, dan revisi
yang ditinjau dalam tanda terima asli. Statusnya tetap `unknown`; tidak ada
bukti penyelesaian atau arsip tersertifikasi. Arsip yang ada dan berkas staging yang belum terselesaikan
tetap utuh. ID operasi lama tidak dapat berjalan lagi. ID pencadangan **baru** dapat
mengklaim database, sementara pemulihan dan efek lain pada sumber daya tersebut tetap diblokir
hingga rekonsiliasi native mengonfirmasi eksekusi lama telah berhenti atau tidak ada.
Pengontrol menolak peninjauan saat masih memiliki upaya tersebut atau sedang mempersiapkan
serah terima runtime. `backup operations` terus menampilkan upaya tidak diketahui yang telah ditinjau.

Status keluar nol hanya mengonfirmasi bahwa peninjauan telah dikomit. Setelah respons yang
terinterupsi, periksa tanda terima asli alih-alih mengulangi keputusan dengan
revisi yang lebih baru. Pembatalan dan rekonsiliasi mempertahankan pemeriksaan hasilnya masing-masing.

Untuk pengontrol yang mendahului RPC ini, `--offline` menggunakan jurnal operasi yang sama.
Ini mengharuskan semua layanan terkelola dihentikan melalui siklus hidup normal,
penonaktifan bersih pemilik yang tercatat dan bukti proses native, serta runtime terpilih
yang mendukung peninjauan cadangan. Perintah ini **tidak** menghentikan layanan itu sendiri. Siapkan
jendela pemeliharaan dan rollback sebelum jalur ini; perintah online normal
tidak memerlukan penonaktifan pada pengontrol yang mendukung.

Setelah peninjauan dicatat, pemilihan runtime, penggantian backend, dan pemulihan
menolak pengontrol yang tidak dapat mempertahankan riwayat dan pembatasan pemulihannya.
Rollback harus mempertahankan backend yang kompatibel, meskipun rilis aplikasi atau
pemilik eksekusi kembali ke versi sebelumnya. Ini adalah keputusan penerimaan (admission),
bukan perbaikan atas tanda terima eksekusi yang hilang.

Jadwal bertahan melintasi restart daemon; jadwal tidak berjalan saat daemon mati.
Pengambilan aktif, pemulihan, dan retensi terjadwal memblokir serah terima backend. Persiapan
menjeda penerimaan jadwal, dan serah terima yang dibatalkan mengaktifkan kembali jadwal yang tersimpan.

Omnitron 0.4.9 juga memagari (fencing) operasi eksplisit `OmnitronBackups.deleteBackup`.
Penghapusan arsip bersifat asinkron, sehingga penghapusan berkas besar tidak menghentikan
RPC atau heartbeat. Pemulihan dan penghapusan satu arsip diserialisasi; arsip yang independen
tetap independen. Penghapusan diakui hanya setelah berkas dan
entri indeksnya dihapus. Jika gagal, periksa ID yang dilaporkan sebelum mencoba lagi:
berkas mungkin sudah tidak ada sementara indeks mempertahankan pembersihan yang belum selesai.
Daftar cadangan tidak pernah menyelesaikan penghapusan tersebut secara implisit.

## Kubernetes {#kubernetes}

| Perintah | Efek |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Menampilkan daftar pod Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Menskalakan deployment |

## Node (mesin infrastruktur) {#nodes-infrastructure-machines}

Daftarkan mesin fisik / virtual untuk operasi armada dan
deploy jarak jauh. Berbeda dari `remote daemons` — node adalah target SSH
yang mungkin menjalankan atau tidak menjalankan daemon.

| Perintah | Efek |
| ------- | ------ |
| `omnitron node list` (alias `ls`) | Node terdaftar dan konektivitas terakhir yang diamati. `--json` mengembalikan ID lengkap di `data.nodes`. |
| `omnitron node add ...` | Daftarkan node (lihat flag di bawah) |
| `omnitron node update <id> ...` | Perbarui node |
| `omnitron node remove <id>` (alias `rm`) | Hapus node |
| `omnitron node check [id]` | Pemeriksaan konektivitas (semua node jika tidak disebutkan) |
| `omnitron node ssh-keys` | Daftar kunci SSH yang tersedia dari `~/.ssh/` |
| `omnitron node reconcile <node>` | Periksa metrik historis yang belum terverifikasi; khusus administrator |
| `omnitron node alert-drill <node> [--reconnect]` | Antrekan dan verifikasi [insiden uji bertanda](./observability.md#alert-drill) dari satu worker terdaftar. Memerlukan administrator. |

Gunakan `omnitron --json node list` untuk otomatisasi armada. Setiap node menyertakan ID lengkap, endpoint, runtime, tag, dan status terbarunya. Status null berarti controller belum memiliki pengamatan apa pun. Perintah yang sama juga berfungsi pada controller versi lama.

Perkakas browser dan CLI yang menginterpretasikan hasil pemeriksaan node mentah dapat mengimpor
`omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED`, serta tipe `OmnitronCheck` /
`OmnitronFinding` dari `@omnitron-dev/omnitron/node-check`. Modul ini mengklasifikasikan
setiap pengamatan ke dalam `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`
sehingga timeout SSH atau output yang rusak tidak pernah salah dibaca sebagai `not-installed` atau
`not-running`.

Untuk autentikasi kunci SSH, registri node menyimpan referensi file atau kunci privat terenkripsi. Membaca atau mengedit node akan menampilkan **Keep stored key** untuk kunci inline. Mengubah host, port, atau akun SSH suatu node memerlukan pilihan kredensial yang eksplisit. Kunci inline yang sudah ada dipindahkan ke vault saat startup. Jika vault tidak tersedia, kredensial asli dipertahankan untuk pemulihan dan controller melaporkan migrasi yang tertunda.

`node reconcile` bersifat read-only kecuali `--restore` disertakan. Perintah ini membandingkan sampel
sumber yang tersimpan dengan PostgreSQL menggunakan stempel waktu asli, nilai, dan label yang telah
dinormalisasi. Sampel yang cocok digunakan kembali; sampel yang hilang dipulihkan melalui transaksi
penyimpanan tahan lama Titan. Sumber menerima bukti hanya setelah commit tersebut berhasil.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` bernilai default `1` dan menerima `1..2000`; satu halaman berisi paling banyak 256 entri
dan 2 MiB. Output JSON mencakup jumlah, baris sumber yang belum terselesaikan, dan objek
`continuation`. Lanjutkan `after`, `through`, dan `epoch`-nya menggunakan `--after`, `--through`, dan
`--epoch`. Setelah acknowledgement gagal, coba lagi kursor yang sama. Mengulangi perbaikan yang
sudah selesai tidak akan membuat sampel baru.

Sumber harus mendukung protokol rekonsiliasi. Node yang lebih lama tanpa entri yang belum
terverifikasi akan merespons sebagai no-op. Untuk node yang lebih lama dengan celah data, siapkan
pembaruan yang kompatibel atau maintenance worker yang telah ditinjau; perintah ini tidak menjalankan
kode SSH secara diam-diam. Lihat [rekonsiliasi historis](./cluster.md#reconcile-historical-metric-receipts).

### Flag `omnitron node add` {#omnitron-node-add-flags}

| Flag | Wajib | Default |
| ---- | -------- | ------- |
| `--name <name>` | ya | — |
| `--host <host>` | ya | — |
| `--ssh-port <port>` | — | `22` |
| `--ssh-user <user>` | — | `root` |
| `--ssh-auth <method>` | — | `key` (atau `password`) |
| `--ssh-key <path>` | — | — |
| `--ssh-secret-stdin` | — | Prompt terminal tersembunyi, atau dibaca dari pipe |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

Dengan `--ssh-secret-stdin`, terminal interaktif menampilkan prompt bertopeng: **Enter**
mengirimkan kata sandi atau frasa sandi kunci, dan **Ctrl+C** membatalkan tanpa mengubah node.
Pipe dibaca hingga EOF; satu LF/CRLF terakhir dihapus, sedangkan spasi dipertahankan.
Input dibatasi hingga 64 KiB. Rahasia tidak pernah menjadi argumen baris perintah.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

Pada `node update`, rahasia tersebut menjadi milik metode autentikasi terdaftar milik node kecuali
`--ssh-auth` secara eksplisit mengubahnya. Dengan demikian, node yang sudah diautentikasi dengan
kunci menerima frasa sandi kunci tanpa perlu mengulangi `--ssh-auth key`.

## Webapp (UI Console) {#webapp-console-ui}

| Perintah | Efek |
| ------- | ------ |
| `omnitron webapp build` | Bangun bundel React + Vite |
| `omnitron webapp start [-f]` | Jalankan Console dan aktifkan autostart; `-f, --force` secara eksplisit mengganti container yang dimiliki oleh instance ini |
| `omnitron webapp stop` | Hentikan Console instance ini dan nonaktifkan autostart |
| `omnitron webapp status` | Baca status container dan alamat yang dipublikasikan |
| `omnitron webapp open` | Buka Console, menjalankannya sementara jika diperlukan tanpa mengubah autostart |

Omnitron 0.4.13 menyediakan satu siklus hidup Console untuk CLI dan daemon. Start menggunakan
soket administrator lokal milik daemon yang sedang melayani beserta port dan kebijakan publikasi
yang dikonfigurasi. Status dan stop memeriksa Docker secara independen, sehingga backend yang
gagal tidak menghalangi penghentian Console-nya. Pembaruan runtime aktif yang telah ditinjau
mencadangkan perubahan Console hingga tanda terimanya mencapai status terminal.
Operasi siklus hidup lokal ini menggunakan penguncian bawaan macOS/Linux.

Kelima perintah mendukung `--json` global. Output build mencakup `distPath` dan
`durationMs`; output subproses builder ikut ditangkap. Start melaporkan nilai yang diamati yaitu
`running`, `healthy`, `port`, `url`, dan `autoStart`; stop melaporkan `stopped` dan
`autoStart`. Nilai `autoStart` null berarti tidak ada konfigurasi daemon tersimpan yang dapat
diperbarui. Open menunggu peluncur browser sistem dan melaporkan `browserOpened`
serta apakah perintah tersebut menjalankan Console terlebih dahulu.

Error siklus hidup membedakan `outcome: "not-started"` (misalnya, daemon
tidak ada), `"unknown"` (operasi container gagal dan mungkin telah membuat perubahan
sebagian), dan `"applied"` (tindakan Console selesai, tetapi langkah berikutnya,
seperti membuka browser sistem, gagal). Hasil applied
bukan merupakan rollback. Periksa `omnitron --json webapp status` sebelum mencoba lagi.


## Basis pengetahuan (MCP) {#knowledge-base-mcp}

| Perintah | Efek |
| ------- | ------ |
| `omnitron kb mcp` | Jalankan server stdio MCP untuk asisten AI |
| `omnitron kb index [--full] [--watch]` | Indeks ulang basis pengetahuan |
| `omnitron kb status` | Kesehatan dan statistik indeks KB |
| `omnitron kb query <question>` | Uji kueri terhadap KB |

## Kode keluar {#exit-codes}

| Kode | Arti |
| ---- | ------- |
| `0`  | Berhasil |
| `1`  | Kegagalan umum (error RPC, error konfigurasi, dll.) |
| `2`  | Daemon tidak dapat dijangkau |
| `3`  | Otorisasi gagal |

Dikombinasikan dengan output `--json`, ini sudah cukup untuk menggerakkan pipeline CI atau
agen mana pun.

## Kiat {#tips}

- **`omnitron --json status | jq ...`** — teruskan ke jq untuk pemeriksaan apa pun yang dapat
  diskripkan.
- **`omnitron logs my-app -f --grep error`** — persempit pemantauan berkelanjutan pada
  pola yang sering muncul.
- **`omnitron exec my-app users findById '"u_42"'`** — perhatikan string JSON
  yang dikutip untuk argumen tersebut.
- **`omnitron status` sebelum `up`** — memeriksa apa yang sudah
  berjalan untuk mencegah start ganda yang tidak disengaja.
- **`omnitron --json`** dalam alur kerja agen — jangan pernah mem-parsing
  output bergaya; formatnya tidak stabil.

## Rilis {#releases}

`omnitron release` membangun dan memverifikasi artefak dari commit proyek dan runtime.
Lihat [Rilis dan verifikasi](./releases.md) untuk perintah build, atestasi,
transfer artifact-store, dan retensi.

Gunakan `omnitron release status <project>` untuk melihat status stack saat ini, keterjangkauan
node, dan jumlah aplikasi di samping deployment terakhirnya yang tercatat.
`--json` membawa bukti yang sama. Kode keluar `2` menandakan jawaban yang tidak lengkap,
termasuk identitas rilis saat ini yang belum dilaporkan; hal ini tidak boleh diperlakukan sebagai
"tidak ada yang di-deploy". `release list` dan `show` mendeskripsikan artefak controller
dan riwayat audit, bukan klaim bahwa artefak tersebut sedang berjalan saat ini.

`omnitron release status <project> --inspect-installed` menambahkan inspeksi read-only
eksplisit atas arsip yang tersimpan di setiap stack, bootstrap, dan build framework yang
dilaporkan. Perintah ini tidak me-restart aplikasi atau mengubah bukti peluncurannya. SHA-256
arsip dan jumlah byte mengidentifikasi setiap rilis katalog yang cocok; modifikasi,
kecocokan yang ambigu, dan backend node yang tidak tersedia tetap terlihat. JSON menyimpan hasil
ini di `installed`, terpisah dari tanda terima peluncuran terverifikasi dan riwayat audit.
Bootstrap yang cocok merupakan pemeriksaan parsial, bukan bukti dari semua kode yang terpasang atau dimuat.
Operasi ini tersedia untuk viewer dan dibatasi oleh batas node, arsip, serta waktu.

## Perintah operasional tambahan {#additional-operational-commands}

| Perintah | Perilaku dan opsi penting |
| --- | --- |
| `omnitron stack account <project> <stack>` | Menjalankan alat akun proyek pada stack jarak jauh. `--username` membuat akun dan menyimpan kata sandi yang dihasilkan di vault; `--show` dan `--census` memeriksanya. `--remove` memerlukan ID akun. Proyek menyediakan model peran dan implementasi alatnya sendiri. |
| `omnitron stack maintenance <project> <stack> [action]` | Membaca kunci pemeliharaan gateway secara default. `on --minutes 15` menetapkan kunci berbatas waktu; `off` melepaskannya. |
| `omnitron remote restart <alias> <app>` | Me-restart aplikasi bernama tersebut pada daemon jarak jauh yang terdaftar. |
| `omnitron fleet rollout import <runtimes...>` | Menerima build Linux tersegel di bawah akun controller. Impor yang identik menggunakan kembali entri katalog yang tidak dapat diubah. |
| `omnitron fleet rollout builds` | Mencantumkan commit katalog, arsitektur, versi Node, dan digest. Mendukung `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Menyimpan batch dan memulai kualifikasi. `--stage` mendistribusikan build katalog yang cocok. `--apply` mengirimkan rencana setelah setiap node lolos kualifikasi. `--wait` mengikuti proses kualifikasi atau aktivasi. Gunakan `--request-id <uuid>` untuk pengiriman yang idempoten. |
| `omnitron fleet rollout apply <id>` | Memulai pembaruan backend terkelola yang telah ditinjau sesuai urutan yang direncanakan. |
| `omnitron fleet rollout status [id]` | Membaca rencana yang tersimpan dan hasil setiap server. Gunakan `--wait` untuk mengikutinya. |
| `omnitron fleet rollout reconcile <id>` | Memeriksa hasil yang tidak pasti terhadap bukti node saat ini. |
| `omnitron fleet upgrade [nodes...]` | Membangun dan memasang Omnitron pada node terdaftar. Awali dengan `--dry-run`; `--keep` mengontrol versi yang dipertahankan. Working tree yang kotor memerlukan `--allow-dirty`. |
| `omnitron secret generate <key>` | Menghasilkan rahasia vault tanpa mencetak nilainya. `--bytes` menerima 16–1024, default 32; `--encoding` menerima base64, base64url, atau hex. |
| `omnitron secret copy <from> <to>` | Menyalin nilai antar kunci vault tanpa mencetaknya. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Menghasilkan pasangan kata sandi RPC dan nilai autentikasi bitcoind. Memerlukan `--user-key` dan `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Memeriksa layanan host jarak jauh tanpa mengubahnya. Pemilih berulang opsional: `--unit`, `--path`, `--snap`, `--config`. Kunci konfigurasi kredensial ditolak. |
| `omnitron audit` | Mencantumkan perubahan control-plane, dimulai dari yang terbaru. Filter dengan `--action`, `--resource`, `--actor`, dan `--before`. Lanjutkan halaman dengan `--before-id <entry-id>`; jangan gabungkan kedua opsi kursor tersebut. `--limit` menerima 1–500, default 50. |

Mode pembersihan akun adalah milik alat proyek: `--leftovers` melakukan
sensus, `--leftovers rehearse` mempratinjau penghapusan dalam transaksi yang di-rollback,
dan `--leftovers apply` meminta penghapusan yang di-commit. Periksa sensus dan
kebijakan proyek sebelum menerapkan pembersihan.

Tanda terima rencana armada mengekspos `backupOperations` setiap target. CLI dan Console
menampilkan ID, revisi, dan resource-nya sebelum menerapkan rencana. Arsip yang telah
selesai tetap tersedia. Percobaan yang sudah selesai tidak memerlukan pembatalan; percobaan
aktif yang berubah atau baru memerlukan tinjauan baru. Rollback otomatis tidak memiliki izin
untuk membatalkan pencadangan yang dimulai setelah perencanaan.

## Pemulihan fleet dan ingress host {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` meminta node yang dipilih untuk memulihkan
aktivasi bundel dari tanda terimanya. Gunakan tanda terima yang dihasilkan oleh operasi
terkait; pemulihan bukan merupakan rilis baru atau perintah untuk men-deploy file sembarang.

`omnitron infra ingress` mengelola ingress milik host secara independen dari stack
aplikasi. `status` membaca generasi yang dikonfigurasi dan yang diamati; `recover` memulihkan
publikasi yang terganggu. Operasi berbasis manifes menggunakan generasi yang diharapkan
untuk pemeriksaan compare-and-swap, sehingga rencana yang usang tidak dapat menimpa status pemilik yang lebih baru.
Lihat `omnitron infra ingress --help` untuk operasi yang tersedia dan berikan
manifes JSON milik host dan pemilik yang dimaksud.

Untuk jendela pemeliharaan yang terkontrol, pertahankan domain pemilik, TLS, dan
port yang dicadangkan, lalu gunakan `[{ "path": "/", "deny": 503 }]` untuk setiap lokasi rute.
Validasi dan terapkan sebelum mengubah layanan atau mount statisnya. HTTPS mengembalikan
`503`, `Retry-After: 60`, dan `Cache-Control: no-store`; pemilik lain tetap mempertahankan
rute mereka. Simpan generasi sebelumnya dan revisi pemilik pemeliharaan untuk
`infra ingress restore`. Buka lalu lintas hanya setelah pemeriksaan kesiapan privat lulus.
Memulihkan ingress mengubah perutean, bukan proses aplikasi atau data. Pemeliharaan
tetap bertahan di seluruh restart daemon hingga publikasi atau pemulihan eksplisit dilakukan.

## Akses Console dan SSH interaktif {#console-access-and-interactive-ssh}

`omnitron access` dan `omnitron terminal` menggunakan layanan dan kebijakan yang sama dengan Console.

```bash
omnitron access show
omnitron access users
omnitron access create observer --role viewer --password-stdin
omnitron access role <id> operator --expect viewer
omnitron access revoke <id>
omnitron node ssh-key edge-1
omnitron node ssh edge-1
omnitron terminal list
omnitron terminal close <id>
```

Lihat [Akses Console](./access.md) untuk input kata sandi, paginasi akun, dan perubahan peran atomik. Lihat [Ruang kerja SSH](./terminal.md) untuk pin host yang diverifikasi secara independen, kepemilikan sesi, dan pemutusan `Ctrl+]`.

| Perintah | Hasil |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Menandatangani pendaftaran yang ditinjau pada host komisioning offline. Berikan `--key-file` dan `--output` untuk menulis pendaftaran tertandatangani publik. [Pemulihan pemilik](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Izin RPC efektif dari daemon yang sedang berjalan |
| `omnitron access users` | Direktori akun yang aman, dengan kursor kelanjutan |
| `omnitron access create` | Membuat akun dengan kata sandi yang dibaca dari prompt tersembunyi atau stdin |
| `omnitron access role` | Perubahan peran compare-and-swap dan pencabutan sesi |
| `omnitron access revoke` | Mencabut sesi milik sebuah akun |
| `omnitron node ssh-key` | Memeriksa atau memercayai sidik jari host secara eksplisit |
| `omnitron node ssh` | Shell interaktif melalui Xec |
| `omnitron terminal list` | Menampilkan daftar sesi yang dimiliki oleh pemanggil ini |
| `omnitron terminal close` | Menutup terminal yang dimiliki |

## Ruang kerja file {#file-workspace}

`omnitron files` berbagi layanan file Console yang diaudit. Perintah yang tersedia meliputi `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish`, dan `upload-abort`. Semuanya mendukung `--json`; mutasi yang diperiksa menggunakan `--version` yang diamati. Untuk satu direktori, `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` memilih file arsip atau folder yang dipulihkan secara eksplisit; `archive-formats --node <source> --to-node <destination>` memeriksa pasangan node. Lihat [Ruang kerja file](./files.md) untuk flag, contoh, kepemilikan, batasan, dan pemulihan.

JSON penghentian/status stack menyertakan `stopOperation` yang tahan lama dengan konfirmasi per node.
Balasan yang hilang dianggap belum terkonfirmasi, dan CLI keluar dengan gagal hingga setiap node yang diperlukan
mengakui penghentian tersebut. Lihat [penghentian stack terkonfirmasi](./projects.md#confirmed-stack-stops)
untuk percobaan ulang, binding alokasi yang ada, dan prasyarat peningkatan.

## Lihat juga {#see-also}

- [Arsitektur](./architecture.md) — apa yang dilakukan setiap komponen
- [Daemon](./daemon.md) — apa yang sebenarnya dilakukan `up` / `down`
- [Referensi layanan](./services-reference.md) — permukaan RPC yang dituju oleh setiap
  perintah CLI
- [Console](./console.md) — padanan GUI-nya

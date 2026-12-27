---
sidebar_position: 3
id: "id/omnitron/cli"
slug: "/id/docs/omnitron/cli"
title: "Referensi CLI"
description: "Cari perintah berdasarkan tugas, periksa apa yang diotorisasi oleh tinjauan, dan temukan panduan operator yang sesuai."
locale: "id"
canonicalId: "omnitron/cli"
canonicalSha256: "3c996c27c565c637"
---

# Referensi CLI {#cli-reference}

`omnitron <command>` adalah biner tunggal. Perintah manajemen menggunakan Netron RPC
melalui `~/.omnitron/daemon.sock`. Perintah build lokal, konfigurasi, dan migrasi
dieksekusi dalam proses CLI; migrasi aplikasi dapat dijalankan tanpa
daemon yang sedang berjalan.

Gunakan `omnitron <group> <command> --help` untuk memeriksa opsi pada instalasi Anda. Halaman ini mengikuti [revisi sumber di indeks API](../reference/api-index.mdx). Beberapa perintah memerlukan controller yang lebih baru daripada yang tersedia dalam paket yang dipublikasikan.

## Memeriksa node yang berjalan {#check-a-running-node}

Mulailah dengan pemeriksaan baca-saja. Ganti `edge` dengan nama dari daftar.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Apa yang ingin Anda ketahui | Di mana melihatnya |
| --- | --- |
| Kode mana yang mengeluarkan permintaan? | Versi CLI berasal dari mesin yang menjalankan perintah tersebut, bahkan untuk permintaan jarak jauh. |
| Apakah seluruh node sudah diperbarui? | Bandingkan paket dan commit Git di setiap baris backend, owner, dan guardian. Serah terima backend dapat meninggalkan peran lain pada build sebelumnya. |
| Apakah pengamatannya masih baru? | Periksa **Owner RPC**, usia pengamatan, dan epoch owner sebelum menafsirkan status proses. |
| Mengapa aplikasi yang berjalan tidak memiliki PID? | Satu grup dapat memiliki beberapa proses. Perlebar terminal Anda dan baca baris proses yang menjorok ke dalam untuk melihat nama, status, dan PID-nya. Tanda hubung berarti tidak ada PID yang diberikan untuk baris tersebut. |
| Apakah aplikasi siap melayani permintaan? | Gunakan `omnitron stack status <project> <stack>` untuk konfirmasi kesehatan dan rilis. Proses yang daring mungkin masih menunggu dependensi. |

Peer yang lebih lama mungkin tidak menyertakan versi atau proses turunan. Perlakukan `not reported` sebagai bukti yang hilang. Untuk otomasi, jalankan `omnitron --json remote status edge` dan periksa peran serta generasi aplikasi yang dikembalikan.

## Memeriksa satu stack {#inspect-one-stack}

Pilih pertanyaan dan masukkan nama dari `omnitron stack list`. Pembuat
ini hanya memformat perintah baca-saja. Nama tetap berada di browser Anda.
Jalankan sendiri perintah yang dihasilkan terhadap controller yang dituju.

<StackInspection hydrate="visible" locale="id" />

Sebagai contoh, mulailah dengan snapshot, lalu tunggu dua pengamatan sehat
dari proses yang sama. Ubah `reports` dan `dev` sesuai proyek dan stack Anda.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Mengapa menunggu dua kali?** Pengganti dapat menjadi daring di antara pengamatan.
CLI memeriksa generasi, PID, dan jumlah restart setiap proses, bersama
dengan bukti rilis, peluncuran, dan infrastruktur. Perubahan identitas
akan memulai pasangan pengamatan baru. Batas waktu yang habis membiarkan stack tetap tidak tersentuh.

Jika prasyarat tidak ada, [periksa perubahan yang direncanakan](#stack-management)
sebelum memutuskan untuk memulai. Untuk transfer jarak jauh, bandingkan operasi
dengan [catatan deployment](#trace-a-deployment). Anda juga dapat
[memeriksa cakupan yang sama di Console](./console.md#workspace-and-stack-scope).

## Opsi global {#global-options}

| Opsi / Env                                | Efek                                                            |
| ----------------------------------------- | --------------------------------------------------------------- |
| `--json` / `OMNITRON_OUTPUT=json`         | JSON yang dapat dibaca mesin; menonaktifkan spinner dan styling |
| `--version`                               | Mencetak versi CLI                                              |
| `--help`                                  | Bantuan per perintah                                            |

Perintah yang mendukung `--json` mengembalikan satu hasil `{ "ok": true, "data": ... }`
pada stdout; kesalahan menggunakan `{ "ok": false, "error": ... }` pada stderr. Output mesin
adalah kontrak aksi yang eksplisit. Perintah yang tidak mendukung akan menolak flag tersebut **sebelum
memuat atau mengeksekusi aksinya**, dengan kode keluar `2`, kode
`JSON_OUTPUT_UNSUPPORTED`, dan `outcome: "not-started"`; perintah tersebut tidak menjalankan
operasi lalu mengeluhkan output-nya. Hal ini juga berlaku untuk
`OMNITRON_OUTPUT=json`, perintah bersarang, dan alias.

Perintah JSON yang dideklarasikan tetapi kembali tanpa hasil akan melaporkan
`JSON_OUTPUT_CONTRACT_VIOLATION` dan `outcome: "unknown"`. Operasinya mungkin sudah
selesai: periksa status terlebih dahulu sebelum mencoba lagi. Perintah terbatas memvalidasi output-nya
dan mengosongkan stdout serta stderr sebelum keluar, sehingga ekspor log berukuran besar tetap utuh
saat disalurkan ke proses lain. Periksa baik hasil JSON maupun status keluarnya.

## Indeks perintah {#command-index}

| Grup | Perintah |
| ----- | -------- |
| **Siklus hidup daemon** | `up`, `down`, `ping`, `kill` |
| **Instalasi dan penggantian backend** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Build controller** | `release build --publish --detach`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>` |
| **Admisi rilis** | `stack check-release <project> <stack> <id>` |
| **SDK pengembangan** | `sdk init`, `sdk dev`, `sdk status`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Proyek** | `project add`, `project list`, `project remove`, `project scan`, `project topology` |
| **Topologi** | `topology refresh`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stack** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime` |
| **Siklus hidup aplikasi** | `start`, `stop`, `restart`, `reload` |
| **Informasi** | `list` (alias `ls`), `status`, `config`, `init` |
| **Pemantauan** | `logs`, `monit`, `health`, `metrics`, `health-check`, `discover` |
| **Penskalaan** | `scale` |
| **Diagnostik** | `doctor`, `inspect`, `exec`, `env` |
| **Skema basis data** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Remote** | `remote add`, `remote remove`, `remote list`, `remote status` |
| **Fleet** | `fleet status`, `fleet health`, `fleet metrics`, [pengiriman sistem Linux](./cluster.md#linux-system-delivery), [penyiapan gateway](./releases.md#prepare-gateway) |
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
dependensi bootstrap di SQLite privat tanpa memulai aplikasi. Perintah ini memerlukan akses admin,
menggunakan proses pembaca terpisah yang dibatasi, dan mengembalikan kegagalan per aplikasi sambil
mempertahankan metadata terakhir yang berhasil. Pembacaan grafik tetap tersedia bagi viewer.
Lakukan refresh setelah build ulang aplikasi atau dependensi; periksa waktu sumber/penangkapan dan
peringatan cakupan dengan `project topology` atau `topology show`.

Gunakan `omnitron topology refresh <project> <stack> --release <id>` untuk membaca
deklarasi kandidat yang telah disiapkan untuk stack lokal yang dimiliki secara independen.
Administrator dapat menangkapnya saat rilis sebelumnya masih berjalan. Lihat
[persiapan rilis lokal](./releases.md#pin-a-local-stack).

`omnitron topology show <project> <stack>` membaca penempatan yang dikonfigurasi, diinginkan, dan diamati.
`export` menulis JSON portabel; `draft <project> <stack> <file>` menyimpan
draf yang dilindungi revisi; `plan` memvalidasinya; `apply <project> <stack> <plan-id>`
menerima target tersebut. Penerimaan tidak mengubah konfigurasi yang dapat dieksekusi atau menjalankan
migrasi. Lihat [tinjauan topologi, izin, dan batasan](./topology.md).

## Migrasi basis data {#database-migrations}

`omnitron migrate [status|verify|up|down]` menggunakan `omnitron.migrations.ts` secara
default. `--config` memilih konfigurasi; `--daemon` secara eksplisit memilih
basis data daemon. `up --dry-run` menampilkan pratinjau, `up --to NAME` memilih awalan, dan
`down --steps N` melakukan rollback akhiran. `verify` keluar dengan kode 2 saat integritas
tidak diketahui atau tidak cocok. `up` dan `down` langsung memerlukan instalasi mandiri. Untuk perubahan skema controller berklaster, gunakan alur kerja skema backend yang telah ditinjau. Lihat [konfigurasi dan pemulihan migrasi](./migrations.md).

## Penggantian backend {#backend-replacement}

`backend status --json` melaporkan apakah daemon yang berjalan mendukung eksekusi residen. `backend upgrade <sealed-dist> --check` memvalidasi kandidat dan artefak rollback. Tanpa `--check`, perintah ini hanya mengganti backend dalam mode residen. `backend abort <checkpoint>` membatalkan persiapan sebelum penghentian; `backend recover <checkpoint>` menolak untuk mengambil alih backend aktif yang tidak terkait; perintah ini dapat merekonsiliasi penerus yang terverifikasi ketika publikasi pemilihan startup terganggu.

`omnitron backend install <sealed-runtime>` menyalin rilis terverifikasi ke penyimpanan permanen tanpa aktivasi. `omnitron backend installation --json` melaporkan pemilihan startup dan aktivasi yang belum selesai. `omnitron backend select <sha256>` memilih rilis yang terpasang hanya saat backend dan execution owner dihentikan. Instalasi yang sedang berjalan menggunakan `backend upgrade`; perintah ini menerapkan pemilihan setelah kesiapan tercapai dan mempertahankan rollback. Peluncur stabil berada di `$OMNITRON_HOME/runtime/bin/omnitron`.

Peluncur mengikuti CLI yang dipilih sembari mempertahankan bootstrap manajemen terpisah untuk pemulihan. Jika pembaruan sebelumnya meninggalkan peluncur pada rilis yang lebih lama, jalankan `omnitron backend launcher --json` dengan CLI saat ini. Perintah ini memverifikasi runtime terpasang yang dipilih dan menyegarkan peluncur secara atomik di bawah kunci instalasi. Perintah ini tidak memilih backend berbeda maupun memulai ulang layanan atau aplikasi, serta menolak aktivasi yang belum selesai. Pemanggilan bantuan dan versi rutin membaca pemilihan privat tanpa mengulangi admisi artefak backend penuh; proses mulai dan transisi backend tetap memverifikasi seluruh runtime tersegel.

Sebelum menjadwalkan mulai ulang owner, pasang kandidat, lalu jalankan CLI-nya terhadap instans tersebut.

```sh
omnitron --json backend select <installed-sha256> --check
```

Hasilnya mengidentifikasi rilis saat ini, rilis yang diusulkan, serta cakupan migrasi. Anda dapat menjalankan pemeriksaan ini saat aplikasi sedang daring. Pemilihan mengulang pemeriksaan di bawah kunci instalasi setelah backend dan owner dihentikan. Worker yang diawasi secara independen dengan koordinasi klaster dinonaktifkan membandingkan registri migrasi SQLite lengkapnya pada kedua rilis. Controller, worker terdaftar, dan instalasi tanpa peran terkelola yang terbukti membandingkan kedua registri. Migrasi worker yang berubah memerlukan transisi data terpisah. Pemeriksaan pemilihan dingin (cold-selection) yang berhasil tidak membuktikan kompatibilitas owner aktif. Gunakan `backend upgrade --check` untuk keputusan tersebut.

Peninjauan backend hangat memerlukan `backendHandoffReviewProtocol: 1` pada controller dan guardian. `backend upgrade <sealed-dist> --check --json` melaporkan controller yang ditinjau, digest konfigurasi, dan percobaan pencadangan yang tepat. Penerapan hanya dapat membatalkan percobaan yang dimiliki tersebut melalui revisi jurnalnya. Kandidat tetap memvalidasi checkpoint yang dibekukan sebelum penghentian; peninjauan tidak menerbitkan sertifikat pemulihan. Hasil yang tidak diketahui dan percobaan pencadangan baru akan memblokir transisi. Upgrade mandiri mengambil admisi baru dalam perintah tersebut; `--check` terpisah hanyalah inspeksi, bukan persetujuan persisten. Rencana fleet dan local-sync mempertahankan otoritas yang telah ditinjau di seluruh pemanggilan.

Untuk layanan independen yang didukung, `omnitron backend guardian prepare <sealed-runtime>` mencatat rencana transisi privat. `omnitron backend guardian apply <plan>` menerapkannya atau melanjutkannya sembari mempertahankan execution owner dan proses aplikasi. Rilis backend yang ada dipulihkan di bawah guardian yang telah diperbarui.

`omnitron backend schema prepare <sealed-runtime>` membaca basis data master dan menyimpan rencana untuk penambahan kompatibel yang ditinjau secara eksplisit. `omnitron backend schema apply <plan>` menerapkannya atau melanjutkannya di bawah kunci migrasi bersama. Setelah rollback, `prepare <sealed-runtime> --from-plan <applied-plan>` mengikat ekspansi yang sama yang sudah diterapkan ke kandidat yang diperbaiki, memeriksa runtime asli dan riwayat basis data yang tepat. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` memerlukan rencana terapan yang tepat tersebut untuk upgrade atau rollback di antara kedua rilis tersegelnya. Bridge lama, definisi yang berubah, basis data asing, dan transisi skema node lokal akan ditolak.

**Mulai Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` mengizinkan pemilihan dingin setelah ekspansi master yang sudah diterapkan. Perintah ini memeriksa tanda terima privat yang diterbitkan, rilis tersegel asli, basis data aktual, dan riwayat migrasi lengkap. Kandidat berikutnya harus memiliki pohon migrasi master dan node yang persis sama dengan target rencana tersebut. Perintah ini hanya memeriksa basis data; ia tidak menerapkan migrasi maupun menyetujui ekspansi baru. Pemilihan aktual tetap memerlukan backend dan owner dalam keadaan berhenti. `--check` juga melakukan peninjauan infrastruktur biasa dan dapat menolak selama operasi lain masih belum terselesaikan.

Gunakan CLI kandidat untuk `backend upgrade --check`. Perintah ini memeriksa kontrak siklus hidup yang dideklarasikan owner sebelum melakukan pengurasan (draining) atau pendelegasian; owner yang tidak kompatibel memerlukan transisi owner yang terencana. `backend status --json` menyertakan `execution.ownerCapabilities` ketika backend melaporkannya.

### Pemulihan setelah crash execution-owner {#recover-after-an-execution-owner-crash}

Keluarnya owner secara tidak bersih dapat membiarkan proses aplikasi tetap hidup. Owner baru tidak dapat mengadopsi handle proses nativenya, dan startup biasa menolak tanda terima tidak bersih dari sesi boot yang sama. Simpan bukti crash dan siapkan pengurasan serta rollback khusus node sebelum menghentikan aplikasi yang masih berjalan.

Di macOS dengan launchd, atau Linux dengan layanan sistem systemd, `omnitron backend owner-reconcile prepare <worker-pids>` menyegel rencana pemulihan privat. Berikan setiap PID aplikasi, worker, dan proses turunan pra-crash yang tercatat sebagai daftar yang dipisahkan koma, termasuk proses non-Node. Rencana ini mengikat masa hidup proses, boot host, layanan yang dikonfigurasi, jurnal controller, dan tanda terima owner yang tidak bersih. Linux juga mencatat cgroup yang dikonfigurasi; macOS mencatat domain launchd, sesi boot native, turunan yang teramati, dan grup proses yang dipertahankan. Perintah ini hanya menulis catatan rencana/segel privat; ia tidak membuka SQLite, menghentikan layanan, atau mengirim sinyal ke aplikasi. Rencana lama yang tidak tersegel atau rencana yang berubah memerlukan persiapan ulang.

Setelah pengurasan yang disetujui secara terpisah, `omnitron backend owner-reconcile acknowledge <absolute-plan>` mensyaratkan identitas owner lama sudah mati, kedua layanan yang dikonfigurasi berhenti, grup kepemilikan yang teramati kosong, setiap masa hidup yang tercatat telah berakhir, dan soket eksekusi tidak ada di kernel. Pengamatan yang tidak diketahui atau tidak lengkap, konfigurasi yang berubah, jurnal, sesi boot, atau rencana akan menolak pemulihan. Hanya soket owner usang yang terbukti mati yang boleh dihapus. Tanda terima tidak bersih yang asli diarsipkan; tanda terima tersebut tidak pernah diubah untuk mengklaim shutdown yang bersih.

Di macOS, pembuktian ini mencakup identitas yang diberikan, turunan yang teramati, dan grup proses yang dipertahankan. Pengguna launchd biasa tidak memiliki isolasi yang setara dengan cgroup: proses yang sudah terlepas dan berganti induk (reparented) yang tidak pernah tercatat dalam kohort tersebut tidak dapat ditemukan secara andal. Sertakan turunan yang tercatat secara independen dan audit pengurasannya; jangan perlakukan pencarian nama proses yang kosong sebagai bukti. Pengamatan native `ps`, `launchctl`, `sysctl`, dan `lsof` semuanya harus berhasil.

Pembatas boot macOS menggunakan `kern.bootsessionuuid`, yang dibagikan dengan inspeksi masa hidup proses. Teks `kern.boottime` historis dapat bergeser saat kernel yang sama tetap berjalan; stempel waktu yang berubah tidak pernah membuktikan terjadinya reboot. Tanda terima lama yang kotor memerlukan rekonsiliasi eksplisit meskipun teksnya berbeda. Rencana baru mengikat UUID saat ini sembari mempertahankan tanda terima asli secara lengkap beserta hash-nya. Rencana lama yang didasarkan pada teks waktu boot harus disiapkan ulang. Tanda terima lama yang benar-benar bersih tetap memenuhi syarat untuk startup normal. Identitas penulis log yang lama atau cacat tetap belum terkonfirmasi selama PID-nya masih hidup; diagnostik menjelaskan ketidakpastian tersebut dan pemulihan hanya dilanjutkan setelah kematian proses secara native dipastikan.

Owner pengganti yang kompatibel mengonsumsi pengakuan tersebut satu kali di bawah kunci kernel sebelum memulai aplikasi. Linux menggunakan `flock`; macOS menggunakan `lockf` nativenya. Node mempertahankan deskriptor berkas yang terkunci setelah helper keluar; kematian proses melepaskannya tanpa menghapus berkas kunci atau mempercayai PID yang usang. Catatan konsumsi yang tahan lama (durable) juga mencegah pemutaran ulang ketika publikasi pengakuan akhir gagal. Catatan privat ini melindungi dari kondisi balapan (race) yang tidak disengaja dan pemulihan yang terganggu; catatan ini bukan atestasi terhadap proses lain dengan UID sistem berkas yang sama.

Startup yang gagal memerlukan rencana baru dan bukti native baru. Runtime yang lebih lama tanpa kontrak pemulihan ini hanya dapat dipulihkan setelah penggantinya menyelesaikan shutdown yang benar-benar bersih. Jangan menjanjikan rollback biner lama tanpa syarat setelah crash owner lainnya. Adopsi otomatis atas proses yatim tidak diimplementasikan.

Lihat [persyaratan, transisi pertama, dan pemulihan](./backend-handoff.md).

## Pembaruan runtime lokal {#local-runtime-updates}

`omnitron runtime` mengelola verifikasi artifak native. `omnitron runtime update`
mengelola transisi terulas untuk supervisi lokal, Console, dan stack yang tercatat.

| Perintah | Hasil |
| --- | --- |
| `omnitron runtime verify <directory>` | Memverifikasi berkas tersegel, tautan, bit eksekusi, dan kompatibilitas host tanpa mengeksekusi kandidat |
| `omnitron runtime update prepare <runtime>` | Memasang kandidat yang telah diverifikasi serta mencatat instalasi saat ini, pilihan stack, infrastruktur, dan rencana pemulihan |
| `omnitron runtime update apply <digest>` | Memeriksa ulang dan menerapkan rencana SHA-256 tersebut tepat satu kali |
| `omnitron runtime update status [digest]` | Membaca tanda terima persisten secara luring. Menyertakan digest juga akan memeriksa kandidat yang terpasang. |
| `omnitron runtime update reconcile <digest>` | Menerima kandidat yang telah diamati sepenuhnya sedang melayani tanpa menghentikan, memulai, atau memutar ulang operasi |
| `omnitron runtime update recover <digest>` | Melepaskan admisi yang terinterupsi sebelum pematian, atau memulihkan dan memeriksa instalasi sebelumnya setelah transisi proses |

Untuk memantau progres selama pembaruan lokal, jalankan `omnitron runtime update status`.
Agen dapat menggunakan `omnitron --json runtime update status --journal`
untuk membaca tanda terima bahkan saat daemon sedang mati atau kandidat tidak tersedia.
`receipt.phaseEnteredAt` mencatat pertama kali pembaru memasuki setiap fase.
Untuk jalur eksekusi yang terverifikasi, minta `omnitron --json runtime update status <digest>`.

Jalankan Xec dari checkout Omnitron yang bersih untuk menyiapkan pembaruan.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Tinjau cakupan, kondisi kesiapan, dan batasan pemulihan yang dikembalikan sebelum
menerapkannya. `pnpm exec xec update local-sync --review <digest>` melakukan
transisi dan dapat memulai ulang aplikasi yang terdaftar. Periksa
`pnpm exec xec update local-sync --status` setelah respons yang terinterupsi; jangan
mengulangi operasi yang tidak pasti. Jika kandidat sudah melayani status yang
ditinjau, gunakan `pnpm exec xec update local-sync --review <digest> --reconcile`.
Pemulihan menggunakan `pnpm exec xec update local-sync --review <digest> --rollback`.
Direktori cache harus bersifat privat untuk pengguna saat ini. Xec menggunakan kembali runtime
yang terverifikasi untuk commit dan produsen Node native yang sama; checkout yang berubah
memerlukan persiapan baru. Di checkout pengembangan, Xec juga menemukan build rilis lokal
yang telah selesai untuk commit, platform, arsitektur, dan versi Node yang sama persis.
Byte diverifikasi secara lokal sebelum digunakan, tanpa build ulang, salinan arsip, atau
permintaan CI. Artifak terpilih yang tidak valid akan gagal verifikasi alih-alih diam-diam
beralih ke build yang berbeda. Persiapan tidak mengaktifkan runtime.

**Mulai Omnitron 0.4.13:** persiapan host mempertahankan bukti sistem berkas
lokal-proses dari targetnya yang terverifikasi. Penggunaan ulang memeriksa identitas, izin,
kepemilikan, dan waktu perubahan setiap entri tanpa membaca ulang konten yang sama. Berkas,
tautan, atau manifes yang berubah membatalkan bukti tersebut; memulihkan byte lama tidak dapat menghidupkannya kembali.
Proses baru atau salinan tersendiri melakukan verifikasi secara independen. Jalur berseri dan
SHA-256 tidak pernah memberi otorisasi untuk melewati verifikasi.

Pengemasan menyalin hingga empat paket independen secara bersamaan. Pemasangan melakukan flush
hingga 16 berkas reguler secara bersamaan, lalu direktori setelah turunannya. Setiap
fase menunggu I/O yang diterima sebelum mengembalikan kegagalan, dan pemasangan
dipublikasikan hanya setelah verifikasi serta durabilitas berhasil. Batasan ini mengurangi
pekerjaan serial tanpa mengubah pencadangan, status aktif, atau admisi rollback.

Dalam build repositori Omnitron yang memuat `1ffcb13c`, `local-stage` mengembalikan
tanda terima pemasangan segera setelah runtime tersegel terpasang. `local-sync`
mengembalikan rencana yang disiapkan untuk ditinjau. Proses terpisah mengklaim ulang direktori
build sementara. Pertahankan `OMNITRON_DEV_CACHE` yang sama saat memeriksa pembersihan.

Jalankan `pnpm exec xec update local-cleanup --status` untuk melihat setiap ruang kerja
terdaftar, upaya penghapusan terakhirnya, dan galat apa pun. Setelah interupsi, jalankan
`pnpm exec xec update local-cleanup` untuk melanjutkan. Worker memeriksa identitas direktori
dan kunci build sebelum penghapusan. Runtime yang terpasang dan tanda terima pembaruan
tetap tersedia selama pembersihan.

Persiapan bersifat baca-saja terhadap pekerjaan yang sedang berjalan. Rencananya menyebutkan secara tepat
upaya pencadangan milik lokal yang dapat dibatalkan saat menerapkan pembaruan. Pemulihan,
hasil yang tidak diketahui, dan operasi tanpa kepemilikan lokal yang terkonfirmasi tetap memblokir
admisi; hal-hal tersebut tidak pernah dianggap sebagai pembatalan yang berhasil.

Kesehatan aplikasi yang disiapkan tetap menjadi batas minimum penerimaan hingga verifikasi
akhir. Pada `apply`, kondisi kesehatan yang lebih buruk ditolak sebelum admisi atau perubahan
proses; rencana yang ditinjau tidak digantikan dengan baseline yang lebih lemah. Peningkatan
saja tetap mempertahankan digest. Perubahan lain, termasuk generasi aplikasi,
konfigurasi, peran, dan infrastruktur, tetap memerlukan pemeriksaan yang ada.
Hal ini tidak menjadikan rotasi worker kompatibel dengan rencana sebelumnya. Lihat
[batasan implementasi dan aktivasi](./backend-handoff.md#choose-the-update-mechanism).

Snapshot mulai ulang privat mempertahankan digest integritas penuhnya. Membandingkan
maksud mulai ulangnya hanya mengecualikan stempel waktu `loadedAt` proyek, sehingga memuat ulang definisi
yang identik tidak membatalkan rencana. Konfigurasi, urutan peluncuran, lingkungan,
pilihan rilis, serta identitas pemilik/inventaris tetap terikat.

Penerimaan akhir mengamati peran, aplikasi, kesehatan, pemantauan sumber, definisi
peluncuran yang dipertahankan, Console, dan kontainer native dalam satu batas waktu 15 menit.
Pengamatan startup atau kesiapan yang secara eksplisit tertunda dapat selesai dalam batas
waktu tersebut. Maksud yang berubah atau kepemilikan asing langsung ditolak. Pembacaan yang hilang atau
pengamatan yang kedaluwarsa mencatat `recovery-required` tanpa secara otomatis menghentikan kandidat
yang mungkin sehat. Periksa tanda terima dan rekonsiliasi status penyajian yang lengkap,
atau minta pemulihan; tidak satu pun dari operasi tersebut mengulangi start yang tidak pasti.

CLI yang dibangun dengan `af43c7e3` melaporkan batas waktu yang habis di `details.timeoutMs`.
Ketika suatu subsistem menyediakan pengamatan tertunda, `details.lastObservation`
mengidentifikasi tahap, alasan, dan PID yang dilaporkan. Alasan yang sama muncul di
`receipt.error` saat Anda memeriksa pembaruan secara luring. Pengamatan `console`
dapat mengidentifikasi publikasi Console yang tertunda. Pengamatan `applications` dapat
menyebutkan aplikasi yang menunggu generasi proses baru.

Menerapkan digest yang ditinjau terlebih dahulu mencatat `draining`. Dalam build yang memuat
`d52ccdde`, rencana dengan `consolePublication` mengalokasikan kontainer nginx baru
saat Console dan aplikasi saat ini sedang melayani. ID native, port,
konfigurasi, dan build yang dipasang harus sesuai dengan rencana. Tanda terima mencatat kapan
alokasi dimulai dan selesai di `consoleAllocation.target`. Setelah Console lama
melepaskan alamatnya, controller memulai kontainer yang sama tersebut dan membaca
stempel build-nya melalui HTTP. Balasan Docker yang hilang direkonsiliasi terhadap ID yang tercatat.

Pada instans macOS yang menjalankan `d52ccdde`, launchd dapat selesai menghentikan layanan
sementara kontainer nginx aslinya masih memiliki nama dan port Console. Dalam
kasus tersebut, pembaruan melaporkan `The canonical Console belongs to another
allocation` dan menahan startup aplikasi. Galat yang sama dapat memblokir pemulihan
pada build ini. Periksa ID asli di `plan.consolePublication.containerId`,
tanda terima alokasi, dan build yang dilayani melalui HTTP sebelum menjadwalkan
pemulihan berbantuan operator. Pertahankan kontainer yang ada beserta konfigurasinya
hingga identitas yang melayani telah dipastikan.

Koordinator yang dibangun dengan `d1068168` memverifikasi kontainer mana yang memegang
nama publik setelah pematian tersupervisi. Ia melepaskan pendahulu yang ditinjau
berdasarkan ID Docker lengkapnya sebelum memulai controller yang dipilih. Jika Docker kehilangan
balasannya, pemulihan mengamati ID tersebut menggunakan tanda terima penghentian yang sama.
Kontainer yang berbeda pada nama publik akan memblokir operasi. Memeriksa ulang alokasi yang
siap akan mempertahankan waktu saat alokasi tersebut pertama kali menjadi siap.

Saat admisi, controller menjeda pencadangan baru dan dapat membatalkan upaya yang belum selesai
yang tercantum dalam rencana. Upaya yang sudah selesai diamati tanpa
memutarnya ulang. Controller
kemudian memerlukan sertifikat pemulihan baru dan maksud mulai ulang yang tidak berubah
sebelum menghentikan proses apa pun. Upaya pencadangan baru atau revisi aktif yang berubah
memerlukan peninjauan baru. Controller yang melayani mengiklankan
`runtimeRestartAdmissionProtocol: 1` untuk kontrak admisi ini.

Jeda tersebut tetap bertahan melewati penggantian backend: controller baru membaca tanda terima
pembaruan native yang sama sebelum memulihkan jadwal dan menerima efek pencadangan. Jadwal yang
tersimpan dilanjutkan setelah `accepted`, `rolled-back`, atau `aborted` tersimpan secara persisten, meskipun
respons CLI hilang. Selama ditahan, satu pengamat terlingkup memeriksa ulang tanda
terima setelah satu detik. Ia tidak pernah menghapus klaim pencadangan yang tidak diketahui atau menulis ulang
jadwal operator. `omnitron backup schedules` melaporkan jeda tersebut; kolom JSON
`admission` miliknya menyertakan digest/fase pembaruan atau alasan `unconfirmed` jika
buktinya hilang atau tidak valid.

Jika admisi gagal sebelum pematian, pembaruan melepaskan jedanya sendiri dan mencatat
`aborted`; aplikasi terus berjalan tanpa mulai ulang rollback. Pengakuan pelepasan
yang hilang menyisakan `draining` dalam tanda terima. Memulihkan fase tersebut hanya
melepaskan admisi rencana yang sama, tanpa menghentikan atau memulihkan aplikasi.
`omnitron backend status` tetap melaporkan seluruh aktivitas dan pemblokir pemulihan.

Backend rollback juga harus mendukung boot stack terulas, kecuali setiap stack
sudah memiliki ulasan preservasi infrastruktur tersimpan yang sama persis. Memasang kandidat
baru tidak menambahkan kemampuan ini ke runtime sebelumnya. Untuk instalasi yang lebih
lama, periksa terlebih dahulu transisi khusus backend dengan
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Setelah transisi tersebut ditinjau dan diaktifkan, siapkan `local-sync` kembali.
Langkah khusus backend mempertahankan pemilik dan aplikasi; rencana lokal berikutnya
mencakup mulai ulang keduanya dan mempertahankan backend yang telah ditingkatkan untuk rollback pemilik.
Lihat [serah terima backend](./backend-handoff.md) untuk cakupan dan kontrak pemulihannya.

Pemverifikasi terprogram mengimpor `verifyRuntimeArtifact` atau `inspectRuntimeArtifact`
dari `@omnitron-dev/omnitron/runtime-artifact`. Yang terakhir mengembalikan pemeriksaan
`assertUnchanged()` untuk snapshot sistem berkas yang terverifikasi. Snapshot yang berubah
membatalkan bukti tersebut; bukti ini bukan otorisasi persisten untuk mengeksekusi atau mengaktifkan.

## Lacak deployment {#trace-a-deployment}

Buka **Projects → Deployments** dan pilih stack target. Cocokkan ID rilis dan penerima dengan operasi yang Anda ikuti. Transfer yang selesai hanya mengonfirmasi pengiriman. Periksa peluncuran dan kesehatan setiap generasi sebelum menutup jendela.

| Tahap | Perintah dan bukti |
| --- | --- |
| Build | `omnitron release plan-build <project> <stack>` menulis definisi Pipeline untuk penerbit yang dipilih serta commit proyek dan framework yang disematkan. Tinjau file keluarannya sebelum menyimpan. |
| Inspeksi | `omnitron pipeline show <id>` membaca definisi yang tersimpan, termasuk nilai environment. Jaga agar keluaran tetap privat. Gunakan `omnitron pipeline status <runId>` untuk suatu eksekusi. |
| Verifikasi salinan pemulihan | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` memverifikasi salinan PostgreSQL dan MinIO yang dihentikan pada node terdaftar. |
| Uji coba migrasi | `omnitron stack prepare-rehearsal <project> <stack> <release>` menggunakan eksekusi verifikasi fisik. Kemudian `omnitron stack rehearse-migrations <project> <stack> <release>` menjalankan registri aplikasi yang telah ditinjau pada salinan privat tersebut. |
| Uji pengembalian setelah penulisan | `omnitron stack plan-recovery <project> <stack> <release>` menghasilkan definisi yang terikat pada rilis pengembalian, commit probe, dan node QA. Langkah QA-nya menjalankan `omnitron pipeline qualify-recovery` dengan pemverifikasi dan masukan yang disematkan. |
| Periksa penerimaan | `omnitron stack check-release <project> <stack> <release>` melaporkan apakah target menerima rilis ini. Tinjau pemblokirnya sebelum menghentikan apa pun. |

### Pulihkan balasan yang hilang {#recover-a-lost-reply}

Pertama, inspeksi eksekusi asli dengan `omnitron pipeline reconcile <runId>`. Rekonsiliasi membaca tanda terima. Balasan yang hilang saja tidak dapat memberi tahu Anda apakah penerima sudah bertindak.

- Untuk rilis yang dipilih, **konfirmasikan generasi yang berjalan** dengan `omnitron stack confirm-start <project> <stack>`. Berikan `--release`, digest `--manifest`, dan `--node-id` asli. Perintah ini memeriksa aplikasi yang sedang berjalan tanpa meluncurkan salinan lain.
- Untuk penghentian penuh, **konfirmasikan operasi asli** dengan `omnitron stack confirm-stop <project> <stack>`. Cocokkan `--operation`, `--source-node`, dan `--source-host` dengan penghentian yang telah ditinjau.
- Untuk pembaruan lokal yang terhenti, `omnitron runtime update resume-apps <digest> <project> <stack>` mempratinjau aplikasi yang dilewati setelah prasyarat gagal. Verifikasi daftar yang diusulkan sebelum memberikan `--review`.

### Inspeksi instalasi yang terhenti {#inspect-an-interrupted-installation}

Untuk tahap pasif yang terhenti, gunakan `omnitron fleet rollout inspect-stage-fence <node>` dengan inspektur yang memenuhi syarat. Perintah administrator Linux yang sesuai adalah `omnitron service inspect-stage-fence`. Simpan hasil observasi dan verifikasi bukti host serta reboot sebelum menggunakan `omnitron fleet rollout recover-stage-fence` atau padanan lokalnya `omnitron service recover-stage-fence`.

`omnitron service recover-installation` meninjau installer yang mati beserta lease-nya. Hentikan hanya lease yang telah ditinjau pada instans yang terdaftar. Langkah internal `omnitron fleet retain-bundles` merupakan bagian dari alur kerja terkelola. Simpan tanda terimanya bersama data eksekusi.

## Siklus hidup daemon {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Jalankan daemon di latar belakang. Mendeteksi `omnitron.config.ts` secara otomatis di direktori kerja saat ini atau direktori induknya.

| Opsi                         | Efek                                                                      |
| ---------------------------- | ------------------------------------------------------------------------- |
| `-c, --config <path>`        | Path eksplisit ke `omnitron.config.ts`                                    |
| `-p, --project <name>`       | Nama proyek awal (default: deteksi otomatis dari CWD)                     |
| `-f, --foreground`           | Jalankan daemon yang terpasang ke terminal atau supervisor                |
| `--no-infra`                 | Lewati penyediaan infrastruktur Docker                                     |
| `--no-watch`                 | Nonaktifkan pemantauan file di seluruh daemon                             |
| `--master`                   | Peluncuran pertama: konfigurasikan sebagai master dalam cluster           |
| `--slave [host:port]`        | Peluncuran pertama: konfigurasikan sebagai slave; alamat master opsional  |
| `--webapp` / `--no-webapp`   | Aktifkan atau nonaktifkan pengaktifan otomatis UI konsol                  |

Peluncuran foreground mengembalikan kendali ke siklus hidup daemon, bukan ke handler keluar CLI. Proses terus melayani RPC setelah inisialisasi; Titan menangani penghentiannya. Jika daemon sudah berjalan, perintah `up --foreground` lainnya melaporkan status tersebut dan langsung keluar tanpa menjalankan controller kedua.

### `omnitron down` {#omnitron-down}

Hentikan daemon — menghentikan setiap proyek, stack, dan kontainer infrastruktur secara bertahap.

### `omnitron release preflight` {#omnitron-release-preflight}

Periksa ketersediaan alat, kapasitas builder yang dikonfigurasi, job yang aktif dan dalam antrean, serta dukungan untuk publikasi shared-store. Gunakan `--json` dalam pipeline.

### `omnitron release builds` {#omnitron-release-builds}

Buat daftar job controller, secara opsional dibatasi untuk satu proyek. Gunakan `--json` pada agen atau klien CI.

### `omnitron release job` {#omnitron-release-job}

Baca satu job berdasarkan ID. Gunakan `--follow` untuk memantau fase-fasenya hingga selesai.

### `omnitron release stop-build` {#omnitron-release-stop-build}

Batalkan job yang sedang antre atau dieksekusi sesuai yang ditentukan. Proyek lain tetap mempertahankan slotnya.

### `omnitron stack check-release` {#omnitron-stack-check-release}

Periksa penerimaan untuk proyek, stack, dan ID rilis yang ditentukan. Perintah ini menggunakan metode hanya-baca yang sama dengan dialog deployment Console. Status keluar bernilai bukan nol jika ditolak.

### `omnitron ping` {#omnitron-ping}

Periksa apakah daemon aktif. Kode keluar `0` = aktif, bukan nol = mati.

### `omnitron kill` {#omnitron-kill}

Hentikan paksa proses daemon. Gunakan hanya ketika `down` tidak merespons.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Daftarkan proses platform ke sistem operasi. Dalam mode residen, owner menjaga aplikasi tetap berjalan sementara guardian independen mengawasi backend. Dalam mode coupled, daemon juga memiliki proses aplikasi, sehingga kegagalannya dapat mengganggu aplikasi tersebut. Pengawasan OS dan pengawasan aplikasi memiliki tanggung jawab yang terpisah.

| Perintah | Efek |
| ------- | ------ |
| `omnitron service install` | Daftarkan pengawasan OS; mode residen memerlukan backend dan owner dalam keadaan berhenti |
| `omnitron service install --prepare` | Siapkan definisi layanan owner/backend independen tanpa menghentikan proses |
| `omnitron service install --prepare --owner-runtime <sha256>` | Siapkan versi owner yang telah terinstal secara terpisah dari guardian/backend yang dipilih |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Akun layanan Linux khusus memublikasikan catatan pengawasan yang telah diperiksa dan mempertahankan pendahulunya. |
| `omnitron service system-pair <action>` | Administrator host meninjau, menginstal, atau menjalankan pasangan systemd khusus. Instalasi dan pengaktifan memerlukan peninjauan yang persis sama. |
| `omnitron service uninstall` | Hentikan daemon yang diawasi dan hapus layanannya |
| `omnitron service status` | Menunjukkan apakah OS sedang mengawasi, dan apa yang dilaporkannya |

Persiapan secara default menetapkan kedua peran ke runtime tersegel yang dipilih. `--owner-runtime` memilih owner lain yang sudah terinstal dan terverifikasi berdasarkan hash SHA-256 lengkapnya. Eksekutabel native dan kapabilitas yang dideklarasikannya harus memenuhi persyaratan backend yang dipilih. Instal dengan hash owner yang sama, hash backend yang dipilih, dan cakupan layanan yang sama setelah penghentian yang telah ditinjau. Ulangi `service install --prepare` saat berhenti untuk meninjau peran terinstal yang berbeda. Rencana yang disimpan harus tetap termasuk dalam instans, direktori eksekusi, cakupan, dan layanan native yang sama; environment privatnya yang telah divalidasi dipertahankan persis sama, termasuk rahasia yang tidak ada di shell saat ini. Catatan tersimpan yang tidak valid akan menolak persiapan. Instalasi mempertahankan pencocokan peran yang ketat di bawah kunci operasi runtime dan mensyaratkan proses yang berhenti serta layanan native yang tidak aktif (quiescent); PID yang hilang saja tidak cukup. Proses ini tidak menghentikan layanan, memilih fallback, atau memutakhirkan kapabilitas owner lama secara otomatis. Pembaruan khusus backend menggunakan `backend upgrade` dan mempertahankan owner saat ini.

| Platform | Apa yang ditulis |
| -------- | --------------- |
| macOS | LaunchAgent di `~/Library/LaunchAgents/dev.omnitron.daemon.plist` |
| Linux | unit pengguna systemd di `~/.config/systemd/user/omnitron-daemon.service` |

**Restart hanya terjadi saat crash**, sehingga `up` dan `down` tetap mempertahankan maknanya. Perintah `omnitron down` yang graceful keluar dengan kode 0 dan tetap berhenti; crash atau `SIGKILL` keluar secara tidak normal dan dijalankan ulang (`KeepAlive={SuccessfulExit:false}` pada launchd, `Restart=on-failure` pada systemd). Menginstal layanan tidak menghilangkan fungsi `down` bagi Anda.

Dalam mode coupled, supervisor menjalankan `daemon-entry.js` yang sama dengan yang di-fork oleh `omnitron up` — satu jalur kode daemon dengan dua peluncur — dan entry point tersebut memegang penjaga pid instans tunggal, sehingga keduanya tidak akan pernah bisa melakukan bind secara bersamaan.

## SDK Pengembangan {#development-sdk}

Mulai Omnitron 0.4.9, menjalankan atau memulai ulang aplikasi sumber akan menyegarkan
konteks esbuild yang sudah ada sebelum peluncuran. Instalasi paket yang diperbaiki akan
di-resolve kembali meskipun file sumber aplikasi tidak berubah. CLI dan RPC
hanya melaporkan keberhasilan untuk aplikasi yang telah dipastikan online; periksa peluncuran
yang gagal atau sedang berlangsung sebelum mencoba lagi.

| Perintah | Hasil |
| --- | --- |
| `omnitron sdk init` | Siapkan hook pnpm workspace konsumer dan lockfile distribusi |
| `omnitron sdk dev [checkout]` | Pilih SDK lokal dan pantau perubahannya; `--stack <name>` mengaktifkan penyegaran aplikasi lokal yang dipantau |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Bangun SDK, jalankan working tree lokal yang terhenti pada infrastruktur yang telah ditinjau, lalu lanjutkan pemantauan. Tambahkan `--no-watch` untuk sekali jalan. |
| `omnitron sdk status [--stack <name>]` | Verifikasi impor dan tampilkan sumber aktif. Untuk sebuah stack, bandingkan output SDK serta generasi owner saat ini dengan tanda terima penyegaran yang tercatat. Mendukung opsi global `--json`. |
| `omnitron sdk prepare [checkout] --check` | Periksa apakah pemilihan pengembangan berikutnya memerlukan snapshot pemulihan. Hilangkan `--check` untuk menyimpannya sementara konsumer masih melayani permintaan. |
| `omnitron sdk reconcile --stack <name> --check` | Periksa peluncuran SDK yang tercatat terhadap owner. Hilangkan `--check` untuk mengonfirmasi peluncuran yang telah diakui. |
| `omnitron sdk adopt --stack <name> --check` | Dengan konsumer dalam keadaan berhenti, tinjau file saat ini. `--review <digest>` menerima status yang ditinjau dan menyimpan percobaan sebelumnya yang tidak pasti di dalam riwayat. |
| `omnitron sdk registry` | Pulihkan instalasi registry yang dibekukan |
| `omnitron sdk vendored` | Pulihkan arsip SDK yang di-commit dan verifikasi integritas lockfile, file terinstal, serta paket transitifnya |
| `omnitron sdk recover [--stack <name>]` | Pulihkan byte SDK dan binding dependensi yang dipertahankan tanpa membangun ulang atau menginstal |

Setiap perintah menerima `--project-dir <path>`. Pemilihan pengembang bersifat lokal pada mesin.
Watcher berjalan di latar depan `sdk dev`; menyimpan pemilihan tidak
membuat watcher latar belakang. Biarkan perintah tersebut tetap berjalan atau lanjutkan kembali setelah keluar.

`recover` memerlukan transisi yang dipertahankan dengan kepemilikan file terverifikasi dan
aplikasi sumber yang dihentikan. Dengan `--stack`, perintah ini juga memeriksa stack lokal bernama tersebut. Perintah ini
menolak menimpa suntingan yang tidak terkait atau output yang kepemilikannya tidak tercatat
sebelum build atau instalasi yang terputus. Pemulihan hanya mengembalikan byte dan binding; ini
tidak memulai ulang aplikasi atau memastikan kesiapannya. Periksa `sdk status`
dan status stack yang telah ditinjau sebelum melanjutkan pekerjaan.

Mulai Omnitron 0.4.9, `sdk status` juga memverifikasi input build Turbo saat ini,
produsen Node native, dan digest output. Perintah ini melaporkan build sebagai terkini hanya
jika semuanya cocok dengan checkpoint build yang tersimpan. Sumber atau dependensi yang berubah,
build yang tidak lengkap, atau checkpoint yang lebih lama memerlukan `sdk dev` untuk membangun ulang; inspeksi
tidak pernah menginstal, membangun, atau memulai ulang aplikasi.

Pemantauan SDK menggunakan Xec Loader untuk observasi sistem file. Mulai Omnitron 0.4.9, direktori yang dipantau dan file bersama mengikuti grafik tugas Turbo; input Turbo menentukan apakah suatu perubahan memerlukan build. Deklarasikan input build di Turbo, termasuk generator dan konfigurasi bersama. Root pemantauan yang tidak didukung atau tidak terbatas menghasilkan galat eksplisit. Penyimpanan atomik terdeteksi, perubahan digabungkan, dan suntingan yang dilakukan selama proses build akan diproses setelahnya. Output yang dihasilkan dan dependensi yang terinstal tidak memicu loop build ulang. Pembatalan menutup watcher dan menunggu build yang aktif selesai.
Lihat [pengembangan SDK lokal dan deployment registry](./releases.md#local-sdk-development-and-registry-deployments).

## Manajemen proyek {#project-management}

Sebuah *proyek* adalah satu repositori dengan banyak stack bernama. Daftarkan repositori
sekali saja; konfigurasi subdirektori menyumbangkan stack ke owner tersebut. Lihat
[proyek dan stack](./projects.md) untuk komposisi dan konsolidasi yang aman.

| Perintah | Efek |
| ------- | ------ |
| `omnitron project add <name> <path>` | Daftarkan repositori sekali |
| `omnitron project configuration list <project>` | Tampilkan daftar sumber konfigurasi yang dimiliki |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Impor setiap stack sumber; opsi `--registration` mempertahankan namespace yang lebih lama |
| `omnitron project configuration detach <project> <name>` | Pulihkan sumber yang diimpor sebagai registrasi mandiri tanpa memulai ulang aplikasi |
| `omnitron project topology` (proyek opsional, `--stack <name>`) | Dependensi yang dikonfigurasi dan peringatan cakupan; mendukung opsi global `--json` |
| `omnitron project list` (alias `proj list`) | Tampilkan daftar proyek terdaftar |
| `omnitron project remove <name>` | Hapus registrasi (tidak menghapus file) |
| `omnitron project scan` | Pindai bootstrap aplikasi dan laporkan kebutuhan infrastrukturnya |

Alias: `omnitron proj` berfungsi sama dengan `omnitron project`.

## Manajemen stack {#stack-management}

Sebuah *stack* adalah lingkungan bernama di dalam proyek (nilai
umumnya: `dev`, `staging`, `prod`). Stack membatasi cakupan deployment dan
infrastruktur ke subset aplikasi milik proyek tersebut.

| Perintah | Efek |
| ------- | ------ |
| `omnitron stack list [-p project]` (alias `stacks list`) | Semua stack di seluruh proyek (filter dengan `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Buat stack baru (`-t, --type local\|remote\|cluster`, bawaan `local`; `-a, --apps` nama dipisahkan koma atau `all`, bawaan `all`) |
| `omnitron stack delete <project> <stack>` | Hapus stack |
| `omnitron stack status <project> <stack>` | Status per aplikasi di dalam stack |
| `omnitron stack progress <project> [stack]` | Observasi transfer jarak jauh terbaru per stack, node, dan aplikasi, termasuk ID operasi dan ID rilis apa pun |
| `omnitron stack diagnose <project> <stack>` | Pemeriksaan prasyarat baca-saja dan perubahan yang direncanakan sebelum dijalankan |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | Pratinjau atau konfirmasi administrator atas [observasi kontainer yang dipertahankan](#revalidate-local). Membiarkan aplikasi tetap berhenti atau berjalan sesuai kondisi saat ditemukan. |
| `omnitron stack prepare-release <project> <stack> <release>` | Ambil rilis yang belum ada dari penyimpanan yang dikonfigurasi, periksa penerimaan target, dan siapkan arsip pada stack lokal |
| `omnitron stack start <project> <stack> [--release <id>]` | Jalankan stack. Rilis eksplisit menjadi pilihan lokal yang persisten. Pemulaian berikutnya akan menggunakannya kembali. |
| `omnitron stack start <project> <stack> --working-tree` | Jalankan stack lokal yang terhenti dari sumber terdaftarnya dan hapus pilihan rilisnya. Stack khusus rilis menolak opsi ini. |
| `omnitron stack resume <project> <stack>` | Lanjutkan rilis yang dipertahankan pada node dalam penghentian cluster yang terkonfirmasi. Hasil parsial dan belum terkonfirmasi keluar dengan kode bukan nol. Periksa setiap node dalam output `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--dry-run] [--review <digest>]` | Periksa setiap target dengan `--dry-run`. Perilaku bawaan menghentikan aplikasi dan kontainer, sambil mempertahankan volume. Tambahkan `--keep-infrastructure` untuk menghentikan aplikasi sambil mempertahankan kontainer dan kepemilikan. Gunakan mode dan digest yang sama untuk eksekusi. |
| `omnitron stack runtime <project> <stack>` | Tampilkan detail runtime (kontainer, port) |

Penghentian pemeliharaan khusus aplikasi juga menonaktifkan pelanjutan aplikasi otomatis
dan mempertahankan rilis yang dipilih. Memulai ulang backend atau owner tidak akan menjalankannya
lagi; gunakan `stack start` secara eksplisit. Kedua mode penghentian berbagi izin,
peninjauan, pembatas eksekusi, dan tanda terima per node yang sama. Node jarak jauh lawas yang tidak dapat
mengonfirmasi retensi akan memblokir persiapan alih-alih menerima fallback yang bersifat merusak.
Lihat [penghentian stack terkonfirmasi](./projects.md#confirmed-stack-stops).

### Setelah restart Docker lokal {#revalidate-local}

Jika kontainer yang sama kembali sehat tetapi generasi yang diamati
berubah, administrator dapat meninjau bukti pada backend yang sedang berjalan.
Hal ini memerlukan stack lokal terdaftar yang memiliki infrastrukturnya sendiri,
alokasi yang dipertahankan, dan persetujuan startup preserve yang sudah ada.

```bash
omnitron --json stack revalidate sample dev
```

Bandingkan proyek, stack, ID kontainer, dan perubahan pada pratinjau.
Periksa `data.launch` sebelum memutuskan apakah akan mengonfirmasi.

| Apa yang berubah? | `data.launch` | Efek konfirmasi |
| --- | --- | --- |
| Persetujuan masih cocok | `unchanged` | Persetujuan peluncuran yang tersimpan tetap berlaku saat ini. |
| Hanya observasi native yang berbeda | `renew` | Omnitron memperbarui persetujuan menggunakan observasi tersebut. |
| Peluncuran sebelumnya tidak dapat direproduksi dari bukti baru | `separate-review-required` | Pemantauan menerima observasi baru. Peluncuran yang tersimpan tetap tidak berubah. |

Jika startup memerlukan peninjauan tersendiri, periksa dengan
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Untuk mengonfirmasi, berikan nilai `data.digest` yang persis sama ke
`omnitron stack revalidate sample dev --review <digest>`. Perintah ini akan memeriksa
kontainer lagi. Kontainer pengganti atau owner, konfigurasi,
maupun binding ingress yang berubah akan memblokir konfirmasi. Kedua langkah tersebut tidak menjalankan aplikasi,
melakukan provisi kontainer, memilih rilis, ataupun menjalankan migrasi.

### Mulai ulang dengan infrastruktur yang dipertahankan {#restart-with-preserved-infrastructure}

Untuk rilis yang dipertahankan, periksa startup preservasi sebelum eksekusi:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Setelah penghentian yang ditinjau, gunakan digest yang dikembalikan untuk startup yang persis sama tersebut:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Startup preservasi memeriksa ulang penerimaan rilis dan bukti infrastruktur native.
Langkah ini melewati provisi, penyiapan, migrasi, unggahan statis, dan provisi
lingkungan; ketidakcocokan akan menolak startup. Perubahan runtime atau jalur instalasi
dapat membatalkan validitas digest sebelumnya, sehingga memerlukan peninjauan baru.

`stack stop --keep-infrastructure` secara persisten memilih kebijakan preservasi. Startup
biasa atau autostart tidak dapat menggantinya secara diam-diam dengan rekonsiliasi. `--infrastructure reconcile`
yang eksplisit merupakan operasi provisi, penyiapan, dan migrasi yang ditinjau secara terpisah. Lihat [kepemilikan infrastruktur](./infrastructure.md#infrastructure-ownership)
untuk batasan tanggung jawab.

Sebelum startup pertama atau setelah mengubah lingkungan:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Laporan yang sama muncul di **Stacks → Diagnose** pada Console. JSON menyertakan
`checkedAt`, `durationMs`, `status`, `checks` terstruktur, dan cakupan `deferred`
eksplisit. Kode keluar `0` berarti pemeriksaan prasyarat lolos, kemungkinan dengan rencana
pembuatan/pengunduhan; `1` berarti ditemukan penghalang; `2` berarti bukti tidak lengkap
atau permintaan gagal. Pemeriksaan prasyarat yang berhasil tidak menjamin migrasi basis data
atau startup aplikasi. Tidak ada provisi atau migrasi yang dilakukan.

Pemeriksaan Docker lokal mencakup kepemilikan kontainer yang dideklarasikan, perubahan spesifikasi,
kesehatan, ketersediaan image dan named volume, bind mount, serta konflik port host.
Pemeriksaan target-host jarak jauh tetap tidak lengkap secara eksplisit; `infra inspect` dan
`node check` menyediakan bukti pelengkap. Konfigurasi proyek adalah konfigurasi yang
dimuat oleh daemon; muat ulang setelah menyunting file konfigurasi proyek.

### Pindahkan stack yang terhenti ke node yang ditinjau {#move-a-stopped-stack}

| Perintah | Apa yang ditetapkannya |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Tangkap deklarasi deployment portabel pada mesin build yang memenuhi kualifikasi. |
| `omnitron stack review-host-bindings <project> <stack>` | Baca konfigurasi host publik dan digest unit untuk rilis dan penerima. |
| `omnitron host-config attest <profile>` dan `omnitron host-config receive <ticket>` | Buktikan keabsahan konfigurasi privat yang terinstal dan otorisasi instalasi pasif berumur pendek pada penerima Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Instal konfigurasi host yang ditinjau menggunakan tiket penerima. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Periksa subalamat mainnet Monero yang diterbitkan terhadap dompet menggunakan sidik jari bergaram yang dibaca dari input standar. |
| `omnitron stack select-placement <project> <stack>` | Tinjau rilis dan penerima stack yang terhenti. Memberikan digest yang dikembalikan ke `--review` akan mencatat penempatan tersebut. |

Keputusan penempatan mengidentifikasi tujuan. Verifikasi kesehatan runtime dan data aplikasi setelah peluncuran. [Siklus hidup rilis](./releases.md)

## Siklus hidup aplikasi {#app-lifecycle}

`omnitron watch` mengontrol pengamatan sumber untuk satu aplikasi. Gunakan `omnitron watch status <app>` untuk memeriksa pendaftarannya, `omnitron watch suspend <app>` untuk menahannya sementara proses tetap berjalan, dan `omnitron watch resume <app> <receipt>` untuk memulihkan pendaftaran tersebut guna perubahan di masa mendatang.

Perintah-perintah ini menerima argumen `[app]`. Tanpa argumen aplikasi, perintah
akan beroperasi pada **semua** aplikasi yang dikelola.

`start`, `stop`, dan `restart` menggunakan keluaran teks di versi 0.4.9. Perintah-perintah tersebut menolak `--json` dan
`OMNITRON_OUTPUT=json` sebelum memulai tindakan. Gunakan `omnitron list --json`
untuk pengamatan terstruktur atas status aplikasi yang dihasilkan.

| Perintah | Efek |
| ------- | ------ |
| `omnitron start [app]` | Memulai aplikasi bernama tertentu melalui daemon yang sedang berjalan. Start di seluruh armada juga dapat memulai daemon yang berhenti. |
| `omnitron stop [app] [-f]` | Menghentikan aplikasi yang dipilih. Berikan `--force` untuk meminta penghentian paksa. |
| `omnitron restart [app]` | Hentikan + mulai |
| `omnitron reload [app]` | Memuat ulang aplikasi tersupervisi bernama tertentu satu proses anak dalam satu waktu. Aplikasi klasik akan dimulai ulang. Perintah massal saat ini memicu restart penuh. |

Gunakan nama aplikasi lengkap seperti `omnitron start project/test/api` atau `omnitron stop project/test/api` untuk membatasi permintaan pada satu grup proses. Aplikasi yang sudah ada menggunakan definisi peluncuran terdaftarnya, termasuk setelah pemuatan ulang proyek. Nama pendek yang digunakan bersama oleh dua stack mengharuskan operator memilih nama lengkapnya. Ketika handle terdaftar tidak ada, start dan restart menerima deklarasi dari proyek dan stack yang cocok. Jika start bernama tertentu tidak dapat menjangkau daemon, perintah akan keluar dengan galat. Memulai daemon dengan `omnitron up` juga dapat memulai stack yang dikonfigurasi. Gunakan `omnitron stop all` untuk menargetkan setiap aplikasi yang dikelola. Operasi ini memerlukan daemon yang responsif. Start dan stop melaporkan kegagalan koneksi dengan kode keluar bukan nol. Di versi 0.4.9, restart dapat mengembalikan kode keluar 0 setelah melaporkan daemon yang tidak tersedia; konfirmasikan status aplikasi yang diamati alih-alih hanya mengandalkan kode keluar tersebut. Jika koneksi terputus setelah mengirim permintaan, periksa `omnitron list` sebelum mencoba lagi. Gunakan `omnitron down` untuk mematikan daemon secara eksplisit.

Perintah `stop` bernama tertentu mengontrol grup proses saat ini; perintah ini **tidak** menyimpan
pengecualian aplikasi secara persisten di dalam stack yang diaktifkan. Start stack berikutnya atau pemulihan boot
dapat memulai aplikasi itu kembali. Jangan gunakan tanda terima stop yang berhasil sebagai
jaminan bahwa port atau identitas beban kerja tetap tersedia untuk penggantinya.
`stack stop` mencatat intensi yang tahan lama untuk **seluruh stack**; perintah ini bukan pengganti
untuk mengecualikan satu aplikasi sementara saudara-saudaranya tetap aktif.
[Kontrak owner tercakup](./backend-handoff.md#owner-compatibility) menyediakan
pagar pembatas tingkat rendah, tetapi siklus hidup per-aplikasi publik belum mengekspos
jaminan tersebut.

## Informasi {#information}

| Perintah | Efek |
| ------- | ------ |
| `omnitron list` (alias `ls`) | Satu baris per aplikasi, lalu satu baris per proses topologi |
| `omnitron status` | Ringkasan seluruh daemon (aplikasi, uptime, leader, infra) |
| `omnitron config [--json]` | Mencetak konfigurasi ekosistem yang terselesaikan |
| `omnitron init [--force]` | Menulis starter di direktori saat ini. Menimpa konfigurasi yang ada memerlukan konfirmasi atau `--force` secara eksplisit. |
| `omnitron init --existing --check` | Pratinjau deklarasi kerangka kerja dan konfigurasi untuk paket atau workspace yang sudah ada. |
| `omnitron init --existing` | Menulis konfigurasi aplikasi dan stack kosong untuk pendaftaran. |

Membatalkan prompt penimpaan dengan Ctrl+C mempertahankan konfigurasi yang ada dan keluar dengan status `130`. Penggantian noninteraktif memerlukan `--force`. Mulai Omnitron 0.4.15, `--automation`, `--database`, dan `--service` memilih kapabilitas independen untuk [starter proyek](./projects.md#choose-a-project) baru. Untuk workspace yang sudah ada, ikuti [panduan pendaftaran](./projects.md#bring-an-existing-project).

**Membaca baris anak pada `omnitron list`.** Setiap baris yang menjorok ke dalam adalah
satu entri dari topologi proses aplikasi, dan dua kolomnya menyampaikan
sesuatu yang tidak dapat disampaikan oleh satu angka saja.

Entri pool — yang mendeklarasikan `instances > 1` — menjalankan beberapa
proses dan barisnya mencetak salah satu PID mereka, sehingga juga mencetak
jumlah worker aktifnya: `transform (worker) ×2`. Ketika jumlah tersebut
menyimpang dari apa yang dideklarasikan topologi, nilainya ditampilkan sebagai `×1/2` dalam
warna kuning; `doctor` melaporkan penyimpangan yang sama sebagai temuan.

`RST` menampilkan `-`, bukan `0`, ketika tidak ada yang menghitung restart baris tersebut.
Supervisor menyimpan jumlah restart per anak, dan pool bukanlah
anak supervisor, sehingga untuk baris pool jawaban yang jujur adalah bahwa hal itu
tidak dilacak. `0` akan membuat "tidak pernah di-restart" dan "tidak dihitung"
terlihat identik.

`UPTIME` adalah uptime dari proses yang PID-nya dicetak pada baris tersebut —
bukan milik aplikasi. Anak yang dimulai ulang satu jam yang lalu di bawah aplikasi yang
telah aktif selama seminggu akan terbaca satu jam.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Perintah ini menggunakan kolektor terbatas yang sama dengan Console **System**. Node bernama tertentu dikueri melalui mesh terautentikasi. JSON menyertakan target, waktu pengumpulan, kelengkapan, dan snapshot lengkap. Periksa `snapshot.unanswered` untuk kegagalan per-kolektor. Kode keluar 1 menunjukkan pembacaan yang tidak tersedia, kedaluwarsa, atau parsial, atau jam host yang terlalu jauh di depan. JSON tetap berisi setiap pengukuran yang berhasil.

Start stack juga mengekspos hasilnya dalam JSON. `outcome: "confirmed"` memerlukan stack yang berjalan, setiap aplikasi yang dilaporkan dalam keadaan online, dan tidak ada infrastruktur atau node yang hilang. Balasan parsial menyertakan sumber daya yang terdampak dan menetapkan kode keluar 1. Batas waktu transport membuat hasilnya tidak terkonfirmasi. Periksa stack dan riwayat deployment sebelum mengulangi permintaan.

## Pemantauan {#monitoring}

Mode residen menggunakan layanan owner dan backend guardian yang independen. Lihat [penggantian backend](./backend-handoff.md#independent-os-supervision) untuk persiapan, pemulihan crash, cakupan sistem, dan batasan kegagalan owner.

### `omnitron logs [app]` {#omnitron-logs-app}

Mengikuti log secara langsung. Kosongkan `[app]` untuk membaca log milik daemon itu sendiri.

| Opsi | Efek |
| ------ | ------ |
| `-f, --follow` | Mengalirkan entri baru |
| `-n, --lines <N>` | Menampilkan N entri terakhir (bawaan `50`) |
| `-l, --level <lvl>` | Tingkat keparahan minimum untuk `trace`, `debug`, `info`, `warn`, `error`, atau `fatal`. Gunakan `unknown` atau level yang ditentukan aplikasi untuk kecocokan persis. |
| `-g, --grep <pattern>` | Menyaring berdasarkan regex pesan |
| `--file` | Membaca dari file log (fallback otomatis saat daemon offline) |
| `--node <name-or-id>` | Membaca catatan tereplikasi dari satu node jarak jauh terdaftar; tidak pernah melakukan fallback ke file lokal |

Gunakan handle aplikasi lengkap untuk diagnostik produksi:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` menyelesaikan nama node atau awalan ID unik melalui registri dan menggunakan
kontrak `OmnitronLogs.streamLogs` yang sama dengan Console. `--node` dan `--file`
bersifat saling eksklusif. Kosongkan `--node` untuk mesin lokal. Keluaran JSON mencatat
sumber dan node; hasil kosong tidak memastikan bahwa tidak ada permintaan yang terjadi.

### `omnitron monit` {#omnitron-monit}

Dasbor TUI langsung — aplikasi terminal yang menampilkan CPU /
RSS / jumlah restart per proses secara waktu nyata. Keluar dengan `q`.

### `omnitron health [app]` {#omnitron-health-app}

Laporan kesehatan komposit dari indikator `titan-health`.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Snapshot dari penghitung CPU / memori / latensi / RPC saat ini.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Memeriksa kesehatan yang dilaporkan aplikasi, kesiapan yang dideklarasikan, dan ketersediaan HTTP/TCP.
Proses yang aktif atau HTTP 200 tidak dapat mengesampingkan pemeriksaan aplikasi yang gagal. Tanpa
nama aplikasi, mencakup setiap aplikasi lokal dan infrastruktur stack yang dideklarasikan.

Gunakan `omnitron --json health-check [app]` untuk laporan terstruktur yang sama. Baik
mode manusia maupun JSON keluar dengan status 1 ketika ada pemeriksaan yang terdegradasi atau tidak sehat;
keluaran JSON mempertahankan masing-masing pemeriksaan beserta alasannya.

### `omnitron discover` {#omnitron-discover}

Memindai Docker + SSH pada host yang dikenal untuk proses yang dikelola Omnitron
yang belum ada di registri. Berguna saat bermigrasi di dalam armada yang
sudah ada.

## Penskalaan {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Mengubah ukuran satu pool proses yang dideklarasikan dalam aplikasi bootstrap yang sedang berjalan. Nama
proses wajib diisi; aplikasi klasik dan proses singleton tidak dapat diubah ukurannya.
Jumlahnya harus berupa bilangan bulat aman positif. Pool tetap menerima 1 hingga
`maxInstances` yang dikonfigurasi (ukuran yang dideklarasikan saat tidak ada maksimum yang dikonfigurasi).
Pool otomatis mempertahankan ukuran awal yang dideklarasikan sebagai minimum dan menggunakan
maksimum yang dikonfigurasi, atau empat kali ukuran awalnya jika diabaikan.

Ini mengubah keanggotaan runtime hingga restart. Perintah ini tidak menulis ulang konfigurasi
aplikasi; restart mengembalikan ukuran yang dideklarasikan, dan penskalaan otomatis tetap
aktif. Hasilnya melaporkan jumlah yang diamati pada pool yang dipilih. Untuk agen,
`omnitron --json scale <app> <count> --process <name>` mengembalikan permintaan,
pengamatan, dan `lifetime: "until-restart"`. Jika permintaan yang dikirimkan mengalami batas waktu atau
hasilnya tidak diketahui, periksa pool tersebut sebelum mencoba lagi.

Owner harus mengiklankan `processPoolResize@1`. Owner yang lebih lama menolak permintaan
tanpa mengubah aplikasi. Memperbarui backend saja tidak menambahkan kapabilitas ini
ke owner yang sedang berjalan.

## Diagnostik {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Satu pemindaian menyeluruh atas seluruh instalasi, melaporkan masalah beserta bukti yang mengidentifikasinya dan perintah untuk memperbaikinya.

Perintah ini membaca basis data secara langsung alih-alih melalui daemon, karena daemon yang skemanya hilang masih dapat menjawab RPC dengan baik.

**Yang diperiksa.** Setiap `id` temuan diawali dengan area asalnya, sehingga tabel berikut merupakan daftar yang sama dengan yang digunakan oleh output:

| Area | Yang diperiksa |
| ---- | -------------- |
| `daemon` | Apakah daemon merespons, seberapa cepat, apakah baru saja dimulai ulang, apakah sedang mengagregasi metrik |
| `app` | Aplikasi terkelola beserta sub-prosesnya, dan port yang diklaim terhadap port tempatnya merespons |
| `disk` | Ruang kosong pada sistem berkas instans serta kesehatan RAID Linux atau NVMe. [Periksa peringatan penyimpanan](./diagnostics.md#host-storage-health). |
| `infra` | Kontainer infrastruktur, kesehatannya, port yang dipublikasikan, dan kontainer yang terlepas dari stack |
| `db` | Keterjangkauan, tabel yang dibutuhkan daemon, migrasi yang tertunda, serta tabel yang membengkak alih-alih sekadar berukuran besar |
| `build` | Sumber yang lebih baru daripada hasil build-nya, sumber yang belum pernah di-build, dan daemon yang lebih lama daripada build yang sedang dijalankannya |
| `webapp` | Apakah console sedang disajikan dan apakah proxy-nya menjangkau daemon |
| `logs` | Satu pesan yang mendominasi galat hari itu; pengulangan yang mendominasi saat tidak ada satu pesan pun yang mendominasi; baris yang disimpan dua kali; operasi yang dicoba ulang tanpa batas |
| `alerts` | Aturan peringatan yang diaktifkan tetapi ekspresinya tidak akan pernah terpicu |
| `metrics` | Apakah ada pembacaan CPU atau memori yang masuk sama sekali |
| `project` | Konfigurasi setiap proyek terdaftar, dibaca langsung dari berkas alih-alih dari daemon |
| `auth` | Metode RPC mana saja yang menjawab tanpa kredensial, dan apakah daemon dapat dijangkau dari luar host ini |
| `doctor` | Pemeriksaan yang gagal karena masalahnya sendiri, sehingga celah pemeriksaan tidak pernah tersembunyi |

| Opsi | Efek |
| ---- | ---- |
| `--json` | Output yang dapat dibaca mesin (lihat di bawah) |

Kode keluar adalah `1` apabila ada temuan dengan tingkat keparahan `error`, sehingga dapat berfungsi sebagai gerbang CI.

**Arti "tidak ada masalah yang ditemukan".** Pemeriksaan yang tidak dapat dijalankan dilaporkan secara terpisah dari pemeriksaan yang berhasil dijalankan dan tidak menemukan apa pun:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Basis data yang tidak dapat dijangkau menggagalkan lima pemeriksaan sekaligus, dan daemon yang tidak merespons menggagalkan tujuh pemeriksaan. Tanpa bagian tersebut, celah pemeriksaan yang senyap dan hasil yang bersih akan tercetak identik, padahal keduanya mengarahkan operator ke tindakan yang berlawanan.

Pada `--json`, pembedaan yang sama diwakili oleh dua field:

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

`ok` berarti "tidak ada yang ditemukan"; `complete` berarti "semuanya telah diperiksa". Gerbang yang hanya membaca `ok` tidak dapat membedakan instalasi yang sehat dari instalasi yang belum diperiksa.

Temuan membawa `id` yang stabil — `db.unreachable`, `app.port-unreachable`, `infra.detached`, `build.stale-sources`, `auth.anonymous-surface`, `logs.retry-loop`, `project.config-unloadable`, dan sebagainya. Entri `skipped` menyebutkan id yang semestinya dilaporkan oleh pemeriksaan tersebut, atau `prefix.*` jika satu pemeriksaan melaporkan beberapa id.

`project.config-unloadable` penting untuk diketahui sebelum Anda memerlukannya: daemon menolak untuk mulai dengan konfigurasi yang tidak dapat dimuat, alih-alih berjalan tanpa aplikasi sama sekali, sehingga temuan ini sama dengan pesan yang akan Anda lihat jika `omnitron up` gagal di direktori proyek tersebut. Pemeriksaan ini membaca berkas secara langsung alih-alih bertanya kepada daemon, karena daemon yang masih memegang konfigurasi yang dimuat beberapa jam lalu tidak dapat memberi tahu bahwa berkas tersebut telah disunting setelahnya.

### `omnitron inspect <app>` {#omnitron-inspect-app}

Diagnostik mendalam untuk sebuah aplikasi — layanan yang diekspos, rincian memori, dan permintaan yang tertunda.

| Opsi | Efek |
| ---- | ---- |
| `--graph` | Render grafik dependensi DI langsung alih-alih memori/layanan |
| `--format <mermaid|dot|json>` | Format grafik (bawaan `mermaid`) |
| `--focus <token>` | Batasi grafik pada satu token beserta closure-nya |
| `--direction <ancestors|descendants|both>` | Arah closure (bawaan `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Memanggil metode RPC pada aplikasi terkelola:

```bash
omnitron exec api users findById u_42
```

Argumen diurai sebagai JSON jika menyerupai JSON; jika tidak, diperlakukan sebagai string.

### `omnitron env <app>` {#omnitron-env-app}

Menampilkan variabel lingkungan yang telah diselesaikan untuk sebuah aplikasi (setelah menggabungkan penimpaan tingkat proyek / stack / per-aplikasi).

## Daemon jarak jauh {#remote-daemons}

Gunakan [pemeriksaan peran dan proses](#check-a-running-node) yang sama untuk node lokal maupun jarak jauh.

| Perintah | Efek |
| -------- | ---- |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Daftarkan remote (port bawaan `9700`) |
| `omnitron remote remove <alias>` | Hapus pendaftaran |
| `omnitron remote list` | Daftar semua remote yang terdaftar |
| `omnitron remote status <alias>` | Periksa peran yang sedang berjalan, observasi owner, dan proses aplikasi |

## Operasi armada {#fleet-operations}

Agregasi di seluruh remote (serta daemon lokal).

| Perintah | Efek |
| -------- | ---- |
| `omnitron fleet status` | Status di seluruh armada |
| `omnitron fleet health` | Kesehatan di seluruh armada |
| `omnitron fleet metrics` | Metrik teragregasi di seluruh armada |

Untuk sistem Linux yang terdaftar, ikuti [pengiriman dan transisi](./cluster.md#linux-system-delivery).
Untuk aset aplikasi, lihat [penyiapan dan publikasi gateway](./releases.md#prepare-gateway).

## Klaster (pemilihan leader) {#cluster-leader-election}

| Perintah | Efek |
| -------- | ---- |
| `omnitron cluster status` | Otoritas terkonfirmasi, alasan, kesegaran lease, epoch, dan operasi yang dibatasi oleh penerima. Mendukung `--json` |
| `omnitron cluster step-down` | Lepaskan lease saat ini sebagai administrator |

Operasi klaster memerlukan `cluster.enabled: true` pada konfigurasi daemon.

## Rahasia (terenkripsi saat disimpan) {#secrets-encrypted-at-rest}

| Perintah | Efek |
| -------- | ---- |
| `omnitron secret set <key>` | Simpan rahasia menggunakan input terminal tersembunyi atau stdin |
| `omnitron secret set <key> --stdin` | Input stdin eksplisit untuk otomatisasi |
| `omnitron secret get <key>` | Baca rahasia yang telah didekripsi |
| `omnitron secret list` | Daftar semua kunci (nilai disembunyikan) |
| `omnitron secret delete <key>` | Hapus rahasia |

Daemon menyimpan amplop terenkripsi di penyimpanan status SQLite-nya; `~/.omnitron/secrets.enc` yang lama merupakan sumber migrasi lawas. Daemon yang sedang berjalan memegang kendali penulisan ke vault. Penulisan RPC yang ditolak tidak pernah beralih menjadi perubahan langsung pada berkasnya.

Kosongkan nilai untuk memasukkannya tanpa gema di terminal, atau salurkan dari sumber yang aman melalui stdin. Input dibatasi hingga 64 KiB; satu LF atau CRLF di akhir akan dihapus. Input kosong dan sumber posisional/`--stdin` yang saling bertentangan akan ditolak. Nilai posisional tetap kompatibel, tetapi memunculkan peringatan karena riwayat shell dan argumen proses dapat mengeksposnya. `secret get` sengaja mencetak nilai; gunakan hanya apabila output tersebut memang diinginkan.

Simpan referensi di konfigurasi proyek, misalnya `settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Referensi membatasi aplikasi mana yang menerima nilai tersebut. Jangan meletakkan kredensial di berkas sumber, bundel frontend, atau argumen perintah. Enkripsi saat disimpan tidak menghilangkan keharusan untuk melindungi frasa sandi vault, cadangan status, dan akun host.

Deployment jarak jauh mengirimkan konfigurasi yang telah diselesaikan serta lingkungan migrasi melalui saluran stdin SSH milik Xec, alih-alih menyematkan kredensial pada argumen perintah. Lease deployment yang ada tetap memagari operasi tersebut. Konfigurasi node diwujudkan dalam berkas privat (0600) agar aplikasi dapat dimulai ulang secara independen dari pengontrol; administrator host tersebut dapat membacanya. Output migrasi menggunakan penyunting diagnostik umum, namun aplikasi tetap harus menghindari mencetak nilai rahasia secara langsung. Migrasi yang gagal atau terhenti tidak dicoba ulang secara otomatis: periksa ledger-nya sebelum memutuskan apakah akan menjalankannya kembali.

## Deployment {#deployment}

### Deployment stack dan rollback {#stack-deployment-and-rollback}

Lakukan deploy rilis yang telah di-build dengan `omnitron stack start <project> <stack> --release <id>`.
Untuk kembali ke rilis sebelumnya, gunakan alur kerja yang sama dengan ID sebelumnya yang telah ditinjau. Admisi, pemeriksaan transfer yang berlaku, dan kesiapan tetap diterapkan. Untuk stack lokal, lihat [Sematkan stack lokal](./releases.md#pin-a-local-stack) untuk persiapan, peralihan terkendali, dan rollback.

`omnitron deploy app` dan `omnitron rollback` dipertahankan sebagai perintah penolakan: keduanya keluar dengan kode bukan nol tanpa mengubah aplikasi. Jalur per-aplikasi yang lama dapat memulai ulang kode saat ini, tetapi tidak dapat memasang versi yang diminta maupun memulihkan artefak sebelumnya. Mutasi RPC yang bersangkutan juga menolak sebelum terjadi perubahan basis data atau proses. Tidak ada peluncuran rolling, blue-green, maupun canary yang tersirat dari diterimanya label strategi pada catatan historis.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Build artefak aplikasi tanpa mengirim atau memulainya. Untuk melakukan build rilis lengkap dengan commit sumber, manifes, dan gerbang, gunakan `omnitron release build`.

## Tor {#tor}

### `omnitron tor` {#omnitron-tor}

Menampilkan alamat onion hidden-service Tor untuk stack yang sedang berjalan. Perintah tingkat atas; tanpa flag.

## Infrastruktur {#infrastructure}

Kelola kontainer infrastruktur (Postgres / Redis / MinIO / kustom) yang diprovisikan berdasarkan `omnitronConfig.infrastructure` masing-masing aplikasi.

| Perintah | Efek |
| -------- | ---- |
| `omnitron infra up` | Provisikan dan mulai semua layanan infrastruktur |
| `omnitron infra down` | Hapus kontainer yang dimiliki konfigurasi mandiri saat ini dan pertahankan volumenya. Opsi lawas `--volumes` ditolak. |
| `omnitron infra status [--stack <project>/<stack>]` (alias `infra ps`) | Periksa host ini, atau selesaikan stack terdaftar dan tampilkan kontainer lokal maupun observasi per-node jarak jauh. [Membaca inventaris](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Lihat log untuk satu atau semua layanan infrastruktur |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Buka shell PostgreSQL milik stack lokal atau jalankan SQL satu kali. Perintah ini mengembalikan status keluar klien. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Buka shell Redis milik stack lokal atau eksekusi perintah Redis di basis data yang dipilih. |
| `omnitron infra migrate [app] [--dry-run]` | Di ekosistem mandiri, selesaikan aplikasi yang dipilih ke skrip migrasi paket dan jalankan setiap paket satu kali sesuai urutan dependensi. Pratinjau daftar paket dengan `--dry-run`. Skrip yang gagal menghentikan rangkaian dan mengidentifikasi aplikasinya. |
| `omnitron infra reset --yes` | Buat ulang kontainer yang dimiliki menggunakan volume yang sudah ada. |

Mutasi infrastruktur langsung memerlukan instalasi mandiri. Untuk proyek yang mendeklarasikan stack bernama, gunakan siklus hidup proyek dan stack untuk memprovisikan atau menghapus kontainer. Node yang terdaftar memerlukan admisi melalui protokol siklus hidup klaster. Operasi kontainer langsung memverifikasi kepemilikan dan menggunakan ID Docker yang teramati sebelum penghapusan.

## Pipeline (otomatisasi Xec) {#pipelines-xec-automation}

| Perintah | Efek |
| -------- | ---- |
| `omnitron pipeline check <file>` | Validasi definisi JSON dan grafik dependensinya secara luring. |
| `omnitron pipeline list` | Daftar semua pipeline |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Buat definisi JSON, atau ganti revisi yang telah ditinjau tanpa menimpa suntingan bersamaan |
| `omnitron pipeline run <id> [--params-file <file>]` | Baca revisi saat ini dan kirimkan untuk dieksekusi |
| `omnitron pipeline status <runId> [--json] [--output]` | Periksa langkah, percobaan, status, dan secara opsional output yang tersimpan |
| `omnitron pipeline cancel <runId>` | Minta pembatalan dan tunggu eksekusi yang dimiliki selesai |

Semua metode RPC pipeline memerlukan `admin`. Parameter adalah data, bukan substitusi sumber. Eksekusi yang gagal, dibatalkan, maupun terhenti menghasilkan kode keluar perintah status bukan nol. Lihat [otomatisasi Xec](./automation.md) untuk definisi, batasan, dan perilaku pemulihan.

## Cadangan {#backups}

| Perintah | Efek |
| -------- | ---- |
| `omnitron backup create [database]` | Mencadangkan satu basis data, atau setiap basis data stack yang diprovisikan secara lokal jika tanpa argumen |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Mengambil isi objek saat ini dari satu bucket |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Mengambil identitas onion dari satu stack |
| `omnitron backup full` | Mengunjungi basis data stack, bucket MinIO yang dideklarasikan, kunci Tor, dan status daemon di host ini |
| `omnitron backup list` | Menampilkan daftar cadangan beserta ID, stack, target, dan bucket-nya |
| `omnitron backup restore <id>` | Memulihkan ke asal (origin) yang tercatat |
| `omnitron backup schedule <target> <cron>` | Menjadwalkan satu basis data, `all` basis data, atau satu sesi `full` |
| `omnitron backup schedules` | Menampilkan jadwal yang dikonfigurasi, hasil terbaru, dan eksekusi berikutnya |
| `omnitron backup unschedule <target>` | Menghapus jadwal |

Untuk mengecualikan satu basis data lokal dari eksekusi `all` atau `full` yang berulang, konfigurasikan
[pengecualian basis data terjadwal](./configuration.md#scheduled-database-exclusions)
pada daemon yang memiliki jadwal tersebut. `omnitron backup schedules` mengidentifikasi
basis data yang hanya tersedia untuk pencadangan manual. Keluaran JSON-nya mencakup
`scheduledDatabaseExclusions` yang dimuat dan `excludedDatabases` untuk setiap eksekusi. Perintah manual
`omnitron backup create catalog/dev/cache` tetap mengambil basis data yang dipilih.

Gunakan proyek dan stack secara eksplisit untuk pencadangan sumber daya. Infrastruktur yang dipertahankan
saat penulis aplikasi dihentikan tetap dapat dialamatkan. Daemon memverifikasi
kepemilikan kontainer dan menggunakan ID-nya yang tidak dapat diubah. Indeks arsip mencatat
proyek, stack, dan bucket; pemulihan menolak asal yang tidak tersedia alih-alih
memilih stack lain. Arsip lama tanpa metadata asal memerlukan tepat
satu target lokal yang memenuhi syarat. Arsip objek lama merujuk ke bucket `storage`.

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

Pembuatan dan pemulihan memerlukan administrator. Klien CLI dan Console berbagi kontrak Netron
`OmnitronBackups`; `createArtifactBackup` menerima
`{ project, stack, kind: 'storage-objects', bucket }` atau
`{ project, stack, kind: 'tor-keys' }`.

Eksekusi `full` melaporkan setiap target secara independen, termasuk inventaris bucket yang tidak dideklarasikan
dan kegagalan. Operasi ini mencakup sumber daya yang diprovisikan pada daemon penerima;
operasi ini tidak secara otomatis menghubungi daemon jarak jauh. Inventaris bucket MinIO berasal
dari `buckets` yang dideklarasikan stack. Pengambilan artifak eksplisit dapat menyebutkan bucket lain
pada layanan terprovisi yang sama.

Isi objek mengalir melalui pipeline cadangan bersama dengan konkurensi terbatas.
Setiap operasi memiliki direktori kredensial privat; kredensial tidak muncul dalam
argumen perintah host. Snapshot hanya dipublikasikan setelah transfer dan validasi
arsip. Perubahan inventaris selama penyalinan, nama objek yang tidak didukung, dan nama
yang bertabrakan pada sistem berkas portabel menyebabkan kegagalan eksplisit.

Arsip objek ini menyimpan byte saat ini, bukan riwayat versi S3, kebijakan,
metadata objek, atau tag. Eksekusi penuh bukanlah snapshot atomik lintas layanan.
Hentikan sementara penulis (quiesce writers) saat konsistensi aplikasi diperlukan. Pemulihan menimpa
kunci yang diarsipkan, membiarkan kunci lain tetap utuh, dan memerlukan bucket yang sudah ada. Jika pemulihan
terinterupsi, rekonsiliasi tujuan sebelum melanjutkan penulis.

Dump basis data menggunakan berkas staging privat dan satu tenggat waktu untuk proses lokal,
kompresi, penulisan berkas, dan publikasi. Anggaran transfer basis data default adalah
30 menit per dump atau pemulihan. Konfigurasikan pada setiap daemon, seperti dijelaskan dalam
[kebijakan pencadangan basis data](./configuration.md#database-backup-policy). Tujuan
dibuat secara eksklusif; berkas yang sudah ada tidak pernah ditimpa. Isi berkas dan
direktori induk disinkronkan sebelum publikasi yang berhasil diakui. Jika publikasi
atau pengindeksan tidak dapat dikonfirmasi, tujuan yang lengkap tetap dipertahankan dan pesan kesalahan
menyebutkan berkas serta ketidakpastiannya. Periksa jalur tersebut dan indeks cadangan sebelum
mengulang operasi.

Catatan `.meta.json` historis hanya dihapus setelah indeks SQLite mengonfirmasi
identitas dan metadata yang sama secara tahan lama. Kesalahan basis data, catatan yang berkonflik, atau
penghapusan berkas yang gagal mempertahankan sumber untuk percobaan ulang di kemudian hari. Ini melindungi indeks;
ini tidak memverifikasi bahwa arsip dapat memulihkan data aplikasinya.

Permintaan yang gagal, pengambilan parsial, dan eksekusi pengambilan yang kosong mengembalikan status
keluar CLI bukan nol. Pemulihan dan mutasi jadwal memerlukan pengakuan positif.
Perintah baca membedakan data diagnostik yang hilang dari indeks yang kosong dan tetap
menampilkan stack yang tidak tercakup saat belum ada cadangan atau jadwal. Eksekusi
terjadwal yang sebelumnya gagal tetap menjadi peringatan dalam kueri status yang sebaliknya berhasil.

`omnitron backup schedules` melaporkan anggaran transfer basis data efektif di samping
jadwal dan hasil terakhirnya; `--json` mengembalikan data diagnostik yang sama.
Anggaran yang kedaluwarsa adalah operasi yang gagal, bukan cadangan parsial yang berhasil.
Pemulihan PostgreSQL mengabaikan berkas startup `psql` pribadi dan berhenti pada kesalahan SQL
pertama. Baik kesalahan SQL maupun batas waktu tidak me-rollback pernyataan yang sudah diterapkan ke
target: pemulihan bukanlah satu transaksi tunggal. Biarkan penulis tetap berhenti dan
periksa tujuan sebelum memutuskan apakah akan memulihkan lagi atau memulihkan dengan cara
lain.

Klien Docker lokal yang keluar tidak membuktikan bahwa perintah di dalam kontainernya telah
berhenti. Pipeline melaporkan pembersihan yang belum terselesaikan alih-alih mengklaim penghentian.
Anggaran basis data berlaku untuk setiap dump atau pemulihan PostgreSQL pada daemon ini;
transfer S3 dan arsip Tor memiliki batas terpisah. Penimpaan per basis data dan
penghentian exec dalam kontainer yang terverifikasi belum diimplementasikan.

### Periksa dan rekonsiliasi satu operasi {#backup-operation-recovery}

**Tersedia sejak Omnitron 0.4.13.** Perintah ini mengekspos kontrak operasi
`OmnitronBackups` yang ada. Perintah ini menggunakan tanda terima yang sama dengan controller;
tidak ada registri pekerjaan CLI yang terpisah.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` mencantumkan percobaan pencadangan dan pemulihan yang belum selesai. Dengan UUID lengkap, perintah ini
membaca percobaan tersebut, termasuk riwayat terminalnya. Pemeriksaan bersifat hanya-baca.
Pembatalan dan rekonsiliasi memerlukan administrator dan revisi persis
yang diperiksa. Revisi yang usang gagal tanpa mengambil revisi yang lebih baru dan
mengulang tindakan.

`reconcile` mengamati eksekusi yang sama; perintah ini tidak pernah mengulang dump atau pemulihan.
`cancel` meminta pemilik untuk menghentikan percobaan tersebut dan menunggu konfirmasi terbatasnya.
Rekonsiliasi yang berhasil dapat mengembalikan cadangan **failed**: itu berarti eksekusinya yang berhenti
telah dikonfirmasi, bukan berarti arsip telah dibuat. Hasil yang belum selesai atau tidak diketahui
mengembalikan kode keluar bukan nol dan `BACKUP_OUTCOME_UNCONFIRMED`, dengan tanda terima lengkap
dalam kesalahan JSON. Percobaan yang belum ditinjau tetap mempertahankan klaim sumber dayanya. Kedua perintah tidak mempromosikan
arsip yang tidak lengkap atau mengada-adakan ID kontainer saat pembuatannya tidak diakui.

Pada backend yang dibangun dengan `982499fb`, transfer basis data yang kedaluwarsa membawa
kode `BACKUP_DEADLINE_EXCEEDED`. Baca `state`-nya sebelum bertindak. Tanda terima `failed`
mengonfirmasi bahwa eksekusi telah berakhir. Tanda terima `unknown` berarti tenggat waktu
telah berlalu dan eksekusi masih memerlukan rekonsiliasi. UUID operasi menautkan tanda
terima ke diagnostik daemon dengan fase transfer dan jumlah byte arsip.
Pada build yang lebih lama, cari eksekusi terjadwal atau kesalahan daemon yang cocok
ketika tanda terima hanya melaporkan `BACKUP_FAILED`.

### Tinjau cadangan yang tidak diketahui {#backup-unknown-review}

**Tersedia sejak Omnitron 0.4.13.** Ketika rekonsiliasi eksekutor tidak dapat memastikan
hasil dari pencadangan basis data, administrator dapat menggunakan `omnitron backup acknowledge`
untuk mengizinkan pencadangan baru tanpa mengklaim bahwa yang lama berhasil, gagal, atau berhenti:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Perintah ini mencatat aktor terautentikasi, alasan, stempel waktu, dan revisi yang ditinjau
ke dalam tanda terima asli. Statusnya tetap `unknown`; tidak ada
bukti penyelesaian atau arsip yang tersertifikasi. Arsip yang ada dan berkas staging yang belum terselesaikan
tetap utuh. ID operasi lama tidak dapat dijalankan lagi. ID cadangan **baru** dapat
mengklaim basis data, sementara pemulihan dan efek lain pada sumber daya tersebut tetap diblokir
hingga rekonsiliasi asli mengonfirmasi bahwa eksekusi lama telah berhenti atau tidak ada.
Controller menolak peninjauan saat masih memiliki percobaan tersebut atau sedang menyiapkan
handoff runtime. `backup operations` terus menampilkan percobaan tidak diketahui yang telah ditinjau.

Status keluar nol hanya mengonfirmasi bahwa peninjauan telah dikomit. Setelah respons yang
terinterupsi, periksa tanda terima asli alih-alih mengulang keputusan dengan
revisi yang lebih baru. Pembatalan dan rekonsiliasi mempertahankan pemeriksaan hasilnya sendiri.

Untuk controller sebelum RPC ini, `--offline` menggunakan jurnal operasi yang sama.
Opsi ini mengharuskan semua layanan terkelola dihentikan melalui siklus hidup normal,
penghentian bersih pemilik yang tercatat dan bukti proses asli, serta runtime terpilih
yang mendukung peninjauan cadangan. Perintah ini **tidak** menghentikan layanan sendiri. Siapkan
jendela pemeliharaan dan rollback sebelum jalur ini; perintah daring normal
tidak memerlukan penghentian pada controller yang mendukungnya.

Setelah peninjauan dicatat, pemilihan runtime, penggantian backend, dan pemulihan
menolak controller yang tidak dapat mempertahankan riwayat dan pembatasan pemulihannya.
Rollback harus mempertahankan backend yang kompatibel, bahkan jika rilis aplikasi atau
pemilik eksekusi kembali ke versi sebelumnya. Ini adalah keputusan penerimaan,
bukan perbaikan atas tanda terima eksekusi yang hilang.

Jadwal bertahan melintasi restart daemon; jadwal tidak berjalan saat daemon mati.
Pengambilan aktif, pemulihan, dan retensi terjadwal memblokir handoff backend. Persiapan
menjeda penerimaan jadwal, dan handoff yang dibatalkan mengaktifkan kembali jadwal yang tersimpan.

Omnitron 0.4.9 juga membatasi operasi `OmnitronBackups.deleteBackup`
eksplisit. Penghapusan arsip bersifat asinkron, sehingga penghapusan berkas besar tidak menghentikan
RPC atau heartbeat. Pemulihan dan penghapusan satu arsip diserialisasikan; arsip
independen tetap independen. Penghapusan diakui hanya setelah berkas dan
entri indeksnya dihapus. Saat gagal, periksa ID yang dilaporkan sebelum mencoba lagi:
berkas mungkin sudah tidak ada sementara indeks masih menyimpan pembersihan yang belum selesai.
Pencantuman daftar tidak pernah menyelesaikan penghapusan tersebut secara implisit.

## Kubernetes {#kubernetes}

| Perintah | Efek |
| -------- | ---- |
| `omnitron k8s pods [namespace]` | Menampilkan daftar pod Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Mengubah skala deployment |

## Node (mesin infrastruktur) {#nodes-infrastructure-machines}

Daftarkan mesin fisik / virtual untuk operasi armada dan
deploy jarak jauh. Berbeda dari `remote daemons` — node adalah target SSH
yang mungkin menjalankan atau tidak menjalankan daemon.

| Perintah | Efek |
| ------- | ------ |
| `omnitron node list` (alias `ls`) | Node terdaftar dan konektivitas terakhir yang diamati. `--json` mengembalikan ID lengkap di `data.nodes`. |
| `omnitron node add ...` | Daftarkan sebuah node (lihat flag di bawah) |
| `omnitron node update <id> ...` | Perbarui sebuah node |
| `omnitron node remove <id>` (alias `rm`) | Hapus sebuah node |
| `omnitron node check [id]` | Pemeriksaan konektivitas (semua node jika dihilangkan) |
| `omnitron node ssh-keys` | Tampilkan kunci SSH yang tersedia dari `~/.ssh/` |
| `omnitron node reconcile <node>` | Periksa metrik historis yang belum terverifikasi; hanya administrator |
| `omnitron node alert-drill <node> [--reconnect]` | Antrekan dan verifikasi [insiden uji bertanda](./observability.md#alert-drill) dari satu worker terdaftar. Memerlukan administrator. |

Gunakan `omnitron --json node list` untuk otomasi armada. Setiap node mencakup ID lengkap, endpoint, runtime, tag, dan status terbarunya. Status null berarti pengontrol belum memiliki pengamatan. Perintah yang sama juga berfungsi pada pengontrol versi lama.

Untuk autentikasi kunci SSH, registri node menyimpan referensi file atau kunci privat terenkripsi. Membaca atau mengedit node menampilkan **Keep stored key** untuk kunci sebaris. Mengubah host, port, atau akun SSH milik node memerlukan pilihan kredensial yang eksplisit. Kunci sebaris yang ada dipindahkan ke vault saat startup. Jika vault tidak tersedia, kredensial asli dipertahankan untuk pemulihan dan pengontrol melaporkan migrasi yang tertunda.

`node reconcile` bersifat baca-saja kecuali `--restore` diberikan. Perintah ini membandingkan sampel
sumber yang dipertahankan dengan PostgreSQL menggunakan stempel waktu asli, nilai, dan label yang
dinormalisasi. Sampel yang cocok digunakan kembali; sampel yang hilang dipulihkan melalui transaksi
penyimpanan tahan lama milik Titan. Sumber menerima bukti hanya setelah commit tersebut.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` bernilai default `1` dan menerima `1..2000`; satu halaman berisi paling banyak 256 entri
dan 2 MiB. Output JSON mencakup jumlah hitungan, baris sumber yang belum terselesaikan, dan objek
`continuation`. Lanjutkan `after`, `through`, dan `epoch`-nya menggunakan `--after`, `--through`, dan
`--epoch`. Setelah pengakuan (acknowledgement) gagal, coba lagi kursor yang sama. Mengulang
perbaikan yang sudah selesai tidak membuat sampel baru.

Sumber harus mendukung protokol rekonsiliasi. Node lama tanpa entri yang belum terverifikasi
menjawab sebagai no-op. Untuk node lama yang memiliki celah data, siapkan
pembaruan yang kompatibel atau worker pemeliharaan yang telah ditinjau; perintah ini tidak menjalankan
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
| `--ssh-secret-stdin` | — | Prompt terminal tersembunyi, atau baca dari pipe |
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

Pada `node update`, rahasia tersebut milik metode autentikasi node yang terdaftar kecuali
`--ssh-auth` mengubahnya secara eksplisit. Dengan demikian, node yang sudah menggunakan autentikasi kunci menerima frasa sandi kunci
tanpa perlu mengulang `--ssh-auth key`.

## Webapp (UI konsol) {#webapp-console-ui}

| Perintah | Efek |
| ------- | ------ |
| `omnitron webapp build` | Bangun bundel React + Vite |
| `omnitron webapp start [-f]` | Jalankan Console dan aktifkan mulai otomatis; `-f, --force` secara eksplisit mengganti kontainer yang dimiliki oleh instance ini |
| `omnitron webapp stop` | Hentikan Console instance ini dan nonaktifkan mulai otomatis |
| `omnitron webapp status` | Baca status kontainer dan alamat yang dipublikasikan |
| `omnitron webapp open` | Buka Console, menjalankannya sementara jika diperlukan tanpa mengubah mulai otomatis |

Omnitron 0.4.13 menyediakan satu siklus hidup Console untuk CLI dan daemon. Start menggunakan
soket administrator lokal milik daemon yang melayani beserta port dan kebijakan
publikasi yang dikonfigurasi. Status dan stop memeriksa Docker secara independen, sehingga
backend yang gagal tidak menghalangi penghentian Console-nya. Pembaruan runtime yang ditinjau yang sedang aktif
mencadangkan perubahan Console hingga tanda terimanya mencapai status terminal.
Operasi siklus hidup lokal ini menggunakan penguncian asli macOS/Linux.

Kelima perintah tersebut mendukung `--json` global. Output build mencakup `distPath` dan
`durationMs`; output subproses pembangun ditangkap. Start melaporkan `running`,
`healthy`, `port`, `url`, dan `autoStart` yang diamati; stop melaporkan `stopped` dan
`autoStart`. `autoStart` bernilai null berarti tidak ada konfigurasi daemon tersimpan untuk
diperbarui. Open menunggu peluncur peramban sistem dan melaporkan `browserOpened`
serta apakah perintah itu menjalankan Console terlebih dahulu.

Kesalahan siklus hidup membedakan `outcome: "not-started"` (misalnya, daemon
tidak ada), `"unknown"` (operasi kontainer gagal dan mungkin telah membuat sebagian
perubahan), dan `"applied"` (tindakan Console selesai, tetapi langkah berikutnya,
seperti membuka peramban sistem, gagal). Hasil
applied bukanlah rollback. Periksa `omnitron --json webapp status` sebelum mencoba lagi.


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
| `1`  | Kegagalan umum (kesalahan RPC, kesalahan konfigurasi, dll.) |
| `2`  | Daemon tidak dapat dijangkau |
| `3`  | Otorisasi gagal |

Dikombinasikan dengan output `--json`, ini sudah cukup untuk menggerakkan pipeline CI atau
agen mana pun.

## Tips {#tips}

- **`omnitron --json status | jq ...`** — salurkan (pipe) ke jq untuk pemeriksaan apa pun yang dapat dibuat skripnya.
- **`omnitron logs my-app -f --grep error`** — persempit pemantauan pada pola yang sedang ramai.
- **`omnitron exec my-app users findById '"u_42"'`** — perhatikan string JSON yang dikutip untuk argumen tersebut.
- **`omnitron status` sebelum `up`** — memeriksa apa yang sudah berjalan mencegah start ganda yang tidak disengaja.
- **`omnitron --json`** dalam alur kerja agen — jangan pernah mengurai output bergaya; formatnya tidak stabil.

## Rilis {#releases}

`omnitron release` membangun dan memverifikasi artifak dari commit proyek dan
runtime. Lihat [Rilis dan verifikasi](./releases.md) untuk perintah build, atestasi,
transfer penyimpanan artifak, dan retensi.

Gunakan `omnitron release status <project>` untuk melihat status stack saat ini, keterjangkauan
node, dan jumlah aplikasi di samping deployment terakhir yang tercatat.
`--json` membawa bukti yang sama. Kode keluar `2` menandakan jawaban yang tidak lengkap,
termasuk identitas rilis saat ini yang tidak dilaporkan; hal ini tidak boleh dianggap sebagai
"tidak ada yang di-deploy". `release list` dan `show` menjelaskan artifak pengontrol
dan riwayat audit, bukan klaim bahwa artifak tersebut sedang berjalan saat ini.

`omnitron release status <project> --inspect-installed` menambahkan inspeksi baca-saja eksplisit
terhadap arsip yang dipertahankan, bootstrap, dan build kerangka kerja yang dilaporkan di setiap stack.
Perintah ini tidak memulai ulang aplikasi atau mengubah bukti peluncurannya. SHA-256 arsip
dan jumlah byte mengidentifikasi setiap rilis katalog yang cocok; modifikasi,
kecocokan yang ambigu, dan backend node yang tidak tersedia tetap terlihat. JSON menyimpan hasil
ini di `installed`, terpisah dari tanda terima peluncuran terverifikasi dan riwayat audit.
Bootstrap yang cocok merupakan pemeriksaan sebagian, bukan bukti seluruh kode yang terpasang atau dimuat.
Operasi ini tersedia bagi viewer dan dibatasi oleh batas node, arsip, dan waktu.

## Perintah operasional tambahan {#additional-operational-commands}

| Perintah | Perilaku dan opsi penting |
| --- | --- |
| `omnitron stack account <project> <stack>` | Menjalankan alat akun proyek pada stack jarak jauh. `--username` membuat akun dan menyimpan kata sandi yang dihasilkan di vault; `--show` dan `--census` memeriksanya. `--remove` memerlukan id akun. Proyek menyediakan model peran dan implementasi alatnya. |
| `omnitron stack maintenance <project> <stack> [action]` | Membaca kunci pemeliharaan gateway secara default. `on --minutes 15` menetapkan kunci berbatas waktu; `off` melepaskannya. |
| `omnitron remote restart <alias> <app>` | Memulai ulang aplikasi bernama tersebut pada daemon jarak jauh yang terdaftar. |
| `omnitron fleet rollout import <runtimes...>` | Memasukkan build Linux tersegel di bawah akun pengontrol. Impor yang identik menggunakan kembali entri katalog yang tidak dapat diubah. |
| `omnitron fleet rollout builds` | Menampilkan daftar commit katalog, arsitektur, versi Node, dan digest. Mendukung `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Menyimpan batch dan memulai kualifikasi. `--stage` mendistribusikan build katalog yang cocok. `--apply` mengirimkan rencana setelah setiap node memenuhi syarat. `--wait` mengikuti kualifikasi atau aktivasi. Gunakan `--request-id <uuid>` untuk pengiriman idempoten. |
| `omnitron fleet rollout apply <id>` | Memulai pembaruan backend terkelola yang telah ditinjau dalam urutan yang direncanakan. |
| `omnitron fleet rollout status [id]` | Membaca rencana yang disimpan dan hasil setiap server. Gunakan `--wait` untuk mengikutinya. |
| `omnitron fleet rollout reconcile <id>` | Memeriksa hasil yang tidak pasti terhadap bukti node saat ini. |
| `omnitron fleet upgrade [nodes...]` | Membangun dan memasang Omnitron pada node terdaftar. Mulai dengan `--dry-run`; `--keep` mengontrol versi yang dipertahankan. Pohon kerja yang kotor memerlukan `--allow-dirty`. |
| `omnitron secret generate <key>` | Menghasilkan rahasia vault tanpa mencetak nilainya. `--bytes` menerima 16–1024, default 32; `--encoding` menerima base64, base64url, atau hex. |
| `omnitron secret copy <from> <to>` | Menyalin nilai antar-kunci vault tanpa mencetaknya. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Menghasilkan kata sandi RPC dan nilai autentikasi bitcoind yang berpasangan. Memerlukan `--user-key` dan `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Memeriksa layanan host jarak jauh tanpa mengubahnya. Pemilih opsional yang dapat diulang: `--unit`, `--path`, `--snap`, `--config`. Kunci konfigurasi kredensial ditolak. |
| `omnitron audit` | Menampilkan daftar perubahan bidang kontrol, terbaru terlebih dahulu. Filter dengan `--action`, `--resource`, `--actor`, dan `--before`. Lanjutkan halaman dengan `--before-id <entry-id>`; jangan menggabungkan kedua opsi kursor. `--limit` menerima 1–500, default 50. |

Mode pembersihan akun merupakan bagian dari alat proyek: `--leftovers` melakukan
sensus, `--leftovers rehearse` mempratinjau penghapusan dalam transaksi yang di-rollback,
dan `--leftovers apply` meminta penghapusan yang di-commit. Periksa sensus dan
kebijakan proyek sebelum menerapkan pembersihan.

Tanda terima rencana armada mengekspos `backupOperations` milik setiap target. CLI dan Console
menampilkan ID, revisi, dan sumber dayanya sebelum menerapkan rencana. Arsip yang
selesai tetap tersedia. Upaya yang sudah selesai tidak memerlukan pembatalan; upaya aktif yang
berubah atau baru memerlukan tinjauan baru. Rollback otomatis tidak memiliki izin
untuk membatalkan cadangan yang dimulai setelah perencanaan.

## Pemulihan fleet dan ingress host {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` meminta node yang dipilih untuk memulihkan
aktivasi bundel dari tanda terimanya. Gunakan tanda terima yang dihasilkan oleh
operasi terkait; pemulihan bukanlah rilis baru atau perintah untuk men-deploy file sembarangan.

`omnitron infra ingress` mengelola ingress milik host secara independen dari stack
aplikasi. `status` membaca generasi yang dikonfigurasi dan yang teramati; `recover` memulihkan
publikasi yang terganggu. Operasi berbasis manifes menggunakan generasi yang diharapkan
untuk pemeriksaan compare-and-swap, sehingga rencana yang kedaluwarsa tidak dapat menimpa status pemilik yang lebih baru.
Lihat `omnitron infra ingress --help` untuk operasi yang tersedia dan berikan
manifes JSON milik host dan pemilik yang dituju.

Untuk jendela pemeliharaan yang terkontrol, pertahankan domain pemilik, TLS, dan
port yang dicadangkan serta gunakan `[{ "path": "/", "deny": 503 }]` untuk lokasi setiap rute.
Validasi dan terapkan sebelum mengubah layanan atau mount statisnya. HTTPS mengembalikan
`503`, `Retry-After: 60`, dan `Cache-Control: no-store`; pemilik lain tetap mempertahankan
rute mereka. Simpan generasi sebelumnya dan revisi pemilik pemeliharaan untuk
`infra ingress restore`. Buka lalu lintas hanya setelah pemeriksaan kesiapan privat lulus.
Pemulihan ingress mengubah perutean, bukan proses aplikasi atau data. Mode pemeliharaan
tetap bertahan di antara restart daemon hingga ada publikasi atau pemulihan secara eksplisit.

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

Lihat [Akses Console](./access.md) untuk input kata sandi, paginasi akun, dan perubahan peran atomik. Lihat [Ruang kerja SSH](./terminal.md) untuk pin host yang diverifikasi secara independen, kepemilikan sesi, dan pemutusan koneksi `Ctrl+]`.

| Perintah | Hasil |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Menandatangani pendaftaran yang telah ditinjau pada host komisioning offline. Berikan `--key-file` dan `--output` untuk menulis pendaftaran publik yang ditandatangani. [Pemulihan pemilik](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Izin RPC efektif dari daemon yang sedang berjalan |
| `omnitron access users` | Direktori akun yang aman, dengan kursor kelanjutan |
| `omnitron access create` | Membuat akun dengan kata sandi yang dibaca dari prompt tersembunyi atau stdin |
| `omnitron access role` | Perubahan peran compare-and-swap dan pencabutan sesi |
| `omnitron access revoke` | Mencabut sesi milik sebuah akun |
| `omnitron node ssh-key` | Memeriksa atau memercayai sidik jari host secara eksplisit |
| `omnitron node ssh` | Shell interaktif melalui Xec |
| `omnitron terminal list` | Mencantumkan sesi yang dimiliki oleh pemanggil ini |
| `omnitron terminal close` | Menutup terminal yang dimiliki |

## Ruang kerja file {#file-workspace}

`omnitron files` berbagi layanan file Console yang diaudit. Perintahnya mencakup `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish`, dan `upload-abort`. Semuanya mendukung `--json`; mutasi yang diperiksa menggunakan `--version` yang teramati. Untuk satu direktori, `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` memilih file arsip atau folder yang dipulihkan secara eksplisit; `archive-formats --node <source> --to-node <destination>` memeriksa pasangan node. Lihat [Ruang kerja file](./files.md) untuk flag, contoh, kepemilikan, batasan, dan pemulihan.

JSON penghentian/status stack menyertakan `stopOperation` yang persisten dengan konfirmasi per node.
Balasan yang hilang dianggap tidak terkonfirmasi, dan CLI keluar dengan status gagal hingga setiap node yang diperlukan
mengonfirmasi penghentian tersebut. Lihat [penghentian stack terkonfirmasi](./projects.md#confirmed-stack-stops)
untuk percobaan ulang, binding alokasi yang ada, dan prasyarat peningkatan versi.

## Lihat juga {#see-also}

- [Arsitektur](./architecture.md) — fungsi masing-masing komponen
- [Daemon](./daemon.md) — apa yang sebenarnya dilakukan `up` / `down`
- [Referensi layanan](./services-reference.md) — antarmuka RPC yang dituju oleh setiap
  perintah CLI
- [Console](./console.md) — padanan GUI

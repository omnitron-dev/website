---
sidebar_position: 3
id: "id/omnitron/cli"
slug: "/id/docs/omnitron/cli"
title: "Referensi CLI"
description: "Cari perintah berdasarkan tugas, periksa apa yang diizinkan oleh tinjauan, dan temukan panduan operator yang sesuai."
locale: "id"
canonicalId: "omnitron/cli"
canonicalSha256: "4b96cc98377b8b22"
---

# Referensi CLI {#cli-reference}

`omnitron <command>` adalah biner tunggal. Perintah manajemen menggunakan Netron RPC
melalui `~/.omnitron/daemon.sock`. Perintah build lokal, konfigurasi, dan migrasi
dijalankan di dalam proses CLI; migrasi aplikasi dapat berjalan tanpa
daemon yang aktif.

Gunakan `omnitron <group> <command> --help` untuk memeriksa opsi pada instalasi Anda. Halaman ini mengikuti [revisi sumber di indeks API](../reference/api-index.mdx). Beberapa perintah memerlukan pengendali yang lebih baru dibandingkan yang terdapat dalam paket yang diterbitkan.

## Periksa node yang sedang berjalan {#check-a-running-node}

Mulai dengan pemeriksaan baca-saja. Ganti `edge` dengan nama dari daftar.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Apa yang ingin Anda ketahui | Tempat memeriksa |
| --- | --- |
| Kode mana yang mengirimkan permintaan? | Versi CLI berasal dari mesin yang menjalankan perintah, bahkan untuk permintaan jarak jauh. |
| Apakah seluruh node sudah diperbarui? | Bandingkan paket dan commit Git pada setiap baris backend, owner, dan guardian. Serah terima backend dapat meninggalkan peran lain pada build sebelumnya. |
| Apakah observasi masih baru? | Periksa **Owner RPC**, usia observasi, dan epoch owner sebelum menafsirkan status proses. |
| Mengapa aplikasi yang berjalan tidak memiliki PID? | Sebuah grup dapat memiliki beberapa proses. Perluas terminal Anda dan baca baris proses yang menjorok ke dalam untuk melihat nama, status, dan PID-nya. Tanda hubung berarti tidak ada PID yang diberikan untuk baris tersebut. |
| Apakah aplikasi siap melayani permintaan? | Gunakan `omnitron stack status <project> <stack>` untuk konfirmasi kesehatan dan rilis. Proses yang daring dapat tetap menunggu dependensi. |

Peer yang lebih lama mungkin tidak menyertakan versi atau proses turunan. Perlakukan `not reported` sebagai bukti yang hilang. Untuk otomasi, minta `omnitron --json remote status edge` lalu periksa peran dan generasi aplikasi yang dikembalikan.

## Periksa satu stack {#inspect-one-stack}

Pilih pertanyaan dan masukkan nama dari `omnitron stack list`. Pembuat
perintah ini hanya memformat perintah baca-saja. Nama tetap berada di browser Anda.
Jalankan sendiri perintah yang dihasilkan terhadap pengendali yang dituju.

<StackInspection hydrate="visible" locale="id" />

Sebagai contoh, mulai dengan snapshot, lalu tunggu dua observasi sehat
untuk proses yang sama. Ubah `reports` dan `dev` menjadi proyek dan stack Anda.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Mengapa menunggu dua kali?** Pengganti dapat aktif di antara observasi.
CLI memeriksa generasi, PID, dan jumlah restart setiap proses, beserta
bukti rilis, peluncuran, dan infrastruktur. Perubahan identitas
memulai sepasang observasi baru. Batas waktu yang habis membiarkan stack tetap tidak berubah.

Jika ada prasyarat yang kurang, [periksa perubahan yang direncanakan](#stack-management)
sebelum memutuskan untuk memulai. Untuk transfer jarak jauh, bandingkan operasi
tersebut dengan [catatan deployment](#trace-a-deployment). Anda juga dapat
[memeriksa cakupan yang sama di Console](./console.md#workspace-and-stack-scope).

## Opsi global {#global-options}

| Opsi / Env                                | Efek                                                        |
| ----------------------------------------- | ----------------------------------------------------------- |
| `--json` / `OMNITRON_OUTPUT=json`         | JSON yang dapat dibaca mesin; menonaktifkan spinner dan styling |
| `--version`                               | Cetak versi CLI                                             |
| `--help`                                  | Bantuan per perintah                                        |

Perintah yang mendukung `--json` mengembalikan satu hasil `{ "ok": true, "data": ... }`
pada stdout; error menggunakan `{ "ok": false, "error": ... }` pada stderr. Output mesin
merupakan kontrak aksi yang eksplisit. Perintah yang tidak mendukung menolak flag tersebut **sebelum
memuat atau mengeksekusi aksinya**, dengan kode keluar `2`, kode
`JSON_OUTPUT_UNSUPPORTED`, dan `outcome: "not-started"`; perintah tersebut tidak menjalankan
operasi lalu mengeluhkan output-nya. Hal ini juga berlaku untuk
`OMNITRON_OUTPUT=json`, perintah bersarang, dan alias.

Perintah JSON yang dideklarasikan namun kembali tanpa hasil akan melaporkan
`JSON_OUTPUT_CONTRACT_VIOLATION` dan `outcome: "unknown"`. Operasinya mungkin telah
selesai: periksa status sebelum mencoba lagi. Perintah terbatas memvalidasi output-nya
dan menguras stdout serta stderr sebelum keluar, sehingga ekspor log berukuran besar tetap utuh
saat di-pipe ke proses lain. Periksa baik hasil JSON maupun status keluarnya.

## Indeks perintah {#command-index}

| Grup | Perintah |
| ----- | -------- |
| **Siklus hidup daemon** | `up`, `down`, `ping`, `kill` |
| **Instalasi dan penggantian backend** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Build pengendali** | `release build --publish --detach`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>` |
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
| **Armada** | `fleet status`, `fleet health`, `fleet metrics`, [pengiriman sistem Linux](./cluster.md#linux-system-delivery), [penyiapan gateway](./releases.md#prepare-gateway) |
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
dependensi bootstrap di SQLite privat tanpa menjalankan aplikasi. Perintah ini memerlukan hak admin,
menggunakan proses pembaca terpisah yang terbatasi, dan mengembalikan kegagalan per aplikasi sambil
mempertahankan metadata terakhir yang berhasil. Pembacaan grafik tetap tersedia bagi viewer.
Lakukan refresh setelah build ulang aplikasi atau dependensi; periksa waktu sumber/penangkapan dan
peringatan cakupan dengan `project topology` atau `topology show`.

Gunakan `omnitron topology refresh <project> <stack> --release <id>` untuk membaca
deklarasi kandidat yang disiapkan bagi stack lokal yang dimiliki secara independen.
Administrator dapat menangkapnya saat rilis sebelumnya masih berjalan. Lihat
[persiapan rilis lokal](./releases.md#pin-a-local-stack).

`omnitron topology show <project> <stack>` membaca penempatan yang dikonfigurasi, diinginkan, dan diamati.
`export` menulis JSON portabel; `draft <project> <stack> <file>` menyimpan
draf yang dilindungi revisi; `plan` memvalidasinya; `apply <project> <stack> <plan-id>`
menerima target tersebut. Penerimaan tidak mengubah konfigurasi yang dapat dieksekusi maupun menjalankan
migrasi. Lihat [tinjauan topologi, izin, dan batasan](./topology.md).

## Migrasi basis data {#database-migrations}

`omnitron migrate [status|verify|up|down]` menggunakan `omnitron.migrations.ts` secara
default. `--config` memilih konfigurasi; `--daemon` secara eksplisit memilih
basis data daemon. `up --dry-run` menampilkan pratinjau, `up --to NAME` memilih awalan, dan
`down --steps N` melakukan rollback pada akhiran. `verify` keluar dengan kode 2 saat integritas
tidak diketahui atau tidak cocok. `up` dan `down` langsung memerlukan instalasi mandiri. Untuk perubahan skema pengendali berklaster, gunakan alur kerja skema backend yang telah ditinjau. Lihat [konfigurasi dan pemulihan migrasi](./migrations.md).

## Penggantian backend {#backend-replacement}

`backend status --json` melaporkan apakah daemon yang sedang berjalan mendukung eksekusi residen. `backend upgrade <sealed-dist> --check` memvalidasi kandidat dan artefak rollback. Tanpa `--check`, perintah ini hanya mengganti backend dalam mode residen. `backend abort <checkpoint>` membatalkan persiapan sebelum penghentian; `backend recover <checkpoint>` menolak mengambil alih backend aktif yang tidak terkait; perintah ini dapat merekonsiliasi penerus yang terverifikasi ketika publikasi pemilihan startup terganggu. Berikan `--check` (`omnitron --json backend recover <checkpoint> --check`) untuk inspeksi baca-saja atas aktivasi yang terganggu saat API backend publik tidak tersedia; `--check` tidak pernah memberikan kendali, menulis tanda terima, atau memulai backend. Untuk instalasi pengguna macOS terkelola yang sumber terpersiapannya yang dipulihkan menerbitkan sertifikat siap lalu keluar di bawah penangguhan `unconfirmed`, jalankan `omnitron --json backend recover --certified-source --check` untuk memeriksa catatan tersertifikasi dan `omnitron --json backend recover --certified-source --review <sha256>` untuk mengotorisasi kelanjutan rilis yang sama tanpa menggabungkannya dengan argumen checkpoint atau flag pemulihan lainnya. Memberikan `--review` bersama checkpoint posisional akan ditolak sehingga inspeksi tidak dapat menjalankan pemulihan secara tidak sengaja.

`omnitron backend install <sealed-runtime>` menyalin rilis terverifikasi ke penyimpanan permanen tanpa aktivasi. `omnitron backend installation --json` melaporkan pemilihan startup dan aktivasi yang belum selesai. `omnitron backend select <sha256>` memilih rilis yang terpasang hanya saat backend dan execution owner dihentikan. Instalasi yang sedang berjalan menggunakan `backend upgrade`; perintah ini mengomit pemilihan setelah kesiapan tercapai dan menjaga rollback. Peluncur stabil berada di `$OMNITRON_HOME/runtime/bin/omnitron`.

Peluncur mengikuti CLI yang dipilih sambil tetap mempertahankan bootstrap manajemen terpisah untuk pemulihan. Jika pembaruan sebelumnya meninggalkan peluncur pada rilis yang lebih lama, jalankan `omnitron backend launcher --json` dengan CLI saat ini. Tindakan ini memverifikasi runtime terpasang yang dipilih dan menyegarkan peluncur secara atomik di bawah kunci instalasi. Perintah ini tidak memilih backend yang berbeda atau me-restart layanan maupun aplikasi, serta menolak aktivasi yang belum selesai. Pemanggilan bantuan dan versi rutin membaca pemilihan privat tanpa mengulang admisi artefak backend secara penuh; startup dan transisi backend tetap memverifikasi runtime tersegel secara lengkap.

Sebelum menjadwalkan restart owner, pasang kandidat terlebih dahulu, lalu jalankan CLI-nya terhadap instans tersebut.

```sh
omnitron --json backend select <installed-sha256> --check
```

Hasilnya mengidentifikasi rilis saat ini, rilis yang diusulkan, dan cakupan migrasi. Anda dapat menjalankan pemeriksaan ini saat aplikasi sedang online. Pemilihan akan mengulang pemeriksaan di bawah kunci instalasi setelah backend dan owner berhenti. Worker yang disupervisi secara independen dengan koordinasi klaster dinonaktifkan akan membandingkan registri migrasi SQLite lengkapnya di kedua rilis. Controller, worker terdaftar, dan instalasi tanpa peran terkelola yang terbukti membandingkan kedua registri. Perubahan migrasi worker memerlukan transisi data terpisah. Pemeriksaan cold-selection yang berhasil tidak membuktikan kompatibilitas owner aktif. Gunakan `backend upgrade --check` untuk keputusan tersebut.

Peninjauan warm backend memerlukan `backendHandoffReviewProtocol: 1` pada controller dan guardian. `backend upgrade <sealed-dist> --check --json` melaporkan controller yang ditinjau, digest konfigurasi, dan percobaan pencadangan yang tepat. Penerapannya hanya dapat membatalkan percobaan yang dimiliki tersebut melalui revisi jurnalnya. Kandidat tetap memvalidasi checkpoint yang dibekukan sebelum penghentian; peninjauan tidak menerbitkan sertifikat pemulihan. Hasil yang tidak diketahui dan percobaan pencadangan baru akan memblokir transisi. Upgrade mandiri melakukan admisi baru di dalam perintah tersebut; `--check` terpisah hanyalah inspeksi, bukan persetujuan persisten. Rencana fleet dan local-sync mempertahankan otoritas yang telah ditinjau di berbagai pemanggilan.

Untuk layanan independen yang didukung, `omnitron backend guardian prepare <sealed-runtime>` mencatat rencana transisi privat. `omnitron backend guardian apply <plan>` menerapkan atau melanjutkannya sambil tetap mempertahankan execution owner dan proses aplikasi. Rilis backend yang ada dipulihkan di bawah guardian yang telah diperbarui.

`omnitron backend schema prepare <sealed-runtime>` membaca database master dan menyimpan rencana untuk penambahan kompatibel yang telah ditinjau secara eksplisit. `omnitron backend schema apply <plan>` menerapkan atau melanjutkannya di bawah kunci migrasi bersama. Setelah rollback, `prepare <sealed-runtime> --from-plan <applied-plan>` mengikat ekspansi yang sama dan sudah diterapkan ke kandidat yang telah diperbaiki, dengan memeriksa runtime asli dan riwayat database yang tepat. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` mewajibkan rencana terterap yang sama persis untuk upgrade atau rollback di antara kedua rilis tersegelnya. Bridge lama, definisi yang berubah, database asing, dan transisi skema node lokal akan ditolak.

**Mulai Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` menerima cold selection setelah ekspansi master yang sudah diterapkan. Perintah ini memeriksa tanda terima privat yang diterbitkan, rilis tersegel asli, database aktual, dan riwayat migrasi lengkap. Kandidat berikutnya harus memiliki pohon migrasi master dan node yang sama persis dengan target rencana tersebut. Perintah ini hanya memeriksa database; perintah ini tidak menerapkan migrasi maupun menyetujui ekspansi baru. Pemilihan aktual tetap mewajibkan backend dan owner dalam keadaan berhenti. `--check` juga melakukan peninjauan infrastruktur biasa dan dapat menolak selama operasi lain masih belum terselesaikan.

Gunakan CLI kandidat untuk `backend upgrade --check`. Perintah ini memeriksa kontrak siklus hidup yang dideklarasikan oleh owner sebelum melakukan pengurasan (draining) atau pendelegasian; owner yang tidak kompatibel memerlukan transisi owner yang terencana. `backend status --json` menyertakan `execution.ownerCapabilities` ketika backend melaporkannya.

### Memulihkan setelah crash execution-owner {#recover-after-an-execution-owner-crash}

Penghentian owner yang tidak bersih dapat meninggalkan proses aplikasi tetap berjalan. Owner baru tidak dapat mengadopsi handle proses nativenya, dan startup biasa menolak tanda terima tidak bersih pada boot yang sama. Simpan bukti crash dan siapkan pengurasan serta rollback khusus node sebelum menghentikan aplikasi yang masih bertahan.

Di macOS dengan launchd, atau Linux dengan layanan sistem systemd, `omnitron backend owner-reconcile prepare <worker-pids>` menyegel rencana pemulihan privat. Sertakan setiap PID aplikasi, worker, dan proses turunan pra-crash yang tercatat sebagai daftar yang dipisahkan koma, termasuk proses non-Node. Rencana ini mengikat masa hidup proses, boot host, layanan yang dikonfigurasi, jurnal controller, dan tanda terima owner yang tidak bersih. Linux juga mencatat cgroup yang dikonfigurasi; macOS mencatat domain launchd, sesi boot native, proses turunan yang teramati, dan grup proses yang dipertahankannya. Perintah ini hanya menulis catatan rencana/segel privat; perintah ini tidak membuka SQLite, menghentikan layanan, atau mengirim sinyal ke aplikasi. Rencana yang berubah atau rencana lama yang tidak tersegel memerlukan persiapan ulang.

Setelah pengurasan yang disetujui secara terpisah, `omnitron backend owner-reconcile acknowledge <absolute-plan>` mensyaratkan identitas owner lama sudah mati, kedua layanan yang dikonfigurasi berhenti, grup kepemilikan yang teramati kosong, setiap masa hidup proses yang tercatat telah berakhir, dan soket eksekusi tidak ada di kernel. Pengamatan yang tidak diketahui atau tidak lengkap, konfigurasi yang berubah, jurnal, sesi boot, atau rencana akan menolak pemulihan. Hanya soket owner yang terbukti usang yang boleh dihapus. Tanda terima tidak bersih yang asli diarsipkan; tanda terima tersebut tidak pernah diubah untuk mengklaim shutdown yang bersih.

Di macOS, pembuktian ini mencakup identitas yang diberikan, proses turunan yang teramati, dan grup proses yang dipertahankan. Pengguna launchd biasa tidak memiliki isolasi yang setara dengan cgroup: proses yang sudah terlepas dan berpindah induk (reparented) yang tidak pernah tercatat dalam kohort tersebut tidak dapat ditemukan secara andal. Sertakan proses turunan yang tercatat secara independen dan audit pengurasannya; jangan anggap pencarian nama proses yang kosong sebagai bukti. Pengamatan native `ps`, `launchctl`, `sysctl`, dan `lsof` semuanya harus berhasil.

Pembatas boot macOS menggunakan `kern.bootsessionuuid`, yang dibagikan dengan inspeksi masa hidup proses. Teks historis `kern.boottime` dapat bergeser sementara kernel yang sama tetap berjalan; stempel waktu yang berubah tidak pernah membuktikan terjadinya reboot. Tanda terima lama yang kotor memerlukan rekonsiliasi eksplisit meskipun teksnya berbeda. Rencana baru mengikat UUID saat ini sambil mempertahankan tanda terima asli secara lengkap beserta hash-nya. Rencana lama yang didasarkan pada teks boot-time harus disiapkan ulang. Tanda terima lama yang benar-benar bersih tetap memenuhi syarat untuk startup normal. Identitas penulis log yang lama atau tidak terbentuk dengan baik tetap berstatus belum terkonfirmasi selama PID-nya masih hidup; diagnostik menjelaskan ketidakpastian tersebut dan pemulihan hanya berlanjut setelah kematian native dipastikan.

Owner pengganti yang kompatibel mengonsumsi pengakuan (acknowledgment) tersebut satu kali di bawah kunci kernel sebelum memulai aplikasi. Linux menggunakan `flock`; macOS menggunakan `lockf` nativenya. Node mempertahankan deskriptor berkas yang terkunci setelah helper keluar; kematian proses melepaskannya tanpa menghapus berkas kunci atau mempercayai PID yang usang. Catatan konsumsi yang persisten juga mencegah pemutaran ulang ketika publikasi pengakuan akhir gagal. Catatan privat ini melindungi dari kondisi balapan (race condition) yang tidak disengaja dan pemulihan yang terganggu; catatan ini bukan atestasi terhadap proses lain dengan UID sistem berkas yang sama.

Startup yang gagal memerlukan rencana baru dan bukti native baru. Runtime yang lebih lama tanpa kontrak pemulihan ini hanya dapat dipulihkan setelah penggantinya menyelesaikan shutdown yang benar-benar bersih. Jangan menjanjikan rollback biner lama tanpa syarat setelah crash owner lainnya. Adopsi otomatis atas proses yatim (orphan) tidak diimplementasikan.

Lihat [persyaratan, transisi pertama, dan pemulihan](./backend-handoff.md).

## Pembaruan runtime lokal {#local-runtime-updates}

`omnitron runtime` menangani verifikasi artefak native. `omnitron runtime update` menangani transisi yang telah ditinjau untuk supervisi lokal, Console, dan stack yang tercatat.

| Perintah | Hasil |
| --- | --- |
| `omnitron runtime verify <directory>` | Memverifikasi file yang disegel, tautan, bit yang dapat dieksekusi, dan kompatibilitas host tanpa mengeksekusi kandidat |
| `omnitron runtime update prepare <runtime>` | Menginstal kandidat yang telah diverifikasi dan mencatat instalasi saat ini, pilihan stack, infrastruktur, serta rencana pemulihan |
| `omnitron runtime update apply <digest>` | Memeriksa ulang dan menerapkan rencana SHA-256 persis tersebut satu kali |
| `omnitron runtime update status [digest]` | Membaca tanda terima yang tahan lama secara luring. Menyertakan digest juga akan memeriksa kandidat yang terinstal. |
| `omnitron runtime update reconcile <digest>` | Menerima kandidat penyaji yang telah diamati sepenuhnya tanpa menghentikan, memulai, atau memutar ulang operasi |
| `omnitron runtime update recover <digest>` | Melepaskan admisi yang terhenti sebelum penghentian, atau memulihkan dan memeriksa instalasi sebelumnya setelah transisi proses |

Untuk memantau progres selama pembaruan lokal, jalankan `omnitron runtime update status`.
Agen dapat menggunakan `omnitron --json runtime update status --journal`
untuk membaca tanda terima bahkan saat daemon mati atau kandidat tidak tersedia.
`receipt.phaseEnteredAt` mencatat waktu pertama kali pembaru memasuki setiap fase.
Untuk jalur eksekusi yang terverifikasi, minta `omnitron --json runtime update status <digest>`.

Jalankan Xec dari checkout Omnitron yang bersih untuk menyiapkan pembaruan.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Tinjau cakupan yang dikembalikan, kondisi kesiapan, dan batasan pemulihan sebelum
menerapkannya. `pnpm exec xec update local-sync --review <digest>` melakukan
transisi dan dapat memulai ulang aplikasi yang tercantum. Periksa
`pnpm exec xec update local-sync --status` setelah respons yang terputus; jangan
ulangi operasi yang tidak pasti. Jika kandidat sudah menyajikan status yang
ditinjau, gunakan `pnpm exec xec update local-sync --review <digest> --reconcile`.
Pemulihan menggunakan `pnpm exec xec update local-sync --review <digest> --rollback`.
Direktori cache harus bersifat privat bagi pengguna saat ini. Xec menggunakan ulang
runtime yang terverifikasi untuk commit dan produsen Node native yang sama; checkout
yang berubah memerlukan persiapan baru. Di dalam checkout pengembangan, Xec juga
menemukan build rilis lokal yang telah selesai untuk commit, platform, arsitektur,
dan versi Node persis tersebut. Byte diverifikasi secara lokal sebelum digunakan,
tanpa build lain, salinan arsip, atau permintaan CI. Artefak terpilih yang tidak
valid akan gagal verifikasi alih-alih beralih diam-diam ke build yang berbeda.
Persiapan tidak mengaktifkan runtime.

**Mulai Omnitron 0.4.13:** persiapan host mempertahankan bukti sistem file
lokal proses dari targetnya yang terverifikasi. Penggunaan ulang memeriksa identitas,
izin, kepemilikan, dan waktu perubahan setiap entri tanpa membaca ulang konten yang
sama. File, tautan, atau manifes yang berubah membatalkan bukti tersebut; memulihkan
byte lama tidak dapat menghidupkannya kembali. Proses baru atau salinan terpisah
memverifikasi secara independen. Jalur yang diserialisasi dan SHA-256 tidak pernah
mengizinkan pelewatan verifikasi.

Pengemasan menyalin hingga empat paket independen secara bersamaan. Instalasi
menulis hingga 16 file reguler secara bersamaan, lalu direktori setelah turunannya.
Setiap fase menunggu I/O yang diterima sebelum mengembalikan kegagalan, dan instalasi
memublikasikan hanya setelah verifikasi dan ketahanan berhasil. Batasan ini mengurangi
pekerjaan serial tanpa mengubah pencadangan, status langsung, atau admisi rollback.

Dalam build repositori Omnitron yang memuat `1ffcb13c`, `local-stage` mengembalikan
tanda terima instalasi segera setelah runtime tersegel diinstal. `local-sync`
mengembalikan rencana yang disiapkan untuk ditinjau. Proses terpisah mengklaim
kembali direktori build sementara. Pertahankan `OMNITRON_DEV_CACHE` yang sama
saat memeriksa pembersihan.

Jalankan `pnpm exec xec update local-cleanup --status` untuk melihat setiap
workspace terdaftar, upaya penghapusan terakhirnya, dan error apa pun. Setelah
interupsi, jalankan `pnpm exec xec update local-cleanup` untuk melanjutkan. Worker
memeriksa identitas direktori dan kunci build sebelum penghapusan. Runtime yang
terinstal dan tanda terima pembaruan tetap tersedia sepanjang pembersihan.

Persiapan bersifat baca-saja terhadap pekerjaan yang sedang berjalan. Rencananya
menyebutkan upaya pencadangan milik lokal persis yang dapat dibatalkan oleh
penerapan pembaruan. Pemulihan, hasil yang tidak diketahui, dan operasi tanpa
kepemilikan lokal yang terkonfirmasi tetap memblokir admisi; hal-hal tersebut tidak
pernah dianggap sebagai pembatalan yang berhasil.

Kesehatan aplikasi yang disiapkan tetap menjadi batas minimum penerimaan hingga
verifikasi akhir. Pada `apply`, kesehatan yang lebih buruk ditolak sebelum admisi
atau perubahan proses; rencana yang ditinjau tidak digantikan dengan baseline yang
lebih lemah. Peningkatan saja mempertahankan digest. Perubahan lain, termasuk
generasi aplikasi, konfigurasi, peran, dan infrastruktur, tetap memerlukan
pemeriksaan yang ada. Hal ini tidak membuat rotasi worker kompatibel dengan rencana
sebelumnya. Lihat [batasan implementasi dan aktivasi](./backend-handoff.md#choose-the-update-mechanism).

Snapshot restart privat mempertahankan digest integritas penuhnya. Membandingkan
intent restart-nya hanya mengecualikan stempel waktu `loadedAt` proyek, sehingga
memuat ulang definisi yang identik tidak membatalkan rencana. Konfigurasi, urutan
peluncuran, lingkungan, pilihan rilis, dan identitas pemilik/inventaris tetap terikat.

Penerimaan akhir mengamati peran, aplikasi, kesehatan, pemantauan sumber, definisi
peluncuran yang dipertahankan, Console, dan kontainer native di bawah satu tenggat
waktu 15 menit. Pengamatan startup atau kesiapan yang secara eksplisit tertunda
dapat diselesaikan dalam anggaran tersebut. Intent yang berubah atau kepemilikan
asing langsung ditolak. Pembacaan yang hilang atau pengamatan yang kedaluwarsa
mencatat `recovery-required` tanpa menonaktifkan kandidat yang mungkin sehat
secara otomatis. Periksa tanda terima dan rekonsiliasi status penyajian lengkap,
atau minta pemulihan; tidak satu pun dari operasi tersebut yang mengulang startup
yang tidak pasti.

CLI yang dibangun dengan `af43c7e3` melaporkan anggaran yang kedaluwarsa di
`details.timeoutMs`. Ketika subsistem menyediakan pengamatan yang tertunda,
`details.lastObservation` mengidentifikasi tahap, alasan, dan PID yang dilaporkan.
Alasan yang sama muncul di `receipt.error` saat Anda memeriksa pembaruan secara
luring. Pengamatan `console` dapat mengidentifikasi publikasi Console yang tertunda.
Pengamatan `applications` dapat menyebutkan aplikasi yang menunggu generasi proses
baru.

Menerapkan digest yang ditinjau pertama-tama mencatat `draining`. Dalam build yang
memuat `d52ccdde`, rencana dengan `consolePublication` mengalokasikan kontainer
nginx baru saat Console dan aplikasi saat ini sedang melayani. ID native, port,
konfigurasi, dan build yang dipasang harus cocok dengan rencana. Tanda terima
mencatat kapan alokasi dimulai dan selesai di `consoleAllocation.target`. Setelah
Console lama melepaskan alamatnya, pengendali memulai kontainer yang sama tersebut
dan membaca cap build-nya melalui HTTP. Balasan Docker yang hilang direkonsiliasi
terhadap ID yang tercatat.

Pada instans macOS yang menjalankan `d52ccdde`, launchd dapat selesai menghentikan
layanan sementara kontainer nginx aslinya masih memiliki nama dan port Console.
Dalam kasus tersebut, pembaruan melaporkan `The canonical Console belongs to another
allocation` dan menahan startup aplikasi. Error yang sama dapat memblokir pemulihan
pada build ini. Periksa ID asli di `plan.consolePublication.containerId`, tanda
terima alokasi, dan build yang disajikan melalui HTTP sebelum menjadwalkan
pemulihan dengan bantuan operator. Pertahankan kontainer yang ada dan
konfigurasinya hingga identitas penyajian telah dipastikan.

Koordinator yang dibangun dengan `d1068168` memverifikasi kontainer mana yang
memegang nama publik setelah penghentian yang diawasi. Koordinator melepaskan
pendahulu yang ditinjau berdasarkan ID Docker lengkapnya sebelum memulai pengendali
terpilih. Jika Docker kehilangan balasan, pemulihan mengamati ID tersebut
menggunakan tanda terima penghentian yang sama. Kontainer berbeda pada nama publik
akan memblokir operasi. Memeriksa ulang alokasi yang siap mempertahankan waktu
pertama kali alokasi tersebut menjadi siap.

Saat admisi, pengendali menjeda pencadangan baru dan dapat membatalkan upaya yang
belum selesai yang tercantum dalam rencana. Upaya yang sudah selesai diamati tanpa
memutarnya ulang. Pengendali kemudian memerlukan sertifikat pemulihan yang baru dan
intent restart yang tidak berubah sebelum menghentikan proses apa pun. Upaya
pencadangan baru atau revisi aktif yang berubah memerlukan tinjauan baru. Pengendali
penyaji mengiklankan `runtimeRestartAdmissionProtocol: 1` untuk kontrak admisi ini.

Jeda tetap bertahan melewati penggantian backend: pengendali baru membaca tanda
terima pembaruan native yang sama sebelum memulihkan jadwal dan mengizinkan efek
pencadangan. Jadwal yang tersimpan dilanjutkan setelah `accepted`, `rolled-back`,
atau `aborted` disimpan secara persisten, bahkan jika respons CLI hilang. Saat
ditahan, satu pengamat terlingkup memeriksa ulang tanda terima setelah satu detik.
Pengamat tersebut tidak pernah menghapus klaim pencadangan yang tidak diketahui atau
menulis ulang jadwal operator. `omnitron backup schedules` melaporkan jeda; kolom
JSON `admission`-nya menyertakan digest/fase pembaruan atau alasan `unconfirmed`
jika buktinya hilang atau tidak valid.

Jika admisi gagal sebelum penghentian, pembaruan melepaskan jedanya sendiri dan
mencatat `aborted`; aplikasi berlanjut tanpa restart rollback. Konfirmasi pelepasan
yang hilang menyisakan `draining` di tanda terima. Memulihkan fase tersebut hanya
melepaskan admisi rencana yang sama, tanpa menghentikan atau memulihkan aplikasi.
`omnitron backend status` terus melaporkan semua aktivitas dan pemblokir pemulihan.

Backend rollback juga harus mendukung boot stack yang ditinjau, kecuali setiap
stack sudah memiliki tinjauan pelestarian infrastruktur yang persis tersimpan.
Menginstal kandidat baru tidak menambahkan kemampuan ini ke runtime sebelumnya.
Untuk instalasi yang lebih lama, periksa terlebih dahulu transisi khusus backend
dengan `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Setelah transisi tersebut ditinjau dan diaktifkan, siapkan `local-sync` lagi.
Langkah khusus backend mempertahankan pemilik dan aplikasi; rencana lokal berikutnya
mencakup restart-nya dan mempertahankan backend yang ditingkatkan untuk rollback
pemilik. Lihat [serah terima backend](./backend-handoff.md) untuk cakupan dan
kontrak pemulihannya.

Pemverifikasi terprogram mengimpor `verifyRuntimeArtifact` atau
`inspectRuntimeArtifact` dari `@omnitron-dev/omnitron/runtime-artifact`. Yang
terakhir mengembalikan pemeriksaan `assertUnchanged()` untuk snapshot sistem file
yang terverifikasi. Snapshot yang berubah membatalkan bukti; hal itu bukan
otorisasi yang tahan lama untuk mengeksekusi atau mengaktifkan.

## Melacak deployment {#trace-a-deployment}

Buka **Projects → Deployments** dan pilih stack target. Cocokkan ID rilis dan penerima dengan operasi yang Anda ikuti. Transfer yang selesai hanya mengonfirmasi pengiriman. Periksa peluncuran dan kesehatan setiap generasi sebelum menutup jendela.

| Tahap | Perintah dan bukti |
| --- | --- |
| Build | `omnitron release plan-build <project> <stack>` menulis definisi Pipeline untuk penerbit yang dipilih serta commit proyek dan framework yang dipin. Tinjau file keluarannya sebelum menyimpan. |
| Inspeksi | `omnitron pipeline show <id>` membaca definisi yang tersimpan, termasuk nilai lingkungan. Jaga agar keluarannya tetap privat. Gunakan `omnitron pipeline status <runId>` untuk suatu eksekusi. |
| Verifikasi salinan pemulihan | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` memverifikasi salinan PostgreSQL dan MinIO yang dihentikan pada node yang terdaftar. |
| Latihan migrasi | `omnitron stack prepare-rehearsal <project> <stack> <release>` menggunakan proses verifikasi fisik. Kemudian `omnitron stack rehearse-migrations <project> <stack> <release>` menjalankan registri aplikasi yang telah ditinjau pada salinan privat tersebut. |
| Uji pemulihan setelah penulisan | `omnitron stack plan-recovery <project> <stack> <release>` menghasilkan definisi yang terikat pada rilis pengembalian, commit probe, dan node QA. Langkah QA-nya menjalankan `omnitron pipeline qualify-recovery` dengan pemverifikasi dan input yang dipin. |
| Periksa admisi | `omnitron stack check-release <project> <stack> <release>` melaporkan apakah target menerima rilis ini. Tinjau pemblokirnya sebelum menghentikan apa pun. |

### Memulihkan balasan yang hilang {#recover-a-lost-reply}

Pertama, periksa eksekusi awal dengan `omnitron pipeline reconcile <runId>`. Rekonsiliasi membaca tanda terima. Balasan yang hilang saja tidak dapat memberi tahu Anda apakah penerima sudah bertindak.

- Untuk rilis yang dipilih, **konfirmasi generasi yang berjalan** dengan `omnitron stack confirm-start <project> <stack>`. Berikan `--release`, digest `--manifest`, dan `--node-id` asli. Ini memeriksa aplikasi yang berjalan tanpa meluncurkan salinan lain.
- Untuk penghentian penuh, **konfirmasi operasi awal** dengan `omnitron stack confirm-stop <project> <stack>`. Cocokkan `--operation`, `--source-node`, dan `--source-host` dengan penghentian yang ditinjau.
- Untuk pembaruan lokal yang terputus, `omnitron runtime update resume-apps <digest> <project> <stack>` menampilkan pratinjau aplikasi yang dilewati setelah prasyarat gagal. Verifikasi daftar yang diusulkan sebelum memberikan `--review`.

### Memeriksa instalasi yang terputus {#inspect-an-interrupted-installation}

Untuk tahap pasif yang terputus, gunakan `omnitron fleet rollout inspect-stage-fence <node>` dengan inspektur yang berkualifikasi. Perintah administrator Linux yang sesuai adalah `omnitron service inspect-stage-fence`. Simpan hasil observasi dan verifikasi bukti host serta reboot sebelum menggunakan `omnitron fleet rollout recover-stage-fence` atau padanan lokalnya `omnitron service recover-stage-fence`.

`omnitron service recover-installation` meninjau installer yang mati beserta lease-nya. Nonaktifkan hanya lease yang telah ditinjau pada instance yang terdaftar. Langkah internal `omnitron fleet retain-bundles` termasuk dalam alur kerja terkelola. Simpan tanda terimanya bersama catatan eksekusi.

## Siklus hidup daemon {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Memulai daemon di latar belakang. Mendeteksi `omnitron.config.ts` secara otomatis di direktori kerja saat ini atau direktori induk mana pun.

| Opsi                         | Efek                                                                      |
| ---------------------------- | ------------------------------------------------------------------------- |
| `-c, --config <path>`        | Jalur eksplisit ke `omnitron.config.ts`                                   |
| `-p, --project <name>`       | Nama proyek awal (default: deteksi otomatis dari CWD)                     |
| `-f, --foreground`           | Menjalankan daemon terpasang ke terminal atau supervisor                  |
| `--no-infra`                 | Melewati penyediaan infrastruktur Docker                                  |
| `--no-watch`                 | Menonaktifkan pemantauan file di seluruh daemon                           |
| `--master`                   | Pengoperasian pertama: konfigurasikan sebagai master dalam klaster        |
| `--slave [host:port]`        | Pengoperasian pertama: konfigurasikan sebagai slave; alamat master opsional |
| `--webapp` / `--no-webapp`   | Mengaktifkan atau menonaktifkan mulai otomatis UI konsol                  |

Startup di latar depan mengembalikan kendali ke siklus hidup daemon, bukan ke handler keluar CLI. Proses terus melayani RPC setelah inisialisasi; Titan menangani penghentiannya. Jika daemon sudah berjalan, pemanggilan `up --foreground` lainnya akan melaporkan status tersebut dan langsung kembali tanpa memulai pengontrol kedua.

### `omnitron down` {#omnitron-down}

Menghentikan daemon — menghentikan setiap proyek, stack, dan kontainer infrastruktur secara anggun.

### `omnitron release preflight` {#omnitron-release-preflight}

Memeriksa ketersediaan alat, kapasitas builder yang dikonfigurasi, job yang aktif dan dalam antrean, serta dukungan untuk publikasi shared-store. Gunakan `--json` di dalam pipeline.

### `omnitron release builds` {#omnitron-release-builds}

Mencantumkan daftar job pengontrol, secara opsional dibatasi pada satu proyek. Gunakan `--json` di dalam agen atau klien CI.

### `omnitron release job` {#omnitron-release-job}

Membaca satu job berdasarkan ID. Gunakan `--follow` untuk mengamati fase hingga selesai.

### `omnitron release stop-build` {#omnitron-release-stop-build}

Membatalkan job yang sedang mengantre atau dieksekusi yang ditentukan. Proyek lain tetap mempertahankan slot mereka.

### `omnitron stack check-release` {#omnitron-stack-check-release}

Memeriksa admisi untuk proyek, stack, dan ID rilis yang ditentukan. Perintah ini menggunakan metode baca-saja yang sama seperti dialog deployment Console. Status keluar bernilai bukan nol jika ditolak.

### `omnitron ping` {#omnitron-ping}

Memeriksa apakah daemon aktif. Kode keluar `0` = aktif, bukan nol = mati.

### `omnitron kill` {#omnitron-kill}

Menghentikan paksa proses daemon. Gunakan hanya ketika `down` tidak merespons.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Mendaftarkan proses platform ke sistem operasi. Dalam mode residen, owner menjaga aplikasi tetap berjalan sementara guardian independen mengawasi backend. Dalam mode terkopel, daemon juga memiliki proses aplikasi, sehingga kegagalannya dapat mengganggu proses tersebut. Pengawasan OS dan pengawasan aplikasi memiliki tanggung jawab yang terpisah.

| Perintah | Efek |
| ------- | ------ |
| `omnitron service install` | Mendaftarkan pengawasan OS; mode residen mengharuskan backend dan owner dalam kondisi berhenti |
| `omnitron service install --prepare` | Menyiapkan definisi layanan owner/backend independen tanpa menghentikan proses |
| `omnitron service install --prepare --owner-runtime <sha256>` | Menyiapkan versi owner yang terpasang secara terpisah dari guardian/backend yang dipilih |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Akun layanan Linux khusus mempublikasikan catatan pengawasannya yang telah diperiksa dan mempertahankan pendahulunya. |
| `omnitron service system-pair <action>` | Administrator host meninjau, menginstal, atau memulai pasangan systemd khusus. Instalasi dan mulai memerlukan tinjauan yang persis sama. |
| `omnitron service uninstall` | Menghentikan daemon yang diawasi dan menghapus layanan |
| `omnitron service status` | Memeriksa apakah OS melakukan pengawasan, dan apa yang dilaporkannya |

Persiapan secara default menetapkan kedua peran ke runtime tersegel yang dipilih. `--owner-runtime` memilih owner lain yang sudah terpasang dan terverifikasi berdasarkan SHA-256 lengkapnya. Eksekutabel native dan kapabilitas yang dideklarasikan harus memenuhi syarat backend yang dipilih. Lakukan instalasi dengan hash owner, hash backend yang dipilih, dan cakupan layanan yang sama setelah penghentian yang telah ditinjau. Ulangi `service install --prepare` saat berhenti untuk meninjau peran terpasang yang berbeda. Rencana yang disimpan harus tetap milik instance, direktori eksekusi, cakupan, dan layanan native yang sama; lingkungan privatnya yang telah divalidasi dipertahankan persis sama, termasuk secret yang tidak ada di shell saat ini. Catatan tersimpan yang tidak valid menolak persiapan. Instalasi mempertahankan pencocokan peran yang ketat di bawah kunci operasi runtime dan mengharuskan proses dalam kondisi berhenti serta layanan native dalam kondisi tenang; PID yang hilang saja tidak cukup. Perintah ini tidak menghentikan layanan, memilih fallback, atau meningkatkan kapabilitas owner lama secara otomatis. Pembaruan khusus backend menggunakan `backend upgrade` dan mempertahankan owner saat ini.

| Platform | Apa yang ditulis |
| -------- | --------------- |
| macOS | LaunchAgent di `~/Library/LaunchAgents/dev.omnitron.daemon.plist` |
| Linux | Unit pengguna systemd di `~/.config/systemd/user/omnitron-daemon.service` |

**Mulai ulang hanya terjadi saat crash**, sehingga `up` dan `down` tetap mempertahankan artinya. `omnitron down` yang berjalan anggun keluar dengan kode 0 dan tetap mati; crash atau `SIGKILL` keluar secara abnormal dan dijalankan kembali (`KeepAlive={SuccessfulExit:false}` pada launchd, `Restart=on-failure` pada systemd). Menginstal layanan tidak menghilangkan fungsi `down` dari Anda.

Dalam mode terkopel, supervisor menjalankan `daemon-entry.js` yang sama dengan yang di-fork oleh `omnitron up` — satu jalur kode daemon dengan dua peluncur — dan titik masuk tersebut memegang penjaga PID instans tunggal, sehingga keduanya tidak akan pernah bisa mengikat secara bersamaan.

## SDK Pengembangan {#development-sdk}

Mulai Omnitron 0.4.9, memulai atau memulai ulang aplikasi sumber akan menyegarkan
konteks esbuild yang ada sebelum peluncuran. Instalasi paket yang telah diperbaiki
akan di-resolve ulang meskipun berkas sumber aplikasi tidak berubah. CLI dan RPC
hanya melaporkan keberhasilan untuk aplikasi yang terkonfirmasi online; periksa peluncuran
yang gagal atau sedang berlangsung sebelum mencoba lagi.

| Perintah | Hasil |
| --- | --- |
| `omnitron sdk init` | Menyiapkan hook pnpm workspace konsumen dan lockfile distribusi |
| `omnitron sdk dev [checkout]` | Memilih SDK lokal dan memantaunya; `--stack <name>` mengaktifkan penyegaran aplikasi lokal yang dipantau |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Membangun SDK, menjalankan pohon kerja lokal yang terhenti pada infrastruktur yang telah ditinjau, dan terus memantau. Tambahkan `--no-watch` untuk sekali jalan. |
| `omnitron sdk status [--stack <name>]` | Memverifikasi impor dan menampilkan sumber aktif. Untuk sebuah stack, membandingkan output SDK dan generasi pemilik saat ini dengan tanda terima penyegaran yang tercatat. Mendukung opsi global `--json`. |
| `omnitron sdk prepare [checkout] --check` | Mengetahui apakah pemilihan pengembangan berikutnya memerlukan snapshot pemulihan. Hilangkan `--check` untuk mempertahankannya selama konsumen melayani permintaan. |
| `omnitron sdk reconcile --stack <name> --check` | Memeriksa peluncuran SDK yang tercatat terhadap pemiliknya. Hilangkan `--check` untuk mengonfirmasi peluncuran yang telah diakui. |
| `omnitron sdk adopt --stack <name> --check` | Dengan konsumen yang dihentikan, meninjau berkas saat ini. `--review <digest>` menerima status yang ditinjau dan menyimpan percobaan sebelumnya yang tidak pasti dalam riwayat. |
| `omnitron sdk registry` | Memulihkan instalasi registri yang dibekukan |
| `omnitron sdk vendored` | Memulihkan arsip SDK yang di-commit dan memverifikasi integritas lockfile, berkas terinstal, serta paket transitifnya |
| `omnitron sdk recover [--stack <name>]` | Memulihkan byte SDK yang dipertahankan dan binding dependensi tanpa membangun ulang atau menginstal |

Setiap perintah menerima `--project-dir <path>`. Pemilihan pengembang bersifat lokal pada mesin.
Watcher berjalan di latar depan pada `sdk dev`; menyimpan pemilihan tidak
membuat watcher latar belakang. Biarkan perintah tersebut tetap berjalan atau lanjutkan kembali setelah keluar.

`recover` memerlukan transisi yang dipertahankan dengan kepemilikan berkas yang terverifikasi serta
aplikasi sumber yang dihentikan. Dengan `--stack`, perintah ini juga memeriksa stack lokal yang disebutkan. Perintah ini
menolak menimpa suntingan atau output yang tidak terkait yang kepemilikannya tidak tercatat
sebelum build atau instalasi yang terganggu. Pemulihan hanya memulihkan byte dan binding; proses ini
tidak memulai ulang aplikasi atau mensertifikasi kesiapannya. Periksa `sdk status`
dan status stack yang ditinjau sebelum melanjutkan pekerjaan.

Mulai Omnitron 0.4.9, `sdk status` juga memverifikasi input build Turbo saat ini,
producer Node native, dan digest output. Perintah ini hanya melaporkan build terkini
bila semuanya cocok dengan checkpoint build yang tersimpan. Sumber atau dependensi yang berubah,
build yang tidak lengkap, atau checkpoint yang lebih lama memerlukan `sdk dev` untuk membangun ulang; inspeksi
tidak pernah menginstal, membangun, atau memulai ulang aplikasi.

Pemantauan SDK menggunakan Xec Loader untuk observasi sistem berkas. Mulai Omnitron 0.4.9, direktori yang dipantau dan berkas bersama mengikuti graf tugas Turbo; input Turbo menentukan apakah suatu perubahan memerlukan build. Deklarasikan input build di Turbo, termasuk generator dan konfigurasi bersama. Root pemantauan yang tidak didukung atau tidak terbatas menghasilkan galat eksplisit. Penyimpanan atomik dideteksi, perubahan digabungkan, dan suntingan yang dilakukan selama build akan diproses setelahnya. Output yang dihasilkan dan dependensi yang terinstal tidak memicu loop pembangunan ulang. Pembatalan akan menutup watcher dan menunggu build yang aktif selesai.
Lihat [pengembangan SDK lokal dan deployment registri](./releases.md#local-sdk-development-and-registry-deployments).

## Manajemen proyek {#project-management}

Sebuah *proyek* adalah satu repositori dengan banyak stack bernama. Daftarkan repositori
sekali saja; konfigurasi subdirektori menyumbangkan stack ke pemilik tersebut. Lihat
[proyek dan stack](./projects.md) untuk komposisi dan konsolidasi yang aman.

| Perintah | Efek |
| ------- | ------ |
| `omnitron project add <name> <path>` | Mendaftarkan repositori sekali |
| `omnitron project configuration list <project>` | Menampilkan daftar sumber konfigurasi yang dimiliki |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Mengimpor setiap stack sumber; opsi `--registration` mempertahankan namespace yang lebih lama |
| `omnitron project configuration detach <project> <name>` | Memulihkan sumber yang diimpor sebagai pendaftaran mandiri tanpa memulai ulang aplikasi |
| `omnitron project topology` (proyek opsional, `--stack <name>`) | Dependensi terkonfigurasi dan peringatan cakupan; mendukung opsi global `--json` |
| `omnitron project list` (alias `proj list`) | Menampilkan daftar proyek terdaftar |
| `omnitron project remove <name>` | Menghapus pendaftaran (tidak menghapus berkas) |
| `omnitron project scan` | Memindai bootstrap aplikasi dan melaporkan kebutuhan infrastrukturnya |

Alias: `omnitron proj` berfungsi sama dengan `omnitron project`.

## Manajemen stack {#stack-management}

*Stack* adalah lingkungan bernama di dalam sebuah proyek (nilai umumnya:
`dev`, `staging`, `prod`). Stack membatasi cakupan deployment dan
infrastruktur ke sebagian aplikasi milik proyek tersebut.

| Perintah | Efek |
| ------- | ------ |
| `omnitron stack list [-p project]` (alias `stacks list`) | Semua stack di seluruh proyek (filter dengan `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Membuat stack baru (`-t, --type local\|remote\|cluster`, default `local`; `-a, --apps` nama dipisahkan koma atau `all`, default `all`) |
| `omnitron stack delete <project> <stack>` | Menghapus stack |
| `omnitron stack status <project> <stack>` | Status per aplikasi di dalam stack |
| `omnitron stack progress <project> [stack]` | Pengamatan transfer remote terbaru per stack, node, dan aplikasi, termasuk ID operasi dan ID rilis apa pun |
| `omnitron stack diagnose <project> <stack>` | Pemeriksaan prasyarat baca-saja dan perubahan terencana sebelum dijalankan |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | Pratinjau atau konfirmasi administrator atas [pengamatan kontainer yang dipertahankan](#revalidate-local). Membiarkan aplikasi tetap berhenti atau berjalan sebagaimana kondisi awalnya. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--review <digest>]` | Pratinjau atau konfirmasi administrator untuk [muat ulang Lua gateway lokal](#reload-local-gateway) pada stack working-tree lokal yang sedang berjalan dengan kontainer yang dipertahankan. |
| `omnitron stack prepare-release <project> <stack> <release>` | Mengambil rilis yang belum ada dari store yang dikonfigurasi, memeriksa admisi target, dan menyiapkan arsip di stack lokal |
| `omnitron stack start <project> <stack> [--release <id>]` | Menjalankan stack. Rilis eksplisit menjadi pilihan lokal yang persisten. Proses start berikutnya akan menggunakannya kembali. |
| `omnitron stack start <project> <stack> --working-tree` | Menjalankan stack lokal yang berhenti dari sumber terdaftarnya dan menghapus pilihan rilisnya. Stack khusus rilis menolak opsi ini. |
| `omnitron stack resume <project> <stack>` | Melanjutkan rilis yang dipertahankan pada node-node dalam penghentian klaster terkonfirmasi. Hasil parsial dan belum terkonfirmasi keluar dengan kode bukan nol. Periksa setiap node pada output `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--dry-run] [--review <digest>]` | Periksa setiap target dengan `--dry-run`. Mode default menghentikan aplikasi dan kontainer, sambil mempertahankan volume. Tambahkan `--keep-infrastructure` untuk menghentikan aplikasi sambil mempertahankan kontainer dan kepemilikan. Gunakan mode dan digest yang sama untuk eksekusi. |
| `omnitron stack runtime <project> <stack>` | Menampilkan detail runtime (kontainer, port) |

Penghentian pemeliharaan khusus aplikasi juga menonaktifkan kelanjutan aplikasi otomatis
dan mempertahankan rilis yang dipilih. Memulai ulang backend atau owner tidak akan menjalankannya
kembali; gunakan `stack start` secara eksplisit. Kedua mode penghentian berbagi izin,
tinjauan, batas eksekusi, dan tanda terima per-node yang sama. Node remote lama yang tidak dapat
mengonfirmasi retensi akan memblokir persiapan alih-alih menerima fallback yang bersifat destruktif.
Lihat [penghentian stack terkonfirmasi](./projects.md#confirmed-stack-stops).

### Setelah restart Docker lokal {#revalidate-local}

Jika kontainer yang sama kembali sehat tetapi generasi yang teramati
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
| Hanya pengamatan native yang berbeda | `renew` | Omnitron memperbarui persetujuan menggunakan pengamatan tersebut. |
| Peluncuran sebelumnya tidak dapat direproduksi dari bukti baru | `separate-review-required` | Pemantauan menerima pengamatan baru. Peluncuran yang tersimpan tetap tidak berubah. |

Jika startup memerlukan tinjauannya sendiri, periksa dengan
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Untuk mengonfirmasi, teruskan `data.digest` yang tepat ke
`omnitron stack revalidate sample dev --review <digest>`. Perintah ini memeriksa
kontainer lagi. Kontainer pengganti atau perubahan pada owner, konfigurasi,
maupun binding ingress akan memblokir konfirmasi. Tidak ada satu pun dari kedua langkah ini yang menjalankan aplikasi,
memprovisikan kontainer, memilih rilis, atau menjalankan migrasi.

### Muat ulang modul Lua gateway lokal {#reload-local-gateway}

Pada stack working-tree lokal yang berjalan dan dimiliki secara independen dengan kontainer
gateway yang dipertahankan, administrator dapat meninjau dan memuat ulang satu file
`lua/*.lua` yang sudah ada (mode `0644`) yang berubah di antara dua commit Git 40-karakter
yang berbeda tanpa menghentikan aplikasi atau mengganti kontainer.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

Pratinjau membaca kedua commit dari objek Git lokal, memverifikasi bahwa HEAD, indeks
Git, dan file terpasang langsung cocok dengan `--to`, memvalidasi empat mount
gateway baca-saja (`nginx.conf`, `docker-entrypoint.sh`, `maintenance.html`, `lua`),
serta mengembalikan `operation: "reload"` (atau `"adopt"` ketika muat ulang yang dikonfirmasi
sebelumnya hanya menunggu rekonsiliasi monitor) bersama `digest` SHA-256
64-karakter. Konfirmasi dengan `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Muat ulang menguji konfigurasi OpenResty, mencatat tanda terima niat privat di bawah
`~/.omnitron/gateway-reloads/<container-id>/checkout.json`, mengirimkan satu sinyal
`HUP`, menunggu worker pengganti di bawah proses master yang sama, dan memperbarui persetujuan
start yang tersimpan hanya ketika `launch` bernilai `renew`. Jika konfirmasi RPC hilang
selama proses konfirmasi, CLI keluar dengan kode bukan nol beserta `outcome: "unknown"` dan tidak
mencoba ulang secara otomatis; periksa stack dan jalankan pratinjau kembali sebelum mengambil tindakan
lain.

### Mulai ulang dengan infrastruktur yang dipertahankan {#restart-with-preserved-infrastructure}

Untuk rilis yang dipertahankan, periksa start pelestarian sebelum eksekusi:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Setelah penghentian yang ditinjau, gunakan digest yang dikembalikan untuk start yang tepat tersebut:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Start pelestarian memeriksa ulang admisi rilis dan bukti infrastruktur native.
Langkah ini melewati provisi, penyiapan, migrasi, unggahan statis, dan provisi
lingkungan; ketidaksesuaian akan menolak start. Perubahan runtime atau jalur terpasang
dapat membatalkan digest sebelumnya, sehingga memerlukan tinjauan baru.

`stack stop --keep-infrastructure` secara persisten memilih kebijakan pelestarian. Start
biasa atau autostart tidak dapat menggantinya secara diam-diam dengan rekonsiliasi.
`--infrastructure reconcile` secara eksplisit adalah operasi provisi, penyiapan, dan
migrasi yang ditinjau secara terpisah. Lihat [kepemilikan infrastruktur](./infrastructure.md#infrastructure-ownership)
untuk batas tanggung jawab.

Sebelum start pertama atau setelah mengubah suatu lingkungan:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Laporan yang sama muncul di bawah **Stacks → Diagnose** di Console. JSON mencakup
`checkedAt`, `durationMs`, `status`, `checks` terstruktur, dan cakupan `deferred`
eksplisit. Kode keluar `0` berarti pemeriksaan prasyarat lolos, kemungkinan dengan
pembuatan/unduhan yang direncanakan; `1` berarti ditemukan pemblokir; `2` berarti bukti tidak lengkap
atau permintaan gagal. Pemeriksaan prasyarat yang berhasil tidak menjamin migrasi
basis data atau startup aplikasi. Tidak ada provisi atau migrasi yang dijalankan.

Pemeriksaan Docker lokal mencakup kepemilikan kontainer yang dideklarasikan, perubahan spesifikasi,
kesehatan, ketersediaan image dan volume bernama, bind mount, serta konflik port host.
Pemeriksaan host target remote tetap secara eksplisit tidak lengkap; `infra inspect` dan
`node check` memberikan bukti pelengkap. Konfigurasi proyek adalah konfigurasi yang
dimuat oleh daemon; muat ulang konfigurasi tersebut setelah menyunting file konfigurasi proyek.

### Memindahkan stack yang berhenti ke node yang ditinjau {#move-a-stopped-stack}

| Perintah | Apa yang ditetapkannya |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Menangkap deklarasi deployment portabel pada mesin build yang memenuhi kualifikasi. |
| `omnitron stack review-host-bindings <project> <stack>` | Membaca konfigurasi host publik dan digest unit untuk rilis dan penerima. |
| `omnitron host-config attest <profile>` dan `omnitron host-config receive <ticket>` | Mengatestasi konfigurasi privat yang terpasang dan mengotorisasi instalasi pasif berumur pendek pada penerima Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Memasang konfigurasi host yang ditinjau menggunakan tiket penerima. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Memeriksa subalamat mainnet Monero yang diterbitkan terhadap wallet menggunakan sidik jari bergaram yang dibaca dari input standar. |
| `omnitron stack select-placement <project> <stack>` | Meninjau rilis dan penerima dari stack yang berhenti. Meneruskan digest yang dikembalikan ke `--review` akan mencatat penempatan tersebut. |

Keputusan penempatan menentukan tujuannya. Verifikasi kesehatan runtime dan data aplikasi setelah peluncuran. [Siklus hidup rilis](./releases.md)

## Siklus hidup aplikasi {#app-lifecycle}

`omnitron watch` mengontrol pengamatan sumber untuk satu aplikasi. Gunakan `omnitron watch status <app>` untuk memeriksa pendaftarannya, `omnitron watch suspend <app>` untuk menahannya saat proses berjalan, dan `omnitron watch resume <app> <receipt>` untuk memulihkan pendaftaran tersebut guna perubahan di masa mendatang.

Perintah-perintah ini menerima argumen `[app]`. Tanpa argumen aplikasi, perintah
beroperasi pada **semua** aplikasi yang dikelola.

`start`, `stop`, dan `restart` menggunakan output teks di versi 0.4.9. Perintah-perintah ini menolak `--json` dan
`OMNITRON_OUTPUT=json` sebelum memulai tindakan. Gunakan `omnitron list --json`
untuk pengamatan terstruktur atas status aplikasi yang dihasilkan.

| Perintah | Efek |
| ------- | ------ |
| `omnitron start [app]` | Menjalankan aplikasi bernama melalui daemon yang sedang berjalan. Start seluruh armada juga dapat menjalankan daemon yang berhenti. |
| `omnitron stop [app] [-f]` | Menghentikan aplikasi yang dipilih. Berikan `--force` untuk meminta penghentian paksa. |
| `omnitron restart [app]` | Hentikan + jalankan |
| `omnitron reload [app]` | Memuat ulang aplikasi tersupervisi bernama satu proses anak pada satu waktu. Aplikasi klasik akan dimulai ulang. Perintah massal saat ini memicu restart penuh. |

Gunakan nama aplikasi lengkap seperti `omnitron start project/test/api` atau `omnitron stop project/test/api` untuk membatasi permintaan ke satu grup proses. Aplikasi yang sudah ada menggunakan definisi peluncuran terdaftarnya, termasuk setelah proyek dimuat ulang. Nama pendek yang dimiliki bersama oleh dua stack mengharuskan operator memilih nama lengkapnya. Ketika handle terdaftar tidak ada, start dan restart menerima deklarasi dari proyek dan stack yang cocok. Jika start bernama tidak dapat menjangkau daemon, perintah keluar dengan galat. Menjalankan daemon dengan `omnitron up` juga dapat menjalankan stack yang dikonfigurasinya. Gunakan `omnitron stop all` untuk menargetkan setiap aplikasi yang dikelola. Operasi-operasi ini memerlukan daemon yang responsif. Start dan stop melaporkan kegagalan koneksi dengan kode keluar bukan nol. Di versi 0.4.9, restart dapat mengembalikan kode keluar 0 setelah melaporkan daemon yang tidak tersedia; konfirmasikan status aplikasi yang teramati alih-alih hanya mengandalkan kode keluar tersebut. Jika koneksi terputus setelah mengirim permintaan, periksa `omnitron list` sebelum mencoba ulang. Gunakan `omnitron down` untuk mematikan daemon secara eksplisit.

Perintah `stop` bernama mengontrol grup proses saat ini; perintah ini **tidak** menyimpan
pengecualian aplikasi secara persisten dalam stack yang diaktifkan. Start stack berikutnya atau pemulihan saat boot
dapat menjalankan aplikasi tersebut kembali. Jangan jadikan tanda terima penghentian yang berhasil sebagai
jaminan bahwa port atau identitas beban kerja tetap tersedia untuk penggantinya.
`stack stop` mencatat niat persisten untuk **keseluruhan stack**; ini bukan pengganti
untuk mengecualikan satu aplikasi sementara aplikasi lain yang bersaudara tetap aktif.
[Kontrak pemilik terlingkup](./backend-handoff.md#owner-compatibility) menyediakan
batas tingkat lebih rendah, namun siklus hidup per-aplikasi publik belum memaparkan
jaminan tersebut.

## Informasi {#information}

| Perintah | Efek |
| -------- | ---- |
| `omnitron list` (alias `ls`) | Satu baris per aplikasi, lalu satu baris per proses topologi |
| `omnitron status` | Ringkasan seluruh daemon (aplikasi, uptime, leader, infrastruktur) |
| `omnitron config [--json]` | Mencetak konfigurasi ekosistem yang telah diselesaikan |
| `omnitron init [--force]` | Menulis starter di direktori saat ini. Menimpa konfigurasi yang sudah ada memerlukan konfirmasi atau `--force` secara eksplisit. |
| `omnitron init --existing --check` | Mempratinjau deklarasi kerangka kerja dan konfigurasi untuk paket atau workspace yang sudah ada. |
| `omnitron init --existing` | Menulis konfigurasi aplikasi dan stack kosong untuk registrasi. |

Membatalkan prompt penimpaan dengan Ctrl+C mempertahankan konfigurasi yang sudah ada dan keluar dengan status `130`. Penggantian non-interaktif memerlukan `--force`. Mulai Omnitron 0.4.15, `--automation`, `--database`, dan `--service` memilih kapabilitas independen untuk [starter proyek baru](./projects.md#choose-a-project). Untuk workspace yang sudah ada, ikuti [panduan registrasi](./projects.md#bring-an-existing-project).

**Membaca baris anak pada `omnitron list`.** Setiap baris yang menjorok ke dalam adalah satu entri dari topologi proses aplikasi, dan dua kolomnya menyampaikan hal yang tidak bisa diwakili oleh satu angka saja.

Entri pool — yang mendeklarasikan `instances > 1` — menjalankan beberapa proses dan baris tersebut mencetak salah satu pid-nya, sehingga juga mencetak jumlah worker aktifnya: `transform (worker) ×2`. Ketika jumlah tersebut menyimpang dari yang dideklarasikan oleh topologi, baris akan menampilkan `×1/2` berwarna kuning; `doctor` melaporkan penyimpangan yang sama sebagai temuan.

`RST` menampilkan `-`, bukan `0`, ketika tidak ada yang menghitung restart untuk baris tersebut. Supervisor menyimpan hitungan restart per anak, dan pool bukanlah anak supervisor, sehingga untuk baris pool jawaban yang jujur adalah bahwa hal itu tidak dilacak. `0` akan membuat "tidak pernah di-restart" dan "tidak dihitung" terlihat identik.

`UPTIME` adalah uptime dari proses yang pid-nya dicetak pada baris tersebut — bukan uptime aplikasinya. Anak yang baru saja di-restart satu jam lalu di bawah aplikasi yang sudah aktif selama seminggu akan terbaca satu jam.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Perintah ini menggunakan kolektor terbatas yang sama dengan Console **System**. Node bernama dikueri melalui mesh terautentikasi. JSON menyertakan target, waktu pengumpulan, kelengkapan, dan snapshot lengkap. Periksa `snapshot.unanswered` untuk melihat kegagalan per kolektor. Kode keluar 1 menunjukkan pembacaan tidak tersedia, kedaluwarsa, atau parsial, atau jam host yang terlalu jauh di depan. JSON tetap memuat setiap pengukuran yang berhasil.

Memulai stack juga mengekspos hasilnya dalam JSON. `outcome: "confirmed"` mensyaratkan stack yang berjalan, setiap aplikasi yang dilaporkan berstatus online, dan tidak ada infrastruktur atau node yang hilang. Balasan parsial menyertakan resource yang terdampak dan menetapkan kode keluar 1. Timeout transport membiarkan hasilnya tidak terkonfirmasi. Periksa riwayat stack dan deployment sebelum mengulang permintaan.

## Pemantauan {#monitoring}

Mode residen menggunakan layanan owner dan backend guardian yang independen. Lihat [penggantian backend](./backend-handoff.md#independent-os-supervision) untuk persiapan, pemulihan crash, cakupan sistem, dan batasan kegagalan owner.

### `omnitron logs [app]` {#omnitron-logs-app}

Memantau log secara langsung. Kosongkan `[app]` untuk membaca log milik daemon sendiri.

| Opsi | Efek |
| ---- | ---- |
| `-f, --follow` | Mengalirkan entri baru |
| `-n, --lines <N>` | Menampilkan N entri terakhir (default `50`) |
| `-l, --level <lvl>` | Tingkat keparahan minimum untuk `trace`, `debug`, `info`, `warn`, `error`, atau `fatal`. Gunakan `unknown` atau level yang didefinisikan aplikasi untuk pencocokan persis. |
| `-g, --grep <pattern>` | Menyaring berdasarkan regex pesan |
| `--file` | Membaca dari file log (fallback otomatis saat daemon offline) |
| `--node <name-or-id>` | Membaca catatan tereplikasi dari satu node jarak jauh yang terdaftar; tidak pernah melakukan fallback ke file lokal |

Gunakan handle aplikasi lengkap untuk diagnostik produksi:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` menyelesaikan nama node atau prefiks ID unik melalui registri dan menggunakan kontrak `OmnitronLogs.streamLogs` yang sama dengan Console. `--node` dan `--file` bersifat saling eksklusif. Kosongkan `--node` untuk mesin lokal. Output JSON mencatat sumber dan node; hasil kosong tidak membuktikan bahwa tidak ada permintaan yang terjadi.

### `omnitron monit` {#omnitron-monit}

Dasbor TUI langsung — aplikasi terminal yang menampilkan hitungan CPU / RSS / restart per proses secara real time. Keluar dengan `q`.

### `omnitron health [app]` {#omnitron-health-app}

Laporan kesehatan komposit dari indikator `titan-health`.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Snapshot penghitung CPU / memori / latensi / RPC saat ini.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Memeriksa kesehatan yang dilaporkan aplikasi, kesiapan yang dideklarasikan, dan ketersediaan HTTP/TCP. Proses yang aktif atau HTTP 200 tidak dapat mengesampingkan pemeriksaan aplikasi yang gagal. Tanpa nama aplikasi, menyertakan setiap aplikasi lokal dan infrastruktur stack yang dideklarasikan.

Gunakan `omnitron --json health-check [app]` untuk laporan terstruktur yang sama. Baik mode manusia maupun JSON keluar dengan status 1 ketika ada pemeriksaan yang terdegradasi atau tidak sehat; output JSON mempertahankan masing-masing pemeriksaan beserta alasannya.

### `omnitron discover` {#omnitron-discover}

Memindai Docker + SSH pada host yang dikenal untuk mencari proses yang dikelola Omnitron tetapi belum ada di registri. Berguna saat memigrasikan fleet yang sudah ada.

## Penskalaan {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Mengubah ukuran satu pool proses yang dideklarasikan dalam aplikasi bootstrap yang sedang berjalan. Nama proses wajib diisi; aplikasi klasik dan proses singleton tidak dapat diubah ukurannya. Jumlahnya harus berupa bilangan bulat aman positif. Pool tetap menerima nilai 1 hingga `maxInstances` yang dikonfigurasi (ukuran yang dideklarasikan bila tidak ada maksimum yang dikonfigurasi). Pool otomatis mempertahankan ukuran awal yang dideklarasikan sebagai minimum dan menggunakan nilai maksimum yang dikonfigurasi, atau empat kali ukuran awalnya jika dihilangkan.

Perintah ini mengubah keanggotaan runtime hingga restart berikutnya. Ini tidak menulis ulang konfigurasi aplikasi; restart mengembalikan ukuran yang dideklarasikan, dan penskalaan otomatis tetap aktif. Hasilnya melaporkan jumlah teramati dari pool yang dipilih. Untuk agen, `omnitron --json scale <app> <count> --process <name>` mengembalikan permintaan, pengamatan, dan `lifetime: "until-restart"`. Jika permintaan yang dikirim mengalami timeout atau hasilnya tidak diketahui, periksa pool tersebut sebelum mencoba lagi.

Owner harus mengiklankan `processPoolResize@1`. Owner versi lama akan menolak permintaan tanpa mengubah aplikasi. Memperbarui backend saja tidak menambahkan kapabilitas ini ke owner yang sedang berjalan.

## Diagnostik {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Satu pemindaian menyeluruh ke seluruh instalasi, melaporkan masalah beserta bukti yang mengidentifikasinya dan perintah yang memperbaikinya.

Perintah ini membaca database secara langsung alih-alih melalui daemon, karena daemon yang skemanya hilang masih dapat menjawab RPC dengan baik.

**Yang diperiksa.** Setiap `id` temuan diawali dengan area asalnya, sehingga tabel ini merupakan daftar yang sama dengan yang digunakan oleh output:

| Area | Yang diperiksa |
| ---- | -------------- |
| `daemon` | Apakah daemon menjawab, seberapa cepat, apakah baru saja restart, apakah sedang mengagregasi metrik |
| `app` | Aplikasi terkelola beserta sub-prosesnya, serta port yang diklaim dibandingkan dengan port tempat aplikasi menjawab |
| `disk` | Ruang kosong pada sistem file instance serta kesehatan RAID atau NVMe Linux. [Periksa peringatan penyimpanan](./diagnostics.md#host-storage-health). |
| `infra` | Kontainer infrastruktur, kesehatannya, port yang dipublikasikan, dan kontainer yang terlepas dari stack |
| `db` | Keterjangkauan, tabel yang dibutuhkan daemon, migrasi tertunda, dan tabel yang membengkak alih-alih sekadar berukuran besar |
| `build` | Source yang lebih baru daripada output build-nya, source yang belum pernah di-build, dan daemon yang lebih lama daripada build yang sedang dijalankannya |
| `webapp` | Apakah Console sedang disajikan dan apakah proxy-nya menjangkau daemon |
| `logs` | Satu pesan yang mendominasi error hari itu; pengulangan yang mendominasi ketika tidak ada satu pesan pun yang mendominasi; baris yang disimpan dua kali; operasi yang dicoba ulang tanpa batas |
| `alerts` | Aturan peringatan aktif yang ekspresinya tidak akan pernah bisa terpicu |
| `metrics` | Apakah ada pembacaan CPU atau memori yang masuk sama sekali |
| `project` | Konfigurasi setiap proyek terdaftar, dibaca dari file alih-alih dari daemon |
| `auth` | Metode RPC mana yang menjawab tanpa kredensial, dan apakah daemon dapat dijangkau dari luar host ini |
| `doctor` | Pemeriksaan yang gagal karena masalahnya sendiri, sehingga celah tidak pernah tersembunyi |

| Opsi | Efek |
| ---- | ---- |
| `--json` | Output yang dapat dibaca mesin (lihat di bawah) |

Kode keluar bernilai `1` ketika ada temuan dengan tingkat keparahan `error`, sehingga dapat berfungsi sebagai gerbang CI.

**Apa arti "tidak ada masalah yang ditemukan".** Pemeriksaan yang tidak dapat dijalankan dilaporkan secara terpisah dari pemeriksaan yang berjalan dan tidak menemukan apa pun:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Database yang tidak dapat dijangkau menjatuhkan lima pemeriksaan bersamanya, dan daemon yang tidak menjawab menjatuhkan tujuh pemeriksaan. Tanpa bagian tersebut, celah yang senyap dan hasil yang bersih akan tercetak identik, padahal keduanya mengarahkan operator ke arah yang berlawanan.

Dalam `--json`, pembedaan yang sama berupa dua field:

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

Temuan membawa `id` yang stabil — `db.unreachable`, `app.port-unreachable`, `infra.detached`, `build.stale-sources`, `auth.anonymous-surface`, `logs.retry-loop`, `project.config-unloadable`, dan seterusnya. Entri `skipped` menyebutkan `id` yang semestinya dilaporkan oleh pemeriksaannya, atau `prefix.*` bila pemeriksaan tersebut melaporkan beberapa id.

`project.config-unloadable` penting diketahui sebelum Anda membutuhkannya: daemon menolak untuk berjalan terhadap konfigurasi yang tidak dapat dimuatnya, alih-alih berjalan tanpa aplikasi sama sekali, sehingga temuan inilah yang seharusnya disampaikan oleh `omnitron up` yang gagal di direktori proyek tersebut. Pemeriksaan ini membaca file alih-alih bertanya kepada daemon, karena daemon yang memegang konfigurasi yang dimuat berjam-jam lalu tidak dapat memberi tahu Anda bahwa file tersebut telah diedit sejak saat itu.

### `omnitron inspect <app>` {#omnitron-inspect-app}

Diagnostik mendalam untuk sebuah aplikasi — layanan yang diekspos, rincian memori, permintaan yang tertunda.

| Opsi | Efek |
| ---- | ---- |
| `--graph` | Merender graf dependensi DI langsung alih-alih memori/layanan |
| `--format <mermaid|dot|json>` | Format graf (default `mermaid`) |
| `--focus <token>` | Membatasi graf ke satu token + closure-nya |
| `--direction <ancestors|descendants|both>` | Arah closure (default `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Memanggil metode RPC pada aplikasi terkelola:

```bash
omnitron exec api users findById u_42
```

Argumen diuraikan sebagai JSON bila terlihat seperti JSON, jika tidak diperlakukan sebagai string.

### `omnitron env <app>` {#omnitron-env-app}

Menampilkan variabel lingkungan yang telah diselesaikan untuk sebuah aplikasi (setelah menggabungkan penimpaan proyek / stack / per-aplikasi).

## Daemon jarak jauh {#remote-daemons}

Gunakan [pemeriksaan peran dan proses](#check-a-running-node) yang sama untuk node lokal dan jarak jauh.

| Perintah | Efek |
| -------- | ---- |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Mendaftarkan remote (port default `9700`) |
| `omnitron remote remove <alias>` | Menghapus pendaftaran |
| `omnitron remote list` | Menampilkan daftar remote terdaftar |
| `omnitron remote status <alias>` | Memeriksa peran yang berjalan, pengamatan owner, dan proses aplikasi |

## Operasi fleet {#fleet-operations}

Mengagregasi di seluruh remote (dan daemon lokal).

| Perintah | Efek |
| -------- | ---- |
| `omnitron fleet status` | Status di seluruh fleet |
| `omnitron fleet health` | Kesehatan di seluruh fleet |
| `omnitron fleet metrics` | Metrik teragregasi di seluruh fleet |

Untuk sistem Linux terdaftar, ikuti [pengiriman dan transisi](./cluster.md#linux-system-delivery).
Untuk aset aplikasi, lihat [penyiapan dan publikasi gateway](./releases.md#prepare-gateway).

## Cluster (pemilihan leader) {#cluster-leader-election}

| Perintah | Efek |
| -------- | ---- |
| `omnitron cluster status` | Otoritas terkonfirmasi, alasan, kesegaran lease, epoch, dan operasi yang dipagari penerima. Mendukung `--json` |
| `omnitron cluster step-down` | Melepas lease saat ini sebagai administrator |

Operasi cluster memerlukan `cluster.enabled: true` pada konfigurasi daemon.

## Rahasia (terenkripsi saat disimpan) {#secrets-encrypted-at-rest}

| Perintah | Efek |
| ------- | ------ |
| `omnitron secret set <key>` | Menyimpan rahasia menggunakan input terminal tersembunyi atau stdin |
| `omnitron secret set <key> --stdin` | Input stdin eksplisit untuk otomatisasi |
| `omnitron secret get <key>` | Membaca rahasia yang didekripsi |
| `omnitron secret list` | Mencantumkan semua kunci (nilai disembunyikan) |
| `omnitron secret delete <key>` | Menghapus rahasia |

Daemon menyimpan amplop terenkripsi dalam penyimpanan status SQLite miliknya;
`~/.omnitron/secrets.enc` yang sebelumnya merupakan sumber migrasi warisan. Daemon yang sedang berjalan memiliki hak tulis ke brankas. Penulisan RPC yang ditolak tidak pernah beralih untuk mengubah berkasnya secara langsung.

Abaikan nilai untuk memasukkannya tanpa echo di terminal, atau berikan dari sumber
yang aman melalui stdin. Input dibatasi hingga 64 KiB; satu LF atau CRLF di bagian akhir akan dihapus.
Input kosong dan sumber posisional/`--stdin` yang bertentangan akan ditolak. Nilai posisional tetap kompatibel, tetapi memicu peringatan karena riwayat shell dan argumen proses dapat mengeksposnya. `secret get` sengaja mencetak nilainya; gunakan hanya ketika output tersebut memang diinginkan.

Simpan referensi dalam konfigurasi proyek, misalnya
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Referensi membatasi
aplikasi mana yang menerima nilai tersebut. Jangan menaruh kredensial dalam berkas sumber,
bundel frontend, atau argumen perintah. Enkripsi saat disimpan tidak menghilangkan
kebutuhan untuk melindungi frasa sandi brankas, cadangan status, dan akun host.

Deployment jarak jauh mengirimkan konfigurasi yang telah diselesaikan dan lingkungan migrasi melalui
saluran SSH stdin milik Xec, alih-alih menyematkan kredensial dalam argumen perintah.
Lease deployment yang ada tetap membatasi operasi tersebut. Konfigurasi node
diwujudkan dalam berkas privat (0600) sehingga aplikasi dapat memulai ulang secara independen
dari pengontrol; administrator host tersebut dapat membacanya. Output migrasi
menggunakan penyunting diagnostik umum, tetapi aplikasi tetap harus menghindari pencetakan
nilai rahasia itu sendiri. Migrasi yang gagal atau terganggu tidak dicoba ulang
secara otomatis: periksa buku besarnya sebelum memutuskan apakah akan menjalankannya kembali.

## Deployment {#deployment}

### Deployment dan rollback stack {#stack-deployment-and-rollback}

Deploy rilis yang sudah dibangun dengan `omnitron stack start <project> <stack> --release <id>`.
Kembali ke rilis sebelumnya menggunakan alur kerja yang sama dengan ID sebelumnya yang telah
ditinjau. Admisi, pemeriksaan transfer yang berlaku, dan kesiapan tetap berlaku. Untuk stack lokal, lihat [Pin stack lokal](./releases.md#pin-a-local-stack) untuk persiapan, peralihan terkontrol, dan rollback.

`omnitron deploy app` dan `omnitron rollback` dipertahankan sebagai perintah yang menolak eksekusi: keduanya keluar
dengan status bukan nol tanpa mengubah aplikasi. Jalur per-aplikasi sebelumnya dapat memulai ulang
kode saat ini tetapi tidak dapat memasang versi yang diminta atau memulihkan artefak
sebelumnya. Mutasi RPC yang sesuai juga menolak sebelum perubahan basis data atau proses
terjadi. Tidak ada peluncuran rolling, blue-green, atau canary yang tersirat dengan menerima
label strategi dalam catatan historis.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Bangun artefak aplikasi tanpa mengirim atau memulainya. Untuk membangun rilis
beserta commit sumber, manifes, dan gerbang, gunakan `omnitron release build`.

## Tor {#tor}

### `omnitron tor` {#omnitron-tor}

Menampilkan alamat onion layanan tersembunyi Tor untuk stack yang sedang
berjalan. Perintah tingkat atas; tanpa flag.

## Infrastruktur {#infrastructure}

Mengelola kontainer infrastruktur (Postgres / Redis / MinIO /
kustom) yang diprovisikan sesuai `omnitronConfig.infrastructure` masing-masing aplikasi.

| Perintah | Efek |
| ------- | ------ |
| `omnitron infra up` | Memprovisikan dan memulai semua layanan infra |
| `omnitron infra down` | Menghapus kontainer yang dimiliki oleh konfigurasi mandiri saat ini dan mempertahankan volumenya. Opsi `--volumes` warisan ditolak. |
| `omnitron infra status [--stack <project>/<stack>]` (alias `infra ps`) | Memeriksa host ini, atau menyelesaikan stack terdaftar dan menampilkan kontainer lokalnya atau pengamatan per-node jarak jauh. [Membaca inventaris](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Melihat log untuk satu atau semua layanan infra |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Membuka shell PostgreSQL stack lokal atau menjalankan SQL satu kali. Perintah ini mengembalikan status keluar klien. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Membuka shell Redis stack lokal atau mengeksekusi perintah Redis pada basis data yang dipilih. |
| `omnitron infra migrate [app] [--dry-run]` | Dalam ekosistem mandiri, menyelesaikan aplikasi yang dipilih ke skrip migrasi paket dan menjalankan setiap paket satu kali sesuai urutan dependensi. Pratinjau paket dengan `--dry-run`. Skrip yang gagal menghentikan urutan dan mengidentifikasi aplikasinya. |
| `omnitron infra reset --yes` | Membuat ulang kontainer yang dimiliki menggunakan volume yang sudah ada. |

Mutasi infrastruktur langsung memerlukan instalasi mandiri. Untuk proyek yang mendeklarasikan stack bernama, gunakan siklus hidup proyek dan stack untuk memprovisikan atau menghapus kontainer. Node yang terdaftar memerlukan admisi melalui protokol siklus hidup klaster. Operasi kontainer langsung memverifikasi kepemilikan dan menggunakan ID Docker yang teramati sebelum penghapusan.

## Pipeline (otomatisasi Xec) {#pipelines-xec-automation}

| Perintah | Efek |
| ------- | ------ |
| `omnitron pipeline check <file>` | Memvalidasi definisi JSON dan graf dependensinya secara luring. |
| `omnitron pipeline list` | Mencantumkan semua pipeline |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Membuat definisi JSON, atau mengganti revisi yang telah ditinjau tanpa menimpa suntingan bersamaan |
| `omnitron pipeline run <id> [--params-file <file>]` | Membaca revisi saat ini dan mengirimkannya untuk eksekusi |
| `omnitron pipeline status <runId> [--json] [--output]` | Memeriksa langkah, percobaan, status, dan secara opsional output yang dipertahankan |
| `omnitron pipeline cancel <runId>` | Meminta pembatalan dan menunggu eksekusi yang dimiliki |

Semua metode RPC pipeline memerlukan `admin`. Parameter adalah data, bukan substitusi sumber. Eksekusi yang gagal, dibatalkan, dan terganggu menghasilkan kode keluar perintah status bukan nol. Lihat [Otomatisasi Xec](./automation.md) untuk definisi, batasan, dan perilaku pemulihan.

## Pencadangan {#backups}

| Perintah | Efek |
| ------- | ------ |
| `omnitron backup create [database]` | Mencadangkan satu database, atau setiap database stack yang diprovisikan secara lokal jika tanpa argumen |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Mengambil isi objek saat ini dari satu bucket |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Mengambil identitas onion dari satu stack |
| `omnitron backup full` | Mengunjungi database stack, bucket MinIO yang dideklarasikan, kunci Tor, dan status daemon pada host ini |
| `omnitron backup list` | Menampilkan daftar cadangan beserta ID, stack, target, dan bucket-nya |
| `omnitron backup restore <id>` | Memulihkan ke asal yang tercatat |
| `omnitron backup schedule <target> <cron>` | Menjadwalkan satu database, `all` database, atau eksekusi `full` |
| `omnitron backup schedules` | Menampilkan jadwal yang dikonfigurasi, hasil terbarunya, dan eksekusi berikutnya |
| `omnitron backup unschedule <target>` | Menghapus jadwal |

Untuk mengecualikan satu database lokal dari eksekusi berulang `all` atau `full`, konfigurasikan
[pengecualian database terjadwal](./configuration.md#scheduled-database-exclusions)
pada daemon yang memiliki jadwalnya. `omnitron backup schedules` mengidentifikasi
database yang hanya tersedia untuk pencadangan manual. Keluaran JSON-nya menyertakan
`scheduledDatabaseExclusions` yang dimuat dan `excludedDatabases` untuk setiap eksekusi. Perintah manual
`omnitron backup create catalog/dev/cache` tetap mencadangkan database yang dipilih.

Gunakan project dan stack secara eksplisit untuk pencadangan resource. Infrastruktur yang dipertahankan
saat writer aplikasi dihentikan tetap dapat dialamatkan. Daemon memverifikasi
kepemilikan kontainer dan menggunakan ID imutabelnya. Indeks arsip mencatat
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
dan kegagalan. Eksekusi ini mencakup resource yang diprovisikan pada daemon penerima;
eksekusi ini tidak otomatis menghubungi daemon jarak jauh. Inventaris bucket MinIO berasal
dari `buckets` yang dideklarasikan pada stack. Pengambilan artefak eksplisit dapat menyebutkan bucket lain
pada layanan terprovisi yang sama.

Isi objek dialirkan melalui pipeline pencadangan bersama dengan konkurensi terbatas.
Setiap operasi memiliki direktori kredensial privat; kredensial tidak muncul di
argumen perintah host. Snapshot diterbitkan hanya setelah transfer dan validasi arsip
selesai. Perubahan inventaris selama penyalinan, nama objek yang tidak didukung, dan nama
yang bertabrakan pada sistem berkas portabel akan menyebabkan kegagalan eksplisit.

Arsip objek ini mempertahankan byte saat ini, bukan riwayat versi S3, kebijakan,
metadata objek, atau tag. Eksekusi full bukanlah snapshot atomik lintas layanan.
Hentikan sementara writer ketika konsistensi aplikasi diperlukan. Pemulihan menimpa
kunci yang diarsipkan, membiarkan kunci lain tetap utuh, dan memerlukan bucket yang sudah ada. Jika pemulihan
terganggu, rekonsiliasi tujuan terlebih dahulu sebelum menjalankan kembali writer.

Dump database menggunakan berkas staging privat dan satu tenggat waktu untuk proses lokal,
kompresi, penulisan berkas, dan penerbitan. Anggaran transfer database default adalah
30 menit per dump atau pemulihan. Konfigurasikan pada setiap daemon, seperti dijelaskan di
[kebijakan pencadangan database](./configuration.md#database-backup-policy). Tujuan
dibuat secara eksklusif; berkas yang sudah ada tidak pernah ditimpa. Isi berkas dan
direktori induknya disinkronkan sebelum penerbitan yang berhasil diakui. Jika penerbitan
atau pengindeksan tidak dapat dikonfirmasi, tujuan yang sudah lengkap tetap dipertahankan dan pesan galat
menyebutkan berkas serta ketidakpastiannya. Periksa path tersebut dan indeks cadangan sebelum
mengulangi operasi.

Catatan historis `.meta.json` dihapus hanya setelah indeks SQLite secara tahan lama
mengonfirmasi identitas dan metadata yang sama. Galat database, catatan yang berkonflik, atau
kegagalan penghapusan berkas akan mempertahankan sumbernya untuk percobaan ulang nanti. Ini melindungi indeks;
hal ini tidak memverifikasi bahwa suatu arsip dapat memulihkan data aplikasinya.

Permintaan yang gagal, pengambilan parsial, dan eksekusi pengambilan kosong mengembalikan status keluar CLI
bukan nol. Mutasi pemulihan dan jadwal memerlukan konfirmasi positif.
Perintah baca membedakan data diagnostik yang hilang dari indeks kosong dan tetap
menampilkan stack yang tidak tercakup saat tidak ada cadangan atau jadwal. Eksekusi terjadwal
yang gagal sebelumnya tetap menjadi peringatan pada kueri status yang sebenarnya berhasil.

`omnitron backup schedules` melaporkan anggaran transfer database yang efektif di samping
jadwal dan hasil terakhirnya; `--json` mengembalikan data diagnostik yang sama.
Anggaran yang habis adalah operasi yang gagal, bukan pencadangan parsial yang berhasil.
Pemulihan PostgreSQL mengabaikan berkas startup `psql` pribadi dan berhenti pada galat SQL
pertama. Baik galat SQL maupun timeout tidak melakukan rollback terhadap pernyataan yang sudah diterapkan ke
target: pemulihan bukan merupakan satu transaksi tunggal. Biarkan writer tetap berhenti dan
periksa tujuan sebelum memutuskan apakah akan memulihkan lagi atau memulihkan dengan
cara lain.

Klien Docker lokal yang keluar tidak membuktikan bahwa perintah di dalam kontainernya telah
berhenti. Pipeline melaporkan pembersihan yang belum terselesaikan alih-alih mengklaim penghentian.
Anggaran database berlaku untuk setiap dump atau pemulihan PostgreSQL pada daemon ini;
transfer S3 dan arsip Tor memiliki batas terpisah. Penimpaan per database dan
penghentian exec di dalam kontainer yang terverifikasi belum diimplementasikan.

### Memeriksa dan merekonsiliasi satu operasi {#backup-operation-recovery}

**Tersedia sejak Omnitron 0.4.13.** Perintah-perintah ini mengekspos kontrak operasi
`OmnitronBackups` yang sudah ada. Perintah ini menggunakan tanda terima yang sama dengan controller;
tidak ada registri pekerjaan CLI yang terpisah.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` mencantumkan percobaan pencadangan dan pemulihan yang belum selesai. Dengan UUID lengkap, perintah ini
membaca percobaan tersebut, termasuk riwayat terminalnya. Inspeksi bersifat hanya-baca.
Pembatalan dan rekonsiliasi memerlukan administrator dan revisi persis
yang telah diperiksa. Revisi yang usang akan gagal tanpa mengambil revisi yang lebih baru dan
mengulangi tindakan.

`reconcile` mengamati eksekusi yang sama; ia tidak pernah mengulangi dump atau pemulihan.
`cancel` meminta pemilik untuk menghentikan percobaan tersebut dan menunggu konfirmasinya dalam batas waktu tertentu.
Rekonsiliasi yang berhasil dapat mengembalikan pencadangan yang **gagal**: itu berarti eksekusinya yang berhenti
telah dikonfirmasi, bukan berarti arsip berhasil dibuat. Hasil yang belum selesai atau tidak diketahui
mengembalikan kode keluar bukan nol dan `BACKUP_OUTCOME_UNCONFIRMED`, dengan tanda terima lengkap
di dalam galat JSON. Percobaan yang belum ditinjau mempertahankan klaim resource-nya. Kedua perintah tidak mempromosikan
arsip yang tidak lengkap atau mengarang ID kontainer ketika pembuatannya tidak diakui.

Pada backend yang dibangun dengan `982499fb`, transfer database yang habis waktu membawa
kode `BACKUP_DEADLINE_EXCEEDED`. Baca `state`-nya sebelum bertindak. Tanda terima `failed`
mengonfirmasi bahwa eksekusi telah berakhir. Tanda terima `unknown` berarti tenggat waktu
telah berlalu dan eksekusi masih memerlukan rekonsiliasi. UUID operasi menghubungkan tanda terima
tersebut ke diagnostik daemon dengan fase transfer dan jumlah byte arsip.
Pada build sebelumnya, cari eksekusi terjadwal yang cocok atau galat daemon
ketika tanda terima hanya melaporkan `BACKUP_FAILED`.

### Meninjau pencadangan yang tidak diketahui {#backup-unknown-review}

**Tersedia sejak Omnitron 0.4.13.** Ketika rekonsiliasi executor tidak dapat memastikan
hasil dari pencadangan database, administrator dapat menggunakan `omnitron backup acknowledge`
untuk mengizinkan pencadangan baru tanpa mengklaim bahwa yang lama berhasil, gagal, atau berhenti:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Perintah ini mencatat aktor yang terautentikasi, alasan, stempel waktu, dan revisi yang ditinjau
ke dalam tanda terima asli. Statusnya tetap `unknown`; tidak ada
bukti penyelesaian atau arsip tersertifikasi. Arsip yang sudah ada dan berkas staging yang belum terselesaikan
tetap utuh. ID operasi lama tidak dapat dijalankan lagi. ID pencadangan **baru** dapat
mengklaim database tersebut, sedangkan pemulihan dan efek lain pada resource itu tetap diblokir
sampai rekonsiliasi native mengonfirmasi eksekusi lama telah berhenti atau tidak ada.
Controller menolak peninjauan selama ia masih memiliki percobaan tersebut atau sedang menyiapkan
serah terima runtime. `backup operations` terus menampilkan percobaan tidak diketahui yang telah ditinjau.

Status keluar nol hanya mengonfirmasi bahwa peninjauan telah dicatat. Setelah respons yang
terganggu, periksa tanda terima asli alih-alih mengulangi keputusan dengan revisi yang
lebih baru. Pembatalan dan rekonsiliasi mempertahankan pemeriksaan hasilnya masing-masing.

Untuk controller yang mendahului RPC ini, `--offline` menggunakan jurnal operasi yang sama.
Ini mengharuskan semua layanan terkelola dihentikan melalui siklus hidup normal,
penutupan bersih pemilik yang tercatat dan bukti proses native, serta runtime terpilih
yang mendukung peninjauan pencadangan. Perintah ini **tidak** menghentikan layanan itu sendiri. Siapkan
jendela pemeliharaan dan rollback sebelum jalur ini; perintah online normal
tidak memerlukan penutupan pada controller yang mendukung.

Setelah peninjauan dicatat, pemilihan runtime, penggantian backend, dan pemulihan
menolak controller yang tidak dapat mempertahankan riwayat dan pembatasan pemulihannya.
Rollback harus mempertahankan backend yang kompatibel, meskipun rilis aplikasi atau
pemilik eksekusi kembali ke versi sebelumnya. Ini adalah keputusan admisi,
bukan perbaikan atas tanda terima eksekusi yang hilang.

Jadwal bertahan melewati restart daemon; jadwal tidak berjalan saat daemon mati.
Pengambilan aktif, pemulihan, dan retensi terjadwal memblokir serah terima backend. Persiapan
menjeda admisi jadwal, dan serah terima yang dibatalkan mengaktifkan kembali jadwal yang tersimpan.

Omnitron 0.4.9 juga memagari operasi `OmnitronBackups.deleteBackup`
eksplisit. Penghapusan arsip bersifat asinkron, sehingga penghapusan berkas besar tidak menghentikan
RPC atau heartbeat. Pemulihan dan penghapusan satu arsip diserialisasi; arsip independen
tetap independen. Penghapusan diakui hanya setelah berkas dan
entri indeksnya dihapus. Jika gagal, periksa ID yang dilaporkan sebelum mencoba ulang:
berkas mungkin sudah tidak ada sementara indeks mempertahankan pembersihan yang belum selesai.
Menampilkan daftar tidak pernah menyelesaikan penghapusan tersebut secara implisit.

## Kubernetes {#kubernetes}

| Perintah | Efek |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Menampilkan daftar pod Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Mengubah skala deployment |

## Node (mesin infrastruktur) {#nodes-infrastructure-machines}

Daftarkan mesin fisik / virtual untuk operasi fleet dan
deploy jarak jauh. Berbeda dari `remote daemons` — node adalah target
SSH yang dapat menjalankan atau tidak menjalankan daemon.

| Perintah | Efek |
| ------- | ------ |
| `omnitron node list` (alias `ls`) | Node terdaftar dan konektivitas terakhir yang diamati. `--json` mengembalikan ID lengkap di `data.nodes`. |
| `omnitron node add ...` | Daftarkan sebuah node (lihat flag di bawah) |
| `omnitron node update <id> ...` | Perbarui sebuah node |
| `omnitron node remove <id>` (alias `rm`) | Hapus sebuah node |
| `omnitron node check [id]` | Pemeriksaan konektivitas (semua node jika dihilangkan) |
| `omnitron node ssh-keys` | Tampilkan daftar kunci SSH yang tersedia dari `~/.ssh/` |
| `omnitron node reconcile <node>` | Periksa metrik historis yang belum terverifikasi; khusus administrator |
| `omnitron node alert-drill <node> [--reconnect]` | Antrekan dan verifikasi [insiden uji bertanda](./observability.md#alert-drill) dari satu worker terdaftar. Memerlukan administrator. |

Gunakan `omnitron --json node list` untuk otomasi fleet. Setiap node mencakup ID lengkapnya, endpoint, runtime, tag, dan status terbaru. Status null berarti controller belum memiliki observasi. Perintah yang sama juga bekerja pada controller versi lebih lama.

Untuk autentikasi kunci SSH, registri node menyimpan referensi file atau private key terenkripsi. Membaca atau mengedit sebuah node menampilkan **Keep stored key** untuk kunci inline. Mengubah host, port, atau akun SSH milik node memerlukan pilihan kredensial secara eksplisit. Kunci inline yang sudah ada dipindahkan ke vault saat startup. Jika vault tidak tersedia, kredensial asli dipertahankan untuk pemulihan dan controller melaporkan migrasi yang tertunda.

`node reconcile` bersifat read-only kecuali `--restore` diberikan. Perintah ini membandingkan
sampel sumber yang tersimpan dengan PostgreSQL menggunakan stempel waktu asli, nilai, dan label yang
telah dinormalisasi. Sampel yang cocok digunakan kembali; sampel yang hilang dipulihkan melalui transaksi
penyimpanan tahan lama milik Titan. Sumber menerima bukti hanya setelah commit tersebut.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` memiliki nilai default `1` dan menerima `1..2000`; satu halaman berisi maksimal 256 entri
dan 2 MiB. Output JSON mencakup hitungan jumlah, baris sumber yang belum terselesaikan, dan objek
`continuation`. Lanjutkan `after`, `through`, dan `epoch`-nya menggunakan `--after`, `--through`, dan
`--epoch`. Setelah acknowledgement yang gagal, coba ulang kursor yang sama. Mengulang perbaikan yang
sudah selesai tidak membuat sampel baru.

Sumber harus mendukung protokol rekonsiliasi. Node versi lebih lama tanpa
entri yang belum terverifikasi akan merespons sebagai no-op. Untuk node versi lebih lama yang memiliki celah, siapkan
pembaruan yang kompatibel atau maintenance worker yang telah ditinjau; perintah ini tidak mengeksekusi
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
mengirimkan kata sandi atau passphrase kunci, dan **Ctrl+C** membatalkan tanpa mengubah node.
Pipe dibaca hingga EOF; satu LF/CRLF terakhir dihapus, sedangkan spasi tetap dipertahankan.
Input dibatasi hingga 64 KiB. Rahasia tidak pernah menjadi argumen baris perintah.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

Pada `node update`, rahasia tersebut mengikuti metode autentikasi yang terdaftar pada node kecuali
`--ssh-auth` mengubahnya secara eksplisit. Dengan demikian, node yang sudah menggunakan autentikasi kunci
menerima passphrase kunci tanpa perlu mengulang `--ssh-auth key`.

## Webapp (UI konsol) {#webapp-console-ui}

| Perintah | Efek |
| ------- | ------ |
| `omnitron webapp build` | Bangun bundel React + Vite |
| `omnitron webapp start [-f]` | Mulai Console dan aktifkan autostart; `-f, --force` secara eksplisit menggantikan kontainer yang dimiliki oleh instance ini |
| `omnitron webapp stop` | Hentikan Console milik instance ini dan nonaktifkan autostart |
| `omnitron webapp status` | Baca status kontainer dan alamat yang dipublikasikan |
| `omnitron webapp open` | Buka Console, memulainya sementara jika perlu tanpa mengubah autostart |

Omnitron 0.4.13 menyediakan satu siklus hidup Console untuk CLI dan daemon. Start menggunakan
soket administrator lokal milik daemon yang melayani beserta port yang dikonfigurasi dan
kebijakan publikasinya. Status dan stop memeriksa Docker secara independen, sehingga backend yang
gagal tidak menghalangi penghentian Console-nya. Pembaruan runtime yang telah ditinjau dan sedang aktif
mencadangkan perubahan Console hingga tanda terimanya mencapai status terminal.
Operasi siklus hidup lokal ini menggunakan penguncian native macOS/Linux.

Kelima perintah mendukung `--json` global. Output build mencakup `distPath` dan
`durationMs`; output subproses builder ditangkap. Start melaporkan `running`,
`healthy`, `port`, `url`, dan `autoStart` yang teramati; stop melaporkan `stopped` dan
`autoStart`. Nilai `autoStart` null berarti tidak ada konfigurasi daemon tersimpan untuk
diperbarui. Open menunggu peluncur browser sistem dan melaporkan `browserOpened`
serta apakah perintah itu memulai Console terlebih dahulu.

Kesalahan siklus hidup membedakan `outcome: "not-started"` (misalnya, daemon
tidak ada), `"unknown"` (operasi kontainer gagal dan mungkin telah membuat perubahan
sebagian), dan `"applied"` (tindakan Console selesai, tetapi langkah berikutnya,
seperti membuka browser sistem, gagal). Hasil applied
bukanlah rollback. Periksa `omnitron --json webapp status` sebelum mencoba ulang.


## Basis pengetahuan (MCP) {#knowledge-base-mcp}

| Perintah | Efek |
| ------- | ------ |
| `omnitron kb mcp` | Mulai server stdio MCP untuk asisten AI |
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

Digabungkan dengan output `--json`, ini sudah cukup untuk menggerakkan pipeline CI atau
agen mana pun.

## Tips {#tips}

- **`omnitron --json status | jq ...`** — teruskan ke jq melalui pipe untuk
  pemeriksaan apa pun yang dapat dibuat skripnya.
- **`omnitron logs my-app -f --grep error`** — persempit pemantauan log pada
  pola yang sering muncul.
- **`omnitron exec my-app users findById '"u_42"'`** — perhatikan string
  JSON yang dikutip untuk argumennya.
- **`omnitron status` sebelum `up`** — memeriksa apa yang sudah
  berjalan mencegah start ganda yang tidak disengaja.
- **`omnitron --json`** dalam alur kerja agen — jangan pernah mem-parsing
  output bergaya; format tersebut tidak stabil.

## Rilis {#releases}

`omnitron release` membangun dan memverifikasi artefak dari commit proyek dan runtime.
Lihat [Rilis dan verifikasi](./releases.md) untuk perintah build, atestasi,
transfer artifact-store, dan retensi.

Gunakan `omnitron release status <project>` untuk melihat status stack saat ini, keterjangkauan
node, dan jumlah aplikasi di samping deployment terakhir yang tercatat.
`--json` membawa bukti yang sama. Kode keluar `2` menandakan jawaban yang tidak lengkap,
termasuk identitas rilis saat ini yang tidak dilaporkan; hal ini tidak boleh diartikan sebagai
"tidak ada yang di-deploy". `release list` dan `show` mendeskripsikan artefak controller
dan riwayat audit, bukan klaim bahwa artefak tersebut sedang berjalan saat ini.

`omnitron release status <project> --inspect-installed` menambahkan inspeksi read-only eksplisit
terhadap arsip tersimpan, bootstrap, dan build framework yang dilaporkan dari setiap stack.
Perintah ini tidak memulai ulang aplikasi atau mengubah bukti peluncurannya. SHA-256 arsip
dan jumlah byte mengidentifikasi setiap rilis katalog yang cocok; modifikasi,
kecocokan yang ambigu, dan backend node yang tidak tersedia tetap terlihat. JSON menyimpan hasil ini
di `installed`, terpisah dari tanda terima peluncuran terverifikasi dan riwayat audit.
Bootstrap yang cocok hanyalah pemeriksaan parsial, bukan bukti dari seluruh kode yang terpasang atau dimuat.
Operasi ini tersedia bagi viewer dan dibatasi oleh batas node, arsip, serta waktu.

## Perintah operasional tambahan {#additional-operational-commands}

| Perintah | Perilaku dan opsi penting |
| --- | --- |
| `omnitron stack account <project> <stack>` | Menjalankan alat akun proyek pada stack jarak jauh. `--username` membuat akun dan menyimpan kata sandi yang dihasilkan di vault; `--show` dan `--census` memeriksanya. `--remove` memerlukan ID akun. Proyek menyediakan model peran dan implementasi alatnya. |
| `omnitron stack maintenance <project> <stack> [action]` | Membaca kunci pemeliharaan gateway secara default. `on --minutes 15` menetapkan kunci berbatas waktu; `off` melepaskannya. |
| `omnitron remote restart <alias> <app>` | Memulai ulang aplikasi bernama tersebut pada daemon jarak jauh yang terdaftar. |
| `omnitron fleet rollout import <runtimes...>` | Menerima build Linux tersegel di bawah akun controller. Impor yang identik menggunakan kembali entri katalog yang tidak dapat diubah. |
| `omnitron fleet rollout builds` | Menampilkan daftar commit katalog, arsitektur, versi Node, dan digest. Mendukung `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Menyimpan batch dan memulai kualifikasi. `--stage` mendistribusikan build katalog yang cocok. `--apply` mengirimkan rencana setelah setiap node memenuhi syarat. `--wait` mengikuti kualifikasi atau aktivasi. Gunakan `--request-id <uuid>` untuk pengiriman idempoten. |
| `omnitron fleet rollout apply <id>` | Memulai pembaruan backend terkelola yang telah ditinjau sesuai urutan yang direncanakan. |
| `omnitron fleet rollout status [id]` | Membaca rencana tersimpan dan hasil setiap server. Gunakan `--wait` untuk mengikutinya. |
| `omnitron fleet rollout reconcile <id>` | Memeriksa hasil yang belum pasti terhadap bukti node saat ini. |
| `omnitron fleet upgrade [nodes...]` | Membangun dan menginstal Omnitron pada node terdaftar. Mulailah dengan `--dry-run`; `--keep` mengontrol versi yang dipertahankan. Working tree yang kotor memerlukan `--allow-dirty`. |
| `omnitron secret generate <key>` | Menghasilkan rahasia vault tanpa mencetak nilainya. `--bytes` menerima 16–1024, default 32; `--encoding` menerima base64, base64url, atau hex. |
| `omnitron secret copy <from> <to>` | Menyalin nilai antar kunci vault tanpa mencetaknya. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Menghasilkan pasangan kata sandi RPC dan nilai autentikasi bitcoind. Memerlukan `--user-key` dan `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Memeriksa layanan host jarak jauh tanpa mengubahnya. Selektor opsional yang dapat diulang: `--unit`, `--path`, `--snap`, `--config`. Kunci konfigurasi kredensial ditolak. |
| `omnitron audit` | Menampilkan daftar perubahan control-plane, terbaru terlebih dahulu. Filter dengan `--action`, `--resource`, `--actor`, dan `--before`. Lanjutkan halaman dengan `--before-id <entry-id>`; jangan menggabungkan kedua opsi kursor tersebut. `--limit` menerima 1–500, default 50. |

Mode pembersihan akun merupakan bagian dari alat proyek: `--leftovers` melakukan
sensus, `--leftovers rehearse` meninjau penghapusan dalam transaksi yang di-rollback,
dan `--leftovers apply` meminta penghapusan yang di-commit. Periksa sensus dan
kebijakan proyek sebelum menerapkan pembersihan.

Tanda terima rencana fleet mengekspos `backupOperations` milik setiap target. CLI dan Console
menampilkan ID, revisi, dan sumber dayanya sebelum rencana diterapkan. Arsip yang telah selesai
tetap tersedia. Percobaan yang sudah berakhir tidak memerlukan pembatalan; percobaan aktif yang berubah atau
baru memerlukan tinjauan ulang. Rollback otomatis tidak memiliki izin
untuk membatalkan pencadangan yang dimulai setelah perencanaan.

## Pemulihan fleet dan ingress host {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` meminta node yang dipilih untuk memulihkan
aktivasi bundel dari receipt-nya. Gunakan receipt yang dihasilkan oleh operasi
terkait; pemulihan bukanlah rilis baru ataupun perintah untuk men-deploy file sembarangan.

`omnitron infra ingress` mengelola ingress milik host secara independen dari stack
aplikasi. `status` membaca generasi yang dikonfigurasi dan yang diamati; `recover`
memulihkan publikasi yang terinterupsi. Operasi berbasis manifes menggunakan generasi
yang diharapkan untuk pemeriksaan compare-and-swap, sehingga rencana yang kedaluwarsa
tidak dapat menimpa status owner yang lebih baru. Lihat `omnitron infra ingress --help`
untuk operasi yang tersedia dan berikan manifes JSON yang sesuai dengan host dan owner
yang dituju.

Untuk jendela pemeliharaan yang terkendali, pertahankan domain, TLS, dan port cadangan
milik owner serta gunakan `[{ "path": "/", "deny": 503 }]` untuk setiap lokasi rute.
Validasi dan terapkan sebelum mengubah layanan atau static mount miliknya. HTTPS
mengembalikan `503`, `Retry-After: 60`, dan `Cache-Control: no-store`; owner lain tetap
mempertahankan rutenya. Simpan generasi sebelumnya dan revisi owner pemeliharaan untuk
`infra ingress restore`. Buka lalu lintas hanya setelah pemeriksaan kesiapan privat lolos.
Memulihkan ingress hanya mengubah perutean, bukan proses aplikasi atau data. Mode
pemeliharaan tetap bertahan setelah daemon dimulai ulang hingga dilakukan publikasi
atau pemulihan secara eksplisit.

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

Lihat [Akses Console](./access.md) untuk input kata sandi, paginasi akun, dan perubahan peran atomik. Lihat [Ruang kerja SSH](./terminal.md) untuk pin host yang diverifikasi secara independen, kepemilikan sesi, dan pemutusan koneksi dengan `Ctrl+]`.

| Perintah | Hasil |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Menandatangani pendaftaran yang telah ditinjau pada host commissioning luring. Berikan `--key-file` dan `--output` untuk menulis pendaftaran publik yang telah ditandatangani. [Pemulihan owner](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Izin RPC efektif dari daemon yang sedang berjalan |
| `omnitron access users` | Direktori akun yang aman, dengan kursor kelanjutan |
| `omnitron access create` | Membuat akun dengan kata sandi yang dibaca dari prompt tersembunyi atau stdin |
| `omnitron access role` | Perubahan peran compare-and-swap dan pencabutan sesi |
| `omnitron access revoke` | Mencabut sesi milik suatu akun |
| `omnitron node ssh-key` | Memeriksa atau memercayai sidik jari host secara eksplisit |
| `omnitron node ssh` | Shell interaktif melalui Xec |
| `omnitron terminal list` | Menampilkan daftar sesi yang dimiliki oleh pemanggil ini |
| `omnitron terminal close` | Menutup terminal yang dimiliki |

## Ruang kerja file {#file-workspace}

`omnitron files` berbagi layanan file Console yang teraudit. Perintah yang tersedia meliputi `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish`, dan `upload-abort`. Semuanya mendukung `--json`; mutasi yang diperiksa menggunakan `--version` yang diamati. Untuk satu direktori, `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` memilih file arsip atau folder yang dipulihkan secara eksplisit; `archive-formats --node <source> --to-node <destination>` memeriksa pasangan node tersebut. Lihat [Ruang kerja file](./files.md) untuk flag, contoh, kepemilikan, batasan, dan pemulihan.

JSON penghentian/status stack menyertakan `stopOperation` yang persisten dengan konfirmasi per node.
Balasan yang hilang dianggap belum terkonfirmasi, dan CLI keluar dengan status gagal hingga setiap node yang diperlukan
mengonfirmasi penghentian tersebut. Lihat [penghentian stack terkonfirmasi](./projects.md#confirmed-stack-stops)
untuk percobaan ulang, binding alokasi yang sudah ada, dan prasyarat peningkatan versi.

## Lihat juga {#see-also}

- [Arsitektur](./architecture.md) — fungsi masing-masing komponen
- [Daemon](./daemon.md) — apa yang sebenarnya dilakukan `up` / `down`
- [Referensi layanan](./services-reference.md) — permukaan RPC yang dituju oleh
  setiap perintah CLI
- [Console](./console.md) — padanan GUI-nya

---
sidebar_position: 3
id: "id/omnitron/cli"
slug: "/id/docs/omnitron/cli"
title: "Referensi CLI"
description: "Cari perintah berdasarkan tugas, periksa apa yang diotorisasi oleh tinjauan, dan temukan panduan operator yang sesuai."
locale: "id"
canonicalId: "omnitron/cli"
canonicalSha256: "01331071f3733e12"
---

# Referensi CLI {#cli-reference}

`omnitron <command>` adalah biner tunggal. Perintah manajemen menggunakan Netron RPC
melalui `~/.omnitron/daemon.sock`. Perintah build lokal, konfigurasi, dan migrasi
dijalankan di dalam proses CLI; migrasi aplikasi dapat berjalan tanpa daemon yang
sedang aktif.

Gunakan `omnitron <group> <command> --help` untuk memeriksa opsi di instalasi Anda. Halaman ini mengikuti [revisi sumber di indeks API](../reference/api-index.mdx). Beberapa perintah memerlukan controller yang lebih baru daripada yang ada di paket yang dipublikasikan.

## Memeriksa node yang berjalan {#check-a-running-node}

Mulailah dengan pemeriksaan baca-saja. Ganti `edge` dengan nama dari daftar.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Yang ingin Anda ketahui | Tempat melihat |
| --- | --- |
| Kode mana yang mengeluarkan permintaan? | Versi CLI milik mesin yang menjalankan perintah, termasuk untuk permintaan jarak jauh. |
| Apakah seluruh node sudah diperbarui? | Bandingkan paket dan commit Git pada setiap baris backend, owner, dan guardian. Handoff backend dapat meninggalkan peran lain pada build sebelumnya. |
| Apakah observasi masih segar? | Periksa **Owner RPC**, usia observasi, dan epoch owner sebelum menafsirkan status proses. |
| Mengapa aplikasi yang berjalan tidak memiliki PID? | Satu grup dapat memiliki beberapa proses. Perluas terminal Anda dan baca baris proses yang menjorok ke dalam untuk melihat nama, status, dan PID-nya. Tanda hubung berarti tidak ada PID yang diberikan untuk baris tersebut. |
| Apakah aplikasi siap melayani permintaan? | Gunakan `omnitron stack status <project> <stack>` untuk konfirmasi kesehatan dan rilis. Proses yang online mungkin masih menunggu dependensi. |

Peer yang lebih lama mungkin menghilangkan versi atau proses anak. Perlakukan `not reported` sebagai bukti yang hilang. Untuk otomasi, minta `omnitron --json remote status edge` dan periksa peran serta generasi aplikasi yang dikembalikan.

## Memeriksa satu stack {#inspect-one-stack}

Pilih pertanyaan dan masukkan nama dari `omnitron stack list`. Pembuat ini
hanya memformat perintah baca-saja. Nama-nama tersebut tetap berada di browser Anda.
Jalankan sendiri perintah yang dihasilkan terhadap controller yang dituju.

<StackInspection hydrate="visible" locale="id" />

Misalnya, mulai dengan snapshot, lalu tunggu dua observasi sehat
dari proses yang sama. Ubah `reports` dan `dev` menjadi proyek dan stack Anda.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Mengapa menunggu dua kali?** Pengganti dapat menjadi online di antara observasi.
CLI memeriksa generasi, PID, dan jumlah restart setiap proses, bersama dengan
bukti rilis, peluncuran, dan infrastruktur. Perubahan identitas memulai
sepasang observasi baru. Timeout membiarkan stack tidak tersentuh.

Jika ada prasyarat yang hilang, [periksa perubahan yang direncanakan](#stack-management)
sebelum memutuskan untuk memulai. Untuk transfer jarak jauh, bandingkan operasi
dengan [catatan deployment](#trace-a-deployment). Anda juga dapat
[memeriksa cakupan yang sama di Console](./console.md#workspace-and-stack-scope).

## Opsi global {#global-options}

| Opsi / Env                                | Efek                                                               |
| ----------------------------------------- | ------------------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json`         | JSON yang dapat dibaca mesin; menekan spinner dan styling          |
| `--version`                               | Cetak versi CLI                                                    |
| `--help`                                  | Bantuan per perintah                                               |

Perintah yang mendukung `--json` mengembalikan satu hasil `{ "ok": true, "data": ... }`
di stdout; kesalahan menggunakan `{ "ok": false, "error": ... }` di stderr. Output mesin
adalah kontrak aksi yang eksplisit. Perintah yang tidak didukung menolak flag tersebut **sebelum
memuat atau menjalankan aksinya**, dengan kode keluar `2`, kode
`JSON_OUTPUT_UNSUPPORTED`, dan `outcome: "not-started"`; perintah tersebut tidak menjalankan
operasi lalu mengeluhkan output-nya. Hal ini juga berlaku untuk
`OMNITRON_OUTPUT=json`, perintah bersarang, dan alias.

Perintah JSON yang dideklarasikan tetapi kembali tanpa hasil melaporkan
`JSON_OUTPUT_CONTRACT_VIOLATION` dan `outcome: "unknown"`. Operasinya mungkin sudah
selesai: periksa status sebelum mencoba lagi. Perintah terbatas memvalidasi output-nya
serta menguras stdout dan stderr sebelum keluar, sehingga ekspor log berukuran besar tetap utuh
saat di-pipe ke proses lain. Periksa hasil JSON maupun status keluarnya.

## Indeks perintah {#command-index}

| Grup | Perintah |
| ----- | -------- |
| **Siklus hidup daemon** | `up`, `down`, `ping`, `kill` |
| **Instalasi dan penggantian backend** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Pembaruan runtime lokal** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update reserve`, `runtime update discard` |
| **Supervisi OS** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-transition` |
| **Build & rilis controller** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **Admisi rilis** | `stack check-release <project> <stack> <id>` |
| **SDK Pengembangan** | `sdk init`, `sdk dev`, `sdk status`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Proyek** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **Topologi** | `topology refresh`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stack** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **Siklus hidup & pemantauan aplikasi** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **Informasi & sistem** | `list` (alias `ls`), `status`, `config`, `init`, `system`, `audit` |
| **Pemantauan** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **Penskalaan** | `scale` |
| **Diagnostik** | `doctor`, `inspect`, `exec`, `env` |
| **Skema database** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Remote** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **Fleet** | `fleet status`, `fleet health`, `fleet metrics`, `fleet publish-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, [pengiriman sistem Linux](./cluster.md#linux-system-delivery), [staging gateway](./releases.md#prepare-gateway) |
| **Cluster** | `cluster status`, `cluster step-down` |
| **Rahasia** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth` |
| **Deployment** | `deploy [project]`, `deploy build` |
| **Infrastruktur & ingress** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **Pipeline** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline prepare`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run`, `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **Cadangan** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **Node** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **Akses & file** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH & Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Webapp** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **Basis pengetahuan** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## Ruang kerja topologi {#topology-workspace}

`omnitron topology refresh <project> [stack]` secara eksplisit menangkap deklarasi
dependensi bootstrap di SQLite privat tanpa memulai aplikasi. Perintah ini memerlukan admin,
menggunakan proses pembaca terpisah yang dibatasi, dan mengembalikan kegagalan per aplikasi sambil
mempertahankan metadata terakhir yang berhasil. Pembacaan grafik tetap tersedia bagi viewer.
Lakukan refresh setelah build ulang aplikasi atau dependensi; periksa waktu sumber/penangkapan serta
peringatan cakupan dengan `project topology` atau `topology show`.

Gunakan `omnitron topology refresh <project> <stack> --release <id>` untuk membaca
deklarasi kandidat yang disiapkan bagi stack lokal yang dimiliki secara independen.
Administrator dapat menangkapnya saat rilis sebelumnya masih berjalan. Lihat
[persiapan rilis lokal](./releases.md#pin-a-local-stack).

`omnitron topology show <project> <stack>` membaca penempatan yang dikonfigurasi, diinginkan, dan
diamati. `export` menulis JSON portabel; `draft <project> <stack> <file>` menyimpan
draf yang dilindungi revisi; `plan` memvalidasinya; `apply <project> <stack> <plan-id>`
menerima target tersebut. Penerimaan tidak mengubah konfigurasi yang dapat dieksekusi atau menjalankan
migrasi. Lihat [tinjauan, izin, dan batas topologi](./topology.md).

## Migrasi database {#database-migrations}

`omnitron migrate [status|verify|up|down]` menggunakan `omnitron.migrations.ts` secara
default. `--config` memilih konfigurasi; `--daemon` secara eksplisit memilih
database daemon. `up --dry-run` melakukan pratinjau, `up --to NAME` memilih awalan, dan
`down --steps N` mengembalikan akhiran. `verify` keluar dengan kode 2 saat integritas
tidak diketahui atau tidak cocok. `up` dan `down` langsung memerlukan instalasi standalone. Untuk perubahan skema controller berklaster, gunakan alur kerja skema backend yang ditinjau. Lihat [konfigurasi dan pemulihan migrasi](./migrations.md).

## Penggantian backend {#backend-replacement}

`backend status --json` melaporkan apakah daemon yang sedang berjalan mendukung eksekusi residen. `backend upgrade <sealed-dist> --check` memvalidasi kandidat dan artefak rollback. Tanpa `--check`, perintah ini hanya mengganti backend dalam mode residen.
`backend abort <checkpoint>` membatalkan persiapan sebelum penghentian;
`backend recover <checkpoint>` menolak untuk mendahului backend aktif yang tidak terkait; perintah ini dapat merekonsiliasi penerus yang terverifikasi ketika publikasi pemilihan startup terganggu.
Teruskan `--check` (`omnitron --json backend recover <checkpoint> --check`) untuk inspeksi baca-saja terhadap aktivasi yang terganggu saat API backend publik tidak tersedia; `--check` tidak pernah memberikan kendali, menulis tanda terima (receipt), atau memulai backend.
Untuk instalasi pengguna macOS terkelola yang sumber persiapannya yang dipulihkan menerbitkan sertifikat siap (ready certificate) lalu keluar dalam status tahan `unconfirmed`, jalankan
`omnitron --json backend recover --certified-source --check` untuk memeriksa rekaman bersertifikat tersebut dan `omnitron --json backend recover --certified-source --review <sha256>`
untuk mengotorisasi kelanjutan rilis yang sama tanpa menggabungkannya dengan argumen checkpoint atau flag pemulihan lainnya. Meneruskan `--review` bersama checkpoint posisional akan ditolak agar inspeksi tidak secara tidak sengaja mengeksekusi pemulihan.

`omnitron backend install <sealed-runtime>` menyalin rilis yang terverifikasi ke penyimpanan permanen tanpa aktivasi. `omnitron backend installation --json` melaporkan pemilihan startup dan aktivasi yang belum selesai. `omnitron backend select <sha256>` memilih rilis yang terinstal hanya saat backend dan execution owner dihentikan. Instalasi yang sedang berjalan menggunakan `backend upgrade`; perintah ini melakukan commit atas pemilihan tersebut setelah siap dan menjaga rollback tetap tersedia. Launcher stabilnya adalah `$OMNITRON_HOME/runtime/bin/omnitron`.

Launcher mengikuti CLI yang dipilih sambil tetap mempertahankan bootstrap manajemen terpisah untuk pemulihan. Jika pembaruan sebelumnya meninggalkan launcher pada rilis yang lebih lama, jalankan `omnitron backend launcher --json` dengan CLI saat ini. Langkah ini memverifikasi runtime terinstal yang dipilih dan menyegarkan launcher secara atomik di bawah kunci instalasi (installation lock). Perintah ini tidak memilih backend yang berbeda ataupun memulai ulang layanan atau aplikasi, serta menolak aktivasi yang belum selesai. Pemanggilan bantuan (help) dan versi rutin membaca pemilihan privat tanpa mengulangi admisi artefak backend secara penuh; proses start dan transisi backend tetap memverifikasi runtime tersegel secara lengkap.

Sebelum menjadwalkan restart owner, instal kandidatnya, lalu jalankan CLI-nya terhadap instans tersebut.

```sh
omnitron --json backend select <installed-sha256> --check
```

Hasilnya mengidentifikasi rilis saat ini, rilis yang diusulkan, dan cakupan migrasinya. Anda dapat menjalankan pemeriksaan ini saat aplikasi sedang online. Pemilihan mengulangi pemeriksaan tersebut di bawah kunci instalasi setelah backend dan owner berhenti. Worker yang disupervisi secara independen dengan koordinasi kluster dinonaktifkan membandingkan registri migrasi SQLite lengkapnya pada kedua rilis. Controller, worker yang terdaftar, dan instalasi tanpa peran terkelola yang terbukti akan membandingkan kedua registri. Perubahan migrasi worker memerlukan transisi data terpisah. Pemeriksaan cold-selection yang berhasil tidak membuktikan kompatibilitas owner yang sedang berjalan (live). Gunakan `backend upgrade --check` untuk keputusan tersebut.

Peninjauan warm backend memerlukan `backendHandoffReviewProtocol: 1` pada controller dan guardian. `backend upgrade <sealed-dist> --check --json` melaporkan controller yang ditinjau, digest konfigurasi, dan percobaan backup secara persis. Penerapan hanya dapat membatalkan percobaan yang dimiliki tersebut melalui revisi jurnalnya. Kandidat tetap memvalidasi checkpoint yang dibekukan sebelum penghentian; peninjauan tidak menerbitkan sertifikat pemulihan. Hasil yang tidak diketahui dan percobaan backup baru akan memblokir transisi. Upgrade mandiri (standalone) mengambil admisi baru di dalam perintah itu sendiri; `--check` terpisah hanyalah inspeksi, bukan persetujuan persisten. Rencana fleet dan local-sync mempertahankan otoritas yang telah ditinjau di seluruh pemanggilan.

Untuk layanan independen yang didukung, `omnitron backend guardian prepare <sealed-runtime>` mencatat rencana transisi privat. `omnitron backend guardian apply <plan>` menerapkan atau melanjutkannya sambil tetap mempertahankan execution owner dan proses aplikasi. Rilis backend yang ada dipulihkan di bawah guardian yang telah diperbarui.

`omnitron backend schema prepare <sealed-runtime>` membaca database master dan menyimpan rencana untuk penambahan kompatibel yang ditinjau secara eksplisit. `omnitron backend schema apply <plan>` menerapkan atau melanjutkannya di bawah kunci migrasi bersama. Setelah rollback, `prepare <sealed-runtime> --from-plan <applied-plan>` mengikat ekspansi yang sama yang sudah diterapkan ke kandidat yang diperbaiki, dengan memeriksa runtime asli dan riwayat database secara persis. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` memerlukan rencana yang sudah diterapkan tersebut secara persis untuk upgrade atau rollback di antara kedua rilis tersegelnya. Bridge lawas, definisi yang berubah, database asing, dan transisi skema node lokal akan ditolak.

**Sejak Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` menerima cold selection setelah ekspansi master yang sudah diterapkan sebelumnya. Perintah ini memeriksa tanda terima privat yang diterbitkan, rilis tersegel asli, database aktual, dan riwayat migrasi lengkap. Kandidat berikutnya harus memiliki pohon migrasi master dan node yang persis sama dengan target rencana. Perintah ini hanya memeriksa database; ia tidak menerapkan migrasi maupun menyetujui ekspansi baru. Pemilihan aktual tetap mengharuskan backend dan owner dalam kondisi berhenti. `--check` juga melakukan peninjauan infrastruktur biasa dan dapat menolak sementara operasi lain masih belum terselesaikan.

Gunakan CLI kandidat untuk `backend upgrade --check`. Perintah ini memeriksa kontrak siklus hidup yang dideklarasikan oleh owner sebelum melakukan drain atau delegasi; owner yang tidak kompatibel memerlukan transisi owner yang terencana. `backend status --json` menyertakan `execution.ownerCapabilities` saat backend melaporkannya.

### Pemulihan setelah crash execution owner {#recover-after-an-execution-owner-crash}

Keluarnya owner secara tidak bersih (unclean exit) dapat meninggalkan proses aplikasi tetap hidup. Owner baru tidak dapat mengadopsi handle proses native-nya, dan startup biasa menolak tanda terima tidak bersih pada boot yang sama. Simpan bukti crash serta siapkan drain dan rollback khusus node sebelum menghentikan aplikasi yang masih bertahan.

Pada macOS dengan launchd, atau Linux dengan layanan sistem systemd,
`omnitron backend owner-reconcile prepare <worker-pids>` menyegel rencana pemulihan privat. Berikan setiap PID aplikasi, worker, dan proses turunan (descendant) yang tercatat sebelum crash sebagai daftar yang dipisahkan koma, termasuk proses non-Node. Rencana tersebut mengikat masa hidup proses (process lifetimes), boot host, layanan yang dikonfigurasi, jurnal controller, dan tanda terima owner yang tidak bersih. Linux juga mencatat cgroup yang dikonfigurasi; macOS mencatat domain launchd, sesi boot native, turunan yang diamati, dan grup prosesnya yang dipertahankan. Perintah ini hanya menulis rekaman rencana/segel privat; perintah ini tidak membuka SQLite, menghentikan layanan, atau mengirim sinyal ke aplikasi. Rencana yang berubah atau rencana lawas yang tidak tersegel memerlukan persiapan ulang.

Setelah drain yang disetujui secara terpisah, `omnitron backend owner-reconcile acknowledge <absolute-plan>` mensyaratkan identitas owner lama sudah mati, kedua layanan yang dikonfigurasi telah berhenti, grup kepemilikan yang diamati kosong, setiap masa hidup proses yang tercatat telah hilang, dan soket eksekusi tidak ada di kernel. Pengamatan yang tidak diketahui atau tidak lengkap, serta perubahan konfigurasi, jurnal, sesi boot, atau rencana akan menolak pemulihan. Hanya soket owner usang (stale) yang terbukti tidak terpakai yang boleh dihapus. Tanda terima tidak bersih yang asli diarsipkan; tanda terima tersebut tidak pernah diubah untuk mengklaim shutdown yang bersih.

Pada macOS, pembuktian ini mencakup identitas yang diberikan, turunan yang diamati, dan grup proses yang dipertahankan. Pengguna launchd biasa tidak memiliki isolasi setara cgroup: proses yang sudah terlepas (detached) dan berpindah induk (reparented) yang tidak pernah tercatat dalam kohort tersebut tidak dapat ditemukan secara andal. Sertakan turunan yang tercatat secara independen dan audit proses drain; jangan perlakukan pencarian nama proses yang kosong sebagai bukti. Pengamatan native `ps`, `launchctl`, `sysctl`, dan `lsof` semuanya harus berhasil.

Batas boot (boot fence) macOS menggunakan `kern.bootsessionuuid`, yang digunakan bersama dengan inspeksi masa hidup proses. Teks `kern.boottime` historis dapat bergeser sementara kernel yang sama terus berjalan; stempel waktu yang berubah tidak pernah membuktikan terjadinya reboot. Tanda terima lawas yang kotor memerlukan rekonsiliasi eksplisit meskipun teksnya berbeda. Rencana baru mengikat UUID saat ini sambil tetap mempertahankan tanda terima asli secara lengkap beserta hash-nya. Rencana lama yang didasarkan pada teks waktu boot harus disiapkan ulang. Tanda terima lawas yang benar-benar bersih tetap memenuhi syarat untuk startup normal. Identitas penulis log yang lawas atau cacat tetap berstatus belum terkonfirmasi selama PID-nya masih hidup; diagnostik menjelaskan ketidakpastian tersebut dan pemulihan hanya berlanjut setelah kematian proses secara native dipastikan.

Owner pengganti yang kompatibel mengonsumsi pengakuan (acknowledgment) tersebut satu kali di bawah kunci kernel sebelum memulai aplikasi. Linux menggunakan `flock`; macOS menggunakan `lockf` native-nya. Node mempertahankan deskriptor file yang terkunci setelah helper keluar; kematian proses akan melepaskannya tanpa menghapus file kunci atau memercayai PID usang. Rekaman konsumsi yang persisten juga mencegah pemutaran ulang (replay) ketika publikasi pengakuan akhir gagal. Rekaman privat ini melindungi dari kondisi balapan (race condition) yang tidak disengaja dan pemulihan yang terganggu; rekaman ini bukan atestasi terhadap proses lain dengan UID sistem file yang sama.

Startup yang gagal memerlukan rencana baru dan bukti native baru. Runtime yang lebih lama tanpa kontrak pemulihan ini hanya dapat dipulihkan setelah penggantinya menyelesaikan shutdown yang benar-benar bersih. Jangan menjanjikan rollback biner lama tanpa syarat setelah crash owner lainnya. Adopsi otomatis atas proses yatim (orphan) tidak diimplementasikan.

Lihat [persyaratan, transisi pertama, dan pemulihan](./backend-handoff.md).

## Pembaruan runtime lokal {#local-runtime-updates}

`omnitron runtime` menangani verifikasi artefak native. `omnitron runtime update`
menangani transisi yang telah ditinjau untuk supervisi lokal, Console, dan stack yang tercatat.

| Perintah | Hasil |
| --- | --- |
| `omnitron runtime verify <directory>` | Memverifikasi file tersegel, tautan, bit eksekusi, dan kompatibilitas host tanpa mengeksekusi kandidat |
| `omnitron runtime update prepare <runtime>` | Menginstal kandidat yang telah diverifikasi serta mencatat instalasi saat ini, pilihan stack, infrastruktur, dan rencana pemulihan |
| `omnitron runtime update apply <digest>` | Memeriksa ulang dan menerapkan rencana SHA-256 persis tersebut satu kali |
| `omnitron runtime update status [digest]` | Membaca tanda terima tahan lama secara offline. Menyertakan digest juga akan memeriksa kandidat yang terinstal. |
| `omnitron runtime update reconcile <digest>` | Menerima kandidat penyajian yang teramati sepenuhnya tanpa menghentikan, memulai, atau memutar ulang operasi |
| `omnitron runtime update recover <digest>` | Melepaskan admisi yang terhenti sebelum pematian, atau memulihkan dan memeriksa instalasi sebelumnya setelah transisi proses |
| `omnitron runtime update reserve <directory>` | Mendaftarkan ruang kerja build sementara di bawah kunci pembersihan lokal sebelum melakukan build |
| `omnitron runtime update discard <directory>` | Melepaskan dan menghapus ruang kerja build sementara yang terdaftar setelah tidak lagi diperlukan |

Tetapkan `OMNITRON_UPDATE_PROGRESS=1` untuk memancarkan event progres berbatas baris baru pada
stderr selama `omnitron --json runtime update`. Untuk cakupan pengembangan yang tidak berubah
di checkout Omnitron yang bersih, `pnpm exec xec update local-auto --status`
memeriksa tanda terima saat ini dan `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`
menampilkan pratinjau atau menerapkan commit terkualifikasi berikutnya melalui `local-sync`.

Untuk melihat progres selama pembaruan lokal, jalankan `omnitron runtime update status`.
Agen dapat menggunakan `omnitron --json runtime update status --journal`
untuk membaca tanda terima meskipun daemon mati atau kandidat tidak tersedia.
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
mengulangi operasi yang tidak pasti. Jika kandidat sudah menyajikan status yang telah
ditinjau, gunakan `pnpm exec xec update local-sync --review <digest> --reconcile`.
Pemulihan menggunakan `pnpm exec xec update local-sync --review <digest> --rollback`.
Direktori cache harus bersifat privat untuk pengguna saat ini. Xec menggunakan kembali runtime
terverifikasi untuk commit dan produsen Node native yang sama; checkout yang berubah memerlukan
persiapan baru. Di checkout pengembangan, Xec juga menemukan build rilis lokal
yang telah selesai untuk commit, platform, arsitektur, dan versi Node yang persis sama.
Byte diverifikasi secara lokal sebelum digunakan, tanpa build lain, salinan arsip, atau
permintaan CI. Artefak terpilih yang tidak valid akan gagal verifikasi alih-alih secara diam-diam
beralih ke build yang berbeda. Persiapan tidak mengaktifkan runtime.

**Sejak Omnitron 0.4.13:** persiapan host mempertahankan bukti sistem file lokal-proses
dari target terverifikasinya. Penggunaan ulang memeriksa identitas, izin, kepemilikan, dan waktu
perubahan setiap entri tanpa membaca ulang konten yang sama. File, tautan, atau manifes yang
berubah akan membatalkan bukti tersebut; memulihkan byte lama tidak dapat menghidupkannya kembali.
Proses baru atau salinan yang berbeda memverifikasi secara independen. Jalur yang diserialisasi dan
SHA-256 tidak pernah mengizinkan pelewatan verifikasi.

Pemaketan menyalin hingga empat paket independen secara bersamaan. Instalasi melakukan flush
hingga 16 file reguler secara bersamaan, lalu direktori setelah turunannya. Setiap fase
menunggu I/O yang diterimanya sebelum mengembalikan kegagalan, dan instalasi baru
dipublikasikan setelah verifikasi dan ketahanan berhasil. Batasan ini mengurangi
pekerjaan serial tanpa mengubah cadangan, status langsung, atau admisi rollback.

Pada build repositori Omnitron yang memuat `1ffcb13c`, `local-stage` mengembalikan
tanda terima instalasi segera setelah runtime tersegel terinstal. `local-sync`
mengembalikan rencana yang disiapkan untuk ditinjau. Proses terpisah mengklaim ulang direktori
build sementara. Pertahankan `OMNITRON_DEV_CACHE` yang sama saat memeriksa pembersihan.

Jalankan `pnpm exec xec update local-cleanup --status` untuk melihat setiap ruang kerja
yang terdaftar, upaya penghapusan terakhirnya, dan error apa pun. Setelah gangguan, jalankan
`pnpm exec xec update local-cleanup` untuk melanjutkan. Worker memeriksa identitas direktori
dan kunci build sebelum penghapusan. Runtime yang terinstal dan tanda terima pembaruan
tetap tersedia selama pembersihan berlangsung.

Persiapan bersifat hanya-baca terhadap pekerjaan yang sedang berjalan. Rencananya menyebutkan secara tepat
upaya pencadangan milik lokal yang dapat dibatalkan oleh penerapan pembaruan. Pemulihan,
hasil yang tidak diketahui, dan operasi tanpa kepemilikan lokal yang terkonfirmasi tetap memblokir
admisi; hal-hal tersebut tidak pernah diperlakukan sebagai pembatalan yang berhasil.

Kesehatan aplikasi yang disiapkan tetap menjadi batas minimum penerimaan hingga verifikasi
akhir. Pada `apply`, kesehatan yang lebih buruk ditolak sebelum admisi atau perubahan proses;
rencana yang ditinjau tidak digantikan dengan baseline yang lebih lemah. Peningkatan
saja tetap mempertahankan digest. Perubahan lain, termasuk generasi aplikasi,
konfigurasi, peran, dan infrastruktur, tetap memerlukan pemeriksaan yang ada.
Hal ini tidak membuat rotasi worker kompatibel dengan rencana sebelumnya. Lihat
[batasan implementasi dan aktivasi](./backend-handoff.md#choose-the-update-mechanism).

Snapshot mulai ulang privat mempertahankan digest integritas penuhnya. Perbandingan
maksud mulai ulangnya hanya mengecualikan stempel waktu `loadedAt` proyek, sehingga memuat ulang
definisi yang identik tidak membatalkan rencana. Konfigurasi, urutan peluncuran, lingkungan,
pilihan rilis, serta identitas pemilik/inventaris tetap terikat.

Penerimaan akhir mengamati peran, aplikasi, kesehatan, pemantauan sumber, definisi peluncuran
yang dipertahankan, Console, dan kontainer native di bawah satu batas waktu 15 menit.
Pengamatan pengaktifan atau kesiapan yang tertunda secara eksplisit dapat diselesaikan dalam anggaran
tersebut. Maksud yang berubah atau kepemilikan asing langsung ditolak. Pembacaan yang hilang atau
pengamatan yang kedaluwarsa mencatat `recovery-required` tanpa secara otomatis mempensiunkan
kandidat yang mungkin sehat. Periksa tanda terima dan rekonsiliasi status penyajian lengkap,
atau minta pemulihan; kedua operasi tidak mengulangi mulai yang tidak pasti.

CLI yang dibangun dengan `af43c7e3` melaporkan anggaran yang kedaluwarsa di `details.timeoutMs`.
Saat subsistem memberikan pengamatan yang tertunda, `details.lastObservation`
mengidentifikasi tahap, alasan, dan PID apa pun yang dilaporkan. Alasan yang sama muncul di
`receipt.error` saat Anda memeriksa pembaruan secara offline. Pengamatan `console`
dapat mengidentifikasi publikasi Console yang tertunda. Pengamatan `applications` dapat
menyebutkan aplikasi yang menunggu generasi proses baru.

Menerapkan digest yang ditinjau pertama-tama mencatat `draining`. Pada build yang memuat
`d52ccdde`, rencana dengan `consolePublication` mengalokasikan kontainer nginx baru
saat Console dan aplikasi saat ini sedang melayani. ID native, port, konfigurasi, dan
build yang dipasang harus sesuai dengan rencana. Tanda terima mencatat kapan alokasi dimulai
dan selesai di `consoleAllocation.target`. Setelah Console lama melepaskan alamatnya,
pengendali memulai kontainer yang sama tersebut dan membaca stempel build-nya melalui HTTP.
Balasan Docker yang hilang direkonsiliasi terhadap ID yang tercatat.

Pada instance macOS yang menjalankan `d52ccdde`, launchd dapat selesai menghentikan layanan
sementara kontainer nginx aslinya masih memiliki nama dan port Console. Dalam
kasus tersebut, pembaruan melaporkan `The canonical Console belongs to another
allocation` dan menahan pengaktifan aplikasi. Error yang sama dapat memblokir pemulihan
pada build ini. Periksa ID asli di `plan.consolePublication.containerId`,
tanda terima alokasi, dan build yang disajikan melalui HTTP sebelum menjadwalkan
pemulihan berbantuan operator. Pertahankan kontainer yang ada beserta konfigurasinya
hingga identitas penyajian ditetapkan.

Koordinator yang dibangun dengan `d1068168` memverifikasi kontainer mana yang memegang
nama publik setelah pematian tersupervisi. Koordinator melepaskan pendahulu yang ditinjau
berdasarkan ID Docker lengkapnya sebelum memulai pengendali yang dipilih. Jika Docker kehilangan
balasan, pemulihan mengamati ID tersebut menggunakan tanda terima penghentian yang sama.
Kontainer yang berbeda pada nama publik akan memblokir operasi. Memeriksa ulang alokasi yang siap
mempertahankan waktu pertama kali alokasi tersebut menjadi siap.

Saat admisi, pengendali menjeda pencadangan baru dan dapat membatalkan upaya yang belum selesai
yang tercantum dalam rencana. Upaya yang sudah selesai diamati tanpa memutarnya ulang. Pengendali
kemudian memerlukan sertifikat pemulihan baru dan maksud mulai ulang yang tidak berubah
sebelum menghentikan proses apa pun. Upaya pencadangan baru atau revisi aktif yang berubah
memerlukan tinjauan baru. Pengendali yang melayani mengiklankan
`runtimeRestartAdmissionProtocol: 1` untuk kontrak admisi ini.

Jeda tersebut bertahan melintasi penggantian backend: pengendali baru membaca tanda terima
pembaruan native yang sama sebelum memulihkan jadwal dan menerima efek pencadangan. Jadwal yang
tersimpan dilanjutkan setelah `accepted`, `rolled-back`, atau `aborted` disimpan secara persisten,
meskipun respons CLI hilang. Selama ditahan, satu pengamat terlingkup memeriksa ulang
tanda terima setelah satu detik. Pengamat tidak pernah menghapus klaim pencadangan yang tidak diketahui
atau menulis ulang jadwal operator. `omnitron backup schedules` melaporkan jeda tersebut; kolom
JSON `admission`-nya menyertakan digest/fase pembaruan atau alasan `unconfirmed` jika
bukti hilang atau tidak valid.

Jika admisi gagal sebelum pematian, pembaruan melepaskan jedanya sendiri dan mencatat
`aborted`; aplikasi berlanjut tanpa mulai ulang rollback. Pengakuan pelepasan yang hilang
meninggalkan `draining` di tanda terima. Memulihkan fase tersebut hanya melepaskan admisi rencana
yang sama, tanpa menghentikan atau memulihkan aplikasi.
`omnitron backend status` tetap melaporkan semua aktivitas dan pemblokir pemulihan.

Backend rollback juga harus mendukung boot stack yang ditinjau, kecuali setiap stack
sudah memiliki tinjauan pelestarian infrastruktur tersimpan yang persis sama. Menginstal kandidat
baru tidak menambahkan kemampuan ini ke runtime sebelumnya. Untuk instalasi yang lebih lama,
periksa terlebih dahulu transisi khusus backend dengan
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Setelah transisi tersebut ditinjau dan diaktifkan, siapkan `local-sync` lagi.
Langkah khusus backend mempertahankan pemilik dan aplikasi; rencana lokal berikutnya
mencakup mulai ulangnya dan mempertahankan backend yang ditingkatkan untuk rollback pemilik.
Lihat [serah terima backend](./backend-handoff.md) untuk cakupan dan kontrak pemulihannya.

Pemverifikasi terprogram mengimpor `verifyRuntimeArtifact`, `inspectRuntimeArtifact`,
`sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest`, atau
`runtimeDigestRecord` dari `@omnitron-dev/omnitron/runtime-artifact`.
`inspectRuntimeArtifact` mengembalikan pemeriksaan `assertUnchanged()` untuk snapshot
sistem file terverifikasi (`RuntimeArtifact`). Snapshot yang berubah membatalkan
bukti; snapshot tersebut bukanlah otorisasi tahan lama untuk mengeksekusi atau mengaktifkan.

## Melacak deployment {#trace-a-deployment}

Buka **Projects → Deployments** lalu pilih stack target. Cocokkan ID rilis dan penerima dengan operasi yang sedang Anda ikuti. Transfer yang selesai hanya memastikan pengiriman. Periksa peluncuran dan kesehatan setiap generasi sebelum menutup jendela.

| Tahap | Perintah dan bukti |
| --- | --- |
| Build | `omnitron release plan-build <project> <stack>` menulis definisi Pipeline untuk penerbit yang dipilih serta commit proyek dan framework yang disematkan. Tinjau file keluarannya sebelum menyimpan. |
| Inspeksi | `omnitron pipeline show <id>` membaca definisi yang tersimpan, termasuk nilai environment. Jaga agar output tetap privat. Gunakan `omnitron pipeline status <runId>` untuk melihat eksekusi. |
| Verifikasi salinan pemulihan | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` memverifikasi salinan PostgreSQL dan MinIO yang dihentikan pada node yang terdaftar. |
| Simulasikan migrasi | `omnitron stack prepare-rehearsal <project> <stack> <release>` menggunakan eksekusi verifikasi fisik. Lalu `omnitron stack rehearse-migrations <project> <stack> <release>` menjalankan app registry yang telah ditinjau pada salinan privat tersebut. |
| Uji pengembalian setelah penulisan | `omnitron stack plan-recovery <project> <stack> <release>` menghasilkan definisi yang terikat pada rilis pengembalian, commit probe, dan node QA. Langkah QA-nya menjalankan `omnitron pipeline qualify-recovery` dengan verifikator dan input yang disematkan. |
| Periksa admisi | `omnitron stack check-release <project> <stack> <release>` melaporkan apakah target menerima rilis ini. Tinjau pemblokirnya sebelum menghentikan apa pun. |

### Memulihkan balasan yang hilang {#recover-a-lost-reply}

Pertama-tama, periksa eksekusi awal dengan `omnitron pipeline reconcile <runId>`. Rekonsiliasi membaca tanda terima. Balasan yang hilang saja tidak dapat memberi tahu Anda apakah penerima sudah bertindak.

- Untuk rilis yang dipilih, **konfirmasi generasi yang sedang berjalan** dengan `omnitron stack confirm-start <project> <stack>`. Berikan `--release`, digest `--manifest`, dan `--node-id` asli. Ini memeriksa aplikasi yang sedang berjalan tanpa meluncurkan salinan lain.
- Untuk penghentian penuh, **konfirmasi operasi awal** dengan `omnitron stack confirm-stop <project> <stack>`. Cocokkan `--operation`, `--source-node`, dan `--source-host` dengan penghentian yang telah ditinjau.
- Untuk pembaruan lokal yang terputus, `omnitron runtime update resume-apps <digest> <project> <stack>` menampilkan pratinjau aplikasi yang dilewati setelah prasyarat gagal. Verifikasi daftar yang diusulkan sebelum memberikan `--review`.

### Memeriksa instalasi yang terputus {#inspect-an-interrupted-installation}

Untuk tahap pasif yang terputus, gunakan `omnitron fleet rollout inspect-stage-fence <node>` dengan inspektur yang memenuhi syarat. Perintah administrator Linux yang sesuai adalah `omnitron service inspect-stage-fence`. Simpan hasil observasi serta verifikasi bukti host dan reboot sebelum menggunakan `omnitron fleet rollout recover-stage-fence` atau padanan lokalnya `omnitron service recover-stage-fence`.

`omnitron service recover-installation` meninjau installer yang mati beserta lease-nya. Nonaktifkan hanya lease yang telah ditinjau pada instance yang terdaftar. Langkah internal `omnitron fleet retain-bundles` merupakan bagian dari alur kerja terkelola. Simpan tanda terimanya bersama eksekusi tersebut.

## Siklus hidup daemon {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Memulai daemon di latar belakang. Mendeteksi `omnitron.config.ts` secara otomatis pada direktori kerja saat ini atau direktori induk mana pun.

| Opsi | Efek |
| --- | --- |
| `-c, --config <path>` | Path eksplisit ke `omnitron.config.ts` |
| `-p, --project <name>` | Nama proyek awal (default: deteksi otomatis dari CWD) |
| `-f, --foreground` | Menjalankan daemon yang terpasang ke terminal atau supervisor |
| `--no-infra` | Melewati penyediaan infrastruktur Docker |
| `--no-watch` | Menonaktifkan pemantauan file di seluruh daemon |
| `--master` | Eksekusi pertama: mengonfigurasi sebagai master dalam klaster |
| `--slave [host:port]` | Eksekusi pertama: mengonfigurasi sebagai slave; alamat master bersifat opsional |
| `--webapp` / `--no-webapp` | Mengaktifkan/menonaktifkan mulai otomatis UI Console |

Startup foreground mengembalikan kendali ke siklus hidup daemon, bukan ke penangan keluar CLI. Proses tetap melayani RPC setelah inisialisasi; Titan menangani penghentiannya. Jika daemon sudah berjalan, `up --foreground` lainnya melaporkan status tersebut dan langsung kembali tanpa memulai controller kedua.

### `omnitron down` {#omnitron-down}

Menghentikan daemon — menghentikan secara halus setiap proyek, stack, dan kontainer infrastruktur terkelola yang dimiliki oleh instalasi mandiri ini. Mendukung `--json` global dan keluar dengan kode bukan nol jika penghentian gagal atau daemon tidak dapat dijangkau.

### `omnitron release preflight` {#omnitron-release-preflight}

Memeriksa ketersediaan alat build, kapasitas builder yang dikonfigurasi, pekerjaan aktif dan yang antre, serta dukungan untuk publikasi shared-store. Mendukung `--json` untuk gerbang CI atau pipeline.

### `omnitron release builds [project]` {#omnitron-release-builds}

Menampilkan daftar pekerjaan build controller, secara opsional dibatasi pada satu `[project]` yang terdaftar. Mendukung `--json` untuk klien agen atau CI.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Membaca satu pekerjaan build berdasarkan ID, termasuk gerbang, progres, dan galat terakhirnya. Berikan `--follow` untuk mengamati transisi fase hingga pekerjaan selesai; mendukung `--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Membatalkan satu pekerjaan build yang sedang antre atau berjalan berdasarkan ID tanpa mengganggu slot yang dipegang oleh proyek lain. Mendukung `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Membaca keputusan admisi deployment untuk stack lokal atau jarak jauh menggunakan metode baca-saja yang sama seperti dialog deployment Console. Mendukung `--json` dan keluar dengan kode bukan nol jika ditolak.

| Opsi | Efek |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: meninjau mulai ulang aplikasi pada owner yang sama dan kontainer yang dipertahankan |
| `--prepared <digest>` | Memeriksa ulang sumber pengganti yang telah disiapkan secara persis |
| `--recovery-release <id>` | Meninjau rilis pengembalian yang memenuhi syarat untuk penulisan pada skema yang telah dimigrasi |
| `--recovery-run <uuid>` | ID eksekusi kualifikasi native untuk rilis pengembalian |
| `--recovery-probe <commit>` | Commit Git penuh dari probe pemulihan aplikasi yang memenuhi syarat |
| `--first-write` | Memeriksa aplikasi tersupervisi dan admisi penulisan pertama untuk migrasi aditif |
| `--verify-run <uuid>` | Membaca ulang salinan fisik tertutup native selama inspeksi penulisan pertama |

### `omnitron ping` {#omnitron-ping}

Memeriksa apakah daemon merespons pada soketnya. Kode keluar `0` berarti dapat dijangkau; selain nol berarti daemon mati atau tidak dapat dijangkau. Mendukung `--json`.

### `omnitron kill` {#omnitron-kill}

Menghentikan paksa proses daemon lokal saat `omnitron down` tidak merespons. Tidak melakukan pengosongan (draining) aplikasi secara halus; periksa proses yang berjalan dan tanda terima owner setelahnya.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Mendaftarkan proses platform ke sistem operasi. Dalam mode resident, owner menjaga aplikasi tetap berjalan sementara guardian independen mengawasi backend. Dalam mode coupled, daemon juga memiliki proses aplikasi, sehingga kegagalannya dapat mengganggu aplikasi tersebut. Pengawasan OS dan pengawasan aplikasi memiliki tanggung jawab yang terpisah.

| Perintah | Efek |
| --- | --- |
| `omnitron service install` | Mendaftarkan pengawasan OS; mode resident memerlukan backend dan owner dalam keadaan berhenti |
| `omnitron service install --prepare` | Menyiapkan definisi layanan owner/backend independen tanpa menghentikan proses |
| `omnitron service install --prepare --owner-runtime <sha256>` | Menyiapkan versi owner yang telah terpasang secara terpisah dari guardian/backend yang dipilih |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Akun layanan Linux khusus memublikasikan catatan pengawasan yang telah diperiksa dan mempertahankan catatan pendahulunya. |
| `omnitron service system-pair <action>` | Administrator host meninjau, memasang, atau memulai pasangan systemd khusus. Pemasangan dan pengaktifan memerlukan peninjauan yang tepat sama. |
| `omnitron service uninstall` | Menghentikan daemon yang diawasi dan menghapus layanan |
| `omnitron service status` | Apakah OS sedang mengawasi, dan apa yang dilaporkannya |

Secara default, persiapan menetapkan kedua peran ke runtime tersegel yang dipilih. `--owner-runtime` memilih owner lain yang sudah terpasang dan terverifikasi berdasarkan SHA-256 lengkapnya. Executable native dan kapabilitas yang dideklarasikannya harus memenuhi persyaratan backend yang dipilih. Lakukan instalasi dengan hash owner yang sama, hash backend yang dipilih, dan cakupan layanan yang sama setelah penghentian yang telah ditinjau. Ulangi `service install --prepare` saat dalam keadaan berhenti untuk meninjau peran terpasang yang berbeda. Rencana yang tersimpan harus tetap berasal dari instance, direktori eksekusi, cakupan, dan layanan native yang sama; environment privatnya yang tervalidasi dipertahankan secara persis, termasuk rahasia yang tidak ada di shell saat ini. Catatan tersimpan yang tidak valid akan menolak persiapan. Instalasi mempertahankan pencocokan peran yang ketat di bawah kunci operasi runtime serta mensyaratkan proses yang berhenti dan layanan native yang diam (quiescent); ketiadaan PID saja tidak cukup. Perintah ini tidak menghentikan layanan, memilih fallback, atau memutakhirkan kapabilitas owner lama secara otomatis. Pembaruan khusus backend menggunakan `backend upgrade` dan mempertahankan owner saat ini.

| Platform | Cakupan (`--scope user\|system`) | Yang ditulis |
| --- | --- | --- |
| macOS | `user` (default untuk master) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` dalam mode resident) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` dalam mode resident) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` dalam mode resident) |
| Linux | `system` (default untuk slave) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` dalam mode resident) |

**Mulai ulang hanya terjadi saat crash**, sehingga `up` dan `down` tetap memiliki arti yang sama. `omnitron down` yang berjalan halus keluar dengan kode 0 dan tetap berhenti; crash atau `SIGKILL` keluar secara tidak normal dan dijalankan kembali (`KeepAlive={SuccessfulExit:false}` pada launchd, `Restart=on-failure` pada systemd). Memasang layanan tidak menghilangkan fungsi `down` dari Anda.

Dalam mode coupled, supervisor menjalankan `daemon-entry.js` yang sama dengan yang di-fork oleh `omnitron up` — satu jalur kode daemon dengan dua peluncur — dan entry point tersebut memegang penjaga pid instance-tunggal, sehingga keduanya tidak akan pernah bisa melakukan bind secara bersamaan.

## SDK Pengembangan {#development-sdk}

Mulai Omnitron 0.4.9, memulai atau memulai ulang aplikasi sumber akan menyegarkan
konteks esbuild yang ada sebelum peluncuran. Instalasi paket yang telah diperbaiki akan
di-resolve kembali meskipun file sumber aplikasi tidak berubah. CLI dan RPC
hanya melaporkan keberhasilan untuk aplikasi yang telah dikonfirmasi online; periksa peluncuran
yang gagal atau sedang berlangsung sebelum mencoba lagi.

| Perintah | Hasil |
| --- | --- |
| `omnitron sdk init` | Menyiapkan pnpm hook workspace konsumen dan lockfile distribusi |
| `omnitron sdk dev [checkout]` | Memilih SDK lokal dan memantaunya; `--stack <name>` mengaktifkan penyegaran aplikasi lokal yang dipantau; `--reuse-only <digest>` menggunakan kembali build yang terverifikasi tanpa membangun ulang |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Membangun SDK, menjalankan working tree lokal yang berhenti pada infrastruktur yang telah ditinjau, dan melanjutkan pemantauan. Tambahkan `--no-watch` untuk satu kali eksekusi. |
| `omnitron sdk status [--stack <name>]` | Memverifikasi impor dan menampilkan sumber yang aktif. Untuk sebuah stack, membandingkan output SDK dan generasi pemilik saat ini dengan tanda terima penyegaran yang tercatat. Mendukung opsi global `--json`. |
| `omnitron sdk prepare [checkout] --check` | Mengetahui apakah pilihan pengembangan berikutnya memerlukan snapshot pemulihan. Hilangkan `--check` untuk mempertahankannya saat konsumen sedang melayani permintaan. |
| `omnitron sdk reconcile --stack <name> --check` | Memeriksa peluncuran SDK yang tercatat terhadap pemiliknya. Hilangkan `--check` untuk mengonfirmasi peluncuran yang telah diakui. |
| `omnitron sdk adopt --stack <name> --check` | Dengan konsumen dalam keadaan berhenti, meninjau file saat ini. `--review <digest>` menerima status yang telah ditinjau dan menyimpan percobaan sebelumnya yang tidak pasti di dalam riwayat. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Memulihkan atau menyiapkan transisi SDK registri beku yang telah ditinjau dengan artifak rollback eksplisit |
| `omnitron sdk vendored` | Memulihkan arsip SDK yang sudah di-commit serta memverifikasi integritas lockfile, file yang terinstal, dan paket transitifnya |
| `omnitron sdk recover [--stack <name>]` | Memulihkan byte SDK yang tersimpan dan binding dependensi tanpa membangun ulang atau menginstal |

Setiap perintah menerima `--project-dir <path>`. Pilihan pengembang bersifat lokal pada mesin.
Watcher berjalan di latar depan `sdk dev`; menyimpan pilihan tidak membuat
watcher latar belakang. Biarkan perintah tersebut tetap berjalan atau lanjutkan kembali setelah keluar.

`recover` memerlukan transisi tersimpan dengan kepemilikan file yang terverifikasi dan
aplikasi sumber yang berhenti. Dengan `--stack`, perintah ini juga memeriksa stack lokal yang disebutkan. Perintah ini
menolak untuk menimpa suntingan yang tidak terkait atau output yang kepemilikannya tidak tercatat
sebelum build atau instalasi yang terputus. Pemulihan memulihkan byte dan binding; proses ini
tidak memulai ulang aplikasi maupun memastikan kesiapannya. Periksa `sdk status`
dan status stack yang telah ditinjau sebelum melanjutkan pekerjaan.

Mulai Omnitron 0.4.9, `sdk status` juga memverifikasi input build Turbo saat ini,
produser Node native, dan digest output. Perintah ini hanya melaporkan build terkini
apabila semuanya cocok dengan checkpoint build yang tersimpan. Sumber atau dependensi yang berubah,
build yang tidak lengkap, atau checkpoint yang lebih lama mengharuskan `sdk dev` untuk membangun ulang; inspeksi
tidak pernah menginstal, membangun, atau memulai ulang aplikasi.

Pemantauan SDK menggunakan Xec Loader untuk observasi sistem file. Mulai Omnitron 0.4.9, direktori dan file bersama yang dipantau mengikuti grafik tugas Turbo; input Turbo menentukan apakah suatu perubahan memerlukan build. Deklarasikan input build di Turbo, termasuk generator dan konfigurasi bersama. Root pemantauan yang tidak didukung atau tidak terbatas menghasilkan kesalahan eksplisit. Penyimpanan atomik dideteksi, perubahan digabungkan, dan suntingan yang dibuat selama build berlangsung diproses setelahnya. Output yang dihasilkan dan dependensi yang terinstal tidak memicu loop pembangunan ulang. Pembatalan menutup watcher dan menunggu build yang aktif selesai.
Lihat [pengembangan SDK lokal dan deployment registri](./releases.md#local-sdk-development-and-registry-deployments).

## Manajemen proyek {#project-management}

*Proyek* adalah satu repositori dengan banyak stack bernama. Daftarkan repositori
satu kali; konfigurasi subdirektori menyumbangkan stack ke pemilik tersebut. Lihat
[proyek dan stack](./projects.md) untuk komposisi dan konsolidasi yang aman.

| Perintah | Efek |
| ------- | ------ |
| `omnitron project add <name> <path>` | Mendaftarkan repositori satu kali |
| `omnitron project configuration list <project>` | Menampilkan daftar sumber konfigurasi yang dimiliki |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Mengimpor setiap stack sumber; opsi `--registration` mempertahankan namespace yang lebih lama |
| `omnitron project configuration detach <project> <name>` | Memulihkan sumber yang diimpor sebagai pendaftaran mandiri tanpa memulai ulang aplikasi |
| `omnitron project topology` (proyek opsional, `--stack <name>`) | Dependensi yang dikonfigurasi dan peringatan cakupan; mendukung opsi global `--json` |
| `omnitron project list` (alias `proj list`) | Menampilkan daftar proyek yang terdaftar |
| `omnitron project remove <name>` | Menghapus pendaftaran (tidak menghapus file) |
| `omnitron project scan` | Memindai bootstrap aplikasi dan melaporkan kebutuhan infrastrukturnya |

Alias: `omnitron proj` bekerja sama dengan `omnitron project`.

## Manajemen stack {#stack-management}

*Stack* adalah lingkungan bernama di dalam sebuah proyek (nilai umum: `dev`,
`staging`, `prod`). Stack membatasi cakupan deployment dan infrastruktur pada
subset aplikasi milik proyek tersebut.

| Perintah | Efek |
| -------- | ---- |
| `omnitron stack list [-p project]` (alias `stacks list`) | Semua stack di seluruh proyek (filter dengan `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Buat stack baru (`-t, --type local\|remote\|cluster`, default `local`; `-a, --apps` nama yang dipisahkan koma atau `all`, default `all`) |
| `omnitron stack delete <project> <stack>` | Hapus stack |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Status per aplikasi di dalam stack (serta opsi menunggu konfirmasi deployment remote) |
| `omnitron stack progress <project> [stack]` | Observasi transfer remote terbaru per stack, node, dan aplikasi, termasuk ID operasi dan ID rilis apa pun |
| `omnitron stack diagnose <project> <stack>` | Pemeriksaan prasyarat read-only dan perubahan yang direncanakan sebelum dijalankan |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | Pratinjau atau konfirmasi administrator atas [observasi container yang dipertahankan](#revalidate-local). Membiarkan aplikasi tetap berhenti atau berjalan sesuai kondisi saat ditemukan. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Pratinjau atau konfirmasi administrator untuk [muat ulang Lua gateway lokal](#reload-local-gateway) pada stack working-tree lokal yang sedang berjalan dengan container yang dipertahankan (`--revalidate` memeriksa setelah restart Docker). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Tinjau perubahan gateway lokal setelah cold start tanpa meluncurkan aplikasi.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Ambil rilis yang hilang dari store yang dikonfigurasi, periksa admisi target, dan siapkan arsip pada stack lokal atau remote |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Jalankan stack. Rilis eksplisit menjadi pilihan lokal yang persisten. Proses start berikutnya menggunakannya kembali. |
| `omnitron stack start <project> <stack> --working-tree` | Jalankan stack lokal yang dihentikan dari sumber terdaftarnya dan hapus pilihan rilisnya. Stack khusus rilis menolak opsi ini. |
| `omnitron stack resume <project> <stack>` | Lanjutkan rilis yang dipertahankan pada node-node dalam penghentian klaster terkonfirmasi. Hasil parsial dan belum terkonfirmasi keluar dengan kode nonzero. Periksa setiap node di output `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Periksa setiap target dengan `--dry-run`. Perilaku default menghentikan aplikasi dan container sambil mempertahankan volume. Tambahkan `--keep-infrastructure` untuk menghentikan aplikasi sambil mempertahankan container dan kepemilikan. Gunakan mode dan digest yang sama saat eksekusi. |
| `omnitron stack runtime <project> <stack>` | Tampilkan detail runtime (container, port) |

Penghentian pemeliharaan khusus aplikasi juga menonaktifkan pelanjutan aplikasi
otomatis dan mempertahankan rilis yang dipilih. Restart backend atau owner tidak
menjalankannya kembali; gunakan `stack start` secara eksplisit. Kedua mode
penghentian berbagi izin, peninjauan, pagar eksekusi, dan tanda terima per node
yang sama. Node remote lama yang tidak dapat mengonfirmasi retensi akan memblokir
persiapan alih-alih menerima fallback yang bersifat destruktif. Lihat
[penghentian stack terkonfirmasi](./projects.md#confirmed-stack-stops).

### Setelah restart Docker lokal {#revalidate-local}

Jika container yang sama kembali sehat tetapi generasi yang teramati berubah,
administrator dapat meninjau bukti pada backend yang sedang berjalan. Hal ini
memerlukan stack lokal terdaftar yang memiliki infrastrukturnya sendiri, alokasi
yang dipertahankan, dan persetujuan startup preserve yang sudah ada.

```bash
omnitron --json stack revalidate sample dev
```

Bandingkan proyek, stack, ID container, dan perubahan pada pratinjau. Periksa
`data.launch` sebelum memutuskan apakah akan mengonfirmasi.

| Apa yang berubah? | `data.launch` | Efek konfirmasi |
| --- | --- | --- |
| Persetujuan masih cocok | `unchanged` | Persetujuan peluncuran yang tersimpan tetap berlaku saat ini. |
| Hanya observasi native yang berbeda | `renew` | Omnitron memperbarui persetujuan menggunakan observasi tersebut. |
| Peluncuran sebelumnya tidak dapat direproduksi dari bukti baru | `separate-review-required` | Pemantauan menerima observasi baru. Peluncuran yang tersimpan tetap tidak berubah. |

Jika startup memerlukan peninjauan tersendiri, periksa dengan
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Untuk mengonfirmasi, teruskan nilai `data.digest` yang persis sama ke
`omnitron stack revalidate sample dev --review <digest>`. Perintah ini memeriksa
container kembali. Container pengganti atau perubahan owner, konfigurasi, maupun
binding ingress akan memblokir konfirmasi. Tidak satu pun dari kedua langkah ini
yang menjalankan aplikasi, melakukan provisi container, memilih rilis, atau
menjalankan migrasi.

### Muat ulang modul Lua gateway lokal {#reload-local-gateway}

Pada stack working-tree lokal yang berjalan, dimiliki secara independen, dan
memiliki container gateway yang dipertahankan, administrator dapat meninjau dan
memuat ulang satu file `lua/*.lua` yang sudah ada (mode `0644`) yang berubah di
antara dua commit Git 40-karakter yang berbeda tanpa menghentikan aplikasi atau
mengganti container.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

Pratinjau membaca kedua commit dari objek Git lokal, memverifikasi bahwa HEAD,
indeks Git, dan file yang terpasang secara langsung cocok dengan `--to`,
memvalidasi keempat mount gateway read-only (`nginx.conf`,
`docker-entrypoint.sh`, `maintenance.html`, `lua`), serta mengembalikan
`operation: "reload"` (atau `"adopt"` ketika muat ulang yang telah dikonfirmasi
sebelumnya hanya menunggu rekonsiliasi monitor) bersama `digest` SHA-256
64-karakter. Konfirmasi dengan `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Muat ulang menguji konfigurasi OpenResty, mencatat tanda terima intensi privat di
`~/.omnitron/gateway-reloads/<container-id>/checkout.json`, mengirimkan satu sinyal
`HUP`, menunggu worker pengganti di bawah proses master yang sama, dan
memperbarui persetujuan start yang tersimpan hanya ketika `launch` bernilai
`renew`. Jika acknowledgment RPC hilang selama konfirmasi, CLI keluar dengan kode
nonzero bersama `outcome: "unknown"` dan tidak mencoba ulang secara otomatis;
periksa stack dan jalankan pratinjau lagi sebelum mengambil tindakan lain.

Untuk stack lokal yang dinonaktifkan, gunakan `--retained-stop <uuid>` dengan penghentian `--keep-infrastructure` terkini yang telah selesai (penghentian cold gateway ketika tidak ada monitor infrastruktur aktif yang berjalan akan menetapkan `coldGateway: true` di `stack stop --keep-infrastructure --dry-run` dan memerlukan konfirmasi inventaris independen serta `--review <digest>` eksplisit, dengan mencatat `retainedGatewaySha256`). `--revalidate` dan `--retained-stop` bersifat saling eksklusif, dan `--retained-stop` harus berupa UUID v4 huruf kecil. Periksa setiap ID container yang dipertahankan, waktu mulai, dan hash Lua. Pertahankan commit dan UUID penghentian yang sama saat menambahkan `--review <digest>`. Pratinjau dan konfirmasi melaporkan `savedStart: null` dan `launch: "separate-review-required"`. Aplikasi tetap berhenti. Tanda terima gateway tidak mengotorisasi migrasi SDK, cadangan, atau basis data.

### Restart dengan infrastruktur yang dipertahankan {#restart-with-preserved-infrastructure}

Untuk rilis yang dipertahankan, periksa start preservasi sebelum eksekusi:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Setelah penghentian yang ditinjau, gunakan digest yang dikembalikan untuk proses start yang persis sama tersebut:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Start preservasi memeriksa ulang admisi rilis dan bukti infrastruktur native.
Proses ini melewati provisi, penyiapan, migrasi, unggahan statis, dan provisi
lingkungan; ketidaksesuaian akan menolak proses start. Perubahan runtime atau
jalur instalasi dapat membatalkan digest sebelumnya sehingga memerlukan
peninjauan ulang.

`stack stop --keep-infrastructure` secara persisten memilih kebijakan preservasi.
Start biasa atau autostart tidak dapat menggantinya secara diam-diam dengan
rekonsiliasi. `--infrastructure reconcile` eksplisit merupakan operasi provisi,
penyiapan, dan migrasi yang ditinjau secara terpisah. Lihat
[kepemilikan infrastruktur](./infrastructure.md#infrastructure-ownership) untuk
batas tanggung jawab.

Sebelum start pertama atau setelah mengubah lingkungan:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Laporan yang sama muncul di **Stacks → Diagnose** pada Console. JSON mencakup
`checkedAt`, `durationMs`, `status`, `checks` terstruktur, dan cakupan `deferred`
eksplisit. Kode keluar `0` berarti pemeriksaan prasyarat lolos, mungkin disertai
pembuatan/pengunduhan yang direncanakan; `1` berarti ditemukan penghambat; `2`
berarti bukti tidak lengkap atau permintaan gagal. Pemeriksaan prasyarat yang
berhasil tidak menjamin keberhasilan migrasi basis data atau startup aplikasi.
Tidak ada provisi atau migrasi yang dilakukan.

Pemeriksaan Docker lokal mencakup kepemilikan container yang dideklarasikan,
perubahan spesifikasi, kesehatan, ketersediaan image dan named volume, bind mount,
serta konflik port host. Pemeriksaan host target remote tetap secara eksplisit
tidak lengkap; `infra inspect` dan `node check` menyediakan bukti pelengkap.
Konfigurasi proyek adalah konfigurasi yang dimuat oleh daemon; muat ulang setelah
mengedit file konfigurasi proyek.

### Pindahkan stack yang dihentikan ke node yang telah ditinjau {#move-a-stopped-stack}

| Perintah | Apa yang ditetapkan |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Tangkap deklarasi deployment portabel pada mesin build yang memenuhi syarat. |
| `omnitron stack review-host-bindings <project> <stack>` | Baca konfigurasi host publik dan digest unit untuk rilis dan penerima. |
| `omnitron host-config attest <profile>` dan `omnitron host-config receive <ticket>` | Atestasi konfigurasi privat yang terpasang dan otorisasi instalasi pasif berumur pendek pada penerima Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Pasang konfigurasi host yang telah ditinjau menggunakan tiket penerima. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Periksa subalamat mainnet Monero yang diterbitkan terhadap dompet menggunakan sidik jari bergaram yang dibaca dari input standar. |
| `omnitron stack select-placement <project> <stack> [--from-node <id>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Tinjau rilis dan penerima dari stack yang dihentikan. Meneruskan digest yang dikembalikan ke `--review` akan mencatat penempatan tersebut (konfirmasi peluncuran dengan `stack confirm-start --journal-run <ids...>`). |

Keputusan penempatan mengidentifikasi tujuan. Verifikasi kesehatan runtime dan data aplikasi setelah peluncuran. [Siklus hidup rilis](./releases.md)

## Siklus hidup aplikasi {#app-lifecycle}

`omnitron watch` mengontrol observasi sumber untuk satu aplikasi. Gunakan `omnitron watch status <app>` untuk memeriksa pendaftarannya, `omnitron watch suspend <app>` untuk menahannya selama proses berjalan, dan `omnitron watch resume <app> <receipt>` untuk memulihkan pendaftaran tersebut bagi perubahan di masa mendatang.

Perintah-perintah ini menerima argumen `[app]`. Tanpa argumen aplikasi, perintah
beroperasi pada **semua** aplikasi terkelola.

`start`, `stop`, dan `restart` hanya menghasilkan keluaran teks serta menolak `--json` dan
`OMNITRON_OUTPUT=json` sebelum memulai tindakan. Gunakan `omnitron list --json`
untuk observasi terstruktur atas status aplikasi yang dihasilkan.

| Perintah | Efek |
| ------- | ------ |
| `omnitron start [app]` | Menjalankan aplikasi bernama tertentu melalui daemon yang sedang berjalan. Start seluruh armada juga dapat menjalankan daemon yang berhenti. |
| `omnitron stop [app] [-f]` | Menghentikan aplikasi yang dipilih. Berikan `--force` untuk meminta penghentian paksa. |
| `omnitron restart [app]` | Stop + start |
| `omnitron reload [app]` | Memuat ulang aplikasi tersupervisi bernama tertentu satu proses anak pada satu waktu. Aplikasi klasik akan dimulai ulang. Perintah massal saat ini memicu restart penuh. |

Gunakan nama aplikasi lengkap seperti `omnitron start project/test/api` atau `omnitron stop project/test/api` untuk membatasi permintaan ke satu grup proses. Aplikasi yang sudah ada menggunakan definisi peluncuran terdaftarnya, termasuk setelah muat ulang proyek. Nama pendek yang dimiliki bersama oleh dua stack mengharuskan operator memilih nama lengkapnya. Ketika handle terdaftar tidak ada, start dan restart menerima deklarasi dari proyek dan stack yang cocok. Jika start bernama tidak dapat menjangkau daemon, perintah akan keluar dengan galat. Menjalankan daemon dengan `omnitron up` juga dapat menjalankan stack yang dikonfigurasinya. Gunakan `omnitron stop all` untuk menangani setiap aplikasi terkelola. Operasi-operasi ini memerlukan daemon yang responsif. Selalu konfirmasi status aplikasi yang teramati dengan `omnitron list --json` setelah pesan daemon tidak tersedia atau koneksi terputus, alih-alih mencoba ulang secara membabi buta. Gunakan `omnitron down` untuk mematikan daemon secara eksplisit.

`stop` bernama mengontrol grup proses saat ini; perintah ini **tidak** menyimpan
pengecualian aplikasi secara permanen pada stack yang diaktifkan. Start stack berikutnya
atau pemulihan boot dapat menjalankan kembali aplikasi tersebut. Jangan gunakan tanda terima
stop yang berhasil sebagai jaminan bahwa port atau identitas beban kerja tetap tersedia
untuk penggantinya. `stack stop` mencatat intensi persisten untuk **keseluruhan stack**;
ini bukan pengganti untuk mengecualikan satu aplikasi sementara aplikasi saudaranya tetap aktif.
[Kontrak pemilik bercakupan](./backend-handoff.md#owner-compatibility) menyediakan
pembatas tingkat yang lebih rendah, tetapi siklus hidup per aplikasi publik belum
mengekspos jaminan tersebut.

## Informasi {#information}

| Perintah | Efek |
| ------- | ------ |
| `omnitron list` (alias `ls`) | Satu baris per aplikasi, lalu satu per proses topologi |
| `omnitron status` | Ringkasan seluruh daemon (aplikasi, uptime, leader, infrastruktur) |
| `omnitron config [--json]` | Mencetak konfigurasi ekosistem yang telah di-resolve |
| `omnitron init [--force]` | Menulis starter di direktori saat ini. Menimpa konfigurasi yang ada memerlukan konfirmasi atau `--force` eksplisit. |
| `omnitron init --existing --check` | Mempratinjau deklarasi kerangka kerja dan konfigurasi untuk paket atau workspace yang ada. |
| `omnitron init --existing` | Menulis konfigurasi aplikasi dan stack kosong untuk pendaftaran. |

Membatalkan prompt penimpaan dengan Ctrl+C mempertahankan konfigurasi yang ada dan keluar dengan status `130`. Penggantian noninteraktif memerlukan `--force`. Mulai Omnitron 0.4.15, `--automation`, `--database`, dan `--service` memilih kapabilitas independen untuk [starter proyek](./projects.md#choose-a-project) baru. Untuk workspace yang sudah ada, ikuti [panduan pendaftaran](./projects.md#bring-an-existing-project).

**Membaca baris anak dari `omnitron list`.** Setiap baris yang menjorok ke dalam adalah
satu entri dari topologi proses aplikasi, dan dua kolomnya menyampaikan
sesuatu yang tidak dapat diungkapkan oleh satu angka saja.

Entri pool — yang mendeklarasikan `instances > 1` — menjalankan beberapa
proses dan barisnya mencetak salah satu PID-nya, sehingga baris itu juga mencetak
jumlah worker aktifnya: `transform (worker) ×2`. Ketika jumlah tersebut
menyimpang dari apa yang dideklarasikan topologi, nilainya ditampilkan sebagai `×1/2` dalam
warna kuning; `doctor` melaporkan penyimpangan yang sama sebagai temuan.

`RST` menampilkan `-`, bukan `0`, ketika tidak ada yang menghitung restart baris tersebut.
Supervisor menyimpan hitungan restart per anak, dan pool bukanlah
anak supervisor, sehingga untuk baris pool jawaban yang akurat adalah bahwa hal itu
tidak dilacak. `0` akan membuat "tidak pernah di-restart" dan "tidak dihitung"
terlihat sama.

`UPTIME` adalah waktu aktif dari proses yang PID-nya dicetak pada baris tersebut —
bukan milik aplikasi. Anak yang di-restart satu jam lalu di bawah aplikasi yang
sudah aktif selama seminggu akan terbaca satu jam.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Perintah ini menggunakan kolektor terbatas yang sama seperti **System** pada Console. Node bernama tertentu dikueri melalui mesh terautentikasi. JSON menyertakan target, waktu pengumpulan, kelengkapan, dan snapshot lengkap. Periksa `snapshot.unanswered` untuk kegagalan per kolektor. Kode keluar 1 menunjukkan pembacaan yang tidak tersedia, kedaluwarsa, atau parsial, atau jam host yang terlalu jauh di depan. JSON tetap berisi setiap pengukuran yang berhasil.

Start stack juga mengekspos hasilnya dalam JSON. `outcome: "confirmed"` memerlukan stack yang berjalan, setiap aplikasi yang dilaporkan dalam keadaan online, dan tidak ada infrastruktur atau node yang hilang. Balasan parsial menyertakan sumber daya yang terdampak dan menetapkan kode keluar 1. Timeout transport membuat hasilnya tidak terkonfirmasi. Periksa stack dan riwayat deployment sebelum mengulang permintaan.

## Pemantauan {#monitoring}

Mode residen menggunakan layanan owner dan backend guardian yang independen. Lihat [penggantian backend](./backend-handoff.md#independent-os-supervision) untuk persiapan, pemulihan crash, cakupan sistem, dan batasan kegagalan owner.

### `omnitron logs [app]` {#omnitron-logs-app}

Menampilkan ekor log. Hilangkan `[app]` untuk membaca log milik daemon sendiri.

| Opsi | Efek |
| ------ | ------ |
| `-f, --follow` | Mengalirkan entri baru |
| `-n, --lines <N>` | Menampilkan N entri terakhir (bawaan `50`) |
| `-l, --level <lvl>` | Tingkat keparahan minimum untuk `trace`, `debug`, `info`, `warn`, `error`, atau `fatal`. Gunakan `unknown` atau level yang didefinisikan aplikasi untuk kecocokan persis. |
| `-g, --grep <pattern>` | Memfilter berdasarkan regex pesan |
| `--file` | Membaca dari file log (fallback otomatis saat daemon offline) |
| `--node <name-or-id>` | Membaca rekaman tereplikasi dari satu node jarak jauh terdaftar; tidak pernah fallback ke file lokal |

Gunakan handle aplikasi lengkap untuk diagnostik produksi:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` me-resolve nama node atau awalan ID unik melalui registri dan menggunakan
kontrak `OmnitronLogs.streamLogs` yang sama seperti Console. `--node` dan `--file`
bersifat saling eksklusif. Hilangkan `--node` untuk mesin lokal. Keluaran JSON mencatat
sumber dan node; hasil kosong tidak membuktikan bahwa tidak ada permintaan yang terjadi.

### `omnitron monit` {#omnitron-monit}

Dasbor terminal interaktif yang menampilkan status per proses secara langsung, CPU, memori RSS,
dan hitungan restart. Tekan `q` untuk keluar; menolak `--json`.

### `omnitron health [app]` {#omnitron-health-app}

Laporan kesehatan komposit daemon dan aplikasi dari indikator `titan-health`.
Hilangkan `[app]` untuk ringkasan daemon lengkap; mendukung `--json` dan keluar dengan status bukan nol
ketika status keseluruhan terdegradasi atau tidak sehat.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Snapshot CPU, memori, latensi, penghitung RPC saat ini, dan konfirmasi penyimpanan metrik
(`storage.status`). Mendukung `--json`.

| Opsi | Efek |
| --- | --- |
| `--local-postgres-waits` | Memeriksa aggregate waits dan penghitung tabel menggunakan profil PostgreSQL control-plane lokal |

### `omnitron telemetry reset` {#telemetry-reset}

Administrator dapat mereset metrik dan log operasional secara terpisah di CLI atau Console.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Administrator dapat mempratinjau ukuran riwayat yang dipilih dengan `--dry-run` (bawaan). `--scope` menerima `metrics`, `logs`, atau `both`. `--review` dan `--receipt` memerlukan UUID v4 huruf kecil dan tidak dapat digabungkan satu sama lain atau dengan `--dry-run`; flag `--scope`, `--review`, atau `--receipt` duplikat dan argumen posisional berlebih akan ditolak. Reset akan menghapus riwayat tersebut secara permanen untuk semua aplikasi di database PostgreSQL controller (`public.metrics_samples` dan/atau `public.logs`), termasuk salinan yang disinkronkan. Rekaman audit, tanda terima sinkronisasi, file log, cadangan, dan database jarak jauh tetap utuh. Entri yang diantrekan atau baru dapat muncul setelah reset.

Konfirmasi sekali dengan `--review <uuid>` dalam sesi dan cakupan yang sama dalam dua menit. Kegagalan validasi pra-mulai melaporkan `outcome: "not-started"`. Jika respons konfirmasi hilang, CLI keluar dengan status `1` dan mengembalikan `{ scope, outcome: "unknown", receiptCommand }`; periksa `--receipt <uuid>` dengan cakupan yang sama alih-alih mengulang reset.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Memeriksa kesehatan yang dilaporkan aplikasi, kesiapan yang dideklarasikan, dan ketersediaan HTTP/TCP.
Proses yang aktif atau HTTP 200 tidak dapat mengesampingkan pemeriksaan aplikasi yang gagal. Tanpa nama
aplikasi, perintah menyertakan setiap aplikasi lokal dan infrastruktur stack yang dideklarasikan.

Gunakan `omnitron --json health-check [app]` untuk laporan terstruktur yang sama. Baik
mode manusia maupun JSON keluar dengan status 1 ketika ada pemeriksaan yang terdegradasi atau tidak sehat;
keluaran JSON mempertahankan masing-masing pemeriksaan beserta alasannya.

### `omnitron discover` {#omnitron-discover}

Memindai kontainer Docker lokal dan host SSH terdaftar melalui
`OmnitronDiscovery.scanAll` untuk memunculkan proses dan kontainer yang dikelola Omnitron
yang belum dilacak di registri. Berguna saat mengadopsi armada yang sudah ada.

## Penskalaan {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Mengubah ukuran satu pool proses yang dideklarasikan dalam aplikasi bootstrap yang sedang berjalan. Nama
proses wajib diisi; aplikasi klasik dan proses singleton tidak dapat diubah ukurannya.
Jumlahnya harus berupa integer aman positif. Pool tetap menerima 1 hingga
`maxInstances` yang dikonfigurasi (ukuran yang dideklarasikan saat tidak ada maksimum yang dikonfigurasi).
Pool otomatis mempertahankan ukuran awal yang dideklarasikan sebagai minimum dan menggunakan maksimum
yang dikonfigurasi, atau empat kali ukuran awalnya jika dihilangkan.

Hal ini mengubah keanggotaan runtime hingga restart. Perintah ini tidak menulis ulang konfigurasi
aplikasi; restart akan memulihkan ukuran yang dideklarasikan, dan penskalaan otomatis tetap
aktif. Hasilnya melaporkan jumlah yang teramati dari pool yang dipilih. Untuk agen,
`omnitron --json scale <app> <count> --process <name>` mengembalikan permintaan,
observasi, dan `lifetime: "until-restart"`. Jika permintaan yang dikirim mengalami timeout atau
hasilnya tidak diketahui, periksa pool tersebut sebelum mencoba ulang.

Owner harus mengiklankan `processPoolResize@1`. Owner yang lebih lama akan menolak permintaan
tanpa mengubah aplikasi. Memperbarui backend saja tidak menambahkan kapabilitas ini
ke owner yang sedang berjalan.

## Diagnostik {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Satu kali pemindaian atas seluruh instalasi, melaporkan masalah beserta
bukti yang mengidentifikasinya dan perintah yang memperbaikinya.

Perintah ini membaca database secara langsung alih-alih melalui daemon,
karena daemon yang skemanya hilang masih dapat menjawab RPC
dengan baik.

**Apa yang diperiksa.** Setiap `id` temuan diawali dengan area asalnya,
sehingga tabel ini merupakan daftar yang sama dengan yang digunakan oleh output:

| Area | Apa yang diperiksa |
| ---- | ------------------ |
| `daemon` | Apakah ia merespons, seberapa cepat, apakah baru saja dimulai ulang, apakah ia mengagregasi metrik |
| `app` | Aplikasi terkelola beserta sub-prosesnya, dan port yang diklaim terhadap port tempat mereka merespons |
| `disk` | Ruang kosong pada filesystem instans dan kesehatan RAID Linux atau NVMe. [Periksa peringatan penyimpanan](./diagnostics.md#host-storage-health). |
| `infra` | Kontainer infrastruktur, kesehatannya, port yang dipublikasikan, dan kontainer yang terlepas dari stack |
| `db` | Keterjangkauan, tabel yang dibutuhkan daemon, migrasi yang tertunda, serta ukuran/bloat tabel pada `public.logs` dan `public.metrics_samples` (termasuk usia baris tertua dan panduan untuk pratinjau `omnitron telemetry reset --scope <metrics\|logs> --dry-run`) |
| `build` | Sumber yang lebih baru daripada output build-nya, sumber yang belum pernah di-build, dan daemon yang lebih lama daripada build yang sedang dijalankannya |
| `webapp` | Apakah konsol sedang disajikan dan apakah proxy-nya mencapai daemon |
| `logs` | Satu pesan yang mendominasi error hari itu; pengulangan yang mendominasi sementara tidak ada satu pesan pun yang mendominasi; baris yang disimpan dua kali; operasi yang dicoba ulang tanpa batas |
| `alerts` | Aturan peringatan yang aktif namun ekspresinya tidak akan pernah terpicu |
| `metrics` | Apakah pembacaan CPU atau memori masuk sama sekali |
| `project` | Konfigurasi setiap proyek terdaftar, dibaca dari file alih-alih dari daemon |
| `auth` | Metode RPC mana yang merespons tanpa kredensial, dan apakah daemon dapat dijangkau dari luar host ini |
| `doctor` | Pemeriksaan yang gagal dengan sendirinya, sehingga celah tidak pernah terlewat tanpa suara |

| Opsi | Efek |
| ------ | ---- |
| `--json` | Output yang dapat dibaca mesin (lihat di bawah) |

Kode keluar adalah `1` apabila ada temuan dengan tingkat keparahan `error`, sehingga
berfungsi sebagai gerbang CI.

**Apa arti "tidak ada masalah ditemukan".** Pemeriksaan yang tidak dapat dijalankan
dilaporkan secara terpisah dari pemeriksaan yang telah dijalankan dan tidak menemukan apa pun:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Database yang tidak dapat dijangkau akan menggagalkan lima pemeriksaan bersamanya dan
daemon yang tidak merespons akan menggagalkan tujuh pemeriksaan. Tanpa bagian tersebut,
celah yang tersembunyi dan hasil yang bersih akan mencetak output yang identik, dan keduanya mengarahkan
operator ke arah yang berlawanan.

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

`ok` berarti "tidak ada yang ditemukan"; `complete` berarti "semuanya telah
diperiksa". Gerbang yang hanya membaca `ok` tidak dapat membedakan instalasi yang sehat
dari instalasi yang belum diperiksa.

Temuan membawa `id` yang stabil — `db.unreachable`,
`app.port-unreachable`, `infra.detached`, `build.stale-sources`,
`auth.anonymous-surface`, `logs.retry-loop`,
`project.config-unloadable`, dan seterusnya. Entri `skipped` menyebutkan
id yang akan dilaporkan oleh pemeriksaannya, atau `prefix.*` apabila satu pemeriksaan
melaporkan beberapa temuan.

`project.config-unloadable` penting untuk diketahui sebelum Anda
membutuhkannya: daemon menolak untuk berjalan dengan konfigurasi yang tidak dapat dimuatnya,
alih-alih berjalan tanpa aplikasi apa pun, sehingga temuan ini adalah apa yang akan
diberitahukan oleh kegagalan `omnitron up` di direktori proyek tersebut. Pemeriksaan
ini membaca file secara langsung alih-alih bertanya kepada daemon, karena
daemon yang menyimpan konfigurasi yang dimuatnya beberapa jam lalu tidak dapat memberi tahu Anda bahwa
file tersebut telah disunting sejak saat itu.

### `omnitron inspect <app>` {#omnitron-inspect-app}

Diagnostik mendalam untuk sebuah aplikasi — layanan yang diekspos, rincian
memori, permintaan yang tertunda.

| Opsi | Efek |
| ------ | ---- |
| `--graph` | Render grafik dependensi DI langsung alih-alih memori/layanan |
| `--format <mermaid|dot|json>` | Format grafik (bawaan `mermaid`) |
| `--focus <token>` | Batasi grafik ke satu token + closure-nya |
| `--direction <ancestors|descendants|both>` | Arah closure (bawaan `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Panggil metode RPC pada aplikasi terkelola:

```bash
omnitron exec api users findById u_42
```

Argumen diuraikan sebagai JSON jika terlihat seperti JSON, jika tidak maka sebagai
string.

### `omnitron env <app>` {#omnitron-env-app}

Tampilkan variabel lingkungan yang telah diselesaikan untuk sebuah aplikasi (setelah menggabungkan
penimpaan proyek, stack, dan per-aplikasi) dengan nilai rahasia disensor secara bawaan. Mendukung
`--json`.

| Opsi | Efek |
| --- | --- |
| `--reveal` | Tampilkan nilai rahasia dalam teks biasa (khusus `admin`; memanggil `OmnitronDaemon.revealEnv` dan mencatat entri di jejak audit) |

## Daemon jarak jauh {#remote-daemons}

Gunakan [pemeriksaan peran dan proses](#check-a-running-node) yang sama untuk node lokal dan jarak jauh.

| Perintah | Efek |
| -------- | ---- |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Daftarkan remote (port bawaan `9700`) |
| `omnitron remote remove <alias>` | Hapus pendaftaran |
| `omnitron remote list` | Daftar remote yang terdaftar |
| `omnitron remote status <alias>` | Periksa peran yang berjalan, observasi pemilik, dan proses aplikasi |

## Operasi armada {#fleet-operations}

Agregasi di seluruh remote (dan daemon lokal).

| Perintah | Efek |
| -------- | ---- |
| `omnitron fleet status` | Status di seluruh armada |
| `omnitron fleet health` | Kesehatan di seluruh armada |
| `omnitron fleet metrics` | Metrik teragregasi di seluruh armada |

Untuk sistem Linux yang terdaftar, ikuti [pengiriman dan transisi](./cluster.md#linux-system-delivery).
Untuk aset aplikasi, lihat [pementasan dan publikasi gateway](./releases.md#prepare-gateway).

## Klaster (pemilihan pemimpin) {#cluster-leader-election}

| Perintah | Efek |
| -------- | ---- |
| `omnitron cluster status` | Otoritas yang dikonfirmasi, alasan, kesegaran lease, epoch, dan operasi berpagar penerima. Mendukung `--json` |
| `omnitron cluster step-down` | Lepaskan lease saat ini sebagai administrator |

Operasi klaster memerlukan `cluster.enabled: true` dalam
konfigurasi daemon.

## Rahasia (terenkripsi saat disimpan) {#secrets-encrypted-at-rest}

| Perintah | Efek |
| -------- | ---- |
| `omnitron secret set <key>` | Simpan rahasia menggunakan input terminal tersembunyi atau stdin |
| `omnitron secret set <key> --stdin` | Input stdin eksplisit untuk otomatisasi |
| `omnitron secret get <key>` | Baca rahasia yang telah didekripsi |
| `omnitron secret list` | Daftar semua kunci (nilai disembunyikan) |
| `omnitron secret delete <key>` | Hapus rahasia |

Daemon menyimpan amplop terenkripsi di penyimpanan status SQLite miliknya; `~/.omnitron/secrets.enc`
yang lama merupakan sumber migrasi warisan. Daemon yang sedang berjalan memiliki hak
tulis ke brankas. Penulisan RPC yang ditolak tidak pernah kembali mengubah filenya secara langsung.

Abaikan nilai untuk memasukkannya tanpa echo di terminal, atau masukkan dari sumber
aman melalui stdin. Input dibatasi hingga 64 KiB; satu LF atau CRLF terakhir akan dihapus.
Input kosong serta sumber posisional dan `--stdin` yang saling bertentangan akan ditolak. Nilai
posisional tetap kompatibel, tetapi mengeluarkan peringatan karena riwayat shell dan argumen
proses dapat mengeksposnya. `secret get` sengaja mencetak nilainya; gunakan
hanya ketika output tersebut memang diinginkan.

Simpan referensi dalam konfigurasi proyek, misalnya
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Referensi membatasi
aplikasi mana yang menerima nilai tersebut. Jangan menaruh kredensial di dalam file sumber,
bundel frontend, atau argumen perintah. Enkripsi saat disimpan tidak menghilangkan
kebutuhan untuk melindungi frasa sandi brankas, cadangan status, dan akun host.

Deployment jarak jauh mengirimkan konfigurasi yang telah diselesaikan dan lingkungan migrasi melalui
saluran SSH stdin milik Xec, alih-alih menyematkan kredensial dalam argumen perintah.
Lease deployment yang ada tetap memagari operasi tersebut. Konfigurasi node
diwujudkan dalam file privat (0600) sehingga aplikasi dapat memulai ulang secara independen
dari pengontrol; administrator host tersebut dapat membacanya. Output migrasi
menggunakan penyensor diagnostik umum, tetapi aplikasi tetap harus menghindari pencetakan
nilai rahasia itu sendiri. Migrasi yang gagal atau terputus tidak dicoba ulang secara otomatis:
periksa buku besarnya sebelum memutuskan apakah akan menjalankannya lagi.

## Deployment {#deployment}

### Deployment proyek — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` mengeksekusi baik pipeline deployment satu langkah
yang terdaftar (diperiksa terhadap `OMNITRON_DEPLOYMENT_TARGET` — lihat
[Verifikasi tanda terima deployment](./releases.md#deployment-target)) atau penggantian
rilis tetap yang ditinjau secara native:

```bash
# Preview or run a registered project deployment workflow
omnitron deploy sample --stack prod --dry-run
omnitron deploy sample --stack prod --prepare --run-id <uuid>
omnitron deploy sample --stack prod --review <digest> --logs

# Prepare an issuer-built release for remote staging
omnitron deploy sample --stack prod --prepare \
  --build-run <id> --source <path> --release-root <path> [--file-transfer <id>]

# Native reviewed immutable release replacement (with optional additive-migration recovery pins)
omnitron deploy sample --stack prod --release <id> --dry-run
omnitron deploy sample --stack prod --release <id> --review <digest> \
  --wait-healthy 120 \
  [--recovery-release <id> --recovery-run <run-id> --recovery-probe <sha>]
```

Anda juga dapat men-deploy atau mengembalikan rilis yang telah di-build secara langsung melalui
`omnitron stack start <project> <stack> --release <id>`. Kembali ke rilis sebelumnya
menggunakan alur kerja tinjauan yang sama dengan ID sebelumnya. Untuk stack lokal,
lihat [Sematkan stack lokal](./releases.md#pin-a-local-stack).

`omnitron deploy app` dan `omnitron rollback` dipertahankan sebagai penolakan: keduanya keluar
dengan status bukan nol tanpa mengubah aplikasi karena jalur per-aplikasi sebelumnya
tidak dapat menginstal versi yang diminta maupun memulihkan artefak sebelumnya.
Mutasi RPC yang sesuai juga menolak sebelum melakukan perubahan database atau proses.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Bangun artefak aplikasi tanpa mengirim atau menjalankannya. Untuk membangun rilis
dengan komit sumber, manifes, dan gerbang, gunakan `omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Tampilkan alamat onion layanan tersembunyi Tor untuk setiap kontainer Tor di mesin ini,
atau persempit ke satu `[project]` dan `[stack]`. Mendukung `--json` global.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Infrastruktur {#infrastructure}

Kelola kontainer infrastruktur (Postgres / Redis / MinIO /
kustom) yang disediakan berdasarkan `omnitronConfig.infrastructure` setiap aplikasi.

| Perintah | Efek |
| -------- | ---- |
| `omnitron infra up` | Sediakan dan jalankan semua layanan infra |
| `omnitron infra down` | Hapus kontainer yang dimiliki oleh konfigurasi mandiri saat ini dan pertahankan volumenya. Opsi `--volumes` yang lama ditolak. |
| `omnitron infra status [--stack <project>/<stack>]` (alias `infra ps`) | Periksa host ini, atau selesaikan stack terdaftar dan tampilkan kontainer lokalnya atau observasi per-node jarak jauh. [Membaca inventaris](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Lihat log untuk satu atau semua layanan infra |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Buka shell PostgreSQL milik stack lokal atau jalankan SQL sekali. Perintah mengembalikan status keluar klien. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Buka shell Redis milik stack lokal atau jalankan perintah Redis di database yang dipilih. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Dengan `--stack`, tinjau (`--dry-run`), eksekusi (`--review` + `--request-id` setelah menghentikan aplikasi dengan `--keep-infrastructure`), atau periksa (`--status`) migrasi melalui pemilik stack terdaftar (`OmnitronProject`). Tanpa `--stack` pada ekosistem mandiri, jalankan skrip workspace `pnpm run migrate` sesuai urutan dependensi. Lihat [Migrasi database](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Buat ulang kontainer yang dimiliki menggunakan volume yang sudah ada. |

Mutasi infrastruktur secara langsung memerlukan instalasi mandiri. Untuk proyek yang mendeklarasikan stack bernama, gunakan siklus hidup proyek dan stack untuk menyediakan atau menghapus kontainer. Node yang terdaftar memerlukan penerimaan melalui protokol siklus hidup klaster. Operasi kontainer langsung memverifikasi kepemilikan dan menggunakan ID Docker yang teramati sebelum penghapusan.

## Pipeline (Otomasi Xec) {#pipelines-xec-automation}

| Perintah | Efek |
| ------- | ------ |
| `omnitron pipeline check <file>` | Validasi definisi JSON dan graf dependensinya secara luring |
| `omnitron pipeline list` | Tampilkan daftar semua pipeline |
| `omnitron pipeline show <id>` | Periksa satu definisi dan revisinya saat ini |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Buat definisi JSON, atau ganti revisi yang telah ditinjau tanpa menimpa suntingan konkuren |
| `omnitron pipeline prepare <id> --run-id <uuid> [--params-file <file>]` | Simpan permintaan yang telah ditinjau secara persisten tanpa mengeksekusinya |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Klaim dan mulai permintaan yang telah disiapkan satu kali |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Lanjutkan checkpoint yang telah ditinjau tanpa memutar ulang pekerjaan yang sudah selesai |
| `omnitron pipeline reconcile <runId>` | Periksa tanda terima peluncuran jarak jauh tanpa mengirimkan pekerjaan baru |
| `omnitron pipeline run <id> [--params-file <file>]` | Baca revisi saat ini dan kirimkan untuk dieksekusi |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Periksa langkah, percobaan, status, output yang dipertahankan, dan verifikasi tanda terima shell opsional |
| `omnitron pipeline cancel <runId>` | Minta pembatalan dan tunggu eksekusi yang dimiliki |

Semua metode RPC pipeline memerlukan `admin`. Parameter berupa data, bukan substitusi sumber. Eksekusi yang gagal, dibatalkan, dan terinterupsi menghasilkan kode keluar perintah status bukan nol. Lihat [Otomasi Xec](./automation.md) untuk definisi, batasan, dan perilaku pemulihan.

## Pencadangan {#backups}

| Perintah | Efek |
| ------- | ------ |
| `omnitron backup create [database]` | Cadangkan satu basis data, atau setiap basis data stack yang diprovisikan secara lokal jika tanpa argumen |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Ambil konten objek saat ini dari satu bucket |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Ambil identitas onion dari satu stack |
| `omnitron backup full` | Kunjungi basis data stack, bucket MinIO yang dideklarasikan, kunci Tor, dan state daemon di host ini |
| `omnitron backup list` | Tampilkan daftar cadangan beserta ID, stack, target, dan bucket-nya |
| `omnitron backup restore <id>` | Pulihkan ke asal yang tercatat |
| `omnitron backup schedule <target> <cron>` | Jadwalkan satu basis data, `all` basis data, atau pemindaian `full` |
| `omnitron backup schedules` | Tampilkan jadwal yang dikonfigurasi, hasil terbarunya, dan eksekusi berikutnya |
| `omnitron backup unschedule <target>` | Hapus sebuah jadwal |

Untuk mengecualikan satu basis data lokal dari eksekusi `all` atau `full` berulang,
konfigurasikan [pengecualian basis data terjadwal](./configuration.md#scheduled-database-exclusions)
pada daemon yang memiliki jadwalnya. `omnitron backup schedules` mengidentifikasi
basis data yang hanya tersedia untuk pencadangan manual. Output JSON-nya menyertakan
`scheduledDatabaseExclusions` yang dimuat dan `excludedDatabases` untuk setiap eksekusi.
Perintah manual `omnitron backup create catalog/dev/cache` tetap mencadangkan basis data yang dipilih.

Gunakan proyek dan stack secara eksplisit untuk pencadangan sumber daya. Infrastruktur yang
dipertahankan saat penulis aplikasi dihentikan tetap dapat dialamatkan. Daemon memverifikasi
kepemilikan kontainer dan menggunakan ID-nya yang tidak dapat diubah. Indeks arsip mencatat
proyek, stack, dan bucket; pemulihan menolak asal yang tidak tersedia alih-alih memilih
stack lain. Arsip lama tanpa metadata asal memerlukan tepat satu target lokal yang memenuhi
syarat. Arsip objek lama merujuk ke bucket `storage`.

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

Pembuatan dan pemulihan memerlukan administrator. Klien CLI dan Console berbagi kontrak
Netron `OmnitronBackups`; `createArtifactBackup` menerima
`{ project, stack, kind: 'storage-objects', bucket }` atau
`{ project, stack, kind: 'tor-keys' }`.

Eksekusi `full` melaporkan setiap target secara independen, termasuk inventaris bucket
yang tidak dideklarasikan dan kegagalan. Eksekusi ini mencakup sumber daya yang diprovisikan
pada daemon penerima; tidak secara otomatis menghubungi daemon jarak jauh. Inventaris bucket
MinIO berasal dari `buckets` yang dideklarasikan stack. Pengambilan artefak eksplisit dapat
menyebutkan bucket lain pada layanan terprovisi yang sama.

Konten objek dialirkan melalui pipeline pencadangan bersama dengan konkurensi terbatas.
Setiap operasi memiliki direktori kredensial privat; kredensial tidak muncul dalam argumen
perintah host. Snapshot dipublikasikan hanya setelah transfer dan validasi arsip selesai.
Perubahan inventaris selama penyalinan, nama objek yang tidak didukung, dan nama yang
bertabrakan pada sistem berkas portabel menyebabkan kegagalan eksplisit.

Arsip objek ini mempertahankan byte saat ini, bukan riwayat versi S3, kebijakan, metadata
objek, atau tag. Eksekusi penuh bukan merupakan snapshot atomik lintas layanan. Hentikan
sementara operasi tulis ketika konsistensi aplikasi diperlukan. Pemulihan menimpa kunci
yang diarsipkan, membiarkan kunci lain tetap utuh, dan memerlukan bucket yang sudah ada.
Jika pemulihan terinterupsi, rekonsiliasi tujuan sebelum melanjutkan operasi tulis.

Dump basis data menggunakan file staging privat dan satu tenggat waktu untuk proses lokal,
kompresi, penulisan file, dan publikasi. Anggaran waktu transfer basis data default adalah
30 menit per dump atau pemulihan. Konfigurasikan pada setiap daemon, seperti dijelaskan dalam
[kebijakan pencadangan basis data](./configuration.md#database-backup-policy). Tujuan
dibuat secara eksklusif; file yang sudah ada tidak pernah ditimpa. Konten file dan direktori
penampungnya disinkronkan sebelum publikasi yang berhasil diakui. Jika publikasi atau
pengindeksan tidak dapat dikonfirmasi, tujuan yang lengkap dipertahankan dan pesan galat
menyebutkan file serta ketidakpastian tersebut. Periksa jalur tersebut dan indeks cadangan
sebelum mengulangi operasi.

Catatan `.meta.json` historis hanya dihapus setelah indeks SQLite secara tahan lama
mengonfirmasi identitas dan metadata yang sama. Galat basis data, catatan yang berkonflik,
atau penghapusan file yang gagal mempertahankan sumber untuk percobaan ulang nanti. Hal ini
melindungi indeks; hal ini tidak memverifikasi bahwa sebuah arsip dapat memulihkan data
aplikasinya.

Permintaan yang gagal, pengambilan parsial, dan eksekusi pengambilan kosong mengembalikan
status keluar CLI bukan nol. Mutasi pemulihan dan jadwal memerlukan pengakuan positif.
Perintah baca membedakan data diagnostik yang hilang dari indeks kosong dan tetap menampilkan
stack yang belum tercakup ketika belum ada cadangan atau jadwal. Eksekusi terjadwal yang
gagal sebelumnya tetap menjadi peringatan dalam kueri status yang sebaliknya berhasil.

`omnitron backup schedules` melaporkan anggaran waktu transfer basis data efektif di samping
jadwal dan hasil terakhirnya; `--json` mengembalikan data diagnostik yang sama. Anggaran
waktu yang kedaluwarsa adalah operasi yang gagal, bukan cadangan parsial yang berhasil.
Pemulihan PostgreSQL mengabaikan file startup `psql` pribadi dan berhenti pada galat SQL
pertama. Baik galat SQL maupun batas waktu tidak membatalkan pernyataan yang sudah
diterapkan ke target: pemulihan bukan merupakan satu transaksi tunggal. Biarkan penulis tetap
dihentikan dan periksa tujuan sebelum memutuskan apakah akan memulihkan lagi atau memulihkan
dengan cara lain.

Klien Docker lokal yang keluar tidak membuktikan bahwa perintah di dalam kontainernya telah
berhenti. Pipeline melaporkan pembersihan yang belum terselesaikan alih-alih mengklaim
penghentian. Anggaran waktu basis data berlaku untuk setiap dump atau pemulihan PostgreSQL
pada daemon ini; transfer S3 dan arsip Tor memiliki batas terpisah. Penimpaan per basis data
dan penghentian exec di dalam kontainer yang terverifikasi belum diimplementasikan.

### Periksa dan rekonsiliasi satu operasi {#backup-operation-recovery}

**Tersedia mulai Omnitron 0.4.13.** Perintah-perintah ini mengekspos kontrak operasi
`OmnitronBackups` yang sudah ada. Semuanya menggunakan tanda terima yang sama dengan
controller; tidak ada registri tugas CLI terpisah.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` menampilkan daftar percobaan pencadangan dan pemulihan yang
belum selesai. Dengan UUID lengkap, perintah ini membaca percobaan tersebut, termasuk
riwayat terminalnya. Pemeriksaan bersifat baca-saja. Pembatalan dan rekonsiliasi memerlukan
administrator dan revisi persis yang telah diperiksa. Revisi yang kedaluwarsa akan gagal
tanpa mengambil revisi yang lebih baru dan mengulangi tindakan.

`reconcile` mengamati eksekusi yang sama; ia tidak pernah mengulangi dump atau pemulihan.
`cancel` meminta pemilik untuk menghentikan percobaan tersebut dan menunggu konfirmasi
berbatas waktunya. Rekonsiliasi yang berhasil dapat mengembalikan cadangan **failed**: itu
berarti eksekusinya yang terhenti telah dikonfirmasi, bukan berarti sebuah arsip telah dibuat.
Hasil yang belum selesai atau tidak diketahui mengembalikan kode keluar bukan nol dan
`BACKUP_OUTCOME_UNCONFIRMED`, dengan tanda terima lengkap dalam galat JSON. Percobaan yang
belum ditinjau mempertahankan klaim sumber dayanya. Kedua perintah tidak mempromosikan arsip
yang tidak lengkap atau mengarang ID kontainer ketika pembuatannya tidak diakui.

Pada backend yang dibangun dengan `982499fb`, transfer basis data yang kedaluwarsa membawa
kode `BACKUP_DEADLINE_EXCEEDED`. Baca `state`-nya sebelum bertindak. Tanda terima `failed`
mengonfirmasi bahwa eksekusi telah berakhir. Tanda terima `unknown` berarti tenggat waktu
telah berlalu dan eksekusi masih memerlukan rekonsiliasi. UUID operasi menautkan tanda
terima ke diagnostik daemon dengan fase transfer dan jumlah byte arsip. Pada build yang
lebih lama, periksa eksekusi terjadwal atau galat daemon yang sesuai ketika tanda terima
hanya melaporkan `BACKUP_FAILED`.

### Tinjau cadangan yang tidak diketahui {#backup-unknown-review}

**Tersedia mulai Omnitron 0.4.13.** Ketika rekonsiliasi eksekutor tidak dapat memastikan
hasil dari suatu pencadangan basis data, administrator dapat menggunakan `omnitron backup acknowledge`
untuk mengizinkan pencadangan baru tanpa mengklaim bahwa yang lama berhasil, gagal, atau berhenti:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Perintah ini mencatat aktor terautentikasi, alasan, stempel waktu, dan revisi yang ditinjau
dalam tanda terima asli. Statusnya tetap `unknown`; tidak ada bukti penyelesaian atau arsip
yang tersertifikasi. Arsip yang ada dan file staging yang belum terselesaikan tetap utuh.
ID operasi lama tidak dapat dijalankan lagi. ID cadangan **baru** dapat mengklaim basis data
tersebut, sementara pemulihan dan efek lain pada sumber daya tersebut tetap diblokir hingga
rekonsiliasi native mengonfirmasi eksekusi lama telah berhenti atau tidak ada. Controller
menolak tinjauan selama masih memiliki percobaan tersebut atau sedang menyiapkan serah
terima runtime. `backup operations` terus menampilkan percobaan `unknown` yang telah ditinjau.

Status keluar nol hanya mengonfirmasi bahwa tinjauan telah disimpan. Setelah respons yang
terinterupsi, periksa tanda terima asli alih-alih mengulangi keputusan dengan revisi yang
lebih baru. Pembatalan dan rekonsiliasi mempertahankan pemeriksaan hasilnya sendiri.

Untuk controller sebelum RPC ini, `--offline` menggunakan jurnal operasi yang sama. Opsi ini
mengharuskan semua layanan terkelola dihentikan melalui siklus hidup normal, penghentian
bersih pemilik yang tercatat serta bukti proses native, dan runtime terpilih yang mendukung
peninjauan cadangan. Perintah ini **tidak** menghentikan layanan itu sendiri. Siapkan
jendela pemeliharaan dan rollback sebelum menggunakan jalur ini; perintah online normal
tidak memerlukan penghentian layanan pada controller yang mendukungnya.

Setelah tinjauan dicatat, pemilihan runtime, penggantian backend, dan pemulihan menolak
controller yang tidak dapat mempertahankan riwayat dan pembatasan pemulihannya. Rollback
harus mempertahankan backend yang kompatibel, meskipun rilis aplikasi atau pemilik eksekusi
kembali ke versi sebelumnya. Ini adalah keputusan admisi, bukan perbaikan atas tanda terima
eksekusi yang hilang.

Jadwal bertahan melintasi restart daemon; jadwal tidak berjalan saat daemon mati. Pengambilan
aktif, pemulihan, dan retensi terjadwal memblokir serah terima backend. Persiapan menjeda
admisi jadwal, dan serah terima yang dibatalkan mengaktifkan kembali jadwal yang tersimpan.

Omnitron 0.4.9 juga memagari operasi `OmnitronBackups.deleteBackup` eksplisit. Penghapusan
arsip bersifat asinkron, sehingga penghapusan file besar tidak menghentikan RPC atau
heartbeat. Pemulihan dan penghapusan satu arsip diserialkan; arsip yang independen tetap
independen. Penghapusan diakui hanya setelah file dan entri indeksnya dihapus. Saat terjadi
kegagalan, periksa ID yang dilaporkan sebelum mencoba lagi: file mungkin sudah tidak ada
sementara indeks mempertahankan pembersihan yang belum selesai. Penampilan daftar tidak
pernah menyelesaikan penghapusan tersebut secara implisit.

## Kubernetes {#kubernetes}

| Perintah | Efek |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Tampilkan daftar pod Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Skalakan sebuah deployment |

## Node (mesin infrastruktur) {#nodes-infrastructure-machines}

Daftarkan mesin fisik / virtual untuk operasi armada dan
deploy jarak jauh. Berbeda dari `remote daemons` — node adalah target SSH
yang mungkin menjalankan daemon atau tidak.

| Perintah | Efek |
| ------- | ------ |
| `omnitron node list` (alias `ls`) | Node terdaftar dan konektivitas terakhir yang diamati. `--json` mengembalikan ID lengkap di `data.nodes`. |
| `omnitron node add ...` | Daftarkan node (lihat flag di bawah) |
| `omnitron node update <id> ...` | Perbarui node |
| `omnitron node remove <id>` (alias `rm`) | Hapus node |
| `omnitron node check [id]` | Pemeriksaan konektivitas (semua node jika dihilangkan) |
| `omnitron node ssh-keys` | Cantumkan kunci SSH yang tersedia dari `~/.ssh/` |
| `omnitron node reconcile <node>` | Periksa metrik historis yang belum terverifikasi; khusus administrator |
| `omnitron node alert-drill <node> [--reconnect]` | Antrekan dan verifikasi [insiden uji bertanda](./observability.md#alert-drill) dari satu worker terdaftar. Memerlukan administrator. |

Gunakan `omnitron --json node list` untuk otomatisasi armada. Setiap node mencakup ID lengkap, endpoint, runtime, tag, dan status terbaru. Status null berarti pengontrol belum memiliki pengamatan apa pun. Perintah yang sama berfungsi pada pengontrol versi lama.

Perkakas browser dan CLI yang menafsirkan hasil mentah pemeriksaan node dapat mengimpor
`omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED`, serta tipe `OmnitronCheck` /
`OmnitronFinding` dari `@omnitron-dev/omnitron/node-check`. Ini mengklasifikasikan
setiap pengamatan ke dalam `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`
sehingga batas waktu SSH habis atau output yang rusak tidak pernah salah dibaca sebagai `not-installed` atau
`not-running`.

Untuk autentikasi kunci SSH, registri node menyimpan referensi file atau kunci privat terenkripsi. Membaca atau mengedit node menampilkan **Pertahankan kunci tersimpan** untuk kunci sebaris. Mengubah host, port, atau akun SSH node memerlukan pilihan kredensial yang eksplisit. Kunci sebaris yang ada dipindahkan ke vault saat startup. Jika vault tidak tersedia, kredensial asli dipertahankan untuk pemulihan dan pengontrol melaporkan migrasi yang tertunda.

`node reconcile` bersifat hanya-baca kecuali `--restore` diberikan. Perintah ini membandingkan sampel
sumber yang disimpan dengan PostgreSQL menggunakan stempel waktu asli, nilai, dan label yang
dinormalisasi. Sampel yang cocok digunakan kembali; sampel yang hilang dipulihkan melalui transaksi
penyimpanan tahan lama milik Titan. Sumber hanya menerima bukti setelah commit tersebut.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` bernilai bawaan `1` dan menerima `1..2000`; satu halaman berisi paling banyak 256 entri
dan 2 MiB. Output JSON mencakup hitungan, baris sumber yang belum terselesaikan, dan objek `continuation`.
Lanjutkan `after`, `through`, dan `epoch`-nya menggunakan `--after`, `--through`, dan
`--epoch`. Setelah pengakuan gagal, coba lagi kursor yang sama. Mengulangi
perbaikan yang sudah selesai tidak membuat sampel baru.

Sumber harus mendukung protokol rekonsiliasi. Node versi lama tanpa
entri yang belum terverifikasi menjawab sebagai no-op. Untuk node versi lama yang memiliki celah, siapkan
pembaruan yang kompatibel atau worker pemeliharaan yang telah ditinjau; perintah ini tidak mengeksekusi
kode SSH secara diam-diam. Lihat [rekonsiliasi historis](./cluster.md#reconcile-historical-metric-receipts).

### Flag `omnitron node add` {#omnitron-node-add-flags}

| Flag | Wajib | Bawaan |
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
Pipe dibaca hingga EOF; satu LF/CRLF terakhir dihapus, sedangkan spasi tetap dipertahankan.
Input dibatasi hingga 64 KiB. Rahasia tidak pernah menjadi argumen baris perintah.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

Pada `node update`, rahasia tersebut milik metode autentikasi node yang terdaftar kecuali
`--ssh-auth` mengubahnya secara eksplisit. Dengan demikian, node yang sudah diautentikasi dengan kunci akan menerima frasa sandi kunci
tanpa perlu mengulang `--ssh-auth key`.

## Webapp (UI konsol) {#webapp-console-ui}

| Perintah | Efek |
| ------- | ------ |
| `omnitron webapp build` | Bangun bundel React + Vite |
| `omnitron webapp start [-f]` | Mulai Console dan aktifkan autostart; `-f, --force` secara eksplisit menggantikan kontainer yang dimiliki oleh instans ini |
| `omnitron webapp stop` | Hentikan Console instans ini dan nonaktifkan autostart |
| `omnitron webapp status` | Baca status kontainer dan alamat yang dipublikasikan |
| `omnitron webapp open` | Buka Console, memulainya sementara jika diperlukan tanpa mengubah autostart |

Omnitron 0.4.13 menyediakan satu siklus hidup Console untuk CLI dan daemon. Start menggunakan
soket administrator lokal milik daemon yang melayani beserta port dan
kebijakan publikasi yang dikonfigurasi. Status dan stop memeriksa Docker secara independen, sehingga backend
yang gagal tidak menghalangi penghentian Console-nya. Pembaruan runtime yang telah ditinjau dan sedang aktif
akan mencadangkan perubahan Console hingga tanda terimanya mencapai status terminal.
Operasi siklus hidup lokal ini menggunakan penguncian asli macOS/Linux.

Kelima perintah mendukung `--json` global. Output build mencakup `distPath` dan
`durationMs`; output subproses builder ikut ditangkap. Start melaporkan
`running`, `healthy`, `port`, `url`, dan `autoStart` yang diamati; stop melaporkan `stopped` dan
`autoStart`. Nilai `autoStart` null berarti tidak ada konfigurasi daemon tersimpan yang dapat
diperbarui. Open menunggu peluncur browser sistem dan melaporkan `browserOpened`
serta apakah perintah itu memulai Console terlebih dahulu.

Kesalahan siklus hidup membedakan `outcome: "not-started"` (misalnya, daemon
tidak ada), `"unknown"` (operasi kontainer gagal dan mungkin telah membuat perubahan
parsial), dan `"applied"` (tindakan Console selesai, tetapi langkah berikutnya,
seperti membuka browser sistem, gagal). Hasil `applied`
bukanlah rollback. Periksa `omnitron --json webapp status` sebelum mencoba lagi.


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
| `1`  | Kegagalan umum (kesalahan RPC, kesalahan konfigurasi, gerbang gagal, atau pemblokir) |
| `2`  | Daemon tidak dapat dijangkau, `JSON_OUTPUT_UNSUPPORTED`, ketidakcocokan checksum `migrate verify`, atau bukti `stack diagnose` / `release status` tidak lengkap |
| `3`  | Otorisasi gagal |
| `130` | Diinterupsi oleh `Ctrl+C` (`SIGINT`) |

Dikombinasikan dengan output `--json`, ini sudah cukup untuk menjalankan pipeline CI atau
agen apa pun.

## Kiat {#tips}

- **`omnitron --json status | jq ...`** — salurkan ke jq untuk pemeriksaan
  berbasis skrip apa pun.
- **`omnitron logs my-app -f --grep error`** — persempit pemantauan langsung pada
  pola yang sering muncul.
- **`omnitron exec my-app users findById '"u_42"'`** — perhatikan string
  JSON yang diapit tanda kutip untuk argumen tersebut.
- **`omnitron status` sebelum `up`** — memeriksa apa yang sudah
  berjalan mencegah terjadinya double-start yang tidak disengaja.
- **`omnitron --json`** dalam alur kerja agen — jangan pernah mengurai
  output bergaya; formatnya tidak stabil.

## Rilis {#releases}

`omnitron release` membangun dan memverifikasi artefak dari commit proyek dan
runtime. Lihat [Rilis dan verifikasi](./releases.md) untuk perintah build, atestasi,
transfer penyimpanan artefak, dan retensi.

Gunakan `omnitron release status <project>` untuk melihat status stack saat ini, keterjangkauan
node, dan jumlah aplikasi di samping deployment terakhir yang tercatat.
`--json` membawa bukti yang sama. Kode keluar `2` menandakan jawaban yang tidak lengkap,
termasuk identitas rilis saat ini yang tidak dilaporkan; hal ini tidak boleh diperlakukan sebagai
"tidak ada yang di-deploy". `release list` dan `show` menjelaskan artefak pengontrol
dan riwayat audit, bukan klaim bahwa artefak tersebut sedang berjalan.

`omnitron release status <project> --inspect-installed` menambahkan inspeksi hanya-baca yang eksplisit
terhadap arsip yang disimpan, bootstrap, dan build kerangka kerja yang dilaporkan dari
setiap stack. Perintah ini tidak memulai ulang aplikasi atau mengubah bukti peluncurannya. SHA-256 arsip
dan jumlah byte mengidentifikasi setiap rilis katalog yang cocok; modifikasi,
kecocokan yang ambigu, dan backend node yang tidak tersedia tetap terlihat. JSON menyimpan hasil ini
di dalam `installed`, terpisah dari tanda terima peluncuran terverifikasi dan riwayat audit.
Bootstrap yang cocok merupakan pemeriksaan parsial, bukan bukti dari seluruh kode yang terpasang atau dimuat.
Operasi ini tersedia bagi pemirsa dan dibatasi oleh batas node, arsip, dan waktu.

## Perintah operasional tambahan {#additional-operational-commands}

| Perintah | Perilaku dan opsi penting |
| --- | --- |
| `omnitron stack account <project> <stack>` | Menjalankan alat akun proyek pada stack jarak jauh. `--username` membuat akun dan menyimpan kata sandi yang dihasilkan ke dalam vault; `--show` dan `--census` memeriksanya. `--remove` memerlukan ID akun. Proyek menyediakan model peran dan implementasi alatnya. |
| `omnitron stack maintenance <project> <stack> [action]` | Membaca kunci pemeliharaan gateway secara default. `on --minutes 15` menetapkan kunci berbatas waktu; `off` melepaskannya. |
| `omnitron remote restart <alias> <app>` | Memulai ulang aplikasi yang disebutkan pada daemon jarak jauh yang terdaftar. |
| `omnitron fleet rollout import <runtimes...>` | Menerima build Linux tersegel di bawah akun controller. Impor yang identik menggunakan kembali entri katalog yang bersifat imutabel. |
| `omnitron fleet rollout builds` | Mencantumkan daftar commit katalog, arsitektur, versi Node, dan digest. Mendukung `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Menyimpan batch dan memulai kualifikasi. `--stage` mendistribusikan build katalog yang cocok. `--apply` mengirimkan rencana setelah setiap node lolos kualifikasi. `--wait` mengikuti kualifikasi atau aktivasi. Gunakan `--request-id <uuid>` untuk pengiriman idempoten. |
| `omnitron fleet rollout apply <id>` | Memulai pembaruan backend terkelola yang telah ditinjau sesuai urutan yang direncanakan. |
| `omnitron fleet rollout status [id]` | Membaca rencana yang tersimpan dan hasil dari masing-masing server. Gunakan `--wait` untuk mengikutinya. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Memeriksa hasil yang belum pasti terhadap bukti node saat ini (gunakan `--superseded-by` saat melakukan rekonsiliasi terhadap commit tersegel yang lebih baru). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Mempertahankan pool aset statis yang bersifat imutabel di berbagai rilis pada node jarak jauh atau secara lokal (`--local`). Lihat [Pool aset statis imutabel](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Alur kerja kustodian Unix-socket lokal untuk persetujuan bilateral Ed25519 + X25519 atas binding infrastruktur lama. Lihat [Binding infrastruktur yang dipertahankan](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Memeriksa CLI penyedia Agent Studio yang terpasang secara lokal dan kesiapan adaptornya. |
| `omnitron studio connect [project] [--planning] [--account <id>] [--provider <name>] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Menghubungkan adaptor langganan lokal ke ruang kerja proyek atau ruang perencanaan. Lihat [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Membangun dan memasang Omnitron pada node yang terdaftar. Mulailah dengan `--dry-run`; `--keep` mengontrol versi yang dipertahankan. Working tree yang kotor memerlukan `--allow-dirty`. |
| `omnitron secret generate <key>` | Menghasilkan rahasia vault tanpa mencetak nilainya. `--bytes` menerima 16–1024, default 32; `--encoding` menerima base64, base64url, atau hex. |
| `omnitron secret copy <from> <to>` | Menyalin nilai antar-kunci vault tanpa mencetaknya. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Menghasilkan kata sandi RPC berpasangan dan nilai autentikasi bitcoind. Memerlukan `--user-key` dan `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Memeriksa layanan host jarak jauh tanpa mengubahnya. Selektor opsional yang dapat diulang: `--unit`, `--path`, `--snap`, `--config`. Kunci konfigurasi kredensial akan ditolak. |
| `omnitron audit` | Mencantumkan perubahan control plane, dimulai dari yang terbaru. Filter dengan `--action`, `--resource`, `--actor`, dan `--before`. Lanjutkan halaman dengan `--before-id <entry-id>`; jangan menggabungkan kedua opsi kursor tersebut. `--limit` menerima 1–500, default 50. |

Mode pembersihan akun merupakan bagian dari alat proyek: `--leftovers` melakukan sensus, `--leftovers rehearse` mempratinjau penghapusan dalam transaksi yang di-roll back, dan `--leftovers apply` meminta penghapusan yang di-commit. Periksa hasil sensus dan kebijakan proyek sebelum menerapkan pembersihan.

Tanda terima rencana fleet menampilkan `backupOperations` milik setiap target. CLI dan Console menunjukkan ID, revisi, dan sumber dayanya sebelum rencana diterapkan. Arsip yang telah selesai tetap tersedia. Upaya yang sudah selesai tidak memerlukan pembatalan; upaya aktif yang berubah atau baru memerlukan tinjauan ulang. Rollback otomatis tidak memiliki izin untuk membatalkan pencadangan yang dimulai setelah perencanaan.

## Pemulihan fleet dan ingress host {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` meminta node yang dipilih untuk memulihkan aktivasi bundel dari tanda terimanya. Gunakan tanda terima yang dihasilkan oleh operasi terkait; pemulihan bukanlah rilis baru ataupun perintah untuk men-deploy file sembarangan.

`omnitron infra ingress` mengelola ingress milik host secara independen dari stack aplikasi. Operasi berbasis manifes menggunakan `expectedGeneration` untuk pemeriksaan compare-and-swap, sehingga rencana yang kedaluwarsa tidak dapat menimpa status pemilik yang lebih baru:

- `omnitron --json infra ingress configure <host.json>` — pengaturan proxy host imutabel satu kali
- `omnitron --json infra ingress status` — membaca generasi yang dikonfigurasi dan yang diamati, `ownerRevisions`, serta `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — pemeriksaan admisi baca-saja (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — staging imutabel + `nginx -t` aktual (`nativeConfigValidated: true`, mengembalikan `ownerRevision`)
- `omnitron --json infra ingress apply <manifest.json>` — publikasi symlink atomik + konfirmasi loopback (mendukung `preparedOwnerRevision` dan `takeover` lama awal)
- `omnitron --json infra ingress remove <manifest.json>` — menghapus satu pemilik `(project, stack, app)`
- `omnitron --json infra ingress restore <manifest.json>` — mengembalikan satu pemilik menggunakan `fromGeneration`, `expectedGeneration`, dan `expectedOwnerRevision`
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — membatalkan serah terima origin lama urutan-1 awal sebelum tenant lain bergabung
- `omnitron --json infra ingress recover` — merekonsiliasi jurnal publikasi atau pengambilalihan yang terputus

Lihat [Ingress publik milik host](./infrastructure.md#host-owned-public-ingress) untuk skema manifes dan prasyarat pengambilalihan.

Untuk jendela pemeliharaan yang terkontrol, pertahankan domain pemilik, TLS, dan port yang dicadangkan, lalu gunakan `[{ "path": "/", "deny": 503 }]` untuk lokasi setiap rute. Validasi dan terapkan sebelum mengubah layanan atau mount statisnya. HTTPS akan mengembalikan `503`, `Retry-After: 60`, dan `Cache-Control: no-store`; pemilik lain tetap mempertahankan rutenya. Simpan generasi sebelumnya dan revisi pemilik pemeliharaan untuk `infra ingress restore`. Buka lalu lintas hanya setelah pemeriksaan kesiapan privat berhasil. Memulihkan ingress mengubah perutean, bukan proses aplikasi atau data. Mode pemeliharaan tetap bertahan di antara restart daemon hingga ada publikasi atau pemulihan eksplisit.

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
| `omnitron access sign-owner-recovery <manifest>` | Menandatangani pendaftaran yang telah ditinjau pada host commissioning offline. Berikan `--key-file` dan `--output` untuk menulis pendaftaran tertanda tangan publik. [Pemulihan pemilik](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Izin RPC efektif dari daemon yang sedang berjalan |
| `omnitron access users` | Direktori akun yang aman, dengan kursor lanjutan |
| `omnitron access create` | Membuat akun dengan kata sandi yang dibaca dari prompt tersembunyi atau stdin |
| `omnitron access role` | Perubahan peran compare-and-swap dan pencabutan sesi |
| `omnitron access revoke` | Mencabut sesi milik suatu akun |
| `omnitron node ssh-key` | Memeriksa atau memercayai sidik jari host secara eksplisit |
| `omnitron node ssh` | Shell interaktif melalui Xec |
| `omnitron terminal list` | Mencantumkan sesi yang dimiliki oleh pemanggil ini |
| `omnitron terminal close` | Menutup terminal yang dimiliki |

## Ruang kerja file {#file-workspace}

`omnitron files` berbagi layanan file Console yang diaudit. Perintahnya mencakup `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish`, dan `upload-abort`. Semuanya mendukung `--json`; mutasi terperiksa menggunakan `--version` yang diamati. Untuk satu direktori, `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` memilih file arsip atau folder yang dipulihkan secara eksplisit; `archive-formats --node <source> --to-node <destination>` memeriksa pasangan node tersebut. Lihat [Ruang kerja file](./files.md) untuk flag, contoh, kepemilikan, batas, dan pemulihan.

JSON stop/status stack menyertakan `stopOperation` yang tahan lama dengan konfirmasi per-node. Balasan yang hilang dianggap belum terkonfirmasi, dan CLI akan keluar dengan status gagal hingga setiap node yang diperlukan mengonfirmasi penghentian tersebut. Lihat [penghentian stack terkonfirmasi](./projects.md#confirmed-stack-stops) untuk percobaan ulang, binding alokasi yang sudah ada, dan prasyarat peningkatan.

## Lihat juga {#see-also}

- [Arsitektur](./architecture.md) — apa yang dilakukan setiap komponen
- [Daemon](./daemon.md) — apa yang sebenarnya dilakukan `up` / `down`
- [Referensi layanan](./services-reference.md) — permukaan RPC yang dituju oleh setiap perintah CLI
- [Console](./console.md) — padanan GUI-nya

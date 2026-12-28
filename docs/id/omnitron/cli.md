---
sidebar_position: 3
id: "id/omnitron/cli"
slug: "/id/docs/omnitron/cli"
title: "Referensi CLI"
description: "Cari perintah berdasarkan tugas, periksa apa yang diotorisasi oleh peninjauan, dan temukan panduan operator yang sesuai."
locale: "id"
canonicalId: "omnitron/cli"
canonicalSha256: "34a13716b7d844b9"
---

# Referensi CLI {#cli-reference}

`omnitron <command>` adalah biner tunggal. Perintah manajemen menggunakan Netron RPC
melalui `~/.omnitron/daemon.sock`. Perintah build lokal, konfigurasi, dan migrasi
dieksekusi di dalam proses CLI; migrasi aplikasi dapat berjalan tanpa
daemon yang sedang berjalan.

Gunakan `omnitron <group> <command> --help` untuk memeriksa opsi pada instalasi Anda. Halaman ini mengikuti [revisi sumber di indeks API](../reference/api-index.mdx). Beberapa perintah memerlukan pengendali yang lebih baru daripada yang tersedia dalam paket yang dipublikasikan.

## Periksa node yang sedang berjalan {#check-a-running-node}

Mulailah dengan pemeriksaan baca-saja. Ganti `edge` dengan nama dari daftar.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Apa yang ingin Anda ketahui | Di mana melihatnya |
| --- | --- |
| Kode mana yang mengirimkan permintaan? | Versi CLI berasal dari mesin yang menjalankan perintah, bahkan untuk permintaan jarak jauh. |
| Apakah seluruh node sudah diperbarui? | Bandingkan paket dan commit Git pada setiap baris backend, owner, dan guardian. Serah terima backend dapat meninggalkan peran lain pada build sebelumnya. |
| Apakah observasi masih baru? | Periksa **Owner RPC**, usia observasi, dan epoch owner sebelum menginterpretasikan status proses. |
| Mengapa aplikasi yang berjalan tidak memiliki PID? | Sebuah grup dapat memiliki beberapa proses. Perluas terminal Anda dan baca baris proses yang menjorok ke dalam untuk melihat nama, status, dan PID-nya. Tanda hubung berarti tidak ada PID yang disediakan untuk baris tersebut. |
| Apakah aplikasi siap melayani permintaan? | Gunakan `omnitron stack status <project> <stack>` untuk konfirmasi kesehatan dan rilis. Proses yang online masih bisa menunggu dependensi. |

Peer yang lebih lama dapat menghilangkan versi atau proses anak. Perlakukan `not reported` sebagai bukti yang tidak tersedia. Untuk otomatisasi, jalankan `omnitron --json remote status edge` dan periksa peran serta generasi aplikasi yang dikembalikan.

## Periksa satu stack {#inspect-one-stack}

Pilih pertanyaan dan masukkan nama dari `omnitron stack list`. Pembuat
ini hanya memformat perintah baca-saja. Nama tetap berada di browser Anda.
Jalankan sendiri perintah yang dihasilkan terhadap pengendali yang dituju.

<StackInspection hydrate="visible" locale="id" />

Sebagai contoh, mulailah dengan snapshot, lalu tunggu dua observasi yang sehat
dari proses yang sama. Ubah `reports` dan `dev` menjadi proyek dan stack Anda.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Mengapa menunggu dua kali?** Pengganti dapat menjadi online di antara observasi.
CLI memeriksa generasi, PID, dan jumlah restart setiap proses, beserta
bukti rilis, peluncuran, dan infrastruktur. Perubahan identitas
memulai sepasang observasi baru. Timeout membiarkan stack tidak tersentuh.

Jika ada prasyarat yang kurang, [periksa perubahan yang direncanakan](#stack-management)
sebelum memutuskan untuk memulai. Untuk transfer jarak jauh, bandingkan operasi tersebut
dengan [catatan deployment](#trace-a-deployment). Anda juga dapat
[memeriksa cakupan yang sama di Console](./console.md#workspace-and-stack-scope).

## Opsi global {#global-options}

| Opsi / Env                                | Efek                                                        |
| ----------------------------------------- | ----------------------------------------------------------- |
| `--json` / `OMNITRON_OUTPUT=json`         | JSON yang dapat dibaca mesin; menonaktifkan spinner dan gaya |
| `--version`                               | Cetak versi CLI                                             |
| `--help`                                  | Bantuan per perintah                                        |

Perintah yang mendukung `--json` mengembalikan satu hasil `{ "ok": true, "data": ... }`
pada stdout; kesalahan menggunakan `{ "ok": false, "error": ... }` pada stderr. Output mesin
adalah kontrak tindakan yang eksplisit. Perintah yang tidak mendukung akan menolak flag tersebut **sebelum
memuat atau mengeksekusi tindakannya**, dengan kode keluar `2`, kode
`JSON_OUTPUT_UNSUPPORTED`, dan `outcome: "not-started"`; perintah tersebut tidak menjalankan
operasi lalu mengeluhkan output-nya. Hal ini juga berlaku untuk
`OMNITRON_OUTPUT=json`, perintah bersarang, dan alias.

Perintah JSON yang dideklarasikan tetapi kembali tanpa hasil akan melaporkan
`JSON_OUTPUT_CONTRACT_VIOLATION` dan `outcome: "unknown"`. Operasinya mungkin sudah
selesai: periksa status sebelum mencoba lagi. Perintah terbatas memvalidasi output-nya
dan mengosongkan stdout serta stderr sebelum keluar, sehingga ekspor log berukuran besar tetap lengkap
saat dialirkan melalui pipe ke proses lain. Periksa hasil JSON maupun status keluarnya.

## Indeks perintah {#command-index}

| Grup | Perintah |
| ----- | -------- |
| **Siklus hidup daemon** | `up`, `down`, `ping`, `kill` |
| **Instalasi dan penggantian backend** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Pembaruan runtime lokal** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update reserve`, `runtime update discard` |
| **Supervisi OS** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-transition` |
| **Build & rilis pengendali** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **Admisi rilis** | `stack check-release <project> <stack> <id>` |
| **SDK pengembangan** | `sdk init`, `sdk dev`, `sdk status`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Proyek** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **Topologi** | `topology refresh`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stack** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **Siklus hidup aplikasi & watch** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **Informasi & sistem** | `list` (alias `ls`), `status`, `config`, `init`, `system`, `audit` |
| **Pemantauan** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **Penskalaan** | `scale` |
| **Diagnostik** | `doctor`, `inspect`, `exec`, `env` |
| **Skema basis data** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Remote** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **Fleet** | `fleet status`, `fleet health`, `fleet metrics`, `fleet publish-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, [Pengiriman sistem Linux](./cluster.md#linux-system-delivery), [staging gateway](./releases.md#prepare-gateway) |
| **Klaster** | `cluster status`, `cluster step-down` |
| **Rahasia** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth` |
| **Deployment** | `deploy [project]`, `deploy build` |
| **Infrastruktur & ingress** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **Pipeline** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline prepare`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run`, `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **Pencadangan** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **Node** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **Akses & file** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH & Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Webapp** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **Basis pengetahuan** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## Ruang kerja topologi {#topology-workspace}

`omnitron topology refresh <project> [stack]` secara eksplisit menangkap deklarasi
dependensi bootstrap di SQLite privat tanpa memulai aplikasi. Perintah ini memerlukan peran admin,
menggunakan proses pembaca terpisah yang dibatasi, dan mengembalikan kegagalan per aplikasi sambil
mempertahankan metadata terakhir yang berhasil. Pembacaan graf tetap tersedia untuk viewer.
Segarkan setelah build ulang aplikasi atau dependensi; periksa waktu sumber/penangkapan dan
peringatan cakupan dengan `project topology` atau `topology show`.

Gunakan `omnitron topology refresh <project> <stack> --release <id>` untuk membaca
deklarasi kandidat yang telah disiapkan untuk stack lokal yang dimiliki secara independen.
Administrator dapat menangkapnya saat rilis sebelumnya sedang berjalan. Lihat
[persiapan rilis lokal](./releases.md#pin-a-local-stack).

`omnitron topology show <project> <stack>` membaca penempatan yang dikonfigurasi,
diinginkan, dan teramati. `export` menulis JSON portabel; `draft <project> <stack> <file>` menyimpan
draf yang dilindungi revisi; `plan` memvalidasinya; `apply <project> <stack> <plan-id>`
menerima target tersebut. Penerimaan tidak mengubah konfigurasi yang dapat dieksekusi atau menjalankan
migrasi. Lihat [peninjauan topologi, izin, dan batasan](./topology.md).

## Migrasi basis data {#database-migrations}

`omnitron migrate [status|verify|up|down]` menggunakan `omnitron.migrations.ts` secara
default. `--config` memilih konfigurasi; `--daemon` secara eksplisit memilih
basis data daemon. `up --dry-run` menampilkan pratinjau, `up --to NAME` memilih awalan, dan
`down --steps N` membatalkan akhiran. `verify` keluar dengan kode 2 saat integritas
tidak diketahui atau tidak cocok. `up` dan `down` langsung memerlukan instalasi mandiri. Untuk perubahan skema pengendali terklaster, gunakan alur kerja skema backend yang telah ditinjau. Lihat [konfigurasi dan pemulihan migrasi](./migrations.md).

## Penggantian backend {#backend-replacement}

`backend status --json` melaporkan apakah daemon yang sedang berjalan mendukung eksekusi residen. `backend upgrade <sealed-dist> --check` memvalidasi kandidat dan artefak rollback. Tanpa `--check`, perintah ini hanya mengganti backend dalam mode residen. `backend abort <checkpoint>` membatalkan persiapan sebelum penghentian (retirement); `backend recover <checkpoint>` menolak untuk menggantikan backend aktif yang tidak terkait secara paksa; perintah ini dapat merekonsiliasi penerus (successor) yang terverifikasi ketika publikasi pemilihan startup terganggu. Berikan `--check` (`omnitron --json backend recover <checkpoint> --check`) untuk inspeksi baca-saja terhadap aktivasi yang terganggu saat API backend publik tidak tersedia; `--check` tidak pernah memberikan kendali, menulis tanda terima (receipt), atau memulai backend. Untuk instalasi pengguna macOS terkelola yang sumber persiapannya yang dipulihkan menerbitkan sertifikat siap dan lalu keluar di bawah status penahanan `unconfirmed`, jalankan `omnitron --json backend recover --certified-source --check` untuk memeriksa catatan tersertifikasi tersebut dan `omnitron --json backend recover --certified-source --review <sha256>` untuk mengotorisasi kelanjutan rilis yang sama tanpa menggabungkannya dengan argumen checkpoint atau flag pemulihan lainnya. Memberikan `--review` bersama checkpoint posisional akan ditolak agar inspeksi tidak secara tidak sengaja mengeksekusi pemulihan.

`omnitron backend install <sealed-runtime>` menyalin rilis yang terverifikasi ke penyimpanan permanen tanpa aktivasi. `omnitron backend installation --json` melaporkan pemilihan startup dan aktivasi yang belum selesai. `omnitron backend select <sha256>` memilih rilis yang terpasang hanya saat backend dan execution owner sedang berhenti. Instalasi yang sedang berjalan menggunakan `backend upgrade`; perintah ini menerapkan pemilihan setelah kesiapan tercapai dan mempertahankan rollback. Peluncur (launcher) stabilnya adalah `$OMNITRON_HOME/runtime/bin/omnitron`.

Peluncur mengikuti CLI yang dipilih sambil tetap mempertahankan bootstrap manajemen terpisah untuk pemulihan. Jika pembaruan sebelumnya meninggalkan peluncur pada rilis yang lebih lama, jalankan `omnitron backend launcher --json` dengan CLI saat ini. Perintah ini memverifikasi runtime terpasang yang dipilih dan menyegarkan peluncur secara atomik di bawah kunci instalasi. Perintah ini tidak memilih backend yang berbeda ataupun memulai ulang layanan maupun aplikasi, serta menolak aktivasi yang belum selesai. Pemanggilan bantuan dan versi rutin membaca pemilihan privat tanpa mengulang admisi artefak backend secara penuh; proses mulai dan transisi backend tetap memverifikasi sealed runtime secara lengkap.

Sebelum menjadwalkan mulai ulang owner, pasang kandidat terlebih dahulu, lalu jalankan CLI-nya terhadap instans tersebut.

```sh
omnitron --json backend select <installed-sha256> --check
```

Hasilnya mengidentifikasi rilis saat ini, rilis yang diusulkan, serta cakupan migrasi. Anda dapat menjalankan pemeriksaan ini saat aplikasi sedang online. Pemilihan akan mengulang pemeriksaan di bawah kunci instalasi setelah backend dan owner berhenti. Worker yang diawasi secara independen dengan koordinasi kluster dinonaktifkan membandingkan seluruh registri migrasi SQLite-nya pada kedua rilis. Controller, worker terdaftar, dan instalasi tanpa peran terkelola yang terbukti akan membandingkan kedua registri. Migrasi worker yang berubah memerlukan transisi data terpisah. Pemeriksaan cold-selection yang berhasil tidak membuktikan kompatibilitas owner aktif. Gunakan `backend upgrade --check` untuk keputusan tersebut.

Tinjauan warm backend memerlukan `backendHandoffReviewProtocol: 1` pada controller dan guardian. `backend upgrade <sealed-dist> --check --json` melaporkan controller yang ditinjau, digest konfigurasi, serta percobaan pencadangan yang tepat. Penerapannya hanya dapat membatalkan percobaan yang dimiliki tersebut melalui revisi jurnalnya. Kandidat tetap memvalidasi checkpoint yang dibekukan sebelum penghentian; peninjauan tidak menerbitkan sertifikat pemulihan. Hasil yang tidak diketahui dan percobaan pencadangan baru akan memblokir transisi. Peningkatan (upgrade) mandiri melakukan admisi baru di dalam perintah tersebut; `--check` yang terpisah merupakan inspeksi, bukan persetujuan persisten. Rencana fleet dan local-sync mempertahankan otoritas yang telah ditinjau di seluruh pemanggilan.

Untuk layanan independen yang didukung, `omnitron backend guardian prepare <sealed-runtime>` mencatat rencana transisi privat. `omnitron backend guardian apply <plan>` menerapkan atau melanjutkannya sambil tetap mempertahankan execution owner dan proses aplikasi. Rilis backend yang ada dipulihkan di bawah guardian yang telah diperbarui.

`omnitron backend schema prepare <sealed-runtime>` membaca basis data master dan menyimpan rencana untuk penambahan yang kompatibel yang telah ditinjau secara eksplisit. `omnitron backend schema apply <plan>` menerapkan atau melanjutkannya di bawah kunci migrasi bersama. Setelah rollback, `prepare <sealed-runtime> --from-plan <applied-plan>` mengikat ekspansi yang sudah diterapkan tersebut ke kandidat yang telah diperbaiki, dengan memeriksa runtime asli serta riwayat basis data yang persis sama. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` mewajibkan rencana yang telah diterapkan persis seperti itu untuk peningkatan atau rollback di antara kedua rilis tersegel tersebut. Bridge lama, definisi yang berubah, basis data asing, dan transisi skema node lokal akan ditolak.

**Sejak Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` mengizinkan admisi cold selection setelah ekspansi master yang sudah diterapkan. Perintah ini memeriksa tanda terima privat yang diterbitkan, rilis tersegel asli, basis data aktual, dan riwayat migrasi lengkap. Kandidat berikutnya harus memiliki pohon migrasi master dan node yang persis sama dengan target rencana tersebut. Perintah ini hanya memeriksa basis data; perintah ini tidak menerapkan migrasi maupun menyetujui ekspansi baru. Pemilihan yang sebenarnya tetap mengharuskan backend dan owner dalam keadaan berhenti. `--check` juga melakukan tinjauan infrastruktur biasa dan dapat menolak selama operasi lain masih belum terselesaikan.

Gunakan CLI milik kandidat untuk `backend upgrade --check`. Perintah ini memeriksa kontrak siklus hidup yang dideklarasikan oleh owner sebelum melakukan pengosongan (draining) atau pendelegasian; owner yang tidak kompatibel memerlukan transisi owner yang terencana. `backend status --json` menyertakan `execution.ownerCapabilities` ketika backend melaporkannya.

### Pemulihan setelah crash execution-owner {#recover-after-an-execution-owner-crash}

Berhentinya owner secara tidak bersih dapat meninggalkan proses aplikasi tetap hidup. Owner baru tidak dapat mengadopsi handle proses natif mereka, dan startup biasa akan menolak tanda terima tidak bersih dari boot yang sama. Simpan bukti crash serta siapkan pengosongan dan rollback khusus node sebelum menghentikan aplikasi yang masih bertahan.

Di macOS dengan launchd, atau Linux dengan layanan sistem systemd, `omnitron backend owner-reconcile prepare <worker-pids>` menyegel rencana pemulihan privat. Berikan setiap PID aplikasi, worker, dan proses turunan pra-crash yang tercatat sebagai daftar yang dipisahkan koma, termasuk proses non-Node. Rencana ini mengikat masa hidup proses, boot host, layanan yang dikonfigurasi, jurnal controller, dan tanda terima owner yang tidak bersih. Linux juga mencatat cgroup yang dikonfigurasi; macOS mencatat domain launchd, sesi boot natif, turunan yang teramati, dan grup prosesnya yang dipertahankan. Perintah ini hanya menulis catatan rencana/segel privat; perintah ini tidak membuka SQLite, menghentikan layanan, maupun mengirim sinyal ke aplikasi. Rencana yang berubah atau rencana lama yang tidak tersegel memerlukan persiapan ulang.

Setelah pengosongan yang disetujui secara terpisah, `omnitron backend owner-reconcile acknowledge <absolute-plan>` mensyaratkan identitas owner lama sudah mati, kedua layanan yang dikonfigurasi telah berhenti, grup kepemilikan yang teramati kosong, setiap masa hidup proses yang tercatat telah berakhir, dan soket eksekusi tidak ada di kernel. Pengamatan yang tidak diketahui atau tidak lengkap, serta perubahan konfigurasi, jurnal, sesi boot, atau rencana akan menggagalkan pemulihan. Hanya soket owner yang terbukti usang yang boleh dihapus. Tanda terima tidak bersih yang asli akan diarsipkan; tanda terima tersebut tidak pernah diubah untuk mengklaim pematian yang bersih.

Di macOS, pembuktian ini mencakup identitas yang diberikan, turunan yang teramati, dan grup proses yang dipertahankan. Pengguna launchd biasa tidak memiliki isolasi yang setara dengan cgroup: proses yang sudah terlepas dan berganti induk yang tidak pernah tercatat dalam kohort tersebut tidak dapat ditemukan secara andal. Sertakan turunan yang tercatat secara independen dan audit proses pengosongan tersebut; jangan anggap pencarian nama proses yang kosong sebagai bukti. Pengamatan natif `ps`, `launchctl`, `sysctl`, dan `lsof` semuanya harus berhasil.

Pembatas boot (boot fence) macOS menggunakan `kern.bootsessionuuid`, yang dibagikan dengan inspeksi masa hidup proses. Teks `kern.boottime` historis dapat bergeser sementara kernel yang sama terus berjalan; stempel waktu yang berubah tidak pernah membuktikan terjadinya boot ulang. Tanda terima lama yang kotor memerlukan rekonsiliasi eksplisit meskipun teksnya berbeda. Rencana baru mengikat UUID saat ini sambil mempertahankan tanda terima asli secara lengkap beserta hash-nya. Rencana lama yang didasarkan pada teks waktu boot harus disiapkan ulang. Tanda terima lama yang benar-benar bersih tetap memenuhi syarat untuk startup normal. Identitas log-writer lama atau yang tidak valid tetap berstatus belum terkonfirmasi selama PID-nya masih hidup; diagnostik menjelaskan ketidakpastian tersebut dan pemulihan hanya berlanjut setelah kematian natif dipastikan.

Owner pengganti yang kompatibel mengonsumsi pengakuan tersebut satu kali di bawah kunci kernel sebelum memulai aplikasi. Linux menggunakan `flock`; macOS menggunakan `lockf` natifnya. Node mempertahankan deskriptor berkas yang terkunci setelah helper keluar; matinya proses akan melepaskannya tanpa menghapus berkas kunci atau memercayai PID yang usang. Catatan konsumsi yang persisten juga mencegah pemutaran ulang (replay) ketika publikasi pengakuan akhir gagal. Catatan privat ini melindungi dari kondisi balapan yang tidak disengaja dan pemulihan yang terganggu; catatan tersebut bukanlah atestasi terhadap proses lain dengan UID sistem berkas yang sama.

Startup yang gagal memerlukan rencana baru dan bukti natif baru. Runtime yang lebih lama tanpa kontrak pemulihan ini hanya dapat dipulihkan setelah penggantinya menyelesaikan pematian yang benar-benar bersih. Jangan menjanjikan rollback biner lama tanpa syarat setelah crash owner lainnya. Adopsi otomatis atas proses yatim tidak diimplementasikan.

Lihat [persyaratan, transisi pertama, dan pemulihan](./backend-handoff.md).

## Pembaruan runtime lokal {#local-runtime-updates}

`omnitron runtime` menangani verifikasi artefak native. `omnitron runtime update`
menangani transisi yang telah ditinjau atas supervisi lokal, Console, dan stack yang tercatat.

| Perintah | Hasil |
| --- | --- |
| `omnitron runtime verify <directory>` | Memverifikasi file tersegel, tautan, bit eksekusi, dan kompatibilitas host tanpa mengeksekusi kandidat |
| `omnitron runtime update prepare <runtime>` | Menginstal kandidat terverifikasi dan mencatat instalasi saat ini, pilihan stack, infrastruktur, dan rencana pemulihan |
| `omnitron runtime update apply <digest>` | Memeriksa ulang dan menerapkan rencana SHA-256 persis tersebut satu kali |
| `omnitron runtime update status [digest]` | Membaca tanda terima tahan lama secara offline. Menyertakan digest juga memeriksa kandidat yang terinstal. |
| `omnitron runtime update reconcile <digest>` | Menerima kandidat yang sedang melayani yang teramati sepenuhnya tanpa menghentikan, memulai, atau memutar ulang operasi |
| `omnitron runtime update recover <digest>` | Melepaskan admisi yang terputus sebelum pematian, atau memulihkan dan memeriksa instalasi sebelumnya setelah transisi proses |
| `omnitron runtime update reserve <directory>` | Mendaftarkan ruang kerja build sementara di bawah kunci pembersihan lokal sebelum melakukan build |
| `omnitron runtime update discard <directory>` | Melepaskan dan menghapus ruang kerja build sementara yang terdaftar setelah tidak lagi diperlukan |

Atur `OMNITRON_UPDATE_PROGRESS=1` untuk memancarkan event progres yang dipisahkan baris baru pada
stderr selama `omnitron --json runtime update`. Untuk cakupan pengembangan yang tidak berubah
dalam checkout Omnitron yang bersih, `pnpm exec xec update local-auto --status`
memeriksa tanda terima saat ini dan `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`
mempratinjau atau menerapkan commit berikutnya yang memenuhi syarat melalui `local-sync`.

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
mengulangi operasi yang tidak pasti. Jika kandidat sudah melayani status yang
ditinjau, gunakan `pnpm exec xec update local-sync --review <digest> --reconcile`.
Pemulihan menggunakan `pnpm exec xec update local-sync --review <digest> --rollback`.
Direktori cache harus bersifat privat untuk pengguna saat ini. Xec menggunakan kembali runtime
terverifikasi untuk commit dan produsen Node native yang sama; checkout yang berubah memerlukan
persiapan baru. Dalam checkout pengembangan, Xec juga menemukan build rilis lokal yang selesai
untuk commit, platform, arsitektur, dan versi Node yang persis sama tersebut.
Byte diverifikasi secara lokal sebelum digunakan, tanpa build lain, salinan arsip, atau
permintaan CI. Artefak terpilih yang tidak valid akan gagal verifikasi alih-alih secara diam-diam
beralih kembali ke build yang berbeda. Persiapan tidak mengaktifkan runtime.

**Mulai Omnitron 0.4.13:** persiapan host mempertahankan bukti sistem file lokal proses
dari targetnya yang terverifikasi. Penggunaan kembali memeriksa identitas, izin,
kepemilikan, dan waktu perubahan setiap entri tanpa membaca ulang konten yang sama. File,
tautan, atau manifes yang berubah akan membatalkan bukti tersebut; memulihkan byte lama tidak dapat menghidupkannya kembali.
Proses baru atau salinan yang berbeda akan memverifikasi secara independen. Jalur yang diserialisasi dan
SHA-256 tidak pernah mengizinkan melewati verifikasi.

Pemaketan menyalin hingga empat paket independen secara bersamaan. Instalasi melakukan flush
hingga 16 file reguler secara bersamaan, kemudian direktori setelah turunannya. Setiap
fase menunggu I/O yang diterima sebelum mengembalikan kegagalan, dan instalasi
dipublikasikan hanya setelah verifikasi dan ketahanan berhasil. Batasan ini mengurangi
pekerjaan serial tanpa mengubah admisi cadangan, status aktif, atau rollback.

Dalam build repositori Omnitron yang mengandung `1ffcb13c`, `local-stage` mengembalikan
tanda terima instalasi segera setelah runtime tersegel diinstal. `local-sync`
mengembalikan rencana yang disiapkan untuk ditinjau. Proses terpisah mengambil kembali direktori
build sementara. Pertahankan `OMNITRON_DEV_CACHE` yang sama saat memeriksa pembersihan.

Jalankan `pnpm exec xec update local-cleanup --status` untuk melihat setiap ruang kerja
yang terdaftar, upaya penghapusan terakhirnya, dan setiap error. Setelah gangguan, jalankan
`pnpm exec xec update local-cleanup` untuk melanjutkan. Worker memeriksa identitas direktori
dan kunci build sebelum penghapusan. Runtime yang terinstal dan tanda terima pembaruan
tetap tersedia selama pembersihan berlangsung.

Persiapan bersifat hanya-baca terhadap pekerjaan yang sedang berjalan. Rencananya menyebutkan secara tepat
upaya cadangan milik lokal yang dapat dibatalkan saat menerapkan pembaruan. Pemulihan,
hasil yang tidak diketahui, dan operasi tanpa kepemilikan lokal yang terkonfirmasi tetap memblokir
admisi; hal tersebut tidak pernah diperlakukan sebagai pembatalan yang berhasil.

Kesehatan aplikasi yang disiapkan tetap menjadi batas minimum penerimaan hingga verifikasi
akhir. Pada `apply`, kesehatan yang lebih buruk ditolak sebelum admisi atau perubahan
proses; rencana yang telah ditinjau tidak diganti dengan garis dasar yang lebih lemah. Peningkatan
saja tetap mempertahankan digest. Perubahan lain, termasuk generasi aplikasi,
konfigurasi, peran, dan infrastruktur, masih memerlukan pemeriksaan yang ada.
Ini tidak membuat rotasi worker kompatibel dengan rencana sebelumnya. Lihat
[batasan implementasi dan aktivasi](./backend-handoff.md#choose-the-update-mechanism).

Snapshot mulai ulang privat mempertahankan digest integritas penuhnya. Membandingkan
niat mulai ulangnya hanya mengecualikan stempel waktu `loadedAt` proyek, sehingga memuat ulang definisi
yang identik tidak membatalkan rencana. Konfigurasi, urutan peluncuran, lingkungan,
pilihan rilis, dan identitas pemilik/inventaris tetap terikat.

Penerimaan akhir mengamati peran, aplikasi, kesehatan, pantauan sumber, definisi peluncuran
yang dipertahankan, Console, dan kontainer native dalam satu tenggat waktu 15 menit.
Pengamatan startup atau kesiapan yang secara eksplisit tertunda dapat diselesaikan dalam anggaran
waktu tersebut. Niat yang berubah atau kepemilikan asing langsung ditolak. Pembacaan yang hilang atau
pengamatan yang kedaluwarsa mencatat `recovery-required` tanpa secara otomatis menghentikan kandidat
yang mungkin sehat. Periksa tanda terima dan rekonsiliasi status penyajian yang lengkap,
atau minta pemulihan; tidak satu pun operasi yang mengulangi start yang tidak pasti.

CLI yang dibangun dengan `af43c7e3` melaporkan anggaran waktu yang kedaluwarsa di `details.timeoutMs`.
Ketika suatu subsistem memberikan pengamatan yang tertunda, `details.lastObservation`
mengidentifikasi tahapannya, alasannya, dan PID apa pun yang dilaporkan. Alasan yang sama muncul di
`receipt.error` saat Anda memeriksa pembaruan secara offline. Pengamatan `console`
dapat mengidentifikasi publikasi Console yang tertunda. Pengamatan `applications` dapat
menyebutkan aplikasi yang menunggu generasi proses baru.

Menerapkan digest yang ditinjau pertama-tama mencatat `draining`. Dalam build yang mengandung
`d52ccdde`, rencana dengan `consolePublication` mengalokasikan kontainer nginx baru
saat Console dan aplikasi saat ini sedang melayani. ID native, port, konfigurasi, dan
build yang dipasang harus sesuai dengan rencana. Tanda terima mencatat kapan
alokasi dimulai dan selesai di `consoleAllocation.target`. Setelah Console lama
melepaskan alamatnya, pengontrol memulai kontainer yang sama tersebut dan membaca
stempel build-nya melalui HTTP. Balasan Docker yang hilang direkonsiliasi terhadap ID yang tercatat.

Pada instans macOS yang menjalankan `d52ccdde`, launchd dapat selesai menghentikan layanan
sementara kontainer nginx aslinya masih memiliki nama dan port Console. Dalam
kasus tersebut, pembaruan melaporkan `The canonical Console belongs to another
allocation` dan menahan startup aplikasi. Error yang sama dapat memblokir pemulihan
pada build ini. Periksa ID asli di `plan.consolePublication.containerId`,
tanda terima alokasi, dan build yang disajikan melalui HTTP sebelum menjadwalkan
pemulihan yang dibantu operator. Pertahankan kontainer yang ada beserta konfigurasinya
hingga identitas yang melayani telah ditetapkan.

Koordinator yang dibangun dengan `d1068168` memverifikasi kontainer mana yang memegang
nama publik setelah pematian tersupervisi. Koordinator melepaskan pendahulu yang ditinjau
berdasarkan ID Docker lengkapnya sebelum memulai pengontrol yang dipilih. Jika Docker kehilangan
balasan, pemulihan mengamati ID tersebut menggunakan tanda terima penghentian yang sama.
Kontainer yang berbeda pada nama publik akan memblokir operasi. Memeriksa ulang alokasi
yang siap tetap mempertahankan waktu pertama kali ia menjadi siap.

Saat admisi, pengontrol menjeda cadangan baru dan dapat membatalkan upaya yang belum selesai
yang tercantum dalam rencana. Upaya yang sudah selesai diamati tanpa
memutarnya ulang. Pengontrol
kemudian memerlukan sertifikat pemulihan baru dan niat mulai ulang yang tidak berubah
sebelum menghentikan proses apa pun. Upaya cadangan baru atau revisi aktif yang berubah
memerlukan tinjauan baru. Pengontrol yang melayani mengiklankan
`runtimeRestartAdmissionProtocol: 1` untuk kontrak admisi ini.

Jeda tersebut bertahan melewati penggantian backend: pengontrol baru membaca tanda terima
pembaruan native yang sama sebelum memulihkan jadwal dan mengizinkan efek cadangan. Jadwal yang tersimpan
dilanjutkan setelah `accepted`, `rolled-back`, atau `aborted` disimpan secara persisten, meskipun
respons CLI hilang. Selama ditahan, satu pengamat tercakup memeriksa ulang
tanda terima setelah satu detik. Ia tidak pernah menghapus klaim cadangan yang tidak diketahui atau menulis ulang
jadwal operator. `omnitron backup schedules` melaporkan jeda tersebut; kolom JSON
`admission` menyertakan digest/fase pembaruan atau alasan `unconfirmed` jika
bukti hilang atau tidak valid.

Jika admisi gagal sebelum pematian, pembaruan melepaskan jedanya sendiri dan mencatat
`aborted`; aplikasi berlanjut tanpa mulai ulang rollback. Konfirmasi pelepasan yang hilang
meninggalkan `draining` dalam tanda terima. Memulihkan fase tersebut hanya
melepaskan admisi rencana yang sama, tanpa menghentikan atau memulihkan aplikasi.
`omnitron backend status` terus melaporkan semua aktivitas dan pemblokir pemulihan.

Backend rollback juga harus mendukung boot stack yang telah ditinjau, kecuali setiap stack
sudah memiliki tinjauan pelestarian infrastruktur tersimpan yang persis sama. Menginstal kandidat
baru tidak menambahkan kemampuan ini ke runtime sebelumnya. Untuk instalasi yang lebih
lama, periksa terlebih dahulu transisi khusus backend dengan
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Setelah transisi tersebut ditinjau dan diaktifkan, siapkan `local-sync` kembali.
Langkah khusus backend mempertahankan pemilik dan aplikasi; rencana lokal berikutnya
mencakup mulai ulangnya dan mempertahankan backend yang telah ditingkatkan untuk rollback pemilik.
Lihat [serah terima backend](./backend-handoff.md) untuk cakupan dan kontrak pemulihannya.

Pemverifikasi terprogram mengimpor `verifyRuntimeArtifact`, `inspectRuntimeArtifact`,
`sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest`, atau
`runtimeDigestRecord` dari `@omnitron-dev/omnitron/runtime-artifact`.
`inspectRuntimeArtifact` mengembalikan pemeriksaan `assertUnchanged()` untuk snapshot
sistem file yang terverifikasi (`RuntimeArtifact`). Snapshot yang berubah membatalkan
bukti tersebut; hal ini bukan otorisasi tahan lama untuk mengeksekusi atau mengaktifkan.

## Lacak deployment {#trace-a-deployment}

Buka **Projects → Deployments** dan pilih stack target. Cocokkan ID rilis dan penerima dengan operasi yang sedang Anda ikuti. Transfer yang selesai hanya mengonfirmasi pengiriman. Periksa peluncuran dan kesehatan setiap generasi sebelum menutup jendela.

| Tahap | Perintah dan bukti |
| --- | --- |
| Build | `omnitron release plan-build <project> <stack>` menulis definisi Pipeline untuk penerbit yang dipilih serta commit proyek dan framework yang disematkan. Tinjau file keluarannya sebelum menyimpan. |
| Inspeksi | `omnitron pipeline show <id>` membaca definisi yang tersimpan, termasuk nilai environment. Jaga kerahasiaan keluarannya. Gunakan `omnitron pipeline status <runId>` untuk suatu eksekusi. |
| Verifikasi salinan pemulihan | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` memverifikasi salinan PostgreSQL dan MinIO yang dihentikan pada node terdaftar. |
| Uji coba migrasi | `omnitron stack prepare-rehearsal <project> <stack> <release>` menggunakan eksekusi verifikasi fisik. Kemudian `omnitron stack rehearse-migrations <project> <stack> <release>` menjalankan registri aplikasi yang telah ditinjau pada salinan privat tersebut. |
| Uji pengembalian setelah penulisan | `omnitron stack plan-recovery <project> <stack> <release>` menghasilkan definisi yang terikat pada rilis pengembalian, commit probe, dan node QA. Langkah QA-nya menjalankan `omnitron pipeline qualify-recovery` dengan pemverifikasi dan input yang disematkan. |
| Periksa admisi | `omnitron stack check-release <project> <stack> <release>` melaporkan apakah target menerima rilis ini. Tinjau pemblokirnya sebelum menghentikan apa pun. |

### Pulihkan balasan yang hilang {#recover-a-lost-reply}

Pertama, periksa eksekusi awal dengan `omnitron pipeline reconcile <runId>`. Rekonsiliasi membaca tanda terima. Balasan yang hilang saja tidak dapat memberi tahu Anda apakah penerima sudah bertindak.

- Untuk rilis yang dipilih, **konfirmasi generasi yang sedang berjalan** dengan `omnitron stack confirm-start <project> <stack>`. Berikan `--release`, digest `--manifest`, dan `--node-id` asli. Ini memeriksa aplikasi yang berjalan tanpa meluncurkan salinan lain.
- Untuk penghentian penuh, **konfirmasi operasi awal** dengan `omnitron stack confirm-stop <project> <stack>`. Cocokkan `--operation`, `--source-node`, dan `--source-host` dengan penghentian yang telah ditinjau.
- Untuk pembaruan lokal yang terputus, `omnitron runtime update resume-apps <digest> <project> <stack>` mempratinjau aplikasi yang dilewati setelah prasyarat gagal. Verifikasi daftar yang diusulkan sebelum memberikan `--review`.

### Periksa instalasi yang terputus {#inspect-an-interrupted-installation}

Untuk tahap pasif yang terputus, gunakan `omnitron fleet rollout inspect-stage-fence <node>` dengan inspektur yang memenuhi syarat. Perintah administrator Linux yang sesuai adalah `omnitron service inspect-stage-fence`. Simpan hasil observasi serta verifikasi bukti host dan reboot sebelum menggunakan `omnitron fleet rollout recover-stage-fence` atau padanan lokalnya `omnitron service recover-stage-fence`.

`omnitron service recover-installation` meninjau installer yang mati dan lease-nya. Hentikan hanya lease yang telah ditinjau pada instance yang terdaftar. Langkah internal `omnitron fleet retain-bundles` termasuk dalam alur kerja terkelola. Simpan tanda terimanya bersama eksekusi tersebut.

## Siklus hidup daemon {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Menjalankan daemon di latar belakang. Mendeteksi `omnitron.config.ts` secara otomatis di direktori kerja saat ini atau direktori induk mana pun.

| Opsi                         | Efek                                                                    |
| ---------------------------- | ----------------------------------------------------------------------- |
| `-c, --config <path>`        | Path eksplisit ke `omnitron.config.ts`                                  |
| `-p, --project <name>`       | Nama proyek awal (default: deteksi otomatis dari CWD)                   |
| `-f, --foreground`           | Jalankan daemon yang terpasang ke terminal atau supervisor              |
| `--no-infra`                 | Lewati penyediaan infrastruktur Docker                                  |
| `--no-watch`                 | Nonaktifkan pemantauan file di seluruh daemon                           |
| `--master`                   | Eksekusi pertama: konfigurasikan sebagai master dalam klaster           |
| `--slave [host:port]`        | Eksekusi pertama: konfigurasikan sebagai slave; alamat master opsional  |
| `--webapp` / `--no-webapp`   | Aktifkan atau nonaktifkan pengaktifan UI konsol otomatis                |

Startup di foreground mengembalikan kontrol ke siklus hidup daemon, bukan ke handler keluar CLI. Proses terus melayani RPC setelah inisialisasi; Titan menangani penghentiannya. Jika daemon sudah berjalan, pemanggilan `up --foreground` lainnya akan melaporkan status tersebut dan langsung kembali tanpa menjalankan controller kedua.

### `omnitron down` {#omnitron-down}

Menghentikan daemon — menghentikan secara bertahap setiap proyek terkelola, stack, dan kontainer infrastruktur yang dimiliki oleh instalasi mandiri ini. Mendukung flag global `--json` dan keluar dengan kode bukan nol jika penghentian gagal atau daemon tidak dapat dijangkau.

### `omnitron release preflight` {#omnitron-release-preflight}

Memeriksa ketersediaan alat build, kapasitas builder yang dikonfigurasi, pekerjaan aktif dan yang sedang antre, serta dukungan untuk publikasi shared-store. Mendukung `--json` untuk gerbang CI atau pipeline.

### `omnitron release builds [project]` {#omnitron-release-builds}

Menampilkan daftar pekerjaan build controller, secara opsional dibatasi pada satu `[project]` terdaftar. Mendukung `--json` untuk klien agen atau CI.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Membaca satu pekerjaan build berdasarkan ID, termasuk gerbang, progres, dan error terakhirnya. Berikan `--follow` untuk mengamati transisi fase hingga pekerjaan selesai; mendukung `--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Membatalkan satu pekerjaan build yang sedang antre atau dieksekusi berdasarkan ID tanpa mengganggu slot yang digunakan oleh proyek lain. Mendukung `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Membaca keputusan admisi deployment untuk stack lokal atau jarak jauh menggunakan metode read-only yang sama dengan dialog deployment Console. Mendukung `--json` dan keluar dengan kode bukan nol jika ditolak.

| Opsi | Efek |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: tinjau mulai ulang aplikasi pada owner yang sama dan kontainer yang dipertahankan |
| `--prepared <digest>` | Periksa ulang sumber pengganti yang sudah disiapkan secara persis |
| `--recovery-release <id>` | Tinjau rilis pengembalian yang memenuhi syarat untuk penulisan pada skema yang telah dimigrasi |
| `--recovery-run <uuid>` | ID eksekusi kualifikasi native untuk rilis pengembalian |
| `--recovery-probe <commit>` | Commit Git lengkap dari probe pemulihan aplikasi yang memenuhi syarat |
| `--first-write` | Periksa aplikasi yang diawasi dan admisi penulisan pertama untuk migrasi aditif |
| `--verify-run <uuid>` | Baca ulang salinan fisik tertutup native selama inspeksi penulisan pertama |

### `omnitron ping` {#omnitron-ping}

Menguji apakah daemon merespons pada soketnya. Kode keluar `0` berarti dapat dijangkau; kode bukan nol berarti daemon mati atau tidak dapat dijangkau. Mendukung `--json`.

### `omnitron kill` {#omnitron-kill}

Menghentikan paksa proses daemon lokal ketika `omnitron down` tidak merespons. Tidak melakukan penghentian aplikasi secara bertahap; periksa proses yang masih berjalan dan tanda terima owner setelahnya.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Mendaftarkan proses platform ke sistem operasi. Dalam mode residen, owner menjaga aplikasi tetap berjalan sementara guardian independen mengawasi backend. Dalam mode terkopel, daemon juga memiliki proses aplikasi, sehingga kegagalannya dapat mengganggu aplikasi tersebut. Pengawasan OS dan pengawasan aplikasi memiliki tanggung jawab yang terpisah.

| Perintah | Efek |
| -------- | ---- |
| `omnitron service install` | Daftarkan pengawasan OS; mode residen memerlukan backend dan owner yang sudah dihentikan |
| `omnitron service install --prepare` | Siapkan definisi layanan owner/backend independen tanpa menghentikan proses |
| `omnitron service install --prepare --owner-runtime <sha256>` | Siapkan versi owner terinstal secara terpisah dari guardian/backend yang dipilih |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Akun layanan Linux khusus memublikasikan catatan pengawasannya yang telah diperiksa dan mempertahankan pendahulunya. |
| `omnitron service system-pair <action>` | Administrator host meninjau, menginstal, atau menjalankan pasangan systemd khusus. Instalasi dan pengaktifan memerlukan tinjauan yang tepat. |
| `omnitron service uninstall` | Hentikan daemon yang diawasi dan hapus layanan |
| `omnitron service status` | Apakah OS sedang mengawasi, dan apa yang dilaporkannya |

Persiapan secara default mengarahkan kedua peran ke runtime tersegel yang dipilih. `--owner-runtime` memilih owner lain yang sudah terinstal dan terverifikasi berdasarkan SHA-256 lengkapnya. Eksekutabel native dan kapabilitas yang dideklarasikannya harus memenuhi persyaratan backend yang dipilih. Lakukan instalasi dengan hash owner yang sama, hash backend yang dipilih, dan cakupan layanan setelah penghentian yang telah ditinjau. Ulangi `service install --prepare` saat berhenti untuk meninjau peran terinstal yang berbeda. Rencana yang disimpan harus tetap menjadi milik instance, direktori eksekusi, cakupan, dan layanan native yang sama; environment privatnya yang telah divalidasi dipertahankan secara persis, termasuk rahasia yang tidak ada di shell saat ini. Catatan tersimpan yang tidak valid akan menolak persiapan. Instalasi mempertahankan pencocokan peran yang ketat di bawah kunci operasi runtime serta memerlukan proses yang dihentikan dan layanan native yang tenang; ketiadaan PID saja tidak cukup. Perintah ini tidak menghentikan layanan, memilih fallback, atau memutakhirkan kapabilitas owner lama secara otomatis. Pembaruan khusus backend menggunakan `backend upgrade` dan mempertahankan owner saat ini.

| Platform | Cakupan (`--scope user\|system`) | Apa yang ditulis |
| -------- | -------------------------------- | ---------------- |
| macOS | `user` (default untuk master) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` dalam mode residen) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` dalam mode residen) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` dalam mode residen) |
| Linux | `system` (default untuk slave) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` dalam mode residen) |

**Restart hanya terjadi saat crash**, sehingga `up` dan `down` tetap memiliki arti yang sama. Perintah `omnitron down` yang berjalan mulus keluar dengan kode 0 dan tetap mati; crash atau `SIGKILL` keluar secara tidak normal dan dijalankan kembali (`KeepAlive={SuccessfulExit:false}` pada launchd, `Restart=on-failure` pada systemd). Menginstal layanan tidak menghilangkan fungsi `down` dari Anda.

Dalam mode terkopel, supervisor menjalankan `daemon-entry.js` yang sama dengan yang di-fork oleh `omnitron up` — satu jalur kode daemon dengan dua peluncur — dan titik masuk tersebut memegang penjaga PID single-instance, sehingga keduanya tidak akan pernah bisa melakukan bind secara bersamaan.

## SDK Pengembangan {#development-sdk}

Mulai dari Omnitron 0.4.9, memulai atau memulai ulang aplikasi sumber akan menyegarkan
konteks esbuild yang ada sebelum peluncuran. Instalasi paket yang diperbaiki akan
diselesaikan ulang meskipun file sumber aplikasi tidak berubah. CLI dan RPC
hanya melaporkan keberhasilan untuk aplikasi yang terkonfirmasi online; periksa peluncuran
yang gagal atau sedang berlangsung sebelum mencoba lagi.

| Perintah | Hasil |
| --- | --- |
| `omnitron sdk init` | Menyiapkan hook pnpm workspace konsumen dan lockfile distribusi |
| `omnitron sdk dev [checkout]` | Memilih SDK lokal dan memantaunya; `--stack <name>` mengaktifkan penyegaran aplikasi lokal yang dipantau; `--reuse-only <digest>` menggunakan kembali build yang terverifikasi tanpa membangun ulang |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Membangun SDK, memulai working tree lokal yang berhenti pada infrastruktur yang telah ditinjau, dan melanjutkan pemantauan. Tambahkan `--no-watch` untuk satu kali eksekusi. |
| `omnitron sdk status [--stack <name>]` | Memverifikasi impor dan menampilkan sumber aktif. Untuk sebuah stack, membandingkan keluaran SDK dan generasi pemilik saat ini dengan tanda terima penyegaran yang tercatat. Mendukung `--json` global. |
| `omnitron sdk prepare [checkout] --check` | Memeriksa apakah pilihan pengembangan berikutnya memerlukan snapshot pemulihan. Hilangkan `--check` untuk menyimpannya saat konsumen masih melayani. |
| `omnitron sdk reconcile --stack <name> --check` | Memeriksa peluncuran SDK yang tercatat terhadap pemiliknya. Hilangkan `--check` untuk mengonfirmasi peluncuran yang telah diakui. |
| `omnitron sdk adopt --stack <name> --check` | Dengan konsumen dalam kondisi berhenti, meninjau file saat ini. `--review <digest>` menerima status yang telah ditinjau dan menyimpan percobaan sebelumnya yang tidak pasti dalam riwayat. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Memulihkan atau menyiapkan transisi SDK registri beku yang telah ditinjau dengan artefak rollback eksplisit |
| `omnitron sdk vendored` | Memulihkan arsip SDK yang sudah di-commit dan memverifikasi integritas lockfile, file terinstal, serta paket transitifnya |
| `omnitron sdk recover [--stack <name>]` | Memulihkan byte SDK yang tersimpan dan binding dependensi tanpa membangun ulang atau menginstal |

Setiap perintah menerima `--project-dir <path>`. Pilihan pengembang bersifat lokal pada mesin.
Watcher berjalan di foreground `sdk dev`; menyimpan pilihan tidak akan
membuat watcher latar belakang. Biarkan perintah tersebut tetap berjalan atau lanjutkan kembali setelah keluar.

`recover` memerlukan transisi yang tersimpan dengan kepemilikan file yang terverifikasi dan aplikasi
sumber yang berhenti. Dengan `--stack`, perintah ini juga memeriksa stack lokal yang disebutkan. Perintah ini
menolak menimpa suntingan yang tidak terkait atau keluaran yang kepemilikannya tidak tercatat
sebelum build atau instalasi yang terputus. Pemulihan memulihkan byte dan binding; proses ini
tidak memulai ulang aplikasi maupun menjamin kesiapannya. Periksa `sdk status`
dan status stack yang telah ditinjau sebelum melanjutkan pekerjaan.

Mulai dari Omnitron 0.4.9, `sdk status` juga memverifikasi input build Turbo saat ini,
produsen Node native, dan digest keluaran. Perintah ini hanya melaporkan build terkini
jika semuanya cocok dengan checkpoint build yang tersimpan. Sumber atau dependensi yang berubah, build
yang tidak lengkap, atau checkpoint yang lebih lama memerlukan `sdk dev` untuk membangun ulang; pemeriksaan
tidak pernah menginstal, membangun, atau memulai ulang aplikasi.

Pemantauan SDK menggunakan Xec Loader untuk observasi sistem file. Mulai dari Omnitron 0.4.9, direktori dan file bersama yang dipantau mengikuti grafik tugas Turbo; input Turbo menentukan apakah suatu perubahan memerlukan build. Deklarasikan input build di Turbo, termasuk generator dan konfigurasi bersama. Root pantauan yang tidak didukung atau tidak terbatas akan menghasilkan galat eksplisit. Penyimpanan atomik terdeteksi, perubahan digabungkan, dan suntingan yang dilakukan selama build diproses setelahnya. Keluaran yang dihasilkan dan dependensi yang terinstal tidak memicu perulangan build ulang. Pembatalan akan menutup watcher dan menunggu build yang aktif selesai sepenuhnya.
Lihat [pengembangan SDK lokal dan deployment registri](./releases.md#local-sdk-development-and-registry-deployments).

## Manajemen proyek {#project-management}

*Proyek* adalah satu repositori dengan banyak stack bernama. Daftarkan repositori
satu kali; konfigurasi subdirektori menyumbangkan stack ke pemilik tersebut. Lihat
[proyek dan stack](./projects.md) untuk komposisi dan konsolidasi yang aman.

| Perintah | Efek |
| ------- | ------ |
| `omnitron project add <name> <path>` | Mendaftarkan repositori satu kali |
| `omnitron project configuration list <project>` | Menampilkan daftar sumber konfigurasi yang dimiliki |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Mengimpor setiap stack sumber; `--registration` opsional mempertahankan namespace yang lebih lama |
| `omnitron project configuration detach <project> <name>` | Memulihkan sumber yang diimpor sebagai registrasi mandiri tanpa memulai ulang aplikasi |
| `omnitron project topology` (proyek opsional, `--stack <name>`) | Dependensi yang dikonfigurasi dan peringatan cakupan; mendukung `--json` global |
| `omnitron project list` (alias `proj list`) | Menampilkan daftar proyek yang terdaftar |
| `omnitron project remove <name>` | Menghapus pendaftaran (tidak menghapus file) |
| `omnitron project scan` | Memindai bootstrap aplikasi dan melaporkan kebutuhan infrastrukturnya |

Alias: `omnitron proj` berfungsi sama dengan `omnitron project`.

## Manajemen stack {#stack-management}

*Stack* adalah lingkungan bernama dalam sebuah proyek (nilai yang umum: `dev`, `staging`, `prod`). Stack membatasi cakupan deployment dan infrastruktur ke subset aplikasi proyek.

| Perintah | Efek |
| ------- | ------ |
| `omnitron stack list [-p project]` (alias `stacks list`) | Semua stack di seluruh proyek (filter dengan `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Buat stack baru (`-t, --type local\|remote\|cluster`, default `local`; `-a, --apps` nama yang dipisahkan koma atau `all`, default `all`) |
| `omnitron stack delete <project> <stack>` | Hapus sebuah stack |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Status per aplikasi dalam stack (dan opsional menunggu konfirmasi deployment jarak jauh) |
| `omnitron stack progress <project> [stack]` | Observasi transfer jarak jauh terbaru per stack, node, dan aplikasi, termasuk ID operasinya serta ID rilis apa pun |
| `omnitron stack diagnose <project> <stack>` | Pemeriksaan prasyarat baca-saja dan perubahan yang direncanakan sebelum mulai |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | Pratinjau atau konfirmasi administrator atas [observasi kontainer yang dipertahankan](#revalidate-local). Membiarkan aplikasi tetap berhenti atau berjalan sesuai kondisi yang ditemukan. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Pratinjau atau konfirmasi administrator untuk [muat ulang Lua gateway lokal](#reload-local-gateway) pada stack working-tree lokal yang sedang berjalan dengan kontainer yang dipertahankan (`--revalidate` memeriksa setelah restart Docker). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Tinjau perubahan gateway lokal setelah proses mulai dingin tanpa menjalankan aplikasi.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Ambil rilis yang hilang dari penyimpanan terkonfigurasi, periksa admisi target, dan siapkan arsip pada stack lokal atau jarak jauh |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Jalankan stack. Rilis eksplisit menjadi pilihan lokal yang persisten. Eksekusi start berikutnya akan menggunakannya kembali. |
| `omnitron stack start <project> <stack> --working-tree` | Jalankan stack lokal yang dihentikan dari sumber terdaftarnya dan hapus pilihan rilisnya. Stack khusus rilis menolak opsi ini. |
| `omnitron stack resume <project> <stack>` | Lanjutkan rilis yang dipertahankan pada node dalam penghentian klaster yang terkonfirmasi. Hasil parsial dan belum terkonfirmasi keluar dengan nilai bukan nol. Periksa setiap node dalam output `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Periksa setiap target dengan `--dry-run`. Defaultnya menghentikan aplikasi dan kontainer, sambil mempertahankan volume. Tambahkan `--keep-infrastructure` untuk menghentikan aplikasi sambil mempertahankan kontainer dan kepemilikan. Gunakan mode dan digest yang sama untuk eksekusi. |
| `omnitron stack runtime <project> <stack>` | Tampilkan detail runtime (kontainer, port) |

Penghentian pemeliharaan khusus aplikasi juga menonaktifkan kelanjutan aplikasi otomatis dan mempertahankan rilis yang dipilih. Restart backend atau owner tidak menjalankannya lagi; gunakan `stack start` secara eksplisit. Kedua mode penghentian berbagi izin, peninjauan, pembatas eksekusi, dan tanda terima per node yang sama. Node jarak jauh lawas yang tidak dapat mengonfirmasi retensi akan memblokir persiapan alih-alih menerima fallback yang destruktif. Lihat [penghentian stack terkonfirmasi](./projects.md#confirmed-stack-stops).

### Setelah restart Docker lokal {#revalidate-local}

Jika kontainer yang sama kembali sehat tetapi generasi yang diamatinya berubah, administrator dapat meninjau bukti pada backend yang sedang berjalan. Ini memerlukan stack lokal terdaftar yang memiliki infrastrukturnya sendiri, alokasi yang dipertahankan, dan persetujuan startup preserve yang sudah ada.

```bash
omnitron --json stack revalidate sample dev
```

Bandingkan proyek, stack, ID kontainer, dan perubahan pada pratinjau. Periksa `data.launch` sebelum memutuskan apakah akan mengonfirmasi.

| Apa yang berubah? | `data.launch` | Efek konfirmasi |
| --- | --- | --- |
| Persetujuan masih cocok | `unchanged` | Persetujuan peluncuran tersimpan tetap berlaku saat ini. |
| Hanya observasi native yang berbeda | `renew` | Omnitron memperbarui persetujuan menggunakan observasi tersebut. |
| Peluncuran sebelumnya tidak dapat direproduksi dari bukti baru | `separate-review-required` | Pemantauan menerima observasi baru. Peluncuran tersimpan tetap tidak berubah. |

Jika startup memerlukan peninjauannya sendiri, periksa dengan
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Untuk mengonfirmasi, teruskan `data.digest` yang persis sama ke
`omnitron stack revalidate sample dev --review <digest>`. Perintah ini memeriksa
kontainer lagi. Kontainer pengganti atau perubahan owner, konfigurasi,
maupun pengikatan ingress akan memblokir konfirmasi. Kedua langkah tersebut tidak menjalankan aplikasi,
melakukan provisi kontainer, memilih rilis, maupun menjalankan migrasi.

### Muat ulang modul Lua gateway lokal {#reload-local-gateway}

Pada stack working-tree lokal yang sedang berjalan, dimiliki secara independen, dan memiliki kontainer gateway yang dipertahankan, administrator dapat meninjau dan memuat ulang satu file `lua/*.lua` yang sudah ada (mode `0644`) yang berubah di antara dua commit Git 40-karakter yang berbeda tanpa menghentikan aplikasi atau mengganti kontainer.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

Pratinjau membaca kedua commit dari objek Git lokal, memverifikasi bahwa HEAD, indeks Git, dan file terpasang langsung cocok dengan `--to`, memvalidasi empat mount gateway baca-saja (`nginx.conf`, `docker-entrypoint.sh`, `maintenance.html`, `lua`), lalu mengembalikan `operation: "reload"` (atau `"adopt"` ketika muat ulang yang sebelumnya terkonfirmasi hanya menunggu rekonsiliasi monitor) bersama `digest` SHA-256 64-karakter. Konfirmasikan dengan `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Muat ulang menguji konfigurasi OpenResty, mencatat tanda terima niat privat di bawah
`~/.omnitron/gateway-reloads/<container-id>/checkout.json`, mengirimkan satu sinyal `HUP`,
menunggu worker pengganti di bawah master yang sama, dan memperbarui persetujuan mulai tersimpan
hanya jika `launch` bernilai `renew`. Jika pengakuan RPC hilang saat konfirmasi,
CLI keluar dengan nilai bukan nol disertai `outcome: "unknown"` dan tidak
mencoba ulang secara otomatis; periksa stack dan tinjau ulang pratinjau sebelum mengambil tindakan lain.

Untuk stack lokal yang dinonaktifkan, gunakan `--retained-stop <uuid>` dengan UUID penghentian yang masih berlaku dan telah selesai menggunakan `--keep-infrastructure`. Jangan sertakan `--revalidate`. Periksa ID dan waktu mulai semua kontainer yang dipertahankan serta hash Lua. Untuk mengonfirmasi, tambahkan `--review <digest>` dengan commit dan UUID penghentian yang sama. Aplikasi tetap berhenti. Tanda terima gateway tidak mengizinkan migrasi SDK atau basis data.

### Restart dengan infrastruktur yang dipertahankan {#restart-with-preserved-infrastructure}

Untuk rilis yang dipertahankan, periksa startup preservasi sebelum eksekusi:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Setelah penghentian yang ditinjau, gunakan digest yang dikembalikan untuk eksekusi start yang persis sama tersebut:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Startup preservasi memeriksa ulang admisi rilis dan bukti infrastruktur native.
Langkah ini melewati provisi, penyiapan, migrasi, unggahan statis, dan provisi
lingkungan; ketidakcocokan akan menolak eksekusi start. Perubahan runtime atau jalur terinstal
dapat membatalkan digest sebelumnya, sehingga memerlukan peninjauan ulang.

`stack stop --keep-infrastructure` memilih kebijakan preservasi secara persisten. Eksekusi start
biasa atau autostart tidak dapat menggantikannya secara diam-diam dengan rekonsiliasi.
`--infrastructure reconcile` secara eksplisit merupakan operasi provisi, penyiapan, dan migrasi
yang ditinjau secara terpisah. Lihat [kepemilikan infrastruktur](./infrastructure.md#infrastructure-ownership)
untuk batas tanggung jawabnya.

Sebelum eksekusi start pertama atau setelah mengubah lingkungan:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Laporan yang sama muncul di bawah **Stacks → Diagnose** pada Console. JSON menyertakan
`checkedAt`, `durationMs`, `status`, `checks` terstruktur, dan cakupan `deferred`
eksplisit. Kode keluar `0` berarti pemeriksaan prasyarat lulus, kemungkinan disertai
pembuatan/unduhan yang direncanakan; `1` berarti pemblokir ditemukan; `2` berarti bukti tidak lengkap
atau permintaan gagal. Pemeriksaan prasyarat yang berhasil tidak menjamin migrasi
basis data atau startup aplikasi. Tidak ada provisi atau migrasi yang dilakukan.

Pemeriksaan Docker lokal mencakup kepemilikan kontainer yang dideklarasikan, perubahan spesifikasi,
kesehatan, ketersediaan image dan named volume, bind mount, serta konflik port host.
Pemeriksaan host target jarak jauh tetap dinyatakan tidak lengkap secara eksplisit; `infra inspect` dan
`node check` menyediakan bukti pelengkap. Konfigurasi proyek adalah konfigurasi yang dimuat
oleh daemon; muat ulang setelah menyunting file konfigurasi proyek.

### Pindahkan stack yang dihentikan ke node yang telah ditinjau {#move-a-stopped-stack}

| Perintah | Apa yang ditetapkan |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Tangkap deklarasi deployment portabel pada mesin build yang terkualifikasi. |
| `omnitron stack review-host-bindings <project> <stack>` | Baca konfigurasi host publik dan digest unit untuk rilis serta penerima. |
| `omnitron host-config attest <profile>` dan `omnitron host-config receive <ticket>` | Atestasi konfigurasi privat terinstal dan otorisasi instalasi pasif berumur pendek pada penerima Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Pasang konfigurasi host yang telah ditinjau menggunakan tiket penerima. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Periksa subalamat mainnet Monero yang diterbitkan terhadap dompet menggunakan sidik jari bergaram yang dibaca dari input standar. |
| `omnitron stack select-placement <project> <stack> [--from-node <id>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Tinjau rilis dan penerima dari stack yang dihentikan. Meneruskan digest yang dikembalikan ke `--review` mencatat penempatan tersebut (konfirmasikan peluncuran dengan `stack confirm-start --journal-run <ids...>`). |

Keputusan penempatan menentukan tujuan. Verifikasi kesehatan runtime dan data aplikasi setelah peluncuran. [Siklus hidup rilis](./releases.md)

## Siklus hidup aplikasi {#app-lifecycle}

`omnitron watch` mengontrol observasi sumber untuk satu aplikasi. Gunakan `omnitron watch status <app>` untuk memeriksa pendaftarannya, `omnitron watch suspend <app>` untuk menahannya sementara proses berjalan, dan `omnitron watch resume <app> <receipt>` untuk memulihkan pendaftaran tersebut guna perubahan mendatang.

Perintah-perintah ini menerima argumen `[app]`. Tanpa app, perintah tersebut
beroperasi pada **semua** aplikasi terkelola.

`start`, `stop`, dan `restart` hanya menghasilkan output teks dan menolak `--json` serta
`OMNITRON_OUTPUT=json` sebelum memulai tindakan. Gunakan `omnitron list --json`
untuk observasi terstruktur atas status aplikasi yang dihasilkan.

| Perintah | Efek |
| ------- | ------ |
| `omnitron start [app]` | Jalankan aplikasi bernama melalui daemon yang berjalan. Start menyeluruh di seluruh fleet juga dapat menjalankan daemon yang berhenti. |
| `omnitron stop [app] [-f]` | Hentikan aplikasi yang dipilih. Teruskan `--force` untuk meminta penghentian paksa. |
| `omnitron restart [app]` | Hentikan + jalankan |
| `omnitron reload [app]` | Muat ulang aplikasi tersupervisi bernama satu child pada satu waktu. Aplikasi klasik melakukan restart. Perintah massal saat ini memanggil restart penuh. |

Gunakan nama aplikasi lengkap seperti `omnitron start project/test/api` atau `omnitron stop project/test/api` untuk membatasi permintaan pada satu grup proses. Aplikasi yang sudah ada menggunakan definisi peluncuran terdaftarnya, termasuk setelah muat ulang proyek. Nama pendek yang dimiliki bersama oleh dua stack mengharuskan operator memilih nama lengkapnya. Ketika handle terdaftar tidak ada, start dan restart menerima deklarasi dari proyek dan stack yang cocok. Jika start bernama tidak dapat menjangkau daemon, perintah keluar dengan galat. Menjalankan daemon dengan `omnitron up` juga dapat menjalankan stack terkonfigurasinya. Gunakan `omnitron stop all` untuk menyasar setiap aplikasi terkelola. Operasi-operasi ini memerlukan daemon yang responsif. Selalu konfirmasikan status aplikasi yang diamati dengan `omnitron list --json` setelah pesan daemon tidak tersedia atau koneksi terputus alih-alih mencoba ulang secara membabi buta. Gunakan `omnitron down` untuk mematikan daemon secara eksplisit.

`stop` bernama mengontrol grup proses saat ini; perintah ini **tidak** menyimpan
pengecualian aplikasi secara persisten dalam stack yang diaktifkan. Start stack berikutnya atau pemulihan boot
dapat menjalankan aplikasi tersebut lagi. Jangan gunakan tanda terima penghentian yang berhasil sebagai
jaminan bahwa port atau identitas beban kerja tetap tersedia bagi penggantinya.
`stack stop` mencatat niat persisten untuk **seluruh stack**; ini bukan pengganti
untuk mengecualikan satu aplikasi sementara aplikasi sejenis lainnya tetap aktif.
[Kontrak owner tercakup](./backend-handoff.md#owner-compatibility) menyediakan
pembatas tingkat bawah, tetapi siklus hidup per-aplikasi publik belum mengekspos
jaminan tersebut.

## Informasi {#information}

| Perintah | Efek |
| -------- | ---- |
| `omnitron list` (alias `ls`) | Satu baris per aplikasi, lalu satu per proses topologi |
| `omnitron status` | Ringkasan seluruh daemon (aplikasi, uptime, leader, infra) |
| `omnitron config [--json]` | Cetak konfigurasi ekosistem yang telah diselesaikan |
| `omnitron init [--force]` | Tulis starter di direktori saat ini. Menimpa konfigurasi yang sudah ada memerlukan konfirmasi atau `--force` secara eksplisit. |
| `omnitron init --existing --check` | Pratinjau deklarasi framework dan konfigurasi untuk paket atau workspace yang sudah ada. |
| `omnitron init --existing` | Tulis konfigurasi aplikasi dan stack kosong untuk pendaftaran. |

Membatalkan prompt penimpaan dengan Ctrl+C mempertahankan konfigurasi yang ada dan keluar dengan status `130`. Penggantian noninteraktif memerlukan `--force`. Mulai Omnitron 0.4.15, `--automation`, `--database`, dan `--service` memilih kapabilitas independen untuk [starter proyek](./projects.md#choose-a-project) baru. Untuk workspace yang sudah ada, ikuti [panduan pendaftaran](./projects.md#bring-an-existing-project).

**Membaca baris anak dari `omnitron list`.** Setiap baris yang menjorok ke dalam adalah
satu entri dari topologi proses aplikasi, dan dua kolomnya menyampaikan
sesuatu yang tidak dapat dijelaskan oleh satu angka saja.

Entri pool — yang mendeklarasikan `instances > 1` — menjalankan beberapa
proses dan baris tersebut mencetak salah satu PID-nya, sehingga baris itu
juga mencetak jumlah worker aktifnya: `transform (worker) ×2`. Ketika jumlah
tersebut menyimpang dari apa yang dideklarasikan topologi, nilainya ditampilkan
sebagai `×1/2` berwarna kuning; `doctor` melaporkan penyimpangan yang sama sebagai temuan.

`RST` menampilkan `-`, bukan `0`, ketika tidak ada yang menghitung restart baris tersebut.
Supervisor menyimpan jumlah restart per anak, dan sebuah pool bukanlah
anak supervisor, sehingga untuk baris pool jawaban yang jujur adalah bahwa
nilainya tidak dilacak. `0` akan membuat "tidak pernah di-restart" dan "tidak dihitung"
terlihat identik.

`UPTIME` adalah uptime dari proses yang PID-nya dicetak pada baris tersebut —
bukan uptime aplikasinya. Anak yang di-restart satu jam yang lalu di bawah aplikasi
yang sudah berjalan selama seminggu akan terbaca satu jam.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Perintah ini menggunakan kolektor terbatas yang sama dengan Console **System**. Node bernama dikueri melalui mesh terautentikasi. JSON menyertakan target, waktu pengumpulan, kelengkapan, dan snapshot lengkap. Periksa `snapshot.unanswered` untuk kegagalan per kolektor. Kode keluar 1 menandakan pembacaan tidak tersedia, usang, atau parsial, atau jam host terlalu jauh di depan. JSON tetap berisi setiap pengukuran yang berhasil.

Memulai stack juga mengekspos hasilnya dalam JSON. `outcome: "confirmed"` memerlukan stack yang sedang berjalan, setiap aplikasi yang dilaporkan berstatus online, dan tidak ada infrastruktur atau node yang hilang. Balasan parsial menyertakan resource yang terdampak dan menetapkan kode keluar 1. Timeout transport meninggalkan hasil dalam status belum terkonfirmasi. Periksa riwayat stack dan deployment sebelum mengulangi permintaan.

## Pemantauan {#monitoring}

Mode residen menggunakan layanan owner dan backend guardian yang independen. Lihat [penggantian backend](./backend-handoff.md#independent-os-supervision) untuk persiapan, pemulihan crash, cakupan sistem, dan batasan kegagalan owner.

### `omnitron logs [app]` {#omnitron-logs-app}

Memantau log secara langsung. Kosongkan `[app]` untuk membaca log daemon itu sendiri.

| Opsi | Efek |
| ---- | ---- |
| `-f, --follow` | Alirkan entri baru |
| `-n, --lines <N>` | Tampilkan N entri terakhir (default `50`) |
| `-l, --level <lvl>` | Tingkat keparahan minimum untuk `trace`, `debug`, `info`, `warn`, `error`, atau `fatal`. Gunakan `unknown` atau level yang didefinisikan aplikasi untuk pencocokan persis. |
| `-g, --grep <pattern>` | Filter berdasarkan regex pesan |
| `--file` | Baca dari file log (fallback otomatis saat daemon offline) |
| `--node <name-or-id>` | Baca catatan yang direplikasi dari satu node jarak jauh terdaftar; tidak pernah melakukan fallback ke file lokal |

Gunakan handle aplikasi lengkap untuk diagnostik produksi:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` menyelesaikan nama node atau awalan ID unik melalui registry dan
menggunakan kontrak `OmnitronLogs.streamLogs` yang sama seperti Console. `--node`
dan `--file` saling eksklusif. Kosongkan `--node` untuk mesin lokal. Output JSON
mencatat sumber dan node; hasil kosong tidak memastikan bahwa tidak ada permintaan yang terjadi.

### `omnitron monit` {#omnitron-monit}

Dasbor terminal interaktif yang menampilkan status per proses secara langsung, CPU,
memori RSS, dan jumlah restart. Tekan `q` untuk keluar; menolak `--json`.

### `omnitron health [app]` {#omnitron-health-app}

Laporan kesehatan gabungan daemon dan aplikasi dari indikator `titan-health`.
Kosongkan `[app]` untuk ringkasan daemon lengkap; mendukung `--json` dan keluar
dengan kode bukan nol ketika status keseluruhan mengalami degradasi atau tidak sehat.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Snapshot dari CPU saat ini, memori, latensi, penghitung RPC, dan konfirmasi
penyimpanan metrik (`storage.status`). Mendukung `--json`.

| Opsi | Efek |
| ---- | ---- |
| `--local-postgres-waits` | Periksa agregat wait dan penghitung tabel menggunakan profil PostgreSQL control-plane lokal |

### `omnitron telemetry reset` {#telemetry-reset}

Administrator dapat menghapus metrik dan log operasional secara terpisah melalui CLI atau Console.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Administrator dapat memeriksa ukuran riwayat yang dipilih dengan `--dry-run` (bawaan). `--scope` menerima `metrics`, `logs`, atau `both`. Penghapusan menghilangkan riwayat tersebut secara permanen untuk semua aplikasi dalam basis data PostgreSQL pengontrol, termasuk salinan yang disinkronkan. Catatan audit, berkas, dan basis data jarak jauh tetap utuh. Entri baru dan entri dalam antrean dapat muncul setelahnya.

Konfirmasikan sekali dengan `--review <uuid>` dalam dua menit menggunakan sesi dan cakupan yang sama. Jika respons hilang, periksa tanda terima dengan `--receipt <uuid>` dan cakupan yang sama. Jangan ulangi penghapusan.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Memeriksa kesehatan yang dilaporkan aplikasi, kesiapan yang dideklarasikan, dan
ketersediaan HTTP/TCP. Proses yang hidup atau HTTP 200 tidak dapat mengesampingkan
pemeriksaan aplikasi yang gagal. Tanpa nama aplikasi, menyertakan setiap aplikasi
lokal dan infrastruktur stack yang dideklarasikan.

Gunakan `omnitron --json health-check [app]` untuk laporan terstruktur yang sama.
Baik mode manusia maupun JSON keluar dengan status 1 ketika ada pemeriksaan yang
terdegradasi atau tidak sehat; output JSON mempertahankan masing-masing pemeriksaan beserta alasannya.

### `omnitron discover` {#omnitron-discover}

Memindai kontainer Docker lokal dan host SSH terdaftar melalui
`OmnitronDiscovery.scanAll` untuk memunculkan proses dan kontainer yang dikelola
Omnitron yang belum dilacak di registry. Berguna saat mengadopsi armada yang sudah ada.

## Penskalaan {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Mengubah ukuran satu pool proses yang dideklarasikan dalam aplikasi bootstrap yang
sedang berjalan. Nama proses wajib diisi; aplikasi klasik dan proses singleton
tidak dapat diubah ukurannya. Jumlah harus berupa bilangan bulat aman positif.
Pool tetap menerima 1 hingga `maxInstances` yang dikonfigurasi (ukuran yang
dideklarasikan jika tidak ada maksimum yang dikonfigurasi). Pool otomatis
mempertahankan ukuran awal yang dideklarasikan sebagai minimum dan menggunakan
maksimum yang dikonfigurasi, atau empat kali ukuran awalnya jika dihilangkan.

Ini mengubah keanggotaan runtime hingga restart. Ini tidak menulis ulang
konfigurasi aplikasi; restart memulihkan ukuran yang dideklarasikan, dan penskalaan
otomatis tetap aktif. Hasilnya melaporkan jumlah teramati dari pool yang dipilih.
Untuk agen, `omnitron --json scale <app> <count> --process <name>` mengembalikan
permintaan, pengamatan, dan `lifetime: "until-restart"`. Jika permintaan yang
dikirim mengalami timeout atau hasilnya tidak diketahui, periksa pool tersebut sebelum mencoba lagi.

Owner harus mengiklankan `processPoolResize@1`. Owner yang lebih lama menolak
permintaan tanpa mengubah aplikasi. Memperbarui backend saja tidak menambahkan
kapabilitas ini ke owner yang sedang berjalan.

## Diagnostik {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Satu kali pemeriksaan menyeluruh atas seluruh instalasi, melaporkan masalah
beserta bukti yang mengidentifikasinya dan perintah yang memperbaikinya.

Perintah ini membaca database secara langsung alih-alih melalui daemon,
karena daemon yang skemanya hilang tetap menjawab RPC dengan baik.

**Apa yang diperiksa.** Setiap `id` temuan diawali dengan area asalnya,
sehingga tabel ini merupakan daftar yang sama dengan yang digunakan oleh output:

| Area | Apa yang diperiksa |
| ---- | ------------------ |
| `daemon` | Apakah daemon menjawab, seberapa cepat, apakah baru saja di-restart, apakah sedang mengagregasi metrik |
| `app` | Aplikasi terkelola beserta sub-prosesnya, dan port yang diklaim terhadap port tempat mereka menjawab |
| `disk` | Ruang kosong pada filesystem instance dan kesehatan RAID atau NVMe Linux. [Periksa peringatan penyimpanan](./diagnostics.md#host-storage-health). |
| `infra` | Kontainer infrastruktur, kesehatannya, port yang dipublikasikan, dan kontainer yang terlepas dari stack |
| `db` | Keterjangkauan, tabel yang dibutuhkan daemon, migrasi yang tertunda, dan tabel yang membengkak alih-alih sekadar besar |
| `build` | Sumber yang lebih baru daripada output build-nya, sumber yang belum pernah di-build, dan daemon yang lebih lama daripada build yang sedang dijalankannya |
| `webapp` | Apakah console sedang disajikan dan apakah proxy-nya menjangkau daemon |
| `logs` | Satu pesan mendominasi error hari itu; pengulangan mendominasi sementara tidak ada satu pesan pun yang mendominasi; baris tersimpan dua kali; operasi diulang tanpa batas |
| `alerts` | Aturan peringatan yang diaktifkan yang ekspresinya tidak akan pernah terpicu |
| `metrics` | Apakah pembacaan CPU atau memori masuk sama sekali |
| `project` | Konfigurasi setiap proyek terdaftar, dibaca dari file alih-alih dari daemon |
| `auth` | Metode RPC mana yang menjawab tanpa kredensial, dan apakah daemon dapat dijangkau dari luar host ini |
| `doctor` | Pemeriksaan yang gagal dengan sendirinya, sehingga celah tidak pernah luput tanpa laporan |

| Opsi | Efek |
| ---- | ---- |
| `--json` | Output yang dapat dibaca mesin (lihat di bawah) |

Kode keluar adalah `1` ketika ada temuan yang memiliki tingkat keparahan `error`,
sehingga dapat berfungsi sebagai gerbang CI.

**Apa arti "tidak ada masalah ditemukan".** Pemeriksaan yang tidak dapat dijalankan
dilaporkan secara terpisah dari pemeriksaan yang berjalan dan tidak menemukan apa pun:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Database yang tidak dapat dijangkau membuat lima pemeriksaan ikut gagal dan
daemon yang tidak menjawab membuat tujuh pemeriksaan ikut gagal. Tanpa bagian
tersebut, celah yang sunyi dan hasil yang bersih akan tercetak identik, padahal
keduanya mengarahkan operator ke arah yang berlawanan.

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
diperiksa". Gerbang yang hanya membaca `ok` tidak dapat membedakan instalasi
yang sehat dari instalasi yang belum diperiksa.

Temuan membawa `id` yang stabil — `db.unreachable`,
`app.port-unreachable`, `infra.detached`, `build.stale-sources`,
`auth.anonymous-surface`, `logs.retry-loop`,
`project.config-unloadable`, dan sebagainya. Entri `skipped` menyebutkan
`id` yang seharusnya dilaporkan oleh pemeriksaannya, atau `prefix.*` jika
suatu pemeriksaan melaporkan beberapa id.

`project.config-unloadable` penting untuk diketahui sebelum Anda membutuhkannya:
daemon menolak untuk memulai terhadap konfigurasi yang tidak dapat dimuat,
alih-alih memulai tanpa aplikasi, sehingga temuan ini adalah apa yang akan
diberitahukan kepada Anda oleh kegagalan `omnitron up` di direktori proyek
tersebut. Pemeriksaan membaca file-file secara langsung alih-alih menanyakan
daemon, karena daemon yang memegang konfigurasi yang dimuatnya berjam-jam lalu
tidak dapat memberi tahu Anda bahwa file tersebut telah diedit sejak saat itu.

### `omnitron inspect <app>` {#omnitron-inspect-app}

Diagnostik mendalam untuk sebuah aplikasi — layanan yang diekspos, rincian
memori, permintaan yang tertunda.

| Opsi | Efek |
| ---- | ---- |
| `--graph` | Render grafik dependensi DI langsung alih-alih memori/layanan |
| `--format <mermaid|dot|json>` | Format grafik (default `mermaid`) |
| `--focus <token>` | Batasi grafik ke satu token + closure-nya |
| `--direction <ancestors|descendants|both>` | Arah closure (default `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Memanggil metode RPC pada aplikasi terkelola:

```bash
omnitron exec api users findById u_42
```

Argumen diurai sebagai JSON jika terlihat seperti JSON, jika tidak sebagai string.

### `omnitron env <app>` {#omnitron-env-app}

Menampilkan variabel lingkungan yang telah diselesaikan untuk sebuah aplikasi
(setelah menggabungkan override proyek, stack, dan per aplikasi) dengan nilai
rahasia disensor secara default. Mendukung `--json`.

| Opsi | Efek |
| ---- | ---- |
| `--reveal` | Tampilkan nilai rahasia dalam teks biasa (khusus `admin`; memanggil `OmnitronDaemon.revealEnv` dan mencatat entri di jejak audit) |

## Daemon jarak jauh {#remote-daemons}

Gunakan [pemeriksaan peran dan proses](#check-a-running-node) yang sama untuk node lokal dan jarak jauh.

| Perintah | Efek |
| -------- | ---- |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Daftarkan remote (port default `9700`) |
| `omnitron remote remove <alias>` | Batalkan pendaftaran |
| `omnitron remote list` | Daftar remote terdaftar |
| `omnitron remote status <alias>` | Periksa peran yang berjalan, pengamatan owner, dan proses aplikasi |

## Operasi fleet {#fleet-operations}

Agregasikan di seluruh remote (dan daemon lokal).

| Perintah | Efek |
| ------- | ------ |
| `omnitron fleet status` | Status di seluruh fleet |
| `omnitron fleet health` | Kesehatan di seluruh fleet |
| `omnitron fleet metrics` | Metrik teragregasi di seluruh fleet |

Untuk sistem Linux yang terdaftar, ikuti [pengiriman dan transisi](./cluster.md#linux-system-delivery).
Untuk aset aplikasi, lihat [staging dan publikasi gateway](./releases.md#prepare-gateway).

## Klaster (pemilihan leader) {#cluster-leader-election}

| Perintah | Efek |
| ------- | ------ |
| `omnitron cluster status` | Otoritas yang dikonfirmasi, alasan, kesegaran lease, epoch, dan operasi yang dibatasi penerima (recipient-fenced). Mendukung `--json` |
| `omnitron cluster step-down` | Lepaskan lease saat ini sebagai administrator |

Operasi klaster memerlukan `cluster.enabled: true` dalam
konfigurasi daemon.

## Secret (terenkripsi saat tersimpan) {#secrets-encrypted-at-rest}

| Perintah | Efek |
| ------- | ------ |
| `omnitron secret set <key>` | Simpan secret menggunakan input terminal tersembunyi atau stdin |
| `omnitron secret set <key> --stdin` | Input stdin eksplisit untuk otomatisasi |
| `omnitron secret get <key>` | Baca secret yang telah didekripsi |
| `omnitron secret list` | Daftar semua kunci (nilai disembunyikan) |
| `omnitron secret delete <key>` | Hapus secret |

Daemon menyimpan amplop terenkripsi dalam penyimpanan state SQLite miliknya;
`~/.omnitron/secrets.enc` sebelumnya adalah sumber migrasi lama. Daemon yang
sedang berjalan memiliki hak tulis ke vault. Penulisan RPC yang ditolak tidak
pernah melakukan fallback untuk mengubah filenya.

Kosongkan nilai untuk memasukkannya tanpa echo di terminal, atau berikan dari
sumber aman melalui stdin. Input dibatasi hingga 64 KiB; satu karakter LF atau
CRLF terakhir akan dihapus. Input kosong dan sumber posisional/`--stdin` yang
bertentangan akan ditolak. Nilai posisional tetap kompatibel, tetapi
mengeluarkan peringatan karena riwayat shell dan argumen proses dapat
mengeksposnya. `secret get` sengaja mencetak nilainya; gunakan hanya jika
keluaran tersebut memang diinginkan.

Simpan referensi dalam konfigurasi proyek, misalnya
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Referensi
membatasi aplikasi mana yang menerima nilai tersebut. Jangan menaruh kredensial
di file sumber, bundle frontend, atau argumen perintah. Enkripsi saat tersimpan
tidak menghilangkan perlunya melindungi frasa sandi vault, cadangan state, dan
akun host.

Deployment remote mengirimkan konfigurasi yang telah diselesaikan dan
environment migrasi melalui kanal stdin SSH milik Xec, alih-alih menyematkan
kredensial dalam argumen perintah. Lease deployment yang ada tetap membatasi
operasi tersebut. Konfigurasi node diwujudkan dalam file privat (0600) sehingga
aplikasi dapat dimulai ulang secara independen dari controller; administrator
host tersebut dapat membacanya. Keluaran migrasi menggunakan redaktor
diagnostik umum, tetapi aplikasi tetap harus menghindari mencetak nilai secret
itu sendiri. Migrasi yang gagal atau terputus tidak dicoba ulang secara
otomatis: periksa ledger-nya sebelum memutuskan apakah akan menjalankannya lagi.

## Deployment {#deployment}

### Deployment proyek — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` mengeksekusi pipeline deployment satu langkah yang
terdaftar (diperiksa terhadap `OMNITRON_DEPLOYMENT_TARGET` — lihat
[Verifikasi tanda terima deployment](./releases.md#deployment-target)) atau
penggantian rilis immutable asli yang telah ditinjau:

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

Anda juga dapat melakukan deploy atau roll back rilis yang sudah dibangun
secara langsung melalui `omnitron stack start <project> <stack> --release <id>`.
Kembali ke rilis sebelumnya menggunakan alur kerja tertinjau yang sama dengan ID
sebelumnya. Untuk stack lokal, lihat [Sematkan stack lokal](./releases.md#pin-a-local-stack).

`omnitron deploy app` dan `omnitron rollback` adalah penolakan yang
dipertahankan: keduanya keluar dengan kode nonzero tanpa mengubah aplikasi
karena jalur per-aplikasi sebelumnya tidak dapat memasang versi yang diminta
maupun memulihkan artefak sebelumnya. Mutasi RPC yang sesuai juga menolak
sebelum ada perubahan basis data atau proses.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Bangun artefak aplikasi tanpa mengirim atau menjalankannya. Untuk membangun
rilis beserta commit sumber, manifes, dan gerbang validasi, gunakan
`omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Tampilkan alamat onion hidden-service Tor untuk setiap kontainer Tor di mesin
ini, atau persempit ke satu `[project]` dan `[stack]`. Mendukung `--json` global.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Infrastruktur {#infrastructure}

Kelola kontainer infrastruktur (Postgres / Redis / MinIO /
kustom) yang diprovisikan per `omnitronConfig.infrastructure` aplikasi.

| Perintah | Efek |
| ------- | ------ |
| `omnitron infra up` | Provisikan dan jalankan semua layanan infra |
| `omnitron infra down` | Hapus kontainer yang dimiliki oleh konfigurasi standalone saat ini dan pertahankan volumenya. Opsi `--volumes` lama ditolak. |
| `omnitron infra status [--stack <project>/<stack>]` (alias `infra ps`) | Periksa host ini, atau selesaikan stack terdaftar dan tampilkan kontainer lokal atau observasi per-node remote-nya. [Membaca inventaris](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Lihat log untuk satu atau semua layanan infra |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Buka shell PostgreSQL stack lokal atau jalankan SQL sekali. Perintah ini mengembalikan status keluar klien. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Buka shell Redis stack lokal atau eksekusi perintah Redis di basis data yang dipilih. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Dengan `--stack`, tinjau (`--dry-run`), eksekusi (`--review` + `--request-id` setelah menghentikan aplikasi dengan `--keep-infrastructure`), atau periksa (`--status`) migrasi melalui pemilik stack terdaftar (`OmnitronProject`). Tanpa `--stack` pada ekosistem standalone, jalankan skrip workspace `pnpm run migrate` sesuai urutan dependensi. Lihat [Migrasi basis data](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Buat ulang kontainer yang dimiliki menggunakan volume yang sudah ada. |

Mutasi infrastruktur langsung memerlukan instalasi standalone. Untuk proyek yang mendeklarasikan stack bernama, gunakan siklus hidup proyek dan stack untuk memprovisikan atau menghapus kontainer. Node yang terdaftar memerlukan admisi melalui protokol siklus hidup klaster. Operasi kontainer langsung memverifikasi kepemilikan dan menggunakan ID Docker yang teramati sebelum penghapusan.

## Pipeline (otomatisasi Xec) {#pipelines-xec-automation}

| Perintah | Efek |
| ------- | ------ |
| `omnitron pipeline check <file>` | Validasi definisi JSON dan graf dependensinya secara offline |
| `omnitron pipeline list` | Daftar semua pipeline |
| `omnitron pipeline show <id>` | Periksa satu definisi dan revisinya saat ini |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Buat definisi JSON, atau ganti revisinya yang telah ditinjau tanpa menimpa suntingan bersamaan |
| `omnitron pipeline prepare <id> --run-id <uuid> [--params-file <file>]` | Simpan permintaan tertinjau yang stabil tanpa mengeksekusinya |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Klaim dan mulai permintaan yang sudah disiapkan satu kali |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Lanjutkan checkpoint tertinjau tanpa memutar ulang pekerjaan yang sudah selesai |
| `omnitron pipeline reconcile <runId>` | Periksa tanda terima peluncuran remote tanpa mengirim pekerjaan baru |
| `omnitron pipeline run <id> [--params-file <file>]` | Baca revisi saat ini dan kirimkan untuk dieksekusi |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Periksa langkah, percobaan, status, keluaran yang dipertahankan, dan verifikasi tanda terima shell opsional |
| `omnitron pipeline cancel <runId>` | Minta pembatalan dan tunggu eksekusi yang dimiliki |

Semua metode RPC pipeline memerlukan `admin`. Parameter adalah data, bukan substitusi sumber. Eksekusi yang gagal, dibatalkan, dan terputus menghasilkan kode keluar perintah status nonzero. Lihat [Otomatisasi Xec](./automation.md) untuk definisi, batasan, dan perilaku pemulihan.

## Pencadangan {#backups}

| Perintah | Efek |
| ------- | ------ |
| `omnitron backup create [database]` | Mencadangkan satu basis data, atau seluruh basis data stack yang diprovisikan secara lokal jika tanpa argumen |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Mengambil konten objek saat ini dari satu bucket |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Mengambil identitas onion dari satu stack |
| `omnitron backup full` | Mengunjungi basis data stack, bucket MinIO yang dideklarasikan, kunci Tor, dan status daemon pada host ini |
| `omnitron backup list` | Menampilkan daftar cadangan beserta ID, stack, target, dan bucket-nya |
| `omnitron backup restore <id>` | Memulihkan ke asal yang tercatat |
| `omnitron backup schedule <target> <cron>` | Menjadwalkan satu basis data, `all` basis data, atau lintasan `full` |
| `omnitron backup schedules` | Menampilkan jadwal yang terkonfigurasi, hasil terakhirnya, dan eksekusi berikutnya |
| `omnitron backup unschedule <target>` | Menghapus jadwal |

Untuk mengecualikan satu basis data lokal dari lintasan berulang `all` atau `full`, konfigurasikan
[pengecualian basis data terjadwal](./configuration.md#scheduled-database-exclusions)
pada daemon yang memiliki jadwalnya. `omnitron backup schedules` mengidentifikasi
basis data yang hanya tersedia untuk pencadangan manual. Keluaran JSON-nya menyertakan
`scheduledDatabaseExclusions` yang dimuat dan `excludedDatabases` pada setiap lintasan. Perintah manual
`omnitron backup create catalog/dev/cache` tetap mencadangkan basis data yang dipilih.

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

Pembuatan dan pemulihan memerlukan administrator. Klien CLI dan Console berbagi
kontrak Netron `OmnitronBackups`; `createArtifactBackup` menerima
`{ project, stack, kind: 'storage-objects', bucket }` atau
`{ project, stack, kind: 'tor-keys' }`.

Lintasan `full` melaporkan setiap target secara independen, termasuk inventaris bucket yang tidak dideklarasikan
dan kegagalan. Lintasan ini mencakup sumber daya yang diprovisikan pada daemon penerima;
lintasan ini tidak secara otomatis menghubungi daemon jarak jauh. Inventaris bucket MinIO berasal
dari `buckets` yang dideklarasikan pada stack. Pengambilan artefak eksplisit dapat menyebutkan
bucket lain pada layanan terprovisi yang sama.

Konten objek mengalir melalui pipeline pencadangan bersama dengan konkurensi terbatas.
Setiap operasi memiliki direktori kredensial privat; kredensial tidak muncul dalam
argumen perintah host. Snapshot diterbitkan hanya setelah transfer dan validasi
arsip selesai. Perubahan inventaris selama penyalinan, nama objek yang tidak didukung, dan nama
yang berbenturan pada sistem berkas portabel menyebabkan kegagalan eksplisit.

Arsip objek ini mempertahankan byte saat ini, bukan riwayat versi S3, kebijakan,
metadata objek, atau tag. Lintasan penuh bukan merupakan snapshot atomik lintas layanan.
Hentikan sementara penulis (quiesce) ketika konsistensi aplikasi diperlukan. Pemulihan menimpa
kunci yang diarsipkan, membiarkan kunci lainnya tetap utuh, dan memerlukan bucket yang sudah ada. Jika pemulihan
terinterupsi, rekonsiliasikan tujuan sebelum melanjutkan penulis.

Dump basis data menggunakan berkas staging privat dan satu tenggat waktu untuk proses lokal,
kompresi, penulisan berkas, dan publikasi. Anggaran transfer basis data default adalah
30 menit per dump atau pemulihan. Konfigurasikan pada setiap daemon, sebagaimana dijelaskan dalam
[kebijakan pencadangan basis data](./configuration.md#database-backup-policy). Tujuan
dibuat secara eksklusif; berkas yang sudah ada tidak pernah ditimpa. Konten berkas dan
direktori penampungnya disinkronkan sebelum publikasi yang berhasil diakui. Jika publikasi
atau pengindeksan tidak dapat dikonfirmasi, tujuan yang lengkap tetap dipertahankan dan pesan galat
menyebutkan berkas serta ketidakpastian tersebut. Periksa jalur tersebut dan indeks cadangan sebelum
mengulangi operasi.

Catatan `.meta.json` historis dihapus hanya setelah indeks SQLite secara tahan lama
mengonfirmasi identitas dan metadata yang sama. Galat basis data, catatan yang berkonflik, atau
kegagalan penghapusan berkas akan mempertahankan sumber untuk percobaan ulang nanti. Hal ini melindungi indeks;
hal ini tidak memverifikasi bahwa arsip dapat memulihkan data aplikasinya.

Permintaan yang gagal, pengambilan parsial, dan lintasan pengambilan kosong mengembalikan status keluar CLI
bukan nol. Mutasi pemulihan dan jadwal memerlukan pengakuan positif.
Perintah baca membedakan data diagnostik yang hilang dari indeks kosong dan tetap
menampilkan stack yang belum tercakup ketika tidak ada cadangan atau jadwal. Lintasan terjadwal yang sebelumnya gagal
tetap menjadi peringatan dalam kueri status yang sebenarnya berhasil.

`omnitron backup schedules` melaporkan anggaran transfer basis data efektif di samping
jadwal dan hasil terakhirnya; `--json` mengembalikan data diagnostik yang sama.
Anggaran yang habis adalah operasi yang gagal, bukan cadangan parsial yang berhasil.
Pemulihan PostgreSQL mengabaikan berkas startup `psql` pribadi dan berhenti pada galat SQL
pertama. Baik galat SQL maupun batas waktu habis tidak membatalkan pernyataan yang sudah diterapkan ke
target: pemulihan bukan merupakan satu transaksi tunggal. Biarkan penulis tetap berhenti dan
periksa tujuan sebelum memutuskan apakah akan memulihkan lagi atau memulihkan dengan
cara lain.

Klien Docker lokal yang keluar tidak membuktikan bahwa perintah di dalam kontainernya telah
berhenti. Pipeline melaporkan pembersihan yang belum terselesaikan alih-alih mengklaim penghentian.
Anggaran basis data berlaku untuk setiap dump atau pemulihan PostgreSQL pada daemon ini;
transfer S3 dan arsip Tor memiliki batas terpisah. Penimpaan per basis data dan
penghentian exec di dalam kontainer yang terverifikasi belum diimplementasikan.

### Memeriksa dan merekonsiliasi satu operasi {#backup-operation-recovery}

**Tersedia mulai Omnitron 0.4.13.** Perintah-perintah ini mengekspos kontrak operasi
`OmnitronBackups` yang ada. Perintah ini menggunakan tanda terima (receipt) yang sama dengan controller;
tidak ada registri tugas CLI yang terpisah.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` mencantumkan percobaan pencadangan dan pemulihan yang belum selesai. Dengan UUID lengkap, perintah ini
membaca percobaan tersebut, termasuk riwayat terminalnya. Pemeriksaan bersifat baca-saja (read-only).
Pembatalan dan rekonsiliasi memerlukan administrator serta revisi persis
yang diperiksa. Revisi yang kedaluwarsa akan gagal tanpa mengambil revisi yang lebih baru dan
mengulangi tindakan.

`reconcile` mengamati eksekusi yang sama; perintah ini tidak pernah mengulangi dump atau pemulihan.
`cancel` meminta pemilik untuk menghentikan percobaan tersebut dan menunggu konfirmasi berbatas waktunya.
Rekonsiliasi yang berhasil dapat mengembalikan cadangan berstatus **failed**: itu berarti eksekusinya yang berhenti
telah dikonfirmasi, bukan berarti arsip telah dibuat. Hasil yang belum selesai atau tidak diketahui
mengembalikan kode keluar bukan nol dan `BACKUP_OUTCOME_UNCONFIRMED`, dengan tanda terima lengkap
dalam galat JSON. Percobaan yang belum ditinjau tetap mempertahankan klaim sumber dayanya. Kedua perintah tersebut tidak mempromosikan
arsip yang tidak lengkap ataupun mengarang ID kontainer ketika pembuatannya tidak diakui.

Pada backend yang dibangun dengan `982499fb`, transfer basis data yang kedaluwarsa membawa
kode `BACKUP_DEADLINE_EXCEEDED`. Baca `state`-nya sebelum bertindak. Tanda terima `failed`
mengonfirmasi bahwa eksekusi telah berakhir. Tanda terima `unknown` berarti tenggat waktu
telah berlalu dan eksekusi masih memerlukan rekonsiliasi. UUID operasi menautkan
tanda terima ke diagnostik daemon beserta fase transfer dan jumlah byte
arsip. Pada build yang lebih lama, cari lintasan terjadwal atau galat daemon yang sesuai
ketika tanda terima hanya melaporkan `BACKUP_FAILED`.

### Meninjau cadangan yang tidak diketahui {#backup-unknown-review}

**Tersedia mulai Omnitron 0.4.13.** Ketika rekonsiliasi eksekutor tidak dapat memastikan
hasil dari pencadangan basis data, administrator dapat menggunakan `omnitron backup acknowledge`
untuk mengizinkan pencadangan baru tanpa mengklaim bahwa yang lama berhasil, gagal, atau berhenti:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Perintah tersebut mencatat aktor yang terautentikasi, alasan, stempel waktu, dan revisi
yang ditinjau dalam tanda terima asli. Statusnya tetap `unknown`; tidak ada
bukti penyelesaian atau arsip tersertifikasi. Arsip yang ada dan berkas staging yang belum terselesaikan
tetap utuh. ID operasi lama tidak dapat dijalankan lagi. ID cadangan **baru** dapat
mengklaim basis data, sementara pemulihan dan efek lain pada sumber daya tersebut tetap diblokir
hingga rekonsiliasi asli mengonfirmasi bahwa eksekusi lama telah berhenti atau tidak ada.
Controller menolak peninjauan selama ia masih memiliki percobaan tersebut atau sedang menyiapkan
serah terima runtime. `backup operations` tetap menampilkan percobaan berstatus tidak diketahui yang telah ditinjau.

Status keluar nol hanya mengonfirmasi bahwa peninjauan telah diterapkan (committed). Setelah respons yang terinterupsi,
periksa tanda terima asli alih-alih mengulangi keputusan dengan
revisi yang lebih baru. Pembatalan dan rekonsiliasi tetap mempertahankan pemeriksaan hasilnya masing-masing.

Untuk controller sebelum RPC ini, `--offline` menggunakan jurnal operasi yang sama.
Perintah ini mengharuskan semua layanan terkelola dihentikan melalui siklus hidup normal,
penutupan bersih pemilik yang tercatat beserta bukti proses asli, dan runtime terpilih
yang mendukung peninjauan cadangan. Perintah ini **tidak** menghentikan layanan itu sendiri. Siapkan
jendela pemeliharaan dan rollback sebelum menggunakan jalur ini; perintah daring normal
tidak memerlukan penutupan pada controller yang mendukungnya.

Setelah peninjauan dicatat, pemilihan runtime, penggantian backend, dan pemulihan
menolak controller yang tidak dapat mempertahankan riwayat serta pembatasan pemulihannya.
Rollback harus mempertahankan backend yang kompatibel, meskipun rilis aplikasi atau
pemilik eksekusi kembali ke versi sebelumnya. Ini adalah keputusan admisi,
bukan perbaikan atas tanda terima eksekusi yang hilang.

Jadwal bertahan melintasi restart daemon; jadwal tidak berjalan saat daemon mati.
Pengambilan aktif, pemulihan, dan retensi terjadwal memblokir serah terima backend. Persiapan
menjeda admisi jadwal, dan serah terima yang dibatalkan mengaktifkan kembali jadwal yang tersimpan.

Omnitron 0.4.9 juga membatasi (fences) operasi `OmnitronBackups.deleteBackup`
eksplisit. Penghapusan arsip bersifat asinkron, sehingga penghapusan berkas besar tidak menghentikan
RPC atau heartbeat. Pemulihan dan penghapusan satu arsip diserialisasikan; arsip yang independen
tetap independen. Penghapusan diakui hanya setelah berkas dan
entri indeksnya dihapus. Saat terjadi kegagalan, periksa ID yang dilaporkan sebelum mencoba ulang:
berkas mungkin sudah tidak ada sementara indeks masih menyimpan pembersihan yang belum selesai.
Pencantuman daftar tidak pernah menyelesaikan penghapusan tersebut secara implisit.

## Kubernetes {#kubernetes}

| Perintah | Efek |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Menampilkan daftar pod Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Menskalakan deployment |

## Node (mesin infrastruktur) {#nodes-infrastructure-machines}

Daftarkan mesin fisik / virtual untuk operasi armada dan
deploy jarak jauh. Berbeda dari `remote daemons` — node adalah
target SSH yang mungkin menjalankan daemon atau tidak.

| Perintah | Efek |
| ------- | ------ |
| `omnitron node list` (alias `ls`) | Node terdaftar dan konektivitas terakhir yang diamati. `--json` mengembalikan ID lengkap di `data.nodes`. |
| `omnitron node add ...` | Daftarkan node (lihat flag di bawah) |
| `omnitron node update <id> ...` | Perbarui node |
| `omnitron node remove <id>` (alias `rm`) | Hapus node |
| `omnitron node check [id]` | Pemeriksaan konektivitas (semua node jika dihilangkan) |
| `omnitron node ssh-keys` | Tampilkan daftar kunci SSH yang tersedia dari `~/.ssh/` |
| `omnitron node reconcile <node>` | Periksa metrik historis yang belum terverifikasi; khusus administrator |
| `omnitron node alert-drill <node> [--reconnect]` | Antrekan dan verifikasi [insiden pengujian bertanda](./observability.md#alert-drill) dari satu worker terdaftar. Memerlukan administrator. |

Gunakan `omnitron --json node list` untuk otomatisasi armada. Setiap node mencakup ID lengkap, endpoint, runtime, tag, dan status terbaru. Status null berarti controller belum memiliki observasi. Perintah yang sama bekerja terhadap controller yang lebih lama.

Perkakas browser dan CLI yang menginterpretasikan hasil pemeriksaan node mentah dapat mengimpor
`omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` serta tipe `OmnitronCheck` /
`OmnitronFinding` dari `@omnitron-dev/omnitron/node-check`. Perkakas ini mengklasifikasikan
setiap observasi ke dalam `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`
sehingga timeout SSH atau output yang tidak valid tidak pernah salah dibaca sebagai `not-installed` atau
`not-running`.

Untuk autentikasi kunci SSH, registri node menyimpan referensi file atau kunci privat terenkripsi. Membaca atau mengedit node menampilkan **Keep stored key** untuk kunci sebaris (inline key). Mengubah host, port, atau akun SSH suatu node memerlukan pilihan kredensial yang eksplisit. Kunci sebaris yang sudah ada dipindahkan ke vault saat startup. Jika vault tidak tersedia, kredensial asli dipertahankan untuk pemulihan dan controller melaporkan migrasi yang tertunda.

`node reconcile` bersifat baca-saja kecuali `--restore` diberikan. Perintah ini membandingkan
sampel sumber yang disimpan dengan PostgreSQL menggunakan stempel waktu asli, nilai, dan label
yang dinormalisasi. Sampel yang cocok digunakan kembali; sampel yang hilang dipulihkan melalui transaksi
penyimpanan persisten Titan. Sumber menerima bukti hanya setelah commit tersebut.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` memiliki nilai default `1` dan menerima `1..2000`; satu halaman berisi paling banyak 256 entri
dan 2 MiB. Output JSON mencakup jumlah hitungan, baris sumber yang belum terselesaikan, dan objek `continuation`.
Lanjutkan nilai `after`, `through`, dan `epoch`-nya menggunakan `--after`, `--through`, dan
`--epoch`. Setelah pengakuan (acknowledgement) gagal, coba lagi kursor yang sama. Mengulangi
perbaikan yang sudah selesai tidak membuat sampel baru.

Sumber harus mendukung protokol rekonsiliasi. Node yang lebih lama tanpa
entri yang belum terverifikasi merespons sebagai no-op. Untuk node yang lebih lama dengan celah data, siapkan
pembaruan yang kompatibel atau worker pemeliharaan yang telah ditinjau; perintah ini tidak mengeksekusi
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
Pipe dibaca hingga EOF; satu LF/CRLF terakhir dihapus, sedangkan spasi tetap dipertahankan.
Input dibatasi hingga 64 KiB. Rahasia tidak pernah menjadi argumen baris perintah.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

Pada `node update`, rahasia tersebut milik metode autentikasi terdaftar milik node kecuali
`--ssh-auth` mengubahnya secara eksplisit. Dengan demikian, node yang sudah menggunakan autentikasi kunci menerima
frasa sandi kunci tanpa perlu mengulang `--ssh-auth key`.

## Webapp (UI Console) {#webapp-console-ui}

| Perintah | Efek |
| ------- | ------ |
| `omnitron webapp build` | Bangun bundel React + Vite |
| `omnitron webapp start [-f]` | Mulai Console dan aktifkan autostart; `-f, --force` secara eksplisit mengganti kontainer yang dimiliki instans ini |
| `omnitron webapp stop` | Hentikan Console instans ini dan nonaktifkan autostart |
| `omnitron webapp status` | Baca status kontainer dan alamat yang dipublikasikan |
| `omnitron webapp open` | Buka Console, memulainya sementara jika diperlukan tanpa mengubah autostart |

Omnitron 0.4.13 menyediakan satu siklus hidup Console untuk CLI dan daemon. Start menggunakan
soket administrator lokal milik daemon yang melayani serta port dan kebijakan publikasi yang
dikonfigurasi. Status dan stop memeriksa Docker secara independen, sehingga backend yang gagal
tidak menghalangi penghentian Console-nya. Pembaruan runtime yang telah ditinjau dan sedang aktif
mencadangkan perubahan Console hingga tanda terimanya mencapai status terminal.
Operasi siklus hidup lokal ini menggunakan penguncian (locking) bawaan macOS/Linux.

Kelima perintah tersebut mendukung `--json` global. Output build mencakup `distPath` dan
`durationMs`; output subproses builder turut ditangkap. Start melaporkan `running`,
`healthy`, `port`, `url`, dan `autoStart` yang diamati; stop melaporkan `stopped` dan
`autoStart`. Nilai `autoStart` null berarti tidak ada konfigurasi daemon tersimpan untuk
diperbarui. Open menunggu peluncur browser sistem dan melaporkan `browserOpened`
serta apakah ia memulai Console terlebih dahulu.

Kesalahan siklus hidup membedakan `outcome: "not-started"` (misalnya, daemon
tidak ada), `"unknown"` (operasi kontainer gagal dan mungkin telah membuat perubahan
parsial), dan `"applied"` (tindakan Console selesai, tetapi langkah berikutnya,
seperti membuka browser sistem, gagal). Hasil applied bukanlah
rollback. Periksa `omnitron --json webapp status` sebelum mencoba lagi.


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
| `1`  | Kegagalan umum (kesalahan RPC, kesalahan konfigurasi, gerbang gagal atau pemblokir) |
| `2`  | Daemon tidak dapat dijangkau, `JSON_OUTPUT_UNSUPPORTED`, ketidakcocokan checksum `migrate verify`, atau bukti `stack diagnose` / `release status` tidak lengkap |
| `3`  | Otorisasi gagal |
| `130` | Diinterupsi oleh `Ctrl+C` (`SIGINT`) |

Dikombinasikan dengan output `--json`, ini sudah cukup untuk menggerakkan pipeline CI atau
agen apa pun.

## Tips {#tips}

- **`omnitron --json status | jq ...`** — salurkan (pipe) ke jq untuk
  pemeriksaan apa pun yang dapat dibuat skripnya.
- **`omnitron logs my-app -f --grep error`** — persempit pemantauan berkelanjutan
  pada pola tertentu yang sering muncul.
- **`omnitron exec my-app users findById '"u_42"'`** — perhatikan
  string JSON yang diapit tanda kutip untuk argumennya.
- **`omnitron status` sebelum `up`** — memeriksa apa yang sudah
  berjalan mencegah permulaan ganda yang tidak disengaja.
- **`omnitron --json`** dalam alur kerja agen — jangan pernah mengurai
  output bergaya (styled output); formatnya tidak stabil.

## Rilis {#releases}

`omnitron release` membangun dan memverifikasi artefak dari commit proyek dan
runtime. Lihat [Rilis dan verifikasi](./releases.md) untuk perintah build, atestasi,
transfer artifact-store, dan retensi.

Gunakan `omnitron release status <project>` untuk melihat status stack saat ini, keterjangkauan
node, dan jumlah aplikasi di samping deployment terakhirnya yang tercatat.
`--json` membawa bukti yang sama. Kode keluar `2` menandakan jawaban yang tidak lengkap,
termasuk identitas rilis saat ini yang tidak dilaporkan; hal ini tidak boleh diperlakukan sebagai
"tidak ada yang di-deploy". `release list` dan `show` menjelaskan artefak controller
dan riwayat audit, bukan klaim bahwa artefak tersebut sedang berjalan saat ini.

`omnitron release status <project> --inspect-installed` menambahkan inspeksi baca-saja
eksplisit terhadap arsip tersimpan masing-masing stack, bootstrap, dan build framework yang
dilaporkan. Perintah ini tidak memulai ulang aplikasi atau mengubah bukti peluncurannya. SHA-256
arsip dan jumlah byte mengidentifikasi setiap rilis katalog yang cocok; modifikasi,
kecocokan yang ambigu, dan backend node yang tidak tersedia tetap terlihat. JSON menyimpan hasil ini
di `installed`, terpisah dari tanda terima peluncuran terverifikasi dan riwayat audit.
Bootstrap yang cocok adalah pemeriksaan parsial, bukan bukti dari semua kode yang terpasang atau dimuat.
Operasi ini tersedia untuk viewer dan dibatasi oleh batas node, arsip, dan waktu.

## Perintah operasional tambahan {#additional-operational-commands}

| Perintah | Perilaku dan opsi penting |
| --- | --- |
| `omnitron stack account <project> <stack>` | Menjalankan alat akun proyek pada stack jarak jauh. `--username` membuat akun dan menyimpan kata sandi yang dihasilkan di vault; `--show` dan `--census` memeriksanya. `--remove` memerlukan ID akun. Proyek menyediakan model peran dan implementasi alatnya. |
| `omnitron stack maintenance <project> <stack> [action]` | Membaca kunci pemeliharaan gateway secara default. `on --minutes 15` menetapkan kunci berbatas waktu; `off` melepaskannya. |
| `omnitron remote restart <alias> <app>` | Memulai ulang aplikasi bernama tersebut pada daemon jarak jauh yang terdaftar. |
| `omnitron fleet rollout import <runtimes...>` | Menerima build Linux tersegel di bawah akun controller. Impor yang identik menggunakan kembali entri katalog yang immutable. |
| `omnitron fleet rollout builds` | Mencantumkan commit katalog, arsitektur, versi Node, dan digest. Mendukung `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Menyimpan batch dan memulai kualifikasi. `--stage` mendistribusikan build katalog yang cocok. `--apply` mengirimkan rencana setelah setiap node memenuhi kualifikasi. `--wait` mengikuti kualifikasi atau aktivasi. Gunakan `--request-id <uuid>` untuk pengiriman idempoten. |
| `omnitron fleet rollout apply <id>` | Memulai pembaruan backend terkelola yang telah ditinjau sesuai urutan yang direncanakan. |
| `omnitron fleet rollout status [id]` | Membaca rencana yang disimpan dan hasil setiap server. Gunakan `--wait` untuk mengikutinya. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Memeriksa hasil yang belum pasti terhadap bukti node saat ini (gunakan `--superseded-by` saat merekonsiliasi terhadap commit tersegel yang lebih baru). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Mempertahankan pool aset statis immutable di seluruh rilis pada node jarak jauh atau secara lokal (`--local`). Lihat [Pool aset statis immutable](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Alur kerja kustodian soket Unix lokal untuk persetujuan bilateral Ed25519 + X25519 atas binding infrastruktur lama. Lihat [Binding infrastruktur yang dipertahankan](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Memeriksa CLI penyedia Agent Studio yang terinstal secara lokal dan kesiapan adaptor. |
| `omnitron studio connect [project] [--planning] [--account <id>] [--provider <name>] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Menghubungkan adaptor langganan lokal ke ruang kerja proyek atau ruang perencanaan. Lihat [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Membangun dan menginstal Omnitron pada node terdaftar. Mulai dengan `--dry-run`; `--keep` mengontrol versi yang dipertahankan. Working tree yang kotor memerlukan `--allow-dirty`. |
| `omnitron secret generate <key>` | Menghasilkan secret vault tanpa mencetak nilainya. `--bytes` menerima 16–1024, default 32; `--encoding` menerima base64, base64url, atau hex. |
| `omnitron secret copy <from> <to>` | Menyalin nilai antar kunci vault tanpa mencetaknya. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Menghasilkan pasangan kata sandi RPC dan nilai autentikasi bitcoind. Memerlukan `--user-key` dan `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Memeriksa layanan host jarak jauh tanpa mengubahnya. Selektor opsional yang dapat diulang: `--unit`, `--path`, `--snap`, `--config`. Kunci konfigurasi kredensial akan ditolak. |
| `omnitron audit` | Mencantumkan perubahan control-plane, terbaru terlebih dahulu. Filter dengan `--action`, `--resource`, `--actor`, dan `--before`. Lanjutkan halaman dengan `--before-id <entry-id>`; jangan gabungkan kedua opsi kursor tersebut. `--limit` menerima 1–500, default 50. |

Mode pembersihan akun merupakan bagian dari alat proyek: `--leftovers` melakukan
sensus, `--leftovers rehearse` mempratinjau penghapusan dalam transaksi yang di-rollback,
dan `--leftovers apply` meminta penghapusan yang di-commit. Periksa sensus dan
kebijakan proyek sebelum menerapkan pembersihan.

Tanda terima rencana fleet mengekspos `backupOperations` masing-masing target. CLI dan Console
menampilkan ID, revisi, dan sumber dayanya sebelum rencana diterapkan. Arsip yang telah selesai
tetap tersedia. Upaya yang sudah selesai tidak perlu dibatalkan; upaya aktif yang berubah atau
baru memerlukan peninjauan baru. Rollback otomatis tidak memiliki izin untuk
membatalkan pencadangan yang dimulai setelah perencanaan.

## Pemulihan fleet dan ingress host {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` meminta node yang dipilih untuk memulihkan
aktivasi bundel dari tanda terimanya. Gunakan tanda terima yang dihasilkan oleh operasi
terkait; pemulihan bukan merupakan rilis baru atau perintah untuk men-deploy file sembarang.

`omnitron infra ingress` mengelola ingress milik host secara independen dari stack
aplikasi. Operasi berbasis manifes menggunakan `expectedGeneration` untuk pemeriksaan
compare-and-swap, sehingga rencana yang kedaluwarsa tidak dapat menimpa status pemilik yang lebih baru:

- `omnitron --json infra ingress configure <host.json>` — pengaturan proksi host immutable satu kali
- `omnitron --json infra ingress status` — membaca generasi yang dikonfigurasi dan teramati, `ownerRevisions`, dan `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — pemeriksaan admisi read-only (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — staging immutable + `nginx -t` aktual (`nativeConfigValidated: true`, mengembalikan `ownerRevision`)
- `omnitron --json infra ingress apply <manifest.json>` — publikasi symlink atomik + konfirmasi loopback (mendukung `preparedOwnerRevision` dan `takeover` lama awal)
- `omnitron --json infra ingress remove <manifest.json>` — menghapus satu pemilik `(project, stack, app)`
- `omnitron --json infra ingress restore <manifest.json>` — mengembalikan satu pemilik menggunakan `fromGeneration`, `expectedGeneration`, dan `expectedOwnerRevision`
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — mengembalikan pengalihan origin lama sequence-1 awal sebelum tenant lain bergabung
- `omnitron --json infra ingress recover` — merekonsiliasi jurnal publikasi atau pengambilalihan yang terganggu

Lihat [Ingress publik milik host](./infrastructure.md#host-owned-public-ingress) untuk skema manifes dan prasyarat pengambilalihan.

Untuk jendela pemeliharaan yang terkontrol, pertahankan domain pemilik, TLS, dan
port yang dicadangkan serta gunakan `[{ "path": "/", "deny": 503 }]` untuk lokasi setiap rute.
Validasi dan terapkan sebelum mengubah layanan atau mount statisnya. HTTPS mengembalikan
`503`, `Retry-After: 60`, dan `Cache-Control: no-store`; pemilik lain tetap mempertahankan
rutenya. Simpan generasi sebelumnya dan revisi pemilik pemeliharaan untuk
`infra ingress restore`. Buka lalu lintas hanya setelah pemeriksaan kesiapan privat lolos.
Memulihkan ingress hanya mengubah perutean, bukan proses aplikasi atau data. Pemeliharaan
tetap bertahan di seluruh restart daemon hingga ada publikasi atau pemulihan eksplisit.

## Akses Console dan SSH interaktif {#console-access-and-interactive-ssh}

`omnitron access` dan `omnitron terminal` menggunakan layanan dan kebijakan yang sama seperti Console.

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
| `omnitron access sign-owner-recovery <manifest>` | Menandatangani pendaftaran yang ditinjau pada host commissioning offline. Berikan `--key-file` dan `--output` untuk menulis pendaftaran tertanda tangan publik. [Pemulihan pemilik](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Izin RPC efektif dari daemon yang sedang berjalan |
| `omnitron access users` | Direktori akun aman, dengan kursor kelanjutan |
| `omnitron access create` | Membuat akun dengan kata sandi yang dibaca dari prompt tersembunyi atau stdin |
| `omnitron access role` | Perubahan peran compare-and-swap dan pencabutan sesi |
| `omnitron access revoke` | Mencabut sesi milik sebuah akun |
| `omnitron node ssh-key` | Memeriksa atau memercayai sidik jari host secara eksplisit |
| `omnitron node ssh` | Shell interaktif melalui Xec |
| `omnitron terminal list` | Mencantumkan sesi yang dimiliki oleh pemanggil ini |
| `omnitron terminal close` | Menutup terminal yang dimiliki |

## Ruang kerja file {#file-workspace}

`omnitron files` berbagi layanan file Console yang diaudit. Perintahnya mencakup `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish`, dan `upload-abort`. Semuanya mendukung `--json`; mutasi yang diperiksa menggunakan `--version` yang teramati. Untuk satu direktori, `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` memilih file arsip atau folder yang dipulihkan secara eksplisit; `archive-formats --node <source> --to-node <destination>` memeriksa pasangan node tersebut. Lihat [Ruang kerja file](./files.md) untuk flag, contoh, kepemilikan, batasan, dan pemulihan.

JSON penghentian/status stack menyertakan `stopOperation` yang tahan lama dengan konfirmasi per node.
Balasan yang hilang berstatus belum dikonfirmasi, dan CLI keluar dengan status gagal hingga setiap node yang diperlukan
mengonfirmasi penghentian tersebut. Lihat [penghentian stack terkonfirmasi](./projects.md#confirmed-stack-stops)
untuk percobaan ulang, binding alokasi yang ada, dan prasyarat peningkatan.

## Lihat juga {#see-also}

- [Arsitektur](./architecture.md) — fungsi masing-masing komponen
- [Daemon](./daemon.md) — apa yang sebenarnya dilakukan `up` / `down`
- [Referensi layanan](./services-reference.md) — permukaan RPC yang dituju oleh setiap perintah CLI
- [Console](./console.md) — padanan GUI-nya

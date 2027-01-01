---
sidebar_position: 3
id: "id/omnitron/cli"
slug: "/id/docs/omnitron/cli"
title: "Referensi CLI"
description: "Cari perintah berdasarkan tugas, periksa apa yang disetujui oleh tinjauan, dan temukan panduan operator yang sesuai."
locale: "id"
canonicalId: "omnitron/cli"
canonicalSha256: "d7475a74676f2bf3"
---

# Referensi CLI {#cli-reference}

`omnitron <command>` adalah biner tunggal. Perintah manajemen menggunakan Netron RPC
melalui `~/.omnitron/daemon.sock`. Perintah build lokal, konfigurasi, dan migrasi
dieksekusi di dalam proses CLI; migrasi aplikasi dapat berjalan tanpa daemon yang
sedang aktif.

Gunakan `omnitron <group> <command> --help` untuk memeriksa opsi pada instalasi Anda. Halaman ini mengikuti [revisi sumber di indeks API](../reference/api-index.mdx). Beberapa perintah memerlukan pengendali (controller) yang lebih baru dibandingkan yang ada pada paket yang dipublikasikan.

## Memeriksa node yang berjalan {#check-a-running-node}

Mulailah dengan pemeriksaan baca-saja (read-only). Ganti `edge` dengan nama dari daftar.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Yang ingin Anda ketahui | Tempat melihatnya |
| --- | --- |
| Kode mana yang mengirimkan permintaan? | Versi CLI berasal dari mesin yang menjalankan perintah, bahkan untuk permintaan jarak jauh. |
| Apakah seluruh node sudah diperbarui? | Bandingkan paket dan commit Git di setiap baris backend, owner, dan guardian. Serah terima backend dapat membuat peran lain tetap berada pada build sebelumnya. |
| Apakah pengamatan masih segar? | Periksa **Owner RPC**, usia pengamatan, dan epoch owner sebelum menafsirkan status proses. |
| Mengapa aplikasi yang berjalan tidak memiliki PID? | Sebuah grup dapat memiliki beberapa proses. Lebarkan terminal Anda dan baca baris proses yang menjorok ke dalam untuk melihat nama, status, dan PID-nya. Tanda hubung berarti tidak ada PID yang disediakan untuk baris tersebut. |
| Apakah aplikasi siap melayani permintaan? | Gunakan `omnitron stack status <project> <stack>` untuk konfirmasi kesehatan dan rilis. Proses yang online masih bisa menunggu dependensi. |

Peer yang lebih lama mungkin tidak menyertakan versi atau proses anak. Anggap `not reported` sebagai bukti yang tidak tersedia. Untuk otomatisasi, minta `omnitron --json remote status edge` dan periksa peran serta generasi aplikasi yang dikembalikan.

## Menginspeksi satu stack {#inspect-one-stack}

Pilih pertanyaan dan masukkan nama-nama dari `omnitron stack list`. Pembuat perintah ini
hanya memformat perintah baca-saja. Nama tetap berada di peramban Anda.
Jalankan sendiri perintah yang dihasilkan terhadap pengendali yang dituju.

<StackInspection hydrate="visible" locale="id" />

Misalnya, mulai dengan snapshot, lalu tunggu dua pengamatan sehat
dari proses yang sama. Ubah `reports` dan `dev` ke proyek dan stack Anda.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Mengapa menunggu dua kali?** Pengganti dapat mulai online di antara pengamatan.
CLI memeriksa generasi, PID, dan jumlah restart setiap proses, bersama
dengan bukti rilis, peluncuran, dan infrastruktur. Perubahan identitas
akan memulai sepasang pengamatan baru. Timeout akan membiarkan stack tidak tersentuh.

Jika prasyarat belum terpenuhi, [periksa perubahan yang direncanakan](#stack-management)
sebelum memutuskan untuk memulai. Untuk transfer jarak jauh, bandingkan operasi tersebut
dengan [catatan deployment](#trace-a-deployment). Anda juga dapat
[memeriksa cakupan yang sama di Console](./console.md#workspace-and-stack-scope).

## Opsi global {#global-options}

| Opsi / Env | Efek |
| --- | --- |
| `--json` / `OMNITRON_OUTPUT=json` | JSON yang dapat dibaca mesin; menonaktifkan spinner dan gaya tampilan |
| `--version` | Mencetak versi CLI |
| `--help` | Bantuan per perintah |

Perintah yang mendukung `--json` mengembalikan satu hasil `{ "ok": true, "data": ... }`
pada stdout; kesalahan menggunakan `{ "ok": false, "error": ... }` pada stderr. Output mesin
merupakan kontrak aksi yang eksplisit. Perintah yang tidak didukung akan menolak flag tersebut **sebelum
memuat atau mengeksekusi aksinya**, dengan exit code `2`, kode
`JSON_OUTPUT_UNSUPPORTED`, dan `outcome: "not-started"`; perintah tersebut tidak menjalankan
operasi lalu mengeluhkan outputnya. Hal ini juga berlaku untuk
`OMNITRON_OUTPUT=json`, perintah bersarang, dan alias.

Perintah JSON yang dideklarasikan tetapi kembali tanpa hasil akan melaporkan
`JSON_OUTPUT_CONTRACT_VIOLATION` dan `outcome: "unknown"`. Operasinya mungkin sudah
selesai: periksa status sebelum mencoba kembali. Perintah terbatas memvalidasi outputnya
serta menguras stdout dan stderr sebelum keluar, sehingga ekspor log yang besar tetap utuh
saat di-pipe ke proses lain. Periksa hasil JSON maupun status keluarnya.

## Indeks perintah {#command-index}

| Grup | Perintah |
| ----- | -------- |
| **Siklus hidup daemon** | `up`, `down`, `ping`, `kill` |
| **Instalasi dan penggantian backend** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Pembaruan runtime lokal** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update reserve`, `runtime update discard` |
| **Supervisi OS** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition` |
| **Build & rilis pengendali** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **Admisi rilis** | `stack check-release <project> <stack> <id>` |
| **SDK pengembangan** | `sdk init`, `sdk dev`, `sdk status`, `sdk reattest`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Proyek** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **Topologi** | `topology refresh`, `topology capacity`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stack** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **Siklus hidup & pemantauan aplikasi** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **Informasi & sistem** | `list` (alias `ls`), `status`, `config`, `init`, `system`, `audit` |
| **Pemantauan** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **Penskalaan** | `scale` |
| **Diagnostik & penyimpanan** | `doctor`, `storage roots`, `inspect`, `exec`, `env` |
| **Skema basis data** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Jarak jauh (Remote)** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **Fleet** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, [pengiriman sistem Linux](./cluster.md#linux-system-delivery), [persiapan gateway](./releases.md#prepare-gateway) |
| **Klaster** | `cluster status`, `cluster step-down` |
| **Rahasia (Secrets)** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **Deployment** | `deploy [project]`, `deploy build` |
| **Infrastruktur & ingress** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **Pipeline** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline prepare`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run`, `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **Cadangan (Backup)** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **Node** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **Akses & berkas** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH & Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Webapp** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **Basis pengetahuan** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## Ruang kerja topologi {#topology-workspace}

`omnitron topology refresh <project> [stack]` secara eksplisit menangkap deklarasi
dependensi bootstrap ke dalam SQLite privat tanpa memulai aplikasi. Perintah ini memerlukan hak admin,
menggunakan proses pembaca terpisah yang dibatasi, dan mengembalikan kegagalan per aplikasi sambil
mempertahankan metadata terakhir yang berhasil. Pembacaan graf tetap tersedia bagi viewer.
Segarkan ulang setelah build ulang aplikasi atau dependensi; periksa waktu sumber/penangkapan serta
peringatan cakupan dengan `project topology` atau `topology show`.

Gunakan `omnitron topology refresh <project> <stack> --release <id>` untuk membaca
deklarasi kandidat yang disiapkan bagi stack lokal yang dimiliki secara independen.
Administrator dapat menangkapnya saat rilis sebelumnya masih berjalan. Lihat
[persiapan rilis lokal](./releases.md#pin-a-local-stack).

`omnitron topology capacity <project> <stack> [--draft]` membandingkan kebijakan
`capacity` yang dideklarasikan stack terhadap replika yang dikonfigurasi, siap, dan direncanakan, serta
secara opsional menyiapkan penambahan yang memenuhi syarat ke dalam draf topologi.

`omnitron topology show <project> <stack>` membaca penempatan yang dikonfigurasi, diinginkan, dan diamati.
`export` menulis JSON portabel; `draft <project> <stack> <file>` menyimpan
draf yang dilindungi revisi; `plan` memvalidasinya; `apply <project> <stack> <plan-id>`
menerima target tersebut. Penerimaan tidak mengubah konfigurasi yang dapat dieksekusi maupun menjalankan
migrasi. Lihat [tinjauan topologi, izin, dan batasan](./topology.md).

## Migrasi basis data {#database-migrations}

`omnitron migrate [status|verify|up|down]` menggunakan `omnitron.migrations.ts` secara
baku. `--config` memilih konfigurasi; `--daemon` secara eksplisit memilih basis data
daemon. `up --dry-run` melakukan pratinjau, `up --to NAME` memilih prefiks, dan
`down --steps N` melakukan rollback sufiks. `verify` keluar dengan kode 2 saat integritas
tidak diketahui atau tidak cocok. `up` dan `down` langsung memerlukan instalasi mandiri (standalone). Untuk perubahan skema pengendali terklaster, gunakan alur kerja skema backend yang ditinjau. Lihat [konfigurasi dan pemulihan migrasi](./migrations.md).

## Penggantian backend {#backend-replacement}

`backend status --json` melaporkan apakah daemon yang sedang berjalan mendukung eksekusi residen. `backend upgrade <sealed-dist> --check` memvalidasi kandidat dan artefak rollback. Tanpa `--check`, perintah ini hanya mengganti backend dalam mode residen. `backend abort <checkpoint>` membatalkan persiapan sebelum penghentian; `backend recover <checkpoint>` menolak untuk mengambil alih backend aktif yang tidak terkait; perintah ini dapat merekonsiliasi penerus yang terverifikasi ketika publikasi pemilihan startup terhenti. Berikan `--check` (`omnitron --json backend recover <checkpoint> --check`) untuk inspeksi baca-saja atas aktivasi yang terhenti saat API backend publik tidak tersedia; `--check` tidak pernah memberikan kendali, menulis tanda terima (receipt), atau memulai backend. Untuk instalasi pengguna macOS terkelola yang sumber persiapannya yang dipulihkan telah menerbitkan sertifikat siap dan kemudian keluar dalam status penahanan `unconfirmed`, jalankan `omnitron --json backend recover --certified-source --check` untuk memeriksa catatan tersertifikasi dan `omnitron --json backend recover --certified-source --review <sha256>` untuk mengotorisasi kelanjutan rilis yang sama tanpa menggabungkannya dengan argumen checkpoint atau flag pemulihan lainnya. Memberikan `--review` bersama checkpoint posisional akan ditolak agar inspeksi tidak dapat secara tidak sengaja menjalankan pemulihan.

`omnitron backend install <sealed-runtime>` menyalin rilis terverifikasi ke penyimpanan permanen tanpa aktivasi. `omnitron backend installation --json` melaporkan pilihan startup dan aktivasi yang belum selesai. `omnitron backend select <sha256>` memilih rilis terinstal hanya saat backend dan execution owner berhenti. Instalasi yang sedang berjalan menggunakan `backend upgrade`; perintah ini menetapkan pilihan setelah kesiapan tercapai dan mempertahankan rollback. Launcher stabil berada di `$OMNITRON_HOME/runtime/bin/omnitron`.

Launcher mengikuti CLI yang dipilih sambil mempertahankan bootstrap manajemen terpisah untuk pemulihan. Jika pembaruan sebelumnya meninggalkan launcher pada rilis yang lebih lama, jalankan `omnitron backend launcher --json` dengan CLI saat ini. Langkah ini memverifikasi runtime terinstal yang dipilih dan menyegarkan launcher secara atomik di bawah kunci instalasi. Perintah ini tidak memilih backend lain ataupun memulai ulang layanan atau aplikasi, serta menolak aktivasi yang belum selesai. Pemanggilan bantuan dan versi rutin membaca pilihan privat tanpa mengulang penerimaan artefak backend secara penuh; proses mulai dan transisi backend tetap memverifikasi keseluruhan runtime tersegel.

Sebelum menjadwalkan mulai ulang owner, instal kandidat, lalu jalankan CLI-nya terhadap instans tersebut.

```sh
omnitron --json backend select <installed-sha256> --check
```

Hasilnya mengidentifikasi rilis saat ini, rilis yang diusulkan, serta cakupan migrasi; JSON-nya juga melaporkan `directPairRestartProtocol: 1` saat penggantian dingin langsung A→C didukung dan `infrastructure.ownerActions` (`redeliver` / `inspect-receipt`) untuk aplikasi yang dikelola controller layanan-pengguna yang memerlukan pengiriman ulang atau pemeriksaan tanda terima baru sebelum pergantian owner. Anda dapat menjalankan pemeriksaan ini saat aplikasi sedang online. Pemilihan mengulangi pemeriksaan di bawah kunci instalasi setelah backend dan owner berhenti. Worker yang diawasi secara independen dengan koordinasi kluster dinonaktifkan membandingkan registri migrasi SQLite lengkapnya di kedua rilis. Controller, worker terdaftar, dan instalasi tanpa peran terkelola yang terbukti membandingkan kedua registri. Perubahan migrasi worker memerlukan transisi data terpisah. Keberhasilan pemeriksaan cold-selection tidak membuktikan kompatibilitas owner aktif. Gunakan `backend upgrade --check` untuk keputusan tersebut.

Peninjauan warm backend memerlukan `backendHandoffReviewProtocol: 1` pada controller dan guardian. `backend upgrade <sealed-dist> --check --json` melaporkan controller yang ditinjau, digest konfigurasi, dan percobaan cadangan (backup) yang tepat. Penerapan hanya dapat membatalkan percobaan yang dimiliki tersebut melalui revisi jurnalnya. Kandidat tetap memvalidasi checkpoint yang dibekukan sebelum penghentian; peninjauan tidak menerbitkan sertifikat pemulihan. Hasil yang tidak diketahui dan percobaan cadangan baru memblokir transisi. Upgrade mandiri mengambil penerimaan baru di dalam perintah itu; `--check` terpisah bersifat inspeksi, bukan persetujuan persisten. Rencana fleet dan local-sync mempertahankan otoritas yang telah ditinjau di seluruh pemanggilan.

Untuk layanan independen yang didukung, `omnitron backend guardian prepare <sealed-runtime>` mencatat rencana transisi privat. `omnitron backend guardian apply <plan>` menerapkan atau melanjutkannya sambil mempertahankan execution owner dan proses aplikasi. Rilis backend yang ada dipulihkan di bawah guardian yang telah diperbarui.

`omnitron backend schema prepare <sealed-runtime>` membaca basis data master dan menyimpan rencana untuk penambahan kompatibel yang ditinjau secara eksplisit. `omnitron backend schema apply <plan>` menerapkan atau melanjutkannya di bawah kunci migrasi bersama. Setelah rollback, `prepare <sealed-runtime> --from-plan <applied-plan>` mengikat ekspansi yang sama yang sudah diterapkan ke kandidat yang diperbaiki, memeriksa runtime asli dan riwayat basis data yang tepat. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` mewajibkan rencana terapan yang persis sama tersebut untuk upgrade atau rollback di antara kedua rilis tersegelnya. Jembatan lama (legacy bridge), definisi yang berubah, basis data asing, dan transisi skema node lokal ditolak.

**Sejak Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` mengizinkan pemilihan dingin (cold selection) setelah ekspansi master yang sudah diterapkan. Perintah ini memeriksa tanda terima privat yang diterbitkan, rilis tersegel asli, basis data aktual, dan riwayat migrasi lengkap. Kandidat berikutnya harus memiliki pohon migrasi master dan node yang persis sama dengan target rencana. Perintah ini hanya memeriksa basis data; tidak menerapkan migrasi maupun menyetujui ekspansi baru. Pemilihan aktual tetap mensyaratkan backend dan owner dalam kondisi berhenti. `--check` juga melakukan peninjauan infrastruktur biasa dan dapat menolak sementara operasi lain masih belum terselesaikan.

Gunakan CLI kandidat untuk `backend upgrade --check`. Perintah ini memeriksa kontrak siklus hidup yang dideklarasikan owner sebelum menguras (draining) atau mendelegasikan; owner yang tidak kompatibel memerlukan transisi owner yang terencana. `backend status --json` menyertakan `execution.ownerCapabilities` saat backend melaporkannya.

### Pemulihan setelah crash execution owner {#recover-after-an-execution-owner-crash}

Penghentian owner yang tidak bersih dapat meninggalkan proses aplikasi tetap hidup. Owner baru tidak dapat mengadopsi handle proses nativenya, dan startup biasa menolak tanda terima tidak bersih dari boot yang sama. Simpan bukti crash dan siapkan pengurasan (drain) khusus node serta rollback sebelum menghentikan aplikasi yang masih bertahan.

Di macOS dengan launchd, atau Linux dengan layanan sistem systemd, `omnitron backend owner-reconcile prepare <worker-pids>` menyegel rencana pemulihan privat. Berikan setiap PID aplikasi, worker, dan proses turunan pra-crash yang tercatat sebagai daftar yang dipisahkan koma, termasuk proses non-Node. Rencana ini mengikat masa hidup proses, boot host, layanan yang dikonfigurasi, jurnal controller, dan tanda terima owner yang tidak bersih. Linux juga mencatat cgroup yang dikonfigurasi; macOS mencatat domain launchd, sesi boot native, turunan yang teramati, dan grup prosesnya yang tersisa. Perintah ini hanya menulis catatan rencana/segel privat; tidak membuka SQLite, menghentikan layanan, atau mengirim sinyal ke aplikasi. Rencana lama yang tidak tersegel atau yang telah berubah memerlukan persiapan ulang.

Setelah pengurasan yang disetujui secara terpisah, `omnitron backend owner-reconcile acknowledge <absolute-plan>` mensyaratkan identitas owner lama sudah mati, kedua layanan yang dikonfigurasi telah berhenti, grup kepemilikan yang teramati kosong, setiap masa hidup yang tercatat telah berakhir, dan soket eksekusi tidak lagi ada di kernel. Pengamatan yang tidak diketahui atau tidak lengkap, serta perubahan konfigurasi, jurnal, sesi boot, atau rencana akan menggagalkan pemulihan. Hanya soket owner yang terbukti usang (stale) yang boleh dihapus. Tanda terima tidak bersih yang asli diarsipkan; tidak pernah diubah untuk mengklaim penghentian yang bersih.

Di macOS, pembuktian ini mencakup identitas yang diberikan, turunan yang teramati, dan grup proses yang tersisa. Pengguna launchd biasa tidak memiliki isolasi yang setara dengan cgroup: proses yang sudah terlepas dan berganti induk (reparented) yang tidak pernah tercatat dalam kohort tersebut tidak dapat ditemukan secara andal. Sertakan turunan yang tercatat secara independen dan audit pengurasan tersebut; jangan perlakukan pencarian nama proses yang kosong sebagai bukti. Pengamatan native `ps`, `launchctl`, `sysctl`, dan `lsof` semuanya harus berhasil.

Pembatas boot macOS menggunakan `kern.bootsessionuuid`, yang digunakan bersama inspeksi masa hidup proses. Teks historis `kern.boottime` dapat bergeser saat kernel yang sama tetap berjalan; stempel waktu yang berubah tidak pernah membuktikan terjadinya reboot. Tanda terima lama yang kotor memerlukan rekonsiliasi eksplisit meskipun teksnya berbeda. Rencana baru mengikat UUID saat ini sambil mempertahankan tanda terima asli secara lengkap beserta hash-nya. Rencana lama yang didasarkan pada teks boot-time harus disiapkan ulang. Tanda terima lama yang benar-benar bersih tetap memenuhi syarat untuk startup normal. Identitas penulis log lama atau yang cacat tetap berstatus tidak terkonfirmasi selama PID-nya hidup; diagnostik menjelaskan ketidakpastian tersebut dan pemulihan hanya berlanjut setelah kematian proses secara native dipastikan.

Owner pengganti yang kompatibel mengonsumsi pengakuan tersebut satu kali di bawah kunci kernel sebelum memulai aplikasi. Linux menggunakan `flock`; macOS menggunakan `lockf` nativenya. Node mempertahankan deskriptor file yang terkunci setelah helper keluar; matinya proses akan melepaskannya tanpa menghapus file kunci atau mempercayai PID yang usang. Catatan konsumsi yang persisten juga mencegah pemutaran ulang (replay) ketika publikasi pengakuan akhir gagal. Catatan privat ini melindungi dari kondisi balapan (race) yang tidak disengaja dan pemulihan yang terhenti; catatan ini bukan atestasi terhadap proses lain dengan UID sistem file yang sama.

Startup yang gagal memerlukan rencana baru dan bukti native baru. Runtime yang lebih lama tanpa kontrak pemulihan ini hanya dapat dipulihkan setelah penggantinya menyelesaikan penghentian yang benar-benar bersih. Jangan menjanjikan rollback biner lama tanpa syarat setelah crash owner lainnya. Adopsi otomatis atas proses yatim (orphan process) tidak diimplementasikan.

Lihat [persyaratan, transisi pertama, dan pemulihan](./backend-handoff.md).

## Pembaruan runtime lokal {#local-runtime-updates}

`omnitron runtime` menangani verifikasi artefak native. `omnitron runtime update`
menangani transisi yang telah ditinjau untuk supervisi lokal, Console, dan stack yang tercatat.

| Perintah | Hasil |
| --- | --- |
| `omnitron runtime verify <directory>` | Memverifikasi file tersegel, tautan, bit eksekusi, dan kompatibilitas host tanpa mengeksekusi kandidat |
| `omnitron runtime update prepare <runtime>` | Memasang kandidat terverifikasi dan mencatat instalasi saat ini, pilihan stack, infrastruktur, serta rencana pemulihan |
| `omnitron runtime update apply <digest>` | Memeriksa ulang dan menerapkan rencana SHA-256 yang sama persis tersebut satu kali |
| `omnitron runtime update status [digest]` | Membaca tanda terima tahan lama secara offline. Menyertakan digest juga akan memeriksa kandidat yang terpasang. |
| `omnitron runtime update reconcile <digest>` | Menerima kandidat yang telah diamati sepenuhnya sedang melayani tanpa menghentikan, memulai, atau memutar ulang operasi |
| `omnitron runtime update recover <digest>` | Melepaskan admisi yang terinterupsi sebelum penghentian, atau memulihkan dan memeriksa instalasi sebelumnya setelah transisi proses |
| `omnitron runtime update reserve <directory>` | Mendaftarkan ruang kerja build sementara di bawah kunci pembersihan lokal sebelum melakukan build |
| `omnitron runtime update discard <directory>` | Melepaskan dan menghapus ruang kerja build sementara yang terdaftar setelah tidak lagi diperlukan |

Tetapkan `OMNITRON_UPDATE_PROGRESS=1` untuk memancarkan event progres yang dipisahkan baris baru pada
stderr selama `omnitron --json runtime update`. Untuk cakupan pengembangan yang tidak berubah
dalam checkout Omnitron yang bersih, `pnpm exec xec update local-auto --status`
memeriksa tanda terima saat ini dan `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`
mempratinjau atau menerapkan commit terkualifikasi berikutnya melalui `local-sync`.

Untuk melihat progres selama pembaruan lokal, jalankan `omnitron runtime update status`.
Agen dapat menggunakan `omnitron --json runtime update status --journal`
untuk membaca tanda terima meskipun daemon sedang mati atau kandidat tidak tersedia.
`receipt.phaseEnteredAt` mencatat waktu pertama kali pembaru memasuki setiap fase.
Untuk jalur eksekusi terverifikasi, minta `omnitron --json runtime update status <digest>`.

Jalankan Xec dari checkout Omnitron yang bersih untuk menyiapkan pembaruan.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Tinjau cakupan, kondisi kesiapan, dan batasan pemulihan yang dikembalikan sebelum
menerapkannya. `pnpm exec xec update local-sync --review <digest>` menjalankan
transisi dan dapat memulai ulang aplikasi yang tercantum. Periksa
`pnpm exec xec update local-sync --status` setelah respons yang terinterupsi; jangan
mengulangi operasi yang tidak pasti. Jika kandidat sudah melayani status yang
ditinjau, gunakan `pnpm exec xec update local-sync --review <digest> --reconcile`.
Pemulihan menggunakan `pnpm exec xec update local-sync --review <digest> --rollback`.
Direktori cache harus bersifat privat untuk pengguna saat ini. Xec menggunakan ulang runtime
terverifikasi untuk commit yang sama dan produsen Node native; checkout yang berubah memerlukan
penyiapan baru. Dalam checkout pengembangan, ia juga menemukan build rilis lokal yang telah selesai
untuk commit, platform, arsitektur, dan versi Node yang persis sama tersebut.
Byte diverifikasi secara lokal sebelum digunakan, tanpa build lain, salinan arsip, atau
permintaan CI. Artefak terpilih yang tidak valid gagal dalam verifikasi alih-alih secara diam-diam
beralih ke build yang berbeda. Penyiapan tidak mengaktifkan runtime.

**Mulai Omnitron 0.4.13:** penyiapan host mempertahankan bukti sistem file lokal-proses
dari target terverifikasinya. Penggunaan ulang memeriksa identitas, izin, kepemilikan,
dan waktu perubahan setiap entri tanpa membaca ulang konten yang sama. File, tautan,
atau manifes yang berubah membatalkan bukti tersebut; memulihkan byte lama tidak dapat menghidupkannya kembali.
Proses baru atau salinan terpisah memverifikasi secara independen. Jalur yang diserialkan dan
SHA-256 tidak pernah mengizinkan pelewatan verifikasi.

Pengemasan menyalin hingga empat paket independen secara bersamaan. Pemasangan melakukan flush
hingga 16 file reguler secara bersamaan, lalu direktori setelah turunannya. Setiap
fase menunggu I/O yang diterima selesai sebelum mengembalikan kegagalan, dan pemasangan
dipublikasikan hanya setelah verifikasi dan durabilitas berhasil. Batasan ini mengurangi
pekerjaan serial tanpa mengubah cadangan, status aktif, atau admisi rollback.

Dalam build repositori Omnitron yang berisi `1ffcb13c`, `local-stage` mengembalikan tanda terima
pemasangan segera setelah runtime tersegel terpasang. `local-sync`
mengembalikan rencana yang telah disiapkan untuk ditinjau. Proses terpisah mengklaim ulang direktori
build sementara. Pertahankan `OMNITRON_DEV_CACHE` yang sama saat memeriksa pembersihan.

Jalankan `pnpm exec xec update local-cleanup --status` untuk melihat setiap ruang kerja
yang terdaftar, upaya penghapusan terakhirnya, dan error apa pun, atau
`pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>`
untuk memeriksa dan menghentikan runtime terpasang yang tidak dirujuk di bawah
`$OMNITRON_HOME/runtime/releases/` (melindungi 5 versi terbaru, pohon yang baru saja
disentuh, serta referensi aktif/rollback/Docker). Setelah terjadi interupsi, jalankan
`pnpm exec xec update local-cleanup` untuk melanjutkan. Commit lokal yang bersih menggunakan ulang
pohon `node_modules` beku yang terverifikasi di bawah `.runtime-build.lock`, dan pemeriksaan ruang
build mendeteksi volume pendukung disk-image macOS secara otomatis (naikkan batas bawah kapasitas
1/64, dijepit ke 1–8 GiB, dengan `OMNITRON_DEV_CACHE_RESERVE_MIB`).
Subperintah pembaruan Xec pendukung juga mencakup `xec update revalidate`,
`xec update reattest`, `xec update deploy`, dan `xec update host-auto`. Worker memeriksa identitas
direktori dan kunci build sebelum penghapusan. Runtime yang terpasang dan tanda terima pembaruan
tetap tersedia selama pembersihan berlangsung.

Penyiapan bersifat baca-saja terhadap pekerjaan yang sedang berjalan. Rencananya menyebutkan secara tepat
upaya cadangan milik lokal yang dapat dibatalkan saat menerapkan pembaruan. Pemulihan,
hasil yang tidak diketahui, dan operasi tanpa kepemilikan lokal yang terkonfirmasi tetap memblokir
admisi; semua itu tidak pernah diperlakukan sebagai pembatalan yang berhasil.

Kesehatan aplikasi yang disiapkan tetap menjadi batas penerimaan hingga verifikasi akhir.
Pada `apply`, kesehatan yang lebih buruk ditolak sebelum admisi atau perubahan proses;
rencana yang ditinjau tidak digantikan dengan garis dasar yang lebih lemah. Peningkatan kesehatan
saja mempertahankan digest. Perubahan lain, termasuk generasi aplikasi,
konfigurasi, peran, dan infrastruktur, tetap memerlukan pemeriksaan yang ada.
Pratinjau infrastruktur cold-start memvalidasi generasi gateway checkout proyek yang
dipertahankan dan menandai penolakan dengan kode `issue` bertipe
(`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`peer-unverified`, `peer-unhealthy`), sehingga layanan peer yang tidak sehat atau belum terverifikasi
dilaporkan secara terpisah dari gateway itu sendiri.
Hal ini tidak membuat rotasi worker kompatibel dengan rencana sebelumnya. Lihat
[batasan implementasi dan aktivasi](./backend-handoff.md#choose-the-update-mechanism).

Snapshot mulai ulang privat mempertahankan digest integritas penuhnya. Perbandingan intensi
mulai ulangnya hanya mengecualikan stempel waktu `loadedAt` proyek, sehingga memuat ulang definisi
yang identik tidak membatalkan rencana. Konfigurasi, urutan peluncuran, environment,
pilihan rilis, dan identitas pemilik/inventaris tetap terikat.

Penerimaan akhir mengamati peran, aplikasi, kesehatan, pemantau sumber, definisi
peluncuran yang dipertahankan, Console, dan kontainer native dalam satu batas waktu 15 menit.
Pengamatan startup atau kesiapan yang secara eksplisit tertunda dapat selesai dalam anggaran
tersebut. Intensi yang berubah atau kepemilikan asing langsung ditolak. Pembacaan yang hilang atau
pengamatan yang kedaluwarsa mencatat `recovery-required` tanpa secara otomatis menghentikan kandidat
yang mungkin sehat. Periksa tanda terima dan rekonsiliasikan status layanan yang lengkap,
atau minta pemulihan; tidak satu pun dari operasi tersebut mengulangi start yang tidak pasti.

CLI yang dibangun dengan `af43c7e3` melaporkan anggaran yang kedaluwarsa dalam `details.timeoutMs`.
Ketika suatu subsistem memberikan pengamatan yang tertunda, `details.lastObservation`
mengidentifikasi tahap, alasan, dan PID apa pun yang dilaporkan. Alasan yang sama muncul di
`receipt.error` saat Anda memeriksa pembaruan secara offline. Pengamatan `console`
dapat mengidentifikasi publikasi Console yang tertunda. Pengamatan `applications` dapat
menyebutkan nama aplikasi yang menunggu generasi proses baru.

Menerapkan digest yang ditinjau pertama-tama mencatat `draining`. Dalam build yang berisi
`d52ccdde`, rencana dengan `consolePublication` mengalokasikan kontainer nginx baru
sementara Console dan aplikasi saat ini tetap melayani. ID native, port,
konfigurasi, dan build yang di-mount harus cocok dengan rencana. Tanda terima mencatat kapan
alokasi dimulai dan selesai di `consoleAllocation.target`. Begitu Console lama
melepaskan alamatnya, pengendali memulai kontainer yang sama tersebut dan membaca
stempel build-nya melalui HTTP. Balasan Docker yang hilang direkonsiliasi terhadap ID yang tercatat.

Pada instans macOS yang menjalankan `d52ccdde`, launchd dapat selesai menghentikan layanan
sementara kontainer nginx aslinya masih memiliki nama dan port Console. Dalam
kasus tersebut pembaruan melaporkan `The canonical Console belongs to another
allocation` dan menahan startup aplikasi. Error yang sama dapat memblokir pemulihan
pada build ini. Periksa ID asli di `plan.consolePublication.containerId`,
tanda terima alokasi, dan build yang dilayani melalui HTTP sebelum menjadwalkan
pemulihan berbantuan operator. Pertahankan kontainer yang ada beserta konfigurasinya
hingga identitas yang melayani berhasil dipastikan.

Koordinator yang dibangun dengan `d1068168` memverifikasi kontainer mana yang memegang
nama publik setelah penghentian tersupervisi. Ia melepaskan pendahulu yang ditinjau
berdasarkan ID Docker lengkapnya sebelum memulai pengendali yang dipilih. Jika Docker kehilangan
balasan, pemulihan mengamati ID tersebut menggunakan tanda terima penghentian yang sama. Kontainer
berbeda pada nama publik memblokir operasi. Memeriksa ulang alokasi yang siap
mempertahankan waktu pertama kali alokasi tersebut menjadi siap.

Saat admisi, pengendali menjeda pencadangan baru dan dapat membatalkan upaya yang belum
selesai yang tercantum dalam rencana. Upaya yang sudah selesai diamati tanpa
memutarnya ulang. Pengendali kemudian memerlukan sertifikat pemulihan baru dan intensi mulai
ulang yang tidak berubah sebelum menghentikan proses apa pun. Upaya pencadangan baru atau revisi
aktif yang berubah memerlukan peninjauan baru. Pengendali yang melayani mengiklankan
`runtimeRestartAdmissionProtocol: 1` untuk kontrak admisi ini.

Jeda tersebut bertahan melampaui penggantian backend: pengendali baru membaca tanda terima
pembaruan native yang sama sebelum memulihkan jadwal dan menerima efek pencadangan. Jadwal
yang tersimpan dilanjutkan setelah `accepted`, `rolled-back`, atau `aborted` disimpan secara persisten,
bahkan jika respons CLI hilang. Selama ditahan, satu pengamat terlingkup memeriksa ulang
tanda terima setelah satu detik. Ia tidak pernah menghapus klaim pencadangan yang tidak diketahui
atau menulis ulang jadwal operator. `omnitron backup schedules` melaporkan jeda tersebut; field JSON
`admission`-nya menyertakan digest/fase pembaruan atau alasan `unconfirmed` jika
bukti tidak ada atau tidak valid.

Jika admisi gagal sebelum penghentian, pembaruan melepaskan jedanya sendiri dan mencatat
`aborted`; aplikasi berlanjut tanpa mulai ulang rollback. Pengakuan pelepasan yang hilang
menyisakan `draining` dalam tanda terima. Memulihkan fase tersebut hanya
melepaskan admisi rencana yang sama, tanpa menghentikan atau memulihkan aplikasi.
`omnitron backend status` terus melaporkan semua aktivitas dan pemblokir pemulihan.

Backend rollback juga harus mendukung boot stack yang ditinjau, kecuali jika setiap stack
sudah memiliki tinjauan preservasi infrastruktur tersimpan yang persis sama. Memasang kandidat
baru tidak menambahkan kemampuan ini ke runtime sebelumnya. Untuk instalasi yang lebih lama,
periksa terlebih dahulu transisi khusus backend dengan
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Setelah transisi tersebut ditinjau dan diaktifkan, siapkan `local-sync` kembali.
Langkah khusus backend mempertahankan pemilik dan aplikasi; rencana lokal berikutnya
mencakup mulai ulangnya dan mempertahankan backend yang telah ditingkatkan untuk rollback pemilik.
Lihat [serah terima backend](./backend-handoff.md) untuk cakupan dan kontrak pemulihannya.

Pemverifikasi terprogram mengimpor `verifyRuntimeArtifact`, `inspectRuntimeArtifact`,
`sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest`, atau
`runtimeDigestRecord` dari `@omnitron-dev/omnitron/runtime-artifact`.
`inspectRuntimeArtifact` mengembalikan pemeriksaan `assertUnchanged()` untuk snapshot
sistem file terverifikasi (`RuntimeArtifact`). Snapshot yang berubah membatalkan
bukti; bukti tersebut bukan otorisasi tahan lama untuk mengeksekusi atau mengaktifkan.

## Melacak deployment {#trace-a-deployment}

Buka **Projects → Deployments** dan pilih stack target. Cocokkan ID rilis dan penerima dengan operasi yang sedang Anda ikuti. Transfer yang selesai hanya mengonfirmasi pengiriman. Periksa peluncuran dan kesehatan setiap generasi sebelum menutup jendela.

| Tahap | Perintah dan bukti |
| --- | --- |
| Build | `omnitron release plan-build <project> <stack>` menulis definisi Pipeline untuk penerbit yang dipilih serta commit proyek dan framework yang disematkan. Tinjau file keluarannya sebelum menyimpan. |
| Inspeksi | `omnitron pipeline show <id>` membaca definisi yang tersimpan, termasuk nilai environment. Jaga kerahasiaan keluarannya. Gunakan `omnitron pipeline status <runId>` untuk eksekusi. |
| Verifikasi salinan pemulihan | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` memverifikasi salinan PostgreSQL dan MinIO yang dihentikan pada node terdaftar. |
| Uji coba migrasi | `omnitron stack prepare-rehearsal <project> <stack> <release>` menggunakan eksekusi verifikasi fisik. Kemudian `omnitron stack rehearse-migrations <project> <stack> <release>` menjalankan registri aplikasi yang telah ditinjau pada salinan privat tersebut. |
| Uji pengembalian setelah penulisan | `omnitron stack plan-recovery <project> <stack> <release>` menghasilkan definisi yang terikat pada rilis pengembalian, commit probe, dan node QA. Langkah QA-nya menjalankan `omnitron pipeline qualify-recovery` dengan verifikator dan masukan yang disematkan. |
| Periksa admisi | `omnitron stack check-release <project> <stack> <release>` melaporkan apakah target menerima rilis ini. Tinjau pemblokirnya sebelum menghentikan apa pun. |

### Memulihkan balasan yang hilang {#recover-a-lost-reply}

Pertama, periksa eksekusi awal dengan `omnitron pipeline reconcile <runId>`. Rekonsiliasi membaca tanda terima. Balasan yang hilang saja tidak dapat memberi tahu Anda apakah penerima sudah bertindak.

- Untuk rilis yang dipilih, **konfirmasi generasi yang sedang berjalan** dengan `omnitron stack confirm-start <project> <stack>`. Berikan `--release`, digest `--manifest`, dan `--node-id` yang asli. Ini memeriksa aplikasi yang berjalan tanpa meluncurkan salinan lain.
- Untuk penghentian penuh, **konfirmasi operasi asli** dengan `omnitron stack confirm-stop <project> <stack>`. Cocokkan `--operation`, `--source-node`, dan `--source-host` dengan penghentian yang ditinjau.
- Untuk pembaruan lokal yang terganggu, `omnitron runtime update resume-apps <digest> <project> <stack>` menampilkan pratinjau aplikasi yang dilewati setelah prasyarat gagal. Verifikasi daftar yang diusulkan sebelum memberikan `--review`.

### Memeriksa instalasi yang terganggu {#inspect-an-interrupted-installation}

Untuk tahap pasif yang terganggu, gunakan `omnitron fleet rollout inspect-stage-fence <node>` dengan inspektor yang berkualifikasi. Perintah administrator Linux yang sesuai adalah `omnitron service inspect-stage-fence`. Simpan hasil observasi serta verifikasi bukti host dan reboot sebelum menggunakan `omnitron fleet rollout recover-stage-fence` atau padanan lokalnya `omnitron service recover-stage-fence`.

`omnitron service recover-installation` meninjau installer yang mati beserta lease-nya. Hentikan hanya lease yang telah ditinjau pada instans yang terdaftar. Langkah internal `omnitron fleet retain-bundles` merupakan bagian dari alur kerja terkelola. Simpan tanda terimanya bersama eksekusi tersebut.

## Siklus hidup daemon {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Memulai daemon di latar belakang. Mendeteksi `omnitron.config.ts` secara otomatis di direktori kerja saat ini atau direktori induk mana pun.

| Opsi | Efek |
| --- | --- |
| `-c, --config <path>` | Jalur eksplisit ke `omnitron.config.ts` |
| `-p, --project <name>` | Nama proyek awal (default: deteksi otomatis dari CWD) |
| `-f, --foreground` | Menjalankan daemon terhubung ke terminal atau supervisor |
| `--no-infra` | Melewati penyediaan infrastruktur Docker |
| `--no-watch` | Menonaktifkan pemantauan file di seluruh daemon |
| `--master` | Eksekusi pertama: mengonfigurasi sebagai master dalam kluster |
| `--slave [host:port]` | Eksekusi pertama: mengonfigurasi sebagai slave; alamat master opsional |
| `--webapp` / `--no-webapp` | Mengaktifkan atau menonaktifkan mulai otomatis UI konsol |

Startup foreground mengembalikan kontrol ke siklus hidup daemon, bukan ke exit handler CLI. Proses terus melayani RPC setelah inisialisasi; Titan menangani penghentiannya. Jika daemon sudah berjalan, perintah `up --foreground` lainnya melaporkan status tersebut dan langsung kembali tanpa memulai pengendali kedua.

### `omnitron down` {#omnitron-down}

Menghentikan daemon — menghentikan secara aman setiap proyek terkelola, stack, dan kontainer infrastruktur yang dimiliki oleh instalasi mandiri ini. Mendukung `--json` global dan keluar dengan nilai bukan nol jika penghentian gagal atau daemon tidak dapat dihubungi.

### `omnitron release preflight` {#omnitron-release-preflight}

Memeriksa ketersediaan alat build, kapasitas builder yang dikonfigurasi, job yang aktif dan dalam antrean, serta dukungan untuk publikasi penyimpanan bersama. Mendukung `--json` untuk gerbang CI atau pipeline.

### `omnitron release builds [project]` {#omnitron-release-builds}

Mencantumkan daftar job build pengendali, secara opsional dibatasi pada satu `[project]` yang terdaftar. Mendukung `--json` untuk klien agen atau CI.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Membaca satu job build berdasarkan ID, termasuk gerbang, progres, dan galat terakhirnya. Teruskan `--follow` untuk mengamati transisi fase hingga job selesai; mendukung `--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Membatalkan satu job build yang sedang dalam antrean atau sedang dieksekusi berdasarkan ID tanpa mengganggu slot yang dipegang oleh proyek lain. Mendukung `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Membaca keputusan admisi deployment untuk stack lokal atau jarak jauh menggunakan metode baca-saja yang sama dengan dialog deployment Console. Mendukung `--json` dan keluar dengan nilai bukan nol saat ditolak.

| Opsi | Efek |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: meninjau restart aplikasi pada pemilik yang sama dan kontainer yang dipertahankan |
| `--add-application <name>` | Bersama `--infrastructure preserve`, meninjau penambahan satu aplikasi independen (tanpa dependensi startup atau migrasi) pada penerima yang mendukung `stoppedStackReconciliation` |
| `--return-expansion <digest>` | Bersama `--infrastructure preserve` dan `--deployment-review`, meninjau pengembalian dari ekspansi satu aplikasi |
| `--prepared <digest>` | Memeriksa ulang sumber pengganti yang sudah disiapkan secara persis |
| `--recovery-release <id>` | Meninjau rilis pengembalian yang berkualifikasi untuk penulisan pada skema yang telah dimigrasi |
| `--recovery-run <uuid>` | ID eksekusi kualifikasi bawaan untuk rilis pemulihan |
| `--recovery-probe <commit>` | Commit Git penuh dari probe pemulihan aplikasi yang berkualifikasi |
| `--first-write` | Memeriksa aplikasi yang diawasi dan admisi penulisan pertama untuk migrasi aditif |
| `--verify-run <uuid>` | Membaca ulang salinan fisik tertutup bawaan selama inspeksi penulisan pertama |

### `omnitron ping` {#omnitron-ping}

Memeriksa apakah daemon merespons pada soketnya. Kode keluar `0` berarti dapat dijangkau; nilai bukan nol berarti daemon sedang mati atau tidak dapat dijangkau. Mendukung `--json`.

### `omnitron kill` {#omnitron-kill}

Menghentikan paksa proses daemon lokal ketika `omnitron down` tidak merespons. Tidak melakukan pengurasan aplikasi secara aman; periksa proses yang berjalan dan tanda terima pemilik setelahnya.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Mendaftarkan proses platform ke sistem operasi. Dalam mode residen, pemilik menjaga aplikasi tetap berjalan sementara guardian independen mengawasi backend. Dalam mode terkopel, daemon juga memiliki proses aplikasi, sehingga kegagalannya dapat mengganggu aplikasi tersebut. Pengawasan OS dan pengawasan aplikasi memiliki tanggung jawab yang terpisah.

| Perintah | Efek |
| --- | --- |
| `omnitron service install` | Mendaftarkan pengawasan OS; mode residen mengharuskan backend dan pemilik dalam keadaan berhenti |
| `omnitron service install --prepare` | Menyiapkan definisi layanan pemilik/backend independen tanpa menghentikan proses |
| `omnitron service install --prepare --owner-runtime <sha256>` | Menyiapkan versi pemilik yang terpasang secara terpisah dari guardian/backend yang dipilih |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Akun layanan Linux khusus memublikasikan catatan pengawasannya yang telah diperiksa dan mempertahankan pendahulunya. |
| `omnitron service system-pair <action>` | Administrator host meninjau, memasang, atau memulai pasangan systemd khusus. Pemasangan dan mulai memerlukan tinjauan yang persis. |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | Membaca kedua pratinjau runtime yang dipertahankan di bawah identitas layanan Linux khusus. |
| `omnitron service system-transition <operation>` | Mengawasi transisi pasangan systemd yang telah ditinjau (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`); `--recovery-review` juga menerima SHA-256 dari `prepared.json` sebelumnya saat mengganti operator langsung yang ditolak karena tidak kompatibel. |
| `omnitron service uninstall` | Menghentikan daemon yang diawasi dan menghapus layanan |
| `omnitron service status` | Memeriksa apakah OS sedang mengawasi, dan apa yang dilaporkannya |

Persiapan secara default menetapkan kedua peran ke runtime tersegel yang dipilih. `--owner-runtime` memilih pemilik lain yang sudah terpasang dan terverifikasi berdasarkan SHA-256 penuhnya. Executable bawaan dan kapabilitas yang dideklarasikan harus memenuhi syarat backend yang dipilih. Pasang dengan hash pemilik yang sama, hash backend yang dipilih, dan cakupan layanan yang sama setelah penghentian yang ditinjau. Ulangi `service install --prepare` saat berhenti untuk meninjau peran terpasang yang berbeda. Rencana yang disimpan harus tetap milik instans, direktori eksekusi, cakupan, dan layanan bawaan yang sama; environment privatnya yang telah divalidasi dipertahankan secara persis, termasuk rahasia yang tidak ada di shell saat ini. Catatan tersimpan yang tidak valid akan menolak persiapan. Instalasi mempertahankan pencocokan peran yang ketat di bawah kunci operasi runtime dan mengharuskan proses yang berhenti serta layanan bawaan yang diam; ketiadaan PID saja tidak cukup. Perintah ini tidak menghentikan layanan, memilih fallback, atau meningkatkan kapabilitas pemilik lama secara otomatis. Pembaruan khusus backend menggunakan `backend upgrade` dan mempertahankan pemilik saat ini.

| Platform | Cakupan (`--scope user\|system`) | Yang ditulis |
| --- | --- | --- |
| macOS | `user` (default untuk master) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` dalam mode residen) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` dalam mode residen) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` dalam mode residen) |
| Linux | `system` (default untuk slave) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` dalam mode residen) |

**Restart hanya terjadi saat crash**, sehingga `up` dan `down` tetap mempertahankan maknanya. `omnitron down` yang bersih keluar dengan kode 0 dan tetap mati; crash atau `SIGKILL` keluar secara tidak normal dan dijalankan ulang (`KeepAlive={SuccessfulExit:false}` pada launchd, `Restart=on-failure` pada systemd). Memasang layanan tidak menghilangkan fungsi `down` dari Anda.

Dalam mode terkopel, supervisor menjalankan `daemon-entry.js` yang sama dengan yang di-fork oleh `omnitron up` — satu jalur kode daemon dengan dua peluncur — dan titik masuk tersebut memegang penjaga PID instans tunggal, sehingga keduanya tidak akan pernah bisa melakukan bind secara bersamaan.

## SDK Pengembangan {#development-sdk}

Mulai Omnitron 0.4.9, memulai atau me-restart aplikasi sumber akan menyegarkan
konteks esbuild yang ada sebelum peluncuran. Instalasi paket yang diperbaiki akan
di-resolve kembali meskipun berkas sumber aplikasi tidak berubah. CLI dan RPC
hanya melaporkan keberhasilan untuk aplikasi yang telah terkonfirmasi online;
periksa peluncuran yang gagal atau sedang berlangsung sebelum mencoba lagi.

| Perintah | Hasil |
| --- | --- |
| `omnitron sdk init` | Menyiapkan hook pnpm workspace konsumen dan lockfile distribusi |
| `omnitron sdk dev [checkout]` | Memilih SDK lokal dan memantaunya; `--stack <name>` mengaktifkan penyegaran aplikasi lokal yang dipantau; `--reuse-only <digest>` menggunakan ulang build yang terverifikasi tanpa membangun ulang |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Membangun SDK, memulai working tree lokal yang berhenti pada infrastruktur yang telah ditinjau, dan melanjutkan pemantauan. Tambahkan `--no-watch` untuk satu kali eksekusi. |
| `omnitron sdk status [--stack <name>] [--explain]` | Memverifikasi impor dan menampilkan sumber yang aktif. Untuk sebuah stack, membandingkan output SDK dan generasi pemilik saat ini dengan tanda terima penyegaran yang tercatat. `--explain` menjalankan diagnostik offline atas metadata registri lokal, revisi/tree checkout, lockfile/input, versi SDK yang di-resolve, dan `previous.identity` (`device-changed-without-uuid`; tanda terima macOS baru mengikat UUID volume APFS + inode) tanpa menghubungi pemilik (`admission: "not-checked"`). Mendukung flag global `--json`. |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | Mengonfirmasi satu peluncuran `preserve` baru (atau perubahan yang terbatas pada `staticCheckoutFiles` yang dideklarasikan) pada SDK registri yang diterima dan tidak berubah tanpa menyentuh stack lain. Menerima ID commit konsumen SHA-1 (40 heksa) atau SHA-256 (64 heksa) huruf kecil lengkap yang cocok dengan format objek repositori. |
| `omnitron sdk prepare [checkout] --check` | Mengetahui apakah pilihan pengembangan berikutnya memerlukan snapshot pemulihan. Hilangkan `--check` untuk menyimpannya sementara konsumen tetap melayani. |
| `omnitron sdk reconcile --stack <name> --check` | Memeriksa peluncuran SDK yang tercatat terhadap pemiliknya. Hilangkan `--check` untuk mengonfirmasi peluncuran yang telah diakui. |
| `omnitron sdk adopt --stack <name> --check` | Dengan kondisi konsumen berhenti, meninjau berkas saat ini. `--review <digest>` menerima status yang telah ditinjau dan menyimpan percobaan sebelumnya yang tidak pasti dalam riwayat. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Memulihkan atau menyiapkan transisi SDK registri beku yang telah ditinjau dengan artifak rollback eksplisit (memverifikasi ID objek konsumen SHA-1/SHA-256 lengkap; pada transisi pertama tanpa tanda terima SDK sebelumnya, dapat menyimpan satu patch `@omnitron-dev/prism` ter-commit yang tepat untuk rollback di bawah `plan.before.rollbackPatch`; atur `OMNITRON_SDK_INSPECTION_PNPM` ke biner pnpm absolut saat memeriksa proyek lokal setara yang menyematkan pnpm berbeda) |
| `omnitron sdk vendored` | Memulihkan arsip SDK yang di-commit dan memverifikasi integritas lockfile, berkas terinstal, serta paket transitifnya |
| `omnitron sdk recover [--stack <name>]` | Memulihkan byte SDK yang disimpan dan binding dependensi tanpa membangun ulang atau menginstal |

Setiap perintah menerima `--project-dir <path>`. Pilihan pengembang bersifat lokal pada mesin.
Pemantau (watcher) berjalan di latar depan `sdk dev`; menyimpan pilihan tidak membuat
pemantau latar belakang. Biarkan perintah tersebut tetap berjalan atau lanjutkan kembali setelah keluar.

`recover` memerlukan transisi tersimpan dengan kepemilikan berkas yang terverifikasi dan
aplikasi sumber yang berhenti. Dengan `--stack`, perintah ini juga memeriksa stack lokal
yang disebutkan. Perintah ini menolak menimpa suntingan yang tidak terkait atau output yang
kepemilikannya tidak tercatat sebelum build atau instalasi yang terhenti. Pemulihan hanya
mengembalikan byte dan binding; perintah ini tidak me-restart aplikasi atau mensertifikasi
kesiapannya. Periksa `sdk status` dan status stack yang telah ditinjau sebelum melanjutkan pekerjaan.

Mulai Omnitron 0.4.9, `sdk status` juga memverifikasi input build Turbo saat ini,
produsen Node native, dan digest output. Perintah ini melaporkan build terkini hanya
jika semuanya cocok dengan checkpoint build yang tersimpan. Sumber atau dependensi yang
berubah, build yang tidak lengkap, atau checkpoint yang lebih lama memerlukan `sdk dev`
untuk membangun ulang; pemeriksaan tidak pernah menginstal, membangun, atau me-restart aplikasi.

Untuk stack yang menjalankan instalasi SDK registri yang terkonfirmasi, `sdk status --stack`
juga memverifikasi generasi aplikasi baru yang dihasilkan oleh rangkaian pembaruan
runtime `local-sync` yang diterima (menggunakan baseline `registrySdk` baca-saja yang
dilampirkan oleh `runtime update prepare` ketika `registeredPath` yang tertaut terurai ke
`root` fisiknya serta generasi yang melayani, ID pemilik, ID henti tersimpan, dan
inventaris cocok di seluruh tahap prepare, admit, restore, dan accept). `registrySdk`
hanya menjadi bukti baseline untuk `sdk status --stack` — ia tidak pernah mengubah tanda
terima instalasi atau mengotorisasi pemilihan SDK, pemulihan, rekonsiliasi, atau migrasi,
dan tidak dapat diterbitkan oleh rencana yang dibatalkan, rollback, henti/mulai biasa,
`preservationRenewal`, atau checkout yang berubah. Selama retensi SDK, baris progres
melaporkan berkas reguler yang selesai, symbolic link, dan MiB logis paling banyak
sekali setiap 2 detik (dan sekali pada `verify`).

Pemantauan SDK menggunakan Xec Loader untuk observasi sistem berkas. Mulai Omnitron 0.4.9, direktori yang dipantau dan berkas bersama mengikuti graf tugas Turbo; input Turbo menentukan apakah suatu perubahan memerlukan build. Deklarasikan input build di Turbo, termasuk generator dan konfigurasi bersama. Root pemantauan yang tidak didukung atau tidak terbatas menghasilkan kesalahan eksplisit. Penyimpanan atomik terdeteksi, perubahan digabungkan, dan suntingan yang dibuat selama build diproses setelahnya. Output yang dihasilkan dan dependensi yang terinstal tidak memicu loop pembangunan ulang. Pembatalan akan menutup pemantau dan menunggu build yang aktif selesai.
Lihat [pengembangan SDK lokal dan deployment registri](./releases.md#local-sdk-development-and-registry-deployments).

## Manajemen proyek {#project-management}

Sebuah *proyek* adalah satu repositori dengan banyak stack bernama. Daftarkan repositori
sekali; konfigurasi subdirektori menyumbangkan stack ke pemilik tersebut. Lihat
[proyek dan stack](./projects.md) untuk komposisi dan konsolidasi yang aman.

| Perintah | Efek |
| ------- | ------ |
| `omnitron project add <name> <path>` | Mendaftarkan repositori sekali |
| `omnitron project configuration list <project>` | Mencantumkan sumber konfigurasi yang dimiliki |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Mengimpor setiap stack sumber; `--registration` opsional mempertahankan namespace yang lebih lama |
| `omnitron project configuration detach <project> <name>` | Memulihkan sumber yang diimpor sebagai pendaftaran mandiri tanpa me-restart aplikasi |
| `omnitron project topology` (proyek opsional, `--stack <name>`) | Dependensi terkonfigurasi dan peringatan cakupan; mendukung flag global `--json` |
| `omnitron project list` (alias `proj list`) | Mencantumkan proyek terdaftar |
| `omnitron project remove <name>` | Membatalkan pendaftaran (tidak menghapus berkas) |
| `omnitron project scan` | Memindai bootstrap aplikasi dan melaporkan kebutuhan infrastrukturnya |

Alias: `omnitron proj` bekerja sama seperti `omnitron project`.

## Manajemen stack {#stack-management}

*Stack* adalah lingkungan bernama di dalam proyek (nilai umumnya:
`dev`, `staging`, `prod`). Stack membatasi cakupan deployment dan
infrastruktur ke sebagian aplikasi dalam proyek.

| Perintah | Efek |
| ------- | ------ |
| `omnitron stack list [-p project]` (alias `stacks list`) | Semua stack di seluruh proyek (filter dengan `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Buat stack baru (`-t, --type local\|remote\|cluster`, default `local`; `-a, --apps` daftar nama dipisahkan koma atau `all`, default `all`) |
| `omnitron stack delete <project> <stack>` | Hapus stack |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Status per aplikasi di dalam stack (dan opsional menunggu konfirmasi deployment jarak jauh) |
| `omnitron stack progress <project> [stack]` | Observasi transfer jarak jauh terbaru per stack, node, dan aplikasi, termasuk ID operasi serta ID rilis apa pun |
| `omnitron stack diagnose <project> <stack>` | Pemeriksaan prasyarat baca-saja dan perubahan yang direncanakan sebelum memulai |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | Pratinjau atau konfirmasi administrator atas [observasi container yang dipertahankan](#revalidate-local) (`--checkout-restart` menjembatani backend lokal sebelumnya yang berasal dari sebelum adanya pemulihan restart gateway checkout). Membiarkan aplikasi tetap berhenti atau berjalan sesuai kondisi yang ditemukan. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Pratinjau atau konfirmasi administrator untuk [muat ulang Lua gateway lokal](#reload-local-gateway) pada stack working-tree lokal yang sedang berjalan dengan container yang dipertahankan (`--revalidate` memeriksa setelah restart Docker). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Tinjau perubahan gateway lokal setelah cold start tanpa meluncurkan aplikasi.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Ambil rilis yang belum ada dari penyimpanan yang dikonfigurasi, periksa penerimaan target, dan siapkan arsip pada stack lokal atau jarak jauh |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Jalankan stack. Rilis eksplisit menjadi pilihan lokal yang bertahan lama. Pengaktifan berikutnya akan menggunakannya kembali. Dengan `--infrastructure preserve`, `--add-application` / `--return-expansion` menerapkan atau membalikkan ekspansi satu aplikasi. |
| `omnitron stack start <project> <stack> --working-tree` | Jalankan stack lokal yang berhenti dari sumber terdaftarnya dan hapus pilihan rilisnya. Stack khusus rilis menolak opsi ini. |
| `omnitron stack resume <project> <stack>` | Lanjutkan rilis yang dipertahankan pada node dalam penghentian klaster yang telah dikonfirmasi. Hasil parsial dan belum terkonfirmasi keluar dengan nilai bukan nol. Periksa setiap node dalam output `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Periksa setiap target dengan `--dry-run`. Defaultnya menghentikan aplikasi dan container sambil mempertahankan volume. Tambahkan `--keep-infrastructure` untuk menghentikan aplikasi sambil mempertahankan container dan kepemilikan. Gunakan mode dan digest yang sama untuk eksekusi. |
| `omnitron stack runtime <project> <stack>` | Tampilkan detail runtime (container, port) |

Penghentian pemeliharaan khusus aplikasi juga menonaktifkan pelanjutan aplikasi otomatis
dan mempertahankan rilis yang dipilih. Restart backend atau owner tidak menjalankannya
lagi; gunakan `stack start` secara eksplisit. Kedua mode penghentian berbagi izin,
peninjauan, pagar eksekusi, dan tanda terima per node yang sama. Node jarak jauh lama yang tidak dapat
mengonfirmasi retensi akan memblokir persiapan alih-alih menerima fallback yang destruktif.
Lihat [penghentian stack terkonfirmasi](./projects.md#confirmed-stack-stops).

### Setelah restart Docker lokal {#revalidate-local}

Jika container yang sama kembali sehat tetapi generasi yang diamati
berubah, administrator dapat meninjau bukti pada backend yang sedang berjalan.
Hal ini memerlukan stack lokal terdaftar yang memiliki infrastrukturnya sendiri,
alokasi yang dipertahankan, dan persetujuan pengaktifan preserve yang sudah ada.

```bash
omnitron --json stack revalidate sample dev
```

Bandingkan proyek, stack, ID container, dan perubahan pada pratinjau.
Periksa `data.launch` sebelum memutuskan apakah akan mengonfirmasi.

| Apa yang berubah? | `data.launch` | Efek konfirmasi |
| --- | --- | --- |
| Persetujuan masih cocok | `unchanged` | Persetujuan peluncuran yang tersimpan tetap berlaku saat ini. |
| Hanya observasi native yang berbeda | `renew` | Omnitron memperbarui persetujuan menggunakan observasi tersebut. |
| Peluncuran sebelumnya tidak dapat direproduksi dari bukti baru | `separate-review-required` | Pemantauan menerima observasi baru. Peluncuran yang tersimpan tetap tidak berubah. |

Jika pengaktifan memerlukan peninjauan tersendiri, periksa dengan
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Untuk mengonfirmasi, teruskan `data.digest` yang persis sama ke
`omnitron stack revalidate sample dev --review <digest>`. Tindakan ini memeriksa
container kembali. Container pengganti atau perubahan owner, konfigurasi,
maupun binding ingress akan memblokir konfirmasi. Tidak satu pun dari langkah ini yang menjalankan aplikasi,
menyediakan container, memilih rilis, atau menjalankan migrasi.

### Memuat ulang modul Lua gateway lokal {#reload-local-gateway}

Pada stack working-tree lokal yang sedang berjalan dan dimiliki secara independen dengan container
gateway yang dipertahankan, administrator dapat meninjau dan memuat ulang satu file
`lua/*.lua` yang ada (mode `0644`) yang berubah di antara dua commit Git 40 karakter
yang berbeda tanpa menghentikan aplikasi atau mengganti container.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

Pratinjau membaca kedua commit dari objek Git lokal, memverifikasi bahwa HEAD, indeks Git,
dan file terpasang yang aktif cocok dengan `--to`, memvalidasi empat mount gateway
baca-saja (`nginx.conf`, `docker-entrypoint.sh`, `maintenance.html`, `lua`),
dan mengembalikan `operation: "reload"` (atau `"adopt"` ketika muat ulang yang dikonfirmasi
sebelumnya hanya menunggu rekonsiliasi monitor) beserta `digest` SHA-256 64 karakter.
Konfirmasi dengan `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Muat ulang menguji konfigurasi OpenResty, mencatat tanda terima intensi privat di bawah
`~/.omnitron/gateway-reloads/<container-id>/checkout.json`, mengirimkan satu sinyal `HUP`,
menunggu worker pengganti di bawah master yang sama, dan memperbarui persetujuan pengaktifan
yang tersimpan hanya ketika `launch` bernilai `renew`. Jika pengakuan RPC hilang
selama konfirmasi, CLI keluar dengan nilai bukan nol disertai `outcome: "unknown"` dan tidak
mencoba ulang secara otomatis; periksa stack dan jalankan pratinjau lagi sebelum mengambil tindakan lain.

Untuk stack lokal yang dinonaktifkan, gunakan `--retained-stop <uuid>` bersama penghentian `--keep-infrastructure` yang sedang selesai saat ini (penghentian cold gateway tanpa monitor infrastruktur aktif yang berjalan akan menetapkan `coldGateway: true` di `stack stop --keep-infrastructure --dry-run` serta memerlukan konfirmasi inventaris independen dan `--review <digest>` eksplisit, dengan mencatat `retainedGatewaySha256`). `--revalidate` dan `--retained-stop` bersifat saling eksklusif, dan `--retained-stop` harus berupa UUID v4 huruf kecil. Periksa setiap ID container yang dipertahankan, waktu mulai, dan hash Lua. Pertahankan commit dan UUID penghentian yang sama saat menambahkan `--review <digest>`. Pratinjau dan konfirmasi melaporkan `savedStart: null` dan `launch: "separate-review-required"`. Aplikasi tetap berhenti. Tanda terima gateway tidak mengotorisasi SDK, pencadangan, atau migrasi basis data.

### Memulai ulang dengan infrastruktur yang dipertahankan {#restart-with-preserved-infrastructure}

Untuk rilis yang dipertahankan, periksa pengaktifan preservasi sebelum eksekusi:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Setelah penghentian yang telah ditinjau, gunakan digest yang dikembalikan untuk pengaktifan persis tersebut:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Pengaktifan preservasi memeriksa ulang penerimaan rilis dan bukti infrastruktur native.
Pengaktifan ini melewati penyediaan, penyiapan, migrasi, unggahan statis, dan penyediaan
lingkungan; ketidakcocokan akan menolak pengaktifan. Perubahan runtime atau jalur terpasang
dapat membatalkan digest sebelumnya sehingga memerlukan peninjauan baru.

`stack stop --keep-infrastructure` secara persisten memilih kebijakan preservasi. Pengaktifan biasa
atau autostart tidak dapat menggantikannya secara diam-diam dengan rekonsiliasi. `--infrastructure reconcile`
eksplisit merupakan operasi penyediaan, penyiapan, dan migrasi yang ditinjau secara terpisah.
Lihat [kepemilikan infrastruktur](./infrastructure.md#infrastructure-ownership)
untuk batasan tanggung jawabnya.

Sebelum pengaktifan pertama atau setelah mengubah lingkungan:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Laporan yang sama muncul di bawah **Stacks → Diagnose** di Console. JSON menyertakan
`checkedAt`, `durationMs`, `status`, `checks` terstruktur, dan cakupan `deferred`
eksplisit. Kode keluar `0` berarti pemeriksaan prasyarat lolos, kemungkinan dengan pembuatan/unduhan
yang direncanakan; `1` berarti ditemukan penghalang; `2` berarti bukti tidak lengkap
atau permintaan gagal. Pemeriksaan prasyarat yang berhasil tidak mensertifikasi migrasi basis data
atau pengaktifan aplikasi. Tidak ada penyediaan atau migrasi yang dilakukan.

Pemeriksaan Docker lokal mencakup kepemilikan container yang dideklarasikan, perubahan spesifikasi,
kesehatan, ketersediaan image dan named-volume, bind mount, serta konflik port host.
Pemeriksaan host target jarak jauh tetap tidak lengkap secara eksplisit; `infra inspect` dan
`node check` memberikan bukti pelengkap. Konfigurasi proyek adalah konfigurasi yang dimuat
oleh daemon; muat ulang setelah mengedit file konfigurasi proyek.

### Memindahkan stack yang berhenti ke node yang telah ditinjau {#move-a-stopped-stack}

| Perintah | Apa yang ditetapkan |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Tangkap deklarasi deployment portabel pada mesin build yang memenuhi syarat. |
| `omnitron stack review-host-bindings <project> <stack>` | Baca konfigurasi host publik dan digest unit untuk rilis serta penerima. |
| `omnitron host-config attest <profile>` dan `omnitron host-config receive <ticket>` | Buktikan konfigurasi privat yang terpasang dan otorisasi instalasi pasif berumur pendek pada penerima Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Pasang konfigurasi host yang telah ditinjau menggunakan tiket penerima. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Periksa subaddress mainnet Monero yang diterbitkan terhadap dompet menggunakan sidik jari bergaram yang dibaca dari input standar. |
| `omnitron stack select-placement <project> <stack> [--from-node <id>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Tinjau rilis dan penerima stack yang berhenti. Meneruskan digest yang dikembalikan ke `--review` mencatat penempatan tersebut (konfirmasi peluncuran dengan `stack confirm-start --journal-run <ids...>`). |

Keputusan penempatan mengidentifikasi tujuannya. Verifikasi kesehatan runtime dan data aplikasi setelah peluncuran. [Siklus hidup rilis](./releases.md)

## Siklus hidup aplikasi {#app-lifecycle}

`omnitron watch` mengontrol observasi sumber untuk satu aplikasi. Gunakan `omnitron watch status <app>` untuk memeriksa pendaftarannya (mencetak `Source build <state> · attempt <N> · accepted <N|none>` jika tersedia), `omnitron watch suspend <app>` untuk menahannya sementara proses berjalan, dan `omnitron watch resume <app> <receipt>` untuk memulihkan pendaftaran tersebut bagi perubahan di masa mendatang.

Perintah-perintah ini menerima argumen `[app]`. Tanpa argumen aplikasi, perintah beroperasi pada **semua** aplikasi yang dikelola.

`start`, `stop`, dan `restart` hanya menghasilkan output teks serta menolak `--json` dan `OMNITRON_OUTPUT=json` sebelum memulai tindakan. Gunakan `omnitron list --json` untuk mengamati status aplikasi hasil tindakan secara terstruktur.

| Perintah | Efek |
| ------- | ------ |
| `omnitron start [app]` | Memulai aplikasi bernama tertentu melalui daemon yang sedang berjalan. Start untuk seluruh armada juga dapat memulai daemon yang berhenti. |
| `omnitron stop [app] [-f]` | Menghentikan aplikasi yang dipilih. Berikan `--force` untuk meminta penghentian paksa. |
| `omnitron restart [app]` | Hentikan + mulai |
| `omnitron reload [app]` | Memuat ulang child yang disupervisi secara berurutan untuk aplikasi bootstrap bernama tertentu, dan berhenti pada kegagalan child pertama, perubahan identitas, atau batas waktu health 30 detik. Aplikasi klasik akan dimulai ulang. Perintah massal saat ini menjalankan mulai ulang penuh. |

Gunakan nama aplikasi lengkap seperti `omnitron start project/test/api` atau `omnitron stop project/test/api` untuk membatasi permintaan pada satu grup proses. Aplikasi yang sudah ada menggunakan definisi peluncuran yang terdaftar, termasuk setelah pemuatan ulang proyek. Nama pendek yang dipakai bersama oleh dua stack mengharuskan operator memilih nama lengkapnya. Ketika handle terdaftar tidak ada, start dan restart menerima deklarasi dari proyek dan stack yang cocok. Jika start aplikasi bernama tidak dapat menjangkau daemon, perintah akan keluar dengan error. Memulai daemon dengan `omnitron up` juga dapat memulai stack yang dikonfigurasi. Gunakan `omnitron stop all` untuk menargetkan setiap aplikasi yang dikelola. Operasi-operasi ini memerlukan daemon yang responsif. Selalu konfirmasi status aplikasi yang teramati dengan `omnitron list --json` setelah muncul pesan daemon tidak tersedia atau koneksi terputus alih-alih mencoba ulang secara membabi buta. Gunakan `omnitron down` untuk mematikan daemon secara eksplisit.

`stop` bernama mengontrol grup proses saat ini; tindakan ini **tidak** menyimpan pengecualian aplikasi secara permanen pada stack yang diaktifkan. Start stack berikutnya atau pemulihan saat boot dapat menjalankan aplikasi tersebut kembali. Jangan gunakan tanda terima stop yang berhasil sebagai jaminan bahwa sebuah port atau identitas beban kerja tetap tersedia untuk penggantinya. `stack stop` mencatat intensi tahan lama untuk **seluruh stack**; perintah ini bukan pengganti untuk mengecualikan satu aplikasi sementara aplikasi sekerabatnya tetap aktif. [Kontrak pemilik terlingkup](./backend-handoff.md#owner-compatibility) menyediakan pembatas tingkat rendah, tetapi siklus hidup per-aplikasi publik belum mengekspos jaminan tersebut.

## Informasi {#information}

| Perintah | Efek |
| ------- | ------ |
| `omnitron list` (alias `ls`) | Satu baris per aplikasi, lalu satu baris per proses topologi |
| `omnitron status` | Ringkasan menyeluruh daemon (aplikasi, uptime, leader, infrastruktur) |
| `omnitron config [--json]` | Mencetak konfigurasi ekosistem yang telah diselesaikan |
| `omnitron init [--force]` | Menulis proyek awal di direktori saat ini. Menimpa konfigurasi yang sudah ada memerlukan konfirmasi atau `--force` secara eksplisit. |
| `omnitron init --existing --check` | Mempratinjau deklarasi kerangka kerja dan konfigurasi untuk paket atau workspace yang sudah ada. |
| `omnitron init --existing` | Menulis konfigurasi aplikasi dan stack kosong untuk pendaftaran. |

Membatalkan dialog penimpaan dengan Ctrl+C mempertahankan konfigurasi yang ada dan keluar dengan status `130`. Penggantian noninteraktif memerlukan `--force`. Mulai Omnitron 0.4.15, `--automation`, `--database`, dan `--service` memilih kapabilitas independen untuk [proyek awal baru](./projects.md#choose-a-project). Untuk workspace yang sudah ada, ikuti [panduan pendaftaran](./projects.md#bring-an-existing-project).

**Membaca baris child pada `omnitron list`.** Setiap baris yang menjorok ke dalam adalah satu entri dari topologi proses aplikasi, dan dua kolomnya menyampaikan informasi yang tidak dapat diwakili oleh satu angka saja.

Sebuah entri pool — yang mendeklarasikan `instances > 1` — menjalankan beberapa proses dan barisnya mencetak salah satu PID mereka, sehingga baris tersebut juga mencetak jumlah worker aktifnya: `transform (worker) ×2`. Ketika jumlah tersebut menyimpang dari apa yang dideklarasikan topologi, jumlah itu ditampilkan sebagai `×1/2` berwarna kuning; `doctor` melaporkan penyimpangan yang sama sebagai temuan.

`RST` menampilkan `-`, bukan `0`, ketika tidak ada yang menghitung restart baris tersebut. Supervisor menyimpan hitungan restart per child, dan sebuah pool bukanlah child dari supervisor, sehingga untuk baris pool jawaban yang akurat adalah bahwa hal tersebut tidak dilacak. `0` akan membuat "tidak pernah di-restart" dan "tidak dihitung" tampak identik.

`UPTIME` adalah uptime dari proses yang PID-nya dicetak pada baris tersebut — bukan milik aplikasinya. Child yang di-restart satu jam lalu di bawah aplikasi yang telah berjalan selama seminggu akan terbaca satu jam.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Perintah ini menggunakan kolektor terbatas yang sama seperti Console **System**. Node bernama tertentu dikueri melalui mesh terautentikasi. JSON menyertakan target, waktu pengumpulan, kelengkapan, dan snapshot lengkap. Periksa `snapshot.unanswered` untuk melihat kegagalan per kolektor. Kode keluar 1 menunjukkan pembacaan yang tidak tersedia, usang, atau parsial, atau jam host yang terlalu jauh mendahului. JSON tetap berisi setiap pengukuran yang berhasil.

Start stack juga mengekspos hasilnya dalam format JSON. `outcome: "confirmed"` mensyaratkan stack sedang berjalan, setiap aplikasi yang dilaporkan berstatus online, dan tidak ada infrastruktur atau node yang hilang. Balasan parsial menyertakan resource yang terdampak dan menetapkan kode keluar 1. Batas waktu transport membiarkan hasilnya tidak terkonfirmasi. Periksa stack dan riwayat deployment sebelum mengulangi permintaan.

## Pemantauan {#monitoring}

Mode residen menggunakan layanan guardian owner dan backend yang independen. Lihat [penggantian backend](./backend-handoff.md#independent-os-supervision) untuk persiapan, pemulihan crash, cakupan sistem, dan batasan kegagalan owner.

### `omnitron logs [app]` {#omnitron-logs-app}

Memantau log secara langsung. Hilangkan `[app]` untuk membaca log milik daemon sendiri.

| Opsi | Efek |
| ------ | ------ |
| `-f, --follow` | Melakukan stream entri baru |
| `-n, --lines <N>` | Menampilkan N entri terakhir (default `50`) |
| `-l, --level <lvl>` | Tingkat keparahan minimum untuk `trace`, `debug`, `info`, `warn`, `error`, atau `fatal`. Gunakan `unknown` atau level yang didefinisikan aplikasi untuk pencocokan persis. |
| `-g, --grep <pattern>` | Memfilter berdasarkan regex pesan |
| `--file` | Membaca dari file log (fallback otomatis saat daemon offline) |
| `--node <name-or-id>` | Membaca catatan tereplikasi dari satu node jarak jauh terdaftar; tidak pernah melakukan fallback ke file lokal |

Gunakan handle aplikasi lengkap untuk diagnostik produksi:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` me-resolve nama node atau prefiks ID unik melalui registri dan menggunakan kontrak `OmnitronLogs.streamLogs` yang sama dengan Console. `--node` dan `--file` saling eksklusif. Hilangkan `--node` untuk mesin lokal. Output JSON mencatat sumber dan node; hasil yang kosong tidak membuktikan bahwa tidak ada permintaan yang terjadi.

### `omnitron monit` {#omnitron-monit}

Dasbor terminal interaktif yang menampilkan status per-proses secara langsung, CPU, memori RSS, dan jumlah restart. Tekan `q` untuk keluar; menolak `--json`.

### `omnitron health [app]` {#omnitron-health-app}

Laporan health gabungan daemon dan aplikasi dari indikator `titan-health`. Hilangkan `[app]` untuk ringkasan daemon lengkap; mendukung `--json` dan keluar dengan nilai bukan nol ketika status keseluruhan terdegradasi atau tidak sehat.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Snapshot CPU saat ini, memori, latensi, penghitung RPC, dan konfirmasi penyimpanan metrik (`storage.status`). Mendukung `--json`.

| Opsi | Efek |
| --- | --- |
| `--local-postgres-waits` | Memeriksa wait agregat, penghitung tabel, `databaseBytes` seluruh database, ukuran relasi (`metrics_samples`, `logs`, `sync_ingested`), serta ukuran/pemindaian indeks `metrics_samples` menggunakan profil PostgreSQL control-plane lokal |

### `omnitron telemetry reset` {#telemetry-reset}

Administrator dapat mereset metrik dan log operasional secara terpisah di CLI atau Console.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Administrator dapat mempratinjau ukuran riwayat yang dipilih dengan `--dry-run` (nilai default). `--scope` menerima `metrics`, `logs`, atau `both`. `--review` dan `--receipt` memerlukan UUID v4 huruf kecil dan tidak dapat digabungkan satu sama lain atau dengan `--dry-run`; flag `--scope`, `--review`, atau `--receipt` yang duplikat serta argumen posisional berlebih akan ditolak. Reset menghapus riwayat tersebut secara permanen untuk semua aplikasi di database PostgreSQL controller (`public.metrics_samples` dan/atau `public.logs`), termasuk salinan yang disinkronkan. Catatan audit, tanda terima sinkronisasi, file log, cadangan, dan database jarak jauh tetap utuh. Entri yang antre atau entri baru dapat muncul setelah reset.

Konfirmasi satu kali dengan `--review <uuid>` pada sesi dan cakupan yang sama dalam waktu dua menit. Kegagalan validasi pra-mulai melaporkan `outcome: "not-started"`. Jika respons konfirmasi hilang, CLI keluar dengan status `1` dan mengembalikan `{ scope, outcome: "unknown", receiptCommand }`; periksa `--receipt <uuid>` dengan cakupan yang sama alih-alih mengulangi reset.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Memeriksa health yang dilaporkan aplikasi, kesiapan yang dideklarasikan, dan ketersediaan HTTP/TCP. Proses yang hidup atau HTTP 200 tidak dapat mengesampingkan pemeriksaan aplikasi yang gagal. Tanpa nama aplikasi, pemeriksaan mencakup setiap aplikasi lokal dan infrastruktur stack yang dideklarasikan.

Gunakan `omnitron --json health-check [app]` untuk laporan terstruktur yang sama. Baik mode manusia maupun JSON keluar dengan status 1 ketika ada pemeriksaan yang terdegradasi atau tidak sehat; output JSON mempertahankan setiap pemeriksaan individual beserta alasannya.

### `omnitron discover` {#omnitron-discover}

Memindai kontainer Docker lokal dan host SSH terdaftar melalui `OmnitronDiscovery.scanAll` untuk memunculkan proses dan kontainer yang dikelola Omnitron yang belum dilacak di registri. Berguna saat mengadopsi armada yang sudah ada.

## Penskalaan {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Mengubah ukuran satu pool proses yang dideklarasikan pada aplikasi bootstrap yang sedang berjalan. Nama proses wajib disertakan; aplikasi klasik dan proses singleton tidak dapat diubah ukurannya. Jumlahnya harus berupa bilangan bulat aman positif. Pool tetap menerima nilai 1 hingga `maxInstances` yang dikonfigurasi (ukuran yang dideklarasikan jika tidak ada maksimum yang dikonfigurasi). Pool otomatis mempertahankan ukuran awal yang dideklarasikan sebagai nilai minimum dan menggunakan nilai maksimum yang dikonfigurasi, atau empat kali ukuran awalnya jika dihilangkan.

Tindakan ini mengubah keanggotaan runtime hingga restart berikutnya. Konfigurasi aplikasi tidak ditulis ulang; restart akan memulihkan ukuran yang dideklarasikan, dan penskalaan otomatis tetap aktif. Hasilnya melaporkan jumlah teramati dari pool yang dipilih. Untuk agen, `omnitron --json scale <app> <count> --process <name>` mengembalikan permintaan, observasi, dan `lifetime: "until-restart"`. Jika permintaan yang dikirim mengalami batas waktu atau hasilnya tidak diketahui, periksa pool tersebut sebelum mencoba ulang.

Owner harus mengumumkan `processPoolResize@1`. Owner yang lebih lama menolak permintaan tanpa mengubah aplikasi. Memperbarui backend saja tidak menambahkan kapabilitas ini ke owner yang sedang berjalan.

## Diagnostik {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Satu pemeriksaan menyeluruh atas seluruh instalasi, yang melaporkan masalah
beserta bukti yang mengidentifikasinya dan perintah yang memperbaikinya.

Perintah ini membaca basis data secara langsung alih-alih melalui daemon,
karena daemon yang skemanya telah hilang tetap dapat menjawab RPC
dengan baik.

**Apa yang diperiksa.** Setiap `id` temuan diawali dengan area
asalnya, sehingga tabel ini merupakan daftar yang sama dengan yang digunakan oleh output:

| Area | Yang diperiksa |
| ---- | ---------------- |
| `daemon` | Apakah daemon merespons, seberapa cepat, apakah baru saja dimulai ulang, dan apakah sedang mengagregasi metrik |
| `app` | Aplikasi terkelola beserta sub-prosesnya, serta port yang diklaim terhadap port tempat aplikasi merespons |
| `disk` | Ruang kosong pada sistem berkas instans serta kesehatan RAID Linux atau NVMe. [Periksa peringatan penyimpanan](./diagnostics.md#host-storage-health). |
| `infra` | Kontainer infrastruktur, kesegaran probe bawaannya (`infra.health-probe`), margin kapasitas penyimpanan/MinIO (`infra.minio-capacity`, `infra.storage-reserve`, `infra.volume-capacity`, `infra.volume-comparison`), port yang dipublikasikan, dan kontainer yang terlepas dari stack |
| `db` | Keterjangkauan, tabel yang dibutuhkan daemon, migrasi yang tertunda, serta ukuran/pembengkakan tabel pada `public.logs` dan `public.metrics_samples` (termasuk usia baris tertua dan panduan untuk mempratinjau `omnitron telemetry reset --scope <metrics\|logs> --dry-run`) |
| `build` | Sumber yang lebih baru daripada hasil build-nya, sumber yang belum pernah di-build, dan daemon yang lebih lama daripada build yang sedang dijalankannya |
| `webapp` | Apakah konsol sedang disajikan dan apakah proxy-nya menjangkau daemon |
| `logs` | Satu pesan yang mendominasi galat hari itu; pengulangan yang mendominasi sementara tidak ada satu pesan pun yang mendominasi; baris yang disimpan dua kali; operasi yang dicoba ulang tanpa batas |
| `alerts` | Aturan peringatan yang diaktifkan yang ekspresinya tidak pernah dapat terpicu |
| `metrics` | Apakah ada pembacaan CPU atau memori yang masuk sama sekali |
| `project` | Konfigurasi setiap proyek yang terdaftar, dibaca dari berkas alih-alih dari daemon |
| `auth` | Metode RPC mana yang merespons tanpa kredensial, dan apakah daemon dapat dijangkau dari luar host ini |
| `doctor` | Pemeriksaan yang gagal karena masalahnya sendiri, sehingga celah tidak pernah tersembunyi |

| Opsi | Efek |
| ------ | ------ |
| `--json` | Output yang dapat dibaca mesin (lihat di bawah) |
| `--volumes-only` | Periksa volume yang terpasang sesuai permintaan (dikelompokkan berdasarkan sidik jari soket, perangkat, dan ID sistem berkas, untuk mendeteksi `capacityVaries`) |
| `--compare-volumes <file>` | Bandingkan pengamatan volume yang terpasang saat ini dengan snapshot JSON `--volumes-only` yang tersimpan |

Kode keluar adalah `1` apabila ada temuan dengan tingkat keparahan `error`, sehingga
dapat berfungsi sebagai gerbang CI.

**Apa arti "tidak ada masalah ditemukan".** Pemeriksaan yang tidak dapat dijalankan
dilaporkan secara terpisah dari pemeriksaan yang berjalan dan tidak menemukan apa pun:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Basis data yang tidak dapat dijangkau akan menggagalkan lima pemeriksaan sekaligus, dan
daemon yang tidak merespons akan menggagalkan tujuh pemeriksaan. Tanpa bagian tersebut,
celah yang tersembunyi dan hasil yang bersih akan tercetak identik, padahal keduanya
mengarahkan operator ke arah yang berlawanan.

Pada `--json`, pembedaan yang sama berupa dua bidang:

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

`ok` berarti "tidak ada yang ditemukan"; `complete` berarti "semuanya
telah diperiksa". Gerbang yang hanya membaca `ok` tidak dapat membedakan
instalasi yang sehat dari instalasi yang belum diperiksa.

Temuan membawa `id` yang stabil — `db.unreachable`,
`app.port-unreachable`, `infra.detached`, `build.stale-sources`,
`auth.anonymous-surface`, `logs.retry-loop`,
`project.config-unloadable`, dan seterusnya. Entri `skipped` menyebutkan
id yang seharusnya dilaporkan oleh pemeriksaannya, atau `prefix.*` apabila suatu pemeriksaan
melaporkan beberapa temuan.

`project.config-unloadable` perlu Anda ketahui sebelum Anda
membutuhkannya: daemon menolak untuk berjalan terhadap konfigurasi yang tidak dapat dimuatnya,
alih-alih berjalan tanpa aplikasi, sehingga temuan ini adalah hal yang sama dengan yang akan dilaporkan
oleh `omnitron up` yang gagal di direktori proyek tersebut.
Pemeriksaan ini membaca berkas secara langsung alih-alih menanyakannya ke daemon, karena
daemon yang menyimpan konfigurasi yang dimuat berjam-jam lalu tidak dapat memberi tahu Anda
bahwa berkas tersebut telah disunting sejak saat itu.

### `omnitron storage roots` {#omnitron-storage-roots}

Pratinjau atau simpan identitas sistem berkas lokal instans (`device` + `inode`) untuk
reservasi batch penyimpanan pengontrol opsional (dapat di-seed melalui
`OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT`, dan
`OMNITRON_STORAGE_SCRATCH_ROOT`):

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

Tambahkan `--native` untuk menargetkan host lokal native secara langsung. Pada daemon master
terkelola dengan root virtual yang dikonfigurasi, root ini juga mengaktifkan
[perlindungan cadangan metrik pengontrol](./observability.md#virtual-host-reserve-protection).
Lihat [Root penyimpanan dan reservasi batch](./infrastructure.md#storage-roots-and-batch-reservations).

### `omnitron inspect <app>` {#omnitron-inspect-app}

Diagnostik mendalam untuk sebuah aplikasi — layanan yang diekspos, rincian
memori, permintaan yang tertunda.

| Opsi | Efek |
| ------ | ------ |
| `--graph` | Render grafik dependensi DI langsung alih-alih memori/layanan |
| `--format <mermaid|dot|json>` | Format grafik (bawaan `mermaid`) |
| `--focus <token>` | Batasi grafik ke satu token + closure-nya |
| `--direction <ancestors|descendants|both>` | Arah closure (bawaan `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Panggil metode RPC pada aplikasi terkelola:

```bash
omnitron exec api users findById u_42
```

Argumen diuraikan sebagai JSON jika terlihat seperti JSON, jika tidak maka
sebagai string.

### `omnitron env <app>` {#omnitron-env-app}

Tampilkan variabel lingkungan yang telah diselesaikan untuk suatu aplikasi (setelah menggabungkan penimpaan proyek,
stack, dan per-aplikasi) dengan nilai rahasia disensor secara bawaan. Mendukung
`--json`.

| Opsi | Efek |
| --- | --- |
| `--reveal` | Tampilkan nilai rahasia dalam teks jelas (khusus `admin`; memanggil `OmnitronDaemon.revealEnv` dan mencatat entri pada jejak audit) |

## Daemon jarak jauh {#remote-daemons}

Gunakan [pemeriksaan peran dan proses](#check-a-running-node) yang sama untuk node lokal dan jarak jauh.

| Perintah | Efek |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Daftarkan remote (port bawaan `9700`) |
| `omnitron remote remove <alias>` | Hapus pendaftaran |
| `omnitron remote list` | Tampilkan daftar remote yang terdaftar |
| `omnitron remote status <alias\|uuid> [--health]` | Periksa peran yang berjalan, pengamatan pemilik, dan proses aplikasi berdasarkan alias atau UUID node terdaftar yang tepat (berikan `--health` untuk menyertakan kesehatan daemon/aplikasi saat ini beserta kode kegagalan terbatas) |

## Operasi armada {#fleet-operations}

Agregasi di seluruh remote (dan daemon lokal).

| Perintah | Efek |
| ------- | ------ |
| `omnitron fleet status` | Status di seluruh armada |
| `omnitron fleet health` | Kesehatan di seluruh armada |
| `omnitron fleet metrics` | Metrik teragregasi di seluruh armada |
| `omnitron fleet list` | Tampilkan daftar anggota armada beserta kesegaran heartbeat dan revisi placement-hold yang aktif |
| `omnitron fleet drain <member-id> [--apply]` | Pratinjau (bawaan) atau pasang placement hold endpoint-tepat; proses yang sedang berjalan tetap aktif |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | Pratinjau atau hapus placement hold apabila anggota memiliki heartbeat yang segar (`<= 30s`) dan revisi yang cocok |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | Pratinjau atau hapus placement hold pada anggota yang offline dan tandai sebagai offline (`admin`) |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | Verifikasi kumpulan aset statis lokal yang telah dipublikasikan sebelumnya terhadap byte permintaan dan tanda terima yang disematkan |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | Amati transisi sistem Linux secara langsung tanpa menghentikan beban kerja |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | Jalankan atau periksa transisi sistem Linux (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `status`) |

Untuk sistem Linux yang terdaftar, ikuti [pengiriman dan transisi](./cluster.md#linux-system-delivery).
Untuk aset aplikasi, lihat [penyiapan dan publikasi gateway](./releases.md#prepare-gateway).

## Klaster (pemilihan pemimpin) {#cluster-leader-election}

| Perintah | Efek |
| ------- | ------ |
| `omnitron cluster status` | Otoritas terkonfirmasi, alasan, kesegaran lease, epoch, dan operasi yang dipagari penerima. Mendukung `--json` |
| `omnitron cluster step-down` | Lepaskan lease saat ini sebagai administrator |

Operasi klaster memerlukan `cluster.enabled: true` pada
konfigurasi daemon.

## Rahasia (terenkripsi saat tersimpan) {#secrets-encrypted-at-rest}

| Perintah | Efek |
| ------- | ------ |
| `omnitron secret set <key>` | Simpan rahasia menggunakan input terminal tersembunyi atau stdin |
| `omnitron secret set <key> --stdin` | Input stdin eksplisit untuk otomatisasi |
| `omnitron secret get <key>` | Baca rahasia yang telah didekripsi |
| `omnitron secret list` | Tampilkan daftar semua kunci (nilai disembunyikan) |
| `omnitron secret delete <key>` | Hapus rahasia |
| `omnitron secret sync-probe-netrc <name> --key <key>` | Wujudkan atau rotasikan `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` di dalam `0700`) secara atomik dari satu rahasia JSON vault `{ "user", "password" }` untuk [pemeriksaan kesehatan JSON-RPC terbatas](./infrastructure.md#bounded-jsonrpc-probes) |

`secret sync-probe-netrc` terhubung ke pengontrol lokal aktif yang dipilih,
melakukan satu kali pembacaan vault, memvalidasi `<name>` (`^[a-z0-9][a-z0-9_-]{0,62}$`) dan
token kredensial ASCII yang dapat dicetak (menolak `"`, `#`, `\`, dan `:` pada `user`),
menserialisasi penulis konkuren melalui direktori staging `.{name}.pending` `0700`,
melakukan `fsync` pada berkas dan direktori induknya, lalu mengganti nama `health.netrc`
ke tempatnya secara atomik. Perintah ini menolak symlink, hardlink, berkas yang tidak terkelola, mode/UID yang salah, atau
ukuran > 4096 byte; penulis yang terinterupsi akan meninggalkan `.{name}.pending` yang memblokir
sinkronisasi baru hingga operator memverifikasi proses yang keluar dan membersihkan direktori staging. Pasang
direktori induk secara baca-saja ke dalam kontainer alih-alih mengikat berkasnya secara langsung.

Daemon menyimpan amplop terenkripsi dalam penyimpanan state SQLite miliknya;
`~/.omnitron/secrets.enc` sebelumnya merupakan sumber migrasi lama. Daemon yang sedang berjalan memegang kepemilikan
penulisan ke vault. Penulisan RPC yang ditolak tidak pernah beralih menjadi mengubah berkasnya secara langsung.

Kosongkan nilai untuk memasukkannya tanpa echo di terminal, atau berikan melalui sumber
aman di stdin. Input dibatasi hingga 64 KiB; satu LF atau CRLF terakhir akan dihapus.
Input kosong dan sumber posisional/`--stdin` yang saling bertentangan akan ditolak. Nilai
posisional tetap kompatibel, tetapi memicu peringatan karena riwayat shell dan argumen
proses dapat mengeksposnya. `secret get` sengaja mencetak nilainya; gunakan
hanya apabila output tersebut memang diinginkan.

Simpan referensi di konfigurasi proyek, misalnya
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Referensi membatasi
aplikasi mana yang menerima nilai tersebut. Jangan menaruh kredensial di berkas sumber,
bundel frontend, atau argumen perintah. Enkripsi saat tersimpan tidak menghilangkan
keharusan untuk melindungi frasa sandi vault, cadangan state, dan akun host.

Deployment jarak jauh mengirimkan konfigurasi yang telah diselesaikan dan lingkungan migrasi melalui
kanal stdin SSH milik Xec, alih-alih menyematkan kredensial dalam argumen perintah.
Lease deployment yang ada tetap memagari operasi tersebut. Konfigurasi node
diwujudkan dalam berkas privat (0600) sehingga aplikasi dapat dimulai ulang secara independen
dari pengontrol; administrator host tersebut dapat membacanya. Output migrasi
menggunakan penyensor diagnostik umum, tetapi aplikasi tetap harus menghindari pencetakan
nilai rahasia itu sendiri. Migrasi yang gagal atau terinterupsi tidak dicoba
ulang secara otomatis: periksa ledger-nya sebelum memutuskan apakah akan menjalankannya lagi.

## Deployment {#deployment}

### Deployment proyek — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` mengeksekusi pipeline deployment satu langkah yang terdaftar
(diperiksa terhadap `OMNITRON_DEPLOYMENT_TARGET` — lihat
[Verifikasi tanda terima deployment](./releases.md#deployment-target)) atau penggantian
rilis imutabel native yang telah ditinjau:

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

Anda juga dapat melakukan deploy atau roll back rilis yang sudah dibangun secara langsung melalui
`omnitron stack start <project> <stack> --release <id>`. Kembali ke rilis sebelumnya
menggunakan alur kerja tertinjau yang sama dengan ID sebelumnya. Untuk stack lokal,
lihat [Sematkan stack lokal](./releases.md#pin-a-local-stack).

`omnitron deploy app` dan `omnitron rollback` dipertahankan sebagai penolakan: keduanya keluar
dengan status bukan nol tanpa mengubah aplikasi karena jalur per-aplikasi sebelumnya
tidak dapat menginstal versi yang diminta maupun memulihkan artefak sebelumnya. Mutasi
RPC terkait juga menolak sebelum perubahan basis data atau proses dilakukan.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Bangun artefak aplikasi tanpa mengirim atau menjalankannya. Untuk membangun rilis
dengan commit sumber, manifes, dan gerbang validasi, gunakan `omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Menampilkan alamat onion hidden-service Tor untuk setiap kontainer Tor di mesin ini,
atau membatasi ke satu `[project]` dan `[stack]` tertentu. Mendukung opsi global `--json`.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Infrastruktur {#infrastructure}

Mengelola kontainer infrastruktur (Postgres / Redis / MinIO /
kustom) yang diprovisikan per `omnitronConfig.infrastructure` aplikasi.

| Perintah | Efek |
| ------- | ------ |
| `omnitron infra up` | Memprovisikan dan menjalankan semua layanan infra |
| `omnitron infra down` | Menghapus kontainer yang dimiliki oleh konfigurasi mandiri saat ini dan mempertahankan volumenya. Opsi `--volumes` lawas ditolak. |
| `omnitron infra status [--stack <project>/<stack>]` (alias `infra ps`) | Memeriksa host ini, atau meresolusi stack terdaftar dan menampilkan kontainer lokal atau observasi per-node jarak jauhnya. [Membaca inventaris](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Melihat log untuk satu atau semua layanan infra |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Membuka shell PostgreSQL stack lokal atau menjalankan SQL satu kali. Perintah mengembalikan status keluar klien. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Membuka shell Redis stack lokal atau mengeksekusi perintah Redis di basis data yang dipilih. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Dengan `--stack`, meninjau (`--dry-run`), mengeksekusi (`--review` + `--request-id` setelah menghentikan aplikasi dengan `--keep-infrastructure`), atau memeriksa (`--status`) migrasi melalui pemilik stack terdaftar (`OmnitronProject`); tambahkan `--release <id> --ledger <file>` untuk migrasi rilis lokal yang disiapkan dengan ledger per-program. Tanpa `--stack` pada ekosistem mandiri, menjalankan skrip `pnpm run migrate` workspace sesuai urutan dependensi. Lihat [Migrasi basis data](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Membuat ulang kontainer yang dimiliki menggunakan volume yang ada. |

Mutasi infrastruktur langsung memerlukan instalasi mandiri. Untuk proyek yang mendeklarasikan stack bernama, gunakan siklus hidup proyek dan stack untuk memprovisikan atau menghapus kontainer. Node yang terdaftar memerlukan admisi melalui protokol siklus hidup klaster. Operasi kontainer langsung memverifikasi kepemilikan dan menggunakan ID Docker yang teramati sebelum penghapusan.

## Pipeline (Otomasi Xec) {#pipelines-xec-automation}

| Perintah | Efek |
| ------- | ------ |
| `omnitron pipeline check <file>` | Memvalidasi definisi JSON dan graf dependensinya secara offline |
| `omnitron pipeline list` | Menampilkan daftar semua pipeline |
| `omnitron pipeline show <id>` | Memeriksa satu definisi dan revisinya saat ini |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Membuat definisi JSON, atau mengganti revisi yang telah ditinjau tanpa menimpa penyuntingan konkuren |
| `omnitron pipeline prepare <id> --run-id <uuid> [--params-file <file>]` | Menyimpan permintaan tertinjau yang stabil tanpa mengeksekusinya |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Mengklaim dan memulai permintaan yang disiapkan satu kali |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Melanjutkan checkpoint yang telah ditinjau tanpa memutar ulang pekerjaan yang sudah selesai |
| `omnitron pipeline reconcile <runId>` | Memeriksa tanda terima peluncuran jarak jauh tanpa mengirimkan pekerjaan baru |
| `omnitron pipeline run <id> [--params-file <file>]` | Membaca revisi saat ini dan mengirimkannya untuk dieksekusi |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Memeriksa langkah, percobaan, status, output yang disimpan, dan verifikasi tanda terima shell opsional |
| `omnitron pipeline cancel <runId>` | Meminta pembatalan dan menunggu eksekusi yang dimiliki |

Semua metode RPC pipeline memerlukan `admin`. Parameter adalah data, bukan substitusi sumber. Eksekusi yang gagal, dibatalkan, dan terinterupsi menghasilkan kode keluar perintah status bukan nol. Lihat [Otomasi Xec](./automation.md) untuk definisi, batasan, dan perilaku pemulihan.

## Pencadangan {#backups}

| Perintah | Efek |
| ------- | ------ |
| `omnitron backup create [database]` | Mencadangkan satu basis data, atau setiap basis data stack yang disediakan secara lokal jika tanpa argumen |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Mengambil isi objek saat ini dari satu bucket |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Mengambil identitas onion dari satu stack |
| `omnitron backup full` | Mengunjungi basis data stack, bucket MinIO yang dideklarasikan, kunci Tor, dan state daemon di host ini |
| `omnitron backup list` | Menampilkan daftar cadangan beserta ID, stack, target, dan bucket-nya |
| `omnitron backup restore <id>` | Memulihkan ke asal yang tercatat |
| `omnitron backup schedule <target> <cron>` | Menjadwalkan satu basis data, `all` basis data, atau satu kali proses `full` |
| `omnitron backup schedules` | Menampilkan jadwal yang dikonfigurasi, hasil terbarunya, dan eksekusi berikutnya |
| `omnitron backup unschedule <target>` | Menghapus jadwal |

Untuk mengecualikan satu basis data lokal dari proses `all` atau `full` yang berulang, konfigurasikan
[pengecualian basis data terjadwal](./configuration.md#scheduled-database-exclusions)
pada daemon yang memiliki jadwalnya. `omnitron backup schedules` mengidentifikasi
basis data yang hanya tersedia untuk pencadangan manual. Output JSON-nya menyertakan
`scheduledDatabaseExclusions` yang dimuat dan `excludedDatabases` pada setiap proses. Perintah manual
`omnitron backup create catalog/dev/cache` tetap mencadangkan basis data yang dipilih.

Gunakan proyek dan stack secara eksplisit untuk pencadangan sumber daya. Infrastruktur yang tetap dipertahankan
saat penulis aplikasi dihentikan masih tetap dapat dialamatkan. Daemon memverifikasi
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

Proses `full` melaporkan setiap target secara independen, termasuk inventaris bucket yang tidak dideklarasikan
dan kegagalan. Proses ini mencakup sumber daya yang disediakan pada daemon penerima;
proses ini tidak secara otomatis menghubungi daemon jarak jauh. Inventaris bucket MinIO berasal
dari `buckets` yang dideklarasikan oleh stack. Pengambilan artifak secara eksplisit dapat menyebutkan
bucket lain pada layanan yang sama yang telah disediakan.

Isi objek dialirkan melalui pipeline pencadangan bersama dengan konkurensi terbatas.
Setiap operasi memiliki direktori kredensial privat sendiri; kredensial tidak muncul di
argumen perintah host. Snapshot diterbitkan hanya setelah transfer dan validasi arsip.
Perubahan inventaris selama penyalinan, nama objek yang tidak didukung, dan nama
yang berbenturan pada sistem berkas portabel menyebabkan kegagalan eksplisit.

Arsip objek ini mempertahankan byte saat ini, bukan riwayat versi S3, kebijakan,
metadata objek, atau tag. Proses `full` bukanlah snapshot atomik lintas layanan.
Hentikan sementara penulis (quiesce writers) jika konsistensi aplikasi diperlukan. Pemulihan menimpa
kunci yang diarsipkan, membiarkan kunci lainnya tetap utuh, dan memerlukan bucket yang sudah ada. Jika pemulihan
terganggu, rekonsiliasikan tujuan sebelum melanjutkan penulis.

Dump basis data menggunakan berkas staging privat dan satu batas waktu untuk proses lokal,
kompresi, penulisan berkas, dan publikasi. Anggaran waktu transfer basis data bawaan adalah
30 menit per dump atau pemulihan. Konfigurasikan pada setiap daemon, seperti dijelaskan di
[kebijakan pencadangan basis data](./configuration.md#database-backup-policy). Berkas tujuan
dibuat secara eksklusif; berkas yang sudah ada tidak pernah ditimpa. Isi berkas dan
direktori penampungnya disinkronkan sebelum publikasi yang berhasil dikonfirmasi. Jika publikasi
atau pengindeksan tidak dapat dikonfirmasi, berkas tujuan yang lengkap tetap dipertahankan dan galat
menyebutkan berkas tersebut beserta ketidakpastiannya. Periksa jalur tersebut dan indeks cadangan sebelum
mengulangi operasi.

Catatan `.meta.json` historis dihapus hanya setelah indeks SQLite secara tahan lama (durable)
mengonfirmasi identitas dan metadata yang sama. Galat basis data, catatan yang berkonflik, atau
kegagalan penghapusan berkas mempertahankan sumber untuk percobaan ulang nanti. Ini melindungi indeks;
hal ini tidak memverifikasi bahwa suatu arsip dapat memulihkan data aplikasinya.

Permintaan yang gagal, pengambilan parsial, dan proses pengambilan yang kosong mengembalikan status keluar CLI
bukan nol. Mutasi pemulihan dan jadwal memerlukan konfirmasi positif.
Perintah baca membedakan data diagnostik yang hilang dari indeks yang kosong dan tetap
menampilkan stack yang belum tercakup ketika belum ada cadangan atau jadwal. Proses terjadwal yang sebelumnya gagal
tetap muncul sebagai peringatan pada kueri status yang sebenarnya berhasil.

`omnitron backup schedules` melaporkan anggaran waktu transfer basis data yang efektif dan
`databaseFreshness` (`source: 'postgres-index'`, mempartisi basis data PostgreSQL lokal yang terinventarisasi
ke dalam `withinSchedule`, `overdue`, `missing`, `unscheduled`,
`excluded`, `unconfirmed`, ditambah `unreachableStacks` dan `inventoryIncomplete`,
yang juga disertakan dalam `omnitron backup list`) di samping
jadwal dan hasil terakhirnya; `--json` mengembalikan data diagnostik yang sama.
Anggaran waktu yang habis adalah operasi yang gagal, tidak pernah menjadi cadangan parsial yang berhasil.
Pemulihan PostgreSQL mengabaikan berkas startup `psql` pribadi dan berhenti pada galat SQL pertama.
Baik galat SQL maupun batas waktu habis tidak membatalkan (rollback) pernyataan yang sudah diterapkan ke
target: pemulihan bukanlah satu transaksi tunggal. Biarkan penulis tetap berhenti dan
periksa tujuan sebelum memutuskan apakah akan memulihkan lagi atau memulihkan dengan
cara lain.

Keluarnya klien Docker lokal tidak membuktikan bahwa perintah di dalam kontainernya telah
berhenti. Pipeline melaporkan pembersihan yang belum terselesaikan alih-alih mengklaim penghentian.
Anggaran waktu basis data berlaku untuk setiap dump atau pemulihan PostgreSQL pada daemon ini;
transfer S3 dan arsip Tor memiliki batas terpisah. Penimpaan per basis data dan
penghentian eksekusi di dalam kontainer yang terverifikasi belum diimplementasikan.

### Memeriksa dan merekonsiliasi satu operasi {#backup-operation-recovery}

**Tersedia mulai Omnitron 0.4.13.** Perintah-perintah ini mengekspos kontrak operasi
`OmnitronBackups` yang ada. Perintah ini menggunakan tanda terima (receipt) yang sama dengan pengontrol;
tidak ada registri pekerjaan CLI yang terpisah.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` menampilkan daftar percobaan pencadangan dan pemulihan yang belum selesai. Dengan UUID lengkap, perintah ini
membaca percobaan tersebut, termasuk riwayat terminalnya. Pemeriksaan bersifat baca-saja.
Pembatalan dan rekonsiliasi memerlukan administrator dan revisi persis
yang diperiksa. Revisi yang kedaluwarsa akan gagal tanpa mengambil revisi yang lebih baru lalu
mengulangi tindakan.

`reconcile` mengamati eksekusi yang sama; perintah ini tidak pernah mengulangi dump atau pemulihan.
`cancel` meminta pemilik untuk menghentikan percobaan tersebut dan menunggu konfirmasi berbatas waktunya.
Rekonsiliasi yang berhasil dapat mengembalikan cadangan berstatus **gagal** (`failed`): itu berarti eksekusinya yang berhenti
telah dikonfirmasi, bukan berarti sebuah arsip berhasil dibuat. Hasil yang belum selesai atau tidak diketahui
mengembalikan kode keluar bukan nol dan `BACKUP_OUTCOME_UNCONFIRMED`, dengan tanda terima lengkap
di dalam galat JSON. Percobaan yang belum ditinjau tetap mempertahankan klaim sumber dayanya. Kedua perintah tidak mempromosikan
arsip yang tidak lengkap ataupun membuat-buat ID kontainer ketika pembuatannya tidak dikonfirmasi.

Pada backend yang dibangun dengan `982499fb`, transfer basis data yang habis batas waktunya membawa
kode `BACKUP_DEADLINE_EXCEEDED`. Baca `state`-nya sebelum bertindak. Tanda terima `failed`
mengonfirmasi bahwa eksekusi telah berakhir. Tanda terima `unknown` berarti batas waktu
telah berlalu dan eksekusi masih memerlukan rekonsiliasi. UUID operasi menautkan
tanda terima tersebut ke diagnostik daemon beserta fase transfer dan jumlah byte
arsip. Pada build yang lebih lama, periksa proses terjadwal yang cocok atau galat daemon
ketika tanda terima hanya melaporkan `BACKUP_FAILED`.

### Meninjau cadangan yang tidak diketahui {#backup-unknown-review}

**Tersedia mulai Omnitron 0.4.13.** Ketika rekonsiliasi eksekutor tidak dapat memastikan
hasil dari suatu pencadangan basis data, administrator dapat menggunakan `omnitron backup acknowledge`
untuk mengizinkan pencadangan baru tanpa mengklaim bahwa pencadangan lama berhasil, gagal, atau berhenti:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Perintah ini mencatat aktor yang terautentikasi, alasan, stempel waktu, dan revisi yang ditinjau
dalam tanda terima asli. Statusnya tetap `unknown`; tidak ada
bukti penyelesaian atau arsip yang tersertifikasi. Arsip yang ada dan berkas staging yang belum terselesaikan
tetap utuh. ID operasi lama tidak dapat dijalankan lagi. ID cadangan **baru** dapat
mengklaim basis data tersebut, sementara pemulihan dan efek lain pada sumber daya tersebut tetap diblokir
sampai rekonsiliasi natif mengonfirmasi bahwa eksekusi lama telah berhenti atau tidak ada.
Pengontrol menolak peninjauan selama masih memiliki percobaan tersebut atau sedang menyiapkan
serah terima runtime. `backup operations` tetap menampilkan percobaan tidak diketahui yang sudah ditinjau.

Status keluar nol hanya mengonfirmasi bahwa peninjauan telah diterapkan (committed). Setelah respons yang terganggu,
periksa tanda terima asli alih-alih mengulangi keputusan dengan
revisi yang lebih baru. Pembatalan dan rekonsiliasi tetap mempertahankan pemeriksaan hasilnya masing-masing.

Untuk pengontrol sebelum adanya RPC ini, `--offline` menggunakan jurnal operasi yang sama.
Hal ini mengharuskan semua layanan terkelola dihentikan melalui siklus hidup normal,
penonaktifan bersih pemilik yang tercatat beserta bukti proses natif, dan runtime terpilih
yang mendukung peninjauan cadangan. Perintah ini **tidak** menghentikan layanan itu sendiri. Siapkan
jendela pemeliharaan dan rollback sebelum menggunakan jalur ini; perintah online normal
tidak memerlukan penonaktifan pada pengontrol yang mendukungnya.

Setelah peninjauan dicatat, pemilihan runtime, penggantian backend, dan pemulihan
menolak pengontrol yang tidak dapat mempertahankan riwayat dan pembatasan pemulihannya.
Rollback harus mempertahankan backend yang kompatibel, meskipun rilis aplikasi atau
pemilik eksekusi kembali ke versi sebelumnya. Ini adalah keputusan admisi,
bukan perbaikan atas tanda terima eksekusi yang hilang.

Jadwal tetap bertahan setelah daemon dimulai ulang; jadwal tidak berjalan saat daemon mati.
Pengambilan aktif, pemulihan, dan retensi terjadwal memblokir serah terima backend. Persiapan
menjeda penerimaan jadwal, dan serah terima yang dibatalkan mengaktifkan kembali jadwal yang tersimpan.

Omnitron 0.4.9 juga membatasi operasi `OmnitronBackups.deleteBackup`
eksplisit. Penghapusan arsip bersifat asinkron, sehingga penghapusan berkas berukuran besar tidak menghentikan
RPC atau heartbeat. Pemulihan dan penghapusan satu arsip diserialisasikan; arsip yang independen
tetap independen. Penghapusan hanya dikonfirmasi setelah berkas dan
entri indeksnya dihapus. Jika gagal, periksa ID yang dilaporkan sebelum mencoba lagi:
berkas mungkin sudah tidak ada sementara indeks masih menyimpan pembersihan yang belum selesai.
Menampilkan daftar tidak pernah menyelesaikan penghapusan tersebut secara implisit.

## Kubernetes {#kubernetes}

| Perintah | Efek |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Menampilkan daftar pod Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Menskalakan deployment |

## Node (mesin infrastruktur) {#nodes-infrastructure-machines}

Daftarkan mesin fisik / virtual untuk operasi armada dan deployment jarak jauh. Berbeda dengan `remote daemons` — node adalah target SSH yang mungkin menjalankan daemon atau tidak.

| Perintah | Efek |
| -------- | ---- |
| `omnitron node list` (alias `ls`) | Node terdaftar dan konektivitas terakhir yang diamati. `--json` mengembalikan ID lengkap di `data.nodes`. |
| `omnitron node add ...` | Daftarkan node (lihat flag di bawah) |
| `omnitron node update <id> ...` | Perbarui node |
| `omnitron node remove <id>` (alias `rm`) | Hapus node |
| `omnitron node check [id]` | Pemeriksaan konektivitas (semua node jika tidak disebutkan) |
| `omnitron node ssh-keys` | Tampilkan daftar kunci SSH yang tersedia dari `~/.ssh/` |
| `omnitron node reconcile <node>` | Periksa metrik historis yang belum terverifikasi; khusus administrator |
| `omnitron node alert-drill <node> [--reconnect]` | Antrekan dan verifikasi [insiden uji bertanda](./observability.md#alert-drill) dari satu worker terdaftar. Memerlukan administrator. |

Gunakan `omnitron --json node list` untuk otomatisasi armada. Setiap node menyertakan ID lengkap, endpoint, runtime, tag, dan status terbarunya. Status null berarti controller belum memiliki observasi. Perintah yang sama bekerja pada controller versi lebih lama.

Perkakas browser dan CLI yang menginterpretasikan hasil node-check mentah dapat mengimpor
`omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED`, serta tipe `OmnitronCheck` /
`OmnitronFinding` dari `@omnitron-dev/omnitron/node-check`. Fungsi ini mengklasifikasikan
setiap observasi ke dalam `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`
sehingga timeout SSH atau output yang rusak tidak pernah salah dibaca sebagai `not-installed` atau
`not-running`.

Untuk autentikasi kunci SSH, registri node menyimpan referensi file atau kunci privat terenkripsi. Membaca atau mengedit node akan menampilkan **Keep stored key** untuk kunci inline. Mengubah host, port, atau akun SSH node memerlukan pilihan kredensial eksplisit. Kunci inline yang sudah ada dipindahkan ke vault saat startup. Jika vault tidak tersedia, kredensial asli dipertahankan untuk pemulihan dan controller melaporkan migrasi yang tertunda.

`node reconcile` bersifat hanya-baca kecuali `--restore` diberikan. Perintah ini membandingkan sampel
sumber yang disimpan dengan PostgreSQL menggunakan stempel waktu asli, nilai, dan label yang
dinormalisasi. Sampel yang cocok digunakan kembali; sampel yang hilang dipulihkan melalui transaksi
penyimpanan tahan lama Titan. Sumber menerima bukti hanya setelah commit tersebut.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` memiliki nilai default `1` dan menerima `1..2000`; satu halaman berisi maksimal 256 entri
dan 2 MiB. Output JSON menyertakan hitungan, baris sumber yang belum terselesaikan, dan objek
`continuation`. Lanjutkan `after`, `through`, dan `epoch`-nya menggunakan `--after`, `--through`, dan
`--epoch`. Setelah pengakuan (acknowledgement) gagal, coba lagi kursor yang sama. Mengulangi
perbaikan yang sudah selesai tidak membuat sampel baru.

Sumber harus mendukung protokol rekonsiliasi. Node lama tanpa entri yang belum terverifikasi
akan merespons sebagai no-op. Untuk node lama yang memiliki celah data, siapkan pembaruan yang
kompatibel atau maintenance worker yang telah ditinjau; perintah ini tidak mengeksekusi kode SSH
secara diam-diam. Lihat [rekonsiliasi historis](./cluster.md#reconcile-historical-metric-receipts).

### Flag `omnitron node add` {#omnitron-node-add-flags}

| Flag | Wajib | Default |
| ---- | ----- | ------- |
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

Pada `node update`, rahasia tersebut mengikuti metode autentikasi terdaftar milik node kecuali
`--ssh-auth` mengubahnya secara eksplisit. Dengan demikian, node yang sudah diautentikasi dengan
kunci akan menerima frasa sandi kunci tanpa perlu mengulang `--ssh-auth key`.

## Webapp (UI Console) {#webapp-console-ui}

| Perintah | Efek |
| -------- | ---- |
| `omnitron webapp build` | Bangun bundel React + Vite |
| `omnitron webapp start [-f]` | Jalankan Console dan aktifkan autostart; `-f, --force` secara eksplisit mengganti kontainer yang dimiliki oleh instans ini |
| `omnitron webapp stop` | Hentikan Console instans ini dan nonaktifkan autostart |
| `omnitron webapp status` | Baca status kontainer dan alamat yang dipublikasikan |
| `omnitron webapp open` | Buka Console, menjalankannya sementara jika perlu tanpa mengubah autostart |

Omnitron 0.4.13 menyediakan satu siklus hidup Console untuk CLI dan daemon. Start menggunakan
soket administrator lokal milik daemon yang sedang melayani beserta port dan kebijakan publikasi
yang dikonfigurasi. Status dan stop memeriksa Docker secara independen, sehingga backend yang
gagal tidak menghalangi penghentian Console-nya. Pembaruan runtime aktif yang telah ditinjau
memesan perubahan Console hingga tanda terimanya mencapai status terminal.
Operasi siklus hidup lokal ini menggunakan penguncian (locking) asli macOS/Linux.

Kelima perintah tersebut mendukung `--json` global. Output build menyertakan `distPath` dan
`durationMs`; output subproses builder ditangkap. Start melaporkan `running`, `healthy`,
`port`, `url`, dan `autoStart` yang diamati; stop melaporkan `stopped` dan `autoStart`. Nilai
`autoStart` null berarti tidak ada konfigurasi daemon tersimpan untuk diperbarui. Open menunggu
peluncur browser sistem dan melaporkan `browserOpened` serta apakah perintah itu menjalankan
Console terlebih dahulu.

Kesalahan siklus hidup membedakan `outcome: "not-started"` (misalnya, daemon tidak ada),
`"unknown"` (operasi kontainer gagal dan mungkin telah membuat perubahan parsial), dan
`"applied"` (tindakan Console selesai, tetapi langkah berikutnya, seperti membuka browser sistem,
gagal). Hasil applied bukanlah rollback. Periksa `omnitron --json webapp status` sebelum mencoba lagi.


## Basis pengetahuan (MCP) {#knowledge-base-mcp}

| Perintah | Efek |
| -------- | ---- |
| `omnitron kb mcp` | Jalankan server stdio MCP untuk asisten AI |
| `omnitron kb index [--full] [--watch]` | Indeks ulang basis pengetahuan |
| `omnitron kb status` | Kesehatan dan statistik indeks KB |
| `omnitron kb query <question>` | Uji kueri terhadap KB |

## Kode keluar {#exit-codes}

| Kode | Arti |
| ---- | ---- |
| `0`  | Berhasil |
| `1`  | Kegagalan umum (kesalahan RPC, kesalahan konfigurasi, gate gagal, atau pemblokir) |
| `2`  | Daemon tidak dapat dijangkau, `JSON_OUTPUT_UNSUPPORTED`, ketidakcocokan checksum `migrate verify`, atau bukti `stack diagnose` / `release status` tidak lengkap |
| `3`  | Otorisasi gagal |
| `130` | Diinterupsi oleh `Ctrl+C` (`SIGINT`) |

Dikombinasikan dengan output `--json`, ini sudah cukup untuk menjalankan pipeline CI atau
agen mana pun.

## Tips {#tips}

- **`omnitron --json status | jq ...`** — pipe ke jq untuk pemeriksaan apa pun yang dapat
  diskripkan.
- **`omnitron logs my-app -f --grep error`** — persempit follow pada pola yang sering muncul.
- **`omnitron exec my-app users findById '"u_42"'`** — perhatikan string JSON yang dikutip
  untuk argumen tersebut.
- **`omnitron status` sebelum `up`** — memeriksa apa yang sudah berjalan mencegah start ganda
  yang tidak disengaja.
- **`omnitron --json`** dalam alur kerja agen — jangan pernah mengurai output bergaya;
  formatnya tidak stabil.

## Rilis {#releases}

`omnitron release` membangun dan memverifikasi artifak dari commit proyek dan runtime.
Lihat [Rilis dan verifikasi](./releases.md) untuk perintah build, atestasi, transfer
artifact-store, dan retensi.

Gunakan `omnitron release status <project>` untuk melihat status stack saat ini, keterjangkauan
node, dan jumlah aplikasi di samping deployment terakhirnya yang tercatat. `--json` membawa bukti
yang sama. Kode keluar `2` menandakan jawaban yang tidak lengkap, termasuk identitas rilis saat ini
yang tidak dilaporkan; hal ini tidak boleh diperlakukan sebagai "tidak ada yang di-deploy". `release list`
dan `show` menjelaskan artifak controller dan riwayat audit, bukan klaim bahwa artifak tersebut
sedang berjalan saat ini.

`omnitron release status <project> --inspect-installed` menambahkan inspeksi hanya-baca eksplisit
atas arsip yang disimpan, bootstrap, dan build framework yang dilaporkan pada setiap stack.
Perintah ini tidak me-restart aplikasi atau mengubah bukti peluncurannya. SHA-256 arsip dan
jumlah byte mengidentifikasi setiap rilis katalog yang cocok; modifikasi, kecocokan yang ambigu,
dan backend node yang tidak tersedia tetap terlihat. JSON menyimpan hasil ini di `installed`,
terpisah dari tanda terima peluncuran terverifikasi dan riwayat audit. Bootstrap yang cocok adalah
pemeriksaan parsial, bukan bukti dari semua kode yang terpasang atau dimuat. Operasi ini tersedia
bagi viewer dan dibatasi oleh batas node, arsip, dan waktu.

## Perintah operasional tambahan {#additional-operational-commands}

| Perintah | Perilaku dan opsi penting |
| --- | --- |
| `omnitron stack account <project> <stack>` | Menjalankan alat akun proyek pada stack jarak jauh. `--username` membuat akun dan menyimpan kata sandi yang dihasilkan di vault; `--show` dan `--census` memeriksanya. `--remove` memerlukan id akun. Proyek menyediakan model peran dan implementasi alatnya. |
| `omnitron stack maintenance <project> <stack> [action]` | Membaca kunci pemeliharaan gateway secara bawaan. `on --minutes 15` menetapkan kunci berbatas waktu; `off` melepaskannya. |
| `omnitron remote restart <alias> <app>` | Memulai ulang aplikasi bernama tersebut pada daemon jarak jauh yang terdaftar. |
| `omnitron fleet rollout import <runtimes...>` | Memasukkan build Linux tersegel di bawah akun pengontrol. Impor yang identik menggunakan kembali entri katalog yang tidak dapat diubah. |
| `omnitron fleet rollout builds` | Mencantumkan commit katalog, arsitektur, versi Node, dan digest. Mendukung `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Menyimpan batch dan memulai kualifikasi. `--stage` mendistribusikan build katalog yang cocok. `--apply` mengirimkan rencana setelah setiap node lolos kualifikasi. `--wait` mengikuti kualifikasi atau aktivasi. Gunakan `--request-id <uuid>` untuk pengiriman idempoten. |
| `omnitron fleet rollout apply <id>` | Memulai pembaruan backend terkelola yang telah ditinjau sesuai urutan yang direncanakan. |
| `omnitron fleet rollout status [id]` | Membaca rencana yang tersimpan dan hasil setiap server. Gunakan `--wait` untuk mengikutinya. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Memeriksa hasil yang tidak pasti terhadap bukti node saat ini (gunakan `--superseded-by` saat merekonsiliasi terhadap commit tersegel yang lebih baru). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Mempertahankan kumpulan aset statis yang tidak dapat diubah di seluruh rilis pada node jarak jauh atau secara lokal (`--local`). Lihat [Kumpulan aset statis yang tidak dapat diubah](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Alur kerja kustodian Unix-socket lokal untuk persetujuan bilateral Ed25519 + X25519 atas binding infrastruktur warisan. Lihat [Binding infrastruktur yang dipertahankan](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Memeriksa CLI penyedia Agent Studio yang terpasang secara lokal dan kesiapan adaptor. |
| `omnitron studio connect [project] [--planning] [--account <id>] [--provider <name>] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Menghubungkan adaptor langganan lokal ke ruang kerja proyek atau ruang perencanaan. Lihat [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Membangun dan memasang Omnitron pada node terdaftar. Mulai dengan `--dry-run`; `--keep` mengontrol versi yang dipertahankan. Working tree yang kotor memerlukan `--allow-dirty`. |
| `omnitron secret generate <key>` | Menghasilkan rahasia vault tanpa mencetak nilainya. `--bytes` menerima 16–1024, bawaan 32; `--encoding` menerima base64, base64url, atau hex. |
| `omnitron secret copy <from> <to>` | Menyalin nilai antar-kunci vault tanpa mencetaknya. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Menghasilkan kata sandi RPC berpasangan dan nilai autentikasi bitcoind. Memerlukan `--user-key` dan `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Memeriksa layanan host jarak jauh tanpa mengubahnya. Pemilih opsional yang dapat diulang: `--unit`, `--path`, `--snap`, `--config`. Kunci konfigurasi kredensial ditolak. |
| `omnitron audit` | Mencantumkan perubahan control-plane, dimulai dari yang terbaru. Saring dengan `--action`, `--resource`, `--actor`, dan `--before`. Lanjutkan halaman dengan `--before-id <entry-id>`; jangan gabungkan kedua opsi kursor tersebut. `--limit` menerima 1–500, bawaan 50. |

Mode pembersihan akun merupakan bagian dari alat proyek: `--leftovers` melakukan
sensus, `--leftovers rehearse` mempratinjau penghapusan dalam transaksi yang di-roll back,
dan `--leftovers apply` meminta penghapusan yang di-commit. Periksa sensus dan
kebijakan proyek sebelum menerapkan pembersihan.

Tanda terima rencana fleet menampilkan `backupOperations` masing-masing target. CLI dan Console
menunjukkan ID, revisi, dan sumber dayanya sebelum rencana diterapkan. Arsip yang telah selesai
tetap tersedia. Percobaan yang sudah berakhir tidak memerlukan pembatalan; percobaan aktif yang
berubah atau baru memerlukan peninjauan ulang. Rollback otomatis tidak membawa izin
untuk membatalkan pencadangan yang dimulai setelah perencanaan.

## Pemulihan fleet dan ingress host {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` meminta node yang dipilih untuk memulihkan
aktivasi bundel dari tanda terimanya. Gunakan tanda terima yang dihasilkan oleh operasi
terkait; pemulihan bukanlah rilis baru atau perintah untuk men-deploy berkas sembarang.

`omnitron infra ingress` mengelola ingress milik host secara independen dari stack
aplikasi. Operasi berbasis manifes menggunakan `expectedGeneration` untuk pemeriksaan
compare-and-swap, sehingga rencana usang tidak dapat menimpa status pemilik yang lebih baru:

- `omnitron --json infra ingress configure <host.json>` — penyiapan proksi host yang tidak dapat diubah satu kali
- `omnitron --json infra ingress status` — membaca generasi terkonfigurasi dan teramati, `ownerRevisions`, dan `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — pemeriksaan penerimaan hanya-baca (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — staging yang tidak dapat diubah + `nginx -t` nyata (`nativeConfigValidated: true`, mengembalikan `ownerRevision`)
- `omnitron --json infra ingress apply <manifest.json>` — publikasi symlink atomik + pengakuan loopback (mendukung `preparedOwnerRevision` dan `takeover` warisan awal)
- `omnitron --json infra ingress remove <manifest.json>` — menghapus satu pemilik `(project, stack, app)`
- `omnitron --json infra ingress restore <manifest.json>` — melakukan rollback satu pemilik menggunakan `fromGeneration`, `expectedGeneration`, dan `expectedOwnerRevision`
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — melakukan rollback serah terima asal warisan sequence-1 awal sebelum tenant lain bergabung
- `omnitron --json infra ingress recover` — merekonsiliasi jurnal publikasi atau pengambilalihan yang terputus

Lihat [Ingress publik milik host](./infrastructure.md#host-owned-public-ingress) untuk skema manifes dan prasyarat pengambilalihan.

Untuk jendela pemeliharaan terkendali, pertahankan domain, TLS, dan port tercadang milik pemilik
serta gunakan `[{ "path": "/", "deny": 503 }]` untuk setiap lokasi rute.
Validasi dan terapkan sebelum mengubah layanan atau mount statisnya. HTTPS mengembalikan
`503`, `Retry-After: 60`, dan `Cache-Control: no-store`; pemilik lain mempertahankan
rute mereka. Pertahankan generasi sebelumnya dan revisi pemilik pemeliharaan untuk
`infra ingress restore`. Buka lalu lintas hanya setelah pemeriksaan kesiapan privat lulus.
Memulihkan ingress mengubah perutean, bukan proses aplikasi atau data. Pemeliharaan
bertahan di seluruh restart daemon hingga publikasi atau pemulihan eksplisit dilakukan.

## Akses Console dan SSH interaktif {#console-access-and-interactive-ssh}

`omnitron access` dan `omnitron terminal` menggunakan layanan serta kebijakan yang sama dengan Console.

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

Lihat [Akses Console](./access.md) untuk input kata sandi, paginasi akun, dan perubahan peran atomik. Lihat [Ruang kerja SSH](./terminal.md) untuk pin host yang diverifikasi secara independen, kepemilikan sesi, dan pemutusan sambungan `Ctrl+]`.

| Perintah | Hasil |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Menandatangani pendaftaran yang telah ditinjau pada host komisioning luring. Sertakan `--key-file` dan `--output` untuk menulis pendaftaran tertandatangani publik. [Pemulihan pemilik](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Izin RPC efektif dari daemon yang berjalan |
| `omnitron access users` | Direktori akun aman, dengan kursor lanjutan |
| `omnitron access create` | Membuat akun dengan kata sandi yang dibaca dari prompt tersembunyi atau stdin |
| `omnitron access role` | Perubahan peran compare-and-swap dan pencabutan sesi |
| `omnitron access revoke` | Mencabut sesi akun |
| `omnitron node ssh-key` | Memeriksa atau memercayai sidik jari host secara eksplisit |
| `omnitron node ssh` | Shell interaktif melalui Xec |
| `omnitron terminal list` | Mencantumkan sesi yang dimiliki oleh pemanggil ini |
| `omnitron terminal close` | Menutup terminal yang dimiliki |

## Ruang kerja berkas {#file-workspace}

`omnitron files` berbagi layanan berkas Console yang diaudit. Perintah mencakup `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish`, dan `upload-abort`. Semuanya mendukung `--json`; mutasi terperiksa menggunakan `--version` yang teramati. Untuk satu direktori, `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` memilih berkas arsip atau folder yang dipulihkan secara eksplisit; `archive-formats --node <source> --to-node <destination>` memeriksa pasangan node. Lihat [Ruang kerja berkas](./files.md) untuk flag, contoh, kepemilikan, batas, dan pemulihan.

JSON stop/status stack menyertakan `stopOperation` yang tahan lama dengan konfirmasi per node.
Balasan yang hilang berstatus belum terkonfirmasi, dan CLI keluar dengan status gagal hingga setiap node
yang diperlukan mengonfirmasi penghentian tersebut. Lihat [penghentian stack terkonfirmasi](./projects.md#confirmed-stack-stops)
untuk percobaan ulang, binding alokasi yang ada, dan prasyarat peningkatan versi.

## Lihat juga {#see-also}

- [Arsitektur](./architecture.md) — fungsi masing-masing komponen
- [Daemon](./daemon.md) — apa yang sebenarnya dilakukan `up` / `down`
- [Referensi layanan](./services-reference.md) — permukaan RPC yang ditargetkan
  setiap perintah CLI
- [Console](./console.md) — padanan GUI-nya

---
sidebar_position: 3
id: "id/omnitron/cli"
slug: "/id/docs/omnitron/cli"
title: "Referensi CLI"
description: "Cari perintah berdasarkan tugas, periksa apa yang diotorisasi oleh peninjauan, dan temukan panduan operator yang sesuai."
locale: "id"
canonicalId: "omnitron/cli"
canonicalSha256: "5b274b0a0ab6cc68"
---

# Referensi CLI {#cli-reference}

`omnitron <command>` adalah biner tunggalnya. Perintah manajemen menggunakan Netron RPC
melalui `~/.omnitron/daemon.sock`. Perintah build lokal, konfigurasi, dan migrasi
dieksekusi dalam proses CLI; migrasi aplikasi dapat berjalan tanpa
daemon yang aktif.

Gunakan `omnitron <group> <command> --help` untuk memeriksa opsi di instalasi Anda. Halaman ini mengikuti [revisi sumber di indeks API](../reference/api-index.mdx). Beberapa perintah memerlukan controller yang lebih baru daripada yang ada di paket terbitan.

## Memeriksa node yang berjalan {#check-a-running-node}

Mulailah dengan pemeriksaan baca-saja (*read-only*). Ganti `edge` dengan nama dari daftar.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Yang ingin Anda ketahui | Tempat melihatnya |
| --- | --- |
| Kode mana yang mengeluarkan permintaan? | Versi CLI adalah milik mesin yang menjalankan perintah, bahkan untuk permintaan jarak jauh. |
| Apakah seluruh node diperbarui? | Bandingkan paket dan commit Git di setiap baris backend, owner, dan guardian. Serah terima backend dapat meninggalkan peran lain pada build sebelumnya. |
| Apakah observasi masih baru? | Periksa **Owner RPC**, usia observasi, dan epoch owner sebelum menafsirkan status proses. |
| Mengapa aplikasi yang berjalan tidak memiliki PID? | Sebuah grup dapat memiliki beberapa proses. Perluas terminal Anda dan baca baris proses yang menjorok ke dalam untuk melihat nama, status, dan PID masing-masing. Tanda hubung berarti tidak ada PID yang disediakan untuk baris tersebut. |
| Apakah aplikasi siap melayani permintaan? | Gunakan `omnitron stack status <project> <stack>` untuk konfirmasi kesehatan dan rilis. Proses yang online masih bisa menunggu dependensi. |

Peer yang lebih lama mungkin tidak menyertakan versi atau proses anak. Perlakukan `not reported` sebagai bukti yang hilang. Untuk otomasi, minta `omnitron --json remote status edge` dan periksa peran serta generasi aplikasi yang dikembalikan.

## Memeriksa satu stack {#inspect-one-stack}

Pilih pertanyaan dan masukkan nama-nama dari `omnitron stack list`. Pembuat perintah ini
hanya memformat perintah baca-saja. Nama tetap berada di browser Anda.
Jalankan sendiri perintah yang dihasilkan terhadap controller yang dituju.

<StackInspection hydrate="visible" locale="id" />

Sebagai contoh, mulailah dengan snapshot, lalu tunggu dua observasi sehat
dari proses yang sama. Ubah `reports` dan `dev` menjadi proyek dan stack Anda.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Mengapa menunggu dua kali?** Pengganti dapat menjadi online di antara observasi.
CLI memeriksa generasi, PID, dan jumlah restart setiap proses, bersama
dengan bukti rilis, peluncuran, dan infrastruktur. Perubahan identitas
memulai sepasang observasi baru. Timeout membiarkan stack tetap tidak tersentuh.

Jika prasyarat tidak terpenuhi, [periksa perubahan yang direncanakan](#stack-management)
sebelum memutuskan untuk memulai. Untuk transfer jarak jauh, bandingkan operasi
dengan [catatan deployment](#trace-a-deployment). Anda juga dapat
[memeriksa cakupan yang sama di Console](./console.md#workspace-and-stack-scope).

## Opsi global {#global-options}

| Opsi / Env                                | Efek                                                           |
| ----------------------------------------- | -------------------------------------------------------------- |
| `--json` / `OMNITRON_OUTPUT=json`         | JSON yang dapat dibaca mesin; menekan spinner dan styling      |
| `--version`                               | Cetak versi CLI                                                |
| `--help`                                  | Bantuan per perintah                                           |

Perintah yang mendukung `--json` mengembalikan satu hasil `{ "ok": true, "data": ... }`
pada stdout; error menggunakan `{ "ok": false, "error": ... }` pada stderr. Output mesin
adalah kontrak aksi eksplisit. Perintah yang tidak didukung menolak flag **sebelum
memuat atau mengeksekusi aksinya**, dengan exit `2`, kode
`JSON_OUTPUT_UNSUPPORTED`, dan `outcome: "not-started"`; perintah tersebut tidak menjalankan
operasi lalu mengeluhkan output-nya. Ini juga berlaku untuk
`OMNITRON_OUTPUT=json`, perintah bersarang, dan alias.

Perintah JSON yang dideklarasikan yang kembali tanpa hasil melaporkan
`JSON_OUTPUT_CONTRACT_VIOLATION` dan `outcome: "unknown"`. Operasinya mungkin sudah
selesai: periksa status sebelum mencoba kembali. Perintah terbatas memvalidasi output-nya
dan mengosongkan stdout dan stderr sebelum keluar, sehingga ekspor log besar tetap lengkap
saat dialirkan melalui pipe ke proses lain. Periksa hasil JSON dan status keluarnya.

## Indeks perintah {#command-index}

| Grup | Perintah |
| ---- | -------- |
| **Siklus hidup daemon** | `up`, `down`, `ping`, `kill` |
| **Instalasi dan penggantian backend** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Pembaruan runtime lokal** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update reserve`, `runtime update discard` |
| **Supervisi OS** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition` |
| **Build & rilis controller** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **Admisi rilis** | `stack check-release <project> <stack> <id>` |
| **SDK Pengembangan** | `sdk init`, `sdk dev`, `sdk status`, `sdk reattest`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Proyek** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **Topologi** | `topology refresh`, `topology capacity`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stack** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **Siklus hidup aplikasi & watch** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **Informasi & sistem** | `list` (alias `ls`), `status`, `config`, `init`, `system`, `audit` |
| **Pemantauan** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **Penskalaan** | `scale` |
| **Diagnostik & penyimpanan** | `doctor`, `storage roots`, `inspect`, `exec`, `env` |
| **Skema basis data** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Jarak jauh** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **Armada** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, [pengiriman sistem Linux](./cluster.md#linux-system-delivery), [penyiapan gateway](./releases.md#prepare-gateway) |
| **Klaster** | `cluster status`, `cluster step-down` |
| **Rahasia** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **Deployment** | `deploy [project]`, `deploy build` |
| **Infrastruktur & ingress** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **Pipeline** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline prepare`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run`, `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **Cadangan** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **Node** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **Akses & file** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH & Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Aplikasi web** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **Basis pengetahuan** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## Ruang kerja topologi {#topology-workspace}

`omnitron topology refresh <project> [stack]` secara eksplisit menangkap deklarasi
dependensi bootstrap di SQLite privat tanpa memulai aplikasi. Perintah ini memerlukan admin,
menggunakan proses pembaca terpisah yang dibatasi, dan mengembalikan kegagalan per aplikasi sambil
mempertahankan metadata terakhir yang berhasil. Pembacaan grafik tetap tersedia untuk viewer.
Segarkan setelah rebuild aplikasi atau dependensi; periksa waktu sumber/penangkapan serta
peringatan cakupan dengan `project topology` atau `topology show`.

Gunakan `omnitron topology refresh <project> <stack> --release <id>` untuk membaca
deklarasi kandidat yang disiapkan bagi stack lokal yang dimiliki secara independen.
Administrator dapat menangkapnya saat rilis sebelumnya masih berjalan. Lihat
[persiapan rilis lokal](./releases.md#pin-a-local-stack).

`omnitron topology capacity <project> <stack> [--draft]` membandingkan kebijakan
`capacity` yang dideklarasikan stack terhadap replika yang terkonfigurasi, siap, dan direncanakan, serta
secara opsional menyiapkan penambahan yang memenuhi syarat ke dalam draf topologi.

`omnitron topology show <project> <stack>` membaca penempatan yang terkonfigurasi, diinginkan, dan
teramati. `export` menulis JSON portabel; `draft <project> <stack> <file>` menyimpan
draf yang dilindungi revisi; `plan` memvalidasinya; `apply <project> <stack> <plan-id>`
menerima target tersebut. Penerimaan tidak mengubah konfigurasi yang dapat dieksekusi atau menjalankan
migrasi. Lihat [peninjauan topologi, izin, dan batasan](./topology.md).

## Migrasi basis data {#database-migrations}

`omnitron migrate [status|verify|up|down]` menggunakan `omnitron.migrations.ts` secara
default. `--config` memilih konfigurasi; `--daemon` secara eksplisit memilih basis data
daemon. `up --dry-run` melakukan pratinjau, `up --to NAME` memilih awalan, dan
`down --steps N` mengembalikan akhiran. `verify` keluar dengan kode 2 saat integritas
tidak diketahui atau tidak cocok. `up` dan `down` langsung memerlukan instalasi mandiri. Untuk perubahan skema controller berklaster, gunakan alur kerja skema backend yang ditinjau. Lihat [konfigurasi dan pemulihan migrasi](./migrations.md).

## Penggantian backend {#backend-replacement}

`backend status --json` melaporkan apakah daemon yang sedang berjalan mendukung eksekusi mode residen. `backend upgrade <sealed-dist> --check` memvalidasi kandidat serta artefak rollback. Tanpa `--check`, perintah ini hanya mengganti backend dalam mode residen. `backend abort <checkpoint>` membatalkan persiapan sebelum penghentian (retirement); `backend recover <checkpoint>` menolak untuk mengambil alih backend aktif yang tidak terkait; perintah ini dapat merekonsiliasi penerus terverifikasi ketika publikasi pemilihan startup terganggu.
Berikan `--check` (`omnitron --json backend recover <checkpoint> --check`) untuk inspeksi baca-saja atas aktivasi yang terganggu saat API backend publik tidak tersedia; `--check` tidak pernah memberikan kendali, menulis tanda terima (receipt), atau memulai backend.
Untuk instalasi pengguna macOS terkelola yang sumber persiapannya yang dipulihkan telah menerbitkan sertifikat siap lalu keluar dengan status tertahan `unconfirmed`, jalankan `omnitron --json backend recover --certified-source --check` untuk memeriksa catatan tersertifikasi dan `omnitron --json backend recover --certified-source --review <sha256>` untuk mengotorisasi kelanjutan rilis yang sama tanpa menggabungkannya dengan argumen checkpoint atau flag pemulihan lainnya. Memberikan `--review` bersama checkpoint posisional akan ditolak agar inspeksi tidak secara tidak sengaja menjalankan pemulihan.

`omnitron backend install <sealed-runtime>` menyalin rilis terverifikasi ke penyimpanan permanen tanpa aktivasi. `omnitron backend installation --json` melaporkan pemilihan startup dan aktivasi yang belum selesai. `omnitron backend select <sha256>` memilih rilis yang terpasang hanya saat backend dan execution owner dihentikan. Instalasi yang sedang berjalan menggunakan `backend upgrade`; perintah ini menerapkan pemilihan setelah kesiapan tercapai dan menjaga artefak rollback. Launcher yang stabil berada di `$OMNITRON_HOME/runtime/bin/omnitron`.

Launcher mengikuti CLI yang dipilih sambil tetap mempertahankan bootstrap manajemen terpisah untuk pemulihan. Jika pembaruan sebelumnya meninggalkan launcher pada rilis yang lebih lama, jalankan `omnitron backend launcher --json` menggunakan CLI saat ini. Langkah ini memverifikasi runtime terpasang yang dipilih dan menyegarkan launcher secara atomik di bawah kunci instalasi. Perintah ini tidak memilih backend lain ataupun memulai ulang layanan atau aplikasi, dan menolak aktivasi yang belum selesai. Pemanggilan bantuan dan versi rutin membaca pemilihan privat tanpa mengulang admisi artefak backend secara penuh; proses mulai dan transisi backend tetap memverifikasi runtime tersegel secara lengkap.

Sebelum menjadwalkan mulai ulang owner, pasang kandidat terlebih dahulu, lalu jalankan CLI miliknya terhadap instans tersebut.

```sh
omnitron --json backend select <installed-sha256> --check
```

Hasilnya mengidentifikasi rilis saat ini, rilis yang diusulkan, serta cakupan migrasinya; output JSON-nya juga melaporkan `directPairRestartProtocol: 1` ketika penggantian dingin langsung A→C didukung dan `infrastructure.ownerActions` (`redeliver` / `inspect-receipt`) untuk aplikasi yang dikelola controller pada layanan pengguna yang memerlukan pengiriman ulang baru atau pemeriksaan tanda terima sebelum pergantian owner. Anda dapat menjalankan pemeriksaan ini saat aplikasi sedang online. Proses pemilihan mengulangi pemeriksaan tersebut di bawah kunci instalasi setelah backend dan owner berhenti. Worker yang diawasi secara independen dengan koordinasi klaster dinonaktifkan membandingkan registri migrasi SQLite lengkapnya di kedua rilis. Controller, worker terdaftar, dan instalasi tanpa peran terkelola yang terbukti membandingkan kedua registri. Perubahan migrasi worker memerlukan transisi data terpisah. Pemeriksaan cold-selection yang berhasil tidak membuktikan kompatibilitas owner aktif. Gunakan `backend upgrade --check` untuk keputusan tersebut.

Tinjauan warm backend memerlukan `backendHandoffReviewProtocol: 1` pada controller dan guardian. `backend upgrade <sealed-dist> --check --json` melaporkan controller yang ditinjau, digest konfigurasi, dan percobaan pencadangan (backup attempt) yang tepat. Penerapannya hanya dapat membatalkan percobaan yang dimiliki tersebut melalui revisi jurnalnya. Kandidat tetap memvalidasi checkpoint yang dibekukan sebelum penghentian; peninjauan tidak menerbitkan sertifikat pemulihan. Hasil yang tidak diketahui dan percobaan pencadangan baru akan memblokir transisi. Upgrade mandiri melakukan admisi baru dalam perintah tersebut; `--check` yang terpisah bersifat inspeksi, bukan persetujuan persisten. Rencana fleet dan local-sync mempertahankan otoritas yang telah ditinjau di seluruh pemanggilan.

Untuk layanan independen yang didukung, `omnitron backend guardian prepare <sealed-runtime>` mencatat rencana transisi privat. `omnitron backend guardian apply <plan>` menerapkan atau melanjutkannya sambil tetap mempertahankan execution owner dan proses aplikasi. Rilis backend yang ada dipulihkan di bawah guardian yang telah diperbarui.

`omnitron backend schema prepare <sealed-runtime>` membaca basis data master dan menyimpan rencana untuk penambahan yang kompatibel yang ditinjau secara eksplisit. `omnitron backend schema apply <plan>` menerapkan atau melanjutkannya di bawah kunci migrasi bersama. Setelah rollback, `prepare <sealed-runtime> --from-plan <applied-plan>` mengikat ekspansi yang sudah diterapkan tersebut ke kandidat yang telah diperbaiki, dengan memeriksa runtime asli dan riwayat basis data yang tepat. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` mensyaratkan rencana terapan yang persis sama tersebut untuk upgrade atau rollback di antara dua rilis tersegelnya. Bridge lama, definisi yang berubah, basis data asing, dan transisi skema node lokal akan ditolak.

**Mulai Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` mengizinkan pemilihan dingin (cold selection) setelah ekspansi master yang sudah diterapkan. Perintah ini memeriksa tanda terima privat yang diterbitkan, rilis tersegel asli, basis data aktual, dan riwayat migrasi lengkap. Kandidat berikutnya harus memiliki pohon migrasi master dan node yang persis sama dengan target rencana. Perintah ini hanya memeriksa basis data; ia tidak menerapkan migrasi maupun menyetujui ekspansi baru. Pemilihan aktual tetap mensyaratkan backend dan owner dalam keadaan berhenti. `--check` juga melakukan tinjauan infrastruktur biasa dan dapat menolak selama operasi lain masih belum terselesaikan.

Gunakan CLI milik kandidat untuk `backend upgrade --check`. Perintah ini memeriksa kontrak siklus hidup yang dideklarasikan oleh owner sebelum melakukan pengosongan (drain) atau pendelegasian; owner yang tidak kompatibel memerlukan transisi owner yang terencana. `backend status --json` menyertakan `execution.ownerCapabilities` ketika backend melaporkannya.

### Pemulihan setelah crash execution owner {#recover-after-an-execution-owner-crash}

Penghentian owner yang tidak bersih dapat meninggalkan proses aplikasi tetap berjalan. Owner baru tidak dapat mengadopsi handle proses nativenya, dan proses mulai biasa akan menolak tanda terima tidak bersih pada boot yang sama. Simpan bukti crash dan siapkan pengosongan serta rollback khusus node sebelum menghentikan aplikasi yang masih bertahan.

Di macOS dengan launchd, atau Linux dengan layanan sistem systemd, `omnitron backend owner-reconcile prepare <worker-pids>` menyegel rencana pemulihan privat. Berikan setiap PID aplikasi, worker, dan proses turunan pra-crash yang tercatat sebagai daftar yang dipisahkan koma, termasuk proses non-Node. Rencana tersebut mengikat masa hidup proses, boot host, layanan yang dikonfigurasi, jurnal controller, dan tanda terima owner yang tidak bersih. Linux juga mencatat cgroup yang dikonfigurasi; macOS mencatat domain launchd, sesi boot native, turunan yang teramati, serta grup proses yang dipertahankannya. Perintah ini hanya menulis catatan rencana/segel privat; ia tidak membuka SQLite, menghentikan layanan, atau mengirim sinyal ke aplikasi. Rencana yang berubah atau rencana lama yang tidak tersegel memerlukan persiapan ulang.

Setelah pengosongan yang disetujui secara terpisah selesai, `omnitron backend owner-reconcile acknowledge <absolute-plan>` mensyaratkan identitas owner lama sudah mati, kedua layanan yang dikonfigurasi telah berhenti, grup kepemilikan yang teramati kosong, setiap masa hidup proses yang tercatat telah hilang, dan soket eksekusi tidak ada lagi di kernel. Pengamatan yang tidak diketahui atau tidak lengkap, serta perubahan pada konfigurasi, jurnal, sesi boot, atau rencana akan menolak pemulihan. Hanya soket owner yang terbukti usang yang boleh dihapus. Tanda terima tidak bersih yang asli diarsipkan; tanda terima tersebut tidak pernah diubah untuk mengklaim shutdown yang bersih.

Di macOS, pembuktian ini mencakup identitas yang diberikan, turunan yang teramati, dan grup proses yang dipertahankan. Pengguna launchd biasa tidak memiliki isolasi yang setara dengan cgroup: proses yang sudah terlepas dan berganti induk (reparented) yang tidak pernah tercatat dalam kohort tersebut tidak dapat ditemukan secara andal. Sertakan turunan yang tercatat secara independen dan audit proses pengosongannya; jangan anggap pencarian nama proses yang kosong sebagai bukti. Semua pengamatan native `ps`, `launchctl`, `sysctl`, dan `lsof` harus berhasil.

Pembatas boot macOS menggunakan `kern.bootsessionuuid`, yang digunakan bersama inspeksi masa hidup proses. Teks historis `kern.boottime` dapat bergeser saat kernel yang sama tetap berjalan; stempel waktu yang berubah tidak pernah membuktikan terjadinya reboot. Tanda terima lama yang kotor memerlukan rekonsiliasi eksplisit meskipun teksnya berbeda. Rencana baru mengikat UUID saat ini sambil tetap mempertahankan tanda terima asli yang lengkap beserta hash-nya. Rencana lama yang didasarkan pada teks boot-time harus disiapkan ulang. Tanda terima lama yang benar-benar bersih tetap memenuhi syarat untuk proses mulai normal. Identitas log-writer lama atau yang formatnya rusak tetap berstatus belum terkonfirmasi selama PID-nya masih hidup; diagnostik menjelaskan ketidakpastian tersebut dan pemulihan hanya berlanjut setelah kematian proses native dipastikan.

Owner pengganti yang kompatibel mengonsumsi pengakuan tersebut satu kali di bawah kunci kernel sebelum memulai aplikasi. Linux menggunakan `flock`; macOS menggunakan `lockf` nativenya. Node mempertahankan deskriptor berkas yang terkunci setelah helper keluar; kematian proses akan melepaskannya tanpa menghapus berkas kunci atau mempercayai PID yang usang. Catatan konsumsi yang tahan lama juga mencegah pemutaran ulang (replay) ketika publikasi pengakuan akhir gagal. Catatan privat ini melindungi dari kondisi balapan (race) yang tidak disengaja dan pemulihan yang terganggu; catatan ini bukan atestasi terhadap proses lain dengan UID sistem berkas yang sama.

Proses mulai yang gagal memerlukan rencana baru dan bukti native yang baru. Runtime yang lebih lama tanpa kontrak pemulihan ini hanya dapat dipulihkan setelah penggantinya menyelesaikan shutdown yang benar-benar bersih. Jangan menjanjikan rollback ke biner lama tanpa syarat setelah terjadi crash owner lainnya. Adopsi otomatis atas proses yatim (orphan process) tidak diimplementasikan.

Lihat [persyaratan, transisi pertama, dan pemulihan](./backend-handoff.md).

## Pembaruan runtime lokal {#local-runtime-updates}

`omnitron runtime` bertanggung jawab atas verifikasi artifak native. `omnitron runtime update`
bertanggung jawab atas transisi yang ditinjau untuk supervisi lokal, Console, dan stack yang tercatat.

| Perintah | Hasil |
| --- | --- |
| `omnitron runtime verify <directory>` | Verifikasi file tersegel, tautan, bit eksekusi, dan kompatibilitas host tanpa mengeksekusi kandidat |
| `omnitron runtime update prepare <runtime>` | Instal kandidat terverifikasi dan catat instalasi saat ini, pilihan stack, infrastruktur, serta rencana pemulihan |
| `omnitron runtime update apply <digest>` | Periksa ulang dan terapkan rencana SHA-256 yang tepat tersebut satu kali |
| `omnitron runtime update status [digest]` | Baca tanda terima persisten secara offline. Menyertakan digest juga memeriksa kandidat yang terinstal. |
| `omnitron runtime update reconcile <digest>` | Terima kandidat yang sedang melayani yang teramati sepenuhnya tanpa menghentikan, memulai, atau memutar ulang operasi |
| `omnitron runtime update recover <digest>` | Lepaskan penerimaan yang terinterupsi sebelum shutdown, atau pulihkan dan periksa instalasi sebelumnya setelah transisi proses |
| `omnitron runtime update reserve <directory>` | Daftarkan ruang kerja build sementara di bawah kunci pembersihan lokal sebelum melakukan build |
| `omnitron runtime update discard <directory>` | Lepaskan dan hapus ruang kerja build sementara yang terdaftar setelah tidak lagi diperlukan |

Atur `OMNITRON_UPDATE_PROGRESS=1` untuk memancarkan event progres yang dipisahkan
baris baru pada stderr selama `omnitron --json runtime update`. Untuk cakupan pengembangan
yang tidak berubah dalam checkout Omnitron yang bersih, `pnpm exec xec update local-auto --status`
memeriksa tanda terima saat ini dan `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`
mempratinjau atau menerapkan commit terkualifikasi berikutnya melalui `local-sync`.

Untuk memantau progres selama pembaruan lokal, jalankan `omnitron runtime update status`.
Agen dapat menggunakan `omnitron --json runtime update status --journal`
untuk membaca tanda terima bahkan saat daemon sedang mati atau kandidat tidak tersedia.
`receipt.phaseEnteredAt` mencatat waktu pertama kali pembaru memasuki setiap fase.
Untuk path executable yang terverifikasi, minta `omnitron --json runtime update status <digest>`.

Jalankan Xec dari checkout Omnitron yang bersih untuk menyiapkan pembaruan.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Tinjau cakupan, kondisi kesiapan, dan batasan pemulihan yang dikembalikan sebelum
menerapkannya. `pnpm exec xec update local-sync --review <digest>` menjalankan
transisi dan dapat me-restart aplikasi yang tercantum. Periksa
`pnpm exec xec update local-sync --status` setelah respons yang terinterupsi; jangan
ulangi operasi yang tidak pasti. Jika kandidat sudah melayani status yang
ditinjau, gunakan `pnpm exec xec update local-sync --review <digest> --reconcile`.
Pemulihan menggunakan `pnpm exec xec update local-sync --review <digest> --rollback`.
Direktori cache harus bersifat privat untuk pengguna saat ini. Xec menggunakan kembali
runtime terverifikasi untuk commit dan produsen Node native yang sama; checkout yang berubah
memerlukan persiapan baru. Di dalam checkout pengembangan, Xec juga menemukan build rilis
lokal yang telah selesai untuk commit, platform, arsitektur, dan versi Node yang tepat tersebut.
Byte-nya diverifikasi secara lokal sebelum digunakan, tanpa build lain, salinan arsip, atau
permintaan CI. Artifak terpilih yang tidak valid akan gagal verifikasi alih-alih diam-diam
beralih ke build lain. Persiapan tidak mengaktifkan runtime.

**Mulai Omnitron 0.4.13:** persiapan host mempertahankan bukti filesystem lokal
proses dari target yang terverifikasi. Penggunaan ulang memeriksa identitas, izin,
kepemilikan, dan waktu perubahan setiap entri tanpa membaca ulang isi yang sama. File,
tautan, atau manifes yang berubah membatalkan bukti tersebut; mengembalikan byte lama tidak dapat
menghidupkannya kembali. Proses baru atau salinan yang berbeda akan melakukan verifikasi secara
independen. Path yang diserialisasi dan SHA-256 tidak pernah mengizinkan pelewatan verifikasi.

Pengemasan menyalin hingga empat paket independen secara bersamaan. Instalasi melakukan
flush hingga 16 file reguler secara bersamaan, lalu direktori setelah turunannya. Setiap
fase menunggu I/O yang diterima selesai sebelum mengembalikan kegagalan, dan instalasi
hanya dipublikasikan setelah verifikasi serta durabilitas berhasil. Batasan ini mengurangi
pekerjaan serial tanpa mengubah penerimaan pencadangan, status aktif, atau rollback.

Pada build repositori Omnitron yang mengandung `1ffcb13c`, `local-stage` mengembalikan
tanda terima instalasi segera setelah runtime tersegel terinstal. `local-sync`
mengembalikan rencana yang telah disiapkan untuk ditinjau. Proses terpisah mengambil kembali
direktori build sementara. Pertahankan `OMNITRON_DEV_CACHE` yang sama saat memeriksa pembersihan.

Jalankan `pnpm exec xec update local-cleanup --status` untuk melihat setiap ruang kerja
terdaftar, percobaan penghapusan terakhirnya, dan setiap error, atau
`pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>`
untuk memeriksa dan memensiunkan runtime terinstal yang tidak direferensikan di bawah
`$OMNITRON_HOME/runtime/releases/` (melindungi 5 versi terbaru, pohon direktori yang
baru-baru ini disentuh, serta referensi aktif/rollback/Docker). Setelah terjadi interupsi, jalankan
`pnpm exec xec update local-cleanup` untuk melanjutkan. Commit lokal yang bersih menggunakan kembali
pohon `node_modules` beku yang terverifikasi di bawah `.runtime-build.lock`, dan pemeriksaan ruang
build mendeteksi volume pendukung disk-image macOS secara otomatis (naikkan batas bawah
kapasitas 1/64, yang dibatasi hingga 1–8 GiB, dengan `OMNITRON_DEV_CACHE_RESERVE_MIB`).
Subperintah pembaruan Xec pendukung juga mencakup `xec update revalidate`,
`xec update reattest`, `xec update deploy`, dan `xec update host-auto`. Worker memeriksa
identitas direktori dan kunci build sebelum penghapusan. Runtime yang terinstal dan tanda terima
pembaruan tetap tersedia selama pembersihan berlangsung.

Persiapan bersifat read-only terhadap pekerjaan yang sedang berjalan. Rencananya menyebutkan secara tepat
percobaan pencadangan milik lokal yang mungkin dibatalkan saat menerapkan pembaruan. Pemulihan,
hasil yang tidak diketahui, dan operasi tanpa kepemilikan lokal yang terkonfirmasi tetap memblokir
penerimaan; hal-hal tersebut tidak pernah diperlakukan sebagai pembatalan yang berhasil.

Kesehatan aplikasi yang telah disiapkan tetap menjadi batas minimum penerimaan hingga verifikasi
akhir. Saat `apply`, kondisi kesehatan yang lebih buruk ditolak sebelum penerimaan atau perubahan
proses; rencana yang ditinjau tidak digantikan dengan baseline yang lebih lemah. Peningkatan
saja tetap mempertahankan digest. Perubahan lain, termasuk generasi aplikasi,
konfigurasi, peran, dan infrastruktur, tetap memerlukan pemeriksaan yang ada.
Pratinjau infrastruktur cold-start memvalidasi generasi gateway checkout proyek yang dipertahankan
dan melabeli penolakan dengan kode `issue` bertipe
(`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`peer-unverified`, `peer-unhealthy`), sehingga layanan peer yang tidak sehat atau belum terverifikasi
dilaporkan secara terpisah dari gateway itu sendiri.
Hal ini tidak membuat rotasi worker kompatibel dengan rencana sebelumnya. Lihat
[batasan implementasi dan aktivasi](./backend-handoff.md#choose-the-update-mechanism).

Snapshot restart privat mempertahankan digest integritas lengkapnya. Membandingkan
maksud restart-nya hanya mengecualikan stempel waktu `loadedAt` proyek, sehingga memuat ulang
definisi yang identik tidak membatalkan rencana. Konfigurasi, urutan peluncuran, lingkungan,
pilihan rilis, dan identitas pemilik/inventaris tetap terikat.

Penerimaan akhir mengamati peran, aplikasi, kesehatan, pemantauan sumber, definisi peluncuran
yang dipertahankan, Console, dan kontainer native dalam satu tenggat waktu 15 menit.
Pengamatan startup atau kesiapan yang secara eksplisit masih tertunda dapat diselesaikan dalam
anggaran waktu tersebut. Maksud yang berubah atau kepemilikan asing langsung ditolak. Pembacaan yang
hilang atau pengamatan yang kedaluwarsa mencatat `recovery-required` tanpa memensiunkan secara otomatis
kandidat yang mungkin sehat. Periksa tanda terima dan rekonsiliasi status layanan yang lengkap,
atau minta pemulihan; tidak satu pun dari operasi tersebut mengulangi start yang tidak pasti.

CLI yang dibangun dengan `af43c7e3` melaporkan anggaran waktu yang kedaluwarsa di `details.timeoutMs`.
Ketika subsistem memberikan pengamatan yang tertunda, `details.lastObservation`
mengidentifikasi tahap, alasan, dan PID yang dilaporkan. Alasan yang sama muncul di
`receipt.error` saat Anda memeriksa pembaruan secara offline. Pengamatan `console`
dapat mengidentifikasi publikasi Console yang tertunda. Pengamatan `applications`
dapat menyebutkan aplikasi yang menunggu generasi proses baru.

Menerapkan digest yang ditinjau terlebih dahulu mencatat `draining`. Pada build yang mengandung
`d52ccdde`, rencana dengan `consolePublication` mengalokasikan kontainer nginx baru
saat Console dan aplikasi saat ini sedang melayani. ID native, port,
konfigurasi, dan build yang di-mount harus cocok dengan rencana. Tanda terima mencatat waktu
alokasi dimulai dan selesai di `consoleAllocation.target`. Setelah Console lama
melepaskan alamatnya, pengontrol memulai kontainer yang sama tersebut dan membaca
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
nama publik setelah shutdown tersupervisi. Koordinator melepaskan pendahulu yang ditinjau
menggunakan ID Docker lengkapnya sebelum memulai pengontrol terpilih. Jika Docker kehilangan
balasannya, pemulihan mengamati ID tersebut menggunakan tanda terima penghentian yang sama.
Kontainer berbeda pada nama publik akan memblokir operasi. Memeriksa ulang alokasi yang siap
akan mempertahankan waktu pertama kali alokasi tersebut menjadi siap.

Saat penerimaan, pengontrol menjeda pencadangan baru dan dapat membatalkan percobaan yang belum
selesai yang tercantum dalam rencana. Percobaan yang sudah selesai diamati tanpa
memutarnya ulang. Pengontrol
kemudian memerlukan sertifikat pemulihan baru dan maksud restart yang tidak berubah
sebelum menghentikan proses apa pun. Percobaan pencadangan baru atau revisi aktif yang berubah
memerlukan peninjauan baru. Pengontrol yang sedang melayani mengiklankan
`runtimeRestartAdmissionProtocol: 1` untuk kontrak penerimaan ini.

Jeda tersebut bertahan melampaui penggantian backend: pengontrol baru membaca tanda terima
pembaruan native yang sama sebelum memulihkan jadwal dan menerima efek pencadangan. Jadwal yang
tersimpan dilanjutkan setelah `accepted`, `rolled-back`, atau `aborted` disimpan secara persisten,
meskipun respons CLI hilang. Selama ditahan, satu pengamat terlingkup memeriksa ulang
tanda terima setelah satu detik. Pengamat tidak pernah menghapus klaim pencadangan yang tidak diketahui
atau menulis ulang jadwal operator. `omnitron backup schedules` melaporkan jeda tersebut;
bidang JSON `admission`-nya menyertakan digest/fase pembaruan atau alasan `unconfirmed` jika
buktinya hilang atau tidak valid.

Jika penerimaan gagal sebelum shutdown, pembaruan melepaskan jedanya sendiri dan mencatat
`aborted`; aplikasi tetap berjalan tanpa restart rollback. Pengakuan pelepasan yang
hilang menyisakan `draining` di dalam tanda terima. Memulihkan fase tersebut hanya
melepaskan penerimaan rencana yang sama, tanpa menghentikan atau memulihkan aplikasi.
`omnitron backend status` terus melaporkan semua aktivitas dan pemblokir pemulihan.

Backend rollback juga harus mendukung boot stack yang ditinjau, kecuali setiap stack
sudah memiliki tinjauan pelestarian infrastruktur tersimpan yang persis sama. Menginstal kandidat
baru tidak menambahkan kemampuan ini ke runtime sebelumnya. Untuk instalasi yang lebih
lama, periksa terlebih dahulu transisi khusus backend dengan
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Setelah transisi tersebut ditinjau dan diaktifkan, siapkan `local-sync` kembali.
Langkah khusus backend mempertahankan pemilik dan aplikasi; rencana lokal berikutnya
mencakup restart keduanya dan mempertahankan backend yang telah ditingkatkan untuk rollback pemilik.
Lihat [serah terima backend](./backend-handoff.md) untuk cakupan dan kontrak pemulihannya.

Pemverifikasi terprogram mengimpor `verifyRuntimeArtifact`, `inspectRuntimeArtifact`,
`sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest`, atau
`runtimeDigestRecord` dari `@omnitron-dev/omnitron/runtime-artifact`.
`inspectRuntimeArtifact` mengembalikan pemeriksaan `assertUnchanged()` untuk
snapshot filesystem yang terverifikasi (`RuntimeArtifact`). Snapshot yang berubah membatalkan
bukti; hal ini bukan otorisasi persisten untuk mengeksekusi atau mengaktifkan.

## Lacak deployment {#trace-a-deployment}

Buka **Projects → Deployments** lalu pilih stack target. Cocokkan ID rilis dan penerima dengan operasi yang Anda ikuti. Transfer yang selesai hanya mengonfirmasi pengiriman. Periksa peluncuran dan kesehatan setiap generasi sebelum menutup jendela.

| Tahap | Perintah dan bukti |
| --- | --- |
| Build | `omnitron release plan-build <project> <stack>` menulis definisi Pipeline untuk penerbit yang dipilih serta commit proyek dan framework yang disematkan. Tinjau file keluarannya sebelum menyimpan. |
| Inspeksi | `omnitron pipeline show <id>` membaca definisi tersimpan, termasuk nilai lingkungan. Jaga agar keluarannya tetap privat. Gunakan `omnitron pipeline status <runId>` untuk suatu eksekusi. |
| Verifikasi salinan pemulihan | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` memverifikasi salinan PostgreSQL dan MinIO yang dihentikan pada node yang terdaftar. |
| Latih migrasi | `omnitron stack prepare-rehearsal <project> <stack> <release>` menggunakan eksekusi verifikasi fisik. Lalu `omnitron stack rehearse-migrations <project> <stack> <release>` menjalankan registri aplikasi yang telah ditinjau pada salinan privat tersebut. |
| Uji pengembalian setelah penulisan | `omnitron stack plan-recovery <project> <stack> <release>` menghasilkan definisi yang terikat pada rilis pengembalian, commit probe, dan node QA. Langkah QA-nya menjalankan `omnitron pipeline qualify-recovery` dengan pemverifikasi dan input yang disematkan. |
| Periksa admisi | `omnitron stack check-release <project> <stack> <release>` melaporkan apakah target menerima rilis ini. Tinjau pemblokirnya sebelum menghentikan apa pun. |

### Pulihkan balasan yang hilang {#recover-a-lost-reply}

Pertama-tama inspeksi eksekusi aslinya dengan `omnitron pipeline reconcile <runId>`. Rekonsiliasi membaca tanda terima. Balasan yang hilang saja tidak dapat memberi tahu Anda apakah penerima sudah bertindak.

- Untuk rilis yang dipilih, **konfirmasikan generasi yang sedang berjalan** dengan `omnitron stack confirm-start <project> <stack>`. Berikan `--release`, digest `--manifest`, dan `--node-id` asli. Ini memeriksa aplikasi yang sedang berjalan tanpa meluncurkan salinan lain.
- Untuk penghentian penuh, **konfirmasikan operasi asli** dengan `omnitron stack confirm-stop <project> <stack>`. Cocokkan `--operation`, `--source-node`, dan `--source-host` dengan penghentian yang telah ditinjau.
- Untuk pembaruan lokal yang terhenti, `omnitron runtime update resume-apps <digest> <project> <stack>` mempratinjau aplikasi yang dilewati setelah suatu prasyarat gagal. Verifikasi daftar yang diusulkan sebelum memberikan `--review`.

### Inspeksi instalasi yang terhenti {#inspect-an-interrupted-installation}

Untuk tahap pasif yang terhenti, gunakan `omnitron fleet rollout inspect-stage-fence <node>` dengan inspektur yang berkualifikasi. Perintah administrator Linux yang sesuai adalah `omnitron service inspect-stage-fence`. Simpan hasil observasi tersebut dan verifikasi bukti host serta reboot sebelum menggunakan `omnitron fleet rollout recover-stage-fence` atau padanan lokalnya `omnitron service recover-stage-fence`.

`omnitron service recover-installation` meninjau installer yang mati beserta lease-nya. Hentikan hanya lease yang telah ditinjau pada instans yang terdaftar. Langkah internal `omnitron fleet retain-bundles` merupakan bagian dari alur kerja terkelola. Simpan tanda terimanya bersama eksekusi tersebut.

## Siklus hidup daemon {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Mulai daemon di latar belakang. Mendeteksi otomatis
`omnitron.config.ts` pada direktori kerja saat ini atau direktori
induk mana pun.

| Opsi                         | Efek                                                           |
| ---------------------------- | -------------------------------------------------------------- |
| `-c, --config <path>`        | Path eksplisit ke `omnitron.config.ts`                         |
| `-p, --project <name>`       | Nama proyek awal (default: deteksi otomatis dari CWD)          |
| `-f, --foreground`           | Jalankan daemon terhubung ke terminal atau supervisor          |
| `--no-infra`                 | Lewati penyediaan infrastruktur Docker                          |
| `--no-watch`                 | Nonaktifkan pemantauan file di seluruh daemon                  |
| `--master`                   | Eksekusi pertama: konfigurasikan sebagai master dalam klaster  |
| `--slave [host:port]`        | Eksekusi pertama: konfigurasikan sebagai slave; alamat master opsional |
| `--webapp` / `--no-webapp`   | Aktifkan atau nonaktifkan mulai otomatis UI konsol             |

Startup foreground mengembalikan kendali ke siklus hidup daemon, bukan ke handler keluar CLI. Proses terus melayani RPC setelah inisialisasi; Titan menangani penghentiannya. Jika daemon sudah berjalan, `up --foreground` lainnya melaporkan status tersebut dan langsung kembali tanpa memulai pengendali kedua.

### `omnitron down` {#omnitron-down}

Hentikan daemon — menghentikan secara halus setiap proyek, stack, dan
kontainer infrastruktur terkelola yang dimiliki oleh instalasi mandiri ini. Mendukung
`--json` global dan keluar dengan nilai bukan nol jika penghentian gagal atau daemon tidak dapat dijangkau.

### `omnitron release preflight` {#omnitron-release-preflight}

Inspeksi ketersediaan alat build, kapasitas builder yang dikonfigurasi, pekerjaan
yang aktif dan dalam antrean, serta dukungan untuk publikasi penyimpanan bersama. Mendukung `--json` untuk gerbang CI atau
pipeline.

### `omnitron release builds [project]` {#omnitron-release-builds}

Cantumkan pekerjaan build pengendali, secara opsional dibatasi untuk satu `[project]` yang terdaftar.
Mendukung `--json` untuk klien agen atau CI.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Baca satu pekerjaan build berdasarkan ID, termasuk gerbang, progres, dan galat terakhirnya.
Berikan `--follow` untuk mengamati transisi fase hingga pekerjaan selesai; mendukung
`--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Batalkan satu pekerjaan build yang sedang mengantre atau dieksekusi berdasarkan ID tanpa mengganggu slot yang dipegang oleh
proyek lain. Mendukung `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Baca keputusan admisi deployment untuk stack lokal atau jarak jauh menggunakan
metode baca-saja yang sama seperti dialog deployment Console. Mendukung `--json` dan
keluar dengan nilai bukan nol saat ditolak.

| Opsi | Efek |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: tinjau mulai ulang aplikasi pada pemilik yang sama dan kontainer yang dipertahankan |
| `--add-application <name>` | Dengan `--infrastructure preserve`, tinjau penambahan satu aplikasi independen (tanpa dependensi startup atau migrasi) pada penerima yang mendukung `stoppedStackReconciliation` |
| `--return-expansion <digest>` | Dengan `--infrastructure preserve` dan `--deployment-review`, tinjau pengembalian dari ekspansi aplikasi tunggal |
| `--prepared <digest>` | Periksa ulang sumber pengganti yang telah disiapkan secara persis |
| `--recovery-release <id>` | Tinjau rilis pengembalian yang berkualifikasi untuk penulisan pada skema yang telah dimigrasikan |
| `--recovery-run <uuid>` | ID eksekusi kualifikasi native untuk rilis pengembalian |
| `--recovery-probe <commit>` | Commit Git lengkap dari probe pemulihan aplikasi yang berkualifikasi |
| `--first-write` | Inspeksi aplikasi yang diawasi dan admisi penulisan pertama untuk migrasi aditif |
| `--verify-run <uuid>` | Baca ulang salinan fisik tertutup native selama inspeksi penulisan pertama |

### `omnitron ping` {#omnitron-ping}

Uji apakah daemon menjawab pada soketnya. Kode keluar `0` berarti dapat dijangkau;
bukan nol berarti daemon mati atau tidak dapat dijangkau. Mendukung `--json`.

### `omnitron kill` {#omnitron-kill}

Hentikan paksa proses daemon lokal saat `omnitron down` tidak merespons. Tidak
melakukan pengosongan aplikasi secara halus; inspeksi proses yang berjalan dan tanda terima
pemilik setelahnya.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Daftarkan proses platform ke sistem operasi. Dalam mode residen,
pemilik menjaga aplikasi tetap berjalan sementara guardian independen mengawasi
backend. Dalam mode terkopel, daemon juga memiliki proses aplikasi, sehingga
kegagalannya dapat mengganggunya. Pengawasan OS dan pengawasan aplikasi memiliki
tanggung jawab yang terpisah.

| Perintah | Efek |
| ------- | ------ |
| `omnitron service install` | Daftarkan pengawasan OS; mode residen memerlukan backend dan pemilik yang dihentikan |
| `omnitron service install --prepare` | Siapkan definisi layanan pemilik/backend independen tanpa menghentikan proses |
| `omnitron service install --prepare --owner-runtime <sha256>` | Siapkan versi pemilik yang terinstal secara terpisah dari guardian/backend yang dipilih |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Akun layanan Linux khusus memublikasikan catatan pengawasan yang telah diperiksa dan mempertahankan pendahulunya. |
| `omnitron service system-pair <action>` | Administrator host meninjau, menginstal, atau memulai pasangan systemd khusus. Instalasi dan pemulaian memerlukan tinjauan yang persis. |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | Membaca kedua pratinjau runtime yang dipertahankan di bawah identitas layanan Linux khusus. |
| `omnitron service system-transition <operation>` | Mengawasi transisi pasangan systemd yang telah ditinjau (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`); `--recovery-review` juga menerima SHA-256 dari `prepared.json` sebelumnya saat menggantikan operator langsung yang tidak kompatibel dan ditolak. |
| `omnitron service uninstall` | Hentikan daemon yang diawasi dan hapus layanan |
| `omnitron service status` | Apakah OS sedang mengawasi, dan apa yang dilaporkannya |

Persiapan secara default menetapkan kedua peran ke runtime tersegel yang dipilih. `--owner-runtime`
memilih pemilik lain yang sudah terinstal dan terverifikasi berdasarkan SHA-256 lengkapnya. Executable
native dan kapabilitas yang dideklarasikannya harus memenuhi backend yang dipilih. Instal
dengan hash pemilik yang sama, hash backend yang dipilih, dan cakupan layanan setelah penghentian yang telah
ditinjau. Ulangi `service install --prepare` saat dihentikan untuk meninjau berbagai
peran terinstal yang berbeda. Rencana tersimpan harus tetap milik instans, direktori
eksekusi, cakupan, dan layanan native yang sama; lingkungan privat yang tervalidasi dipertahankan
secara persis, termasuk rahasia yang tidak ada di shell saat ini. Catatan tersimpan yang tidak valid
menolak persiapan. Instalasi mempertahankan pencocokan peran yang ketat di bawah kunci
operasi runtime dan memerlukan proses yang dihentikan serta layanan native yang tenang;
PID yang hilang saja tidak cukup. Ia tidak menghentikan layanan, memilih cadangan, atau
meningkatkan kapabilitas pemilik lama secara otomatis. Pembaruan khusus backend menggunakan `backend upgrade` dan mempertahankan
pemilik saat ini.

| Platform | Cakupan (`--scope user\|system`) | Yang ditulis |
| -------- | ------------------------------ | --------------- |
| macOS | `user` (default untuk master) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` dalam mode residen) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` dalam mode residen) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` dalam mode residen) |
| Linux | `system` (default untuk slave) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` dalam mode residen) |

**Mulai ulang hanya terjadi saat crash**, sehingga `up` dan `down` tetap memiliki arti seperti
sebelumnya. `omnitron down` yang berjalan halus keluar dengan kode 0 dan tetap mati;
crash atau `SIGKILL` keluar secara tidak normal dan dijalankan kembali
(`KeepAlive={SuccessfulExit:false}` pada launchd, `Restart=on-failure`
pada systemd). Menginstal layanan tidak mengambil alih `down` dari
Anda.

Dalam mode terkopel, supervisor menjalankan `daemon-entry.js` yang sama dengan yang di-fork oleh `omnitron up`
— satu jalur kode daemon dengan dua peluncur — dan titik masuk tersebut
memegang penjaga PID instans tunggal, sehingga keduanya tidak akan pernah bisa melakukan bind
secara bersamaan.

## SDK Pengembangan {#development-sdk}

Mulai dari Omnitron 0.4.9, memulai atau me-restart aplikasi sumber akan menyegarkan konteks esbuild yang ada sebelum peluncuran. Instalasi paket yang telah diperbaiki akan diresolusi ulang meskipun file sumber aplikasi belum berubah. CLI dan RPC hanya melaporkan keberhasilan untuk aplikasi yang telah dikonfirmasi online; periksa peluncuran yang gagal atau sedang berlangsung sebelum mencoba lagi.

| Perintah | Hasil |
| --- | --- |
| `omnitron sdk init` | Menyiapkan hook pnpm ruang kerja konsumen dan lockfile distribusi |
| `omnitron sdk dev [checkout]` | Memilih SDK lokal dan mengawasinya; `--stack <name>` mengaktifkan penyegaran aplikasi lokal yang diawasi; `--reuse-only <digest>` menggunakan kembali build yang terverifikasi tanpa membangun ulang |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Membangun SDK, memulai working tree lokal yang berhenti pada infrastruktur yang telah ditinjau, dan melanjutkan pengawasan. Tambahkan `--no-watch` untuk satu kali eksekusi. |
| `omnitron sdk status [--stack <name>] [--explain]` | Memverifikasi impor dan menampilkan sumber aktif. Untuk sebuah stack, membandingkan output SDK-nya dan generasi owner saat ini dengan tanda terima penyegaran yang tercatat. `--explain` menjalankan diagnostik offline atas metadata registri lokal, revisi/tree checkout, lockfile/input, versi SDK yang diresolusi, dan `previous.identity` (`device-changed-without-uuid`; tanda terima macOS baru mengikat UUID volume APFS + inode) tanpa menghubungi owner (`admission: "not-checked"`). Mendukung flag global `--json`. |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | Mengonfirmasi satu peluncuran `preserve` baru (atau perubahan yang dibatasi pada `staticCheckoutFiles` yang dideklarasikan) pada SDK registri yang diterima dan tidak berubah tanpa menyentuh stack lain. |
| `omnitron sdk prepare [checkout] --check` | Mengetahui apakah pemilihan pengembangan berikutnya memerlukan snapshot pemulihan. Hilangkan `--check` untuk mempertahankannya saat konsumen sedang melayani. |
| `omnitron sdk reconcile --stack <name> --check` | Memeriksa peluncuran SDK yang tercatat terhadap owner. Hilangkan `--check` untuk mengonfirmasi peluncuran yang telah diakui. |
| `omnitron sdk adopt --stack <name> --check` | Dengan kondisi konsumen dihentikan, meninjau file saat ini. `--review <digest>` menerima status yang telah ditinjau dan menyimpan percobaan sebelumnya yang tidak pasti di dalam riwayat. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Memulihkan atau menyiapkan transisi SDK registri beku yang telah ditinjau dengan artefak rollback eksplisit (atur `OMNITRON_SDK_INSPECTION_PNPM` ke biner pnpm absolut saat memeriksa proyek lokal rekan yang mem-pin pnpm berbeda) |
| `omnitron sdk vendored` | Memulihkan arsip SDK yang di-commit dan memverifikasi integritas lockfile, file yang terinstal, dan paket transitifnya |
| `omnitron sdk recover [--stack <name>]` | Memulihkan byte SDK yang dipertahankan dan binding dependensi tanpa membangun ulang atau menginstal |

Setiap perintah menerima `--project-dir <path>`. Pemilihan pengembang bersifat lokal pada mesin.
Watcher berjalan di foreground dari `sdk dev`; menyimpan pemilihan tidak
membuat watcher di latar belakang. Biarkan perintah tersebut tetap berjalan atau lanjutkan kembali setelah keluar.

`recover` memerlukan transisi yang dipertahankan dengan kepemilikan file yang terverifikasi dan
aplikasi sumber yang dihentikan. Dengan `--stack`, perintah ini juga memeriksa stack lokal yang disebutkan. Perintah ini
menolak menimpa suntingan yang tidak terkait atau output yang kepemilikannya tidak tercatat
sebelum build atau instalasi yang terinterupsi. Pemulihan mengembalikan byte dan binding; ini
tidak me-restart aplikasi atau mensertifikasi kesiapannya. Periksa `sdk status`
dan status stack yang telah ditinjau sebelum melanjutkan pekerjaan.

Mulai dari Omnitron 0.4.9, `sdk status` juga memverifikasi input build Turbo saat ini,
producer Node native, dan digest output. Perintah ini melaporkan build saat ini hanya
ketika semuanya cocok dengan checkpoint build yang tersimpan. Sumber atau dependensi yang berubah,
build yang tidak lengkap, atau checkpoint yang lebih lama memerlukan `sdk dev` untuk membangun ulang; inspeksi
tidak pernah menginstal, membangun, atau me-restart aplikasi.

Untuk stack yang menjalankan instalasi SDK registri terkonfirmasi, `sdk status --stack`
juga memverifikasi generasi aplikasi baru yang dihasilkan oleh rangkaian pembaruan runtime
`local-sync` yang diterima (menggunakan baseline `registrySdk` read-only
yang dilampirkan oleh `runtime update prepare` ketika `registeredPath` yang tertaut meresolusi ke
`root` fisiknya dan generasi yang melayani, ID owner, ID stop yang dipertahankan, serta
inventaris cocok di seluruh tahap prepare, admit, restore, dan accept). `registrySdk` adalah
bukti baseline untuk `sdk status --stack` saja — ini tidak pernah mengubah tanda terima
instalasi atau mengotorisasi pemilihan SDK, pemulihan, rekonsiliasi, atau migrasi, dan
tidak dapat diterbitkan oleh rencana yang dibatalkan, rollback, stop/start biasa,
`preservationRenewal`, atau checkout yang berubah. Selama retensi SDK, baris progres
melaporkan file reguler yang selesai, tautan simbolik, dan MiB logis paling sering sekali
setiap 2 detik (dan sekali pada `verify`).

Pengawasan SDK menggunakan Xec Loader untuk observasi sistem file. Mulai dari Omnitron 0.4.9, direktori yang diawasi dan file bersama mengikuti graf tugas Turbo; input Turbo menentukan apakah suatu perubahan memerlukan build. Deklarasikan input build di Turbo, termasuk generator dan konfigurasi bersama. Root pengawasan yang tidak didukung atau tidak terbatas akan menghasilkan error eksplisit. Penyimpanan atomik dideteksi, perubahan digabungkan, dan suntingan yang dilakukan selama build akan diproses setelahnya. Output yang dihasilkan dan dependensi yang terinstal tidak memicu loop pembangunan ulang. Pembatalan akan menutup watcher dan menunggu build aktif selesai dengan tuntas.
Lihat [pengembangan SDK lokal dan deployment registri](./releases.md#local-sdk-development-and-registry-deployments).

## Manajemen proyek {#project-management}

Sebuah *proyek* adalah satu repositori dengan banyak stack bernama. Daftarkan repositori
sekali; konfigurasi subdirektori menyumbangkan stack ke owner tersebut. Lihat
[proyek dan stack](./projects.md) untuk komposisi dan konsolidasi yang aman.

| Perintah | Efek |
| ------- | ------ |
| `omnitron project add <name> <path>` | Mendaftarkan repositori sekali |
| `omnitron project configuration list <project>` | Menampilkan daftar sumber konfigurasi yang dimiliki |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Mengimpor setiap stack sumber; `--registration` opsional mempertahankan namespace yang lebih lama |
| `omnitron project configuration detach <project> <name>` | Memulihkan sumber yang diimpor sebagai pendaftaran mandiri tanpa me-restart aplikasi |
| `omnitron project topology` (proyek opsional, `--stack <name>`) | Dependensi yang dikonfigurasi dan peringatan cakupan; mendukung flag global `--json` |
| `omnitron project list` (alias `proj list`) | Menampilkan daftar proyek yang terdaftar |
| `omnitron project remove <name>` | Menghapus pendaftaran (tidak menghapus file) |
| `omnitron project scan` | Memindai bootstrap aplikasi dan melaporkan persyaratan infrastrukturnya |

Alias: `omnitron proj` bekerja sama seperti `omnitron project`.

## Manajemen stack {#stack-management}

*Stack* adalah lingkungan bernama dalam sebuah proyek (nilai yang
umum: `dev`, `staging`, `prod`). Stack membatasi cakupan deployment dan
infrastruktur pada sebagian aplikasi milik proyek.

| Perintah | Efek |
| ------- | ------ |
| `omnitron stack list [-p project]` (alias `stacks list`) | Semua stack di seluruh proyek (saring dengan `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Membuat stack baru (`-t, --type local\|remote\|cluster`, bawaan `local`; `-a, --apps` nama yang dipisahkan koma atau `all`, bawaan `all`) |
| `omnitron stack delete <project> <stack>` | Menghapus stack |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Status per aplikasi di dalam stack (serta penantian konfirmasi deployment jarak jauh opsional) |
| `omnitron stack progress <project> [stack]` | Observasi transfer jarak jauh terbaru per stack, node, dan aplikasi, termasuk ID operasi serta ID rilis jika ada |
| `omnitron stack diagnose <project> <stack>` | Pemeriksaan prasyarat baca-saja dan perubahan yang direncanakan sebelum mulai |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | Pratinjau atau konfirmasi administrator atas [observasi kontainer yang dipertahankan](#revalidate-local) (`--checkout-restart` menjembatani backend lokal sebelumnya yang mendahului pemulihan restart gateway checkout). Membiarkan aplikasi tetap berhenti atau berjalan sesuai kondisi saat ditemukan. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Pratinjau atau konfirmasi administrator untuk [muat ulang Lua gateway lokal](#reload-local-gateway) pada stack working-tree lokal yang berjalan dengan kontainer yang dipertahankan (`--revalidate` memeriksa setelah restart Docker). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Tinjau perubahan gateway lokal setelah cold start tanpa meluncurkan aplikasi.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Mengambil rilis yang belum tersedia dari penyimpanan terkonfigurasi, memeriksa penerimaan target, dan menyiapkan arsip pada stack lokal atau jarak jauh |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Memulai stack. Rilis eksplisit menjadi pilihan lokal yang bertahan permanen. Start berikutnya menggunakannya kembali. Dengan `--infrastructure preserve`, `--add-application` / `--return-expansion` menerapkan atau membalikkan ekspansi satu aplikasi. |
| `omnitron stack start <project> <stack> --working-tree` | Memulai stack lokal yang berhenti dari sumber terdaftar dan menghapus pilihan rilisnya. Stack khusus rilis menolak opsi ini. |
| `omnitron stack resume <project> <stack>` | Melanjutkan rilis yang dipertahankan pada node-node dalam penghentian klaster terkonfirmasi. Hasil parsial dan belum terkonfirmasi keluar dengan kode nonzero. Periksa setiap node pada output `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Memeriksa setiap target dengan `--dry-run`. Perilaku bawaan menghentikan aplikasi dan kontainer sembari mempertahankan volume. Tambahkan `--keep-infrastructure` untuk menghentikan aplikasi sambil mempertahankan kontainer dan kepemilikan. Gunakan mode dan digest yang sama untuk eksekusi. |
| `omnitron stack runtime <project> <stack>` | Menampilkan detail runtime (kontainer, port) |

Penghentian pemeliharaan khusus aplikasi juga menonaktifkan pelanjutan aplikasi otomatis
dan mempertahankan rilis yang dipilih. Restart backend atau owner tidak memulainya
kembali; gunakan `stack start` secara eksplisit. Kedua mode penghentian berbagi izin,
tinjauan, pagar eksekusi, dan tanda terima per node yang sama. Node jarak jauh lawas yang tidak dapat
mengonfirmasi retensi memblokir persiapan alih-alih menerima fallback yang bersifat destruktif.
Lihat [penghentian stack terkonfirmasi](./projects.md#confirmed-stack-stops).

### Setelah restart Docker lokal {#revalidate-local}

Jika kontainer yang sama kembali sehat tetapi generasi yang teramati
berubah, administrator dapat meninjau bukti pada backend yang sedang berjalan.
Hal ini memerlukan stack lokal terdaftar yang memiliki infrastrukturnya sendiri, alokasi
yang dipertahankan, serta persetujuan startup preserve yang sudah ada.

```bash
omnitron --json stack revalidate sample dev
```

Bandingkan proyek, stack, ID kontainer, dan perubahan pada pratinjau.
Periksa `data.launch` sebelum memutuskan apakah akan mengonfirmasi.

| Apa yang berubah? | `data.launch` | Efek konfirmasi |
| --- | --- | --- |
| Persetujuan masih cocok | `unchanged` | Persetujuan peluncuran yang tersimpan tetap berlaku. |
| Hanya observasi native yang berbeda | `renew` | Omnitron memperbarui persetujuan menggunakan observasi tersebut. |
| Peluncuran sebelumnya tidak dapat direproduksi dari bukti baru | `separate-review-required` | Pemantauan menerima observasi baru. Peluncuran tersimpan tetap tidak berubah. |

Jika startup memerlukan tinjauannya sendiri, periksa dengan
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Untuk mengonfirmasi, teruskan `data.digest` yang persis sama ke
`omnitron stack revalidate sample dev --review <digest>`. Perintah ini memeriksa
kontainer kembali. Kontainer pengganti atau perubahan owner, konfigurasi,
maupun binding ingress akan memblokir konfirmasi. Kedua langkah tidak memulai aplikasi,
menyediakan kontainer, memilih rilis, maupun menjalankan migrasi.

### Muat ulang modul Lua gateway lokal {#reload-local-gateway}

Pada stack working-tree lokal yang berjalan dan dimiliki secara independen dengan kontainer
gateway yang dipertahankan, administrator dapat meninjau dan memuat ulang satu berkas
`lua/*.lua` yang sudah ada (mode `0644`) yang berubah di antara dua commit Git
40 karakter yang berbeda tanpa menghentikan aplikasi atau mengganti kontainer.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

Pratinjau membaca kedua commit dari objek Git lokal, memverifikasi bahwa HEAD, indeks Git,
dan berkas ter-mount yang aktif cocok dengan `--to`, memvalidasi empat mount gateway
baca-saja (`nginx.conf`, `docker-entrypoint.sh`, `maintenance.html`, `lua`),
dan mengembalikan `operation: "reload"` (atau `"adopt"` ketika muat ulang yang telah
dikonfirmasi sebelumnya hanya menunggu rekonsiliasi monitor) beserta `digest` SHA-256
64 karakter. Konfirmasikan dengan `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Muat ulang menguji konfigurasi OpenResty, mencatat tanda terima niat privat di bawah
`~/.omnitron/gateway-reloads/<container-id>/checkout.json`, mengirim satu sinyal `HUP`,
menunggu worker pengganti di bawah master yang sama, dan memperbarui persetujuan
start yang tersimpan hanya ketika `launch` bernilai `renew`. Jika pengakuan RPC hilang
saat konfirmasi, CLI keluar dengan kode nonzero dengan `outcome: "unknown"` dan tidak
mencoba ulang secara otomatis; periksa stack serta pratinjau kembali sebelum mengambil tindakan
lainnya.

Untuk stack lokal yang dinonaktifkan, gunakan `--retained-stop <uuid>` dengan penghentian `--keep-infrastructure` saat ini yang telah selesai (penghentian gateway dingin ketika tidak ada monitor infrastruktur aktif yang berjalan menetapkan `coldGateway: true` pada `stack stop --keep-infrastructure --dry-run` dan memerlukan konfirmasi inventaris independen serta `--review <digest>` eksplisit, dengan mencatat `retainedGatewaySha256`). `--revalidate` dan `--retained-stop` bersifat saling eksklusif, dan `--retained-stop` harus berupa UUID v4 huruf kecil. Periksa setiap ID kontainer yang dipertahankan, waktu mulai, dan hash Lua. Pertahankan commit dan UUID penghentian yang sama saat menambahkan `--review <digest>`. Pratinjau dan konfirmasi melaporkan `savedStart: null` dan `launch: "separate-review-required"`. Aplikasi tetap berhenti. Tanda terima gateway tidak mengotorisasi SDK, pencadangan, atau migrasi basis data.

### Restart dengan infrastruktur yang dipertahankan {#restart-with-preserved-infrastructure}

Untuk rilis yang dipertahankan, periksa start preservasi sebelum eksekusi:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Setelah penghentian yang telah ditinjau, gunakan digest yang dikembalikan untuk start yang persis sama tersebut:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Start preservasi memeriksa ulang penerimaan rilis dan bukti infrastruktur native.
Proses ini melewati penyediaan, penyiapan, migrasi, unggahan statis, dan penyediaan
lingkungan; ketidaksesuaian akan menolak start. Perubahan runtime atau jalur terpasang
dapat membatalkan digest sebelumnya sehingga memerlukan tinjauan baru.

`stack stop --keep-infrastructure` memilih kebijakan preservasi secara persisten. Start biasa
atau autostart tidak dapat menggantinya secara diam-diam dengan rekonsiliasi. `--infrastructure reconcile`
eksplisit adalah operasi penyediaan, penyiapan, dan migrasi yang ditinjau secara terpisah.
Lihat [kepemilikan infrastruktur](./infrastructure.md#infrastructure-ownership)
untuk batas tanggung jawabnya.

Sebelum start pertama atau setelah mengubah lingkungan:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Laporan yang sama muncul di bawah **Stacks → Diagnose** di Console. JSON mencakup
`checkedAt`, `durationMs`, `status`, `checks` terstruktur, dan cakupan `deferred`
eksplisit. Kode keluar `0` berarti pemeriksaan prasyarat lolos, kemungkinan dengan rencana
pembuatan/pengunduhan; `1` berarti penghambat ditemukan; `2` berarti bukti tidak lengkap
atau permintaan gagal. Pemeriksaan prasyarat yang berhasil tidak menjamin migrasi basis data
atau startup aplikasi. Tidak ada penyediaan atau migrasi yang dilakukan.

Pemeriksaan Docker lokal mencakup kepemilikan kontainer yang dideklarasikan, perubahan spesifikasi,
kesehatan, ketersediaan image dan named volume, bind mount, serta konflik port host.
Pemeriksaan host target jarak jauh tetap tidak lengkap secara eksplisit; `infra inspect` dan
`node check` menyediakan bukti pelengkap. Konfigurasi proyek adalah konfigurasi yang dimuat
oleh daemon; muat ulang setelah menyunting berkas konfigurasi proyek.

### Memindahkan stack yang berhenti ke node yang telah ditinjau {#move-a-stopped-stack}

| Perintah | Apa yang ditetapkan |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Menangkap deklarasi deployment portabel pada mesin build yang memenuhi syarat. |
| `omnitron stack review-host-bindings <project> <stack>` | Membaca konfigurasi host publik dan digest unit untuk rilis dan penerima. |
| `omnitron host-config attest <profile>` dan `omnitron host-config receive <ticket>` | Mengatestasi konfigurasi privat yang terpasang dan mengotorisasi instalasi pasif berumur pendek pada penerima Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Memasang konfigurasi host yang telah ditinjau menggunakan tiket penerima. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Memeriksa subalamat mainnet Monero yang diterbitkan terhadap dompet menggunakan sidik jari bergaram yang dibaca dari input standar. |
| `omnitron stack select-placement <project> <stack> [--from-node <id>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Meninjau rilis dan penerima dari stack yang berhenti. Meneruskan digest yang dikembalikan ke `--review` mencatat penempatan tersebut (konfirmasikan peluncuran dengan `stack confirm-start --journal-run <ids...>`). |

Keputusan penempatan mengidentifikasi tujuan. Verifikasi kesehatan runtime dan data aplikasi setelah peluncuran. [Siklus hidup rilis](./releases.md)

## Siklus hidup aplikasi {#app-lifecycle}

`omnitron watch` mengendalikan observasi sumber untuk satu aplikasi. Gunakan `omnitron watch status <app>` untuk memeriksa pendaftarannya (mencetak `Source build <state> · attempt <N> · accepted <N|none>` jika tersedia), `omnitron watch suspend <app>` untuk menahannya saat proses berjalan, dan `omnitron watch resume <app> <receipt>` untuk memulihkan pendaftaran tersebut guna perubahan di masa mendatang.

Perintah-perintah ini menerima argumen `[app]`. Tanpa argumen aplikasi, perintah beroperasi pada **semua** aplikasi terkelola.

`start`, `stop`, dan `restart` hanya mengeluarkan output teks serta menolak `--json` dan `OMNITRON_OUTPUT=json` sebelum memulai tindakan. Gunakan `omnitron list --json` untuk mengamati status aplikasi yang dihasilkan secara terstruktur.

| Perintah | Efek |
| -------- | ---- |
| `omnitron start [app]` | Memulai aplikasi bernama melalui daemon yang sedang berjalan. Start di seluruh fleet juga dapat menyalakan daemon yang berhenti. |
| `omnitron stop [app] [-f]` | Menghentikan aplikasi yang dipilih. Berikan `--force` untuk meminta penghentian paksa. |
| `omnitron restart [app]` | Stop + start |
| `omnitron reload [app]` | Memuat ulang child tersupervisi secara berurutan untuk aplikasi bootstrap bernama, dan berhenti pada kegagalan child pertama, perubahan identitas, atau batas waktu kesehatan 30 detik. Aplikasi klasik akan dimulai ulang. Perintah massal saat ini memicu mulai ulang penuh. |

Gunakan nama aplikasi lengkap seperti `omnitron start project/test/api` atau `omnitron stop project/test/api` untuk membatasi permintaan pada satu grup proses. Aplikasi yang sudah ada menggunakan definisi peluncuran terdaftarnya, termasuk setelah muat ulang proyek. Nama pendek yang dimiliki bersama oleh dua stack mengharuskan operator memilih nama lengkapnya. Ketika handle terdaftar tidak ada, start dan restart menerima deklarasi dari proyek dan stack yang cocok. Jika start bernama tidak dapat menjangkau daemon, perintah keluar dengan galat. Menyalakan daemon dengan `omnitron up` juga dapat memulai stack yang telah dikonfigurasi. Gunakan `omnitron stop all` untuk menujukan perintah ke setiap aplikasi terkelola. Operasi-operasi ini memerlukan daemon yang responsif. Selalu konfirmasikan status aplikasi yang teramati dengan `omnitron list --json` setelah muncul pesan daemon tidak tersedia atau koneksi terputus, alih-alih mencoba ulang secara membabi buta. Gunakan `omnitron down` untuk mematikan daemon secara eksplisit.

`stop` bernama mengendalikan grup proses saat ini; perintah ini **tidak** menyimpan pengecualian aplikasi secara persisten dalam stack yang diaktifkan. Start stack berikutnya atau pemulihan saat boot dapat menjalankan aplikasi tersebut kembali. Jangan gunakan tanda terima penghentian yang berhasil sebagai jaminan bahwa port atau identitas beban kerja tetap tersedia bagi penggantinya. `stack stop` mencatat intensi tahan lama untuk **keseluruhan stack**; perintah ini bukan pengganti untuk mengecualikan satu aplikasi sementara aplikasi saudaranya tetap aktif. [Kontrak pemilik terlingkup](./backend-handoff.md#owner-compatibility) menyediakan pembatas tingkat rendah, tetapi siklus hidup per aplikasi publik belum mengekspos jaminan tersebut.

## Informasi {#information}

| Perintah | Efek |
| -------- | ---- |
| `omnitron list` (alias `ls`) | Satu baris per aplikasi, lalu satu baris per proses topologi |
| `omnitron status` | Gambaran umum seluruh daemon (aplikasi, uptime, leader, infrastruktur) |
| `omnitron config [--json]` | Mencetak konfigurasi ekosistem yang telah diresolusi |
| `omnitron init [--force]` | Menulis konfigurasi awal di direktori saat ini. Menimpa konfigurasi yang sudah ada memerlukan konfirmasi atau `--force` eksplisit. |
| `omnitron init --existing --check` | Pratinjau deklarasi framework dan konfigurasi untuk paket atau workspace yang sudah ada. |
| `omnitron init --existing` | Menulis konfigurasi aplikasi dan stack kosong untuk pendaftaran. |

Membatalkan prompt penimpaan dengan Ctrl+C akan mempertahankan konfigurasi yang ada dan keluar dengan status `130`. Penggantian noninteraktif memerlukan `--force`. Mulai Omnitron 0.4.15, `--automation`, `--database`, dan `--service` memilih kapabilitas independen untuk [starter proyek](./projects.md#choose-a-project) baru. Untuk workspace yang sudah ada, ikuti [panduan pendaftaran](./projects.md#bring-an-existing-project).

**Membaca baris child dari `omnitron list`.** Setiap baris yang menjorok ke dalam adalah satu entri dari topologi proses aplikasi, dan dua kolomnya menyampaikan informasi yang tidak dapat diwakili oleh satu angka saja.

Entri pool — yang mendeklarasikan `instances > 1` — menjalankan beberapa proses dan baris tersebut mencetak salah satu PID-nya, sehingga baris itu juga mencetak jumlah worker aktifnya: `transform (worker) ×2`. Ketika jumlah tersebut menyimpang dari yang dideklarasikan topologi, nilainya ditampilkan sebagai `×1/2` berwarna kuning; `doctor` melaporkan penyimpangan yang sama sebagai temuan.

`RST` menampilkan `-`, bukan `0`, ketika tidak ada yang menghitung mulai ulang baris tersebut. Supervisor menyimpan hitungan mulai ulang per child, dan pool bukanlah child supervisor, sehingga untuk baris pool jawaban yang akurat adalah bahwa hal itu tidak dilacak. `0` akan membuat "tidak pernah dimulai ulang" dan "tidak dihitung" tampak sama.

`UPTIME` adalah waktu aktif dari proses yang PID-nya dicetak oleh baris tersebut — bukan milik aplikasinya. Child yang dimulai ulang satu jam lalu di bawah aplikasi yang telah aktif selama seminggu akan terbaca satu jam.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Perintah ini menggunakan kolektor terbatas yang sama seperti Console **System**. Node bernama di-query melalui mesh terautentikasi. JSON mencakup target, waktu pengumpulan, kelengkapan, dan snapshot lengkap. Periksa `snapshot.unanswered` untuk melihat kegagalan per kolektor. Kode keluar 1 menunjukkan pembacaan yang tidak tersedia, usang, atau parsial, atau jam host yang terlalu jauh ke depan. JSON tetap berisi setiap pengukuran yang berhasil.

Start stack juga mengekspos hasilnya dalam JSON. `outcome: "confirmed"` mensyaratkan stack sedang berjalan, setiap aplikasi yang dilaporkan dalam kondisi online, dan tidak ada infrastruktur atau node yang hilang. Balasan parsial menyertakan sumber daya yang terdampak dan menetapkan kode keluar 1. Batas waktu transport membuat hasilnya tetap belum terkonfirmasi. Periksa stack dan riwayat deployment sebelum mengulangi permintaan.

## Pemantauan {#monitoring}

Mode residen menggunakan layanan owner dan guardian backend yang independen. Lihat [penggantian backend](./backend-handoff.md#independent-os-supervision) untuk persiapan, pemulihan crash, cakupan sistem, dan batasan kegagalan owner.

### `omnitron logs [app]` {#omnitron-logs-app}

Memantau log secara langsung. Kosongkan `[app]` untuk membaca log milik daemon sendiri.

| Opsi | Efek |
| ---- | ---- |
| `-f, --follow` | Mengalirkan entri baru |
| `-n, --lines <N>` | Menampilkan N entri terakhir (bawaan `50`) |
| `-l, --level <lvl>` | Tingkat keparahan minimum untuk `trace`, `debug`, `info`, `warn`, `error`, atau `fatal`. Gunakan `unknown` atau level yang ditentukan aplikasi untuk pencocokan persis. |
| `-g, --grep <pattern>` | Menyaring berdasarkan regex pesan |
| `--file` | Membaca dari berkas log (fallback otomatis saat daemon offline) |
| `--node <name-or-id>` | Membaca catatan tereplikasi dari satu node jarak jauh terdaftar; tidak pernah melakukan fallback ke berkas lokal |

Gunakan handle aplikasi lengkap untuk diagnostik produksi:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` meresolusi nama node atau prefiks ID unik melalui registry dan menggunakan kontrak `OmnitronLogs.streamLogs` yang sama seperti Console. `--node` dan `--file` bersifat saling eksklusif. Kosongkan `--node` untuk mesin lokal. Output JSON mencatat sumber dan node; hasil yang kosong tidak membuktikan bahwa tidak ada permintaan yang terjadi.

### `omnitron monit` {#omnitron-monit}

Dasbor terminal interaktif yang menampilkan status per proses secara langsung, CPU, memori RSS, dan jumlah mulai ulang. Tekan `q` untuk keluar; menolak `--json`.

### `omnitron health [app]` {#omnitron-health-app}

Laporan kesehatan gabungan daemon dan aplikasi dari indikator `titan-health`. Kosongkan `[app]` untuk ringkasan daemon lengkap; mendukung `--json` dan keluar dengan nilai bukan nol ketika status keseluruhan terdegradasi atau tidak sehat.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Snapshot CPU, memori, latensi, penghitung RPC, dan konfirmasi penyimpanan metrik (`storage.status`) saat ini. Mendukung `--json`.

| Opsi | Efek |
| ---- | ---- |
| `--local-postgres-waits` | Memeriksa wait agregat, penghitung tabel, `databaseBytes` seluruh basis data, ukuran relasi (`metrics_samples`, `logs`, `sync_ingested`), serta ukuran/pemindaian indeks `metrics_samples` menggunakan profil PostgreSQL control-plane lokal |

### `omnitron telemetry reset` {#telemetry-reset}

Administrator dapat mereset metrik dan log operasional secara terpisah di CLI atau Console.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Administrator dapat mempratinjau ukuran riwayat yang dipilih dengan `--dry-run` (bawaan). `--scope` menerima `metrics`, `logs`, atau `both`. `--review` dan `--receipt` memerlukan UUID v4 huruf kecil dan tidak dapat digabungkan satu sama lain maupun dengan `--dry-run`; flag `--scope`, `--review`, atau `--receipt` yang duplikat serta argumen posisional berlebih akan ditolak. Reset menghapus riwayat tersebut secara permanen untuk semua aplikasi di basis data PostgreSQL controller (`public.metrics_samples` dan/atau `public.logs`), termasuk salinan yang disinkronkan. Catatan audit, tanda terima sinkronisasi, berkas log, cadangan, dan basis data jarak jauh tetap utuh. Entri yang diantrekan atau entri baru dapat muncul setelah reset.

Konfirmasikan sekali dengan `--review <uuid>` dalam sesi dan cakupan yang sama dalam waktu dua menit. Kegagalan validasi pra-mulai melaporkan `outcome: "not-started"`. Jika respons konfirmasi hilang, CLI keluar dengan status `1` dan mengembalikan `{ scope, outcome: "unknown", receiptCommand }`; periksa `--receipt <uuid>` dengan cakupan yang sama daripada mengulangi reset.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Memeriksa kesehatan yang dilaporkan aplikasi, kesiapan yang dideklarasikan, dan ketersediaan HTTP/TCP. Proses yang hidup atau HTTP 200 tidak dapat mengesampingkan pemeriksaan aplikasi yang gagal. Tanpa nama aplikasi, menyertakan setiap aplikasi lokal dan infrastruktur stack yang dideklarasikan.

Gunakan `omnitron --json health-check [app]` untuk laporan terstruktur yang sama. Baik mode manusia maupun JSON keluar dengan status 1 ketika ada pemeriksaan yang terdegradasi atau tidak sehat; output JSON mempertahankan masing-masing pemeriksaan beserta alasannya.

### `omnitron discover` {#omnitron-discover}

Memindai kontainer Docker lokal dan host SSH terdaftar melalui `OmnitronDiscovery.scanAll` untuk memunculkan proses dan kontainer kelolaan Omnitron yang belum dilacak di registry. Berguna saat mengadopsi fleet yang sudah ada.

## Penskalaan {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Mengubah ukuran satu pool proses yang dideklarasikan dalam aplikasi bootstrap yang sedang berjalan. Nama proses wajib diisi; aplikasi klasik dan proses singleton tidak dapat diubah ukurannya. Jumlah harus berupa bilangan bulat aman positif. Pool tetap menerima 1 hingga `maxInstances` yang dikonfigurasi (ukuran yang dideklarasikan ketika tidak ada maksimum yang dikonfigurasi). Pool otomatis mempertahankan ukuran awal yang dideklarasikan sebagai minimum dan menggunakan maksimum yang dikonfigurasi, atau empat kali ukuran awalnya jika dihilangkan.

Hal ini mengubah keanggotaan runtime hingga restart. Ini tidak menulis ulang konfigurasi aplikasi; restart memulihkan ukuran yang dideklarasikan, dan penskalaan otomatis tetap aktif. Hasilnya melaporkan jumlah teramati dari pool yang dipilih. Bagi agen, `omnitron --json scale <app> <count> --process <name>` mengembalikan permintaan, observasi, dan `lifetime: "until-restart"`. Jika permintaan yang dikirim mengalami batas waktu atau hasilnya tidak diketahui, periksa pool tersebut sebelum mencoba ulang.

Owner harus mengiklankan `processPoolResize@1`. Owner yang lebih lama menolak permintaan tanpa mengubah aplikasi. Memperbarui backend saja tidak menambahkan kapabilitas ini ke owner yang sedang berjalan.

## Diagnostik {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Satu pemindaian menyeluruh terhadap seluruh instalasi, melaporkan masalah beserta
bukti yang mengidentifikasinya dan perintah untuk memperbaikinya.

Perintah ini membaca basis data secara langsung alih-alih melalui daemon,
karena daemon yang skemanya hilang tetap dapat menjawab RPC
dengan baik.

**Apa yang diperiksanya.** Setiap `id` temuan diawali dengan area asalnya,
sehingga tabel ini sama dengan daftar yang digunakan pada output:

| Area | Apa yang diperiksa |
| ---- | ------------------ |
| `daemon` | Apakah merespons, seberapa cepat, apakah baru saja restart, dan apakah sedang mengagregasi metrik |
| `app` | Aplikasi yang dikelola beserta sub-prosesnya, dan port yang diklaim terhadap port tempat aplikasi merespons |
| `disk` | Ruang kosong pada sistem berkas instans serta kesehatan Linux RAID atau NVMe. [Periksa peringatan penyimpanan](./diagnostics.md#host-storage-health). |
| `infra` | Kontainer infrastruktur, kesegaran probe bawaannya (`infra.health-probe`), margin kapasitas penyimpanan/MinIO (`infra.minio-capacity`, `infra.storage-reserve`, `infra.volume-capacity`, `infra.volume-comparison`), port yang dipublikasikan, dan kontainer yang terlepas dari stack |
| `db` | Keterjangkauan, tabel yang dibutuhkan daemon, migrasi yang tertunda, serta ukuran/bloat tabel pada `public.logs` dan `public.metrics_samples` (termasuk usia baris tertua dan panduan untuk pratinjau `omnitron telemetry reset --scope <metrics\|logs> --dry-run`) |
| `build` | Sumber yang lebih baru daripada output build-nya, sumber yang belum pernah di-build, dan daemon yang lebih lama daripada build yang sedang dijalankannya |
| `webapp` | Apakah konsol sedang disajikan dan apakah proxy-nya menjangkau daemon |
| `logs` | Satu pesan yang mendominasi error hari itu; pengulangan yang mendominasi sementara tidak ada satu pesan tunggal yang mendominasi; baris yang disimpan dua kali; operasi yang diulang tanpa batas |
| `alerts` | Aturan peringatan aktif yang ekspresinya tidak akan pernah terpicu |
| `metrics` | Apakah ada pembacaan CPU atau memori yang masuk sama sekali |
| `project` | Konfigurasi setiap proyek terdaftar, dibaca dari berkas alih-alih dari daemon |
| `auth` | Metode RPC mana yang merespons tanpa kredensial, dan apakah daemon dapat dijangkau dari luar host ini |
| `doctor` | Pemeriksaan yang gagal karena masalahnya sendiri, sehingga celah tidak pernah tersembunyi |

| Opsi | Efek |
| ---- | ---- |
| `--json` | Output yang dapat dibaca mesin (lihat di bawah) |
| `--volumes-only` | Periksa volume yang terpasang sesuai permintaan (dikelompokkan berdasarkan sidik jari socket, perangkat, dan ID sistem berkas, mendeteksi `capacityVaries`) |
| `--compare-volumes <file>` | Bandingkan observasi volume yang terpasang saat ini dengan snapshot JSON `--volumes-only` yang tersimpan |

Kode keluar bernilai `1` ketika ada temuan dengan tingkat keparahan `error`, sehingga
berfungsi dengan baik sebagai gerbang CI.

**Apa arti "tidak ada masalah ditemukan".** Pemeriksaan yang tidak dapat dijalankan
dilaporkan secara terpisah dari pemeriksaan yang berjalan dan tidak menemukan apa pun:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Basis data yang tidak dapat dijangkau akan menggugurkan lima pemeriksaan sekaligus dan
daemon yang tidak merespons menggugurkan tujuh. Tanpa bagian tersebut,
celah tersembunyi dan hasil yang bersih akan tercetak identik, padahal keduanya mengarahkan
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

`ok` berarti "tidak ada yang ditemukan"; `complete` berarti "semuanya sudah
diperiksa". Gerbang yang hanya membaca `ok` tidak dapat membedakan instalasi
yang sehat dari instalasi yang belum diperiksa.

Temuan membawa `id` yang stabil — `db.unreachable`,
`app.port-unreachable`, `infra.detached`, `build.stale-sources`,
`auth.anonymous-surface`, `logs.retry-loop`,
`project.config-unloadable`, dan seterusnya. Entri `skipped` menyebutkan
id yang seharusnya dilaporkan oleh pemeriksaannya, atau `prefix.*` jika satu pemeriksaan
melaporkan beberapa id.

`project.config-unloadable` layak diketahui sebelum Anda memerlukannya:
daemon menolak untuk berjalan terhadap konfigurasi yang tidak dapat dimuatnya,
alih-alih berjalan tanpa aplikasi apa pun, sehingga temuan ini sama dengan apa yang akan
diberitahukan oleh `omnitron up` yang gagal di direktori proyek tersebut. Pemeriksaan
ini membaca berkas secara langsung alih-alih bertanya kepada daemon, karena daemon
yang memegang konfigurasi yang dimuat berjam-jam lalu tidak dapat memberi tahu Anda
bahwa berkas tersebut telah disunting setelahnya.

### `omnitron storage roots` {#omnitron-storage-roots}

Pratinjau atau simpan identitas sistem berkas lokal instans (`device` + `inode`) untuk
reservasi batch penyimpanan pengendali opsional (dapat di-seed melalui
`OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT`, dan
`OMNITRON_STORAGE_SCRATCH_ROOT`):

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

Tambahkan `--native` untuk menargetkan host lokal bawaan secara langsung. Lihat
[Root penyimpanan dan reservasi batch](./infrastructure.md#storage-roots-and-batch-reservations).

### `omnitron inspect <app>` {#omnitron-inspect-app}

Diagnostik mendalam untuk sebuah aplikasi — layanan yang diekspos, rincian
memori, dan permintaan yang tertunda.

| Opsi | Efek |
| ---- | ---- |
| `--graph` | Render graf dependensi DI langsung alih-alih memori/layanan |
| `--format <mermaid|dot|json>` | Format graf (bawaan `mermaid`) |
| `--focus <token>` | Batasi graf ke satu token + closure-nya |
| `--direction <ancestors|descendants|both>` | Arah closure (bawaan `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Panggil metode RPC pada aplikasi yang dikelola:

```bash
omnitron exec api users findById u_42
```

Argumen diuraikan sebagai JSON jika terlihat seperti JSON, jika tidak
diperlakukan sebagai string.

### `omnitron env <app>` {#omnitron-env-app}

Tampilkan variabel lingkungan yang telah diselesaikan untuk sebuah aplikasi (setelah menggabungkan
penimpaan tingkat proyek, stack, dan per-aplikasi) dengan nilai rahasia disensor secara bawaan. Mendukung
`--json`.

| Opsi | Efek |
| --- | --- |
| `--reveal` | Tampilkan nilai rahasia dalam teks biasa (khusus `admin`; memanggil `OmnitronDaemon.revealEnv` dan mencatat entri di jejak audit) |

## Daemon jarak jauh {#remote-daemons}

Gunakan [pemeriksaan peran dan proses](#check-a-running-node) yang sama untuk node lokal maupun jarak jauh.

| Perintah | Efek |
| -------- | ---- |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Daftarkan remote (port bawaan `9700`) |
| `omnitron remote remove <alias>` | Hapus pendaftaran |
| `omnitron remote list` | Daftar remote yang terdaftar |
| `omnitron remote status <alias\|uuid> [--health]` | Periksa peran yang berjalan, observasi pemilik, dan proses aplikasi berdasarkan alias atau UUID node terdaftar yang persis (berikan `--health` untuk menyertakan kesehatan daemon/aplikasi saat ini dengan kode kegagalan terbatas) |

## Operasi fleet {#fleet-operations}

Agregasi di seluruh remote (dan daemon lokal).

| Perintah | Efek |
| -------- | ---- |
| `omnitron fleet status` | Status di seluruh fleet |
| `omnitron fleet health` | Kesehatan di seluruh fleet |
| `omnitron fleet metrics` | Metrik teragregasi di seluruh fleet |
| `omnitron fleet list` | Daftar anggota fleet beserta kesegaran heartbeat dan revisi penahanan penempatan aktif |
| `omnitron fleet drain <member-id> [--apply]` | Pratinjau (bawaan) atau pasang penahanan penempatan titik akhir persis; proses yang berjalan tetap hidup |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | Pratinjau atau bersihkan penahanan penempatan saat anggota memiliki heartbeat segar (`<= 30s`) dan revisi yang cocok |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | Pratinjau atau bersihkan penahanan penempatan pada anggota offline dan tandai sebagai offline (`admin`) |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | Verifikasi kumpulan aset statis lokal yang sebelumnya dipublikasikan terhadap byte permintaan dan tanda terima yang disematkan |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | Amati transisi sistem Linux langsung tanpa menghentikan beban kerja |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | Jalankan atau periksa transisi sistem Linux (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `status`) |

Untuk sistem Linux terdaftar, ikuti [pengiriman dan transisi](./cluster.md#linux-system-delivery).
Untuk aset aplikasi, lihat [penyiapan dan publikasi gateway](./releases.md#prepare-gateway).

## Klaster (pemilihan leader) {#cluster-leader-election}

| Perintah | Efek |
| -------- | ---- |
| `omnitron cluster status` | Otoritas terkonfirmasi, alasan, kesegaran lease, epoch, dan operasi berpagar penerima. Mendukung `--json` |
| `omnitron cluster step-down` | Lepaskan lease saat ini sebagai administrator |

Operasi klaster memerlukan `cluster.enabled: true` di dalam
konfigurasi daemon.

## Rahasia (terenkripsi saat tersimpan) {#secrets-encrypted-at-rest}

| Perintah | Efek |
| -------- | ---- |
| `omnitron secret set <key>` | Simpan secret menggunakan input terminal tersembunyi atau stdin |
| `omnitron secret set <key> --stdin` | Input stdin eksplisit untuk otomatisasi |
| `omnitron secret get <key>` | Baca secret yang telah didekripsi |
| `omnitron secret list` | Daftar semua kunci (nilai disembunyikan) |
| `omnitron secret delete <key>` | Hapus sebuah secret |
| `omnitron secret sync-probe-netrc <name> --key <key>` | Wujudkan atau putar secara atomik `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` di dalam `0700`) dari satu secret JSON vault `{ "user", "password" }` untuk [pemeriksaan kesehatan JSON-RPC terbatas](./infrastructure.md#bounded-jsonrpc-probes) |

`secret sync-probe-netrc` terhubung ke pengendali lokal aktif yang dipilih,
melakukan satu pembacaan vault, memvalidasi `<name>` (`^[a-z0-9][a-z0-9_-]{0,62}$`) dan
token kredensial ASCII yang dapat dicetak (menolak `"`, `#`, `\`, dan `:` di `user`),
menserialisasikan penulis serentak melalui direktori staging `0700` `.{name}.pending`,
melakukan `fsync` pada berkas dan direktori induknya, lalu mengganti nama `health.netrc`
secara atomik ke tempatnya. Perintah ini menolak symlink, hardlink, berkas tidak terkelola, mode/UID yang salah, atau
ukuran > 4096 byte; penulis yang terinterupsi akan meninggalkan `.{name}.pending` yang memblokir sinkronisasi baru
hingga operator memverifikasi penghentian dan membersihkan staging. Pasang direktori
induk secara read-only ke dalam kontainer alih-alih mengikat berkasnya secara langsung.

Daemon menyimpan amplop terenkripsi di penyimpanan status SQLite miliknya; bekas
`~/.omnitron/secrets.enc` adalah sumber migrasi lawas. Daemon yang sedang berjalan memiliki
hak tulis ke vault. Penulisan RPC yang ditolak tidak pernah jatuh kembali ke pengubahan berkasnya.

Kosongkan nilai untuk memasukkannya tanpa gema di terminal, atau berikan dari sumber aman
melalui stdin. Input dibatasi hingga 64 KiB; satu LF atau CRLF terakhir akan dihapus.
Input kosong dan sumber posisional/`--stdin` yang saling bertentangan akan ditolak. Nilai posisional
tetap kompatibel, tetapi mengeluarkan peringatan karena riwayat shell dan argumen
proses dapat mengeksposnya. `secret get` sengaja mencetak nilainya; gunakan
hanya ketika output tersebut memang dimaksudkan.

Simpan referensi di konfigurasi proyek, misalnya
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Referensi membatasi
aplikasi mana yang menerima nilainya. Jangan taruh kredensial di berkas sumber,
bundel frontend, atau argumen perintah. Enkripsi saat tersimpan tidak menghilangkan
kebutuhan untuk melindungi kata sandi vault, cadangan status, dan akun host.

Deployment jarak jauh mengirimkan konfigurasi yang telah diselesaikan dan lingkungan migrasi melalui
saluran stdin SSH milik Xec, alih-alih menyematkan kredensial dalam argumen perintah.
Lease deployment yang ada tetap memagari operasi tersebut. Konfigurasi node
diwujudkan dalam berkas privat (0600) sehingga aplikasi dapat restart secara independen
dari pengendali; administrator host tersebut dapat membacanya. Output migrasi
menggunakan penyensor diagnostik umum, tetapi aplikasi tetap harus menghindari pencetakan
nilai rahasia itu sendiri. Migrasi yang gagal atau terinterupsi tidak diulang secara otomatis:
periksa ledger-nya sebelum memutuskan apakah akan menjalankannya lagi.

## Penerapan {#deployment}

### Penerapan proyek — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` mengeksekusi baik pipeline penerapan satu langkah yang terdaftar (diperiksa terhadap `OMNITRON_DEPLOYMENT_TARGET` — lihat [Verifikasi tanda terima penerapan](./releases.md#deployment-target)) maupun penggantian rilis immutable yang telah ditinjau secara native:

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

Anda juga dapat menerapkan atau melakukan rollback ke rilis yang telah dibangun secara langsung melalui `omnitron stack start <project> <stack> --release <id>`. Kembali ke rilis sebelumnya menggunakan alur kerja yang telah ditinjau dan sama dengan ID sebelumnya. Untuk stack lokal, lihat [Sematkan stack lokal](./releases.md#pin-a-local-stack).

`omnitron deploy app` dan `omnitron rollback` dipertahankan sebagai penolakan: keduanya keluar dengan kode bukan nol tanpa mengubah aplikasi karena jalur per-aplikasi sebelumnya tidak dapat memasang versi yang diminta maupun memulihkan artefak yang lebih lama. Mutasi RPC yang bersesuaian juga menolak sebelum perubahan basis data atau proses terjadi.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Bangun artefak aplikasi tanpa mengirim atau menjalankannya. Untuk membangun rilis dengan commit sumber, manifes, dan gate, gunakan `omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Tampilkan alamat onion layanan tersembunyi Tor untuk setiap kontainer Tor pada mesin ini, atau persempit ke satu `[project]` dan `[stack]`. Mendukung `--json` global.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Infrastruktur {#infrastructure}

Kelola kontainer infrastruktur (Postgres / Redis / MinIO / kustom) yang diprovisikan per `omnitronConfig.infrastructure` milik aplikasi.

| Perintah | Efek |
| ------- | ------ |
| `omnitron infra up` | Provisikan dan jalankan semua layanan infra |
| `omnitron infra down` | Hapus kontainer yang dimiliki oleh konfigurasi standalone saat ini dan pertahankan volumenya. Opsi `--volumes` lama ditolak. |
| `omnitron infra status [--stack <project>/<stack>]` (alias `infra ps`) | Periksa host ini, atau selesaikan stack terdaftar dan tampilkan kontainer lokalnya atau observasi per-node jarak jauh. [Membaca inventaris](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Lihat log untuk satu atau semua layanan infra |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Buka shell PostgreSQL milik stack lokal atau jalankan SQL sekali. Perintah mengembalikan status keluar klien. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Buka shell Redis milik stack lokal atau eksekusi perintah Redis di basis data yang dipilih. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Dengan `--stack`, tinjau (`--dry-run`), eksekusi (`--review` + `--request-id` setelah menghentikan aplikasi dengan `--keep-infrastructure`), atau periksa (`--status`) migrasi melalui pemilik stack terdaftar (`OmnitronProject`); tambahkan `--release <id> --ledger <file>` untuk migrasi rilis lokal yang telah disiapkan dengan ledger per-program. Tanpa `--stack` pada ekosistem standalone, jalankan skrip workspace `pnpm run migrate` sesuai urutan dependensi. Lihat [Migrasi basis data](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Buat ulang kontainer yang dimiliki menggunakan volume yang sudah ada. |

Mutasi infrastruktur langsung memerlukan instalasi standalone. Untuk proyek yang mendeklarasikan stack bernama, gunakan siklus hidup proyek dan stack untuk memprovisikan atau menghapus kontainer. Node yang terdaftar memerlukan penerimaan melalui protokol siklus hidup klaster. Operasi kontainer langsung memverifikasi kepemilikan dan menggunakan ID Docker yang teramati sebelum penghapusan.

## Pipeline (otomasi Xec) {#pipelines-xec-automation}

| Perintah | Efek |
| ------- | ------ |
| `omnitron pipeline check <file>` | Validasi definisi JSON dan graf dependensinya secara offline |
| `omnitron pipeline list` | Tampilkan daftar semua pipeline |
| `omnitron pipeline show <id>` | Periksa satu definisi dan revisinya saat ini |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Buat definisi JSON, atau ganti revisinya yang telah ditinjau tanpa menimpa suntingan bersamaan |
| `omnitron pipeline prepare <id> --run-id <uuid> [--params-file <file>]` | Simpan permintaan yang telah ditinjau dan stabil tanpa mengeksekusinya |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Klaim dan mulai permintaan yang telah disiapkan sekali |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Lanjutkan checkpoint yang telah ditinjau tanpa memutar ulang pekerjaan yang telah selesai |
| `omnitron pipeline reconcile <runId>` | Periksa tanda terima peluncuran jarak jauh tanpa mengirimkan pekerjaan baru |
| `omnitron pipeline run <id> [--params-file <file>]` | Baca revisi saat ini dan kirimkan untuk dieksekusi |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Periksa langkah, percobaan, status, output yang dipertahankan, dan verifikasi tanda terima shell opsional |
| `omnitron pipeline cancel <runId>` | Minta pembatalan dan tunggu eksekusi yang dimiliki |

Semua metode RPC pipeline memerlukan `admin`. Parameter adalah data, bukan substitusi sumber. Eksekusi yang gagal, dibatalkan, dan terinterupsi menghasilkan kode keluar perintah status bukan nol. Lihat [Otomasi Xec](./automation.md) untuk definisi, batasan, dan perilaku pemulihan.

## Pencadangan {#backups}

| Perintah | Efek |
| ------- | ------ |
| `omnitron backup create [database]` | Mencadangkan satu basis data, atau setiap basis data stack yang diprovisikan secara lokal tanpa argumen |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Mengambil konten objek saat ini dari satu bucket |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Mengambil identitas onion dari satu stack |
| `omnitron backup full` | Mengunjungi basis data stack, bucket MinIO yang dideklarasikan, kunci Tor, dan status daemon di host ini |
| `omnitron backup list` | Menampilkan daftar cadangan beserta ID, stack, target, dan bucket-nya |
| `omnitron backup restore <id>` | Memulihkan ke origin yang tercatat |
| `omnitron backup schedule <target> <cron>` | Menjadwalkan satu basis data, `all` basis data, atau satu siklus `full` |
| `omnitron backup schedules` | Menampilkan jadwal yang dikonfigurasi, hasil terbarunya, dan eksekusi berikutnya |
| `omnitron backup unschedule <target>` | Menghapus jadwal |

Untuk mengecualikan satu basis data lokal dari siklus `all` atau `full` yang berulang, konfigurasikan
[pengecualian basis data terjadwal](./configuration.md#scheduled-database-exclusions)
pada daemon yang memiliki jadwalnya. `omnitron backup schedules` mengidentifikasi
basis data yang hanya tersedia untuk pencadangan manual. Keluaran JSON-nya menyertakan
`scheduledDatabaseExclusions` yang dimuat dan `excludedDatabases` untuk setiap siklus. Perintah manual
`omnitron backup create catalog/dev/cache` tetap mengambil basis data yang dipilih.

Gunakan proyek dan stack secara eksplisit untuk pencadangan sumber daya. Infrastruktur yang dipertahankan
saat penulis aplikasi dihentikan tetap dapat dialamatkan. Daemon memverifikasi
kepemilikan kontainer dan menggunakan ID imutabelnya. Indeks arsip mencatat
proyek, stack, dan bucket; pemulihan akan menolak origin yang tidak tersedia alih-alih
memilih stack lain. Arsip lama tanpa metadata origin memerlukan tepat
satu target lokal yang memenuhi syarat. Arsip objek lama merujuk pada bucket `storage`.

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

Siklus `full` melaporkan setiap target secara independen, termasuk inventaris bucket
yang tidak dideklarasikan dan kegagalan. Siklus ini mencakup sumber daya yang diprovisikan pada daemon penerima;
siklus ini tidak secara otomatis menghubungi daemon jarak jauh. Inventaris bucket MinIO berasal
dari `buckets` yang dideklarasikan stack. Pengambilan artefak eksplisit dapat menyebutkan
bucket lain pada layanan yang diprovisikan yang sama.

Konten objek mengalir melalui pipeline pencadangan bersama dengan konkurensi terbatas.
Setiap operasi memiliki direktori kredensial privat; kredensial tidak muncul di
argumen perintah host. Snapshot hanya dipublikasikan setelah transfer dan validasi
arsip selesai. Perubahan inventaris selama penyalinan, nama objek yang tidak didukung, dan nama
yang berbenturan pada sistem berkas portabel menyebabkan kegagalan eksplisit.

Arsip objek ini mempertahankan byte saat ini, bukan riwayat versi S3, kebijakan,
metadata objek, atau tag. Siklus penuh bukanlah snapshot atomik lintas layanan.
Hentikan sementara penulis saat konsistensi aplikasi diperlukan. Pemulihan menimpa
kunci yang diarsipkan, membiarkan kunci lain tetap utuh, dan memerlukan bucket yang sudah ada. Jika pemulihan
terhenti, rekonsiliasi tujuan sebelum melanjutkan penulis.

Dump basis data menggunakan berkas staging privat dan satu tenggat waktu untuk proses lokal,
kompresi, penulisan berkas, dan publikasi. Anggaran waktu transfer basis data default adalah
30 menit per dump atau pemulihan. Konfigurasikan pada setiap daemon, seperti yang dijelaskan dalam
[kebijakan pencadangan basis data](./configuration.md#database-backup-policy). Tujuan
dibuat secara eksklusif; berkas yang sudah ada tidak pernah ditimpa. Konten berkas dan
direktori induknya disinkronkan sebelum publikasi yang berhasil diakui. Jika publikasi
atau pengindeksan tidak dapat dikonfirmasi, tujuan yang lengkap dipertahankan dan galat
menyebutkan berkas serta ketidakpastian tersebut. Periksa jalur tersebut dan indeks cadangan sebelum
mengulangi operasi.

Catatan `.meta.json` historis hanya dihapus setelah indeks SQLite secara tahan lama
mengonfirmasi identitas dan metadata yang sama. Galat basis data, catatan yang berkonflik, atau
kegagalan penghapusan berkas mempertahankan sumber untuk percobaan ulang nanti. Ini melindungi indeks;
ini tidak memverifikasi bahwa suatu arsip dapat memulihkan data aplikasinya.

Permintaan yang gagal, pengambilan parsial, dan siklus pengambilan kosong mengembalikan status keluar CLI
bukan nol. Mutasi pemulihan dan jadwal memerlukan pengakuan positif.
Perintah baca membedakan data diagnostik yang hilang dari indeks kosong dan tetap
menampilkan stack yang belum tercakup ketika belum ada cadangan atau jadwal. Siklus terjadwal yang sebelumnya gagal
tetap menjadi peringatan dalam kueri status yang sebaliknya berhasil.

`omnitron backup schedules` melaporkan anggaran waktu transfer basis data yang berlaku dan
`databaseFreshness` (`source: 'postgres-index'`, yang mempartisi basis data PostgreSQL lokal
yang diinventarisasi ke dalam `withinSchedule`, `overdue`, `missing`, `unscheduled`,
`excluded`, `unconfirmed`, ditambah `unreachableStacks` dan `inventoryIncomplete`,
yang juga disertakan dalam `omnitron backup list`) di samping
jadwal dan hasil terakhirnya; `--json` mengembalikan data diagnostik yang sama.
Anggaran waktu yang kedaluwarsa adalah operasi yang gagal, bukan cadangan parsial yang berhasil.
Pemulihan PostgreSQL mengabaikan berkas startup `psql` pribadi dan berhenti pada galat SQL
pertama. Baik galat SQL maupun batas waktu habis tidak membatalkan pernyataan yang sudah diterapkan ke
target: pemulihan bukanlah satu transaksi tunggal. Biarkan penulis tetap berhenti dan
periksa tujuan sebelum memutuskan apakah akan memulihkan lagi atau memulihkan dengan
cara lain.

Klien Docker lokal yang keluar tidak membuktikan bahwa perintah di dalam kontainernya telah
berhenti. Pipeline melaporkan pembersihan yang belum terselesaikan alih-alih mengklaim penghentian.
Anggaran waktu basis data berlaku untuk setiap dump atau pemulihan PostgreSQL di daemon ini;
transfer S3 dan arsip Tor memiliki batas terpisah. Penimpaan per basis data dan
penghentian eksekusi di dalam kontainer yang terverifikasi belum diimplementasikan.

### Memeriksa dan merekonsiliasi satu operasi {#backup-operation-recovery}

**Tersedia mulai Omnitron 0.4.13.** Perintah-perintah ini mengekspos kontrak operasi
`OmnitronBackups` yang ada. Mereka menggunakan tanda terima yang sama dengan controller;
tidak ada registri tugas CLI yang terpisah.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` mencantumkan upaya pencadangan dan pemulihan yang belum selesai. Dengan UUID lengkap, perintah ini
membaca upaya tersebut, termasuk riwayat terminalnya. Pemeriksaan bersifat baca-saja.
Pembatalan dan rekonsiliasi memerlukan administrator dan revisi persis
yang diperiksa. Revisi yang kedaluwarsa akan gagal tanpa mengambil revisi yang lebih baru dan
mengulangi tindakan.

`reconcile` mengamati eksekusi yang sama; perintah ini tidak pernah mengulangi dump atau pemulihan.
`cancel` meminta pemilik untuk menghentikan upaya tersebut dan menunggu konfirmasi berbatas waktunya.
Rekonsiliasi yang berhasil dapat mengembalikan cadangan berstatus **gagal**: itu berarti eksekusinya yang berhenti
telah dikonfirmasi, bukan berarti arsip telah dibuat. Hasil yang belum selesai atau tidak diketahui
mengembalikan kode keluar bukan nol dan `BACKUP_OUTCOME_UNCONFIRMED`, dengan tanda terima lengkap
di dalam galat JSON. Upaya yang belum ditinjau tetap mempertahankan klaim sumber dayanya. Kedua perintah tidak mempromosikan
arsip yang tidak lengkap ataupun membuat ID kontainer fiktif ketika pembuatannya tidak diakui.

Pada backend yang dibangun dengan `982499fb`, transfer basis data yang kedaluwarsa membawa
kode `BACKUP_DEADLINE_EXCEEDED`. Baca `state`-nya sebelum bertindak. Tanda terima `failed`
mengonfirmasi bahwa eksekusi telah berakhir. Tanda terima `unknown` berarti tenggat waktu
telah habis dan eksekusi masih memerlukan rekonsiliasi. UUID operasi menautkan
tanda terima ke diagnostik daemon beserta fase transfer dan jumlah byte
arsip. Pada build yang lebih lama, cari siklus terjadwal atau galat daemon yang cocok
ketika tanda terima hanya melaporkan `BACKUP_FAILED`.

### Meninjau cadangan yang tidak diketahui {#backup-unknown-review}

**Tersedia mulai Omnitron 0.4.13.** Ketika rekonsiliasi eksekutor tidak dapat memastikan
hasil pencadangan basis data, administrator dapat menggunakan `omnitron backup acknowledge`
untuk mengizinkan pencadangan baru tanpa mengklaim bahwa pencadangan lama berhasil, gagal, atau berhenti:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Perintah ini mencatat aktor yang diautentikasi, alasan, stempel waktu, dan revisi
yang ditinjau dalam tanda terima asli. Statusnya tetap `unknown`; tidak ada
bukti penyelesaian atau arsip tersertifikasi. Arsip yang ada dan berkas staging yang belum terselesaikan
tetap utuh. ID operasi lama tidak dapat dijalankan lagi. ID cadangan **baru** dapat
mengklaim basis data, sementara pemulihan dan efek lain pada sumber daya tersebut tetap diblokir
hingga rekonsiliasi native mengonfirmasi bahwa eksekusi lama telah berhenti atau tidak ada.
Controller menolak peninjauan selama masih memiliki upaya tersebut atau sedang menyiapkan
serah terima runtime. `backup operations` terus menampilkan upaya yang tidak diketahui yang telah ditinjau.

Status keluar nol hanya mengonfirmasi bahwa peninjauan telah dikomit. Setelah respons yang
terhenti, periksa tanda terima asli alih-alih mengulangi keputusan dengan
revisi yang lebih baru. Pembatalan dan rekonsiliasi mempertahankan pemeriksaan hasilnya masing-masing.

Untuk controller yang dibuat sebelum RPC ini, `--offline` menggunakan jurnal operasi yang sama.
Opsi ini mengharuskan semua layanan terkelola dihentikan melalui siklus hidup normal, penghentian
bersih pemilik yang tercatat dan bukti proses native, serta runtime terpilih
yang mendukung peninjauan cadangan. Perintah ini **tidak** menghentikan layanan itu sendiri. Siapkan
jendela pemeliharaan dan rollback sebelum menggunakan jalur ini; perintah online normal
tidak memerlukan penghentian pada controller yang mendukung.

Setelah peninjauan dicatat, pemilihan runtime, penggantian backend, dan pemulihan
akan menolak controller yang tidak dapat mempertahankan riwayat serta pembatasan pemulihannya.
Rollback harus mempertahankan backend yang kompatibel, meskipun rilis aplikasi atau
pemilik eksekusi kembali ke versi sebelumnya. Ini adalah keputusan admisi,
bukan perbaikan atas tanda terima eksekusi yang hilang.

Jadwal tetap bertahan saat daemon dimulai ulang; jadwal tidak berjalan saat daemon mati.
Pengambilan aktif, pemulihan, dan retensi terjadwal memblokir serah terima backend. Persiapan
menjeda penerimaan jadwal, dan serah terima yang dibatalkan mengaktifkan kembali jadwal yang tersimpan.

Omnitron 0.4.9 juga memagari operasi eksplisit `OmnitronBackups.deleteBackup`.
Penghapusan arsip bersifat asinkron, sehingga penghapusan berkas besar tidak menghentikan
RPC atau heartbeat. Pemulihan dan penghapusan satu arsip diserialisasikan; arsip
yang independen tetap independen. Penghapusan baru diakui setelah berkas dan
entri indeksnya dihapus. Jika gagal, periksa ID yang dilaporkan sebelum mencoba ulang:
berkas mungkin sudah tidak ada sementara indeks mempertahankan pembersihan yang belum selesai.
Perintah daftar tidak pernah menyelesaikan penghapusan tersebut secara implisit.

## Kubernetes {#kubernetes}

| Perintah | Efek |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Menampilkan daftar pod Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Menskalakan deployment |

## Node (mesin infrastruktur) {#nodes-infrastructure-machines}

Daftarkan mesin fisik / virtual untuk operasi fleet dan
deploy jarak jauh. Berbeda dari `remote daemons` — node adalah target
SSH yang mungkin menjalankan daemon atau tidak.

| Perintah | Efek |
| -------- | ---- |
| `omnitron node list` (alias `ls`) | Node terdaftar dan konektivitas terakhir yang diamati. `--json` mengembalikan ID lengkap di `data.nodes`. |
| `omnitron node add ...` | Daftarkan node (lihat flag di bawah) |
| `omnitron node update <id> ...` | Perbarui node |
| `omnitron node remove <id>` (alias `rm`) | Hapus node |
| `omnitron node check [id]` | Pemeriksaan konektivitas (semua node jika dihilangkan) |
| `omnitron node ssh-keys` | Tampilkan daftar kunci SSH yang tersedia dari `~/.ssh/` |
| `omnitron node reconcile <node>` | Periksa metrik historis yang belum terverifikasi; khusus administrator |
| `omnitron node alert-drill <node> [--reconnect]` | Antrekan dan verifikasi [insiden uji bertanda](./observability.md#alert-drill) dari satu worker yang terdaftar. Memerlukan administrator. |

Gunakan `omnitron --json node list` untuk otomatisasi fleet. Setiap node menyertakan ID lengkap, endpoint, runtime, tag, dan status terbaru. Status null berarti controller belum memiliki pengamatan apa pun. Perintah yang sama juga bekerja terhadap controller versi lebih lama.

Perkakas browser dan CLI yang menginterpretasikan hasil node-check mentah dapat mengimpor
`omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED`, serta tipe `OmnitronCheck` /
`OmnitronFinding` dari `@omnitron-dev/omnitron/node-check`. Modul ini mengklasifikasikan
setiap pengamatan menjadi `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`
sehingga timeout SSH atau output yang tidak valid tidak pernah salah dibaca sebagai `not-installed` atau
`not-running`.

Untuk autentikasi kunci SSH, registri node menyimpan referensi file atau kunci privat terenkripsi. Membaca atau mengedit node menampilkan **Keep stored key** untuk kunci inline. Mengubah host, port, atau akun SSH node memerlukan pilihan kredensial yang eksplisit. Kunci inline yang ada akan dipindahkan ke vault saat startup. Jika vault tidak tersedia, kredensial asli tetap dipertahankan untuk pemulihan dan controller melaporkan migrasi yang tertunda.

`node reconcile` bersifat read-only kecuali `--restore` disertakan. Perintah ini membandingkan
sampel sumber yang disimpan dengan PostgreSQL menggunakan timestamp asli, nilai, dan label
yang dinormalisasi. Sampel yang cocok digunakan kembali; sampel yang hilang dipulihkan melalui
transaksi penyimpanan tahan lama Titan. Sumber menerima bukti hanya setelah commit tersebut.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` memiliki nilai default `1` dan menerima `1..2000`; satu halaman berisi paling banyak 256 entri
dan 2 MiB. Output JSON mencakup jumlah, baris sumber yang belum terselesaikan, dan objek `continuation`.
Lanjutkan `after`, `through`, dan `epoch`-nya menggunakan `--after`, `--through`, dan
`--epoch`. Setelah acknowledgement gagal, coba lagi kursor yang sama. Mengulangi
perbaikan yang sudah selesai tidak membuat sampel baru.

Sumber harus mendukung protokol rekonsiliasi. Node yang lebih lama tanpa entri
yang belum terverifikasi akan merespons sebagai no-op. Untuk node lebih lama yang memiliki celah data, siapkan
pembaruan yang kompatibel atau worker pemeliharaan yang telah ditinjau; perintah ini tidak mengeksekusi
kode SSH secara diam-diam. Lihat [rekonsiliasi historis](./cluster.md#reconcile-historical-metric-receipts).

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
Pipe dibaca hingga EOF; satu LF/CRLF terakhir dihapus, sedangkan spasi tetap dipertahankan.
Input dibatasi hingga 64 KiB. Rahasia tidak pernah menjadi argumen baris perintah.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

Pada `node update`, rahasia tersebut menjadi milik metode autentikasi terdaftar node kecuali
`--ssh-auth` mengubahnya secara eksplisit. Dengan demikian, node yang sudah diautentikasi dengan kunci menerima
frasa sandi kunci tanpa perlu mengulangi `--ssh-auth key`.

## Webapp (UI konsol) {#webapp-console-ui}

| Perintah | Efek |
| -------- | ---- |
| `omnitron webapp build` | Bangun bundel React + Vite |
| `omnitron webapp start [-f]` | Mulai Console dan aktifkan autostart; `-f, --force` secara eksplisit mengganti container yang dimiliki oleh instans ini |
| `omnitron webapp stop` | Hentikan Console milik instans ini dan nonaktifkan autostart |
| `omnitron webapp status` | Baca status container dan alamat yang dipublikasikan |
| `omnitron webapp open` | Buka Console, memulainya sementara jika diperlukan tanpa mengubah autostart |

Omnitron 0.4.13 menyediakan satu siklus hidup Console untuk CLI dan daemon. Start menggunakan
soket administrator lokal milik daemon yang melayani serta port dan kebijakan publikasi yang
dikonfigurasi. Status dan stop memeriksa Docker secara independen, sehingga backend yang
gagal tidak menghalangi penghentian Console-nya. Pembaruan runtime yang sedang aktif dan telah ditinjau
mereservasi perubahan Console hingga tanda terimanya mencapai status terminal.
Operasi siklus hidup lokal ini menggunakan penguncian asli macOS/Linux.

Kelima perintah mendukung `--json` global. Output build mencakup `distPath` dan
`durationMs`; output subproses builder ditangkap. Start melaporkan `running`,
`healthy`, `port`, `url`, dan `autoStart` yang diamati; stop melaporkan `stopped` dan
`autoStart`. Nilai `autoStart` null berarti tidak ada konfigurasi daemon tersimpan yang dapat
diperbarui. Open menunggu peluncur browser sistem dan melaporkan `browserOpened`
serta apakah perintah tersebut memulai Console terlebih dahulu.

Kesalahan siklus hidup membedakan `outcome: "not-started"` (misalnya, daemon
tidak ada), `"unknown"` (operasi container gagal dan mungkin telah membuat perubahan
parsial), dan `"applied"` (tindakan Console selesai, tetapi langkah berikutnya,
seperti membuka browser sistem, gagal). Outcome applied
bukan merupakan rollback. Periksa `omnitron --json webapp status` sebelum mencoba lagi.


## Basis pengetahuan (MCP) {#knowledge-base-mcp}

| Perintah | Efek |
| -------- | ---- |
| `omnitron kb mcp` | Mulai server stdio MCP untuk asisten AI |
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

Digabungkan dengan output `--json`, ini sudah cukup untuk menggerakkan pipeline CI atau
agen mana pun.

## Tips {#tips}

- **`omnitron --json status | jq ...`** — pipe ke jq untuk pemeriksaan apa pun yang dapat
  dibuat skripnya.
- **`omnitron logs my-app -f --grep error`** — persempit pemantauan lanjutan pada
  pola penting.
- **`omnitron exec my-app users findById '"u_42"'`** — perhatikan string
  JSON yang diapit tanda kutip untuk argumen tersebut.
- **`omnitron status` sebelum `up`** — memeriksa apa yang sudah
  berjalan mencegah double-start yang tidak disengaja.
- **`omnitron --json`** dalam alur kerja agen — jangan pernah mem-parsing
  output bergaya (styled); formatnya tidak stabil.

## Rilis {#releases}

`omnitron release` membangun dan memverifikasi artefak dari commit proyek dan
runtime. Lihat [Rilis dan verifikasi](./releases.md) untuk perintah build, atestasi,
transfer artifact-store, dan retensi.

Gunakan `omnitron release status <project>` untuk melihat status stack saat ini, keterjangkauan
node, dan jumlah aplikasi di samping deployment terakhir yang tercatat.
`--json` membawa bukti yang sama. Exit `2` menandakan jawaban yang tidak lengkap,
termasuk identitas rilis saat ini yang tidak dilaporkan; hal ini tidak boleh diperlakukan sebagai
"tidak ada yang di-deploy". `release list` dan `show` menjelaskan artefak controller
dan riwayat audit, bukan klaim bahwa artefak tersebut sedang berjalan saat ini.

`omnitron release status <project> --inspect-installed` menambahkan inspeksi read-only
eksplisit terhadap arsip yang tersimpan, bootstrap, dan build framework yang dilaporkan untuk setiap stack.
Perintah ini tidak me-restart aplikasi atau mengubah bukti peluncurannya. SHA-256 arsip
dan jumlah byte mengidentifikasi setiap rilis katalog yang cocok; modifikasi,
kecocokan yang ambigu, dan backend node yang tidak tersedia tetap terlihat. JSON menyimpan hasil
ini di `installed`, terpisah dari tanda terima peluncuran terverifikasi dan riwayat audit.
Bootstrap yang cocok adalah pemeriksaan parsial, bukan bukti dari semua kode yang terpasang atau dimuat.
Operasi ini tersedia bagi viewer dan dibatasi oleh batas node, arsip, dan waktu.

## Perintah operasional tambahan {#additional-operational-commands}

| Perintah | Perilaku dan opsi penting |
| --- | --- |
| `omnitron stack account <project> <stack>` | Menjalankan alat akun proyek pada stack jarak jauh. `--username` membuat akun dan menyimpan kata sandi yang dihasilkannya di vault; `--show` dan `--census` memeriksanya. `--remove` memerlukan ID akun. Proyek menyediakan model peran dan implementasi alatnya. |
| `omnitron stack maintenance <project> <stack> [action]` | Membaca kunci pemeliharaan gateway secara default. `on --minutes 15` menetapkan kunci berbatas waktu; `off` melepaskannya. |
| `omnitron remote restart <alias> <app>` | Memulai ulang aplikasi yang disebutkan pada daemon jarak jauh terdaftar. |
| `omnitron fleet rollout import <runtimes...>` | Memasukkan build Linux tersegel di bawah akun pengontrol. Impor yang identik menggunakan kembali entri katalog yang tidak dapat diubah (immutable). |
| `omnitron fleet rollout builds` | Mencantumkan commit katalog, arsitektur, versi Node, dan digest. Mendukung `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Menyimpan batch dan memulai kualifikasi. `--stage` mendistribusikan build katalog yang cocok. `--apply` mengirimkan rencana setelah setiap node lolos kualifikasi. `--wait` mengikuti proses kualifikasi atau aktivasi. Gunakan `--request-id <uuid>` untuk pengiriman yang idempoten. |
| `omnitron fleet rollout apply <id>` | Memulai pembaruan backend terkelola yang telah ditinjau sesuai urutan yang direncanakan. |
| `omnitron fleet rollout status [id]` | Membaca rencana yang tersimpan dan hasil setiap server. Gunakan `--wait` untuk mengikutinya. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Memeriksa hasil yang belum pasti terhadap bukti node saat ini (gunakan `--superseded-by` saat melakukan rekonsiliasi terhadap commit tersegel yang lebih baru). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Mempertahankan kumpulan aset statis yang tidak dapat diubah di seluruh rilis pada node jarak jauh atau secara lokal (`--local`). Lihat [Kumpulan aset statis yang tidak dapat diubah](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Alur kerja kustodian Unix-socket lokal untuk persetujuan bilateral Ed25519 + X25519 atas binding infrastruktur warisan. Lihat [Binding infrastruktur yang dipertahankan](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Memeriksa CLI penyedia Agent Studio yang terpasang secara lokal dan kesiapan adaptor. |
| `omnitron studio connect [project] [--planning] [--account <id>] [--provider <name>] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Menghubungkan adaptor langganan lokal ke ruang kerja proyek atau ruang perencanaan. Lihat [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Membangun dan memasang Omnitron pada node terdaftar. Mulailah dengan `--dry-run`; `--keep` mengontrol versi yang dipertahankan. Pohon kerja yang kotor memerlukan `--allow-dirty`. |
| `omnitron secret generate <key>` | Menghasilkan rahasia vault tanpa mencetak nilainya. `--bytes` menerima 16–1024, default 32; `--encoding` menerima base64, base64url, atau hex. |
| `omnitron secret copy <from> <to>` | Menyalin nilai antar kunci vault tanpa mencetaknya. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Menghasilkan pasangan kata sandi RPC dan nilai autentikasi bitcoind. Memerlukan `--user-key` dan `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Memeriksa layanan host jarak jauh tanpa mengubahnya. Pemilih opsional yang dapat diulang: `--unit`, `--path`, `--snap`, `--config`. Kunci konfigurasi kredensial akan ditolak. |
| `omnitron audit` | Mencantumkan perubahan control-plane, dimulai dari yang terbaru. Filter dengan `--action`, `--resource`, `--actor`, dan `--before`. Lanjutkan halaman dengan `--before-id <entry-id>`; jangan menggabungkan kedua opsi kursor tersebut. `--limit` menerima 1–500, default 50. |

Mode pembersihan akun merupakan bagian dari alat proyek: `--leftovers` melakukan sensus, `--leftovers rehearse` mempratinjau penghapusan dalam transaksi yang di-rollback, dan `--leftovers apply` meminta penghapusan yang di-commit. Periksa sensus dan kebijakan proyek sebelum menerapkan pembersihan.

Tanda terima (receipt) rencana fleet mengekspos `backupOperations` setiap target. CLI dan Console menampilkan ID, revisi, dan sumber dayanya sebelum rencana diterapkan. Arsip yang telah selesai tetap tersedia. Upaya yang sudah selesai tidak perlu dibatalkan; upaya aktif yang berubah atau baru memerlukan peninjauan ulang. Rollback otomatis tidak memiliki izin untuk membatalkan pencadangan yang dimulai setelah perencanaan.

## Pemulihan fleet dan ingress host {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` meminta node terpilih untuk memulihkan aktivasi bundel dari tanda terimanya. Gunakan tanda terima yang dihasilkan oleh operasi terkait; pemulihan bukanlah rilis baru atau perintah untuk menerapkan file sembarangan.

`omnitron infra ingress` mengelola ingress milik host secara independen dari stack aplikasi. Operasi berbasis manifes menggunakan `expectedGeneration` untuk pemeriksaan compare-and-swap, sehingga rencana yang kedaluwarsa tidak dapat menimpa status pemilik yang lebih baru:

- `omnitron --json infra ingress configure <host.json>` — pengaturan satu kali proksi host yang tidak dapat diubah
- `omnitron --json infra ingress status` — membaca generasi terkonfigurasi dan teramati, `ownerRevisions`, dan `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — pemeriksaan admisi baca-saja (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — staging yang tidak dapat diubah + `nginx -t` nyata (`nativeConfigValidated: true`, mengembalikan `ownerRevision`)
- `omnitron --json infra ingress apply <manifest.json>` — publikasi symlink atomik + pengakuan loopback (mendukung `preparedOwnerRevision` dan `takeover` warisan awal)
- `omnitron --json infra ingress remove <manifest.json>` — menghapus satu pemilik `(project, stack, app)`
- `omnitron --json infra ingress restore <manifest.json>` — melakukan rollback satu pemilik menggunakan `fromGeneration`, `expectedGeneration`, dan `expectedOwnerRevision`
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — melakukan rollback serah terima origin warisan sequence-1 awal sebelum tenant lain bergabung
- `omnitron --json infra ingress recover` — merekonsiliasi jurnal publikasi atau pengambilalihan yang terganggu

Lihat [Ingress publik milik host](./infrastructure.md#host-owned-public-ingress) untuk skema manifes dan prasyarat pengambilalihan.

Untuk jendela pemeliharaan terkendali, pertahankan domain pemilik, TLS, dan port yang dicadangkan, serta gunakan `[{ "path": "/", "deny": 503 }]` untuk setiap lokasi rute. Validasi dan terapkan sebelum mengubah layanan atau mount statisnya. HTTPS mengembalikan `503`, `Retry-After: 60`, dan `Cache-Control: no-store`; pemilik lain tetap mempertahankan rute mereka. Simpan generasi sebelumnya dan revisi pemilik pemeliharaan untuk `infra ingress restore`. Buka lalu lintas hanya setelah pemeriksaan kesiapan privat berhasil. Memulihkan ingress hanya mengubah perutean, bukan proses aplikasi atau data. Pemeliharaan tetap bertahan di seluruh restart daemon hingga ada publikasi atau pemulihan eksplisit.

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
| `omnitron access sign-owner-recovery <manifest>` | Menandatangani pendaftaran yang ditinjau pada host commissioning luring. Berikan `--key-file` dan `--output` untuk menulis pendaftaran tertandatangani publik. [Pemulihan pemilik](./auth-rbac.md#installation-owner-recovery) |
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

`omnitron files` berbagi layanan file Console yang teraudit. Perintahnya mencakup `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish`, dan `upload-abort`. Semuanya mendukung `--json`; mutasi yang diperiksa menggunakan `--version` yang teramati. Untuk satu direktori, `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` memilih file arsip atau folder yang dipulihkan secara eksplisit; `archive-formats --node <source> --to-node <destination>` memeriksa pasangan node. Lihat [Ruang kerja file](./files.md) untuk flag, contoh, kepemilikan, batas, dan pemulihan.

JSON status/penghentian stack menyertakan `stopOperation` yang tahan lama dengan konfirmasi per node. Balasan yang hilang dianggap belum terkonfirmasi, dan CLI keluar dengan status gagal hingga setiap node yang diperlukan mengakui penghentian tersebut. Lihat [penghentian stack terkonfirmasi](./projects.md#confirmed-stack-stops) untuk percobaan ulang, binding alokasi yang ada, dan prasyarat peningkatan.

## Lihat juga {#see-also}

- [Arsitektur](./architecture.md) — apa yang dilakukan setiap komponen
- [Daemon](./daemon.md) — apa yang sebenarnya dilakukan `up` / `down`
- [Referensi layanan](./services-reference.md) — permukaan RPC yang ditargetkan setiap perintah CLI
- [Console](./console.md) — padanan GUI-nya

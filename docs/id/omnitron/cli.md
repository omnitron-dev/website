---
sidebar_position: 3
id: "id/omnitron/cli"
slug: "/id/docs/omnitron/cli"
title: "Referensi CLI"
description: "Cari perintah berdasarkan tugas, periksa apa yang diotorisasi oleh tinjauan, dan temukan panduan operator yang sesuai."
locale: "id"
canonicalId: "omnitron/cli"
canonicalSha256: "c270553b3796797a"
---

# Referensi CLI {#cli-reference}

`omnitron <command>` adalah biner tunggal. Perintah manajemen menggunakan Netron RPC
melalui `~/.omnitron/daemon.sock`. Perintah build lokal, konfigurasi, dan migrasi
dijalankan di proses CLI; migrasi aplikasi dapat berjalan tanpa daemon yang sedang
berjalan.

Gunakan `omnitron <group> <command> --help` untuk memeriksa opsi pada instalasi Anda. Halaman ini mengikuti [revisi sumber di indeks API](../reference/api-index.mdx). Beberapa perintah memerlukan pengontrol yang lebih baru daripada yang tersedia di paket yang dipublikasikan.

## Memeriksa node yang berjalan {#check-a-running-node}

Mulailah dengan pemeriksaan baca-saja (*read-only*). Ganti `edge` dengan nama dari daftar.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Apa yang ingin Anda ketahui | Tempat untuk memeriksa |
| --- | --- |
| Kode mana yang mengirimkan permintaan? | Versi CLI milik mesin yang menjalankan perintah, bahkan untuk permintaan jarak jauh (*remote*). |
| Apakah seluruh node diperbarui? | Bandingkan paket dan commit Git di setiap baris backend, owner, dan guardian. Serah terima (*handoff*) backend dapat meninggalkan peran lain pada build yang lebih lama. |
| Apakah observasi ini terbaru? | Periksa **Owner RPC**, usia observasi, dan epoch owner sebelum menafsirkan status proses. |
| Mengapa aplikasi yang berjalan tidak memiliki PID? | Sebuah grup dapat memiliki beberapa proses. Perluas terminal Anda dan baca baris proses yang menjorok ke dalam untuk melihat nama, status, dan PID masing-masing. Tanda hubung berarti tidak ada PID yang diberikan untuk baris tersebut. |
| Apakah aplikasi siap melayani permintaan? | Gunakan `omnitron stack status <project> <stack>` untuk konfirmasi kesehatan dan rilis. Proses yang online masih bisa menunggu dependensi. |

Peer yang lebih lama mungkin menghilangkan versi atau proses anak. Anggap `not reported` sebagai bukti yang hilang. Untuk otomasi, jalankan `omnitron --json remote status edge` dan periksa peran serta generasi aplikasi yang dikembalikan.

## Memeriksa satu stack {#inspect-one-stack}

Pilih pertanyaan dan masukkan nama-nama dari `omnitron stack list`. Pembuat perintah
ini hanya memformat perintah baca-saja. Nama tetap berada di browser Anda.
Jalankan sendiri perintah yang dihasilkan terhadap pengontrol yang dituju.

<StackInspection hydrate="visible" locale="id" />

Sebagai contoh, mulailah dengan snapshot, lalu tunggu dua observasi sehat
dari proses yang sama. Ubah `reports` dan `dev` menjadi proyek dan stack Anda.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Mengapa menunggu dua kali?** Pengganti dapat menjadi online di antara observasi.
CLI memeriksa generasi, PID, dan jumlah restart dari setiap proses, bersama dengan
bukti rilis, peluncuran, dan infrastruktur. Perubahan identitas akan memulai
pasangan observasi baru. Timeout membiarkan stack tetap tidak tersentuh.

Jika prasyarat tidak ada, [periksa perubahan yang direncanakan](#stack-management)
sebelum memutuskan untuk memulai. Untuk transfer jarak jauh, bandingkan operasi
dengan [catatan deployment](#trace-a-deployment). Anda juga dapat
[memeriksa cakupan yang sama di Console](./console.md#workspace-and-stack-scope).

## Opsi global {#global-options}

| Opsi / Env                                | Efek                                                               |
| ----------------------------------------- | ------------------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json`         | JSON yang dapat dibaca mesin; menonaktifkan spinner dan styling    |
| `--version`                               | Mencetak versi CLI                                                 |
| `--help`                                  | Bantuan per perintah                                               |

Perintah yang mendukung `--json` mengembalikan satu hasil `{ "ok": true, "data": ... }`
pada stdout; kesalahan menggunakan `{ "ok": false, "error": ... }` pada stderr. Output
mesin adalah kontrak tindakan yang eksplisit. Perintah yang tidak didukung menolak flag
tersebut **sebelum memuat atau menjalankan aksinya**, dengan kode keluar `2`, kode
`JSON_OUTPUT_UNSUPPORTED`, dan `outcome: "not-started"`; perintah tersebut tidak menjalankan
operasi lalu mengeluhkan outputnya. Hal ini juga berlaku untuk
`OMNITRON_OUTPUT=json`, perintah bersarang, dan alias.

Perintah JSON yang dideklarasikan namun kembali tanpa hasil melaporkan
`JSON_OUTPUT_CONTRACT_VIOLATION` dan `outcome: "unknown"`. Operasinya mungkin telah
selesai: periksa status sebelum mencoba lagi. Perintah terbatas memvalidasi outputnya
dan mengosongkan stdout serta stderr sebelum keluar, sehingga ekspor log berukuran besar
tetap lengkap saat disalurkan (*piped*) ke proses lain. Periksa hasil JSON dan status keluarnya.

## Indeks perintah {#command-index}

| Grup | Perintah |
| ----- | -------- |
| **Siklus hidup daemon** | `up`, `down`, `ping`, `kill` |
| **Instalasi dan penggantian backend** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Pembaruan runtime lokal** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update resume-apps`, `runtime update reserve`, `runtime update discard` |
| **Supervisi OS** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition`, `service user-operator`, `service user-pair-prepare`, `service user-pair-import`, `service user-pair`, `service inspect-stage-fence`, `service recover-stage-fence`, `service recover-installation` |
| **Build & rilis pengontrol** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **Penerimaan rilis** | `stack check-release <project> <stack> <id>` |
| **SDK pengembangan** | `sdk init`, `sdk dev`, `sdk status`, `sdk reattest`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Proyek** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **Topologi** | `topology refresh`, `topology capacity`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stack** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **Siklus hidup aplikasi & pemantauan** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **Informasi & sistem** | `list` (alias `ls`), `status`, `config`, `init`, `system`, `audit` |
| **Pemantauan** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **Penskalaan** | `scale` |
| **Diagnostik & penyimpanan** | `doctor`, `storage roots`, `inspect`, `exec`, `env` |
| **Skema basis data** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Jarak jauh** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **Fleet** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, [pengiriman sistem Linux](./cluster.md#linux-system-delivery), [penyiapan gateway](./releases.md#prepare-gateway) |
| **Klaster** | `cluster status`, `cluster step-down` |
| **Rahasia** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **Deployment** | `deploy [project]`, `deploy build` |
| **Infrastruktur & ingress** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **Pipeline** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run` (`--prepare`), `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **Pencadangan** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **Node** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **Akses & file** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH & Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Aplikasi web** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **Basis pengetahuan** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## Ruang kerja topologi {#topology-workspace}

`omnitron topology refresh <project> [stack]` secara eksplisit menangkap deklarasi dependensi
bootstrap di SQLite privat tanpa memulai aplikasi. Perintah ini memerlukan hak admin,
menggunakan proses pembaca terpisah yang dibatasi, dan mengembalikan kegagalan per aplikasi
sambil mempertahankan metadata terakhir yang berhasil. Pembacaan grafik tetap tersedia bagi pemirsa (*viewer*).
Segarkan setelah build ulang aplikasi atau dependensi; periksa waktu sumber/penangkapan dan
peringatan cakupan dengan `project topology` atau `topology show`.

Gunakan `omnitron topology refresh <project> <stack> --release <id>` untuk membaca
deklarasi kandidat yang disiapkan bagi stack lokal yang dimiliki secara independen.
Administrator dapat menangkapnya saat rilis sebelumnya masih berjalan. Lihat
[persiapan rilis lokal](./releases.md#pin-a-local-stack).

`omnitron topology capacity <project> <stack> [--draft]` membandingkan kebijakan `capacity`
yang dideklarasikan stack terhadap replika yang dikonfigurasi, siap, dan direncanakan,
serta secara opsional menyiapkan penambahan yang memenuhi syarat ke dalam draf topologi.

`omnitron topology show <project> <stack>` membaca penempatan yang dikonfigurasi, diinginkan,
dan teramati. `export` menulis JSON portabel; `draft <project> <stack> <file>` menyimpan
draf yang dilindungi revisi; `plan` memvalidasinya; `apply <project> <stack> <plan-id>`
menerima target tersebut. Penerimaan tidak mengubah konfigurasi yang dapat dieksekusi atau
menjalankan migrasi. Lihat [tinjauan topologi, izin, dan batasan](./topology.md).

## Migrasi basis data {#database-migrations}

`omnitron migrate [status|verify|up|down]` menggunakan `omnitron.migrations.ts` secara
default. `--config` memilih konfigurasi; `--daemon` secara eksplisit memilih basis data
daemon. `up --dry-run` menampilkan pratinjau, `up --to NAME` memilih prefiks, dan
`down --steps N` mengembalikan sufiks. `verify` keluar dengan kode 2 saat integritas
tidak diketahui atau tidak cocok. `up` dan `down` langsung memerlukan instalasi mandiri (*standalone*).
Untuk perubahan skema pengontrol berklaster, gunakan alur kerja skema backend yang ditinjau.
Lihat [konfigurasi dan pemulihan migrasi](./migrations.md).

## Penggantian backend {#backend-replacement}

`backend status --json` melaporkan apakah daemon yang sedang berjalan mendukung eksekusi residen. `backend upgrade <sealed-dist> [--from-check <file>] --check` memvalidasi kandidat dan artifak rollback. Tanpa `--check`, perintah ini hanya mengganti backend mode residen. `backend abort <checkpoint>` membatalkan persiapan sebelum penghentian; `backend recover <checkpoint>` menolak untuk mengambil alih backend aktif yang tidak terkait; perintah ini dapat merekonsiliasi penerus yang terverifikasi ketika publikasi pemilihan startup terganggu. Berikan `--check` (`omnitron --json backend recover <checkpoint> --check`) untuk inspeksi baca-saja atas aktivasi yang terganggu saat API backend publik tidak tersedia; `--check` tidak pernah memberikan kendali, menulis tanda terima, atau memulai backend. Menjalankan pemulihan yang telah ditinjau (`--review <sha256>`) memerlukan mode eksplisit: `--certified-source` (tanpa checkpoint; untuk instalasi pengguna macOS terkelola yang sumber terpersiapnya yang dipulihkan menerbitkan sertifikat siap lalu keluar di bawah penahanan `unconfirmed`), `--current-state` (tanpa checkpoint), atau `--certified-candidate` (yang memerlukan argumen posisional `<checkpoint>` sekaligus `--check` atau `--review <sha256>`). Memberikan `--review` dengan argumen posisional `<checkpoint>` saja tanpa `--certified-candidate` akan ditolak agar inspeksi tidak dapat menjalankan pemulihan secara tidak sengaja.

`omnitron backend install <sealed-runtime>` menyalin rilis terverifikasi ke penyimpanan permanen tanpa aktivasi. `omnitron backend installation [--recovery] --json` melaporkan pemilihan startup, aktivasi yang belum selesai, dan (dengan `--recovery`) catatan pemulihannya. `omnitron backend select <sha256>` memilih rilis yang terpasang hanya saat backend dan execution owner dihentikan. Instalasi yang sedang berjalan menggunakan `backend upgrade`; perintah ini menerapkan pemilihan setelah kesiapan tercapai dan mempertahankan rollback. Peluncur stabilnya adalah `$OMNITRON_HOME/runtime/bin/omnitron`.

Peluncur mengikuti CLI yang dipilih sambil mempertahankan bootstrap manajemen terpisah untuk pemulihan. Jika pembaruan sebelumnya meninggalkan peluncur pada rilis yang lebih lama, jalankan `omnitron backend launcher --json` dengan CLI saat ini. Perintah ini memverifikasi runtime terpasang yang dipilih dan menyegarkan peluncur secara atomik di bawah kunci instalasi. Perintah ini tidak memilih backend lain ataupun memulai ulang layanan atau aplikasi, dan menolak aktivasi yang belum selesai. Pemanggilan bantuan dan versi rutin membaca pemilihan privat tanpa mengulang admisi artifak backend secara penuh; proses mulai dan transisi backend tetap memverifikasi runtime tersegel secara lengkap.

Sebelum menjadwalkan mulai ulang owner, pasang kandidat tersebut, lalu jalankan CLI-nya terhadap instans yang ada.

```sh
omnitron --json backend select <installed-sha256> --check
```

Hasilnya mengidentifikasi rilis saat ini serta rilis yang diusulkan dan cakupan migrasinya; JSON-nya juga melaporkan `directPairRestartProtocol: 1` ketika penggantian dingin langsung A→C didukung dan `infrastructure.ownerActions` (`redeliver` / `inspect-receipt`) untuk aplikasi yang dikelola pengendali layanan pengguna yang memerlukan pengiriman ulang baru atau pemeriksaan tanda terima sebelum pergantian owner. Anda dapat menjalankan pemeriksaan ini saat aplikasi sedang online. Pemilihan mengulangi pemeriksaan tersebut di bawah kunci instalasi setelah backend dan owner berhenti. Worker yang disupervisi secara independen dengan koordinasi klaster dinonaktifkan akan membandingkan registri migrasi SQLite lengkapnya di kedua rilis. Pengendali, worker terdaftar, dan instalasi tanpa peran terkelola yang terbukti akan membandingkan kedua registri. Migrasi worker yang berubah memerlukan transisi data terpisah. Pemeriksaan pemilihan dingin yang berhasil tidak membuktikan kompatibilitas owner aktif. Gunakan `backend upgrade --check` untuk keputusan tersebut.

Peninjauan backend hangat memerlukan `backendHandoffReviewProtocol: 1` pada pengendali dan guardian. `backend upgrade <sealed-dist> --check --json` melaporkan pengendali yang ditinjau, digest konfigurasi, dan percobaan cadangan yang tepat. Penerapannya hanya dapat membatalkan percobaan yang dimiliki tersebut melalui revisi jurnalnya. Kandidat tetap memvalidasi checkpoint yang dibekukan sebelum penghentian; peninjauan tidak menerbitkan sertifikat pemulihan. Hasil yang tidak diketahui dan percobaan cadangan baru memblokir transisi. Pemutakhiran mandiri mengambil admisi baru dalam perintah tersebut; `--check` terpisah hanyalah inspeksi, bukan persetujuan persisten. Rencana armada dan local-sync mempertahankan otoritas yang telah ditinjau di seluruh pemanggilan.

Untuk layanan independen yang didukung, `omnitron backend guardian prepare <sealed-runtime> [--recovery-checkpoint <file>]` mencatat rencana transisi privat. `omnitron backend guardian apply <plan> [--check]` memvalidasi atau menerapkan/melanjutkannya sambil mempertahankan execution owner dan proses aplikasi. Rilis backend yang ada dipulihkan di bawah guardian yang diperbarui.

`omnitron backend schema prepare <sealed-runtime>` membaca basis data master dan menyimpan rencana untuk penambahan kompatibel yang ditinjau secara eksplisit. `omnitron backend schema apply <plan>` menerapkan atau melanjutkannya di bawah kunci migrasi bersama. Setelah rollback, `prepare <sealed-runtime> --from-plan <applied-plan>` mengikat ekspansi yang sudah diterapkan tersebut ke kandidat yang telah diperbaiki, memeriksa runtime asli dan riwayat basis data yang tepat. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` memerlukan rencana terterapkan yang tepat tersebut untuk pemutakhiran atau rollback di antara kedua rilis tersegelnya. Jembatan lawas, definisi yang berubah, basis data asing, dan transisi skema node lokal ditolak.

**Sejak Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` mengizinkan pemilihan dingin setelah ekspansi master yang sudah diterapkan. Perintah ini memeriksa tanda terima privat yang diterbitkan, rilis tersegel asli, basis data aktual, dan riwayat migrasi lengkap. Kandidat berikutnya harus memiliki pohon migrasi master dan node yang persis sama dengan target rencana tersebut. Perintah ini hanya memeriksa basis data; tidak menerapkan migrasi maupun menyetujui ekspansi baru. Pemilihan aktual tetap mengharuskan backend dan owner dalam keadaan berhenti. `--check` juga melakukan peninjauan infrastruktur biasa dan dapat menolak selama operasi lain masih belum terselesaikan.

Gunakan CLI kandidat untuk `backend upgrade --check`. Perintah ini memeriksa kontrak siklus hidup yang dideklarasikan oleh owner sebelum mengosongkan atau mendelegasikan; owner yang tidak kompatibel memerlukan transisi owner yang terencana. `backend status --json` menyertakan `execution.ownerCapabilities` ketika backend melaporkannya.

### Pemulihan setelah crash execution owner {#recover-after-an-execution-owner-crash}

Penghentian owner yang tidak bersih dapat meninggalkan proses aplikasi tetap hidup. Owner baru tidak dapat mengadopsi handle proses nativenya, dan startup biasa menolak tanda terima tidak bersih dari boot yang sama. Simpan bukti crash serta siapkan pengosongan dan rollback khusus node sebelum menghentikan aplikasi yang masih bertahan.

Pada macOS dengan launchd, atau Linux dengan layanan sistem systemd, `omnitron backend owner-reconcile prepare <worker-pids>` menyegel rencana pemulihan privat. Berikan setiap PID aplikasi, worker, dan proses turunan pra-crash yang tercatat sebagai daftar yang dipisahkan koma, termasuk proses non-Node. Rencana tersebut mengikat masa hidup proses, boot host, layanan yang dikonfigurasi, jurnal pengendali, dan tanda terima owner yang tidak bersih. Linux juga mencatat cgroup yang dikonfigurasi; macOS mencatat domain launchd, sesi boot native, proses turunan yang teramati, dan grup proses yang dipertahankannya. Perintah ini hanya menulis catatan rencana/segel privat; tidak membuka SQLite, menghentikan layanan, atau mengirim sinyal ke aplikasi. Rencana yang berubah atau rencana lawas yang tidak tersegel memerlukan persiapan ulang.

Setelah pengosongan yang disetujui secara terpisah, `omnitron backend owner-reconcile acknowledge <absolute-plan>` mengharuskan identitas owner lama sudah mati, kedua layanan yang dikonfigurasi berhenti, grup kepemilikan yang teramati kosong, setiap masa hidup proses yang tercatat berakhir, dan soket eksekusi tidak ada di kernel. Pengamatan yang tidak diketahui atau tidak lengkap, konfigurasi yang berubah, jurnal, sesi boot, atau rencana akan menolak pemulihan. Hanya soket owner usang yang terbukti boleh dihapus. Tanda terima tidak bersih yang asli diarsipkan; tidak pernah diubah untuk mengklaim penghentian yang bersih.

Pada macOS, pembuktian ini mencakup identitas yang diberikan, proses turunan yang teramati, dan grup proses yang dipertahankan. Pengguna launchd biasa tidak memiliki isolasi setara cgroup: proses yang sudah terlepas dan berganti induk yang tidak pernah tercatat dalam kohort tersebut tidak dapat ditemukan secara andal. Sertakan proses turunan yang tercatat secara independen dan audit pengosongan tersebut; jangan perlakukan pencarian nama proses yang kosong sebagai bukti. Pengamatan native `ps`, `launchctl`, `sysctl`, dan `lsof` semuanya harus berhasil.

Pagar boot macOS menggunakan `kern.bootsessionuuid`, yang digunakan bersama dengan inspeksi masa hidup proses. Teks `kern.boottime` historis dapat bergeser saat kernel yang sama tetap berjalan; stempel waktu yang berubah tidak pernah membuktikan terjadinya reboot. Tanda terima lawas yang kotor memerlukan rekonsiliasi eksplisit meskipun teksnya berbeda. Rencana baru mengikat UUID saat ini sambil mempertahankan tanda terima asli secara utuh beserta hash-nya. Rencana lama berdasarkan teks waktu boot harus disiapkan ulang. Tanda terima lawas yang benar-benar bersih tetap memenuhi syarat untuk startup normal. Identitas penulis log lawas atau rusak tetap tidak terkonfirmasi selama PID-nya masih hidup; diagnostik menjelaskan ketidakpastian tersebut dan pemulihan hanya berlanjut setelah kematian native dipastikan.

Owner pengganti yang kompatibel mengonsumsi pengakuan tersebut satu kali di bawah kunci kernel sebelum memulai aplikasi. Linux menggunakan `flock`; macOS menggunakan `lockf` nativenya. Node mempertahankan deskriptor berkas yang terkunci setelah helper keluar; kematian proses melepaskannya tanpa menghapus berkas kunci atau memercayai PID usang. Catatan konsumsi yang tahan lama juga mencegah pemutaran ulang ketika publikasi pengakuan akhir gagal. Catatan privat ini melindungi dari kondisi balapan yang tidak disengaja dan pemulihan yang terganggu; catatan ini bukan atestasi terhadap proses lain dengan UID sistem berkas yang sama.

Startup yang gagal memerlukan rencana baru dan bukti native baru. Runtime yang lebih lama tanpa kontrak pemulihan ini hanya dapat dipulihkan setelah pengganti menyelesaikan penghentian yang benar-benar bersih. Jangan menjanjikan rollback biner lama tanpa syarat setelah crash owner lainnya. Adopsi otomatis proses yatim tidak diimplementasikan.

Lihat [persyaratan, transisi pertama, dan pemulihan](./backend-handoff.md).

## Pembaruan runtime lokal {#local-runtime-updates}

`omnitron runtime` menangani verifikasi artefak native. `omnitron runtime update`
menangani transisi yang ditinjau atas supervisi lokal, Console, dan stack yang tercatat.

| Perintah | Hasil |
| --- | --- |
| `omnitron runtime verify <directory>` | Memverifikasi file yang disegel, tautan, bit eksekusi, dan kompatibilitas host tanpa mengeksekusi kandidat |
| `omnitron runtime update prepare <runtime>` | Memasang kandidat yang telah diverifikasi dan mencatat instalasi saat ini, pilihan stack, infrastruktur, serta rencana pemulihan |
| `omnitron runtime update apply <digest>` | Memeriksa ulang dan menerapkan rencana SHA-256 tersebut secara persis satu kali |
| `omnitron runtime update status [digest]` | Membaca tanda terima tahan lama secara offline. Menyertakan digest juga akan memeriksa kandidat yang terpasang. |
| `omnitron runtime update reconcile <digest>` | Menerima kandidat yang sudah sepenuhnya teramati melayani permintaan tanpa menghentikan, memulai, atau memutar ulang operasi |
| `omnitron runtime update recover <digest>` | Melepaskan admisi yang terputus sebelum shutdown, atau memulihkan dan memeriksa instalasi sebelumnya setelah transisi proses |
| `omnitron runtime update resume-apps <digest> <project> <stack> [--review <sha256>]` | Mempratinjau atau melanjutkan aplikasi yang ditunda setelah pembaruan runtime berdasarkan digest rencana yang tercatat |
| `omnitron runtime update reserve` | Mengalokasikan terlebih dahulu kontainer Console kandidat tanpa menghentikan layanan yang sedang berjalan |
| `omnitron runtime update discard` | Melepaskan reservasi kontainer Console yang tidak terpakai yang dicatat oleh instance ini |

Atur `OMNITRON_UPDATE_PROGRESS=1` untuk mengeluarkan event progres berbatas baris baru pada
stderr selama `omnitron --json runtime update`. Untuk cakupan pengembangan
yang tidak berubah dalam checkout Omnitron yang bersih, `pnpm exec xec update local-auto --status`
memeriksa tanda terima saat ini dan `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`
mempratinjau atau menerapkan commit terkualifikasi berikutnya melalui `local-sync` (menggunakan
kembali runtime terpasang yang terverifikasi dan rencana tersiapkan yang cocok dari
`--dry-run` sebelumnya bila tidak ada yang berubah). Atur `OMNITRON_DEV_BUILD_ENV` untuk memasukkan
variabel lingkungan kompiler tambahan ke daftar yang diizinkan dalam build lokal yang dapat digunakan kembali.

Untuk memantau progres selama pembaruan lokal, jalankan `omnitron runtime update status`.
Agen dapat menggunakan `omnitron --json runtime update status --journal`
untuk membaca tanda terima meskipun daemon sedang mati atau kandidat tidak tersedia.
`receipt.phaseEnteredAt` mencatat waktu pertama kali pembaru memasuki setiap fase.
Untuk path eksekusi yang terverifikasi, minta `omnitron --json runtime update status <digest>`.

Jalankan Xec dari checkout Omnitron yang bersih untuk menyiapkan pembaruan.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Tinjau cakupan yang dikembalikan, kondisi kesiapan, dan batasan pemulihan sebelum
menerapkannya. `pnpm exec xec update local-sync --review <digest>` menjalankan
transisi dan dapat memulai ulang aplikasi yang tercantum. Periksa
`pnpm exec xec update local-sync --status` setelah respons yang terputus; jangan
ulangi operasi yang tidak pasti. Jika kandidat sudah melayani status yang
ditinjau, gunakan `pnpm exec xec update local-sync --review <digest> --reconcile`.
Pemulihan menggunakan `pnpm exec xec update local-sync --review <digest> --rollback`.
Direktori cache harus bersifat privat bagi pengguna saat ini. Xec menggunakan kembali runtime
yang terverifikasi untuk commit dan produser Node native yang sama; checkout yang berubah memerlukan
persiapan baru. Dalam checkout pengembangan, Xec juga mendeteksi build rilis lokal
yang sudah selesai untuk commit, platform, arsitektur, dan versi Node yang persis sama.
Byte diverifikasi secara lokal sebelum digunakan, tanpa build lain, penyalinan arsip, atau
permintaan CI. Artefak terpilih yang tidak valid akan gagal verifikasi alih-alih diam-diam
beralih ke build lain. Persiapan tidak mengaktifkan runtime.

**Mulai Omnitron 0.4.13:** persiapan host mempertahankan bukti sistem file
lokal-proses milik target yang telah diverifikasi. Penggunaan ulang memeriksa identitas, izin,
kepemilikan, dan waktu perubahan setiap entri tanpa membaca ulang konten yang sama. File,
tautan, atau manifes yang berubah akan membatalkan bukti tersebut; memulihkan byte lama tidak dapat menghidupkannya kembali.
Proses baru atau salinan terpisah akan memverifikasi secara independen. Path berseri dan
SHA-256 tidak pernah memberi otorisasi untuk melewati verifikasi.

Pemaketan menyalin hingga empat paket independen secara bersamaan. Pemasangan melakukan flush
hingga 16 file reguler secara bersamaan, lalu direktori setelah turunannya. Setiap
fase menunggu I/O yang diterima sebelum mengembalikan kegagalan, dan pemasangan hanya memublikasikan
setelah verifikasi dan ketahanan (durability) berhasil. Batasan ini mengurangi
kerja serial tanpa mengubah admisi pencadangan, status aktif, atau rollback.

Dalam build repositori Omnitron yang mengandung `1ffcb13c`, `local-stage` mengembalikan
tanda terima instalasi segera setelah runtime yang disegel terpasang. `local-sync`
mengembalikan rencana yang telah disiapkan untuk ditinjau. Proses terpisah mengambil kembali direktori
build sementara. Pertahankan `OMNITRON_DEV_CACHE` yang sama saat memeriksa pembersihan.

Jalankan `pnpm exec xec update local-cleanup --status` untuk melihat setiap workspace
terdaftar, upaya penghapusan terakhirnya, dan error apa pun, atau
`pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>`
untuk memeriksa dan menghentikan runtime terpasang yang tidak lagi dirujuk di bawah
`$OMNITRON_HOME/runtime/releases/` (melindungi 5 versi terbaru, pohon direktori yang
baru saja disentuh, serta referensi aktif/rollback/Docker). Setelah terjadi interupsi, jalankan
`pnpm exec xec update local-cleanup` untuk melanjutkan. Commit lokal yang bersih menggunakan kembali
pohon `node_modules` beku yang terverifikasi di bawah `.runtime-build.lock`, dan pemeriksaan ruang
build mendeteksi volume pendukung disk-image macOS secara otomatis (naikkan batas bawah kapasitas
1/64, dibatasi antara 1–8 GiB, dengan `OMNITRON_DEV_CACHE_RESERVE_MIB`).
Subperintah pembaruan Xec pendukung juga mencakup `xec update revalidate`,
`xec update reattest`, `xec update deploy` (mendukung kebijakan Linux systemd maupun
user-manager `kind: 'user'`), `xec update host-auto`,
`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--dry-run] [--review <digest>]`
(menghentikan entri jurnal `pending: 'prepare'` yang kedaluwarsa setelah pemasangan langsung
yang diterima; tidak pernah untuk apply yang tidak pasti), `xec update fetch <commit> ... --baseline-catalog <file>`
(memisahkan pengunduhan arsip dari kunci pembaca), dan `xec host-operator <commit> ... --user-pair`
(mendaftarkan arsip user-manager yang terverifikasi di bawah `$OMNITRON_HOME/user-pair-operators/<review>`).
Worker memeriksa identitas direktori dan kunci build sebelum penghapusan.
Runtime yang terpasang dan tanda terima pembaruan tetap tersedia selama pembersihan berlangsung.

Persiapan bersifat baca-saja terhadap pekerjaan yang sedang berjalan. Rencananya menyebutkan secara tepat
upaya pencadangan milik lokal yang dapat dibatalkan saat menerapkan pembaruan. Pemulihan,
hasil yang tidak diketahui, dan operasi tanpa kepemilikan lokal yang terkonfirmasi tetap memblokir
admisi; semua itu tidak pernah dianggap sebagai pembatalan yang berhasil.

Kesehatan aplikasi yang telah disiapkan tetap menjadi batas minimum penerimaan hingga verifikasi
akhir. Pada `apply`, kondisi kesehatan yang lebih buruk ditolak sebelum admisi atau perubahan
proses; rencana yang ditinjau tidak digantikan dengan baseline yang lebih lemah. Peningkatan
saja mempertahankan digest tersebut. Perubahan lain, termasuk generasi aplikasi,
konfigurasi, peran, dan infrastruktur, tetap memerlukan pemeriksaan yang ada.
Pratinjau infrastruktur cold-start memvalidasi generasi gateway project-checkout yang
dipertahankan dan memberi label penolakan dengan kode `issue` bertipe
(`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`peer-unverified`, `peer-unhealthy`), sehingga layanan peer yang tidak sehat atau tidak terverifikasi
dilaporkan secara terpisah dari gateway itu sendiri.
Hal ini tidak membuat rotasi worker kompatibel dengan rencana sebelumnya. Lihat
[batas implementasi dan aktivasi](./backend-handoff.md#choose-the-update-mechanism).

Snapshot restart privat mempertahankan digest integritas penuhnya. Perbandingan
intensi restart-nya hanya mengecualikan stempel waktu `loadedAt` proyek, sehingga memuat ulang definisi
yang identik tidak membatalkan rencana. Konfigurasi, urutan peluncuran, lingkungan,
pilihan rilis, dan identitas pemilik/inventaris tetap terikat.

Penerimaan akhir mengamati peran, aplikasi, kesehatan, pantauan sumber, definisi
peluncuran yang dipertahankan, Console, dan kontainer native dalam satu tenggat waktu 15 menit.
Pengamatan startup atau kesiapan yang secara eksplisit tertunda dapat selesai dalam batas waktu tersebut.
Intensi yang berubah atau kepemilikan asing langsung ditolak. Pembacaan yang hilang atau
pengamatan yang kedaluwarsa mencatat `recovery-required` tanpa secara otomatis menghentikan
kandidat yang mungkin sehat. Periksa tanda terima dan rekonsiliasi status
penyajian lengkap, atau minta pemulihan; kedua operasi tidak mengulang start yang tidak pasti.

CLI yang dibangun dengan `af43c7e3` melaporkan batas waktu yang kedaluwarsa pada `details.timeoutMs`.
Ketika subsistem memberikan pengamatan yang tertunda, `details.lastObservation`
mengidentifikasi tahap, alasan, dan PID yang dilaporkan. Alasan yang sama muncul pada
`receipt.error` saat Anda memeriksa pembaruan secara offline. Pengamatan `console`
dapat mengidentifikasi publikasi Console yang tertunda. Pengamatan `applications`
dapat menyebutkan nama aplikasi yang sedang menunggu generasi proses baru.

Menerapkan digest yang ditinjau terlebih dahulu mencatat `draining`. Dalam build yang mengandung
`d52ccdde`, rencana dengan `consolePublication` mengalokasikan kontainer nginx baru
saat Console dan aplikasi saat ini sedang melayani permintaan. ID native, port,
konfigurasi, dan build yang di-mount harus cocok dengan rencana. Tanda terima mencatat kapan
alokasi dimulai dan selesai pada `consoleAllocation.target`. Setelah Console lama
melepaskan alamatnya, pengontrol memulai kontainer yang sama tersebut dan membaca
stempel build-nya melalui HTTP. Balasan Docker yang hilang direkonsiliasi terhadap ID yang tercatat.

Pada instance macOS yang menjalankan `d52ccdde`, launchd dapat selesai menghentikan layanan
sementara kontainer nginx aslinya masih memiliki nama dan port Console. Dalam
kasus tersebut, pembaruan melaporkan `The canonical Console belongs to another
allocation` dan menahan startup aplikasi. Error yang sama dapat memblokir pemulihan
pada build ini. Periksa ID asli di `plan.consolePublication.containerId`,
tanda terima alokasi, dan build yang disajikan melalui HTTP sebelum menjadwalkan
pemulihan berbantuan operator. Pertahankan kontainer yang ada beserta konfigurasinya
hingga identitas yang melayani telah dipastikan.

Koordinator yang dibangun dengan `d1068168` memverifikasi kontainer mana yang memegang
nama publik setelah penonaktifan terawasi. Koordinator melepaskan pendahulu yang telah ditinjau
berdasarkan ID Docker lengkapnya sebelum memulai pengendali yang dipilih. Jika Docker kehilangan
balasan, pemulihan mengamati ID tersebut menggunakan tanda terima penghentian yang sama. Kontainer
lain pada nama publik akan memblokir operasi. Pemeriksaan ulang alokasi yang siap
mempertahankan waktu pertama kali alokasi tersebut menjadi siap.

Saat admisi, pengendali menjeda pencadangan baru dan dapat membatalkan percobaan yang belum selesai
yang tercantum dalam rencana. Percobaan yang sudah selesai diamati tanpa
memutarnya ulang. Pengendali
kemudian memerlukan sertifikat pemulihan baru dan maksud mulai ulang yang tidak berubah
sebelum menghentikan proses apa pun. Percobaan pencadangan baru atau revisi aktif yang berubah
memerlukan peninjauan baru. Pengendali yang melayani mengiklankan
`runtimeRestartAdmissionProtocol: 1` untuk kontrak admisi ini.

Jeda bertahan setelah penggantian backend: pengendali baru membaca tanda terima pembaruan asli yang sama
sebelum memulihkan jadwal dan menerima efek pencadangan. Jadwal yang tersimpan
dilanjutkan setelah `accepted`, `rolled-back`, atau `aborted` disimpan secara persisten, meskipun
respons CLI hilang. Selama ditahan, satu pengamat cakupan memeriksa ulang
tanda terima setelah satu detik. Pengamat tersebut tidak pernah menghapus klaim pencadangan yang tidak diketahui atau menulis ulang
jadwal operator. `omnitron backup schedules` melaporkan jeda tersebut; bidang JSON
`admission`-nya menyertakan digest/fase pembaruan atau alasan `unconfirmed` jika
buktinya hilang atau tidak valid.

Jika admisi gagal sebelum penonaktifan, pembaruan melepaskan jedanya sendiri dan mencatat
`aborted`; aplikasi berlanjut tanpa mulai ulang rollback. Pengakuan pelepasan yang hilang
meninggalkan `draining` di tanda terima. Memulihkan fase tersebut hanya
melepaskan admisi rencana yang sama, tanpa menghentikan atau memulihkan aplikasi.
`omnitron backend status` terus melaporkan semua aktivitas dan pemblokir pemulihan.

Backend rollback juga harus mendukung boot stack yang ditinjau, kecuali setiap stack
sudah memiliki tinjauan pelestarian infrastruktur tersimpan yang persis sama. Menginstal kandidat baru
tidak menambahkan kemampuan ini ke runtime sebelumnya. Untuk instalasi yang lebih lama,
periksa terlebih dahulu transisi khusus backend dengan
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Setelah transisi tersebut ditinjau dan diaktifkan, siapkan kembali `local-sync`.
Langkah khusus backend mempertahankan owner dan aplikasi; rencana lokal berikutnya
mencakup mulai ulangnya dan mempertahankan backend yang ditingkatkan untuk rollback owner.
Lihat [serah terima backend](./backend-handoff.md) untuk cakupan dan kontrak pemulihannya.

Pemverifikasi terprogram mengimpor `verifyRuntimeArtifact`, `inspectRuntimeArtifact`,
`sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest`, atau
`runtimeDigestRecord` dari `@omnitron-dev/omnitron/runtime-artifact`.
`inspectRuntimeArtifact` mengembalikan pemeriksaan `assertUnchanged()` untuk snapshot
sistem berkas yang terverifikasi (`RuntimeArtifact`). Snapshot yang berubah membatalkan
bukti tersebut; itu bukan otorisasi permanen untuk mengeksekusi atau mengaktifkan.

## Melacak deployment {#trace-a-deployment}

Buka **Projects → Deployments** dan pilih stack target. Cocokkan ID rilis dan penerima dengan operasi yang Anda ikuti. Transfer yang selesai hanya mengonfirmasi pengiriman. Periksa peluncuran dan kesehatan setiap generasi sebelum menutup jendela.

| Tahap | Perintah dan bukti |
| --- | --- |
| Build | `omnitron release plan-build <project> <stack>` menulis definisi Pipeline untuk penerbit yang dipilih serta commit proyek dan kerangka kerja yang disematkan. Tinjau file keluarannya sebelum menyimpan. |
| Periksa | `omnitron pipeline show <id>` membaca definisi yang tersimpan, termasuk nilai lingkungan. Jaga kerahasiaan keluarannya. Gunakan `omnitron pipeline status <runId>` untuk sebuah eksekusi. |
| Verifikasi salinan pemulihan | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` memverifikasi salinan PostgreSQL dan MinIO yang dihentikan pada node yang terdaftar. |
| Latihan migrasi | `omnitron stack prepare-rehearsal <project> <stack> <release>` menggunakan eksekusi verifikasi fisik. Kemudian `omnitron stack rehearse-migrations <project> <stack> <release>` menjalankan registri aplikasi yang ditinjau pada salinan privat tersebut. |
| Uji pengembalian setelah penulisan | `omnitron stack plan-recovery <project> <stack> <release>` menghasilkan definisi yang terikat pada rilis pengembalian, commit probe, dan node QA. Langkah QA-nya menjalankan `omnitron pipeline qualify-recovery` dengan pemverifikasi dan input yang disematkan. |
| Periksa admisi | `omnitron stack check-release <project> <stack> <release>` melaporkan apakah target menerima rilis ini. Tinjau pemblokirnya sebelum menghentikan apa pun. |

### Memulihkan balasan yang hilang {#recover-a-lost-reply}

Pertama-tama, periksa eksekusi asli dengan `omnitron pipeline reconcile <runId>`. Rekonsiliasi membaca tanda terima. Balasan yang hilang saja tidak dapat memberi tahu Anda apakah penerima sudah bertindak.

- Untuk rilis yang dipilih, **konfirmasikan generasi yang sedang berjalan** dengan `omnitron stack confirm-start <project> <stack>`. Berikan `--release`, digest `--manifest`, dan `--node-id` asli. Ini memeriksa aplikasi yang sedang berjalan tanpa meluncurkan salinan lain.
- Untuk penghentian penuh, **konfirmasikan operasi asli** dengan `omnitron stack confirm-stop <project> <stack>`. Cocokkan `--operation`, `--source-node`, dan `--source-host` dengan penghentian yang ditinjau.
- Untuk pembaruan lokal yang terhenti, `omnitron runtime update resume-apps <digest> <project> <stack>` menampilkan pratinjau aplikasi yang dilewati setelah prasyarat gagal. Verifikasi daftar yang diusulkan sebelum memberikan `--review`.

### Memeriksa instalasi yang terhenti {#inspect-an-interrupted-installation}

Untuk tahap pasif yang terhenti, gunakan `omnitron fleet rollout inspect-stage-fence <node>` dengan inspektur yang berkualifikasi. Perintah administrator Linux yang sesuai adalah `omnitron service inspect-stage-fence`. Simpan hasil observasi serta verifikasi bukti host dan mulai ulang sebelum menggunakan `omnitron fleet rollout recover-stage-fence` atau padanan lokalnya `omnitron service recover-stage-fence`.

`omnitron service recover-installation` meninjau pemasang yang mati beserta lease-nya. Hentikan hanya lease yang telah ditinjau pada instans yang terdaftar. Langkah internal `omnitron fleet retain-bundles` termasuk dalam alur kerja terkelola. Simpan tanda terimanya bersama eksekusi tersebut.

## Siklus hidup daemon {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Jalankan daemon di latar belakang. Mendeteksi
`omnitron.config.ts` secara otomatis pada direktori kerja saat ini atau
direktori induk mana pun.

| Opsi                         | Efek                                                             |
| ---------------------------- | ---------------------------------------------------------------- |
| `-c, --config <path>`        | Jalur eksplisit ke `omnitron.config.ts`                          |
| `-p, --project <name>`       | Nama proyek awal (default: deteksi otomatis dari CWD)            |
| `-f, --foreground`           | Jalankan daemon yang terpasang ke terminal atau supervisor       |
| `--no-infra`                 | Lewati penyediaan infrastruktur Docker                           |
| `--no-watch`                 | Nonaktifkan pemantauan file di seluruh daemon                    |
| `--master`                   | Peluncuran pertama: konfigurasikan sebagai master dalam klaster  |
| `--slave [host:port]`        | Peluncuran pertama: konfigurasikan sebagai slave; alamat master opsional |
| `--webapp` / `--no-webapp`   | Alihkan mulai otomatis UI konsol                                 |

Startup di latar depan mengembalikan kendali ke siklus hidup daemon, bukan ke handler keluar CLI. Proses terus melayani RPC setelah inisialisasi; Titan menangani penghentiannya. Jika daemon sudah berjalan, `up --foreground` lain akan melaporkan status tersebut dan kembali tanpa memulai pengontrol kedua.

### `omnitron down` {#omnitron-down}

Hentikan daemon — menghentikan secara anggun setiap proyek, stack, dan
kontainer infrastruktur terkelola yang dimiliki oleh instalasi mandiri ini. Mendukung
`--json` global dan keluar dengan kode bukan nol jika penghentian gagal atau daemon tidak dapat dijangkau.

### `omnitron release preflight` {#omnitron-release-preflight}

Periksa ketersediaan alat build, kapasitas builder yang dikonfigurasi, tugas aktif dan dalam antrean,
serta dukungan untuk publikasi penyimpanan bersama. Mendukung `--json` untuk gerbang CI atau
pipeline.

### `omnitron release builds [project]` {#omnitron-release-builds}

Tampilkan daftar tugas build pengontrol, secara opsional dibatasi pada satu `[project]` yang terdaftar.
Mendukung `--json` untuk klien agen atau CI.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Baca satu tugas build berdasarkan ID, termasuk gerbang, kemajuan, dan kesalahan terakhirnya.
Berikan `--follow` untuk mengamati transisi fase hingga tugas selesai; mendukung
`--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Batalkan satu tugas build yang sedang mengantre atau berjalan berdasarkan ID tanpa mengganggu slot yang dipegang oleh
proyek lain. Mendukung `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Baca keputusan penerimaan deployment untuk stack lokal atau jarak jauh menggunakan
metode baca-saja yang sama dengan dialog deployment Console. Mendukung `--json` dan
keluar dengan kode bukan nol jika ditolak.

| Opsi | Efek |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: tinjau ulang mulai ulang aplikasi pada owner yang sama dan kontainer yang dipertahankan |
| `--add-application <name>` | Dengan `--infrastructure preserve`, tinjau penambahan satu aplikasi independen (tanpa dependensi startup atau migrasi) pada penerima yang mendukung `stoppedStackReconciliation` |
| `--return-expansion <digest>` | Dengan `--infrastructure preserve`, tinjau pengembalian dari ekspansi aplikasi tunggal (teruskan hasil tinjauan ke `stack start --deployment-review <digest>`) |
| `--prepared <digest>` | Periksa ulang sumber pengganti yang disiapkan secara persis |
| `--recovery-release <id>` | Tinjau rilis pengembalian yang memenuhi syarat untuk penulisan pada skema yang telah dimigrasikan |
| `--recovery-run <uuid>` | ID eksekusi kualifikasi native untuk rilis pemulihan |
| `--recovery-probe <commit>` | Commit Git lengkap dari probe pemulihan aplikasi yang memenuhi syarat |
| `--first-write` | Periksa aplikasi yang disupervisi dan penerimaan penulisan pertama untuk migrasi aditif |
| `--verify-run <uuid>` | Baca ulang salinan fisik tertutup native selama inspeksi penulisan pertama |

### `omnitron ping` {#omnitron-ping}

Periksa apakah daemon merespons pada soketnya. Kode keluar `0` berarti dapat dijangkau;
kode bukan nol berarti daemon mati atau tidak dapat dijangkau. Mendukung `--json`.

### `omnitron kill` {#omnitron-kill}

Hentikan paksa proses daemon lokal ketika `omnitron down` tidak merespons. Tidak
melakukan pengosongan aplikasi secara anggun; periksa proses yang berjalan dan tanda terima owner
setelahnya.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Daftarkan proses platform ke sistem operasi. Dalam mode residen,
owner menjaga aplikasi tetap berjalan sementara guardian independen mengawasi
backend. Dalam mode terkopel, daemon juga memiliki proses aplikasi, sehingga
kegagalannya dapat mengganggunya. Supervisi OS dan supervisi aplikasi memiliki
tanggung jawab yang terpisah.

| Perintah | Efek |
| -------- | ---- |
| `omnitron service install` | Daftarkan supervisi OS; mode residen memerlukan backend dan owner yang sudah dihentikan |
| `omnitron service install --prepare` | Siapkan definisi layanan owner/backend independen tanpa menghentikan proses |
| `omnitron service install --prepare --owner-runtime <sha256>` | Siapkan versi owner yang terpasang secara terpisah dari guardian/backend yang dipilih |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Akun layanan Linux khusus menerbitkan catatan supervisi yang telah diperiksa dan mempertahankan pendahulunya. |
| `omnitron service system-pair <action>` | Administrator host meninjau, memasang, atau memulai pasangan systemd khusus. Pemasangan dan pemulaian memerlukan tinjauan yang persis sama. |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | Membaca kedua pratinjau runtime yang dipertahankan di bawah identitas layanan Linux khusus. |
| `omnitron service system-transition <operation>` | Mengawasi transisi pasangan systemd yang telah ditinjau (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`, `verify-forward`); `--recovery-review` juga menerima SHA-256 dari `prepared.json` sebelumnya saat mengganti operator langsung yang ditolak dan tidak kompatibel. |
| `omnitron service user-operator <operation> --review <digest>` | Menerima atau memeriksa operator manajer pengguna Linux yang memenuhi syarat dan tidak aktif (`inbox`, `place`, `inspect`) di bawah sewa Fleet yang aktif. |
| `omnitron service user-pair-prepare --review <digest> --nonce <uuid> [--inbox]` | Menyiapkan proposal manajer pengguna Linux di bawah sewa Fleet yang aktif tanpa mengeluarkan mutasi apa pun. |
| `omnitron service user-pair-import --command-id <digest> --review <digest> [--inbox] [--inspect]` | Mengikat operator yang terverifikasi dan rencana pengguna Fleet pada host yang terdaftar (atau memeriksa persetujuan yang dipertahankan). |
| `omnitron service user-pair <operation> --command-id <digest> --nonce <uuid>` | Mengeksekusi sekali (`execute`) atau mengamati (`observe`) perintah manajer pengguna yang disetujui secara persis di bawah sewa Fleet yang aktif (worker tersembunyi `omnitron service user-pair-maintenance --selector <hex>` menangani penahanan gateway yang ditinjau). |
| `omnitron service inspect-stage-fence` / `recover-stage-fence` | Periksa atau pulihkan pagar penyiapan pasif lama selama transisi pengiriman sistem Linux |
| `omnitron service recover-installation` | Periksa atau pulihkan instalasi layanan OS yang terganggu |
| `omnitron service uninstall` | Hentikan daemon yang disupervisi dan hapus layanan |
| `omnitron service status` | Apakah OS sedang melakukan supervisi, dan apa yang dilaporkannya |

Penyiapan secara default menetapkan kedua peran ke runtime tersegel yang dipilih. `--owner-runtime`
memilih owner lain yang sudah terpasang dan terverifikasi berdasarkan SHA-256 lengkapnya. Berkas
eksekusi native dan kapabilitas yang dideklarasikannya harus memenuhi persyaratan backend yang dipilih. Pasang
dengan hash owner yang sama, hash backend terpilih, dan cakupan layanan yang sama setelah penghentian
yang telah ditinjau. Ulangi `service install --prepare` saat berhenti untuk meninjau peran terpasang
yang berbeda. Rencana yang disimpan harus tetap menjadi milik instans, direktori eksekusi,
cakupan, dan layanan native yang sama; lingkungan privatnya yang telah divalidasi dipertahankan
secara persis, termasuk rahasia yang tidak ada di shell saat ini. Catatan tersimpan yang tidak valid
akan menolak penyiapan. Pemasangan mempertahankan pencocokan peran yang ketat di bawah kunci operasi
runtime dan memerlukan proses yang dihentikan serta layanan native yang tenang; ketiadaan PID
saja tidaklah cukup. Proses ini tidak menghentikan layanan, memilih cadangan, atau
meningkatkan kapabilitas owner lama secara otomatis. Pembaruan khusus backend menggunakan `backend upgrade` dan mempertahankan
owner saat ini.

| Platform | Cakupan (`--scope user\|system`) | Apa yang ditulis |
| -------- | -------------------------------- | ---------------- |
| macOS | `user` (default untuk master) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` dalam mode residen) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` dalam mode residen) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` dalam mode residen) |
| Linux | `system` (default untuk slave) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` dalam mode residen) |

**Mulai ulang hanya terjadi saat crash**, sehingga `up` dan `down` tetap mempertahankan
maknanya. `omnitron down` yang anggun keluar dengan kode 0 dan tetap mati;
crash atau `SIGKILL` keluar secara tidak normal dan dijalankan ulang
(`KeepAlive={SuccessfulExit:false}` pada launchd, `Restart=on-failure`
pada systemd). Memasang layanan tidak menghilangkan fungsi `down` dari
Anda.

Dalam mode terkopel, supervisor menjalankan `daemon-entry.js` yang sama dengan yang di-fork oleh `omnitron up`
— satu jalur kode daemon dengan dua peluncur — dan titik masuk tersebut
memegang penjaga pid instans tunggal, sehingga keduanya tidak akan pernah bisa
melakukan bind secara bersamaan.

## SDK Pengembangan {#development-sdk}

Mulai Omnitron 0.4.9, menjalankan atau memulai ulang aplikasi sumber akan menyegarkan konteks esbuild yang ada sebelum peluncuran. Instalasi paket yang diperbaiki akan diresolusi ulang meskipun file sumber aplikasi tidak berubah. CLI dan RPC hanya melaporkan keberhasilan untuk aplikasi yang telah dipastikan online; periksa peluncuran yang gagal atau sedang berlangsung sebelum mencoba lagi.

| Perintah | Hasil |
| --- | --- |
| `omnitron sdk init` | Siapkan hook pnpm ruang kerja konsumen dan lockfile distribusi |
| `omnitron sdk dev [checkout]` | Pilih SDK lokal dan pantau perubahannya; `--stack <name>` mengaktifkan penyegaran aplikasi lokal yang dipantau; `--reuse-only <digest>` menggunakan kembali build yang terverifikasi tanpa membangun ulang |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Bangun SDK, jalankan working tree lokal yang berhenti pada infrastruktur yang telah ditinjau, lalu lanjutkan pemantauan. Tambahkan `--no-watch` untuk satu kali eksekusi. |
| `omnitron sdk status [--stack <name>] [--explain]` | Verifikasi impor dan tampilkan sumber yang aktif. Untuk suatu stack, bandingkan output SDK dan generasi pemilik saat ini dengan tanda terima penyegaran yang tercatat. `--explain` menjalankan diagnostik luring terhadap metadata registri lokal, revisi/tree checkout, lockfile/input, versi SDK yang teresolusi, serta `previous.identity` (`device-changed-without-uuid`; tanda terima macOS baru mengikat UUID volume APFS + inode) tanpa menghubungi pemilik (`admission: "not-checked"`). Mendukung `--json` global. |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | Konfirmasikan satu peluncuran `preserve` baru (atau perubahan yang terbatas pada `staticCheckoutFiles` yang dideklarasikan) pada SDK registri terterima yang tidak berubah tanpa menyentuh stack lain. Menerima ID komit konsumen SHA-1 (40 heksadesimal) atau SHA-256 (64 heksadesimal) huruf kecil penuh yang sesuai dengan format objek repositori. |
| `omnitron sdk prepare [checkout] --check` | Cari tahu apakah pilihan pengembangan berikutnya memerlukan snapshot pemulihan. Hilangkan `--check` untuk mempertahankannya saat konsumen sedang melayani. |
| `omnitron sdk reconcile --stack <name> --check` | Periksa peluncuran SDK yang tercatat terhadap pemilik. Hilangkan `--check` untuk mengonfirmasi peluncuran yang telah diakui. |
| `omnitron sdk adopt --stack <name> --check` | Saat konsumen berhenti, tinjau file saat ini. `--review <digest>` menerima status yang telah ditinjau dan menyimpan percobaan sebelumnya yang tidak pasti di dalam riwayat. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Pulihkan atau siapkan transisi SDK registri beku yang telah ditinjau dengan artefak rollback eksplisit (memverifikasi ID objek konsumen SHA-1/SHA-256 penuh; pada transisi pertama tanpa tanda terima SDK sebelumnya, dapat mempertahankan satu patch `@omnitron-dev/prism` yang dikomit secara persis untuk rollback di bawah `plan.before.rollbackPatch`; atur `OMNITRON_SDK_INSPECTION_PNPM` ke biner pnpm absolut saat memeriksa proyek lokal setara yang menyematkan pnpm berbeda) |
| `omnitron sdk vendored` | Pulihkan arsip SDK yang dikomit serta verifikasi integritas lockfile, file terinstal, dan paket transitifnya |
| `omnitron sdk recover [--stack <name>]` | Pulihkan byte SDK yang dipertahankan dan binding dependensi tanpa membangun ulang atau menginstal |

Setiap perintah menerima `--project-dir <path>`. Pilihan pengembang bersifat lokal pada mesin. Pemantau (watcher) berjalan di latar depan `sdk dev`; menyimpan pilihan tidak membuat pemantau latar belakang. Biarkan perintah tersebut tetap berjalan atau jalankan kembali setelah keluar.

`recover` memerlukan transisi yang dipertahankan dengan kepemilikan file yang terverifikasi dan aplikasi sumber yang dihentikan. Dengan `--stack`, perintah ini juga memeriksa stack lokal yang disebutkan. Perintah ini menolak menimpa suntingan atau output yang tidak terkait yang kepemilikannya tidak tercatat sebelum build atau instalasi yang terhenti. Pemulihan mengembalikan byte dan binding; perintah ini tidak memulai ulang aplikasi atau mensertifikasi kesiapannya. Periksa `sdk status` dan status stack yang telah ditinjau sebelum melanjutkan pekerjaan.

Mulai Omnitron 0.4.9, `sdk status` juga memverifikasi input build Turbo saat ini, produsen Node native, dan digest output. Perintah ini melaporkan build terkini hanya jika semuanya cocok dengan checkpoint build yang tersimpan. Sumber atau dependensi yang berubah, build yang tidak lengkap, atau checkpoint yang lebih lama mengharuskan `sdk dev` untuk membangun ulang; inspeksi tidak pernah menginstal, membangun, atau memulai ulang aplikasi.

Untuk stack yang menjalankan instalasi SDK registri yang telah dikonfirmasi, `sdk status --stack` juga memverifikasi generasi aplikasi baru yang dihasilkan oleh rantai pembaruan runtime `local-sync` yang diterima (menggunakan baseline `registrySdk` baca-saja yang dilampirkan oleh `runtime update prepare` ketika `registeredPath` yang tertaut meresolusi ke `root` fisiknya dan generasi yang melayani, ID pemilik, ID penghentian yang dipertahankan, serta inventaris cocok di seluruh tahap prepare, admit, restore, dan accept). `registrySdk` hanyalah bukti baseline untuk `sdk status --stack` — ia tidak pernah mengubah tanda terima instalasi atau mengotorisasi pemilihan, pemulihan, rekonsiliasi, atau migrasi SDK, dan tidak dapat diterbitkan oleh rencana yang dibatalkan, rollback, henti/mulai biasa, `preservationRenewal`, atau checkout yang berubah. Selama retensi SDK, baris progres melaporkan file reguler yang selesai, tautan simbolik, dan MiB logis paling banyak sekali setiap 2 detik (dan sekali pada `verify`).

Pemantauan SDK menggunakan Xec Loader untuk observasi sistem file. Mulai Omnitron 0.4.9, direktori dan file bersama yang dipantau mengikuti grafik tugas Turbo; input Turbo menentukan apakah suatu perubahan memerlukan build. Deklarasikan input build di Turbo, termasuk generator dan konfigurasi bersama. Root pemantauan yang tidak didukung atau tidak terbatas akan menghasilkan error eksplisit. Penyimpanan atomik terdeteksi, perubahan digabungkan, dan suntingan yang dilakukan selama build diproses setelahnya. Output yang dihasilkan dan dependensi yang terinstal tidak memicu loop pembangunan ulang. Pembatalan akan menutup pemantau dan menunggu build yang aktif hingga selesai.
Lihat [pengembangan SDK lokal dan deployment registri](./releases.md#local-sdk-development-and-registry-deployments).

## Manajemen proyek {#project-management}

*Proyek* adalah satu repositori dengan banyak stack bernama. Daftarkan repositori satu kali; konfigurasi subdirektori menyumbangkan stack ke pemilik tersebut. Lihat [proyek dan stack](./projects.md) untuk komposisi dan konsolidasi yang aman.

| Perintah | Efek |
| ------- | ------ |
| `omnitron project add <name> <path>` | Daftarkan repositori satu kali |
| `omnitron project configuration list <project>` | Tampilkan daftar sumber konfigurasi yang dimiliki |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Impor setiap stack sumber; opsi `--registration` mempertahankan namespace yang lebih lama |
| `omnitron project configuration detach <project> <name>` | Pulihkan sumber yang diimpor sebagai registrasi mandiri tanpa memulai ulang aplikasi |
| `omnitron project topology` (proyek opsional, `--stack <name>`) | Dependensi yang dikonfigurasi dan peringatan cakupan; mendukung `--json` global |
| `omnitron project list` (alias `proj list`) | Tampilkan daftar proyek yang terdaftar |
| `omnitron project remove <name>` | Batalkan pendaftaran (tidak menghapus file) |
| `omnitron project scan` | Pindai bootstrap aplikasi dan laporkan kebutuhan infrastrukturnya |

Alias: `omnitron proj` bekerja sama seperti `omnitron project`.

## Manajemen stack {#stack-management}

Sebuah *stack* adalah lingkungan bernama di dalam suatu proyek (nilai umum: `dev`, `staging`, `prod`). Stack membatasi cakupan deployment dan infrastruktur pada subset aplikasi dalam proyek tersebut.

| Perintah | Efek |
| -------- | ---- |
| `omnitron stack list [-p project]` (alias `stacks list`) | Semua stack di seluruh proyek (filter dengan `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Membuat stack baru (`-t, --type local\|remote\|cluster`, default `local`; `-a, --apps` nama yang dipisahkan koma atau `all`, default `all`) |
| `omnitron stack delete <project> <stack>` | Menghapus stack |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Status per aplikasi di dalam stack (serta penantian konfirmasi deployment jarak jauh opsional) |
| `omnitron stack progress <project> [stack]` | Observasi transfer jarak jauh terbaru per stack, node, dan aplikasi, termasuk ID operasi serta ID rilis apa pun |
| `omnitron stack diagnose <project> <stack>` | Pemeriksaan prasyarat baca-saja dan perubahan yang direncanakan sebelum mulai |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | Pratinjau atau konfirmasi administrator atas [observasi kontainer yang dipertahankan](#revalidate-local) (`--checkout-restart` menjembatani backend lokal sebelumnya yang ada sebelum pemulihan restart gateway checkout). Membiarkan aplikasi tetap berhenti atau berjalan sebagaimana ditemukan. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Pratinjau atau konfirmasi administrator atas [muat ulang Lua gateway lokal](#reload-local-gateway) pada stack pohon kerja lokal yang sedang berjalan dengan kontainer yang dipertahankan (`--revalidate` memeriksa setelah restart Docker). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Tinjau perubahan gateway lokal setelah cold start tanpa meluncurkan aplikasi.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Mengambil rilis yang hilang dari penyimpanan yang dikonfigurasi, memeriksa admisi target, dan menahapkan arsip pada stack lokal atau jarak jauh |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Memulai stack. Rilis eksplisit menjadi pilihan lokal yang tahan lama. Pengaktifan berikutnya akan menggunakannya kembali. Dengan `--infrastructure preserve`, `--add-application` / `--return-expansion` menerapkan atau membalikkan ekspansi satu aplikasi. |
| `omnitron stack start <project> <stack> --working-tree` | Memulai stack lokal yang berhenti dari sumber terdaftarnya dan menghapus pilihan rilisnya. Stack khusus rilis menolak opsi ini. |
| `omnitron stack resume <project> <stack>` | Melanjutkan rilis yang dipertahankan pada node dalam penghentian klaster yang terkonfirmasi. Hasil parsial dan yang belum terkonfirmasi keluar dengan kode bukan nol. Periksa setiap node dalam output `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Memeriksa setiap target dengan `--dry-run`. Mode default menghentikan aplikasi dan kontainer, sambil mempertahankan volume. Tambahkan `--keep-infrastructure` untuk menghentikan aplikasi sambil mempertahankan kontainer dan kepemilikan. Gunakan mode dan digest yang sama untuk eksekusi. |
| `omnitron stack runtime <project> <stack>` | Menampilkan detail runtime (kontainer, port) |

Penghentian pemeliharaan khusus aplikasi juga menonaktifkan pelanjutan aplikasi otomatis dan mempertahankan rilis yang dipilih. Restart backend atau owner tidak akan memulainya kembali; gunakan `stack start` secara eksplisit. Kedua mode penghentian berbagi izin, peninjauan, pagar eksekusi, dan tanda terima per node yang sama. Node jarak jauh lawas yang tidak dapat mengonfirmasi retensi akan memblokir persiapan alih-alih menerima fallback destruktif. Lihat [penghentian stack terkonfirmasi](./projects.md#confirmed-stack-stops).

### Setelah restart Docker lokal {#revalidate-local}

Jika kontainer yang sama kembali sehat tetapi generasi yang diamati berubah, administrator dapat meninjau bukti pada backend yang sedang berjalan. Hal ini memerlukan stack lokal terdaftar yang memiliki infrastrukturnya sendiri, alokasi yang dipertahankan, dan persetujuan startup pelestarian yang sudah ada.

```bash
omnitron --json stack revalidate sample dev
```

Bandingkan proyek, stack, ID kontainer, dan perubahan dalam pratinjau. Periksa `data.launch` sebelum memutuskan apakah akan mengonfirmasi.

| Apa yang berubah? | `data.launch` | Efek konfirmasi |
| --- | --- | --- |
| Persetujuan masih cocok | `unchanged` | Persetujuan peluncuran yang tersimpan tetap berlaku. |
| Hanya observasi native yang berbeda | `renew` | Omnitron memperbarui persetujuan menggunakan observasi tersebut. |
| Peluncuran sebelumnya tidak dapat direproduksi dari bukti baru | `separate-review-required` | Pemantauan menerima observasi baru. Peluncuran yang tersimpan tetap tidak berubah. |

Jika startup memerlukan peninjauan tersendiri, periksa dengan
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Untuk mengonfirmasi, teruskan `data.digest` yang persis ke
`omnitron stack revalidate sample dev --review <digest>`. Perintah ini memeriksa
kontainer kembali. Kontainer pengganti atau owner, konfigurasi, atau binding
ingress yang berubah akan memblokir konfirmasi. Tidak satu pun dari langkah ini
yang memulai aplikasi, memprovisikan kontainer, memilih rilis, atau menjalankan migrasi.

### Muat ulang modul Lua gateway lokal {#reload-local-gateway}

Pada stack pohon kerja lokal yang sedang berjalan dan dimiliki secara independen dengan kontainer gateway yang dipertahankan, administrator dapat meninjau dan memuat ulang satu file `lua/*.lua` yang sudah ada (mode `0644`) yang berubah di antara dua commit Git 40-karakter yang berbeda tanpa menghentikan aplikasi atau mengganti kontainer.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

Pratinjau membaca kedua commit dari objek Git lokal, memverifikasi bahwa HEAD, indeks Git, dan file terpasang yang aktif cocok dengan `--to`, memvalidasi keempat mount gateway baca-saja (`nginx.conf`, `docker-entrypoint.sh`, `maintenance.html`, `lua`), serta mengembalikan `operation: "reload"` (atau `"adopt"` ketika muat ulang yang telah dikonfirmasi sebelumnya hanya menunggu rekonsiliasi monitor) bersama `digest` SHA-256 64-karakter. Konfirmasi dengan `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Muat ulang menguji konfigurasi OpenResty, mencatat tanda terima intensi privat di bawah `~/.omnitron/gateway-reloads/<container-id>/checkout.json`, mengirimkan satu sinyal `HUP`, menunggu worker pengganti di bawah master yang sama, dan memperbarui persetujuan start yang tersimpan hanya ketika `launch` bernilai `renew`. Jika konfirmasi RPC hilang selama proses konfirmasi, CLI keluar dengan kode bukan nol beserta `outcome: "unknown"` dan tidak mencoba ulang secara otomatis; periksa stack dan pratinjau lagi sebelum mengambil tindakan lain.

Untuk stack lokal yang dinonaktifkan, gunakan `--retained-stop <uuid>` dengan penghentian `--keep-infrastructure` saat ini yang telah selesai (penghentian cold gateway di mana tidak ada monitor infrastruktur aktif yang berjalan akan menetapkan `coldGateway: true` pada `stack stop --keep-infrastructure --dry-run` dan memerlukan konfirmasi inventaris independen serta `--review <digest>` eksplisit, dengan mencatat `retainedGatewaySha256`). `--revalidate` dan `--retained-stop` saling eksklusif, dan `--retained-stop` harus berupa UUID v4 huruf kecil. Periksa setiap ID kontainer yang dipertahankan, waktu mulai, dan hash Lua. Pertahankan commit dan UUID penghentian yang sama saat menambahkan `--review <digest>`. Pratinjau dan konfirmasi melaporkan `savedStart: null` dan `launch: "separate-review-required"`. Aplikasi tetap berhenti. Tanda terima gateway tidak mengotorisasi SDK, pencadangan, atau migrasi basis data.

### Restart dengan infrastruktur yang dipertahankan {#restart-with-preserved-infrastructure}

Untuk rilis yang dipertahankan, periksa start pelestarian sebelum eksekusi:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Setelah penghentian yang ditinjau, gunakan digest yang dikembalikan untuk start tersebut secara persis:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Start pelestarian memeriksa ulang admisi rilis dan bukti infrastruktur native. Langkah ini melewati provisi, penyiapan, migrasi, unggahan statis, dan provisi lingkungan; ketidakcocokan akan menolak start. Perubahan runtime atau jalur terpasang dapat membatalkan digest sebelumnya, sehingga memerlukan peninjauan ulang.

`stack stop --keep-infrastructure` memilih kebijakan pelestarian secara persisten. Start biasa atau autostart tidak dapat diam-diam menggantinya dengan rekonsiliasi. `--infrastructure reconcile` eksplisit merupakan operasi provisi, penyiapan, dan migrasi yang ditinjau secara terpisah. Lihat [kepemilikan infrastruktur](./infrastructure.md#infrastructure-ownership) untuk batasan tanggung jawabnya.

Sebelum start pertama atau setelah mengubah lingkungan:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Laporan yang sama muncul di bawah **Stacks → Diagnose** di Console. JSON menyertakan `checkedAt`, `durationMs`, `status`, `checks` terstruktur, dan cakupan `deferred` eksplisit. Kode keluar `0` berarti pemeriksaan prasyarat lolos, kemungkinan dengan pembuatan/unduhan yang direncanakan; `1` berarti penghambat ditemukan; `2` berarti bukti tidak lengkap atau permintaan gagal. Pemeriksaan prasyarat yang berhasil tidak menjamin keberhasilan migrasi basis data atau startup aplikasi. Tidak ada provisi atau migrasi yang dijalankan.

Pemeriksaan Docker lokal mencakup kepemilikan kontainer yang dideklarasikan, perubahan spesifikasi, kesehatan, ketersediaan image dan volume bernama, bind mount, serta konflik port host. Pemeriksaan host target jarak jauh tetap secara eksplisit tidak lengkap; `infra inspect` dan `node check` memberikan bukti pelengkap. Konfigurasi proyek adalah konfigurasi yang dimuat daemon; muat ulang konfigurasi tersebut setelah mengedit file konfigurasi proyek.

### Pindahkan stack yang berhenti ke node yang telah ditinjau {#move-a-stopped-stack}

| Perintah | Apa yang ditetapkan |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Mengambil deklarasi deployment portabel pada mesin build yang memenuhi syarat. |
| `omnitron stack review-host-bindings <project> <stack>` | Membaca konfigurasi host publik dan digest unit untuk rilis serta penerima. |
| `omnitron host-config attest <profile>` dan `omnitron host-config receive <ticket>` | Mengatestasi konfigurasi privat terpasang dan mengotorisasi instalasi pasif berumur pendek pada penerima Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Menginstal konfigurasi host yang telah ditinjau menggunakan tiket penerima. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Memeriksa subalamat mainnet Monero yang diterbitkan terhadap dompet menggunakan sidik jari bergaram yang dibaca dari input standar. |
| `omnitron stack select-placement <project> <stack> --from-node <id> [--release <id>] [--prepared <digest>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Meninjau rilis dan penerima dari stack yang berhenti. Meneruskan digest yang dikembalikan ke `--review` akan mencatat penempatan tersebut (konfirmasi peluncuran dengan `stack confirm-start --journal-run <ids...>`). |

Keputusan penempatan mengidentifikasi tujuan. Verifikasi kesehatan runtime dan data aplikasi setelah peluncuran. [Siklus hidup rilis](./releases.md)

## Siklus hidup aplikasi {#app-lifecycle}

`omnitron watch` mengontrol observasi sumber untuk satu aplikasi. Gunakan `omnitron watch status <app>` untuk memeriksa pendaftarannya (mencetak `Source build <state> · attempt <N> · accepted <N|none>` jika tersedia), `omnitron watch suspend <app>` untuk menahannya sementara proses berjalan, dan `omnitron watch resume <app> <receipt>` untuk memulihkan pendaftaran tersebut guna perubahan di masa mendatang.

Perintah-perintah ini menerima argumen `[app]`. Tanpa argumen aplikasi, perintah beroperasi pada **semua** aplikasi yang dikelola.

`start`, `stop`, dan `restart` hanya mengeluarkan output teks serta menolak `--json` dan `OMNITRON_OUTPUT=json` sebelum memulai tindakan. Gunakan `omnitron list --json` untuk observasi terstruktur atas status aplikasi yang dihasilkan.

| Perintah | Efek |
| ------- | ------ |
| `omnitron start [app]` | Memulai aplikasi bernama tertentu melalui daemon yang sedang berjalan. Start di seluruh fleet juga dapat memulai daemon yang sedang berhenti. |
| `omnitron stop [app] [-f]` | Menghentikan aplikasi yang dipilih. Berikan `--force` untuk meminta penghentian paksa. |
| `omnitron restart [app]` | Hentikan + mulai |
| `omnitron reload [app]` | Memuat ulang child yang disupervisi secara berurutan untuk aplikasi bootstrap bernama tertentu, dan berhenti pada kegagalan child pertama, perubahan identitas, atau batas waktu kesehatan 30 detik. Aplikasi klasik akan dimulai ulang. Perintah massal saat ini memicu restart penuh. |

Gunakan nama aplikasi lengkap seperti `omnitron start project/test/api` atau `omnitron stop project/test/api` untuk membatasi permintaan pada satu grup proses. Aplikasi yang sudah ada menggunakan definisi peluncuran terdaftarnya, termasuk setelah proyek dimuat ulang. Nama pendek yang dipakai bersama oleh dua stack mengharuskan operator memilih nama lengkapnya. Ketika handle terdaftar tidak ada, `start` dan `restart` menerima deklarasi dari proyek dan stack yang cocok. Jika `start` untuk nama tertentu tidak dapat menjangkau daemon, perintah akan keluar dengan galat. Memulai daemon dengan `omnitron up` juga dapat memulai stack yang dikonfigurasi. Gunakan `omnitron stop all` untuk menargetkan setiap aplikasi yang dikelola. Operasi ini memerlukan daemon yang responsif. Selalu konfirmasi status aplikasi yang teramati dengan `omnitron list --json` setelah pesan daemon tidak tersedia atau koneksi terputus alih-alih mencoba ulang secara membabi buta. Gunakan `omnitron down` untuk mematikan daemon secara eksplisit.

Perintah `stop` untuk nama tertentu mengontrol grup proses saat ini; perintah ini **tidak** menyimpan pengecualian aplikasi secara persisten dalam stack yang diaktifkan. Start stack atau pemulihan saat boot berikutnya dapat memulai aplikasi tersebut kembali. Jangan gunakan tanda terima stop yang berhasil sebagai jaminan bahwa port atau identitas beban kerja tetap tersedia untuk pengganti. `stack stop` mencatat intensi yang tahan lama (durable) untuk **seluruh stack**; perintah ini bukan pengganti untuk mengecualikan satu aplikasi sementara aplikasi sejenisnya tetap aktif. [Kontrak scoped owner](./backend-handoff.md#owner-compatibility) menyediakan pembatas tingkat yang lebih rendah, tetapi siklus hidup per aplikasi publik belum mengekspos jaminan tersebut.

## Informasi {#information}

| Perintah | Efek |
| ------- | ------ |
| `omnitron list` (alias `ls`) | Satu baris per aplikasi, lalu satu baris per proses topologi |
| `omnitron status` | Ringkasan seluruh daemon (aplikasi, uptime, leader, infrastruktur) |
| `omnitron config [--json]` | Mencetak konfigurasi ekosistem yang telah diselesaikan |
| `omnitron init [--force]` | Menulis starter di direktori saat ini. Menimpa konfigurasi yang sudah ada memerlukan konfirmasi atau `--force` secara eksplisit. |
| `omnitron init --existing --check` | Pratinjau deklarasi framework dan konfigurasi untuk paket atau workspace yang sudah ada. |
| `omnitron init --existing` | Menulis konfigurasi aplikasi dan stack kosong untuk pendaftaran. |

Membatalkan prompt penimpaan dengan Ctrl+C mempertahankan konfigurasi yang ada dan keluar dengan status `130`. Penggantian noninteraktif memerlukan `--force`. Mulai Omnitron 0.4.15, `--automation`, `--database`, dan `--service` memilih kapabilitas independen untuk [starter proyek](./projects.md#choose-a-project) baru. Untuk workspace yang sudah ada, ikuti [panduan registrasi](./projects.md#bring-an-existing-project).

**Membaca baris child pada `omnitron list`.** Setiap baris yang menjorok ke dalam adalah satu entri dari topologi proses aplikasi, dan dua kolomnya menyampaikan sesuatu yang tidak dapat dijelaskan oleh satu angka saja.

Entri pool — yang mendeklarasikan `instances > 1` — menjalankan beberapa proses dan barisnya mencetak salah satu PID-nya, sehingga baris tersebut juga mencetak jumlah worker aktifnya: `transform (worker) ×2`. Ketika jumlah tersebut menyimpang dari yang dideklarasikan topologi, nilainya ditampilkan sebagai `×1/2` berwarna kuning; `doctor` melaporkan penyimpangan yang sama sebagai temuan.

`RST` menampilkan `-`, bukan `0`, ketika tidak ada yang menghitung restart baris tersebut. Supervisor menyimpan hitungan restart per child, dan pool bukanlah child supervisor, sehingga untuk baris pool jawaban yang jujur adalah bahwa hal tersebut tidak dilacak. `0` akan membuat "tidak pernah di-restart" dan "tidak dihitung" terlihat identik.

`UPTIME` adalah uptime dari proses yang PID-nya dicetak pada baris tersebut — bukan uptime aplikasinya. Child yang dimulai ulang satu jam yang lalu di bawah aplikasi yang sudah berjalan selama seminggu akan menampilkan satu jam.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Perintah ini menggunakan kolektor terbatas yang sama seperti **System** di Console. Node bernama tertentu dikueri melalui mesh terautentikasi. JSON mencakup target, waktu pengumpulan, kelengkapan, dan snapshot lengkap. Periksa `snapshot.unanswered` untuk kegagalan per kolektor. Kode keluar 1 menandakan pembacaan yang tidak tersedia, basi, atau parsial, atau jam host yang terlalu jauh di depan. JSON tetap berisi setiap pengukuran yang berhasil.

Start stack juga mengekspos hasilnya dalam JSON. `outcome: "confirmed"` mensyaratkan stack yang berjalan, setiap aplikasi yang dilaporkan dalam keadaan online, serta tidak ada infrastruktur atau node yang hilang. Balasan parsial menyertakan resource yang terdampak dan menetapkan kode keluar 1. Batas waktu transport membuat hasilnya tidak terkonfirmasi. Periksa riwayat stack dan deployment sebelum mengulangi permintaan.

## Pemantauan {#monitoring}

Mode residen menggunakan layanan owner dan backend guardian yang independen. Lihat [penggantian backend](./backend-handoff.md#independent-os-supervision) untuk persiapan, pemulihan dari crash, cakupan sistem, dan batas kegagalan owner.

### `omnitron logs [app]` {#omnitron-logs-app}

Menampilkan log secara langsung (tail). Hilangkan `[app]` untuk membaca log milik daemon sendiri.

| Opsi | Efek |
| ------ | ------ |
| `-f, --follow` | Mengalirkan entri baru |
| `-n, --lines <N>` | Menampilkan N entri terakhir (bawaan `50`) |
| `-l, --level <lvl>` | Tingkat keparahan minimum untuk `trace`, `debug`, `info`, `warn`, `error`, atau `fatal`. Gunakan `unknown` atau level yang didefinisikan aplikasi untuk pencocokan persis. |
| `-g, --grep <pattern>` | Menyaring berdasarkan regex pesan |
| `--file` | Membaca dari file log (fallback otomatis saat daemon offline) |
| `--status` | Menampilkan status pengambilan lokal, antrean tahan lama (durable queue), dan commit basis data |
| `--node <name-or-id>` | Membaca catatan tereplikasi dari satu node jarak jauh terdaftar; tidak pernah melakukan fallback ke file lokal |

Gunakan handle aplikasi lengkap untuk diagnostik produksi:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` menyelesaikan nama node atau awalan ID unik melalui registry dan menggunakan kontrak `OmnitronLogs.streamLogs` yang sama dengan Console. `--node` dan `--file` saling meniadakan. Hilangkan `--node` untuk mesin lokal. Output JSON mencatat sumber dan node; hasil kosong tidak membuktikan bahwa tidak ada permintaan yang terjadi.

### `omnitron monit` {#omnitron-monit}

Dasbor terminal interaktif yang menampilkan status per proses secara langsung, CPU, memori RSS, dan jumlah restart. Tekan `q` untuk keluar; menolak `--json`.

### `omnitron health [app]` {#omnitron-health-app}

Laporan kesehatan gabungan daemon dan aplikasi dari indikator `titan-health`. Hilangkan `[app]` untuk ringkasan daemon lengkap; mendukung `--json` dan keluar dengan status bukan nol ketika status keseluruhan terdegradasi atau tidak sehat.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Snapshot CPU, memori, latensi, penghitung RPC saat ini, dan konfirmasi penyimpanan metrik (`storage.status`). Mendukung `--json`.

| Opsi | Efek |
| --- | --- |
| `--local-postgres-waits` | Memeriksa tunggu agregat, penghitung tabel, `databaseBytes` seluruh basis data, ukuran relasi (`metrics_samples`, `logs`, `sync_ingested`), serta ukuran/pemindaian indeks `metrics_samples` menggunakan profil PostgreSQL control-plane lokal |

### `omnitron telemetry reset` {#telemetry-reset}

Administrator dapat mereset metrik dan log operasional secara terpisah di CLI atau Console.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Administrator dapat melihat pratinjau ukuran riwayat yang dipilih dengan `--dry-run` (bawaan). `--scope` menerima `metrics`, `logs`, atau `both`. `--review` dan `--receipt` memerlukan UUID v4 huruf kecil dan tidak dapat digabungkan satu sama lain maupun dengan `--dry-run`; flag `--scope`, `--review`, atau `--receipt` yang duplikat serta argumen posisional berlebih akan ditolak. Reset menghapus riwayat tersebut secara permanen untuk semua aplikasi di basis data PostgreSQL controller (`public.metrics_samples` dan/atau `public.logs`), termasuk salinan yang tersinkronisasi. Catatan audit, tanda terima sinkronisasi, file log, cadangan, dan basis data jarak jauh tetap utuh. Entri yang diantrekan atau entri baru dapat muncul setelah reset.

Konfirmasikan sekali dengan `--review <uuid>` dalam sesi dan cakupan yang sama dalam waktu dua menit. Kegagalan validasi pra-mulai melaporkan `outcome: "not-started"`. Jika respons konfirmasi hilang, CLI keluar dengan status `1` dan mengembalikan `{ scope, outcome: "unknown", receiptCommand }`; periksa `--receipt <uuid>` dengan cakupan yang sama alih-alih mengulangi reset.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Memeriksa kesehatan yang dilaporkan aplikasi, kesiapan yang dideklarasikan, dan ketersediaan HTTP/TCP. Proses yang aktif atau HTTP 200 tidak dapat mengesampingkan pemeriksaan aplikasi yang gagal. Tanpa nama aplikasi, menyertakan setiap aplikasi lokal dan infrastruktur stack yang dideklarasikan.

Gunakan `omnitron --json health-check [app]` untuk laporan terstruktur yang sama. Baik mode manusia maupun JSON keluar dengan status 1 ketika ada pemeriksaan yang terdegradasi atau tidak sehat; output JSON mempertahankan setiap pemeriksaan individual beserta alasannya.

### `omnitron discover` {#omnitron-discover}

Memindai kontainer Docker lokal dan host SSH terdaftar melalui `OmnitronDiscovery.scanAll` untuk memunculkan proses dan kontainer yang dikelola Omnitron yang belum terlacak di registry. Berguna saat mengadopsi fleet yang sudah ada.

## Penskalaan {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Mengubah ukuran satu pool proses yang dideklarasikan dalam aplikasi bootstrap yang sedang berjalan. Nama proses wajib diisi; aplikasi klasik dan proses singleton tidak dapat diubah ukurannya. Jumlahnya harus berupa bilangan bulat aman positif. Pool tetap menerima 1 hingga `maxInstances` yang dikonfigurasi (ukuran yang dideklarasikan ketika tidak ada maksimum yang dikonfigurasi). Pool otomatis mempertahankan ukuran awal yang dideklarasikan sebagai minimum dan menggunakan maksimum yang dikonfigurasi, atau empat kali ukuran awalnya jika dihilangkan.

Ini mengubah keanggotaan runtime hingga restart. Ini tidak menulis ulang konfigurasi aplikasi; restart mengembalikan ukuran yang dideklarasikan, dan penskalaan otomatis tetap aktif. Hasilnya melaporkan jumlah teramati dari pool yang dipilih. Untuk agen, `omnitron --json scale <app> <count> --process <name>` mengembalikan permintaan, observasi, dan `lifetime: "until-restart"`. Jika permintaan yang dikirim mengalami timeout atau hasilnya tidak diketahui, periksa pool tersebut sebelum mencoba ulang.

Owner harus mengumumkan `processPoolResize@1`. Owner yang lebih lama menolak permintaan tanpa mengubah aplikasi. Memperbarui backend saja tidak menambahkan kapabilitas ini ke owner yang sedang berjalan.

## Diagnostik {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Satu kali pemeriksaan menyeluruh atas seluruh instalasi, yang melaporkan masalah beserta bukti yang mengidentifikasinya dan perintah yang memperbaikinya.

Perintah ini membaca database secara langsung alih-alih melalui daemon, karena daemon yang skemanya hilang masih dapat menjawab RPC dengan sangat baik.

**Apa yang diperiksa.** Setiap `id` temuan diawali dengan area asalnya, sehingga tabel ini merupakan daftar yang sama dengan yang digunakan oleh output:

| Area | Yang diperiksa |
| ---- | -------------- |
| `daemon` | Apakah daemon menjawab, seberapa cepat, apakah baru saja di-restart, dan apakah sedang mengagregasi metrik |
| `app` | Aplikasi terkelola dan sub-prosesnya, serta port yang diklaim terhadap port tempat aplikasi menjawab |
| `disk` | Ruang kosong pada sistem file instans serta kesehatan Linux RAID atau NVMe. [Periksa peringatan penyimpanan](./diagnostics.md#host-storage-health). |
| `infra` | Kontainer infrastruktur, kesegaran probe native (`infra.health-probe`), margin kapasitas penyimpanan/MinIO (`infra.minio-capacity`, `infra.storage-reserve`, `infra.volume-capacity`, `infra.volume-comparison`), port yang dipublikasikan, dan kontainer yang terlepas dari stack |
| `db` | Keterjangkauan, tabel yang dibutuhkan daemon, migrasi yang tertunda, serta ukuran/bloat tabel pada `public.logs` dan `public.metrics_samples` (termasuk usia baris tertua dan panduan untuk mempratinjau `omnitron telemetry reset --scope <metrics\|logs> --dry-run`) |
| `build` | Sumber yang lebih baru daripada output build-nya, sumber yang belum pernah di-build, dan daemon yang lebih lama daripada build yang sedang dijalankannya |
| `webapp` | Apakah console sedang disajikan dan apakah proxy-nya menjangkau daemon |
| `logs` | Satu pesan yang mendominasi error hari itu; pengulangan yang mendominasi sementara tidak ada satu pesan pun yang mendominasi; baris yang disimpan dua kali; operasi yang dicoba ulang tanpa batas |
| `alerts` | Aturan peringatan yang diaktifkan namun ekspresinya tidak akan pernah terpicu |
| `metrics` | Apakah pembacaan CPU atau memori masuk sama sekali |
| `project` | Konfigurasi setiap proyek terdaftar, dibaca dari file alih-alih dari daemon |
| `auth` | Metode RPC mana yang menjawab tanpa kredensial, dan apakah daemon dapat dijangkau dari luar host ini |
| `doctor` | Pemeriksaan yang gagal karena masalahnya sendiri, sehingga celah tidak pernah terlewat secara diam-diam |

| Opsi | Efek |
| ---- | ---- |
| `--json` | Output yang dapat dibaca mesin (lihat di bawah) |
| `--volumes-only` | Memeriksa volume yang terpasang sesuai permintaan (dikelompokkan berdasarkan sidik jari soket, perangkat, dan ID sistem file, mendeteksi `capacityVaries`) |
| `--compare-volumes <file>` | Membandingkan observasi volume terpasang saat ini dengan snapshot JSON `--volumes-only` yang tersimpan |

Kode keluar adalah `1` ketika ada temuan dengan tingkat keparahan `error`, sehingga perintah ini berfungsi sebagai gerbang CI.

**Arti "tidak ada masalah ditemukan".** Pemeriksaan yang tidak dapat dijalankan dilaporkan secara terpisah dari pemeriksaan yang berjalan dan tidak menemukan apa pun:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Database yang tidak dapat dijangkau menggagalkan lima pemeriksaan bersamanya, dan daemon yang tidak menjawab menggagalkan tujuh pemeriksaan. Tanpa bagian tersebut, celah yang diam dan hasil yang bersih dicetak secara identik, padahal keduanya mengarahkan operator ke arah yang berlawanan.

Pada `--json`, pembedaan yang sama berupa dua field:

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

Temuan membawa `id` yang stabil — `db.unreachable`, `app.port-unreachable`, `infra.detached`, `build.stale-sources`, `auth.anonymous-surface`, `logs.retry-loop`, `project.config-unloadable`, dan sebagainya. Entri `skipped` menyebutkan id yang akan dilaporkan oleh pemeriksaannya, atau `prefix.*` apabila satu pemeriksaan melaporkan beberapa temuan.

`project.config-unloadable` perlu diketahui sebelum Anda membutuhkannya: daemon menolak untuk mulai dengan konfigurasi yang tidak dapat dimuatnya, alih-alih mulai tanpa aplikasi apa pun, sehingga temuan ini adalah hal yang akan disampaikan oleh `omnitron up` yang gagal di direktori proyek tersebut. Pemeriksaan ini membaca file secara langsung alih-alih menanyakan ke daemon, karena daemon yang menyimpan konfigurasi yang dimuatnya berjam-jam lalu tidak dapat memberi tahu Anda bahwa file tersebut telah diedit sejak saat itu.

### `omnitron storage roots` {#omnitron-storage-roots}

Pratinjau atau simpan identitas sistem file lokal instans (`device` + `inode`) untuk reservasi batch penyimpanan controller opsional (dapat diisi awal melalui `OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT`, dan `OMNITRON_STORAGE_SCRATCH_ROOT`):

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

Tambahkan `--native` untuk menargetkan host lokal native secara langsung. Pada master daemon terkelola dengan root virtual yang dikonfigurasi, root ini juga mengaktifkan [perlindungan cadangan metrik controller](./observability.md#virtual-host-reserve-protection). Lihat [Root penyimpanan dan reservasi batch](./infrastructure.md#storage-roots-and-batch-reservations).

### `omnitron inspect <app>` {#omnitron-inspect-app}

Diagnostik mendalam untuk sebuah aplikasi — layanan yang diekspos, rincian memori, dan permintaan yang tertunda.

| Opsi | Efek |
| ---- | ---- |
| `--graph` | Merender grafik dependensi DI langsung alih-alih memori/layanan |
| `--format <mermaid|dot|json>` | Format grafik (default `mermaid`) |
| `--focus <token>` | Membatasi grafik pada satu token + closure-nya |
| `--direction <ancestors|descendants|both>` | Arah closure (default `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Memanggil metode RPC pada aplikasi terkelola:

```bash
omnitron exec api users findById u_42
```

Argumen di-parse sebagai JSON jika terlihat seperti JSON; jika tidak, dianggap sebagai string.

### `omnitron env <app>` {#omnitron-env-app}

Menampilkan variabel lingkungan yang telah di-resolve untuk sebuah aplikasi (setelah menggabungkan override proyek, stack, dan per-aplikasi) dengan nilai rahasia disensor secara default. Mendukung `--json`.

| Opsi | Efek |
| ---- | ---- |
| `--reveal` | Menampilkan nilai rahasia dalam teks biasa (khusus `admin`; memanggil `OmnitronDaemon.revealEnv` dan mencatat entri di jejak audit) |

## Daemon jarak jauh {#remote-daemons}

Gunakan [pemeriksaan peran dan proses](#check-a-running-node) yang sama untuk node lokal dan jarak jauh.

| Perintah | Efek |
| -------- | ---- |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Mendaftarkan remote (port default `9700`) |
| `omnitron remote remove <alias>` | Menghapus pendaftaran |
| `omnitron remote list` | Mencantumkan daftar remote terdaftar |
| `omnitron remote status <alias\|uuid> [--health]` | Memeriksa peran yang berjalan, observasi pemilik, dan proses aplikasi berdasarkan alias atau UUID node terdaftar yang tepat (sertakan `--health` untuk menyertakan kesehatan daemon/aplikasi saat ini dengan kode kegagalan terbatas) |

## Operasi fleet {#fleet-operations}

Mengagregasi di seluruh remote (dan daemon lokal).

| Perintah | Efek |
| -------- | ---- |
| `omnitron fleet status` | Status di seluruh fleet |
| `omnitron fleet health` | Kesehatan di seluruh fleet |
| `omnitron fleet metrics` | Metrik teragregasi di seluruh fleet |
| `omnitron fleet list` | Mencantumkan daftar anggota fleet beserta kesegaran heartbeat dan revisi placement-hold yang aktif |
| `omnitron fleet drain <member-id> [--apply]` | Mempratinjau (default) atau menempatkan placement hold pada endpoint tertentu; proses yang sedang berjalan tetap aktif |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | Mempratinjau atau menghapus placement hold ketika anggota memiliki heartbeat yang segar (`<= 30s`) dan revisi yang cocok |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | Mempratinjau atau menghapus placement hold pada anggota yang offline dan menandainya sebagai offline (`admin`) |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | Memverifikasi pool aset statis lokal yang dipublikasikan sebelumnya terhadap byte permintaan dan tanda terima yang disematkan |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | Mengamati transisi sistem Linux langsung tanpa menghentikan beban kerja |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | Menjalankan atau memeriksa transisi sistem Linux (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `observe-external`, `status`); `observe-external` memerlukan `--review <sha256>` dari digest tanda terima `runtime update status --journal` host yang diterima untuk merekonsiliasi instalasi langsung yang diselesaikan secara independen pada rencana schema-5 yang belum dicoba |
| `omnitron fleet rollout user-operator <file> [--review <digest>] [--inspect]` | Menempatkan atau memeriksa arsip operator user-manager Linux yang telah ditinjau tanpa aktivasi |
| `omnitron fleet rollout user-pair-prepare <file> --review <digest>` | Mengamati user manager Linux terdaftar dan mengembalikan rencana untuk persetujuan terpisah |
| `omnitron fleet rollout user-pair-import <file> --review <digest> [--inspect]` | Mengirimkan rencana user-manager yang telah ditinjau ke penerima terdaftarnya tanpa menerapkannya |
| `omnitron fleet rollout user-pair <operation> --command-id <digest>` | Mengeksekusi sekali (`execute`) atau mengamati (`observe`) perintah user-manager yang telah disetujui secara tepat |

Untuk sistem Linux terdaftar, ikuti [pengiriman dan transisi](./cluster.md#linux-system-delivery).
Untuk aset aplikasi, lihat [staging dan publikasi gateway](./releases.md#prepare-gateway).

## Klaster (pemilihan leader) {#cluster-leader-election}

| Perintah | Efek |
| -------- | ---- |
| `omnitron cluster status` | Otoritas yang dikonfirmasi, alasan, kesegaran lease, epoch, dan operasi yang dibatasi oleh penerima. Mendukung `--json` |
| `omnitron cluster step-down` | Melepaskan lease saat ini sebagai administrator |

Operasi klaster memerlukan `cluster.enabled: true` di konfigurasi daemon.

## Rahasia (terenkripsi saat disimpan) {#secrets-encrypted-at-rest}

| Perintah | Efek |
| -------- | ---- |
| `omnitron secret set <key>` | Menyimpan rahasia menggunakan input terminal tersembunyi atau stdin |
| `omnitron secret set <key> --stdin` | Input stdin eksplisit untuk otomatisasi |
| `omnitron secret get <key>` | Membaca rahasia yang telah didekripsi |
| `omnitron secret list` | Mencantumkan semua kunci (nilai disembunyikan) |
| `omnitron secret delete <key>` | Menghapus rahasia |
| `omnitron secret sync-probe-netrc <name> --key <key>` | Mewujudkan atau merotasi secara atomik `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` di dalam `0700`) dari satu rahasia JSON vault `{ "user", "password" }` untuk [pemeriksaan kesehatan JSON-RPC terbatas](./infrastructure.md#bounded-jsonrpc-probes) |

`secret sync-probe-netrc` terhubung ke controller lokal aktif yang dipilih, melakukan satu kali pembacaan vault, memvalidasi `<name>` (`^[a-z0-9][a-z0-9_-]{0,62}$`) serta token kredensial ASCII yang dapat dicetak (menolak `"`, `#`, `\`, dan `:` pada `user`), menserialisasi penulis konkuren melalui direktori staging `.{name}.pending` berizin `0700`, melakukan `fsync` pada file dan direktori induknya, lalu mengganti nama `health.netrc` secara atomik ke tempatnya. Perintah ini menolak symlink, hardlink, file yang tidak terkelola, mode/UID yang salah, atau ukuran > 4096 byte; penulis yang terinterupsi akan meninggalkan `.{name}.pending` yang memblokir sinkronisasi baru hingga operator memverifikasi penghentiannya dan membersihkan staging. Mount direktori induk secara read-only ke dalam kontainer alih-alih me-mount file tersebut secara langsung.

Daemon menyimpan amplop terenkripsi di penyimpanan state SQLite miliknya; `~/.omnitron/secrets.enc` sebelumnya merupakan sumber migrasi lama. Daemon yang sedang berjalan memiliki hak tulis ke vault. Penulisan RPC yang ditolak tidak pernah beralih untuk mengubah file-filenya.

Abaikan nilainya untuk memasukkannya tanpa echo di terminal, atau berikan dari sumber yang aman di stdin. Input dibatasi hingga 64 KiB; satu LF atau CRLF terakhir akan dihapus. Input kosong dan sumber posisional/`--stdin` yang saling bertentangan akan ditolak. Nilai posisional tetap kompatibel, tetapi mengeluarkan peringatan karena riwayat shell dan argumen proses dapat mengeksposnya. `secret get` memang sengaja mencetak nilainya; gunakan hanya ketika output tersebut memang diinginkan.

Simpan referensi di dalam konfigurasi proyek, misalnya `settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Referensi membatasi aplikasi mana yang menerima nilai tersebut. Jangan menaruh kredensial di dalam file sumber, bundel frontend, atau argumen perintah. Enkripsi saat disimpan tidak menghilangkan kebutuhan untuk melindungi frasa sandi vault, cadangan state, dan akun host.

Deployment jarak jauh mengirimkan konfigurasi yang telah di-resolve dan lingkungan migrasi melalui saluran stdin SSH milik Xec, alih-alih menyematkan kredensial dalam argumen perintah. Lease deployment yang ada tetap membatasi operasi tersebut. Konfigurasi node diwujudkan dalam file privat (0600) agar aplikasi dapat di-restart secara independen dari controller; administrator host tersebut dapat membacanya. Output migrasi menggunakan penyensor diagnostik umum, tetapi aplikasi tetap harus menghindari pencetakan nilai rahasia itu sendiri. Migrasi yang gagal atau terinterupsi tidak dicoba ulang secara otomatis: periksa ledger-nya sebelum memutuskan apakah akan menjalankannya kembali.

## Deployment {#deployment}

### Deployment proyek — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` menjalankan salah satu dari alur deployment satu langkah yang terdaftar (diperiksa terhadap `OMNITRON_DEPLOYMENT_TARGET` — lihat [Verifikasi tanda terima deployment](./releases.md#deployment-target)) atau penggantian rilis imutabel bawaan yang telah ditinjau:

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

Anda juga dapat melakukan deploy atau rollback rilis yang telah dibangun secara langsung melalui `omnitron stack start <project> <stack> --release <id>`. Kembali ke rilis sebelumnya menggunakan alur kerja tertinjau yang sama dengan ID sebelumnya. Untuk stack lokal, lihat [Sematkan stack lokal](./releases.md#pin-a-local-stack).

`omnitron deploy app` dan `omnitron rollback` merupakan penolakan yang dipertahankan: keduanya keluar dengan kode bukan nol tanpa mengubah aplikasi karena jalur per-aplikasi sebelumnya tidak dapat memasang versi yang diminta maupun memulihkan artefak sebelumnya. Mutasi RPC yang sesuai juga menolak sebelum perubahan basis data atau proses dilakukan.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Membangun artefak aplikasi tanpa mengirim atau memulainya. Untuk membangun rilis dengan commit sumber, manifes, dan gerbang pemeriksaan, gunakan `omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Menampilkan alamat onion layanan tersembunyi Tor untuk setiap kontainer Tor pada mesin ini, atau mempersempit ke satu `[project]` dan `[stack]` tertentu. Mendukung opsi global `--json`.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Infrastruktur {#infrastructure}

Mengelola kontainer infrastruktur (Postgres / Redis / MinIO / kustom) yang diprovisikan per `omnitronConfig.infrastructure` aplikasi.

| Perintah | Efek |
| -------- | ---- |
| `omnitron infra up` | Memprovisikan dan memulai semua layanan infrastruktur |
| `omnitron infra down` | Menghapus kontainer yang dimiliki oleh konfigurasi mandiri saat ini dan mempertahankan volumenya. Opsi lama `--volumes` ditolak. |
| `omnitron infra status [--stack <project>/<stack>]` (alias `infra ps`) | Memeriksa host ini, atau menyelesaikan stack terdaftar dan menampilkan kontainer lokal atau observasi jarak jauh per node. [Membaca inventaris](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Melihat log untuk satu atau semua layanan infrastruktur |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Membuka shell PostgreSQL milik stack lokal atau menjalankan SQL satu kali. Perintah ini mengembalikan status keluar klien. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Membuka shell Redis milik stack lokal atau mengeksekusi perintah Redis di basis data yang dipilih. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Dengan `--stack`, meninjau (`--dry-run`), mengeksekusi (`--review` + `--request-id` setelah menghentikan aplikasi dengan `--keep-infrastructure`), atau memeriksa (`--status`) migrasi melalui pemilik stack terdaftar (`OmnitronProject`); tambahkan `--release <id> --ledger <file>` untuk migrasi rilis lokal yang telah disiapkan dengan ledger per program. Tanpa `--stack` pada ekosistem mandiri, menjalankan skrip `pnpm run migrate` workspace sesuai urutan dependensi. Lihat [Migrasi basis data](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Membuat ulang kontainer yang dimiliki menggunakan volume yang sudah ada. |

Mutasi infrastruktur langsung memerlukan instalasi mandiri. Untuk proyek yang mendeklarasikan stack bernama, gunakan siklus hidup proyek dan stack untuk memprovisikan atau menghapus kontainer. Node yang terdaftar memerlukan penerimaan melalui protokol siklus hidup klaster. Operasi kontainer langsung memverifikasi kepemilikan dan menggunakan ID Docker yang teramati sebelum penghapusan.

## Pipeline (otomasi Xec) {#pipelines-xec-automation}

| Perintah | Efek |
| -------- | ---- |
| `omnitron pipeline check <file>` | Memvalidasi definisi JSON beserta graf dependensinya secara luring |
| `omnitron pipeline list` | Menampilkan daftar semua pipeline |
| `omnitron pipeline show <id>` | Memeriksa satu definisi dan revisinya saat ini |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Membuat definisi JSON, atau mengganti revisi yang telah ditinjau tanpa menimpa suntingan yang terjadi bersamaan |
| `omnitron pipeline run <id> --prepare [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Menyimpan permintaan tertinjau yang stabil secara persisten tanpa mengeksekusinya |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Mengklaim dan memulai permintaan yang telah disiapkan satu kali |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Melanjutkan checkpoint yang telah ditinjau tanpa memutar ulang pekerjaan yang sudah selesai |
| `omnitron pipeline reconcile <runId>` | Memeriksa tanda terima peluncuran jarak jauh tanpa mengirimkan pekerjaan baru |
| `omnitron pipeline run <id> [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Membaca revisi saat ini dan mengirimkannya untuk dieksekusi |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Memeriksa langkah, percobaan, status, keluaran yang dipertahankan, dan verifikasi tanda terima shell opsional |
| `omnitron pipeline cancel <runId>` | Meminta pembatalan dan menunggu eksekusi yang dimiliki |

Semua metode RPC pipeline memerlukan `admin`. Parameter adalah data, bukan substitusi sumber. Eksekusi yang gagal, dibatalkan, dan terputus menghasilkan kode keluar perintah status bukan nol. Lihat [Otomasi Xec](./automation.md) untuk definisi, batasan, dan perilaku pemulihan.

## Pencadangan {#backups}

| Perintah | Efek |
| ------- | ------ |
| `omnitron backup create [database]` | Mencadangkan satu basis data, atau seluruh basis data stack yang disediakan secara lokal jika tanpa argumen |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Mengambil isi objek saat ini dari satu bucket |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Mengambil identitas onion dari satu stack |
| `omnitron backup full` | Mengunjungi basis data stack, bucket MinIO yang dideklarasikan, kunci Tor, dan status daemon di host ini |
| `omnitron backup list` | Menampilkan daftar pencadangan beserta ID, stack, target, dan bucket-nya |
| `omnitron backup restore <id>` | Memulihkan ke asal yang tercatat |
| `omnitron backup schedule <target> <cron>` | Menjadwalkan satu basis data, `all` basis data, atau satu kali proses `full` |
| `omnitron backup schedules` | Menampilkan jadwal yang dikonfigurasi, hasil terbaru, dan eksekusi berikutnya |
| `omnitron backup unschedule <target>` | Menghapus jadwal |

Untuk mengecualikan satu basis data lokal dari proses `all` atau `full` berulang, konfigurasikan
[pengecualian basis data terjadwal](./configuration.md#scheduled-database-exclusions)
pada daemon yang memiliki jadwal tersebut. `omnitron backup schedules` mengidentifikasi
basis data yang hanya tersedia untuk pencadangan manual. Keluaran JSON-nya mencakup
`scheduledDatabaseExclusions` yang dimuat dan `excludedDatabases` untuk setiap proses. Perintah manual
`omnitron backup create catalog/dev/cache` tetap mengambil basis data yang dipilih.

Gunakan proyek dan stack secara eksplisit untuk pencadangan sumber daya. Infrastruktur yang dipertahankan
saat writer aplikasi dihentikan tetap dapat dialamatkan. Daemon memverifikasi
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

Pembuatan dan pemulihan memerlukan seorang administrator. Klien CLI dan Console berbagi
kontrak Netron `OmnitronBackups`; `createArtifactBackup` menerima
`{ project, stack, kind: 'storage-objects', bucket }` atau
`{ project, stack, kind: 'tor-keys' }`.

Proses `full` melaporkan setiap target secara independen, termasuk inventaris bucket
yang tidak dideklarasikan dan kegagalannya. Proses ini mencakup sumber daya yang disediakan pada daemon penerima;
proses ini tidak menghubungi daemon jarak jauh secara otomatis. Inventaris bucket MinIO berasal
dari `buckets` yang dideklarasikan stack. Pengambilan artifak eksplisit dapat menyebutkan bucket lain
pada layanan yang sama yang telah disediakan tersebut.

Isi objek dialirkan melalui pipeline pencadangan bersama dengan konkurensi terbatas.
Setiap operasi memiliki direktori kredensial privat; kredensial tidak muncul di
argumen perintah host. Snapshot dipublikasikan hanya setelah transfer dan validasi arsip
selesai. Perubahan inventaris selama penyalinan, nama objek yang tidak didukung, dan nama
yang berbenturan pada sistem berkas portabel menyebabkan kegagalan eksplisit.

Arsip objek ini mempertahankan byte saat ini, bukan riwayat versi S3, kebijakan,
metadata objek, atau tag. Proses penuh bukanlah snapshot atomik lintas layanan.
Hentikan sementara writer ketika konsistensi aplikasi diperlukan. Pemulihan menimpa
kunci yang diarsipkan, membiarkan kunci lain tetap utuh, dan memerlukan bucket yang sudah ada. Jika pemulihan
terputus, rekonsiliasi tujuan sebelum menjalankan kembali writer.

Dump basis data menggunakan berkas staging privat dan satu tenggat waktu untuk proses lokal,
kompresi, penulisan berkas, dan publikasi. Anggaran transfer basis data default adalah
30 menit per dump atau pemulihan. Konfigurasikan pada setiap daemon, seperti dijelaskan dalam
[kebijakan pencadangan basis data](./configuration.md#database-backup-policy). Tujuan
dibuat secara eksklusif; berkas yang sudah ada tidak pernah ditimpa. Isi berkas dan
direktori penampungnya disinkronkan sebelum publikasi yang berhasil diakui. Jika publikasi
atau pengindeksan tidak dapat dikonfirmasi, tujuan yang lengkap tetap dipertahankan dan pesan galat
menyebutkan berkas serta ketidakpastian tersebut. Periksa jalur tersebut dan indeks pencadangan sebelum
mengulangi operasi.

Catatan `.meta.json` historis dihapus hanya setelah indeks SQLite secara tahan lama
mengonfirmasi identitas dan metadata yang sama. Galat basis data, catatan yang berkonflik, atau
penghapusan berkas yang gagal mempertahankan sumber untuk percobaan ulang di lain waktu. Ini melindungi indeks;
ini tidak memverifikasi bahwa arsip dapat memulihkan data aplikasinya.

Permintaan yang gagal, pengambilan parsial, dan proses pengambilan yang kosong mengembalikan status keluar CLI
non-nol. Pemulihan dan mutasi jadwal memerlukan pengakuan positif.
Perintah baca membedakan data diagnostik yang hilang dari indeks yang kosong dan tetap
menampilkan stack yang belum tercakup ketika belum ada pencadangan atau jadwal. Proses terjadwal
yang sebelumnya gagal tetap menjadi peringatan dalam kueri status yang seharusnya berhasil.

`omnitron backup schedules` melaporkan anggaran transfer basis data efektif dan
`databaseFreshness` (`source: 'postgres-index'`, mempartisi basis data PostgreSQL lokal
yang terinventarisasi ke dalam `withinSchedule`, `overdue`, `missing`, `unscheduled`,
`excluded`, `unconfirmed`, ditambah `unreachableStacks` dan `inventoryIncomplete`,
yang juga disertakan dalam `omnitron backup list`) di samping
jadwal dan hasil terakhirnya; `--json` mengembalikan data diagnostik yang sama.
Anggaran yang habis adalah operasi yang gagal, bukan pencadangan parsial yang berhasil.
Pemulihan PostgreSQL mengabaikan berkas startup `psql` pribadi dan berhenti pada galat SQL
pertama. Baik galat SQL maupun timeout tidak membatalkan pernyataan yang sudah diterapkan ke
target: pemulihan bukanlah satu transaksi tunggal. Biarkan writer tetap berhenti dan
periksa tujuan sebelum memutuskan apakah akan memulihkan lagi atau memulihkan dengan
cara lain.

Klien Docker lokal yang keluar tidak membuktikan bahwa perintah di dalam kontainernya telah
berhenti. Pipeline melaporkan pembersihan yang belum terselesaikan alih-alih mengklaim penghentian.
Anggaran basis data berlaku untuk setiap dump atau pemulihan PostgreSQL pada daemon ini;
transfer S3 dan arsip Tor memiliki batas terpisah. Penimpaan per basis data dan
penghentian exec di dalam kontainer yang terverifikasi belum diimplementasikan.

### Periksa dan rekonsiliasi satu operasi {#backup-operation-recovery}

**Tersedia mulai Omnitron 0.4.13.** Perintah-perintah ini mengekspos kontrak operasi
`OmnitronBackups` yang sudah ada. Perintah ini menggunakan tanda terima yang sama dengan pengontrol;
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
yang diperiksa. Revisi yang kedaluwarsa gagal tanpa mengambil revisi yang lebih baru dan
mengulangi tindakan.

`reconcile` mengamati eksekusi yang sama; perintah ini tidak pernah mengulangi dump atau pemulihan.
`cancel` meminta pemilik untuk menghentikan upaya tersebut dan menunggu konfirmasinya yang terbatas waktu.
Rekonsiliasi yang berhasil dapat mengembalikan pencadangan yang **gagal**: itu berarti eksekusi yang dihentikan
telah dikonfirmasi, bukan berarti arsip telah dibuat. Hasil yang belum selesai atau tidak diketahui
mengembalikan kode keluar non-nol dan `BACKUP_OUTCOME_UNCONFIRMED`, dengan tanda terima lengkap
dalam galat JSON. Upaya yang belum ditinjau tetap mempertahankan klaim sumber dayanya. Kedua perintah tidak mempromosikan
arsip yang tidak lengkap atau mengarang ID kontainer ketika pembuatannya tidak diakui.

Pada backend yang dibangun dengan `982499fb`, transfer basis data yang kedaluwarsa membawa
kode `BACKUP_DEADLINE_EXCEEDED`. Baca `state`-nya sebelum bertindak. Tanda terima `failed`
mengonfirmasi bahwa eksekusi telah berakhir. Tanda terima `unknown` berarti tenggat waktu
telah berlalu dan eksekusi masih memerlukan rekonsiliasi. UUID operasi menautkan
tanda terima ke diagnostik daemon dengan fase transfer dan jumlah byte arsip.
Pada build sebelumnya, cari proses terjadwal yang cocok atau galat daemon
ketika tanda terima hanya melaporkan `BACKUP_FAILED`.

### Tinjau pencadangan yang tidak diketahui {#backup-unknown-review}

**Tersedia mulai Omnitron 0.4.13.** Ketika rekonsiliasi eksekutor tidak dapat memastikan
hasil dari pencadangan basis data, administrator dapat menggunakan `omnitron backup acknowledge`
untuk mengizinkan pencadangan baru tanpa mengklaim bahwa pencadangan lama berhasil, gagal, atau berhenti:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Perintah ini mencatat aktor terautentikasi, alasan, stempel waktu, dan revisi yang ditinjau
di dalam tanda terima asli. Statusnya tetap `unknown`; tidak ada bukti
penyelesaian atau arsip yang tersertifikasi. Arsip yang ada dan berkas staging yang belum terselesaikan
tetap utuh. ID operasi lama tidak dapat dijalankan lagi. ID pencadangan **baru** dapat
mengklaim basis data tersebut, sementara pemulihan dan efek lain pada sumber daya itu tetap diblokir
sampai rekonsiliasi natif mengonfirmasi eksekusi lama telah berhenti atau tidak ada.
Pengontrol menolak peninjauan selama ia masih memiliki upaya tersebut atau sedang mempersiapkan
serah terima runtime. `backup operations` terus menampilkan upaya `unknown` yang telah ditinjau.

Status keluar nol hanya mengonfirmasi bahwa peninjauan telah dikomit. Setelah respons yang
terputus, periksa tanda terima asli alih-alih mengulangi keputusan dengan
revisi yang lebih baru. Pembatalan dan rekonsiliasi tetap mempertahankan pemeriksaan hasilnya masing-masing.

Untuk pengontrol sebelum RPC ini, `--offline` menggunakan jurnal operasi yang sama.
Ini mengharuskan semua layanan terkelola dihentikan melalui siklus hidup normal,
penghentian bersih pemilik yang tercatat beserta bukti proses natif, dan runtime terpilih
yang mendukung peninjauan pencadangan. Perintah ini **tidak** menghentikan layanan itu sendiri. Siapkan
jendela pemeliharaan dan rollback sebelum jalur ini; perintah daring normal
tidak memerlukan penghentian pada pengontrol yang mampu.

Setelah peninjauan dicatat, pemilihan runtime, penggantian backend, dan pemulihan
menolak pengontrol yang tidak dapat mempertahankan riwayat serta pembatasan pemulihannya.
Rollback harus mempertahankan backend yang kompatibel, meskipun rilis aplikasi atau
pemilik eksekusi kembali ke versi sebelumnya. Ini adalah keputusan admisi,
bukan perbaikan atas tanda terima eksekusi yang hilang.

Jadwal bertahan melintasi restart daemon; jadwal tidak berjalan saat daemon mati.
Pengambilan aktif, pemulihan, dan retensi terjadwal memblokir serah terima backend. Persiapan
menjeda admisi jadwal, dan serah terima yang dibatalkan mengaktifkan kembali jadwal yang tersimpan.

Omnitron 0.4.9 juga memagari operasi `OmnitronBackups.deleteBackup` secara eksplisit.
Penghapusan arsip bersifat asinkron, sehingga penghapusan berkas besar tidak menghentikan
RPC atau heartbeat. Pemulihan dan penghapusan satu arsip diserialisasikan; arsip yang independen
tetap independen. Penghapusan diakui hanya setelah berkas dan
entri indeksnya dihapus. Saat gagal, periksa ID yang dilaporkan sebelum mencoba lagi:
berkas mungkin sudah tidak ada sementara indeks mempertahankan pembersihan yang belum selesai.
Menampilkan daftar tidak pernah menyelesaikan penghapusan tersebut secara implisit.

## Kubernetes {#kubernetes}

| Perintah | Efek |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Menampilkan daftar pod Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Menskalakan deployment |

## Node (mesin infrastruktur) {#nodes-infrastructure-machines}

Daftarkan mesin fisik / virtual untuk operasi armada dan
deploy jarak jauh. Berbeda dari `remote daemons` — node adalah target SSH
yang mungkin atau mungkin tidak menjalankan daemon.

| Perintah | Efek |
| -------- | ---- |
| `omnitron node list` (alias `ls`) | Node yang terdaftar dan konektivitas yang terakhir diamati. `--json` mengembalikan ID lengkap di `data.nodes`. |
| `omnitron node add ...` | Daftarkan sebuah node (lihat flag di bawah) |
| `omnitron node update <id> ...` | Perbarui sebuah node |
| `omnitron node remove <id>` (alias `rm`) | Hapus sebuah node |
| `omnitron node check [id]` | Pemeriksaan konektivitas (semua node jika tidak disebutkan) |
| `omnitron node ssh-keys` | Tampilkan daftar kunci SSH yang tersedia dari `~/.ssh/` |
| `omnitron node reconcile <node>` | Periksa metrik historis yang belum terverifikasi; khusus administrator |
| `omnitron node alert-drill <node> [--reconnect]` | Antrekan dan verifikasi [insiden uji bertanda](./observability.md#alert-drill) dari satu worker yang terdaftar. Memerlukan hak administrator. |

Gunakan `omnitron --json node list` untuk otomasi armada. Setiap node mencakup ID lengkap, endpoint, runtime, tag, dan status terbaru. Status null berarti controller belum memiliki observasi. Perintah yang sama juga berfungsi pada controller versi lama.

Perkakas browser dan CLI yang menafsirkan hasil node-check mentah dapat mengimpor
`omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED`, serta tipe `OmnitronCheck` /
`OmnitronFinding` dari `@omnitron-dev/omnitron/node-check`. Ini mengklasifikasikan
setiap observasi ke dalam `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`
sehingga timeout SSH atau output yang rusak tidak pernah salah dibaca sebagai `not-installed` atau
`not-running`.

Untuk autentikasi kunci SSH, registri node menyimpan referensi file atau private key terenkripsi. Membaca atau mengedit node akan menampilkan **Keep stored key** untuk kunci inline. Mengubah host, port, atau akun SSH node memerlukan pilihan kredensial yang eksplisit. Kunci inline yang sudah ada dipindahkan ke vault saat startup. Jika vault tidak tersedia, kredensial asli dipertahankan untuk pemulihan dan controller melaporkan migrasi yang tertunda.

`node reconcile` bersifat read-only kecuali jika `--restore` diberikan. Perintah ini membandingkan sampel
sumber yang disimpan dengan PostgreSQL menggunakan timestamp asli, nilai, dan label yang telah
dinormalisasi. Sampel yang cocok digunakan kembali; sampel yang hilang dipulihkan melalui transaksi
penyimpanan tahan lama milik Titan. Sumber menerima bukti hanya setelah commit tersebut.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` secara default bernilai `1` dan menerima `1..2000`; satu halaman berisi paling banyak 256 entri
dan 2 MiB. Output JSON mencakup jumlah, baris sumber yang belum terselesaikan, dan objek `continuation`.
Lanjutkan `after`, `through`, dan `epoch`-nya menggunakan `--after`, `--through`, dan
`--epoch`. Setelah acknowledgement gagal, coba ulang kursor yang sama. Mengulangi
perbaikan yang telah selesai tidak akan membuat sampel baru.

Sumber harus mendukung protokol rekonsiliasi. Node versi lama tanpa
entri yang belum terverifikasi akan merespons sebagai no-op. Untuk node versi lama yang memiliki celah data, siapkan
pembaruan yang kompatibel atau maintenance worker yang telah ditinjau; perintah ini tidak mengeksekusi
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
mengirimkan kata sandi atau passphrase kunci, dan **Ctrl+C** membatalkan tanpa mengubah node.
Pipe dibaca hingga EOF; satu LF/CRLF terakhir dihapus, sedangkan spasi tetap dipertahankan.
Input dibatasi hingga 64 KiB. Rahasia tidak pernah menjadi argumen baris perintah.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

Pada `node update`, rahasia tersebut milik metode autentikasi yang terdaftar pada node kecuali
`--ssh-auth` mengubahnya secara eksplisit. Dengan demikian, node yang sudah menggunakan autentikasi kunci akan menerima
passphrase kunci tanpa perlu mengulang `--ssh-auth key`.

## Webapp (UI Console) {#webapp-console-ui}

| Perintah | Efek |
| -------- | ---- |
| `omnitron webapp build` | Bangun bundel React + Vite |
| `omnitron webapp start [-f]` | Jalankan Console dan aktifkan autostart; `-f, --force` secara eksplisit mengganti kontainer yang dimiliki oleh instance ini |
| `omnitron webapp stop` | Hentikan Console milik instance ini dan nonaktifkan autostart |
| `omnitron webapp status` | Baca status kontainer dan alamat yang dipublikasikan |
| `omnitron webapp open` | Buka Console, menjalankannya sementara jika diperlukan tanpa mengubah autostart |

Omnitron 0.4.13 menyediakan satu siklus hidup Console untuk CLI dan daemon. Start menggunakan
soket administrator lokal milik daemon yang melayani serta port dan kebijakan publikasi yang
telah dikonfigurasinya. Status dan stop memeriksa Docker secara independen, sehingga backend yang gagal
tidak menghalangi penghentian Console-nya. Pembaruan runtime yang sedang ditinjau dan aktif
akan menahan perubahan Console hingga tanda terimanya mencapai status terminal.
Operasi siklus hidup lokal ini menggunakan penguncian native macOS/Linux.

Kelima perintah tersebut mendukung `--json` global. Output build mencakup `distPath` dan
`durationMs`; output subproses builder ditangkap. Start melaporkan `running`, `healthy`,
`port`, `url`, dan `autoStart` yang teramati; stop melaporkan `stopped` dan
`autoStart`. Nilai `autoStart` yang null berarti tidak ada konfigurasi daemon tersimpan untuk
diperbarui. Open menunggu peluncur browser sistem dan melaporkan `browserOpened`
serta apakah ia menjalankan Console terlebih dahulu.

Error siklus hidup membedakan `outcome: "not-started"` (misalnya, daemon
tidak ada), `"unknown"` (operasi kontainer gagal dan mungkin telah membuat perubahan
sebagian), dan `"applied"` (tindakan Console selesai, tetapi langkah berikutnya,
seperti membuka browser sistem, gagal). Hasil applied
bukanlah sebuah rollback. Periksa `omnitron --json webapp status` sebelum mencoba lagi.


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
| `1`  | Kegagalan umum (daemon tidak terjangkau, error otorisasi/RPC, error konfigurasi, gate gagal, atau pemblokir) |
| `2`  | `JSON_OUTPUT_UNSUPPORTED`, ketidakcocokan checksum `migrate verify`, `OmnitronCluster` tidak tersedia pada `cluster status`, atau bukti `stack diagnose` / `release status` tidak lengkap |
| `130` | Diinterupsi oleh `Ctrl+C` (`SIGINT`) |

Dikombinasikan dengan output `--json`, ini sudah cukup untuk menggerakkan pipeline CI atau
agen mana pun.

## Tips {#tips}

- **`omnitron --json status | jq ...`** — pipe ke jq untuk pemeriksaan
  berbasis skrip apa pun.
- **`omnitron logs my-app -f --grep error`** — persempit follow pada
  pola yang sering muncul.
- **`omnitron exec my-app users findById '"u_42"'`** — perhatikan
  string JSON yang diapit tanda kutip untuk argumen tersebut.
- **`omnitron status` sebelum `up`** — memeriksa apa yang sudah
  berjalan mencegah double-start yang tidak disengaja.
- **`omnitron --json`** dalam alur kerja agen — jangan pernah mengurai
  output bergaya; formatnya tidak stabil.

## Rilis {#releases}

`omnitron release` membangun dan memverifikasi artefak dari commit proyek dan
runtime. Lihat [Rilis dan verifikasi](./releases.md) untuk perintah build, atestasi,
transfer artifact-store, dan retensi.

Gunakan `omnitron release status <project>` untuk melihat status stack saat ini, keterjangkauan
node, dan jumlah aplikasi di samping deployment terakhirnya yang tercatat.
`--json` membawa bukti yang sama. Kode keluar `2` menandakan jawaban yang tidak lengkap,
termasuk identitas rilis saat ini yang tidak dilaporkan; hal ini tidak boleh dianggap sebagai
"tidak ada yang di-deploy". `release list` dan `show` menjelaskan artefak controller
dan riwayat audit, bukan klaim bahwa artefak tersebut sedang berjalan saat ini.

`omnitron release status <project> --inspect-installed` menambahkan inspeksi read-only
eksplisit terhadap arsip yang tersimpan, bootstrap, dan build framework yang dilaporkan untuk setiap
stack. Perintah ini tidak memulai ulang aplikasi atau mengubah bukti peluncurannya. SHA-256
arsip dan jumlah byte mengidentifikasi setiap rilis katalog yang cocok; modifikasi,
kecocokan yang ambigu, dan backend node yang tidak tersedia tetap ditampilkan. JSON menyimpan hasil ini
di dalam `installed`, terpisah dari tanda terima peluncuran yang terverifikasi dan riwayat audit.
Bootstrap yang cocok adalah pemeriksaan parsial, bukan bukti dari semua kode yang terpasang atau dimuat.
Operasi ini tersedia bagi viewer dan dibatasi oleh batas node, arsip, serta waktu.

## Perintah operasional tambahan {#additional-operational-commands}

| Perintah | Perilaku dan opsi penting |
| --- | --- |
| `omnitron stack account <project> <stack>` | Menjalankan alat akun proyek pada stack jarak jauh. `--username` membuat akun dan menyimpan kata sandi yang dihasilkan di vault; `--show` dan `--census` memeriksanya. `--remove` memerlukan ID akun. Proyek menyediakan model peran dan implementasi alatnya. |
| `omnitron stack maintenance <project> <stack> [action]` | Membaca kunci pemeliharaan gateway secara default. `on --minutes 15` menetapkan kunci berbatas waktu; `off` melepaskannya. Berikan `--user-hold <hex>` dengan `--json` (tidak memperbolehkan `--minutes`) untuk tindakan pemeliharaan pasangan pengguna yang ditinjau: `review`, `hold`, `verify`, dan `release`. |
| `omnitron remote restart <alias> <app>` | Memulai ulang aplikasi bernama tersebut pada daemon jarak jauh yang terdaftar. |
| `omnitron fleet rollout import <runtimes...>` | Menerima build Linux tersegel di bawah akun pengontrol. Impor yang identik menggunakan kembali entri katalog yang tidak dapat diubah. |
| `omnitron fleet rollout builds` | Mencantumkan commit katalog, arsitektur, versi Node, dan digest. Mendukung `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Menyimpan batch dan memulai kualifikasi. `--stage` mendistribusikan build katalog yang cocok. `--apply` mengirimkan rencana setelah setiap node lolos kualifikasi. `--wait` mengikuti proses kualifikasi atau aktivasi. Gunakan `--request-id <uuid>` untuk pengiriman yang idempoten. |
| `omnitron fleet rollout apply <id>` | Memulai pembaruan backend terkelola yang telah ditinjau sesuai urutan yang direncanakan. |
| `omnitron fleet rollout status [id]` | Membaca rencana tersimpan (termasuk `Selection revision at preflight <N>` / `preflightSelectionRevision`) dan hasil setiap server. Gunakan `--wait` untuk mengikutinya. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Memeriksa hasil yang tidak pasti terhadap bukti node saat ini (gunakan `--superseded-by` saat melakukan rekonsiliasi terhadap commit tersegel yang lebih baru). |
| `omnitron fleet rollout import-receiver-catalog\|import-receiver\|receiver\|delivery-import\|delivery\|delivery-recipient\|inspect-stage-fence\|recover-stage-fence` | Perintah pengiriman sistem Linux terdaftar, penerimaan penerima, dan pemulihan stage-fence pasif. Lihat [Pengiriman sistem Linux](./cluster.md#linux-system-delivery). |
| `omnitron fleet rollout user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Perintah pengiriman pasangan user-manager Linux, pengikatan rencana, dan serah terima residen sekali pakai. Lihat [Pengiriman sistem Linux](./cluster.md#linux-system-delivery). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Mempertahankan pool aset statis yang tidak dapat diubah lintas rilis pada node jarak jauh atau secara lokal (`--local`). Lihat [Pool aset statis yang tidak dapat diubah](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Alur kerja kustodian Unix-socket lokal untuk persetujuan bilateral Ed25519 + X25519 atas binding infrastruktur warisan. Lihat [Binding infrastruktur yang dipertahankan](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Memeriksa CLI penyedia Agent Studio yang terpasang secara lokal dan kesiapan adaptor. |
| `omnitron studio connect [project] --account <id> --provider <name> [--planning] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Menghubungkan adaptor langganan lokal ke ruang kerja proyek atau ruang perencanaan. Lihat [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Membangun dan menginstal Omnitron pada node yang terdaftar. Mulai dengan `--dry-run`; `--keep` mengontrol versi yang dipertahankan. Working tree yang kotor memerlukan `--allow-dirty`. |
| `omnitron secret generate <key>` | Menghasilkan rahasia vault tanpa mencetak nilainya. `--bytes` menerima 16–1024, default 32; `--encoding` menerima base64, base64url, atau hex. |
| `omnitron secret copy <from> <to>` | Menyalin nilai antar kunci vault tanpa mencetaknya. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Menghasilkan pasangan kata sandi RPC dan nilai autentikasi bitcoind. Memerlukan `--user-key` dan `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Memeriksa layanan host jarak jauh tanpa mengubahnya. Selektor opsional yang dapat diulang: `--unit`, `--path`, `--snap`, `--config`. Kunci konfigurasi kredensial ditolak. |
| `omnitron audit` | Mencantumkan perubahan control-plane, dari yang terbaru. Filter dengan `--action`, `--resource`, `--actor`, dan `--before`. Lanjutkan halaman dengan `--before-id <entry-id>`; jangan gabungkan kedua opsi kursor tersebut. `--limit` menerima 1–500, default 50. |

Mode pembersihan akun merupakan milik alat proyek: `--leftovers` melakukan sensus,
`--leftovers rehearse` mempratinjau penghapusan dalam transaksi yang di-rollback,
dan `--leftovers apply` meminta penghapusan yang di-commit. Periksa sensus dan
kebijakan proyek sebelum menerapkan pembersihan.

Tanda terima rencana fleet menampilkan `backupOperations` masing-masing target. CLI dan Console
menampilkan ID, revisi, dan sumber dayanya sebelum rencana diterapkan. Arsip yang telah selesai
tetap tersedia. Upaya yang sudah selesai tidak memerlukan pembatalan; upaya aktif yang berubah atau
baru memerlukan peninjauan ulang. Rollback otomatis tidak memiliki izin
untuk membatalkan pencadangan yang dimulai setelah perencanaan.

## Pemulihan fleet dan ingress host {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` meminta node yang dipilih untuk memulihkan
aktivasi bundel dari tanda terimanya. Gunakan tanda terima yang dihasilkan oleh operasi
terkait; pemulihan bukan merupakan rilis baru atau perintah untuk men-deploy file sembarang.

`omnitron infra ingress` mengelola ingress milik host secara independen dari stack
aplikasi. Operasi berbasis manifes menggunakan `expectedGeneration` untuk pemeriksaan compare-and-swap,
sehingga rencana usang tidak dapat menimpa status pemilik yang lebih baru:

- `omnitron --json infra ingress configure <host.json>` — penyiapan proxy host yang tidak dapat diubah satu kali
- `omnitron --json infra ingress status` — membaca generasi yang dikonfigurasi dan teramati, `ownerRevisions`, dan `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — pemeriksaan penerimaan baca-saja (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — staging yang tidak dapat diubah + `nginx -t` nyata (`nativeConfigValidated: true`, mengembalikan `ownerRevision`)
- `omnitron --json infra ingress apply <manifest.json>` — publikasi symlink atomik + pengakuan loopback (mendukung `preparedOwnerRevision` dan `takeover` warisan awal)
- `omnitron --json infra ingress remove <manifest.json>` — menghapus satu pemilik `(project, stack, app)`
- `omnitron --json infra ingress restore <manifest.json>` — mengembalikan satu pemilik menggunakan `fromGeneration`, `expectedGeneration`, dan `expectedOwnerRevision`
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — mengembalikan serah terima origin warisan sequence-1 awal sebelum tenant lain bergabung
- `omnitron --json infra ingress recover` — merekonsiliasi publikasi atau jurnal pengambilalihan yang terganggu

Lihat [Ingress publik milik host](./infrastructure.md#host-owned-public-ingress) untuk skema manifes dan prasyarat pengambilalihan.

Untuk jendela pemeliharaan terkontrol, pertahankan domain, TLS, dan
port tercadang milik pemilik serta gunakan `[{ "path": "/", "deny": 503 }]` untuk lokasi setiap rute.
Validasi dan terapkan sebelum mengubah layanan atau mount statisnya. HTTPS mengembalikan
`503`, `Retry-After: 60`, dan `Cache-Control: no-store`; pemilik lain tetap mempertahankan
rutenya. Simpan generasi sebelumnya dan revisi pemilik pemeliharaan untuk
`infra ingress restore`. Buka lalu lintas hanya setelah pemeriksaan kesiapan privat lulus.
Memulihkan ingress mengubah perutean, bukan proses atau data aplikasi. Pemeliharaan
tetap bertahan melintasi restart daemon hingga ada publikasi atau pemulihan eksplisit.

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
| `omnitron access sign-owner-recovery <manifest>` | Menandatangani pendaftaran yang telah ditinjau pada host commissioning offline. Berikan `--key-file` dan `--output` untuk menulis pendaftaran bertanda tangan publik. [Pemulihan pemilik](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Izin RPC efektif dari daemon yang sedang berjalan |
| `omnitron access users` | Direktori akun yang aman, dengan kursor kelanjutan |
| `omnitron access create` | Membuat akun dengan kata sandi yang dibaca dari prompt tersembunyi atau stdin |
| `omnitron access role` | Perubahan peran compare-and-swap dan pencabutan sesi |
| `omnitron access revoke` | Mencabut sesi suatu akun |
| `omnitron node ssh-key` | Memeriksa atau memercayai sidik jari host secara eksplisit |
| `omnitron node ssh` | Shell interaktif melalui Xec |
| `omnitron terminal list` | Mencantumkan sesi yang dimiliki oleh pemanggil ini |
| `omnitron terminal close` | Menutup terminal yang dimiliki |

## Ruang kerja file {#file-workspace}

`omnitron files` berbagi layanan file Console yang diaudit. Perintahnya mencakup `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish`, dan `upload-abort`. Semuanya mendukung `--json`; mutasi yang diperiksa menggunakan `--version` yang teramati. Untuk satu direktori, `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` memilih file arsip atau folder yang dipulihkan secara eksplisit; `archive-formats --node <source> --to-node <destination>` memeriksa pasangan node tersebut. Lihat [Ruang kerja file](./files.md) untuk flag, contoh, kepemilikan, batasan, dan pemulihan.

JSON status/penghentian stack menyertakan `stopOperation` yang tahan lama dengan konfirmasi per node.
Balasan yang hilang bersifat tidak terkonfirmasi, dan CLI keluar dengan status gagal hingga setiap node yang diperlukan
mengakui penghentian tersebut. Lihat [penghentian stack terkonfirmasi](./projects.md#confirmed-stack-stops)
untuk percobaan ulang, binding alokasi yang ada, dan prasyarat upgrade.

## Lihat juga {#see-also}

- [Arsitektur](./architecture.md) — apa yang dilakukan setiap komponen
- [Daemon](./daemon.md) — apa yang sebenarnya dilakukan `up` / `down`
- [Referensi layanan](./services-reference.md) — permukaan RPC yang ditargetkan setiap
  perintah CLI
- [Console](./console.md) — padanan GUI-nya

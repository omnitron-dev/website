---
sidebar_position: 3
id: "id/omnitron/cli"
slug: "/id/docs/omnitron/cli"
title: "Referensi CLI"
description: "Cari perintah berdasarkan tugas, periksa apa yang diotorisasi oleh peninjauan, dan temukan panduan operator yang sesuai."
locale: "id"
canonicalId: "omnitron/cli"
canonicalSha256: "b20025e1f6757a5e"
---

# Referensi CLI {#cli-reference}

`omnitron <command>` adalah biner tunggal. Perintah manajemen menggunakan Netron RPC
melalui `~/.omnitron/daemon.sock`. Perintah build lokal, konfigurasi, dan migrasi
dijalankan di dalam proses CLI; migrasi aplikasi dapat berjalan tanpa daemon yang
sedang berjalan.

Gunakan `omnitron <group> <command> --help` untuk memeriksa opsi pada instalasi Anda. Halaman ini mengikuti [revisi sumber di indeks API](../reference/api-index.mdx). Beberapa perintah memerlukan pengontrol yang lebih baru daripada yang ada dalam paket yang telah dipublikasikan.

## Memeriksa node yang sedang berjalan {#check-a-running-node}

Mulai dengan pemeriksaan baca-saja. Ganti `edge` dengan nama dari daftar.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Apa yang ingin Anda ketahui | Tempat memeriksa |
| --- | --- |
| Kode mana yang mengeluarkan permintaan? | Versi CLI berasal dari mesin yang menjalankan perintah, bahkan untuk permintaan jarak jauh. |
| Apakah seluruh node diperbarui? | Bandingkan paket dan commit Git di setiap baris backend, owner, dan guardian. Pengalihan backend dapat meninggalkan peran lain pada build sebelumnya. |
| Apakah pengamatan masih baru? | Periksa **Owner RPC**, usia pengamatan, dan epoch owner sebelum menafsirkan status proses. |
| Mengapa aplikasi yang berjalan tidak memiliki PID? | Satu grup dapat memiliki beberapa proses. Perluas terminal Anda dan baca baris proses yang menjorok ke dalam untuk melihat nama, status, dan PID-nya. Tanda hubung berarti tidak ada PID yang diberikan untuk baris tersebut. |
| Apakah aplikasi siap melayani permintaan? | Gunakan `omnitron stack status <project> <stack>` untuk konfirmasi kesehatan dan rilis. Proses yang online mungkin masih menunggu dependensi. |

Peer yang lebih lama mungkin tidak menyertakan versi atau proses turunan. Perlakukan `not reported` sebagai bukti yang tidak tersedia. Untuk otomatisasi, jalankan `omnitron --json remote status edge` dan periksa peran serta generasi aplikasi yang dikembalikan.

## Memeriksa satu stack {#inspect-one-stack}

Pilih pertanyaan dan masukkan nama dari `omnitron stack list`. Pembuat perintah
ini hanya memformat perintah baca-saja. Nama tetap berada di browser Anda.
Jalankan sendiri perintah yang dihasilkan terhadap pengontrol yang dituju.

<StackInspection hydrate="visible" locale="id" />

Sebagai contoh, mulailah dengan snapshot, lalu tunggu dua pengamatan sehat
untuk proses yang sama. Ubah `reports` dan `dev` menjadi proyek dan stack Anda.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Mengapa menunggu dua kali?** Pengganti dapat menjadi online di antara pengamatan.
CLI memeriksa generasi, PID, dan jumlah restart setiap proses, bersama dengan
bukti rilis, peluncuran, dan infrastruktur. Perubahan identitas memulai
sepasang pengamatan baru. Batas waktu membiarkan stack tetap tidak berubah.

Jika ada prasyarat yang belum terpenuhi, [periksa perubahan yang direncanakan](#stack-management)
sebelum memutuskan untuk memulai. Untuk transfer jarak jauh, bandingkan operasi
dengan [catatan deployment](#trace-a-deployment). Anda juga dapat
[memeriksa cakupan yang sama di Console](./console.md#workspace-and-stack-scope).

## Opsi global {#global-options}

| Opsi / Env                                | Efek                                                                     |
| ----------------------------------------- | ------------------------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json`         | JSON yang dapat dibaca mesin; menyembunyikan spinner dan pemformatan gaya |
| `--version`                               | Mencetak versi CLI                                                       |
| `--help`                                  | Bantuan per perintah                                                     |

Perintah yang mendukung `--json` mengembalikan satu hasil `{ "ok": true, "data": ... }`
pada stdout; kesalahan menggunakan `{ "ok": false, "error": ... }` pada stderr. Output mesin
adalah kontrak aksi yang eksplisit. Perintah yang tidak mendukung akan menolak flag tersebut **sebelum
memuat atau menjalankan aksinya**, dengan kode keluar `2`, kode
`JSON_OUTPUT_UNSUPPORTED`, dan `outcome: "not-started"`; perintah tidak menjalankan
operasi lalu mengeluhkan output-nya. Hal ini juga berlaku untuk
`OMNITRON_OUTPUT=json`, perintah bersarang, dan alias.

Perintah JSON yang dideklarasikan namun kembali tanpa hasil akan melaporkan
`JSON_OUTPUT_CONTRACT_VIOLATION` dan `outcome: "unknown"`. Operasinya mungkin sudah
selesai: periksa status terlebih dahulu sebelum mencoba ulang. Perintah terbatas memvalidasi output-nya
dan mengosongkan stdout serta stderr sebelum keluar, sehingga ekspor log berukuran besar tetap utuh
saat dialirkan melalui pipe ke proses lain. Periksa hasil JSON maupun status keluarnya.

## Indeks perintah {#command-index}

| Grup | Perintah |
| ----- | -------- |
| **Siklus hidup daemon** | `up`, `down`, `ping`, `kill` |
| **Instalasi dan penggantian backend** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Pembaruan runtime lokal** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update resume-apps`, `runtime update reserve`, `runtime update discard` |
| **Supervisi OS** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition`, `service inspect-stage-fence`, `service recover-stage-fence`, `service recover-installation` |
| **Build & rilis pengontrol** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **Admisi rilis** | `stack check-release <project> <stack> <id>` |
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
| **Remote** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **Fleet** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, [Pengiriman sistem Linux](./cluster.md#linux-system-delivery), [Penyiapan gateway](./releases.md#prepare-gateway) |
| **Klaster** | `cluster status`, `cluster step-down` |
| **Rahasia** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **Deployment** | `deploy [project]`, `deploy build` |
| **Infrastruktur & ingress** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **Pipeline** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run` (`--prepare`), `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **Cadangan** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **Node** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **Akses & berkas** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH & Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Webapp** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **Basis pengetahuan** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## Ruang kerja topologi {#topology-workspace}

`omnitron topology refresh <project> [stack]` secara eksplisit menangkap deklarasi
dependensi bootstrap di SQLite privat tanpa memulai aplikasi. Perintah ini memerlukan admin,
menggunakan proses pembaca terpisah yang dibatasi, dan mengembalikan kegagalan per aplikasi sambil
mempertahankan metadata terakhir yang berhasil. Pembacaan grafik tetap tersedia untuk viewer.
Segarkan kembali setelah pembangunan ulang aplikasi atau dependensi; periksa waktu sumber/penangkapan dan
peringatan cakupan dengan `project topology` atau `topology show`.

Gunakan `omnitron topology refresh <project> <stack> --release <id>` untuk membaca
deklarasi kandidat yang telah disiapkan bagi stack lokal yang dimiliki secara independen.
Administrator dapat menangkapnya saat rilis sebelumnya sedang berjalan. Lihat
[persiapan rilis lokal](./releases.md#pin-a-local-stack).

`omnitron topology capacity <project> <stack> [--draft]` membandingkan kebijakan
`capacity` yang dideklarasikan pada stack terhadap replika yang dikonfigurasi, siap, dan direncanakan serta
secara opsional menyiapkan penambahan yang memenuhi syarat ke dalam draf topologi.

`omnitron topology show <project> <stack>` membaca penempatan yang dikonfigurasi, diinginkan, dan teramati.
`export` menulis JSON portabel; `draft <project> <stack> <file>` menyimpan
draf yang dilindungi revisi; `plan` memvalidasinya; `apply <project> <stack> <plan-id>`
menerima target tersebut. Penerimaan tidak mengubah konfigurasi yang dapat dieksekusi atau menjalankan
migrasi. Lihat [peninjauan topologi, izin, dan batasan](./topology.md).

## Migrasi basis data {#database-migrations}

`omnitron migrate [status|verify|up|down]` menggunakan `omnitron.migrations.ts` secara
default. `--config` memilih konfigurasi; `--daemon` secara eksplisit memilih
basis data daemon. `up --dry-run` menampilkan pratinjau, `up --to NAME` memilih awalan, dan
`down --steps N` mengembalikan akhiran. `verify` keluar dengan kode 2 jika integritas
tidak diketahui atau tidak cocok. Perintah `up` dan `down` secara langsung memerlukan instalasi mandiri. Untuk perubahan skema pengontrol terklaster, gunakan alur kerja skema backend yang ditinjau. Lihat [konfigurasi migrasi dan pemulihan](./migrations.md).

## Penggantian backend {#backend-replacement}

`backend status --json` melaporkan apakah daemon yang sedang berjalan mendukung eksekusi
residen. `backend upgrade <sealed-dist> [--from-check <file>] --check` memvalidasi kandidat dan
artefak rollback. Tanpa `--check`, perintah ini hanya mengganti backend mode residen.
`backend abort <checkpoint>` membatalkan persiapan sebelum penghentian;
`backend recover <checkpoint>` menolak untuk mengambil alih backend aktif yang tidak terkait; perintah ini dapat merekonsiliasi penerus yang telah diverifikasi ketika publikasi pemilihan startup terhenti.
Berikan `--check` (`omnitron --json backend recover <checkpoint> --check`) untuk
inspeksi baca-saja terhadap aktivasi yang terhenti saat API backend publik tidak
tersedia; `--check` tidak pernah memberikan kendali, menulis tanda terima, atau memulai backend.
Menjalankan pemulihan yang telah ditinjau (`--review <sha256>`) memerlukan mode eksplisit:
`--certified-source` (tanpa checkpoint; untuk instalasi pengguna macOS terkelola yang
sumber persiapannya telah dipulihkan, menerbitkan sertifikat siap, lalu keluar dalam kondisi
penangguhan `unconfirmed`), `--current-state` (tanpa checkpoint), atau
`--certified-candidate` (yang memerlukan argumen posisional `<checkpoint>` dan
salah satu dari `--check` atau `--review <sha256>`). Memberikan `--review` dengan argumen
posisional `<checkpoint>` saja tanpa `--certified-candidate` akan ditolak sehingga
inspeksi tidak dapat secara tidak sengaja menjalankan pemulihan.

`omnitron backend install <sealed-runtime>` menyalin rilis terverifikasi ke penyimpanan permanen tanpa aktivasi. `omnitron backend installation [--recovery] --json` melaporkan pemilihan startup-nya, aktivasi yang belum selesai, dan (dengan `--recovery`) catatan pemulihannya. `omnitron backend select <sha256>` memilih rilis yang terpasang hanya saat backend dan pemilik eksekusi dalam keadaan berhenti. Instalasi yang sedang berjalan menggunakan `backend upgrade`; perintah ini menetapkan pemilihan setelah kesiapan tercapai dan mempertahankan rollback. Peluncur stabilnya adalah `$OMNITRON_HOME/runtime/bin/omnitron`.

Peluncur mengikuti CLI yang dipilih sambil mempertahankan bootstrap manajemen terpisah untuk pemulihan. Jika pembaruan sebelumnya meninggalkan peluncur pada rilis yang lebih lama, jalankan `omnitron backend launcher --json` dengan CLI saat ini. Tindakan ini memverifikasi runtime terpasang yang dipilih dan menyegarkan peluncur secara atomik di bawah kunci instalasi. Perintah ini tidak memilih backend yang berbeda ataupun memulai ulang layanan atau aplikasi, serta menolak aktivasi yang belum selesai. Pemanggilan bantuan dan versi rutin membaca pemilihan privat tanpa mengulang admisi artefak backend secara penuh; proses start dan transisi backend tetap memverifikasi runtime tersegel secara lengkap.

Sebelum menjadwalkan mulai ulang pemilik eksekusi, pasang kandidat terlebih dahulu, lalu jalankan CLI-nya terhadap instans tersebut.

```sh
omnitron --json backend select <installed-sha256> --check
```

Hasilnya mengidentifikasi rilis saat ini, rilis yang diusulkan, dan cakupan migrasinya;
JSON-nya juga melaporkan `directPairRestartProtocol: 1` ketika penggantian dingin langsung A→C
didukung dan `infrastructure.ownerActions`
(`redeliver` / `inspect-receipt`) untuk aplikasi terkelola controller layanan pengguna yang
memerlukan pengiriman ulang atau pemeriksaan tanda terima baru sebelum pergantian pemilik. Anda dapat menjalankan pemeriksaan ini saat aplikasi sedang online. Pemilihan mengulangi pemeriksaan tersebut di bawah kunci instalasi setelah backend dan pemilik berhenti. Worker yang diawasi secara independen dengan koordinasi klaster dinonaktifkan akan membandingkan registri migrasi SQLite lengkapnya di kedua rilis. Controller, worker yang terdaftar, dan instalasi tanpa peran terkelola yang terbukti akan membandingkan kedua registri. Migrasi worker yang berubah memerlukan transisi data terpisah. Pemeriksaan pemilihan dingin yang berhasil tidak membuktikan kompatibilitas pemilik secara langsung. Gunakan `backend upgrade --check` untuk keputusan tersebut.

Peninjauan backend hangat memerlukan `backendHandoffReviewProtocol: 1` pada controller
dan guardian. `backend upgrade <sealed-dist> --check --json` melaporkan controller yang
ditinjau, digest konfigurasi, dan percobaan cadangan yang tepat. Penerapan hanya dapat membatalkan
percobaan yang dimiliki tersebut melalui revisi jurnalnya. Kandidat tetap
memvalidasi checkpoint yang dibekukan sebelum penghentian; peninjauan tidak menerbitkan
sertifikat pemulihan. Hasil yang tidak diketahui dan percobaan cadangan baru memblokir transisi.
Peningkatan mandiri mengambil admisi baru dalam perintah tersebut; `--check` terpisah
hanyalah inspeksi, bukan persetujuan persisten. Rencana fleet dan local-sync mempertahankan
otoritas yang telah ditinjau di seluruh pemanggilan.

Untuk layanan independen yang didukung, `omnitron backend guardian prepare <sealed-runtime> [--recovery-checkpoint <file>]` mencatat rencana transisi privat. `omnitron backend guardian apply <plan> [--check]` memvalidasi atau menerapkan/melanjutkannya sambil mempertahankan pemilik eksekusi dan proses aplikasi. Rilis backend yang ada dipulihkan di bawah guardian yang telah diperbarui.

`omnitron backend schema prepare <sealed-runtime>` membaca basis data master dan menyimpan rencana untuk penambahan kompatibel yang ditinjau secara eksplisit. `omnitron backend schema apply <plan>` menerapkannya atau melanjutkannya di bawah kunci migrasi bersama. Setelah rollback, `prepare <sealed-runtime> --from-plan <applied-plan>` mengikat ekspansi yang sama yang telah diterapkan ke kandidat yang diperbaiki, memeriksa runtime asli dan riwayat basis data yang tepat. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` mewajibkan rencana yang telah diterapkan persis tersebut untuk peningkatan atau rollback di antara kedua rilis tersegelnya. Bridge lama, definisi yang berubah, basis data asing, dan transisi skema node lokal akan ditolak.

**Sejak Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` mengizinkan pemilihan dingin setelah ekspansi master yang sudah diterapkan. Perintah ini memeriksa tanda terima privat yang dipublikasikan, rilis tersegel asli, basis data aktual, dan riwayat migrasi lengkap. Kandidat berikutnya harus memiliki pohon migrasi master dan node yang persis sama dengan target rencana. Perintah ini hanya menginspeksi basis data; ia tidak menerapkan migrasi maupun menyetujui ekspansi baru. Pemilihan aktual tetap mengharuskan backend dan pemilik berada dalam kondisi berhenti. `--check` juga melakukan peninjauan infrastruktur biasa dan dapat menolak selama operasi lain masih belum terselesaikan.

Gunakan CLI milik kandidat untuk `backend upgrade --check`. Perintah ini memeriksa kontrak siklus hidup yang dideklarasikan pemilik sebelum melakukan pengosongan atau pendelegasian; pemilik yang tidak kompatibel memerlukan transisi pemilik yang terencana. `backend status --json` menyertakan `execution.ownerCapabilities` ketika backend melaporkannya.

### Pemulihan setelah crash pemilik eksekusi {#recover-after-an-execution-owner-crash}

Keluarnya pemilik secara tidak bersih dapat membuat proses aplikasi tetap hidup. Pemilik baru tidak dapat
mengadopsi handle proses aslinya, dan startup biasa akan menolak tanda terima tidak bersih dari boot
yang sama. Simpan bukti crash dan siapkan pengosongan khusus node
serta rollback sebelum menghentikan aplikasi yang masih bertahan.

Pada macOS dengan launchd, atau Linux dengan layanan sistem systemd,
`omnitron backend owner-reconcile prepare <worker-pids>` menyegel rencana pemulihan
privat. Berikan setiap
PID aplikasi, worker, dan proses turunan sebelum crash yang tercatat sebagai daftar
yang dipisahkan koma, termasuk proses non-Node. Rencana ini mengikat masa hidup proses, boot
host, layanan yang dikonfigurasi, jurnal controller, dan tanda terima pemilik yang tidak bersih. Linux
juga mencatat cgroup yang dikonfigurasi; macOS mencatat domain launchd, sesi boot
asli, proses turunan yang teramati, dan grup prosesnya yang dipertahankan. Perintah ini
hanya menulis catatan rencana/segel privat; ia tidak membuka SQLite, menghentikan layanan, atau
mengirim sinyal ke aplikasi. Rencana yang berubah atau rencana lama yang tidak tersegel memerlukan persiapan baru.

Setelah pengosongan yang disetujui secara terpisah, `omnitron backend owner-reconcile acknowledge
<absolute-plan>` mewajibkan identitas pemilik lama sudah mati, kedua layanan yang dikonfigurasi
berhenti, grup kepemilikan yang teramati kosong, setiap masa hidup yang tercatat telah berakhir,
dan soket eksekusi tidak ada lagi di kernel. Pengamatan yang tidak diketahui atau tidak lengkap,
perubahan konfigurasi, jurnal, sesi boot, atau rencana akan menolak pemulihan. Hanya soket pemilik usang
yang terbukti yang boleh dihapus. Tanda terima tidak bersih yang asli diarsipkan; tanda terima tersebut
tidak pernah diubah untuk mengklaim penonaktifan yang bersih.

Pada macOS, bukti ini mencakup identitas yang diberikan, proses turunan yang teramati, dan
grup proses yang dipertahankan. Pengguna launchd biasa tidak memiliki isolasi yang setara
dengan cgroup: proses yang sudah terlepas dan berpindah induk yang tidak pernah tercatat dalam kohort tersebut
tidak dapat ditemukan secara andal. Sertakan proses turunan yang tercatat secara independen
dan audit proses pengosongannya; jangan anggap pencarian nama proses yang kosong sebagai bukti.
Pengamatan asli `ps`, `launchctl`, `sysctl`, dan `lsof` semuanya harus berhasil.

Pembatas boot macOS menggunakan `kern.bootsessionuuid`, yang dibagikan dengan inspeksi
masa hidup proses. Teks `kern.boottime` historis dapat bergeser saat kernel yang sama tetap
berjalan; stempel waktu yang berubah tidak pernah membuktikan terjadinya reboot. Tanda terima lama yang kotor memerlukan
rekonsiliasi eksplisit meskipun teksnya berbeda. Rencana baru mengikat UUID
saat ini sambil mempertahankan tanda terima asli secara lengkap beserta hash-nya. Rencana lama yang didasarkan
pada teks waktu boot harus disiapkan ulang. Tanda terima lama yang benar-benar bersih tetap
memenuhi syarat untuk startup normal. Identitas penulis log lama atau yang formatnya rusak tetap
belum terkonfirmasi selama PID-nya masih hidup; diagnostik menjelaskan ketidakpastian tersebut dan
pemulihan hanya berlanjut setelah kematian asli dipastikan.

Pemilik pengganti yang kompatibel mengonsumsi pengakuan tersebut satu kali di bawah kunci
kernel sebelum memulai aplikasi. Linux menggunakan `flock`; macOS menggunakan `lockf`
aslinya. Node mempertahankan deskriptor berkas yang terkunci setelah helper keluar; kematian proses
melepaskannya tanpa menghapus berkas kunci atau mempercayai PID yang usang. Catatan konsumsi yang tahan lama
juga mencegah pemutaran ulang saat publikasi pengakuan akhir gagal.
Catatan privat ini melindungi dari kondisi balapan yang tidak disengaja dan pemulihan yang terhenti;
catatan ini bukan atestasi terhadap proses lain dengan UID sistem berkas yang sama.

Startup yang gagal memerlukan rencana baru dan bukti asli baru. Runtime yang lebih lama
tanpa kontrak pemulihan ini dapat dipulihkan hanya setelah pengganti
menyelesaikan penonaktifan yang benar-benar bersih. Jangan menjanjikan rollback biner lama tanpa syarat
setelah crash pemilik lainnya. Adopsi otomatis atas proses yatim tidak
diimplementasikan.

Lihat [persyaratan, transisi pertama, dan pemulihan](./backend-handoff.md).

## Pembaruan runtime lokal {#local-runtime-updates}

`omnitron runtime` menangani verifikasi artefak native. `omnitron runtime update`
menangani transisi yang ditinjau untuk supervisi lokal, Console, dan stack yang tercatat.

| Perintah | Hasil |
| --- | --- |
| `omnitron runtime verify <directory>` | Memverifikasi file tersegel, tautan, bit yang dapat dieksekusi, dan kompatibilitas host tanpa mengeksekusi kandidat |
| `omnitron runtime update prepare <runtime>` | Menginstal kandidat terverifikasi dan mencatat instalasi saat ini, pilihan stack, infrastruktur, serta rencana pemulihan |
| `omnitron runtime update apply <digest>` | Memeriksa ulang dan menerapkan rencana SHA-256 yang sama persis sebanyak satu kali |
| `omnitron runtime update status [digest]` | Membaca tanda terima tahan lama secara offline. Menyertakan digest juga akan memeriksa kandidat yang terinstal. |
| `omnitron runtime update reconcile <digest>` | Menerima kandidat yang melayani dan telah diamati sepenuhnya tanpa menghentikan, memulai, atau memutar ulang operasi |
| `omnitron runtime update recover <digest>` | Melepaskan admisi yang terhenti sebelum shutdown, atau memulihkan dan memeriksa instalasi sebelumnya setelah transisi proses |
| `omnitron runtime update resume-apps <digest> <project> <stack> [--review <sha256>]` | Mempratinjau atau melanjutkan aplikasi yang ditunda setelah pembaruan runtime terhadap digest rencana yang tercatat |
| `omnitron runtime update reserve` | Mengalokasikan terlebih dahulu kontainer Console kandidat tanpa menghentikan layanan yang berjalan |
| `omnitron runtime update discard` | Melepaskan reservasi kontainer Console yang tidak terpakai yang dicatat oleh instans ini |

Atur `OMNITRON_UPDATE_PROGRESS=1` untuk mengeluarkan event progres yang dipisahkan baris baru pada
stderr selama `omnitron --json runtime update`. Untuk cakupan pengembangan yang tidak berubah
dalam checkout Omnitron yang bersih, `pnpm exec xec update local-auto --status`
memeriksa tanda terima saat ini dan `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`
mempratinjau atau menerapkan commit terkualifikasi berikutnya melalui `local-sync`.

Untuk memantau progres selama pembaruan lokal, jalankan `omnitron runtime update status`.
Agen dapat menggunakan `omnitron --json runtime update status --journal`
untuk membaca tanda terima bahkan saat daemon mati atau kandidat tidak tersedia.
`receipt.phaseEnteredAt` mencatat waktu pertama pembaru memasuki setiap fase.
Untuk jalur executable yang terverifikasi, minta `omnitron --json runtime update status <digest>`.

Jalankan Xec dari checkout Omnitron yang bersih untuk menyiapkan pembaruan.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Tinjau cakupan, kondisi kesiapan, dan batasan pemulihan yang dikembalikan sebelum
menerapkannya. `pnpm exec xec update local-sync --review <digest>` menjalankan
transisi dan dapat memulai ulang aplikasi yang tercantum. Periksa
`pnpm exec xec update local-sync --status` setelah respons yang terhenti; jangan
ulangi operasi yang tidak pasti. Jika kandidat sudah melayani status yang ditinjau,
gunakan `pnpm exec xec update local-sync --review <digest> --reconcile`.
Pemulihan menggunakan `pnpm exec xec update local-sync --review <digest> --rollback`.
Direktori cache harus bersifat privat untuk pengguna saat ini. Xec menggunakan kembali
runtime terverifikasi untuk commit dan produser Node native yang sama; checkout yang berubah
memerlukan persiapan baru. Di checkout pengembangan, perintah ini juga menemukan build rilis
lokal yang telah selesai untuk commit, platform, arsitektur, dan versi Node yang sama persis.
Byte-nya diverifikasi secara lokal sebelum digunakan, tanpa build lain, salinan arsip, atau
permintaan CI. Artefak terpilih yang tidak valid akan gagal verifikasi alih-alih secara diam-diam
beralih ke build yang berbeda. Persiapan tidak mengaktifkan runtime.

**Mulai Omnitron 0.4.13:** persiapan host mempertahankan bukti sistem file lokal-proses
dari target terverifikasinya. Penggunaan ulang memeriksa identitas, izin, kepemilikan,
dan waktu perubahan setiap entri tanpa membaca ulang konten yang sama. File, tautan,
atau manifes yang berubah membatalkan bukti tersebut; memulihkan byte lama tidak dapat menghidupkannya kembali.
Proses baru atau salinan yang berbeda melakukan verifikasi secara independen. Jalur dan
SHA-256 yang diserialisasi tidak pernah mengizinkan pelewatan verifikasi.

Pengemasan menyalin hingga empat paket independen secara bersamaan. Instalasi melakukan flush
hingga 16 file reguler secara bersamaan, lalu direktori setelah turunannya. Setiap fase
menunggu I/O yang diterima sebelum mengembalikan kegagalan, dan instalasi baru menerbitkan
setelah verifikasi dan durabilitas berhasil. Batasan ini mengurangi pekerjaan serial
tanpa mengubah admisi cadangan, status aktif, atau rollback.

Pada build repositori Omnitron yang berisi `1ffcb13c`, `local-stage` mengembalikan
tanda terima instalasi segera setelah runtime tersegel terinstal. `local-sync`
mengembalikan rencana yang telah disiapkan untuk ditinjau. Proses terpisah mengklaim kembali
direktori build sementara. Pertahankan `OMNITRON_DEV_CACHE` yang sama saat memeriksa pembersihan.

Jalankan `pnpm exec xec update local-cleanup --status` untuk melihat setiap workspace
yang terdaftar, upaya penghapusan terakhirnya, dan error apa pun, atau
`pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>`
untuk memeriksa dan memensiunkan runtime terinstal yang tidak direferensikan di bawah
`$OMNITRON_HOME/runtime/releases/` (melindungi 5 versi terbaru, pohon yang baru saja
disentuh, serta referensi aktif/rollback/Docker). Setelah gangguan, jalankan
`pnpm exec xec update local-cleanup` untuk melanjutkan. Commit lokal yang bersih menggunakan kembali
pohon `node_modules` beku terverifikasi di bawah `.runtime-build.lock`, dan pemeriksaan ruang
build mendeteksi volume pendukung disk-image macOS secara otomatis (naikkan batas bawah kapasitas 1/64,
yang dibatasi hingga 1–8 GiB, dengan `OMNITRON_DEV_CACHE_RESERVE_MIB`).
Subperintah pembaruan Xec pendukung juga mencakup `xec update revalidate`,
`xec update reattest`, `xec update deploy`, dan `xec update host-auto`. Worker memeriksa identitas
direktori dan kunci build sebelum penghapusan. Runtime terinstal dan tanda terima
pembaruan tetap tersedia selama pembersihan.

Persiapan bersifat baca-saja terhadap pekerjaan yang sedang berjalan. Rencananya menyebutkan dengan tepat
upaya pencadangan milik lokal mana yang dapat dibatalkan oleh penerapan pembaruan. Pemulihan,
hasil yang tidak diketahui, dan operasi tanpa kepemilikan lokal yang terkonfirmasi tetap memblokir
admisi; semua itu tidak pernah dianggap sebagai pembatalan yang berhasil.

Kesehatan aplikasi yang disiapkan tetap menjadi batas penerimaan hingga verifikasi
akhir. Pada `apply`, kesehatan yang lebih buruk ditolak sebelum admisi atau perubahan proses;
rencana yang ditinjau tidak digantikan dengan baseline yang lebih lemah. Peningkatan saja
tetap mempertahankan digest. Perubahan lain, termasuk generasi aplikasi, konfigurasi, peran,
dan infrastruktur, tetap memerlukan pemeriksaan yang ada.
Pratinjau infrastruktur cold-start memvalidasi generasi gateway checkout proyek yang dipertahankan
dan menandai penolakan dengan kode `issue` bertipe
(`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`peer-unverified`, `peer-unhealthy`), sehingga layanan peer yang tidak sehat atau belum terverifikasi
dilaporkan secara terpisah dari gateway itu sendiri.
Hal ini tidak membuat rotasi worker kompatibel dengan rencana sebelumnya. Lihat
[batas implementasi dan aktivasi](./backend-handoff.md#choose-the-update-mechanism).

Snapshot restart privat mempertahankan digest integritasnya secara penuh. Perbandingan
niat restart-nya hanya mengecualikan timestamp `loadedAt` proyek, sehingga memuat ulang
definisi yang identik tidak membatalkan rencana. Konfigurasi, urutan peluncuran, environment,
pilihan rilis, dan identitas pemilik/inventaris tetap terikat.

Penerimaan akhir mengamati peran, aplikasi, kesehatan, pemantau sumber, definisi
peluncuran yang dipertahankan, Console, dan kontainer native dalam satu batas waktu 15 menit.
Pengamatan startup atau kesiapan yang secara eksplisit tertunda dapat selesai dalam
anggaran waktu tersebut. Niat yang berubah atau kepemilikan asing langsung ditolak. Pembacaan yang hilang atau
pengamatan yang kedaluwarsa mencatat `recovery-required` tanpa secara otomatis memensiunkan
kandidat yang mungkin sehat. Periksa tanda terima dan rekonsiliasi status layanan yang lengkap,
atau minta pemulihan; tidak satu pun dari operasi tersebut mengulangi start yang tidak pasti.

CLI yang dibangun dengan `af43c7e3` melaporkan anggaran waktu yang kedaluwarsa di `details.timeoutMs`.
Ketika suatu subsistem memberikan pengamatan yang tertunda, `details.lastObservation`
mengidentifikasi tahap, alasan, dan PID yang dilaporkan jika ada. Alasan yang sama muncul di
`receipt.error` saat Anda memeriksa pembaruan secara offline. Pengamatan `console`
dapat mengidentifikasi publikasi Console yang tertunda. Pengamatan `applications` dapat
menyebutkan aplikasi yang sedang menunggu generasi proses baru.

Menerapkan digest yang ditinjau pertama-tama mencatat `draining`. Pada build yang berisi
`d52ccdde`, rencana dengan `consolePublication` mengalokasikan kontainer nginx baru
saat Console dan aplikasi saat ini sedang melayani. ID native, port, konfigurasi, dan build
yang di-mount harus sesuai dengan rencana. Tanda terima mencatat kapan alokasi dimulai dan selesai
di `consoleAllocation.target`. Setelah Console lama melepaskan alamatnya, controller memulai
kontainer yang sama tersebut dan membaca cap build-nya melalui HTTP. Balasan Docker yang hilang
direkonsiliasi terhadap ID yang tercatat.

Pada instans macOS yang menjalankan `d52ccdde`, launchd dapat selesai menghentikan layanan
sementara kontainer nginx aslinya masih memiliki nama dan port Console. Dalam kasus tersebut,
pembaruan melaporkan `The canonical Console belongs to another allocation` dan menahan startup
aplikasi. Error yang sama dapat memblokir pemulihan pada build ini. Periksa ID asli di
`plan.consolePublication.containerId`, tanda terima alokasi, dan build yang dilayani melalui HTTP
sebelum menjadwalkan pemulihan yang dibantu operator. Pertahankan kontainer yang ada beserta
konfigurasinya hingga identitas layanan berhasil ditetapkan.

Koordinator yang dibangun dengan `d1068168` memverifikasi kontainer mana yang memegang
nama publik setelah shutdown yang diawasi. Koordinator melepaskan pendahulu yang ditinjau
berdasarkan ID Docker lengkapnya sebelum memulai controller terpilih. Jika Docker kehilangan
balasan, pemulihan mengamati ID tersebut menggunakan tanda terima penghentian yang sama.
Kontainer berbeda pada nama publik akan memblokir operasi. Memeriksa ulang alokasi yang siap
tetap mempertahankan waktu pertama kali alokasi tersebut menjadi siap.

Saat admisi, controller menjeda pencadangan baru dan dapat membatalkan upaya yang belum selesai
yang tercantum dalam rencana. Upaya yang sudah selesai diamati tanpa memutar ulangnya.
Controller kemudian memerlukan sertifikat pemulihan baru dan niat restart yang tidak berubah
sebelum menghentikan proses apa pun. Upaya pencadangan baru atau revisi aktif yang berubah
memerlukan peninjauan baru. Controller yang melayani mengiklankan
`runtimeRestartAdmissionProtocol: 1` untuk kontrak admisi ini.

Jeda bertahan melewati penggantian backend: controller baru membaca tanda terima pembaruan
native yang sama sebelum memulihkan jadwal dan menerima efek pencadangan. Jadwal tersimpan
berlanjut setelah `accepted`, `rolled-back`, atau `aborted` disimpan secara persisten, bahkan
jika respons CLI hilang. Saat ditahan, satu pengamat terlingkup memeriksa ulang tanda terima
setelah satu detik. Pengamat tersebut tidak pernah menghapus klaim pencadangan yang tidak diketahui
atau menulis ulang jadwal operator. `omnitron backup schedules` melaporkan jeda tersebut;
kolom JSON `admission`-nya menyertakan digest/fase pembaruan atau alasan `unconfirmed` jika
buktinya hilang atau tidak valid.

Jika admisi gagal sebelum shutdown, pembaruan melepaskan jedanya sendiri dan mencatat
`aborted`; aplikasi berlanjut tanpa restart rollback. Konfirmasi pelepasan yang hilang
meninggalkan `draining` di tanda terima. Memulihkan fase tersebut hanya melepaskan
admisi rencana yang sama, tanpa menghentikan atau memulihkan aplikasi.
`omnitron backend status` tetap melaporkan semua aktivitas dan pemblokir pembaruan.

Backend rollback juga harus mendukung boot stack yang ditinjau, kecuali setiap stack
sudah memiliki tinjauan pelestarian infrastruktur tersimpan yang sama persis. Menginstal
kandidat baru tidak menambahkan kapabilitas ini ke runtime sebelumnya. Untuk instalasi yang lebih
lama, periksa terlebih dahulu transisi khusus backend dengan
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Setelah transisi tersebut ditinjau dan diaktifkan, siapkan `local-sync` lagi.
Langkah khusus backend mempertahankan pemilik dan aplikasi; rencana lokal berikutnya
mencakup restart mereka dan mempertahankan backend yang telah ditingkatkan untuk rollback pemilik.
Lihat [serah terima backend](./backend-handoff.md) untuk cakupan dan kontrak pemulihannya.

Verifikator terprogram mengimpor `verifyRuntimeArtifact`, `inspectRuntimeArtifact`,
`sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest`, atau
`runtimeDigestRecord` dari `@omnitron-dev/omnitron/runtime-artifact`.
`inspectRuntimeArtifact` mengembalikan pemeriksaan `assertUnchanged()` untuk snapshot
sistem file terverifikasi (`RuntimeArtifact`). Snapshot yang berubah membatalkan bukti tersebut;
snapshot itu bukanlah otorisasi tahan lama untuk mengeksekusi atau mengaktifkan.

## Lacak deployment {#trace-a-deployment}

Buka **Projects → Deployments** dan pilih stack target. Cocokkan ID rilis dan penerima dengan operasi yang sedang Anda ikuti. Transfer yang selesai hanya mengonfirmasi pengiriman. Periksa peluncuran dan kesehatan setiap generasi sebelum menutup jendela.

| Tahap | Perintah dan bukti |
| --- | --- |
| Build | `omnitron release plan-build <project> <stack>` menulis definisi Pipeline untuk penerbit yang dipilih serta commit proyek dan framework yang disematkan. Tinjau file keluarannya sebelum menyimpan. |
| Inspeksi | `omnitron pipeline show <id>` membaca definisi yang tersimpan, termasuk nilai environment. Jaga agar keluarannya tetap privat. Gunakan `omnitron pipeline status <runId>` untuk sebuah eksekusi. |
| Verifikasi salinan pemulihan | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` memverifikasi salinan PostgreSQL dan MinIO yang dihentikan pada node terdaftar. |
| Uji coba migrasi | `omnitron stack prepare-rehearsal <project> <stack> <release>` menggunakan eksekusi verifikasi fisik tersebut. Kemudian `omnitron stack rehearse-migrations <project> <stack> <release>` menjalankan registri aplikasi yang telah ditinjau pada salinan privat itu. |
| Uji kembali setelah penulisan | `omnitron stack plan-recovery <project> <stack> <release>` menghasilkan definisi yang terikat pada rilis pengembalian, commit probe, dan node QA. Langkah QA-nya menjalankan `omnitron pipeline qualify-recovery` dengan pemverifikasi dan input yang disematkan. |
| Periksa penerimaan | `omnitron stack check-release <project> <stack> <release>` melaporkan apakah target menerima rilis ini. Tinjau pemblokirnya sebelum menghentikan apa pun. |

### Pulihkan balasan yang hilang {#recover-a-lost-reply}

Pertama-tama, periksa eksekusi awal dengan `omnitron pipeline reconcile <runId>`. Rekonsiliasi membaca tanda terima. Balasan yang hilang saja tidak dapat memberi tahu Anda apakah penerima sudah bertindak.

- Untuk rilis yang dipilih, **konfirmasikan generasi yang sedang berjalan** dengan `omnitron stack confirm-start <project> <stack>`. Sertakan `--release`, digest `--manifest`, dan `--node-id` asli. Ini memeriksa aplikasi yang sedang berjalan tanpa meluncurkan salinan lain.
- Untuk penghentian penuh, **konfirmasikan operasi awal** dengan `omnitron stack confirm-stop <project> <stack>`. Cocokkan `--operation`, `--source-node`, dan `--source-host` dengan penghentian yang telah ditinjau.
- Untuk pembaruan lokal yang terputus, `omnitron runtime update resume-apps <digest> <project> <stack>` menampilkan pratinjau aplikasi yang dilewati setelah prasyarat gagal. Verifikasi daftar yang diusulkan sebelum menyertakan `--review`.

### Periksa instalasi yang terputus {#inspect-an-interrupted-installation}

Untuk tahap pasif yang terputus, gunakan `omnitron fleet rollout inspect-stage-fence <node>` dengan inspektur yang berkualifikasi. Perintah administrator Linux yang sesuai adalah `omnitron service inspect-stage-fence`. Simpan hasil observasi serta verifikasi host dan bukti reboot sebelum menggunakan `omnitron fleet rollout recover-stage-fence` atau padanan lokalnya `omnitron service recover-stage-fence`.

`omnitron service recover-installation` meninjau installer yang mati beserta lease-nya. Nonaktifkan hanya lease yang telah ditinjau pada instance yang terdaftar. Langkah internal `omnitron fleet retain-bundles` merupakan bagian dari alur kerja terkelola. Simpan tanda terimanya bersama eksekusi tersebut.

## Siklus hidup daemon {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Memulai daemon di latar belakang. Mendeteksi `omnitron.config.ts` secara otomatis di direktori kerja saat ini atau direktori induk mana pun.

| Opsi                         | Efek                                                  |
| ---------------------------- | ----------------------------------------------------- |
| `-c, --config <path>`        | Path eksplisit ke `omnitron.config.ts`                |
| `-p, --project <name>`       | Nama proyek awal (default: deteksi otomatis dari CWD) |
| `-f, --foreground`           | Menjalankan daemon yang terpasang ke terminal atau supervisor |
| `--no-infra`                 | Melewati penyediaan infrastruktur Docker              |
| `--no-watch`                 | Menonaktifkan pemantauan file di seluruh daemon       |
| `--master`                   | Eksekusi pertama: mengonfigurasi sebagai master dalam klaster |
| `--slave [host:port]`        | Eksekusi pertama: mengonfigurasi sebagai slave; alamat master bersifat opsional |
| `--webapp` / `--no-webapp`   | Mengaktifkan/menonaktifkan mulai otomatis UI konsol   |

Startup di latar depan mengembalikan kendali ke siklus hidup daemon, bukan ke handler keluar CLI. Proses terus melayani RPC setelah inisialisasi; Titan menangani penghentiannya. Jika daemon sudah berjalan, perintah `up --foreground` lainnya melaporkan status tersebut dan langsung keluar tanpa memulai pengontrol kedua.

### `omnitron down` {#omnitron-down}

Menghentikan daemon — menghentikan secara halus setiap proyek, stack, dan kontainer infrastruktur terkelola yang dimiliki oleh instalasi mandiri ini. Mendukung `--json` global dan keluar dengan kode bukan nol jika penghentian gagal atau daemon tidak dapat dijangkau.

### `omnitron release preflight` {#omnitron-release-preflight}

Memeriksa ketersediaan alat build, kapasitas builder yang dikonfigurasi, job yang aktif dan dalam antrean, serta dukungan untuk publikasi shared-store. Mendukung `--json` untuk CI atau gerbang pipeline.

### `omnitron release builds [project]` {#omnitron-release-builds}

Mencantumkan job build pengontrol, secara opsional dibatasi pada satu `[project]` yang terdaftar. Mendukung `--json` untuk klien agen atau CI.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Membaca satu job build berdasarkan ID, termasuk gerbang, progres, dan kesalahan terakhirnya. Teruskan `--follow` untuk mengamati transisi fase hingga job selesai; mendukung `--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Membatalkan satu job build yang sedang dalam antrean atau dieksekusi berdasarkan ID tanpa mengganggu slot yang dipegang oleh proyek lain. Mendukung `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Membaca keputusan penerimaan deployment untuk stack lokal atau jarak jauh menggunakan metode baca-saja yang sama seperti dialog deployment Console. Mendukung `--json` dan keluar dengan kode bukan nol jika ditolak.

| Opsi | Efek |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: meninjau restart aplikasi pada pemilik yang sama dan kontainer yang dipertahankan |
| `--add-application <name>` | Dengan `--infrastructure preserve`, meninjau penambahan satu aplikasi independen (tanpa dependensi startup atau migrasi) pada penerima yang mendukung `stoppedStackReconciliation` |
| `--return-expansion <digest>` | Dengan `--infrastructure preserve`, meninjau pengembalian dari ekspansi satu aplikasi (teruskan tinjauan yang dihasilkan ke `stack start --deployment-review <digest>`) |
| `--prepared <digest>` | Memeriksa ulang sumber pengganti yang disiapkan secara persis |
| `--recovery-release <id>` | Meninjau rilis pengembalian yang memenuhi syarat untuk penulisan pada skema yang telah dimigrasi |
| `--recovery-run <uuid>` | ID eksekusi kualifikasi native untuk rilis pengembalian |
| `--recovery-probe <commit>` | Commit Git lengkap dari probe pemulihan aplikasi yang memenuhi syarat |
| `--first-write` | Memeriksa aplikasi yang diawasi dan penerimaan penulisan pertama untuk migrasi aditif |
| `--verify-run <uuid>` | Membaca ulang salinan fisik tertutup native selama inspeksi penulisan pertama |

### `omnitron ping` {#omnitron-ping}

Menguji apakah daemon merespons pada soketnya. Kode keluar `0` berarti dapat dijangkau; bukan nol berarti daemon mati atau tidak dapat dijangkau. Mendukung `--json`.

### `omnitron kill` {#omnitron-kill}

Menghentikan paksa proses daemon lokal saat `omnitron down` tidak merespons. Tidak melakukan pengosongan aplikasi secara halus; periksa proses yang berjalan dan tanda terima pemilik setelahnya.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Mendaftarkan proses platform ke sistem operasi. Dalam mode resident, owner menjaga aplikasi tetap berjalan sementara guardian independen mengawasi backend. Dalam mode coupled, daemon juga memiliki proses aplikasi, sehingga kegagalannya dapat mengganggu proses tersebut. Pengawasan OS dan pengawasan aplikasi memiliki tanggung jawab yang terpisah.

| Perintah | Efek |
| -------- | ---- |
| `omnitron service install` | Mendaftarkan pengawasan OS; mode resident memerlukan backend dan owner yang dihentikan |
| `omnitron service install --prepare` | Menyiapkan definisi layanan owner/backend independen tanpa menghentikan proses |
| `omnitron service install --prepare --owner-runtime <sha256>` | Menyiapkan versi owner yang terpasang secara terpisah dari guardian/backend yang dipilih |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Akun layanan Linux khusus memublikasikan catatan pengawasan yang telah diperiksa dan mempertahankan pendahulunya. |
| `omnitron service system-pair <action>` | Administrator host meninjau, memasang, atau memulai pasangan systemd khusus. Pemasangan dan pemulaian memerlukan tinjauan yang persis. |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | Membaca kedua pratinjau runtime yang dipertahankan di bawah identitas layanan Linux khusus. |
| `omnitron service system-transition <operation>` | Mengawasi transisi pasangan systemd yang telah ditinjau (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`, `verify-forward`); `--recovery-review` juga menerima SHA-256 dari `prepared.json` sebelumnya saat mengganti operator langsung yang ditolak dan tidak kompatibel. |
| `omnitron service inspect-stage-fence` / `recover-stage-fence` | Memeriksa atau memulihkan pembatas staging pasif warisan selama transisi pengiriman sistem Linux |
| `omnitron service recover-installation` | Memeriksa atau memulihkan instalasi layanan OS yang terputus |
| `omnitron service uninstall` | Menghentikan daemon yang diawasi dan menghapus layanan |
| `omnitron service status` | Menunjukkan apakah OS sedang mengawasi, dan apa yang dilaporkannya |

Persiapan secara default menetapkan kedua peran ke runtime tersegel yang dipilih. `--owner-runtime` memilih owner lain yang sudah terpasang dan terverifikasi berdasarkan SHA-256 lengkapnya. Executable native dan kapabilitas yang dideklarasikannya harus memenuhi backend yang dipilih. Pasang dengan hash owner yang sama, hash backend yang dipilih, dan cakupan layanan setelah penghentian yang ditinjau. Ulangi `service install --prepare` saat dihentikan untuk meninjau peran terpasang yang berbeda. Rencana yang disimpan harus tetap milik instance, direktori eksekusi, cakupan, dan layanan native yang sama; environment privatnya yang telah divalidasi dipertahankan secara persis, termasuk rahasia yang tidak ada di shell saat ini. Catatan tersimpan yang tidak valid akan menolak persiapan. Instalasi mempertahankan pencocokan peran yang ketat di bawah kunci operasi runtime dan memerlukan proses yang dihentikan serta layanan native yang tenang; PID yang hilang saja tidak cukup. Ini tidak menghentikan layanan, memilih fallback, atau meningkatkan kapabilitas owner lama secara otomatis. Pembaruan khusus backend menggunakan `backend upgrade` dan mempertahankan owner saat ini.

| Platform | Cakupan (`--scope user\|system`) | Yang ditulis |
| -------- | -------------------------------- | ------------ |
| macOS | `user` (default untuk master) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` dalam mode resident) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` dalam mode resident) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` dalam mode resident) |
| Linux | `system` (default untuk slave) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` dalam mode resident) |

**Restart hanya terjadi saat crash**, sehingga `up` dan `down` tetap memiliki arti yang sama. `omnitron down` yang halus keluar dengan kode 0 dan tetap mati; crash atau `SIGKILL` keluar secara tidak normal dan dijalankan ulang (`KeepAlive={SuccessfulExit:false}` di launchd, `Restart=on-failure` di systemd). Memasang layanan tidak menghilangkan fungsi `down` dari Anda.

Dalam mode coupled, supervisor menjalankan `daemon-entry.js` yang sama seperti yang di-fork oleh `omnitron up` — satu jalur kode daemon dengan dua peluncur — dan titik masuk tersebut memiliki penjaga pid instance tunggal, sehingga keduanya tidak pernah dapat melakukan bind secara bersamaan.

## SDK Pengembangan {#development-sdk}

Mulai Omnitron 0.4.9, menjalankan atau me-restart aplikasi sumber akan menyegarkan
konteks esbuild yang ada sebelum peluncuran. Instalasi paket yang telah diperbaiki akan
di-resolve ulang meskipun berkas sumber aplikasi tidak berubah. CLI dan RPC
hanya melaporkan keberhasilan untuk aplikasi yang telah terkonfirmasi online; periksa peluncuran
yang gagal atau sedang berlangsung sebelum mencoba lagi.

| Perintah | Hasil |
| --- | --- |
| `omnitron sdk init` | Menyiapkan hook pnpm ruang kerja konsumen dan lockfile distribusi |
| `omnitron sdk dev [checkout]` | Memilih SDK lokal dan memantaunya; `--stack <name>` mengaktifkan penyegaran aplikasi lokal yang dipantau; `--reuse-only <digest>` menggunakan ulang build yang terverifikasi tanpa membangun ulang |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Membangun SDK, menjalankan working tree lokal yang berhenti pada infrastruktur yang telah ditinjau, dan terus memantau. Tambahkan `--no-watch` untuk satu kali eksekusi. |
| `omnitron sdk status [--stack <name>] [--explain]` | Memverifikasi impor dan menampilkan sumber aktif. Untuk sebuah stack, membandingkan keluaran SDK dan generasi owner saat ini dengan tanda terima penyegaran yang tercatat. `--explain` menjalankan diagnostik offline atas metadata registri lokal, revisi/tree checkout, lockfile/input, versi SDK yang di-resolve, dan `previous.identity` (`device-changed-without-uuid`; tanda terima macOS baru mengikat UUID volume APFS + inode) tanpa menghubungi owner (`admission: "not-checked"`). Mendukung `--json` global. |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | Mengonfirmasi satu peluncuran `preserve` baru (atau perubahan yang terbatas pada `staticCheckoutFiles` yang dideklarasikan) pada SDK registri yang diterima dan tidak berubah tanpa menyentuh stack lain. Menerima ID commit konsumen SHA-1 (40 heksa) atau SHA-256 (64 heksa) huruf kecil lengkap yang sesuai dengan format objek repositori. |
| `omnitron sdk prepare [checkout] --check` | Mencari tahu apakah pemilihan pengembangan berikutnya memerlukan snapshot pemulihan. Hilangkan `--check` untuk mempertahankannya sementara konsumen sedang melayani. |
| `omnitron sdk reconcile --stack <name> --check` | Memeriksa peluncuran SDK yang tercatat terhadap owner. Hilangkan `--check` untuk mengonfirmasi peluncuran yang telah diakui. |
| `omnitron sdk adopt --stack <name> --check` | Dengan kondisi konsumen berhenti, meninjau berkas saat ini. `--review <digest>` menerima status yang telah ditinjau dan tetap menyimpan upaya sebelumnya yang belum pasti dalam riwayat. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Memulihkan atau menyiapkan transisi SDK registri beku yang telah ditinjau dengan artefak rollback eksplisit (memverifikasi ID objek konsumen SHA-1/SHA-256 lengkap; pada transisi pertama tanpa tanda terima SDK sebelumnya, dapat mempertahankan satu patch `@omnitron-dev/prism` yang sudah di-commit secara persis untuk rollback di bawah `plan.before.rollbackPatch`; atur `OMNITRON_SDK_INSPECTION_PNPM` ke biner pnpm absolut saat memeriksa proyek lokal rekan yang mengunci versi pnpm berbeda) |
| `omnitron sdk vendored` | Memulihkan arsip SDK yang sudah di-commit dan memverifikasi integritas lockfile, berkas terinstal, serta paket transitifnya |
| `omnitron sdk recover [--stack <name>]` | Memulihkan byte SDK yang dipertahankan dan binding dependensi tanpa membangun ulang atau menginstal |

Setiap perintah menerima `--project-dir <path>`. Pilihan pengembang bersifat lokal pada mesin.
Watcher berjalan di latar depan `sdk dev`; menyimpan pilihan tidak
membuat watcher latar belakang. Biarkan perintah tersebut tetap berjalan atau lanjutkan kembali setelah keluar.

`recover` memerlukan transisi yang dipertahankan dengan kepemilikan berkas yang terverifikasi dan aplikasi sumber
yang berhenti. Dengan `--stack`, perintah ini juga memeriksa stack lokal yang disebutkan. Perintah ini
menolak menimpa suntingan yang tidak terkait atau keluaran yang kepemilikannya tidak tercatat
sebelum build atau instalasi yang terputus. Pemulihan hanya mengembalikan byte dan binding; perintah ini
tidak me-restart aplikasi atau mensertifikasi kesiapannya. Periksa `sdk status`
dan status stack yang telah ditinjau sebelum melanjutkan pekerjaan.

Mulai Omnitron 0.4.9, `sdk status` juga memverifikasi input build Turbo saat ini,
produser Node native, dan digest keluaran. Perintah ini hanya melaporkan build terkini
jika semuanya cocok dengan checkpoint build yang tersimpan. Sumber atau dependensi yang berubah,
build yang tidak lengkap, atau checkpoint yang lebih lama memerlukan `sdk dev` untuk membangun ulang; inspeksi
tidak pernah menginstal, membangun, atau me-restart aplikasi.

Untuk stack yang menjalankan instalasi SDK registri terkonfirmasi, `sdk status --stack`
juga memverifikasi generasi aplikasi baru yang dihasilkan oleh rantai pembaruan runtime `local-sync`
yang diterima (menggunakan baseline `registrySdk` baca-saja
yang dilampirkan oleh `runtime update prepare` ketika `registeredPath` tertaut di-resolve ke
`root` fisiknya dan generasi yang melayani, ID owner, ID penghentian yang dipertahankan, serta
inventarisnya cocok di seluruh tahap prepare, admit, restore, dan accept). `registrySdk` adalah
bukti baseline untuk `sdk status --stack` saja — ini tidak pernah memutasi tanda terima
instalasi atau mengotorisasi pemilihan SDK, pemulihan, rekonsiliasi, atau migrasi, dan
tidak dapat diterbitkan oleh rencana yang dibatalkan, rollback, stop/start biasa,
`preservationRenewal`, atau checkout yang berubah. Selama retensi SDK, baris progres
melaporkan berkas reguler, tautan simbolik, dan MiB logis yang selesai paling banyak sekali
setiap 2 detik (dan sekali pada `verify`).

Pemantauan SDK menggunakan Xec Loader untuk observasi sistem berkas. Mulai Omnitron 0.4.9, direktori yang dipantau dan berkas bersama mengikuti grafik tugas Turbo; input Turbo menentukan apakah suatu perubahan memerlukan build. Deklarasikan input build di Turbo, termasuk generator dan konfigurasi bersama. Root pemantauan yang tidak didukung atau tidak terbatas menghasilkan galat eksplisit. Penyimpanan atomik terdeteksi, perubahan digabungkan, dan suntingan yang dibuat selama build diproses setelahnya. Keluaran yang dihasilkan dan dependensi yang terinstal tidak memicu loop pembangunan ulang. Pembatalan menutup watcher dan menunggu build yang aktif selesai.
Lihat [pengembangan SDK lokal dan deployment registri](./releases.md#local-sdk-development-and-registry-deployments).

## Manajemen proyek {#project-management}

*Proyek* adalah satu repositori dengan banyak stack bernama. Daftarkan repositori
sekali; konfigurasi subdirektori menyumbangkan stack ke owner tersebut. Lihat
[proyek dan stack](./projects.md) untuk komposisi dan konsolidasi yang aman.

| Perintah | Efek |
| ------- | ------ |
| `omnitron project add <name> <path>` | Mendaftarkan repositori sekali |
| `omnitron project configuration list <project>` | Mencantumkan sumber konfigurasi yang dimiliki |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Mengimpor setiap stack sumber; opsi `--registration` mempertahankan namespace yang lebih lama |
| `omnitron project configuration detach <project> <name>` | Memulihkan sumber yang diimpor sebagai registrasi mandiri tanpa me-restart aplikasi |
| `omnitron project topology` (proyek opsional, `--stack <name>`) | Dependensi yang dikonfigurasi dan peringatan cakupan; mendukung `--json` global |
| `omnitron project list` (alias `proj list`) | Mencantumkan proyek yang terdaftar |
| `omnitron project remove <name>` | Membatalkan pendaftaran (tidak menghapus berkas) |
| `omnitron project scan` | Memindai bootstrap aplikasi dan melaporkan kebutuhan infrastrukturnya |

Alias: `omnitron proj` berfungsi sama seperti `omnitron project`.

## Manajemen stack {#stack-management}

*Stack* adalah lingkungan bernama di dalam sebuah proyek (nilai umum: `dev`, `staging`, `prod`). Stack membatasi cakupan deployment dan infrastruktur ke subset aplikasi dalam proyek.

| Perintah | Efek |
| -------- | ---- |
| `omnitron stack list [-p project]` (alias `stacks list`) | Semua stack di seluruh proyek (filter dengan `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Buat stack baru (`-t, --type local\|remote\|cluster`, default `local`; `-a, --apps` nama yang dipisahkan koma atau `all`, default `all`) |
| `omnitron stack delete <project> <stack>` | Hapus stack |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Status per aplikasi di dalam stack (dan waktu tunggu konfirmasi deployment jarak jauh opsional) |
| `omnitron stack progress <project> [stack]` | Observasi transfer jarak jauh terbaru per stack, node, dan aplikasi, termasuk ID operasi dan ID rilis apa pun |
| `omnitron stack diagnose <project> <stack>` | Pemeriksaan prasyarat baca-saja dan perubahan yang direncanakan sebelum dijalankan |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | Pratinjau atau konfirmasi administrator atas [observasi kontainer yang dipertahankan](#revalidate-local) (`--checkout-restart` menjembatani backend lokal sebelumnya yang lebih lama dari pemulihan restart gateway checkout). Membiarkan aplikasi tetap berhenti atau berjalan sebagaimana kondisi awalnya. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Pratinjau atau konfirmasi administrator atas [muat ulang Lua gateway lokal](#reload-local-gateway) pada stack working-tree lokal yang sedang berjalan dengan kontainer yang dipertahankan (`--revalidate` memeriksa setelah restart Docker). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Tinjau perubahan gateway lokal setelah cold start tanpa menjalankan aplikasi.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Ambil rilis yang hilang dari store yang dikonfigurasi, periksa admisi target, dan siapkan arsip pada stack lokal atau jarak jauh |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Jalankan stack. Rilis eksplisit menjadi pilihan lokal yang persisten. Proses start berikutnya menggunakannya kembali. Dengan `--infrastructure preserve`, `--add-application` / `--return-expansion` menerapkan atau membalikkan ekspansi satu aplikasi. |
| `omnitron stack start <project> <stack> --working-tree` | Jalankan stack lokal yang dihentikan dari sumber terdaftarnya dan hapus pilihan rilisnya. Stack khusus rilis menolak opsi ini. |
| `omnitron stack resume <project> <stack>` | Lanjutkan rilis yang dipertahankan pada node dalam penghentian kluster yang terkonfirmasi. Hasil parsial dan belum terkonfirmasi keluar dengan kode bukan nol. Periksa setiap node dalam output `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Periksa setiap target dengan `--dry-run`. Perilaku default menghentikan aplikasi dan kontainer sambil mempertahankan volume. Tambahkan `--keep-infrastructure` untuk menghentikan aplikasi sambil mempertahankan kontainer dan kepemilikan. Gunakan mode dan digest yang sama untuk eksekusi. |
| `omnitron stack runtime <project> <stack>` | Tampilkan detail runtime (kontainer, port) |

Penghentian pemeliharaan khusus aplikasi juga menonaktifkan pelanjutan aplikasi otomatis dan mempertahankan rilis yang dipilih. Restart backend atau owner tidak akan menjalankannya kembali; gunakan `stack start` secara eksplisit. Kedua mode penghentian berbagi izin, tinjauan, pagar eksekusi, dan tanda terima per node yang sama. Node jarak jauh lama yang tidak dapat mengonfirmasi retensi akan memblokir persiapan alih-alih menerima fallback yang bersifat merusak. Lihat [penghentian stack terkonfirmasi](./projects.md#confirmed-stack-stops).

### Setelah restart Docker lokal {#revalidate-local}

Jika kontainer yang sama kembali sehat tetapi generasi yang teramati berubah, administrator dapat meninjau bukti pada backend yang sedang berjalan. Hal ini memerlukan stack lokal terdaftar yang memiliki infrastrukturnya sendiri, alokasi yang dipertahankan, dan persetujuan startup preservasi yang sudah ada.

```bash
omnitron --json stack revalidate sample dev
```

Bandingkan proyek, stack, ID kontainer, dan perubahan dalam pratinjau. Periksa `data.launch` sebelum memutuskan apakah akan mengonfirmasi.

| Apa yang berubah? | `data.launch` | Efek konfirmasi |
| --- | --- | --- |
| Persetujuan masih cocok | `unchanged` | Persetujuan peluncuran yang tersimpan tetap berlaku. |
| Hanya observasi native yang berbeda | `renew` | Omnitron memperbarui persetujuan menggunakan observasi tersebut. |
| Peluncuran sebelumnya tidak dapat direproduksi dari bukti baru | `separate-review-required` | Pemantauan menerima observasi baru. Peluncuran yang tersimpan tetap tidak berubah. |

Jika startup memerlukan tinjauannya sendiri, periksa dengan `omnitron stack start sample dev --infrastructure preserve --dry-run`.

Untuk mengonfirmasi, teruskan `data.digest` yang persis sama ke `omnitron stack revalidate sample dev --review <digest>`. Perintah ini memeriksa kembali kontainer tersebut. Kontainer pengganti atau perubahan owner, konfigurasi, maupun binding ingress akan memblokir konfirmasi. Kedua langkah tersebut tidak menjalankan aplikasi, memprovisikan kontainer, memilih rilis, atau menjalankan migrasi.

### Muat ulang modul Lua gateway lokal {#reload-local-gateway}

Pada stack working-tree lokal yang dimiliki secara independen dan sedang berjalan dengan kontainer gateway yang dipertahankan, administrator dapat meninjau dan memuat ulang satu file `lua/*.lua` yang sudah ada (mode `0644`) yang berubah di antara dua commit Git 40-karakter yang berbeda tanpa menghentikan aplikasi atau mengganti kontainer.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

Pratinjau membaca kedua commit dari objek Git lokal, memverifikasi bahwa HEAD, indeks Git, dan file yang terpasang secara langsung cocok dengan `--to`, memvalidasi empat mount gateway baca-saja (`nginx.conf`, `docker-entrypoint.sh`, `maintenance.html`, `lua`), serta mengembalikan `operation: "reload"` (atau `"adopt"` ketika muat ulang yang sebelumnya terkonfirmasi hanya menunggu rekonsiliasi monitor) bersama dengan `digest` SHA-256 64-karakter. Konfirmasi dengan `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Muat ulang menguji konfigurasi OpenResty, mencatat tanda terima niat privat di bawah `~/.omnitron/gateway-reloads/<container-id>/checkout.json`, mengirim satu sinyal `HUP`, menunggu worker pengganti di bawah proses master yang sama, dan memperbarui persetujuan start yang tersimpan hanya ketika `launch` bernilai `renew`. Jika pengakuan RPC hilang saat konfirmasi, CLI keluar dengan kode bukan nol dengan `outcome: "unknown"` dan tidak mencoba ulang secara otomatis; periksa stack dan pratinjau lagi sebelum mengambil tindakan lain.

Untuk stack lokal yang dinonaktifkan, gunakan `--retained-stop <uuid>` bersama penghentian `--keep-infrastructure` yang saat ini telah selesai (penghentian gateway dingin saat tidak ada monitor infrastruktur aktif yang berjalan menetapkan `coldGateway: true` dalam `stack stop --keep-infrastructure --dry-run` dan memerlukan konfirmasi inventaris independen serta `--review <digest>` eksplisit, dengan mencatat `retainedGatewaySha256`). `--revalidate` dan `--retained-stop` bersifat saling eksklusif, dan `--retained-stop` harus berupa UUID v4 huruf kecil. Periksa setiap ID kontainer yang dipertahankan, waktu mulai, dan hash Lua. Pertahankan commit dan UUID penghentian yang sama saat menambahkan `--review <digest>`. Pratinjau dan konfirmasi melaporkan `savedStart: null` dan `launch: "separate-review-required"`. Aplikasi tetap berhenti. Tanda terima gateway tidak mengotorisasi SDK, pencadangan, atau migrasi basis data.

### Restart dengan infrastruktur yang dipertahankan {#restart-with-preserved-infrastructure}

Untuk rilis yang dipertahankan, periksa startup preservasi sebelum eksekusi:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Setelah penghentian yang telah ditinjau, gunakan digest yang dikembalikan untuk proses start yang persis sama tersebut:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Startup preservasi memeriksa ulang admisi rilis dan bukti infrastruktur native. Langkah ini melewati provisi, penyiapan, migrasi, unggahan statis, dan provisi lingkungan; ketidakcocokan akan menolak proses start. Perubahan runtime atau jalur terpasang dapat membatalkan digest sebelumnya, sehingga memerlukan tinjauan baru.

`stack stop --keep-infrastructure` memilih kebijakan preservasi secara persisten. Start biasa atau autostart tidak dapat menggantinya secara diam-diam dengan rekonsiliasi. `--infrastructure reconcile` eksplisit merupakan operasi provisi, penyiapan, dan migrasi yang ditinjau secara terpisah. Lihat [kepemilikan infrastruktur](./infrastructure.md#infrastructure-ownership) untuk batas tanggung jawab.

Sebelum start pertama atau setelah mengubah lingkungan:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Laporan yang sama muncul di bawah **Stacks → Diagnose** di Console. JSON menyertakan `checkedAt`, `durationMs`, `status`, `checks` terstruktur, dan cakupan `deferred` eksplisit. Kode keluar `0` berarti pemeriksaan prasyarat lolos, kemungkinan disertai pembuatan/unduhan yang direncanakan; `1` berarti ditemukan penghambat; `2` berarti bukti tidak lengkap atau permintaan gagal. Pemeriksaan prasyarat yang berhasil tidak menjamin migrasi basis data atau startup aplikasi. Tidak ada provisi atau migrasi yang dijalankan.

Pemeriksaan Docker lokal mencakup kepemilikan kontainer yang dideklarasikan, perubahan spesifikasi, kesehatan, ketersediaan image dan named volume, bind mount, serta konflik port host. Pemeriksaan host target jarak jauh tetap dinyatakan belum lengkap secara eksplisit; `infra inspect` dan `node check` memberikan bukti pelengkap. Konfigurasi proyek adalah konfigurasi yang dimuat oleh daemon; muat ulang setelah mengedit file konfigurasi proyek.

### Pindahkan stack yang dihentikan ke node yang telah ditinjau {#move-a-stopped-stack}

| Perintah | Apa yang ditetapkannya |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Tangkap deklarasi deployment portabel pada mesin build yang memenuhi kualifikasi. |
| `omnitron stack review-host-bindings <project> <stack>` | Baca konfigurasi host publik dan digest unit untuk rilis dan penerima. |
| `omnitron host-config attest <profile>` dan `omnitron host-config receive <ticket>` | Atestasikan konfigurasi privat yang terpasang dan otorisasikan instalasi pasif berumur pendek pada penerima Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Pasang konfigurasi host yang telah ditinjau menggunakan tiket penerima. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Periksa subalamat mainnet Monero yang diterbitkan terhadap dompet menggunakan sidik jari bergaram (salted fingerprint) yang dibaca dari input standar. |
| `omnitron stack select-placement <project> <stack> --from-node <id> [--release <id>] [--prepared <digest>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Tinjau rilis dan penerima dari stack yang dihentikan. Meneruskan digest yang dikembalikan ke `--review` mencatat penempatan tersebut (konfirmasi peluncuran dengan `stack confirm-start --journal-run <ids...>`). |

Keputusan penempatan menentukan tujuan. Verifikasi kesehatan runtime dan data aplikasi setelah peluncuran. [Siklus hidup rilis](./releases.md)

## Siklus hidup aplikasi {#app-lifecycle}

`omnitron watch` mengontrol observasi sumber untuk satu aplikasi. Gunakan `omnitron watch status <app>` untuk memeriksa pendaftarannya (mencetak `Source build <state> · attempt <N> · accepted <N|none>` jika tersedia), `omnitron watch suspend <app>` untuk menahannya saat proses berjalan, dan `omnitron watch resume <app> <receipt>` untuk memulihkan pendaftaran tersebut guna perubahan di masa mendatang.

Perintah-perintah ini menerima argumen `[app]`. Tanpa argumen aplikasi, perintah beroperasi pada **semua** aplikasi terkelola.

`start`, `stop`, dan `restart` hanya menghasilkan keluaran teks dan menolak `--json` serta `OMNITRON_OUTPUT=json` sebelum memulai tindakan. Gunakan `omnitron list --json` untuk observasi terstruktur atas status aplikasi yang dihasilkan.

| Perintah | Efek |
| ------- | ------ |
| `omnitron start [app]` | Memulai aplikasi bernama melalui daemon yang sedang berjalan. Start di seluruh armada juga dapat memulai daemon yang terhenti. |
| `omnitron stop [app] [-f]` | Menghentikan aplikasi yang dipilih. Teruskan `--force` untuk meminta penghentian paksa. |
| `omnitron restart [app]` | Stop + start |
| `omnitron reload [app]` | Memuat ulang child yang disupervisi secara berurutan untuk aplikasi bootstrap bernama, berhenti pada kegagalan child pertama, perubahan identitas, atau batas waktu kesehatan 30 detik. Aplikasi klasik melakukan restart. Perintah massal saat ini memanggil restart penuh. |

Gunakan nama aplikasi lengkap seperti `omnitron start project/test/api` atau `omnitron stop project/test/api` untuk membatasi permintaan ke satu grup proses. Aplikasi yang sudah ada menggunakan definisi peluncuran terdaftarnya, termasuk setelah reload proyek. Nama pendek yang dipakai bersama oleh dua stack mengharuskan operator memilih nama lengkapnya. Ketika handle terdaftar tidak ada, `start` dan `restart` menerima deklarasi dari proyek dan stack yang cocok. Jika `start` bernama tidak dapat menjangkau daemon, perintah keluar dengan galat. Memulai daemon dengan `omnitron up` juga dapat memulai stack yang dikonfigurasi. Gunakan `omnitron stop all` untuk menargetkan setiap aplikasi terkelola. Operasi ini memerlukan daemon yang responsif. Selalu konfirmasi status aplikasi yang teramati dengan `omnitron list --json` setelah pesan daemon tidak tersedia atau koneksi terputus alih-alih mencoba ulang secara membabi buta. Gunakan `omnitron down` untuk mematikan daemon secara eksplisit.

`stop` bernama mengontrol grup proses saat ini; perintah ini **tidak** menyimpan pengecualian aplikasi secara persisten dalam stack yang diaktifkan. Start stack berikutnya atau pemulihan boot dapat memulai kembali aplikasi tersebut. Jangan gunakan tanda terima stop yang berhasil sebagai jaminan bahwa port atau identitas beban kerja tetap tersedia untuk penggantinya. `stack stop` mencatat niat yang tahan lama untuk **seluruh stack**; perintah ini bukan pengganti untuk mengecualikan satu aplikasi sementara sibling-nya tetap aktif. [Kontrak pemilik tercakup](./backend-handoff.md#owner-compatibility) menyediakan pembatas tingkat rendah, tetapi siklus hidup per-aplikasi publik belum mengekspos jaminan tersebut.

## Informasi {#information}

| Perintah | Efek |
| ------- | ------ |
| `omnitron list` (alias `ls`) | Satu baris per aplikasi, lalu satu baris per proses topologi |
| `omnitron status` | Gambaran umum seluruh daemon (aplikasi, uptime, leader, infra) |
| `omnitron config [--json]` | Mencetak konfigurasi ekosistem yang terselesaikan |
| `omnitron init [--force]` | Menulis starter di direktori saat ini. Menimpa konfigurasi yang ada memerlukan konfirmasi atau `--force` eksplisit. |
| `omnitron init --existing --check` | Mempratinjau deklarasi kerangka kerja dan konfigurasi untuk paket atau ruang kerja yang sudah ada. |
| `omnitron init --existing` | Menulis konfigurasi aplikasi dan stack kosong untuk pendaftaran. |

Membatalkan prompt penimpaan dengan Ctrl+C akan mempertahankan konfigurasi yang ada dan keluar dengan status `130`. Penggantian noninteraktif memerlukan `--force`. Mulai Omnitron 0.4.15, `--automation`, `--database`, dan `--service` memilih kapabilitas independen untuk [starter proyek](./projects.md#choose-a-project) baru. Untuk ruang kerja yang sudah ada, ikuti [panduan registrasi](./projects.md#bring-an-existing-project).

**Membaca baris turunan `omnitron list`.** Setiap baris yang menjorok ke dalam adalah satu entri dari topologi proses aplikasi, dan dua kolomnya menyampaikan sesuatu yang tidak dapat diungkapkan oleh satu angka saja.

Entri pool — yang mendeklarasikan `instances > 1` — menjalankan beberapa proses dan barisnya mencetak salah satu pid-nya, sehingga baris tersebut juga mencetak jumlah worker aktifnya: `transform (worker) ×2`. Ketika jumlah tersebut menyimpang dari apa yang dideklarasikan topologi, nilainya ditampilkan sebagai `×1/2` berwarna kuning; `doctor` melaporkan penyimpangan yang sama sebagai temuan.

`RST` menampilkan `-`, bukan `0`, ketika tidak ada yang menghitung restart baris tersebut. Supervisor menyimpan hitungan restart per child, dan pool bukanlah child supervisor, jadi untuk baris pool jawaban yang jujur adalah bahwa hal itu tidak dilacak. `0` akan membuat "tidak pernah di-restart" dan "tidak dihitung" terlihat identik.

`UPTIME` adalah uptime dari proses yang pid-nya dicetak pada baris tersebut — bukan uptime aplikasi. Child yang di-restart satu jam lalu di bawah aplikasi yang sudah berjalan selama satu minggu akan terbaca satu jam.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Perintah ini menggunakan kolektor terbatas yang sama seperti Console **System**. Node bernama dikueri melalui mesh terautentikasi. JSON menyertakan target, waktu pengumpulan, kelengkapan, dan snapshot lengkap. Periksa `snapshot.unanswered` untuk kegagalan per-kolektor. Kode keluar 1 menandakan pembacaan tidak tersedia, basi, atau parsial, atau jam host terlalu jauh ke depan. JSON tetap berisi setiap pengukuran yang berhasil.

Start stack juga mengekspos hasilnya dalam JSON. `outcome: "confirmed"` mensyaratkan stack yang berjalan, setiap aplikasi yang dilaporkan online, dan tidak ada infrastruktur atau node yang hilang. Balasan parsial menyertakan sumber daya yang terdampak dan menetapkan kode keluar 1. Timeout transpor meninggalkan hasil tanpa konfirmasi. Periksa stack dan riwayat deployment sebelum mengulangi permintaan.

## Pemantauan {#monitoring}

Mode residen menggunakan layanan owner dan backend guardian yang independen. Lihat [penggantian backend](./backend-handoff.md#independent-os-supervision) untuk persiapan, pemulihan crash, cakupan sistem, dan batas kegagalan owner.

### `omnitron logs [app]` {#omnitron-logs-app}

Memantau log secara real-time. Abaikan `[app]` untuk membaca log daemon itu sendiri.

| Opsi | Efek |
| ------ | ------ |
| `-f, --follow` | Mengalirkan entri baru |
| `-n, --lines <N>` | Menampilkan N entri terakhir (bawaan `50`) |
| `-l, --level <lvl>` | Tingkat keparahan minimum untuk `trace`, `debug`, `info`, `warn`, `error`, atau `fatal`. Gunakan `unknown` atau level yang ditentukan aplikasi untuk pencocokan persis. |
| `-g, --grep <pattern>` | Memfilter berdasarkan regex pesan |
| `--file` | Membaca dari file log (fallback otomatis saat daemon offline) |
| `--status` | Menampilkan penangkapan lokal, antrean tahan lama, dan status commit basis data |
| `--node <name-or-id>` | Membaca catatan tereplikasi dari satu node jarak jauh terdaftar; tidak pernah fallback ke file lokal |

Gunakan handle aplikasi lengkap untuk diagnostik produksi:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` menyelesaikan nama node atau awalan ID unik melalui registri dan menggunakan kontrak `OmnitronLogs.streamLogs` yang sama dengan Console. `--node` dan `--file` bersifat saling eksklusif. Abaikan `--node` untuk mesin lokal. Keluaran JSON mencatat sumber dan node; hasil kosong tidak membuktikan bahwa tidak ada permintaan yang terjadi.

### `omnitron monit` {#omnitron-monit}

Dasbor terminal interaktif yang menampilkan status per-proses secara langsung, CPU, memori RSS, dan jumlah restart. Tekan `q` untuk keluar; menolak `--json`.

### `omnitron health [app]` {#omnitron-health-app}

Laporan kesehatan daemon dan aplikasi komposit dari indikator `titan-health`. Abaikan `[app]` untuk ringkasan daemon lengkap; mendukung `--json` dan keluar dengan status bukan nol ketika status keseluruhan terdegradasi atau tidak sehat.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Snapshot CPU saat ini, memori, latensi, penghitung RPC, dan konfirmasi penyimpanan metrik (`storage.status`). Mendukung `--json`.

| Opsi | Efek |
| --- | --- |
| `--local-postgres-waits` | Memeriksa wait agregat, penghitung tabel, `databaseBytes` seluruh basis data, ukuran relasi (`metrics_samples`, `logs`, `sync_ingested`), serta ukuran/pemindaian indeks `metrics_samples` menggunakan profil PostgreSQL control-plane lokal |

### `omnitron telemetry reset` {#telemetry-reset}

Administrator dapat mereset metrik dan log operasional secara terpisah di CLI atau Console.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Administrator dapat mempratinjau ukuran riwayat yang dipilih dengan `--dry-run` (bawaan). `--scope` menerima `metrics`, `logs`, atau `both`. `--review` dan `--receipt` memerlukan UUID v4 huruf kecil dan tidak dapat digabungkan satu sama lain atau dengan `--dry-run`; flag `--scope`, `--review`, atau `--receipt` duplikat dan argumen posisional berlebih ditolak. Reset akan menghapus riwayat tersebut secara permanen untuk semua aplikasi di basis data PostgreSQL controller (`public.metrics_samples` dan/atau `public.logs`), termasuk salinan yang tersinkronisasi. Catatan audit, tanda terima sinkronisasi, file log, cadangan, dan basis data jarak jauh tetap utuh. Entri yang diantrekan atau entri baru dapat muncul setelah reset.

Konfirmasi sekali dengan `--review <uuid>` di sesi dan cakupan yang sama dalam waktu dua menit. Kegagalan validasi pra-mulai melaporkan `outcome: "not-started"`. Jika respons konfirmasi hilang, CLI keluar dengan status `1` dan mengembalikan `{ scope, outcome: "unknown", receiptCommand }`; periksa `--receipt <uuid>` dengan cakupan yang sama alih-alih mengulangi reset.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Memeriksa kesehatan yang dilaporkan aplikasi, kesiapan yang dideklarasikan, dan ketersediaan HTTP/TCP. Proses yang hidup atau HTTP 200 tidak dapat menimpa pemeriksaan aplikasi yang gagal. Tanpa nama aplikasi, pemeriksaan mencakup setiap aplikasi lokal dan infrastruktur stack yang dideklarasikan.

Gunakan `omnitron --json health-check [app]` untuk laporan terstruktur yang sama. Baik mode manusia maupun JSON keluar dengan status 1 ketika ada pemeriksaan yang terdegradasi atau tidak sehat; keluaran JSON mempertahankan setiap pemeriksaan individual beserta alasannya.

### `omnitron discover` {#omnitron-discover}

Memindai kontainer Docker lokal dan host SSH terdaftar melalui `OmnitronDiscovery.scanAll` untuk memunculkan proses dan kontainer terkelola Omnitron yang belum dilacak di registri. Berguna saat mengadopsi armada yang sudah ada.

## Penskalaan {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Mengubah ukuran satu pool proses yang dideklarasikan dalam aplikasi bootstrap yang sedang berjalan. Nama proses wajib diisi; aplikasi klasik dan proses singleton tidak dapat diubah ukurannya. Jumlahnya harus berupa bilangan bulat aman positif. Pool tetap menerima 1 hingga `maxInstances` yang dikonfigurasi (ukuran yang dideklarasikan ketika tidak ada maksimum yang dikonfigurasi). Pool otomatis mempertahankan ukuran awal yang dideklarasikan sebagai minimum dan menggunakan maksimum yang dikonfigurasi, atau empat kali ukuran awalnya jika dihilangkan.

Ini mengubah keanggotaan runtime hingga restart. Ini tidak menulis ulang konfigurasi aplikasi; restart mengembalikan ukuran yang dideklarasikan, dan penskalaan otomatis tetap aktif. Hasilnya melaporkan jumlah teramati dari pool yang dipilih. Untuk agen, `omnitron --json scale <app> <count> --process <name>` mengembalikan permintaan, observasi, dan `lifetime: "until-restart"`. Jika permintaan yang dikirim mengalami timeout atau hasilnya tidak diketahui, periksa pool tersebut sebelum mencoba ulang.

Owner harus mengiklankan `processPoolResize@1`. Owner yang lebih lama menolak permintaan tanpa mengubah aplikasi. Memperbarui backend saja tidak menambahkan kapabilitas ini ke owner yang sedang berjalan.

## Diagnostik {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Satu kali pemindaian atas seluruh instalasi, melaporkan masalah beserta bukti yang
mengidentifikasinya dan perintah yang memperbaikinya.

Perintah ini membaca database secara langsung alih-alih melalui daemon,
karena daemon yang skemanya hilang masih dapat menjawab RPC
dengan baik.

**Apa yang diperiksa.** Setiap `id` temuan diawali dengan area
asalnya, sehingga tabel ini sama dengan daftar yang digunakan oleh output:

| Area | Hal yang diperiksa |
| ---- | ------------------ |
| `daemon` | Apakah daemon merespons, seberapa cepat, apakah baru saja dimulai ulang, apakah sedang mengagregasi metrik |
| `app` | Aplikasi terkelola dan subprosesnya, serta port yang diklaim dibandingkan dengan port tempat aplikasi merespons |
| `disk` | Ruang kosong pada filesystem instans serta kesehatan Linux RAID atau NVMe. [Periksa peringatan penyimpanan](./diagnostics.md#host-storage-health). |
| `infra` | Kontainer infrastruktur, kesegaran probe native-nya (`infra.health-probe`), margin kapasitas penyimpanan/MinIO (`infra.minio-capacity`, `infra.storage-reserve`, `infra.volume-capacity`, `infra.volume-comparison`), port yang dipublikasikan, dan kontainer yang terlepas dari stack |
| `db` | Keterjangkauan, tabel yang dibutuhkan daemon, migrasi yang tertunda, serta ukuran/bloat tabel pada `public.logs` dan `public.metrics_samples` (termasuk usia baris tertua dan panduan untuk mempratinjau `omnitron telemetry reset --scope <metrics\|logs> --dry-run`) |
| `build` | Source yang lebih baru daripada output build-nya, source yang belum pernah di-build, dan daemon yang lebih lama daripada build yang sedang dijalankannya |
| `webapp` | Apakah console sedang disajikan dan apakah proxy-nya menjangkau daemon |
| `logs` | Satu pesan yang mendominasi error hari ini; pengulangan yang mendominasi sementara tidak ada satu pesan pun yang melakukannya; baris yang disimpan dua kali; operasi yang dicoba ulang tanpa batas |
| `alerts` | Aturan peringatan yang aktif tetapi ekspresinya tidak akan pernah terpicu |
| `metrics` | Apakah pembacaan CPU atau memori ada yang masuk sama sekali |
| `project` | Konfigurasi setiap proyek terdaftar, dibaca dari file alih-alih dari daemon |
| `auth` | Metode RPC mana yang merespons tanpa kredensial, dan apakah daemon dapat dijangkau dari luar host ini |
| `doctor` | Pemeriksaan yang gagal karena masalahnya sendiri, sehingga celah pemeriksaan tidak pernah tersembunyi |

| Opsi | Efek |
| ---- | ---- |
| `--json` | Output yang dapat dibaca mesin (lihat di bawah) |
| `--volumes-only` | Periksa volume yang ter-mount sesuai permintaan (dikelompokkan berdasarkan fingerprint socket, perangkat, dan ID filesystem, mendeteksi `capacityVaries`) |
| `--compare-volumes <file>` | Bandingkan observasi volume yang ter-mount saat ini dengan snapshot JSON `--volumes-only` yang tersimpan |

Kode keluar adalah `1` apabila ada temuan dengan tingkat keparahan `error`, sehingga
dapat berfungsi sebagai gerbang CI.

**Arti "tidak ada masalah yang ditemukan".** Pemeriksaan yang tidak dapat dijalankan
dilaporkan secara terpisah dari pemeriksaan yang berhasil dijalankan dan tidak menemukan apa pun:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Database yang tidak dapat dijangkau ikut menggagalkan lima pemeriksaan dan
daemon yang tidak merespons ikut menggagalkan tujuh pemeriksaan. Tanpa bagian tersebut,
celah pemeriksaan yang tersembunyi dan hasil yang bersih akan tercetak identik, dan keduanya mengarahkan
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
`project.config-unloadable`, dan sebagainya. Entri `skipped` menyebutkan
id yang seharusnya dilaporkan oleh pemeriksaannya, atau `prefix.*` jika satu pemeriksaan
melaporkan beberapa temuan.

`project.config-unloadable` penting untuk diketahui sebelum Anda
membutuhkannya: daemon menolak untuk berjalan dengan konfigurasi yang tidak dapat dimuatnya,
alih-alih berjalan tanpa aplikasi apa pun, sehingga temuan ini sama dengan apa yang akan disampaikan oleh
`omnitron up` yang gagal di direktori proyek tersebut. Pemeriksaan ini
membaca file secara langsung alih-alih bertanya kepada daemon, karena
daemon yang menyimpan konfigurasi yang dimuatnya beberapa jam lalu tidak dapat memberi tahu Anda
bahwa file tersebut telah diedit sejak saat itu.

### `omnitron storage roots` {#omnitron-storage-roots}

Pratinjau atau simpan identitas filesystem lokal instans (`device` + `inode`) untuk
reservasi batch penyimpanan controller opsional (dapat di-seed melalui
`OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT`, dan
`OMNITRON_STORAGE_SCRATCH_ROOT`):

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

Tambahkan `--native` untuk menargetkan host lokal native secara langsung. Pada master
daemon terkelola dengan root virtual yang dikonfigurasi, root ini juga mengaktifkan
[perlindungan cadangan metrik controller](./observability.md#virtual-host-reserve-protection).
Lihat [Root penyimpanan dan reservasi batch](./infrastructure.md#storage-roots-and-batch-reservations).

### `omnitron inspect <app>` {#omnitron-inspect-app}

Diagnostik mendalam untuk sebuah aplikasi — layanan yang diekspos, rincian
memori, dan permintaan yang tertunda.

| Opsi | Efek |
| ---- | ---- |
| `--graph` | Render grafik dependensi DI langsung alih-alih memori/layanan |
| `--format <mermaid|dot|json>` | Format grafik (default `mermaid`) |
| `--focus <token>` | Batasi grafik ke satu token + closure-nya |
| `--direction <ancestors|descendants|both>` | Arah closure (default `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Panggil metode RPC pada aplikasi terkelola:

```bash
omnitron exec api users findById u_42
```

Argumen di-parse sebagai JSON apabila terlihat seperti JSON, atau sebagai
string jika tidak.

### `omnitron env <app>` {#omnitron-env-app}

Tampilkan variabel lingkungan yang telah di-resolve untuk sebuah aplikasi (setelah menggabungkan override proyek,
stack, dan per aplikasi) dengan nilai secret disensor secara default. Mendukung
`--json`.

| Opsi | Efek |
| --- | --- |
| `--reveal` | Tampilkan nilai secret dalam teks jelas (khusus `admin`; memanggil `OmnitronDaemon.revealEnv` dan mencatat entri di jejak audit) |

## Daemon jarak jauh {#remote-daemons}

Gunakan [pemeriksaan peran dan proses](#check-a-running-node) yang sama untuk node lokal dan jarak jauh.

| Perintah | Efek |
| -------- | ---- |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Daftarkan remote (port default `9700`) |
| `omnitron remote remove <alias>` | Batalkan pendaftaran |
| `omnitron remote list` | Cantumkan daftar remote yang terdaftar |
| `omnitron remote status <alias\|uuid> [--health]` | Periksa peran yang berjalan, observasi pemilik, dan proses aplikasi berdasarkan alias atau UUID node terdaftar yang persis sama (berikan `--health` untuk menyertakan kesehatan daemon/aplikasi saat ini dengan kode kegagalan terbatas) |

## Operasi fleet {#fleet-operations}

Agregasikan di seluruh remote (dan daemon lokal).

| Perintah | Efek |
| -------- | ---- |
| `omnitron fleet status` | Status di seluruh fleet |
| `omnitron fleet health` | Kesehatan di seluruh fleet |
| `omnitron fleet metrics` | Metrik teragregasi di seluruh fleet |
| `omnitron fleet list` | Cantumkan daftar anggota fleet beserta kesegaran heartbeat dan revisi placement-hold yang aktif |
| `omnitron fleet drain <member-id> [--apply]` | Pratinjau (default) atau pasang placement hold endpoint persis; proses yang berjalan tetap hidup |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | Pratinjau atau bersihkan placement hold apabila anggota memiliki heartbeat yang segar (`<= 30s`) dan revisi yang cocok |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | Pratinjau atau bersihkan placement hold pada anggota yang offline dan tandai sebagai offline (`admin`) |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | Verifikasi pool aset statis lokal yang sebelumnya dipublikasikan terhadap byte permintaan dan tanda terima yang disematkan |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | Amati transisi sistem Linux langsung tanpa menghentikan beban kerja |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | Jalankan atau periksa transisi sistem Linux (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `status`) |

Untuk sistem Linux terdaftar, ikuti [pengiriman dan transisi](./cluster.md#linux-system-delivery).
Untuk aset aplikasi, lihat [staging dan publikasi gateway](./releases.md#prepare-gateway).

## Cluster (pemilihan pemimpin) {#cluster-leader-election}

| Perintah | Efek |
| -------- | ---- |
| `omnitron cluster status` | Otoritas terkonfirmasi, alasan, kesegaran lease, epoch, dan operasi berpagar penerima. Mendukung `--json` |
| `omnitron cluster step-down` | Lepaskan lease saat ini sebagai administrator |

Operasi cluster memerlukan `cluster.enabled: true` di dalam
konfigurasi daemon.

## Secret (terenkripsi saat disimpan) {#secrets-encrypted-at-rest}

| Perintah | Efek |
| -------- | ---- |
| `omnitron secret set <key>` | Simpan secret menggunakan input terminal tersembunyi atau stdin |
| `omnitron secret set <key> --stdin` | Input stdin eksplisit untuk otomatisasi |
| `omnitron secret get <key>` | Baca secret yang telah didekripsi |
| `omnitron secret list` | Cantumkan semua kunci (nilai disembunyikan) |
| `omnitron secret delete <key>` | Hapus sebuah secret |
| `omnitron secret sync-probe-netrc <name> --key <key>` | Wujudkan atau rotasi `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` di dalam `0700`) secara atomik dari satu secret JSON vault `{ "user", "password" }` untuk [pemeriksaan kesehatan JSON-RPC terbatas](./infrastructure.md#bounded-jsonrpc-probes) |

`secret sync-probe-netrc` terhubung ke controller lokal aktif yang dipilih,
melakukan satu pembacaan vault, memvalidasi `<name>` (`^[a-z0-9][a-z0-9_-]{0,62}$`) serta
token kredensial ASCII yang dapat dicetak (menolak `"`, `#`, `\`, dan `:` di dalam `user`),
menserialisasi penulis bersamaan melalui direktori staging `.{name}.pending` bermode `0700`,
melakukan `fsync` pada file dan direktori induk, lalu mengganti nama `health.netrc`
ke tempatnya secara atomik. Perintah ini menolak symlink, hardlink, file tak terkelola, mode/UID yang salah, atau
ukuran > 4096 byte; penulis yang terganggu akan meninggalkan `.{name}.pending` yang memblokir
sinkronisasi baru hingga operator memverifikasi proses keluar dan membersihkan staging. Mount direktori
induk secara read-only ke dalam kontainer alih-alih melakukan bind pada file secara langsung.

Daemon menyimpan amplop terenkripsi di penyimpanan state SQLite miliknya;
`~/.omnitron/secrets.enc` yang sebelumnya merupakan sumber migrasi warisan. Daemon yang sedang berjalan memegang
kepemilikan penulisan ke vault. Penulisan RPC yang ditolak tidak pernah beralih kembali untuk mengubah file-nya.

Hilangkan nilainya untuk memasukkannya tanpa gema di terminal, atau masukkan dari sumber yang aman
melalui stdin. Input dibatasi hingga 64 KiB; satu LF atau CRLF di akhir akan dihapus.
Input kosong dan sumber posisional/`--stdin` yang bertentangan akan ditolak. Nilai
posisional tetap kompatibel, tetapi memunculkan peringatan karena riwayat shell dan argumen
proses dapat mengeksposnya. `secret get` sengaja mencetak nilainya; gunakan
hanya apabila output tersebut memang diinginkan.

Simpan referensi di dalam konfigurasi proyek, misalnya
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Referensi membatasi
aplikasi mana yang menerima nilai tersebut. Jangan menempatkan kredensial di file source,
bundel frontend, atau argumen perintah. Enkripsi saat disimpan tidak menghilangkan
kebutuhan untuk melindungi frasa sandi vault, cadangan state, dan akun host.

Deployment jarak jauh mengirimkan konfigurasi yang telah di-resolve dan lingkungan migrasi melalui
saluran SSH stdin milik Xec, alih-alih menyematkan kredensial dalam argumen perintah.
Lease deployment yang ada tetap memagari operasi tersebut. Konfigurasi node
diwujudkan dalam file privat (0600) sehingga aplikasi dapat memulai ulang secara independen
dari controller; administrator host tersebut dapat membacanya. Output migrasi
menggunakan penyensor diagnostik umum, namun aplikasi tetap harus menghindari pencetakan
nilai secret itu sendiri. Migrasi yang gagal atau terganggu tidak dicoba ulang secara
otomatis: periksa ledger-nya sebelum memutuskan apakah akan menjalankannya lagi.

## Deployment {#deployment}

### Deployment proyek — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` menjalankan pipeline deployment satu langkah yang
terdaftar (diperiksa terhadap `OMNITRON_DEPLOYMENT_TARGET` — lihat
[Verifikasi tanda terima deployment](./releases.md#deployment-target)) atau
penggantian rilis immutable bawaan yang telah ditinjau:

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

Anda juga dapat men-deploy atau melakukan rollback rilis yang telah dibangun
secara langsung melalui `omnitron stack start <project> <stack> --release <id>`.
Kembali ke rilis sebelumnya menggunakan alur kerja tinjauan yang sama dengan
ID sebelumnya. Untuk stack lokal, lihat [Sematkan stack lokal](./releases.md#pin-a-local-stack).

`omnitron deploy app` dan `omnitron rollback` dipertahankan sebagai penolakan:
keduanya keluar dengan kode nonzero tanpa mengubah aplikasi karena jalur
per-aplikasi sebelumnya tidak dapat memasang versi yang diminta maupun
memulihkan artefak sebelumnya. Mutasi RPC yang sesuai juga menolak sebelum
perubahan basis data atau proses dilakukan.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Membangun artefak aplikasi tanpa mengirim atau menjalankannya. Untuk membangun
rilis dengan commit sumber, manifes, dan gerbang validasi, gunakan
`omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Menampilkan alamat onion layanan tersembunyi Tor untuk setiap kontainer Tor
di mesin ini, atau mempersempit ke satu `[project]` dan `[stack]` tertentu.
Mendukung flag global `--json`.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Infrastruktur {#infrastructure}

Mengelola kontainer infrastruktur (Postgres / Redis / MinIO /
kustom) yang disediakan berdasarkan `omnitronConfig.infrastructure` tiap aplikasi.

| Perintah | Efek |
| -------- | ---- |
| `omnitron infra up` | Menyediakan dan menjalankan semua layanan infrastruktur |
| `omnitron infra down` | Menghapus kontainer yang dimiliki oleh konfigurasi mandiri saat ini dan mempertahankan volumenya. Opsi lama `--volumes` ditolak. |
| `omnitron infra status [--stack <project>/<stack>]` (alias `infra ps`) | Memeriksa host ini, atau me-resolve stack terdaftar dan menampilkan kontainer lokalnya atau observasi per-node jarak jauh. [Membaca inventaris](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Melihat log untuk satu atau semua layanan infrastruktur |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Membuka shell PostgreSQL milik stack lokal atau menjalankan SQL satu kali. Perintah mengembalikan status keluar klien. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Membuka shell Redis milik stack lokal atau mengeksekusi perintah Redis pada basis data yang dipilih. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Dengan `--stack`, meninjau (`--dry-run`), mengeksekusi (`--review` + `--request-id` setelah menghentikan aplikasi dengan `--keep-infrastructure`), atau memeriksa (`--status`) migrasi melalui pemilik stack terdaftar (`OmnitronProject`); tambahkan `--release <id> --ledger <file>` untuk migrasi rilis lokal yang telah disiapkan dengan ledger per program. Tanpa `--stack` pada ekosistem mandiri, menjalankan skrip workspace `pnpm run migrate` sesuai urutan dependensi. Lihat [Migrasi basis data](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Membuat ulang kontainer yang dimiliki menggunakan volume yang sudah ada. |

Mutasi infrastruktur langsung memerlukan instalasi mandiri. Untuk proyek yang
mendeklarasikan stack bernama, gunakan siklus hidup proyek dan stack untuk
menyediakan atau menghapus kontainer. Node yang terdaftar memerlukan penerimaan
melalui protokol siklus hidup klaster. Operasi kontainer langsung memverifikasi
kepemilikan dan menggunakan ID Docker yang teramati sebelum penghapusan.

## Pipeline (Otomasi Xec) {#pipelines-xec-automation}

| Perintah | Efek |
| -------- | ---- |
| `omnitron pipeline check <file>` | Memvalidasi definisi JSON dan graf dependensinya secara luring |
| `omnitron pipeline list` | Menampilkan daftar semua pipeline |
| `omnitron pipeline show <id>` | Memeriksa satu definisi dan revisinya saat ini |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Membuat definisi JSON, atau mengganti revisinya yang telah ditinjau tanpa menimpa suntingan bersamaan |
| `omnitron pipeline run <id> --prepare [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Menyimpan permintaan yang telah ditinjau dan stabil tanpa mengeksekusinya |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Mengklaim dan memulai permintaan yang telah disiapkan satu kali |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Melanjutkan checkpoint yang telah ditinjau tanpa mengulang pekerjaan yang telah selesai |
| `omnitron pipeline reconcile <runId>` | Memeriksa tanda terima peluncuran jarak jauh tanpa mengirimkan pekerjaan baru |
| `omnitron pipeline run <id> [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Membaca revisi saat ini dan mengirimkannya untuk dieksekusi |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Memeriksa langkah, percobaan, status, output yang disimpan, dan verifikasi tanda terima shell opsional |
| `omnitron pipeline cancel <runId>` | Meminta pembatalan dan menunggu eksekusi yang dimiliki selesai |

Semua metode RPC pipeline memerlukan peran `admin`. Parameter adalah data, bukan
substitusi sumber. Eksekusi yang gagal, dibatalkan, dan terputus menghasilkan
kode keluar nonzero pada perintah status. Lihat [Otomasi Xec](./automation.md)
untuk definisi, batas, dan perilaku pemulihan.

## Pencadangan {#backups}

| Perintah | Efek |
| -------- | ---- |
| `omnitron backup create [database]` | Mencadangkan satu basis data, atau seluruh basis data stack yang diprovisikan secara lokal jika tanpa argumen |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Mengambil isi objek saat ini dari satu bucket |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Mengambil identitas onion dari satu stack |
| `omnitron backup full` | Menelusuri basis data stack, bucket MinIO yang dideklarasikan, kunci Tor, dan status daemon pada host ini |
| `omnitron backup list` | Menampilkan daftar cadangan beserta ID, stack, target, dan bucket-nya |
| `omnitron backup restore <id>` | Memulihkan ke asal yang tercatat |
| `omnitron backup schedule <target> <cron>` | Menjadwalkan satu basis data, `all` basis data, atau satu siklus `full` |
| `omnitron backup schedules` | Menampilkan jadwal yang dikonfigurasi, hasil terakhirnya, dan eksekusi berikutnya |
| `omnitron backup unschedule <target>` | Menghapus jadwal |

Untuk mengecualikan satu basis data lokal dari siklus `all` atau `full` yang berulang,
konfigurasikan [pengecualian basis data terjadwal](./configuration.md#scheduled-database-exclusions)
pada daemon yang memiliki jadwalnya. `omnitron backup schedules` mengidentifikasi
basis data yang hanya tersedia untuk pencadangan manual. Keluaran JSON-nya menyertakan
`scheduledDatabaseExclusions` yang dimuat dan `excludedDatabases` untuk setiap siklus.
Perintah manual `omnitron backup create catalog/dev/cache` tetap mencadangkan basis data yang dipilih.

Gunakan proyek dan stack secara eksplisit untuk pencadangan sumber daya. Infrastruktur yang
dipertahankan saat penulis aplikasi dihentikan tetap dapat dituju. Daemon memverifikasi
kepemilikan kontainer dan menggunakan ID-nya yang bersifat immutable. Indeks arsip mencatat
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

Siklus `full` melaporkan setiap target secara independen, termasuk inventaris bucket
yang tidak dideklarasikan dan kegagalan. Siklus ini mencakup sumber daya terprovisi pada daemon penerima;
ia tidak otomatis menghubungi daemon jarak jauh. Inventaris bucket MinIO berasal
dari `buckets` yang dideklarasikan oleh stack. Pengambilan artefak secara eksplisit dapat menyebutkan
bucket lain pada layanan terprovisi yang sama.

Isi objek dialirkan melalui pipeline pencadangan bersama dengan konkurensi terbatas.
Setiap operasi memiliki direktori kredensial privat; kredensial tidak muncul dalam
argumen perintah host. Snapshot hanya dipublikasikan setelah transfer dan validasi
arsip selesai. Perubahan inventaris selama penyalinan, nama objek yang tidak didukung, dan nama
yang bertabrakan pada sistem berkas portabel menyebabkan kegagalan eksplisit.

Arsip objek ini menyimpan byte saat ini, bukan riwayat versi S3, kebijakan,
metadata objek, atau tag. Siklus penuh bukanlah snapshot atomik lintas layanan.
Hentikan sementara operasi tulis (quiesce writers) bila konsistensi aplikasi diperlukan. Pemulihan menimpa
kunci yang diarsipkan, membiarkan kunci lainnya tetap utuh, dan memerlukan bucket yang sudah ada. Jika pemulihan
terganggu, rekonsiliasi tujuan sebelum melanjutkan operasi tulis.

Dump basis data menggunakan berkas staging privat dan satu tenggat waktu untuk proses lokal,
kompresi, penulisan berkas, dan publikasi. Anggaran waktu transfer basis data default adalah
30 menit per dump atau pemulihan. Konfigurasikan pada setiap daemon, seperti dijelaskan dalam
[kebijakan pencadangan basis data](./configuration.md#database-backup-policy). Tujuan
dibuat secara eksklusif; berkas yang sudah ada tidak pernah ditimpa. Isi berkas dan
direktori induknya disinkronkan sebelum publikasi yang berhasil diakui. Jika publikasi
atau pengindeksan tidak dapat dikonfirmasi, berkas tujuan yang lengkap tetap dipertahankan dan galat
menyebutkan berkas serta ketidakpastian tersebut. Periksa jalur tersebut dan indeks cadangan sebelum
mengulangi operasi.

Catatan `.meta.json` historis hanya dihapus setelah indeks SQLite secara tahan lama
mengonfirmasi identitas dan metadata yang sama. Galat basis data, catatan yang berkonflik, atau
kegagalan penghapusan berkas akan mempertahankan sumbernya untuk percobaan ulang nanti. Hal ini melindungi indeks;
bukan memverifikasi bahwa suatu arsip dapat memulihkan data aplikasinya.

Permintaan yang gagal, pengambilan sebagian, dan siklus pengambilan yang kosong mengembalikan status keluar CLI
bukan nol. Mutasi pemulihan dan jadwal memerlukan konfirmasi positif.
Perintah baca membedakan data diagnostik yang hilang dari indeks kosong dan tetap
menampilkan stack yang belum tercakup ketika tidak ada cadangan atau jadwal. Siklus
terjadwal yang sebelumnya gagal tetap menjadi peringatan dalam kueri status yang selain itu berhasil.

`omnitron backup schedules` melaporkan anggaran waktu transfer basis data yang berlaku dan
`databaseFreshness` (`source: 'postgres-index'`, yang mengelompokkan basis data PostgreSQL lokal
yang terinventarisasi ke dalam `withinSchedule`, `overdue`, `missing`, `unscheduled`,
`excluded`, `unconfirmed`, ditambah `unreachableStacks` dan `inventoryIncomplete`,
yang juga disertakan dalam `omnitron backup list`) di samping
jadwal dan hasil terakhirnya; `--json` mengembalikan data diagnostik yang sama.
Anggaran waktu yang habis merupakan operasi yang gagal, bukan pencadangan sebagian yang berhasil.
Pemulihan PostgreSQL mengabaikan berkas startup `psql` pribadi dan berhenti pada galat SQL
pertama. Baik galat SQL maupun timeout tidak me-rollback pernyataan yang sudah diterapkan ke
target: pemulihan bukanlah satu transaksi tunggal. Biarkan penulis tetap dihentikan dan
periksa tujuan sebelum memutuskan apakah akan memulihkan lagi atau memulihkan dengan
cara lain.

Keluarnya klien Docker lokal tidak membuktikan bahwa perintah di dalam kontainernya telah
berhenti. Pipeline melaporkan pembersihan yang belum terselesaikan alih-alih mengklaim penghentian.
Anggaran waktu basis data berlaku untuk setiap dump atau pemulihan PostgreSQL pada daemon ini;
transfer S3 dan arsip Tor memiliki batas terpisah. Penimpaan per basis data dan
penghentian exec dalam kontainer yang terverifikasi belum diimplementasikan.

### Memeriksa dan merekonsiliasi satu operasi {#backup-operation-recovery}

**Tersedia sejak Omnitron 0.4.13.** Perintah-perintah ini mengekspos kontrak operasi
`OmnitronBackups` yang sudah ada. Perintah ini menggunakan receipt yang sama dengan controller;
tidak ada registri pekerjaan CLI yang terpisah.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` mencantumkan percobaan pencadangan dan pemulihan yang belum selesai. Dengan UUID lengkap, perintah ini
membaca percobaan tersebut, termasuk riwayat terminalnya. Inspeksi bersifat baca-saja.
Pembatalan dan rekonsiliasi memerlukan administrator serta revisi persis
yang telah diperiksa. Revisi yang usang gagal tanpa mengambil revisi yang lebih baru dan
mengulangi tindakan.

`reconcile` mengamati eksekusi yang sama; ia tidak pernah mengulangi dump atau pemulihan.
`cancel` meminta pemilik untuk menghentikan percobaan tersebut dan menunggu konfirmasinya dalam batas waktu tertentu.
Rekonsiliasi yang berhasil dapat mengembalikan status cadangan **failed**: artinya eksekusinya yang berhenti
telah dikonfirmasi, bukan berarti arsip berhasil dibuat. Hasil yang belum selesai atau tidak diketahui
mengembalikan kode keluar bukan nol dan `BACKUP_OUTCOME_UNCONFIRMED`, beserta receipt
lengkap di dalam galat JSON. Percobaan yang belum ditinjau tetap mempertahankan klaim sumber dayanya. Kedua perintah tidak mempromosikan
arsip yang tidak lengkap ataupun membuat ID kontainer fiktif ketika pembuatannya tidak diakui.

Pada backend yang dibangun dengan `982499fb`, transfer basis data yang melewati batas waktu membawa
kode `BACKUP_DEADLINE_EXCEEDED`. Baca `state`-nya sebelum bertindak. Receipt `failed`
mengonfirmasi bahwa eksekusi telah berakhir. Receipt `unknown` berarti tenggat waktu
telah terlewati dan eksekusi masih memerlukan rekonsiliasi. UUID operasi menautkan
receipt ke diagnostik daemon beserta fase transfer dan jumlah byte
arsip. Pada build yang lebih lama, cari siklus terjadwal atau galat daemon yang cocok
ketika receipt hanya melaporkan `BACKUP_FAILED`.

### Meninjau cadangan yang tidak diketahui {#backup-unknown-review}

**Tersedia sejak Omnitron 0.4.13.** Ketika rekonsiliasi eksekutor tidak dapat memastikan
hasil dari pencadangan basis data, administrator dapat menggunakan `omnitron backup acknowledge`
untuk mengizinkan pencadangan baru tanpa mengklaim bahwa yang lama berhasil, gagal, atau berhenti:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Perintah ini mencatat aktor yang terautentikasi, alasan, stempel waktu, dan revisi yang ditinjau
ke dalam receipt asli. Statusnya tetap `unknown`; tidak ada
bukti penyelesaian atau arsip yang tersertifikasi. Arsip yang ada dan berkas staging yang belum terselesaikan
tetap utuh. ID operasi lama tidak dapat dijalankan lagi. ID cadangan **baru** dapat
mengklaim basis data tersebut, sementara pemulihan dan efek lain pada sumber daya tersebut tetap diblokir
hingga rekonsiliasi native mengonfirmasi eksekusi lama telah berhenti atau tidak ada.
Controller menolak peninjauan selama ia masih memiliki percobaan tersebut atau sedang menyiapkan
serah terima runtime. `backup operations` terus menampilkan percobaan tidak diketahui yang telah ditinjau.

Status keluar nol hanya mengonfirmasi bahwa peninjauan telah disimpan. Setelah respons yang
terganggu, periksa receipt asli alih-alih mengulangi keputusan dengan
revisi yang lebih baru. Pembatalan dan rekonsiliasi tetap mempertahankan pemeriksaan hasilnya masing-masing.

Untuk controller yang dibuat sebelum RPC ini ada, `--offline` menggunakan jurnal operasi yang sama.
Opsi ini mengharuskan semua layanan terkelola dihentikan melalui siklus hidup normal,
penghentian bersih pemilik yang tercatat dan bukti proses native, serta runtime terpilih
yang mendukung peninjauan cadangan. Perintah ini **tidak** menghentikan layanan itu sendiri. Siapkan
jendela pemeliharaan dan rollback sebelum menggunakan jalur ini; perintah online normal
tidak memerlukan penghentian pada controller yang mendukungnya.

Setelah peninjauan dicatat, pemilihan runtime, penggantian backend, dan pemulihan
menolak controller yang tidak dapat mempertahankan riwayatnya dan pembatasan pemulihan tersebut.
Rollback harus mempertahankan backend yang kompatibel, meskipun rilis aplikasi atau
pemilik eksekusi kembali ke versi sebelumnya. Ini adalah keputusan penerimaan,
bukan perbaikan atas receipt eksekusi yang hilang.

Jadwal tetap bertahan setelah daemon dimulai ulang; jadwal tidak berjalan saat daemon mati.
Pengambilan aktif, pemulihan, dan retensi terjadwal memblokir serah terima backend. Tahap persiapan
menjeda penerimaan jadwal baru, dan serah terima yang dibatalkan mengaktifkan kembali jadwal yang tersimpan.

Omnitron 0.4.9 juga memagari operasi `OmnitronBackups.deleteBackup`
eksplisit. Penghapusan arsip bersifat asinkron, sehingga penghapusan berkas berukuran besar tidak menghentikan
RPC atau heartbeat. Pemulihan dan penghapusan pada satu arsip diserialkan; arsip yang independen
tetap independen. Penghapusan diakui hanya setelah berkas-berkasnya dan
entri indeksnya dihapus. Jika gagal, periksa ID yang dilaporkan sebelum mencoba ulang:
berkas mungkin sudah tidak ada sementara indeks mempertahankan pembersihan yang belum selesai.
Perintah daftar tidak pernah menyelesaikan penghapusan tersebut secara implisit.

## Kubernetes {#kubernetes}

| Perintah | Efek |
| -------- | ---- |
| `omnitron k8s pods [namespace]` | Menampilkan daftar pod Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Mengubah skala deployment |

## Node (mesin infrastruktur) {#nodes-infrastructure-machines}

Daftarkan mesin fisik / virtual untuk operasi armada dan
deployment jarak jauh. Berbeda dari `remote daemons` — node adalah target SSH
yang dapat menjalankan daemon ataupun tidak.

| Perintah | Efek |
| ------- | ------ |
| `omnitron node list` (alias `ls`) | Node terdaftar dan konektivitas terakhir yang diamati. `--json` mengembalikan ID lengkap di `data.nodes`. |
| `omnitron node add ...` | Daftarkan node (lihat flag di bawah) |
| `omnitron node update <id> ...` | Perbarui node |
| `omnitron node remove <id>` (alias `rm`) | Hapus node |
| `omnitron node check [id]` | Pemeriksaan konektivitas (semua node jika tidak disebutkan) |
| `omnitron node ssh-keys` | Daftar kunci SSH yang tersedia dari `~/.ssh/` |
| `omnitron node reconcile <node>` | Periksa metrik historis yang belum terverifikasi; khusus administrator |
| `omnitron node alert-drill <node> [--reconnect]` | Antrekan dan verifikasi [insiden pengujian bertanda](./observability.md#alert-drill) dari satu worker yang terdaftar. Memerlukan administrator. |

Gunakan `omnitron --json node list` untuk otomatisasi armada. Setiap node mencakup ID lengkap, endpoint, runtime, tag, dan status terbarunya. Status bernilai null berarti controller belum memiliki pengamatan apa pun. Perintah yang sama bekerja terhadap controller versi lebih lama.

Perkakas browser dan CLI yang menginterpretasikan hasil mentah node-check dapat mengimpor
`omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED`, serta tipe `OmnitronCheck` /
`OmnitronFinding` dari `@omnitron-dev/omnitron/node-check`. Perkakas tersebut mengklasifikasikan
setiap pengamatan ke dalam `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`
sehingga timeout SSH atau keluaran yang tidak valid tidak pernah salah dibaca sebagai `not-installed` maupun
`not-running`.

Untuk autentikasi kunci SSH, registri node menyimpan referensi file atau kunci privat terenkripsi. Membaca atau mengedit node akan menampilkan **Keep stored key** untuk kunci inline. Mengubah host, port, atau akun SSH milik node memerlukan pilihan kredensial secara eksplisit. Kunci inline yang sudah ada dipindahkan ke vault saat startup. Jika vault tidak tersedia, kredensial asli dipertahankan untuk pemulihan dan controller melaporkan migrasi yang tertunda.

`node reconcile` bersifat baca-saja kecuali `--restore` disertakan. Perintah ini membandingkan
sampel sumber yang tersimpan dengan PostgreSQL menggunakan stempel waktu asli, nilai, dan label
yang telah dinormalisasi. Sampel yang cocok digunakan kembali; sampel yang hilang dipulihkan melalui transaksi
penyimpanan tahan lama milik Titan. Sumber hanya menerima bukti setelah commit tersebut selesai.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` bernilai bawaan `1` dan menerima `1..2000`; satu halaman berisi paling banyak 256 entri
dan 2 MiB. Keluaran JSON mencakup jumlah hitungan, baris sumber yang belum terselesaikan, dan objek `continuation`.
Lanjutkan `after`, `through`, dan `epoch`-nya menggunakan `--after`, `--through`, dan
`--epoch`. Setelah pengakuan (acknowledgement) gagal, coba ulang kursor yang sama. Mengulangi
perbaikan yang sudah selesai tidak membuat sampel baru.

Sumber harus mendukung protokol rekonsiliasi. Node yang lebih lama tanpa
entri yang belum terverifikasi merespons sebagai no-op. Untuk node yang lebih lama dengan celah data, siapkan
pembaruan yang kompatibel atau maintenance worker yang telah ditinjau; perintah ini tidak menjalankan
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
Masukan dibatasi hingga 64 KiB. Rahasia tidak pernah menjadi argumen baris perintah.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

Pada `node update`, rahasia tersebut mengikuti metode autentikasi terdaftar milik node kecuali
`--ssh-auth` mengubahnya secara eksplisit. Dengan demikian, node yang sudah menggunakan autentikasi kunci menerima frasa sandi
kunci tanpa perlu mengulang `--ssh-auth key`.

## Webapp (UI konsol) {#webapp-console-ui}

| Perintah | Efek |
| ------- | ------ |
| `omnitron webapp build` | Bangun bundel React + Vite |
| `omnitron webapp start [-f]` | Jalankan Console dan aktifkan autostart; `-f, --force` secara eksplisit mengganti kontainer yang dimiliki instans ini |
| `omnitron webapp stop` | Hentikan Console instans ini dan nonaktifkan autostart |
| `omnitron webapp status` | Baca status kontainer dan alamat yang dipublikasikan |
| `omnitron webapp open` | Buka Console, menjalankannya sementara jika diperlukan tanpa mengubah autostart |

Omnitron 0.4.13 menyediakan satu siklus hidup Console untuk CLI dan daemon. Operasi start menggunakan
soket administrator lokal milik daemon yang melayani beserta port yang dikonfigurasi dan
kebijakan publikasinya. Status dan stop memeriksa Docker secara independen, sehingga backend
yang gagal tidak menghalangi penghentian Console-nya. Pembaruan runtime yang telah ditinjau dan sedang aktif
mencadangkan perubahan Console hingga tanda terimanya mencapai status terminal.
Operasi siklus hidup lokal ini menggunakan penguncian asli macOS/Linux.

Kelima perintah tersebut mendukung `--json` global. Keluaran build mencakup `distPath` dan
`durationMs`; keluaran subproses pembangun turut ditangkap. Start melaporkan
`running`, `healthy`, `port`, `url`, dan `autoStart` yang diamati; stop melaporkan `stopped` dan
`autoStart`. Nilai `autoStart` yang null berarti tidak ada konfigurasi daemon tersimpan untuk
diperbarui. Open menunggu peluncur browser sistem dan melaporkan `browserOpened`
serta apakah perintah tersebut menjalankan Console terlebih dahulu.

Kesalahan siklus hidup membedakan `outcome: "not-started"` (misalnya, daemon
tidak ada), `"unknown"` (operasi kontainer gagal dan mungkin telah membuat perubahan
parsial), dan `"applied"` (tindakan Console selesai, tetapi langkah berikutnya, seperti membuka browser sistem, gagal). Hasil
applied bukanlah rollback. Periksa `omnitron --json webapp status` sebelum mencoba ulang.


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
| `1`  | Kegagalan umum (daemon tidak terjangkau, kesalahan otorisasi/RPC, kesalahan konfigurasi, gerbang gagal atau pemblokir) |
| `2`  | `JSON_OUTPUT_UNSUPPORTED`, ketidakcocokan checksum `migrate verify`, `OmnitronCluster` tidak tersedia pada `cluster status`, atau bukti `stack diagnose` / `release status` tidak lengkap |
| `130` | Diinterupsi oleh `Ctrl+C` (`SIGINT`) |

Dikombinasikan dengan keluaran `--json`, ini sudah cukup untuk menggerakkan pipeline CI atau
agen mana pun.

## Kiat {#tips}

- **`omnitron --json status | jq ...`** — salurkan (pipe) ke jq untuk pemeriksaan
  berbasis skrip apa pun.
- **`omnitron logs my-app -f --grep error`** — persempit pemantauan log pada
  pola yang sering muncul.
- **`omnitron exec my-app users findById '"u_42"'`** — perhatikan
  string JSON yang dikutip untuk argumennya.
- **`omnitron status` sebelum `up`** — memeriksa apa yang sudah
  berjalan akan mencegah peluncuran ganda yang tidak disengaja.
- **`omnitron --json`** dalam alur kerja agen — jangan pernah mem-parse
  keluaran bergaya; formatnya tidak stabil.

## Rilis {#releases}

`omnitron release` membangun dan memverifikasi artefak dari commit proyek dan
runtime. Lihat [Rilis dan verifikasi](./releases.md) untuk perintah build, atestasi,
transfer penyimpanan artefak, dan retensi.

Gunakan `omnitron release status <project>` untuk melihat status stack saat ini, keterjangkauan
node, dan jumlah aplikasi di samping deployment terakhir yang tercatat.
`--json` membawa bukti yang sama. Kode keluar `2` menandakan jawaban yang tidak lengkap,
termasuk identitas rilis saat ini yang tidak dilaporkan; hal ini tidak boleh dianggap sebagai
"tidak ada yang di-deploy". `release list` dan `show` mendeskripsikan artefak controller
serta riwayat audit, bukan klaim bahwa artefak tersebut sedang berjalan saat ini.

`omnitron release status <project> --inspect-installed` menambahkan inspeksi baca-saja secara eksplisit
terhadap arsip tersimpan milik setiap stack, bootstrap, dan build framework
yang dilaporkan. Perintah ini tidak memulai ulang aplikasi atau mengubah bukti peluncurannya. SHA-256
arsip dan jumlah byte mengidentifikasi setiap rilis katalog yang cocok; modifikasi,
kecocokan yang ambigu, dan backend node yang tidak tersedia tetap terlihat. JSON menyimpan hasil
ini di `installed`, terpisah dari tanda terima peluncuran terverifikasi dan riwayat audit.
Bootstrap yang cocok merupakan pemeriksaan parsial, bukan bukti dari seluruh kode yang terpasang atau dimuat.
Operasi ini tersedia bagi viewer dan dibatasi oleh batas node, arsip, serta waktu.

## Perintah operasional tambahan {#additional-operational-commands}

| Perintah | Perilaku dan opsi penting |
| --- | --- |
| `omnitron stack account <project> <stack>` | Menjalankan alat akun proyek pada stack jarak jauh. `--username` membuat akun dan menyimpan kata sandi yang dihasilkan di vault; `--show` dan `--census` memeriksanya. `--remove` memerlukan ID akun. Proyek menyediakan model peran dan implementasi alatnya. |
| `omnitron stack maintenance <project> <stack> [action]` | Membaca kunci pemeliharaan gateway secara default. `on --minutes 15` menetapkan kunci berbatas waktu; `off` melepaskannya. |
| `omnitron remote restart <alias> <app>` | Memulai ulang aplikasi bernama tersebut pada daemon jarak jauh yang terdaftar. |
| `omnitron fleet rollout import <runtimes...>` | Menerima build Linux tersegel di bawah akun pengontrol. Impor yang identik menggunakan kembali entri katalog yang tidak dapat diubah. |
| `omnitron fleet rollout builds` | Mencantumkan commit katalog, arsitektur, versi Node, dan digest. Mendukung `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Menyimpan batch dan memulai kualifikasi. `--stage` mendistribusikan build katalog yang cocok. `--apply` mengirimkan rencana setelah setiap node lolos kualifikasi. `--wait` mengikuti kualifikasi atau aktivasi. Gunakan `--request-id <uuid>` untuk pengiriman idempoten. |
| `omnitron fleet rollout apply <id>` | Memulai pembaruan backend terkelola yang telah ditinjau sesuai urutan yang direncanakan. |
| `omnitron fleet rollout status [id]` | Membaca rencana yang disimpan dan hasil masing-masing server. Gunakan `--wait` untuk mengikutinya. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Memeriksa hasil yang tidak pasti terhadap bukti node saat ini (gunakan `--superseded-by` saat melakukan rekonsiliasi terhadap commit tersegel yang lebih baru). |
| `omnitron fleet rollout import-receiver-catalog\|import-receiver\|receiver\|delivery-import\|delivery\|delivery-recipient\|inspect-stage-fence\|recover-stage-fence` | Perintah pengiriman sistem Linux terdaftar, penerimaan receiver, dan pemulihan stage-fence pasif. Lihat [Pengiriman sistem Linux](./cluster.md#linux-system-delivery). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Mempertahankan pool aset statis yang tidak dapat diubah lintas rilis pada node jarak jauh atau secara lokal (`--local`). Lihat [Pool aset statis yang tidak dapat diubah](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Alur kerja kustodian soket Unix lokal untuk persetujuan bilateral Ed25519 + X25519 atas binding infrastruktur lama. Lihat [Binding infrastruktur yang dipertahankan](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Memeriksa CLI penyedia Agent Studio yang terpasang secara lokal dan kesiapan adaptor. |
| `omnitron studio connect [project] --account <id> --provider <name> [--planning] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Menghubungkan adaptor langganan lokal ke ruang kerja proyek atau ruang perencanaan. Lihat [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Membangun dan menginstal Omnitron pada node yang terdaftar. Mulai dengan `--dry-run`; `--keep` mengontrol versi yang dipertahankan. Pohon kerja yang kotor memerlukan `--allow-dirty`. |
| `omnitron secret generate <key>` | Menghasilkan secret vault tanpa mencetak nilainya. `--bytes` menerima 16–1024, default 32; `--encoding` menerima base64, base64url, atau hex. |
| `omnitron secret copy <from> <to>` | Menyalin nilai antar kunci vault tanpa mencetaknya. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Menghasilkan kata sandi RPC dan nilai autentikasi bitcoind yang berpasangan. Memerlukan `--user-key` dan `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Memeriksa layanan host jarak jauh tanpa mengubahnya. Pemilih opsional yang dapat diulang: `--unit`, `--path`, `--snap`, `--config`. Kunci konfigurasi kredensial ditolak. |
| `omnitron audit` | Mencantumkan perubahan control-plane, dimulai dari yang terbaru. Filter dengan `--action`, `--resource`, `--actor`, dan `--before`. Lanjutkan halaman dengan `--before-id <entry-id>`; jangan menggabungkan kedua opsi kursor tersebut. `--limit` menerima 1–500, default 50. |

Mode pembersihan akun merupakan bagian dari alat proyek: `--leftovers` melakukan sensus, `--leftovers rehearse` meninjau pratinjau penghapusan dalam transaksi yang di-roll back, dan `--leftovers apply` meminta penghapusan yang di-commit. Periksa sensus dan kebijakan proyek sebelum menerapkan pembersihan.

Tanda terima rencana fleet mengekspos `backupOperations` untuk setiap target. CLI dan Console menampilkan ID, revisi, dan sumber dayanya sebelum rencana diterapkan. Arsip yang telah selesai tetap tersedia. Upaya yang sudah selesai tidak memerlukan pembatalan; upaya aktif yang berubah atau baru memerlukan peninjauan ulang. Rollback otomatis tidak memiliki izin untuk membatalkan pencadangan yang dimulai setelah perencanaan.

## Pemulihan fleet dan ingress host {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` meminta node yang dipilih untuk memulihkan aktivasi bundel dari tanda terimanya. Gunakan tanda terima yang dihasilkan oleh operasi terkait; pemulihan bukan merupakan rilis baru atau perintah untuk men-deploy berkas sembarangan.

`omnitron infra ingress` mengelola ingress milik host secara terpisah dari stack aplikasi. Operasi berbasis manifes menggunakan `expectedGeneration` untuk pemeriksaan compare-and-swap, sehingga rencana yang usang tidak dapat menimpa status pemilik yang lebih baru:

- `omnitron --json infra ingress configure <host.json>` — pengaturan proksi host sekali pakai yang tidak dapat diubah
- `omnitron --json infra ingress status` — membaca generasi yang dikonfigurasi dan yang diamati, `ownerRevisions`, dan `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — pemeriksaan admisi baca-saja (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — staging yang tidak dapat diubah + `nginx -t` nyata (`nativeConfigValidated: true`, mengembalikan `ownerRevision`)
- `omnitron --json infra ingress apply <manifest.json>` — publikasi symlink atomik + pengakuan loopback (mendukung `preparedOwnerRevision` dan `takeover` lama awal)
- `omnitron --json infra ingress remove <manifest.json>` — menghapus satu pemilik `(project, stack, app)`
- `omnitron --json infra ingress restore <manifest.json>` — mengembalikan satu pemilik menggunakan `fromGeneration`, `expectedGeneration`, dan `expectedOwnerRevision`
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — mengembalikan serah terima origin lama sequence-1 awal sebelum tenant lain bergabung
- `omnitron --json infra ingress recover` — merekonsiliasi jurnal publikasi atau pengambilalihan yang terganggu

Lihat [Ingress publik milik host](./infrastructure.md#host-owned-public-ingress) untuk skema manifes dan prasyarat pengambilalihan.

Untuk jendela pemeliharaan yang terkontrol, pertahankan domain pemilik, TLS, dan port yang dicadangkan, lalu gunakan `[{ "path": "/", "deny": 503 }]` untuk lokasi setiap rute. Validasi dan terapkan sebelum mengubah layanan atau mount statisnya. HTTPS mengembalikan `503`, `Retry-After: 60`, dan `Cache-Control: no-store`; pemilik lain tetap mempertahankan rutenya. Pertahankan generasi sebelumnya dan revisi pemilik pemeliharaan untuk `infra ingress restore`. Buka lalu lintas hanya setelah pemeriksaan kesiapan privat berhasil. Memulihkan ingress mengubah perutean, bukan proses aplikasi atau data. Mode pemeliharaan tetap bertahan di seluruh restart daemon hingga ada publikasi atau pemulihan eksplisit.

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

Lihat [Akses Console](./access.md) untuk input kata sandi, paginasi akun, dan perubahan peran atomik. Lihat [Ruang kerja SSH](./terminal.md) untuk pin host yang diverifikasi secara independen, kepemilikan sesi, dan pemutusan `Ctrl+]`.

| Perintah | Hasil |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Menandatangani pendaftaran yang telah ditinjau pada host komisioning offline. Sertakan `--key-file` dan `--output` untuk menulis pendaftaran tertandatangani publik. [Pemulihan pemilik](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Izin RPC efektif dari daemon yang sedang berjalan |
| `omnitron access users` | Direktori akun yang aman, dengan kursor kelanjutan |
| `omnitron access create` | Membuat akun dengan kata sandi yang dibaca dari prompt tersembunyi atau stdin |
| `omnitron access role` | Perubahan peran compare-and-swap dan pencabutan sesi |
| `omnitron access revoke` | Mencabut sesi milik sebuah akun |
| `omnitron node ssh-key` | Memeriksa atau memercayai sidik jari host secara eksplisit |
| `omnitron node ssh` | Shell interaktif melalui Xec |
| `omnitron terminal list` | Mencantumkan sesi yang dimiliki oleh pemanggil ini |
| `omnitron terminal close` | Menutup terminal yang dimiliki |

## Ruang kerja berkas {#file-workspace}

`omnitron files` berbagi layanan berkas Console yang diaudit. Perintahnya mencakup `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish`, dan `upload-abort`. Semuanya mendukung `--json`; mutasi yang diperiksa menggunakan `--version` yang diamati. Untuk satu direktori, `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` memilih berkas arsip atau folder yang dipulihkan secara eksplisit; `archive-formats --node <source> --to-node <destination>` memeriksa pasangan node. Lihat [Ruang kerja berkas](./files.md) untuk flag, contoh, kepemilikan, batas, dan pemulihan.

JSON stop/status stack menyertakan `stopOperation` yang tahan lama dengan konfirmasi per node. Balasan yang hilang dianggap belum terkonfirmasi, dan CLI akan keluar dengan status gagal hingga setiap node yang diperlukan mengakui penghentian tersebut. Lihat [penghentian stack terkonfirmasi](./projects.md#confirmed-stack-stops) untuk percobaan ulang, binding alokasi yang ada, dan prasyarat pemutakhiran.

## Lihat juga {#see-also}

- [Arsitektur](./architecture.md) — fungsi masing-masing komponen
- [Daemon](./daemon.md) — apa yang sebenarnya dilakukan oleh `up` / `down`
- [Referensi layanan](./services-reference.md) — permukaan RPC yang ditargetkan oleh setiap perintah CLI
- [Console](./console.md) — padanan GUI-nya

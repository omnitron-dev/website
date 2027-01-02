---
sidebar_position: 3
id: "id/omnitron/cli"
slug: "/id/docs/omnitron/cli"
title: "Referensi CLI"
description: "Cari perintah berdasarkan tugas, periksa apa yang diotorisasi oleh sebuah tinjauan, dan temukan panduan operator yang sesuai."
locale: "id"
canonicalId: "omnitron/cli"
canonicalSha256: "56c1cffdd8b6b771"
---

# Referensi CLI {#cli-reference}

`omnitron <command>` adalah biner tunggal. Perintah manajemen menggunakan Netron RPC melalui `~/.omnitron/daemon.sock`. Perintah build lokal, konfigurasi, dan migrasi dijalankan di dalam proses CLI; migrasi aplikasi dapat berjalan tanpa daemon yang sedang berjalan.

Gunakan `omnitron <group> <command> --help` untuk memeriksa opsi pada instalasi Anda. Halaman ini mengikuti [revisi sumber di indeks API](../reference/api-index.mdx). Beberapa perintah memerlukan controller yang lebih baru dibandingkan yang ada di paket yang dipublikasikan.

## Periksa node yang sedang berjalan {#check-a-running-node}

Mulailah dengan pemeriksaan baca-saja. Ganti `edge` dengan nama dari daftar.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Apa yang ingin Anda ketahui | Di mana melihatnya |
| --- | --- |
| Kode mana yang mengeluarkan permintaan? | Versi CLI berasal dari mesin yang menjalankan perintah, meskipun untuk permintaan jarak jauh. |
| Apakah seluruh node diperbarui? | Bandingkan paket dan commit Git di setiap baris backend, owner, dan guardian. Serah terima backend dapat meninggalkan peran lain pada build sebelumnya. |
| Apakah observasi masih baru? | Periksa **Owner RPC**, usia observasi, dan epoch owner sebelum menafsirkan status proses. |
| Mengapa aplikasi yang sedang berjalan tidak memiliki PID? | Sebuah grup dapat memiliki beberapa proses. Lebarkan terminal Anda dan baca baris proses yang menjorok ke dalam untuk melihat nama, status, dan PID masing-masing. Tanda hubung berarti tidak ada PID yang disediakan untuk baris tersebut. |
| Apakah aplikasi siap melayani permintaan? | Gunakan `omnitron stack status <project> <stack>` untuk konfirmasi kesehatan dan rilis. Proses yang sedang online masih bisa saja menunggu dependensi. |

Peer yang lebih lama mungkin tidak menyertakan versi atau proses turunan. Perlakukan `not reported` sebagai bukti yang hilang. Untuk otomasi, minta `omnitron --json remote status edge` dan periksa peran serta generasi aplikasi yang dikembalikan.

## Periksa satu stack {#inspect-one-stack}

Pilih pertanyaan dan masukkan nama dari `omnitron stack list`. Pembuat perintah ini hanya memformat perintah baca-saja. Nama tetap berada di browser Anda. Jalankan sendiri perintah yang dihasilkan terhadap controller yang dituju.

<StackInspection hydrate="visible" locale="id" />

Sebagai contoh, mulailah dengan snapshot, lalu tunggu dua observasi sehat dari proses yang sama. Ubah `reports` dan `dev` menjadi proyek dan stack Anda.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Mengapa menunggu dua kali?** Pengganti dapat menjadi online di antara observasi. CLI memeriksa generasi, PID, dan jumlah restart setiap proses, beserta bukti rilis, peluncuran, dan infrastruktur. Perubahan identitas memulai pasangan observasi baru. Batas waktu habis membiarkan stack tidak tersentuh.

Jika ada prasyarat yang hilang, [periksa perubahan yang direncanakan](#stack-management) sebelum memutuskan untuk memulai. Untuk transfer jarak jauh, bandingkan operasi dengan [catatan deployment](#trace-a-deployment). Anda juga dapat [memeriksa cakupan yang sama di Console](./console.md#workspace-and-stack-scope).

## Opsi global {#global-options}

| Opsi / Env                                | Efek                                                 |
| ----------------------------------------- | ---------------------------------------------------- |
| `--json` / `OMNITRON_OUTPUT=json`         | JSON yang dapat dibaca mesin; menonaktifkan spinner dan styling |
| `--version`                               | Cetak versi CLI                                      |
| `--help`                                  | Bantuan per perintah                                 |

Perintah yang mendukung `--json` mengembalikan satu hasil `{ "ok": true, "data": ... }` pada stdout; kesalahan menggunakan `{ "ok": false, "error": ... }` pada stderr. Output mesin adalah kontrak aksi yang eksplisit. Perintah yang tidak didukung menolak flag tersebut **sebelum memuat atau mengeksekusi aksinya**, dengan exit `2`, kode `JSON_OUTPUT_UNSUPPORTED`, dan `outcome: "not-started"`; perintah tersebut tidak menjalankan operasi lalu mengeluhkan outputnya. Hal ini juga berlaku untuk `OMNITRON_OUTPUT=json`, perintah bersarang, dan alias.

Perintah JSON yang dideklarasikan tetapi kembali tanpa hasil akan melaporkan `JSON_OUTPUT_CONTRACT_VIOLATION` dan `outcome: "unknown"`. Operasinya mungkin sudah selesai: periksa status sebelum mencoba lagi. Perintah terbatas memvalidasi outputnya dan mengosongkan stdout serta stderr sebelum keluar, sehingga ekspor log berukuran besar tetap lengkap saat dialirkan ke proses lain. Periksa hasil JSON maupun status keluarannya.

## Indeks perintah {#command-index}

| Grup | Perintah |
| ----- | -------- |
| **Siklus hidup daemon** | `up`, `down`, `ping`, `kill` |
| **Instalasi dan penggantian backend** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Pembaruan runtime lokal** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update resume-apps`, `runtime update reserve`, `runtime update discard` |
| **Supervisi OS** | `service install`, `service uninstall`, `service status`, `service initialize-system-slave`, `service publish-initial-system-plan`, `service system-pair-initial`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition`, `service system-revalidate`, `service receiver-completion`, `service receiver-retention`, `service user-enrollment`, `service user-operator`, `service user-pair-prepare`, `service user-pair-import`, `service user-pair`, `service user-pair-retention`, `service inspect-stage-fence`, `service recover-stage-fence`, `service recover-installation` |
| **Build & rilis controller** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **Admisi rilis** | `stack check-release <project> <stack> <id>` |
| **SDK Pengembangan** | `sdk init`, `sdk dev`, `sdk status`, `sdk reattest`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Proyek** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **Topologi** | `topology refresh`, `topology capacity`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stack** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **Siklus hidup & pemantauan aplikasi** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **Informasi & sistem** | `list` (alias `ls`), `status`, `config`, `init`, `system`, `audit` |
| **Pemantauan** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **Penskalaan** | `scale` |
| **Diagnostik & penyimpanan** | `doctor`, `storage roots`, `inspect`, `exec`, `env` |
| **Skema basis data** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Remote** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **Fleet** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, `fleet rollout system-seal`, `fleet rollout system-revalidate`, `fleet rollout receiver-completion`, `fleet rollout user-enrollment`, [pengiriman sistem Linux](./cluster.md#linux-system-delivery), [staging gateway](./releases.md#prepare-gateway) |
| **Klaster** | `cluster status`, `cluster step-down` |
| **Rahasia** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **Deployment** | `deploy [project]`, `deploy build` |
| **Infrastruktur & ingress** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **Pipeline** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run` (`--prepare`), `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **Cadangan** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **Node** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **Akses & file** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH & Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Webapp** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **Basis pengetahuan** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## Ruang kerja topologi {#topology-workspace}

`omnitron topology refresh <project> [stack]` secara eksplisit menangkap deklarasi dependensi bootstrap di SQLite privat tanpa memulai aplikasi. Perintah ini memerlukan hak admin, menggunakan proses pembaca terpisah yang dibatasi, dan mengembalikan kegagalan per aplikasi sambil tetap mempertahankan metadata terakhir yang berhasil. Pembacaan graf tetap tersedia bagi viewer. Segarkan setelah membangun ulang aplikasi atau dependensi; periksa waktu sumber/penangkapan dan peringatan cakupan dengan `project topology` atau `topology show`.

Gunakan `omnitron topology refresh <project> <stack> --release <id>` untuk membaca deklarasi kandidat yang telah disiapkan untuk stack lokal yang dimiliki secara independen. Administrator dapat menangkapnya saat rilis sebelumnya sedang berjalan. Lihat [persiapan rilis lokal](./releases.md#pin-a-local-stack).

`omnitron topology capacity <project> <stack> [--draft]` membandingkan kebijakan `capacity` yang dideklarasikan stack terhadap replika yang dikonfigurasi, siap, dan direncanakan, serta secara opsional menyiapkan penambahan yang memenuhi syarat ke dalam draf topologi.

`omnitron topology show <project> <stack>` membaca penempatan yang dikonfigurasi, diinginkan, dan teramati. `export` menulis JSON portabel; `draft <project> <stack> <file>` menyimpan draf yang dilindungi revisi; `plan` memvalidasinya; `apply <project> <stack> <plan-id>` menerima target tersebut. Penerimaan tidak mengubah konfigurasi yang dapat dieksekusi atau menjalankan migrasi. Lihat [tinjauan topologi, izin, dan batasan](./topology.md).

## Migrasi basis data {#database-migrations}

`omnitron migrate [status|verify|up|down]` menggunakan `omnitron.migrations.ts` secara default. `--config` memilih konfigurasi; `--daemon` secara eksplisit memilih basis data daemon. `up --dry-run` menampilkan pratinjau, `up --to NAME` memilih awalan, dan `down --steps N` mengembalikan akhiran. `verify` keluar dengan kode 2 ketika integritas tidak diketahui atau tidak cocok. `up` dan `down` langsung memerlukan instalasi mandiri. Untuk perubahan skema controller klaster, gunakan alur kerja skema backend yang ditinjau. Lihat [konfigurasi dan pemulihan migrasi](./migrations.md).

## Penggantian backend {#backend-replacement}

`backend status --json` melaporkan apakah daemon yang sedang berjalan mendukung
eksekusi residen. `backend upgrade <sealed-dist> [--from-check <file>] --check` memvalidasi kandidat dan
artefak rollback. Tanpa `--check`, perintah ini hanya menggantikan backend dalam mode residen.
`backend abort <checkpoint>` membatalkan persiapan sebelum penghentian (retirement);
`backend recover <checkpoint>` menolak untuk mengambil alih backend aktif yang tidak terkait; perintah ini dapat merekonsiliasi penerus yang telah diverifikasi ketika publikasi startup-selection terhenti.
Berikan `--check` (`omnitron --json backend recover <checkpoint> --check`) untuk
inspeksi baca-saja terhadap aktivasi yang terhenti saat API backend publik tidak
tersedia; `--check` tidak pernah memberikan kendali, menulis tanda terima (receipt), atau memulai backend.
Menjalankan pemulihan yang telah ditinjau (`--review <sha256>`) memerlukan mode eksplisit:
`--certified-source` (tanpa checkpoint; untuk instalasi pengguna macOS terkelola yang
sumber siapnya yang dipulihkan telah menerbitkan sertifikat siap lalu keluar di bawah
status penahanan `unconfirmed`), `--current-state` (tanpa checkpoint), atau
`--certified-candidate` (yang memerlukan argumen posisional `<checkpoint>` sekaligus
`--check` atau `--review <sha256>`). Memberikan `--review` dengan argumen posisional
`<checkpoint>` saja tanpa `--certified-candidate` akan ditolak agar inspeksi
tidak secara tidak sengaja menjalankan pemulihan.

`omnitron backend install <sealed-runtime>` menyalin rilis terverifikasi ke penyimpanan permanen tanpa aktivasi (mengeluarkan `receiverRetentionProtocol: 1` untuk instalasi receiver administratif dan JSON `RuntimeCopyRefused` dengan `kind: 'runtime-copy-refused'` ketika pemeriksaan cadangan pra-salin menolak sebelum menyalin). `omnitron backend installation [--recovery] --json` melaporkan pilihan startup-nya, aktivasi yang belum selesai, dan (dengan `--recovery`) catatan pemulihan. `omnitron backend select <sha256>` memilih rilis yang terpasang hanya saat backend dan execution owner dalam keadaan berhenti. Instalasi yang sedang berjalan menggunakan `backend upgrade`; perintah tersebut melakukan commit atas pilihan setelah kesiapan terpenuhi dan mempertahankan rollback. Launcher stabilnya adalah `$OMNITRON_HOME/runtime/bin/omnitron`.

Launcher mengikuti CLI yang dipilih sambil mempertahankan bootstrap manajemen terpisah untuk pemulihan. Jika pembaruan sebelumnya meninggalkan launcher pada rilis yang lebih lama, jalankan `omnitron backend launcher --json` dengan CLI saat ini. Langkah ini memverifikasi runtime terpasang yang dipilih dan menyegarkan launcher secara atomik di bawah kunci instalasi. Perintah ini tidak memilih backend lain atau memulai ulang layanan maupun aplikasi, serta menolak aktivasi yang belum selesai. Pemanggilan bantuan dan versi rutin membaca pilihan privat tanpa mengulang admisi artefak backend secara penuh; proses start dan transisi backend tetap memverifikasi sealed runtime secara lengkap.

Sebelum menjadwalkan restart owner, instal kandidat terlebih dahulu, lalu jalankan CLI-nya terhadap instans tersebut.

```sh
omnitron --json backend select <installed-sha256> --check [--check-return <selected-sha256>]
```

Hasilnya mengidentifikasi rilis saat ini, rilis yang diusulkan, dan cakupan migrasi;
memberikan `--check-return <selected-sha256>` (tidak kompatibel dengan `--schema-plan`)
memverifikasi baik runtime deployment maupun runtime kembali, migrasi dua arah, serta pratinjau
infrastruktur cold-start aktif dalam satu inspeksi baca-saja (`returnCheck`).
JSON-nya juga melaporkan `directPairRestartProtocol: 1` ketika penggantian cold A→C
langsung didukung dan `infrastructure.ownerActions`
(`redeliver` / `inspect-receipt`) untuk aplikasi yang dikelola controller user-service yang
memerlukan pengiriman ulang atau pemeriksaan receipt baru sebelum peralihan owner. Anda dapat menjalankan pemeriksaan ini saat aplikasi sedang online. Pemilihan mengulang pemeriksaan di bawah kunci instalasi setelah backend dan owner berhenti. Worker yang disupervisi secara independen dengan koordinasi klaster dinonaktifkan membandingkan registri migrasi SQLite lengkapnya di kedua rilis. Controller, worker terdaftar, dan instalasi tanpa peran terkelola yang terbukti membandingkan kedua registri. Perubahan migrasi worker memerlukan transisi data terpisah. Pemeriksaan pemilihan cold yang berhasil tidak membuktikan kompatibilitas owner aktif. Gunakan `backend upgrade --check` untuk keputusan tersebut.

Tinjauan backend hangat (warm backend) memerlukan `backendHandoffReviewProtocol: 1` pada controller
dan guardian. `backend upgrade <sealed-dist> --check --json` melaporkan controller yang
ditinjau, digest konfigurasi, dan percobaan pencadangan yang tepat. Penerapan hanya dapat membatalkan
percobaan yang dimiliki tersebut melalui revisi jurnalnya. Kandidat tetap
memvalidasi checkpoint yang dibekukan sebelum penghentian; peninjauan tidak menerbitkan
sertifikat pemulihan. Hasil yang tidak diketahui dan percobaan pencadangan baru akan memblokir transisi.
Upgrade mandiri mengambil admisi baru dalam perintah tersebut; `--check` yang terpisah
bersifat inspeksi, bukan persetujuan persisten. Rencana fleet dan local-sync mempertahankan
otoritas yang telah ditinjau di seluruh pemanggilan.

Untuk layanan independen yang didukung, `omnitron backend guardian prepare <sealed-runtime> [--recovery-checkpoint <file>]` mencatat rencana transisi privat. `omnitron backend guardian apply <plan> [--check]` memvalidasi atau menerapkan/melanjutkannya sambil mempertahankan execution owner dan proses aplikasi. Rilis backend yang ada dipulihkan di bawah guardian yang telah diperbarui.

`omnitron backend schema prepare <sealed-runtime>` membaca basis data master dan menyimpan rencana untuk penambahan yang kompatibel dan telah ditinjau secara eksplisit. `omnitron backend schema apply <plan>` menerapkannya atau melanjutkannya di bawah kunci migrasi bersama. Setelah rollback, `prepare <sealed-runtime> --from-plan <applied-plan>` mengikat ekspansi yang sama yang sudah diterapkan ke kandidat yang dikoreksi, sambil memeriksa runtime asli dan riwayat basis data yang tepat. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` memerlukan rencana terapan yang persis sama tersebut untuk upgrade atau rollback di antara kedua rilis tersegelnya. Bridge lawas, definisi yang berubah, basis data asing, dan transisi skema node lokal akan ditolak.

**Mulai Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` menerima pemilihan cold setelah ekspansi master yang sudah diterapkan. Perintah ini memeriksa receipt publikasi privat, rilis tersegel asli, basis data aktual, dan riwayat migrasi lengkap. Kandidat berikutnya harus memiliki pohon migrasi master dan node yang persis sama dengan target rencana tersebut. Perintah ini hanya menginspeksi basis data; perintah ini tidak menerapkan migrasi maupun menyetujui ekspansi baru. Pemilihan yang sebenarnya tetap memerlukan backend dan owner dalam keadaan berhenti. `--check` juga melakukan tinjauan infrastruktur biasa dan dapat menolak selama operasi lain belum terselesaikan.

Gunakan CLI kandidat untuk `backend upgrade --check`. Perintah ini memeriksa kontrak siklus hidup yang dideklarasikan oleh owner sebelum melakukan pengurasan (draining) atau pendelegasian; owner yang tidak kompatibel memerlukan transisi owner yang terencana. `backend status --json` menyertakan `execution.ownerCapabilities` ketika backend melaporkannya.

### Pemulihan setelah crash execution owner {#recover-after-an-execution-owner-crash}

Keluarnya owner secara tidak bersih dapat membiarkan proses aplikasi tetap hidup. Owner baru tidak dapat
mengadopsi handle proses native mereka, dan startup biasa menolak receipt tidak bersih
dari boot yang sama. Simpan bukti crash dan siapkan pengurasan (drain) khusus node
serta rollback sebelum menghentikan aplikasi yang masih berjalan.

Pada macOS dengan launchd, atau Linux dengan layanan sistem systemd,
`omnitron backend owner-reconcile prepare <worker-pids>` menyegel rencana pemulihan
privat. Berikan setiap
PID aplikasi, worker, dan proses turunan pra-crash yang tercatat sebagai daftar
yang dipisahkan koma, termasuk proses non-Node. Rencana ini mengikat masa hidup proses, boot
host, layanan yang dikonfigurasi, jurnal controller, dan receipt owner yang tidak bersih. Linux
juga mencatat cgroups yang dikonfigurasi; macOS mencatat domain launchd, sesi boot
native, turunan yang diamati, dan grup proses yang dipertahankannya. Perintah ini
hanya menulis catatan rencana/segel privat; perintah ini tidak membuka SQLite, menghentikan layanan, atau
mengirim sinyal ke aplikasi. Rencana yang berubah atau rencana lawas yang tidak tersegel memerlukan persiapan ulang.

Setelah pengurasan yang disetujui secara terpisah, `omnitron backend owner-reconcile acknowledge
<absolute-plan>` mensyaratkan identitas owner lama sudah mati, kedua layanan yang dikonfigurasi
berhenti, grup kepemilikan yang diamati kosong, setiap masa hidup proses yang tercatat sudah berakhir,
dan soket eksekusi tidak ada di kernel. Pengamatan yang tidak diketahui atau tidak lengkap,
konfigurasi yang berubah, jurnal, sesi boot, atau rencana akan menolak pemulihan. Hanya soket owner
usang yang terbukti tidak aktif yang boleh dihapus. Receipt tidak bersih yang asli diarsipkan; receipt tersebut
tidak pernah diubah untuk mengklaim shutdown yang bersih.

Pada macOS, pembuktian ini mencakup identitas yang diberikan, turunan yang diamati, dan
grup proses yang dipertahankan. Pengguna launchd biasa tidak memiliki isolasi setara
cgroup: proses yang sudah terlepas dan di-reparent yang tidak pernah tercatat dalam
kelompok tersebut tidak dapat ditemukan secara andal. Sertakan turunan yang tercatat secara independen
dan audit pengurasannya; jangan perlakukan pencarian nama proses yang kosong sebagai bukti.
Pengamatan native `ps`, `launchctl`, `sysctl`, dan `lsof` semuanya harus berhasil.

Pembatas boot (boot fence) macOS menggunakan `kern.bootsessionuuid`, yang dibagikan dengan inspeksi
masa hidup proses. Teks `kern.boottime` historis dapat bergeser sementara kernel yang sama tetap
berjalan; stempel waktu yang berubah tidak pernah membuktikan terjadinya reboot. Receipt lawas yang kotor memerlukan
rekonsiliasi eksplisit meskipun teksnya berbeda. Rencana baru mengikat UUID saat ini
sambil mempertahankan receipt asli secara utuh beserta hash-nya. Rencana lama yang didasarkan
pada teks waktu boot harus disiapkan ulang. Receipt lawas yang benar-benar bersih tetap
memenuhi syarat untuk startup normal. Identitas penulis log yang lawas atau cacat tetap
belum terkonfirmasi selama PID-nya masih hidup; diagnostik menjelaskan ketidakpastian tersebut dan
pemulihan hanya berlanjut setelah kematian proses secara native dipastikan.

Owner pengganti yang kompatibel mengonsumsi pengakuan tersebut satu kali di bawah kunci kernel
sebelum memulai aplikasi. Linux menggunakan `flock`; macOS menggunakan `lockf`
native-nya. Node mempertahankan deskriptor berkas yang terkunci setelah helper keluar; kematian
proses melepaskannya tanpa menghapus berkas kunci atau memercayai PID yang usang. Catatan konsumsi
yang tahan lama juga mencegah pemutaran ulang (replay) ketika publikasi pengakuan akhir gagal.
Catatan privat ini melindungi dari kondisi balapan (race condition) yang tidak disengaja dan pemulihan yang terhenti;
catatan ini bukan atestasi terhadap proses lain dengan UID sistem berkas yang sama.

Startup yang gagal memerlukan rencana baru dan bukti native baru. Runtime yang lebih lama
tanpa kontrak pemulihan ini hanya dapat dipulihkan setelah penggantinya
menyelesaikan shutdown yang benar-benar bersih. Jangan menjanjikan rollback biner lama tanpa syarat
setelah crash owner lainnya. Adopsi otomatis atas proses yatim (orphan process) tidak
diimplementasikan.

Lihat [persyaratan, transisi pertama, dan pemulihan](./backend-handoff.md).

## Pembaruan runtime lokal {#local-runtime-updates}

`omnitron runtime` menangani verifikasi artefak bawaan. `omnitron runtime update`
menangani transisi yang telah ditinjau untuk supervisi lokal, Console, dan stack yang tercatat.

| Perintah | Hasil |
| --- | --- |
| `omnitron runtime verify <directory>` | Memverifikasi berkas tersegel, tautan, bit yang dapat dieksekusi, dan kompatibilitas host tanpa menjalankan kandidat |
| `omnitron runtime update prepare <runtime>` | Menginstal kandidat yang telah diverifikasi serta mencatat instalasi saat ini, pilihan stack, infrastruktur, dan rencana pemulihan |
| `omnitron runtime update apply <digest>` | Memeriksa ulang dan menerapkan rencana SHA-256 yang sama persis satu kali |
| `omnitron runtime update status [digest]` | Membaca tanda terima tahan lama secara luring. Menyertakan digest juga akan memeriksa kandidat yang terinstal. |
| `omnitron runtime update reconcile <digest>` | Menerima kandidat yang telah diamati sepenuhnya melayani tanpa menghentikan, memulai, atau memutar ulang operasi |
| `omnitron runtime update recover <digest>` | Melepaskan penerimaan yang terputus sebelum penghentian, atau memulihkan dan memeriksa instalasi sebelumnya setelah transisi proses |
| `omnitron runtime update resume-apps <digest> <project> <stack> [--review <sha256>]` | Mempratinjau atau melanjutkan aplikasi yang ditangguhkan setelah pembaruan runtime terhadap digest rencana yang tercatat |
| `omnitron runtime update reserve <directory>` | Melakukan pra-alokasi kontainer Console kandidat tanpa menghentikan layanan yang sedang berjalan |
| `omnitron runtime update discard <directory>` | Melepaskan reservasi kontainer Console yang tidak terpakai yang dicatat oleh instans ini |

Atur `OMNITRON_UPDATE_PROGRESS=1` untuk memancarkan event progres yang dipisahkan baris baru pada
stderr selama `omnitron --json runtime update`. Untuk cakupan pengembangan yang tidak berubah
pada checkout Omnitron yang bersih, `pnpm exec xec update local-auto --status`
memeriksa tanda terima saat ini dan `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`
mempratinjau atau menerapkan commit terkualifikasi berikutnya melalui `local-sync` (menunggu
worktree konsumen terdaftar yang kotor menjadi bersih sebelum menyiapkan peluncuran lokal
yang disematkan, menggunakan kembali runtime terinstal yang telah diverifikasi dan rencana
tersusun yang cocok dari `--dry-run` sebelumnya bila tidak ada yang berubah, dan — saat
stack `scopedReview` yang diterima maju ke commit bersih yang baru — memverifikasi serah terima
`stack-reattest` yang diterima secara independen untuk commit tersebut serta penghentian/mulai
ulang pelestarian yang baru melalui `omnitron --json sdk status --project-dir <root> --stack <stack>`
sebelum persiapan dan sekali lagi sebelum aktivasi sambil tetap memblokir perubahan yang
belum di-commit atau mulai ulang yang tidak disetujui). Atur
`OMNITRON_DEV_BUILD_ENV` untuk memasukkan variabel lingkungan kompiler tambahan ke daftar yang diizinkan
dalam build lokal yang dapat digunakan kembali.

Untuk melihat progres selama pembaruan lokal, jalankan `omnitron runtime update status`.
Agen dapat menggunakan `omnitron --json runtime update status --journal`
untuk membaca tanda terima meskipun daemon mati atau kandidat tidak tersedia.
`receipt.phaseEnteredAt` mencatat pertama kali pembaru memasuki setiap fase.
Untuk jalur eksekusi yang telah diverifikasi, minta `omnitron --json runtime update status <digest>`.

Jalankan Xec dari checkout Omnitron yang bersih untuk menyiapkan pembaruan.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Tinjau cakupan yang dikembalikan, kondisi kesiapan, dan batasan pemulihan sebelum
menerapkannya. `pnpm exec xec update local-sync --review <digest>` melakukan
transisi dan dapat memulai ulang aplikasi yang tercantum. Periksa
`pnpm exec xec update local-sync --status` setelah respons yang terputus; jangan
mengulang operasi yang tidak pasti. Jika kandidat sudah melayani status yang ditinjau,
gunakan `pnpm exec xec update local-sync --review <digest> --reconcile`.
Pemulihan menggunakan `pnpm exec xec update local-sync --review <digest> --rollback`.
Direktori cache harus bersifat privat untuk pengguna saat ini. Xec menggunakan kembali runtime yang telah diverifikasi
untuk commit dan produsen Node bawaan yang sama; checkout yang berubah memerlukan
persiapan baru. Di checkout pengembangan, Xec juga menemukan build rilis lokal yang telah selesai
untuk commit, platform, arsitektur, dan versi Node yang sama persis.
Byte diverifikasi secara lokal sebelum digunakan, tanpa build lain, salinan arsip, atau
permintaan CI. Artefak terpilih yang tidak valid akan gagal dalam verifikasi alih-alih diam-diam
beralih ke build yang berbeda. Persiapan tidak mengaktifkan runtime.

**Sejak Omnitron 0.4.13:** persiapan host mempertahankan bukti sistem berkas
lokal-proses milik targetnya yang telah diverifikasi. Penggunaan kembali memeriksa identitas, izin,
kepemilikan, dan waktu perubahan setiap entri tanpa membaca ulang konten yang sama. Berkas,
tautan, atau manifes yang berubah membatalkan bukti tersebut; memulihkan byte lama tidak dapat menghidupkannya kembali.
Proses baru atau salinan terpisah memverifikasi secara independen. Jalur yang diserialisasi dan
SHA-256 tidak pernah mengizinkan pelewatan verifikasi.

Pemaketan menyalin hingga empat paket independen secara bersamaan. Instalasi melakukan flush
hingga 16 berkas reguler secara bersamaan, lalu direktori setelah turunannya. Setiap
fase menunggu I/O yang diterima sebelum mengembalikan kegagalan, dan instalasi
dipublikasikan hanya setelah verifikasi dan durabilitas berhasil. Batasan ini mengurangi
pekerjaan serial tanpa mengubah cadangan, status langsung, atau penerimaan rollback.

Pada build repositori Omnitron yang memuat `1ffcb13c`, `local-stage` mengembalikan
tanda terima instalasi segera setelah runtime tersegel terinstal. `local-sync`
mengembalikan rencana yang telah disiapkan untuk ditinjau. Proses terpisah mengambil kembali direktori
build sementara. Pertahankan `OMNITRON_DEV_CACHE` yang sama saat memeriksa pembersihan.

Jalankan `pnpm exec xec update local-cleanup --status` untuk melihat setiap ruang kerja
terdaftar, upaya penghapusan terakhirnya, kesalahan apa pun, dan status worker pembersihan pasca-penerimaan `automatic` dari `$OMNITRON_HOME/runtime/accepted-cleanup.json`
(`queued | started | deferred | complete`, juga ditampilkan sebagai `cleanup` pada
`xec update local-sync --status` dan `xec update local-auto --status`;
penghentian otomatis melepaskan referensi peran usang di
`runtime/local-updates/` hanya di sepanjang rantai serah terima pemilik yang diterima secara tidak terputus), atau
`pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>`
untuk memeriksa dan menghentikan runtime terinstal yang tidak direferensikan di bawah
`$OMNITRON_HOME/runtime/releases/` (melindungi 5 versi terbaru, pohon direktori yang
baru-baru ini disentuh, serta referensi aktif/rollback/Docker, melaporkan alasan retensi terstruktur
di bawah `policy` / `reasons`, dan menghentikan referensi Console yang digantikan
setelah verifikasi). Setelah gangguan, jalankan
`pnpm exec xec update local-cleanup` untuk melanjutkan. Commit lokal yang bersih menggunakan kembali
pohon `node_modules` beku yang telah diverifikasi di bawah `.runtime-build.lock` (bekerja di seluruh
checkout `pnpm exec` independen, menyegarkan versi patch pada dependensi ruang kerja yang diverifikasi
tanpa instalasi ulang penuh, melaporkan waktu berlalu instalasi dan kelompok input cache yang berubah
secara terpisah dari verifikasi, menggunakan kembali tautan ruang kerja tersegel untuk satu ekspor
subjalur aditif di bawah `verifyDepsBeforeRun=error` bertingkat yang ketat, gagal cepat sebelum pembacaan payload
pada tautan yang hilang atau hard link eksternal, dan membaca klon APFS dalam urutan penulisan penyimpanan pada macOS),
serta pemeriksaan ruang build mendeteksi volume pendukung disk-image macOS secara otomatis
(naikkan batas bawah kapasitas 1/64, dibatasi pada 1–8 GiB, dengan
`OMNITRON_DEV_CACHE_RESERVE_MIB`). Subperintah pembaruan Xec pendukung juga
mencakup `xec update revalidate`, `xec update reattest`, `xec update deploy`
(mendukung kebijakan systemd Linux dan user-manager `kind: 'user'`),
`xec update host-auto`,
`xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run] [--review <digest>] [--observe]`
(menyegel persiapan langsung yang belum dikonfirmasi melalui operator terverifikasi independen),
`xec update revalidate-deploy <node-id> <request-id> --pins <file> --renewal <file> [--dry-run] [--review <digest>] [--observe]`
(memperbarui pilihan peluncuran preserved-stack tersegel satu kali melalui operator pembaruan
independen),
`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>] [--dry-run] [--review <digest>]`
(menghentikan entri jurnal `pending: 'prepare'` yang usang setelah instalasi langsung yang diterima
atau relokasi historis yang terverifikasi; tidak pernah untuk apply yang tidak pasti),
`xec update fetch <commit> ... [--baseline-catalog <file>] [--native-archive <file>]`
(memisahkan pengunduhan arsip dari kunci pembaca dan menggunakan kembali ZIP GitHub Actions privat yang
telah diverifikasi setelah transfer gagal),
`xec host-usage --node-id <uuid> --fingerprint <SHA256:...> [--tree root|outside-service|outside-workers|producer|service-data|runtime|capacity]`
(menghasilkan Pipeline baca-saja yang mengukur penggunaan disk Linux yang dialokasikan; `capacity`
mengeluarkan laporan kapasitas `df` dan inode baca-saja untuk `/` dan `/home` tanpa
memindai pohon berkas),
`xec host-operator <commit> ... [--user-pair] [--native-archive <file>]`
(mendaftarkan arsip user-manager yang telah diverifikasi di bawah `$OMNITRON_HOME/user-pair-operators/<review>`
dengan penggunaan kembali ZIP lokal opsional; menulis progres pengunduhan ke `stderr` dan hasil
JSON ke `stdout`),
`xec publish-initial-runtime <commit> (--previous <commit> --work <dir> | --source <dir> --artifact <sha256>) --reader-artifact <sha256> --linux-fs <tgz>`
(mengkualifikasi/melanjutkan atau mengimpor distribusi instalasi awal Linux x64 `v24.10.0` yang telah diverifikasi
dengan `@xec-sh/linux-fs` `0.13.10` yang disematkan ke dalam
`$OMNITRON_HOME/initial-node-catalog/<artifact>` untuk Console **Install Omnitron**),
dan `xec release <version> --receive <run-id> --workspace <abs-dir> --prepared-commit <sha>`
(melanjutkan persiapan rilis GitHub yang terputus dengan pengunduhan rentang terbatas).
Worker memeriksa identitas direktori dan kunci build sebelum penghapusan. Runtime yang terinstal
dan tanda terima pembaruan tetap tersedia selama pembersihan berlangsung.

Persiapan bersifat baca-saja terhadap pekerjaan yang sedang berjalan. Rencananya menyebutkan secara tepat
upaya pencadangan milik lokal yang mungkin dibatalkan oleh penerapan pembaruan. Pemulihan,
hasil yang tidak diketahui, dan operasi tanpa kepemilikan lokal yang terkonfirmasi tetap memblokir
penerimaan; hal tersebut tidak pernah diperlakukan sebagai pembatalan yang berhasil.

Kesehatan aplikasi yang disiapkan tetap menjadi batas minimum penerimaan hingga verifikasi akhir. Pada `apply`, kesehatan yang lebih buruk ditolak sebelum penerimaan atau perubahan proses; rencana yang telah ditinjau tidak digantikan dengan baseline yang lebih lemah. Peningkatan saja tetap mempertahankan digest. Perubahan lain, termasuk generasi aplikasi, konfigurasi, peran, dan infrastruktur, tetap memerlukan pemeriksaan yang ada. Pratinjau infrastruktur cold-start memvalidasi generasi gateway project-checkout yang dipertahankan dan melabeli penolakan dengan kode `issue` bertipe (`inspection-unavailable`, `ownership-unverified`, `unhealthy`, `probe-unverified`, `probe-pending`, `peer-unverified`, `peer-unhealthy`), sehingga layanan peer yang tidak sehat atau belum terverifikasi dilaporkan secara terpisah dari gateway itu sendiri (dan `probe-pending` pada alokasi langsung yang tidak berubah dapat terselesaikan dalam tenggat waktu observasi pasca-mulai). Hal ini tidak membuat rotasi worker menjadi kompatibel dengan rencana sebelumnya. Lihat [batas implementasi dan aktivasi](./backend-handoff.md#choose-the-update-mechanism).

Snapshot restart privat mempertahankan digest integritas penuhnya. Membandingkan maksud restart-nya hanya mengecualikan stempel waktu `loadedAt` proyek, sehingga memuat ulang definisi yang identik tidak membatalkan rencana. Konfigurasi, urutan peluncuran, lingkungan, pilihan rilis, dan identitas pemilik/inventaris tetap terikat.

Penerimaan akhir mengamati peran, aplikasi, kesehatan, pemantauan sumber, definisi peluncuran yang dipertahankan, Console, dan kontainer native di bawah satu tenggat waktu 15 menit. Observasi startup atau kesiapan yang secara eksplisit tertunda dapat terselesaikan dalam anggaran waktu tersebut. Maksud yang berubah atau kepemilikan asing langsung ditolak. Pembacaan yang hilang atau observasi yang kedaluwarsa mencatat `recovery-required` tanpa secara otomatis menonaktifkan kandidat yang mungkin sehat. Periksa tanda terima dan rekonsiliasi status penyajian lengkap, atau minta pemulihan; tidak satu pun dari operasi tersebut mengulangi start yang tidak pasti.

CLI yang dibangun dengan `af43c7e3` melaporkan anggaran waktu yang kedaluwarsa di `details.timeoutMs`. Ketika sebuah subsistem memberikan observasi yang tertunda, `details.lastObservation` mengidentifikasi tahap, alasan, dan PID apa pun yang dilaporkan. Alasan yang sama muncul di `receipt.error` saat Anda memeriksa pembaruan secara offline. Observasi `console` dapat mengidentifikasi publikasi Console yang tertunda. Observasi `applications` dapat menyebutkan nama aplikasi yang menunggu generasi proses baru.

Menerapkan digest yang telah ditinjau pertama-tama akan mencatat `draining`. Dalam build yang berisi `d52ccdde`, rencana dengan `consolePublication` mengalokasikan kontainer nginx baru saat Console dan aplikasi saat ini sedang melayani. ID native, port, konfigurasi, dan build yang di-mount harus sesuai dengan rencana. Tanda terima mencatat waktu mulai dan selesainya alokasi di `consoleAllocation.target`. Setelah Console lama melepaskan alamatnya, controller memulai kontainer yang sama tersebut dan membaca cap build-nya melalui HTTP. Balasan Docker yang hilang direkonsiliasi terhadap ID yang tercatat.

Pada instans macOS yang menjalankan `d52ccdde`, launchd dapat selesai menghentikan layanan sementara kontainer nginx aslinya masih memiliki nama dan port Console. Dalam kasus tersebut, pembaruan melaporkan `The canonical Console belongs to another allocation` dan menahan startup aplikasi. Kesalahan yang sama dapat memblokir pemulihan pada build ini. Periksa ID asli di `plan.consolePublication.containerId`, tanda terima alokasi, dan build yang disajikan melalui HTTP sebelum menjadwalkan pemulihan dengan bantuan operator. Pertahankan kontainer yang ada beserta konfigurasinya hingga identitas penyajian berhasil ditetapkan.

Koordinator yang dibangun dengan `d1068168` memverifikasi kontainer mana yang memegang nama publik setelah penonaktifan terawasi. Koordinator melepaskan pendahulu yang telah ditinjau berdasarkan ID Docker lengkapnya sebelum memulai controller yang dipilih. Jika Docker kehilangan balasan, pemulihan mengamati ID tersebut menggunakan tanda terima penonaktifan yang sama. Kontainer yang berbeda pada nama publik akan memblokir operasi. Memeriksa ulang alokasi yang sudah siap tetap mempertahankan waktu saat alokasi tersebut pertama kali siap.

Saat penerimaan, controller menjeda backup baru dan dapat membatalkan percobaan yang belum selesai yang tercantum dalam rencana. Percobaan yang sudah selesai diamati tanpa memutarnya ulang. Controller kemudian memerlukan sertifikat pemulihan yang baru dan maksud restart yang tidak berubah sebelum menghentikan proses apa pun. Percobaan backup baru atau revisi aktif yang berubah memerlukan peninjauan baru. Controller yang melayani mengiklankan `runtimeRestartAdmissionProtocol: 1` untuk kontrak penerimaan ini.

Jeda ini bertahan melewati penggantian backend: controller baru membaca tanda terima pembaruan native yang sama sebelum memulihkan jadwal dan menerima efek backup. Jadwal yang tersimpan dilanjutkan setelah `accepted`, `rolled-back`, atau `aborted` disimpan secara persisten, meskipun respons CLI hilang. Selama ditahan, satu pengamat cakupan tunggal memeriksa ulang tanda terima setelah satu detik. Pengamat ini tidak pernah menghapus klaim backup yang tidak dikenal atau menulis ulang jadwal operator. `omnitron backup schedules` melaporkan jeda tersebut; bidang JSON `admission`-nya menyertakan digest/fase pembaruan atau alasan `unconfirmed` jika buktinya hilang atau tidak valid.

Jika penerimaan gagal sebelum penonaktifan, pembaruan melepaskan jedanya sendiri dan mencatat `aborted`; aplikasi terus berjalan tanpa restart rollback. Pengakuan pelepasan yang hilang menyisakan `draining` di tanda terima. Memulihkan fase tersebut hanya melepaskan penerimaan rencana yang sama, tanpa menghentikan atau memulihkan aplikasi. `omnitron backend status` terus melaporkan semua aktivitas dan pemblokir pemulihan.

Backend rollback juga harus mendukung boot stack yang telah ditinjau, kecuali setiap stack sudah memiliki tinjauan pelestarian infrastruktur tersimpan yang persis sama. Menginstal kandidat baru tidak menambahkan kemampuan ini ke runtime sebelumnya. Untuk instalasi yang lebih lama, periksa terlebih dahulu transisi khusus backend dengan `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`. Setelah transisi tersebut ditinjau dan diaktifkan, siapkan `local-sync` lagi. Langkah khusus backend mempertahankan pemilik dan aplikasi; rencana lokal berikutnya mencakup restart keduanya dan mempertahankan backend yang telah ditingkatkan untuk rollback pemilik. Lihat [serah terima backend](./backend-handoff.md) untuk cakupan dan kontrak pemulihannya.

Pemverifikasi terprogram mengimpor `verifyRuntimeArtifact`, `inspectRuntimeArtifact`, `sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest`, atau `runtimeDigestRecord` dari `@omnitron-dev/omnitron/runtime-artifact`. `inspectRuntimeArtifact` mengembalikan pemeriksaan `assertUnchanged()` untuk snapshot sistem berkas yang terverifikasi (`RuntimeArtifact`) dan menerima callback `readDetails` opsional yang dieksekusi di antara verifikasi digest dan pemeriksaan kesegaran satu-lintasan terakhir. Snapshot yang berubah membatalkan bukti tersebut; itu bukanlah otorisasi permanen untuk mengeksekusi atau mengaktifkan.

## Lacak deployment {#trace-a-deployment}

Buka **Projects → Deployments** dan pilih stack target. Cocokkan ID rilis dan penerima dengan operasi yang Anda ikuti. Transfer yang selesai hanya mengonfirmasi pengiriman. Periksa peluncuran dan kesehatan setiap generasi sebelum menutup jendela.

| Tahap | Perintah dan bukti |
| --- | --- |
| Build | `omnitron release plan-build <project> <stack>` menulis definisi Pipeline untuk penerbit yang dipilih serta commit proyek dan framework yang disematkan. Tinjau berkas keluarannya sebelum menyimpan. |
| Periksa | `omnitron pipeline show <id>` membaca definisi yang tersimpan, termasuk nilai lingkungan. Jaga kerahasiaan keluarannya. Gunakan `omnitron pipeline status <runId>` untuk melihat eksekusi. |
| Verifikasi salinan pemulihan | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` memverifikasi salinan PostgreSQL dan MinIO yang dihentikan pada node yang terdaftar. |
| Uji coba migrasi | `omnitron stack prepare-rehearsal <project> <stack> <release>` menggunakan eksekusi verifikasi fisik. Kemudian `omnitron stack rehearse-migrations <project> <stack> <release>` menjalankan registri aplikasi yang telah ditinjau pada salinan privat tersebut. |
| Uji pemulihan setelah penulisan | `omnitron stack plan-recovery <project> <stack> <release>` menghasilkan definisi yang terikat pada rilis pengembalian, commit probe, dan node QA. Langkah QA-nya menjalankan `omnitron pipeline qualify-recovery` dengan pemverifikasi dan input yang disematkan. |
| Periksa penerimaan | `omnitron stack check-release <project> <stack> <release>` melaporkan apakah target menerima rilis ini. Tinjau pemblokirnya sebelum menghentikan apa pun. |

### Pulihkan balasan yang hilang {#recover-a-lost-reply}

Periksa terlebih dahulu eksekusi asli dengan `omnitron pipeline reconcile <runId>`. Rekonsiliasi membaca tanda terima. Balasan yang hilang saja tidak dapat memberi tahu Anda apakah penerima sudah bertindak.

- Untuk rilis yang dipilih, **konfirmasikan generasi yang berjalan** dengan `omnitron stack confirm-start <project> <stack>`. Berikan `--release`, digest `--manifest`, dan `--node-id` asli. Perintah ini memeriksa aplikasi yang sedang berjalan tanpa meluncurkan salinan lain.
- Untuk penghentian penuh, **konfirmasikan operasi asli** dengan `omnitron stack confirm-stop <project> <stack>`. Cocokkan `--operation`, `--source-node`, dan `--source-host` dengan penghentian yang telah ditinjau.
- Untuk pembaruan lokal yang terputus, `omnitron runtime update resume-apps <digest> <project> <stack>` mempratinjau aplikasi yang dilewati setelah prasyarat gagal. Verifikasi daftar yang diusulkan sebelum memberikan `--review`.

### Periksa instalasi yang terputus {#inspect-an-interrupted-installation}

Untuk tahap pasif yang terputus, gunakan `omnitron fleet rollout inspect-stage-fence <node>` dengan inspektur yang berkualifikasi. Perintah administrator Linux yang sesuai adalah `omnitron service inspect-stage-fence`. Simpan observasi dan verifikasi bukti host serta reboot sebelum menggunakan `omnitron fleet rollout recover-stage-fence` atau padanan lokalnya `omnitron service recover-stage-fence`.

`omnitron service recover-installation` meninjau penginstal yang mati dan lease-nya. Nonaktifkan hanya lease yang telah ditinjau pada instans yang terdaftar. Langkah internal `omnitron fleet retain-bundles` merupakan bagian dari alur kerja terkelola. Simpan tanda terimanya bersama eksekusi.

## Siklus hidup daemon {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Menjalankan daemon di latar belakang. Mendeteksi `omnitron.config.ts`
secara otomatis di direktori kerja saat ini atau direktori induk
mana pun.

| Opsi                         | Efek                                                                      |
| ---------------------------- | ------------------------------------------------------------------------- |
| `-c, --config <path>`        | Jalur eksplisit ke `omnitron.config.ts`                                   |
| `-p, --project <name>`       | Nama proyek awal (bawaan: deteksi otomatis dari CWD)                      |
| `-f, --foreground`           | Menjalankan daemon yang terpasang ke terminal atau supervisor             |
| `--no-infra`                 | Melewati penyediaan infrastruktur Docker                                  |
| `--no-watch`                 | Menonaktifkan pemantauan berkas di seluruh daemon                         |
| `--master`                   | Jalankan pertama kali: konfigurasi sebagai master dalam kluster           |
| `--slave [host:port]`        | Jalankan pertama kali: konfigurasi sebagai slave; alamat master opsional  |
| `--webapp` / `--no-webapp`   | Mengaktifkan atau menonaktifkan mulai otomatis UI konsol                  |

Startup di latar depan mengembalikan kendali ke siklus hidup daemon, bukan ke pengendali keluar CLI. Proses terus melayani RPC setelah inisialisasi; Titan menangani penonaktifannya. Jika daemon sudah berjalan, pemanggilan `up --foreground` lainnya akan melaporkan status tersebut dan kembali tanpa menjalankan pengontrol kedua.

### `omnitron down` {#omnitron-down}

Menghentikan daemon — menghentikan secara halus setiap proyek terkelola, stack, dan
kontainer infrastruktur yang dimiliki oleh instalasi mandiri ini. Hanya menghasilkan
keluaran teks (menolak `--json` dan `OMNITRON_OUTPUT=json` dengan kode keluar `2`
sebelum memulai) dan keluar dengan kode bukan nol jika penghentian gagal atau daemon
tidak dapat dijangkau.

### `omnitron release preflight` {#omnitron-release-preflight}

Memeriksa ketersediaan alat build, kapasitas builder yang dikonfigurasi, pekerjaan
yang aktif dan dalam antrean, serta dukungan untuk publikasi penyimpanan bersama.
Mendukung `--json` untuk gerbang CI atau pipeline.

### `omnitron release builds [project]` {#omnitron-release-builds}

Menampilkan daftar pekerjaan build pengontrol, secara opsional dibatasi pada satu `[project]`
yang terdaftar. Mendukung `--json` untuk klien agen atau CI.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Membaca satu pekerjaan build berdasarkan ID, termasuk gerbang, kemajuan, dan kesalahan terakhirnya.
Berikan `--follow` untuk mengamati transisi fase hingga pekerjaan selesai; mendukung
`--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Membatalkan satu pekerjaan build yang sedang mengantre atau dieksekusi berdasarkan ID tanpa mengganggu
slot yang dipegang oleh proyek lain. Mendukung `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Membaca keputusan admisi deployment untuk stack lokal atau jarak jauh menggunakan
metode baca-saja yang sama seperti dialog deployment Console. Mendukung `--json` dan
keluar dengan kode bukan nol saat ditolak.

| Opsi | Efek |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: meninjau mulai ulang aplikasi pada owner yang sama dan kontainer yang dipertahankan |
| `--add-application <name>` | Dengan `--infrastructure preserve`, meninjau penambahan satu aplikasi independen (tanpa dependensi startup atau migrasi) pada penerima yang mendukung `stoppedStackReconciliation` |
| `--return-expansion <digest>` | Dengan `--infrastructure preserve`, meninjau pengembalian dari ekspansi aplikasi tunggal (teruskan hasil tinjauan ke `stack start --deployment-review <digest>`) |
| `--prepared <digest>` | Memeriksa ulang sumber pengganti yang disiapkan secara tepat |
| `--recovery-release <id>` | Meninjau rilis pengembalian yang terkualifikasi untuk penulisan pada skema yang dimigrasikan |
| `--recovery-run <uuid>` | ID eksekusi kualifikasi native untuk rilis pemulihan |
| `--recovery-probe <commit>` | Commit Git lengkap dari probe pemulihan aplikasi yang terkualifikasi |
| `--first-write` | Memeriksa aplikasi yang disupervisi dan admisi penulisan pertama untuk migrasi aditif |
| `--verify-run <uuid>` | Membaca ulang salinan fisik tertutup native selama inspeksi penulisan pertama |

### `omnitron ping` {#omnitron-ping}

Memeriksa apakah daemon merespons pada soketnya. Kode keluar `0` berarti dapat dijangkau;
bukan nol berarti daemon mati atau tidak dapat dijangkau. Hanya menghasilkan keluaran teks
(menolak `--json` dan `OMNITRON_OUTPUT=json` dengan kode keluar `2`; gunakan
`omnitron --json status` atau `omnitron --json health` untuk pemeriksaan keaktifan
terstruktur).

### `omnitron kill` {#omnitron-kill}

Menghentikan paksa proses daemon lokal saat `omnitron down` tidak merespons. Tidak
melakukan pengurasan aplikasi secara halus; periksa proses yang berjalan dan tanda terima
owner setelahnya.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Mendaftarkan proses platform ke sistem operasi. Dalam mode residen,
owner menjaga aplikasi tetap berjalan sementara guardian independen mensupervisi
backend. Dalam mode terkopel, daemon juga memiliki proses aplikasi, sehingga
kegagalannya dapat mengganggu aplikasi tersebut. Supervisi OS dan supervisi aplikasi memiliki tanggung jawab yang terpisah.

| Perintah | Efek |
| -------- | ---- |
| `omnitron service install` | Mendaftarkan supervisi OS; mode residen memerlukan backend dan owner yang berhenti |
| `omnitron service install --prepare` | Menyiapkan definisi layanan owner/backend independen tanpa menghentikan proses |
| `omnitron service install --prepare --owner-runtime <sha256>` | Menyiapkan versi owner terpasang secara terpisah dari guardian/backend yang dipilih |
| `omnitron service initialize-system-slave [review] [--check]` | Memeriksa (`--check`) atau menginisialisasi hanya kebijakan slave residen (`config.json` dengan `executionHost.enabled: true`) dari instalasi Linux kosong ketika manajer systemd sistem dan pengguna melaporkan kedua peran tidak ada |
| `omnitron service publish-initial-system-plan [review] [--check]` | Memeriksa (`--check`) atau menerbitkan catatan supervisi residen privat pertama (`supervision.json` dan `execution/`) pada instalasi Linux kosong setelah `service install --scope system --prepare` |
| `omnitron service system-pair-initial <review\|install\|observe> --publication <base64url> [--review <digest>]` | Perintah operator root (di lingkungan bersih tanpa `OMNITRON_HOME`, `NODE_OPTIONS`, atau `NODE_PATH`) untuk meninjau, memasang, atau mengamati pasangan unit `/etc/systemd/system` pertama yang berhenti; keluar dengan `1` pada `partial` |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Akun layanan Linux khusus menerbitkan catatan supervisinya yang telah diperiksa dan mempertahankan pendahulunya. |
| `omnitron service system-pair <action>` | Administrator host meninjau, memasang, atau menjalankan pasangan systemd khusus. Pemasangan dan penjalanan memerlukan tinjauan yang tepat. |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | Membaca kedua pratinjau runtime yang dipertahankan di bawah identitas layanan Linux khusus. |
| `omnitron service system-transition <operation>` | Mensupervisi transisi pasangan systemd yang telah ditinjau (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`, `verify-forward`, `retire`); `--recovery-review` menerima SHA-256 dari `prepared.json` sebelumnya saat mengganti operator langsung yang ditolak dan tidak kompatibel, dan `--retention <hex>` menggerakkan `retire` untuk menghapus runtime yang digantikan setelah pembaruan dingin yang terkonfirmasi (`omnitron service system-seal` tersembunyi menyegel persiapan langsung yang belum terkonfirmasi; `omnitron service system-revalidate` tersembunyi memperbarui atau mengamati pemilihan peluncuran stack yang dipertahankan dan disegel satu kali). |
| `omnitron service receiver-completion --request <base64url>` | Menyelesaikan instalasi penerima pasif yang belum terselesaikan dari sumber terverifikasi yang dipertahankan melalui inspektur independen tanpa memutar ulang unggahan. |
| `omnitron service receiver-retention --request <base64url>` | Memensiunkan hanya `source/` dan `runtime.tgz` duplikat terverifikasi dari tahap penerima pasif sebelumnya setelah instalasi penerus biasa. |
| `omnitron service user-enrollment --request <input>` | Inspeksi pendaftaran user-manager Linux baca-saja (`--json` diperlukan; tidak menerbitkan tantangan lease atau mutasi). |
| `omnitron service user-operator <operation> --review <digest>` | Menerima atau memeriksa operator user-manager Linux yang terkualifikasi dan tidak aktif (`inbox`, `place`, `inspect`) di bawah lease Fleet aktif. |
| `omnitron service user-pair-prepare --review <digest> --nonce <uuid> [--inbox]` | Menyiapkan proposal user-manager Linux di bawah lease Fleet aktif tanpa menerbitkan mutasi apa pun. |
| `omnitron service user-pair-import --command-id <digest> --review <digest> [--inbox] [--inspect]` | Mengikat operator terverifikasi dan rencana pengguna Fleet pada host terdaftar (atau memeriksa persetujuan yang dipertahankan). |
| `omnitron service user-pair <operation> --command-id <digest> --nonce <uuid>` | Mengeksekusi sekali (`execute`) atau mengamati (`observe`) perintah user-manager yang tepat dan telah disetujui di bawah lease Fleet aktif (`omnitron service user-pair-maintenance --selector <hex>` tersembunyi menangani penahanan gateway yang ditinjau; `omnitron service user-pair-retention --request <hex>` tersembunyi memensiunkan runtime cakupan pengguna Linux yang digantikan setelah pembaruan dingin yang terkonfirmasi). |
| `omnitron service inspect-stage-fence` / `recover-stage-fence` | Memeriksa atau memulihkan pagar pementasan pasif lama selama transisi pengiriman sistem Linux |
| `omnitron service recover-installation` | Memeriksa atau memulihkan instalasi layanan OS yang terputus |
| `omnitron service uninstall` | Menghentikan daemon yang disupervisi dan menghapus layanan |
| `omnitron service status` | Apakah OS sedang mensupervisi, dan apa yang dilaporkannya |

Persiapan secara bawaan mengarahkan kedua peran ke runtime tersegel yang dipilih. `--owner-runtime`
memilih owner lain yang sudah terpasang dan terverifikasi berdasarkan SHA-256 lengkapnya. Berkas eksekusi native
dan kapabilitas yang dideklarasikannya harus memenuhi backend yang dipilih. Pasang
dengan hash owner yang sama, hash backend yang dipilih, dan cakupan layanan setelah penghentian
yang ditinjau. Ulangi `service install --prepare` saat berhenti untuk meninjau peran terpasang
yang berbeda. Rencana yang disimpan harus tetap milik instans, direktori eksekusi,
cakupan, dan layanan native yang sama; lingkungan privatnya yang telah divalidasi dipertahankan
secara persis, termasuk rahasia yang tidak ada di shell saat ini. Catatan tersimpan yang tidak valid
menolak persiapan. Pemasangan mempertahankan pencocokan peran yang ketat di bawah kunci
operasi runtime serta memerlukan proses yang berhenti dan layanan native yang tenang;
ketiadaan PID saja tidak cukup. Tindakan ini tidak menghentikan layanan, memilih fallback, atau
meningkatkan kapabilitas owner lama secara otomatis. Pembaruan khusus backend menggunakan `backend upgrade` dan mempertahankan
owner saat ini.

| Platform | Cakupan (`--scope user\|system`) | Apa yang ditulis |
| -------- | -------------------------------- | ---------------- |
| macOS | `user` (bawaan untuk master) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` dalam mode residen) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` dalam mode residen) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` dalam mode residen) |
| Linux | `system` (bawaan untuk slave) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` dalam mode residen) |

**Mulai ulang hanya terjadi saat crash**, sehingga `up` dan `down` tetap memiliki
arti yang sama. Perintah `omnitron down` yang halus keluar dengan kode 0 dan tetap berhenti;
crash atau `SIGKILL` keluar secara tidak normal dan dijalankan kembali
(`KeepAlive={SuccessfulExit:false}` pada launchd, `Restart=on-failure`
pada systemd). Memasang layanan tidak menghilangkan fungsi `down` dari
Anda.

Dalam mode terkopel, supervisor menjalankan `daemon-entry.js` yang sama dengan yang
di-fork oleh `omnitron up` — satu jalur kode daemon dengan dua peluncur — dan titik masuk
tersebut memegang penjaga PID instans tunggal, sehingga keduanya tidak akan pernah bisa melakukan
binding secara bersamaan.

## SDK Pengembangan {#development-sdk}

Mulai Omnitron 0.4.9, memulai atau memulai ulang aplikasi sumber akan menyegarkan
konteks esbuild yang ada sebelum peluncuran. Instalasi paket yang diperbaiki
akan di-resolve kembali meskipun file sumber aplikasi belum berubah. CLI dan RPC
hanya melaporkan keberhasilan untuk aplikasi yang telah dikonfirmasi online; periksa
peluncuran yang gagal atau sedang berlangsung sebelum mencoba lagi.

| Perintah | Hasil |
| --- | --- |
| `omnitron sdk init` | Siapkan pnpm hook workspace konsumen dan lockfile distribusi |
| `omnitron sdk dev [checkout]` | Pilih SDK lokal dan pantau perubahannya; `--stack <name>` mengaktifkan penyegaran aplikasi lokal yang dipantau; `--reuse-only <digest>` menggunakan kembali build yang terverifikasi tanpa membangun ulang |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Bangun SDK, jalankan working tree lokal yang berhenti pada infrastruktur yang telah ditinjau, dan lanjutkan pemantauan. Tambahkan `--no-watch` untuk satu kali eksekusi. |
| `omnitron sdk status [--stack <name>] [--explain]` | Verifikasi impor dan tampilkan sumber yang aktif. Untuk sebuah stack, bandingkan output SDK-nya dan generasi owner saat ini dengan tanda terima penyegaran yang tercatat. `--explain` menjalankan diagnostik offline terhadap metadata registri lokal, revisi/tree checkout, lockfile/input, versi SDK yang di-resolve, dan `previous.identity` (`device-changed-without-uuid`; tanda terima macOS baru mengikat UUID volume APFS + inode) tanpa menghubungi owner (`admission: "not-checked"`). Mendukung `--json` global. |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | Konfirmasikan satu peluncuran `preserve` yang baru (atau perubahan yang terbatas pada `staticCheckoutFiles` yang dideklarasikan) pada SDK registri yang diterima dan tidak berubah tanpa menyentuh stack lain. Menerima ID commit konsumen SHA-1 (40 heksadesimal) atau SHA-256 (64 heksadesimal) huruf kecil lengkap yang sesuai dengan format objek repositori. |
| `omnitron sdk prepare [checkout] --check` | Cari tahu apakah pemilihan pengembangan berikutnya memerlukan snapshot pemulihan. Hilangkan `--check` untuk mempertahankannya saat konsumen sedang melayani. |
| `omnitron sdk reconcile --stack <name> --check` | Periksa peluncuran SDK yang tercatat terhadap owner. Hilangkan `--check` untuk mengonfirmasi peluncuran yang telah diakui. |
| `omnitron sdk adopt --stack <name> --check` | Dengan konsumen dalam keadaan berhenti, tinjau file saat ini. `--review <digest>` menerima status yang telah ditinjau dan menyimpan percobaan sebelumnya yang tidak pasti di dalam riwayat. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Pulihkan atau siapkan transisi SDK registri beku yang telah ditinjau dengan artifak rollback eksplisit (memverifikasi ID objek konsumen SHA-1/SHA-256 lengkap; pada transisi pertama tanpa tanda terima SDK sebelumnya, dapat mempertahankan satu patch `@omnitron-dev/prism` yang telah di-commit persis untuk rollback di bawah `plan.before.rollbackPatch`; atur `OMNITRON_SDK_INSPECTION_PNPM` ke biner pnpm absolut saat memeriksa proyek lokal rekan yang mengunci versi pnpm berbeda) |
| `omnitron sdk vendored` | Pulihkan arsip SDK yang di-commit dan verifikasi integritas lockfile, file terinstal, dan paket transitifnya |
| `omnitron sdk recover [--stack <name>]` | Pulihkan byte SDK yang dipertahankan dan pengikatan dependensi tanpa membangun ulang atau menginstal |

Setiap perintah menerima `--project-dir <path>`. Pilihan pengembang bersifat lokal pada mesin.
Watcher berjalan di latar depan `sdk dev`; menyimpan pilihan tidak
membuat watcher latar belakang. Biarkan perintah tersebut tetap berjalan atau lanjutkan kembali setelah keluar.

`recover` memerlukan transisi yang dipertahankan dengan kepemilikan file yang terverifikasi dan aplikasi sumber
yang berhenti. Dengan `--stack`, perintah ini juga memeriksa stack lokal yang disebutkan. Perintah ini
menolak menimpa suntingan atau output yang tidak terkait yang kepemilikannya tidak tercatat
sebelum build atau instalasi yang terputus. Pemulihan hanya mengembalikan byte dan pengikatan; ia
tidak memulai ulang aplikasi atau mensertifikasi kesiapannya. Periksa `sdk status`
dan status stack yang ditinjau sebelum melanjutkan pekerjaan.

Mulai Omnitron 0.4.9, `sdk status` juga memverifikasi input build Turbo saat ini,
produser Node native, dan digest output. Perintah ini melaporkan build saat ini hanya
jika nilainya cocok dengan titik pemeriksaan build yang tersimpan. Sumber atau dependensi yang berubah,
build yang tidak lengkap, atau titik pemeriksaan yang lebih lama memerlukan `sdk dev` untuk membangun ulang; inspeksi
tidak pernah menginstal, membangun, atau memulai ulang aplikasi.

Untuk stack yang menjalankan instalasi SDK registri yang terkonfirmasi, `sdk status --stack`
juga memverifikasi generasi aplikasi baru yang dihasilkan oleh rangkaian pembaruan runtime
`local-sync` yang diterima (menggunakan baseline `registrySdk` baca-saja
yang dilampirkan oleh `runtime update prepare` ketika `registeredPath` yang ditautkan mengarah ke
`root` fisiknya serta generasi yang melayani, ID owner, ID stop yang dipertahankan, dan
inventaris cocok di seluruh tahap prepare, admit, restore, dan accept). `registrySdk` merupakan
bukti baseline untuk `sdk status --stack` saja — ia tidak pernah mengubah tanda terima instalasi
atau mengotorisasi pemilihan, pemulihan, rekonsiliasi, atau migrasi SDK, dan
tidak dapat diterbitkan oleh rencana yang dibatalkan, rollback, stop/start biasa,
`preservationRenewal`, atau checkout yang berubah. Selama retensi SDK, baris progres
melaporkan file reguler yang selesai, tautan simbolis, dan MiB logis paling banyak sekali
setiap 2 detik (dan sekali pada `verify`). Kegagalan peninjauan peluncuran mengeluarkan diagnostik terstruktur
`[<code>]` (`native-probe-failed`, `infrastructure.preservation-blocked`,
`infrastructure-review-changed`, `infrastructure-review-unavailable`,
`infrastructure-review-invalid`, `infrastructure-review-required`), dan verifikasi checkout
menyebutkan `<project>/<stack>` yang terdampak sambil membedakan
`SDK consumer` vs `SDK rollback checkout (--previous)` serta perubahan yang belum di-commit
vs commit `scopedReview` yang tidak cocok.

Pemantauan SDK menggunakan Xec Loader untuk observasi sistem file. Mulai Omnitron 0.4.9, direktori yang dipantau dan file bersama mengikuti grafik tugas Turbo; input Turbo menentukan apakah suatu perubahan memerlukan build. Deklarasikan input build di Turbo, termasuk generator dan konfigurasi bersama. Root pemantauan yang tidak didukung atau tidak terbatas menghasilkan galat eksplisit. Penyimpanan atomik terdeteksi, perubahan digabungkan, dan suntingan yang dilakukan selama build diproses setelahnya. Output yang dihasilkan dan dependensi yang terinstal tidak memicu loop build ulang. Pembatalan menutup watcher dan menunggu build yang aktif selesai.
Lihat [pengembangan SDK lokal dan deployment registri](./releases.md#local-sdk-development-and-registry-deployments).

## Manajemen Proyek {#project-management}

Sebuah *proyek* adalah satu repositori dengan banyak stack bernama. Daftarkan repositori
sekali; konfigurasi subdirektori menyumbangkan stack ke owner tersebut. Lihat
[proyek dan stack](./projects.md) untuk komposisi dan konsolidasi yang aman.

| Perintah | Efek |
| ------- | ---- |
| `omnitron project add <name> <path>` | Daftarkan repositori sekali |
| `omnitron project configuration list <project>` | Tampilkan daftar sumber konfigurasi yang dimiliki |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Impor setiap stack sumber; `--registration` opsional mempertahankan namespace yang lebih lama |
| `omnitron project configuration detach <project> <name>` | Pulihkan sumber yang diimpor sebagai pendaftaran mandiri tanpa memulai ulang aplikasi |
| `omnitron project topology` (proyek opsional, `--stack <name>`) | Dependensi yang dikonfigurasi dan peringatan cakupan; mendukung `--json` global |
| `omnitron project list` (alias `proj list`) | Tampilkan daftar proyek yang terdaftar |
| `omnitron project remove <name>` | Batalkan pendaftaran (tidak menghapus file) |
| `omnitron project scan` | Pindai bootstrap aplikasi dan laporkan kebutuhan infrastrukturnya |

Alias: `omnitron proj` berfungsi sama seperti `omnitron project`.

## Manajemen stack {#stack-management}

*Stack* adalah environment bernama di dalam sebuah proyek (nilai umum:
`dev`, `staging`, `prod`). Stack membatasi cakupan deployment dan
infrastruktur ke subset aplikasi dalam proyek tersebut.

| Perintah | Efek |
| ------- | ------ |
| `omnitron stack list [-p project]` (alias `stacks list`) | Semua stack di seluruh proyek (filter dengan `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Membuat stack baru (`-t, --type local\|remote\|cluster`, default `local`; `-a, --apps` daftar nama yang dipisahkan koma atau `all`, default `all`) |
| `omnitron stack delete <project> <stack>` | Menghapus stack |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Status per aplikasi di dalam stack (serta opsi menunggu konfirmasi deployment jarak jauh) |
| `omnitron stack progress <project> [stack]` | Observasi transfer jarak jauh terbaru per stack, node, dan aplikasi, termasuk ID operasi dan ID rilis apa pun |
| `omnitron stack diagnose <project> <stack>` | Pemeriksaan prasyarat baca-saja dan perubahan yang direncanakan sebelum mulai |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | Pratinjau administrator atau konfirmasi atas [observasi kontainer yang dipertahankan](#revalidate-local) (`--checkout-restart` menjembatani backend lokal sebelumnya yang berasal dari sebelum adanya pemulihan restart gateway checkout). Membiarkan aplikasi tetap berhenti atau berjalan sesuai kondisi saat ditemukan. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Pratinjau administrator atau konfirmasi atas [muat ulang Lua gateway lokal](#reload-local-gateway) pada stack working-tree lokal yang sedang berjalan dengan kontainer yang dipertahankan (`--revalidate` memeriksa setelah restart Docker). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Tinjau perubahan gateway lokal setelah cold start tanpa meluncurkan aplikasi.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Mengambil rilis yang hilang dari store yang dikonfigurasi, memeriksa admisi target, dan men-stage arsip pada stack lokal atau jarak jauh |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Memulai stack. Rilis eksplisit menjadi pilihan lokal yang persisten. Startup berikutnya akan menggunakannya kembali. Dengan `--infrastructure preserve`, `--add-application` / `--return-expansion` menerapkan atau membalikkan ekspansi satu aplikasi. |
| `omnitron stack start <project> <stack> --working-tree [--infrastructure preserve --review <digest> --wait-healthy <1-3600>]` | Memulai stack lokal yang dihentikan dari sumber terdaftarnya dan menghapus pilihan rilisnya. Stack khusus rilis menolak opsi ini. Setelah penghentian `--keep-infrastructure` yang terkonfirmasi, menyertakan `--infrastructure preserve --review <digest> --wait-healthy <seconds>` akan menunggu dua observasi sehat yang berbeda dari generasi proses yang sama yang telah diakui (`stopOperationId` dan `infrastructureReview` dalam output `--json`; tidak kompatibel dengan `--dry-run`, `--release`, `--prepared`, `--reinstall`, `--allow-dirty`, dan `--deployment-review`). Jika balasan hilang atau timeout terjadi, periksa `omnitron stack status <project> <stack> --json` sebelum bertindak lagi. |
| `omnitron stack resume <project> <stack>` | Melanjutkan rilis yang dipertahankan pada node-node dalam penghentian klaster yang terkonfirmasi. Hasil parsial dan tidak terkonfirmasi akan keluar dengan kode nonzero. Periksa setiap node pada output `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Memeriksa setiap target dengan `--dry-run`. Perilaku default menghentikan aplikasi dan kontainer, sambil mempertahankan volume. Tambahkan `--keep-infrastructure` untuk menghentikan aplikasi sambil mempertahankan kontainer dan kepemilikan. Gunakan mode dan digest yang sama untuk eksekusi. |
| `omnitron stack runtime <project> <stack>` | Menampilkan detail runtime (kontainer, port) |

Penghentian pemeliharaan khusus aplikasi juga menonaktifkan pelanjutan aplikasi
otomatis dan mempertahankan rilis yang dipilih. Restart backend atau owner tidak
akan memulainya kembali; gunakan `stack start` secara eksplisit. Kedua mode
penghentian berbagi izin, peninjauan, pagar eksekusi, dan tanda terima per node
yang sama. Node jarak jauh lawas yang tidak dapat mengonfirmasi retensi akan
memblokir persiapan alih-alih menerima fallback yang bersifat merusak.
Lihat [penghentian stack terkonfirmasi](./projects.md#confirmed-stack-stops).

### Setelah restart Docker lokal {#revalidate-local}

Jika kontainer yang sama kembali sehat tetapi generasi yang diamatinya berubah,
administrator dapat meninjau bukti pada backend yang sedang berjalan. Ini
memerlukan stack lokal terdaftar yang memiliki infrastrukturnya sendiri, alokasi
yang dipertahankan, dan persetujuan startup preserve yang sudah ada.

```bash
omnitron --json stack revalidate sample dev
```

Bandingkan proyek, stack, ID kontainer, dan perubahan dalam pratinjau.
Periksa `data.launch` sebelum memutuskan apakah akan mengonfirmasi.

| Apa yang berubah? | `data.launch` | Efek konfirmasi |
| --- | --- | --- |
| Persetujuan masih cocok | `unchanged` | Persetujuan peluncuran yang tersimpan tetap berlaku. |
| Hanya observasi native yang berbeda | `renew` | Omnitron memperbarui persetujuan menggunakan observasi tersebut. |
| Peluncuran sebelumnya tidak dapat direproduksi dari bukti baru | `separate-review-required` | Pemantauan menerima observasi baru. Peluncuran yang tersimpan tetap tidak berubah. |

Jika startup memerlukan peninjauannya sendiri, periksa dengan
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Untuk mengonfirmasi, teruskan `data.digest` yang persis ke
`omnitron stack revalidate sample dev --review <digest>`. Perintah ini memeriksa
kontainer kembali. Kontainer pengganti atau perubahan owner, konfigurasi, atau
binding ingress akan memblokir konfirmasi. Tidak ada satu pun dari langkah ini
yang memulai aplikasi, menyediakan kontainer, memilih rilis, atau menjalankan
migrasi.

### Muat ulang modul Lua gateway lokal {#reload-local-gateway}

Pada stack working-tree lokal yang berjalan dan dimiliki secara independen
dengan kontainer gateway yang dipertahankan, administrator dapat meninjau dan
memuat ulang satu file `lua/*.lua` yang sudah ada (mode `0644`) yang berubah
di antara dua commit Git 40-karakter yang berbeda tanpa menghentikan aplikasi
atau mengganti kontainer.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

Pratinjau membaca kedua commit dari objek Git lokal, memverifikasi bahwa HEAD,
indeks Git, dan file yang terpasang secara langsung cocok dengan `--to`,
memvalidasi keempat mount gateway baca-saja (`nginx.conf`,
`docker-entrypoint.sh`, `maintenance.html`, `lua`), dan mengembalikan
`operation: "reload"` (atau `"adopt"` ketika muat ulang yang telah dikonfirmasi
sebelumnya hanya menunggu rekonsiliasi monitor) beserta `digest` SHA-256
64-karakter. Konfirmasi dengan `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Muat ulang menguji konfigurasi OpenResty, mencatat tanda terima intensi privat di
bawah `~/.omnitron/gateway-reloads/<container-id>/checkout.json`, mengirim satu
sinyal `HUP`, menunggu worker pengganti di bawah master yang sama, dan
memperbarui persetujuan start yang tersimpan hanya ketika `launch` bernilai
`renew`. Jika pengakuan RPC hilang selama konfirmasi, CLI keluar dengan kode
nonzero dengan `outcome: "unknown"` dan tidak mencoba ulang secara otomatis;
periksa stack dan pratinjau kembali sebelum mengambil tindakan lain.

Untuk stack lokal yang dinonaktifkan, gunakan `--retained-stop <uuid>` dengan penghentian `--keep-infrastructure` yang baru saja selesai (penghentian cold gateway di mana tidak ada monitor infrastruktur aktif yang berjalan akan menetapkan `coldGateway: true` pada `stack stop --keep-infrastructure --dry-run` dan memerlukan konfirmasi inventaris independen serta `--review <digest>` eksplisit, yang mencatat `retainedGatewaySha256`). `--revalidate` dan `--retained-stop` bersifat saling eksklusif, dan `--retained-stop` harus berupa UUID v4 huruf kecil. Periksa setiap ID kontainer yang dipertahankan, waktu mulai, dan hash Lua. Pertahankan commit dan UUID penghentian yang sama saat menambahkan `--review <digest>`. Pratinjau dan konfirmasi melaporkan `savedStart: null` dan `launch: "separate-review-required"`. Aplikasi tetap berhenti. Tanda terima gateway tidak mengotorisasi SDK, pencadangan, atau migrasi basis data.

### Mulai ulang dengan infrastruktur yang dipertahankan {#restart-with-preserved-infrastructure}

Untuk rilis yang dipertahankan, periksa startup pelestarian sebelum eksekusi:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Setelah penghentian yang ditinjau, gunakan digest yang dikembalikan untuk startup yang persis sama tersebut:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Startup pelestarian memeriksa ulang admisi rilis dan bukti infrastruktur native.
Langkah ini melewati penyediaan infrastruktur, penyiapan, migrasi, pengunggahan
statis, dan penyediaan environment; ketidakcocokan akan menolak startup.
Perubahan runtime atau jalur instalasi dapat membatalkan validitas digest
sebelumnya, sehingga memerlukan peninjauan baru.

`stack stop --keep-infrastructure` memilih kebijakan pelestarian secara
persisten. Startup biasa atau autostart tidak dapat menggantikannya secara
diam-diam dengan rekonsiliasi. `--infrastructure reconcile` eksplisit adalah
operasi penyediaan, penyiapan, dan migrasi yang ditinjau secara terpisah. Lihat
[kepemilikan infrastruktur](./infrastructure.md#infrastructure-ownership) untuk
batas tanggung jawab.

Sebelum startup pertama atau setelah mengubah environment:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Laporan yang sama muncul di bawah **Stacks → Diagnose** di Console. JSON
menyertakan `checkedAt`, `durationMs`, `status`, `checks` terstruktur, dan
cakupan `deferred` eksplisit. Kode keluar `0` berarti pemeriksaan prasyarat
lolos, kemungkinan disertai pembuatan/unduhan yang direncanakan; `1` berarti
pemblokir ditemukan; `2` berarti bukti tidak lengkap atau permintaan gagal.
Pemeriksaan prasyarat yang berhasil tidak menjamin migrasi basis data atau
startup aplikasi. Tidak ada penyediaan maupun migrasi yang dilakukan.

Pemeriksaan Docker lokal mencakup kepemilikan kontainer yang dideklarasikan,
perubahan spesifikasi, kesehatan, ketersediaan image dan named volume, bind
mount, serta konflik port host. Pemeriksaan host target jarak jauh tetap tidak
lengkap secara eksplisit; `infra inspect` dan `node check` menyediakan bukti
pelengkap. Konfigurasi proyek adalah konfigurasi yang dimuat oleh daemon; muat
ulang konfigurasi tersebut setelah menyunting file konfigurasi proyek.

### Pindahkan stack yang dihentikan ke node yang telah ditinjau {#move-a-stopped-stack}

| Perintah | Apa yang ditetapkannya |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Mengambil deklarasi deployment portabel pada mesin build yang memenuhi syarat. |
| `omnitron stack review-host-bindings <project> <stack>` | Membaca konfigurasi host publik dan digest unit untuk rilis dan penerima. |
| `omnitron host-config attest <profile>` dan `omnitron host-config receive <ticket>` | Mengatestasi konfigurasi privat yang terpasang dan mengotorisasi instalasi pasif berumur pendek pada penerima Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Memasang konfigurasi host yang telah ditinjau menggunakan tiket penerima. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Memeriksa subalamat mainnet Monero yang diterbitkan terhadap dompet menggunakan sidik jari bergaram yang dibaca dari input standar. |
| `omnitron stack select-placement <project> <stack> --from-node <id> [--release <id>] [--prepared <digest>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Meninjau rilis dan penerima dari stack yang dihentikan. Meneruskan digest yang dikembalikan ke `--review` akan mencatat penempatan tersebut (konfirmasi peluncuran dengan `stack confirm-start --journal-run <ids...>`). |

Keputusan penempatan mengidentifikasi tujuan. Verifikasi kesehatan runtime dan data aplikasi setelah peluncuran. [Siklus hidup rilis](./releases.md)

## Siklus hidup aplikasi {#app-lifecycle}

`omnitron watch` mengendalikan pengamatan sumber untuk satu aplikasi. Gunakan `omnitron watch status <app>` untuk memeriksa pendaftarannya (mencetak `Source build <state> · attempt <N> · accepted <N|none>` jika ada), `omnitron watch suspend <app>` untuk menahannya sementara proses berjalan, dan `omnitron watch resume <app> <receipt>` untuk memulihkan pendaftaran tersebut guna perubahan di masa mendatang.

Perintah-perintah ini menerima argumen `[app]`. Tanpa nama aplikasi,
perintah akan beroperasi pada **semua** aplikasi yang dikelola.

`start`, `stop`, dan `restart` hanya menghasilkan keluaran teks dan menolak `--json` serta
`OMNITRON_OUTPUT=json` sebelum memulai tindakan. Gunakan `omnitron list --json`
untuk mengamati status aplikasi yang dihasilkan secara terstruktur.

| Perintah | Efek |
| ------- | ------ |
| `omnitron start [app]` | Memulai aplikasi bernama melalui daemon yang sedang berjalan. Memulai seluruh armada juga dapat memulai daemon yang terhenti. |
| `omnitron stop [app] [-f]` | Menghentikan aplikasi yang dipilih. Berikan `--force` untuk meminta penghentian paksa. |
| `omnitron restart [app]` | Stop + start |
| `omnitron reload [app]` | Memuat ulang child yang diawasi secara berurutan untuk aplikasi bootstrap bernama, berhenti pada kegagalan child pertama, perubahan identitas, atau batas waktu kesehatan 30 detik. Aplikasi klasik akan dimulai ulang. Perintah massal saat ini memicu restart penuh. |

Gunakan nama aplikasi lengkap seperti `omnitron start project/test/api` atau `omnitron stop project/test/api` untuk membatasi permintaan pada satu grup proses. Aplikasi yang sudah ada menggunakan definisi peluncuran terdaftarnya, termasuk setelah pemuatan ulang proyek. Nama pendek yang digunakan bersama oleh dua stack mengharuskan operator memilih nama lengkapnya. Ketika handle terdaftar tidak ada, start dan restart menerima deklarasi dari proyek dan stack yang cocok. Jika perintah start bernama tidak dapat menjangkau daemon, perintah tersebut keluar dengan galat. Memulai daemon dengan `omnitron up` juga dapat memulai stack yang dikonfigurasi. Gunakan `omnitron stop all` untuk menargetkan setiap aplikasi yang dikelola. Operasi ini memerlukan daemon yang responsif. Selalu konfirmasi status aplikasi yang teramati dengan `omnitron list --json` setelah muncul pesan daemon tidak tersedia atau koneksi terputus alih-alih mencoba ulang secara membabi buta. Gunakan `omnitron down` untuk mematikan daemon secara eksplisit.

Perintah `stop` bernama mengendalikan grup proses saat ini; perintah ini **tidak** menyimpan
pengecualian aplikasi secara permanen dalam stack yang diaktifkan. Memulai stack berikutnya atau pemulihan saat boot
dapat menjalankan aplikasi tersebut kembali. Jangan gunakan tanda terima penghentian yang berhasil sebagai
jaminan bahwa port atau identitas beban kerja tetap tersedia untuk penggantinya.
`stack stop` mencatat maksud persisten untuk **seluruh stack**; ini bukan pengganti
untuk mengecualikan satu aplikasi sementara aplikasi saudaranya tetap aktif.
[Kontrak pemilik tercakup](./backend-handoff.md#owner-compatibility) menyediakan
pembatas tingkat rendah, tetapi siklus hidup per aplikasi publik belum mengekspos
jaminan tersebut.

## Informasi {#information}

| Perintah | Efek |
| ------- | ------ |
| `omnitron list` (alias `ls`) | Satu baris per aplikasi, lalu satu per proses topologi |
| `omnitron status` | Ringkasan menyeluruh daemon (aplikasi, uptime, leader, infra) |
| `omnitron config [--json]` | Mencetak konfigurasi ekosistem yang telah diselesaikan |
| `omnitron init [--force]` | Menulis proyek awal di direktori saat ini. Menimpa konfigurasi yang sudah ada memerlukan konfirmasi atau `--force` secara eksplisit. |
| `omnitron init --existing --check` | Melihat pratinjau deklarasi kerangka kerja dan konfigurasi untuk paket atau ruang kerja yang sudah ada. |
| `omnitron init --existing` | Menulis konfigurasi aplikasi dan stack kosong untuk pendaftaran. |

Membatalkan konfirmasi penimpaan dengan Ctrl+C mempertahankan konfigurasi yang ada dan keluar dengan status `130`. Penggantian noninteraktif memerlukan `--force`. Mulai Omnitron 0.4.15, `--automation`, `--database`, dan `--service` memilih kapabilitas independen untuk [proyek awal](./projects.md#choose-a-project) baru. Untuk ruang kerja yang sudah ada, ikuti [panduan pendaftaran](./projects.md#bring-an-existing-project).

**Membaca baris child pada `omnitron list`.** Setiap baris yang menjorok ke dalam adalah
satu entri dari topologi proses aplikasi, dan dua kolomnya menyampaikan
informasi yang tidak dapat diwakili oleh satu angka saja.

Entri pool — yang mendeklarasikan `instances > 1` — menjalankan beberapa
proses dan barisnya mencetak salah satu PID mereka, sehingga juga mencetak
jumlah worker aktifnya: `transform (worker) ×2`. Ketika jumlah tersebut
menyimpang dari yang dideklarasikan topologi, jumlahnya ditampilkan sebagai `×1/2`
berwarna kuning; `doctor` melaporkan penyimpangan yang sama sebagai temuan.

`RST` menampilkan `-`, bukan `0`, ketika tidak ada yang menghitung restart baris tersebut.
Supervisor menyimpan hitungan restart per child, sedangkan pool bukanlah
child supervisor, sehingga untuk baris pool jawaban yang akurat adalah bahwa hal tersebut
tidak dilacak. `0` akan membuat "tidak pernah di-restart" dan "tidak dihitung"
terlihat sama.

`UPTIME` adalah waktu aktif dari proses yang PID-nya dicetak di baris tersebut —
bukan waktu aktif aplikasinya. Child yang di-restart satu jam lalu di bawah aplikasi yang
sudah berjalan selama seminggu akan terbaca satu jam.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Perintah ini menggunakan kolektor terbatas yang sama dengan **System** di Console. Node bernama dikueri melalui mesh terautentikasi. JSON menyertakan target, waktu pengumpulan, kelengkapan, dan snapshot lengkap. Periksa `snapshot.unanswered` untuk kegagalan per kolektor. Kode keluar 1 menunjukkan pembacaan yang tidak tersedia, usang, atau parsial, atau jam host yang terlalu jauh di depan. JSON tetap memuat setiap pengukuran yang berhasil.

Memulai stack juga mengekspos hasilnya dalam format JSON. `outcome: "confirmed"` mensyaratkan stack yang berjalan, setiap aplikasi yang dilaporkan dalam kondisi online, dan tidak ada infrastruktur atau node yang hilang. Balasan parsial menyertakan sumber daya yang terdampak dan menetapkan kode keluar 1. Batas waktu transport membuat hasilnya belum terkonfirmasi. Periksa stack dan riwayat deployment sebelum mengulangi permintaan.

## Pemantauan {#monitoring}

Mode residen menggunakan layanan owner dan backend guardian yang independen. Lihat [penggantian backend](./backend-handoff.md#independent-os-supervision) untuk persiapan, pemulihan crash, cakupan sistem, dan batasan kegagalan owner.

### `omnitron logs [app]` {#omnitron-logs-app}

Memantau log secara langsung. Kosongkan `[app]` untuk membaca log daemon itu sendiri.

| Opsi | Efek |
| ------ | ------ |
| `-f, --follow` | Mengalirkan entri baru |
| `-n, --lines <N>` | Menampilkan N entri terakhir (bawaan `50`) |
| `-l, --level <lvl>` | Tingkat keparahan minimum untuk `trace`, `debug`, `info`, `warn`, `error`, atau `fatal`. Gunakan `unknown` atau tingkat yang didefinisikan aplikasi untuk pencocokan persis. |
| `-g, --grep <pattern>` | Memfilter berdasarkan regex pesan |
| `--file` | Membaca dari berkas log (fallback otomatis saat daemon offline) |
| `--status` | Menampilkan status penangkapan lokal, antrean persisten, dan commit basis data |
| `--node <name-or-id>` | Membaca rekaman yang direplikasi dari satu node jarak jauh terdaftar; tidak pernah fallback ke berkas lokal |

Gunakan handle aplikasi lengkap untuk diagnostik produksi:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` menyelesaikan nama node atau awalan ID unik melalui registri dan menggunakan
kontrak `OmnitronLogs.streamLogs` yang sama seperti Console. `--node` dan `--file`
saling eksklusif. Kosongkan `--node` untuk mesin lokal. Keluaran JSON mencatat
sumber dan node; hasil kosong tidak membuktikan bahwa tidak ada permintaan yang terjadi.

### `omnitron monit` {#omnitron-monit}

Dasbor terminal interaktif yang menampilkan status per proses secara langsung, CPU, memori RSS,
dan jumlah restart. Tekan `q` untuk keluar; menolak `--json`.

### `omnitron health [app]` {#omnitron-health-app}

Laporan kesehatan komposit daemon dan aplikasi dari indikator `titan-health`.
Kosongkan `[app]` untuk ringkasan daemon lengkap; mendukung `--json` dan keluar dengan kode bukan nol
saat status keseluruhan menurun atau tidak sehat.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Snapshot CPU, memori, latensi, penghitung RPC, dan konfirmasi penyimpanan metrik
(`storage.status`) saat ini. Mendukung `--json`.

| Opsi | Efek |
| --- | --- |
| `--local-postgres-waits` | Memeriksa wait agregat, penghitung tabel, `databaseBytes` seluruh basis data, ukuran relasi (`metrics_samples`, `logs`, `sync_ingested`), serta ukuran/pemindaian indeks `metrics_samples` menggunakan profil PostgreSQL control-plane lokal |

### `omnitron telemetry reset` {#telemetry-reset}

Administrator dapat mengatur ulang metrik dan log operasional secara terpisah di CLI atau Console.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Administrator dapat melihat pratinjau ukuran riwayat yang dipilih dengan `--dry-run` (bawaan). `--scope` menerima `metrics`, `logs`, atau `both`. `--review` dan `--receipt` memerlukan UUID v4 huruf kecil dan tidak dapat digabungkan satu sama lain maupun dengan `--dry-run`; flag `--scope`, `--review`, atau `--receipt` yang duplikat serta argumen posisional berlebih akan ditolak. Pengaturan ulang akan menghapus riwayat tersebut secara permanen untuk semua aplikasi di basis data PostgreSQL controller (`public.metrics_samples` dan/atau `public.logs`), termasuk salinan yang disinkronkan. Rekaman audit, tanda terima sinkronisasi, berkas log, cadangan, dan basis data jarak jauh tetap utuh. Entri yang sedang antre atau entri baru dapat muncul setelah pengaturan ulang.

Konfirmasikan sekali dengan `--review <uuid>` pada sesi dan cakupan yang sama dalam waktu dua menit. Kegagalan validasi pra-mulai melaporkan `outcome: "not-started"`. Jika respons konfirmasi hilang, CLI keluar dengan status `1` dan mengembalikan `{ scope, outcome: "unknown", receiptCommand }`; periksa `--receipt <uuid>` dengan cakupan yang sama alih-alih mengulangi pengaturan ulang.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Memeriksa kesehatan yang dilaporkan aplikasi, kesiapan yang dideklarasikan, dan ketersediaan HTTP/TCP.
Proses yang berjalan atau HTTP 200 tidak dapat menimpa pemeriksaan aplikasi yang gagal. Tanpa nama
aplikasi, pemeriksaan mencakup setiap aplikasi lokal dan infrastruktur stack yang dideklarasikan.

Gunakan `omnitron --json health-check [app]` untuk laporan terstruktur yang sama. Baik
mode manusia maupun JSON keluar dengan status 1 ketika ada pemeriksaan yang menurun atau tidak sehat;
keluaran JSON mempertahankan masing-masing pemeriksaan beserta alasannya.

### `omnitron discover` {#omnitron-discover}

Memindai kontainer Docker lokal dan host SSH terdaftar melalui
`OmnitronDiscovery.scanAll` untuk menemukan proses dan kontainer yang dikelola Omnitron
yang belum dilacak di registri. Berguna saat mengadopsi armada yang sudah ada.

## Penskalaan {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Mengubah ukuran satu pool proses yang dideklarasikan dalam aplikasi bootstrap yang sedang berjalan. Nama
proses wajib diisi; aplikasi klasik dan proses singleton tidak dapat diubah ukurannya.
Jumlahnya harus berupa bilangan bulat aman positif. Pool tetap menerima 1 hingga nilai
`maxInstances` yang dikonfigurasi (ukuran yang dideklarasikan jika tidak ada nilai maksimum yang dikonfigurasi).
Pool otomatis mempertahankan ukuran awal yang dideklarasikan sebagai nilai minimum dan menggunakan nilai
maksimum yang dikonfigurasi, atau empat kali ukuran awalnya jika dihilangkan.

Perintah ini mengubah keanggotaan runtime hingga restart berikutnya. Ini tidak menulis ulang konfigurasi
aplikasi; restart mengembalikan ukuran yang dideklarasikan, dan penskalaan otomatis tetap
aktif. Hasilnya melaporkan jumlah teramati dari pool yang dipilih. Untuk agen,
`omnitron --json scale <app> <count> --process <name>` mengembalikan permintaan,
pengamatan, dan `lifetime: "until-restart"`. Jika permintaan yang dikirim mengalami batas waktu atau
hasilnya tidak diketahui, periksa pool tersebut sebelum mencoba ulang.

Owner harus mengumumkan `processPoolResize@1`. Owner versi lama menolak permintaan
tanpa mengubah aplikasi. Memperbarui backend saja tidak menambahkan kapabilitas ini
ke owner yang sedang berjalan.

## Diagnostik {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Satu pemindaian menyeluruh atas seluruh instalasi, melaporkan masalah
beserta bukti yang mengidentifikasinya dan perintah untuk
memperbaikinya.

Perintah ini membaca basis data secara langsung alih-alih melalui
daemon, karena daemon yang skemanya hilang tetap dapat menjawab RPC
dengan sempurna.

**Yang diperiksa.** Setiap `id` temuan diawali dengan area asalnya,
sehingga tabel berikut merupakan daftar yang sama dengan yang digunakan
oleh output:

| Area | Yang diperiksa |
| ---- | -------------- |
| `daemon` | Apakah daemon merespons, seberapa cepat, apakah baru saja dimulai ulang, dan apakah sedang mengagregasi metrik |
| `app` | Aplikasi terkelola beserta sub-prosesnya, serta port yang diklaim terhadap port tempat aplikasi tersebut merespons |
| `disk` | Ruang kosong pada filesystem instans serta kesehatan RAID atau NVMe Linux. [Periksa peringatan penyimpanan](./diagnostics.md#host-storage-health). |
| `infra` | Kontainer infrastruktur, kesegaran probe bawaannya (`infra.health-probe`), margin kapasitas penyimpanan/MinIO dan cakupan kebijakan job (`infra.minio-capacity`, `infra.storage-reserve`, `infra.storage-job`, `infra.volume-capacity`, `infra.volume-comparison`), port yang dipublikasikan, serta kontainer yang terlepas dari stack |
| `db` | Keterjangkauan, tabel yang dibutuhkan daemon, migrasi yang tertunda, serta ukuran/pembengkakan tabel pada `public.logs` dan `public.metrics_samples` (termasuk usia baris tertua dan panduan untuk pratinjau `omnitron telemetry reset --scope <metrics\|logs> --dry-run`) |
| `build` | Sumber yang lebih baru daripada output build-nya, sumber yang belum pernah di-build, dan daemon yang lebih lama daripada build yang sedang dijalankannya |
| `webapp` | Apakah konsol sedang disajikan dan apakah proxy-nya dapat menjangkau daemon |
| `logs` | Satu pesan yang mendominasi error hari ini; pengulangan yang mendominasi meskipun tidak ada satu pesan tunggal yang dominan; baris yang tersimpan dua kali; operasi yang dicoba ulang tanpa batas |
| `alerts` | Aturan peringatan yang aktif namun ekspresinya tidak akan pernah terpicu |
| `metrics` | Apakah ada pembacaan CPU atau memori yang masuk sama sekali |
| `project` | Konfigurasi setiap proyek yang terdaftar, dibaca dari file alih-alih dari daemon |
| `auth` | Metode RPC mana yang merespons tanpa kredensial, dan apakah daemon dapat dijangkau dari luar host ini |
| `doctor` | Pemeriksaan yang gagal karena masalahnya sendiri, sehingga celah pemeriksaan tidak pernah tersembunyi |

| Opsi | Efek |
| ---- | ---- |
| `--json` | Output yang dapat dibaca mesin (lihat di bawah) |
| `--volumes-only` | Memeriksa volume yang terpasang sesuai permintaan (dikelompokkan berdasarkan sidik jari soket, perangkat, dan ID filesystem, mendeteksi `capacityVaries`) |
| `--compare-volumes <file>` | Membandingkan observasi volume yang terpasang saat ini terhadap snapshot JSON `--volumes-only` yang tersimpan |
| `--storage-job <file>` | Memeriksa JSON `StorageJobPolicy` lokal (`<= 128 KiB`, dimiliki oleh pemanggil, tanpa link/penulisan grup/publik; saling eksklusif dengan `--compare-volumes`) terhadap `OmnitronInfra.observeStorage()` tanpa mencadangkan ruang atau memverifikasi penulisan (`data.jobCoverage`, `writeVerified: false`, temuan `infra.storage-job` pada cakupan yang tidak lengkap) |

Kode keluar bernilai `1` ketika ada temuan dengan tingkat keparahan
`error`, sehingga dapat berfungsi sebagai gerbang CI.

**Arti dari "tidak ada masalah yang ditemukan".** Pemeriksaan yang
tidak dapat dijalankan dilaporkan secara terpisah dari pemeriksaan yang
berjalan dan tidak menemukan apa pun:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Basis data yang tidak dapat dijangkau akan menggagalkan lima
pemeriksaan sekaligus, dan daemon yang tidak merespons akan menggagalkan
tujuh pemeriksaan. Tanpa bagian tersebut, celah yang tersembunyi dan
hasil yang bersih akan mencetak output yang identik, padahal keduanya
mengarahkan operator ke arah yang berlawanan.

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

`ok` berarti "tidak ada yang ditemukan"; `complete` berarti "semuanya
telah diperiksa". Gerbang yang hanya membaca `ok` tidak dapat
membedakan instalasi yang sehat dari instalasi yang belum diperiksa.

Setiap temuan membawa `id` yang stabil — `db.unreachable`,
`app.port-unreachable`, `infra.detached`, `build.stale-sources`,
`auth.anonymous-surface`, `logs.retry-loop`,
`project.config-unloadable`, dan sebagainya. Entri `skipped` menyebutkan
id yang akan dilaporkan oleh pemeriksaannya, atau `prefix.*` jika suatu
pemeriksaan melaporkan beberapa id.

`project.config-unloadable` penting untuk diketahui sebelum Anda
membutuhkannya: daemon menolak untuk mulai terhadap konfigurasi yang
tidak dapat dimuatnya, alih-alih mulai tanpa aplikasi apa pun, sehingga
temuan ini adalah hal yang sama dengan yang akan dilaporkan oleh
kegagalan `omnitron up` di direktori proyek tersebut. Pemeriksaan ini
membaca file secara langsung alih-alih bertanya kepada daemon, karena
daemon yang memegang konfigurasi yang dimuatnya berjam-jam lalu tidak
dapat memberi tahu Anda bahwa file tersebut telah disunting sejak saat
itu.

### `omnitron storage roots` {#omnitron-storage-roots}

Pratinjau atau simpan identitas filesystem lokal instans (`device` + `inode`)
untuk pencadangan batch penyimpanan pengontrol opsional (dapat diisi awal melalui
`OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT`, dan
`OMNITRON_STORAGE_SCRATCH_ROOT`):

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

Tambahkan `--native` untuk menargetkan host lokal native secara langsung. Pada
master daemon terkelola dengan root virtual yang dikonfigurasi, root ini juga
mengaktifkan [perlindungan cadangan metrik pengontrol](./observability.md#virtual-host-reserve-protection).
Lihat [Root penyimpanan dan pencadangan batch](./infrastructure.md#storage-roots-and-batch-reservations).

### `omnitron inspect <app>` {#omnitron-inspect-app}

Diagnostik mendalam untuk sebuah aplikasi — layanan yang diekspos,
rincian memori, dan permintaan yang tertunda.

| Opsi | Efek |
| ---- | ---- |
| `--graph` | Merender grafik dependensi DI langsung alih-alih memori/layanan |
| `--format <mermaid|dot|json>` | Format grafik (bawaan `mermaid`) |
| `--focus <token>` | Membatasi grafik ke satu token beserta closure-nya |
| `--direction <ancestors|descendants|both>` | Arah closure (bawaan `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Memanggil metode RPC pada aplikasi terkelola:

```bash
omnitron exec api users findById u_42
```

Argumen diurai sebagai JSON jika terlihat seperti JSON; jika tidak,
diperlakukan sebagai string.

### `omnitron env <app>` {#omnitron-env-app}

Menampilkan variabel lingkungan yang telah diresolusi untuk sebuah aplikasi
(setelah menggabungkan override proyek, stack, dan per-aplikasi) dengan nilai
rahasia yang disamarkan secara bawaan. Mendukung `--json`.

| Opsi | Efek |
| --- | --- |
| `--reveal` | Menampilkan nilai rahasia dalam teks biasa (khusus `admin`; memanggil `OmnitronDaemon.revealEnv` dan mencatat entri di jejak audit) |

## Daemon jarak jauh {#remote-daemons}

Gunakan [pemeriksaan peran dan proses](#check-a-running-node) yang sama untuk node lokal maupun jarak jauh.

| Perintah | Efek |
| -------- | ---- |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Mendaftarkan remote (port bawaan `9700`) |
| `omnitron remote remove <alias>` | Menghapus pendaftaran |
| `omnitron remote list` | Menampilkan daftar remote yang terdaftar |
| `omnitron remote status <alias\|uuid> [--health]` | Memeriksa peran yang berjalan, observasi pemilik, dan proses aplikasi berdasarkan alias atau UUID node terdaftar yang persis (berikan `--health` untuk menyertakan kesehatan daemon/aplikasi saat ini dengan kode kegagalan terbatas) |

## Operasi armada {#fleet-operations}

Mengagregasi di seluruh semua remote (dan daemon lokal).

| Perintah | Efek |
| -------- | ---- |
| `omnitron fleet status` | Status di seluruh armada |
| `omnitron fleet health` | Kesehatan di seluruh armada |
| `omnitron fleet metrics` | Metrik teragregasi di seluruh armada |
| `omnitron fleet list` | Menampilkan daftar anggota armada beserta kesegaran heartbeat dan revisi placement-hold yang aktif |
| `omnitron fleet drain <member-id> [--apply]` | Pratinjau (bawaan) atau menempatkan placement hold pada endpoint persis; proses yang berjalan tetap aktif |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | Pratinjau atau menghapus placement hold ketika anggota memiliki heartbeat yang segar (`<= 30s`) dan revisi yang cocok |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | Pratinjau atau menghapus placement hold pada anggota yang offline dan menandainya offline (`admin`) |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | Memverifikasi kumpulan aset statis lokal yang sebelumnya dipublikasikan terhadap byte permintaan dan tanda terima yang tersemat |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | Mengamati transisi sistem Linux langsung dan pratinjau boot rollback yang tersimpan tanpa menghentikan beban kerja |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | Menjalankan atau memeriksa transisi sistem Linux (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `observe-external`, `status`); `observe-external` memerlukan `--review <sha256>` dari digest tanda terima `runtime update status --journal` yang diterima host untuk merekonsiliasi instalasi langsung yang diselesaikan secara independen pada rencana schema-5 yang belum dicoba |
| `omnitron fleet rollout system-seal <review\|seal\|observe> <inboxId> --manifest <sha256> --recipient-review <sha256> --revision <n> --host-review <sha256> --operator-inbox <uuid> --operator-manifest <sha256> --operator-recipient <sha256> [--seal-review <sha256>]` | Menyegel persiapan Linux langsung yang belum dikonfirmasi melalui operator terverifikasi independen tanpa memulai penggantian |
| `omnitron fleet rollout system-revalidate <review\|apply\|observe> <inboxId> --manifest <sha256> --recipient-review <sha256> --revision <n> --host-review <sha256> --operator-inbox <uuid> --operator-manifest <sha256> --operator-recipient <sha256> --seal-review <sha256> --renewal-inbox <uuid> --renewal-manifest <sha256> --renewal-recipient <sha256> [--revalidation-review <sha256>]` | Meninjau, menerapkan sekali, atau mengamati pembaruan sekali pakai dari pemilihan peluncuran stack yang dipertahankan dan tersegel melalui operator pembaruan independen |
| `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> --manifest <sha256> --review <sha256> --inspector <uuid> --inspector-manifest <sha256> --inspector-review <sha256> [--completion <sha256>]` | Menyelesaikan atau memeriksa instalasi penerima pasif yang belum terselesaikan menggunakan inspektur terinstal independen |
| `omnitron fleet rollout user-enrollment <file>` | Memeriksa manajer pengguna Linux yang terdaftar secara baca-saja sebelum menyusun `userDeploymentPolicy` |
| `omnitron fleet rollout user-operator <file> [--review <digest>] [--inspect]` | Menempatkan atau memeriksa arsip operator manajer pengguna Linux yang telah ditinjau tanpa aktivasi |
| `omnitron fleet rollout user-pair-prepare <file> --review <digest>` | Mengamati manajer pengguna Linux yang terdaftar dan mengembalikan rencana untuk persetujuan terpisah |
| `omnitron fleet rollout user-pair-import <file> --review <digest> [--inspect]` | Mengirimkan rencana manajer pengguna yang telah ditinjau ke penerima terdaftarnya tanpa menerapkannya |
| `omnitron fleet rollout user-pair <operation> --command-id <digest>` | Mengeksekusi sekali (`execute`) atau mengamati (`observe`) perintah manajer pengguna persis yang telah disetujui |

Untuk sistem Linux terdaftar, ikuti [pengiriman dan transisi](./cluster.md#linux-system-delivery).
Untuk aset aplikasi, lihat [penyiapan dan publikasi gateway](./releases.md#prepare-gateway).

## Klaster (pemilihan leader) {#cluster-leader-election}

| Perintah | Efek |
| -------- | ---- |
| `omnitron cluster status` | Otoritas terkonfirmasi, alasan, kesegaran lease, epoch, dan operasi yang dibatasi penerima. Mendukung `--json` |
| `omnitron cluster step-down` | Melepaskan lease saat ini sebagai administrator |

Operasi klaster memerlukan `cluster.enabled: true` di konfigurasi
daemon.

## Secret (terenkripsi saat disimpan) {#secrets-encrypted-at-rest}

| Perintah | Efek |
| ------- | ------ |
| `omnitron secret set <key>` | Menyimpan secret menggunakan input terminal tersembunyi atau stdin |
| `omnitron secret set <key> --stdin` | Input stdin eksplisit untuk otomatisasi |
| `omnitron secret get <key>` | Membaca secret yang telah didekripsi |
| `omnitron secret list` | Menampilkan daftar semua kunci (nilai disembunyikan) |
| `omnitron secret delete <key>` | Menghapus secret |
| `omnitron secret sync-probe-netrc <name> --key <key>` | Mewujudkan atau merotasi `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` di dalam `0700`) secara atomik dari satu secret JSON vault `{ "user", "password" }` untuk [pemeriksaan kesehatan JSON-RPC terbatas](./infrastructure.md#bounded-jsonrpc-probes) |

`secret sync-probe-netrc` terhubung ke pengendali lokal aktif yang dipilih,
melakukan satu pembacaan vault, memvalidasi `<name>` (`^[a-z0-9][a-z0-9_-]{0,62}$`) dan
token kredensial ASCII yang dapat dicetak (menolak `"`, `#`, `\`, dan `:` pada `user`),
menserialisasi penulis konkuren melalui direktori staging `0700` `.{name}.pending`,
melakukan `fsync` pada file dan direktori induknya, lalu mengganti nama `health.netrc`
secara atomik ke tempatnya. Perintah ini menolak symlink, hardlink, file tidak terkelola, mode/UID yang salah, atau
ukuran > 4096 byte; penulis yang terhenti di tengah jalan meninggalkan `.{name}.pending` yang memblokir
sinkronisasi baru hingga operator memverifikasi proses keluar dan membersihkan staging. Mount direktori
induknya secara read-only ke dalam kontainer daripada me-mount file-nya secara langsung.

Daemon menyimpan amplop terenkripsi di penyimpanan status SQLite miliknya;
`~/.omnitron/secrets.enc` yang sebelumnya digunakan merupakan sumber migrasi lama. Daemon yang berjalan memiliki hak penuh atas
penulisan ke vault. Penulisan RPC yang ditolak tidak pernah melakukan fallback dengan mengubah file miliknya.

Kosongkan nilai untuk memasukkannya tanpa gema di terminal, atau berikan dari sumber
aman melalui stdin. Input dibatasi hingga 64 KiB; satu karakter LF atau CRLF terakhir dihapus.
Input kosong dan sumber posisional/`--stdin` yang saling bertentangan ditolak. Nilai posisional
tetap kompatibel, tetapi memunculkan peringatan karena riwayat shell dan argumen
proses dapat mengeksposnya. `secret get` secara sengaja mencetak nilainya; gunakan
hanya ketika output tersebut memang diinginkan.

Simpan referensi di konfigurasi proyek, misalnya
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Referensi membatasi
aplikasi mana yang menerima nilai tersebut. Jangan menempatkan kredensial di file sumber,
bundel frontend, atau argumen perintah. Enkripsi saat disimpan tidak menghilangkan
kebutuhan untuk melindungi frasa sandi vault, cadangan status, dan akun host.

Deployment jarak jauh mengirimkan konfigurasi yang sudah di-resolve dan environment migrasi melalui
saluran stdin SSH milik Xec, alih-alih menyematkan kredensial dalam argumen perintah.
Lease deployment yang ada tetap memagari operasi tersebut. Konfigurasi node
diwujudkan dalam file privat (0600) sehingga aplikasi dapat restart secara independen
dari pengendali; administrator host tersebut dapat membacanya. Output migrasi
menggunakan redaktor diagnostik umum, tetapi aplikasi tetap harus menghindari pencetakan
nilai secret itu sendiri. Migrasi yang gagal atau terhenti tidak diulang secara otomatis:
periksa ledger-nya sebelum memutuskan apakah akan menjalankannya lagi.

## Deployment {#deployment}

### Deployment proyek — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` mengeksekusi pipeline deployment satu langkah yang terdaftar
(diperiksa terhadap `OMNITRON_DEPLOYMENT_TARGET` — lihat
[Verifikasi tanda terima deployment](./releases.md#deployment-target)) atau
penggantian rilis immutable native yang telah ditinjau:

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

Anda juga dapat men-deploy atau melakukan rollback rilis yang telah dibangun secara langsung melalui
`omnitron stack start <project> <stack> --release <id>`. Kembali ke rilis sebelumnya
menggunakan alur kerja tinjauan yang sama dengan ID sebelumnya. Untuk stack lokal,
lihat [Sematkan stack lokal](./releases.md#pin-a-local-stack).

`omnitron deploy app` dan `omnitron rollback` merupakan penolakan yang dipertahankan: keduanya keluar
dengan status bukan nol tanpa mengubah aplikasi karena jalur per-aplikasi sebelumnya tidak dapat
memasang versi yang diminta maupun memulihkan artefak yang lebih lama.
Mutasi RPC terkait juga menolak sebelum perubahan database atau proses dilakukan.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Membangun artefak aplikasi tanpa mengirimkannya atau menjalankannya. Untuk membangun rilis
dengan commit sumber, manifes, dan gate, gunakan `omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Menampilkan alamat onion hidden-service Tor untuk setiap kontainer Tor di mesin ini,
atau mempersempit ke satu `[project]` dan `[stack]` tertentu. Mendukung opsi global `--json`.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Infrastruktur {#infrastructure}

Mengelola kontainer infrastruktur (Postgres / Redis / MinIO /
kustom) yang diprovisikan per `omnitronConfig.infrastructure` milik aplikasi.

| Perintah | Efek |
| ------- | ------ |
| `omnitron infra up` | Memprovisikan dan memulai semua layanan infra |
| `omnitron infra down` | Menghapus kontainer yang dimiliki oleh konfigurasi mandiri saat ini dan mempertahankan volumenya. Opsi lama `--volumes` ditolak. |
| `omnitron infra status [--stack <project>/<stack>]` (alias `infra ps`) | Memeriksa host ini, atau me-resolve stack terdaftar dan menampilkan kontainer lokalnya atau pengamatan per-node jarak jauh. [Membaca inventaris](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Melihat log untuk satu atau semua layanan infra |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Membuka shell PostgreSQL milik stack lokal atau menjalankan SQL satu kali. Perintah ini mengembalikan status keluar klien. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Membuka shell Redis milik stack lokal atau mengeksekusi perintah Redis di database yang dipilih. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Dengan `--stack`, meninjau (`--dry-run`), mengeksekusi (`--review` + `--request-id` setelah menghentikan aplikasi dengan `--keep-infrastructure`), atau memeriksa (`--status`) migrasi melalui pemilik stack terdaftar (`OmnitronProject`); tambahkan `--release <id> --ledger <file>` untuk migrasi rilis lokal yang telah disiapkan dengan ledger per-program. Tanpa `--stack` pada ekosistem mandiri, menjalankan skrip workspace `pnpm run migrate` sesuai urutan dependensi. Lihat [Migrasi database](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Membuat ulang kontainer yang dimiliki menggunakan volume yang sudah ada. |

Mutasi infrastruktur langsung memerlukan instalasi mandiri. Untuk proyek yang mendeklarasikan stack bernama, gunakan siklus hidup proyek dan stack untuk memprovisikan atau menghapus kontainer. Node yang terdaftar memerlukan admisi melalui protokol siklus hidup klaster. Operasi kontainer langsung memverifikasi kepemilikan dan menggunakan ID Docker yang teramati sebelum penghapusan.

## Pipeline (otomatisasi Xec) {#pipelines-xec-automation}

| Perintah | Efek |
| ------- | ------ |
| `omnitron pipeline check <file>` | Memvalidasi definisi JSON dan graf dependensinya secara offline |
| `omnitron pipeline list` | Menampilkan daftar semua pipeline |
| `omnitron pipeline show <id>` | Memeriksa satu definisi dan revisinya saat ini |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Membuat definisi JSON, atau mengganti revisi yang telah ditinjau tanpa menimpa pengeditan konkuren |
| `omnitron pipeline run <id> --prepare [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Menyimpan permintaan yang telah ditinjau secara stabil tanpa mengeksekusinya |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Mengklaim dan memulai permintaan yang telah disiapkan satu kali |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Melanjutkan checkpoint yang telah ditinjau tanpa mengulang pekerjaan yang sudah selesai |
| `omnitron pipeline reconcile <runId>` | Memeriksa tanda terima peluncuran jarak jauh tanpa mengirimkan pekerjaan baru |
| `omnitron pipeline run <id> [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Membaca revisi saat ini dan mengirimkannya untuk dieksekusi |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Memeriksa langkah, percobaan, status, hasil per-langkah `· remote command <unconfirmed\|completed>`, peringatan pekerjaan jarak jauh pada eksekusi berstatus `cancelling`/`cancelled`/`interrupted`, output yang disimpan, dan verifikasi tanda terima shell opsional |
| `omnitron pipeline cancel <runId>` | Meminta pembatalan dan menunggu eksekusi yang dimiliki (memperingatkan untuk memverifikasi pekerjaan jarak jauh sebelum mencoba lagi; mencetak `status` dan memperingatkan tentang langkah `unconfirmed`; jika balasan RPC hilang atau gagal, membaca `getRunStatus` dan mengeluarkan `{ runId, outcome: 'unconfirmed', observedStatus }` dengan kode keluar `1`) |

Semua metode RPC pipeline memerlukan `admin`. Parameter adalah data, bukan substitusi sumber. Eksekusi yang gagal, dibatalkan, dan terhenti menghasilkan kode keluar perintah status yang bukan nol. Lihat [Otomatisasi Xec](./automation.md) untuk definisi, batasan, dan perilaku pemulihan.

## Pencadangan {#backups}

| Perintah | Efek |
| -------- | ---- |
| `omnitron backup create [database]` | Cadangkan satu database, atau setiap database stack yang diprovision secara lokal tanpa argumen |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Tangkap isi objek saat ini dari satu bucket |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Tangkap identitas onion dari satu stack |
| `omnitron backup full` | Kunjungi database stack, bucket MinIO yang dideklarasikan, kunci Tor, dan status daemon di host ini |
| `omnitron backup list` | Tampilkan daftar cadangan beserta ID, stack, target, dan bucket-nya |
| `omnitron backup restore <id>` | Pulihkan ke asal yang tercatat |
| `omnitron backup schedule <target> <cron>` | Jadwalkan satu database, `all` database, atau siklus `full` |
| `omnitron backup schedules` | Tampilkan jadwal yang dikonfigurasi, hasil terbarunya, dan eksekusi berikutnya |
| `omnitron backup unschedule <target>` | Hapus jadwal |

Untuk mengecualikan satu database lokal dari siklus `all` atau `full` yang berulang, konfigurasikan
[pengecualian database terjadwal](./configuration.md#scheduled-database-exclusions)
pada daemon yang memiliki jadwalnya. `omnitron backup schedules` mengidentifikasi
database yang hanya tersedia untuk pencadangan manual. Output JSON-nya menyertakan
`scheduledDatabaseExclusions` yang dimuat dan `excludedDatabases` untuk setiap siklus. Perintah manual
`omnitron backup create catalog/dev/cache` tetap mengambil database yang dipilih.

Gunakan project dan stack secara eksplisit untuk pencadangan resource. Infrastruktur yang dipertahankan
saat penulis aplikasi dihentikan tetap dapat dialamatkan. Daemon memverifikasi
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

Siklus `full` melaporkan setiap target secara independen, termasuk inventaris bucket
yang tidak dideklarasikan dan kegagalan. Siklus ini mencakup resource yang diprovision pada daemon penerima;
ia tidak secara otomatis menghubungi daemon jarak jauh. Inventaris bucket MinIO berasal
dari `buckets` yang dideklarasikan oleh stack. Pengambilan artefak eksplisit dapat menyebutkan
bucket lain pada layanan terprovision yang sama.

Isi objek dialirkan melalui pipeline pencadangan bersama dengan konkurensi terbatas.
Setiap operasi memiliki direktori kredensial privat; kredensial tidak muncul di
argumen perintah host. Snapshot dipublikasikan hanya setelah transfer dan validasi
arsip. Perubahan inventaris selama penyalinan, nama objek yang tidak didukung, dan nama
yang bertabrakan pada sistem file portabel menyebabkan kegagalan eksplisit.

Arsip objek ini mempertahankan byte saat ini, bukan riwayat versi S3, kebijakan,
metadata objek, atau tag. Siklus penuh bukanlah snapshot atomik lintas layanan.
Hentikan sementara penulis saat konsistensi aplikasi diperlukan. Pemulihan menimpa
kunci yang diarsipkan, membiarkan kunci lain tetap utuh, dan memerlukan bucket yang sudah ada. Jika pemulihan
terhenti, rekonsiliasi tujuan sebelum melanjutkan penulis.

Dump database menggunakan file staging privat dan satu batas waktu untuk proses lokal,
kompresi, penulisan file, dan publikasi. Anggaran transfer database default adalah
30 menit per dump atau pemulihan. Konfigurasikan pada setiap daemon, seperti yang dijelaskan dalam
[kebijakan pencadangan database](./configuration.md#database-backup-policy). Tujuan
dibuat secara eksklusif; file yang sudah ada tidak pernah ditimpa. Isi file dan
direktori penampungnya disinkronkan sebelum publikasi yang berhasil diakui. Jika publikasi
atau pengindeksan tidak dapat dikonfirmasi, tujuan yang lengkap tetap dipertahankan dan error
menyebutkan file serta ketidakpastian tersebut. Periksa jalur tersebut dan indeks cadangan sebelum
mengulangi operasi.

Catatan `.meta.json` historis dihapus hanya setelah indeks SQLite secara tahan lama
mengonfirmasi identitas dan metadata yang sama. Error database, catatan yang berkonflik, atau
penghapusan file yang gagal akan mempertahankan sumber untuk percobaan ulang nanti. Hal ini melindungi indeks;
ini tidak memverifikasi bahwa suatu arsip dapat memulihkan data aplikasinya.

Permintaan yang gagal, pengambilan parsial, dan siklus pengambilan yang kosong mengembalikan status keluar CLI
bukan nol. Mutasi pemulihan dan jadwal memerlukan pengakuan positif.
Perintah baca membedakan data diagnostik yang hilang dari indeks yang kosong dan tetap
menampilkan stack yang belum tercakup ketika tidak ada cadangan atau jadwal. Siklus terjadwal
yang gagal sebelumnya tetap menjadi peringatan dalam kueri status yang sebaliknya berhasil.

`omnitron backup schedules` melaporkan anggaran transfer database yang efektif dan
`databaseFreshness` (`source: 'postgres-index'`, yang mempartisi database PostgreSQL lokal
yang diinventarisasi ke dalam `withinSchedule`, `overdue`, `missing`, `unscheduled`,
`excluded`, `unconfirmed`, ditambah `unreachableStacks` dan `inventoryIncomplete`,
yang juga disertakan dalam `omnitron backup list`) di samping
jadwal dan hasil terakhirnya; `--json` mengembalikan data diagnostik yang sama.
Anggaran yang habis adalah operasi yang gagal, bukan cadangan parsial yang berhasil.
Pemulihan PostgreSQL mengabaikan file startup `psql` pribadi dan berhenti pada error SQL
pertama. Baik error SQL maupun batas waktu habis tidak mengembalikan pernyataan yang sudah diterapkan ke
target: pemulihan bukanlah satu transaksi tunggal. Biarkan penulis tetap berhenti dan
periksa tujuan sebelum memutuskan apakah akan memulihkan lagi atau memulihkan
dengan cara lain.

Keluarnya klien Docker lokal tidak membuktikan bahwa perintah di dalam kontainernya telah
berhenti. Pipeline melaporkan pembersihan yang belum terselesaikan alih-alih mengklaim penghentian.
Anggaran database berlaku untuk setiap dump atau pemulihan PostgreSQL pada daemon ini;
transfer S3 dan arsip Tor memiliki batas terpisah. Penimpaan per database dan
penghentian exec di dalam kontainer yang terverifikasi belum diimplementasikan.

### Periksa dan rekonsiliasi satu operasi {#backup-operation-recovery}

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
membaca upaya tersebut, termasuk riwayat terminalnya. Pemeriksaan bersifat hanya-baca.
Pembatalan dan rekonsiliasi memerlukan administrator dan revisi persis
yang diperiksa. Revisi yang kedaluwarsa gagal tanpa mengambil revisi yang lebih baru dan
mengulangi tindakan.

`reconcile` mengamati eksekusi yang sama; ia tidak pernah mengulangi dump atau pemulihan.
`cancel` meminta pemilik untuk menghentikan upaya tersebut dan menunggu konfirmasi berbatas waktunya.
Rekonsiliasi yang berhasil dapat mengembalikan cadangan yang **gagal**: itu berarti eksekusinya yang berhenti
telah dikonfirmasi, bukan bahwa sebuah arsip telah dibuat. Hasil yang belum selesai atau tidak diketahui
mengembalikan kode keluar bukan nol dan `BACKUP_OUTCOME_UNCONFIRMED`, dengan tanda terima lengkap
di dalam error JSON. Upaya yang belum ditinjau tetap mempertahankan klaim resource-nya. Tidak satu pun perintah mempromosikan
arsip yang tidak lengkap atau mengarang ID kontainer ketika pembuatannya tidak diakui.

Pada backend yang dibangun dengan `982499fb`, transfer database yang habis waktunya membawa
kode `BACKUP_DEADLINE_EXCEEDED`. Baca `state`-nya sebelum bertindak. Tanda terima `failed`
mengonfirmasi bahwa eksekusi telah berakhir. Tanda terima `unknown` berarti batas waktu
telah berlalu dan eksekusi masih memerlukan rekonsiliasi. UUID operasi menautkan
tanda terima ke diagnostik daemon dengan fase transfer dan jumlah byte
arsip. Pada build sebelumnya, cari siklus terjadwal atau error daemon yang cocok
ketika tanda terima hanya melaporkan `BACKUP_FAILED`.

### Tinjau cadangan yang tidak diketahui {#backup-unknown-review}

**Tersedia mulai Omnitron 0.4.13.** Ketika rekonsiliasi eksekutor tidak dapat memastikan
hasil dari pencadangan database, administrator dapat menggunakan `omnitron backup acknowledge`
untuk mengizinkan pencadangan baru tanpa mengklaim bahwa yang lama berhasil, gagal, atau berhenti:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Perintah tersebut mencatat aktor yang terautentikasi, alasan, stempel waktu, dan revisi
yang ditinjau dalam tanda terima asli. Statusnya tetap `unknown`; tidak ada
bukti penyelesaian atau arsip yang tersertifikasi. Arsip yang ada dan file staging yang belum terselesaikan
tetap utuh. ID operasi lama tidak dapat dijalankan lagi. ID cadangan **baru** dapat
mengklaim database, sementara pemulihan dan efek lain pada resource tersebut tetap diblokir
sampai rekonsiliasi asli mengonfirmasi bahwa eksekusi lama telah berhenti atau tidak ada.
Controller menolak peninjauan saat masih memiliki upaya tersebut atau sedang menyiapkan
serah terima runtime. `backup operations` terus menampilkan upaya tidak diketahui yang telah ditinjau.

Status keluar nol hanya mengonfirmasi bahwa peninjauan telah dikomit. Setelah respons yang terputus,
periksa tanda terima asli alih-alih mengulangi keputusan dengan revisi yang
lebih baru. Pembatalan dan rekonsiliasi tetap mempertahankan pemeriksaan hasilnya masing-masing.

Untuk controller sebelum RPC ini, `--offline` menggunakan jurnal operasi yang sama.
Ini mengharuskan semua layanan terkelola dihentikan melalui siklus hidup normal,
penghentian bersih pemilik yang tercatat beserta bukti proses asli, dan runtime terpilih
yang mendukung peninjauan cadangan. Perintah ini **tidak** menghentikan layanan itu sendiri. Siapkan
jendela pemeliharaan dan rollback sebelum jalur ini; perintah online normal
tidak memerlukan penghentian pada controller yang mampu.

Setelah peninjauan dicatat, pemilihan runtime, penggantian backend, dan pemulihan
menolak controller yang tidak dapat mempertahankan riwayat dan pembatasan pemulihannya.
Rollback harus mempertahankan backend yang kompatibel, meskipun rilis aplikasi atau
pemilik eksekusi kembali ke versi sebelumnya. Ini adalah keputusan admisi,
bukan perbaikan atas tanda terima eksekusi yang hilang.

Jadwal tetap bertahan di seluruh restart daemon; jadwal tidak berjalan saat daemon mati.
Pengambilan aktif, pemulihan, dan retensi terjadwal memblokir serah terima backend. Persiapan
menjeda admisi jadwal, dan serah terima yang dibatalkan mengaktifkan kembali jadwal yang tersimpan.

Omnitron 0.4.9 juga memagari operasi `OmnitronBackups.deleteBackup` secara eksplisit.
Penghapusan arsip bersifat asinkron, sehingga penghapusan file besar tidak menghentikan
RPC atau heartbeat. Pemulihan dan penghapusan satu arsip diserialkan; arsip
yang independen tetap independen. Penghapusan diakui hanya setelah file dan
entri indeksnya dihapus. Saat gagal, periksa ID yang dilaporkan sebelum mencoba lagi:
file mungkin sudah tidak ada sementara indeks mempertahankan pembersihan yang belum selesai.
Pencantuman daftar tidak pernah menyelesaikan penghapusan tersebut secara implisit.

## Kubernetes {#kubernetes}

| Perintah | Efek |
| -------- | ---- |
| `omnitron k8s pods [namespace]` | Tampilkan daftar pod Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Skalakan deployment |

## Node (mesin infrastruktur) {#nodes-infrastructure-machines}

Daftarkan mesin fisik / virtual untuk operasi fleet dan deployment jarak jauh. Berbeda dengan `remote daemons` — node adalah target SSH yang mungkin menjalankan daemon atau tidak.

| Perintah | Efek |
| -------- | ---- |
| `omnitron node list` (alias `ls`) | Node terdaftar dan konektivitas terakhir yang teramati. `--json` mengembalikan ID lengkap di `data.nodes`. |
| `omnitron node add ...` | Daftarkan node (lihat flag di bawah) |
| `omnitron node update <id> ...` | Perbarui node |
| `omnitron node remove <id>` (alias `rm`) | Hapus node |
| `omnitron node check [id]` | Pemeriksaan konektivitas (semua node jika tidak disebutkan) |
| `omnitron node ssh-keys` | Tampilkan daftar kunci SSH yang tersedia dari `~/.ssh/` |
| `omnitron node reconcile <node>` | Periksa metrik historis yang belum terverifikasi; khusus administrator |
| `omnitron node alert-drill <node> [--reconnect]` | Antrekan dan verifikasi [insiden uji bertanda](./observability.md#alert-drill) dari satu worker terdaftar. Membutuhkan administrator. |

Gunakan `omnitron --json node list` untuk otomasi fleet. Setiap node mencakup ID lengkap, endpoint, runtime, tag, dan status terbaru. Status null berarti controller belum memiliki pengamatan. Perintah yang sama bekerja pada controller yang lebih lama.

Perkakas browser dan CLI yang menginterpretasikan hasil pemeriksaan node mentah dapat mengimpor
`omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED`, serta tipe `OmnitronCheck` /
`OmnitronFinding` dari `@omnitron-dev/omnitron/node-check`. Perkakas ini mengklasifikasikan
setiap pengamatan menjadi `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`
sehingga timeout SSH atau output yang rusak tidak pernah salah dibaca sebagai `not-installed` atau
`not-running`.

Untuk autentikasi kunci SSH, registri node menyimpan referensi file atau private key terenkripsi. Membaca atau mengedit node menampilkan **Keep stored key** untuk kunci inline. Mengubah host, port, atau akun SSH node memerlukan pilihan kredensial yang eksplisit. Kunci inline yang sudah ada dipindahkan ke vault saat startup. Jika vault tidak tersedia, kredensial asli dipertahankan untuk pemulihan dan controller melaporkan migrasi yang tertunda.

`node reconcile` bersifat read-only kecuali jika `--restore` diberikan. Perintah ini membandingkan sampel
sumber yang dipertahankan dengan PostgreSQL menggunakan timestamp asli, nilai, dan label yang telah
dinormalisasi. Sampel yang cocok digunakan kembali; sampel yang hilang dipulihkan melalui transaksi
penyimpanan tahan lama milik Titan. Sumber menerima bukti hanya setelah commit tersebut berhasil.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` memiliki default `1` dan menerima `1..2000`; satu halaman berisi paling banyak 256 entri
dan 2 MiB. Output JSON mencakup jumlah, baris sumber yang belum terselesaikan, dan objek `continuation`.
Lanjutkan `after`, `through`, dan `epoch`-nya menggunakan `--after`, `--through`, dan
`--epoch`. Setelah acknowledgement gagal, coba ulang kursor yang sama. Mengulangi
perbaikan yang sudah selesai tidak membuat sampel baru.

Sumber harus mendukung protokol rekonsiliasi. Node yang lebih lama tanpa entri yang
belum terverifikasi akan merespons sebagai no-op. Untuk node yang lebih lama dengan celah data,
siapkan pembaruan yang kompatibel atau maintenance worker yang telah ditinjau; perintah ini tidak mengeksekusi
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
Pipe dibaca hingga EOF; satu LF/CRLF terakhir dihapus, sedangkan spasi dipertahankan.
Input dibatasi hingga 64 KiB. Rahasia tidak pernah menjadi argumen baris perintah.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

Pada `node update`, rahasia tersebut milik metode autentikasi terdaftar milik node kecuali
`--ssh-auth` mengubahnya secara eksplisit. Dengan demikian, node yang sudah menggunakan autentikasi
kunci menerima passphrase kunci tanpa perlu mengulangi `--ssh-auth key`.

## Webapp (UI konsol) {#webapp-console-ui}

| Perintah | Efek |
| -------- | ---- |
| `omnitron webapp build` | Bangun bundel React + Vite |
| `omnitron webapp start [-f]` | Mulai Console dan aktifkan autostart; `-f, --force` secara eksplisit menggantikan container yang dimiliki oleh instance ini |
| `omnitron webapp stop` | Hentikan Console milik instance ini dan nonaktifkan autostart |
| `omnitron webapp status` | Baca status container dan alamat yang dipublikasikan |
| `omnitron webapp open` | Buka Console, memulainya sementara jika diperlukan tanpa mengubah autostart |

Omnitron 0.4.13 menyediakan satu siklus hidup Console untuk CLI dan daemon. Start menggunakan
soket administrator lokal milik daemon yang melayani beserta port dan kebijakan publikasi yang
dikonfigurasi. Status dan stop memeriksa Docker secara independen, sehingga backend yang gagal
tidak menghalangi penghentian Console-nya. Pembaruan runtime yang sedang ditinjau dan aktif
mencadangkan perubahan Console hingga tanda terimanya mencapai status terminal.
Operasi siklus hidup lokal ini menggunakan penguncian asli macOS/Linux.

Kelima perintah mendukung `--json` global. Output build mencakup `distPath` dan
`durationMs`; output subproses builder ditangkap. Start melaporkan `running`, `healthy`,
`port`, `url`, dan `autoStart` yang teramati; stop melaporkan `stopped` dan
`autoStart`. `autoStart` bernilai null berarti tidak ada konfigurasi daemon tersimpan untuk
diperbarui. Open menunggu peluncur browser sistem dan melaporkan `browserOpened`
serta apakah Console dimulai terlebih dahulu.

Error siklus hidup membedakan `outcome: "not-started"` (misalnya, daemon
tidak ada), `"unknown"` (operasi container gagal dan mungkin telah membuat perubahan
sebagian), dan `"applied"` (tindakan Console selesai, tetapi langkah berikutnya,
seperti membuka browser sistem, gagal). Hasil applied bukanlah
rollback. Periksa `omnitron --json webapp status` sebelum mencoba lagi.


## Basis pengetahuan (MCP) {#knowledge-base-mcp}

| Perintah | Efek |
| -------- | ---- |
| `omnitron kb mcp` | Mulai server stdio MCP untuk asisten AI |
| `omnitron kb index [--full]` | Indeks ulang basis pengetahuan (`--watch` diterima oleh parser di `v0.4.51` tetapi melakukan pengindeksan ulang satu kali lalu keluar) |
| `omnitron kb status` | Kesehatan dan statistik indeks KB |
| `omnitron kb query <question>` | Uji kueri terhadap KB |

## Kode keluar {#exit-codes}

| Kode | Arti |
| ---- | ---- |
| `0`  | Berhasil |
| `1`  | Kegagalan umum (daemon tidak terjangkau, error otorisasi/RPC, error konfigurasi, gate gagal, atau pemblokir) |
| `2`  | `JSON_OUTPUT_UNSUPPORTED`, ketidakcocokan checksum `migrate verify`, `OmnitronCluster` tidak tersedia pada `cluster status`, atau bukti `stack diagnose` / `release status` tidak lengkap |
| `130` | Diinterupsi oleh `Ctrl+C` (`SIGINT`) |

Digabungkan dengan output `--json`, ini cukup untuk menjalankan pipeline CI atau
agen mana pun.

## Tips {#tips}

- **`omnitron --json status | jq ...`** — pipe ke jq untuk pemeriksaan
  apa pun yang dapat dibuat skripnya.
- **`omnitron logs my-app -f --grep error`** — persempit pemantauan berkelanjutan pada
  pola penting.
- **`omnitron exec my-app users findById '"u_42"'`** — perhatikan string
  JSON yang dikutip untuk argumen tersebut.
- **`omnitron status` sebelum `up`** — memeriksa apa yang sudah berjalan
  mencegah start ganda yang tidak disengaja.
- **`omnitron --json`** dalam alur kerja agen — jangan pernah mem-parsing
  output bergaya; output tersebut tidak stabil.

## Rilis {#releases}

`omnitron release` membangun dan memverifikasi artefak dari commit proyek dan
runtime. Saat memanggil `omnitron release build <project> --issuer <node> --run-id <id>`,
`--run-id` divalidasi sebelum me-resolve baseline pengujian (ID yang tidak valid atau kosong
langsung gagal dengan `outcome: 'not-started'` dan kode keluar `1`). Lihat
[Rilis dan verifikasi](./releases.md) untuk perintah build, atestasi,
transfer artifact-store, dan retensi.

Gunakan `omnitron release status <project>` untuk melihat status stack saat ini, keterjangkauan
node, dan jumlah aplikasi di samping deployment terakhir yang tercatat.
`--json` membawa bukti yang sama. Kode keluar `2` menandakan jawaban tidak lengkap,
termasuk identitas rilis saat ini yang tidak dilaporkan; ini tidak boleh diperlakukan sebagai
"tidak ada yang di-deploy". `release list` dan `show` mendeskripsikan artefak controller
dan riwayat audit, bukan klaim bahwa artefak tersebut sedang berjalan.

`omnitron release status <project> --inspect-installed` menambahkan inspeksi read-only
eksplisit terhadap arsip yang dipertahankan setiap stack, bootstrap, dan build framework yang
dilaporkan. Perintah ini tidak me-restart aplikasi atau mengubah bukti peluncurannya. SHA-256 arsip
dan jumlah byte mengidentifikasi setiap rilis katalog yang cocok; modifikasi,
kecocokan yang ambigu, dan backend node yang tidak tersedia tetap terlihat. JSON menyimpan hasil
ini di `installed`, terpisah dari tanda terima peluncuran terverifikasi dan riwayat audit.
Bootstrap yang cocok adalah pemeriksaan parsial, bukan bukti dari semua kode yang terpasang atau dimuat.
Operasi ini tersedia bagi viewer dan dibatasi oleh batas node, arsip, dan waktu.

## Perintah operasional tambahan {#additional-operational-commands}

| Perintah | Perilaku dan opsi penting |
| --- | --- |
| `omnitron stack account <project> <stack>` | Menjalankan alat akun proyek pada stack jarak jauh. `--username` membuat akun dan menyimpan kata sandi yang dihasilkan ke dalam vault; `--show` dan `--census` memeriksanya. `--remove` memerlukan ID akun. Proyek menyediakan model peran dan implementasi alatnya sendiri. |
| `omnitron stack maintenance <project> <stack> [action]` | Mengueri kunci pemeliharaan gateway secara langsung secara default (membedakan kesalahan transport, saluran data, perintah, dan JSON tanpa membaca env kontainer). `on --minutes 15` menyetel kunci berbatas waktu dan `off` melepaskannya (memisahkan gateway yang berhenti dari inspeksi kontainer yang gagal). Teruskan `--user-hold <hex>` bersama `--json` (melarang `--minutes`, disematkan secara ketat ke rilis jarak jauh terpilih milik stack dan penerima terdaftar) untuk tindakan pemeliharaan pasangan pengguna yang ditinjau: `review`, `hold`, `verify`, dan `release`. |
| `omnitron remote restart <alias> <app>` | Memulai ulang aplikasi bernama tersebut pada daemon jarak jauh yang terdaftar. |
| `omnitron fleet rollout import <runtimes...>` | Menerima build Linux tersegel di bawah akun pengendali. Impor yang identik menggunakan kembali entri katalog yang tidak dapat diubah. |
| `omnitron fleet rollout builds` | Mencantumkan commit katalog, arsitektur, versi Node, dan digest. Mendukung `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Menyimpan batch dan memulai kualifikasi. `--stage` mendistribusikan build katalog yang cocok. `--apply` mengirimkan rencana setelah setiap node lolos kualifikasi. `--wait` mengikuti kualifikasi atau aktivasi. Gunakan `--request-id <uuid>` untuk pengiriman yang idempoten. |
| `omnitron fleet rollout apply <id>` | Memulai pembaruan backend terkelola yang telah ditinjau sesuai urutan yang direncanakan. |
| `omnitron fleet rollout status [id]` | Membaca rencana yang disimpan (termasuk `Selection revision at preflight <N>` / `preflightSelectionRevision`) dan hasil setiap server. Gunakan `--wait` untuk mengikutinya. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Memeriksa hasil yang tidak pasti terhadap bukti node saat ini (gunakan `--superseded-by` saat merekonsiliasi terhadap commit tersegel yang lebih baru). |
| `omnitron fleet rollout import-receiver-catalog\|import-receiver\|receiver\|receiver-completion\|delivery-import\|delivery\|delivery-recipient\|system-seal\|system-revalidate\|inspect-stage-fence\|recover-stage-fence` | Perintah pengiriman sistem Linux terdaftar, penerimaan/penyelesaian penerima, penyegelan persiapan, validasi ulang pemilihan peluncuran sekali pakai, dan pemulihan stage-fence pasif. Lihat [Pengiriman sistem Linux](./cluster.md#linux-system-delivery). |
| `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Perintah pendaftaran baca-saja manajer pengguna Linux, pengiriman pasangan, pengikatan rencana, dan serah terima residen sekali pakai. Lihat [Pengiriman sistem Linux](./cluster.md#linux-system-delivery). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Mempertahankan pool aset statis yang tidak dapat diubah antar-rilis pada node jarak jauh atau secara lokal (`--local`). Lihat [Pool aset statis yang tidak dapat diubah](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Alur kerja kustodian soket Unix lokal untuk persetujuan bilateral Ed25519 + X25519 atas pengikatan infrastruktur lama. Lihat [Pengikatan infrastruktur yang dipertahankan](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Memeriksa CLI penyedia Agent Studio yang terpasang secara lokal dan kesiapan adaptor. |
| `omnitron studio connect [project] --account <id> --provider <name> [--planning] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Menghubungkan adaptor langganan lokal ke ruang kerja proyek atau ruang perencanaan. Lihat [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Membangun dan memasang Omnitron pada node terdaftar. Mulai dengan `--dry-run`; `--keep` mengontrol versi yang dipertahankan. Pohon kerja yang kotor memerlukan `--allow-dirty`. |
| `omnitron secret generate <key>` | Menghasilkan rahasia vault tanpa mencetak nilainya. `--bytes` menerima 16–1024, default 32; `--encoding` menerima base64, base64url, atau hex. |
| `omnitron secret copy <from> <to>` | Menyalin nilai antar-kunci vault tanpa mencetaknya. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Menghasilkan pasangan kata sandi RPC dan nilai autentikasi bitcoind. Memerlukan `--user-key` dan `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Memeriksa layanan host jarak jauh tanpa mengubahnya. Pemilih opsional yang dapat diulang: `--unit`, `--path`, `--snap`, `--config`. Kunci konfigurasi kredensial ditolak. |
| `omnitron audit` | Mencantumkan perubahan control-plane, terbaru terlebih dahulu. Filter dengan `--action`, `--resource`, `--actor`, dan `--before`. Lanjutkan halaman dengan `--before-id <entry-id>`; jangan gabungkan kedua opsi kursor tersebut. `--limit` menerima 1–500, default 50. |

Mode pembersihan akun merupakan bagian dari alat proyek: `--leftovers` melakukan
sensus, `--leftovers rehearse` mempratinjau penghapusan dalam transaksi yang di-rollback,
dan `--leftovers apply` meminta penghapusan yang di-commit. Periksa hasil sensus dan
kebijakan proyek sebelum menerapkan pembersihan.

Tanda terima rencana fleet mengekspos `backupOperations` milik setiap target. CLI dan Console
menampilkan ID, revisi, dan sumber dayanya sebelum rencana diterapkan. Arsip yang telah
selesai tetap tersedia. Upaya yang sudah selesai tidak perlu dibatalkan; upaya aktif yang
berubah atau baru memerlukan tinjauan baru. Rollback otomatis tidak memiliki izin untuk
membatalkan pencadangan yang dimulai setelah perencanaan.

## Pemulihan fleet dan ingress host {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` meminta node terpilih untuk memulihkan
aktivasi bundel dari tanda terimanya. Gunakan tanda terima yang dihasilkan oleh operasi
terkait; pemulihan bukanlah rilis baru atau perintah untuk men-deploy file sembarangan.

`omnitron infra ingress` mengelola ingress milik host secara independen dari stack
aplikasi. Operasi berbasis manifes menggunakan `expectedGeneration` untuk pemeriksaan
compare-and-swap, sehingga rencana yang kedaluwarsa tidak dapat menimpa status pemilik yang lebih baru:

- `omnitron --json infra ingress configure <host.json>` — penyiapan proxy host yang tidak dapat diubah satu kali
- `omnitron --json infra ingress status` — membaca generasi yang dikonfigurasi dan teramati, `ownerRevisions`, dan `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — pemeriksaan penerimaan baca-saja (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — staging yang tidak dapat diubah + `nginx -t` nyata (`nativeConfigValidated: true`, mengembalikan `ownerRevision`)
- `omnitron --json infra ingress apply <manifest.json>` — publikasi symlink atomik + pengakuan loopback (mendukung `preparedOwnerRevision` dan `takeover` lama awal)
- `omnitron --json infra ingress remove <manifest.json>` — menghapus satu pemilik `(project, stack, app)`
- `omnitron --json infra ingress restore <manifest.json>` — melakukan rollback satu pemilik menggunakan `fromGeneration`, `expectedGeneration`, dan `expectedOwnerRevision`
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — melakukan rollback serah terima origin lama sequence-1 awal sebelum tenant lain bergabung
- `omnitron --json infra ingress recover` — merekonsiliasi jurnal publikasi atau takeover yang terganggu

Lihat [Ingress publik milik host](./infrastructure.md#host-owned-public-ingress) untuk skema manifes dan prasyarat takeover.

Untuk jendela pemeliharaan terkontrol, pertahankan domain, TLS, dan port yang
dicadangkan milik pemilik serta gunakan `[{ "path": "/", "deny": 503 }]` untuk lokasi setiap rute.
Validasi dan terapkan sebelum mengubah layanan atau mount statisnya. HTTPS mengembalikan
`503`, `Retry-After: 60`, dan `Cache-Control: no-store`; pemilik lain tetap mempertahankan
rutenya. Simpan generasi sebelumnya dan revisi pemilik pemeliharaan untuk
`infra ingress restore`. Buka lalu lintas hanya setelah pemeriksaan kesiapan privat lolos.
Memulihkan ingress hanya mengubah perutean, bukan proses aplikasi atau data. Pemeliharaan
tetap bertahan di seluruh restart daemon hingga ada publikasi atau pemulihan eksplisit.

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
| `omnitron access sign-owner-recovery <manifest>` | Menandatangani pendaftaran yang ditinjau pada host komisioning offline. Berikan `--key-file` dan `--output` untuk menulis pendaftaran publik yang ditandatangani. [Pemulihan pemilik](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Izin RPC efektif dari daemon yang berjalan |
| `omnitron access users` | Direktori akun aman, dengan kursor kelanjutan |
| `omnitron access create` | Membuat akun dengan kata sandi yang dibaca dari prompt tersembunyi atau stdin |
| `omnitron access role` | Perubahan peran compare-and-swap dan pencabutan sesi |
| `omnitron access revoke` | Mencabut sesi suatu akun |
| `omnitron node ssh-key` | Memeriksa atau memercayai sidik jari host secara eksplisit |
| `omnitron node ssh` | Shell interaktif melalui Xec |
| `omnitron terminal list` | Mencantumkan sesi yang dimiliki oleh pemanggil ini |
| `omnitron terminal close` | Menutup terminal yang dimiliki |

## Ruang kerja file {#file-workspace}

`omnitron files` berbagi layanan file Console yang diaudit. Perintahnya mencakup `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish`, dan `upload-abort`. Semuanya mendukung `--json`; mutasi yang diperiksa menggunakan `--version` yang teramati. Untuk satu direktori, `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` memilih file arsip atau folder yang dipulihkan secara eksplisit; `archive-formats --node <source> --to-node <destination>` memeriksa pasangan node tersebut. Lihat [Ruang kerja file](./files.md) untuk flag, contoh, kepemilikan, batas, dan pemulihan.

JSON penghentian/status stack menyertakan `stopOperation` yang tahan lama dengan konfirmasi per node.
Balasan yang hilang dianggap belum terkonfirmasi, dan CLI keluar dengan status gagal hingga setiap node yang diperlukan
mengakui penghentian tersebut. Lihat [penghentian stack terkonfirmasi](./projects.md#confirmed-stack-stops)
untuk percobaan ulang, pengikatan alokasi yang ada, dan prasyarat peningkatan.

## Lihat juga {#see-also}

- [Arsitektur](./architecture.md) — apa yang dilakukan setiap komponen
- [Daemon](./daemon.md) — apa yang sebenarnya dilakukan `up` / `down`
- [Referensi layanan](./services-reference.md) — permukaan RPC yang ditargetkan setiap perintah CLI
- [Console](./console.md) — padanan GUI-nya

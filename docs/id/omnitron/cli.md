---
sidebar_position: 3
id: "id/omnitron/cli"
slug: "/id/docs/omnitron/cli"
title: "Referensi CLI"
description: "Cari perintah berdasarkan tugas, periksa apa yang diotorisasi oleh sebuah tinjauan, dan temukan panduan operator yang sesuai."
locale: "id"
canonicalId: "omnitron/cli"
canonicalSha256: "fcd251b3df3a9498"
---

# Referensi CLI {#cli-reference}

`omnitron <command>` adalah biner tunggal. Perintah manajemen menggunakan Netron RPC
melalui `~/.omnitron/daemon.sock`. Perintah build, konfigurasi, dan migrasi lokal
dieksekusi di dalam proses CLI; migrasi aplikasi dapat berjalan tanpa
daemon yang sedang berjalan.

Gunakan `omnitron <group> <command> --help` untuk memeriksa opsi pada instalasi Anda. Halaman ini mengikuti [revisi sumber di indeks API](../reference/api-index.mdx). Beberapa perintah memerlukan pengendali yang lebih baru daripada yang ada dalam paket yang diterbitkan.

## Memeriksa node yang berjalan {#check-a-running-node}

Mulailah dengan pemeriksaan baca-saja. Ganti `edge` dengan nama dari daftar.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Hal yang ingin Anda ketahui | Tempat untuk memeriksa |
| --- | --- |
| Kode mana yang mengirimkan permintaan? | Versi CLI berasal dari mesin yang menjalankan perintah, bahkan untuk permintaan jarak jauh. |
| Apakah seluruh node telah diperbarui? | Bandingkan paket dan commit Git di setiap baris backend, owner, dan guardian. Handoff backend dapat membiarkan peran lainnya tetap berada di build sebelumnya. |
| Apakah observasi masih baru? | Periksa **Owner RPC**, usia observasi, dan epoch owner sebelum menafsirkan status proses. |
| Mengapa aplikasi yang berjalan tidak memiliki PID? | Satu grup dapat memiliki beberapa proses. Perlebar terminal Anda dan baca baris proses yang menjorok ke dalam untuk melihat nama, status, dan PID masing-masing. Tanda hubung berarti tidak ada PID yang diberikan untuk baris tersebut. |
| Apakah aplikasi siap melayani permintaan? | Gunakan `omnitron stack status <project> <stack>` untuk konfirmasi kesehatan dan rilis. Proses yang online masih bisa menunggu dependensi. |

Peer yang lebih lama mungkin tidak menyertakan versi atau proses anak. Perlakukan `not reported` sebagai bukti yang hilang. Untuk otomasi, kirim permintaan `omnitron --json remote status edge` dan periksa peran serta generasi aplikasi yang dikembalikan.

## Memeriksa satu stack {#inspect-one-stack}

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

**Mengapa menunggu dua kali?** Pengganti dapat menjadi online di antara dua observasi.
CLI memeriksa generasi, PID, dan jumlah restart dari setiap proses, beserta
bukti rilis, peluncuran, dan infrastruktur. Perubahan identitas
memulai sepasang observasi baru. Timeout membiarkan stack tetap tidak tersentuh.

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
merupakan kontrak aksi yang eksplisit. Perintah yang tidak didukung menolak flag tersebut **sebelum
memuat atau mengeksekusi aksinya**, dengan exit code `2`, kode
`JSON_OUTPUT_UNSUPPORTED` dan `outcome: "not-started"`; perintah tersebut tidak menjalankan
operasi lalu mengeluhkan output-nya. Hal ini juga berlaku untuk
`OMNITRON_OUTPUT=json`, perintah bersarang, dan alias.

Perintah JSON yang dideklarasikan tetapi kembali tanpa hasil melaporkan
`JSON_OUTPUT_CONTRACT_VIOLATION` dan `outcome: "unknown"`. Operasinya mungkin sudah
selesai: periksa status sebelum mencoba lagi. Perintah terbatas memvalidasi output-nya
dan menguras stdout dan stderr sebelum keluar, sehingga ekspor log yang besar tetap lengkap
saat disalurkan (piped) ke proses lain. Periksa baik hasil JSON maupun status keluarnya.

## Indeks perintah {#command-index}

| Grup | Perintah |
| ---- | -------- |
| **Siklus hidup daemon** | `up`, `down`, `ping`, `kill` |
| **Instalasi dan penggantian backend** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Pembaruan runtime lokal** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update resume-apps`, `runtime update reserve`, `runtime update discard` |
| **Supervisi OS** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition`, `service receiver-completion`, `service receiver-retention`, `service user-enrollment`, `service user-operator`, `service user-pair-prepare`, `service user-pair-import`, `service user-pair`, `service inspect-stage-fence`, `service recover-stage-fence`, `service recover-installation` |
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
| **Jarak jauh** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **Armada** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, `fleet rollout system-seal`, `fleet rollout receiver-completion`, `fleet rollout user-enrollment`, [pengiriman sistem Linux](./cluster.md#linux-system-delivery), [penyiapan gateway](./releases.md#prepare-gateway) |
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

`omnitron topology refresh <project> [stack]` secara eksplisit menangkap deklarasi
dependensi bootstrap ke dalam SQLite privat tanpa memulai aplikasi. Perintah ini memerlukan admin,
menggunakan proses pembaca terpisah yang dibatasi, dan mengembalikan kegagalan per aplikasi sambil
mempertahankan metadata terakhir yang berhasil. Pembacaan grafik tetap tersedia bagi viewer.
Refresh setelah build ulang aplikasi atau dependensi; periksa waktu sumber/penangkapan serta
peringatan cakupan dengan `project topology` atau `topology show`.

Gunakan `omnitron topology refresh <project> <stack> --release <id>` untuk membaca
deklarasi dari kandidat yang disiapkan bagi stack lokal yang dimiliki secara independen.
Administrator dapat menangkapnya saat rilis sebelumnya sedang berjalan. Lihat
[persiapan rilis lokal](./releases.md#pin-a-local-stack).

`omnitron topology capacity <project> <stack> [--draft]` membandingkan kebijakan
`capacity` yang dideklarasikan stack terhadap replika yang dikonfigurasi, siap, dan direncanakan serta
secara opsional menyiapkan penambahan yang memenuhi syarat ke dalam draf topologi.

`omnitron topology show <project> <stack>` membaca penempatan yang dikonfigurasi, diinginkan, dan teramati.
`export` menulis JSON portabel; `draft <project> <stack> <file>` menyimpan
draf yang dilindungi revisi; `plan` memvalidasinya; `apply <project> <stack> <plan-id>`
menerima target tersebut. Penerimaan tidak mengubah konfigurasi yang dapat dieksekusi maupun menjalankan
migrasi. Lihat [tinjauan topologi, izin, dan batas](./topology.md).

## Migrasi basis data {#database-migrations}

`omnitron migrate [status|verify|up|down]` menggunakan `omnitron.migrations.ts` secara
default. `--config` memilih konfigurasi; `--daemon` secara eksplisit memilih basis data
daemon. `up --dry-run` melakukan pratinjau, `up --to NAME` memilih awalan, dan
`down --steps N` menggulirkan kembali akhiran. `verify` keluar dengan kode 2 saat integritas
tidak diketahui atau tidak cocok. `up` dan `down` langsung memerlukan instalasi mandiri. Untuk perubahan skema pengendali berklaster, gunakan alur kerja skema backend yang ditinjau. Lihat [konfigurasi dan pemulihan migrasi](./migrations.md).

## Penggantian backend {#backend-replacement}

`backend status --json` melaporkan apakah daemon yang berjalan mendukung eksekusi residen. `backend upgrade <sealed-dist> [--from-check <file>] --check` memvalidasi kandidat dan artefak rollback. Tanpa `--check`, perintah ini hanya menggantikan backend dalam mode residen. `backend abort <checkpoint>` membatalkan persiapan sebelum penghentian; `backend recover <checkpoint>` menolak untuk mengambil alih backend aktif yang tidak terkait; perintah ini dapat merekonsiliasi penerus terverifikasi ketika publikasi pemilihan startup terhenti. Berikan `--check` (`omnitron --json backend recover <checkpoint> --check`) untuk inspeksi baca-saja terhadap aktivasi yang terhenti saat API backend publik tidak tersedia; `--check` tidak pernah memberikan kendali, menulis tanda terima, atau memulai backend. Menjalankan pemulihan yang telah ditinjau (`--review <sha256>`) memerlukan mode eksplisit: `--certified-source` (tanpa checkpoint; untuk instalasi pengguna macOS terkelola yang sumber persiapannya yang dipulihkan menerbitkan sertifikat siap lalu keluar di bawah penahanan `unconfirmed`), `--current-state` (tanpa checkpoint), atau `--certified-candidate` (yang memerlukan baik argumen posisional `<checkpoint>` maupun `--check` atau `--review <sha256>`). Memberikan `--review` dengan argumen posisional `<checkpoint>` saja tanpa `--certified-candidate` akan ditolak agar inspeksi tidak secara tidak sengaja menjalankan pemulihan.

`omnitron backend install <sealed-runtime>` menyalin rilis terverifikasi ke penyimpanan permanen tanpa aktivasi (menghasilkan `receiverRetentionProtocol: 1` untuk instalasi penerima administratif dan JSON `RuntimeCopyRefused` dengan `kind: 'runtime-copy-refused'` ketika pemeriksaan cadangan pra-salin menolak sebelum menyalin). `omnitron backend installation [--recovery] --json` melaporkan pemilihan startup, aktivasi yang belum selesai, dan (dengan `--recovery`) catatan pemulihannya. `omnitron backend select <sha256>` memilih rilis yang terpasang hanya saat backend dan pemilik eksekusi dalam keadaan berhenti. Instalasi yang sedang berjalan menggunakan `backend upgrade`; perintah ini menetapkan pemilihan setelah kesiapan tercapai dan mempertahankan rollback. Peluncur yang stabil adalah `$OMNITRON_HOME/runtime/bin/omnitron`.

Peluncur mengikuti CLI yang dipilih sambil mempertahankan bootstrap manajemen terpisah untuk pemulihan. Jika pembaruan sebelumnya meninggalkan peluncur pada rilis yang lebih lama, jalankan `omnitron backend launcher --json` dengan CLI saat ini. Ini memverifikasi runtime terpasang yang dipilih dan menyegarkan peluncur secara atomik di bawah kunci instalasi. Perintah ini tidak memilih backend yang berbeda atau memulai ulang layanan maupun aplikasi, serta menolak aktivasi yang belum selesai. Pemanggilan bantuan dan versi rutin membaca pemilihan privat tanpa mengulangi admisi artefak backend secara penuh; proses mulai dan transisi backend tetap memverifikasi runtime tersegel secara lengkap.

Sebelum menjadwalkan mulai ulang pemilik, pasang kandidat, lalu jalankan CLI-nya terhadap instans tersebut.

```sh
omnitron --json backend select <installed-sha256> --check [--check-return <selected-sha256>]
```

Hasilnya mengidentifikasi rilis saat ini, rilis yang diusulkan, dan cakupan migrasinya; memberikan `--check-return <selected-sha256>` (tidak kompatibel dengan `--schema-plan`) memverifikasi baik runtime deployment maupun runtime kembali, migrasi dua arah, serta pratinjau infrastruktur cold-start langsung dalam satu inspeksi baca-saja (`returnCheck`). JSON-nya juga melaporkan `directPairRestartProtocol: 1` ketika penggantian dingin langsung A→C didukung serta `infrastructure.ownerActions` (`redeliver` / `inspect-receipt`) untuk aplikasi yang dikelola pengontrol layanan pengguna yang memerlukan pengiriman ulang atau pemeriksaan tanda terima baru sebelum pergantian pemilik. Anda dapat menjalankan pemeriksaan ini saat aplikasi sedang online. Pemilihan mengulangi pemeriksaan di bawah kunci instalasi setelah backend dan pemilik berhenti. Worker yang diawasi secara independen dengan koordinasi klaster dinonaktifkan membandingkan registri migrasi SQLite lengkapnya di kedua rilis. Pengontrol, worker yang terdaftar, dan instalasi tanpa peran terkelola yang terbukti membandingkan kedua registri. Migrasi worker yang berubah memerlukan transisi data terpisah. Pemeriksaan pemilihan dingin yang berhasil tidak menentukan kompatibilitas pemilik aktif. Gunakan `backend upgrade --check` untuk keputusan tersebut.

Peninjauan backend hangat memerlukan `backendHandoffReviewProtocol: 1` pada pengontrol dan guardian. `backend upgrade <sealed-dist> --check --json` melaporkan pengontrol yang ditinjau, digest konfigurasi, dan percobaan pencadangan yang tepat. Penerapan hanya dapat membatalkan percobaan yang dimiliki tersebut melalui revisi jurnalnya. Kandidat tetap memvalidasi checkpoint yang dibekukan sebelum penghentian; peninjauan tidak menerbitkan sertifikat pemulihan. Hasil yang tidak diketahui dan percobaan pencadangan baru akan memblokir transisi. Upgrade mandiri mengambil admisi baru dalam perintah tersebut; `--check` terpisah hanyalah inspeksi, bukan persetujuan persisten. Rencana fleet dan local-sync mempertahankan otoritas yang telah ditinjau di seluruh pemanggilan.

Untuk layanan independen yang didukung, `omnitron backend guardian prepare <sealed-runtime> [--recovery-checkpoint <file>]` mencatat rencana transisi privat. `omnitron backend guardian apply <plan> [--check]` memvalidasi atau menerapkan/melanjutkannya sambil mempertahankan pemilik eksekusi dan proses aplikasi. Rilis backend yang ada dipulihkan di bawah guardian yang telah diperbarui.

`omnitron backend schema prepare <sealed-runtime>` membaca basis data master dan menyimpan rencana untuk penambahan kompatibel yang ditinjau secara eksplisit. `omnitron backend schema apply <plan>` menerapkan atau melanjutkannya di bawah kunci migrasi bersama. Setelah rollback, `prepare <sealed-runtime> --from-plan <applied-plan>` mengikat ekspansi yang sudah diterapkan tersebut ke kandidat yang telah dikoreksi, memeriksa runtime asli dan riwayat basis data yang tepat. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` memerlukan rencana yang sudah diterapkan tersebut secara tepat untuk upgrade atau rollback di antara kedua rilis tersegelnya. Jembatan lama, definisi yang berubah, basis data asing, dan transisi skema node lokal ditolak.

**Mulai Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` mengizinkan pemilihan dingin setelah ekspansi master yang sudah diterapkan. Perintah ini memeriksa tanda terima privat yang diterbitkan, rilis tersegel asli, basis data aktual, dan riwayat migrasi lengkap. Kandidat berikutnya harus memiliki pohon migrasi master dan node yang persis sama dengan target rencana tersebut. Perintah ini hanya menginspeksi basis data; ia tidak menerapkan migrasi maupun menyetujui ekspansi baru. Pemilihan aktual tetap memerlukan backend dan pemilik yang berhenti. `--check` juga melakukan peninjauan infrastruktur biasa dan dapat menolak selama operasi lain masih belum terselesaikan.

Gunakan CLI kandidat untuk `backend upgrade --check`. Perintah ini memeriksa kontrak siklus hidup yang dideklarasikan pemilik sebelum melakukan drain atau delegasi; pemilik yang tidak kompatibel memerlukan transisi pemilik terencana. `backend status --json` menyertakan `execution.ownerCapabilities` ketika backend melaporkannya.

### Pemulihan setelah crash pemilik eksekusi {#recover-after-an-execution-owner-crash}

Penghentian pemilik yang tidak bersih dapat meninggalkan proses aplikasi tetap berjalan. Pemilik baru tidak dapat mengadopsi handle proses native mereka, dan startup biasa menolak tanda terima tidak bersih dari boot yang sama. Simpan bukti crash dan siapkan drain serta rollback khusus node sebelum menghentikan aplikasi yang masih bertahan.

Pada macOS dengan launchd, atau Linux dengan layanan sistem systemd, `omnitron backend owner-reconcile prepare <worker-pids>` menyegel rencana pemulihan privat. Berikan setiap PID aplikasi, worker, dan proses turunan pra-crash yang tercatat sebagai daftar yang dipisahkan koma, termasuk proses non-Node. Rencana tersebut mengikat masa aktif proses, boot host, layanan yang dikonfigurasi, jurnal pengontrol, dan tanda terima pemilik tidak bersih. Linux juga mencatat cgroup yang dikonfigurasi; macOS mencatat domain launchd, sesi boot native, turunan yang diamati, dan grup proses yang dipertahankan. Perintah ini hanya menulis catatan rencana/segel privat; ia tidak membuka SQLite, menghentikan layanan, atau mengirim sinyal ke aplikasi. Rencana yang berubah atau rencana lama yang tidak tersegel memerlukan persiapan ulang.

Setelah drain yang disetujui secara terpisah, `omnitron backend owner-reconcile acknowledge <absolute-plan>` mensyaratkan identitas pemilik lama sudah mati, kedua layanan yang dikonfigurasi berhenti, grup kepemilikan yang diamati kosong, setiap masa aktif proses yang tercatat berakhir, dan soket eksekusi tidak ada di kernel. Pengamatan yang tidak diketahui atau tidak lengkap, serta konfigurasi, jurnal, sesi boot, atau rencana yang berubah akan menolak pemulihan. Hanya soket pemilik usang yang terbukti yang boleh dihapus. Tanda terima tidak bersih asli diarsipkan; ia tidak pernah diubah untuk mengklaim shutdown yang bersih.

Pada macOS, bukti ini mencakup identitas yang diberikan, turunan yang diamati, dan grup proses yang dipertahankan. Pengguna launchd biasa tidak memiliki isolasi yang setara dengan cgroup: proses yang sudah terlepas dan berpindah induk (reparented) yang tidak pernah tercatat dalam kohort tersebut tidak dapat ditemukan secara andal. Sertakan turunan yang tercatat secara independen dan audit drain-nya; jangan perlakukan pencarian nama proses yang kosong sebagai bukti. Pengamatan native `ps`, `launchctl`, `sysctl`, dan `lsof` semuanya harus berhasil.

Pembatas boot macOS menggunakan `kern.bootsessionuuid`, yang dibagikan dengan inspeksi masa aktif proses. Teks historis `kern.boottime` dapat bergeser saat kernel yang sama tetap berjalan; stempel waktu yang berubah tidak pernah membuktikan terjadinya reboot. Tanda terima lama yang kotor memerlukan rekonsiliasi eksplisit meskipun teksnya berbeda. Rencana baru mengikat UUID saat ini sambil mempertahankan tanda terima asli secara lengkap beserta hash-nya. Rencana lama yang didasarkan pada teks waktu boot harus disiapkan ulang. Tanda terima lama yang benar-benar bersih tetap memenuhi syarat untuk startup normal. Identitas penulis log yang lama atau cacat tetap berstatus tidak terkonfirmasi selama PID-nya masih hidup; diagnostik menjelaskan ketidakpastian tersebut dan pemulihan hanya berlanjut setelah kematian proses native dipastikan.

Pemilik pengganti yang kompatibel mengonsumsi pengakuan (acknowledgment) satu kali di bawah kunci kernel sebelum memulai aplikasi. Linux menggunakan `flock`; macOS menggunakan `lockf` native-nya. Node mempertahankan deskriptor file yang terkunci setelah helper keluar; kematian proses melepaskannya tanpa menghapus file kunci atau memercayai PID usang. Catatan konsumsi yang tahan lama juga mencegah pemutaran ulang (replay) ketika publikasi pengakuan akhir gagal. Catatan privat ini melindungi dari kondisi balapan (race) yang tidak disengaja dan pemulihan yang terhenti; catatan tersebut bukan atestasi terhadap proses lain dengan UID sistem file yang sama.

Startup yang gagal memerlukan rencana baru dan bukti native yang baru. Runtime yang lebih lama tanpa kontrak pemulihan ini hanya dapat dipulihkan setelah pengganti menyelesaikan shutdown yang benar-benar bersih. Jangan menjanjikan rollback biner lama tanpa syarat setelah crash pemilik lainnya. Adopsi otomatis atas proses yatim (orphan) belum diimplementasikan.

Lihat [persyaratan, transisi pertama, dan pemulihan](./backend-handoff.md).

## Pembaruan runtime lokal {#local-runtime-updates}

`omnitron runtime` menangani verifikasi artefak native. `omnitron runtime update`
menangani transisi yang telah ditinjau atas supervisi lokal, Console, dan stack yang tercatat.

| Perintah | Hasil |
| --- | --- |
| `omnitron runtime verify <directory>` | Memverifikasi file tersegel, tautan, bit eksekusi, dan kompatibilitas host tanpa mengeksekusi kandidat |
| `omnitron runtime update prepare <runtime>` | Menginstal kandidat yang terverifikasi dan mencatat instalasi saat ini, pilihan stack, infrastruktur, dan rencana pemulihan |
| `omnitron runtime update apply <digest>` | Memeriksa ulang dan menerapkan rencana SHA-256 yang sama persis satu kali |
| `omnitron runtime update status [digest]` | Membaca tanda terima persisten secara luring. Menyertakan digest juga akan memeriksa kandidat yang terinstal. |
| `omnitron runtime update reconcile <digest>` | Menerima kandidat yang sudah sepenuhnya melayani sebagaimana teramati tanpa menghentikan, memulai, atau memutar ulang operasi |
| `omnitron runtime update recover <digest>` | Melepaskan admisi yang terinterupsi sebelum pematian, atau memulihkan dan memeriksa instalasi sebelumnya setelah transisi proses |
| `omnitron runtime update resume-apps <digest> <project> <stack> [--review <sha256>]` | Mempratinjau atau melanjutkan aplikasi yang ditunda setelah pembaruan runtime berdasarkan digest rencana yang tercatat |
| `omnitron runtime update reserve` | Melakukan pra-alokasi kontainer Console kandidat tanpa menghentikan layanan yang sedang berjalan |
| `omnitron runtime update discard` | Melepaskan reservasi kontainer Console yang tidak terpakai yang dicatat oleh instans ini |

Atur `OMNITRON_UPDATE_PROGRESS=1` untuk mengeluarkan event progres berbatas baris baru ke
stderr selama `omnitron --json runtime update`. Untuk cakupan pengembangan yang tidak berubah
pada checkout Omnitron yang bersih, `pnpm exec xec update local-auto --status`
memeriksa tanda terima saat ini dan `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`
mempratinjau atau menerapkan commit berikutnya yang memenuhi syarat melalui `local-sync` (menggunakan
kembali runtime terinstal yang terverifikasi dan rencana yang telah disiapkan yang cocok dari
`--dry-run` sebelumnya bila tidak ada yang berubah). Atur `OMNITRON_DEV_BUILD_ENV` untuk memasukkan
variabel lingkungan kompiler tambahan ke daftar izin pada build lokal yang dapat digunakan kembali.

Untuk memantau progres selama pembaruan lokal, jalankan `omnitron runtime update status`.
Agen dapat menggunakan `omnitron --json runtime update status --journal`
untuk membaca tanda terima bahkan saat daemon mati atau kandidat tidak tersedia.
`receipt.phaseEnteredAt` mencatat waktu pertama kali updater memasuki setiap fase.
Untuk mendapatkan path eksekusi yang terverifikasi, jalankan permintaan `omnitron --json runtime update status <digest>`.

Jalankan Xec dari checkout Omnitron yang bersih untuk menyiapkan pembaruan.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Tinjau cakupan, kondisi kesiapan, dan batasan pemulihan yang dikembalikan sebelum
menerapkannya. `pnpm exec xec update local-sync --review <digest>` melakukan
transisi dan dapat memulai ulang aplikasi yang tercantum. Periksa
`pnpm exec xec update local-sync --status` setelah respons yang terinterupsi; jangan
mengulang operasi yang belum pasti. Jika kandidat sudah melayani status yang
ditinjau, gunakan `pnpm exec xec update local-sync --review <digest> --reconcile`.
Pemulihan menggunakan `pnpm exec xec update local-sync --review <digest> --rollback`.
Direktori cache harus bersifat privat untuk pengguna saat ini. Xec menggunakan kembali runtime
terverifikasi untuk commit dan producer Node native yang sama; checkout yang berubah memerlukan
persiapan baru. Di checkout pengembangan, ia juga menemukan build rilis lokal yang
telah selesai untuk commit, platform, arsitektur, dan versi Node yang sama persis.
Byte tersebut diverifikasi secara lokal sebelum digunakan, tanpa build ulang, penyalinan arsip, atau
permintaan CI. Artefak terpilih yang tidak valid akan gagal verifikasi alih-alih diam-diam
beralih ke build lain. Persiapan tidak mengaktifkan runtime.

**Sejak Omnitron 0.4.13:** persiapan host mempertahankan bukti sistem berkas
lokal-proses dari targetnya yang telah terverifikasi. Penggunaan ulang memeriksa identitas, izin,
kepemilikan, dan waktu perubahan setiap entri tanpa membaca ulang konten yang sama. File,
tautan, atau manifes yang berubah akan membatalkan bukti tersebut; mengembalikan byte lama tidak dapat menghidupkannya kembali.
Proses baru atau salinan yang berbeda akan memverifikasi secara independen. Path berseri dan
SHA-256 tidak pernah memberi izin untuk melewati verifikasi.

Pengemasan menyalin hingga empat paket independen secara bersamaan. Instalasi melakukan flush
hingga 16 file reguler secara bersamaan, kemudian direktori setelah seluruh turunannya. Setiap
fase menunggu I/O yang diterima selesai sebelum mengembalikan kegagalan, dan instalasi
hanya dipublikasikan setelah verifikasi serta ketahanan berhasil. Batasan ini mengurangi
pekerjaan serial tanpa mengubah admisi pencadangan, status aktif, atau rollback.

Pada build repositori Omnitron yang memuat `1ffcb13c`, `local-stage` mengembalikan
tanda terima instalasi segera setelah runtime tersegel diinstal. `local-sync`
mengembalikan rencana yang telah disiapkan untuk ditinjau. Proses terpisah akan mengklaim kembali direktori
build sementara. Pertahankan `OMNITRON_DEV_CACHE` yang sama saat memeriksa pembersihan.

Jalankan `pnpm exec xec update local-cleanup --status` untuk melihat setiap workspace
terdaftar, upaya penghapusan terakhirnya, error apa pun, serta status worker pembersihan
pasca-penerimaan `automatic` dari `$OMNITRON_HOME/runtime/accepted-cleanup.json`
(`queued | started | deferred | complete`, yang juga ditampilkan sebagai `cleanup` pada
`xec update local-sync --status` dan `xec update local-auto --status`;
penghentian otomatis melepaskan referensi peran usang di
`runtime/local-updates/` hanya di sepanjang rantai serah terima pemilik yang diterima secara
tidak terputus), atau
`pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>`
untuk memeriksa dan menghentikan runtime terinstal yang tidak direferensikan di bawah
`$OMNITRON_HOME/runtime/releases/` (melindungi 5 versi terbaru, pohon direktori yang baru
disentuh, serta referensi aktif/rollback/Docker). Setelah interupsi, jalankan
`pnpm exec xec update local-cleanup` untuk melanjutkan. Commit lokal yang bersih menggunakan kembali
pohon `node_modules` beku terverifikasi di bawah `.runtime-build.lock` (bekerja lintas
checkout `pnpm exec` independen, menggunakan kembali tautan workspace tersegel untuk satu
ekspor subpath aditif di bawah `verifyDepsBeforeRun=error` bersarang ketat, gagal
cepat sebelum pembacaan payload saat ada tautan yang hilang atau hard link eksternal, dan membaca
klon APFS sesuai urutan tulis store di macOS), serta pemeriksaan ruang build
mendeteksi volume pendukung disk-image macOS secara otomatis (naikkan batas bawah
kapasitas 1/64, dijepit pada 1–8 GiB, dengan `OMNITRON_DEV_CACHE_RESERVE_MIB`).
Subperintah pembaruan Xec pendukung juga mencakup `xec update revalidate`,
`xec update reattest`, `xec update deploy` (mendukung baik systemd Linux maupun
kebijakan user-manager `kind: 'user'`), `xec update host-auto`,
`xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run] [--review <digest>] [--observe]`
(menyegel persiapan langsung yang belum dikonfirmasi melalui operator terverifikasi independen),
`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>] [--dry-run] [--review <digest>]`
(menghentikan entri jurnal `pending: 'prepare'` yang kedaluwarsa setelah instalasi langsung yang diterima
atau relokasi historis yang terverifikasi; tidak pernah untuk apply yang belum pasti),
`xec update fetch <commit> ... --baseline-catalog <file>`
(memisahkan pengunduhan arsip dari kunci pembaca),
`xec host-usage --node-id <uuid> --fingerprint <SHA256:...> [--tree root|outside-service|outside-workers|producer|service-data|runtime]`
(menghasilkan Pipeline baca-saja yang mengukur penggunaan disk Linux yang dialokasikan),
`xec host-operator <commit> ... --user-pair`
(mendaftarkan arsip user-manager terverifikasi di bawah `$OMNITRON_HOME/user-pair-operators/<review>`),
dan `xec release <version> --receive <run-id> --workspace <abs-dir> --prepared-commit <sha>`
(melanjutkan persiapan rilis GitHub yang terinterupsi dengan pengunduhan rentang terbatas).
Worker memeriksa identitas direktori
dan kunci build sebelum penghapusan. Runtime yang terinstal dan tanda terima pembaruan
tetap tersedia selama pembersihan berlangsung.

Persiapan bersifat baca-saja terhadap pekerjaan yang sedang berjalan. Rencananya menyebutkan secara tepat
upaya pencadangan milik lokal yang dapat dibatalkan saat pembaruan diterapkan. Pemulihan,
hasil yang tidak diketahui, dan operasi tanpa kepemilikan lokal yang terkonfirmasi tetap memblokir
admisi; operasi tersebut tidak pernah dianggap sebagai pembatalan yang berhasil.

Kesehatan aplikasi yang disiapkan tetap menjadi batas minimum penerimaan hingga verifikasi
akhir. Saat `apply`, kesehatan yang lebih buruk ditolak sebelum admisi atau perubahan proses;
rencana yang telah ditinjau tidak digantikan oleh baseline yang lebih lemah. Peningkatan kesehatan
saja tetap mempertahankan digest. Perubahan lain, termasuk generasi aplikasi,
konfigurasi, peran, dan infrastruktur, tetap memerlukan pemeriksaan yang ada.
Pratinjau infrastruktur cold-start memvalidasi generasi gateway checkout proyek yang dipertahankan
dan melabeli penolakan dengan kode `issue` bertipe
(`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`probe-unverified`, `probe-pending`, `peer-unverified`, `peer-unhealthy`), sehingga layanan
peer yang tidak sehat atau belum terverifikasi dilaporkan secara terpisah dari gateway
itu sendiri (dan `probe-pending` pada alokasi aktif yang tidak berubah dapat selesai dalam
batas waktu observasi pasca-mulai).
Hal ini tidak membuat rotasi worker menjadi kompatibel dengan rencana sebelumnya. Lihat
[batasan implementasi dan aktivasi](./backend-handoff.md#choose-the-update-mechanism).

Snapshot mulai ulang privat mempertahankan digest integritas penuhnya. Perbandingan maksud
mulai ulangnya hanya mengecualikan stempel waktu `loadedAt` proyek, sehingga memuat ulang definisi
yang identik tidak membatalkan suatu rencana. Konfigurasi, urutan peluncuran, lingkungan,
pilihan rilis, dan identitas pemilik/inventaris tetap terikat.

Penerimaan akhir mengamati peran, aplikasi, kesehatan, pemantauan sumber, definisi peluncuran
yang dipertahankan, Console, dan kontainer native dalam satu batas waktu 15 menit.
Observasi pengaktifan atau kesiapan yang secara eksplisit berstatus tertunda dapat diselesaikan dalam
anggaran waktu tersebut. Perubahan maksud atau kepemilikan asing langsung ditolak. Pembacaan yang hilang atau
observasi yang kedaluwarsa mencatat `recovery-required` tanpa secara otomatis menghentikan kandidat
yang mungkin sehat. Periksa tanda terima dan rekonsiliasi seluruh status layanan
yang sedang melayani, atau minta pemulihan; tidak satu pun dari kedua operasi tersebut mengulang pengaktifan yang belum pasti.

CLI yang dibuat dengan `af43c7e3` melaporkan anggaran waktu yang habis di `details.timeoutMs`.
Ketika suatu subsistem memberikan observasi yang tertunda, `details.lastObservation`
mengidentifikasi tahap, alasan, dan PID apa pun yang dilaporkan. Alasan yang sama muncul di
`receipt.error` saat Anda memeriksa pembaruan secara offline. Observasi `console`
dapat mengidentifikasi publikasi Console yang tertunda. Observasi `applications` dapat
menyebutkan nama aplikasi yang menunggu generasi proses baru.

Penerapan digest yang telah ditinjau terlebih dahulu mencatat `draining`. Pada build yang memuat
`d52ccdde`, rencana dengan `consolePublication` mengalokasikan container nginx baru
selagi Console dan aplikasi saat ini masih melayani permintaan. ID native, port,
konfigurasi, dan build yang di-mount harus sesuai dengan rencana. Tanda terima mencatat waktu
alokasi dimulai dan selesai di `consoleAllocation.target`. Begitu Console lama
melepaskan alamatnya, controller menjalankan container yang sama tersebut dan membaca
stempel build-nya melalui HTTP. Balasan Docker yang hilang direkonsiliasi terhadap ID yang tercatat.

Pada instans macOS yang menjalankan `d52ccdde`, launchd dapat selesai menghentikan layanan
sementara container nginx aslinya masih memegang nama dan port Console. Dalam
kasus tersebut, pembaruan melaporkan `The canonical Console belongs to another
allocation` dan menahan pengaktifan aplikasi. Kesalahan yang sama dapat memblokir pemulihan
pada build ini. Periksa ID asli di `plan.consolePublication.containerId`,
tanda terima alokasi, dan build yang dilayani melalui HTTP sebelum menjadwalkan
pemulihan berbantuan operator. Pertahankan container yang ada beserta konfigurasinya
hingga identitas yang melayani telah dipastikan.

Koordinator yang dibuat dengan `d1068168` memverifikasi container mana yang memegang
nama publik setelah penghentian terawasi. Koordinator melepaskan pendahulu yang telah ditinjau
berdasarkan ID Docker lengkapnya sebelum menjalankan controller yang dipilih. Jika Docker kehilangan
balasan, pemulihan mengamati ID tersebut menggunakan tanda terima penghentian yang sama.
Container berbeda pada nama publik akan memblokir operasi. Pemeriksaan ulang terhadap alokasi
yang sudah siap tetap mempertahankan waktu saat pertama kali siap.

Saat admisi, controller menjeda pencadangan baru dan dapat membatalkan percobaan
yang belum selesai yang tercantum dalam rencana. Percobaan yang sudah selesai diamati tanpa
memutarnya ulang. Controller
kemudian memerlukan sertifikat pemulihan baru dan maksud mulai ulang yang tidak berubah
sebelum menghentikan proses apa pun. Percobaan pencadangan baru atau revisi aktif yang berubah
memerlukan tinjauan baru. Controller yang sedang melayani mengiklankan
`runtimeRestartAdmissionProtocol: 1` untuk kontrak admisi ini.

Jeda ini tetap bertahan saat penggantian backend: controller baru membaca tanda terima
pembaruan native yang sama sebelum memulihkan jadwal dan mengizinkan efek pencadangan. Jadwal yang tersimpan
dilanjutkan setelah `accepted`, `rolled-back`, atau `aborted` dipersistensikan, meskipun
respons CLI hilang. Selama ditahan, satu pengamat bercakupan terbatas memeriksa ulang
tanda terima setelah satu detik. Pengamat ini tidak pernah menghapus klaim pencadangan yang tidak dikenal atau menulis ulang
jadwal operator. `omnitron backup schedules` melaporkan jeda tersebut; field JSON
`admission`-nya menyertakan digest/fase pembaruan atau alasan `unconfirmed` jika
buktinya hilang atau tidak valid.

Jika admisi gagal sebelum penghentian, pembaruan melepaskan jedanya sendiri dan mencatat
`aborted`; aplikasi terus berjalan tanpa mulai ulang rollback. Konfirmasi pelepasan yang hilang
menyisakan `draining` di tanda terima. Pemulihan fase tersebut hanya
melepaskan admisi rencana yang sama, tanpa menghentikan atau memulihkan aplikasi.
`omnitron backend status` terus melaporkan seluruh aktivitas dan pemblokir pemulihan.

Backend rollback juga harus mendukung boot stack yang ditinjau, kecuali jika setiap stack
sudah memiliki tinjauan pelestarian infrastruktur yang persis sama tersimpan. Menginstal kandidat
baru tidak menambahkan kemampuan ini ke runtime sebelumnya. Untuk instalasi yang lebih
lama, periksa terlebih dahulu transisi khusus backend dengan
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Setelah transisi tersebut ditinjau dan diaktifkan, siapkan `local-sync` lagi.
Langkah khusus backend mempertahankan owner dan aplikasi; rencana lokal berikutnya
mencakup mulai ulang keduanya dan mempertahankan backend yang telah ditingkatkan untuk rollback owner.
Lihat [serah terima backend](./backend-handoff.md) untuk cakupan dan kontrak pemulihannya.

Pemverifikasi terprogram mengimpor `verifyRuntimeArtifact`, `inspectRuntimeArtifact`,
`sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest`, atau
`runtimeDigestRecord` dari `@omnitron-dev/omnitron/runtime-artifact`.
`inspectRuntimeArtifact` mengembalikan pemeriksaan `assertUnchanged()` untuk snapshot
sistem berkas yang terverifikasi (`RuntimeArtifact`) dan menerima callback opsional `readDetails`
yang dieksekusi di antara verifikasi digest dan pemeriksaan kesegaran satu lintasan
terakhir. Snapshot yang berubah membatalkan
bukti tersebut; bukti ini bukan otorisasi permanen untuk mengeksekusi atau mengaktifkan.

## Lacak deployment {#trace-a-deployment}

Buka **Projects → Deployments** lalu pilih stack target. Cocokkan ID rilis dan penerima dengan operasi yang sedang Anda ikuti. Transfer yang selesai hanya mengonfirmasi pengiriman. Periksa peluncuran dan kesehatan setiap generasi sebelum menutup jendela.

| Tahap | Perintah dan bukti |
| --- | --- |
| Build | `omnitron release plan-build <project> <stack>` menulis definisi Pipeline untuk penerbit yang dipilih serta commit proyek dan framework yang disematkan. Tinjau berkas keluarannya sebelum menyimpan. |
| Inspeksi | `omnitron pipeline show <id>` membaca definisi yang tersimpan, termasuk nilai lingkungan. Jaga agar keluarannya tetap privat. Gunakan `omnitron pipeline status <runId>` untuk suatu eksekusi. |
| Verifikasi salinan pemulihan | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` memverifikasi salinan PostgreSQL dan MinIO yang dihentikan pada node terdaftar. |
| Latih migrasi | `omnitron stack prepare-rehearsal <project> <stack> <release>` menggunakan eksekusi verifikasi fisik. Kemudian `omnitron stack rehearse-migrations <project> <stack> <release>` menjalankan registri aplikasi yang telah ditinjau pada salinan privat tersebut. |
| Uji pengembalian setelah penulisan | `omnitron stack plan-recovery <project> <stack> <release>` menghasilkan definisi yang terikat pada rilis pengembalian, commit probe, dan node QA. Langkah QA-nya menjalankan `omnitron pipeline qualify-recovery` dengan pemverifikasi dan masukan yang disematkan. |
| Periksa admisi | `omnitron stack check-release <project> <stack> <release>` melaporkan apakah target menerima rilis ini. Tinjau pemblokirnya sebelum menghentikan apa pun. |

### Pulihkan balasan yang hilang {#recover-a-lost-reply}

Pertama-tama periksa eksekusi awal dengan `omnitron pipeline reconcile <runId>`. Rekonsiliasi membaca tanda terima. Balasan yang hilang saja tidak dapat memberi tahu Anda apakah penerima sudah bertindak.

- Untuk rilis yang dipilih, **konfirmasi generasi yang sedang berjalan** dengan `omnitron stack confirm-start <project> <stack>`. Sertakan `--release`, digest `--manifest`, dan `--node-id` yang asli. Perintah ini memeriksa aplikasi yang sedang berjalan tanpa meluncurkan salinan lain.
- Untuk penghentian penuh, **konfirmasi operasi awal** dengan `omnitron stack confirm-stop <project> <stack>`. Cocokkan `--operation`, `--source-node`, dan `--source-host` dengan penghentian yang telah ditinjau.
- Untuk pembaruan lokal yang terganggu, `omnitron runtime update resume-apps <digest> <project> <stack>` menampilkan pratinjau aplikasi yang dilewati setelah prasyarat gagal. Verifikasi daftar yang diusulkan sebelum menyertakan `--review`.

### Periksa instalasi yang terganggu {#inspect-an-interrupted-installation}

Untuk tahap pasif yang terganggu, gunakan `omnitron fleet rollout inspect-stage-fence <node>` dengan inspektur yang berkualifikasi. Perintah administrator Linux yang sesuai adalah `omnitron service inspect-stage-fence`. Simpan hasil observasi dan verifikasi bukti host serta boot ulang sebelum menggunakan `omnitron fleet rollout recover-stage-fence` atau padanan lokalnya `omnitron service recover-stage-fence`.

`omnitron service recover-installation` meninjau installer yang mati beserta lease-nya. Hentikan hanya lease yang telah ditinjau pada instans yang terdaftar. Langkah internal `omnitron fleet retain-bundles` merupakan bagian dari alur kerja terkelola. Simpan tanda terimanya bersama data eksekusi.

## Siklus hidup daemon {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Jalankan daemon di latar belakang. Mendeteksi
`omnitron.config.ts` secara otomatis di direktori kerja saat ini atau
direktori induk mana pun.

| Opsi                         | Efek                                                                   |
| ---------------------------- | ---------------------------------------------------------------------- |
| `-c, --config <path>`        | Jalur eksplisit ke `omnitron.config.ts`                                |
| `-p, --project <name>`       | Nama proyek awal (bawaan: deteksi otomatis dari CWD)                   |
| `-f, --foreground`           | Menjalankan daemon yang terhubung ke terminal atau supervisor          |
| `--no-infra`                 | Melewati penyediaan infrastruktur Docker                               |
| `--no-watch`                 | Menonaktifkan pemantauan berkas di seluruh daemon                      |
| `--master`                   | Penjalanan pertama: konfigurasi sebagai master dalam klaster           |
| `--slave [host:port]`        | Penjalanan pertama: konfigurasi sebagai slave; alamat master opsional  |
| `--webapp` / `--no-webapp`   | Mengaktifkan atau menonaktifkan mulai otomatis UI konsol               |

Memulai di latar depan mengembalikan kendali ke siklus hidup daemon, bukan ke penangan keluar CLI. Proses terus melayani RPC setelah inisialisasi; Titan menangani penghentiannya. Jika daemon sudah berjalan, perintah `up --foreground` lainnya akan melaporkan status tersebut dan langsung kembali tanpa menjalankan pengendali kedua.

### `omnitron down` {#omnitron-down}

Hentikan daemon — menghentikan secara halus setiap proyek terkelola, stack, dan
kontainer infrastruktur yang dimiliki oleh instalasi mandiri ini. Mendukung
`--json` global dan keluar dengan kode bukan nol jika penghentian gagal atau daemon tidak dapat dijangkau.

### `omnitron release preflight` {#omnitron-release-preflight}

Memeriksa ketersediaan alat build, kapasitas builder yang dikonfigurasi, pekerjaan
aktif dan yang sedang antre, serta dukungan untuk publikasi shared-store. Mendukung `--json` untuk gerbang CI atau
pipeline.

### `omnitron release builds [project]` {#omnitron-release-builds}

Menampilkan daftar pekerjaan build pengendali, secara opsional dibatasi pada satu `[project]` terdaftar.
Mendukung `--json` untuk klien agen atau CI.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Membaca satu pekerjaan build berdasarkan ID, termasuk gerbang, progres, dan kesalahan terakhirnya.
Berikan `--follow` untuk mengamati transisi fase hingga pekerjaan selesai; mendukung
`--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Membatalkan satu pekerjaan build yang sedang antre atau berjalan berdasarkan ID tanpa mengganggu slot yang dipegang oleh
proyek lain. Mendukung `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Membaca keputusan penerimaan deployment untuk stack lokal atau jarak jauh menggunakan
metode baca-saja yang sama seperti dialog deployment Console. Mendukung `--json` dan
keluar dengan kode bukan nol jika ditolak.

| Opsi | Efek |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: meninjau mulai ulang aplikasi pada pemilik yang sama dan kontainer yang dipertahankan |
| `--add-application <name>` | Dengan `--infrastructure preserve`, meninjau penambahan satu aplikasi independen (tanpa dependensi mulai atau migrasi) pada penerima yang mendukung `stoppedStackReconciliation` |
| `--return-expansion <digest>` | Dengan `--infrastructure preserve`, meninjau pengembalian dari ekspansi satu aplikasi (teruskan hasil tinjauan ke `stack start --deployment-review <digest>`) |
| `--prepared <digest>` | Memeriksa ulang sumber penggantian tersiapkan yang tepat |
| `--recovery-release <id>` | Meninjau rilis pemulihan yang memenuhi syarat untuk penulisan pada skema yang telah dimigrasi |
| `--recovery-run <uuid>` | ID eksekusi kualifikasi bawaan untuk rilis pemulihan |
| `--recovery-probe <commit>` | Commit Git penuh dari probe pemulihan aplikasi yang memenuhi syarat |
| `--first-write` | Memeriksa aplikasi tersupervisi dan penerimaan penulisan pertama untuk migrasi aditif |
| `--verify-run <uuid>` | Membaca ulang salinan fisik tertutup bawaan selama pemeriksaan penulisan pertama |

### `omnitron ping` {#omnitron-ping}

Memeriksa apakah daemon merespons pada soketnya. Kode keluar `0` berarti dapat dijangkau;
bukan nol berarti daemon mati atau tidak dapat dijangkau. Mendukung `--json`.

### `omnitron kill` {#omnitron-kill}

Menghentikan paksa proses daemon lokal ketika `omnitron down` tidak merespons. Tidak
melakukan pengurasan aplikasi secara halus; periksa proses yang berjalan dan tanda terima
pemilik setelahnya.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Mendaftarkan proses platform ke sistem operasi. Dalam mode residen,
pemilik menjaga aplikasi tetap berjalan sementara guardian independen mengawasi
backend. Dalam mode terkopel, daemon juga memiliki proses aplikasi, sehingga
kegagalannya dapat mengganggu aplikasi tersebut. Pengawasan OS dan pengawasan aplikasi memiliki
tanggung jawab yang terpisah.

| Perintah | Efek |
| ------- | ------ |
| `omnitron service install` | Mendaftarkan pengawasan OS; mode residen memerlukan backend dan pemilik dalam keadaan berhenti |
| `omnitron service install --prepare` | Menyiapkan definisi layanan pemilik/backend independen tanpa menghentikan proses |
| `omnitron service install --prepare --owner-runtime <sha256>` | Menyiapkan versi pemilik yang terinstal secara terpisah dari guardian/backend yang dipilih |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Akun layanan Linux khusus menerbitkan catatan pengawasan yang telah diperiksa dan mempertahankan pendahulunya. |
| `omnitron service system-pair <action>` | Administrator host meninjau, menginstal, atau menjalankan pasangan systemd khusus. Pemasangan dan penjalanan memerlukan tinjauan yang tepat. |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | Membaca kedua pratinjau runtime yang dipertahankan di bawah identitas layanan Linux khusus. |
| `omnitron service system-transition <operation>` | Mengawasi transisi pasangan systemd yang telah ditinjau (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`, `verify-forward`); `--recovery-review` juga menerima SHA-256 dari `prepared.json` sebelumnya saat mengganti operator langsung yang tidak kompatibel dan ditolak (perintah tersembunyi `omnitron service system-seal` menyegel persiapan langsung yang belum dikonfirmasi). |
| `omnitron service receiver-completion --request <base64url>` | Menyelesaikan instalasi penerima pasif yang belum terselesaikan dari sumber terverifikasi yang dipertahankan melalui pemeriksa independen tanpa memutar ulang unggahan. |
| `omnitron service receiver-retention --request <base64url>` | Menghentikan hanya duplikat terverifikasi `source/` dan `runtime.tgz` dari tahap penerima pasif sebelumnya setelah instalasi penerus biasa. |
| `omnitron service user-enrollment --request <input>` | Pemeriksaan pendaftaran user-manager Linux baca-saja (`--json` wajib; tidak menerbitkan tantangan lease atau mutasi). |
| `omnitron service user-operator <operation> --review <digest>` | Menerima atau memeriksa operator user-manager Linux yang memenuhi syarat dan tidak aktif (`inbox`, `place`, `inspect`) di bawah lease Fleet aktif. |
| `omnitron service user-pair-prepare --review <digest> --nonce <uuid> [--inbox]` | Menyiapkan proposal user-manager Linux di bawah lease Fleet aktif tanpa melakukan mutasi apa pun. |
| `omnitron service user-pair-import --command-id <digest> --review <digest> [--inbox] [--inspect]` | Mengikat operator terverifikasi dan rencana pengguna Fleet pada host terdaftar (atau memeriksa persetujuan yang dipertahankan). |
| `omnitron service user-pair <operation> --command-id <digest> --nonce <uuid>` | Mengeksekusi sekali (`execute`) atau mengamati (`observe`) perintah user-manager yang disetujui secara tepat di bawah lease Fleet aktif (worker tersembunyi `omnitron service user-pair-maintenance --selector <hex>` menangani penahanan gateway yang ditinjau). |
| `omnitron service inspect-stage-fence` / `recover-stage-fence` | Memeriksa atau memulihkan batas penahapan pasif lama selama transisi pengiriman sistem Linux |
| `omnitron service recover-installation` | Memeriksa atau memulihkan instalasi layanan OS yang terganggu |
| `omnitron service uninstall` | Menghentikan daemon yang diawasi dan menghapus layanan |
| `omnitron service status` | Apakah OS sedang mengawasi, dan apa yang dilaporkannya |

Persiapan secara bawaan menetapkan kedua peran ke runtime tersegel yang dipilih. `--owner-runtime`
memilih pemilik lain yang sudah terinstal dan terverifikasi berdasarkan SHA-256 lengkapnya. Executable bawaan
dan kapabilitas yang dideklarasikannya harus memenuhi persyaratan backend yang dipilih. Lakukan instalasi
dengan hash pemilik yang sama, hash backend yang dipilih, dan cakupan layanan yang sama setelah penghentian
yang ditinjau. Ulangi `service install --prepare` saat berhenti untuk meninjau peran terinstal
yang berbeda. Rencana yang disimpan harus tetap milik instans, direktori
eksekusi, cakupan, dan layanan bawaan yang sama; lingkungan privatnya yang telah divalidasi dipertahankan
secara persis, termasuk rahasia yang tidak ada di shell saat ini. Catatan tersimpan yang tidak valid
akan menolak persiapan. Instalasi mempertahankan pencocokan peran yang ketat di bawah kunci operasi
runtime dan mengharuskan proses berhenti serta layanan bawaan dalam keadaan diam (quiescent);
ketiadaan PID saja tidak cukup. Proses ini tidak menghentikan layanan, memilih fallback, atau
meningkatkan kapabilitas pemilik lama secara otomatis. Pembaruan khusus backend menggunakan `backend upgrade` dan mempertahankan
pemilik saat ini.

| Platform | Cakupan (`--scope user\|system`) | Yang ditulis |
| -------- | ------------------------------ | --------------- |
| macOS | `user` (bawaan untuk master) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` dalam mode residen) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` dalam mode residen) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` dalam mode residen) |
| Linux | `system` (bawaan untuk slave) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` dalam mode residen) |

**Mulai ulang hanya terjadi saat crash**, sehingga `up` dan `down` tetap mempertahankan maknanya.
Perintah `omnitron down` yang halus keluar dengan kode 0 dan tetap mati;
crash atau `SIGKILL` keluar secara tidak normal dan dijalankan ulang
(`KeepAlive={SuccessfulExit:false}` pada launchd, `Restart=on-failure`
pada systemd). Menginstal layanan tidak menghilangkan fungsi `down` dari
Anda.

Dalam mode terkopel, supervisor menjalankan `daemon-entry.js` yang sama dengan yang di-fork oleh `omnitron up`
— satu jalur kode daemon dengan dua peluncur — dan titik masuk tersebut
memegang penjaga PID instans tunggal, sehingga keduanya tidak akan pernah bisa melakukan bind
secara bersamaan.

## SDK Pengembangan {#development-sdk}

Mulai Omnitron 0.4.9, memulai atau memulai ulang aplikasi sumber akan menyegarkan konteks esbuild yang sudah ada sebelum peluncuran. Instalasi paket yang diperbaiki akan di-resolve kembali meskipun berkas sumber aplikasi tidak berubah. CLI dan RPC hanya melaporkan keberhasilan untuk aplikasi yang telah dikonfirmasi daring; periksa peluncuran yang gagal atau sedang berlangsung sebelum mencoba kembali.

| Perintah | Hasil |
| --- | --- |
| `omnitron sdk init` | Siapkan hook pnpm workspace konsumen dan lockfile distribusi |
| `omnitron sdk dev [checkout]` | Pilih SDK lokal dan pantau perubahannya; `--stack <name>` mengaktifkan penyegaran aplikasi lokal yang dipantau; `--reuse-only <digest>` menggunakan kembali build yang terverifikasi tanpa membangun ulang |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Bangun SDK, jalankan working tree lokal yang berhenti pada infrastruktur yang telah ditinjau, dan lanjutkan pemantauan. Tambahkan `--no-watch` untuk satu kali eksekusi. |
| `omnitron sdk status [--stack <name>] [--explain]` | Verifikasi impor dan tampilkan sumber yang aktif. Untuk sebuah stack, bandingkan output SDK dan generasi owner saat ini dengan tanda terima penyegaran yang tercatat. `--explain` menjalankan diagnostik luring atas metadata registri lokal, revisi/tree checkout, lockfile/input, versi SDK yang ter-resolve, dan `previous.identity` (`device-changed-without-uuid`; tanda terima macOS baru mengikat UUID volume APFS + inode) tanpa menghubungi owner (`admission: "not-checked"`). Mendukung flag global `--json`. |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | Konfirmasikan satu peluncuran `preserve` baru (atau perubahan yang terbatas pada `staticCheckoutFiles` yang dideklarasikan) pada SDK registri yang telah diterima dan tidak berubah tanpa menyentuh stack lain. Menerima ID commit konsumen huruf kecil penuh SHA-1 (40 heksa) atau SHA-256 (64 heksa) yang sesuai dengan format objek repositori. |
| `omnitron sdk prepare [checkout] --check` | Cari tahu apakah pemilihan pengembangan berikutnya memerlukan snapshot pemulihan. Hilangkan `--check` untuk mempertahankannya saat konsumen sedang melayani. |
| `omnitron sdk reconcile --stack <name> --check` | Periksa peluncuran SDK yang tercatat terhadap owner. Hilangkan `--check` untuk mengonfirmasi peluncuran yang telah diakui. |
| `omnitron sdk adopt --stack <name> --check` | Dengan konsumen dalam keadaan berhenti, tinjau berkas saat ini. `--review <digest>` menerima status yang telah ditinjau dan menyimpan percobaan sebelumnya yang belum pasti di dalam riwayat. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Pulihkan atau siapkan transisi SDK registri beku yang telah ditinjau dengan artefak rollback eksplisit (memverifikasi ID objek konsumen SHA-1/SHA-256 penuh; pada transisi pertama tanpa tanda terima SDK sebelumnya, dapat mempertahankan satu patch `@omnitron-dev/prism` yang di-commit secara persis untuk rollback di bawah `plan.before.rollbackPatch`; tetapkan `OMNITRON_SDK_INSPECTION_PNPM` ke biner pnpm absolut saat memeriksa proyek lokal sejawat yang menyematkan versi pnpm berbeda) |
| `omnitron sdk vendored` | Pulihkan arsip SDK yang di-commit dan verifikasi integritas lockfile, berkas yang terinstal, serta paket transitifnya |
| `omnitron sdk recover [--stack <name>]` | Pulihkan byte SDK yang dipertahankan dan binding dependensi tanpa membangun ulang atau menginstal |

Setiap perintah menerima `--project-dir <path>`. Pemilihan pengembang bersifat lokal pada mesin.
Pemantau berjalan di latar depan `sdk dev`; menyimpan pilihan tidak
membuat pemantau latar belakang. Biarkan perintah tersebut tetap berjalan atau lanjutkan kembali setelah keluar.

`recover` memerlukan transisi yang dipertahankan dengan kepemilikan berkas yang terverifikasi dan
aplikasi sumber yang berhenti. Dengan `--stack`, perintah ini juga memeriksa stack lokal yang disebutkan. Perintah ini
menolak menimpa suntingan yang tidak terkait atau output yang kepemilikannya tidak tercatat
sebelum build atau instalasi yang terputus. Pemulihan hanya memulihkan byte dan binding; proses ini
tidak memulai ulang aplikasi atau mensertifikasi kesiapannya. Periksa `sdk status`
dan status stack yang telah ditinjau sebelum melanjutkan pekerjaan.

Mulai Omnitron 0.4.9, `sdk status` juga memverifikasi input build Turbo saat ini,
produsen Node bawaan, dan digest output. Perintah ini melaporkan build terkini hanya
jika semuanya cocok dengan checkpoint build yang tersimpan. Sumber atau dependensi yang berubah,
build yang tidak lengkap, atau checkpoint yang lebih lama memerlukan `sdk dev` untuk membangun ulang; inspeksi
tidak pernah menginstal, membangun, atau memulai ulang aplikasi.

Untuk stack yang menjalankan instalasi SDK registri terkonfirmasi, `sdk status --stack`
juga memverifikasi generasi aplikasi baru yang dihasilkan oleh rangkaian pembaruan runtime `local-sync` yang diterima
(menggunakan baseline `registrySdk` hanya-baca yang dilampirkan oleh `runtime update prepare`
ketika `registeredPath` tertaut ter-resolve ke `root` fisiknya serta generasi yang melayani, ID owner, ID stop yang dipertahankan, dan
inventaris cocok di seluruh tahap prepare, admit, restore, dan accept). `registrySdk` merupakan
bukti baseline untuk `sdk status --stack` saja — nilai ini tidak pernah mengubah tanda terima instalasi
atau mengotorisasi pemilihan SDK, pemulihan, rekonsiliasi, atau migrasi, dan
tidak dapat diterbitkan oleh rencana yang dibatalkan, rollback, stop/start biasa,
`preservationRenewal`, atau checkout yang berubah. Selama retensi SDK, baris progres
melaporkan berkas reguler, tautan simbolik, dan MiB logis yang telah selesai paling banyak satu kali
setiap 2 detik (dan satu kali pada tahap `verify`).

Pemantauan SDK menggunakan Xec Loader untuk observasi sistem berkas. Mulai Omnitron 0.4.9, direktori yang dipantau dan berkas bersama mengikuti graf tugas Turbo; input Turbo menentukan apakah suatu perubahan memerlukan build. Deklarasikan input build di Turbo, termasuk generator dan konfigurasi bersama. Root pemantauan yang tidak didukung atau tidak terbatas menghasilkan galat eksplisit. Penyimpanan atomik dideteksi, perubahan digabungkan, dan suntingan yang dibuat selama build akan diproses setelahnya. Output yang dihasilkan dan dependensi yang terinstal tidak memicu loop pembangunan ulang. Pembatalan menutup pemantau dan menunggu build yang aktif selesai dengan stabil.
Lihat [pengembangan SDK lokal dan deployment registri](./releases.md#local-sdk-development-and-registry-deployments).

## Manajemen proyek {#project-management}

Sebuah *proyek* adalah satu repositori dengan banyak stack bernama. Daftarkan repositori tersebut
sekali saja; konfigurasi subdirektori menyumbangkan stack ke owner tersebut. Lihat
[proyek dan stack](./projects.md) untuk komposisi dan konsolidasi yang aman.

| Perintah | Efek |
| ------- | ------ |
| `omnitron project add <name> <path>` | Daftarkan repositori sekali |
| `omnitron project configuration list <project>` | Tampilkan daftar sumber konfigurasi yang dimiliki |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Impor setiap stack sumber; opsi `--registration` mempertahankan namespace yang lebih lama |
| `omnitron project configuration detach <project> <name>` | Pulihkan sumber yang diimpor sebagai registrasi mandiri tanpa memulai ulang aplikasi |
| `omnitron project topology` (proyek opsional, `--stack <name>`) | Dependensi terkonfigurasi dan peringatan cakupan; mendukung flag global `--json` |
| `omnitron project list` (alias `proj list`) | Tampilkan daftar proyek yang terdaftar |
| `omnitron project remove <name>` | Batalkan pendaftaran (tidak menghapus berkas) |
| `omnitron project scan` | Pindai bootstrap aplikasi dan laporkan kebutuhan infrastrukturnya |

Alias: `omnitron proj` berfungsi sama dengan `omnitron project`.

## Manajemen stack {#stack-management}

Sebuah *stack* adalah lingkungan bernama di dalam sebuah proyek (nilai
umum: `dev`, `staging`, `prod`). Stack membatasi cakupan deployment dan
infrastruktur ke subset aplikasi milik proyek.

| Perintah | Efek |
| ------- | ------ |
| `omnitron stack list [-p project]` (alias `stacks list`) | Semua stack di seluruh proyek (filter dengan `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Buat stack baru (`-t, --type local\|remote\|cluster`, default `local`; `-a, --apps` nama dipisahkan koma atau `all`, default `all`) |
| `omnitron stack delete <project> <stack>` | Hapus sebuah stack |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Status per aplikasi di dalam stack (dan opsi menunggu konfirmasi deployment jarak jauh) |
| `omnitron stack progress <project> [stack]` | Observasi transfer jarak jauh terbaru per stack, node, dan aplikasi, termasuk ID operasinya serta ID rilis apa pun |
| `omnitron stack diagnose <project> <stack>` | Pemeriksaan prasyarat baca-saja dan perubahan yang direncanakan sebelum mulai |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | Pratinjau atau konfirmasi administrator atas [observasi kontainer yang dipertahankan](#revalidate-local) (`--checkout-restart` menjembatani backend lokal sebelumnya yang mendahului pemulihan restart gateway checkout). Membiarkan aplikasi tetap berhenti atau berjalan seperti kondisi semula. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Pratinjau atau konfirmasi administrator atas [muat ulang Lua gateway lokal](#reload-local-gateway) pada stack working-tree lokal yang sedang berjalan dengan kontainer yang dipertahankan (`--revalidate` memeriksa setelah restart Docker). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Tinjau perubahan gateway lokal setelah cold start tanpa menjalankan aplikasi.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Ambil rilis yang belum ada dari store yang dikonfigurasi, periksa admisi target, dan siapkan arsip di stack lokal atau jarak jauh |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Mulai stack. Rilis eksplisit menjadi pilihan lokal yang persisten. Startup berikutnya menggunakannya kembali. Dengan `--infrastructure preserve`, `--add-application` / `--return-expansion` menerapkan atau membalikkan ekspansi satu aplikasi. |
| `omnitron stack start <project> <stack> --working-tree` | Mulai stack lokal yang berhenti dari sumber terdaftarnya dan hapus pilihan rilisnya. Stack khusus-rilis menolak opsi ini. |
| `omnitron stack resume <project> <stack>` | Lanjutkan rilis yang dipertahankan pada node dalam penghentian klaster terkonfirmasi. Hasil parsial dan belum terkonfirmasi keluar dengan kode bukan nol. Periksa setiap node dalam output `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Periksa setiap target dengan `--dry-run`. Defaultnya menghentikan aplikasi dan kontainer, sambil mempertahankan volume. Tambahkan `--keep-infrastructure` untuk menghentikan aplikasi sambil mempertahankan kontainer dan kepemilikan. Gunakan mode dan digest yang sama untuk eksekusi. |
| `omnitron stack runtime <project> <stack>` | Tampilkan detail runtime (kontainer, port) |

Penghentian pemeliharaan khusus aplikasi juga menonaktifkan kelanjutan aplikasi otomatis
dan mempertahankan rilis yang dipilih. Restart backend atau owner tidak menjalankannya
kembali; gunakan `stack start` secara eksplisit. Kedua mode penghentian berbagi izin,
peninjauan, pagar eksekusi, dan tanda terima per node yang sama. Node jarak jauh lawas yang tidak dapat
mengonfirmasi retensi akan memblokir persiapan alih-alih menerima fallback yang bersifat destruktif.
Lihat [penghentian stack terkonfirmasi](./projects.md#confirmed-stack-stops).

### Setelah restart Docker lokal {#revalidate-local}

Jika kontainer yang sama kembali sehat tetapi generasi yang diamatinya
berubah, administrator dapat meninjau bukti pada backend yang sedang berjalan.
Hal ini memerlukan stack lokal terdaftar yang memiliki infrastrukturnya sendiri, alokasi
yang dipertahankan, dan persetujuan startup preserve yang sudah ada.

```bash
omnitron --json stack revalidate sample dev
```

Bandingkan proyek, stack, ID kontainer, dan perubahan dalam pratinjau.
Periksa `data.launch` sebelum memutuskan apakah akan mengonfirmasi.

| Apa yang berubah? | `data.launch` | Efek konfirmasi |
| --- | --- | --- |
| Persetujuan masih cocok | `unchanged` | Persetujuan peluncuran yang tersimpan tetap berlaku saat ini. |
| Hanya observasi native yang berbeda | `renew` | Omnitron memperbarui persetujuan menggunakan observasi tersebut. |
| Peluncuran sebelumnya tidak dapat direproduksi dari bukti baru | `separate-review-required` | Pemantauan menerima observasi baru. Peluncuran yang tersimpan tetap tidak berubah. |

Jika startup memerlukan peninjauannya sendiri, periksa dengan
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Untuk mengonfirmasi, teruskan `data.digest` yang persis sama ke
`omnitron stack revalidate sample dev --review <digest>`. Tindakan ini memeriksa
kontainer lagi. Kontainer pengganti atau perubahan owner, konfigurasi,
maupun binding ingress akan memblokir konfirmasi. Tidak ada langkah yang memulai aplikasi,
memprovisikan kontainer, memilih rilis, atau menjalankan migrasi.

### Muat ulang modul Lua gateway lokal {#reload-local-gateway}

Pada stack working-tree lokal yang sedang berjalan dan dimiliki secara independen dengan kontainer
gateway yang dipertahankan, administrator dapat meninjau dan memuat ulang satu file
`lua/*.lua` yang sudah ada (mode `0644`) yang berubah di antara dua commit Git 40-karakter
yang berbeda tanpa menghentikan aplikasi atau mengganti kontainer.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

Pratinjau membaca kedua commit dari objek Git lokal, memverifikasi bahwa HEAD, indeks Git,
dan file terpasang yang aktif cocok dengan `--to`, memvalidasi empat mount gateway
baca-saja (`nginx.conf`, `docker-entrypoint.sh`, `maintenance.html`, `lua`),
serta mengembalikan `operation: "reload"` (atau `"adopt"` ketika muat ulang yang sebelumnya dikonfirmasi
hanya menunggu rekonsiliasi monitor) bersama `digest` SHA-256 64-karakter.
Konfirmasi dengan `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Muat ulang menguji konfigurasi OpenResty, mencatat tanda terima niat privat di bawah
`~/.omnitron/gateway-reloads/<container-id>/checkout.json`, mengirim satu sinyal
`HUP`, menunggu worker pengganti di bawah master yang sama, dan memperbarui persetujuan
start tersimpan hanya ketika `launch` bernilai `renew`. Jika pengakuan RPC hilang
selama konfirmasi, CLI keluar dengan kode bukan nol beserta `outcome: "unknown"` dan tidak
mencoba ulang secara otomatis; periksa stack dan pratinjau lagi sebelum mengambil tindakan lain.

Untuk stack lokal yang dinonaktifkan, gunakan `--retained-stop <uuid>` dengan penghentian `--keep-infrastructure` yang selesai saat ini (penghentian gateway dingin di mana tidak ada monitor infrastruktur aktif yang berjalan menetapkan `coldGateway: true` di `stack stop --keep-infrastructure --dry-run` serta memerlukan konfirmasi inventaris independen dan `--review <digest>` eksplisit, dengan mencatat `retainedGatewaySha256`). `--revalidate` dan `--retained-stop` saling eksklusif, dan `--retained-stop` harus berupa UUID v4 huruf kecil. Periksa setiap ID kontainer yang dipertahankan, waktu mulai, dan hash Lua. Pertahankan commit dan UUID penghentian yang sama saat menambahkan `--review <digest>`. Pratinjau dan konfirmasi melaporkan `savedStart: null` dan `launch: "separate-review-required"`. Aplikasi tetap berhenti. Tanda terima gateway tidak mengotorisasi SDK, pencadangan, atau migrasi basis data.

### Restart dengan infrastruktur yang dipertahankan {#restart-with-preserved-infrastructure}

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

Startup preservasi memeriksa ulang admisi rilis dan bukti infrastruktur native.
Proses ini melewati provisi, penyiapan, migrasi, unggahan statis, dan provisi
lingkungan; ketidakcocokan akan menolak startup. Perubahan runtime atau jalur terpasang
dapat membatalkan validitas digest sebelumnya, sehingga memerlukan peninjauan ulang.

`stack stop --keep-infrastructure` secara persisten memilih kebijakan preservasi. Startup
biasa atau autostart tidak dapat menggantikannya secara diam-diam dengan rekonsiliasi.
`--infrastructure reconcile` eksplisit merupakan operasi provisi, penyiapan, dan migrasi
yang ditinjau secara terpisah. Lihat [kepemilikan infrastruktur](./infrastructure.md#infrastructure-ownership)
untuk batas tanggung jawab.

Sebelum startup pertama atau setelah mengubah lingkungan:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Laporan yang sama muncul di bawah **Stacks → Diagnose** di Console. JSON mencakup
`checkedAt`, `durationMs`, `status`, `checks` terstruktur, dan cakupan `deferred`
eksplisit. Kode keluar `0` berarti pemeriksaan prasyarat lolos, kemungkinan dengan rencana
pembuatan/pengunduhan; `1` berarti ditemukan pemblokir; `2` berarti bukti tidak lengkap
atau permintaan gagal. Pemeriksaan prasyarat yang berhasil tidak mensertifikasi migrasi
basis data atau startup aplikasi. Tidak ada provisi atau migrasi yang dijalankan.

Pemeriksaan Docker lokal mencakup kepemilikan kontainer yang dideklarasikan, perubahan spesifikasi,
kesehatan, ketersediaan image dan volume bernama, bind mount, serta konflik port host.
Pemeriksaan host target jarak jauh tetap secara eksplisit tidak lengkap; `infra inspect` dan
`node check` menyediakan bukti pelengkap. Konfigurasi proyek adalah konfigurasi
yang dimuat oleh daemon; muat ulang setelah mengedit file konfigurasi proyek.

### Pindahkan stack yang berhenti ke node yang telah ditinjau {#move-a-stopped-stack}

| Perintah | Apa yang ditetapkannya |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Tangkap deklarasi deployment portabel pada mesin build yang memenuhi syarat. |
| `omnitron stack review-host-bindings <project> <stack>` | Baca konfigurasi host publik dan digest unit untuk rilis dan penerima. |
| `omnitron host-config attest <profile>` dan `omnitron host-config receive <ticket>` | Atestasi konfigurasi privat terpasang dan otorisasi instalasi pasif berumur pendek pada penerima Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Pasang konfigurasi host yang telah ditinjau menggunakan tiket penerima. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Periksa subalamat mainnet Monero yang diterbitkan terhadap dompet menggunakan sidik jari bergaram yang dibaca dari input standar. |
| `omnitron stack select-placement <project> <stack> --from-node <id> [--release <id>] [--prepared <digest>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Tinjau rilis dan penerima milik stack yang berhenti. Meneruskan digest yang dikembalikan ke `--review` akan mencatat penempatan tersebut (konfirmasi peluncuran dengan `stack confirm-start --journal-run <ids...>`). |

Keputusan penempatan mengidentifikasi tujuan. Verifikasi kesehatan runtime dan data aplikasi setelah peluncuran. [Siklus hidup rilis](./releases.md)

## Siklus hidup aplikasi {#app-lifecycle}

`omnitron watch` mengendalikan observasi sumber untuk satu aplikasi. Gunakan `omnitron watch status <app>` untuk memeriksa pendaftarannya (mencetak `Source build <state> · attempt <N> · accepted <N|none>` bila tersedia), `omnitron watch suspend <app>` untuk menahannya selama proses berjalan, dan `omnitron watch resume <app> <receipt>` untuk memulihkan pendaftaran tersebut bagi perubahan di masa mendatang.

Perintah-perintah ini menerima argumen `[app]`. Tanpa nama aplikasi, perintah
beroperasi pada **semua** aplikasi terkelola.

`start`, `stop`, dan `restart` hanya mengeluarkan output teks serta menolak `--json` dan
`OMNITRON_OUTPUT=json` sebelum memulai tindakan. Gunakan `omnitron list --json`
untuk observasi terstruktur atas status aplikasi yang dihasilkan.

| Perintah | Efek |
| ------- | ------ |
| `omnitron start [app]` | Memulai aplikasi bernama melalui daemon yang sedang berjalan. Start seluruh armada juga dapat memulai daemon yang berhenti. |
| `omnitron stop [app] [-f]` | Menghentikan aplikasi yang dipilih. Teruskan `--force` untuk meminta penghentian paksa. |
| `omnitron restart [app]` | Hentikan + mulai |
| `omnitron reload [app]` | Memuat ulang child tersupervisi secara berurutan untuk aplikasi bootstrap bernama, berhenti pada kegagalan child pertama, perubahan identitas, atau batas waktu kesehatan 30 detik. Aplikasi klasik melakukan restart penuh. Perintah massal saat ini memicu restart penuh. |

Gunakan nama aplikasi lengkap seperti `omnitron start project/test/api` atau `omnitron stop project/test/api` untuk membatasi permintaan ke satu grup proses. Aplikasi yang sudah ada menggunakan definisi peluncuran terdaftarnya, termasuk setelah proyek dimuat ulang. Nama pendek yang dipakai bersama oleh dua stack mengharuskan operator memilih nama lengkapnya. Ketika handle terdaftar tidak ada, start dan restart menerima deklarasi dari proyek dan stack yang cocok. Jika start bernama tidak dapat menjangkau daemon, perintah keluar dengan galat. Memulai daemon dengan `omnitron up` juga dapat memulai stack yang dikonfigurasi. Gunakan `omnitron stop all` untuk menangani setiap aplikasi terkelola. Operasi-operasi ini memerlukan daemon yang responsif. Selalu konfirmasi status aplikasi yang teramati dengan `omnitron list --json` setelah pesan daemon tidak tersedia atau koneksi terputus alih-alih mencoba ulang secara membabi buta. Gunakan `omnitron down` untuk mematikan daemon secara eksplisit.

Perintah `stop` bernama mengendalikan grup proses saat ini; perintah ini **tidak** mempertahankan
pengecualian aplikasi di dalam stack yang diaktifkan. Start stack berikutnya atau pemulihan saat boot
dapat memulai aplikasi tersebut kembali. Jangan gunakan tanda terima stop yang berhasil sebagai
jaminan bahwa suatu port atau identitas beban kerja tetap tersedia untuk penggantinya.
`stack stop` mencatat intensi tahan lama untuk **seluruh stack**; perintah ini bukan pengganti
untuk mengecualikan satu aplikasi sementara saudaranya tetap aktif.
[Kontrak owner tercakup](./backend-handoff.md#owner-compatibility) menyediakan
pembatas tingkat lebih rendah, tetapi siklus hidup per aplikasi publik belum mengekspos
jaminan tersebut.

## Informasi {#information}

| Perintah | Efek |
| ------- | ------ |
| `omnitron list` (alias `ls`) | Satu baris per aplikasi, lalu satu per proses topologi |
| `omnitron status` | Ringkasan seluruh daemon (aplikasi, uptime, leader, infra) |
| `omnitron config [--json]` | Mencetak konfigurasi ekosistem yang telah diselesaikan |
| `omnitron init [--force]` | Menulis starter di direktori saat ini. Menimpa konfigurasi yang sudah ada memerlukan konfirmasi atau `--force` eksplisit. |
| `omnitron init --existing --check` | Pratinjau deklarasi kerangka kerja dan konfigurasi untuk paket atau workspace yang sudah ada. |
| `omnitron init --existing` | Menulis konfigurasi aplikasi dan stack kosong untuk pendaftaran. |

Membatalkan prompt penimpaan dengan Ctrl+C mempertahankan konfigurasi yang ada dan keluar dengan status `130`. Penggantian noninteraktif memerlukan `--force`. Sejak Omnitron 0.4.15, `--automation`, `--database`, dan `--service` memilih kapabilitas independen untuk [starter proyek](./projects.md#choose-a-project) baru. Untuk workspace yang sudah ada, ikuti [panduan pendaftaran](./projects.md#bring-an-existing-project).

**Membaca baris child pada `omnitron list`.** Setiap baris yang menjorok ke dalam adalah
satu entri dari topologi proses aplikasi, dan dua kolomnya menyatakan
sesuatu yang tidak dapat dinyatakan oleh satu angka saja.

Entri pool — yang mendeklarasikan `instances > 1` — menjalankan beberapa
proses dan baris tersebut mencetak salah satu pid-nya, sehingga juga mencetak
jumlah worker aktifnya: `transform (worker) ×2`. Ketika jumlah itu telah
menyimpang dari apa yang dideklarasikan topologi, nilainya ditampilkan sebagai `×1/2` dalam
warna kuning; `doctor` melaporkan penyimpangan yang sama sebagai temuan.

`RST` menampilkan `-`, bukan `0`, ketika tidak ada yang menghitung restart baris tersebut.
Supervisor menyimpan hitungan restart per child, dan pool bukanlah
child supervisor, sehingga untuk baris pool jawaban yang jujur adalah bahwa hal tersebut
tidak dilacak. `0` akan membuat "tidak pernah di-restart" dan "tidak dihitung"
tampak identik.

`UPTIME` adalah waktu aktif dari proses yang pid-nya dicetak pada baris tersebut —
bukan waktu aktif aplikasi. Child yang di-restart satu jam lalu di bawah aplikasi yang
sudah berjalan selama seminggu akan terbaca satu jam.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Perintah ini menggunakan kolektor terbatas yang sama seperti Console **System**. Node bernama dikueri melalui mesh terautentikasi. JSON menyertakan target, waktu pengumpulan, kelengkapan, dan snapshot lengkap. Periksa `snapshot.unanswered` untuk kegagalan per kolektor. Kode keluar 1 menunjukkan pembacaan yang tidak tersedia, usang, atau parsial, atau jam host yang terlalu jauh ke depan. JSON tetap berisi setiap pengukuran yang berhasil.

Start stack juga mengekspos hasilnya dalam JSON. `outcome: "confirmed"` mensyaratkan stack yang berjalan, setiap aplikasi yang dilaporkan online, dan tidak ada infrastruktur atau node yang hilang. Balasan parsial menyertakan sumber daya yang terdampak dan menetapkan kode keluar 1. Batas waktu transport meninggalkan hasil dalam status belum terkonfirmasi. Periksa stack dan riwayat deployment sebelum mengulangi permintaan.

## Pemantauan {#monitoring}

Mode residen menggunakan layanan owner dan guardian backend independen. Lihat [penggantian backend](./backend-handoff.md#independent-os-supervision) untuk persiapan, pemulihan crash, cakupan sistem, dan batasan kegagalan owner.

### `omnitron logs [app]` {#omnitron-logs-app}

Menampilkan ekor log secara langsung. Hilangkan `[app]` untuk membaca log milik daemon sendiri.

| Opsi | Efek |
| ------ | ------ |
| `-f, --follow` | Mengalirkan entri baru |
| `-n, --lines <N>` | Menampilkan N entri terakhir (bawaan `50`) |
| `-l, --level <lvl>` | Tingkat keparahan minimum untuk `trace`, `debug`, `info`, `warn`, `error`, atau `fatal`. Gunakan `unknown` atau level yang ditentukan aplikasi untuk pencocokan persis. |
| `-g, --grep <pattern>` | Menyaring berdasarkan regex pesan |
| `--file` | Membaca dari file log (fallback otomatis saat daemon offline) |
| `--status` | Menampilkan status pengambilan lokal, antrean tahan lama, dan commit basis data |
| `--node <name-or-id>` | Membaca catatan tereplikasi dari satu node jarak jauh terdaftar; tidak pernah fallback ke file lokal |

Gunakan handle aplikasi lengkap untuk diagnostik produksi:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` menyelesaikan nama node atau awalan ID unik melalui registri dan menggunakan
kontrak `OmnitronLogs.streamLogs` yang sama seperti Console. `--node` dan `--file`
saling eksklusif. Hilangkan `--node` untuk mesin lokal. Output JSON mencatat
sumber dan node; hasil kosong tidak membuktikan bahwa tidak ada permintaan yang terjadi.

### `omnitron monit` {#omnitron-monit}

Dasbor terminal interaktif yang menampilkan status per proses secara langsung, CPU, memori RSS,
dan hitungan restart. Tekan `q` untuk keluar; menolak `--json`.

### `omnitron health [app]` {#omnitron-health-app}

Laporan kesehatan komposit daemon dan aplikasi dari indikator `titan-health`.
Hilangkan `[app]` untuk ringkasan daemon lengkap; mendukung `--json` dan keluar dengan status bukan nol
ketika status keseluruhan menurun atau tidak sehat.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Snapshot CPU saat ini, memori, latensi, penghitung RPC, dan konfirmasi penyimpanan metrik
(`storage.status`). Mendukung `--json`.

| Opsi | Efek |
| --- | --- |
| `--local-postgres-waits` | Memeriksa wait agregat, penghitung tabel, `databaseBytes` seluruh basis data, ukuran relasi (`metrics_samples`, `logs`, `sync_ingested`), serta ukuran/pemindaian indeks `metrics_samples` menggunakan profil PostgreSQL control-plane lokal |

### `omnitron telemetry reset` {#telemetry-reset}

Administrator dapat mereset metrik dan log operasional secara terpisah di CLI atau Console.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Administrator dapat meninjau ukuran riwayat yang dipilih dengan `--dry-run` (bawaan). `--scope` menerima `metrics`, `logs`, atau `both`. `--review` dan `--receipt` memerlukan UUID v4 huruf kecil dan tidak dapat digabungkan satu sama lain atau dengan `--dry-run`; flag `--scope`, `--review`, atau `--receipt` duplikat dan argumen posisional berlebih akan ditolak. Reset menghapus permanen riwayat tersebut untuk semua aplikasi di basis data PostgreSQL controller (`public.metrics_samples` dan/atau `public.logs`), termasuk salinan tersinkronisasi. Catatan audit, tanda terima sinkronisasi, file log, cadangan, dan basis data jarak jauh tetap utuh. Entri yang diantrekan atau entri baru dapat muncul setelah reset.

Konfirmasi sekali dengan `--review <uuid>` dalam sesi dan cakupan yang sama dalam waktu dua menit. Kegagalan validasi pra-mulai melaporkan `outcome: "not-started"`. Jika respons konfirmasi hilang, CLI keluar dengan status `1` dan mengembalikan `{ scope, outcome: "unknown", receiptCommand }`; periksa `--receipt <uuid>` dengan cakupan yang sama alih-alih mengulangi reset.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Memeriksa kesehatan yang dilaporkan aplikasi, kesiapan yang dideklarasikan, dan ketersediaan HTTP/TCP.
Proses yang aktif atau HTTP 200 tidak dapat mengesampingkan pemeriksaan aplikasi yang gagal. Tanpa nama
aplikasi, menyertakan setiap aplikasi lokal dan infrastruktur stack yang dideklarasikan.

Gunakan `omnitron --json health-check [app]` untuk laporan terstruktur yang sama. Baik
mode manusia maupun JSON keluar dengan status 1 ketika ada pemeriksaan yang menurun atau tidak sehat;
output JSON mempertahankan setiap pemeriksaan beserta alasannya.

### `omnitron discover` {#omnitron-discover}

Memindai kontainer Docker lokal dan host SSH terdaftar melalui
`OmnitronDiscovery.scanAll` untuk menampilkan proses dan kontainer terkelola Omnitron
yang belum dilacak di registri. Berguna saat mengadopsi armada yang sudah ada.

## Penskalaan {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Mengubah ukuran satu pool proses yang dideklarasikan dalam aplikasi bootstrap yang sedang berjalan. Nama
proses wajib diisi; aplikasi klasik dan proses singleton tidak dapat diubah ukurannya.
Jumlah harus berupa bilangan bulat aman positif. Pool tetap menerima 1 hingga
`maxInstances` yang dikonfigurasi (ukuran yang dideklarasikan ketika tidak ada nilai maksimum yang dikonfigurasi).
Pool otomatis mempertahankan ukuran awal yang dideklarasikan sebagai nilai minimum dan menggunakan
nilai maksimum yang dikonfigurasi, atau empat kali ukuran awalnya jika dihilangkan.

Hal ini mengubah keanggotaan runtime hingga restart. Perintah ini tidak menulis ulang konfigurasi
aplikasi; restart memulihkan ukuran yang dideklarasikan, dan penskalaan otomatis tetap
aktif. Hasilnya melaporkan jumlah yang teramati pada pool yang dipilih. Untuk agen,
`omnitron --json scale <app> <count> --process <name>` mengembalikan permintaan,
observasi, dan `lifetime: "until-restart"`. Jika permintaan yang dikirim mengalami batas waktu atau
hasilnya tidak diketahui, periksa pool tersebut sebelum mencoba ulang.

Owner harus mengiklankan `processPoolResize@1`. Owner yang lebih lama menolak permintaan
tanpa mengubah aplikasi. Memperbarui backend saja tidak menambahkan kapabilitas
ini ke owner yang sedang berjalan.

## Diagnostik {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Satu pemindaian menyeluruh atas seluruh instalasi, melaporkan masalah beserta
bukti yang mengidentifikasinya dan perintah yang memperbaikinya.

Perintah ini membaca database secara langsung alih-alih melalui daemon,
karena daemon yang skemanya hilang masih dapat menjawab RPC dengan
sangat baik.

**Yang diperiksa.** Setiap `id` temuan diawali dengan area asalnya,
sehingga tabel ini merupakan daftar yang sama dengan yang digunakan oleh output:

| Area | Yang diperiksa |
| ---- | ---------------- |
| `daemon` | Apakah merespons, seberapa cepat, apakah baru saja dimulai ulang, dan apakah sedang mengagregasi metrik |
| `app` | Aplikasi terkelola beserta sub-prosesnya, dan port yang diklaim terhadap port tempat aplikasi merespons |
| `disk` | Ruang kosong pada filesystem instance serta kondisi Linux RAID atau NVMe. [Periksa peringatan penyimpanan](./diagnostics.md#host-storage-health). |
| `infra` | Container infrastruktur, kesegaran probe bawaannya (`infra.health-probe`), margin kapasitas penyimpanan/MinIO dan cakupan kebijakan job (`infra.minio-capacity`, `infra.storage-reserve`, `infra.storage-job`, `infra.volume-capacity`, `infra.volume-comparison`), port yang dipublikasikan, serta container yang terlepas dari stack |
| `db` | Keterjangkauan, tabel yang dibutuhkan daemon, migrasi yang tertunda, serta ukuran/bloat tabel pada `public.logs` dan `public.metrics_samples` (termasuk usia baris tertua dan panduan untuk pratinjau `omnitron telemetry reset --scope <metrics\|logs> --dry-run`) |
| `build` | Source yang lebih baru daripada hasil build-nya, source yang belum pernah di-build, dan daemon yang lebih lama daripada build yang sedang dijalankan |
| `webapp` | Apakah konsol sedang disajikan dan apakah proxy-nya menjangkau daemon |
| `logs` | Satu pesan yang mendominasi error hari itu; pengulangan yang mendominasi ketika tidak ada satu pesan tunggal yang dominan; baris yang tersimpan dua kali; operasi yang diulang tanpa batas |
| `alerts` | Aturan peringatan yang diaktifkan tetapi ekspresinya tidak akan pernah terpicu |
| `metrics` | Apakah pembacaan CPU atau memori ada yang masuk sama sekali |
| `project` | Konfigurasi setiap proyek terdaftar, dibaca dari file alih-alih dari daemon |
| `auth` | Metode RPC mana yang menjawab tanpa kredensial, dan apakah daemon dapat dijangkau dari luar host ini |
| `doctor` | Pemeriksaan yang gagal karena masalahnya sendiri, sehingga celah pemeriksaan tidak pernah luput tanpa laporan |

| Opsi | Efek |
| ------ | ------ |
| `--json` | Output yang dapat dibaca mesin (lihat di bawah) |
| `--volumes-only` | Memeriksa volume terpasang sesuai permintaan (dikelompokkan berdasarkan sidik jari socket, perangkat, dan ID filesystem, serta mendeteksi `capacityVaries`) |
| `--compare-volumes <file>` | Membandingkan pengamatan volume terpasang saat ini dengan snapshot JSON `--volumes-only` yang tersimpan |
| `--storage-job <file>` | Memeriksa JSON `StorageJobPolicy` lokal (`<= 128 KiB`, dimiliki pemanggil, tanpa symlink/penulisan grup/publik; saling eksklusif dengan `--compare-volumes`) terhadap `OmnitronInfra.observeStorage()` tanpa mereservasi ruang atau memverifikasi penulisan (`data.jobCoverage`, `writeVerified: false`, temuan `infra.storage-job` jika cakupan tidak lengkap) |

Kode keluar bernilai `1` apabila ada temuan dengan tingkat keparahan `error`, sehingga
berfungsi sebagai gerbang CI.

**Arti "no problems found".** Pemeriksaan yang tidak dapat dijalankan
dilaporkan secara terpisah dari pemeriksaan yang berhasil dijalankan dan tidak menemukan apa pun:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Database yang tidak dapat dijangkau menggugurkan lima pemeriksaan bersamanya dan
daemon yang tidak merespons menggugurkan tujuh pemeriksaan. Tanpa bagian tersebut,
celah pemeriksaan yang senyap dan hasil yang bersih akan tercetak identik, padahal keduanya mengarahkan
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
`project.config-unloadable`, dan sebagainya. Entri `skipped` menyebutkan
id yang seharusnya dilaporkan oleh pemeriksaannya, atau `prefix.*` jika suatu pemeriksaan
melaporkan beberapa temuan.

`project.config-unloadable` penting untuk diketahui sebelum Anda
membutuhkannya: daemon menolak dijalankan terhadap konfigurasi yang tidak dapat dimuatnya,
alih-alih berjalan tanpa aplikasi sama sekali, sehingga temuan ini sama dengan apa yang akan diberitahukan oleh
`omnitron up` yang gagal di direktori proyek tersebut. Pemeriksaan
ini membaca file secara langsung alih-alih bertanya kepada daemon, karena
daemon yang memegang konfigurasi yang dimuatnya berjam-jam lalu tidak dapat memberi tahu Anda bahwa
file tersebut telah disunting sejak saat itu.

### `omnitron storage roots` {#omnitron-storage-roots}

Mempratinjau atau menyimpan identitas filesystem lokal instance (`device` + `inode`) untuk
reservasi batch penyimpanan controller opsional (dapat diisi awal melalui
`OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT`, dan
`OMNITRON_STORAGE_SCRATCH_ROOT`):

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

Tambahkan `--native` untuk menargetkan host lokal native secara langsung. Pada daemon master
terkelola dengan root virtual yang dikonfigurasi, root ini juga mengaktifkan
[perlindungan cadangan metrik controller](./observability.md#virtual-host-reserve-protection).
Lihat [Root penyimpanan dan reservasi batch](./infrastructure.md#storage-roots-and-batch-reservations).

### `omnitron inspect <app>` {#omnitron-inspect-app}

Diagnostik mendalam untuk sebuah aplikasi — layanan yang diekspos, rincian
memori, permintaan yang tertunda.

| Opsi | Efek |
| ------ | ------ |
| `--graph` | Merender grafik dependensi DI langsung alih-alih memori/layanan |
| `--format <mermaid|dot|json>` | Format grafik (bawaan `mermaid`) |
| `--focus <token>` | Membatasi grafik ke satu token beserta closure-nya |
| `--direction <ancestors|descendants|both>` | Arah closure (bawaan `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Memanggil metode RPC pada aplikasi terkelola:

```bash
omnitron exec api users findById u_42
```

Argumen diuraikan sebagai JSON jika terlihat seperti JSON, jika tidak maka dianggap
sebagai string.

### `omnitron env <app>` {#omnitron-env-app}

Menampilkan variabel lingkungan yang telah di-resolve untuk sebuah aplikasi (setelah menggabungkan
override proyek, stack, dan per-aplikasi) dengan nilai rahasia yang disamarkan secara bawaan. Mendukung
`--json`.

| Opsi | Efek |
| --- | --- |
| `--reveal` | Menampilkan nilai rahasia dalam teks biasa (khusus `admin`; memanggil `OmnitronDaemon.revealEnv` dan mencatat entri di jejak audit) |

## Daemon jarak jauh {#remote-daemons}

Gunakan [pemeriksaan peran dan proses](#check-a-running-node) yang sama untuk node lokal dan jarak jauh.

| Perintah | Efek |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Mendaftarkan remote (port bawaan `9700`) |
| `omnitron remote remove <alias>` | Menghapus pendaftaran |
| `omnitron remote list` | Menampilkan daftar remote terdaftar |
| `omnitron remote status <alias\|uuid> [--health]` | Memeriksa peran yang berjalan, pengamatan pemilik, dan proses aplikasi berdasarkan alias atau UUID node terdaftar yang persis (berikan `--health` untuk menyertakan kondisi daemon/aplikasi saat ini dengan kode kegagalan yang terukur) |

## Operasi fleet {#fleet-operations}

Mengagregasi di seluruh remote (dan daemon lokal).

| Perintah | Efek |
| ------- | ------ |
| `omnitron fleet status` | Status di seluruh fleet |
| `omnitron fleet health` | Kondisi kesehatan di seluruh fleet |
| `omnitron fleet metrics` | Metrik teragregasi di seluruh fleet |
| `omnitron fleet list` | Menampilkan daftar anggota fleet dengan kesegaran heartbeat dan revisi penahanan penempatan aktif |
| `omnitron fleet drain <member-id> [--apply]` | Mempratinjau (bawaan) atau menempatkan penahanan penempatan endpoint persis; proses yang berjalan tetap aktif |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | Mempratinjau atau menghapus penahanan penempatan ketika anggota memiliki heartbeat yang segar (`<= 30s`) dan revisi yang cocok |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | Mempratinjau atau menghapus penahanan penempatan pada anggota yang offline dan menandainya offline (`admin`) |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | Memverifikasi pool aset statis lokal yang telah dipublikasikan sebelumnya terhadap byte permintaan dan tanda terima yang disematkan |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | Mengamati transisi sistem Linux langsung dan pratinjau boot rollback tersimpan tanpa menghentikan beban kerja |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | Menggerakkan atau memeriksa transisi sistem Linux (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `observe-external`, `status`); `observe-external` memerlukan `--review <sha256>` dari digest tanda terima `runtime update status --journal` host yang diterima untuk merekonsiliasi instalasi langsung yang selesai secara independen pada rencana schema-5 yang belum pernah dicoba |
| `omnitron fleet rollout system-seal <review\|seal\|observe> <inboxId> --manifest <sha256> --recipient-review <sha256> --revision <n> --host-review <sha256> --operator-inbox <uuid> --operator-manifest <sha256> --operator-recipient <sha256> [--seal-review <sha256>]` | Menyegel persiapan Linux langsung yang belum terkonfirmasi melalui operator terverifikasi independen tanpa memulai penggantian |
| `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> --manifest <sha256> --review <sha256> --inspector <uuid> --inspector-manifest <sha256> --inspector-review <sha256> [--completion <sha256>]` | Menyelesaikan atau memeriksa instalasi penerima pasif yang belum terselesaikan menggunakan inspektur terpasang yang independen |
| `omnitron fleet rollout user-enrollment <file>` | Memeriksa manajer pengguna Linux yang terdaftar secara read-only sebelum menyusun `userDeploymentPolicy` |
| `omnitron fleet rollout user-operator <file> [--review <digest>] [--inspect]` | Menempatkan atau memeriksa arsip operator manajer pengguna Linux yang telah ditinjau tanpa aktivasi |
| `omnitron fleet rollout user-pair-prepare <file> --review <digest>` | Mengamati manajer pengguna Linux terdaftar dan mengembalikan rencana untuk persetujuan terpisah |
| `omnitron fleet rollout user-pair-import <file> --review <digest> [--inspect]` | Mengirimkan rencana manajer pengguna yang telah ditinjau ke penerima terdaftarnya tanpa menerapkannya |
| `omnitron fleet rollout user-pair <operation> --command-id <digest>` | Mengeksekusi sekali (`execute`) atau mengamati (`observe`) perintah manajer pengguna yang persis telah disetujui |

Untuk sistem Linux terdaftar, ikuti [pengiriman dan transisi](./cluster.md#linux-system-delivery).
Untuk aset aplikasi, lihat [staging dan publikasi gateway](./releases.md#prepare-gateway).

## Cluster (pemilihan leader) {#cluster-leader-election}

| Perintah | Efek |
| ------- | ------ |
| `omnitron cluster status` | Otoritas terkonfirmasi, alasan, kesegaran lease, epoch, dan operasi yang dibatasi penerima. Mendukung `--json` |
| `omnitron cluster step-down` | Melepaskan lease saat ini sebagai administrator |

Operasi cluster memerlukan `cluster.enabled: true` dalam
konfigurasi daemon.

## Rahasia (terenkripsi saat disimpan) {#secrets-encrypted-at-rest}

| Perintah | Efek |
| ------- | ------ |
| `omnitron secret set <key>` | Simpan rahasia menggunakan input terminal tersembunyi atau stdin |
| `omnitron secret set <key> --stdin` | Input stdin eksplisit untuk otomatisasi |
| `omnitron secret get <key>` | Baca rahasia yang telah didekripsi |
| `omnitron secret list` | Tampilkan daftar semua kunci (nilai disembunyikan) |
| `omnitron secret delete <key>` | Hapus rahasia |
| `omnitron secret sync-probe-netrc <name> --key <key>` | Materialisasi atau rotasi secara atomik `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` di dalam `0700`) dari satu rahasia JSON vault `{ "user", "password" }` untuk [pemeriksaan kesehatan JSON-RPC terbatas](./infrastructure.md#bounded-jsonrpc-probes) |

`secret sync-probe-netrc` terhubung ke controller lokal aktif yang dipilih, melakukan satu kali pembacaan vault, memvalidasi `<name>` (`^[a-z0-9][a-z0-9_-]{0,62}$`) serta token kredensial ASCII yang dapat dicetak (menolak `"`, `#`, `\`, dan `:` pada `user`), menserialisasi penulis bersamaan melalui direktori staging `.{name}.pending` berizin `0700`, melakukan `fsync` pada berkas dan direktori induk, lalu mengganti nama `health.netrc` ke tempatnya secara atomik. Perintah ini menolak symlink, hardlink, berkas yang tidak dikelola, mode/UID yang salah, atau ukuran > 4096 byte; penulis yang terhenti di tengah jalan akan meninggalkan `.{name}.pending` yang memblokir sinkronisasi baru hingga operator memverifikasi proses telah berhenti dan membersihkan staging. Mount direktori induk sebagai read-only ke dalam container alih-alih mengikat berkasnya secara langsung.

Daemon menyimpan amplop terenkripsi di penyimpanan state SQLite miliknya; `~/.omnitron/secrets.enc` yang lama adalah sumber migrasi warisan. Daemon yang sedang berjalan memegang kendali penuh atas penulisan ke vault. Penulisan RPC yang ditolak tidak akan pernah beralih mengubah berkasnya secara langsung.

Kosongkan nilai untuk memasukkannya tanpa gema di terminal, atau berikan nilainya dari sumber aman melalui stdin. Input dibatasi hingga 64 KiB; satu karakter LF atau CRLF terakhir akan dihapus. Input kosong dan sumber posisional/`--stdin` yang bertentangan akan ditolak. Nilai posisional tetap kompatibel, tetapi memunculkan peringatan karena riwayat shell dan argumen proses dapat mengeksposnya. `secret get` secara sengaja mencetak nilainya; gunakan hanya ketika keluaran tersebut memang diinginkan.

Simpan referensi di konfigurasi proyek, misalnya `settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Referensi membatasi aplikasi mana yang menerima nilai tersebut. Jangan menaruh kredensial di dalam berkas sumber, bundel frontend, atau argumen perintah. Enkripsi saat disimpan tidak menghilangkan kebutuhan untuk melindungi frasa sandi vault, cadangan state, dan akun host.

Deployment jarak jauh mengirimkan konfigurasi yang telah diselesaikan dan environment migrasi melalui kanal SSH stdin milik Xec, alih-alih menyematkan kredensial di dalam argumen perintah. Lease deployment yang ada tetap membatasi operasi tersebut. Konfigurasi node dimaterialisasi dalam berkas privat (0600) sehingga aplikasi dapat memulai ulang secara independen dari controller; administrator host tersebut dapat membacanya. Keluaran migrasi menggunakan penyensor diagnostik umum, namun aplikasi tetap harus menghindari pencetakan nilai rahasia secara langsung. Migrasi yang gagal atau terputus tidak dicoba ulang secara otomatis: periksa ledger-nya sebelum memutuskan apakah akan menjalankannya lagi.

## Deployment {#deployment}

### Deployment proyek — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` mengeksekusi pipeline deployment satu langkah yang terdaftar (diperiksa terhadap `OMNITRON_DEPLOYMENT_TARGET` — lihat [Verifikasi tanda terima deployment](./releases.md#deployment-target)) atau penggantian rilis immutable native yang telah ditinjau:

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

Anda juga dapat melakukan deploy atau rollback rilis yang sudah dibangun secara langsung melalui `omnitron stack start <project> <stack> --release <id>`. Kembali ke rilis sebelumnya menggunakan alur kerja tertinjau yang sama dengan ID sebelumnya. Untuk stack lokal, lihat [Sematkan stack lokal](./releases.md#pin-a-local-stack).

`omnitron deploy app` dan `omnitron rollback` merupakan penolakan yang tetap dipertahankan: keduanya keluar dengan status bukan nol tanpa mengubah aplikasi karena jalur per-aplikasi sebelumnya tidak dapat menginstal versi yang diminta maupun memulihkan artefak terdahulu. Mutasi RPC yang sesuai juga menolak sebelum perubahan basis data atau proses dilakukan.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Bangun artefak aplikasi tanpa mengirim atau menjalankannya. Untuk membangun rilis beserta commit sumber, manifes, dan gate, gunakan `omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Tampilkan alamat onion layanan tersembunyi Tor untuk setiap container Tor di mesin ini, atau persempit ke satu `[project]` dan `[stack]` tertentu. Mendukung opsi global `--json`.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Infrastruktur {#infrastructure}

Kelola container infrastruktur (Postgres / Redis / MinIO / kustom) yang diprovisikan sesuai `omnitronConfig.infrastructure` masing-masing aplikasi.

| Perintah | Efek |
| ------- | ------ |
| `omnitron infra up` | Provisikan dan jalankan semua layanan infra |
| `omnitron infra down` | Hapus container yang dimiliki oleh konfigurasi mandiri saat ini dan pertahankan volumenya. Opsi lama `--volumes` ditolak. |
| `omnitron infra status [--stack <project>/<stack>]` (alias `infra ps`) | Periksa host ini, atau selesaikan stack terdaftar dan tampilkan container lokalnya atau observasi per-node jarak jauh. [Membaca inventaris](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Lihat log untuk satu atau semua layanan infra |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Buka shell PostgreSQL milik stack lokal atau jalankan SQL satu kali. Perintah ini mengembalikan status keluar klien. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Buka shell Redis milik stack lokal atau eksekusi perintah Redis pada basis data yang dipilih. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Dengan `--stack`, tinjau (`--dry-run`), eksekusi (`--review` + `--request-id` setelah menghentikan aplikasi dengan `--keep-infrastructure`), atau periksa (`--status`) migrasi melalui pemilik stack terdaftar (`OmnitronProject`); tambahkan `--release <id> --ledger <file>` untuk migrasi rilis lokal yang telah disiapkan dengan ledger per-program. Tanpa `--stack` pada ekosistem mandiri, jalankan skrip workspace `pnpm run migrate` sesuai urutan dependensi. Lihat [Migrasi basis data](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Buat ulang container yang dimiliki menggunakan volume yang sudah ada. |

Mutasi infrastruktur langsung memerlukan instalasi mandiri. Untuk proyek yang mendeklarasikan stack bernama, gunakan siklus hidup proyek dan stack untuk memprovisikan atau menghapus container. Node yang terdaftar memerlukan penerimaan melalui protokol siklus hidup klaster. Operasi container langsung memverifikasi kepemilikan dan menggunakan ID Docker yang teramati sebelum penghapusan.

## Pipeline (otomatisasi Xec) {#pipelines-xec-automation}

| Perintah | Efek |
| ------- | ------ |
| `omnitron pipeline check <file>` | Validasi definisi JSON dan graf dependensinya secara offline |
| `omnitron pipeline list` | Tampilkan daftar semua pipeline |
| `omnitron pipeline show <id>` | Periksa satu definisi beserta revisinya saat ini |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Buat definisi JSON, atau ganti revisi yang telah ditinjau tanpa menimpa suntingan bersamaan |
| `omnitron pipeline run <id> --prepare [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Simpan permintaan tertinjau yang stabil tanpa mengeksekusinya |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Klaim dan mulai permintaan yang telah disiapkan satu kali |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Lanjutkan checkpoint yang telah ditinjau tanpa memutar ulang pekerjaan yang telah selesai |
| `omnitron pipeline reconcile <runId>` | Periksa tanda terima peluncuran jarak jauh tanpa mengirimkan pekerjaan baru |
| `omnitron pipeline run <id> [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Baca revisi saat ini dan kirimkan untuk dieksekusi |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Periksa langkah, percobaan, status, keluaran yang dipertahankan, dan verifikasi tanda terima shell opsional |
| `omnitron pipeline cancel <runId>` | Minta pembatalan dan tunggu eksekusi yang dimiliki |

Semua metode RPC pipeline memerlukan `admin`. Parameter adalah data, bukan substitusi sumber. Eksekusi yang gagal, dibatalkan, dan terputus menghasilkan kode keluar perintah status bukan nol. Lihat [Otomatisasi Xec](./automation.md) untuk definisi, batasan, dan perilaku pemulihan.

## Pencadangan {#backups}

| Perintah | Efek |
| ------- | ------ |
| `omnitron backup create [database]` | Mencadangkan satu basis data, atau setiap basis data stack yang diprovisikan secara lokal jika tanpa argumen |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Mengambil isi objek saat ini dari satu bucket |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Mengambil identitas onion dari satu stack |
| `omnitron backup full` | Mengunjungi basis data stack, bucket MinIO yang dideklarasikan, kunci Tor, dan status daemon pada host ini |
| `omnitron backup list` | Menampilkan daftar cadangan beserta ID, stack, target, dan bucket-nya |
| `omnitron backup restore <id>` | Memulihkan ke asal yang tercatat |
| `omnitron backup schedule <target> <cron>` | Menjadwalkan satu basis data, `all` basis data, atau eksekusi `full` |
| `omnitron backup schedules` | Menampilkan jadwal yang dikonfigurasi, hasil terbaru, dan eksekusi berikutnya |
| `omnitron backup unschedule <target>` | Menghapus jadwal |

Untuk mengecualikan satu basis data lokal dari eksekusi `all` atau `full` berulang, konfigurasikan
[pengecualian basis data terjadwal](./configuration.md#scheduled-database-exclusions)
pada daemon yang memiliki jadwalnya. `omnitron backup schedules` mengidentifikasi
basis data yang hanya tersedia untuk pencadangan manual. Keluaran JSON-nya menyertakan
`scheduledDatabaseExclusions` yang dimuat dan `excludedDatabases` untuk setiap eksekusi. Perintah manual
`omnitron backup create catalog/dev/cache` tetap mengambil basis data yang dipilih.

Gunakan proyek dan stack secara eksplisit untuk pencadangan sumber daya. Infrastruktur yang dipertahankan
saat penulis aplikasi dihentikan tetap dapat ditujukan. Daemon memverifikasi
kepemilikan kontainer dan menggunakan ID-nya yang tidak dapat diubah. Indeks arsip mencatat
proyek, stack, dan bucket; pemulihan menolak asal yang tidak tersedia alih-alih
memilih stack lain. Arsip lama tanpa metadata asal memerlukan tepat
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

Eksekusi `full` melaporkan setiap target secara independen, termasuk inventaris bucket yang tidak dideklarasikan
dan kegagalan. Eksekusi ini mencakup sumber daya yang diprovisikan pada daemon penerima;
eksekusi ini tidak secara otomatis menghubungi daemon jarak jauh. Inventaris bucket MinIO berasal
dari `buckets` yang dideklarasikan pada stack. Pengambilan artefak eksplisit dapat menyebutkan
bucket lain pada layanan terprovisi yang sama tersebut.

Isi objek dialirkan melalui pipeline pencadangan bersama dengan konkurensi terbatas.
Setiap operasi memiliki direktori kredensial privat; kredensial tidak muncul dalam
argumen perintah host. Snapshot diterbitkan hanya setelah transfer dan validasi
arsip selesai. Perubahan inventaris selama penyalinan, nama objek yang tidak didukung, dan nama
yang bertabrakan pada sistem berkas portabel menyebabkan kegagalan eksplisit.

Arsip objek ini mempertahankan byte saat ini, bukan riwayat versi S3, kebijakan,
metadata objek, atau tag. Eksekusi penuh bukan merupakan snapshot atomik lintas layanan.
Hentikan sementara penulis (quiesce) ketika konsistensi aplikasi diperlukan. Pemulihan menimpa
kunci yang diarsipkan, membiarkan kunci lain tetap utuh, dan memerlukan bucket yang sudah ada. Jika pemulihan
terinterupsi, rekonsiliasi tujuan sebelum melanjutkan penulis.

Dump basis data menggunakan berkas staging privat dan satu tenggat waktu untuk proses lokal,
kompresi, penulisan berkas, dan publikasi. Anggaran waktu transfer basis data bawaan adalah
30 menit per dump atau pemulihan. Konfigurasikan pada setiap daemon, seperti yang dijelaskan di
[kebijakan pencadangan basis data](./configuration.md#database-backup-policy). Tujuan
dibuat secara eksklusif; berkas yang sudah ada tidak pernah ditimpa. Isi berkas dan
direktori induknya disinkronkan sebelum publikasi yang berhasil diakui. Jika publikasi
atau pengindeksan tidak dapat dikonfirmasi, tujuan yang lengkap tetap dipertahankan dan galat
menyebutkan berkas serta ketidakpastian tersebut. Periksa jalur tersebut dan indeks cadangan sebelum
mengulangi operasi.

Catatan `.meta.json` historis dihapus hanya setelah indeks SQLite secara tahan lama
mengonfirmasi identitas dan metadata yang sama. Galat basis data, catatan yang berkonflik, atau
kegagalan penghapusan berkas mempertahankan sumber untuk percobaan ulang nanti. Hal ini melindungi indeks;
hal ini tidak memverifikasi bahwa suatu arsip dapat memulihkan data aplikasinya.

Permintaan yang gagal, pengambilan parsial, dan eksekusi pengambilan yang kosong mengembalikan status keluar CLI
bukan nol. Mutasi pemulihan dan jadwal memerlukan pengakuan positif.
Perintah baca membedakan data diagnostik yang hilang dari indeks yang kosong dan tetap
menampilkan stack yang belum tercakup ketika tidak ada cadangan atau jadwal. Eksekusi terjadwal yang sebelumnya gagal
tetap menjadi peringatan dalam kueri status yang selain itu berhasil.

`omnitron backup schedules` melaporkan anggaran waktu transfer basis data yang berlaku dan
`databaseFreshness` (`source: 'postgres-index'`, yang mempartisi basis data PostgreSQL lokal yang diinventarisasi
ke dalam `withinSchedule`, `overdue`, `missing`, `unscheduled`,
`excluded`, `unconfirmed`, ditambah `unreachableStacks` dan `inventoryIncomplete`,
yang juga disertakan dalam `omnitron backup list`) di samping
jadwal dan hasil terakhirnya; `--json` mengembalikan data diagnostik yang sama.
Anggaran waktu yang habis merupakan operasi yang gagal, tidak pernah menjadi pencadangan parsial yang berhasil.
Pemulihan PostgreSQL mengabaikan berkas startup `psql` pribadi dan berhenti pada galat SQL pertama.
Baik galat SQL maupun batas waktu habis tidak membatalkan pernyataan yang sudah diterapkan ke
target: pemulihan bukan merupakan satu transaksi tunggal. Biarkan penulis tetap dihentikan dan
periksa tujuan sebelum memutuskan apakah akan memulihkan lagi atau memulihkan dengan
cara lain.

Klien Docker lokal yang keluar tidak membuktikan bahwa perintah di dalam kontainernya telah
berhenti. Pipeline melaporkan pembersihan yang belum terselesaikan alih-alih mengklaim penghentian.
Anggaran waktu basis data berlaku untuk setiap dump atau pemulihan PostgreSQL pada daemon ini;
transfer S3 dan arsip Tor memiliki batas terpisah. Penimpaan per basis data dan
penghentian exec di dalam kontainer yang terverifikasi tidak diimplementasikan.

### Memeriksa dan merekonsiliasi satu operasi {#backup-operation-recovery}

**Tersedia mulai Omnitron 0.4.13.** Perintah-perintah ini mengekspos kontrak operasi
`OmnitronBackups` yang ada. Perintah ini menggunakan tanda terima yang sama dengan pengontrol;
tidak ada registri tugas CLI yang terpisah.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` menampilkan daftar upaya pencadangan dan pemulihan yang belum selesai. Dengan UUID lengkap, perintah ini
membaca upaya tersebut, termasuk riwayat terminalnya. Pemeriksaan bersifat hanya-baca.
Pembatalan dan rekonsiliasi memerlukan administrator dan revisi persis
yang telah diperiksa. Revisi yang usang akan gagal tanpa mengambil revisi yang lebih baru dan
mengulangi tindakan.

`reconcile` mengamati eksekusi yang sama; perintah ini tidak pernah mengulangi dump atau pemulihan.
`cancel` meminta pemilik untuk menghentikan upaya tersebut dan menunggu konfirmasi berbatas waktunya.
Rekonsiliasi yang berhasil dapat mengembalikan pencadangan yang **gagal**: itu berarti eksekusinya yang berhenti
telah dikonfirmasi, bukan berarti sebuah arsip telah dibuat. Hasil yang belum selesai atau tidak diketahui
mengembalikan kode keluar bukan nol dan `BACKUP_OUTCOME_UNCONFIRMED`, dengan tanda terima lengkap
di dalam galat JSON. Upaya yang belum ditinjau mempertahankan klaim sumber dayanya. Kedua perintah tidak mempromosikan
arsip yang tidak lengkap ataupun mengada-adakan ID kontainer ketika pembuatannya tidak diakui.

Pada backend yang dibangun dengan `982499fb`, transfer basis data yang kedaluwarsa membawa
kode `BACKUP_DEADLINE_EXCEEDED`. Baca `state`-nya sebelum bertindak. Tanda terima `failed`
mengonfirmasi bahwa eksekusi telah berakhir. Tanda terima `unknown` berarti tenggat waktu
telah lewat dan eksekusi masih memerlukan rekonsiliasi. UUID operasi menautkan
tanda terima ke diagnostik daemon beserta fase transfer dan jumlah byte
arsip. Pada build yang lebih lama, cari eksekusi terjadwal yang cocok atau galat daemon
ketika tanda terima hanya melaporkan `BACKUP_FAILED`.

### Meninjau pencadangan yang tidak diketahui {#backup-unknown-review}

**Tersedia mulai Omnitron 0.4.13.** Ketika rekonsiliasi eksekutor tidak dapat memastikan
hasil dari pencadangan basis data, administrator dapat menggunakan `omnitron backup acknowledge`
untuk mengizinkan pencadangan baru tanpa mengklaim bahwa pencadangan lama berhasil, gagal, atau berhenti:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Perintah ini mencatat aktor yang terautentikasi, alasan, stempel waktu, dan revisi yang ditinjau
ke dalam tanda terima asli. Statusnya tetap `unknown`; tidak ada
bukti penyelesaian atau arsip yang tersertifikasi. Arsip yang ada dan berkas staging yang belum terselesaikan
tetap utuh. ID operasi lama tidak dapat dijalankan lagi. ID pencadangan **baru** dapat
mengklaim basis data, sementara pemulihan dan efek lain pada sumber daya tersebut tetap diblokir
hingga rekonsiliasi native mengonfirmasi bahwa eksekusi lama telah berhenti atau tidak ada.
Pengontrol menolak peninjauan selama ia masih memiliki upaya tersebut atau sedang menyiapkan
serah terima runtime. `backup operations` terus menampilkan upaya unknown yang telah ditinjau.

Status keluar nol hanya mengonfirmasi bahwa peninjauan telah diterapkan. Setelah respons yang
terinterupsi, periksa tanda terima asli alih-alih mengulangi keputusan dengan
revisi yang lebih baru. Pembatalan dan rekonsiliasi tetap mempertahankan pemeriksaan hasilnya masing-masing.

Untuk pengontrol yang lebih lama dari RPC ini, `--offline` menggunakan jurnal operasi yang sama.
Perintah ini mengharuskan semua layanan terkelola dihentikan melalui siklus hidup normal,
penonaktifan bersih pemilik yang tercatat beserta bukti proses native, dan runtime terpilih
yang mendukung peninjauan pencadangan. Perintah ini **tidak** menghentikan layanan itu sendiri. Siapkan
jendela pemeliharaan dan rollback sebelum jalur ini; perintah daring normal
tidak memerlukan penonaktifan pada pengontrol yang mendukungnya.

Setelah peninjauan tercatat, pemilihan runtime, penggantian backend, dan pemulihan
menolak pengontrol yang tidak dapat mempertahankan riwayat serta pembatasan pemulihannya.
Rollback harus tetap mempertahankan backend yang kompatibel, meskipun rilis aplikasi atau
pemilik eksekusi kembali ke versi sebelumnya. Ini adalah keputusan admisi,
bukan perbaikan atas tanda terima eksekusi yang hilang.

Jadwal tetap bertahan di seluruh restart daemon; jadwal tidak berjalan saat daemon mati.
Pengambilan aktif, pemulihan, dan retensi terjadwal memblokir serah terima backend. Persiapan
menjeda admisi jadwal, dan serah terima yang dibatalkan mengaktifkan kembali jadwal yang tersimpan.

Omnitron 0.4.9 juga membatasi operasi `OmnitronBackups.deleteBackup` eksplisit.
Penghapusan arsip bersifat asinkron, sehingga penghapusan berkas besar tidak menghentikan
RPC atau heartbeat. Pemulihan dan penghapusan satu arsip diserialkan; arsip yang independen
tetap independen. Penghapusan diakui hanya setelah berkas dan entri indeksnya
dihapus. Jika terjadi kegagalan, periksa ID yang dilaporkan sebelum mencoba lagi:
berkas mungkin sudah tidak ada sementara indeks mempertahankan pembersihan yang belum selesai.
Menampilkan daftar tidak pernah menyelesaikan penghapusan tersebut secara implisit.

## Kubernetes {#kubernetes}

| Perintah | Efek |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Menampilkan daftar pod Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Menskalakan deployment |

## Node (mesin infrastruktur) {#nodes-infrastructure-machines}

Daftarkan mesin fisik / virtual untuk operasi armada dan deployment jarak jauh. Berbeda dengan `remote daemons` — node adalah target SSH yang mungkin menjalankan daemon atau tidak.

| Perintah | Efek |
| ------- | ------ |
| `omnitron node list` (alias `ls`) | Node terdaftar dan konektivitas yang terakhir diamati. `--json` mengembalikan ID lengkap di `data.nodes`. |
| `omnitron node add ...` | Daftarkan node (lihat flag di bawah) |
| `omnitron node update <id> ...` | Perbarui node |
| `omnitron node remove <id>` (alias `rm`) | Hapus node |
| `omnitron node check [id]` | Pemeriksaan konektivitas (semua node jika tidak disebutkan) |
| `omnitron node ssh-keys` | Daftar kunci SSH yang tersedia dari `~/.ssh/` |
| `omnitron node reconcile <node>` | Periksa metrik historis yang belum terverifikasi; khusus administrator |
| `omnitron node alert-drill <node> [--reconnect]` | Antrekan dan verifikasi [insiden uji bertanda](./observability.md#alert-drill) dari satu worker terdaftar. Memerlukan administrator. |

Gunakan `omnitron --json node list` untuk otomatisasi armada. Setiap node mencakup ID lengkap, endpoint, runtime, tag, dan status terbarunya. Status null berarti controller belum memiliki observasi apa pun. Perintah yang sama juga berfungsi pada controller versi lama.

Perkakas browser dan CLI yang menginterpretasikan hasil pemeriksaan node mentah dapat mengimpor `omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED`, serta tipe `OmnitronCheck` / `OmnitronFinding` dari `@omnitron-dev/omnitron/node-check`. Utilitas ini mengklasifikasikan setiap observasi ke dalam `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'` sehingga timeout SSH atau output yang tidak valid tidak pernah salah dibaca sebagai `not-installed` atau `not-running`.

Untuk autentikasi kunci SSH, registri node menyimpan referensi file atau kunci privat terenkripsi. Membaca atau mengedit node akan menampilkan **Keep stored key** untuk kunci inline. Mengubah host, port, atau akun SSH milik node memerlukan pilihan kredensial yang eksplisit. Kunci inline yang sudah ada dipindahkan ke vault saat startup. Jika vault tidak tersedia, kredensial asli dipertahankan untuk pemulihan dan controller melaporkan migrasi yang tertunda.

`node reconcile` bersifat baca-saja (*read-only*) kecuali `--restore` diberikan. Perintah ini membandingkan sampel sumber yang tersimpan dengan PostgreSQL menggunakan stempel waktu asli, nilai, dan label yang dinormalisasi. Sampel yang cocok digunakan kembali; sampel yang hilang dipulihkan melalui transaksi penyimpanan tahan lama (*durable storage*) Titan. Sumber hanya menerima bukti setelah commit tersebut selesai.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` bernilai default `1` dan menerima `1..2000`; satu halaman berisi paling banyak 256 entri dan 2 MiB. Output JSON mencakup jumlah hitungan, baris sumber yang belum terselesaikan, dan objek `continuation`. Lanjutkan `after`, `through`, dan `epoch`-nya menggunakan `--after`, `--through`, dan `--epoch`. Setelah konfirmasi gagal, coba lagi kursor yang sama. Mengulangi perbaikan yang sudah selesai tidak membuat sampel baru.

Sumber harus mendukung protokol rekonsiliasi. Node versi lama tanpa entri yang belum terverifikasi akan merespons sebagai no-op. Untuk node versi lama yang memiliki celah data, siapkan pembaruan yang kompatibel atau worker pemeliharaan yang telah ditinjau; perintah ini tidak mengeksekusi kode SSH secara diam-diam. Lihat [rekonsiliasi historis](./cluster.md#reconcile-historical-metric-receipts).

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

Dengan `--ssh-secret-stdin`, terminal interaktif menampilkan prompt bertopeng: **Enter** mengirimkan kata sandi atau frasa sandi kunci, dan **Ctrl+C** membatalkan tanpa mengubah node. Pipe dibaca hingga EOF; satu LF/CRLF terakhir dihapus, sedangkan spasi tetap dipertahankan. Input dibatasi hingga 64 KiB. Rahasia tidak pernah dijadikan argumen baris perintah.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

Pada `node update`, rahasia tersebut milik metode autentikasi terdaftar milik node kecuali `--ssh-auth` mengubahnya secara eksplisit. Dengan demikian, node yang sudah menggunakan autentikasi kunci dapat menerima frasa sandi kunci tanpa perlu mengulang `--ssh-auth key`.

## Webapp (UI Console) {#webapp-console-ui}

| Perintah | Efek |
| ------- | ------ |
| `omnitron webapp build` | Bangun bundel React + Vite |
| `omnitron webapp start [-f]` | Mulai Console dan aktifkan autostart; `-f, --force` secara eksplisit mengganti container yang dimiliki oleh instance ini |
| `omnitron webapp stop` | Hentikan Console milik instance ini dan nonaktifkan autostart |
| `omnitron webapp status` | Baca status container dan alamat yang dipublikasikan |
| `omnitron webapp open` | Buka Console, memulainya sementara jika diperlukan tanpa mengubah autostart |

Omnitron 0.4.13 menyediakan satu siklus hidup Console untuk CLI dan daemon. Operasi start menggunakan soket administrator lokal milik daemon yang melayani beserta port yang dikonfigurasi dan kebijakan publikasinya. Status dan stop memeriksa Docker secara independen, sehingga backend yang gagal tidak menghalangi penghentian Console-nya. Pembaruan runtime aktif yang telah ditinjau mencadangkan perubahan Console hingga tanda terimanya mencapai status terminal. Operasi siklus hidup lokal ini menggunakan penguncian native macOS/Linux.

Kelima perintah tersebut mendukung `--json` global. Output build mencakup `distPath` dan `durationMs`; output subproses builder ditangkap. Start melaporkan `running`, `healthy`, `port`, `url`, dan `autoStart` yang diamati; stop melaporkan `stopped` dan `autoStart`. Nilai `autoStart` null berarti tidak ada konfigurasi daemon tersimpan untuk diperbarui. Open menunggu peluncur browser sistem dan melaporkan `browserOpened` serta apakah perintah itu memulai Console terlebih dahulu.

Error siklus hidup membedakan `outcome: "not-started"` (misalnya, daemon tidak ada), `"unknown"` (operasi container gagal dan mungkin telah membuat perubahan sebagian), dan `"applied"` (tindakan Console selesai, tetapi langkah berikutnya, seperti membuka browser sistem, gagal). Hasil applied bukanlah rollback. Periksa `omnitron --json webapp status` sebelum mencoba lagi.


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
| `1`  | Kegagalan umum (daemon tidak dapat dijangkau, error otorisasi/RPC, error konfigurasi, gate gagal, atau pemblokir) |
| `2`  | `JSON_OUTPUT_UNSUPPORTED`, ketidakcocokan checksum `migrate verify`, `OmnitronCluster` tidak tersedia pada `cluster status`, atau bukti `stack diagnose` / `release status` tidak lengkap |
| `130` | Diinterupsi oleh `Ctrl+C` (`SIGINT`) |

Dikombinasikan dengan output `--json`, ini sudah cukup untuk menggerakkan pipeline CI atau agen apa pun.

## Tips {#tips}

- **`omnitron --json status | jq ...`** — salurkan ke jq untuk pemeriksaan apa pun yang dapat dibuat skripnya.
- **`omnitron logs my-app -f --grep error`** — ikuti log secara terfokus pada pola tertentu yang sering muncul.
- **`omnitron exec my-app users findById '"u_42"'`** — perhatikan string JSON yang diberi tanda kutip untuk argumen tersebut.
- **`omnitron status` sebelum `up`** — memeriksa apa yang sudah berjalan mencegah start ganda yang tidak disengaja.
- **`omnitron --json`** dalam alur kerja agen — jangan pernah mem-parse output bergaya (*styled output*); format tersebut tidak stabil.

## Rilis {#releases}

`omnitron release` membangun dan memverifikasi artefak dari commit proyek dan runtime. Lihat [Rilis dan verifikasi](./releases.md) untuk perintah build, atestasi, transfer penyimpanan artefak, dan retensi.

Gunakan `omnitron release status <project>` untuk melihat status stack saat ini, keterjangkauan node, dan jumlah aplikasi di samping deployment terakhir yang tercatat. `--json` membawa bukti yang sama. Kode keluar `2` menandakan jawaban yang tidak lengkap, termasuk identitas rilis saat ini yang tidak dilaporkan; hal ini tidak boleh dianggap sebagai "tidak ada yang di-deploy". `release list` dan `show` menjelaskan artefak controller dan riwayat audit, bukan klaim bahwa artefak tersebut sedang berjalan saat ini.

`omnitron release status <project> --inspect-installed` menambahkan inspeksi baca-saja eksplisit terhadap arsip yang tersimpan di setiap stack, bootstrap, dan build framework yang dilaporkan. Perintah ini tidak me-restart aplikasi atau mengubah bukti peluncurannya. SHA-256 arsip dan jumlah byte mengidentifikasi setiap rilis katalog yang cocok; modifikasi, kecocokan yang ambigu, dan backend node yang tidak tersedia tetap ditampilkan. JSON menyimpan hasil ini di `installed`, terpisah dari tanda terima peluncuran terverifikasi dan riwayat audit. Bootstrap yang cocok adalah pemeriksaan parsial, bukan bukti dari semua kode yang terpasang atau dimuat. Operasi ini tersedia bagi viewer dan dibatasi oleh batas node, arsip, dan waktu.

## Perintah operasional tambahan {#additional-operational-commands}

| Perintah | Perilaku dan opsi penting |
| --- | --- |
| `omnitron stack account <project> <stack>` | Menjalankan alat akun proyek pada stack jarak jauh. `--username` membuat akun dan menyimpan kata sandi yang dihasilkan ke dalam vault; `--show` dan `--census` memeriksanya. `--remove` memerlukan id akun. Proyek menyediakan model peran dan implementasi alatnya sendiri. |
| `omnitron stack maintenance <project> <stack> [action]` | Mengueri kunci pemeliharaan gateway secara langsung secara default (membedakan galat transport, kanal data, perintah, dan JSON tanpa membaca env kontainer). `on --minutes 15` menetapkan kunci berbatas waktu dan `off` melepaskannya (memisahkan gateway yang berhenti dari inspeksi kontainer yang gagal). Berikan `--user-hold <hex>` dengan `--json` (melarang `--minutes`, terikat ketat pada rilis jarak jauh terpilih milik stack dan penerima yang terdaftar) untuk tindakan pemeliharaan pasangan pengguna yang ditinjau: `review`, `hold`, `verify`, dan `release`. |
| `omnitron remote restart <alias> <app>` | Memulai ulang aplikasi bernama tersebut pada daemon jarak jauh yang terdaftar. |
| `omnitron fleet rollout import <runtimes...>` | Menerima build Linux tersegel di bawah akun pengontrol. Impor yang identik menggunakan kembali entri katalog yang tidak dapat diubah. |
| `omnitron fleet rollout builds` | Menampilkan daftar commit katalog, arsitektur, versi Node, dan digest. Mendukung `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Menyimpan batch dan memulai kualifikasi. `--stage` mendistribusikan build katalog yang cocok. `--apply` mengirimkan rencana setelah setiap node memenuhi kualifikasi. `--wait` mengikuti proses kualifikasi atau aktivasi. Gunakan `--request-id <uuid>` untuk pengiriman yang idempoten. |
| `omnitron fleet rollout apply <id>` | Memulai pembaruan backend terkelola yang telah ditinjau sesuai urutan yang direncanakan. |
| `omnitron fleet rollout status [id]` | Membaca rencana tersimpan (termasuk `Selection revision at preflight <N>` / `preflightSelectionRevision`) dan hasil setiap server. Gunakan `--wait` untuk mengikutinya. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Memeriksa hasil yang belum pasti terhadap bukti node saat ini (gunakan `--superseded-by` saat merekonsiliasi terhadap commit tersegel yang lebih baru). |
| `omnitron fleet rollout import-receiver-catalog\|import-receiver\|receiver\|receiver-completion\|delivery-import\|delivery\|delivery-recipient\|system-seal\|inspect-stage-fence\|recover-stage-fence` | Perintah pengiriman sistem Linux terdaftar, penerimaan/penyelesaian receiver, penyegelan persiapan, dan pemulihan stage-fence pasif. Lihat [Pengiriman sistem Linux](./cluster.md#linux-system-delivery). |
| `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Perintah pendaftaran baca-saja user-manager Linux, pengiriman pasangan, pengikatan rencana, dan serah terima residen sekali pakai. Lihat [Pengiriman sistem Linux](./cluster.md#linux-system-delivery). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Mempertahankan kumpulan aset statis yang tidak dapat diubah lintas rilis pada node jarak jauh atau secara lokal (`--local`). Lihat [Kumpulan aset statis yang tidak dapat diubah](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Alur kerja kustodian soket Unix lokal untuk persetujuan bilateral Ed25519 + X25519 atas pengikatan infrastruktur lama. Lihat [Pengikatan infrastruktur yang dipertahankan](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Memeriksa CLI penyedia Agent Studio yang terpasang secara lokal dan kesiapan adaptor. |
| `omnitron studio connect [project] --account <id> --provider <name> [--planning] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Menghubungkan adaptor langganan lokal ke ruang kerja proyek atau ruang perencanaan. Lihat [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Membangun dan memasang Omnitron pada node yang terdaftar. Mulai dengan `--dry-run`; `--keep` mengontrol versi yang dipertahankan. Pohon kerja yang kotor memerlukan `--allow-dirty`. |
| `omnitron secret generate <key>` | Menghasilkan rahasia vault tanpa mencetak nilainya. `--bytes` menerima 16–1024, default 32; `--encoding` menerima base64, base64url, atau hex. |
| `omnitron secret copy <from> <to>` | Menyalin nilai antarkunci vault tanpa mencetaknya. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Menghasilkan pasangan kata sandi RPC dan nilai autentikasi bitcoind. Memerlukan `--user-key` dan `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Memeriksa layanan host jarak jauh tanpa mengubahnya. Pemilih opsional yang dapat diulang: `--unit`, `--path`, `--snap`, `--config`. Kunci konfigurasi kredensial ditolak. |
| `omnitron audit` | Menampilkan daftar perubahan control-plane, terbaru lebih dulu. Filter dengan `--action`, `--resource`, `--actor`, dan `--before`. Lanjutkan halaman dengan `--before-id <entry-id>`; jangan gabungkan kedua opsi kursor tersebut. `--limit` menerima 1–500, default 50. |

Mode pembersihan akun merupakan bagian dari alat proyek: `--leftovers` melakukan sensus,
`--leftovers rehearse` mempratinjau penghapusan dalam transaksi yang dibatalkan (rolled-back),
dan `--leftovers apply` meminta penghapusan yang dikomit. Periksa hasil sensus dan
kebijakan proyek sebelum menerapkan pembersihan.

Tanda terima rencana fleet menampilkan `backupOperations` setiap target. CLI dan Console
menampilkan ID, revisi, dan sumber dayanya sebelum rencana diterapkan. Arsip yang telah
selesai tetap tersedia. Upaya yang sudah selesai tidak perlu dibatalkan; upaya aktif yang
berubah atau baru memerlukan tinjauan ulang. Rollback otomatis tidak memiliki izin untuk
membatalkan pencadangan yang dimulai setelah perencanaan.

## Pemulihan fleet dan ingress host {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` meminta node terpilih memulihkan aktivasi
bundel dari tanda terimanya. Gunakan tanda terima yang dihasilkan oleh operasi
terkait; pemulihan bukan merupakan rilis baru maupun perintah untuk men-deploy berkas sembarang.

`omnitron infra ingress` mengelola ingress milik host secara terpisah dari stack aplikasi.
Operasi berbasis manifes menggunakan `expectedGeneration` untuk pemeriksaan compare-and-swap,
sehingga rencana yang kedaluwarsa tidak dapat menimpa status pemilik yang lebih baru:

- `omnitron --json infra ingress configure <host.json>` — penyiapan proksi host yang tidak dapat diubah satu kali
- `omnitron --json infra ingress status` — membaca generasi yang terkonfigurasi dan teramati, `ownerRevisions`, dan `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — pemeriksaan penerimaan baca-saja (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — staging yang tidak dapat diubah + `nginx -t` nyata (`nativeConfigValidated: true`, mengembalikan `ownerRevision`)
- `omnitron --json infra ingress apply <manifest.json>` — publikasi symlink atomik + pengakuan loopback (mendukung `preparedOwnerRevision` dan `takeover` legacy awal)
- `omnitron --json infra ingress remove <manifest.json>` — menghapus satu pemilik `(project, stack, app)`
- `omnitron --json infra ingress restore <manifest.json>` — melakukan rollback satu pemilik menggunakan `fromGeneration`, `expectedGeneration`, dan `expectedOwnerRevision`
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — melakukan rollback serah terima origin legacy sequence-1 awal sebelum tenant lain bergabung
- `omnitron --json infra ingress recover` — merekonsiliasi jurnal publikasi atau takeover yang terputus

Lihat [Ingress publik milik host](./infrastructure.md#host-owned-public-ingress) untuk skema manifes dan prasyarat takeover.

Untuk jendela pemeliharaan yang terkendali, pertahankan domain, TLS, dan port
tercadang milik pemilik serta gunakan `[{ "path": "/", "deny": 503 }]` untuk lokasi setiap rute.
Lakukan validasi dan terapkan sebelum mengubah layanan atau mount statisnya. HTTPS mengembalikan
`503`, `Retry-After: 60`, dan `Cache-Control: no-store`; pemilik lain tetap mempertahankan rute
mereka. Pertahankan generasi sebelumnya dan revisi pemilik pemeliharaan untuk
`infra ingress restore`. Buka lalu lintas hanya setelah pemeriksaan kesiapan privat lulus.
Memulihkan ingress mengubah perutean, bukan proses atau data aplikasi. Status pemeliharaan
tetap bertahan setelah daemon dimulai ulang hingga ada publikasi atau pemulihan eksplisit.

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
| `omnitron access sign-owner-recovery <manifest>` | Menandatangani pendaftaran yang telah ditinjau pada host komisioning luring. Berikan `--key-file` dan `--output` untuk menulis pendaftaran publik yang telah ditandatangani. [Pemulihan pemilik](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Izin RPC efektif dari daemon yang sedang berjalan |
| `omnitron access users` | Direktori akun yang aman, dengan kursor lanjutan |
| `omnitron access create` | Membuat akun dengan kata sandi yang dibaca dari prompt tersembunyi atau stdin |
| `omnitron access role` | Perubahan peran compare-and-swap dan pencabutan sesi |
| `omnitron access revoke` | Mencabut sesi suatu akun |
| `omnitron node ssh-key` | Memeriksa atau memercayai sidik jari host secara eksplisit |
| `omnitron node ssh` | Shell interaktif melalui Xec |
| `omnitron terminal list` | Menampilkan daftar sesi yang dimiliki oleh pemanggil ini |
| `omnitron terminal close` | Menutup terminal yang dimiliki |

## Ruang kerja berkas {#file-workspace}

`omnitron files` berbagi layanan berkas Console yang diaudit. Perintah yang tersedia meliputi `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish`, dan `upload-abort`. Semuanya mendukung `--json`; mutasi yang diperiksa menggunakan `--version` yang teramati. Untuk satu direktori, `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` memilih berkas arsip atau folder yang dipulihkan secara eksplisit; `archive-formats --node <source> --to-node <destination>` memeriksa pasangan node tersebut. Lihat [Ruang kerja berkas](./files.md) untuk flag, contoh, kepemilikan, batasan, dan pemulihan.

JSON penghentian/status stack menyertakan `stopOperation` yang persisten dengan konfirmasi per node.
Balasan yang hilang dianggap belum terkonfirmasi, dan CLI keluar dengan status gagal hingga setiap node
yang diperlukan mengakui penghentian tersebut. Lihat [penghentian stack terkonfirmasi](./projects.md#confirmed-stack-stops)
untuk percobaan ulang, pengikatan alokasi yang ada, dan prasyarat peningkatan versi.

## Lihat juga {#see-also}

- [Arsitektur](./architecture.md) — apa yang dilakukan setiap komponen
- [Daemon](./daemon.md) — apa yang sebenarnya dilakukan `up` / `down`
- [Referensi layanan](./services-reference.md) — permukaan RPC yang dituju setiap
  perintah CLI
- [Console](./console.md) — padanan GUI-nya

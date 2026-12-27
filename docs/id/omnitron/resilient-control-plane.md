---
id: "id/omnitron/resilient-control-plane"
slug: "/id/docs/omnitron/resilient-control-plane"
title: "Control plane yang tangguh"
description: "Arsitektur target untuk lingkungan, promosi terverifikasi, penempatan, pemulihan, penskalaan, dan operasi infrastruktur yang didelegasikan."
locale: "id"
canonicalId: "omnitron/resilient-control-plane"
canonicalSha256: "2c27fb0ba0b39d4e"
---

# Control plane yang tangguh {#resilient-control-plane}

Omnitron harus mengubah intensi operasional menjadi status infrastruktur yang terverifikasi.
Developer, operator, security engineer, atau agen memilih hasil akhir serta batasan yang
diizinkan. Platform bertanggung jawab atas perencanaan, admisi, eksekusi, pemulihan, dan bukti.
Menambahkan tombol praktis di sekitar perintah shell yang tidak terlacak tidak memenuhi kontrak ini.

:::info{title="Status desain — 31 Oktober 2026"}
Ini adalah arsitektur target dan kontrak penerimaan implementasi.
[Ruang kerja topologi](./topology.md) mengimplementasikan observasi, draf target portabel,
validasi, dan penerimaan yang persisten. Verifikasi rilis yang ada, kepemilikan proses
residen, eksekusi Xec, dan pemantauan merupakan fondasi yang dapat digunakan kembali.

Penempatan otomatis di seluruh armada, migrasi topologi yang diadmisi, eksekusi agen yang
didelegasikan, dan failover stateful belum diimplementasikan oleh ruang kerja tersebut.
Model dan kebijakan berikut menetapkan pengembangannya; semuanya bukanlah opsi konfigurasi
baru yang sudah dapat diaktifkan di `omnitron.config.ts`.
:::

## Satu siklus hidup, tanggung jawab eksplisit {#one-lifecycle-explicit-responsibility}

```mermaid
flowchart LR
  Sources["Code, Console, CLI, agents"] --> Intent["Versioned target intent"]
  Intent --> Plan["Validate and plan"]
  Evidence["Inventory, health, capacity, receipts"] --> Plan
  Policy["Identity, policy, budgets"] --> Admission["Admit exact plan"]
  Plan --> Admission
  Admission --> Journal["Durable operation and reservations"]
  Journal --> Execute["Fenced node and service adapters"]
  Execute --> Verify["Readiness and effect verification"]
  Verify --> Evidence
  Evidence --> Reconcile["Explain drift or propose repair"]
  Reconcile --> Plan
```

Loop rekonsiliasi bersifat berbasis peristiwa (event-driven), dengan perbaikan inventaris berkala yang dibatasi.
Peristiwa yang terlewat hanya boleh menunda konvergensi, bukan menyembunyikan penyimpangan (drift) secara permanen.
Peristiwa membangunkan controller; status otoritatif dan jurnal operasi menentukan apa yang boleh dilakukannya.

Setiap mutasi mengikuti siklus hidup yang sama. Adapter domain menentukan arti eksekusi
dan verifikasi. Mulai ulang proses, promosi PostgreSQL, dan perubahan rute berbagi
otorisasi, penjurnalan, dan observabilitas; ketiganya tidak berbagi rollback universal yang fiktif.

| Lapisan | Tanggung jawab | Tidak boleh menduplikasi |
| --- | --- | --- |
| Kysera | Transaksi database, fasilitas kueri, dan mekanisme migrasi | Penempatan infrastruktur atau siklus hidup node |
| Titan database | Integrasi aplikasi, siklus hidup database, fasad migrasi, dan kapabilitas penyedia | Mesin migrasi kedua |
| Titan core / Netron | Kontrak, propagasi principal, transport, siklus hidup, diagnostik, dan perencanaan dependensi yang dapat digunakan kembali | Kebijakan proyek/lingkungan |
| Titan PM | Proses lokal, pool, supervisi, kesiapan, dan alur kerja di dalam proses | Penjadwalan armada atau failover data |
| Fasilitas alur kerja tahan lama opsional | Transisi operasi yang dipersistensikan, rekonsiliasi efek, pembatalan, dan kontrak kompensasi | Manajemen SSH, SQL, atau kontainer spesifik penyedia |
| Xec | Eksekusi lokal/jarak jauh, SSH, streaming, skrip, dan pembatalan | Admisi deployment atau kebijakan izin |
| Omnitron | Intensi lingkungan, sumber daya, penempatan, admisi rilis, kebijakan perbaikan, adapter, dan model baca operator | Pengawas proses lain, tumpukan SSH, atau mesin peran generik |
| Prism / Console / CLI | Interaksi yang mudah diakses, peninjauan, progres, dan bukti | Keputusan penjadwalan atau otorisasi independen |
| Aplikasi | Deklarasi workload/sumber daya, kesiapan, pemulihan domain, dan kontrak kompatibilitas | Kerangka kerja deployment atau coba ulang privat |

Pastikan kapabilitas opsional tetap dapat diimpor secara independen. Daemon lokal dasar
tidak boleh memerlukan layanan konsensus, SDK agen, akun cloud, atau runtime kontainer.
Kapabilitas yang tidak didukung dapat ditemukan dan menyebabkan penolakan rencana secara presisi.

## Audit fondasi yang ada {#audit-of-the-existing-foundations}

Temuan ini menentukan urutan implementasi, bukan platform pengganti yang berjalan paralel.

| Implementasi yang ada | Penggunaan ulang | Batasan yang harus ditutup sebelum eksekusi otonom |
| --- | --- | --- |
| Manifes rilis, gate, `verifiedOn`, atestasi, dan checksum artefak | Mempromosikan artefak imutabel yang terverifikasi | Mengatestasi kombinasi penempatan/runtime secara lengkap; atestasi di node saat ini sengaja menolak cakupan multi-node yang belum diukurnya |
| Pemilik residen dan serah terima backend | Menjaga proses aplikasi tetap hidup saat mengganti backend | Fencing pemilik lokal bukanlah bukti bahwa server jarak jauh yang hilang telah berhenti menulis |
| Deployment stack dan lease eksekusi node | Menserialkan efek deployment host yang ada | Identitas `project/deployed/app` lama dan konfigurasi node per proyek tidak dapat mengisolasi stack/alokasi sembarang pada satu host |
| Pool Titan PM | Konkurensi lokal, backoff, dan kesehatan | Pool host tidak menentukan kapasitas armada atau penempatan domain kegagalan |
| Alur kerja Titan PM | Tahapan, pengurutan dependensi, dan kompensasi | Status eksekusi berada di memori; bukan jurnal pemulihan yang persisten |
| Eksekusi pipeline | Revisi yang ditinjau, output terbatas, pembatalan, dan pelaporan eksekusi yang terputus | Efek eksternal yang terputus tidak dapat diputar ulang secara otomatis |
| Penyimpanan status SQLite dan outbox telemetri | Daya tahan lokal dan pengiriman yang diakui secara independen | Tanda terima telemetri bukanlah kuorum control plane maupun bukti pemulihan database suatu workload |
| Lease klaster dan sinkronisasi konfigurasi | Epoch PostgreSQL, transfer kepemimpinan administrator, serta penghentian stack terkelola yang diverifikasi penerima dan pemulihan aplikasi yang dipertahankan | Setiap efek tambahan memerlukan admisi oleh pemilik sumber dayanya. Distribusi konfigurasi dan riwayat perintah memiliki persyaratan terpisah. |
| Peran yang ada dan `@omnitron-dev/access` | Hierarki peran bersama dan pencocokan izin | Delegasi berskala sumber daya, anggaran aktif, dan izin per langkah perlu ditegakkan; nama peran saja tidak menyediakannya |

Batasan sumber yang relevan adalah `project/topology-control.ts`, `project/topology-state.ts`,
`project/stack-placement.ts`, `release/manifest.ts`, `services/node-deploy-lease.ts`,
`project/node-app-config.ts`, `cluster/leader-election.ts`, `cluster/cluster.rpc-service.ts`,
dan `packages/titan-pm/src/process-workflow.ts`.

Jalur penghentian jarak jauh saat ini juga memerlukan kontrak siklus hidup yang
dikonfirmasi node: memutuskan peer master atau menghapus status lokalnya tidak dapat
dianggap sebagai penghentian proses jarak jauh. Tidak ada migrasi otomatis yang boleh
bergantung pada jalan pintas tersebut. Semua suntingan target yang diterima diisolasi
dari konfigurasi yang dapat dieksekusi sampai jalur eksekusi memenuhi batasan ini.

## Model sumber daya {#resource-model}

Gunakan satu model lingkungan kanonis. Stack yang ada menjadi permukaan kompatibilitasnya;
jangan memelihara penjadwal lingkungan yang tidak terkait di samping pengelola stack.

| Sumber daya | Identitas dan makna yang stabil |
| --- | --- |
| Proyek | Batas kepemilikan; nama tampilan dapat berubah tanpa mengubah identitas |
| Lingkungan | `dev`, `test`, `stage`, `prod`, atau nama lain; kebijakan rilis, kuota, binding, dan target ketersediaan |
| Workload | Aplikasi/layanan logis, referensi artefak, adapter runtime, sumber daya, kesiapan, dan kontrak status |
| Replika / alokasi | Revisi workload tertentu yang ditempatkan pada inkarnasi node dengan reservasi sumber daya |
| Node | Identitas mesin terdaftar, inkarnasi saat ini, kapabilitas terverifikasi, dan kapasitas terukur; alamatnya dapat diganti |
| Node pool | Sumber daya yang memenuhi syarat, domain kegagalan, kebijakan cadangan, batas kepercayaan, dan anggaran akuisisi |
| Service binding | Hubungan konsumen/penyedia logis yang diselesaikan ke endpoint aktual dan referensi rahasia saat eksekusi |
| Sumber daya data | Identitas penyimpanan, kepemilikan replikasi/pencadangan, bukti pemulihan, RPO, dan RTO |
| Rute | Hubungan lalu lintas atau publikasi, strategi pembaruan, dan kondisi kesiapan |
| Operasi | Upaya persisten untuk mewujudkan rencana yang telah ditinjau, beserta langkah, tanda terima, dan status pemulihan |

ID node, inkarnasi node, ID workload, slot replika, dan PID proses adalah hal yang berbeda.
Penggunaan kembali alamat IP tidak boleh mewarisi otoritas eksekusi atau identitas penulis
dari server yang sudah mati. Node pengganti mendaftar sebagai inkarnasi baru dan diverifikasi sebelum admisi.

Status yang diinginkan (desired), yang diadmisi (admitted), dan yang diamati (observed) adalah revisi yang terpisah:

- **Desired** menggambarkan target yang diterima oleh aktor berwenang.
- **Admitted** mengidentifikasi rencana persis, set artefak, revisi kebijakan, dan reservasi
  sumber daya yang diizinkan untuk menghasilkan efek.
- **Observed** berisi bukti dari pemilik/runtime, waktu observasi, dan kesegarannya.
  Bukti yang tidak ada bernilai `unknown`, bukan nol, sehat, atau berhenti.

Setiap sumber daya memiliki kepemilikan field yang eksplisit. Intensi yang dikelola Git
tidak dapat ditulis ulang secara diam-diam oleh Console atau agen. Console dapat mengusulkan
perubahan padanya, atau mengoperasikan field yang ditetapkan untuk kebijakan runtime.
Admisi menyelesaikan konflik alih-alih bergantung pada controller mana yang terakhir menulis.

## Dari laptop ke produksi {#from-a-laptop-to-production}

Pengembangan menggunakan sumber lokal dan umpan balik cepat. Test/stage/prod mengonsumsi
rilis imutabel di bawah kebijakan lingkungan. Promosi ke produksi merujuk pada identitas
artefak terverifikasi yang sama alih-alih membangun ulang dari working tree developer saat ini.
Gunakan kembali kontrak [manifes rilis dan verifikasi](./releases.md) yang ada.

Set artefak harus mengidentifikasi revisi sumber, kunci dependensi (dependency lock),
platform/arsitektur, kompatibilitas runtime, artefak aplikasi, set migrasi, dan skema konfigurasi.
Rahasia tetap menjadi referensi berversi. Rotasi rahasia atau perubahan kebijakan dapat
membatalkan validitas rencana yang tertunda tanpa mengekspos nilainya di dalam digest atau UI.

Frontend statis memerlukan pilihan eksplisit: konfigurasi runtime dengan satu bundel imutabel,
atau varian yang dibangun dan diatestasi secara terpisah dalam satu manifes rilis. Bundel uji
dengan endpoint yang tertanam tidak dapat diklaim identik secara byte dengan bundel produksi
yang berbeda. Build multi-arsitektur juga menyimpan checksum yang berbeda dalam rilis yang sama.

Promosi berlangsung melalui gate spesifik lingkungan: verifikasi artefak, kapasitas,
kompatibilitas data, kesiapan kandidat, smoke test, dan pemeriksaan lalu lintas. Hasil dari
satu node tidak dapat mengatestasi setiap replika. Persistensikan pengukuran persis dan
kondisi kesegaran yang digunakan untuk mengadmisi lingkungan berikutnya.

Jalankan migrasi skema satu kali di bawah kontrak koordinasi Titan database/Kysera yang ada,
bukan satu kali per replika. Utamakan perubahan expand/contract yang memungkinkan revisi
aplikasi lama dan baru berjalan tumpang tindih. Rollback rilis harus secara eksplisit menilai
kompatibilitas skema dan data; mengubah symlink aplikasi tidak dapat membatalkan migrasi yang bersifat ireversibel.

## Penempatan dan kapasitas cadangan {#placement-and-reserve-capacity}

Pisahkan kelayakan dari pemeringkatan. Mesin yang bebannya ringan tetapi tidak kompatibel
bukanlah kandidat. Pembedaan ini juga muncul dalam [model penjadwalan Nomad](https://developer.hashicorp.com/nomad/docs/concepts/scheduling/how-scheduling-works):
pekerjaan logis dan alokasi node bersifat terpisah, batasan kandidat mendahului penilaian skor,
dan rencana yang berjalan bersamaan memerlukan pemeriksaan konflik admisi.

Pemeriksaan kelayakan mencakup:

- Izin lingkungan/pool, identitas dan inkarnasi node, serta status pemeliharaan/karantina.
- OS, arsitektur, versi runtime, serta kapabilitas eksekusi/penyimpanan/jaringan yang diperlukan.
- CPU, memori, disk, I/O, dan sumber daya terdeklarasi lainnya, termasuk reservasi yang masih berjalan.
- Keterjangkauan layanan yang diperlukan, lokalitas data, serta batasan lampiran penyimpanan.
- Persebaran domain kegagalan, anti-afinitas, ko-lokasi yang diwajibkan, port, dan anggaran ketersediaan.
- Bukti kapasitas dan kesehatan yang cukup mutakhir; pengukuran yang hilang tidak berarti menganggur.

Peringkatkan hanya kandidat yang layak menggunakan kebijakan deterministik yang memiliki versi. Pertimbangkan
ruang tersisa (*headroom*) efektif, tekanan sumber daya, lokalitas, persebaran domain kegagalan, perkiraan biaya startup,
dan biaya operasional. Ekspos setiap komponen skor serta batasan yang ditolak di dalam rencana.
Penentuan pemenang seri (*tie-breaking*) yang stabil mencegah perpindahan yang tidak dapat dijelaskan antar-node yang setara.

Akuntansi sumber daya harus membedakan reservasi terkelola dari beban yang tidak terkelola. Jangan
mengurangi baik reservasi maupun penggunaan untuk workload yang sama dua kali. Cadangkan ruang tersisa
sistem operasi dan perhitungkan tumpang tindih sementara selama peluncuran (*rollout*). Segarkan pengukuran beban
tak terkelola dan tolak rencana yang usang sebelum menetapkan reservasi di penyimpanan otoritatif.

Persentase CPU saja tidak cukup: 90% pada jumlah core yang berbeda bukan kapasitas yang sama,
dan layanan yang terbatas memori tidak dapat ditempatkan hanya karena CPU sedang menganggur. Bedakan
penegakan keras (*hard enforcement*) dari akuntansi bersifat saran (*advisory accounting*). Node tanpa kapabilitas isolasi/penegakan
sumber daya yang diperlukan tidak dapat menampung workload yang kebijakannya mewajibkan jaminan tersebut.

Node cadangan hangat (*warm reserve*) telah didaftarkan, diautentikasi, sehat, kompatibel, dan tercakup dalam
inventaris sebelum insiden terjadi. Mesin yang dingin atau tidak terjangkau bukan kapasitas yang dapat langsung
digunakan. Kebijakan pool membedakan cadangan darurat dari kapasitas penskalaan biasa
dan mencatat ketika pemulihan menggunakan cadangan tersebut.

Jika tidak ada node pilihan yang memenuhi syarat, kebijakan darurat berbatas dapat mengizinkan penempatan sementara
pada node lain yang memenuhi syarat dengan masa berlaku yang ditetapkan, batas atas sumber daya, dan tugas remediasi.
Penempatan ini tetap harus memenuhi batasan keamanan, data, dan ketersediaan minimum. Jangan pernah mengusir
layanan kritis lain secara diam-diam atau melampaui kuotanya hanya agar rencana terlihat berhasil.

## Pemulihan tanpa pemilik yang bersaing {#recovery-without-competing-owners}

Hilangnya RPC berarti hilangnya observasi. Partisi jaringan dapat membuat aplikasi asli
tetap melayani pengguna atau menulis ke basis datanya. Menjalankan penulis tunggal (*single writer*)
pengganti hanya berdasarkan bukti tersebut tidak aman. Kubernetes mendokumentasikan bahaya identitas yang sama
saat [menghapus paksa instance stateful yang tidak terjangkau](https://kubernetes.io/docs/tasks/run-application/force-delete-stateful-set-pod/).

Urutan pemulihan bersifat eksplisit:

1. Deteksi SLO yang gagal atau observasi yang usang; klasifikasikan kegagalan proses, kegagalan host,
   kegagalan dependensi, kegagalan control-plane, atau konektivitas yang tidak diketahui.
2. Terapkan *debounce*, *backoff*, dan anggaran kegagalan bersama. Karantina revisi yang terus mengalami crash
   atau dependensi yang gagal alih-alih memindahkan setiap aplikasi yang bergantung padanya secara berulang.
3. Dapatkan otoritas yang disyaratkan oleh kontrak status (*state contract*) workload. Lakukan *fencing* terhadap penulis
   sebelumnya bila perlu; *lease* pengendali yang kedaluwarsa saja tidak membuktikan bahwa
   proses atau penulisan eksternalnya telah berhenti.
4. Pilih dan reservasi secara atomik alokasi pengganti yang layak.
5. Wujudkan artefak dan konfigurasi yang terverifikasi. Pulihkan atau lampirkan data hanya melalui
   adaptor pemilik dan bukti pemulihan yang dideklarasikannya.
6. Jalankan dan verifikasi kesiapan, identitas, dependensi, serta konsistensi data.
7. Publikasikan rute/endpoint, kuras (*drain*) lalu lintas lama jika masih terjangkau, dan konfirmasikan perubahan.
8. Catat hasil yang diamati, lepaskan reservasi yang sudah usang, dan laporkan setiap sumber daya yang masih
   tertahan atau efek yang belum terselesaikan. Pembersihan merupakan tindakan teradmisi tersendiri.

Node lama yang kembali dari partisi jaringan dikarantina untuk rekonsiliasi. Node tersebut tidak dapat
mengklaim kembali alokasi lama atau otoritas penulisannya hanya karena memiliki alamat yang sama.
Hindari osilasi *failback* otomatis; pemindahan dari penempatan darurat ke lokasi
akhirnya memerlukan rencana baru dan pemeriksaan anggaran ketersediaan.

### Kontrak status {#state-contracts}

| Kelas workload | Bukti pemulihan yang diperlukan |
| --- | --- |
| Penangan permintaan stateless | Artefak terverifikasi, replika siap, keanggotaan perutean, dan perilaku permintaan yang aman terhadap duplikasi |
| Worker antrean/periodik | Kepemilikan *lease*/klaim, semantik pengakuan (*acknowledgment*), dan idempotensi atau deduplikasi untuk efek |
| Penulis tunggal (*single writer*) | Bukti *fencing* yang diterima oleh otoritas data/sumber daya sebelum penulis lain dimulai |
| Basis data tereplikasi | Term/leader yang dikonfirmasi adaptor, posisi replikasi, kebijakan kuorum, dan *fencing* primary lama |
| Layanan yang dipulihkan dari cadangan | Cadangan/checksum terverifikasi, penyelesaian pemulihan (*restore*), posisi replay, dan batas kehilangan data yang diterima secara eksplisit |
| Status lokal node tanpa sumber pemulihan | Penempatan diblokir dengan alasan kehilangan data yang spesifik |

RPO dan RTO adalah target yang dideklarasikan, bukan janji yang disimpulkan dari kondisi kesehatan kontainer.
Ukur pemulihan yang dapat dicapai terhadap target tersebut. PostgreSQL, Redis, penyimpanan objek, dan layanan
stateful lainnya tetap menggunakan protokol pemulihannya masing-masing. Jangan mengganti protokol tersebut
dengan penyalinan volume generik atau menyamakan replikasi pemantauan dengan replikasi data aplikasi.

## Penskalaan pada tingkat yang tepat {#scaling-at-the-correct-level}

Titan PM mengendalikan konkurensi pool lokal. Omnitron mengendalikan alokasi armada (*fleet*) dan
kapasitas workload agregat. Setiap variabel keputusan memiliki satu pemilik. Kebijakan armada
menetapkan anggaran worker per alokasi sehingga pengendali lokal dan global yang independen tidak dapat
saling melipatgandakan keputusan skala satu sama lain.

Gunakan sinyal workload selain tekanan sumber daya: persentil latensi, usia/kedalaman antrean,
throughput, saturasi event-loop, biaya startup, dan anggaran kesalahan. Kebijakan membatasi jumlah
replika minimum dan maksimum, laju perubahan, jendela stabilisasi, masa pendinginan (*cooldown*), dan total biaya sumber daya.
Antrean yang membesar akibat basis data yang tidak tersedia tidak boleh memicu penambahan worker tanpa batas.

Metrik yang tidak diketahui atau usang memblokir penurunan skala (*scale-down*). Pemanasan (*warm-up*) dan kesiapan menentukan apakah replika
baru layak diukur. Beberapa sinyal memerlukan aturan penggabungan yang eksplisit.
Kubernetes HPA menyediakan [referensi yang berguna mengenai konservatisme metrik yang hilang dan stabilisasi](https://kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/);
Omnitron harus mengekspos input dan batasan keputusannya sendiri alih-alih menyalin rumus persentase secara membabi buta.

Pisahkan skala workload dari akuisisi node. Gunakan terlebih dahulu kapasitas terdaftar yang sesuai;
barulah konsumsi cadangan yang telah disetujui. Penyediaan mesin spesifik penyedia bersifat opsional dan
memerlukan kebijakan biaya, kredensial, serta domain kegagalannya sendiri. Workload bare-metal, virtual, dan
berbasis kontainer tetap dapat diekspresikan tanpa integrasi cloud yang wajib.

## Operasi tahan lama dan ketersediaan control-plane {#durable-operations-and-control-plane-availability}

Jurnal operasi mencatat maksud yang tidak dapat diubah (*immutable intent*) beserta setiap transisi status. Catatan minimal
mencakup ID operasi/langkah, aktor/delegasi, ID target dan inkarnasi, generasi
yang diinginkan, digest artefak dan argumen, revisi kebijakan, reservasi sumber daya,
*epoch* otoritas, tenggat waktu, percobaan, efek yang diharapkan, dan kontrak pemulihan.

Simpan admisi, reservasi, status operasi, dan entri outbox pengiriman secara atomik.
Respons yang hilang direkonsiliasi berdasarkan ID operasi. Mengulang pengiriman transport dapat mengulangi
permintaan; tanda terima tahan lama milik node membuat pengulangan tersebut dapat dibedakan dari efek baru.
Jangan menjanjikan eksekusi eksternal *exactly-once*: adaptor harus melakukan deduplikasi terhadap
ID efek yang stabil atau memastikan hasil yang sudah ada sebelum melakukan percobaan berikutnya.

Status operasi yang berguna meliputi `planned`, `admitted`, `executing`, `verifying`, `succeeded`,
`failed`, `cancelling`, `cancelled`, `compensating`, `compensated`, `unknown`, dan
`needs-intervention`. Tenggat waktu yang terlampaui dapat menghasilkan `unknown`. Pembatalan hanyalah permintaan sampai
eksekutor mengonfirmasi apa yang benar-benar berhenti. Kompensasi adalah operasi terpisah dengan tanda terima
dan kegagalannya sendiri; kompensasi tidak boleh berjalan bersamaan dengan efek yang belum terselesaikan.

Gunakan kembali dan ekstrak mekanisme alur kerja Titan yang sudah ada menjadi fasilitas eksekusi
tahan lama yang bersifat opsional seiring kontrak penyimpanan/rekonsiliasinya diimplementasikan. Pertahankan
kompatibilitas fasad PM dalam proses yang ada. Jangan menambahkan runner DAG lain di
Omnitron, penjadwal lain di Console, atau klaim alur kerja persisten yang hanya ditopang oleh *map* dalam memori.

Penyimpanan otoritas mendukung dua mode eksplisit:

| Mode | Jaminan dan batasan |
| --- | --- |
| Kontroler lokal / tunggal | Transaksi SQLite dan tanda terima tahan lama pada satu otoritas; workload yang berjalan bertahan dari restart kontroler, tetapi kehilangan mesin otoritas memerlukan pemulihan (*restore*) |
| Kontroler HA | Satu riwayat transaksional yang otoritatif, admisi *compare-and-swap*, *epoch fencing* monotonik, dan semantik failover tersertifikasi; tidak ada mutasi tanpa otoritas |

Penyedia HA dapat menggunakan deployment PostgreSQL yang dioperasikan secara independen melalui
basis data Titan/Kysera apabila konfigurasi replikasi/failover-nya memenuhi kontrak tersebut.
Penyedia opsional berbasis konsensus yang mapan merupakan implementasi alternatif, bukan
dependensi wajib baru. Jangan membangun algoritma konsensus sederhana kedua di sekitar
kelas pemilihan (*election class*) saat ini. Kapabilitas penyimpanan harus diverifikasi, bukan disimpulkan dari
nama produk. [Jaminan terdokumentasi etcd](https://etcd.io/docs/v3.6/learning/api_guarantees/)
menggambarkan mengapa pembacaan otoritatif, penulisan yang telah di-commit, dan *watch* asinkron merupakan jaminan yang berbeda.

*Epoch* eksekusi diperiksa dan disimpan secara persisten oleh pemilik efek. JWT yang valid atau
keyakinan kontroler bahwa dirinya adalah pemimpin tidaklah cukup. Pengembalian status (*state rollback*) pada sebuah node,
pemulihan penyimpanan otoritas, dan pendaftaran ulang node memerlukan rekonsiliasi inkarnasi/*epoch*
yang eksplisit. Penyimpanan kontrol beserta jalur bootstrap-nya tidak boleh bergantung semata-mata pada
aplikasi yang harus dijalankan terlebih dahulu oleh kontroler yang sedang tidak tersedia.

## Keamanan dan paritas agen {#security-and-agent-parity}

Perluas sistem peran/izin yang ada; jangan menambahkan daftar izin (*allowlist*) khusus agen. Cakupan sumber daya
meliputi organisasi/proyek, lingkungan, workload, pool node, sumber daya data, dan
operasi. Kapabilitas membedakan antara membaca, merancang, mengadmisi, mengeksekusi, membatalkan,
mempromosikan, menguras (*draining*), mengubah kebijakan, dan menghancurkan sumber daya yang tertahan.

Otoritas efektif suatu agen merupakan irisan dari hak pemiliknya saat ini,
delegasi, cakupan khusus eksekusi (*run-specific scope*), masa berlaku, anggaran, dan kebijakan. Persetujuan (*approval*) memenuhi syarat
persetujuan yang diperlukan; hal itu tidak memberikan izin yang sebelumnya tidak dimiliki. Periksa ulang otoritas saat admisi
dan pada setiap efek berhak istimewa. Pencabutan mencegah efek di masa mendatang dan memicu kebijakan
pembatasan (*containment policy*) yang dideklarasikan untuk pekerjaan yang sudah berjalan. Lihat [operasi yang didelegasikan](./agents.md).

Node mendaftar dengan identitas mesin dan hubungan kepercayaan yang terverifikasi. Ikatkan identitas transport
ke ID node pengirim; autentikasikan pesan pemilihan/kontrol; batasi cakupan kredensial
eksekusi berumur pendek pada audiens, sumber daya, operasi, dan *epoch*. Gantikan ketergantungan pada
klaim keanggotaan anonim dan rahasia penandatanganan node yang dapat digunakan ulang secara luas sebelum mengaktifkan otomatisasi HA.

Rencana mengekspos efek dan identitas sumber daya tanpa nilai rahasia. Rahasia diselesaikan
oleh broker berhak istimewa saat eksekusi dan disunting (*redacted*) dari log, tanda terima, dan ekspor. Operasi
SSH/skrip arbitrer membawa otoritas OS dari akun targetnya; operasi tersebut tidak dapat
mewarisi izin sempit “perbaiki satu layanan” hanya karena dibungkus dalam panggilan API.

Audit maksud mendahului efek dan audit hasil mengikuti verifikasi. Salinan audit yang dapat dicari
mungkin tidak tersedia sementara apabila jurnal otoritas tahan lama mencatat operasi tersebut;
kegagalan pada jurnal otoritatif akan memblokir efek baru. Ekspor audit keamanan ke tempat penampungan (*sink*)
independen di bawah kebijakan retensi. Tabel lokal yang hanya dapat ditambah (*append-only*) tidak tahan terhadap manipulasi
oleh administrator host.

## Interaksi produk {#product-interaction}

Ruang kerja lingkungan Console harus menjaga cakupan, generasi yang diinginkan, dan
kesehatan saat ini tetap terlihat tanpa menduplikasi judul berukuran besar. Sediakan tampilan
beban kerja logis, penempatan fisik, dependensi data, dan rute di atas model sumber daya
yang sama. Gaya garis dan bukti inspektor membedakan relasi yang dideklarasikan, yang diamati,
dan yang tidak diketahui.

Memilih suatu lingkungan akan menampilkan rilis terverifikasi, ketersediaan, tekanan
kapasitas/cadangan, serta operasi yang sedang aktif. Mengedit beban kerja membuka inspektor
ringkas untuk replika, kebutuhan sumber daya, runtime, binding, dan kebijakan. Menyeret
penempatan akan membuat draf proposal; hanya rencana yang telah ditinjau dan diterima yang
dapat mengeksekusinya.

Tinjauan tersebut menyajikan node yang dipilih dan ditolak, delta sumber daya, lalu lintas
yang terdampak, dampak ketersediaan, kebutuhan pemulihan data, serta batas kompensasi.
Eksekusi menampilkan progres langkah yang nyata, stempel waktu, dan tanda terima. Pekerjaan
yang tidak diketahui statusnya tetap terlihat bersama tindakan diagnostik aman berikutnya.
Tidak ada persentase palsu untuk operasi yang durasinya tidak dapat diperkirakan.

Gunakan manajemen fokus Prism/MUI, inspektor responsif, dan perintah papan ketik. ID
operasi semantik dan galat terstruktur yang sama menggerakkan CLI JSON dan perkakas agen.
Tampilan tersimpan, pintasan papan ketik, dan tata letak topologi merupakan preferensi
pengguna; semuanya tidak memutasi infrastruktur. Utamakan pembaruan event inkremental dan
pembacaan inventaris yang digabungkan daripada melakukan polling ke seluruh armada secara
terpisah dari setiap panel.

## Ingress terdistribusi dan publikasi layanan {#distributed-ingress-and-service-publication}

Model ini mendukung gateway, layanan asal (origin), worker proteksi, dan pengendali
publikasi sebagai beban kerja dan relasi bertipe biasa. Pisahkan tepi lalu lintas dari tepi
kontrol/publikasi: penerbit Onionbalance bukanlah proxy HTTP di jalur permintaan.
[Desainnya](https://tpo.pages.torproject.net/onion-services/onionbalance/design/) menjadi
dasar bagi batasan adaptor tersebut. Pertahanan titik pengenalan Tor dan tantangan
proof-of-work HTTP merupakan mekanisme yang berbeda, dengan metrik dan kebijakan yang
berbeda pula.

Adaptor rute mendeklarasikan pemeriksaan pembaruan/rollback yang aman, propagasi, dan
kesiapan. Kapasitas cadangan dan domain kegagalan independen berlaku juga untuk worker
proteksi. Beban proteksi tidak boleh menghabiskan sumber daya terakhir control plane atau
melewati isolasi asal secara diam-diam. Setiap adaptor opsional melaporkan kapabilitas yang
benar-benar diimplementasikannya.

## Gerbang pengiriman {#delivery-gates}

| Tahap | Hasil yang diperlukan sebelum mengaktifkannya |
| --- | --- |
| Ruang kerja observasi dan target | Bukti berkualifikasi node; status tidak diketahui; skema tertutup; perlindungan pengeditan konkuren; tidak ada mutasi runtime implisit |
| Eksekusi tahan lama | Kernel alur kerja bersama, langkah/outbox/tanda terima yang dipersistensikan, ketidakpastian eksplisit, kepemilikan efek terautentikasi node, nama aman alokasi, dan siklus hidup jarak jauh bercakupan |
| Penempatan dan perbaikan stateless | Reservasi, kapasitas baru, domain kegagalan, kesiapan/perutean, eksekusi berpagar, penggunaan cadangan terbatas, dan pemulihan saat mulai ulang |
| Pemulihan stateful | Adaptor per layanan; pencadangan/replikasi teruji; bukti RPO/RTO; pemagaran penulis lama; penolakan saat bukti tidak mencukupi |
| Otoritas HA | Semantik penyimpanan tersertifikasi, pengujian kontensi multi-pengendali, epoch tahan lama, penanganan partisi, serta bootstrap/pemulihan independen |
| Penskalaan dan akuisisi adaptif | Kebijakan multi-sinyal yang distabilkan, koordinasi anggaran lokal/global, batas biaya, keamanan penskalaan turun, dan keputusan yang dapat dijelaskan |

Gunakan observasi dan rencana yang ditinjau sebagai bawaan. Aktifkan tindakan otomatis
terbatas per lingkungan hanya setelah adaptor dan kebijakan terkait lolos dari gerbangnya.
Operasi yang tidak didukung tetap menjadi penolakan kapabilitas secara eksplisit, bukan
deployment “berhasil” yang tidak lengkap.

Matriks verifikasi harus mencakup permintaan/respons yang hilang, pengiriman duplikat,
crash sebelum/sesudah commit, penggantian node pada alamat yang sama, partisi dan pemimpin
basi, pergeseran jam (clock skew), disk penuh, izin kedaluwarsa/dicabut, metrik basi, konflik
port, reservasi konkuren, artifak rusak, migrasi gagal, handler terlambat, kompensasi
gagal, dan kembalinya penulis lama. Latih skenario yang sama melalui CLI dan Console, dan
buktikan aplikasi yang tidak terkait tetap berjalan selama peningkatan control plane.

Implementasi awal layak dirilis ketika himpunan kapabilitas yang diiklankannya telah
terverifikasi, kasus yang tidak didukung dinyatakan secara eksplisit, dan prosedur
pemulihan mereproduksi bukti yang tersimpan. Kualitas industri terletak pada kekuatan dan
kejelasan jaminan tersebut, bukan pada jumlah kontrol atau adaptor yang diekspos sekaligus.

## Audit dan desain deployment multiproyek {#multi-project-deployment-audit-and-design}

Control plane menggunakan registrasi proyek untuk kepemilikan, stack untuk lingkungan yang dituju, digest manifes untuk artifak, serta identitas node dan epoch pemilik untuk eksekusi. Operator manusia dan agen menggunakan metode Netron terautentikasi yang sama. Satu target dapat menghosting beberapa proyek. Infrastruktur bersama memerlukan pemilik dan konsumen yang eksplisit.

| Batasan | Perilaku yang diimplementasikan | Implikasi operasional |
| --- | --- | --- |
| Sumber dan build | Build yang dikirimkan menyematkan revisi proyek dan SDK. Pengendali menjadwalkan proyek berbeda dalam slot terbatas. Setiap pekerjaan memiliki log, pembatalan, dan direktori build-nya sendiri. | Tim lain dapat mengirimkan build saat suatu build sedang berjalan. Pengiriman duplikat untuk proyek yang sama akan mengidentifikasi pekerjaan yang sudah ada. |
| Kapasitas builder | Pekerjaan menunggu dalam urutan FIFO pada pengendali yang slotnya penuh. Catatan pekerjaan bertahan melewati penggantian pengendali. | CLI dan Console mengekspos hasil antrean, berjalan, dihentikan, gagal, terinterupsi, dan selesai. Tanda terima penyelesaian yang hilang memerlukan inspeksi. |
| Transpor artifak | Build pengendali dapat menerbitkan artifak terperiksa ke penyimpanan kompatibel S3 yang terkonfigurasi dan mencatat digest indeks. Penarikan memverifikasi berkas terhadap indeks dan menerima manifes sebelum mengekspos rilis di katalog penerima. | Builder dan pengendali deployment harus memiliki akses ke penyimpanan yang sama. Endpoint MinIO loopback di setiap host dapat merujuk ke bucket yang berbeda. |
| Penerimaan target | Pemeriksaan rilis dan pengaktifan stack berbagi pemeriksaan sumber, gerbang, runtime, dan penempatan. Aplikasi beku menyediakan SDK-nya sendiri. | Pengujian dan produksi mungkin memiliki penempatan yang berbeda. Diagnosis byte rilis yang hilang, input sumber yang berbeda, dan runtime yang tidak kompatibel sebelum mengubah proses. |
| Kepemilikan mutasi | Pengendali memperoleh sewa (lease) deployment yang dapat diperpanjang untuk node yang terdampak. Perintah jarak jauh yang ambigu mempertahankan pagar eksekusinya saat koneksi terputus. | Node yang berbeda menerima penulis independen. Mutasi native pada host bersama saat ini diserialkan. Deployment yang tidak dapat diubah dapat menunggu pemegang yang teridentifikasi sambil melepaskan semua sewa target lainnya. Batas waktu memerlukan observasi atas operasi sebelumnya. |
| Data dan rollback | Checksum migrasi, riwayat deployment, bukti peluncuran runtime, dan kesiapan aplikasi merupakan observasi terpisah. | Terapkan ulang artifak terverifikasi sebelumnya hanya setelah memeriksa kompatibilitas datanya. Migrasi aditif dapat bertahan melewati rollback. Proses lawas tanpa atestasi ditampilkan sebagai tidak dilaporkan. |
| Supervisi | Pemilik residen menjaga proses aplikasi tetap hidup selama serah terima backend yang kompatibel. Penggantian pemilik memiliki siklus hidup dan pemeriksaan kapabilitasnya sendiri. | Tim aplikasi dapat men-deploy ke node yang kompatibel sementara tim lain mengkualifikasi pembaruan platform. Penggantian pemilik bersama memerlukan jendela pemeliharaan tersendiri yang ditinjau. |

### Isolasi pada host bersama {#isolation-on-a-shared-host}

Node penerima menyimpan deklarasi infrastruktur, status teramati, dan kredensial layanan untuk setiap proyek dan stack. Pengendali saat ini hanya meminta kredensial basis data, cache, dan penyimpanan yang dideklarasikan untuk deployment tersebut. Permintaan kredensial tanpa cakupan ditolak pada node yang menghosting beberapa alokasi. Nama kontainer, port terpublikasi yang tumpang tindih, serta sumber mount bersama dengan pengguna yang memiliki akses tulis akan berkonflik dengan alokasi terdaftar lainnya. Mount bersama hanya-baca tetap dapat digunakan. Instans infrastruktur bercakupan tunggal yang terverifikasi dan diwariskan saat serah terima dapat terus melayani stack aslinya.

Slot build mengisolasi penjadwalan, pembatalan, dan direktori build. Kode proyek terdaftar tetap dieksekusi dengan akun OS builder. Gunakan builder dan sumber daya pengujian terpisah untuk proyek yang tidak saling mempercayai. Peran operator pengendali saat ini mencakup seluruh proyek terdaftar. Provisi node dan infrastruktur yang dapat ditulis masih menggunakan sewa tingkat host. Pemulihan aplikasi yang dipertahankan dalam klaster terdaftar memiliki operasi bertanda tangan terpisah. Adaptor deployment-nya memerlukan pemagaran penerima sebelum dapat menerima rilis jarak jauh baru.

### Persyaratan untuk operasi independen pada host bersama {#requirements-for-independent-operations-on-a-shared-host}

Sewa tulis native eksklusif saat ini juga melindungi operasi global host seperti memprovisi layanan eksekusi atau mengubah ingress. Memperpendeknya secara aman mengharuskan penerima membuktikan himpunan tulis setiap mutasi. Slot aplikasi dan kredensial merupakan milik suatu proyek dan stack. Port terpublikasi merupakan milik alamat terikat dan protokol. Migrasi basis data merupakan milik basis data fisik dan namespace migrasi. Layanan sistem atau volume bersama memiliki satu pemilik yang dideklarasikan. Beberapa pengendali harus memperoleh sumber daya tersebut dalam urutan deterministik dan memvalidasi ulang kepemilikan di sisi penerima sebelum menerapkan mutasi.

Operasi deployment harus mempertahankan prinsipal pemrakarsa yang terautentikasi, proyek dan stack, manifes tak dapat diubah dan pilihan sebelumnya, epoch pemilik teramati, himpunan sumber daya, serta tanda terima per fase. Pemulihan terlebih dahulu mengamati setiap efek yang telah selesai. Worker dapat mencoba ulang pembacaan atau pengunggahan beralamat konten (content-addressed). Mengulang migrasi, penghentian proses, atau pengalihan lalu lintas yang statusnya tidak pasti memerlukan rekonsiliasi dengan layanan pemilik. Klien dapat terhubung kembali dengan aman ke ID operasi yang sama.

Build saat ini berjalan pada pengendali atau di dalam builder CI native yang dikonfigurasi secara eksplisit. Merutekan build secara otomatis ke worker Linux terdaftar memerlukan lingkungan build yang dideklarasikan, kebijakan kepercayaan, batas sumber daya, dan revisi sumber yang portabel. Mesin pengembangan mungkin menjadi satu-satunya sumber dari commit privat. Worker harus memverifikasi revisi Git dan kunci registri yang diberikan sebelum mengeksekusi kode proyek di lingkungan build-nya. Kredensial aplikasi yang aktif harus tetap berada di luar lingkungan tersebut.

### Skenario penerimaan {#acceptance-scenarios}

* Kirimkan dua proyek, batalkan pekerjaan ketiga yang berada dalam antrean, dan amati progres serta status keluar yang independen di CLI dan Console.
* Ganti pengendali setelah manifes akhir ditulis dan sebelum hasil pekerjaan dikirimkan. Pulihkan hasilnya dari manifes. Jika manifes tidak ada, tampilkan status interupsi.
* Coba lakukan penulisan kedua ke target yang sedang terisi. Laporkan pemegang dan cakupannya tanpa mengeluarkan mutasi lain. Deployment ke target yang terpisah dapat tetap berjalan.
* Putuskan tautan RPC setelah permintaan yang mengubah status dan sebelum responsnya diterima. Pertahankan pagar eksekusi, hubungkan kembali, dan periksa efek yang tercatat sebelum melanjutkan.
* Latih transisi maju dan mundur pada executable Node dan ABI yang sebenarnya. Verifikasi artifak yang diterima, kesiapan aplikasi, buku besar migrasi basis data, dan lalu lintas yang dipulihkan secara independen.

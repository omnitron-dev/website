---
id: "id/omnitron/resilient-control-plane"
slug: "/id/docs/omnitron/resilient-control-plane"
title: "Control plane yang tangguh"
description: "Arsitektur target untuk lingkungan, promosi terverifikasi, penempatan, pemulihan, penskalaan, dan operasi infrastruktur yang didelegasikan."
locale: "id"
canonicalId: "omnitron/resilient-control-plane"
canonicalSha256: "f960e8899d1b565c"
---

# Control plane yang tangguh {#resilient-control-plane}

Omnitron harus mengubah intensi operasional menjadi status infrastruktur yang terverifikasi. Pengembang, operator, insinyur keamanan, atau agen memilih hasil yang diinginkan beserta batasan yang diizinkan. Platform bertanggung jawab atas perencanaan, admisi, eksekusi, pemulihan, dan bukti. Menambahkan tombol praktis di atas perintah shell yang tidak terlacak tidak memenuhi kontrak ini.

:::info{title="Status desain — 31 Oktober 2026"}
Ini adalah arsitektur target dan kontrak penerimaan implementasi. [Ruang kerja topologi](./topology.md) mengimplementasikan observasi, draf target portabel, validasi, dan penerimaan yang tahan lama. Verifikasi rilis yang ada, kepemilikan proses residen, eksekusi Xec, dan pemantauan merupakan fondasi yang dapat digunakan kembali.

Penempatan otomatis di seluruh armada, migrasi topologi yang diterima, eksekusi agen yang didelegasikan, dan failover stateful belum diimplementasikan oleh ruang kerja tersebut. Model dan kebijakan berikut menentukan pengembangannya; semuanya bukan opsi konfigurasi baru yang sudah dapat diaktifkan di `omnitron.config.ts`.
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

Loop rekonsiliasi digerakkan oleh event, dengan perbaikan inventaris berkala yang terbatasi. Event yang terlewat hanya boleh menunda konvergensi, bukan menyembunyikan penyimpangan secara permanen. Event membangunkan pengendali; status otoritatif dan jurnal operasi menentukan apa yang boleh dilakukannya.

Setiap mutasi mengikuti siklus hidup yang sama. Adapter domain menentukan arti eksekusi dan verifikasi. Restart proses, promosi PostgreSQL, dan perubahan rute berbagi otorisasi, penjurnalan, dan observabilitas; semuanya tidak berbagi rollback universal yang fiktif.

| Lapisan | Tanggung jawab | Tidak boleh menduplikasi |
| --- | --- | --- |
| Kysera | Transaksi database, fasilitas kueri, dan mekanisme migrasi | Penempatan infrastruktur atau siklus hidup node |
| Titan database | Integrasi aplikasi, siklus hidup database, fasad migrasi, dan kapabilitas penyedia | Mesin migrasi kedua |
| Titan core / Netron | Kontrak, propagasi prinsipal, transpor, siklus hidup, diagnostik, dan perencanaan dependensi yang dapat digunakan kembali | Kebijakan proyek/lingkungan |
| Titan PM | Proses lokal, pool, supervisi, kesiapan, dan alur kerja dalam proses | Penjadwalan armada atau failover data |
| Fasilitas alur kerja tahan lama opsional | Transisi operasi yang dipersistensikan, rekonsiliasi efek, pembatalan, dan kontrak kompensasi | Manajemen SSH, SQL, atau kontainer khusus penyedia |
| Xec | Eksekusi lokal/jarak jauh, SSH, streaming, skrip, dan pembatalan | Admisi deployment atau kebijakan izin |
| Omnitron | Intensi lingkungan, sumber daya, penempatan, admisi rilis, kebijakan perbaikan, adapter, dan model baca operator | Supervisor proses lain, tumpukan SSH, atau mesin peran generik |
| Prism / Console / CLI | Interaksi yang dapat diakses, peninjauan, progres, dan bukti | Keputusan penjadwalan atau otorisasi independen |
| Aplikasi | Deklarasi beban kerja/sumber daya, kesiapan, pemulihan domain, dan kontrak kompatibilitas | Framework deployment atau percobaan ulang privat |

Pastikan kapabilitas opsional tetap dapat diimpor secara independen. Daemon lokal dasar tidak boleh memerlukan layanan konsensus, SDK agen, akun cloud, atau runtime kontainer. Kapabilitas yang tidak didukung dapat ditemukan dan menyebabkan penolakan rencana secara tepat.

## Audit fondasi yang ada {#audit-of-the-existing-foundations}

Temuan ini menentukan urutan implementasi, bukan platform pengganti yang berjalan paralel.

| Implementasi yang ada | Penggunaan ulang | Batas yang harus ditutup sebelum eksekusi otonom |
| --- | --- | --- |
| Manifes rilis, gerbang, `verifiedOn`, atestasi, dan checksum artefak | Mempromosikan artefak imutabel yang terverifikasi | Mengatestasi kombinasi penempatan/runtime yang lengkap; atestasi di node saat ini sengaja menolak cakupan multi-node yang belum diukurnya |
| Pemilik residen dan serah terima backend | Menjaga proses aplikasi tetap hidup saat mengganti backend | Fencing pemilik lokal bukan bukti bahwa server jarak jauh yang terputus berhenti menulis |
| Deployment stack dan lease eksekusi node | Menyerialkan efek deployment host yang ada | Identitas `project/deployed/app` lama dan konfigurasi node per proyek tidak dapat mengisolasi stack/alokasi sembarang pada satu host |
| Pool Titan PM | Konkurensi lokal, backoff, dan kesehatan | Pool host tidak menentukan kapasitas armada atau penempatan domain kegagalan |
| Alur kerja Titan PM | Tahapan, pengurutan dependensi, dan kompensasi | Status eksekusi berada di memori; bukan jurnal pemulihan yang tahan lama |
| Eksekusi pipeline | Revisi yang ditinjau, output terbatas, pembatalan, dan pelaporan eksekusi yang terganggu | Efek eksekusi eksternal yang terganggu tidak otomatis dapat diputar ulang |
| Penyimpanan status SQLite dan outbox telemetri | Ketahanan lokal dan pengiriman yang diakui secara independen | Tanda terima telemetri bukanlah kuorum control plane maupun bukti pemulihan database beban kerja |
| Lease klaster dan sinkronisasi konfigurasi | Epoch PostgreSQL, transfer kepemimpinan administrator, serta penghentian stack terkelola yang diverifikasi penerima dan pemulihan aplikasi yang dipertahankan | Setiap efek tambahan memerlukan admisi oleh pemilik sumber dayanya. Distribusi konfigurasi dan riwayat perintah memiliki persyaratan yang terpisah. |
| Peran yang ada dan `@omnitron-dev/access` | Hirarki peran bersama dan pencocokan izin | Delegasi cakupan sumber daya, anggaran aktif, dan izin per langkah memerlukan penegakan; nama peran saja tidak menyediakannya |

Batas sumber yang relevan meliputi `project/topology-control.ts`, `project/topology-state.ts`,
`project/stack-placement.ts`, `release/manifest.ts`, `services/node-deploy-lease.ts`,
`project/node-app-config.ts`, `cluster/leader-election.ts`, `cluster/cluster.rpc-service.ts`,
dan `packages/titan-pm/src/process-workflow.ts`.

Kontrak `stack.stop` dan `stack.resume-installed` yang ditandatangani, dibatasi lease, dan dikonfirmasi node telah diimplementasikan untuk node yang terdaftar (memutuskan sambungan peer atau menghapus status lokal tidak pernah dihitung sebagai menghentikan proses jarak jauh). Alokasi tidak terikat lama dan mutasi control plane tambahan (deployment baru, provisi, dan failover stateful) tetap memerlukan gerbang admisinya sendiri. Semua suntingan target yang diterima tetap terisolasi dari konfigurasi yang dapat dieksekusi hingga jalur eksekusi memenuhi batas-batas ini.

## Model sumber daya {#resource-model}

Gunakan satu model lingkungan kanonik. Stack yang ada menjadi permukaan kompatibilitasnya; jangan memelihara penjadwal lingkungan yang tidak terkait di samping pengelola stack.

| Sumber daya | Identitas stabil dan makna |
| --- | --- |
| Proyek | Batas kepemilikan; nama tampilan dapat berubah tanpa mengubah identitas |
| Lingkungan | `dev`, `test`, `stage`, `prod`, atau nama lain; kebijakan rilis, kuota, binding, dan target ketersediaan |
| Beban kerja | Aplikasi/layanan logis, referensi artefak, adapter runtime, sumber daya, kesiapan, dan kontrak status |
| Replika / alokasi | Revisi beban kerja tertentu yang ditempatkan pada inkarnasi node dengan reservasi sumber daya |
| Node | Identitas mesin terdaftar, inkarnasi saat ini, kapabilitas terverifikasi, dan kapasitas terukur; alamatnya dapat diganti |
| Node pool | Sumber daya yang memenuhi syarat, domain kegagalan, kebijakan cadangan, batas kepercayaan, dan anggaran akuisisi |
| Service binding | Hubungan konsumen/penyedia logis yang diselesaikan menjadi endpoint aktual dan referensi rahasia saat eksekusi |
| Sumber daya data | Identitas penyimpanan, kepemilikan replikasi/pencadangan, bukti pemulihan, RPO, dan RTO |
| Rute | Hubungan lalu lintas atau publikasi, strategi pembaruan, dan kondisi kesiapan |
| Operasi | Upaya tahan lama untuk mewujudkan rencana yang telah ditinjau, beserta langkah, tanda terima, dan status pemulihan |

ID node, inkarnasi node, ID beban kerja, slot replika, dan PID proses adalah entitas yang berbeda. Penggunaan kembali alamat IP tidak boleh mewarisi otoritas eksekusi atau identitas penulis dari server yang mati. Node pengganti mendaftar sebagai inkarnasi baru dan diverifikasi sebelum admisi.

Status yang diinginkan, yang diterima, dan yang diamati adalah revisi yang terpisah:

- **Diinginkan (Desired)** menggambarkan target yang diterima oleh aktor yang berwenang.
- **Diterima (Admitted)** mengidentifikasi rencana persis, himpunan artefak, revisi kebijakan, dan reservasi sumber daya yang diizinkan menghasilkan efek.
- **Diamati (Observed)** berisi bukti dari pemilik/runtime, waktu observasi, dan kesegarannya. Bukti yang hilang adalah `unknown`, bukan nol, sehat, atau berhenti.

Setiap sumber daya memiliki kepemilikan field yang eksplisit. Intensi yang dikelola Git tidak dapat ditulis ulang secara diam-diam oleh Console atau agen. Console dapat mengusulkan perubahan padanya, atau mengoperasikan field yang ditetapkan untuk kebijakan runtime. Admisi menyelesaikan konflik daripada bergantung pada pengendali mana yang menulis terakhir.

## Dari laptop ke produksi {#from-a-laptop-to-production}

Pengembangan menggunakan sumber lokal dan umpan balik cepat. Test/stage/prod mengonsumsi rilis imutabel di bawah kebijakan lingkungan. Promosi produksi merujuk pada identitas artefak terverifikasi yang sama, alih-alih membangun ulang dari working tree pengembang saat ini. Gunakan kembali kontrak [manifes dan verifikasi rilis](./releases.md) yang sudah ada.

Himpunan artefak harus mengidentifikasi revisi sumber, kunci dependensi, platform/arsitektur, kompatibilitas runtime, artefak aplikasi, himpunan migrasi, dan skema konfigurasi. Rahasia tetap berupa referensi berversi. Rotasi rahasia atau perubahan kebijakan dapat membatalkan rencana yang tertunda tanpa mengekspos nilai di dalam digest atau UI-nya.

Frontend statis memerlukan pilihan eksplisit: konfigurasi runtime dengan satu bundel imutabel, atau varian yang dibangun dan diatestasi secara terpisah dalam satu manifes rilis. Bundel uji dengan endpoint yang tertanam tidak dapat diklaim identik secara byte dengan bundel produksi yang berbeda. Build multi-arsitektur juga menyimpan checksum yang berbeda dalam rilis yang sama.

Promosi berlangsung melalui gerbang khusus lingkungan: verifikasi artefak, kapasitas, kompatibilitas data, kesiapan kandidat, uji asap, dan pemeriksaan lalu lintas. Hasil dari satu node tidak dapat mengatestasi setiap replika. Persistensikan pengukuran persis dan kondisi kesegaran yang digunakan untuk menerima lingkungan berikutnya.

Jalankan migrasi skema satu kali di bawah kontrak koordinasi Titan database/Kysera yang ada, bukan satu kali per replika. Utamakan perubahan expand/contract yang memungkinkan revisi aplikasi lama dan baru berjalan tumpang tindih. Rollback rilis harus menilai kompatibilitas skema dan data secara eksplisit; mengubah symlink aplikasi tidak dapat membatalkan migrasi yang tidak dapat dibalik.

## Penempatan dan kapasitas cadangan {#placement-and-reserve-capacity}

Pisahkan kelayakan dari pemeringkatan. Mesin dengan beban ringan tetapi tidak kompatibel bukanlah kandidat. Perbedaan ini juga muncul dalam [model penjadwalan Nomad](https://developer.hashicorp.com/nomad/docs/concepts/scheduling/how-scheduling-works): pekerjaan logis dan alokasi node terpisah, batasan kandidat mendahului penilaian, dan rencana yang berjalan bersamaan memerlukan pemeriksaan konflik admisi.

Pemeriksaan kelayakan meliputi:

- Izin lingkungan/pool, identitas dan inkarnasi node, serta status pemeliharaan/karantina.
- OS, arsitektur, versi runtime, dan kapabilitas eksekusi/penyimpanan/jaringan yang diperlukan.
- CPU, memori, disk, I/O, dan sumber daya lain yang dideklarasikan, termasuk reservasi yang masih berjalan.
- Keterjangkauan layanan yang diperlukan, lokalitas data, dan batasan pemasangan penyimpanan.
- Penyebaran domain kegagalan, anti-afinitas, ko-lokasi yang diperlukan, port, dan anggaran ketersediaan.
- Bukti kapasitas dan kesehatan yang cukup baru; pengukuran yang hilang bukan berarti sedang menganggur.

Peringkatkan hanya kandidat yang layak menggunakan kebijakan yang berversi dan deterministik. Pertimbangkan ruang cadangan efektif, tekanan beban, lokalitas, penyebaran domain kegagalan, perkiraan biaya startup, dan biaya operasional. Tampilkan setiap komponen skor dan batasan yang ditolak di dalam rencana. Penentuan seri yang stabil mencegah perpindahan tanpa alasan yang jelas di antara node yang setara.

Penghitungan sumber daya harus membedakan reservasi terkelola dari beban tidak terkelola. Jangan mengurangi baik reservasi maupun penggunaan untuk beban kerja yang sama dua kali. Cadangkan ruang untuk sistem operasi dan perhitungkan tumpang tindih sementara selama peluncuran. Segarkan pengukuran beban tidak terkelola dan tolak rencana yang kedaluwarsa sebelum mengonfirmasi reservasi di penyimpanan otoritatif.

Persentase CPU saja tidak cukup: 90% pada jumlah core yang berbeda bukanlah kapasitas yang sama, dan layanan yang terbatas oleh memori tidak dapat ditempatkan hanya karena CPU sedang menganggur. Bedakan penegakan keras dari penghitungan bersifat anjuran. Node tanpa kapabilitas isolasi/penegakan sumber daya yang diperlukan tidak dapat menampung beban kerja yang kebijakannya mensyaratkan jaminan tersebut.

Node cadangan hangat telah didaftarkan, diautentikasi, sehat, kompatibel, dan dimasukkan ke dalam inventaris sebelum insiden terjadi. Mesin dingin/tidak terjangkau bukanlah kapasitas yang langsung dapat digunakan. Kebijakan pool membedakan cadangan darurat dari kapasitas penskalaan biasa dan mencatat saat pemulihan mengonsumsi cadangan tersebut.

Jika tidak ada node pilihan yang memenuhi syarat, kebijakan darurat yang dibatasi dapat mengizinkan penempatan sementara pada node lain yang memenuhi syarat dengan masa kedaluwarsa yang ditetapkan, batas atas sumber daya, dan tugas remediasi. Kebijakan tersebut tetap harus memenuhi batasan keamanan, data, dan ketersediaan minimum. Jangan pernah secara diam-diam mengusir layanan kritis lain atau melampaui kuotanya agar rencana terlihat berhasil.

## Pemulihan tanpa pemilik yang saling bersaing {#recovery-without-competing-owners}

Hilangnya RPC berarti hilangnya observasi. Partisi jaringan dapat membiarkan aplikasi asli tetap melayani pengguna atau menulis ke basis datanya. Menjalankan penulis tunggal pengganti hanya berdasarkan bukti tersebut tidaklah aman. Kubernetes mendokumentasikan bahaya identitas yang sama saat [menghapus paksa instance stateful yang tidak terjangkau](https://kubernetes.io/docs/tasks/run-application/force-delete-stateful-set-pod/).

Urutan pemulihan bersifat eksplisit:

1. Deteksi SLO yang gagal atau observasi yang usang; klasifikasikan kegagalan proses, kegagalan host, kegagalan dependensi, kegagalan control plane, atau konektivitas tidak diketahui.
2. Terapkan debounce, backoff, dan anggaran kegagalan bersama. Karantina revisi yang terus crash atau dependensi yang gagal alih-alih terus-menerus memindahkan setiap aplikasi yang bergantung padanya.
3. Dapatkan otoritas yang disyaratkan oleh kontrak state beban kerja. Lakukan fencing terhadap penulis sebelumnya bila perlu; lease pengendali yang kedaluwarsa saja tidak membuktikan bahwa proses atau penulisan eksternalnya telah berhenti.
4. Pilih dan reservasikan alokasi pengganti yang layak secara atomik.
5. Materialisasikan artefak dan konfigurasi yang terverifikasi. Pulihkan/lampirkan data hanya melalui adaptor pemilik beserta bukti pemulihan yang dideklarasikannya.
6. Jalankan dan verifikasi kesiapan, identitas, dependensi, serta konsistensi data.
7. Publikasikan rute/endpoint, kuras lalu lintas lama jika masih dapat dijangkau, dan konfirmasikan perubahan tersebut.
8. Catat hasil yang diamati, lepaskan reservasi yang usang, dan laporkan setiap sumber daya yang masih tertahan atau efek yang belum terselesaikan. Pembersihan merupakan tindakan teradmisi tersendiri.

Node lama yang kembali dari partisi jaringan dikarantina untuk rekonsiliasi. Node tersebut tidak dapat mengklaim ulang alokasi lamanya atau otoritas penulisan hanya karena memiliki alamat yang sama. Hindari osilasi failback otomatis; pemindahan dari penempatan darurat ke lokasi akhirnya memerlukan rencana lain dan pemeriksaan anggaran ketersediaan.

### Kontrak state {#state-contracts}

| Kelas beban kerja | Bukti pemulihan yang diperlukan |
| --- | --- |
| Penangan permintaan stateless | Artefak terverifikasi, replika siap, keanggotaan perutean, dan perilaku permintaan yang aman terhadap duplikasi |
| Worker antrean/periodik | Kepemilikan lease/klaim, semantik pengakuan (acknowledgment), dan idempotensi atau deduplikasi untuk efek |
| Penulis tunggal | Bukti fencing yang diterima oleh otoritas data/sumber daya sebelum penulis lain dimulai |
| Basis data tereplikasi | Term/leader yang dikonfirmasi adaptor, posisi replikasi, kebijakan kuorum, dan fencing primary lama |
| Layanan pulihan cadangan | Cadangan/checksum terverifikasi, penyelesaian pemulihan, posisi replay, dan batas kehilangan data yang diterima secara eksplisit |
| State lokal node tanpa sumber pemulihan | Penempatan diblokir dengan alasan kehilangan data yang spesifik |

RPO dan RTO adalah target yang dideklarasikan, bukan janji yang disimpulkan dari kondisi kesehatan kontainer. Ukur pemulihan yang dapat dicapai terhadap target tersebut. PostgreSQL, Redis, penyimpanan objek, dan layanan stateful lainnya mempertahankan protokol pemulihan mereka sendiri. Jangan mengganti protokol tersebut dengan penyalinan volume generik atau menyamakan pemantauan replikasi dengan replikasi data aplikasi.

## Penskalaan pada tingkat yang tepat {#scaling-at-the-correct-level}

Titan PM mengendalikan konkurensi pool lokal. Omnitron mengendalikan alokasi armada dan kapasitas beban kerja agregat. Setiap variabel keputusan memiliki satu pemilik. Kebijakan armada menetapkan anggaran worker per alokasi sehingga pengendali lokal dan global yang independen tidak dapat saling melipatgandakan keputusan penskalaan.

Gunakan sinyal beban kerja serta tekanan sumber daya: persentil latensi, usia/kedalaman antrean, throughput, saturasi event-loop, biaya startup, dan anggaran galat. Kebijakan membatasi replika minimum dan maksimum, laju perubahan, jendela stabilisasi, cooldown, dan total biaya sumber daya. Antrean yang membesar akibat basis data yang tidak tersedia tidak boleh memicu worker tanpa batas.

Metrik yang tidak diketahui/usang memblokir pengurangan skala. Pemanasan dan kesiapan menentukan apakah replika baru memenuhi syarat untuk diukur. Beberapa sinyal memerlukan aturan kombinasi yang eksplisit. Kubernetes HPA menyediakan [referensi yang berguna untuk konservatisme metrik yang hilang dan stabilisasi](https://kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/); Omnitron harus mengekspos input keputusan dan batasannya sendiri daripada menyalin rumus persentase secara membabi buta.

Pisahkan penskalaan beban kerja dari akuisisi node. Pertama, gunakan kapasitas terdaftar yang sesuai; kemudian konsumsi cadangan yang disetujui. Penyediaan mesin khusus penyedia bersifat opsional dan memerlukan kebijakan biaya, kredensial, dan domain kegagalannya sendiri. Beban kerja bare-metal, virtual, dan berbasis kontainer tetap dapat diekspresikan tanpa integrasi cloud yang wajib.

## Operasi tahan lama dan ketersediaan control plane {#durable-operations-and-control-plane-availability}

Jurnal operasi mencatat niat yang tidak dapat diubah dan setiap transisi state. Catatan minimal mencakup ID operasi/langkah, aktor/delegasi, ID dan inkarnasi target, generasi yang diinginkan, digest artefak dan argumen, revisi kebijakan, reservasi sumber daya, epoch otoritas, tenggat waktu, percobaan, efek yang diharapkan, serta kontrak pemulihan.

Simpan admisi, reservasi, state operasi, dan entri dispatch-outbox secara atomik. Respons yang hilang direkonsiliasi berdasarkan ID operasi. Mengulang pengiriman transport dapat mengulangi permintaan; tanda terima tahan lama dari node membuatnya dapat dibedakan dari efek baru. Jangan menjanjikan eksekusi eksternal tepat-satu-kali: adaptor harus melakukan deduplikasi terhadap ID efek yang stabil atau menentukan hasil yang sudah ada sebelum melakukan percobaan lain.

State operasi yang berguna meliputi `planned`, `admitted`, `executing`, `verifying`, `succeeded`, `failed`, `cancelling`, `cancelled`, `compensating`, `compensated`, `unknown`, dan `needs-intervention`. Tenggat waktu yang terlewati dapat menghasilkan `unknown`. Pembatalan hanyalah permintaan sampai eksekutor mengonfirmasi apa yang telah dihentikan. Kompensasi merupakan operasi terpisah dengan tanda terima dan kegagalannya sendiri; kompensasi tidak boleh berjalan bersamaan dengan efek yang belum terselesaikan.

Gunakan kembali dan ekstrak mekanisme alur kerja Titan yang ada menjadi fasilitas eksekusi tahan lama opsional seiring diimplementasikannya kontrak penyimpanan/rekonsiliasinya. Pertahankan kompatibilitas fasad PM dalam-proses yang ada. Jangan memperkenalkan runner DAG lain di Omnitron, penjadwal lain di Console, atau klaim alur kerja persisten yang hanya didukung oleh peta dalam memori.

Penyimpanan otoritas mendukung dua mode eksplisit:

| Mode | Jaminan dan batasan |
| --- | --- |
| Pengendali lokal / tunggal | Transaksi SQLite dan tanda terima tahan lama pada satu otoritas; beban kerja yang ada tetap bertahan saat pengendali dimulai ulang, tetapi hilangnya mesin otoritas memerlukan pemulihan (restore) |
| Pengendali HA | Satu riwayat transaksional otoritatif, admisi compare-and-swap, epoch fencing monotonik, dan semantik failover tersertifikasi; tidak ada mutasi tanpa otoritas |

Penyedia HA dapat menggunakan deployment PostgreSQL yang dioperasikan secara independen melalui basis data Titan/Kysera apabila konfigurasi replikasi/failover-nya memenuhi kontrak tersebut. Penyedia opsional berbasis konsensus yang mapan merupakan implementasi lain, bukan dependensi wajib baru. Jangan membangun algoritma konsensus sederhana kedua di sekitar kelas pemilihan yang ada saat ini. Kapabilitas penyimpanan harus diverifikasi, bukan disimpulkan dari nama produknya. [Jaminan terdokumentasi etcd](https://etcd.io/docs/v3.6/learning/api_guarantees/) mengilustrasikan mengapa pembacaan otoritatif, penulisan yang telah di-commit, dan watch asinkron merupakan jaminan yang berbeda.

Epoch eksekusi diperiksa dan disimpan oleh pemilik efek. JWT yang valid atau keyakinan pengendali bahwa ia adalah pemimpin tidaklah cukup. Pengembalian state pada node, pemulihan penyimpanan otoritas, dan pendaftaran ulang node memerlukan rekonsiliasi inkarnasi/epoch secara eksplisit. Penyimpanan kontrol dan jalur bootstrap-nya tidak dapat bergantung sepenuhnya pada aplikasi yang harus dijalankan terlebih dahulu oleh pengendali yang sedang tidak tersedia.

## Keamanan dan paritas agen {#security-and-agent-parity}

Perluas sistem peran/izin yang sudah ada; jangan menambahkan allowlist khusus agen. Cakupan sumber daya meliputi organisasi/proyek, lingkungan, beban kerja, node pool, sumber daya data, dan operasi. Kapabilitas membedakan antara membaca, merancang, mengadmisi, mengeksekusi, membatalkan, mempromosikan, menguras (draining), mengubah kebijakan, dan menghancurkan sumber daya yang tertahan.

Otoritas efektif suatu agen adalah irisan dari hak pemiliknya saat ini, delegasi, cakupan khusus eksekusi, masa kedaluwarsa, anggaran, dan kebijakan. Persetujuan hanya memenuhi kondisi persetujuan yang disyaratkan; persetujuan tidak memberikan izin yang tidak dimiliki. Periksa ulang otoritas saat admisi dan pada setiap efek berhak istimewa. Pencabutan mencegah efek di masa mendatang dan memicu kebijakan pembatasan (containment) yang dideklarasikan untuk pekerjaan yang sudah berjalan. Lihat [operasi terdelegasi](./agents.md).

Node mendaftar dengan identitas mesin dan hubungan kepercayaan yang terverifikasi. Ikat identitas transport ke ID node pengirim; autentikasikan pesan pemilihan/kontrol; batasi cakupan kredensial eksekusi berumur pendek pada audiens, sumber daya, operasi, dan epoch. Gantikan ketergantungan pada klaim keanggotaan anonim dan rahasia penandatanganan node yang dapat digunakan ulang secara luas sebelum mengaktifkan otomatisasi HA.

Rencana menampilkan efek dan identitas sumber daya tanpa nilai rahasia. Rahasia diselesaikan oleh broker berhak istimewa saat eksekusi dan disunting dari log, tanda terima, dan ekspor. Operasi SSH/skrip arbitrer membawa otoritas OS dari akun targetnya; operasi tersebut tidak dapat mewarisi izin sempit “perbaiki satu layanan” hanya karena dibungkus dalam panggilan API.

Niat audit mendahului efek dan hasilnya mengikuti verifikasi. Salinan audit yang dapat dicari mungkin tidak tersedia sementara apabila jurnal otoritas yang tahan lama mencatat operasi tersebut; kegagalan jurnal otoritatif memblokir efek baru. Ekspor audit keamanan ke sink independen di bawah kebijakan retensi. Tabel lokal yang hanya dapat ditambah (append-only) tidak tahan terhadap manipulasi oleh administrator host.

## Interaksi produk {#product-interaction}

Ruang kerja lingkungan Console harus menjaga agar cakupan (scope), generasi yang diinginkan, dan kondisi kesehatan saat ini tetap terlihat tanpa menduplikasi judul berukuran besar. Sediakan tampilan workload logis, penempatan fisik, dependensi data, dan rute di atas model sumber daya yang sama. Gaya garis dan bukti inspektor membedakan relasi yang dideklarasikan, diamati, dan tidak diketahui.

Memilih suatu lingkungan akan menampilkan rilis terverifikasi, ketersediaan, tekanan kapasitas/cadangan, dan operasi aktifnya. Mengedit workload akan membuka inspektor ringkas untuk replika, kebutuhan sumber daya, runtime, binding, dan kebijakan. Menyeret penempatan akan membuat draf proposal; hanya rencana yang telah ditinjau dan diterima yang dapat mengeksekusinya.

Tinjauan tersebut menyajikan node yang dipilih dan ditolak, delta sumber daya, lalu lintas yang terdampak, dampak ketersediaan, kebutuhan pemulihan data, dan batas kompensasi. Eksekusi menampilkan progres langkah yang nyata, stempel waktu, dan tanda terima (receipt). Pekerjaan yang tidak diketahui tetap terlihat beserta tindakan diagnostik aman berikutnya. Tidak ada persentase palsu untuk operasi yang durasinya tidak dapat diperkirakan.

Gunakan manajemen fokus Prism/MUI, inspektor yang responsif, dan perintah papan ketik. ID operasi semantik dan kesalahan terstruktur yang sama menggerakkan JSON CLI dan alat agen. Tampilan tersimpan, pintasan papan ketik, dan tata letak topologi adalah preferensi pengguna; semuanya tidak memutasi infrastruktur. Utamakan pembaruan event inkremental dan pembacaan inventaris yang digabungkan daripada melakukan polling ke seluruh armada secara terpisah dari setiap panel.

## Ingress terdistribusi dan publikasi layanan {#distributed-ingress-and-service-publication}

Model ini mendukung gateway, layanan origin, worker proteksi, dan controller publikasi sebagai workload bertipe dan relasi biasa. Pisahkan edge lalu lintas dari edge kontrol/publikasi: publisher Onionbalance bukanlah proxy HTTP di jalur permintaan. [Desainnya](https://tpo.pages.torproject.net/onion-services/onionbalance/design/) menjadi acuan batas adapter tersebut. Pertahanan titik introduksi Tor dan tantangan proof-of-work HTTP adalah mekanisme yang berbeda, dengan metrik dan kebijakan yang berbeda pula.

Adapter rute mendeklarasikan pembaruan/rollback yang aman, propagasi, dan pemeriksaan kesiapan. Kapasitas cadangan dan domain kegagalan independen juga berlaku untuk worker proteksi. Beban proteksi tidak boleh menghabiskan sumber daya terakhir control plane atau diam-diam melewati isolasi origin. Setiap adapter opsional melaporkan kapabilitas yang benar-benar diimplementasikannya.

## Gerbang pengiriman {#delivery-gates}

| Tahap | Hasil yang diperlukan sebelum mengaktifkannya |
| --- | --- |
| Observasi dan ruang kerja target | Bukti berkualifikasi node; status tidak diketahui; skema tertutup; perlindungan pengeditan bersamaan; tanpa mutasi runtime implisit |
| Eksekusi tahan lama | Kernel alur kerja bersama, langkah/outbox/tanda terima yang dipersistensikan, ketidakpastian eksplisit, kepemilikan efek terautentikasi node, nama aman alokasi, dan siklus hidup jarak jauh bercakupan |
| Penempatan dan perbaikan stateless | Reservasi, kapasitas baru, domain kegagalan, kesiapan/perutean, eksekusi terpagar (fenced), penggunaan cadangan terbatas, dan pemulihan restart |
| Pemulihan stateful | Adapter per layanan; pencadangan/replikasi teruji; bukti RPO/RTO; pemagaran penulis lama; penolakan ketika bukti tidak mencukupi |
| Otoritas HA | Semantik penyimpanan tersertifikasi, pengujian kontensi multi-controller, epoch tahan lama, penanganan partisi, serta bootstrap/pemulihan independen |
| Penskalaan dan akuisisi adaptif | Kebijakan multi-sinyal yang distabilkan, koordinasi anggaran lokal/global, batas biaya, keamanan penurunan skala, dan keputusan yang dapat dijelaskan |

Gunakan observasi dan rencana yang ditinjau sebagai bawaan. Aktifkan tindakan otomatis terbatas per lingkungan hanya setelah adapter dan kebijakan terkait lolos dari gerbangnya. Operasi yang tidak didukung tetap menjadi penolakan kapabilitas secara eksplisit, bukan deployment “berhasil” yang tidak lengkap.

Matriks verifikasi harus mencakup permintaan/respons yang hilang, pengiriman duplikat, crash sebelum/sesudah commit, penggantian node pada alamat yang sama, partisi dan leader usang, pergeseran jam (clock skew), disk penuh, grant kedaluwarsa/dicabut, metrik usang, konflik port, reservasi bersamaan, artefak rusak, migrasi gagal, handler terlambat, kompensasi gagal, dan kembalinya penulis lama. Uji skenario yang sama melalui CLI dan Console, serta buktikan bahwa aplikasi yang tidak terkait tetap berjalan selama pemutakhiran control plane.

Implementasi awal layak dirilis ketika himpunan kapabilitas yang diiklankannya terverifikasi, kasus yang tidak didukungnya eksplisit, dan prosedur pemulihan mereproduksi bukti yang tersimpan. Kualitas tingkat industri adalah kekuatan dan kejelasan jaminan tersebut, bukan jumlah kontrol atau adapter yang diekspos sekaligus.

## Audit dan desain deployment multiproyek {#multi-project-deployment-audit-and-design}

Control plane menggunakan registrasi proyek untuk kepemilikan, stack untuk lingkungan yang dituju, digest manifes untuk artefak, serta identitas node dan epoch pemilik untuk eksekusi. Operator manusia dan agen menggunakan metode Netron terautentikasi yang sama. Satu target dapat menghosting beberapa proyek. Infrastruktur bersama memerlukan pemilik dan konsumen yang eksplisit.

| Batas | Perilaku yang diimplementasikan | Implikasi operasional |
| --- | --- | --- |
| Sumber dan build | Build yang dikirimkan menyematkan revisi proyek dan SDK. Controller menjadwalkan proyek yang berbeda dalam slot terbatas. Setiap pekerjaan memiliki log, pembatalan, dan direktori build-nya sendiri. | Tim lain dapat mengirimkan build saat suatu build sedang berjalan. Pengiriman duplikat untuk proyek yang sama mengidentifikasi pekerjaan yang sudah ada. |
| Kapasitas builder | Pekerjaan menunggu dalam urutan FIFO pada controller dengan slot penuh. Catatan pekerjaan bertahan melewati penggantian controller. | CLI dan Console mengekspos hasil berstatus queued, running, stopped, failed, interrupted, dan completed. Tanda terima penyelesaian yang hilang memerlukan inspeksi. |
| Transpor artefak | Build controller dapat menerbitkan artefak yang telah diperiksa ke penyimpanan kompatibel S3 yang dikonfigurasi dan mencatat digest indeks. Operasi pull memverifikasi berkas terhadap indeks dan menerima manifes sebelum mengekspos rilis di katalog penerima. | Builder dan controller deployment harus memiliki akses ke penyimpanan yang sama. Endpoint MinIO loopback di setiap host dapat merujuk ke bucket yang berbeda. |
| Penerimaan target | Pemeriksaan rilis dan start stack berbagi pemeriksaan sumber, gerbang, runtime, dan penempatan. Aplikasi yang dibekukan menyertakan SDK-nya sendiri. | Lingkungan uji dan produksi dapat memiliki penempatan yang berbeda. Diagnosis byte rilis yang hilang, input sumber yang berbeda, dan runtime yang tidak kompatibel sebelum mengubah proses. |
| Kepemilikan mutasi | Controller memperoleh lease deployment yang dapat diperbarui untuk node yang terdampak. Perintah jarak jauh yang ambigu mempertahankan pagar eksekusinya (execution fence) meskipun koneksi terputus. | Node yang berbeda menerima penulis independen. Mutasi native pada host bersama saat ini diserialkan. Deployment imutabel dapat menunggu pemegang lease yang teridentifikasi sambil melepaskan semua lease target lainnya. Timeout memerlukan observasi terhadap operasi sebelumnya. |
| Data dan rollback | Checksum migrasi, riwayat deployment, bukti peluncuran runtime, dan kesiapan aplikasi merupakan observasi terpisah. | Terapkan ulang artefak terverifikasi sebelumnya hanya setelah memeriksa kompatibilitas datanya. Migrasi aditif dapat bertahan melewati rollback. Proses warisan tanpa atestasi ditampilkan sebagai tidak dilaporkan. |
| Supervisi | Pemilik residen menjaga proses aplikasi tetap hidup melalui serah terima backend yang kompatibel. Penggantian pemilik memiliki siklus hidup dan pemeriksaan kapabilitasnya sendiri. | Tim aplikasi dapat melakukan deployment ke node yang kompatibel sementara tim lain menguji kelayakan pembaruan platform. Penggantian pemilik bersama memerlukan jendela pemeliharaan tersendiri yang telah ditinjau. |

### Isolasi pada host bersama {#isolation-on-a-shared-host}

Node penerima menyimpan deklarasi infrastruktur, status yang diamati, dan kredensial layanan untuk setiap proyek dan stack. Controller saat ini hanya meminta kredensial basis data, cache, dan penyimpanan yang dideklarasikan untuk deployment tersebut. Permintaan kredensial tanpa cakupan akan ditolak pada node yang menghosting beberapa alokasi. Nama kontainer, port terpublikasi yang tumpang tindih, dan sumber mount bersama dengan pengguna yang memiliki izin tulis berkonflik dengan alokasi terdaftar lainnya. Mount baca-saja bersama tetap dapat digunakan. Instans infrastruktur bercakupan tunggal yang terverifikasi dan diwariskan saat serah terima dapat terus melayani stack aslinya.

Slot build mengisolasi penjadwalan, pembatalan, dan direktori build. Kode proyek terdaftar tetap dieksekusi dengan akun OS builder. Gunakan builder dan sumber daya uji terpisah untuk proyek yang tidak saling memercayai. Peran operator controller saat ini mencakup proyek-proyek terdaftar. Penyediaan node dan infrastruktur yang dapat ditulis masih menggunakan lease tingkat host. Pemulihan aplikasi yang dipertahankan dalam kluster terdaftar memiliki operasi bertanda tangan terpisah. Adapter deployment-nya memerlukan pemagaran penerima (recipient fencing) sebelum dapat menerima rilis jarak jauh baru.

### Persyaratan untuk operasi independen pada host bersama {#requirements-for-independent-operations-on-a-shared-host}

Lease tulis native eksklusif saat ini juga melindungi operasi global host seperti penyediaan layanan eksekusi atau pengubahan ingress. Memperpendeknya secara aman mengharuskan penerima membuktikan himpunan tulis (write set) setiap mutasi. Slot aplikasi dan kredensial dimiliki oleh proyek dan stack. Port terpublikasi dimiliki oleh alamat ikatan (bound address) dan protokol. Migrasi basis data dimiliki oleh basis data fisik dan namespace migrasi. Layanan sistem atau volume bersama memiliki satu pemilik yang dideklarasikan. Beberapa controller harus memperoleh sumber daya tersebut dalam urutan deterministik dan memvalidasi ulang kepemilikan di sisi penerima sebelum menerapkan mutasi.

Operasi deployment harus mempertahankan prinsipal pemrakarsa terautentikasi, proyek dan stack, manifes imutabel serta pilihan sebelumnya, epoch pemilik yang diamati, himpunan sumber daya, dan tanda terima per fase. Pemulihan pertama-tama mengamati setiap efek yang telah selesai. Worker dapat mencoba ulang pembacaan atau unggahan beralamat konten (content-addressed). Mengulang migrasi yang belum pasti, penghentian proses, atau pengalihan lalu lintas memerlukan rekonsiliasi dengan layanan pemiliknya. Klien dapat terhubung kembali dengan aman ke ID operasi yang sama.

Build saat ini berjalan pada controller atau pada builder CI native yang dikonfigurasi secara eksplisit. Merutekan build secara otomatis ke worker Linux terdaftar memerlukan lingkungan build yang dideklarasikan, kebijakan kepercayaan, batas sumber daya, dan revisi sumber yang portabel. Mesin pengembangan mungkin menjadi satu-satunya sumber commit privat. Worker harus memverifikasi revisi Git dan kunci registri yang diberikan sebelum mengeksekusi kode proyek di lingkungan build-nya. Kredensial aplikasi yang aktif harus tetap berada di luar lingkungan tersebut.

### Skenario penerimaan {#acceptance-scenarios}

* Kirimkan dua proyek, batalkan pekerjaan ketiga yang berada dalam antrean, lalu amati progres dan status keluar yang independen di CLI dan Console.
* Ganti controller setelah manifes akhir ditulis dan sebelum hasil pekerjaan dikirimkan. Pulihkan hasil dari manifes. Jika manifes tidak ada, tampilkan status terputus.
* Coba penulisan kedua ke target yang sedang ditempati. Laporkan pemegang dan cakupannya tanpa mengeluarkan mutasi lain. Deployment ke target yang terpisah tetap dapat dilanjutkan.
* Putuskan tautan RPC setelah permintaan yang mengubah status dan sebelum responsnya diterima. Pertahankan pagar (fence), hubungkan kembali, dan periksa efek yang tercatat sebelum melanjutkan.
* Uji transisi maju dan mundur pada eksekutabel Node dan ABI yang sebenarnya. Verifikasi artefak yang diterima, kesiapan aplikasi, buku besar migrasi basis data, dan lalu lintas yang dipulihkan secara independen.

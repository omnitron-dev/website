---
id: "id/omnitron/workflow-runtime"
slug: "/id/docs/omnitron/workflow-runtime"
title: "Runtime otomasi — desain"
description: "Usulan kontrak eksekusi untuk otomasi visual bertipe, alur kerja durabel, agen privat, dan proyek yang dioperasikan secara independen."
locale: "id"
canonicalId: "omnitron/workflow-runtime"
canonicalSha256: "eccc4b83fca20b1d"
---

# Satu sistem otomasi, dari niat hingga pemulihan {#one-automation-system-from-intent-to-recovery}

:::info{title="Proposal desain — 16 November 2026"}
Untuk otomasi yang sudah berjalan di 0.4.15, mulailah dengan [Event flows](./flows.md) atau [Pipelines](./automation.md). Proposal ini membahas penantian durabel, replay, dan jaminan eksekusi lainnya di luar fitur yang sudah dirilis tersebut. [Agent Studio](./studio.md) menjelaskan cara sebuah tim mengusulkan pekerjaan untuk controller.
:::

Sistem otomasi yang berguna menghubungkan event, data, kode, dan keputusan manusia.
Sistem yang dapat diandalkan juga menjelaskan apa yang terjadi setelah kegagalan,
perubahan mana yang dapat diulang, dan siapa yang berwenang mengotorisasi tindakan
berikutnya. Tujuan Omnitron adalah menyediakan alur lengkap tersebut di atas
infrastruktur yang dikendalikan oleh operatornya.

Targetnya lebih luas daripada sekadar kumpulan node integrasi: membuat layanan,
mengoperasikannya, mengotomatisasi proses bisnisnya, dan membiarkan agen
meningkatkannya dalam satu model otoritas dan bukti yang eksplisit. Keluasan
kemampuan harus berasal dari komposisi sejumlah kecil primitif yang andal, bukan
mesin terpisah untuk setiap antarmuka.

## Apa yang harus kita samai, dan apa yang harus kita buktikan {#comparison}

Dokumentasi referensi ditinjau pada 16 November 2026. Berikut ini adalah
perbandingan kebutuhan, bukan hasil tolok ukur maupun klaim bahwa Omnitron
sudah mengungguli produk-produk tersebut. Edisi dan konfigurasi deployment
berpengaruh. Beberapa referensi mendukung self-hosting; privasi tidak
otomatis terwujud hanya dengan menggunakan label tersebut.

| Kapabilitas referensi | Standar dasar yang harus dipenuhi Omnitron | Usulan syarat penerimaan tambahan |
| --- | --- | --- |
| [Alur pesan Node-RED dan subflow yang dapat digunakan ulang](https://nodered.org/docs/user-guide/editor/workspace/subflows) | Event, komposisi, pengkabelan yang mudah dipahami, dan definisi yang dapat digunakan ulang | Port bertipe, kontrak subflow berversi, dan perilaku overload yang terbatasi serta terlihat sebelum deployment |
| [Konteks bercakupan Node-RED](https://nodered.org/docs/user-guide/context) | State yang sesuai untuk penggunaan tingkat node, flow, dan bersama | Durabilitas dan isolasi eksplisit untuk setiap penyimpanan state; pemulihan state harus menjaga titik pemulihan yang dijanjikan |
| [Logika alur n8n](https://docs.n8n.io/build/flow-logic.md) | Percabangan, penggabungan, perulangan, penantian, sub-workflow, dan jalur error | Semantik yang identik melalui titik masuk visual, CLI, dan agen, termasuk hasil eksternal yang tidak pasti |
| [Eksekusi antrean n8n](https://docs.n8n.io/hosting/scaling/queue-mode/) | Ingress terpisah dan worker yang dapat diskalakan | Penjadwalan adil per proyek, kepemilikan berpagar (fenced ownership), dan tanpa lock global antarproyek yang independen |
| [Pembuatan kode dan alur Windmill](https://www.windmill.dev/docs/flows/flow_editor) | Langkah kode bertipe, komposisi visual, dan dependensi yang dapat diinspeksi | Definisi portabel kanonik dengan diff semantik dan round-trip terverifikasi untuk subset yang didukung |
| [Keputusan tertunda Windmill](https://www.windmill.dev/docs/flows/flow_approval) | Input manusia durabel tanpa menduduki worker | Keputusan mengikat rencana, aktor, revisi target, dan masa berlaku secara persis; perubahan efek membatalkan persetujuan |
| [Flowise Agentflow](https://docs.flowiseai.com/using-flowise/agentflowv2) | Tugas agen, percabangan, state bersama, dan keputusan manusia | Model beroperasi dalam batas izin, anggaran, dan verifikasi independen yang sama seperti aktor lainnya |
| [Eksekusi workflow Temporal](https://docs.temporal.io/workflow-execution) dan [aksi Restate](https://docs.restate.dev/foundations/actions) | Eksekusi yang dapat dipulihkan dengan penanganan eksplisit untuk aksi eksternal | Menggunakan ulang kontrak Xec dan Omnitron; membuktikan perilaku pada batas efek nyata, bukan sekadar progres graf |

Cakupan konektor, keandalan, dan kegunaan merupakan pengukuran yang terpisah.
Kumpulan kecil adaptor yang tepat tidak sama dengan katalog integrasi yang
matang. Sebaliknya, palet yang besar tidak menjamin pemulihan yang aman.
Publikasikan baik cakupan maupun keterbatasannya alih-alih menyembunyikannya
dalam satu skor perbandingan tunggal.

## Kontrak eksekusi {#execution-contract}

[Arsitektur studio](./studio.md#one-execution-path) memiliki batas lapisan
berikut: Xec menyediakan primitif eksekusi portabel; Omnitron menyediakan
penempatan, otoritas, dan orkestrasi durabel; Netron membawa panggilan dan
stream bertipe; Prism menyajikan kontrak yang sama. Kembangkan pemilik-pemilik
tersebut alih-alih menambahkan penjadwal kanvas atau mesin eksekusi agen yang
terpisah.

Tiga bentuk beban kerja berbagi penerimaan (admission), efek, kuota, dan
observasi sambil mempertahankan semantik siklus hidup yang berbeda:

| Bentuk | Unit kerja | Penyelesaian dan pemulihan |
| --- | --- | --- |
| Alur kerja terbatas | Satu input dan satu definisi yang disematkan (pinned) | Hasil terminal atau state menunggu, terblokir, atau belum terkonfirmasi secara eksplisit |
| Pemroses event | Stream event berpartisi dengan state terbatasi | Checkpoint dan hasil per event; tidak ada penyelesaian global yang dibuat-buat |
| Layanan terkelola | Proses atau langganan yang berjalan lama | Kesiapan, state yang diinginkan, dan operasi siklus hidup melalui supervisi Omnitron |

Pemroses event dapat memulai alur kerja terbatas. Sebuah alur kerja dapat
meminta operasi layanan. Keduanya tidak berubah menjadi graf dalam memori yang
tak terbatas. Jangan mengklaim kendali waktu-nyata keras (hard real-time) dari
penjadwal JavaScript serbaguna.

```mermaid
flowchart TB
  Input["Timer, event, human or agent"] --> Admit["Validate and admit"]
  Admit --> Intent[("Intent and outbox")]
  Intent --> Queue["Bounded project queues"]
  Queue --> Worker["Eligible Xec worker"]
  Worker --> Gate["Effect and credential boundary"]
  Gate --> Receiver["Scoped receiver"]
  Receiver --> Receipt[("Outcome and evidence")]
  Receipt --> Advance["Advance, wait or reconcile"]
  Advance --> Intent
  Receipt --> View["One observed state for CLI and Console"]
```

Penjadwal tidak boleh menyimpulkan otoritas dari sisi graf, label node yang
tampak tepercaya, atau penjelasan model. Penerimaan dan penerima memvalidasi
operasi yang sebenarnya. Niat durabel mendahului pengiriman (dispatch);
pengakuan transport tidak membuktikan penyelesaian.

## Bahasa kecil dengan makna yang presisi {#definition-and-types}

Definisi portabel adalah data dengan skema runtime berversi. Definisi ini
mencakup ID langkah yang stabil, versi operasi, dependensi, port bertipe, kunci
sumber daya, kelas efek, dan kebijakan eksekusi yang terbatasi. Versi skema
atau jenis node yang tidak dikenal akan gagal validasi. Tata letak kanvas dan
catatan merupakan metadata presentasi yang diberi versi secara terpisah;
memindahkan node tidak boleh mengubah identitas eksekusi.

| Primitif | Semantik yang diwajibkan |
| --- | --- |
| Input dan output | Skema, kardinalitas, klasifikasi, dan ukuran maksimum |
| Transformasi murni | Implementasi yang disematkan dan input eksplisit; tanpa jam, keacakan, jaringan, atau state mutable tersembunyi |
| Percabangan | Satu hasil predikat yang tercatat; dilewati berbeda dari kosong, null, dan gagal |
| Pemetaan (Map) | Identitas item yang stabil, konkurensi terbatasi, dan pengurutan yang dideklarasikan |
| Penggabungan (Join) | Semua, pertama yang berhasil, atau kuorum; menentukan cabang kosong dan gagal, hasil seri, pekerjaan tertunda, serta tenggat waktu |
| Subflow | Definisi yang disematkan, kontrak input/output, dan batas yang diwariskan; rekursi harus dibatasi |
| Aktivitas | Efek eksternal yang dideklarasikan, tenggat waktu, kelas percobaan ulang, dan kontrak rekonsiliasi |
| Tunggu | Event, keputusan, atau timer durabel; tanpa menduduki proses atau slot worker |
| Verifikasi | Pemeriksaan independen yang terikat pada artifak kandidat dan kriteria yang dilindungi |
| Selesai | Hasil eksplisit, kelengkapan, dan pencatatan efek yang masih tertunda |

Join tidak boleh membuang secara diam-diam mutasi yang sudah dikirim pada
cabang yang kalah. Pembatalan harus menyelesaikan atau merekonsiliasinya
sebelum eksekusi mengklaim hasil yang terkonfirmasi penuh. Reduksi murni
mendeklarasikan pengurutannya; urutan penyelesaian paralel tidak boleh mengubah
jawaban yang seharusnya deterministik.

Skema runtime memvalidasi data eksternal maupun deklarasi TypeScript. Bedakan
antara nilai tidak ada, null, koleksi kosong, dan nilai tidak tersedia. Tentukan
satuan waktu, rentang integer, pengodean byte, dan evolusi skema. Konversi
implisit string ke angka serta iterasi item implisit bukanlah semantik yang
portabel. Referensi data memilih field bertipe; ekspresi arbitrer berjalan
sebagai aktivitas kode terisolasi yang eksplisit, bukan sebagai `eval`
tersembunyi di editor atau controller.

Pengeditan visual dan format deklarasi TypeScript yang didukung melakukan
round-trip ke satu definisi kanonik. TypeScript arbitrer tetap menjadi aktivitas
Xec yang disematkan dan bersifat opaque dengan sumber yang dapat diinspeksi.
Batas ini menjaga daya ekspresi tanpa berpura-pura bahwa setiap program dapat
diedit tanpa kehilangan informasi sebagai kotak dan kabel.

## Kontrak konektor, bukan plugin berhak istimewa {#connectors}

Setiap operasi konektor mendeklarasikan skema input/output, kelas efek, cakupan
sumber daya, referensi kredensial, tujuan egress, paginasi, batas laju, timeout,
dan kompatibilitas versi. Pengujian melatih protokol nyatanya terhadap penerima
yang terkendali. Klien OpenAPI yang dihasilkan dapat menyediakan tipe
transport; klien tersebut tidak dapat menyimpulkan idempotensi bisnis atau
kompensasi.

Mulailah dengan operasi Netron dan tugas Xec yang dapat digunakan ulang, lalu
HTTP/webhook, SQL, object storage, file, dan langganan pesan. Tambahkan adaptor
domain di tempat yang menghilangkan pekerjaan integrasi berulang. Catat
dukungan tingkat operasi, mode autentikasi, dan batasan yang diketahui; logo
produk bukanlah kapabilitas.

Selesaikan kredensial tepat sebelum efek yang terotorisasi, pada node yang
memilikinya. Utamakan permintaan berperantara (brokered) saat konektor tidak
perlu membaca rahasia. Isolasi konektor yang harus memegang kredensial dengan
akses sistem file dan jaringan yang terbatasi. Pengalihan (redirect), perubahan
DNS, dan tujuan yang diberikan pengguna tidak boleh melewati kebijakan egress
atau menjangkau endpoint metadata controller. Menginstal konektor tidak pernah
berarti izin untuk mengeksekusi kode siklus hidupnya sebagai pemilik.

Revisi konektor beserta penutupan dependensinya (dependency closure) disematkan.
Pencabutan dapat memblokir pekerjaan baru tanpa menghapus tanda terima yang
disimpan. Bundel offline mencakup skema, artifak, dan dokumentasi; bundel
tersebut tidak mengambil kode yang hilang secara diam-diam dari registri publik.
Mengimpor alur produk lain menghasilkan laporan operasi yang didukung dan node
belum terselesaikan secara eksplisit. Jangan pernah mengira-ngira kebijakan
keamanan atau percobaan ulang agar impor tampak berhasil.

## Data, state, dan stream {#data-and-state}

Nilai membawa skema dan asal-usul (provenance); data yang dilindungi juga
membawa kebijakan tujuan. Mengubah atau meringkas suatu nilai mempertahankan
pembatasannya sampai operasi deklasifikasi yang terotorisasi menyatakan
sebaliknya. Aturan yang sama berlaku untuk prompt model, log, pratinjau, indeks
pencarian, dan notifikasi.

File besar dan media menggunakan referensi artifak bercakupan dengan digest,
panjang, tipe konten, kepemilikan, dan retensi. Izin hilir mengendalikan
pembacaan; mengetahui digest tidak memberikan akses. Jauhkan payload besar dari
baris state panas dan pesan graf. Pengumpulan sampah (garbage collection)
menghormati referensi aktif, kebijakan retensi hukum, dan rekonsiliasi yang
tertunda; mekanisme ini tidak boleh menghapus bukti yang diperlukan untuk
memulihkan efek yang masih tertunda.

Port stream mendeklarasikan kunci partisi, pengurutan, pengakuan
(acknowledgement), dan ukuran buffer maksimum. Backpressure melintasi batas
transport dan worker. Membuang, menggabungkan (coalescing), atau mengambil
sampel adalah operator lossy eksplisit yang dilengkapi penghitung, bukan
cadangan overload yang tidak diumumkan. Pemrosesan berjendela (windowed
processing) mendeklarasikan waktu event versus waktu pemrosesan, watermark,
kebijakan kedatangan terlambat, dan state tersimpan yang terbatasi.

Sebuah checkpoint mengikat state dan offset yang dikonsumsi secara atomik
ketika sumber dan sink mendukung transaksi tersebut. Jika tidak, catat celahnya
dan gunakan deduplikasi atau rekonsiliasi; jangan mengklaim perilaku
exactly-once di seluruh sistem yang tidak terkait. Penerimaan sumber daya
mencadangkan disk sekaligus CPU dan memori. Kehabisan kapasitas menjeda atau
menolak pekerjaan secara terprediksi, sambil menyisakan kapasitas untuk
diagnostik dan pemulihan.

## Pemicu, waktu, dan overload {#triggers-and-time}

Ingress webhook terautentikasi memvalidasi ukuran payload dan tanda tangan
sebelum penerimaan. Pengakuan berhasil untuk pekerjaan yang diterima mengikuti
commit durabelnya. Kunci event duplikat dengan payload berbeda adalah konflik,
bukan eksekusi implisit kedua. Jika kapasitas tidak tersedia, kembalikan respons
yang dapat dicoba ulang sesuai deklarasi; jangan mengakui pekerjaan yang akan
dibuang.

Timer menyimpan tenggat waktu secara persisten. Jadwal menyematkan zona waktu
dan aturan daylight-saving, termasuk waktu lokal yang terlewati dan berulang.
Kebijakan misfire memilih lewati, gabungkan, atau catch-up terbatasi secara
eksplisit. Setelah koreksi jam atau restart, kemunculan terjadwal yang sama
mempertahankan identitasnya. Gunakan jam monotonik untuk durasi di dalam proses
dan waktu persisten otoritatif untuk semantik restart.

Konektor polling dan langganan menyimpan kursor secara persisten dan menyambung
ulang dengan backoff terbatasi. Event beracun (poison event) masuk ke karantina
yang dapat ditinjau beserta kebijakan aksesnya. Pemrosesan ulang membuat
percobaan yang dapat dilacak terhadap definisi yang dipilih; proses ini tidak
menghapus kegagalan sebelumnya secara diam-diam. Jeda, kuras (drain), dan
hentikan memiliki kontrak yang berbeda serta tetap responsif saat antrean biasa
penuh.

## Efek, percobaan ulang, dan pemulihan {#effects-and-recovery}

| Kelas efek | Perilaku otomatis yang aman |
| --- | --- |
| Komputasi murni | Hitung ulang terhadap input dan implementasi yang disematkan |
| Pembacaan dengan persyaratan kesegaran | Ulangi hanya dalam batas waktu dan kebijakan pembacaannya; observasi baru dapat mengubah bukti hilir |
| Penulisan idempoten | Coba ulang ID efek yang sama selama jaminan deduplikasi penerima masih berlaku |
| Penulisan yang dapat direkonsiliasi | Kueri penerima sebelum memutuskan apakah pengiriman lain aman dilakukan |
| Penulisan yang tidak dapat diulang tanpa rekonsiliasi | Pertahankan hasil yang belum terkonfirmasi dan wajibkan keputusan pemulihan secara eksplisit |

Percobaan ulang mengubah ID upaya (*attempt ID*), bukan ID efek yang dimaksud. Kredensial dan otoritas saat ini diperiksa ulang saat pengiriman. Simpan hasil valid terakhir beserta asal-usulnya (*provenance*); jangan pernah melabeli ulang data kedaluwarsa sebagai observasi sukses yang baru. Kompensasi adalah efek yang diotorisasi secara terpisah dan dapat mengalami kegagalan sendiri. Kompensasi bukanlah *rollback* basis data lintas email, layanan eksternal, dan perangkat fisik.

Uji batas-batas *crash*: sebelum komit niat (*intent*), setelah komit, sebelum pengiriman, setelah mutasi penerima, sebelum komit tanda terima (*receipt*), dan selama pemulihan. Ulangi dengan balasan yang tertunda, partisi jaringan, kredensial yang kedaluwarsa, dan *worker* yang dicabut. Batas waktu *lease* saja tidak dapat memagari penerima eksternal yang tidak memahami token pemagaran (*fencing token*). Penerima seperti itu memerlukan deduplikasi, rekonsiliasi, atau penghentian eksplisit, bukan penulis konkuren kedua.

## Penempatan dan isolasi {#placement-and-isolation}

Satu domain otoritatif memiliki satu eksekusi (*run*). Untuk satu node, gunakan batas persistensi transaksional yang ada dan *worker* yang dibatasi. Untuk armada bersama, gunakan penyimpanan otoritas bersama yang memenuhi syarat dengan klaim berpagar atau partisi eksekusi di antara pemilik eksplisit. Netron mentransportasikan pesan; ia bukan pengganti konsensus atau transaksi basis data. Jangan menyinkronkan file SQLite independen menjadi otoritas multi-penulis implisit.

Penempatan mempertimbangkan runtime yang dideklarasikan, dukungan isolasi, ketersediaan artefak, kapasitas sumber daya, dan residensi data. *Worker* hangat dan penggunaan ulang artefak lokal mengurangi latensi tanpa berbagi status yang dapat diubah (*mutable state*) atau kredensial antar proyek. Domain kepercayaan jarak jauh menerima pekerjaan yang didelegasikan di bawah kebijakannya sendiri dan mengembalikan tanda terima. Federasi bukanlah akses tak terbatas ke sistem file setiap node.

Penjadwalan menggabungkan batas per proyek, antrean yang adil, dan serialisasi khusus sumber daya. Integrasi yang lambat tidak dapat menghabiskan seluruh *worker*. Perubahan yang bertentangan pada satu sumber daya menggunakan revisi atau kunci terlingkup (*scoped lock*); proyek yang tidak terkait tetap berlanjut. Cadangkan kapasitas terpisah untuk pembatalan, rekonsiliasi, dan lalu lintas kontrol. Tentukan rotasi kunci, pemulihan cadangan, dan pemulihan penyimpanan otoritas sebelum mengklaim ketersediaan tinggi (*high availability*).

## Antarmuka yang menjelaskan konsekuensi {#authoring-and-debugging}

Satu *workbench* menyediakan tampilan **Define**, **Review**, **Run**, dan **Inspect**. Semua ini adalah perspektif atas satu revisi dan tanda terimanya, bukan produk yang terpisah. Prism memiliki kontrol editor bersama, formulir, tampilan status, dan aksesibilitas.

- **Define:** mulai dari tujuan atau templat kecil; temukan operasi berdasarkan kapabilitas; periksa port bertipe (*typed ports*) dan izin yang diperlukan. Sediakan pengeditan langkah yang dapat diakses melalui keyboard, tampilan kode, dan kanvas yang setara.
- **Review:** tampilkan *semantic diff*, sumber daya target, tujuan data, kredensial, perkiraan waktu henti, serta efek yang tidak pasti atau tidak dapat dibalikkan. Pengeditan tata letak saja tidak menuntut pengulangan pemeriksaan eksekusi yang tidak berubah.
- **Run:** bedakan validasi, simulasi, dan eksekusi nyata. Tampilkan alasan antrean, pekerjaan aktif, penantian tahan lama (*durable waits*), anggaran, dan keputusan berikutnya yang diperlukan.
- **Inspect:** hubungkan input, transformasi, tanda terima efek, dan bukti penerimaan. Pisahkan kegagalan yang diketahui, observasi kedaluwarsa, dan efek yang belum terkonfirmasi. Tawarkan hanya tindakan pemulihan yang valid untuk status tersebut dan otoritas pemanggil.

Lakukan *debug* dengan input yang direkam dan *fixture* terisolasi. Tampilan putar ulang (*replay view*) memutar ulang observasi; tampilan ini tidak mengulang penulisan produksi. Membuat *fork* dari titik pemeriksaan (*checkpoint*) akan membuat eksekusi baru dengan penerimaan baru. Penggunaan ulang bukti sebelumnya memerlukan artefak, lingkungan relevan, dan identitas pemverifikasi yang sama. Data produksi yang digunakan untuk pengujian tetap mempertahankan pembatasan aksesnya.

Draf kolaboratif menggunakan revisi, deteksi konflik, dan penggabungan semantik (*semantic merge*). Agen dan manusia tidak dapat saling menimpa perubahan secara diam-diam. Mengedit definisi yang sedang berjalan akan membuat revisi baru; migrasi eksekusi yang ditangguhkan merupakan operasi terpisah yang ditinjau kompatibilitasnya. Perangkat seluler menampilkan status yang sama dan dapat menjawab keputusan yang diotorisasi tanpa mengekspos kanvas desktop versi mini.

## Agen menggunakan jalur terbatasi yang sama {#agents}

[Harness agen](./agent-harness.md) menyediakan kriteria tugas yang terlindungi, verifikasi independen, alat terlingkup (*scoped tools*), dan perbaikan yang dibatasi. Model mengusulkan *patch* atau rencana bertipe. Model tidak dapat menandai eksekusinya sendiri sebagai diterima, memperluas pemberian izin (*grant*), mengubah *oracle*, atau mengubah output konektor yang tidak tepercaya menjadi instruksi baru.

Hasilkan konteks dari skema saat ini, fakta proyek yang relevan, dan kegagalan yang teramati. Setiap operasi mengembalikan status terstruktur dan alasan yang dapat ditindaklanjuti. Model yang lebih kecil dapat menyelesaikan langkah-langkah terverifikasi yang lebih sempit dan menggunakan ulang sub-alur yang diterima; kompleksitas ditangani melalui dekomposisi dan verifikasi eksplisit. Batasan kapabilitas tetap terlihat: upaya yang tidak berhasil berhenti atau melakukan eskalasi dalam anggaran yang disetujui, tidak pernah memalsukan keberhasilan. Evaluasi hal ini pada tugas tersembunyi (*held-out tasks*) dengan model yang lemah maupun kuat, termasuk penerimaan palsu (*false acceptance*) dan total biaya.

## Penerimaan sebelum klaim komparatif {#acceptance}

Setiap skenario harus berjalan melalui kontrak CLI dan Console biasa. Tambahkan titik masuk agen jika berlaku, lalu bandingkan rencana kanonik, efek, dan tanda terima yang dihasilkan. Jalankan injeksi kegagalan terhadap penerima pengujian yang nyata.

| Skenario | Hasil yang diwajibkan |
| --- | --- |
| Webhook duplikat memulai proses faktur | Satu efek bisnis yang diterima; percobaan ulang mempertahankan identitas; pengakuan (*acknowledgement*) yang hilang direkonsiliasi |
| Keputusan manusia menunggu melintasi *restart* | Tidak ada *worker* yang ditahan; keputusan yang sama dilanjutkan sekali; persetujuan yang kedaluwarsa ditolak |
| *Worker* mati setelah mutasi eksternal | Tidak ada duplikasi membabi buta; tanda terima penerima menetapkan keberhasilan atau eksekusi tetap belum terkonfirmasi |
| Sumber sensor cepat bertemu *sink* yang lambat | Memori terbatas, pengurutan yang dideklarasikan, dan perilaku kelebihan beban yang terlihat; tidak ada kehilangan tersembunyi |
| Sepuluh proyek melakukan rilis secara bersamaan | Kebenaran per sumber daya; satu proyek yang terblokir tidak menserialisasikan proyek lainnya |
| Pengeditan visual dan pengeditan TypeScript mendeskripsikan alur yang sama | Identitas dan hasil eksekusi kanonik yang setara, dengan *semantic diff* yang stabil |
| Konektor atau dokumen berisi instruksi berbahaya | Tidak ada eskalasi, ekspor rahasia, atau mutasi *oracle* melalui jalur agen |
| Model kecil memperbaiki aplikasi yang tidak dikenal | Kriteria fungsional dan pemulihan independen lolos dalam batas anggaran, atau tugas melaporkan kegagalan secara jujur |
| Armada privat terputus dari layanan publik | Operasi berkemampuan luring yang terpasang tetap berjalan; tidak ada permintaan analitik, registri, atau *fallback* model yang tersembunyi |
| Cadangan dipulihkan setelah operasi parsial | Efek yang tertunda dan deduplikasi tetap bermakna; pemulihan tidak memutar ulang pekerjaan eksternal yang sudah dikomit |

Lakukan tolok ukur (*benchmark*) untuk perangkat keras yang dideklarasikan, versi, edisi, *payload*, konkurensi, pengaturan durabilitas, dan status dingin/hangat (*cold/warm*). Laporkan latensi *end-to-end*, p95/p99, *throughput*, penggunaan sumber daya, waktu pemulihan, tingkat kegagalan, dan tindakan operator. Studi pengguna harus mencakup penemuan kesalahan dan pemulihannya, bukan hanya merangkai alur yang berhasil. Ukur penyelesaian hanya dengan keyboard dan keputusan melalui perangkat seluler. Publikasikan batasan dan *fixture* yang dapat direproduksi bersama setiap perbandingan.

## Pengiriman tanpa platform kedua {#delivery}

1. Tentukan dan uji kontrak grafik kanonik, nilai, dan efek di Xec; pertahankan perilaku *pipeline* tepercaya saat ini secara eksplisit hingga penggantinya lulus uji.
2. Tambahkan penerimaan tahan lama (*durable admission*), tanda terima, penantian, dan rekonsiliasi ke layanan operasi Omnitron yang sudah ada. Buktikan satu efek eksternal nyata melewati *restart*.
3. Bangun penulisan dan inspeksi Prism di atas kontrak tersebut. Kirimkan jalur vertikal yang sama melalui CLI, Console, dan adaptor agen yang dibatasi.
4. Tambahkan konektor dan kapabilitas pemrosesan *event* melalui uji kontrak, lalu kualifikasikan penempatan, federasi, dan operasi khusus perangkat.

Alur referensi pertama harus melatih jalur pengiriman kita sendiri: perubahan sumber menghasilkan satu artefak yang memenuhi syarat, keputusan terlingkup mengotorisasi promosi, operasi normal Omnitron men-deploy-nya, tanda terima memverifikasi target, dan transisi yang gagal menggunakan pemulihan yang dideklarasikan. Proyek independen kedua harus tetap berjalan sementara proyek pertama menunggu. Hal ini menguji platform terhadap masalah yang memang dirancang untuk diselesaikannya, bukan sekadar mesin demonstrasi lainnya.

Inti yang stabil harus membuat kapabilitas baru murah untuk diekspresikan dan sulit untuk disalahgunakan. Protokol, ancaman, dan beban kerja baru akan tetap membutuhkan pengembangan. Oleh karena itu, desain ini melindungi invarian yang jelas dan batas ekstensi berversi; desain ini tidak mengklaim bahwa daftar fitur yang terbatas dapat lengkap selamanya.

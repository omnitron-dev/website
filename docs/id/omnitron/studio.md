---
id: "id/omnitron/studio"
slug: "/id/docs/omnitron/studio"
title: "Agent Studio dan otomasi"
description: "Buat tim dengan model utama, hubungkan adaptor lokal, bagikan pekerjaan, dan tinjau proposal otomasi langsung di editor alur."
locale: "id"
canonicalId: "omnitron/studio"
canonicalSha256: "b7313d14fbd492fa"
---

# Agent Studio dan otomasi {#agent-studio-and-automation}

:::info{title="Ketersediaan"}
Omnitron 0.4.15 mencakup ruang tim, konektor langganan lokal, editor alur visual, dan starter proyek yang dapat Anda tinjau sebelum pembuatan. Delegasi agen lintas pengendali, klien seluler native, dan operasi perangkat merupakan target desain. [Catatan rilis](../community/changelog.md)
:::

Titik masuk `@omnitron-dev/omnitron/studio/mcp` mengekspos `openStudioMcp` untuk endpoint alat lokal dengan cakupan giliran. Konektor menyediakan fungsi pemanggilan dan sinyal pembatalan. Ruang dan giliran yang didelegasikan menentukan permintaan mana yang diotorisasi. [Indeks API](../reference/api-index.mdx)

## Bekerja dengan tim {#team-room}

Buka **Agent Studio → New team** di ruang kerja proyek. Beri nama ruang tersebut. Pilih model utama yang mendukung alat ruang dan tentukan penyedia lain mana yang boleh berpartisipasi. Tetapkan jumlah anggota maksimum, jumlah delegasi, dan tingkat biaya. Anda dapat memeriksa tim yang masih kosong sebelum mengirim pesan pertama.

Hubungkan adaptor yang terpasang dengan `omnitron studio connect <project> --account <id> --provider <name>`. Studio menampilkan perintah untuk akun dan ruang kerja yang dipilih. Jalankan `omnitron studio doctor` pada pengendali untuk memeriksa ketersediaannya. Instalasi Codex dan Claude Code yang telah masuk dan didukung dapat memimpin ruang. Antigravity dapat menyelesaikan tugas menggunakan adaptor headless ketatnya. Pemeriksaan bawaan Kimi melaporkan apakah suatu instalasi tersedia. Menjalankan Kimi di dalam ruang memerlukan konektor yang memenuhi syarat untuk instalasi tersebut.

Untuk menghubungkan layanan inferensi Anda sendiri, jalankan konektor pada pengendali di bawah otoritas administratornya. Konektor memanggil `OmnitronStudio.connectAdapter` dan mengiklankan modelnya untuk satu akun dan proyek Console di bawah nama seperti `example.org/research`. Pilih konektor tersebut sebagai model utama saat menyediakan alat ruang, atau aktifkan di bawah **Team limits → Allowed adapters** sebelum menugaskannya pekerjaan. Tim yang sudah ada mempertahankan penyedia yang telah disetujui saat konektor baru tiba.

| Anda ingin | Di mana melakukannya | Apa yang dapat Anda verifikasi |
| --- | --- | --- |
| Mengirim pertanyaan ke satu anggota | Pilih penerima di **Chat** | Jurnal mencantumkan pengirim, penerima, dan hasil penyedia |
| Membagi pekerjaan di antara dua model | **Members → Add member**, lalu **Tasks**, atau minta model utama untuk mendelegasikan | Penugasan independen, status, dan hasil yang dikembalikan |
| Menyimpan batasan yang disepakati | **Memory → Add note** | Penulis dan revisi, termasuk konflik jika seseorang mengedit catatan terlebih dahulu |
| Mengubah saran menjadi otomasi | **Flows → Open in flow editor** | Ruang kerja asli, grafik yang dapat diedit, contoh peristiwa, dan pengiriman yang diusulkan |

Model utama dapat memeriksa katalog model yang terhubung dan meminta pengendali untuk mendaftarkan spesialis yang memenuhi syarat. Pemilihan model menghormati batas penyedia dan harga ruang. Nama model yang diiklankan konektor saja tidak memberikan informasi mengenai biaya atau keahliannya. Ketika pekerja yang ditugaskan selesai, hasilnya tersedia bagi model utama untuk disintesis dalam percakapan penyedia aslinya.

Rekan satu tim dapat membaca giliran dan catatan yang dibagikan secara eksplisit. Langganan lokal, percakapan penyedia, dan sesi operator tetap bersifat pribadi. Untuk menyerahkan proposal ke administrator lain, pilih **Submit for administrator review** di dalam ruang dan salin tautan tinjauan. Tautan tersebut membuka grafik bersama di ruang kerja proyek. Administrator dapat memeriksa parameter serta contoh efeknya sebelum aktivasi. [Membuat alur ruang disk](./flows.md)

## Mencoba Agent Studio {#try-agent-studio}

1. Buka **Workspace → Agent Studio** sebagai operator atau administrator. Pilih Codex atau Antigravity. Di bawah **Connection details**, salin perintah koneksi dan jalankan pada host daemon sebagai pengguna OS yang memiliki langganan tersebut. Biarkan proses tersebut tetap berjalan.
2. Pilih **Plan a project** di ruang kerja sistem. Jelaskan pekerjaan dan satu hasil yang dapat Anda amati. Misalnya, “Record the result of a local check so I can inspect it tomorrow.” Analis akan menanyakan detail yang masih kurang, seperti apakah pemeriksaan dijalankan sesuai permintaan atau memerlukan layanan residen.
3. Buka **Review project starter** saat rekomendasi sudah siap. Formulir tersebut menampilkan tujuan ruang kerja, dependensi persis, perintah, efek, dan file sumber. Anda dapat mengubah pilihan apa pun. Server menghasilkan tinjauan baru saat rencana berubah.
4. Administrator dapat memilih **Create project** untuk menulis dan mendaftarkan file yang telah ditinjau. README yang dihasilkan memberikan perintah instalasi dan pengoperasian pertama. Formulir yang sama tersedia langsung di **Projects**.

Untuk proyek terdaftar yang sudah ada, pilih ruang kerjanya dan buka percakapan di sana. Konektor menemukan model dari CLI penyedia yang terpasang. Pilih model secara eksplisit, atau berikan kebijakan yang memenuhi syarat untuk perutean otomatis berdasarkan tugas dan anggaran. Setiap giliran yang selesai mencatat jumlah token yang dilaporkan penyedia. Direktori kerja sementara yang bersifat pribadi memisahkan percakapan dari file proyek. **Attach text** menambahkan teks yang dipilih ke prompt yang dapat diedit. Penyedia menerima teks yang dikirimkan melalui akun pelanggan.

[Memilih Xec, Kysera, dan layanan](./projects.md#choose-a-project) menjelaskan secara tepat apa yang dijalankan oleh setiap starter.

## Mengirim alur ke pengendali lain untuk ditinjau {#peer-flow-review}

Omnitron 0.4.15 menyertakan alur kerja ini. Kedua pengendali harus meng-host **Flows**, dan pengendali pengirim harus telah mendaftarkan penerima dan menyetujui kunci host SSH-nya.

Transfer menerima grafik tersimpan hingga 64 KiB yang berisi node **Manual input** dan **Local notification**. Transfer ini membagikan nama alur, node, teks notifikasi, dan koneksi. Pesan Studio, memori, dan kredensial penyedia tetap berada di pengendali asal. Untuk proposal Studio pribadi, gunakan **Submit for administrator review** terlebih dahulu agar administrator lokal dapat membuka revisi yang tersimpan.

1. **Administrator pengirim.** Buka alur yang tersimpan di proyeknya dan pilih **Share with a controller**. Pilih node penerima, tinjau grafik, lalu pilih **Prepare public offer**. Berikan penawaran publik tersebut kepada administrator penerima melalui saluran yang telah Anda tetapkan.
2. **Administrator penerima.** Buka **Flows** di proyek dengan nama yang sama dan pilih stack yang sama jika sumber menggunakannya. Pilih **Receive a flow**, tempelkan penawaran, lalu verifikasi ID transfer, registrasi sumber, dan digest grafik bersama pengirim. Pilih **Issue invitation** dan kembalikan undangan publik tersebut. Undangan berlaku selama sepuluh menit dan dapat ditarik kembali dengan **Revoke invitation** hingga draf tiba.
3. **Administrator pengirim.** Tempelkan undangan, verifikasi registrasi penerima, dan pilih **Send reviewed graph**. Pengirim memverifikasi instalasi penerbit pada koneksi Netron yang terautentikasi sebelum mengirim grafik terenkripsi. Setiap sisi memeriksa registrasi proyeknya masing-masing.
4. **Administrator penerima.** Gunakan penawaran asli dengan **Check incoming transfer**, lalu **Open received draft**. Tujuan mencatat satu draf tidak aktif beserta tanda terimanya secara bersamaan. Pratinjau grafik dan setujui aktivasi secara terpisah di bawah sesi lokal. Setiap pengendali kini dapat mengedit dan mengoperasikan salinannya masing-masing secara independen.

Jika balasan hilang, buka kembali alur tersimpan asli, pilih node yang sama, tempelkan undangan asli, dan pilih **Check receipt**. Setelah diterima, transfer mengembalikan ID draf tujuan pertama dan revisinya di seluruh proses restart, kedaluwarsa undangan, dan pengeditan berikutnya. Jika pengiriman masih belum terkonfirmasi, simpan undangan asli untuk pemeriksaan berikutnya. Undangan yang dicabut atau kedaluwarsa sebelum digunakan memerlukan penawaran baru.

## Alur kerja dan batasannya saat ini {#the-everyday-experience}

| Alur kerja | Tersedia di 0.4.15 | Apa yang masih perlu diimplementasikan |
| --- | --- | --- |
| Memulai proyek | Mendiskusikan persyaratan, memeriksa file dan dependensi starter, serta menyetujui pembuatan di Projects | Pengeditan agen di checkout terisolasi dengan penerimaan independen |
| Mengubah proyek yang ada | Membuka ruang Studio-nya, melampirkan teks yang dipilih, menugaskan peninjau, dan mencatat hasilnya | Menerapkan patch yang diusulkan agen ke working tree |
| Mengotomatiskan operasi | Menggambar grafik, mempratinjau sampel, meninjau revisi, dan mengikuti tanda terima pengiriman | Mengedit dan mengaktifkan grafik pengendali lain dari editor yang sama |
| Mengamati mesh | Memilih node dan mount yang terdaftar, mengamati ruang kosong, dan memeriksa celah setelah terhubung kembali | Memutar ulang sampel yang tidak pernah diterima oleh pengendali pemantau |
| Bekerja dari ponsel | Menggunakan Console responsif untuk mengikuti tugas dan meninjau proposal | Klien seluler native dan operasi perangkat dengan persetujuan |

## Fondasi dan pekerjaan yang tersisa {#implementation-baseline}

Ditinjau terhadap [Omnitron `ea166e5a`](https://github.com/omnitron-dev/omni/commit/ea166e5af56e462941363729ebf381d7412adfa2)
dan [Xec `b2b6aab4`](https://github.com/xec-sh/xec/commit/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78)
pada 16 November 2026. Tabel berikut menjelaskan implementasi historis tersebut. Panduan di atas menjelaskan ruang tim, MCP dengan cakupan giliran, dan kotak masuk alur persisten yang dirilis setelahnya.

| Implementasi yang ada | Penggunaan ulang | Celah sebelum desain ini dapat dirilis |
| --- | --- | --- |
| [Omnitron PipelineService](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/services/pipeline.service.ts) dan Xec Pipeline | Validasi grafik, eksekusi, pembatalan, pemeriksaan revisi, dan catatan eksekusi | Hanya pemicu manual; restart menandai pekerjaan yang belum selesai sebagai terinterupsi; bukan mesin alur kerja arbitrer yang tahan lama |
| [Xec Workflow](https://github.com/xec-sh/xec/blob/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78/packages/ops/src/workflow/index.ts) | Pengiriman data, pengurutan dependensi, dan cakupan perintah yang dimiliki | Status tugas disimpan di memori; callback JavaScript tidak dapat diputar ulang secara otomatis |
| Operasi rilis dan cadangan Omnitron | Rencana bercakupan, identitas artifak, jurnal operasi terpilih, dan rekonsiliasi | Tidak ada kontrak tepat-sekali universal untuk efek eksternal arbitrer |
| Netron, Titan, dan Access | Primitif komunikasi, siklus hidup, prinsipal, dan kebijakan | Delegasi agen dengan cakupan eksekusi dan penegakan di setiap batas alat |
| [MCP bridge](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/mcp/mcp-bridge.ts) | Alat operator lokal yang ada | Siklus hidup protokol, validasi, pembatalan, dan konkurensi terbatas memerlukan kualifikasi sebelum digunakan sebagai perantara agen terbatas |
| Prism dan Lumen | UI bersama, dokumentasi interaktif, pencarian lokal, dan publikasi statis | Renderer seluler native dan penulisan visual untuk operasi alur kerja tambahan |

MCP bridge pada revisi tersebut mengiklankan protokol dan versi lama yang tetap, mengirim
notifikasi inisialisasi sendiri, dan mengabaikan notifikasi pembatalan.
Akses operator lokal yang ada tidak boleh direpresentasikan sebagai identitas
agen ter-sandbox. [Desain keamanan agen](./agents.md) tetap menjadi otoritas untuk
delegasi dan isolasi; dokumen ini menambahkan semantik pembuatan, federasi, dan
alur kerja tanpa mendefinisikan sistem izin kedua.

## Referensi koordinasi dan otomasi {#reference-systems}

| Referensi | Masukan desain yang berguna | Keputusan Omnitron |
| --- | --- | --- |
| [Arsitektur T3 Code](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/overview.md) | Ruang kerja milik server, state klien bersama, intensi transaksional, dan penanganan efek | Pertahankan batasan ini; gunakan Netron/Titan dan model operasi yang ada |
| [Runtime koneksi T3](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/connection-runtime.md) | Satu siklus hidup koneksi per lingkungan; pisahkan kesehatan transport dari kesegaran data | Tempatkan sinkronisasi bersama di lapisan klien Netron, bukan di tampilan individual |
| [Impeccable](https://impeccable.style/docs/) | Konteks produk, konteks sistem desain, kritik terfokus, dan pemeriksaan desain deterministik | Panduan kualitas berversi bawaan ditambah pemeriksaan independen; kritik subjektif tetap berlabel penilaian |
| [Tim Claude Code](https://code.claude.com/docs/en/agent-teams) | Satu pemimpin, rekan tim bernama, daftar tugas, dan pesan bertuju | Setiap anggota ruangan dapat menggunakan adaptor lokal dan percakapan penyedia yang berbeda |
| [Orkestrasi agen OpenAI](https://openai.github.io/openai-agents-python/multi_agent/) | Seorang manajer dapat mempertahankan tanggung jawab saat para spesialis bekerja | Kumpulkan hasil dari satu grup penugasan ke dalam satu tindak lanjut untuk pemimpin yang sama |
| [Tim pemilih AutoGen](https://microsoft.github.io/autogen/stable/user-guide/agentchat-user-guide/selector-group-chat.html) dan [Google ADK](https://google.github.io/adk-docs/agents/multi-agents/) | Pemilihan peran dan terminasi eksplisit | Ikat partisipasi ke katalog terverifikasi dan batasi pekerjaan turunan per permintaan operator |
| [Konsep Node-RED](https://nodered.org/docs/user-guide/concepts) | Alur berbasis pesan, subalur yang dapat digunakan ulang, dan komposisi yang mudah dipahami | Port bertipe serta persistensi, backpressure, dan kebijakan efek yang eksplisit |
| [Mode antrean n8n](https://docs.n8n.io/hosting/scaling/queue-mode/) | Pisahkan ingress, pekerjaan yang diantrekan, dan worker | Antrean proyek terbatas dan admisi eksplisit; eksekusi tetap berada di Xec |
| [Flowise Agentflow](https://docs.flowiseai.com/using-flowise/agentflowv2) | Langkah agen eksplisit, state alur, dan keputusan manusia | Langkah agen menggunakan kontrak tugas dan verifikator yang sama seperti titik masuk lainnya |
| [Eksekusi Temporal](https://docs.temporal.io/workflow-execution) dan [aksi Restate](https://docs.restate.dev/foundations/actions) | Transisi state yang tahan lama dan hasil eksternal yang tercatat | Adopsi semantik ketahanan yang eksplisit, tanpa menambahkan layanan eksekusi lain secara diam-diam |

T3 Code memiliki [klien seluler Expo/React Native](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/mobile/package.json) yang nyata
dan [shell desktop Electron](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/desktop/package.json).
[Analitik produknya](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/product-analytics.md)
dan [batasan sistem berkas akun server](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/environment-auth.md)
bukan merupakan default yang diusulkan di sini. Ruang kerja agen Omnitron harus diisolasi
dari akun controller dan proyek lainnya. Tidak ada layanan analitik vendor yang
diperlukan oleh desain ini.

Ini adalah studi referensi, bukan dependensi yang dipilih untuk disalin. T3 Code
[berlisensi MIT](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/LICENSE).
[Lisensi Apache-2.0](https://github.com/pbakaus/impeccable/blob/d41d9860b0094dcb68030657da63461212835aaa/LICENSE) Impeccable
dan pemberitahuannya berlaku untuk materi yang digunakan kembali. [n8n](https://github.com/n8n-io/n8n/blob/master/LICENSE.md)
dan [Flowise](https://github.com/FlowiseAI/Flowise/blob/main/LICENSE.md) memiliki
batasan lisensi yang berbeda menurut komponennya. Setiap penggunaan kembali kode memerlukan
tinjauan lisensi per file dan pemberitahuan yang tetap dipertahankan.

## Satu jalur eksekusi {#one-execution-path}

```mermaid
flowchart TB
  subgraph Clients["Engineer-owned clients"]
    Web["Prism web / desktop"]
    Mobile["Mobile client"]
    CLI["CLI / agent adapters"]
  end
  Netron["Netron contracts"]
  Policy["Policy and admission"]
  Journal[("Intent and evidence")]
  subgraph Workers["Isolated execution under Omnitron"]
    Agent["Agent worker"]
    Verifier["Independent verifier"]
    Xec["Xec execution"]
  end
  Targets["Scoped targets"]
  Web --> Netron
  Mobile --> Netron
  CLI --> Netron
  Netron --> Policy
  Policy -->|Commit intent before effects| Journal
  Journal -->|Admitted work| Workers
  Agent -->|Proposed tool call| Policy
  Verifier -->|Evidence| Journal
  Xec -->|Authorised effect| Targets
  Targets -->|Observed result| Journal
```

| Lapisan | Tanggung jawab tunggal |
| --- | --- |
| Netron | Transport bertipe, permintaan terautentikasi, langganan, dan backpressure; protokol eksternal beradaptasi di tepi |
| Titan dan Access | Siklus hidup layanan, propagasi prinsipal, dan evaluasi kebijakan bersama |
| Xec Core/Ops | Cakupan eksekusi, pembatalan, target, validasi graf, dan primitif eksekusi alur kerja yang dapat digunakan ulang |
| Omnitron | Proyek, penempatan, admisi tugas, orkestrasi yang tahan lama, tanda terima operasi, dan rekonsiliasi spesifik domain |
| Prism | Kontrol workbench yang konsisten, penyuntingan graf, permukaan tinjauan, aksesibilitas, dan token desain bersama |
| Lumen | Dokumentasi manusia dan agen berversi, contoh, serta panduan rekayasa |
| Kysera/Titan Database | Repositori transaksional dan evolusi skema; tidak ada lapisan persistensi kedua yang bersifat ad hoc |

Pertahankan operasi graf deterministik dan semantik tugas portabel di dalam Xec.
Omnitron menyediakan adaptor persistensi, prinsipal, dan sumber daya ke mesin tersebut.
Jangan mengimplementasikan satu penjadwal percobaan ulang untuk kanvas, satu lagi untuk agen, dan yang
ketiga untuk CLI. Jangan menafsirkan skrip Xec arbitrer sebagai alur kerja yang dapat
diputar ulang dengan aman: skrip tersebut adalah aktivitas eksplisit dengan efek yang dideklarasikan.

## Tugas, run, percobaan, dan efek {#task-run-attempt-and-effect}

Sebuah **tugas** memiliki hasil yang diinginkan dan kontrak penerimaan. Sebuah **run** mengikat satu
rencana, snapshot sumber, kebijakan, dan anggaran. Sebuah **percobaan** adalah satu eksekusi dari suatu
langkah. Sebuah **efek** mengidentifikasi satu perubahan eksternal yang dimaksudkan di seluruh percobaan ulang.
Percakapan penyedia terikat pada sebuah run; percakapan tersebut bukanlah state run yang otoritatif.

Simpan deduplikasi perintah, pemeriksaan revisi yang diharapkan, transisi state, dan
intensi outbox dalam satu transaksi. Seorang worker mengklaim item outbox di bawah lease
dan generasi fencing. Perintah duplikat dengan cakupan aktor dan digest payload yang sama
akan mengembalikan tanda terima aslinya; ID yang sama dengan payload yang berbeda
akan ditolak. Jangan pernah melakukan I/O eksternal di dalam transaksi tersebut.

```mermaid
stateDiagram-v2
  [*] --> Draft
  Draft --> Validated: contracts and policy pass
  Validated --> AwaitingApproval: policy requires a decision
  Validated --> Admitted: existing grant is sufficient
  AwaitingApproval --> Admitted: matching unexpired approval
  Admitted --> Running: worker claim committed
  Running --> Verifying: effects observed
  Verifying --> Succeeded: acceptance evidence passes
  Verifying --> Failed: criteria fail
  Running --> Waiting: durable timer, event or human input
  Waiting --> Running: accepted resume event
  Running --> Reconciling: outcome is unconfirmed
  Reconciling --> Verifying: result established
  Reconciling --> Blocked: evidence insufficient
  Running --> Cancelling: cancellation requested
  Cancelling --> Cancelled: termination confirmed
  Cancelling --> Reconciling: termination unconfirmed
```

Pembatalan yang diminta bukanlah pembatalan yang selesai. Kompensasi adalah operasi baru yang
terotorisasi dengan hasilnya sendiri; kompensasi tidak menghapus riwayat
aslinya. Memulihkan sumber tidak membatalkan email, pembayaran, atau migrasi
basis data. Pemulihan harus memeriksa tanda terima penerima sebelum mencoba ulang
efek yang belum terkonfirmasi. Tanpa dukungan idempotensi atau rekonsiliasi, hentikan untuk menunggu
keputusan alih-alih menjanjikan eksekusi tepat satu kali (exactly-once).

## Catatan tahan lama dan batasan protokol {#durable-records}

Berikut adalah catatan semantik yang diusulkan, belum menjadi tipe SDK yang diekspor. Definisikan
skema runtime satu kali dan turunkan DTO TypeScript, formulir CLI, formulir Console, serta
adaptor protokol eksternal darinya.

| Catatan | Identitas dan pengikatan yang diperlukan |
| --- | --- |
| Kontrak tugas | ID tugas, prinsipal yang bertanggung jawab, revisi persyaratan, revisi penerimaan, kebijakan ruang kerja dan data |
| Rencana run | ID run, revisi tugas, digest sumber/artefak, langkah bertipe, target, revisi kebijakan, dan reservasi anggaran |
| Grant | Penerbit, subjek, audiens, delegasi induk, operasi/sumber daya yang diizinkan, kedaluwarsa, dan generasi pencabutan |
| Keputusan | Digest rencana, aktor, keputusan, kedaluwarsa, nonce satu kali pakai, dan pemisahan tugas yang dipersyaratkan |
| Intensi efek | ID run/langkah/percobaan, ID efek stabil, penerima, digest input, dan kelas pemutaran ulang |
| Tanda terima | ID efek, identitas penerima, generasi otoritas, hasil yang diamati, dan referensi bukti |
| Event | ID stream, urutan terurut, versi skema, ID kausasi/korelasi, dan referensi payload terbatas |
| Bukti | ID kriteria, identitas/versi verifikator, digest artefak/lingkungan, hasil, kelengkapan, dan referensi artefak yang dipertahankan |

Sebuah tanda terima tidak dapat membuktikan lebih dari apa yang diamati penerimanya. Gunakan hasil yang berbeda
untuk accepted, started, succeeded, failed, cancelled, dan unconfirmed. Jangan pernah
menggabungkan timeout atau balasan yang hilang menjadi failed-with-no-effect. Bilangan bulat berseri,
satuan waktu, dan field yang tidak ada/tidak diketahui memiliki skema eksplisit. Pertahankan error terstruktur
dan diagnostik terbatas tanpa mengirim rahasia ke klien.

Protokol awal memerlukan operasi inspect, validate, prepare, admit, observe, cancel,
reconcile, dan compensate. Metode baca-saja tidak memulai pekerjaan.
Prepare mengembalikan efek pasti dan persyaratan yang belum terselesaikan. Admit membandingkan
digest yang ditinjau dengan revisi relevan saat ini secara atomik. Reconcile
melakukan kueri terhadap operasi yang ada; operasi ini tidak diam-diam membuat run lain.

Simpan state tugas/run, keputusan, tanda terima perintah, dan efek tertunda melalui
abstraksi basis data yang ada. Lease sumber daya dan batasan keunikan
melindungi admisi konkuren. Jauhkan log besar, media, dan artefak dari baris state
yang panas; simpan referensi terkontrol dengan metadata retensi dan akses.
Reservasi anggaran bersifat transaksional di seluruh pohon tugas dan dikembalikan saat
penyelesaian yang terkonfirmasi, bukan berdasarkan perkiraan agen. Cadangkan kapasitas untuk pemulihan
dan diagnostik agar worker yang kelebihan beban tidak memblokir pembatalannya sendiri.

Langganan melanjutkan dari urutan per stream dan memiliki buffer terbatas.
Ketika riwayat telah dipadatkan, kembalikan batas snapshot eksplisit; klien
tidak boleh menggabungkan pemutaran ulang yang tidak lengkap ke dalam proyeksi yang lebih baru. Pencadangan basis data,
pemulihan, dan pemadatan riwayat harus mempertahankan grant aktif, efek yang belum selesai,
dan deduplikasi perintah selama horizon retensi yang diiklankan.

## Program visual dan sumber adalah artefak yang sama {#visual-programs-and-source}

Gunakan satu representasi antara yang berversi dan tervalidasi skema untuk
subset alur kerja portabel. Representasi ini berisi ID node yang stabil, port input/output
bertipe, edge dependensi, kelas efek, referensi target, timeout, kebijakan percobaan ulang dan
kompensasi, versi artefak, serta persyaratan sumber daya terbatas.
Koordinat kanvas adalah metadata presentasi, bukan makna yang dapat dieksekusi.

Deklarasi TypeScript yang dihasilkan dari subset ini dan editor visual harus
melakukan round-trip melalui representasi yang sama tanpa kehilangan semantik. TypeScript
arbitrer tetap menjadi aktivitas kode yang disematkan dengan input dan output eksplisit;
kode tersebut tidak didekompilasi secara diam-diam menjadi graf yang dapat disunting. Konstruksi yang tidak didukung
ditampilkan apa adanya, tidak pernah didekati.

Node awal: input, transformasi bertipe, cabang, bounded parallel map, tugas Xec,
operasi Netron, tugas agen, verifikasi, keputusan manusia, timer, dan output.
Loop memerlukan anggaran iterasi atau waktu. Semantik join membedakan hasil semua,
berhasil pertama, dan kuorum. Edge kegagalan dan pembatalan bersifat
eksplisit. Rahasia menggunakan referensi yang diselesaikan server, bukan field teks kanvas.

Revisi alur bersifat imutabel setelah diadmit. Penyuntingan akan membuat revisi baru.
Run aktif mempertahankan definisi yang disematkan. Peningkatan atau migrasi dari run yang sedang
menunggu adalah operasi yang ditinjau dengan pemeriksaan kompatibilitas state-schema. Pemicu
cron, webhook, dan event di masa mendatang memerlukan kursor tahan lama, deduplikasi,
kebijakan misfire, perilaku zona waktu/DST, dan penanganan beban berlebih sebelum dirilis.

Editor menyediakan daftar langkah yang dapat diakses dengan keyboard yang setara dengan kanvas,
error koneksi bertipe, undo/redo, diff yang mudah dibaca, dan bukti per langkah.
Graf berukuran besar memuat detail sesuai permintaan. Perangkat seluler awalnya hanya memeriksa dan mengendalikan
run; layar kecil tidak dipaksa untuk mereproduksi kanvas desktop.

[Desain runtime otomasi](./workflow-runtime.md) menentukan semantik data dan
kontrol, kontrak konektor, penjadwalan, debugging, dan skenario penerimaan
komparatif untuk representasi bersama ini.

## Federasi agen mengikuti otoritas manusia {#agent-federation}

Setiap tugas memiliki manusia yang bertanggung jawab atau prinsipal layanan yang dikelola secara eksplisit. Agen hanya dapat membuat tugas anak dalam batas izin yang dapat didelegasikan. Tugas anak menerima irisan dari otoritas induk saat ini, kebijakan proyek, tujuan yang diizinkan, cakupan eksekusi, masa berlaku, dan sisa anggaran. Delegasi tidak dapat menambah izin, mengatur ulang anggaran, atau menyembunyikan garis keturunan (*lineage*).

Setiap domain kepercayaan memvalidasi admisinya sendiri. Pesan yang ditandatangani mengikat pengirim, penerima, ID tugas/eksekusi, digest payload, nonce, dan masa berlaku. Iklan kapabilitas node jarak jauh hanya mendeskripsikan kompatibilitas; hal itu bukan merupakan pemberian akses. Node yang terdaftar menyematkan identitas dan mempertahankan perlindungan replay. Perilaku pencabutan dan partisi jaringan bersifat eksplisit: mutasi baru memerlukan otoritas yang berlaku dan dapat diterima saat ini; efek yang sudah diterima memerlukan pembatasan (*containment*) yang terukur.

Konkurensi berlaku per ruang kerja, stack, atau sumber daya lain yang terdampak. Proyek-proyek independen berjalan secara bersamaan. Dua agen tidak dapat mempromosikan revisi yang saling bertentangan dari proyek yang sama secara bersamaan. Urutkan kunci (*lock*) secara konsisten dan gunakan *compare-and-set* saat commit; antrean perebutan sumber daya harus terlihat jelas. Proyek yang macet tidak boleh menahan kunci rilis untuk seluruh armada.

MCP mengekspos alat, [ACP](https://agentclientprotocol.com/get-started/introduction) mengadaptasi agen pengodean, dan [A2A](https://a2a-protocol.org/latest/specification/) dapat menyediakan interoperabilitas tugas eksternal. Semuanya berakhir pada adaptor yang sadar kebijakan. Komunikasi internal tetap menggunakan Netron. Token penyedia, sesi transport, dan kapabilitas Omnitron adalah kredensial yang terpisah; tidak ada yang diteruskan sebagai pengganti satu sama lain.

## Privasi milik setiap tepi jaringan {#privacy-on-each-edge}

Sumber, log, tangkapan layar, konteks model, dan artefak yang dihasilkan membawa informasi pemilik, klasifikasi, dan tujuan yang diizinkan. Kebijakan yang sama berlaku untuk pemanggilan model, delegasi agen, unggahan artefak, pratinjau, dan ekspor dukungan. Ringkasan turunan tetap mempertahankan pembatasan sumbernya kecuali operasi redaksi/deklasifikasi yang sah menetapkan bentuk baru yang diizinkan.

Model lokal dan inferensi yang di-host secara privat adalah target kelas satu. Model cloud adalah pilihan egress yang disengaja dengan menampilkan penyedia, endpoint, dan cakupan konten. Kegagalan model lokal tidak pernah mengekspor tugasnya secara diam-diam ke penyedia cloud. Output model tetap tidak dipercaya meskipun inferensi dilakukan secara lokal.

Worker agen menerima ruang kerja terbatas (*scoped*) dan alat yang diperantarai (*brokered*), bukan soket Unix daemon, soket Docker, direktori home host, atau penyimpanan kredensial yang diwariskan. Akses shell tanpa batas sebagai akun pengendali akan mengalahkan izin proyek logis. Tolak mount host dan egress yang tidak dideklarasikan di lingkungan worker yang sebenarnya; uji jalur symlink, child-process, dan pelarian jaringan. Dukungan isolasi OS dan kontainer harus dilaporkan per platform.

## Web, desktop, dan seluler {#clients-and-devices}

Bagikan skema protokol, sinkronisasi, state domain yang dinormalisasi, ID perintah, dan semantik kesalahan. Berikan setiap lingkungan satu pemilik koneksi dengan percobaan ulang (*retry*) terbatas dan pemulihan replay/snapshot. Klien menampilkan kesehatan koneksi dan kesegaran data secara terpisah. Beralih lingkungan tidak pernah melakukan fallback secara diam-diam ke node lain.

Web dan desktop menggunakan Prism/MUI. Renderer seluler native harus berbagi token dan kontrak interaksi Prism sambil menggunakan kontrol platform native; komponen DOM milik MUI bukanlah komponen React Native. Ekstrak perilaku bersama sebelum membuat renderer terpisah. Evaluasi shell desktop berdasarkan kebutuhan startup, memori, pembaruan, dan sandbox yang terukur, alih-alih memilihnya demi branding.

Eksekusi di sisi server tetap bertahan meskipun klien ditutup atau masuk mode tidur. Klien offline dapat membaca state cache yang berlabel dan mengedit draf. Perintah destruktif tidak dimasukkan ke antrean secara diam-diam untuk dieksekusi nanti. Persetujuan dari ponsel memvalidasi ulang digest rencana yang persis sama, revisi target, otoritas pemanggil, dan masa berlaku di server.

Notifikasi berisi referensi kejadian yang tidak transparan (*opaque*), bukan kode sumber atau rahasia. Push native melalui APNs/FCM menghadirkan layanan platform dan paparan metadata; buatlah menjadi opsional dan jelaskan batasan tersebut. Deployment privat dapat menggunakan langganan latar depan (*foreground*) atau rute notifikasi privat yang dikonfigurasi secara eksplisit.

**Mengelola perangkat seluler** berbeda dengan **menggunakan klien seluler**. Pendaftaran dan manifes kapabilitas perangkat menentukan operasi yang diizinkan. Hormati izin OS dan persetujuan pengguna; API iOS, Android, desktop, dan perangkat terkelola tidak menawarkan kontrol yang identik. Operasi perangkat yang tidak didukung tetap tidak tersedia.

## Kecepatan melalui penggunaan ulang bukti {#speed-through-evidence-reuse}

Bukti kualifikasi hanya dapat digunakan ulang untuk artefak yang persis sama, penutupan dependensi (*dependency closure*), versi verifier, dan lingkungan eksekusi relevan yang diujinya. Simpan identitas tersebut bersama hasilnya dan hanya batalkan validitas subgraf dependensi yang terdampak. Pohon kerja yang dapat diubah tidak pernah dapat dipertukarkan dengan artefak yang disegel. Pemeriksaan otoritas target saat ini, rilis yang dipilih, dan efek yang tidak dapat dibatalkan tetap segar pada saat admisi.

Bangun sekali; transfer artefak beralamat konten (*content-addressed*); gunakan kembali penutupan terpasang yang telah terverifikasi; hindari pemindaian berulang dan penyalinan dependensi. Rencanakan pekerjaan pencadangan berdasarkan mutasi data aktual dan titik pemulihan yang diperlukan. Pertahankan kebijakan kesegaran dan konsistensinya; jangan menonaktifkan pencadangan demi memenuhi target latensi. Siapkan kandidat sebelum gangguan layanan apa pun terjadi.

Profil benchmark yang diusulkan: satu pengendali lokal, sepuluh proyek independen, 100 eksekusi menunggu, sepuluh worker aktif, 10.000 catatan operasi tersimpan, SSD lokal, serta jalur LAN/WAN yang diukur secara terpisah. Target awal, bukan klaim saat ini:

| Pengukuran | Target penerimaan |
| --- | --- |
| `--help` / `--version` lokal dari cache | p95 di bawah 100 ms; tanpa pemindaian pengendali atau pohon paket |
| Menerima operasi lokal yang telah disiapkan | p95 di bawah 250 ms, tidak termasuk input manusia yang diperlukan secara eksplisit |
| Respons UI terhadap input lokal | p95 di bawah 100 ms; pemrosesan stream tidak boleh memblokir interaksi |
| Menyambung ulang dan memastikan kesegaran di LAN | p95 di bawah 2 d dengan ukuran snapshot terbatas |
| Interferensi proyek independen | Eksekusi yang terblokir tidak menambah serialisasi global ke admisi yang tidak terkait |
| Rilis kecil berkualifikasi, kandidat terpasang hingga penerimaan node | Target 1–5 menit, dengan waktu pencadangan, transfer, dan restart yang terpisah |

Laporkan pengukuran dingin (*cold*) dan hangat (*warm*), ukuran payload, perangkat keras, kegagalan, dan batas waktu (*timeout*). Jangan mengecualikan eksekusi yang gagal atau memindahkan pekerjaan prasyarat ke luar jalur yang diukur untuk memanipulasi peningkatan performa.

## Aturan kegagalan dan kompatibilitas {#failure-and-compatibility}

| Situasi | Perilaku yang diwajibkan |
| --- | --- |
| Worker menghilang sebelum klaim | Worker lain yang memenuhi syarat dapat mengklaim intent yang tidak berubah |
| Worker menghilang setelah pengiriman | Beri pagar (*fence*) pada lease-nya; rekonsiliasi ID efek yang stabil sebelum pengiriman ulang |
| Pengendali tidak dapat melakukan commit admisi | Tidak ada efek yang boleh dimulai dari permintaan yang belum di-commit tersebut |
| Basis data menjadi tidak tersedia selama pekerjaan berlangsung | Jangan terima mutasi baru; simpan hasil yang diamati untuk rekonsiliasi tanpa mengarang keberhasilan |
| Sebuah node mengalami partisi | Batasi pekerjaan yang sudah diterima; jangan memindahkan efek non-idempoten yang sama ke node lain tanpa memagari penerima asli |
| Klien atau model terputus | Pekerjaan milik server dan anggarannya berlanjut sesuai kebijakan; penyambungan ulang transport tidak membuat tugas baru |
| Dua revisi bersaing untuk satu ruang kerja | Lakukan *compare-and-set* pada satu revisi; revisi lainnya menerima konflik dengan persyaratan tinjauan baru |
| Perubahan runtime atau skema | Periksa kontrak dan migrasi yang didukung sebelum aktivasi; pertahankan artefak pemulihan yang kompatibel |
| Oracle berubah selama eksekusi | Pertahankan kriteria eksekusi yang disematkan; kebijakan penerimaan baru memerlukan evaluasi baru yang eksplisit |
| Callback tidak dapat dilanjutkan dengan aman | Tandai efeknya sebagai belum terkonfirmasi atau terputus dan gunakan rekonsiliasi yang dideklarasikan; jangan memutar ulang kode sembarangan |

Gerbang injeksi kesalahan (*fault-injection*) harus mencakup setiap batas antara intent tahan lama (*durable intent*), pengiriman, efek eksternal, dan commit tanda terima. Jalankan pengujian tersebut terhadap penerima dan worker yang sebenarnya, termasuk respons yang tertunda/acak urutannya dan pesan duplikat. Pengujian isolasi lintas proyek, pembatalan, pencabutan, dan anggaran juga harus dijalankan di bawah konkurensi. Keberhasilan yang hanya mengandalkan mock tidak cukup.

## Urutan implementasi dan gerbang rilis {#implementation-order}

1. **Fondasi operasi bersama:** kualifikasi siklus hidup MCP dan identitas terbatas, pusatkan skema dan tanda terima, tambahkan rekonsiliasi efek tahan lama dan penjadwalan terbatas (*scoped*). Pengujian injeksi kesalahan mendahului akses tulis agen.
2. **Studio proyek:** inspeksi proyek yang sudah ada dan satu templat proyek baru; adaptor model lokal/privat; pengeditan terisolasi, pratinjau, dan penerimaan independen. Gunakan [harness verifikasi](./agent-harness.md) sebagai kontrak eksekusi.
3. **Otomasi visual:** ekspos grafik Xec portabel yang sama melalui Prism; CLI dan kanvas menghasilkan revisi kanonik dan hasil yang identik.
4. **Federasi:** tambahkan pengujian admisi penerima, reservasi anggaran, pencabutan, dan penyambungan ulang di seluruh node Omnitron independen. Tidak ada agen jarak jauh tanpa pembatasan.
5. **Klien:** state web/desktop bersama terlebih dahulu, lalu inspeksi, keputusan, dan notifikasi seluler native; kontrol perangkat dirilis berdasarkan kapabilitas yang tervalidasi.

Setiap tahap menghadirkan jalur vertikal lengkap dengan diagnostik dan pemulihan. Jangan mempublikasikan tombol yang belum selesai atau menyembunyikan kontrak server yang hilang di balik pemeriksaan sisi klien saja. Operasi aplikasi yang sudah ada tetap tersedia sementara kapabilitas ini dikembangkan.

## Ide untuk dibuktikan, bukan slogan untuk dirilis {#ideas-to-prove}

- **Tinjau berdasarkan konsekuensi:** tampilkan sumber daya yang terdampak, tujuan data, waktu henti (*downtime*), dan efek yang tidak dapat dibatalkan sebelum perubahan yang diusulkan. Bandingkan model tersebut dengan tanda terima operasi aktual setelah eksekusi.
- **Verifikasi ulang selektif:** pertahankan grafik dependensi dari persyaratan ke artefak dan bukti, sehingga invarian yang berubah secara tepat membatalkan validitas bukti yang bergantung padanya. Uji invalidator dengan tepi (*edge*) yang sengaja dilewatkan.
- **Bukti portabel dengan konten privat:** node lain dapat memverifikasi identitas artefak dan asal penerimaan (*acceptance provenance*) tanpa menerima kode sumber mentah atau log. Akses ke isi bukti adalah izin terpisah; tanda tangan membuktikan asal-usul, bukan kebenaran klaim verifier yang jahat.
- **Otonomi yang diperoleh dalam batasan:** evaluasi yang berhasil secara berulang dapat merekomendasikan playbook yang lebih sempit dan telah disetujui sebelumnya. Hal ini tidak pernah memberikan otoritas baru, mengubah oracle, atau menaikkan anggaran dengan sendirinya.

Ini adalah kombinasi yang diusulkan dari teknik-teknik yang sudah mapan. Nilainya harus diukur terhadap implementasi yang lebih sederhana; kebaruan dan keunggulan universal tidak diasumsikan.

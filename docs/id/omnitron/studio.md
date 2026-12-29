---
id: "id/omnitron/studio"
slug: "/id/docs/omnitron/studio"
title: "Agent Studio dan otomatisasi"
description: "Buat tim dengan model utama, hubungkan adapter lokal, bagikan pekerjaan, dan tinjau proposal otomatisasi langsung di editor alur."
locale: "id"
canonicalId: "omnitron/studio"
canonicalSha256: "0b2d8b47dd00480d"
---

# Agent Studio dan otomatisasi {#agent-studio-and-automation}

:::info{title="Ketersediaan"}
Omnitron 0.4.15 mencakup ruang tim, konektor langganan lokal, editor alur visual, dan templat awal proyek yang dapat Anda tinjau sebelum pembuatan. Delegasi agen lintas pengontrol, klien seluler native, dan operasi perangkat merupakan target desain. [Catatan rilis](../community/changelog.md)
:::

Titik masuk `@omnitron-dev/omnitron/studio/mcp` mengekspos `openStudioMcp` untuk endpoint alat lokal dengan cakupan giliran. Konektor menyediakan fungsi pemanggilan dan sinyal pembatalan. Ruang beserta giliran yang didelegasikannya menentukan permintaan mana yang diotorisasi. [Indeks API](../reference/api-index.mdx)

## Bekerja dengan tim {#team-room}

Buka **Agent Studio → Tim baru** di ruang kerja proyek. Beri nama ruang tersebut. Pilih model utama yang mendukung alat ruang dan tentukan penyedia lain mana yang boleh berpartisipasi. Tetapkan jumlah maksimum anggota, batas delegasi, dan tingkat biaya. Anda dapat memeriksa tim yang masih kosong sebelum mengirim pesan pertama.

Hubungkan adapter yang sudah terpasang dengan `omnitron studio connect <project> --account <id> --provider <name>`. Studio menampilkan perintah untuk akun dan ruang kerja yang dipilih. Jalankan `omnitron studio doctor` pada pengontrol untuk memeriksa ketersediaannya. Codex dan instalasi Claude Code yang didukung serta sudah masuk dapat memimpin ruang. Antigravity dapat menyelesaikan tugas menggunakan adapter headless ketatnya. Pemeriksaan bawaan Kimi melaporkan apakah instalasi tersedia. Menjalankan Kimi di dalam ruang memerlukan konektor yang terkualifikasi untuk instalasi tersebut.

Untuk menghubungkan layanan inferensi Anda sendiri, jalankan konektor pada pengontrol di bawah otoritas administratornya. Konektor memanggil `OmnitronStudio.connectAdapter` dan mengiklankan modelnya untuk satu akun Console dan proyek dengan nama seperti `example.org/research`. Pilih konektor tersebut sebagai model utama jika menyediakan alat ruang, atau aktifkan di bawah **Batas tim → Adapter yang diizinkan** sebelum menugaskannya pekerjaan. Tim yang sudah ada tetap mempertahankan penyedia yang disetujuinya saat konektor baru tiba.

| Anda ingin | Tempat melakukannya | Hal yang dapat Anda verifikasi |
| --- | --- | --- |
| Mengirim pertanyaan ke satu anggota | Pilih penerima di **Obrolan** | Jurnal mencatat pengirim, penerima, dan hasil penyedia |
| Membagi pekerjaan antara dua model | **Anggota → Tambah anggota**, lalu **Tugas**, atau minta model utama untuk mendelegasikan | Penugasan independen, status, dan hasil yang dikembalikan |
| Menyimpan batasan yang disepakati | **Memori → Tambah catatan** | Penulis dan revisi, termasuk konflik jika seseorang mengedit catatan terlebih dahulu |
| Mengubah saran menjadi otomatisasi | **Alur → Buka di editor alur** | Ruang kerja asli, grafik yang dapat diedit, contoh peristiwa, dan pengiriman yang diusulkan |

Model utama dapat memeriksa katalog model yang terhubung dan meminta pengontrol untuk mendaftarkan spesialis yang memenuhi syarat. Pemilihan model mematuhi batas penyedia dan harga ruang. Nama model yang diiklankan oleh konektor saja tidak memberikan informasi mengenai biaya maupun keahliannya. Ketika pekerja yang ditugaskan selesai, hasilnya tersedia bagi model utama untuk disintesis dalam percakapan penyedia aslinya.

Rekan satu tim dapat membaca giliran dan catatan yang dibagikan secara eksplisit. Langganan lokal, percakapan penyedia, dan sesi operator tetap bersifat pribadi. Untuk menyerahkan proposal ke administrator lain, pilih **Kirim untuk tinjauan administrator** di dalam ruang dan salin tautan tinjauan. Tautan tersebut membuka grafik bersama di ruang kerja proyek. Administrator dapat memeriksa parameter dan contoh efeknya sebelum aktivasi. [Buat alur ruang disk](./flows.md)

### CLI konektor lokal, kebijakan model, dan adapter kustom {#studio-cli-and-model-policy}

Periksa CLI penyedia yang terpasang dan hubungkan adapter langganan lokal dari
host pengontrol:

```bash
omnitron studio doctor [--provider <name>] [--binary <path>]
omnitron studio connect [project] \
  --account <id> --provider <name> \
  [--planning] [--binary <path>] [--model-policy policy.json] [--jobs 2]
```

- **Konkurensi dan batas payload:** `--jobs` menerima `1–8` giliran serentak
  (default `1` aktif, `16` antrean). Setiap pesan dan cuplikan teks terlampir
  dibatasi hingga `32 KiB`. Giliran yang terputus menyediakan kontrol eksplisit:
  **Hentikan giliran**, **Coba ulang permintaan yang sama**, dan **Tarik permintaan**.
- **Tanggung jawab dan kebijakan pemilihan model:** setiap penugasan Studio
  mendeklarasikan satu tanggung jawab — `analyst` (`general`/`reasoning`), `engineer`
  (`code`), `reviewer` (`reasoning`/`code`), atau `operator` (`general`/`reasoning`).
  Nilai ini menentukan hasil kerja yang diharapkan (`analysis`, `patch`, `review`,
  `runbook`) dan tidak pernah menggantikan RBAC Omnitron. Helper bersama yang aman
  untuk browser dan diekspor dari `@omnitron-dev/omnitron/dto/services`
  (`assertStudioAssignment`, `selectStudioModel`, `studioRoleRequirements`,
  `studioCatalogFromListing`, `createStudioProviderInput`, `studioUsageReport`)
  mewajibkan batas atas `maxPrice` atau `maxCostTier` eksplisit untuk pemilihan
  otomatis, memecah hasil seri berdasarkan ID model dalam urutan code-point,
  mempertahankan penghitung token atau biaya yang hilang sebagai `null` (tidak
  pernah `0`), dan menolak fallback diam-diam saat percobaan ulang.
- **Adapter penyedia kustom:** proses administrator lokal terhubung melalui
  `UnixSocketTransport`, mengiklankan hingga `32` katalog per akun di bawah ID
  penyedia bernamespace (seperti `example.org/research`), dan menjalankan siklus
  `connectAdapter` → `nextTurn` → `heartbeat` → `finishTurn` →
  `disconnectAdapter` pada `OmnitronStudio`, sambil melayani alat dengan cakupan
  giliran melalui `openStudioMcp` → `OmnitronStudio.teamTool`.

## Coba Agent Studio {#try-agent-studio}

1. Buka **Ruang kerja → Agent Studio** sebagai operator atau administrator. Pilih Codex atau Antigravity. Di bawah **Detail koneksi**, salin perintah koneksi dan jalankan pada host daemon sebagai pengguna OS yang memiliki langganan. Biarkan proses tersebut tetap berjalan.
2. Pilih **Rencanakan proyek** di ruang kerja sistem. Jelaskan pekerjaan beserta satu hasil yang dapat Anda amati. Misalnya, “Catat hasil pemeriksaan lokal agar saya dapat memeriksanya besok.” Analis akan menanyakan detail yang kurang, seperti apakah pemeriksaan berjalan sesuai permintaan atau memerlukan layanan residen.
3. Buka **Tinjau templat awal proyek** ketika rekomendasi sudah siap. Formulir menampilkan tujuan ruang kerja, dependensi persis, perintah, efek, dan file sumber. Anda dapat mengubah pilihan apa pun. Server menghasilkan tinjauan baru ketika rencana berubah.
4. Administrator dapat memilih **Buat proyek** untuk menulis dan mendaftarkan file yang telah ditinjau. README yang dihasilkan memberikan perintah instalasi dan eksekusi pertama. Formulir yang sama tersedia langsung di **Projects**.

Untuk proyek terdaftar yang sudah ada, pilih ruang kerjanya dan buka percakapan di sana. Konektor menemukan model dari CLI penyedia yang terpasang. Pilih model secara eksplisit, atau berikan kebijakan yang memenuhi syarat untuk perutean otomatis berdasarkan tugas dan anggaran. Setiap giliran yang selesai mencatat jumlah token yang dilaporkan penyedia. Direktori kerja sementara pribadi memisahkan percakapan dari file proyek. **Lampirkan teks** menambahkan teks terpilih ke prompt yang dapat diedit. Penyedia menerima teks yang dikirimkan melalui akun pelanggan.

[Memilih Xec, Kysera, dan layanan](./projects.md#choose-a-project) menjelaskan secara persis apa yang dijalankan oleh setiap templat awal.

## Kirim alur ke pengontrol lain untuk ditinjau {#peer-flow-review}

Omnitron 0.4.15 menyertakan alur kerja ini. Kedua pengontrol harus menghosting **Flows**, dan pengontrol pengirim harus sudah mendaftarkan penerima serta menyetujui kunci host SSH-nya.

Transfer menerima grafik tersimpan hingga 64 KiB yang berisi node **Input manual** dan **Notifikasi lokal**. Transfer ini membagikan nama alur, node, teks notifikasi, dan koneksi. Pesan Studio, memori, dan kredensial penyedia tetap berada di pengontrol asal. Untuk proposal Studio pribadi, gunakan **Kirim untuk tinjauan administrator** terlebih dahulu agar administrator lokal dapat membuka revisi yang tersimpan.

1. **Administrator pengirim.** Buka alur yang tersimpan di proyeknya dan pilih **Bagikan dengan pengontrol**. Pilih node penerima, tinjau grafik, lalu pilih **Siapkan penawaran publik**. Berikan penawaran publik tersebut kepada administrator penerima melalui saluran yang sudah Anda sepakati.
2. **Administrator penerima.** Buka **Flows** di proyek dengan nama yang sama dan pilih stack yang sama jika sumber menggunakannya. Pilih **Terima alur**, tempel penawaran, dan verifikasi ID transfer, registrasi sumber, serta digest grafik bersama pengirim. Pilih **Terbitkan undangan** dan kembalikan undangan publik tersebut. Undangan berlaku selama sepuluh menit dan dapat ditarik dengan **Cabut undangan** hingga draf tiba.
3. **Administrator pengirim.** Tempel undangan, verifikasi registrasi penerima, dan pilih **Kirim grafik yang ditinjau**. Pengirim memverifikasi instalasi penerbit pada koneksi Netron yang terautentikasi sebelum mengirim grafik terenkripsi. Masing-masing sisi memeriksa registrasi proyeknya sendiri.
4. **Administrator penerima.** Gunakan penawaran asli dengan **Periksa transfer masuk**, lalu **Buka draf yang diterima**. Tujuan mencatat satu draf tidak aktif beserta tanda terimanya secara bersamaan. Pratinjau grafik dan setujui aktivasi secara terpisah di bawah sesi lokal. Setiap pengontrol kini dapat mengedit dan mengoperasikan salinannya sendiri secara independen.

Jika balasan hilang, buka kembali alur tersimpan asli, pilih node yang sama, tempel undangan asli, dan pilih **Periksa tanda terima**. Setelah diterima, transfer mengembalikan ID draf tujuan pertama dan revisinya meskipun melewati restart, kedaluwarsa undangan, dan pengeditan berikutnya. Jika pengiriman masih belum terkonfirmasi, simpan undangan asli untuk pemeriksaan berikutnya. Undangan yang dicabut atau kedaluwarsa sebelum digunakan memerlukan penawaran baru.

## Alur kerja dan batasannya saat ini {#the-everyday-experience}

| Alur kerja | Tersedia di 0.4.15 | Yang masih perlu diimplementasikan |
| --- | --- | --- |
| Memulai proyek | Diskusikan kebutuhan, periksa file dan dependensi templat awal, lalu setujui pembuatan di Projects | Pengeditan agen di checkout terisolasi dengan persetujuan independen |
| Mengubah proyek yang ada | Buka ruang Studio-nya, lampirkan teks terpilih, tugaskan peninjau, dan catat hasilnya | Menerapkan patch yang diusulkan agen ke working tree |
| Mengotomatiskan operasi | Gambar grafik, pratinjau sampel, tinjau revisi, dan ikuti tanda terima pengiriman | Mengedit dan mengaktifkan grafik pengontrol lain dari editor yang sama |
| Mengamati mesh | Pilih node dan mount yang terdaftar, amati ruang kosong, dan periksa celah setelah terhubung kembali | Memutar ulang sampel yang tidak pernah diterima oleh pengontrol pemantau |
| Bekerja dari ponsel | Gunakan Console responsif untuk mengikuti tugas dan meninjau proposal | Klien seluler native dan operasi perangkat dengan persetujuan |

## Fondasi dan pekerjaan yang tersisa {#implementation-baseline}

Ditinjau terhadap [Omnitron `ea166e5a`](https://github.com/omnitron-dev/omni/commit/ea166e5af56e462941363729ebf381d7412adfa2)
dan [Xec `b2b6aab4`](https://github.com/xec-sh/xec/commit/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78)
pada 16 November 2026. Tabel berikut menjelaskan implementasi historis tersebut. Panduan di atas menjelaskan team room, MCP cakupan giliran (turn-scoped), dan inbox alur persisten yang dirilis setelahnya.

| Implementasi yang ada | Penggunaan ulang | Kesenjangan sebelum desain ini dapat dirilis |
| --- | --- | --- |
| [Omnitron PipelineService](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/services/pipeline.service.ts) dan Xec Pipeline | Validasi graf, eksekusi, pembatalan, pemeriksaan revisi, dan catatan eksekusi | Hanya pemicu manual; restart menandai pekerjaan yang belum selesai sebagai terinterupsi; bukan mesin alur kerja sembarang yang tahan lama (durable) |
| [Xec Workflow](https://github.com/xec-sh/xec/blob/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78/packages/ops/src/workflow/index.ts) | Penerusan data, pengurutan dependensi, dan cakupan perintah yang dimiliki | Status tugas disimpan di memori; callback JavaScript tidak otomatis dapat diputar ulang (replayable) |
| Operasi rilis dan pencadangan Omnitron | Rencana tercakup (scoped), identitas artefak, jurnal operasi terpilih, dan rekonsiliasi | Tidak ada kontrak exactly-once universal untuk efek eksternal sembarang |
| Netron, Titan, dan Access | Primitif komunikasi, siklus hidup, prinsipal, dan kebijakan | Delegasi agen cakupan eksekusi (run-scoped) dan penegakan di setiap batas alat |
| [Jembatan MCP](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/mcp/mcp-bridge.ts) | Alat operator lokal yang sudah ada | Siklus hidup protokol, validasi, pembatalan, dan konkurensi terbatas perlu dikualifikasi sebelum digunakan sebagai broker agen terbatas |
| Prism dan Lumen | UI bersama, dokumentasi interaktif, pencarian lokal, dan publikasi statis | Renderer seluler asli dan penulisan visual untuk operasi alur kerja tambahan |

Jembatan MCP pada revisi tersebut mengiklankan protokol dan versi lama yang tetap, mengirimkan
notifikasi inisialisasi sendiri, dan mengabaikan notifikasi pembatalan.
Akses operator lokal yang ada tidak boleh direpresentasikan sebagai identitas agen yang
terisolasi (sandboxed). [Desain keamanan agen](./agents.md) tetap menjadi otoritas untuk
delegasi dan isolasi; dokumen ini menambahkan semantik pembuatan, federasi, dan alur kerja
tanpa mendefinisikan sistem izin kedua.

## Referensi koordinasi dan otomatisasi {#reference-systems}

| Referensi | Masukan desain yang berguna | Keputusan Omnitron |
| --- | --- | --- |
| [Arsitektur T3 Code](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/overview.md) | Ruang kerja milik server, status klien bersama, maksud transaksional, dan penanganan efek | Pertahankan batas-batas ini; gunakan Netron/Titan dan model operasi yang ada |
| [Runtime koneksi T3](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/connection-runtime.md) | Satu siklus hidup koneksi per lingkungan; pisahkan kesehatan transpor dari kesegaran data | Tempatkan sinkronisasi bersama di lapisan klien Netron, bukan di tampilan individual |
| [Impeccable](https://impeccable.style/docs/) | Konteks produk, konteks sistem desain, kritik terfokus, dan pemeriksaan desain deterministik | Panduan kualitas berversi bawaan ditambah pemeriksaan independen; kritik subjektif tetap berlabel penilaian |
| [Tim Claude Code](https://code.claude.com/docs/en/agent-teams) | Satu pemimpin, rekan tim bernama, daftar tugas, dan pesan beralamat | Setiap anggota room dapat menggunakan adaptor lokal dan percakapan penyedia yang berbeda |
| [Orkestrasi agen OpenAI](https://openai.github.io/openai-agents-python/multi_agent/) | Manajer dapat tetap memegang tanggung jawab sementara spesialis bekerja | Kumpulkan hasil dari grup penugasan menjadi satu tindak lanjut untuk pemimpin yang sama |
| [Tim pemilih AutoGen](https://microsoft.github.io/autogen/stable/user-guide/agentchat-user-guide/selector-group-chat.html) dan [Google ADK](https://google.github.io/adk-docs/agents/multi-agents/) | Pemilihan peran dan terminasi eksplisit | Ikat partisipasi ke katalog terverifikasi dan batasi pekerjaan turunan per permintaan operator |
| [Konsep Node-RED](https://nodered.org/docs/user-guide/concepts) | Alur berbasis pesan, sub-alur yang dapat digunakan kembali, dan komposisi yang mudah dipahami | Port bertipe serta kebijakan persistensi, backpressure, dan efek yang eksplisit |
| [Mode antrean n8n](https://docs.n8n.io/hosting/scaling/queue-mode/) | Pisahkan ingress, pekerjaan yang diantrekan, dan pekerja | Antrean proyek terbatas dan admisi eksplisit; eksekusi tetap berada di Xec |
| [Flowise Agentflow](https://docs.flowiseai.com/using-flowise/agentflowv2) | Langkah agen eksplisit, status alur, dan keputusan manusia | Langkah agen menggunakan kontrak tugas dan verifikator yang sama seperti titik masuk lainnya |
| [Eksekusi Temporal](https://docs.temporal.io/workflow-execution) dan [Aksi Restate](https://docs.restate.dev/foundations/actions) | Transisi status tahan lama (durable) dan hasil eksternal yang tercatat | Adopsi semantik durabilitas eksplisit, tanpa menambahkan layanan eksekusi lain secara diam-diam |

T3 Code memiliki [klien seluler Expo/React Native](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/mobile/package.json) yang nyata
dan [shell desktop Electron](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/desktop/package.json).
[Analitik produknya](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/product-analytics.md)
dan [batas sistem berkas akun server](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/environment-auth.md)
bukan merupakan default yang diusulkan di sini. Ruang kerja agen Omnitron harus diisolasi
dari akun pengontrol dan proyek lainnya. Tidak ada layanan analitik vendor yang
diperlukan oleh desain ini.

Ini adalah studi referensi, bukan dependensi yang dipilih untuk disalin. T3 Code
[berlisensi MIT](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/LICENSE).
[Lisensi Apache-2.0](https://github.com/pbakaus/impeccable/blob/d41d9860b0094dcb68030657da63461212835aaa/LICENSE)
dan pemberitahuan Impeccable berlaku untuk materi yang digunakan kembali. [n8n](https://github.com/n8n-io/n8n/blob/master/LICENSE.md)
dan [Flowise](https://github.com/FlowiseAI/Flowise/blob/main/LICENSE.md) memiliki
batasan lisensi yang berbeda per komponen. Setiap penggunaan ulang kode memerlukan
tinjauan lisensi spesifik berkas dan mempertahankan pemberitahuan yang ada.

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
| Netron | Transpor bertipe, permintaan terautentikasi, langganan, dan backpressure; protokol eksternal beradaptasi di edge |
| Titan dan Access | Siklus hidup layanan, propagasi prinsipal, dan evaluasi kebijakan bersama |
| Xec Core/Ops | Cakupan eksekusi, pembatalan, target, validasi graf, dan primitif eksekusi alur kerja yang dapat digunakan kembali |
| Omnitron | Proyek, penempatan, admisi tugas, orkestrasi tahan lama (durable), tanda terima operasi, dan rekonsiliasi spesifik domain |
| Prism | Kontrol workbench yang konsisten, penyuntingan graf, permukaan tinjauan, aksesibilitas, dan token desain bersama |
| Lumen | Dokumentasi manusia dan agen berversi, contoh, dan panduan rekayasa |
| Database Kysera/Titan | Repositori transaksional dan evolusi skema; tidak ada lapisan persistensi kedua yang bersifat ad hoc |

Pertahankan operasi graf deterministik dan semantik tugas portabel di Xec.
Omnitron menyediakan persistensi, prinsipal, dan adaptor sumber daya ke mesin tersebut.
Jangan mengimplementasikan satu penjadwal percobaan ulang untuk kanvas, satu lagi untuk agen, dan yang
ketiga untuk CLI. Jangan menafsirkan skrip Xec sembarang sebagai alur kerja yang aman diputar ulang:
skrip tersebut adalah aktivitas eksplisit dengan efek yang dideklarasikan.

## Tugas, eksekusi, percobaan, dan efek {#task-run-attempt-and-effect}

Sebuah **tugas** (*task*) memiliki hasil yang diinginkan dan kontrak penerimaan. Sebuah **eksekusi** (*run*) mengunci satu
rencana, snapshot sumber, kebijakan, dan anggaran. Sebuah **percobaan** (*attempt*) adalah satu eksekusi dari suatu
langkah. Sebuah **efek** (*effect*) mengidentifikasi satu perubahan eksternal yang dimaksudkan di seluruh percobaan ulang.
Percakapan penyedia dilampirkan ke sebuah eksekusi; percakapan tersebut bukanlah status eksekusi yang otoritatif.

Simpan deduplikasi perintah, pemeriksaan revisi yang diharapkan, transisi status, dan
maksud outbox dalam satu transaksi. Pekerja mengklaim item outbox di bawah sewa (lease)
dan generasi fencing. Perintah duplikat dengan cakupan aktor dan
ringkasan payload (digest) yang sama mengembalikan tanda terima aslinya; ID yang sama dengan payload
berbeda akan ditolak. Jangan pernah melakukan I/O eksternal di dalam transaksi tersebut.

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
terotorisasi dengan hasilnya sendiri; ia tidak menghapus riwayat
aslinya. Memulihkan sumber tidak membatalkan email, pembayaran, atau migrasi
basis data. Pemulihan harus memeriksa tanda terima penerima sebelum mencoba ulang
efek yang belum dikonfirmasi. Tanpa dukungan idempotensi atau rekonsiliasi, hentikan untuk meminta
keputusan alih-alih menjanjikan eksekusi exactly-once.

## Catatan tahan lama dan batas protokol {#durable-records}

Berikut ini adalah catatan semantik yang diusulkan, belum menjadi tipe SDK yang diekspor. Definisikan
skema runtime sekali dan turunkan DTO TypeScript, formulir CLI, formulir Console, dan
adaptor protokol eksternal darinya.

| Catatan | Identitas dan pengikatan yang diperlukan |
| --- | --- |
| Kontrak tugas | ID Tugas, prinsipal yang bertanggung jawab, revisi persyaratan, revisi penerimaan, ruang kerja, dan kebijakan data |
| Rencana eksekusi | ID Eksekusi, revisi tugas, digest sumber/artefak, langkah bertipe, target, revisi kebijakan, dan reservasi anggaran |
| Izin (Grant) | Penerbit, subjek, audiens, delegasi induk, operasi/sumber daya yang diizinkan, kedaluwarsa, dan generasi pencabutan |
| Keputusan | Digest rencana, aktor, keputusan, kedaluwarsa, nonce sekali pakai, dan pemisahan tugas yang diperlukan |
| Maksud efek | ID eksekusi/langkah/percobaan, ID efek stabil, penerima, digest input, dan kelas pemutaran ulang (replay) |
| Tanda terima | ID Efek, identitas penerima, generasi otoritas, hasil yang diamati, dan referensi bukti |
| Peristiwa (Event) | ID Aliran (Stream), urutan teratur, versi skema, ID kausasi/korelasi, dan referensi payload terbatas |
| Bukti | ID Kriteria, identitas/versi verifikator, digest artefak/lingkungan, hasil, kelengkapan, dan referensi artefak yang disimpan |

Tanda terima tidak dapat membuktikan lebih dari apa yang diamati penerimanya. Gunakan hasil yang berbeda
untuk diterima (accepted), dimulai (started), berhasil (succeeded), gagal (failed), dibatalkan (cancelled), dan belum dikonfirmasi (unconfirmed). Jangan pernah
menggabungkan batas waktu habis (timeout) atau balasan yang hilang menjadi gagal-tanpa-efek. Bilangan bulat terserialisasi,
satuan waktu, dan kolom yang tidak ada/tidak diketahui memiliki skema eksplisit. Pertahankan kesalahan terstruktur
dan diagnostik terbatas tanpa mengirimkan rahasia ke klien.

Protokol awal memerlukan operasi inspect, validate, prepare, admit, observe, cancel,
reconcile, dan compensate. Metode baca-saja (read-only) tidak memulai pekerjaan.
Prepare mengembalikan efek persis dan persyaratan yang belum terselesaikan. Admit membandingkan
digest yang ditinjau dengan revisi relevan saat ini secara atomik. Reconcile
menanyakan operasi yang sudah ada; ia tidak membuat eksekusi lain secara diam-diam.

Simpan status tugas/eksekusi, keputusan, tanda terima perintah, dan efek tertunda melalui
abstraksi basis data yang ada. Sewa (lease) sumber daya dan batasan keunikan
melindungi admisi konkuren. Jauhkan log besar, media, dan artefak dari baris status
aktif (hot state rows); simpan referensi terkendali dengan metadata retensi dan akses.
Reservasi anggaran bersifat transaksional di seluruh pohon tugas dan dikembalikan saat
penyelesaian terkonfirmasi, bukan berdasarkan perkiraan agen. Cadangkan kapasitas untuk pemulihan
dan diagnostik sehingga pekerja yang kelebihan beban tidak dapat memblokir pembatalannya sendiri.

Langganan (subscription) dilanjutkan dari urutan per aliran (per-stream) dan memiliki buffer terbatas.
Ketika riwayat telah dipadatkan (compacted), kembalikan batas snapshot eksplisit; klien
tidak boleh menggabungkan pemutaran ulang yang tidak lengkap ke dalam proyeksi yang lebih baru. Pencadangan basis data,
pemulihan, dan pemadatan riwayat harus mempertahankan izin aktif, efek yang belum
selesai, dan deduplikasi perintah selama horizon retensi yang diiklankan.

## Program visual dan kode sumber adalah artefak yang sama {#visual-programs-and-source}

Gunakan satu representasi perantara yang terversi dan tervalidasi skema untuk
subset alur kerja portabel. Representasi ini berisi ID simpul yang stabil, port
input/output bertipe, sisi dependensi, kelas efek, referensi target, batas
waktu, kebijakan percobaan ulang dan kompensasi, versi artefak, serta kebutuhan
sumber daya terbatas. Koordinat kanvas adalah metadata presentasi, bukan makna
yang dapat dieksekusi.

Deklarasi TypeScript yang dihasilkan dari subset ini dan editor visual harus
dapat melakukan round-trip melalui representasi yang sama tanpa kehilangan
semantik. TypeScript arbitrer tetap menjadi aktivitas kode yang disematkan
dengan input dan output eksplisit; kode tersebut tidak didekompilasi secara
diam-diam menjadi grafik yang dapat diedit. Konstruksi yang tidak didukung
ditampilkan apa adanya, tidak pernah diaproksimasi.

Simpul awal: input, transformasi bertipe, cabang, peta paralel terbatas, tugas
Xec, operasi Netron, tugas agen, verifikasi, keputusan manusia, pengatur waktu,
dan output. Perulangan memerlukan anggaran iterasi atau waktu. Semantik
penggabungan membedakan hasil semua, pertama yang berhasil, dan kuorum. Sisi
kegagalan dan pembatalan bersifat eksplisit. Rahasia menggunakan referensi yang
diselesaikan oleh server, tidak pernah menggunakan kolom teks kanvas.

Revisi alur bersifat immutable setelah diadopsi. Pengeditan membuat revisi
baru. Eksekusi yang sedang berjalan tetap mempertahankan definisi yang
disematkan padanya. Peningkatan atau migrasi eksekusi yang sedang menunggu
merupakan operasi yang ditinjau dengan pemeriksaan kompatibilitas skema status.
Pemicu cron, webhook, dan event di masa mendatang memerlukan kursor tahan lama,
deduplikasi, kebijakan kegagalan pemicu, perilaku zona waktu/DST, dan penanganan
beban berlebih sebelum dirilis.

Editor menyediakan daftar langkah yang dapat diakses melalui keyboard yang
setara dengan kanvas, kesalahan koneksi bertipe, urungkan/ulangi, diff yang
mudah dibaca, dan bukti per langkah. Grafik besar memuat detail sesuai
permintaan. Perangkat seluler pada awalnya hanya memeriksa dan mengendalikan
eksekusi; layar kecil tidak dipaksa mereproduksi kanvas desktop.

[Desain runtime otomatisasi](./workflow-runtime.md) menetapkan semantik data
dan kontrol, kontrak konektor, penjadwalan, debugging, dan skenario penerimaan
komparatif untuk representasi bersama ini.

## Federasi agen mengikuti otoritas manusia {#agent-federation}

Setiap tugas memiliki penanggung jawab manusia atau service principal yang
dikelola secara eksplisit. Agen hanya dapat membuat tugas turunan di dalam izin
yang dapat didelegasikan. Tugas turunan menerima irisan dari otoritas induk
saat ini, kebijakan proyek, tujuan yang diizinkan, cakupan eksekusi, masa
berlaku, dan sisa anggaran. Delegasi tidak dapat meningkatkan izin, mengatur
ulang anggaran, atau menyembunyikan garis keturunan tugas.

Setiap domain kepercayaan memvalidasi penerimaannya sendiri. Pesan yang
ditandatangani mengikat pengirim, penerima, ID tugas/eksekusi, digest payload,
nonce, dan masa berlaku. Pengumuman kapabilitas simpul jarak jauh
menggambarkan kompatibilitas; itu bukan pemberian akses. Simpul yang terdaftar
menyematkan identitas dan menjaga perlindungan replay. Perilaku pencabutan izin
dan partisi jaringan bersifat eksplisit: mutasi baru memerlukan otoritas yang
sah saat ini; efek yang sudah diterima memerlukan pembatasan ruang lingkup yang
jelas.

Konkurensi diterapkan per ruang kerja, stack, atau sumber daya lain yang
terdampak. Proyek independen berjalan secara bersamaan. Dua agen tidak dapat
secara bersamaan mempromosikan revisi yang saling bertentangan dari proyek yang
sama. Urutkan kunci secara konsisten dan gunakan compare-and-set saat commit;
antrean perebutan kunci harus terlihat. Proyek yang macet tidak boleh menahan
kunci rilis untuk seluruh armada.

MCP mengekspos alat, [ACP](https://agentclientprotocol.com/get-started/introduction)
mengadaptasi agen pengodean, dan [A2A](https://a2a-protocol.org/latest/specification/)
dapat menyediakan interoperabilitas tugas eksternal. Semuanya berhenti di
adapter yang memahami kebijakan. Komunikasi internal tetap menggunakan Netron.
Token penyedia, sesi transport, dan kapabilitas Omnitron adalah kredensial
yang terpisah; tidak satu pun boleh diteruskan sebagai pengganti yang lain.

## Privasi melekat pada setiap tepi {#privacy-on-each-edge}

Kode sumber, log, tangkapan layar, konteks model, dan artefak yang dihasilkan
membawa informasi pemilik, klasifikasi, dan tujuan yang diizinkan. Kebijakan
yang sama berlaku untuk pemanggilan model, delegasi agen, unggahan artefak,
pratinjau, dan ekspor dukungan. Ringkasan turunan tetap mempertahankan
pembatasan sumbernya kecuali operasi penyuntingan/deklasifikasi yang sah
menetapkan bentuk baru yang diizinkan.

Model lokal dan inferensi yang di-host secara privat adalah target utama.
Model cloud merupakan pilihan egress yang disengaja dengan menampilkan
penyedia, endpoint, dan cakupan konten. Kegagalan model lokal tidak pernah
mengekspor tugasnya secara diam-diam ke penyedia cloud. Output model dianggap
tidak tepercaya meskipun inferensi dilakukan secara lokal.

Worker agen menerima ruang kerja yang dibatasi dan alat yang diperantarai,
bukan soket Unix daemon, soket Docker, direktori home host, atau penyimpanan
kredensial bawaan. Akses shell tanpa batas sebagai akun pengendali
mengabaikan izin proyek secara logis. Tolak mount host dan egress yang tidak
dideklarasikan di lingkungan worker sebenarnya; uji jalur pelarian symlink,
proses turunan, dan jaringan. Dukungan isolasi OS dan kontainer harus
dilaporkan per platform.

## Web, desktop, dan seluler {#clients-and-devices}

Bagikan skema protokol, sinkronisasi, status domain yang dinormalisasi, ID
perintah, dan semantik kesalahan. Berikan setiap lingkungan satu pemilik
koneksi dengan percobaan ulang terbatas serta pemulihan replay/snapshot. Klien
menampilkan kesehatan koneksi dan kesegaran data secara terpisah. Perpindahan
lingkungan tidak pernah beralih secara diam-diam ke simpul lain.

Web dan desktop menggunakan Prism/MUI. Perender seluler native harus berbagi
token dan kontrak interaksi Prism sambil menggunakan kontrol platform native;
komponen DOM MUI bukanlah komponen React Native. Ekstrak perilaku bersama
sebelum membuat perender terpisah. Evaluasi shell desktop berdasarkan metrik
startup, memori, pembaruan, dan persyaratan sandbox yang terukur, bukan
memilihnya sekadar demi merek.

Eksekusi di sisi server tetap bertahan saat klien ditutup atau dalam mode
tidur. Klien offline dapat membaca status cache yang berlabel dan mengedit draf.
Perintah destruktif tidak diantrekan secara diam-diam untuk dieksekusi nanti.
Persetujuan dari ponsel memvalidasi ulang digest rencana yang persis sama,
revisi target, otoritas pemanggil, dan masa berlaku di server.

Notifikasi berisi referensi event yang buram, bukan kode sumber atau rahasia.
Push native melalui APNs/FCM menghadirkan layanan platform dan paparan
metadata; jadikan opsional dan jelaskan batasan tersebut. Penerapan privat
dapat menggunakan langganan latar depan atau rute notifikasi privat yang
dikonfigurasi secara eksplisit.

**Mengelola perangkat seluler** berbeda dengan **menggunakan klien seluler**.
Pendaftaran dan manifes kapabilitas perangkat menentukan operasi yang diizinkan.
Hormati izin dan persetujuan OS; API iOS, Android, desktop, dan perangkat
terkelola tidak menawarkan kendali yang identik. Operasi perangkat yang tidak
didukung tetap tidak tersedia.

## Kecepatan melalui penggunaan ulang bukti {#speed-through-evidence-reuse}

Bukti kualifikasi hanya dapat digunakan kembali untuk artefak, penutupan
dependensi, versi pemverifikasi, dan lingkungan eksekusi relevan yang persis
sama dengan yang diuji. Simpan identitas tersebut bersama hasilnya dan batalkan
validitas hanya pada subgraf dependensi yang terdampak. Pohon kerja yang dapat
diubah tidak pernah dapat dipertukarkan dengan artefak yang tersegel.
Pemeriksaan otoritas target saat ini, rilis yang dipilih, dan efek yang tidak
dapat dibatalkan tetap dilakukan secara segar saat penerimaan.

Bangun sekali; transfer artefak beralamat konten; gunakan kembali penutupan
terpasang yang terverifikasi; hindari pemindaian berulang dan penyalinan
dependensi. Rencanakan pekerjaan pencadangan berdasarkan mutasi data aktual dan
titik pemulihan yang dibutuhkan. Pertahankan kebijakan kesegaran dan
konsistensinya; jangan menonaktifkan pencadangan demi memenuhi target latensi.
Siapkan kandidat sebelum ada gangguan layanan apa pun.

Profil tolok ukur yang diusulkan: satu pengendali lokal, sepuluh proyek
independen, 100 eksekusi menunggu, sepuluh worker aktif, 10.000 catatan operasi
yang disimpan, SSD lokal, serta jalur LAN/WAN yang diukur secara terpisah.
Target awal, bukan klaim saat ini:

| Pengukuran | Target penerimaan |
| --- | --- |
| `--help` / `--version` lokal dalam cache | p95 di bawah 100 ms; tanpa pemindaian pengendali atau pohon paket |
| Menerima operasi lokal yang telah disiapkan | p95 di bawah 250 ms, tidak termasuk input manusia yang diminta secara eksplisit |
| Respons UI terhadap input lokal | p95 di bawah 100 ms; pemrosesan stream tidak boleh memblokir interaksi |
| Menghubungkan ulang dan memastikan kesegaran di LAN | p95 di bawah 2 s dengan ukuran snapshot terbatas |
| Interferensi proyek independen | Eksekusi yang terblokir tidak menambah serialisasi global pada penerimaan yang tidak terkait |
| Rilis kecil terkualifikasi, dari kandidat terpasang hingga penerimaan simpul | Target 1–5 menit, dengan waktu pencadangan, transfer, dan mulai ulang yang terpisah |

Laporkan pengukuran dingin dan hangat, ukuran payload, perangkat keras,
kegagalan, dan batas waktu. Jangan mengecualikan eksekusi yang gagal atau
memindahkan pekerjaan prasyarat ke luar jalur yang diukur waktunya demi
merekayasa peningkatan.

## Aturan kegagalan dan kompatibilitas {#failure-and-compatibility}

| Situasi | Perilaku yang diwajibkan |
| --- | --- |
| Worker menghilang sebelum klaim | Worker lain yang memenuhi syarat dapat mengklaim intent yang tidak berubah |
| Worker menghilang setelah pengiriman | Batasi sewanya; rekonsiliasi ID efek yang stabil sebelum pengiriman ulang |
| Pengendali tidak dapat melakukan commit penerimaan | Tidak ada efek yang boleh dimulai dari permintaan yang belum di-commit tersebut |
| Basis data tidak tersedia selama pekerjaan berlangsung | Jangan terima mutasi baru; simpan hasil yang diamati untuk rekonsiliasi tanpa merekayasa keberhasilan |
| Sebuah simpul mengalami partisi | Batasi pekerjaan yang sudah diterima; jangan mentransfer efek non-idempoten yang sama ke simpul lain tanpa membatasi penerima aslinya |
| Klien atau model terputus | Pekerjaan milik server dan anggarannya berlanjut sesuai kebijakan; penyambungan ulang transport tidak membuat tugas baru |
| Dua revisi memperebutkan satu ruang kerja | Lakukan compare-and-set pada satu revisi; revisi lainnya menerima konflik dengan persyaratan tinjauan baru |
| Perubahan runtime atau skema | Periksa kontrak yang didukung dan migrasi sebelum aktivasi; pertahankan artefak pemulihan yang kompatibel |
| Oracle berubah selama eksekusi | Pertahankan kriteria eksekusi yang disematkan; kebijakan penerimaan baru memerlukan evaluasi baru yang eksplisit |
| Callback tidak dapat dilanjutkan dengan aman | Tandai efeknya sebagai belum terkonfirmasi atau terganggu dan gunakan rekonsiliasi yang dideklarasikan; jangan memutar ulang kode arbitrer |

Gerbang injeksi kesalahan harus mencakup setiap batas antara intent tahan lama,
pengiriman, efek eksternal, dan commit tanda terima. Jalankan pengujian
tersebut pada penerima dan worker yang sebenarnya, termasuk respons yang
tertunda/berubah urutannya serta pesan duplikat. Pengujian isolasi lintas
proyek, pembatalan, pencabutan izin, dan anggaran juga harus dijalankan dalam
kondisi konkurensi. Kelulusan yang hanya menggunakan mock tidaklah memadai.

## Urutan implementasi dan gerbang rilis {#implementation-order}

1. **Fondasi operasi bersama:** kualifikasikan siklus hidup MCP dan identitas
   terbatas, pusatkan skema dan tanda terima, tambahkan rekonsiliasi efek tahan
   lama dan penjadwalan bercakupan. Pengujian injeksi kesalahan mendahului
   akses tulis agen.
2. **Studio proyek:** inspeksi proyek yang ada dan satu templat proyek baru;
   adapter model lokal/privat; pengeditan terisolasi, pratinjau, dan penerimaan
   independen. Gunakan [verification harness](./agent-harness.md) sebagai
   kontrak eksekusi.
3. **Otomatisasi visual:** ekspos grafik Xec portabel yang sama melalui Prism;
   CLI dan kanvas menghasilkan revisi kanonis dan hasil yang identik.
4. **Federasi:** tambahkan pengujian penerimaan penerima, reservasi anggaran,
   pencabutan izin, dan penyambungan ulang di seluruh simpul Omnitron
   independen. Tidak ada agen jarak jauh tanpa batas.
5. **Klien:** status web/desktop bersama terlebih dahulu, lalu inspeksi,
   keputusan, dan notifikasi seluler native; kendali perangkat dirilis per
   kapabilitas yang telah divalidasi.

Setiap tahap menghadirkan jalur vertikal lengkap dengan diagnostik dan
pemulihan. Jangan memublikasikan tombol yang belum selesai atau menyembunyikan
kontrak server yang hilang di balik pemeriksaan khusus klien. Operasi aplikasi
yang ada tetap tersedia selama kapabilitas ini dikembangkan.

## Ide untuk dibuktikan, bukan slogan untuk dirilis {#ideas-to-prove}

- **Tinjauan berdasarkan konsekuensi:** tampilkan sumber daya yang terdampak,
  tujuan data, waktu henti, dan efek yang tidak dapat dibalik sebelum perubahan
  yang diusulkan. Bandingkan model tersebut dengan tanda terima operasi aktual
  setelah eksekusi.
- **Verifikasi ulang selektif:** pelihara graf ketergantungan dari kebutuhan
  hingga artefak dan bukti, sehingga invarian yang berubah secara presisi
  membatalkan validitas bukti yang bergantung padanya. Uji mekanisme pembatal
  dengan sisi graf yang sengaja dilewatkan.
- **Bukti portabel dengan konten privat:** node lain dapat memverifikasi
  identitas artefak dan asal-usul penerimaan tanpa menerima sumber mentah atau
  log. Akses ke isi bukti merupakan pemberian izin terpisah; tanda tangan
  membuktikan asal-usul, bukan kebenaran klaim dari pemverifikasi yang jahat.
- **Otonomi yang diperoleh di dalam batas:** evaluasi yang berhasil secara
  berulang dapat merekomendasikan playbook yang lebih sempit dan telah disetujui
  sebelumnya. Hal ini tidak pernah memberikan otoritas baru, mengubah oracle,
  atau menaikkan anggaran dengan sendirinya.

Ini merupakan usulan kombinasi dari teknik-teknik yang telah mapan. Nilainya
harus diukur terhadap implementasi yang lebih sederhana; kebaruan dan keunggulan
universal tidak diasumsikan.

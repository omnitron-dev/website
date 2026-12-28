---
id: "id/omnitron/studio"
slug: "/id/docs/omnitron/studio"
title: "Agent Studio dan otomatisasi"
description: "Buat tim dengan model pemimpin, hubungkan adapter lokal, bagikan pekerjaan, dan tinjau proposal otomatisasi langsung di editor alur."
locale: "id"
canonicalId: "omnitron/studio"
canonicalSha256: "a484844c7120eae1"
---

# Agent Studio dan otomatisasi {#agent-studio-and-automation}

:::info{title="Ketersediaan"}
Omnitron 0.4.15 mencakup ruang tim, konektor langganan lokal, editor alur visual, dan pemula proyek yang dapat Anda tinjau sebelum pembuatan. Delegasi agen lintas-pengendali, klien seluler native, dan operasi perangkat merupakan target desain. [Catatan rilis](../community/changelog.md)
:::

Titik masuk `@omnitron-dev/omnitron/studio/mcp` mengekspos `openStudioMcp` untuk endpoint alat lokal yang cakupannya terbatas pada satu giliran. Konektor menyediakan fungsi pemanggilan dan sinyal pembatalan. Ruang dan giliran yang didelegasikan menentukan permintaan mana yang diotorisasi. [Indeks API](../reference/api-index.mdx)

## Bekerja dengan tim {#team-room}

Buka **Agent Studio → New team** di ruang kerja proyek. Beri nama ruang tersebut. Pilih pemimpin yang mendukung alat ruang dan tentukan penyedia lain mana yang boleh berpartisipasi. Tetapkan jumlah maksimum anggota, jumlah delegasi, dan tingkat biaya. Anda dapat memeriksa tim yang masih kosong sebelum mengirim pesan pertama.

Hubungkan adapter yang terpasang dengan `omnitron studio connect <project> --account <id> --provider <name>`. Studio menampilkan perintah untuk akun dan ruang kerja yang dipilih. Jalankan `omnitron studio doctor` di pengendali untuk memeriksa ketersediaannya. Instalasi Codex dan Claude Code yang sudah masuk dan didukung dapat memimpin ruang. Antigravity dapat menyelesaikan penugasan menggunakan adapter headless ketatnya. Pemeriksaan Kimi bawaan melaporkan apakah suatu instalasi tersedia. Menjalankan Kimi di dalam ruang memerlukan konektor yang memenuhi syarat untuk instalasi tersebut.

Untuk menghubungkan layanan inferensi Anda sendiri, jalankan konektor di pengendali di bawah wewenang administratornya. Konektor memanggil `OmnitronStudio.connectAdapter` dan mengiklankan modelnya untuk satu akun Console dan proyek dengan nama seperti `example.org/research`. Pilih konektor tersebut sebagai pemimpin apabila menyediakan alat ruang, atau aktifkan di bawah **Team limits → Allowed adapters** sebelum menugaskannya pekerjaan. Tim yang sudah ada tetap mempertahankan penyedia yang disetujui saat konektor baru bergabung.

| Anda ingin | Tempat melakukannya | Yang dapat Anda verifikasi |
| --- | --- | --- |
| Mengirim pertanyaan ke satu anggota | Pilih penerima di **Chat** | Jurnal mencantumkan pengirim, penerima, dan hasil penyedia |
| Membagi pekerjaan di antara dua model | **Members → Add member**, lalu **Tasks**, atau minta pemimpin untuk mendelegasikan | Penugasan independen, status, dan hasil yang dikembalikan |
| Menyimpan batasan yang disepakati | **Memory → Add note** | Penulis dan revisi, termasuk konflik jika seseorang mengedit catatan lebih dulu |
| Mengubah saran menjadi otomatisasi | **Flows → Open in flow editor** | Ruang kerja asli, grafik yang dapat diedit, contoh peristiwa, dan pengiriman yang diusulkan |

Pemimpin dapat memeriksa katalog model yang terhubung dan meminta pengendali merekrut spesialis yang memenuhi syarat. Pemilihan model mematuhi batas penyedia dan harga pada ruang. Nama model yang diiklankan oleh konektor saja tidak memberikan informasi mengenai biaya atau kemampuannya. Setelah pekerja yang ditugaskan selesai, hasilnya tersedia bagi pemimpin untuk disintesis dalam percakapan penyedia aslinya.

Rekan tim dapat membaca giliran dan catatan yang dibagikan secara eksplisit. Langganan lokal, percakapan penyedia, dan sesi operator tetap bersifat pribadi. Untuk menyerahkan proposal kepada administrator lain, pilih **Submit for administrator review** di dalam ruang dan salin tautan tinjauannya. Tautan tersebut membuka grafik bersama di ruang kerja proyek. Administrator dapat memeriksa parameter dan contoh dampaknya sebelum aktivasi. [Buat alur ruang disk](./flows.md)

### CLI konektor lokal, kebijakan model, dan adapter kustom {#studio-cli-and-model-policy}

Periksa CLI penyedia yang terpasang dan hubungkan adapter langganan lokal dari
host pengendali:

```bash
omnitron studio doctor [--provider <name>] [--binary <path>]
omnitron studio connect [project] \
  --account <id> --provider <name> \
  [--planning] [--binary <path>] [--model-policy policy.json] [--jobs 2]
```

- **Batas konkurensi dan payload:** `--jobs` menerima `1–8` giliran bersamaan
  (default `1` aktif, `16` dalam antrean). Setiap pesan individual dan cuplikan
  teks terlampir dibatasi hingga `32 KiB`. Giliran yang terhenti menyediakan
  kontrol eksplisit: **Stop turn**, **Retry same request**, dan
  **Withdraw request**.
- **Tanggung jawab dan kebijakan pemilihan model:** setiap penugasan Studio
  mendeklarasikan satu tanggung jawab — `analyst` (`general`/`reasoning`),
  `engineer` (`code`), `reviewer` (`reasoning`/`code`), atau `operator`
  (`general`/`reasoning`). Pilihan ini menentukan hasil kerja yang diharapkan
  (`analysis`, `patch`, `review`, `runbook`) dan tidak pernah menggantikan RBAC
  Omnitron. Helper bersama yang aman untuk browser (`assertStudioAssignment`,
  `selectStudioModel`, `studioRoleRequirements`, `studioCatalogFromListing`,
  `createStudioProviderInput`, `studioUsageReport`) mensyaratkan batas atas
  eksplisit `maxPrice` atau `maxCostTier` untuk pemilihan otomatis,
  menyelesaikan seri berdasarkan ID model dalam urutan titik kode,
  mempertahankan penghitung token atau biaya yang tidak tersedia sebagai `null`
  (tidak pernah `0`), dan menolak fallback diam-diam saat percobaan ulang.
- **Adapter penyedia kustom:** proses administrator lokal terhubung melalui
  `UnixSocketTransport`, mengiklankan hingga `32` katalog per akun di bawah ID
  penyedia ber-namespace (seperti `example.org/research`), dan menjalankan
  siklus `connectAdapter` → `nextTurn` → `heartbeat` → `finishTurn` →
  `disconnectAdapter` pada `OmnitronStudio`, sambil melayani alat yang
  cakupannya terbatas pada giliran melalui `openStudioMcp` →
  `OmnitronStudio.teamTool`.

## Coba Agent Studio {#try-agent-studio}

1. Buka **Workspace → Agent Studio** sebagai operator atau administrator. Pilih Codex atau Antigravity. Di bawah **Connection details**, salin perintah koneksi dan jalankan di host daemon sebagai pengguna OS yang memiliki langganan tersebut. Biarkan proses tersebut tetap berjalan.
2. Pilih **Plan a project** di ruang kerja sistem. Jelaskan pekerjaannya dan satu hasil yang dapat Anda amati. Misalnya, “Catat hasil pemeriksaan lokal agar saya dapat memeriksanya besok.” Analis akan menanyakan detail yang kurang, seperti apakah pemeriksaan dijalankan sesuai permintaan atau memerlukan layanan residen.
3. Buka **Review project starter** saat rekomendasi sudah siap. Formulir menampilkan tujuan ruang kerja, dependensi persis, perintah, dampak, dan berkas sumber. Anda dapat mengubah pilihan apa pun. Server menghasilkan tinjauan baru ketika rencana berubah.
4. Administrator dapat memilih **Create project** untuk menulis dan mendaftarkan berkas yang telah ditinjau. README yang dihasilkan menyediakan perintah instalasi dan perintah jalankan pertama. Formulir yang sama tersedia langsung di **Projects**.

Untuk proyek terdaftar yang sudah ada, pilih ruang kerjanya dan buka percakapan di sana. Konektor mendeteksi model dari CLI penyedia yang terpasang. Pilih model secara eksplisit, atau berikan kebijakan yang memenuhi syarat untuk perutean otomatis berdasarkan tugas dan anggaran. Setiap giliran yang selesai mencatat jumlah token yang dilaporkan oleh penyedia. Direktori kerja sementara yang bersifat pribadi memisahkan percakapan dari berkas proyek. **Attach text** menambahkan teks yang dipilih ke prompt yang dapat diedit. Penyedia menerima teks yang dikirimkan melalui akun pelanggan.

[Memilih Xec, Kysera, dan layanan](./projects.md#choose-a-project) menjelaskan secara tepat apa yang dijalankan oleh setiap pemula.

## Mengirim alur ke pengendali lain untuk ditinjau {#peer-flow-review}

Omnitron 0.4.15 menyertakan alur kerja ini. Kedua pengendali harus menghosting **Flows**, dan pengendali pengirim harus sudah mendaftarkan penerima serta menyetujui kunci host SSH-nya.

Transfer menerima grafik tersimpan hingga 64 KiB yang berisi node **Manual input** dan **Local notification**. Transfer ini membagikan nama alur, node, teks notifikasi, dan koneksi. Pesan Studio, memori, dan kredensial penyedia tetap berada di pengendali asal. Untuk proposal Studio pribadi, gunakan **Submit for administrator review** terlebih dahulu agar administrator lokal dapat membuka revisi yang tersimpan.

1. **Administrator pengirim.** Buka alur yang tersimpan di dalam proyeknya dan pilih **Share with a controller**. Pilih node penerima, tinjau grafik, lalu pilih **Prepare public offer**. Berikan penawaran publik tersebut kepada administrator penerima melalui saluran yang sudah Anda tetapkan.
2. **Administrator penerima.** Buka **Flows** di proyek dengan nama yang sama dan pilih stack yang sama jika sumbernya menggunakan stack. Pilih **Receive a flow**, tempel penawaran tersebut, lalu verifikasi ID transfer, registrasi sumber, dan digest grafik bersama pengirim. Pilih **Issue invitation** dan kirimkan kembali undangan publiknya. Undangan ini berlaku selama sepuluh menit dan dapat ditarik kembali dengan **Revoke invitation** hingga draf tiba.
3. **Administrator pengirim.** Tempel undangan tersebut, verifikasi registrasi penerima, dan pilih **Send reviewed graph**. Pengirim memverifikasi instalasi penerbit pada koneksi Netron yang terautentikasi sebelum mengirim grafik terenkripsi. Masing-masing pihak memeriksa registrasi proyeknya sendiri.
4. **Administrator penerima.** Gunakan penawaran asli dengan **Check incoming transfer**, lalu **Open received draft**. Tujuan mencatat satu draf tidak aktif beserta tanda terimanya secara bersamaan. Pratinjau grafik dan setujui aktivasi secara terpisah di bawah sesi lokal. Setiap pengendali kini dapat mengedit dan mengoperasikan salinannya sendiri secara independen.

Jika balasan hilang, buka kembali alur tersimpan asli, pilih node yang sama, tempel undangan asli, dan pilih **Check receipt**. Setelah diterima, transfer akan mengembalikan ID draf tujuan dan revisi pertamanya meskipun terjadi mulai ulang, kedaluwarsa undangan, dan pengeditan berikutnya. Jika pengiriman masih belum terkonfirmasi, simpan undangan asli untuk pemeriksaan berikutnya. Undangan yang dicabut atau kedaluwarsa sebelum digunakan memerlukan penawaran baru.

## Alur kerja dan batasannya saat ini {#the-everyday-experience}

| Alur kerja | Tersedia di 0.4.15 | Yang masih perlu diimplementasikan |
| --- | --- | --- |
| Memulai proyek | Mendiskusikan persyaratan, memeriksa berkas dan dependensi pemula, serta menyetujui pembuatan di Projects | Pengeditan agen di checkout terisolasi dengan penerimaan independen |
| Mengubah proyek yang ada | Membuka ruang Studio proyek, melampirkan teks terpilih, menugaskan peninjau, dan mencatat hasilnya | Menerapkan patch yang diusulkan agen ke working tree |
| Mengotomatiskan operasi | Menggambar grafik, mempratinjau sampel, meninjau revisi, dan memantau tanda terima pengiriman | Mengedit dan mengaktifkan grafik milik pengendali lain dari editor yang sama |
| Mengamati mesh | Memilih node dan mount yang terdaftar, mengamati ruang kosong, dan memeriksa celah setelah terhubung kembali | Memutar ulang sampel yang tidak pernah diterima oleh pengendali pemantau |
| Bekerja dari ponsel | Menggunakan Console yang responsif untuk memantau tugas dan meninjau proposal | Klien seluler native dan operasi perangkat dengan persetujuan |

## Fondasi dan pekerjaan yang tersisa {#implementation-baseline}

Ditinjau terhadap [Omnitron `ea166e5a`](https://github.com/omnitron-dev/omni/commit/ea166e5af56e462941363729ebf381d7412adfa2)
dan [Xec `b2b6aab4`](https://github.com/xec-sh/xec/commit/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78)
pada 16 November 2026. Tabel berikut menjelaskan implementasi historis tersebut. Panduan di atas menjelaskan ruang tim, MCP cakupan giliran, dan kotak masuk alur persisten yang dirilis setelahnya.

| Implementasi yang ada | Penggunaan ulang | Kesenjangan sebelum desain ini dapat dirilis |
| --- | --- | --- |
| [Omnitron PipelineService](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/services/pipeline.service.ts) dan Xec Pipeline | Validasi graf, eksekusi, pembatalan, pemeriksaan revisi, dan catatan run | Hanya pemicu manual; mulai ulang menandai pekerjaan yang belum selesai sebagai terinterupsi; bukan mesin alur kerja sembarang yang tahan lama |
| [Xec Workflow](https://github.com/xec-sh/xec/blob/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78/packages/ops/src/workflow/index.ts) | Penerusan data, pengurutan dependensi, dan cakupan perintah yang dimiliki | Status tugas disimpan di memori; callback JavaScript tidak otomatis dapat diputar ulang |
| Operasi rilis dan pencadangan Omnitron | Rencana bercakupan, identitas artefak, jurnal operasi terpilih, dan rekonsiliasi | Belum ada kontrak exactly-once universal untuk efek eksternal sembarang |
| Netron, Titan, dan Access | Primitif komunikasi, siklus hidup, prinsipal, dan kebijakan | Delegasi agen cakupan run dan penegakan kebijakan di setiap batas alat |
| [MCP bridge](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/mcp/mcp-bridge.ts) | Alat operator lokal yang sudah ada | Siklus hidup protokol, validasi, pembatalan, dan konkurensi terbatas memerlukan kualifikasi sebelum digunakan sebagai broker agen terbatas |
| Prism dan Lumen | UI bersama, dokumentasi interaktif, pencarian lokal, dan publikasi statis | Renderer seluler native dan penyusunan visual untuk operasi alur kerja tambahan |

MCP bridge pada revisi tersebut mengiklankan protokol dan versi lama yang tetap,
mengirimkan notifikasi inisialisasi sendiri, dan mengabaikan notifikasi pembatalan.
Akses operator lokal yang sudah ada tidak boleh direpresentasikan sebagai identitas
agen yang di-sandbox. [Desain keamanan agen](./agents.md) tetap menjadi otoritas
untuk delegasi dan isolasi; dokumen ini menambahkan semantik pembuatan, federasi,
dan alur kerja tanpa mendefinisikan sistem izin kedua.

## Referensi koordinasi dan otomasi {#reference-systems}

| Referensi | Masukan desain yang berguna | Keputusan Omnitron |
| --- | --- | --- |
| [Arsitektur T3 Code](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/overview.md) | Ruang kerja milik server, status klien bersama, penanganan intensi transaksional dan efek | Pertahankan batas-batas ini; gunakan Netron/Titan dan model operasi yang sudah ada |
| [Runtime koneksi T3](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/connection-runtime.md) | Satu siklus hidup koneksi per lingkungan; pisahkan kesehatan transport dari kesegaran data | Tempatkan sinkronisasi bersama di lapisan klien Netron, bukan di masing-masing tampilan |
| [Impeccable](https://impeccable.style/docs/) | Konteks produk, konteks sistem desain, kritik terfokus, dan pemeriksaan desain deterministik | Panduan kualitas bawaan berversi ditambah pemeriksaan independen; kritik subjektif tetap diberi label sebagai penilaian |
| [Tim Claude Code](https://code.claude.com/docs/en/agent-teams) | Satu pemimpin, rekan tim bernama, daftar tugas, dan pesan bertarget | Setiap anggota ruang dapat menggunakan adaptor lokal dan percakapan penyedia yang berbeda |
| [Orkestrasi agen OpenAI](https://openai.github.io/openai-agents-python/multi_agent/) | Seorang manajer dapat tetap memegang tanggung jawab sementara spesialis bekerja | Kumpulkan hasil dari grup penugasan ke dalam satu tindak lanjut untuk pemimpin yang sama |
| [Tim selektor AutoGen](https://microsoft.github.io/autogen/stable/user-guide/agentchat-user-guide/selector-group-chat.html) dan [Google ADK](https://google.github.io/adk-docs/agents/multi-agents/) | Pemilihan peran dan terminasi eksplisit | Ikat partisipasi ke katalog terverifikasi dan batasi pekerjaan turunan per permintaan operator |
| [Konsep Node-RED](https://nodered.org/docs/user-guide/concepts) | Alur berbasis pesan, sub-alur yang dapat digunakan ulang, dan komposisi yang mudah dipahami | Port bertipe serta persistensi, backpressure, dan kebijakan efek yang eksplisit |
| [Mode antrean n8n](https://docs.n8n.io/hosting/scaling/queue-mode/) | Pisahkan ingress, pekerjaan dalam antrean, dan worker | Antrean proyek terbatas dan penerimaan eksplisit; eksekusi tetap berada di Xec |
| [Flowise Agentflow](https://docs.flowiseai.com/using-flowise/agentflowv2) | Langkah agen eksplisit, status alur, dan keputusan manusia | Langkah agen menggunakan kontrak tugas dan verifikator yang sama dengan titik masuk lainnya |
| [Eksekusi Temporal](https://docs.temporal.io/workflow-execution) dan [aksi Restate](https://docs.restate.dev/foundations/actions) | Transisi status tahan lama dan hasil eksternal yang tercatat | Adopsi semantik ketahanan (durability) eksplisit, tanpa diam-diam menambahkan layanan eksekusi lain |

T3 Code memiliki [klien seluler Expo/React Native](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/mobile/package.json)
yang nyata dan [shell desktop Electron](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/desktop/package.json).
[Analitik produk](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/product-analytics.md)
dan [batas sistem berkas akun server](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/environment-auth.md)-nya
bukanlah nilai default yang diusulkan di sini. Ruang kerja agen Omnitron harus diisolasi
dari akun pengontrol dan proyek lain. Tidak ada layanan analitik vendor yang
diperlukan oleh desain ini.

Ini adalah studi referensi, bukan dependensi yang dipilih untuk disalin. T3 Code
berlisensi [MIT](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/LICENSE).
[Lisensi Apache-2.0](https://github.com/pbakaus/impeccable/blob/d41d9860b0094dcb68030657da63461212835aaa/LICENSE)
dan pemberitahuan milik Impeccable berlaku untuk materi yang digunakan ulang. [n8n](https://github.com/n8n-io/n8n/blob/master/LICENSE.md)
dan [Flowise](https://github.com/FlowiseAI/Flowise/blob/main/LICENSE.md) memiliki
batasan lisensi yang berbeda per komponen. Setiap penggunaan ulang kode memerlukan
tinjauan lisensi per berkas dan mempertahankan pemberitahuan hak cipta.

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
| Netron | Transport bertipe, permintaan terautentikasi, langganan, dan backpressure; protokol eksternal beradaptasi di tepi jaringan |
| Titan dan Access | Siklus hidup layanan, propagasi prinsipal, dan evaluasi kebijakan bersama |
| Xec Core/Ops | Cakupan eksekusi, pembatalan, target, validasi graf, dan primitif eksekusi alur kerja yang dapat digunakan ulang |
| Omnitron | Proyek, penempatan, penerimaan tugas, orkestrasi tahan lama, tanda terima operasi, dan rekonsiliasi spesifik domain |
| Prism | Kontrol workbench yang konsisten, penyuntingan graf, antarmuka tinjauan, aksesibilitas, dan token desain bersama |
| Lumen | Dokumentasi manusia dan agen berversi, contoh, dan panduan rekayasa |
| Kysera/Titan Database | Repositori transaksional dan evolusi skema; tidak ada lapisan persistensi kedua yang ad hoc |

Pertahankan operasi graf deterministik dan semantik tugas portabel di dalam Xec.
Omnitron menyediakan persistensi, prinsipal, dan adaptor sumber daya ke mesin tersebut.
Jangan mengimplementasikan satu penjadwal percobaan ulang untuk kanvas, satu lagi
untuk agen, dan yang ketiga untuk CLI. Jangan menafsirkan skrip Xec sembarang
sebagai alur kerja yang aman untuk diputar ulang: skrip tersebut adalah aktivitas
eksplisit dengan efek yang dideklarasikan.

## Tugas, run, percobaan, dan efek {#task-run-attempt-and-effect}

Sebuah **tugas** (task) memiliki hasil yang diinginkan dan kontrak penerimaan. Sebuah **run**
mengunci satu rencana, snapshot sumber, kebijakan, dan anggaran. Sebuah **percobaan** (attempt)
adalah satu eksekusi dari suatu langkah. Sebuah **efek** (effect) mengidentifikasi satu
perubahan eksternal yang dimaksudkan di seluruh percobaan ulang. Percakapan penyedia
terikat pada sebuah run; percakapan tersebut bukanlah status run yang otoritatif.

Simpan deduplikasi perintah, pemeriksaan revisi yang diharapkan, transisi status,
dan intensi outbox dalam satu transaksi. Seorang worker mengklaim item outbox di
bawah lease dan generasi fencing. Perintah duplikat dengan cakupan aktor dan
digest payload yang sama akan mengembalikan tanda terima aslinya; ID yang sama
dengan payload yang berbeda akan ditolak. Jangan pernah melakukan I/O eksternal
di dalam transaksi tersebut.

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

Pembatalan yang diminta bukan berarti pembatalan yang telah selesai. Kompensasi
adalah operasi baru yang terotorisasi dengan hasilnya sendiri; kompensasi tidak
menghapus riwayat aslinya. Memulihkan sumber tidak membatalkan email, pembayaran,
atau migrasi basis data. Pemulihan harus memeriksa tanda terima penerima sebelum
mencoba ulang efek yang belum terkonfirmasi. Tanpa dukungan idempotensi atau
rekonsiliasi, hentikan proses untuk menunggu keputusan alih-alih menjanjikan
eksekusi exactly-once.

## Catatan tahan lama dan batas protokol {#durable-records}

Berikut ini adalah catatan semantik yang diusulkan, belum menjadi tipe SDK yang
diekspor. Definisikan skema runtime satu kali dan turunkan DTO TypeScript, formulir
CLI, formulir Console, dan adaptor protokol eksternal darinya.

| Catatan | Identitas dan ikatan yang diperlukan |
| --- | --- |
| Kontrak tugas | ID tugas, prinsipal yang bertanggung jawab, revisi kebutuhan, revisi penerimaan, ruang kerja, dan kebijakan data |
| Rencana run | ID run, revisi tugas, digest sumber/artefak, langkah bertipe, target, revisi kebijakan, dan reservasi anggaran |
| Grant | Penerbit, subjek, audiens, delegasi induk, operasi/sumber daya yang diizinkan, masa berlaku, dan generasi pencabutan |
| Keputusan | Digest rencana, aktor, keputusan, masa berlaku, nonce sekali pakai, dan pemisahan tugas yang diperlukan |
| Intensi efek | ID run/langkah/percobaan, ID efek yang stabil, penerima, digest input, dan kelas replay |
| Tanda terima | ID efek, identitas penerima, generasi otoritas, hasil yang diamati, dan referensi bukti |
| Event | ID aliran, urutan terurut, versi skema, ID kausasi/korelasi, dan referensi payload terbatas |
| Bukti | ID kriteria, identitas/versi verifikator, digest artefak/lingkungan, hasil, kelengkapan, dan referensi artefak yang dipertahankan |

Tanda terima tidak dapat membuktikan lebih dari apa yang diamati oleh penerimanya.
Gunakan hasil yang berbeda untuk status diterima (accepted), dimulai (started),
berhasil (succeeded), gagal (failed), dibatalkan (cancelled), dan belum terkonfirmasi
(unconfirmed). Jangan pernah menggabungkan timeout atau balasan yang hilang menjadi
gagal-tanpa-efek. Bilangan bulat terserialisasi, satuan waktu, dan bidang yang tidak
ada/tidak diketahui memiliki skema eksplisit. Pertahankan galat terstruktur dan
diagnostik terbatas tanpa mengirimkan rahasia ke klien.

Protokol awal memerlukan operasi inspeksi (inspect), validasi (validate), persiapan
(prepare), penerimaan (admit), observasi (observe), pembatalan (cancel), rekonsiliasi
(reconcile), dan kompensasi (compensate). Metode baca-saja tidak memulai pekerjaan.
Operasi persiapan mengembalikan efek yang tepat dan persyaratan yang belum
terselesaikan. Operasi penerimaan membandingkan digest yang ditinjau dengan revisi
relevan saat ini secara atomik. Operasi rekonsiliasi mengkueri operasi yang sudah
ada; operasi ini tidak diam-diam membuat run lain.

Simpan status tugas/run, keputusan, tanda terima perintah, dan efek tertunda melalui
abstraksi basis data yang sudah ada. Lease sumber daya dan batasan keunikan melindungi
penerimaan konkuren. Jauhkan log berukuran besar, media, dan artefak dari baris
status aktif; simpan referensi terkontrol beserta metadata retensi dan akses.
Reservasi anggaran bersifat transaksional di seluruh pohon tugas dan dikembalikan
setelah penyelesaian yang terkonfirmasi, bukan berdasarkan perkiraan agen. Cadangkan
kapasitas untuk pemulihan dan diagnostik agar worker yang kelebihan beban tidak
dapat memblokir pembatalannya sendiri.

Langganan dilanjutkan dari urutan per aliran dan memiliki buffer terbatas.
Ketika riwayat telah dipadatkan, kembalikan batas snapshot eksplisit; klien tidak
boleh menggabungkan replay yang tidak lengkap ke dalam proyeksi yang lebih baru.
Pencadangan basis data, pemulihan, dan pemadatan riwayat harus mempertahankan grant
aktif, efek yang belum selesai, dan deduplikasi perintah selama rentang retensi
yang dijanjikan.

## Program visual dan sumber adalah artefak yang sama {#visual-programs-and-source}

Gunakan satu representasi perantara yang berversi dan tervalidasi skema untuk subset alur kerja portabel. Representasi ini berisi ID node yang stabil, port input/output bertipe, edge dependensi, kelas efek, referensi target, batas waktu, kebijakan percobaan ulang dan kompensasi, versi artefak, serta persyaratan sumber daya yang terbatas. Koordinat kanvas merupakan metadata presentasi, bukan makna yang dapat dieksekusi.

Deklarasi TypeScript yang dihasilkan dari subset ini dan editor visual harus melakukan *round-trip* melalui representasi yang sama tanpa kehilangan semantik. Kode TypeScript arbitrer tetap menjadi aktivitas kode tersemat dengan input dan output eksplisit; kode tersebut tidak didekompilasi secara diam-diam menjadi graf yang dapat diedit. Konstruksi yang tidak didukung ditampilkan apa adanya, tidak pernah diaproksimasi.

Node awal: input, transformasi bertipe, cabang, peta paralel terbatas, tugas Xec, operasi Netron, tugas agen, verifikasi, keputusan manusia, pewaktu, dan output. Perulangan memerlukan anggaran iterasi atau waktu. Semantik penggabungan (*join*) membedakan hasil semua, keberhasilan pertama, dan kuorum. Edge kegagalan dan pembatalan bersifat eksplisit. Rahasia (*secret*) menggunakan referensi yang diselesaikan oleh server, tidak pernah menggunakan kolom teks kanvas.

Revisi alur bersifat kekal setelah diterima. Pengeditan membuat revisi baru. Eksekusi yang sedang berjalan tetap mempertahankan definisi yang disematkan. Peningkatan atau migrasi dari eksekusi yang menunggu merupakan operasi yang ditinjau dengan pemeriksaan kompatibilitas skema status. Pemicu cron, webhook, dan peristiwa di masa depan memerlukan kursor yang tahan lama, deduplikasi, kebijakan salah tembak (*misfire policy*), perilaku zona waktu/DST, serta penanganan kelebihan beban sebelum dirilis.

Editor menyediakan daftar langkah yang dapat diakses melalui keyboard dan setara dengan kanvas, kesalahan koneksi bertipe, urungkan/ulangi, *diff* yang mudah dibaca, serta bukti per langkah. Graf berukuran besar memuat detail sesuai permintaan. Perangkat seluler pada awalnya memeriksa dan mengendalikan eksekusi; layar kecil tidak dipaksa untuk mereproduksi kanvas desktop.

[Desain runtime otomasi](./workflow-runtime.md) menentukan semantik data dan kontrol, kontrak konektor, penjadwalan, debugging, dan skenario penerimaan komparatif untuk representasi bersama ini.

## Federasi agen mengikuti otoritas manusia {#agent-federation}

Setiap tugas memiliki manusia yang bertanggung jawab atau prinsipal layanan yang dikelola secara eksplisit. Agen hanya dapat membuat tugas turunan di dalam hibah yang dapat didelegasikan. Tugas turunan menerima irisan dari otoritas induk saat ini, kebijakan proyek, tujuan yang diizinkan, cakupan eksekusi, masa berlaku, dan sisa anggaran. Delegasi tidak dapat meningkatkan izin, mengatur ulang anggaran, atau menyembunyikan garis keturunan.

Setiap domain kepercayaan memvalidasi penerimaannya sendiri. Pesan yang ditandatangani mengikat pengirim, penerima, ID tugas/eksekusi, digest payload, nonce, dan masa berlaku. Pengumuman kapabilitas node jarak jauh menggambarkan kompatibilitas; itu bukan hibah akses. Node yang terdaftar menyematkan identitas dan mempertahankan perlindungan pemutaran ulang (*replay protection*). Perilaku pencabutan dan partisi jaringan bersifat eksplisit: mutasi baru memerlukan otoritas yang dapat diterima saat ini; efek yang sudah diterima memerlukan pembatasan ruang lingkup yang terbatas.

Konkurensi berlaku per ruang kerja, *stack*, atau sumber daya lain yang terdampak. Proyek yang independen berjalan secara bersamaan. Dua agen tidak dapat secara bersamaan mempromosikan revisi yang saling bertentangan dari proyek yang sama. Urutkan kunci secara konsisten dan gunakan *compare-and-set* saat komit; kontensi antrean harus terlihat. Proyek yang macet tidak boleh menahan kunci rilis di seluruh armada.

MCP mengekspos alat, [ACP](https://agentclientprotocol.com/get-started/introduction) mengadaptasi agen pengodean, dan [A2A](https://a2a-protocol.org/latest/specification/) dapat menyediakan interoperabilitas tugas eksternal. Semuanya berakhir di adaptor yang sadar kebijakan. Komunikasi internal tetap menggunakan Netron. Token penyedia, sesi transport, dan kapabilitas Omnitron adalah kredensial yang berbeda; tidak ada yang diteruskan sebagai pengganti satu sama lain.

## Privasi melekat pada setiap edge {#privacy-on-each-edge}

Kode sumber, log, tangkapan layar, konteks model, dan artefak yang dihasilkan membawa pemilik, klasifikasi, dan tujuan yang diizinkan. Kebijakan yang sama berlaku untuk pemanggilan model, delegasi agen, unggahan artefak, pratinjau, dan ekspor dukungan. Ringkasan turunan mempertahankan pembatasan sumbernya kecuali operasi redaksi/deklasifikasi yang sah menetapkan bentuk baru yang diizinkan.

Model lokal dan inferensi yang dihosting secara privat adalah target kelas satu. Model cloud merupakan pilihan *egress* yang disengaja yang menampilkan penyedia, endpoint, dan cakupan konten. Kegagalan model lokal tidak pernah mengekspor tugasnya secara diam-diam ke penyedia cloud. Output model dianggap tidak tepercaya meskipun inferensi berjalan secara lokal.

*Worker* agen menerima ruang kerja berlingkup dan alat yang diperantarai, bukan soket Unix daemon, soket Docker, direktori *home* host, atau penyimpanan kredensial yang diwariskan. Akses shell tanpa batas sebagai akun pengendali akan meniadakan izin proyek logis. Tolak *mount* host dan *egress* yang tidak dideklarasikan di lingkungan *worker* yang sebenarnya; uji jalur pelolosan melalui symlink, proses turunan, dan jaringan. Dukungan isolasi OS dan kontainer harus dilaporkan per platform.

## Web, desktop, dan seluler {#clients-and-devices}

Bagikan skema protokol, sinkronisasi, status domain yang dinormalisasi, ID perintah, dan semantik kesalahan. Berikan setiap lingkungan satu pemilik koneksi dengan percobaan ulang terbatas serta pemulihan *replay/snapshot*. Klien menampilkan kesehatan koneksi dan kesegaran data secara terpisah. Beralih lingkungan tidak pernah beralih kembali secara diam-diam ke node lain.

Web dan desktop menggunakan Prism/MUI. Perender seluler natif harus berbagi token dan kontrak interaksi Prism sambil menggunakan kontrol platform natif; komponen DOM MUI bukan komponen React Native. Ekstrak perilaku bersama sebelum membuat perender terpisah. Evaluasi *shell* desktop dengan persyaratan waktu mulai, memori, pembaruan, dan *sandbox* yang terukur, alih-alih memilihnya demi merek.

Eksekusi di sisi server tetap bertahan saat klien ditutup atau dalam mode tidur. Klien offline dapat membaca status cache yang berlabel dan mengedit draf. Perintah destruktif tidak dimasukkan ke antrean secara diam-diam untuk dijalankan nanti. Persetujuan dari ponsel memvalidasi ulang digest rencana yang persis sama, revisi target, otoritas pemanggil, dan masa berlaku di server.

Notifikasi berisi referensi peristiwa yang buram (*opaque*), bukan kode sumber atau rahasia. *Push* natif melalui APNs/FCM memperkenalkan layanan platform dan paparan metadata; jadikan fitur ini opsional dan jelaskan batasannya. Penerapan privat dapat menggunakan langganan latar depan atau rute notifikasi privat yang dikonfigurasi secara eksplisit.

**Mengelola perangkat seluler** berbeda dengan **menggunakan klien seluler**. Pendaftaran dan manifes kapabilitas perangkat menentukan operasi yang diizinkan. Hormati izin OS dan persetujuan pengguna; API iOS, Android, desktop, dan perangkat terkelola tidak menawarkan kontrol yang identik. Operasi perangkat yang tidak didukung tetap tidak tersedia.

## Kecepatan melalui penggunaan ulang bukti {#speed-through-evidence-reuse}

Bukti kualifikasi hanya dapat digunakan ulang untuk artefak, penutupan dependensi (*dependency closure*), versi pemverifikasi, dan lingkungan eksekusi relevan yang persis sama dengan yang diujinya. Simpan identitas tersebut bersama hasilnya dan batalkan validasi hanya untuk subgraf dependensi yang terdampak. Pohon kerja (*working tree*) yang dapat diubah tidak pernah dapat dipertukarkan dengan artefak yang disegel. Pemeriksaan atas otoritas target saat ini, rilis yang dipilih, dan efek yang tidak dapat dibalik tetap dilakukan secara segar saat penerimaan.

Bangun sekali; transfer artefak beralamat konten; gunakan ulang penutupan terpasang yang telah terverifikasi; hindari pemindaian berulang dan penyalinan dependensi. Rencanakan pekerjaan pencadangan berdasarkan mutasi data aktual dan titik pemulihan yang dibutuhkan. Pertahankan kebijakan kesegaran dan konsistensinya; jangan menonaktifkan pencadangan demi mencapai target latensi. Siapkan kandidat sebelum adanya gangguan layanan.

Profil tolok ukur yang diusulkan: satu pengendali lokal, sepuluh proyek independen, 100 eksekusi menunggu, sepuluh *worker* aktif, 10.000 catatan operasi yang disimpan, SSD lokal, serta jalur LAN/WAN yang diukur secara terpisah. Target awal, bukan klaim saat ini:

| Pengukuran | Target penerimaan |
| --- | --- |
| `--help` / `--version` lokal yang di-cache | p95 di bawah 100 ms; tanpa pemindaian pengendali atau pohon paket |
| Menerima operasi lokal yang telah disiapkan | p95 di bawah 250 ms, tidak termasuk input manusia yang diwajibkan secara eksplisit |
| Respons UI terhadap input lokal | p95 di bawah 100 ms; pemrosesan stream tidak boleh memblokir interaksi |
| Menyambung ulang dan memastikan kesegaran di LAN | p95 di bawah 2 s dengan ukuran *snapshot* yang terbatas |
| Interferensi proyek independen | Eksekusi yang terblokir tidak menambah serialisasi global ke penerimaan yang tidak terkait |
| Rilis kecil terkualifikasi, dari kandidat terpasang hingga penerimaan node | Target 1–5 menit, dengan waktu pencadangan, transfer, dan mulai ulang yang terpisah |

Laporkan pengukuran dingin (*cold*) dan hangat (*warm*), ukuran payload, perangkat keras, kegagalan, dan *timeout*. Jangan mengecualikan eksekusi yang gagal atau memindahkan pekerjaan prasyarat ke luar jalur yang dihitung waktunya untuk merekayasa peningkatan.

## Aturan kegagalan dan kompatibilitas {#failure-and-compatibility}

| Situasi | Perilaku yang diwajibkan |
| --- | --- |
| *Worker* menghilang sebelum klaim | *Worker* lain yang memenuhi syarat dapat mengklaim intensi yang tidak berubah |
| *Worker* menghilang setelah pengiriman | Batasi sewanya (*fence lease*); rekonsiliasi ID efek yang stabil sebelum pengiriman ulang |
| Pengendali tidak dapat melakukan komit penerimaan | Tidak ada efek yang boleh dimulai dari permintaan yang belum dikomit tersebut |
| Basis data menjadi tidak tersedia selama pekerjaan berlangsung | Jangan menerima mutasi baru; pertahankan hasil yang teramati untuk rekonsiliasi tanpa merekayasa keberhasilan |
| Sebuah node terpartisi | Batasi pekerjaan yang sudah diterima; jangan mentransfer efek non-idempoten yang sama ke node lain tanpa memagari penerima asli |
| Klien atau model terputus | Pekerjaan milik server dan anggarannya berlanjut sesuai kebijakan; penyambungan ulang transport tidak membuat tugas baru |
| Dua revisi memperebutkan ruang kerja | *Compare-and-set* satu revisi; revisi lainnya menerima konflik dengan persyaratan tinjauan baru |
| Runtime atau skema berubah | Periksa kontrak dan migrasi yang didukung sebelum aktivasi; pertahankan artefak pemulihan yang kompatibel |
| Oracle berubah selama eksekusi | Pertahankan kriteria eksekusi yang disematkan; kebijakan penerimaan baru memerlukan evaluasi baru yang eksplisit |
| Callback tidak dapat dilanjutkan dengan aman | Tandai efeknya sebagai belum terkonfirmasi atau terganggu dan gunakan rekonsiliasi yang dideklarasikan; jangan memutar ulang kode arbitrer |

Gerbang injeksi kesalahan harus mencakup setiap batas antara intensi yang tahan lama, pengiriman, efek eksternal, dan komit tanda terima. Jalankan pengujian tersebut terhadap penerima dan *worker* yang sebenarnya, termasuk respons yang tertunda/berubah urutannya serta pesan duplikat. Pengujian isolasi lintas proyek, pembatalan, pencabutan, dan anggaran juga harus dijalankan dalam kondisi konkurensi. Keberhasilan yang hanya menggunakan *mock* tidak cukup.

## Urutan implementasi dan gerbang rilis {#implementation-order}

1. **Fondasi operasi bersama:** kualifikasikan siklus hidup MCP dan identitas terbatas, pusatkan skema dan tanda terima, tambahkan rekonsiliasi efek yang tahan lama dan penjadwalan berlingkup. Pengujian injeksi kesalahan mendahului akses tulis agen.
2. **Studio proyek:** inspeksi proyek yang sudah ada dan satu templat proyek baru; adaptor model lokal/privat; pengeditan terisolasi, pratinjau, dan penerimaan independen. Gunakan [harness verifikasi](./agent-harness.md) sebagai kontrak eksekusi.
3. **Otomasi visual:** ekspos graf Xec portabel yang sama melalui Prism; CLI dan kanvas menghasilkan revisi kanonis dan hasil yang identik.
4. **Federasi:** tambahkan pengujian penerimaan penerima, reservasi anggaran, pencabutan, dan penyambungan ulang di seluruh node Omnitron yang independen. Tidak ada agen jarak jauh tanpa pembatasan.
5. **Klien:** status web/desktop bersama terlebih dahulu, lalu inspeksi seluler natif, keputusan, dan notifikasi; kontrol perangkat dirilis berdasarkan kapabilitas yang tervalidasi.

Setiap tahap menghasilkan jalur vertikal yang lengkap dengan diagnostik dan pemulihan. Jangan memublikasikan tombol yang belum selesai atau menyembunyikan kontrak server yang hilang di balik pemeriksaan khusus klien. Operasi aplikasi yang sudah ada tetap tersedia selama kapabilitas ini dikembangkan.

## Gagasan untuk dibuktikan, bukan slogan untuk dirilis {#ideas-to-prove}

- **Tinjauan berdasarkan konsekuensi:** tampilkan sumber daya yang terdampak,
  tujuan data, waktu henti, dan efek yang tidak dapat dibatalkan sebelum
  perubahan yang diusulkan dilakukan. Bandingkan model tersebut dengan tanda
  terima operasi aktual setelah eksekusi.
- **Verifikasi ulang selektif:** pelihara graf ketergantungan dari persyaratan ke
  artefak dan bukti, sehingga invarian yang berubah membatalkan secara tepat
  pembuktian yang bergantung padanya. Uji invalidator dengan *edge* yang sengaja
  dilewatkan.
- **Bukti portabel dengan isi privat:** node lain dapat memverifikasi identitas
  artefak dan asal-usul penerimaan tanpa menerima kode sumber mentah atau log.
  Akses ke isi bukti merupakan izin terpisah; tanda tangan membuktikan
  asal-usul, bukan kebenaran klaim verifikator yang berniat jahat.
- **Otonomi yang diperoleh dalam batasan:** evaluasi yang berhasil berulang kali
  dapat merekomendasikan *playbook* yang lebih sempit dan telah disetujui
  sebelumnya. Hal ini tidak pernah memberikan otoritas baru, mengubah
  *oracle*, atau menaikkan anggaran dengan sendirinya.

Ini adalah usulan kombinasi dari teknik-teknik yang sudah mapan. Nilainya harus
diukur terhadap implementasi yang lebih sederhana; kebaruan dan keunggulan
universal tidak diasumsikan.

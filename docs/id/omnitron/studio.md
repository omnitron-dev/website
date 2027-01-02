---
id: "id/omnitron/studio"
slug: "/id/docs/omnitron/studio"
title: "Agent Studio dan otomatisasi"
description: "Buat tim dengan model pemimpin, hubungkan adaptor lokal, bagikan pekerjaan, dan tinjau usulan otomatisasi langsung di editor alur."
locale: "id"
canonicalId: "omnitron/studio"
canonicalSha256: "66d632bab9451b8b"
---

# Agent Studio dan otomatisasi {#agent-studio-and-automation}

:::info{title="Ketersediaan"}
Omnitron 0.4.15 mencakup ruang tim, konektor langganan lokal, editor alur visual, dan starter proyek yang dapat Anda tinjau sebelum dibuat. Delegasi agen lintas-pengendali, klien seluler native, dan operasi perangkat merupakan target desain. [Catatan rilis](../community/changelog.md)
:::

Titik masuk `@omnitron-dev/omnitron/studio/mcp` mengekspos `openStudioMcp` untuk titik akhir alat lokal dengan cakupan giliran. Konektor menyediakan fungsi pemanggilan dan sinyal pembatalan. Ruang beserta giliran yang didelegasikan menentukan permintaan mana yang diotorisasi. [Indeks API](../reference/api-index.mdx)

## Bekerja dengan tim {#team-room}

Buka **Agent Studio → New team** di ruang kerja proyek. Beri nama ruang tersebut. Pilih pemimpin dengan dukungan alat ruang dan pilih penyedia lain mana yang dapat berpartisipasi. Tetapkan jumlah anggota maksimum, jumlah delegasi, dan tingkat biaya. Anda dapat memeriksa tim yang masih kosong sebelum mengirim pesan pertama.

Hubungkan adaptor yang terpasang dengan `omnitron studio connect <project> --account <id> --provider <name>`. Studio menampilkan perintah untuk akun dan ruang kerja yang dipilih. Jalankan `omnitron studio doctor` di pengendali untuk memeriksa ketersediaannya. Codex dan instalasi Claude Code yang masuk serta didukung dapat memimpin ruang. Antigravity dapat menyelesaikan penugasan menggunakan adaptor headless ketatnya. Pemeriksaan bawaan Kimi melaporkan apakah instalasi tersedia. Menjalankan Kimi di dalam ruang memerlukan konektor yang memenuhi syarat untuk instalasi tersebut.

Untuk menghubungkan layanan inferensi Anda sendiri, jalankan konektor di pengendali di bawah otoritas administratornya. Konektor memanggil `OmnitronStudio.connectAdapter` dan mengiklankan modelnya untuk satu akun Console dan proyek dengan nama seperti `example.org/research`. Pilih konektor tersebut sebagai pemimpin jika menyediakan alat ruang, atau aktifkan di bawah **Team limits → Allowed adapters** sebelum memberinya tugas. Tim yang sudah ada tetap mempertahankan penyedia yang disetujui saat konektor baru tiba.

| Anda ingin | Tempat melakukannya | Yang dapat Anda verifikasi |
| --- | --- | --- |
| Mengirim pertanyaan ke satu anggota | Pilih penerima di **Chat** | Jurnal mencantumkan pengirim, penerima, dan hasil penyedia |
| Membagi pekerjaan antara dua model | **Members → Add member**, lalu **Tasks**, atau minta pemimpin untuk mendelegasikan | Penugasan independen, status, dan hasil yang dikembalikan |
| Mempertahankan batasan yang disepakati | **Memory → Add note** | Penulis dan revisi, termasuk konflik jika seseorang mengedit catatan terlebih dahulu |
| Mengubah saran menjadi otomatisasi | **Flows → Open in flow editor** | Ruang kerja asli, grafik yang dapat diedit, contoh peristiwa, dan usulan pengiriman |

Pemimpin dapat memeriksa katalog model yang terhubung dan meminta pengendali untuk merekrut spesialis yang memenuhi syarat. Pemilihan model mematuhi batas penyedia dan harga ruang. Nama model yang diiklankan oleh konektor saja tidak memberikan informasi apa pun tentang biaya atau kemampuannya. Ketika pekerja yang ditugaskan selesai, hasilnya tersedia bagi pemimpin untuk disintesis di dalam percakapan penyedia aslinya.

Rekan tim dapat membaca giliran dan catatan yang dibagikan secara eksplisit. Langganan lokal, percakapan penyedia, dan sesi operator tetap bersifat pribadi. Untuk menyerahkan usulan ke administrator yang berbeda, pilih **Submit for administrator review** di dalam ruang dan salin tautan tinjauannya. Tautan tersebut membuka grafik bersama di ruang kerja proyek. Administrator dapat memeriksa parameter dan contoh efeknya sebelum aktivasi. [Buat alur ruang disk](./flows.md)

### CLI konektor lokal, kebijakan model, dan adaptor kustom {#studio-cli-and-model-policy}

Periksa CLI penyedia yang terpasang dan hubungkan adaptor langganan lokal dari host pengendali:

```bash
omnitron studio doctor [--provider <name>] [--binary <path>]
omnitron studio connect [project] \
  --account <id> --provider <name> \
  [--planning] [--binary <path>] [--model-policy policy.json] [--jobs 2]
```

- **Batas konkurensi dan payload:** `--jobs` menerima `1–8` giliran bersamaan
  (bawaan `1` aktif; total `16` giliran tertunda per konektor, menghitung yang sedang
  berjalan maupun yang mengantre). Masing-masing pesan dan cuplikan teks
  terlampir dibatasi hingga `32 KiB`. Giliran yang terganggu menyediakan kontrol eksplisit:
  **Stop turn**, **Retry same request**, dan **Withdraw request**.
- **Tanggung jawab dan kebijakan pemilihan model:** setiap penugasan Studio
  mendeklarasikan satu tanggung jawab — `analyst` (`general`/`reasoning`), `engineer`
  (`code`), `reviewer` (`reasoning`/`code`), atau `operator` (`general`/`reasoning`).
  Hal ini menentukan hasil kerja yang diharapkan (`analysis`, `patch`, `review`,
  `runbook`) dan tidak pernah menggantikan RBAC Omnitron. Fungsi pembantu bersama yang aman
  untuk browser yang diekspor dari `@omnitron-dev/omnitron/dto/services`
  (`assertStudioAssignment`, `selectStudioModel`, `studioRoleRequirements`,
  `studioCatalogFromListing`, `createStudioProviderInput`, `studioUsageReport`)
  mensyaratkan batas atas `maxPrice` atau `maxCostTier` yang eksplisit untuk pemilihan
  otomatis, menyelesaikan seri berdasarkan ID model dalam urutan code-point, mempertahankan
  penghitung token atau biaya yang tidak ada sebagai `null` (tidak pernah `0`), dan menolak fallback diam-diam saat percobaan ulang.
- **Adaptor penyedia kustom:** proses administrator lokal terhubung melalui
  `UnixSocketTransport`, mendaftarkan hingga `32` penyedia terhubung per ruang kerja
  Studio (dicakup oleh akun, proyek, dan direktori) dengan
  ID penyedia ber-namespace (seperti `example.org/research`), dan menjalankan
  loop `connectAdapter` → `nextTurn` → `heartbeat` → `finishTurn` →
  `disconnectAdapter` pada `OmnitronStudio`, sambil menyajikan alat bercakupan giliran melalui
  `openStudioMcp` → `OmnitronStudio.teamTool`.

## Coba Agent Studio {#try-agent-studio}

1. Buka **Workspace → Agent Studio** sebagai operator atau administrator. Select tidak digunakan: Pilih Codex atau Antigravity. Di bawah **Connection details**, salin perintah koneksi dan jalankan di host daemon sebagai pengguna OS yang memiliki langganan tersebut. Biarkan proses tersebut tetap berjalan.
2. Pilih **Plan a project** di ruang kerja sistem. Jelaskan pekerjaannya dan satu hasil yang dapat Anda amati. Misalnya, “Catat hasil pemeriksaan lokal agar saya dapat memeriksanya besok.” Analis akan menanyakan detail yang kurang, seperti apakah pemeriksaan berjalan sesuai permintaan atau memerlukan layanan residen.
3. Buka **Review project starter** saat rekomendasi sudah siap. Formulir menampilkan tujuan ruang kerja, dependensi persis, perintah, efek, dan file sumber. Anda dapat mengubah pilihan apa pun. Server menghasilkan tinjauan baru ketika rencana berubah.
4. Administrator dapat memilih **Create project** untuk menulis dan mendaftarkan file yang telah ditinjau. README yang dihasilkan memberikan perintah instalasi dan eksekusi pertama. Formulir yang sama tersedia langsung di **Projects**.

Untuk proyek terdaftar yang sudah ada, pilih ruang kerjanya dan buka percakapan di sana. Konektor menemukan model dari CLI penyedia yang terpasang. Pilih model secara eksplisit, atau berikan kebijakan yang memenuhi syarat untuk perutean otomatis berdasarkan tugas dan anggaran. Setiap giliran yang selesai mencatat jumlah token yang dilaporkan penyedia. Direktori kerja sementara pribadi memisahkan percakapan dari file proyek. **Attach text** menambahkan teks yang dipilih ke prompt yang dapat diedit. Penyedia menerima teks yang dikirimkan melalui akun pelanggan.

[Memilih Xec, Kysera, dan layanan](./projects.md#choose-a-project) menjelaskan secara tepat apa yang dijalankan setiap starter.

## Kirim alur ke pengendali lain untuk ditinjau {#peer-flow-review}

Omnitron 0.4.15 menyertakan alur kerja ini. Kedua pengendali harus meng-host **Flows**, dan pengendali pengirim harus sudah mendaftarkan penerima serta menyetujui kunci host SSH-nya.

Transfer menerima grafik tersimpan hingga 64 KiB yang berisi node **Manual input** dan **Local notification**. Transfer ini membagikan nama alur, node, teks notifikasi, dan koneksi. Pesan Studio, memori, dan kredensial penyedia tetap berada di pengendali asal. Untuk usulan Studio pribadi, gunakan **Submit for administrator review** terlebih dahulu agar administrator lokal dapat membuka revisi tersimpan tersebut.

1. **Administrator pengirim.** Buka alur tersimpan di proyeknya dan pilih **Share with a controller**. Pilih node penerima, tinjau grafiknya, lalu pilih **Prepare public offer**. Berikan penawaran publik tersebut kepada administrator penerima melalui saluran yang telah Anda tetapkan.
2. **Administrator penerima.** Buka **Flows** di proyek dengan nama yang sama dan pilih stack yang sama jika sumber menggunakannya. Pilih **Receive a flow**, tempelkan penawaran tersebut, lalu verifikasi ID transfer, registrasi sumber, dan ringkasan grafik bersama pengirim. Pilih **Issue invitation** dan kembalikan undangan publik tersebut. Undangan ini berlaku selama sepuluh menit dan dapat ditarik kembali dengan **Revoke invitation** hingga draf tiba.
3. **Administrator pengirim.** Tempelkan undangan tersebut, verifikasi registrasi penerima, dan pilih **Send reviewed graph**. Pengirim memverifikasi instalasi penerbit pada koneksi Netron yang terautentikasi sebelum mengirim grafik terenkripsi. Setiap pihak memeriksa registrasi proyeknya sendiri.
4. **Administrator penerima.** Gunakan penawaran asli dengan **Check incoming transfer**, lalu **Open received draft**. Tujuan mencatat satu draf tidak aktif beserta tanda terimanya secara bersamaan. Pratinjau grafiknya dan setujui aktivasi secara terpisah di bawah sesi lokal. Setiap pengendali kini dapat mengedit dan mengoperasikan salinannya sendiri secara independen.

Jika balasan hilang, buka kembali alur tersimpan asli, pilih node yang sama, tempelkan undangan asli, dan pilih **Check receipt**. Setelah diterima, transfer akan mengembalikan ID draf tujuan pertama dan revisinya di sepanjang mulai ulang, kedaluwarsa undangan, dan pengeditan berikutnya. Jika pengiriman masih belum terkonfirmasi, simpan undangan asli untuk pemeriksaan berikutnya. Undangan yang dicabut atau kedaluwarsa tanpa digunakan memerlukan penawaran baru.

## Alur kerja dan batasannya saat ini {#the-everyday-experience}

| Alur kerja | Tersedia di 0.4.15 | Yang masih memerlukan implementasi |
| --- | --- | --- |
| Memulai proyek | Mendiskusikan persyaratan, memeriksa file dan dependensi starter, serta menyetujui pembuatan di Projects | Pengeditan agen di checkout terisolasi dengan penerimaan independen |
| Mengubah proyek yang ada | Membuka ruang Studio-nya, melampirkan teks yang dipilih, menugaskan peninjau, dan mencatat hasilnya | Menerapkan patch yang diusulkan agen ke working tree |
| Mengotomatiskan operasi | Menggambar grafik, mempratinjau contoh, meninjau revisi, dan mengikuti tanda terima pengiriman | Mengedit dan mengaktifkan grafik pengendali lain dari editor yang sama |
| Mengamati mesh | Memilih node terdaftar dan mount, mengamati ruang kosong, serta memeriksa celah setelah terhubung kembali | Memutar ulang sampel yang tidak pernah diterima oleh pengendali pemantau |
| Bekerja dari ponsel | Menggunakan Console yang responsif untuk mengikuti tugas dan meninjau usulan | Klien seluler native dan operasi perangkat yang disetujui |

## Fondasi dan pekerjaan yang tersisa {#implementation-baseline}

Ditinjau terhadap [Omnitron `ea166e5a`](https://github.com/omnitron-dev/omni/commit/ea166e5af56e462941363729ebf381d7412adfa2)
dan [Xec `b2b6aab4`](https://github.com/xec-sh/xec/commit/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78)
pada 16 November 2026. Tabel berikut menjelaskan implementasi historis tersebut. Panduan di atas menjelaskan ruang tim, MCP cakupan giliran (*turn-scoped MCP*), dan kotak masuk alur persisten (*persistent flow inbox*) yang dirilis setelahnya.

| Implementasi yang ada | Penggunaan ulang | Celah sebelum desain ini dapat dirilis |
| --- | --- | --- |
| [Omnitron PipelineService](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/services/pipeline.service.ts) dan Xec Pipeline | Validasi graf, eksekusi, pembatalan, pemeriksaan revisi, dan catatan eksekusi | Hanya pemicu manual; mulai ulang menandai pekerjaan yang belum selesai sebagai terinterupsi; bukan mesin alur kerja (*workflow engine*) arbitrer yang tahan lama (*durable*) |
| [Xec Workflow](https://github.com/xec-sh/xec/blob/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78/packages/ops/src/workflow/index.ts) | Pengiriman data, pengurutan dependensi, dan cakupan perintah yang dimiliki | State tugas disimpan di memori; callback JavaScript tidak otomatis dapat diputar ulang (*replayable*) |
| Operasi rilis dan pencadangan Omnitron | Rencana bercakupan, identitas artefak, jurnal operasi terpilih, dan rekonsiliasi | Tidak ada kontrak *exactly-once* universal untuk efek eksternal arbitrer |
| Netron, Titan, dan Access | Primitif komunikasi, siklus hidup, principal, dan kebijakan | Delegasi agen bercakupan eksekusi (*run-scoped*) dan penegakan di setiap batas alat |
| [Jembatan MCP](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/mcp/mcp-bridge.ts) | Alat operator lokal yang sudah ada | Siklus hidup protokol, validasi, pembatalan, dan konkurensi terbatas memerlukan kualifikasi sebelum digunakan sebagai broker agen terbatas |
| Prism dan Lumen | UI bersama, dokumentasi interaktif, pencarian lokal, dan publikasi statis | Perender seluler native dan penulisan visual untuk operasi alur kerja tambahan |

Jembatan MCP pada revisi tersebut mengumumkan protokol dan versi lama yang tetap,
mengirim notifikasi inisialisasi sendiri, dan mengabaikan notifikasi pembatalan.
Akses operator lokal yang ada tidak boleh direpresentasikan sebagai identitas agen
yang di-*sandbox*. [Desain keamanan agen](./agents.md) tetap menjadi otoritas
untuk delegasi dan isolasi; dokumen ini menambahkan semantik pembuatan, federasi,
dan alur kerja tanpa mendefinisikan sistem izin kedua.

## Referensi koordinasi dan otomatisasi {#reference-systems}

| Referensi | Masukan desain yang berguna | Keputusan Omnitron |
| --- | --- | --- |
| [Arsitektur T3 Code](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/overview.md) | Ruang kerja milik server, state klien bersama, intent transaksional, dan penanganan efek | Pertahankan batas-batas ini; gunakan Netron/Titan dan model operasi yang sudah ada |
| [Runtime koneksi T3](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/connection-runtime.md) | Satu siklus hidup koneksi per lingkungan; pisahkan kesehatan transpor dari kesegaran data | Letakkan sinkronisasi bersama di lapisan klien Netron, bukan di masing-masing tampilan |
| [Impeccable](https://impeccable.style/docs/) | Konteks produk, konteks sistem desain, kritik terfokus, dan pemeriksaan desain deterministik | Panduan kualitas terversi bawaan ditambah pemeriksaan independen; kritik subjektif tetap berlabel penilaian |
| [Tim Claude Code](https://code.claude.com/docs/en/agent-teams) | Satu pemimpin, rekan tim bernama, daftar tugas, dan pesan tertuju | Setiap anggota ruang dapat menggunakan adaptor lokal dan percakapan penyedia yang berbeda |
| [Orkestrasi agen OpenAI](https://openai.github.io/openai-agents-python/multi_agent/) | Seorang manajer dapat mempertahankan tanggung jawab sementara spesialis bekerja | Kumpulkan hasil dari grup penugasan menjadi satu tindak lanjut untuk pemimpin yang sama |
| [Tim pemilih AutoGen](https://microsoft.github.io/autogen/stable/user-guide/agentchat-user-guide/selector-group-chat.html) dan [Google ADK](https://google.github.io/adk-docs/agents/multi-agents/) | Pemilihan peran dan penghentian eksplisit | Ikat partisipasi ke katalog terverifikasi dan batasi pekerjaan turunan per permintaan operator |
| [Konsep Node-RED](https://nodered.org/docs/user-guide/concepts) | Alur berbasis pesan, sub-alur yang dapat digunakan ulang, dan komposisi yang mudah dipahami | Port bertipe serta persistensi, *backpressure*, dan kebijakan efek yang eksplisit |
| [Mode antrean n8n](https://docs.n8n.io/hosting/scaling/queue-mode/) | Pisahkan ingress, pekerjaan yang diantrekan, dan worker | Antrean proyek terbatas dan admisi eksplisit; eksekusi tetap berada di Xec |
| [Flowise Agentflow](https://docs.flowiseai.com/using-flowise/agentflowv2) | Langkah agen eksplisit, state alur, dan keputusan manusia | Langkah agen menggunakan kontrak tugas dan verifikator yang sama dengan titik masuk lainnya |
| [Eksekusi Temporal](https://docs.temporal.io/workflow-execution) dan [aksi Restate](https://docs.restate.dev/foundations/actions) | Transisi state yang tahan lama dan hasil eksternal yang tercatat | Adopsi semantik durabilitas eksplisit, tanpa diam-diam menambahkan layanan eksekusi lain |

T3 Code memiliki [klien seluler Expo/React Native](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/mobile/package.json) yang nyata
dan [shell desktop Electron](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/desktop/package.json).
[Analitik produknya](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/product-analytics.md)
dan [batas sistem berkas akun server](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/environment-auth.md)
bukanlah bawaan yang diusulkan di sini. Ruang kerja agen Omnitron harus diisolasi
dari akun pengontrol dan proyek lain. Tidak ada layanan analitik vendor yang
diperlukan oleh desain ini.

Ini adalah studi referensi, bukan dependensi yang dipilih untuk disalin. T3 Code
[berlisensi MIT](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/LICENSE).
[Lisensi Apache-2.0](https://github.com/pbakaus/impeccable/blob/d41d9860b0094dcb68030657da63461212835aaa/LICENSE) milik Impeccable
dan pemberitahuannya berlaku untuk materi yang digunakan ulang. [n8n](https://github.com/n8n-io/n8n/blob/master/LICENSE.md)
dan [Flowise](https://github.com/FlowiseAI/Flowise/blob/main/LICENSE.md) memiliki
batasan lisensi yang berbeda per komponen. Setiap penggunaan ulang kode memerlukan
tinjauan lisensi khusus berkas dan mempertahankan pemberitahuan yang ada.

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
| Netron | Transpor bertipe, permintaan terautentikasi, langganan, dan *backpressure*; protokol eksternal beradaptasi di tepi (*edge*) |
| Titan dan Access | Siklus hidup layanan, propagasi principal, dan evaluasi kebijakan bersama |
| Xec Core/Ops | Cakupan eksekusi, pembatalan, target, validasi graf, dan primitif eksekusi alur kerja yang dapat digunakan ulang |
| Omnitron | Proyek, penempatan, admisi tugas, orkestrasi tahan lama, tanda terima operasi, dan rekonsiliasi spesifik domain |
| Prism | Kontrol workbench yang konsisten, pengeditan graf, permukaan tinjauan, aksesibilitas, dan token desain bersama |
| Lumen | Dokumentasi manusia dan agen yang terversi, contoh, dan panduan rekayasa |
| Kysera/Titan Database | Repositori transaksional dan evolusi skema; tidak ada lapisan persistensi kedua yang bersifat *ad hoc* |

Simpan operasi graf deterministik dan semantik tugas portabel di dalam Xec.
Omnitron menyediakan adaptor persistensi, principal, dan sumber daya ke mesin tersebut.
Jangan mengimplementasikan satu penjadwal percobaan ulang (*retry scheduler*) untuk kanvas,
satu lagi untuk agen, dan yang ketiga untuk CLI. Jangan menafsirkan skrip Xec arbitrer
sebagai alur kerja yang aman untuk diputar ulang: itu adalah aktivitas eksplisit dengan efek yang dideklarasikan.

## Tugas, eksekusi, percobaan, dan efek {#task-run-attempt-and-effect}

Sebuah **tugas** (*task*) memiliki hasil yang diinginkan dan kontrak penerimaan. Sebuah **eksekusi** (*run*) menyematkan satu
rencana, snapshot sumber, kebijakan, dan anggaran. Sebuah **percobaan** (*attempt*) adalah satu eksekusi dari
sebuah langkah. Sebuah **efek** (*effect*) mengidentifikasi satu perubahan eksternal yang dimaksudkan di seluruh percobaan ulang.
Percakapan penyedia dilampirkan pada sebuah eksekusi; percakapan tersebut bukanlah state eksekusi
yang otoritatif.

Simpan deduplikasi perintah, pemeriksaan revisi yang diharapkan, transisi state, dan
intent outbox dalam satu transaksi. Worker mengklaim item outbox di bawah *lease*
dan generasi *fencing*. Perintah duplikat dengan cakupan aktor dan
digest payload yang sama mengembalikan tanda terima aslinya; ID yang sama dengan payload yang berbeda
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
terotorisasi dengan hasilnya sendiri; kompensasi tidak menghapus riwayat aslinya.
Memulihkan sumber tidak membatalkan email, pembayaran, atau migrasi
basis data. Pemulihan harus memeriksa tanda terima penerima sebelum mencoba ulang
efek yang belum terkonfirmasi. Tanpa dukungan idempotensi atau rekonsiliasi, berhentilah untuk
menunggu keputusan daripada menjanjikan eksekusi *exactly-once*.

## Catatan tahan lama dan batas protokol {#durable-records}

Berikut adalah catatan semantik yang diusulkan, bukan tipe SDK yang diekspor saat ini. Definisikan
skema runtime sekali saja, lalu turunkan DTO TypeScript, formulir CLI, formulir Console, dan
adaptor protokol eksternal darinya.

| Catatan | Identitas dan pengikatan yang diperlukan |
| --- | --- |
| Kontrak tugas (*Task contract*) | ID tugas, principal yang bertanggung jawab, revisi persyaratan, revisi penerimaan, ruang kerja, dan kebijakan data |
| Rencana eksekusi (*Run plan*) | ID eksekusi, revisi tugas, digest sumber/artefak, langkah bertipe, target, revisi kebijakan, dan reservasi anggaran |
| Izin (*Grant*) | Penerbit, subjek, audiens, delegasi induk, operasi/sumber daya yang diizinkan, kedaluwarsa, dan generasi pencabutan |
| Keputusan (*Decision*) | Digest rencana, aktor, keputusan, kedaluwarsa, *nonce* sekali pakai, dan pemisahan tugas yang diperlukan |
| Intent efek (*Effect intent*) | ID eksekusi/langkah/percobaan, ID efek stabil, penerima, digest input, dan kelas pemutaran ulang (*replay class*) |
| Tanda terima (*Receipt*) | ID efek, identitas penerima, generasi otoritas, hasil yang diamati, dan referensi bukti |
| Event | ID stream, urutan terurut, versi skema, ID kausasi/korelasi, dan referensi payload terbatas |
| Bukti (*Evidence*) | ID kriteria, identitas/versi verifikator, digest artefak/lingkungan, hasil, kelengkapan, dan referensi artefak yang dipertahankan |

Tanda terima tidak dapat membuktikan lebih dari apa yang diamati penerimanya. Gunakan hasil yang berbeda
untuk diterima (*accepted*), dimulai (*started*), berhasil (*succeeded*), gagal (*failed*), dibatalkan (*cancelled*), dan belum terkonfirmasi (*unconfirmed*). Jangan pernah
menggabungkan *timeout* atau balasan yang hilang menjadi gagal-tanpa-efek. Bilangan bulat yang diserialisasi,
satuan waktu, dan kolom yang tidak ada/tidak diketahui memiliki skema eksplisit. Pertahankan galat
terstruktur dan diagnostik terbatas tanpa mengirim rahasia ke klien.

Protokol awal memerlukan operasi *inspect*, *validate*, *prepare*, *admit*, *observe*, *cancel*,
*reconcile*, dan *compensate*. Metode hanya-baca (*read-only*) tidak memulai pekerjaan.
*Prepare* mengembalikan efek persis dan persyaratan yang belum terselesaikan. *Admit* membandingkan
digest yang ditinjau dengan revisi relevan saat ini secara atomik. *Reconcile*
mengkueri operasi yang sudah ada; ia tidak diam-diam membuat eksekusi lain.

Simpan state tugas/eksekusi, keputusan, tanda terima perintah, dan efek tertunda melalui
abstraksi basis data yang ada. *Lease* sumber daya dan batasan keunikan (*uniqueness constraints*)
melindungi admisi konkuren. Jauhkan log besar, media, dan artefak dari baris
state aktif (*hot state rows*); simpan referensi terkendali beserta metadata retensi dan akses.
Reservasi anggaran bersifat transaksional di seluruh pohon tugas dan dikembalikan setelah
penyelesaian terkonfirmasi, bukan berdasarkan perkiraan agen. Cadangkan kapasitas untuk pemulihan
dan diagnostik agar worker yang kelebihan beban tidak dapat memblokir pembatalannya sendiri.

Langganan dilanjutkan dari urutan per-stream dan memiliki buffer terbatas.
Ketika riwayat telah dipadatkan (*compacted*), kembalikan batas snapshot eksplisit; klien
tidak boleh menggabungkan pemutaran ulang yang tidak lengkap ke dalam proyeksi yang lebih baru. Pencadangan basis data,
pemulihan, dan pemadatan riwayat harus mempertahankan izin (*grant*) aktif, efek
yang belum selesai, dan deduplikasi perintah selama cakrawala retensi yang diumumkan.

## Program visual dan kode sumber adalah artefak yang sama {#visual-programs-and-source}

Gunakan satu representasi perantara yang berversi dan tervalidasi skema untuk subset alur kerja portabel. Representasi ini berisi ID node yang stabil, port input/output bertipe, sisi dependensi, kelas efek, referensi target, batas waktu, kebijakan percobaan ulang dan kompensasi, versi artefak, serta kebutuhan sumber daya yang terbatas. Koordinat kanvas merupakan metadata presentasi, bukan makna yang dapat dieksekusi.

Deklarasi TypeScript yang dihasilkan dari subset ini dan editor visual harus dapat melakukan *round-trip* melalui representasi yang sama tanpa kehilangan semantik. TypeScript arbitrer tetap menjadi aktivitas kode yang disematkan (*pinned*) dengan input dan output eksplisit; kode tersebut tidak didekompilasi secara diam-diam menjadi graf yang dapat diedit. Konstruksi yang tidak didukung ditampilkan apa adanya, tidak pernah diperkirakan.

Node awal: input, transformasi bertipe, cabang (*branch*), peta paralel terbatas (*bounded parallel map*), tugas Xec, operasi Netron, tugas agen, verifikasi, keputusan manusia, pengatur waktu, dan output. Perulangan (*loop*) memerlukan anggaran iterasi atau waktu. Semantik penggabungan (*join*) membedakan hasil semua, keberhasilan pertama, dan kuorum. Sisi kegagalan dan pembatalan bersifat eksplisit. Rahasia (*secret*) menggunakan referensi yang diselesaikan di server, bukan kolom teks kanvas.

Revisi alur bersifat imutabel setelah diterima (*admitted*). Pengeditan membuat revisi baru. Eksekusi yang aktif mempertahankan definisi yang disematkan. Peningkatan atau migrasi eksekusi yang sedang menunggu adalah operasi yang ditinjau dengan pemeriksaan kompatibilitas skema status. Pemicu cron, webhook, dan event di masa depan memerlukan kursor yang tahan lama (*durable*), deduplikasi, kebijakan gagal-picu (*misfire*), perilaku zona waktu/DST, serta penanganan kelebihan beban sebelum dirilis.

Editor menyediakan daftar langkah yang dapat diakses dengan papan ketik yang setara dengan kanvas, kesalahan koneksi bertipe, urungkan/ulangi (*undo/redo*), diff yang mudah dibaca, dan bukti per langkah. Graf berukuran besar memuat detail sesuai permintaan. Perangkat seluler pada awalnya memeriksa dan mengontrol eksekusi; layar kecil tidak dipaksa mereproduksi kanvas desktop.

[Desain runtime otomasi](./workflow-runtime.md) menetapkan semantik data dan kontrol, kontrak konektor, penjadwalan, debugging, dan skenario penerimaan komparatif untuk representasi bersama ini.

## Federasi agen mengikuti otoritas manusia {#agent-federation}

Setiap tugas memiliki manusia yang bertanggung jawab atau *service principal* yang dikelola secara eksplisit. Agen hanya dapat membuat tugas turunan di dalam izin yang dapat didelegasikan. Tugas turunan menerima irisan dari otoritas induk saat ini, kebijakan proyek, tujuan yang diizinkan, cakupan eksekusi, kedaluwarsa, dan sisa anggaran. Delegasi tidak dapat meningkatkan izin, mengatur ulang anggaran, atau menyembunyikan silsilah.

Setiap domain kepercayaan memvalidasi penerimaannya sendiri. Pesan yang ditandatangani mengikat pengirim, penerima, ID tugas/eksekusi, digest payload, nonce, dan kedaluwarsa. Iklan kapabilitas dari node jarak jauh menjelaskan kompatibilitas; itu bukan pemberian akses. Node yang terdaftar menyematkan identitas dan menjaga perlindungan pemutaran ulang (*replay protection*). Perilaku pencabutan dan partisi jaringan bersifat eksplisit: mutasi baru memerlukan otoritas yang valid saat ini; efek yang sudah diterima memerlukan pembatasan (*containment*) yang terukur.

Konkurensi berlaku per ruang kerja, *stack*, atau sumber daya terdampak lainnya. Proyek independen berjalan secara konkuren. Dua agen tidak dapat mempromosikan revisi yang saling bertentangan dari proyek yang sama secara bersamaan. Urutkan kunci (*lock*) secara konsisten dan gunakan *compare-and-set* saat komit; pertentangan antrean harus terlihat. Proyek yang macet tidak boleh menahan kunci rilis di seluruh armada.

MCP mengekspos alat, [ACP](https://agentclientprotocol.com/get-started/introduction) mengadaptasi agen pengkodean, dan [A2A](https://a2a-protocol.org/latest/specification/) dapat menyediakan interoperabilitas tugas eksternal. Semuanya berakhir pada adaptor yang sadar kebijakan. Komunikasi internal tetap menggunakan Netron. Token penyedia, sesi transpor, dan kapabilitas Omnitron adalah kredensial yang berbeda; tidak ada yang diteruskan sebagai pengganti satu sama lain.

## Privasi melekat pada setiap sisi {#privacy-on-each-edge}

Kode sumber, log, tangkapan layar, konteks model, dan artefak yang dihasilkan membawa pemilik, klasifikasi, dan tujuan yang diizinkan. Kebijakan yang sama berlaku untuk pemanggilan model, delegasi agen, unggahan artefak, pratinjau, dan ekspor dukungan. Ringkasan turunan mempertahankan pembatasan sumbernya kecuali operasi redaksi/deklasifikasi yang berwenang menetapkan bentuk baru yang diizinkan.

Model lokal dan inferensi yang di-host secara privat adalah target utama. Model cloud merupakan pilihan *egress* yang disengaja dengan menampilkan penyedia, *endpoint*, dan cakupan konten. Kegagalan model lokal tidak pernah mengekspor tugasnya ke penyedia cloud secara diam-diam. Output model tidak dipercaya meskipun inferensi dijalankan secara lokal.

Pekerja agen (*agent worker*) menerima ruang kerja dengan cakupan terbatas dan alat yang diperantarai (*brokered*), bukan soket Unix daemon, soket Docker, direktori *home* host, atau penyimpanan kredensial yang diwariskan. Akses shell tanpa batas sebagai akun pengendali akan meniadakan izin proyek logis. Tolak *host mount* dan *egress* yang tidak dideklarasikan di lingkungan pekerja yang sebenarnya; uji jalur pelolosan symlink, proses turunan, dan jaringan. Dukungan isolasi OS dan kontainer harus dilaporkan per platform.

## Web, desktop, dan seluler {#clients-and-devices}

Bagikan skema protokol, sinkronisasi, status domain yang dinormalisasi, ID perintah, dan semantik kesalahan. Beri setiap lingkungan satu pemilik koneksi dengan percobaan ulang terbatas dan pemulihan *replay/snapshot*. Klien menampilkan kesehatan koneksi dan kesegaran data secara terpisah. Beralih lingkungan tidak pernah melakukan *fallback* diam-diam ke node lain.

Web dan desktop menggunakan Prism/MUI. Renderer seluler natif harus berbagi token dan kontrak interaksi Prism sambil menggunakan kontrol platform natif; komponen DOM MUI bukanlah komponen React Native. Ekstrak perilaku bersama sebelum membuat renderer terpisah. Evaluasi shell desktop berdasarkan pengukuran startup, memori, pembaruan, dan persyaratan sandbox, bukan memilihnya demi pencitraan merek.

Eksekusi di sisi server tetap bertahan meskipun klien ditutup atau dalam mode tidur. Klien offline dapat membaca status cache yang diberi label dan mengedit draf. Perintah destruktif tidak dimasukkan ke dalam antrean secara diam-diam untuk dieksekusi nanti. Persetujuan dari ponsel memvalidasi ulang digest rencana yang tepat, revisi target, otoritas pemanggil, dan kedaluwarsa di server.

Notifikasi berisi referensi event yang buram (*opaque*), bukan kode sumber atau rahasia. *Push* natif melalui APNs/FCM menghadirkan layanan platform dan paparan metadata; jadikan fitur ini opsional dan jelaskan batasannya. Penerapan privat dapat menggunakan langganan latar depan (*foreground*) atau rute notifikasi privat yang dikonfigurasi secara eksplisit.

**Mengelola perangkat seluler** berbeda dengan **menggunakan klien seluler**. Pendaftaran (*enrollment*) dan manifes kapabilitas perangkat menentukan operasi yang diizinkan. Hormati izin OS dan persetujuan pengguna; API iOS, Android, desktop, dan perangkat terkelola tidak menawarkan kontrol yang identik. Operasi perangkat yang tidak didukung tetap tidak tersedia.

## Kecepatan melalui penggunaan ulang bukti {#speed-through-evidence-reuse}

Bukti kualifikasi hanya dapat digunakan kembali untuk artefak, *dependency closure*, versi pemverifikasi, dan lingkungan eksekusi relevan yang persis sama dengan yang diujinya. Simpan identitas tersebut bersama hasilnya dan batalkan validitas hanya pada subgraf dependensi yang terdampak. *Working tree* yang dapat diubah tidak pernah dapat dipertukarkan dengan artefak yang disegel. Pemeriksaan otoritas target saat ini, rilis yang dipilih, dan efek yang tidak dapat dibatalkan tetap dilakukan secara segar saat penerimaan.

Bangun sekali; transfer artefak beralamat konten (*content-addressed*); gunakan kembali *closure* terpasang yang terverifikasi; hindari pemindaian berulang dan penyalinan dependensi. Rencanakan pekerjaan pencadangan berdasarkan mutasi data aktual dan titik pemulihan yang diperlukan. Pertahankan kebijakan kesegaran dan konsistensinya; jangan menonaktifkan pencadangan demi mencapai target latensi. Siapkan kandidat terlebih dahulu (*stage*) sebelum ada gangguan layanan.

Profil tolok ukur yang diusulkan: satu pengendali lokal, sepuluh proyek independen, 100 eksekusi menunggu, sepuluh pekerja aktif, 10.000 catatan operasi yang disimpan, SSD lokal, dan jalur LAN/WAN yang diukur secara terpisah. Ini adalah target awal, bukan klaim saat ini:

| Pengukuran | Target penerimaan |
| --- | --- |
| `--help` / `--version` lokal dari cache | p95 di bawah 100 ms; tanpa pemindaian pengendali atau pohon paket |
| Menerima operasi lokal yang telah disiapkan | p95 di bawah 250 ms, tidak termasuk input manusia yang diwajibkan secara eksplisit |
| Respons UI terhadap input lokal | p95 di bawah 100 ms; pemrosesan aliran (*stream*) tidak boleh memblokir interaksi |
| Menyambung ulang dan memastikan kesegaran di LAN | p95 di bawah 2 d dengan ukuran *snapshot* terbatas |
| Interferensi proyek independen | Eksekusi yang terblokir tidak menambah serialisasi global pada penerimaan yang tidak terkait |
| Rilis kecil terkualifikasi, dari kandidat terpasang hingga penerimaan node | Target 1–5 menit, dengan waktu pencadangan, transfer, dan mulai ulang yang terpisah |

Laporkan pengukuran dingin (*cold*) dan hangat (*warm*), ukuran payload, perangkat keras, kegagalan, dan batas waktu (*timeout*). Jangan mengecualikan eksekusi yang gagal atau memindahkan pekerjaan prasyarat ke luar jalur yang dihitung waktunya demi merekayasa peningkatan.

## Aturan kegagalan dan kompatibilitas {#failure-and-compatibility}

| Situasi | Perilaku yang diwajibkan |
| --- | --- |
| Pekerja menghilang sebelum klaim | Pekerja lain yang memenuhi syarat dapat mengklaim *intent* yang tidak berubah |
| Pekerja menghilang setelah pengiriman (*dispatch*) | Batasi (*fence*) masa sewanya; rekonsiliasi ID efek yang stabil sebelum mengirim ulang |
| Pengendali tidak dapat mengomit penerimaan | Tidak ada efek yang boleh dimulai dari permintaan yang belum dikomit tersebut |
| Basis data tidak tersedia saat bekerja | Jangan terima mutasi baru; simpan hasil yang diamati untuk rekonsiliasi tanpa merekayasa keberhasilan |
| Node mengalami partisi | Batasi pekerjaan yang sudah diterima; jangan memindahkan efek non-idempoten yang sama ke node lain tanpa membatasi penerima aslinya |
| Klien atau model terputus | Pekerjaan milik server dan anggarannya berlanjut sesuai kebijakan; penyambungan ulang transpor tidak membuat tugas baru |
| Dua revisi bersaing memperebutkan ruang kerja | Lakukan *compare-and-set* pada satu revisi; revisi lainnya menerima konflik dengan persyaratan tinjauan baru |
| Runtime atau skema berubah | Periksa kontrak dan migrasi yang didukung sebelum aktivasi; simpan artefak pemulihan yang kompatibel |
| Oracle berubah selama eksekusi | Pertahankan kriteria eksekusi yang disematkan; kebijakan penerimaan baru memerlukan evaluasi baru yang eksplisit |
| Callback tidak dapat dilanjutkan dengan aman | Tandai efeknya sebagai belum terkonfirmasi atau terhenti dan gunakan rekonsiliasi yang dideklarasikan; jangan memutar ulang kode arbitrer |

Gerbang injeksi kesalahan (*fault-injection*) harus mencakup setiap batas antara *intent* yang tahan lama, pengiriman (*dispatch*), efek eksternal, dan komit tanda terima. Jalankan pengujian tersebut terhadap penerima dan pekerja yang sebenarnya, termasuk respons yang tertunda/berubah urutannya serta pesan duplikat. Pengujian isolasi lintas proyek, pembatalan, pencabutan, dan anggaran juga harus dijalankan dalam kondisi konkurensi. Kelulusan yang hanya menggunakan *mock* tidaklah cukup.

## Urutan implementasi dan gerbang rilis {#implementation-order}

1. **Fondasi operasi bersama:** kualifikasi siklus hidup MCP dan identitas terbatas, sentralisasi skema dan tanda terima, penambahan rekonsiliasi efek yang tahan lama, dan penjadwalan bercakupan terbatas. Pengujian injeksi kesalahan mendahului akses tulis agen.
2. **Studio proyek:** inspeksi proyek yang sudah ada dan satu templat proyek baru; adaptor model lokal/privat; pengeditan terisolasi, pratinjau, dan penerimaan independen. Gunakan [rangkaian verifikasi](./agent-harness.md) sebagai kontrak eksekusi.
3. **Otomasi visual:** ekspos graf Xec portabel yang sama melalui Prism; CLI dan kanvas menghasilkan revisi kanonik dan hasil yang identik.
4. **Federasi:** tambahkan pengujian penerimaan penerima, reservasi anggaran, pencabutan, dan penyambungan ulang di seluruh node Omnitron independen. Tidak ada agen jarak jauh tanpa pembatasan.
5. **Klien:** status web/desktop bersama terlebih dahulu, lalu inspeksi, keputusan, dan notifikasi seluler natif; kontrol perangkat dikirimkan sesuai kapabilitas yang telah divalidasi.

Setiap tahap menghadirkan jalur vertikal lengkap dengan diagnostik dan pemulihan. Jangan memublikasikan tombol yang belum selesai atau menyembunyikan kontrak server yang hilang di balik pemeriksaan sisi klien semata. Operasi aplikasi yang sudah ada tetap tersedia selama kapabilitas ini dikembangkan.

## Ide untuk dibuktikan, bukan slogan untuk dirilis {#ideas-to-prove}

- **Tinjauan berdasarkan konsekuensi:** tampilkan sumber daya yang terdampak,
  tujuan data, waktu henti (*downtime*), dan efek yang tidak dapat dibatalkan
  sebelum perubahan yang diusulkan. Bandingkan model tersebut dengan tanda terima
  operasi aktual setelah eksekusi.
- **Verifikasi ulang selektif:** pelihara graf dependensi dari persyaratan ke
  artefak dan bukti, sehingga invarian yang berubah membatalkan secara tepat
  bukti-bukti yang bergantung padanya. Uji invalidator dengan *edge* yang
  sengaja dilewatkan.
- **Bukti portabel dengan konten privat:** node lain dapat memverifikasi
  identitas artefak dan asal-usul penerimaan tanpa menerima kode sumber mentah
  atau log. Akses ke isi bukti merupakan izin terpisah; tanda tangan
  membuktikan asal-usul, bukan kebenaran klaim verifikator yang berniat jahat.
- **Otonomi yang diperoleh dalam suatu batasan:** evaluasi berhasil yang berulang
  dapat merekomendasikan *playbook* yang lebih sempit dan telah disetujui
  sebelumnya. Hal tersebut tidak pernah memberikan otoritas baru, mengubah
  oracle, atau menaikkan anggaran dengan sendirinya.

Ini merupakan usulan kombinasi dari teknik-teknik yang sudah mapan. Nilainya
harus diukur terhadap implementasi yang lebih sederhana; kebaruan dan keunggulan
universal tidak diasumsikan.

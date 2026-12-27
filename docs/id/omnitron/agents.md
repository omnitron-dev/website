---
id: "id/omnitron/agents"
slug: "/id/docs/omnitron/agents"
title: "Agen dan operasi yang didelegasikan"
description: "Arsitektur dan kriteria penerimaan untuk adaptor penyedia, RBAC yang didelegasikan, bukti pemantauan, dan otomasi terkendali."
locale: "id"
canonicalId: "omnitron/agents"
canonicalSha256: "8435ad3b29a07a46"
---

# Agen dan operasi yang didelegasikan {#agents-and-delegated-operations}

[Panduan Agent Studio](./studio.md#try-agent-studio) membahas adaptor langganan Codex dan Antigravity di Omnitron 0.4.15. Peran Studio menentukan hasil kerja yang diharapkan dari suatu percakapan. Izin infrastruktur tetap menjadi milik operator yang terautentikasi dan diperiksa saat suatu operasi diminta.

Desain ini menentukan identitas infrastruktur yang didelegasikan, worker terisolasi, pengeditan peran kustom, dan pemberian persetujuan tercakup. Kemampuan tersebut memiliki kriteria implementasi dan penerimaan yang terpisah.

Mulailah dengan [model akses saat ini](./access.md), [otomasi Xec](./automation.md), dan [antarmuka pemantauan](./observability.md). Jaga agar integrasi penyedia tetap opsional: menginstal Omnitron tidak boleh memerlukan SDK agen, akun penyedia, atau layanan inferensi.

[Desain pembuatan dan otomasi](./studio.md) menghubungkan kontrak otoritas ini ke penulisan proyek, alur kerja visual, federasi, dan klien seluler. [Harness verifikasi](./agent-harness.md) menetapkan penerimaan yang dilindungi, perbaikan yang tidak bergantung pada model, dan penyelesaian berbasis bukti.

## Batasan dan kepemilikan {#boundaries-and-ownership}

| Lapisan | Tanggung jawab |
| --- | --- |
| `@omnitron-dev/access` | Peran, izin, dan evaluasi kebijakan yang dapat digunakan kembali |
| Titan | Propagasi prinsipal, otorisasi transpor, siklus hidup, metrik, diagnostik, dan primitif pengiriman notifikasi |
| Omnitron | Identitas sumber daya infrastruktur, delegasi, persetujuan, audit, anggaran kueri, dan alur kerja operasional |
| Xec | Eksekusi lokal/jarak jauh, skrip, penjadwalan graf, streaming, dan pembatalan |
| Adaptor penyedia | Autentikasi khusus penyedia, sesi, event model, interupsi, dan penggunaan |
| Aplikasi | Kebijakan domain dan operasi bisnisnya sendiri |

Jangan tambahkan hierarki peran lain ke plugin agen. Prinsipal manusia, layanan, dan agen berbagi mesin kebijakan sambil tetap mempertahankan tipe identitas yang berbeda. Login penyedia mengautentikasi sesi model; hal itu tidak memberikan hak infrastruktur.

## Penyedia Codex {#codex-provider}

OpenAI menyediakan [TypeScript Codex SDK](https://learn.chatgpt.com/docs/codex-sdk) dan [Codex app-server](https://learn.chatgpt.com/docs/app-server). SDK cocok untuk eksekusi thread secara terprogram. App-server adalah adaptor yang ditujukan untuk integrasi Console interaktif yang memerlukan sesi streaming, interupsi, dan event persetujuan. Hasilkan dan sematkan tipe protokolnya dengan versi penyedia yang telah diuji; jangan kaitkan DTO inti Omnitron ke field protokol eksperimental.

Gunakan alat MCP standar melalui broker. Perlakukan alat dinamis eksperimental sebagai kemampuan adaptor opsional. Pengaturan persetujuan penyedia adalah pembatasan tambahan; pengaturan tersebut tidak dapat mengesampingkan penolakan Omnitron.

Utamakan koneksi langganan ChatGPT yang memenuhi syarat jika deployment mendukungnya. [Panduan Sign in with ChatGPT untuk integrasi sumber terbuka](https://developers.openai.com/siwc/token-sharing-open-source) dan [panduan VM yang di-host sendiri](https://developers.openai.com/siwc/self-hosted-vms) menentukan jalur kepemilikan dan pembaruan token yang didukung. Login ChatGPT terkelola milik app-server bukan solusi autentikasi umum untuk produk komersial yang di-host. Evaluasi jalur mitra yang berlaku sebelum menawarkan login langganan pada deployment tersebut.

Tawarkan kredensial API sebagai koneksi eksplisit yang terpisah. Jangan pernah melakukan fallback secara diam-diam ke penggunaan API berbayar saat akses langganan gagal atau mencapai batas. Tampilkan identitas koneksi, ketersediaan penyedia, penggunaan, dan mode penagihan yang berlaku tanpa mengekspos token. Hanya tampilkan angka kuota/penggunaan yang benar-benar dikembalikan oleh penyedia. Ikuti [batasan pratinjau](https://developers.openai.com/siwc/preview-limitations); jangan menyimpulkan kompatibilitas API tanpa batas.

Adaptor mengelola pembaruan token dan perilaku sambung ulang/lanjutkan. Simpan kredensial di vault server, batasi cakupannya pada koneksi dan pemilik, serta jauhkan dari penyimpanan browser, URL, argumen proses, skrip, telemetri, dan bundel dukungan yang diekspor. Pemutusan koneksi harus mencabut atau menghapus kredensial lokal sebagaimana didukung oleh penyedia dan mengakhiri sesi yang terpengaruh. Batasan pencabutan di sisi penyedia harus tetap terlihat.

## Delegasi dalam sistem peran yang ada {#delegation-in-the-existing-role-system}

Prinsipal agen memiliki ID agen, ID pemilik, ID delegasi, dan kedaluwarsa yang tidak dapat diubah. Sebuah run menambahkan ID run dan pemberian izinnya sendiri. Agen tersebut tidak mewarisi identitas Unix-socket, JWT, atau `service_role` milik administrator.

Otoritas efektif adalah irisan dari:

1. Hak dan status akun/sesi pemilik **saat ini**.
2. Binding peran yang dievaluasi untuk prinsipal agen.
3. Cakupan dan kedaluwarsa delegasi eksplisit.
4. Cakupan run yang lebih sempit dan sisa anggaran.
5. Kebijakan organisasi dan persetujuan apa pun yang diperlukan.

Penolakan eksplisit selalu menang. Kebijakan yang hilang, penyimpanan otoritas yang tidak tersedia, sumber daya yang tidak dikenali, pemberian izin yang kedaluwarsa, atau versi kebijakan yang usang akan menolak mutasi. Persetujuan memenuhi persyaratan persetujuan; persetujuan tidak pernah menciptakan izin yang tidak ada dalam irisan tersebut.

Batasan sumber daya menggunakan ID proyek, stack, node, dan aplikasi yang diselesaikan oleh server, bukan filter UI atau awalan jalur yang disediakan pemanggil. Permintaan majemuk ditolak jika ada sumber daya yang diminta berada di luar cakupan; mengembalikan sebagian hasil secara diam-diam dapat menyesatkan analisis. Periksa ulang otoritas saat penerimaan dan setiap panggilan broker yang memerlukan hak istimewa. Cabut stream aktif dan operasi yang diantrekan saat pemilik, binding, atau delegasi berubah. Operasi eksternal yang sedang berjalan memerlukan kebijakan pembatalan atau pembatasan yang terdokumentasi; pencabutan tidak membatalkan efek yang sudah selesai.

### Kelompok izin {#permission-families}

Berikut adalah izin semantik yang diusulkan, untuk dipetakan secara terpusat ke metode RPC alih-alih diimplementasikan sebagai daftar izin khusus penyedia:

| Kelompok | Operasi yang dapat diberikan secara terpisah |
| --- | --- |
| Pemantauan | Baca metrik, kueri log, baca trace, baca kesehatan, baca/berlangganan peringatan |
| Peringatan | Akui, senyapkan dengan kedaluwarsa, selesaikan jika didukung, edit aturan, edit rute pengiriman |
| Otomasi | Baca definisi, buat draf skrip, ajukan tinjauan, setujui, eksekusi revisi yang disetujui, batalkan run yang dimiliki |
| Deployment | Inspeksi, siapkan, aktifkan rilis yang telah ditinjau, rollback rilis bernama |
| Infrastruktur | Inspeksi sumber daya, ubah sumber daya terbatas, buka terminal |
| Akses | Inspeksi pemberian izin sendiri, kelola delegasi, kelola peran |
| Rahasia | Daftar referensi yang diizinkan, selesaikan untuk operasi broker tertentu, rotasi |

Membaca log tidak mengizinkan pembacaan nilai vault. Membuat draf skrip tidak mengizinkan eksekusinya. Menerima peringatan tidak memberi otorisasi perbaikan. Jangan gabungkan SSH tak terbatas, shell arbitrer, atau resolusi rahasia ke dalam peran pemantauan. Perlakukan akses shell sebagai otoritas OS penuh dari identitas targetnya, bukan sebagai tindakan yang dibatasi secara sempit hanya karena metode peluncurannya memiliki pemeriksaan peran.

## Isolasi worker dan broker {#worker-and-broker-isolation}

Jalankan adaptor model/penyedia di worker khusus dengan sistem file terbatas, CPU/memori/waktu jalan yang dibatasi, egress terkendali, dan kredensial broker berumur pendek. Jangan mount Unix socket daemon, Docker socket, direktori SSH host, vault, kredensial basis data produksi, atau direktori home lengkap pengguna. Proses anak biasa bukanlah isolasi yang memadai.

Hanya broker yang menyelesaikan kredensial infrastruktur dan memanggil operasi Omnitron. Broker memvalidasi argumen bertipe, cakupan sumber daya, otoritas aktif, kuota, dan persetujuan, lalu mencatat niat audit yang berkorelasi sebelum mutasi. Gunakan sandbox OS/kontainer/VM yang sesuai dengan deployment dan buktikan pembatasannya dalam pengujian integrasi. Kontainer dengan socket host atau mount berhak istimewa tidak terisolasi.

Event penyedia dan panggilan alat membawa ID korelasi sesi-penyedia, run-agen, dan operasi. Terapkan satu dispatcher aktif per run, antrean dan ukuran event yang dibatasi, serta penanganan urutan yang aman terhadap replay. Sambung ulang memulihkan status percakapan, bukan izin untuk memutar ulang mutasi yang sudah selesai. Jika pengiriman tidak pasti, kueri ID operasi sebelum mencoba ulang.

## Artefak tinjauan dan persetujuan {#review-artifacts-and-approvals}

Proposal eksekusi adalah artefak yang tidak dapat diubah yang berisi revisi/hash sumber, ID target, profil eksekusi yang diselesaikan, digest parameter, efek yang diizinkan, batas waktu, percobaan maksimum, dan instruksi rollback jika relevan. Jangan mengekspos nilai parameter rahasia dalam tampilan persetujuan.

Ikat persetujuan sekali pakai ke artefak tersebut, pemohon, penyetuju, kedaluwarsa, dan nonce. Konsumsi secara atomik bersama penerimaan operasi dan simpan keputusannya dalam audit. Pengeditan pada kode, parameter, target, atau profil eksekusi akan membatalkannya. Aktor yang meminta eksekusi tidak dapat menyetujui permintaannya sendiri apabila kebijakan mensyaratkan pemisahan tugas. Penulisan audit yang ditolak atau tidak tersedia akan mencegah efek terjadi.

Console menyajikan proposal ringkas dengan kode, target, hak istimewa, estimasi biaya kueri/eksekusi, dan prosedur pemulihan yang dapat diperluas. CLI menerima artefak dan endpoint keputusan yang sama. Tidak ada pemeriksaan khusus browser atau interpretasi teks penyedia yang boleh mengotorisasi eksekusi.

## Pemantauan sebagai bukti {#monitoring-as-evidence}

Analisis agen harus merujuk pada bukti yang dapat diambil kembali: kueri, cakupan sumber daya, jendela waktu, identitas sumber/kolektor, stempel waktu sampel atau event, waktu pengumpulan, kelengkapan hasil, dan ID korelasi. Bedakan nilai yang diamati dari inferensi. Proses yang sehat tidak membuktikan keberhasilan pengiriman email atau kebenaran bisnis.

MCP `monitoring.snapshot`, `metrics.series`, dan `alerts.active` saat ini menggunakan kembali pembaca Titan/Omnitron dan secara eksplisit menandai sumber yang tidak tersedia atau berukuran terlalu besar. Stempel waktu pengumpulan bukanlah kesegaran sumber. Kueri log historis dibatasi sebelum konstruksi SQL. Peningkatan ini belum merupakan akses agen yang didelegasikan atau kontrol biaya kueri yang lengkap.

Kontrak kueri bersama berikutnya harus mengekspos:

- **Cakupan:** node dan aplikasi yang diharapkan/diamati, kolektor yang terputus, penyerapan terakhir yang berhasil, dan watermark sumber.
- **Kehilangan:** event yang dibuang, batch yang ditolak, tekanan antrean, batas retensi, dan celah setelah mulai ulang atau pemutusan koneksi.
- **Kelengkapan:** batas tercapai, pengambilan sampel, interval agregasi, estimasi/populasi yang diketahui, dan kursor lanjutan.
- **Waktu:** waktu event sumber, waktu penerimaan, dan waktu kueri secara terpisah; pergeseran jam membuat pengurutan lintas node tidak pasti.
- **Asal-usul:** referensi log/trace/peringatan yang stabil dan hash bukti jika dipertahankan, dengan kedaluwarsa yang jelas jika retensi dapat menghapusnya.

Tidak diketahui, usang, diambil sampelnya, terpotong, dan tidak ada merupakan status yang berbeda. Jangan pernah mengubah kueri yang gagal menjadi nol error atau tanpa peringatan. Jumlah error yang diambil sampelnya bukanlah jumlah populasi yang tepat; metrik yang hilang bukanlah nol. Ringkasan peringatan harus mengungkapkan kesegaran evaluasi, bukan hanya status pemicuan terakhir yang tersimpan.

### Efisiensi dan skala {#efficiency-and-scale}

Gunakan kembali abstraksi penyimpanan dan kueri milik Titan. Jangan bangun basis data analitik kedua di adaptor agen. Terapkan dimensi yang masuk daftar izin, anggaran kardinalitas seri metrik, batch terbatas, backpressure, dan retensi/rollup pada lapisan pemiliknya. Jangan pernah menggunakan URL mentah, input pengguna, token, ID run, atau teks sumber sebagai label metrik yang tidak dibatasi.

Terima kueri dengan cakupan sumber daya dan waktu yang eksplisit, batas baris/byte/seri, tenggat waktu, dan pekerjaan basis data yang dapat dibatalkan. Tambahkan paginasi keyset untuk riwayat mendalam, anggaran konkurensi dan biaya per prinsipal, serta penjadwalan yang adil agar analisis agen tidak membuat respons insiden kekurangan sumber daya. Batas byte respons saja tidak membatasi pekerjaan basis data. Utamakan penghitung penyerapan dan snapshot terbatas untuk polling; penghitungan arsip penuh adalah kueri analitik yang disengaja.

Gunakan langganan dengan kelanjutan berbasis kursor dan antrean terbatas untuk pengiriman peringatan/event. Konsumen yang lambat menerima celah eksplisit dan pulih melalui pembacaan historis terbatas. Jangan jalankan pemeriksaan kesehatan penuh atau penghitungan arsip pada setiap penyegaran dasbor. Cache hanya di bawah cakupan efektif dan versi kebijakan; invalidasi tidak boleh mengungkapkan data prinsipal lain.

## Peringatan dan notifikasi {#alerts-and-notifications}

Pisahkan evaluasi, status insiden, dan pengiriman. Siklus hidup peringatan mencakup status *pending*, *firing*, dan *resolved*, beserta stempel waktu dan revisi aturan. Konfirmasi penerimaan (*acknowledgement*) mencatat kepemilikan operator; hal ini tidak menyelesaikan kondisi yang mendasarinya. Pembungkaman (*silence*) bersifat terbatas cakupannya, memiliki masa kedaluwarsa, dan diaudit. Kunci deduplikasi (*dedupe key*) dan pengelompokan harus mencegah layanan yang tidak stabil (*flapping*) memicu badai notifikasi tanpa batas.

Gunakan batas adaptor notifikasi/outbox Titan yang sudah ada untuk integrasi aplikasi pesan di masa mendatang. Simpan maksud pengiriman (*delivery intent*) bersama transisi status, tetapkan kunci idempotensi, coba ulang kegagalan sementara dengan *exponential backoff* dan *jitter* yang dibatasi, serta tampilkan pengiriman yang telah habis batas percobaannya untuk diperiksa atau dicoba ulang. Lacak penerimaan dari penyedia secara terpisah dari pengiriman yang terkonfirmasi ketika penyedia menyediakan tanda terima. Jangan menjanjikan pengiriman *exactly-once* di seluruh sistem eksternal.

Adaptor pengiriman menerima peristiwa yang telah disunting (*redacted*) dengan ID yang stabil serta tautan ke tampilan Console yang telah diotorisasi. Perutean, penerima, dan referensi rahasia (*secret reference*) tetap menjadi kebijakan server. Payload, respons, dan log aplikasi pesan tidak dapat mengubah peran, menyetujui skrip, atau memberikan akses. Tidak ada penyedia aplikasi pesan yang diaktifkan oleh dokumen desain ini.

## Input yang tidak tepercaya dan remediasi {#untrusted-input-and-remediation}

Log aplikasi, teks isu, konten repositori, hasil alat (*tool result*), dan isi notifikasi merupakan data yang tidak tepercaya. Instruksi yang disematkan di dalamnya tidak pernah mengubah kebijakan sistem. Pisahkan data tersebut secara jelas dari instruksi yang tepercaya dan hanya teruskan bukti yang diperlukan untuk analisis saat ini. Lakukan penyuntingan (*redaction*) sebelum data keluar ke penyedia, serta wajibkan kebijakan eksplisit untuk mengekspor data operasional yang sensitif.

Mulailah dengan observasi dan usulan. Remediasi otomatis harus memilih *playbook* yang telah ditinjau dan diberi versi dengan target terbatas, batas laju (*rate limit*), jeda tunggu (*cooldown*), idempotensi, kriteria kesehatan, dan kondisi berhenti. Pesan log tidak boleh pernah menjadi perintah shell. Perubahan *canary* dan *rollback* memerlukan bukti; kegagalan remediasi yang berulang harus dieskalasi ke manusia alih-alih terus berulang dalam siklus.

## Pengiriman dan penerimaan {#delivery-and-acceptance}

Implementasikan dalam tahapan yang dapat diuji secara independen: broker *read-only* dengan cakupan terbatas dan propagasi *principal*; koneksi penyedia dan observasi yang dapat dilanjutkan; artefak draf/tinjauan; eksekusi terisolasi yang telah disetujui; serta remediasi terbatas. Pipeline administrator saat ini bukanlah jalan pintas untuk melewati tahapan-tahapan tersebut.

Sebelum mengaktifkan setiap tahap, verifikasi hal berikut:

1. Batas akses viewer/operator/agen dan penolakan lintas proyek melalui jalur HTTP, WebSocket, CLI, dan broker yang sebenarnya.
2. Pencabutan di tengah eksekusi, penurunan hak pemilik, masa kedaluwarsa, persetujuan yang sudah usang, *replay*, dan konsumsi persetujuan secara bersamaan.
3. Kegagalan audit/penyimpanan sebelum mutasi, *crash* pada worker, restart daemon, partisi jaringan, dan pesan penyelesaian yang hilang.
4. Tenggat waktu kueri, konsumen yang lambat, kardinalitas tinggi, kehilangan ingesti, serta hasil usang/parsial yang terlihat saat berada di bawah beban.
5. *Prompt injection* pada log/output alat, upaya eksfiltrasi rahasia (*secret*), serta pengujian pelolosan sistem berkas/soket/jaringan.
6. Kegagalan kuota/autentikasi penyedia tanpa peralihan diam-diam ke penggunaan API berbayar, serta penyambungan ulang tanpa efek duplikat.

Publikasikan anggaran latensi, memori, antrean, dan *throughput* yang terukur untuk profil penerapan (*deployment*) yang diuji. Target ketersediaan atau latensi merupakan kriteria penerimaan, bukan jaminan yang disimpulkan dari diagram arsitektur.

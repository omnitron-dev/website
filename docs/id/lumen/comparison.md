---
id: "id/lumen/comparison"
slug: "/id/docs/lumen/comparison"
title: "Perbandingan teknis Lumen"
description: "Bandingkan Lumen dengan sistem dokumentasi lainnya berdasarkan model penulisan, rendering, pencarian, dan kebutuhan publikasi."
locale: "id"
canonicalId: "lumen/comparison"
canonicalSha256: "218e16b3a5c8c91e"
---

# Perbandingan teknis Lumen {#lumen-engineering-comparison}

Lumen adalah kompiler dokumen, penerbit statis, dan integrasi layanan opsional di dalam Omnitron. Perbandingan yang bermakna dengan perangkat lain mencakup apa yang dijalankan, apa yang dapat diekspresikan penulis, ke mana data mengalir, dan apa yang harus dipelihara oleh tim. Fitur yang serupa tidak berarti memiliki asal yang sama atau ketergantungan arsitektur.

Perbandingan ini menggunakan batasan paket Lumen yang telah diimplementasikan serta dokumentasi resmi yang ditautkan untuk sistem lainnya. Perbandingan ini tidak membuat peringkat atas kecepatan, ukuran bundel, maupun keamanan yang tidak diukur. Docusaurus merujuk pada keluarga versi 3.x yang terdokumentasi; nama-nama lain mengidentifikasi proyeknya, bukan pernyataan mengenai rilis terbarunya.

## Cara membaca perbandingan {#how-to-read-the-comparison}

**Diimplementasikan** berarti mekanisme yang ada dapat diidentifikasi dalam titik masuk publik dan implementasi Lumen. **Integrasi** berarti aplikasi host harus merakit, mengonfigurasi, atau memverifikasinya. **Alur kerja belum tersedia** berarti konfigurasi dan CLI Lumen saat ini belum menyediakan fitur menyeluruh (end-to-end). Nama tipe atau kolom konfigurasi yang familier tidak serta-merta mengubah tugas integrasi menjadi alur kerja yang siap pakai.

| Kriteria | Batasan Lumen saat ini |
| --- | --- |
| Rendering dan island | **Diimplementasikan:** HTML statis ditambah React island terdaftar di bawah konteks bersama, dengan pemicu load/idle/visible/interaction |
| Penulisan dan validasi konten | **Diimplementasikan:** AST Markdown/PDX, properti widget literal, pemeriksaan rute/tautan/anchor, dan gate yang dapat dikonfigurasi. **Integrasi:** tinjauan perilaku dan kompilasi contoh impor |
| Penentuan tipe | **Diimplementasikan:** AST/konfigurasi bertipe, gabungan pengidentifikasi publik, dan Twoslash opsional. **Batasan:** blok kode (code fence) tidak diperiksa tipenya secara otomatis terhadap SDK yang terpasang |
| Pencarian dan privasi | **Diimplementasikan:** keluaran Pagefind lokal dari proyeksi publik. **Integrasi:** aturan akses host, kebijakan cache, dan penyedia tambahan lainnya |
| Lokalisasi dan versi | **Diimplementasikan:** metadata locale dan pemeriksaan keusangan terjemahan. **Alur kerja belum tersedia:** perutean locale/versi otomatis, snapshot rilis, dan pemilih. **Mulai 0.4.13:** Pagefind mengindeks setiap dokumen di bawah locale kanonisnya. Pencarian server belum memberlakukan opsi locale-nya |
| Demonstrasi interaktif | **Diimplementasikan:** komponen terdaftar dan eksekusi QuickJS terisolasi. **Integrasi:** keterkaitan sumber/pratinjau, kompatibilitas SSR, dan pengujian browser di dalam situs |
| Kontrol ekstensi | **Diimplementasikan:** gate kustom, tata letak tepercaya, registri island, serta API parser/renderer terpisah. **Integrasi:** memelihara dan mengkualifikasi ekstensi tersebut |
| Deployment dan bukti | **Diimplementasikan:** publikasi statis serta ekspor PDF/tipe terpisah. **Integrasi:** hosting, layanan Titan terautentikasi, instalasi dependensi yang dapat direproduksi, dan verifikasi artefak |

[Panduan arsitektur](./architecture.md) menyebutkan batasan sumber di balik pernyataan-pernyataan ini. Halaman [showcase](./showcase.md) menampilkan interaksi yang sebenarnya alih-alih sekadar lencana kapabilitas.

## Model rendering dan komponen {#rendering-and-component-models}

| Sistem | Model dokumen dan rendering | Konsekuensi untuk referensi interaktif |
| --- | --- | --- |
| Lumen | Pohon Markdown/PDX bertipe, publikasi statis, registri React island eksplisit | Penulis meneruskan data ke komponen yang disetujui; situs memegang kendali atas kode komponen dan aktivasinya |
| Docusaurus 3 | MDX dikompilasi menjadi komponen React; plugin Node dan tema React berkomunikasi melalui pipeline build | Aplikasi dokumentasi React dengan cakupan komponen MDX dan kustomisasi tema. [MDX](https://docusaurus.io/docs/markdown-features/react), [arsitektur](https://docusaurus.io/docs/advanced/architecture) |
| Astro Starlight | Astro me-render komponen ke HTML secara default; direktif `client:*` mengaktifkan perilaku browser pada komponen | Sangat cocok untuk dokumen yang sebagian besar statis dengan area interaktif pilihan, termasuk React melalui integrasinya. [Astro islands](https://docs.astro.build/en/concepts/islands/) |
| Fumadocs | Sumber konten mengumpan Core dan UI; Fumadocs MDX mengubah dokumen menjadi komponen React dan data terstruktur | Menyusun dokumentasi di dalam framework React pilihan. Dokumentasi saat ini menawarkan lebih dari sekadar integrasi khusus Next.js. [Pendahuluan](https://www.fumadocs.dev/docs), [MDX](https://www.fumadocs.dev/docs/mdx) |
| VitePress | Markdown diproses sebagai single-file component Vue; bagian statis dioptimalkan keluar dari JavaScript halaman awal dan dilewati saat hidrasi | Gunakan komponen Vue dan logika di dalam halaman dengan tetap memperhatikan kompatibilitas SSR. React island bukan merupakan model komponen yang didokumentasikan. [Vue dalam Markdown](https://vitepress.dev/guide/using-vue) |
| Rspress | Dokumentasi statis berbasis Rspack dengan React dan MDX | Gunakan komponen React dalam dokumen serta model ekstensi tema/build yang disediakan. [Pendahuluan](https://rspress.rs/guide/start/introduction) |
| Mintlify | Halaman MDX dapat berisi komponen JSX/TSX kustom dan state klien | Lingkungan komponennya yang terdokumentasi memiliki batasan: hook yang disuntikkan, paket pihak ketiga yang dikonfigurasi, tidak ada ekspor default, tidak ada impor dinamis atau `React.lazy`. [Komponen React](https://www.mintlify.com/docs/customize/react-components) |
| Quarto | Markdown dan sel kode yang dapat dieksekusi menghasilkan dokumen dan situs web | Alur kerja penulisan utamanya menghubungkan narasi dengan komputasi; gunakan mekanisme keluaran interaktifnya untuk bahasa/runtime yang dipilih. [Opsi eksekusi](https://quarto.org/docs/computations/execution-options.html), [situs web](https://quarto.org/docs/websites/) |
| MyST | MyST Markdown dan notebook membentuk model dokumen terstruktur; tema web menyediakan pengalaman membaca buku/artikel | Evaluasi komposisi dokumen ilmiah dan penggunaan ulang notebook bersama kustomisasi tema. Ini merujuk pada MyST CLI, bukan parser Sphinx terpisah saja. [Ikhtisar](https://mystmd.org/guide), [tema](https://mystmd.org/guide/website-templates) |

Lumen dan Astro sama-sama mengekspos batasan aktivasi eksplisit, namun keduanya merupakan implementasi terpisah dengan konfigurasi dan API ekstensi yang berbeda. Konteks React bersama milik Lumen penting ketika beberapa kontrol Prism memerlukan tema atau provider yang sama. Model terdokumentasi Astro juga mendukung komponen independen dan beragam framework UI. Kedua pengamatan tersebut tidak menetapkan hasil performa yang bersifat universal.

## Penulisan, validasi, dan penentuan tipe {#authoring-validation-and-typing}

Sumber dokumen Lumen berupa data terstruktur. PDX mengizinkan properti literal untuk widget terdaftar, sementara modul TypeScript biasa berisi implementasi tepercayanya. Hal tersebut mempersempit apa yang dapat dieksekusi oleh dokumen, sekaligus berarti impor MDX sembarang dan ekspresi JavaScript bukanlah fitur penulisan yang langsung tersedia (drop-in). Gate pada CLI mencakup relasi yang terdefinisi dan kontrak sumber tertentu; `codeExamplesGate` tidak mengompilasi cuplikan kode. Lihat [apa yang dibuktikan oleh pemeriksaan](./architecture.md#what-checks-prove).

Docusaurus dan Rspress menjadikan penulisan React/MDX sebagai pusatnya. Docusaurus mendukung impor dan cakupan komponen global; Rspress mendokumentasikan Markdown, MDX, dan komponen React sebagai bagian dari model penulisannya. Ini berguna ketika penulis memelihara kode UI berdampingan dengan prosa. Integrasi tetap harus menentukan bagaimana kode yang diimpor diperiksa tipenya dan diuji. [MDX Docusaurus](https://docusaurus.io/docs/markdown-features/react), [panduan Rspress](https://rspress.rs/guide/start/introduction).

Starlight menerima Markdown dengan metadata halaman wajib serta menawarkan MDX atau Markdoc dengan sintaksnya masing-masing. Katalog pluginnya secara terpisah mengidentifikasi validator tautan komunitas dan integrasi TypeDoc. Jangan menyamakan metadata yang valid terhadap skema dengan kebenaran sumber/API. [Penulisan konten](https://starlight.astro.build/guides/authoring-content/), [plugin](https://starlight.astro.build/resources/plugins/).

Fumadocs MDX menyediakan koleksi konten bertipe. Skema koleksi memvalidasi frontmatter atau metadata, termasuk validator yang kompatibel dengan Standard Schema. Ini merupakan pembeda yang berguna dibandingkan sekadar memberi tipe pada konfigurasi situs. Namun, hal ini tetap tidak memastikan bahwa contoh kode berperilaku sebagaimana dijelaskan. [MDX](https://www.fumadocs.dev/docs/mdx), [skema koleksi](https://www.fumadocs.dev/docs/mdx/collections).

Kompilasi Vue pada VitePress memungkinkan ekspresi template, direktif, dan logika komponen di dalam Markdown. Mintlify mendukung komponen React yang dapat digunakan ulang dalam batasan MDX yang terdokumentasi. Untuk keduanya, uji fitur penulisan dan dependensi persis yang dibutuhkan contoh Anda, alih-alih mengasumsikan dukungan JavaScript tanpa batas. [VitePress](https://vitepress.dev/guide/using-vue), [Mintlify](https://www.mintlify.com/docs/customize/react-components).

Sel yang dapat dieksekusi pada Quarto mengekspos kontrol evaluasi dan keluaran. Penulisan ilmiah MyST mencakup metadata terstruktur, sitasi, dan referensi silang. Fitur-fitur ini sangat berharga ketika suatu publikasi memerlukan catatan komputasional atau ilmiah. Lumen memiliki objek matematika, KaTeX, dan ekspor Typst, tetapi tidak memiliki pipeline Jupyter/Knitr bawaan maupun asisten pembuktian (proof assistant). [Eksekusi Quarto](https://quarto.org/docs/computations/execution-options.html), [dokumen ilmiah MyST](https://mystmd.org/guide/quickstart-myst-documents).

Untuk setiap sistem, pisahkan empat pemeriksaan: sintaks dokumen, skema metadata, kompilasi contoh, dan perilaku contoh. Deklarasi TypeScript untuk suatu pustaka tidak otomatis memenuhi keempatnya. Uji coba adopsi yang baik menyertakan tautan yang sengaja dirusak, kolom yang tidak valid, impor yang salah, serta asersi yang keliru, lalu mencatat lapisan mana yang menangkap setiap kegagalan tersebut.

## Pencarian dan privasi {#search-and-privacy}

| Sistem | Jalur pencarian terdokumentasi | Keputusan untuk divalidasi |
| --- | --- | --- |
| Lumen | Indeks dan aset Pagefind yang dibangun dari proyeksi anonim | Uji relevansi, pengunduhan shard, dan setiap ekspor yang diterbitkan; pencarian server terautentikasi merupakan jalur yang berbeda |
| Docusaurus 3 | Algolia DocSearch, Typesense, plugin pencarian lokal komunitas, atau komponen pencarian kustom | Pilih penyedia secara sadar; sistem ini tidak secara bawaan terbatas pada SaaS. [Pencarian](https://docusaurus.io/docs/search) |
| Starlight | Pagefind secara default; plugin Algolia DocSearch opsional | Pengindeksan lokal sudah menjadi opsi standar di sini. [Pencarian situs](https://starlight.astro.build/guides/site-search/) |
| Fumadocs | Pencarian server bawaan atau indeks ekspor statis yang dikonsumsi oleh klien statis; penyedia lain juga tersedia | Mode statis mengunduh indeks yang diekspor, sehingga ukuran korpus memengaruhi beban klien. [Pencarian bawaan](https://www.fumadocs.dev/docs/headless/search/orama) |
| VitePress | MiniSearch di dalam browser dengan penyedia lokal; Algolia dan integrasi lain sebagai alternatif | Evaluasi tokenisasi, relevansi, dan ukuran indeks yang diunduh. [Pencarian](https://vitepress.dev/reference/default-theme-search) |
| Rspress | Pencarian teks lengkap bawaan menggunakan FlexSearch | Periksa indeks yang dihasilkan dan ekstensi pencarian kustom apa pun. [Pendahuluan](https://rspress.rs/guide/start/introduction) |
| Mintlify | Pencarian dokumentasi terkelola dengan pemeringkatan, pengecualian, dan penyajian hasil yang dapat dikonfigurasi | Periksa konfigurasi layanan dan aturan akses. Mengecualikan halaman dari pencarian tidak membuatnya tidak dapat diakses. [Pencarian](https://www.mintlify.com/docs/optimize/search) |
| Quarto | Indeks teks lengkap yang dibangun secara lokal secara default; Algolia terkelola opsional | Nilai pengiriman indeks lokal atau layanan eksternal yang dipilih. [Pencarian situs web](https://quarto.org/docs/websites/website-search.html) |
| MyST | Perilaku pencarian bergantung pada situs/tema dan deployment yang dipilih | Periksa perilaku jaringan pada deployment konkret tersebut; perbandingan ini tidak membuat klaim tanpa dasar bahwa setiap tema MyST menggunakan mesin lokal tertentu. [Tema](https://mystmd.org/guide/website-templates), [deployment](https://mystmd.org/guide/deployment) |

Indeks lokal dapat menjaga pemrosesan kueri tetap di dalam browser, tetapi host tetap mengirimkan halaman dan aset. Analitik, komponen kustom, dan penyedia eksternal dapat menambah lalu lintas jaringan. Sebaliknya, layanan pencarian dapat di-host sendiri (self-hosted). Tinjau permintaan jaringan yang sebenarnya dan batasan deployment; baik “statis” maupun “pencarian lokal” tidak membuktikan kerahasiaan untuk seluruh konten.

## Lokal dan versi {#locales-and-versions}

| Sistem | Alur kerja mapan atau batas integrasi |
| --- | --- |
| Lumen | Kolom lokal dan diagnostik terjemahan usang sudah tersedia. Rute lokal, UI terjemahan, snapshot versi, dan pemilih memerlukan pekerjaan di tingkat aplikasi. Validasi penanganan bahasa Pagefind yang terpasang; opsi lokal pencarian server belum diberlakukan |
| Docusaurus 3 | Konvensi berkas terjemahan bawaan serta snapshot dokumen/sidebar berversi. [i18n](https://docusaurus.io/docs/i18n/introduction), [pembuatan versi](https://docusaurus.io/docs/versioning) |
| Starlight | Perutean multibahasa bawaan, konten cadangan (fallback), dan dukungan RTL. Katalog resminya mencantumkan pembuatan versi dokumentasi sebagai plugin komunitas. [i18n](https://starlight.astro.build/guides/i18n/), [plugin](https://starlight.astro.build/resources/plugins/) |
| Fumadocs | Dokumentasi i18n berkoordinasi dengan framework host; folder root berversi dapat berbagi satu situs, atau tiap versi dapat menggunakan deployment terpisah. [integrasi i18n](https://www.fumadocs.dev/docs/next/internationalization), [navigasi versi](https://www.fumadocs.dev/docs/next/navigation) |
| VitePress | Direktori lokal dan konfigurasi khusus lokal telah terdokumentasi. Pilih dan verifikasi strategi deployment/navigasi versi rilis secara terpisah. [Internasionalisasi](https://vitepress.dev/guide/i18n) |
| Rspress | Konfigurasi bahasa serta dokumen/navigasi per bahasa; konfigurasi multi-versi tema bawaan dan direktori versi. [i18n](https://rspress.rs/guide/basic/i18n), [multi-versi](https://rspress.rs/guide/basic/multi-version) |
| Mintlify | Grup navigasi mendukung pemilih versi dan pengorganisasian bahasa. Siklus hidup konten dan proses terjemahan tetap memerlukan kebijakan editorial. [Navigasi](https://www.mintlify.com/docs/organize/navigation) |
| Quarto / MyST | Mulai dari struktur publikasi dan hosting, lalu kualifikasi URL lokal/versi, pemilih, dan ekspor yang diperlukan. Sumber situs web/tema yang dikutip di sini tidak menetapkan alur kerja versi SDK siap pakai yang setara. [Situs web Quarto](https://quarto.org/docs/websites/), [Deployment MyST](https://mystmd.org/guide/deployment) |

Metadata terjemahan, label antarmuka yang diterjemahkan, perutean lokal, dan penanganan bahasa pencarian adalah fitur yang terpisah. Demikian pula, dropdown yang menautkan dua build berbeda dengan membuat dan memelihara snapshot rilis. Sertakan deep link lama, terjemahan yang hilang, dan navigasi lintas versi dalam uji coba.

## Kontrol ekstensi, deployment, dan biaya pembuktian {#extension-control-deployment-and-evidence-cost}

| Pilihan | Yang dikontrol tim | Pekerjaan yang perlu diperhitungkan |
| --- | --- | --- |
| Lumen | API parser/transform, gerbang korpus, tata letak React tepercaya dan island; keluaran statis atau layanan Titan opsional | Memelihara ekstensi; menguji setiap ekspor dan interaksi; mengonfigurasi hosting terautentikasi dan layanan langsung secara eksplisit |
| Docusaurus 3 | Siklus hidup plugin Node, tema, dan komponen React/MDX | Mengkualifikasi perubahan plugin/tema dan konten di seluruh versi yang didukung. [Arsitektur](https://docusaurus.io/docs/advanced/architecture) |
| Starlight | Integrasi Astro, penimpaan UI, dan plugin resmi/komunitas | Memverifikasi plugin yang dipilih serta integrasi island/framework. [Model plugin](https://starlight.astro.build/resources/plugins/), [island](https://docs.astro.build/en/concepts/islands/) |
| Fumadocs | Utilitas inti, UI, dan sumber konten di dalam framework yang dipilih | Mengelola sendiri perutean/rendering framework, skema sumber, dan deployment pencarian. [Pengantar](https://www.fumadocs.dev/docs), [pencarian](https://www.fumadocs.dev/docs/headless/search/orama) |
| VitePress / Rspress | Kode dokumentasi Vue atau React, konfigurasi tema, dan ekstensi build | Memelihara ekosistem komponen yang dipilih serta memverifikasi SSR, pencarian, dan integrasi kustom. [VitePress](https://vitepress.dev/guide/using-vue), [Rspress](https://rspress.rs/guide/start/introduction) |
| Mintlify | Konten repositori, ekstensi komponen terdokumentasi, dan pengaturan proyek terkelola | Meninjau batasan platform dan konfigurasi layanan; panduan mulainya menggunakan deployment terkelola dan Git atau editor web. Hal ini tidak menyatakan bahwa semua opsi ekspor/hosting lainnya tidak tersedia. [Panduan cepat](https://www.mintlify.com/docs/quickstart), [komponen](https://www.mintlify.com/docs/customize/react-components) |
| Quarto | Sumber dokumen, opsi eksekusi, dan keluaran publikasi | Mereproduksi lingkungan bahasa dan hasil yang dihasilkan; hosting situs web statis didukung. [Eksekusi](https://quarto.org/docs/computations/execution-options.html), [mempublikasikan situs web](https://quarto.org/docs/websites/) |
| MyST | Struktur dokumen, tema, dan deployment statis atau aplikasi | Memverifikasi tema dan jalur ekspor yang dipilih; kedua mode deployment memiliki perilaku dan persyaratan operasional yang berbeda. [Deployment](https://mystmd.org/guide/deployment) |

Memiliki ekstensi sendiri memberi Anda kontrol atas perilakunya sekaligus tanggung jawab atas pembaruan, aksesibilitas, dan cacat perangkat lunak. Layanan terkelola memindahkan sebagian pekerjaan tersebut ke penyedia, tetapi memunculkan kontrak layanan. Build statis menghilangkan kebutuhan server aplikasi untuk pembacaan, sementara dependensi build dan aset klien tetap harus dipelihara. Tidak ada opsi yang menghilangkan risiko dependensi atau rantai pasok.

## Pilih dengan korpus kerja kecil {#choose-with-a-small-working-corpus}

Untuk portal React SDK dengan snapshot rilis dan terjemahan yang sudah mapan, periksa terlebih dahulu alur kerja Docusaurus dan Rspress yang terdokumentasi. Untuk situs yang sebagian besar statis dengan client island eksplisit dan pencarian lokal bawaan, Starlight adalah pembanding yang relevan. Untuk dokumentasi yang disematkan ke dalam aplikasi React, evaluasi komposisi sumber dan UI milik Fumadocs. VitePress merupakan pilihan yang relevan ketika tim dan contoh menggunakan Vue. Alur kerja penerbitan terkelola membuat Mintlify layak dievaluasi terhadap batas komponen dan data yang diperlukan. Quarto dan MyST layak diuji coba secara langsung ketika notebook, sitasi, dan ekspor ilmiah menjadi penggerak utama pekerjaan.

Lumen layak diuji coba ketika korpus yang sama membutuhkan pemeriksaan graf, proyeksi audiens, berbagai ekspor, dan demonstrasi React terkontrol di dalam stack Omnitron. Biaya yang ada saat ini mencakup penyusunan alur kerja lokal/versi serta pembuktian contoh khusus situs, deployment, dan perilaku akses. Ini adalah pertimbangan teknis berdasarkan mekanisme di atas, bukan klaim bahwa sistem mana pun adalah yang terbaik di setiap situasi.

Gunakan satu panduan representatif, satu referensi rusak, satu contoh impor, satu bagian terbatas, satu halaman terjemahan, dan satu himpunan hasil pencarian yang besar. Bangun dan deploy semuanya melalui jalur yang dimaksud oleh masing-masing kandidat. Catat artefak dan pekerjaan integrasi yang belum terselesaikan bersama hasil pengukuran. Hal itu memberikan catatan keputusan yang jauh lebih berguna daripada sekadar menghitung jumlah fitur.

## Lihat juga {#see-also}

- [Arsitektur dan verifikasi Lumen](./architecture.md)
- [Kasus penggunaan dan batas deployment](./use-cases.md)
- [Etalase kerja](./showcase.md)
- [Penulisan konten](./authoring.md)
- [Implementasi situs ini](./this-site.md)

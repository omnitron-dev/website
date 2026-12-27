---
id: "id/lumen/use-cases"
slug: "/id/docs/lumen/use-cases"
title: "Kasus penggunaan Lumen"
description: "Pilih alur kerja publikasi untuk panduan manual, referensi interaktif, atau layanan dokumen terautentikasi."
locale: "id"
canonicalId: "lumen/use-cases"
canonicalSha256: "2cd3fc525198ce39"
---

# Kasus penggunaan Lumen {#lumen-use-cases}

Pilih Lumen sesuai siklus hidup yang dibutuhkan konten Anda. Panduan terbitan, referensi komponen interaktif, dan layanan penyuntingan terautentikasi berbagi struktur dokumen yang sama, tetapi membutuhkan proses deployment dan verifikasi yang berbeda.

## Pilih batas terkecil yang berguna {#choose-the-smallest-useful-boundary}

| Situasi | Fondasi yang tersedia | Pekerjaan yang dikelola aplikasi |
| --- | --- | --- |
| Dokumentasi produk atau SDK publik | Halaman statis, pemeriksaan korpus, Pagefind, mirror, dan ekspor agen | Navigasi, contoh, verifikasi sumber, publikasi, dan pengalihan (redirect) |
| Referensi teknik privat | Proyeksi audiens dan artefak statis independen | Autentikasi di batas hosting, kebijakan cache, dan pemisahan artefak |
| Dokumentasi komponen interaktif | React island terdaftar, `ComponentExample` Prism, tampilan sumber | Contoh yang kompatibel dengan SSR, registrasi klien, pemeriksaan keyboard dan browser |
| Publikasi matematis atau teknis | KaTeX, objek matematika bernomor, graf referensi, dan PDF Typst luring | Tinjauan editorial, notasi yang didukung, cakupan font, dan inspeksi ekspor |
| Dokumentasi langsung di dalam aplikasi Titan | `LumenModule`, `LumenService`, kebijakan akses, layanan penyuntingan langsung, dan adaptor MCP | Admisi identitas, penyimpanan, penanganan konflik revisi, dan deployment layanan |
| Portal produk multibahasa dan multiversi | Metadata lokal, bukti keusangan terjemahan, dan tata letak kustom | Rute lokal, snapshot versi, pemilih (selector), UI terjemahan, dan validasi pengambilan (retrieval) |

Baris terakhir merupakan proyek integrasi. Jika alur kerja lokal dan versi yang siap pakai adalah kebutuhan utama Anda, bandingkan fasilitas tersebut secara langsung dengan [Docusaurus, Starlight, Rspress, dan sistem lainnya](./comparison.md#locales-and-versions).

## Terbitkan panduan dengan pemeriksaan yang dapat diulang {#publish-a-guide-with-repeatable-checks}

Simpan sumber dokumen dan kode situs tepercaya di dalam kontrol versi. Jalankan pemeriksaan korpus sebelum menghasilkan publikasi lengkap. Konfigurasi minimal ditunjukkan pada [ringkasan](./overview.md#build-a-document-site).

```bash
lumen check
lumen build
lumen serve --host 127.0.0.1 --port 4173
```

Periksa HTML yang dihasilkan, hasil pencarian, mirror Markdown, dan entri agen untuk halaman yang representatif. Untuk panduan SDK, kompilasi contoh yang melakukan impor terhadap versi paket yang akan dipasang oleh pembaca. `codeExamplesGate` tidak melakukan kompilasi tersebut untuk Anda. Untuk migrasi, bandingkan rute dan fragmen yang dihasilkan dengan publikasi sebelumnya, termasuk jangkar (anchor) yang diakses dari luar situs.

Hasilnya dapat disajikan sebagai berkas statis. Sistem publikasi tetap memerlukan host, sertifikat, aturan cache, dan metode rollback. Penggantian keluaran lokal Lumen bukanlah layanan deployment.

## Jelaskan API dengan komponen yang berfungsi {#explain-an-api-with-a-working-component}

Letakkan contoh di dalam modul React TypeScript biasa. Gunakan kontrol dan token tema Prism, daftarkan komponen ke Lumen, dan tampilkan sumber dari modul yang sama. Pembaca dapat memeriksa implementasi persisnya alih-alih perkiraan yang dikelola secara terpisah.

Rendering awal memerlukan pratinjau statis yang berguna. Kontrol sebaiknya baru dapat digunakan setelah handler-nya terpasang. Dependensi khusus browser memerlukan jalur pemuatan yang eksplisit. Halaman [etalase](./showcase.md) mendemonstrasikan navigasi, penyuntingan, dan eksekusi terisolasi, serta menyebutkan tindakan mana saja yang hanya memengaruhi memori browser.

Untuk kode yang sekadar mengilustrasikan hasil, gunakan blok kode (code fence). Gunakan Twoslash ketika anotasi tipe hasil kompilator membantu penjelasan. Gunakan playground terisolasi untuk komputasi JavaScript kecil yang dapat disunting. Semua itu adalah jenis bukti yang berbeda; tangkapan layar, anotasi tipe, dan eksekusi yang berhasil tidak dapat saling menggantikan.

## Terbitkan makalah riset atau teknik {#publish-a-research-or-engineering-paper}

Simpan narasi, persamaan, dan relasi matematis yang dideklarasikan di dalam pohon dokumen. Graf dapat mendeteksi referensi yang tidak terselesaikan atau siklus dependensi; peninjau tetap harus menilai argumen beserta buktinya.

Pilih `pdf.paperSections` dan jalankan `lumen pdf --outDir papers`. Periksa halaman yang dihasilkan, font, persamaan, dan fallback sumber untuk diagram. Transformasi HTML dan PDF melayani konteks pembacaan yang berbeda, sehingga kesamaan visual tidak dijamin. Lihat [penulisan matematis](./authoring.md#mathematical-documents).

Lumen tidak menyediakan pipeline eksekusi Jupyter/Knitr. Untuk riset yang dibangun di sekitar notebook Python/R/Julia, bandingkan Quarto atau MyST beserta alur kerja reproduksibilitasnya sebelum memutuskan apakah integrasi kustom layak dilakukan.

## Tambahkan layanan terautentikasi bila diperlukan {#add-authenticated-services-when-needed}

Titan-Lumen adalah integrasi server opsional. `LumenService` membaca dan mencari dokumen yang diizinkan, mengekspos dokumen yang dapat disunting melalui panggilan yang diizinkan, dan mendukung penyuntingan yang sadar revisi/hash. `LumenMcpAdapter` mengarahkan pembacaan MCP melalui handler Netron milik host yang sudah ada. Server MCP CLI lokal tetap berupa antarmuka korpus berkas anonim.

Produk penyuntingan yang layak pakai membutuhkan host terautentikasi, persistensi yang dikonfigurasi, izin akses, editor yang terhubung ke layanan, serta pengalaman penanganan konflik/coba ulang. `ResearchEditor` dari Prism menyediakan antarmuka penyuntingan; komponen tersebut tidak mengambil keputusan deployment tersebut. Basis pengetahuan yang dikonfigurasi adalah jalur pencarian tambahan, bukan sesuatu yang dijalankan secara otomatis oleh build statis.

Validasi jalur permintaan lengkap menggunakan peran pemanggil yang sebenarnya, termasuk pembacaan yang ditolak, revisi penyuntingan yang usang, dan hasil pencarian yang dibatasi. Jangan sajikan editor browser dalam memori sebagai penyuntingan kolaboratif yang tahan lama (durable).

## Apa yang perlu diukur sebelum mengadopsi {#what-to-measure-before-adopting}

Gunakan korpus Anda sendiri dan pembaca yang representatif. Catat waktu publikasi, ukuran artefak, kode klien untuk setiap rute penting, ukuran transfer dan relevansi pencarian, waktu hingga kontrol dapat digunakan, perilaku keyboard, serta upaya yang diperlukan untuk mereproduksi build. Uji jalur hosting dan ekspor yang dipilih dengan konten berakses terbatas jika relevan.

Pengukuran ini adalah bukti untuk pengambilan keputusan, bukan peringkat universal. Indeks lokal menukar ketergantungan pada layanan eksternal dengan pembuatan artefak dan unduhan klien. Island kustom memberi kendali sekaligus menciptakan kode yang harus dipelihara. Kompilator bersama mengurangi transformasi duplikat, tetapi setiap format yang diekspor tetap memerlukan validasi.

## Lihat juga {#see-also}

- [Batas arsitektur dan verifikasi](./architecture.md)
- [Perbandingan teknis](./comparison.md)
- [Etalase interaktif](./showcase.md)
- [Penulisan](./authoring.md)
- [Kerangka kerja aplikasi Titan](../titan/overview.md)

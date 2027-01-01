---
id: "id/lumen/showcase"
slug: "/id/docs/lumen/showcase"
title: "Pameran Lumen"
description: "Coba contoh Lumen yang berfungsi dan lihat bagian mana yang dirender saat build atau berjalan di browser."
locale: "id"
canonicalId: "lumen/showcase"
canonicalSha256: "e2c20773cc58775f"
---

# Pameran Lumen {#lumen-showcase}

Contoh-contoh ini berjalan di dalam publikasi Lumen ini. Masing-masing memiliki batasan tertentu: navigasi dokumen, state browser, atau worker terisolasi. Contoh-contoh ini mendemonstrasikan komponen dan integrasi, bukan mengendalikan instans Omnitron yang telah di-deploy.

## Mengikuti pipeline penerbitan {#follow-the-publishing-pipeline}

Buka [panduan arsitektur interaktif](./architecture.md#explore-the-pipeline). Keenam tahapannya menampilkan hasil API aktual yang ditangkap untuk dua dokumen: node hasil parse, anchor yang diselesaikan, eksekusi gate yang berhasil dan gagal, proyeksi anonim, serta artefak publikasi. Tahap akhir menambahkan kontrol React langsung dengan sakelar statis/interaktif yang eksplisit.

Ini adalah model penjelasan dengan fixture yang dapat direproduksi. Model ini tidak berpura-pura mengompilasi situs di browser. Gunakan **Missing target** untuk memeriksa diagnostik yang sebenarnya dan bandingkan **HTML**, **Markdown**, **Search**, serta **Agent index** untuk melihat batasan output-nya.

## Menavigasi dokumen kecil {#navigate-a-small-document}

Pilih **Prepare** atau **Verify**, atau gunakan tombol untuk berpindah di antara keduanya. Bagian yang dipilih merupakan state React di dalam `DocLayout` dan `DocSidebar` milik Prism. Ini adalah pratinjau komponen yang berfungsi; pratinjau ini tidak mengubah rute situs web. Bilah sisi di sekitarnya dan tautan halaman adalah navigasi situs yang sebenarnya.

<PrismExample example="doc-layout" hydrate="visible" locale="id" />

Panel sumber contoh menampilkan modul TSX yang sama dengan yang merender pratinjau. Reset me-remount komponen. Koneksi antara implementasi dan kode yang ditampilkan ini merupakan bagian dari pembungkus contoh situs web, menggunakan `ComponentExample` dari Lumen UI (`@omnitron-dev/lumen-ui/blocks`).

## Mengedit dokumen lokal {#edit-a-local-document}

Ubah teks di editor dan pilih **Save snapshot**. Perluas **Saved Markdown** untuk memeriksa sumber yang ditangkap. Ini hanya memperbarui memori browser: memuat ulang halaman akan membuang suntingan, dan tidak ada layanan dokumen yang dipanggil.

<PrismExample example="research-editor" hydrate="visible" locale="id" />

`ResearchEditor` milik Prism menghasilkan snapshot sumber. Aplikasi penulisan produksi dapat menghubungkan nilai tersebut ke layanan sadar-revisi milik Titan-Lumen, tetapi harus menyediakan autentikasi, penyimpanan, dan penanganan konflik. Kalimat waktu pada pratinjau adalah teks contoh, bukan pengukuran performa.

## Menjalankan komputasi terbatas {#execute-a-bounded-computation}

Ubah pengali atau array-nya, lalu jalankan ekspresi. Hasilnya dihasilkan oleh eksekusi QuickJS baru di dalam worker browser. Ini bukan output yang direkam sebelumnya. Contoh ini tidak menerima DOM, jaringan, sistem file, atau kredensial host.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

Kesalahan sintaks muncul di area hasil. Eksekusi berikutnya memulai eksekusi baru. Playground ini mendemonstrasikan komputasi JavaScript; playground ini tidak mengimpor Omnitron SDK atau memanggil layanan jarak jauh.

## Membaca satu dokumen dalam beberapa format {#read-one-document-in-several-formats}

Tab berikut adalah direktif dokumen Lumen. Kontennya ada di dalam HTML statis; perilaku browser menambahkan pemilihan dan navigasi keyboard. Gunakan tombol panah untuk berpindah tab, atau Home dan End untuk menuju ujung awal maupun akhir.

:::tabs{label="Periksa satu dokumen Lumen"}
:::tab{label="HTML" value="html"}
Baca [arsitektur](./architecture.md) beserta judul, tabel, dan navigasinya.
:::
:::tab{label="Markdown" value="markdown"}
Buka [salinan Markdown arsitektur](/id/docs/lumen/architecture.md) dan periksa teks publik yang sama.
:::
:::tab{label="Indeks agen" value="agents"}
Gunakan [indeks agen](https://omnitron.dev/llms.txt) untuk menemukan dokumen tanpa melakukan scraping navigasi.
:::
:::

## Mencari dalam publikasi ini {#search-this-publication}

Buka kontrol pencarian pada header dan cari **Lumen architecture**. Ikuti salah satu hasil menuju dokumen sebenarnya. Klien memuat aset Pagefind dari output situs yang diterbitkan; tidak ada layanan pencarian Titan yang terlibat. [Indeks API](../reference/api-index.mdx) adalah tampilan interaktif terpisah di atas inventaris simbol yang dihasilkan, dengan filter paket dan jalur impor.

Pencarian dan pemfilteran menjawab pertanyaan yang berbeda. Pencarian teks penuh menemukan penjelasan; indeks API mengidentifikasi ekspor publik. Keduanya tidak membuktikan bahwa perilaku runtime yang dijelaskan telah diuji.

## Memeriksa batasan rendering {#inspect-rendering-boundaries}

[Panduan penulisan](./authoring.md) menyertakan diagram Mermaid nyata yang dirender di browser, output KaTeX waktu build, dan kueri tipe Twoslash. Bandingkan HTML awalnya dan status teraktivasinya. Fallback sumber diagram, HTML persamaan yang telah di-typeset, dan anotasi yang dihasilkan kompilator masing-masing mencerminkan tahap pipeline yang berbeda.

Untuk detail implementasi, ikuti [build situs ini](./this-site.md). Untuk sintaks yang didukung dan pendaftaran, gunakan [penulisan](./authoring.md). Demonstrasi ini menggunakan tema Prism dan runtime island Lumen yang sudah ada pada situs; demonstrasi ini tidak menambahkan kerangka kerja aplikasi terpisah.

## Lihat juga {#see-also}

- [Arsitektur](./architecture.md)
- [Contoh penulisan](./authoring.md)
- [Kasus penggunaan](./use-cases.md)
- [Perbandingan rekayasa](./comparison.md)
- [Implementasi situs ini](./this-site.md)

---
id: "id/lumen/overview"
slug: "/id/docs/lumen/overview"
title: "Ikhtisar Lumen"
description: "Bangun situs dokumentasi statis dengan Lumen dan pilih paket yang dibutuhkan publikasi Anda."
locale: "id"
canonicalId: "lumen/overview"
canonicalSha256: "f783a66df9128c92"
---

# Lumen {#lumen}

Lumen adalah kompilator dokumen dan sistem publikasi milik Omnitron. Sistem ini mengubah korpus dokumen Markdown dan PDX menjadi HTML statis, indeks pencarian lokal, salinan cermin Markdown, dan ekspor yang dapat dibaca oleh agen. Pohon dokumen bertipe dan graf korpus menghubungkan keluaran tersebut ke rute, tajuk, referensi, dan metadata akses.

Gunakan Lumen untuk situs dokumentasi produk, basis pengetahuan rekayasa, atau publikasi teknis yang membutuhkan halaman yang mudah dibaca sekaligus penggunaan ulang yang terstruktur. Pulau React menambahkan contoh interaktif di bagian yang membutuhkannya. Situs web ini menggunakan pendekatan tersebut bersama komponen Prism; dokumen biasa tetap dapat dibaca sebelum kontrol interaktifnya dimuat.

## Mulai dari pertanyaan yang perlu Anda jawab {#start-with-the-question-you-need-to-answer}

| Pertanyaan | Baca selanjutnya |
| --- | --- |
| Apa yang terjadi antara berkas sumber dan peramban? | [Arsitektur](./architecture.md) menelusuri penguraian, pemeriksaan, proyeksi, perenderan, dan aktivasi |
| Bagian mana yang sudah siap, dan mana yang memerlukan pekerjaan aplikasi? | [Kasus penggunaan](./use-cases.md) memisahkan publikasi statis dari layanan terautentikasi |
| Bagaimana perbandingannya dengan alat dokumentasi lain? | [Perbandingan rekayasa](./comparison.md) mengkaji perenderan, penulisan, pencarian, dan biaya operasional |
| Apa saja yang benar-benar dapat saya ajak berinteraksi? | [Etalase](./showcase.md) berisi contoh yang berfungsi dan menjelaskan batasan eksekusinya |
| Bagaimana cara menulis halaman? | [Penulisan](./authoring.md) membahas direktif, contoh bertipe, matematika, dan playground |

## Pilih batasannya {#choose-the-boundary}

| Paket | Tanggung jawab |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Penguraian Markdown/PDX, simpul bertipe, transformasi HTML/Markdown/Typst, penyorotan sintaks, serta dukungan matematika dan diagram |
| `@omnitron-dev/lumen` | Graf korpus, gerbang verifikasi, pembuatan statis, dan CLI |
| `@omnitron-dev/lumen-ui` | Tata letak dokumentasi, antarmuka pencarian lokal, dan konteks React bersama untuk pulau yang diaktifkan secara selektif |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Layanan dokumen yang diekspos melalui Netron dalam aplikasi Titan, proyeksi akses, penyuntingan sadar revisi, dan adaptor MCP HTTP |
| `@omnitron-dev/lumen-migrate` | Konversi konten Docusaurus serta perbandingan rute dan jangkar |

Prism menyediakan sistem komponen React, token desain, dan kontrol riset/dokumen; Lumen menyediakan siklus hidup dokumen dan publikasi. Peran keduanya saling melengkapi.

Build statis tidak memerlukan server Titan. Tambahkan Titan-Lumen hanya ketika aplikasi membutuhkan layanan dokumen terautentikasi. Artefak statis publik dapat dibaca oleh siapa saja yang menerima berkasnya; build dengan hak akses khusus memerlukan batasan hosting yang sesuai.

## Bangun situs dokumen {#build-a-document-site}

Mulailah dengan satu dokumen dan satu berkas konfigurasi. Direktori sumber menentukan rute dokumen. Dengan aturan rute bawaan, `docs/intro.md` menjadi `/docs/intro`.

:::filetree{title="Manual rekayasa"}
- `docs/` — sumber dokumen publik
  - `intro.md` — halaman pertama
- `lumen.config.ts` — konfigurasi build
:::

Tetapkan direktori masukan dan keluaran secara eksplisit:

```typescript
import { defineLumenConfig } from '@omnitron-dev/lumen';

export default defineLumenConfig({
  title: 'Engineering manual',
  srcDir: 'docs',
  outDir: 'build',
  onBrokenLinks: 'throw',
  onBrokenAnchors: 'throw',
});
```

```bash
lumen check
lumen build
lumen serve --host 127.0.0.1 --port 4173
```

`build` menolak rute yang tidak valid dan tautan internal yang rusak sebelum menerbitkan keluarannya. `serve` mempratinjau build yang sudah ada; perintah ini tidak menjalankan backend atau men-deploy situs. `dev` membangun ulang konten yang dipantau dan memuat ulang pratinjau lokal. Mulai ulang prosesnya setelah mengubah konfigurasi build.

## Baca dan gunakan ulang korpus {#read-and-reuse-the-corpus}

Setiap dokumen publik memiliki salinan cermin Markdown. [Halaman ini sebagai Markdown](/id/docs/lumen/overview.md), [indeks agen](https://omnitron.dev/llms.txt), dan [korpus publik lengkap](https://omnitron.dev/llms-full.txt) dihasilkan dari proyeksi publik yang sama dengan situs.

Buka salinan cermin Markdown di samping halaman HTML dan bandingkan tajuk-tajuknya. Indeks agen menautkan ke masing-masing dokumen. Korpus lengkap menggabungkan semuanya untuk klien yang membutuhkan satu unduhan.

Audiens statis bawaan bersifat anonim. Dokumen dan bagian yang dibatasi dikeluarkan melalui proyeksi sebelum HTML, indeks pencarian, atau ekspor agen dihasilkan. Jangan menaruh rahasia di dalam konten publik atau prop klien.

## Akses MCP lokal {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

SDK MCP resmi melayani `search_corpus`, `get_document`, dan `lumen_inspect_ast`. Jalur sumber daya bersifat relatif terhadap korpus, misalnya `lumen://corpus/docs/intro.md`. Endpoint lokal hanya mengekspos proyeksi anonim: dokumen dan bagian yang dibatasi tidak ada di dalam pencarian, sumber daya, maupun keluaran AST. Endpoint ini menolak korpus yang hilang atau tidak valid saat pengaktifan.

Proses yang meluncurkannya memegang batas kepercayaan lokal ini. Peran yang dikirimkan oleh pemanggil tidak memberikan akses. Gunakan adaptor Titan-Lumen untuk panggilan langsung terautentikasi melalui Netron. Kedua adaptor berbagi kontrak `lumen-ast/mcp` terisolasi yang hanya berjalan di Node; root AST dan titik masuk peramban tidak mengimpor SDK server. Diagnostik dikirim ke stderr, dan transport menutup masukan yang melebihi batas buffer 1 MiB bahkan sebelum baris baru tiba.

## Batasan saat ini {#current-boundaries}

CLI sudah memiliki pembuatan statis, pemeriksaan korpus, ekspor publik, MCP lokal, ekspor PDF, dan tipe pengenal yang dihasilkan secara otomatis. Layanan yang lebih kaya merupakan integrasi terpisah: Titan-Lumen harus dikonfigurasi di dalam aplikasi, dan komponen editor tidak menciptakan layanan persistensi dengan sendirinya.

Metadata lokal, pemeriksaan keusangan terjemahan, dan pengindeksan Pagefind per lokal sudah tersedia secara bawaan (termasuk indeks judul per lokal dan tabel segmentasi bahasa Jepang terverifikasi ketika segmentasi bahasa Jepang ICU tersedia), sementara alur kerja penulisan terjemahan, antarmuka pengalih lokal, dan pembuatan versi dokumentasi tetap menjadi integrasi tingkat situs. Validasi pengambilan multibahasa secara eksplisit. Demikian pula, blok kode berpagar bukanlah program yang teruji: `codeExamplesGate` memeriksa contoh tingkat atas yang kosong, sedangkan Twoslash hanya menganalisis blok kode yang ditandai secara eksplisit. Lihat [batasan verifikasi](./architecture.md#what-checks-prove).

## Lihat juga {#continue}

- [Arsitektur dan verifikasi](./architecture.md)
- [Pilihan deployment dan kasus penggunaan](./use-cases.md)
- [Perbandingan rekayasa](./comparison.md)
- [Etalase yang berfungsi](./showcase.md)
- [Referensi penulisan](./authoring.md)
- [Build situs ini](./this-site.md)
- [Ekspor paket publik yang tepat](../reference/api-index.mdx)

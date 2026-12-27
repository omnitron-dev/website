---
id: "id/lumen/overview"
slug: "/id/docs/lumen/overview"
title: "Ikhtisar Lumen"
description: "Bangun situs dokumentasi statis dengan Lumen dan pilih paket yang dibutuhkan publikasi Anda."
locale: "id"
canonicalId: "lumen/overview"
canonicalSha256: "2a668bedba040ff5"
---

# Lumen {#lumen}

Lumen adalah kompilator dokumen dan sistem penerbitan milik Omnitron. Sistem ini mengubah korpus dokumen Markdown dan PDX menjadi HTML statis, indeks pencarian lokal, salinan Markdown (*Markdown mirror*), serta ekspor yang dapat dibaca agen. Pohon dokumen bertipe (*typed document tree*) dan graf korpus menghubungkan keluaran tersebut ke rute, heading, referensi, dan metadata akses.

Gunakan Lumen untuk situs dokumentasi produk, basis pengetahuan rekayasa, atau publikasi teknis yang membutuhkan halaman yang nyaman dibaca sekaligus penggunaan ulang secara terstruktur. React island menambahkan contoh interaktif di bagian yang memerlukannya. Situs web ini menggunakan pendekatan tersebut dengan komponen Prism; dokumen biasa tetap dapat dibaca sebelum kontrol interaktifnya dimuat.

## Mulai dengan pertanyaan yang perlu Anda jawab {#start-with-the-question-you-need-to-answer}

| Pertanyaan | Baca selanjutnya |
| --- | --- |
| Apa yang terjadi antara berkas sumber dan browser? | [Arsitektur](./architecture.md) membahas penguraian, pemeriksaan, proyeksi, rendering, dan aktivasi |
| Bagian mana yang sudah siap pakai, dan mana yang memerlukan pengembangan aplikasi? | [Kasus penggunaan](./use-cases.md) memisahkan penerbitan statis dari layanan terautentikasi |
| Bagaimana perbandingannya dengan alat dokumentasi lain? | [Perbandingan teknis](./comparison.md) mengulas rendering, penulisan, pencarian, dan biaya operasional |
| Apa saja yang benar-benar bisa saya coba secara interaktif? | [Galeri contoh](./showcase.md) berisi contoh yang berjalan dan menjelaskan batasan eksekusinya |
| Bagaimana cara menulis sebuah halaman? | [Penulisan](./authoring.md) membahas direktif, contoh bertipe, matematika, dan playground |

## Pilih batasannya {#choose-the-boundary}

| Paket | Tanggung jawab |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Penguraian Markdown/PDX, node bertipe, transformasi HTML/Markdown/Typst, penyorotan sintaks, dukungan matematika dan diagram |
| `@omnitron-dev/lumen` | Graf korpus, gerbang verifikasi (*verification gates*), generasi statis, dan CLI |
| `@omnitron-dev/lumen-ui` | Tata letak dokumentasi, UI pencarian lokal, dan konteks React bersama untuk island yang diaktifkan secara selektif |
| `@omnitron-dev/titan-lumen` | Layanan dokumen yang diekspos Netron dalam aplikasi Titan, proyeksi akses, penyuntingan sadar revisi, dan adaptor MCP HTTP |
| `@omnitron-dev/lumen-migrate` | Konversi konten Docusaurus serta perbandingan rute dan anchor |

Prism menyediakan sistem komponen React, token desain, serta kontrol riset dan dokumen; Lumen menyediakan siklus hidup dokumen dan publikasi. Peran keduanya saling melengkapi.

Build statis tidak memerlukan server Titan. Tambahkan Titan-Lumen hanya jika aplikasi membutuhkan layanan dokumen terautentikasi. Artifak statis publik dapat dibaca oleh siapa saja yang menerima berkasnya; build dengan hak akses terbatas memerlukan batasan hosting yang sesuai.

## Bangun situs dokumen {#build-a-document-site}

Mulailah dengan satu dokumen dan satu berkas konfigurasi. Direktori sumber menentukan rute dokumen. Dengan aturan rute bawaan, `docs/intro.md` akan menjadi `/docs/intro`.

:::filetree{title="Panduan rekayasa"}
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

`build` menolak rute yang tidak valid dan tautan internal yang rusak sebelum menerbitkan keluarannya. `serve` menampilkan pratinjau build yang ada; perintah ini tidak menjalankan backend maupun men-deploy situs. `dev` membangun ulang konten yang dipantau dan memuat ulang pratinjau lokal. Mulai ulang perintah ini setelah mengubah konfigurasi build.

## Baca dan gunakan ulang korpus {#read-and-reuse-the-corpus}

Setiap dokumen publik memiliki salinan Markdown. [Halaman ini sebagai Markdown](/id/docs/lumen/overview.md), [indeks agen](https://omnitron.dev/llms.txt), dan [korpus publik lengkap](https://omnitron.dev/llms-full.txt) dihasilkan dari proyeksi publik yang sama dengan situs ini.

Buka salinan Markdown di samping halaman HTML dan bandingkan heading-nya. Indeks agen menautkan ke masing-masing dokumen. Korpus lengkap menggabungkannya untuk klien yang memerlukan satu kali unduhan.

Audiens statis bawaan bersifat anonim. Dokumen dan bagian yang dibatasi diproyeksikan keluar sebelum HTML, indeks pencarian, atau ekspor agen dibuat. Jangan menaruh rahasia di dalam konten publik atau props klien.

## Akses MCP lokal {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

MCP SDK resmi melayani `search_corpus`, `get_document`, dan `lumen_inspect_ast`. Path sumber daya bersifat relatif terhadap korpus, misalnya `lumen://corpus/docs/intro.md`. Endpoint lokal hanya mengekspos proyeksi anonim: dokumen dan bagian yang dibatasi tidak ada dalam hasil pencarian, sumber daya, maupun keluaran AST. Endpoint ini menolak korpus yang hilang atau tidak valid saat startup.

Proses pemanggil (*spawning process*) memegang batas kepercayaan lokal ini. Peran yang dikirim oleh pemanggil tidak memberikan hak akses. Gunakan adaptor Titan-Lumen untuk panggilan langsung terautentikasi melalui Netron. Kedua adaptor berbagi kontrak `lumen-ast/mcp` khusus Node yang terisolasi; root AST dan entry point browser tidak mengimpor SDK server. Diagnostik dikirim ke stderr, dan transport menutup masukan yang melebihi batas buffer 1 MiB bahkan sebelum baris baru tiba.

## Batasan saat ini {#current-boundaries}

CLI sudah mendukung generasi statis, pemeriksaan korpus, ekspor publik, MCP lokal, ekspor PDF, dan tipe pengenal yang dihasilkan secara otomatis. Layanan yang lebih lengkap merupakan integrasi terpisah: Titan-Lumen harus dikonfigurasi di dalam aplikasi, dan komponen editor tidak membuat layanan persistensi dengan sendirinya.

Metadata lokal (*locale*) dan pemeriksaan keusangan terjemahan sudah tersedia, tetapi Lumen belum menyediakan alur kerja lengkap untuk perutean lokal, manajemen terjemahan, atau pembuatan versi dokumentasi. Pembangun Pagefind saat ini melabeli masukan pengindeksannya dengan lokal bawaan yang dikonfigurasi. Validasi pencarian multibahasa secara eksplisit. Demikian pula, blok kode (*code fence*) bukanlah program yang diuji: `codeExamplesGate` memeriksa contoh tingkat atas yang kosong, sedangkan Twoslash hanya menganalisis blok kode yang ditandai secara eksplisit. Lihat [batasan verifikasi](./architecture.md#what-checks-prove).

## Lihat juga {#continue}

- [Arsitektur dan verifikasi](./architecture.md)
- [Pilihan deployment dan kasus penggunaan](./use-cases.md)
- [Perbandingan teknis](./comparison.md)
- [Contoh kerja](./showcase.md)
- [Referensi penulisan](./authoring.md)
- [Build situs ini](./this-site.md)
- [Ekspor paket publik yang tepat](../reference/api-index.mdx)

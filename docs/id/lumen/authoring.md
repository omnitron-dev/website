---
id: "id/lumen/authoring"
slug: "/id/docs/lumen/authoring"
title: "Menulis dengan Lumen"
description: "Tulis halaman Lumen dengan tautan, tab, contoh yang dapat dijalankan, matematika, dan diagram."
locale: "id"
canonicalId: "lumen/authoring"
canonicalSha256: "3287fa2847a3c2bd"
---

# Menulis dengan Lumen {#authoring-with-lumen}

Pastikan dokumen tetap berguna sebagai HTML statis. Tambahkan island di bagian yang memerlukan interaksi untuk membantu pembaca memeriksa hasil.

## Rute dan tajuk yang stabil {#stable-routes-and-headings}

```markdown
---
title: Connection lifecycle
slug: /manual/connections
---
# Connection lifecycle

## Shutdown {#shutdown}

Close the client after the last request.
```

Garis miring di awal menjadikan `slug` sebagai rute situs absolut. Slug relatif diselesaikan dari direktori dokumen. Berkas `index.md` menggunakan rute induknya. `id` memberi nama dokumen di dalam korpus dan bilah sisi; pengenal ini terpisah dari rute publik.

Gunakan ID tajuk eksplisit apabila halaman lain atau pembaca eksternal bergantung pada tautan tersebut. Tajuk otomatis yang berulang menerima akhiran numerik unik. ID eksplisit yang duplikat merupakan galat.

## Satu sumber, banyak pembaca {#one-source-multiple-readers}

:::note{title="Jaga agar kontrak tetap terlihat"}
Cantumkan kepemilikan status, prasyarat, perilaku kegagalan, dan pembersihan di sebelah contoh. Pencarian dan ekspor agen melihat pohon dokumen publik yang sama.
:::

```markdown
:::note{title="Keep the contract visible"}
State ownership, prerequisites, failure behavior and cleanup next to the example. Search and agent exports see the same public document tree.
:::
```

```mermaid
flowchart LR
  Source[Document source] --> AST[Typed AST]
  AST --> HTML[Static HTML]
  AST --> Search[Local search]
  AST --> Markdown[Markdown mirror]
```

Buka **Diagram source** di bawah gambar untuk melihat input Mermaid-nya. Input tersebut sama persis dengan yang dirender oleh peramban.

Diagram Mermaid menggunakan mesin peramban yang sebenarnya, termasuk tata letak ELK-nya. HTML statis mempertahankan sumber diagram yang tetap dapat dibaca. Klien mendaftarkan `MermaidDiagram` dan memuat mesin tersebut saat island menjadi terlihat; diagram yang tidak valid menampilkan galat dan tetap mempertahankan sumbernya. Pembantu bersama tersedia dari `@omnitron-dev/lumen-ast/diagrams`. Komponen ini memerlukan DOM peramban untuk merender SVG; ekspor PDF dan Markdown saat ini mempertahankan sumber diagram. Letakkan label yang mengandung tanda baca di dalam tanda kutip, misalnya `A["Infrastructure (Docker / bare-metal)"]`. Kode escape Mermaid menggunakan `#quot;` atau `#40;`, tanpa awalan `&` HTML. Pada layar sempit, gulir diagram secara horizontal atau perluas sumbernya.

## Pohon berkas {#file-trees}

Gunakan blok pohon berkas bawaan untuk tata letak direktori. Pertahankan nama berkas dalam kode sebaris dan deskripsi dalam Markdown biasa. Mulai Lumen 0.4.8, folder yang memiliki turunan menggunakan kontrol buka-tutup bawaan yang dapat diakses papan ketik dan dimulai dalam keadaan terbuka.

:::filetree{title="my-service/"}
- `src/` — sumber aplikasi
  - `main.ts` — titik masuk
  - `modules/`
    - `users.module.ts` — modul fitur
- `package.json` — dependensi dan perintah
:::

Salin Markdown ini untuk mereproduksi pohon tersebut:

```markdown
:::filetree{title="my-service/"}
- `src/` — application source
  - `main.ts` — entry point
  - `modules/`
    - `users.module.ts` — feature module
- `package.json` — dependencies and commands
:::
```

Blok ini dirender sebagai HTML statis. Daftar bersarang, nama berkas, dan anotasi tetap dapat dibaca dalam pencarian, ekspor Markdown, dan PDF; berkas bukan merupakan tautan palsu. Ini adalah direktif build Lumen. Prism ResearchEditor mempertahankannya sebagai sumber buram; pembaca ResearchDocument mandiri melaporkan direktif yang tidak dikenal alih-alih merender pohon berkas.

## React island selektif {#selective-react-islands}

Widget PDX mendeklarasikan props literal. Titik masuk klien situs mendaftarkan komponen React-nya ke `LumenShell`; runtime portal bersama mengaktifkannya pada pemicu yang dideklarasikan.

```jsx
<ApiExplorer hydrate="load" />
```

[Penjelajah API](../reference/api-index.mdx) di situs ini adalah island yang berfungsi penuh dan didukung oleh inventaris ekspor publik yang dihasilkan secara otomatis. Bagian dokumen lainnya tetap dirender di server dan dapat dibaca tanpa JavaScript.

Pemicu aktivasi yang didukung adalah `load`, `idle`, `visible`, dan `interaction`. Props melewati batas JSON ketat yang digunakan bersama oleh SSR dan peramban melalui `@omnitron-dev/lumen-ast/islands`. Nilai yang tidak didukung, siklus, dan props berukuran berlebih akan gagal secara eksplisit; nilai tersebut tidak dikonversi secara diam-diam menjadi nilai lain. Ekspresi dokumen sembarang bukanlah kode aplikasi. Impor dan daftarkan komponen aplikasi di titik masuk klien tepercaya.

## Sumber komponen {#component-source}

Gunakan `ComponentExample` dari `@omnitron-dev/lumen-ui/blocks` untuk menjaga pratinjau React tepercaya tepat di samping modul yang mengimplementasikannya:

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="Persyaratan versi"}
`ComponentExample`, kontrol buka-tutup Source bawaannya, dan kontrol Reset tersedia mulai Lumen 0.4.8. Isolasi galat pratinjau, penyorotan sintaksis progresif, dan titik masuk `@omnitron-dev/lumen-ast/highlight` memerlukan Lumen 0.4.9 atau versi yang lebih baru.
:::

Source menggunakan kontrol buka-tutup bawaan dan tetap dapat dibaca sebelum hidrasi. Reset memuat ulang pratinjau sambil membiarkan sumber tetap terbuka; galat render klien tetap berada di dalam pratinjau sehingga Source dan Reset tetap tersedia. Kontrol salin mempertahankan teks asli, komentar, dan baris baru. [Katalog Prism](../frontend/prism/components.md) menggunakan bingkai yang sama ini.

`CodeBlock` menambahkan warna sintaksis terang dan gelap saat sumbernya menjadi terlihat. Komponen ini menggunakan titik masuk `@omnitron-dev/lumen-ast/highlight` yang aman untuk peramban, yang mengekspor `highlightCode` serta tipe token literal dan memuat tata bahasa pemrograman yang diminta sesuai permintaan. Kompiler TypeScript dan Twoslash tetap berada di luar bundel klien. Bahasa yang tidak dikenal tetap berupa teks biasa; kegagalan pengunduhan tata bahasa menampilkan status di samping sumber yang lengkap.

Mulai versi 0.4.12, pewarnaan sintaksis tidak bergantung pada beban mesin. Tokenisasi menggunakan anggaran input deterministik: hingga 2.500 baris (400 baris pertama untuk blok yang lebih besar), 2.048 karakter per baris, dan total 131.072 karakter. Proses ini berhenti sebelum baris pertama yang melebihi anggaran serta mempertahankan baris tersebut dan seluruh sumber berikutnya sebagai teks biasa. Penyalinan selalu mempertahankan seluruh sumber asli dan akhiran baris.

## Memeriksa tipe yang disimpulkan {#inspect-inferred-types}

Blok kode `typescript twoslash` meminta analisis dari layanan bahasa TypeScript yang sebenarnya. Tanda sisipan menunjuk ke simbol pada baris sebelumnya:

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

Anotasi di atas dihasilkan selama build situs ini. Anotasi tersebut bukan label tipe yang ditulis tangan. Analisis menggunakan pustaka standar bawaan kompiler di dalam berkas virtual mandiri; proses ini tidak mengeksekusi kode ataupun mengimpor dependensi workspace situs web ini.

## Dokumen matematika {#mathematical-documents}

Matematika sebaris seperti $E = mc^2$ dan persamaan tampilan menggunakan KaTeX:

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

Titik masuk klien situs ini mengimpor `@omnitron-dev/prism/components/research/styles.css`, sehingga Vite menerbitkan lembar gaya matematika bersama beserta fontanya bersama aset lokal lainnya. Tidak diperlukan CDN fonta.

Untuk makalah, atur `pdf.paperSections` ke ID dokumen atau jalur sumber yang Anda inginkan, lalu jalankan:

```bash
lumen pdf --outDir papers
```

Perintah ini menulis satu PDF per dokumen publik yang dipilih menggunakan kompiler Typst luring. Direktori keluaran wajib diisi; pilihan publik yang kosong atau entri `pdf.paperSections` yang tidak dikenal akan gagal sebelum kompilasi. ID dokumen menentukan nama berkas PDF di dalam direktori tersebut; jalur absolut dan penelusuran direktori ditolak. Perintah matematika yang tidak didukung gagal secara eksplisit. `katexMacros` HTML tidak mendefinisikan makro PDF; blok diagram mempertahankan sumbernya di dalam keluaran PDF.

Gunakan `lumen types --outDir generated` untuk mengekspor union TypeScript dari ID dokumen publik, rute, dan ID objek matematika. Korpus yang sengaja dikosongkan menghasilkan union `never`. Kedua perintah ekspor tersebut menolak galat penguraian dan mengganti seluruh generasi sebelumnya secara utuh melalui penerbit terverifikasi Lumen. Kompilasi yang gagal mempertahankan keluaran sebelumnya. Gunakan direktori khusus untuk setiap ekspor, terpisah dari keluaran situs statis beserta direktori induk maupun turunannya.

Direktori sumber yang dikonfigurasi (`docs` secara default) harus ada. Direktori tersebut boleh kosong, termasuk situs yang hanya memiliki konten di `pagesDir`; direktori halaman yang dikonfigurasi secara eksplisit juga harus ada. Direktori yang hilang merupakan galat, bukan korpus kosong.

## Menjalankan contoh terisolasi {#run-an-isolated-example}

Cuplikan JavaScript ini berjalan di dalam worker peramban khusus dengan runtime QuickJS tanpa kapabilitas. Runtime ini tidak memiliki akses jaringan, DOM, sistem berkas, maupun kredensial host. Mengubah cuplikan ini hanya memengaruhi contoh lokal ini; kode ini tidak memanggil layanan Omnitron apa pun.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

Editor di atas dimulai dengan nilai `code` literal dari widget PDX ini:

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

Jalankan ekspresi awal untuk menghasilkan `[2, 4, 6]`. Ubah pengalinya dan jalankan kembali. Atur ulang ekspresi dengan memuat ulang halaman. Batas waktu terlampaui atau ekspresi yang tidak valid muncul di area hasil; eksekusi berikutnya memulai proses baru yang bersih.

## Membaca konten lebar {#reading-wide-content}

Kode, tabel, diagram, dan daftar simbol API mempertahankan pengguliran bawaannya masing-masing. Bilah gulir internal tetap tipis dan muncul saat kursor diarahkan atau saat fokus papan ketik aktif tanpa mengubah tata letak. Mode sentuh dan kontras tinggi mempertahankan visibilitas bawaan. Gunakan Tab untuk menjangkau blok kode, tabel, atau diagram, lalu tekan tombol panah untuk menggulir; pohon berkas menggunakan kontrol buka-tutupnya yang sudah ada. HTML statis tetap dapat digunakan tanpa JavaScript klien.

Di dalam tabel Markdown, baris tanda hubung menandai tajuk kolom. Tambahkan titik dua di akhir untuk meratakan kolom numerik ke kanan, atau titik dua di kedua ujung untuk meratakannya ke tengah. Panduan ini membawa perbaikan perender Lumen yang mempertahankan pilihan perataan tersebut di HTML dan PDF. Cerminan Markdown-nya mempertahankan perataan asli. Anda dapat memeriksa tabel tersebut di [daftar paket](../reference/packages.md).

## Memverifikasi hasil {#verify-the-result}

Jalankan `lumen check` saat menulis, lalu build dan periksa keluaran sebenarnya. Parser yang menerima suatu widget bukanlah bukti bahwa komponen terdaftarnya berhasil dimuat; ujilah langsung di pratinjau produksi. Periksa fokus papan ketik, viewport sempit, dan kedua tema warna.


## Lihat juga {#see-also}

- [Arsitektur dan batas verifikasi](./architecture.md)
- [Etalase kerja](./showcase.md)
- [Kasus penggunaan](./use-cases.md)
- [Build situs ini](./this-site.md)

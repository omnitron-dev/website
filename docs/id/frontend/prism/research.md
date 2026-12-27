---
sidebar_position: 12
id: "id/frontend/prism/research"
slug: "/id/docs/frontend/prism/research"
title: "Ruang kerja riset"
description: "Dokumen ilmiah, penyuntingan blok, dan graf pengetahuan bertipe dengan tema MUI bersama."
locale: "id"
canonicalId: "frontend/prism/research"
canonicalSha256: "4ec683dfd0b30f75"
---

# Ruang kerja riset {#research-workspaces}

Prism menyediakan komponen yang dapat disusun secara independen untuk aplikasi riset:

| Komponen | Impor | Tanggung jawab |
| --- | --- | --- |
| `ResearchDocument` | `@omnitron-dev/prism/components/research` | Merender Markdown, persamaan, diagram, metadata sumber, dan blok interaktif terdaftar |
| `ResearchEditor` | `@omnitron-dev/prism/components/research-editor` | Menyunting blok ilmiah dan menghasilkan snapshot sumber yang persis |
| `MathInput` | `@omnitron-dev/prism/components/research-editor` | Menyunting LaTeX secara visual di tempat, atau melalui bidang sumbernya |
| `KnowledgeGraph` | `@omnitron-dev/prism/components/knowledge-graph` | Memeriksa entitas dan relasi bertipe melalui graf atau indeks yang dapat dicari |

Impor subpath `styles.css` yang sesuai untuk setiap komponen. Render komponen-komponen
tersebut di bawah tema Prism aplikasi. Tombol, bidang pencarian, dialog penyisipan,
dan menu blok menggunakan MUI, sehingga penimpaan komponen aplikasi dan pengaturan lokal
juga berlaku di dalam ruang kerja.

`parseResearchMarkdown` mengenali persamaan sebaris dan blok tanpa memuat
perender persamaan. Teruskan `sourceProfile="docusaurus"` ke `ResearchDocument` atau
`parseResearchMarkdown` saat merender dokumen yang mendeklarasikan anchor heading `{#id}`
eksplisit dan tautan `#fragment` dengan namespace (profil default `'research'`
memperlakukan heading secara harfiah). Pembaca dan penyunting merender melalui dependensi KaTeX
yang dideklarasikan Prism; tokenizer Markdown disertakan bersama Prism. Konsumen tidak perlu
menimpa versi perender kedua. Diagram dipusatkan hingga lebar alaminya
dan menyusut hingga 75% pada layar sempit sebelum menggulir secara horizontal; perender kustom
dapat berbagi ukuran yang sama melalui `diagramMediaStyle(viewBox, fit)` dan
`useDiagramFontRevision(fontFamily)` dari `@omnitron-dev/prism/components/doc-layout`.

## Satu sistem visual {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="id" />

Warna berasal dari `theme.palette`; radius penyunting dan graf berasal dari
`theme.shape.borderRadius`. Timpa nilai-nilai ini melalui
[tema Prism](./theme.md), alih-alih menambahkan CSS `button` atau `input` global.
Komponen ilmiah juga mengekspos dua variabel CSS yang diwariskan:

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

Variabel pertama mengontrol batas struktural. Variabel kedua mengontrol fokus papan ketik
dan indikator penyisipan penyunting. Pemilihan mengubah warna tanpa menggeser
tata letak. Simpul, kontrol, sisi React Flow, dan indeks yang dapat dicari mewarisi
palet yang sama. Kontrol kanvas asli tetap terlingkup pada graf.

`className` dan `sx` memungkinkan komposisi per instans. Label graf dan penyunting dapat
dikonfigurasi; teruskan objek `labels` untuk melokalisasi kontrolnya. Slot `renderDetails`
graf dapat berisi informasi revisi dan verifikasi khusus aplikasi
tanpa menggandengkan Prism ke backend aplikasi tersebut.

## Pisahkan semantik dokumen dan pengetahuan {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="id" />

`ResearchEditor` menerima `initialSource`. Callback `onChange`-nya mengirimkan
`ResearchSnapshot`; panggil `getSource()` untuk memperoleh sumber saat ini yang persis.
Metode imperatif `ResearchEditorHandle.getSnapshot()` membaca status yang sama,
termasuk transaksi terakhir yang dikirimkan. Ganti kunci React saat memuat
edisi yang berbeda, atau rekonsiliasikan draf yang ada secara eksplisit sebelum
menggantinya. `readOnly` menonaktifkan penyuntingan pada permukaan contenteditable itu sendiri.

Widget ilmiah terdaftar menggunakan entri tipe/versi eksplisit. Dokumen
tidak dapat mengotorisasi widget baru yang dapat dieksekusi. Blok sumber yang tidak didukung tetap
dipertahankan, dan mengubah registri widget host tidak membuang draf.

`KnowledgeGraph` menerima `KnowledgeGraphData` dengan identitas entitas dan relasi
yang stabil. Relasi memiliki port input/output yang terurut: relasi tidak diratakan
menjadi sisi berpasangan yang sembarang. Komponen memvalidasi referensi sebelum
proyeksi dan membatasi lingkungan yang ditampilkan dengan `visibleBudget`.
Relasi yang dihilangkan dihitung secara eksplisit. Menyeret mengubah koordinat visual
melalui `onLayoutChange`; tindakan ini tidak mengubah relasi pengetahuan.

Peran sisi diukur dan ditempatkan bersama-sama, dengan kotak label yang tidak saling tumpang tindih
dan juga menghindari batas simpul. Garis penunjuk bertitik mempertahankan asosiasi dengan label
yang bergeser; peran yang berulang tidak pernah digabungkan. `edgeLabelGap` dan `edgeLabelMaxWidth`
mengonfigurasi jarak dan pembungkusan teks. Fit-to-view mencakup bentangan label. Mengklik
garis akan memilih relasi; menyeret tetap hanya mengubah koordinat.
Memperluas graf akan membuka dialog layar penuh yang nama aksesibelnya berasal dari
judul graf yang terlihat (`labels.title`), dan menekan Escape atau Ciutkan
mengembalikan fokus papan ketik ke tombol Perluas sebaris (`labels.expand` /
`labels.collapse`).

Host memiliki tanggung jawab atas persistensi, izin, pemilihan revisi, dan pemeriksaan bukti.
Pilihan visual atau persamaan yang dirender bukanlah sertifikat bukti. Berikan
status terverifikasi dan diagnostik dari host melalui `renderDetails` dan
komponen Prism biasa.

## Persamaan di tempat {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="id" />

Persamaan sebaris dan tampilan terbuka di dalam dokumen. Klik sebuah persamaan, atau
masuk ke persamaan sebaris yang berdekatan dengan tombol panah. `Ctrl/Command + Shift + M`
menyisipkan persamaan sebaris. `Escape` atau `Enter` kembali ke dokumen;
`Shift + Enter` tetap tersedia untuk MathLive. Panah batas bernavigasi keluar dari
rumus. Persamaan tampilan tanpa tetangga teks yang dapat dijangkau akan membuat satu
paragraf yang dapat disunting saat keluar. Suntingan rumus berpartisipasi dalam riwayat
undo/redo dokumen, termasuk suntingan dari bidang sumber LaTeX.

```tsx
<ResearchEditor
  initialSource={source}
  onChange={(snapshot) => saveDraft(snapshot.getSource())}
  math={{
    locale: 'en',
    maxLength: 16_384,
    labels: { field: 'Equation', done: 'Return to document' },
    options: { mathVirtualKeyboardPolicy: 'manual' },
  }}
/>
```

`math.labels` melokalisasi kontrol host; `math.locale` memilih lokal
MathLive. MathLive menggunakan lokal dan papan ketik virtual untuk seluruh dokumen. Penyunting pada
satu halaman sebaiknya berbagi lokal aplikasi. Host dapat mengonfigurasi makro,
pintasan sebaris, dan pengikatan tombol melalui `math.options`. Ini adalah pengaturan awal
yang tepercaya: pasang ulang input untuk menggantinya. Teks dokumen yang diimpor
tidak pernah memasok konfigurasi yang dapat dieksekusi.

`MathInput` juga dapat digunakan secara independen. Berikan `value` dan
`onChange` yang terkontrol; mengembalikan `false` akan menolak suntingan secara sinkron. `onExit` menyerahkan
fokus kembali ke host, dan `onHistory` mendelegasikan undo/redo ke riwayat
transaksinya. `readOnly`, label, dan nilai tetap reaktif. Host memiliki penyimpanan draf
dan resolusi konflik.

Mesin visualnya adalah [MathLive](https://mathlive.io/mathfield/guides/integration/),
yang dimuat saat penyuntingan pertama. Font dibundel secara lokal; komponen tidak memuat
aset CDN, berkas suara, atau mesin komputasi. Kontrol MUI dan warna papan ketik
mewarisi tema Prism. Pembersih (*sanitizer*) mempertahankan tata letak matematika, penampung input
yang dapat disunting, dan ikon SVG lokal sambil menghapus markup aktif serta referensi
sumber daya eksternal. Jika pemuatan visual gagal, bidang sumber LaTeX tetap dapat digunakan.

Blok yang tidak disentuh mempertahankan sumbernya yang persis, termasuk akhiran baris. Blok yang
disunting diserialisasikan sebagai Markdown/LaTeX; blok tetangga yang tidak disentuh tetap
identik secara bita. Metadata matematika yang tidak didukung tetap berada di penyunting blok yang
mempertahankan sumber. Slot visual yang kosong disimpan secara eksplisit sebagai `\placeholder{}`. Kesalahan
sintaksis tetap terlihat bersama sumbernya. Batasan input dan dokumen menolak
perubahan secara atomik alih-alih menyimpan ekspresi yang terpotong.

Ini adalah penyuntingan notasi. Proses ini tidak menetapkan kesetaraan matematis,
memvalidasi bukti, atau memberikan sertifikat; operasi tersebut merupakan milik layanan
verifikasi host. Batasan panjang tidak menetapkan batas waktu untuk LaTeX
sembarang atau makro tepercaya yang ditentukan pengguna.

### Lencana observasi pada graf pengetahuan {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` dan `KnowledgeRelation` menerima properti opsional `badges: readonly KnowledgeBadge[]`.
Setiap lencana memiliki `label` dan `tone` MUI opsional (`default`, `info`, `success`, `warning`, `error`).
Kanvas dan indeks merender chip MUI yang membungkus (*wrapping*) dengan cara yang sama; teks lencana berpartisipasi dalam pencarian indeks.
Memperbarui observasi akan mempertahankan identitas objek, pilihan, dan struktur insidensi.

Lencana adalah observasi yang disediakan oleh host. Prism tidak menyimpulkan validitas bukti atau kebaruan dependensi
dari warna, relasi, maupun tata letak yang berhasil. Pisahkan dimensi yang independen, misalnya
`Judgment verified` dan `Review dependencies`, serta pertahankan identitas observasi yang persis di inspektor.

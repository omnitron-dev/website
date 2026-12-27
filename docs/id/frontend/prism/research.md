---
sidebar_position: 12
id: "id/frontend/prism/research"
slug: "/id/docs/frontend/prism/research"
title: "Ruang kerja riset"
description: "Dokumen ilmiah, pengeditan blok, dan grafik pengetahuan bertipe dengan tema MUI bersama."
locale: "id"
canonicalId: "frontend/prism/research"
canonicalSha256: "bc6951a224bede46"
---

# Ruang kerja riset {#research-workspaces}

Prism menyediakan komponen yang dapat disusun secara independen untuk aplikasi riset:

| Komponen | Impor | Tanggung Jawab |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison` | `@omnitron-dev/prism/components/research` | Merender Markdown, persamaan, diagram, artikel multi-halaman terindeks, perbandingan berhalaman, dan kutipan yang dipetakan secara tepat ke sumber (`createResearchArticle`, `createResearchQuoteMapper`) |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | Mengedit blok ilmiah, tabel, dan persamaan LaTeX visual dengan kolaborasi langsung Netron (`ResearchCollaboration`, `createNetronResearchTransport`), draf luring yang tahan lama (`openResearchDraft`, `listResearchDrafts`), riwayat revisi, diskusi tertaut, dan saran |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox` | `@omnitron-dev/prism/components/research-editor` | Merancang rute peninjauan multi-tahap bersyarat (`createResearchRoute`, `researchRouteError`), memeriksa analitik dan tren peninjauan (`exportReviewOverview`, `researchReviewMetrics`), serta mengelola notifikasi kotak masuk pribadi |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | Memeriksa entitas, relasi bertipe, dan lingkungan bersarang dengan navigasi yang mempertahankan fokus dan port terbatas |

Impor subjalur `styles.css` yang sesuai untuk setiap komponen. Render komponen-komponen tersebut
di bawah tema Prism aplikasi. Tombol, kolom pencarian, dialog penyisipan,
dan menu blok menggunakan MUI, sehingga penggantian komponen aplikasi dan pengaturan lokal
juga berlaku di dalam ruang kerja.

`parseResearchMarkdown` mengenali persamaan sebaris (*inline*) dan blok tanpa memuat
perender persamaan. Teruskan `sourceProfile="docusaurus"` ke `ResearchDocument` atau
`parseResearchMarkdown` saat merender dokumen yang mendeklarasikan jangkar heading
`{#id}` eksplisit dan tautan `#fragment` dengan namespace (profil default `'research'`
memperlakukan heading secara harfiah). Pembaca dan editor merender melalui dependensi KaTeX
yang dideklarasikan Prism; tokenizer Markdown disertakan bersama Prism. Konsumen tidak perlu
mengganti versi perender kedua. Diagram disejajarkan ke tengah hingga lebar alaminya
dan menyusut menjadi 75% pada layar sempit sebelum menggulir secara horizontal; perender
kustom dapat berbagi ukuran yang sama melalui `diagramMediaStyle(viewBox, fit)` dan
`useDiagramFontRevision(fontFamily)` dari `@omnitron-dev/prism/components/doc-layout`.

## Satu sistem visual {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="id" />

Warna berasal dari `theme.palette`; radius editor dan grafik berasal dari
`theme.shape.borderRadius`. Ganti nilai-nilai ini melalui
[tema Prism](./theme.md), alih-alih menambahkan CSS global untuk `button` atau `input`.
Komponen ilmiah juga mengekspos dua variabel CSS yang diwariskan:

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

Yang pertama mengontrol batas struktural. Yang kedua mengontrol fokus keyboard
dan indikator penyisipan editor. Seleksi mengubah warna tanpa menggeser
tata letak. Node, kontrol, sisi (*edge*), dan indeks yang dapat dicari dari React Flow mewarisi
palet yang sama. Kontrol kanvas bawaan tetap terlingkup pada grafik.

`className` dan `sx` memungkinkan komposisi per instans. Label grafik dan editor dapat
dikonfigurasi; teruskan objek `labels` untuk melokalkan kontrolnya. Slot
`renderDetails` pada grafik dapat berisi informasi revisi dan verifikasi spesifik aplikasi
tanpa mengikat Prism ke backend aplikasi tersebut.

## Pisahkan semantik dokumen dan pengetahuan {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="id" />

`ResearchEditor` menerima `initialSource`. Callback `onChange`-nya mengirimkan
`ResearchSnapshot`; panggil `getSource()` untuk mendapatkan sumber persis saat ini.
`ResearchEditorHandle.getSnapshot()` imperatif membaca status yang sama,
termasuk transaksi terakhir yang dikirimkan. Ganti kunci React saat memuat
edisi yang berbeda, atau rekonsiliasi draf yang ada secara eksplisit sebelum
menggantinya. `readOnly` menonaktifkan pengeditan pada permukaan contenteditable itu sendiri.

Widget ilmiah terdaftar menggunakan entri tipe/versi eksplisit. Sebuah dokumen
tidak dapat mengotorisasi widget baru yang dapat dieksekusi. Blok sumber yang tidak didukung
tetap dipertahankan, dan mengubah registri widget host tidak akan membuang draf.

`KnowledgeGraph` menerima `KnowledgeGraphData` dengan identitas entitas dan relasi
yang stabil. Relasi memiliki port input/output berurutan: relasi tidak diratakan
menjadi sisi berpasangan sembarangan. Komponen memvalidasi referensi sebelum
proyeksi dan membatasi lingkungan yang ditampilkan dengan `visibleBudget`.
Relasi yang dihilangkan dihitung secara eksplisit. Menyeret mengubah koordinat visual
melalui `onLayoutChange`; hal itu tidak mengubah relasi pengetahuan.

Peran sisi diukur dan ditempatkan bersama-sama, dengan kotak label yang tidak saling tumpang tindih
dan juga menghindari batas node. Garis penunjuk bertitik mempertahankan asosiasi dengan label
yang bergeser; peran berulang tidak pernah digabungkan. `edgeLabelGap` dan `edgeLabelMaxWidth`
mengonfigurasi spasi dan pembungkusan teks. Fit-to-view mencakup area label. Mengklik
garis akan memilih relasi; menyeret tetap hanya mengubah koordinat.
Memperluas grafik membuka dialog layar penuh yang nama aksesibelnya berasal dari
judul grafik yang terlihat (`labels.title`), dan menekan Escape atau Collapse
mengembalikan fokus keyboard ke tombol Expand sebaris (`labels.expand` /
`labels.collapse`).

Host memiliki tanggung jawab atas persistensi, izin, pemilihan revisi, dan pemeriksaan bukti.
Seleksi visual atau persamaan yang dirender bukanlah sertifikat bukti. Sediakan
status terverifikasi dan diagnostik dari host melalui `renderDetails` dan
komponen Prism biasa.

## Persamaan di tempat {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="id" />

Persamaan sebaris dan tampilan (*display*) terbuka di dalam dokumen. Klik sebuah persamaan, atau
masuki persamaan sebaris yang berdekatan dengan tombol panah. `Ctrl/Command + Shift + M`
menyisipkan persamaan sebaris. `Escape` atau `Enter` kembali ke dokumen;
`Shift + Enter` tetap tersedia untuk MathLive. Panah batas menavigasi keluar dari
rumus. Persamaan tampilan tanpa tetangga teks yang dapat dijangkau akan membuat satu
paragraf yang dapat diedit saat keluar. Pengeditan rumus berpartisipasi dalam riwayat
urung/ulangi (*undo/redo*) dokumen, termasuk pengeditan dari kolom sumber LaTeX.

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

`math.labels` melokalkan kontrol host; `math.locale` memilih lokal MathLive.
MathLive menggunakan lokal dan keyboard virtual di seluruh dokumen. Editor pada
satu halaman harus berbagi lokal aplikasi. Host dapat mengonfigurasi makro,
pintasan sebaris, dan pengikatan tombol melalui `math.options`. Ini adalah pengaturan awal
yang tepercaya: pasang ulang (*remount*) input untuk menggantinya. Teks dokumen yang diimpor
tidak pernah menyediakan konfigurasi yang dapat dieksekusi.

`MathInput` juga dapat digunakan secara independen. Berikan `value` dan
`onChange` yang terkontrol; mengembalikan `false` akan menolak pengeditan secara sinkron. `onExit` mengembalikan
fokus ke host, dan `onHistory` mendelegasikan urung/ulangi ke riwayat transaksinya.
`readOnly`, label, dan nilai tetap reaktif. Host memiliki penyimpanan draf
dan resolusi konflik.

Mesin visualnya adalah [MathLive](https://mathlive.io/mathfield/guides/integration/),
yang dimuat pada pengeditan pertama. Font dibundel secara lokal; komponen tidak memuat
aset CDN, berkas suara, atau mesin komputasi. Kontrol MUI dan warna keyboard
mewarisi tema Prism. Pembersih (*sanitizer*) mempertahankan tata letak matematis, sink input
yang dapat diedit, dan ikon SVG lokal sambil menghapus markup aktif serta referensi
sumber daya eksternal. Jika pemuatan visual gagal, kolom sumber LaTeX tetap dapat digunakan.

Blok yang tidak disentuh mempertahankan sumber persisnya, termasuk akhiran baris. Blok yang diedit
diserialisasi sebagai Markdown/LaTeX; blok tetangga yang tidak disentuh tetap
identik secara byte. Metadata matematika yang tidak didukung tetap berada di editor blok
yang mempertahankan sumber. Slot visual yang kosong disimpan secara eksplisit sebagai `\placeholder{}`. Kesalahan
sintaks tetap terlihat bersama sumbernya. Batas input dan dokumen menolak perubahan
secara atomik alih-alih menyimpan ekspresi yang terpotong.

Ini adalah pengeditan notasi. Ini tidak menetapkan ekuivalensi matematis,
memvalidasi bukti, atau memberikan sertifikat; operasi tersebut menjadi milik layanan
verifikasi host. Batas panjang tidak menetapkan batas waktu untuk LaTeX arbitrer
atau makro tepercaya yang ditentukan pengguna.

### Lencana observasi dalam grafik pengetahuan {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` dan `KnowledgeRelation` menerima `badges: readonly KnowledgeBadge[]` opsional.
Setiap lencana memiliki `label` dan `tone` MUI opsional (`default`, `info`, `success`, `warning`, `error`).
Kanvas dan indeks merender chip MUI yang membungkus sama; teks lencana berpartisipasi dalam pencarian indeks.
Memperbarui observasi mempertahankan identitas objek, seleksi, dan struktur insidensi.

Lencana adalah observasi yang disediakan host. Prism tidak menyimpulkan validitas bukti atau kemutakhiran dependensi
dari warna, relasi, atau tata letak yang berhasil. Pisahkan dimensi independen, misalnya
`Judgment verified` dan `Review dependencies`, dan pertahankan identitas observasi persisnya di inspektur.

Gunakan `useKnowledgeNavigation` dari `@omnitron-dev/prism/components/knowledge-graph`
saat menavigasi lingkungan bersarang (`KnowledgeLocation`,
`KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) agar fokus dan batas port berulang
tetap dapat diprediksi di seluruh transisi grafik.

## Pengeditan kolaboratif, draf, dan alur kerja peninjauan {#collaborative-editing-and-reviews}

Saat dipasangkan dengan [`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx),
`@omnitron-dev/prism/components/research-editor` menyediakan primitif pengeditan kolaboratif
dan peninjauan publikasi ujung-ke-ujung:

- **Kolaborasi langsung & draf luring:** `CollaborativeResearchEditor` membungkus
  `ResearchEditor` dengan `ResearchCollaboration` dan
  `createNetronResearchTransport`, mengalirkan pengeditan rentang, seleksi rekan
  (`ResearchPeerSelection`), riwayat revisi (`ResearchHistoryTransport`), dan
  resolusi konflik tingkat wilayah (`ResearchMergePlan`), sambil menyimpan
  draf luring yang tahan lama melalui `openResearchDraft` dan `listResearchDrafts`
  (memunculkan `ResearchDraftConflictError` atau `ResearchDraftRevokedError` pada
  sesi bersamaan atau yang dicabut).
- **Artikel besar, tabel & matematika visual:** `createResearchArticle` /
  `createResearchArticleAsync` mengindeks manuskrip ilmiah besar menjadi
  halaman berposisi sumber (`ResearchArticle`, `ResearchComparison`,
  `createResearchQuoteMapper`), sementara `ResearchEditor` mendukung pengeditan di seluruh
  halaman artikel, merestrukturisasi tabel di TipTap, dan mempertahankan draf persamaan
  selama pengindeksan ulang.
- **Diskusi, saran & alur kerja:** `ResearchDiscussions`,
  `ResearchSuggestions`, `ResearchWorkflow`, dan `ResearchNotifications` menghubungkan
  utas bagian tertaut, sebutan `@`, perubahan yang diusulkan, dan status persetujuan
  multi-tahap ke transport RPC Titan-Lumen.
- **Rute peninjauan, analitik & kotak masuk:** `ResearchRouteBuilder` mengedit rute
  persetujuan bersarang bersyarat dan tahap peninjau; `ResearchReviewDashboard` dan
  `ResearchReviewInsights` memfilter jendela peninjauan langsung, menavigasi dari bilah tren
  ke dokumen yang cocok, dan mengekspor laporan CSV/JSON resmi
  (`exportReviewOverview`); `ResearchNotificationCenter` dan `ResearchInbox`
  menampilkan item kotak masuk pribadi dan menyinkronkan tanda terima baca melalui Netron.

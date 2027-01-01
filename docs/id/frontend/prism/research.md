---
sidebar_position: 12
id: "id/frontend/prism/research"
slug: "/id/docs/frontend/prism/research"
title: "Ruang kerja riset"
description: "Dokumen ilmiah, penyuntingan blok, dan graf pengetahuan bertipe dengan tema MUI bersama."
locale: "id"
canonicalId: "frontend/prism/research"
canonicalSha256: "e96c775f8eab0097"
---

# Ruang kerja riset {#research-workspaces}

Prism menyediakan komponen yang dapat dikomposisikan secara independen untuk aplikasi riset:

| Komponen | Impor | Tanggung Jawab |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison`, `ResearchDiagram` | `@omnitron-dev/prism/components/research` | Merender Markdown, persamaan matematika, diagram Mermaid mandiri (daftar izinkan flowchart teks ketat `embeddedMedia="text"`), artikel multi-halaman terindeks, perbandingan berhalaman (dengan navigasi perubahan terkontrol/tidak terkontrol dan `renderChangeActions`), serta kutipan yang dipetakan ke sumber secara presisi (`createResearchArticle`, `createResearchQuoteMapper`) |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | Menyunting blok ilmiah, tabel, dan persamaan LaTeX visual dengan kolaborasi Netron langsung (`ResearchCollaboration`, `createNetronResearchTransport`), draf luring yang persisten (`openResearchDraft`, `listResearchDrafts`), riwayat revisi, diskusi tertaut, dan saran |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox` | `@omnitron-dev/prism/components/research-editor` | Merancang rute tinjauan multi-tahap bersyarat (`createResearchRoute`, `researchRouteError`), memeriksa analitik dan tren tinjauan (`exportReviewOverview`, `researchReviewMetrics`), serta mengelola notifikasi kotak masuk pribadi |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | Memeriksa entitas, relasi bertipe, dan lingkungan sekitar (*neighbourhood*) bersarang dengan navigasi yang menjaga fokus serta port terbatas |

Impor subpath `styles.css` yang sesuai untuk setiap komponen. Render komponen-komponen tersebut di bawah tema Prism aplikasi. Tombol, kolom pencarian, dialog penyisipan, dan menu blok menggunakan MUI, sehingga penimpaan komponen aplikasi dan pengaturan lokal juga berlaku di dalam ruang kerja.

`parseResearchMarkdown` mengenali persamaan sebaris dan blok tanpa memuat perender persamaan. Teruskan `sourceProfile="docusaurus"` ke `ResearchDocument` atau `parseResearchMarkdown` saat merender dokumen yang mendeklarasikan jangkar heading eksplisit `{#id}`, tautan `#fragment` bernamespace, dan callout bergaya Docusaurus (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, callout bersarang melalui titik dua tambahan pada pasangan terluar, pembuka literal yang tidak berpasangan dengan batas kedalaman diterapkan sebelum perataan (*flattening*), pembatas (*fence*) utuh di dalam kode/matematika/HTML mentah, dan callout tepat setelah komentar HTML lengkap atau `<div>` berpasangan sederhana; blok HTML yang kompleks memerlukan baris kosong; profil default `'research'` memperlakukan heading secara literal). Pembaca dan editor merender melalui dependensi KaTeX yang dideklarasikan oleh Prism; tokenizer Markdown sudah disertakan bersama Prism. Konsumen tidak perlu menimpa versi perender kedua. Diagram dipusatkan hingga lebar alaminya dan menyusut menjadi 75% pada layar sempit sebelum menggulir secara horizontal; perender kustom dapat berbagi ukuran yang sama melalui `diagramMediaStyle(viewBox, fit)` dan `useDiagramFontRevision(fontFamily)` dari `@omnitron-dev/prism/components/doc-layout`.

## Satu sistem visual {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="id" />

Warna berasal dari `theme.palette`; radius editor dan graf berasal dari `theme.shape.borderRadius`. Timpa nilai ini melalui [tema Prism](./theme.md), alih-alih menambahkan CSS global `button` atau `input`. Komponen ilmiah juga mengekspos dua variabel CSS yang diwariskan:

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

Variabel pertama mengontrol batas struktural. Variabel kedua mengontrol fokus papan ketik dan indikator penyisipan editor. Seleksi mengubah warna tanpa menggeser tata letak. Node React Flow, kontrol, edge, dan indeks yang dapat dicari mewarisi palet yang sama. Kontrol kanvas bawaan tetap terbatas cakupannya pada graf.

`className` dan `sx` memungkinkan komposisi per instans. Label graf dan editor dapat dikonfigurasi; teruskan objek `labels` untuk melokalkan kontrolnya. Slot `renderDetails` pada graf dapat berisi informasi revisi dan verifikasi spesifik aplikasi tanpa mengikat Prism ke backend aplikasi tersebut.

## Pisahkan semantik dokumen dan pengetahuan {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="id" />

`ResearchEditor` menerima `initialSource`. Callback `onChange`-nya memberikan `ResearchSnapshot`; panggil `getSource()` untuk mendapatkan sumber persis saat ini. Metode imperatif `ResearchEditorHandle.getSnapshot()` membaca status yang sama, termasuk transaksi terakhir yang dikirimkan. Jika filter ProseMirror menolak transaksi dokumen, sumber blok, atau penyuntingan tautan, editor memunculkan `source_rejected` dan menjaga dialog penyuntingan tetap terbuka dengan masukan pengguna tetap utuh. Ganti kunci React saat memuat edisi yang berbeda, atau rekonsiliasikan draf yang ada secara eksplisit sebelum menggantinya. `readOnly` menonaktifkan penyuntingan pada permukaan contenteditable itu sendiri.

Widget ilmiah terdaftar menggunakan entri tipe/versi eksplisit. Suatu dokumen tidak dapat mengotorisasi widget baru yang dapat dieksekusi. Blok sumber yang tidak didukung tetap dipertahankan, dan mengubah registri widget host tidak akan membuang draf.

`KnowledgeGraph` menerima `KnowledgeGraphData` dengan identitas entitas dan relasi yang stabil. Relasi memiliki port input/output yang terurut: relasi tersebut tidak diratakan menjadi edge berpasangan yang sembarang. Komponen memvalidasi referensi sebelum proyeksi dan membatasi lingkungan sekitar yang ditampilkan dengan `visibleBudget`. Relasi yang dihilangkan dihitung secara eksplisit. Menyeret akan mengubah koordinat visual melalui `onLayoutChange`; hal ini tidak mengubah relasi pengetahuan.

Peran edge diukur dan ditempatkan bersama, dengan kotak label yang tidak saling tumpang tindih dan juga menghindari batas node. Garis penunjuk bertitik mempertahankan asosiasi dengan label yang digeser; peran yang berulang tidak pernah digabungkan. `edgeLabelGap` dan `edgeLabelMaxWidth` mengonfigurasi jarak dan pembungkusan teks. Fit-to-view mencakup area label. Mengklik sebuah garis akan memilih relasi tersebut; menyeret tetap hanya mengubah koordinat. Memperluas graf akan membuka dialog layar penuh yang nama aksesibelnya berasal dari judul graf yang terlihat (`labels.title`), dan menekan Escape atau Collapse mengembalikan fokus papan ketik ke tombol Expand sebaris (`labels.expand` / `labels.collapse`).

Host memiliki kendali atas persistensi, izin, pemilihan revisi, dan pemeriksaan pembuktian. Seleksi visual atau persamaan yang dirender bukanlah sertifikat pembuktian. Berikan status terverifikasi dan diagnostik dari host melalui `renderDetails` dan komponen Prism biasa.

## Persamaan langsung di tempat {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="id" />

Persamaan sebaris dan tampilan blok (*display*) terbuka di dalam dokumen. Klik sebuah persamaan, atau masuk ke persamaan sebaris di sebelahnya menggunakan tombol panah. `Ctrl/Command + Shift + M` menyisipkan persamaan sebaris. `Escape` atau `Enter` kembali ke dokumen; `Shift + Enter` tetap tersedia untuk MathLive. Tombol panah batas menavigasi keluar dari rumus. Persamaan tampilan blok tanpa tetangga teks yang dapat dijangkau akan membuat satu paragraf yang dapat disunting saat keluar. Suntingan rumus berpartisipasi dalam riwayat urung/ulang (*undo/redo*) dokumen, termasuk suntingan dari kolom sumber LaTeX.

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

`math.labels` melokalkan kontrol host; `math.locale` memilih lokal MathLive. MathLive menggunakan lokal dan papan ketik virtual untuk seluruh dokumen. Editor pada satu halaman sebaiknya berbagi lokal aplikasi. Host dapat mengonfigurasi makro, pintasan sebaris, dan pengikatan tombol melalui `math.options`. Ini adalah pengaturan awal yang tepercaya: pasang ulang (*remount*) input untuk menggantinya. Teks dokumen yang diimpor tidak pernah menyediakan konfigurasi yang dapat dieksekusi.

`MathInput` juga dapat digunakan secara independen. Berikan `value` dan `onChange` yang terkontrol; mengembalikan `false` akan menolak suntingan secara sinkron. `onExit` mengembalikan fokus ke host, dan `onHistory` mendelegasikan urung/ulang ke riwayat transaksinya. `readOnly`, label, dan nilai tetap reaktif. Host memiliki kendali atas penyimpanan draf dan resolusi konflik.

Mesin visualnya adalah [MathLive](https://mathlive.io/mathfield/guides/integration/), yang dimuat pada penyuntingan pertama. Font dibundel secara lokal; komponen tidak memuat aset CDN, berkas suara, atau mesin komputasi. Kontrol MUI dan warna papan ketik mewarisi tema Prism. Sebuah pembersih (*sanitizer*) mempertahankan tata letak matematis, sink masukan yang dapat disunting, dan ikon SVG lokal sambil menghapus markup aktif dan referensi sumber daya eksternal. Jika pemuatan visual gagal, kolom sumber LaTeX tetap dapat digunakan.

Blok yang tidak disentuh mempertahankan sumber persisnya, termasuk akhiran baris. Blok yang disunting diserialisasikan sebagai Markdown/LaTeX; blok tetangga yang tidak disentuh tetap identik secara byte. Metadata matematika yang tidak didukung tetap berada di editor blok yang mempertahankan sumber. Slot visual kosong disimpan secara eksplisit sebagai `\placeholder{}`. Kesalahan sintaksis tetap terlihat bersama sumbernya. Batas masukan dan dokumen menolak perubahan secara atomik alih-alih menyimpan ekspresi yang terpotong.

Ini adalah penyuntingan notasi. Ini tidak menetapkan ekuivalensi matematis, memvalidasi pembuktian, atau memberikan sertifikat; operasi tersebut merupakan tanggung jawab layanan verifikasi host. Batas panjang tidak menetapkan batas waktu untuk LaTeX sembarang atau makro tepercaya yang didefinisikan pengguna.

### Lencana observasi pada graf pengetahuan {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` dan `KnowledgeRelation` menerima `badges: readonly KnowledgeBadge[]` opsional.
Setiap lencana memiliki `label` dan `tone` MUI opsional (`default`, `info`, `success`, `warning`, `error`).
Kanvas dan indeks merender chip MUI pembungkus yang sama; teks lencana ikut serta dalam pencarian indeks.
Memperbarui observasi mempertahankan identitas objek, seleksi, dan struktur insidensi.

Lencana adalah observasi yang disediakan oleh host. Prism tidak menyimpulkan validitas pembuktian atau kekinian dependensi dari warna, relasi, atau tata letak yang berhasil. Jaga agar dimensi independen tetap terpisah, misalnya `Judgment verified` dan `Review dependencies`, dan pertahankan identitas observasi yang persis di dalam inspektor.

Gunakan `useKnowledgeNavigation` dari `@omnitron-dev/prism/components/knowledge-graph` saat menavigasi lingkungan sekitar bersarang (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) agar fokus dan batas port berulang tetap dapat diprediksi di seluruh transisi graf. Subpath yang sama mengekspor utilitas model graf `validateKnowledgeGraph`, `projectKnowledgeGraph`, `incidenceGraph`, dan `defaultKnowledgeGraphLabels` untuk memvalidasi dan memproyeksikan tampilan terbatas di luar React.

## Pengeditan kolaboratif, draf, dan alur kerja peninjauan {#collaborative-editing-and-reviews}

Saat dipasangkan dengan [`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx),
`@omnitron-dev/prism/components/research-editor` menyediakan primitif
pengeditan kolaboratif dan peninjauan publikasi secara menyeluruh:

- **Kolaborasi langsung & draf luring:** `CollaborativeResearchEditor` membungkus
  `ResearchEditor` dengan `ResearchCollaboration` dan
  `createNetronResearchTransport`, mengalirkan suntingan rentang, pilihan rekan
  (`ResearchPeerSelection`), riwayat revisi (`ResearchHistoryTransport`), serta
  resolusi konflik tingkat wilayah (`ResearchMergePlan`), sekaligus menyimpan
  draf luring yang persisten melalui `openResearchDraft` dan `listResearchDrafts`
  (memunculkan `ResearchDraftConflictError` atau `ResearchDraftRevokedError` pada
  sesi konkuren atau sesi yang dicabut).
- **Artikel besar, diagram, perbandingan & matematika visual:** `createResearchArticle` /
  `createResearchArticleAsync` mengindeks manuskrip ilmiah berukuran besar ke dalam
  halaman berposisi sumber (`ResearchArticle`, `ResearchComparison` — mendukung
  `initialChangeIndex`, `changeIndex` terkontrol / `onChangeIndexChange(index, change)`
  serta `renderChangeActions(change, index)` — `ResearchDiagram` mandiri dengan
  `embeddedMedia?: 'inline' | 'text'` yang memungkinkan diagram alur khusus teks secara ketat sebelum
  memuat Mermaid sambil mempertahankan mesin non-Mermaid sebagai blok sumber,
  `createResearchQuoteMapper`, `researchArticleLimits`, `researchLimits`; ketika
  `signal` diberikan ke `createResearchArticleAsync`, fungsi ini menyerahkan satu microtask
  sebelum penguraian sinkron pertama sehingga suntingan pada giliran yang sama yang sudah tergantikan melewatkan pekerjaan dan
  segera membersihkan timernya saat dibatalkan), sementara `ResearchEditor` mendukung pengeditan
  lintas halaman artikel, penataan ulang tabel di TipTap, dan mempertahankan draf
  persamaan di seluruh pengindeksan ulang.
- **Diskusi, saran & alur kerja (tipe konfigurasi/transpor):** antarmuka
  TypeScript `ResearchDiscussions`, `ResearchSuggestions`,
  `ResearchWorkflow`, dan `ResearchNotifications` (ekspor khusus tipe yang diteruskan sebagai
  prop ke `CollaborativeResearchEditor`) menghubungkan utas bagian teks berjangkar,
  penyebutan `@`, usulan perubahan, dan status persetujuan bertahap ke transpor
  RPC Titan-Lumen.
- **Rute peninjauan, analitik & kotak masuk:** `ResearchRouteBuilder` mengedit rute
  persetujuan bersarang kondisional dan tahap peninjau (`createResearchRoute`,
  `researchRouteError`); `ResearchReviewDashboard` dan `ResearchReviewInsights`
  memfilter jendela peninjauan langsung (membatasi pemuatan halaman konkuren maksimal 2 per
  kunjungan dan menggabungkan penyegaran susulan), bernavigasi dari bilah tren ke dokumen
  yang cocok, serta mengekspor laporan CSV/JSON yang diotorisasi (`exportReviewOverview`,
  `researchReviewMetrics`); `ResearchNotificationCenter` dan `ResearchInbox`
  menampilkan item kotak masuk pribadi dan menyinkronkan tanda terima telah dibaca melalui Netron.

```tsx
import {
  createResearchArticle,
  createResearchQuoteMapper,
  type ResearchChange,
  type ResearchRevision,
} from '@omnitron-dev/prism/components/research';
import {
  openResearchDraft,
  ResearchDraftConflictError,
  createResearchRoute,
  type ResearchDraftScope,
  type ResearchRouteDesigner,
} from '@omnitron-dev/prism/components/research-editor';
import { validateKnowledgeGraph, type KnowledgeGraphData } from '@omnitron-dev/prism/components/knowledge-graph';

export function inspectManuscript(
  base: ResearchRevision,
  next: ResearchRevision,
  changes: readonly ResearchChange[],
  designer: ResearchRouteDesigner,
  graph: KnowledgeGraphData,
) {
  const article = createResearchArticle(next.source, { documentId: 'paper-1' });
  const quoteMapper = createResearchQuoteMapper(base, next, changes);
  const route = createResearchRoute(designer);
  validateKnowledgeGraph(graph); // throws on invalid entities or relation references
  return { pages: article.pages.length, quoteMapper, route };
}

export async function loadOfflineDraft(scope: ResearchDraftScope) {
  try {
    return await openResearchDraft(scope);
  } catch (err) {
    if (err instanceof ResearchDraftConflictError) return null;
    throw err;
  }
}
```

---
sidebar_position: 12
id: "id/frontend/prism/research"
slug: "/id/docs/frontend/prism/research"
title: "Ruang kerja riset"
description: "Dokumen ilmiah, penyuntingan blok, dan grafik pengetahuan bertipe dengan tema MUI bersama."
locale: "id"
canonicalId: "frontend/prism/research"
canonicalSha256: "c946942a2327718a"
---

# Ruang kerja riset {#research-workspaces}

Prism menyediakan komponen yang dapat disusun secara independen untuk aplikasi riset:

| Komponen | Impor | Tanggung jawab |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison`, `ResearchDiagram` | `@omnitron-dev/prism/components/research` | Merender Markdown, persamaan, diagram Mermaid mandiri (daftar izin diagram alur teks ketat `embeddedMedia="text"`), artikel multi-halaman terindeks, perbandingan berhalaman (dengan navigasi perubahan terkontrol/tidak terkontrol dan `renderChangeActions`), serta kutipan dengan pemetaan sumber persis (`createResearchArticle`, `createResearchQuoteMapper`) |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | Menyunting blok ilmiah, tabel, dan persamaan LaTeX visual dengan kolaborasi langsung Netron (`ResearchCollaboration`, `createNetronResearchTransport`), draf luring yang tahan lama (`openResearchDraft`, `listResearchDrafts`), riwayat revisi, diskusi berjangkar, dan saran |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter` | `@omnitron-dev/prism/components/research-editor` | Merancang rute peninjauan multi-tahap bersyarat (`createResearchRoute`, `researchRouteError`), memeriksa analitik dan tren peninjauan (`exportReviewOverview`, `researchReviewMetrics`), serta merender notifikasi kotak masuk pribadi yang digerakkan oleh pengendali non-UI `ResearchInbox` (`new ResearchInbox(transport)`) |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | Memeriksa entitas, relasi bertipe, dan lingkungan bersarang dengan navigasi yang mempertahankan fokus serta port terbatas |

Impor subjalur `styles.css` yang sesuai untuk setiap komponen. Render komponen
tersebut di bawah tema Prism aplikasi. Tombol, kolom pencarian, dialog penyisipan,
dan menu blok menggunakan MUI, sehingga penimpaan komponen aplikasi dan pengaturan
lokal juga berlaku di dalam ruang kerja.

`parseResearchMarkdown` mengenali persamaan sebaris dan blok tanpa memuat
perender persamaan. Teruskan `sourceProfile="docusaurus"` ke `ResearchDocument` atau
`parseResearchMarkdown` saat merender dokumen yang mendeklarasikan jangkar judul
`{#id}` eksplisit, tautan `#fragment` bernamespace, dan callout bergaya Docusaurus
(`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, callout bersarang melalui
titik dua tambahan pada pasangan luar, pembuka literal yang tidak berpasangan dengan
batas kedalaman yang diterapkan sebelum perataan, pagar yang utuh di dalam kode/matematika/HTML mentah,
dan callout tepat setelah komentar HTML lengkap atau `<div>` berpasangan sederhana;
blok HTML kompleks memerlukan baris kosong; profil default `'research'` memperlakukan
judul secara literal). Pembaca dan editor merender melalui dependensi KaTeX yang
dideklarasikan Prism; tokenizer Markdown disertakan bersama Prism. Konsumen tidak
perlu menimpa versi perender kedua. Diagram dipusatkan hingga lebar alaminya dan
menyusut hingga 75% pada layar sempit sebelum menggulir secara horizontal; perender
kustom dapat berbagi ukuran yang sama melalui `diagramMediaStyle(viewBox, fit)` dan
`useDiagramFontRevision(fontFamily)` dari `@omnitron-dev/prism/components/doc-layout`.

## Satu sistem visual {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="id" />

Warna berasal dari `theme.palette`; radius editor dan grafik berasal dari
`theme.shape.borderRadius`. Timpa nilai ini melalui [tema Prism](./theme.md),
alih-alih menambahkan CSS global untuk `button` atau `input`. Komponen ilmiah
juga mengekspos dua variabel CSS yang diwariskan:

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

Variabel pertama mengontrol batas struktural. Variabel kedua mengontrol fokus
papan ketik dan indikator penyisipan editor. Seleksi mengubah warna tanpa menggeser
tata letak. Node React Flow, kontrol, sisi, dan indeks yang dapat dicari mewarisi
palet yang sama. Kontrol kanvas asli tetap terlingkup pada grafik.

`className` dan `sx` memungkinkan komposisi per instans. Label grafik dan editor
dapat dikonfigurasi; teruskan objek `labels` untuk melokalkan kontrolnya. Slot
`renderDetails` pada grafik dapat berisi informasi revisi dan verifikasi khusus
aplikasi tanpa mengikat Prism ke backend aplikasi tersebut.

## Pisahkan semantik dokumen dan pengetahuan {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="id" />

`ResearchEditor` menerima `initialSource`. Callback `onChange`-nya memberikan
`ResearchSnapshot`; panggil `getSource()` untuk mendapatkan sumber persis saat ini.
`ResearchEditorHandle.getSnapshot()` imperatif membaca status yang sama, termasuk
transaksi terakhir yang dikirimkan. Jika filter ProseMirror menolak transaksi
penyuntingan dokumen, sumber blok, atau tautan, editor memunculkan `source_rejected`
dan mempertahankan dialog penyuntingan tetap terbuka dengan input pengguna tetap utuh.
Ganti kunci React saat memuat edisi yang berbeda, atau rekonsiliasikan draf yang
ada secara eksplisit sebelum menggantinya. `readOnly` menonaktifkan penyuntingan
pada permukaan contenteditable itu sendiri.

Widget ilmiah terdaftar menggunakan entri tipe/versi eksplisit. Sebuah dokumen
tidak dapat mengotorisasi widget eksekusi baru. Blok sumber yang tidak didukung
tetap dipertahankan, dan mengubah registri widget host tidak akan membuang draf.

`KnowledgeGraph` menerima `KnowledgeGraphData` dengan identitas entitas dan relasi
yang stabil. Relasi memiliki port input/output terurut: relasi tersebut tidak
diratakan menjadi sisi berpasangan yang sembarang. Komponen memvalidasi referensi
sebelum proyeksi dan membatasi lingkungan yang ditampilkan dengan `visibleBudget`.
Relasi yang dihilangkan dihitung secara eksplisit. Menyeret mengubah koordinat
visual melalui `onLayoutChange`; hal itu tidak mengubah relasi pengetahuan.

Peran sisi diukur dan ditempatkan bersama, dengan kotak label yang tidak saling
tumpang tindih dan juga menghindari batas node. Garis penunjuk bertitik mempertahankan
asosiasi dengan label yang digeser; peran berulang tidak pernah digabungkan.
`edgeLabelGap` dan `edgeLabelMaxWidth` mengonfigurasi jarak dan pembungkusan teks.
Fit-to-view mencakup jangkauan label. Mengklik garis memilih relasi; menyeret
tetap hanya mengubah koordinat. Memperluas grafik membuka dialog layar penuh yang
nama aksesibilitasnya berasal dari judul grafik yang terlihat (`labels.title`),
dan menekan Escape atau Collapse mengembalikan fokus papan ketik ke tombol Expand
sebaris (`labels.expand` / `labels.collapse`).

Host memiliki kendali atas persistensi, izin, pemilihan revisi, dan pemeriksaan
bukti. Seleksi visual atau persamaan yang dirender bukanlah sertifikat bukti.
Berikan status terverifikasi dan diagnostik dari host melalui `renderDetails`
dan komponen Prism biasa.

## Persamaan langsung di tempat {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="id" />

Persamaan sebaris dan tampilan dibuka di dalam dokumen. Klik sebuah persamaan,
atau masuk ke persamaan sebaris yang berdekatan dengan tombol panah.
`Ctrl/Command + Shift + M` menyisipkan persamaan sebaris. `Escape` atau `Enter`
kembali ke dokumen; `Shift + Enter` tetap tersedia untuk MathLive. Panah batas
menavigasi keluar dari rumus. Persamaan tampilan tanpa tetangga teks yang dapat
dijangkau akan membuat satu paragraf yang dapat disunting saat keluar. Penyuntingan
rumus berpartisipasi dalam riwayat undo/redo dokumen, termasuk penyuntingan dari
kolom sumber LaTeX.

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
MathLive menggunakan lokal dan papan ketik virtual tingkat dokumen. Editor pada
satu halaman sebaiknya berbagi lokal aplikasi. Host dapat mengonfigurasi makro,
pintasan sebaris, dan pengikatan tombol melalui `math.options`. Ini adalah
pengaturan awal yang tepercaya: pasang ulang input untuk menggantinya. Teks dokumen
yang diimpor tidak pernah menyediakan konfigurasi yang dapat dieksekusi.

`MathInput` juga dapat digunakan secara independen. Berikan `value` dan `onChange`
yang terkontrol; mengembalikan `false` menolak penyuntingan secara sinkron.
`onExit` mengembalikan fokus ke host, dan `onHistory` mendelegasikan undo/redo ke
riwayat transaksinya. `readOnly`, label, dan nilai tetap reaktif. Host memiliki
penyimpanan draf dan penyelesaian konflik.

Mesin visualnya adalah [MathLive](https://mathlive.io/mathfield/guides/integration/),
dimuat pada penyuntingan pertama. Font dibundel secara lokal; komponen tidak
memuat aset CDN, file suara, atau mesin komputasi. Kontrol MUI dan warna papan
ketik mewarisi tema Prism. Pembersih (sanitizer) mempertahankan tata letak
matematika, sink input yang dapat disunting, dan ikon SVG lokal sambil menghapus
markup aktif dan referensi sumber daya eksternal. Jika pemuatan visual gagal,
kolom sumber LaTeX tetap dapat digunakan.

Blok yang tidak tersentuh mempertahankan sumber persisnya, termasuk akhiran baris.
Blok yang disunting diserialkan sebagai Markdown/LaTeX; blok tetangga yang tidak
tersentuh tetap identik secara byte. Metadata matematika yang tidak didukung tetap
berada di editor blok yang mempertahankan sumber. Slot visual kosong disimpan
secara eksplisit sebagai `\placeholder{}`. Kesalahan sintaks tetap terlihat bersama
sumbernya. Batas input dan dokumen menolak perubahan secara atomik alih-alih
menyimpan ekspresi yang terpotong.

Ini adalah penyuntingan notasi. Ini tidak menetapkan kesetaraan matematis,
memvalidasi bukti, atau memberikan sertifikat; operasi tersebut milik layanan
verifikasi host. Batas panjang tidak menetapkan batas waktu untuk LaTeX sembarang
atau makro tepercaya yang ditentukan pengguna.

### Lencana observasi pada grafik pengetahuan {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` dan `KnowledgeRelation` menerima `badges: readonly KnowledgeBadge[]`
opsional. Setiap lencana memiliki `label` dan `tone` MUI opsional (`default`, `info`,
`success`, `warning`, `error`). Kanvas dan indeks merender chip MUI pembungkus yang
sama; teks lencana berpartisipasi dalam pencarian indeks. Memperbarui observasi
mempertahankan identitas objek, seleksi, dan struktur insidensi.

Lencana adalah observasi yang disediakan oleh host. Prism tidak menyimpulkan
validitas bukti atau keterkinian dependensi dari warna, relasi, atau tata letak
yang berhasil. Pisahkan dimensi independen, misalnya `Judgment verified` dan
`Review dependencies`, serta pertahankan identitas observasi persisnya di
inspektor.

Gunakan `useKnowledgeNavigation` dari `@omnitron-dev/prism/components/knowledge-graph`
saat menavigasi lingkungan bersarang (`KnowledgeLocation`,
`KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) agar fokus dan batas port
berulang tetap dapat diprediksi di seluruh transisi grafik. Subjalur yang sama
mengekspor utilitas model grafik `validateKnowledgeGraph`, `projectKnowledgeGraph`,
`incidenceGraph`, dan `defaultKnowledgeGraphLabels` untuk memvalidasi dan
memproyeksikan tampilan terbatas di luar React.

## Pengeditan kolaboratif, draf, dan alur kerja peninjauan {#collaborative-editing-and-reviews}

Saat dipasangkan dengan [`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx),
`@omnitron-dev/prism/components/research-editor` menyediakan primitif pengeditan
kolaboratif dan peninjauan publikasi secara menyeluruh:

- **Kolaborasi langsung & draf luring:** `CollaborativeResearchEditor` membungkus
  `ResearchEditor` dengan `ResearchCollaboration` dan
  `createNetronResearchTransport`, mengalirkan pengeditan rentang, pilihan rekan
  (`ResearchPeerSelection`), riwayat revisi (`ResearchHistoryTransport`), dan
  resolusi konflik tingkat wilayah (`ResearchMergePlan`), sambil menyimpan
  draf luring yang tahan lama melalui `openResearchDraft` dan `listResearchDrafts`
  (memunculkan `ResearchDraftConflictError` atau `ResearchDraftRevokedError` pada
  sesi bersamaan atau sesi yang dicabut).
- **Artikel besar, diagram, perbandingan & matematika visual:** `createResearchArticle` /
  `createResearchArticleAsync` mengindeks manuskrip ilmiah besar ke dalam
  halaman berposisi sumber (`ResearchArticle`, `ResearchComparison` — mendukung
  `initialChangeIndex`, `changeIndex` terkontrol / `onChangeIndexChange(index, change)`,
  dan `renderChangeActions(change, index)` — `ResearchDiagram` mandiri dengan
  `embeddedMedia?: 'inline' | 'text'` yang memungkinkan diagram alur khusus teks secara ketat sebelum
  memuat Mermaid sambil tetap mempertahankan engine non-Mermaid sebagai blok sumber,
  `createResearchQuoteMapper`, `researchArticleLimits`, `researchLimits`; saat
  `signal` diberikan ke `createResearchArticleAsync`, fungsi ini memberi jeda satu microtask
  sebelum penguraian sinkron pertama sehingga pengeditan dalam giliran yang sama yang sudah tergantikan dapat melewati proses dan
  segera menghapus timernya saat dibatalkan), sementara `ResearchEditor` mendukung pengeditan
  lintas halaman artikel, restrukturisasi tabel di TipTap, dan mempertahankan draf
  persamaan selama pengindeksan ulang.
- **Diskusi, saran & alur kerja (tipe konfigurasi/transpor):** antarmuka
  TypeScript `ResearchDiscussions`, `ResearchSuggestions`,
  `ResearchWorkflow`, dan `ResearchNotifications` (ekspor khusus tipe yang diteruskan sebagai
  props ke `CollaborativeResearchEditor`) menghubungkan utas bagian yang tertambat,
  penyebutan `@`, usulan perubahan, dan status persetujuan bertahap ke transpor RPC
  Titan-Lumen.
- **Rute peninjauan, analitik & kotak masuk:** `ResearchRouteBuilder` mengedit rute
  persetujuan bersarang kondisional dan tahap peninjau (`createResearchRoute`,
  `researchRouteError`); `ResearchReviewDashboard` dan `ResearchReviewInsights`
  memfilter jendela peninjauan langsung (membatasi pemuatan halaman bersamaan paling banyak 2 per
  kunjungan dan menggabungkan penyegaran berikutnya), bernavigasi dari bilah tren ke dokumen
  yang cocok, dan mengekspor laporan CSV/JSON resmi (`exportReviewOverview`,
  `researchReviewMetrics`); `<ResearchNotificationCenter inbox={...} />` merender
  item kotak masuk pribadi yang digerakkan oleh kelas pengendali non-UI `ResearchInbox`
  (`new ResearchInbox(transport)`), yang menyinkronkan tanda terima baca melalui Netron.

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
  ResearchDraftRevokedError,
  createResearchRoute,
  type ResearchDraft,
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
  const store = await openResearchDraft(scope);
  try {
    return await store.load();
  } catch (err) {
    if (err instanceof ResearchDraftRevokedError) return null;
    throw err;
  } finally {
    store.close();
  }
}

export async function saveOfflineDraft(scope: ResearchDraftScope, draft: ResearchDraft) {
  const store = await openResearchDraft(scope);
  try {
    await store.save(draft);
    return true;
  } catch (err) {
    if (err instanceof ResearchDraftConflictError || err instanceof ResearchDraftRevokedError) {
      return false;
    }
    throw err;
  } finally {
    store.close();
  }
}
```

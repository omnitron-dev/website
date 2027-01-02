---
id: "id/lumen/this-site"
slug: "/id/docs/lumen/this-site"
title: "Cara manual ini dibangun"
description: "Lihat bagaimana omnitron.dev membangun, memverifikasi, dan menerbitkan halaman, pencarian lokal, serta ekspor Markdown-nya."
locale: "id"
canonicalId: "lumen/this-site"
canonicalSha256: "2411a0b353e9e176"
---

# Cara manual ini dibangun {#how-this-manual-is-built}

Repositori ini menggunakan CLI standar Lumen. Tata letaknya memakai komponen navigasi Lumen dan identitas Prism bersama yang digunakan oleh Omnitron Console.

## Alur build {#the-build-path}

1. Tugas `build` bawaan Xec menjalankan Lumen, lalu memverifikasi rute yang dihasilkan. `lumen.config.ts` mendeklarasikan direktori dokumen dan halaman, `titleTemplate: '{title} · {site}'` untuk judul tab peramban yang konsisten, `llmsFull: { mode: 'split', maxBytes: 1_048_576 }` untuk katalog `llms-full.txt` per bahasa dengan bagian berukuran 1 MiB di seluruh 16 lokal, tata letak SSR, registri island bersama, dan entri klien.
2. Lumen mengurai korpus, menyelesaikan rute publik, serta memeriksa tautan internal dan jangkar (anchor).
3. Proyeksi audiens publik menyediakan ekspor HTML, pencarian, dan Markdown.
4. Contoh React yang terdaftar di-render bersama konteks halaman selama proses build, termasuk modul lazy. Vite mem-bundle entri klien yang dideklarasikan; `LumenShell` menjaga pratinjau statis tetap terlihat hingga pengganti interaktifnya selesai diterapkan (commit).
5. Generasi yang telah selesai menggantikan keluaran sebelumnya setelah seluruh inventarisnya ditulis. Pemeriksaan konten yang gagal akan mempertahankan generasi sebelumnya.

Tidak diperlukan RPC aplikasi untuk membaca atau mencari di manual statis ini.

Perintah build, check, pratinjau, pengembangan, dan ekspor korpus memuat graf proyek eksekutabel yang sama, termasuk `import.meta.glob` dan impor sumber mentah. Integrasi terprogram menggunakan `withLumenProject(root, async ({ config, build }) => { ... })` dan menyelesaikan pekerjaannya sebelum callback tersebut mengembalikan nilai.

Vite mengompilasi konfigurasi tepercaya, tata letak, dan renderer secara bersamaan. Komponen lokal dan paket yang diimpor berbagi dependensi peer React proyek. Lumen menyimpan modul server yang telah dikompilasi di memori selama build dan saat pratinjau dimulai, termasuk impor lazy. Hal ini menghemat operasi tulis untuk setiap chunk JavaScript. Berkas yang diterbitkan, inventaris, dan snapshot pratinjau tetap membutuhkan ruang disk.

Sumber daya peramban masuk melalui `clientEntry`, `stylesheets`, atau `publicDir`. CSS yang diimpor oleh tata letak server atau contoh yang terdaftar, termasuk font dan gambar relatifnya, masuk ke generasi keluaran terverifikasi yang sama. Kompilator mempertahankan batas modul lazy, sehingga komponen peramban yang ditunda tidak dievaluasi saat membangun pratinjau statis yang tidak terkait. Impor JavaScript sisi server atas URL sumber daya memerlukan aset inline atau URL publik eksplisit; berkas keluaran yang saling bertentangan akan menggagalkan build.

### Melakukan preload font yang akan digunakan peramban {#client-asset-url}

Misalkan sebuah stylesheet klien merujuk ke `./book.woff2` dan berkas tersebut berada di samping modul tata letak Anda. Build klien mungkin mengganti namanya dengan hash konten. Di tata letak server, minta URL yang dihasilkan kepada `clientAssetUrl` agar preload dan stylesheet meminta berkas yang sama.

```tsx
import type { LumenPageLayoutProps } from '@omnitron-dev/lumen';

export function Layout({ children, clientAssetUrl }: LumenPageLayoutProps) {
  const source = new URL(import.meta.resolve('./book.woff2'));
  const href = clientAssetUrl?.(source);
  return <>
    {href && <link rel="preload" as="font" type="font/woff2"
      crossOrigin="anonymous" href={href} />}
    <main>{children}</main>
  </>;
}
```

Pencarian ini tidak menghasilkan berkas baru. URL tersebut sudah menyertakan prefiks deployment. Abaikan preload jika biner telah di-inline, sumber dipetakan ke beberapa keluaran, berkas tidak ditemukan, atau klien tidak memiliki metadata build. Di panel jaringan peramban, saring berdasarkan `woff2` dan pastikan preload dan CSS berbagi satu permintaan saat kunjungan awal (cold visit).

Untuk stylesheet server dan klien yang identik di direktori aset yang sama, Lumen dapat menggunakan kembali satu URL di kedua posisi. Mempertahankan kedua tautan tersebut menjaga kaskade CSS tetap utuh. Direktori yang berbeda dapat me-resolve URL relatif secara berbeda, sehingga sumber daya tersebut tetap terpisah.

Lumen juga mengumpulkan [penginisialisasi tema](../frontend/prism/theme.md#flash-of-wrong-theme-prevention-ssr) dan [pemosisian bilah sisi](../frontend/prism/components.md#sidebar-position) milik Prism saat me-render halaman. Keduanya tidak memerlukan skrip situs kedua.

### Mengganti satu generasi secara utuh {#replace-generation}

Proses penerbitan menyimpan jurnal pemulihan kecil sebelum memindahkan keluaran sebelumnya. Setelah terjadi interupsi, build atau serve berikutnya akan memverifikasi kepemilikan dan hash berkas sebelum mempertahankan generasi baru yang utuh atau memulihkan generasi sebelumnya yang utuh. `lumen serve` menahan snapshot terverifikasi hingga dimatikan; mulai ulang perintah tersebut untuk meninjau build yang lebih baru. Jangan arahkan server pengembangan lain ke keluaran yang dapat berubah selama proses build ulang berlangsung. Ini merupakan penggantian direktori yang dapat dipulihkan pada sistem berkas lokal macOS atau Linux, dengan jeda penggantian nama yang singkat; penerbitan di Windows tidak didukung.

## Apa yang bersifat interaktif {#what-is-interactive}

- Header membuka dialog pencarian lokal Lumen.
- Contoh Prism biasa menyertakan pratinjau awal dan kode sumbernya di dalam HTML statis. Kontrolnya menjadi aktif ketika handler sudah siap. Contoh langsung (immediate) membiarkan pemuatan asinkron mencapai batas terluar Lumen, yang tetap mempertahankan pratinjau statis secara utuh; contoh tersebut tidak menggantinya dengan placeholder pemuatan. Contoh yang memerlukan pustaka khusus peramban secara eksplisit menawarkan tombol **Muat contoh**, alih-alih gagal secara diam-diam saat build.
- [Penjelajah arsitektur Lumen](./architecture.md#explore-the-pipeline) menampilkan keluaran kompilator/korpus yang dapat direproduksi serta interaksi React lokal yang nyata, menggunakan registri contoh Prism yang sama.
- Indeks API menyaring simbol publik yang dihasilkan berdasarkan paket, jalur impor, dan jenisnya.
- Panduan penulisan menjalankan JavaScript yang dapat diedit di dalam worker QuickJS yang dibatasi dan me-render diagram Mermaid menggunakan mesin peramban yang sebenarnya.
- Anotasi tipe dan tata letak matematika dihasilkan selama build dan tetap dapat dibaca tanpa JavaScript.
- Menu tema menawarkan Terang, Gelap, dan Sistem. Menu ini mengingat mode yang dipilih; Sistem mengikuti perubahan preferensi sistem operasi. Token warna bersama diterapkan sebelum klien melakukan mount, dan PrismProvider mengelola pembaruan tema secara langsung.
- Tanda (mark) pada header terbuka saat kursor diarahkan atau saat fokus papan ketik, lalu kembali setelahnya. Tanda ini tetap diam ketika preferensi pengurangan gerak (reduced motion) diaktifkan.
- Inventaris API hanya diambil ketika island-nya hadir di halaman.
- Bagian yang aktif mengikuti dokumen di desktop maupun seluler. Breadcrumb menautkan ke halaman induk yang diterbitkan. Pada layar sempit, **Di halaman ini** membuka tautan bagian dan ekspor Markdown. Halaman tanpa bagian menyediakan **Opsi halaman**.
- Sebelumnya dan Berikutnya mengikuti menu sebelah kiri sesuai urutan baca. Ketika tautan melintasi batas kategori, baris arah akan menyebutkan nama kategori tujuan.
- Navigasi dan konten halaman tetap berupa tautan biasa dan HTML statis. Kontrol tema dan pencarian aktif setelah handler kliennya siap; dokumen dan navigasi tetap dapat digunakan tanpa JavaScript.

Inventaris API dihasilkan dari manifes paket publik dan ekspor ulang TypeScript. Proses ini memeriksa bahwa setiap titik masuk memiliki panduan; namun tidak membuktikan bahwa setiap perilaku memiliki contoh yang lengkap.

## Halaman untuk manusia dan alat {#a-page-for-people-and-tools}

Tab format baca interaktif dan tautan cermin Markdown langsung di bagian ini memerlukan Lumen 0.4.8 atau yang lebih baru.

Pilih format untuk panduan penulisan. Ketiga tautan ini merupakan bagian dari dokumen statis. Gunakan tombol panah untuk berpindah tab, atau Home dan End untuk melompat ke salah satu ujung.

:::tabs{label="Format baca publik"}
:::tab{label="HTML" value="html"}
Gunakan [panduan penulisan](./authoring.md) untuk mencoba diagram dan playground.
:::
:::tab{label="Markdown" value="markdown"}
Baca [panduan penulisan dalam format Markdown](/id/docs/lumen/authoring.md) untuk menggunakan kembali teks dan kodenya.
:::
:::tab{label="Indeks agen" value="agents"}
Temukan dokumen publik di [indeks agen](https://omnitron.dev/llms.txt).
:::
:::

Markdown di bawah ini menghasilkan grup tersebut. Tambahkan `syncKey` bersama ke beberapa grup pada satu halaman ketika pilihan yang sama harus mengikuti pembaca. Berikan `value` yang sama untuk pilihan yang bersesuaian.

```markdown
:::tabs{label="Public reading formats"}
:::tab{label="HTML" value="html"}
Use the [authoring guide](./authoring.md) to try the diagram and playground.
:::
:::tab{label="Markdown" value="markdown"}
Read the [authoring guide as Markdown](/docs/lumen/authoring.md) to reuse its text and code.
:::
:::tab{label="Agent index" value="agents"}
Find public documents in the [agent index](https://omnitron.dev/llms.txt).
:::
:::
```

## Mempertahankan tautan publik {#preserving-public-links}

Migrasi mencatat inventaris rute dan jangkar dari situs yang dibangun sebelumnya di dalam `migration/url-contract.json`. Validasi membandingkan keluaran baru dengan kontrak tersebut dan memeriksa tautan internal di HTML yang dihasilkan, termasuk target fragmen. Perubahan konten harus mempertahankan jangkar yang berguna secara eksternal atau menyediakan pengalihan (redirect) eksplisit yang telah ditinjau.

### Paket tata letak, pencarian, dan migrasi {#layout-search-and-migration-packages}

Situs ini menyusun kerangka halaman dan pencarian lokalnya dari `@omnitron-dev/lumen-ui` serta mempertahankan kesetaraan rute Docusaurus dengan `@omnitron-dev/lumen-migrate`:

| Titik masuk | Ekspor utama |
| --- | --- |
| `@omnitron-dev/lumen-ui/layout` | `DocLayout`, `DocPagination`, `DocSectionNav`, `LumenNavbar`, `LumenFooter`, `staticPageLinkProps`, `enhanceCurrentPageLinks`, `preventCurrentPageNavigation` |
| `@omnitron-dev/lumen-ui/search` | `LumenSearchDialog`, `LumenSearchDialogContent`, `resolveSearchSelection` (`LumenSearchTarget`, `LumenSearchSelection`), `PagefindAdapter`, `NetronAdapter`, `getLumenSearchMessages` (mencakup `translationMissing` dan `sectionMissing` di seluruh 8 katalog bawaan), `parseSearchSnippet`, `sanitizeSearchResultUrl` |
| `@omnitron-dev/lumen-migrate` & `./cli` | `runLumenMigrateCli`, `migrateMarkdownToPdx`, `transformCallouts`, `stripThemeImports`, `resolveLinks`, `convertDocusaurusConfig`, `convertDocusaurusSidebars`, `loadDocusaurusConfigFromDir`, `parseConfigFile`, `parseSidebarsFile`, `parseDocusaurusConfigContent`, `parseDocusaurusSidebarsContent`, `convertSidebarItem`, `autogenerateSidebarForDir`, `extractKatexMacrosFromConfig`, `verifyUrlAndAnchorParity`, `compareDirectories`, `crawlDocumentationDirectory`, `compareUrlArrays`, `normalizeUrl`, `normalizeAnchor`, `formatParityReport` |

Jalankan `@omnitron-dev/lumen-migrate` dari baris perintah untuk mengonversi korpus Docusaurus yang ada dan memverifikasi kesetaraan rute dan jangkar secara tepat:

```bash
lumen-migrate docusaurus <sourceDir> <targetDir> [--json]
lumen-migrate verify <source> <target> [--json]
```

**Kontrak migrasi dan batas keamanan (`@omnitron-dev/lumen-migrate`):**

- **Kepemilikan staging dan target:** `docusaurus` mengonversi berkas ke direktori privat `.lumen-migrate-stage-*` terlebih dahulu dan memverifikasi kesetaraan rute/jangkar sebelum mengklaim `targetDir` yang **belum ada** secara eksklusif (mode `mkdir` `0700`; direktori yang sudah ada — bahkan yang kosong — serta symlink ditolak, dan direktori induknya harus sudah ada). Penyalinan ke `targetDir` **bukan** merupakan pertukaran direktori yang atomik: penyalinan yang gagal tetap mempertahankan jalur staging dan target yang belum lengkap yang telah diklaim untuk pemeriksaan operator. Sumber dan target harus berupa jalur fisik yang terpisah dan tidak saling tumpang tindih; sumber tetap bersifat hanya-baca (read-only).
- **Cakupan & batas konversi:** Memilih `<sourceDir>/docs` bila ada (jika tidak, `<sourceDir>`), mengonversi berkas `.md`/`.mdx`/`.pdx` menjadi `.pdx`, dan menyalin aset lainnya secara byte-per-byte. Penguraian konfigurasi dan bilah sisi bersifat statis secara ketat — ekspresi JS/TS dinamis akan gagal secara eksplisit, dan komponen React kustom, plugin, tema, serta `package.json` tidak ikut dikonversi. Batas admisi (`DOCUMENTATION_LIMITS`) membatasi masukan pada `10,000` entri, `64` tingkat direktori, `16 MiB` per berkas, dan total `128 MiB`. `verify` keluar dengan kode `1` pada setiap ketidakcocokan kesetaraan rute atau jangkar yang hilang. Tipe utama yang diekspor meliputi `MigrationOptions`, `MigrationResult`, `ParityReport`, `ConvertedLumenConfig`, `DocusaurusConfigInput`, `CrawledProjectUrls`, dan union `SidebarItem` (`SidebarDocItem`, `SidebarCategoryItem`, `SidebarLinkItem`, `SidebarAutogeneratedItem`).

## Cara kerja panduan interaktif {#interactive-guides}

[Panduan langkah demi langkah HTTP](../getting-started/quickstart.md#inside-the-call) menggunakan dua panggilan yang direkam dari SDK yang diterbitkan. Keduanya menuju ke layanan Titan lokal yang sama. Hanya versi yang diminta oleh klien yang berubah. Halaman ini dapat menampilkan permintaan, balasan, dan pengenal yang cocok tanpa API yang berjalan langsung.

[Penyusun perintah stack](../omnitron/cli.md#inspect-one-stack) memformat nama dan opsi hanya-baca di peramban. Lumen me-render sebuah contoh di server, lalu mengaktifkan kontrolnya ketika Anda mencapainya. Tata letaknya menggunakan palet Prism bersama, navigasi judul, dan kontrol salin. Gaya SSR umum diberi fingerprint sekali per build. Daftar kode biasa menghilangkan pembungkus baris tambahan, sedangkan contoh beranotasi mempertahankannya.

## Sumber dan distribusi {#source-and-distribution}

Situs web dan framework berada di repositori yang terpisah. Pembaca dapat menggunakan HTML,
Markdown, dan indeks agen tanpa memerlukan akun. Build Pages mengunduh
paket secara anonim dari [registri Omnitron](../getting-started/package-registry.md).
Proses ini memverifikasi arsip pengelola paket terhadap lockfile-nya dan memeriksa
versi paket yang dikunci dengan OSV. Hanya output statis yang lolos pemeriksaan yang dikirim ke Pages.

CI menginstal versi Lumen dan Prism yang telah dirilis
dari lockfile situs web, lalu memverifikasi dokumentasi
terhadap commit Omni persis yang tercatat di `src/data/api-index.json`. Commit tersebut
dapat menyertakan API platform yang lebih baru, tetapi harus sudah tersedia di GitHub sebelum
situs web di-push. Indeks API menggunakan revisi yang sama untuk tautan
deklarasi. Pemeriksaan sumber lokal yang berhasil tidak menjamin bahwa CI dapat mengambilnya.

Gunakan alur kerja Omnitron SDK standar untuk checkout pengembangan dan versi paket yang telah dirilis
untuk distribusi. Kandidat SDK yang belum dipublikasikan harus
dikualifikasikan secara eksplisit; tautan dependensi lokal bukanlah bukti instalasi
registri yang dapat direproduksi. Contoh langsung harus berfungsi dengan renderer yang dikunci.

Lihat [panduan kontribusi](../community/contributing.md) untuk alur kerja proyek dan [kompatibilitas](../reference/compatibility.md) untuk versi yang didukung.


## Lihat juga {#see-also}

- [Arsitektur Lumen](./architecture.md)
- [Showcase fungsional](./showcase.md)
- [Perbandingan teknis](./comparison.md)
- [Penulisan](./authoring.md)

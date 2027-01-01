---
id: "id/lumen/this-site"
slug: "/id/docs/lumen/this-site"
title: "Cara manual ini dibangun"
description: "Lihat bagaimana omnitron.dev membangun, memverifikasi, dan memublikasikan halaman, pencarian lokal, serta ekspor Markdown miliknya."
locale: "id"
canonicalId: "lumen/this-site"
canonicalSha256: "b9932b08d224ddab"
---

# Cara manual ini dibangun {#how-this-manual-is-built}

Repositori ini menggunakan CLI Lumen standar. Tata letaknya memakai komponen navigasi Lumen serta identitas Prism bersama yang digunakan oleh Omnitron Console.

## Alur build {#the-build-path}

1. Tugas native Xec `build` menjalankan Lumen, lalu memverifikasi rute yang dihasilkan. `lumen.config.ts` mendeklarasikan direktori dokumen dan halaman, tata letak SSR, registri island bersama, serta titik masuk klien.
2. Lumen mengurai korpus, menyelesaikan rute publik, serta memeriksa tautan internal dan jangkar.
3. Proyeksi audiens publik menyediakan HTML, pencarian, dan ekspor Markdown.
4. Contoh React yang terdaftar dirender dengan konteks halaman selama proses build, termasuk modul lazy. Vite membundel titik masuk klien yang dideklarasikan; `LumenShell` menjaga pratinjau statis tetap terlihat hingga penggantinya yang interaktif selesai melakukan commit.
5. Generasi yang selesai menggantikan keluaran sebelumnya setelah seluruh inventarisnya ditulis. Pemeriksaan konten yang gagal akan mempertahankan generasi sebelumnya.

Tidak diperlukan RPC aplikasi untuk membaca atau mencari manual statis ini.

Perintah build, check, preview, development, dan corpus-export memuat graf proyek eksekusi yang sama, termasuk `import.meta.glob` dan impor sumber mentah. Integrasi terprogram menggunakan `withLumenProject(root, async ({ config, build }) => { ... })` dan menyelesaikan pekerjaannya sebelum callback tersebut kembali.

Vite mengompilasi konfigurasi tepercaya, tata letak, dan perender secara bersamaan. Komponen lokal dan paket yang diimpor berbagi dependensi peer React proyek tersebut. Lumen menyimpan modul server yang telah dikompilasi di memori selama proses build dan pengaktifan pratinjau, termasuk impor lazy. Hal ini menghemat operasi tulis per potongan JavaScript. Berkas yang dipublikasikan, inventaris, dan snapshot pratinjau tetap membutuhkan ruang disk.

Sumber daya browser masuk melalui `clientEntry`, `stylesheets`, atau `publicDir`. CSS yang diimpor oleh tata letak server atau contoh terdaftar, termasuk font dan gambar relatifnya, masuk ke generasi keluaran terverifikasi yang sama. Kompilator mempertahankan batas modul lazy, sehingga komponen browser yang ditunda tidak dievaluasi saat membangun pratinjau statis yang tidak terkait. Impor URL sumber daya oleh JavaScript sisi server memerlukan aset inline atau URL publik eksplisit; berkas yang dihasilkan yang saling bertentangan akan menggagalkan build.

### Pramuat font yang akan digunakan browser {#client-asset-url}

Misalkan sebuah stylesheet klien merujuk ke `./book.woff2` dan berkas tersebut berada di samping modul tata letak Anda. Build klien dapat mengganti namanya dengan hash konten. Di tata letak server, minta URL yang dihasilkan dari `clientAssetUrl` agar pramuat dan stylesheet meminta berkas yang sama.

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

Pencarian ini tidak menghasilkan berkas baru. URL tersebut sudah menyertakan prefiks deployment. Abaikan pramuat jika biner di-inline, sumber memetakan ke beberapa keluaran, berkas tidak ditemukan, atau klien tidak memiliki metadata build. Di panel jaringan browser, filter berdasarkan `woff2` dan verifikasi bahwa pramuat dan CSS berbagi permintaan yang sama pada kunjungan awal.

Untuk stylesheet server dan klien yang identik di direktori aset yang sama, Lumen dapat menggunakan kembali satu URL di kedua posisi. Mempertahankan kedua tautan akan menjaga kaskade. Direktori yang berbeda dapat menyelesaikan URL relatif secara berbeda, sehingga sumber daya tersebut tetap terpisah.

Lumen juga mengumpulkan [penginisialisasi tema](../frontend/prism/theme.md#flash-of-wrong-theme-prevention-ssr) dan [penempatan sidebar](../frontend/prism/components.md#sidebar-position) milik Prism saat merender halaman. Keduanya tidak memerlukan skrip situs kedua.

### Mengganti generasi secara utuh {#replace-generation}

Publikasi menyimpan jurnal pemulihan berukuran kecil sebelum memindahkan keluaran sebelumnya. Setelah terjadi interupsi, build atau serve berikutnya akan memverifikasi kepemilikan dan hash berkas sebelum mempertahankan generasi baru yang utuh atau memulihkan generasi sebelumnya yang utuh. `lumen serve` menahan snapshot terverifikasi hingga dimatikan; mulai ulang perintah tersebut untuk melihat pratinjau build berikutnya. Jangan arahkan server pengembangan lain ke keluaran yang dapat berubah saat build ulang berlangsung. Ini adalah penggantian direktori yang dapat dipulihkan pada sistem berkas macOS atau Linux lokal, dengan jeda penggantian nama yang singkat; publikasi di Windows tidak didukung.

## Apa yang interaktif {#what-is-interactive}

- Header membuka dialog pencarian lokal Lumen.
- Contoh Prism biasa menyertakan pratinjau awal dan kode sumbernya dalam HTML statis. Kontrolnya aktif saat handler siap. Contoh langsung membiarkan pemuatan asinkron mencapai batas luar Lumen, yang mempertahankan pratinjau statis lengkap; contoh tersebut tidak menggantinya dengan placeholder pemuatan. Contoh yang memerlukan pustaka khusus browser secara eksplisit menawarkan **Muat contoh**, alih-alih gagal secara diam-diam saat proses build.
- [Penjelajah arsitektur Lumen](./architecture.md#explore-the-pipeline) menampilkan keluaran kompilator/korpus yang dapat direproduksi serta interaksi React lokal yang nyata, menggunakan registri contoh Prism yang sama.
- Indeks API memfilter simbol publik yang dihasilkan berdasarkan paket, jalur impor, dan jenisnya.
- Panduan penulisan menjalankan JavaScript yang dapat diedit di dalam worker QuickJS yang dibatasi dan merender diagram Mermaid dengan mesin browser yang sebenarnya.
- Anotasi tipe dan tata letak matematika dihasilkan selama build dan tetap dapat dibaca tanpa JavaScript.
- Menu tema menawarkan Terang, Gelap, dan Sistem. Menu ini mengingat mode yang dipilih; Sistem mengikuti perubahan preferensi sistem operasi. Token warna bersama diterapkan sebelum klien melakukan mount, dan PrismProvider mengelola pembaruan tema secara langsung.
- Tanda header terbuka saat diarahkan kursor atau fokus keyboard dan kembali setelahnya. Tanda tersebut tetap diam ketika gerakan yang dikurangi diminta.
- Inventaris API hanya diambil saat island-nya ada di halaman.
- Bagian aktif mengikuti dokumen di desktop dan seluler. Breadcrumb tertaut ke halaman induk yang dipublikasikan. Di layar sempit, **Di halaman ini** membuka tautan bagian dan ekspor Markdown. Halaman tanpa bagian menawarkan **Opsi halaman**.
- Sebelumnya dan Berikutnya mengikuti menu kiri sesuai urutan baca. Saat tautan melintasi batas kategori, baris arah akan menyebutkan kategori tujuan.
- Navigasi dan isi halaman tetap berupa tautan biasa dan HTML statis. Kontrol tema dan pencarian aktif setelah handler kliennya siap; dokumen dan navigasi tetap dapat digunakan tanpa JavaScript.

Inventaris API dihasilkan dari manifes paket publik dan ekspor ulang TypeScript. Proses ini memeriksa apakah setiap titik masuk memiliki panduan; namun tidak membuktikan bahwa setiap perilaku memiliki contoh yang lengkap.

## Halaman untuk manusia dan alat {#a-page-for-people-and-tools}

Tab format baca interaktif dan tautan cermin Markdown langsung di bagian ini memerlukan Lumen 0.4.8 atau yang lebih baru.

Pilih format untuk panduan penulisan. Ketiga tautan merupakan bagian dari dokumen statis. Gunakan tombol panah untuk berpindah tab, atau Home dan End untuk melompat ke salah satu ujung.

:::tabs{label="Format baca publik"}
:::tab{label="HTML" value="html"}
Gunakan [panduan penulisan](./authoring.md) untuk mencoba diagram dan playground.
:::
:::tab{label="Markdown" value="markdown"}
Baca [panduan penulisan sebagai Markdown](/id/docs/lumen/authoring.md) untuk menggunakan kembali teks dan kodenya.
:::
:::tab{label="Indeks agen" value="agents"}
Temukan dokumen publik di [indeks agen](https://omnitron.dev/llms.txt).
:::
:::

Markdown di bawah ini menghasilkan grup tersebut. Tambahkan `syncKey` bersama ke beberapa grup dalam satu halaman ketika pilihan yang sama harus mengikuti pembaca. Berikan `value` yang sama untuk pilihan yang cocok.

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

Migrasi mencatat inventaris rute dan jangkar dari situs hasil build sebelumnya ke dalam `migration/url-contract.json`. Validasi membandingkan keluaran baru terhadap kontrak tersebut dan memeriksa tautan internal dalam HTML yang dihasilkan, termasuk target fragmen. Perubahan konten harus mempertahankan jangkar yang berguna secara eksternal atau menyediakan pengalihan eksplisit yang telah ditinjau.

### Paket tata letak, pencarian, dan migrasi {#layout-search-and-migration-packages}

Situs ini menyusun kerangka halaman dan pencarian lokalnya dari `@omnitron-dev/lumen-ui` serta mempertahankan paritas rute Docusaurus dengan `@omnitron-dev/lumen-migrate`:

| Titik masuk | Ekspor utama |
| --- | --- |
| `@omnitron-dev/lumen-ui/layout` | `DocLayout`, `DocPagination`, `DocSectionNav`, `LumenNavbar`, `LumenFooter`, `staticPageLinkProps`, `enhanceCurrentPageLinks`, `preventCurrentPageNavigation` |
| `@omnitron-dev/lumen-ui/search` | `LumenSearchDialog`, `LumenSearchDialogContent`, `resolveSearchSelection` (`LumenSearchTarget`, `LumenSearchSelection`), `PagefindAdapter`, `NetronAdapter`, `getLumenSearchMessages` (mencakup `translationMissing` dan `sectionMissing` di semua 8 katalog bawaan), `parseSearchSnippet`, `sanitizeSearchResultUrl` |
| `@omnitron-dev/lumen-migrate` & `./cli` | `runLumenMigrateCli`, `migrateMarkdownToPdx`, `transformCallouts`, `stripThemeImports`, `resolveLinks`, `convertDocusaurusConfig`, `convertDocusaurusSidebars`, `loadDocusaurusConfigFromDir`, `parseConfigFile`, `parseSidebarsFile`, `parseDocusaurusConfigContent`, `parseDocusaurusSidebarsContent`, `convertSidebarItem`, `autogenerateSidebarForDir`, `extractKatexMacrosFromConfig`, `verifyUrlAndAnchorParity`, `compareDirectories`, `crawlDocumentationDirectory`, `compareUrlArrays`, `normalizeUrl`, `normalizeAnchor`, `formatParityReport` |

Jalankan `@omnitron-dev/lumen-migrate` dari baris perintah untuk mengonversi korpus Docusaurus yang ada dan memverifikasi paritas rute serta jangkar yang persis:

```bash
lumen-migrate docusaurus <sourceDir> <targetDir> [--json]
lumen-migrate verify <source> <target> [--json]
```

**Kontrak migrasi dan batas keamanan (`@omnitron-dev/lumen-migrate`):**

- **Staging dan kepemilikan target:** `docusaurus` mengonversi berkas ke direktori pribadi `.lumen-migrate-stage-*` terlebih dahulu dan memverifikasi paritas rute/jangkar sebelum mengklaim `targetDir` yang **belum ada** secara eksklusif (`mkdir` mode `0700`; direktori yang sudah ada — meskipun kosong — serta symlink ditolak, dan direktori induknya harus sudah ada). Penyalinan ke `targetDir` **bukan** pertukaran direktori atomik: penyalinan yang gagal akan mempertahankan jalur staging dan target yang belum lengkap yang telah diklaim untuk pemeriksaan operator. Sumber dan target harus berupa jalur fisik yang terpisah dan tidak saling tumpang tindih; sumber tetap bersifat baca-saja.
- **Cakupan & batas konversi:** Memilih `<sourceDir>/docs` jika ada (jika tidak, `<sourceDir>`), mengonversi berkas `.md`/`.mdx`/`.pdx` menjadi `.pdx`, dan menyalin aset lainnya secara byte-demi-byte. Penguraian konfigurasi dan sidebar bersifat statis secara ketat — ekspresi JS/TS dinamis gagal secara eksplisit, dan komponen React kustom, plugin, tema, serta `package.json` tidak dikonversi. Batas penerimaan (`DOCUMENTATION_LIMITS`) membatasi masukan pada `10,000` entri, `64` tingkat direktori, `16 MiB` per berkas, dan `128 MiB` total. `verify` keluar dengan kode `1` pada setiap rute yang hilang atau ketidakcocokan paritas jangkar. Tipe ekspor utama meliputi `MigrationOptions`, `MigrationResult`, `ParityReport`, `ConvertedLumenConfig`, `DocusaurusConfigInput`, `CrawledProjectUrls`, dan gabungan `SidebarItem` (`SidebarDocItem`, `SidebarCategoryItem`, `SidebarLinkItem`, `SidebarAutogeneratedItem`).

## Cara kerja panduan interaktif {#interactive-guides}

[Panduan HTTP](../getting-started/quickstart.md#inside-the-call) menggunakan dua panggilan yang direkam dari SDK yang dipublikasikan. Keduanya menuju ke layanan Titan lokal yang sama. Hanya versi yang diminta oleh klien yang berubah. Halaman dapat menampilkan permintaan, balasan, dan pengenal yang cocok tanpa API yang berjalan langsung.

[Penyusun perintah stack](../omnitron/cli.md#inspect-one-stack) memformat nama dan opsi baca-saja di browser. Lumen merender contoh di server, lalu mengaktifkan kontrol saat Anda mencapainya. Tata letaknya menggunakan palet Prism bersama, navigasi judul, dan kontrol salin. Gaya SSR umum diberi sidik jari sekali per build. Daftar kode biasa menghilangkan pembungkus baris tambahan, sementara contoh beranotasi mempertahankannya.

## Sumber dan distribusi {#source-and-distribution}

Situs web dan kerangka kerja berada di repositori yang terpisah. Pembaca dapat menggunakan HTML,
Markdown, dan indeks agen tanpa akun. Build Pages mengunduh
paket secara anonim dari [registri Omnitron](../getting-started/package-registry.md).
Proses ini memverifikasi arsip pengelola paket terhadap lockfile masing-masing dan memeriksa
versi paket yang terkunci dengan OSV. Hanya keluaran statis yang diterima yang dikirimkan ke Pages.

CI memasang versi
Lumen dan Prism yang telah dirilis dari lockfile situs web, lalu memverifikasi dokumentasi
terhadap commit Omni persis yang tercatat di `src/data/api-index.json`. Commit tersebut
dapat menyertakan API platform yang lebih baru, tetapi harus sudah tersedia di GitHub sebelum
situs web di-push. Indeks API menggunakan revisi yang sama untuk tautan
deklarasi. Pemeriksaan sumber lokal yang berhasil tidak menjamin bahwa CI dapat mengambilnya.

Gunakan alur kerja SDK Omnitron normal untuk checkout pengembangan dan versi
paket yang dirilis untuk distribusi. Kandidat SDK yang belum dipublikasikan harus
dikualifikasi secara eksplisit; tautan dependensi lokal bukanlah bukti instalasi
registri yang dapat direproduksi. Contoh langsung harus berfungsi dengan renderer yang terkunci.

Lihat [panduan kontribusi](../community/contributing.md) untuk alur kerja proyek dan [kompatibilitas](../reference/compatibility.md) untuk versi yang didukung.


## Lihat juga {#see-also}

- [Arsitektur Lumen](./architecture.md)
- [Etalase fungsional](./showcase.md)
- [Perbandingan teknis](./comparison.md)
- [Penulisan](./authoring.md)

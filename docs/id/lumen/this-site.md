---
id: "id/lumen/this-site"
slug: "/id/docs/lumen/this-site"
title: "Cara manual ini dibangun"
description: "Lihat bagaimana omnitron.dev membangun, memverifikasi, dan mempublikasikan halaman, pencarian lokal, serta ekspor Markdown-nya."
locale: "id"
canonicalId: "lumen/this-site"
canonicalSha256: "bd5c28a7a50e36d9"
---

# Cara manual ini dibangun {#how-this-manual-is-built}

Repositori ini menggunakan CLI standar Lumen. Tata letaknya memakai komponen navigasi Lumen serta identitas Prism bersama yang digunakan oleh Omnitron Console.

## Alur build {#the-build-path}

1. Tugas Xec bawaan `build` menjalankan Lumen, lalu memverifikasi rute yang dihasilkan. `lumen.config.ts` mendeklarasikan direktori dokumen dan halaman, tata letak SSR, registri island bersama, dan entri klien.
2. Lumen mengurai korpus, menyelesaikan rute publik, serta memeriksa tautan internal dan jangkar (anchor).
3. Proyeksi audiens publik menyediakan HTML, pencarian, dan ekspor Markdown.
4. Contoh React yang terdaftar dirender dengan konteks halaman selama proses build, termasuk modul lazy. Vite membundel entri klien yang dideklarasikan; `LumenShell` mempertahankan pratinjau statis tetap terlihat hingga penggantinya yang interaktif selesai di-commit.
5. Generasi yang telah selesai menggantikan output sebelumnya setelah seluruh inventarisnya ditulis. Pemeriksaan konten yang gagal akan mempertahankan generasi sebelumnya.

Tidak ada RPC aplikasi yang diperlukan untuk membaca atau mencari manual statis ini.

Perintah build, check, preview, development, dan corpus-export memuat graf proyek yang dapat dieksekusi yang sama, termasuk `import.meta.glob` dan impor sumber mentah. Integrasi terprogram menggunakan `withLumenProject(root, async ({ config, build }) => { ... })` dan menyelesaikan pekerjaannya sebelum callback tersebut kembali.

Vite mengompilasi konfigurasi tepercaya, tata letak, dan renderer secara bersamaan. Komponen lokal dan paket yang diimpor berbagi peer React milik proyek. Lumen menyimpan modul server yang telah dikompilasi di dalam memori selama proses build dan startup pratinjau, termasuk impor lazy. Hal ini menghemat satu penulisan ke disk per chunk JavaScript. File yang dipublikasikan, inventaris, dan snapshot pratinjau tetap membutuhkan ruang disk.

Sumber daya browser masuk melalui `clientEntry`, `stylesheets`, atau `publicDir`. CSS yang diimpor oleh tata letak server atau contoh terdaftar, termasuk font dan gambar relatifnya, masuk ke dalam generasi output terverifikasi yang sama. Kompiler mempertahankan batas modul lazy, sehingga komponen browser yang ditunda tidak dievaluasi saat membangun pratinjau statis yang tidak terkait. Impor JavaScript sisi server untuk URL sumber daya memerlukan aset inline atau URL publik eksplisit; file hasil keluaran yang saling bertentangan akan menggagalkan build.

### Pramuat font yang akan digunakan browser {#client-asset-url}

Misalkan sebuah stylesheet klien merujuk ke `./book.woff2` dan file tersebut berada di samping modul tata letak Anda. Build klien mungkin menamainya ulang dengan hash konten. Di tata letak server, tanyakan URL hasil keluaran kepada `clientAssetUrl` sehingga preload dan stylesheet meminta file yang sama.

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

Pencarian ini tidak menghasilkan file baru. URL tersebut sudah menyertakan awalan deployment. Hilangkan preload jika file biner di-inline, sumber memetakan ke beberapa output, file tidak ditemukan, atau klien tidak memiliki metadata build. Di panel jaringan browser, filter berdasarkan `woff2` dan pastikan bahwa preload dan CSS berbagi permintaan yang sama pada kunjungan pertama (cold visit).

Untuk stylesheet server dan klien yang identik di direktori aset yang sama, Lumen dapat menggunakan kembali satu URL di kedua posisi tersebut. Mempertahankan kedua tautan akan menjaga kaskade tetap utuh. Direktori yang berbeda dapat menyelesaikan URL relatif secara berbeda, sehingga sumber daya tersebut tetap dipisahkan.

Lumen juga mengumpulkan [penginisialisasi tema](../frontend/prism/theme.md#flash-of-wrong-theme-prevention-ssr) dan [pemosisian sidebar](../frontend/prism/components.md#sidebar-position) Prism saat merender halaman. Keduanya tidak memerlukan skrip situs kedua.

### Mengganti satu generasi penuh {#replace-generation}

Publikasi menyimpan jurnal pemulihan kecil sebelum memindahkan output sebelumnya. Setelah terjadi interupsi, build atau serve berikutnya akan memverifikasi kepemilikan dan hash file sebelum mempertahankan generasi baru yang lengkap atau memulihkan generasi sebelumnya yang lengkap. `lumen serve` menahan snapshot terverifikasi hingga dimatikan; mulai ulang perintah tersebut untuk melihat pratinjau build berikutnya. Jangan arahkan server pengembangan lain ke output yang dapat berubah saat proses build ulang berlangsung. Ini adalah penggantian direktori yang dapat dipulihkan pada sistem file macOS atau Linux lokal, dengan jeda rename singkat; publikasi di Windows tidak didukung.

## Apa yang bersifat interaktif {#what-is-interactive}

- Header membuka dialog pencarian lokal Lumen.
- Contoh Prism biasa menyertakan pratinjau awal dan kode sumbernya dalam HTML statis. Kontrolnya aktif saat handler siap. Contoh langsung (immediate) membiarkan pemuatan asinkron mencapai batas luar Lumen, yang tetap mempertahankan pratinjau statis lengkap; contoh tersebut tidak menggantinya dengan placeholder pemuatan. Contoh yang memerlukan pustaka khusus browser secara eksplisit menawarkan tombol **Load example**, alih-alih gagal diam-diam selama proses build.
- [Penjelajah arsitektur Lumen](./architecture.md#explore-the-pipeline) menampilkan output kompiler/korpus yang dapat direproduksi serta interaksi React lokal yang nyata, menggunakan registri contoh Prism yang sama.
- Indeks API memfilter simbol publik yang dihasilkan berdasarkan paket, jalur impor, dan jenis (kind).
- Panduan penulisan menjalankan JavaScript yang dapat diedit di dalam worker QuickJS berbatas dan merender diagram Mermaid dengan mesin browser yang sebenarnya.
- Anotasi tipe dan penataan huruf matematis dihasilkan selama proses build dan tetap dapat dibaca tanpa JavaScript.
- Menu tema menawarkan Light, Dark, dan System. Menu ini mengingat mode yang dipilih; System mengikuti perubahan preferensi sistem operasi. Token warna bersama diterapkan sebelum klien melakukan mount, dan PrismProvider mengelola pembaruan tema secara langsung.
- Tanda di header terbuka saat diarahkan kursor atau fokus keyboard, lalu kembali setelahnya. Tanda tersebut tetap diam ketika reduced motion diminta.
- Inventaris API diambil hanya jika island-nya ada di halaman.
- Bagian yang aktif mengikuti dokumen di desktop maupun perangkat seluler. Breadcrumb menautkan ke halaman induk yang dipublikasikan. Pada layar sempit, **On this page** membuka tautan bagian dan ekspor Markdown. Halaman tanpa bagian menawarkan **Page options**.
- Previous dan Next mengikuti menu kiri sesuai urutan baca. Saat sebuah tautan melintasi batas kategori, baris arah akan menyebutkan nama kategori tujuan.
- Navigasi dan konten halaman tetap berupa tautan biasa dan HTML statis. Kontrol tema dan pencarian aktif setelah handler kliennya siap; dokumen dan navigasi tetap dapat digunakan tanpa JavaScript.

Inventaris API dihasilkan dari manifes paket publik dan ekspor ulang TypeScript. Proses ini memeriksa bahwa setiap titik masuk memiliki panduan; proses ini tidak membuktikan bahwa setiap perilaku memiliki contoh yang lengkap.

## Halaman untuk manusia dan alat {#a-page-for-people-and-tools}

Tab format baca interaktif dan tautan cermin Markdown langsung di bagian ini memerlukan Lumen 0.4.8 atau yang lebih baru.

Pilih format untuk panduan penulisan. Ketiga tautan tersebut merupakan bagian dari dokumen statis. Gunakan tombol panah untuk berpindah tab, atau Home dan End untuk melompat ke salah satu ujung.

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

## Menjaga tautan publik {#preserving-public-links}

Migrasi mencatat inventaris rute dan jangkar situs hasil build sebelumnya dalam `migration/url-contract.json`. Validasi membandingkan output baru terhadap kontrak tersebut dan memeriksa tautan internal di HTML yang dihasilkan, termasuk target fragmen. Perubahan konten harus mempertahankan jangkar yang berguna secara eksternal atau menyediakan pengalihan (redirect) eksplisit yang telah ditinjau.

### Paket tata letak, pencarian, dan migrasi {#layout-search-and-migration-packages}

Situs ini menyusun shell halaman dan pencarian lokalnya dari `@omnitron-dev/lumen-ui` serta mempertahankan paritas rute Docusaurus dengan `@omnitron-dev/lumen-migrate`:

| Titik masuk | Ekspor utama |
| --- | --- |
| `@omnitron-dev/lumen-ui/layout` | `DocLayout`, `DocPagination`, `DocSectionNav`, `LumenNavbar`, `LumenFooter`, `staticPageLinkProps`, `enhanceCurrentPageLinks`, `preventCurrentPageNavigation` |
| `@omnitron-dev/lumen-ui/search` | `LumenSearchDialog`, `LumenSearchDialogContent`, `PagefindAdapter`, `NetronAdapter`, `getLumenSearchMessages`, `parseSearchSnippet`, `sanitizeSearchResultUrl` |
| `@omnitron-dev/lumen-migrate` & `./cli` | `runLumenMigrateCli`, `migrateMarkdownToPdx`, `transformCallouts`, `stripThemeImports`, `resolveLinks`, `convertDocusaurusConfig`, `convertDocusaurusSidebars`, `autogenerateSidebarForDir`, `extractKatexMacrosFromConfig`, `verifyUrlAndAnchorParity`, `compareDirectories`, `formatParityReport` |

Jalankan `@omnitron-dev/lumen-migrate` dari baris perintah untuk mengonversi korpus Docusaurus yang sudah ada dengan staging atomik dan memverifikasi paritas rute serta jangkar yang tepat:

```bash
lumen-migrate docusaurus <sourceDir> <targetDir> [--json]
lumen-migrate verify <source> <target> [--json]
```

## Cara kerja panduan interaktif {#interactive-guides}

[Panduan HTTP](../getting-started/quickstart.md#inside-the-call) menggunakan dua panggilan yang direkam dari SDK yang telah dipublikasikan. Keduanya menuju ke layanan Titan lokal yang sama. Hanya versi yang diminta oleh klien yang berubah. Halaman tersebut dapat menampilkan permintaan, balasan, dan pengenal yang cocok tanpa API langsung.

[Pembuat perintah stack](../omnitron/cli.md#inspect-one-stack) memformat nama dan opsi baca-saja di browser. Lumen merender contoh di server, lalu mengaktifkan kontrol saat Anda mencapainya. Tata letaknya menggunakan palet Prism bersama, navigasi judul, dan kontrol salin. Gaya SSR umum diberi sidik jari (fingerprint) satu kali per build. Daftar kode biasa menghilangkan pembungkus baris tambahan, sementara contoh beranotasi mempertahankannya.

## Sumber dan distribusi {#source-and-distribution}

Situs web dan framework merupakan repositori yang terpisah. Pembaca dapat menggunakan HTML, Markdown, dan indeks agen tanpa akun. Build Pages mengunduh paket secara anonim dari [registri Omnitron](../getting-started/package-registry.md). Proses ini memverifikasi arsip manajer paket terhadap lockfile-nya dan memeriksa versi paket yang terkunci dengan OSV. Hanya output statis yang diterima yang dikirim ke Pages.

CI menginstal versi Lumen dan Prism yang telah dirilis dari lockfile situs web, lalu memverifikasi dokumentasi terhadap commit Omni persis yang tercatat di `src/data/api-index.json`. Commit tersebut dapat mencakup API platform yang lebih baru, tetapi harus sudah tersedia di GitHub sebelum situs web didorong (push). Indeks API menggunakan revisi yang sama untuk tautan deklarasi. Pemeriksaan sumber lokal yang berhasil tidak membuktikan bahwa CI dapat mengambilnya.

Gunakan alur kerja SDK Omnitron normal untuk checkout pengembangan dan versi paket yang telah dirilis untuk distribusi. Kandidat SDK yang belum dipublikasikan harus dikualifikasikan secara eksplisit; tautan dependensi lokal bukanlah bukti instalasi registri yang dapat direproduksi. Contoh langsung harus berfungsi dengan renderer yang terkunci.

Lihat [berkontribusi](../community/contributing.md) untuk alur kerja proyek dan [kompatibilitas](../reference/compatibility.md) untuk versi yang didukung.

## Lihat juga {#see-also}

- [Arsitektur Lumen](./architecture.md)
- [Pameran kerja](./showcase.md)
- [Perbandingan rekayasa](./comparison.md)
- [Penulisan](./authoring.md)

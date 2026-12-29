---
id: "id/lumen/this-site"
slug: "/id/docs/lumen/this-site"
title: "Cara manual ini dibangun"
description: "Lihat cara omnitron.dev membangun, memverifikasi, dan menerbitkan halamannya, pencarian lokal, serta ekspor Markdown."
locale: "id"
canonicalId: "lumen/this-site"
canonicalSha256: "49b182d3f56d0d06"
---

# Cara manual ini dibangun {#how-this-manual-is-built}

Repositori ini menggunakan CLI standar Lumen. Tata letaknya memakai komponen navigasi Lumen dan identitas bersama Prism yang digunakan oleh Omnitron Console.

## Alur build {#the-build-path}

1. Tugas `build` bawaan Xec menjalankan Lumen, lalu memverifikasi rute yang dihasilkan. `lumen.config.ts` mendeklarasikan direktori dokumen dan halaman, tata letak SSR, registri island bersama, dan entri klien.
2. Lumen mengurai korpus, menyelesaikan rute publik, serta memeriksa tautan internal dan jangkar.
3. Proyeksi audiens publik menyediakan HTML, pencarian, dan ekspor Markdown.
4. Contoh React yang terdaftar dirender dengan konteks halaman selama build, termasuk modul lazy. Vite membundel entri klien yang dideklarasikan; `LumenShell` menjaga pratinjau statis tetap terlihat hingga pengganti interaktifnya di-commit.
5. Generasi yang telah selesai menggantikan output sebelumnya setelah seluruh inventarisnya ditulis. Pemeriksaan konten yang gagal mempertahankan generasi sebelumnya.

Tidak diperlukan RPC aplikasi untuk membaca atau mencari manual statis ini.

Perintah build, check, preview, development, dan corpus-export memuat graf proyek yang dapat dieksekusi yang sama, termasuk `import.meta.glob` dan impor sumber mentah. Integrasi terprogram menggunakan `withLumenProject(root, async ({ config, build }) => { ... })` dan menyelesaikan tugasnya sebelum callback tersebut kembali.

Vite mengompilasi konfigurasi tepercaya, tata letak, dan perender secara bersamaan. Komponen lokal dan paket yang diimpor berbagi peer React milik proyek. Lumen menyimpan modul server terkompilasi di memori selama build dan startup pratinjau, termasuk impor lazy. Ini menghemat satu operasi tulis per potongan JavaScript. Berkas yang diterbitkan, inventaris, dan snapshot pratinjau tetap memerlukan ruang disk.

Sumber daya peramban masuk melalui `clientEntry`, `stylesheets`, atau `publicDir`. CSS yang diimpor oleh tata letak server atau contoh terdaftar, termasuk fon dan gambar relatifnya, masuk ke generasi output terverifikasi yang sama. Kompilator mempertahankan batas modul lazy, sehingga komponen peramban yang ditunda tidak dievaluasi saat membangun pratinjau statis yang tidak terkait. Impor URL sumber daya pada JavaScript sisi server memerlukan aset sebaris atau URL publik eksplisit; berkas hasil keluaran yang berkonflik akan menggagalkan build.

### Pramuat fon yang akan digunakan peramban {#client-asset-url}

Misalkan sebuah stylesheet klien merujuk ke `./book.woff2` dan berkas tersebut berada di samping modul tata letak Anda. Build klien mungkin mengganti namanya dengan hash konten. Di tata letak server, minta URL keluaran dari `clientAssetUrl` agar pramuat dan stylesheet meminta berkas yang sama.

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

Pencarian ini tidak menghasilkan berkas baru. URL tersebut sudah menyertakan prefiks deployment. Abaikan pramuat jika biner disisipkan secara sebaris, sumber memetakan ke beberapa output, berkas tidak ada, atau klien tidak memiliki metadata build. Di panel jaringan peramban, saring berdasarkan `woff2` dan verifikasi bahwa pramuat dan CSS berbagi satu permintaan pada kunjungan awal.

Untuk stylesheet server dan klien yang identik di direktori aset yang sama, Lumen dapat menggunakan kembali satu URL di kedua posisi. Mempertahankan kedua tautan menjaga kaskade CSS. Direktori yang berbeda dapat menyelesaikan URL relatif secara berbeda, sehingga sumber daya tersebut tetap terpisah.

Lumen juga mengumpulkan [penginisialisasi tema](../frontend/prism/theme.md#flash-of-wrong-theme-prevention-ssr) dan [pemosisian bilah sisi](../frontend/prism/components.md#sidebar-position) milik Prism saat merender halaman. Keduanya tidak memerlukan skrip situs kedua.

### Mengganti generasi lengkap {#replace-generation}

Penerbitan menyimpan jurnal pemulihan kecil sebelum memindahkan output sebelumnya. Setelah terjadi interupsi, build atau serve berikutnya memverifikasi kepemilikan dan hash berkas sebelum mempertahankan generasi baru yang lengkap atau memulihkan generasi sebelumnya yang lengkap. `lumen serve` menahan snapshot terverifikasi hingga dimatikan; mulai ulang untuk mempratinjau build berikutnya. Jangan arahkan server pengembangan lain ke output yang dapat berubah saat sedang membangun ulang. Ini adalah penggantian direktori yang dapat dipulihkan pada sistem berkas lokal macOS atau Linux, dengan jeda singkat saat penggantian nama; penerbitan di Windows tidak didukung.

## Apa yang interaktif {#what-is-interactive}

- Header membuka dialog pencarian lokal Lumen.
- Contoh Prism biasa menyertakan pratinjau awal dan sumbernya dalam HTML statis. Kontrolnya aktif ketika handler sudah siap. Contoh langsung membiarkan pemuatan asinkron mencapai batas luar Lumen, yang mempertahankan pratinjau statis lengkap; contoh tersebut tidak menggantinya dengan placeholder pemuatan. Contoh yang memerlukan pustaka khusus peramban secara eksplisit menawarkan **Muat contoh**, alih-alih gagal secara diam-diam selama build.
- [Penjelajah arsitektur Lumen](./architecture.md#explore-the-pipeline) menampilkan output kompilator/korpus yang dapat direproduksi dan interaksi React lokal yang nyata, menggunakan registri contoh Prism yang sama.
- Indeks API menyaring simbol publik yang dihasilkan berdasarkan paket, jalur impor, dan jenisnya.
- Panduan penulisan menjalankan JavaScript yang dapat diedit di dalam worker QuickJS yang dibatasi dan merender diagram Mermaid dengan mesin peramban yang sebenarnya.
- Anotasi tipe dan tata letak matematika dihasilkan selama build dan tetap dapat dibaca tanpa JavaScript.
- Menu tema menawarkan Terang, Gelap, dan Sistem. Menu ini mengingat mode yang dipilih; Sistem mengikuti perubahan preferensi sistem operasi. Token warna bersama diterapkan sebelum klien dipasang, dan PrismProvider mengelola pembaruan tema secara langsung.
- Tanda di header terbuka saat diarahkan kursor atau mendapat fokus keyboard lalu kembali setelahnya. Tanda tersebut tetap diam ketika pengurangan gerak diminta.
- Inventaris API diambil hanya ketika island-nya ada di halaman.
- Bagian aktif mengikuti dokumen di desktop dan seluler. Breadcrumb menautkan ke halaman induk yang diterbitkan. Pada layar sempit, **Di halaman ini** membuka tautan bagian dan ekspor Markdown. Halaman tanpa bagian menawarkan **Opsi halaman**.
- Sebelumnya dan Berikutnya mengikuti menu kiri dalam urutan membaca. Ketika sebuah tautan melintasi batas kategori, baris arah menyebutkan kategori tujuan.
- Navigasi dan konten halaman tetap berupa tautan biasa dan HTML statis. Kontrol tema dan pencarian aktif setelah handler kliennya siap; dokumen dan navigasi tetap dapat digunakan tanpa JavaScript.

Inventaris API dihasilkan dari manifes paket publik dan ekspor ulang TypeScript. Proses ini memeriksa bahwa setiap titik masuk memiliki panduan; hal ini tidak membuktikan bahwa setiap perilaku memiliki contoh yang lengkap.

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

Markdown di bawah ini menghasilkan grup tersebut. Tambahkan `syncKey` bersama ke beberapa grup pada satu halaman ketika pilihan yang sama harus mengikuti pembaca. Berikan `value` yang sama untuk pilihan yang cocok.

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

Migrasi mencatat inventaris rute dan jangkar situs yang dibangun sebelumnya di `migration/url-contract.json`. Validasi membandingkan output baru dengan kontrak tersebut dan memeriksa tautan internal di HTML yang dihasilkan, termasuk target fragmen. Perubahan konten harus mempertahankan jangkar yang berguna secara eksternal atau menyediakan pengalihan eksplisit yang telah ditinjau.

### Paket tata letak, pencarian, dan migrasi {#layout-search-and-migration-packages}

Situs ini menyusun shell halaman dan pencarian lokalnya dari `@omnitron-dev/lumen-ui` serta mempertahankan paritas rute Docusaurus dengan `@omnitron-dev/lumen-migrate`:

| Titik masuk | Ekspor utama |
| --- | --- |
| `@omnitron-dev/lumen-ui/layout` | `DocLayout`, `DocPagination`, `DocSectionNav`, `LumenNavbar`, `LumenFooter`, `staticPageLinkProps`, `enhanceCurrentPageLinks`, `preventCurrentPageNavigation` |
| `@omnitron-dev/lumen-ui/search` | `LumenSearchDialog`, `LumenSearchDialogContent`, `PagefindAdapter`, `NetronAdapter`, `getLumenSearchMessages`, `parseSearchSnippet`, `sanitizeSearchResultUrl` |
| `@omnitron-dev/lumen-migrate` & `./cli` | `runLumenMigrateCli`, `migrateMarkdownToPdx`, `transformCallouts`, `stripThemeImports`, `resolveLinks`, `convertDocusaurusConfig`, `convertDocusaurusSidebars`, `loadDocusaurusConfigFromDir`, `parseConfigFile`, `parseSidebarsFile`, `parseDocusaurusConfigContent`, `parseDocusaurusSidebarsContent`, `convertSidebarItem`, `autogenerateSidebarForDir`, `extractKatexMacrosFromConfig`, `verifyUrlAndAnchorParity`, `compareDirectories`, `crawlDocumentationDirectory`, `compareUrlArrays`, `normalizeUrl`, `normalizeAnchor`, `formatParityReport` |

Jalankan `@omnitron-dev/lumen-migrate` dari baris perintah untuk mengonversi korpus Docusaurus yang ada dan memverifikasi paritas rute serta jangkar yang tepat:

```bash
lumen-migrate docusaurus <sourceDir> <targetDir> [--json]
lumen-migrate verify <source> <target> [--json]
```

**Kontrak migrasi dan batas keamanan (`@omnitron-dev/lumen-migrate`):**

- **Penyiapan dan kepemilikan target:** `docusaurus` mengonversi berkas ke dalam direktori privat `.lumen-migrate-stage-*` terlebih dahulu dan memverifikasi paritas rute/jangkar sebelum mengklaim `targetDir` yang **belum ada** secara eksklusif (mode `mkdir` `0700`; direktori yang sudah ada — bahkan yang kosong — serta symlink ditolak, dan direktori induknya harus sudah ada). Penyalinan ke dalam `targetDir` **bukan** pertukaran direktori atomik: penyalinan yang gagal tetap mempertahankan jalur penyiapan maupun target tidak lengkap yang telah diklaim untuk diperiksa oleh operator. Sumber dan target harus berupa jalur fisik yang terpisah dan tidak saling tumpang tindih; sumber tetap bersifat hanya-baca.
- **Cakupan & batas konversi:** Memilih `<sourceDir>/docs` jika ada (jika tidak, `<sourceDir>`), mengonversi berkas `.md`/`.mdx`/`.pdx` menjadi `.pdx`, dan menyalin aset lain secara byte-per-byte. Penguraian konfigurasi dan bilah sisi bersifat statis secara ketat — ekspresi JS/TS dinamis gagal secara eksplisit, dan komponen React kustom, plugin, tema, serta `package.json` tidak dikonversi. Batas penerimaan (`DOCUMENTATION_LIMITS`) membatasi input pada `10,000` entri, `64` tingkat direktori, `16 MiB` per berkas, dan `128 MiB` total. `verify` keluar dengan kode `1` jika ada rute yang hilang atau ketidakcocokan paritas jangkar. Tipe utama yang diekspor meliputi `MigrationOptions`, `MigrationResult`, `ParityReport`, `ConvertedLumenConfig`, `DocusaurusConfigInput`, `CrawledProjectUrls`, dan union `SidebarItem` (`SidebarDocItem`, `SidebarCategoryItem`, `SidebarLinkItem`, `SidebarAutogeneratedItem`).

## Cara kerja panduan interaktif {#interactive-guides}

[Panduan langkah demi langkah HTTP](../getting-started/quickstart.md#inside-the-call) menggunakan dua panggilan yang ditangkap dari SDK yang diterbitkan. Keduanya menuju layanan Titan lokal yang sama. Hanya versi yang diminta oleh klien yang berubah. Halaman ini dapat menampilkan permintaan, balasan, dan pengidentifikasi yang cocok tanpa API langsung.

[Pembuat perintah stack](../omnitron/cli.md#inspect-one-stack) memformat nama dan opsi hanya-baca di peramban. Lumen merender sebuah contoh di server, lalu mengaktifkan kontrolnya saat Anda mencapainya. Tata letaknya menggunakan palet bersama Prism, navigasi judul, dan kontrol salin. Gaya SSR umum diberi sidik jari satu kali per build. Daftar kode biasa mengabaikan pembungkus baris tambahan, sementara contoh beranotasi mempertahankannya.

## Sumber dan distribusi {#source-and-distribution}

Situs web dan framework merupakan repositori yang terpisah. Pembaca dapat menggunakan HTML,
Markdown, dan indeks agen tanpa akun. Proses build Pages mengunduh
paket secara anonim dari [registri Omnitron](../getting-started/package-registry.md).
Proses ini memverifikasi arsip manajer paket terhadap lockfile-nya dan memeriksa
versi paket yang terkunci dengan OSV. Hanya output statis yang diterima yang dikirim ke Pages.

CI memasang versi
Lumen dan Prism yang telah dirilis dari lockfile situs web, lalu memverifikasi dokumentasi
terhadap commit Omni persis yang tercatat di `src/data/api-index.json`. Commit tersebut
dapat menyertakan API platform yang lebih baru, tetapi harus sudah tersedia di GitHub sebelum
situs web di-push. Indeks API menggunakan revisi yang sama untuk tautan
deklarasi. Pemeriksaan sumber lokal yang berhasil tidak menjamin bahwa CI dapat mengambilnya.

Gunakan alur kerja SDK Omnitron normal untuk checkout pengembangan dan versi
paket yang telah dirilis untuk distribusi. Kandidat SDK yang belum dipublikasikan harus
dikualifikasi secara eksplisit; tautan dependensi lokal bukanlah bukti instalasi registri
yang dapat direproduksi. Contoh langsung harus berfungsi dengan renderer yang terkunci.

Lihat [kontribusi](../community/contributing.md) untuk alur kerja proyek dan [kompatibilitas](../reference/compatibility.md) untuk versi yang didukung.


## Lihat juga {#see-also}

- [Arsitektur Lumen](./architecture.md)
- [Showcase yang berfungsi](./showcase.md)
- [Perbandingan teknis](./comparison.md)
- [Penulisan](./authoring.md)

---
id: "id/frontend/prism/cli"
slug: "/id/docs/frontend/prism/cli"
title: "CLI Komponen"
description: "Menginisialisasi, memeriksa, menyalin, dan memelihara komponen Prism dengan CLI bawaan."
locale: "id"
canonicalId: "frontend/prism/cli"
canonicalSha256: "36e3269fddadb972"
---

# CLI Komponen {#component-cli}

Biner `prism` disertakan bersama `@omnitron-dev/prism`. Gunakan impor paket
untuk komponen yang ingin Anda perbarui bersama pustaka. Gunakan CLI saat
Anda menginginkan salinan lokal yang sumbernya dimiliki oleh aplikasi Anda.

Dari proyek yang sudah terpasang Prism:

```bash
pnpm exec prism init
pnpm exec prism list --components
pnpm exec prism add card
pnpm exec prism doctor
```

Perintah yang tersedia adalah `init`, `add`, `remove`, `list`, `diff`, `update`,
dan `doctor`. Nama komponen merupakan argumen untuk `add`; `component` bukan
merupakan subperintah perantara.

## Referensi perintah {#command-reference}

| Perintah | Tujuan | Opsi berguna |
| --- | --- | --- |
| `init` | Menginisialisasi konfigurasi proyek | `--defaults`, `--yes`, `--cwd` |
| `list` | Memeriksa item yang tersedia | `--components`, `--blocks`, `--category`, `--json` |
| `add [components...]` | Menyalin item terpilih | `--all`, `--path`, `--install`, `--overwrite`, `-y, --yes`, `--cwd` |
| `diff [components...]` | Membandingkan item lokal dengan registri | `--cwd` |
| `update [components...]` | Memperbarui item yang disalin | `--all`, `--overwrite`, `--yes`, `--cwd` |
| `remove <components...>` | Menghapus item terpasang | `--force`, `--yes`, `--cwd` |
| `doctor` | Mendiagnosis penyiapan proyek | `--cwd` |

Jalankan `pnpm exec prism <command> --help` untuk melihat opsi yang tepat pada
versi yang terpasang di lockfile Anda.

## Bekerja dengan perubahan lokal {#work-with-local-changes}

Commit atau amankan modifikasi lokal Anda sebelum memperbarui komponen yang
disalin. Periksa `diff` terlebih dahulu. `--overwrite` mengizinkan penggantian
file yang telah dimodifikasi; `remove --force` mengizinkan penghapusan meskipun
item yang terpasang telah dimodifikasi. Flag tersebut adalah keputusan eksplisit
terhadap kode sumber Anda.

`add --install` juga memasang dependensi npm dari item yang dipilih.
Tinjau diff paket dan lockfile bersamaan dengan kode sumber yang disalin.

## Penggunaan terprogram {#programmatic-use}

`@omnitron-dev/prism/cli` mengekspor `createCli`, `cli`, factory perintah,
`PRISM_VERSION`, `DEFAULT_CONFIG`, dan tipe konfigurasi. Ini merupakan titik
masuk Node.js. Jaga agar tidak masuk ke dalam graf impor aplikasi browser.

Untuk API komponen itu sendiri, gunakan
[katalog komponen](./components.md), [blok](./blocks.md), dan
[tata letak](./layouts.md). [Indeks API](../../reference/api-index.mdx)
mencantumkan titik masuk paket yang dideklarasikan.

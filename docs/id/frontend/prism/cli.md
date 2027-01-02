---
id: "id/frontend/prism/cli"
slug: "/id/docs/frontend/prism/cli"
title: "CLI Komponen"
description: "Menginisialisasi, memeriksa, menyalin, dan memelihara komponen Prism dengan CLI bawaan."
locale: "id"
canonicalId: "frontend/prism/cli"
canonicalSha256: "b0ce6c49d116a146"
---

# CLI Komponen {#component-cli}

Biner `prism` disertakan bersama `@omnitron-dev/prism`. Gunakan impor paket untuk komponen yang ingin Anda perbarui bersama pustaka. Gunakan CLI saat Anda menginginkan salinan lokal yang kode sumbernya dimiliki oleh aplikasi Anda.

Dari proyek yang sudah terpasang Prism:

```bash
pnpm exec prism init
pnpm exec prism list --components
pnpm exec prism add card
pnpm exec prism add block:auth-forms
pnpm exec prism doctor
```

Perintah yang tersedia adalah `init`, `add`, `remove`, `list`, `diff`, `update`, dan `doctor` (`-v, --version` mencetak `PRISM_VERSION`). Nama item merupakan argumen posisional untuk `add`; `component` bukanlah subperintah perantara. Awali nama blok dengan `block:` (misalnya `block:auth-forms`) pada `add`, `diff`, `update`, dan `remove`. `init` menulis `prism.config.json` dan `add` / `update` / `remove` melacak versi yang terpasang di `prism.lock.json`.

## Referensi perintah {#command-reference}

| Perintah | Tujuan | Opsi yang berguna |
| --- | --- | --- |
| `init` | Menginisialisasi `prism.config.json` | `-d, --defaults`, `-y, --yes`, `--cwd` |
| `list` | Memeriksa item yang tersedia | `-c, --components`, `-b, --blocks`, `--category`, `--json` |
| `add [items...]` | Menghasilkan file komponen/blok lokal | `-a, --all`, `-p, --path`, `-i, --install`, `-o, --overwrite`, `-y, --yes`, `--cwd` |
| `diff [items...]` | Membandingkan versi lockfile serta file yang hilang/berlebih | `--cwd` |
| `update [items...]` | Menghasilkan ulang item terpasang yang versinya berubah | `-a, --all`, `-o, --overwrite`, `-y, --yes`, `--cwd` |
| `remove <items...>` | Menghapus item yang terpasang | `-f, --force`, `-y, --yes`, `--cwd` |
| `doctor` | Mendiagnosis konfigurasi proyek | `--cwd` |

Jalankan `pnpm exec prism <command> --help` untuk melihat opsi persis pada versi yang terpasang di lockfile Anda.

## Bekerja dengan perubahan lokal {#work-with-local-changes}

Lakukan commit atau amankan modifikasi lokal Anda sebelum menjalankan `update` atau `remove`:

- **`add`** menghasilkan file komponen/blok pemula di proyek Anda dan menolak untuk mengganti direktori yang sudah ada kecuali `-o, --overwrite` disertakan. Menyertakan `-i, --install` atau `-y, --yes` akan memasang dependensi npm dari item yang dipilih secara otomatis — tinjau diff paket dan lockfile bersama dengan kode sumber yang dihasilkan.
- **`diff`** memeriksa versi yang tercatat di `prism.lock.json` serta file yang hilang atau berlebih di setiap direktori item (ini bukan diff patch baris demi baris).
- **`update`** menghasilkan ulang item yang versi lockfile-nya berbeda dari registri CLI. Tanpa `--overwrite`, file yang ada disalin ke `.prism-backup/` terlebih dahulu; menyertakan `--overwrite` akan melewati pembuatan cadangan tersebut.
- **`remove`** menghapus direktori item target tanpa syarat — bahkan tanpa `--force` atau `--yes`, perintah ini **tidak** meminta konfirmasi atau memeriksa suntingan lokal pada `v0.4.48`.

## Penggunaan terprogram {#programmatic-use}

`@omnitron-dev/prism/cli` mengekspor `createCli`, `cli`, masing-masing factory perintah (`initCommand`, `addCommand`, `removeCommand`, `listCommand`, `diffCommand`, `updateCommand`, `doctorCommand`), `PRISM_VERSION`, `DEFAULT_CONFIG`, `PrismConfigSchema`, serta tipe `PrismConfig`. Ini adalah titik masuk Node.js. Jauhkan dari grafik impor aplikasi peramban.

Untuk API komponennya sendiri, gunakan [katalog komponen](./components.md), [blok](./blocks.md), dan [tata letak](./layouts.md). [Indeks API](../../reference/api-index.mdx) mencantumkan titik masuk paket yang dideklarasikan.

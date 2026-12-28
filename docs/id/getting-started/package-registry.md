---
sidebar_position: 0
id: "id/getting-started/package-registry"
slug: "/id/docs/getting-started/package-registry"
title: "Registri paket"
description: "Instal paket yang dipublikasikan tanpa token, periksa sumber paket, dan atasi kesalahan perutean atau integritas."
locale: "id"
canonicalId: "getting-started/package-registry"
canonicalSha256: "bdefba4ef8a497cf"
---

# Hubungkan ke registri Omnitron {#connect-to-the-omnitron-registry}

**Anda dapat menginstal paket tanpa masuk.** Gunakan `https://registry.omnitron.dev/` untuk Omnitron, Xec, Kysera, dan dependensi pihak ketiganya. Hanya penerbit yang memerlukan akses khusus.

| Yang Anda perlukan | Tempat memulai |
| --- | --- |
| Verifikasi paket pertama | [Baca versi yang dipublikasikan](#access) |
| Konfigurasikan aplikasi | [Atur registri proyek](#project) |
| Build di CI | [Gunakan lockfile beku](#ci) |
| Publikasikan rilis platform | [Proses rilis](../community/contributing.md#release-process) |

## 1. Periksa akses paket {#access}

Sebelum Anda mengubah pengaturan proyek apa pun, periksa rilis Titan persis yang digunakan dalam [panduan mulai cepat](./quickstart.md).

```bash
npm view @omnitron-dev/titan@0.4.42 version --registry=https://registry.omnitron.dev/
```

Pastikan hasilnya `0.4.42`. Ini memeriksa metadata yang dipublikasikan untuk paket tertentu. Root registri atau ping saja tidak dapat memastikan bahwa versi tersebut tersedia.

## 2. Atur registri proyek {#project}

Registri ini menampung paket `@omnitron-dev`, `@xec-sh`, dan `@kysera` serta mem-proxy dependensi pihak ketiga. Atur rute default maupun rute khusus cakupan agar unduhan tersebut tetap berada di satu jalur.

### npm {#npm}

Tambahkan entri berikut ke `.npmrc` proyek Anda. npm mengabaikan file proyek untuk instalasi global, jadi teruskan `--registry=https://registry.omnitron.dev/` saat menginstal CLI global.

```ini
registry=https://registry.omnitron.dev/
@omnitron-dev:registry=https://registry.omnitron.dev/
@xec-sh:registry=https://registry.omnitron.dev/
@kysera:registry=https://registry.omnitron.dev/
```

### pnpm 12 {#pnpm}

Gabungkan pemetaan ini ke dalam `pnpm-workspace.yaml` di root workspace. Pertahankan paket workspace yang ada dan pengaturan lainnya. Entri `@` mengatur registri default. Entri lainnya merutekan tiga cakupan yang dimiliki secara eksplisit.

```yaml
registries:
  https://registry.omnitron.dev/:
    scopes: ["@", "@omnitron-dev", "@xec-sh", "@kysera"]
```

Periksa rute dari workspace sebelum menginstal. URL tarball harus dimulai dengan `https://registry.omnitron.dev/`.

```bash
pnpm view @omnitron-dev/titan dist.tarball
pnpm view @xec-sh/cli version
pnpm view @kysera/core version
```

## 3. Instal dan verifikasi {#verify}

Untuk proyek baru, ikuti [panduan mulai cepat](./quickstart.md). Untuk checkout yang sudah ada, gunakan manajer paket yang disematkan dan lockfile-nya. Dengan `pnpm-lock.yaml` jalankan `pnpm install --frozen-lockfile`. Dengan `package-lock.json` jalankan `npm ci`.

Commit sumber, paket yang dipublikasikan, dan daemon yang berjalan dapat memiliki versi yang berbeda. Bandingkan paket yang terinstal dengan tag registri sebelum mendiagnosis peningkatan versi.

```bash
npm ls @omnitron-dev/titan
npm view @omnitron-dev/titan dist-tags.latest
```

Untuk rilis persisnya, bandingkan `dist.integrity`-nya dengan lockfile dan SHA-512 dari [arsip yang diunduh](../omnitron/releases.md#promoting-a-dependency-from-npm). Untuk node yang berjalan, [periksa setiap peran](../omnitron/cli.md#check-a-running-node).

## Baca paket di CI {#ci}

Commit perutean registri, pin manajer paket, dan lockfile. Instal dengan perintah beku yang sama seperti yang Anda jalankan secara lokal. Jauhkan kredensial publikasi dari job build, cache, dan log.

[Build situs web](../lumen/this-site.md) memeriksa arsip manajer paket terhadap lockfile-nya sebelum menginstal. Publikasi menggunakan [alur kerja rilis](../community/contributing.md#release-process) yang terpisah.

## Diagnosis instalasi {#troubleshooting}

| Gejala | Pemeriksaan berikutnya |
| --- | --- |
| `401` atau `E401` saat instalasi | Periksa URL efektif dan kredensial registri usang di konfigurasi pengguna Anda. Ulangi [pemeriksaan paket](#access) dari lingkungan yang bersih. |
| `403` | Periksa cakupan dan operasinya. Akses baca publik tidak memberikan hak publikasi. |
| `404` | Periksa paket dan versi yang tepat dengan `npm view`. Pastikan rilis tersebut telah dipublikasikan. |
| Permintaan mengarah ke registri lama | Periksa pemetaan workspace, penimpaan lingkungan, dan URL arsip eksplisit di lockfile. Validasi digest arsip sebelum mengubah URL yang terkunci. |
| pnpm melaporkan paket terlalu baru | Arsip yang diimpor dapat memiliki stempel waktu publikasi terbaru. Tunggu jendela usia, atau ajukan pengecualian sementara untuk versi yang tepat setelah verifikasi SHA-512. Pertahankan kebijakan workspace tetap aktif. |
| Ketidakcocokan integritas | Berhenti. Bandingkan versi yang tepat, respons registri, lockfile, dan bukti rilis sebelum mencoba lagi. |

Registri tidak memiliki endpoint audit. [Build situs web](../lumen/this-site.md) memeriksa versi terkunci secara terpisah. Akses paket dan pemeriksaan advisori dapat gagal secara independen.

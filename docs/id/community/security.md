---
sidebar_position: 2
id: "id/community/security"
slug: "/id/docs/community/security"
title: "Kebijakan keamanan"
description: "Cara melaporkan kerentanan + versi yang didukung + SLA pengungkapan."
locale: "id"
canonicalId: "community/security"
canonicalSha256: "7482d9458ba08f34"
---

# Kebijakan keamanan {#security-policy}

## Versi yang didukung {#supported-versions}

| Versi | Didukung |
| ----- | :------: |
| `0.x.x` (saat ini) | ✓ |
| Versi pengembangan pra-`0.1.0` | ✗ |

Setelah rilis stabil dimulai, jendela dukungannya adalah:

- **Versi major saat ini** — perbaikan keamanan penuh + perbaikan bug.
- **Versi major sebelumnya** — perbaikan keamanan saja selama 12 bulan setelah
  rilis versi major berikutnya.

## Melaporkan kerentanan {#reporting-a-vulnerability}

**Jangan membuka issue GitHub publik** untuk laporan keamanan.

Kirim laporan melalui email ke: **security@omnitron.dev**

Sertakan:

1. Paket dan versi yang terdampak.
2. Deskripsi kerentanan yang jelas.
3. Langkah-langkah untuk mereproduksi atau kode proof-of-concept.
4. Penilaian dampak (eksposur data, RCE, DoS, dll.).
5. Saran mitigasi, jika diketahui.
6. Nama + afiliasi Anda (opsional — untuk kredit).

Untuk materi sensitif, gunakan email awal untuk mengatur saluran pribadi dan memverifikasi kunci enkripsi penerima sebelum membagikan lampiran.

## Apa yang terjadi selanjutnya {#what-happens-next}

| Linimasa | Yang kami lakukan |
| -------- | ----------------- |
| **24 jam** | Mengonfirmasi penerimaan laporan Anda. |
| **72 jam** | Triase awal; klasifikasi tingkat keparahan. |
| **7 hari** | Kerentanan terkonfirmasi → perbaikan dalam pengembangan; penetapan CVE jika sesuai. |
| **30 hari** | Patch dirilis (lebih cepat untuk tingkat kritis / dieksploitasi secara aktif). |
| **+30 hari** | Pengungkapan publik dengan kredit untuk Anda (jika Anda menginginkannya). |

Untuk masalah yang sangat parah (eksploitasi aktif, dampak
massal), linimasa dipersingkat — kami berkoordinasi dengan Anda pada
jalur yang lebih cepat.

## Klasifikasi tingkat keparahan {#severity-classification}

Kami menggunakan skor dasar CVSS v3.1:

| Skor | Tingkat Keparahan | Respons |
| ---- | ----------------- | ------- |
| 9.0 – 10.0 | **Kritis** | Patch dalam 7 hari; pengungkapan terkoordinasi |
| 7.0 – 8.9  | **Tinggi** | Patch dalam 14 hari |
| 4.0 – 6.9  | **Sedang** | Patch pada rilis reguler berikutnya (≤ 30 hari) |
| 0.1 – 3.9  | **Rendah** | Patch pada rilis reguler berikutnya (≤ 60 hari) |

## Pengungkapan {#disclosure}

Saat perbaikan dirilis:

1. Kami menerbitkan **security advisory** di GitHub.
2. Catatan rilis mencantumkan perbaikan beserta referensi CVE (jika
   ditetapkan) dan memberikan kredit kepada pelapor.
3. Pengguna diberi tahu melalui:
   - Umpan rilis di situs dokumentasi.
   - GitHub Security Advisories.
   - Security advisory paket npm `@omnitron-dev/titan`.

## Ruang lingkup {#scope}

Dalam ruang lingkup: setiap paket npm di bawah `@omnitron-dev/*` yang dikirimkan dari
repositori [omni](https://github.com/omnitron-dev/omni).

Di luar ruang lingkup:

- Situs dokumentasi di omnitron.dev (laporkan ke GitHub issues; tidak
  sensitif terhadap keamanan).
- Plugin pihak ketiga / modul komunitas — laporkan ke
  pengelola masing-masing.
- Masalah pada dependensi upstream — laporkan ke proyek tersebut
  terlebih dahulu; kami akan mengoordinasikan patching di downstream.

## Yang kami periksa pertama kali {#what-we-look-at-first}

Area berisiko tertinggi:

1. **Auth** — verifikasi JWT, penanganan sesi, pengikatan
   token, rotasi refresh.
2. **RPC** — parsing wire-format (MessagePack), middleware,
   otorisasi rute.
3. **Database** — RLS, konstruksi kueri, pengikatan parameter.
4. **Supervisi proses** — RBAC daemon Omnitron, penyimpanan
   rahasia, isolasi child process.
5. **Provisioning infrastruktur** — konfigurasi kontainer Docker,
   eksekusi SSH bare-metal.

## Daftar penghargaan {#hall-of-fame}

Peneliti yang mengungkapkan kerentanan secara bertanggung jawab (dengan
izin untuk dicantumkan namanya):

*Belum ada — platform ini masih terlalu baru untuk memiliki daftar. Jadilah yang pertama.*

## Panduan penguatan keamanan {#hardening-guidance}

Daftar periksa deployment produksi per modul:
[Daftar periksa keamanan](../titan/modules/security-checklist.mdx).

Penguatan keamanan di sisi operator:
[Auth & RBAC Omnitron](../omnitron/auth-rbac.md) dan
[Praktik terbaik](../omnitron/best-practices.md).

## Peringatan keamanan sebelumnya {#past-advisories}

Lihat [peringatan keamanan proyek](https://github.com/omnitron-dev/omni/security/advisories) untuk laporan yang telah dipublikasikan dan versi yang terdampak.

## Kontak {#contact}

- **Laporan kerentanan**: security@omnitron.dev (PGP opsional)
- **Pertanyaan keamanan umum**: diskusikan di GitHub Discussions

Terima kasih telah membantu menjaga keamanan platform ini.

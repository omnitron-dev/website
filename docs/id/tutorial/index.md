---
sidebar_position: 1
id: "id/tutorial/index"
slug: "/id/docs/tutorial"
title: "Ringkasan"
description: "Tutorial 6 langkah — dari folder kosong hingga aplikasi yang ter-deploy."
locale: "id"
canonicalId: "tutorial/index"
canonicalSha256: "8aca571c2fc56f12"
---

# Tutorial — dari nol hingga ter-deploy {#tutorial-from-zero-to-deployed}

Bangun di atas [panggilan HTTP pertama](../getting-started/quickstart.md#inside-the-call). Setiap langkah menambahkan satu lapisan dan menyertakan pemeriksaan sebelum Anda melanjutkan. Gunakan rilis SDK Omnitron yang sama di seluruh workspace. Contoh-contoh ini menargetkan versi 0.4.46.

Di akhir tutorial, Anda akan memiliki:
- Backend Titan dengan autentikasi + basis data.
- Frontend React + Prism + netron-react.
- Pengujian di seluruh lapisan unit / integrasi / E2E.
- Deployment Docker Compose pada satu host.

## Langkah-langkah {#the-steps}

| Langkah | Yang Anda bangun | Waktu |
| ------- | ---------------- | ----- |
| [1. Kerangka Proyek](./01-scaffold.md) | Monorepo kosong → aplikasi Titan pertama yang menyapa | 10 menit |
| [2. Layanan](./02-service.md) | Layanan RPC bertipe yang didukung basis data nyata | 20 menit |
| [3. Autentikasi](./03-auth.md) | Sign-in JWT, sesi, metode yang dibatasi peran | 25 menit |
| [4. Frontend](./04-frontend.md) | UI React + Prism + netron-react yang memanggil layanan Anda | 30 menit |
| [5. Pengujian](./05-tests.md) | Cakupan pengujian unit / modul / integrasi / E2E | 25 menit |
| [6. Deploy](./06-deploy.md) | Stack Docker Compose ke sebuah server | 30 menit |

Total: ~2,5 jam dari awal.

## Konvensi {#conventions}

- Mulai setiap langkah di root workspace. Buat direktori induk untuk berkas yang ditampilkan dan ganti placeholder apa pun yang ditandai `<seperti ini>`.
- Setiap langkah dimulai dari titik akhir langkah sebelumnya.
- Kode final berada di `apps/api/` + `apps/web/` dalam monorepo Anda.

## Prasyarat {#prerequisites}

- [Node.js untuk layanan dan supervisor](../getting-started/installation.md#prerequisites)
- pnpm 12 dengan [perutean registri paket proyek](../getting-started/package-registry.md#pnpm)
- Docker untuk PostgreSQL lokal dan langkah deployment
- Klien `psql` untuk berkas SQL pada langkah 2 dan 3
- Editor kode (VS Code direkomendasikan untuk TypeScript)

## Pengetahuan dasar yang diasumsikan {#what-this-tutorial-assumes-you-know}

- TypeScript pada tingkat "Saya pernah merilis aplikasi nyata".
- React pada tingkat "useState + useEffect".
- Sedikit SQL.
- Dasar-dasar Git.

Yang **tidak** Anda perlukan:

- Pengalaman DI (akan kami perkenalkan seperlunya).
- Framework RPC (Netron akan dijelaskan seiring penggunaan).
- Dekorator (tingkat TypeScript, dipelajari melalui contoh).

## Setelah selesai {#when-youre-done}

Anda akan memahami cara:
- Mendefinisikan layanan Titan dan mengeksposnya melalui Netron.
- Menggunakan kontainer DI secara efektif.
- Menghubungkan autentikasi + RLS.
- Membangun UI React dengan tipe end-to-end.
- Menguji di setiap lapisan.
- Merilis ke produksi.

Kemudian perdalam dengan [dokumentasi referensi](../intro.md) — setiap modul, setiap API, setiap panduan praktis.

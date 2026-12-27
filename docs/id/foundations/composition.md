---
id: "id/foundations/composition"
slug: "/id/docs/foundations/composition"
title: "Komposisi dan batas build"
description: "Pilih primitif kecil terlebih dahulu, lalu tambahkan transport, antarmuka pengguna, dan infrastruktur secara terarah."
locale: "id"
canonicalId: "foundations/composition"
canonicalSha256: "d544ffbebc48c110"
---

# Komposisi dan batas build {#composition-and-build-boundaries}

Pilih paket berdasarkan tanggung jawabnya. Kebijakan domain bersama harus
dapat berjalan tanpa container server; komponen browser tidak boleh mengimpor
kode basis data atau JWT. Pertahankan katalog aplikasi, invarian bisnis, dan
kepemilikan data di dalam aplikasi. Tambahkan adaptor framework pada batas yang
membutuhkannya.

| Kebutuhan | Permukaan terkecil yang relevan | Tambahkan bila diperlukan |
| --- | --- | --- |
| Keputusan peran dan izin | `@omnitron-dev/access` | Preset platform, pemverifikasi sesi, adaptor sumber daya |
| RPC Browser | `@omnitron-dev/netron-browser/client` | Binding React dan devtools |
| Primitif antarmuka React | `@omnitron-dev/prism/ui` | Peta, editor, graf pengetahuan, dan titik masuk CSS-nya |
| Proses layanan dan DI | `@omnitron-dev/titan/application` | Autentikasi, basis data, cache, dan modul lainnya |
| Byte objek | `@omnitron-dev/titan-storage` | Metadata aplikasi, kuota, kepemilikan, dan berbagi |
| Pengawasan proses | `@omnitron-dev/omnitron` | Deployment, telemetri, dan alur kerja operasional |

## Jaga kebijakan tetap portabel {#keep-policy-portable}

Tempatkan definisi peran dan katalog izin di paket aplikasi bersama.
Server menggunakannya untuk penegakan aturan; UI menggunakannya untuk
affordance antarmuka. Penerbit dan pemverifikasi token menggunakan ekspansi yang
sama. Pisahkan peringkat dari pewarisan agar kapabilitas yang independen tidak
menjadi satu tangga tunggal. [Panduan kebijakan akses](../auth/access-policy.md)
berisi primitif yang dapat dijalankan.

Adaptor menerjemahkan konteks terautentikasi dan state domain ke dalam
kebijakan tersebut. Adaptor memiliki tanggung jawab atas isolasi tenant, batas
transaksi, invalidasi cache, dan perilaku kegagalan. Pencarian yang gagal tidak
boleh secara tidak sengaja menghasilkan set izin tanpa batas. Jangan jadikan
nama layanan atau skema aplikasi sebagai nilai default framework.

## Jaga fitur mahal di balik batas impor {#keep-expensive-features-behind-an-import-boundary}

Impor primitif UI Prism dari `/ui`. Muat peta, editor riset, atau graf
pengetahuan dari titik masuk publiknya masing-masing di tempat fitur tersebut
digunakan. Impor stylesheet-nya secara eksplisit.
[Panduan Prism](../frontend/prism/index.md) dan
[indeks API](../reference/api-index.mdx) mencantumkan jalur yang didukung.

Gunakan `import type` untuk kontrak bersama. Hindari barrel bersama yang
mengekspor ulang kebijakan browser sekaligus adaptor Node: mengevaluasi barrel
tersebut dapat menarik kode server ke dalam build browser. `exports` pada
manifes paket adalah batas yang didukung; direktori sumber tidak otomatis
menjadi jalur impor publik.

## Verifikasi artifak {#verify-the-artifact}

Pemeriksaan tipe membuktikan kompatibilitas tipe. Bangun juga titik masuk
browser dan server yang sebenarnya, periksa modul penyusunnya, dan uji paket
yang sudah dikemas pada konsumen. Ukur fixture terisolasi dan keseluruhan chunk
aplikasi secara terpisah. Pertahankan anggaran regresi untuk primitif kecil dan
konfirmasikan tree shaking daripada berasumsi bahwa `sideEffects: false`
menjamin bundel setiap konsumen.

Gunakan dependensi workspace selama pengembangan framework. Untuk konsumen
sebelum publikasi ke registri, arsip paket yang di-check-in bersama digest
konten dan lockfile bersifat portabel lintas mesin. Symlink absolut lokal
hanyalah kemudahan pengembangan, bukan dependensi rilis yang dapat direproduksi.

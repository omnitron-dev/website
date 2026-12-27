---
id: "id/omnitron/flows"
slug: "/id/docs/omnitron/flows"
title: "Alur peristiwa"
description: "Amati host, modelkan keputusan, lalu kirimkan notifikasi, tugas pemeliharaan yang telah ditinjau, atau pekerjaan untuk anggota Studio."
locale: "id"
canonicalId: "omnitron/flows"
canonicalSha256: "92261f111f655c4a"
---

# Alur peristiwa {#event-flows}

Sebuah alur mengubah pengamatan menjadi keputusan pada controller yang memiliki ruang kerja. Administrator dapat menggambarnya di **Flows**. Pimpinan Studio dapat mengusulkan grafik yang sama di ruang tim. Keduanya dibuka di editor yang sama, dengan katalog komponen, validator, dan pratinjau contoh peristiwa yang sama.

:::info{title="Ketersediaan"}
Omnitron 0.4.15 menyertakan editor dan runtime controller. Cobalah monitor disk di bawah ini dengan contoh peristiwa sebelum mengaktifkannya pada host.
:::

Titik masuk publik `@omnitron-dev/omnitron/flows` mengekspos tipe grafik, validasi, registri, dan evaluator pratinjau yang digunakan oleh editor. Pratinjau menghitung node yang dikunjungi dan efek yang diusulkan. Aktivasi memberi otorisasi kepada controller untuk mengirimkannya. [Indeks API](../reference/api-index.mdx)

## Membangun monitor ruang disk {#disk-space}

Mulailah dengan templat ruang disk. Pilih volume pada controller, atur intervalnya, lalu masukkan ambang batas rendah dan ambang batas pemulihan yang lebih tinggi. Keluaran bawaan mencatat notifikasi lokal saat ruang mulai menipis dan notifikasi lain saat pulih.

Contoh rekaman di bawah ini memasuki status rendah di bawah 10 GiB dan pulih pada 12 GiB. Telusuri pengamatan untuk melihat kapan tindakan perlu dijalankan. Sampel tersebut dievaluasi oleh mesin alur Omnitron.

<DiskFlowTrace hydrate="visible" locale="id" />

```mermaid
flowchart LR
  Disk["Disk sample"] --> Test{"Free space"}
  Test -->|low| Incident["Notify the operator"]
  Test -->|recovered| Clear["Notify recovery"]
  Test -->|low| Task["Assign a Studio member"]
```

Pilih sumber, masukkan contoh peristiwa, dan periksa koneksi yang disorot. Pratinjau mencantumkan data dan efek yang akan mencapai setiap tujuan. Simpan draf, periksa ruang kerja target, lalu aktifkan revisi yang telah ditinjau. Controller mencatat pengamatan dan pengiriman berikutnya dalam riwayat lokalnya. Operator proyek dapat mempratinjau usulan tim dan menggunakan **Kirim untuk tinjauan administrator** untuk membagikan definisinya kepada administrator controller ini. Proyek dan stack menentukan di mana draf tersebut muncul serta tindakan apa yang dapat ditargetkan. Operator menerima tanda terima untuk revisi tersebut. Ruang privat, percakapan penyedia, dan konektor tetap berada di tim. Administrator membuka draf yang dikirimkan di ruang kerja target dan meninjaunya sebelum aktivasi.

## Memilih tindakan {#actions}

| Komponen | Hasil |
| --- | --- |
| Notifikasi lokal | Mencatat notifikasi yang terlihat oleh operator di ruang kerja alur. |
| Tugaskan tugas Studio | Mengirimkan penugasan yang dikonfigurasi ke tim dan anggota tertentu. Pengiriman tersebut mengidentifikasi giliran yang dihasilkan. |
| Minta tinjauan pipeline | Menyiapkan revisi pipeline yang dipilih untuk diperiksa oleh administrator. |
| Jalankan pipeline rilis yang disetujui | Memulai pipeline pemeliharaan proyek yang disematkan menggunakan langkah rilis lokal yang dibatasi. Pembacaan disk dan pesan masuk tidak pernah menjadi parameter perintah. |

Untuk mengotomatiskan pembersihan, publikasikan dan kualifikasikan terlebih dahulu tugas pemeliharaan proyek yang mengetahui data mana yang dimilikinya. Kaitkan pipeline rilis lokal beserta revisinya ke cabang rendah. Sinyal kedua selama interval ruang rendah yang sama akan menjaga insiden tetap terbuka. Pembersihan berikutnya baru memenuhi syarat setelah pemulihan dan penurunan baru. Administrator dapat menjeda alur dan memeriksa setiap pengiriman secara terpisah. [Eksekusi dan pemulihan pipeline](./automation.md)

## Menghubungkan sumber peristiwa {#sources}

Sumber manual menerima input pengujian. Sumber peristiwa masuk memilih jenis peristiwa. Klien Netron yang terautentikasi mengirimkan peristiwa ke aktivasi tertentu, dan controller dapat mengamati peristiwa siklus hidup stack secara langsung di ruang kerjanya. Controller yang luring akan melewatkan siaran lokal. Backpressure sebelum admisi dilaporkan oleh controller. Sumber disk membaca byte sistem berkas yang tersedia di bawah akun sistem operasi milik controller.

Sebuah peristiwa mengidentifikasi node sumber, jenis, dan nilai bernamanya. Gunakan **Pilih bidang** untuk membatasi data yang mencapai keluaran. Cabang dapat bertindak secara independen. Controller melakukan commit terhadap peristiwa yang diproses, kondisi, dan ID pengiriman secara bersamaan. Mengulangi peristiwa yang sama yang telah dikirimkan akan mengembalikan tanda terima aslinya. Mengubah kontennya dengan identitas yang sama akan menimbulkan konflik.

## Memantau mesh dari satu controller {#mesh}

Pilih **Node terdaftar** sebagai sumber disk. Pilih node dari registri armada serta titik kait tepat yang dilaporkan oleh daemon-nya. Revisi mengikat pengidentifikasi node, titik akhir manajemen, dan kunci host SSH yang disetujui. Pembacaan baru yang terautentikasi membawa ID node, titik kait, dan byte yang tersedia ke dalam grafik. Controller yang mengaktifkan alur memiliki ambang batas, notifikasi, dan tanda terima pengirimannya.

Peer yang terputus, titik kait yang hilang, atau kunci host yang berubah muncul sebagai galat sumber. Status ambang batas sebelumnya tetap dipertahankan hingga sampel yang valid tiba. Mengganti pendaftaran atau mengubah identitas tepercayanya memerlukan tinjauan baru. Beberapa alur pada controller yang sama berbagi snapshot peer selama satu kali pengambilan sampel.

```mermaid
flowchart LR
  Disk["Volume on enrolled peer"] -->|Authenticated observation| Reader["Workspace controller"]
  Team["Private Studio room"] -->|Submit graph for review| Draft["Project draft"]
  Human["Administrator"] -->|Approve revision| Draft
  Draft --> Reader
  Reader --> Journal["Observation and delivery history"]
  Reader --> Effect["Notification or approved local action"]
```

Buka **Peristiwa terbaru** pada alur yang tersimpan untuk melihat **Pengambilan sampel terganggu** dan **Pengambilan sampel dilanjutkan**. Pengamatan pertama yang gagal membuka celah. Kegagalan berulang menjaga celah tersebut tetap terbuka. Saat controller dimulai ulang setelah melewatkan suatu interval, riwayat juga mengidentifikasi tenggat waktu yang terlewat. Pengukuran valid berikutnya menentukan keputusan. Nilai historis di dalam celah tidak diketahui.

Tempatkan monitor disk dan pipeline pembersihannya yang terkualifikasi pada controller milik volume itu sendiri apabila pembersihan harus terus berjalan melewati partisi jaringan. Untuk pengawasan terpusat, pilih peer terdaftar sebagai sumber dan simpan notifikasi pada controller operator. Penerapan dan pemulihan armada memiliki tanda terima khusus targetnya masing-masing. Setiap ruang Studio dan jurnal alur memiliki satu controller pemilik. [Arsitektur node dan armada](./architecture.md)

Agar controller kedua dapat memiliki alur notifikasi manual, kirimkan draf tidak aktif kepadanya untuk ditinjau secara lokal. Administrator tujuan memilih apakah akan mengaktifkannya. [Kirim alur ke controller lain](./studio.md#peer-flow-review)

## Memperluas controller {#components}

Setiap komponen mendeklarasikan versi, bidang, dan port keluarannya. Pengembang dapat memasang paket komponen JSON terbatas di `$OMNITRON_HOME/flow-components.json` dan memuatnya saat controller mulai berjalan. Susun transformasi bidang bawaan dan keputusan akhir opsional. Komponen yang dihasilkan muncul di editor manusia dan katalog MCP milik pimpinan. Sidik jarinya berkontribusi pada revisi alur yang ditinjau.

Sebagai contoh, komponen **Cadangan disk** dapat memilih `freeBytes` dan menerapkan ambang batas dengan nilai batas bawah dan pemulihan yang ditentukan oleh operator. Komponen ini mengekspos port **low** dan **recovered** yang sama di setiap proyek. Paket yang tidak terbentuk dengan benar menghasilkan diagnostik sementara komponen bawaan tetap tersedia. Registri berversi juga tersedia untuk host kustom melalui `@omnitron-dev/omnitron/flows`. [Bekerja dengan tim Studio](./studio.md#team-room)

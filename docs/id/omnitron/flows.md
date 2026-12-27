---
id: "id/omnitron/flows"
slug: "/id/docs/omnitron/flows"
title: "Alur event"
description: "Amati sebuah host, modelkan keputusan, dan kirimkan notifikasi, tugas pemeliharaan yang telah ditinjau, atau pekerjaan untuk anggota Studio."
locale: "id"
canonicalId: "omnitron/flows"
canonicalSha256: "28947abbf91eafe4"
---

# Alur event {#event-flows}

Sebuah alur mengubah hasil pengamatan menjadi keputusan pada controller yang memiliki workspace tersebut. Administrator dapat menggambarnya di **Flows**. Pimpinan Studio dapat mengusulkan grafik yang sama di ruang tim. Keduanya dibuka di editor yang sama, dengan katalog komponen, validator, dan pratinjau sampel event yang sama.

:::info{title="Pratinjau interaktif"}
Coba monitor disk di bawah ini dengan sampel event sebelum mengaktifkan alur pada host.
:::

Titik masuk publik `@omnitron-dev/omnitron/flows` mengekspos tipe grafik, validasi, registri, dan evaluator pratinjau yang digunakan oleh editor. Pratinjau menghitung node yang dikunjungi dan efek yang diusulkan. Aktivasi memberi otorisasi kepada controller untuk mengirimkannya. [Indeks API](../reference/api-index.mdx)

## Membangun monitor ruang disk {#disk-space}

Mulai dengan templat ruang disk. Pilih volume pada controller, atur interval, lalu masukkan ambang batas rendah dan ambang batas pemulihan yang lebih tinggi. Output default mencatat notifikasi lokal saat ruang menipis dan satu lagi saat pulih.

Contoh rekaman di bawah ini memasuki status rendah di bawah 10 GiB dan pulih pada 12 GiB. Telusuri hasil pengamatan untuk melihat kapan tindakan harus dijalankan. Sampel dievaluasi oleh mesin alur Omnitron.

<DiskFlowTrace hydrate="visible" locale="id" />

```mermaid
flowchart LR
  Disk["Disk sample"] --> Test{"Free space"}
  Test -->|low| Incident["Notify the operator"]
  Test -->|recovered| Clear["Notify recovery"]
  Test -->|low| Task["Assign a Studio member"]
```

Pilih sumber, masukkan sampel event, dan periksa koneksi yang disorot. Pratinjau mencantumkan data dan efek yang akan mencapai setiap tujuan. Simpan draf, periksa workspace target, dan aktifkan revisinya yang telah ditinjau. Controller mencatat pengamatan dan pengiriman berikutnya dalam riwayat lokalnya. Operator proyek dapat mempratinjau usulan tim dan menggunakan **Kirim untuk tinjauan administrator** untuk membagikan definisinya kepada administrator controller ini. Proyek dan stack menentukan di mana draf muncul dan tindakan mana yang dapat ditargetkannya. Operator menerima tanda terima untuk revisi tersebut. Ruang privat, percakapan penyedia, dan konektor tetap berada di tim. Administrator membuka draf yang dikirimkan di workspace target dan meninjaunya sebelum aktivasi.

## Memilih tindakan {#actions}

| Komponen | Hasil |
| --- | --- |
| Notifikasi lokal | Mencatat notifikasi yang dapat dilihat operator di workspace alur. |
| Tetapkan tugas Studio | Mengirim penugasan yang dikonfigurasi ke tim dan anggota tertentu. Pengiriman tersebut mengidentifikasi giliran yang dihasilkan. |
| Minta tinjauan pipeline | Menyiapkan revisi pipeline yang dipilih untuk diperiksa oleh administrator. |
| Jalankan pipeline rilis yang disetujui | Memulai pipeline pemeliharaan proyek yang disematkan menggunakan langkah-langkah rilis lokal yang dibatasi. Pembacaan disk dan pesan masuk tidak pernah menjadi parameter perintah. |

Untuk mengotomatiskan pembersihan, publikasikan dan kualifikasikan terlebih dahulu tugas pemeliharaan proyek yang mengetahui data mana yang dimilikinya. Ikatkan pipeline rilis lokal dan revisinya ke cabang rendah. Sinyal kedua selama interval ruang rendah yang sama menjaga insiden tetap terbuka. Pembersihan berikutnya memenuhi syarat setelah pemulihan dan penurunan baru. Administrator dapat menjeda alur dan memeriksa setiap pengiriman. [Eksekusi dan pemulihan pipeline](./automation.md)

## Menghubungkan sumber event {#sources}

Sumber manual menerima input pengujian. Sumber event masuk memilih tipe event. Klien Netron yang terautentikasi mengirimkan event ke aktivasi tertentu, dan controller dapat mengamati event siklus hidup stack secara langsung di workspace-nya. Controller yang offline melewatkan siaran lokal. Tekanan balik sebelum penerimaan dilaporkan oleh controller. Sumber disk membaca byte sistem file yang tersedia di bawah akun sistem operasi controller.

Sebuah event mengidentifikasi node sumber, tipe, dan nilai bernama miliknya. Gunakan **Pilih bidang** untuk membatasi data yang mencapai output. Cabang-cabang dapat bertindak secara independen. Controller melakukan commit event yang diproses, kondisi, dan ID pengiriman secara bersamaan. Mengulangi event terkirim yang sama akan mengembalikan tanda terima asli. Mengubah kontennya di bawah identitas yang sama menimbulkan konflik.

## Memantau mesh dari satu controller {#mesh}

Pilih **Node terdaftar** sebagai sumber disk. Pilih node dari registri fleet dan mount persis yang dilaporkan oleh daemon-nya. Revisi mengikat pengidentifikasi node, titik akhir manajemen, dan kunci host SSH yang disetujui. Pembacaan baru yang terautentikasi membawa ID node, mount, dan byte yang tersedia ke dalam grafik. Controller yang mengaktifkan alur memiliki ambang batas, notifikasi, dan tanda terima pengirimannya.

Peer yang terputus, mount yang hilang, atau kunci host yang berubah muncul sebagai kesalahan sumber. Status ambang batas sebelumnya tetap berlaku hingga sampel yang valid tiba. Mengganti pendaftaran atau mengubah identitas tepercayanya memerlukan tinjauan baru. Beberapa alur pada controller yang sama berbagi snapshot peer selama satu putaran pengambilan sampel.

```mermaid
flowchart LR
  Disk["Volume on enrolled peer"] -->|Authenticated observation| Reader["Workspace controller"]
  Team["Private Studio room"] -->|Submit graph for review| Draft["Project draft"]
  Human["Administrator"] -->|Approve revision| Draft
  Draft --> Reader
  Reader --> Journal["Observation and delivery history"]
  Reader --> Effect["Notification or approved local action"]
```

Buka **Event terbaru** pada alur yang disimpan untuk melihat **Pengambilan sampel terhenti** dan **Pengambilan sampel dilanjutkan**. Pengamatan yang gagal pertama kali membuka celah. Kegagalan berulang menjaga celah tersebut tetap terbuka. Ketika controller dimulai ulang setelah melewatkan suatu interval, riwayat juga mengidentifikasi tenggat waktu yang terlewat. Pengukuran valid berikutnya mendorong keputusan. Nilai historis di dalam celah tidak diketahui.

Tempatkan monitor disk dan pipeline pembersihan yang memenuhi syarat pada controller milik volume itu sendiri ketika pembersihan harus terus berlanjut melalui partisi jaringan. Untuk pengawasan terpusat, pilih peer terdaftar sebagai sumber dan simpan notifikasi pada controller operator. Deployment dan pemulihan fleet memiliki tanda terima khusus targetnya sendiri. Setiap ruang Studio dan jurnal alur memiliki satu controller pemilik. [Arsitektur node dan fleet](./architecture.md)

Agar controller kedua dapat memiliki alur notifikasi manual, kirimkan draf tidak aktif untuk tinjauan lokal. Administrator tujuan memilih apakah akan mengaktifkannya. [Kirim alur ke controller lain](./studio.md#peer-flow-review)

## Memperluas controller {#components}

Setiap komponen mendeklarasikan versi, bidang, dan port outputnya. Pengembang dapat menginstal paket komponen JSON terbatas di `$OMNITRON_HOME/flow-components.json` dan memuatnya saat startup controller. Susun transformasi bidang bawaan dan keputusan akhir opsional. Komponen yang dihasilkan muncul di editor manusia dan katalog MCP pimpinan. Sidik jarinya berkontribusi pada revisi alur yang ditinjau.

Misalnya, komponen **Cadangan disk** dapat memilih `freeBytes` dan menerapkan ambang batas dengan nilai dasar dan pemulihan yang ditentukan operator. Komponen ini mengekspos port **rendah** dan **pulih** yang sama di setiap proyek. Paket yang formatnya salah menghasilkan diagnostik sementara komponen bawaan tetap tersedia. Registri berversi juga tersedia untuk host kustom melalui `@omnitron-dev/omnitron/flows`. [Bekerja dengan tim Studio](./studio.md#team-room)

## API alur terprogram — `@omnitron-dev/omnitron/flows` {#programmatic-flow-api}

Validasi, kompilasi, dan pratinjau alur secara offline tanpa menjalankan daemon menggunakan
`@omnitron-dev/omnitron/flows` (grafik mendukung hingga `maxFlowNodes` = `64`
node asiklik dan `128` tepi):

```typescript
import {
  diskSpaceFlow,
  validateFlow,
  compileFlow,
  evaluateFlow,
  validateFlowEvent,
  isNativeFlowEvent,
  defaultFlowRegistry,
  flowCatalog,
  checkFlowConfig,
  maxFlowNodes,
  type FlowEvent,
} from '@omnitron-dev/omnitron/flows';

const GiB = 1024 ** 3;
const flow = diskSpaceFlow('/', 10 * GiB, 12 * GiB, 60_000);
validateFlow(flow, defaultFlowRegistry);

const run = compileFlow(flow, defaultFlowRegistry);
const sample: FlowEvent = {
  id: 'sample-1',
  source: 'disk',
  type: 'host.disk.sample',
  data: { freeBytes: 8 * GiB, totalBytes: 100 * GiB },
};
validateFlowEvent(sample);

const preview = run(sample);
// preview.visited -> ['disk', 'threshold', 'low']
// preview.effects -> [{ nodeId: 'low', kind: 'notification', ... }]
// evaluateFlow(flow, sample, preview.state) evaluates one-shot with carried state.
```

| Ekspor | Peran |
| --- | --- |
| `diskSpaceFlow(path, below, rearmAt, intervalMs?)` | Membangun monitor disk empat node standar (`host.disk@1` → `logic.threshold@1` → dua cabang `output.notify@1`) |
| `validateFlow(value, registry?)` / `checkFlowConfig(component, value)` | Memvalidasi struktur, batas node (`maxFlowNodes = 64`), asiklisitas, dan skema bidang per komponen |
| `compileFlow(definition, registry?)` / `evaluateFlow(definition, event, state?, registry?)` | Mengompilasi indeks kedekatan satu kali atau menjalankan pratinjau sekali jalan yang mengembalikan `{ state, visited, traversed, effects }` |
| `validateFlowEvent(event)` / `isNativeFlowEvent(type)` | Memvalidasi identitas event/batas data skalar (maks 32 kunci, 16 KiB) dan memeriksa tipe event daemon yang dicadangkan (`host.disk.sample`, `mesh.disk.sample`, `stack.started`, `stack.stopped`, `flow.source.unavailable`, `flow.source.resumed`) |
| `FlowRegistry` / `defaultFlowRegistry` / `flowCatalog` | Mendaftarkan komponen berversi kustom (`name@version`) dan memeriksa deskriptor node yang tersedia (`FlowNodeDescriptor`) |

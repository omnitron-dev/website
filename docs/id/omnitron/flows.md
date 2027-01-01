---
id: "id/omnitron/flows"
slug: "/id/docs/omnitron/flows"
title: "Alur event"
description: "Amati host, modelkan keputusan, dan kirimkan notifikasi, tugas pemeliharaan yang telah ditinjau, atau pekerjaan untuk anggota Studio."
locale: "id"
canonicalId: "omnitron/flows"
canonicalSha256: "9f19e2166849aab7"
---

# Alur event {#event-flows}

Sebuah alur mengubah observasi menjadi keputusan pada pengontrol yang memiliki ruang kerja. Administrator dapat menggambarnya di **Flows**. Pimpinan Studio dapat mengusulkan grafik yang sama di ruang tim. Keduanya terbuka di editor yang sama, dengan katalog komponen, validator, dan pratinjau sampel event yang sama.

:::info{title="Pratinjau interaktif"}
Coba pemantau disk di bawah ini dengan sampel event sebelum mengaktifkan alur di host.
:::

Titik masuk publik `@omnitron-dev/omnitron/flows` mengekspos tipe grafik, validasi, registri, dan evaluator pratinjau yang digunakan oleh editor. Pratinjau menghitung node yang dikunjungi dan efek yang diusulkan. Aktivasi memberi otorisasi kepada pengontrol untuk mengirimkannya. [Indeks API](../reference/api-index.mdx)

## Membuat pemantau ruang disk {#disk-space}

Mulailah dengan templat ruang disk. Pilih volume pada pengontrol, atur intervalnya, lalu masukkan ambang batas rendah dan ambang batas pemulihan yang lebih tinggi. Output default mencatat notifikasi lokal saat ruang menipis dan notifikasi lain saat pulih.

Contoh rekaman di bawah ini memasuki status rendah di bawah 10 GiB dan pulih pada 12 GiB. Telusuri setiap observasi untuk melihat kapan suatu tindakan perlu dijalankan. Sampel-sampel tersebut dievaluasi oleh mesin alur Omnitron.

<DiskFlowTrace hydrate="visible" locale="id" />

```mermaid
flowchart LR
  Disk["Disk sample"] --> Test{"Free space"}
  Test -->|low| Incident["Notify the operator"]
  Test -->|recovered| Clear["Notify recovery"]
  Test -->|low| Task["Assign a Studio member"]
```

Pilih sumber, masukkan sampel event, dan periksa koneksi yang disorot. Pratinjau mencantumkan data dan efek yang akan mencapai setiap tujuan. Simpan draf, periksa ruang kerja target, dan aktifkan revisi yang telah ditinjau. Pengontrol mencatat observasi dan pengiriman berikutnya dalam riwayat lokalnya. Operator proyek dapat mempratinjau proposal tim dan menggunakan **Submit for administrator review** untuk membagikan definisinya kepada administrator pengontrol ini. Proyek dan stack menentukan tempat draf muncul serta tindakan mana yang dapat ditargetkan. Operator menerima tanda terima untuk revisi tersebut. Ruang privat, percakapan penyedia, dan konektor tetap berada di tim. Administrator membuka draf yang dikirimkan di ruang kerja target dan meninjaunya sebelum aktivasi.

## Memilih tindakan {#actions}

| Komponen | Hasil |
| --- | --- |
| Notifikasi lokal | Mencatat notifikasi yang terlihat oleh operator di ruang kerja alur. |
| Tugaskan tugas Studio | Mengirimkan penugasan yang dikonfigurasi ke tim dan anggota tertentu. Pengiriman mengidentifikasi giliran yang dihasilkan. |
| Minta tinjauan pipeline | Menyiapkan revisi pipeline yang dipilih untuk diperiksa oleh administrator. |
| Jalankan pipeline rilis yang disetujui | Memulai pipeline pemeliharaan proyek yang disematkan menggunakan langkah-langkah rilis lokal yang dibatasi. Pembacaan disk dan pesan masuk tidak pernah menjadi parameter perintah. |

Untuk mengotomatiskan pembersihan, publikasikan dan kualifikasikan terlebih dahulu tugas pemeliharaan proyek yang mengetahui data mana yang dimilikinya. Kaitkan pipeline rilis lokal dan revisinya ke cabang rendah. Sinyal kedua selama interval ruang rendah yang sama membuat insiden tetap terbuka. Pembersihan berikutnya baru memenuhi syarat setelah pemulihan dan penurunan ruang baru terjadi. Administrator dapat menjeda alur dan memeriksa masing-masing pengiriman. [Eksekusi dan pemulihan pipeline](./automation.md)

## Menghubungkan sumber event {#sources}

Sumber manual menerima input pengujian. Sumber event masuk memilih tipe event. Klien Netron yang terautentikasi mengirimkan event ke aktivasi tertentu, dan pengontrol dapat mengamati event siklus hidup stack secara langsung di ruang kerjanya. Pengontrol yang offline tidak menerima siaran lokal. Backpressure sebelum penerimaan dilaporkan oleh pengontrol. Sumber disk membaca byte sistem berkas yang tersedia di bawah akun sistem operasi pengontrol.

Suatu event mengidentifikasi node sumber, tipe, dan nilai bernamanya. Gunakan **Select fields** untuk membatasi data yang mencapai output. Cabang-cabang dapat bertindak secara independen. Pengontrol melakukan commit atas event yang diproses, kondisi, dan ID pengiriman secara bersamaan. Mengulangi event yang dikirimkan yang sama akan mengembalikan tanda terima asli. Mengubah kontennya dengan identitas yang sama menimbulkan konflik.

## Memantau mesh dari satu pengontrol {#mesh}

Pilih **Enrolled node** sebagai sumber disk. Pilih node dari registri armada dan mount persis yang dilaporkan oleh daemon-nya. Revisi mengikat pengidentifikasi node, titik akhir manajemen, dan kunci host SSH yang disetujui. Pembacaan terbaru yang terautentikasi membawa ID node, mount, dan byte yang tersedia ke dalam grafik. Pengontrol yang mengaktifkan alur memiliki ambang batas, notifikasi, dan tanda terima pengirimannya.

Peer yang terputus, mount yang hilang, atau kunci host yang berubah muncul sebagai kesalahan sumber. Status ambang batas sebelumnya tetap dipertahankan hingga sampel yang valid tiba. Mengganti registrasi atau mengubah identitas tepercayanya memerlukan tinjauan baru. Beberapa alur pada pengontrol yang sama berbagi snapshot peer selama satu kali pengambilan sampel. Pada peer Linux, `mesh.disk@1` mengukur `/` melalui `OmnitronInfra.inspectHostServices` yang disematkan (memverifikasi `/etc/os-release` yang tertambat ke mount `/`) dan membaca mount non-root melalui `OmnitronSystemInfo.getSnapshot({ fresh: true, section: 'disks' })` yang ringan.

```mermaid
flowchart LR
  Disk["Volume on enrolled peer"] -->|Authenticated observation| Reader["Workspace controller"]
  Team["Private Studio room"] -->|Submit graph for review| Draft["Project draft"]
  Human["Administrator"] -->|Approve revision| Draft
  Draft --> Reader
  Reader --> Journal["Observation and delivery history"]
  Reader --> Effect["Notification or approved local action"]
```

Buka **Recent events** pada alur yang tersimpan untuk melihat **Sampling interrupted** dan **Sampling resumed**. Observasi pertama yang gagal membuka celah (gap). Kegagalan berulang membuat celah tersebut tetap terbuka. Ketika pengontrol dimulai ulang setelah melewatkan suatu interval, riwayat juga mengidentifikasi tenggat waktu yang terlewat. Pengukuran valid berikutnya menentukan keputusan. Nilai historis di dalam celah tidak diketahui.

Tempatkan pemantau disk beserta pipeline pembersihannya yang berkualifikasi pada pengontrol milik volume itu sendiri apabila pembersihan harus tetap berjalan selama partisi jaringan. Untuk pengawasan terpusat, pilih peer terdaftar sebagai sumber dan simpan notifikasi di pengontrol operator. Deployment dan pemulihan armada memiliki tanda terima masing-masing yang spesifik terhadap target. Setiap ruang Studio dan jurnal alur memiliki satu pengontrol pemilik. [Arsitektur node dan armada](./architecture.md)

Untuk mengizinkan pengontrol kedua memiliki alur notifikasi manual, kirimkan draf tidak aktif untuk ditinjau secara lokal. Administrator tujuan memilih apakah akan mengaktifkannya atau tidak. [Mengirim alur ke pengontrol lain](./studio.md#peer-flow-review)

## Memperluas pengontrol {#components}

Setiap komponen mendeklarasikan versi, bidang, dan port outputnya. Pengembang dapat menginstal paket komponen JSON yang dibatasi di `$OMNITRON_HOME/flow-components.json` (dimiliki oleh akun daemon tanpa izin tulis grup maupun publik; hingga `64` komponen) dan memuatnya saat pengontrol dimulai:

```json
{
  "version": 1,
  "components": [
    {
      "type": "operations.disk-reserve@1",
      "label": "Disk reserve",
      "fields": [
        { "key": "below", "label": "Low threshold (bytes)", "type": "number" },
        { "key": "rearmAt", "label": "Recovery threshold (bytes)", "type": "number" }
      ],
      "steps": [
        { "type": "data.select@1", "config": { "fields": ["freeBytes"] } },
        {
          "type": "logic.threshold@1",
          "config": { "field": "freeBytes" },
          "bind": { "below": "below", "rearmAt": "rearmAt" }
        }
      ]
    }
  ]
}
```

Susun transformasi bidang bawaan dan keputusan akhir opsional. Komponen yang dihasilkan akan muncul di editor manusia dan katalog MCP pimpinan. Sidik jarinya berkontribusi pada revisi alur yang ditinjau.

Misalnya, komponen **Disk reserve** di atas memilih `freeBytes` dan menerapkan ambang batas dengan nilai batas bawah dan nilai pemulihan yang ditentukan operator. Komponen ini mengekspos port **low** dan **recovered** yang sama di setiap proyek. Paket yang formatnya rusak menghasilkan diagnostik sementara komponen bawaan tetap tersedia. Registri berversi juga tersedia untuk host kustom melalui `@omnitron-dev/omnitron/flows`.

Melalui RPC, `OmnitronFlows` mengekspos `submitProposal({ project, threadId, proposalId })` untuk menyerahkan proposal Studio kepada administrator proyek, `list` dengan paginasi kursor, serta `markNotificationsRead` (dengan `inboxFor` pada `notifications`) untuk menyinkronkan tanda terima baca per pengguna bersama `OmnitronAlerts`. Saat melakukan rollback pengontrol ke rilis tersegel yang lebih lama, pastikan transfer alur yang aktif dan catatan jurnal yang lebih baru kompatibel dengan runtime target terlebih dahulu. [Bekerja dengan tim Studio](./studio.md#team-room)

## API alur terprogram — `@omnitron-dev/omnitron/flows` {#programmatic-flow-api}

Validasi, kompilasi, dan pratinjau alur secara offline tanpa menjalankan daemon menggunakan `@omnitron-dev/omnitron/flows` (grafik mendukung hingga `maxFlowNodes` = `64` node asiklik dan `128` edge):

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
| `diskSpaceFlow(path, below, rearmAt, intervalMs?)` | Membangun pemantau disk empat node standar (`host.disk@1` → `logic.threshold@1` → dua cabang `output.notify@1`) |
| `validateFlow(value, registry?)` / `checkFlowConfig(component, value)` | Memvalidasi struktur, batas node (`maxFlowNodes = 64`), sifat asiklik, dan skema bidang per komponen |
| `compileFlow(definition, registry?)` / `evaluateFlow(definition, event, state?, registry?)` | Mengompilasi indeks ketetanggaan satu kali atau menjalankan pratinjau sekali jalan yang mengembalikan `{ state, visited, traversed, effects }` |
| `validateFlowEvent(event)` / `isNativeFlowEvent(type)` | Memvalidasi identitas event/batas data skalar (maks 32 kunci, 16 KiB) dan memeriksa tipe event daemon tercadang (`host.disk.sample`, `mesh.disk.sample`, `stack.started`, `stack.stopped`, `flow.source.unavailable`, `flow.source.resumed`) |
| `FlowRegistry` / `defaultFlowRegistry` / `flowCatalog` | Mendaftarkan komponen berversi kustom (`name@version`) dan memeriksa deskriptor node yang tersedia (`FlowNodeDescriptor`) |

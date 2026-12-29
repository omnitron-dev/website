---
sidebar_position: 15
id: "id/omnitron/mcp"
slug: "/id/docs/omnitron/mcp"
title: "MCP + Basis pengetahuan"
description: "Integrasi agen AI melalui Model Context Protocol — kb + alat manajemen."
locale: "id"
canonicalId: "omnitron/mcp"
canonicalSha256: "e4752ccec6822a5d"
---

# MCP + basis pengetahuan {#mcp-knowledge-base}

Omnitron menyertakan server Model Context Protocol yang mengekspos
**dua permukaan** bagi agen AI (Claude, asisten IDE, bot CI,
agen tinjauan kode):

1. **Basis pengetahuan** — pencarian semantik + teks lengkap di seluruh
   basis kode, ditambah akses terstruktur ke permukaan API, modul,
   pola, dan jebakan umum (gotchas).
2. **Bidang manajemen** — aplikasi, infrastruktur, pemantauan, secret,
   pencadangan, deployment, dan pipeline melalui katalog alat MCP yang terimplementasi. Operasi khusus CLI tetap hanya tersedia di CLI.

Diverifikasi terhadap `apps/omnitron/src/mcp/` dan
`apps/omnitron/src/commands/kb.ts`.

Server manajemen stdio saat ini terhubung melalui Unix socket administratif milik pemilik daemon. Server ini hanya cocok untuk host agen lokal yang tepercaya. Memfilter alat yang terlihat di host tersebut bukanlah delegasi sisi server. Lihat [Agen dan operasi terdelegasi](./agents.md) sebelum menyematkan agen di Console multi-pengguna.

## Menjalankan server {#starting-the-server}

```bash
omnitron kb mcp
```

Itu saja. Server berjalan di stdio (format wire MCP) dan
terus berjalan hingga klien menutup stream. Konfigurasi host
agen biasanya menghubungkannya sebagai:

```jsonc
{
  "mcpServers": {
    "omnitron": {
      "command": "omnitron",
      "args":    ["kb", "mcp"]
    }
  }
}
```

Konfigurasi pastinya berbeda-beda tergantung host (Claude Desktop, plugin IDE,
agen kustom).

## Apa yang dilihat agen {#what-the-agent-sees}

Dua permukaan, didaftarkan secara kondisional berdasarkan apa yang tersedia:

| Grup alat | Memerlukan | Saat tidak tersedia |
| --------- | ---------- | ------------------- |
| `kb.*` | KB terindeks (`omnitron kb index`) | "Jalankan `omnitron kb index` terlebih dahulu" |
| `apps.*` | Daemon berjalan | "Jalankan `omnitron up` untuk memulai daemon" |
| `infra.*` | Daemon berjalan | (sama) |
| `monitoring.*` / `health.*` / `metrics.*` / `logs.*` / `alerts.*` | Daemon berjalan | (sama) |
| `stack.*` / `secret.*` / `backup.*` / `deploy.*` / `fleet.*` / `k8s.*` / `project.*` / `pipeline.*` | Daemon berjalan | (sama) |

Saat suatu dependensi tidak tersedia, nama alat yang bersangkutan tetap terlihat sebagai stub **UNAVAILABLE**. Memanggil salah satunya akan mengembalikan error yang menjelaskan cara memulai daemon atau mengindeks KB. Data yang tidak ada tidak disajikan sebagai hasil kosong yang sukses.

## Alat KB {#kb-tools}

| Alat | Tujuan |
| ---- | ------ |
| `kb.query` | Pencarian hibrida semantik + teks lengkap atas pengetahuan kode. Pertanyaan terbuka. |
| `kb.get_api` | Permukaan API dari sebuah kelas / antarmuka / tipe — signature, dekorator, anggota, pewarisan |
| `kb.get_module` | Info modul: ringkasan, spesifikasi, dependensi, dependen, jebakan umum (gotchas) |
| `kb.repo_map` | Peta arsitektur terkompresi (2-5K token). **Mulai di sini untuk orientasi.** |
| `kb.get_pattern` | Satu pola pengembangan bernama beserta kodenya |
| `kb.list_patterns` | Semua pola yang tersedia |
| `kb.get_gotchas` | Jebakan yang diketahui dan peringatan penting (esensial sebelum memodifikasi kode yang belum familier) |
| `kb.search_symbols` | Mencari kelas / antarmuka / tipe berdasarkan nama atau jenis |
| `kb.dependencies` | Grafik dependensi untuk sebuah modul — bergantung pada + dependen |
| `kb.index` | Memicu pengindeksan ulang (inkremental atau penuh) dari agen |
| `kb.status` | Kesehatan indeks, jumlah entri, stempel waktu pengindeksan terakhir |

Agen biasanya memulai dengan `kb.repo_map` (orientasi), lalu
`kb.query` (mencari), kemudian `kb.get_api` (memverifikasi signature) sebelum
membuat perubahan.

## Alat manajemen — apps {#management-tools--apps}

| Alat | Efek |
| ---- | ---- |
| `apps.list` | Inventaris aplikasi yang dikelola |
| `apps.start` | Memulai aplikasi berdasarkan nama |
| `apps.stop` | Menghentikan aplikasi (graceful + paksa opsional) |
| `apps.restart` | Hentikan + mulai |
| `apps.status` | Ringkasan seluruh daemon |
| `apps.logs` | Melihat log terbaru (baris + level + grep) |
| `apps.scale` | Mengubah ukuran pool `process` eksplisit di `name` menjadi `count` instans hingga restart |
| `apps.inspect` | Diagnostik mendalam untuk sebuah aplikasi |

`apps.scale` membutuhkan ketiga field: `name`, `process`, dan bilangan bulat positif
`count`. Alat ini hanya mengubah pool yang sudah dideklarasikan; aplikasi klasik dan
singleton akan menolaknya. `ProcessInfoDto.processes` yang dikembalikan berisi ukuran
teramati dari pool yang dipilih. Konfigurasi tetap tidak berubah, restart memulihkan
ukuran awalnya, dan penskalaan otomatis dapat menyesuaikannya setelah itu. Pemilik saat ini
harus mendukung `processPoolResize@1`; pembaruan khusus backend tidak memutakhirkan
pemilik tersebut. Jika hasil RPC tidak diketahui, periksa proses sebelum mencoba ulang.

## Alat manajemen — infra {#management-tools--infra}

| Alat | Efek |
| ---- | ---- |
| `infra.status` | Status infrastruktur lengkap: kontainer, image, port, kesehatan |
| `infra.containers` | Inventaris kontainer yang dikelola |
| `infra.connection` | Host / port / kredensial yang di-resolve untuk sebuah layanan logis |
| `infra.start` / `infra.stop` | Memulai atau menghentikan satu kontainer yang dikelola |
| `infra.logs` | Melihat log terbaru satu kontainer |
| `infra.log_stats` | Penghitung ingesti log (tersimpan, dibuang, di-buffer) |

> Tidak ada `infra.psql` atau `infra.redis`. Keduanya sebelumnya tercantum di sini
> dan keduanya memanggil RPC yang tidak ada; tidak ada layanan yang
> mengeksekusi pernyataan SQL atau perintah Redis arbitrer, dan menambahkan
> layanan yang dapat dijangkau oleh siapa pun yang diajak bicara oleh agen merupakan
> keputusan operator alih-alih celah yang harus diisi. Gunakan `omnitron infra psql` di
> host, di mana cakupan dampaknya terbatas pada orang yang mengetikkannya.
>
> Penyediaan (`infra.up` / `infra.down`) juga khusus CLI:
> perintah ini memulai dan menghentikan kontainer untuk seluruh stack, yang bukan
> sesuatu yang layak diserahkan ke agen secara default.

## Alat manajemen — pemantauan {#management-tools--monitoring}

| Alat | Efek |
| ---- | ---- |
| `monitoring.snapshot` | Metrik terbatas, ringkasan peringatan, dan bukti kehilangan ingesti; sumber parsial dinyatakan secara eksplisit |
| `metrics.series` | Nama aplikasi/metrik eksplisit dan jendela historis terbatas |
| `alerts.active` | Membaca hingga 100 peringatan yang aktif tanpa mengakuinya (acknowledge) |
| `health.check` | Probe aktif untuk satu aplikasi, atau seluruh platform saat `app` dihilangkan |
| `metrics.get` | Cuplikan metrik agregat |
| `metrics.app` | Metrik per aplikasi |
| `logs.query` | Log tersimpan. Filter teks lengkap adalah `search`; paginasi dengan `limit` / `offset` |
| `logs.tail` | Entri paling baru, urut dari yang terlama terlebih dahulu — lakukan polling untuk mendekati waktu nyata |
| `logs.stats` | Jumlah rekaman tersimpan yang tepat; dapat memindai arsip besar, jadi hindari polling yang terlalu sering |

## Alat manajemen — bidang kontrol {#management-tools--control-plane}

| Alat | Efek |
| ---- | ---- |
| `stack.list` / `stack.status` / `stack.start` / `stack.stop` | Siklus hidup stack |
| `project.list` / `project.scan` / `project.apps` | Registri proyek |
| `secret.list` / `secret.get` / `secret.set` | Manajemen secret |
| `backup.create` / `backup.list` / `backup.restore` / `backup.schedules` | Pencadangan basis data |
| `deploy.history` | Rekaman operasi aplikasi lama yang dipertahankan; deploy melalui `stack.start` dengan `release` eksplisit |
| `fleet.status` / `fleet.summary` | Node dan jumlah fleet |
| `k8s.pods` / `k8s.scale` | Pod Kubernetes + penskalaan |
| `pipeline.list` / `pipeline.get` / `pipeline.run` / `pipeline.prepare` / `pipeline.start` / `pipeline.resume` / `pipeline.reconcile` / `pipeline.status` | Otomasi Xec administrator; `pipeline.run` dan `pipeline.prepare` memerlukan `expectedRevision` dari definisi yang telah ditinjau |

Tidak disediakan, dan memang disengaja: `stack.create` (pembuatan stack dilakukan dengan
`omnitron stack create`, dan kesalahan konfigurasi dapat membuat infrastruktur
terbengkalai), `deploy.build`, `cluster.status`,
`fleet.health`, serta dua alat `webapp.*` — console
dikelola oleh perintah CLI yang menjalankan Docker secara lokal, tanpa ada
layanan di belakangnya.

Gunakan respons `tools/list` yang terdaftar sebagai katalog aktif. Katalog tersebut bergantung pada layanan daemon dan KB yang tersedia untuk proses ini. Handler bertipe memanggil metode RPC yang sudah ada alih-alih mengasumsikan setiap perintah CLI memiliki endpoint layanan.

Lihat [bukti pemantauan terbatas](./observability.md#bounded-queries-and-agent-evidence) dan [otomasi Xec](./automation.md) untuk batasan, otoritas, dan perilaku pembatalan.

## Siklus hidup indeks KB {#kb-index-lifecycle}

```bash
omnitron kb index              # incremental reindex (default)
omnitron kb index --full       # full reindex (ignore manifest cache)
omnitron kb status             # index health, entry counts, last-indexed timestamp
omnitron kb query "<question>" # one-shot query (test the index)
```

Indeks berada di `~/.omnitron/kb.db` (SurrealKV). Skema:

- **Symbols** — kelas, antarmuka, tipe, fungsi, enum
- **Modules** — paket dengan ringkasan, dependensi, jebakan umum (gotchas)
- **Patterns** — resep pengembangan kanonik
- **Gotchas** — jebakan yang diketahui per modul
- **Docs** — markdown panjang yang diindeks bersama simbol

Pencarian hibrida menggabungkan:
- BM25 teks lengkap pada nama + dokumen
- Embedding semantik (bila tersedia) untuk nuansa "pertanyaan
  terbuka"

Kedua indeks diperbarui selama `omnitron kb index`.

## Strategi pengindeksan untuk monorepo {#indexing-strategy-for-a-monorepo}

Pengindeksan ulang bersifat inkremental secara default (di-cache berdasarkan manifes), sehingga
menjalankan `omnitron kb index` biasa setelah serangkaian suntingan sangat ringan —
hubungkan ke hook pre-commit atau jalankan secara manual saat Anda mengubah
permukaan publik. Untuk pembacaan CI / produksi:

```bash
omnitron kb index --full       # fresh, in case manifests drifted
omnitron kb status             # verify entry counts look right
```

Pengindeksan ulang penuh bersifat idempoten dan terbatas — biasanya hanya memakan waktu beberapa menit
bahkan pada basis kode yang besar.

Variabel lingkungan `OMNITRON_ROOT` memilih root yang diindeks (default `cwd`).
Berguna saat menjalankan server MCP dari luar direktori
proyek.

## Pembuatan alat (memperluas MCP) {#tool-authoring-extend-mcp}

Alat berada di bawah `apps/omnitron/src/mcp/tool-groups/`. Setiap
grup mengekspor sebuah factory:

```typescript
// apps/omnitron/src/mcp/tool-groups/my-tools.ts
import type { IMcpToolDef } from '../types.js';

export function createMyTools(daemonClient: any): IMcpToolDef[] {
  return [{
    name: 'mything.do',
    description: 'Do the thing. Use when X.',
    inputSchema: {
      type: 'object',
      properties: {
        target: { type: 'string', description: 'What to target' },
      },
      required: ['target'],
    },
    // Return a raw value — the bridge wraps it into the
    // MCP { content: [{ type: 'text', text }] } envelope for you.
    handler: async ({ target }) => {
      return daemonClient.someService.someMethod({ target });
    },
  }];
}
```

Daftarkan di perintah `kb mcp` (`apps/omnitron/src/commands/kb.ts`):

```typescript
bridge.registerTools(createMyTools(daemonClient));
```

Antarmuka definisi alat adalah `IMcpToolDef` (di
`apps/omnitron/src/mcp/types.ts`); factory grup yang ada
(`createKbTools`, `createAppsTools`, …) semuanya menerima
klien/layanan terkait sebagai `any` bertipe longgar. Handler mengembalikan objek
mentah atau string — `McpBridge` melakukan `JSON.stringify` terhadapnya dan membungkusnya
dalam amplop `{ content: [...] }`; jangan buat amplop tersebut
sendiri atau Anda akan melakukan pengodean ganda.

Field `description` adalah **apa yang dibaca agen untuk memutuskan
apakah akan memanggil alat tersebut**. Buatlah spesifik.

## Praktik terbaik untuk alat yang dapat dipanggil agen {#best-practices-for-agent-callable-tools}

- **Operasi atomik.** Satu alat, satu hasil — jangan gabungkan
  "deploy + scale + restart" ke dalam satu alat.
- **Idempoten jika memungkinkan.** Agen mencoba ulang pada kegagalan
  sementara; alat yang tidak idempoten menyebabkan bug eksekusi ganda.
- **Skema input yang ketat.** Skema JSON dengan batasan `required` dan
  `enum` — mempersempit mode kegagalan agen.
- **Error yang deskriptif.** Saat alat gagal, kembalikan pesan yang
  jelas agar agen dapat memulihkan diri (misalnya, "Aplikasi tidak ditemukan.
  Tersedia: api, worker, scheduler.").
- **Pola baca-lalu-tulis.** Ekspos `list` / `status` untuk
  setiap aksi `do` — agen memeriksa terlebih dahulu sebelum bertindak.
- **Batasi efek samping yang berbahaya.** Alat yang memodifikasi atau menimpa
  data persisten (`backup.restore`, `stack.stop`) harus mewajibkan
  flag konfirmasi eksplisit atau digest yang telah ditinjau.

## Model autentikasi {#auth-model}

Server MCP **mewarisi kepercayaan Unix-socket lokal**. Perintah
`kb mcp` tidak menerima flag koneksi apa pun — perintah ini selalu membangun
klien daemon lokal (`createDaemonClient()`) yang berkomunikasi dengan
`~/.omnitron/daemon.sock`. Jika proses agen dapat menjangkau
socket tersebut, proses itu berjalan sebagai admin (model yang sama dengan CLI). Proses berbeda
yang berjalan sebagai pengguna OS berbeda → daemon berbeda →
cakupan berbeda.

> **Belum ada transport MCP jarak jauh/TCP saat ini.** `kb mcp` tidak memiliki
> opsi `--daemon-url` atau `--token`; server tidak dapat mengarah ke
> daemon jarak jauh. Untuk mengendalikan host jarak jauh, jalankan server MCP **di
> host tersebut** (melalui sesi SSH atau di dalam kontainernya) sehingga dapat
> menjangkau socket lokal di sana, dan batasi akses tingkat OS agen
> sebagaimana mestinya.

Sesuaikan wewenang agen dengan cakupan yang diharapkan. Karena akses socket lokal
secara efektif adalah admin, kontrol terkuatnya adalah *di mana*
Anda menjalankan server MCP dan daemon host *mana* yang dapat dijangkaunya.

## Alur kerja agen umum {#common-agent-workflows}

### "Apa yang dilakukan X?" {#what-does-x-do}

1. `kb.repo_map` → orientasi
2. `kb.query "X"` → temukan entri yang relevan
3. `kb.get_api "X"` atau `kb.get_module "X"` → detail
4. Agen menjawab berdasarkan hasil

### "Apakah platform dalam kondisi sehat?" {#is-the-platform-healthy}

1. `apps.status` → ringkasan daemon
2. `health.check` → pemeriksaan kesehatan komposit
3. `metrics.get` → agregat CPU/memori
4. `apps.logs` → filter error terbaru
5. Agen merangkum

### "Perbaiki deploy yang gagal ini" {#fix-this-failing-deploy}

1. `pipeline.status <runId>` (dan `stack.status` untuk status stack langsung) → apa yang gagal
2. `apps.logs <appName> --level error --grep deploy` → konteks
3. `kb.get_gotchas <appName>` → masalah yang sudah diketahui
4. `apps.inspect <appName>` → status langsung
5. Agen mengusulkan perbaikan; operator mengonfirmasi

### "Buat kerangka aplikasi baru" {#scaffold-a-new-app}

1. `kb.get_pattern "new-app-bootstrap"` → kerangka kanonis
2. `kb.get_module "<related-app>"` → contoh serupa
3. Agen menghasilkan berkas; operator meninjau

## Biaya dan latensi {#cost-and-latency}

- **Pemanggilan alat** ke daemon pada dasarnya gratis (RPC soket Unix).
- **Kueri KB** dengan pencarian semantik memuat model embedding — cold start menambah 1-2 detik; kueri berikutnya selesai di bawah satu detik.
- **Server MCP itu sendiri** ringan (~50-100 MB memori residen).

Jalankan server ini sebagai pendamping berumur panjang untuk sesi agen Anda; memulai ulang pada setiap prompt akan menambah latensi yang terasa.

## Anti-pola {#anti-patterns}

- **Menjalankan server MCP di sebelah soket daemon produksi** tanpa pertimbangan matang. Akses soket lokal bersifat admin — pertahankan server di host dev/staging, atau lindungi alat yang bersifat destruktif di balik konfirmasi operator, karena saat ini belum ada pembatasan cakupan peran per token untuk permukaan MCP.
- **Melewatkan `kb index`** di CI sebelum peninjauan kode berbasis MCP. KB yang kedaluwarsa membuat agen salah dengan penuh keyakinan.
- **Alat yang menjalankan beberapa aksi secara atomik.** Agen tidak dapat mencoba ulang keberhasilan parsial; daemon pun berakhir dengan status yang hanya diterapkan sebagian.
- **Alat yang melakukan mutasi tanpa menampilkan daftar terlebih dahulu.** Agen bekerja lebih baik ketika mereka dapat melihat status saat ini sebelum bertindak.
- **Alat generik "eksekusi SQL" / "jalankan perintah".** Radius dampaknya luas, sulit diaudit, dan sulit digunakan dengan benar oleh agen. Alat spesifik domain yang terfokus jauh lebih unggul.

## Lihat juga {#see-also}

- [CLI / Basis pengetahuan](./cli.md#knowledge-base-mcp)
- [Konfigurasi](./configuration.md) — konfigurasi daemon
- [Daemon / Alur autentikasi](./daemon.md#auth-flow) — model kepercayaan soket Unix lokal
- [Praktik terbaik](./best-practices.md)

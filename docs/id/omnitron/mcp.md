---
sidebar_position: 15
id: "id/omnitron/mcp"
slug: "/id/docs/omnitron/mcp"
title: "MCP + Basis pengetahuan"
description: "Integrasi agen AI melalui Model Context Protocol — kb + alat manajemen."
locale: "id"
canonicalId: "omnitron/mcp"
canonicalSha256: "b52a8eb557c65cff"
---

# MCP + basis pengetahuan {#mcp-knowledge-base}

Omnitron menyertakan server Model Context Protocol yang mengekspos
**dua permukaan** ke agen AI (Claude, asisten IDE, bot CI,
agen peninjau kode):

1. **Basis pengetahuan** — pencarian semantik + full-text di seluruh
   basis kode, ditambah akses terstruktur ke permukaan API, modul,
   pola, dan gotcha.
2. **Bidang manajemen** — aplikasi, infrastruktur, pemantauan, secret,
   pencadangan, deployment, dan pipeline melalui katalog alat MCP yang telah diimplementasikan. Operasi khusus CLI tetap hanya tersedia di CLI.

Diverifikasi terhadap `apps/omnitron/src/mcp/` dan
`apps/omnitron/src/commands/kb.ts`.

Server manajemen stdio saat ini terhubung melalui soket Unix administratif milik pemilik daemon. Server ini hanya cocok untuk host agen lokal yang tepercaya. Memfilter alat yang terlihat pada host tersebut bukanlah delegasi sisi server. Lihat [Agen dan operasi yang didelegasikan](./agents.md) sebelum menyematkan agen di Console multipengguna.

## Memulai server {#starting-the-server}

```bash
omnitron kb mcp
```

Itu saja. Server berjalan di atas stdio (format wire MCP) dan
terus berjalan hingga klien menutup aliran data. Konfigurasi host
agen biasanya menghubungkannya seperti berikut:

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

Konfigurasi tepatnya bervariasi menurut host (Claude Desktop, plugin IDE,
agen kustom).

## Apa yang dilihat agen {#what-the-agent-sees}

Dua permukaan, didaftarkan secara kondisional berdasarkan apa yang tersedia:

| Kelompok alat | Memerlukan | Saat tidak tersedia |
| ------------- | ---------- | ------------------- |
| `kb.*` | KB terindeks (`omnitron kb index`) | "Jalankan `omnitron kb index` terlebih dahulu" |
| `apps.*` | Daemon berjalan | "Jalankan `omnitron up` untuk memulai daemon" |
| `infra.*` | Daemon berjalan | (sama) |
| `monitoring.*` / `health.*` / `metrics.*` / `logs.*` / `alerts.*` | Daemon berjalan | (sama) |
| `stack.*` / `secret.*` / `backup.*` / `deploy.*` / `cluster.*` / `fleet.*` / `k8s.*` / `project.*` / `pipeline.*` | Daemon berjalan | (sama) |

Saat suatu dependensi tidak tersedia, nama alat yang bersangkutan tetap terlihat sebagai stub **UNAVAILABLE**. Memanggil salah satunya akan mengembalikan galat yang menjelaskan cara memulai daemon atau mengindeks KB. Data yang hilang tidak disajikan sebagai hasil kosong yang berhasil.

## Alat KB {#kb-tools}

| Alat | Tujuan |
| ---- | ------ |
| `kb.query` | Pencarian hibrida semantik + full-text atas pengetahuan kode. Pertanyaan terbuka. |
| `kb.get_api` | Permukaan API dari suatu kelas / antarmuka / tipe — signature, dekorator, anggota, pewarisan |
| `kb.get_module` | Info modul: ringkasan, spesifikasi, dependensi, dependen, gotcha |
| `kb.repo_map` | Peta arsitektur terkompresi (2-5K token). **Mulai dari sini untuk orientasi.** |
| `kb.get_pattern` | Satu pola pengembangan bernama beserta kodenya |
| `kb.list_patterns` | Semua pola yang tersedia |
| `kb.get_gotchas` | Jebakan yang diketahui dan peringatan penting (esensial sebelum memodifikasi kode yang belum dikenal) |
| `kb.search_symbols` | Mencari kelas / antarmuka / tipe berdasarkan nama atau jenisnya |
| `kb.dependencies` | Grafik dependensi untuk sebuah modul — depends-on + dependen |
| `kb.index` | Memicu pengindeksan ulang (inkremental atau penuh) dari agen |
| `kb.status` | Kesehatan indeks, jumlah entri, stempel waktu pengindeksan terakhir |

Agen biasanya memulai dengan `kb.repo_map` (orientasi), lalu
`kb.query` (pencarian), kemudian `kb.get_api` (verifikasi signature) sebelum
melakukan perubahan.

## Alat manajemen — apps {#management-tools--apps}

| Alat | Efek |
| ---- | ---- |
| `apps.list` | Inventaris aplikasi yang dikelola |
| `apps.start` | Memulai aplikasi berdasarkan nama |
| `apps.stop` | Menghentikan aplikasi (graceful + force opsional) |
| `apps.restart` | Menghentikan + memulai ulang |
| `apps.status` | Ringkasan seluruh daemon |
| `apps.logs` | Melihat log terbaru (baris + level + grep) |
| `apps.scale` | Mengubah ukuran pool `process` eksplisit di dalam `name` menjadi `count` instans hingga restart |
| `apps.inspect` | Diagnostik mendalam untuk suatu aplikasi |

`apps.scale` memerlukan ketiga kolom berikut: `name`, `process`, dan bilangan bulat positif
`count`. Alat ini hanya mengubah pool terdeklarasi yang sudah ada; aplikasi klasik dan
singleton akan menolaknya. `ProcessInfoDto.processes` yang dikembalikan berisi ukuran teramati dari pool
yang dipilih. Konfigurasi tetap tidak berubah, restart akan memulihkan
ukuran awalnya, dan penskalaan otomatis dapat menyesuaikannya setelah itu. Pemilik saat ini
harus mendukung `processPoolResize@1`; pembaruan backend saja tidak meningkatkan versi
pemilik tersebut. Jika hasil RPC tidak diketahui, periksa proses tersebut sebelum mencoba lagi.

## Alat manajemen — infra {#management-tools--infra}

| Alat | Efek |
| ---- | ---- |
| `infra.status` | Status infrastruktur lengkap: kontainer, image, port, kesehatan |
| `infra.containers` | Inventaris kontainer yang dikelola |
| `infra.connection` | Host / port / kredensial yang telah di-resolve untuk layanan logis |
| `infra.start` / `infra.stop` | Memulai atau menghentikan satu kontainer yang dikelola |
| `infra.logs` | Melihat log terbaru dari satu kontainer |
| `infra.log_stats` | Penghitung penyerapan log (tersimpan, dibuang, di-buffer) |

> Tidak ada `infra.psql` ataupun `infra.redis`. Keduanya pernah tercantum di sini
> dan keduanya memanggil RPC yang tidak ada; tidak ada layanan yang
> mengeksekusi pernyataan SQL atau perintah Redis sembarang, dan menambahkan
> layanan semacam itu yang dapat dijangkau oleh siapa pun yang berkomunikasi dengan agen merupakan keputusan
> operator, bukan celah yang harus diisi. Gunakan `omnitron infra psql` di
> host, tempat dampak kesalahannya terbatas pada orang yang mengetiknya.
>
> Penyediaan infrastruktur (`infra.up` / `infra.down`) juga khusus CLI:
> perintah tersebut memulai dan menghentikan kontainer untuk keseluruhan stack, yang secara default bukan
> sesuatu yang semestinya diserahkan kepada agen.

## Alat manajemen — monitoring {#management-tools--monitoring}

| Alat | Efek |
| ---- | ---- |
| `monitoring.snapshot` | Metrik terbatas, ringkasan peringatan, dan bukti kehilangan penyerapan; sumber parsial ditampilkan secara eksplisit |
| `metrics.series` | Nama aplikasi/metrik eksplisit dan jendela historis terbatas |
| `alerts.active` | Membaca hingga 100 peringatan yang sedang aktif tanpa mengakuinya (acknowledge) |
| `health.check` | Probe aktif untuk satu aplikasi, atau seluruh platform jika `app` diabaikan |
| `metrics.get` | Snapshot metrik agregat |
| `metrics.app` | Metrik per aplikasi |
| `logs.query` | Log tersimpan. Filter full-text adalah `search`; paginasi dengan `limit` / `offset` |
| `logs.tail` | Entri terbaru, paling lama di awal — lakukan polling untuk mendekati waktu nyata |
| `logs.stats` | Jumlah rekaman tersimpan yang persis; dapat memindai arsip besar, jadi hindari polling yang terlalu sering |

## Alat manajemen — control plane {#management-tools--control-plane}

| Alat | Efek |
| ---- | ---- |
| `stack.list` / `stack.status` / `stack.start` / `stack.stop` | Siklus hidup stack |
| `project.list` / `project.scan` / `project.apps` | Registri proyek |
| `secret.list` / `secret.get` / `secret.set` | Manajemen secret |
| `backup.create` / `backup.list` / `backup.restore` / `backup.schedules` | Pencadangan basis data |
| `deploy.history` | Rekaman operasi aplikasi warisan yang disimpan; lakukan deploy melalui `stack.start` dengan `release` eksplisit |
| `fleet.status` / `fleet.summary` | Node dan jumlah fleet |
| `k8s.pods` / `k8s.scale` | Pod Kubernetes + penskalaan |
| `pipeline.list` / `pipeline.get` / `pipeline.run` / `pipeline.prepare` / `pipeline.start` / `pipeline.resume` / `pipeline.reconcile` / `pipeline.status` | Otomasi Xec administrator; `pipeline.run` dan `pipeline.prepare` memerlukan `expectedRevision` dari definisi yang telah ditinjau |

Tidak disediakan, dan memang disengaja: `stack.create` (pembuatan stack dilakukan melalui
`omnitron stack create`, dan kesalahan pada langkah ini dapat membuat infrastruktur
terbengkalai), `deploy.build`, `cluster.status`,
`fleet.health`, serta dua alat `webapp.*` — console
dikelola oleh perintah CLI yang menjalankan Docker secara lokal, tanpa ada
layanan di baliknya.

Gunakan respons `tools/list` yang terdaftar sebagai katalog aktif. Daftar ini bergantung pada layanan daemon dan KB yang tersedia bagi proses ini. Handler bertipe memanggil metode RPC yang sudah ada alih-alih mengasumsikan setiap perintah CLI memiliki endpoint layanan.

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
- **Modules** — paket beserta ringkasan, dependensi, gotcha
- **Patterns** — resep pengembangan kanonik
- **Gotchas** — jebakan yang diketahui per modul
- **Docs** — markdown berformat panjang yang diindeks bersama simbol

Pencarian hibrida menggabungkan:
- Full-text BM25 pada nama + dokumen
- Embedding semantik (bila tersedia) untuk nuansa "pertanyaan terbuka"

Kedua indeks diperbarui selama `omnitron kb index`.

## Strategi pengindeksan untuk monorepo {#indexing-strategy-for-a-monorepo}

Pengindeksan ulang bersifat inkremental secara default (di-cache dengan manifes), sehingga
menjalankan `omnitron kb index` biasa setelah serangkaian penyuntingan tergolong ringan — hubungkan
ke hook pre-commit atau jalankan secara manual saat Anda mengubah
permukaan publik. Untuk pembacaan CI / produksi:

```bash
omnitron kb index --full       # fresh, in case manifests drifted
omnitron kb status             # verify entry counts look right
```

Pengindeksan ulang penuh bersifat idempoten dan terbatas — biasanya hanya memakan waktu beberapa menit
bahkan pada basis kode yang besar.

Variabel lingkungan `OMNITRON_ROOT` menentukan root yang diindeks (default `cwd`).
Berguna saat menjalankan server MCP dari luar direktori
proyek.

## Penulisan alat (memperluas MCP) {#tool-authoring-extend-mcp}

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

Daftarkan pada perintah `kb mcp` (`apps/omnitron/src/commands/kb.ts`):

```typescript
bridge.registerTools(createMyTools(daemonClient));
```

Antarmuka definisi alat adalah `IMcpToolDef` (di
`apps/omnitron/src/mcp/types.ts`); factory grup yang ada
(`createKbTools`, `createAppsTools`, …) semuanya menerima klien/layanan terkait
sebagai `any` bertipe longgar. Handler mengembalikan objek
atau string mentah — `McpBridge` akan melakukan `JSON.stringify` terhadapnya dan membungkusnya
dalam amplop `{ content: [...] }`; jangan membuat amplop tersebut
sendiri atau Anda akan melakukan double-encode.

Kolom `description` adalah **apa yang dibaca agen untuk memutuskan
apakah akan memanggil alat tersebut**. Buatlah deskripsinya spesifik.

## Praktik terbaik untuk alat yang dapat dipanggil agen {#best-practices-for-agent-callable-tools}

- **Operasi atomik.** Satu alat, satu hasil — jangan menggabungkan
  "deploy + scale + restart" ke dalam satu alat.
- **Idempoten jika memungkinkan.** Agen mencoba ulang saat terjadi
  kegagalan sementara; alat yang tidak idempoten menyebabkan bug double-spend.
- **Skema input yang ketat.** Skema JSON dengan batasan `required` dan
  `enum` — mempersempit mode kegagalan agen.
- **Galat yang deskriptif.** Saat alat gagal, kembalikan pesan
  yang jelas agar agen dapat memulihkan diri (misalnya, "Aplikasi tidak ditemukan.
  Tersedia: api, worker, scheduler.").
- **Pola baca-lalu-tulis.** Ekspos `list` / `status` untuk
  setiap `do` — agen memeriksa terlebih dahulu sebelum bertindak.
- **Batasi efek samping berbahaya.** Alat yang memutasi atau menimpa
  data persisten (`backup.restore`, `stack.stop`) harus mewajibkan
  flag konfirmasi eksplisit atau digest yang telah ditinjau.

## Model autentikasi {#auth-model}

Server MCP **mewarisi kepercayaan soket Unix lokal**. Perintah
`kb mcp` tidak menerima flag koneksi apa pun — perintah ini selalu membangun
klien daemon lokal (`createDaemonClient()`) yang berkomunikasi dengan
`~/.omnitron/daemon.sock`. Jika proses agen dapat menjangkau soket
tersebut, proses itu berjalan sebagai admin (model yang sama dengan CLI). Proses berbeda
yang berjalan sebagai pengguna OS berbeda → daemon berbeda →
cakupan berbeda.

> **Saat ini belum ada transport MCP jarak jauh/TCP.** `kb mcp` tidak memiliki
> opsi `--daemon-url` atau `--token`; server tidak dapat diarahkan ke
> daemon jarak jauh. Untuk mengendalikan host jarak jauh, jalankan server MCP **di
> host tersebut** (melalui sesi SSH atau di dalam kontainernya) agar
> menjangkau soket lokal di sana, dan batasi akses tingkat OS agen tersebut
> sebagaimana mestinya.

Sesuaikan kekuatan agen dengan cakupan yang diharapkan. Karena akses soket lokal
pada dasarnya berstatus admin, kontrol terkuat adalah *di mana*
Anda menjalankan server MCP dan daemon host *mana* yang dapat dijangkaunya.

## Alur kerja agen yang umum {#common-agent-workflows}

### "Apa yang dilakukan X?" {#what-does-x-do}

1. `kb.repo_map` → orientasi
2. `kb.query "X"` → temukan entri yang relevan
3. `kb.get_api "X"` atau `kb.get_module "X"` → detail
4. Agen menjawab berdasarkan hasil

### "Apakah platform dalam kondisi sehat?" {#is-the-platform-healthy}

1. `apps.status` → ringkasan daemon
2. `health.check` → status kesehatan gabungan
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

- **Pemanggilan tool** ke daemon pada dasarnya gratis (RPC Unix
  socket).
- **Kueri KB** dengan pencarian semantik memuat model embedding —
  cold start menambah 1-2 detik; kueri berikutnya berlangsung di bawah satu detik.
- **Server MCP itu sendiri** sangat ringan (~50-100 MB memori residen).

Jalankan sebagai pendamping berumur panjang untuk sesi agen Anda;
memulai ulang pada setiap prompt akan menambah latensi yang terasa.

## Anti-pola {#anti-patterns}

- **Menjalankan server MCP di sebelah socket daemon produksi**
  tanpa pertimbangan matang. Akses socket lokal bersifat admin — simpan
  server pada host dev/staging, atau batasi tool yang bersifat destruktif
  di balik konfirmasi operator, karena saat ini belum ada pembatasan
  peran per token untuk antarmuka MCP.
- **Melewatkan `kb index`** di CI sebelum peninjauan kode berbasis MCP.
  KB yang usang membuat agen salah dengan penuh keyakinan.
- **Tool yang melakukan beberapa aksi secara atomik.** Agen tidak dapat
  mencoba ulang keberhasilan parsial; daemon berakhir dengan status yang
  hanya diterapkan setengah.
- **Tool yang memutasi tanpa menampilkan daftar terlebih dahulu.** Agen
  bekerja lebih baik saat dapat melihat status saat ini sebelum bertindak.
- **Tool generik seperti "execute SQL" / "run command".** Radius dampaknya
  luas, sulit diaudit, dan sulit digunakan agen secara tepat.
  Tool sempit yang spesifik pada domain jauh lebih baik.

## Lihat juga {#see-also}

- [CLI / Basis pengetahuan](./cli.md#knowledge-base-mcp)
- [Konfigurasi](./configuration.md) — konfigurasi daemon
- [Daemon / Alur autentikasi](./daemon.md#auth-flow) — model kepercayaan Unix-socket lokal
- [Praktik terbaik](./best-practices.md)

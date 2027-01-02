---
sidebar_position: 15
id: "id/omnitron/mcp"
slug: "/id/docs/omnitron/mcp"
title: "MCP + Basis Pengetahuan"
description: "Integrasi agen AI melalui Model Context Protocol — alat kb + manajemen."
locale: "id"
canonicalId: "omnitron/mcp"
canonicalSha256: "5171d08a67d3d47d"
---

# MCP + basis pengetahuan {#mcp-knowledge-base}

Omnitron menyediakan server Model Context Protocol yang mengekspos **dua permukaan** bagi agen AI (Claude, asisten IDE, bot CI, agen peninjau kode):

1. **Basis pengetahuan** — pencarian semantik + teks penuh di seluruh basis kode, ditambah akses terstruktur ke permukaan API, modul, pola, dan jebakan (*gotchas*).
2. **Bidang manajemen** — aplikasi, infrastruktur, pemantauan, rahasia, cadangan, deployment, dan pipeline melalui katalog alat MCP yang telah diimplementasikan. Operasi khusus CLI tetap khusus CLI.

Diverifikasi terhadap `apps/omnitron/src/mcp/` dan `apps/omnitron/src/commands/kb.ts`.

Server manajemen stdio saat ini terhubung melalui soket Unix administratif milik pemilik daemon. Server ini hanya cocok untuk host agen lokal tepercaya. Memfilter alat yang terlihat di host tersebut bukanlah delegasi sisi server. Lihat [Agen dan operasi terdelegasi](./agents.md) sebelum menyematkan agen di Console multipengguna.

## Memulai server {#starting-the-server}

```bash
omnitron kb mcp
```

Itu saja. Server berjalan di stdio (format wire MCP) dan terus berjalan hingga klien menutup aliran. Konfigurasi host agen biasanya menghubungkannya sebagai:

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

Konfigurasi tepatnya bervariasi menurut host (Claude Desktop, plugin IDE, agen kustom).

## Apa yang dilihat agen {#what-the-agent-sees}

Dua permukaan, didaftarkan secara kondisional berdasarkan apa yang tersedia:

| Grup alat | Memerlukan | Saat tidak tersedia |
| --------- | ---------- | ------------------- |
| `kb.*` | KB terindeks (`omnitron kb index`) | "Jalankan `omnitron kb index` terlebih dahulu" |
| `apps.*` | Daemon berjalan | "Jalankan `omnitron up` untuk memulai daemon" |
| `infra.*` | Daemon berjalan | (sama) |
| `monitoring.*` / `health.*` / `metrics.*` / `logs.*` / `alerts.*` | Daemon berjalan | (sama) |
| `stack.*` / `secret.*` / `backup.*` / `deploy.*` / `fleet.*` / `k8s.*` / `project.*` / `pipeline.*` | Daemon berjalan | (sama) |

Saat suatu dependensi tidak tersedia, nama alat yang bersangkutan tetap terlihat sebagai stub **UNAVAILABLE**. Memanggil salah satunya akan mengembalikan galat yang menjelaskan cara memulai daemon atau mengindeks KB. Data yang hilang tidak disajikan sebagai hasil kosong yang berhasil.

## Alat KB {#kb-tools}

| Alat | Tujuan |
| ---- | ------ |
| `kb.query` | Pencarian hibrida semantik + teks penuh atas pengetahuan kode. Pertanyaan terbuka. |
| `kb.get_api` | Permukaan API dari suatu kelas / antarmuka / tipe — tanda tangan (*signatures*), dekorator, anggota, pewarisan |
| `kb.get_module` | Info modul: ikhtisar, spesifikasi, dependensi, dependen, jebakan (*gotchas*) |
| `kb.repo_map` | Peta arsitektur terkompresi (2-5K token). **Mulai di sini untuk orientasi.** |
| `kb.get_pattern` | Satu pola pengembangan bernama beserta kode |
| `kb.list_patterns` | Semua pola yang tersedia |
| `kb.get_gotchas` | Jebakan yang diketahui dan peringatan kritis (penting sebelum memodifikasi kode yang belum dikenal) |
| `kb.search_symbols` | Mencari kelas / antarmuka / tipe berdasarkan nama atau jenis |
| `kb.dependencies` | Grafik dependensi untuk suatu modul — bergantung pada + dependen |
| `kb.index` | Memicu pengindeksan ulang (inkremental atau penuh) dari agen |
| `kb.status` | Kesehatan indeks dan jumlah entri |

Agen biasanya memulai dengan `kb.repo_map` (orientasi), lalu `kb.query` (temukan), kemudian `kb.get_api` (verifikasi tanda tangan) sebelum membuat perubahan.

## Alat manajemen — aplikasi {#management-tools--apps}

| Alat | Efek |
| ---- | ---- |
| `apps.list` | Inventaris aplikasi terkelola |
| `apps.start` | Memulai aplikasi berdasarkan nama |
| `apps.stop` | Menghentikan aplikasi (anggun + paksa opsional) |
| `apps.restart` | Menghentikan + memulai ulang |
| `apps.status` | Ikhtisar di seluruh daemon |
| `apps.logs` | Mengikuti ujung log (baris + tingkat + grep) |
| `apps.scale` | Mengubah ukuran pool `process` eksplisit di `name` menjadi `count` instans hingga dimulai ulang |
| `apps.inspect` | Diagnostik mendalam untuk suatu aplikasi |

`apps.scale` memerlukan ketiga bidang: `name`, `process`, dan bilangan bulat positif `count`. Alat ini hanya mengubah pool yang sudah dideklarasikan; aplikasi klasik dan singleton menolaknya. `ProcessInfoDto.processes` yang dikembalikan berisi ukuran teramati dari pool yang dipilih. Konfigurasi tetap tidak berubah, memulai ulang mengembalikan ukuran awalnya, dan penskalaan otomatis dapat menyesuaikannya setelah itu. Pemilik saat ini harus mendukung `processPoolResize@1`; pembaruan backend saja tidak meningkatkan pemilik tersebut. Jika hasil RPC tidak diketahui, periksa proses sebelum mencoba ulang.

## Alat manajemen — infrastruktur {#management-tools--infra}

| Alat | Efek |
| ---- | ---- |
| `infra.status` | Status infrastruktur lengkap: kontainer, image, port, kesehatan |
| `infra.containers` | Inventaris kontainer terkelola |
| `infra.connection` | Host / port / kredensial terselesaikan untuk layanan logis |
| `infra.start` / `infra.stop` | Memulai atau menghentikan satu kontainer terkelola |
| `infra.logs` | Mengikuti ujung log satu kontainer |
| `infra.log_stats` | Penghitung ingesti log (tersimpan, dibuang, di-buffer) |

> Tidak ada `infra.psql` atau `infra.redis`. Keduanya pernah tercantum di sini dan keduanya memanggil RPC yang tidak ada; tidak ada layanan yang mengeksekusi pernyataan SQL atau perintah Redis sembarang, dan menambahkan layanan yang dapat dijangkau oleh siapa pun yang diajak bicara agen merupakan keputusan operator alih-alih celah yang harus diisi. Gunakan `omnitron infra psql` di host, di mana radius dampaknya adalah orang yang mengetikkannya.
>
> Penyediaan (`infra.up` / `infra.down`) juga khusus CLI: ini memulai dan menghentikan kontainer untuk seluruh stack, yang bukanlah hal yang sebaiknya diserahkan kepada agen secara default.

## Alat manajemen — pemantauan {#management-tools--monitoring}

| Alat | Efek |
| ---- | ---- |
| `monitoring.snapshot` | Metrik terbatas, ringkasan peringatan, dan bukti kehilangan ingesti; sumber parsial bersifat eksplisit |
| `metrics.series` | Nama aplikasi/metrik eksplisit dan jendela historis terbatas |
| `alerts.active` | Membaca hingga 100 peringatan yang sedang aktif tanpa mengakuinya (*acknowledge*) |
| `health.check` | Probe aktif untuk satu aplikasi, atau seluruh platform saat `app` diabaikan |
| `metrics.get` | Snapshot metrik agregat |
| `metrics.app` | Metrik per aplikasi |
| `logs.query` | Log tersimpan. Filter teks penuh adalah `search`; paginasi dengan `limit` / `offset` |
| `logs.tail` | Entri terbaru, paling lama lebih dulu — lakukan polling untuk waktu hampir nyata |
| `logs.stats` | Jumlah rekaman tersimpan yang tepat; dapat memindai arsip besar, jadi hindari polling yang terlalu sering |

## Alat manajemen — bidang kontrol {#management-tools--control-plane}

| Alat | Efek |
| ---- | ---- |
| `stack.list` / `stack.status` / `stack.start` / `stack.stop` | Siklus hidup stack |
| `project.list` / `project.scan` / `project.apps` | Registri proyek |
| `secret.list` / `secret.get` / `secret.set` | Manajemen rahasia |
| `backup.create` / `backup.list` / `backup.restore` / `backup.schedules` | Pencadangan basis data |
| `deploy.history` | Rekaman operasi aplikasi warisan yang dipertahankan; lakukan deploy melalui `stack.start` dengan `release` eksplisit |
| `fleet.status` / `fleet.summary` | Node dan jumlah fleet |
| `k8s.pods` / `k8s.scale` | Pod Kubernetes + penskalaan |
| `pipeline.list` / `pipeline.get` / `pipeline.run` / `pipeline.prepare` / `pipeline.start` / `pipeline.resume` / `pipeline.reconcile` / `pipeline.status` | Otomatisasi Xec administrator; `pipeline.run` dan `pipeline.prepare` memerlukan `expectedRevision` dari definisi yang telah ditinjau |

Tidak ditawarkan, dan itu disengaja: `stack.create` (pembuatan stack adalah `omnitron stack create`, dan kesalahan dalam melakukannya dapat membuat infrastruktur terbengkalai), `deploy.build`, `cluster.status`, `fleet.health`, dan dua alat `webapp.*` — console dikelola oleh perintah CLI yang menjalankan Docker secara lokal, tanpa layanan di belakangnya.

Gunakan respons `tools/list` yang terdaftar sebagai katalog aktif. Ini bergantung pada layanan daemon dan KB yang tersedia bagi proses ini. Handler bertipe memanggil metode RPC yang sudah ada alih-alih mengasumsikan setiap perintah CLI memiliki endpoint layanan.

Lihat [bukti pemantauan terbatas](./observability.md#bounded-queries-and-agent-evidence) dan [otomatisasi Xec](./automation.md) untuk batas, otoritas, dan perilaku pembatalan.

## Siklus hidup indeks KB {#kb-index-lifecycle}

```bash
omnitron kb index              # incremental reindex (default)
omnitron kb index --full       # full reindex (ignore manifest cache)
omnitron kb status             # index health and entry counts
omnitron kb query "<question>" # one-shot query (test the index)
```

Indeks berada di `~/.omnitron/kb.db` (SurrealKV). Skema:

- **Simbol** — kelas, antarmuka, tipe, fungsi, enum
- **Modul** — paket dengan ikhtisar, dependensi, jebakan (*gotchas*)
- **Pola** — resep pengembangan kanonis
- **Gotchas** — jebakan yang diketahui per modul
- **Dokumen** — markdown bentuk panjang yang diindeks bersama simbol

Pencarian hibrida menggabungkan:
- BM25 teks penuh pada nama + dokumen
- Embedding semantik (bila tersedia) untuk nuansa "pertanyaan terbuka"

Kedua indeks diperbarui selama `omnitron kb index`.

## Strategi pengindeksan untuk monorepo {#indexing-strategy-for-a-monorepo}

Pengindeksan ulang bersifat inkremental secara default (di-cache dengan manifes), sehingga menjalankan `omnitron kb index` biasa setelah serangkaian penyuntingan terasa ringan — hubungkan ke hook pre-commit atau jalankan secara manual saat Anda mengubah permukaan publik. Untuk pembacaan CI / produksi:

```bash
omnitron kb index --full       # fresh, in case manifests drifted
omnitron kb status             # verify entry counts look right
```

Pengindeksan ulang penuh bersifat idempoten dan terbatas — biasanya hanya memakan waktu beberapa menit bahkan pada basis kode yang besar.

Variabel lingkungan `OMNITRON_ROOT` memilih root yang diindeks (default `cwd`). Berguna saat menjalankan server MCP dari luar direktori proyek.

## Penulisan alat (perluas MCP) {#tool-authoring-extend-mcp}

Alat berada di bawah `apps/omnitron/src/mcp/tool-groups/`. Setiap grup mengekspor sebuah factory:

```typescript
// apps/omnitron/src/mcp/tool-groups/my-tools.ts
import type { DaemonClient } from '../../daemon/daemon-client.js';
import type { IMcpToolDef } from '../types.js';

interface IMyService {
  someMethod(input: { target: string }): Promise<unknown>;
}

export function createMyTools(client: DaemonClient): IMcpToolDef[] {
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
      const svc = await client.service<IMyService>('OmnitronMyService');
      return svc.someMethod({ target: String(target) });
    },
  }];
}
```

Daftarkan pada perintah `kb mcp` (`apps/omnitron/src/commands/kb.ts`):

```typescript
bridge.registerTools(createMyTools(daemonClient));
```

Antarmuka definisi alat adalah `IMcpToolDef` (di `apps/omnitron/src/mcp/types.ts`). Factory grup alat daemon (`createAppsTools`, `createInfraTools`, `createMonitoringTools`, `createManagementTools`) menerima `DaemonClient` bertipe dan menyelesaikan layanan RPC target melalui `await client.service<T>(serviceName)` (hanya `createKbTools` yang menerima `kbService: any` yang bertipe longgar). Handler mengembalikan objek atau string mentah — `McpBridge` melakukan `JSON.stringify` terhadapnya dan membungkusnya dalam amplop `{ content: [...] }`; jangan bangun amplop itu sendiri atau Anda akan mengenkodenya dua kali.

Bidang `description` adalah **apa yang dibaca agen untuk memutuskan apakah akan memanggil alat tersebut**. Buatlah spesifik.

## Praktik terbaik untuk alat yang dapat dipanggil agen {#best-practices-for-agent-callable-tools}

- **Operasi atomik.** Satu alat, satu hasil — jangan menggabungkan "deploy + scale + restart" menjadi satu alat.
- **Idempoten jika memungkinkan.** Agen mencoba ulang saat kegagalan sementara; alat yang tidak idempoten menyebabkan bug eksekusi ganda.
- **Skema input yang ketat.** Skema JSON dengan batasan `required` dan `enum` — mempersempit mode kegagalan agen.
- **Galat yang deskriptif.** Saat alat gagal, kembalikan pesan yang jelas agar agen dapat memulihkan diri (misalnya, "App not found. Available: api, worker, scheduler.").
- **Pola baca-lalu-tulis.** Ekspos `list` / `status` untuk setiap `do` — agen memeriksa sebelum bertindak.
- **Batasi efek samping berbahaya.** Alat yang memodifikasi atau menimpa data persisten (`backup.restore`, `stack.stop`) harus mewajibkan flag konfirmasi eksplisit atau digest yang telah ditinjau.

## Model autentikasi {#auth-model}

Server MCP **mewarisi kepercayaan soket Unix lokal**. Perintah `kb mcp` tidak menerima flag koneksi — perintah ini selalu membangun klien daemon lokal (`createDaemonClient()`) yang berkomunikasi dengan `~/.omnitron/daemon.sock`. Jika proses agen dapat menjangkau soket tersebut, ia berjalan sebagai admin (model yang sama dengan CLI). Proses berbeda yang berjalan sebagai pengguna OS yang berbeda → daemon berbeda → cakupan berbeda.

> **Belum ada transport MCP jarak jauh/TCP saat ini.** `kb mcp` tidak memiliki opsi `--daemon-url` atau `--token`; server tidak dapat mengarah ke daemon jarak jauh. Untuk mengendalikan host jarak jauh, jalankan server MCP **di host tersebut** (melalui sesi SSH atau di dalam kontainernya) agar menjangkau soket lokal di sana, dan batasi akses tingkat OS agen sesuai kebutuhan.

Sesuaikan kekuatan agen dengan cakupan yang diharapkan. Karena akses soket lokal pada dasarnya bersifat admin, kontrol terkuat adalah *di mana* Anda menjalankan server MCP dan daemon host *mana* yang dapat dijangkaunya.

## Alur kerja agen umum {#common-agent-workflows}

### "Apa yang dilakukan X?" {#what-does-x-do}

1. `kb.repo_map` → orientasi
2. `kb.query "X"` → temukan entri yang relevan
3. `kb.get_api "X"` atau `kb.get_module "X"` → detail
4. Agen menjawab berdasarkan hasil

### "Apakah platform sehat?" {#is-the-platform-healthy}

1. `apps.status` → ringkasan daemon
2. `health.check` → kesehatan komposit
3. `metrics.get` → agregat CPU/memori
4. `apps.logs` → filter error terbaru
5. Agen merangkum

### "Perbaiki deploy yang gagal ini" {#fix-this-failing-deploy}

1. `pipeline.status <runId>` (dan `stack.status` untuk status stack aktif) → apa yang gagal
2. `apps.logs <appName> --level error --grep deploy` → konteks
3. `kb.get_gotchas <appName>` → masalah yang diketahui
4. `apps.inspect <appName>` → status aktif
5. Agen mengusulkan perbaikan; operator mengonfirmasi

### "Buat kerangka aplikasi baru" {#scaffold-a-new-app}

1. `kb.get_pattern "new-app-bootstrap"` → kerangka kanonis
2. `kb.get_module "<related-app>"` → contoh serupa
3. Agen membuat file; operator meninjau

## Biaya dan latensi {#cost-and-latency}

- **Pemanggilan tool** ke daemon pada dasarnya gratis (RPC
  Unix socket).
- **Kueri KB** dengan pencarian semantik memuat model embedding —
  cold start menambah 1-2 detik; kueri berikutnya di bawah satu detik.
- **Server MCP itu sendiri** ringan (~50-100 MB residen).

Jalankan sebagai pendamping berumur panjang untuk sesi agen Anda;
memulai ulang pada setiap prompt menambah latensi yang terasa.

## Anti-pola {#anti-patterns}

- **Menjalankan server MCP di sebelah socket daemon produksi**
  tanpa pertimbangan matang. Akses local-socket bersifat admin — simpan
  server di host dev/staging, atau lindungi tool destruktif di balik
  konfirmasi operator, karena saat ini belum ada pembatasan cakupan peran
  per token untuk antarmuka MCP.
- **Melewatkan `kb index`** di CI sebelum tinjauan kode berbasis MCP.
  KB yang kedaluwarsa membuat agen salah dengan penuh keyakinan.
- **Tool yang melakukan banyak aksi secara atomik.** Agen
  tidak dapat mencoba ulang keberhasilan parsial; daemon berakhir dengan
  status yang hanya diterapkan sebagian.
- **Tool yang melakukan mutasi tanpa mencantumkan daftar terlebih dahulu.** Agen bekerja lebih baik
  saat dapat melihat status saat ini sebelum bertindak.
- **Tool generik "eksekusi SQL" / "jalankan perintah".** Radius dampak
  luas, sulit diaudit, sulit digunakan agen dengan benar.
  Tool spesifik domain yang sempit lebih unggul.

## Lihat juga {#see-also}

- [CLI / Basis pengetahuan](./cli.md#knowledge-base-mcp)
- [Konfigurasi](./configuration.md) — konfigurasi daemon
- [Daemon / Alur autentikasi](./daemon.md#auth-flow) — model kepercayaan Unix-socket lokal
- [Praktik terbaik](./best-practices.md)

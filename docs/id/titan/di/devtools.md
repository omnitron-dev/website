---
sidebar_position: 9
id: "id/titan/di/devtools"
slug: "/id/docs/titan/di/devtools"
title: "Alat Pengembang (DevTools)"
description: "Inspeksi container saat runtime — graf dependensi, performa, dan snapshot state."
locale: "id"
canonicalId: "titan/di/devtools"
canonicalSha256: "3496c1d349a115e6"
---

# Introspeksi Container {#container-introspection}

> **Riwayat.** Debugger eksperimental `DevToolsServer` / `DevToolsPlugin`
> (dengan protokol *wire* tersendiri) pernah ada di
> `src/nexus/devtools.ts`. Fitur tersebut tidak memiliki pengguna dan telah **dihapus**
> (NX-5); `NEXUS_FEATURES.DEVTOOLS` bernilai `false`. Subpath
> `@omnitron-dev/titan/nexus/devtools` tidak tersedia. Yang tetap dipertahankan — dan
> didokumentasikan di halaman ini — adalah ekspor graf dependensi beserta
> sistem pengamat siklus hidup (*lifecycle-observer*), yang keduanya diekspor dari barrel utama
> `@omnitron-dev/titan/nexus`.

Anda tetap dapat melakukan introspeksi pada container yang sedang berjalan: provider mana saja yang
terdaftar, apa bergantung pada apa, berapa lama waktu resolusi berlangsung, dan seperti apa bentuk
graf di dalam memori.

## Dua hal yang dapat Anda inspeksi {#two-things-you-can-inspect}

1. **Graf dependensi** — `Container.exportGraph()` mengembalikan graf
   provider/dependensi, yang dapat dirender sebagai DOT, Mermaid, atau JSON.
2. **Event siklus hidup** — sistem observer menampilkan catatan waktu
   resolusi, memori, dan jejak audit.

## Graf dependensi — `Container.exportGraph()` {#the-dependency-graph--containerexportgraph}

Container mengekspos `exportGraph(options?)` secara langsung. Metode ini menelusuri
registrasi pada container dan mengembalikan `DependencyGraph` yang stabil
(didefinisikan di `src/nexus/dependency-graph.ts`):

```typescript
import {
  exportToMermaid,
  exportToDot,
  exportToJson,
  focusGraph,
} from '@omnitron-dev/titan/nexus';

const graph = container.exportGraph();        // { includeParent?: boolean }

interface DependencyGraph {
  nodes: Array<{ id: string; label?: string; type?: string }>;
  edges: Array<{ from: string; to: string; type?: 'dependency' | 'parent' }>;
  roots?: string[];
  leaves?: string[];
}

// Optionally slice the graph around one provider ('ancestors' | 'descendants' | 'both'):
const focused = focusGraph(graph, 'OrdersService', 'both');

console.log(exportToMermaid(focused));        // also: exportToDot, exportToJson
```

Ekspor yang sama mendasari `omnitron inspect <app> --graph`. Ketiga
formatter (`exportToDot` / `exportToMermaid` / `exportToJson`)
diekspor dari barrel nexus, sehingga Anda dapat merender graf dengan
Graphviz, Mermaid, atau menyalurkan JSON ke mana saja.

## Observer {#observers}

DevTools dibangun di atas sistem observasi siklus hidup Nexus. Tiga
observer bawaan disertakan dalam `nexus/lifecycle.ts`:

| Observer                | Tujuan                                               |
| ----------------------- | ---------------------------------------------------- |
| `AuditObserver`         | Mengaudit setiap event siklus hidup provider         |
| `MemoryObserver`        | Melacak pertumbuhan memori per provider              |
| `PerformanceObserver`   | Melacak waktu resolusi                               |

Pasang hook resolusi secara langsung pada `Container` yang aktif dengan
`container.on(event, hook)` / `container.off(event, hook)`:

```typescript
import {
  LifecycleEvent,
  type LifecycleEventData,
} from '@omnitron-dev/titan/nexus';

const onBeforeResolve = (data: LifecycleEventData) => {
  // inspect data.token / data.metadata / data.timestamp
};

container.on(LifecycleEvent.BeforeResolve, onBeforeResolve);
// Later:
container.off(LifecycleEvent.BeforeResolve, onBeforeResolve);
```

> **`LifecycleManager` bersifat mandiri:** Setiap `Container` memiliki
> `LifecycleManager` privat dan tidak mengekspos `getLifecycleManager()` atau
> `addObserver()` pada `v0.4.49`. Membuat instance mandiri
> `new LifecycleManager()` dengan `AuditObserver` / `MemoryObserver` /
> `PerformanceObserver` **tidak** akan otomatis menerima event dari
> `Container` yang sudah ada kecuali Anda meneruskan event dari `container.on(...)` ke
> dalamnya.

Event resolusi tersebut adalah `BeforeResolve` (`'resolve:before'`),
`AfterResolve` (`'resolve:after'`), dan `ResolveFailed`
(`'resolve:failed'`) — lihat peta lengkap `LifecycleEvent` di
`src/nexus/lifecycle.ts` untuk event container, instance, modul, cache,
scope, dan middleware.

## Panduan produksi {#production-guidance}

Aktifkan observer hanya ketika:

- Mendiagnosis masalah tertentu (boot lambat, dugaan kebocoran memori,
  resolusi yang janggal).
- Berjalan di lingkungan terkendali dengan kapasitas berlebih (*headroom*).
- Untuk periode waktu yang terbatas, lalu nonaktifkan kembali.

Observer menambahkan pekerjaan pada setiap resolusi dan menyimpan data event, sehingga
*overhead*-nya tidak nol. Proses produksi yang berjalan lama dengan observer
verbose terpasang akan menumpuk memori secara perlahan — pasang untuk
jendela waktu yang terbatas, lalu lepas kembali.

## Anti-pola {#anti-patterns}

- **Membiarkan observer verbose tetap aktif secara default di produksi.**
  Ini adalah alat diagnostik, bukan kebutuhan runtime.
- **Menggunakan data introspeksi untuk mengarahkan keputusan runtime.** Graf
  dan data observer ditujukan untuk *diagnosis oleh manusia*, bukan untuk dibaca oleh kode.
  Jika aplikasi Anda perlu mengetahui graf DI-nya sendiri saat runtime,
  kemungkinan besar Anda telah menciptakan ulang konfigurasi dalam bentuk yang lebih buruk.

→ Kembali ke [Ikhtisar DI](./overview.md).
